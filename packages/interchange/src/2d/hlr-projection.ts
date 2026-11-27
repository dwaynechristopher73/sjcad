import type {
  BRepKernel,
  HlrEdgeCategory,
  HlrProjectedCurve2D,
  HlrProjectedEdge,
  PrecisionProfileId,
  ShapeId,
  Vec2,
  Vec3,
} from '@sjcad/kernel';
import {
  computeDocumentBounds,
  discretizeCurve,
  dist2D,
  evaluateBSpline,
  getBSplineDomain,
  getCurveApproxToleranceMm,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
  type Layer2D,
  type TextAnnotation2D,
} from './export-2d-ir.js';

/** Standard 6 orthographic + isometric CAD projection view names (Z-up right-handed). */
export type StandardViewName = 'front' | 'back' | 'top' | 'bottom' | 'left' | 'right' | 'iso';

/** Multi-view projection angle convention (`third-angle` ASME Y14.5 default, `first-angle` ISO 128-30). */
export type ProjectionAngleConvention = 'third-angle' | 'first-angle';

/** Configuration for generating a 1:1 mm aligned orthographic/isometric HLR drawing sheet (`D-01`). */
export interface MultiViewDrawingOptions {
  readonly title: string;
  readonly precisionProfile: PrecisionProfileId;
  /** Projection standard: `'third-angle'` (ASME Y14.5 / US default) or `'first-angle'` (ISO 128-30). */
  readonly projectionConvention?: ProjectionAngleConvention | undefined;
  /** Views to include (default: `['front', 'top', 'right', 'iso']`). */
  readonly views?: readonly StandardViewName[] | undefined;
  /** Include hidden-edge categories on `'construction'` (`HIDDEN`) layer (default `true`). */
  readonly includeHiddenLines?: boolean | undefined;
  /** Include visible smooth/tangent edges on `'score'` layer (default `true`). */
  readonly includeSmoothEdges?: boolean | undefined;
  /** Uniform gap between aligned orthographic view bounding boxes in mm (default `20`). */
  readonly viewSpacingMm?: number | undefined;
  /** Deduplication tolerance for overlapping hidden/visible curves in mm (default `1e-5`). */
  readonly dedupToleranceMm?: number | undefined;
  /** Include view title annotations on `'construction'` layer (default `true`). */
  readonly includeViewLabels?: boolean | undefined;
}

/** Per-view projection summary returned alongside the multi-view `Export2DDocument`. */
export interface MultiViewEntrySummary {
  readonly view: StandardViewName;
  readonly offsetMm: Vec2;
  readonly rawBounds2D: { readonly min: Vec2; readonly max: Vec2 };
  readonly visibleEdgeCount: number;
  readonly hiddenEdgeCount: number;
  readonly deduplicatedHiddenCount: number;
}

/** Result of `generateMultiViewHlrDrawing` (`D-01`, `D-02` remains `DECLARED-GAP`). */
export interface MultiViewDrawingResult {
  readonly document: Export2DDocument;
  readonly views: readonly MultiViewEntrySummary[];
}

/** Standard view camera basis (`viewDirection` toward viewer, `xAxis` screen-right `+U`). */
export interface StandardViewBasis {
  readonly viewDirection: Vec3;
  readonly xAxis: Vec3;
  readonly label: string;
}

const INV_SQRT3 = 1 / Math.sqrt(3);
const INV_SQRT2 = Math.SQRT1_2;
const HALF_PI = 0.5 * Math.PI;
const TWO_PI = 2 * Math.PI;

/**
 * Canonical Z-up right-handed orthographic & isometric view bases (R8 §4.2.2):
 * - `front`: U=+X, V=+Z (`dir=(0,-1,0)`)
 * - `top`:   U=+X, V=+Y (`dir=(0,0,+1)`) — shares exact U=+X datum with `front`
 * - `right`: U=+Y, V=+Z (`dir=(+1,0,0)`) — shares exact V=+Z datum with `front`
 */
export function getStandardViewBasis(view: StandardViewName): StandardViewBasis {
  switch (view) {
    case 'front':
      return { viewDirection: [0, -1, 0], xAxis: [1, 0, 0], label: 'FRONT' };
    case 'back':
      return { viewDirection: [0, 1, 0], xAxis: [-1, 0, 0], label: 'BACK' };
    case 'top':
      return { viewDirection: [0, 0, 1], xAxis: [1, 0, 0], label: 'TOP' };
    case 'bottom':
      return { viewDirection: [0, 0, -1], xAxis: [1, 0, 0], label: 'BOTTOM' };
    case 'right':
      return { viewDirection: [1, 0, 0], xAxis: [0, 1, 0], label: 'RIGHT' };
    case 'left':
      return { viewDirection: [-1, 0, 0], xAxis: [0, -1, 0], label: 'LEFT' };
    case 'iso':
      return {
        viewDirection: [INV_SQRT3, INV_SQRT3, INV_SQRT3],
        xAxis: [-INV_SQRT2, INV_SQRT2, 0],
        label: 'ISO',
      };
  }
}

/** Strict HLR visibility precedence (lower rank wins deduplication; R8 §4.2.2 Rule 4). */
const CATEGORY_PRECEDENCE: Readonly<Record<HlrEdgeCategory, number>> = Object.freeze({
  visibleSharp: 0,
  visibleOutline: 1,
  visibleSmooth: 2,
  hiddenSharp: 3,
  hiddenOutline: 4,
  hiddenSmooth: 5,
});

/**
 * Convert an analytic 2D ellipse arc into an **exact degree-2 rational NURBS** (`Curve2D` `bspline`)
 * subdivided into spans `|Δφ| <= π/2` using exact conic weight `w1 = cos(Δφ/2)` and exact
 * affine tangent-intersection middle poles (`0.0 mm` mathematical error; R8 §4.2.2 Rule 3).
 */
export function ellipseArcToExactRationalBSpline(
  ellipse: Extract<HlrProjectedCurve2D, { readonly kind: 'ellipse' }>,
): Extract<Curve2D, { readonly kind: 'bspline' }> {
  const { center, majorRadius: a, minorRadius: b, rotationRad, startParam, sweepParam } = ellipse;
  const cosR = Math.cos(rotationRad);
  const sinR = Math.sin(rotationRad);

  const evalEllipse = (phi: number): Vec2 => {
    const lx = a * Math.cos(phi);
    const ly = b * Math.sin(phi);
    return [center[0] + cosR * lx - sinR * ly, center[1] + sinR * lx + cosR * ly];
  };

  const totalSweep = Math.abs(sweepParam) < 1e-12 ? TWO_PI : sweepParam;
  const spanCount = Math.max(1, Math.ceil(Math.abs(totalSweep) / HALF_PI));
  const dPhi = totalSweep / spanCount;
  const halfDPhi = 0.5 * dPhi;
  const w1 = Math.cos(halfDPhi);

  const poles: Vec2[] = [];
  const weights: number[] = [];
  const knots: number[] = [];
  const multiplicities: number[] = [];

  poles.push(evalEllipse(startParam));
  weights.push(1);
  knots.push(0);
  multiplicities.push(3);

  for (let i = 0; i < spanCount; i += 1) {
    const phi0 = startParam + i * dPhi;
    const phi1 = startParam + (i + 1) * dPhi;
    const phiMid = 0.5 * (phi0 + phi1);

    // Exact tangent intersection in ellipse canonical frame scaled by 1/cos(Δφ/2)
    const lxMid = (a * Math.cos(phiMid)) / w1;
    const lyMid = (b * Math.sin(phiMid)) / w1;
    const pMid: Vec2 = [
      center[0] + cosR * lxMid - sinR * lyMid,
      center[1] + sinR * lxMid + cosR * lyMid,
    ];
    const pEnd = evalEllipse(phi1);

    poles.push(pMid, pEnd);
    weights.push(w1, 1);
    knots.push((i + 1) / spanCount);
    multiplicities.push(i === spanCount - 1 ? 3 : 2);
  }

  return {
    kind: 'bspline',
    degree: 2,
    poles,
    weights,
    knots,
    multiplicities,
    periodic: false,
  };
}

/** Lower an `HlrProjectedCurve2D` into a canonical `Export2DDocument` `Curve2D` without losing precision. */
export function hlrCurveToExportCurve2D(curve: HlrProjectedCurve2D): Curve2D {
  if (curve.kind === 'ellipse') {
    return ellipseArcToExactRationalBSpline(curve);
  }
  return curve;
}

/** Translate a `Curve2D` by a 2D view layout offset `[ox, oy]` (1:1 mm, zero distortion). */
function translateCurve2D(curve: Curve2D, offset: Vec2): Curve2D {
  const [ox, oy] = offset;
  if (ox === 0 && oy === 0) return curve;

  switch (curve.kind) {
    case 'line':
      return {
        kind: 'line',
        start: [curve.start[0] + ox, curve.start[1] + oy],
        end: [curve.end[0] + ox, curve.end[1] + oy],
      };
    case 'arc':
      return {
        kind: 'arc',
        center: [curve.center[0] + ox, curve.center[1] + oy],
        radius: curve.radius,
        startAngle: curve.startAngle,
        sweepAngle: curve.sweepAngle,
      };
    case 'circle':
      return {
        kind: 'circle',
        center: [curve.center[0] + ox, curve.center[1] + oy],
        radius: curve.radius,
      };
    case 'cubic-bezier':
      return {
        kind: 'cubic-bezier',
        p0: [curve.p0[0] + ox, curve.p0[1] + oy],
        p1: [curve.p1[0] + ox, curve.p1[1] + oy],
        p2: [curve.p2[0] + ox, curve.p2[1] + oy],
        p3: [curve.p3[0] + ox, curve.p3[1] + oy],
      };
    case 'bspline':
      return {
        kind: 'bspline',
        degree: curve.degree,
        poles: curve.poles.map((p): Vec2 => [p[0] + ox, p[1] + oy]),
        ...(curve.weights !== undefined ? { weights: curve.weights } : {}),
        knots: curve.knots,
        multiplicities: curve.multiplicities,
        periodic: curve.periodic,
      };
    case 'polyline':
      return {
        kind: 'polyline',
        points: curve.points.map((p): Vec2 => [p[0] + ox, p[1] + oy]),
        closed: curve.closed,
      };
  }
}

function pointToSegmentDist2D(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-18) {
    return dist2D(p, a);
  }
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function normalizeAngle0To2Pi(angle: number): number {
  let a = angle % TWO_PI;
  if (a < 0) a += TWO_PI;
  return a;
}

function isAngleWithinArc(angle: number, startAngle: number, sweepAngle: number, angTol: number): boolean {
  if (Math.abs(sweepAngle) >= TWO_PI - 1e-7) return true;
  if (sweepAngle >= 0) {
    const rel = normalizeAngle0To2Pi(angle - startAngle);
    return rel <= sweepAngle + angTol || TWO_PI - rel <= angTol;
  }
  const rel = normalizeAngle0To2Pi(startAngle - angle);
  return rel <= -sweepAngle + angTol || TWO_PI - rel <= angTol;
}

function pointToArcDist2D(
  p: Vec2,
  arc: Extract<Curve2D, { readonly kind: 'arc' }>,
): number {
  const dx = p[0] - arc.center[0];
  const dy = p[1] - arc.center[1];
  const r = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const angTol = 1e-6 / Math.max(arc.radius, 1e-3);
  if (isAngleWithinArc(ang, arc.startAngle, arc.sweepAngle, angTol)) {
    return Math.abs(r - arc.radius);
  }
  const p0: Vec2 = [
    arc.center[0] + arc.radius * Math.cos(arc.startAngle),
    arc.center[1] + arc.radius * Math.sin(arc.startAngle),
  ];
  const endAng = arc.startAngle + arc.sweepAngle;
  const p1: Vec2 = [
    arc.center[0] + arc.radius * Math.cos(endAng),
    arc.center[1] + arc.radius * Math.sin(endAng),
  ];
  return Math.min(dist2D(p, p0), dist2D(p, p1));
}

function sampleCurvePoints(curve: Curve2D, count = 5): Vec2[] {
  if (curve.kind === 'line') {
    const out: Vec2[] = [];
    for (let i = 0; i < count; i += 1) {
      const t = count <= 1 ? 0 : i / (count - 1);
      out.push([
        curve.start[0] + t * (curve.end[0] - curve.start[0]),
        curve.start[1] + t * (curve.end[1] - curve.start[1]),
      ]);
    }
    return out;
  }
  if (curve.kind === 'circle') {
    const out: Vec2[] = [];
    for (let i = 0; i < count; i += 1) {
      const a = (TWO_PI * i) / count;
      out.push([curve.center[0] + curve.radius * Math.cos(a), curve.center[1] + curve.radius * Math.sin(a)]);
    }
    return out;
  }
  if (curve.kind === 'arc') {
    const out: Vec2[] = [];
    for (let i = 0; i < count; i += 1) {
      const t = count <= 1 ? 0 : i / (count - 1);
      const a = curve.startAngle + t * curve.sweepAngle;
      out.push([curve.center[0] + curve.radius * Math.cos(a), curve.center[1] + curve.radius * Math.sin(a)]);
    }
    return out;
  }
  if (curve.kind === 'bspline') {
    const [uMin, uMax] = getBSplineDomain(curve);
    const out: Vec2[] = [];
    for (let i = 0; i < count; i += 1) {
      const t = count <= 1 ? 0 : i / (count - 1);
      out.push(evaluateBSpline(curve, uMin + t * (uMax - uMin)));
    }
    return out;
  }
  const poly = discretizeCurve(curve, 1e-3);
  if (poly.length <= count) return [...poly];
  const out: Vec2[] = [];
  for (let i = 0; i < count; i += 1) {
    const idx = Math.min(poly.length - 1, Math.round((i * (poly.length - 1)) / (count - 1)));
    out.push(poly[idx]!);
  }
  return out;
}

interface AcceptedCurveEntry {
  readonly curve: Curve2D;
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly polylineCache: readonly Vec2[] | null;
}

function computeCurveAabb(curve: Curve2D): {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly polylineCache: readonly Vec2[] | null;
} {
  if (curve.kind === 'line') {
    return {
      minX: Math.min(curve.start[0], curve.end[0]),
      minY: Math.min(curve.start[1], curve.end[1]),
      maxX: Math.max(curve.start[0], curve.end[0]),
      maxY: Math.max(curve.start[1], curve.end[1]),
      polylineCache: null,
    };
  }
  if (curve.kind === 'circle') {
    return {
      minX: curve.center[0] - curve.radius,
      minY: curve.center[1] - curve.radius,
      maxX: curve.center[0] + curve.radius,
      maxY: curve.center[1] + curve.radius,
      polylineCache: null,
    };
  }
  if (curve.kind === 'arc') {
    const pts = sampleCurvePoints(curve, 9);
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const p of pts) {
      if (p[0] < minX) minX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] > maxY) maxY = p[1];
    }
    return { minX, minY, maxX, maxY, polylineCache: null };
  }
  const poly = discretizeCurve(curve, 5e-4);
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const p of poly) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }
  return { minX, minY, maxX, maxY, polylineCache: poly };
}

function pointToPolylineDist(p: Vec2, poly: readonly Vec2[]): number {
  let minD = Number.POSITIVE_INFINITY;
  for (let i = 0; i < poly.length - 1; i += 1) {
    const d = pointToSegmentDist2D(p, poly[i]!, poly[i + 1]!);
    if (d < minD) minD = d;
  }
  return minD;
}

/** Check whether candidate curve `cand` is geometrically covered by already-accepted `acc` within `tol`. */
function isCurveCoveredBy(cand: Curve2D, acc: AcceptedCurveEntry, tol: number): boolean {
  const b = acc.curve;
  if (cand.kind === 'line' && b.kind === 'line') {
    return (
      pointToSegmentDist2D(cand.start, b.start, b.end) <= tol &&
      pointToSegmentDist2D(cand.end, b.start, b.end) <= tol
    );
  }
  if (cand.kind === 'circle' && b.kind === 'circle') {
    return dist2D(cand.center, b.center) <= tol && Math.abs(cand.radius - b.radius) <= tol;
  }
  if (cand.kind === 'arc' && b.kind === 'circle') {
    return dist2D(cand.center, b.center) <= tol && Math.abs(cand.radius - b.radius) <= tol;
  }
  if (cand.kind === 'arc' && b.kind === 'arc') {
    if (dist2D(cand.center, b.center) > tol || Math.abs(cand.radius - b.radius) > tol) {
      return false;
    }
    const pts = sampleCurvePoints(cand, 5);
    return pts.every((p) => pointToArcDist2D(p, b) <= tol);
  }
  // General fallback (including split B-splines & polylines): sample 5 interior+endpoint points
  const samples = sampleCurvePoints(cand, 5);
  if (b.kind === 'line') {
    return samples.every((p) => pointToSegmentDist2D(p, b.start, b.end) <= tol);
  }
  if (b.kind === 'circle') {
    return samples.every((p) => Math.abs(dist2D(p, b.center) - b.radius) <= tol);
  }
  if (b.kind === 'arc') {
    return samples.every((p) => pointToArcDist2D(p, b) <= tol);
  }
  const poly = acc.polylineCache ?? discretizeCurve(b, 5e-4);
  if (poly.length < 2) return false;
  // Use slightly relaxed chord margin when comparing discretized curved B-splines
  const curveTol = Math.max(tol, 1e-3);
  return samples.every((p) => pointToPolylineDist(p, poly) <= curveTol);
}

function curveSortKey(c: Curve2D): string {
  const f = (n: number): string => (Object.is(n, -0) || Math.abs(n) < 1e-12 ? 0 : n).toFixed(6);
  switch (c.kind) {
    case 'line': {
      const a = `${f(c.start[0])},${f(c.start[1])}`;
      const b = `${f(c.end[0])},${f(c.end[1])}`;
      return a <= b ? `L:${a}:${b}` : `L:${b}:${a}`;
    }
    case 'circle':
      return `C:${f(c.center[0])},${f(c.center[1])},${f(c.radius)}`;
    case 'arc':
      return `A:${f(c.center[0])},${f(c.center[1])},${f(c.radius)},${f(c.startAngle)},${f(c.sweepAngle)}`;
    case 'bspline':
      return `B:${String(c.degree)}:${String(c.poles.length)}:${f(c.poles[0]?.[0] ?? 0)},${f(c.poles[0]?.[1] ?? 0)}`;
    case 'cubic-bezier':
      return `Z:${f(c.p0[0])},${f(c.p0[1])}:${f(c.p3[0])},${f(c.p3[1])}`;
    case 'polyline':
      return `P:${String(c.points.length)}:${f(c.points[0]?.[0] ?? 0)},${f(c.points[0]?.[1] ?? 0)}`;
  }
}

interface DeduplicatedEdge {
  readonly category: HlrEdgeCategory;
  readonly curve: Curve2D;
}

/**
 * Deduplicate projected 2D HLR edges in strict visibility-precedence order
 * (`visibleSharp > visibleOutline > visibleSmooth > hiddenSharp > hiddenOutline > hiddenSmooth`)
 * so coincident back-face hidden edges under front visible edges are suppressed cleanly.
 */
export function deduplicateHlrEdges(
  edges: readonly HlrProjectedEdge[],
  dedupToleranceMm = 1e-5,
): {
  readonly edges: readonly DeduplicatedEdge[];
  readonly deduplicatedHiddenCount: number;
} {
  const converted = edges.map((e) => ({
    category: e.category,
    rank: CATEGORY_PRECEDENCE[e.category],
    curve: hlrCurveToExportCurve2D(e.curve),
  }));

  // Deterministic ordering by precedence, then curve kind/geometry (longer lines first so sub-segments are caught)
  converted.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    if (a.curve.kind === 'line' && b.curve.kind === 'line') {
      const la = dist2D(a.curve.start, a.curve.end);
      const lb = dist2D(b.curve.start, b.curve.end);
      if (Math.abs(lb - la) > 1e-7) return lb - la;
    }
    if (a.curve.kind === 'circle' && b.curve.kind === 'arc') return -1;
    if (a.curve.kind === 'arc' && b.curve.kind === 'circle') return 1;
    return curveSortKey(a.curve).localeCompare(curveSortKey(b.curve));
  });

  const accepted: AcceptedCurveEntry[] = [];
  const kept: DeduplicatedEdge[] = [];
  let deduplicatedHiddenCount = 0;

  for (const item of converted) {
    // Skip zero-length degenerate lines
    if (item.curve.kind === 'line' && dist2D(item.curve.start, item.curve.end) <= 1e-8) {
      continue;
    }

    const candBox = computeCurveAabb(item.curve);
    const pad = Math.max(dedupToleranceMm, 1e-3);
    let covered = false;
    for (const acc of accepted) {
      if (
        candBox.maxX < acc.minX - pad ||
        candBox.minX > acc.maxX + pad ||
        candBox.maxY < acc.minY - pad ||
        candBox.minY > acc.maxY + pad
      ) {
        continue;
      }
      if (isCurveCoveredBy(item.curve, acc, dedupToleranceMm)) {
        covered = true;
        break;
      }
    }

    if (covered) {
      if (item.category.startsWith('hidden')) {
        deduplicatedHiddenCount += 1;
      }
      continue;
    }

    accepted.push({ curve: item.curve, ...candBox });
    kept.push({ category: item.category, curve: item.curve });
  }

  return { edges: kept, deduplicatedHiddenCount };
}

/**
 * Generate an aligned, 1:1 mm multi-view analytic HLR 2D drawing sheet (`D-01 <= 1e-4 mm`, `K-08`, `P-13 = 0`)
 * using retained `libTKHLR.a` via `kernel.projectShapeHlr()`.
 * Supports `third-angle` (ASME Y14.5 default) and `first-angle` (ISO 128-30) layouts.
 * Note: Full dimensioned drawings/sections/title blocks (`D-02`) remain `DECLARED-GAP`.
 */
export function generateMultiViewHlrDrawing(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options: MultiViewDrawingOptions,
): MultiViewDrawingResult {
  const viewsRequested: readonly StandardViewName[] =
    options.views !== undefined && options.views.length > 0
      ? options.views
      : ['front', 'top', 'right', 'iso'];
  const convention: ProjectionAngleConvention = options.projectionConvention ?? 'third-angle';
  const includeHidden = options.includeHiddenLines ?? true;
  const includeSmooth = options.includeSmoothEdges ?? true;
  const spacing = options.viewSpacingMm ?? 20;
  const dedupTol = options.dedupToleranceMm ?? 1e-5;
  const includeLabels = options.includeViewLabels ?? true;

  if (!Number.isFinite(spacing) || spacing < 0) {
    throw new RangeError(`viewSpacingMm must be non-negative finite, received ${String(spacing)}`);
  }
  if (!Number.isFinite(dedupTol) || dedupTol <= 0) {
    throw new RangeError(`dedupToleranceMm must be positive finite, received ${String(dedupTol)}`);
  }

  // Deduplicate requested view list preserving order
  const uniqueViews: StandardViewName[] = [];
  for (const v of viewsRequested) {
    if (!uniqueViews.includes(v)) {
      uniqueViews.push(v);
    }
  }

  interface ProjectedViewData {
    readonly view: StandardViewName;
    readonly label: string;
    readonly rawBounds2D: { readonly min: Vec2; readonly max: Vec2 };
    readonly edges: readonly DeduplicatedEdge[];
    readonly visibleEdgeCount: number;
    readonly hiddenEdgeCount: number;
    readonly deduplicatedHiddenCount: number;
  }

  const projectedByView = new Map<StandardViewName, ProjectedViewData>();
  for (const view of uniqueViews) {
    const basis = getStandardViewBasis(view);
    const raw = kernel.projectShapeHlr(shapeId, {
      viewOrigin: [0, 0, 0],
      viewDirection: basis.viewDirection,
      xAxis: basis.xAxis,
      includeHidden,
    });
    const dedup = deduplicateHlrEdges(raw.edges, dedupTol);
    const filtered = dedup.edges.filter((e) => {
      if (!includeSmooth && (e.category === 'visibleSmooth' || e.category === 'hiddenSmooth')) {
        return false;
      }
      if (!includeHidden && e.category.startsWith('hidden')) {
        return false;
      }
      return true;
    });

    let visibleEdgeCount = 0;
    let hiddenEdgeCount = 0;
    for (const e of filtered) {
      if (e.category.startsWith('visible')) visibleEdgeCount += 1;
      else hiddenEdgeCount += 1;
    }

    projectedByView.set(view, {
      view,
      label: basis.label,
      rawBounds2D: raw.bounds2D,
      edges: filtered,
      visibleEdgeCount,
      hiddenEdgeCount,
      deduplicatedHiddenCount: dedup.deduplicatedHiddenCount,
    });
  }

  // Compute exact 1:1 mm aligned sheet offsets per ASME Y14.5 (third-angle) or ISO 128-30 (first-angle)
  const offsets = new Map<StandardViewName, Vec2>();
  const frontData = projectedByView.get('front');

  if (frontData !== undefined) {
    const fMinU = frontData.rawBounds2D.min[0];
    const fMaxU = frontData.rawBounds2D.max[0];
    const fMinV = frontData.rawBounds2D.min[1];
    const fMaxV = frontData.rawBounds2D.max[1];
    offsets.set('front', [0, 0]);

    const topData = projectedByView.get('top');
    const bottomData = projectedByView.get('bottom');
    const rightData = projectedByView.get('right');
    const leftData = projectedByView.get('left');
    const backData = projectedByView.get('back');
    const isoData = projectedByView.get('iso');

    let upperMaxU = fMaxU;
    let rightSideMaxV = fMaxV;
    let rightMostU = fMaxU;

    if (convention === 'third-angle') {
      // Top ABOVE front (aligned U), bottom BELOW front (aligned U)
      if (topData !== undefined) {
        const off: Vec2 = [0, fMaxV + spacing - topData.rawBounds2D.min[1]];
        offsets.set('top', off);
        upperMaxU = Math.max(upperMaxU, topData.rawBounds2D.max[0] + off[0]);
      }
      if (bottomData !== undefined) {
        offsets.set('bottom', [0, fMinV - spacing - bottomData.rawBounds2D.max[1]]);
      }
      // Right RIGHT of front (aligned V), left LEFT of front (aligned V)
      if (rightData !== undefined) {
        const off: Vec2 = [fMaxU + spacing - rightData.rawBounds2D.min[0], 0];
        offsets.set('right', off);
        rightSideMaxV = Math.max(rightSideMaxV, rightData.rawBounds2D.max[1] + off[1]);
        rightMostU = Math.max(rightMostU, rightData.rawBounds2D.max[0] + off[0]);
      }
      if (leftData !== undefined) {
        offsets.set('left', [fMinU - spacing - leftData.rawBounds2D.max[0], 0]);
      }
    } else {
      // First-angle (ISO 128-30): top BELOW front, bottom ABOVE front, right LEFT of front, left RIGHT of front
      if (topData !== undefined) {
        offsets.set('top', [0, fMinV - spacing - topData.rawBounds2D.max[1]]);
      }
      if (bottomData !== undefined) {
        const off: Vec2 = [0, fMaxV + spacing - bottomData.rawBounds2D.min[1]];
        offsets.set('bottom', off);
        upperMaxU = Math.max(upperMaxU, bottomData.rawBounds2D.max[0] + off[0]);
      }
      if (rightData !== undefined) {
        offsets.set('right', [fMinU - spacing - rightData.rawBounds2D.max[0], 0]);
      }
      if (leftData !== undefined) {
        const off: Vec2 = [fMaxU + spacing - leftData.rawBounds2D.min[0], 0];
        offsets.set('left', off);
        rightSideMaxV = Math.max(rightSideMaxV, leftData.rawBounds2D.max[1] + off[1]);
        rightMostU = Math.max(rightMostU, leftData.rawBounds2D.max[0] + off[0]);
      }
    }

    if (backData !== undefined) {
      const off: Vec2 = [rightMostU + spacing - backData.rawBounds2D.min[0], 0];
      offsets.set('back', off);
    }

    if (isoData !== undefined) {
      const isoU = upperMaxU + spacing - isoData.rawBounds2D.min[0];
      const isoV = rightSideMaxV + spacing - isoData.rawBounds2D.min[1];
      offsets.set('iso', [isoU, isoV]);
    }
  } else {
    // Non-front subset: arrange cleanly left-to-right at 1:1 mm scale
    let cursorU = 0;
    for (const view of uniqueViews) {
      const data = projectedByView.get(view)!;
      const off: Vec2 = [cursorU - data.rawBounds2D.min[0], -data.rawBounds2D.min[1]];
      offsets.set(view, off);
      cursorU += data.rawBounds2D.max[0] - data.rawBounds2D.min[0] + spacing;
    }
  }

  const visibleContours: Contour2D[] = [];
  const smoothContours: Contour2D[] = [];
  const hiddenContours: Contour2D[] = [];
  const annotations: TextAnnotation2D[] = [];
  const summaries: MultiViewEntrySummary[] = [];

  for (const view of uniqueViews) {
    const data = projectedByView.get(view)!;
    const offset = offsets.get(view)!;
    let idx = 0;

    for (const edge of data.edges) {
      const shifted = translateCurve2D(edge.curve, offset);
      const isClosedCircle = shifted.kind === 'circle';
      const contour: Contour2D = {
        id: `hlr:${view}:${edge.category}:${String(idx)}`,
        role: isClosedCircle ? 'hole' : 'open',
        closed: isClosedCircle,
        nestingDepth: 0,
        curves: [shifted],
        metadata: { view, category: edge.category },
      };
      idx += 1;

      if (edge.category === 'visibleSharp' || edge.category === 'visibleOutline') {
        visibleContours.push(contour);
      } else if (edge.category === 'visibleSmooth') {
        smoothContours.push(contour);
      } else {
        hiddenContours.push(contour);
      }
    }

    if (includeLabels) {
      const placedMinU = data.rawBounds2D.min[0] + offset[0];
      const placedMaxU = data.rawBounds2D.max[0] + offset[0];
      const placedMinV = data.rawBounds2D.min[1] + offset[1];
      annotations.push({
        text: data.label,
        position: [0.5 * (placedMinU + placedMaxU), placedMinV - Math.min(5, Math.max(2, spacing * 0.25))],
        heightMm: 3.0,
        operation: 'construction',
      });
    }

    summaries.push({
      view,
      offsetMm: offset,
      rawBounds2D: data.rawBounds2D,
      visibleEdgeCount: data.visibleEdgeCount,
      hiddenEdgeCount: data.hiddenEdgeCount,
      deduplicatedHiddenCount: data.deduplicatedHiddenCount,
    });
  }

  const layers: Layer2D[] = [];
  if (visibleContours.length > 0) {
    layers.push({ operation: 'cut', name: 'VISIBLE', contours: visibleContours });
  }
  if (smoothContours.length > 0) {
    layers.push({ operation: 'score', name: 'VISIBLE_SMOOTH', contours: smoothContours });
  }
  if (hiddenContours.length > 0) {
    layers.push({ operation: 'construction', name: 'HIDDEN', contours: hiddenContours });
  }

  const bounds = computeDocumentBounds(layers, getCurveApproxToleranceMm(options.precisionProfile));

  if (includeLabels) {
    const convLabel = convention === 'third-angle' ? 'THIRD ANGLE' : 'FIRST ANGLE';
    annotations.push({
      text: `${options.title} — 1:1 mm — ${convLabel}`,
      position: [bounds.min[0], bounds.max[1] + 5],
      heightMm: 3.5,
      operation: 'construction',
    });
  }

  const document: Export2DDocument = {
    name: options.title,
    precisionProfile: options.precisionProfile,
    units: 'mm',
    bounds,
    layers,
    ...(annotations.length > 0 ? { annotations } : {}),
  };

  return {
    document,
    views: summaries,
  };
}
