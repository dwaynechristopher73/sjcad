/**
 * Headless Stepped-Shank Cantilever Endmill Deflection & Altintas-Budak (1995) ZOA Chatter SLD (`EQ-CAM-015`).
 * Pure IEEE-754 TypeScript (`mm`, `um`, `N`, `MPa`, `kW`, `N*m`, `Hz`; 0 DOM/Three.js/OCCT imports).
 */

import type { CamMaterialPresetId, CamSourceTag } from '../library/tool-library.js';
import {
  HIGHSPEED_MACHINE_DYNAMICS_PRESETS,
  HIGHSPEED_MATERIAL_KIENZLE_PRESETS,
  HighSpeedCamError,
  evaluateTrochoidalSlotKinematics,
  generateTrochoidalSlotPlan,
  type HighSpeedMachineId,
  type TrochoidalSlotInput,
  type TrochoidalSlotPlanOutput,
} from './trochoidal-slot-rctf.js';

export type EndmillSubstrateKind = 'carbide' | 'hss';
export type HighSpeedMillingMode = 'climb' | 'conventional';
export type DeflectionStatus = 'ok' | 'near-limit-warn' | 'tolerance-exceeded-fail';
export type BendingStressStatus = 'ok' | 'low-margin-warn' | 'fracture-risk-fail';
export type SpindlePowerTorqueStatus = 'ok' | 'high-load-warn' | 'spindle-overload-fail';
export type ChatterStabilityStatus =
  | 'unconditionally-stable'
  | 'stable-lobe-pocket'
  | 'marginal-stability-warn'
  | 'chatter-unstable-fail';
export type HighSpeedWorkbenchMode =
  | 'trochoidal-slot-rctf'
  | 'deflection-chatter-sld'
  | 'full-highspeed-workbench';

export const HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER =
  'REFERENCE-DEFAULT FRF (TODO-OWNER TAP TEST): Modal stiffness, natural frequency, and damping are class estimates — not certified for unattended production until calibrated by owner impact tap testing.';

export const ENDMILL_SUBSTRATE_PROPERTIES: Readonly<
  Record<EndmillSubstrateKind, { readonly elasticModulusMpa: number; readonly allowableBendingStressMpa: number }>
> = Object.freeze({
  carbide: Object.freeze({ elasticModulusMpa: 600000, allowableBendingStressMpa: 1500 }),
  hss: Object.freeze({ elasticModulusMpa: 210000, allowableBendingStressMpa: 850 }),
});

export interface CustomSpindleFrfInput {
  readonly naturalFreqHz: number; readonly dampingRatio: number;
  readonly modalStiffnessNPerM: number; readonly calibrationNote?: string | undefined;
}

export interface EndmillDeflectionAndSldInput {
  readonly toolDiameterMm: number; readonly shankDiameterMm: number;
  readonly fluteLengthMm: number; readonly overallStickoutMm: number;
  readonly fluteCount: number; readonly axialDepthMm: number;
  readonly radialStepoverMm: number; readonly chipLoadMmPerTooth: number;
  readonly spindleRpm: number; readonly materialId: CamMaterialPresetId; readonly machineId: HighSpeedMachineId;
  readonly substrate?: EndmillSubstrateKind | undefined; readonly millingMode?: HighSpeedMillingMode | undefined;
  readonly fluteCoreFactorOverride?: number | undefined; readonly maxAllowedDeflectionMm?: number | undefined;
  readonly customFrf?: CustomSpindleFrfInput | null | undefined;
}

export interface SldLobeCurvePoint { readonly spindleRpm: number; readonly criticalDepthMm: number; }
export interface SldLobeSummary { readonly lobeOrderK: number; readonly troughRpm: number; readonly troughDepthMm: number; }

export interface EndmillDeflectionResult {
  readonly substrate: EndmillSubstrateKind; readonly averageChipThicknessMm: number;
  readonly specificCuttingForceMpa: number; readonly engagedFluteCountMean: number;
  readonly meanTangentialForceN: number; readonly peakTangentialForceN: number;
  readonly peakRadialForceN: number; readonly peakLateralForceN: number;
  readonly cuttingPowerKw: number; readonly spindleTorqueNm: number;
  readonly effectiveFluteCoreDiaMm: number; readonly shankInertiaMm4: number; readonly fluteInertiaMm4: number;
  readonly tipDeflectionMm: number; readonly tipDeflectionUm: number;
  readonly wallTopDeflectionMm: number; readonly wallTaperErrorUm: number;
  readonly shankBendingStressMpa: number; readonly fluteShoulderStressMpa: number;
  readonly maxBendingStressMpa: number; readonly bendingSafetyFactor: number;
  readonly deflectionStatus: DeflectionStatus; readonly stressStatus: BendingStressStatus;
  readonly powerTorqueStatus: SpindlePowerTorqueStatus;
}

export interface ChatterSldResult {
  readonly frfCalibrated: boolean; readonly sourceTag: CamSourceTag;
  readonly naturalFreqHz: number; readonly dampingRatio: number; readonly modalStiffnessNPerM: number;
  readonly criticalFreqAtMinDepthHz: number; readonly frfRealAtMinDepthMPerN: number;
  readonly frfImagAtMinDepthMPerN: number; readonly phaseLagAtMinDepthDeg: number;
  readonly unconditionalStableDepthMm: number; readonly criticalDepthAtOperatingRpmMm: number;
  readonly chatterMarginRatio: number; readonly sweetSpotRpm: number; readonly sweetSpotDepthMm: number;
  readonly toothPassingFreqHz: number; readonly dominantHarmonicRatio: number;
  readonly forcedHarmonicWarning: boolean; readonly chatterStatus: ChatterStabilityStatus;
  readonly lobes: readonly SldLobeSummary[]; readonly stabilityEnvelope: readonly SldLobeCurvePoint[];
  readonly nonCertificationDisclaimer: string | null;
}

export interface DeflectionAndSldEvaluationResult {
  readonly machineId: HighSpeedMachineId; readonly materialId: CamMaterialPresetId;
  readonly sourceTag: CamSourceTag; readonly deflection: EndmillDeflectionResult;
  readonly sld: ChatterSldResult; readonly passed: boolean; readonly warnings: readonly string[];
}

export interface HighSpeedWorkbenchInput {
  readonly mode: HighSpeedWorkbenchMode; readonly trochoidal: TrochoidalSlotInput;
  readonly shankDiameterMm?: number | undefined; readonly fluteLengthMm?: number | undefined;
  readonly overallStickoutMm?: number | undefined; readonly substrate?: EndmillSubstrateKind | undefined;
  readonly millingMode?: HighSpeedMillingMode | undefined;
  readonly maxAllowedDeflectionMm?: number | undefined; readonly customFrf?: CustomSpindleFrfInput | null | undefined;
}

export interface HighSpeedWorkbenchResult {
  readonly mode: HighSpeedWorkbenchMode; readonly title: string; readonly sourceTag: CamSourceTag;
  readonly trochoidalPlan: TrochoidalSlotPlanOutput | null;
  readonly dynamics: DeflectionAndSldEvaluationResult | null;
  readonly passed: boolean; readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

const DEFAULT_MAX_DEFLECTION_MM = 0.025;
const RAD_TO_DEG = 180 / Math.PI;
const fmt = (value: number, decimals: number): string => (Math.abs(value) < 1e-12 ? 0 : value).toFixed(decimals);

function assertPositiveDefl(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new HighSpeedCamError('INVALID_DEFLECTION_PARAMS', `${label} must be positive finite.`);
  }
}

function validateDeflectionInput(input: EndmillDeflectionAndSldInput): void {
  assertPositiveDefl('toolDiameterMm', input.toolDiameterMm);
  assertPositiveDefl('shankDiameterMm', input.shankDiameterMm);
  assertPositiveDefl('fluteLengthMm', input.fluteLengthMm);
  assertPositiveDefl('overallStickoutMm', input.overallStickoutMm);
  if (!Number.isInteger(input.fluteCount) || input.fluteCount < 1) {
    throw new HighSpeedCamError('INVALID_DEFLECTION_PARAMS', 'fluteCount must be an integer >= 1.');
  }
  assertPositiveDefl('axialDepthMm', input.axialDepthMm);
  assertPositiveDefl('radialStepoverMm', input.radialStepoverMm);
  assertPositiveDefl('chipLoadMmPerTooth', input.chipLoadMmPerTooth);
  assertPositiveDefl('spindleRpm', input.spindleRpm);
  if (input.overallStickoutMm < input.fluteLengthMm) {
    throw new HighSpeedCamError('INVALID_DEFLECTION_PARAMS', 'overallStickoutMm must be >= fluteLengthMm.');
  }
  if (input.axialDepthMm > input.fluteLengthMm) {
    throw new HighSpeedCamError('INVALID_DEFLECTION_PARAMS', 'axialDepthMm cannot exceed fluteLengthMm.');
  }
  if (input.radialStepoverMm > input.toolDiameterMm) {
    throw new HighSpeedCamError('INVALID_DEFLECTION_PARAMS', 'radialStepoverMm cannot exceed toolDiameterMm.');
  }
  if (
    input.fluteCoreFactorOverride !== undefined &&
    (!Number.isFinite(input.fluteCoreFactorOverride) || input.fluteCoreFactorOverride <= 0 || input.fluteCoreFactorOverride > 1)
  ) {
    throw new HighSpeedCamError('INVALID_DEFLECTION_PARAMS', 'fluteCoreFactorOverride must lie in (0, 1].');
  }
  if (input.maxAllowedDeflectionMm !== undefined) assertPositiveDefl('maxAllowedDeflectionMm', input.maxAllowedDeflectionMm);
  if (HIGHSPEED_MACHINE_DYNAMICS_PRESETS[input.machineId] === undefined || HIGHSPEED_MATERIAL_KIENZLE_PRESETS[input.materialId] === undefined) {
    throw new HighSpeedCamError('INVALID_DEFLECTION_PARAMS', 'Unknown machineId or materialId.');
  }
  if (input.substrate !== undefined && ENDMILL_SUBSTRATE_PROPERTIES[input.substrate] === undefined) {
    throw new HighSpeedCamError('INVALID_DEFLECTION_PARAMS', 'Unknown endmill substrate.');
  }
}

/** Flute-core effective diameter stiffness factor kappa_core(z) (`Kops & Vo 1990`). */
export function getFluteCoreStiffnessFactor(fluteCount: number): number {
  if (!Number.isInteger(fluteCount) || fluteCount < 1) {
    throw new HighSpeedCamError('INVALID_DEFLECTION_PARAMS', 'fluteCount must be an integer >= 1.');
  }
  if (fluteCount <= 2) return 0.78;
  if (fluteCount === 3) return 0.8;
  if (fluteCount === 4) return 0.82;
  return 0.85;
}

function momentAreaIntegral(a: number, lv: number, x1: number, x2: number): number {
  const anti = (x: number): number => a * lv * x - 0.5 * (a + lv) * x * x + (x * x * x) / 3;
  return anti(x2) - anti(x1);
}

/** Evaluate Kienzle forces, spindle power/torque & stepped-shank Euler-Bernoulli endmill deflection (`EQ-CAM-015`). */
export function evaluateCantileverEndmillDeflection(input: EndmillDeflectionAndSldInput): EndmillDeflectionResult {
  validateDeflectionInput(input);
  const mat = HIGHSPEED_MATERIAL_KIENZLE_PRESETS[input.materialId];
  const mach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[input.machineId];
  const substrate: EndmillSubstrateKind = input.substrate ?? 'carbide';
  const sub = ENDMILL_SUBSTRATE_PROPERTIES[substrate];
  const maxAllowed = input.maxAllowedDeflectionMm ?? DEFAULT_MAX_DEFLECTION_MM;

  const ratio = input.radialStepoverMm / input.toolDiameterMm;
  const thetaRad = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * ratio)));
  const averageChipThicknessMm = input.chipLoadMmPerTooth * ((2 * input.radialStepoverMm) / (input.toolDiameterMm * thetaRad));
  const hMax = ratio < 0.5 ? input.chipLoadMmPerTooth * Math.sin(thetaRad) : input.chipLoadMmPerTooth;
  const specificCuttingForceMpa = mat.kc11Mpa * Math.pow(averageChipThicknessMm, -mat.mcExponent);
  const engagedFluteCountMean = (input.fluteCount * thetaRad) / (2 * Math.PI);
  const meanTangentialForceN = specificCuttingForceMpa * input.axialDepthMm * averageChipThicknessMm * engagedFluteCountMean;
  const qInstCm3PerMin = (input.axialDepthMm * input.radialStepoverMm * input.spindleRpm * input.fluteCount * input.chipLoadMmPerTooth) / 1000;
  const cuttingPowerKw = (specificCuttingForceMpa * qInstCm3PerMin) / 60000;
  const spindleTorqueNm = (meanTangentialForceN * (input.toolDiameterMm / 2)) / 1000;
  const peakTangentialForceN = specificCuttingForceMpa * input.axialDepthMm * hMax * Math.max(1, engagedFluteCountMean);
  const peakRadialForceN = mat.radialForceRatioKr * peakTangentialForceN;
  const peakLateralForceN = Math.hypot(peakTangentialForceN, peakRadialForceN);

  const effectiveFluteCoreDiaMm = (input.fluteCoreFactorOverride ?? getFluteCoreStiffnessFactor(input.fluteCount)) * input.toolDiameterMm;
  const shankLengthMm = input.overallStickoutMm - input.fluteLengthMm;
  const shankInertiaMm4 = (Math.PI * Math.pow(input.shankDiameterMm, 4)) / 64;
  const fluteInertiaMm4 = (Math.PI * Math.pow(effectiveFluteCoreDiaMm, 4)) / 64;
  const loadArmMm = input.overallStickoutMm - input.axialDepthMm / 2;
  const xTopMm = input.overallStickoutMm - input.axialDepthMm;

  const tipDeflectionMm =
    (peakLateralForceN / sub.elasticModulusMpa) *
    (momentAreaIntegral(loadArmMm, input.overallStickoutMm, 0, shankLengthMm) / shankInertiaMm4 +
      momentAreaIntegral(loadArmMm, input.overallStickoutMm, shankLengthMm, loadArmMm) / fluteInertiaMm4);
  const wallTopDeflectionMm =
    (peakLateralForceN / sub.elasticModulusMpa) *
    (momentAreaIntegral(loadArmMm, xTopMm, 0, shankLengthMm) / shankInertiaMm4 +
      momentAreaIntegral(loadArmMm, xTopMm, shankLengthMm, xTopMm) / fluteInertiaMm4);
  const shankBendingStressMpa = (32 * peakLateralForceN * loadArmMm) / (Math.PI * Math.pow(input.shankDiameterMm, 3));
  const fluteShoulderStressMpa = (32 * peakLateralForceN * (loadArmMm - shankLengthMm)) / (Math.PI * Math.pow(effectiveFluteCoreDiaMm, 3));
  const maxBendingStressMpa = Math.max(shankBendingStressMpa, fluteShoulderStressMpa);
  const bendingSafetyFactor = sub.allowableBendingStressMpa / maxBendingStressMpa;

  const deflectionStatus: DeflectionStatus =
    tipDeflectionMm > maxAllowed ? 'tolerance-exceeded-fail' : tipDeflectionMm > 0.75 * maxAllowed ? 'near-limit-warn' : 'ok';
  const stressStatus: BendingStressStatus =
    bendingSafetyFactor < 1.5 ? 'fracture-risk-fail' : bendingSafetyFactor < 2.5 ? 'low-margin-warn' : 'ok';
  const powerTorqueStatus: SpindlePowerTorqueStatus =
    cuttingPowerKw > mach.spindlePowerKw || spindleTorqueNm > mach.maxTorqueNm
      ? 'spindle-overload-fail'
      : cuttingPowerKw > 0.8 * mach.spindlePowerKw || spindleTorqueNm > 0.8 * mach.maxTorqueNm
        ? 'high-load-warn'
        : 'ok';

  return {
    substrate, averageChipThicknessMm, specificCuttingForceMpa, engagedFluteCountMean,
    meanTangentialForceN, peakTangentialForceN, peakRadialForceN, peakLateralForceN,
    cuttingPowerKw, spindleTorqueNm, effectiveFluteCoreDiaMm, shankInertiaMm4, fluteInertiaMm4,
    tipDeflectionMm, tipDeflectionUm: tipDeflectionMm * 1000, wallTopDeflectionMm,
    wallTaperErrorUm: (tipDeflectionMm - wallTopDeflectionMm) * 1000,
    shankBendingStressMpa, fluteShoulderStressMpa, maxBendingStressMpa, bendingSafetyFactor,
    deflectionStatus, stressStatus, powerTorqueStatus,
  };
}

function evalDirectionalMatrix(phiSt: number, phiEx: number, kr: number): readonly [number, number, number, number] {
  const f = (phi: number): readonly [number, number, number, number] => [
    0.5 * (Math.cos(2 * phi) - 2 * kr * phi + kr * Math.sin(2 * phi)),
    0.5 * (-Math.sin(2 * phi) - 2 * phi + kr * Math.cos(2 * phi)),
    0.5 * (-Math.sin(2 * phi) + 2 * phi + kr * Math.cos(2 * phi)),
    0.5 * (-Math.cos(2 * phi) - 2 * kr * phi - kr * Math.sin(2 * phi)),
  ];
  const ex = f(phiEx), st = f(phiSt);
  return [ex[0] - st[0], ex[1] - st[1], ex[2] - st[2], ex[3] - st[3]];
}

interface SldSample { readonly fcHz: number; readonly reG: number; readonly imG: number; readonly blimMm: number; readonly epsRad: number; }

/** Evaluate Altintas-Budak (1995) ZOA analytical regenerative chatter Stability Lobe Diagram (`EQ-CAM-015`). */
export function evaluateAltintasBudakSld(
  input: EndmillDeflectionAndSldInput,
  specificCuttingForceMpa?: number,
): ChatterSldResult {
  validateDeflectionInput(input);
  const mat = HIGHSPEED_MATERIAL_KIENZLE_PRESETS[input.materialId];
  const mach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[input.machineId];
  const mode: HighSpeedMillingMode = input.millingMode ?? 'climb';
  const custom = input.customFrf ?? null;
  if (
    custom !== null &&
    (!Number.isFinite(custom.naturalFreqHz) || custom.naturalFreqHz <= 0 ||
      !Number.isFinite(custom.dampingRatio) || custom.dampingRatio <= 0 || custom.dampingRatio >= 0.5 ||
      !Number.isFinite(custom.modalStiffnessNPerM) || custom.modalStiffnessNPerM <= 0)
  ) {
    throw new HighSpeedCamError('INVALID_SLD_FRF_PARAMS', 'customFrf requires f_n > 0, zeta in (0, 0.5), k_m > 0.');
  }
  if (specificCuttingForceMpa !== undefined && (!Number.isFinite(specificCuttingForceMpa) || specificCuttingForceMpa <= 0)) {
    throw new HighSpeedCamError('INVALID_SLD_FRF_PARAMS', 'specificCuttingForceMpa must be positive finite.');
  }

  const naturalFreqHz = custom !== null ? custom.naturalFreqHz : mach.naturalFreqHz;
  const dampingRatio = custom !== null ? custom.dampingRatio : mach.dampingRatio;
  const modalStiffnessNPerM = custom !== null ? custom.modalStiffnessNPerM : mach.modalStiffnessNPerM;
  const ratio = input.radialStepoverMm / input.toolDiameterMm;
  const thetaRad = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * ratio)));
  const hm = input.chipLoadMmPerTooth * ((2 * input.radialStepoverMm) / (input.toolDiameterMm * thetaRad));
  const ktNPerM2 = (specificCuttingForceMpa ?? mat.kc11Mpa * Math.pow(hm, -mat.mcExponent)) * 1e6;

  const [axx, axy, ayx, ayy] = evalDirectionalMatrix(
    mode === 'climb' ? Math.PI - thetaRad : 0, mode === 'climb' ? Math.PI : thetaRad, mat.radialForceRatioKr,
  );
  const a0 = axx * ayy - axy * ayx, a1 = axx + ayy, disc = a1 * a1 - 4 * a0;
  const sqrtRe = disc >= 0 ? Math.sqrt(disc) : 0, sqrtIm = disc < 0 ? Math.sqrt(-disc) : 0;
  const uRoots: readonly (readonly [number, number])[] = [
    [(-a1 + sqrtRe) / (2 * a0), sqrtIm / (2 * a0)],
    [(-a1 - sqrtRe) / (2 * a0), -sqrtIm / (2 * a0)],
  ];

  const samples: SldSample[] = [];
  for (let j = 0; j < 300; j++) {
    const r = 1.001 + 0.0015 * j, fcHz = r * naturalFreqHz;
    const denom = modalStiffnessNPerM * ((1 - r * r) ** 2 + (2 * dampingRatio * r) ** 2);
    const reG = (1 - r * r) / denom, imG = -(2 * dampingRatio * r) / denom, gMag2 = reG * reG + imG * imG;
    let best: SldSample | null = null;
    for (const [ur, ui] of uRoots) {
      const lamR = (ur * reG + ui * imG) / gMag2, lamI = (ui * reG - ur * imG) / gMag2;
      if (lamR >= 0) continue;
      const kappa = lamI / lamR;
      const blimMm = (-(2 * Math.PI * lamR) / (input.fluteCount * ktNPerM2)) * (1 + kappa * kappa) * 1000;
      const epsRad = Math.PI - 2 * Math.atan(kappa);
      if (blimMm > 0 && (best === null || blimMm < best.blimMm)) best = { fcHz, reG, imG, blimMm, epsRad };
    }
    if (best !== null) samples.push(best);
  }

  let minSample = samples[0]!;
  for (const s of samples) if (s.blimMm < minSample.blimMm) minSample = s;
  const kMax = Math.min(40, Math.ceil((60 * naturalFreqHz * 1.45) / (input.fluteCount * mach.minSpindleRpm)) + 2);
  const envRpms: number[] = [];
  for (let rpm = mach.minSpindleRpm; rpm <= mach.maxSpindleRpm; rpm += 50) envRpms.push(rpm);
  if (envRpms[envRpms.length - 1]! < mach.maxSpindleRpm) envRpms.push(mach.maxSpindleRpm);
  const envB = new Array<number>(envRpms.length).fill(Infinity);
  const lastIdx = envRpms.length - 1;
  let opB = Infinity;

  for (let k = 0; k <= kMax; k++) {
    let prevN = 0, prevB = 0, hasPrev = false;
    for (const s of samples) {
      const nk = (60 * s.fcHz) / (input.fluteCount * (k + s.epsRad / (2 * Math.PI)));
      if (hasPrev) {
        const lo = Math.min(prevN, nk), hi = Math.max(prevN, nk), span = nk - prevN;
        if (lo <= input.spindleRpm && input.spindleRpm <= hi) {
          const t = span === 0 ? 0 : (input.spindleRpm - prevN) / span;
          opB = Math.min(opB, prevB + t * (s.blimMm - prevB));
        }
        const iStart = Math.max(0, Math.floor((lo - mach.minSpindleRpm) / 50));
        const iEnd = Math.min(lastIdx, Math.ceil((hi - mach.minSpindleRpm) / 50));
        for (let idx = iStart; idx <= iEnd; idx++) {
          const rpm = envRpms[idx]!;
          if (lo <= rpm && rpm <= hi) {
            const t = span === 0 ? 0 : (rpm - prevN) / span;
            envB[idx] = Math.min(envB[idx]!, prevB + t * (s.blimMm - prevB));
          }
        }
      }
      prevN = nk; prevB = s.blimMm; hasPrev = true;
    }
  }

  const lobes: SldLobeSummary[] = [];
  for (let k = 0; k <= kMax; k++) {
    lobes.push({
      lobeOrderK: k,
      troughRpm: (60 * minSample.fcHz) / (input.fluteCount * (k + minSample.epsRad / (2 * Math.PI))),
      troughDepthMm: minSample.blimMm,
    });
  }

  const stabilityEnvelope: SldLobeCurvePoint[] = [];
  let sweetSpotRpm = mach.minSpindleRpm, sweetSpotDepthMm = -1;
  for (let idx = 0; idx < envRpms.length; idx++) {
    const spindleRpm = envRpms[idx]!;
    const criticalDepthMm = Number.isFinite(envB[idx]!) ? envB[idx]! : minSample.blimMm;
    stabilityEnvelope.push({ spindleRpm, criticalDepthMm });
    if (criticalDepthMm > sweetSpotDepthMm) { sweetSpotDepthMm = criticalDepthMm; sweetSpotRpm = spindleRpm; }
  }

  const unconditionalStableDepthMm = minSample.blimMm;
  const criticalDepthAtOperatingRpmMm = Number.isFinite(opB) ? opB : minSample.blimMm;
  const chatterMarginRatio = criticalDepthAtOperatingRpmMm / input.axialDepthMm;
  const toothPassingFreqHz = (input.spindleRpm * input.fluteCount) / 60;
  const dominantHarmonicRatio = naturalFreqHz / toothPassingFreqHz;
  const forcedHarmonicWarning = [1, 2, 3, 4].some((m) => Math.abs(naturalFreqHz - m * toothPassingFreqHz) / naturalFreqHz <= 0.05);
  const chatterStatus: ChatterStabilityStatus =
    input.axialDepthMm <= unconditionalStableDepthMm
      ? 'unconditionally-stable'
      : criticalDepthAtOperatingRpmMm < input.axialDepthMm
        ? 'chatter-unstable-fail'
        : chatterMarginRatio < 1.25
          ? 'marginal-stability-warn'
          : 'stable-lobe-pocket';
  const frfCalibrated = custom !== null;
  return {
    frfCalibrated, sourceTag: frfCalibrated ? 'owner-calibrated' : mach.sourceTag,
    naturalFreqHz, dampingRatio, modalStiffnessNPerM, criticalFreqAtMinDepthHz: minSample.fcHz,
    frfRealAtMinDepthMPerN: minSample.reG, frfImagAtMinDepthMPerN: minSample.imG,
    phaseLagAtMinDepthDeg: Math.atan2(minSample.imG, minSample.reG) * RAD_TO_DEG,
    unconditionalStableDepthMm, criticalDepthAtOperatingRpmMm, chatterMarginRatio,
    sweetSpotRpm, sweetSpotDepthMm, toothPassingFreqHz, dominantHarmonicRatio, forcedHarmonicWarning,
    chatterStatus, lobes, stabilityEnvelope,
    nonCertificationDisclaimer: frfCalibrated ? null : HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER,
  };
}

/** Combined `EQ-CAM-015` stepped-shank endmill deflection & Altintas-Budak chatter SLD evaluation. */
export function evaluateDeflectionAndChatterSld(input: EndmillDeflectionAndSldInput): DeflectionAndSldEvaluationResult {
  const deflection = evaluateCantileverEndmillDeflection(input);
  const sld = evaluateAltintasBudakSld(input, deflection.specificCuttingForceMpa);
  const warnings: string[] = [];
  if (deflection.deflectionStatus === 'tolerance-exceeded-fail') warnings.push(`Tip deflection (${fmt(deflection.tipDeflectionUm, 2)} um) exceeds tolerance.`);
  else if (deflection.deflectionStatus === 'near-limit-warn') warnings.push(`Tip deflection (${fmt(deflection.tipDeflectionUm, 2)} um) > 75% tolerance.`);
  if (deflection.stressStatus === 'fracture-risk-fail') warnings.push(`Bending SF (${fmt(deflection.bendingSafetyFactor, 2)}) < 1.5: fracture risk.`);
  else if (deflection.stressStatus === 'low-margin-warn') warnings.push(`Bending SF (${fmt(deflection.bendingSafetyFactor, 2)}) < 2.5: low margin.`);
  if (deflection.powerTorqueStatus === 'spindle-overload-fail') warnings.push(`Spindle overload (${fmt(deflection.cuttingPowerKw, 3)} kW / ${fmt(deflection.spindleTorqueNm, 3)} N*m).`);
  else if (deflection.powerTorqueStatus === 'high-load-warn') warnings.push('Spindle load exceeds 80% power or torque rating.');
  if (sld.chatterStatus === 'chatter-unstable-fail') {
    warnings.push(`Chatter unstable (b_lim=${fmt(sld.criticalDepthAtOperatingRpmMm, 3)} mm < a_p); try sweet spot ${String(sld.sweetSpotRpm)} RPM.`);
  } else if (sld.chatterStatus === 'marginal-stability-warn') {
    warnings.push(`Marginal chatter stability (${fmt(sld.chatterMarginRatio, 2)}x < 1.25x).`);
  }
  if (sld.forcedHarmonicWarning) {
    warnings.push(`Forced harmonic resonance near f_t=${fmt(sld.toothPassingFreqHz, 2)} Hz (f_n/f_t=${fmt(sld.dominantHarmonicRatio, 3)}).`);
  }
  if (sld.nonCertificationDisclaimer !== null) warnings.push(sld.nonCertificationDisclaimer);
  const passed =
    deflection.deflectionStatus !== 'tolerance-exceeded-fail' &&
    deflection.stressStatus !== 'fracture-risk-fail' &&
    deflection.powerTorqueStatus !== 'spindle-overload-fail' &&
    sld.chatterStatus !== 'chatter-unstable-fail';
  return { machineId: input.machineId, materialId: input.materialId, sourceTag: sld.sourceTag, deflection, sld, passed, warnings };
}

/** Deterministic LF-only Markdown report for the unified Wave 30 High-Speed CAM Workbench (`K-08 3x`). */
export function renderHighSpeedWorkbenchMarkdown(result: HighSpeedWorkbenchResult): string {
  const lines = [
    `# ${result.title}`, '',
    `- **Mode:** \`${result.mode}\` | **Source:** \`${result.sourceTag}\` | **Verdict:** ${result.passed ? 'PASS' : 'FAIL'}`,
  ];
  if (result.trochoidalPlan !== null) {
    const a = result.trochoidalPlan.analysis;
    lines.push(
      '', '## Trochoidal Slot & RCTF (EQ-CAM-014)',
      `- Engagement: ${fmt(a.engagementAngleDeg, 4)} deg | RCTF exact/applied: ${fmt(a.rctfExact, 4)} / ${fmt(a.rctfApplied, 4)}`,
      `- Feed linear/loop: ${fmt(a.programmedLinearFeedMmPerMin, 3)} / ${fmt(a.trochoidalLoopCenterFeedMmPerMin, 3)} mm/min | MRR: ${fmt(a.mrrInstantaneousCm3PerMin, 3)} / ${fmt(a.mrrAverageCycleCm3PerMin, 3)} cm^3/min`,
      `- Status: chip=\`${a.chipThinningStatus}\`, corner=\`${a.corner.status}\`, slot=\`${a.slotStatus}\` | File: \`${result.trochoidalPlan.filename}\` (forbiddenTokens=${String(result.trochoidalPlan.forbiddenCncTokenCount)})`,
    );
  }
  if (result.dynamics !== null) {
    const { deflection: d, sld } = result.dynamics;
    lines.push(
      '', '## Endmill Deflection & Chatter SLD (EQ-CAM-015)',
      `- Substrate: \`${d.substrate}\` | k_c: ${fmt(d.specificCuttingForceMpa, 3)} MPa | F_lat: ${fmt(d.peakLateralForceN, 3)} N | P/T: ${fmt(d.cuttingPowerKw, 4)} kW / ${fmt(d.spindleTorqueNm, 4)} N*m`,
      `- Tip / Taper: ${fmt(d.tipDeflectionUm, 3)} / ${fmt(d.wallTaperErrorUm, 3)} um | Stress: ${fmt(d.maxBendingStressMpa, 3)} MPa (SF=${fmt(d.bendingSafetyFactor, 3)})`,
      `- SLD: b_lim_min=${fmt(sld.unconditionalStableDepthMm, 4)} mm | b_lim(N)=${fmt(sld.criticalDepthAtOperatingRpmMm, 4)} mm (${fmt(sld.chatterMarginRatio, 3)}x) | Sweet Spot: ${String(sld.sweetSpotRpm)} RPM (${fmt(sld.sweetSpotDepthMm, 3)} mm)`,
      `- Status: defl=\`${d.deflectionStatus}\`, stress=\`${d.stressStatus}\`, power=\`${d.powerTorqueStatus}\`, chatter=\`${sld.chatterStatus}\`, frfCalibrated=${String(sld.frfCalibrated)}`,
    );
  }
  if (result.warnings.length > 0) lines.push('', '## Warnings', ...result.warnings.map((w) => `- ${w}`));
  return lines.join('\n');
}

/** Deterministic LF-only JSON report serializer for the unified High-Speed CAM Workbench (`K-08 3x`). */
export function serializeHighSpeedWorkbenchJson(result: HighSpeedWorkbenchResult): string {
  const { calculationSheetMarkdown: _md, reportJson: _json, ...payload } = result;
  return JSON.stringify(payload, null, 2);
}

/** Unified Wave 30 Option C High-Speed CAM Workbench dispatcher coupling RCTF `actualChipLoadMm` into SLD. */
export function buildHighSpeedCamWorkbench(input: HighSpeedWorkbenchInput): HighSpeedWorkbenchResult {
  const validModes: readonly HighSpeedWorkbenchMode[] = ['trochoidal-slot-rctf', 'deflection-chatter-sld', 'full-highspeed-workbench'];
  if (!validModes.includes(input.mode)) {
    throw new HighSpeedCamError('INVALID_HIGHSPEED_WORKBENCH_PARAMS', `Unsupported workbench mode: ${String(input.mode)}.`);
  }
  const d = input.trochoidal.toolDiameterMm;
  const overallStickoutMm = input.overallStickoutMm ?? 3.2 * d;
  const fluteLengthMm = input.fluteLengthMm ?? Math.min(2.2 * d, overallStickoutMm);
  const shankDiameterMm = input.shankDiameterMm ?? d;
  const trochoidalPlan =
    input.mode === 'trochoidal-slot-rctf' || input.mode === 'full-highspeed-workbench'
      ? generateTrochoidalSlotPlan(input.trochoidal)
      : null;
  const dynamics =
    input.mode === 'deflection-chatter-sld' || input.mode === 'full-highspeed-workbench'
      ? evaluateDeflectionAndChatterSld({
          toolDiameterMm: d, shankDiameterMm, fluteLengthMm, overallStickoutMm,
          fluteCount: input.trochoidal.fluteCount, axialDepthMm: input.trochoidal.axialDepthMm,
          radialStepoverMm: input.trochoidal.radialStepoverMm,
          chipLoadMmPerTooth: trochoidalPlan !== null ? trochoidalPlan.analysis.actualChipLoadMm : evaluateTrochoidalSlotKinematics(input.trochoidal).actualChipLoadMm,
          spindleRpm: input.trochoidal.spindleRpm, materialId: input.trochoidal.materialId, machineId: input.trochoidal.machineId,
          substrate: input.substrate, millingMode: input.millingMode,
          maxAllowedDeflectionMm: input.maxAllowedDeflectionMm, customFrf: input.customFrf,
        })
      : null;
  const passed = (trochoidalPlan === null || trochoidalPlan.analysis.passed) && (dynamics === null || dynamics.passed);
  const sourceTag: CamSourceTag = dynamics !== null ? dynamics.sourceTag : trochoidalPlan!.analysis.sourceTag;
  const warnings = Array.from(new Set([...(trochoidalPlan?.analysis.warnings ?? []), ...(dynamics?.warnings ?? [])]));
  const draft: HighSpeedWorkbenchResult = {
    mode: input.mode,
    title: `High-Speed CAM Workbench (${input.trochoidal.machineId} / ${input.trochoidal.materialId})`,
    sourceTag, trochoidalPlan, dynamics, passed, warnings, calculationSheetMarkdown: '', reportJson: '',
  };
  return {
    ...draft,
    calculationSheetMarkdown: renderHighSpeedWorkbenchMarkdown(draft),
    reportJson: serializeHighSpeedWorkbenchJson(draft),
  };
}
