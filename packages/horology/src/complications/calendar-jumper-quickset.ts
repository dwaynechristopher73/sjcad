/**
 * Headless Horological Calendar Jumper-Spring, 24-Hour Quickset Danger-Zone & EoPR Torque Budget Engine
 * (`EQ-HORO-015`, `Trap H16`–`Trap H18`) plus Combined Complications Workbench.
 * Pure IEEE-754 TypeScript (`mm` Z-up, `horology` profile `1e-4 / 1e-6 mm`, zero OCCT/DOM/Three.js).
 */
import type { Vec2 } from '@sjcad/kernel';
import {
  computeDocumentBounds, ensurePolygonWinding, exportToDxf, exportToSvg, polygonToContour2D,
  type Contour2D, type Curve2D, type Export2DDocument, type Layer2D,
} from '@sjcad/interchange';
import {
  buildChronographSchematic2D, evaluateChronographMechanics, HorologyComplicationsError,
  type ChronographMechanicsInput, type ChronographMechanicsResult,
  type ComplicationsSourceTag, type HorologyComplicationsErrorCode,
} from './chronograph-mechanics.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export type CalendarSpringAlloyId =
  | 'spring-steel-c1095' | 'beryllium-copper-c17200' | 'phosphor-bronze-c51000' | 'nickel-silver-cw409j';
export interface CalendarSpringAlloySpec {
  readonly id: CalendarSpringAlloyId; readonly label: string; readonly elasticModulusMpa: number;
  readonly yieldStrengthMpa: number; readonly enduranceLimitMpa: number; readonly sourceTag: 'reference-default';
}
export const CALENDAR_SPRING_ALLOY_CATALOG: Readonly<
  Record<CalendarSpringAlloyId, CalendarSpringAlloySpec>
> = Object.freeze({
  'spring-steel-c1095': Object.freeze({ id: 'spring-steel-c1095', label: 'Carbon Spring Steel C1095 (Tempered)', elasticModulusMpa: 205000, yieldStrengthMpa: 1650, enduranceLimitMpa: 750, sourceTag: 'reference-default' }),
  'beryllium-copper-c17200': Object.freeze({ id: 'beryllium-copper-c17200', label: 'Beryllium Copper C17200 (Non-Magnetic)', elasticModulusMpa: 128000, yieldStrengthMpa: 1100, enduranceLimitMpa: 310, sourceTag: 'reference-default' }),
  'phosphor-bronze-c51000': Object.freeze({ id: 'phosphor-bronze-c51000', label: 'Phosphor Bronze C51000', elasticModulusMpa: 110000, yieldStrengthMpa: 550, enduranceLimitMpa: 180, sourceTag: 'reference-default' }),
  'nickel-silver-cw409j': Object.freeze({ id: 'nickel-silver-cw409j', label: 'Nickel Silver CW409J (Maillechort)', elasticModulusMpa: 132000, yieldStrengthMpa: 480, enduranceLimitMpa: 165, sourceTag: 'reference-default' }),
});

export type DateRingToothSide = 'internal' | 'external';
export type CalendarDriveKind = 'semi-instantaneous-finger' | 'instantaneous-snail-cam';
export type JumperSpringStatus = 'ok' | 'marginal-spring-warn' | 'jumper-fatigue-fail' | 'jumper-yield-fail';
export type QuicksetWindowStatus =
  | 'safe-window-ok' | 'danger-zone-clutch-slip-warn' | 'danger-zone-jam-fail'
  | 'finger-no-engagement-fail' | 'finger-root-bottoming-fail';
export type CalendarTorqueBudgetStatus = 'ok' | 'low-torque-margin-warn' | 'midnight-torque-stall-fail';
export type HorologyComplicationsWorkbenchMode =
  | 'chronograph-only' | 'calendar-only' | 'full-complications-workbench';
export type ComplicationsWorkbenchPresetId =
  | 'hg3-column-wheel-horiz' | 'modern-vertical-clutch' | 'snail-instantaneous-date'
  | 'quickset-danger-trap-demo' | 'heart-cam-lock-trap-demo';

export interface DateRingJumperInput {
  readonly dateRingTeeth?: number | undefined; readonly dateRingPitchRadiusMm?: number | undefined;
  readonly toothHeightMm?: number | undefined; readonly forwardFlankAngleDeg?: number | undefined;
  readonly reverseFlankAngleDeg?: number | undefined; readonly springAlloyId?: CalendarSpringAlloyId | undefined;
  readonly elasticModulusMpa?: number | undefined; readonly yieldStrengthMpa?: number | undefined;
  readonly enduranceLimitMpa?: number | undefined; readonly beamLengthMm?: number | undefined;
  readonly beamAxialThicknessMm?: number | undefined; readonly beamRootWidthMm?: number | undefined;
  readonly beamTaperRatio?: number | undefined; readonly preloadDeflectionMm?: number | undefined;
  readonly jumperFrictionCoeff?: number | undefined;
}
export interface DateRingJumperResult {
  readonly sourceTag: ComplicationsSourceTag; readonly dateRingTeeth: number; readonly toothPitchAngleDeg: number;
  readonly toothPitchArcMm: number; readonly valleyFlatWidthMm: number; readonly rootInertiaMm4: number;
  readonly taperComplianceFactor: number; readonly stiffnessNPerMm: number; readonly peakDeflectionMm: number;
  readonly preloadForceN: number; readonly peakTipForceN: number; readonly frictionAngleDeg: number;
  readonly peakIndexingTorqueNmm: number; readonly valleyRetentionTorqueNmm: number;
  readonly maxBendingStressMpa: number; readonly minBendingStressMpa: number;
  readonly meanStressMpa: number; readonly alternatingStressMpa: number;
  readonly yieldSafetyFactor: number; readonly fatigueSafetyFactor: number;
  readonly status: JumperSpringStatus; readonly passed: boolean; readonly warnings: readonly string[];
}
export interface QuicksetDangerZoneInput {
  readonly dateRingPitchRadiusMm?: number | undefined; readonly toothHeightMm?: number | undefined;
  readonly ringToothSide?: DateRingToothSide | undefined; readonly calendarDriveKind?: CalendarDriveKind | undefined;
  readonly wheel24CenterDistanceMm?: number | undefined; readonly drivingFingerRadiusMm?: number | undefined;
  readonly drivingFingerTipWidthMm?: number | undefined; readonly quicksetGuardMarginDeg?: number | undefined;
  readonly snailCamWindArcDeg?: number | undefined; readonly snailPostDropClearanceDeg?: number | undefined;
  readonly quicksetTestHour?: number | undefined; readonly hasQuicksetSafetyClutch?: boolean | undefined;
}
export interface QuicksetDangerZoneResult {
  readonly ringToothSide: DateRingToothSide; readonly calendarDriveKind: CalendarDriveKind;
  readonly toothTipRadiusMm: number; readonly toothRootRadiusMm: number;
  readonly radialPenetrationMm: number; readonly rootClearanceMm: number;
  readonly halfEngagementArcDeg: number; readonly fingerTipArcDeg: number;
  readonly totalFingerEngagementArcDeg: number; readonly dangerZoneStartHour: number;
  readonly dangerZoneEndHour: number; readonly dangerZoneTotalHours: number;
  readonly quicksetTestHour: number; readonly inDangerZone: boolean;
  readonly status: QuicksetWindowStatus; readonly passed: boolean; readonly warnings: readonly string[];
}
export interface CalendarTorqueBudgetInput {
  readonly calendarDriveKind?: CalendarDriveKind | undefined; readonly barrelTorqueEoprNmm?: number | undefined;
  readonly barrelToCenterRatio?: number | undefined; readonly barrelToCenterEfficiency?: number | undefined;
  readonly calendarTrainEfficiency?: number | undefined; readonly calendarTorqueBudgetFraction?: number | undefined;
  readonly dateRingSlidingDragNmm?: number | undefined; readonly dateRingPitchRadiusMm?: number | undefined;
  readonly drivingFingerRadiusMm?: number | undefined; readonly fingerMeshEfficiency?: number | undefined;
  readonly snailCamWindArcDeg?: number | undefined; readonly snailCamEfficiency?: number | undefined;
  readonly snapOverSafetyFactor?: number | undefined;
}
export interface CalendarTorqueBudgetResult {
  readonly calendarDriveKind: CalendarDriveKind; readonly centerTorqueEoprNmm: number;
  readonly wheel24AvailableTorqueNmm: number; readonly wheel24BudgetTorqueNmm: number;
  readonly jumpEnergyRequiredMj: number; readonly wheel24RequiredTorqueNmm: number;
  readonly torqueBudgetSafetyFactor: number; readonly centerTorqueLoadFraction: number;
  readonly status: CalendarTorqueBudgetStatus; readonly passed: boolean; readonly warnings: readonly string[];
}
export interface CalendarJumperQuicksetInput {
  readonly jumper?: DateRingJumperInput | undefined; readonly quickset?: QuicksetDangerZoneInput | undefined;
  readonly torqueBudget?: CalendarTorqueBudgetInput | undefined;
}
export interface CalendarJumperQuicksetResult {
  readonly sourceTag: ComplicationsSourceTag; readonly jumper: DateRingJumperResult;
  readonly quickset: QuicksetDangerZoneResult; readonly torqueBudget: CalendarTorqueBudgetResult;
  readonly passed: boolean; readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}
export interface HorologyComplicationsWorkbenchInput {
  readonly mode: HorologyComplicationsWorkbenchMode; readonly presetId?: ComplicationsWorkbenchPresetId | undefined;
  readonly chronograph?: ChronographMechanicsInput | undefined; readonly calendar?: CalendarJumperQuicksetInput | undefined;
}
export interface HorologyComplicationsWorkbenchResult {
  readonly mode: HorologyComplicationsWorkbenchMode; readonly chronograph: ChronographMechanicsResult | null;
  readonly calendar: CalendarJumperQuicksetResult | null; readonly schematic2D: Export2DDocument;
  readonly schematicSvg: string; readonly schematicDxf: string; readonly allPassed: boolean;
  readonly warnings: readonly string[]; readonly calculationSheetMarkdown: string; readonly reportJson: string;
}
export const COMPLICATIONS_WORKBENCH_PRESETS: Readonly<Record<ComplicationsWorkbenchPresetId, HorologyComplicationsWorkbenchInput>> = Object.freeze({
  'hg3-column-wheel-horiz': Object.freeze({ mode: 'full-complications-workbench', presetId: 'hg3-column-wheel-horiz', chronograph: Object.freeze({ clutch: Object.freeze({ clutchKind: 'horizontal-lateral' }) }), calendar: Object.freeze({ quickset: Object.freeze({ calendarDriveKind: 'semi-instantaneous-finger', quicksetTestHour: 6.0 }) }) }),
  'modern-vertical-clutch': Object.freeze({ mode: 'full-complications-workbench', presetId: 'modern-vertical-clutch', chronograph: Object.freeze({ clutch: Object.freeze({ clutchKind: 'vertical-friction' }) }), calendar: Object.freeze({ quickset: Object.freeze({ calendarDriveKind: 'semi-instantaneous-finger', quicksetTestHour: 6.0 }) }) }),
  'snail-instantaneous-date': Object.freeze({ mode: 'full-complications-workbench', presetId: 'snail-instantaneous-date', chronograph: Object.freeze({ clutch: Object.freeze({ clutchKind: 'horizontal-lateral' }) }), calendar: Object.freeze({ quickset: Object.freeze({ calendarDriveKind: 'instantaneous-snail-cam', snailCamWindArcDeg: 90.0, quicksetTestHour: 12.0 }), torqueBudget: Object.freeze({ calendarDriveKind: 'instantaneous-snail-cam', snailCamWindArcDeg: 90.0 }) }) }),
  'quickset-danger-trap-demo': Object.freeze({ mode: 'full-complications-workbench', presetId: 'quickset-danger-trap-demo', chronograph: Object.freeze({ clutch: Object.freeze({ clutchKind: 'horizontal-lateral' }) }), calendar: Object.freeze({ quickset: Object.freeze({ calendarDriveKind: 'semi-instantaneous-finger', quicksetTestHour: 22.5, hasQuicksetSafetyClutch: false }) }) }),
  'heart-cam-lock-trap-demo': Object.freeze({ mode: 'full-complications-workbench', presetId: 'heart-cam-lock-trap-demo', chronograph: Object.freeze({ clutch: Object.freeze({ clutchKind: 'horizontal-lateral' }), heartCam: Object.freeze({ frictionPairId: 'steel-steel-dry' }) }), calendar: Object.freeze({ quickset: Object.freeze({ calendarDriveKind: 'semi-instantaneous-finger', quicksetTestHour: 6.0 }) }) }),
});

function assertFinite(v: number, code: HorologyComplicationsErrorCode): number {
  if (!Number.isFinite(v)) throw new HorologyComplicationsError(code, 'Parameter must be finite.');
  return v;
}

/** Exact Euler-Bernoulli linearly tapered cantilever compliance factor `C_taper(lambda)` (5-term Taylor for `|1-lambda| < 1e-3`). */
export function computeTaperedBeamComplianceFactor(taperRatio: number): number {
  const code: HorologyComplicationsErrorCode = 'INVALID_DATE_RING_PARAMS';
  if (!Number.isFinite(taperRatio) || taperRatio < 0.4 || taperRatio > 1.0) throw new HorologyComplicationsError(code, 'beamTaperRatio must lie in [0.40, 1.00].');
  const alpha = 1 - taperRatio;
  if (Math.abs(alpha) < 1e-3) {
    const a2 = alpha * alpha;
    return 1 + (3 / 4) * alpha + (3 / 5) * a2 + 0.5 * a2 * alpha + (3 / 7) * a2 * a2;
  }
  return (3 / (alpha * alpha * alpha)) * (-Math.log(taperRatio) - (alpha * (3 - taperRatio)) / 2);
}

/** Evaluate Z-tooth date ring & uniform/tapered cantilever jumper spring bending/fatigue (`EQ-HORO-015` §1). */
export function evaluateDateRingJumperSpring(input: DateRingJumperInput = {}): DateRingJumperResult {
  const code: HorologyComplicationsErrorCode = 'INVALID_DATE_RING_PARAMS';
  const zd = assertFinite(input.dateRingTeeth ?? 31, code);
  const rd = assertFinite(input.dateRingPitchRadiusMm ?? 11.5, code);
  const ht = assertFinite(input.toothHeightMm ?? 0.65, code);
  const gFwdDeg = assertFinite(input.forwardFlankAngleDeg ?? 45.0, code);
  const gRevDeg = assertFinite(input.reverseFlankAngleDeg ?? 45.0, code);
  const alloyId = input.springAlloyId ?? 'spring-steel-c1095';
  if (!Object.prototype.hasOwnProperty.call(CALENDAR_SPRING_ALLOY_CATALOG, alloyId)) {
    throw new HorologyComplicationsError(code, `Unknown springAlloyId "${String(alloyId)}".`);
  }
  const alloy = CALENDAR_SPRING_ALLOY_CATALOG[alloyId];
  const E = assertFinite(input.elasticModulusMpa ?? alloy.elasticModulusMpa, code);
  const sy = assertFinite(input.yieldStrengthMpa ?? alloy.yieldStrengthMpa, code);
  const se = assertFinite(input.enduranceLimitMpa ?? alloy.enduranceLimitMpa, code);
  const ls = assertFinite(input.beamLengthMm ?? 9.0, code);
  const bs = assertFinite(input.beamAxialThicknessMm ?? 0.35, code);
  const h0 = assertFinite(input.beamRootWidthMm ?? 0.16, code);
  const lambda = assertFinite(input.beamTaperRatio ?? 1.0, code);
  const d0 = assertFinite(input.preloadDeflectionMm ?? 0.12, code);
  const muJ = assertFinite(input.jumperFrictionCoeff ?? 0.12, code);

  if (!Number.isInteger(zd) || zd < 7 || zd > 62 || rd <= 0 || ht <= 0 || ht >= rd || gFwdDeg <= 15 || gFwdDeg >= 75 || gRevDeg <= 15 || gRevDeg >= 75 || E <= 0 || sy <= 0 || se <= 0 || se > sy || ls <= 0 || bs <= 0 || h0 <= 0 || d0 < 0 || muJ < 0) {
    throw new HorologyComplicationsError(code, 'Invalid date-ring or jumper spring parameter.');
  }
  const taperComplianceFactor = computeTaperedBeamComplianceFactor(lambda);
  const toothPitchAngleDeg = 360 / zd;
  const toothPitchArcMm = (2 * Math.PI * rd) / zd;
  const gFwdRad = gFwdDeg * DEG_TO_RAD;
  const gRevRad = gRevDeg * DEG_TO_RAD;
  const toothSpan = ht / Math.tan(gFwdRad) + ht / Math.tan(gRevRad);
  if (toothSpan > toothPitchArcMm) throw new HorologyComplicationsError(code, 'Date-ring tooth flanks overlap.');
  const phiRad = Math.atan(muJ);
  const frictionAngleDeg = phiRad * RAD_TO_DEG;
  if (gFwdDeg + frictionAngleDeg >= 88.0 || gRevDeg + frictionAngleDeg >= 88.0) {
    throw new HorologyComplicationsError(code, 'Date-ring forward or reverse flank self-locks (>= 88.0 deg).');
  }

  const sourceTag: ComplicationsSourceTag =
    input.elasticModulusMpa !== undefined || input.yieldStrengthMpa !== undefined || input.enduranceLimitMpa !== undefined
      ? 'owner-measured' : 'reference-default';
  const valleyFlatWidthMm = toothPitchArcMm - toothSpan;
  const rootInertiaMm4 = (bs * h0 * h0 * h0) / 12;
  const stiffnessNPerMm = (3 * E * rootInertiaMm4) / (taperComplianceFactor * ls * ls * ls);
  const peakDeflectionMm = d0 + ht;
  const preloadForceN = stiffnessNPerMm * d0;
  const peakTipForceN = stiffnessNPerMm * peakDeflectionMm;
  const peakIndexingTorqueNmm = peakTipForceN * rd * Math.tan(gFwdRad + phiRad);
  const valleyRetentionTorqueNmm = preloadForceN * rd * Math.tan(gRevRad + phiRad);
  const maxBendingStressMpa = (6 * peakTipForceN * ls) / (bs * h0 * h0);
  const minBendingStressMpa = (6 * preloadForceN * ls) / (bs * h0 * h0);
  const meanStressMpa = 0.5 * (maxBendingStressMpa + minBendingStressMpa);
  const alternatingStressMpa = 0.5 * (maxBendingStressMpa - minBendingStressMpa);
  const yieldSafetyFactor = sy / maxBendingStressMpa;
  const fatigueSafetyFactor = 1 / (alternatingStressMpa / se + meanStressMpa / sy);

  let status: JumperSpringStatus = 'ok';
  if (yieldSafetyFactor < 1.25) status = 'jumper-yield-fail';
  else if (fatigueSafetyFactor < 1.1) status = 'jumper-fatigue-fail';
  else if (yieldSafetyFactor < 1.5 || fatigueSafetyFactor < 1.5) status = 'marginal-spring-warn';
  const passed = status === 'ok' || status === 'marginal-spring-warn';
  const warnings: string[] = [];
  if (status === 'jumper-yield-fail') warnings.push(`Jumper spring yield failure: sig_max=${maxBendingStressMpa.toFixed(1)} MPa, SF_y=${yieldSafetyFactor.toFixed(3)} < 1.25.`);
  if (status === 'jumper-fatigue-fail') warnings.push(`Jumper spring Modified Goodman fatigue failure: SF_f=${fatigueSafetyFactor.toFixed(3)} < 1.10.`);
  if (status === 'marginal-spring-warn') warnings.push(`Marginal jumper spring safety factor: SF_y=${yieldSafetyFactor.toFixed(3)}, SF_f=${fatigueSafetyFactor.toFixed(3)}.`);

  return {
    sourceTag, dateRingTeeth: zd, toothPitchAngleDeg, toothPitchArcMm, valleyFlatWidthMm, rootInertiaMm4,
    taperComplianceFactor, stiffnessNPerMm, peakDeflectionMm, preloadForceN, peakTipForceN, frictionAngleDeg,
    peakIndexingTorqueNmm, valleyRetentionTorqueNmm, maxBendingStressMpa, minBendingStressMpa,
    meanStressMpa, alternatingStressMpa, yieldSafetyFactor, fatigueSafetyFactor, status, passed, warnings: Object.freeze(warnings),
  };
}

/** Evaluate 24-hour driving finger engagement & quickset midnight danger zone (`EQ-HORO-015` §2). */
export function evaluateQuicksetDangerZone(input: QuicksetDangerZoneInput = {}): QuicksetDangerZoneResult {
  const code: HorologyComplicationsErrorCode = 'INVALID_QUICKSET_PARAMS';
  const ringToothSide = input.ringToothSide ?? 'internal';
  const calendarDriveKind = input.calendarDriveKind ?? 'semi-instantaneous-finger';
  if ((ringToothSide !== 'internal' && ringToothSide !== 'external') || (calendarDriveKind !== 'semi-instantaneous-finger' && calendarDriveKind !== 'instantaneous-snail-cam')) {
    throw new HorologyComplicationsError(code, 'Invalid ringToothSide or calendarDriveKind.');
  }
  const rd = assertFinite(input.dateRingPitchRadiusMm ?? 11.5, code);
  const ht = assertFinite(input.toothHeightMm ?? 0.65, code);
  const c24 = assertFinite(input.wheel24CenterDistanceMm ?? 7.8, code);
  const rf = assertFinite(input.drivingFingerRadiusMm ?? 3.9, code);
  const wf = assertFinite(input.drivingFingerTipWidthMm ?? 0.45, code);
  const guardDeg = assertFinite(input.quicksetGuardMarginDeg ?? 7.5, code);
  const snailWindDeg = assertFinite(input.snailCamWindArcDeg ?? 90.0, code);
  const snailPostDeg = assertFinite(input.snailPostDropClearanceDeg ?? 15.0, code);
  const testHour = assertFinite(input.quicksetTestHour ?? 6.0, code);
  const hasClutch = input.hasQuicksetSafetyClutch ?? false;

  const isInternal = ringToothSide === 'internal';
  if (rd <= 0 || ht <= 0 || ht >= rd || c24 <= 0 || rf <= 0 || wf <= 0 || guardDeg < 0 || guardDeg > 30 || snailWindDeg < 15 || snailWindDeg > 300 || snailPostDeg < 0 || snailPostDeg > 60 || testHour < 0 || testHour >= 24 || (isInternal && c24 >= rd - ht / 2) || (!isInternal && c24 <= rd + ht / 2)) {
    throw new HorologyComplicationsError(code, 'Invalid quickset geometry, arc bounds, or quicksetTestHour.');
  }

  const toothTipRadiusMm = isInternal ? rd - ht / 2 : rd + ht / 2;
  const toothRootRadiusMm = isInternal ? rd + ht / 2 : rd - ht / 2;
  const radialPenetrationMm = isInternal ? c24 + rf - toothTipRadiusMm : toothTipRadiusMm - (c24 - rf);
  const rootClearanceMm = isInternal ? toothRootRadiusMm - (c24 + rf) : c24 - rf - toothRootRadiusMm;
  const rawCos = isInternal
    ? (toothTipRadiusMm * toothTipRadiusMm - c24 * c24 - rf * rf) / (2 * c24 * rf)
    : (c24 * c24 + rf * rf - toothTipRadiusMm * toothTipRadiusMm) / (2 * c24 * rf);
  const fingerTipArcDeg = (wf / rf) * RAD_TO_DEG;
  const halfEngagementArcDeg = radialPenetrationMm <= 0 ? 0 : Math.acos(Math.max(-1, Math.min(1, rawCos))) * RAD_TO_DEG;
  const totalFingerEngagementArcDeg = radialPenetrationMm <= 0 ? 0 : 2 * halfEngagementArcDeg + fingerTipArcDeg;
  const dtPre = calendarDriveKind === 'semi-instantaneous-finger'
    ? (halfEngagementArcDeg + fingerTipArcDeg / 2 + guardDeg) / 15.0 : (snailWindDeg + guardDeg) / 15.0;
  const dtPost = calendarDriveKind === 'semi-instantaneous-finger' ? dtPre : (snailPostDeg + guardDeg) / 15.0;
  const dangerZoneStartHour = (((24 - dtPre) % 24) + 24) % 24;
  const dangerZoneEndHour = dtPost % 24;
  const dangerZoneTotalHours = Math.min(24, dtPre + dtPost);
  const inDangerZone = dtPre + dtPost >= 24 || testHour >= dangerZoneStartHour || testHour <= dangerZoneEndHour;

  let status: QuicksetWindowStatus = 'safe-window-ok';
  if (radialPenetrationMm <= 0) status = 'finger-no-engagement-fail';
  else if (rootClearanceMm < 0.05) status = 'finger-root-bottoming-fail';
  else if (inDangerZone && !hasClutch) status = 'danger-zone-jam-fail';
  else if (inDangerZone && hasClutch) status = 'danger-zone-clutch-slip-warn';
  const passed = status === 'safe-window-ok' || status === 'danger-zone-clutch-slip-warn';
  const warnings: string[] = [];
  if (status === 'finger-no-engagement-fail') warnings.push(`Driving finger fails to engage date teeth: pen=${radialPenetrationMm.toFixed(4)} mm <= 0.`);
  if (status === 'finger-root-bottoming-fail') warnings.push(`Driving finger bottoms in tooth root: c_root=${rootClearanceMm.toFixed(4)} mm < 0.050 mm.`);
  if (status === 'danger-zone-jam-fail') warnings.push(`Quickset jam in midnight danger zone [${dangerZoneStartHour.toFixed(2)}h, ${dangerZoneEndHour.toFixed(2)}h] at ${testHour.toFixed(2)}h.`);
  if (status === 'danger-zone-clutch-slip-warn') warnings.push(`Quickset engaged inside danger zone at ${testHour.toFixed(2)}h; protected by spring safety clutch.`);

  return {
    ringToothSide, calendarDriveKind, toothTipRadiusMm, toothRootRadiusMm, radialPenetrationMm, rootClearanceMm,
    halfEngagementArcDeg, fingerTipArcDeg, totalFingerEngagementArcDeg, dangerZoneStartHour, dangerZoneEndHour,
    dangerZoneTotalHours, quicksetTestHour: testHour, inDangerZone, status, passed, warnings: Object.freeze(warnings),
  };
}

/** Evaluate End-of-Power-Reserve midnight date-change torque budget (`EQ-HORO-015` §3). */
export function evaluateCalendarTorqueBudget(
  input: CalendarTorqueBudgetInput | undefined,
  jumperResult: DateRingJumperResult,
  jumperInput?: DateRingJumperInput,
): CalendarTorqueBudgetResult {
  const code: HorologyComplicationsErrorCode = 'INVALID_CALENDAR_TORQUE_PARAMS';
  const calendarDriveKind = input?.calendarDriveKind ?? 'semi-instantaneous-finger';
  if (calendarDriveKind !== 'semi-instantaneous-finger' && calendarDriveKind !== 'instantaneous-snail-cam') {
    throw new HorologyComplicationsError(code, 'Invalid calendarDriveKind.');
  }
  const tauB = assertFinite(input?.barrelTorqueEoprNmm ?? 4.0, code);
  const rb2c = assertFinite(input?.barrelToCenterRatio ?? 80 / 12, code);
  const etaB2c = assertFinite(input?.barrelToCenterEfficiency ?? 0.92, code);
  const etaCal = assertFinite(input?.calendarTrainEfficiency ?? 0.78, code);
  const beta = assertFinite(input?.calendarTorqueBudgetFraction ?? 0.35, code);
  const drag = assertFinite(input?.dateRingSlidingDragNmm ?? 0.1, code);
  const rd = assertFinite(input?.dateRingPitchRadiusMm ?? jumperInput?.dateRingPitchRadiusMm ?? 11.5, code);
  const rf = assertFinite(input?.drivingFingerRadiusMm ?? 3.9, code);
  const etaFinger = assertFinite(input?.fingerMeshEfficiency ?? 0.85, code);
  const snailWindDeg = assertFinite(input?.snailCamWindArcDeg ?? 90.0, code);
  const etaSnail = assertFinite(input?.snailCamEfficiency ?? 0.75, code);
  const kSnap = assertFinite(input?.snapOverSafetyFactor ?? 1.5, code);
  if (tauB <= 0 || rb2c <= 0 || etaB2c <= 0 || etaB2c > 1 || etaCal <= 0 || etaCal > 1 || beta <= 0 || beta > 1 || drag < 0 || rd <= 0 || rf <= 0 || etaFinger <= 0 || etaFinger > 1 || snailWindDeg < 15 || snailWindDeg > 300 || etaSnail <= 0 || etaSnail > 1 || kSnap < 1.0) {
    throw new HorologyComplicationsError(code, 'Invalid calendar torque budget parameter.');
  }

  const centerTorqueEoprNmm = (tauB / rb2c) * etaB2c;
  const wheel24AvailableTorqueNmm = 24.0 * centerTorqueEoprNmm * etaCal;
  const wheel24BudgetTorqueNmm = beta * wheel24AvailableTorqueNmm;
  const ht = jumperInput?.toothHeightMm ?? 0.65;
  const gFwdRad = (jumperInput?.forwardFlankAngleDeg ?? 45.0) * DEG_TO_RAD;
  const phiRad = jumperResult.frictionAngleDeg * DEG_TO_RAD;
  const jumpEnergyRequiredMj =
    kSnap * (0.5 * (jumperResult.preloadForceN + jumperResult.peakTipForceN) * ht * (Math.tan(gFwdRad + phiRad) / Math.tan(gFwdRad)) + drag * (Math.PI / jumperResult.dateRingTeeth));
  const wheel24RequiredTorqueNmm = calendarDriveKind === 'semi-instantaneous-finger'
    ? ((jumperResult.peakIndexingTorqueNmm + drag) / etaFinger) * (rf / rd)
    : (2 * jumpEnergyRequiredMj) / (etaSnail * snailWindDeg * DEG_TO_RAD);
  const torqueBudgetSafetyFactor = wheel24BudgetTorqueNmm / wheel24RequiredTorqueNmm;
  const centerTorqueLoadFraction = wheel24RequiredTorqueNmm / wheel24AvailableTorqueNmm;

  let status: CalendarTorqueBudgetStatus = 'ok';
  if (torqueBudgetSafetyFactor < 1.0) status = 'midnight-torque-stall-fail';
  else if (torqueBudgetSafetyFactor < 1.5) status = 'low-torque-margin-warn';
  const passed = status === 'ok' || status === 'low-torque-margin-warn';
  const warnings: string[] = [];
  if (status === 'midnight-torque-stall-fail') warnings.push(`EoPR midnight date-change torque stall: SF_trq=${torqueBudgetSafetyFactor.toFixed(3)} < 1.00.`);
  if (status === 'low-torque-margin-warn') warnings.push(`Low EoPR calendar torque margin: SF_trq=${torqueBudgetSafetyFactor.toFixed(3)} < 1.50.`);

  return {
    calendarDriveKind, centerTorqueEoprNmm, wheel24AvailableTorqueNmm, wheel24BudgetTorqueNmm,
    jumpEnergyRequiredMj, wheel24RequiredTorqueNmm, torqueBudgetSafetyFactor, centerTorqueLoadFraction,
    status, passed, warnings: Object.freeze(warnings),
  };
}

/** Render deterministic K-08 LF-only zero-timestamp Markdown sheet for `EQ-HORO-015`. */
export function renderCalendarJumperMarkdown(result: CalendarJumperQuicksetResult): string {
  const { jumper: j, quickset: q, torqueBudget: t } = result;
  return [
    '# SJ Cad Calendar Jumper-Spring & Quickset Mechanics (`EQ-HORO-015`)', '',
    `- **Overall Status:** ${result.passed ? 'PASS' : 'FAIL'} (\`sourceTag=${result.sourceTag}\`)`,
    `- **Jumper Spring:** \`${j.status}\` (Zd=${j.dateRingTeeth}, C_taper=${j.taperComplianceFactor.toFixed(4)}, k_s=${j.stiffnessNPerMm.toFixed(5)} N/mm, sig_max=${j.maxBendingStressMpa.toFixed(2)} MPa, SF_y=${j.yieldSafetyFactor.toFixed(3)}, SF_f=${j.fatigueSafetyFactor.toFixed(3)})`,
    `- **Quickset Danger Zone (\`${q.calendarDriveKind}\`):** \`${q.status}\` (pen=${q.radialPenetrationMm.toFixed(4)} mm, c_root=${q.rootClearanceMm.toFixed(4)} mm, DZ=[${q.dangerZoneStartHour.toFixed(2)}h, ${q.dangerZoneEndHour.toFixed(2)}h] (${q.dangerZoneTotalHours.toFixed(2)}h), test=${q.quicksetTestHour.toFixed(2)}h)`,
    `- **EoPR Torque Budget:** \`${t.status}\` (E_jump=${t.jumpEnergyRequiredMj.toFixed(5)} mJ, tau24_bud=${t.wheel24BudgetTorqueNmm.toFixed(4)} N·mm, tau24_req=${t.wheel24RequiredTorqueNmm.toFixed(4)} N·mm, SF_trq=${t.torqueBudgetSafetyFactor.toFixed(3)})`,
  ].join('\n') + '\n';
}

/** Serialize deterministic K-08 LF-only zero-timestamp JSON report for `EQ-HORO-015`. */
export function serializeCalendarJumperJson(result: CalendarJumperQuicksetResult): string {
  return JSON.stringify({
    sourceTag: result.sourceTag, jumper: result.jumper, quickset: result.quickset,
    torqueBudget: result.torqueBudget, passed: result.passed, warnings: result.warnings,
  }, null, 2);
}

/** Evaluate complete calendar jumper + quickset danger-zone + EoPR torque budget stack (`EQ-HORO-015`). */
export function evaluateCalendarJumperQuickset(input: CalendarJumperQuicksetInput = {}): CalendarJumperQuicksetResult {
  const jumper = evaluateDateRingJumperSpring(input.jumper);
  const quicksetInput: QuicksetDangerZoneInput = {
    ...(input.jumper?.dateRingPitchRadiusMm !== undefined ? { dateRingPitchRadiusMm: input.jumper.dateRingPitchRadiusMm } : {}),
    ...(input.jumper?.toothHeightMm !== undefined ? { toothHeightMm: input.jumper.toothHeightMm } : {}),
    ...input.quickset,
  };
  const quickset = evaluateQuicksetDangerZone(quicksetInput);
  const torqueInput: CalendarTorqueBudgetInput = {
    ...(quicksetInput.calendarDriveKind !== undefined ? { calendarDriveKind: quicksetInput.calendarDriveKind } : {}),
    ...(quicksetInput.dateRingPitchRadiusMm !== undefined ? { dateRingPitchRadiusMm: quicksetInput.dateRingPitchRadiusMm } : {}),
    ...(quicksetInput.drivingFingerRadiusMm !== undefined ? { drivingFingerRadiusMm: quicksetInput.drivingFingerRadiusMm } : {}),
    ...(quicksetInput.snailCamWindArcDeg !== undefined ? { snailCamWindArcDeg: quicksetInput.snailCamWindArcDeg } : {}),
    ...input.torqueBudget,
  };
  const torqueBudget = evaluateCalendarTorqueBudget(torqueInput, jumper, input.jumper);
  const passed = jumper.passed && quickset.passed && torqueBudget.passed;
  const warnings = Object.freeze([...jumper.warnings, ...quickset.warnings, ...torqueBudget.warnings]);
  const shell: CalendarJumperQuicksetResult = {
    sourceTag: jumper.sourceTag, jumper, quickset, torqueBudget, passed, warnings, calculationSheetMarkdown: '', reportJson: '',
  };
  return { ...shell, calculationSheetMarkdown: renderCalendarJumperMarkdown(shell), reportJson: serializeCalendarJumperJson(shell) };
}

/** Build 1:1 `horology` (`<= 1e-4 mm`) 2D calendar schematic (`BaseH2`: `26.0500 × 26.0500 mm`, jumper inside `R_outer`). */
export function buildCalendarSchematic2D(input: CalendarJumperQuicksetInput = {}, result?: CalendarJumperQuicksetResult): Export2DDocument {
  const evaluated = result ?? evaluateCalendarJumperQuickset(input);
  const zd = evaluated.jumper.dateRingTeeth;
  const rd = input.quickset?.dateRingPitchRadiusMm ?? input.jumper?.dateRingPitchRadiusMm ?? 11.5;
  const ht = input.quickset?.toothHeightMm ?? input.jumper?.toothHeightMm ?? 0.65;
  const gFwdRad = (input.jumper?.forwardFlankAngleDeg ?? 45.0) * DEG_TO_RAD;
  const gRevRad = (input.jumper?.reverseFlankAngleDeg ?? 45.0) * DEG_TO_RAD;
  const ls = input.jumper?.beamLengthMm ?? 9.0;
  const h0 = input.jumper?.beamRootWidthMm ?? 0.16;
  const lambda = input.jumper?.beamTaperRatio ?? 1.0;
  const c24 = input.quickset?.wheel24CenterDistanceMm ?? 7.8;
  const rf = input.quickset?.drivingFingerRadiusMm ?? 3.9;
  const guardDeg = input.quickset?.quicksetGuardMarginDeg ?? 7.5;
  const snailWindDeg = input.quickset?.snailCamWindArcDeg ?? 90.0;
  const snailPostDeg = input.quickset?.snailPostDropClearanceDeg ?? 15.0;
  const isInternal = evaluated.quickset.ringToothSide === 'internal';
  const rTip = evaluated.quickset.toothTipRadiusMm;
  const rRoot = evaluated.quickset.toothRootRadiusMm;
  const toothPts: Vec2[] = [];
  const dPitch = (2 * Math.PI) / zd;
  const dFwd = ht / (Math.tan(gFwdRad) * rd);
  const dRev = ht / (Math.tan(gRevRad) * rd);
  for (let k = 0; k < zd; k += 1) {
    const t0 = k * dPitch;
    toothPts.push([rRoot * Math.cos(t0), rRoot * Math.sin(t0)], [rTip * Math.cos(t0 + dFwd), rTip * Math.sin(t0 + dFwd)], [rRoot * Math.cos(t0 + dFwd + dRev), rRoot * Math.sin(t0 + dFwd + dRev)]);
  }
  const rOuter = isInternal ? rRoot + 1.2 : rTip;
  const cutContours: Contour2D[] = isInternal
    ? [{ id: 'date-ring-outer', role: 'outer', closed: true, nestingDepth: 0, curves: [{ kind: 'circle', center: [0, 0], radius: rOuter }] }, polygonToContour2D('date-ring-teeth', ensurePolygonWinding(toothPts, false), 'hole', 1, 'date-ring-outer')]
    : [polygonToContour2D('date-ring-teeth', ensurePolygonWinding(toothPts, true), 'outer', 0)];
  const halfL = Math.min(ls / 2, rOuter - 0.5);
  const maxSafeY = Math.sqrt(Math.max(0, (rOuter - h0 - 0.25) ** 2 - halfL * halfL));
  const yBlade = -Math.min(rTip * 0.45, maxSafeY * 0.8);
  const hTip = h0 * lambda;
  cutContours.push(polygonToContour2D('jumper-spring-blade', ensurePolygonWinding([[-halfL, yBlade - h0 / 2], [halfL, yBlade - hTip / 2], [halfL, yBlade + hTip / 2], [-halfL, yBlade + h0 / 2]], true), 'outer', 0));
  const preRad = evaluated.quickset.calendarDriveKind === 'semi-instantaneous-finger'
    ? (evaluated.quickset.halfEngagementArcDeg + evaluated.quickset.fingerTipArcDeg / 2 + guardDeg) * DEG_TO_RAD : (snailWindDeg + guardDeg) * DEG_TO_RAD;
  const postRad = evaluated.quickset.calendarDriveKind === 'semi-instantaneous-finger' ? preRad : (snailPostDeg + guardDeg) * DEG_TO_RAD;
  const centerAngle = isInternal ? 0 : Math.PI;
  const constructionContours: Contour2D[] = [
    { id: 'date-ring-pitch', role: 'mark', closed: true, nestingDepth: 0, curves: [{ kind: 'circle', center: [0, 0], radius: rd }] },
    { id: 'wheel-24h-finger-sweep', role: 'mark', closed: true, nestingDepth: 0, curves: [{ kind: 'circle', center: [c24, 0], radius: rf }] },
    { id: 'quickset-danger-zone-arc', role: 'open', closed: false, nestingDepth: 0, curves: [{ kind: 'arc', center: [c24, 0], radius: rf, startAngle: centerAngle - preRad, sweepAngle: Math.min(2 * Math.PI, preRad + postRad) }] },
  ];
  const layers: Layer2D[] = [
    { operation: 'cut', name: 'calendar-cut', contours: cutContours },
    { operation: 'construction', name: 'calendar-construction', contours: constructionContours },
  ];
  return { name: 'horology-calendar-schematic', precisionProfile: 'horology', units: 'mm', bounds: computeDocumentBounds(layers, 1e-4), layers };
}

function translateCurve(c: Curve2D, dx: number): Curve2D {
  if (c.kind === 'line') return { kind: 'line', start: [c.start[0] + dx, c.start[1]], end: [c.end[0] + dx, c.end[1]] };
  if (c.kind === 'circle') return { kind: 'circle', center: [c.center[0] + dx, c.center[1]], radius: c.radius };
  const arc = c as Extract<Curve2D, { kind: 'arc' }>;
  return { ...arc, center: [arc.center[0] + dx, arc.center[1]] };
}

function combineSchematics(chronoDoc: Export2DDocument, calDoc: Export2DDocument): Export2DDocument {
  const dx = chronoDoc.bounds.max[0] - calDoc.bounds.min[0] + 4.0;
  const shiftContour = (ct: Contour2D): Contour2D => ({
    ...ct, id: `cal-${ct.id}`, ...(ct.parentContourId ? { parentContourId: `cal-${ct.parentContourId}` } : {}),
    curves: ct.curves.map((cv) => translateCurve(cv, dx)),
  });
  const layers: Layer2D[] = [
    { operation: 'cut', name: 'complications-cut', contours: [...chronoDoc.layers[0]!.contours, ...calDoc.layers[0]!.contours.map(shiftContour)] },
    { operation: 'construction', name: 'complications-construction', contours: [...chronoDoc.layers[1]!.contours, ...calDoc.layers[1]!.contours.map(shiftContour)] },
  ];
  return { name: 'horology-complications-workbench-schematic', precisionProfile: 'horology', units: 'mm', bounds: computeDocumentBounds(layers, 1e-4), layers };
}

/** Render deterministic K-08 LF-only zero-timestamp Markdown sheet for the combined Complications Workbench. */
export function renderHorologyComplicationsWorkbenchMarkdown(result: HorologyComplicationsWorkbenchResult): string {
  const lines = [`# SJ Cad Horology Complications Workbench (\`${result.mode}\`)`, '', `- **Overall Status:** ${result.allPassed ? 'PASS' : 'FAIL'}`];
  if (result.chronograph) lines.push('', '---', '', result.chronograph.calculationSheetMarkdown.trimEnd());
  if (result.calendar) lines.push('', '---', '', result.calendar.calculationSheetMarkdown.trimEnd());
  return lines.join('\n') + '\n';
}

/** Serialize deterministic K-08 LF-only zero-timestamp JSON report for the combined Complications Workbench. */
export function serializeHorologyComplicationsWorkbenchJson(result: HorologyComplicationsWorkbenchResult): string {
  return JSON.stringify({
    mode: result.mode, allPassed: result.allPassed, warnings: result.warnings,
    chronograph: result.chronograph ? JSON.parse(result.chronograph.reportJson) : null,
    calendar: result.calendar ? JSON.parse(result.calendar.reportJson) : null,
    bounds: result.schematic2D.bounds,
  }, null, 2);
}

/** Build the unified pure-TS Horology Complications Workbench (`EQ-HORO-014` + `EQ-HORO-015` + 1:1 SVG/AC1015 DXF). */
export function buildHorologyComplicationsWorkbench(input: HorologyComplicationsWorkbenchInput): HorologyComplicationsWorkbenchResult {
  const code: HorologyComplicationsErrorCode = 'INVALID_COMPLICATIONS_WORKBENCH_PARAMS';
  if (!input || (input.mode !== 'chronograph-only' && input.mode !== 'calendar-only' && input.mode !== 'full-complications-workbench')) {
    throw new HorologyComplicationsError(code, `Invalid workbench mode "${String(input?.mode)}".`);
  }
  let preset: HorologyComplicationsWorkbenchInput | undefined;
  if (input.presetId !== undefined) {
    if (!Object.prototype.hasOwnProperty.call(COMPLICATIONS_WORKBENCH_PRESETS, input.presetId)) {
      throw new HorologyComplicationsError(code, `Unknown complications presetId "${String(input.presetId)}".`);
    }
    preset = COMPLICATIONS_WORKBENCH_PRESETS[input.presetId];
  }
  const chronoInput: ChronographMechanicsInput = {
    columnWheel: { ...preset?.chronograph?.columnWheel, ...input.chronograph?.columnWheel },
    clutch: input.chronograph?.clutch ?? preset?.chronograph?.clutch ?? { clutchKind: 'horizontal-lateral' },
    heartCam: { ...preset?.chronograph?.heartCam, ...input.chronograph?.heartCam },
  };
  const calInput: CalendarJumperQuicksetInput = {
    jumper: { ...preset?.calendar?.jumper, ...input.calendar?.jumper },
    quickset: { ...preset?.calendar?.quickset, ...input.calendar?.quickset },
    torqueBudget: { ...preset?.calendar?.torqueBudget, ...input.calendar?.torqueBudget },
  };
  const chronograph = input.mode === 'calendar-only' ? null : evaluateChronographMechanics(chronoInput);
  const calendar = input.mode === 'chronograph-only' ? null : evaluateCalendarJumperQuickset(calInput);
  const schematic2D = input.mode === 'chronograph-only' ? buildChronographSchematic2D(chronoInput, chronograph!)
    : input.mode === 'calendar-only' ? buildCalendarSchematic2D(calInput, calendar!)
      : combineSchematics(buildChronographSchematic2D(chronoInput, chronograph!), buildCalendarSchematic2D(calInput, calendar!));
  const schematicSvg = exportToSvg(schematic2D, { palette: 'lightburn-default', marginMm: 2.0, strokeWidthMm: 0.04, includeConstruction: true }).content;
  const schematicDxf = exportToDxf(schematic2D, { version: 'AC1015', includeConstruction: true, outputUnits: 'mm' }).content;
  const allPassed = (chronograph?.passed ?? true) && (calendar?.passed ?? true);
  const warnings = Object.freeze([...(chronograph?.warnings ?? []), ...(calendar?.warnings ?? [])]);
  const shell: HorologyComplicationsWorkbenchResult = {
    mode: input.mode, chronograph, calendar, schematic2D, schematicSvg, schematicDxf,
    allPassed, warnings, calculationSheetMarkdown: '', reportJson: '',
  };
  return { ...shell, calculationSheetMarkdown: renderHorologyComplicationsWorkbenchMarkdown(shell), reportJson: serializeHorologyComplicationsWorkbenchJson(shell) };
}
