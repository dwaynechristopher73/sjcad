/**
 * Deterministic 2D hide & sheet pattern nesting engine (`L-03`, `L-04` `BEAT`).
 *
 * Pipeline (ADR 006 §3, R2 §4.5.5):
 *   1. Compute usable hide region `H_usable = erode(boundary, borderMarginMm) \ defectZones`.
 *   2. Pre-inflate each part's cut contour by `delta = 0.5 * (partSpacingMm + laserKerfMm)`.
 *   3. Evaluate Bottom-Left-Fill (BLF) over exact feasible boundary vertices
 *      `F_i = IFP(H_usable, P_i) \ ⋃_{j < i} NFP(P_j, P_i)` (with exact 0-area pinch-slot
 *      recovery so exact-tiling benchmarks pack tightly with zero gap).
 *   4. Run deterministic Seeded Simulated Annealing (Mulberry32 PRNG) perturbing placement
 *      sequence and grain-legal rotations within `maxIterations` and `timeBudgetMs`.
 *   5. Execute mandatory exact `Polygon2DKernel` post-verification confirming zero pairwise
 *      inflated overlaps and zero excursions outside `H_usable`.
 */

import {
  computePolygonsBounds,
  createClipper2PolygonKernel,
  ensurePolygonWinding,
  signedPolygonArea,
  type Bounds2D,
  type MultiPolygon2D,
  type Polygon2D,
  type Polygon2DKernel,
} from '@sjcad/interchange';
import type { Point2D } from '../stitch-line.js';
import { LeatherPatternError } from '../patterns/pattern-schema.js';
import {
  cleanRing,
  computeMultiPolygonArea,
  createMulberry32,
  normalizeAngleRad,
  polygonCentroid,
  transformPolygon,
  translateMultiPolygon,
  translatePolygon,
} from './geometry-2d.js';
import type {
  NestablePartInput,
  NestedPartPlacement,
  NestingResult,
  NestingSheetSpec,
} from './nesting-schema.js';
import { computeAllowedRotations, NfpCache, type ComputedIfp } from './nfp.js';

interface OrientedVariant {
  readonly variantKey: string;
  readonly rotationRad: number;
  readonly mirrored: boolean;
  readonly effectiveGrainAngleRad: number;
  /** Anchor offset subtracted from rotated cut/inflated contour so local vertex 0 is `(0, 0)`. */
  readonly anchorOffset: Point2D;
  /** Cut contour in local anchor frame (`localCut[0] === [0, 0]`). */
  readonly localCut: Polygon2D;
  /** Clearance-inflated contour in local anchor frame (used for IFP/NFP & overlap check). */
  readonly localInflated: Polygon2D;
  readonly localBounds: Bounds2D;
  readonly ifp: ComputedIfp;
}

interface PreparedPartType {
  readonly patternId: string;
  readonly cutAreaMm2: number;
  readonly bboxWidthMm: number;
  readonly bboxHeightMm: number;
  readonly variants: readonly OrientedVariant[];
  readonly feasibleVariantIndices: readonly number[];
}

interface PartInstance {
  readonly partType: PreparedPartType;
  readonly instanceIndex: number;
}

interface SheetPlacedRecord {
  readonly instance: PartInstance;
  readonly variant: OrientedVariant;
  readonly anchorPos: Point2D;
  readonly placedInflated: Polygon2D;
  readonly placedInflatedBounds: Bounds2D;
}

interface DecodedLayout {
  readonly sheets: readonly (readonly SheetPlacedRecord[])[];
  readonly unplacedPatternIds: readonly string[];
  readonly sheetsUsed: number;
  readonly sheet0BboxArea: number;
  readonly sheet0StripLength: number;
  readonly placedAreaMm2: number;
  readonly score: number;
}

function nowMs(): number {
  const perf = (globalThis as { readonly performance?: { readonly now?: () => number } })
    .performance;
  return typeof perf?.now === 'function' ? perf.now() : Date.now();
}

function boundsDisjoint(a: Bounds2D, b: Bounds2D, eps = 1e-6): boolean {
  return (
    a.max[0] < b.min[0] - eps ||
    b.max[0] < a.min[0] - eps ||
    a.max[1] < b.min[1] - eps ||
    b.max[1] < a.min[1] - eps
  );
}

interface BoundedRing {
  readonly ring: Polygon2D;
  readonly area: number;
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

function buildBoundedRings(multi: MultiPolygon2D): readonly BoundedRing[] {
  const out: BoundedRing[] = [];
  for (const ring of multi) {
    if (ring.length < 3) continue;
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const pt of ring) {
      if (pt[0] < minX) minX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] > maxY) maxY = pt[1];
    }
    out.push({ ring, area: signedPolygonArea(ring), minX, minY, maxX, maxY });
  }
  return out;
}

function pointInRingFast(pt: Point2D, br: BoundedRing): 'inside' | 'on' | 'outside' {
  const px = pt[0];
  const py = pt[1];
  const eps = 1e-6;
  if (px < br.minX - eps || px > br.maxX + eps || py < br.minY - eps || py > br.maxY + eps) {
    return 'outside';
  }
  const ring = br.ring;
  const n = ring.length;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const a = ring[j]!;
    const b = ring[i]!;
    const ax = a[0];
    const ay = a[1];
    const bx = b[0];
    const by = b[1];
    // On-segment check
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq <= 1e-24) {
      if (Math.hypot(px - ax, py - ay) <= eps) return 'on';
    } else {
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
      const projX = ax + t * dx;
      const projY = ay + t * dy;
      if (Math.hypot(px - projX, py - projY) <= eps) {
        return 'on';
      }
    }
    if ((ay > py) !== (by > py)) {
      const xInter = ax + ((py - ay) * (bx - ax)) / (by - ay);
      if (px < xInter) {
        inside = !inside;
      }
    }
  }
  return inside ? 'inside' : 'outside';
}

function pointInsideBoundedMultiStrict(pt: Point2D, rings: readonly BoundedRing[]): boolean {
  let insideOuter = false;
  for (const br of rings) {
    if (br.area > 1e-9) {
      if (pointInRingFast(pt, br) === 'inside') {
        insideOuter = true;
      }
    } else if (br.area < -1e-9) {
      if (pointInRingFast(pt, br) === 'inside') {
        return false;
      }
    }
  }
  return insideOuter;
}

function pointInsideOrOnBoundedMulti(pt: Point2D, rings: readonly BoundedRing[]): boolean {
  let inOuter = false;
  for (const br of rings) {
    if (br.area > 1e-9) {
      const cls = pointInRingFast(pt, br);
      if (cls === 'inside' || cls === 'on') {
        inOuter = true;
      }
    } else if (br.area < -1e-9) {
      if (pointInRingFast(pt, br) === 'inside') {
        return false;
      }
    }
  }
  return inOuter;
}

function isPlacementValidExact(
  candidatePos: Point2D,
  variant: OrientedVariant,
  usableHide: MultiPolygon2D,
  placedOnSheet: readonly SheetPlacedRecord[],
  kernel: Polygon2DKernel,
): boolean {
  const placedInf = translatePolygon(variant.localInflated, candidatePos[0], candidatePos[1]);
  const placedBounds: Bounds2D = {
    min: [variant.localBounds.min[0] + candidatePos[0], variant.localBounds.min[1] + candidatePos[1]],
    max: [variant.localBounds.max[0] + candidatePos[0], variant.localBounds.max[1] + candidatePos[1]],
  };

  // Fast pairwise overlap check via AABB + Clipper2 intersection
  for (const other of placedOnSheet) {
    if (boundsDisjoint(placedBounds, other.placedInflatedBounds)) {
      continue;
    }
    const inter = kernel.booleanOp('intersection', [placedInf], [other.placedInflated], 'non-zero');
    if (Math.abs(computeMultiPolygonArea(inter)) > 1e-5) {
      return false;
    }
  }

  // Exact containment inside H_usable
  const diff = kernel.booleanOp('difference', [placedInf], usableHide, 'non-zero');
  if (Math.abs(computeMultiPolygonArea(diff)) > 1e-5) {
    return false;
  }

  return true;
}

function segmentIntersectionPoint(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  d: Point2D,
): Point2D | null {
  const rX = b[0] - a[0];
  const rY = b[1] - a[1];
  const sX = d[0] - c[0];
  const sY = d[1] - c[1];
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) <= 1e-12) return null;
  const qpX = c[0] - a[0];
  const qpY = c[1] - a[1];
  const t = (qpX * sY - qpY * sX) / denom;
  const u = (qpX * rY - qpY * rX) / denom;
  if (t >= -1e-7 && t <= 1 + 1e-7 && u >= -1e-7 && u <= 1 + 1e-7) {
    return [a[0] + t * rX, a[1] + t * rY];
  }
  return null;
}

function scoreCandidatePoint(
  pt: Point2D,
  variant: OrientedVariant,
  sheetBounds: Bounds2D | null,
  sheetKind: 'rectangle' | 'irregular-hide',
  hideGrainAngleRad: number,
  hideAnchor: Point2D,
  sheetHeightMm: number,
): number {
  const pMinX = pt[0] + variant.localBounds.min[0];
  const pMinY = pt[1] + variant.localBounds.min[1];
  const pMaxX = pt[0] + variant.localBounds.max[0];
  const pMaxY = pt[1] + variant.localBounds.max[1];

  const newMinX = sheetBounds !== null ? Math.min(sheetBounds.min[0], pMinX) : pMinX;
  const newMinY = sheetBounds !== null ? Math.min(sheetBounds.min[1], pMinY) : pMinY;
  const newMaxX = sheetBounds !== null ? Math.max(sheetBounds.max[0], pMaxX) : pMaxX;
  const newMaxY = sheetBounds !== null ? Math.max(sheetBounds.max[1], pMaxY) : pMaxY;

  const bboxW = newMaxX - newMinX;
  const bboxH = newMaxY - newMinY;
  const bboxArea = bboxW * bboxH;

  if (sheetKind === 'rectangle') {
    // Bottom-left strip compaction: minimize strip length + bounding-box area + bottom-left tie-break
    const normArea = bboxArea / Math.max(1, sheetHeightMm);
    return bboxW * 1.0 + normArea * 0.15 + pMinX * 0.05 + pMinY * 0.01;
  }

  // Irregular hide: pack tightly along backbone grain axis toward hide anchor
  const cosG = Math.cos(hideGrainAngleRad);
  const sinG = Math.sin(hideGrainAngleRad);
  const cx = 0.5 * (pMinX + pMaxX);
  const cy = 0.5 * (pMinY + pMaxY);
  const alongBackbone = (cx - hideAnchor[0]) * cosG + (cy - hideAnchor[1]) * sinG;
  const distAnchor = Math.hypot(cx - hideAnchor[0], cy - hideAnchor[1]);
  return bboxArea * 0.002 + alongBackbone * 1.0 + distAnchor * 0.35 + pMinY * 0.05;
}

function findBestPlacementOnSheet(
  variant: OrientedVariant,
  usableHide: MultiPolygon2D,
  placedOnSheet: readonly SheetPlacedRecord[],
  sheetBounds: Bounds2D | null,
  sheetKind: 'rectangle' | 'irregular-hide',
  hideGrainAngleRad: number,
  hideAnchor: Point2D,
  sheetHeightMm: number,
  cache: NfpCache,
  kernel: Polygon2DKernel,
): Point2D | null {
  if (!variant.ifp.hasFeasibleLocation) {
    return null;
  }

  // Compute union of translated NFPs for all parts already on this sheet
  const translatedNfps: MultiPolygon2D[] = [];
  const allNfpRings: Polygon2D[] = [];
  for (const placed of placedOnSheet) {
    const baseNfp = cache.getOrComputeNfp(
      placed.variant.variantKey,
      placed.variant.localInflated,
      variant.variantKey,
      variant.localInflated,
      kernel,
    );
    if (baseNfp.length > 0) {
      const shifted = translateMultiPolygon(baseNfp, placed.anchorPos[0], placed.anchorPos[1]);
      translatedNfps.push(shifted);
      for (const r of shifted) {
        allNfpRings.push(r);
      }
    }
  }

  const remaining: MultiPolygon2D =
    allNfpRings.length > 0 && variant.ifp.polygons.length > 0
      ? kernel.booleanOp('difference', variant.ifp.polygons, allNfpRings, 'non-zero')
      : variant.ifp.polygons;

  // Gather candidate points: primary vertices from `remaining`, plus exact-fit pinch candidates
  // from IFP vertices, NFP vertices, and IFP/NFP intersections when slots are zero-width/zero-area.
  const candidates: { readonly pt: Point2D; readonly fromRemaining: boolean; readonly score: number }[] = [];
  const seen = new Set<string>();
  const addCandidate = (pt: Point2D, fromRemaining: boolean): void => {
    const key = `${Math.round(pt[0] * 1e4)},${Math.round(pt[1] * 1e4)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const sc = scoreCandidatePoint(
      pt,
      variant,
      sheetBounds,
      sheetKind,
      hideGrainAngleRad,
      hideAnchor,
      sheetHeightMm,
    );
    candidates.push({ pt, fromRemaining, score: sc });
  };

  for (const ring of remaining) {
    for (const pt of ring) {
      addCandidate(pt, true);
    }
  }

  // Always include IFP boundary vertices & degenerate exact-fit candidates so 0-area exact-fit
  // puzzle slots (e.g. closing the final quadrant of an exact-tiling benchmark) are discovered.
  const boundedIfp = buildBoundedRings(variant.ifp.polygons);
  const boundedNfps = translatedNfps.map(buildBoundedRings);

  const isPointFeasibleQuick = (pt: Point2D): boolean => {
    if (boundedIfp.length > 0 && !pointInsideOrOnBoundedMulti(pt, boundedIfp)) {
      return false;
    }
    for (const nfpRings of boundedNfps) {
      if (pointInsideBoundedMultiStrict(pt, nfpRings)) {
        return false;
      }
    }
    return true;
  };

  for (const pt of variant.ifp.degenerateCandidates) {
    if (isPointFeasibleQuick(pt)) {
      addCandidate(pt, false);
    }
  }
  for (const ring of variant.ifp.polygons) {
    for (const pt of ring) {
      if (isPointFeasibleQuick(pt)) {
        addCandidate(pt, false);
      }
    }
  }

  // Always include NFP vertices so exact-fit 0-area concave interlocking pockets (e.g. L-shapes
  // pinched between two placed parts while open space still exists to the right) are discovered.
  for (const nfp of translatedNfps) {
    for (const ring of nfp) {
      for (const pt of ring) {
        if (isPointFeasibleQuick(pt)) {
          addCandidate(pt, false);
        }
      }
    }
  }

  // If `remaining` had no 2D vertices, also test IFP-edge vs NFP-edge intersections
  if (remaining.length === 0 && translatedNfps.length > 0) {
    // Check IFP boundary intersections with NFP boundaries (recovers exact 1D tight-fit contacts)
    for (const ifpRing of variant.ifp.polygons) {
      for (let i = 0; i < ifpRing.length; i += 1) {
        const a = ifpRing[i]!;
        const b = ifpRing[(i + 1) % ifpRing.length]!;
        for (const nfpRing of allNfpRings) {
          for (let j = 0; j < nfpRing.length; j += 1) {
            const c = nfpRing[j]!;
            const d = nfpRing[(j + 1) % nfpRing.length]!;
            const hit = segmentIntersectionPoint(a, b, c, d);
            if (hit !== null && isPointFeasibleQuick(hit)) {
              addCandidate(hit, false);
            }
          }
        }
      }
    }
  }

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((a, b) => a.score - b.score);

  // Return first candidate passing exact overlap & containment check
  const maxExactChecks = Math.min(candidates.length, 24);
  for (let i = 0; i < maxExactChecks; i += 1) {
    const cand = candidates[i]!;
    if (isPlacementValidExact(cand.pt, variant, usableHide, placedOnSheet, kernel)) {
      return cand.pt;
    }
  }

  return null;
}

function decodeSequence(
  instances: readonly PartInstance[],
  order: readonly number[],
  variantChoices: readonly number[],
  tryAllRotationsGreedily: boolean,
  usableHide: MultiPolygon2D,
  sheetKind: 'rectangle' | 'irregular-hide',
  hideGrainAngleRad: number,
  hideAnchor: Point2D,
  sheetHeightMm: number,
  cache: NfpCache,
  kernel: Polygon2DKernel,
): DecodedLayout {
  const sheets: SheetPlacedRecord[][] = [];
  const sheetBoundsList: (Bounds2D | null)[] = [];
  const unplacedPatternIds: string[] = [];
  let placedAreaMm2 = 0;

  for (let idx = 0; idx < order.length; idx += 1) {
    const instIdx = order[idx]!;
    const inst = instances[instIdx]!;
    const feasibleVars = inst.partType.feasibleVariantIndices;
    if (feasibleVars.length === 0) {
      unplacedPatternIds.push(inst.partType.patternId);
      continue;
    }

    const chosenPos = variantChoices[instIdx] ?? 0;
    const preferredVarIdx = feasibleVars[chosenPos % feasibleVars.length]!;
    const candidateVarIndices = tryAllRotationsGreedily
      ? feasibleVars
      : [preferredVarIdx, ...feasibleVars.filter((v) => v !== preferredVarIdx)];

    let placedSuccessfully = false;

    // Try placing on existing sheets first
    for (let s = 0; s < sheets.length; s += 1) {
      const sheetRecords = sheets[s]!;
      const curBounds = sheetBoundsList[s] ?? null;

      let bestVar: OrientedVariant | null = null;
      let bestPos: Point2D | null = null;
      let bestScore = Number.POSITIVE_INFINITY;

      const varsToTry = tryAllRotationsGreedily ? candidateVarIndices : [preferredVarIdx];
      for (const vIdx of varsToTry) {
        const variant = inst.partType.variants[vIdx]!;
        const pos = findBestPlacementOnSheet(
          variant,
          usableHide,
          sheetRecords,
          curBounds,
          sheetKind,
          hideGrainAngleRad,
          hideAnchor,
          sheetHeightMm,
          cache,
          kernel,
        );
        if (pos !== null) {
          const sc = scoreCandidatePoint(
            pos,
            variant,
            curBounds,
            sheetKind,
            hideGrainAngleRad,
            hideAnchor,
            sheetHeightMm,
          );
          if (sc < bestScore) {
            bestScore = sc;
            bestVar = variant;
            bestPos = pos;
          }
        }
      }

      if (bestVar !== null && bestPos !== null) {
        const placedInf = translatePolygon(bestVar.localInflated, bestPos[0], bestPos[1]);
        const pBounds: Bounds2D = {
          min: [bestVar.localBounds.min[0] + bestPos[0], bestVar.localBounds.min[1] + bestPos[1]],
          max: [bestVar.localBounds.max[0] + bestPos[0], bestVar.localBounds.max[1] + bestPos[1]],
        };
        sheetRecords.push({
          instance: inst,
          variant: bestVar,
          anchorPos: bestPos,
          placedInflated: placedInf,
          placedInflatedBounds: pBounds,
        });
        sheetBoundsList[s] =
          curBounds === null
            ? pBounds
            : {
                min: [Math.min(curBounds.min[0], pBounds.min[0]), Math.min(curBounds.min[1], pBounds.min[1])],
                max: [Math.max(curBounds.max[0], pBounds.max[0]), Math.max(curBounds.max[1], pBounds.max[1])],
              };
        placedAreaMm2 += inst.partType.cutAreaMm2;
        placedSuccessfully = true;
        break;
      }
    }

    // If not placed on existing sheets, spawn a new sheet
    if (!placedSuccessfully) {
      let placedNew = false;
      for (const vIdx of candidateVarIndices) {
        const variant = inst.partType.variants[vIdx]!;
        const pos = findBestPlacementOnSheet(
          variant,
          usableHide,
          [],
          null,
          sheetKind,
          hideGrainAngleRad,
          hideAnchor,
          sheetHeightMm,
          cache,
          kernel,
        );
        if (pos !== null) {
          const placedInf = translatePolygon(variant.localInflated, pos[0], pos[1]);
          const pBounds: Bounds2D = {
            min: [variant.localBounds.min[0] + pos[0], variant.localBounds.min[1] + pos[1]],
            max: [variant.localBounds.max[0] + pos[0], variant.localBounds.max[1] + pos[1]],
          };
          sheets.push([
            {
              instance: inst,
              variant,
              anchorPos: pos,
              placedInflated: placedInf,
              placedInflatedBounds: pBounds,
            },
          ]);
          sheetBoundsList.push(pBounds);
          placedAreaMm2 += inst.partType.cutAreaMm2;
          placedNew = true;
          break;
        }
      }
      if (!placedNew) {
        unplacedPatternIds.push(inst.partType.patternId);
      }
    }
  }

  const sheetsUsed = sheets.length;
  const b0 = sheetBoundsList[0] ?? null;
  const sheet0StripLength = b0 !== null ? b0.max[0] - b0.min[0] : 0;
  const sheet0BboxArea = b0 !== null ? (b0.max[0] - b0.min[0]) * (b0.max[1] - b0.min[1]) : 0;

  const sheet0Area = (sheets[0] ?? []).reduce((acc, rec) => acc + rec.instance.partType.cutAreaMm2, 0);
  const bboxUtil = sheet0BboxArea > 1e-9 ? Math.min(1, sheet0Area / sheet0BboxArea) : 0;

  const score =
    unplacedPatternIds.length * 1e12 +
    sheetsUsed * 1e9 +
    (1 - bboxUtil) * 1e6 +
    sheet0StripLength * 100 +
    sheet0BboxArea * 0.01;

  return {
    sheets,
    unplacedPatternIds,
    sheetsUsed,
    sheet0BboxArea,
    sheet0StripLength,
    placedAreaMm2,
    score,
  };
}

/**
 * Deterministically nest 2D leather patterns onto a rectangular sheet or irregular hide
 * with defect-zone exclusion, grain-angle locks, kerf + spacing inflation, BLF + Seeded SA,
 * and mandatory exact Clipper2 post-verification (`L-03`, `L-04` `BEAT`).
 */
export function nestLeatherPatterns(
  sheet: NestingSheetSpec,
  parts: readonly NestablePartInput[],
  polygonKernel: Polygon2DKernel = createClipper2PolygonKernel(),
): NestingResult {
  const tStart = nowMs();

  // Validate sheet spec
  if (sheet.boundaryPolygon.length < 3) {
    throw new LeatherPatternError(
      'INVALID_NESTING_SPEC',
      `Sheet "${sheet.id}" boundaryPolygon requires at least 3 vertices.`,
    );
  }
  const rawOuter = cleanRing(sheet.boundaryPolygon, false);
  const rawOuterArea = Math.abs(signedPolygonArea(rawOuter));
  if (rawOuter.length < 3 || rawOuterArea <= 1e-6) {
    throw new LeatherPatternError(
      'INVALID_NESTING_SPEC',
      `Sheet "${sheet.id}" boundaryPolygon has zero or degenerate area.`,
    );
  }
  if (!Number.isFinite(sheet.borderMarginMm) || sheet.borderMarginMm < 0) {
    throw new LeatherPatternError(
      'INVALID_NESTING_SPEC',
      `borderMarginMm must be finite and >= 0; received ${String(sheet.borderMarginMm)}.`,
    );
  }
  if (!Number.isFinite(sheet.partSpacingMm) || sheet.partSpacingMm < 0) {
    throw new LeatherPatternError(
      'INVALID_NESTING_SPEC',
      `partSpacingMm must be finite and >= 0; received ${String(sheet.partSpacingMm)}.`,
    );
  }
  if (!Number.isFinite(sheet.laserKerfMm) || sheet.laserKerfMm < 0) {
    throw new LeatherPatternError(
      'INVALID_NESTING_SPEC',
      `laserKerfMm must be finite and >= 0; received ${String(sheet.laserKerfMm)}.`,
    );
  }
  if (!Number.isFinite(sheet.hideGrainAngleRad)) {
    throw new LeatherPatternError('INVALID_NESTING_SPEC', 'hideGrainAngleRad must be finite.');
  }
  if (!Number.isFinite(sheet.maxIterations) || sheet.maxIterations < 0) {
    throw new LeatherPatternError(
      'INVALID_NESTING_SPEC',
      `maxIterations must be finite and >= 0; received ${String(sheet.maxIterations)}.`,
    );
  }
  if (!Number.isFinite(sheet.timeBudgetMs) || sheet.timeBudgetMs <= 0) {
    throw new LeatherPatternError(
      'INVALID_NESTING_SPEC',
      `timeBudgetMs must be finite and > 0; received ${String(sheet.timeBudgetMs)}.`,
    );
  }

  const warnings: string[] = [];

  // 1. Compute usable hide region H_usable = erode(boundary, borderMarginMm) \ defectZones
  const outerCcw = ensurePolygonWinding(rawOuter, true);
  let usableHide: MultiPolygon2D;
  if (sheet.borderMarginMm > 0) {
    const eroded = polygonKernel.offset([outerCcw], -sheet.borderMarginMm, {
      joinType: 'miter',
      miterLimit: 2.5,
    });
    usableHide = eroded.paths;
  } else {
    usableHide = [outerCcw];
  }

  if (sheet.defectZones.length > 0 && usableHide.length > 0) {
    const defectRings: Polygon2D[] = [];
    for (const defect of sheet.defectZones) {
      const cleanedDefect = cleanRing(defect.polygon, false);
      if (cleanedDefect.length >= 3 && Math.abs(signedPolygonArea(cleanedDefect)) > 1e-6) {
        defectRings.push(ensurePolygonWinding(cleanedDefect, true));
      }
    }
    if (defectRings.length > 0) {
      usableHide = polygonKernel.booleanOp('difference', usableHide, defectRings, 'non-zero');
    }
  }

  const usableSheetAreaMm2 = Math.max(0, computeMultiPolygonArea(usableHide));
  const hideBounds = computePolygonsBounds(usableHide);
  const sheetHeightMm = hideBounds !== null ? hideBounds.max[1] - hideBounds.min[1] : 1;
  const hideAnchor: Point2D =
    usableHide.length > 0 ? polygonCentroid(usableHide[0]!) : [0, 0];

  const rawHalfClearance = 0.5 * (sheet.partSpacingMm + sheet.laserKerfMm);
  // Add 1 µm numerical quantization guard when spacing/kerf > 0 so rotated placements have exact 0 overlap
  const halfClearanceDelta = rawHalfClearance > 0 ? rawHalfClearance + 1e-3 : 0;
  const cache = new NfpCache();

  // 2. Prepare part types, oriented variants, clearance inflation & cached IFPs
  const instances: PartInstance[] = [];
  for (const input of parts) {
    if (!Number.isInteger(input.quantity) || input.quantity < 0) {
      throw new LeatherPatternError(
        'INVALID_NESTING_SPEC',
        `Part "${input.patternId}" quantity must be a non-negative integer; received ${String(input.quantity)}.`,
      );
    }
    if (input.quantity === 0) continue;

    const rawCut = input.cutContour ?? input.pattern?.cutContour;
    if (rawCut === undefined || rawCut.length < 3) {
      throw new LeatherPatternError(
        'INVALID_NESTING_SPEC',
        `Part "${input.patternId}" requires a valid cutContour with >= 3 vertices.`,
      );
    }
    const cleanedCut = cleanRing(ensurePolygonWinding(rawCut, true), true);
    const cutAreaMm2 = Math.abs(signedPolygonArea(cleanedCut));
    if (cleanedCut.length < 3 || cutAreaMm2 <= 1e-6) {
      throw new LeatherPatternError(
        'INVALID_NESTING_SPEC',
        `Part "${input.patternId}" cutContour has zero or degenerate area.`,
      );
    }

    let inflatedBase: Polygon2D = cleanedCut;
    if (halfClearanceDelta > 0) {
      const infRes = polygonKernel.offset([cleanedCut], halfClearanceDelta, {
        joinType: 'miter',
        miterLimit: 2.0,
      });
      const largest = infRes.paths.reduce<Polygon2D | undefined>((best, ring) => {
        if (best === undefined || signedPolygonArea(ring) > signedPolygonArea(best)) {
          return ring;
        }
        return best;
      }, undefined);
      if (largest !== undefined && largest.length >= 3) {
        inflatedBase = cleanRing(ensurePolygonWinding(largest, true), true);
      }
    }

    const partGrain = input.grainDirectionRad ?? input.pattern?.grainDirectionRad ?? 0;
    const allowedRotations = computeAllowedRotations(
      input.grainLock,
      sheet.hideGrainAngleRad,
      partGrain,
      input.angleStepDeg,
    );
    const mirrorFlags: readonly boolean[] = input.allowMirror === true ? [false, true] : [false];

    const variants: OrientedVariant[] = [];
    const feasibleVariantIndices: number[] = [];

    for (const mirrored of mirrorFlags) {
      for (let rIdx = 0; rIdx < allowedRotations.length; rIdx += 1) {
        const rotRad = allowedRotations[rIdx]!;
        const rotCut = ensurePolygonWinding(
          transformPolygon(cleanedCut, rotRad, 0, 0, mirrored),
          true,
        );
        const rotInf = ensurePolygonWinding(
          transformPolygon(inflatedBase, rotRad, 0, 0, mirrored),
          true,
        );
        // Shift both cut & inflated contours by the same anchor (rotInf[0]) so 0 ∈ ∂localInflated
        const anchor = rotInf[0]!;
        const localCut = translatePolygon(rotCut, -anchor[0], -anchor[1]);
        const localInf = translatePolygon(rotInf, -anchor[0], -anchor[1]);
        const localBounds = computePolygonsBounds([localInf])!;
        const variantKey = `${input.patternId}:m${mirrored ? '1' : '0'}:r${String(rIdx)}`;
        const ifp = cache.getOrComputeIfp(variantKey, usableHide, localInf, polygonKernel);

        const effectiveGrainAngleRad = normalizeAngleRad(
          (mirrored ? -partGrain : partGrain) + rotRad,
        );
        const variantIndex = variants.length;
        variants.push({
          variantKey,
          rotationRad: rotRad,
          mirrored,
          effectiveGrainAngleRad,
          anchorOffset: anchor,
          localCut,
          localInflated: localInf,
          localBounds,
          ifp,
        });
        if (ifp.hasFeasibleLocation) {
          feasibleVariantIndices.push(variantIndex);
        }
      }
    }

    const baseBounds = computePolygonsBounds([cleanedCut])!;
    const partType: PreparedPartType = {
      patternId: input.patternId,
      cutAreaMm2,
      bboxWidthMm: baseBounds.max[0] - baseBounds.min[0],
      bboxHeightMm: baseBounds.max[1] - baseBounds.min[1],
      variants,
      feasibleVariantIndices,
    };

    if (feasibleVariantIndices.length === 0) {
      warnings.push(
        `Part "${input.patternId}" exceeds usable bounds of sheet "${sheet.id}" in all grain-legal orientations.`,
      );
    }

    for (let q = 0; q < input.quantity; q += 1) {
      instances.push({ partType, instanceIndex: q });
    }
  }

  if (instances.length === 0) {
    return {
      placements: [],
      unplacedPatternIds: [],
      sheetsUsed: 0,
      usableSheetAreaMm2,
      placedAreaMm2: 0,
      materialUtilization: 0,
      boundingBoxUtilization: 0,
      verifiedNonOverlapping: true,
      verifiedWithinUsableBounds: true,
      elapsedMs: nowMs() - tStart,
      warnings,
    };
  }

  // 3. Deterministic heuristic seed orders (Area, Height, Width, BoundingBox Area, Reverse Area) + Greedy BLF
  const n = instances.length;
  const baseIndices = Array.from({ length: n }, (_, i) => i);
  const seedOrders: number[][] = [
    [...baseIndices].sort((a, b) => {
      const diff = instances[b]!.partType.cutAreaMm2 - instances[a]!.partType.cutAreaMm2;
      return Math.abs(diff) > 1e-6 ? diff : a - b;
    }),
    [...baseIndices].sort((a, b) => {
      const diff = instances[b]!.partType.bboxHeightMm - instances[a]!.partType.bboxHeightMm;
      return Math.abs(diff) > 1e-6 ? diff : a - b;
    }),
    [...baseIndices].sort((a, b) => {
      const diff = instances[b]!.partType.bboxWidthMm - instances[a]!.partType.bboxWidthMm;
      return Math.abs(diff) > 1e-6 ? diff : a - b;
    }),
    [...baseIndices].sort((a, b) => {
      const boxA = instances[a]!.partType.bboxWidthMm * instances[a]!.partType.bboxHeightMm;
      const boxB = instances[b]!.partType.bboxWidthMm * instances[b]!.partType.bboxHeightMm;
      const diff = boxB - boxA;
      return Math.abs(diff) > 1e-6 ? diff : a - b;
    }),
    // Concave-paired / non-decreasing height order (packs matching short rects + concave steps cleanly)
    [...baseIndices].sort((a, b) => {
      const diff = instances[a]!.partType.bboxHeightMm - instances[b]!.partType.bboxHeightMm;
      return Math.abs(diff) > 1e-6 ? diff : a - b;
    }),
  ];

  const defaultVars = new Array<number>(n).fill(0);
  let bestOrder = seedOrders[0]!;
  let bestVars = [...defaultVars];
  let bestLayout = decodeSequence(
    instances,
    bestOrder,
    bestVars,
    true,
    usableHide,
    sheet.kind,
    sheet.hideGrainAngleRad,
    hideAnchor,
    sheetHeightMm,
    cache,
    polygonKernel,
  );

  // Extract the greedy rotations picked by bestLayout so SA starts from the exact winning config
  const extractVariantChoices = (layout: DecodedLayout, fallback: readonly number[]): number[] => {
    const out = [...fallback];
    for (const sRecs of layout.sheets) {
      for (const rec of sRecs) {
        const instIdx = instances.indexOf(rec.instance);
        if (instIdx >= 0) {
          const vIdx = rec.instance.partType.variants.indexOf(rec.variant);
          const fIdx = rec.instance.partType.feasibleVariantIndices.indexOf(vIdx);
          if (fIdx >= 0) out[instIdx] = fIdx;
        }
      }
    }
    return out;
  };
  bestVars = extractVariantChoices(bestLayout, defaultVars);

  for (let sIdx = 1; sIdx < seedOrders.length; sIdx += 1) {
    const order = seedOrders[sIdx]!;
    const cand = decodeSequence(
      instances,
      order,
      defaultVars,
      true,
      usableHide,
      sheet.kind,
      sheet.hideGrainAngleRad,
      hideAnchor,
      sheetHeightMm,
      cache,
      polygonKernel,
    );
    if (cand.score < bestLayout.score - 1e-6) {
      bestLayout = cand;
      bestOrder = order;
      bestVars = extractVariantChoices(cand, defaultVars);
    }
    // Also test deterministic 1-opt single-part rotation polish on each seed order when sheet is rectangular
    if (sheet.kind === 'rectangle' && n <= 16) {
      const seedVars = extractVariantChoices(cand, defaultVars);
      for (let pIdx = 0; pIdx < n; pIdx += 1) {
        const fLen = instances[pIdx]!.partType.feasibleVariantIndices.length;
        if (fLen <= 1) continue;
        const flippedVars = [...seedVars];
        flippedVars[pIdx] = (seedVars[pIdx]! + 1) % fLen;
        const polished = decodeSequence(
          instances,
          order,
          flippedVars,
          false,
          usableHide,
          sheet.kind,
          sheet.hideGrainAngleRad,
          hideAnchor,
          sheetHeightMm,
          cache,
          polygonKernel,
        );
        if (polished.score < bestLayout.score - 1e-6) {
          bestLayout = polished;
          bestOrder = order;
          bestVars = flippedVars;
        }
      }
    }
  }

  // 4. Deterministic Seeded Simulated Annealing (Mulberry32 PRNG)
  const rng = createMulberry32(sheet.randomSeed);
  let curOrder = [...bestOrder];
  let curVars = [...bestVars];
  let curLayout = bestLayout;
  const maxIter = Math.floor(sheet.maxIterations);
  // Scale initial temperature to the (1 - bboxUtil) * 1e6 + stripLength * 100 objective scale
  const startTemp = 80_000;

  for (let iter = 0; iter < maxIter; iter += 1) {
    // Only stop early on time budget if budget is actually exceeded (keeps short runs 100% iteration-deterministic)
    if (iter > 0 && iter % 4 === 0 && nowMs() - tStart >= sheet.timeBudgetMs) {
      break;
    }

    const nextOrder = [...curOrder];
    const nextVars = [...curVars];
    const moveRoll = rng();

    if (n > 1 && moveRoll < 0.45) {
      // Swap two parts in sequence
      const a = Math.floor(rng() * n);
      let b = Math.floor(rng() * (n - 1));
      if (b >= a) b += 1;
      const tmp = nextOrder[a]!;
      nextOrder[a] = nextOrder[b]!;
      nextOrder[b] = tmp;
    } else if (moveRoll < 0.8) {
      // Perturb a part's grain-legal rotation
      const target = Math.floor(rng() * n);
      const feasibleLen = instances[target]!.partType.feasibleVariantIndices.length;
      if (feasibleLen > 1) {
        const curV = nextVars[target]!;
        let nextV = Math.floor(rng() * (feasibleLen - 1));
        if (nextV >= curV) nextV += 1;
        nextVars[target] = nextV;
      } else if (n > 1) {
        const a = Math.floor(rng() * n);
        let b = Math.floor(rng() * (n - 1));
        if (b >= a) b += 1;
        const tmp = nextOrder[a]!;
        nextOrder[a] = nextOrder[b]!;
        nextOrder[b] = tmp;
      }
    } else if (n > 2) {
      // Insertion move: shift a part earlier/later in sequence
      const from = Math.floor(rng() * n);
      let to = Math.floor(rng() * (n - 1));
      if (to >= from) to += 1;
      const [moved] = nextOrder.splice(from, 1);
      nextOrder.splice(to, 0, moved!);
    }

    const candLayout = decodeSequence(
      instances,
      nextOrder,
      nextVars,
      moveRoll < 0.45,
      usableHide,
      sheet.kind,
      sheet.hideGrainAngleRad,
      hideAnchor,
      sheetHeightMm,
      cache,
      polygonKernel,
    );

    const delta = candLayout.score - curLayout.score;
    const temp = startTemp * Math.pow(0.01, iter / Math.max(1, maxIter));
    if (delta <= 0 || rng() < Math.exp(-delta / Math.max(1e-6, temp))) {
      curOrder = nextOrder;
      curVars = nextVars;
      curLayout = candLayout;
      if (candLayout.score < bestLayout.score - 1e-6) {
        bestLayout = candLayout;
        bestOrder = nextOrder;
        bestVars = nextVars;
      }
    }
  }

  // 5. Build final placements and run mandatory exact Clipper2 post-verification (L-04)
  const placements: NestedPartPlacement[] = [];
  let verifiedNonOverlapping = true;
  let verifiedWithinUsableBounds = true;

  for (let s = 0; s < bestLayout.sheets.length; s += 1) {
    const sheetRecs = bestLayout.sheets[s]!;
    for (let i = 0; i < sheetRecs.length; i += 1) {
      const rec = sheetRecs[i]!;
      const placedCut = ensurePolygonWinding(
        translatePolygon(rec.variant.localCut, rec.anchorPos[0], rec.anchorPos[1]),
        true,
      );

      // Exact containment verification against usable hide (both inflated and cut contours)
      const diffInf = polygonKernel.booleanOp(
        'difference',
        [rec.placedInflated],
        usableHide,
        'non-zero',
      );
      const diffCut = polygonKernel.booleanOp('difference', [placedCut], usableHide, 'non-zero');
      if (
        Math.abs(computeMultiPolygonArea(diffInf)) > 1e-5 ||
        Math.abs(computeMultiPolygonArea(diffCut)) > 1e-5
      ) {
        verifiedWithinUsableBounds = false;
      }

      // Exact pairwise non-overlap verification at inflated clearance
      for (let j = i + 1; j < sheetRecs.length; j += 1) {
        const other = sheetRecs[j]!;
        if (boundsDisjoint(rec.placedInflatedBounds, other.placedInflatedBounds)) {
          continue;
        }
        const inter = polygonKernel.booleanOp(
          'intersection',
          [rec.placedInflated],
          [other.placedInflated],
          'non-zero',
        );
        if (Math.abs(computeMultiPolygonArea(inter)) > 1e-5) {
          verifiedNonOverlapping = false;
        }
      }

      placements.push({
        patternId: rec.instance.partType.patternId,
        instanceIndex: rec.instance.instanceIndex,
        sheetIndex: s,
        translation: [
          rec.anchorPos[0] - rec.variant.anchorOffset[0],
          rec.anchorPos[1] - rec.variant.anchorOffset[1],
        ],
        rotationRad: rec.variant.rotationRad,
        effectiveGrainAngleRad: rec.variant.effectiveGrainAngleRad,
        mirrored: rec.variant.mirrored,
        placedCutContour: placedCut,
      });
    }
  }

  const totalUsableArea = Math.max(1, bestLayout.sheetsUsed) * usableSheetAreaMm2;
  const materialUtilization =
    totalUsableArea > 1e-9 ? Math.min(1, bestLayout.placedAreaMm2 / totalUsableArea) : 0;

  const sheet0PlacedCutArea = (bestLayout.sheets[0] ?? []).reduce(
    (sum, rec) => sum + rec.instance.partType.cutAreaMm2,
    0,
  );
  const sheet0CutBounds = computePolygonsBounds(
    placements.filter((p) => p.sheetIndex === 0).map((p) => p.placedCutContour),
  );
  const sheet0CutBboxArea =
    sheet0CutBounds !== null
      ? (sheet0CutBounds.max[0] - sheet0CutBounds.min[0]) *
        (sheet0CutBounds.max[1] - sheet0CutBounds.min[1])
      : 0;
  const boundingBoxUtilization =
    sheet0CutBboxArea > 1e-9 ? Math.min(1, sheet0PlacedCutArea / sheet0CutBboxArea) : 0;

  return {
    placements,
    unplacedPatternIds: bestLayout.unplacedPatternIds,
    sheetsUsed: bestLayout.sheetsUsed,
    usableSheetAreaMm2,
    placedAreaMm2: bestLayout.placedAreaMm2,
    materialUtilization,
    boundingBoxUtilization,
    verifiedNonOverlapping,
    verifiedWithinUsableBounds,
    elapsedMs: nowMs() - tStart,
    warnings,
  };
}
