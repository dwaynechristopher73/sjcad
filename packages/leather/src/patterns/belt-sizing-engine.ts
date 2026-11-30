/**
 * Global leather belt sizing, datum conversion, neutral-axis thickness & stretch
 * compensation, specialty belt preset library, and contoured frustum-arc engine.
 *
 * Pure headless TypeScript (zero DOM, Three.js, WebGL, or `occt-wasm` imports).
 * Canonical IEEE-754 double-precision millimeters (`mm`).
 *
 * Grounded in SJ Cad Leather Knowledge Base Volume 3 (`03-belt-sizing-and-sizes.md`)
 * and `OWNER-INPUTS.md` §3.2 (`OR-09`, `OR-10`).
 */

import { MM_PER_INCH } from '../stitch-line.js';
import {
  BELT_SIZE_ROWS_DATA,
  BELT_SIZING_NOTES_DATA,
  BELT_SPECIALTY_PRESETS_DATA,
  type BeltGlobalSizeRow,
  type BeltSizingNotesCatalog,
} from './belt-sizing-catalog-data.js';
import { LeatherPatternError } from './pattern-schema.js';

/** Canonical Trotec Speedy 400 laser-bed pass-through tiling threshold in mm (`OR-10`). */
export const DEFAULT_BELT_LASER_BED_LENGTH_MM = 1016.0;

/** Default US buckle-fold / chape allowance `F` (`2.0 in = 50.8 mm`). */
export const DEFAULT_US_BUCKLE_FOLD_MM = 2.0 * MM_PER_INCH;
/** Default EU buckle-fold / chape allowance `F` (`50.0 mm`). */
export const DEFAULT_EU_BUCKLE_FOLD_MM = 50.0;
/** Default US center-hole-to-tip extension `T` (`5.5 in = 139.7 mm`). */
export const DEFAULT_US_TIP_LENGTH_MM = 5.5 * MM_PER_INCH;
/** Default EU center-hole-to-tip extension `T` (`150.0 mm`). */
export const DEFAULT_EU_TIP_LENGTH_MM = 150.0;
/** Standard concealed-carry IWB holster girth allowance (`+2.0 in = 50.8 mm`). */
export const DEFAULT_IWB_HOLSTER_ALLOWANCE_MM = 2.0 * MM_PER_INCH;
/** Reference baseline single-ply dress belt thickness for stacked-ply delta reporting (mm). */
export const DEFAULT_BASELINE_DRESS_THICKNESS_MM = 3.2;

/** Four canonical global belt measurement datums (Volume 3 §2). */
export type BeltMeasurementDatum =
  | 'D1_buckle_fold_to_center'
  | 'D2_buckle_tip_to_center'
  | 'D3_end_to_end_overall'
  | 'D4_pant_waist_over_clothing';

/** Supported belt size systems for parametric blank generation. */
export type BeltBlankSizeSystem = 'US' | 'EU';

/** Global belt sizing demographic categories (Volume 3 §4). */
export type BeltSizeCategory = 'mens' | 'womens' | 'youth' | 'big-and-tall';

/** Global sizing units supported by the conversion matrix. */
export type GlobalBeltSizeUnit = 'US_in' | 'EU_cm' | 'UK_in' | 'JP_cm' | 'alpha';

/** Standardized global alpha belt size tiers. */
export type BeltAlphaSize = 'XXS' | 'XS' | 'S' | 'M' | 'L' | 'XL' | '2XL' | '3XL' | '4XL';

/** Complete specialty & technical belt preset identifiers (Volume 3 §8). */
export type BeltSpecialtyPresetId =
  | 'dress'
  | 'heavy-gun-iwb'
  | 'heavy-gun-owb'
  | 'sam-browne'
  | 'ranger'
  | 'h-buckle'
  | 'ratchet'
  | 'contoured';

/** Configuration specification for a specialty belt preset. */
export interface BeltSpecialtyPresetSpec {
  readonly id: BeltSpecialtyPresetId;
  readonly label: string;
  readonly defaultWidthMm: number;
  readonly defaultThicknessMm: number;
  readonly defaultBuckleFoldMm: number;
  readonly defaultTipLengthMm: number;
  readonly defaultHoleCount: number;
  readonly defaultHolePitchMm: number;
  readonly iwbHolsterAllowanceMm: number;
  readonly defaultStitchMarginMm: number;
  readonly ratchetTrackLengthMm?: number | undefined;
  readonly ratchetIncrementMm?: number | undefined;
  readonly taperedBilletWidthMm?: number | undefined;
  readonly defaultTorsoTaperAngleDeg?: number | undefined;
  readonly notes: string;
}

/** Options for converting a belt measurement between any two datums (`D1`–`D4`). */
export interface BeltDatumConversionOptions {
  readonly valueMm: number;
  readonly fromDatum: BeltMeasurementDatum;
  readonly toDatum: BeltMeasurementDatum;
  /** Distance from buckle inner fold to outer buckle tip/prong rest in mm (default `35.0 mm`). */
  readonly buckleExtensionMm?: number | undefined;
  /** Chape / buckle-fold turnback allowance `F` in mm (default `50.8 mm`). */
  readonly buckleFoldMm?: number | undefined;
  /** Center-hole to extreme tip extension `T` in mm (default `139.7 mm`). */
  readonly tipLengthMm?: number | undefined;
  /** Effective laminated belt thickness in mm for neutral-axis compensation (default `3.6 mm`). */
  readonly effectiveThicknessMm?: number | undefined;
  /** Composite neutral-axis factor `k` in `(0, 1)` (default `0.50`, giving `pi * t`). */
  readonly neutralAxisFactorK?: number | undefined;
  /** Optional holster / duty gear circumference allowance in mm (default `0`). */
  readonly carryAllowanceMm?: number | undefined;
}

/** Result of a datum-to-datum conversion with canonical `D1` anchor. */
export interface BeltDatumConversionResult {
  readonly inputMm: number;
  readonly fromDatum: BeltMeasurementDatum;
  readonly toDatum: BeltMeasurementDatum;
  readonly convertedMm: number;
  readonly canonicalD1Mm: number;
  readonly thicknessPenaltyMm: number;
}

/** Options for computing curved/contoured frustum-unroll belt geometry (Volume 3 §8.6). */
export interface ContouredBeltArcOptions {
  /** Belt neutral waist circumference (`D1` datum length `S`) in mm. */
  readonly waistCircumferenceMm: number;
  /** Total flat blank length `L` in mm. */
  readonly overallLengthMm: number;
  /** Strap width `W` in mm. */
  readonly widthMm: number;
  /** Torso half-cone taper angle `alpha` in degrees (typically `6°–18°`, default `10°`). */
  readonly torsoTaperAngleDeg: number;
}

/** Evaluated concentric circular-arc geometry for a contoured curved waist belt. */
export interface ContouredBeltArcResult {
  readonly torsoTaperAngleDeg: number;
  readonly waistRadiusMm: number;
  /** Exact frustum unroll centerline arc radius `R_unroll = r_waist / sin(alpha)` in mm. */
  readonly centerlineArcRadiusMm: number;
  /** Inner (upper waist) edge arc radius `R_unroll - W/2` in mm. */
  readonly innerEdgeRadiusMm: number;
  /** Outer (lower hip) edge arc radius `R_unroll + W/2` in mm. */
  readonly outerEdgeRadiusMm: number;
  /** Total angular sweep `phi = L / R_unroll` across the blank in radians. */
  readonly sweepAngleRad: number;
  /** Mid-span arch rise / camber `R_unroll * (1 - cos(phi / 2))` in mm. */
  readonly camberRiseMm: number;
}

/** Input specification for `computeBeltBlankLayout`. */
export interface BeltBlankLayoutSpec {
  readonly sizeSystem?: BeltBlankSizeSystem | undefined;
  /** Nominal size in US inches (`20–64`) or EU cm (`50–160`). Required unless `measuredDatumLengthMm` is given. */
  readonly nominalSize?: number | undefined;
  /** Optional explicit measured length in mm paired with `measurementDatum`. */
  readonly measuredDatumLengthMm?: number | undefined;
  readonly measurementDatum?: BeltMeasurementDatum | undefined;
  readonly preset?: BeltSpecialtyPresetId | undefined;
  readonly widthMm?: number | undefined;
  /** Effective strap thickness in mm (if omitted, summed from `layerThicknessesMm` or preset default). */
  readonly effectiveThicknessMm?: number | undefined;
  /** Optional per-ply thicknesses in mm (face + core + liner) summed for stacked-ply correction. */
  readonly layerThicknessesMm?: readonly number[] | undefined;
  /** Reference single-ply baseline thickness for stacked-ply delta computation (default `3.2 mm`). */
  readonly baselineThicknessMm?: number | undefined;
  /** Neutral-axis factor `k` in `(0, 1)` (default `0.50`, yielding `Math.PI * t`). */
  readonly neutralAxisFactorK?: number | undefined;
  /** Expected working service stretch percentage (e.g. `1.0` = 1% elongation; default `0`). */
  readonly workingStretchPct?: number | undefined;
  /** Whether to add neutral-axis thickness compensation into cut `datumLengthMm` (default `false` for D1 inputs, auto-applied for D4). */
  readonly applyThicknessCompensationToCut?: boolean | undefined;
  /** Whether to pre-subtract expected stretch from cut `datumLengthMm` (default `false`). */
  readonly applyStretchPreCompensationToCut?: boolean | undefined;
  /** Override buckle-fold allowance `F` in mm. */
  readonly buckleFoldMm?: number | undefined;
  /** Override center-hole-to-tip length `T` in mm. */
  readonly tipLengthMm?: number | undefined;
  /** Override sizing hole count `n`. */
  readonly holeCount?: number | undefined;
  /** Override sizing hole pitch `p` in mm. */
  readonly holePitchMm?: number | undefined;
  /** Override IWB / carry holster girth allowance in mm (defaults to preset's `iwbHolsterAllowanceMm`). */
  readonly iwbHolsterAllowanceMm?: number | undefined;
  /** Buckle extension for `D2` conversions (default `35.0 mm`). */
  readonly buckleExtensionMm?: number | undefined;
  /** Buckle pivot bar diameter for chape wrap arc check (default `5.0 mm`). */
  readonly buckleBarDiameterMm?: number | undefined;
  /** Skived chape thickness around buckle bar (default `min(effectiveThicknessMm, 2.5)` mm). */
  readonly skivedChapeThicknessMm?: number | undefined;
  /** Keeper strap leather thickness in mm (default `2.4 mm`). */
  readonly keeperLeatherThicknessMm?: number | undefined;
  /** Keeper lap-joint overlap length in mm (default `12.0 mm`). */
  readonly keeperLapLengthMm?: number | undefined;
  /** Optional torso taper angle in degrees for contoured arc computation. */
  readonly contouredTorsoTaperAngleDeg?: number | undefined;
}

/** Complete parametric belt blank layout & physical compensation output. */
export interface BeltBlankLayoutResult {
  readonly presetId: BeltSpecialtyPresetId;
  readonly sizeSystem: BeltBlankSizeSystem;
  readonly widthMm: number;
  /** Chape / buckle-fold turnback allowance `F` in mm. */
  readonly buckleFoldMm: number;
  /** Uncompensated nominal `D1` size before carry/thickness/stretch adjustments in mm. */
  readonly nominalDatumLengthMm: number;
  /** Final cut datum length `S` (inner buckle fold `x = F` to center hole `x = F + S`) in mm. */
  readonly datumLengthMm: number;
  /** Tip extension `T` (center hole to extreme strap tip) in mm. */
  readonly tipLengthMm: number;
  /** Total flat blank cut length `L = F + S + T` in mm. */
  readonly overallCutLengthMm: number;
  readonly effectiveThicknessMm: number;
  readonly neutralAxisFactorK: number;
  /** Exact neutral-axis wrap length penalty `2 * pi * k * t_eff` (`pi * t_eff` when `k = 0.50`) in mm. */
  readonly deltaLengthThicknessMm: number;
  /** Stacked-ply thickness penalty delta relative to baseline single-ply dress strap in mm. */
  readonly stackedPlyCorrectionMm: number;
  /** Expected 12-month working service elongation `S_nom * (workingStretchPct / 100)` in mm. */
  readonly deltaLengthStretchMm: number;
  /** Applied IWB/carry holster allowance in mm (`50.8 mm` default for `heavy-gun-iwb`). */
  readonly iwbAllowanceMm: number;
  readonly holeCount: number;
  readonly holePitchMm: number;
  /** Total sizing adjustment span `A = (n - 1) * p` in mm (`0` when `n <= 1`). */
  readonly adjustmentSpanMm: number;
  /** Center reference hole X coordinate `x_center = F + S` in mm. */
  readonly centerHoleXMm: number;
  /** Ordered sizing hole X coordinates from `x = 0` chape tail in mm. */
  readonly holePositionsXMm: readonly number[];
  /** Minimum leather arc consumed by 180-degree chape fold around buckle bar in mm. */
  readonly chapeFoldArcMm: number;
  /** Recommended flat keeper strip cut length `2W + 4t + 2*pi*k*t_keeper + L_lap` in mm. */
  readonly keeperInnerLengthMm: number;
  /** True when `overallCutLengthMm > 1016 mm` (triggers `OR-10` 2-tile laser pass-through). */
  readonly requiresLaserTiling: boolean;
  /** True when `overallCutLengthMm > 1524 mm` (exceeds standard 60" double bend; needs full side). */
  readonly requiresFullSideHide: boolean;
  readonly contouredArc?: ContouredBeltArcResult | undefined;
}

/** Query parameters for global belt size conversion. */
export interface GlobalBeltSizeQuery {
  readonly category: BeltSizeCategory;
  readonly unit: GlobalBeltSizeUnit;
  /** Numeric size for `US_in`, `EU_cm`, `UK_in`, `JP_cm`, OR alpha tier string for `alpha`. */
  readonly value: number | BeltAlphaSize;
}

/** Converted global belt size record across US, EU, UK, JP, Alpha, and canonical `mm`. */
export interface GlobalBeltSizeConversion {
  readonly category: BeltSizeCategory;
  readonly canonicalDatumMm: number;
  readonly usInches: number;
  readonly ukInches: number;
  readonly euCm: number;
  readonly jpCm: number;
  readonly alpha: BeltAlphaSize;
  readonly recommendedWidthMm: number;
  readonly hideCutRecommendation: 'shoulder-or-bend' | 'double-bend' | 'full-side-or-back' | 'extra-long-side-or-spliced';
  readonly notes: string;
}

export interface BeltSizingCatalogPack {
  readonly specialtyPresets: Readonly<Record<BeltSpecialtyPresetId, BeltSpecialtyPresetSpec>>;
  readonly sizeRows: Readonly<Record<BeltSizeCategory, readonly BeltGlobalSizeRow[]>>;
  readonly notes?: Partial<BeltSizingNotesCatalog> | undefined;
}

/** Canonical library of 8 specialty & technical belt presets (Volume 3 §8). */
export let BELT_SPECIALTY_PRESETS: Readonly<
  Record<BeltSpecialtyPresetId, BeltSpecialtyPresetSpec>
> = Object.freeze(BELT_SPECIALTY_PRESETS_DATA);

/**
 * Hydrate declarative belt sizing presets and global size conversion rows from
 * SW-precached `/knowledge/leather-knowledge-v1.json` (`W12-R5b`).
 */
export function hydrateBeltSizingCatalog(pack: BeltSizingCatalogPack): void {
  BELT_SPECIALTY_PRESETS = Object.freeze({ ...pack.specialtyPresets });
  for (const cat of ['mens', 'womens', 'youth', 'big-and-tall'] as const) {
    const incoming = pack.sizeRows[cat];
    if (incoming !== undefined) {
      BELT_SIZE_ROWS_DATA[cat] = [...incoming];
    }
  }
  if (pack.notes !== undefined) {
    Object.assign(BELT_SIZING_NOTES_DATA, pack.notes);
  }
}

/** Look up a specialty belt preset by ID. */
export function getBeltSpecialtyPreset(id: BeltSpecialtyPresetId): BeltSpecialtyPresetSpec {
  return BELT_SPECIALTY_PRESETS[id];
}

function assertPositiveFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `${name} must be a positive finite number; received ${String(value)}.`,
    );
  }
}

function assertNonNegativeFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `${name} must be a non-negative finite number; received ${String(value)}.`,
    );
  }
}

/**
 * Exact belt datum conversion between any two industry measurement datums (`D1`–`D4`).
 *
 * Canonical relationships anchored at `D1` (`S`, inner buckle fold to center hole):
 * - `D2_buckle_tip_to_center = D1 + buckleExtensionMm`
 * - `D3_end_to_end_overall   = buckleFoldMm + D1 + tipLengthMm`
 * - `D1 = D4_pant_waist_over_clothing + 2 * pi * k * effectiveThicknessMm + carryAllowanceMm`
 *
 * All conversions are algebraically exact and round-trip invertible to `< 1e-9 mm`.
 */
export function convertBeltDatum(options: BeltDatumConversionOptions): BeltDatumConversionResult {
  assertPositiveFinite(options.valueMm, 'valueMm');

  const buckleExtensionMm = options.buckleExtensionMm ?? 35.0;
  const buckleFoldMm = options.buckleFoldMm ?? DEFAULT_US_BUCKLE_FOLD_MM;
  const tipLengthMm = options.tipLengthMm ?? DEFAULT_US_TIP_LENGTH_MM;
  const effectiveThicknessMm = options.effectiveThicknessMm ?? 3.6;
  const k = options.neutralAxisFactorK ?? 0.5;
  const carryAllowanceMm = options.carryAllowanceMm ?? 0;

  assertNonNegativeFinite(buckleExtensionMm, 'buckleExtensionMm');
  assertNonNegativeFinite(buckleFoldMm, 'buckleFoldMm');
  assertNonNegativeFinite(tipLengthMm, 'tipLengthMm');
  assertPositiveFinite(effectiveThicknessMm, 'effectiveThicknessMm');
  assertNonNegativeFinite(carryAllowanceMm, 'carryAllowanceMm');
  if (!Number.isFinite(k) || k <= 0 || k >= 1) {
    throw new LeatherPatternError(
      'INVALID_NEUTRAL_AXIS_FACTOR',
      `neutralAxisFactorK must be in (0, 1); received ${String(k)}.`,
    );
  }

  const thicknessPenaltyMm = 2 * Math.PI * k * effectiveThicknessMm;

  // Step 1: Normalize input to canonical D1 (inner buckle fold to center hole)
  let canonicalD1Mm: number;
  switch (options.fromDatum) {
    case 'D1_buckle_fold_to_center':
      canonicalD1Mm = options.valueMm;
      break;
    case 'D2_buckle_tip_to_center':
      canonicalD1Mm = options.valueMm - buckleExtensionMm;
      break;
    case 'D3_end_to_end_overall':
      canonicalD1Mm = options.valueMm - buckleFoldMm - tipLengthMm;
      break;
    case 'D4_pant_waist_over_clothing':
      canonicalD1Mm = options.valueMm + thicknessPenaltyMm + carryAllowanceMm;
      break;
  }

  if (canonicalD1Mm <= 0) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Converted canonical D1 length (${canonicalD1Mm.toFixed(2)} mm) must be positive.`,
    );
  }

  // Step 2: Project canonical D1 to target datum
  let convertedMm: number;
  switch (options.toDatum) {
    case 'D1_buckle_fold_to_center':
      convertedMm = canonicalD1Mm;
      break;
    case 'D2_buckle_tip_to_center':
      convertedMm = canonicalD1Mm + buckleExtensionMm;
      break;
    case 'D3_end_to_end_overall':
      convertedMm = buckleFoldMm + canonicalD1Mm + tipLengthMm;
      break;
    case 'D4_pant_waist_over_clothing':
      convertedMm = canonicalD1Mm - thicknessPenaltyMm - carryAllowanceMm;
      break;
  }

  return {
    inputMm: options.valueMm,
    fromDatum: options.fromDatum,
    toDatum: options.toDatum,
    convertedMm,
    canonicalD1Mm,
    thicknessPenaltyMm,
  };
}

/**
 * Compute exact frustum-cone unroll circular-arc parameters for a contoured curved belt
 * (`R_unroll = r_waist / sin(alpha)`, Volume 3 §8.6).
 */
export function computeContouredBeltArc(
  options: ContouredBeltArcOptions,
): ContouredBeltArcResult {
  assertPositiveFinite(options.waistCircumferenceMm, 'waistCircumferenceMm');
  assertPositiveFinite(options.overallLengthMm, 'overallLengthMm');
  assertPositiveFinite(options.widthMm, 'widthMm');
  if (
    !Number.isFinite(options.torsoTaperAngleDeg) ||
    options.torsoTaperAngleDeg <= 0 ||
    options.torsoTaperAngleDeg >= 85
  ) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `torsoTaperAngleDeg must be in (0, 85); received ${String(options.torsoTaperAngleDeg)}.`,
    );
  }

  const alphaRad = (options.torsoTaperAngleDeg * Math.PI) / 180;
  const waistRadiusMm = options.waistCircumferenceMm / (2 * Math.PI);
  const centerlineArcRadiusMm = waistRadiusMm / Math.sin(alphaRad);
  const innerEdgeRadiusMm = centerlineArcRadiusMm - options.widthMm / 2;
  const outerEdgeRadiusMm = centerlineArcRadiusMm + options.widthMm / 2;

  if (innerEdgeRadiusMm <= 0) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Contoured belt width (${options.widthMm} mm) exceeds 2 * unroll radius (${(2 * centerlineArcRadiusMm).toFixed(2)} mm).`,
    );
  }

  const sweepAngleRad = options.overallLengthMm / centerlineArcRadiusMm;
  const camberRiseMm = centerlineArcRadiusMm * (1 - Math.cos(sweepAngleRad / 2));

  return {
    torsoTaperAngleDeg: options.torsoTaperAngleDeg,
    waistRadiusMm,
    centerlineArcRadiusMm,
    innerEdgeRadiusMm,
    outerEdgeRadiusMm,
    sweepAngleRad,
    camberRiseMm,
  };
}

/**
 * Compute complete parametric belt blank layout (`L = F + S + T`), neutral-axis thickness
 * compensation (`pi * t` / `2 * pi * k * t` + stacked-ply correction), working-stretch
 * compensation, exact sizing hole coordinates, chape/keeper lengths, and optional contoured
 * frustum-arc geometry (Volume 3 §3 & §8).
 */
export function computeBeltBlankLayout(spec: BeltBlankLayoutSpec): BeltBlankLayoutResult {
  const presetId: BeltSpecialtyPresetId = spec.preset ?? 'dress';
  const preset = BELT_SPECIALTY_PRESETS[presetId];
  const sizeSystem: BeltBlankSizeSystem =
    spec.sizeSystem ?? (presetId === 'h-buckle' ? 'EU' : 'US');

  const widthMm = spec.widthMm ?? preset.defaultWidthMm;
  assertPositiveFinite(widthMm, 'widthMm');

  // Resolve effective thickness from explicit override, stacked plies, or preset default
  let effectiveThicknessMm: number;
  if (spec.effectiveThicknessMm !== undefined) {
    effectiveThicknessMm = spec.effectiveThicknessMm;
  } else if (spec.layerThicknessesMm !== undefined && spec.layerThicknessesMm.length > 0) {
    let sum = 0;
    for (let i = 0; i < spec.layerThicknessesMm.length; i++) {
      const plyT = spec.layerThicknessesMm[i]!;
      assertPositiveFinite(plyT, `layerThicknessesMm[${i}]`);
      sum += plyT;
    }
    effectiveThicknessMm = sum;
  } else {
    effectiveThicknessMm = preset.defaultThicknessMm;
  }
  assertPositiveFinite(effectiveThicknessMm, 'effectiveThicknessMm');

  const baselineThicknessMm = spec.baselineThicknessMm ?? DEFAULT_BASELINE_DRESS_THICKNESS_MM;
  assertPositiveFinite(baselineThicknessMm, 'baselineThicknessMm');

  const k = spec.neutralAxisFactorK ?? 0.5;
  if (!Number.isFinite(k) || k <= 0 || k >= 1) {
    throw new LeatherPatternError(
      'INVALID_NEUTRAL_AXIS_FACTOR',
      `neutralAxisFactorK must be in (0, 1); received ${String(k)}.`,
    );
  }

  const buckleFoldMm =
    spec.buckleFoldMm ??
    (presetId === 'dress' || presetId === 'contoured'
      ? sizeSystem === 'EU'
        ? DEFAULT_EU_BUCKLE_FOLD_MM
        : DEFAULT_US_BUCKLE_FOLD_MM
      : preset.defaultBuckleFoldMm);
  assertNonNegativeFinite(buckleFoldMm, 'buckleFoldMm');

  const tipLengthMm =
    spec.tipLengthMm ??
    (presetId === 'dress' || presetId === 'contoured'
      ? sizeSystem === 'EU'
        ? DEFAULT_EU_TIP_LENGTH_MM
        : DEFAULT_US_TIP_LENGTH_MM
      : preset.defaultTipLengthMm);
  assertPositiveFinite(tipLengthMm, 'tipLengthMm');

  const holeCount = spec.holeCount ?? preset.defaultHoleCount;
  if (!Number.isInteger(holeCount) || holeCount < 0) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `holeCount must be a non-negative integer; received ${String(holeCount)}.`,
    );
  }

  const holePitchMm =
    spec.holePitchMm ??
    (presetId === 'dress' || presetId === 'contoured'
      ? sizeSystem === 'EU'
        ? 25.0
        : MM_PER_INCH
      : preset.defaultHolePitchMm);
  assertPositiveFinite(holePitchMm, 'holePitchMm');

  const iwbAllowanceMm = spec.iwbHolsterAllowanceMm ?? preset.iwbHolsterAllowanceMm;
  assertNonNegativeFinite(iwbAllowanceMm, 'iwbHolsterAllowanceMm');

  const workingStretchPct = spec.workingStretchPct ?? 0;
  assertNonNegativeFinite(workingStretchPct, 'workingStretchPct');

  // Exact neutral-axis wrap penalty: 2 * pi * k * t_eff (= pi * t_eff when k = 0.50)
  const deltaLengthThicknessMm = 2 * Math.PI * k * effectiveThicknessMm;
  const stackedPlyCorrectionMm =
    2 * Math.PI * k * (effectiveThicknessMm - baselineThicknessMm);

  // Resolve nominal D1 datum length
  const inputDatum: BeltMeasurementDatum = spec.measurementDatum ?? 'D1_buckle_fold_to_center';
  let nominalDatumLengthMm: number;
  if (spec.measuredDatumLengthMm !== undefined) {
    const converted = convertBeltDatum({
      valueMm: spec.measuredDatumLengthMm,
      fromDatum: inputDatum,
      toDatum: 'D1_buckle_fold_to_center',
      buckleExtensionMm: spec.buckleExtensionMm,
      buckleFoldMm,
      tipLengthMm,
      effectiveThicknessMm,
      neutralAxisFactorK: k,
      carryAllowanceMm: 0,
    });
    // For D4 input, convertBeltDatum already adds thicknessPenaltyMm; capture raw clothed + penalty cleanly
    nominalDatumLengthMm =
      inputDatum === 'D4_pant_waist_over_clothing'
        ? spec.measuredDatumLengthMm
        : converted.canonicalD1Mm;
  } else if (spec.nominalSize !== undefined) {
    assertPositiveFinite(spec.nominalSize, 'nominalSize');
    nominalDatumLengthMm =
      sizeSystem === 'US' ? spec.nominalSize * MM_PER_INCH : spec.nominalSize * 10.0;
  } else {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      'computeBeltBlankLayout requires either nominalSize or measuredDatumLengthMm.',
    );
  }

  const deltaLengthStretchMm = nominalDatumLengthMm * (workingStretchPct / 100);

  const shouldApplyThickness =
    spec.applyThicknessCompensationToCut ?? inputDatum === 'D4_pant_waist_over_clothing';
  const shouldPreCompensateStretch = spec.applyStretchPreCompensationToCut ?? false;

  const datumLengthMm =
    nominalDatumLengthMm +
    iwbAllowanceMm +
    (shouldApplyThickness ? deltaLengthThicknessMm : 0) -
    (shouldPreCompensateStretch ? deltaLengthStretchMm : 0);

  if (datumLengthMm <= 0) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Resolved belt datumLengthMm (${datumLengthMm.toFixed(2)} mm) must be positive.`,
    );
  }

  const overallCutLengthMm = buckleFoldMm + datumLengthMm + tipLengthMm;
  const adjustmentSpanMm = holeCount > 1 ? (holeCount - 1) * holePitchMm : 0;
  const centerHoleXMm = buckleFoldMm + datumLengthMm;

  const holePositionsXMm: number[] = [];
  for (let i = 1; i <= holeCount; i++) {
    holePositionsXMm.push(buckleFoldMm + datumLengthMm + (i - (holeCount + 1) / 2) * holePitchMm);
  }

  const buckleBarDiameterMm = spec.buckleBarDiameterMm ?? 5.0;
  const skivedChapeThicknessMm =
    spec.skivedChapeThicknessMm ?? Math.min(effectiveThicknessMm, 2.5);
  assertPositiveFinite(buckleBarDiameterMm, 'buckleBarDiameterMm');
  assertPositiveFinite(skivedChapeThicknessMm, 'skivedChapeThicknessMm');
  const chapeFoldArcMm = Math.PI * (buckleBarDiameterMm / 2 + k * skivedChapeThicknessMm);

  const keeperLeatherThicknessMm = spec.keeperLeatherThicknessMm ?? 2.4;
  const keeperLapLengthMm = spec.keeperLapLengthMm ?? 12.0;
  assertPositiveFinite(keeperLeatherThicknessMm, 'keeperLeatherThicknessMm');
  assertNonNegativeFinite(keeperLapLengthMm, 'keeperLapLengthMm');
  const keeperInnerLengthMm =
    2 * widthMm +
    4 * effectiveThicknessMm +
    2 * Math.PI * k * keeperLeatherThicknessMm +
    keeperLapLengthMm;

  const taperAngleDeg = spec.contouredTorsoTaperAngleDeg ?? preset.defaultTorsoTaperAngleDeg;
  const contouredArc =
    taperAngleDeg !== undefined
      ? computeContouredBeltArc({
          waistCircumferenceMm: datumLengthMm,
          overallLengthMm: overallCutLengthMm,
          widthMm,
          torsoTaperAngleDeg: taperAngleDeg,
        })
      : undefined;

  return {
    presetId,
    sizeSystem,
    widthMm,
    buckleFoldMm,
    nominalDatumLengthMm,
    datumLengthMm,
    tipLengthMm,
    overallCutLengthMm,
    effectiveThicknessMm,
    neutralAxisFactorK: k,
    deltaLengthThicknessMm,
    stackedPlyCorrectionMm,
    deltaLengthStretchMm,
    iwbAllowanceMm,
    holeCount,
    holePitchMm,
    adjustmentSpanMm,
    centerHoleXMm,
    holePositionsXMm,
    chapeFoldArcMm,
    keeperInnerLengthMm,
    requiresLaserTiling: overallCutLengthMm > DEFAULT_BELT_LASER_BED_LENGTH_MM,
    requiresFullSideHide: overallCutLengthMm > 60 * MM_PER_INCH,
    ...(contouredArc !== undefined ? { contouredArc } : {}),
  };
}

function getCategoryRows(category: BeltSizeCategory): readonly BeltGlobalSizeRow[] {
  return BELT_SIZE_ROWS_DATA[category];
}

function closestAlphaForInches(usInches: number, rows: readonly BeltGlobalSizeRow[]): BeltAlphaSize {
  let best = rows[0]!;
  let bestDiff = Math.abs(usInches - best.usInches);
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i]!;
    const diff = Math.abs(usInches - row.usInches);
    if (diff < bestDiff) {
      best = row;
      bestDiff = diff;
    }
  }
  return best.alpha;
}

function resolveHideCutRecommendation(
  canonicalDatumMm: number,
): GlobalBeltSizeConversion['hideCutRecommendation'] {
  const estCutMm = DEFAULT_US_BUCKLE_FOLD_MM + canonicalDatumMm + DEFAULT_US_TIP_LENGTH_MM;
  if (estCutMm <= 900) return 'shoulder-or-bend';
  if (estCutMm <= 1410) return 'double-bend';
  if (estCutMm <= 1715) return 'full-side-or-back';
  return 'extra-long-side-or-spliced';
}

/**
 * Convert belt sizes cleanly across Men's, Women's, Youth, and Big & Tall global sizing
 * matrices (`US_in`, `EU_cm`, `UK_in`, `JP_cm`, and Alpha `XS`–`4XL`, Volume 3 §4).
 */
export function convertGlobalBeltSize(query: GlobalBeltSizeQuery): GlobalBeltSizeConversion {
  const rows = getCategoryRows(query.category);
  let canonicalDatumMm: number;

  if (query.unit === 'alpha') {
    if (typeof query.value !== 'string') {
      throw new LeatherPatternError(
        'INVALID_TEMPLATE_PARAMS',
        `Alpha belt size lookup requires a string size (e.g. "M", "XL"); received ${String(query.value)}.`,
      );
    }
    const matched = rows.find((r) => r.alpha === query.value);
    if (matched === undefined) {
      throw new LeatherPatternError(
        'INVALID_TEMPLATE_PARAMS',
        `Alpha size "${query.value}" is not defined for category "${query.category}".`,
      );
    }
    canonicalDatumMm = matched.usInches * MM_PER_INCH;
  } else {
    if (typeof query.value !== 'number' || !Number.isFinite(query.value) || query.value <= 0) {
      throw new LeatherPatternError(
        'INVALID_TEMPLATE_PARAMS',
        `Numeric belt size for unit "${query.unit}" must be a positive finite number; received ${String(query.value)}.`,
      );
    }
    switch (query.unit) {
      case 'US_in':
      case 'UK_in':
        canonicalDatumMm = query.value * MM_PER_INCH;
        break;
      case 'EU_cm':
      case 'JP_cm':
        canonicalDatumMm = query.value * 10.0;
        break;
    }
  }

  const usInches = Math.round((canonicalDatumMm / MM_PER_INCH) * 2) / 2;
  const ukInches = usInches;
  const euCm = Math.round(canonicalDatumMm / 50) * 5;
  const jpCm = euCm;
  const alpha = closestAlphaForInches(usInches, rows);
  const hideCutRecommendation = resolveHideCutRecommendation(canonicalDatumMm);

  const recommendedWidthMm =
    query.category === 'youth'
      ? 25.4
      : query.category === 'womens'
        ? 30.0
        : query.category === 'big-and-tall'
          ? 38.1
          : 35.0;

  const noteVars: Readonly<Record<string, string>> = {
    canonicalDatumMm: canonicalDatumMm.toFixed(1),
    usInches: String(usInches),
    euCm: String(euCm),
    alpha,
  };
  let notes = BELT_SIZING_NOTES_DATA.baseTemplate.replace(
    /\{(\w+)\}/g,
    (_, key: string) => noteVars[key] ?? '',
  );
  if (query.category === 'womens') {
    notes += BELT_SIZING_NOTES_DATA.womensNote;
  } else if (
    query.category === 'big-and-tall' ||
    hideCutRecommendation === 'full-side-or-back' ||
    hideCutRecommendation === 'extra-long-side-or-spliced'
  ) {
    notes += BELT_SIZING_NOTES_DATA.longHideNote;
  }

  return {
    category: query.category,
    canonicalDatumMm,
    usInches,
    ukInches,
    euCm,
    jpCm,
    alpha,
    recommendedWidthMm,
    hideCutRecommendation,
    notes,
  };
}
