/**
 * Headless Helical Thread-Milling Kinematics, Centerline Feed Compensation,
 * Constant-Chip-Area Multi-Pass Allocation, Shank Deflection & 3-Wire Inspection (`EQ-CAM-016`).
 * Pure IEEE-754 TypeScript (`mm` Z-up, 0 DOM/Three.js/OCCT imports, `OR-04` Bridgeport DRO guard).
 */

import type { BoundingBox, Vec2, Vec3 } from '@sjcad/kernel';
import {
  computeDocumentBounds, ensurePolygonWinding, findForbiddenCncCodeTokens, polygonToContour2D,
  type Contour2D, type Export2DDocument, type Layer2D,
} from '@sjcad/interchange';
import type { CamMaterialPresetId, CamSourceTag } from '../library/tool-library.js';
import {
  HIGHSPEED_MACHINE_DYNAMICS_PRESETS, HIGHSPEED_MATERIAL_KIENZLE_PRESETS, type HighSpeedMachineId,
} from '../highspeed/trochoidal-slot-rctf.js';
import { ENDMILL_SUBSTRATE_PROPERTIES } from '../highspeed/deflection-and-chatter-sld.js';
import { OR08_DEFAULT_OWNER_NOTE } from '../posts/dialects.js';

export type HolemakingErrorCode =
  | 'INVALID_THREAD_MILL_PARAMS' | 'INVALID_DRILL_PARAMS'
  | 'INVALID_RIGID_TAP_PARAMS' | 'INVALID_HOLEMAKING_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 34 helical thread-milling, peck-drilling & rigid-tapping validation. */
export class HolemakingCamError extends RangeError {
  readonly code: HolemakingErrorCode;
  constructor(code: HolemakingErrorCode, message: string) {
    super(message);
    this.name = 'HolemakingCamError';
    this.code = code;
  }
}

export type ThreadSideKind = 'internal' | 'external';
export type ThreadHandednessKind = 'right' | 'left';
export type ThreadMillCutterStyle = 'single-form' | 'multi-form';
export type ThreadStandardPresetId =
  | 'M2x0.4-horology' | 'M6x1.0' | 'M8x1.25' | 'M10x1.5' | 'M12x1.75' | 'UNC-1/4-20' | 'UNF-3/8-24';
export type ThreadMillClearanceStatus =
  | 'ok' | 'tight-cutter-clearance-warn' | 'steep-helix-ramp-warn'
  | 'steep-helix-ramp-fail' | 'cutter-entry-collision-fail';
export type ThreadMillFeedStatus = 'ok' | 'feed-clamped-warn' | 'edge-rubbing-warn' | 'edge-chip-overload-fail';
export type ThreadMillDeflectionStatus =
  | 'ok' | 'marginal-pitch-tol-warn' | 'thread-deflection-fail' | 'wire-size-out-of-range-fail';

export interface ThreadStandardSpec {
  readonly id: ThreadStandardPresetId; readonly label: string; readonly majorDiameterMm: number;
  readonly pitchMm: number; readonly profileAngleDeg: number; readonly defaultCutterDiameterMm: number;
  readonly defaultPitchTolMm: number; readonly sourceTag: 'reference-default';
}

/** Zero-init-deref ISO 68-1 / ASME B1.1 thread standard presets (Wave 35 `W35-R1a` ready). */
export const THREAD_MILL_STANDARD_CATALOG: Readonly<
  Record<ThreadStandardPresetId, ThreadStandardSpec>
> = Object.freeze({
  'M2x0.4-horology': Object.freeze({ id: 'M2x0.4-horology', label: 'ISO M2x0.4 Horology Case Screw', majorDiameterMm: 2.0, pitchMm: 0.4, profileAngleDeg: 60, defaultCutterDiameterMm: 1.2, defaultPitchTolMm: 0.04, sourceTag: 'reference-default' }),
  'M6x1.0': Object.freeze({ id: 'M6x1.0', label: 'ISO M6x1.0 Coarse', majorDiameterMm: 6.0, pitchMm: 1.0, profileAngleDeg: 60, defaultCutterDiameterMm: 4.0, defaultPitchTolMm: 0.112, sourceTag: 'reference-default' }),
  'M8x1.25': Object.freeze({ id: 'M8x1.25', label: 'ISO M8x1.25 Coarse', majorDiameterMm: 8.0, pitchMm: 1.25, profileAngleDeg: 60, defaultCutterDiameterMm: 5.0, defaultPitchTolMm: 0.118, sourceTag: 'reference-default' }),
  'M10x1.5': Object.freeze({ id: 'M10x1.5', label: 'ISO M10x1.5 Coarse', majorDiameterMm: 10.0, pitchMm: 1.5, profileAngleDeg: 60, defaultCutterDiameterMm: 6.0, defaultPitchTolMm: 0.15, sourceTag: 'reference-default' }),
  'M12x1.75': Object.freeze({ id: 'M12x1.75', label: 'ISO M12x1.75 Coarse', majorDiameterMm: 12.0, pitchMm: 1.75, profileAngleDeg: 60, defaultCutterDiameterMm: 8.0, defaultPitchTolMm: 0.15, sourceTag: 'reference-default' }),
  'UNC-1/4-20': Object.freeze({ id: 'UNC-1/4-20', label: 'ASME UNC 1/4-20', majorDiameterMm: 6.35, pitchMm: 25.4 / 20, profileAngleDeg: 60, defaultCutterDiameterMm: 4.0, defaultPitchTolMm: 0.125, sourceTag: 'reference-default' }),
  'UNF-3/8-24': Object.freeze({ id: 'UNF-3/8-24', label: 'ASME UNF 3/8-24', majorDiameterMm: 9.525, pitchMm: 25.4 / 24, profileAngleDeg: 60, defaultCutterDiameterMm: 6.0, defaultPitchTolMm: 0.125, sourceTag: 'reference-default' }),
});

export interface ThreadMillPassAllocation {
  readonly passIndex: number; readonly cumulativeRadialDepthMm: number;
  readonly deltaRadialDepthMm: number; readonly removedAreaMm2: number; readonly orbitRadiusMm: number;
}

export interface ThreeWireInspectionResult {
  readonly basicPitchDiameterMm: number; readonly bestWireDiameterMm: number;
  readonly minValidWireDiameterMm: number; readonly maxValidWireDiameterMm: number;
  readonly wireDiameterUsedMm: number; readonly wireInRange: boolean; readonly measurementOverWiresMm: number;
}

export interface ThreadMillKinematicsInput {
  readonly majorDiameterMm: number; readonly pitchMm: number; readonly profileAngleDeg?: number | undefined;
  readonly side?: ThreadSideKind | undefined; readonly handedness?: ThreadHandednessKind | undefined;
  readonly cutterDiameterMm: number; readonly neckDiameterMm?: number | undefined;
  readonly fluteCount?: number | undefined; readonly cutterStyle?: ThreadMillCutterStyle | undefined;
  readonly threadLengthMm?: number | undefined; readonly overallStickoutMm?: number | undefined;
  readonly radialPasses?: number | undefined; readonly springPasses?: number | undefined;
  readonly numberOfStarts?: number | undefined; readonly spindleRpm: number; readonly targetChipLoadMm: number;
  readonly materialId: CamMaterialPresetId; readonly machineId: HighSpeedMachineId;
  readonly applyCenterlineFeedComp?: boolean | undefined; readonly pilotBoreDiameterMm?: number | undefined;
  readonly pitchDiameterTolMm?: number | undefined; readonly wireDiameterMm?: number | undefined;
  readonly kc11OverrideMpa?: number | undefined; readonly elasticModulusOverrideMpa?: number | undefined;
  readonly outputUnits?: 'mm' | 'in' | undefined;
}

export interface ThreadMillKinematicsResult {
  readonly machineId: HighSpeedMachineId; readonly materialId: CamMaterialPresetId;
  readonly sourceTag: CamSourceTag; readonly isManualDroOnly: boolean;
  readonly side: ThreadSideKind; readonly handedness: ThreadHandednessKind;
  readonly fundamentalTriangleHeightMm: number; readonly basicPitchDiameterMm: number;
  readonly basicMinorDiameterMm: number; readonly externalRootDiameterMm: number;
  readonly pilotBoreDiameterMm: number | null; readonly radialThreadDepthMm: number;
  readonly orbitPathDiameterMm: number; readonly orbitPathRadiusMm: number;
  readonly entryClearanceMm: number | null; readonly cutterToBoreRatio: number | null;
  readonly helixLeadAngleDeg: number; readonly pitchHelixAngleDeg: number; readonly feedCompFactor: number;
  readonly targetPeripheryFeedMmPerMin: number; readonly programmedCenterlineFeedMmPerMin: number;
  readonly achievedPeripheryFeedMmPerMin: number; readonly achievedEdgeChipLoadMm: number;
  readonly feedClampedToMachine: boolean; readonly surfaceSpeedMPerMin: number;
  readonly totalThreadAreaMm2: number; readonly constantPassAreaMm2: number;
  readonly passes: readonly ThreadMillPassAllocation[]; readonly springPasses: number;
  readonly activeToothCount: number; readonly specificCuttingForceMpa: number;
  readonly peakLateralForceN: number; readonly cuttingPowerKw: number;
  readonly tipDeflectionUm: number; readonly residualDeflectionUm: number; readonly pitchDiameterErrorUm: number;
  readonly threeWire: ThreeWireInspectionResult;
  readonly clearanceStatus: ThreadMillClearanceStatus; readonly feedStatus: ThreadMillFeedStatus;
  readonly deflectionStatus: ThreadMillDeflectionStatus;
  readonly passed: boolean; readonly warnings: readonly string[];
}

const MM_PER_INCH = 25.4;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const SAFE_CLEARANCE_Z_MM = 5.0;
const fmt = (value: number, decimals: number): string => (Math.abs(value) < 1e-12 ? 0 : value).toFixed(decimals);
const clampUnit = (value: number): number => Math.max(-1, Math.min(1, value));
const circleContour = (id: string, cx: number, cy: number, radius: number, role: 'outer' | 'hole' | 'mark' = 'mark', nestingDepth = 0, parentContourId?: string): Contour2D => ({
  id, role, closed: true, nestingDepth, ...(parentContourId !== undefined ? { parentContourId } : {}),
  curves: [{ kind: 'circle', center: [cx, cy], radius }],
});

function assertPos(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', `${label} must be positive finite.`);
}
function assertAllPos(pairs: readonly (readonly [string, number])[]): void {
  for (const [label, value] of pairs) assertPos(label, value);
}
function assertAngle(angleDeg: number): void {
  if (!Number.isFinite(angleDeg) || angleDeg < 55 || angleDeg > 60) throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'profileAngleDeg must lie in [55, 60].');
}
function assertIntRange(label: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', `${label} must be an integer in [${String(min)}, ${String(max)}].`);
}

/** ISO 68-1 / ASME B1.1 fundamental triangle height & basic pitch/minor/external-root diameters. */
export function computeBasicThreadProfile(
  majorDiameterMm: number, pitchMm: number, profileAngleDeg = 60,
): { readonly fundamentalTriangleHeightMm: number; readonly basicPitchDiameterMm: number; readonly basicMinorDiameterMm: number; readonly externalRootDiameterMm: number } {
  assertAllPos([['majorDiameterMm', majorDiameterMm], ['pitchMm', pitchMm]]);
  assertAngle(profileAngleDeg);
  const H = pitchMm / (2 * Math.tan((profileAngleDeg / 2) * DEG_TO_RAD));
  if ((17 / 12) * H >= majorDiameterMm) throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'Thread pitch is too large for majorDiameterMm.');
  return {
    fundamentalTriangleHeightMm: H, basicPitchDiameterMm: majorDiameterMm - 0.75 * H,
    basicMinorDiameterMm: majorDiameterMm - 1.25 * H, externalRootDiameterMm: majorDiameterMm - (17 / 12) * H,
  };
}

/** Constant-chip-area multi-pass radial allocation with exact pass-k centerline orbit radius. */
export function computeConstantAreaThreadMillPasses(
  radialThreadDepthMm: number, radialPasses: number, profileAngleDeg: number, side: ThreadSideKind,
  majorDiameterMm: number, pilotBoreDiameterMm: number | null, cutterDiameterMm: number,
): readonly ThreadMillPassAllocation[] {
  assertAllPos([['radialThreadDepthMm', radialThreadDepthMm], ['majorDiameterMm', majorDiameterMm], ['cutterDiameterMm', cutterDiameterMm]]);
  assertIntRange('radialPasses', radialPasses, 1, 12);
  assertAngle(profileAngleDeg);
  if (side !== 'internal' && side !== 'external') throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'Unknown thread side.');
  if (side === 'internal') {
    if (pilotBoreDiameterMm === null || !Number.isFinite(pilotBoreDiameterMm) || pilotBoreDiameterMm <= 0 || pilotBoreDiameterMm >= majorDiameterMm) {
      throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'Internal passes require pilotBoreDiameterMm in (0, majorDiameterMm).');
    }
    if (cutterDiameterMm >= majorDiameterMm) throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'Internal cutterDiameterMm must be < majorDiameterMm.');
  }
  const tanTheta = Math.tan((profileAngleDeg / 2) * DEG_TO_RAD);
  const passes: ThreadMillPassAllocation[] = [];
  let prev = 0;
  for (let k = 1; k <= radialPasses; k += 1) {
    const cum = radialThreadDepthMm * Math.sqrt(k / radialPasses);
    const orbitRadiusMm = side === 'internal'
      ? (pilotBoreDiameterMm as number) / 2 + cum - cutterDiameterMm / 2
      : majorDiameterMm / 2 - cum + cutterDiameterMm / 2;
    passes.push({ passIndex: k, cumulativeRadialDepthMm: cum, deltaRadialDepthMm: cum - prev, removedAreaMm2: (cum * cum - prev * prev) * tanTheta, orbitRadiusMm });
    prev = cum;
  }
  return Object.freeze(passes);
}

/** Machinery's Handbook 3-wire pitch-diameter inspection with `[0.505P, 1.010P]` wire-size guard. */
export function computeThreeWireMeasurement(
  basicPitchDiameterMm: number, pitchMm: number, profileAngleDeg = 60, wireDiameterMm?: number,
): ThreeWireInspectionResult {
  assertAllPos([['basicPitchDiameterMm', basicPitchDiameterMm], ['pitchMm', pitchMm]]);
  assertAngle(profileAngleDeg);
  if (wireDiameterMm !== undefined) assertPos('wireDiameterMm', wireDiameterMm);
  const halfRad = (profileAngleDeg / 2) * DEG_TO_RAD;
  const H = pitchMm / (2 * Math.tan(halfRad));
  const bestWireDiameterMm = pitchMm / (2 * Math.cos(halfRad));
  const minValidWireDiameterMm = 0.505 * pitchMm;
  const maxValidWireDiameterMm = 1.01 * pitchMm;
  const wireDiameterUsedMm = wireDiameterMm ?? bestWireDiameterMm;
  const wireInRange = wireDiameterUsedMm >= minValidWireDiameterMm - 1e-12 && wireDiameterUsedMm <= maxValidWireDiameterMm + 1e-12;
  const measurementOverWiresMm = basicPitchDiameterMm + wireDiameterUsedMm * (1 + 1 / Math.sin(halfRad)) - H;
  return { basicPitchDiameterMm, bestWireDiameterMm, minValidWireDiameterMm, maxValidWireDiameterMm, wireDiameterUsedMm, wireInRange, measurementOverWiresMm };
}

/** Evaluate full `EQ-CAM-016` helical thread-milling kinematics, feed compensation, deflection & 3-wire inspection. */
export function evaluateThreadMillKinematics(input: ThreadMillKinematicsInput): ThreadMillKinematicsResult {
  const profileAngleDeg = input.profileAngleDeg ?? 60;
  const side: ThreadSideKind = input.side ?? 'internal';
  const handedness: ThreadHandednessKind = input.handedness ?? 'right';
  const cutterStyle: ThreadMillCutterStyle = input.cutterStyle ?? 'multi-form';
  const fluteCount = input.fluteCount ?? 3;
  const radialPasses = input.radialPasses ?? 2;
  const springPasses = input.springPasses ?? 1;
  const numberOfStarts = input.numberOfStarts ?? 1;
  const applyComp = input.applyCenterlineFeedComp ?? true;
  const pitchDiameterTolMm = input.pitchDiameterTolMm ?? 0.15;

  if (side !== 'internal' && side !== 'external') throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'Invalid side.');
  if (handedness !== 'right' && handedness !== 'left') throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'Invalid handedness.');
  if (cutterStyle !== 'single-form' && cutterStyle !== 'multi-form') throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'Invalid cutterStyle.');
  const mach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[input.machineId];
  const mat = HIGHSPEED_MATERIAL_KIENZLE_PRESETS[input.materialId];
  if (mach === undefined || mat === undefined) throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'Unknown machineId or materialId.');

  const profile = computeBasicThreadProfile(input.majorDiameterMm, input.pitchMm, profileAngleDeg);
  const neckDiameterMm = input.neckDiameterMm ?? 0.65 * input.cutterDiameterMm;
  const threadLengthMm = input.threadLengthMm ?? 1.5 * input.majorDiameterMm;
  const overallStickoutMm = input.overallStickoutMm ?? Math.max(threadLengthMm + 10, 28);
  assertAllPos([
    ['cutterDiameterMm', input.cutterDiameterMm], ['neckDiameterMm', neckDiameterMm], ['threadLengthMm', threadLengthMm],
    ['overallStickoutMm', overallStickoutMm], ['spindleRpm', input.spindleRpm], ['targetChipLoadMm', input.targetChipLoadMm],
    ['pitchDiameterTolMm', pitchDiameterTolMm],
  ]);
  if (input.kc11OverrideMpa !== undefined) assertPos('kc11OverrideMpa', input.kc11OverrideMpa);
  if (input.elasticModulusOverrideMpa !== undefined) assertPos('elasticModulusOverrideMpa', input.elasticModulusOverrideMpa);
  if (!Number.isInteger(fluteCount) || fluteCount < 1) throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'fluteCount must be an integer >= 1.');
  assertIntRange('radialPasses', radialPasses, 1, 12);
  assertIntRange('springPasses', springPasses, 0, 6);
  assertIntRange('numberOfStarts', numberOfStarts, 1, 4);
  if (neckDiameterMm > input.cutterDiameterMm) throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'neckDiameterMm > cutterDiameterMm.');
  if (side === 'internal' && input.cutterDiameterMm >= input.majorDiameterMm) throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'Internal cutterDiameterMm >= majorDiameterMm.');
  if (side === 'internal' && overallStickoutMm < threadLengthMm) throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'Internal overallStickoutMm < threadLengthMm.');
  if (input.pilotBoreDiameterMm !== undefined && (!Number.isFinite(input.pilotBoreDiameterMm) || input.pilotBoreDiameterMm <= 0 || input.pilotBoreDiameterMm >= input.majorDiameterMm)) {
    throw new HolemakingCamError('INVALID_THREAD_MILL_PARAMS', 'pilotBoreDiameterMm must lie in (0, majorDiameterMm).');
  }

  const pilotBoreDiameterMm = side === 'internal' ? (input.pilotBoreDiameterMm ?? profile.basicMinorDiameterMm) : null;
  const radialThreadDepthMm = side === 'internal' ? (input.majorDiameterMm - (pilotBoreDiameterMm as number)) / 2 : (17 / 24) * profile.fundamentalTriangleHeightMm;
  const orbitPathDiameterMm = side === 'internal' ? input.majorDiameterMm - input.cutterDiameterMm : profile.externalRootDiameterMm + input.cutterDiameterMm;
  const orbitPathRadiusMm = orbitPathDiameterMm / 2;
  const tipDiameterMm = side === 'internal' ? input.majorDiameterMm : profile.externalRootDiameterMm;
  const entryClearanceMm = side === 'internal' ? (pilotBoreDiameterMm as number) - input.cutterDiameterMm : null;
  const cutterToBoreRatio = side === 'internal' ? input.cutterDiameterMm / (pilotBoreDiameterMm as number) : null;
  const helixLeadAngleDeg = Math.atan((numberOfStarts * input.pitchMm) / (Math.PI * orbitPathDiameterMm)) * RAD_TO_DEG;
  const pitchHelixAngleDeg = Math.atan((numberOfStarts * input.pitchMm) / (Math.PI * profile.basicPitchDiameterMm)) * RAD_TO_DEG;

  const feedCompFactor = orbitPathDiameterMm / tipDiameterMm;
  const targetPeripheryFeedMmPerMin = input.spindleRpm * fluteCount * input.targetChipLoadMm;
  const rawCenterFeed = applyComp ? targetPeripheryFeedMmPerMin * feedCompFactor : targetPeripheryFeedMmPerMin;
  const feedClampedToMachine = rawCenterFeed > mach.maxFeedMmPerMin;
  const programmedCenterlineFeedMmPerMin = Math.min(rawCenterFeed, mach.maxFeedMmPerMin);
  const achievedPeripheryFeedMmPerMin = programmedCenterlineFeedMmPerMin / feedCompFactor;
  const achievedEdgeChipLoadMm = achievedPeripheryFeedMmPerMin / (input.spindleRpm * fluteCount);
  const surfaceSpeedMPerMin = (Math.PI * input.cutterDiameterMm * input.spindleRpm) / 1000;

  const passes = computeConstantAreaThreadMillPasses(radialThreadDepthMm, radialPasses, profileAngleDeg, side, input.majorDiameterMm, pilotBoreDiameterMm, input.cutterDiameterMm);
  const totalThreadAreaMm2 = radialThreadDepthMm * radialThreadDepthMm * Math.tan((profileAngleDeg / 2) * DEG_TO_RAD);
  const constantPassAreaMm2 = totalThreadAreaMm2 / radialPasses;
  const activeToothCount = cutterStyle === 'single-form' ? 1 : Math.max(1, Math.floor(threadLengthMm / input.pitchMm));
  const specificCuttingForceMpa = (input.kc11OverrideMpa ?? mat.kc11Mpa) * Math.pow(Math.max(achievedEdgeChipLoadMm, 0.005), -mat.mcExponent);
  const qCm3PerMin = (activeToothCount * constantPassAreaMm2 * achievedPeripheryFeedMmPerMin) / 1000;
  const cuttingPowerKw = (specificCuttingForceMpa * qCm3PerMin) / 60000;
  const ftMeanN = (specificCuttingForceMpa * qCm3PerMin) / surfaceSpeedMPerMin;
  const thetaE1 = Math.acos(clampUnit(1 - (2 * Math.min(passes[0]!.deltaRadialDepthMm, input.cutterDiameterMm)) / input.cutterDiameterMm));
  const zEng = Math.max(0.15, (fluteCount * thetaE1) / (2 * Math.PI));
  const peakLateralForceN = (ftMeanN / Math.min(1, zEng)) * Math.sqrt(1 + mat.radialForceRatioKr * mat.radialForceRatioKr);
  const elasticModulusMpa = input.elasticModulusOverrideMpa ?? ENDMILL_SUBSTRATE_PROPERTIES.carbide.elasticModulusMpa;
  const iNeckMm4 = (Math.PI * Math.pow(neckDiameterMm, 4)) / 64;
  const tipDeflectionUm = ((peakLateralForceN * Math.pow(overallStickoutMm, 3)) / (3 * elasticModulusMpa * iNeckMm4)) * 1000;
  const residualDeflectionUm = tipDeflectionUm * Math.pow(0.25, springPasses);
  const pitchDiameterErrorUm = 2 * residualDeflectionUm;
  const threeWire = computeThreeWireMeasurement(profile.basicPitchDiameterMm, input.pitchMm, profileAngleDeg, input.wireDiameterMm);

  let clearanceStatus: ThreadMillClearanceStatus = 'ok';
  if (side === 'internal' && (entryClearanceMm as number) <= 0.2) clearanceStatus = 'cutter-entry-collision-fail';
  else if (helixLeadAngleDeg > 20.0) clearanceStatus = 'steep-helix-ramp-fail';
  else if (helixLeadAngleDeg > 12.0) clearanceStatus = 'steep-helix-ramp-warn';
  else if (side === 'internal' && ((entryClearanceMm as number) < 0.8 || (cutterToBoreRatio as number) > 0.8)) clearanceStatus = 'tight-cutter-clearance-warn';

  let feedStatus: ThreadMillFeedStatus = 'ok';
  if (achievedEdgeChipLoadMm > 1.5 * input.targetChipLoadMm + 1e-12) feedStatus = 'edge-chip-overload-fail';
  else if (achievedEdgeChipLoadMm < mat.minChipThicknessMm - 1e-12) feedStatus = 'edge-rubbing-warn';
  else if (feedClampedToMachine) feedStatus = 'feed-clamped-warn';

  const tolUm = pitchDiameterTolMm * 1000;
  let deflectionStatus: ThreadMillDeflectionStatus = 'ok';
  if (!threeWire.wireInRange) deflectionStatus = 'wire-size-out-of-range-fail';
  else if (pitchDiameterErrorUm > tolUm) deflectionStatus = 'thread-deflection-fail';
  else if (pitchDiameterErrorUm > 0.65 * tolUm) deflectionStatus = 'marginal-pitch-tol-warn';

  const warnings: string[] = [];
  if (clearanceStatus !== 'ok') warnings.push(`Clearance/helix: ${clearanceStatus} (entryClr=${entryClearanceMm === null ? 'ext' : fmt(entryClearanceMm, 3)} mm, beta=${fmt(helixLeadAngleDeg, 2)} deg).`);
  if (feedStatus !== 'ok') warnings.push(`Feed compensation: ${feedStatus} (fz_edge=${fmt(achievedEdgeChipLoadMm, 4)} mm, k_feed=${fmt(feedCompFactor, 4)}).`);
  if (deflectionStatus !== 'ok') warnings.push(`Deflection/3-wire: ${deflectionStatus} (d2Err=${fmt(pitchDiameterErrorUm, 2)} um, wireInRange=${String(threeWire.wireInRange)}).`);
  if (mach.isManualDroOnly) warnings.push('Bridgeport Series I manual DRO mode: zero numerical control motion codes emitted.');

  const passed =
    clearanceStatus !== 'cutter-entry-collision-fail' && clearanceStatus !== 'steep-helix-ramp-fail' &&
    feedStatus !== 'edge-chip-overload-fail' && deflectionStatus !== 'thread-deflection-fail' && deflectionStatus !== 'wire-size-out-of-range-fail';
  const sourceTag: CamSourceTag =
    input.kc11OverrideMpa !== undefined || input.elasticModulusOverrideMpa !== undefined ? 'owner-calibrated' : 'reference-default';

  return {
    machineId: input.machineId, materialId: input.materialId, sourceTag, isManualDroOnly: mach.isManualDroOnly,
    side, handedness, ...profile, pilotBoreDiameterMm, radialThreadDepthMm, orbitPathDiameterMm, orbitPathRadiusMm,
    entryClearanceMm, cutterToBoreRatio, helixLeadAngleDeg, pitchHelixAngleDeg, feedCompFactor,
    targetPeripheryFeedMmPerMin, programmedCenterlineFeedMmPerMin, achievedPeripheryFeedMmPerMin,
    achievedEdgeChipLoadMm, feedClampedToMachine, surfaceSpeedMPerMin, totalThreadAreaMm2, constantPassAreaMm2,
    passes, springPasses, activeToothCount, specificCuttingForceMpa, peakLateralForceN, cuttingPowerKw,
    tipDeflectionUm, residualDeflectionUm, pitchDiameterErrorUm, threeWire,
    clearanceStatus, feedStatus, deflectionStatus, passed, warnings: Object.freeze(warnings),
  };
}

/** Build 1:1 `machining` (`<= 1e-4 mm`) 2D SVG/DXF schematic for thread-milling & 3-wire inspection. */
export function buildThreadMillSchematic2D(
  input: ThreadMillKinematicsInput, result?: ThreadMillKinematicsResult,
): Export2DDocument {
  const res = result ?? evaluateThreadMillKinematics(input);
  const rMaj = input.majorDiameterMm / 2;
  const rInner = res.side === 'internal' ? (res.pilotBoreDiameterMm as number) / 2 : res.externalRootDiameterMm / 2;
  const rLeftOuter = res.side === 'internal' ? rMaj : res.orbitPathRadiusMm + input.cutterDiameterMm / 2;
  const x0 = rLeftOuter + 4.0;
  const p = input.pitchMm;
  const vPoly: Vec2[] = [[x0, -rMaj], [x0 + 3 * p, -rMaj], [x0 + 3 * p, rMaj]];
  for (let i = 2; i >= 0; i -= 1) {
    vPoly.push([x0 + (i + 0.875) * p, rMaj], [x0 + (i + 0.5) * p, rMaj - res.radialThreadDepthMm], [x0 + (i + 0.125) * p, rMaj]);
  }
  vPoly.push([x0, rMaj]);

  const cutContours: Contour2D[] = [
    circleContour('thread-major-circle', 0, 0, rMaj, 'outer', 0),
    circleContour('thread-minor-or-root-circle', 0, 0, rInner, 'hole', 1, 'thread-major-circle'),
    ...res.passes.filter((pass) => pass.orbitRadiusMm > 1e-6).map((pass) => circleContour(`thread-orbit-pass-${String(pass.passIndex)}`, 0, 0, pass.orbitRadiusMm)),
    polygonToContour2D('thread-v-section-3pitch', ensurePolygonWinding(vPoly, true), 'outer', 0),
  ];
  const rWire = res.threeWire.wireDiameterUsedMm / 2;
  const yWire = res.threeWire.measurementOverWiresMm / 2 - rWire;
  const constructionContours: Contour2D[] = [
    circleContour('thread-pitch-diameter-ref', 0, 0, res.basicPitchDiameterMm / 2),
    circleContour('thread-mill-cutter-od', res.orbitPathRadiusMm, 0, input.cutterDiameterMm / 2),
    circleContour('three-wire-top-1', x0 + p, yWire, rWire),
    circleContour('three-wire-top-2', x0 + 2 * p, yWire, rWire),
    circleContour('three-wire-bottom-1', x0 + 1.5 * p, -yWire, rWire),
  ];
  const layers: Layer2D[] = [
    { operation: 'cut', name: 'thread-mill-cut', contours: cutContours },
    { operation: 'construction', name: 'thread-mill-construction', contours: constructionContours },
  ];
  return { name: 'cam-thread-mill-schematic', precisionProfile: 'machining', units: 'mm', bounds: computeDocumentBounds(layers, 1e-4), layers };
}

/** Build 3D helical viewport overlay segments (`Float32Array`-ready, `0` extra WebGL draw calls). */
export function buildThreadMillOverlaySegments(
  input: ThreadMillKinematicsInput, result: ThreadMillKinematicsResult,
): { readonly rapidSegments: readonly number[]; readonly cutSegments: readonly number[]; readonly boundingBox: BoundingBox } {
  const rapid: number[] = [];
  const cut: number[] = [];
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const push = (arr: number[], a: Vec3, b: Vec3): void => {
    arr.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    for (const pt of [a, b]) {
      minX = Math.min(minX, pt[0]); minY = Math.min(minY, pt[1]); minZ = Math.min(minZ, pt[2]);
      maxX = Math.max(maxX, pt[0]); maxY = Math.max(maxY, pt[1]); maxZ = Math.max(maxZ, pt[2]);
    }
  };
  const threadLen = input.threadLengthMm ?? 1.5 * input.majorDiameterMm;
  const isCcwUp = (result.side === 'internal' && result.handedness === 'right') || (result.side === 'external' && result.handedness === 'left');
  const zStart = isCcwUp ? -threadLen : 0;
  const dirZ = isCcwUp ? 1 : -1;
  const turns = Math.min(3, Math.max(1, Math.round(threadLen / input.pitchMm)));
  const steps = turns * 18;
  const isExt = result.side === 'external';
  let prev: Vec3 = [isExt ? Math.max(0.05, result.passes[0]!.orbitRadiusMm) + 2.0 : 0, 0, SAFE_CLEARANCE_Z_MM];
  for (const pass of result.passes) {
    const r = Math.max(0.05, pass.orbitRadiusMm);
    const xSafe = isExt ? r + 2.0 : 0;
    if (isExt && prev[0] !== xSafe) {
      push(rapid, prev, [xSafe, 0, SAFE_CLEARANCE_Z_MM]);
      prev = [xSafe, 0, SAFE_CLEARANCE_Z_MM];
    }
    push(rapid, prev, [xSafe, 0, zStart]);
    push(rapid, [xSafe, 0, zStart], [r, 0, zStart]);
    prev = [r, 0, zStart];
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      const ang = dirZ * t * turns * 2 * Math.PI;
      const next: Vec3 = [r * Math.cos(ang), r * Math.sin(ang), zStart + dirZ * t * turns * input.pitchMm];
      push(cut, prev, next);
      prev = next;
    }
    push(rapid, prev, [xSafe, 0, prev[2]]);
    prev = [xSafe, 0, prev[2]];
    if (isExt) {
      push(rapid, prev, [xSafe, 0, SAFE_CLEARANCE_Z_MM]);
      prev = [xSafe, 0, SAFE_CLEARANCE_Z_MM];
    }
  }
  if (!isExt) push(rapid, prev, [0, 0, SAFE_CLEARANCE_Z_MM]);
  return { rapidSegments: rapid, cutSegments: cut, boundingBox: { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] } };
}

/** Emit climb-milling Haas NGC / Tormach PathPilot helical snippet or Bridgeport plain-English DRO sheet. */
export function emitThreadMillNcOrDroSnippet(
  input: ThreadMillKinematicsInput, result: ThreadMillKinematicsResult, embedded = false,
): { readonly code: string; readonly fileExtension: '.nc' | '.ngc' | '.md'; readonly filename: string; readonly forbiddenCncTokenCount: number } {
  const units = input.outputUnits ?? 'mm';
  const scale = units === 'in' ? 1 / MM_PER_INCH : 1;
  const dec = units === 'in' ? 4 : 3;
  const threadLen = input.threadLengthMm ?? 1.5 * input.majorDiameterMm;

  if (result.isManualDroOnly) {
    const code = [
      '# Bridgeport Series I Manual Knee-Mill Thread Setup & 3-Wire Inspection Sheet', '',
      '- **Policy:** Manual digital readout only; zero numerical control motion codes emitted.',
      `- **Thread:** ${result.side} ${result.handedness}-hand, major ${fmt(input.majorDiameterMm, 3)} mm, pitch ${fmt(input.pitchMm, 4)} mm, depth ${fmt(threadLen, 3)} mm`,
      `- **Cutter / Orbit:** cutter diameter ${fmt(input.cutterDiameterMm, 3)} mm, orbit diameter ${fmt(result.orbitPathDiameterMm, 4)} mm, spindle ${String(Math.round(input.spindleRpm))} RPM`,
      `- **Centerline Feed Target:** ${fmt(result.programmedCenterlineFeedMmPerMin, 2)} mm/min (${fmt(result.programmedCenterlineFeedMmPerMin / MM_PER_INCH, 3)} in/min), periphery ${fmt(result.achievedPeripheryFeedMmPerMin, 2)} mm/min`,
      `- **3-Wire Inspection:** best wire ${fmt(result.threeWire.bestWireDiameterMm, 4)} mm, used wire ${fmt(result.threeWire.wireDiameterUsedMm, 4)} mm, over-wires ${fmt(result.threeWire.measurementOverWiresMm, 4)} mm`,
      '- **Radial Passes:** ' + result.passes.map((p) => `pass ${String(p.passIndex)} depth ${fmt(p.cumulativeRadialDepthMm, 4)} mm`).join('; '),
    ].join('\n');
    return { code, fileExtension: '.md', filename: 'thread-mill-bridgeport-dro.md', forbiddenCncTokenCount: findForbiddenCncCodeTokens(code).length };
  }

  const isHaas = input.machineId === 'haas-mini-mill';
  const isExt = result.side === 'external';
  const blk = (...words: readonly string[]): string => words.join(' ');
  const isCcwUp = (result.side === 'internal' && result.handedness === 'right') || (result.side === 'external' && result.handedness === 'left');
  const arcCode = isCcwUp ? 'G03' : 'G02';
  const zStart = isCcwUp ? -threadLen : 0;
  const zEnd = isCcwUp ? -threadLen + input.pitchMm : -input.pitchMm;
  const zSafe = fmt(SAFE_CLEARANCE_Z_MM * scale, dec);
  const fProg = fmt(result.programmedCenterlineFeedMmPerMin * scale, 1);
  const radii = [...result.passes.map((p) => p.orbitRadiusMm), ...Array.from({ length: result.springPasses }, () => result.orbitPathRadiusMm)];
  const xInit = fmt(isExt ? (radii[0]! + 2.0) * scale : 0, dec);
  const lines = [
    ...(embedded ? ['M05'] : [
      ...(isHaas ? ['%', 'O9201 (SJ CAD HELICAL THREAD MILL - HAAS NGC)'] : ['(SJ CAD HELICAL THREAD MILL - TORMACH PATHPILOT)']),
      `(${OR08_DEFAULT_OWNER_NOTE})`,
      blk('G90', 'G94', 'G17', units === 'in' ? 'G20' : 'G21', 'G40', 'G49', 'G80'),
    ]),
    isHaas ? 'T2 M06' : 'T2 M06 G43 H02',
    blk(`S${String(Math.round(input.spindleRpm))}`, 'M03'),
    blk('G54', 'G00', `X${xInit}`, `Y${fmt(0, dec)}`),
    isHaas ? blk('G43', 'H02', `Z${zSafe}`) : blk('G00', `Z${zSafe}`),
  ];
  for (const radMm of radii) {
    const r = radMm * scale;
    if (isExt) {
      const xStandoff = (radMm + 2.0) * scale;
      lines.push(
        blk('G00', `X${fmt(xStandoff, dec)}`, `Y${fmt(0, dec)}`),
        blk('G00', `Z${fmt(zStart * scale, dec)}`),
        blk('G01', `X${fmt(r, dec)}`, `Y${fmt(0, dec)}`, `F${fProg}`),
        blk(arcCode, `X${fmt(r, dec)}`, `Y${fmt(0, dec)}`, `Z${fmt(zEnd * scale, dec)}`, `I${fmt(-r, dec)}`, `J${fmt(0, dec)}`, `F${fProg}`),
        blk('G01', `X${fmt(xStandoff, dec)}`, `Y${fmt(0, dec)}`, `F${fProg}`),
        blk('G00', `Z${zSafe}`),
      );
    } else {
      lines.push(
        blk('G00', `Z${fmt(zStart * scale, dec)}`),
        blk('G01', `X${fmt(r, dec)}`, `Y${fmt(0, dec)}`, `F${fProg}`),
        blk(arcCode, `X${fmt(r, dec)}`, `Y${fmt(0, dec)}`, `Z${fmt(zEnd * scale, dec)}`, `I${fmt(-r, dec)}`, `J${fmt(0, dec)}`, `F${fProg}`),
        blk('G01', `X${fmt(0, dec)}`, `Y${fmt(0, dec)}`, `F${fProg}`),
      );
    }
  }
  if (!embedded) {
    lines.push(...(isExt ? [] : [blk('G00', `Z${zSafe}`)]), 'M05', isHaas ? 'G53 G00 Z0.' : 'G53 G0 Z0.', 'M30', ...(isHaas ? ['%'] : []));
  }
  const code = lines.join('\n');
  return { code, fileExtension: isHaas ? '.nc' : '.ngc', filename: isHaas ? 'thread-mill-haas-ngc.nc' : 'thread-mill-pathpilot.ngc', forbiddenCncTokenCount: findForbiddenCncCodeTokens(code).length };
}

/** Deterministic LF-only Markdown calculation sheet for `EQ-CAM-016` (`K-08 3x`). */
export function renderThreadMillMarkdown(result: ThreadMillKinematicsResult): string {
  const lines = [
    '# Helical Thread-Milling Kinematics & 3-Wire Inspection Sheet (EQ-CAM-016)', '',
    `- **Machine:** \`${result.machineId}\` | **Material:** \`${result.materialId}\` | **Source:** \`${result.sourceTag}\``,
    `- **Verdict:** ${result.passed ? 'PASS' : 'FAIL'} (clr: \`${result.clearanceStatus}\`, feed: \`${result.feedStatus}\`, defl: \`${result.deflectionStatus}\`)`, '',
    '| Parameter | Value | Units |', '| :--- | ---: | :--- |',
    `| Basic H / d2 / d1 | ${fmt(result.fundamentalTriangleHeightMm, 6)} / ${fmt(result.basicPitchDiameterMm, 6)} / ${fmt(result.basicMinorDiameterMm, 6)} | mm |`,
    `| Orbit Diameter / Helix Angle | ${fmt(result.orbitPathDiameterMm, 6)} mm / ${fmt(result.helixLeadAngleDeg, 6)} | deg |`,
    `| Feed Comp k_feed / Prog / Periph | ${fmt(result.feedCompFactor, 6)} / ${fmt(result.programmedCenterlineFeedMmPerMin, 4)} / ${fmt(result.achievedPeripheryFeedMmPerMin, 4)} | mm/min |`,
    `| Edge Chip Load / Lateral Force | ${fmt(result.achievedEdgeChipLoadMm, 6)} mm / ${fmt(result.peakLateralForceN, 4)} | N |`,
    `| Tip Deflection / Pitch-Dia Error | ${fmt(result.tipDeflectionUm, 4)} / ${fmt(result.pitchDiameterErrorUm, 4)} | um |`,
    `| 3-Wire Best / Used / Over-Wires | ${fmt(result.threeWire.bestWireDiameterMm, 6)} / ${fmt(result.threeWire.wireDiameterUsedMm, 6)} / ${fmt(result.threeWire.measurementOverWiresMm, 6)} | mm |`,
  ];
  if (result.warnings.length > 0) lines.push('', '## Warnings', ...result.warnings.map((w) => `- ${w}`));
  return lines.join('\n');
}

/** Deterministic LF-only JSON serializer for `EQ-CAM-016` (`K-08 3x`). */
export function serializeThreadMillJson(result: ThreadMillKinematicsResult): string {
  return JSON.stringify(result, null, 2);
}
