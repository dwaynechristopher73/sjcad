/**
 * Parametric 2D/3D stitching, structural tack, quilting, edge-lacing,
 * Mystery Braid, and Turk's Head knot generators (`W12-STITCHING-LACING-AND-STITCH-DFM`).
 *
 * 100% pure headless TypeScript — zero DOM, Three.js, or WASM imports.
 */

import {
  LeatherMathError,
  MM_PER_INCH,
  offsetStitchPath,
  sampleArcSegment,
  type Point2D,
  type StitchArcSegment,
  type StitchPathSegment,
} from '../stitch-line.js';
import {
  isMetallicLace,
  type ExpandedPunchGeometry,
  type LaceSpec,
  type LacingPatternKind,
  type StructuralTackKind,
  type ThreadSpec,
} from './catalog.js';

const EPS = 1e-12;
const GEOM_EPS = 1e-9;

export type Vec3 = readonly [x: number, y: number, z: number];

function dist2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function arcSweepRad(arc: StitchArcSegment): number {
  const twoPi = 2 * Math.PI;
  let delta = arc.endAngleRad - arc.startAngleRad;
  if (arc.ccw) {
    while (delta <= 0) delta += twoPi;
    while (delta > twoPi + EPS) delta -= twoPi;
  } else {
    while (delta >= 0) delta -= twoPi;
    while (delta < -twoPi - EPS) delta += twoPi;
  }
  return delta;
}

function segmentLength(seg: StitchPathSegment): number {
  if (seg.kind === 'line') {
    return dist2D(seg.start, seg.end);
  }
  return seg.radiusMm * Math.abs(arcSweepRad(seg));
}

function evaluateSegmentAt(
  seg: StitchPathSegment,
  localS: number,
  segLen: number,
): { readonly position: Point2D; readonly tangent: Point2D } {
  if (seg.kind === 'line') {
    const t = segLen > EPS ? Math.min(1, Math.max(0, localS / segLen)) : 0;
    const dx = seg.end[0] - seg.start[0];
    const dy = seg.end[1] - seg.start[1];
    const invLen = segLen > EPS ? 1 / segLen : 0;
    return {
      position: [seg.start[0] + t * dx, seg.start[1] + t * dy],
      tangent: [dx * invLen, dy * invLen],
    };
  }
  const sweep = arcSweepRad(seg);
  const t = segLen > EPS ? Math.min(1, Math.max(0, localS / segLen)) : 0;
  const angle = seg.startAngleRad + t * sweep;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const sign = seg.ccw ? 1 : -1;
  return {
    position: [seg.center[0] + seg.radiusMm * cosA, seg.center[1] + seg.radiusMm * sinA],
    tangent: [-sign * sinA, sign * cosA],
  };
}

function signedAreaOfSegments(segments: readonly StitchPathSegment[]): number {
  const pts: Point2D[] = [];
  for (const seg of segments) {
    if (seg.kind === 'line') {
      pts.push(seg.start);
    } else {
      const sampled = sampleArcSegment(seg, 0.05);
      for (let i = 0; i < sampled.length - 1; i++) {
        const p = sampled[i];
        if (p) pts.push(p);
      }
    }
  }
  let area2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (!a || !b) continue;
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  return 0.5 * area2;
}

function buildLineSegmentsFromPoints(
  points: readonly Point2D[],
  closed: boolean,
): StitchPathSegment[] {
  if (points.length < 2) {
    throw new LeatherMathError('INVALID_PATH', `Path requires at least 2 points; got ${points.length}.`);
  }
  const cleaned: Point2D[] = [];
  for (const pt of points) {
    if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
      throw new LeatherMathError('INVALID_PATH', 'Path contains non-finite coordinates.');
    }
    const prev = cleaned[cleaned.length - 1];
    if (!prev || dist2D(prev, pt) > GEOM_EPS) {
      cleaned.push(pt);
    }
  }
  if (closed && cleaned.length > 2) {
    const first = cleaned[0];
    const last = cleaned[cleaned.length - 1];
    if (first && last && dist2D(first, last) <= GEOM_EPS) {
      cleaned.pop();
    }
  }
  const minPts = closed ? 3 : 2;
  if (cleaned.length < minPts) {
    throw new LeatherMathError(
      'INVALID_PATH',
      `Degenerate path: requires at least ${minPts} distinct vertices.`,
    );
  }
  const segs: StitchPathSegment[] = [];
  const count = closed ? cleaned.length : cleaned.length - 1;
  for (let i = 0; i < count; i++) {
    const start = cleaned[i]!;
    const end = cleaned[(i + 1) % cleaned.length]!;
    if (dist2D(start, end) > GEOM_EPS) {
      segs.push({ kind: 'line', start, end });
    }
  }
  if (segs.length === 0) {
    throw new LeatherMathError('INVALID_PATH', 'Path has zero total length.');
  }
  return segs;
}

// ---------------------------------------------------------------------------
// 1. Structural Reinforcement Tack Generator (`generateStructuralTack`)
// ---------------------------------------------------------------------------

export interface StructuralTackSpec {
  readonly kind: StructuralTackKind;
  /** Tack center point in mm (default `[0, 0]`). */
  readonly center?: Point2D;
  /** Tack footprint width across strap (X axis) in mm. */
  readonly widthMm: number;
  /** Tack footprint height along strap load axis (Y axis) in mm. */
  readonly heightMm: number;
  /** Target stitch pitch in mm. */
  readonly pitchMm: number;
  /** Thread specification supplying breaking strength and loop efficiency. */
  readonly thread: ThreadSpec;
  /** Combined leather stack thickness in mm. */
  readonly leatherThicknessMm: number;
  /** Full strap width in mm (used for net-section tear calculation; default `widthMm + 8`). */
  readonly strapWidthMm?: number;
  /** Leather tear stress in MPa (`N/mm²`, default `20` MPa for veg-tan bridle/harness). */
  readonly leatherTearStrengthMPa?: number;
  /** Effective perforation width per hole in mm (default `max(1.0, 2.2 * thread.diameterRelaxedMm)`). */
  readonly holeWidthMm?: number;
  /** Load-sharing distribution efficiency across stitch rows (default `0.80`). */
  readonly distributionEfficiency?: number;
  /** Number of stacked passes for `'reinforce-bar-tack'` (default `3`). */
  readonly barTackPasses?: number;
}

export interface StructuralTackHole {
  readonly index: number;
  readonly position: Point2D;
  readonly segmentIndex: number;
  readonly isCornerVertex: boolean;
}

export interface StructuralTackResult {
  readonly kind: StructuralTackKind;
  /** Ordered continuous low-trim polyline vertices (`trimCount === 0`). */
  readonly pathVertices: readonly Point2D[];
  /** Ordered needle-drop sequence along the continuous tack path. */
  readonly needleDrops: readonly Point2D[];
  /** Deduplicated hole coordinates for punch / laser export. */
  readonly uniqueHoles: readonly StructuralTackHole[];
  readonly stitchCount: number;
  readonly uniqueHoleCount: number;
  readonly totalPathLengthMm: number;
  readonly trimCount: number;
  /** Maximum holes lying on any single transverse row across the strap. */
  readonly maxTransverseRowHoles: number;
  /** Uncut leather net-section tear capacity in Newtons. */
  readonly netLeatherStrengthN: number;
  /** Cumulative loop- and distribution-efficiency-adjusted thread shear capacity in Newtons. */
  readonly threadShearStrengthN: number;
  /** Predicted seam breaking strength `min(netLeatherStrengthN, threadShearStrengthN)` in Newtons. */
  readonly predictedBreakStrengthN: number;
  readonly limitingMode: 'leather-net-section' | 'thread-shear';
  readonly warnings: readonly string[];
}

/**
 * Generate continuous low-trim paths and predicted seam breaking strength for
 * Box-X, Envelope, Bar-Tack, and W-Tack structural leather reinforcements
 * (Volume 2 §2).
 */
export function generateStructuralTack(spec: StructuralTackSpec): StructuralTackResult {
  if (!Number.isFinite(spec.widthMm) || spec.widthMm <= 0) {
    throw new LeatherMathError('INVALID_HOLE_PARAMS', `widthMm must be > 0; got ${String(spec.widthMm)}.`);
  }
  if (!Number.isFinite(spec.heightMm) || spec.heightMm <= 0) {
    throw new LeatherMathError('INVALID_HOLE_PARAMS', `heightMm must be > 0; got ${String(spec.heightMm)}.`);
  }
  if (!Number.isFinite(spec.pitchMm) || spec.pitchMm <= 0) {
    throw new LeatherMathError('INVALID_PITCH', `pitchMm must be > 0; got ${String(spec.pitchMm)}.`);
  }
  if (!Number.isFinite(spec.leatherThicknessMm) || spec.leatherThicknessMm <= 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `leatherThicknessMm must be > 0; got ${String(spec.leatherThicknessMm)}.`,
    );
  }

  const cx = spec.center ? spec.center[0] : 0;
  const cy = spec.center ? spec.center[1] : 0;
  const hw = spec.widthMm * 0.5;
  const hh = spec.heightMm * 0.5;

  const bl: Point2D = [cx - hw, cy - hh];
  const br: Point2D = [cx + hw, cy - hh];
  const tr: Point2D = [cx + hw, cy + hh];
  const tl: Point2D = [cx - hw, cy + hh];

  let pathVertices: Point2D[];
  switch (spec.kind) {
    case 'reinforce-box-x':
      // Single continuous path (0 trims): perimeter rectangle + both diagonals
      // (shares 1 right vertical edge cleanly to avoid any mid-tack cut).
      pathVertices = [bl, br, tr, tl, bl, tr, br, tl];
      break;
    case 'reinforce-envelope': {
      // Perimeter rectangle + top-corners-to-bottom-center V chevron (eliminates harsh bottom tear line).
      const bc: Point2D = [cx, cy - hh];
      pathVertices = [tl, bl, br, tr, tl, bc, tr];
      break;
    }
    case 'reinforce-bar-tack': {
      const passes = Math.max(2, Math.round(spec.barTackPasses ?? 3));
      pathVertices = [];
      for (let p = 0; p < passes; p++) {
        const y = passes === 1 ? cy : cy - hh + (spec.heightMm * p) / (passes - 1);
        const leftPt: Point2D = [cx - hw, y];
        const rightPt: Point2D = [cx + hw, y];
        if (p % 2 === 0) {
          pathVertices.push(leftPt, rightPt);
        } else {
          pathVertices.push(rightPt, leftPt);
        }
      }
      break;
    }
    case 'reinforce-w-tack': {
      // Continuous W chevron distributing pull across grain fibers without any flat transverse row.
      const b1: Point2D = [cx - hw * 0.5, cy - hh];
      const tm: Point2D = [cx, cy + hh];
      const b2: Point2D = [cx + hw * 0.5, cy - hh];
      pathVertices = [tl, b1, tm, b2, tr];
      break;
    }
  }

  const needleDrops: Point2D[] = [];
  const uniqueHoles: StructuralTackHole[] = [];
  let totalPathLengthMm = 0;
  let stitchCount = 0;

  const pushUniqueHole = (pt: Point2D, segmentIndex: number, isCornerVertex: boolean): void => {
    for (const existing of uniqueHoles) {
      if (dist2D(existing.position, pt) <= 1e-4) {
        return;
      }
    }
    uniqueHoles.push({
      index: uniqueHoles.length,
      position: pt,
      segmentIndex,
      isCornerVertex,
    });
  };

  for (let i = 0; i < pathVertices.length - 1; i++) {
    const a = pathVertices[i]!;
    const b = pathVertices[i + 1]!;
    const segLen = dist2D(a, b);
    if (segLen <= GEOM_EPS) continue;
    totalPathLengthMm += segLen;
    const intervals = Math.max(1, Math.round(segLen / spec.pitchMm));
    stitchCount += intervals;
    const startK = i === 0 ? 0 : 1;
    for (let k = startK; k <= intervals; k++) {
      const frac = k / intervals;
      const pt: Point2D = [a[0] + frac * (b[0] - a[0]), a[1] + frac * (b[1] - a[1])];
      needleDrops.push(pt);
      pushUniqueHole(pt, i, k === 0 || k === intervals);
    }
  }

  // Group unique holes by Y coordinate (within 0.5 mm band) to find worst transverse perforation row.
  const yBands: number[] = [];
  const bandCounts: number[] = [];
  for (const h of uniqueHoles) {
    let matched = false;
    for (let b = 0; b < yBands.length; b++) {
      if (Math.abs(yBands[b]! - h.position[1]) <= 0.5) {
        bandCounts[b] = (bandCounts[b] ?? 0) + 1;
        matched = true;
        break;
      }
    }
    if (!matched) {
      yBands.push(h.position[1]);
      bandCounts.push(1);
    }
  }
  const maxTransverseRowHoles = bandCounts.reduce((m, c) => Math.max(m, c), 1);

  const strapWidthMm = spec.strapWidthMm ?? spec.widthMm + 8.0;
  const holeWidthMm = spec.holeWidthMm ?? Math.max(1.0, spec.thread.diameterRelaxedMm * 2.2);
  const tearMPa = spec.leatherTearStrengthMPa ?? 20.0;
  const distEff = spec.distributionEfficiency ?? 0.8;

  const netUncutWidthMm = Math.max(0, strapWidthMm - maxTransverseRowHoles * holeWidthMm);
  const netLeatherStrengthN = tearMPa * spec.leatherThicknessMm * netUncutWidthMm;
  const threadShearStrengthN =
    stitchCount * spec.thread.breakStrengthN * spec.thread.loopEfficiency * distEff;
  const predictedBreakStrengthN = Math.min(netLeatherStrengthN, threadShearStrengthN);
  const limitingMode =
    netLeatherStrengthN <= threadShearStrengthN ? 'leather-net-section' : 'thread-shear';

  const warnings: string[] = [];
  const spi = MM_PER_INCH / spec.pitchMm;
  if (
    (spec.kind === 'reinforce-bar-tack' || spec.kind === 'reinforce-box-x') &&
    spi > 6.0 &&
    spec.leatherThicknessMm >= 3.0
  ) {
    warnings.push(
      `Transverse stitch density (${spi.toFixed(1)} SPI) exceeds 6 SPI on heavy leather; postage-stamp perforation tear-out risk.`,
    );
  }
  if (netUncutWidthMm < strapWidthMm * 0.55) {
    warnings.push(
      `Worst transverse row removes ${((1 - netUncutWidthMm / strapWidthMm) * 100).toFixed(1)}% of strap width; widen pitch or switch to W-tack/Envelope.`,
    );
  }

  return {
    kind: spec.kind,
    pathVertices,
    needleDrops,
    uniqueHoles,
    stitchCount,
    uniqueHoleCount: uniqueHoles.length,
    totalPathLengthMm,
    trimCount: 0,
    maxTransverseRowHoles,
    netLeatherStrengthN,
    threadShearStrengthN,
    predictedBreakStrengthN,
    limitingMode,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// 2. Diamond & Channel Quilting Grid Generator (`generateQuiltingGrid`)
// ---------------------------------------------------------------------------

export interface QuiltingGridSpec {
  /** Closed finished contour polygon in mm. */
  readonly boundaryPolygon: readonly Point2D[];
  /** Primary grid cell spacing in mm (e.g. `25` or `30`). */
  readonly cellWidthMm: number;
  /** Secondary orthogonal grid spacing in mm (defaults to `cellWidthMm`). */
  readonly cellHeightMm?: number;
  /** Grid rotation angle in degrees (default `45` for diamond matelassé). */
  readonly angleDeg?: number;
  /** Foam / batting thickness in mm (`0` = unpadded). */
  readonly foamThicknessMm: number;
  /** Face leather thickness in mm. */
  readonly leatherThicknessMm: number;
  /** `'diamond'` (2 orthogonal families) or `'channel'` (single family). Default `'diamond'`. */
  readonly pattern?: 'diamond' | 'channel';
}

export interface QuiltingStitchSegment {
  readonly start: Point2D;
  readonly end: Point2D;
  readonly family: 0 | 1;
  readonly lengthMm: number;
}

export interface QuiltingGridResult {
  readonly pattern: 'diamond' | 'channel';
  /** Exact quilting take-up shrinkage factor `k_quilt`. */
  readonly shrinkageFactor: number;
  /** Pre-quilt oversize cut multiplier `1 + k_quilt`. */
  readonly oversizeScaleFactor: number;
  readonly finishedBoundaryPolygon: readonly Point2D[];
  /** Expanded pre-quilt oversize cut polygon (`1 + k_quilt` about centroid). */
  readonly oversizeCutPolygon: readonly Point2D[];
  /** Clipped stitch line segments strictly inside `finishedBoundaryPolygon`. */
  readonly stitchSegments: readonly QuiltingStitchSegment[];
  /** Grid intersection vertices inside `finishedBoundaryPolygon` for post-quilt die registration. */
  readonly registrationFiducials: readonly Point2D[];
  readonly totalStitchLengthMm: number;
}

function pointInPolygon(pt: Point2D, poly: readonly Point2D[]): boolean {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const pi = poly[i]!;
    const pj = poly[j]!;
    const xi = pi[0];
    const yi = pi[1];
    const xj = pj[0];
    const yj = pj[1];
    const intersects =
      yi > pt[1] !== yj > pt[1] &&
      pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function clipInfiniteLineToPolygon(
  origin: Point2D,
  dir: Point2D,
  poly: readonly Point2D[],
): readonly (readonly [Point2D, Point2D])[] {
  const ts: number[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % n]!;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const denom = dir[0] * ey - dir[1] * ex;
    if (Math.abs(denom) <= EPS) continue;
    const rx = a[0] - origin[0];
    const ry = a[1] - origin[1];
    const t = (rx * ey - ry * ex) / denom;
    const u = (rx * dir[1] - ry * dir[0]) / denom;
    if (u >= -1e-9 && u <= 1 + 1e-9) {
      ts.push(t);
    }
  }
  if (ts.length < 2) return [];
  ts.sort((a, b) => a - b);

  // Deduplicate nearly equal intersections (passing through a polygon vertex).
  const uniqueT: number[] = [];
  for (const t of ts) {
    const prev = uniqueT[uniqueT.length - 1];
    if (prev === undefined || Math.abs(t - prev) > 1e-6) {
      uniqueT.push(t);
    }
  }

  const clipped: (readonly [Point2D, Point2D])[] = [];
  for (let i = 0; i < uniqueT.length - 1; i++) {
    const t0 = uniqueT[i]!;
    const t1 = uniqueT[i + 1]!;
    if (t1 - t0 <= 1e-6) continue;
    const tMid = 0.5 * (t0 + t1);
    const mid: Point2D = [origin[0] + tMid * dir[0], origin[1] + tMid * dir[1]];
    if (pointInPolygon(mid, poly)) {
      clipped.push([
        [origin[0] + t0 * dir[0], origin[1] + t0 * dir[1]],
        [origin[0] + t1 * dir[0], origin[1] + t1 * dir[1]],
      ]);
    }
  }
  return clipped;
}

/**
 * Generate diamond/channel quilting stitch segments, foam take-up oversize cut
 * boundary, and diamond-vertex registration fiducials (Volume 2 §3).
 */
export function generateQuiltingGrid(spec: QuiltingGridSpec): QuiltingGridResult {
  if (spec.boundaryPolygon.length < 3) {
    throw new LeatherMathError('INVALID_PATH', 'Quilting boundary polygon requires at least 3 vertices.');
  }
  if (!Number.isFinite(spec.cellWidthMm) || spec.cellWidthMm <= 0) {
    throw new LeatherMathError('INVALID_PITCH', `cellWidthMm must be > 0; got ${String(spec.cellWidthMm)}.`);
  }
  const cellHeightMm = spec.cellHeightMm ?? spec.cellWidthMm;
  if (!Number.isFinite(cellHeightMm) || cellHeightMm <= 0) {
    throw new LeatherMathError('INVALID_PITCH', `cellHeightMm must be > 0; got ${String(cellHeightMm)}.`);
  }
  if (!Number.isFinite(spec.foamThicknessMm) || spec.foamThicknessMm < 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `foamThicknessMm must be >= 0; got ${String(spec.foamThicknessMm)}.`,
    );
  }
  if (!Number.isFinite(spec.leatherThicknessMm) || spec.leatherThicknessMm <= 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `leatherThicknessMm must be > 0; got ${String(spec.leatherThicknessMm)}.`,
    );
  }

  const pattern = spec.pattern ?? 'diamond';
  const angleRad = ((spec.angleDeg ?? 45) * Math.PI) / 180;
  const dGrid = pattern === 'diamond' ? 0.5 * (spec.cellWidthMm + cellHeightMm) : spec.cellWidthMm;

  const shrinkageFactor =
    spec.foamThicknessMm > 0
      ? (0.65 * spec.foamThicknessMm * spec.foamThicknessMm) /
        (dGrid * (spec.leatherThicknessMm + spec.foamThicknessMm))
      : 0;
  const oversizeScaleFactor = 1 + shrinkageFactor;

  // Polygon area-weighted centroid (fallback to vertex mean if degenerate).
  let cx = 0;
  let cy = 0;
  let area2 = 0;
  const n = spec.boundaryPolygon.length;
  for (let i = 0; i < n; i++) {
    const a = spec.boundaryPolygon[i]!;
    const b = spec.boundaryPolygon[(i + 1) % n]!;
    const cross = a[0] * b[1] - b[0] * a[1];
    area2 += cross;
    cx += (a[0] + b[0]) * cross;
    cy += (a[1] + b[1]) * cross;
  }
  if (Math.abs(area2) > GEOM_EPS) {
    cx /= 3 * area2;
    cy /= 3 * area2;
  } else {
    cx = spec.boundaryPolygon.reduce((s, p) => s + p[0], 0) / n;
    cy = spec.boundaryPolygon.reduce((s, p) => s + p[1], 0) / n;
  }

  const oversizeCutPolygon: Point2D[] = spec.boundaryPolygon.map((pt) => [
    cx + (pt[0] - cx) * oversizeScaleFactor,
    cy + (pt[1] - cy) * oversizeScaleFactor,
  ]);

  // Basis vectors aligned with grid rotation anchored at centroid so diamonds sit symmetrically.
  const ux = Math.cos(angleRad);
  const uy = Math.sin(angleRad);
  const vx = -uy;
  const vy = ux;

  // Project polygon vertices into (u, v) frame to determine index extents.
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const pt of spec.boundaryPolygon) {
    const dx = pt[0] - cx;
    const dy = pt[1] - cy;
    const u = dx * ux + dy * uy;
    const v = dx * vx + dy * vy;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const stitchSegments: QuiltingStitchSegment[] = [];
  let totalStitchLengthMm = 0;

  // Family 0: lines running along `u` spaced by `cellHeightMm` along `v`.
  const kVMin = Math.floor(minV / cellHeightMm) - 1;
  const kVMax = Math.ceil(maxV / cellHeightMm) + 1;
  for (let kv = kVMin; kv <= kVMax; kv++) {
    const offsetV = kv * cellHeightMm;
    const origin: Point2D = [cx + offsetV * vx, cy + offsetV * vy];
    const segs = clipInfiniteLineToPolygon(origin, [ux, uy], spec.boundaryPolygon);
    for (const [start, end] of segs) {
      const lengthMm = dist2D(start, end);
      totalStitchLengthMm += lengthMm;
      stitchSegments.push({ start, end, family: 0, lengthMm });
    }
  }

  const registrationFiducials: Point2D[] = [];
  if (pattern === 'diamond') {
    // Family 1: lines running along `v` spaced by `cellWidthMm` along `u`.
    const kUMin = Math.floor(minU / spec.cellWidthMm) - 1;
    const kUMax = Math.ceil(maxU / spec.cellWidthMm) + 1;
    for (let ku = kUMin; ku <= kUMax; ku++) {
      const offsetU = ku * spec.cellWidthMm;
      const origin: Point2D = [cx + offsetU * ux, cy + offsetU * uy];
      const segs = clipInfiniteLineToPolygon(origin, [vx, vy], spec.boundaryPolygon);
      for (const [start, end] of segs) {
        const lengthMm = dist2D(start, end);
        totalStitchLengthMm += lengthMm;
        stitchSegments.push({ start, end, family: 1, lengthMm });
      }
    }
    for (let ku = kUMin; ku <= kUMax; ku++) {
      const offsetU = ku * spec.cellWidthMm;
      for (let kv = kVMin; kv <= kVMax; kv++) {
        const offsetV = kv * cellHeightMm;
        const vertex: Point2D = [
          cx + offsetU * ux + offsetV * vx,
          cy + offsetU * uy + offsetV * vy,
        ];
        if (pointInPolygon(vertex, spec.boundaryPolygon)) {
          registrationFiducials.push(vertex);
        }
      }
    }
  } else {
    // Channel pattern: place registration fiducials at midpoints of clipped channel lines.
    for (const seg of stitchSegments) {
      registrationFiducials.push([
        0.5 * (seg.start[0] + seg.end[0]),
        0.5 * (seg.start[1] + seg.end[1]),
      ]);
    }
  }

  return {
    pattern,
    shrinkageFactor,
    oversizeScaleFactor,
    finishedBoundaryPolygon: spec.boundaryPolygon,
    oversizeCutPolygon,
    stitchSegments,
    registrationFiducials,
    totalStitchLengthMm,
  };
}

// ---------------------------------------------------------------------------
// 3. Curvature-Compensated Edge & Surface Lacing Generator (`generateLacingPath`)
// ---------------------------------------------------------------------------

export interface LacingPathSpec {
  /** Boundary polyline vertices in mm (provide either `points` or `segments`). */
  readonly points?: readonly Point2D[];
  /** Analytic line/arc boundary segments in mm (provide either `points` or `segments`). */
  readonly segments?: readonly StitchPathSegment[];
  readonly closed?: boolean;
  readonly laceSpec: LaceSpec;
  readonly patternKind: LacingPatternKind;
  /** Combined leather stack thickness along laced edge in mm. */
  readonly stackThicknessMm: number;
  /** Optional explicit edge margin in mm (auto-computed and metallic-guarded if omitted). */
  readonly edgeMarginMm?: number;
  /** Optional explicit nominal edge pitch in mm. */
  readonly nominalPitchMm?: number;
  /** Offset direction when offsetting boundary inward (default `'inward'` if closed else `'left'`). */
  readonly offsetSide?: 'inward' | 'left' | 'right';
  /** Exterior corner treatment (`'multi-pass'` tags `cornerPassCount: 2|3`; `'radial-3-hole'` adds 3-hole fan). */
  readonly cornerFanMode?: 'multi-pass' | 'radial-3-hole';
  /** Exterior turning angle threshold in degrees (default `60`). */
  readonly cornerAngleThresholdDeg?: number;
  /** Optional explicit hole punch geometry override (rejected/upgraded if metallic lace requires round/eyelet unless forced). */
  readonly holeStyle?: ExpandedPunchGeometry;
  /** Tail allowance in mm (default `120`). */
  readonly tailAllowanceMm?: number;
}

export interface LacingHole {
  readonly index: number;
  readonly position: Point2D;
  /** Corresponding physical point on the outer raw boundary edge. */
  readonly outerEdgePoint: Point2D;
  readonly tangent: Point2D;
  readonly inwardNormal: Point2D;
  /** Signed boundary curvature `kappa = 1/R` (`> 0` convex outer arc, `< 0` concave inner arc). */
  readonly boundaryCurvaturePerMm: number;
  /** Exact continuous curvature-compensated target pitch `p_nom * (1 - kappa * m)` (after bridge clamp). */
  readonly targetCurvaturePitchMm: number;
  /** Realized integer-interval arc-length pitch along the hole line at this hole. */
  readonly effectivePitchMm: number;
  readonly holeStyle: ExpandedPunchGeometry;
  readonly holeSizeMm: number;
  readonly isExteriorCorner: boolean;
  /** `1` for normal holes, `2` or `3` for sharp exterior multi-pass corners. */
  readonly cornerPassCount: 1 | 2 | 3;
  readonly isRadialCornerFanHole: boolean;
  /** Populated for metallic laces requiring eyelet/grommet flange clearance. */
  readonly eyeletFlangeClearanceRadiusMm?: number;
}

export interface GeneratedLacingPath {
  readonly patternKind: LacingPatternKind;
  readonly laceSpec: LaceSpec;
  readonly closed: boolean;
  readonly holeStyle: ExpandedPunchGeometry;
  readonly holeSizeMm: number;
  readonly edgeMarginMm: number;
  readonly nominalPitchMm: number;
  readonly totalEdgeLengthMm: number;
  readonly totalHoleLineLengthMm: number;
  readonly holeCount: number;
  readonly exteriorCornerCount: number;
  readonly extraCornerPasses: number;
  readonly holes: readonly LacingHole[];
  /** Number of independent working strands (`2` for `lace-mexican-round-2color`, else `1`). */
  readonly strandCount: 1 | 2;
  /** Total lace length required in mm (including corners, tails, and 8% wastage). */
  readonly requiredTotalLengthMm: number;
  /** Length per individual strand in mm. */
  readonly perStrandLengthMm: number;
  /** Effective multiplier `requiredTotalLengthMm / totalEdgeLengthMm`. */
  readonly effectiveConsumptionRatio: number;
  readonly recommendedSpliceCount: number;
  readonly minObservedPitchMm: number;
  readonly maxObservedPitchMm: number;
  readonly crowdingClamped: boolean;
  readonly eyeletFlangeClearanceRadiusMm?: number;
  readonly warnings: readonly string[];
}

interface LacingPatternPhysics {
  readonly wrapsEdge: boolean;
  readonly defaultHoleStyle: ExpandedPunchGeometry;
  readonly holeSizeRatio: number;
  readonly defaultPitchFactor: number;
  readonly defaultMarginFn: (wL: number, t: number) => number;
  readonly cornerPassCount: 1 | 2 | 3;
  readonly kWrap: number;
  readonly betaDiag: number;
  readonly alphaLock: number;
  readonly strandCount: 1 | 2;
}

const LACING_PATTERN_PHYSICS: Readonly<Record<LacingPatternKind, LacingPatternPhysics>> =
  Object.freeze({
    'lace-running': {
      wrapsEdge: false,
      defaultHoleStyle: 'thonging-slit-0',
      holeSizeRatio: 1.0,
      defaultPitchFactor: 2.0,
      defaultMarginFn: (wL) => Math.max(5.0, 1.5 * wL),
      cornerPassCount: 1,
      kWrap: 0,
      betaDiag: 1.0,
      alphaLock: 1.2,
      strandCount: 1,
    },
    'lace-whip': {
      wrapsEdge: true,
      defaultHoleStyle: 'thonging-slit-0',
      holeSizeRatio: 1.0,
      defaultPitchFactor: 1.6,
      defaultMarginFn: (wL) => Math.max(3.0, 1.1 * wL),
      cornerPassCount: 2,
      kWrap: 1.0,
      betaDiag: 0.5,
      alphaLock: 0.0,
      strandCount: 1,
    },
    'lace-cross-whip': {
      wrapsEdge: true,
      defaultHoleStyle: 'round',
      holeSizeRatio: 0.72,
      defaultPitchFactor: 1.6,
      defaultMarginFn: (wL) => Math.max(3.2, 1.2 * wL),
      cornerPassCount: 2,
      kWrap: 2.0,
      betaDiag: 0.75,
      alphaLock: 0.25,
      strandCount: 1,
    },
    'lace-single-loop': {
      wrapsEdge: true,
      defaultHoleStyle: 'thonging-slit-0',
      holeSizeRatio: 1.0,
      defaultPitchFactor: 1.32,
      defaultMarginFn: (wL) => Math.max(3.0, 1.1 * wL),
      cornerPassCount: 2,
      kWrap: 1.0,
      betaDiag: 0.75,
      alphaLock: 1.0,
      strandCount: 1,
    },
    'lace-double-loop': {
      wrapsEdge: true,
      defaultHoleStyle: 'thonging-slit-0',
      holeSizeRatio: 1.02,
      defaultPitchFactor: 1.22,
      defaultMarginFn: (wL, t) => Math.max(3.2, 1.15 * wL + 0.25 * t),
      cornerPassCount: 2,
      kWrap: 1.5,
      betaDiag: 1.0,
      alphaLock: 2.0,
      strandCount: 1,
    },
    'lace-triple-loop': {
      wrapsEdge: true,
      defaultHoleStyle: 'thonging-slit-0',
      holeSizeRatio: 1.1,
      defaultPitchFactor: 1.32,
      defaultMarginFn: (wL, t) => Math.max(3.8, 1.4 * wL + 0.3 * t),
      cornerPassCount: 3,
      kWrap: 2.0,
      betaDiag: 1.15,
      alphaLock: 3.0,
      strandCount: 1,
    },
    'lace-mexican-round-1color': {
      wrapsEdge: true,
      defaultHoleStyle: 'round',
      holeSizeRatio: 0.72,
      defaultPitchFactor: 1.28,
      defaultMarginFn: (wL, t) => Math.max(3.5, 1.25 * wL + 0.3 * t),
      cornerPassCount: 3,
      kWrap: 2.0,
      betaDiag: 1.25,
      alphaLock: 2.8,
      strandCount: 1,
    },
    'lace-mexican-round-2color': {
      wrapsEdge: true,
      defaultHoleStyle: 'round',
      holeSizeRatio: 0.72,
      defaultPitchFactor: 1.28,
      defaultMarginFn: (wL, t) => Math.max(3.5, 1.25 * wL + 0.3 * t),
      cornerPassCount: 3,
      kWrap: 2.0,
      betaDiag: 1.25,
      alphaLock: 2.8,
      strandCount: 2,
    },
    'lace-spanish-edge': {
      wrapsEdge: true,
      defaultHoleStyle: 'round',
      holeSizeRatio: 0.72,
      defaultPitchFactor: 1.28,
      defaultMarginFn: (wL, t) => Math.max(3.8, 1.3 * wL + 0.3 * t),
      cornerPassCount: 3,
      kWrap: 1.85,
      betaDiag: 1.15,
      alphaLock: 2.5,
      strandCount: 1,
    },
    'lace-buckstitch-straight': {
      wrapsEdge: false,
      defaultHoleStyle: 'thonging-slit-90',
      holeSizeRatio: 1.02,
      defaultPitchFactor: 2.1,
      defaultMarginFn: (wL) => Math.max(6.0, 1.5 * wL + 3.0),
      cornerPassCount: 1,
      kWrap: 0,
      betaDiag: 1.0,
      alphaLock: 2.1,
      strandCount: 1,
    },
    'lace-buckstitch-slant': {
      wrapsEdge: false,
      defaultHoleStyle: 'thonging-slit-45',
      holeSizeRatio: 1.02,
      defaultPitchFactor: 1.45,
      defaultMarginFn: (wL) => Math.max(6.0, 1.5 * wL + 3.0),
      cornerPassCount: 1,
      kWrap: 0,
      betaDiag: 1.15,
      alphaLock: 2.4,
      strandCount: 1,
    },
    'lace-buckstitch-double': {
      wrapsEdge: false,
      defaultHoleStyle: 'thonging-slit-90',
      holeSizeRatio: 1.02,
      defaultPitchFactor: 1.75,
      defaultMarginFn: (wL) => Math.max(7.0, 1.8 * wL + 3.0),
      cornerPassCount: 1,
      kWrap: 0,
      betaDiag: 1.35,
      alphaLock: 3.1,
      strandCount: 1,
    },
    'lace-buckstitch-diamond': {
      wrapsEdge: false,
      defaultHoleStyle: 'thonging-slit-45',
      holeSizeRatio: 1.02,
      defaultPitchFactor: 1.6,
      defaultMarginFn: (wL) => Math.max(7.0, 1.8 * wL + 3.0),
      cornerPassCount: 1,
      kWrap: 0,
      betaDiag: 1.4,
      alphaLock: 3.6,
      strandCount: 1,
    },
    'lace-butt-corset': {
      wrapsEdge: false,
      defaultHoleStyle: 'round',
      holeSizeRatio: 0.72,
      defaultPitchFactor: 1.5,
      defaultMarginFn: (wL) => Math.max(4.0, 1.25 * wL),
      cornerPassCount: 1,
      kWrap: 0,
      betaDiag: 1.35,
      alphaLock: 2.6,
      strandCount: 1,
    },
  });

/**
 * Generate a curvature-compensated 2D lacing path for all 11+ leather &
 * stainless-steel lacing patterns, including exterior corner multi-pass /
 * 3-hole radial fans and metallic eyelet/margin enforcement (Volumes 3 & 4).
 */
export function generateLacingPath(spec: LacingPathSpec): GeneratedLacingPath {
  const closed = spec.closed ?? false;
  if (!Number.isFinite(spec.stackThicknessMm) || spec.stackThicknessMm <= 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `stackThicknessMm must be finite and > 0; got ${String(spec.stackThicknessMm)}.`,
    );
  }

  let boundarySegments: StitchPathSegment[];
  if (spec.segments && spec.segments.length > 0) {
    boundarySegments = [...spec.segments];
  } else if (spec.points && spec.points.length >= 2) {
    boundarySegments = buildLineSegmentsFromPoints(spec.points, closed);
  } else {
    throw new LeatherMathError('INVALID_PATH', 'Provide either `points` or `segments` to generateLacingPath.');
  }

  const physics = LACING_PATTERN_PHYSICS[spec.patternKind];
  const lace = spec.laceSpec;
  const metallic = isMetallicLace(lace) || lace.requiresEyeletOrRoundHole;
  const warnings: string[] = [];

  // Resolve hole geometry & metallic enforcement.
  let holeStyle: ExpandedPunchGeometry = spec.holeStyle ?? physics.defaultHoleStyle;
  let holeSizeMm =
    holeStyle === 'round'
      ? Math.max(1.0, lace.widthMm * 0.72)
      : Math.max(1.2, lace.widthMm * physics.holeSizeRatio);
  let eyeletFlangeClearanceRadiusMm: number | undefined;

  if (lace.requiresEyeletOrRoundHole) {
    const isSafeMetallicHole =
      holeStyle === 'round' ||
      holeStyle === 'grommet-eyelet-000' ||
      holeStyle === 'grommet-eyelet-00' ||
      holeStyle === 'grommet-eyelet-0';
    if (!isSafeMetallicHole) {
      holeStyle = lace.widthMm >= 4.0 ? 'grommet-eyelet-00' : 'grommet-eyelet-000';
      warnings.push(
        `Metallic lace '${lace.id}' requires round or grommet holes; automatically switched hole style to '${holeStyle}'.`,
      );
    }
    if (holeStyle === 'grommet-eyelet-0') {
      holeSizeMm = 4.8;
      eyeletFlangeClearanceRadiusMm = 4.5;
    } else if (holeStyle === 'grommet-eyelet-00') {
      holeSizeMm = 3.2;
      eyeletFlangeClearanceRadiusMm = 3.4;
    } else if (holeStyle === 'grommet-eyelet-000') {
      holeSizeMm = 2.4;
      eyeletFlangeClearanceRadiusMm = 2.8;
    } else {
      // Round punch sized to 1.25 * thickness or 0.75 * width for mesh lace.
      holeSizeMm =
        lace.crossSection === 'braided-mesh'
          ? Math.max(2.4, lace.widthMm * 0.72)
          : Math.max(1.2, lace.thicknessMm * 1.25);
      eyeletFlangeClearanceRadiusMm = holeSizeMm * 0.5 + 1.5;
    }
  }

  // Resolve edge margin with mandatory metallic minimum floor.
  const minMetallicMargin = Math.max(4.5, 1.25 * lace.widthMm + 0.5 * spec.stackThicknessMm);
  let edgeMarginMm =
    spec.edgeMarginMm ??
    (metallic
      ? Math.max(minMetallicMargin, physics.defaultMarginFn(lace.widthMm, spec.stackThicknessMm))
      : physics.defaultMarginFn(lace.widthMm, spec.stackThicknessMm));

  if (metallic && edgeMarginMm < minMetallicMargin) {
    warnings.push(
      `Edge margin ${edgeMarginMm.toFixed(2)} mm widened to metallic lace minimum ${minMetallicMargin.toFixed(2)} mm.`,
    );
    edgeMarginMm = minMetallicMargin;
  }

  const nominalPitchMm = spec.nominalPitchMm ?? Math.max(2.0, lace.widthMm * physics.defaultPitchFactor);
  if (!Number.isFinite(nominalPitchMm) || nominalPitchMm <= 0) {
    throw new LeatherMathError('INVALID_PITCH', `nominalPitchMm must be > 0; got ${String(nominalPitchMm)}.`);
  }

  const offsetSide = spec.offsetSide ?? (closed ? 'inward' : 'left');
  let normalSign = 1;
  if (offsetSide === 'right') {
    normalSign = -1;
  } else if (offsetSide === 'inward' && closed) {
    normalSign = signedAreaOfSegments(boundarySegments) >= 0 ? 1 : -1;
  }

  const holeSegments = offsetStitchPath(boundarySegments, edgeMarginMm, closed, offsetSide, 4.0);
  const segCount = holeSegments.length;
  const totalEdgeLengthMm = boundarySegments.reduce((s, seg) => s + segmentLength(seg), 0);
  const totalHoleLineLengthMm = holeSegments.reduce((s, seg) => s + segmentLength(seg), 0);

  const cornerThresholdRad = ((spec.cornerAngleThresholdDeg ?? 60) * Math.PI) / 180;
  const cornerFanMode = spec.cornerFanMode ?? 'multi-pass';

  // Detect sharp exterior corners at joints between consecutive holeSegments.
  const exteriorJointSet = new Map<
    number,
    { readonly position: Point2D; readonly bisectorOutward: Point2D; readonly turnAngleRad: number }
  >();

  const inspectJoint = (prevIdx: number, nextIdx: number): void => {
    const prevSeg = holeSegments[prevIdx]!;
    const nextSeg = holeSegments[nextIdx]!;
    const prevLen = segmentLength(prevSeg);
    const nextLen = segmentLength(nextSeg);
    const endPrev = evaluateSegmentAt(prevSeg, prevLen, prevLen);
    const startNext = evaluateSegmentAt(nextSeg, 0, nextLen);
    const tOut = endPrev.tangent;
    const tIn = startNext.tangent;
    const dot = Math.max(-1, Math.min(1, tOut[0] * tIn[0] + tOut[1] * tIn[1]));
    const turnAngle = Math.acos(dot);
    const cross = tOut[0] * tIn[1] - tOut[1] * tIn[0];
    // Exterior (convex) turn bends toward inward normal: cross * normalSign > 0.
    if (turnAngle >= cornerThresholdRad - 1e-6 && cross * normalSign > 0) {
      // Outward bisector points away from interior (opposite average inward normal).
      const n1x = -tOut[1] * normalSign;
      const n1y = tOut[0] * normalSign;
      const n2x = -tIn[1] * normalSign;
      const n2y = tIn[0] * normalSign;
      const bx = -(n1x + n2x);
      const by = -(n1y + n2y);
      const bLen = Math.hypot(bx, by);
      const bisectorOutward: Point2D = bLen > EPS ? [bx / bLen, by / bLen] : [1, 0];
      exteriorJointSet.set(nextIdx, {
        position: startNext.position,
        bisectorOutward,
        turnAngleRad: turnAngle,
      });
    }
  };

  if (closed) {
    inspectJoint(segCount - 1, 0);
  }
  for (let i = 0; i < segCount - 1; i++) {
    inspectJoint(i, i + 1);
  }

  const holes: LacingHole[] = [];
  const minBridgePitchMm = 1.25 * holeSizeMm;
  let crowdingClamped = false;
  let minObservedPitchMm = Infinity;
  let maxObservedPitchMm = 0;
  let exteriorCornerCount = 0;
  let extraCornerPasses = 0;

  const makeHole = (
    position: Point2D,
    tangent: Point2D,
    boundaryCurvaturePerMm: number,
    targetCurvaturePitchMm: number,
    effectivePitchMm: number,
    isExteriorCorner: boolean,
    cornerPassCount: 1 | 2 | 3,
    isRadialCornerFanHole: boolean,
  ): void => {
    const inwardNormal: Point2D = [-tangent[1] * normalSign, tangent[0] * normalSign];
    const outerEdgePoint: Point2D = [
      position[0] - inwardNormal[0] * edgeMarginMm,
      position[1] - inwardNormal[1] * edgeMarginMm,
    ];
    const base: LacingHole = {
      index: holes.length,
      position,
      outerEdgePoint,
      tangent,
      inwardNormal,
      boundaryCurvaturePerMm,
      targetCurvaturePitchMm,
      effectivePitchMm,
      holeStyle,
      holeSizeMm,
      isExteriorCorner,
      cornerPassCount,
      isRadialCornerFanHole,
      ...(eyeletFlangeClearanceRadiusMm !== undefined
        ? { eyeletFlangeClearanceRadiusMm }
        : {}),
    };
    holes.push(base);
  };

  // Emit holes segment by segment with exact curvature-compensated spacing!
  for (let i = 0; i < segCount; i++) {
    const hSeg = holeSegments[i]!;
    const bSeg = boundarySegments[i]!;
    const hLen = segmentLength(hSeg);

    // Exact signed boundary curvature kappa = 1 / R_edge (positive convex, negative concave).
    let kappa = 0;
    if (bSeg.kind === 'arc') {
      kappa = (bSeg.ccw ? normalSign : -normalSign) / bSeg.radiusMm;
    }

    const rawPitch = nominalPitchMm * (1 - kappa * edgeMarginMm);
    let effectivePitchMm = rawPitch;
    if (effectivePitchMm < minBridgePitchMm) {
      crowdingClamped = true;
      effectivePitchMm = minBridgePitchMm;
      warnings.push(
        `Convex curvature on segment ${i} compressed pitch (${rawPitch.toFixed(2)} mm) below 1.25x hole bridge (${minBridgePitchMm.toFixed(2)} mm); clamped.`,
      );
    }

    const intervals = Math.max(1, Math.round(hLen / effectivePitchMm));
    const realizedPitch = hLen / intervals;
    if (realizedPitch < minObservedPitchMm) minObservedPitchMm = realizedPitch;
    if (realizedPitch > maxObservedPitchMm) maxObservedPitchMm = realizedPitch;

    const startCorner = exteriorJointSet.get(i);
    if (startCorner) {
      exteriorCornerCount++;
    }

    // For open paths, include end vertex on final segment; for closed loops, wrap without duplicating index 0.
    const endK = !closed && i === segCount - 1 ? intervals : intervals - 1;
    for (let k = 0; k <= endK; k++) {
      const localS = (hLen * k) / intervals;
      const evalPt = evaluateSegmentAt(hSeg, localS, hLen);
      const isCornerVertex = k === 0 && startCorner !== undefined;

      if (isCornerVertex && cornerFanMode === 'radial-3-hole' && physics.wrapsEdge) {
        // Emit 3-hole radial corner fan symmetrically flanking the corner vertex!
        const fanOffset = Math.min(realizedPitch * 0.45, Math.max(minBridgePitchMm, holeSizeMm * 1.35));
        const prevSeg = holeSegments[(i - 1 + segCount) % segCount]!;
        const prevLen = segmentLength(prevSeg);
        const beforePt = evaluateSegmentAt(prevSeg, Math.max(0, prevLen - fanOffset), prevLen);
        const afterPt = evaluateSegmentAt(hSeg, Math.min(hLen, fanOffset), hLen);
        makeHole(beforePt.position, beforePt.tangent, kappa, effectivePitchMm, realizedPitch, false, 1, true);
        makeHole(evalPt.position, evalPt.tangent, kappa, effectivePitchMm, realizedPitch, true, 1, true);
        makeHole(afterPt.position, afterPt.tangent, kappa, effectivePitchMm, realizedPitch, false, 1, true);
        extraCornerPasses += 2;
      } else {
        const passCount: 1 | 2 | 3 = isCornerVertex ? physics.cornerPassCount : 1;
        if (passCount > 1) {
          extraCornerPasses += passCount - 1;
        }
        makeHole(
          evalPt.position,
          evalPt.tangent,
          kappa,
          effectivePitchMm,
          realizedPitch,
          isCornerVertex,
          passCount,
          false,
        );
      }
    }
  }

  // Exact thickness-adjusted lace consumption formula (Vol 4 §4.1).
  const tailAllowanceMm = spec.tailAllowanceMm ?? 120;
  const t = spec.stackThicknessMm;
  const tL = lace.thicknessMm;
  let perHoleLengthMm: number;
  if (physics.wrapsEdge) {
    const lWrap = 2 * edgeMarginMm + t + Math.PI * tL;
    perHoleLengthMm =
      physics.kWrap * Math.hypot(lWrap, physics.betaDiag * nominalPitchMm) +
      physics.alphaLock * (nominalPitchMm + Math.PI * tL);
  } else {
    // Inset surface / buckstitch / butt-join consumption through stack thickness t.
    perHoleLengthMm =
      physics.alphaLock * Math.hypot(nominalPitchMm, t) + 2 * t + Math.PI * tL;
  }

  const effectivePasses = holes.reduce((sum, h) => sum + h.cornerPassCount, 0);
  const rawTotalMm = (effectivePasses * perHoleLengthMm + tailAllowanceMm * physics.strandCount) * 1.08;
  const perStrandLengthMm = rawTotalMm / physics.strandCount;
  const spliceLimit = lace.maxRecommendedStrandMm;
  const recommendedSpliceCount =
    perStrandLengthMm > spliceLimit ? Math.ceil(perStrandLengthMm / spliceLimit) - 1 : 0;

  return {
    patternKind: spec.patternKind,
    laceSpec: lace,
    closed,
    holeStyle,
    holeSizeMm,
    edgeMarginMm,
    nominalPitchMm,
    totalEdgeLengthMm,
    totalHoleLineLengthMm,
    holeCount: holes.length,
    exteriorCornerCount,
    extraCornerPasses,
    holes,
    strandCount: physics.strandCount,
    requiredTotalLengthMm: rawTotalMm,
    perStrandLengthMm,
    effectiveConsumptionRatio: totalEdgeLengthMm > EPS ? rawTotalMm / totalEdgeLengthMm : 0,
    recommendedSpliceCount,
    minObservedPitchMm: Number.isFinite(minObservedPitchMm) ? minObservedPitchMm : nominalPitchMm,
    maxObservedPitchMm,
    crowdingClamped,
    ...(eyeletFlangeClearanceRadiusMm !== undefined ? { eyeletFlangeClearanceRadiusMm } : {}),
    warnings,
  };
}

// ---------------------------------------------------------------------------
// 4. Mystery Braid Uncut Slit-Strap Blank Generator (`generateMysteryBraidBlank`)
// ---------------------------------------------------------------------------

export interface MysteryBraidSpec {
  /** Desired finished braided length in mm. */
  readonly finishedLengthMm: number;
  /** Strap width in mm (e.g. `25.4` or `38.1`). */
  readonly widthMm: number;
  /** Odd strand count (`3`, `5`, `7`, ...; default `3`). */
  readonly strandCount?: number;
  /** Uncut solid end tab length at each end in mm (default `30`). */
  readonly solidEndMm?: number;
  /** Additional snap/buckle overlap allowance before shortening compensation (default `0`). */
  readonly snapOverlapMm?: number;
  /** Leather temper controlling braid shortening compensation (`veg-tan = 1.28`, `chrome-tan = 1.18`). */
  readonly temper: 'veg-tan' | 'chrome-tan';
  /** Anti-tear circular end-relief punch diameter in mm (default `1.5`). */
  readonly reliefHoleDiameterMm?: number;
}

export interface MysteryBraidSlit {
  readonly index: number;
  readonly start: Point2D;
  readonly end: Point2D;
  readonly yMm: number;
  readonly lengthMm: number;
}

export interface MysteryBraidReliefHole {
  readonly slitIndex: number;
  readonly end: 'start' | 'end';
  readonly center: Point2D;
  readonly diameterMm: number;
}

export interface MysteryBraidBlank {
  readonly temper: 'veg-tan' | 'chrome-tan';
  readonly shortenFactor: number;
  readonly blankLengthMm: number;
  readonly widthMm: number;
  readonly strandCount: number;
  readonly strandWidthMm: number;
  readonly solidEndMm: number;
  readonly slitLengthMm: number;
  readonly outlinePolygon: readonly Point2D[];
  readonly slits: readonly MysteryBraidSlit[];
  readonly reliefHoles: readonly MysteryBraidReliefHole[];
}

/**
 * Generate a compensated single-piece Mystery Braid cut blank with `strandCount - 1`
 * internal parallel slits and automatic `Ø 1.5 mm` anti-tear end-relief punch holes
 * (Volume 4 §7.1).
 */
export function generateMysteryBraidBlank(spec: MysteryBraidSpec): MysteryBraidBlank {
  const strandCount = spec.strandCount ?? 3;
  if (!Number.isInteger(strandCount) || strandCount < 3 || strandCount % 2 === 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `Mystery braid requires an odd integer strandCount >= 3 (e.g. 3 or 5); got ${String(strandCount)}.`,
    );
  }
  if (!Number.isFinite(spec.finishedLengthMm) || spec.finishedLengthMm <= 0) {
    throw new LeatherMathError(
      'INVALID_PATH',
      `finishedLengthMm must be > 0; got ${String(spec.finishedLengthMm)}.`,
    );
  }
  if (!Number.isFinite(spec.widthMm) || spec.widthMm <= 0) {
    throw new LeatherMathError('INVALID_PATH', `widthMm must be > 0; got ${String(spec.widthMm)}.`);
  }

  const solidEndMm = spec.solidEndMm ?? 30;
  const snapOverlapMm = spec.snapOverlapMm ?? 0;
  const reliefHoleDiameterMm = spec.reliefHoleDiameterMm ?? 1.5;
  const shortenFactor = spec.temper === 'veg-tan' ? 1.28 : 1.18;
  const blankLengthMm = (spec.finishedLengthMm + snapOverlapMm) * shortenFactor;
  const slitLengthMm = blankLengthMm - 2 * solidEndMm;

  if (slitLengthMm <= 10) {
    throw new LeatherMathError(
      'INVALID_PATH',
      `Solid ends (${2 * solidEndMm} mm) leave insufficient slit length (${slitLengthMm.toFixed(2)} mm) on blank ${blankLengthMm.toFixed(2)} mm.`,
    );
  }

  const strandWidthMm = spec.widthMm / strandCount;
  const outlinePolygon: readonly Point2D[] = [
    [0, 0],
    [blankLengthMm, 0],
    [blankLengthMm, spec.widthMm],
    [0, spec.widthMm],
  ];

  const slits: MysteryBraidSlit[] = [];
  const reliefHoles: MysteryBraidReliefHole[] = [];
  const slitCount = strandCount - 1;
  for (let i = 0; i < slitCount; i++) {
    const yMm = (i + 1) * strandWidthMm;
    const start: Point2D = [solidEndMm, yMm];
    const end: Point2D = [blankLengthMm - solidEndMm, yMm];
    slits.push({
      index: i,
      start,
      end,
      yMm,
      lengthMm: slitLengthMm,
    });
    reliefHoles.push(
      { slitIndex: i, end: 'start', center: start, diameterMm: reliefHoleDiameterMm },
      { slitIndex: i, end: 'end', center: end, diameterMm: reliefHoleDiameterMm },
    );
  }

  return {
    temper: spec.temper,
    shortenFactor,
    blankLengthMm,
    widthMm: spec.widthMm,
    strandCount,
    strandWidthMm,
    solidEndMm,
    slitLengthMm,
    outlinePolygon,
    slits,
    reliefHoles,
  };
}

// ---------------------------------------------------------------------------
// 5. Turk's Head Torus-Knot Geometry Generator (`generateTurksHeadGeometry`)
// ---------------------------------------------------------------------------

export interface TurksHeadOptions {
  /** Interweave passes `P` (1 = single, 2 = doubled, 3 = tripled; default `1`). */
  readonly passes?: number;
  /** Number of 3D sample points along the torus-knot curve (default `128`). */
  readonly sampleCount?: number;
  /** Tail allowance per end in mm (default `100`). */
  readonly tailAllowanceMm?: number;
  /** Lace thickness in mm for radial over/under weave amplitude (default `0.6`). */
  readonly laceThicknessMm?: number;
}

export interface TurksHeadCoprimeSuggestion {
  readonly bights: number;
  readonly leads: number;
}

export interface TurksHeadError {
  readonly code: 'NON_COPRIME_TURKS_HEAD';
  readonly message: string;
}

export interface TurksHeadResult {
  readonly bights: number;
  readonly leads: number;
  readonly passes: number;
  readonly radiusMm: number;
  readonly laceWidthMm: number;
  /** `gcd(leads, bights)` — equals `1` iff the knot forms a single continuous strand. */
  readonly strandCount: number;
  readonly isSingleStrand: boolean;
  readonly error?: TurksHeadError;
  readonly coprimeSuggestions: readonly TurksHeadCoprimeSuggestion[];
  /** Exact cylindrical weave crossing count (`passes * bights * (leads - 1)`). */
  readonly crossingCount: number;
  /** Axial knot height `H_knot = (L - 1) * w_L * P * sqrt(2)` in mm. */
  readonly knotHeightMm: number;
  /** Total required lace length in mm (Vol 4 §7.2 equation). */
  readonly strandLengthMm: number;
  /** Sampled 3D torus-knot centerline points in canonical mm (empty if `gcd > 1`). */
  readonly samplePoints3D: readonly Vec3[];
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x;
}

/**
 * Generate Turk's Head cylindrical collar knot geometry enforcing the topological
 * single-strand coprimality law `gcd(leads, bights) === 1` (Volume 4 §7.2).
 */
export function generateTurksHeadGeometry(
  bights: number,
  leads: number,
  radiusMm: number,
  widthMm: number,
  options?: TurksHeadOptions,
): TurksHeadResult {
  if (!Number.isInteger(bights) || bights < 2) {
    throw new LeatherMathError('INVALID_HOLE_PARAMS', `bights must be an integer >= 2; got ${String(bights)}.`);
  }
  if (!Number.isInteger(leads) || leads < 2) {
    throw new LeatherMathError('INVALID_HOLE_PARAMS', `leads must be an integer >= 2; got ${String(leads)}.`);
  }
  if (!Number.isFinite(radiusMm) || radiusMm <= 0) {
    throw new LeatherMathError('INVALID_PATH', `radiusMm must be > 0; got ${String(radiusMm)}.`);
  }
  if (!Number.isFinite(widthMm) || widthMm <= 0) {
    throw new LeatherMathError('INVALID_HOLE_PARAMS', `widthMm must be > 0; got ${String(widthMm)}.`);
  }

  const passes = Math.max(1, Math.round(options?.passes ?? 1));
  const sampleCount = Math.max(24, Math.round(options?.sampleCount ?? 128));
  const tailAllowanceMm = options?.tailAllowanceMm ?? 100;
  const laceThicknessMm = options?.laceThicknessMm ?? 0.6;

  const strandCount = gcdInt(leads, bights);
  const isSingleStrand = strandCount === 1;
  const knotHeightMm = (leads - 1) * widthMm * passes * Math.SQRT2;
  const dCore = 2 * radiusMm;
  const strandLengthMm =
    passes * bights * Math.hypot((Math.PI * dCore * leads) / bights, knotHeightMm) +
    2 * tailAllowanceMm;
  const crossingCount = passes * bights * (leads - 1);

  if (!isSingleStrand) {
    const candidates: TurksHeadCoprimeSuggestion[] = [
      { bights: bights + 1, leads },
      { bights: Math.max(2, bights - 1), leads },
      { bights, leads: leads + 1 },
      { bights, leads: Math.max(2, leads - 1) },
    ];
    const coprimeSuggestions: TurksHeadCoprimeSuggestion[] = [];
    for (const c of candidates) {
      if (
        gcdInt(c.leads, c.bights) === 1 &&
        !coprimeSuggestions.some((s) => s.bights === c.bights && s.leads === c.leads)
      ) {
        coprimeSuggestions.push(c);
      }
    }
    return {
      bights,
      leads,
      passes,
      radiusMm,
      laceWidthMm: widthMm,
      strandCount,
      isSingleStrand: false,
      error: {
        code: 'NON_COPRIME_TURKS_HEAD',
        message: `Turk's Head (${leads}L x ${bights}B) has gcd(${leads}, ${bights}) = ${strandCount} > 1 and splits into ${strandCount} separate strands; choose coprime (leads, bights) for a single continuous strand.`,
      },
      coprimeSuggestions,
      crossingCount,
      knotHeightMm,
      strandLengthMm,
      samplePoints3D: [],
    };
  }

  const samplePoints3D: Vec3[] = [];
  const halfH = knotHeightMm * 0.5;
  const weaveAmp = 0.45 * laceThicknessMm;
  for (let i = 0; i <= sampleCount; i++) {
    const t = (2 * Math.PI * i) / sampleCount;
    const theta = leads * t;
    const z = halfH * Math.cos(bights * t);
    const r = radiusMm + 0.5 * laceThicknessMm + weaveAmp * Math.sin(bights * t);
    samplePoints3D.push([r * Math.cos(theta), r * Math.sin(theta), z]);
  }

  return {
    bights,
    leads,
    passes,
    radiusMm,
    laceWidthMm: widthMm,
    strandCount: 1,
    isSingleStrand: true,
    coprimeSuggestions: [],
    crossingCount,
    knotHeightMm,
    strandLengthMm,
    samplePoints3D,
  };
}
