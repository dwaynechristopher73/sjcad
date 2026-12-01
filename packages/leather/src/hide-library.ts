/**
 * Pure TypeScript leather hide material & tannage library (`OR-13`).
 *
 * Encodes the owner's stocked tanneries (Horween, Wickett & Craig, Tasman, WYNY),
 * tannage & grain classes, exact leather weight-to-thickness conversion
 * (`1 oz = 1/64 in = 0.396875 mm`), supplier tolerance bands (`±0.5 oz / ±0.2 mm`
 * split vs `±1.0 oz / ±0.4 mm` unsplit), and gusset/stack clearance helpers.
 *
 * ZERO-FABRICATION RULE: Unmeasured hide stretch and wet-molding stretch limits
 * remain explicitly `undefined` (awaiting `MEASUREMENT-KIT.md` Tests 3–4).
 */

import { LeatherMathError, MM_PER_INCH } from './stitch-line.js';
import {
  BUCKLE_HARDWARE_FINISHES_DATA,
  LEATHER_COLOR_SWATCHES_DATA,
  OWNER_HIDE_LIBRARY_DATA,
  OWNER_TANNERIES_DATA,
} from './hide-catalog-data.js';

/** Exact leather weight conversion: `1 oz = 1/64 in = 0.396875 mm`. */
export const LEATHER_OZ_TO_MM = MM_PER_INCH / 64;

/** Owner supplier tolerance constants (`OWNER-INPUTS.md` §3.1). */
export const SPLIT_PANEL_TOLERANCE_OZ = 0.5;
export const SPLIT_PANEL_TOLERANCE_MM = 0.2;
export const UNSPLIT_HIDE_TOLERANCE_OZ = 1.0;
export const UNSPLIT_HIDE_TOLERANCE_MM = 0.4;

export type LeatherTanneryId = 'horween' | 'wickett-and-craig' | 'tasman' | 'wyny';

export type LeatherTannageClass = 'veg-tan' | 'veg-retan';

export type LeatherGrainClass = 'full-grain' | 'top-grain';

export type LeatherTemper = 'soft' | 'medium-soft' | 'medium' | 'medium-firm' | 'firm';

export type HideMeasurementStatus = 'unmeasured' | 'owner-measured';

/** Thickness tolerance band returned by `computeThicknessBand`. */
export interface LeatherThicknessBand {
  readonly nominalOz: number;
  readonly isSplit: boolean;
  readonly nominalMm: number;
  readonly toleranceOz: number;
  readonly toleranceMm: number;
  readonly minOz: number;
  readonly maxOz: number;
  readonly minMm: number;
  readonly maxMm: number;
}

/** Layer specification for laminated straps, lined belts, or gusset assemblies. */
export interface LaminatedLayerSpec {
  readonly label: string;
  readonly nominalOz: number;
  readonly isSplit: boolean;
  /** Optional rigid core thickness in mm (e.g. spring-steel belt core). */
  readonly nonLeatherCoreThicknessMm?: number;
  readonly coreToleranceMm?: number;
}

export interface LaminatedStackThicknessBand {
  readonly nominalMm: number;
  readonly worstCaseMinMm: number;
  readonly worstCaseMaxMm: number;
  readonly worstCaseHalfBandMm: number;
  readonly rssHalfBandMm: number;
  readonly layers: readonly LeatherThicknessBand[];
}

export interface GussetClearanceResult {
  readonly nominalBendAllowanceMm: number;
  readonly minBendAllowanceMm: number;
  readonly maxBendAllowanceMm: number;
  readonly recommendedSeamAllowanceMm: number;
  readonly neutralAxisFactorK: number;
}

/**
 * Full hide material record in the owner library (`OR-13`).
 * Unmeasured mechanical fields MUST stay `undefined` until measured via
 * `docs/architecture/MEASUREMENT-KIT.md` Tests 3–4.
 */
export interface HideMaterialProfile {
  readonly id: string;
  readonly tannery: LeatherTanneryId;
  readonly tanneryDisplayName: string;
  readonly name: string;
  readonly tannage: LeatherTannageClass;
  readonly grain: LeatherGrainClass;
  readonly typicalWeightRangeOz: readonly [min: number, max: number];
  readonly defaultIsSplit: boolean;
  readonly temper?: LeatherTemper;
  /** Measured stretch along backbone under working load (%) — `undefined` until shop test. */
  readonly stretchAlongBackbonePct: number | undefined;
  /** Measured stretch across backbone under working load (%) — `undefined` until shop test. */
  readonly stretchAcrossBackbonePct: number | undefined;
  /** Measured wet-molding stretch limit (%) — `undefined` until shop test. */
  readonly wetMoldingStretchLimitPct: number | undefined;
  readonly measurementStatus: HideMeasurementStatus;
  readonly notes: string;
}

export const OWNER_TANNERIES: Readonly<Record<LeatherTanneryId, string>> = OWNER_TANNERIES_DATA;

/**
 * Owner stocked hide profiles (`OWNER-INPUTS.md` §3.1).
 * All unmeasured stretch and wet-molding fields are explicitly `undefined`.
 */
export const OWNER_HIDE_LIBRARY: readonly HideMaterialProfile[] = OWNER_HIDE_LIBRARY_DATA;

/** Convert leather weight in ounces to exact thickness in canonical millimeters. */
export function ozToMm(weightOz: number): number {
  if (!Number.isFinite(weightOz) || weightOz <= 0) {
    throw new LeatherMathError(
      'INVALID_WEIGHT',
      `Leather weight must be a finite positive number in oz; received ${String(weightOz)}.`,
    );
  }
  return weightOz * LEATHER_OZ_TO_MM;
}

/** Convert thickness in canonical millimeters to leather weight in ounces. */
export function mmToOz(thicknessMm: number): number {
  if (!Number.isFinite(thicknessMm) || thicknessMm <= 0) {
    throw new LeatherMathError(
      'INVALID_WEIGHT',
      `Leather thickness must be a finite positive number in mm; received ${String(thicknessMm)}.`,
    );
  }
  return thicknessMm / LEATHER_OZ_TO_MM;
}

/**
 * Compute supplier thickness tolerance band for a leather panel or full hide (`OR-13`):
 * - Split/skived panels (`isSplit = true`): `±0.5 oz (±0.2 mm)`
 * - Full-weight unsplit hides (`isSplit = false`): `±1.0 oz (±0.4 mm)`
 */
export function computeThicknessBand(
  nominalOz: number,
  isSplit: boolean,
): LeatherThicknessBand {
  const nominalMm = ozToMm(nominalOz);
  const toleranceOz = isSplit ? SPLIT_PANEL_TOLERANCE_OZ : UNSPLIT_HIDE_TOLERANCE_OZ;
  const toleranceMm = isSplit ? SPLIT_PANEL_TOLERANCE_MM : UNSPLIT_HIDE_TOLERANCE_MM;
  return {
    nominalOz,
    isSplit,
    nominalMm,
    toleranceOz,
    toleranceMm,
    minOz: Math.max(0, nominalOz - toleranceOz),
    maxOz: nominalOz + toleranceOz,
    minMm: Math.max(0, nominalMm - toleranceMm),
    maxMm: nominalMm + toleranceMm,
  };
}

/**
 * Compute worst-case and RSS total thickness bounds for a multi-layer laminated
 * strap, belt, or gusset stack.
 */
export function computeStackThicknessBand(
  layers: readonly LaminatedLayerSpec[],
): LaminatedStackThicknessBand {
  if (layers.length === 0) {
    throw new LeatherMathError('INVALID_WEIGHT', 'Laminated stack requires at least one layer.');
  }
  const bands: LeatherThicknessBand[] = [];
  let nominalMm = 0;
  let worstCaseHalfBandMm = 0;
  let sumSqTol = 0;

  for (const layer of layers) {
    if (layer.nonLeatherCoreThicknessMm !== undefined) {
      if (
        !Number.isFinite(layer.nonLeatherCoreThicknessMm) ||
        layer.nonLeatherCoreThicknessMm <= 0
      ) {
        throw new LeatherMathError(
          'INVALID_WEIGHT',
          `Invalid core thickness for layer "${layer.label}".`,
        );
      }
      const coreTol = layer.coreToleranceMm ?? 0;
      if (!Number.isFinite(coreTol) || coreTol < 0) {
        throw new LeatherMathError(
          'INVALID_WEIGHT',
          `Invalid core tolerance for layer "${layer.label}".`,
        );
      }
      nominalMm += layer.nonLeatherCoreThicknessMm;
      worstCaseHalfBandMm += coreTol;
      sumSqTol += coreTol * coreTol;
      continue;
    }

    const band = computeThicknessBand(layer.nominalOz, layer.isSplit);
    bands.push(band);
    nominalMm += band.nominalMm;
    worstCaseHalfBandMm += band.toleranceMm;
    sumSqTol += band.toleranceMm * band.toleranceMm;
  }

  return {
    nominalMm,
    worstCaseMinMm: Math.max(0, nominalMm - worstCaseHalfBandMm),
    worstCaseMaxMm: nominalMm + worstCaseHalfBandMm,
    worstCaseHalfBandMm,
    rssHalfBandMm: Math.sqrt(sumSqTol),
    layers: bands,
  };
}

/**
 * Compute neutral-axis bend & gusset clearance allowances for a leather panel
 * accounting for supplier thickness variation (`ADR 006`: `k ∈ [0.35, 0.55]`).
 */
export function computeGussetClearanceAllowance(options: {
  readonly nominalOz: number;
  readonly isSplit: boolean;
  readonly bendAngleRad: number;
  readonly innerBendRadiusMm: number;
  readonly neutralAxisFactorK?: number;
  readonly baseEdgeMarginMm?: number;
}): GussetClearanceResult {
  const { nominalOz, isSplit, bendAngleRad, innerBendRadiusMm } = options;
  const k = options.neutralAxisFactorK ?? 0.45;
  const baseMargin = options.baseEdgeMarginMm ?? 3.5;

  if (!Number.isFinite(bendAngleRad) || bendAngleRad <= 0) {
    throw new LeatherMathError(
      'INVALID_WEIGHT',
      `bendAngleRad must be positive and finite; received ${String(bendAngleRad)}.`,
    );
  }
  if (!Number.isFinite(innerBendRadiusMm) || innerBendRadiusMm < 0) {
    throw new LeatherMathError(
      'INVALID_WEIGHT',
      `innerBendRadiusMm must be >= 0 and finite; received ${String(innerBendRadiusMm)}.`,
    );
  }
  if (!Number.isFinite(k) || k <= 0 || k >= 1) {
    throw new LeatherMathError(
      'INVALID_WEIGHT',
      `neutralAxisFactorK must be in (0, 1); received ${String(k)}.`,
    );
  }

  const band = computeThicknessBand(nominalOz, isSplit);
  const nominalBendAllowanceMm = (innerBendRadiusMm + k * band.nominalMm) * bendAngleRad;
  const minBendAllowanceMm = (innerBendRadiusMm + k * band.minMm) * bendAngleRad;
  const maxBendAllowanceMm = (innerBendRadiusMm + k * band.maxMm) * bendAngleRad;
  const recommendedSeamAllowanceMm = baseMargin + band.maxMm * 0.5;

  return {
    nominalBendAllowanceMm,
    minBendAllowanceMm,
    maxBendAllowanceMm,
    recommendedSeamAllowanceMm,
    neutralAxisFactorK: k,
  };
}

/** Look up an owner hide profile by ID or tannery. */
export function getHideMaterialById(id: string): HideMaterialProfile | undefined {
  return OWNER_HIDE_LIBRARY.find((entry) => entry.id === id);
}

/** Filter owner hide profiles by tannery. */
export function getHideMaterialsByTannery(
  tannery: LeatherTanneryId,
): readonly HideMaterialProfile[] {
  return OWNER_HIDE_LIBRARY.filter((entry) => entry.tannery === tannery);
}

/** Authentic leather color & surface finish swatch grounded in tannery benchmarks (`R14b`). */
export interface LeatherColorSwatch {
  readonly id: LeatherColorId;
  readonly name: string;
  readonly tannery: string;
  readonly tannageLabel: string;
  /** Foreign key into `LEATHER_PHYSICS_CATALOG` (`material-physics.ts`) — single source of physics truth. */
  readonly physicsProfileId: string;
  /** Canonical sRGB display hex for 3D viewport & SVG pattern rendering. */
  readonly colorHex: string;
  /** Subtle darker burnished edge hex. */
  readonly edgeHex: string;
  /** Recommended contrasting waxed stitch thread hex. */
  readonly stitchThreadHex: string;
  readonly roughness: number;
  readonly metalness: number;
}

export type LeatherColorId =
  | 'horween-english-tan-dublin'
  | 'horween-natural-cxl'
  | 'horween-color8-cordovan'
  | 'horween-brown-latigo'
  | 'horween-black-latigo'
  | 'wc-chestnut-bridle'
  | 'wc-tan-bridle'
  | 'wc-burgundy-bridle'
  | 'wc-dark-brown-bridle'
  | 'baker-australian-nut'
  | 'baker-london-colour'
  | 'baker-russet'
  | 'hermes-gold'
  | 'hermes-etoupe'
  | 'oxblood-hornback'
  | 'navy-alligator'
  | 'chocolate-lizard';

/** Curated real-world tannery leather color swatches (`R14b` §1, `R15` §2.3). */
export const LEATHER_COLOR_SWATCHES: readonly LeatherColorSwatch[] = LEATHER_COLOR_SWATCHES_DATA;

export type BuckleHardwareFinishId =
  | 'natural-brass'
  | 'antique-brass'
  | 'polished-nickel'
  | 'brushed-stainless'
  | 'pvd-black'
  | 'rose-gold';

export interface BuckleHardwareFinish {
  readonly id: BuckleHardwareFinishId;
  readonly name: string;
  readonly colorHex: string;
  readonly roughness: number;
  readonly metalness: number;
}

/** Real-world buckle & fastener metallic finishes (`R14b` §1, Buckleguy / Ashland / Hirsch). */
export const BUCKLE_HARDWARE_FINISHES: readonly BuckleHardwareFinish[] =
  BUCKLE_HARDWARE_FINISHES_DATA;

/** Look up a leather color swatch by ID (defaults to Horween English Tan Dublin). */
export function getLeatherColorSwatch(id?: string): LeatherColorSwatch {
  return (
    LEATHER_COLOR_SWATCHES.find((s) => s.id === id) ?? LEATHER_COLOR_SWATCHES[0]!
  );
}

/** Look up a buckle hardware finish by ID (defaults to Solid Natural Brass). */
export function getBuckleHardwareFinish(id?: string): BuckleHardwareFinish {
  return (
    BUCKLE_HARDWARE_FINISHES.find((f) => f.id === id) ?? BUCKLE_HARDWARE_FINISHES[0]!
  );
}
