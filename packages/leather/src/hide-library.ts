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
import { OWNER_HIDE_LIBRARY_DATA, OWNER_TANNERIES_DATA } from './hide-catalog-data.js';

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

const RAW_LEATHER_SWATCHES: readonly (readonly [
  LeatherColorId,
  string,
  string,
  string,
  string,
  string,
  string,
  number,
  number,
])[] = [
  ['horween-english-tan-dublin', 'Horween English Tan Dublin', 'Horween', 'horween-veg-retan-full-grain', '#A56336', '#6E3C1D', '#E5CFA8', 0.62, 0.04],
  ['horween-natural-cxl', 'Horween Natural Chromexcel', 'Horween', 'horween-veg-retan-full-grain', '#B98B5A', '#7D5833', '#EFE2C8', 0.56, 0.05],
  ['horween-color8-cordovan', 'Horween Color #8 Shell Cordovan', 'Horween', 'shell-cordovan-fg', '#4A1D24', '#2B0F14', '#8C4E4E', 0.34, 0.08],
  ['horween-brown-latigo', 'Horween Brown Illini Latigo', 'Horween', 'horween-veg-retan-full-grain', '#5B3624', '#382014', '#C7A982', 0.58, 0.04],
  ['horween-black-latigo', 'Horween Black Illini Latigo', 'Horween', 'horween-veg-retan-full-grain', '#1F1D1C', '#121110', '#4A4846', 0.52, 0.06],
  ['wc-chestnut-bridle', 'Wickett & Craig Chestnut', 'W&C', 'wickett-and-craig-veg-tan-bridle', '#7B3F22', '#4F2613', '#DFC79F', 0.52, 0.05],
  ['wc-tan-bridle', 'Wickett & Craig Tan', 'W&C', 'wickett-and-craig-veg-tan-bridle', '#C48A47', '#8B5E2A', '#F2E5C9', 0.55, 0.04],
  ['wc-burgundy-bridle', 'Wickett & Craig Burgundy', 'W&C', 'wickett-and-craig-veg-tan-bridle', '#5E1D24', '#3A1015', '#C99E8C', 0.48, 0.06],
  ['wc-dark-brown-bridle', 'Wickett & Craig Dark Brown', 'W&C', 'wickett-and-craig-veg-tan-bridle', '#3C251B', '#23140E', '#B69572', 0.52, 0.05],
  ['baker-australian-nut', 'J&FJ Baker Australian Nut', 'Baker', 'oak-bark-bridle-fg', '#6B442A', '#432917', '#D8BE94', 0.54, 0.05],
  ['baker-london-colour', 'J&FJ Baker London Colour', 'Baker', 'oak-bark-bridle-fg', '#C68E4E', '#8C6030', '#F3E7CC', 0.56, 0.04],
  ['baker-russet', 'J&FJ Baker Russet', 'Baker', 'oak-bark-bridle-fg', '#8B4527', '#592914', '#E0C7A0', 0.56, 0.04],
  ['hermes-gold', 'Heritage Gold Calf', 'Calf', 'box-calf-chrome-fg', '#C18845', '#895B26', '#F5EFE2', 0.5, 0.04],
  ['hermes-etoupe', 'Heritage Etoupe Calf', 'Calf', 'box-calf-chrome-fg', '#8C7E71', '#5E5349', '#F2ECE4', 0.55, 0.04],
  ['oxblood-hornback', 'Oxblood Hornback Croc', 'Exotic', 'buttero-veg-tan-fg', '#4A181A', '#2B0D0F', '#7A2A2D', 0.36, 0.08],
  ['navy-alligator', 'Indigo Navy Alligator', 'Exotic', 'buttero-veg-tan-fg', '#273B63', '#182540', '#536A94', 0.44, 0.06],
  ['chocolate-lizard', 'Espresso Teju Lizard', 'Exotic', 'buttero-veg-tan-fg', '#362018', '#21130D', '#634334', 0.4, 0.07],
];

/** Curated real-world tannery leather color swatches (`R14b` §1, `R15` §2.3). */
export const LEATHER_COLOR_SWATCHES: readonly LeatherColorSwatch[] = Object.freeze(
  RAW_LEATHER_SWATCHES.map(
    ([
      id,
      name,
      tannery,
      physicsProfileId,
      colorHex,
      edgeHex,
      stitchThreadHex,
      roughness,
      metalness,
    ]) =>
      Object.freeze({
        id,
        name,
        tannery,
        tannageLabel: tannery,
        physicsProfileId,
        colorHex,
        edgeHex,
        stitchThreadHex,
        roughness,
        metalness,
      }),
  ),
);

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

const RAW_BUCKLE_FINISHES: readonly (readonly [
  BuckleHardwareFinishId,
  string,
  string,
  number,
  number,
])[] = [
  ['natural-brass', 'Solid Natural Brass', '#D4B45A', 0.28, 0.85],
  ['antique-brass', 'Antique Cast Brass', '#9C7E3D', 0.42, 0.78],
  ['polished-nickel', 'Polished Nickel Plate', '#D6D9DE', 0.18, 0.9],
  ['brushed-stainless', 'Brushed 316L Stainless', '#A8B0BA', 0.34, 0.85],
  ['pvd-black', 'PVD Matte Black', '#2A2D32', 0.42, 0.68],
  ['rose-gold', '18k Rose Gold Plate', '#D49A7A', 0.22, 0.88],
];

/** Real-world buckle & fastener metallic finishes (`R14b` §1, Buckleguy / Ashland / Hirsch). */
export const BUCKLE_HARDWARE_FINISHES: readonly BuckleHardwareFinish[] = Object.freeze(
  RAW_BUCKLE_FINISHES.map(([id, name, colorHex, roughness, metalness]) =>
    Object.freeze({ id, name, colorHex, roughness, metalness }),
  ),
);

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
