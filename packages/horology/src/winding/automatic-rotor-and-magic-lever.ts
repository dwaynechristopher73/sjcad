/**
 * Headless Automatic Winding Rotor Mass/Inertia, Bearing Friction & Shock Load,
 * Magic-Lever vs Reverser-Wheel Efficiency & Mainspring Barrel Coupling Engine
 * (`EQ-HORO-013`, `Trap H10`–`Trap H12`).
 * Pure IEEE-754 TypeScript (`mm`, `g`, `N·mm`, `rad/s²`, zero OCCT/DOM/kernel runtime imports).
 */

import {
  GFMM_PER_NMM,
  NMM_PER_GFMM,
  STANDARD_GRAVITY_M_PER_S2,
  analyzeMainspringBarrel,
  type MainspringBarrelAnalysis,
  type MainspringBarrelChronometryInput,
} from '../chronometry/mainspring-barrel.js';
import {
  analyzeWatchCaseORingGland,
  type WatchCaseORingGlandInput,
  type WatchCaseORingGlandResult,
} from '../sealing/case-oring-gland.js';

export type HorologyWindingErrorCode =
  | 'INVALID_ROTOR_GEOMETRY' | 'INVALID_BEARING_PARAMS' | 'INVALID_WINDING_MECHANISM'
  | 'INVALID_BARREL_COUPLING' | 'INVALID_SHOCK_PARAMS';

/** Dedicated pure-TS domain error for Wave 28 automatic winding (keeps `iso-286.ts` untouched). */
export class HorologyWindingError extends RangeError {
  readonly code: HorologyWindingErrorCode;

  constructor(code: HorologyWindingErrorCode, message: string) {
    super(message);
    this.name = 'HorologyWindingError';
    this.code = code;
  }
}

export type WindingSourceTag = 'reference-default' | 'owner-measured';
export type RotorAlloyId = 'tungsten-heavy-18' | 'gold-22k' | 'platinum-950' | 'brass-c360' | 'steel-316l';
export type RotorBearingKind = 'ball-bearing' | 'sleeve-bushing';
export type AutomaticWindingMechanismKind = 'magic-lever' | 'bidirectional-reverser' | 'unidirectional-clutch';
export type CaseRotorWorkbenchPresetId =
  | 'dive-200m-magic-lever' | 'dress-50m-twin-reverser' | 'tool-300m-crown-stem'
  | 'unidirectional-90deg-desk' | 'brass-stall-trap-demo';

export const DEFAULT_WRIST_ACCEL_G = 0.5;
export const DEFAULT_DROP_SHOCK_G = 5000.0;
export const DEFAULT_WRIST_CADENCE_REV_PER_HOUR = 120.0;

export interface RotorAlloySpec {
  readonly id: RotorAlloyId; readonly label: string;
  readonly densityGPerCm3: number; readonly sourceTag: 'reference-default';
}

export interface RotorBearingSpec {
  readonly id: RotorBearingKind; readonly label: string;
  readonly frictionCoeff: number; readonly pitchRadiusMm: number;
  readonly staticRadialLoadRatingN: number; readonly sourceTag: 'reference-default';
}

export interface CompositeRotorGeometryInput {
  readonly boreRadiusMm: number; readonly hubOuterRadiusMm: number; readonly hubThicknessMm: number; readonly hubAlloyId: RotorAlloyId;
  readonly webOuterRadiusMm: number; readonly webThicknessMm: number; readonly webAlloyId: RotorAlloyId;
  readonly rimOuterRadiusMm: number; readonly rimThicknessMm: number; readonly rimAlloyId: RotorAlloyId;
  readonly sectorHalfAngleDeg: number; readonly measuredRimDensityGPerCm3?: number | undefined;
}

export interface CompositeRotorMassProperties {
  readonly hubMassG: number; readonly webMassG: number; readonly rimMassG: number; readonly totalMassG: number;
  readonly staticFirstMomentGmm: number; readonly centroidEccentricityMm: number; readonly momentOfInertiaGmm2: number;
  readonly maxGravitationalTorqueNmm: number; readonly maxGravitationalTorqueGfmm: number;
}

export interface MagicLeverStageInput {
  readonly camEccentricityMm: number; readonly pawlWheelPitchRadiusMm: number;
  readonly pawlWheelTeeth: number; readonly downstreamGearRatio: number;
  readonly dropBacklashFraction?: number | undefined; readonly camPawlEfficiency?: number | undefined;
}

export interface ReverserStageInput {
  readonly totalGearRatio: number; readonly clutchEfficiency?: number | undefined;
  readonly reversalDeadAngleDeg?: number | undefined;
}

export interface AutomaticRotorWindingInput {
  readonly rotor: CompositeRotorGeometryInput; readonly bearingKind: RotorBearingKind;
  readonly measuredBearingFrictionCoeff?: number | undefined; readonly measuredBearingRadiusMm?: number | undefined;
  readonly measuredBearingStaticLoadRatingN?: number | undefined;
  readonly mechanismKind: AutomaticWindingMechanismKind;
  readonly magicLever?: MagicLeverStageInput | undefined; readonly reverser?: ReverserStageInput | undefined;
  readonly stageEfficiencies?: readonly number[] | undefined;
  readonly wristSwingAngleDeg?: number | undefined; readonly wristAccelerationG?: number | undefined;
  readonly wristCadenceRevPerHour?: number | undefined; readonly dropShockG?: number | undefined;
  readonly targetTorqueMargin?: number | undefined;
  readonly barrelAnalysis?: MainspringBarrelAnalysis | undefined;
  readonly barrelInput?: MainspringBarrelChronometryInput | undefined;
  readonly explicitBarrelTorqueNmm?: number | undefined;
  readonly explicitUsableTurns?: number | undefined;
  readonly explicitBarrelToCenterRatio?: number | undefined;
}

export interface AutomaticRotorWindingResult {
  readonly mechanismKind: AutomaticWindingMechanismKind; readonly bearingKind: RotorBearingKind;
  readonly sourceTag: WindingSourceTag; readonly massProperties: CompositeRotorMassProperties;
  readonly bearingFrictionTorqueNmm: number; readonly targetBarrelTorqueNmm: number;
  readonly totalReductionRatio: number; readonly trainEfficiency: number; readonly mechanicalTorqueEfficiency: number;
  readonly directionalCaptureFactor: number; readonly reversalDeadAngleDeg: number;
  readonly deadAngleCaptureFactor: number; readonly effectiveOscillatoryEfficiency: number;
  readonly pawlPitchMm: number | null; readonly pawlSkip: boolean;
  readonly rotorLoadTorqueNmm: number; readonly deliveredBarrelTorqueNmm: number;
  readonly windTorqueSafetyFactor: number; readonly stalled: boolean;
  readonly stictionDeadZoneAngleDeg: number | null; readonly minRequiredReductionRatio: number;
  readonly barrelTurnsPer24h: number; readonly idealTurnsPerDay: number; readonly effectiveTurnsPerDay: number;
  readonly rotorRevsToFullWind: number; readonly estimatedHoursToFullWind: number;
  readonly wristAccelTorqueNmm: number; readonly peakRotorAngularAccelRadPerS2: number;
  readonly shockRadialBearingLoadN: number; readonly bearingShockSafetyFactor: number;
  readonly passed: boolean; readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

export interface CaseRotorWorkbenchInput {
  readonly presetId: CaseRotorWorkbenchPresetId;
  readonly sealing: WatchCaseORingGlandInput;
  readonly winding: AutomaticRotorWindingInput;
}

export interface CaseRotorWorkbenchResult {
  readonly presetId: CaseRotorWorkbenchPresetId;
  readonly sealing: WatchCaseORingGlandResult; readonly winding: AutomaticRotorWindingResult;
  readonly allPassed: boolean; readonly warnings: readonly string[];
  readonly benchSheetMarkdown: string; readonly reportJson: string;
}

const REF_TAG = 'reference-default' as const;
const mkRotorAlloy = (id: RotorAlloyId, label: string, densityGPerCm3: number): RotorAlloySpec =>
  Object.freeze({ id, label, densityGPerCm3, sourceTag: REF_TAG });
const mkBearing = (
  id: RotorBearingKind, label: string, frictionCoeff: number, pitchRadiusMm: number, staticRadialLoadRatingN: number,
): RotorBearingSpec =>
  Object.freeze({ id, label, frictionCoeff, pitchRadiusMm, staticRadialLoadRatingN, sourceTag: REF_TAG });

export const ROTOR_ALLOY_CATALOG: Readonly<Record<RotorAlloyId, RotorAlloySpec>> = Object.freeze({
  'tungsten-heavy-18': mkRotorAlloy('tungsten-heavy-18', 'Tungsten Heavy Alloy (W-Ni-Fe 18.0)', 18.0),
  'gold-22k': mkRotorAlloy('gold-22k', '22k Yellow Gold (Au 916)', 17.7),
  'platinum-950': mkRotorAlloy('platinum-950', 'Platinum 950 (Pt-Ru)', 20.7),
  'brass-c360': mkRotorAlloy('brass-c360', 'Free-Machining Brass (C360)', 8.5),
  'steel-316l': mkRotorAlloy('steel-316l', '316L Austenitic Stainless Steel', 8.0),
});

export const ROTOR_BEARING_CATALOG: Readonly<Record<RotorBearingKind, RotorBearingSpec>> = Object.freeze({
  'ball-bearing': mkBearing('ball-bearing', 'Micro Ball Bearing (5-Ball Ceramic/Steel)', 0.004, 1.8, 180.0),
  'sleeve-bushing': mkBearing('sleeve-bushing', 'Jeweled / Bronze Sleeve Bushing', 0.14, 0.7, 95.0),
});

const WRIST_28K8_SLIP_BARREL: MainspringBarrelChronometryInput = Object.freeze({
  barrelInternalDiameterMm: 10.6, barrelInternalHeightMm: 1.8, bladeThicknessMm: 0.112, bladeHeightMm: 1.55,
  annularOccupancyFraction: 0.5, alloyId: 'nivaflex-45-5', bridleKind: 'slipping-bridle',
  preCurvatureRadiusMm: 2.55, slippingBridleRatio: 0.9,
  goingTrain: Object.freeze({
    barrelToCenterRatio: 75 / 12, stageEfficiencies: Object.freeze([0.92, 0.92, 0.92, 0.92]),
    escapementPowerDemandUw: 0.85, minUsableBarrelTorqueNmm: 2.0,
  }),
});

const TUNGSTEN_ML_ROTOR: CompositeRotorGeometryInput = Object.freeze({
  boreRadiusMm: 1.2, hubOuterRadiusMm: 3.0, hubThicknessMm: 0.45, hubAlloyId: 'brass-c360',
  webOuterRadiusMm: 9.5, webThicknessMm: 0.45, webAlloyId: 'brass-c360',
  rimOuterRadiusMm: 12.5, rimThicknessMm: 1.1, rimAlloyId: 'tungsten-heavy-18', sectorHalfAngleDeg: 90,
});

const DEFAULT_MAGIC_LEVER: MagicLeverStageInput = Object.freeze({
  camEccentricityMm: 0.5, pawlWheelPitchRadiusMm: 2.2, pawlWheelTeeth: 24,
  downstreamGearRatio: 16, dropBacklashFraction: 0.35, camPawlEfficiency: 0.85,
});

const AXIAL_DIVE_200M_SEAL: WatchCaseORingGlandInput = Object.freeze({
  orientation: 'axial-caseback', cordDiameterMm: 0.8, ringInnerDiameterMm: 31.0, installedInnerDiameterMm: 31.93,
  glandDepthMm: 0.62, glandWidthMm: 1.05, cornerFilletRadiusMm: 0.08, elastomerId: 'fkm-70a', caseAlloyId: 'steel-316l',
  hotServiceTempC: 60, coldServiceTempC: -10, targetDepthM: 200, extrusionGapMm: 0.05,
});

export const CASE_ROTOR_WORKBENCH_PRESETS: Readonly<Record<CaseRotorWorkbenchPresetId, CaseRotorWorkbenchInput>> =
  Object.freeze({
    'dive-200m-magic-lever': Object.freeze({
      presetId: 'dive-200m-magic-lever', sealing: AXIAL_DIVE_200M_SEAL,
      winding: Object.freeze({ rotor: TUNGSTEN_ML_ROTOR, bearingKind: 'ball-bearing', mechanismKind: 'magic-lever', magicLever: DEFAULT_MAGIC_LEVER, barrelInput: WRIST_28K8_SLIP_BARREL }),
    }),
    'dress-50m-twin-reverser': Object.freeze({
      presetId: 'dress-50m-twin-reverser',
      sealing: Object.freeze({ ...AXIAL_DIVE_200M_SEAL, caseAlloyId: 'gold-18k', targetDepthM: 50 }),
      winding: Object.freeze({
        rotor: Object.freeze({ ...TUNGSTEN_ML_ROTOR, hubThicknessMm: 0.55, webThicknessMm: 0.55 }),
        bearingKind: 'ball-bearing', mechanismKind: 'bidirectional-reverser',
        reverser: Object.freeze({ totalGearRatio: 110, clutchEfficiency: 0.78, reversalDeadAngleDeg: 15 }),
        barrelInput: WRIST_28K8_SLIP_BARREL,
      }),
    }),
    'tool-300m-crown-stem': Object.freeze({
      presetId: 'tool-300m-crown-stem',
      sealing: Object.freeze({
        orientation: 'radial-crown-stem', cordDiameterMm: 0.5, ringInnerDiameterMm: 1.95, installedInnerDiameterMm: 2.0,
        glandDepthMm: 0.42, glandWidthMm: 0.68, cornerFilletRadiusMm: 0.05, elastomerId: 'fkm-70a', caseAlloyId: 'steel-316l',
        hotServiceTempC: 60, coldServiceTempC: -10, targetDepthM: 300, extrusionGapMm: 0.04, dynamicFrictionCoeff: 0.18,
      }),
      winding: Object.freeze({ rotor: TUNGSTEN_ML_ROTOR, bearingKind: 'ball-bearing', mechanismKind: 'magic-lever', magicLever: DEFAULT_MAGIC_LEVER, barrelInput: WRIST_28K8_SLIP_BARREL }),
    }),
    'unidirectional-90deg-desk': Object.freeze({
      presetId: 'unidirectional-90deg-desk',
      sealing: Object.freeze({ ...AXIAL_DIVE_200M_SEAL, caseAlloyId: 'titanium-gr5', targetDepthM: 100 }),
      winding: Object.freeze({
        rotor: TUNGSTEN_ML_ROTOR, bearingKind: 'ball-bearing', mechanismKind: 'unidirectional-clutch',
        reverser: Object.freeze({ totalGearRatio: 150, clutchEfficiency: 0.88, reversalDeadAngleDeg: 14 }),
        stageEfficiencies: Object.freeze([0.92, 0.92, 0.92]), wristSwingAngleDeg: 90, barrelInput: WRIST_28K8_SLIP_BARREL,
      }),
    }),
    'brass-stall-trap-demo': Object.freeze({
      presetId: 'brass-stall-trap-demo',
      sealing: Object.freeze({ ...AXIAL_DIVE_200M_SEAL, installedInnerDiameterMm: 31.62, elastomerId: 'nbr-60a', targetDepthM: 300, extrusionGapMm: 0.25 }),
      winding: Object.freeze({
        rotor: Object.freeze({ ...TUNGSTEN_ML_ROTOR, hubThicknessMm: 0.55, webThicknessMm: 0.55, rimThicknessMm: 0.55, rimAlloyId: 'brass-c360' }),
        bearingKind: 'sleeve-bushing', mechanismKind: 'bidirectional-reverser',
        reverser: Object.freeze({ totalGearRatio: 110, clutchEfficiency: 0.78, reversalDeadAngleDeg: 15 }),
        barrelInput: WRIST_28K8_SLIP_BARREL,
      }),
    }),
  });

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function assertPos(value: number, label: string, code: HorologyWindingErrorCode): void {
  if (!Number.isFinite(value) || value <= 0) throw new HorologyWindingError(code, `${label} (${String(value)}) must be finite and > 0.`);
}

function assertNonNeg(value: number, label: string, code: HorologyWindingErrorCode): void {
  if (!Number.isFinite(value) || value < 0) throw new HorologyWindingError(code, `${label} (${String(value)}) must be finite and >= 0.`);
}

function assertUnitEff(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0 || value > 1) {
    throw new HorologyWindingError('INVALID_WINDING_MECHANISM', `${label} (${String(value)}) must be in (0, 1].`);
  }
}

function fmtW(value: number, decimals: number): string {
  return Number.isFinite(value) ? value.toFixed(decimals) : 'Infinity';
}

function lookupAlloy(id: RotorAlloyId, label: string): RotorAlloySpec {
  const spec = ROTOR_ALLOY_CATALOG[id];
  if (spec === undefined) throw new HorologyWindingError('INVALID_ROTOR_GEOMETRY', `Unknown ${label} "${String(id)}".`);
  return spec;
}

/** Exact composite 3-region oscillating weight mass, static moment M_1, centroid r_cm & inertia I. */
export function computeCompositeRotorMassProperties(
  input: CompositeRotorGeometryInput,
): CompositeRotorMassProperties {
  assertNonNeg(input.boreRadiusMm, 'boreRadiusMm', 'INVALID_ROTOR_GEOMETRY');
  assertPos(input.hubOuterRadiusMm, 'hubOuterRadiusMm', 'INVALID_ROTOR_GEOMETRY');
  assertPos(input.webOuterRadiusMm, 'webOuterRadiusMm', 'INVALID_ROTOR_GEOMETRY');
  assertPos(input.rimOuterRadiusMm, 'rimOuterRadiusMm', 'INVALID_ROTOR_GEOMETRY');
  if (input.hubOuterRadiusMm <= input.boreRadiusMm || input.webOuterRadiusMm <= input.hubOuterRadiusMm || input.rimOuterRadiusMm <= input.webOuterRadiusMm) {
    throw new HorologyWindingError('INVALID_ROTOR_GEOMETRY', 'Rotor radii must satisfy bore < hub < web < rim.');
  }
  assertPos(input.hubThicknessMm, 'hubThicknessMm', 'INVALID_ROTOR_GEOMETRY');
  assertPos(input.webThicknessMm, 'webThicknessMm', 'INVALID_ROTOR_GEOMETRY');
  assertPos(input.rimThicknessMm, 'rimThicknessMm', 'INVALID_ROTOR_GEOMETRY');
  if (!Number.isFinite(input.sectorHalfAngleDeg) || input.sectorHalfAngleDeg <= 0 || input.sectorHalfAngleDeg > 180) {
    throw new HorologyWindingError('INVALID_ROTOR_GEOMETRY', `sectorHalfAngleDeg (${String(input.sectorHalfAngleDeg)}) must be in (0, 180].`);
  }

  const hubDensity = lookupAlloy(input.hubAlloyId, 'hubAlloyId').densityGPerCm3;
  const webDensity = lookupAlloy(input.webAlloyId, 'webAlloyId').densityGPerCm3;
  const rimDensity = input.measuredRimDensityGPerCm3 ?? lookupAlloy(input.rimAlloyId, 'rimAlloyId').densityGPerCm3;
  assertPos(rimDensity, 'measuredRimDensityGPerCm3', 'INVALID_ROTOR_GEOMETRY');

  const rB = input.boreRadiusMm;
  const rH = input.hubOuterRadiusMm;
  const rW = input.webOuterRadiusMm;
  const rR = input.rimOuterRadiusMm;
  const ts = input.sectorHalfAngleDeg * DEG_TO_RAD;
  const sinTs = Math.abs(input.sectorHalfAngleDeg - 180) <= 1e-12 ? 0 : Math.sin(ts);

  const hubMassG = hubDensity * 1e-3 * Math.PI * (rH * rH - rB * rB) * input.hubThicknessMm;
  const iHub = 0.5 * hubMassG * (rH * rH + rB * rB);
  const webMassG = webDensity * 1e-3 * input.webThicknessMm * ts * (rW * rW - rH * rH);
  const rcmWeb = ((2 * sinTs) / (3 * ts)) * ((rW * rW * rW - rH * rH * rH) / (rW * rW - rH * rH));
  const iWeb = 0.5 * webMassG * (rW * rW + rH * rH);
  const rimMassG = rimDensity * 1e-3 * input.rimThicknessMm * ts * (rR * rR - rW * rW);
  const rcmRim = ((2 * sinTs) / (3 * ts)) * ((rR * rR * rR - rW * rW * rW) / (rR * rR - rW * rW));
  const iRim = 0.5 * rimMassG * (rR * rR + rW * rW);

  const totalMassG = hubMassG + webMassG + rimMassG;
  const staticFirstMomentGmm = webMassG * rcmWeb + rimMassG * rcmRim;
  const centroidEccentricityMm = staticFirstMomentGmm / totalMassG;
  const momentOfInertiaGmm2 = iHub + iWeb + iRim;
  const maxGravitationalTorqueNmm = staticFirstMomentGmm * NMM_PER_GFMM;
  const maxGravitationalTorqueGfmm = staticFirstMomentGmm === 0 ? 0 : maxGravitationalTorqueNmm * GFMM_PER_NMM;

  return {
    hubMassG, webMassG, rimMassG, totalMassG,
    staticFirstMomentGmm, centroidEccentricityMm, momentOfInertiaGmm2,
    maxGravitationalTorqueNmm, maxGravitationalTorqueGfmm,
  };
}

/** Deterministic K-08 3x byte-identical LF-only zero-timestamp Markdown sheet for EQ-HORO-013. */
export function renderAutomaticRotorMarkdown(
  result: Omit<AutomaticRotorWindingResult, 'calculationSheetMarkdown' | 'reportJson'>,
): string {
  const m = result.massProperties;
  const lines: string[] = [
    '# SJ Cad Automatic Winding Rotor & Magic-Lever Analysis (`EQ-HORO-013`)',
    '',
    `- **Mechanism:** \`${result.mechanismKind}\` | **Bearing:** \`${result.bearingKind}\` | **Provenance:** \`${result.sourceTag}\``,
    `- **Overall Status:** ${result.passed ? 'PASS' : 'FAIL'} | **Stalled:** ${String(result.stalled)} | **Pawl Skip:** ${String(result.pawlSkip)}`,
    '',
    '| Parameter | Value | Notes |',
    '| :--- | ---: | :--- |',
    `| Rotor Mass / Eccentricity | ${m.totalMassG.toFixed(6)} g | r_cm = ${m.centroidEccentricityMm.toFixed(6)} mm, M_1 = ${m.staticFirstMomentGmm.toFixed(6)} g·mm |`,
    `| Moment of Inertia (I) | ${m.momentOfInertiaGmm2.toFixed(6)} g·mm^2 | tau_grav = ${m.maxGravitationalTorqueNmm.toFixed(6)} N·mm (${m.maxGravitationalTorqueGfmm.toFixed(6)} gf·mm) |`,
    `| Bearing Friction / Target Barrel | ${result.bearingFrictionTorqueNmm.toFixed(6)} N·mm | target barrel = ${result.targetBarrelTorqueNmm.toFixed(6)} N·mm |`,
    `| Ratio & Efficiency | ${result.totalReductionRatio.toFixed(4)} : 1 | eta_torque = ${(result.mechanicalTorqueEfficiency * 100).toFixed(2)} %, eta_osc = ${(result.effectiveOscillatoryEfficiency * 100).toFixed(2)} % |`,
    `| Delivered Barrel Torque & SF | ${result.deliveredBarrelTorqueNmm.toFixed(4)} N·mm | SF_wind = ${result.windTorqueSafetyFactor.toFixed(4)}, i_min = ${fmtW(result.minRequiredReductionRatio, 3)} |`,
    `| Stiction Dead-Zone Angle (phi_min) | ${result.stictionDeadZoneAngleDeg === null ? 'STALLED' : `${result.stictionDeadZoneAngleDeg.toFixed(4)} deg`} | dead angle = ${result.reversalDeadAngleDeg.toFixed(4)} deg (kappa = ${result.deadAngleCaptureFactor.toFixed(4)}) |`,
    `| TPD (Ideal / Effective) | ${fmtW(result.effectiveTurnsPerDay, 3)} TPD | ideal = ${result.idealTurnsPerDay.toFixed(3)} TPD (${result.barrelTurnsPer24h.toFixed(3)} barrel rev/24h) |`,
    `| Full-Wind Revolutions & Time | ${fmtW(result.rotorRevsToFullWind, 3)} rev | ${fmtW(result.estimatedHoursToFullWind, 3)} h active wear |`,
    `| Dynamic Angular Accel (alpha) | ${result.peakRotorAngularAccelRadPerS2.toFixed(3)} rad/s^2 | tau_wrist = ${result.wristAccelTorqueNmm.toFixed(6)} N·mm |`,
    `| Drop-Shock Bearing Load & SF | ${result.shockRadialBearingLoadN.toFixed(3)} N | SF_shock = ${result.bearingShockSafetyFactor.toFixed(4)} |`,
    '',
    '### Warnings',
    '',
    ...(result.warnings.length === 0 ? ['- None'] : result.warnings.map((w) => `- ${w}`)),
  ];
  return `${lines.join('\n')}\n`;
}

/** Deterministic K-08 3x byte-identical JSON report for EQ-HORO-013. */
export function serializeAutomaticRotorJson(
  result: Omit<AutomaticRotorWindingResult, 'calculationSheetMarkdown' | 'reportJson'>,
): string {
  return JSON.stringify(result, null, 2);
}

/** Analyze automatic winding rotor torque, bearing stiction/shock, Magic-Lever/reverser TPD (`EQ-HORO-013`). */
export function analyzeAutomaticRotorWinding(
  input: AutomaticRotorWindingInput,
): AutomaticRotorWindingResult {
  const bearing = ROTOR_BEARING_CATALOG[input.bearingKind];
  if (bearing === undefined) throw new HorologyWindingError('INVALID_BEARING_PARAMS', `Unknown bearingKind "${String(input.bearingKind)}".`);
  const muBearing = input.measuredBearingFrictionCoeff ?? bearing.frictionCoeff;
  assertNonNeg(muBearing, 'measuredBearingFrictionCoeff', 'INVALID_BEARING_PARAMS');
  const rBearing = input.measuredBearingRadiusMm ?? bearing.pitchRadiusMm;
  assertPos(rBearing, 'measuredBearingRadiusMm', 'INVALID_BEARING_PARAMS');
  const bearingLoadRatingN = input.measuredBearingStaticLoadRatingN ?? bearing.staticRadialLoadRatingN;
  assertPos(bearingLoadRatingN, 'measuredBearingStaticLoadRatingN', 'INVALID_BEARING_PARAMS');

  const wristSwingAngleDeg = input.wristSwingAngleDeg ?? 180;
  assertPos(wristSwingAngleDeg, 'wristSwingAngleDeg', 'INVALID_WINDING_MECHANISM');
  const wristAccelerationG = input.wristAccelerationG ?? DEFAULT_WRIST_ACCEL_G;
  assertNonNeg(wristAccelerationG, 'wristAccelerationG', 'INVALID_WINDING_MECHANISM');
  const wristCadenceRevPerHour = input.wristCadenceRevPerHour ?? DEFAULT_WRIST_CADENCE_REV_PER_HOUR;
  assertPos(wristCadenceRevPerHour, 'wristCadenceRevPerHour', 'INVALID_WINDING_MECHANISM');
  const dropShockG = input.dropShockG ?? DEFAULT_DROP_SHOCK_G;
  assertPos(dropShockG, 'dropShockG', 'INVALID_SHOCK_PARAMS');
  const targetTorqueMargin = input.targetTorqueMargin ?? 1.25;
  if (!Number.isFinite(targetTorqueMargin) || targetTorqueMargin < 1.0) {
    throw new HorologyWindingError('INVALID_BARREL_COUPLING', `targetTorqueMargin (${String(targetTorqueMargin)}) must be >= 1.0.`);
  }

  let targetBarrelTorqueNmm: number;
  let usableTurns: number;
  let barrelToCenterRatio: number;
  if (input.barrelAnalysis !== undefined) {
    targetBarrelTorqueNmm = input.barrelAnalysis.slipTorqueThresholdNmm ?? input.barrelAnalysis.torqueMaxNmm;
    usableTurns = input.barrelAnalysis.usableTurns;
    barrelToCenterRatio = input.barrelAnalysis.barrelToCenterRatio;
  } else if (input.barrelInput !== undefined) {
    const analyzed = analyzeMainspringBarrel(input.barrelInput);
    targetBarrelTorqueNmm = analyzed.slipTorqueThresholdNmm ?? analyzed.torqueMaxNmm;
    usableTurns = analyzed.usableTurns;
    barrelToCenterRatio = analyzed.barrelToCenterRatio;
  } else if (
    input.explicitBarrelTorqueNmm !== undefined &&
    input.explicitUsableTurns !== undefined &&
    input.explicitBarrelToCenterRatio !== undefined
  ) {
    targetBarrelTorqueNmm = input.explicitBarrelTorqueNmm;
    usableTurns = input.explicitUsableTurns;
    barrelToCenterRatio = input.explicitBarrelToCenterRatio;
  } else {
    throw new HorologyWindingError('INVALID_BARREL_COUPLING', 'Provide barrelAnalysis, barrelInput, or explicit barrel torque/turns/ratio.');
  }
  assertPos(targetBarrelTorqueNmm, 'targetBarrelTorqueNmm', 'INVALID_BARREL_COUPLING');
  assertPos(usableTurns, 'usableTurns', 'INVALID_BARREL_COUPLING');
  assertPos(barrelToCenterRatio, 'barrelToCenterRatio', 'INVALID_BARREL_COUPLING');

  let defaultStages: readonly number[];
  let totalReductionRatio: number;
  let stageClutchEff: number;
  let directionalCaptureFactor: number;
  let reversalDeadAngleDeg: number;
  let pawlPitchMm: number | null = null;
  let pawlSkip = false;

  if (input.mechanismKind === 'magic-lever') {
    const ml = input.magicLever;
    if (ml === undefined) throw new HorologyWindingError('INVALID_WINDING_MECHANISM', 'magicLever parameters are required.');
    assertPos(ml.camEccentricityMm, 'camEccentricityMm', 'INVALID_WINDING_MECHANISM');
    assertPos(ml.pawlWheelPitchRadiusMm, 'pawlWheelPitchRadiusMm', 'INVALID_WINDING_MECHANISM');
    if (!Number.isInteger(ml.pawlWheelTeeth) || ml.pawlWheelTeeth < 4) {
      throw new HorologyWindingError('INVALID_WINDING_MECHANISM', `pawlWheelTeeth (${String(ml.pawlWheelTeeth)}) must be integer >= 4.`);
    }
    assertPos(ml.downstreamGearRatio, 'downstreamGearRatio', 'INVALID_WINDING_MECHANISM');
    const alphaDrop = ml.dropBacklashFraction ?? 0.35;
    if (!Number.isFinite(alphaDrop) || alphaDrop < 0 || alphaDrop > 1) {
      throw new HorologyWindingError('INVALID_WINDING_MECHANISM', `dropBacklashFraction (${String(alphaDrop)}) must be in [0, 1].`);
    }
    stageClutchEff = ml.camPawlEfficiency ?? 0.85;
    assertUnitEff(stageClutchEff, 'camPawlEfficiency');
    pawlPitchMm = (2 * Math.PI * ml.pawlWheelPitchRadiusMm) / ml.pawlWheelTeeth;
    pawlSkip = 2 * ml.camEccentricityMm <= pawlPitchMm;
    totalReductionRatio = ((Math.PI * ml.pawlWheelPitchRadiusMm) / (2 * ml.camEccentricityMm)) * ml.downstreamGearRatio;
    reversalDeadAngleDeg = ((Math.PI * alphaDrop * pawlPitchMm) / (2 * ml.camEccentricityMm)) * RAD_TO_DEG;
    directionalCaptureFactor = 1.0;
    defaultStages = [0.92, 0.92];
  } else if (input.mechanismKind === 'bidirectional-reverser' || input.mechanismKind === 'unidirectional-clutch') {
    const rev = input.reverser;
    if (rev === undefined) throw new HorologyWindingError('INVALID_WINDING_MECHANISM', `reverser parameters are required for "${input.mechanismKind}".`);
    assertPos(rev.totalGearRatio, 'totalGearRatio', 'INVALID_WINDING_MECHANISM');
    const isUnidir = input.mechanismKind === 'unidirectional-clutch';
    stageClutchEff = rev.clutchEfficiency ?? (isUnidir ? 0.88 : 0.78);
    assertUnitEff(stageClutchEff, 'clutchEfficiency');
    reversalDeadAngleDeg = rev.reversalDeadAngleDeg ?? (isUnidir ? 14 : 15);
    if (!Number.isFinite(reversalDeadAngleDeg) || reversalDeadAngleDeg < 0 || reversalDeadAngleDeg > 180) {
      throw new HorologyWindingError('INVALID_WINDING_MECHANISM', `reversalDeadAngleDeg (${String(reversalDeadAngleDeg)}) must be in [0, 180].`);
    }
    totalReductionRatio = rev.totalGearRatio;
    directionalCaptureFactor = isUnidir ? 0.5 : 1.0;
    defaultStages = isUnidir ? [0.92, 0.92, 0.92] : [0.92, 0.92, 0.92, 0.92];
  } else {
    throw new HorologyWindingError('INVALID_WINDING_MECHANISM', `Unknown mechanismKind "${String(input.mechanismKind)}".`);
  }

  const stageEffs = input.stageEfficiencies ?? defaultStages;
  if (stageEffs.length === 0) throw new HorologyWindingError('INVALID_WINDING_MECHANISM', 'stageEfficiencies must be non-empty.');
  let trainEfficiency = 1.0;
  for (const eff of stageEffs) {
    assertUnitEff(eff, 'stageEfficiency');
    trainEfficiency *= eff;
  }

  const massProperties = computeCompositeRotorMassProperties(input.rotor);
  const sourceTag: WindingSourceTag =
    input.rotor.measuredRimDensityGPerCm3 !== undefined || input.measuredBearingFrictionCoeff !== undefined ||
    input.measuredBearingRadiusMm !== undefined || input.measuredBearingStaticLoadRatingN !== undefined
      ? 'owner-measured' : 'reference-default';

  const mechanicalTorqueEfficiency = stageClutchEff * trainEfficiency;
  const deadAngleCaptureFactor = Math.max(0, 1 - reversalDeadAngleDeg / wristSwingAngleDeg);
  const effectiveOscillatoryEfficiency = mechanicalTorqueEfficiency * directionalCaptureFactor * deadAngleCaptureFactor;

  const bearingFrictionTorqueNmm = muBearing * (massProperties.totalMassG * NMM_PER_GFMM) * rBearing;
  const rotorLoadTorqueNmm = bearingFrictionTorqueNmm + targetBarrelTorqueNmm / (totalReductionRatio * mechanicalTorqueEfficiency);
  const netRotorTorqueNmm = massProperties.maxGravitationalTorqueNmm - bearingFrictionTorqueNmm;
  const deliveredBarrelTorqueNmm = Math.max(0, netRotorTorqueNmm) * totalReductionRatio * mechanicalTorqueEfficiency;
  const windTorqueSafetyFactor = deliveredBarrelTorqueNmm / targetBarrelTorqueNmm;

  const stalled = massProperties.maxGravitationalTorqueNmm <= 0 || rotorLoadTorqueNmm >= massProperties.maxGravitationalTorqueNmm;
  const stictionDeadZoneAngleDeg = stalled ? null : Math.asin(rotorLoadTorqueNmm / massProperties.maxGravitationalTorqueNmm) * RAD_TO_DEG;
  const minRequiredReductionRatio =
    netRotorTorqueNmm <= 0
      ? Number.POSITIVE_INFINITY
      : (targetTorqueMargin * targetBarrelTorqueNmm) / (netRotorTorqueNmm * mechanicalTorqueEfficiency);

  const barrelTurnsPer24h = 24 / barrelToCenterRatio;
  const idealTurnsPerDay = totalReductionRatio * barrelTurnsPer24h;
  const captureDenom = directionalCaptureFactor * deadAngleCaptureFactor;
  const effectiveTurnsPerDay = captureDenom <= 0 ? Number.POSITIVE_INFINITY : idealTurnsPerDay / captureDenom;
  const rotorRevsToFullWind = captureDenom <= 0 ? Number.POSITIVE_INFINITY : (totalReductionRatio * usableTurns) / captureDenom;
  const estimatedHoursToFullWind = captureDenom <= 0 ? Number.POSITIVE_INFINITY : rotorRevsToFullWind / wristCadenceRevPerHour;

  const wristAccelTorqueNmm = wristAccelerationG * massProperties.maxGravitationalTorqueNmm;
  const peakRotorAngularAccelRadPerS2 =
    (Math.max(0, massProperties.maxGravitationalTorqueNmm + wristAccelTorqueNmm - rotorLoadTorqueNmm) * 1e6) / massProperties.momentOfInertiaGmm2;
  const shockRadialBearingLoadN = massProperties.totalMassG * 1e-3 * dropShockG * STANDARD_GRAVITY_M_PER_S2;
  const bearingShockSafetyFactor = bearingLoadRatingN / shockRadialBearingLoadN;

  const passed = !stalled && !pawlSkip && windTorqueSafetyFactor >= targetTorqueMargin && bearingShockSafetyFactor >= 1.0 && deadAngleCaptureFactor > 0;

  const warnings: string[] = [];
  if (stalled) warnings.push(`Rotor stalled: load torque (${rotorLoadTorqueNmm.toFixed(5)} N·mm) >= max gravitational torque (${massProperties.maxGravitationalTorqueNmm.toFixed(5)} N·mm).`);
  else if (windTorqueSafetyFactor < targetTorqueMargin) warnings.push(`Low winding torque margin: SF_wind=${windTorqueSafetyFactor.toFixed(3)} < target ${targetTorqueMargin.toFixed(2)}.`);
  if (pawlSkip) warnings.push(`Magic-Lever geometric pawl skip: cam stroke (2*e_cam) <= pawl pitch (${(pawlPitchMm ?? 0).toFixed(4)} mm).`);
  if (deadAngleCaptureFactor <= 0) warnings.push(`Zero oscillatory capture: wrist swing (${wristSwingAngleDeg.toFixed(1)} deg) <= dead angle (${reversalDeadAngleDeg.toFixed(2)} deg).`);
  if (bearingShockSafetyFactor < 1.0) warnings.push(`Drop-shock radial bearing overload: F_shock=${shockRadialBearingLoadN.toFixed(2)} N > rating ${bearingLoadRatingN.toFixed(1)} N (SF=${bearingShockSafetyFactor.toFixed(3)}).`);
  else if (bearingShockSafetyFactor < 1.25) warnings.push(`Advisory narrow drop-shock bearing margin: SF_shock=${bearingShockSafetyFactor.toFixed(3)} < 1.25.`);

  const core: Omit<AutomaticRotorWindingResult, 'calculationSheetMarkdown' | 'reportJson'> = {
    mechanismKind: input.mechanismKind, bearingKind: input.bearingKind, sourceTag, massProperties,
    bearingFrictionTorqueNmm, targetBarrelTorqueNmm, totalReductionRatio, trainEfficiency, mechanicalTorqueEfficiency,
    directionalCaptureFactor, reversalDeadAngleDeg, deadAngleCaptureFactor, effectiveOscillatoryEfficiency,
    pawlPitchMm, pawlSkip, rotorLoadTorqueNmm, deliveredBarrelTorqueNmm, windTorqueSafetyFactor,
    stalled, stictionDeadZoneAngleDeg, minRequiredReductionRatio,
    barrelTurnsPer24h, idealTurnsPerDay, effectiveTurnsPerDay, rotorRevsToFullWind, estimatedHoursToFullWind,
    wristAccelTorqueNmm, peakRotorAngularAccelRadPerS2, shockRadialBearingLoadN, bearingShockSafetyFactor,
    passed, warnings: Object.freeze(warnings),
  };

  return { ...core, calculationSheetMarkdown: renderAutomaticRotorMarkdown(core), reportJson: serializeAutomaticRotorJson(core) };
}

/** Deterministic K-08 3x byte-identical LF-only combined Markdown bench sheet (EQ-HORO-012 + EQ-HORO-013). */
export function renderCaseRotorBenchMarkdown(
  result: Omit<CaseRotorWorkbenchResult, 'benchSheetMarkdown' | 'reportJson'>,
): string {
  return [
    `# SJ Cad Case Sealing & Automatic Rotor Workbench (\`${result.presetId}\`)`,
    '',
    `- **Overall Workbench Status:** ${result.allPassed ? 'PASS' : 'FAIL'}`,
    `- **Case O-Ring Sealing (\`EQ-HORO-012\`):** ${result.sealing.passed ? 'PASS' : 'FAIL'} (\`${result.sealing.analyticalRatingTier}\`, SF_ext = ${fmtW(result.sealing.extrusionSafetyFactor, 3)})`,
    `- **Automatic Rotor Winding (\`EQ-HORO-013\`):** ${result.winding.passed ? 'PASS' : 'FAIL'} (SF_wind = ${result.winding.windTorqueSafetyFactor.toFixed(3)}, TPD_eff = ${fmtW(result.winding.effectiveTurnsPerDay, 1)})`,
    '', '---', '', result.sealing.calculationSheetMarkdown.trimEnd(),
    '', '---', '', result.winding.calculationSheetMarkdown.trimEnd(),
  ].join('\n') + '\n';
}

/** Deterministic K-08 3x byte-identical JSON report for the combined Case + Rotor Workbench. */
export function serializeCaseRotorBenchJson(result: Omit<CaseRotorWorkbenchResult, 'benchSheetMarkdown' | 'reportJson'>): string {
  return JSON.stringify(result, null, 2);
}

/** Evaluate combined watch-case O-ring sealing & automatic winding rotor workbench (`EQ-HORO-012` + `EQ-HORO-013`). */
export function evaluateCaseRotorWorkbench(input: CaseRotorWorkbenchInput): CaseRotorWorkbenchResult {
  const sealing = analyzeWatchCaseORingGland(input.sealing);
  const winding = analyzeAutomaticRotorWinding(input.winding);
  const core: Omit<CaseRotorWorkbenchResult, 'benchSheetMarkdown' | 'reportJson'> = {
    presetId: input.presetId, sealing, winding, allPassed: sealing.passed && winding.passed,
    warnings: Object.freeze([...sealing.warnings, ...winding.warnings]),
  };
  return { ...core, benchSheetMarkdown: renderCaseRotorBenchMarkdown(core), reportJson: serializeCaseRotorBenchJson(core) };
}
