/**
 * Headless Deep-Hole Twist-Drill Mechanics, Parabolic L/D Peck Scheduling &
 * Rigid-Tapping %Thread / Blind-Hole Deceleration Overtravel Guard (`EQ-CAM-017`).
 * Pure IEEE-754 TypeScript (`mm` Z-up, 0 DOM/Three.js/OCCT imports, `OR-04` Bridgeport DRO guard).
 */

import type { BoundingBox, Vec2, Vec3 } from '@sjcad/kernel';
import { computeDocumentBounds, ensurePolygonWinding, exportToDxf, exportToSvg, findForbiddenCncCodeTokens, polygonToContour2D, type Contour2D, type Curve2D, type Export2DDocument, type Layer2D } from '@sjcad/interchange';
import type { CamMaterialPresetId, CamSourceTag } from '../library/tool-library.js';
import { HIGHSPEED_MACHINE_DYNAMICS_PRESETS, HIGHSPEED_MATERIAL_KIENZLE_PRESETS, type HighSpeedMachineId } from '../highspeed/trochoidal-slot-rctf.js';
import { OR08_DEFAULT_OWNER_NOTE } from '../posts/dialects.js';
import { HolemakingCamError, THREAD_MILL_STANDARD_CATALOG, buildThreadMillOverlaySegments, buildThreadMillSchematic2D, emitThreadMillNcOrDroSnippet, evaluateThreadMillKinematics, renderThreadMillMarkdown, type ThreadMillKinematicsInput, type ThreadMillKinematicsResult, type ThreadStandardPresetId } from './thread-milling-kinematics.js';

export type HolemakingToolMaterialId = 'carbide-solid' | 'hss-cobalt-m42' | 'hss-m2';
export type PeckCycleTier = 'standard-g81' | 'chip-break-g73' | 'deep-peck-g83' | 'gundrill-pilot-required-warn' | 'extreme-ld-risk-fail';
export type DrillMechanicsStatus = 'ok' | 'marginal-drill-warn' | 'drill-buckling-fail' | 'drill-torsion-fail' | 'drill-spindle-overload-fail' | 'extreme-ld-risk-fail';
export type TapStyleKind = 'cutting-tap' | 'forming-tap';
export type TapChamferKind = 'bottoming' | 'plug' | 'taper';
export type RigidTapStatus = 'ok' | 'manual-mill-no-rigid-tap-warn' | 'marginal-tap-warn' | 'tap-drill-oversize-strip-fail' | 'tap-drill-undersize-seizure-fail' | 'tap-torsion-fail' | 'tap-spindle-overload-fail' | 'blind-bottom-crash-fail';
export type HolemakingWorkbenchMode = 'thread-mill-only' | 'drill-and-tap-only' | 'full-holemaking-workbench';

export interface HolemakingToolMaterialSpec {
  readonly id: HolemakingToolMaterialId; readonly label: string; readonly elasticModulusMpa: number;
  readonly shearModulusMpa: number; readonly allowableShearStressMpa: number;
  readonly drillCoreRatio: number; readonly sourceTag: 'reference-default';
}
export interface HolemakingMaterialFactorsSpec {
  readonly id: CamMaterialPresetId; readonly defaultPointAngleDeg: number; readonly thrustChiselFactor: number;
  readonly cuttingTapTorqueFactor: number; readonly formingTapTorqueFactor: number; readonly sourceTag: 'reference-default';
}

/** Zero-init-deref drill/tap substrate catalog (Wave 35 `W35-R1a` ready). */
export const HOLEMAKING_TOOL_MATERIAL_CATALOG: Readonly<
  Record<HolemakingToolMaterialId, HolemakingToolMaterialSpec>
> = Object.freeze({
  'carbide-solid': Object.freeze({ id: 'carbide-solid', label: 'Solid Carbide', elasticModulusMpa: 600000, shearModulusMpa: 240000, allowableShearStressMpa: 850, drillCoreRatio: 0.62, sourceTag: 'reference-default' }),
  'hss-cobalt-m42': Object.freeze({ id: 'hss-cobalt-m42', label: 'HSS-Co Cobalt', elasticModulusMpa: 215000, shearModulusMpa: 82000, allowableShearStressMpa: 620, drillCoreRatio: 0.6, sourceTag: 'reference-default' }),
  'hss-m2': Object.freeze({ id: 'hss-m2', label: 'HSS High-Speed Tool Steel', elasticModulusMpa: 210000, shearModulusMpa: 80000, allowableShearStressMpa: 550, drillCoreRatio: 0.6, sourceTag: 'reference-default' }),
});

/** Zero-init-deref alloy drill/tap mechanics factors catalog (Wave 35 `W35-R1a` ready). */
export const HOLEMAKING_MATERIAL_FACTORS_CATALOG: Readonly<
  Record<CamMaterialPresetId, HolemakingMaterialFactorsSpec>
> = Object.freeze({
  'al-6061-t6': Object.freeze({ id: 'al-6061-t6', defaultPointAngleDeg: 118, thrustChiselFactor: 1.5, cuttingTapTorqueFactor: 0.85, formingTapTorqueFactor: 1.25, sourceTag: 'reference-default' }),
  'brass-c36000': Object.freeze({ id: 'brass-c36000', defaultPointAngleDeg: 118, thrustChiselFactor: 1.4, cuttingTapTorqueFactor: 0.8, formingTapTorqueFactor: 1.15, sourceTag: 'reference-default' }),
  'stainless-304-316l': Object.freeze({ id: 'stainless-304-316l', defaultPointAngleDeg: 135, thrustChiselFactor: 1.65, cuttingTapTorqueFactor: 1.15, formingTapTorqueFactor: 1.6, sourceTag: 'reference-default' }),
});

/** Reference spindle reversal deceleration rates (rev/s^2, TODO-OWNER spindle brake test). */
export const MACHINE_SPINDLE_DECEL_REV_PER_S2: Readonly<Record<HighSpeedMachineId, number>> = Object.freeze({
  'haas-mini-mill': 80.0, 'tormach-1100mx': 35.0, 'bridgeport-series-1': 20.0,
});

export interface DeepHolePeckInput {
  readonly drillDiameterMm: number; readonly holeDepthMm: number; readonly drillOverhangMm?: number | undefined;
  readonly pointAngleDeg?: number | undefined; readonly feedPerRevMm: number; readonly spindleRpm: number;
  readonly materialId: CamMaterialPresetId; readonly machineId: HighSpeedMachineId;
  readonly toolMaterialId?: HolemakingToolMaterialId | undefined; readonly isThroughHole?: boolean | undefined;
  readonly throughBreakoutMarginMm?: number | undefined; readonly piloted?: boolean | undefined;
  readonly throughSpindleCoolant?: boolean | undefined; readonly kc11OverrideMpa?: number | undefined;
  readonly chiselFactorOverride?: number | undefined;
}
export interface DeepHolePeckResult {
  readonly machineId: HighSpeedMachineId; readonly materialId: CamMaterialPresetId;
  readonly toolMaterialId: HolemakingToolMaterialId; readonly sourceTag: CamSourceTag;
  readonly pointAngleDeg: number; readonly pointHeightMm: number; readonly totalDrillDepthMm: number;
  readonly aspectRatioLd: number; readonly chipThicknessPerLipMm: number; readonly specificCuttingForceMpa: number;
  readonly feedRateMmPerMin: number; readonly drillingTorqueNm: number; readonly cuttingPowerKw: number;
  readonly axialThrustN: number; readonly coreDiameterMm: number; readonly eulerBucklingLoadN: number;
  readonly bucklingSafetyFactor: number; readonly torsionalShearStressMpa: number; readonly torsionSafetyFactor: number;
  readonly spindlePowerMargin: number; readonly spindleTorqueMargin: number; readonly peckTier: PeckCycleTier;
  readonly peckDepthsMm: readonly number[]; readonly peckCount: number; readonly estimatedCycleTimeSec: number;
  readonly status: DrillMechanicsStatus; readonly passed: boolean; readonly warnings: readonly string[];
}
export interface RigidTapInput {
  readonly majorDiameterMm: number; readonly pitchMm: number; readonly tapStyle?: TapStyleKind | undefined;
  readonly tapChamfer?: TapChamferKind | undefined; readonly targetThreadPct?: number | undefined;
  readonly actualPilotDrillMm?: number | undefined; readonly threadDepthMm: number; readonly holeDepthMm: number;
  readonly isBlindHole?: boolean | undefined; readonly spindleRpm: number;
  readonly materialId: CamMaterialPresetId; readonly machineId: HighSpeedMachineId;
  readonly toolMaterialId?: HolemakingToolMaterialId | undefined;
  readonly spindleDecelRevPerS2?: number | undefined; readonly tapTorqueFactorOverride?: number | undefined;
}
export interface RigidTapResult {
  readonly machineId: HighSpeedMachineId; readonly materialId: CamMaterialPresetId;
  readonly toolMaterialId: HolemakingToolMaterialId; readonly sourceTag: CamSourceTag;
  readonly isManualDroOnly: boolean; readonly rigidTapSupported: boolean; readonly tapStyle: TapStyleKind;
  readonly tapChamfer: TapChamferKind; readonly recommendedTapDrillMm: number; readonly actualPilotDrillMm: number;
  readonly actualThreadPct: number; readonly synchronizedFeedMmPerMin: number; readonly tapTorqueNm: number;
  readonly tapPowerKw: number; readonly tapCoreDiameterMm: number; readonly tapShearStressMpa: number;
  readonly tapShearSafetyFactor: number; readonly chamferLengthMm: number; readonly spindleDecelRevPerS2: number;
  readonly spindleStopTimeSec: number; readonly overtravelRevolutions: number; readonly overtravelDepthMm: number;
  readonly chipClearanceReqMm: number; readonly bottomClearanceMm: number | null;
  readonly minSafeBlindHoleDepthMm: number; readonly status: RigidTapStatus;
  readonly passed: boolean; readonly warnings: readonly string[];
}
export interface HolemakingOverlaySegments {
  readonly rapidSegments: readonly number[]; readonly cutSegments: readonly number[]; readonly boundingBox: BoundingBox;
}
export interface HolemakingWorkbenchInput {
  readonly mode: HolemakingWorkbenchMode; readonly threadPresetId?: ThreadStandardPresetId | undefined;
  readonly threadMill?: ThreadMillKinematicsInput | undefined; readonly drill?: DeepHolePeckInput | undefined;
  readonly rigidTap?: RigidTapInput | undefined; readonly outputUnits?: 'mm' | 'in' | undefined;
}
export interface HolemakingWorkbenchResult {
  readonly mode: HolemakingWorkbenchMode; readonly machineId: HighSpeedMachineId;
  readonly materialId: CamMaterialPresetId; readonly sourceTag: CamSourceTag; readonly isManualDroOnly: boolean;
  readonly threadMill: ThreadMillKinematicsResult | null; readonly drill: DeepHolePeckResult | null;
  readonly rigidTap: RigidTapResult | null; readonly schematic2D: Export2DDocument;
  readonly schematicSvg: string; readonly schematicDxf: string; readonly segments: HolemakingOverlaySegments;
  readonly ncSnippet: string; readonly fileExtension: '.nc' | '.ngc' | '.md'; readonly filename: string;
  readonly forbiddenCncTokenCount: number; readonly allPassed: boolean; readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

const MM_PER_INCH = 25.4, DEG_TO_RAD = Math.PI / 180, SQRT3 = Math.sqrt(3), SAFE_CLEARANCE_Z_MM = 5.0;
const fmt = (value: number, decimals: number): string => (Math.abs(value) < 1e-12 ? 0 : value).toFixed(decimals);
const lineContour = (id: string, x1: number, y1: number, x2: number, y2: number): Contour2D => ({
  id, role: 'open', closed: false, nestingDepth: 0, curves: [{ kind: 'line', start: [x1, y1], end: [x2, y2] }],
});
function assertAllPos(code: 'INVALID_DRILL_PARAMS' | 'INVALID_RIGID_TAP_PARAMS', pairs: readonly (readonly [string, number])[]): void {
  for (const [label, value] of pairs) {
    if (!Number.isFinite(value) || value <= 0) throw new HolemakingCamError(code, `${label} must be positive finite.`);
  }
}

/** Exact cutting vs forming (roll) tap-drill diameter for target `%Thread` engagement (`EQ-CAM-017`). */
export function computeTapDrillDiameterMm(
  majorDiameterMm: number, pitchMm: number, tapStyle: TapStyleKind, targetThreadPct: number,
): number {
  assertAllPos('INVALID_RIGID_TAP_PARAMS', [['majorDiameterMm', majorDiameterMm], ['pitchMm', pitchMm]]);
  if (tapStyle !== 'cutting-tap' && tapStyle !== 'forming-tap') throw new HolemakingCamError('INVALID_RIGID_TAP_PARAMS', 'Invalid tapStyle.');
  if (!Number.isFinite(targetThreadPct) || targetThreadPct < 40 || targetThreadPct > 95) throw new HolemakingCamError('INVALID_RIGID_TAP_PARAMS', 'targetThreadPct must lie in [40, 95].');
  if (1.25 * (SQRT3 / 2) * pitchMm >= majorDiameterMm) throw new HolemakingCamError('INVALID_RIGID_TAP_PARAMS', 'Pitch is too large for majorDiameterMm.');
  const hDouble = tapStyle === 'cutting-tap' ? ((3 * SQRT3) / 4) * pitchMm : 0.68 * pitchMm;
  const drillMm = majorDiameterMm - (targetThreadPct / 100) * hDouble;
  if (drillMm <= 0) throw new HolemakingCamError('INVALID_RIGID_TAP_PARAMS', 'Computed tap drill diameter must be > 0.');
  return drillMm;
}

/** Parabolic L/D-tiered peck schedule with explicit `> 10D` triplet `(1.0D, 0.75, 0.35D)` (`EQ-CAM-017`). */
export function buildParabolicPeckSchedule(
  drillDiameterMm: number, totalDrillDepthMm: number, aspectRatioLd: number, throughSpindleCoolant = false,
): { readonly peckTier: PeckCycleTier; readonly peckDepthsMm: readonly number[] } {
  assertAllPos('INVALID_DRILL_PARAMS', [['drillDiameterMm', drillDiameterMm], ['totalDrillDepthMm', totalDrillDepthMm], ['aspectRatioLd', aspectRatioLd]]);
  if (aspectRatioLd <= 3.0) return { peckTier: 'standard-g81', peckDepthsMm: Object.freeze([totalDrillDepthMm]) };
  const isChipBreak = aspectRatioLd <= 5.0;
  const peckTier: PeckCycleTier = isChipBreak
    ? 'chip-break-g73'
    : aspectRatioLd <= 10.0 ? 'deep-peck-g83' : aspectRatioLd <= 12.0 || throughSpindleCoolant ? 'gundrill-pilot-required-warn' : 'extreme-ld-risk-fail';
  const q1 = (isChipBreak ? 1.5 : 1.0) * drillDiameterMm, decay = isChipBreak ? 0.8 : 0.75, floor = (isChipBreak ? 0.5 : 0.35) * drillDiameterMm;
  const depths: number[] = [];
  let cur = 0, q = q1;
  while (totalDrillDepthMm - cur > 1e-9) {
    cur += Math.min(totalDrillDepthMm - cur, Math.max(floor, q));
    depths.push(cur);
    q *= decay;
  }
  return { peckTier, peckDepthsMm: Object.freeze(depths) };
}

/** Evaluate Kienzle twist-drill torque/power/thrust, Euler buckling, torsional shear & peck schedule (`EQ-CAM-017`). */
export function evaluateDeepHolePeckDrilling(input: DeepHolePeckInput): DeepHolePeckResult {
  const mach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[input.machineId];
  const mat = HIGHSPEED_MATERIAL_KIENZLE_PRESETS[input.materialId];
  const matFactors = HOLEMAKING_MATERIAL_FACTORS_CATALOG[input.materialId];
  const toolMaterialId: HolemakingToolMaterialId = input.toolMaterialId ?? 'carbide-solid';
  const toolMat = HOLEMAKING_TOOL_MATERIAL_CATALOG[toolMaterialId];
  if (mach === undefined || mat === undefined || matFactors === undefined || toolMat === undefined) {
    throw new HolemakingCamError('INVALID_DRILL_PARAMS', 'Unknown machineId, materialId, or toolMaterialId.');
  }
  const drillOverhangMm = input.drillOverhangMm ?? Math.max(input.holeDepthMm + 15, 4 * input.drillDiameterMm);
  const pointAngleDeg = input.pointAngleDeg ?? matFactors.defaultPointAngleDeg;
  const throughBreakoutMarginMm = input.throughBreakoutMarginMm ?? 1.5;
  assertAllPos('INVALID_DRILL_PARAMS', [
    ['drillDiameterMm', input.drillDiameterMm], ['holeDepthMm', input.holeDepthMm],
    ['drillOverhangMm', drillOverhangMm], ['feedPerRevMm', input.feedPerRevMm], ['spindleRpm', input.spindleRpm],
    ...(input.kc11OverrideMpa !== undefined ? [['kc11OverrideMpa', input.kc11OverrideMpa] as const] : []),
    ...(input.chiselFactorOverride !== undefined ? [['chiselFactorOverride', input.chiselFactorOverride] as const] : []),
  ]);
  if (drillOverhangMm < input.holeDepthMm) throw new HolemakingCamError('INVALID_DRILL_PARAMS', 'drillOverhangMm < holeDepthMm.');
  if (!Number.isFinite(pointAngleDeg) || pointAngleDeg < 90 || pointAngleDeg > 170) throw new HolemakingCamError('INVALID_DRILL_PARAMS', 'pointAngleDeg must lie in [90, 170].');
  if (!Number.isFinite(throughBreakoutMarginMm) || throughBreakoutMarginMm < 0) throw new HolemakingCamError('INVALID_DRILL_PARAMS', 'throughBreakoutMarginMm < 0.');

  const halfTipRad = (pointAngleDeg / 2) * DEG_TO_RAD;
  const pointHeightMm = input.drillDiameterMm / (2 * Math.tan(halfTipRad));
  const totalDrillDepthMm = (input.isThroughHole ?? false) ? input.holeDepthMm + pointHeightMm + throughBreakoutMarginMm : input.holeDepthMm;
  const aspectRatioLd = input.holeDepthMm / input.drillDiameterMm;
  const chipThicknessPerLipMm = (input.feedPerRevMm / 2) * Math.sin(halfTipRad);
  const specificCuttingForceMpa = (input.kc11OverrideMpa ?? mat.kc11Mpa) * Math.pow(chipThicknessPerLipMm, -mat.mcExponent);
  const feedRateMmPerMin = input.spindleRpm * input.feedPerRevMm;
  const drillingTorqueNm = (specificCuttingForceMpa * input.feedPerRevMm * input.drillDiameterMm * input.drillDiameterMm) / 8000;
  const cuttingPowerKw = (2 * Math.PI * input.spindleRpm * drillingTorqueNm) / 60000;
  const axialThrustN = (input.chiselFactorOverride ?? matFactors.thrustChiselFactor) * 0.5 * specificCuttingForceMpa * input.feedPerRevMm * input.drillDiameterMm * Math.sin(halfTipRad);
  const coreDiameterMm = toolMat.drillCoreRatio * input.drillDiameterMm;
  const iDrillMm4 = (Math.PI * Math.pow(coreDiameterMm, 4)) / 64;
  const eulerBucklingLoadN = (Math.PI * Math.PI * toolMat.elasticModulusMpa * iDrillMm4) / Math.pow(((input.piloted ?? true) ? 0.7 : 2.0) * drillOverhangMm, 2);
  const bucklingSafetyFactor = eulerBucklingLoadN / axialThrustN;
  const torsionalShearStressMpa = (16 * 1000 * drillingTorqueNm) / (Math.PI * Math.pow(coreDiameterMm, 3));
  const torsionSafetyFactor = toolMat.allowableShearStressMpa / torsionalShearStressMpa;
  const spindlePowerMargin = mach.spindlePowerKw / cuttingPowerKw;
  const spindleTorqueMargin = mach.maxTorqueNm / drillingTorqueNm;

  const { peckTier, peckDepthsMm } = buildParabolicPeckSchedule(input.drillDiameterMm, totalDrillDepthMm, aspectRatioLd, input.throughSpindleCoolant ?? false);
  const peckCount = peckDepthsMm.length;
  const retractDist = peckTier === 'standard-g81'
    ? totalDrillDepthMm + SAFE_CLEARANCE_Z_MM
    : peckTier === 'chip-break-g73'
      ? (peckCount - 1) * 1.5 + totalDrillDepthMm + SAFE_CLEARANCE_Z_MM
      : peckDepthsMm.reduce((sum, z) => sum + 2 * z, 0) + SAFE_CLEARANCE_Z_MM;
  const estimatedCycleTimeSec = (totalDrillDepthMm / feedRateMmPerMin + retractDist / Math.min(mach.maxFeedMmPerMin, 4000)) * 60;

  const status: DrillMechanicsStatus =
    peckTier === 'extreme-ld-risk-fail' ? 'extreme-ld-risk-fail'
      : bucklingSafetyFactor < 1.5 ? 'drill-buckling-fail'
        : torsionSafetyFactor < 1.5 ? 'drill-torsion-fail'
          : cuttingPowerKw > mach.spindlePowerKw || drillingTorqueNm > mach.maxTorqueNm ? 'drill-spindle-overload-fail'
            : bucklingSafetyFactor < 2.2 || torsionSafetyFactor < 2.2 || spindlePowerMargin < 1.25 || spindleTorqueMargin < 1.25 || peckTier === 'gundrill-pilot-required-warn'
              ? 'marginal-drill-warn' : 'ok';

  const warnings: string[] = [];
  if (status !== 'ok') warnings.push(`Deep-hole drill: ${status} (L/D=${fmt(aspectRatioLd, 2)}, SF_b=${fmt(bucklingSafetyFactor, 3)}, SF_t=${fmt(torsionSafetyFactor, 3)}, Md=${fmt(drillingTorqueNm, 3)} N*m).`);
  if (mach.isManualDroOnly) warnings.push('Bridgeport Series I manual DRO mode: follow plain-English peck depth chart.');
  const sourceTag: CamSourceTag = input.kc11OverrideMpa !== undefined || input.chiselFactorOverride !== undefined ? 'owner-calibrated' : 'reference-default';

  return {
    machineId: input.machineId, materialId: input.materialId, toolMaterialId, sourceTag,
    pointAngleDeg, pointHeightMm, totalDrillDepthMm, aspectRatioLd, chipThicknessPerLipMm,
    specificCuttingForceMpa, feedRateMmPerMin, drillingTorqueNm, cuttingPowerKw, axialThrustN,
    coreDiameterMm, eulerBucklingLoadN, bucklingSafetyFactor, torsionalShearStressMpa, torsionSafetyFactor,
    spindlePowerMargin, spindleTorqueMargin, peckTier, peckDepthsMm, peckCount, estimatedCycleTimeSec,
    status, passed: status === 'ok' || status === 'marginal-drill-warn', warnings: Object.freeze(warnings),
  };
}

/** Evaluate rigid-tapping %Thread sizing, torque/shear & blind-hole spindle deceleration overtravel (`EQ-CAM-017`). */
export function evaluateRigidTapping(input: RigidTapInput): RigidTapResult {
  const mach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[input.machineId];
  const mat = HIGHSPEED_MATERIAL_KIENZLE_PRESETS[input.materialId];
  const matFactors = HOLEMAKING_MATERIAL_FACTORS_CATALOG[input.materialId];
  const toolMaterialId: HolemakingToolMaterialId = input.toolMaterialId ?? 'hss-cobalt-m42';
  const toolMat = HOLEMAKING_TOOL_MATERIAL_CATALOG[toolMaterialId];
  const tapStyle: TapStyleKind = input.tapStyle ?? 'cutting-tap';
  const tapChamfer: TapChamferKind = input.tapChamfer ?? 'bottoming';
  if (mach === undefined || mat === undefined || matFactors === undefined || toolMat === undefined) {
    throw new HolemakingCamError('INVALID_RIGID_TAP_PARAMS', 'Unknown machineId, materialId, or toolMaterialId.');
  }
  if (tapChamfer !== 'bottoming' && tapChamfer !== 'plug' && tapChamfer !== 'taper') throw new HolemakingCamError('INVALID_RIGID_TAP_PARAMS', 'Invalid tapChamfer.');
  assertAllPos('INVALID_RIGID_TAP_PARAMS', [
    ['threadDepthMm', input.threadDepthMm], ['holeDepthMm', input.holeDepthMm], ['spindleRpm', input.spindleRpm],
    ...(input.spindleDecelRevPerS2 !== undefined ? [['spindleDecelRevPerS2', input.spindleDecelRevPerS2] as const] : []),
    ...(input.tapTorqueFactorOverride !== undefined ? [['tapTorqueFactorOverride', input.tapTorqueFactorOverride] as const] : []),
  ]);

  const targetThreadPct = input.targetThreadPct ?? (tapStyle === 'forming-tap' ? 65 : 75);
  const recommendedTapDrillMm = computeTapDrillDiameterMm(input.majorDiameterMm, input.pitchMm, tapStyle, targetThreadPct);
  const actualPilotDrillMm = input.actualPilotDrillMm ?? recommendedTapDrillMm;
  if (!Number.isFinite(actualPilotDrillMm) || actualPilotDrillMm <= 0 || actualPilotDrillMm >= input.majorDiameterMm) {
    throw new HolemakingCamError('INVALID_RIGID_TAP_PARAMS', 'actualPilotDrillMm must lie in (0, majorDiameterMm).');
  }

  const hTri = (SQRT3 / 2) * input.pitchMm;
  const hDouble = tapStyle === 'cutting-tap' ? ((3 * SQRT3) / 4) * input.pitchMm : 0.68 * input.pitchMm;
  const actualThreadPct = 100 * ((input.majorDiameterMm - actualPilotDrillMm) / hDouble);
  const synchronizedFeedMmPerMin = input.spindleRpm * input.pitchMm;
  const kTap = input.tapTorqueFactorOverride ?? (tapStyle === 'cutting-tap' ? matFactors.cuttingTapTorqueFactor : matFactors.formingTapTorqueFactor);
  const tapTorqueNm = kTap * mat.kc11Mpa * ((input.majorDiameterMm * input.pitchMm * input.pitchMm) / 4000) * Math.pow(Math.max(1, actualThreadPct) / 75, 1.65);
  const tapPowerKw = (2 * Math.PI * input.spindleRpm * tapTorqueNm) / 60000;
  const tapCoreDiameterMm = (tapStyle === 'cutting-tap' ? 0.72 : 0.92) * (input.majorDiameterMm - 1.25 * hTri);
  const tapShearStressMpa = (16 * 1000 * tapTorqueNm) / (Math.PI * Math.pow(tapCoreDiameterMm, 3));
  const tapShearSafetyFactor = toolMat.allowableShearStressMpa / tapShearStressMpa;
  const chamferLengthMm = (tapChamfer === 'bottoming' ? 2 : tapChamfer === 'plug' ? 4 : 8) * input.pitchMm;
  const spindleDecelRevPerS2 = input.spindleDecelRevPerS2 ?? MACHINE_SPINDLE_DECEL_REV_PER_S2[input.machineId];
  const spindleStopTimeSec = input.spindleRpm / (60 * spindleDecelRevPerS2);
  const overtravelRevolutions = (input.spindleRpm * input.spindleRpm) / (7200 * spindleDecelRevPerS2);
  const overtravelDepthMm = overtravelRevolutions * input.pitchMm;
  const chipClearanceReqMm = (tapStyle === 'forming-tap' ? 0.5 : 1.5) * input.pitchMm;
  const isBlindHole = input.isBlindHole ?? true;
  const minSafeBlindHoleDepthMm = input.threadDepthMm + chamferLengthMm + overtravelDepthMm + chipClearanceReqMm;
  const bottomClearanceMm = isBlindHole ? input.holeDepthMm - (input.threadDepthMm + chamferLengthMm + overtravelDepthMm) : null;

  const status: RigidTapStatus =
    actualThreadPct > (tapStyle === 'cutting-tap' ? 85 : 80) + 1e-12 ? 'tap-drill-undersize-seizure-fail'
      : actualThreadPct < 50 - 1e-12 ? 'tap-drill-oversize-strip-fail'
        : isBlindHole && (bottomClearanceMm as number) < 0 ? 'blind-bottom-crash-fail'
          : tapShearSafetyFactor < 1.5 ? 'tap-torsion-fail'
            : tapTorqueNm > mach.maxTorqueNm || tapPowerKw > mach.spindlePowerKw ? 'tap-spindle-overload-fail'
              : mach.isManualDroOnly ? 'manual-mill-no-rigid-tap-warn'
                : tapShearSafetyFactor < 2.0 || (isBlindHole && (bottomClearanceMm as number) < chipClearanceReqMm) ? 'marginal-tap-warn' : 'ok';

  const warnings: string[] = [];
  if (status !== 'ok') warnings.push(`Rigid-tap: ${status} (%Thread=${fmt(actualThreadPct, 2)}%, M_tap=${fmt(tapTorqueNm, 3)} N*m, SF_s=${fmt(tapShearSafetyFactor, 3)}, c_bot=${bottomClearanceMm === null ? 'thru' : fmt(bottomClearanceMm, 3)} mm).`);
  const sourceTag: CamSourceTag = input.spindleDecelRevPerS2 !== undefined || input.tapTorqueFactorOverride !== undefined ? 'owner-calibrated' : 'reference-default';

  return {
    machineId: input.machineId, materialId: input.materialId, toolMaterialId, sourceTag,
    isManualDroOnly: mach.isManualDroOnly, rigidTapSupported: !mach.isManualDroOnly, tapStyle, tapChamfer,
    recommendedTapDrillMm, actualPilotDrillMm, actualThreadPct, synchronizedFeedMmPerMin,
    tapTorqueNm, tapPowerKw, tapCoreDiameterMm, tapShearStressMpa, tapShearSafetyFactor,
    chamferLengthMm, spindleDecelRevPerS2, spindleStopTimeSec, overtravelRevolutions, overtravelDepthMm,
    chipClearanceReqMm, bottomClearanceMm, minSafeBlindHoleDepthMm, status,
    passed: status === 'ok' || status === 'manual-mill-no-rigid-tap-warn' || status === 'marginal-tap-warn',
    warnings: Object.freeze(warnings),
  };
}

/** Build 1:1 `machining` (`<= 1e-4 mm`) 2D cross-section schematic for deep-hole drilling & rigid-tapping overtravel. */
export function buildHolemakingSchematic2D(
  drillResult: DeepHolePeckResult | null, tapResult: RigidTapResult | null, majorDiameterMm?: number,
): Export2DDocument {
  if (drillResult === null && tapResult === null) throw new HolemakingCamError('INVALID_HOLEMAKING_WORKBENCH_PARAMS', 'drillResult or tapResult required.');
  const drillNom = drillResult ? drillResult.coreDiameterMm / HOLEMAKING_TOOL_MATERIAL_CATALOG[drillResult.toolMaterialId].drillCoreRatio : 10;
  const dNom = majorDiameterMm ?? (tapResult ? Math.max(tapResult.actualPilotDrillMm, tapResult.recommendedTapDrillMm) / 0.85 : drillNom);
  const dBlock = Math.max(20.0, 2.5 * dNom);
  const lHole = drillResult !== null
    ? drillResult.totalDrillDepthMm
    : tapResult!.bottomClearanceMm !== null
      ? tapResult!.minSafeBlindHoleDepthMm - tapResult!.chipClearanceReqMm + tapResult!.bottomClearanceMm
      : tapResult!.minSafeBlindHoleDepthMm;
  const hBlock = Math.max(lHole + 5.0, (tapResult !== null ? tapResult.minSafeBlindHoleDepthMm : lHole) + 2.0);
  const dDrill = tapResult !== null ? tapResult.actualPilotDrillMm : drillNom;
  const hPoint = drillResult !== null ? drillResult.pointHeightMm : dDrill / (2 * Math.tan(59 * DEG_TO_RAD));
  const yShoulder = -Math.max(0, lHole - hPoint);
  const blockPoly: Vec2[] = [[-dBlock / 2, -hBlock], [dBlock / 2, -hBlock], [dBlock / 2, 0], [-dBlock / 2, 0]];
  const holePoly: Vec2[] = yShoulder < -1e-9
    ? [[-dDrill / 2, 0], [-dDrill / 2, yShoulder], [0, -lHole], [dDrill / 2, yShoulder], [dDrill / 2, 0]]
    : [[-dDrill / 2, 0], [0, -lHole], [dDrill / 2, 0]];
  const cutContours: Contour2D[] = [
    polygonToContour2D('holemaking-workpiece-block', ensurePolygonWinding(blockPoly, true), 'outer', 0),
    polygonToContour2D('holemaking-drill-cavity', ensurePolygonWinding(holePoly, true), 'hole', 1, 'holemaking-workpiece-block'),
  ];
  const constructionContours: Contour2D[] = [];
  if (tapResult !== null) {
    const yOver = -(tapResult.minSafeBlindHoleDepthMm - tapResult.chipClearanceReqMm);
    const yChamfer = yOver + tapResult.overtravelDepthMm, yThread = yChamfer + tapResult.chamferLengthMm;
    constructionContours.push(
      lineContour('tap-full-thread-datum', -dBlock / 2, yThread, dBlock / 2, yThread),
      lineContour('tap-chamfer-datum', -dBlock / 2, yChamfer, dBlock / 2, yChamfer),
      lineContour('tap-overtravel-datum', -dBlock / 2, yOver, dBlock / 2, yOver),
    );
  }
  if (drillResult !== null) {
    drillResult.peckDepthsMm.slice(0, 6).forEach((z, i) => constructionContours.push(lineContour(`drill-peck-${String(i + 1)}`, -dDrill / 2, -z, dDrill / 2, -z)));
  }
  const layers: Layer2D[] = [
    { operation: 'cut', name: 'holemaking-section-cut', contours: cutContours },
    { operation: 'construction', name: 'holemaking-section-construction', contours: constructionContours },
  ];
  return { name: 'cam-holemaking-section-schematic', precisionProfile: 'machining', units: 'mm', bounds: computeDocumentBounds(layers, 1e-4), layers };
}

function shiftContourX(contour: Contour2D, dx: number): Contour2D {
  const curves: Curve2D[] = contour.curves.map((c): Curve2D =>
    c.kind === 'line' ? { kind: 'line', start: [c.start[0] + dx, c.start[1]], end: [c.end[0] + dx, c.end[1]] } : c,
  );
  return { ...contour, id: `shifted-${contour.id}`, ...(contour.parentContourId !== undefined ? { parentContourId: `shifted-${contour.parentContourId}` } : {}), curves };
}

function buildDrillTapOverlay(drill: DeepHolePeckResult | null, tap: RigidTapResult | null, xOff: number): HolemakingOverlaySegments {
  const rapid: number[] = [], cut: number[] = [];
  const zMax = Math.max(drill?.totalDrillDepthMm ?? 0, tap ? tap.minSafeBlindHoleDepthMm - tap.chipClearanceReqMm : 0, 5);
  const push = (arr: number[], a: Vec3, b: Vec3): void => { arr.push(a[0], a[1], a[2], b[0], b[1], b[2]); };
  push(rapid, [xOff, 0, SAFE_CLEARANCE_Z_MM], [xOff, 0, 0]);
  if (drill !== null) {
    let prevZ = 0;
    for (const zDepth of drill.peckDepthsMm.slice(0, 12)) { push(cut, [xOff, 0, prevZ], [xOff, 0, -zDepth]); push(rapid, [xOff, 0, -zDepth], [xOff, 0, 1]); prevZ = -zDepth; }
    push(rapid, [xOff, 0, 1], [xOff, 0, SAFE_CLEARANCE_Z_MM]);
  }
  if (tap !== null) {
    const zTap = -(tap.minSafeBlindHoleDepthMm - tap.chipClearanceReqMm);
    push(rapid, [xOff, 0, SAFE_CLEARANCE_Z_MM], [xOff, 0, 0]); push(cut, [xOff, 0, 0], [xOff, 0, zTap]); push(cut, [xOff, 0, zTap], [xOff, 0, 0]); push(rapid, [xOff, 0, 0], [xOff, 0, SAFE_CLEARANCE_Z_MM]);
  }
  return { rapidSegments: rapid, cutSegments: cut, boundingBox: { min: [xOff, 0, -zMax], max: [xOff, 0, SAFE_CLEARANCE_Z_MM] } };
}

/** Deterministic LF-only Markdown report for `EQ-CAM-017` deep-hole drilling & rigid tapping (`K-08 3x`). */
export function renderDeepHoleAndTapMarkdown(drill: DeepHolePeckResult | null, tap: RigidTapResult | null): string {
  const lines = ['# Deep-Hole Peck-Drilling & Rigid-Tapping Mechanics Sheet (EQ-CAM-017)', ''];
  if (drill !== null) lines.push(`## Deep-Hole Twist Drilling (\`${drill.status}\`, ${drill.passed ? 'PASS' : 'FAIL'})`, `- **Machine/Material/Tool/Source:** \`${drill.machineId}\` / \`${drill.materialId}\` / \`${drill.toolMaterialId}\` / \`${drill.sourceTag}\``, `- **Depth / L/D / Pecks:** ${fmt(drill.totalDrillDepthMm, 4)} mm / ${fmt(drill.aspectRatioLd, 3)} / ${String(drill.peckCount)} (\`${drill.peckTier}\`)`, `- **Torque / Thrust / SF_b / SF_t:** ${fmt(drill.drillingTorqueNm, 4)} N*m / ${fmt(drill.axialThrustN, 3)} N / ${fmt(drill.bucklingSafetyFactor, 4)} / ${fmt(drill.torsionSafetyFactor, 4)}`, '');
  if (tap !== null) lines.push(`## Rigid Tapping (\`${tap.status}\`, ${tap.passed ? 'PASS' : 'FAIL'})`, `- **Machine/Material/Style/Source:** \`${tap.machineId}\` / \`${tap.materialId}\` / \`${tap.tapStyle}\` (\`${tap.tapChamfer}\`) / \`${tap.sourceTag}\``, `- **Tap Drill (Rec/Act) / %Thread:** ${fmt(tap.recommendedTapDrillMm, 4)} / ${fmt(tap.actualPilotDrillMm, 4)} mm / ${fmt(tap.actualThreadPct, 3)}%`, `- **Torque / Shear SF / Overtravel / Clear:** ${fmt(tap.tapTorqueNm, 4)} N*m / ${fmt(tap.tapShearSafetyFactor, 4)} / ${fmt(tap.overtravelDepthMm, 4)} mm / ${tap.bottomClearanceMm === null ? 'through' : `${fmt(tap.bottomClearanceMm, 4)} mm`}`, '');
  return lines.join('\n');
}

/** Deterministic LF-only JSON serializer for `EQ-CAM-017` (`K-08 3x`). */
export function serializeDeepHoleAndTapJson(drill: DeepHolePeckResult | null, tap: RigidTapResult | null): string { return JSON.stringify({ drill, tap }, null, 2); }

/** Deterministic LF-only Markdown report for the unified holemaking workbench (`K-08 3x`). */
export function renderHolemakingWorkbenchMarkdown(result: HolemakingWorkbenchResult): string {
  const parts = [`# SJ Cad Holemaking, Thread-Milling & Rigid-Tapping Workbench (\`${result.mode}\`)`, '', `- **Machine:** \`${result.machineId}\` | **Material:** \`${result.materialId}\` | **Source:** \`${result.sourceTag}\` | **All Passed:** ${result.allPassed ? 'PASS' : 'FAIL'}`, ''];
  if (result.threadMill !== null) parts.push(renderThreadMillMarkdown(result.threadMill), '');
  if (result.drill !== null || result.rigidTap !== null) parts.push(renderDeepHoleAndTapMarkdown(result.drill, result.rigidTap));
  return parts.join('\n');
}

/** Deterministic LF-only JSON serializer for the unified holemaking workbench (`K-08 3x`). */
export function serializeHolemakingWorkbenchJson(result: HolemakingWorkbenchResult): string {
  return JSON.stringify({ mode: result.mode, machineId: result.machineId, materialId: result.materialId, sourceTag: result.sourceTag, isManualDroOnly: result.isManualDroOnly, threadMill: result.threadMill, drill: result.drill, rigidTap: result.rigidTap, fileExtension: result.fileExtension, filename: result.filename, forbiddenCncTokenCount: result.forbiddenCncTokenCount, allPassed: result.allPassed, warnings: result.warnings }, null, 2);
}

const PECK_PLAIN: Readonly<Record<PeckCycleTier, string>> = Object.freeze({
  'standard-g81': 'single-pass drill feed', 'chip-break-g73': 'chip-break peck schedule',
  'deep-peck-g83': 'deep-hole full-retract peck schedule', 'gundrill-pilot-required-warn': 'piloted deep-hole peck schedule',
  'extreme-ld-risk-fail': 'extreme depth-to-diameter peck warning',
});

/** Unified Wave 34 Holemaking Workbench orchestrating `EQ-CAM-016` + `EQ-CAM-017` + 1:1 SVG/DXF + NC/DRO. */
export function buildHolemakingWorkbench(input: HolemakingWorkbenchInput): HolemakingWorkbenchResult {
  if (input.mode !== 'thread-mill-only' && input.mode !== 'drill-and-tap-only' && input.mode !== 'full-holemaking-workbench') {
    throw new HolemakingCamError('INVALID_HOLEMAKING_WORKBENCH_PARAMS', 'Unknown holemaking workbench mode.');
  }
  const preset = THREAD_MILL_STANDARD_CATALOG[input.threadPresetId ?? 'M10x1.5'];
  if (preset === undefined) throw new HolemakingCamError('INVALID_HOLEMAKING_WORKBENCH_PARAMS', 'Unknown threadPresetId.');
  const tmInput: ThreadMillKinematicsInput = input.threadMill
    ? { ...input.threadMill, outputUnits: input.threadMill.outputUnits ?? input.outputUnits }
    : {
      majorDiameterMm: preset.majorDiameterMm, pitchMm: preset.pitchMm, profileAngleDeg: preset.profileAngleDeg,
      side: 'internal', handedness: 'right', cutterDiameterMm: preset.defaultCutterDiameterMm,
      neckDiameterMm: preset.id === 'M10x1.5' ? 4.0 : 0.65 * preset.defaultCutterDiameterMm, fluteCount: 3, cutterStyle: 'multi-form',
      threadLengthMm: 1.5 * preset.majorDiameterMm, overallStickoutMm: preset.id === 'M10x1.5' ? 26 : Math.max(1.5 * preset.majorDiameterMm + 10, 28),
      radialPasses: 2, springPasses: 1, spindleRpm: 4500, targetChipLoadMm: 0.03, materialId: 'al-6061-t6',
      machineId: 'haas-mini-mill', applyCenterlineFeedComp: true, pitchDiameterTolMm: preset.defaultPitchTolMm, outputUnits: input.outputUnits,
    };
  const drInput: DeepHolePeckInput = input.drill ?? {
    drillDiameterMm: preset.id === 'M10x1.5' ? 8.5 : computeTapDrillDiameterMm(preset.majorDiameterMm, preset.pitchMm, 'cutting-tap', 75),
    holeDepthMm: 25, drillOverhangMm: 45, feedPerRevMm: 0.15, spindleRpm: 3500, materialId: 'al-6061-t6', machineId: 'haas-mini-mill', toolMaterialId: 'carbide-solid',
  };
  const tapInput: RigidTapInput = input.rigidTap ?? {
    majorDiameterMm: preset.majorDiameterMm, pitchMm: preset.pitchMm, tapStyle: 'cutting-tap', tapChamfer: 'bottoming',
    targetThreadPct: 75, threadDepthMm: 1.5 * preset.majorDiameterMm, holeDepthMm: Math.max(22, 1.5 * preset.majorDiameterMm + 7),
    isBlindHole: true, spindleRpm: 600, materialId: 'al-6061-t6', machineId: 'haas-mini-mill', toolMaterialId: 'hss-cobalt-m42',
  };

  const threadMill = input.mode !== 'drill-and-tap-only' ? evaluateThreadMillKinematics(tmInput) : null;
  const drill = input.mode !== 'thread-mill-only' ? evaluateDeepHolePeckDrilling(drInput) : null;
  const rigidTap = input.mode !== 'thread-mill-only' ? evaluateRigidTapping(tapInput) : null;
  const machineId = threadMill?.machineId ?? rigidTap?.machineId ?? drill!.machineId;
  const materialId = threadMill?.materialId ?? rigidTap?.materialId ?? drill!.materialId;
  const isManualDroOnly = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[machineId].isManualDroOnly;
  const sourceTag: CamSourceTag =
    threadMill?.sourceTag === 'owner-calibrated' || drill?.sourceTag === 'owner-calibrated' || rigidTap?.sourceTag === 'owner-calibrated'
      ? 'owner-calibrated' : 'reference-default';

  let schematic2D: Export2DDocument, segments: HolemakingOverlaySegments;
  if (input.mode === 'thread-mill-only') {
    schematic2D = buildThreadMillSchematic2D(tmInput, threadMill!);
    segments = buildThreadMillOverlaySegments(tmInput, threadMill!);
  } else if (input.mode === 'drill-and-tap-only') {
    schematic2D = buildHolemakingSchematic2D(drill, rigidTap, tapInput.majorDiameterMm);
    segments = buildDrillTapOverlay(drill, rigidTap, 0);
  } else {
    const tmDoc = buildThreadMillSchematic2D(tmInput, threadMill!), dtDoc = buildHolemakingSchematic2D(drill, rigidTap, tapInput.majorDiameterMm);
    const dx = tmDoc.bounds.max[0] + 6.0 - dtDoc.bounds.min[0];
    const layers: Layer2D[] = [
      { operation: 'cut', name: 'workbench-cut', contours: [...tmDoc.layers[0]!.contours, ...dtDoc.layers[0]!.contours.map((c) => shiftContourX(c, dx))] },
      { operation: 'construction', name: 'workbench-construction', contours: [...tmDoc.layers[1]!.contours, ...dtDoc.layers[1]!.contours.map((c) => shiftContourX(c, dx))] },
    ];
    schematic2D = { name: 'cam-holemaking-workbench-schematic', precisionProfile: 'machining', units: 'mm', bounds: computeDocumentBounds(layers, 1e-4), layers };
    const tmSeg = buildThreadMillOverlaySegments(tmInput, threadMill!), dtSeg = buildDrillTapOverlay(drill, rigidTap, tmInput.majorDiameterMm + 8.0);
    segments = {
      rapidSegments: [...tmSeg.rapidSegments, ...dtSeg.rapidSegments], cutSegments: [...tmSeg.cutSegments, ...dtSeg.cutSegments],
      boundingBox: {
        min: [Math.min(tmSeg.boundingBox.min[0], dtSeg.boundingBox.min[0]), Math.min(tmSeg.boundingBox.min[1], dtSeg.boundingBox.min[1]), Math.min(tmSeg.boundingBox.min[2], dtSeg.boundingBox.min[2])],
        max: [Math.max(tmSeg.boundingBox.max[0], dtSeg.boundingBox.max[0]), Math.max(tmSeg.boundingBox.max[1], dtSeg.boundingBox.max[1]), Math.max(tmSeg.boundingBox.max[2], dtSeg.boundingBox.max[2])],
      },
    };
  }

  const schematicSvg = exportToSvg(schematic2D, { palette: 'lightburn-default', marginMm: 2.0, strokeWidthMm: 0.08, includeConstruction: true }).content;
  const schematicDxf = exportToDxf(schematic2D, { version: 'AC1015', includeConstruction: true, outputUnits: 'mm' }).content;
  let ncSnippet: string, fileExtension: '.nc' | '.ngc' | '.md', filename: string;
  const units = input.outputUnits ?? 'mm', scale = units === 'in' ? 1 / MM_PER_INCH : 1, dec = units === 'in' ? 4 : 3;

  if (input.mode === 'thread-mill-only') {
    const out = emitThreadMillNcOrDroSnippet(tmInput, threadMill!);
    ncSnippet = out.code; fileExtension = out.fileExtension; filename = out.filename;
  } else if (isManualDroOnly) {
    const lines = ['# Bridgeport Series I Manual Holemaking & 3-Wire Inspection DRO Sheet', '', '- **Policy:** Manual digital readout only; zero numerical control motion codes emitted.'];
    if (drill !== null) lines.push(`- **Peck-Drill Schedule:** ${PECK_PLAIN[drill.peckTier]}, depth ${fmt(drill.totalDrillDepthMm, 3)} mm, ${String(drill.peckCount)} pecks, first peck ${fmt(drill.peckDepthsMm[0]!, 3)} mm, feed ${fmt(drill.feedRateMmPerMin, 2)} mm/min.`);
    if (rigidTap !== null) lines.push(`- **Manual Hand-Tap Guidance:** rigid tapping unavailable on knee mill; use tap drill ${fmt(rigidTap.recommendedTapDrillMm, 4)} mm, hand-tap ${fmt(tapInput.threadDepthMm, 3)} mm deep (min blind hole ${fmt(rigidTap.minSafeBlindHoleDepthMm, 3)} mm).`);
    if (threadMill !== null) lines.push(`- **Helical Thread-Mill / 3-Wire Inspection:** over-wires ${fmt(threadMill.threeWire.measurementOverWiresMm, 4)} mm using ${fmt(threadMill.threeWire.wireDiameterUsedMm, 4)} mm wires.`);
    ncSnippet = lines.join('\n'); fileExtension = '.md'; filename = 'holemaking-bridgeport-dro.md';
  } else {
    const isHaas = machineId === 'haas-mini-mill';
    const zSafe = fmt(SAFE_CLEARANCE_Z_MM * scale, dec);
    const blk = (...words: readonly string[]): string => words.join(' ');
    const lines = [
      ...(isHaas ? ['%', 'O9202 (SJ CAD HOLEMAKING WORKBENCH - HAAS NGC)'] : ['(SJ CAD HOLEMAKING WORKBENCH - TORMACH PATHPILOT)']),
      `(${OR08_DEFAULT_OWNER_NOTE})`, blk('G90', 'G94', 'G17', units === 'in' ? 'G20' : 'G21', 'G40', 'G49', 'G80'),
    ];
    if (drill !== null) {
      const cyc = drill.peckTier === 'standard-g81' ? 'G81' : drill.peckTier === 'chip-break-g73' ? 'G73' : 'G83';
      lines.push(isHaas ? 'T1 M06' : 'T1 M06 G43 H01', blk(`S${String(Math.round(drInput.spindleRpm))}`, 'M03'), blk('G54', 'G00', 'X0.000', 'Y0.000'), isHaas ? blk('G43', 'H01', `Z${zSafe}`) : blk('G00', `Z${zSafe}`), blk(cyc, 'G98', 'X0.000', 'Y0.000', `Z${fmt(-drill.totalDrillDepthMm * scale, dec)}`, `R${fmt(2.0 * scale, dec)}`, ...(cyc === 'G81' ? [] : [`Q${fmt(drill.peckDepthsMm[0]! * scale, dec)}`]), `F${fmt(drill.feedRateMmPerMin * scale, 1)}`), 'G80');
    }
    if (rigidTap !== null) {
      lines.push('M05', isHaas ? 'T3 M06' : 'T3 M06 G43 H03', blk(`S${String(Math.round(tapInput.spindleRpm))}`, 'M03'), blk('G54', 'G00', 'X0.000', 'Y0.000'), isHaas ? blk('G43', 'H03', `Z${zSafe}`) : blk('G00', `Z${zSafe}`), ...(isHaas ? [blk('M29', `S${String(Math.round(tapInput.spindleRpm))}`)] : []), blk('G84', 'G98', 'X0.000', 'Y0.000', `Z${fmt(-tapInput.threadDepthMm * scale, dec)}`, `R${fmt(2.0 * scale, dec)}`, `F${fmt(rigidTap.synchronizedFeedMmPerMin * scale, 2)}`), 'G80');
    }
    if (threadMill !== null) lines.push('(--- HELICAL THREAD MILL PASSES ---)', emitThreadMillNcOrDroSnippet(tmInput, threadMill, true).code);
    lines.push(...(threadMill?.side === 'external' ? [] : [blk('G00', `Z${zSafe}`)]), 'M05', isHaas ? 'G53 G00 Z0.' : 'G53 G0 Z0.', 'M30', ...(isHaas ? ['%'] : []));
    ncSnippet = lines.join('\n'); fileExtension = isHaas ? '.nc' : '.ngc'; filename = isHaas ? 'holemaking-haas-ngc.nc' : 'holemaking-pathpilot.ngc';
  }

  const forbiddenCncTokenCount = findForbiddenCncCodeTokens(ncSnippet).length;
  const allPassed = (threadMill?.passed ?? true) && (drill?.passed ?? true) && (rigidTap?.passed ?? true);
  const warnings = Object.freeze([...(threadMill?.warnings ?? []), ...(drill?.warnings ?? []), ...(rigidTap?.warnings ?? [])]);
  const shell: HolemakingWorkbenchResult = {
    mode: input.mode, machineId, materialId, sourceTag, isManualDroOnly, threadMill, drill, rigidTap,
    schematic2D, schematicSvg, schematicDxf, segments, ncSnippet, fileExtension, filename,
    forbiddenCncTokenCount, allPassed, warnings, calculationSheetMarkdown: '', reportJson: '',
  };
  return { ...shell, calculationSheetMarkdown: renderHolemakingWorkbenchMarkdown(shell), reportJson: serializeHolemakingWorkbenchJson(shell) };
}
