import type { Vec2 } from '@sjcad/kernel';
import { exportToDxf } from './dxf-exporter.js';
import {
  discretizeCurve,
  formatFixedNumber,
  getCurveApproxToleranceMm,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
  type Layer2D,
  type TextAnnotation2D,
} from './export-2d-ir.js';
import {
  writeMultiPageVectorPdf14,
  type Pdf14PageSpec,
  type PdfPathPrimitive,
  type PdfPolygonFillPrimitive,
  type PdfRgbColor,
  type PdfStrokeStyle,
  type PdfTextPrimitive,
} from './pdf-writer.js';
import { exportToSvg } from './svg-exporter.js';
import {
  CENTERMARK_LAYER_NAME,
  GDT_LAYER_NAME,
  HOLE_TABLE_LAYER_NAME,
  buildGdtSheetOverlay,
  computeGdtVirtualCondition,
  formatGdtToleranceValue,
  renderBridgeportDroHoleTable,
  type DrawingDroHoleTableSpec,
  type GdtDatumFeatureSpec,
  type GdtFeatureControlFrameSpec,
  type PlacedViewTransform,
} from './technical-drawing-gdt.js';
import {
  normalizeTitleBlock,
  type DrawingBomRow,
  type DrawingRevisionRow,
  type DrawingSheetDimensionsMm,
  type NormalizedTitleBlock,
  type TechnicalDrawingArtifact,
  type TechnicalDrawingOptions,
} from './technical-drawing-schema.js';

export type MultiSheetDrawingMode = 'auto' | 'single' | 'multi-sheet' | 'tiled-1to1';

export interface MultiSheetTechnicalDrawingOptions extends TechnicalDrawingOptions {
  readonly datums?: readonly GdtDatumFeatureSpec[] | undefined;
  readonly featureControlFrames?: readonly GdtFeatureControlFrameSpec[] | undefined;
  readonly droHoleTable?: DrawingDroHoleTableSpec | undefined;
  /** 'auto': 2 sheets when DRO hole table or >6 BOM rows present; 'single': force 1 sheet; 'tiled-1to1': 1:1 multi-sheet tiled pattern pack. */
  readonly sheetMode?: MultiSheetDrawingMode | undefined;
  /** Overlap margin in mm for 'tiled-1to1' registration ticks (default 10.0 mm). */
  readonly tileOverlapMm?: number | undefined;
}

export interface DrawingSheetPageArtifact {
  readonly sheetNumber: number;
  readonly sheetTotal: number;
  readonly sheetTitle: string;
  readonly sheet: DrawingSheetDimensionsMm;
  readonly document2D: Export2DDocument;
  readonly svg: string;
  readonly dxf: string;
}

export interface MultiSheetTechnicalDrawingArtifact {
  readonly sheetCount: number;
  readonly primary: TechnicalDrawingArtifact;
  readonly sheets: readonly DrawingSheetPageArtifact[];
  readonly gdtFrameCount: number;
  readonly datumFeatureCount: number;
  readonly droHoleCount: number;
  readonly boltCircleCount: number;
  readonly forbiddenCncTokenCount: number;
  readonly multiPagePdfBytes: Uint8Array;
}

export interface TileGridLayout {
  readonly nx: number;
  readonly ny: number;
  readonly stepXMm: number;
  readonly stepYMm: number;
  readonly totalTiles: number;
}

/** Exact corner registration crosshair total arm span in mm for `'tiled-1to1'` packs (`EQ-INT-013`). */
export const TILE_REGISTRATION_CROSSHAIR_SIZE_MM = 5.0;

/** Default overlap margin in mm between adjacent 1:1 pattern tiles. */
export const DEFAULT_TILE_OVERLAP_MM = 10.0;

const TILE_FOOTER_HEIGHT_MM = 18.0;

const COLOR_BLACK: PdfRgbColor = Object.freeze({ r: 0, g: 0, b: 0 });
const COLOR_DARK_GRAY: PdfRgbColor = Object.freeze({ r: 0.25, g: 0.25, b: 0.25 });
const COLOR_HIDDEN: PdfRgbColor = Object.freeze({ r: 0.35, g: 0.35, b: 0.45 });
const COLOR_CENTERLINE: PdfRgbColor = Object.freeze({ r: 0.65, g: 0.12, b: 0.12 });
const COLOR_HATCH: PdfRgbColor = Object.freeze({ r: 0.3, g: 0.3, b: 0.3 });
const COLOR_DIM: PdfRgbColor = Object.freeze({ r: 0.08, g: 0.25, b: 0.55 });
const COLOR_BORDER: PdfRgbColor = Object.freeze({ r: 0.05, g: 0.05, b: 0.05 });

const BORDER_STYLE: PdfStrokeStyle = Object.freeze({ widthMm: 0.35, color: COLOR_BORDER });
const THIN_STYLE: PdfStrokeStyle = Object.freeze({ widthMm: 0.18, color: COLOR_BORDER });
const OUTER_STYLE: PdfStrokeStyle = Object.freeze({ widthMm: 0.15, color: COLOR_DARK_GRAY });
const CROSSHAIR_STYLE: PdfStrokeStyle = Object.freeze({ widthMm: 0.16, color: COLOR_CENTERLINE });

function styleForLayer(layer: Layer2D): PdfStrokeStyle {
  switch (layer.name) {
    case 'VISIBLE':
      return { widthMm: 0.35, color: COLOR_BLACK };
    case 'VISIBLE_SMOOTH':
      return { widthMm: 0.18, color: COLOR_DARK_GRAY };
    case 'HIDDEN':
      return { widthMm: 0.18, color: COLOR_HIDDEN, dashPatternMm: [2.0, 1.2] };
    case 'CENTERLINE':
      return { widthMm: 0.13, color: COLOR_CENTERLINE, dashPatternMm: [4.0, 1.0, 0.8, 1.0] };
    case 'CENTERMARK':
      return CROSSHAIR_STYLE;
    case 'HATCH':
      return { widthMm: 0.13, color: COLOR_HATCH };
    case 'DIMENSION':
    case GDT_LAYER_NAME:
      return { widthMm: 0.2, color: COLOR_DIM };
    default:
      return THIN_STYLE;
  }
}

/**
 * Compute exact 1:1 multi-sheet tile counts and step pitch (`EQ-INT-013`).
 */
export function computeTileGridLayout(
  partWidthMm: number,
  partHeightMm: number,
  printableWidthMm: number,
  printableHeightMm: number,
  overlapMm = DEFAULT_TILE_OVERLAP_MM,
): TileGridLayout {
  if (
    !Number.isFinite(partWidthMm) ||
    partWidthMm <= 0 ||
    !Number.isFinite(partHeightMm) ||
    partHeightMm <= 0 ||
    !Number.isFinite(printableWidthMm) ||
    printableWidthMm <= 0 ||
    !Number.isFinite(printableHeightMm) ||
    printableHeightMm <= 0 ||
    !Number.isFinite(overlapMm) ||
    overlapMm < 0
  ) {
    throw new RangeError('computeTileGridLayout requires positive finite extents and non-negative overlapMm.');
  }
  const stepXMm = printableWidthMm - overlapMm;
  const stepYMm = printableHeightMm - overlapMm;
  if (stepXMm <= 1e-6 || stepYMm <= 1e-6) {
    throw new RangeError(
      `tileOverlapMm (${String(overlapMm)} mm) must be strictly less than printable tile dimensions (${String(printableWidthMm)} x ${String(printableHeightMm)} mm).`,
    );
  }
  const nx = partWidthMm <= printableWidthMm + 1e-9 ? 1 : Math.ceil((partWidthMm - overlapMm) / stepXMm);
  const ny = partHeightMm <= printableHeightMm + 1e-9 ? 1 : Math.ceil((partHeightMm - overlapMm) / stepYMm);
  return { nx, ny, stepXMm, stepYMm, totalTiles: nx * ny };
}

function inferViewTransformsFromPrimary(
  primary: TechnicalDrawingArtifact,
): Readonly<Record<string, PlacedViewTransform>> {
  const visLayer = primary.document2D.layers.find((l) => l.name === 'VISIBLE');
  if (visLayer === undefined) return {};
  const minsByView = new Map<string, [number, number]>();
  for (const c of visLayer.contours) {
    const viewId = typeof c.metadata?.['view'] === 'string' ? c.metadata['view'] : undefined;
    if (viewId === undefined) continue;
    let cur = minsByView.get(viewId);
    for (const cv of c.curves) {
      const pts = discretizeCurve(cv, 0.25);
      for (const p of pts) {
        if (cur === undefined) {
          cur = [p[0], p[1]];
          minsByView.set(viewId, cur);
        } else {
          if (p[0] < cur[0]) cur[0] = p[0];
          if (p[1] < cur[1]) cur[1] = p[1];
        }
      }
    }
  }
  const out: Record<string, PlacedViewTransform> = {};
  for (const [viewId, minPt] of minsByView) {
    out[viewId] = {
      originSheetMm: [minPt[0], minPt[1]],
      viewScale: primary.resolvedScale,
    };
  }
  return out;
}

function documentToBasePdfPrimitives(doc: Export2DDocument): {
  readonly paths: PdfPathPrimitive[];
  readonly texts: PdfTextPrimitive[];
} {
  const paths: PdfPathPrimitive[] = [];
  for (const layer of doc.layers) {
    const style = styleForLayer(layer);
    for (const contour of layer.contours) {
      if (contour.curves.length === 0) continue;
      paths.push({ curves: contour.curves, style });
    }
  }
  const texts: PdfTextPrimitive[] = [];
  for (const ann of doc.annotations ?? []) {
    texts.push({
      text: ann.text,
      positionMm: ann.position,
      fontSizeMm: ann.heightMm,
      ...(ann.rotationRad !== undefined ? { rotationRad: ann.rotationRad } : {}),
    });
  }
  return { paths, texts };
}

function exportSheetPage(
  sheetNumber: number,
  sheetTotal: number,
  sheetTitle: string,
  sheet: DrawingSheetDimensionsMm,
  doc: Export2DDocument,
): DrawingSheetPageArtifact {
  const svg = exportToSvg(doc, {
    marginMm: 0,
    strokeWidthMm: 0.25,
    orderInnerBeforeOuter: false,
    includeConstruction: true,
  }).content;
  const dxf = exportToDxf(doc, {
    version: 'AC1015',
    splineMode: 'native',
    outputUnits: 'mm',
    orderInnerBeforeOuter: false,
    includeConstruction: true,
  }).content;
  return {
    sheetNumber,
    sheetTotal,
    sheetTitle,
    sheet,
    document2D: doc,
    svg,
    dxf,
  };
}

function updateSheetNumberAnnotations(
  annotations: readonly TextAnnotation2D[],
  sheetNumber: number,
  sheetTotal: number,
): readonly TextAnnotation2D[] {
  const target = `SHEET ${String(sheetNumber)}/${String(sheetTotal)}`;
  return annotations.map((ann) =>
    /^SHEET\s+\d+\/\d+$/.test(ann.text) ? { ...ann, text: target } : ann,
  );
}

interface PageBuilder {
  readonly titleBlockContours: Contour2D[];
  readonly bomContours: Contour2D[];
  readonly gdtContours: Contour2D[];
  readonly centermarkContours: Contour2D[];
  readonly annotations: TextAnnotation2D[];
  readonly pdfPaths: PdfPathPrimitive[];
  readonly pdfFills: PdfPolygonFillPrimitive[];
  readonly pdfTexts: PdfTextPrimitive[];
  nextId: number;
}

function createPageBuilder(): PageBuilder {
  return {
    titleBlockContours: [],
    bomContours: [],
    gdtContours: [],
    centermarkContours: [],
    annotations: [],
    pdfPaths: [],
    pdfFills: [],
    pdfTexts: [],
    nextId: 0,
  };
}

function pbLine(
  pb: PageBuilder,
  bucket: Contour2D[],
  prefix: string,
  start: Vec2,
  end: Vec2,
  style: PdfStrokeStyle,
): void {
  pb.nextId += 1;
  const curve: Curve2D = { kind: 'line', start, end };
  bucket.push({
    id: `${prefix}:${String(pb.nextId)}`,
    role: 'open',
    closed: false,
    nestingDepth: 0,
    curves: [curve],
  });
  pb.pdfPaths.push({ curves: [curve], style });
}

function pbRect(
  pb: PageBuilder,
  bucket: Contour2D[],
  prefix: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  style: PdfStrokeStyle,
): void {
  pbLine(pb, bucket, prefix, [x0, y0], [x1, y0], style);
  pbLine(pb, bucket, prefix, [x1, y0], [x1, y1], style);
  pbLine(pb, bucket, prefix, [x1, y1], [x0, y1], style);
  pbLine(pb, bucket, prefix, [x0, y1], [x0, y0], style);
}

function pbText(
  pb: PageBuilder,
  text: string,
  positionMm: Vec2,
  fontSizeMm: number,
  opts?: {
    readonly bold?: boolean | undefined;
    readonly align?: 'left' | 'center' | 'right' | undefined;
    readonly color?: PdfRgbColor | undefined;
  },
): void {
  pb.annotations.push({
    text,
    position: positionMm,
    heightMm: fontSizeMm,
    operation: 'construction',
  });
  pb.pdfTexts.push({
    text,
    positionMm,
    fontSizeMm,
    ...(opts?.bold !== undefined ? { bold: opts.bold } : {}),
    ...(opts?.align !== undefined ? { align: opts.align } : {}),
    ...(opts?.color !== undefined ? { color: opts.color } : {}),
  });
}

function emitSimpleGridTable(
  pb: PageBuilder,
  bucket: Contour2D[],
  prefix: string,
  x0: number,
  topY: number,
  width: number,
  rowH: number,
  colFractions: readonly number[],
  headers: readonly string[],
  rows: readonly (readonly string[])[],
  fontSizeMm: number,
): number {
  const totalRows = rows.length + 1;
  const botY = topY - totalRows * rowH;
  pbRect(pb, bucket, `${prefix}-box`, x0, botY, x0 + width, topY, THIN_STYLE);
  const cols = colFractions.map((f) => x0 + f * width);
  for (let c = 1; c < cols.length - 1; c += 1) {
    pbLine(pb, bucket, `${prefix}-col`, [cols[c]!, botY], [cols[c]!, topY], THIN_STYLE);
  }
  const hdrY = topY - rowH;
  pbLine(pb, bucket, `${prefix}-hdr`, [x0, hdrY], [x0 + width, hdrY], BORDER_STYLE);
  for (let c = 0; c < headers.length; c += 1) {
    pbText(pb, headers[c]!, [cols[c]! + 1.2, hdrY + 1.5], fontSizeMm, { bold: true });
  }
  for (let r = 0; r < rows.length; r += 1) {
    const ry = hdrY - (r + 1) * rowH;
    if (r < rows.length - 1) {
      pbLine(pb, bucket, `${prefix}-row`, [x0, ry], [x0 + width, ry], THIN_STYLE);
    }
    const cells = rows[r]!;
    const isTotal = cells.includes('TOTAL');
    for (let c = 0; c < cells.length; c += 1) {
      const val = cells[c]!;
      if (val.length > 0) {
        pbText(pb, val, [cols[c]! + 1.2, ry + 1.5], fontSizeMm, { bold: isTotal });
      }
    }
  }
  return botY;
}

function emitContinuationTitleBlock(
  pb: PageBuilder,
  sheet: DrawingSheetDimensionsMm,
  tb: NormalizedTitleBlock,
  sheetNumber: number,
  sheetTotal: number,
  subtitle: string,
  scaleLabel: string,
): void {
  const m = sheet.marginMm;
  const w = sheet.widthMm;
  const h = sheet.heightMm;
  pbRect(pb, pb.titleBlockContours, 's-frame', 0, 0, w, h, OUTER_STYLE);
  pbRect(pb, pb.titleBlockContours, 's-border', m, m, w - m, h - m, BORDER_STYLE);

  const tbW = Math.min(136, (w - 2 * m) * 0.48);
  const tbH = 26;
  const x0 = w - m - tbW;
  const x1 = w - m;
  const y0 = m;
  const y1 = m + tbH;
  const splitY = y0 + 13;
  const splitX = x0 + tbW * 0.62;

  pbRect(pb, pb.titleBlockContours, 's-tb', x0, y0, x1, y1, BORDER_STYLE);
  pbLine(pb, pb.titleBlockContours, 's-tb-h', [x0, splitY], [x1, splitY], THIN_STYLE);
  pbLine(pb, pb.titleBlockContours, 's-tb-v', [splitX, y0], [splitX, y1], THIN_STYLE);

  pbText(pb, `${tb.title} — ${subtitle}`, [x0 + 2.0, splitY + 4.5], 2.8, { bold: true });
  pbText(pb, `PART NO: ${tb.partNumber} | MATERIAL: ${tb.material}`, [x0 + 2.0, y0 + 6.5], 2.0);
  pbText(pb, `DATE: ${tb.dateIso}${tb.author.length > 0 ? ` | BY: ${tb.author}` : ''}`, [x0 + 2.0, y0 + 2.0], 1.85);
  pbText(pb, `REV: ${tb.revision} | SCALE ${scaleLabel}`, [splitX + 2.0, splitY + 5.0], 2.1, { bold: true });
  pbText(pb, `SHEET ${String(sheetNumber)} OF ${String(sheetTotal)}`, [splitX + 2.0, y0 + 5.0], 2.2, { bold: true });
}

function buildScheduleSheet2(
  sheet: DrawingSheetDimensionsMm,
  tb: NormalizedTitleBlock,
  options: MultiSheetTechnicalDrawingOptions,
  sheetNumber: number,
  sheetTotal: number,
  chordTolMm: number,
): {
  readonly artifact: DrawingSheetPageArtifact;
  readonly pdfPage: Pdf14PageSpec;
  readonly forbiddenCncTokens: readonly string[];
} {
  const pb = createPageBuilder();
  emitContinuationTitleBlock(pb, sheet, tb, sheetNumber, sheetTotal, 'DRO HOLE TABLE & SCHEDULES', 'N/A');

  const m = sheet.marginMm;
  const contentX = m + 6;
  const contentW = sheet.widthMm - 2 * m - 12;
  let cursorY = sheet.heightMm - m - 6;

  const extraLayers: Layer2D[] = [];
  const forbiddenTokens: string[] = [];

  if (options.droHoleTable !== undefined && options.droHoleTable.enabled) {
    const droRes = renderBridgeportDroHoleTable(
      options.droHoleTable,
      [contentX, cursorY],
      contentW,
      options.precisionProfile,
    );
    extraLayers.push(...droRes.layers);
    pb.annotations.push(...droRes.annotations);
    pb.pdfPaths.push(...droRes.pdfPaths);
    pb.pdfFills.push(...droRes.pdfFills);
    pb.pdfTexts.push(...droRes.pdfTexts);
    forbiddenTokens.push(...droRes.forbiddenCncTokens);

    const droRows = options.droHoleTable.holes.length + 1;
    const bcRows = options.droHoleTable.boltCircles?.length ?? 0;
    const warnRows = Math.max(1, droRes.travelWarnings.length);
    cursorY -= 14 + droRows * 5.4 + (bcRows + warnRows) * 4.5 + 8;
  }

  const fosFrames = (options.featureControlFrames ?? []).filter((f) => f.featureOfSize !== undefined);
  if (fosFrames.length > 0 && cursorY > m + 54) {
    pbText(pb, 'GD&T VIRTUAL CONDITION & MMC/LMC BONUS INSPECTION SUMMARY (EQ-INT-012)', [contentX, cursorY - 3.5], 2.3, {
      bold: true,
      color: COLOR_DIM,
    });
    const unit = options.displayUnit ?? 'mm';
    const gdtRows: (readonly string[])[] = fosFrames.map((f) => {
      const vc = computeGdtVirtualCondition(f);
      return [
        f.id,
        f.characteristic.toUpperCase(),
        `${formatGdtToleranceValue(f.toleranceMm, options.precisionProfile, unit)} ${f.modifier ?? 'RFS'}`,
        formatGdtToleranceValue(vc.mmcSizeMm, options.precisionProfile, unit),
        formatGdtToleranceValue(vc.virtualConditionMm, options.precisionProfile, unit),
        formatGdtToleranceValue(vc.maxBonusToleranceMm, options.precisionProfile, unit),
      ];
    });
    cursorY =
      emitSimpleGridTable(
        pb,
        pb.gdtContours,
        'gdt-vc',
        contentX,
        cursorY - 6.5,
        contentW,
        5.2,
        [0, 0.16, 0.34, 0.52, 0.68, 0.84, 1.0],
        ['FCF ID', 'CONTROL', 'STATED TOL', 'MMC SIZE', 'VIRTUAL COND', 'MAX BONUS'],
        gdtRows,
        1.8,
      ) - 8;
  }

  const bomRows: readonly DrawingBomRow[] = options.bomRows ?? [];
  if (bomRows.length > 0 && cursorY > m + 42) {
    pbText(pb, 'BILL OF MATERIALS (A-07)', [contentX, cursorY - 3.5], 2.3, { bold: true });
    let totalQty = 0;
    let totalMass = 0;
    let hasMass = false;
    const rows: (readonly string[])[] = bomRows.map((row) => {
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
    rows.push(['', '', 'TOTAL', '', String(totalQty), hasMass ? formatFixedNumber(totalMass, 2) : '-']);
    cursorY =
      emitSimpleGridTable(
        pb,
        pb.bomContours,
        'bom2',
        contentX,
        cursorY - 6.5,
        contentW * 0.62,
        5.2,
        [0, 0.09, 0.30, 0.58, 0.77, 0.87, 1.0],
        ['ITEM', 'PART NO', 'DESCRIPTION', 'MATERIAL', 'QTY', 'MASS g'],
        rows,
        1.8,
      ) - 6;
  }

  const revisions: readonly DrawingRevisionRow[] = options.revisions ?? [];
  if (revisions.length > 0 && cursorY > m + 36) {
    pbText(pb, 'REVISION SCHEDULE', [contentX, cursorY - 3.5], 2.2, { bold: true });
    const revRows = revisions.map((r) => [r.rev, r.description, r.date, r.author]);
    emitSimpleGridTable(
      pb,
      pb.titleBlockContours,
      'rev2',
      contentX,
      cursorY - 6.5,
      contentW * 0.52,
      5.0,
      [0, 0.12, 0.62, 0.82, 1.0],
      ['REV', 'DESCRIPTION', 'DATE', 'BY'],
      revRows,
      1.75,
    );
  }

  const layers: Layer2D[] = [];
  if (pb.titleBlockContours.length > 0) {
    layers.push({
      operation: 'construction',
      name: 'TITLEBLOCK',
      contours: pb.titleBlockContours,
      strokeHexOverride: '#0D0D0D',
      dxfAciOverride: 7,
    });
  }
  for (const l of extraLayers) layers.push(l);
  if (pb.gdtContours.length > 0) {
    layers.push({
      operation: 'construction',
      name: GDT_LAYER_NAME,
      contours: pb.gdtContours,
      strokeHexOverride: '#14408C',
      dxfAciOverride: 5,
    });
  }
  if (pb.bomContours.length > 0) {
    layers.push({
      operation: 'construction',
      name: 'BOM',
      contours: pb.bomContours,
      strokeHexOverride: '#0D0D0D',
      dxfAciOverride: 7,
    });
  }

  const doc: Export2DDocument = {
    name: `${tb.partNumber}_${tb.title}_Sheet_${String(sheetNumber)}`,
    precisionProfile: options.precisionProfile,
    units: 'mm',
    bounds: { min: [0, 0], max: [sheet.widthMm, sheet.heightMm] },
    layers,
    annotations: pb.annotations,
  };

  const artifact = exportSheetPage(
    sheetNumber,
    sheetTotal,
    'DRO Hole Table & Schedules',
    sheet,
    doc,
  );
  const pdfPage: Pdf14PageSpec = {
    widthMm: sheet.widthMm,
    heightMm: sheet.heightMm,
    paths: pb.pdfPaths,
    fills: pb.pdfFills,
    texts: pb.pdfTexts,
    curveToleranceMm: chordTolMm,
  };

  return { artifact, pdfPage, forbiddenCncTokens: forbiddenTokens };
}

function transformCurve2D(curve: Curve2D, scale: number, shift: Vec2): Curve2D {
  const map = (p: Vec2): Vec2 => [shift[0] + p[0] * scale, shift[1] + p[1] * scale];
  switch (curve.kind) {
    case 'line':
      return { kind: 'line', start: map(curve.start), end: map(curve.end) };
    case 'arc':
      return {
        kind: 'arc',
        center: map(curve.center),
        radius: curve.radius * scale,
        startAngle: curve.startAngle,
        sweepAngle: curve.sweepAngle,
      };
    case 'circle':
      return { kind: 'circle', center: map(curve.center), radius: curve.radius * scale };
    case 'cubic-bezier':
      return {
        kind: 'cubic-bezier',
        p0: map(curve.p0),
        p1: map(curve.p1),
        p2: map(curve.p2),
        p3: map(curve.p3),
      };
    case 'bspline':
      return { ...curve, poles: curve.poles.map(map) };
    case 'polyline':
      return { kind: 'polyline', points: curve.points.map(map), closed: curve.closed };
  }
}

function curveBounds(curve: Curve2D): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const pts = discretizeCurve(curve, 0.5);
  for (const p of pts) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }
  return { minX, minY, maxX, maxY };
}

function emitRegistrationCrosshair(
  pb: PageBuilder,
  center: Vec2,
  label: string,
): void {
  const half = 0.5 * TILE_REGISTRATION_CROSSHAIR_SIZE_MM; // exact 2.5 mm each side -> 5.0 mm total span!
  pbLine(pb, pb.centermarkContours, 'tile-xh', [center[0] - half, center[1]], [center[0] + half, center[1]], CROSSHAIR_STYLE);
  pbLine(pb, pb.centermarkContours, 'tile-xv', [center[0], center[1] - half], [center[0], center[1] + half], CROSSHAIR_STYLE);
  pb.nextId += 1;
  const ring: Curve2D = { kind: 'circle', center, radius: 1.5 };
  pb.centermarkContours.push({
    id: `tile-xr:${String(pb.nextId)}`,
    role: 'open',
    closed: true,
    nestingDepth: 0,
    curves: [ring],
  });
  pb.pdfPaths.push({ curves: [ring], style: CROSSHAIR_STYLE });
  pbText(pb, label, [center[0] + half + 1.0, center[1] - 0.8], 1.7, { color: COLOR_CENTERLINE });
}

function buildTiled1To1Pack(
  primary: TechnicalDrawingArtifact,
  tb: NormalizedTitleBlock,
  options: MultiSheetTechnicalDrawingOptions,
  chordTolMm: number,
): {
  readonly sheets: readonly DrawingSheetPageArtifact[];
  readonly pdfPages: readonly Pdf14PageSpec[];
} {
  const sheet = primary.sheet;
  const m = sheet.marginMm;
  const overlap = options.tileOverlapMm ?? DEFAULT_TILE_OVERLAP_MM;
  const printableW = sheet.widthMm - 2 * m;
  const printableH = sheet.heightMm - 2 * m - TILE_FOOTER_HEIGHT_MM;

  const visLayer = primary.document2D.layers.find((l) => l.name === 'VISIBLE');
  const invScale = 1 / primary.resolvedScale;
  const partCurves1to1: Curve2D[] = [];
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const contour of visLayer?.contours ?? []) {
    for (const cv of contour.curves) {
      const unscaled = transformCurve2D(cv, invScale, [0, 0]);
      partCurves1to1.push(unscaled);
      const b = curveBounds(unscaled);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = printableW;
    maxY = printableH;
  }

  const partW = Math.max(1e-3, maxX - minX);
  const partH = Math.max(1e-3, maxY - minY);
  const grid = computeTileGridLayout(partW, partH, printableW, printableH, overlap);

  const sheets: DrawingSheetPageArtifact[] = [];
  const pdfPages: Pdf14PageSpec[] = [];
  const visibleStyle: PdfStrokeStyle = { widthMm: 0.35, color: COLOR_BLACK };
  const halfOverlap = Math.max(2.5, 0.5 * overlap);

  for (let iy = 0; iy < grid.ny; iy += 1) {
    for (let ix = 0; ix < grid.nx; ix += 1) {
      const sheetNumber = iy * grid.nx + ix + 1;
      const pb = createPageBuilder();
      const tileOriginModelX = minX + ix * grid.stepXMm;
      const tileOriginModelY = minY + iy * grid.stepYMm;
      const shiftX = m - tileOriginModelX;
      const shiftY = m + TILE_FOOTER_HEIGHT_MM - tileOriginModelY;

      pbRect(pb, pb.titleBlockContours, 't-frame', 0, 0, sheet.widthMm, sheet.heightMm, OUTER_STYLE);
      pbRect(pb, pb.titleBlockContours, 't-border', m, m, sheet.widthMm - m, sheet.heightMm - m, BORDER_STYLE);
      pbLine(
        pb,
        pb.titleBlockContours,
        't-footer-sep',
        [m, m + TILE_FOOTER_HEIGHT_MM],
        [sheet.widthMm - m, m + TILE_FOOTER_HEIGHT_MM],
        THIN_STYLE,
      );

      const tileContours: Contour2D[] = [];
      const clipMinX = m - 1e-3;
      const clipMaxX = m + printableW + 1e-3;
      const clipMinY = m + TILE_FOOTER_HEIGHT_MM - 1e-3;
      const clipMaxY = sheet.heightMm - m + 1e-3;

      for (const cv of partCurves1to1) {
        const mapped = transformCurve2D(cv, 1, [shiftX, shiftY]);
        const b = curveBounds(mapped);
        if (b.maxX < clipMinX || b.minX > clipMaxX || b.maxY < clipMinY || b.minY > clipMaxY) {
          continue;
        }
        pb.nextId += 1;
        tileContours.push({
          id: `tile-vis-${String(sheetNumber)}:${String(pb.nextId)}`,
          role: 'open',
          closed: mapped.kind === 'circle' || (mapped.kind === 'polyline' && mapped.closed),
          nestingDepth: 0,
          curves: [mapped],
        });
        pb.pdfPaths.push({ curves: [mapped], style: visibleStyle });
      }

      // Exact 5.0 mm registration crosshairs at all 4 shared tile corners (<= 1e-9 mm alignment!)
      const regMinX = m + halfOverlap;
      const regMaxX = m + printableW - halfOverlap;
      const regMinY = m + TILE_FOOTER_HEIGHT_MM + halfOverlap;
      const regMaxY = sheet.heightMm - m - halfOverlap;
      emitRegistrationCrosshair(pb, [regMinX, regMinY], `R${String(iy + 1)}C${String(ix + 1)}-BL`);
      emitRegistrationCrosshair(pb, [regMaxX, regMinY], `R${String(iy + 1)}C${String(ix + 1)}-BR`);
      emitRegistrationCrosshair(pb, [regMinX, regMaxY], `R${String(iy + 1)}C${String(ix + 1)}-TL`);
      emitRegistrationCrosshair(pb, [regMaxX, regMaxY], `R${String(iy + 1)}C${String(ix + 1)}-TR`);

      // Compact sheet-index grid highlighting active tile (ix, iy)
      const gridCellW = Math.min(6.0, 24 / grid.nx);
      const gridCellH = Math.min(4.5, 12 / grid.ny);
      const gridX0 = sheet.widthMm - m - grid.nx * gridCellW - 4;
      const gridY0 = m + 3;
      for (let gy = 0; gy < grid.ny; gy += 1) {
        for (let gx = 0; gx < grid.nx; gx += 1) {
          const cx0 = gridX0 + gx * gridCellW;
          const cy0 = gridY0 + gy * gridCellH;
          pbRect(pb, pb.titleBlockContours, 't-idx', cx0, cy0, cx0 + gridCellW, cy0 + gridCellH, THIN_STYLE);
          if (gx === ix && gy === iy) {
            pb.pdfFills.push({
              pointsMm: [
                [cx0 + 0.5, cy0 + 0.5],
                [cx0 + gridCellW - 0.5, cy0 + 0.5],
                [cx0 + gridCellW - 0.5, cy0 + gridCellH - 0.5],
                [cx0 + 0.5, cy0 + gridCellH - 0.5],
              ],
              fillColor: COLOR_DIM,
            });
          }
        }
      }

      pbText(
        pb,
        `${tb.title} — 1:1 TILED PATTERN R${String(iy + 1)}C${String(ix + 1)} (OVERLAP ${formatFixedNumber(overlap, 1)} mm)`,
        [m + 4, m + 10.5],
        2.6,
        { bold: true },
      );
      pbText(
        pb,
        `PART NO: ${tb.partNumber} | REV: ${tb.revision} | SCALE 1:1 | SHEET ${String(sheetNumber)} OF ${String(grid.totalTiles)}`,
        [m + 4, m + 4.0],
        2.1,
      );

      const layers: Layer2D[] = [];
      if (tileContours.length > 0) {
        layers.push({ operation: 'cut', name: 'VISIBLE', contours: tileContours });
      }
      layers.push({
        operation: 'construction',
        name: CENTERMARK_LAYER_NAME,
        contours: pb.centermarkContours,
        strokeHexOverride: '#A61F1F',
        dxfAciOverride: 1,
      });
      layers.push({
        operation: 'construction',
        name: 'TITLEBLOCK',
        contours: pb.titleBlockContours,
        strokeHexOverride: '#0D0D0D',
        dxfAciOverride: 7,
      });

      const doc: Export2DDocument = {
        name: `${tb.partNumber}_Tile_R${String(iy + 1)}C${String(ix + 1)}`,
        precisionProfile: options.precisionProfile,
        units: 'mm',
        bounds: { min: [0, 0], max: [sheet.widthMm, sheet.heightMm] },
        layers,
        annotations: pb.annotations,
      };
      sheets.push(
        exportSheetPage(
          sheetNumber,
          grid.totalTiles,
          `Tile R${String(iy + 1)}C${String(ix + 1)} (1:1)`,
          sheet,
          doc,
        ),
      );
      pdfPages.push({
        widthMm: sheet.widthMm,
        heightMm: sheet.heightMm,
        paths: pb.pdfPaths,
        fills: pb.pdfFills,
        texts: pb.pdfTexts,
        curveToleranceMm: chordTolMm,
      });
    }
  }

  return { sheets, pdfPages };
}

/**
 * Compose a deterministic multi-sheet 1:1 technical drawing pack (`EQ-INT-013`, `K-08`):
 * - `'single'`: Sheet 1 w/ GD&T FCFs, Datum Triangles, centermarks, and hole tags (`1`-page PDF)
 * - `'auto'` / `'multi-sheet'`: Sheet 1 views + GD&T + hole tags (`SHEET 1 OF 2`), Sheet 2 Bridgeport DRO Hole Coordinate Table + BOM/Revisions (`SHEET 2 OF 2`)
 * - `'tiled-1to1'`: 1:1 tiled pattern pack with exact `5.0 mm` registration crosshairs & sheet-index grid.
 */
export function composeMultiSheetTechnicalDrawing(
  primary: TechnicalDrawingArtifact,
  options: MultiSheetTechnicalDrawingOptions,
  viewTransforms?: Readonly<Record<string, PlacedViewTransform>>,
): MultiSheetTechnicalDrawingArtifact {
  const mode: MultiSheetDrawingMode = options.sheetMode ?? 'auto';
  if (mode !== 'auto' && mode !== 'single' && mode !== 'multi-sheet' && mode !== 'tiled-1to1') {
    throw new RangeError(`Unsupported multi-sheet drawing mode: "${String(mode)}".`);
  }

  const tb = normalizeTitleBlock(options.titleBlock);
  const chordTolMm = getCurveApproxToleranceMm(options.precisionProfile);
  const datums = options.datums ?? [];
  const frames = options.featureControlFrames ?? [];
  const droSpec = options.droHoleTable;
  const droHoleCount = droSpec !== undefined && droSpec.enabled ? droSpec.holes.length : 0;
  const boltCircleCount = droSpec !== undefined && droSpec.enabled ? (droSpec.boltCircles?.length ?? 0) : 0;

  if (mode === 'tiled-1to1') {
    const tiled = buildTiled1To1Pack(primary, tb, options, chordTolMm);
    const multiPagePdfBytes = writeMultiPageVectorPdf14({
      title: `${tb.partNumber} - ${tb.title} (1:1 Tiled Pack)`,
      author: tb.author,
      subject: `SJ Cad 1:1 Tiled Pattern Pack (${String(tiled.sheets.length)} Sheets)`,
      pages: tiled.pdfPages,
      curveToleranceMm: chordTolMm,
    });
    return {
      sheetCount: tiled.sheets.length,
      primary,
      sheets: tiled.sheets,
      gdtFrameCount: 0,
      datumFeatureCount: 0,
      droHoleCount: 0,
      boltCircleCount: 0,
      forbiddenCncTokenCount: 0,
      multiPagePdfBytes,
    };
  }

  const needsSheet2 =
    mode === 'multi-sheet' ||
    (mode === 'auto' &&
      (droHoleCount > 0 || (options.bomRows?.length ?? 0) > 6 || (options.revisions?.length ?? 0) > 4));
  const sheetTotal = needsSheet2 ? 2 : 1;

  const resolvedTransforms = viewTransforms ?? inferViewTransformsFromPrimary(primary);
  const overlay = buildGdtSheetOverlay({
    precisionProfile: options.precisionProfile,
    displayUnit: options.displayUnit ?? primary.displayUnit,
    datums,
    featureControlFrames: frames,
    droHoleTable: droSpec,
    viewTransforms: resolvedTransforms,
  });

  // Sheet 1: base primary layers (VISIBLE untouched!) + strictly construction GD&T/CENTERMARK/HOLE_TABLE layers
  const basePdf = documentToBasePdfPrimitives(primary.document2D);
  const sheet1Layers: Layer2D[] = [...primary.document2D.layers, ...overlay.layers];
  const sheet1Annotations: TextAnnotation2D[] = [
    ...updateSheetNumberAnnotations(primary.document2D.annotations ?? [], 1, sheetTotal),
    ...overlay.annotations,
  ];
  const sheet1PdfPaths: PdfPathPrimitive[] = [...basePdf.paths, ...overlay.pdfPaths];
  const sheet1PdfFills: PdfPolygonFillPrimitive[] = [...overlay.pdfFills];
  const sheet1PdfTexts: PdfTextPrimitive[] = [
    ...basePdf.texts.map((t) =>
      /^SHEET\s+\d+\/\d+$/.test(t.text) ? { ...t, text: `SHEET 1/${String(sheetTotal)}` } : t,
    ),
    ...overlay.pdfTexts,
  ];

  const allForbiddenTokens: string[] = [...overlay.forbiddenCncTokens];

  // If forced 'single' mode with enabled DRO hole table, render compact table on Sheet 1 construction layer
  if (!needsSheet2 && droSpec !== undefined && droSpec.enabled && droSpec.holes.length > 0) {
    const m = primary.sheet.marginMm;
    const compactW = Math.min(200, (primary.sheet.widthMm - 2 * m) * 0.55);
    const droRes = renderBridgeportDroHoleTable(
      droSpec,
      [m + 6, primary.sheet.heightMm - m - 6],
      compactW,
      options.precisionProfile,
    );
    const existingHoleIdx = sheet1Layers.findIndex((l) => l.name === HOLE_TABLE_LAYER_NAME);
    const droLayer = droRes.layers[0];
    if (droLayer !== undefined) {
      if (existingHoleIdx >= 0) {
        const prev = sheet1Layers[existingHoleIdx]!;
        sheet1Layers[existingHoleIdx] = {
          ...prev,
          contours: [...prev.contours, ...droLayer.contours],
        };
      } else {
        sheet1Layers.push(droLayer);
      }
    }
    sheet1Annotations.push(...droRes.annotations);
    sheet1PdfPaths.push(...droRes.pdfPaths);
    sheet1PdfFills.push(...droRes.pdfFills);
    sheet1PdfTexts.push(...droRes.pdfTexts);
    allForbiddenTokens.push(...droRes.forbiddenCncTokens);
  }

  const sheet1Doc: Export2DDocument = {
    ...primary.document2D,
    layers: sheet1Layers,
    annotations: sheet1Annotations,
  };
  const sheet1Artifact = exportSheetPage(
    1,
    sheetTotal,
    'Primary Orthographic Views & GD&T',
    primary.sheet,
    sheet1Doc,
  );
  const sheet1PdfPage: Pdf14PageSpec = {
    widthMm: primary.sheet.widthMm,
    heightMm: primary.sheet.heightMm,
    paths: sheet1PdfPaths,
    fills: sheet1PdfFills,
    texts: sheet1PdfTexts,
    curveToleranceMm: chordTolMm,
  };

  const sheets: DrawingSheetPageArtifact[] = [sheet1Artifact];
  const pdfPages: Pdf14PageSpec[] = [sheet1PdfPage];

  if (needsSheet2) {
    const s2 = buildScheduleSheet2(primary.sheet, tb, options, 2, sheetTotal, chordTolMm);
    sheets.push(s2.artifact);
    pdfPages.push(s2.pdfPage);
    allForbiddenTokens.push(...s2.forbiddenCncTokens);
  }

  const multiPagePdfBytes = writeMultiPageVectorPdf14({
    title: `${tb.partNumber} - ${tb.title}`,
    author: tb.author,
    subject: `SJ Cad Technical Drawing (${primary.sheet.format} ${primary.sheet.orientation}, ${String(sheetTotal)} Sheet${sheetTotal > 1 ? 's' : ''})`,
    pages: pdfPages,
    curveToleranceMm: chordTolMm,
  });

  return {
    sheetCount: sheets.length,
    primary,
    sheets,
    gdtFrameCount: frames.length,
    datumFeatureCount: datums.length,
    droHoleCount,
    boltCircleCount,
    forbiddenCncTokenCount: allForbiddenTokens.length,
    multiPagePdfBytes,
  };
}
