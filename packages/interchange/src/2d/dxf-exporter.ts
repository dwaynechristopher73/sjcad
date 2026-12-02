import type { Vec2 } from '@sjcad/kernel';
import {
  isIdentityCompensationScale,
  resolveMaterialCompensationConfig,
  type MaterialCompensationConfig,
} from '../3d/material-compensation.js';
import { createClipper2PolygonKernel } from './clipper2-polygon-kernel.js';
import {
  LAYER_CUT_PRIORITY,
  approximateCurveWithBiarcs,
  computeContourLength,
  computeDocumentBounds,
  curveEndPoint,
  curveStartPoint,
  discretizeCurve,
  dist2D,
  expandBSplineKnots,
  formatFixedNumber,
  getCurveApproxToleranceMm,
  getDefaultExportDigits,
  normalizeContourWinding,
  scaleExport2DDocument,
  sortContoursInnerBeforeOuter,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
  type Export2DResult,
  type ExportDiagnostic,
  type KerfCompensationOptions,
  type Layer2D,
  type LineOrArcCurve2D,
  type OperationLayer,
} from './export-2d-ir.js';
import { applyKerfCompensation } from './kerf-library.js';
import type { Polygon2DKernel } from './polygon-kernel.js';
import { LIGHTBURN_PALETTE } from './svg-exporter.js';

export type DxfVersion = 'AC1009' | 'AC1015';
export type DxfSplineMode = 'native' | 'biarc' | 'polyline';

/** Options for production DXF R12 (AC1009) and R2000+ (AC1015) export (ADR 008 §1, X-06). */
export interface DxfExportOptions {
  /** 'AC1009' (R12 compatibility) or 'AC1015' (R2000+ production default). */
  readonly version?: DxfVersion | undefined;
  /**
   * How NURBS/BSplines & cubic Beziers are emitted.
   * When version === 'AC1009', 'native' is automatically lowered to 'biarc' (R12 lacks SPLINE).
   */
  readonly splineMode?: DxfSplineMode | undefined;
  /** Maximum chord error in mm for biarc/polyline approximation (derived from PrecisionProfile if omitted). */
  readonly chordToleranceMm?: number | undefined;
  /** Use LWPOLYLINE with bulges in AC1015 (default: true); ignored in AC1009 (uses POLYLINE/VERTEX). */
  readonly preferLwPolyline?: boolean | undefined;
  readonly kerf?: KerfCompensationOptions | undefined;
  /** Optional Mode A OR-16 material compensation applied in 2D [sx, sy] prior to kerf offset. */
  readonly compensation?: MaterialCompensationConfig | undefined;
  /** Emit inner holes before enclosing outer contours (default: true). */
  readonly orderInnerBeforeOuter?: boolean | undefined;
  /** Include non-output construction layer (default: true). */
  readonly includeConstruction?: boolean | undefined;
  /** Output unit header: 'mm' ($INSUNITS=4, $MEASUREMENT=1) or 'in' ($INSUNITS=1, $MEASUREMENT=0). */
  readonly outputUnits?: 'mm' | 'in' | undefined;
  /** Decimal digits for numeric coordinate formatting (defaults from precisionProfile). */
  readonly precisionDigits?: number | undefined;
}

/** Canonical DXF layer metadata (R4 §4.1.1). */
export interface DxfLayerSpec {
  readonly layerName: string;
  readonly aci: number;
  readonly trueColor: number;
}

function parseHexToTrueColor(hex: string): number {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const parsed = Number.parseInt(clean, 16);
  return Number.isFinite(parsed) ? parsed : 0x000000;
}

export const DXF_LAYER_SPECS: Readonly<Record<OperationLayer, DxfLayerSpec>> = Object.freeze({
  engrave: Object.freeze({ layerName: 'ENGRAVE', aci: 1, trueColor: parseHexToTrueColor(LIGHTBURN_PALETTE.engrave) }),
  score: Object.freeze({ layerName: 'SCORE', aci: 5, trueColor: parseHexToTrueColor(LIGHTBURN_PALETTE.score) }),
  crease: Object.freeze({ layerName: 'CREASE', aci: 2, trueColor: parseHexToTrueColor(LIGHTBURN_PALETTE.crease) }),
  pen: Object.freeze({ layerName: 'PEN', aci: 4, trueColor: parseHexToTrueColor(LIGHTBURN_PALETTE.pen) }),
  stitch: Object.freeze({ layerName: 'STITCH', aci: 3, trueColor: parseHexToTrueColor(LIGHTBURN_PALETTE.stitch) }),
  knife: Object.freeze({ layerName: 'KNIFE', aci: 30, trueColor: parseHexToTrueColor(LIGHTBURN_PALETTE.knife) }),
  cut: Object.freeze({ layerName: 'CUT', aci: 7, trueColor: parseHexToTrueColor(LIGHTBURN_PALETTE.cut) }),
  construction: Object.freeze({
    layerName: 'CONSTRUCTION',
    aci: 8,
    trueColor: parseHexToTrueColor(LIGHTBURN_PALETTE.construction),
  }),
});

const MM_PER_INCH = 25.4;

function sanitizeDxfLayerName(name: string): string {
  const cleaned = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, '_');
  return cleaned.length > 0 ? cleaned : '0';
}

function normalizeDeg360(rad: number): number {
  let deg = (rad * 180) / Math.PI;
  deg = deg % 360;
  if (deg < 0) deg += 360;
  if (Math.abs(deg - 360) < 1e-12 || Math.abs(deg) < 1e-12) return 0;
  return deg;
}

class DxfWriter {
  readonly #lines: string[] = [];
  readonly #digits: number;
  #nextHandle = 1;

  constructor(digits: number) {
    this.#digits = digits;
  }

  allocHandle(): string {
    const h = this.#nextHandle.toString(16).toUpperCase();
    this.#nextHandle += 1;
    return h;
  }

  peekNextHandle(): string {
    return this.#nextHandle.toString(16).toUpperCase();
  }

  pair(code: number, value: string | number): void {
    this.#lines.push(String(code));
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        throw new RangeError(`DXF writer received non-finite number for group ${String(code)}: ${String(value)}`);
      }
      if (Number.isInteger(value) && (code === 0 || code === 62 || code === 66 || (code >= 70 && code <= 78) || code === 90 || code === 270 || code === 280 || code === 290 || code === 420)) {
        this.#lines.push(String(value));
      } else {
        this.#lines.push(formatFixedNumber(value, this.#digits));
      }
    } else {
      this.#lines.push(value);
    }
  }

  toString(): string {
    return `${this.#lines.join('\n')}\n`;
  }
}

interface PolyVertex {
  readonly x: number;
  readonly y: number;
  readonly bulge: number;
}

function splitFullCircleArcIfNeeded(seg: LineOrArcCurve2D): readonly LineOrArcCurve2D[] {
  if (seg.kind === 'line') {
    return [seg];
  }
  if (Math.abs(seg.sweepAngle) <= Math.PI * 1.999) {
    return [seg];
  }
  const half = seg.sweepAngle * 0.5;
  return [
    {
      kind: 'arc',
      center: seg.center,
      radius: seg.radius,
      startAngle: seg.startAngle,
      sweepAngle: half,
    },
    {
      kind: 'arc',
      center: seg.center,
      radius: seg.radius,
      startAngle: seg.startAngle + half,
      sweepAngle: half,
    },
  ];
}

function buildPolylineVertices(
  segments: readonly LineOrArcCurve2D[],
  closed: boolean,
  unitScale: number,
): readonly PolyVertex[] {
  const expanded: LineOrArcCurve2D[] = [];
  for (const seg of segments) {
    expanded.push(...splitFullCircleArcIfNeeded(seg));
  }
  if (expanded.length === 0) {
    return [];
  }

  const vertices: PolyVertex[] = [];
  for (let i = 0; i < expanded.length; i += 1) {
    const seg = expanded[i]!;
    const start = curveStartPoint(seg);
    const bulge = seg.kind === 'arc' ? Math.tan(seg.sweepAngle / 4) : 0;
    vertices.push({
      x: start[0] * unitScale,
      y: start[1] * unitScale,
      bulge,
    });
  }

  if (!closed) {
    const lastEnd = curveEndPoint(expanded[expanded.length - 1]!);
    vertices.push({
      x: lastEnd[0] * unitScale,
      y: lastEnd[1] * unitScale,
      bulge: 0,
    });
  }

  return vertices;
}

function lowerCurveToLineArcs(
  curve: Curve2D,
  splineMode: 'biarc' | 'polyline',
  chordTolMm: number,
): readonly LineOrArcCurve2D[] {
  switch (curve.kind) {
    case 'line':
      return dist2D(curve.start, curve.end) > 1e-12 ? [curve] : [];
    case 'arc':
      return curve.radius > 1e-9 && Math.abs(curve.sweepAngle) > 1e-12 ? [curve] : [];
    case 'circle':
      return [
        { kind: 'arc', center: curve.center, radius: curve.radius, startAngle: 0, sweepAngle: Math.PI },
        { kind: 'arc', center: curve.center, radius: curve.radius, startAngle: Math.PI, sweepAngle: Math.PI },
      ];
    case 'polyline': {
      const segs: LineOrArcCurve2D[] = [];
      for (let i = 1; i < curve.points.length; i += 1) {
        const a = curve.points[i - 1]!;
        const b = curve.points[i]!;
        if (dist2D(a, b) > 1e-12) {
          segs.push({ kind: 'line', start: a, end: b });
        }
      }
      if (curve.closed && curve.points.length >= 2) {
        const a = curve.points[curve.points.length - 1]!;
        const b = curve.points[0]!;
        if (dist2D(a, b) > 1e-12) {
          segs.push({ kind: 'line', start: a, end: b });
        }
      }
      return segs;
    }
    case 'cubic-bezier':
    case 'bspline': {
      if (splineMode === 'biarc') {
        return approximateCurveWithBiarcs(curve, chordTolMm);
      }
      const pts = discretizeCurve(curve, chordTolMm);
      const segs: LineOrArcCurve2D[] = [];
      for (let i = 1; i < pts.length; i += 1) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        if (dist2D(a, b) > 1e-12) {
          segs.push({ kind: 'line', start: a, end: b });
        }
      }
      return segs;
    }
  }
}

function emitEntityHeader(
  w: DxfWriter,
  entityType: string,
  layerName: string,
  version: DxfVersion,
  modelSpaceHandle: string,
): void {
  w.pair(0, entityType);
  if (version === 'AC1015') {
    w.pair(5, w.allocHandle());
    w.pair(330, modelSpaceHandle);
    w.pair(100, 'AcDbEntity');
  }
  w.pair(8, layerName);
}

function emitCircleEntity(
  w: DxfWriter,
  center: Vec2,
  radius: number,
  layerName: string,
  version: DxfVersion,
  modelSpaceHandle: string,
  unitScale: number,
): void {
  emitEntityHeader(w, 'CIRCLE', layerName, version, modelSpaceHandle);
  if (version === 'AC1015') {
    w.pair(100, 'AcDbCircle');
  }
  w.pair(10, center[0] * unitScale);
  w.pair(20, center[1] * unitScale);
  w.pair(30, 0);
  w.pair(40, radius * unitScale);
}

function emitLineEntity(
  w: DxfWriter,
  start: Vec2,
  end: Vec2,
  layerName: string,
  version: DxfVersion,
  modelSpaceHandle: string,
  unitScale: number,
): void {
  emitEntityHeader(w, 'LINE', layerName, version, modelSpaceHandle);
  if (version === 'AC1015') {
    w.pair(100, 'AcDbLine');
  }
  w.pair(10, start[0] * unitScale);
  w.pair(20, start[1] * unitScale);
  w.pair(30, 0);
  w.pair(11, end[0] * unitScale);
  w.pair(21, end[1] * unitScale);
  w.pair(31, 0);
}

function emitArcEntity(
  w: DxfWriter,
  center: Vec2,
  radius: number,
  startAngleRad: number,
  sweepAngleRad: number,
  layerName: string,
  version: DxfVersion,
  modelSpaceHandle: string,
  unitScale: number,
): void {
  // DXF ARC is strictly CCW from group 50 (start angle deg) to group 51 (end angle deg).
  const ccwStart = sweepAngleRad >= 0 ? startAngleRad : startAngleRad + sweepAngleRad;
  const ccwEnd = sweepAngleRad >= 0 ? startAngleRad + sweepAngleRad : startAngleRad;

  emitEntityHeader(w, 'ARC', layerName, version, modelSpaceHandle);
  if (version === 'AC1015') {
    w.pair(100, 'AcDbCircle');
  }
  w.pair(10, center[0] * unitScale);
  w.pair(20, center[1] * unitScale);
  w.pair(30, 0);
  w.pair(40, radius * unitScale);
  if (version === 'AC1015') {
    w.pair(100, 'AcDbArc');
  }
  w.pair(50, normalizeDeg360(ccwStart));
  w.pair(51, normalizeDeg360(ccwEnd));
}

function emitLwPolylineEntity(
  w: DxfWriter,
  vertices: readonly PolyVertex[],
  closed: boolean,
  layerName: string,
  modelSpaceHandle: string,
): void {
  emitEntityHeader(w, 'LWPOLYLINE', layerName, 'AC1015', modelSpaceHandle);
  w.pair(100, 'AcDbPolyline');
  w.pair(90, vertices.length);
  w.pair(70, closed ? 1 : 0);
  for (const v of vertices) {
    w.pair(10, v.x);
    w.pair(20, v.y);
    if (Math.abs(v.bulge) > 1e-12) {
      w.pair(42, v.bulge);
    }
  }
}

function emitR12PolylineEntity(
  w: DxfWriter,
  vertices: readonly PolyVertex[],
  closed: boolean,
  layerName: string,
): void {
  w.pair(0, 'POLYLINE');
  w.pair(8, layerName);
  w.pair(66, 1);
  w.pair(10, 0);
  w.pair(20, 0);
  w.pair(30, 0);
  w.pair(70, closed ? 1 : 0);
  for (const v of vertices) {
    w.pair(0, 'VERTEX');
    w.pair(8, layerName);
    w.pair(10, v.x);
    w.pair(20, v.y);
    w.pair(30, 0);
    if (Math.abs(v.bulge) > 1e-12) {
      w.pair(42, v.bulge);
    }
  }
  w.pair(0, 'SEQEND');
  w.pair(8, layerName);
}

function emitNativeSplineEntity(
  w: DxfWriter,
  curve: Extract<Curve2D, { readonly kind: 'cubic-bezier' | 'bspline' }>,
  layerName: string,
  modelSpaceHandle: string,
  unitScale: number,
): void {
  let degree: number;
  let poles: readonly Vec2[];
  let flatKnots: number[];
  let weights: readonly number[] | undefined;
  let periodic = false;

  if (curve.kind === 'cubic-bezier') {
    degree = 3;
    poles = [curve.p0, curve.p1, curve.p2, curve.p3];
    flatKnots = [0, 0, 0, 0, 1, 1, 1, 1];
    weights = undefined;
  } else {
    degree = curve.degree;
    poles = curve.poles;
    flatKnots = expandBSplineKnots(curve.knots, curve.multiplicities);
    weights = curve.weights;
    periodic = curve.periodic;
  }

  const isRational = weights !== undefined && weights.length === poles.length;
  let flags = 8; // planar
  if (periodic) flags |= 1 | 2; // closed + periodic
  if (isRational) flags |= 4; // rational

  emitEntityHeader(w, 'SPLINE', layerName, 'AC1015', modelSpaceHandle);
  w.pair(100, 'AcDbSpline');
  w.pair(210, 0);
  w.pair(220, 0);
  w.pair(230, 1);
  w.pair(70, flags);
  w.pair(71, degree);
  w.pair(72, flatKnots.length);
  w.pair(73, poles.length);
  w.pair(74, 0);
  w.pair(42, 1e-7);
  w.pair(43, 1e-7);

  for (const knot of flatKnots) {
    w.pair(40, knot);
  }
  if (isRational && weights !== undefined) {
    for (const wt of weights) {
      w.pair(41, wt);
    }
  }
  for (const pole of poles) {
    w.pair(10, pole[0] * unitScale);
    w.pair(20, pole[1] * unitScale);
    w.pair(30, 0);
  }
}

function emitTextEntity(
  w: DxfWriter,
  text: string,
  position: Vec2,
  heightMm: number,
  rotationRad: number,
  layerName: string,
  version: DxfVersion,
  modelSpaceHandle: string,
  unitScale: number,
): void {
  emitEntityHeader(w, 'TEXT', layerName, version, modelSpaceHandle);
  if (version === 'AC1015') {
    w.pair(100, 'AcDbText');
  }
  w.pair(10, position[0] * unitScale);
  w.pair(20, position[1] * unitScale);
  w.pair(30, 0);
  w.pair(40, heightMm * unitScale);
  w.pair(1, text);
  if (Math.abs(rotationRad) > 1e-9) {
    w.pair(50, normalizeDeg360(rotationRad));
  }
  if (version === 'AC1015') {
    w.pair(100, 'AcDbText');
  }
}

interface ResolvedLayerEntry {
  readonly layerName: string;
  readonly aci: number;
  readonly trueColor: number;
  readonly layer: Layer2D;
}

function emitContourToDxf(
  w: DxfWriter,
  contour: Contour2D,
  layerName: string,
  version: DxfVersion,
  effectiveSplineMode: DxfSplineMode,
  preferLwPolyline: boolean,
  chordTolMm: number,
  modelSpaceHandle: string,
  unitScale: number,
  diagnostics: ExportDiagnostic[],
): boolean {
  if (contour.curves.length === 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'DEGENERATE_CURVE_SKIPPED',
      contourId: contour.id,
      message: `Skipped empty contour "${contour.id}".`,
    });
    return false;
  }

  // Single analytic primitive fast paths
  if (contour.curves.length === 1) {
    const only = contour.curves[0]!;
    if (only.kind === 'circle') {
      if (only.radius <= 1e-9) return false;
      emitCircleEntity(w, only.center, only.radius, layerName, version, modelSpaceHandle, unitScale);
      return true;
    }
    if (only.kind === 'line' && !contour.closed) {
      if (dist2D(only.start, only.end) <= 1e-12) return false;
      emitLineEntity(w, only.start, only.end, layerName, version, modelSpaceHandle, unitScale);
      return true;
    }
    if (only.kind === 'arc' && !contour.closed) {
      if (only.radius <= 1e-9 || Math.abs(only.sweepAngle) <= 1e-12) return false;
      emitArcEntity(
        w,
        only.center,
        only.radius,
        only.startAngle,
        only.sweepAngle,
        layerName,
        version,
        modelSpaceHandle,
        unitScale,
      );
      return true;
    }
  }

  const hasSpline = contour.curves.some(
    (c) => c.kind === 'bspline' || c.kind === 'cubic-bezier',
  );

  // If AC1015 + native spline mode and contour contains splines, emit individual analytic entities
  // (preserving native SPLINE alongside LINE/ARC)
  if (version === 'AC1015' && effectiveSplineMode === 'native' && hasSpline) {
    let emitted = false;
    for (const curve of contour.curves) {
      switch (curve.kind) {
        case 'line':
          if (dist2D(curve.start, curve.end) > 1e-12) {
            emitLineEntity(w, curve.start, curve.end, layerName, version, modelSpaceHandle, unitScale);
            emitted = true;
          }
          break;
        case 'arc':
          if (curve.radius > 1e-9 && Math.abs(curve.sweepAngle) > 1e-12) {
            emitArcEntity(
              w,
              curve.center,
              curve.radius,
              curve.startAngle,
              curve.sweepAngle,
              layerName,
              version,
              modelSpaceHandle,
              unitScale,
            );
            emitted = true;
          }
          break;
        case 'circle':
          if (curve.radius > 1e-9) {
            emitCircleEntity(w, curve.center, curve.radius, layerName, version, modelSpaceHandle, unitScale);
            emitted = true;
          }
          break;
        case 'cubic-bezier':
        case 'bspline':
          emitNativeSplineEntity(w, curve, layerName, modelSpaceHandle, unitScale);
          emitted = true;
          break;
        case 'polyline': {
          const segs = lowerCurveToLineArcs(curve, 'polyline', chordTolMm);
          const verts = buildPolylineVertices(segs, curve.closed, unitScale);
          if (verts.length >= 2) {
            emitLwPolylineEntity(w, verts, curve.closed, layerName, modelSpaceHandle);
            emitted = true;
          }
          break;
        }
      }
    }
    return emitted;
  }

  // Lower any splines (if present) using biarc or polyline mode
  const loweringMode: 'biarc' | 'polyline' =
    effectiveSplineMode === 'polyline' ? 'polyline' : 'biarc';
  if (version === 'AC1009' && hasSpline) {
    diagnostics.push({
      severity: 'info',
      code: 'R12_SPLINE_LOWERED',
      contourId: contour.id,
      message: `Lowered spline/bezier curve(s) in contour "${contour.id}" to ${loweringMode} for AC1009 (R12) compatibility within ${String(chordTolMm)} mm chord tolerance.`,
    });
  }

  const segments: LineOrArcCurve2D[] = [];
  for (const curve of contour.curves) {
    segments.push(...lowerCurveToLineArcs(curve, loweringMode, chordTolMm));
  }
  if (segments.length === 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'DEGENERATE_CURVE_SKIPPED',
      contourId: contour.id,
      message: `Contour "${contour.id}" had zero valid segments after lowering.`,
    });
    return false;
  }

  // Check whether segments form a single continuous chain suitable for LWPOLYLINE / POLYLINE
  let continuous = true;
  for (let i = 1; i < segments.length; i += 1) {
    if (dist2D(curveEndPoint(segments[i - 1]!), curveStartPoint(segments[i]!)) > 1e-4) {
      continuous = false;
      break;
    }
  }
  if (continuous && contour.closed) {
    if (dist2D(curveEndPoint(segments[segments.length - 1]!), curveStartPoint(segments[0]!)) > 1e-4) {
      continuous = false;
    }
  }

  if (continuous && (version === 'AC1009' || preferLwPolyline)) {
    const verts = buildPolylineVertices(segments, contour.closed, unitScale);
    if (verts.length >= 2) {
      if (version === 'AC1015') {
        emitLwPolylineEntity(w, verts, contour.closed, layerName, modelSpaceHandle);
      } else {
        emitR12PolylineEntity(w, verts, contour.closed, layerName);
      }
      return true;
    }
  }

  // Fallback: emit individual LINE and ARC primitives
  for (const seg of segments) {
    if (seg.kind === 'line') {
      emitLineEntity(w, seg.start, seg.end, layerName, version, modelSpaceHandle, unitScale);
    } else {
      emitArcEntity(
        w,
        seg.center,
        seg.radius,
        seg.startAngle,
        seg.sweepAngle,
        layerName,
        version,
        modelSpaceHandle,
        unitScale,
      );
    }
  }
  return true;
}

/**
 * Serialize an `Export2DDocument` to a deterministic, timestamp-free ASCII DXF
 * supporting `AC1015` (R2000+, default) and `AC1009` (R12 compatibility mode) (ADR 008 §1, X-06, K-08).
 */
export function exportToDxf(
  inputDoc: Export2DDocument,
  options?: DxfExportOptions,
  polygonKernel: Polygon2DKernel = createClipper2PolygonKernel(),
): Export2DResult {
  const version: DxfVersion = options?.version ?? 'AC1015';
  const requestedSplineMode: DxfSplineMode =
    options?.splineMode ?? (version === 'AC1009' ? 'biarc' : 'native');
  const effectiveSplineMode: DxfSplineMode =
    version === 'AC1009' && requestedSplineMode === 'native' ? 'biarc' : requestedSplineMode;
  const chordTolMm =
    options?.chordToleranceMm ?? getCurveApproxToleranceMm(inputDoc.precisionProfile);
  const preferLwPolyline = options?.preferLwPolyline ?? true;
  const orderInnerBeforeOuter = options?.orderInnerBeforeOuter ?? true;
  const includeConstruction = options?.includeConstruction ?? true;
  const outputUnits = options?.outputUnits ?? 'mm';
  const unitScale = outputUnits === 'in' ? 1 / MM_PER_INCH : 1.0;
  const digits = options?.precisionDigits ?? getDefaultExportDigits(inputDoc.precisionProfile);

  const diagnostics: ExportDiagnostic[] = [];
  let workingDoc = inputDoc;
  const compensation =
    options?.compensation !== undefined
      ? resolveMaterialCompensationConfig(options.compensation)
      : undefined;
  if (
    compensation !== undefined &&
    compensation.enabled &&
    !isIdentityCompensationScale(compensation.scale)
  ) {
    workingDoc = scaleExport2DDocument(
      workingDoc,
      compensation.scale[0],
      compensation.scale[1],
      compensation.anchor,
    );
  }
  if (options?.kerf !== undefined && options.kerf.kerfWidthMm > 0) {
    const kerfApplied = applyKerfCompensation(workingDoc, options.kerf, polygonKernel);
    workingDoc = kerfApplied.doc;
    diagnostics.push(...kerfApplied.diagnostics);
  }

  const filteredLayers = workingDoc.layers
    .filter((layer) => includeConstruction || layer.operation !== 'construction')
    .sort((a, b) => {
      const prioDiff = LAYER_CUT_PRIORITY[a.operation] - LAYER_CUT_PRIORITY[b.operation];
      if (prioDiff !== 0) return prioDiff;
      return a.name.localeCompare(b.name);
    });

  const bounds = computeDocumentBounds(filteredLayers, chordTolMm);

  // Deduplicate DXF layer table declarations deterministically
  const layerTableMap = new Map<string, { readonly aci: number; readonly trueColor: number }>();
  layerTableMap.set('0', { aci: 7, trueColor: 0xffffff });

  const resolvedLayers: ResolvedLayerEntry[] = filteredLayers.map((layer) => {
    const spec = DXF_LAYER_SPECS[layer.operation];
    const layerName =
      layer.name.trim().length > 0 ? sanitizeDxfLayerName(layer.name) : spec.layerName;
    const aci = layer.dxfAciOverride ?? spec.aci;
    const trueColor =
      layer.strokeHexOverride !== undefined
        ? parseHexToTrueColor(layer.strokeHexOverride)
        : spec.trueColor;
    if (!layerTableMap.has(layerName)) {
      layerTableMap.set(layerName, { aci, trueColor });
    }
    return { layerName, aci, trueColor, layer };
  });

  const annotations = (workingDoc.annotations ?? []).filter(
    (ann) => includeConstruction || ann.operation !== 'construction',
  );
  for (const ann of annotations) {
    const spec = DXF_LAYER_SPECS[ann.operation];
    if (!layerTableMap.has(spec.layerName)) {
      layerTableMap.set(spec.layerName, { aci: spec.aci, trueColor: spec.trueColor });
    }
  }

  // Two-pass handle seed for AC1015: build body first, then prepend HEADER with exact $HANDSEED
  const body = new DxfWriter(digits);
  let modelSpaceBlockRecordHandle = '1F';

  if (version === 'AC1015') {
    // Reserve deterministic structural handles
    const vportTableHandle = body.allocHandle();
    const ltypeTableHandle = body.allocHandle();
    const layerTableHandle = body.allocHandle();
    const styleTableHandle = body.allocHandle();
    const appidTableHandle = body.allocHandle();
    const dimstyleTableHandle = body.allocHandle();
    const blockRecordTableHandle = body.allocHandle();
    modelSpaceBlockRecordHandle = body.allocHandle();
    const paperSpaceBlockRecordHandle = body.allocHandle();
    const rootDictHandle = body.allocHandle();
    const acadGroupDictHandle = body.allocHandle();

    // CLASSES section (empty but required by AC1015)
    body.pair(0, 'SECTION');
    body.pair(2, 'CLASSES');
    body.pair(0, 'ENDSEC');

    // TABLES section
    body.pair(0, 'SECTION');
    body.pair(2, 'TABLES');

    // VPORT table
    body.pair(0, 'TABLE');
    body.pair(2, 'VPORT');
    body.pair(5, vportTableHandle);
    body.pair(330, '0');
    body.pair(100, 'AcDbSymbolTable');
    body.pair(70, 0);
    body.pair(0, 'ENDTAB');

    // LTYPE table
    body.pair(0, 'TABLE');
    body.pair(2, 'LTYPE');
    body.pair(5, ltypeTableHandle);
    body.pair(330, '0');
    body.pair(100, 'AcDbSymbolTable');
    body.pair(70, 1);
    body.pair(0, 'LTYPE');
    body.pair(5, body.allocHandle());
    body.pair(330, ltypeTableHandle);
    body.pair(100, 'AcDbSymbolTableRecord');
    body.pair(100, 'AcDbLinetypeTableRecord');
    body.pair(2, 'CONTINUOUS');
    body.pair(70, 0);
    body.pair(3, 'Solid line');
    body.pair(72, 65);
    body.pair(73, 0);
    body.pair(40, 0);
    body.pair(0, 'ENDTAB');

    // LAYER table
    body.pair(0, 'TABLE');
    body.pair(2, 'LAYER');
    body.pair(5, layerTableHandle);
    body.pair(330, '0');
    body.pair(100, 'AcDbSymbolTable');
    body.pair(70, layerTableMap.size);
    for (const [layerName, meta] of layerTableMap.entries()) {
      body.pair(0, 'LAYER');
      body.pair(5, body.allocHandle());
      body.pair(330, layerTableHandle);
      body.pair(100, 'AcDbSymbolTableRecord');
      body.pair(100, 'AcDbLayerTableRecord');
      body.pair(2, layerName);
      body.pair(70, 0);
      body.pair(62, meta.aci);
      body.pair(420, meta.trueColor);
      body.pair(6, 'CONTINUOUS');
    }
    body.pair(0, 'ENDTAB');

    // STYLE table
    body.pair(0, 'TABLE');
    body.pair(2, 'STYLE');
    body.pair(5, styleTableHandle);
    body.pair(330, '0');
    body.pair(100, 'AcDbSymbolTable');
    body.pair(70, 1);
    body.pair(0, 'STYLE');
    body.pair(5, body.allocHandle());
    body.pair(330, styleTableHandle);
    body.pair(100, 'AcDbSymbolTableRecord');
    body.pair(100, 'AcDbTextStyleTableRecord');
    body.pair(2, 'STANDARD');
    body.pair(70, 0);
    body.pair(40, 0);
    body.pair(41, 1);
    body.pair(50, 0);
    body.pair(71, 0);
    body.pair(42, 2.5);
    body.pair(3, 'txt');
    body.pair(4, '');
    body.pair(0, 'ENDTAB');

    // APPID table
    body.pair(0, 'TABLE');
    body.pair(2, 'APPID');
    body.pair(5, appidTableHandle);
    body.pair(330, '0');
    body.pair(100, 'AcDbSymbolTable');
    body.pair(70, 1);
    body.pair(0, 'APPID');
    body.pair(5, body.allocHandle());
    body.pair(330, appidTableHandle);
    body.pair(100, 'AcDbSymbolTableRecord');
    body.pair(100, 'AcDbRegAppTableRecord');
    body.pair(2, 'ACAD');
    body.pair(70, 0);
    body.pair(0, 'ENDTAB');

    // DIMSTYLE table
    body.pair(0, 'TABLE');
    body.pair(2, 'DIMSTYLE');
    body.pair(5, dimstyleTableHandle);
    body.pair(330, '0');
    body.pair(100, 'AcDbSymbolTable');
    body.pair(70, 0);
    body.pair(0, 'ENDTAB');

    // BLOCK_RECORD table
    body.pair(0, 'TABLE');
    body.pair(2, 'BLOCK_RECORD');
    body.pair(5, blockRecordTableHandle);
    body.pair(330, '0');
    body.pair(100, 'AcDbSymbolTable');
    body.pair(70, 2);

    body.pair(0, 'BLOCK_RECORD');
    body.pair(5, modelSpaceBlockRecordHandle);
    body.pair(330, blockRecordTableHandle);
    body.pair(100, 'AcDbSymbolTableRecord');
    body.pair(100, 'AcDbBlockTableRecord');
    body.pair(2, '*Model_Space');

    body.pair(0, 'BLOCK_RECORD');
    body.pair(5, paperSpaceBlockRecordHandle);
    body.pair(330, blockRecordTableHandle);
    body.pair(100, 'AcDbSymbolTableRecord');
    body.pair(100, 'AcDbBlockTableRecord');
    body.pair(2, '*Paper_Space');
    body.pair(0, 'ENDTAB');

    body.pair(0, 'ENDSEC');

    // BLOCKS section
    body.pair(0, 'SECTION');
    body.pair(2, 'BLOCKS');

    body.pair(0, 'BLOCK');
    body.pair(5, body.allocHandle());
    body.pair(330, modelSpaceBlockRecordHandle);
    body.pair(100, 'AcDbEntity');
    body.pair(8, '0');
    body.pair(100, 'AcDbBlockBegin');
    body.pair(2, '*Model_Space');
    body.pair(70, 0);
    body.pair(10, 0);
    body.pair(20, 0);
    body.pair(30, 0);
    body.pair(3, '*Model_Space');
    body.pair(0, 'ENDBLK');
    body.pair(5, body.allocHandle());
    body.pair(330, modelSpaceBlockRecordHandle);
    body.pair(100, 'AcDbEntity');
    body.pair(8, '0');
    body.pair(100, 'AcDbBlockEnd');

    body.pair(0, 'BLOCK');
    body.pair(5, body.allocHandle());
    body.pair(330, paperSpaceBlockRecordHandle);
    body.pair(100, 'AcDbEntity');
    body.pair(8, '0');
    body.pair(100, 'AcDbBlockBegin');
    body.pair(2, '*Paper_Space');
    body.pair(70, 0);
    body.pair(10, 0);
    body.pair(20, 0);
    body.pair(30, 0);
    body.pair(3, '*Paper_Space');
    body.pair(0, 'ENDBLK');
    body.pair(5, body.allocHandle());
    body.pair(330, paperSpaceBlockRecordHandle);
    body.pair(100, 'AcDbEntity');
    body.pair(8, '0');
    body.pair(100, 'AcDbBlockEnd');

    body.pair(0, 'ENDSEC');

    // ENTITIES section
    body.pair(0, 'SECTION');
    body.pair(2, 'ENTITIES');

    let contourCount = 0;
    let closedContourCount = 0;
    let totalPathLengthMm = 0;

    for (const entry of resolvedLayers) {
      const normalized = entry.layer.contours.map((c) => normalizeContourWinding(c, chordTolMm));
      const ordered = orderInnerBeforeOuter ? sortContoursInnerBeforeOuter(normalized) : normalized;
      for (const contour of ordered) {
        const ok = emitContourToDxf(
          body,
          contour,
          entry.layerName,
          version,
          effectiveSplineMode,
          preferLwPolyline,
          chordTolMm,
          modelSpaceBlockRecordHandle,
          unitScale,
          diagnostics,
        );
        if (ok) {
          contourCount += 1;
          if (contour.closed) closedContourCount += 1;
          totalPathLengthMm += computeContourLength(contour, chordTolMm);
        }
      }
    }

    for (const ann of annotations) {
      const spec = DXF_LAYER_SPECS[ann.operation];
      emitTextEntity(
        body,
        ann.text,
        ann.position,
        ann.heightMm,
        ann.rotationRad ?? 0,
        spec.layerName,
        version,
        modelSpaceBlockRecordHandle,
        unitScale,
      );
    }

    body.pair(0, 'ENDSEC');

    // OBJECTS section
    body.pair(0, 'SECTION');
    body.pair(2, 'OBJECTS');
    body.pair(0, 'DICTIONARY');
    body.pair(5, rootDictHandle);
    body.pair(330, '0');
    body.pair(100, 'AcDbDictionary');
    body.pair(281, 1);
    body.pair(3, 'ACAD_GROUP');
    body.pair(350, acadGroupDictHandle);

    body.pair(0, 'DICTIONARY');
    body.pair(5, acadGroupDictHandle);
    body.pair(330, rootDictHandle);
    body.pair(100, 'AcDbDictionary');
    body.pair(281, 1);
    body.pair(0, 'ENDSEC');
    body.pair(0, 'EOF');

    // Build HEADER with exact $HANDSEED
    const header = new DxfWriter(digits);
    if (compensation !== undefined) {
      header.pair(
        999,
        `SJCAD_COMPENSATION ${compensation.materialId} scale=${compensation.scale[0].toFixed(6)},${compensation.scale[1].toFixed(6)} provenance=${compensation.provenance}${compensation.doubleCompensationBlocked ? ' blocked=true' : ''}`,
      );
    }
    header.pair(0, 'SECTION');
    header.pair(2, 'HEADER');
    header.pair(9, '$ACADVER');
    header.pair(1, 'AC1015');
    header.pair(9, '$HANDSEED');
    header.pair(5, body.peekNextHandle());
    header.pair(9, '$INSUNITS');
    header.pair(70, outputUnits === 'in' ? 1 : 4);
    header.pair(9, '$MEASUREMENT');
    header.pair(70, outputUnits === 'in' ? 0 : 1);
    header.pair(9, '$LUNITS');
    header.pair(70, 2);
    header.pair(9, '$EXTMIN');
    header.pair(10, bounds.min[0] * unitScale);
    header.pair(20, bounds.min[1] * unitScale);
    header.pair(30, 0);
    header.pair(9, '$EXTMAX');
    header.pair(10, bounds.max[0] * unitScale);
    header.pair(20, bounds.max[1] * unitScale);
    header.pair(30, 0);
    header.pair(0, 'ENDSEC');

    return {
      content: `${header.toString()}${body.toString()}`,
      mimeType: 'application/dxf',
      diagnostics,
      stats: {
        contourCount,
        closedContourCount,
        totalPathLengthMm,
        boundingBoxMm: bounds,
      },
      ...(compensation !== undefined ? { compensation } : {}),
    };
  }

  // AC1009 (AutoCAD R12 Compatibility Mode): strictly zero handles (5), zero owners (330), zero subclasses (100)
  const r12 = new DxfWriter(digits);
  if (compensation !== undefined) {
    r12.pair(
      999,
      `SJCAD_COMPENSATION ${compensation.materialId} scale=${compensation.scale[0].toFixed(6)},${compensation.scale[1].toFixed(6)} provenance=${compensation.provenance}${compensation.doubleCompensationBlocked ? ' blocked=true' : ''}`,
    );
  }
  r12.pair(0, 'SECTION');
  r12.pair(2, 'HEADER');
  r12.pair(9, '$ACADVER');
  r12.pair(1, 'AC1009');
  r12.pair(9, '$MEASUREMENT');
  r12.pair(70, outputUnits === 'in' ? 0 : 1);
  r12.pair(9, '$LUNITS');
  r12.pair(70, 2);
  r12.pair(9, '$EXTMIN');
  r12.pair(10, bounds.min[0] * unitScale);
  r12.pair(20, bounds.min[1] * unitScale);
  r12.pair(30, 0);
  r12.pair(9, '$EXTMAX');
  r12.pair(10, bounds.max[0] * unitScale);
  r12.pair(20, bounds.max[1] * unitScale);
  r12.pair(30, 0);
  r12.pair(0, 'ENDSEC');

  r12.pair(0, 'SECTION');
  r12.pair(2, 'TABLES');

  r12.pair(0, 'TABLE');
  r12.pair(2, 'LTYPE');
  r12.pair(70, 1);
  r12.pair(0, 'LTYPE');
  r12.pair(2, 'CONTINUOUS');
  r12.pair(70, 0);
  r12.pair(3, 'Solid line');
  r12.pair(72, 65);
  r12.pair(73, 0);
  r12.pair(40, 0);
  r12.pair(0, 'ENDTAB');

  r12.pair(0, 'TABLE');
  r12.pair(2, 'LAYER');
  r12.pair(70, layerTableMap.size);
  for (const [layerName, meta] of layerTableMap.entries()) {
    r12.pair(0, 'LAYER');
    r12.pair(2, layerName);
    r12.pair(70, 0);
    r12.pair(62, meta.aci);
    r12.pair(6, 'CONTINUOUS');
  }
  r12.pair(0, 'ENDTAB');
  r12.pair(0, 'ENDSEC');

  r12.pair(0, 'SECTION');
  r12.pair(2, 'ENTITIES');

  let contourCount = 0;
  let closedContourCount = 0;
  let totalPathLengthMm = 0;

  for (const entry of resolvedLayers) {
    const normalized = entry.layer.contours.map((c) => normalizeContourWinding(c, chordTolMm));
    const ordered = orderInnerBeforeOuter ? sortContoursInnerBeforeOuter(normalized) : normalized;
    for (const contour of ordered) {
      const ok = emitContourToDxf(
        r12,
        contour,
        entry.layerName,
        'AC1009',
        effectiveSplineMode,
        false,
        chordTolMm,
        '',
        unitScale,
        diagnostics,
      );
      if (ok) {
        contourCount += 1;
        if (contour.closed) closedContourCount += 1;
        totalPathLengthMm += computeContourLength(contour, chordTolMm);
      }
    }
  }

  for (const ann of annotations) {
    const spec = DXF_LAYER_SPECS[ann.operation];
    emitTextEntity(
      r12,
      ann.text,
      ann.position,
      ann.heightMm,
      ann.rotationRad ?? 0,
      spec.layerName,
      'AC1009',
      '',
      unitScale,
    );
  }

  r12.pair(0, 'ENDSEC');
  r12.pair(0, 'EOF');

  return {
    content: r12.toString(),
    mimeType: 'application/dxf',
    diagnostics,
    stats: {
      contourCount,
      closedContourCount,
      totalPathLengthMm,
      boundingBoxMm: bounds,
    },
    ...(compensation !== undefined ? { compensation } : {}),
  };
}

// ---------------------------------------------------------------------------
// Headless Structural DXF Auditor (X-06 Verification)
// ---------------------------------------------------------------------------

export interface DxfAuditReport {
  readonly ok: boolean;
  readonly version: string | null;
  readonly insunits: number | null;
  readonly measurement: number | null;
  readonly sections: readonly string[];
  readonly entityCounts: Readonly<Record<string, number>>;
  readonly uniqueHandleCount: number;
  readonly errors: readonly string[];
}

/**
 * Audit an ASCII DXF string for structural, version, handle, subclass, layer, and numeric validity.
 */
export function auditDxf(content: string): DxfAuditReport {
  const errors: string[] = [];
  const rawLines = content.replace(/\r\n/g, '\n').split('\n');
  while (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') {
    rawLines.pop();
  }
  if (rawLines.length % 2 !== 0) {
    errors.push(`Odd number of DXF lines (${String(rawLines.length)}); group/value pairs misaligned.`);
  }

  const pairs: { readonly code: number; readonly value: string; readonly line: number }[] = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const codeStr = rawLines[i]!.trim();
    const code = Number.parseInt(codeStr, 10);
    if (!Number.isInteger(code) || String(code) !== codeStr) {
      errors.push(`Invalid DXF group code "${codeStr}" at line ${String(i + 1)}.`);
      continue;
    }
    pairs.push({ code, value: rawLines[i + 1]!.trim(), line: i + 1 });
  }

  if (pairs.length === 0 || pairs[pairs.length - 1]!.code !== 0 || pairs[pairs.length - 1]!.value !== 'EOF') {
    errors.push('DXF does not terminate with 0 / EOF.');
  }

  let version: string | null = null;
  let insunits: number | null = null;
  let measurement: number | null = null;
  let handseed: number | null = null;

  const sections: string[] = [];
  const declaredLayers = new Set<string>();
  const entityCounts: Record<string, number> = {};
  const handles = new Set<string>();

  let currentSection: string | null = null;
  let currentHeaderVar: string | null = null;
  let inLayerTable = false;
  let inEntity = false;
  let currentEntityType: string | null = null;
  let currentEntityHasHandle = false;
  let currentEntityHasAcDbEntity = false;
  let openPolylineCount = 0;
  let lwDeclaredVerts = -1;
  let lwActualVerts = 0;

  const flushEntity = (): void => {
    if (!inEntity || currentEntityType === null) return;
    if (version === 'AC1015') {
      if (!currentEntityHasHandle) {
        errors.push(`AC1015 entity ${currentEntityType} missing group 5 handle.`);
      }
      if (!currentEntityHasAcDbEntity) {
        errors.push(`AC1015 entity ${currentEntityType} missing 100 / AcDbEntity subclass marker.`);
      }
    }
    if (currentEntityType === 'LWPOLYLINE' && lwDeclaredVerts >= 0 && lwDeclaredVerts !== lwActualVerts) {
      errors.push(
        `LWPOLYLINE vertex count mismatch: group 90 declared ${String(lwDeclaredVerts)}, found ${String(lwActualVerts)}.`,
      );
    }
    inEntity = false;
    currentEntityType = null;
    currentEntityHasHandle = false;
    currentEntityHasAcDbEntity = false;
    lwDeclaredVerts = -1;
    lwActualVerts = 0;
  };

  for (let i = 0; i < pairs.length; i += 1) {
    const p = pairs[i]!;

    // Numeric coordinate sanity
    if (
      (p.code >= 10 && p.code <= 39) ||
      (p.code >= 40 && p.code <= 59)
    ) {
      const num = Number(p.value);
      if (!Number.isFinite(num)) {
        errors.push(`Non-finite numeric value "${p.value}" for group ${String(p.code)} at line ${String(p.line)}.`);
      }
    }

    if (p.code === 0 && p.value === 'SECTION') {
      const next = pairs[i + 1];
      if (next !== undefined && next.code === 2) {
        currentSection = next.value;
        sections.push(currentSection);
        i += 1;
      } else {
        errors.push(`SECTION missing name (group 2) at line ${String(p.line)}.`);
      }
      continue;
    }

    if (p.code === 0 && p.value === 'ENDSEC') {
      flushEntity();
      currentSection = null;
      currentHeaderVar = null;
      inLayerTable = false;
      continue;
    }

    if (currentSection === 'HEADER') {
      if (p.code === 9) {
        currentHeaderVar = p.value;
      } else if (currentHeaderVar === '$ACADVER' && p.code === 1) {
        version = p.value;
      } else if (currentHeaderVar === '$INSUNITS' && p.code === 70) {
        insunits = Number.parseInt(p.value, 10);
      } else if (currentHeaderVar === '$MEASUREMENT' && p.code === 70) {
        measurement = Number.parseInt(p.value, 10);
      } else if (currentHeaderVar === '$HANDSEED' && p.code === 5) {
        handseed = Number.parseInt(p.value, 16);
      }
      continue;
    }

    // Track handles globally outside HEADER
    if (p.code === 5) {
      if (version === 'AC1009') {
        errors.push(`AC1009 (R12) must not emit group 5 handle at line ${String(p.line)}.`);
      } else {
        if (!/^[0-9A-Fa-f]+$/.test(p.value)) {
          errors.push(`Invalid hex handle "${p.value}" at line ${String(p.line)}.`);
        } else if (handles.has(p.value.toUpperCase())) {
          errors.push(`Duplicate DXF handle "${p.value}" at line ${String(p.line)}.`);
        } else {
          handles.add(p.value.toUpperCase());
        }
      }
    }

    if (p.code === 100 && version === 'AC1009') {
      errors.push(`AC1009 (R12) must not emit group 100 subclass marker ("${p.value}") at line ${String(p.line)}.`);
    }

    if (currentSection === 'TABLES') {
      if (p.code === 0 && p.value === 'TABLE') {
        const next = pairs[i + 1];
        inLayerTable = next !== undefined && next.code === 2 && next.value === 'LAYER';
      } else if (p.code === 0 && p.value === 'ENDTAB') {
        inLayerTable = false;
      } else if (inLayerTable && p.code === 2 && p.value !== 'LAYER') {
        declaredLayers.add(p.value);
      }
      continue;
    }

    if (currentSection === 'ENTITIES') {
      if (p.code === 0) {
        flushEntity();
        inEntity = true;
        currentEntityType = p.value;
        entityCounts[p.value] = (entityCounts[p.value] ?? 0) + 1;
        if (version === 'AC1009' && (p.value === 'LWPOLYLINE' || p.value === 'SPLINE')) {
          errors.push(`AC1009 (R12) forbids ${p.value} entity at line ${String(p.line)}.`);
        }
        if (p.value === 'POLYLINE') openPolylineCount += 1;
        if (p.value === 'SEQEND') openPolylineCount -= 1;
      } else if (inEntity) {
        if (p.code === 5) currentEntityHasHandle = true;
        if (p.code === 100 && p.value === 'AcDbEntity') currentEntityHasAcDbEntity = true;
        if (p.code === 8 && declaredLayers.size > 0 && !declaredLayers.has(p.value)) {
          errors.push(`Entity ${String(currentEntityType)} references undeclared layer "${p.value}".`);
        }
        if (currentEntityType === 'LWPOLYLINE') {
          if (p.code === 90) lwDeclaredVerts = Number.parseInt(p.value, 10);
          if (p.code === 10) lwActualVerts += 1;
        }
      }
    }
  }

  if (openPolylineCount !== 0) {
    errors.push(`Unbalanced POLYLINE/SEQEND pairs (delta = ${String(openPolylineCount)}).`);
  }

  if (version !== 'AC1009' && version !== 'AC1015') {
    errors.push(`Unexpected or missing $ACADVER: "${String(version)}".`);
  }

  const requiredSections =
    version === 'AC1015'
      ? ['HEADER', 'CLASSES', 'TABLES', 'BLOCKS', 'ENTITIES', 'OBJECTS']
      : ['HEADER', 'TABLES', 'ENTITIES'];
  for (const req of requiredSections) {
    if (!sections.includes(req)) {
      errors.push(`Missing required DXF section: ${req}.`);
    }
  }

  if (version === 'AC1015') {
    if (insunits === null) {
      errors.push('AC1015 DXF missing required $INSUNITS header.');
    }
    if (measurement === null) {
      errors.push('AC1015 DXF missing required $MEASUREMENT header.');
    }
    if (handseed !== null) {
      let maxHandle = 0;
      for (const h of handles) {
        const val = Number.parseInt(h, 16);
        if (val > maxHandle) maxHandle = val;
      }
      if (handseed <= maxHandle) {
        errors.push(`$HANDSEED (${handseed.toString(16)}) must exceed max handle (${maxHandle.toString(16)}).`);
      }
    }
  } else if (version === 'AC1009') {
    if (measurement === null) {
      errors.push('AC1009 DXF missing $MEASUREMENT header.');
    }
  }

  return {
    ok: errors.length === 0,
    version,
    insunits,
    measurement,
    sections,
    entityCounts,
    uniqueHandleCount: handles.size,
    errors,
  };
}
