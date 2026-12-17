import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { auditDxf, exportToDxf, exportToSvg, signedContourArea } from '@sjcad/interchange';
import {
  buildCalendarSchematic2D,
  buildHorologyComplicationsWorkbench,
  CALENDAR_SPRING_ALLOY_CATALOG,
  COMPLICATIONS_WORKBENCH_PRESETS,
  computeTaperedBeamComplianceFactor,
  evaluateCalendarJumperQuickset,
  evaluateCalendarTorqueBudget,
  evaluateDateRingJumperSpring,
  evaluateQuicksetDangerZone,
  HorologyComplicationsError,
  renderCalendarJumperMarkdown,
  renderHorologyComplicationsWorkbenchMarkdown,
  serializeCalendarJumperJson,
  serializeHorologyComplicationsWorkbenchJson,
  type CalendarSpringAlloyId,
  type ComplicationsWorkbenchPresetId,
  type HorologyComplicationsWorkbenchMode,
} from '../../src/complications/index.js';

function expectClose(actual: number, expected: number, relTol = 1e-6): void {
  const absTol = Math.max(1e-9, Math.abs(expected) * relTol);
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(absTol);
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

describe('EQ-HORO-015 — Calendar Jumper-Spring, Quickset Danger Zone, EoPR Torque & Combined Workbench', () => {
  it('exposes frozen zero-IP reference spring alloy catalog and all 5 workbench presets', () => {
    expect(Object.isFrozen(CALENDAR_SPRING_ALLOY_CATALOG)).toBe(true);
    const alloyIds: CalendarSpringAlloyId[] = [
      'spring-steel-c1095', 'beryllium-copper-c17200', 'phosphor-bronze-c51000', 'nickel-silver-cw409j',
    ];
    expect(Object.keys(CALENDAR_SPRING_ALLOY_CATALOG)).toEqual(alloyIds);
    for (const id of alloyIds) {
      const spec = CALENDAR_SPRING_ALLOY_CATALOG[id];
      expect(Object.isFrozen(spec)).toBe(true);
      expect(spec.id).toBe(id);
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.enduranceLimitMpa).toBeLessThan(spec.yieldStrengthMpa);
    }
    expect(CALENDAR_SPRING_ALLOY_CATALOG['spring-steel-c1095']).toMatchObject({
      elasticModulusMpa: 205000, yieldStrengthMpa: 1650, enduranceLimitMpa: 750,
    });
    expect(CALENDAR_SPRING_ALLOY_CATALOG['beryllium-copper-c17200']).toMatchObject({
      elasticModulusMpa: 128000, yieldStrengthMpa: 1100, enduranceLimitMpa: 310,
    });
    expect(CALENDAR_SPRING_ALLOY_CATALOG['phosphor-bronze-c51000']).toMatchObject({
      elasticModulusMpa: 110000, yieldStrengthMpa: 550, enduranceLimitMpa: 180,
    });
    expect(CALENDAR_SPRING_ALLOY_CATALOG['nickel-silver-cw409j']).toMatchObject({
      elasticModulusMpa: 132000, yieldStrengthMpa: 480, enduranceLimitMpa: 165,
    });

    expect(Object.isFrozen(COMPLICATIONS_WORKBENCH_PRESETS)).toBe(true);
    const expectedPass: Record<ComplicationsWorkbenchPresetId, boolean> = {
      'hg3-column-wheel-horiz': true,
      'modern-vertical-clutch': true,
      'snail-instantaneous-date': true,
      'quickset-danger-trap-demo': false,
      'heart-cam-lock-trap-demo': false,
    };
    for (const [presetId, shouldPass] of Object.entries(expectedPass)) {
      const wb = buildHorologyComplicationsWorkbench({
        mode: 'full-complications-workbench',
        presetId: presetId as ComplicationsWorkbenchPresetId,
      });
      expect(wb.allPassed).toBe(shouldPass);
    }
  });

  it('matches BaseH2 (31T internal date ring, C1095 jumper, 06:00 safe) & BaseH2-snail to <= 1e-6 IEEE-754', () => {
    const res = evaluateCalendarJumperQuickset();
    expect(res.sourceTag).toBe('reference-default');
    expect(res.passed).toBe(true);
    expect(res.warnings).toEqual([]);

    const j = res.jumper;
    expect(j.dateRingTeeth).toBe(31);
    expectClose(j.toothPitchAngleDeg, 360 / 31);
    expectClose(j.toothPitchArcMm, 2.330859066);
    expectClose(j.valleyFlatWidthMm, 1.030859066);
    expectClose(j.rootInertiaMm4, (0.35 * 0.16 ** 3) / 12);
    expectClose(j.taperComplianceFactor, 1.0);
    expectClose(j.stiffnessNPerMm, 0.1007846365);
    expectClose(j.peakDeflectionMm, 0.77);
    expectClose(j.preloadForceN, 0.01209415638);
    expectClose(j.peakTipForceN, 0.07760417010);
    expectClose(j.frictionAngleDeg, 6.8427734126);
    expectClose(j.peakIndexingTorqueNmm, 1.135842853);
    expectClose(j.valleyRetentionTorqueNmm, 0.1770144706);
    expectClose(j.maxBendingStressMpa, 467.7037037);
    expectClose(j.minBendingStressMpa, 72.88888889);
    expectClose(j.meanStressMpa, 270.2962963);
    expectClose(j.alternatingStressMpa, 197.4074074);
    expectClose(j.yieldSafetyFactor, 3.527874564);
    expectClose(j.fatigueSafetyFactor, 2.341778806);
    expect(j.status).toBe('ok');
    expect(j.passed).toBe(true);

    const q = res.quickset;
    expect(q.ringToothSide).toBe('internal');
    expect(q.calendarDriveKind).toBe('semi-instantaneous-finger');
    expectClose(q.toothTipRadiusMm, 11.175);
    expectClose(q.toothRootRadiusMm, 11.825);
    expectClose(q.radialPenetrationMm, 0.525);
    expectClose(q.rootClearanceMm, 0.125);
    expectClose(q.halfEngagementArcDeg, 36.62019749);
    expectClose(q.fingerTipArcDeg, 6.6110514823);
    expectClose(q.totalFingerEngagementArcDeg, 79.8514464531);
    expectClose(q.dangerZoneStartHour, 20.83828512);
    expectClose(q.dangerZoneEndHour, 3.161714882);
    expectClose(q.dangerZoneTotalHours, 6.323429764);
    expect(q.quicksetTestHour).toBe(6.0);
    expect(q.inDangerZone).toBe(false);
    expect(q.status).toBe('safe-window-ok');
    expect(q.passed).toBe(true);

    const t = res.torqueBudget;
    expect(t.calendarDriveKind).toBe('semi-instantaneous-finger');
    expectClose(t.centerTorqueEoprNmm, 0.552);
    expectClose(t.wheel24AvailableTorqueNmm, 10.33344);
    expectClose(t.wheel24BudgetTorqueNmm, 3.616704);
    expectClose(t.jumpEnergyRequiredMj, 0.07085498916);
    expectClose(t.wheel24RequiredTorqueNmm, 0.4930728519);
    expectClose(t.torqueBudgetSafetyFactor, 7.335029673);
    expectClose(t.centerTorqueLoadFraction, 0.04771623505);
    expect(t.status).toBe('ok');
    expect(t.passed).toBe(true);

    const snail = evaluateCalendarJumperQuickset({
      quickset: { calendarDriveKind: 'instantaneous-snail-cam', snailCamWindArcDeg: 90.0, quicksetTestHour: 12.0 },
    });
    expect(snail.passed).toBe(true);
    expectClose(snail.quickset.dangerZoneStartHour, 17.5);
    expectClose(snail.quickset.dangerZoneEndHour, 1.5);
    expectClose(snail.quickset.dangerZoneTotalHours, 8.0);
    expect(snail.quickset.inDangerZone).toBe(false);
    expect(snail.quickset.status).toBe('safe-window-ok');
    expectClose(snail.torqueBudget.jumpEnergyRequiredMj, 0.07085498916);
    expectClose(snail.torqueBudget.wheel24RequiredTorqueNmm, 0.1202871655);
    expectClose(snail.torqueBudget.torqueBudgetSafetyFactor, 30.06724769);
    expectClose(snail.torqueBudget.centerTorqueLoadFraction, 0.01164057328);
    expect(snail.torqueBudget.status).toBe('ok');
  });

  it('matches Trap H16a/b, Trap H17a/b/c (H17b passed: true), and Trap H18a/b to <= 1e-6', () => {
    const h16a = evaluateDateRingJumperSpring({
      springAlloyId: 'nickel-silver-cw409j', beamLengthMm: 5.5, beamRootWidthMm: 0.24,
    });
    expectClose(h16a.stiffnessNPerMm, 0.9596826446);
    expectClose(h16a.peakTipForceN, 0.7389556364);
    expectClose(h16a.maxBendingStressMpa, 1209.6);
    expectClose(h16a.yieldSafetyFactor, 0.3968253968);
    expectClose(h16a.fatigueSafetyFactor, 0.2197522792);
    expect(h16a.status).toBe('jumper-yield-fail');
    expect(h16a.passed).toBe(false);

    const h16b = evaluateDateRingJumperSpring({
      springAlloyId: 'beryllium-copper-c17200', beamLengthMm: 6.2, beamRootWidthMm: 0.22, beamTaperRatio: 0.5,
    });
    expectClose(h16b.taperComplianceFactor, 1.635532333);
    expectClose(h16b.stiffnessNPerMm, 0.3059509897);
    expectClose(h16b.peakTipForceN, 0.2355822620);
    expectClose(h16b.maxBendingStressMpa, 517.3353098);
    expectClose(h16b.yieldSafetyFactor, 2.126280536);
    expectClose(h16b.fatigueSafetyFactor, 1.024408445);
    expect(h16b.status).toBe('jumper-fatigue-fail');
    expect(h16b.passed).toBe(false);

    const h17a = evaluateQuicksetDangerZone({ quicksetTestHour: 22.5, hasQuicksetSafetyClutch: false });
    expect(h17a.inDangerZone).toBe(true);
    expect(h17a.status).toBe('danger-zone-jam-fail');
    expect(h17a.passed).toBe(false);

    const h17b = evaluateQuicksetDangerZone({ quicksetTestHour: 22.5, hasQuicksetSafetyClutch: true });
    expect(h17b.inDangerZone).toBe(true);
    expect(h17b.status).toBe('danger-zone-clutch-slip-warn');
    expect(h17b.passed).toBe(true);

    const h17c = evaluateQuicksetDangerZone({ drivingFingerRadiusMm: 4.02, quicksetTestHour: 6.0 });
    expectClose(h17c.radialPenetrationMm, 0.645);
    expectClose(h17c.rootClearanceMm, 0.005);
    expectClose(h17c.dangerZoneStartHour, 20.60442190);
    expectClose(h17c.dangerZoneEndHour, 3.395578098);
    expect(h17c.status).toBe('finger-root-bottoming-fail');
    expect(h17c.passed).toBe(false);

    const h18a = evaluateCalendarJumperQuickset({
      jumper: { beamLengthMm: 6.5, beamRootWidthMm: 0.22 },
      torqueBudget: { barrelTorqueEoprNmm: 1.2, dateRingSlidingDragNmm: 0.6 },
    });
    expectClose(h18a.jumper.peakIndexingTorqueNmm, 7.838154192);
    expectClose(h18a.torqueBudget.wheel24BudgetTorqueNmm, 1.0850112);
    expectClose(h18a.torqueBudget.wheel24RequiredTorqueNmm, 3.366629294);
    expectClose(h18a.torqueBudget.torqueBudgetSafetyFactor, 0.3222841321);
    expectClose(h18a.torqueBudget.centerTorqueLoadFraction, 1.085998239);
    expect(h18a.torqueBudget.status).toBe('midnight-torque-stall-fail');
    expect(h18a.passed).toBe(false);

    const h18b = evaluateCalendarJumperQuickset({
      jumper: { beamLengthMm: 6.5, beamRootWidthMm: 0.22 },
      quickset: { calendarDriveKind: 'instantaneous-snail-cam', snailCamWindArcDeg: 30.0, quicksetTestHour: 12.0 },
      torqueBudget: { barrelTorqueEoprNmm: 1.0, dateRingSlidingDragNmm: 0.8 },
    });
    expectClose(h18b.quickset.dangerZoneStartHour, 21.5);
    expectClose(h18b.quickset.dangerZoneEndHour, 1.5);
    expectClose(h18b.quickset.dangerZoneTotalHours, 4.0);
    expectClose(h18b.torqueBudget.jumpEnergyRequiredMj, 0.5056618903);
    expectClose(h18b.torqueBudget.wheel24BudgetTorqueNmm, 0.904176);
    expectClose(h18b.torqueBudget.wheel24RequiredTorqueNmm, 2.575314860);
    expectClose(h18b.torqueBudget.torqueBudgetSafetyFactor, 0.3510933805);
    expect(h18b.torqueBudget.status).toBe('midnight-torque-stall-fail');
    expect(h18b.passed).toBe(false);
  });

  it('enforces Hamilton Reconciliation #2 (C_taper Taylor <= 1e-12, reverse-flank throw, Edge-ExternalStar, acos clamp) & owner-measured flips', () => {
    const cNearOne = computeTaperedBeamComplianceFactor(0.999998);
    expect(Math.abs(cNearOne - 1.0000015000024)).toBeLessThanOrEqual(1e-12);
    expect(computeTaperedBeamComplianceFactor(1.0)).toBe(1.0);
    expectClose(computeTaperedBeamComplianceFactor(0.999), 1.0007506005, 1e-9);
    expectClose(computeTaperedBeamComplianceFactor(0.9989), 1.00082572666, 1e-9);
    expectClose(computeTaperedBeamComplianceFactor(0.4), 1.8929268316, 1e-6);

    const extStar = evaluateQuicksetDangerZone({
      ringToothSide: 'external', dateRingPitchRadiusMm: 5.0, toothHeightMm: 0.6,
      wheel24CenterDistanceMm: 8.5, drivingFingerRadiusMm: 3.65, drivingFingerTipWidthMm: 0.45,
      quicksetTestHour: 6.0,
    });
    expectClose(extStar.radialPenetrationMm, 0.45);
    expectClose(extStar.rootClearanceMm, 0.15);
    expectClose(extStar.halfEngagementArcDeg, 22.12110152);
    expectClose(extStar.dangerZoneStartHour, 21.78979779);
    expectClose(extStar.dangerZoneEndHour, 2.210202209);
    expect(extStar.inDangerZone).toBe(false);
    expect(extStar.status).toBe('safe-window-ok');
    expect(extStar.passed).toBe(true);

    const noEngage = evaluateQuicksetDangerZone({ drivingFingerRadiusMm: 3.0 });
    expect(noEngage.radialPenetrationMm).toBeLessThanOrEqual(0);
    expect(noEngage.halfEngagementArcDeg).toBe(0);
    expect(noEngage.totalFingerEngagementArcDeg).toBe(0);
    expect(noEngage.status).toBe('finger-no-engagement-fail');
    expect(noEngage.passed).toBe(false);

    const fullDayDz = evaluateQuicksetDangerZone({
      calendarDriveKind: 'instantaneous-snail-cam', snailCamWindArcDeg: 300,
      snailPostDropClearanceDeg: 60, quicksetGuardMarginDeg: 30, quicksetTestHour: 12.0,
    });
    expect(fullDayDz.dangerZoneTotalHours).toBe(24);
    expect(fullDayDz.inDangerZone).toBe(true);
    expect(fullDayDz.status).toBe('danger-zone-jam-fail');

    expect(evaluateDateRingJumperSpring({ elasticModulusMpa: 200000 }).sourceTag).toBe('owner-measured');
    expect(evaluateDateRingJumperSpring({ yieldStrengthMpa: 1500 }).sourceTag).toBe('owner-measured');
    expect(evaluateDateRingJumperSpring({ enduranceLimitMpa: 700 }).sourceTag).toBe('owner-measured');
    expect(evaluateCalendarJumperQuickset({ jumper: { elasticModulusMpa: 200000 } }).sourceTag).toBe('owner-measured');
  });

  it('exercises warning branches and every domain validation throw across all 4 functions', () => {
    const jWarn = evaluateDateRingJumperSpring({ beamLengthMm: 7.1, beamRootWidthMm: 0.16 });
    expect(jWarn.status).toBe('marginal-spring-warn');
    expect(jWarn.passed).toBe(true);
    expect(jWarn.warnings.length).toBe(1);

    const baseJumper = evaluateDateRingJumperSpring();
    const tWarn = evaluateCalendarTorqueBudget({ barrelTorqueEoprNmm: 0.7 }, baseJumper);
    expect(tWarn.status).toBe('low-torque-margin-warn');
    expect(tWarn.passed).toBe(true);
    expect(tWarn.warnings.length).toBe(1);

    const expectErr = (code: string, fn: () => unknown): void => {
      try {
        fn();
        expect.unreachable(`expected ${code}`);
      } catch (err) {
        expect(err).toBeInstanceOf(HorologyComplicationsError);
        expect((err as HorologyComplicationsError).code).toBe(code);
        expect((err as HorologyComplicationsError).message.length).toBeGreaterThan(0);
      }
    };

    expectErr('INVALID_DATE_RING_PARAMS', () => computeTaperedBeamComplianceFactor(0.39));
    expectErr('INVALID_DATE_RING_PARAMS', () => computeTaperedBeamComplianceFactor(1.01));
    expectErr('INVALID_DATE_RING_PARAMS', () => computeTaperedBeamComplianceFactor(Number.NaN));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ dateRingTeeth: 6 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ dateRingTeeth: 63 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ dateRingTeeth: 31.5 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ dateRingPitchRadiusMm: 0 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ toothHeightMm: 0 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ toothHeightMm: 11.5 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ forwardFlankAngleDeg: 15 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ forwardFlankAngleDeg: 75 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ reverseFlankAngleDeg: 15 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ reverseFlankAngleDeg: 75 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ springAlloyId: 'bad' as CalendarSpringAlloyId }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ elasticModulusMpa: 0 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ yieldStrengthMpa: 0 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ enduranceLimitMpa: 0 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ yieldStrengthMpa: 500, enduranceLimitMpa: 501 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ beamLengthMm: 0 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ beamAxialThicknessMm: 0 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ beamRootWidthMm: 0 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ preloadDeflectionMm: -0.01 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ jumperFrictionCoeff: -0.01 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ dateRingTeeth: 62, toothHeightMm: 0.9, forwardFlankAngleDeg: 30, reverseFlankAngleDeg: 30 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ forwardFlankAngleDeg: 74, jumperFrictionCoeff: 0.3 }));
    expectErr('INVALID_DATE_RING_PARAMS', () => evaluateDateRingJumperSpring({ reverseFlankAngleDeg: 74, jumperFrictionCoeff: 0.3 }));

    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ ringToothSide: 'bad' as 'internal' }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ calendarDriveKind: 'bad' as 'semi-instantaneous-finger' }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ dateRingPitchRadiusMm: 0 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ toothHeightMm: 0 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ wheel24CenterDistanceMm: 0 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ drivingFingerRadiusMm: 0 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ drivingFingerTipWidthMm: 0 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ quicksetGuardMarginDeg: -1 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ quicksetGuardMarginDeg: 31 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ snailCamWindArcDeg: 14 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ snailCamWindArcDeg: 301 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ snailPostDropClearanceDeg: -1 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ snailPostDropClearanceDeg: 61 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ quicksetTestHour: -0.1 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ quicksetTestHour: 24 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ ringToothSide: 'internal', wheel24CenterDistanceMm: 11.175 }));
    expectErr('INVALID_QUICKSET_PARAMS', () => evaluateQuicksetDangerZone({ ringToothSide: 'external', wheel24CenterDistanceMm: 11.825 }));

    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ calendarDriveKind: 'bad' as 'semi-instantaneous-finger' }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ barrelTorqueEoprNmm: 0 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ barrelToCenterRatio: 0 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ barrelToCenterEfficiency: 0 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ calendarTrainEfficiency: 1.1 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ calendarTorqueBudgetFraction: 0 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ dateRingSlidingDragNmm: -0.1 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ dateRingPitchRadiusMm: 0 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ drivingFingerRadiusMm: 0 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ fingerMeshEfficiency: 0 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ snailCamWindArcDeg: 10 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ snailCamEfficiency: 0 }, baseJumper));
    expectErr('INVALID_CALENDAR_TORQUE_PARAMS', () => evaluateCalendarTorqueBudget({ snapOverSafetyFactor: 0.99 }, baseJumper));

    expectErr('INVALID_COMPLICATIONS_WORKBENCH_PARAMS', () => buildHorologyComplicationsWorkbench({ mode: 'bad' as HorologyComplicationsWorkbenchMode }));
    expectErr('INVALID_COMPLICATIONS_WORKBENCH_PARAMS', () => buildHorologyComplicationsWorkbench({ mode: 'calendar-only', presetId: 'bad' as ComplicationsWorkbenchPresetId }));
  });

  it('builds exact 26.0500 x 26.0500 mm calendar schematic (jumper inside R_outer), 0-error AC1015 DXF/SVG, and K-08 3x determinism across all 3 modes', () => {
    const calDoc = buildCalendarSchematic2D();
    expect(calDoc.precisionProfile).toBe('horology');
    expect(calDoc.units).toBe('mm');
    const width = calDoc.bounds.max[0] - calDoc.bounds.min[0];
    const height = calDoc.bounds.max[1] - calDoc.bounds.min[1];
    expect(Math.abs(width - 26.05)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(height - 26.05)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(calDoc.bounds.min[0] - -13.025)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(calDoc.bounds.max[0] - 13.025)).toBeLessThanOrEqual(1e-4);

    const teethHole = calDoc.layers[0]!.contours.find((c) => c.id === 'date-ring-teeth')!;
    const blade = calDoc.layers[0]!.contours.find((c) => c.id === 'jumper-spring-blade')!;
    expect(signedContourArea(teethHole)).toBeLessThan(0);
    expect(signedContourArea(blade)).toBeGreaterThan(0);
    for (const cv of blade.curves) {
      if (cv.kind === 'line') {
        expect(Math.hypot(cv.start[0], cv.start[1])).toBeLessThan(13.025);
        expect(Math.hypot(cv.end[0], cv.end[1])).toBeLessThan(13.025);
      }
    }
    expect(calDoc.layers[1]!.contours.map((c) => c.id)).toContain('quickset-danger-zone-arc');

    const extDoc = buildCalendarSchematic2D({
      jumper: { dateRingTeeth: 12, dateRingPitchRadiusMm: 5.0, toothHeightMm: 0.6, beamLengthMm: 6.0 },
      quickset: {
        ringToothSide: 'external', dateRingPitchRadiusMm: 5.0, toothHeightMm: 0.6,
        wheel24CenterDistanceMm: 8.5, drivingFingerRadiusMm: 3.65,
      },
    });
    const extTeeth = extDoc.layers[0]!.contours.find((c) => c.id === 'date-ring-teeth')!;
    expect(signedContourArea(extTeeth)).toBeGreaterThan(0);

    const calSvg = exportToSvg(calDoc, { palette: 'lightburn-default', marginMm: 2.0, strokeWidthMm: 0.04, includeConstruction: true }).content;
    const calDxf = exportToDxf(calDoc, { version: 'AC1015', includeConstruction: true, outputUnits: 'mm' }).content;
    expect(calSvg).not.toContain('\r');
    expect(calDxf).not.toContain('\r');
    const calAudit = auditDxf(calDxf);
    expect(calAudit.ok).toBe(true);
    expect(calAudit.errors).toEqual([]);
    expect(calAudit.insunits).toBe(4);
    expect(calAudit.measurement).toBe(1);

    const modes: HorologyComplicationsWorkbenchMode[] = [
      'chronograph-only', 'calendar-only', 'full-complications-workbench',
    ];
    for (const mode of modes) {
      const runs = [0, 1, 2].map(() => buildHorologyComplicationsWorkbench({ mode }));
      expect(runs[0]!.allPassed).toBe(true);
      expect(runs[0]!.chronograph !== null).toBe(mode !== 'calendar-only');
      expect(runs[0]!.calendar !== null).toBe(mode !== 'chronograph-only');
      const dxfAudit = auditDxf(runs[0]!.schematicDxf);
      expect(dxfAudit.ok).toBe(true);
      expect(dxfAudit.errors).toEqual([]);
      for (const field of ['calculationSheetMarkdown', 'reportJson', 'schematicSvg', 'schematicDxf'] as const) {
        expect(runs[0]![field]).not.toContain('\r');
        expect(sha256(runs[0]![field])).toBe(sha256(runs[1]![field]));
        expect(sha256(runs[0]![field])).toBe(sha256(runs[2]![field]));
      }
      expect(runs[0]!.calculationSheetMarkdown).toBe(renderHorologyComplicationsWorkbenchMarkdown(runs[0]!));
      expect(runs[0]!.reportJson).toBe(serializeHorologyComplicationsWorkbenchJson(runs[0]!));
    }

    const calRes = evaluateCalendarJumperQuickset();
    expect(calRes.calculationSheetMarkdown).toBe(renderCalendarJumperMarkdown(calRes));
    expect(calRes.reportJson).toBe(serializeCalendarJumperJson(calRes));
  });

  it('enforces exact warning payloads, boundary thresholds, validation edge values, schematic geometry & all 5 workbench presets', () => {
    const base = evaluateCalendarJumperQuickset();
    expect(base.warnings).toEqual([]);
    expect(base.jumper.warnings).toEqual([]);
    expect(base.quickset.warnings).toEqual([]);
    expect(base.torqueBudget.warnings).toEqual([]);
    expect(base.calculationSheetMarkdown).toContain('PASS');
    expect(base.calculationSheetMarkdown).toContain('sourceTag=reference-default');

    // Warning payloads on every fail & warn branch
    expect(evaluateDateRingJumperSpring({ springAlloyId: 'nickel-silver-cw409j', beamLengthMm: 5.5, beamRootWidthMm: 0.24 }).warnings[0]).toContain('yield');
    expect(evaluateDateRingJumperSpring({ springAlloyId: 'beryllium-copper-c17200', beamLengthMm: 6.2, beamRootWidthMm: 0.22, beamTaperRatio: 0.5 }).warnings[0]).toContain('fatigue');
    expect(evaluateDateRingJumperSpring({ beamLengthMm: 7.1, beamRootWidthMm: 0.16 }).warnings[0]).toContain('Marginal');
    expect(evaluateQuicksetDangerZone({ drivingFingerRadiusMm: 3.0 }).warnings[0]).toContain('engage');
    expect(evaluateQuicksetDangerZone({ drivingFingerRadiusMm: 4.02, quicksetTestHour: 6.0 }).warnings[0]).toContain('bottoms');
    expect(evaluateQuicksetDangerZone({ quicksetTestHour: 22.5, hasQuicksetSafetyClutch: false }).warnings[0]).toContain('jam');
    expect(evaluateQuicksetDangerZone({ quicksetTestHour: 22.5, hasQuicksetSafetyClutch: true }).warnings[0]).toContain('safety clutch');
    const jBase = evaluateDateRingJumperSpring();
    expect(evaluateCalendarTorqueBudget({ barrelTorqueEoprNmm: 0.2 }, jBase).warnings[0]).toContain('stall');
    expect(evaluateCalendarTorqueBudget({ barrelTorqueEoprNmm: 0.7 }, jBase).warnings[0]).toContain('Low');

    // Non-finite throws across all 3 evaluators (assertFinite branch coverage)
    expect(() => evaluateDateRingJumperSpring({ beamLengthMm: Number.NaN })).toThrow(HorologyComplicationsError);
    expect(() => evaluateQuicksetDangerZone({ drivingFingerRadiusMm: Number.POSITIVE_INFINITY })).toThrow(HorologyComplicationsError);
    expect(() => evaluateCalendarTorqueBudget({ barrelTorqueEoprNmm: Number.NaN }, jBase)).toThrow(HorologyComplicationsError);

    // Valid edge values & exact boundary equalities
    expect(evaluateDateRingJumperSpring({ dateRingTeeth: 7, preloadDeflectionMm: 0, jumperFrictionCoeff: 0, yieldStrengthMpa: 500, enduranceLimitMpa: 500, beamTaperRatio: 0.4 }).dateRingTeeth).toBe(7);
    expect(evaluateDateRingJumperSpring({ dateRingTeeth: 62, toothHeightMm: 0.2, beamTaperRatio: 1.0 }).dateRingTeeth).toBe(62);
    const a5 = 5e-4;
    expect(Math.abs(computeTaperedBeamComplianceFactor(1 - a5) - (1 + 0.75 * a5 + 0.6 * a5 * a5 + 0.5 * a5 ** 3 + (3 / 7) * a5 ** 4))).toBeLessThanOrEqual(1e-14);
    expect(evaluateQuicksetDangerZone({ quicksetGuardMarginDeg: 0, snailCamWindArcDeg: 15, snailPostDropClearanceDeg: 0, quicksetTestHour: 0 }).inDangerZone).toBe(true);
    expect(evaluateQuicksetDangerZone({ quicksetGuardMarginDeg: 30, snailCamWindArcDeg: 300, snailPostDropClearanceDeg: 60, quicksetTestHour: 12 }).quicksetTestHour).toBe(12);
    expect(evaluateQuicksetDangerZone({ dateRingPitchRadiusMm: 11.5, toothHeightMm: 0.6, wheel24CenterDistanceMm: 7.75, drivingFingerRadiusMm: 4.0, quicksetTestHour: 6.0 }).status).toBe('safe-window-ok');
    expect(evaluateCalendarTorqueBudget({ barrelToCenterEfficiency: 1.0, calendarTrainEfficiency: 1.0, calendarTorqueBudgetFraction: 1.0, dateRingSlidingDragNmm: 0, fingerMeshEfficiency: 1.0, snailCamWindArcDeg: 15, snailCamEfficiency: 1.0, snapOverSafetyFactor: 1.0 }, jBase).status).toBe('ok');
    const tbBase = evaluateCalendarTorqueBudget({}, jBase);
    const ratioForOne = tbBase.wheel24RequiredTorqueNmm / tbBase.wheel24BudgetTorqueNmm;
    expect(evaluateCalendarTorqueBudget({ barrelTorqueEoprNmm: 4.0 * ratioForOne * 1.000001 }, jBase).status).toBe('low-torque-margin-warn');
    expect(evaluateCalendarTorqueBudget({ barrelTorqueEoprNmm: 4.0 * ratioForOne * 1.500001 }, jBase).status).toBe('ok');

    // Calendar schematic names, contour IDs, closed flags & snail-cam danger arc
    const calDoc = buildCalendarSchematic2D();
    expect(calDoc.name).toBe('horology-calendar-schematic');
    expect(calDoc.layers[0]!.name).toBe('calendar-cut');
    expect(calDoc.layers[1]!.name).toBe('calendar-construction');
    expect(calDoc.layers[0]!.contours.map((c) => c.id)).toEqual(['date-ring-outer', 'date-ring-teeth', 'jumper-spring-blade']);
    expect(calDoc.layers[1]!.contours.map((c) => c.id)).toEqual(['date-ring-pitch', 'wheel-24h-finger-sweep', 'quickset-danger-zone-arc']);
    expect(calDoc.layers[1]!.contours.map((c) => c.closed)).toEqual([true, true, false]);
    const snailDoc = buildCalendarSchematic2D({ quickset: { calendarDriveKind: 'instantaneous-snail-cam', snailCamWindArcDeg: 90, snailPostDropClearanceDeg: 15, quicksetGuardMarginDeg: 7.5 } });
    const snailArc = snailDoc.layers[1]!.contours[2]!.curves[0]!;
    expect(snailArc.kind).toBe('arc');
    if (snailArc.kind === 'arc') {
      expectClose(snailArc.sweepAngle, ((90 + 7.5 + 15 + 7.5) * Math.PI) / 180, 1e-6);
    }

    // All 5 workbench presets & all 3 workbench modes + combined schematic dx translation
    const p1 = buildHorologyComplicationsWorkbench({ mode: 'full-complications-workbench', presetId: 'hg3-column-wheel-horiz' });
    expect(p1.allPassed).toBe(true);
    expect(p1.warnings).toEqual([]);
    expect(p1.schematic2D.name).toBe('horology-complications-workbench-schematic');
    expect(p1.schematic2D.layers[0]!.name).toBe('complications-cut');
    expect(p1.schematic2D.layers[1]!.name).toBe('complications-construction');
    const calOuter = p1.schematic2D.layers[0]!.contours.find((c) => c.id === 'cal-date-ring-outer')!;
    const calTeeth = p1.schematic2D.layers[0]!.contours.find((c) => c.id === 'cal-date-ring-teeth')!;
    expect(calTeeth.parentContourId).toBe('cal-date-ring-outer');
    expect(calOuter.curves[0]!.kind === 'circle' ? calOuter.curves[0]!.center[0] : 0).toBeCloseTo(29.025, 4);
    expectClose(p1.schematic2D.bounds.max[0], 42.05, 1e-4);
    expect(p1.schematicSvg).toContain('construction');
    expect(p1.schematicDxf).toContain('AcDbArc');
    expect(p1.calculationSheetMarkdown).toContain('EQ-HORO-014');
    expect(p1.calculationSheetMarkdown).toContain('EQ-HORO-015');
    expect(p1.calculationSheetMarkdown).toContain('PASS');
    const parsedFull = JSON.parse(p1.reportJson);
    expect(parsedFull.chronograph).not.toBeNull();
    expect(parsedFull.calendar).not.toBeNull();
    expect(parsedFull.bounds.max[0]).toBeCloseTo(42.05, 4);

    const p2 = buildHorologyComplicationsWorkbench({ mode: 'full-complications-workbench', presetId: 'modern-vertical-clutch' });
    expect(p2.allPassed).toBe(true);
    expect(p2.chronograph!.clutch.clutchKind).toBe('vertical-friction');

    const p3 = buildHorologyComplicationsWorkbench({ mode: 'full-complications-workbench', presetId: 'snail-instantaneous-date' });
    expect(p3.allPassed).toBe(true);
    expect(p3.calendar!.quickset.calendarDriveKind).toBe('instantaneous-snail-cam');
    expect(p3.calendar!.torqueBudget.torqueBudgetSafetyFactor).toBeGreaterThan(30);

    const p4 = buildHorologyComplicationsWorkbench({ mode: 'full-complications-workbench', presetId: 'quickset-danger-trap-demo' });
    expect(p4.allPassed).toBe(false);
    expect(p4.calendar!.quickset.status).toBe('danger-zone-jam-fail');
    expect(p4.warnings).toHaveLength(1);
    expect(p4.calculationSheetMarkdown).toContain('FAIL');

    const p5 = buildHorologyComplicationsWorkbench({ mode: 'full-complications-workbench', presetId: 'heart-cam-lock-trap-demo' });
    expect(p5.allPassed).toBe(false);
    expect(p5.chronograph!.heartCam.status).toBe('heart-cam-self-lock-fail');
    expect(p5.warnings).toHaveLength(1);
    expect(p5.calculationSheetMarkdown).toContain('FAIL');

    const cOnly = buildHorologyComplicationsWorkbench({ mode: 'chronograph-only' });
    expect(cOnly.schematic2D.name).toBe('horology-chronograph-schematic');
    expect(cOnly.calculationSheetMarkdown).toContain('EQ-HORO-014');
    expect(cOnly.calculationSheetMarkdown).not.toContain('EQ-HORO-015');
    expect(JSON.parse(cOnly.reportJson).calendar).toBeNull();

    const kOnly = buildHorologyComplicationsWorkbench({ mode: 'calendar-only' });
    expect(kOnly.schematic2D.name).toBe('horology-calendar-schematic');
    expect(kOnly.calculationSheetMarkdown).toContain('EQ-HORO-015');
    expect(kOnly.calculationSheetMarkdown).not.toContain('EQ-HORO-014');
    expect(JSON.parse(kOnly.reportJson).chronograph).toBeNull();
    expect(cOnly.warnings).toEqual([]);
    expect(kOnly.warnings).toEqual([]);

    // Alloy catalog labels & all 5 preset object structures
    expect(CALENDAR_SPRING_ALLOY_CATALOG['spring-steel-c1095'].label).toContain('C1095');
    expect(CALENDAR_SPRING_ALLOY_CATALOG['beryllium-copper-c17200'].label).toContain('C17200');
    expect(CALENDAR_SPRING_ALLOY_CATALOG['phosphor-bronze-c51000'].label).toContain('C51000');
    expect(CALENDAR_SPRING_ALLOY_CATALOG['nickel-silver-cw409j'].label).toContain('CW409J');
    expect(COMPLICATIONS_WORKBENCH_PRESETS['hg3-column-wheel-horiz'].chronograph?.clutch?.clutchKind).toBe('horizontal-lateral');
    expect(COMPLICATIONS_WORKBENCH_PRESETS['hg3-column-wheel-horiz'].calendar?.quickset?.quicksetTestHour).toBe(6.0);
    expect(COMPLICATIONS_WORKBENCH_PRESETS['modern-vertical-clutch'].chronograph?.clutch?.clutchKind).toBe('vertical-friction');
    expect(COMPLICATIONS_WORKBENCH_PRESETS['modern-vertical-clutch'].calendar?.quickset?.calendarDriveKind).toBe('semi-instantaneous-finger');
    expect(COMPLICATIONS_WORKBENCH_PRESETS['snail-instantaneous-date'].calendar?.torqueBudget?.snailCamWindArcDeg).toBe(90.0);
    expect(COMPLICATIONS_WORKBENCH_PRESETS['quickset-danger-trap-demo'].calendar?.quickset?.hasQuicksetSafetyClutch).toBe(false);
    expect(COMPLICATIONS_WORKBENCH_PRESETS['heart-cam-lock-trap-demo'].chronograph?.heartCam?.frictionPairId).toBe('steel-steel-dry');

    // Asymmetric flank geometry, exact 88-deg self-lock, and yield/fatigue boundary equalities
    const asym = evaluateDateRingJumperSpring({ forwardFlankAngleDeg: 35, reverseFlankAngleDeg: 55 });
    const expectedSpan = 0.65 / Math.tan((35 * Math.PI) / 180) + 0.65 / Math.tan((55 * Math.PI) / 180);
    expectClose(asym.valleyFlatWidthMm, asym.toothPitchArcMm - expectedSpan, 1e-6);
    expect(() => evaluateDateRingJumperSpring({ forwardFlankAngleDeg: 43, jumperFrictionCoeff: 1.0 })).toThrow(HorologyComplicationsError);
    expect(() => evaluateDateRingJumperSpring({ reverseFlankAngleDeg: 43, jumperFrictionCoeff: 1.0 })).toThrow(HorologyComplicationsError);
    expect(evaluateDateRingJumperSpring({ yieldStrengthMpa: 600, enduranceLimitMpa: 600 }).status).toBe('marginal-spring-warn');
    expect(evaluateDateRingJumperSpring({ yieldStrengthMpa: jBase.maxBendingStressMpa * 1.25, enduranceLimitMpa: jBase.maxBendingStressMpa * 1.25 }).status).toBe('marginal-spring-warn');
    expect(evaluateDateRingJumperSpring({ yieldStrengthMpa: jBase.maxBendingStressMpa * 1.5, enduranceLimitMpa: jBase.maxBendingStressMpa * 1.5 }).status).toBe('ok');
  });
});
