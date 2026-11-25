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

export const OWNER_TANNERIES: Readonly<Record<LeatherTanneryId, string>> = Object.freeze({
  horween: 'Horween Leathers',
  'wickett-and-craig': 'Wickett & Craig',
  tasman: 'Tasman',
  wyny: 'WYNY',
});

/**
 * Owner stocked hide profiles (`OWNER-INPUTS.md` §3.1).
 * All unmeasured stretch and wet-molding fields are explicitly `undefined`.
 */
export const OWNER_HIDE_LIBRARY: readonly HideMaterialProfile[] = Object.freeze([
  Object.freeze({
    id: 'horween-veg-retan-full-grain',
    tannery: 'horween',
    tanneryDisplayName: OWNER_TANNERIES.horween,
    name: 'Horween Veg-Retan Full-Grain',
    tannage: 'veg-retan',
    grain: 'full-grain',
    typicalWeightRangeOz: Object.freeze([3.5, 9.0] as const),
    defaultIsSplit: false,
    temper: 'medium-firm',
    stretchAlongBackbonePct: undefined,
    stretchAcrossBackbonePct: undefined,
    wetMoldingStretchLimitPct: undefined,
    measurementStatus: 'unmeasured',
    notes: 'Awaiting MEASUREMENT-KIT.md Tests 3-4 for directional stretch & wet-molding limits.',
  }),
  Object.freeze({
    id: 'wickett-and-craig-veg-tan-bridle',
    tannery: 'wickett-and-craig',
    tanneryDisplayName: OWNER_TANNERIES['wickett-and-craig'],
    name: 'Wickett & Craig Veg-Tan Bridle / Harness',
    tannage: 'veg-tan',
    grain: 'full-grain',
    typicalWeightRangeOz: Object.freeze([4.0, 12.0] as const),
    defaultIsSplit: false,
    temper: 'firm',
    stretchAlongBackbonePct: undefined,
    stretchAcrossBackbonePct: undefined,
    wetMoldingStretchLimitPct: undefined,
    measurementStatus: 'unmeasured',
    notes: 'Primary belt, holster, and structured goods veg-tan stock; stretch limits unmeasured.',
  }),
  Object.freeze({
    id: 'tasman-veg-tan-full-grain',
    tannery: 'tasman',
    tanneryDisplayName: OWNER_TANNERIES.tasman,
    name: 'Tasman Veg-Tan Full-Grain',
    tannage: 'veg-tan',
    grain: 'full-grain',
    typicalWeightRangeOz: Object.freeze([3.0, 10.0] as const),
    defaultIsSplit: false,
    temper: 'medium',
    stretchAlongBackbonePct: undefined,
    stretchAcrossBackbonePct: undefined,
    wetMoldingStretchLimitPct: undefined,
    measurementStatus: 'unmeasured',
    notes: 'Owner stocked Tasman veg-tan; directional stretch & wet-molding unmeasured.',
  }),
  Object.freeze({
    id: 'wyny-veg-retan-top-grain',
    tannery: 'wyny',
    tanneryDisplayName: OWNER_TANNERIES.wyny,
    name: 'WYNY Veg-Retan Top-Grain',
    tannage: 'veg-retan',
    grain: 'top-grain',
    typicalWeightRangeOz: Object.freeze([2.5, 8.0] as const),
    defaultIsSplit: true,
    temper: 'medium',
    stretchAlongBackbonePct: undefined,
    stretchAcrossBackbonePct: undefined,
    wetMoldingStretchLimitPct: undefined,
    measurementStatus: 'unmeasured',
    notes: 'Owner stocked WYNY veg-retan; directional stretch & wet-molding unmeasured.',
  }),
]);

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
