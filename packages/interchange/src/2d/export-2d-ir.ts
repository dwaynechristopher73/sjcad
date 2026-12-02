import type { FeatureId, PrecisionProfileId, Vec2 } from '@sjcad/kernel';
import type { ResolvedMaterialCompensation } from '../3d/material-compensation.js';
import { signedPolygonArea, type Bounds2D, type Polygon2D } from './polygon-kernel.js';

/** Canonical SJ Cad semantic 2D manufacturing operation layers (ADR 008 §1). */
export type OperationLayer =
  | 'cut'
  | 'score'
  | 'engrave'
  | 'stitch'
  | 'pen'
  | 'knife'
  | 'crease'
  | 'construction';

/** All canonical semantic operation layers in default cutting priority order (R4 §4.1.1). */
export const OPERATION_LAYERS: readonly OperationLayer[] = Object.freeze([
  'engrave',
  'score',
  'crease',
  'pen',
  'stitch',
  'knife',
  'cut',
  'construction',
] as const);

/** Numeric cut-order priority (lower executes first; construction is non-output last). */
export const LAYER_CUT_PRIORITY: Readonly<Record<OperationLayer, number>> = Object.freeze({
  engrave: 1,
  score: 2,
  crease: 3,
  pen: 4,
  stitch: 5,
  knife: 6,
  cut: 7,
  construction: 8,
});

/** Analytic 2D curve primitives preserved losslessly until target format lowering. */
export type Curve2D =
  | { readonly kind: 'line'; readonly start: Vec2; readonly end: Vec2 }
  | {
      readonly kind: 'arc';
      readonly center: Vec2;
      readonly radius: number;
      /** Start angle in radians measured CCW from +X. */
      readonly startAngle: number;
      /** Signed sweep angle in radians (>0 CCW, <0 CW); |sweepAngle| <= 2*PI. */
      readonly sweepAngle: number;
    }
  | { readonly kind: 'circle'; readonly center: Vec2; readonly radius: number }
  | {
      readonly kind: 'cubic-bezier';
      readonly p0: Vec2;
      readonly p1: Vec2;
      readonly p2: Vec2;
      readonly p3: Vec2;
    }
  | {
      readonly kind: 'bspline';
      readonly degree: number;
      readonly poles: readonly Vec2[];
      readonly weights?: readonly number[] | undefined;
      readonly knots: readonly number[];
      readonly multiplicities: readonly number[];
      readonly periodic: boolean;
    }
  | { readonly kind: 'polyline'; readonly points: readonly Vec2[]; readonly closed: boolean };

/** Topological role of a 2D contour for kerf offset direction and cut ordering. */
export type ContourRole = 'outer' | 'hole' | 'open' | 'mark';

/** Ordered sequence of analytic 2D curves forming a single continuous path or closed loop. */
export interface Contour2D {
  readonly id: string;
  readonly role: ContourRole;
  readonly closed: boolean;
  /** Nesting depth: 0 = outermost part boundary, 1 = hole in outer, 2 = island in hole, etc. */
  readonly nestingDepth: number;
  /** Enclosing contour ID when nestingDepth > 0 (enforces inner-before-outer cutting). */
  readonly parentContourId?: string | undefined;
  /** Curves ordered head-to-tail; closed outer contours normalized CCW, holes CW in CAD (+Y up). */
  readonly curves: readonly Curve2D[];
  /** Optional stitch/feature metadata (e.g. pricking-iron slit angle or punch diameter). */
  readonly metadata?: Readonly<Record<string, string | number | boolean>> | undefined;
}

/** Named semantic operation layer in a 2D manufacturing sheet. */
export interface Layer2D {
  readonly operation: OperationLayer;
  readonly name: string;
  readonly contours: readonly Contour2D[];
  /** Optional explicit hex override; defaults to active palette preset (e.g. LightBurn C00–C06, T1). */
  readonly strokeHexOverride?: string | undefined;
  /** Optional DXF AutoCAD Color Index override (1–255). */
  readonly dxfAciOverride?: number | undefined;
  /** Optional HPGL pen/tool slot override (1–8). */
  readonly hpglPenOverride?: number | undefined;
}

/** Optional 2D annotation text placed on construction/pen/engrave layers. */
export interface TextAnnotation2D {
  readonly text: string;
  readonly position: Vec2;
  readonly heightMm: number;
  readonly rotationRad?: number | undefined;
  readonly operation: 'pen' | 'engrave' | 'construction';
}

/** Canonical headless 2D manufacturing document consumed by SVG and DXF exporters. */
export interface Export2DDocument {
  readonly name: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly units: 'mm';
  /** Exact 2D bounding box of all output geometry in CAD (+Y up) mm coordinates. */
  readonly bounds: Bounds2D;
  readonly layers: readonly Layer2D[];
  readonly annotations?: readonly TextAnnotation2D[] | undefined;
  /** Source feature or pattern identifiers for traceability. */
  readonly sourceFeatureIds?: readonly FeatureId[] | undefined;
}

export type LaserPalettePreset = 'lightburn-default' | 'trotec-epilog' | 'rdworks-default';
export type KerfJoinMode = 'round' | 'miter' | 'bevel';

/** Kerf compensation configuration applied prior to serialization. */
export interface KerfCompensationOptions {
  /** Total kerf width in mm (half-kerf = kerfWidthMm / 2 applied outward to outer, inward to hole). */
  readonly kerfWidthMm: number;
  /** Which operations receive kerf compensation (default: ['cut']). */
  readonly applyToOperations?: readonly OperationLayer[] | undefined;
  /** Corner join style for outward offsets (default: 'round'). */
  readonly joinMode?: KerfJoinMode | undefined;
  /** Miter limit multiple when joinMode === 'miter' (default: 2.0). */
  readonly miterLimit?: number | undefined;
}

export type ExportDiagnosticCode =
  | 'KERF_FEATURE_COLLAPSED'
  | 'OPEN_CUT_CONTOUR'
  | 'DRAG_KNIFE_TIGHT_RADIUS'
  | 'R12_SPLINE_LOWERED'
  | 'DEGENERATE_CURVE_SKIPPED'
  | 'CLICKER_DIE_KERF_FORCED_ZERO'
  | 'TILE_PART_EXCEEDS_BED';

/** Structured diagnostic returned alongside every 2D export. */
export interface ExportDiagnostic {
  readonly severity: 'info' | 'warning' | 'error';
  readonly code: ExportDiagnosticCode;
  readonly message: string;
  readonly contourId?: string | undefined;
}

export interface Export2DStats {
  readonly contourCount: number;
  readonly closedContourCount: number;
  readonly totalPathLengthMm: number;
  readonly boundingBoxMm: Bounds2D;
}

export interface Export2DResult {
  readonly content: string;
  readonly mimeType: 'image/svg+xml' | 'application/dxf' | 'application/vnd.hp-hpgl';
  readonly diagnostics: readonly ExportDiagnostic[];
  readonly stats: Export2DStats;
  readonly compensation?: ResolvedMaterialCompensation | undefined;
}

/**
 * Default curve approximation chord tolerance in mm per PrecisionProfileId (R4 §4.1.2).
 * horology: 0.001 mm, machining: 0.01 mm, leather: 0.05 mm.
 */
export function getCurveApproxToleranceMm(profileId: PrecisionProfileId): number {
  switch (profileId) {
    case 'horology':
      return 1e-3;
    case 'machining':
      return 1e-2;
    case 'leather':
      return 5e-2;
  }
}

/** Default decimal coordinate precision digits per PrecisionProfileId (R4 §3.2). */
export function getDefaultExportDigits(profileId: PrecisionProfileId): number {
  switch (profileId) {
    case 'horology':
      return 6;
    case 'machining':
      return 5;
    case 'leather':
      return 4;
  }
}

/** Normalize negative zero to positive zero for byte-deterministic serialization. */
export function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < 1e-15 ? 0 : value;
}

/** Format a coordinate deterministically with fixed decimal places and zero `-0` artifacts. */
export function formatFixedNumber(value: number, digits: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Cannot format non-finite number: ${String(value)}`);
  }
  const rounded = Number(value.toFixed(digits));
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  return safe.toFixed(digits);
}

/** Euclidean distance between two 2D points. */
export function dist2D(a: Vec2, b: Vec2): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/** Evaluate a cubic Bezier curve at parameter t in [0, 1]. */
export function evaluateCubicBezier(
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  t: number,
): Vec2 {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  const b0 = mt2 * mt;
  const b1 = 3 * mt2 * t;
  const b2 = 3 * mt * t2;
  const b3 = t2 * t;
  return [
    b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
    b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
  ];
}

/** Evaluate the first derivative of a cubic Bezier curve at parameter t in [0, 1]. */
export function evaluateCubicBezierDerivative(
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  t: number,
): Vec2 {
  const mt = 1 - t;
  const a = 3 * mt * mt;
  const b = 6 * mt * t;
  const c = 3 * t * t;
  return [
    a * (p1[0] - p0[0]) + b * (p2[0] - p1[0]) + c * (p3[0] - p2[0]),
    a * (p1[1] - p0[1]) + b * (p2[1] - p1[1]) + c * (p3[1] - p2[1]),
  ];
}

/** Expand compact (knots, multiplicities) into a flat non-decreasing B-spline knot vector. */
export function expandBSplineKnots(
  knots: readonly number[],
  multiplicities: readonly number[],
): number[] {
  const flat: number[] = [];
  const count = Math.min(knots.length, multiplicities.length);
  for (let i = 0; i < count; i += 1) {
    const k = knots[i]!;
    const m = Math.max(0, Math.floor(multiplicities[i]!));
    for (let r = 0; r < m; r += 1) {
      flat.push(k);
    }
  }
  return flat;
}

/**
 * Evaluate a (possibly rational) B-spline / NURBS curve at parameter u using Cox-de Boor.
 */
export function evaluateBSpline(
  curve: Extract<Curve2D, { readonly kind: 'bspline' }>,
  uInput: number,
): Vec2 {
  const p = curve.degree;
  const poles = curve.poles;
  const n = poles.length - 1;
  if (n < 0) {
    throw new RangeError('B-spline must have at least one control pole.');
  }
  if (n === 0 || p <= 0) {
    return poles[0]!;
  }

  let flatKnots = expandBSplineKnots(curve.knots, curve.multiplicities);
  const expectedLen = n + p + 2;
  if (flatKnots.length < expectedLen) {
    // Fallback to uniform clamped knot vector when compact multiplicities were omitted
    flatKnots = [];
    for (let i = 0; i <= p; i += 1) flatKnots.push(0);
    const interior = n - p;
    for (let i = 1; i <= interior; i += 1) flatKnots.push(i / (interior + 1));
    for (let i = 0; i <= p; i += 1) flatKnots.push(1);
  }

  const uMin = flatKnots[p]!;
  const uMax = flatKnots[n + 1]!;
  const u = Math.max(uMin, Math.min(uMax, uInput));

  // Find knot span index k in [p, n]
  let span = n;
  if (u < uMax) {
    let low = p;
    let high = n + 1;
    let mid = Math.floor((low + high) / 2);
    while (u < flatKnots[mid]! || u >= flatKnots[mid + 1]!) {
      if (u < flatKnots[mid]!) {
        high = mid;
      } else {
        low = mid;
      }
      mid = Math.floor((low + high) / 2);
      if (high - low <= 1) {
        mid = low;
        break;
      }
    }
    span = mid;
  }

  // Cox-de Boor basis functions N_{span-p..span, p}(u)
  const basis = new Array<number>(p + 1).fill(0);
  const left = new Array<number>(p + 1).fill(0);
  const right = new Array<number>(p + 1).fill(0);
  basis[0] = 1;

  for (let j = 1; j <= p; j += 1) {
    left[j] = u - flatKnots[span + 1 - j]!;
    right[j] = flatKnots[span + j]! - u;
    let saved = 0;
    for (let r = 0; r < j; r += 1) {
      const denom = right[r + 1]! + left[j - r]!;
      const temp = denom === 0 ? 0 : basis[r]! / denom;
      basis[r] = saved + right[r + 1]! * temp;
      saved = left[j - r]! * temp;
    }
    basis[j] = saved;
  }

  let wx = 0;
  let wy = 0;
  let wSum = 0;
  const weights = curve.weights;
  for (let i = 0; i <= p; i += 1) {
    const idx = Math.max(0, Math.min(n, span - p + i));
    const pt = poles[idx]!;
    const w = weights !== undefined && idx < weights.length ? weights[idx]! : 1;
    const bw = basis[i]! * w;
    wx += bw * pt[0];
    wy += bw * pt[1];
    wSum += bw;
  }

  if (Math.abs(wSum) < 1e-15) {
    return poles[Math.max(0, Math.min(n, span))]!;
  }
  return [wx / wSum, wy / wSum];
}

/** Return the [uMin, uMax] parameter domain of a B-spline curve. */
export function getBSplineDomain(
  curve: Extract<Curve2D, { readonly kind: 'bspline' }>,
): readonly [number, number] {
  const flatKnots = expandBSplineKnots(curve.knots, curve.multiplicities);
  const p = curve.degree;
  const n = curve.poles.length - 1;
  if (flatKnots.length >= n + p + 2 && n >= p) {
    return [flatKnots[p]!, flatKnots[n + 1]!];
  }
  return [0, 1];
}

/** Return the start point of an analytic Curve2D. */
export function curveStartPoint(curve: Curve2D): Vec2 {
  switch (curve.kind) {
    case 'line':
      return curve.start;
    case 'arc':
      return [
        curve.center[0] + curve.radius * Math.cos(curve.startAngle),
        curve.center[1] + curve.radius * Math.sin(curve.startAngle),
      ];
    case 'circle':
      return [curve.center[0] + curve.radius, curve.center[1]];
    case 'cubic-bezier':
      return curve.p0;
    case 'bspline': {
      const [uMin] = getBSplineDomain(curve);
      return evaluateBSpline(curve, uMin);
    }
    case 'polyline':
      return curve.points[0] ?? [0, 0];
  }
}

/** Return the end point of an analytic Curve2D. */
export function curveEndPoint(curve: Curve2D): Vec2 {
  switch (curve.kind) {
    case 'line':
      return curve.end;
    case 'arc': {
      const endAngle = curve.startAngle + curve.sweepAngle;
      return [
        curve.center[0] + curve.radius * Math.cos(endAngle),
        curve.center[1] + curve.radius * Math.sin(endAngle),
      ];
    }
    case 'circle':
      return [curve.center[0] + curve.radius, curve.center[1]];
    case 'cubic-bezier':
      return curve.p3;
    case 'bspline': {
      const [, uMax] = getBSplineDomain(curve);
      return evaluateBSpline(curve, uMax);
    }
    case 'polyline': {
      if (curve.points.length === 0) return [0, 0];
      return curve.closed ? curve.points[0]! : curve.points[curve.points.length - 1]!;
    }
  }
}

/** Reverse the traversal direction of a Curve2D without altering its geometry. */
export function reverseCurve(curve: Curve2D): Curve2D {
  switch (curve.kind) {
    case 'line':
      return { kind: 'line', start: curve.end, end: curve.start };
    case 'arc':
      return {
        kind: 'arc',
        center: curve.center,
        radius: curve.radius,
        startAngle: curve.startAngle + curve.sweepAngle,
        sweepAngle: -curve.sweepAngle,
      };
    case 'circle':
      return curve;
    case 'cubic-bezier':
      return {
        kind: 'cubic-bezier',
        p0: curve.p3,
        p1: curve.p2,
        p2: curve.p1,
        p3: curve.p0,
      };
    case 'bspline': {
      const [uMin, uMax] = getBSplineDomain(curve);
      const revKnots = [...curve.knots].reverse().map((k) => uMin + uMax - k);
      const revMults = [...curve.multiplicities].reverse();
      return {
        kind: 'bspline',
        degree: curve.degree,
        poles: [...curve.poles].reverse(),
        weights: curve.weights !== undefined ? [...curve.weights].reverse() : undefined,
        knots: revKnots,
        multiplicities: revMults,
        periodic: curve.periodic,
      };
    }
    case 'polyline':
      return {
        kind: 'polyline',
        points: [...curve.points].reverse(),
        closed: curve.closed,
      };
  }
}

/** Compute exact or chord-bounded arc length of a Curve2D in mm. */
export function computeCurveLength(curve: Curve2D, chordTolMm = 1e-4): number {
  switch (curve.kind) {
    case 'line':
      return dist2D(curve.start, curve.end);
    case 'arc':
      return Math.abs(curve.radius * curve.sweepAngle);
    case 'circle':
      return 2 * Math.PI * Math.abs(curve.radius);
    case 'polyline': {
      let total = 0;
      const pts = curve.points;
      for (let i = 1; i < pts.length; i += 1) {
        total += dist2D(pts[i - 1]!, pts[i]!);
      }
      if (curve.closed && pts.length >= 2) {
        total += dist2D(pts[pts.length - 1]!, pts[0]!);
      }
      return total;
    }
    case 'cubic-bezier':
    case 'bspline': {
      const pts = discretizeCurve(curve, chordTolMm);
      let total = 0;
      for (let i = 1; i < pts.length; i += 1) {
        total += dist2D(pts[i - 1]!, pts[i]!);
      }
      return total;
    }
  }
}

/** Compute total path length of a Contour2D in mm. */
export function computeContourLength(contour: Contour2D, chordTolMm = 1e-4): number {
  let total = 0;
  for (const curve of contour.curves) {
    total += computeCurveLength(curve, chordTolMm);
  }
  return total;
}

function pointToSegmentDistance(pt: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-24) {
    return dist2D(pt, a);
  }
  const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / lenSq));
  const projX = a[0] + t * dx;
  const projY = a[1] + t * dy;
  return Math.hypot(pt[0] - projX, pt[1] - projY);
}

function subdivideCubicBezier(
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  tolMm: number,
  out: Vec2[],
  depth: number,
): void {
  const d1 = pointToSegmentDistance(p1, p0, p3);
  const d2 = pointToSegmentDistance(p2, p0, p3);
  if ((d1 <= tolMm && d2 <= tolMm) || depth >= 16) {
    out.push(p3);
    return;
  }
  const m01: Vec2 = [0.5 * (p0[0] + p1[0]), 0.5 * (p0[1] + p1[1])];
  const m12: Vec2 = [0.5 * (p1[0] + p2[0]), 0.5 * (p1[1] + p2[1])];
  const m23: Vec2 = [0.5 * (p2[0] + p3[0]), 0.5 * (p2[1] + p3[1])];
  const m012: Vec2 = [0.5 * (m01[0] + m12[0]), 0.5 * (m01[1] + m12[1])];
  const m123: Vec2 = [0.5 * (m12[0] + m23[0]), 0.5 * (m12[1] + m23[1])];
  const mid: Vec2 = [0.5 * (m012[0] + m123[0]), 0.5 * (m012[1] + m123[1])];

  subdivideCubicBezier(p0, m01, m012, mid, tolMm, out, depth + 1);
  subdivideCubicBezier(mid, m123, m23, p3, tolMm, out, depth + 1);
}

function subdivideBSplineSpan(
  curve: Extract<Curve2D, { readonly kind: 'bspline' }>,
  u0: number,
  u1: number,
  p0: Vec2,
  p1: Vec2,
  tolMm: number,
  out: Vec2[],
  depth: number,
): void {
  const uMid = 0.5 * (u0 + u1);
  const pMid = evaluateBSpline(curve, uMid);
  const uQ1 = 0.25 * (3 * u0 + u1);
  const uQ3 = 0.25 * (u0 + 3 * u1);
  const pQ1 = evaluateBSpline(curve, uQ1);
  const pQ3 = evaluateBSpline(curve, uQ3);

  const err = Math.max(
    pointToSegmentDistance(pMid, p0, p1),
    pointToSegmentDistance(pQ1, p0, p1),
    pointToSegmentDistance(pQ3, p0, p1),
  );
  if (err <= tolMm || depth >= 14) {
    out.push(p1);
    return;
  }
  subdivideBSplineSpan(curve, u0, uMid, p0, pMid, tolMm, out, depth + 1);
  subdivideBSplineSpan(curve, uMid, u1, pMid, p1, tolMm, out, depth + 1);
}

/**
 * Discretize a Curve2D into an ordered polyline whose maximum chordal deviation is <= chordTolMm.
 */
export function discretizeCurve(curve: Curve2D, chordTolMm: number): readonly Vec2[] {
  const tol = Math.max(1e-7, chordTolMm);
  switch (curve.kind) {
    case 'line':
      return [curve.start, curve.end];
    case 'arc': {
      const r = Math.abs(curve.radius);
      const absSweep = Math.abs(curve.sweepAngle);
      if (r <= 1e-12 || absSweep <= 1e-12) {
        return [curveStartPoint(curve)];
      }
      const ratio = Math.min(1, tol / r);
      const maxAngle = ratio >= 1 ? Math.PI / 4 : 2 * Math.acos(1 - ratio);
      const segments = Math.max(2, Math.ceil(absSweep / Math.max(1e-4, maxAngle)));
      const pts: Vec2[] = [];
      for (let i = 0; i <= segments; i += 1) {
        const angle = curve.startAngle + (curve.sweepAngle * i) / segments;
        pts.push([
          curve.center[0] + r * Math.cos(angle),
          curve.center[1] + r * Math.sin(angle),
        ]);
      }
      return pts;
    }
    case 'circle': {
      const r = Math.abs(curve.radius);
      if (r <= 1e-12) {
        return [curve.center];
      }
      const ratio = Math.min(1, tol / r);
      const maxAngle = ratio >= 1 ? Math.PI / 8 : 2 * Math.acos(1 - ratio);
      const segments = Math.max(16, Math.ceil((2 * Math.PI) / Math.max(1e-4, maxAngle)));
      const pts: Vec2[] = [];
      for (let i = 0; i < segments; i += 1) {
        const angle = (2 * Math.PI * i) / segments;
        pts.push([
          curve.center[0] + r * Math.cos(angle),
          curve.center[1] + r * Math.sin(angle),
        ]);
      }
      pts.push(pts[0]!);
      return pts;
    }
    case 'cubic-bezier': {
      const pts: Vec2[] = [curve.p0];
      subdivideCubicBezier(curve.p0, curve.p1, curve.p2, curve.p3, tol, pts, 0);
      return pts;
    }
    case 'bspline': {
      const [uMin, uMax] = getBSplineDomain(curve);
      const uniqueKnots = Array.from(
        new Set(curve.knots.filter((k) => k >= uMin && k <= uMax)),
      ).sort((a, b) => a - b);
      if (uniqueKnots.length === 0 || uniqueKnots[0]! > uMin) {
        uniqueKnots.unshift(uMin);
      }
      if (uniqueKnots[uniqueKnots.length - 1]! < uMax) {
        uniqueKnots.push(uMax);
      }
      const pts: Vec2[] = [evaluateBSpline(curve, uMin)];
      for (let i = 0; i < uniqueKnots.length - 1; i += 1) {
        const ua = uniqueKnots[i]!;
        const ub = uniqueKnots[i + 1]!;
        if (ub - ua <= 1e-15) continue;
        const pa = evaluateBSpline(curve, ua);
        const pb = evaluateBSpline(curve, ub);
        subdivideBSplineSpan(curve, ua, ub, pa, pb, tol, pts, 0);
      }
      return pts;
    }
    case 'polyline': {
      if (curve.points.length === 0) return [];
      const out = [...curve.points];
      if (curve.closed && out.length >= 2 && dist2D(out[0]!, out[out.length - 1]!) > 1e-12) {
        out.push(out[0]!);
      }
      return out;
    }
  }
}

/** Discretize an entire Contour2D into a clean vertex ring (no duplicated closing vertex for closed loops). */
export function discretizeContour(contour: Contour2D, chordTolMm: number): Polygon2D {
  const pts: Vec2[] = [];
  for (const curve of contour.curves) {
    const segPts = discretizeCurve(curve, chordTolMm);
    for (const pt of segPts) {
      const prev = pts[pts.length - 1];
      if (prev === undefined || dist2D(prev, pt) > 1e-12) {
        pts.push(pt);
      }
    }
  }
  if (contour.closed && pts.length > 1 && dist2D(pts[0]!, pts[pts.length - 1]!) <= 1e-9) {
    pts.pop();
  }
  return pts;
}

/** Check whether a contour is topologically closed (head-to-tail continuous and end === start within tolMm). */
export function isContourClosed(contour: Contour2D, tolMm = 1e-4): boolean {
  if (!contour.closed || contour.curves.length === 0) {
    return false;
  }
  if (contour.curves.length === 1) {
    const only = contour.curves[0]!;
    if (only.kind === 'circle') {
      return only.radius > 0;
    }
    if (only.kind === 'polyline') {
      return only.closed && only.points.length >= 3;
    }
    return dist2D(curveStartPoint(only), curveEndPoint(only)) <= tolMm;
  }

  for (let i = 0; i < contour.curves.length; i += 1) {
    const curr = contour.curves[i]!;
    const next = contour.curves[(i + 1) % contour.curves.length]!;
    const gap = dist2D(curveEndPoint(curr), curveStartPoint(next));
    if (gap > tolMm) {
      return false;
    }
  }
  return true;
}

/** Compute signed area of a closed Contour2D in canonical +Y-up CAD coordinates. */
export function signedContourArea(contour: Contour2D, chordTolMm = 1e-3): number {
  if (!contour.closed || contour.curves.length === 0) {
    return 0;
  }
  if (contour.curves.length === 1 && contour.curves[0]!.kind === 'circle') {
    const r = contour.curves[0]!.radius;
    const mag = Math.PI * r * r;
    const isHole = contour.role === 'hole' || contour.nestingDepth % 2 === 1;
    return isHole ? -mag : mag;
  }
  const ring = discretizeContour(contour, chordTolMm);
  return signedPolygonArea(ring);
}

/** Reverse the curve ordering and curve directions of a Contour2D. */
export function reverseContour(contour: Contour2D): Contour2D {
  return {
    ...contour,
    curves: [...contour.curves].reverse().map(reverseCurve),
  };
}

/**
 * Normalize contour winding in CAD (+Y-up) space:
 * - Outer / even nestingDepth contours => CCW (positive area)
 * - Hole / odd nestingDepth contours => CW (negative area)
 */
export function normalizeContourWinding(contour: Contour2D, chordTolMm = 1e-3): Contour2D {
  if (!contour.closed || contour.curves.length === 0) {
    return contour;
  }
  if (contour.curves.length === 1 && contour.curves[0]!.kind === 'circle') {
    return contour;
  }
  const area = signedContourArea(contour, chordTolMm);
  if (Math.abs(area) <= 1e-15) {
    return contour;
  }
  const wantCcw = contour.role === 'outer' || (contour.role !== 'hole' && contour.nestingDepth % 2 === 0);
  const isCcw = area > 0;
  return isCcw === wantCcw ? contour : reverseContour(contour);
}

/**
 * Sort contours so deeper inner holes are always cut before enclosing outer boundaries,
 * using deterministic greedy nearest-neighbor travel optimization within each nesting band.
 */
export function sortContoursInnerBeforeOuter(contours: readonly Contour2D[]): readonly Contour2D[] {
  if (contours.length <= 1) {
    return [...contours];
  }
  const depthMap = new Map<number, Contour2D[]>();
  for (const contour of contours) {
    const bucket = depthMap.get(contour.nestingDepth);
    if (bucket !== undefined) {
      bucket.push(contour);
    } else {
      depthMap.set(contour.nestingDepth, [contour]);
    }
  }

  const sortedDepths = Array.from(depthMap.keys()).sort((a, b) => b - a);
  const ordered: Contour2D[] = [];
  let cursor: Vec2 = [0, 0];

  for (const depth of sortedDepths) {
    const remaining = [...depthMap.get(depth)!].sort((a, b) => a.id.localeCompare(b.id));
    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < remaining.length; i += 1) {
        const candidate = remaining[i]!;
        const startPt = candidate.curves.length > 0 ? curveStartPoint(candidate.curves[0]!) : ([0, 0] as const);
        const d = dist2D(cursor, startPt);
        if (d < bestDist - 1e-9) {
          bestDist = d;
          bestIdx = i;
        }
      }
      const chosen = remaining.splice(bestIdx, 1)[0]!;
      ordered.push(chosen);
      if (chosen.curves.length > 0) {
        cursor = curveEndPoint(chosen.curves[chosen.curves.length - 1]!);
      }
    }
  }

  return ordered;
}

/** Compute exact 2D bounding box across a list of curves. */
export function computeCurvesBounds(curves: readonly Curve2D[], chordTolMm = 1e-3): Bounds2D | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let found = false;

  const include = (x: number, y: number): void => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    found = true;
  };

  for (const curve of curves) {
    if (curve.kind === 'circle') {
      include(curve.center[0] - curve.radius, curve.center[1] - curve.radius);
      include(curve.center[0] + curve.radius, curve.center[1] + curve.radius);
      continue;
    }
    if (curve.kind === 'line') {
      include(curve.start[0], curve.start[1]);
      include(curve.end[0], curve.end[1]);
      continue;
    }
    if (curve.kind === 'arc') {
      const start = curveStartPoint(curve);
      const end = curveEndPoint(curve);
      include(start[0], start[1]);
      include(end[0], end[1]);
      // Check cardinal angles (0, PI/2, PI, 3*PI/2) swept by the arc
      const a0 = curve.startAngle;
      const a1 = curve.startAngle + curve.sweepAngle;
      const lo = Math.min(a0, a1);
      const hi = Math.max(a0, a1);
      const kMin = Math.ceil(lo / (Math.PI / 2));
      const kMax = Math.floor(hi / (Math.PI / 2));
      for (let k = kMin; k <= kMax; k += 1) {
        const ang = k * (Math.PI / 2);
        include(
          curve.center[0] + curve.radius * Math.cos(ang),
          curve.center[1] + curve.radius * Math.sin(ang),
        );
      }
      continue;
    }
    const pts = discretizeCurve(curve, chordTolMm);
    for (const pt of pts) {
      include(pt[0], pt[1]);
    }
  }

  if (!found) {
    return null;
  }
  return {
    min: [normalizeZero(minX), normalizeZero(minY)],
    max: [normalizeZero(maxX), normalizeZero(maxY)],
  };
}

/** Compute exact 2D bounding box across all layers in a document. */
export function computeDocumentBounds(
  layers: readonly Layer2D[],
  chordTolMm = 1e-3,
): Bounds2D {
  const allCurves: Curve2D[] = [];
  for (const layer of layers) {
    for (const contour of layer.contours) {
      allCurves.push(...contour.curves);
    }
  }
  return computeCurvesBounds(allCurves, chordTolMm) ?? { min: [0, 0], max: [0, 0] };
}

/** Create a closed polyline Contour2D from a polygon ring. */
export function polygonToContour2D(
  id: string,
  ring: Polygon2D,
  role: ContourRole,
  nestingDepth: number,
  parentContourId?: string,
): Contour2D {
  const curves: Curve2D[] = [];
  for (let i = 0; i < ring.length; i += 1) {
    const start = ring[i]!;
    const end = ring[(i + 1) % ring.length]!;
    if (dist2D(start, end) > 1e-12) {
      curves.push({ kind: 'line', start, end });
    }
  }
  return {
    id,
    role,
    closed: true,
    nestingDepth,
    parentContourId,
    curves,
  };
}

// ---------------------------------------------------------------------------
// Tangent-Continuous Biarc Approximation (ADR 008 §1, X-06 BEAT Facet)
// ---------------------------------------------------------------------------

export type LineOrArcCurve2D =
  | Extract<Curve2D, { readonly kind: 'line' }>
  | Extract<Curve2D, { readonly kind: 'arc' }>;

function normalizeVec(v: Vec2): Vec2 | null {
  const len = Math.hypot(v[0], v[1]);
  if (len <= 1e-15) {
    return null;
  }
  return [v[0] / len, v[1] / len];
}

function buildArcFromStartTangentAndEnd(pStart: Vec2, tangent: Vec2, pEnd: Vec2): LineOrArcCurve2D {
  const u: Vec2 = [pEnd[0] - pStart[0], pEnd[1] - pStart[1]];
  const chordLen = Math.hypot(u[0], u[1]);
  if (chordLen <= 1e-12) {
    return { kind: 'line', start: pStart, end: pEnd };
  }
  // Left normal to tangent
  const n: Vec2 = [-tangent[1], tangent[0]];
  const denom = n[0] * u[0] + n[1] * u[1];
  // Nearly collinear => straight line avoids huge radius numerical noise
  if (Math.abs(denom) <= 1e-7 * chordLen) {
    return { kind: 'line', start: pStart, end: pEnd };
  }
  const s = (0.5 * chordLen * chordLen) / denom;
  const radius = Math.abs(s);
  if (!Number.isFinite(radius) || radius > 1e7) {
    return { kind: 'line', start: pStart, end: pEnd };
  }
  const cx = pStart[0] + s * n[0];
  const cy = pStart[1] + s * n[1];
  const startAngle = Math.atan2(pStart[1] - cy, pStart[0] - cx);
  const endAngle = Math.atan2(pEnd[1] - cy, pEnd[0] - cx);
  let sweep = endAngle - startAngle;
  if (s > 0) {
    // CCW arc
    while (sweep <= 0) sweep += 2 * Math.PI;
    while (sweep > 2 * Math.PI) sweep -= 2 * Math.PI;
  } else {
    // CW arc
    while (sweep >= 0) sweep -= 2 * Math.PI;
    while (sweep < -2 * Math.PI) sweep += 2 * Math.PI;
  }
  return {
    kind: 'arc',
    center: [cx, cy],
    radius,
    startAngle,
    sweepAngle: sweep,
  };
}

function distancePointToLineOrArc(pt: Vec2, seg: LineOrArcCurve2D): number {
  if (seg.kind === 'line') {
    return pointToSegmentDistance(pt, seg.start, seg.end);
  }
  const dx = pt[0] - seg.center[0];
  const dy = pt[1] - seg.center[1];
  const radialDist = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  // Check if angle lies within the swept arc span
  let rel = angle - seg.startAngle;
  if (seg.sweepAngle >= 0) {
    while (rel < 0) rel += 2 * Math.PI;
    while (rel >= 2 * Math.PI) rel -= 2 * Math.PI;
    if (rel <= seg.sweepAngle + 1e-6) {
      return Math.abs(radialDist - seg.radius);
    }
  } else {
    while (rel > 0) rel -= 2 * Math.PI;
    while (rel <= -2 * Math.PI) rel += 2 * Math.PI;
    if (rel >= seg.sweepAngle - 1e-6) {
      return Math.abs(radialDist - seg.radius);
    }
  }
  return Math.min(dist2D(pt, curveStartPoint(seg)), dist2D(pt, curveEndPoint(seg)));
}

function fitSingleBiarc(
  p0: Vec2,
  t0: Vec2,
  p1: Vec2,
  t1: Vec2,
): readonly LineOrArcCurve2D[] | null {
  const vx = p1[0] - p0[0];
  const vy = p1[1] - p0[1];
  const chordLen = Math.hypot(vx, vy);
  if (chordLen <= 1e-12) {
    return [];
  }

  const ux = vx / chordLen;
  const uy = vy / chordLen;
  const cross0 = Math.abs(t0[0] * uy - t0[1] * ux);
  const cross1 = Math.abs(t1[0] * uy - t1[1] * ux);
  const dot0 = t0[0] * ux + t0[1] * uy;
  const dot1 = t1[0] * ux + t1[1] * uy;
  if (cross0 < 1e-6 && cross1 < 1e-6 && dot0 > 0 && dot1 > 0) {
    return [{ kind: 'line', start: p0, end: p1 }];
  }

  const tx = t0[0] + t1[0];
  const ty = t0[1] + t1[1];
  const dotT0T1 = t0[0] * t1[0] + t0[1] * t1[1];
  const a = 2 * (dotT0T1 - 1);
  const b = -2 * (vx * tx + vy * ty);
  const c = chordLen * chordLen;

  let d: number;
  if (Math.abs(a) < 1e-10) {
    if (Math.abs(b) < 1e-12) {
      return null;
    }
    d = -c / b;
  } else {
    const disc = b * b - 4 * a * c;
    if (disc < 0) {
      return null;
    }
    d = (-b - Math.sqrt(disc)) / (2 * a);
  }

  if (!Number.isFinite(d) || d <= 1e-12 || d > chordLen * 10) {
    return null;
  }

  const q1: Vec2 = [p0[0] + d * t0[0], p0[1] + d * t0[1]];
  const q2: Vec2 = [p1[0] - d * t1[0], p1[1] - d * t1[1]];
  const joinPt: Vec2 = [0.5 * (q1[0] + q2[0]), 0.5 * (q1[1] + q2[1])];

  const arc1 = buildArcFromStartTangentAndEnd(p0, t0, joinPt);
  const joinTan = normalizeVec([q2[0] - q1[0], q2[1] - q1[1]]);
  if (joinTan === null) {
    return null;
  }
  const arc2 = buildArcFromStartTangentAndEnd(joinPt, joinTan, p1);

  if (
    (arc1.kind === 'arc' && Math.abs(arc1.sweepAngle) > Math.PI * 0.75) ||
    (arc2.kind === 'arc' && Math.abs(arc2.sweepAngle) > Math.PI * 0.75)
  ) {
    return null;
  }

  return [arc1, arc2];
}

function approximateParametricWithBiarcs(
  evalPoint: (t: number) => Vec2,
  evalTangent: (t: number) => Vec2 | null,
  t0: number,
  t1: number,
  chordTolMm: number,
  out: LineOrArcCurve2D[],
  depth: number,
): void {
  const p0 = evalPoint(t0);
  const p1 = evalPoint(t1);
  if (dist2D(p0, p1) <= 1e-10) {
    return;
  }

  const tan0 = evalTangent(t0);
  const tan1 = evalTangent(t1);
  const candidate = tan0 !== null && tan1 !== null ? fitSingleBiarc(p0, tan0, p1, tan1) : null;

  if (candidate !== null && candidate.length > 0) {
    let maxErr = 0;
    const sampleCount = 9;
    for (let i = 1; i < sampleCount; i += 1) {
      const s = evalPoint(t0 + ((t1 - t0) * i) / sampleCount);
      let minSegDist = Number.POSITIVE_INFINITY;
      for (const seg of candidate) {
        const segErr = distancePointToLineOrArc(s, seg);
        if (segErr < minSegDist) {
          minSegDist = segErr;
        }
      }
      if (minSegDist > maxErr) {
        maxErr = minSegDist;
      }
    }
    if (maxErr <= chordTolMm || depth >= 12) {
      out.push(...candidate);
      return;
    }
  }

  if (depth >= 12) {
    out.push({ kind: 'line', start: p0, end: p1 });
    return;
  }

  const tMid = 0.5 * (t0 + t1);
  approximateParametricWithBiarcs(evalPoint, evalTangent, t0, tMid, chordTolMm, out, depth + 1);
  approximateParametricWithBiarcs(evalPoint, evalTangent, tMid, t1, chordTolMm, out, depth + 1);
}

/**
 * Lower a cubic Bezier or B-spline curve into tangent-continuous circular biarcs (and collinear
 * lines) with verified maximum Hausdorff/chord error <= chordTolMm (ADR 008 §1, X-06).
 */
export function approximateCurveWithBiarcs(
  curve: Extract<Curve2D, { readonly kind: 'cubic-bezier' | 'bspline' }>,
  chordTolMm: number,
): readonly LineOrArcCurve2D[] {
  const tol = Math.max(1e-7, chordTolMm);
  const out: LineOrArcCurve2D[] = [];

  if (curve.kind === 'cubic-bezier') {
    const evalPt = (t: number): Vec2 =>
      evaluateCubicBezier(curve.p0, curve.p1, curve.p2, curve.p3, t);
    const evalTan = (t: number): Vec2 | null => {
      const d = evaluateCubicBezierDerivative(curve.p0, curve.p1, curve.p2, curve.p3, t);
      const norm = normalizeVec(d);
      if (norm !== null) return norm;
      // Handle zero-derivative endpoint via small interior perturbation
      const eps = t < 0.5 ? 1e-4 : -1e-4;
      const pA = evalPt(t);
      const pB = evalPt(Math.max(0, Math.min(1, t + eps)));
      const dir: Vec2 = eps > 0 ? [pB[0] - pA[0], pB[1] - pA[1]] : [pA[0] - pB[0], pA[1] - pB[1]];
      return normalizeVec(dir);
    };
    approximateParametricWithBiarcs(evalPt, evalTan, 0, 1, tol, out, 0);
    return out;
  }

  const [uMin, uMax] = getBSplineDomain(curve);
  const span = uMax - uMin;
  if (span <= 1e-15) {
    return [];
  }
  const uniqueKnots = Array.from(
    new Set(curve.knots.filter((k) => k >= uMin && k <= uMax)),
  ).sort((a, b) => a - b);
  if (uniqueKnots.length === 0 || uniqueKnots[0]! > uMin) {
    uniqueKnots.unshift(uMin);
  }
  if (uniqueKnots[uniqueKnots.length - 1]! < uMax) {
    uniqueKnots.push(uMax);
  }

  const evalPt = (u: number): Vec2 => evaluateBSpline(curve, u);
  const evalTan = (u: number): Vec2 | null => {
    const h = Math.max(1e-6, span * 1e-5);
    const u0 = Math.max(uMin, u - h);
    const u1 = Math.min(uMax, u + h);
    if (u1 - u0 <= 1e-15) return null;
    const p0 = evalPt(u0);
    const p1 = evalPt(u1);
    return normalizeVec([p1[0] - p0[0], p1[1] - p0[1]]);
  };

  for (let i = 0; i < uniqueKnots.length - 1; i += 1) {
    const ua = uniqueKnots[i]!;
    const ub = uniqueKnots[i + 1]!;
    if (ub - ua <= 1e-15) continue;
    approximateParametricWithBiarcs(evalPt, evalTan, ua, ub, tol, out, 0);
  }
  return out;
}

/**
 * Compute maximum point-to-approximation deviation in mm between an analytic curve
 * and its lowered biarc/polyline representation.
 */
export function measureCurveApproximationError(
  curve: Extract<Curve2D, { readonly kind: 'cubic-bezier' | 'bspline' }>,
  segments: readonly LineOrArcCurve2D[],
  sampleCount = 200,
): number {
  if (segments.length === 0) {
    return Number.POSITIVE_INFINITY;
  }
  const [uMin, uMax] = curve.kind === 'cubic-bezier' ? ([0, 1] as const) : getBSplineDomain(curve);
  let maxErr = 0;
  for (let i = 0; i <= sampleCount; i += 1) {
    const u = uMin + ((uMax - uMin) * i) / sampleCount;
    const pt =
      curve.kind === 'cubic-bezier'
        ? evaluateCubicBezier(curve.p0, curve.p1, curve.p2, curve.p3, u)
        : evaluateBSpline(curve, u);
    let minD = Number.POSITIVE_INFINITY;
    for (const seg of segments) {
      const d = distancePointToLineOrArc(pt, seg);
      if (d < minD) minD = d;
    }
    if (minD > maxErr) maxErr = minD;
  }
  return maxErr;
}

/**
 * Pure non-destructive 2D Mode A scaling of an `Export2DDocument` around `'origin'` or document
 * `'centroid'`. Preserves analytic arcs/circles when isotropic (`|sx - sy| <= 1e-12`) and lowers
 * arcs/circles to high-accuracy polylines when anisotropic (`sx !== sy`) prior to kerf compensation.
 */
export function scaleExport2DDocument(
  doc: Export2DDocument,
  sx: number,
  sy: number,
  anchor: 'origin' | 'centroid' = 'origin',
): Export2DDocument {
  if (!Number.isFinite(sx) || !Number.isFinite(sy) || sx <= 0 || sy <= 0) {
    throw new RangeError(
      `scaleExport2DDocument scale factors must be positive finite numbers, received [${String(sx)}, ${String(sy)}]`,
    );
  }
  if (Math.abs(sx - 1) <= 1e-12 && Math.abs(sy - 1) <= 1e-12) {
    return doc;
  }
  const ax = anchor === 'centroid' ? (doc.bounds.min[0] + doc.bounds.max[0]) / 2 : 0;
  const ay = anchor === 'centroid' ? (doc.bounds.min[1] + doc.bounds.max[1]) / 2 : 0;
  const scalePt = (p: Vec2): Vec2 => [ax + (p[0] - ax) * sx, ay + (p[1] - ay) * sy];
  const isIsotropic = Math.abs(sx - sy) <= 1e-12;
  const anisoTolMm = Math.min(getCurveApproxToleranceMm(doc.precisionProfile), 1e-3);

  const scaleCurve = (curve: Curve2D): Curve2D => {
    switch (curve.kind) {
      case 'line':
        return { kind: 'line', start: scalePt(curve.start), end: scalePt(curve.end) };
      case 'polyline':
        return {
          kind: 'polyline',
          points: curve.points.map(scalePt),
          closed: curve.closed,
        };
      case 'cubic-bezier':
        return {
          kind: 'cubic-bezier',
          p0: scalePt(curve.p0),
          p1: scalePt(curve.p1),
          p2: scalePt(curve.p2),
          p3: scalePt(curve.p3),
        };
      case 'bspline':
        return {
          ...curve,
          poles: curve.poles.map(scalePt),
        };
      case 'arc': {
        if (isIsotropic) {
          return {
            kind: 'arc',
            center: scalePt(curve.center),
            radius: curve.radius * sx,
            startAngle: curve.startAngle,
            sweepAngle: curve.sweepAngle,
          };
        }
        const pts = discretizeCurve(curve, anisoTolMm).map(scalePt);
        return { kind: 'polyline', points: pts, closed: false };
      }
      case 'circle': {
        if (isIsotropic) {
          return {
            kind: 'circle',
            center: scalePt(curve.center),
            radius: curve.radius * sx,
          };
        }
        const pts = discretizeCurve(curve, anisoTolMm).map(scalePt);
        return { kind: 'polyline', points: pts, closed: true };
      }
    }
  };

  const scaledLayers: Layer2D[] = doc.layers.map((layer) => ({
    ...layer,
    contours: layer.contours.map((contour) => ({
      ...contour,
      curves: contour.curves.map(scaleCurve),
    })),
  }));

  const scaledAnnotations =
    doc.annotations !== undefined
      ? doc.annotations.map((ann) => ({
          ...ann,
          position: scalePt(ann.position),
          heightMm: ann.heightMm * ((sx + sy) / 2),
        }))
      : undefined;

  const bounds = computeDocumentBounds(scaledLayers, getCurveApproxToleranceMm(doc.precisionProfile));
  return {
    ...doc,
    bounds,
    layers: scaledLayers,
    ...(scaledAnnotations !== undefined ? { annotations: scaledAnnotations } : {}),
  };
}
