import type { PrecisionProfileId, Vec2, Vec3 } from '@sjcad/kernel';
import { formatFixedNumber, type Export2DDocument } from './export-2d-ir.js';
import type { ProjectionAngleConvention, StandardViewName } from './hlr-projection.js';

export type DrawingSheetFormatId = 'ISO-A4' | 'ISO-A3' | 'ANSI-A' | 'ANSI-B';
export type DrawingSheetOrientation = 'landscape' | 'portrait';
export type DrawingDisplayUnit = 'mm' | 'um' | 'in';

export interface DrawingSheetDimensionsMm {
  readonly format: DrawingSheetFormatId;
  readonly orientation: DrawingSheetOrientation;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly marginMm: number;
}

/** Exact portrait [short, long] dimensions in canonical mm for supported sheet standards. */
export const DRAWING_SHEET_PORTRAIT_MM: Readonly<
  Record<DrawingSheetFormatId, readonly [number, number]>
> = Object.freeze({
  'ISO-A4': Object.freeze([210, 297] as const),
  'ISO-A3': Object.freeze([297, 420] as const),
  'ANSI-A': Object.freeze([215.9, 279.4] as const),
  'ANSI-B': Object.freeze([279.4, 431.8] as const),
});

/** ISO 5455 canonical engineering drawing scales (paperMm / modelMm). */
export const ISO_5455_SCALES: readonly number[] = Object.freeze([
  10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01,
]);

/** Deterministic fallback date stamp for K-08 byte-identical drawings (never Date.now()). */
export const DEFAULT_DRAWING_DATE_ISO = 'UNRELEASED';

/** Exact international inch in canonical millimeters. */
export const DRAWING_MM_PER_INCH = 25.4;

export interface SectionViewSpec {
  readonly label: string;
  readonly parentView: StandardViewName;
  /** Cutting plane origin in 3D canonical mm. */
  readonly planeOriginMm: Vec3;
  /** Cutting plane normal in 3D canonical mm (pointing toward discarded half-space; viewing direction = planeNormal). */
  readonly planeNormal: Vec3;
  /** Optional hatching pitch in sheet mm (default 3.0 mm; ISO 128-50 45 deg ANSI-31). */
  readonly hatchSpacingMm?: number | undefined;
  /** Hatch angle in degrees (default 45). */
  readonly hatchAngleDeg?: number | undefined;
}

export interface DetailViewSpec {
  readonly label: string;
  readonly parentView: StandardViewName;
  /** Center in parent view's raw 2D model coordinates (mm). */
  readonly centerModelMm: Vec2;
  /** Circular clip radius in parent view's raw 2D model coordinates (mm, > 0). */
  readonly radiusModelMm: number;
  /** Magnification multiplier relative to base sheet scale (default 2, e.g. 2x, 5x, 10x). */
  readonly scaleMultiplier?: number | undefined;
}

export type DrawingDimensionKind =
  | 'linear-h'
  | 'linear-v'
  | 'aligned'
  | 'diameter'
  | 'radius'
  | 'angular';

export type DrawingDimensionSide = 'top' | 'bottom' | 'left' | 'right';

export interface DrawingDimensionSpec {
  readonly id: string;
  readonly viewId: string;
  readonly kind: DrawingDimensionKind;
  /** Anchor points in raw 2D view model coordinates (canonical mm). */
  readonly p1ModelMm: Vec2;
  readonly p2ModelMm?: Vec2 | undefined;
  readonly centerModelMm?: Vec2 | undefined;
  /** Exact measured value in canonical mm (or radians for 'angular'). */
  readonly valueCanonical: number;
  /** Optional symmetric/asymmetric tolerance or ISO 286 fit callout (e.g. 'H7', '+0.015/-0.000'). */
  readonly toleranceText?: string | undefined;
  readonly prefix?: string | undefined;
  readonly side?: DrawingDimensionSide | undefined;
}

export interface DrawingTitleBlockSpec {
  readonly title: string;
  readonly partNumber: string;
  readonly revision: string;
  readonly material: string;
  readonly author?: string | undefined;
  /** Explicit caller string; defaults to deterministic 'UNRELEASED' (never Date.now()). */
  readonly dateIso?: string | undefined;
  readonly sheetNumber?: number | undefined;
  readonly sheetTotal?: number | undefined;
  readonly notes?: readonly string[] | undefined;
}

export interface NormalizedTitleBlock {
  readonly title: string;
  readonly partNumber: string;
  readonly revision: string;
  readonly material: string;
  readonly author: string;
  readonly dateIso: string;
  readonly sheetNumber: number;
  readonly sheetTotal: number;
  readonly notes: readonly string[];
}

export interface DrawingRevisionRow {
  readonly rev: string;
  readonly description: string;
  readonly date: string;
  readonly author: string;
}

/** Plain serializable BOM row compatible with @sjcad/assembly A-07 BOM (zero package coupling). */
export interface DrawingBomRow {
  readonly itemNumber: number;
  readonly partNumber: string;
  readonly description: string;
  readonly material: string;
  readonly quantity: number;
  readonly massGrams?: number | undefined;
}

export interface TechnicalDrawingOptions {
  readonly precisionProfile: PrecisionProfileId;
  readonly displayUnit?: DrawingDisplayUnit | undefined;
  readonly sheetFormat?: DrawingSheetFormatId | undefined;
  readonly orientation?: DrawingSheetOrientation | undefined;
  readonly projectionConvention?: ProjectionAngleConvention | undefined;
  /** Explicit scale (paperMm/modelMm) or 'auto' (largest ISO 5455 scale fitting all views + margins). */
  readonly scale?: number | 'auto' | undefined;
  readonly views?: readonly StandardViewName[] | undefined;
  readonly includeHiddenLines?: boolean | undefined;
  readonly includeCenterlines?: boolean | undefined;
  readonly autoDimensions?: boolean | undefined;
  readonly userDimensions?: readonly DrawingDimensionSpec[] | undefined;
  readonly sectionView?: SectionViewSpec | undefined;
  readonly detailView?: DetailViewSpec | undefined;
  readonly titleBlock: DrawingTitleBlockSpec;
  readonly revisions?: readonly DrawingRevisionRow[] | undefined;
  readonly bomRows?: readonly DrawingBomRow[] | undefined;
}

export interface TechnicalDrawingArtifact {
  readonly sheet: DrawingSheetDimensionsMm;
  readonly resolvedScale: number;
  readonly scaleLabel: string;
  readonly displayUnit: DrawingDisplayUnit;
  readonly projectionConvention: ProjectionAngleConvention;
  readonly viewCount: number;
  readonly dimensionCount: number;
  readonly sectionHatchLineCount: number;
  readonly bomRowCount: number;
  readonly document2D: Export2DDocument;
  readonly svg: string;
  readonly dxf: string;
  readonly pdfBytes: Uint8Array;
}

function assertFiniteVec2(name: string, pt: Vec2): void {
  if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
    throw new RangeError(`${name} must contain finite coordinates.`);
  }
}

function assertFiniteVec3(name: string, pt: Vec3): void {
  if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1]) || !Number.isFinite(pt[2])) {
    throw new RangeError(`${name} must contain finite coordinates.`);
  }
}

/** Resolve exact sheet dimensions in canonical mm for ISO A4/A3 or ANSI A/B. */
export function resolveDrawingSheetDimensions(
  format: DrawingSheetFormatId = 'ISO-A3',
  orientation: DrawingSheetOrientation = 'landscape',
  marginMm = 10,
): DrawingSheetDimensionsMm {
  const dims = DRAWING_SHEET_PORTRAIT_MM[format];
  if (dims === undefined) {
    throw new RangeError(`Unsupported drawing sheet format: ${String(format)}`);
  }
  if (orientation !== 'landscape' && orientation !== 'portrait') {
    throw new RangeError(`Unsupported sheet orientation: ${String(orientation)}`);
  }
  const widthMm = orientation === 'landscape' ? dims[1] : dims[0];
  const heightMm = orientation === 'landscape' ? dims[0] : dims[1];
  if (!Number.isFinite(marginMm) || marginMm <= 0 || 2 * marginMm >= Math.min(widthMm, heightMm)) {
    throw new RangeError(
      `Drawing sheet marginMm must be positive and less than half sheet extent, received ${String(marginMm)}`,
    );
  }
  return { format, orientation, widthMm, heightMm, marginMm };
}

/** Format a numeric paper/model scale into an ISO 5455 ratio label (e.g. '1:1', '2:1', '1:2'). */
export function formatDrawingScaleLabel(scale: number): string {
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new RangeError(`Drawing scale must be a positive finite number, received ${String(scale)}`);
  }
  const formatCompact = (value: number): string => {
    const roundedInt = Math.round(value);
    if (Math.abs(value - roundedInt) <= 1e-6) {
      return String(roundedInt);
    }
    return Number(value.toFixed(3)).toString();
  };
  if (scale >= 1 - 1e-9) {
    return `${formatCompact(scale)}:1`;
  }
  return `1:${formatCompact(1 / scale)}`;
}

/** Resolve display decimal places honoring horology (0.1 um), machining (1 um), and leather (0.01 mm) floors. */
export function getDrawingDisplayDecimals(
  profile: PrecisionProfileId,
  unit: DrawingDisplayUnit,
): number {
  if (unit === 'um') {
    return profile === 'horology' ? 1 : 0;
  }
  if (unit === 'in') {
    if (profile === 'horology') return 5;
    if (profile === 'machining') return 4;
    return 3;
  }
  if (profile === 'horology') return 4;
  if (profile === 'machining') return 3;
  return 2;
}

/**
 * Format a canonical mm (or radian for 'angular') dimension value into display text
 * preserving exact 25.4 mm/in conversion, active precision floor, and ISO 286 fit text.
 */
export function formatDrawingDimensionValue(
  valueCanonical: number,
  kind: DrawingDimensionKind,
  profile: PrecisionProfileId,
  unit: DrawingDisplayUnit,
  prefix?: string,
  toleranceText?: string,
): string {
  if (!Number.isFinite(valueCanonical)) {
    throw new RangeError(`Dimension value must be finite, received ${String(valueCanonical)}`);
  }
  const effectivePrefix =
    prefix !== undefined ? prefix : kind === 'diameter' ? 'Ø' : kind === 'radius' ? 'R' : '';
  let core: string;
  if (kind === 'angular') {
    const deg = (valueCanonical * 180) / Math.PI;
    core = `${formatFixedNumber(deg, 2)}°`;
  } else {
    const decimals = getDrawingDisplayDecimals(profile, unit);
    const scaled =
      unit === 'um'
        ? valueCanonical * 1000
        : unit === 'in'
          ? valueCanonical / DRAWING_MM_PER_INCH
          : valueCanonical;
    const suffix = unit === 'um' ? ' µm' : unit === 'in' ? '"' : '';
    core = `${formatFixedNumber(scaled, decimals)}${suffix}`;
  }
  const tol = toleranceText !== undefined && toleranceText.trim().length > 0 ? ` ${toleranceText.trim()}` : '';
  return `${effectivePrefix}${core}${tol}`;
}

/** Validate and normalize title-block metadata with deterministic 'UNRELEASED' date fallback (K-08). */
export function normalizeTitleBlock(tb: DrawingTitleBlockSpec): NormalizedTitleBlock {
  const title = tb.title.trim();
  const partNumber = tb.partNumber.trim();
  if (title.length === 0) {
    throw new RangeError('Title block title must be a non-empty string.');
  }
  if (partNumber.length === 0) {
    throw new RangeError('Title block partNumber must be a non-empty string.');
  }
  const sheetNumber = tb.sheetNumber ?? 1;
  const sheetTotal = tb.sheetTotal ?? Math.max(1, sheetNumber);
  if (
    !Number.isInteger(sheetNumber) ||
    !Number.isInteger(sheetTotal) ||
    sheetNumber < 1 ||
    sheetTotal < sheetNumber
  ) {
    throw new RangeError(
      `Invalid sheet numbering (${String(sheetNumber)} / ${String(sheetTotal)}).`,
    );
  }
  const dateIso =
    tb.dateIso !== undefined && tb.dateIso.trim().length > 0
      ? tb.dateIso.trim()
      : DEFAULT_DRAWING_DATE_ISO;
  return {
    title,
    partNumber,
    revision: tb.revision.trim() || 'A',
    material: tb.material.trim() || 'UNSPECIFIED',
    author: tb.author?.trim() ?? '',
    dateIso,
    sheetNumber,
    sheetTotal,
    notes: tb.notes !== undefined ? [...tb.notes] : [],
  };
}

/** Validate full TechnicalDrawingOptions before layout or B-Rep execution. */
export function validateTechnicalDrawingOptions(options: TechnicalDrawingOptions): void {
  const format = options.sheetFormat ?? 'ISO-A3';
  const orientation = options.orientation ?? 'landscape';
  resolveDrawingSheetDimensions(format, orientation);

  const unit = options.displayUnit ?? 'mm';
  if (unit !== 'mm' && unit !== 'um' && unit !== 'in') {
    throw new RangeError(`Unsupported displayUnit: ${String(unit)}`);
  }

  if (options.scale !== undefined && options.scale !== 'auto') {
    if (!Number.isFinite(options.scale) || options.scale <= 0) {
      throw new RangeError(
        `Drawing scale must be 'auto' or a positive finite number, received ${String(options.scale)}`,
      );
    }
  }

  normalizeTitleBlock(options.titleBlock);

  if (options.sectionView !== undefined) {
    const sec = options.sectionView;
    if (sec.label.trim().length === 0) {
      throw new RangeError('sectionView.label must be non-empty.');
    }
    assertFiniteVec3('sectionView.planeOriginMm', sec.planeOriginMm);
    assertFiniteVec3('sectionView.planeNormal', sec.planeNormal);
    const nLen = Math.hypot(sec.planeNormal[0], sec.planeNormal[1], sec.planeNormal[2]);
    if (nLen <= 1e-12) {
      throw new RangeError('sectionView.planeNormal must be a non-zero vector.');
    }
    if (
      sec.hatchSpacingMm !== undefined &&
      (!Number.isFinite(sec.hatchSpacingMm) || sec.hatchSpacingMm <= 0)
    ) {
      throw new RangeError(
        `sectionView.hatchSpacingMm must be positive finite, received ${String(sec.hatchSpacingMm)}`,
      );
    }
    if (sec.hatchAngleDeg !== undefined && !Number.isFinite(sec.hatchAngleDeg)) {
      throw new RangeError(
        `sectionView.hatchAngleDeg must be finite, received ${String(sec.hatchAngleDeg)}`,
      );
    }
  }

  if (options.detailView !== undefined) {
    const det = options.detailView;
    if (det.label.trim().length === 0) {
      throw new RangeError('detailView.label must be non-empty.');
    }
    assertFiniteVec2('detailView.centerModelMm', det.centerModelMm);
    if (!Number.isFinite(det.radiusModelMm) || det.radiusModelMm <= 0) {
      throw new RangeError(
        `detailView.radiusModelMm must be positive finite, received ${String(det.radiusModelMm)}`,
      );
    }
    if (
      det.scaleMultiplier !== undefined &&
      (!Number.isFinite(det.scaleMultiplier) || det.scaleMultiplier <= 0)
    ) {
      throw new RangeError(
        `detailView.scaleMultiplier must be positive finite, received ${String(det.scaleMultiplier)}`,
      );
    }
  }

  for (const dim of options.userDimensions ?? []) {
    if (dim.id.trim().length === 0 || dim.viewId.trim().length === 0) {
      throw new RangeError('DrawingDimensionSpec id and viewId must be non-empty.');
    }
    assertFiniteVec2(`dimension(${dim.id}).p1ModelMm`, dim.p1ModelMm);
    if (dim.p2ModelMm !== undefined) {
      assertFiniteVec2(`dimension(${dim.id}).p2ModelMm`, dim.p2ModelMm);
    }
    if (dim.centerModelMm !== undefined) {
      assertFiniteVec2(`dimension(${dim.id}).centerModelMm`, dim.centerModelMm);
    }
    if (!Number.isFinite(dim.valueCanonical) || dim.valueCanonical < 0) {
      throw new RangeError(
        `dimension(${dim.id}).valueCanonical must be non-negative finite, received ${String(dim.valueCanonical)}`,
      );
    }
  }

  for (const row of options.bomRows ?? []) {
    if (!Number.isInteger(row.itemNumber) || row.itemNumber < 1) {
      throw new RangeError(`BOM itemNumber must be a positive integer, received ${String(row.itemNumber)}`);
    }
    if (!Number.isFinite(row.quantity) || row.quantity <= 0) {
      throw new RangeError(`BOM quantity must be positive finite, received ${String(row.quantity)}`);
    }
    if (row.massGrams !== undefined && (!Number.isFinite(row.massGrams) || row.massGrams < 0)) {
      throw new RangeError(
        `BOM massGrams must be non-negative finite, received ${String(row.massGrams)}`,
      );
    }
  }
}
