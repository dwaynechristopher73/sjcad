/**
 * Variable per-edge seam allowance engine (`L-02` `BEAT`, ADR 006 §3, R2 §4.5.3).
 *
 * Offsets each edge of a CCW net polygon outward by its individual allowance `d_i >= 0`
 * (including `0 mm` flush/raw edges), constructs requested convex corner joins
 * (`miter`, `bevel`, `round`, `notched-v`), cleans all concave/self-overlapping pockets
 * via `@sjcad/interchange`'s `Polygon2DKernel` (`CLIPPER_SCALE = 1e6`), and shrinks
 * interior `cutHoles` inward with structured collapse warnings.
 */

import {
  createClipper2PolygonKernel,
  ensurePolygonWinding,
  signedPolygonArea,
  type MultiPolygon2D,
  type Polygon2D,
  type Polygon2DKernel,
} from '@sjcad/interchange';
import type { Point2D } from '../stitch-line.js';
import {
  LeatherPatternError,
  type SeamAllowanceSpec,
} from './pattern-schema.js';

export interface SeamAllowanceDiagnostic {
  readonly severity: 'warning' | 'info';
  readonly code: 'HOLE_COLLAPSED' | 'MITER_CLAMPED' | 'DEGENERATE_EDGE_SKIPPED';
  readonly message: string;
  readonly index?: number | undefined;
}

export interface SeamAllowanceResult {
  /** Simple, non-self-intersecting CCW outer cut contour in canonical mm. */
  readonly cutContour: readonly Point2D[];
  /** Surviving CW interior holes after inward seam-allowance shrink. */
  readonly cutHoles: readonly (readonly Point2D[])[];
  /** Effective per-edge seam allowances applied (1:1 with cleaned CCW net edges). */
  readonly appliedEdgeAllowancesMm: readonly number[];
  /** True when the output `cutContour` passed exact non-self-intersection verification. */
  readonly isSimple: boolean;
  readonly diagnostics: readonly SeamAllowanceDiagnostic[];
}

export interface ApplySeamAllowanceOptions {
  readonly edgeIds?: readonly string[] | undefined;
  readonly cutHoles?: readonly (readonly Point2D[])[] | undefined;
  readonly polygonKernel?: Polygon2DKernel | undefined;
}

const GEOM_EPS = 1e-9;

function dist2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function cross2D(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

function cleanPolygonVertices(ring: readonly Point2D[]): Point2D[] {
  const out: Point2D[] = [];
  for (let i = 0; i < ring.length; i += 1) {
    const pt = ring[i];
    if (pt === undefined) continue;
    if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
      throw new LeatherPatternError(
        'INVALID_CONTOUR',
        `Contour vertex [${String(i)}] contains non-finite coordinate.`,
      );
    }
    const prev = out[out.length - 1];
    if (prev === undefined || dist2D(prev, pt) > GEOM_EPS) {
      out.push([pt[0], pt[1]]);
    }
  }
  while (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (first !== undefined && last !== undefined && dist2D(first, last) <= GEOM_EPS) {
      out.pop();
    } else {
      break;
    }
  }
  return out;
}

function orientation2D(a: Point2D, b: Point2D, c: Point2D): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function pointOnSegmentStrict(p: Point2D, a: Point2D, b: Point2D, eps: number): boolean {
  return (
    p[0] >= Math.min(a[0], b[0]) - eps &&
    p[0] <= Math.max(a[0], b[0]) + eps &&
    p[1] >= Math.min(a[1], b[1]) - eps &&
    p[1] <= Math.max(a[1], b[1]) + eps
  );
}

function segmentsProperlyOrImproperlyIntersect(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  d: Point2D,
  eps = 1e-8,
): boolean {
  // Bounding box quick reject
  if (
    Math.max(a[0], b[0]) < Math.min(c[0], d[0]) - eps ||
    Math.max(c[0], d[0]) < Math.min(a[0], b[0]) - eps ||
    Math.max(a[1], b[1]) < Math.min(c[1], d[1]) - eps ||
    Math.max(c[1], d[1]) < Math.min(a[1], b[1]) - eps
  ) {
    return false;
  }

  const o1 = orientation2D(a, b, c);
  const o2 = orientation2D(a, b, d);
  const o3 = orientation2D(c, d, a);
  const o4 = orientation2D(c, d, b);

  const scale1 = Math.max(1, dist2D(a, b) * Math.max(dist2D(a, c), dist2D(a, d)));
  const scale2 = Math.max(1, dist2D(c, d) * Math.max(dist2D(c, a), dist2D(c, b)));
  const tol1 = eps * scale1;
  const tol2 = eps * scale2;

  if (((o1 > tol1 && o2 < -tol1) || (o1 < -tol1 && o2 > tol1)) &&
      ((o3 > tol2 && o4 < -tol2) || (o3 < -tol2 && o4 > tol2))) {
    return true;
  }

  // Collinear overlap check
  if (Math.abs(o1) <= tol1 && pointOnSegmentStrict(c, a, b, eps)) return true;
  if (Math.abs(o2) <= tol1 && pointOnSegmentStrict(d, a, b, eps)) return true;
  if (Math.abs(o3) <= tol2 && pointOnSegmentStrict(a, c, d, eps)) return true;
  if (Math.abs(o4) <= tol2 && pointOnSegmentStrict(b, c, d, eps)) return true;

  return false;
}

/**
 * Pure-TS exact simplicity test for a closed polygon ring.
 * Returns `true` if any two non-adjacent edges intersect or overlap.
 */
export function hasSelfIntersections(ring: readonly Point2D[]): boolean {
  const n = ring.length;
  if (n < 3) {
    return true;
  }
  for (let i = 0; i < n; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    if (a === undefined || b === undefined) return true;
    if (dist2D(a, b) <= 1e-10) {
      return true;
    }
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue; // adjacent wrap edge
      const c = ring[j];
      const d = ring[(j + 1) % n];
      if (c === undefined || d === undefined) return true;
      if (segmentsProperlyOrImproperlyIntersect(a, b, c, d, 1e-8)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Compute the signed outward perpendicular distance from net edge `(p0 -> p1)`
 * to the corresponding offset boundary of `cutContour` along the edge midpoint ray.
 * Useful for verifying `L-02` `<= 1e-3 mm` accuracy.
 */
export function measurePerEdgeSeamDistance(
  p0: Point2D,
  p1: Point2D,
  cutContour: readonly Point2D[],
): number {
  const len = dist2D(p0, p1);
  if (len <= GEOM_EPS || cutContour.length < 3) {
    return Number.NaN;
  }
  const tx = (p1[0] - p0[0]) / len;
  const ty = (p1[1] - p0[1]) / len;
  // Outward normal for CCW polygon
  const nx = ty;
  const ny = -tx;
  const midX = 0.5 * (p0[0] + p1[0]);
  const midY = 0.5 * (p0[1] + p1[1]);

  // Cast ray from midpoint along outward normal (and check slight negative offset for d=0)
  let bestT = Number.POSITIVE_INFINITY;
  const n = cutContour.length;
  for (let i = 0; i < n; i += 1) {
    const a = cutContour[i];
    const b = cutContour[(i + 1) % n];
    if (a === undefined || b === undefined) continue;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const denom = cross2D(nx, ny, ex, ey);
    if (Math.abs(denom) <= 1e-12) continue;
    const rx = a[0] - midX;
    const ry = a[1] - midY;
    const t = cross2D(rx, ry, ex, ey) / denom;
    const u = cross2D(rx, ry, nx, ny) / denom;
    if (t >= -1e-6 && u >= -1e-6 && u <= 1 + 1e-6) {
      if (t < bestT) {
        bestT = t;
      }
    }
  }
  return bestT === Number.POSITIVE_INFINITY ? Number.NaN : Math.max(0, bestT);
}

interface OffsetEdgeInfo {
  readonly p0: Point2D;
  readonly p1: Point2D;
  readonly tx: number;
  readonly ty: number;
  readonly nx: number;
  readonly ny: number;
  readonly len: number;
  readonly allowance: number;
  readonly offStart: Point2D;
  readonly offEnd: Point2D;
}

function pushIfValidArea(pieces: Polygon2D[], ring: readonly Point2D[]): void {
  const cleaned = cleanPolygonVertices(ring);
  if (cleaned.length < 3) return;
  const area = signedPolygonArea(cleaned);
  if (Math.abs(area) > 1e-9) {
    pieces.push(area > 0 ? cleaned : [...cleaned].reverse());
  }
}

function buildRoundCornerArc(
  center: Point2D,
  nPrev: Point2D,
  nNext: Point2D,
  rPrev: number,
  rNext: number,
  arcTolMm: number,
): Point2D[] {
  const a0 = Math.atan2(nPrev[1], nPrev[0]);
  const a1 = Math.atan2(nNext[1], nNext[0]);
  let sweep = a1 - a0;
  while (sweep <= 0) sweep += 2 * Math.PI;
  while (sweep > 2 * Math.PI) sweep -= 2 * Math.PI;
  const maxR = Math.max(rPrev, rNext);
  if (maxR <= GEOM_EPS || sweep <= GEOM_EPS) {
    return [];
  }
  const ratio = Math.min(1, Math.max(1e-7, arcTolMm) / maxR);
  const maxStep = ratio >= 1 ? Math.PI / 4 : 2 * Math.acos(1 - ratio);
  const steps = Math.max(4, Math.min(128, Math.ceil(sweep / Math.max(1e-3, maxStep))));
  const pts: Point2D[] = [];
  for (let s = 0; s <= steps; s += 1) {
    const frac = s / steps;
    const ang = a0 + frac * sweep;
    const rad = rPrev + frac * (rNext - rPrev);
    pts.push([center[0] + rad * Math.cos(ang), center[1] + rad * Math.sin(ang)]);
  }
  return pts;
}

/**
 * Apply variable per-edge seam allowances (`d_i >= 0`) to a CCW net polygon and optional CW interior holes.
 *
 * Uses exact outward edge strips + requested convex corner joins (`miter`, `bevel`, `round`, `notched-v`)
 * unified through `Polygon2DKernel` (`CLIPPER_SCALE = 1e6`) so concave corners and unequal edge allowances
 * produce a strictly simple CCW cut contour (`0` self-intersections) with `<= 1e-3 mm` perpendicular accuracy.
 */
export function applyVariableSeamAllowance(
  netContourInput: readonly Point2D[],
  spec: SeamAllowanceSpec,
  options?: ApplySeamAllowanceOptions,
): SeamAllowanceResult {
  if (!Number.isFinite(spec.defaultAllowanceMm) || spec.defaultAllowanceMm < 0) {
    throw new LeatherPatternError(
      'INVALID_SEAM_ALLOWANCE',
      `defaultAllowanceMm must be finite and >= 0; received ${String(spec.defaultAllowanceMm)}.`,
    );
  }
  const miterLimit = spec.miterLimit ?? 2.5;
  if (!Number.isFinite(miterLimit) || miterLimit < 1.0) {
    throw new LeatherPatternError(
      'INVALID_SEAM_ALLOWANCE',
      `miterLimit must be finite and >= 1.0; received ${String(miterLimit)}.`,
    );
  }
  const notchAngleDeg = spec.notchAngleDeg ?? 90;
  if (!Number.isFinite(notchAngleDeg) || notchAngleDeg <= 5 || notchAngleDeg >= 175) {
    throw new LeatherPatternError(
      'INVALID_SEAM_ALLOWANCE',
      `notchAngleDeg must be in (5, 175); received ${String(notchAngleDeg)}.`,
    );
  }
  const arcToleranceMm = spec.arcToleranceMm ?? 0.0005;
  if (!Number.isFinite(arcToleranceMm) || arcToleranceMm <= 0) {
    throw new LeatherPatternError(
      'INVALID_SEAM_ALLOWANCE',
      `arcToleranceMm must be positive and finite; received ${String(arcToleranceMm)}.`,
    );
  }
  const holeAllowanceMm = spec.holeAllowanceMm ?? spec.defaultAllowanceMm;
  if (!Number.isFinite(holeAllowanceMm) || holeAllowanceMm < 0) {
    throw new LeatherPatternError(
      'INVALID_SEAM_ALLOWANCE',
      `holeAllowanceMm must be finite and >= 0; received ${String(holeAllowanceMm)}.`,
    );
  }

  const overrideMap = new Map<string, number>();
  for (const ov of spec.perEdgeOverrides) {
    if (!Number.isFinite(ov.allowanceMm) || ov.allowanceMm < 0) {
      throw new LeatherPatternError(
        'INVALID_SEAM_ALLOWANCE',
        `Edge "${ov.edgeId}" seam allowance must be finite and >= 0; received ${String(ov.allowanceMm)}.`,
      );
    }
    overrideMap.set(ov.edgeId, ov.allowanceMm);
  }

  const cleanedRaw = cleanPolygonVertices(netContourInput);
  if (cleanedRaw.length < 3) {
    throw new LeatherPatternError(
      'INVALID_CONTOUR',
      `Net contour requires at least 3 distinct vertices; received ${String(cleanedRaw.length)}.`,
    );
  }
  const rawArea = signedPolygonArea(cleanedRaw);
  if (Math.abs(rawArea) <= 1e-9) {
    throw new LeatherPatternError('INVALID_CONTOUR', 'Net contour has zero area.');
  }
  const wasReversed = rawArea < 0;
  const netCcw: readonly Point2D[] = wasReversed ? [...cleanedRaw].reverse() : cleanedRaw;
  const n = netCcw.length;

  const diagnostics: SeamAllowanceDiagnostic[] = [];
  const kernel: Polygon2DKernel = options?.polygonKernel ?? createClipper2PolygonKernel();

  // Build per-edge metadata
  const edges: OffsetEdgeInfo[] = [];
  const appliedAllowances: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = netCcw[i]!;
    const p1 = netCcw[(i + 1) % n]!;
    const len = dist2D(p0, p1);
    if (len <= GEOM_EPS) {
      diagnostics.push({
        severity: 'info',
        code: 'DEGENERATE_EDGE_SKIPPED',
        message: `Skipped degenerate edge at index ${String(i)}.`,
        index: i,
      });
      continue;
    }
    const edgeId =
      options?.edgeIds !== undefined && !wasReversed && options.edgeIds[i] !== undefined
        ? options.edgeIds[i]!
        : `edge-${String(i)}`;
    const allowance = overrideMap.get(edgeId) ?? spec.defaultAllowanceMm;
    appliedAllowances.push(allowance);

    const tx = (p1[0] - p0[0]) / len;
    const ty = (p1[1] - p0[1]) / len;
    // Outward unit normal for CCW contour
    const nx = ty;
    const ny = -tx;
    edges.push({
      p0,
      p1,
      tx,
      ty,
      nx,
      ny,
      len,
      allowance,
      offStart: [p0[0] + nx * allowance, p0[1] + ny * allowance],
      offEnd: [p1[0] + nx * allowance, p1[1] + ny * allowance],
    });
  }

  const m = edges.length;
  const allZero = appliedAllowances.every((d) => d === 0);

  let finalOuter: readonly Point2D[];
  if (allZero) {
    // Clean via Clipper2 union to normalize collinearity/simplicity while preserving exact vertices
    const unified = kernel.booleanOp('union', [netCcw], [], 'positive');
    finalOuter = selectLargestPositiveRing(unified, netCcw);
  } else {
    const unionPieces: Polygon2D[] = [netCcw];
    const notchCutouts: Polygon2D[] = [];

    // Precompute start/end trim offsets for obtuse convex corners where a smaller-allowance
    // edge's line trims a larger-allowance edge's overhang (prevents spillover past 0 mm edges).
    const startTrimPt: Point2D[] = edges.map((e) => e.offStart);
    const endTrimPt: Point2D[] = edges.map((e) => e.offEnd);

    for (let i = 0; i < m; i += 1) {
      const prevIdx = (i + m - 1) % m;
      const prev = edges[prevIdx]!;
      const curr = edges[i]!;
      const cross = cross2D(prev.tx, prev.ty, curr.tx, curr.ty);
      if (cross <= 1e-10) continue; // concave or collinear

      if (Math.abs(prev.allowance - curr.allowance) > 1e-9) {
        // Intersect offset lines: prev.offEnd + u * prev.t = curr.offStart + v * curr.t
        const wx = curr.offStart[0] - prev.offEnd[0];
        const wy = curr.offStart[1] - prev.offEnd[1];
        const u = cross2D(wx, wy, curr.tx, curr.ty) / cross;
        const v = cross2D(wx, wy, prev.tx, prev.ty) / cross;
        const miterPt: Point2D = [
          prev.offEnd[0] + u * prev.tx,
          prev.offEnd[1] + u * prev.ty,
        ];
        const dMax = Math.max(prev.allowance, curr.allowance);
        const miterDist = dist2D(curr.p0, miterPt);
        if (miterDist <= miterLimit * dMax + 1e-7) {
          // If v > 0 (curr.offStart protrudes behind prev's offset line) and fits inside curr.len, trim start
          if (v > 1e-9 && v < curr.len - 1e-6) {
            startTrimPt[i] = miterPt;
          }
          // If u < 0 (prev.offEnd protrudes past curr's offset line) and fits inside prev.len, trim end
          if (u < -1e-9 && -u < prev.len - 1e-6) {
            endTrimPt[prevIdx] = miterPt;
          }
        }
      }
    }

    // 1. Add each edge's outward seam strip quad
    for (let i = 0; i < m; i += 1) {
      const e = edges[i]!;
      if (e.allowance <= GEOM_EPS) continue;
      const sPt = startTrimPt[i]!;
      const ePt = endTrimPt[i]!;
      pushIfValidArea(unionPieces, [e.p0, e.p1, ePt, sPt]);
    }

    // 2. Add each convex corner cap
    for (let i = 0; i < m; i += 1) {
      const prevIdx = (i + m - 1) % m;
      const prev = edges[prevIdx]!;
      const curr = edges[i]!;
      const cross = cross2D(prev.tx, prev.ty, curr.tx, curr.ty);
      if (cross <= 1e-10) continue; // concave or collinear handled by union of quads

      const dPrev = prev.allowance;
      const dCurr = curr.allowance;
      const dMax = Math.max(dPrev, dCurr);
      const dMin = Math.min(dPrev, dCurr);
      if (dMax <= GEOM_EPS) continue;

      const vertex = curr.p0;
      const prevEnd = endTrimPt[prevIdx]!;
      const currStart = startTrimPt[i]!;

      // Compute exact infinite offset line intersection
      const wx = curr.offStart[0] - prev.offEnd[0];
      const wy = curr.offStart[1] - prev.offEnd[1];
      const u = cross2D(wx, wy, curr.tx, curr.ty) / cross;
      const v = cross2D(wx, wy, prev.tx, prev.ty) / cross;
      const miterPt: Point2D = [
        prev.offEnd[0] + u * prev.tx,
        prev.offEnd[1] + u * prev.ty,
      ];
      const miterDist = dist2D(vertex, miterPt);

      if (spec.cornerJoin === 'bevel') {
        if (dMin <= GEOM_EPS && miterDist <= miterLimit * dMax + 1e-7 && u >= -1e-9 && v <= 1e-9) {
          pushIfValidArea(unionPieces, [vertex, prevEnd, miterPt, currStart]);
        } else {
          pushIfValidArea(unionPieces, [vertex, prevEnd, currStart]);
        }
        continue;
      }

      if (spec.cornerJoin === 'round') {
        if (dMin > GEOM_EPS) {
          const arcPts = buildRoundCornerArc(
            vertex,
            [prev.nx, prev.ny],
            [curr.nx, curr.ny],
            dPrev,
            dCurr,
            arcToleranceMm,
          );
          if (arcPts.length >= 2) {
            pushIfValidArea(unionPieces, [vertex, prevEnd, ...arcPts, currStart]);
          } else {
            pushIfValidArea(unionPieces, [vertex, prevEnd, currStart]);
          }
        } else if (miterDist <= miterLimit * dMax + 1e-7 && u >= -1e-9 && v <= 1e-9) {
          pushIfValidArea(unionPieces, [vertex, prevEnd, miterPt, currStart]);
        } else {
          pushIfValidArea(unionPieces, [vertex, prevEnd, currStart]);
        }
        continue;
      }

      if (spec.cornerJoin === 'notched-v') {
        // Build miter (or clamped bevel) outer cap first, then subtract a crisp V-notch wedge
        // stopping safely outside `vertex` so the net corner is never penetrated.
        const useMiter = miterDist <= miterLimit * dMax + 1e-7 && u >= -1e-9 && v <= 1e-9;
        if (useMiter) {
          pushIfValidArea(unionPieces, [vertex, prevEnd, miterPt, currStart]);
        } else {
          const clamped = buildClampedMiterCap(vertex, prev, curr, prevEnd, currStart, miterLimit * dMax);
          pushIfValidArea(unionPieces, clamped);
        }

        if (dMin > GEOM_EPS) {
          // Bisector pointing strictly outward from corner vertex
          const bxRaw = prev.nx + curr.nx;
          const byRaw = prev.ny + curr.ny;
          const bLen = Math.hypot(bxRaw, byRaw);
          if (bLen > 1e-9) {
            const bx = bxRaw / bLen;
            const by = byRaw / bLen;
            const reliefBridge = Math.min(0.4, 0.2 * dMin);
            const apex: Point2D = [vertex[0] + bx * reliefBridge, vertex[1] + by * reliefBridge];
            const halfAng = ((notchAngleDeg * Math.PI) / 180) * 0.5;
            const reach = Math.max(miterDist, dMax * miterLimit) + dMax + 2.0;
            const baseAngle = Math.atan2(by, bx);
            const aLeft = baseAngle - halfAng;
            const aRight = baseAngle + halfAng;
            const pLeft: Point2D = [apex[0] + reach * Math.cos(aLeft), apex[1] + reach * Math.sin(aLeft)];
            const pRight: Point2D = [apex[0] + reach * Math.cos(aRight), apex[1] + reach * Math.sin(aRight)];
            const pMid: Point2D = [apex[0] + reach * 1.2 * bx, apex[1] + reach * 1.2 * by];
            pushIfValidArea(notchCutouts, [apex, pLeft, pMid, pRight]);
          }
        }
        continue;
      }

      // Default `'miter'`
      if (miterDist <= miterLimit * dMax + 1e-7 && u >= -1e-9 && v <= 1e-9) {
        pushIfValidArea(unionPieces, [vertex, prevEnd, miterPt, currStart]);
      } else {
        diagnostics.push({
          severity: 'info',
          code: 'MITER_CLAMPED',
          message: `Convex corner at vertex ${String(i)} exceeded miterLimit ${String(miterLimit)}; bevel-clamped.`,
          index: i,
        });
        const clamped = buildClampedMiterCap(vertex, prev, curr, prevEnd, currStart, miterLimit * dMax);
        pushIfValidArea(unionPieces, clamped);
      }
    }

    let combined: MultiPolygon2D = kernel.booleanOp('union', unionPieces, [], 'positive');
    if (notchCutouts.length > 0 && combined.length > 0) {
      combined = kernel.booleanOp('difference', combined, notchCutouts, 'non-zero');
    }
    finalOuter = selectLargestPositiveRing(combined, netCcw);
  }

  // Offset interior holes inward cleanly (shrinking opening by holeAllowanceMm)
  const outputHoles: Point2D[][] = [];
  if (options?.cutHoles !== undefined) {
    for (let h = 0; h < options.cutHoles.length; h += 1) {
      const hole = options.cutHoles[h];
      if (hole === undefined || hole.length < 3) continue;
      const holeClean = cleanPolygonVertices(hole);
      if (holeClean.length < 3 || Math.abs(signedPolygonArea(holeClean)) <= 1e-9) {
        diagnostics.push({
          severity: 'warning',
          code: 'HOLE_COLLAPSED',
          message: `Interior hole at index ${String(h)} is degenerate and collapsed.`,
          index: h,
        });
        continue;
      }
      const holeCcw = ensurePolygonWinding(holeClean, true);
      if (holeAllowanceMm === 0) {
        outputHoles.push([...ensurePolygonWinding(holeCcw, false)]);
        continue;
      }
      const shrunk = kernel.offset([holeCcw], -holeAllowanceMm, {
        joinType: spec.cornerJoin === 'round' ? 'round' : spec.cornerJoin === 'bevel' ? 'bevel' : 'miter',
        miterLimit,
        arcToleranceMm,
      });
      if (shrunk.paths.length === 0 || shrunk.collapsedInputCount > 0) {
        diagnostics.push({
          severity: 'warning',
          code: 'HOLE_COLLAPSED',
          message: `Interior hole at index ${String(h)} collapsed under ${String(holeAllowanceMm)} mm inward seam allowance.`,
          index: h,
        });
      }
      for (const ring of shrunk.paths) {
        if (ring.length >= 3 && Math.abs(signedPolygonArea(ring)) > 1e-9) {
          outputHoles.push([...ensurePolygonWinding(ring, false)]);
        }
      }
    }
  }

  const finalCleaned = cleanPolygonVertices(finalOuter);
  const orientedOuter = ensurePolygonWinding(finalCleaned, true);
  const isSimple = !hasSelfIntersections(orientedOuter);

  return {
    cutContour: orientedOuter,
    cutHoles: outputHoles,
    appliedEdgeAllowancesMm: appliedAllowances,
    isSimple,
    diagnostics,
  };
}

function buildClampedMiterCap(
  vertex: Point2D,
  prev: OffsetEdgeInfo,
  curr: OffsetEdgeInfo,
  prevEnd: Point2D,
  currStart: Point2D,
  maxDist: number,
): readonly Point2D[] {
  const bxRaw = prev.nx + curr.nx;
  const byRaw = prev.ny + curr.ny;
  const bLen = Math.hypot(bxRaw, byRaw);
  if (bLen <= 1e-9) {
    return [vertex, prevEnd, currStart];
  }
  const bx = bxRaw / bLen;
  const by = byRaw / bLen;
  // Clip plane perpendicular to bisector at distance maxDist from vertex: (p - vertex)·b = maxDist
  const dotPrev = prev.tx * bx + prev.ty * by;
  const dotCurr = curr.tx * bx + curr.ty * by;
  const curPrevProj = (prevEnd[0] - vertex[0]) * bx + (prevEnd[1] - vertex[1]) * by;
  const curCurrProj = (currStart[0] - vertex[0]) * bx + (currStart[1] - vertex[1]) * by;

  const pts: Point2D[] = [vertex, prevEnd];
  if (Math.abs(dotPrev) > 1e-9) {
    const t = (maxDist - curPrevProj) / dotPrev;
    if (t > 0 && t < maxDist * 4) {
      pts.push([prevEnd[0] + t * prev.tx, prevEnd[1] + t * prev.ty]);
    }
  }
  if (Math.abs(dotCurr) > 1e-9) {
    const t = (maxDist - curCurrProj) / dotCurr;
    if (t < 0 && -t < maxDist * 4) {
      pts.push([currStart[0] + t * curr.tx, currStart[1] + t * curr.ty]);
    }
  }
  pts.push(currStart);
  return pts;
}

function selectLargestPositiveRing(
  rings: MultiPolygon2D,
  fallback: readonly Point2D[],
): readonly Point2D[] {
  let best: readonly Point2D[] | undefined;
  let bestArea = -1;
  for (const ring of rings) {
    const area = signedPolygonArea(ring);
    if (area > bestArea) {
      bestArea = area;
      best = ring;
    }
  }
  return best ?? fallback;
}
