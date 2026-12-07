import type { PrecisionProfileId, Vec2, Vec3 } from '@sjcad/kernel';
import {
  BRIDGEPORT_SERIES_I_TRAVEL_MM,
  findForbiddenCncCodeTokens,
  type DroBoltCircleSummary,
  type DroHoleTableEntry,
} from '../3d/setup-sheet.js';
import {
  formatFixedNumber,
  type Contour2D,
  type Curve2D,
  type Layer2D,
  type TextAnnotation2D,
} from './export-2d-ir.js';
import type {
  PdfPathPrimitive,
  PdfPolygonFillPrimitive,
  PdfRgbColor,
  PdfStrokeStyle,
  PdfTextPrimitive,
} from './pdf-writer.js';
import {
  DRAWING_MM_PER_INCH,
  getDrawingDisplayDecimals,
  type DrawingDisplayUnit,
} from './technical-drawing-schema.js';

/** Canonical ISO 1101 / ASME Y14.5 geometric characteristic symbols supported in Wave 19. */
export type GdtCharacteristicId =
  | 'flatness'
  | 'perpendicularity'
  | 'parallelism'
  | 'concentricity'
  | 'position'
  | 'circular-runout'
  | 'total-runout';

export type GdtMaterialModifier = 'RFS' | 'MMC' | 'LMC';

export interface GdtDatumRef {
  /** Single uppercase ISO 1101 datum letter excluding I, O, Q (e.g. 'A', 'B', 'C'). */
  readonly label: string;
  readonly modifier?: GdtMaterialModifier | undefined;
}

export interface GdtDatumFeatureSpec {
  readonly id: string;
  readonly label: string;
  readonly viewId: string;
  /** Attachment point on feature outline/extension line in raw 2D view model coordinates (mm). */
  readonly anchorModelMm: Vec2;
  /** Outward unit normal for datum stem & filled equilateral triangle in view 2D coordinates. */
  readonly stemDirection: Vec2;
  readonly stemLengthSheetMm?: number | undefined;
}

export interface GdtFeatureOfSizeSpec {
  readonly kind: 'internal-hole' | 'external-shaft';
  readonly nominalMm: number;
  readonly upperDevMm: number;
  readonly lowerDevMm: number;
  readonly actualMm?: number | undefined;
}

export interface GdtFeatureControlFrameSpec {
  readonly id: string;
  readonly viewId: string;
  readonly characteristic: GdtCharacteristicId;
  /** Stated geometric tolerance zone width/diameter in canonical mm (> 0). */
  readonly toleranceMm: number;
  /** True for cylindrical tolerance zone (renders Ø prefix before tolerance). */
  readonly diameterZone?: boolean | undefined;
  /** Material condition modifier (default 'RFS'; MMC/LMC valid on features of size only). */
  readonly modifier?: GdtMaterialModifier | undefined;
  /** Ordered primary / secondary / tertiary datum references (max 3; forbidden on flatness!). */
  readonly datums?: readonly GdtDatumRef[] | undefined;
  /** Leader target point on controlled feature in raw 2D view model coordinates (mm). */
  readonly anchorModelMm: Vec2;
  /** Optional explicit box offset from anchor in sheet mm (defaults to deterministic lane). */
  readonly offsetSheetMm?: Vec2 | undefined;
  /** Optional feature-of-size bounds for closed-form Virtual Condition / bonus audit (EQ-INT-012). */
  readonly featureOfSize?: GdtFeatureOfSizeSpec | undefined;
}

export interface GdtVirtualConditionResult {
  readonly mmcSizeMm: number;
  readonly lmcSizeMm: number;
  readonly virtualConditionMm: number;
  readonly maxBonusToleranceMm: number;
  readonly effectiveToleranceAtActualMm: number | null;
}

export interface DrawingDroHoleTableSpec {
  readonly enabled: boolean;
  readonly datumLabel: string;
  readonly datumOriginMm: Vec3;
  readonly machineClass: string;
  readonly displayUnit: DrawingDisplayUnit;
  readonly holes: readonly DroHoleTableEntry[];
  readonly boltCircles?: readonly DroBoltCircleSummary[] | undefined;
  readonly travelWarnings?: readonly string[] | undefined;
  /** Tag view ID where numbered hole balloons ('H1', 'H2', ...) are placed (default 'top' or 'front'). */
  readonly tagViewId?: string | undefined;
}

export interface PlacedViewTransform {
  readonly originSheetMm: Vec2;
  readonly viewScale: number;
}

export interface GdtVectorResult {
  readonly layers: readonly Layer2D[];
  readonly annotations: readonly TextAnnotation2D[];
  readonly pdfPaths: readonly PdfPathPrimitive[];
  readonly pdfFills: readonly PdfPolygonFillPrimitive[];
  readonly pdfTexts: readonly PdfTextPrimitive[];
  readonly forbiddenCncTokens: readonly string[];
  readonly travelWarnings: readonly string[];
  readonly tableText: string;
}

/** Supported ISO 1101 / ASME Y14.5 characteristic identifiers. */
export const GDT_CHARACTERISTIC_IDS: readonly GdtCharacteristicId[] = Object.freeze([
  'flatness',
  'perpendicularity',
  'parallelism',
  'concentricity',
  'position',
  'circular-runout',
  'total-runout',
]);

/** Valid ISO 1101 / ASME Y14.5 single uppercase datum letters (excluding I, O, Q). */
export const GDT_VALID_DATUM_LETTER_RE = /^[A-HJ-NPR-Z]$/;

/** Standard ISO 1101 FCF compartment height in sheet mm. */
export const GDT_FCF_HEIGHT_MM = 6.0;

/** Equilateral filled Datum Feature Triangle base width in sheet mm. */
export const GDT_DATUM_TRIANGLE_BASE_MM = 3.2;

/** Equilateral filled Datum Feature Triangle altitude in sheet mm (`3.2 * sqrt(3) / 2`). */
export const GDT_DATUM_TRIANGLE_HEIGHT_MM = (GDT_DATUM_TRIANGLE_BASE_MM * Math.sqrt(3)) / 2;

export const GDT_LAYER_NAME = 'GDT';
export const CENTERMARK_LAYER_NAME = 'CENTERMARK';
export const HOLE_TABLE_LAYER_NAME = 'HOLE_TABLE';

const COLOR_GDT: PdfRgbColor = Object.freeze({ r: 0.08, g: 0.25, b: 0.55 });
const COLOR_CENTERMARK: PdfRgbColor = Object.freeze({ r: 0.65, g: 0.12, b: 0.12 });
const COLOR_TABLE: PdfRgbColor = Object.freeze({ r: 0.05, g: 0.05, b: 0.05 });
const COLOR_WARNING: PdfRgbColor = Object.freeze({ r: 0.72, g: 0.12, b: 0.08 });

const GDT_STYLE: PdfStrokeStyle = Object.freeze({ widthMm: 0.2, color: COLOR_GDT });
const GDT_THIN_STYLE: PdfStrokeStyle = Object.freeze({ widthMm: 0.16, color: COLOR_GDT });
const CENTERMARK_STYLE: PdfStrokeStyle = Object.freeze({ widthMm: 0.14, color: COLOR_CENTERMARK });
const PCD_STYLE: PdfStrokeStyle = Object.freeze({
  widthMm: 0.14,
  color: COLOR_CENTERMARK,
  dashPatternMm: [3.5, 1.0, 0.8, 1.0],
});
const TABLE_BORDER_STYLE: PdfStrokeStyle = Object.freeze({ widthMm: 0.28, color: COLOR_TABLE });
const TABLE_THIN_STYLE: PdfStrokeStyle = Object.freeze({ widthMm: 0.16, color: COLOR_TABLE });

function assertFiniteVec2(name: string, pt: Vec2): void {
  if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
    throw new RangeError(`${name} must contain finite 2D coordinates.`);
  }
}

function assertValidModifier(label: string, modifier: GdtMaterialModifier): void {
  if (modifier !== 'RFS' && modifier !== 'MMC' && modifier !== 'LMC') {
    throw new RangeError(`${label} must be 'RFS', 'MMC', or 'LMC', received "${String(modifier)}".`);
  }
}

/** Validate a single ISO 1101 / ASME Y14.5 datum letter (A..Z excluding forbidden I, O, Q). */
export function validateGdtDatumLetter(label: string): string {
  if (!GDT_VALID_DATUM_LETTER_RE.test(label)) {
    throw new RangeError(
      `Invalid ISO 1101 datum letter "${label}" (must be single uppercase A-Z excluding I, O, Q).`,
    );
  }
  return label;
}

/** Validate a Datum Feature Triangle attachment specification. */
export function validateGdtDatumFeature(datum: GdtDatumFeatureSpec): void {
  if (datum.id.trim().length === 0 || datum.viewId.trim().length === 0) {
    throw new RangeError('GdtDatumFeatureSpec id and viewId must be non-empty.');
  }
  validateGdtDatumLetter(datum.label);
  assertFiniteVec2(`datum(${datum.id}).anchorModelMm`, datum.anchorModelMm);
  assertFiniteVec2(`datum(${datum.id}).stemDirection`, datum.stemDirection);
  const dirLen = Math.hypot(datum.stemDirection[0], datum.stemDirection[1]);
  if (dirLen <= 1e-12) {
    throw new RangeError(`datum(${datum.id}).stemDirection must be a non-zero vector.`);
  }
  if (
    datum.stemLengthSheetMm !== undefined &&
    (!Number.isFinite(datum.stemLengthSheetMm) || datum.stemLengthSheetMm <= 0)
  ) {
    throw new RangeError(
      `datum(${datum.id}).stemLengthSheetMm must be positive finite, received ${String(datum.stemLengthSheetMm)}.`,
    );
  }
}

/**
 * Strictly validate an ISO 1101 / ASME Y14.5 Feature Control Frame (`EQ-INT-012`),
 * throwing `RangeError` on any normative grammar violation.
 */
export function validateGdtFeatureControlFrame(
  frame: GdtFeatureControlFrameSpec,
  definedDatumLabels?: ReadonlySet<string>,
): void {
  if (frame.id.trim().length === 0 || frame.viewId.trim().length === 0) {
    throw new RangeError('GdtFeatureControlFrameSpec id and viewId must be non-empty.');
  }
  if (!GDT_CHARACTERISTIC_IDS.includes(frame.characteristic)) {
    throw new RangeError(`Unsupported GD&T characteristic "${String(frame.characteristic)}".`);
  }
  if (!Number.isFinite(frame.toleranceMm) || frame.toleranceMm <= 0) {
    throw new RangeError(
      `GD&T frame(${frame.id}).toleranceMm must be positive finite, received ${String(frame.toleranceMm)}.`,
    );
  }
  const modifier: GdtMaterialModifier = frame.modifier ?? 'RFS';
  assertValidModifier(`GD&T frame(${frame.id}).modifier`, modifier);
  assertFiniteVec2(`GD&T frame(${frame.id}).anchorModelMm`, frame.anchorModelMm);
  if (frame.offsetSheetMm !== undefined) {
    assertFiniteVec2(`GD&T frame(${frame.id}).offsetSheetMm`, frame.offsetSheetMm);
  }

  const datums = frame.datums ?? [];
  if (datums.length > 3) {
    throw new RangeError(
      `GD&T frame(${frame.id}) may reference at most 3 datums (primary/secondary/tertiary), received ${String(datums.length)}.`,
    );
  }

  const seenDatums = new Set<string>();
  for (const d of datums) {
    validateGdtDatumLetter(d.label);
    if (seenDatums.has(d.label)) {
      throw new RangeError(`GD&T frame(${frame.id}) contains duplicate datum reference "${d.label}".`);
    }
    seenDatums.add(d.label);
    if (d.modifier !== undefined) {
      assertValidModifier(`GD&T frame(${frame.id}).datum(${d.label}).modifier`, d.modifier);
    }
    if (definedDatumLabels !== undefined && !definedDatumLabels.has(d.label)) {
      throw new RangeError(
        `GD&T frame(${frame.id}) references undefined datum "${d.label}".`,
      );
    }
  }

  if (frame.characteristic === 'flatness') {
    if (datums.length > 0) {
      throw new RangeError(
        `GD&T flatness frame(${frame.id}) is a form control and forbids datum references.`,
      );
    }
    if (frame.diameterZone === true) {
      throw new RangeError(
        `GD&T flatness frame(${frame.id}) forbids a cylindrical Ø tolerance zone.`,
      );
    }
    if (modifier !== 'RFS') {
      throw new RangeError(
        `GD&T flatness frame(${frame.id}) forbids MMC/LMC material condition modifiers.`,
      );
    }
  } else {
    if (datums.length === 0) {
      throw new RangeError(
        `GD&T ${frame.characteristic} frame(${frame.id}) requires at least one datum reference.`,
      );
    }
    if (frame.characteristic === 'concentricity' && frame.diameterZone === false) {
      throw new RangeError(
        `GD&T concentricity frame(${frame.id}) requires a cylindrical Ø tolerance zone.`,
      );
    }
    if (
      (frame.characteristic === 'circular-runout' || frame.characteristic === 'total-runout') &&
      modifier !== 'RFS'
    ) {
      throw new RangeError(
        `GD&T ${frame.characteristic} frame(${frame.id}) forbids MMC/LMC modifiers (ASME Y14.5 §12.4 / ISO 1101).`,
      );
    }
  }

  if (frame.featureOfSize !== undefined) {
    const fos = frame.featureOfSize;
    if (fos.kind !== 'internal-hole' && fos.kind !== 'external-shaft') {
      throw new RangeError(`Unsupported featureOfSize kind "${String(fos.kind)}".`);
    }
    if (
      !Number.isFinite(fos.nominalMm) ||
      fos.nominalMm <= 0 ||
      !Number.isFinite(fos.upperDevMm) ||
      !Number.isFinite(fos.lowerDevMm) ||
      fos.upperDevMm < fos.lowerDevMm
    ) {
      throw new RangeError(`GD&T frame(${frame.id}).featureOfSize has invalid size limits.`);
    }
    const dMin = fos.nominalMm + fos.lowerDevMm;
    const dMax = fos.nominalMm + fos.upperDevMm;
    if (dMin <= 0) {
      throw new RangeError(`GD&T frame(${frame.id}).featureOfSize minimum size must be > 0.`);
    }
    if (fos.actualMm !== undefined) {
      if (!Number.isFinite(fos.actualMm) || fos.actualMm < dMin - 1e-12 || fos.actualMm > dMax + 1e-12) {
        throw new RangeError(
          `GD&T frame(${frame.id}).featureOfSize.actualMm (${String(fos.actualMm)}) is outside limits [${String(dMin)}, ${String(dMax)}].`,
        );
      }
    }
  }
}

/**
 * Compute exact closed-form ASME Y14.5 / ISO 1101 Virtual Condition, MMC/LMC sizes,
 * max bonus tolerance, and effective tolerance at measured actual size (`EQ-INT-012`, <= 1e-12 mm).
 */
export function computeGdtVirtualCondition(
  frame: GdtFeatureControlFrameSpec,
): GdtVirtualConditionResult {
  validateGdtFeatureControlFrame(frame);
  const fos = frame.featureOfSize;
  if (fos === undefined) {
    throw new RangeError(
      `computeGdtVirtualCondition requires featureOfSize bounds on frame(${frame.id}).`,
    );
  }

  const dMin = fos.nominalMm + fos.lowerDevMm;
  const dMax = fos.nominalMm + fos.upperDevMm;
  const modifier: GdtMaterialModifier = frame.modifier ?? 'RFS';
  const isHole = fos.kind === 'internal-hole';
  const mmcSizeMm = isHole ? dMin : dMax;
  const lmcSizeMm = isHole ? dMax : dMin;

  let virtualConditionMm: number;
  if (isHole) {
    virtualConditionMm =
      modifier === 'LMC' ? lmcSizeMm + frame.toleranceMm : mmcSizeMm - frame.toleranceMm;
  } else {
    virtualConditionMm =
      modifier === 'LMC' ? lmcSizeMm - frame.toleranceMm : mmcSizeMm + frame.toleranceMm;
  }

  const maxBonusToleranceMm = modifier === 'RFS' ? 0 : dMax - dMin;
  let effectiveToleranceAtActualMm: number | null = null;
  if (fos.actualMm !== undefined) {
    const bonus =
      modifier === 'MMC'
        ? Math.abs(fos.actualMm - mmcSizeMm)
        : modifier === 'LMC'
          ? Math.abs(fos.actualMm - lmcSizeMm)
          : 0;
    effectiveToleranceAtActualMm = frame.toleranceMm + bonus;
  }

  return {
    mmcSizeMm,
    lmcSizeMm,
    virtualConditionMm,
    maxBonusToleranceMm,
    effectiveToleranceAtActualMm,
  };
}

/**
 * Compute exact MMC/LMC bonus tolerance at measured actual feature size (`EQ-INT-012`).
 * Returns `0` for RFS frames; requires `featureOfSize.actualMm` for MMC/LMC frames.
 */
export function computeGdtBonusToleranceMm(frame: GdtFeatureControlFrameSpec): number {
  const result = computeGdtVirtualCondition(frame);
  const modifier: GdtMaterialModifier = frame.modifier ?? 'RFS';
  if (modifier === 'RFS') {
    return 0;
  }
  if (result.effectiveToleranceAtActualMm === null) {
    throw new RangeError(
      `computeGdtBonusToleranceMm requires featureOfSize.actualMm for ${modifier} frame(${frame.id}).`,
    );
  }
  return result.effectiveToleranceAtActualMm - frame.toleranceMm;
}

/**
 * Format a canonical millimeter tolerance or coordinate for GD&T / DRO presentation
 * honoring horology (0.1 um), machining (1 um), and leather (0.05 mm) floors across mm / um / in (25.4 exact).
 */
export function formatGdtToleranceValue(
  valueMm: number,
  profile: PrecisionProfileId,
  unit: DrawingDisplayUnit,
): string {
  if (!Number.isFinite(valueMm)) {
    throw new RangeError(`formatGdtToleranceValue requires a finite number, received ${String(valueMm)}.`);
  }
  const decimals = getDrawingDisplayDecimals(profile, unit);
  if (unit === 'um') {
    return `${formatFixedNumber(valueMm * 1000, decimals)} µm`;
  }
  if (unit === 'in') {
    return `${formatFixedNumber(valueMm / DRAWING_MM_PER_INCH, decimals)}"`;
  }
  return formatFixedNumber(valueMm, decimals);
}

/** Pure-vector ISO 1101 characteristic icon strokes centered at `centerMm` (zero external font dependency). */
export function buildGdtCharacteristicIconCurves(
  characteristic: GdtCharacteristicId,
  centerMm: Vec2,
  cellSizeMm = GDT_FCF_HEIGHT_MM,
): readonly Curve2D[] {
  const [cx, cy] = centerMm;
  const r = cellSizeMm * 0.28;
  switch (characteristic) {
    case 'flatness': {
      const w = cellSizeMm * 0.32;
      const h = cellSizeMm * 0.16;
      const skew = cellSizeMm * 0.12;
      return [
        {
          kind: 'polyline',
          points: [
            [cx - w - skew * 0.5, cy - h],
            [cx + w - skew * 0.5, cy - h],
            [cx + w + skew * 0.5, cy + h],
            [cx - w + skew * 0.5, cy + h],
          ],
          closed: true,
        },
      ];
    }
    case 'perpendicularity':
      return [
        { kind: 'line', start: [cx - r, cy - r * 0.85], end: [cx + r, cy - r * 0.85] },
        { kind: 'line', start: [cx, cy - r * 0.85], end: [cx, cy + r * 0.9] },
      ];
    case 'parallelism': {
      const dx = r * 0.45;
      const sep = r * 0.45;
      return [
        { kind: 'line', start: [cx - sep - dx, cy - r * 0.85], end: [cx - sep + dx, cy + r * 0.85] },
        { kind: 'line', start: [cx + sep - dx, cy - r * 0.85], end: [cx + sep + dx, cy + r * 0.85] },
      ];
    }
    case 'concentricity':
      return [
        { kind: 'circle', center: [cx, cy], radius: r },
        { kind: 'circle', center: [cx, cy], radius: r * 0.5 },
      ];
    case 'position':
      return [
        { kind: 'circle', center: [cx, cy], radius: r * 0.72 },
        { kind: 'line', start: [cx - r * 1.15, cy], end: [cx + r * 1.15, cy] },
        { kind: 'line', start: [cx, cy - r * 1.15], end: [cx, cy + r * 1.15] },
      ];
    case 'circular-runout': {
      const x0 = cx - r * 0.75;
      const y0 = cy - r * 0.85;
      const x1 = cx + r * 0.75;
      const y1 = cy + r * 0.85;
      return [
        { kind: 'line', start: [x0, y0], end: [x1, y1] },
        { kind: 'line', start: [x1, y1], end: [x1 - r * 0.5, y1 - r * 0.12] },
        { kind: 'line', start: [x1, y1], end: [x1 - r * 0.12, y1 - r * 0.55] },
      ];
    }
    case 'total-runout': {
      const s = r * 0.55;
      const y0 = cy - r * 0.8;
      const y1 = cy + r * 0.8;
      const x0a = cx - s - r * 0.45;
      const x1a = cx - s + r * 0.55;
      const x0b = cx + s - r * 0.55;
      const x1b = cx + s + r * 0.45;
      return [
        { kind: 'line', start: [x0a, y0], end: [x0b, y0] },
        { kind: 'line', start: [x0a, y0], end: [x1a, y1] },
        { kind: 'line', start: [x1a, y1], end: [x1a - r * 0.4, y1 - r * 0.12] },
        { kind: 'line', start: [x1a, y1], end: [x1a - r * 0.1, y1 - r * 0.45] },
        { kind: 'line', start: [x0b, y0], end: [x1b, y1] },
        { kind: 'line', start: [x1b, y1], end: [x1b - r * 0.4, y1 - r * 0.12] },
        { kind: 'line', start: [x1b, y1], end: [x1b - r * 0.1, y1 - r * 0.45] },
      ];
    }
  }
}

/** Pure-vector Ø diameter symbol strokes centered at `centerMm`. */
export function buildDiameterSymbolCurves(centerMm: Vec2, sizeMm = 2.6): readonly Curve2D[] {
  const [cx, cy] = centerMm;
  const r = sizeMm * 0.38;
  const d = r * 1.15;
  return [
    { kind: 'circle', center: [cx, cy], radius: r },
    { kind: 'line', start: [cx - d * 0.65, cy - d], end: [cx + d * 0.65, cy + d] },
  ];
}

/** Pure-vector circled Ⓜ (MMC) or Ⓛ (LMC) modifier strokes centered at `centerMm` (empty for RFS). */
export function buildMaterialModifierCurves(
  modifier: GdtMaterialModifier,
  centerMm: Vec2,
  sizeMm = 3.0,
): readonly Curve2D[] {
  if (modifier === 'RFS') return [];
  const [cx, cy] = centerMm;
  const r = sizeMm * 0.48;
  const s = r * 0.52;
  if (modifier === 'MMC') {
    return [
      { kind: 'circle', center: [cx, cy], radius: r },
      {
        kind: 'polyline',
        points: [
          [cx - s, cy - s],
          [cx - s, cy + s],
          [cx, cy - s * 0.15],
          [cx + s, cy + s],
          [cx + s, cy - s],
        ],
        closed: false,
      },
    ];
  }
  return [
    { kind: 'circle', center: [cx, cy], radius: r },
    {
      kind: 'polyline',
      points: [
        [cx - s * 0.7, cy + s],
        [cx - s * 0.7, cy - s],
        [cx + s * 0.85, cy - s],
      ],
      closed: false,
    },
  ];
}

/**
 * Compute exact filled equilateral Datum Feature Triangle vertices
 * (`base = 3.2 mm`, `height = 3.2 * sqrt(3) / 2`) flush on the anchor edge and pointing along `unitStemDir`.
 */
export function buildDatumTrianglePolygon(
  anchorSheetMm: Vec2,
  unitStemDir: Vec2,
): readonly [Vec2, Vec2, Vec2] {
  const [ux, uy] = unitStemDir;
  const px = -uy;
  const py = ux;
  const halfBase = 0.5 * GDT_DATUM_TRIANGLE_BASE_MM;
  const h = GDT_DATUM_TRIANGLE_HEIGHT_MM;
  return [
    [anchorSheetMm[0] - px * halfBase, anchorSheetMm[1] - py * halfBase],
    [anchorSheetMm[0] + px * halfBase, anchorSheetMm[1] + py * halfBase],
    [anchorSheetMm[0] + ux * h, anchorSheetMm[1] + uy * h],
  ];
}

function makeArrowheadPolygon(tip: Vec2, dirIntoTip: Vec2): readonly [Vec2, Vec2, Vec2] {
  const len = 2.4;
  const hw = 0.6;
  const bx = tip[0] - dirIntoTip[0] * len;
  const by = tip[1] - dirIntoTip[1] * len;
  const px = -dirIntoTip[1] * hw;
  const py = dirIntoTip[0] * hw;
  return [tip, [bx + px, by + py], [bx - px, by - py]];
}

interface InternalCollector {
  readonly gdtContours: Contour2D[];
  readonly centermarkContours: Contour2D[];
  readonly holeTableContours: Contour2D[];
  readonly annotations: TextAnnotation2D[];
  readonly pdfPaths: PdfPathPrimitive[];
  readonly pdfFills: PdfPolygonFillPrimitive[];
  readonly pdfTexts: PdfTextPrimitive[];
  nextId: number;
}

function createCollector(): InternalCollector {
  return {
    gdtContours: [],
    centermarkContours: [],
    holeTableContours: [],
    annotations: [],
    pdfPaths: [],
    pdfFills: [],
    pdfTexts: [],
    nextId: 0,
  };
}

function pushCurves(
  c: InternalCollector,
  bucket: Contour2D[],
  prefix: string,
  curves: readonly Curve2D[],
  style: PdfStrokeStyle,
  closed = false,
): void {
  for (const curve of curves) {
    c.nextId += 1;
    bucket.push({
      id: `${prefix}:${String(c.nextId)}`,
      role: 'open',
      closed: closed || curve.kind === 'circle' || (curve.kind === 'polyline' && curve.closed),
      nestingDepth: 0,
      curves: [curve],
    });
    c.pdfPaths.push({ curves: [curve], style });
  }
}

function pushRect(
  c: InternalCollector,
  bucket: Contour2D[],
  prefix: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  style: PdfStrokeStyle,
): void {
  pushCurves(
    c,
    bucket,
    prefix,
    [
      { kind: 'line', start: [x0, y0], end: [x1, y0] },
      { kind: 'line', start: [x1, y0], end: [x1, y1] },
      { kind: 'line', start: [x1, y1], end: [x0, y1] },
      { kind: 'line', start: [x0, y1], end: [x0, y0] },
    ],
    style,
  );
}

function pushText(
  c: InternalCollector,
  text: string,
  positionMm: Vec2,
  fontSizeMm: number,
  opts?: {
    readonly bold?: boolean | undefined;
    readonly align?: 'left' | 'center' | 'right' | undefined;
    readonly color?: PdfRgbColor | undefined;
  },
): void {
  c.annotations.push({
    text,
    position: positionMm,
    heightMm: fontSizeMm,
    operation: 'construction',
  });
  c.pdfTexts.push({
    text,
    positionMm,
    fontSizeMm,
    ...(opts?.bold !== undefined ? { bold: opts.bold } : {}),
    ...(opts?.align !== undefined ? { align: opts.align } : {}),
    ...(opts?.color !== undefined ? { color: opts.color } : {}),
  });
}

function emitDatumFeature(
  c: InternalCollector,
  datum: GdtDatumFeatureSpec,
  anchorSheetMm: Vec2,
): void {
  const dirLen = Math.hypot(datum.stemDirection[0], datum.stemDirection[1]);
  const ux = datum.stemDirection[0] / dirLen;
  const uy = datum.stemDirection[1] / dirLen;
  const stemLen = datum.stemLengthSheetMm ?? 8.0;
  const tri = buildDatumTrianglePolygon(anchorSheetMm, [ux, uy]);
  const apex = tri[2];
  const stemEnd: Vec2 = [
    anchorSheetMm[0] + ux * (GDT_DATUM_TRIANGLE_HEIGHT_MM + stemLen),
    anchorSheetMm[1] + uy * (GDT_DATUM_TRIANGLE_HEIGHT_MM + stemLen),
  ];

  // Filled equilateral triangle (both PDF fill and closed construction contour)
  c.pdfFills.push({ pointsMm: tri, fillColor: COLOR_GDT });
  pushCurves(
    c,
    c.gdtContours,
    `datum-tri-${datum.label}`,
    [{ kind: 'polyline', points: tri, closed: true }],
    GDT_THIN_STYLE,
    true,
  );

  // Stem line from triangle apex to datum box edge
  pushCurves(
    c,
    c.gdtContours,
    `datum-stem-${datum.label}`,
    [{ kind: 'line', start: apex, end: stemEnd }],
    GDT_STYLE,
  );

  const boxSize = GDT_FCF_HEIGHT_MM;
  const halfBox = 0.5 * boxSize;
  const boxCenter: Vec2 = [stemEnd[0] + ux * halfBox, stemEnd[1] + uy * halfBox];
  pushRect(
    c,
    c.gdtContours,
    `datum-box-${datum.label}`,
    boxCenter[0] - halfBox,
    boxCenter[1] - halfBox,
    boxCenter[0] + halfBox,
    boxCenter[1] + halfBox,
    GDT_STYLE,
  );
  pushText(c, datum.label, [boxCenter[0], boxCenter[1] - 1.1], 3.0, {
    bold: true,
    align: 'center',
    color: COLOR_GDT,
  });
}

function emitFeatureControlFrame(
  c: InternalCollector,
  frame: GdtFeatureControlFrameSpec,
  anchorSheetMm: Vec2,
  laneIndex: number,
  profile: PrecisionProfileId,
  unit: DrawingDisplayUnit,
): void {
  const h = GDT_FCF_HEIGHT_MM;
  const modifier: GdtMaterialModifier = frame.modifier ?? 'RFS';
  const showDia = frame.diameterZone ?? frame.characteristic === 'concentricity';
  const tolStr = formatGdtToleranceValue(frame.toleranceMm, profile, unit);
  const datums = frame.datums ?? [];

  const iconW = h;
  const tolTextW = Math.max(10.0, tolStr.length * 1.85 + 2.5);
  const diaW = showDia ? 3.2 : 0;
  const modW = modifier !== 'RFS' ? 3.8 : 0;
  const tolCellW = 1.5 + diaW + tolTextW + modW + 1.0;
  const datumCellWidths = datums.map((d) =>
    d.modifier !== undefined && d.modifier !== 'RFS' ? 9.5 : h,
  );
  const totalW = iconW + tolCellW + datumCellWidths.reduce((s, w) => s + w, 0);

  const offset: Vec2 = frame.offsetSheetMm ?? [10.0, 10.0 + laneIndex * (h + 2.5)];
  const boxX0 = anchorSheetMm[0] + offset[0];
  const boxY0 = anchorSheetMm[1] + offset[1];
  const boxYMid = boxY0 + 0.5 * h;

  // Leader with filled arrowhead pointing to anchorSheetMm
  const attachX = offset[0] >= 0 ? boxX0 : boxX0 + totalW;
  const kneeX = offset[0] >= 0 ? boxX0 - 3.5 : boxX0 + totalW + 3.5;
  const knee: Vec2 = [kneeX, boxYMid];
  pushCurves(
    c,
    c.gdtContours,
    `fcf-ldr-${frame.id}`,
    [
      { kind: 'line', start: anchorSheetMm, end: knee },
      { kind: 'line', start: knee, end: [attachX, boxYMid] },
    ],
    GDT_THIN_STYLE,
  );
  const ldx = anchorSheetMm[0] - knee[0];
  const ldy = anchorSheetMm[1] - knee[1];
  const lLen = Math.hypot(ldx, ldy);
  const dirIntoTip: Vec2 = lLen > 1e-9 ? [ldx / lLen, ldy / lLen] : [-1, 0];
  c.pdfFills.push({ pointsMm: makeArrowheadPolygon(anchorSheetMm, dirIntoTip), fillColor: COLOR_GDT });

  // Outer FCF rectangle & compartment dividers
  pushRect(c, c.gdtContours, `fcf-box-${frame.id}`, boxX0, boxY0, boxX0 + totalW, boxY0 + h, GDT_STYLE);
  let cursorX = boxX0 + iconW;
  pushCurves(
    c,
    c.gdtContours,
    `fcf-div-${frame.id}`,
    [{ kind: 'line', start: [cursorX, boxY0], end: [cursorX, boxY0 + h] }],
    GDT_STYLE,
  );
  // Characteristic vector icon in Compartment 1
  pushCurves(
    c,
    c.gdtContours,
    `fcf-icon-${frame.id}`,
    buildGdtCharacteristicIconCurves(frame.characteristic, [boxX0 + 0.5 * iconW, boxYMid], h),
    GDT_STYLE,
  );

  // Compartment 2: optional Ø + tolerance value + optional Ⓜ/Ⓛ
  let innerX = cursorX + 1.5;
  if (showDia) {
    pushCurves(
      c,
      c.gdtContours,
      `fcf-dia-${frame.id}`,
      buildDiameterSymbolCurves([innerX + 1.2, boxYMid], 2.5),
      GDT_THIN_STYLE,
    );
    innerX += diaW;
  }
  pushText(c, tolStr, [innerX + 0.5 * tolTextW, boxYMid - 0.95], 2.5, {
    align: 'center',
    color: COLOR_GDT,
  });
  innerX += tolTextW;
  if (modifier !== 'RFS') {
    pushCurves(
      c,
      c.gdtContours,
      `fcf-mod-${frame.id}`,
      buildMaterialModifierCurves(modifier, [innerX + 1.8, boxYMid], 3.1),
      GDT_THIN_STYLE,
    );
  }

  cursorX += tolCellW;
  for (let i = 0; i < datums.length; i += 1) {
    const d = datums[i]!;
    const dw = datumCellWidths[i]!;
    pushCurves(
      c,
      c.gdtContours,
      `fcf-ddiv-${frame.id}`,
      [{ kind: 'line', start: [cursorX, boxY0], end: [cursorX, boxY0 + h] }],
      GDT_STYLE,
    );
    const hasMod = d.modifier !== undefined && d.modifier !== 'RFS';
    const textX = hasMod ? cursorX + 2.8 : cursorX + 0.5 * dw;
    pushText(c, d.label, [textX, boxYMid - 1.0], 2.7, {
      bold: true,
      align: 'center',
      color: COLOR_GDT,
    });
    if (hasMod) {
      pushCurves(
        c,
        c.gdtContours,
        `fcf-dmod-${frame.id}`,
        buildMaterialModifierCurves(d.modifier!, [cursorX + 6.9, boxYMid], 3.0),
        GDT_THIN_STYLE,
      );
    }
    cursorX += dw;
  }
}

/**
 * Evaluate Bridgeport Series I (`762 x 305 x 406 mm`) travel limits and reject any forbidden
 * CNC G/M-code tokens on manual knee-mill DRO hole tables (`OR-04`, `H15-T4` Trap #3).
 */
export function validateDroHoleTableSpec(spec: DrawingDroHoleTableSpec): readonly string[] {
  const textsToAudit: string[] = [spec.datumLabel, spec.machineClass];
  for (const w of spec.travelWarnings ?? []) textsToAudit.push(w);
  for (const h of spec.holes) {
    if (h.holeId.trim().length === 0) {
      throw new RangeError('DRO hole entry holeId must be non-empty.');
    }
    if (!Number.isFinite(h.xMm) || !Number.isFinite(h.yMm) || !Number.isFinite(h.diameterMm) || h.diameterMm <= 0) {
      throw new RangeError(`DRO hole "${h.holeId}" has invalid numeric coordinates or diameter.`);
    }
    textsToAudit.push(h.holeId, h.callout);
    if (h.notes !== null) textsToAudit.push(h.notes);
  }
  const combinedAudit = textsToAudit.join(' | ');
  const forbidden = findForbiddenCncCodeTokens(combinedAudit);
  if (forbidden.length > 0) {
    throw new RangeError(
      `Bridgeport manual DRO hole table forbids CNC G/M-code tokens (${forbidden.join(', ')}).`,
    );
  }

  const warnings: string[] = [...(spec.travelWarnings ?? [])];
  if (spec.holes.length > 0) {
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    let maxDepth = 0;
    for (const h of spec.holes) {
      if (h.xMm < minX) minX = h.xMm;
      if (h.xMm > maxX) maxX = h.xMm;
      if (h.yMm < minY) minY = h.yMm;
      if (h.yMm > maxY) maxY = h.yMm;
      if (h.depthMm > maxDepth) maxDepth = h.depthMm;
    }
    const spanX = Math.max(maxX - minX, Math.abs(maxX), Math.abs(minX));
    const spanY = Math.max(maxY - minY, Math.abs(maxY), Math.abs(minY));
    const addIfMissing = (axis: string, value: number, limit: number): void => {
      if (value > limit && !warnings.some((w) => w.includes(`${axis}-travel`))) {
        warnings.push(
          `Hole ${axis}-travel (${value.toFixed(1)} mm) exceeds Bridgeport Series I ${axis}-travel (${String(limit)} mm) — requires secondary setup.`,
        );
      }
    };
    addIfMissing('X', spanX, BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm);
    addIfMissing('Y', spanY, BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm);
    addIfMissing('Z', maxDepth, BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm);
  }
  return warnings;
}

/**
 * Emit pure-vector Bridgeport Series I DRO Hole Coordinate Table + Bolt-Circle PCD summary
 * strictly on `construction` layer `HOLE_TABLE` (0 CNC G/M-codes, 0 `cut` leakage).
 */
export function renderBridgeportDroHoleTable(
  spec: DrawingDroHoleTableSpec,
  originSheetMm: Vec2,
  tableWidthMm: number,
  profile: PrecisionProfileId,
): GdtVectorResult {
  const travelWarnings = validateDroHoleTableSpec(spec);
  const c = createCollector();
  const unit = spec.displayUnit;
  const decimalsPrimary = getDrawingDisplayDecimals(profile, unit);
  const decimalsIn = getDrawingDisplayDecimals(profile, 'in');
  const decimalsMm = getDrawingDisplayDecimals(profile, 'mm');

  const fmtPrimary = (mm: number): string =>
    unit === 'um'
      ? formatFixedNumber(mm * 1000, decimalsPrimary)
      : unit === 'in'
        ? formatFixedNumber(mm / DRAWING_MM_PER_INCH, decimalsPrimary)
        : formatFixedNumber(mm, decimalsPrimary);
  const altUnitLabel = unit === 'in' ? 'mm' : 'in';
  const fmtAlt = (mm: number): string =>
    unit === 'in'
      ? formatFixedNumber(mm, decimalsMm)
      : formatFixedNumber(mm / DRAWING_MM_PER_INCH, decimalsIn);
  const unitLabel = unit === 'um' ? 'µm' : unit;

  const headers: readonly string[] = [
    'ID',
    `X (${unitLabel})`,
    `Y (${unitLabel})`,
    `X (${altUnitLabel})`,
    `Y (${altUnitLabel})`,
    `Ø (${unitLabel})`,
    'DEPTH',
    'CALLOUT',
  ];
  const colFractions: readonly number[] = [0, 0.08, 0.20, 0.32, 0.44, 0.56, 0.68, 0.78, 1.0];

  const rows: readonly (readonly string[])[] = spec.holes.map((h) => [
    h.holeId,
    fmtPrimary(h.xMm),
    fmtPrimary(h.yMm),
    fmtAlt(h.xMm),
    fmtAlt(h.yMm),
    fmtPrimary(h.diameterMm),
    h.through ? 'THRU' : `${fmtPrimary(h.depthMm)}`,
    h.callout,
  ]);

  const rowH = 5.4;
  const headerBannerH = 11.0;
  const x0 = originSheetMm[0];
  const topY = originSheetMm[1];
  const titleText = `BRIDGEPORT SERIES I MANUAL DRO HOLE COORDINATE TABLE — ${spec.datumLabel}`;
  const subText = `${spec.machineClass} | ORIGIN (${formatFixedNumber(spec.datumOriginMm[0], decimalsMm)}, ${formatFixedNumber(spec.datumOriginMm[1], decimalsMm)}, ${formatFixedNumber(spec.datumOriginMm[2], decimalsMm)}) mm | TRAVEL LIMIT ${String(BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm)}x${String(BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm)}x${String(BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm)} mm`;

  pushText(c, titleText, [x0 + 1.5, topY - 4.0], 2.7, { bold: true, color: COLOR_TABLE });
  pushText(c, subText, [x0 + 1.5, topY - 8.4], 1.9, { color: COLOR_TABLE });

  const tableTopY = topY - headerBannerH;
  const totalRows = rows.length + 1;
  const tableBotY = tableTopY - totalRows * rowH;

  pushRect(c, c.holeTableContours, 'dro-box', x0, tableBotY, x0 + tableWidthMm, tableTopY, TABLE_BORDER_STYLE);
  const cols = colFractions.map((f) => x0 + f * tableWidthMm);
  for (let col = 1; col < cols.length - 1; col += 1) {
    pushCurves(
      c,
      c.holeTableContours,
      'dro-col',
      [{ kind: 'line', start: [cols[col]!, tableBotY], end: [cols[col]!, tableTopY] }],
      TABLE_THIN_STYLE,
    );
  }

  const hdrY = tableTopY - rowH;
  pushCurves(
    c,
    c.holeTableContours,
    'dro-hdr',
    [{ kind: 'line', start: [x0, hdrY], end: [x0 + tableWidthMm, hdrY] }],
    TABLE_BORDER_STYLE,
  );
  for (let col = 0; col < headers.length; col += 1) {
    pushText(c, headers[col]!, [cols[col]! + 1.2, hdrY + 1.6], 1.85, { bold: true, color: COLOR_TABLE });
  }

  for (let r = 0; r < rows.length; r += 1) {
    const ry = hdrY - (r + 1) * rowH;
    if (r < rows.length - 1) {
      pushCurves(
        c,
        c.holeTableContours,
        'dro-row',
        [{ kind: 'line', start: [x0, ry], end: [x0 + tableWidthMm, ry] }],
        TABLE_THIN_STYLE,
      );
    }
    const cells = rows[r]!;
    for (let col = 0; col < cells.length; col += 1) {
      pushText(c, cells[col]!, [cols[col]! + 1.2, ry + 1.6], 1.85, { color: COLOR_TABLE });
    }
  }

  let footerY = tableBotY - 4.5;
  const footerLines: string[] = [];
  for (const bc of spec.boltCircles ?? []) {
    const line = `BOLT CIRCLE ${bc.id}: PCD Ø${formatFixedNumber(bc.boltCircleDiameterMm, decimalsMm)} mm (${formatFixedNumber(bc.boltCircleDiameterMm / DRAWING_MM_PER_INCH, decimalsIn)} in), ${String(bc.holeCount)}x Ø${formatFixedNumber(bc.holeDiameterMm, decimalsMm)} mm @ (${formatFixedNumber(bc.centerXMm, decimalsMm)}, ${formatFixedNumber(bc.centerYMm, decimalsMm)}) mm`;
    footerLines.push(line);
    pushText(c, line, [x0 + 1.5, footerY], 1.9, { color: COLOR_GDT });
    footerY -= 4.2;
  }

  if (travelWarnings.length === 0) {
    const okLine = `BRIDGEPORT SERIES I TRAVEL CHECK (${String(BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm)}x${String(BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm)}x${String(BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm)} mm): WITHIN ENVELOPE`;
    footerLines.push(okLine);
    pushText(c, okLine, [x0 + 1.5, footerY], 1.9, { bold: true, color: COLOR_GDT });
  } else {
    for (const warn of travelWarnings) {
      const warnLine = `TRAVEL WARNING: ${warn}`;
      footerLines.push(warnLine);
      pushText(c, warnLine, [x0 + 1.5, footerY], 1.9, { bold: true, color: COLOR_WARNING });
      footerY -= 4.2;
    }
  }

  const tableText = [
    titleText,
    subText,
    headers.join(' | '),
    ...rows.map((r) => r.join(' | ')),
    ...footerLines,
  ].join('\n');
  const forbiddenCncTokens = findForbiddenCncCodeTokens(tableText);

  const layers: Layer2D[] =
    c.holeTableContours.length > 0
      ? [
          {
            operation: 'construction',
            name: HOLE_TABLE_LAYER_NAME,
            contours: c.holeTableContours,
            strokeHexOverride: '#0D0D0D',
            dxfAciOverride: 7,
          },
        ]
      : [];

  return {
    layers,
    annotations: c.annotations,
    pdfPaths: c.pdfPaths,
    pdfFills: c.pdfFills,
    pdfTexts: c.pdfTexts,
    forbiddenCncTokens,
    travelWarnings,
    tableText,
  };
}

/**
 * Validate and build all Sheet-1 GD&T Feature Control Frames, Datum Feature Triangles (`[A][B][C]`),
 * bolt-circle PCD centermarks, and numbered DRO hole-tag balloons strictly on `construction` layers
 * (`GDT`, `CENTERMARK`, `HOLE_TABLE` — 0 `cut` / `VISIBLE` layer leakage!).
 */
export function buildGdtSheetOverlay(input: {
  readonly precisionProfile: PrecisionProfileId;
  readonly displayUnit: DrawingDisplayUnit;
  readonly datums?: readonly GdtDatumFeatureSpec[] | undefined;
  readonly featureControlFrames?: readonly GdtFeatureControlFrameSpec[] | undefined;
  readonly droHoleTable?: DrawingDroHoleTableSpec | undefined;
  readonly viewTransforms: Readonly<Record<string, PlacedViewTransform>>;
}): GdtVectorResult {
  const datums = input.datums ?? [];
  const frames = input.featureControlFrames ?? [];
  const c = createCollector();

  const definedDatumLabels = new Set<string>();
  for (const d of datums) {
    validateGdtDatumFeature(d);
    definedDatumLabels.add(d.label);
  }
  const enforceDefined = definedDatumLabels.size > 0;
  for (const f of frames) {
    validateGdtFeatureControlFrame(f, enforceDefined ? definedDatumLabels : undefined);
  }

  const mapPoint = (viewId: string, modelPt: Vec2): Vec2 => {
    const tr = input.viewTransforms[viewId];
    if (tr === undefined) {
      return modelPt;
    }
    return [
      tr.originSheetMm[0] + modelPt[0] * tr.viewScale,
      tr.originSheetMm[1] + modelPt[1] * tr.viewScale,
    ];
  };

  for (const d of datums) {
    emitDatumFeature(c, d, mapPoint(d.viewId, d.anchorModelMm));
  }
  for (let i = 0; i < frames.length; i += 1) {
    const f = frames[i]!;
    emitFeatureControlFrame(
      c,
      f,
      mapPoint(f.viewId, f.anchorModelMm),
      i,
      input.precisionProfile,
      input.displayUnit,
    );
  }

  let travelWarnings: readonly string[] = [];
  let forbiddenCncTokens: readonly string[] = [];
  const tagTexts: string[] = [];

  if (input.droHoleTable !== undefined && input.droHoleTable.enabled) {
    travelWarnings = validateDroHoleTableSpec(input.droHoleTable);
    const tagViewId =
      input.droHoleTable.tagViewId ??
      (input.viewTransforms['top'] !== undefined ? 'top' : 'front');
    const tr = input.viewTransforms[tagViewId];
    const scale = tr?.viewScale ?? 1;
    const [ox, oy] = input.droHoleTable.datumOriginMm;

    // Bolt-circle PCD pitch circles + concentric centermarks strictly on CENTERMARK layer
    for (const bc of input.droHoleTable.boltCircles ?? []) {
      const centerModel: Vec2 = [ox + bc.centerXMm, oy + bc.centerYMm];
      const centerSheet = mapPoint(tagViewId, centerModel);
      const radiusSheet = 0.5 * bc.boltCircleDiameterMm * scale;
      if (radiusSheet > 1e-4) {
        pushCurves(
          c,
          c.centermarkContours,
          `pcd-ring-${bc.id}`,
          [{ kind: 'circle', center: centerSheet, radius: radiusSheet }],
          PCD_STYLE,
          true,
        );
      }
      const arm = Math.max(2.5, Math.min(6.0, radiusSheet * 0.25));
      pushCurves(
        c,
        c.centermarkContours,
        `pcd-cm-${bc.id}`,
        [
          { kind: 'line', start: [centerSheet[0] - arm, centerSheet[1]], end: [centerSheet[0] + arm, centerSheet[1]] },
          { kind: 'line', start: [centerSheet[0], centerSheet[1] - arm], end: [centerSheet[0], centerSheet[1] + arm] },
        ],
        CENTERMARK_STYLE,
      );
    }

    // Per-hole concentric centermarks (CENTERMARK) & numbered hole-tag balloons (HOLE_TABLE)
    for (let idx = 0; idx < input.droHoleTable.holes.length; idx += 1) {
      const hole = input.droHoleTable.holes[idx]!;
      const holeModel: Vec2 = [ox + hole.xMm, oy + hole.yMm];
      const holeSheet = mapPoint(tagViewId, holeModel);
      const holeR = Math.max(0.8, 0.5 * hole.diameterMm * scale);
      const cmArm = Math.max(2.0, holeR * 1.35);

      pushCurves(
        c,
        c.centermarkContours,
        `hole-cm-${hole.holeId}`,
        [
          { kind: 'line', start: [holeSheet[0] - cmArm, holeSheet[1]], end: [holeSheet[0] + cmArm, holeSheet[1]] },
          { kind: 'line', start: [holeSheet[0], holeSheet[1] - cmArm], end: [holeSheet[0], holeSheet[1] + cmArm] },
        ],
        CENTERMARK_STYLE,
      );

      const angle = ((idx % 4) * Math.PI) / 2 + Math.PI / 4;
      const leaderDist = Math.max(5.5, holeR + 4.0);
      const balloonR = 2.6;
      const balloonCenter: Vec2 = [
        holeSheet[0] + Math.cos(angle) * leaderDist,
        holeSheet[1] + Math.sin(angle) * leaderDist,
      ];
      const ldrEnd: Vec2 = [
        balloonCenter[0] - Math.cos(angle) * balloonR,
        balloonCenter[1] - Math.sin(angle) * balloonR,
      ];
      pushCurves(
        c,
        c.holeTableContours,
        `hole-tag-${hole.holeId}`,
        [
          { kind: 'line', start: holeSheet, end: ldrEnd },
          { kind: 'circle', center: balloonCenter, radius: balloonR },
        ],
        TABLE_THIN_STYLE,
      );
      pushText(c, hole.holeId, [balloonCenter[0], balloonCenter[1] - 0.8], 2.0, {
        bold: true,
        align: 'center',
        color: COLOR_TABLE,
      });
      tagTexts.push(hole.holeId);
    }

    forbiddenCncTokens = findForbiddenCncCodeTokens(tagTexts.join(' '));
  }

  const layers: Layer2D[] = [];
  if (c.gdtContours.length > 0) {
    layers.push({
      operation: 'construction',
      name: GDT_LAYER_NAME,
      contours: c.gdtContours,
      strokeHexOverride: '#14408C',
      dxfAciOverride: 5,
    });
  }
  if (c.centermarkContours.length > 0) {
    layers.push({
      operation: 'construction',
      name: CENTERMARK_LAYER_NAME,
      contours: c.centermarkContours,
      strokeHexOverride: '#A61F1F',
      dxfAciOverride: 1,
    });
  }
  if (c.holeTableContours.length > 0) {
    layers.push({
      operation: 'construction',
      name: HOLE_TABLE_LAYER_NAME,
      contours: c.holeTableContours,
      strokeHexOverride: '#0D0D0D',
      dxfAciOverride: 7,
    });
  }

  return {
    layers,
    annotations: c.annotations,
    pdfPaths: c.pdfPaths,
    pdfFills: c.pdfFills,
    pdfTexts: c.pdfTexts,
    forbiddenCncTokens,
    travelWarnings,
    tableText: tagTexts.join(' '),
  };
}
