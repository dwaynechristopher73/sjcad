/**
 * Headless High-Speed Trochoidal / Adaptive Slot Milling, RCTF & Internal Corner Engagement Guard (`EQ-CAM-014`).
 * Pure IEEE-754 TypeScript (`mm` Z-up, 0 DOM/Three.js/OCCT imports, `OR-04` Bridgeport DRO zero-G-code guard).
 */

import type { BoundingBox, Vec3 } from '@sjcad/kernel';
import { findForbiddenCncCodeTokens } from '@sjcad/interchange';
import type { CamMaterialPresetId, CamSourceTag } from '../library/tool-library.js';
import { OR08_DEFAULT_OWNER_NOTE } from '../posts/dialects.js';

export type HighSpeedErrorCode =
  | 'INVALID_TROCHOIDAL_PARAMS'
  | 'INVALID_DEFLECTION_PARAMS'
  | 'INVALID_SLD_FRF_PARAMS'
  | 'INVALID_HIGHSPEED_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 30 high-speed milling, deflection & chatter SLD validation. */
export class HighSpeedCamError extends RangeError {
  readonly code: HighSpeedErrorCode;
  constructor(code: HighSpeedErrorCode, message: string) {
    super(message);
    this.name = 'HighSpeedCamError';
    this.code = code;
  }
}

export type HighSpeedMachineId = 'haas-mini-mill' | 'tormach-1100mx' | 'bridgeport-series-1';
export type ChipThinningStatus = 'ok' | 'rctf-or-feed-clamped-warn' | 'rubbing-work-hardening-fail';
export type CornerEngagementStatus = 'straight-slot' | 'ok' | 'corner-peel-required-warn' | 'corner-choke-fail';
export type TrochoidalSlotStatus = 'ok' | 'narrow-slot-warn' | 'narrow-slot-choke-fail';

export interface HighSpeedMachineDynamicsPreset {
  readonly id: HighSpeedMachineId; readonly label: string;
  readonly xTravelMm: number; readonly yTravelMm: number; readonly zTravelMm: number;
  readonly minSpindleRpm: number; readonly maxSpindleRpm: number;
  readonly spindlePowerKw: number; readonly maxTorqueNm: number; readonly maxFeedMmPerMin: number;
  readonly naturalFreqHz: number; readonly dampingRatio: number; readonly modalStiffnessNPerM: number;
  readonly isManualDroOnly: boolean; readonly sourceTag: CamSourceTag; readonly ownerTodoNote: string;
}

export interface HighSpeedMaterialKienzlePreset {
  readonly id: CamMaterialPresetId; readonly label: string;
  readonly kc11Mpa: number; readonly mcExponent: number; readonly radialForceRatioKr: number;
  readonly minChipThicknessMm: number; readonly maxEngagementAngleDeg: number; readonly sourceTag: CamSourceTag;
}

export const DEFAULT_MAX_RCTF_FACTOR = 3.5;
export const DEFAULT_CHIP_CLEAR_LIFT_MM = 0.25;

/** Zero-fabrication shop machine dynamics presets (`OWNER-INPUTS.md` §2, `TODO-OWNER` tap test). */
export const HIGHSPEED_MACHINE_DYNAMICS_PRESETS: Readonly<
  Record<HighSpeedMachineId, HighSpeedMachineDynamicsPreset>
> = Object.freeze({
  'haas-mini-mill': Object.freeze({
    id: 'haas-mini-mill', label: 'Haas Mini Mill (NGC Class Default)',
    xTravelMm: 406, yTravelMm: 356, zTravelMm: 381, minSpindleRpm: 500, maxSpindleRpm: 10000,
    spindlePowerKw: 5.6, maxTorqueNm: 45.0, maxFeedMmPerMin: 12700,
    naturalFreqHz: 1200, dampingRatio: 0.035, modalStiffnessNPerM: 1.5e7,
    isManualDroOnly: false, sourceTag: 'reference-default',
    ownerTodoNote: 'TODO-OWNER: Calibrate Haas Mini Mill modal FRF via impact tap test and confirm travel envelope.',
  }),
  'tormach-1100mx': Object.freeze({
    id: 'tormach-1100mx', label: 'Tormach 1100MX (PathPilot Class Default)',
    xTravelMm: 457, yTravelMm: 279, zTravelMm: 413, minSpindleRpm: 250, maxSpindleRpm: 10000,
    spindlePowerKw: 1.5, maxTorqueNm: 8.0, maxFeedMmPerMin: 2794,
    naturalFreqHz: 950, dampingRatio: 0.03, modalStiffnessNPerM: 8.0e6,
    isManualDroOnly: false, sourceTag: 'reference-default',
    ownerTodoNote: 'TODO-OWNER: Calibrate Tormach 1100MX modal FRF via impact tap test and verify torque curve.',
  }),
  'bridgeport-series-1': Object.freeze({
    id: 'bridgeport-series-1', label: 'Bridgeport Series I Knee Mill (Manual 2/3-Axis DRO)',
    xTravelMm: 762, yTravelMm: 305, zTravelMm: 406, minSpindleRpm: 60, maxSpindleRpm: 4200,
    spindlePowerKw: 1.5, maxTorqueNm: 35.0, maxFeedMmPerMin: 500,
    naturalFreqHz: 650, dampingRatio: 0.045, modalStiffnessNPerM: 6.0e6,
    isManualDroOnly: true, sourceTag: 'reference-default',
    ownerTodoNote: 'Manual knee mill with digital readout only (zero numerical control motion codes); tap test quill dynamics.',
  }),
});

/** Reference Kienzle cutting-force presets keyed by `CamMaterialPresetId` (Sandvik/König-Kienzle). */
export const HIGHSPEED_MATERIAL_KIENZLE_PRESETS: Readonly<
  Record<CamMaterialPresetId, HighSpeedMaterialKienzlePreset>
> = Object.freeze({
  'al-6061-t6': Object.freeze({
    id: 'al-6061-t6', label: 'Aluminum 6061-T6', kc11Mpa: 450, mcExponent: 0.25,
    radialForceRatioKr: 0.3, minChipThicknessMm: 0.01, maxEngagementAngleDeg: 48.0, sourceTag: 'reference-default',
  }),
  'brass-c36000': Object.freeze({
    id: 'brass-c36000', label: 'Free-Machining Brass C36000', kc11Mpa: 750, mcExponent: 0.23,
    radialForceRatioKr: 0.3, minChipThicknessMm: 0.01, maxEngagementAngleDeg: 50.0, sourceTag: 'reference-default',
  }),
  'stainless-304-316l': Object.freeze({
    id: 'stainless-304-316l', label: 'Stainless Steel 304 / 316L', kc11Mpa: 1900, mcExponent: 0.24,
    radialForceRatioKr: 0.35, minChipThicknessMm: 0.015, maxEngagementAngleDeg: 40.0, sourceTag: 'reference-default',
  }),
});

export interface TrochoidalSlotInput {
  readonly toolDiameterMm: number; readonly fluteCount: number; readonly spindleRpm: number;
  readonly slotWidthMm: number; readonly slotLengthMm: number; readonly axialDepthMm: number;
  readonly radialStepoverMm: number; readonly targetChipThicknessMm: number;
  readonly materialId: CamMaterialPresetId; readonly machineId: HighSpeedMachineId;
  readonly applyRctf?: boolean | undefined; readonly maxRctfFactor?: number | undefined;
  readonly internalCornerRadiusMm?: number | null | undefined; readonly maxEngagementAngleDeg?: number | undefined;
  readonly entryHelixPitchMm?: number | undefined; readonly chipClearLiftMm?: number | undefined;
  readonly returnFeedFactor?: number | undefined; readonly outputUnits?: 'mm' | 'in' | undefined;
}

export interface TrochoidalCornerAnalysis {
  readonly internalCornerRadiusMm: number | null; readonly cornerEngagementAngleDeg: number;
  readonly kinematicArcFeedFactor: number; readonly throttledCornerFeedMmPerMin: number;
  readonly recommendedMinToolDiameterMm: number | null; readonly status: CornerEngagementStatus;
}

export interface TrochoidalToolpathSegments {
  readonly rapidSegments: readonly number[]; readonly cutSegments: readonly number[];
  readonly boundingBox: BoundingBox; readonly arcCount: number;
}

export interface TrochoidalSlotResult {
  readonly machineId: HighSpeedMachineId; readonly materialId: CamMaterialPresetId;
  readonly sourceTag: CamSourceTag; readonly isManualDroOnly: boolean;
  readonly radialEngagementRatio: number; readonly engagementAngleDeg: number;
  readonly rctfExact: number; readonly rctfApplied: number; readonly rctfClamped: boolean;
  readonly programmedChipLoadMm: number; readonly actualChipLoadMm: number;
  readonly programmedLinearFeedMmPerMin: number; readonly trochoidalLoopCenterFeedMmPerMin: number;
  readonly feedClampedToMachine: boolean; readonly achievedMaxChipThicknessMm: number;
  readonly averageChipThicknessMm: number; readonly surfaceSpeedMPerMin: number;
  readonly chipThinningStatus: ChipThinningStatus; readonly corner: TrochoidalCornerAnalysis;
  readonly loopRadiusMm: number; readonly slotWidthRatio: number; readonly slotStatus: TrochoidalSlotStatus;
  readonly loopCount: number; readonly actualStepPitchMm: number; readonly helixEntryRadiusMm: number;
  readonly totalCutLengthMm: number; readonly totalReturnLengthMm: number; readonly estimatedCycleTimeSec: number;
  readonly mrrInstantaneousCm3PerMin: number; readonly mrrAverageCycleCm3PerMin: number;
  readonly passed: boolean; readonly warnings: readonly string[];
}

export interface TrochoidalSlotPlanOutput {
  readonly analysis: TrochoidalSlotResult; readonly segments: TrochoidalToolpathSegments;
  readonly svgPreview: string; readonly ncSnippet: string;
  readonly fileExtension: '.nc' | '.ngc' | '.md'; readonly filename: string;
  readonly forbiddenCncTokenCount: number; readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

const MM_PER_INCH = 25.4, RAD_TO_DEG = 180 / Math.PI, SAFE_CLEARANCE_Z_MM = 5.0;

const fmt = (value: number, decimals: number): string => (Math.abs(value) < 1e-12 ? 0 : value).toFixed(decimals);
const clampUnit = (value: number): number => Math.max(-1, Math.min(1, value));

function assertPositive(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new HighSpeedCamError('INVALID_TROCHOIDAL_PARAMS', `${label} must be positive finite.`);
  }
}

function assertAllPositive(pairs: readonly (readonly [string, number])[]): void {
  for (const [label, value] of pairs) assertPositive(label, value);
}

/** Exact straight-wall radial engagement angle and radial chip-thinning factor (`EQ-CAM-014`). */
export function computeRadialChipThinningFactor(
  toolDiameterMm: number,
  radialStepoverMm: number,
): { readonly engagementAngleDeg: number; readonly rctfExact: number } {
  assertPositive('toolDiameterMm', toolDiameterMm);
  assertPositive('radialStepoverMm', radialStepoverMm);
  if (radialStepoverMm > toolDiameterMm) {
    throw new HighSpeedCamError('INVALID_TROCHOIDAL_PARAMS', 'radialStepoverMm cannot exceed toolDiameterMm.');
  }
  const ratio = radialStepoverMm / toolDiameterMm;
  const thetaRad = Math.acos(clampUnit(1 - 2 * ratio));
  const rctfExact = ratio < 0.5 ? 1 / (2 * Math.sqrt(ratio * (1 - ratio))) : 1.0;
  return { engagementAngleDeg: thetaRad * RAD_TO_DEG, rctfExact };
}

/** Exact Law-of-Cosines internal concave corner engagement & arc-feed throttling (`Trap C2`). */
export function computeInternalCornerEngagement(
  toolDiameterMm: number,
  radialStepoverMm: number,
  internalCornerRadiusMm: number | null,
  straightFeedMmPerMin: number,
  maxEngagementAngleDeg: number,
): TrochoidalCornerAnalysis {
  const { engagementAngleDeg } = computeRadialChipThinningFactor(toolDiameterMm, radialStepoverMm);
  assertPositive('straightFeedMmPerMin', straightFeedMmPerMin);
  assertPositive('maxEngagementAngleDeg', maxEngagementAngleDeg);
  if (internalCornerRadiusMm === null) {
    return {
      internalCornerRadiusMm: null, cornerEngagementAngleDeg: engagementAngleDeg,
      kinematicArcFeedFactor: 1.0, throttledCornerFeedMmPerMin: straightFeedMmPerMin,
      recommendedMinToolDiameterMm: null, status: 'straight-slot',
    };
  }
  assertPositive('internalCornerRadiusMm', internalCornerRadiusMm);
  const rt = toolDiameterMm / 2;
  const rp = internalCornerRadiusMm - rt;
  let cornerAngleRad = Math.PI;
  if (rp > 0 && radialStepoverMm < internalCornerRadiusMm) {
    const num = (internalCornerRadiusMm - radialStepoverMm) ** 2 - rp ** 2 - rt ** 2;
    cornerAngleRad = Math.acos(clampUnit(num / (2 * rt * rp)));
  }
  const cornerAngleDeg = cornerAngleRad * RAD_TO_DEG;
  const kArc = Math.max(0, rp / internalCornerRadiusMm);
  const throttledFeed = straightFeedMmPerMin * kArc * Math.min(1, engagementAngleDeg / cornerAngleDeg);
  const status: CornerEngagementStatus =
    internalCornerRadiusMm <= 1.05 * rt
      ? 'corner-choke-fail'
      : cornerAngleDeg > maxEngagementAngleDeg
        ? 'corner-peel-required-warn'
        : 'ok';
  const recommendedMinToolDiameterMm =
    status === 'corner-choke-fail' || status === 'corner-peel-required-warn' ? 1.6 * internalCornerRadiusMm : null;
  return {
    internalCornerRadiusMm, cornerEngagementAngleDeg: cornerAngleDeg, kinematicArcFeedFactor: kArc,
    throttledCornerFeedMmPerMin: throttledFeed, recommendedMinToolDiameterMm, status,
  };
}

/** Evaluate full `EQ-CAM-014` trochoidal slot kinematics, RCTF, corner guard & MRR. */
export function evaluateTrochoidalSlotKinematics(input: TrochoidalSlotInput): TrochoidalSlotResult {
  if (!Number.isInteger(input.fluteCount) || input.fluteCount < 1) {
    throw new HighSpeedCamError('INVALID_TROCHOIDAL_PARAMS', 'fluteCount must be an integer >= 1.');
  }
  const mach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[input.machineId];
  const mat = HIGHSPEED_MATERIAL_KIENZLE_PRESETS[input.materialId];
  if (mach === undefined || mat === undefined) {
    throw new HighSpeedCamError('INVALID_TROCHOIDAL_PARAMS', 'Unknown machineId or materialId.');
  }
  const applyRctf = input.applyRctf ?? true;
  const maxRctfFactor = input.maxRctfFactor ?? DEFAULT_MAX_RCTF_FACTOR;
  const entryHelixPitchMm = input.entryHelixPitchMm ?? 2.0;
  const chipClearLiftMm = input.chipClearLiftMm ?? DEFAULT_CHIP_CLEAR_LIFT_MM;
  const returnFeedFactor = input.returnFeedFactor ?? 2.5;
  const maxCornerAngle = input.maxEngagementAngleDeg ?? mat.maxEngagementAngleDeg;
  assertAllPositive([
    ['toolDiameterMm', input.toolDiameterMm], ['spindleRpm', input.spindleRpm],
    ['slotWidthMm', input.slotWidthMm], ['slotLengthMm', input.slotLengthMm],
    ['axialDepthMm', input.axialDepthMm], ['radialStepoverMm', input.radialStepoverMm],
    ['targetChipThicknessMm', input.targetChipThicknessMm], ['maxRctfFactor', maxRctfFactor],
    ['entryHelixPitchMm', entryHelixPitchMm], ['returnFeedFactor', returnFeedFactor],
  ]);
  if (!Number.isFinite(chipClearLiftMm) || chipClearLiftMm < 0) {
    throw new HighSpeedCamError('INVALID_TROCHOIDAL_PARAMS', 'chipClearLiftMm must be non-negative finite.');
  }
  if (input.slotWidthMm <= input.toolDiameterMm || input.slotLengthMm < input.slotWidthMm) {
    throw new HighSpeedCamError('INVALID_TROCHOIDAL_PARAMS', 'Requires slotLengthMm >= slotWidthMm > toolDiameterMm.');
  }

  const { engagementAngleDeg, rctfExact } = computeRadialChipThinningFactor(input.toolDiameterMm, input.radialStepoverMm);
  const ratio = input.radialStepoverMm / input.toolDiameterMm;
  const thetaRad = engagementAngleDeg / RAD_TO_DEG;
  const rctfClamped = applyRctf && rctfExact > maxRctfFactor;
  const rctfApplied = applyRctf ? Math.min(rctfExact, maxRctfFactor) : 1.0;
  const programmedChipLoadMm = input.targetChipThicknessMm * rctfApplied;
  const rawFeed = input.spindleRpm * input.fluteCount * programmedChipLoadMm;
  const feedClampedToMachine = rawFeed > mach.maxFeedMmPerMin;
  const programmedLinearFeedMmPerMin = Math.min(rawFeed, mach.maxFeedMmPerMin);
  const actualChipLoadMm = programmedLinearFeedMmPerMin / (input.spindleRpm * input.fluteCount);
  const achievedMaxChipThicknessMm = ratio < 0.5 ? actualChipLoadMm * Math.sin(thetaRad) : actualChipLoadMm;
  const averageChipThicknessMm = actualChipLoadMm * ((2 * input.radialStepoverMm) / (input.toolDiameterMm * thetaRad));
  const surfaceSpeedMPerMin = (Math.PI * input.toolDiameterMm * input.spindleRpm) / 1000;

  const chipThinningStatus: ChipThinningStatus =
    achievedMaxChipThicknessMm < mat.minChipThicknessMm - 1e-12
      ? 'rubbing-work-hardening-fail'
      : rctfClamped || feedClampedToMachine
        ? 'rctf-or-feed-clamped-warn'
        : 'ok';

  const corner = computeInternalCornerEngagement(
    input.toolDiameterMm, input.radialStepoverMm, input.internalCornerRadiusMm ?? null,
    programmedLinearFeedMmPerMin, maxCornerAngle,
  );
  const rt = input.toolDiameterMm / 2;
  const loopRadiusMm = (input.slotWidthMm - input.toolDiameterMm) / 2;
  const trochoidalLoopCenterFeedMmPerMin = programmedLinearFeedMmPerMin * (loopRadiusMm / (loopRadiusMm + rt));
  const slotWidthRatio = input.slotWidthMm / input.toolDiameterMm;
  const slotStatus: TrochoidalSlotStatus =
    slotWidthRatio < 1.15 ? 'narrow-slot-choke-fail' : slotWidthRatio < 1.25 ? 'narrow-slot-warn' : 'ok';

  const effectiveLengthMm = Math.max(0, input.slotLengthMm - input.slotWidthMm);
  const loopCount = Math.max(1, Math.ceil(effectiveLengthMm / input.radialStepoverMm));
  const actualStepPitchMm = effectiveLengthMm > 0 ? effectiveLengthMm / loopCount : 0;
  const helixEntryRadiusMm = Math.min(0.85 * loopRadiusMm, 0.35 * input.toolDiameterMm);
  const helixLengthMm = Math.hypot(2 * Math.PI * helixEntryRadiusMm * (input.axialDepthMm / entryHelixPitchMm), input.axialDepthMm);
  const helixFeedMmPerMin = Math.min(trochoidalLoopCenterFeedMmPerMin, 0.5 * programmedLinearFeedMmPerMin);
  const cutArcsLengthMm = loopCount * Math.PI * loopRadiusMm;
  const totalCutLengthMm = helixLengthMm + cutArcsLengthMm;
  const returnPitchMm = effectiveLengthMm > 0 ? actualStepPitchMm : input.radialStepoverMm;
  const totalReturnLengthMm = loopCount * (Math.hypot(returnPitchMm, 2 * loopRadiusMm) + 2 * chipClearLiftMm);
  const returnFeedMmPerMin = Math.min(mach.maxFeedMmPerMin, returnFeedFactor * programmedLinearFeedMmPerMin);
  const estimatedCycleTimeSec =
    (helixLengthMm / helixFeedMmPerMin + cutArcsLengthMm / trochoidalLoopCenterFeedMmPerMin + totalReturnLengthMm / returnFeedMmPerMin) * 60;
  const mrrInstantaneousCm3PerMin = (input.axialDepthMm * input.radialStepoverMm * programmedLinearFeedMmPerMin) / 1000;
  const slotVolumeCm3 = ((effectiveLengthMm * input.slotWidthMm + (Math.PI / 4) * input.slotWidthMm ** 2) * input.axialDepthMm) / 1000;
  const mrrAverageCycleCm3PerMin = slotVolumeCm3 / (estimatedCycleTimeSec / 60);

  const warnings: string[] = [];
  if (chipThinningStatus === 'rubbing-work-hardening-fail') {
    warnings.push(`Achieved h_max (${fmt(achievedMaxChipThicknessMm, 4)} mm) < h_min (${fmt(mat.minChipThicknessMm, 4)} mm): rubbing risk.`);
  }
  if (rctfClamped) warnings.push(`RCTF exact (${fmt(rctfExact, 3)}) clamped to limit (${fmt(maxRctfFactor, 2)}).`);
  if (feedClampedToMachine) warnings.push(`Feed clamped to ${mach.label} ceiling (${fmt(mach.maxFeedMmPerMin, 0)} mm/min).`);
  if (corner.status === 'corner-choke-fail') {
    warnings.push(`Corner R_c (${fmt(corner.internalCornerRadiusMm ?? 0, 2)} mm) chokes cutter; reduce D <= ${fmt(corner.recommendedMinToolDiameterMm ?? 0, 2)} mm.`);
  } else if (corner.status === 'corner-peel-required-warn') {
    warnings.push(`Corner angle (${fmt(corner.cornerEngagementAngleDeg, 2)} deg) > ${fmt(maxCornerAngle, 1)} deg; peel or D <= ${fmt(corner.recommendedMinToolDiameterMm ?? 0, 2)} mm.`);
  }
  if (slotStatus === 'narrow-slot-choke-fail') warnings.push(`Slot W/D (${fmt(slotWidthRatio, 3)}) < 1.15: chip-choke fail.`);
  else if (slotStatus === 'narrow-slot-warn') warnings.push(`Slot W/D (${fmt(slotWidthRatio, 3)}) < 1.25: narrow clearance.`);
  if (input.spindleRpm < mach.minSpindleRpm || input.spindleRpm > mach.maxSpindleRpm) {
    warnings.push(`Spindle RPM (${String(Math.round(input.spindleRpm))}) outside [${String(mach.minSpindleRpm)}, ${String(mach.maxSpindleRpm)}].`);
  }
  if (input.slotLengthMm > mach.xTravelMm || input.slotWidthMm > mach.yTravelMm || input.axialDepthMm > mach.zTravelMm) {
    warnings.push(`Slot exceeds ${mach.label} travel (${String(mach.xTravelMm)}x${String(mach.yTravelMm)}x${String(mach.zTravelMm)} mm).`);
  }
  if (mach.isManualDroOnly) warnings.push('Bridgeport Series I manual DRO mode: zero numerical control motion codes emitted.');

  const passed =
    chipThinningStatus !== 'rubbing-work-hardening-fail' &&
    corner.status !== 'corner-choke-fail' &&
    slotStatus !== 'narrow-slot-choke-fail';

  return {
    machineId: input.machineId, materialId: input.materialId, sourceTag: mach.sourceTag,
    isManualDroOnly: mach.isManualDroOnly, radialEngagementRatio: ratio, engagementAngleDeg,
    rctfExact, rctfApplied, rctfClamped, programmedChipLoadMm, actualChipLoadMm,
    programmedLinearFeedMmPerMin, trochoidalLoopCenterFeedMmPerMin, feedClampedToMachine,
    achievedMaxChipThicknessMm, averageChipThicknessMm, surfaceSpeedMPerMin, chipThinningStatus,
    corner, loopRadiusMm, slotWidthRatio, slotStatus, loopCount, actualStepPitchMm, helixEntryRadiusMm,
    totalCutLengthMm, totalReturnLengthMm, estimatedCycleTimeSec,
    mrrInstantaneousCm3PerMin, mrrAverageCycleCm3PerMin, passed, warnings,
  };
}

function buildTrochoidalSegments(result: TrochoidalSlotResult, input: TrochoidalSlotInput): TrochoidalToolpathSegments {
  const rapid: number[] = [];
  const cut: number[] = [];
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const push = (arr: number[], a: Vec3, b: Vec3): void => {
    arr.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    for (const p of [a, b]) {
      minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); minZ = Math.min(minZ, p[2]);
      maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); maxZ = Math.max(maxZ, p[2]);
    }
  };
  const xStart = input.slotWidthMm / 2, zFloor = -input.axialDepthMm;
  const zLift = zFloor + (input.chipClearLiftMm ?? DEFAULT_CHIP_CLEAR_LIFT_MM);
  const rHelix = result.helixEntryRadiusMm, rLoop = result.loopRadiusMm;
  const helixTurns = Math.max(1, Math.ceil(input.axialDepthMm / (input.entryHelixPitchMm ?? 2.0)));
  const helixSteps = helixTurns * 12;
  let prev: Vec3 = [xStart + rHelix, 0, SAFE_CLEARANCE_Z_MM];
  const entryTop: Vec3 = [xStart + rHelix, 0, 0];
  push(rapid, prev, entryTop);
  prev = entryTop;
  for (let s = 1; s <= helixSteps; s++) {
    const t = s / helixSteps, ang = t * helixTurns * 2 * Math.PI;
    const next: Vec3 = [xStart + rHelix * Math.cos(ang), rHelix * Math.sin(ang), zFloor * t];
    push(cut, prev, next);
    prev = next;
  }
  for (let i = 0; i < result.loopCount; i++) {
    const cx = xStart + i * result.actualStepPitchMm;
    const loopStart: Vec3 = [cx, -rLoop, zFloor];
    push(rapid, prev, loopStart);
    prev = loopStart;
    for (let s = 1; s <= 12; s++) {
      const ang = -Math.PI / 2 + (s / 12) * Math.PI;
      const next: Vec3 = [cx + rLoop * Math.cos(ang), rLoop * Math.sin(ang), zFloor];
      push(cut, prev, next);
      prev = next;
    }
    if (i + 1 < result.loopCount) {
      const liftUp: Vec3 = [cx, rLoop, zLift];
      const chordEnd: Vec3 = [xStart + (i + 1) * result.actualStepPitchMm, -rLoop, zLift];
      push(rapid, prev, liftUp);
      push(rapid, liftUp, chordEnd);
      prev = chordEnd;
    } else {
      push(rapid, prev, [cx, rLoop, SAFE_CLEARANCE_Z_MM]);
    }
  }
  return {
    rapidSegments: rapid, cutSegments: cut,
    boundingBox: { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] },
    arcCount: helixTurns + result.loopCount,
  };
}

/** Render deterministic 1:1 `mm` SVG preview matching slot outer envelope to `<= 1e-4 mm`. */
export function renderTrochoidalSlotSvg(result: TrochoidalSlotResult, input: TrochoidalSlotInput): string {
  const L = input.slotLengthMm, W = input.slotWidthMm, rSlot = W / 2, rLoop = result.loopRadiusMm;
  const stroke = Math.max(0.08, Math.min(0.4, W * 0.012));
  const cutPaths: string[] = [];
  const retPaths: string[] = [];
  for (let i = 0; i < result.loopCount; i++) {
    const cx = rSlot + i * result.actualStepPitchMm;
    cutPaths.push(`M ${fmt(cx, 4)} ${fmt(rSlot + rLoop, 4)} A ${fmt(rLoop, 4)} ${fmt(rLoop, 4)} 0 0 0 ${fmt(cx, 4)} ${fmt(rSlot - rLoop, 4)}`);
    if (i + 1 < result.loopCount) {
      retPaths.push(`M ${fmt(cx, 4)} ${fmt(rSlot - rLoop, 4)} L ${fmt(rSlot + (i + 1) * result.actualStepPitchMm, 4)} ${fmt(rSlot + rLoop, 4)}`);
    }
  }
  const slotPath =
    `M ${fmt(rSlot, 4)} 0 H ${fmt(L - rSlot, 4)} A ${fmt(rSlot, 4)} ${fmt(rSlot, 4)} 0 0 1 ${fmt(L - rSlot, 4)} ${fmt(W, 4)} ` +
    `H ${fmt(rSlot, 4)} A ${fmt(rSlot, 4)} ${fmt(rSlot, 4)} 0 0 1 ${fmt(rSlot, 4)} 0 Z`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(L, 4)}mm" height="${fmt(W, 4)}mm" viewBox="0 0 ${fmt(L, 4)} ${fmt(W, 4)}" data-slot-length-mm="${fmt(L, 4)}" data-slot-width-mm="${fmt(W, 4)}">`,
    `  <path d="${slotPath}" fill="none" stroke="#94a3b8" stroke-width="${fmt(stroke, 3)}"/>`,
    `  <circle cx="${fmt(rSlot, 4)}" cy="${fmt(rSlot, 4)}" r="${fmt(result.helixEntryRadiusMm, 4)}" fill="none" stroke="#22c55e" stroke-width="${fmt(stroke, 3)}"/>`,
    `  <path d="${cutPaths.join(' ')}" fill="none" stroke="#06b6d4" stroke-width="${fmt(stroke, 3)}"/>`,
    `  <path d="${retPaths.join(' ')}" fill="none" stroke="#f59e0b" stroke-width="${fmt(stroke * 0.8, 3)}" stroke-dasharray="${fmt(stroke * 3, 3)} ${fmt(stroke * 2, 3)}"/>`,
    '</svg>',
  ].join('\n');
}

function buildMachineSnippet(
  result: TrochoidalSlotResult,
  input: TrochoidalSlotInput,
): { readonly snippet: string; readonly ext: '.nc' | '.ngc' | '.md'; readonly filename: string } {
  const units = input.outputUnits ?? 'mm';
  const scale = units === 'in' ? 1 / MM_PER_INCH : 1;
  const dec = units === 'in' ? 4 : 3;
  const mach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[input.machineId];
  const xStart = input.slotWidthMm / 2, rLoop = result.loopRadiusMm, zFloor = -input.axialDepthMm;
  const zLift = zFloor + (input.chipClearLiftMm ?? DEFAULT_CHIP_CLEAR_LIFT_MM);

  if (mach.isManualDroOnly) {
    const lines = [
      '# Bridgeport Series I Manual Knee-Mill Digital Readout Slot Sheet', '',
      `- **Machine:** ${mach.label} (travel ${String(mach.xTravelMm)} x ${String(mach.yTravelMm)} x ${String(mach.zTravelMm)} mm)`,
      '- **Policy:** Manual digital readout only; zero numerical control motion codes emitted.',
      `- **Cutter:** ${fmt(input.toolDiameterMm, 3)} mm (${fmt(input.toolDiameterMm / MM_PER_INCH, 4)} in), ${String(input.fluteCount)} flutes`,
      `- **Spindle / Table Feed:** ${String(Math.round(input.spindleRpm))} RPM | ${fmt(result.programmedLinearFeedMmPerMin, 2)} mm/min (${fmt(result.programmedLinearFeedMmPerMin / MM_PER_INCH, 3)} in/min)`,
      `- **Slot:** ${fmt(input.slotLengthMm, 3)} x ${fmt(input.slotWidthMm, 3)} x ${fmt(input.axialDepthMm, 3)} mm (${fmt(input.slotLengthMm / MM_PER_INCH, 4)} x ${fmt(input.slotWidthMm / MM_PER_INCH, 4)} x ${fmt(input.axialDepthMm / MM_PER_INCH, 4)} in)`,
      `- **Stepover:** ${fmt(input.radialStepoverMm, 3)} mm (${fmt(input.radialStepoverMm / MM_PER_INCH, 4)} in) | **Passes:** ${String(result.loopCount)}`, '',
      '| Pass | Center X (mm) | Center X (in) | Sweep Y (mm) | Sweep Y (in) | Depth Z (mm) | Depth Z (in) |',
      '| :---: | ---: | ---: | :---: | :---: | ---: | ---: |',
    ];
    for (let i = 0; i < Math.min(result.loopCount, 8); i++) {
      const cx = xStart + i * result.actualStepPitchMm;
      lines.push(`| ${String(i + 1)} | ${fmt(cx, 3)} | ${fmt(cx / MM_PER_INCH, 4)} | +/-${fmt(rLoop, 3)} | +/-${fmt(rLoop / MM_PER_INCH, 4)} | ${fmt(zFloor, 3)} | ${fmt(zFloor / MM_PER_INCH, 4)} |`);
    }
    lines.push('', '- Finish every handwheel approach in +X / +Y to eliminate Acme leadscrew backlash.');
    return { snippet: lines.join('\n'), ext: '.md', filename: 'trochoidal-slot-bridgeport-dro.md' };
  }

  const isHaas = input.machineId === 'haas-mini-mill';
  const blk = (...words: readonly string[]): string => words.join(' ');
  const fLoop = fmt(result.trochoidalLoopCenterFeedMmPerMin * scale, 1);
  const fRet = fmt(Math.min(mach.maxFeedMmPerMin, (input.returnFeedFactor ?? 2.5) * result.programmedLinearFeedMmPerMin) * scale, 1);
  const lines = isHaas
    ? ['%', 'O9101 (SJ CAD HIGH-SPEED TROCHOIDAL SLOT - HAAS NGC)']
    : ['(SJ CAD HIGH-SPEED TROCHOIDAL SLOT - TORMACH PATHPILOT)'];
  lines.push(
    `(${OR08_DEFAULT_OWNER_NOTE})`,
    'G90 G94 G17 G40 G49 G80',
    units === 'in' ? 'G20' : 'G21',
    isHaas ? 'G187 P1 (ROUGHING HSM SMOOTHING)' : units === 'in' ? 'G64 P0.002 (PATH BLENDING)' : 'G64 P0.05 (PATH BLENDING)',
    isHaas ? 'T1 M06' : 'T1 M06 G43 H01',
    `S${String(Math.round(input.spindleRpm))} M03`,
    blk('G54', 'G00', `X${fmt(xStart * scale, dec)}`, `Y${fmt(-rLoop * scale, dec)}`),
    isHaas ? blk('G43', 'H01', `Z${fmt(SAFE_CLEARANCE_Z_MM * scale, dec)}`) : blk('G00', `Z${fmt(SAFE_CLEARANCE_Z_MM * scale, dec)}`),
    blk('G01', `Z${fmt(zFloor * scale, dec)}`, `F${fLoop}`),
  );
  const sampleLoops = Math.min(result.loopCount, 6);
  for (let i = 0; i < sampleLoops; i++) {
    const cx = xStart + i * result.actualStepPitchMm;
    lines.push(blk('G03', `X${fmt(cx * scale, dec)}`, `Y${fmt(rLoop * scale, dec)}`, 'I0.', `J${fmt(rLoop * scale, dec)}`, `F${fLoop}`));
    if (i + 1 < sampleLoops) {
      const nextCx = xStart + (i + 1) * result.actualStepPitchMm;
      lines.push(blk('G01', `Z${fmt(zLift * scale, dec)}`, `F${fRet}`), blk('G01', `X${fmt(nextCx * scale, dec)}`, `Y${fmt(-rLoop * scale, dec)}`, `F${fRet}`), blk('G01', `Z${fmt(zFloor * scale, dec)}`, `F${fLoop}`));
    }
  }
  lines.push(blk('G00', `Z${fmt(SAFE_CLEARANCE_Z_MM * scale, dec)}`), 'M05', isHaas ? 'G53 G00 Z0.' : 'G53 G0 Z0.', 'M30');
  if (isHaas) lines.push('%');
  return {
    snippet: lines.join('\n'), ext: isHaas ? '.nc' : '.ngc',
    filename: isHaas ? 'trochoidal-slot-haas-ngc.nc' : 'trochoidal-slot-pathpilot.ngc',
  };
}

/** Deterministic LF-only Markdown calculation sheet for `EQ-CAM-014` (`K-08 3x`). */
export function renderTrochoidalCalculationMarkdown(result: TrochoidalSlotResult): string {
  const lines = [
    '# High-Speed Trochoidal Slot & RCTF Calculation Sheet (EQ-CAM-014)', '',
    `- **Machine:** \`${result.machineId}\` | **Material:** \`${result.materialId}\` | **Source:** \`${result.sourceTag}\``,
    `- **Verdict:** ${result.passed ? 'PASS' : 'FAIL'} (chip: \`${result.chipThinningStatus}\`, corner: \`${result.corner.status}\`, slot: \`${result.slotStatus}\`)`, '',
    '| Parameter | Value | Units |', '| :--- | ---: | :--- |',
    `| Engagement Angle | ${fmt(result.engagementAngleDeg, 6)} | deg |`,
    `| Exact / Applied RCTF | ${fmt(result.rctfExact, 6)} / ${fmt(result.rctfApplied, 6)} | - |`,
    `| Linear / Loop Feed | ${fmt(result.programmedLinearFeedMmPerMin, 6)} / ${fmt(result.trochoidalLoopCenterFeedMmPerMin, 6)} | mm/min |`,
    `| Achieved Max / Avg Chip | ${fmt(result.achievedMaxChipThicknessMm, 6)} / ${fmt(result.averageChipThicknessMm, 6)} | mm |`,
    `| Corner Angle / Feed | ${fmt(result.corner.cornerEngagementAngleDeg, 6)} deg / ${fmt(result.corner.throttledCornerFeedMmPerMin, 6)} | mm/min |`,
    `| Loop Radius / Loops | ${fmt(result.loopRadiusMm, 6)} mm / ${String(result.loopCount)} | loops |`,
    `| Cycle Time / MRR (inst/avg) | ${fmt(result.estimatedCycleTimeSec, 6)} s / ${fmt(result.mrrInstantaneousCm3PerMin, 6)} / ${fmt(result.mrrAverageCycleCm3PerMin, 6)} | cm^3/min |`,
  ];
  if (result.warnings.length > 0) lines.push('', '## Warnings', ...result.warnings.map((w) => `- ${w}`));
  return lines.join('\n');
}

/** Deterministic LF-only JSON report serializer for `EQ-CAM-014` (`K-08 3x`). */
export function serializeTrochoidalReportJson(result: TrochoidalSlotResult): string {
  return JSON.stringify(result, null, 2);
}

/** Generate complete trochoidal slot plan: kinematics, 3D segments, 1:1 SVG, NC/DRO & reports. */
export function generateTrochoidalSlotPlan(input: TrochoidalSlotInput): TrochoidalSlotPlanOutput {
  const analysis = evaluateTrochoidalSlotKinematics(input);
  const segments = buildTrochoidalSegments(analysis, input);
  const svgPreview = renderTrochoidalSlotSvg(analysis, input);
  const { snippet, ext, filename } = buildMachineSnippet(analysis, input);
  const forbiddenCncTokenCount = findForbiddenCncCodeTokens(snippet).length;
  return {
    analysis, segments, svgPreview, ncSnippet: snippet, fileExtension: ext, filename,
    forbiddenCncTokenCount,
    calculationSheetMarkdown: renderTrochoidalCalculationMarkdown(analysis),
    reportJson: serializeTrochoidalReportJson(analysis),
  };
}
