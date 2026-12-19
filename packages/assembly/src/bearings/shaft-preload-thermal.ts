/**
 * Duplex Angular-Contact / Tapered-Roller Shaft Preload, Thick-Wall Lame Press-Fit Clearance,
 * Differential Thermal-Growth & Unified Bearing Workbench Engine (`EQ-ASSY-011`, Wave 35 Option B).
 * Pure IEEE-754 TypeScript (`mm`, `um`, `N`, `N/mm`, `MPa`, `degC`, `K^-1`, `machining` profile;
 * zero OCCT/DOM/interchange imports, K-08 3x LF-only zero-G-code Markdown/JSON).
 */

import {
  BEARING_CATALOG_PRESETS, BearingBenchError, buildBearingLifeOverlay3D, buildBearingLifeSchematic2D,
  evaluateBearingLifeIso281, type BearingCatalogSpec, type BearingLifeIso281Input, type BearingLifeIso281Result,
  type BearingPresetId, type BearingSchematicCircle2D, type BearingSchematicGeometry2D,
  type BearingSchematicPolyline2D, type BearingSourceTag,
} from './bearing-life-iso281.js';

export type DuplexBearingArrangement = 'DB' | 'DF' | 'DT';
export type BearingHousingMaterialId =
  | 'steel-52100-4140' | 'cast-iron-gg25' | 'aluminum-6061-t6' | 'aluminum-7075-t6' | 'stainless-316l';
export type BearingSpreadStatus = 'ok' | 'df-narrow-spread-warn' | 'df-spread-collapse-fail';
export type BearingHousingFitStatus = 'ok' | 'housing-loose-warn' | 'housing-fit-loss-fail';
export type BearingClearanceStatus = 'ok' | 'negative-clearance-warn' | 'radial-clearance-crush-fail';
export type BearingThermalPreloadStatus =
  | 'not-applicable' | 'ok' | 'thermal-preload-loss-warn' | 'thermal-preload-high-warn' | 'thermal-seizure-fail';
export type BearingLiftoffStatus =
  | 'not-applicable' | 'ok' | 'near-liftoff-warn' | 'preload-liftoff-fail'
  | 'dt-unidirectional-warn' | 'dt-reverse-thrust-fail';
export type BearingWorkbenchMode = 'bearing-life-iso281' | 'duplex-preload-thermal' | 'full-bearing-workbench';

export interface BearingHousingMaterialSpec {
  readonly id: BearingHousingMaterialId; readonly label: string; readonly thermalExpansionPerK: number;
  readonly elasticModulusMpa: number; readonly poissonRatio: number; readonly sourceTag: BearingSourceTag;
}

export interface CustomBearingHousingMaterialOverride {
  readonly shaftAlphaPerK?: number | undefined; readonly housingAlphaPerK?: number | undefined;
  readonly shaftElasticModulusMpa?: number | undefined; readonly housingElasticModulusMpa?: number | undefined;
}

export interface ShaftPreloadThermalInput {
  readonly bearingId: BearingPresetId; readonly arrangement: DuplexBearingArrangement;
  readonly bearingSpanMm: number; readonly overhangMm?: number | undefined;
  readonly shaftMaterialId: BearingHousingMaterialId; readonly housingMaterialId: BearingHousingMaterialId;
  readonly hollowShaftBoreMm?: number | undefined; readonly housingOuterDiaMm?: number | undefined;
  readonly shaftInterferenceMm: number; readonly housingInterferenceMm: number;
  readonly initialRadialClearanceMm?: number | undefined; readonly ambientTempC?: number | undefined;
  readonly innerRingTempC: number; readonly outerRingTempC: number;
  readonly shaftTempC?: number | undefined; readonly housingTempC?: number | undefined;
  readonly initialPreloadN: number; readonly externalRadialLoadN: number; readonly externalAxialLoadN: number;
  readonly customMaterial?: CustomBearingHousingMaterialOverride | null | undefined;
}

export interface ShaftPreloadThermalResult {
  readonly bearingId: BearingPresetId; readonly arrangement: DuplexBearingArrangement;
  readonly bearingSpanMm: number; readonly effectiveSpreadMm: number;
  readonly bearingARadialReactionN: number | null; readonly bearingBRadialReactionN: number | null;
  readonly lameInnerExpansionFactor: number; readonly lameOuterContractionFactor: number;
  readonly shaftFitClearanceLossMm: number; readonly housingFitClearanceLossOpMm: number;
  readonly radialThermalRingLossMm: number; readonly housingFitThermalLossMm: number;
  readonly effectiveHousingInterferenceMm: number; readonly initialRadialClearanceMm: number;
  readonly operatingRadialClearanceMm: number; readonly axialThermalDiffMm: number;
  readonly radialToAxialShiftMm: number; readonly pairThermalShiftMm: number;
  readonly initialPreloadDeflectionMm: number; readonly thermalPreloadDeflectionMm: number;
  readonly thermalPreloadForceN: number; readonly liftoffMultiplier: number;
  readonly preloadLiftoffForceN: number; readonly bearingAAxialLoadN: number;
  readonly bearingBAxialLoadN: number; readonly externalAxialDeflectionMm: number;
  readonly axialStiffnessNPerMm: number; readonly spreadStatus: BearingSpreadStatus;
  readonly housingFitStatus: BearingHousingFitStatus; readonly clearanceStatus: BearingClearanceStatus;
  readonly thermalPreloadStatus: BearingThermalPreloadStatus; readonly liftoffStatus: BearingLiftoffStatus;
  readonly passed: boolean; readonly sourceTag: BearingSourceTag; readonly warnings: readonly string[];
}

export interface BearingWorkbenchInput {
  readonly title?: string | undefined; readonly mode: BearingWorkbenchMode;
  readonly life?: BearingLifeIso281Input | undefined; readonly preload?: ShaftPreloadThermalInput | undefined;
}

export interface BearingWorkbenchResult {
  readonly schemaVersion: '1.0.0'; readonly title: string; readonly mode: BearingWorkbenchMode;
  readonly life: BearingLifeIso281Result | null; readonly preload: ShaftPreloadThermalResult | null;
  readonly schematic2D: BearingSchematicGeometry2D; readonly overlay3D: Float32Array;
  readonly passed: boolean; readonly sourceTag: BearingSourceTag; readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

export const BEARING_HOUSING_MATERIAL_CATALOG: Readonly<Record<BearingHousingMaterialId, BearingHousingMaterialSpec>> = Object.freeze({
  'steel-52100-4140': Object.freeze({ id: 'steel-52100-4140', label: 'AISI 52100 / 4140 Alloy Steel', thermalExpansionPerK: 11.5e-6, elasticModulusMpa: 207000, poissonRatio: 0.30, sourceTag: 'reference-default' }),
  'cast-iron-gg25': Object.freeze({ id: 'cast-iron-gg25', label: 'EN-GJL-250 (GG25) Gray Cast Iron', thermalExpansionPerK: 10.5e-6, elasticModulusMpa: 110000, poissonRatio: 0.26, sourceTag: 'reference-default' }),
  'aluminum-6061-t6': Object.freeze({ id: 'aluminum-6061-t6', label: '6061-T6 Aluminum Alloy', thermalExpansionPerK: 23.6e-6, elasticModulusMpa: 68900, poissonRatio: 0.33, sourceTag: 'reference-default' }),
  'aluminum-7075-t6': Object.freeze({ id: 'aluminum-7075-t6', label: '7075-T6 Aluminum Alloy', thermalExpansionPerK: 23.4e-6, elasticModulusMpa: 71700, poissonRatio: 0.33, sourceTag: 'reference-default' }),
  'stainless-316l': Object.freeze({ id: 'stainless-316l', label: '316L Austenitic Stainless Steel', thermalExpansionPerK: 16.0e-6, elasticModulusMpa: 193000, poissonRatio: 0.30, sourceTag: 'reference-default' }),
});

export const BEARING_WORKBENCH_PRESETS: Readonly<{
  readonly lifeBaseline: BearingLifeIso281Input;
  readonly lifeRollerBaseline: BearingLifeIso281Input;
  readonly preloadBaseline: ShaftPreloadThermalInput;
}> = Object.freeze({
  lifeBaseline: Object.freeze({
    bearingId: '7008-C-15deg', radialLoadN: 2200, axialLoadN: 800, speedRpm: 6000, lubricantId: 'iso-vg-32',
    operatingTempC: 65, lubricationMethod: 'oil', contaminationClass: 'normal-cleanliness', reliabilityPct: 90, targetLifeHours: 10000,
  }),
  lifeRollerBaseline: Object.freeze({
    bearingId: '30206', radialLoadN: 4500, axialLoadN: 1200, speedRpm: 1200, lubricantId: 'iso-vg-68',
    operatingTempC: 65, lubricationMethod: 'oil', contaminationClass: 'normal-cleanliness', reliabilityPct: 95, targetLifeHours: 20000,
  }),
  preloadBaseline: Object.freeze({
    bearingId: '7008-C-15deg', arrangement: 'DB', bearingSpanMm: 100, overhangMm: 40,
    shaftMaterialId: 'steel-52100-4140', housingMaterialId: 'steel-52100-4140',
    hollowShaftBoreMm: 0, housingOuterDiaMm: 108.8, shaftInterferenceMm: 0.010, housingInterferenceMm: 0,
    initialRadialClearanceMm: 0.018, ambientTempC: 20, innerRingTempC: 50, outerRingTempC: 44,
    shaftTempC: 48, housingTempC: 44, initialPreloadN: 450, externalRadialLoadN: 900, externalAxialLoadN: 600,
  }),
});

export const BALL_PRELOAD_LIFTOFF_MULTIPLIER: number = Math.pow(2, 3 / 2);
export const ROLLER_PRELOAD_LIFTOFF_MULTIPLIER: number = Math.pow(2, 10 / 9);

const BEARING_STEEL_E_MPA = 207000;
const BEARING_STEEL_NU = 0.30;
const BEARING_STEEL_ALPHA = 11.5e-6;
const DEG_TO_RAD = Math.PI / 180;
const BISECTION_ITERATIONS = 60;

function assertFinite(value: number, label: string): number {
  if (!Number.isFinite(value)) throw new BearingBenchError('INVALID_PRELOAD_THERMAL_PARAMS', `${label} must be finite.`);
  return value;
}
function assertPos(value: number, label: string): number {
  if (!Number.isFinite(value) || value <= 0) throw new BearingBenchError('INVALID_PRELOAD_THERMAL_PARAMS', `${label} must be positive and finite.`);
  return value;
}
function assertNonNeg(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 0) throw new BearingBenchError('INVALID_PRELOAD_THERMAL_PARAMS', `${label} must be non-negative and finite.`);
  return value;
}
const normalizeZero = (value: number): number => (value === 0 ? 0 : value);

/** Thick-wall Lame inner-ring raceway diametral expansion factor k_inner for solid/hollow shaft press fit. */
export function computeLameInnerRingExpansionFactor(
  boreDiaMm: number, innerRaceOdMm: number, hollowShaftBoreMm: number, shaftModulusMpa: number, shaftPoisson: number,
): number {
  assertPos(boreDiaMm, 'boreDiaMm');
  assertPos(innerRaceOdMm, 'innerRaceOdMm');
  assertNonNeg(hollowShaftBoreMm, 'hollowShaftBoreMm');
  assertPos(shaftModulusMpa, 'shaftModulusMpa');
  if (innerRaceOdMm <= boreDiaMm || hollowShaftBoreMm >= boreDiaMm) {
    throw new BearingBenchError('INVALID_PRELOAD_THERMAL_PARAMS', 'Require hollowShaftBoreMm < boreDiaMm < innerRaceOdMm.');
  }
  if (!Number.isFinite(shaftPoisson) || shaftPoisson < 0 || shaftPoisson >= 0.5) {
    throw new BearingBenchError('INVALID_PRELOAD_THERMAL_PARAMS', 'shaftPoisson must be within [0, 0.5).');
  }
  const qi = boreDiaMm / innerRaceOdMm, qs = hollowShaftBoreMm / boreDiaMm, qi2 = qi * qi, qs2 = qs * qs;
  return ((2 * qi) / (BEARING_STEEL_E_MPA * (1 - qi2))) / (
    ((1 + qi2) / (1 - qi2) + BEARING_STEEL_NU) / BEARING_STEEL_E_MPA +
    ((1 + qs2) / (1 - qs2) - shaftPoisson) / shaftModulusMpa
  );
}

/** Thick-wall Lame outer-ring raceway diametral contraction factor k_outer for finite-wall housing press fit. */
export function computeLameOuterRingContractionFactor(
  outerRaceIdMm: number, outerDiaMm: number, housingOdMm: number, housingModulusMpa: number, housingPoisson: number,
): number {
  assertPos(outerRaceIdMm, 'outerRaceIdMm'); assertPos(outerDiaMm, 'outerDiaMm');
  assertPos(housingOdMm, 'housingOdMm'); assertPos(housingModulusMpa, 'housingModulusMpa');
  if (outerDiaMm <= outerRaceIdMm || housingOdMm <= outerDiaMm) {
    throw new BearingBenchError('INVALID_PRELOAD_THERMAL_PARAMS', 'Require outerRaceIdMm < outerDiaMm < housingOdMm.');
  }
  if (!Number.isFinite(housingPoisson) || housingPoisson < 0 || housingPoisson >= 0.5) {
    throw new BearingBenchError('INVALID_PRELOAD_THERMAL_PARAMS', 'housingPoisson must be within [0, 0.5).');
  }
  const qo = outerRaceIdMm / outerDiaMm, qh = outerDiaMm / housingOdMm, qo2 = qo * qo, qh2 = qh * qh;
  return ((2 * qo) / (BEARING_STEEL_E_MPA * (1 - qo2))) / (
    ((1 + qo2) / (1 - qo2) - BEARING_STEEL_NU) / BEARING_STEEL_E_MPA +
    ((1 + qh2) / (1 - qh2) + housingPoisson) / housingModulusMpa
  );
}

interface AxialPreloadSolve {
  readonly initialPreloadDeflectionMm: number; readonly thermalPreloadDeflectionMm: number;
  readonly thermalPreloadForceN: number; readonly preloadLiftoffForceN: number;
  readonly bearingAAxialLoadN: number; readonly bearingBAxialLoadN: number;
  readonly externalAxialDeflectionMm: number; readonly axialStiffnessNPerMm: number;
}

function solveDuplexAxialPreload(
  kDelta: number, m: number, invM: number, liftoffMultiplier: number,
  initialPreloadN: number, pairThermalShiftMm: number, externalAxialLoadN: number,
): AxialPreloadSolve {
  const kInvM = Math.pow(kDelta, invM);
  const initialPreloadDeflectionMm = kDelta * Math.pow(initialPreloadN, m);
  const thermalPreloadDeflectionMm = Math.max(0, initialPreloadDeflectionMm + 0.5 * pairThermalShiftMm);
  const thermalPreloadForceN = thermalPreloadDeflectionMm > 0 ? Math.pow(thermalPreloadDeflectionMm / kDelta, invM) : 0;
  const preloadLiftoffForceN = liftoffMultiplier * thermalPreloadForceN;
  const faAbs = Math.abs(externalAxialLoadN);

  if (faAbs === 0) {
    const axialStiffnessNPerMm = thermalPreloadDeflectionMm > 0
      ? (invM / kInvM) * (2 * Math.pow(thermalPreloadDeflectionMm, invM - 1)) : 0;
    return {
      initialPreloadDeflectionMm, thermalPreloadDeflectionMm, thermalPreloadForceN, preloadLiftoffForceN,
      bearingAAxialLoadN: thermalPreloadForceN, bearingBAxialLoadN: thermalPreloadForceN,
      externalAxialDeflectionMm: 0, axialStiffnessNPerMm,
    };
  }
  if (faAbs >= preloadLiftoffForceN) {
    const dA = kDelta * Math.pow(faAbs, m);
    return {
      initialPreloadDeflectionMm, thermalPreloadDeflectionMm, thermalPreloadForceN, preloadLiftoffForceN,
      bearingAAxialLoadN: faAbs, bearingBAxialLoadN: 0,
      externalAxialDeflectionMm: Math.max(0, dA - thermalPreloadDeflectionMm),
      axialStiffnessNPerMm: (invM / kInvM) * Math.pow(dA, invM - 1),
    };
  }
  let lo = 0;
  let hi = thermalPreloadDeflectionMm;
  for (let i = 0; i < BISECTION_ITERATIONS; i++) {
    const mid = 0.5 * (lo + hi);
    const fA = Math.pow((thermalPreloadDeflectionMm + mid) / kDelta, invM);
    const fB = Math.pow((thermalPreloadDeflectionMm - mid) / kDelta, invM);
    if (fA - fB < faAbs) lo = mid; else hi = mid;
  }
  const externalAxialDeflectionMm = 0.5 * (lo + hi);
  const dA = thermalPreloadDeflectionMm + externalAxialDeflectionMm;
  const dB = thermalPreloadDeflectionMm - externalAxialDeflectionMm;
  return {
    initialPreloadDeflectionMm, thermalPreloadDeflectionMm, thermalPreloadForceN, preloadLiftoffForceN,
    bearingAAxialLoadN: Math.pow(dA / kDelta, invM), bearingBAxialLoadN: Math.pow(dB / kDelta, invM),
    externalAxialDeflectionMm, axialStiffnessNPerMm: (invM / kInvM) * (Math.pow(dA, invM - 1) + Math.pow(dB, invM - 1)),
  };
}

/** Evaluate duplex DB/DF/DT shaft preload, Lame press-fit clearance, differential thermal growth & Hertzian lift-off. */
export function evaluateShaftPreloadThermal(input: ShaftPreloadThermalInput): ShaftPreloadThermalResult {
  const spec = BEARING_CATALOG_PRESETS[input.bearingId] as BearingCatalogSpec | undefined;
  if (!spec) throw new BearingBenchError('INVALID_PRELOAD_THERMAL_PARAMS', `Unknown bearing preset: ${String(input.bearingId)}.`);
  if (input.arrangement !== 'DB' && input.arrangement !== 'DF' && input.arrangement !== 'DT') {
    throw new BearingBenchError('INVALID_PRELOAD_THERMAL_PARAMS', `Unknown duplex arrangement: ${String(input.arrangement)}.`);
  }
  const shaftMat = BEARING_HOUSING_MATERIAL_CATALOG[input.shaftMaterialId] as BearingHousingMaterialSpec | undefined;
  const housingMat = BEARING_HOUSING_MATERIAL_CATALOG[input.housingMaterialId] as BearingHousingMaterialSpec | undefined;
  if (!shaftMat || !housingMat) throw new BearingBenchError('INVALID_PRELOAD_THERMAL_PARAMS', 'Unknown shaft or housing material preset.');

  const bearingSpanMm = assertPos(input.bearingSpanMm, 'bearingSpanMm');
  const overhangMm = assertNonNeg(input.overhangMm ?? 0.0, 'overhangMm');
  const hollowShaftBoreMm = assertNonNeg(input.hollowShaftBoreMm ?? 0.0, 'hollowShaftBoreMm');
  const housingOuterDiaMm = assertPos(input.housingOuterDiaMm ?? 1.6 * spec.outerDiaMm, 'housingOuterDiaMm');
  const shaftInterferenceMm = assertFinite(input.shaftInterferenceMm, 'shaftInterferenceMm');
  const housingInterferenceMm = assertFinite(input.housingInterferenceMm, 'housingInterferenceMm');
  const initialRadialClearanceMm = assertNonNeg(input.initialRadialClearanceMm ?? spec.defaultRadialClearanceCNMm, 'initialRadialClearanceMm');
  const ambientTempC = assertFinite(input.ambientTempC ?? 20.0, 'ambientTempC');
  const innerRingTempC = assertFinite(input.innerRingTempC, 'innerRingTempC');
  const outerRingTempC = assertFinite(input.outerRingTempC, 'outerRingTempC');
  const shaftTempC = assertFinite(input.shaftTempC ?? input.innerRingTempC, 'shaftTempC');
  const housingTempC = assertFinite(input.housingTempC ?? input.outerRingTempC, 'housingTempC');
  const initialPreloadN = assertNonNeg(input.initialPreloadN, 'initialPreloadN');
  const externalRadialLoadN = assertNonNeg(input.externalRadialLoadN, 'externalRadialLoadN');
  const externalAxialLoadN = assertFinite(input.externalAxialLoadN, 'externalAxialLoadN');

  const ov = input.customMaterial ?? undefined;
  const shaftAlpha = ov?.shaftAlphaPerK !== undefined ? assertPos(ov.shaftAlphaPerK, 'customMaterial.shaftAlphaPerK') : shaftMat.thermalExpansionPerK;
  const housingAlpha = ov?.housingAlphaPerK !== undefined ? assertPos(ov.housingAlphaPerK, 'customMaterial.housingAlphaPerK') : housingMat.thermalExpansionPerK;
  const shaftE = ov?.shaftElasticModulusMpa !== undefined ? assertPos(ov.shaftElasticModulusMpa, 'customMaterial.shaftElasticModulusMpa') : shaftMat.elasticModulusMpa;
  const housingE = ov?.housingElasticModulusMpa !== undefined ? assertPos(ov.housingElasticModulusMpa, 'customMaterial.housingElasticModulusMpa') : housingMat.elasticModulusMpa;
  const sourceTag: BearingSourceTag = ov !== undefined && (
    ov.shaftAlphaPerK !== undefined || ov.housingAlphaPerK !== undefined ||
    ov.shaftElasticModulusMpa !== undefined || ov.housingElasticModulusMpa !== undefined
  ) ? 'owner-measured' : 'reference-default';

  const effectiveSpreadMm = input.arrangement === 'DB' ? bearingSpanMm + 2 * spec.loadCenterOffsetAMm
    : input.arrangement === 'DF' ? bearingSpanMm - 2 * spec.loadCenterOffsetAMm : bearingSpanMm;
  const bearingARadialReactionN = effectiveSpreadMm > 0
    ? normalizeZero(externalRadialLoadN * ((effectiveSpreadMm + overhangMm) / effectiveSpreadMm)) : null;
  const bearingBRadialReactionN = effectiveSpreadMm > 0
    ? normalizeZero(-externalRadialLoadN * (overhangMm / effectiveSpreadMm)) : null;

  const innerRaceOdMm = spec.boreDiaMm + 0.30 * (spec.outerDiaMm - spec.boreDiaMm);
  const outerRaceIdMm = spec.outerDiaMm - 0.30 * (spec.outerDiaMm - spec.boreDiaMm);
  const lameInnerExpansionFactor = computeLameInnerRingExpansionFactor(spec.boreDiaMm, innerRaceOdMm, hollowShaftBoreMm, shaftE, shaftMat.poissonRatio);
  const lameOuterContractionFactor = computeLameOuterRingContractionFactor(outerRaceIdMm, spec.outerDiaMm, housingOuterDiaMm, housingE, housingMat.poissonRatio);

  const shaftFitClearanceLossMm = lameInnerExpansionFactor * Math.max(0, shaftInterferenceMm);
  const housingFitThermalLossMm = (housingAlpha - BEARING_STEEL_ALPHA) * spec.outerDiaMm * (housingTempC - ambientTempC);
  const effectiveHousingInterferenceMm = housingInterferenceMm - housingFitThermalLossMm;
  const housingFitClearanceLossOpMm = lameOuterContractionFactor * Math.max(0, effectiveHousingInterferenceMm);
  const radialThermalRingLossMm = BEARING_STEEL_ALPHA * spec.pitchDiaMm * (innerRingTempC - outerRingTempC);
  const operatingRadialClearanceMm = initialRadialClearanceMm - shaftFitClearanceLossMm - housingFitClearanceLossOpMm - radialThermalRingLossMm;

  const axialThermalDiffMm = bearingSpanMm * (shaftAlpha * (shaftTempC - ambientTempC) - housingAlpha * (housingTempC - ambientTempC));
  const radialToAxialShiftMm = spec.contactAngleDeg > 0 ? radialThermalRingLossMm / Math.tan(spec.contactAngleDeg * DEG_TO_RAD) : 0;
  const pairThermalShiftMm = input.arrangement === 'DF' ? axialThermalDiffMm + radialToAxialShiftMm
    : input.arrangement === 'DB' ? -axialThermalDiffMm + radialToAxialShiftMm : 0;

  const isBall = spec.bearingType === 'radial-ball';
  const liftoffMultiplier = isBall ? BALL_PRELOAD_LIFTOFF_MULTIPLIER : ROLLER_PRELOAD_LIFTOFF_MULTIPLIER;
  const axial: AxialPreloadSolve = input.arrangement !== 'DT' && initialPreloadN > 0
    ? solveDuplexAxialPreload(spec.axialDeflectionCoeffK, isBall ? 2 / 3 : 0.9, isBall ? 1.5 : 10 / 9, liftoffMultiplier, initialPreloadN, pairThermalShiftMm, externalAxialLoadN)
    : { initialPreloadDeflectionMm: 0, thermalPreloadDeflectionMm: 0, thermalPreloadForceN: 0, preloadLiftoffForceN: 0, bearingAAxialLoadN: 0, bearingBAxialLoadN: 0, externalAxialDeflectionMm: 0, axialStiffnessNPerMm: 0 };

  const spreadStatus: BearingSpreadStatus =
    effectiveSpreadMm <= 0 ? 'df-spread-collapse-fail'
      : input.arrangement === 'DF' && effectiveSpreadMm < 0.5 * bearingSpanMm ? 'df-narrow-spread-warn' : 'ok';
  const housingFitStatus: BearingHousingFitStatus =
    housingInterferenceMm > 0 && effectiveHousingInterferenceMm < -0.010 ? 'housing-fit-loss-fail'
      : housingInterferenceMm > 0 && effectiveHousingInterferenceMm < 0 ? 'housing-loose-warn' : 'ok';
  const clearanceStatus: BearingClearanceStatus =
    operatingRadialClearanceMm < -0.005 ? 'radial-clearance-crush-fail'
      : operatingRadialClearanceMm < 0 ? 'negative-clearance-warn' : 'ok';
  const seizureLimitN = Math.min(0.15 * spec.staticRatingC0N, Math.max(3.5 * initialPreloadN, 0.08 * spec.staticRatingC0N));
  const thermalPreloadStatus: BearingThermalPreloadStatus =
    input.arrangement === 'DT' || initialPreloadN <= 0 ? 'not-applicable'
      : axial.thermalPreloadForceN > seizureLimitN ? 'thermal-seizure-fail'
        : axial.thermalPreloadForceN > 2.0 * initialPreloadN ? 'thermal-preload-high-warn'
          : axial.thermalPreloadForceN < 0.5 * initialPreloadN ? 'thermal-preload-loss-warn' : 'ok';
  const liftoffStatus: BearingLiftoffStatus =
    input.arrangement === 'DT' ? (externalAxialLoadN < 0 ? 'dt-reverse-thrust-fail' : 'dt-unidirectional-warn')
      : initialPreloadN <= 0 ? 'not-applicable'
        : Math.abs(externalAxialLoadN) >= axial.preloadLiftoffForceN ? 'preload-liftoff-fail'
          : Math.abs(externalAxialLoadN) >= 0.8 * axial.preloadLiftoffForceN ? 'near-liftoff-warn' : 'ok';

  const warnings: string[] = [];
  if (spreadStatus === 'df-spread-collapse-fail') warnings.push(`DF spread collapse: L_eff = ${effectiveSpreadMm.toFixed(2)} mm <= 0 (increase span or switch to DB).`);
  else if (spreadStatus !== 'ok') warnings.push(`Narrow DF effective spread: L_eff = ${effectiveSpreadMm.toFixed(2)} mm (< 50% span).`);
  if (housingFitStatus === 'housing-fit-loss-fail') warnings.push(`Severe housing fit loss at temperature: delta_h,op = ${(effectiveHousingInterferenceMm * 1000).toFixed(2)} um (< -10 um).`);
  else if (housingFitStatus !== 'ok') warnings.push(`Housing press fit loosens at temperature: delta_h,op = ${(effectiveHousingInterferenceMm * 1000).toFixed(2)} um (< 0 um).`);
  if (clearanceStatus === 'radial-clearance-crush-fail') warnings.push(`Radial internal clearance crush: C_op = ${(operatingRadialClearanceMm * 1000).toFixed(2)} um (< -5 um).`);
  else if (clearanceStatus !== 'ok') warnings.push(`Negative operating radial clearance: C_op = ${(operatingRadialClearanceMm * 1000).toFixed(2)} um.`);
  if (thermalPreloadStatus === 'thermal-seizure-fail') warnings.push(`Thermal preload seizure risk: F_pr,th = ${axial.thermalPreloadForceN.toFixed(1)} N exceeds limit ${seizureLimitN.toFixed(1)} N.`);
  else if (thermalPreloadStatus === 'thermal-preload-high-warn') warnings.push(`Elevated thermal preload: F_pr,th = ${axial.thermalPreloadForceN.toFixed(1)} N (> 2x initial ${initialPreloadN.toFixed(1)} N).`);
  else if (thermalPreloadStatus === 'thermal-preload-loss-warn') warnings.push(`Thermal preload loss: F_pr,th = ${axial.thermalPreloadForceN.toFixed(1)} N (< 50% initial ${initialPreloadN.toFixed(1)} N).`);
  if (liftoffStatus === 'dt-reverse-thrust-fail') warnings.push(`DT tandem pair cannot react reverse axial thrust (Fa = ${externalAxialLoadN.toFixed(1)} N < 0).`);
  else if (liftoffStatus === 'dt-unidirectional-warn') warnings.push('DT tandem pair supports unidirectional axial thrust only; provide opposing locating bearing.');
  else if (liftoffStatus === 'preload-liftoff-fail') warnings.push(`Bearing B preload lift-off: |Fa| = ${Math.abs(externalAxialLoadN).toFixed(1)} N >= F_lift = ${axial.preloadLiftoffForceN.toFixed(1)} N.`);
  else if (liftoffStatus === 'near-liftoff-warn') warnings.push(`Approaching preload lift-off: |Fa| = ${Math.abs(externalAxialLoadN).toFixed(1)} N (>= 80% of ${axial.preloadLiftoffForceN.toFixed(1)} N).`);

  const passed = spreadStatus !== 'df-spread-collapse-fail' && housingFitStatus !== 'housing-fit-loss-fail' &&
    clearanceStatus !== 'radial-clearance-crush-fail' && thermalPreloadStatus !== 'thermal-seizure-fail' &&
    liftoffStatus !== 'preload-liftoff-fail' && liftoffStatus !== 'dt-reverse-thrust-fail';

  return {
    bearingId: spec.id, arrangement: input.arrangement, bearingSpanMm, effectiveSpreadMm,
    bearingARadialReactionN, bearingBRadialReactionN, lameInnerExpansionFactor, lameOuterContractionFactor,
    shaftFitClearanceLossMm, housingFitClearanceLossOpMm, radialThermalRingLossMm, housingFitThermalLossMm,
    effectiveHousingInterferenceMm, initialRadialClearanceMm, operatingRadialClearanceMm,
    axialThermalDiffMm, radialToAxialShiftMm, pairThermalShiftMm, ...axial, liftoffMultiplier,
    spreadStatus, housingFitStatus, clearanceStatus, thermalPreloadStatus, liftoffStatus, passed, sourceTag, warnings,
  };
}

const rectPoly = (id: string, x0: number, y0: number, x1: number, y1: number): BearingSchematicPolyline2D => ({
  id, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], closed: true,
});

/** Build exact 1:1 mm duplex bearing pair schematic (`(L_span + B) x D` outer envelope). */
export function buildShaftPreloadSchematic2D(
  input: ShaftPreloadThermalInput, result: ShaftPreloadThermalResult,
): BearingSchematicGeometry2D {
  const spec = BEARING_CATALOG_PRESETS[input.bearingId];
  const b = spec.widthMm, span = result.bearingSpanMm, totalW = span + b;
  const rIn = spec.boreDiaMm * 0.5, rOut = spec.outerDiaMm * 0.5, rPitch = spec.pitchDiaMm * 0.5;
  const rIr = rIn + 0.30 * (rOut - rIn), rOr = rOut - 0.30 * (rOut - rIn);

  const cutPolylines: BearingSchematicPolyline2D[] = [rectPoly('duplex-outer-envelope', 0, -rOut, totalW, rOut)];
  const penPolylines: BearingSchematicPolyline2D[] = [
    rectPoly('duplex-shaft', 0, -rIn, totalW, rIn),
    rectPoly('duplex-a-ir-top', 0, rIn, b, rIr), rectPoly('duplex-a-ir-bot', 0, -rIr, b, -rIn),
    rectPoly('duplex-a-or-top', 0, rOr, b, rOut), rectPoly('duplex-a-or-bot', 0, -rOut, b, -rOr),
    rectPoly('duplex-b-ir-top', span, rIn, totalW, rIr), rectPoly('duplex-b-ir-bot', span, -rIr, totalW, -rIn),
    rectPoly('duplex-b-or-top', span, rOr, totalW, rOut), rectPoly('duplex-b-or-bot', span, -rOut, totalW, -rOr),
  ];
  const penCircles: BearingSchematicCircle2D[] = [];
  if (spec.bearingType === 'radial-ball') {
    const rElem = Math.min((rOr - rIr) * 0.5, b * 0.38);
    penCircles.push(
      { id: 'duplex-a-ball-top', center: [b * 0.5, rPitch], radiusMm: rElem },
      { id: 'duplex-a-ball-bot', center: [b * 0.5, -rPitch], radiusMm: rElem },
      { id: 'duplex-b-ball-top', center: [span + b * 0.5, rPitch], radiusMm: rElem },
      { id: 'duplex-b-ball-bot', center: [span + b * 0.5, -rPitch], radiusMm: rElem },
    );
  } else {
    penPolylines.push(
      rectPoly('duplex-a-roller-top', b * 0.15, rIr, b * 0.85, rOr), rectPoly('duplex-a-roller-bot', b * 0.15, -rOr, b * 0.85, -rIr),
      rectPoly('duplex-b-roller-top', span + b * 0.15, rIr, span + b * 0.85, rOr), rectPoly('duplex-b-roller-bot', span + b * 0.15, -rOr, span + b * 0.85, -rIr),
    );
  }
  const constrPolylines: BearingSchematicPolyline2D[] = [
    { id: 'duplex-axis', points: [[0, 0], [totalW, 0]], closed: false },
    { id: 'duplex-pitch-top', points: [[0, rPitch], [totalW, rPitch]], closed: false },
    { id: 'duplex-pitch-bot', points: [[0, -rPitch], [totalW, -rPitch]], closed: false },
  ];
  if (spec.contactAngleDeg > 0) {
    const dy = (rOr - rIr) * 0.5, dx = Math.min(b * 0.45, dy * Math.tan(spec.contactAngleDeg * DEG_TO_RAD));
    const sA = input.arrangement === 'DF' ? 1 : -1, sB = input.arrangement === 'DB' ? 1 : -1;
    const cxA = b * 0.5, cxB = span + b * 0.5;
    constrPolylines.push(
      { id: 'duplex-a-loa-top', points: [[cxA - sA * dx, rPitch - dy], [cxA + sA * dx, rPitch + dy]], closed: false },
      { id: 'duplex-a-loa-bot', points: [[cxA - sA * dx, -rPitch + dy], [cxA + sA * dx, -rPitch - dy]], closed: false },
      { id: 'duplex-b-loa-top', points: [[cxB - sB * dx, rPitch - dy], [cxB + sB * dx, rPitch + dy]], closed: false },
      { id: 'duplex-b-loa-bot', points: [[cxB - sB * dx, -rPitch + dy], [cxB + sB * dx, -rPitch - dy]], closed: false },
    );
  }
  return {
    title: `Duplex ${result.bearingId} ${result.arrangement} Section (${totalW.toFixed(2)} x ${spec.outerDiaMm.toFixed(2)} mm)`,
    widthMm: totalW, heightMm: spec.outerDiaMm, cutPolylines, penPolylines, penCircles, constrPolylines,
  };
}

/** Build finite Z-up 3D wireframe overlay (`Float32Array`) for a duplex bearing shaft assembly. */
export function buildShaftPreloadOverlay3D(input: ShaftPreloadThermalInput, result: ShaftPreloadThermalResult): Float32Array {
  const spec = BEARING_CATALOG_PRESETS[input.bearingId];
  const b = spec.widthMm, span = result.bearingSpanMm, totalW = span + b;
  const rIn = spec.boreDiaMm * 0.5, rOut = spec.outerDiaMm * 0.5, segs = 24;
  const out: number[] = [];
  const pushCircle = (x: number, r: number): void => {
    for (let i = 0; i < segs; i++) {
      const a0 = (2 * Math.PI * i) / segs, a1 = (2 * Math.PI * (i + 1)) / segs;
      out.push(x, r * Math.cos(a0), r * Math.sin(a0), x, r * Math.cos(a1), r * Math.sin(a1));
    }
  };
  for (const x of [0, b, span, totalW]) { pushCircle(x, rOut); pushCircle(x, rIn); }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.5 * i, cy = Math.cos(a), cz = Math.sin(a);
    out.push(0, rIn * cy, rIn * cz, totalW, rIn * cy, rIn * cz, 0, rOut * cy, rOut * cz, b, rOut * cy, rOut * cz, span, rOut * cy, rOut * cz, totalW, rOut * cy, rOut * cz);
  }
  return new Float32Array(out);
}

const fmt = (value: number | null, digits = 4): string => (value === null ? 'n/a' : value.toFixed(digits));

function resolveWorkbenchMeta(
  life: BearingLifeIso281Result | null, preload: ShaftPreloadThermalResult | null,
): { readonly passed: boolean; readonly sourceTag: BearingSourceTag; readonly warnings: readonly string[] } {
  const passed = (life?.passed ?? true) && (preload?.passed ?? true);
  const sourceTag: BearingSourceTag =
    life?.sourceTag === 'owner-measured' || preload?.sourceTag === 'owner-measured' ? 'owner-measured' : 'reference-default';
  return { passed, sourceTag, warnings: [...(life?.warnings ?? []), ...(preload?.warnings ?? [])] };
}

/** Render LF-only, zero-timestamp, zero-CNC-G/M-code shop inspection Markdown for the Bearing Bench. */
export function renderBearingsBenchMarkdown(
  title: string, mode: BearingWorkbenchMode, life: BearingLifeIso281Result | null, preload: ShaftPreloadThermalResult | null,
): string {
  const { passed, sourceTag, warnings } = resolveWorkbenchMeta(life, preload);
  const provNote = sourceTag === 'reference-default'
    ? 'nominal reference-default catalog — verify against bearing manufacturer datasheet and measured shop oil viscosity'
    : 'owner-measured physical override parameters applied';
  const lines: string[] = [
    `# ${title}`, '', '- Schema Version: `1.0.0`', `- Mode: \`${mode}\``,
    `- Overall Status: \`${passed ? 'PASS' : 'FAIL'}\``, `- Data Provenance: \`${sourceTag}\` (${provNote})`,
  ];
  if (life !== null) {
    lines.push(
      '', '## Rolling-Element Bearing ISO 281 Fatigue Life & Lubrication (EQ-ASSY-010)', '',
      `- Bearing: \`${life.bearingId}\` (${life.bearingType}, dm = ${fmt(life.pitchDiaMm, 2)} mm, C = ${fmt(life.dynamicRatingCN, 1)} N, C0 = ${fmt(life.staticRatingC0N, 1)} N, Cu = ${fmt(life.fatigueLimitCuN, 1)} N)`,
      `- Equivalent Dynamic Load P / Basic Life L10h: ${fmt(life.equivalentDynamicLoadPN, 3)} N / ${fmt(life.basicRatingLifeL10hHours, 2)} h (L10 = ${fmt(life.basicRatingLifeL10Mrev, 4)} Mrev)`,
      `- Reliability R / a1 / Viscosity nu_op / nu1: ${fmt(life.reliabilityPct, 2)}% / ${fmt(life.reliabilityFactorA1, 6)} / ${fmt(life.operatingViscosityNuMm2PerS, 4)} / ${fmt(life.referenceViscosityNu1Mm2PerS, 4)} mm^2/s`,
      `- Lubrication Ratio kappa_raw / a_ISO / Modified Life L_nmh: ${fmt(life.viscosityRatioKappaRaw, 4)} / ${fmt(life.lifeModificationFactorAIso, 4)} / ${fmt(life.modifiedRatingLifeLnmhHours, 2)} h (target ${fmt(life.targetLifeHours, 1)} h, ${life.lubricationStatus}, ${life.lifeStatus})`,
      `- Static Safety S0 / Speed Ratio / Skid Ratio: ${fmt(life.staticSafetyFactorS0, 4)} (${life.staticSafetyStatus}) / ${fmt(life.speedRatio, 4)} (${life.speedStatus}) / ${fmt(life.minLoadRatio, 4)} (${life.skidStatus}, ${life.axialCapacityStatus})`,
    );
  }
  if (preload !== null) {
    lines.push(
      '', '## Duplex Shaft Preload, Lame Press-Fit & Differential Thermal Growth (EQ-ASSY-011)', '',
      `- Bearing / Arrangement / Span / Effective Spread: \`${preload.bearingId}\` / \`${preload.arrangement}\` / ${fmt(preload.bearingSpanMm, 2)} mm / ${fmt(preload.effectiveSpreadMm, 2)} mm (${preload.spreadStatus})`,
      `- Radial Reactions R_A / R_B: ${fmt(preload.bearingARadialReactionN, 2)} N / ${fmt(preload.bearingBRadialReactionN, 2)} N`,
      `- Lame Factors k_inner / k_outer: ${fmt(preload.lameInnerExpansionFactor, 6)} / ${fmt(preload.lameOuterContractionFactor, 6)}`,
      `- Operating Radial Clearance C_op / Effective Housing Fit: ${fmt(preload.operatingRadialClearanceMm * 1000, 3)} um (${preload.clearanceStatus}) / ${fmt(preload.effectiveHousingInterferenceMm * 1000, 3)} um (${preload.housingFitStatus})`,
      `- Thermal Preload F_pr,th / Lift-Off F_lift / Axial Loads F_aA / F_aB / k_a: ${fmt(preload.thermalPreloadForceN, 2)} N (${preload.thermalPreloadStatus}) / ${fmt(preload.preloadLiftoffForceN, 2)} N (${preload.liftoffStatus}) / ${fmt(preload.bearingAAxialLoadN, 2)} / ${fmt(preload.bearingBAxialLoadN, 2)} N / ${fmt(preload.axialStiffnessNPerMm, 2)} N/mm`,
    );
  }
  if (warnings.length > 0) {
    lines.push('', '## Warnings', '');
    for (const warning of warnings) lines.push(`- ${warning}`);
  }
  return `${lines.join('\n')}\n`;
}

/** Serialize deterministic LF-only zero-timestamp JSON report for the Bearing Bench. */
export function serializeBearingsBenchJson(
  title: string, mode: BearingWorkbenchMode, life: BearingLifeIso281Result | null, preload: ShaftPreloadThermalResult | null,
): string {
  const { passed, sourceTag, warnings } = resolveWorkbenchMeta(life, preload);
  return `${JSON.stringify({ schemaVersion: '1.0.0', title, mode, passed, sourceTag, warnings, life, preload }, null, 2)}\n`;
}

/** Build unified Wave 35 Bearing ISO 281 & Duplex Preload/Thermal Workbench output across all 3 modes. */
export function buildBearingWorkbench(input: BearingWorkbenchInput): BearingWorkbenchResult {
  if (input.mode !== 'bearing-life-iso281' && input.mode !== 'duplex-preload-thermal' && input.mode !== 'full-bearing-workbench') {
    throw new BearingBenchError('INVALID_BEARING_WORKBENCH_PARAMS', `Unknown bearing workbench mode: ${String(input.mode)}.`);
  }
  const title = input.title !== undefined && input.title.trim().length > 0
    ? input.title.trim() : 'Rolling-Element Bearing ISO 281 & Duplex Preload / Thermal Workbench';

  const lifeInput = input.mode !== 'duplex-preload-thermal' ? (input.life ?? BEARING_WORKBENCH_PRESETS.lifeBaseline) : null;
  const preloadInput = input.mode !== 'bearing-life-iso281' ? (input.preload ?? BEARING_WORKBENCH_PRESETS.preloadBaseline) : null;
  const life = lifeInput !== null ? evaluateBearingLifeIso281(lifeInput) : null;
  const preload = preloadInput !== null ? evaluateShaftPreloadThermal(preloadInput) : null;
  const schematic2D = preloadInput !== null && preload !== null
    ? buildShaftPreloadSchematic2D(preloadInput, preload)
    : buildBearingLifeSchematic2D(lifeInput as BearingLifeIso281Input, life as BearingLifeIso281Result);
  const overlay3D = preloadInput !== null && preload !== null
    ? buildShaftPreloadOverlay3D(preloadInput, preload)
    : buildBearingLifeOverlay3D(lifeInput as BearingLifeIso281Input, life as BearingLifeIso281Result);
  const { passed, sourceTag, warnings } = resolveWorkbenchMeta(life, preload);

  return {
    schemaVersion: '1.0.0', title, mode: input.mode, life, preload, schematic2D, overlay3D, passed, sourceTag, warnings,
    calculationSheetMarkdown: renderBearingsBenchMarkdown(title, input.mode, life, preload),
    reportJson: serializeBearingsBenchJson(title, input.mode, life, preload),
  };
}
