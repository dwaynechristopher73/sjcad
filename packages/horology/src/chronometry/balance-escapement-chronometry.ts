/**
 * Headless Balance-Hairspring Oscillator, Exact Bessel `J_1` Poise Error,
 * Timegrapher/Escapement Diagnostics & ISO 3159 / COSC Screening Engine
 * (`EQ-HORO-011`, `Trap H2`–`Trap H6`).
 *
 * 100% pure IEEE-754 TypeScript (canonical `mm` Z-up, `horology` precision profile,
 * zero OCCT WASM, zero DOM/Three.js/storage imports per `ADR 012`).
 * Composes `analyzeSwissLeverEscapement()` directly from `../kinematics/escapements.js`.
 */

import {
  analyzeSwissLeverEscapement,
  type SwissLeverEscapementAnalysis,
  type SwissLeverEscapementParams,
} from '../kinematics/escapements.js';
import {
  analyzeMainspringBarrel,
  HorologyChronometryError,
  STANDARD_GRAVITY_M_PER_S2,
  type CaliberChronometryPresetId,
  type MainspringBarrelAnalysis,
  type MainspringBarrelChronometryInput,
} from './mainspring-barrel.js';

export type HairspringAlloyId = 'nivarox-1' | 'elinvar' | 'silicon-sio2';
export type HairspringCurveKind = 'phillips-overcoil' | 'flat-hairspring';
export type CoscPositionId = 'DU' | 'DD' | 'CU' | 'CD' | 'CL' | 'CR';
export type Iso3159Category = 'category-1' | 'category-2';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const SECONDS_PER_DAY = 86_400;
const REFERENCE_ISOCHRONISM_AMPLITUDE_DEG = 270;
const PHILLIPS_GROSSMANN_COEFF = 0.002;
const FLAT_GROSSMANN_COEFF = 0.024;

/** Exact first positive root of Bessel function `J_1(x) = 0` (`3.8317059702075125 rad`). */
export const BESSEL_J1_FIRST_ZERO_RAD = 3.8317059702075125;
/** Exact balance amplitude where vertical poise rate deviation vanishes (`219.540580 deg`). */
export const POISE_NULL_AMPLITUDE_DEG = BESSEL_J1_FIRST_ZERO_RAD * RAD_TO_DEG;

export const ISO_3159_NON_ACCREDITATION_DISCLAIMER =
  'Engineering pre-screening audit against ISO 3159 reference-default criteria; NOT an official COSC chronometer certificate or accredited metrology test. TODO-OWNER: calibrate against shop timegrapher & thermal chamber.';

export interface HairspringAlloySpec {
  readonly id: HairspringAlloyId;
  readonly label: string;
  /** Young's modulus `E` in `MPa` (`N/mm^2`). */
  readonly elasticModulusMpa: number;
  /** Thermoelastic rate drift coefficient in `s/(day·degC)` (`reference-default`). */
  readonly thermalRateCoeffSPerDayPerC: number;
  readonly isNonMagnetic: boolean;
  readonly sourceTag: 'reference-default';
  readonly citationNote: string;
}

export const HAIRSPRING_ALLOY_CATALOG: Readonly<Record<HairspringAlloyId, HairspringAlloySpec>> =
  Object.freeze({
    'nivarox-1': Object.freeze({
      id: 'nivarox-1',
      label: 'Nivarox-1 (Fe-Ni-Cr-Ti-Be)',
      elasticModulusMpa: 190_000,
      thermalRateCoeffSPerDayPerC: -0.18,
      isNonMagnetic: true,
      sourceTag: 'reference-default',
      citationNote:
        'Reference-default chronometer-grade hairspring alloy; TODO-OWNER: verify lot thermoelastic drift on shop thermal chamber.',
    }),
    elinvar: Object.freeze({
      id: 'elinvar',
      label: 'Elinvar (Fe-Ni-Cr Classical)',
      elasticModulusMpa: 185_000,
      thermalRateCoeffSPerDayPerC: -0.35,
      isNonMagnetic: false,
      sourceTag: 'reference-default',
      citationNote:
        'Reference-default classical Guillaume thermoelastic alloy; TODO-OWNER: verify thermal rate drift.',
    }),
    'silicon-sio2': Object.freeze({
      id: 'silicon-sio2',
      label: 'Temperature-Compensated Silicon (Si/SiO2)',
      elasticModulusMpa: 165_000,
      thermalRateCoeffSPerDayPerC: -0.05,
      isNonMagnetic: true,
      sourceTag: 'reference-default',
      citationNote:
        'Reference-default DRIE single-crystal Si + SiO2 thermal oxide layer; TODO-OWNER: verify foundry batch stiffness.',
    }),
  });

export interface Iso3159Thresholds {
  readonly category: Iso3159Category;
  readonly description: string;
  /** Criterion 1: signed mean daily rate interval `[min, max]` (`s/day`). */
  readonly meanDailyRateMinSPerDay: number;
  readonly meanDailyRateMaxSPerDay: number;
  /** Criterion 2: unsigned mean variation in rates `<= max` (`s/day`). */
  readonly maxMeanDailyVariationSPerDay: number;
  /** Criterion 3: unsigned greatest variation in rates `<= max` (`s/day`). */
  readonly maxGreatestDailyVariationSPerDay: number;
  /** Criterion 4: signed vertical-minus-horizontal rate interval `[min, max]` (`s/day`). */
  readonly verticalMinusHorizontalMinSPerDay: number;
  readonly verticalMinusHorizontalMaxSPerDay: number;
  /** Criterion 5: unsigned largest variation / max positional spread `<= max` (`s/day`). */
  readonly maxPositionalSpreadSPerDay: number;
  /** Criterion 6: unsigned thermal variation per degC `|c_T| <= max` (`s/(day·degC)`). */
  readonly maxThermalCoeffAbsSPerDayPerC: number;
  /** Criterion 7: signed resumption of rate interval `[min, max]` (`s/day`). */
  readonly resumptionMinSPerDay: number;
  readonly resumptionMaxSPerDay: number;
  readonly sourceTag: 'reference-default';
}

export const ISO_3159_THRESHOLDS: Readonly<Record<Iso3159Category, Iso3159Thresholds>> =
  Object.freeze({
    'category-1': Object.freeze({
      category: 'category-1',
      description: 'ISO 3159 Category 1 (movement diameter > 20 mm or area > 314 mm^2)',
      meanDailyRateMinSPerDay: -4.0,
      meanDailyRateMaxSPerDay: 6.0,
      maxMeanDailyVariationSPerDay: 2.0,
      maxGreatestDailyVariationSPerDay: 5.0,
      verticalMinusHorizontalMinSPerDay: -6.0,
      verticalMinusHorizontalMaxSPerDay: 8.0,
      maxPositionalSpreadSPerDay: 10.0,
      maxThermalCoeffAbsSPerDayPerC: 0.6,
      resumptionMinSPerDay: -5.0,
      resumptionMaxSPerDay: 5.0,
      sourceTag: 'reference-default',
    }),
    'category-2': Object.freeze({
      category: 'category-2',
      description: 'ISO 3159 Category 2 (movement diameter <= 20 mm and area <= 314 mm^2)',
      meanDailyRateMinSPerDay: -5.0,
      meanDailyRateMaxSPerDay: 8.0,
      maxMeanDailyVariationSPerDay: 3.4,
      maxGreatestDailyVariationSPerDay: 7.0,
      verticalMinusHorizontalMinSPerDay: -8.0,
      verticalMinusHorizontalMaxSPerDay: 10.0,
      maxPositionalSpreadSPerDay: 15.0,
      maxThermalCoeffAbsSPerDayPerC: 0.7,
      resumptionMinSPerDay: -6.0,
      resumptionMaxSPerDay: 6.0,
      sourceTag: 'reference-default',
    }),
  });

export interface BalanceHairspringInput {
  /** Balance wheel moment of inertia `I` in `g·mm^2` (canonical; `SI = I * 1e-9 kg·m^2`, `1 g·mm^2 === 1000 mg·mm^2`). */
  readonly balanceInertiaGmm2: number;
  /** Balance wheel mass `m` in grams (`g`), e.g., `0.08 g` (wrist) or `0.35 g` (`16.5L`). */
  readonly balanceMassG: number;
  readonly hairspringAlloyId: HairspringAlloyId;
  readonly hairspringCurveKind: HairspringCurveKind;
  /** Hairspring coil axial height `b` (`mm`) — strictly `> radialThicknessHMm` (`Trap H2`). */
  readonly bladeHeightBMm: number;
  /** Hairspring radial blade thickness `h` (`mm`) — cubed in `k = E * b * h^3 / (12 * L)` (`Trap H2`). */
  readonly radialThicknessHMm: number;
  /** Active hairspring pinning-to-collet length `L` (`mm`). */
  readonly activeLengthMm: number;
  /** Inner collet pinning radius `r_0` (`mm`), used in Grossmann eccentricity perturbation (default `0.65`). */
  readonly innerColletRadiusMm?: number | undefined;
  /** Static balance poise center-of-mass eccentricity `Delta_r_poise` in micrometers (`um`, `>= 0`). */
  readonly poiseErrorUm: number;
  /** Heavy-spot azimuth angle `phi_heavy` in degrees (`0 deg` = bottom in `CU` position), default `0`. */
  readonly heavySpotPhaseDeg?: number | undefined;
  /** Mean operating amplitude `theta_0` in degrees (horizontal `DU/DD` at full wind), default `285`. */
  readonly nominalAmplitudeDeg: number;
  /** Vertical amplitude drop relative to horizontal (`deg`), default `25 deg` (pivot friction). */
  readonly verticalAmplitudeDropDeg?: number | undefined;
  /** Base horizontal regulation offset at `23 degC` (`s/day`), default `0.5 s/day`. */
  readonly baseRegulationOffsetSPerDay?: number | undefined;
}

export interface PoiseErrorSample {
  readonly amplitudeDeg: number;
  readonly amplitudeRad: number;
  /** Exact Bessel `J_1(theta_0) / theta_0` kernel (`0` at `theta_0 = 3.8317059702 rad = 219.540580 deg`). */
  readonly besselKernel: number;
  /** Vertical positional rate deviation `Delta R_poise` (`s/day`) for heavy-spot-down (`cos(phi) = 1`). */
  readonly verticalRateDeltaSPerDay: number;
}

export interface BalanceOscillatorAnalysis {
  readonly balanceInertiaGmm2: number;
  readonly balanceInertiaKgM2: number;
  readonly hairspringAlloy: HairspringAlloySpec;
  readonly hairspringCurveKind: HairspringCurveKind;
  /** Bending stiffness `k = E * b * h^3 / (12 * L)` in `N·mm/rad` and SI `N·m/rad`. */
  readonly stiffnessNmmPerRad: number;
  readonly stiffnessNmPerRad: number;
  /** Natural angular frequency `omega_0 = sqrt(k_SI / I_SI)` (`rad/s`). */
  readonly angularFrequencyRadPerS: number;
  /** Oscillation frequency `f = omega_0 / (2 * pi)` (`Hz`). */
  readonly frequencyHz: number;
  /** Beat rate `VPH = 7200 * f` (`vibrations per hour`: `18,000 / 21,600 / 28,800 / 36,000`). */
  readonly beatRateVph: number;
  /** Full oscillation period `T = 1 / f` (`s`) and half-period beat interval `T / 2` (`ms`). */
  readonly periodS: number;
  readonly halfPeriodBeatMs: number;
  /** Static unbalance moment `U = m * r_poise` in `g·mm` and SI `kg·m`. */
  readonly staticUnbalanceGmm: number;
  readonly staticUnbalanceKgM: number;
  /** Exact poise-error null crossing amplitude (`j_{1,1} = 3.8317059702 rad = 219.540580 deg`). */
  readonly poiseNullAmplitudeDeg: number;
  /** Isochronism rate drift (`220 deg -> 300 deg`) due to hairspring terminal geometry (`s/day`). */
  readonly hairspringIsochronismDeltaSPerDay: number;
  /** Poise rate curve across `180 deg..320 deg` including exact `219.540580 deg` null crossing. */
  readonly poiseCurve: readonly PoiseErrorSample[];
  readonly warnings: readonly string[];
}

export interface TimegrapherDiagnosticInput {
  /** Measured or modeled beat error `|t_tick - t_tock|` in milliseconds (`>= 0`, `< halfPeriodBeatMs`). */
  readonly beatErrorMs: number;
  /** Timegrapher balance-roller lift angle `alpha_lift` in degrees (typical `48–54 deg`, valid `[30, 65]`). */
  readonly balanceLiftAngleDeg: number;
  /** Optional assumed timegrapher lift angle setting (`deg`) to evaluate acoustic amplitude inflation (`Trap H4`). */
  readonly assumedTimegrapherLiftAngleDeg?: number | undefined;
  /** Optional Swiss lever escapement geometry params passed directly to `analyzeSwissLeverEscapement()`. */
  readonly escapementParams?: SwissLeverEscapementParams | undefined;
  /** Escapement energy transmission efficiency `eta_esc` (Swiss lever typical `0.32–0.42`, default `0.36`). */
  readonly escapementEfficiency?: number | undefined;
  /** Oscillator quality factor `Q` (typical `220–320`, default `260`). */
  readonly oscillatorQualityFactor?: number | undefined;
}

export interface EscapementChronometryAudit {
  /** Composed verbatim from existing `packages/horology/src/kinematics/escapements.ts`. */
  readonly swissLever: SwissLeverEscapementAnalysis;
  /** Pallet fork angular lift (`deg`, `~10.0–10.5 deg`) vs balance-roller lift angle (`deg`, `48–54 deg`) (`Trap H4`). */
  readonly palletForkLiftAngleDeg: number;
  readonly balanceLiftAngleDeg: number;
  readonly impliedLeverRatio: number;
  readonly beatErrorMs: number;
  readonly halfPeriodBeatMs: number;
  readonly workshopBeatErrorPass: boolean;
  readonly beatErrorSeverity: 'ok' | 'warning' | 'fail';
  /** Timegrapher acoustic impulse duration `Delta_t_impulse` at nominal amplitude (`ms`). */
  readonly impulseDurationMs: number;
  /** Indicated amplitude (`deg`) when timegrapher is configured with `assumedTimegrapherLiftAngleDeg` (`Trap H4`). */
  readonly indicatedAmplitudeDeg: number;
  /** Acoustic amplitude error `indicatedAmplitudeDeg - nominalAmplitudeDeg` (`deg`). */
  readonly liftAngleAmplitudeErrorDeg: number;
  /** Local lift-angle sensitivity `d(theta_indicated) / d(alpha_lift)` (`deg amplitude per deg lift`). */
  readonly liftAngleSensitivityDegPerDeg: number;
  /** Predicted steady-state balance amplitude at plateau barrel torque vs `24 h` wind (`deg`). */
  readonly predictedAmplitudeFullWindDeg: number;
  readonly predictedAmplitude24hDeg: number;
  readonly amplitudeStatus: 'low-stall-risk' | 'optimal' | 'high-rebanking-risk';
  /** Required escapement mechanical power `P_esc = (pi * f * I * omega_0^2 * theta_0^2) / (Q * eta_esc)` (`uW`). */
  readonly computedEscapementPowerUw: number;
  readonly warnings: readonly string[];
  readonly passed: boolean;
}

export interface CoscPositionRate {
  readonly position: CoscPositionId;
  readonly orientation: 'horizontal' | 'vertical';
  readonly amplitudeDeg: number;
  readonly poiseDeltaSPerDay: number;
  readonly isochronismDeltaSPerDay: number;
  readonly dailyRateSPerDay: number;
}

export interface CoscThermalRatePoint {
  readonly temperatureC: 8 | 23 | 38;
  readonly dailyRateSPerDay: number;
}

export interface CoscAuditOptions {
  /** Explicit ISO 3159 category override (`'category-1'` vs `'category-2'`). */
  readonly category?: Iso3159Category | undefined;
  /** Movement diameter (`mm`); Category 2 applies when `diameter <= 20 mm` AND `area <= 314 mm^2`. */
  readonly movementDiameterMm?: number | undefined;
  /** Movement area (`mm^2`); defaults to `pi * (D/2)^2` when `movementDiameterMm` is supplied. */
  readonly movementAreaMm2?: number | undefined;
  /** Optional explicit resumption of rate (Day 15 minus Day 1–2 mean, `s/day`). */
  readonly resumptionOfRateSPerDay?: number | undefined;
}

export interface Iso3159CriteriaMetricsInput {
  readonly category: Iso3159Category;
  readonly meanDailyRateSPerDay: number;
  readonly meanDailyVariationSPerDay: number;
  readonly greatestDailyVariationSPerDay: number;
  readonly verticalMinusHorizontalSPerDay: number;
  readonly maxPositionalSpreadSPerDay: number;
  readonly thermalCoeffSPerDayPerC: number;
  readonly resumptionOfRateSPerDay: number;
}

export interface Iso3159CriteriaEvaluation {
  readonly category: Iso3159Category;
  readonly thresholds: Iso3159Thresholds;
  readonly meanDailyRatePass: boolean;
  readonly meanDailyVariationPass: boolean;
  readonly greatestDailyVariationPass: boolean;
  readonly verticalMinusHorizontalPass: boolean;
  readonly maxPositionalSpreadPass: boolean;
  readonly thermalCoeffPass: boolean;
  readonly resumptionOfRatePass: boolean;
  readonly allCriteriaPassed: boolean;
}

export interface CoscChronometerAudit {
  readonly sourceTag: 'reference-default';
  readonly disclaimer: string;
  readonly category: Iso3159Category;
  readonly thresholds: Iso3159Thresholds;
  readonly positions: readonly CoscPositionRate[];
  readonly thermalPoints: readonly CoscThermalRatePoint[];
  /** Criterion 1: Mean daily rate across positions at `23 degC` (Cat 1 `[-4.0, +6.0]`, Cat 2 `[-5.0, +8.0]` `s/day`). */
  readonly meanDailyRateSPerDay: number;
  readonly meanDailyRatePass: boolean;
  /** Criterion 2: Mean absolute variation between consecutive positional pairs (Cat 1 `<= 2.0`, Cat 2 `<= 3.4` `s/day`). */
  readonly meanDailyVariationSPerDay: number;
  readonly meanDailyVariationPass: boolean;
  /** Criterion 3: Greatest variation between consecutive positional pairs (Cat 1 `<= 5.0`, Cat 2 `<= 7.0` `s/day`). */
  readonly greatestDailyVariationSPerDay: number;
  readonly greatestDailyVariationPass: boolean;
  /** Criterion 4: Vertical mean minus Horizontal mean (Cat 1 `[-6.0, +8.0]`, Cat 2 `[-8.0, +10.0]` `s/day`). */
  readonly verticalMinusHorizontalSPerDay: number;
  readonly verticalMinusHorizontalPass: boolean;
  /** Criterion 5: Max spread `max(R_i) - min(R_i)` across positions (Cat 1 `<= 10.0`, Cat 2 `<= 15.0` `s/day`). */
  readonly maxPositionalSpreadSPerDay: number;
  readonly maxPositionalSpreadPass: boolean;
  /** Criterion 6: Thermal coefficient `(R_38 - R_8) / 30` (Cat 1 `|c_T| <= 0.6`, Cat 2 `<= 0.7` `s/(day·degC)`). */
  readonly thermalCoeffSPerDayPerC: number;
  readonly thermalCoeffPass: boolean;
  /** Criterion 7: Resumption of rate (Cat 1 `[-5.0, +5.0]`, Cat 2 `[-6.0, +6.0]` `s/day`). */
  readonly resumptionOfRateSPerDay: number;
  readonly resumptionOfRatePass: boolean;
  readonly allCriteriaPassed: boolean;
}

export interface ChronometryWorkbenchInput {
  readonly presetId?: CaliberChronometryPresetId | undefined;
  readonly barrel: MainspringBarrelChronometryInput;
  readonly balance: BalanceHairspringInput;
  readonly timegrapher: TimegrapherDiagnosticInput;
  readonly coscOptions?: CoscAuditOptions | undefined;
}

export interface ChronometryWorkbenchReport {
  readonly schemaVersion: '1.0.0';
  readonly presetId: CaliberChronometryPresetId | 'custom';
  readonly precisionProfile: 'horology';
  readonly barrel: MainspringBarrelAnalysis;
  readonly oscillator: BalanceOscillatorAnalysis;
  readonly escapementAudit: EscapementChronometryAudit;
  readonly coscAudit: CoscChronometerAudit;
  readonly allPassed: boolean;
  readonly warnings: readonly string[];
  /** Deterministic `K-08 3×` byte-identical Markdown bench timing sheet. */
  readonly timingSheetMarkdown: string;
  /** Deterministic `K-08 3×` byte-identical JSON bench report. */
  readonly reportJson: string;
}

const DEFAULT_POISE_AMPLITUDES_DEG: readonly number[] = Object.freeze([
  180,
  200,
  POISE_NULL_AMPLITUDE_DEG,
  220,
  240,
  260,
  270,
  285,
  300,
  320,
]);

function assertPositiveFinite(
  value: number,
  label: string,
  code:
    | 'INVALID_BALANCE_PARAMS'
    | 'INVALID_HAIRSPRING_PARAMS'
    | 'INVALID_CHRONOMETRY_PARAMS'
    | 'INVALID_ESCAPEMENT_PARAMS',
): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new HorologyChronometryError(
      code,
      `${label} (${String(value)}) must be finite and > 0.`,
    );
  }
}

/**
 * Exact IEEE-754 Bessel function of the first kind of order 1, `J_1(x)` (`Trap H3`).
 *
 * Uses convergent alternating power series for `|x| <= 14` (`<= 1e-15` near `x_{1,1} = 3.8317059702075125`)
 * and Hankel asymptotic expansion (`P_1(x), Q_1(x)`) for `|x| > 14`, with exact odd symmetry `J_1(-x) = -J_1(x)`.
 */
export function besselJ1(xRad: number): number {
  if (!Number.isFinite(xRad)) {
    throw new HorologyChronometryError(
      'INVALID_CHRONOMETRY_PARAMS',
      `besselJ1 argument (${String(xRad)}) must be finite.`,
    );
  }
  if (xRad === 0) {
    return 0;
  }

  const sign = xRad < 0 ? -1 : 1;
  const x = Math.abs(xRad);

  if (x <= 14) {
    const halfX = 0.5 * x;
    const halfXSq = halfX * halfX;
    let term = halfX;
    let sum = term;
    for (let m = 1; m <= 60; m += 1) {
      term = (-term * halfXSq) / (m * (m + 1));
      sum += term;
      if (Math.abs(term) <= Math.abs(sum) * 1e-17) {
        break;
      }
    }
    return sign * sum;
  }

  // Hankel asymptotic expansion for |x| > 14 (mu = 4 * nu^2 = 4 for nu = 1)
  const invX = 1 / x;
  let p = 1;
  let q = 0;
  let coeff = 1;
  let invPow = 1;

  for (let n = 1; n <= 16; n += 1) {
    const odd = 2 * n - 1;
    coeff = (coeff * (4 - odd * odd)) / (8 * n);
    invPow *= invX;
    const term = coeff * invPow;
    if (n % 2 === 1) {
      const qSign = ((n - 1) / 2) % 2 === 0 ? 1 : -1;
      q += qSign * term;
    } else {
      const pSign = (n / 2) % 2 === 0 ? 1 : -1;
      p += pSign * term;
    }
  }

  const chi = x - 0.75 * Math.PI;
  const val = Math.sqrt(2 / (Math.PI * x)) * (p * Math.cos(chi) - q * Math.sin(chi));
  return sign * val;
}

/**
 * Convert balance wheel moment of inertia from canonical horology `g·mm^2` to SI `kg·m^2` (`* 1e-9`) (`Trap H2`).
 * Note: `1 g·mm^2 === 1,000 mg·mm^2 === 10 mg·cm^2 === 1e-9 kg·m^2`.
 */
export function balanceInertiaGmm2ToKgM2(inertiaGmm2: number): number {
  assertPositiveFinite(inertiaGmm2, 'inertiaGmm2', 'INVALID_BALANCE_PARAMS');
  return inertiaGmm2 * 1e-9;
}

/**
 * Convert hairspring angular stiffness from `N·mm/rad` to SI `N·m/rad` (`* 1e-3`) (`Trap H2`).
 * Note: `1 N·mm === 1e-3 N·m === 1e6 g·mm^2/s^2 === 1e9 mg·mm^2/s^2`.
 */
export function hairspringStiffnessNmmToNm(stiffnessNmmPerRad: number): number {
  assertPositiveFinite(stiffnessNmmPerRad, 'stiffnessNmmPerRad', 'INVALID_HAIRSPRING_PARAMS');
  return stiffnessNmmPerRad * 1e-3;
}

function computeGrossmannIsochronismDeltaSPerDay(
  curveKind: HairspringCurveKind,
  innerColletRadiusMm: number,
  activeLengthMm: number,
  amplitudeDeg: number,
): number {
  const coeff =
    curveKind === 'phillips-overcoil' ? PHILLIPS_GROSSMANN_COEFF : FLAT_GROSSMANN_COEFF;
  const refSq = REFERENCE_ISOCHRONISM_AMPLITUDE_DEG * REFERENCE_ISOCHRONISM_AMPLITUDE_DEG;
  const ampSq = amplitudeDeg * amplitudeDeg;
  return coeff * (innerColletRadiusMm / activeLengthMm) * ((refSq - ampSq) / refSq) * SECONDS_PER_DAY;
}

function computeOscillatorCore(input: BalanceHairspringInput): {
  readonly alloy: HairspringAlloySpec;
  readonly innerColletRadiusMm: number;
  readonly heavySpotPhaseDeg: number;
  readonly verticalAmplitudeDropDeg: number;
  readonly baseRegulationOffsetSPerDay: number;
  readonly balanceInertiaKgM2: number;
  readonly stiffnessNmmPerRad: number;
  readonly stiffnessNmPerRad: number;
  readonly angularFrequencyRadPerS: number;
  readonly frequencyHz: number;
  readonly beatRateVph: number;
  readonly periodS: number;
  readonly halfPeriodBeatMs: number;
  readonly staticUnbalanceGmm: number;
  readonly staticUnbalanceKgM: number;
} {
  assertPositiveFinite(input.balanceInertiaGmm2, 'balanceInertiaGmm2', 'INVALID_BALANCE_PARAMS');
  assertPositiveFinite(input.balanceMassG, 'balanceMassG', 'INVALID_BALANCE_PARAMS');

  const alloy = HAIRSPRING_ALLOY_CATALOG[input.hairspringAlloyId];
  if (alloy === undefined) {
    throw new HorologyChronometryError(
      'INVALID_HAIRSPRING_PARAMS',
      `Unknown hairspring alloy "${String(input.hairspringAlloyId)}".`,
    );
  }
  if (
    input.hairspringCurveKind !== 'phillips-overcoil' &&
    input.hairspringCurveKind !== 'flat-hairspring'
  ) {
    throw new HorologyChronometryError(
      'INVALID_HAIRSPRING_PARAMS',
      `Invalid hairspringCurveKind "${String(input.hairspringCurveKind)}".`,
    );
  }

  assertPositiveFinite(input.bladeHeightBMm, 'bladeHeightBMm', 'INVALID_HAIRSPRING_PARAMS');
  assertPositiveFinite(input.radialThicknessHMm, 'radialThicknessHMm', 'INVALID_HAIRSPRING_PARAMS');
  if (input.radialThicknessHMm >= input.bladeHeightBMm) {
    throw new HorologyChronometryError(
      'INVALID_HAIRSPRING_PARAMS',
      `Hairspring radialThicknessHMm (${String(input.radialThicknessHMm)} mm) must be strictly < bladeHeightBMm (${String(input.bladeHeightBMm)} mm) (Trap H2 axis-swap guard).`,
    );
  }
  assertPositiveFinite(input.activeLengthMm, 'activeLengthMm', 'INVALID_HAIRSPRING_PARAMS');

  const innerColletRadiusMm = input.innerColletRadiusMm ?? 0.65;
  assertPositiveFinite(innerColletRadiusMm, 'innerColletRadiusMm', 'INVALID_HAIRSPRING_PARAMS');
  if (innerColletRadiusMm >= input.activeLengthMm / (2 * Math.PI)) {
    throw new HorologyChronometryError(
      'INVALID_HAIRSPRING_PARAMS',
      `innerColletRadiusMm (${String(innerColletRadiusMm)} mm) must be < activeLengthMm / (2*pi).`,
    );
  }

  if (!Number.isFinite(input.poiseErrorUm) || input.poiseErrorUm < 0) {
    throw new HorologyChronometryError(
      'INVALID_BALANCE_PARAMS',
      `poiseErrorUm (${String(input.poiseErrorUm)}) must be finite and >= 0.`,
    );
  }

  const heavySpotPhaseDeg = input.heavySpotPhaseDeg ?? 0;
  if (!Number.isFinite(heavySpotPhaseDeg)) {
    throw new HorologyChronometryError(
      'INVALID_BALANCE_PARAMS',
      `heavySpotPhaseDeg (${String(heavySpotPhaseDeg)}) must be finite.`,
    );
  }

  if (
    !Number.isFinite(input.nominalAmplitudeDeg) ||
    input.nominalAmplitudeDeg < 90 ||
    input.nominalAmplitudeDeg > 360
  ) {
    throw new HorologyChronometryError(
      'INVALID_BALANCE_PARAMS',
      `nominalAmplitudeDeg (${String(input.nominalAmplitudeDeg)}) must be finite and in [90, 360] deg.`,
    );
  }

  const verticalAmplitudeDropDeg = input.verticalAmplitudeDropDeg ?? 25;
  if (
    !Number.isFinite(verticalAmplitudeDropDeg) ||
    verticalAmplitudeDropDeg < 0 ||
    verticalAmplitudeDropDeg > 120 ||
    input.nominalAmplitudeDeg - verticalAmplitudeDropDeg < 60
  ) {
    throw new HorologyChronometryError(
      'INVALID_BALANCE_PARAMS',
      `verticalAmplitudeDropDeg (${String(verticalAmplitudeDropDeg)}) must be in [0, 120] and leave vertical amplitude >= 60 deg.`,
    );
  }

  const baseRegulationOffsetSPerDay = input.baseRegulationOffsetSPerDay ?? 0.5;
  if (!Number.isFinite(baseRegulationOffsetSPerDay)) {
    throw new HorologyChronometryError(
      'INVALID_CHRONOMETRY_PARAMS',
      `baseRegulationOffsetSPerDay (${String(baseRegulationOffsetSPerDay)}) must be finite.`,
    );
  }

  const h = input.radialThicknessHMm;
  const stiffnessNmmPerRad =
    (alloy.elasticModulusMpa * input.bladeHeightBMm * h * h * h) / (12 * input.activeLengthMm);
  const stiffnessNmPerRad = hairspringStiffnessNmmToNm(stiffnessNmmPerRad);
  const balanceInertiaKgM2 = balanceInertiaGmm2ToKgM2(input.balanceInertiaGmm2);
  const angularFrequencyRadPerS = Math.sqrt(stiffnessNmPerRad / balanceInertiaKgM2);
  const frequencyHz = angularFrequencyRadPerS / (2 * Math.PI);
  const beatRateVph = 7200 * frequencyHz;
  const periodS = 1 / frequencyHz;
  const halfPeriodBeatMs = 500 * periodS;

  const staticUnbalanceGmm = input.balanceMassG * (input.poiseErrorUm * 1e-3);
  const staticUnbalanceKgM = staticUnbalanceGmm * 1e-6;

  return {
    alloy,
    innerColletRadiusMm,
    heavySpotPhaseDeg,
    verticalAmplitudeDropDeg,
    baseRegulationOffsetSPerDay,
    balanceInertiaKgM2,
    stiffnessNmmPerRad,
    stiffnessNmPerRad,
    angularFrequencyRadPerS,
    frequencyHz,
    beatRateVph,
    periodS,
    halfPeriodBeatMs,
    staticUnbalanceGmm,
    staticUnbalanceKgM,
  };
}

/**
 * Evaluate exact Bessel vertical poise-error rate deviation curve `Delta R_poise(theta_0)`
 * across arbitrary amplitude samples (`s/day` for heavy-spot-down `cos(phi) = 1`) (`Trap H3`).
 */
export function evaluatePoiseErrorCurve(
  input: BalanceHairspringInput,
  amplitudesDeg: readonly number[] = DEFAULT_POISE_AMPLITUDES_DEG,
): readonly PoiseErrorSample[] {
  if (amplitudesDeg.length === 0) {
    throw new HorologyChronometryError(
      'INVALID_CHRONOMETRY_PARAMS',
      'amplitudesDeg must contain at least one amplitude sample.',
    );
  }
  const core = computeOscillatorCore(input);
  const poiseCoeffSPerDay =
    SECONDS_PER_DAY * ((core.staticUnbalanceKgM * STANDARD_GRAVITY_M_PER_S2) / core.stiffnessNmPerRad);

  const samples: PoiseErrorSample[] = [];
  for (let i = 0; i < amplitudesDeg.length; i += 1) {
    const amplitudeDeg = amplitudesDeg[i]!;
    if (!Number.isFinite(amplitudeDeg) || amplitudeDeg <= 0 || amplitudeDeg > 360) {
      throw new HorologyChronometryError(
        'INVALID_CHRONOMETRY_PARAMS',
        `Poise amplitude sample[${String(i)}] (${String(amplitudeDeg)} deg) must be finite and in (0, 360].`,
      );
    }
    const amplitudeRad = amplitudeDeg * DEG_TO_RAD;
    const besselKernel = besselJ1(amplitudeRad) / amplitudeRad;
    samples.push({
      amplitudeDeg,
      amplitudeRad,
      besselKernel,
      verticalRateDeltaSPerDay: poiseCoeffSPerDay * besselKernel,
    });
  }
  return samples;
}

/**
 * Analyze balance-hairspring harmonic oscillator, exact SI/horology frequency & beat rate,
 * Grossmann isochronism drift, and Bessel `J_1` poise error curve (`EQ-HORO-011`, `Trap H2`–`Trap H3`).
 */
export function analyzeBalanceHairspringOscillator(
  input: BalanceHairspringInput,
): BalanceOscillatorAnalysis {
  const core = computeOscillatorCore(input);
  const poiseCurve = evaluatePoiseErrorCurve(input, DEFAULT_POISE_AMPLITUDES_DEG);

  const isoAt220 = computeGrossmannIsochronismDeltaSPerDay(
    input.hairspringCurveKind,
    core.innerColletRadiusMm,
    input.activeLengthMm,
    220,
  );
  const isoAt300 = computeGrossmannIsochronismDeltaSPerDay(
    input.hairspringCurveKind,
    core.innerColletRadiusMm,
    input.activeLengthMm,
    300,
  );
  const hairspringIsochronismDeltaSPerDay = Math.abs(isoAt300 - isoAt220);

  const warnings: string[] = [];
  if (input.hairspringCurveKind === 'flat-hairspring') {
    warnings.push(
      `Flat hairspring exhibits ${hairspringIsochronismDeltaSPerDay.toFixed(2)} s/day Grossmann isochronism drift (220–300 deg); a Phillips overcoil reduces eccentric breathing error.`,
    );
  }
  if (!core.alloy.isNonMagnetic) {
    warnings.push(
      `${core.alloy.label} is magnetically susceptible; verify antimagnetic shielding.`,
    );
  }
  const poise270 = poiseCurve.find((s) => Math.abs(s.amplitudeDeg - 270) < 1e-6);
  if (poise270 !== undefined && Math.abs(poise270.verticalRateDeltaSPerDay) > 4.0) {
    warnings.push(
      `Static poise error (${String(input.poiseErrorUm)} um) induces ${poise270.verticalRateDeltaSPerDay.toFixed(2)} s/day vertical rate delta at 270 deg; poise balance wheel.`,
    );
  }

  return {
    balanceInertiaGmm2: input.balanceInertiaGmm2,
    balanceInertiaKgM2: core.balanceInertiaKgM2,
    hairspringAlloy: core.alloy,
    hairspringCurveKind: input.hairspringCurveKind,
    stiffnessNmmPerRad: core.stiffnessNmmPerRad,
    stiffnessNmPerRad: core.stiffnessNmPerRad,
    angularFrequencyRadPerS: core.angularFrequencyRadPerS,
    frequencyHz: core.frequencyHz,
    beatRateVph: core.beatRateVph,
    periodS: core.periodS,
    halfPeriodBeatMs: core.halfPeriodBeatMs,
    staticUnbalanceGmm: core.staticUnbalanceGmm,
    staticUnbalanceKgM: core.staticUnbalanceKgM,
    poiseNullAmplitudeDeg: POISE_NULL_AMPLITUDE_DEG,
    hairspringIsochronismDeltaSPerDay,
    poiseCurve,
    warnings,
  };
}

/**
 * Compute timegrapher acoustic impulse duration `t_i = arcsin(alpha_L / (2 * theta_0)) / (pi * f_0)`
 * and indicated amplitude `theta_indicated = (alpha_assumed / 2) / sin(pi * f_0 * t_i)` (`Trap H4`).
 *
 * Proves e.g. entering `52 deg` for a movement with true lift angle `49 deg` at `270 deg`
 * inflates indicated amplitude to `286.531 deg` (`+16.531 deg`, `+6.12%`).
 */
export function computeTimegrapherIndicatedAmplitudeDeg(
  trueLiftAngleDeg: number,
  assumedLiftAngleDeg: number,
  trueAmplitudeDeg: number,
  frequencyHz: number,
): {
  readonly impulseDurationMs: number;
  readonly indicatedAmplitudeDeg: number;
  readonly amplitudeErrorDeg: number;
  readonly amplitudeErrorPercent: number;
} {
  assertPositiveFinite(trueLiftAngleDeg, 'trueLiftAngleDeg', 'INVALID_ESCAPEMENT_PARAMS');
  assertPositiveFinite(assumedLiftAngleDeg, 'assumedLiftAngleDeg', 'INVALID_ESCAPEMENT_PARAMS');
  assertPositiveFinite(trueAmplitudeDeg, 'trueAmplitudeDeg', 'INVALID_BALANCE_PARAMS');
  assertPositiveFinite(frequencyHz, 'frequencyHz', 'INVALID_CHRONOMETRY_PARAMS');

  const sinArg = trueLiftAngleDeg / (2 * trueAmplitudeDeg);
  if (sinArg >= 1) {
    throw new HorologyChronometryError(
      'INVALID_ESCAPEMENT_PARAMS',
      `trueAmplitudeDeg (${String(trueAmplitudeDeg)} deg) must strictly exceed half trueLiftAngleDeg (${String(trueLiftAngleDeg / 2)} deg).`,
    );
  }
  const impulseDurationS = Math.asin(sinArg) / (Math.PI * frequencyHz);
  const indicatedAmplitudeDeg =
    (0.5 * assumedLiftAngleDeg) / Math.sin(Math.PI * frequencyHz * impulseDurationS);
  const amplitudeErrorDeg = indicatedAmplitudeDeg - trueAmplitudeDeg;
  const amplitudeErrorPercent = (amplitudeErrorDeg / trueAmplitudeDeg) * 100;

  return {
    impulseDurationMs: impulseDurationS * 1000,
    indicatedAmplitudeDeg,
    amplitudeErrorDeg,
    amplitudeErrorPercent,
  };
}

function interpolateBarrelTorqueAtWindFraction(
  barrel: MainspringBarrelAnalysis,
  windFraction: number,
): number {
  const curve = barrel.curve;
  if (windFraction <= 0) {
    return curve[0]!.torqueNmm;
  }
  const last = curve[curve.length - 1]!;
  if (windFraction >= 1) {
    return last.torqueNmm;
  }
  for (let i = 1; i < curve.length; i += 1) {
    const prev = curve[i - 1]!;
    const curr = curve[i]!;
    if (windFraction <= curr.windFraction) {
      const t = (windFraction - prev.windFraction) / (curr.windFraction - prev.windFraction);
      return prev.torqueNmm + t * (curr.torqueNmm - prev.torqueNmm);
    }
  }
  return last.torqueNmm;
}

/**
 * Evaluate Swiss lever escapement kinematics (composed directly from `analyzeSwissLeverEscapement()`)
 * together with timegrapher beat error, balance-roller vs pallet-fork lift angle, acoustic lift-angle
 * sensitivity, and steady-state balance amplitude at full wind vs 24 h (`EQ-HORO-011`, `Trap H4`).
 */
export function evaluateEscapementAndTimegrapher(
  oscillator: BalanceOscillatorAnalysis,
  barrel: MainspringBarrelAnalysis,
  timegrapher: TimegrapherDiagnosticInput,
): EscapementChronometryAudit {
  if (
    !Number.isFinite(timegrapher.beatErrorMs) ||
    timegrapher.beatErrorMs < 0 ||
    timegrapher.beatErrorMs >= oscillator.halfPeriodBeatMs
  ) {
    throw new HorologyChronometryError(
      'INVALID_CHRONOMETRY_PARAMS',
      `beatErrorMs (${String(timegrapher.beatErrorMs)} ms) must be finite, >= 0, and strictly < halfPeriodBeatMs (${oscillator.halfPeriodBeatMs.toFixed(3)} ms).`,
    );
  }
  if (
    !Number.isFinite(timegrapher.balanceLiftAngleDeg) ||
    timegrapher.balanceLiftAngleDeg < 30 ||
    timegrapher.balanceLiftAngleDeg > 65
  ) {
    throw new HorologyChronometryError(
      'INVALID_ESCAPEMENT_PARAMS',
      `balanceLiftAngleDeg (${String(timegrapher.balanceLiftAngleDeg)} deg) must be finite and in [30, 65] deg.`,
    );
  }
  const assumedLiftDeg = timegrapher.assumedTimegrapherLiftAngleDeg ?? timegrapher.balanceLiftAngleDeg;
  if (!Number.isFinite(assumedLiftDeg) || assumedLiftDeg < 30 || assumedLiftDeg > 65) {
    throw new HorologyChronometryError(
      'INVALID_ESCAPEMENT_PARAMS',
      `assumedTimegrapherLiftAngleDeg (${String(assumedLiftDeg)} deg) must be finite and in [30, 65] deg.`,
    );
  }

  const etaEsc = timegrapher.escapementEfficiency ?? 0.36;
  if (!Number.isFinite(etaEsc) || etaEsc <= 0 || etaEsc >= 1) {
    throw new HorologyChronometryError(
      'INVALID_ESCAPEMENT_PARAMS',
      `escapementEfficiency (${String(etaEsc)}) must be finite and strictly in (0, 1).`,
    );
  }

  const qualityFactor = timegrapher.oscillatorQualityFactor ?? 260;
  if (!Number.isFinite(qualityFactor) || qualityFactor < 20 || qualityFactor > 2000) {
    throw new HorologyChronometryError(
      'INVALID_CHRONOMETRY_PARAMS',
      `oscillatorQualityFactor (${String(qualityFactor)}) must be finite and in [20, 2000].`,
    );
  }

  const swissLever = analyzeSwissLeverEscapement(timegrapher.escapementParams ?? {});
  const palletForkLiftAngleDeg = swissLever.totalPalletLiftAngleDeg;
  const impliedLeverRatio = timegrapher.balanceLiftAngleDeg / palletForkLiftAngleDeg;

  // Steady-state energy balance: P_avail(M) = M_Nm * omega_barrel * eta_train = (pi * f * I * omega_0^2 * theta^2) / (Q * eta_esc)
  const omegaCenterRadPerS = (2 * Math.PI) / 3600;
  const omegaBarrelRadPerS = omegaCenterRadPerS / barrel.barrelToCenterRatio;
  const oscillatorEnergyCoeffW =
    Math.PI *
    oscillator.frequencyHz *
    oscillator.balanceInertiaKgM2 *
    oscillator.angularFrequencyRadPerS *
    oscillator.angularFrequencyRadPerS;

  const predictAmplitudeDegForTorque = (torqueNmm: number): number => {
    const pAvailW = torqueNmm * 1e-3 * omegaBarrelRadPerS * barrel.goingTrainEfficiency;
    const thetaRad = Math.sqrt((pAvailW * qualityFactor * etaEsc) / oscillatorEnergyCoeffW);
    return thetaRad * RAD_TO_DEG;
  };

  const predictedAmplitudeFullWindDeg = predictAmplitudeDegForTorque(barrel.torquePlateauNmm);
  const windFractionAt24h = Math.max(0, 1 - 24 / barrel.kinematicPowerReserveHours);
  const torqueAt24hNmm = interpolateBarrelTorqueAtWindFraction(barrel, windFractionAt24h);
  const predictedAmplitude24hDeg = predictAmplitudeDegForTorque(torqueAt24hNmm);

  const acousticRefAmplitudeDeg = Math.max(
    timegrapher.balanceLiftAngleDeg,
    predictedAmplitudeFullWindDeg,
  );
  const acoustic = computeTimegrapherIndicatedAmplitudeDeg(
    timegrapher.balanceLiftAngleDeg,
    assumedLiftDeg,
    acousticRefAmplitudeDeg,
    oscillator.frequencyHz,
  );
  const liftAngleSensitivityDegPerDeg = acousticRefAmplitudeDeg / timegrapher.balanceLiftAngleDeg;

  const nominalThetaRad = acousticRefAmplitudeDeg * DEG_TO_RAD;
  const computedEscapementPowerUw =
    ((oscillatorEnergyCoeffW * nominalThetaRad * nominalThetaRad) / (qualityFactor * etaEsc)) * 1e6;

  const workshopBeatErrorPass = timegrapher.beatErrorMs <= 0.5;
  const beatErrorSeverity: 'ok' | 'warning' | 'fail' =
    timegrapher.beatErrorMs > 1.5
      ? 'fail'
      : timegrapher.beatErrorMs > 0.8
        ? 'warning'
        : 'ok';

  const amplitudeStatus: 'low-stall-risk' | 'optimal' | 'high-rebanking-risk' =
    predictedAmplitudeFullWindDeg < 220
      ? 'low-stall-risk'
      : predictedAmplitudeFullWindDeg > 330
        ? 'high-rebanking-risk'
        : 'optimal';

  const warnings: string[] = [];
  if (!swissLever.hasPositiveDrawOnBothStones) {
    warnings.push(
      `Swiss lever lacks positive draw margin on entry (${swissLever.entryDrawMarginDeg.toFixed(2)} deg) or exit (${swissLever.exitDrawMarginDeg.toFixed(2)} deg) stone (friction angle ${swissLever.frictionAngleDeg.toFixed(2)} deg).`,
    );
  }
  if (beatErrorSeverity === 'fail') {
    warnings.push(
      `Beat error ${timegrapher.beatErrorMs.toFixed(2)} ms exceeds 1.50 ms service limit; re-center hairspring stud/collet.`,
    );
  } else if (beatErrorSeverity === 'warning') {
    warnings.push(
      `Beat error ${timegrapher.beatErrorMs.toFixed(2)} ms exceeds 0.80 ms warning threshold (workshop target <= 0.50 ms).`,
    );
  } else if (!workshopBeatErrorPass) {
    warnings.push(
      `Beat error ${timegrapher.beatErrorMs.toFixed(2)} ms is above 0.50 ms workshop target.`,
    );
  }
  if (amplitudeStatus === 'low-stall-risk') {
    warnings.push(
      `Predicted full-wind amplitude ${predictedAmplitudeFullWindDeg.toFixed(1)} deg is below 220 deg (stall/poise vulnerability).`,
    );
  } else if (amplitudeStatus === 'high-rebanking-risk') {
    warnings.push(
      `Predicted full-wind amplitude ${predictedAmplitudeFullWindDeg.toFixed(1)} deg exceeds 330 deg (rebanking/knocking risk).`,
    );
  }
  if (Math.abs(acoustic.amplitudeErrorDeg) > 1.0) {
    warnings.push(
      `Timegrapher lift-angle mismatch (${timegrapher.balanceLiftAngleDeg.toFixed(1)} -> ${assumedLiftDeg.toFixed(1)} deg) skews indicated amplitude by ${acoustic.amplitudeErrorDeg >= 0 ? '+' : ''}${acoustic.amplitudeErrorDeg.toFixed(2)} deg (${acoustic.amplitudeErrorPercent >= 0 ? '+' : ''}${acoustic.amplitudeErrorPercent.toFixed(2)}%).`,
    );
  }

  const passed =
    swissLever.hasPositiveDrawOnBothStones &&
    beatErrorSeverity !== 'fail' &&
    amplitudeStatus === 'optimal';

  return {
    swissLever,
    palletForkLiftAngleDeg,
    balanceLiftAngleDeg: timegrapher.balanceLiftAngleDeg,
    impliedLeverRatio,
    beatErrorMs: timegrapher.beatErrorMs,
    halfPeriodBeatMs: oscillator.halfPeriodBeatMs,
    workshopBeatErrorPass,
    beatErrorSeverity,
    impulseDurationMs: acoustic.impulseDurationMs,
    indicatedAmplitudeDeg: acoustic.indicatedAmplitudeDeg,
    liftAngleAmplitudeErrorDeg: acoustic.amplitudeErrorDeg,
    liftAngleSensitivityDegPerDeg,
    predictedAmplitudeFullWindDeg,
    predictedAmplitude24hDeg,
    amplitudeStatus,
    computedEscapementPowerUw,
    warnings,
    passed,
  };
}

/**
 * Resolve ISO 3159 category from optional explicit override or movement diameter/area:
 * Category 2 applies strictly when `diameter <= 20 mm` AND `area <= 314 mm^2`; otherwise Category 1.
 */
export function resolveIso3159Category(options?: CoscAuditOptions): Iso3159Category {
  if (options?.category !== undefined) {
    if (options.category !== 'category-1' && options.category !== 'category-2') {
      throw new HorologyChronometryError(
        'INVALID_CHRONOMETRY_PARAMS',
        `Invalid ISO 3159 category "${String(options.category)}".`,
      );
    }
    return options.category;
  }
  if (options?.movementDiameterMm !== undefined) {
    assertPositiveFinite(
      options.movementDiameterMm,
      'movementDiameterMm',
      'INVALID_CHRONOMETRY_PARAMS',
    );
    const areaMm2 =
      options.movementAreaMm2 ??
      Math.PI * 0.25 * options.movementDiameterMm * options.movementDiameterMm;
    assertPositiveFinite(areaMm2, 'movementAreaMm2', 'INVALID_CHRONOMETRY_PARAMS');
    return options.movementDiameterMm <= 20 && areaMm2 <= 314 ? 'category-2' : 'category-1';
  }
  if (options?.movementAreaMm2 !== undefined) {
    assertPositiveFinite(options.movementAreaMm2, 'movementAreaMm2', 'INVALID_CHRONOMETRY_PARAMS');
    return options.movementAreaMm2 <= 314 ? 'category-2' : 'category-1';
  }
  return 'category-1';
}

/**
 * Evaluate all `7` ISO 3159 / COSC mechanical chronometer criteria against Category 1 or Category 2
 * thresholds, strictly distinguishing signed intervals from unsigned magnitudes (`Trap H5`).
 */
export function evaluateIso3159CriteriaFromMetrics(
  metrics: Iso3159CriteriaMetricsInput,
): Iso3159CriteriaEvaluation {
  const thresholds = ISO_3159_THRESHOLDS[metrics.category];
  if (thresholds === undefined) {
    throw new HorologyChronometryError(
      'INVALID_CHRONOMETRY_PARAMS',
      `Unknown ISO 3159 category "${String(metrics.category)}".`,
    );
  }
  const numericFields: readonly [string, number][] = [
    ['meanDailyRateSPerDay', metrics.meanDailyRateSPerDay],
    ['meanDailyVariationSPerDay', metrics.meanDailyVariationSPerDay],
    ['greatestDailyVariationSPerDay', metrics.greatestDailyVariationSPerDay],
    ['verticalMinusHorizontalSPerDay', metrics.verticalMinusHorizontalSPerDay],
    ['maxPositionalSpreadSPerDay', metrics.maxPositionalSpreadSPerDay],
    ['thermalCoeffSPerDayPerC', metrics.thermalCoeffSPerDayPerC],
    ['resumptionOfRateSPerDay', metrics.resumptionOfRateSPerDay],
  ];
  for (const [label, val] of numericFields) {
    if (!Number.isFinite(val)) {
      throw new HorologyChronometryError(
        'INVALID_CHRONOMETRY_PARAMS',
        `ISO 3159 metric "${label}" (${String(val)}) must be finite.`,
      );
    }
  }
  if (
    metrics.meanDailyVariationSPerDay < 0 ||
    metrics.greatestDailyVariationSPerDay < 0 ||
    metrics.maxPositionalSpreadSPerDay < 0
  ) {
    throw new HorologyChronometryError(
      'INVALID_CHRONOMETRY_PARAMS',
      'Unsigned ISO 3159 variation/spread magnitudes must be >= 0.',
    );
  }

  const meanDailyRatePass =
    metrics.meanDailyRateSPerDay >= thresholds.meanDailyRateMinSPerDay &&
    metrics.meanDailyRateSPerDay <= thresholds.meanDailyRateMaxSPerDay;
  const meanDailyVariationPass =
    metrics.meanDailyVariationSPerDay <= thresholds.maxMeanDailyVariationSPerDay;
  const greatestDailyVariationPass =
    metrics.greatestDailyVariationSPerDay <= thresholds.maxGreatestDailyVariationSPerDay;
  const verticalMinusHorizontalPass =
    metrics.verticalMinusHorizontalSPerDay >= thresholds.verticalMinusHorizontalMinSPerDay &&
    metrics.verticalMinusHorizontalSPerDay <= thresholds.verticalMinusHorizontalMaxSPerDay;
  const maxPositionalSpreadPass =
    metrics.maxPositionalSpreadSPerDay <= thresholds.maxPositionalSpreadSPerDay;
  const thermalCoeffPass =
    Math.abs(metrics.thermalCoeffSPerDayPerC) <= thresholds.maxThermalCoeffAbsSPerDayPerC;
  const resumptionOfRatePass =
    metrics.resumptionOfRateSPerDay >= thresholds.resumptionMinSPerDay &&
    metrics.resumptionOfRateSPerDay <= thresholds.resumptionMaxSPerDay;

  const allCriteriaPassed =
    meanDailyRatePass &&
    meanDailyVariationPass &&
    greatestDailyVariationPass &&
    verticalMinusHorizontalPass &&
    maxPositionalSpreadPass &&
    thermalCoeffPass &&
    resumptionOfRatePass;

  return {
    category: metrics.category,
    thresholds,
    meanDailyRatePass,
    meanDailyVariationPass,
    greatestDailyVariationPass,
    verticalMinusHorizontalPass,
    maxPositionalSpreadPass,
    thermalCoeffPass,
    resumptionOfRatePass,
    allCriteriaPassed,
  };
}

/**
 * Evaluate full 6-position (`DU/DD/CU/CD/CL/CR`) + 3-temperature (`8/23/38 degC`) ISO 3159 / COSC
 * mechanical chronometer engineering screening audit (`EQ-HORO-011`, `Trap H5`, `Trap H6`).
 */
export function evaluateIso3159CoscAudit(
  oscillator: BalanceOscillatorAnalysis,
  escapementAudit: EscapementChronometryAudit,
  input: BalanceHairspringInput,
  options?: CoscAuditOptions,
): CoscChronometerAudit {
  const category = resolveIso3159Category(options);
  const innerColletRadiusMm = input.innerColletRadiusMm ?? 0.65;
  const heavySpotPhaseRad = (input.heavySpotPhaseDeg ?? 0) * DEG_TO_RAD;
  const verticalDropDeg = input.verticalAmplitudeDropDeg ?? 25;
  const baseRate = input.baseRegulationOffsetSPerDay ?? 0.5;

  const horizAmpDeg = input.nominalAmplitudeDeg;
  const vertAmpDeg = input.nominalAmplitudeDeg - verticalDropDeg;
  const vertAmpRad = vertAmpDeg * DEG_TO_RAD;
  const vertBesselKernel = besselJ1(vertAmpRad) / vertAmpRad;
  const poiseBaseVertSPerDay =
    SECONDS_PER_DAY *
    ((oscillator.staticUnbalanceKgM * STANDARD_GRAVITY_M_PER_S2) / oscillator.stiffnessNmPerRad) *
    vertBesselKernel;

  const horizIso = computeGrossmannIsochronismDeltaSPerDay(
    input.hairspringCurveKind,
    innerColletRadiusMm,
    input.activeLengthMm,
    horizAmpDeg,
  );
  const vertIso = computeGrossmannIsochronismDeltaSPerDay(
    input.hairspringCurveKind,
    innerColletRadiusMm,
    input.activeLengthMm,
    vertAmpDeg,
  );

  const duRate = baseRate + horizIso;
  const ddRate = baseRate + horizIso + 0.15;
  const cuPoise = poiseBaseVertSPerDay * Math.cos(heavySpotPhaseRad);
  const cdPoise = poiseBaseVertSPerDay * Math.cos(heavySpotPhaseRad + Math.PI);
  const clPoise = poiseBaseVertSPerDay * Math.cos(heavySpotPhaseRad + 0.5 * Math.PI);
  const crPoise = poiseBaseVertSPerDay * Math.cos(heavySpotPhaseRad + 1.5 * Math.PI);

  const positions: readonly CoscPositionRate[] = [
    {
      position: 'DU',
      orientation: 'horizontal',
      amplitudeDeg: horizAmpDeg,
      poiseDeltaSPerDay: 0,
      isochronismDeltaSPerDay: horizIso,
      dailyRateSPerDay: duRate,
    },
    {
      position: 'DD',
      orientation: 'horizontal',
      amplitudeDeg: horizAmpDeg,
      poiseDeltaSPerDay: 0,
      isochronismDeltaSPerDay: horizIso,
      dailyRateSPerDay: ddRate,
    },
    {
      position: 'CU',
      orientation: 'vertical',
      amplitudeDeg: vertAmpDeg,
      poiseDeltaSPerDay: cuPoise,
      isochronismDeltaSPerDay: vertIso,
      dailyRateSPerDay: baseRate + vertIso + cuPoise,
    },
    {
      position: 'CD',
      orientation: 'vertical',
      amplitudeDeg: vertAmpDeg,
      poiseDeltaSPerDay: cdPoise,
      isochronismDeltaSPerDay: vertIso,
      dailyRateSPerDay: baseRate + vertIso + cdPoise,
    },
    {
      position: 'CL',
      orientation: 'vertical',
      amplitudeDeg: vertAmpDeg,
      poiseDeltaSPerDay: clPoise,
      isochronismDeltaSPerDay: vertIso,
      dailyRateSPerDay: baseRate + vertIso + clPoise,
    },
    {
      position: 'CR',
      orientation: 'vertical',
      amplitudeDeg: vertAmpDeg,
      poiseDeltaSPerDay: crPoise,
      isochronismDeltaSPerDay: vertIso,
      dailyRateSPerDay: baseRate + vertIso + crPoise,
    },
  ];

  let rateSum = 0;
  let minRate = Infinity;
  let maxRate = -Infinity;
  let horizSum = 0;
  let horizCount = 0;
  let vertSum = 0;
  let vertCount = 0;

  for (const pos of positions) {
    const r = pos.dailyRateSPerDay;
    rateSum += r;
    if (r < minRate) {
      minRate = r;
    }
    if (r > maxRate) {
      maxRate = r;
    }
    if (pos.orientation === 'horizontal') {
      horizSum += r;
      horizCount += 1;
    } else {
      vertSum += r;
      vertCount += 1;
    }
  }

  let consecutiveDiffSum = 0;
  let greatestDailyVariationSPerDay = 0;
  for (let i = 1; i < positions.length; i += 1) {
    const diff = Math.abs(positions[i]!.dailyRateSPerDay - positions[i - 1]!.dailyRateSPerDay);
    consecutiveDiffSum += diff;
    if (diff > greatestDailyVariationSPerDay) {
      greatestDailyVariationSPerDay = diff;
    }
  }

  const meanDailyRateSPerDay = rateSum / positions.length;
  const meanDailyVariationSPerDay = consecutiveDiffSum / (positions.length - 1);
  const maxPositionalSpreadSPerDay = maxRate - minRate;
  const verticalMinusHorizontalSPerDay = vertSum / vertCount - horizSum / horizCount;

  const thermalSlope = oscillator.hairspringAlloy.thermalRateCoeffSPerDayPerC;
  const rate8 = meanDailyRateSPerDay + thermalSlope * (8 - 23);
  const rate23 = meanDailyRateSPerDay;
  const rate38 = meanDailyRateSPerDay + thermalSlope * (38 - 23);
  const thermalPoints: readonly CoscThermalRatePoint[] = [
    { temperatureC: 8, dailyRateSPerDay: rate8 },
    { temperatureC: 23, dailyRateSPerDay: rate23 },
    { temperatureC: 38, dailyRateSPerDay: rate38 },
  ];
  const thermalCoeffSPerDayPerC = (rate38 - rate8) / 30;

  let resumptionOfRateSPerDay: number;
  if (options?.resumptionOfRateSPerDay !== undefined) {
    if (!Number.isFinite(options.resumptionOfRateSPerDay)) {
      throw new HorologyChronometryError(
        'INVALID_CHRONOMETRY_PARAMS',
        `resumptionOfRateSPerDay (${String(options.resumptionOfRateSPerDay)}) must be finite.`,
      );
    }
    resumptionOfRateSPerDay = options.resumptionOfRateSPerDay;
  } else {
    const isoFull = computeGrossmannIsochronismDeltaSPerDay(
      input.hairspringCurveKind,
      innerColletRadiusMm,
      input.activeLengthMm,
      escapementAudit.predictedAmplitudeFullWindDeg,
    );
    const iso24h = computeGrossmannIsochronismDeltaSPerDay(
      input.hairspringCurveKind,
      innerColletRadiusMm,
      input.activeLengthMm,
      escapementAudit.predictedAmplitude24hDeg,
    );
    const beatDrift =
      escapementAudit.beatErrorMs > 0.8 ? 0.5 * (escapementAudit.beatErrorMs - 0.8) : 0;
    resumptionOfRateSPerDay = iso24h - isoFull + beatDrift;
  }

  const criteria = evaluateIso3159CriteriaFromMetrics({
    category,
    meanDailyRateSPerDay,
    meanDailyVariationSPerDay,
    greatestDailyVariationSPerDay,
    verticalMinusHorizontalSPerDay,
    maxPositionalSpreadSPerDay,
    thermalCoeffSPerDayPerC,
    resumptionOfRateSPerDay,
  });

  return {
    sourceTag: 'reference-default',
    disclaimer: ISO_3159_NON_ACCREDITATION_DISCLAIMER,
    category,
    thresholds: criteria.thresholds,
    positions,
    thermalPoints,
    meanDailyRateSPerDay,
    meanDailyRatePass: criteria.meanDailyRatePass,
    meanDailyVariationSPerDay,
    meanDailyVariationPass: criteria.meanDailyVariationPass,
    greatestDailyVariationSPerDay,
    greatestDailyVariationPass: criteria.greatestDailyVariationPass,
    verticalMinusHorizontalSPerDay,
    verticalMinusHorizontalPass: criteria.verticalMinusHorizontalPass,
    maxPositionalSpreadSPerDay,
    maxPositionalSpreadPass: criteria.maxPositionalSpreadPass,
    thermalCoeffSPerDayPerC,
    thermalCoeffPass: criteria.thermalCoeffPass,
    resumptionOfRateSPerDay,
    resumptionOfRatePass: criteria.resumptionOfRatePass,
    allCriteriaPassed: criteria.allCriteriaPassed,
  };
}

/**
 * Reference-default chronometry caliber presets covering `HG-3` (`18,000 vph`),
 * modern `4 Hz` wristwatch (`28,800 vph`), `HG-3` high-beat (`28,800 vph`),
 * `21,600 vph` (`3 Hz`), and `36,000 vph` (`5 Hz`).
 */
export const CALIBER_CHRONOMETRY_PRESETS: Readonly<
  Record<CaliberChronometryPresetId, ChronometryWorkbenchInput>
> = Object.freeze({
  'hg3-18k': Object.freeze({
    presetId: 'hg3-18k',
    barrel: Object.freeze({
      barrelInternalDiameterMm: 15.0,
      barrelInternalHeightMm: 2.0,
      arborDiameterMm: 5.0,
      bladeThicknessMm: 0.155,
      bladeHeightMm: 1.7,
      annularOccupancyFraction: 0.5,
      alloyId: 'nivaflex-45-5',
      bridleKind: 'fixed-bridle',
      preCurvatureRadiusMm: 3.65,
      goingTrain: Object.freeze({
        barrelToCenterRatio: 80 / 12,
        stageEfficiencies: Object.freeze([0.92, 0.92, 0.92, 0.92]),
        escapementPowerDemandUw: 1.4,
        minUsableBarrelTorqueNmm: 3.5,
      }),
    }),
    balance: Object.freeze({
      balanceInertiaGmm2: 5.53973571564,
      balanceMassG: 0.35,
      hairspringAlloyId: 'nivarox-1',
      hairspringCurveKind: 'phillips-overcoil',
      bladeHeightBMm: 0.18,
      radialThicknessHMm: 0.045,
      activeLengthMm: 190,
      innerColletRadiusMm: 0.75,
      poiseErrorUm: 0.25,
      heavySpotPhaseDeg: 0,
      nominalAmplitudeDeg: 275,
      verticalAmplitudeDropDeg: 25,
      baseRegulationOffsetSPerDay: 0.5,
    }),
    timegrapher: Object.freeze({
      beatErrorMs: 0.2,
      balanceLiftAngleDeg: 50,
      escapementEfficiency: 0.4,
      oscillatorQualityFactor: 300,
      escapementParams: Object.freeze({ teeth: 15, palletLiftAngleDeg: 10.5 }),
    }),
    coscOptions: Object.freeze({ category: 'category-1', movementDiameterMm: 36.6 }),
  }),
  'wrist-28k8': Object.freeze({
    presetId: 'wrist-28k8',
    barrel: Object.freeze({
      barrelInternalDiameterMm: 10.6,
      barrelInternalHeightMm: 1.8,
      arborDiameterMm: 10.6 / 3,
      bladeThicknessMm: 0.112,
      bladeHeightMm: 1.55,
      annularOccupancyFraction: 0.5,
      alloyId: 'nivaflex-45-5',
      bridleKind: 'fixed-bridle',
      preCurvatureRadiusMm: 2.55,
      goingTrain: Object.freeze({
        barrelToCenterRatio: 75 / 12,
        stageEfficiencies: Object.freeze([0.92, 0.92, 0.92, 0.92]),
        escapementPowerDemandUw: 0.85,
        minUsableBarrelTorqueNmm: 2.0,
      }),
    }),
    balance: Object.freeze({
      balanceInertiaGmm2: 0.766618591257,
      balanceMassG: 0.08,
      hairspringAlloyId: 'nivarox-1',
      hairspringCurveKind: 'phillips-overcoil',
      bladeHeightBMm: 0.14,
      radialThicknessHMm: 0.032,
      activeLengthMm: 150,
      innerColletRadiusMm: 0.6,
      poiseErrorUm: 0.25,
      heavySpotPhaseDeg: 0,
      nominalAmplitudeDeg: 280,
      verticalAmplitudeDropDeg: 25,
      baseRegulationOffsetSPerDay: 0.5,
    }),
    timegrapher: Object.freeze({
      beatErrorMs: 0.2,
      balanceLiftAngleDeg: 52,
      escapementEfficiency: 0.4,
      oscillatorQualityFactor: 300,
      escapementParams: Object.freeze({ teeth: 15, palletLiftAngleDeg: 10.5 }),
    }),
    coscOptions: Object.freeze({ category: 'category-1', movementDiameterMm: 25.6 }),
  }),
  'hg3-28k8-highbeat': Object.freeze({
    presetId: 'hg3-28k8-highbeat',
    barrel: Object.freeze({
      barrelInternalDiameterMm: 15.0,
      barrelInternalHeightMm: 2.0,
      arborDiameterMm: 5.0,
      bladeThicknessMm: 0.155,
      bladeHeightMm: 1.7,
      annularOccupancyFraction: 0.5,
      alloyId: 'nivaflex-45-5',
      bridleKind: 'fixed-bridle',
      preCurvatureRadiusMm: 3.4,
      goingTrain: Object.freeze({
        barrelToCenterRatio: 80 / 12,
        stageEfficiencies: Object.freeze([0.92, 0.92, 0.92, 0.92]),
        escapementPowerDemandUw: 1.5,
        minUsableBarrelTorqueNmm: 3.0,
      }),
    }),
    balance: Object.freeze({
      balanceInertiaGmm2: 1.29453705622,
      balanceMassG: 0.14,
      hairspringAlloyId: 'nivarox-1',
      hairspringCurveKind: 'phillips-overcoil',
      bladeHeightBMm: 0.16,
      radialThicknessHMm: 0.038,
      activeLengthMm: 170,
      innerColletRadiusMm: 0.65,
      poiseErrorUm: 0.25,
      heavySpotPhaseDeg: 0,
      nominalAmplitudeDeg: 280,
      verticalAmplitudeDropDeg: 25,
      baseRegulationOffsetSPerDay: 0.5,
    }),
    timegrapher: Object.freeze({
      beatErrorMs: 0.2,
      balanceLiftAngleDeg: 52,
      escapementEfficiency: 0.38,
      oscillatorQualityFactor: 280,
      escapementParams: Object.freeze({ teeth: 15, palletLiftAngleDeg: 10.5 }),
    }),
    coscOptions: Object.freeze({ category: 'category-1', movementDiameterMm: 36.6 }),
  }),
  'pocket-21k6': Object.freeze({
    presetId: 'pocket-21k6',
    barrel: Object.freeze({
      barrelInternalDiameterMm: 12.6,
      barrelInternalHeightMm: 1.95,
      arborDiameterMm: 4.2,
      bladeThicknessMm: 0.13,
      bladeHeightMm: 1.65,
      annularOccupancyFraction: 0.5,
      alloyId: 'elgiloy',
      bridleKind: 'fixed-bridle',
      preCurvatureRadiusMm: 3.0,
      goingTrain: Object.freeze({
        barrelToCenterRatio: 75 / 12,
        stageEfficiencies: Object.freeze([0.92, 0.92, 0.92, 0.92]),
        escapementPowerDemandUw: 1.1,
        minUsableBarrelTorqueNmm: 2.5,
      }),
    }),
    balance: Object.freeze({
      balanceInertiaGmm2: 1.90090120077,
      balanceMassG: 0.18,
      hairspringAlloyId: 'nivarox-1',
      hairspringCurveKind: 'phillips-overcoil',
      bladeHeightBMm: 0.16,
      radialThicknessHMm: 0.036,
      activeLengthMm: 175,
      innerColletRadiusMm: 0.65,
      poiseErrorUm: 0.2,
      heavySpotPhaseDeg: 0,
      nominalAmplitudeDeg: 278,
      verticalAmplitudeDropDeg: 25,
      baseRegulationOffsetSPerDay: 0.5,
    }),
    timegrapher: Object.freeze({
      beatErrorMs: 0.25,
      balanceLiftAngleDeg: 51,
      escapementEfficiency: 0.38,
      oscillatorQualityFactor: 280,
      escapementParams: Object.freeze({ teeth: 15, palletLiftAngleDeg: 10.5 }),
    }),
    coscOptions: Object.freeze({ category: 'category-1', movementDiameterMm: 30.0 }),
  }),
  'hi-beat-36k': Object.freeze({
    presetId: 'hi-beat-36k',
    barrel: Object.freeze({
      barrelInternalDiameterMm: 13.8,
      barrelInternalHeightMm: 2.2,
      arborDiameterMm: 4.6,
      bladeThicknessMm: 0.145,
      bladeHeightMm: 1.9,
      annularOccupancyFraction: 0.5,
      alloyId: 'nivaflex-45-5',
      bridleKind: 'slipping-bridle',
      preCurvatureRadiusMm: 3.3,
      slippingBridleRatio: 0.92,
      goingTrain: Object.freeze({
        barrelToCenterRatio: 80 / 12,
        stageEfficiencies: Object.freeze([0.92, 0.92, 0.92, 0.92]),
        escapementPowerDemandUw: 1.25,
        minUsableBarrelTorqueNmm: 2.5,
      }),
    }),
    balance: Object.freeze({
      balanceInertiaGmm2: 0.547570072758,
      balanceMassG: 0.065,
      hairspringAlloyId: 'silicon-sio2',
      hairspringCurveKind: 'phillips-overcoil',
      bladeHeightBMm: 0.14,
      radialThicknessHMm: 0.034,
      activeLengthMm: 140,
      innerColletRadiusMm: 0.55,
      poiseErrorUm: 0.2,
      heavySpotPhaseDeg: 0,
      nominalAmplitudeDeg: 275,
      verticalAmplitudeDropDeg: 25,
      baseRegulationOffsetSPerDay: 0.3,
    }),
    timegrapher: Object.freeze({
      beatErrorMs: 0.15,
      balanceLiftAngleDeg: 52,
      escapementEfficiency: 0.38,
      oscillatorQualityFactor: 290,
      escapementParams: Object.freeze({ teeth: 15, palletLiftAngleDeg: 10.5 }),
    }),
    coscOptions: Object.freeze({ category: 'category-1', movementDiameterMm: 28.0 }),
  }),
});

export function getCaliberChronometryPreset(
  presetId: CaliberChronometryPresetId,
): ChronometryWorkbenchInput {
  const preset = CALIBER_CHRONOMETRY_PRESETS[presetId];
  if (preset === undefined) {
    throw new HorologyChronometryError(
      'INVALID_CHRONOMETRY_PARAMS',
      `Unknown caliber chronometry preset "${String(presetId)}".`,
    );
  }
  return preset;
}

/**
 * Render deterministic `K-08 3×` byte-identical Markdown chronometry bench timing sheet.
 */
export function renderChronometryTimingSheetMarkdown(
  report: Omit<ChronometryWorkbenchReport, 'timingSheetMarkdown' | 'reportJson'>,
): string {
  const { barrel, oscillator, escapementAudit, coscAudit } = report;
  const lines: string[] = [
    '# SJ Cad Horology Chronometry Timing Sheet',
    '',
    `- **Schema Version:** \`${report.schemaVersion}\``,
    `- **Caliber Preset:** \`${report.presetId}\``,
    `- **Precision Profile:** \`${report.precisionProfile}\``,
    `- **Overall Status:** ${report.allPassed ? 'PASS' : 'FAIL'}`,
    '',
    '## 1. Mainspring Barrel & Power Reserve (`EQ-HORO-010`)',
    '',
    `- **Alloy:** ${barrel.alloy.label} (\`sourceTag: ${barrel.alloy.sourceTag}\`)`,
    `- **Bridle:** \`${barrel.bridleKind}\``,
    `- **Barrel / Arbor:** D_b = ${barrel.barrelInternalDiameterMm.toFixed(3)} mm, d_a = ${barrel.arborDiameterMm.toFixed(3)} mm (d_a/D_b = ${barrel.arborToBarrelRatio.toFixed(4)})`,
    `- **Blade:** e = ${barrel.bladeThicknessMm.toFixed(4)} mm, h = ${barrel.bladeHeightMm.toFixed(3)} mm, L = ${barrel.activeLengthMm.toFixed(2)} mm (occupancy ${(barrel.annularOccupancyFraction * 100).toFixed(1)}%)`,
    `- **Usable Turns:** ${barrel.usableTurns.toFixed(3)} (ideal ${barrel.theoreticalUsableTurns.toFixed(3)})`,
    `- **Stress & Safety Factor:** sigma_work = ${barrel.workingBendingStressMpa.toFixed(1)} MPa, SF = ${barrel.fatigueSafetyFactor.toFixed(3)}`,
    `- **Torque & Energy:** M_plateau = ${barrel.torquePlateauNmm.toFixed(3)} N·mm, M_max = ${barrel.torqueMaxNmm.toFixed(3)} N·mm, E_usable = ${barrel.usableEnergyMj.toFixed(2)} mJ`,
    `- **Power Reserve:** ${barrel.effectivePowerReserveHours.toFixed(2)} h (limiter: \`${barrel.reserveLimiter}\`, T_kin = ${barrel.kinematicPowerReserveHours.toFixed(2)} h, T_energy = ${barrel.energyPowerReserveHours.toFixed(2)} h)`,
    '',
    '## 2. Balance-Hairspring Oscillator & Bessel Poise Curve (`EQ-HORO-011`)',
    '',
    `- **Hairspring:** ${oscillator.hairspringAlloy.label} / \`${oscillator.hairspringCurveKind}\` (\`sourceTag: ${oscillator.hairspringAlloy.sourceTag}\`)`,
    `- **Beat Rate:** ${oscillator.beatRateVph.toFixed(2)} vph (${oscillator.frequencyHz.toFixed(6)} Hz, T/2 = ${oscillator.halfPeriodBeatMs.toFixed(3)} ms)`,
    `- **Inertia & Stiffness:** I = ${oscillator.balanceInertiaGmm2.toFixed(6)} g·mm^2 (${oscillator.balanceInertiaKgM2.toExponential(6)} kg·m^2), k = ${oscillator.stiffnessNmmPerRad.toExponential(6)} N·mm/rad`,
    `- **Exact Bessel J_1 Poise Null:** ${oscillator.poiseNullAmplitudeDeg.toFixed(6)} deg`,
    `- **Isochronism Drift (220–300 deg):** ${oscillator.hairspringIsochronismDeltaSPerDay.toFixed(4)} s/day`,
    '',
    '## 3. Escapement & Timegrapher Diagnostics',
    '',
    `- **Swiss Lever:** ${String(escapementAudit.swissLever.teeth)}T (${escapementAudit.swissLever.halfBeatEscapeAdvanceDeg.toFixed(2)} deg half-beat), positive draw = ${String(escapementAudit.swissLever.hasPositiveDrawOnBothStones)}`,
    `- **Lift Angles:** pallet fork = ${escapementAudit.palletForkLiftAngleDeg.toFixed(2)} deg, balance roller = ${escapementAudit.balanceLiftAngleDeg.toFixed(2)} deg (ratio ${escapementAudit.impliedLeverRatio.toFixed(3)}x)`,
    `- **Timegrapher Beat Error:** ${escapementAudit.beatErrorMs.toFixed(3)} ms (\`${escapementAudit.beatErrorSeverity}\`), impulse = ${escapementAudit.impulseDurationMs.toFixed(3)} ms`,
    `- **Amplitude (Full / 24h):** ${escapementAudit.predictedAmplitudeFullWindDeg.toFixed(1)} deg / ${escapementAudit.predictedAmplitude24hDeg.toFixed(1)} deg (\`${escapementAudit.amplitudeStatus}\`)`,
    '',
    `## 4. ISO 3159 / COSC Screening (\`${coscAudit.category}\`, \`sourceTag: ${coscAudit.sourceTag}\`)`,
    '',
    `> ${coscAudit.disclaimer}`,
    '',
    '| Criterion | Measured | Threshold | Status |',
    '| :--- | ---: | :--- | :---: |',
    `| Mean Daily Rate | ${coscAudit.meanDailyRateSPerDay.toFixed(3)} s/day | [${coscAudit.thresholds.meanDailyRateMinSPerDay.toFixed(1)}, +${coscAudit.thresholds.meanDailyRateMaxSPerDay.toFixed(1)}] | ${coscAudit.meanDailyRatePass ? 'PASS' : 'FAIL'} |`,
    `| Mean Daily Variation | ${coscAudit.meanDailyVariationSPerDay.toFixed(3)} s/day | <= ${coscAudit.thresholds.maxMeanDailyVariationSPerDay.toFixed(1)} | ${coscAudit.meanDailyVariationPass ? 'PASS' : 'FAIL'} |`,
    `| Greatest Variation | ${coscAudit.greatestDailyVariationSPerDay.toFixed(3)} s/day | <= ${coscAudit.thresholds.maxGreatestDailyVariationSPerDay.toFixed(1)} | ${coscAudit.greatestDailyVariationPass ? 'PASS' : 'FAIL'} |`,
    `| Vertical - Horizontal | ${coscAudit.verticalMinusHorizontalSPerDay.toFixed(3)} s/day | [${coscAudit.thresholds.verticalMinusHorizontalMinSPerDay.toFixed(1)}, +${coscAudit.thresholds.verticalMinusHorizontalMaxSPerDay.toFixed(1)}] | ${coscAudit.verticalMinusHorizontalPass ? 'PASS' : 'FAIL'} |`,
    `| Max Positional Spread | ${coscAudit.maxPositionalSpreadSPerDay.toFixed(3)} s/day | <= ${coscAudit.thresholds.maxPositionalSpreadSPerDay.toFixed(1)} | ${coscAudit.maxPositionalSpreadPass ? 'PASS' : 'FAIL'} |`,
    `| Thermal Coeff (8–38 C) | ${coscAudit.thermalCoeffSPerDayPerC.toFixed(4)} s/(day·C) | |c_T| <= ${coscAudit.thresholds.maxThermalCoeffAbsSPerDayPerC.toFixed(1)} | ${coscAudit.thermalCoeffPass ? 'PASS' : 'FAIL'} |`,
    `| Resumption of Rate | ${coscAudit.resumptionOfRateSPerDay.toFixed(3)} s/day | [${coscAudit.thresholds.resumptionMinSPerDay.toFixed(1)}, +${coscAudit.thresholds.resumptionMaxSPerDay.toFixed(1)}] | ${coscAudit.resumptionOfRatePass ? 'PASS' : 'FAIL'} |`,
    '',
    '### Warnings',
    '',
  ];

  if (report.warnings.length === 0) {
    lines.push('- None');
  } else {
    for (const w of report.warnings) {
      lines.push(`- ${w}`);
    }
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Serialize deterministic `K-08 3×` byte-identical JSON chronometry bench report.
 */
export function serializeChronometryReportJson(
  report: Omit<ChronometryWorkbenchReport, 'timingSheetMarkdown' | 'reportJson'>,
): string {
  return JSON.stringify(report, null, 2);
}

/**
 * Run the complete end-to-end headless Horology Chronometry Workbench (`EQ-HORO-010` + `EQ-HORO-011`)
 * producing deterministic Markdown & JSON bench timing sheets (`K-08 3×`, `P-13 = 0`).
 */
export function evaluateHorologyChronometryWorkbench(
  input: ChronometryWorkbenchInput,
): ChronometryWorkbenchReport {
  const barrel = analyzeMainspringBarrel(input.barrel);
  const oscillator = analyzeBalanceHairspringOscillator(input.balance);
  const escapementAudit = evaluateEscapementAndTimegrapher(oscillator, barrel, input.timegrapher);
  const coscAudit = evaluateIso3159CoscAudit(
    oscillator,
    escapementAudit,
    input.balance,
    input.coscOptions,
  );

  const warnings: readonly string[] = [
    ...barrel.warnings,
    ...oscillator.warnings,
    ...escapementAudit.warnings,
  ];
  const allPassed = barrel.passed && escapementAudit.passed && coscAudit.allCriteriaPassed;

  const coreReport: Omit<ChronometryWorkbenchReport, 'timingSheetMarkdown' | 'reportJson'> = {
    schemaVersion: '1.0.0',
    presetId: input.presetId ?? 'custom',
    precisionProfile: 'horology',
    barrel,
    oscillator,
    escapementAudit,
    coscAudit,
    allPassed,
    warnings,
  };

  return {
    ...coreReport,
    timingSheetMarkdown: renderChronometryTimingSheetMarkdown(coreReport),
    reportJson: serializeChronometryReportJson(coreReport),
  };
}
