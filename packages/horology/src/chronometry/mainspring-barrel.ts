/**
 * Headless Horological Mainspring Barrel & Power-Reserve Engine (`EQ-HORO-010`, `Trap H1`, `Trap H6`).
 *
 * 100% pure IEEE-754 TypeScript (canonical `mm` Z-up, `horology` precision profile,
 * zero OCCT WASM, zero DOM/Three.js/storage imports per `ADR 012`).
 *
 * Implements classical horological barrel mechanics (Reymondin *Theory of Horology* Ch. 5):
 * - Classical `1/3` arbor-to-barrel diameter rule (`d_a / D_b` optimal `1/3`, window `[0.30, 0.36]`)
 * - `50%` equal-area annular occupancy maximizing usable turns (`N_wound - N_unwound`)
 * - Neutral-axis winding stress `sigma_flat = E * e / (2 * R_min)` with `R_min = d_a / 2 + e / 2`
 *   and optional heat-set S-spring inner-coil pre-curvature `R_0` (`sigma_work = (E*e/2)*|1/R_min - 1/R_0|`)
 * - Exact SI/horology torque & energy parity: `1 N·mm === 1 mN·m === 1 mJ === 1e-3 N·m`
 * - Fixed-bridle vs slipping-bridle torque curves `M(n)` and dual-bounded power reserve
 *   (`min(T_kinematic, T_energy)`) cross-checked against `HG-3` (`80/12 = 6.6667 h/turn`).
 */

import type {
  GearTrainKinematicReport,
  GearTrainKinematicsSpec,
} from '../kinematics/gear-train-kinematics.js';

export type ChronometryErrorCode =
  | 'INVALID_BARREL_PARAMS'
  | 'INVALID_MAINSPRING_PARAMS'
  | 'INVALID_GOING_TRAIN_PARAMS'
  | 'INVALID_BALANCE_PARAMS'
  | 'INVALID_HAIRSPRING_PARAMS'
  | 'INVALID_CHRONOMETRY_PARAMS'
  | 'INVALID_ESCAPEMENT_PARAMS';

/** Dedicated pure-TS domain error for Wave 25 chronometry (keeps `iso-286.ts` untouched). */
export class HorologyChronometryError extends RangeError {
  readonly code: ChronometryErrorCode;

  constructor(code: ChronometryErrorCode, message: string) {
    super(message);
    this.name = 'HorologyChronometryError';
    this.code = code;
  }
}

export type ChronometrySourceTag = 'reference-default' | 'owner-measured';

export type MainspringAlloyId = 'nivaflex-45-5' | 'carbon-c1095' | 'elgiloy';

export type MainspringBridleKind = 'fixed-bridle' | 'slipping-bridle';

export type CaliberChronometryPresetId =
  | 'hg3-18k'
  | 'wrist-28k8'
  | 'hg3-28k8-highbeat'
  | 'pocket-21k6'
  | 'hi-beat-36k';

export interface MainspringAlloySpec {
  readonly id: MainspringAlloyId;
  readonly label: string;
  readonly compositionNote: string;
  /** Young's modulus E in MPa (N/mm^2 = 1000 * GPa). */
  readonly elasticModulusMpa: number;
  /** 0.2% offset yield / elastic limit stress sigma_y in MPa (N/mm^2). */
  readonly yieldStrengthMpa: number;
  /** Alloy density in g/cm^3 (mg/mm^3). */
  readonly densityGPerCm3: number;
  /** Minimum recommended arbor-diameter-to-blade-thickness ratio (d_a / e). */
  readonly minRecommendedArborToBladeRatio: number;
  /** Inter-coil barrel hysteresis efficiency factor (dimensionless, 0 < eta <= 1). */
  readonly barrelCoilEfficiency: number;
  readonly sourceTag: 'reference-default';
  readonly citationNote: string;
}

/**
 * Exact physical conversion constants (`Trap H1`):
 * - `1 N·mm === 1 mN·m === 1e-3 N·m === 1e-3 J === 1 mJ` (exact SI identity)
 * - `1 gf·mm === 9.80665e-3 N·mm` (standard gravity `g_0 = 9.80665 m/s^2`)
 */
export const STANDARD_GRAVITY_M_PER_S2 = 9.80665;
export const NMM_PER_GFMM = STANDARD_GRAVITY_M_PER_S2 * 1e-3;
export const GFMM_PER_NMM = 1 / NMM_PER_GFMM;
export const MJ_PER_NMM = 1.0;

/** Minimum required barrel axial endshake clearance (`H_b - h >= 0.05 mm`). */
export const MIN_BARREL_AXIAL_CLEARANCE_MM = 0.05;
/** Classical `1/3` arbor-to-barrel diameter rule bounds `[0.30, 0.36]`. */
export const ONE_THIRD_RULE_MIN_RATIO = 0.3;
export const ONE_THIRD_RULE_MAX_RATIO = 0.36;
/** Power reserve pass threshold matching `HG-3` & modern mechanical calibers (hours). */
export const MIN_POWER_RESERVE_HOURS = 42.0;

const DEFAULT_STAGE_EFFICIENCIES: readonly number[] = Object.freeze([0.92, 0.92, 0.92, 0.92]);
const FIXED_BRIDLE_DEAD_FRACTION = 0.05;
const SLIPPING_BRIDLE_DEAD_FRACTION = 0.08;
const S_SPRING_NORM_DENOM = 0.82 / 1.06 + 0.18;

export const MAINSPRING_ALLOY_CATALOG: Readonly<Record<MainspringAlloyId, MainspringAlloySpec>> =
  Object.freeze({
    'nivaflex-45-5': Object.freeze({
      id: 'nivaflex-45-5',
      label: 'Nivaflex 45/5 (Co-Ni-Cr-Mo-Ti-Be)',
      compositionNote:
        'Non-magnetic precipitation-hardened Co-Ni-Cr superalloy (modern Swiss standard).',
      elasticModulusMpa: 215_000,
      yieldStrengthMpa: 2_300,
      densityGPerCm3: 8.5,
      minRecommendedArborToBladeRatio: 20,
      barrelCoilEfficiency: 0.86,
      sourceTag: 'reference-default',
      citationNote:
        'Reference-default engineering properties; TODO-OWNER: verify spring-lot datasheet & measure shop barrel coil-wall lubrication friction.',
    }),
    'carbon-c1095': Object.freeze({
      id: 'carbon-c1095',
      label: 'Carbon Steel C1095 / C100S (Blue-Tempered)',
      compositionNote: 'Classical quenched & tempered high-carbon watch spring steel.',
      elasticModulusMpa: 205_000,
      yieldStrengthMpa: 1_850,
      densityGPerCm3: 7.85,
      minRecommendedArborToBladeRatio: 24,
      barrelCoilEfficiency: 0.82,
      sourceTag: 'reference-default',
      citationNote:
        'Reference-default engineering properties; susceptible to permanent set & fatigue; TODO-OWNER: measure shop barrel coil-wall lubrication friction.',
    }),
    elgiloy: Object.freeze({
      id: 'elgiloy',
      label: 'Elgiloy (Co-Cr-Ni-Mo AMS 5833)',
      compositionNote: 'Corrosion-resistant, non-magnetic cobalt-chromium-nickel spring alloy.',
      elasticModulusMpa: 207_000,
      yieldStrengthMpa: 2_200,
      densityGPerCm3: 8.3,
      minRecommendedArborToBladeRatio: 20,
      barrelCoilEfficiency: 0.85,
      sourceTag: 'reference-default',
      citationNote:
        'Reference-default engineering properties; TODO-OWNER: verify spring-lot datasheet & measure shop barrel coil-wall lubrication friction.',
    }),
  });

export interface GoingTrainPowerInput {
  /** Barrel-wheel-to-center-pinion ratio (`Z_barrel / Z_center_pinion`), e.g., `80/12 = 6.6667`. */
  readonly barrelToCenterRatio: number;
  /** Per-stage mesh efficiencies (default `HG-3`: `[0.92, 0.92, 0.92, 0.92]` -> `0.7164`). */
  readonly stageEfficiencies?: readonly number[] | undefined;
  /** Optional direct composition with existing `GearTrainKinematicsSpec`. */
  readonly gearTrainSpec?: GearTrainKinematicsSpec | undefined;
  /** Optional direct composition with existing `GearTrainKinematicReport`. */
  readonly gearTrainReport?: GearTrainKinematicReport | undefined;
  /** Escapement average mechanical power demand in microwatts (`uW`), typically `1.0–4.5 uW`. */
  readonly escapementPowerDemandUw: number;
  /** Minimum barrel torque required to sustain healthy `>= 220 deg` balance amplitude (`N·mm`). */
  readonly minUsableBarrelTorqueNmm?: number | undefined;
}

export interface MainspringBarrelChronometryInput {
  /** Internal barrel drum diameter `D_b` (`mm`), e.g., `15.0 mm` (`HG-3`) or `10.6 mm` (`4 Hz` wrist). */
  readonly barrelInternalDiameterMm: number;
  /** Internal barrel axial height `H_b` (`mm`), must exceed `bladeHeightMm + 0.05 mm` endshake. */
  readonly barrelInternalHeightMm: number;
  /** Barrel arbor diameter `d_a` (`mm`); defaults to classic `1/3` rule `D_b / 3`. */
  readonly arborDiameterMm?: number | undefined;
  /** Mainspring blade radial thickness `e` (`mm`), e.g., `0.112 mm` (wrist) or `0.155 mm` (`16.5L`). */
  readonly bladeThicknessMm: number;
  /** Mainspring blade axial height `h` (`mm`), e.g., `1.40 mm` (wrist) or `1.70 mm` (`16.5L`). */
  readonly bladeHeightMm: number;
  /** Target annular area occupancy fraction `phi` in `[0.30, 0.65]`, optimal default `0.50` (`50%`). */
  readonly annularOccupancyFraction?: number | undefined;
  /** Optional explicit active length `L` (`mm`); overrides occupancy fraction when supplied. */
  readonly activeLengthMm?: number | undefined;
  readonly alloyId: MainspringAlloyId;
  readonly bridleKind: MainspringBridleKind;
  /**
   * Optional heat-set / S-spring inner-coil pre-curvature radius `R_0` (`mm`).
   * When omitted or `Infinity`, evaluates pure flat-strip Euler-Bernoulli stress
   * `sigma_flat = E * e / (2 * R_min)`. When finite (`> R_min`), evaluates curvature-change
   * working stress `sigma_work = (E * e / 2) * (1 / R_min - 1 / R_0)` and S-spring plateau curve.
   */
  readonly preCurvatureRadiusMm?: number | undefined;
  /** Slipping-bridle slip ratio `alpha_slip` in `(0.70, 0.98]`, default `0.90` when `slipping-bridle`. */
  readonly slippingBridleRatio?: number | undefined;
  /** Number of curve sample points across `[0, N_usable]`, integer in `[5, 101]`, default `25`. */
  readonly curveSamples?: number | undefined;
  readonly goingTrain: GoingTrainPowerInput;
}

export interface MainspringTorqueSample {
  readonly sampleIndex: number;
  /** Turns wound from run-down (`0` = fully unwound, `N_usable` = full wind). */
  readonly turnsWound: number;
  readonly windFraction: number;
  /** Delivered barrel torque `M(n)` in `N·mm` (`=== mN·m`) and classical horological `gf·mm`. */
  readonly torqueNmm: number;
  readonly torqueGfmm: number;
  /** Cumulative usable energy remaining from this wind state down to `0` wind (`mJ === N·mm·rad`). */
  readonly remainingEnergyMj: number;
  /** `true` if `torqueNmm >= minUsableBarrelTorqueNmm` (isochronous running zone). */
  readonly inIsochronousZone: boolean;
}

export interface MainspringBarrelAnalysis {
  readonly alloy: MainspringAlloySpec;
  readonly bridleKind: MainspringBridleKind;
  readonly barrelInternalDiameterMm: number;
  readonly barrelInternalHeightMm: number;
  readonly arborDiameterMm: number;
  /** Actual `d_a / D_b` ratio (classic optimal = `1/3 = 0.3333`). */
  readonly arborToBarrelRatio: number;
  readonly deviatesFromOneThirdRule: boolean;
  readonly bladeThicknessMm: number;
  readonly bladeHeightMm: number;
  readonly axialClearanceMm: number;
  readonly arborToBladeRatio: number;
  readonly freeAnnularAreaMm2: number;
  readonly occupiedSpringAreaMm2: number;
  readonly annularOccupancyFraction: number;
  readonly activeLengthMm: number;
  /** Exact area-conserving coil counts (`N_unwound` against wall, `N_wound` on arbor). */
  readonly unwoundCoilCount: number;
  readonly woundCoilCount: number;
  readonly theoreticalUsableTurns: number;
  /** Effective usable turns after hook/bridle dead-end allowance. */
  readonly usableTurns: number;
  /** Neutral-axis tightest winding radius `R_min = d_a / 2 + e / 2` (`Trap H1`). */
  readonly minNeutralAxisRadiusMm: number;
  /** Pure flat-strip bending stress `sigma_flat = E * e / (2 * R_min)` (`MPa`). */
  readonly flatStripBendingStressMpa: number;
  /** Working bending stress accounting for optional pre-curvature `R_0` (`MPa`). */
  readonly workingBendingStressMpa: number;
  /** Fatigue / elastic safety factor `SF = sigma_y / workingBendingStressMpa`. */
  readonly fatigueSafetyFactor: number;
  /** Elastic-limit bending moment cap `M_el = sigma_y * h * e^2 / 6` (`N·mm`). */
  readonly elasticLimitMomentNmm: number;
  readonly torqueMaxNmm: number;
  /** Mean plateau torque across `20%–80%` wind (`N·mm`). */
  readonly torquePlateauNmm: number;
  readonly torqueMinNmm: number;
  /** Torque drop ratio `(M_max - M_min) / M_max` (dimensionless) and plateau ratio `M_80 / M_20`. */
  readonly torqueDropRatio: number;
  readonly plateauRatio80To20: number;
  /** Slipping-bridle slip threshold (`N·mm`), `null` for `fixed-bridle`. */
  readonly slipTorqueThresholdNmm: number | null;
  /** Total usable mechanical energy delivered over `usableTurns` (`mJ`; `1 mJ === 1 N·mm·rad`). */
  readonly usableEnergyMj: number;
  /** Product of going-train stage efficiencies `eta_train = prod(eta_i)`. */
  readonly goingTrainEfficiency: number;
  readonly barrelToCenterRatio: number;
  readonly escapementPowerDemandUw: number;
  /** Kinematic turn-limited reserve `T_kin = usableTurns * barrelToCenterRatio` (hours). */
  readonly kinematicPowerReserveHours: number;
  /** Energy-limited reserve `T_energy = (E_usable * 1e-3 * eta_train) / (P_esc * 1e-6 * 3600)` (hours). */
  readonly energyPowerReserveHours: number;
  /** Effective power reserve `min(T_kin, T_energy)` (hours) + binding limiter tag. */
  readonly effectivePowerReserveHours: number;
  readonly reserveLimiter: 'kinematic-turns' | 'energy-budget';
  readonly curve: readonly MainspringTorqueSample[];
  readonly warnings: readonly string[];
  readonly passed: boolean;
}

function assertPositiveFinite(
  value: number,
  label: string,
  code: ChronometryErrorCode,
): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new HorologyChronometryError(
      code,
      `${label} (${String(value)}) must be finite and > 0.`,
    );
  }
}

function evaluateSSpringShapeFactor(u: number): number {
  const frac = (0.82 * (u / (u + 0.06)) + 0.18 * u * u * u) / S_SPRING_NORM_DENOM;
  return 0.5 + 0.5 * frac;
}

/**
 * Compute going-train total transmission efficiency `eta_train = prod(eta_i)` and
 * barrel-to-center ratio, composing directly with `GearTrainKinematicReport` or
 * `GearTrainKinematicsSpec` when supplied.
 */
export function computeGoingTrainPowerSummary(input: GoingTrainPowerInput): {
  readonly barrelToCenterRatio: number;
  readonly goingTrainEfficiency: number;
  readonly stageCount: number;
} {
  assertPositiveFinite(
    input.barrelToCenterRatio,
    'barrelToCenterRatio',
    'INVALID_GOING_TRAIN_PARAMS',
  );
  assertPositiveFinite(
    input.escapementPowerDemandUw,
    'escapementPowerDemandUw',
    'INVALID_GOING_TRAIN_PARAMS',
  );
  if (
    input.minUsableBarrelTorqueNmm !== undefined &&
    (!Number.isFinite(input.minUsableBarrelTorqueNmm) || input.minUsableBarrelTorqueNmm < 0)
  ) {
    throw new HorologyChronometryError(
      'INVALID_GOING_TRAIN_PARAMS',
      `minUsableBarrelTorqueNmm (${String(input.minUsableBarrelTorqueNmm)}) must be finite and >= 0.`,
    );
  }

  if (input.gearTrainReport !== undefined) {
    const eff = input.gearTrainReport.totalEfficiency;
    const stageCount = input.gearTrainReport.stageRatios.length;
    if (!Number.isFinite(eff) || eff <= 0 || eff > 1 || stageCount <= 0) {
      throw new HorologyChronometryError(
        'INVALID_GOING_TRAIN_PARAMS',
        `gearTrainReport.totalEfficiency (${String(eff)}) must be in (0, 1] with >= 1 stage.`,
      );
    }
    return {
      barrelToCenterRatio: input.barrelToCenterRatio,
      goingTrainEfficiency: eff,
      stageCount,
    };
  }

  if (input.gearTrainSpec !== undefined) {
    const stages = input.gearTrainSpec.stages;
    if (stages.length === 0) {
      throw new HorologyChronometryError(
        'INVALID_GOING_TRAIN_PARAMS',
        'gearTrainSpec.stages must contain at least one gear stage.',
      );
    }
    let eff = 1;
    for (const stage of stages) {
      const stageEff = stage.stageEfficiency ?? 0.92;
      if (!Number.isFinite(stageEff) || stageEff <= 0 || stageEff > 1) {
        throw new HorologyChronometryError(
          'INVALID_GOING_TRAIN_PARAMS',
          `Stage "${stage.stageId}" efficiency (${String(stageEff)}) must be finite and in (0, 1].`,
        );
      }
      eff *= stageEff;
    }
    return {
      barrelToCenterRatio: input.barrelToCenterRatio,
      goingTrainEfficiency: eff,
      stageCount: stages.length,
    };
  }

  const efficiencies = input.stageEfficiencies ?? DEFAULT_STAGE_EFFICIENCIES;
  if (efficiencies.length === 0) {
    throw new HorologyChronometryError(
      'INVALID_GOING_TRAIN_PARAMS',
      'stageEfficiencies must contain at least one stage efficiency.',
    );
  }
  let eff = 1;
  for (let i = 0; i < efficiencies.length; i += 1) {
    const stageEff = efficiencies[i]!;
    if (!Number.isFinite(stageEff) || stageEff <= 0 || stageEff > 1) {
      throw new HorologyChronometryError(
        'INVALID_GOING_TRAIN_PARAMS',
        `stageEfficiencies[${String(i)}] (${String(stageEff)}) must be finite and in (0, 1].`,
      );
    }
    eff *= stageEff;
  }

  return {
    barrelToCenterRatio: input.barrelToCenterRatio,
    goingTrainEfficiency: eff,
    stageCount: efficiencies.length,
  };
}

/**
 * Analyze mainspring barrel geometry, neutral-axis bending stress, fatigue safety factor,
 * torque delivery curve (`N·mm === mN·m === mJ`), and dual-bounded power reserve (`EQ-HORO-010`).
 */
export function analyzeMainspringBarrel(
  input: MainspringBarrelChronometryInput,
): MainspringBarrelAnalysis {
  const alloy = MAINSPRING_ALLOY_CATALOG[input.alloyId];
  if (alloy === undefined) {
    throw new HorologyChronometryError(
      'INVALID_MAINSPRING_PARAMS',
      `Unknown mainspring alloy "${String(input.alloyId)}".`,
    );
  }
  if (input.bridleKind !== 'fixed-bridle' && input.bridleKind !== 'slipping-bridle') {
    throw new HorologyChronometryError(
      'INVALID_MAINSPRING_PARAMS',
      `Invalid bridleKind "${String(input.bridleKind)}".`,
    );
  }

  assertPositiveFinite(
    input.barrelInternalDiameterMm,
    'barrelInternalDiameterMm',
    'INVALID_BARREL_PARAMS',
  );
  assertPositiveFinite(
    input.barrelInternalHeightMm,
    'barrelInternalHeightMm',
    'INVALID_BARREL_PARAMS',
  );
  assertPositiveFinite(input.bladeThicknessMm, 'bladeThicknessMm', 'INVALID_MAINSPRING_PARAMS');
  assertPositiveFinite(input.bladeHeightMm, 'bladeHeightMm', 'INVALID_MAINSPRING_PARAMS');

  const arborDiameterMm = input.arborDiameterMm ?? input.barrelInternalDiameterMm / 3;
  assertPositiveFinite(arborDiameterMm, 'arborDiameterMm', 'INVALID_BARREL_PARAMS');
  if (arborDiameterMm >= input.barrelInternalDiameterMm) {
    throw new HorologyChronometryError(
      'INVALID_BARREL_PARAMS',
      `arborDiameterMm (${String(arborDiameterMm)} mm) must be strictly < barrelInternalDiameterMm (${String(input.barrelInternalDiameterMm)} mm).`,
    );
  }

  const axialClearanceMm = input.barrelInternalHeightMm - input.bladeHeightMm;
  if (axialClearanceMm < MIN_BARREL_AXIAL_CLEARANCE_MM - 1e-12) {
    throw new HorologyChronometryError(
      'INVALID_BARREL_PARAMS',
      `Mainspring bladeHeightMm (${String(input.bladeHeightMm)} mm) leaves insufficient axial endshake (${axialClearanceMm.toFixed(4)} mm < ${String(MIN_BARREL_AXIAL_CLEARANCE_MM)} mm) inside barrelInternalHeightMm (${String(input.barrelInternalHeightMm)} mm).`,
    );
  }

  const barrelRadiusMm = 0.5 * input.barrelInternalDiameterMm;
  const arborRadiusMm = 0.5 * arborDiameterMm;
  const radialAnnulusMm = barrelRadiusMm - arborRadiusMm;
  if (radialAnnulusMm <= 2 * input.bladeThicknessMm) {
    throw new HorologyChronometryError(
      'INVALID_BARREL_PARAMS',
      `Radial annulus (${radialAnnulusMm.toFixed(4)} mm) must exceed 2 * bladeThicknessMm (${(2 * input.bladeThicknessMm).toFixed(4)} mm) to avoid overlapping coils.`,
    );
  }

  const freeAnnularAreaMm2 =
    Math.PI * (barrelRadiusMm * barrelRadiusMm - arborRadiusMm * arborRadiusMm);

  let activeLengthMm: number;
  let occupiedSpringAreaMm2: number;
  let annularOccupancyFraction: number;

  if (input.activeLengthMm !== undefined) {
    assertPositiveFinite(input.activeLengthMm, 'activeLengthMm', 'INVALID_MAINSPRING_PARAMS');
    activeLengthMm = input.activeLengthMm;
    occupiedSpringAreaMm2 = activeLengthMm * input.bladeThicknessMm;
    annularOccupancyFraction = occupiedSpringAreaMm2 / freeAnnularAreaMm2;
    if (annularOccupancyFraction >= 0.95) {
      throw new HorologyChronometryError(
        'INVALID_MAINSPRING_PARAMS',
        `activeLengthMm (${String(activeLengthMm)} mm) causes overlapping coils (annular occupancy ${(annularOccupancyFraction * 100).toFixed(1)}% >= 95%).`,
      );
    }
  } else {
    annularOccupancyFraction = input.annularOccupancyFraction ?? 0.5;
    if (
      !Number.isFinite(annularOccupancyFraction) ||
      annularOccupancyFraction < 0.3 ||
      annularOccupancyFraction > 0.65
    ) {
      throw new HorologyChronometryError(
        'INVALID_MAINSPRING_PARAMS',
        `annularOccupancyFraction (${String(annularOccupancyFraction)}) must be finite and in [0.30, 0.65].`,
      );
    }
    occupiedSpringAreaMm2 = annularOccupancyFraction * freeAnnularAreaMm2;
    activeLengthMm = occupiedSpringAreaMm2 / input.bladeThicknessMm;
  }

  const rUnwoundSq = barrelRadiusMm * barrelRadiusMm - occupiedSpringAreaMm2 / Math.PI;
  const rWoundSq = arborRadiusMm * arborRadiusMm + occupiedSpringAreaMm2 / Math.PI;
  const rUnwoundMm = Math.sqrt(rUnwoundSq);
  const rWoundMm = Math.sqrt(rWoundSq);

  const unwoundCoilCount = (barrelRadiusMm - rUnwoundMm) / input.bladeThicknessMm;
  const woundCoilCount = (rWoundMm - arborRadiusMm) / input.bladeThicknessMm;
  const theoreticalUsableTurns = woundCoilCount - unwoundCoilCount;

  const deadFraction =
    input.bridleKind === 'slipping-bridle'
      ? SLIPPING_BRIDLE_DEAD_FRACTION
      : FIXED_BRIDLE_DEAD_FRACTION;
  const usableTurns = theoreticalUsableTurns * (1 - deadFraction);

  const minNeutralAxisRadiusMm = arborRadiusMm + 0.5 * input.bladeThicknessMm;
  const maxNeutralAxisRadiusMm = barrelRadiusMm - 0.5 * input.bladeThicknessMm;

  const flatStripBendingStressMpa =
    (alloy.elasticModulusMpa * input.bladeThicknessMm) / (2 * minNeutralAxisRadiusMm);

  const hasFinitePreCurvature =
    input.preCurvatureRadiusMm !== undefined && input.preCurvatureRadiusMm !== Infinity;
  let workingBendingStressMpa = flatStripBendingStressMpa;

  if (hasFinitePreCurvature) {
    const r0 = input.preCurvatureRadiusMm!;
    if (!Number.isFinite(r0) || r0 <= minNeutralAxisRadiusMm) {
      throw new HorologyChronometryError(
        'INVALID_MAINSPRING_PARAMS',
        `preCurvatureRadiusMm (${String(r0)} mm) must be > minNeutralAxisRadiusMm (${minNeutralAxisRadiusMm.toFixed(4)} mm) or Infinity.`,
      );
    }
    workingBendingStressMpa =
      0.5 * alloy.elasticModulusMpa * input.bladeThicknessMm * (1 / minNeutralAxisRadiusMm - 1 / r0);
  }

  let slippingBridleRatio: number | null = null;
  if (input.bridleKind === 'slipping-bridle') {
    const ratio = input.slippingBridleRatio ?? 0.9;
    if (!Number.isFinite(ratio) || ratio <= 0.7 || ratio > 0.98) {
      throw new HorologyChronometryError(
        'INVALID_MAINSPRING_PARAMS',
        `slippingBridleRatio (${String(ratio)}) must be finite and in (0.70, 0.98].`,
      );
    }
    slippingBridleRatio = ratio;
  }

  const curveSamples = input.curveSamples ?? 25;
  if (!Number.isInteger(curveSamples) || curveSamples < 5 || curveSamples > 101) {
    throw new HorologyChronometryError(
      'INVALID_MAINSPRING_PARAMS',
      `curveSamples (${String(curveSamples)}) must be an integer in [5, 101].`,
    );
  }

  const trainSummary = computeGoingTrainPowerSummary(input.goingTrain);

  const fatigueSafetyFactor = alloy.yieldStrengthMpa / workingBendingStressMpa;
  const sectionModulusMm3 = (input.bladeHeightMm * input.bladeThicknessMm * input.bladeThicknessMm) / 6;
  const bladeSecondMomentMm4 =
    (input.bladeHeightMm * input.bladeThicknessMm * input.bladeThicknessMm * input.bladeThicknessMm) /
    12;
  const elasticLimitMomentNmm = alloy.yieldStrengthMpa * sectionModulusMm3;

  const uncappedPeakMomentNmm = hasFinitePreCurvature
    ? alloy.barrelCoilEfficiency *
      Math.min(elasticLimitMomentNmm, workingBendingStressMpa * sectionModulusMm3)
    : alloy.barrelCoilEfficiency *
      Math.min(
        elasticLimitMomentNmm,
        (alloy.elasticModulusMpa * bladeSecondMomentMm4) / minNeutralAxisRadiusMm,
      );

  const slipTorqueThresholdNmm =
    slippingBridleRatio !== null ? slippingBridleRatio * uncappedPeakMomentNmm : null;

  const evaluateRawTorqueNmm = (u: number): number => {
    let raw: number;
    if (hasFinitePreCurvature) {
      raw = uncappedPeakMomentNmm * evaluateSSpringShapeFactor(u);
    } else {
      const rActive =
        maxNeutralAxisRadiusMm - u * (maxNeutralAxisRadiusMm - minNeutralAxisRadiusMm);
      const bendingMoment = (alloy.elasticModulusMpa * bladeSecondMomentMm4) / rActive;
      raw = alloy.barrelCoilEfficiency * Math.min(elasticLimitMomentNmm, bendingMoment);
    }
    return slipTorqueThresholdNmm !== null ? Math.min(raw, slipTorqueThresholdNmm) : raw;
  };

  // Precompute plateau torque across [0.20, 0.80] and M_80 / M_20 ratio
  const torqueAt20Nmm = evaluateRawTorqueNmm(0.2);
  const torqueAt80Nmm = evaluateRawTorqueNmm(0.8);
  const plateauRatio80To20 = torqueAt80Nmm / torqueAt20Nmm;

  const rawTorques: number[] = [];
  const turnsArr: number[] = [];
  const uArr: number[] = [];
  let plateauSum = 0;
  let plateauCount = 0;

  for (let i = 0; i < curveSamples; i += 1) {
    const u = i / (curveSamples - 1);
    const turns = u * usableTurns;
    const torque = evaluateRawTorqueNmm(u);
    uArr.push(u);
    turnsArr.push(turns);
    rawTorques.push(torque);
    if (u >= 0.2 - 1e-12 && u <= 0.8 + 1e-12) {
      plateauSum += torque;
      plateauCount += 1;
    }
  }

  const torquePlateauNmm = plateauCount > 0 ? plateauSum / plateauCount : evaluateRawTorqueNmm(0.5);
  const torqueMaxNmm = rawTorques[curveSamples - 1]!;
  const torqueMinNmm = rawTorques[0]!;
  const torqueDropRatio = (torqueMaxNmm - torqueMinNmm) / torqueMaxNmm;
  const minUsableTorqueNmm = input.goingTrain.minUsableBarrelTorqueNmm ?? 0.5 * torquePlateauNmm;

  const curve: MainspringTorqueSample[] = [];
  let cumulativeEnergyMj = 0;
  for (let i = 0; i < curveSamples; i += 1) {
    if (i > 0) {
      const deltaThetaRad = 2 * Math.PI * (turnsArr[i]! - turnsArr[i - 1]!);
      const meanTorqueNmm = 0.5 * (rawTorques[i - 1]! + rawTorques[i]!);
      cumulativeEnergyMj += meanTorqueNmm * deltaThetaRad * MJ_PER_NMM;
    }
    const torqueNmm = rawTorques[i]!;
    curve.push({
      sampleIndex: i,
      turnsWound: turnsArr[i]!,
      windFraction: uArr[i]!,
      torqueNmm,
      torqueGfmm: torqueNmm * GFMM_PER_NMM,
      remainingEnergyMj: cumulativeEnergyMj,
      inIsochronousZone: torqueNmm >= minUsableTorqueNmm,
    });
  }

  const usableEnergyMj = cumulativeEnergyMj;
  const kinematicPowerReserveHours = usableTurns * trainSummary.barrelToCenterRatio;
  const energyPowerReserveHours =
    (usableEnergyMj * 1e-3 * trainSummary.goingTrainEfficiency) /
    (input.goingTrain.escapementPowerDemandUw * 1e-6 * 3600);
  const effectivePowerReserveHours = Math.min(kinematicPowerReserveHours, energyPowerReserveHours);
  const reserveLimiter: 'kinematic-turns' | 'energy-budget' =
    energyPowerReserveHours < kinematicPowerReserveHours ? 'energy-budget' : 'kinematic-turns';

  const arborToBarrelRatio = arborDiameterMm / input.barrelInternalDiameterMm;
  const deviatesFromOneThirdRule =
    arborToBarrelRatio < ONE_THIRD_RULE_MIN_RATIO - 1e-12 ||
    arborToBarrelRatio > ONE_THIRD_RULE_MAX_RATIO + 1e-12;
  const arborToBladeRatio = arborDiameterMm / input.bladeThicknessMm;

  const warnings: string[] = [];
  if (deviatesFromOneThirdRule) {
    warnings.push(
      `Arbor-to-barrel ratio d_a/D_b = ${arborToBarrelRatio.toFixed(4)} deviates from classical 1/3 rule window [${String(ONE_THIRD_RULE_MIN_RATIO)}, ${String(ONE_THIRD_RULE_MAX_RATIO)}].`,
    );
  }
  if (arborToBladeRatio < alloy.minRecommendedArborToBladeRatio) {
    warnings.push(
      `Arbor-to-blade ratio d_a/e = ${arborToBladeRatio.toFixed(2)} is below ${alloy.label} recommended minimum (${String(alloy.minRecommendedArborToBladeRatio)}).`,
    );
  }
  if (fatigueSafetyFactor < 1.0) {
    warnings.push(
      `Plastic yield exceeded: working bending stress ${workingBendingStressMpa.toFixed(1)} MPa > ${alloy.label} yield strength ${String(alloy.yieldStrengthMpa)} MPa (SF = ${fatigueSafetyFactor.toFixed(3)} < 1.0).`,
    );
  } else if (fatigueSafetyFactor < 1.15) {
    warnings.push(
      `Low fatigue margin: SF = ${fatigueSafetyFactor.toFixed(3)} (< 1.15); consider larger arbor or pre-formed inner coil.`,
    );
  }
  if (effectivePowerReserveHours < MIN_POWER_RESERVE_HOURS) {
    warnings.push(
      `Effective power reserve ${effectivePowerReserveHours.toFixed(2)} h (${reserveLimiter}) is below ${MIN_POWER_RESERVE_HOURS.toFixed(1)} h target.`,
    );
  }
  if (torquePlateauNmm < minUsableTorqueNmm) {
    warnings.push(
      `Plateau torque ${torquePlateauNmm.toFixed(3)} N·mm is below minimum usable barrel torque ${minUsableTorqueNmm.toFixed(3)} N·mm.`,
    );
  }

  const passed =
    fatigueSafetyFactor >= 1.0 &&
    effectivePowerReserveHours >= MIN_POWER_RESERVE_HOURS &&
    torquePlateauNmm >= minUsableTorqueNmm;

  return {
    alloy,
    bridleKind: input.bridleKind,
    barrelInternalDiameterMm: input.barrelInternalDiameterMm,
    barrelInternalHeightMm: input.barrelInternalHeightMm,
    arborDiameterMm,
    arborToBarrelRatio,
    deviatesFromOneThirdRule,
    bladeThicknessMm: input.bladeThicknessMm,
    bladeHeightMm: input.bladeHeightMm,
    axialClearanceMm,
    arborToBladeRatio,
    freeAnnularAreaMm2,
    occupiedSpringAreaMm2,
    annularOccupancyFraction,
    activeLengthMm,
    unwoundCoilCount,
    woundCoilCount,
    theoreticalUsableTurns,
    usableTurns,
    minNeutralAxisRadiusMm,
    flatStripBendingStressMpa,
    workingBendingStressMpa,
    fatigueSafetyFactor,
    elasticLimitMomentNmm,
    torqueMaxNmm,
    torquePlateauNmm,
    torqueMinNmm,
    torqueDropRatio,
    plateauRatio80To20,
    slipTorqueThresholdNmm,
    usableEnergyMj,
    goingTrainEfficiency: trainSummary.goingTrainEfficiency,
    barrelToCenterRatio: trainSummary.barrelToCenterRatio,
    escapementPowerDemandUw: input.goingTrain.escapementPowerDemandUw,
    kinematicPowerReserveHours,
    energyPowerReserveHours,
    effectivePowerReserveHours,
    reserveLimiter,
    curve,
    warnings,
    passed,
  };
}
