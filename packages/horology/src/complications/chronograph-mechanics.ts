/**
 * Headless Horological Mechanical Chronograph Complications Engine (`EQ-HORO-014`, `Trap H13`–`Trap H15`).
 * Pure IEEE-754 TypeScript (`mm` Z-up, `horology` profile `1e-4 / 1e-6 mm`, zero OCCT/DOM/Three.js).
 */
import type { Vec2 } from '@sjcad/kernel';
import {
  computeDocumentBounds, ensurePolygonWinding, polygonToContour2D,
  type Contour2D, type Curve2D, type Export2DDocument, type Layer2D,
} from '@sjcad/interchange';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export type HorologyComplicationsErrorCode =
  | 'INVALID_COLUMN_WHEEL_PARAMS' | 'INVALID_CHRONOGRAPH_CLUTCH_PARAMS' | 'INVALID_HEART_CAM_PARAMS'
  | 'INVALID_DATE_RING_PARAMS' | 'INVALID_QUICKSET_PARAMS' | 'INVALID_CALENDAR_TORQUE_PARAMS'
  | 'INVALID_COMPLICATIONS_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 33 mechanical chronograph & calendar complications validation. */
export class HorologyComplicationsError extends RangeError {
  readonly code: HorologyComplicationsErrorCode;
  constructor(code: HorologyComplicationsErrorCode, message: string) {
    super(message);
    this.name = 'HorologyComplicationsError';
    this.code = code;
  }
}

export type ComplicationsSourceTag = 'reference-default' | 'owner-measured';
export type ChronographClutchKind = 'horizontal-lateral' | 'vertical-friction';
export type ColumnWheelStatus =
  | 'ok' | 'marginal-clearance-warn' | 'excessive-pusher-force-warn'
  | 'detent-slip-fail' | 'ratchet-self-lock-fail' | 'column-slot-jam-fail';
export type ChronographClutchStatus =
  | 'ok' | 'marginal-clutch-warn' | 'horizontal-stutter-fail' | 'horizontal-overdeep-bind-fail'
  | 'vertical-slip-fail' | 'vertical-lift-drag-fail' | 'train-torque-starve-fail';
export type HeartCamResetStatus =
  | 'ok' | 'marginal-reset-warn' | 'reset-torque-insufficient-fail'
  | 'hand-pipe-slip-fail' | 'heart-cam-self-lock-fail';
export type ChronographArchetypeId = 'hg3-column-wheel-horiz' | 'modern-vertical-clutch';
export type ChronographFrictionPairId =
  | 'steel-steel-lubricated' | 'steel-steel-dry' | 'brass-steel-lubricated' | 'ruby-steel-lubricated';

export interface ChronographFrictionPairSpec {
  readonly id: ChronographFrictionPairId; readonly label: string;
  readonly muStatic: number; readonly muDynamic: number;
  readonly muColumnWheel: number; readonly muHeartCam: number; readonly sourceTag: 'reference-default';
}

export const CHRONOGRAPH_FRICTION_CATALOG: Readonly<
  Record<ChronographFrictionPairId, ChronographFrictionPairSpec>
> = Object.freeze({
  'steel-steel-lubricated': Object.freeze({ id: 'steel-steel-lubricated', label: 'Steel on Steel (Lubricated)', muStatic: 0.14, muDynamic: 0.1, muColumnWheel: 0.12, muHeartCam: 0.1, sourceTag: 'reference-default' }),
  'steel-steel-dry': Object.freeze({ id: 'steel-steel-dry', label: 'Steel on Steel (Dry)', muStatic: 0.28, muDynamic: 0.22, muColumnWheel: 0.25, muHeartCam: 0.22, sourceTag: 'reference-default' }),
  'brass-steel-lubricated': Object.freeze({ id: 'brass-steel-lubricated', label: 'Brass on Steel (Lubricated)', muStatic: 0.18, muDynamic: 0.14, muColumnWheel: 0.14, muHeartCam: 0.12, sourceTag: 'reference-default' }),
  'ruby-steel-lubricated': Object.freeze({ id: 'ruby-steel-lubricated', label: 'Ruby on Steel (Lubricated)', muStatic: 0.12, muDynamic: 0.09, muColumnWheel: 0.1, muHeartCam: 0.09, sourceTag: 'reference-default' }),
});

export interface ColumnWheelInput {
  readonly pillarCount?: number | undefined; readonly ratchetTeethPerPillar?: 2 | 3 | undefined;
  readonly pillarPitchRadiusMm?: number | undefined; readonly pillarWidthMm?: number | undefined;
  readonly pillarRadialDepthMm?: number | undefined; readonly operatingLeverBeakWidthMm?: number | undefined;
  readonly leverRadialEngagementMm?: number | undefined; readonly ratchetPitchRadiusMm?: number | undefined;
  readonly ratchetFlankAngleDeg?: number | undefined; readonly jumperTipForceN?: number | undefined;
  readonly frictionPairId?: ChronographFrictionPairId | undefined; readonly frictionCoeff?: number | undefined;
  readonly pusherReturnSpringN?: number | undefined; readonly operatingLeverRatio?: number | undefined;
  readonly operatingLeverEfficiency?: number | undefined; readonly disturbanceTorqueNmm?: number | undefined;
}

export interface ColumnWheelResult {
  readonly sourceTag: ComplicationsSourceTag; readonly pillarCount: number; readonly ratchetToothCount: number;
  readonly cycleAngleDeg: number; readonly indexStepDeg: number; readonly pitchCircumferenceMm: number;
  readonly slotArcWidthMm: number; readonly slotClearanceMm: number; readonly radialClearanceMm: number;
  readonly frictionAngleDeg: number; readonly effectiveFlankAngleDeg: number; readonly ratchetSelfLocked: boolean;
  readonly tangentialIndexForceN: number | null; readonly detentTorqueNmm: number | null;
  readonly pusherActuationForceN: number | null; readonly detentSafetyFactor: number | null;
  readonly status: ColumnWheelStatus; readonly passed: boolean; readonly warnings: readonly string[];
}

export interface HorizontalClutchInput {
  readonly clutchKind: 'horizontal-lateral'; readonly moduleMm?: number | undefined;
  readonly couplingWheelTeeth?: number | undefined; readonly chronoRunnerTeeth?: number | undefined;
  readonly pressureAngleDeg?: number | undefined; readonly nominalBacklashMm?: number | undefined;
  readonly depthingOffsetMm?: number | undefined; readonly toothClashFactor?: number | undefined;
  readonly meshEfficiency?: number | undefined; readonly chronoRunnerDragTorqueNmm?: number | undefined;
  readonly fourthWheelAvailableTorqueNmm?: number | undefined;
}

export interface VerticalClutchInput {
  readonly clutchKind: 'vertical-friction'; readonly discInnerRadiusMm?: number | undefined;
  readonly discOuterRadiusMm?: number | undefined; readonly axialClampForceN?: number | undefined;
  readonly frictionInterfaces?: 1 | 2 | undefined; readonly frictionPairId?: ChronographFrictionPairId | undefined;
  readonly staticFrictionCoeff?: number | undefined; readonly dynamicFrictionCoeff?: number | undefined;
  readonly clampLiftTravelMm?: number | undefined; readonly discAxialRunoutMm?: number | undefined;
  readonly startShockTorqueNmm?: number | undefined; readonly chronoRunnerDragTorqueNmm?: number | undefined;
  readonly fourthWheelAvailableTorqueNmm?: number | undefined;
}

export interface ChronographClutchResult {
  readonly sourceTag: ComplicationsSourceTag; readonly clutchKind: ChronographClutchKind;
  readonly nominalCenterDistanceMm: number | null; readonly operatingCenterDistanceMm: number | null;
  readonly tangentialBacklashMm: number; readonly backlashAngleDeg: number;
  readonly stutterJumpDeg: number; readonly stutterJumpSec: number;
  readonly effectiveRadiusUniformWearMm: number | null; readonly effectiveRadiusUniformPressureMm: number | null;
  readonly staticSlipTorqueNmm: number | null; readonly dynamicSlipTorqueNmm: number | null;
  readonly clutchSlipSafetyFactor: number | null; readonly disengagedDiscClearanceMm: number | null;
  readonly fourthWheelLoadTorqueNmm: number; readonly fourthWheelTorqueDrainFraction: number;
  readonly status: ChronographClutchStatus; readonly passed: boolean; readonly warnings: readonly string[];
}

export interface HeartCamResetInput {
  readonly minRadiusMm?: number | undefined; readonly maxRadiusMm?: number | undefined;
  readonly hammerForceN?: number | undefined; readonly frictionPairId?: ChronographFrictionPairId | undefined;
  readonly frictionCoeff?: number | undefined; readonly resetDragTorqueNmm?: number | undefined;
  readonly runnerAssemblyInertiaGmm2?: number | undefined; readonly handInertiaGmm2?: number | undefined;
  readonly impactStopDurationS?: number | undefined; readonly handPipeSlipTorqueNmm?: number | undefined;
}

export interface HeartCamResetResult {
  readonly sourceTag: ComplicationsSourceTag; readonly camLiftMm: number; readonly spiralSlopeMmPerRad: number;
  readonly frictionAngleDeg: number; readonly maxSlopeAngleDeg: number; readonly minSlopeAngleDeg: number;
  readonly selfLockAtNose: boolean; readonly selfLockStartAngleDeg: number | null;
  readonly frictionlessConstantTorqueNmm: number; readonly minRestoringTorqueNmm: number;
  readonly maxRestoringTorqueNmm: number; readonly minHammerForceN: number | null;
  readonly resetTorqueSafetyFactor: number; readonly impactEnergyMj: number;
  readonly impactAngularVelocityRadPerS: number; readonly stopAngularDecelRadPerS2: number;
  readonly handInertialTorqueNmm: number; readonly handPipeSlipSafetyFactor: number | null;
  readonly status: HeartCamResetStatus; readonly passed: boolean; readonly warnings: readonly string[];
}

export interface ChronographMechanicsInput {
  readonly columnWheel?: ColumnWheelInput | undefined;
  readonly clutch?: HorizontalClutchInput | VerticalClutchInput | undefined;
  readonly heartCam?: HeartCamResetInput | undefined;
}

export interface ChronographMechanicsResult {
  readonly sourceTag: ComplicationsSourceTag; readonly columnWheel: ColumnWheelResult;
  readonly clutch: ChronographClutchResult; readonly heartCam: HeartCamResetResult;
  readonly passed: boolean; readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

function assertFinite(v: number, code: HorologyComplicationsErrorCode): number {
  if (!Number.isFinite(v)) throw new HorologyComplicationsError(code, 'Parameter must be finite.');
  return v;
}

function resolveFrictionPair(pairId: ChronographFrictionPairId, code: HorologyComplicationsErrorCode): ChronographFrictionPairSpec {
  if (!Object.prototype.hasOwnProperty.call(CHRONOGRAPH_FRICTION_CATALOG, pairId)) {
    throw new HorologyComplicationsError(code, `Unknown chronograph frictionPairId "${String(pairId)}".`);
  }
  return CHRONOGRAPH_FRICTION_CATALOG[pairId];
}

function fmtOpt(v: number | null, digits: number): string {
  return v === null ? 'null' : v.toFixed(digits);
}

/** Evaluate mechanical chronograph column-wheel indexing, slot clearance & click detent (`EQ-HORO-014` §1). */
export function evaluateColumnWheelIndexing(input: ColumnWheelInput = {}): ColumnWheelResult {
  const code: HorologyComplicationsErrorCode = 'INVALID_COLUMN_WHEEL_PARAMS';
  const pillarCount = assertFinite(input.pillarCount ?? 8, code);
  const kr = input.ratchetTeethPerPillar ?? 2;
  const rc = assertFinite(input.pillarPitchRadiusMm ?? 2.4, code);
  const wp = assertFinite(input.pillarWidthMm ?? 0.85, code);
  const hSlot = assertFinite(input.pillarRadialDepthMm ?? 0.7, code);
  const wBeak = assertFinite(input.operatingLeverBeakWidthMm ?? 0.62, code);
  const dEng = assertFinite(input.leverRadialEngagementMm ?? 0.5, code);
  const rr = assertFinite(input.ratchetPitchRadiusMm ?? 2.8, code);
  const gammaDeg = assertFinite(input.ratchetFlankAngleDeg ?? 45.0, code);
  const fj = assertFinite(input.jumperTipForceN ?? 0.8, code);
  const pair = resolveFrictionPair(input.frictionPairId ?? 'steel-steel-lubricated', code);
  const muCw = assertFinite(input.frictionCoeff ?? pair.muColumnWheel, code);
  const fRet = assertFinite(input.pusherReturnSpringN ?? 3.5, code);
  const iLev = assertFinite(input.operatingLeverRatio ?? 1.0, code);
  const etaHook = assertFinite(input.operatingLeverEfficiency ?? 0.85, code);
  const tauDist = assertFinite(input.disturbanceTorqueNmm ?? 0.8, code);

  const pitchCircumferenceMm = 2 * Math.PI * rc;
  if (!Number.isInteger(pillarCount) || pillarCount < 5 || pillarCount > 12 || (kr !== 2 && kr !== 3)) {
    throw new HorologyComplicationsError(code, 'pillarCount must be an integer in [5, 12] and ratchetTeethPerPillar 2 or 3.');
  }
  if (rc <= 0 || rr <= 0 || wp <= 0 || wp >= pitchCircumferenceMm / pillarCount || hSlot <= 0 || hSlot >= 2 * rc) {
    throw new HorologyComplicationsError(code, 'Invalid column-wheel pitch radius, pillar width, or radial slot depth.');
  }
  if (wBeak <= 0 || dEng <= 0 || fj <= 0 || tauDist <= 0 || gammaDeg <= 10 || gammaDeg >= 85 || muCw < 0 || fRet < 0 || iLev <= 0 || etaHook <= 0 || etaHook > 1) {
    throw new HorologyComplicationsError(code, 'Invalid column-wheel lever, flank angle, friction, or spring parameter.');
  }

  const sourceTag: ComplicationsSourceTag = input.frictionCoeff !== undefined ? 'owner-measured' : 'reference-default';
  const ratchetToothCount = kr * pillarCount;
  const cycleAngleDeg = 360 / pillarCount;
  const indexStepDeg = 360 / ratchetToothCount;
  const slotArcWidthMm = pitchCircumferenceMm / pillarCount - wp;
  const slotClearanceMm = slotArcWidthMm - wBeak;
  const radialClearanceMm = hSlot - dEng;
  const phiRad = Math.atan(muCw);
  const frictionAngleDeg = phiRad * RAD_TO_DEG;
  const gammaEffRad = gammaDeg * DEG_TO_RAD + phiRad;
  const effectiveFlankAngleDeg = gammaEffRad * RAD_TO_DEG;
  const ratchetSelfLocked = effectiveFlankAngleDeg >= 85;
  const tangentialIndexForceN = ratchetSelfLocked ? null : fj * Math.tan(gammaEffRad);
  const detentTorqueNmm = tangentialIndexForceN === null ? null : tangentialIndexForceN * rr;
  const pusherActuationForceN = tangentialIndexForceN === null ? null : fRet + tangentialIndexForceN / (iLev * etaHook);
  const detentSafetyFactor = detentTorqueNmm === null ? null : detentTorqueNmm / tauDist;

  let status: ColumnWheelStatus = 'ok';
  if (slotClearanceMm < 0.05 || radialClearanceMm < 0.05) status = 'column-slot-jam-fail';
  else if (ratchetSelfLocked) status = 'ratchet-self-lock-fail';
  else if ((detentSafetyFactor as number) < 1.5) status = 'detent-slip-fail';
  else if ((pusherActuationForceN as number) > 18.0) status = 'excessive-pusher-force-warn';
  else if (slotClearanceMm < 0.12 || radialClearanceMm < 0.1) status = 'marginal-clearance-warn';

  const passed = status === 'ok' || status === 'marginal-clearance-warn' || status === 'excessive-pusher-force-warn';
  const warnings: string[] = [];
  if (status === 'column-slot-jam-fail') warnings.push(`Column-wheel slot/radial jam: c_slot=${slotClearanceMm.toFixed(4)} mm, c_rad=${radialClearanceMm.toFixed(4)} mm.`);
  if (ratchetSelfLocked) warnings.push(`Ratchet flank self-locked: gamma_eff=${effectiveFlankAngleDeg.toFixed(2)} deg >= 85 deg.`);
  if (status === 'detent-slip-fail') warnings.push(`Low column-wheel detent retention: SF_detent=${fmtOpt(detentSafetyFactor, 3)} < 1.50.`);
  if (status === 'excessive-pusher-force-warn') warnings.push(`Heavy chronograph pusher force: F_pusher=${fmtOpt(pusherActuationForceN, 2)} N > 18.0 N.`);
  if (status === 'marginal-clearance-warn') warnings.push(`Marginal column-wheel clearance: c_slot=${slotClearanceMm.toFixed(4)} mm, c_rad=${radialClearanceMm.toFixed(4)} mm.`);

  return {
    sourceTag, pillarCount, ratchetToothCount, cycleAngleDeg, indexStepDeg, pitchCircumferenceMm,
    slotArcWidthMm, slotClearanceMm, radialClearanceMm, frictionAngleDeg, effectiveFlankAngleDeg,
    ratchetSelfLocked, tangentialIndexForceN, detentTorqueNmm, pusherActuationForceN, detentSafetyFactor,
    status, passed, warnings: Object.freeze(warnings),
  };
}

/** Evaluate horizontal lateral coupling vs. vertical friction chronograph clutch (`EQ-HORO-014` §2). */
export function evaluateChronographClutch(input: HorizontalClutchInput | VerticalClutchInput): ChronographClutchResult {
  const code: HorologyComplicationsErrorCode = 'INVALID_CHRONOGRAPH_CLUTCH_PARAMS';
  if (!input || (input.clutchKind !== 'horizontal-lateral' && input.clutchKind !== 'vertical-friction')) {
    throw new HorologyComplicationsError(code, 'clutchKind must be "horizontal-lateral" or "vertical-friction".');
  }
  const drag = assertFinite(input.chronoRunnerDragTorqueNmm ?? 0.015, code);
  const fourthAvail = assertFinite(input.fourthWheelAvailableTorqueNmm ?? 0.18, code);
  if (drag <= 0 || fourthAvail <= 0) throw new HorologyComplicationsError(code, 'Drag and fourth-wheel torque must be > 0.');

  if (input.clutchKind === 'horizontal-lateral') {
    const m = assertFinite(input.moduleMm ?? 0.08, code);
    const zCoup = assertFinite(input.couplingWheelTeeth ?? 80, code);
    const zChrono = assertFinite(input.chronoRunnerTeeth ?? 100, code);
    const alphaDeg = assertFinite(input.pressureAngleDeg ?? 20.0, code);
    const j0 = assertFinite(input.nominalBacklashMm ?? 0.012, code);
    const da = assertFinite(input.depthingOffsetMm ?? 0.01, code);
    const kClash = assertFinite(input.toothClashFactor ?? 0.5, code);
    const eta = assertFinite(input.meshEfficiency ?? 0.9, code);
    if (m < 0.05 || !Number.isInteger(zCoup) || zCoup < 12 || !Number.isInteger(zChrono) || zChrono < 12 || alphaDeg <= 10 || alphaDeg > 35 || j0 < 0 || kClash < 0 || kClash > 1 || eta <= 0 || eta > 1) {
      throw new HorologyComplicationsError(code, 'Invalid horizontal clutch module, teeth, pressure angle, backlash, clash, or efficiency.');
    }
    const rChrono = 0.5 * m * zChrono;
    const nominalCenterDistanceMm = 0.5 * m * (zCoup + zChrono);
    const operatingCenterDistanceMm = nominalCenterDistanceMm + da;
    if (operatingCenterDistanceMm <= 0) throw new HorologyComplicationsError(code, 'operatingCenterDistanceMm must be > 0.');
    const tangentialBacklashMm = j0 + 2 * da * Math.tan(alphaDeg * DEG_TO_RAD);
    const backlashAngleDeg = tangentialBacklashMm <= 0 ? 0 : (tangentialBacklashMm / rChrono) * RAD_TO_DEG;
    const stutterJumpDeg = tangentialBacklashMm <= 0 ? 0 : backlashAngleDeg + kClash * (180 / zChrono);
    const stutterJumpSec = tangentialBacklashMm <= 0 ? 0 : stutterJumpDeg / 6.0;
    const fourthWheelLoadTorqueNmm = drag / eta;
    const fourthWheelTorqueDrainFraction = fourthWheelLoadTorqueNmm / fourthAvail;

    let status: ChronographClutchStatus = 'ok';
    if (tangentialBacklashMm <= 0) status = 'horizontal-overdeep-bind-fail';
    else if (stutterJumpDeg > 2.5) status = 'horizontal-stutter-fail';
    else if (fourthWheelTorqueDrainFraction >= 0.5) status = 'train-torque-starve-fail';
    else if (stutterJumpDeg > 1.5 || fourthWheelTorqueDrainFraction > 0.25) status = 'marginal-clutch-warn';
    const passed = status === 'ok' || status === 'marginal-clutch-warn';
    const warnings: string[] = [];
    if (status === 'horizontal-overdeep-bind-fail') warnings.push(`Horizontal clutch over-deep bind: j_t=${tangentialBacklashMm.toFixed(5)} mm <= 0.`);
    if (status === 'horizontal-stutter-fail') warnings.push(`Excessive horizontal clutch stutter: ${stutterJumpDeg.toFixed(3)} deg (${stutterJumpSec.toFixed(3)} s) > 2.5 deg.`);
    if (status === 'train-torque-starve-fail') warnings.push(`Fourth-wheel torque starvation: drain=${(fourthWheelTorqueDrainFraction * 100).toFixed(1)}% >= 50%.`);
    if (status === 'marginal-clutch-warn') warnings.push(`Marginal horizontal clutch margin: stutter=${stutterJumpDeg.toFixed(3)} deg, drain=${(fourthWheelTorqueDrainFraction * 100).toFixed(1)}%.`);

    return {
      sourceTag: 'reference-default', clutchKind: 'horizontal-lateral', nominalCenterDistanceMm, operatingCenterDistanceMm,
      tangentialBacklashMm, backlashAngleDeg, stutterJumpDeg, stutterJumpSec,
      effectiveRadiusUniformWearMm: null, effectiveRadiusUniformPressureMm: null,
      staticSlipTorqueNmm: null, dynamicSlipTorqueNmm: null, clutchSlipSafetyFactor: null, disengagedDiscClearanceMm: null,
      fourthWheelLoadTorqueNmm, fourthWheelTorqueDrainFraction, status, passed, warnings: Object.freeze(warnings),
    };
  }

  const ri = assertFinite(input.discInnerRadiusMm ?? 1.4, code);
  const ro = assertFinite(input.discOuterRadiusMm ?? 2.6, code);
  const fClamp = assertFinite(input.axialClampForceN ?? 0.6, code);
  const nIface = input.frictionInterfaces ?? 1;
  const pair = resolveFrictionPair(input.frictionPairId ?? 'steel-steel-lubricated', code);
  const muS = assertFinite(input.staticFrictionCoeff ?? pair.muStatic, code);
  const muD = assertFinite(input.dynamicFrictionCoeff ?? pair.muDynamic, code);
  const zLift = assertFinite(input.clampLiftTravelMm ?? 0.08, code);
  const dRunout = assertFinite(input.discAxialRunoutMm ?? 0.03, code);
  const tauStart = assertFinite(input.startShockTorqueNmm ?? 0.025, code);
  if (ri <= 0 || ro <= ri || fClamp <= 0 || (nIface !== 1 && nIface !== 2) || muS <= 0 || muD <= 0 || muD > muS || zLift < 0 || dRunout < 0 || tauStart < 0) {
    throw new HorologyComplicationsError(code, 'Invalid vertical clutch disc radii, clamp force, friction, lift, runout, or shock.');
  }

  const sourceTag: ComplicationsSourceTag =
    input.staticFrictionCoeff !== undefined || input.dynamicFrictionCoeff !== undefined ? 'owner-measured' : 'reference-default';
  const effectiveRadiusUniformWearMm = 0.5 * (ro + ri);
  const effectiveRadiusUniformPressureMm = (2 / 3) * ((ro ** 3 - ri ** 3) / (ro ** 2 - ri ** 2));
  const staticSlipTorqueNmm = nIface * muS * fClamp * effectiveRadiusUniformWearMm;
  const dynamicSlipTorqueNmm = nIface * muD * fClamp * effectiveRadiusUniformWearMm;
  const clutchSlipSafetyFactor = staticSlipTorqueNmm / (drag + tauStart);
  const disengagedDiscClearanceMm = zLift - dRunout;
  const fourthWheelLoadTorqueNmm = drag;
  const fourthWheelTorqueDrainFraction = drag / fourthAvail;

  let status: ChronographClutchStatus = 'ok';
  if (disengagedDiscClearanceMm < 0.02) status = 'vertical-lift-drag-fail';
  else if (clutchSlipSafetyFactor < 2.0) status = 'vertical-slip-fail';
  else if (fourthWheelTorqueDrainFraction >= 0.5) status = 'train-torque-starve-fail';
  else if (clutchSlipSafetyFactor < 3.0 || fourthWheelTorqueDrainFraction > 0.25) status = 'marginal-clutch-warn';
  const passed = status === 'ok' || status === 'marginal-clutch-warn';
  const warnings: string[] = [];
  if (status === 'vertical-lift-drag-fail') warnings.push(`Vertical clutch disengaged drag: c_disc=${disengagedDiscClearanceMm.toFixed(4)} mm < 0.020 mm.`);
  if (status === 'vertical-slip-fail') warnings.push(`Vertical clutch under-clamped slip: SF_slip=${clutchSlipSafetyFactor.toFixed(3)} < 2.0.`);
  if (status === 'train-torque-starve-fail') warnings.push(`Fourth-wheel torque starvation: drain=${(fourthWheelTorqueDrainFraction * 100).toFixed(1)}% >= 50%.`);
  if (status === 'marginal-clutch-warn') warnings.push(`Marginal vertical clutch margin: SF_slip=${clutchSlipSafetyFactor.toFixed(3)}, drain=${(fourthWheelTorqueDrainFraction * 100).toFixed(1)}%.`);

  return {
    sourceTag, clutchKind: 'vertical-friction', nominalCenterDistanceMm: null, operatingCenterDistanceMm: null,
    tangentialBacklashMm: 0, backlashAngleDeg: 0, stutterJumpDeg: 0, stutterJumpSec: 0,
    effectiveRadiusUniformWearMm, effectiveRadiusUniformPressureMm, staticSlipTorqueNmm, dynamicSlipTorqueNmm,
    clutchSlipSafetyFactor, disengagedDiscClearanceMm, fourthWheelLoadTorqueNmm, fourthWheelTorqueDrainFraction,
    status, passed, warnings: Object.freeze(warnings),
  };
}

/** Evaluate symmetrical Archimedean heart-cam zero-reset torque & flyback hand-pipe slip (`EQ-HORO-014` §3). */
export function evaluateHeartCamZeroReset(input: HeartCamResetInput = {}): HeartCamResetResult {
  const code: HorologyComplicationsErrorCode = 'INVALID_HEART_CAM_PARAMS';
  const rMin = assertFinite(input.minRadiusMm ?? 1.1, code);
  const rMax = assertFinite(input.maxRadiusMm ?? 2.6, code);
  const fHammer = assertFinite(input.hammerForceN ?? 1.5, code);
  const pair = resolveFrictionPair(input.frictionPairId ?? 'steel-steel-lubricated', code);
  const muH = assertFinite(input.frictionCoeff ?? pair.muHeartCam, code);
  const drag = assertFinite(input.resetDragTorqueNmm ?? 0.08, code);
  const iRunner = assertFinite(input.runnerAssemblyInertiaGmm2 ?? 2.5, code);
  const iHand = assertFinite(input.handInertiaGmm2 ?? 0.45, code);
  const dtStop = assertFinite(input.impactStopDurationS ?? 0.002, code);
  const tauPipe = assertFinite(input.handPipeSlipTorqueNmm ?? 1.2, code);
  if (rMin <= 0 || rMax <= rMin || fHammer <= 0 || muH < 0 || drag <= 0 || iRunner <= 0 || iHand <= 0 || dtStop <= 0 || tauPipe <= 0) {
    throw new HorologyComplicationsError(code, 'Invalid heart-cam radii, force, friction, inertia, stop duration, or pipe torque.');
  }

  const sourceTag: ComplicationsSourceTag = input.frictionCoeff !== undefined ? 'owner-measured' : 'reference-default';
  const camLiftMm = rMax - rMin;
  const spiralSlopeMmPerRad = camLiftMm / Math.PI;
  const phiRad = Math.atan(muH);
  const frictionAngleDeg = phiRad * RAD_TO_DEG;
  const alphaMaxRad = Math.atan(spiralSlopeMmPerRad / rMin);
  const alphaMinRad = Math.atan(spiralSlopeMmPerRad / rMax);
  const maxSlopeAngleDeg = alphaMaxRad * RAD_TO_DEG;
  const minSlopeAngleDeg = alphaMinRad * RAD_TO_DEG;
  const selfLockAtNose = alphaMinRad <= phiRad;
  const selfLockStartAngleDeg = !selfLockAtNose
    ? null : alphaMaxRad <= phiRad ? 0 : ((spiralSlopeMmPerRad / muH - rMin) / spiralSlopeMmPerRad) * RAD_TO_DEG;
  const frictionlessConstantTorqueNmm = spiralSlopeMmPerRad * fHammer;
  const minRestoringTorqueNmm = selfLockAtNose ? 0 : rMax * fHammer * Math.tan(alphaMinRad - phiRad);
  const maxRestoringTorqueNmm = alphaMaxRad <= phiRad ? 0 : rMin * fHammer * Math.tan(alphaMaxRad - phiRad);
  const minHammerForceN = selfLockAtNose ? null : drag / (rMax * Math.tan(alphaMinRad - phiRad));
  const resetTorqueSafetyFactor = minRestoringTorqueNmm / drag;
  const netAvgTorque = selfLockAtNose ? 0 : Math.max(0, 0.5 * (maxRestoringTorqueNmm + minRestoringTorqueNmm) - drag);
  const impactEnergyMj = netAvgTorque * Math.PI;
  const impactAngularVelocityRadPerS = Math.sqrt((2 * impactEnergyMj) / ((iRunner + iHand) * 1e-6));
  const stopAngularDecelRadPerS2 = impactAngularVelocityRadPerS / dtStop;
  const handInertialTorqueNmm = iHand * stopAngularDecelRadPerS2 * 1e-6;
  const handPipeSlipSafetyFactor = selfLockAtNose || handInertialTorqueNmm <= 0 ? null : tauPipe / handInertialTorqueNmm;

  let status: HeartCamResetStatus = 'ok';
  if (selfLockAtNose) status = 'heart-cam-self-lock-fail';
  else if (resetTorqueSafetyFactor < 1.5) status = 'reset-torque-insufficient-fail';
  else if (handPipeSlipSafetyFactor !== null && handPipeSlipSafetyFactor < 1.5) status = 'hand-pipe-slip-fail';
  else if (resetTorqueSafetyFactor < 2.0 || (handPipeSlipSafetyFactor !== null && handPipeSlipSafetyFactor < 2.0)) status = 'marginal-reset-warn';
  const passed = status === 'ok' || status === 'marginal-reset-warn';
  const warnings: string[] = [];
  if (selfLockAtNose) warnings.push(`Heart-cam self-lock zone starts at ${fmtOpt(selfLockStartAngleDeg, 2)} deg (alpha_min=${minSlopeAngleDeg.toFixed(2)} deg <= phi=${frictionAngleDeg.toFixed(2)} deg).`);
  if (status === 'reset-torque-insufficient-fail') warnings.push(`Insufficient heart-cam reset torque: SF_reset=${resetTorqueSafetyFactor.toFixed(3)} < 1.50.`);
  if (status === 'hand-pipe-slip-fail') warnings.push(`Flyback hand-pipe slip risk: SF_hand=${fmtOpt(handPipeSlipSafetyFactor, 3)} < 1.50.`);
  if (status === 'marginal-reset-warn') warnings.push(`Marginal heart-cam reset margin: SF_reset=${resetTorqueSafetyFactor.toFixed(3)}, SF_hand=${fmtOpt(handPipeSlipSafetyFactor, 3)}.`);

  return {
    sourceTag, camLiftMm, spiralSlopeMmPerRad, frictionAngleDeg, maxSlopeAngleDeg, minSlopeAngleDeg,
    selfLockAtNose, selfLockStartAngleDeg, frictionlessConstantTorqueNmm, minRestoringTorqueNmm, maxRestoringTorqueNmm,
    minHammerForceN, resetTorqueSafetyFactor, impactEnergyMj, impactAngularVelocityRadPerS,
    stopAngularDecelRadPerS2, handInertialTorqueNmm, handPipeSlipSafetyFactor, status, passed, warnings: Object.freeze(warnings),
  };
}

/** Render deterministic K-08 LF-only zero-timestamp Markdown sheet for `EQ-HORO-014`. */
export function renderChronographMarkdown(result: ChronographMechanicsResult): string {
  const { columnWheel: cw, clutch: cl, heartCam: hc } = result;
  return [
    '# SJ Cad Mechanical Chronograph Mechanics (`EQ-HORO-014`)', '',
    `- **Overall Status:** ${result.passed ? 'PASS' : 'FAIL'} (\`sourceTag=${result.sourceTag}\`)`,
    `- **Column Wheel:** \`${cw.status}\` (Nc=${cw.pillarCount}, Zr=${cw.ratchetToothCount}, c_slot=${cw.slotClearanceMm.toFixed(4)} mm, tau_det=${fmtOpt(cw.detentTorqueNmm, 4)} N·mm, F_push=${fmtOpt(cw.pusherActuationForceN, 4)} N, SF_det=${fmtOpt(cw.detentSafetyFactor, 3)})`,
    `- **Chronograph Clutch (\`${cl.clutchKind}\`):** \`${cl.status}\` (j_t=${cl.tangentialBacklashMm.toFixed(5)} mm, stutter=${cl.stutterJumpDeg.toFixed(4)} deg / ${cl.stutterJumpSec.toFixed(4)} s, SF_slip=${fmtOpt(cl.clutchSlipSafetyFactor, 3)}, drain=${(cl.fourthWheelTorqueDrainFraction * 100).toFixed(2)}%)`,
    `- **Heart-Cam Zero Reset:** \`${hc.status}\` (a=${hc.spiralSlopeMmPerRad.toFixed(5)} mm/rad, alpha=[${hc.minSlopeAngleDeg.toFixed(2)}, ${hc.maxSlopeAngleDeg.toFixed(2)}] deg, tau_min=${hc.minRestoringTorqueNmm.toFixed(4)} N·mm, SF_rst=${hc.resetTorqueSafetyFactor.toFixed(3)}, SF_hand=${fmtOpt(hc.handPipeSlipSafetyFactor, 3)})`,
  ].join('\n') + '\n';
}

/** Serialize deterministic K-08 LF-only zero-timestamp JSON report for `EQ-HORO-014`. */
export function serializeChronographJson(result: ChronographMechanicsResult): string {
  return JSON.stringify({
    sourceTag: result.sourceTag, columnWheel: result.columnWheel, clutch: result.clutch,
    heartCam: result.heartCam, passed: result.passed, warnings: result.warnings,
  }, null, 2);
}

/** Evaluate complete mechanical chronograph stack (column wheel + clutch + heart cam, `EQ-HORO-014`). */
export function evaluateChronographMechanics(input: ChronographMechanicsInput = {}): ChronographMechanicsResult {
  const columnWheel = evaluateColumnWheelIndexing(input.columnWheel);
  const clutch = evaluateChronographClutch(input.clutch ?? { clutchKind: 'horizontal-lateral' });
  const heartCam = evaluateHeartCamZeroReset(input.heartCam);
  const sourceTag: ComplicationsSourceTag =
    columnWheel.sourceTag === 'owner-measured' || clutch.sourceTag === 'owner-measured' || heartCam.sourceTag === 'owner-measured'
      ? 'owner-measured' : 'reference-default';
  const passed = columnWheel.passed && clutch.passed && heartCam.passed;
  const warnings = Object.freeze([...columnWheel.warnings, ...clutch.warnings, ...heartCam.warnings]);
  const shell: ChronographMechanicsResult = {
    sourceTag, columnWheel, clutch, heartCam, passed, warnings, calculationSheetMarkdown: '', reportJson: '',
  };
  return { ...shell, calculationSheetMarkdown: renderChronographMarkdown(shell), reportJson: serializeChronographJson(shell) };
}

/** Build 1:1 `horology` (`<= 1e-4 mm`) 2D schematic for column wheel, heart cam & clutch (`BaseH1`: `14.8000 × 5.6000 mm`). */
export function buildChronographSchematic2D(
  input: ChronographMechanicsInput = {},
  result?: ChronographMechanicsResult,
): Export2DDocument {
  const evaluated = result ?? evaluateChronographMechanics(input);
  const nc = evaluated.columnWheel.pillarCount;
  const rc = input.columnWheel?.pillarPitchRadiusMm ?? 2.4;
  const wp = input.columnWheel?.pillarWidthMm ?? 0.85;
  const hSlot = input.columnWheel?.pillarRadialDepthMm ?? 0.7;
  const rr = input.columnWheel?.ratchetPitchRadiusMm ?? 2.8;
  const rMin = input.heartCam?.minRadiusMm ?? 1.1;
  const rMax = input.heartCam?.maxRadiusMm ?? 2.6;
  const a = (rMax - rMin) / Math.PI;
  const rOut = rc + hSlot / 2;
  const rIn = rc - hSlot / 2;
  const cwRing: Vec2[] = [];
  for (let k = 0; k < nc; k += 1) {
    const t0 = (2 * Math.PI * k) / nc;
    const t1 = t0 + wp / rc;
    cwRing.push([rIn * Math.cos(t0), rIn * Math.sin(t0)], [rOut * Math.cos(t0), rOut * Math.sin(t0)], [rOut * Math.cos(t1), rOut * Math.sin(t1)], [rIn * Math.cos(t1), rIn * Math.sin(t1)]);
  }
  const xHc = Math.max(rOut, rr) + rMax + 4.0;
  const hcRing: Vec2[] = [];
  for (let i = 0; i < 72; i += 1) {
    const theta = -Math.PI + (2 * Math.PI * i) / 72;
    const rad = rMin + a * Math.abs(theta);
    hcRing.push([xHc + rad * Math.sin(theta), rad * Math.cos(theta)]);
  }
  const cutContours: Contour2D[] = [
    polygonToContour2D('column-wheel-crown', ensurePolygonWinding(cwRing, true), 'outer', 0),
    polygonToContour2D('heart-cam-profile', ensurePolygonWinding(hcRing, true), 'outer', 0),
  ];
  const boundY = Math.max(rOut, rr, rMax);
  const constructionContours: Contour2D[] = [
    { id: 'column-wheel-pitch', role: 'mark', closed: true, nestingDepth: 0, curves: [{ kind: 'circle', center: [0, 0], radius: rc }] },
    { id: 'ratchet-pitch', role: 'mark', closed: true, nestingDepth: 0, curves: [{ kind: 'circle', center: [0, 0], radius: rr }] },
    { id: 'heart-cam-rmin', role: 'mark', closed: true, nestingDepth: 0, curves: [{ kind: 'circle', center: [xHc, 0], radius: rMin }] },
    { id: 'heart-cam-rmax', role: 'mark', closed: true, nestingDepth: 0, curves: [{ kind: 'circle', center: [xHc, 0], radius: rMax }] },
    { id: 'reset-hammer-flat', role: 'open', closed: false, nestingDepth: 0, curves: [{ kind: 'line', start: [xHc - rMax, rMin], end: [xHc + rMax, rMin] }] },
  ];
  if (evaluated.clutch.clutchKind === 'vertical-friction') {
    const ri = input.clutch?.clutchKind === 'vertical-friction' ? (input.clutch.discInnerRadiusMm ?? 1.4) : 1.4;
    const ro = input.clutch?.clutchKind === 'vertical-friction' ? (input.clutch.discOuterRadiusMm ?? 2.6) : 2.6;
    constructionContours.push(
      { id: 'vertical-clutch-inner', role: 'mark', closed: true, nestingDepth: 0, curves: [{ kind: 'circle', center: [xHc, 0], radius: ri }] },
      { id: 'vertical-clutch-outer', role: 'mark', closed: true, nestingDepth: 0, curves: [{ kind: 'circle', center: [xHc, 0], radius: ro }] },
    );
  } else {
    const aSet = evaluated.clutch.operatingCenterDistanceMm as number;
    const hInput = input.clutch?.clutchKind === 'horizontal-lateral' ? input.clutch : undefined;
    const m = hInput?.moduleMm ?? 0.08;
    const rCoup = 0.5 * m * (hInput?.couplingWheelTeeth ?? 80);
    const rChrono = 0.5 * m * (hInput?.chronoRunnerTeeth ?? 100);
    const xCoup = xHc - aSet;
    const phiCoup = Math.min(0.45, Math.asin(Math.min(0.95, boundY / rCoup)));
    const phiChrono = Math.min(0.45, Math.asin(Math.min(0.95, boundY / rChrono)));
    const clutchCurves: Curve2D[] = [
      { kind: 'line', start: [Math.max(-boundY, xCoup), 0], end: [xHc, 0] },
      { kind: 'arc', center: [xCoup, 0], radius: rCoup, startAngle: -phiCoup, sweepAngle: 2 * phiCoup },
      { kind: 'arc', center: [xHc, 0], radius: rChrono, startAngle: Math.PI - phiChrono, sweepAngle: 2 * phiChrono },
    ];
    constructionContours.push({ id: 'horizontal-clutch-mesh', role: 'open', closed: false, nestingDepth: 0, curves: clutchCurves });
  }
  const layers: Layer2D[] = [
    { operation: 'cut', name: 'chronograph-cut', contours: cutContours },
    { operation: 'construction', name: 'chronograph-construction', contours: constructionContours },
  ];
  return { name: 'horology-chronograph-schematic', precisionProfile: 'horology', units: 'mm', bounds: computeDocumentBounds(layers, 1e-4), layers };
}
