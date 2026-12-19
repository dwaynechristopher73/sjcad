/**
 * ISO 281:2007 Rolling-Element Bearing Fatigue Life (L10h / L_nmh), Walther/ASTM D341
 * Lubrication Viscosity Ratio (kappa), Static Brinelling & Speed/Skidding Envelope (`EQ-ASSY-010`, Wave 35 Option B).
 * Pure IEEE-754 TypeScript (`mm`, `N`, `mm^2/s`, `rpm`, `degC`, `h`, `machining` profile; 0 OCCT/DOM/interchange imports).
 */

export type BearingBenchErrorCode =
  | 'INVALID_BEARING_LIFE_PARAMS' | 'INVALID_LUBRICANT_PARAMS'
  | 'INVALID_PRELOAD_THERMAL_PARAMS' | 'INVALID_BEARING_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 35 ISO 281 bearing life & shaft preload/thermal validation. */
export class BearingBenchError extends RangeError {
  readonly code: BearingBenchErrorCode;
  constructor(code: BearingBenchErrorCode, message: string) {
    super(message);
    this.name = 'BearingBenchError';
    this.code = code;
  }
}

export type BearingSourceTag = 'reference-default' | 'owner-measured';
export type BearingPresetId = '6204-2RS' | '6008' | '7206-B-40deg' | '7008-C-15deg' | '30206' | 'NU206';
export type BearingRollingType = 'radial-ball' | 'radial-roller';
export type BearingLubricantId =
  | 'iso-vg-32' | 'iso-vg-46' | 'iso-vg-68' | 'iso-vg-100' | 'lithium-spindle-grease' | 'lithium-ep2-grease';
export type BearingLubricationMethod = 'grease' | 'oil';
export type BearingContaminationClassId =
  | 'extreme-cleanliness' | 'high-cleanliness' | 'normal-cleanliness'
  | 'slight-contamination' | 'typical-contamination' | 'severe-contamination';

export type BearingAxialCapacityStatus = 'ok' | 'non-locating-axial-fail';
export type BearingLubricationStatus = 'ok' | 'mixed-film-warn' | 'boundary-film-warn' | 'starved-boundary-fail';
export type BearingStaticSafetyStatus = 'ok' | 'low-static-margin-warn' | 'brinelling-fail';
export type BearingSpeedStatus = 'ok' | 'near-speed-limit-warn' | 'overspeed-fail';
export type BearingSkidStatus = 'ok' | 'light-load-warn' | 'skidding-risk-fail';
export type BearingLifeStatus = 'ok' | 'life-marginal-warn' | 'life-below-target-fail';

export interface BearingCatalogSpec {
  readonly id: BearingPresetId; readonly label: string; readonly bearingType: BearingRollingType;
  readonly boreDiaMm: number; readonly outerDiaMm: number; readonly widthMm: number; readonly pitchDiaMm: number;
  readonly dynamicRatingCN: number; readonly staticRatingC0N: number; readonly fatigueLimitCuN: number;
  readonly axialRatioE: number; readonly factorXHigh: number; readonly factorYHigh: number;
  readonly staticX0: number; readonly staticY0: number; readonly contactAngleDeg: number;
  readonly loadCenterOffsetAMm: number; readonly limitingSpeedGreaseRpm: number; readonly limitingSpeedOilRpm: number;
  readonly axialLoadCapable: boolean; readonly axialDeflectionCoeffK: number;
  readonly defaultRadialClearanceCNMm: number; readonly sourceTag: BearingSourceTag;
}

export interface CustomBearingSpecOverride {
  readonly dynamicRatingCN?: number | undefined; readonly staticRatingC0N?: number | undefined;
  readonly fatigueLimitCuN?: number | undefined; readonly limitingSpeedGreaseRpm?: number | undefined;
  readonly limitingSpeedOilRpm?: number | undefined;
}

export interface BearingLubricantSpec {
  readonly id: BearingLubricantId; readonly label: string; readonly viscosity40CMm2PerS: number;
  readonly viscosity100CMm2PerS: number; readonly defaultMethod: BearingLubricationMethod;
  readonly sourceTag: BearingSourceTag;
}

export interface BearingContaminationSpec {
  readonly id: BearingContaminationClassId; readonly label: string;
  readonly factorEc: number; readonly sourceTag: BearingSourceTag;
}

export interface BearingLifeIso281Input {
  readonly bearingId: BearingPresetId; readonly radialLoadN: number; readonly axialLoadN: number;
  readonly speedRpm: number; readonly lubricantId: BearingLubricantId; readonly operatingTempC: number;
  readonly lubricationMethod?: BearingLubricationMethod | undefined;
  readonly contaminationClass?: BearingContaminationClassId | undefined;
  readonly reliabilityPct?: number | undefined; readonly targetLifeHours?: number | undefined;
  readonly measuredViscosityMm2PerS?: number | undefined;
  readonly customContaminationFactorEc?: number | undefined;
  readonly customBearing?: CustomBearingSpecOverride | null | undefined;
}

export interface BearingLifeIso281Result {
  readonly bearingId: BearingPresetId; readonly bearingType: BearingRollingType; readonly pitchDiaMm: number;
  readonly dynamicRatingCN: number; readonly staticRatingC0N: number; readonly fatigueLimitCuN: number;
  readonly lifeExponentP: number; readonly equivalentDynamicLoadPN: number;
  readonly basicRatingLifeL10Mrev: number; readonly basicRatingLifeL10hHours: number;
  readonly reliabilityPct: number; readonly reliabilityFactorA1: number;
  readonly referenceViscosityNu1Mm2PerS: number; readonly operatingViscosityNuMm2PerS: number;
  readonly viscosityRatioKappaRaw: number; readonly viscosityRatioKappaEff: number;
  readonly contaminationFactorEc: number; readonly fatigueStressRatioEcCuOverP: number;
  readonly lifeModificationFactorAIso: number; readonly modifiedRatingLifeLnmMrev: number;
  readonly modifiedRatingLifeLnmhHours: number; readonly targetLifeHours: number;
  readonly staticEquivalentLoadP0N: number; readonly staticSafetyFactorS0: number;
  readonly limitingSpeedRpm: number; readonly speedRatio: number; readonly dmNFactorMmRpm: number;
  readonly minRadialLoadN: number; readonly minLoadRatio: number;
  readonly axialCapacityStatus: BearingAxialCapacityStatus; readonly lubricationStatus: BearingLubricationStatus;
  readonly staticSafetyStatus: BearingStaticSafetyStatus; readonly speedStatus: BearingSpeedStatus;
  readonly skidStatus: BearingSkidStatus; readonly lifeStatus: BearingLifeStatus;
  readonly passed: boolean; readonly sourceTag: BearingSourceTag; readonly warnings: readonly string[];
}

export interface BearingSchematicPolyline2D {
  readonly id: string; readonly points: readonly (readonly [number, number])[]; readonly closed: boolean;
}

export interface BearingSchematicCircle2D {
  readonly id: string; readonly center: readonly [number, number]; readonly radiusMm: number;
}

/** Pure-TS 1:1 mm schematic geometry (zero @sjcad/interchange import inside @sjcad/assembly). */
export interface BearingSchematicGeometry2D {
  readonly title: string; readonly widthMm: number; readonly heightMm: number;
  readonly cutPolylines: readonly BearingSchematicPolyline2D[];
  readonly penPolylines: readonly BearingSchematicPolyline2D[];
  readonly penCircles: readonly BearingSchematicCircle2D[];
  readonly constrPolylines: readonly BearingSchematicPolyline2D[];
}

export const BEARING_CATALOG_PRESETS: Readonly<Record<BearingPresetId, BearingCatalogSpec>> = Object.freeze({
  '6204-2RS': Object.freeze({
    id: '6204-2RS', label: '6204-2RS Deep-Groove Ball (20x47x14 mm)', bearingType: 'radial-ball',
    boreDiaMm: 20, outerDiaMm: 47, widthMm: 14, pitchDiaMm: 33.5,
    dynamicRatingCN: 13500, staticRatingC0N: 6550, fatigueLimitCuN: 280,
    axialRatioE: 0.22, factorXHigh: 0.56, factorYHigh: 1.99, staticX0: 0.60, staticY0: 0.50,
    contactAngleDeg: 0, loadCenterOffsetAMm: 0, limitingSpeedGreaseRpm: 10000, limitingSpeedOilRpm: 13000,
    axialLoadCapable: true, axialDeflectionCoeffK: 0.00062, defaultRadialClearanceCNMm: 0.012,
    sourceTag: 'reference-default',
  }),
  '6008': Object.freeze({
    id: '6008', label: '6008 Deep-Groove Ball (40x68x15 mm)', bearingType: 'radial-ball',
    boreDiaMm: 40, outerDiaMm: 68, widthMm: 15, pitchDiaMm: 54.0,
    dynamicRatingCN: 17800, staticRatingC0N: 11000, fatigueLimitCuN: 490,
    axialRatioE: 0.26, factorXHigh: 0.56, factorYHigh: 1.71, staticX0: 0.60, staticY0: 0.50,
    contactAngleDeg: 0, loadCenterOffsetAMm: 0, limitingSpeedGreaseRpm: 9500, limitingSpeedOilRpm: 12000,
    axialLoadCapable: true, axialDeflectionCoeffK: 0.00050, defaultRadialClearanceCNMm: 0.018,
    sourceTag: 'reference-default',
  }),
  '7206-B-40deg': Object.freeze({
    id: '7206-B-40deg', label: '7206-B-40deg Angular-Contact Ball (30x62x16 mm)', bearingType: 'radial-ball',
    boreDiaMm: 30, outerDiaMm: 62, widthMm: 16, pitchDiaMm: 46.0,
    dynamicRatingCN: 23800, staticRatingC0N: 15600, fatigueLimitCuN: 655,
    axialRatioE: 1.14, factorXHigh: 0.35, factorYHigh: 0.57, staticX0: 0.50, staticY0: 0.26,
    contactAngleDeg: 40, loadCenterOffsetAMm: 27.30, limitingSpeedGreaseRpm: 10000, limitingSpeedOilRpm: 14000,
    axialLoadCapable: true, axialDeflectionCoeffK: 0.00038, defaultRadialClearanceCNMm: 0.015,
    sourceTag: 'reference-default',
  }),
  '7008-C-15deg': Object.freeze({
    id: '7008-C-15deg', label: '7008-C-15deg Spindle Angular-Contact Ball (40x68x15 mm)', bearingType: 'radial-ball',
    boreDiaMm: 40, outerDiaMm: 68, widthMm: 15, pitchDiaMm: 54.0,
    dynamicRatingCN: 20800, staticRatingC0N: 15600, fatigueLimitCuN: 655,
    axialRatioE: 0.44, factorXHigh: 0.44, factorYHigh: 1.28, staticX0: 0.50, staticY0: 0.46,
    contactAngleDeg: 15, loadCenterOffsetAMm: 14.73, limitingSpeedGreaseRpm: 18000, limitingSpeedOilRpm: 26000,
    axialLoadCapable: true, axialDeflectionCoeffK: 0.00044, defaultRadialClearanceCNMm: 0.018,
    sourceTag: 'reference-default',
  }),
  '30206': Object.freeze({
    id: '30206', label: '30206 Tapered Roller (30x62x17.25 mm)', bearingType: 'radial-roller',
    boreDiaMm: 30, outerDiaMm: 62, widthMm: 17.25, pitchDiaMm: 46.0,
    dynamicRatingCN: 42900, staticRatingC0N: 44000, fatigueLimitCuN: 4800,
    axialRatioE: 0.37, factorXHigh: 0.40, factorYHigh: 1.60, staticX0: 0.50, staticY0: 0.90,
    contactAngleDeg: 13.5, loadCenterOffsetAMm: 13.80, limitingSpeedGreaseRpm: 8000, limitingSpeedOilRpm: 11000,
    axialLoadCapable: true, axialDeflectionCoeffK: 0.000055, defaultRadialClearanceCNMm: 0.025,
    sourceTag: 'reference-default',
  }),
  'NU206': Object.freeze({
    id: 'NU206', label: 'NU206 Cylindrical Roller Non-Locating (30x62x16 mm)', bearingType: 'radial-roller',
    boreDiaMm: 30, outerDiaMm: 62, widthMm: 16, pitchDiaMm: 46.0,
    dynamicRatingCN: 44000, staticRatingC0N: 36500, fatigueLimitCuN: 4550,
    axialRatioE: 0.00, factorXHigh: 1.00, factorYHigh: 0.00, staticX0: 1.00, staticY0: 0.00,
    contactAngleDeg: 0, loadCenterOffsetAMm: 0, limitingSpeedGreaseRpm: 9500, limitingSpeedOilRpm: 12000,
    axialLoadCapable: false, axialDeflectionCoeffK: 0.000050, defaultRadialClearanceCNMm: 0.030,
    sourceTag: 'reference-default',
  }),
});

export const BEARING_LUBRICANT_CATALOG: Readonly<Record<BearingLubricantId, BearingLubricantSpec>> = Object.freeze({
  'iso-vg-32': Object.freeze({
    id: 'iso-vg-32', label: 'ISO VG 32 Spindle Oil', viscosity40CMm2PerS: 32.0, viscosity100CMm2PerS: 5.4,
    defaultMethod: 'oil', sourceTag: 'reference-default',
  }),
  'iso-vg-46': Object.freeze({
    id: 'iso-vg-46', label: 'ISO VG 46 Hydraulic / Gear Oil', viscosity40CMm2PerS: 46.0, viscosity100CMm2PerS: 6.8,
    defaultMethod: 'oil', sourceTag: 'reference-default',
  }),
  'iso-vg-68': Object.freeze({
    id: 'iso-vg-68', label: 'ISO VG 68 Industrial Gear Oil', viscosity40CMm2PerS: 68.0, viscosity100CMm2PerS: 8.7,
    defaultMethod: 'oil', sourceTag: 'reference-default',
  }),
  'iso-vg-100': Object.freeze({
    id: 'iso-vg-100', label: 'ISO VG 100 Heavy Gear Oil', viscosity40CMm2PerS: 100.0, viscosity100CMm2PerS: 11.4,
    defaultMethod: 'oil', sourceTag: 'reference-default',
  }),
  'lithium-spindle-grease': Object.freeze({
    id: 'lithium-spindle-grease', label: 'Lithium Spindle Grease (VG 22 Base)', viscosity40CMm2PerS: 22.0,
    viscosity100CMm2PerS: 4.6, defaultMethod: 'grease', sourceTag: 'reference-default',
  }),
  'lithium-ep2-grease': Object.freeze({
    id: 'lithium-ep2-grease', label: 'Lithium EP2 General Grease (VG 110 Base)', viscosity40CMm2PerS: 110.0,
    viscosity100CMm2PerS: 11.5, defaultMethod: 'grease', sourceTag: 'reference-default',
  }),
});

export const BEARING_CONTAMINATION_PRESETS: Readonly<Record<BearingContaminationClassId, BearingContaminationSpec>> = Object.freeze({
  'extreme-cleanliness': Object.freeze({
    id: 'extreme-cleanliness', label: 'Extreme Cleanliness (eC = 1.0)', factorEc: 1.0, sourceTag: 'reference-default',
  }),
  'high-cleanliness': Object.freeze({
    id: 'high-cleanliness', label: 'High Cleanliness (eC = 0.8)', factorEc: 0.8, sourceTag: 'reference-default',
  }),
  'normal-cleanliness': Object.freeze({
    id: 'normal-cleanliness', label: 'Normal Cleanliness (eC = 0.6)', factorEc: 0.6, sourceTag: 'reference-default',
  }),
  'slight-contamination': Object.freeze({
    id: 'slight-contamination', label: 'Slight Contamination (eC = 0.4)', factorEc: 0.4, sourceTag: 'reference-default',
  }),
  'typical-contamination': Object.freeze({
    id: 'typical-contamination', label: 'Typical Contamination (eC = 0.25)', factorEc: 0.25, sourceTag: 'reference-default',
  }),
  'severe-contamination': Object.freeze({
    id: 'severe-contamination', label: 'Severe Contamination (eC = 0.1)', factorEc: 0.1, sourceTag: 'reference-default',
  }),
});

const KELVIN_OFFSET = 273.15;
const LOG10_T40 = Math.log10(40 + KELVIN_OFFSET);
const LOG10_T100 = Math.log10(100 + KELVIN_OFFSET);
const LN_100_OVER_90 = Math.log(100 / 90);
const DEG_TO_RAD = Math.PI / 180;

function assertPositive(value: number, label: string, code: BearingBenchErrorCode): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new BearingBenchError(code, `${label} must be a positive finite number.`);
  }
  return value;
}

function assertNonNegative(value: number, label: string, code: BearingBenchErrorCode): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new BearingBenchError(code, `${label} must be a non-negative finite number.`);
  }
  return value;
}

/** ASTM D341 / Walther log-log oil kinematic viscosity interpolation in mm^2/s (cSt). */
export function computeWaltherViscosityMm2PerS(nu40Mm2PerS: number, nu100Mm2PerS: number, tempC: number): number {
  if (!Number.isFinite(nu40Mm2PerS) || !Number.isFinite(nu100Mm2PerS) || nu40Mm2PerS <= 0.3 || nu100Mm2PerS <= 0.3 || nu40Mm2PerS <= nu100Mm2PerS) {
    throw new BearingBenchError('INVALID_LUBRICANT_PARAMS', 'Lubricant viscosities must be finite with nu40 > nu100 > 0.3 mm^2/s.');
  }
  if (!Number.isFinite(tempC) || tempC < -50 || tempC > 250) {
    throw new BearingBenchError('INVALID_LUBRICANT_PARAMS', 'Operating temperature must be finite within [-50, 250] degC.');
  }
  const w40 = Math.log10(Math.log10(nu40Mm2PerS + 0.7));
  const w100 = Math.log10(Math.log10(nu100Mm2PerS + 0.7));
  const slopeB = (w40 - w100) / (LOG10_T100 - LOG10_T40);
  const interceptA = w40 + slopeB * LOG10_T40;
  return Math.pow(10, Math.pow(10, interceptA - slopeB * Math.log10(tempC + KELVIN_OFFSET))) - 0.7;
}

/** ISO 281:2007 continuous 3-parameter Weibull reliability life factor a1(R) for R in [90, 99.95]%. */
export function computeIso281ReliabilityFactorA1(reliabilityPct: number): number {
  if (!Number.isFinite(reliabilityPct) || reliabilityPct < 90 || reliabilityPct > 99.95) {
    throw new BearingBenchError('INVALID_BEARING_LIFE_PARAMS', 'Reliability percentage must be finite within [90, 99.95]%.');
  }
  return 0.05 + 0.95 * Math.pow(Math.log(100 / reliabilityPct) / LN_100_OVER_90, 2 / 3);
}

/** ISO 281:2007 reference kinematic viscosity nu1(dm, n) in mm^2/s (cSt). */
export function computeIso281ReferenceViscosityNu1(pitchDiaMm: number, speedRpm: number): number {
  assertPositive(pitchDiaMm, 'pitchDiaMm', 'INVALID_BEARING_LIFE_PARAMS');
  assertPositive(speedRpm, 'speedRpm', 'INVALID_BEARING_LIFE_PARAMS');
  return speedRpm < 1000
    ? 45000 * Math.pow(speedRpm, -0.83) * Math.pow(pitchDiaMm, -0.5)
    : 4500 * Math.pow(speedRpm, -0.5) * Math.pow(pitchDiaMm, -0.5);
}

/** ISO 281:2007 s6.2.4 closed-form systems life modification factor a_ISO (clamped to [0.1, 50.0]). */
export function computeIso281LifeFactorAIso(bearingType: BearingRollingType, kappaEff: number, ecCuOverP: number): number {
  assertPositive(kappaEff, 'kappaEff', 'INVALID_BEARING_LIFE_PARAMS');
  assertNonNegative(ecCuOverP, 'ecCuOverP', 'INVALID_BEARING_LIFE_PARAMS');
  const k = Math.min(4.0, Math.max(0.1, kappaEff));
  if (bearingType === 'radial-ball') {
    const [coeffA, expB] = k < 0.4 ? [2.2649, 0.054381] : k < 1.0 ? [1.9987, 0.19087] : [1.9987, 0.071739];
    const u = Math.pow(2.5671 - coeffA * Math.pow(k, -expB), 0.83) * Math.pow(ecCuOverP, 1 / 3);
    return u >= 1.0 ? 50.0 : Math.min(50.0, Math.max(0.1, 0.1 * Math.pow(1 - u, -9.3)));
  }
  const [coeffA, expB] = k < 0.4 ? [1.3993, 0.054381] : k < 1.0 ? [1.2348, 0.19087] : [1.2348, 0.071739];
  const u = (1.5859 - coeffA * Math.pow(k, -expB)) * Math.pow(ecCuOverP, 0.4);
  return u >= 1.0 ? 50.0 : Math.min(50.0, Math.max(0.1, 0.1 * Math.pow(1 - u, -9.185)));
}

/** Evaluate rolling-element bearing ISO 281:2007 fatigue life, lubrication EHD film, static safety & speed/skid envelope. */
export function evaluateBearingLifeIso281(input: BearingLifeIso281Input): BearingLifeIso281Result {
  const spec = BEARING_CATALOG_PRESETS[input.bearingId] as BearingCatalogSpec | undefined;
  if (!spec) throw new BearingBenchError('INVALID_BEARING_LIFE_PARAMS', `Unknown bearing preset: ${String(input.bearingId)}.`);
  const lube = BEARING_LUBRICANT_CATALOG[input.lubricantId] as BearingLubricantSpec | undefined;
  if (!lube) throw new BearingBenchError('INVALID_LUBRICANT_PARAMS', `Unknown lubricant preset: ${String(input.lubricantId)}.`);
  const contamId = input.contaminationClass ?? 'normal-cleanliness';
  const contam = BEARING_CONTAMINATION_PRESETS[contamId] as BearingContaminationSpec | undefined;
  if (!contam) throw new BearingBenchError('INVALID_BEARING_LIFE_PARAMS', `Unknown contamination class: ${String(contamId)}.`);

  const radialLoadN = assertNonNegative(input.radialLoadN, 'radialLoadN', 'INVALID_BEARING_LIFE_PARAMS');
  const axialLoadN = assertNonNegative(input.axialLoadN, 'axialLoadN', 'INVALID_BEARING_LIFE_PARAMS');
  if (radialLoadN === 0 && axialLoadN === 0) {
    throw new BearingBenchError('INVALID_BEARING_LIFE_PARAMS', 'At least one of radialLoadN or axialLoadN must be positive.');
  }
  if (!spec.axialLoadCapable && radialLoadN === 0) {
    throw new BearingBenchError('INVALID_BEARING_LIFE_PARAMS', `Non-locating bearing ${spec.id} requires radialLoadN > 0.`);
  }
  const speedRpm = assertPositive(input.speedRpm, 'speedRpm', 'INVALID_BEARING_LIFE_PARAMS');
  const reliabilityPct = input.reliabilityPct ?? 90;
  const targetLifeHours = assertPositive(input.targetLifeHours ?? 10000, 'targetLifeHours', 'INVALID_BEARING_LIFE_PARAMS');
  const method = input.lubricationMethod ?? lube.defaultMethod;

  const ov = input.customBearing ?? undefined;
  const dynamicRatingCN = ov?.dynamicRatingCN !== undefined
    ? assertPositive(ov.dynamicRatingCN, 'customBearing.dynamicRatingCN', 'INVALID_BEARING_LIFE_PARAMS') : spec.dynamicRatingCN;
  const staticRatingC0N = ov?.staticRatingC0N !== undefined
    ? assertPositive(ov.staticRatingC0N, 'customBearing.staticRatingC0N', 'INVALID_BEARING_LIFE_PARAMS') : spec.staticRatingC0N;
  const fatigueLimitCuN = ov?.fatigueLimitCuN !== undefined
    ? assertPositive(ov.fatigueLimitCuN, 'customBearing.fatigueLimitCuN', 'INVALID_BEARING_LIFE_PARAMS') : spec.fatigueLimitCuN;
  const limGrease = ov?.limitingSpeedGreaseRpm !== undefined
    ? assertPositive(ov.limitingSpeedGreaseRpm, 'customBearing.limitingSpeedGreaseRpm', 'INVALID_BEARING_LIFE_PARAMS') : spec.limitingSpeedGreaseRpm;
  const limOil = ov?.limitingSpeedOilRpm !== undefined
    ? assertPositive(ov.limitingSpeedOilRpm, 'customBearing.limitingSpeedOilRpm', 'INVALID_BEARING_LIFE_PARAMS') : spec.limitingSpeedOilRpm;
  const hasBearingOverride = ov !== undefined && (
    ov.dynamicRatingCN !== undefined || ov.staticRatingC0N !== undefined || ov.fatigueLimitCuN !== undefined ||
    ov.limitingSpeedGreaseRpm !== undefined || ov.limitingSpeedOilRpm !== undefined
  );

  const operatingViscosityNuMm2PerS = input.measuredViscosityMm2PerS !== undefined
    ? assertPositive(input.measuredViscosityMm2PerS, 'measuredViscosityMm2PerS', 'INVALID_LUBRICANT_PARAMS')
    : computeWaltherViscosityMm2PerS(lube.viscosity40CMm2PerS, lube.viscosity100CMm2PerS, input.operatingTempC);
  let contaminationFactorEc = contam.factorEc;
  if (input.customContaminationFactorEc !== undefined) {
    if (!Number.isFinite(input.customContaminationFactorEc) || input.customContaminationFactorEc < 0 || input.customContaminationFactorEc > 1.0) {
      throw new BearingBenchError('INVALID_BEARING_LIFE_PARAMS', 'customContaminationFactorEc must be within [0, 1.0].');
    }
    contaminationFactorEc = input.customContaminationFactorEc;
  }
  const sourceTag: BearingSourceTag =
    input.measuredViscosityMm2PerS !== undefined || input.customContaminationFactorEc !== undefined || hasBearingOverride
      ? 'owner-measured' : 'reference-default';

  const equivalentDynamicLoadPN = radialLoadN === 0
    ? spec.factorYHigh * axialLoadN
    : !spec.axialLoadCapable || axialLoadN / radialLoadN <= spec.axialRatioE
      ? radialLoadN
      : spec.factorXHigh * radialLoadN + spec.factorYHigh * axialLoadN;
  const lifeExponentP = spec.bearingType === 'radial-ball' ? 3 : 10 / 3;
  const basicRatingLifeL10Mrev = Math.pow(dynamicRatingCN / equivalentDynamicLoadPN, lifeExponentP);
  const basicRatingLifeL10hHours = (1e6 / (60 * speedRpm)) * basicRatingLifeL10Mrev;

  const reliabilityFactorA1 = computeIso281ReliabilityFactorA1(reliabilityPct);
  const referenceViscosityNu1Mm2PerS = computeIso281ReferenceViscosityNu1(spec.pitchDiaMm, speedRpm);
  const viscosityRatioKappaRaw = operatingViscosityNuMm2PerS / referenceViscosityNu1Mm2PerS;
  const viscosityRatioKappaEff = Math.min(4.0, Math.max(0.1, viscosityRatioKappaRaw));
  const fatigueStressRatioEcCuOverP = (contaminationFactorEc * fatigueLimitCuN) / equivalentDynamicLoadPN;
  const lifeModificationFactorAIso = computeIso281LifeFactorAIso(spec.bearingType, viscosityRatioKappaEff, fatigueStressRatioEcCuOverP);
  const modifiedRatingLifeLnmMrev = reliabilityFactorA1 * lifeModificationFactorAIso * basicRatingLifeL10Mrev;
  const modifiedRatingLifeLnmhHours = reliabilityFactorA1 * lifeModificationFactorAIso * basicRatingLifeL10hHours;

  const staticEquivalentLoadP0N = Math.max(radialLoadN, spec.staticX0 * radialLoadN + spec.staticY0 * axialLoadN);
  const staticSafetyFactorS0 = staticRatingC0N / staticEquivalentLoadP0N;
  const limitingSpeedRpm = method === 'oil' ? limOil : limGrease;
  const speedRatio = speedRpm / limitingSpeedRpm;
  const dmNFactorMmRpm = spec.pitchDiaMm * speedRpm;
  const minRadialLoadN = (spec.bearingType === 'radial-ball' ? 0.01 : 0.02) * dynamicRatingCN;
  const minLoadRatio = radialLoadN / minRadialLoadN;

  const axialCapacityStatus: BearingAxialCapacityStatus = !spec.axialLoadCapable && axialLoadN > 0 ? 'non-locating-axial-fail' : 'ok';
  const lubricationStatus: BearingLubricationStatus =
    viscosityRatioKappaRaw < 0.1 ? 'starved-boundary-fail'
      : viscosityRatioKappaRaw < 0.4 ? 'boundary-film-warn'
        : viscosityRatioKappaRaw < 1.0 ? 'mixed-film-warn' : 'ok';
  const staticSafetyStatus: BearingStaticSafetyStatus =
    staticSafetyFactorS0 < 1.0 ? 'brinelling-fail' : staticSafetyFactorS0 < 1.5 ? 'low-static-margin-warn' : 'ok';
  const speedStatus: BearingSpeedStatus =
    speedRatio > 1.0 ? 'overspeed-fail' : speedRatio > 0.85 ? 'near-speed-limit-warn' : 'ok';
  const skidStatus: BearingSkidStatus =
    radialLoadN < minRadialLoadN && speedRatio > 0.3 ? 'skidding-risk-fail'
      : radialLoadN < minRadialLoadN ? 'light-load-warn' : 'ok';
  const lifeStatus: BearingLifeStatus =
    modifiedRatingLifeLnmhHours < targetLifeHours ? 'life-below-target-fail'
      : modifiedRatingLifeLnmhHours < 1.25 * targetLifeHours ? 'life-marginal-warn' : 'ok';

  const warnings: string[] = [];
  if (axialCapacityStatus !== 'ok') warnings.push(`Non-locating bearing ${spec.id} cannot react sustained axial thrust (Fa = ${axialLoadN.toFixed(1)} N).`);
  if (lubricationStatus === 'starved-boundary-fail') warnings.push(`Starved boundary lubrication film: kappa = ${viscosityRatioKappaRaw.toFixed(4)} (< 0.10).`);
  else if (lubricationStatus !== 'ok') warnings.push(`Sub-full EHD film (${lubricationStatus}): kappa = ${viscosityRatioKappaRaw.toFixed(4)} (< 1.00).`);
  if (staticSafetyStatus === 'brinelling-fail') warnings.push(`Static brinelling overload: S0 = ${staticSafetyFactorS0.toFixed(4)} (< 1.00).`);
  else if (staticSafetyStatus !== 'ok') warnings.push(`Low static safety margin: S0 = ${staticSafetyFactorS0.toFixed(4)} (< 1.50).`);
  if (speedStatus === 'overspeed-fail') warnings.push(`Bearing overspeed: n/n_lim = ${speedRatio.toFixed(4)} (> 1.00, ${method}).`);
  else if (speedStatus !== 'ok') warnings.push(`Near limiting speed envelope: n/n_lim = ${speedRatio.toFixed(4)} (> 0.85, ${method}).`);
  if (skidStatus === 'skidding-risk-fail') warnings.push(`High-speed rolling-element skidding risk: Fr = ${radialLoadN.toFixed(1)} N < Fr_min = ${minRadialLoadN.toFixed(1)} N.`);
  else if (skidStatus !== 'ok') warnings.push(`Light radial load below minimum recommendation: Fr = ${radialLoadN.toFixed(1)} N < Fr_min = ${minRadialLoadN.toFixed(1)} N.`);
  if (lifeStatus === 'life-below-target-fail') warnings.push(`Modified rating life L_nmh = ${modifiedRatingLifeLnmhHours.toFixed(1)} h is below target ${targetLifeHours.toFixed(1)} h.`);
  else if (lifeStatus !== 'ok') warnings.push(`Modified rating life L_nmh = ${modifiedRatingLifeLnmhHours.toFixed(1)} h has < 25% margin over target.`);

  const passed = axialCapacityStatus === 'ok' && lubricationStatus !== 'starved-boundary-fail' &&
    staticSafetyStatus !== 'brinelling-fail' && speedStatus !== 'overspeed-fail' &&
    skidStatus !== 'skidding-risk-fail' && lifeStatus !== 'life-below-target-fail';

  return {
    bearingId: spec.id, bearingType: spec.bearingType, pitchDiaMm: spec.pitchDiaMm,
    dynamicRatingCN, staticRatingC0N, fatigueLimitCuN, lifeExponentP, equivalentDynamicLoadPN,
    basicRatingLifeL10Mrev, basicRatingLifeL10hHours, reliabilityPct, reliabilityFactorA1,
    referenceViscosityNu1Mm2PerS, operatingViscosityNuMm2PerS, viscosityRatioKappaRaw, viscosityRatioKappaEff,
    contaminationFactorEc, fatigueStressRatioEcCuOverP, lifeModificationFactorAIso,
    modifiedRatingLifeLnmMrev, modifiedRatingLifeLnmhHours, targetLifeHours,
    staticEquivalentLoadP0N, staticSafetyFactorS0, limitingSpeedRpm, speedRatio, dmNFactorMmRpm,
    minRadialLoadN, minLoadRatio, axialCapacityStatus, lubricationStatus, staticSafetyStatus,
    speedStatus, skidStatus, lifeStatus, passed, sourceTag, warnings,
  };
}

const rectPoly = (id: string, x0: number, y0: number, x1: number, y1: number): BearingSchematicPolyline2D => ({
  id, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], closed: true,
});

/** Build exact 1:1 mm cross-section schematic (`B x D` outer envelope) for a single rolling-element bearing. */
export function buildBearingLifeSchematic2D(
  input: BearingLifeIso281Input,
  result: BearingLifeIso281Result,
): BearingSchematicGeometry2D {
  const spec = BEARING_CATALOG_PRESETS[input.bearingId];
  const b = spec.widthMm;
  const rIn = spec.boreDiaMm * 0.5;
  const rOut = spec.outerDiaMm * 0.5;
  const rIr = rIn + 0.30 * (rOut - rIn);
  const rOr = rOut - 0.30 * (rOut - rIn);
  const rPitch = spec.pitchDiaMm * 0.5;

  const cutPolylines: BearingSchematicPolyline2D[] = [rectPoly('brg-outer-envelope', 0, -rOut, b, rOut)];
  const penPolylines: BearingSchematicPolyline2D[] = [
    rectPoly('brg-inner-ring-top', 0, rIn, b, rIr),
    rectPoly('brg-inner-ring-bot', 0, -rIr, b, -rIn),
    rectPoly('brg-outer-ring-top', 0, rOr, b, rOut),
    rectPoly('brg-outer-ring-bot', 0, -rOut, b, -rOr),
  ];
  const penCircles: BearingSchematicCircle2D[] = [];
  if (spec.bearingType === 'radial-ball') {
    const rElem = Math.min((rOr - rIr) * 0.5, b * 0.38);
    penCircles.push(
      { id: 'brg-ball-top', center: [b * 0.5, rPitch], radiusMm: rElem },
      { id: 'brg-ball-bot', center: [b * 0.5, -rPitch], radiusMm: rElem },
    );
  } else {
    penPolylines.push(
      rectPoly('brg-roller-top', b * 0.15, rIr, b * 0.85, rOr),
      rectPoly('brg-roller-bot', b * 0.15, -rOr, b * 0.85, -rIr),
    );
  }
  const constrPolylines: BearingSchematicPolyline2D[] = [
    { id: 'brg-axis', points: [[0, 0], [b, 0]], closed: false },
    { id: 'brg-pitch-top', points: [[0, rPitch], [b, rPitch]], closed: false },
    { id: 'brg-pitch-bot', points: [[0, -rPitch], [b, -rPitch]], closed: false },
  ];
  if (spec.contactAngleDeg > 0) {
    const dy = (rOr - rIr) * 0.5;
    const dx = Math.min(b * 0.45, dy * Math.tan(spec.contactAngleDeg * DEG_TO_RAD));
    constrPolylines.push(
      { id: 'brg-contact-top', points: [[b * 0.5 - dx, rPitch - dy], [b * 0.5 + dx, rPitch + dy]], closed: false },
      { id: 'brg-contact-bot', points: [[b * 0.5 - dx, -rPitch + dy], [b * 0.5 + dx, -rPitch - dy]], closed: false },
    );
  }
  return {
    title: `Bearing ${result.bearingId} ISO 281 Section (${b.toFixed(2)} x ${spec.outerDiaMm.toFixed(2)} mm)`,
    widthMm: b, heightMm: spec.outerDiaMm, cutPolylines, penPolylines, penCircles, constrPolylines,
  };
}

/** Build finite Z-up 3D wireframe overlay (`Float32Array` of [x0,y0,z0,x1,y1,z1,...]) for a single bearing. */
export function buildBearingLifeOverlay3D(input: BearingLifeIso281Input, _result: BearingLifeIso281Result): Float32Array {
  const spec = BEARING_CATALOG_PRESETS[input.bearingId];
  const b = spec.widthMm;
  const rIn = spec.boreDiaMm * 0.5;
  const rOut = spec.outerDiaMm * 0.5;
  const rPitch = spec.pitchDiaMm * 0.5;
  const segs = 24;
  const out: number[] = [];
  const pushCircle = (x: number, r: number): void => {
    for (let i = 0; i < segs; i++) {
      const a0 = (2 * Math.PI * i) / segs;
      const a1 = (2 * Math.PI * (i + 1)) / segs;
      out.push(x, r * Math.cos(a0), r * Math.sin(a0), x, r * Math.cos(a1), r * Math.sin(a1));
    }
  };
  pushCircle(0, rOut); pushCircle(b, rOut); pushCircle(0, rIn); pushCircle(b, rIn); pushCircle(b * 0.5, rPitch);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.5 * i;
    const cy = Math.cos(a);
    const cz = Math.sin(a);
    out.push(0, rOut * cy, rOut * cz, b, rOut * cy, rOut * cz, 0, rIn * cy, rIn * cz, b, rIn * cy, rIn * cz);
  }
  return new Float32Array(out);
}
