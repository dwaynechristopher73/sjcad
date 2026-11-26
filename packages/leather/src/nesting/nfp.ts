/**
 * Exact No-Fit Polygon (NFP), Inner-Fit Polygon (IFP), grain-legal rotations, and NFP cache
 * built over `@sjcad/interchange`'s `Polygon2DKernel` (`CLIPPER_SCALE = 1e6`) + pure-TS convex decomposition.
 */

import {
  computePolygonsBounds,
  ensurePolygonWinding,
  signedPolygonArea,
  type MultiPolygon2D,
  type Polygon2D,
  type Polygon2DKernel,
} from '@sjcad/interchange';
import type { Point2D } from '../stitch-line.js';
import {
  asAxisAlignedRectangle,
  convexMinkowskiSum,
  decomposeToConvexPolygons,
  negatePolygonCcw,
  normalizeAngleRad,
} from './geometry-2d.js';
import type { GrainLockMode } from './nesting-schema.js';

/**
 * Compute deterministic grain-legal part rotation angles (radians in `[0, 2π)`) anchored
 * to `hideGrainAngleRad` and the part's local `partGrainAngleRad`.
 */
export function computeAllowedRotations(
  grainLock: GrainLockMode,
  hideGrainAngleRad: number,
  partGrainAngleRad = 0,
  angleStepDeg = 15,
): readonly number[] {
  const base = normalizeAngleRad(hideGrainAngleRad - partGrainAngleRad);
  switch (grainLock) {
    case 'locked-0':
      return [base];
    case 'bidirectional-0-180':
      return [base, normalizeAngleRad(base + Math.PI)];
    case 'orthogonal-90':
      return [
        base,
        normalizeAngleRad(base + Math.PI * 0.5),
        normalizeAngleRad(base + Math.PI),
        normalizeAngleRad(base + Math.PI * 1.5),
      ];
    case 'free-step': {
      const stepDeg = Number.isFinite(angleStepDeg) && angleStepDeg > 0 ? angleStepDeg : 15;
      const count = Math.max(1, Math.round(360 / stepDeg));
      const angles: number[] = [];
      for (let i = 0; i < count; i += 1) {
        angles.push(normalizeAngleRad(base + (2 * Math.PI * i) / count));
      }
      return angles;
    }
  }
}

/**
 * Compute exact angular deviation (in degrees, `[0, 180]`) between a placed part's grain
 * direction and its nearest legal grain target under `grainLock`.
 */
export function computeGrainAlignmentErrorDeg(
  placedGrainAngleRad: number,
  hideGrainAngleRad: number,
  grainLock: GrainLockMode,
  angleStepDeg = 15,
): number {
  const allowed = computeAllowedRotations(grainLock, hideGrainAngleRad, 0, angleStepDeg);
  const normPlaced = normalizeAngleRad(placedGrainAngleRad);
  let minErrRad = Math.PI;
  for (const target of allowed) {
    let diff = Math.abs(normPlaced - target);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff < minErrRad) minErrRad = diff;
  }
  return (minErrRad * 180) / Math.PI;
}

/**
 * Compute exact filled No-Fit Polygon `NFP(stationary, orbiting) = stationary ⊕ (-orbiting)`
 * for arbitrary (convex or concave) simple CCW polygons.
 *
 * When `orbiting` is translated by `t`, `(orbiting + t)` overlaps `stationary` iff `t ∈ int(NFP)`.
 */
export function computeExactNfp(
  stationary: Polygon2D,
  orbiting: Polygon2D,
  kernel: Polygon2DKernel,
): MultiPolygon2D {
  const convexA = decomposeToConvexPolygons(stationary);
  const negB = negatePolygonCcw(orbiting);
  const convexNegB = decomposeToConvexPolygons(negB);

  if (convexA.length === 0 || convexNegB.length === 0) {
    return [];
  }

  if (convexA.length === 1 && convexNegB.length === 1) {
    const sum = convexMinkowskiSum(convexA[0]!, convexNegB[0]!);
    return sum.length >= 3 ? [sum] : [];
  }

  const pieces: Polygon2D[] = [];
  for (const a of convexA) {
    for (const nb of convexNegB) {
      const sum = convexMinkowskiSum(a, nb);
      if (sum.length >= 3) {
        pieces.push(sum);
      }
    }
  }

  if (pieces.length === 0) return [];
  if (pieces.length === 1) return pieces;
  return kernel.booleanOp('union', pieces, [], 'positive');
}

export interface ComputedIfp {
  /** Positive-area 2D feasible regions (CCW outer rings, CW hole rings). */
  readonly polygons: MultiPolygon2D;
  /** Exact fallback candidate points for 0-area / 1D exact-fit placements (e.g. exact-width strip). */
  readonly degenerateCandidates: readonly Point2D[];
  /** True when the part can fit somewhere inside `usableHide` (either 2D area or exact-fit 1D/0D). */
  readonly hasFeasibleLocation: boolean;
}

/**
 * Compute exact Inner-Fit Polygon `IFP(usableHide, partLocal)` where `partLocal` has its
 * reference point `(0, 0)` on `partLocal` (e.g. vertex 0 shifted to `(0, 0)`).
 *
 * Supports both rectangular sheets (with exact 1D/0D tight-fit support) and irregular concave
 * hides with arbitrary interior defect holes (`L-03`, `L-04`).
 */
export function computeExactIfp(
  usableHide: MultiPolygon2D,
  partLocal: Polygon2D,
  kernel: Polygon2DKernel,
): ComputedIfp {
  if (usableHide.length === 0 || partLocal.length < 3) {
    return { polygons: [], degenerateCandidates: [], hasFeasibleLocation: false };
  }

  const outers: Polygon2D[] = [];
  const holesCcw: Polygon2D[] = [];
  for (const ring of usableHide) {
    const area = signedPolygonArea(ring);
    if (area > 1e-9) {
      outers.push(ring);
    } else if (area < -1e-9) {
      holesCcw.push(ensurePolygonWinding(ring, true));
    }
  }

  if (outers.length === 0) {
    return { polygons: [], degenerateCandidates: [], hasFeasibleLocation: false };
  }

  const partBounds = computePolygonsBounds([partLocal]);
  if (partBounds === null) {
    return { polygons: [], degenerateCandidates: [], hasFeasibleLocation: false };
  }

  // Fast exact path for rectangular outer sheets (with or without interior holes)
  const feasibleOuters: Polygon2D[] = [];
  const degenerateCandidates: Point2D[] = [];

  for (const outer of outers) {
    const rect = asAxisAlignedRectangle(outer);
    if (rect !== null) {
      const minX = rect.min[0] - partBounds.min[0];
      const maxX = rect.max[0] - partBounds.max[0];
      const minY = rect.min[1] - partBounds.min[1];
      const maxY = rect.max[1] - partBounds.max[1];
      if (maxX < minX - 1e-7 || maxY < minY - 1e-7) {
        continue; // Part exceeds rectangle width or height
      }
      const dx = maxX - minX;
      const dy = maxY - minY;
      if (dx > 1e-6 && dy > 1e-6) {
        feasibleOuters.push([
          [minX, minY],
          [maxX, minY],
          [maxX, maxY],
          [minX, maxY],
        ]);
      } else {
        // Exact-width or exact-height 1D/0D tight fit!
        const cx0 = minX;
        const cx1 = Math.max(minX, maxX);
        const cy0 = minY;
        const cy1 = Math.max(minY, maxY);
        degenerateCandidates.push([cx0, cy0]);
        if (Math.hypot(cx1 - cx0, cy1 - cy0) > 1e-7) {
          degenerateCandidates.push([cx1, cy1]);
          degenerateCandidates.push([0.5 * (cx0 + cx1), 0.5 * (cy0 + cy1)]);
        }
        // Also provide a micro-thickened slab for 1D segment subtraction against NFPs if holes exist
        const padX = dx <= 1e-6 ? 1e-4 : 0;
        const padY = dy <= 1e-6 ? 1e-4 : 0;
        feasibleOuters.push([
          [cx0 - padX, cy0 - padY],
          [cx1 + padX, cy0 - padY],
          [cx1 + padX, cy1 + padY],
          [cx0 - padX, cy1 + padY],
        ]);
      }
      continue;
    }

    // General irregular / concave hide outer ring:
    // Because 0 ∈ partLocal, t ∈ IFP(outer, partLocal) iff t ∈ outer \ (∂outer ⊕ (-partLocal)).
    const convexPieces = decomposeToConvexPolygons(partLocal);
    const boundaryExclusions: Polygon2D[] = [];
    for (const piece of convexPieces) {
      const swept = kernel.minkowskiDiff(piece, outer, true);
      for (const sRing of swept) {
        if (sRing.length >= 3) {
          boundaryExclusions.push(sRing);
        }
      }
    }
    const innerFeasible =
      boundaryExclusions.length > 0
        ? kernel.booleanOp('difference', [outer], boundaryExclusions, 'non-zero')
        : [outer];
    for (const fRing of innerFeasible) {
      if (fRing.length >= 3 && Math.abs(signedPolygonArea(fRing)) > 1e-9) {
        feasibleOuters.push(fRing);
      }
    }
  }

  let polygons: MultiPolygon2D = feasibleOuters;
  if (holesCcw.length > 0 && polygons.length > 0) {
    const holeExclusions: Polygon2D[] = [];
    for (const hole of holesCcw) {
      const nfpHole = computeExactNfp(hole, partLocal, kernel);
      for (const ring of nfpHole) {
        if (ring.length >= 3) {
          holeExclusions.push(ring);
        }
      }
    }
    if (holeExclusions.length > 0) {
      polygons = kernel.booleanOp('difference', polygons, holeExclusions, 'non-zero');
    }
  }

  // Filter degenerateCandidates against interior holes if any
  const validDegenerate =
    holesCcw.length === 0
      ? degenerateCandidates
      : degenerateCandidates.filter((pt) => {
          for (const hole of holesCcw) {
            const nfpHole = computeExactNfp(hole, partLocal, kernel);
            for (const ring of nfpHole) {
              if (signedPolygonArea(ring) > 0 && kernel.pointInPolygon(pt, ring) === 'inside') {
                return false;
              }
            }
          }
          return true;
        });

  const hasArea = polygons.some((ring) => signedPolygonArea(ring) > 1e-9);
  return {
    polygons,
    degenerateCandidates: validDegenerate,
    hasFeasibleLocation: hasArea || validDegenerate.length > 0,
  };
}

/** Deterministic memoization cache for pairwise NFPs and sheet IFPs across SA iterations. */
export class NfpCache {
  readonly #nfpMap = new Map<string, MultiPolygon2D>();
  readonly #ifpMap = new Map<string, ComputedIfp>();

  getOrComputeNfp(
    keyA: string,
    polyA: Polygon2D,
    keyB: string,
    polyB: Polygon2D,
    kernel: Polygon2DKernel,
  ): MultiPolygon2D {
    const cacheKey = `${keyA}|${keyB}`;
    const existing = this.#nfpMap.get(cacheKey);
    if (existing !== undefined) {
      return existing;
    }
    const computed = computeExactNfp(polyA, polyB, kernel);
    this.#nfpMap.set(cacheKey, computed);
    return computed;
  }

  getOrComputeIfp(
    partKey: string,
    usableHide: MultiPolygon2D,
    partLocal: Polygon2D,
    kernel: Polygon2DKernel,
  ): ComputedIfp {
    const existing = this.#ifpMap.get(partKey);
    if (existing !== undefined) {
      return existing;
    }
    const computed = computeExactIfp(usableHide, partLocal, kernel);
    this.#ifpMap.set(partKey, computed);
    return computed;
  }
}
