import type { Vec2 } from '@sjcad/kernel';
import { exportToDxf } from './dxf-exporter.js';
import {
  discretizeCurve,
  dist2D,
  formatFixedNumber,
  getCurveApproxToleranceMm,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
  type Layer2D,
  type TextAnnotation2D,
} from './export-2d-ir.js';
import type { ProjectionAngleConvention } from './hlr-projection.js';
import {
  writeVectorPdf14,
  type PdfPathPrimitive,
  type PdfPolygonFillPrimitive,
  type PdfRgbColor,
  type PdfStrokeStyle,
  type PdfTextPrimitive,
} from './pdf-writer.js';
import type { Bounds2D, Polygon2D } from './polygon-kernel.js';
import { exportToSvg } from './svg-exporter.js';
import {
  ISO_5455_SCALES,
  formatDrawingDimensionValue,
  formatDrawingScaleLabel,
  normalizeTitleBlock,
  resolveDrawingSheetDimensions,
  validateTechnicalDrawingOptions,
  type DrawingBomRow,
  type DrawingDimensionSide,
  type DrawingDimensionSpec,
  type DrawingDisplayUnit,
  type DrawingRevisionRow,
  type DrawingSheetDimensionsMm,
  type NormalizedTitleBlock,
  type TechnicalDrawingArtifact,
  type TechnicalDrawingOptions,
} from './technical-drawing-schema.js';

const TWO_PI = 2 * Math.PI;
const DEFAULT_HATCH_SPACING_MM = 3.0;
const DEFAULT_HATCH_ANGLE_DEG = 45;
const DEFAULT_DIM_BASE_OFFSET_MM = 8.0;
const DEFAULT_DIM_LANE_PITCH_MM = 7.0;
const DEFAULT_DIM_LABEL_PAD_MM = 2.0;
const DEFAULT_DIM_FONT_MM = 2.6;
const ARROW_LENGTH_MM = 2.5;
const ARROW_HALF_WIDTH_MM = 0.65;

const COLOR_BLACK: PdfRgbColor = Object.freeze({ r: 0, g: 0, b: 0 });
const COLOR_DARK_GRAY: PdfRgbColor = Object.freeze({ r: 0.25, g: 0.25, b: 0.25 });
const COLOR_HIDDEN: PdfRgbColor = Object.freeze({ r: 0.35, g: 0.35, b: 0.45 });
const COLOR_CENTERLINE: PdfRgbColor = Object.freeze({ r: 0.65, g: 0.12, b: 0.12 });
const COLOR_HATCH: PdfRgbColor = Object.freeze({ r: 0.3, g: 0.3, b: 0.3 });
const COLOR_DIM: PdfRgbColor = Object.freeze({ r: 0.08, g: 0.25, b: 0.55 });
const COLOR_BORDER: PdfRgbColor = Object.freeze({ r: 0.05, g: 0.05, b: 0.05 });

export interface DrawingViewInput {
  readonly id: string;
  readonly label: string;
  readonly kind: 'orthographic' | 'iso' | 'section' | 'detail';
  readonly rawBoundsModelMm: Bounds2D;
  readonly visibleCurves: readonly Curve2D[];
  readonly smoothCurves?: readonly Curve2D[] | undefined;
  readonly hiddenCurves?: readonly Curve2D[] | undefined;
  readonly centerlines?: readonly Curve2D[] | undefined;
  readonly sectionCutLoopsModelMm?: readonly Polygon2D[] | undefined;
  readonly hatchSpacingMm?: number | undefined;
  readonly hatchAngleDeg?: number | undefined;
  readonly scaleMultiplier?: number | undefined;
  readonly parentViewId?: string | undefined;
  readonly detailCalloutModel?: { readonly center: Vec2; readonly radius: number } | undefined;
  readonly sectionCalloutModel?:
    | { readonly start: Vec2; readonly end: Vec2; readonly label: string }
    | undefined;
}

export interface ComposeTechnicalDrawingInput {
  readonly options: TechnicalDrawingOptions;
  readonly views: readonly DrawingViewInput[];
  readonly dimensions: readonly DrawingDimensionSpec[];
}

export interface DimensionPlacementInput {
  readonly id: string;
  readonly viewId: string;
  readonly side: DrawingDimensionSide;
  readonly spanStartMm: number;
  readonly spanEndMm: number;
  readonly label: string;
}

export interface PackedDimensionLane {
  readonly id: string;
  readonly viewId: string;
  readonly side: DrawingDimensionSide;
  readonly laneIndex: number;
  readonly offsetMm: number;
  readonly occupiedStartMm: number;
  readonly occupiedEndMm: number;
}

/**
 * Resolve the largest ISO 5455 standard engineering drawing scale fitting raw layout extents
 * into usable sheet dimensions with perimeter margin factor `fillFactor` (EQ-INT-010).
 */
export function resolveAutoDrawingScale(
  usableWidthMm: number,
  usableHeightMm: number,
  rawWidthMm: number,
  rawHeightMm: number,
  fillFactor = 0.88,
): number {
  if (
    !Number.isFinite(usableWidthMm) ||
    usableWidthMm <= 0 ||
    !Number.isFinite(usableHeightMm) ||
    usableHeightMm <= 0 ||
    !Number.isFinite(rawWidthMm) ||
    rawWidthMm <= 0 ||
    !Number.isFinite(rawHeightMm) ||
    rawHeightMm <= 0 ||
    !Number.isFinite(fillFactor) ||
    fillFactor <= 0 ||
    fillFactor > 1
  ) {
    throw new RangeError('resolveAutoDrawingScale requires positive finite extents and fillFactor in (0, 1].');
  }
  const limit = fillFactor * Math.min(usableWidthMm / rawWidthMm, usableHeightMm / rawHeightMm);
  for (const s of ISO_5455_SCALES) {
    if (s <= limit + 1e-12) {
      return s;
    }
  }
  return ISO_5455_SCALES[ISO_5455_SCALES.length - 1]!;
}

/**
 * Generate exact ISO 128-50 45-degree scanline hatch segments strictly inside closed outer + inner hole
 * polygon loops using even-odd parity (EQ-INT-010; zero hatch bleed outside cut material).
 */
export function generateSectionHatchLines(
  loops: readonly Polygon2D[],
  spacingMm = DEFAULT_HATCH_SPACING_MM,
  angleDeg = DEFAULT_HATCH_ANGLE_DEG,
): readonly (readonly [Vec2, Vec2])[] {
  if (!Number.isFinite(spacingMm) || spacingMm <= 0) {
    throw new RangeError(`Hatch spacingMm must be positive finite, received ${String(spacingMm)}`);
  }
  if (!Number.isFinite(angleDeg)) {
    throw new RangeError(`Hatch angleDeg must be finite, received ${String(angleDeg)}`);
  }

  const validLoops = loops.filter((loop) => loop.length >= 3);
  if (validLoops.length === 0) return [];

  const angleRad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const rotatedLoops: Vec2[][] = [];
  let yMin = Number.POSITIVE_INFINITY;
  let yMax = Number.NEGATIVE_INFINITY;

  for (const loop of validLoops) {
    const rot: Vec2[] = [];
    for (const p of loop) {
      const rx = cosA * p[0] + sinA * p[1];
      const ry = -sinA * p[0] + cosA * p[1];
      rot.push([rx, ry]);
      if (ry < yMin) yMin = ry;
      if (ry > yMax) yMax = ry;
    }
    rotatedLoops.push(rot);
  }

  const segments: (readonly [Vec2, Vec2])[] = [];
  const lineCount = Math.ceil((yMax - yMin) / spacingMm);

  for (let k = 0; k < lineCount; k += 1) {
    const y = yMin + (k + 0.5) * spacingMm;
    if (y >= yMax) break;

    const crossings: number[] = [];
    for (const loop of rotatedLoops) {
      const n = loop.length;
      for (let i = 0; i < n; i += 1) {
        const a = loop[i]!;
        const b = loop[(i + 1) % n]!;
        const y0 = a[1];
        const y1 = b[1];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          crossings.push(a[0] + ((y - y0) * (b[0] - a[0])) / (y1 - y0));
        }
      }
    }

    crossings.sort((a, b) => a - b);
    for (let j = 0; j + 1 < crossings.length; j += 2) {
      const x0 = crossings[j]!;
      const x1 = crossings[j + 1]!;
      if (x1 - x0 <= 1e-6) continue;
      segments.push([
        [cosA * x0 - sinA * y, sinA * x0 + cosA * y],
        [cosA * x1 - sinA * y, sinA * x1 + cosA * y],
      ]);
    }
  }

  return segments;
}

function clipLineSegmentToCircle(
  a: Vec2,
  b: Vec2,
  center: Vec2,
  radius: number,
): readonly [Vec2, Vec2] | null {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const aa = dx * dx + dy * dy;
  if (aa <= 1e-18) return null;

  const fx = a[0] - center[0];
  const fy = a[1] - center[1];
  const bb = 2 * (fx * dx + fy * dy);
  const cc = fx * fx + fy * fy - radius * radius;
  const disc = bb * bb - 4 * aa * cc;
  if (disc <= 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const t0 = Math.max(0, (-bb - sqrtDisc) / (2 * aa));
  const t1 = Math.min(1, (-bb + sqrtDisc) / (2 * aa));
  if (t1 - t0 <= 1e-12) return null;

  return [
    [a[0] + t0 * dx, a[1] + t0 * dy],
    [a[0] + t1 * dx, a[1] + t1 * dy],
  ];
}

function clipArcAnglesToCircle(
  arcCenter: Vec2,
  arcRadius: number,
  startAngle: number,
  sweepAngle: number,
  clipCenter: Vec2,
  clipRadius: number,
): readonly (readonly [number, number])[] {
  const absSweep = Math.abs(sweepAngle);
  if (arcRadius <= 1e-12 || absSweep <= 1e-12) return [];

  const ccwStart = sweepAngle >= 0 ? startAngle : startAngle + sweepAngle;
  const ccwEnd = ccwStart + absSweep;
  const dist = dist2D(arcCenter, clipCenter);

  if (dist >= arcRadius + clipRadius - 1e-12 || arcRadius >= dist + clipRadius - 1e-12) {
    return [];
  }
  if (dist + arcRadius <= clipRadius + 1e-12) {
    return [[ccwStart, absSweep]];
  }

  const a = (arcRadius * arcRadius - clipRadius * clipRadius + dist * dist) / (2 * dist);
  const halfSpan = Math.acos(Math.max(-1, Math.min(1, a / arcRadius)));
  const baseAngle = Math.atan2(clipCenter[1] - arcCenter[1], clipCenter[0] - arcCenter[0]);
  const intLo = baseAngle - halfSpan;
  const intHi = baseAngle + halfSpan;

  const out: (readonly [number, number])[] = [];
  for (let k = -2; k <= 2; k += 1) {
    const shift = k * TWO_PI;
    const lo = Math.max(ccwStart, intLo + shift);
    const hi = Math.min(ccwEnd, intHi + shift);
    if (hi - lo > 1e-12) {
      out.push([lo, hi - lo]);
    }
  }
  return out;
}

/**
 * Analytically clip 2D curves against a circular detail boundary (<= 1e-12 mm for lines/arcs/circles)
 * and map clipped geometry by `p' = detailCenterSheetMm + detailScale * (p - centerModelMm)` (EQ-INT-010).
 */
export function clipCurvesToDetailCircle(
  curves: readonly Curve2D[],
  centerModelMm: Vec2,
  radiusModelMm: number,
  detailCenterSheetMm: Vec2,
  detailScale: number,
  chordTolMm = 1e-3,
): readonly Curve2D[] {
  if (
    !Number.isFinite(centerModelMm[0]) ||
    !Number.isFinite(centerModelMm[1]) ||
    !Number.isFinite(detailCenterSheetMm[0]) ||
    !Number.isFinite(detailCenterSheetMm[1]) ||
    !Number.isFinite(radiusModelMm) ||
    radiusModelMm <= 0 ||
    !Number.isFinite(detailScale) ||
    detailScale <= 0 ||
    !Number.isFinite(chordTolMm) ||
    chordTolMm <= 0
  ) {
    throw new RangeError(
      'clipCurvesToDetailCircle requires finite centers and positive finite radius/scale/tolerance.',
    );
  }

  const mapPt = (p: Vec2): Vec2 => [
    detailCenterSheetMm[0] + detailScale * (p[0] - centerModelMm[0]),
    detailCenterSheetMm[1] + detailScale * (p[1] - centerModelMm[1]),
  ];

  const out: Curve2D[] = [];
  for (const curve of curves) {
    switch (curve.kind) {
      case 'line': {
        const clipped = clipLineSegmentToCircle(curve.start, curve.end, centerModelMm, radiusModelMm);
        if (clipped !== null) {
          out.push({ kind: 'line', start: mapPt(clipped[0]), end: mapPt(clipped[1]) });
        }
        break;
      }
      case 'circle': {
        if (dist2D(curve.center, centerModelMm) + curve.radius <= radiusModelMm + 1e-12) {
          out.push({ kind: 'circle', center: mapPt(curve.center), radius: curve.radius * detailScale });
        } else {
          for (const [sAng, swp] of clipArcAnglesToCircle(
            curve.center,
            curve.radius,
            0,
            TWO_PI,
            centerModelMm,
            radiusModelMm,
          )) {
            out.push({
              kind: 'arc',
              center: mapPt(curve.center),
              radius: curve.radius * detailScale,
              startAngle: sAng,
              sweepAngle: swp,
            });
          }
        }
        break;
      }
      case 'arc': {
        for (const [sAng, swp] of clipArcAnglesToCircle(
          curve.center,
          curve.radius,
          curve.startAngle,
          curve.sweepAngle,
          centerModelMm,
          radiusModelMm,
        )) {
          out.push({
            kind: 'arc',
            center: mapPt(curve.center),
            radius: curve.radius * detailScale,
            startAngle: sAng,
            sweepAngle: swp,
          });
        }
        break;
      }
      case 'bspline':
      case 'cubic-bezier':
      case 'polyline': {
        const pts = discretizeCurve(curve, chordTolMm);
        for (let i = 1; i < pts.length; i += 1) {
          const clipped = clipLineSegmentToCircle(pts[i - 1]!, pts[i]!, centerModelMm, radiusModelMm);
          if (clipped !== null) {
            out.push({ kind: 'line', start: mapPt(clipped[0]), end: mapPt(clipped[1]) });
          }
        }
        break;
      }
    }
  }
  return out;
}

/**
 * Pack ISO 129-1 / ASME Y14.5 dimensions into non-overlapping offset lanes per `(viewId, side)`,
 * ordered innermost-to-outermost by span length ascending (`d_k = baseOffset + k * lanePitch`) (EQ-INT-010).
 */
export function packDimensionLanes(
  dimensions: readonly DimensionPlacementInput[],
  baseOffsetMm = DEFAULT_DIM_BASE_OFFSET_MM,
  lanePitchMm = DEFAULT_DIM_LANE_PITCH_MM,
  labelPadMm = DEFAULT_DIM_LABEL_PAD_MM,
  fontHeightMm = DEFAULT_DIM_FONT_MM,
): readonly PackedDimensionLane[] {
  if (
    !Number.isFinite(baseOffsetMm) ||
    baseOffsetMm <= 0 ||
    !Number.isFinite(lanePitchMm) ||
    lanePitchMm <= 0 ||
    !Number.isFinite(labelPadMm) ||
    labelPadMm < 0 ||
    !Number.isFinite(fontHeightMm) ||
    fontHeightMm <= 0
  ) {
    throw new RangeError('packDimensionLanes requires positive finite offset/pitch/font sizes.');
  }

  const grouped = new Map<string, DimensionPlacementInput[]>();
  for (const d of dimensions) {
    const key = `${d.viewId}|${d.side}`;
    const list = grouped.get(key);
    if (list !== undefined) list.push(d);
    else grouped.set(key, [d]);
  }

  const results: PackedDimensionLane[] = [];
  for (const key of Array.from(grouped.keys()).sort((a, b) => a.localeCompare(b))) {
    const items = grouped.get(key)!.map((d) => {
      const rawLo = Math.min(d.spanStartMm, d.spanEndMm);
      const rawHi = Math.max(d.spanStartMm, d.spanEndMm);
      const mid = 0.5 * (rawLo + rawHi);
      const halfExtent = Math.max(
        0.5 * (rawHi - rawLo) + labelPadMm,
        0.5 * (d.label.length * 0.62 * fontHeightMm + 2 * labelPadMm),
      );
      return { raw: d, span: rawHi - rawLo, occLo: mid - halfExtent, occHi: mid + halfExtent };
    });

    items.sort((a, b) => {
      if (Math.abs(a.span - b.span) > 1e-6) return a.span - b.span;
      if (Math.abs(a.occLo - b.occLo) > 1e-6) return a.occLo - b.occLo;
      return a.raw.id.localeCompare(b.raw.id);
    });

    const lanes: (readonly [number, number])[][]= [];
    for (const item of items) {
      let chosenLane = lanes.findIndex(
        (occ) => !occ.some(([lo, hi]) => item.occLo < hi - 1e-6 && item.occHi > lo + 1e-6),
      );
      if (chosenLane < 0) {
        chosenLane = lanes.length;
        lanes.push([]);
      }
      lanes[chosenLane]!.push([item.occLo, item.occHi]);
      results.push({
        id: item.raw.id,
        viewId: item.raw.viewId,
        side: item.raw.side,
        laneIndex: chosenLane,
        offsetMm: baseOffsetMm + chosenLane * lanePitchMm,
        occupiedStartMm: item.occLo,
        occupiedEndMm: item.occHi,
      });
    }
  }

  return results;
}

function scaleAndShiftCurve(curve: Curve2D, scale: number, origin: Vec2): Curve2D {
  const xf = (p: Vec2): Vec2 => [origin[0] + scale * p[0], origin[1] + scale * p[1]];
  switch (curve.kind) {
    case 'line':
      return { kind: 'line', start: xf(curve.start), end: xf(curve.end) };
    case 'arc':
      return {
        kind: 'arc',
        center: xf(curve.center),
        radius: curve.radius * scale,
        startAngle: curve.startAngle,
        sweepAngle: curve.sweepAngle,
      };
    case 'circle':
      return { kind: 'circle', center: xf(curve.center), radius: curve.radius * scale };
    case 'cubic-bezier':
      return { kind: 'cubic-bezier', p0: xf(curve.p0), p1: xf(curve.p1), p2: xf(curve.p2), p3: xf(curve.p3) };
    case 'bspline':
      return {
        kind: 'bspline',
        degree: curve.degree,
        poles: curve.poles.map(xf),
        ...(curve.weights !== undefined ? { weights: curve.weights } : {}),
        knots: curve.knots,
        multiplicities: curve.multiplicities,
        periodic: curve.periodic,
      };
    case 'polyline':
      return { kind: 'polyline', points: curve.points.map(xf), closed: curve.closed };
  }
}

function makeArrowheadTriangle(tip: Vec2, dirUnit: Vec2): readonly Vec2[] {
  const bx = tip[0] - dirUnit[0] * ARROW_LENGTH_MM;
  const by = tip[1] - dirUnit[1] * ARROW_LENGTH_MM;
  const nx = -dirUnit[1] * ARROW_HALF_WIDTH_MM;
  const ny = dirUnit[0] * ARROW_HALF_WIDTH_MM;
  return [tip, [bx + nx, by + ny], [bx - nx, by - ny]];
}

interface PlacedViewFrame {
  readonly view: DrawingViewInput;
  readonly originSheetMm: Vec2;
  readonly viewScale: number;
  readonly sheetMin: Vec2;
  readonly sheetMax: Vec2;
}

interface SheetDrawCollector {
  readonly visibleContours: Contour2D[];
  readonly smoothContours: Contour2D[];
  readonly hiddenContours: Contour2D[];
  readonly centerlineContours: Contour2D[];
  readonly hatchContours: Contour2D[];
  readonly dimensionContours: Contour2D[];
  readonly titleBlockContours: Contour2D[];
  readonly bomContours: Contour2D[];
  readonly annotations: TextAnnotation2D[];
  readonly pdfPaths: PdfPathPrimitive[];
  readonly pdfFills: PdfPolygonFillPrimitive[];
  readonly pdfTexts: PdfTextPrimitive[];
  nextId: number;
}

function addVectorLine(
  collector: SheetDrawCollector,
  bucket: Contour2D[],
  prefix: string,
  a: Vec2,
  b: Vec2,
  style: PdfStrokeStyle,
): void {
  const curve: Curve2D = { kind: 'line', start: a, end: b };
  collector.nextId += 1;
  bucket.push({ id: `${prefix}-${String(collector.nextId)}`, role: 'open', closed: false, nestingDepth: 0, curves: [curve] });
  collector.pdfPaths.push({ curves: [curve], style });
}

function addVectorRect(
  collector: SheetDrawCollector,
  bucket: Contour2D[],
  prefix: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  style: PdfStrokeStyle,
): void {
  addVectorLine(collector, bucket, prefix, [x0, y0], [x1, y0], style);
  addVectorLine(collector, bucket, prefix, [x1, y0], [x1, y1], style);
  addVectorLine(collector, bucket, prefix, [x1, y1], [x0, y1], style);
  addVectorLine(collector, bucket, prefix, [x0, y1], [x0, y0], style);
}

function addVectorText(
  collector: SheetDrawCollector,
  text: string,
  positionMm: Vec2,
  fontSizeMm: number,
  options?: {
    readonly bold?: boolean | undefined;
    readonly align?: 'left' | 'center' | 'right' | undefined;
    readonly rotationRad?: number | undefined;
    readonly color?: PdfRgbColor | undefined;
  },
): void {
  collector.annotations.push({
    text,
    position: positionMm,
    heightMm: fontSizeMm,
    ...(options?.rotationRad !== undefined ? { rotationRad: options.rotationRad } : {}),
    operation: 'construction',
  });
  collector.pdfTexts.push({
    text,
    positionMm,
    fontSizeMm,
    ...(options?.bold !== undefined ? { bold: options.bold } : {}),
    ...(options?.align !== undefined ? { align: options.align } : {}),
    ...(options?.rotationRad !== undefined ? { rotationRad: options.rotationRad } : {}),
    ...(options?.color !== undefined ? { color: options.color } : {}),
  });
}

function emitGridTable(
  collector: SheetDrawCollector,
  bucket: Contour2D[],
  prefix: string,
  x0: number,
  y0: number,
  width: number,
  rowH: number,
  colFractions: readonly number[],
  headers: readonly string[],
  rows: readonly (readonly string[])[],
  borderStyle: PdfStrokeStyle,
  thinStyle: PdfStrokeStyle,
  fontSizeMm: number,
): void {
  const totalRows = rows.length + 1;
  const y1 = y0 + totalRows * rowH;
  addVectorRect(collector, bucket, `${prefix}-box`, x0, y0, x0 + width, y1, thinStyle);

  const cols = colFractions.map((f) => x0 + f * width);
  for (let c = 1; c < cols.length - 1; c += 1) {
    addVectorLine(collector, bucket, `${prefix}-col`, [cols[c]!, y0], [cols[c]!, y1], thinStyle);
  }

  const hdrY = y1 - rowH;
  addVectorLine(collector, bucket, `${prefix}-hdr`, [x0, hdrY], [x0 + width, hdrY], borderStyle);
  for (let c = 0; c < headers.length; c += 1) {
    addVectorText(collector, headers[c]!, [cols[c]! + 1.0, hdrY + 1.5], fontSizeMm, { bold: true });
  }

  for (let r = 0; r < rows.length; r += 1) {
    const ry = hdrY - (r + 1) * rowH;
    if (r < rows.length - 1) {
      addVectorLine(collector, bucket, `${prefix}-row`, [x0, ry], [x0 + width, ry], thinStyle);
    }
    const cells = rows[r]!;
    const isTotal = cells.includes('TOTAL');
    for (let c = 0; c < cells.length; c += 1) {
      const val = cells[c]!;
      if (val.length > 0) {
        addVectorText(collector, val, [cols[c]! + 1.0, ry + 1.5], fontSizeMm, { bold: isTotal });
      }
    }
  }
}

function emitIso128ProjectionSymbol(
  collector: SheetDrawCollector,
  convention: ProjectionAngleConvention,
  cx: number,
  cy: number,
): void {
  const style: PdfStrokeStyle = { widthMm: 0.22, color: COLOR_BORDER };
  const clStyle: PdfStrokeStyle = {
    widthMm: 0.13,
    color: COLOR_CENTERLINE,
    dashPatternMm: [2.5, 0.8, 0.5, 0.8],
  };
  const rSmall = 1.6;
  const rLarge = 3.0;
  const isThird = convention === 'third-angle';
  const circleCx = isThird ? cx + 5.0 : cx - 5.0;
  const coneLeftX = isThird ? cx - 7.5 : cx + 1.0;
  const coneRightX = coneLeftX + 6.5;
  const leftH = isThird ? rSmall : rLarge;
  const rightH = isThird ? rLarge : rSmall;

  addVectorLine(collector, collector.titleBlockContours, 'iso128', [coneLeftX, cy - leftH], [coneRightX, cy - rightH], style);
  addVectorLine(collector, collector.titleBlockContours, 'iso128', [coneRightX, cy - rightH], [coneRightX, cy + rightH], style);
  addVectorLine(collector, collector.titleBlockContours, 'iso128', [coneRightX, cy + rightH], [coneLeftX, cy + leftH], style);
  addVectorLine(collector, collector.titleBlockContours, 'iso128', [coneLeftX, cy + leftH], [coneLeftX, cy - leftH], style);

  for (const r of [rSmall, rLarge]) {
    const circ: Curve2D = { kind: 'circle', center: [circleCx, cy], radius: r };
    collector.nextId += 1;
    collector.titleBlockContours.push({
      id: `iso128-c-${String(collector.nextId)}`,
      role: 'open',
      closed: true,
      nestingDepth: 0,
      curves: [circ],
    });
    collector.pdfPaths.push({ curves: [circ], style });
  }
  addVectorLine(collector, collector.titleBlockContours, 'iso128-cl', [cx - 9.0, cy], [cx + 9.0, cy], clStyle);
  addVectorLine(collector, collector.titleBlockContours, 'iso128-cl', [circleCx, cy - 4.2], [circleCx, cy + 4.2], clStyle);
}

function emitBorderAndTitleBlock(
  collector: SheetDrawCollector,
  sheet: DrawingSheetDimensionsMm,
  tb: NormalizedTitleBlock,
  scaleLabel: string,
  unit: DrawingDisplayUnit,
  profile: string,
  convention: ProjectionAngleConvention,
  revisions: readonly DrawingRevisionRow[],
  bomRows: readonly DrawingBomRow[],
): void {
  const m = sheet.marginMm;
  const w = sheet.widthMm;
  const h = sheet.heightMm;
  const outerStyle: PdfStrokeStyle = { widthMm: 0.15, color: COLOR_DARK_GRAY };
  const borderStyle: PdfStrokeStyle = { widthMm: 0.35, color: COLOR_BORDER };
  const thinStyle: PdfStrokeStyle = { widthMm: 0.18, color: COLOR_BORDER };

  // Outer exact sheet boundary [0,0]..[W,H] anchors exact 1:1 SVG viewBox & PDF vector bounds
  addVectorRect(collector, collector.titleBlockContours, 'sheet-frame', 0, 0, w, h, outerStyle);
  addVectorRect(collector, collector.titleBlockContours, 'border', m, m, w - m, h - m, borderStyle);

  const tbWidth = Math.min(136, (w - 2 * m) * 0.48);
  const tbHeight = 36;
  const tbX0 = w - m - tbWidth;
  const tbX1 = w - m;
  const tbY0 = m;
  const tbY1 = m + tbHeight;

  addVectorRect(collector, collector.titleBlockContours, 'tb-box', tbX0, tbY0, tbX1, tbY1, borderStyle);
  const row1Y = tbY0 + 12;
  const row2Y = tbY0 + 24;
  const colSplit1 = tbX0 + tbWidth * 0.56;
  const colSplit2 = tbX0 + tbWidth * 0.78;
  addVectorLine(collector, collector.titleBlockContours, 'tb-div', [tbX0, row1Y], [tbX1, row1Y], thinStyle);
  addVectorLine(collector, collector.titleBlockContours, 'tb-div', [tbX0, row2Y], [tbX1, row2Y], thinStyle);
  addVectorLine(collector, collector.titleBlockContours, 'tb-div', [colSplit1, tbY0], [colSplit1, tbY1], thinStyle);
  addVectorLine(collector, collector.titleBlockContours, 'tb-div', [colSplit2, tbY0], [colSplit2, row2Y], thinStyle);

  addVectorText(collector, tb.title, [tbX0 + 2.5, row2Y + 4.5], 3.4, { bold: true });
  addVectorText(collector, `PART NO: ${tb.partNumber}`, [tbX0 + 2.5, row1Y + 6.8], 2.3);
  addVectorText(collector, `MATERIAL: ${tb.material}`, [tbX0 + 2.5, row1Y + 2.2], 2.2);
  addVectorText(collector, `DATE: ${tb.dateIso}`, [tbX0 + 2.5, tbY0 + 6.8], 2.0);
  addVectorText(collector, `PROFILE: ${profile.toUpperCase()} | UNIT: ${unit.toUpperCase()}`, [tbX0 + 2.5, tbY0 + 2.2], 1.9);

  addVectorText(collector, `REV: ${tb.revision}`, [colSplit1 + 2.0, row2Y + 6.5], 2.4, { bold: true });
  addVectorText(collector, `SHEET ${String(tb.sheetNumber)}/${String(tb.sheetTotal)}`, [colSplit1 + 2.0, row2Y + 2.0], 2.1);
  addVectorText(collector, `SCALE ${scaleLabel}`, [colSplit1 + 2.0, row1Y + 6.8], 2.3, { bold: true });
  addVectorText(collector, convention === 'third-angle' ? '3RD ANGLE' : '1ST ANGLE', [colSplit1 + 2.0, row1Y + 2.2], 1.9);
  if (tb.author.length > 0) {
    addVectorText(collector, `BY: ${tb.author}`, [colSplit1 + 2.0, tbY0 + 4.5], 2.0);
  }
  emitIso128ProjectionSymbol(collector, convention, 0.5 * (colSplit2 + tbX1), tbY0 + 6.0);

  // 1:1 physical print calibration bar on bottom-left inside border
  const calBarLenMm = w >= 290 ? 50 : 20;
  const calX0 = m + 6;
  const calY0 = m + 5;
  addVectorLine(collector, collector.titleBlockContours, 'cal-bar', [calX0, calY0], [calX0 + calBarLenMm, calY0], borderStyle);
  addVectorLine(collector, collector.titleBlockContours, 'cal-tick', [calX0, calY0 - 1.2], [calX0, calY0 + 1.2], thinStyle);
  addVectorLine(collector, collector.titleBlockContours, 'cal-tick', [calX0 + calBarLenMm, calY0 - 1.2], [calX0 + calBarLenMm, calY0 + 1.2], thinStyle);
  addVectorText(collector, `${formatFixedNumber(calBarLenMm, 2)} mm 1:1 PRINT CHECK`, [calX0 + 0.5 * calBarLenMm, calY0 + 2.0], 2.0, { align: 'center' });

  if (bomRows.length > 0) {
    let totalQty = 0;
    let totalMass = 0;
    let hasMass = false;
    const tableRows: (readonly string[])[] = bomRows.map((row) => {
      totalQty += row.quantity;
      if (row.massGrams !== undefined) {
        totalMass += row.massGrams * row.quantity;
        hasMass = true;
      }
      return [
        String(row.itemNumber),
        row.partNumber,
        row.description,
        row.material,
        String(row.quantity),
        row.massGrams !== undefined ? formatFixedNumber(row.massGrams * row.quantity, 2) : '-',
      ];
    });
    tableRows.push(['', '', 'TOTAL', '', String(totalQty), hasMass ? formatFixedNumber(totalMass, 2) : '-']);
    emitGridTable(
      collector,
      collector.bomContours,
      'bom',
      tbX0,
      tbY1 + 2,
      tbWidth,
      5.5,
      [0, 0.09, 0.30, 0.58, 0.77, 0.87, 1.0],
      ['ITEM', 'PART NO', 'DESCRIPTION', 'MATERIAL', 'QTY', 'MASS g'],
      tableRows,
      borderStyle,
      thinStyle,
      1.75,
    );
  }

  if (revisions.length > 0) {
    const revRowH = 5.0;
    const revY0 = h - m - (revisions.length + 1) * revRowH;
    emitGridTable(
      collector,
      collector.titleBlockContours,
      'rev',
      tbX0,
      revY0,
      tbWidth,
      revRowH,
      [0, 0.12, 0.62, 0.82, 1.0],
      ['REV', 'DESCRIPTION', 'DATE', 'BY'],
      revisions.map((r) => [r.rev, r.description, r.date, r.author]),
      thinStyle,
      thinStyle,
      1.65,
    );
  }
}

function computeRawViewLayout(
  views: readonly DrawingViewInput[],
  convention: ProjectionAngleConvention,
  gapModelMm: number,
): { readonly offsetsModel: ReadonlyMap<string, Vec2>; readonly rawBounds: Bounds2D } {
  const byId = new Map(views.map((v) => [v.id, v] as const));
  const offsets = new Map<string, Vec2>();
  const boxes = new Map<string, { minX: number; minY: number; maxX: number; maxY: number }>();

  const sizeOf = (v: DrawingViewInput): readonly [number, number] => {
    const mult = v.scaleMultiplier ?? 1;
    if (v.kind === 'detail' && v.detailCalloutModel !== undefined) {
      const d = 2 * v.detailCalloutModel.radius * mult;
      return [d, d];
    }
    return [
      Math.max(1e-3, (v.rawBoundsModelMm.max[0] - v.rawBoundsModelMm.min[0]) * mult),
      Math.max(1e-3, (v.rawBoundsModelMm.max[1] - v.rawBoundsModelMm.min[1]) * mult),
    ];
  };

  const place = (v: DrawingViewInput, minX: number, minY: number): void => {
    const mult = v.scaleMultiplier ?? 1;
    const [w, h] = sizeOf(v);
    if (v.kind === 'detail' && v.detailCalloutModel !== undefined) {
      offsets.set(v.id, [minX + 0.5 * w, minY + 0.5 * h]);
    } else {
      offsets.set(v.id, [minX - v.rawBoundsModelMm.min[0] * mult, minY - v.rawBoundsModelMm.min[1] * mult]);
    }
    boxes.set(v.id, { minX, minY, maxX: minX + w, maxY: minY + h });
  };

  const front = byId.get('front');
  if (front !== undefined) {
    place(front, 0, 0);
    const f = boxes.get('front')!;
    const aboveId = convention === 'third-angle' ? 'top' : 'bottom';
    const belowId = convention === 'third-angle' ? 'bottom' : 'top';
    const rightId = convention === 'third-angle' ? 'right' : 'left';
    const leftId = convention === 'third-angle' ? 'left' : 'right';

    const above = byId.get(aboveId);
    if (above !== undefined) place(above, f.minX, f.maxY + gapModelMm);
    const below = byId.get(belowId);
    if (below !== undefined) place(below, f.minX, f.minY - gapModelMm - sizeOf(below)[1]);
    const right = byId.get(rightId);
    if (right !== undefined) place(right, f.maxX + gapModelMm, f.minY);
    const left = byId.get(leftId);
    if (left !== undefined) place(left, f.minX - gapModelMm - sizeOf(left)[0], f.minY);
  }

  let rightMost = 0;
  let baseMinY = 0;
  let topMost = 0;
  for (const b of boxes.values()) {
    if (b.maxX > rightMost) rightMost = b.maxX;
    if (b.minY < baseMinY) baseMinY = b.minY;
    if (b.maxY > topMost) topMost = b.maxY;
  }

  let colX = boxes.size > 0 ? rightMost + gapModelMm : 0;
  let colY = baseMinY;
  let colW = 0;
  for (const v of views) {
    if (boxes.has(v.id)) continue;
    const [w, h] = sizeOf(v);
    if (v.id === 'iso' && boxes.has('top') && boxes.has('right') && convention === 'third-angle') {
      place(v, boxes.get('right')!.minX, boxes.get('top')!.minY);
      continue;
    }
    place(v, colX, colY);
    colY += h + gapModelMm;
    if (w > colW) colW = w;
    if (topMost > baseMinY && colY > topMost + gapModelMm) {
      colX += colW + gapModelMm;
      colY = baseMinY;
      colW = 0;
    }
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const b of boxes.values()) {
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  return {
    offsetsModel: offsets,
    rawBounds: Number.isFinite(minX) ? { min: [minX, minY], max: [maxX, maxY] } : { min: [0, 0], max: [1, 1] },
  };
}

function defaultDimensionSide(dim: DrawingDimensionSpec): DrawingDimensionSide {
  if (dim.side !== undefined) return dim.side;
  if (dim.kind === 'linear-v') return 'left';
  if (dim.kind === 'linear-h') return 'bottom';
  return 'top';
}

function emitPackedDimension(
  collector: SheetDrawCollector,
  dim: DrawingDimensionSpec,
  label: string,
  frame: PlacedViewFrame,
  lane: PackedDimensionLane,
): void {
  const dimStyle: PdfStrokeStyle = { widthMm: 0.18, color: COLOR_DIM };
  const mapPt = (p: Vec2): Vec2 => [
    frame.originSheetMm[0] + frame.viewScale * p[0],
    frame.originSheetMm[1] + frame.viewScale * p[1],
  ];
  const p1 = mapPt(dim.p1ModelMm);
  const p2 = dim.p2ModelMm !== undefined ? mapPt(dim.p2ModelMm) : p1;
  const off = lane.offsetMm;

  if (dim.kind === 'linear-h' || dim.kind === 'linear-v') {
    const isH = dim.kind === 'linear-h';
    const isPos = isH ? lane.side === 'top' : lane.side === 'right';
    const sign = isPos ? 1 : -1;
    const coord = isH
      ? isPos
        ? frame.sheetMax[1] + off
        : frame.sheetMin[1] - off
      : isPos
        ? frame.sheetMax[0] + off
        : frame.sheetMin[0] - off;

    for (const p of [p1, p2]) {
      const extStart: Vec2 = isH ? [p[0], p[1] + sign] : [p[0] + sign, p[1]];
      const extEnd: Vec2 = isH ? [p[0], coord + sign * 1.5] : [coord + sign * 1.5, p[1]];
      addVectorLine(collector, collector.dimensionContours, 'dim-ext', extStart, extEnd, dimStyle);
    }

    const lo = isH ? Math.min(p1[0], p2[0]) : Math.min(p1[1], p2[1]);
    const hi = isH ? Math.max(p1[0], p2[0]) : Math.max(p1[1], p2[1]);
    const a: Vec2 = isH ? [lo, coord] : [coord, lo];
    const b: Vec2 = isH ? [hi, coord] : [coord, hi];
    addVectorLine(collector, collector.dimensionContours, 'dim-line', a, b, dimStyle);
    collector.pdfFills.push({ pointsMm: makeArrowheadTriangle(a, isH ? [-1, 0] : [0, -1]), fillColor: COLOR_DIM });
    collector.pdfFills.push({ pointsMm: makeArrowheadTriangle(b, isH ? [1, 0] : [0, 1]), fillColor: COLOR_DIM });
    const textPos: Vec2 = isH ? [0.5 * (lo + hi), coord + 1.1] : [coord - 1.1, 0.5 * (lo + hi)];
    addVectorText(collector, label, textPos, DEFAULT_DIM_FONT_MM, {
      align: 'center',
      ...(isH ? {} : { rotationRad: Math.PI / 2 }),
      color: COLOR_DIM,
    });
    return;
  }

  if (dim.kind === 'aligned') {
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const len = Math.hypot(dx, dy);
    const ux = len > 1e-9 ? dx / len : 1;
    const uy = len > 1e-9 ? dy / len : 0;
    const nx = -uy;
    const ny = ux;
    const a: Vec2 = [p1[0] + nx * off, p1[1] + ny * off];
    const b: Vec2 = [p2[0] + nx * off, p2[1] + ny * off];
    addVectorLine(collector, collector.dimensionContours, 'dim-ext', p1, a, dimStyle);
    addVectorLine(collector, collector.dimensionContours, 'dim-ext', p2, b, dimStyle);
    addVectorLine(collector, collector.dimensionContours, 'dim-line', a, b, dimStyle);
    collector.pdfFills.push({ pointsMm: makeArrowheadTriangle(a, [-ux, -uy]), fillColor: COLOR_DIM });
    collector.pdfFills.push({ pointsMm: makeArrowheadTriangle(b, [ux, uy]), fillColor: COLOR_DIM });
    addVectorText(collector, label, [0.5 * (a[0] + b[0]) + nx * 1.1, 0.5 * (a[1] + b[1]) + ny * 1.1], DEFAULT_DIM_FONT_MM, {
      align: 'center',
      rotationRad: Math.atan2(uy, ux),
      color: COLOR_DIM,
    });
    return;
  }

  const center = dim.centerModelMm !== undefined ? mapPt(dim.centerModelMm) : p1;
  const vx = p1[0] - center[0];
  const vy = p1[1] - center[1];
  const vLen = Math.hypot(vx, vy);
  const ux = vLen > 1e-9 ? vx / vLen : Math.SQRT1_2;
  const uy = vLen > 1e-9 ? vy / vLen : Math.SQRT1_2;
  const knee: Vec2 = [p1[0] + ux * off, p1[1] + uy * off];
  const shelfDir = ux >= 0 ? 1 : -1;
  const shelfEnd: Vec2 = [knee[0] + shelfDir * (label.length * 1.6 + 3.0), knee[1]];
  addVectorLine(collector, collector.dimensionContours, 'dim-ldr', p1, knee, dimStyle);
  addVectorLine(collector, collector.dimensionContours, 'dim-ldr', knee, shelfEnd, dimStyle);
  collector.pdfFills.push({ pointsMm: makeArrowheadTriangle(p1, [-ux, -uy]), fillColor: COLOR_DIM });
  addVectorText(collector, label, [0.5 * (knee[0] + shelfEnd[0]), knee[1] + 0.9], DEFAULT_DIM_FONT_MM, {
    align: 'center',
    color: COLOR_DIM,
  });
}

/**
 * Compose a complete, deterministic 1:1 technical drawing sheet with border, title block,
 * ISO 128-30 symbol, revision & A-07 BOM tables, orthographic + section + detail views,
 * 45 deg scanline section hatching, collision-free ISO 129-1 dimensions, and
 * layer-isolated SVG + AC1015 DXF + 1:1 true-scale PDF 1.4 outputs (EQ-INT-010, EQ-INT-011, K-08).
 */
export function composeTechnicalDrawingSheet(
  input: ComposeTechnicalDrawingInput,
): TechnicalDrawingArtifact {
  const { options, views, dimensions } = input;
  validateTechnicalDrawingOptions(options);

  const sheet = resolveDrawingSheetDimensions(
    options.sheetFormat ?? 'ISO-A3',
    options.orientation ?? 'landscape',
  );
  const displayUnit: DrawingDisplayUnit = options.displayUnit ?? 'mm';
  const convention: ProjectionAngleConvention = options.projectionConvention ?? 'third-angle';
  const tb = normalizeTitleBlock(options.titleBlock);
  const revisions = options.revisions ?? [];
  const bomRows = options.bomRows ?? [];
  const chordTolMm = getCurveApproxToleranceMm(options.precisionProfile);

  const collector: SheetDrawCollector = {
    visibleContours: [],
    smoothContours: [],
    hiddenContours: [],
    centerlineContours: [],
    hatchContours: [],
    dimensionContours: [],
    titleBlockContours: [],
    bomContours: [],
    annotations: [],
    pdfPaths: [],
    pdfFills: [],
    pdfTexts: [],
    nextId: 0,
  };

  const primarySpan =
    views.length > 0
      ? Math.max(
          views[0]!.rawBoundsModelMm.max[0] - views[0]!.rawBoundsModelMm.min[0],
          views[0]!.rawBoundsModelMm.max[1] - views[0]!.rawBoundsModelMm.min[1],
          10,
        )
      : 50;
  const rawLayout = computeRawViewLayout(views, convention, Math.max(12, primarySpan * 0.28));
  const rawW = Math.max(1e-3, rawLayout.rawBounds.max[0] - rawLayout.rawBounds.min[0]);
  const rawH = Math.max(1e-3, rawLayout.rawBounds.max[1] - rawLayout.rawBounds.min[1]);

  const m = sheet.marginMm;
  const tbWidthEst = Math.min(136, (sheet.widthMm - 2 * m) * 0.48);
  const hasSideTable = bomRows.length > 0 || revisions.length > 0;
  const usableMinX = m + 16;
  const usableMaxX = Math.max(usableMinX + 40, sheet.widthMm - m - (hasSideTable ? tbWidthEst + 8 : 0) - 14);
  const usableMinY = m + (hasSideTable ? 24 : 52);
  const usableMaxY = Math.max(usableMinY + 40, sheet.heightMm - m - 14);
  const usableW = usableMaxX - usableMinX;
  const usableH = usableMaxY - usableMinY;

  const resolvedScale =
    options.scale !== undefined && options.scale !== 'auto'
      ? options.scale
      : resolveAutoDrawingScale(usableW, usableH, rawW, rawH, 0.88);
  const scaleLabel = formatDrawingScaleLabel(resolvedScale);

  emitBorderAndTitleBlock(
    collector,
    sheet,
    tb,
    scaleLabel,
    displayUnit,
    options.precisionProfile,
    convention,
    revisions,
    bomRows,
  );

  const groupShiftX = usableMinX + 0.5 * (usableW - rawW * resolvedScale) - rawLayout.rawBounds.min[0] * resolvedScale;
  const groupShiftY = usableMinY + 0.5 * (usableH - rawH * resolvedScale) - rawLayout.rawBounds.min[1] * resolvedScale;

  const visibleStyle: PdfStrokeStyle = { widthMm: 0.35, color: COLOR_BLACK };
  const smoothStyle: PdfStrokeStyle = { widthMm: 0.18, color: COLOR_DARK_GRAY };
  const hiddenStyle: PdfStrokeStyle = { widthMm: 0.18, color: COLOR_HIDDEN, dashPatternMm: [2.0, 1.2] };
  const centerlineStyle: PdfStrokeStyle = { widthMm: 0.13, color: COLOR_CENTERLINE, dashPatternMm: [4.0, 1.0, 0.8, 1.0] };
  const hatchStyle: PdfStrokeStyle = { widthMm: 0.13, color: COLOR_HATCH };
  const calloutStyle: PdfStrokeStyle = { widthMm: 0.22, color: COLOR_DIM, dashPatternMm: [3.0, 1.2] };

  const placedFrames = new Map<string, PlacedViewFrame>();
  let sectionHatchLineCount = 0;

  const emitCurveBucket = (
    curves: readonly Curve2D[],
    bucket: Contour2D[],
    prefix: string,
    style: PdfStrokeStyle,
    viewId: string,
  ): void => {
    for (const curve of curves) {
      collector.nextId += 1;
      const isClosedCircle = curve.kind === 'circle';
      bucket.push({
        id: `${prefix}:${viewId}:${String(collector.nextId)}`,
        role: isClosedCircle ? 'hole' : 'open',
        closed: isClosedCircle,
        nestingDepth: 0,
        curves: [curve],
        metadata: { view: viewId },
      });
      collector.pdfPaths.push({ curves: [curve], style });
    }
  };

  for (const view of views) {
    const rawOff = rawLayout.offsetsModel.get(view.id) ?? ([0, 0] as const);
    const viewScale = resolvedScale * (view.scaleMultiplier ?? 1);

    if (view.kind === 'detail' && view.detailCalloutModel !== undefined) {
      const detailCenterSheet: Vec2 = [
        groupShiftX + rawOff[0] * resolvedScale,
        groupShiftY + rawOff[1] * resolvedScale,
      ];
      const detailRadiusSheet = view.detailCalloutModel.radius * viewScale;
      const originSheet: Vec2 = [
        detailCenterSheet[0] - view.detailCalloutModel.center[0] * viewScale,
        detailCenterSheet[1] - view.detailCalloutModel.center[1] * viewScale,
      ];

      emitCurveBucket(
        clipCurvesToDetailCircle(view.visibleCurves, view.detailCalloutModel.center, view.detailCalloutModel.radius, detailCenterSheet, viewScale, chordTolMm),
        collector.visibleContours,
        'vis',
        visibleStyle,
        view.id,
      );
      emitCurveBucket(
        clipCurvesToDetailCircle(view.smoothCurves ?? [], view.detailCalloutModel.center, view.detailCalloutModel.radius, detailCenterSheet, viewScale, chordTolMm),
        collector.smoothContours,
        'smt',
        smoothStyle,
        view.id,
      );
      emitCurveBucket(
        clipCurvesToDetailCircle(view.hiddenCurves ?? [], view.detailCalloutModel.center, view.detailCalloutModel.radius, detailCenterSheet, viewScale, chordTolMm),
        collector.hiddenContours,
        'hid',
        hiddenStyle,
        view.id,
      );

      const boundaryCircle: Curve2D = { kind: 'circle', center: detailCenterSheet, radius: detailRadiusSheet };
      collector.nextId += 1;
      collector.dimensionContours.push({ id: `detail-ring:${view.id}:${String(collector.nextId)}`, role: 'open', closed: true, nestingDepth: 0, curves: [boundaryCircle] });
      collector.pdfPaths.push({ curves: [boundaryCircle], style: calloutStyle });

      const frame: PlacedViewFrame = {
        view,
        originSheetMm: originSheet,
        viewScale,
        sheetMin: [detailCenterSheet[0] - detailRadiusSheet, detailCenterSheet[1] - detailRadiusSheet],
        sheetMax: [detailCenterSheet[0] + detailRadiusSheet, detailCenterSheet[1] + detailRadiusSheet],
      };
      placedFrames.set(view.id, frame);
      addVectorText(collector, view.label, [detailCenterSheet[0], frame.sheetMin[1] - 4.2], 2.6, { bold: true, align: 'center' });
      continue;
    }

    const originSheet: Vec2 = [groupShiftX + rawOff[0] * resolvedScale, groupShiftY + rawOff[1] * resolvedScale];
    const sheetMin: Vec2 = [
      originSheet[0] + view.rawBoundsModelMm.min[0] * viewScale,
      originSheet[1] + view.rawBoundsModelMm.min[1] * viewScale,
    ];
    const sheetMax: Vec2 = [
      originSheet[0] + view.rawBoundsModelMm.max[0] * viewScale,
      originSheet[1] + view.rawBoundsModelMm.max[1] * viewScale,
    ];

    emitCurveBucket(view.visibleCurves.map((c) => scaleAndShiftCurve(c, viewScale, originSheet)), collector.visibleContours, 'vis', visibleStyle, view.id);
    emitCurveBucket((view.smoothCurves ?? []).map((c) => scaleAndShiftCurve(c, viewScale, originSheet)), collector.smoothContours, 'smt', smoothStyle, view.id);
    emitCurveBucket((view.hiddenCurves ?? []).map((c) => scaleAndShiftCurve(c, viewScale, originSheet)), collector.hiddenContours, 'hid', hiddenStyle, view.id);
    emitCurveBucket((view.centerlines ?? []).map((c) => scaleAndShiftCurve(c, viewScale, originSheet)), collector.centerlineContours, 'cl', centerlineStyle, view.id);

    if (view.sectionCutLoopsModelMm !== undefined && view.sectionCutLoopsModelMm.length > 0) {
      const sheetLoops: Polygon2D[] = view.sectionCutLoopsModelMm.map((loop) =>
        loop.map((p): Vec2 => [originSheet[0] + p[0] * viewScale, originSheet[1] + p[1] * viewScale]),
      );
      for (const [ha, hb] of generateSectionHatchLines(
        sheetLoops,
        view.hatchSpacingMm ?? DEFAULT_HATCH_SPACING_MM,
        view.hatchAngleDeg ?? DEFAULT_HATCH_ANGLE_DEG,
      )) {
        addVectorLine(collector, collector.hatchContours, `hatch:${view.id}`, ha, hb, hatchStyle);
        sectionHatchLineCount += 1;
      }
    }

    placedFrames.set(view.id, { view, originSheetMm: originSheet, viewScale, sheetMin, sheetMax });
    addVectorText(collector, view.label, [0.5 * (sheetMin[0] + sheetMax[0]), sheetMin[1] - 4.2], 2.6, { bold: true, align: 'center' });
  }

  for (const view of views) {
    if (view.parentViewId === undefined) continue;
    const parent = placedFrames.get(view.parentViewId);
    if (parent === undefined) continue;

    if (view.detailCalloutModel !== undefined) {
      const cSheet: Vec2 = [
        parent.originSheetMm[0] + view.detailCalloutModel.center[0] * parent.viewScale,
        parent.originSheetMm[1] + view.detailCalloutModel.center[1] * parent.viewScale,
      ];
      const rSheet = view.detailCalloutModel.radius * parent.viewScale;
      const calloutCircle: Curve2D = { kind: 'circle', center: cSheet, radius: rSheet };
      collector.nextId += 1;
      collector.dimensionContours.push({ id: `callout-detail:${view.id}:${String(collector.nextId)}`, role: 'open', closed: true, nestingDepth: 0, curves: [calloutCircle] });
      collector.pdfPaths.push({ curves: [calloutCircle], style: calloutStyle });
      addVectorText(collector, view.label, [cSheet[0], cSheet[1] + rSheet + 1.5], 2.2, { bold: true, align: 'center', color: COLOR_DIM });
    }

    if (view.sectionCalloutModel !== undefined) {
      const aSheet: Vec2 = [
        parent.originSheetMm[0] + view.sectionCalloutModel.start[0] * parent.viewScale,
        parent.originSheetMm[1] + view.sectionCalloutModel.start[1] * parent.viewScale,
      ];
      const bSheet: Vec2 = [
        parent.originSheetMm[0] + view.sectionCalloutModel.end[0] * parent.viewScale,
        parent.originSheetMm[1] + view.sectionCalloutModel.end[1] * parent.viewScale,
      ];
      addVectorLine(collector, collector.dimensionContours, `sec-cut:${view.id}`, aSheet, bSheet, calloutStyle);
      addVectorText(collector, view.sectionCalloutModel.label, [aSheet[0] - 2.5, aSheet[1]], 2.5, { bold: true, align: 'right', color: COLOR_DIM });
      addVectorText(collector, view.sectionCalloutModel.label, [bSheet[0] + 2.5, bSheet[1]], 2.5, { bold: true, align: 'left', color: COLOR_DIM });
    }
  }

  const formattedDims: {
    readonly spec: DrawingDimensionSpec;
    readonly frame: PlacedViewFrame;
    readonly label: string;
    readonly placement: DimensionPlacementInput;
  }[] = [];

  for (const dim of dimensions) {
    const frame = placedFrames.get(dim.viewId);
    if (frame === undefined) continue;
    const label = formatDrawingDimensionValue(dim.valueCanonical, dim.kind, options.precisionProfile, displayUnit, dim.prefix, dim.toleranceText);
    const side = defaultDimensionSide(dim);
    const p1Sheet: Vec2 = [frame.originSheetMm[0] + dim.p1ModelMm[0] * frame.viewScale, frame.originSheetMm[1] + dim.p1ModelMm[1] * frame.viewScale];
    const p2Sheet: Vec2 =
      dim.p2ModelMm !== undefined
        ? [frame.originSheetMm[0] + dim.p2ModelMm[0] * frame.viewScale, frame.originSheetMm[1] + dim.p2ModelMm[1] * frame.viewScale]
        : p1Sheet;
    const isH = side === 'top' || side === 'bottom';
    formattedDims.push({
      spec: dim,
      frame,
      label,
      placement: { id: dim.id, viewId: dim.viewId, side, spanStartMm: isH ? p1Sheet[0] : p1Sheet[1], spanEndMm: isH ? p2Sheet[0] : p2Sheet[1], label },
    });
  }

  const laneById = new Map(packDimensionLanes(formattedDims.map((d) => d.placement)).map((l) => [l.id, l] as const));
  for (const item of formattedDims) {
    const lane = laneById.get(item.spec.id);
    if (lane !== undefined) emitPackedDimension(collector, item.spec, item.label, item.frame, lane);
  }

  const layers: Layer2D[] = [];
  const pushLayer = (
    operation: Layer2D['operation'],
    name: string,
    contours: Contour2D[],
    strokeHexOverride?: string,
    dxfAciOverride?: number,
  ): void => {
    if (contours.length === 0) return;
    layers.push({
      operation,
      name,
      contours,
      ...(strokeHexOverride !== undefined ? { strokeHexOverride } : {}),
      ...(dxfAciOverride !== undefined ? { dxfAciOverride } : {}),
    });
  };
  pushLayer('cut', 'VISIBLE', collector.visibleContours);
  pushLayer('score', 'VISIBLE_SMOOTH', collector.smoothContours);
  pushLayer('construction', 'HIDDEN', collector.hiddenContours, '#595973', 8);
  pushLayer('construction', 'CENTERLINE', collector.centerlineContours, '#A61F1F', 1);
  pushLayer('construction', 'HATCH', collector.hatchContours, '#4D4D4D', 9);
  pushLayer('construction', 'DIMENSION', collector.dimensionContours, '#14408C', 5);
  pushLayer('construction', 'TITLEBLOCK', collector.titleBlockContours, '#0D0D0D', 7);
  pushLayer('construction', 'BOM', collector.bomContours, '#0D0D0D', 7);

  const document2D: Export2DDocument = {
    name: `${tb.partNumber}_${tb.title}`,
    precisionProfile: options.precisionProfile,
    units: 'mm',
    bounds: { min: [0, 0], max: [sheet.widthMm, sheet.heightMm] },
    layers,
    annotations: collector.annotations,
  };

  const svgResult = exportToSvg(document2D, { marginMm: 0, strokeWidthMm: 0.25, orderInnerBeforeOuter: false, includeConstruction: true });
  const dxfResult = exportToDxf(document2D, { version: 'AC1015', splineMode: 'native', outputUnits: 'mm', orderInnerBeforeOuter: false, includeConstruction: true });
  const pdfBytes = writeVectorPdf14({
    widthMm: sheet.widthMm,
    heightMm: sheet.heightMm,
    title: `${tb.partNumber} - ${tb.title}`,
    author: tb.author,
    subject: `SJ Cad Technical Drawing (${sheet.format} ${sheet.orientation}, Scale ${scaleLabel})`,
    paths: collector.pdfPaths,
    fills: collector.pdfFills,
    texts: collector.pdfTexts,
    curveToleranceMm: chordTolMm,
  });

  return {
    sheet,
    resolvedScale,
    scaleLabel,
    displayUnit,
    projectionConvention: convention,
    viewCount: views.length,
    dimensionCount: formattedDims.length,
    sectionHatchLineCount,
    bomRowCount: bomRows.length,
    document2D,
    svg: svgResult.content,
    dxf: dxfResult.content,
    pdfBytes,
  };
}
