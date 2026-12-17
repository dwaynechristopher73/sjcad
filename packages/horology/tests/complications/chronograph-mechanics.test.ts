import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { auditDxf, exportToDxf, exportToSvg, signedContourArea } from '@sjcad/interchange';
import {
  buildChronographSchematic2D,
  CHRONOGRAPH_FRICTION_CATALOG,
  evaluateChronographClutch,
  evaluateChronographMechanics,
  evaluateColumnWheelIndexing,
  evaluateHeartCamZeroReset,
  HorologyComplicationsError,
  renderChronographMarkdown,
  serializeChronographJson,
  type ChronographFrictionPairId,
} from '../../src/complications/index.js';

function expectClose(actual: number | null, expected: number, relTol = 1e-6): void {
  expect(actual).not.toBeNull();
  const absTol = Math.max(1e-9, Math.abs(expected) * relTol);
  expect(Math.abs((actual as number) - expected)).toBeLessThanOrEqual(absTol);
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

describe('EQ-HORO-014 — Mechanical Chronograph Complications (Column Wheel, Clutch & Heart Cam)', () => {
  it('exposes frozen zero-IP reference friction catalog and domain error subclass', () => {
    expect(Object.isFrozen(CHRONOGRAPH_FRICTION_CATALOG)).toBe(true);
    const ids: ChronographFrictionPairId[] = [
      'steel-steel-lubricated',
      'steel-steel-dry',
      'brass-steel-lubricated',
      'ruby-steel-lubricated',
    ];
    expect(Object.keys(CHRONOGRAPH_FRICTION_CATALOG)).toEqual(ids);
    for (const id of ids) {
      const spec = CHRONOGRAPH_FRICTION_CATALOG[id];
      expect(Object.isFrozen(spec)).toBe(true);
      expect(spec.id).toBe(id);
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.muDynamic).toBeLessThan(spec.muStatic);
      expect(spec.label.length).toBeGreaterThan(5);
    }
    expect(CHRONOGRAPH_FRICTION_CATALOG['steel-steel-lubricated']).toMatchObject({
      muStatic: 0.14, muDynamic: 0.1, muColumnWheel: 0.12, muHeartCam: 0.1,
    });
    expect(CHRONOGRAPH_FRICTION_CATALOG['steel-steel-dry']).toMatchObject({
      muStatic: 0.28, muDynamic: 0.22, muColumnWheel: 0.25, muHeartCam: 0.22,
    });
    expect(CHRONOGRAPH_FRICTION_CATALOG['brass-steel-lubricated']).toMatchObject({
      muStatic: 0.18, muDynamic: 0.14, muColumnWheel: 0.14, muHeartCam: 0.12,
    });
    expect(CHRONOGRAPH_FRICTION_CATALOG['ruby-steel-lubricated']).toMatchObject({
      muStatic: 0.12, muDynamic: 0.09, muColumnWheel: 0.1, muHeartCam: 0.09,
    });

    const err = new HorologyComplicationsError('INVALID_HEART_CAM_PARAMS', 'bad cam');
    expect(err).toBeInstanceOf(RangeError);
    expect(err.name).toBe('HorologyComplicationsError');
    expect(err.code).toBe('INVALID_HEART_CAM_PARAMS');
    expect(err.message).toBe('bad cam');
  });

  it('matches BaseH1 (HG-3 8-pillar horizontal clutch + heart cam) to <= 1e-6 IEEE-754', () => {
    const res = evaluateChronographMechanics();
    expect(res.sourceTag).toBe('reference-default');
    expect(res.passed).toBe(true);
    expect(res.warnings).toEqual([]);

    const cw = res.columnWheel;
    expect(cw.pillarCount).toBe(8);
    expect(cw.ratchetToothCount).toBe(16);
    expectClose(cw.cycleAngleDeg, 45);
    expectClose(cw.indexStepDeg, 22.5);
    expectClose(cw.pitchCircumferenceMm, 2 * Math.PI * 2.4);
    expectClose(cw.slotArcWidthMm, 1.0349555922);
    expectClose(cw.slotClearanceMm, 0.4149555922);
    expectClose(cw.radialClearanceMm, 0.2);
    expectClose(cw.frictionAngleDeg, 6.8427734126);
    expectClose(cw.effectiveFlankAngleDeg, 51.8427734126);
    expect(cw.ratchetSelfLocked).toBe(false);
    expectClose(cw.tangentialIndexForceN, 1.0181818182);
    expectClose(cw.detentTorqueNmm, 2.850909091);
    expectClose(cw.pusherActuationForceN, 4.697860963);
    expectClose(cw.detentSafetyFactor, 3.563636364);
    expect(cw.status).toBe('ok');
    expect(cw.passed).toBe(true);

    const cl = res.clutch;
    expect(cl.clutchKind).toBe('horizontal-lateral');
    expectClose(cl.nominalCenterDistanceMm, 7.2);
    expectClose(cl.operatingCenterDistanceMm, 7.21);
    expectClose(cl.tangentialBacklashMm, 0.01927940469);
    expectClose(cl.backlashAngleDeg, 0.2761571300);
    expectClose(cl.stutterJumpDeg, 1.176157130);
    expectClose(cl.stutterJumpSec, 0.1960261883);
    expect(cl.effectiveRadiusUniformWearMm).toBeNull();
    expect(cl.effectiveRadiusUniformPressureMm).toBeNull();
    expect(cl.staticSlipTorqueNmm).toBeNull();
    expect(cl.dynamicSlipTorqueNmm).toBeNull();
    expect(cl.clutchSlipSafetyFactor).toBeNull();
    expect(cl.disengagedDiscClearanceMm).toBeNull();
    expectClose(cl.fourthWheelLoadTorqueNmm, 0.01666666667);
    expectClose(cl.fourthWheelTorqueDrainFraction, 0.09259259259);
    expect(cl.status).toBe('ok');
    expect(cl.passed).toBe(true);

    const hc = res.heartCam;
    expectClose(hc.camLiftMm, 1.5);
    expectClose(hc.spiralSlopeMmPerRad, 0.4774648293);
    expectClose(hc.frictionAngleDeg, 5.7105931375);
    expectClose(hc.maxSlopeAngleDeg, 23.46368500);
    expectClose(hc.minSlopeAngleDeg, 10.40587391);
    expect(hc.selfLockAtNose).toBe(false);
    expect(hc.selfLockStartAngleDeg).toBeNull();
    expectClose(hc.frictionlessConstantTorqueNmm, 0.7161972439);
    expectClose(hc.minRestoringTorqueNmm, 0.3203149696);
    expectClose(hc.maxRestoringTorqueNmm, 0.5282673285);
    expectClose(hc.minHammerForceN, 0.3746312580);
    expectClose(hc.resetTorqueSafetyFactor, 4.003937120);
    expectClose(hc.impactEnergyMj, 1.0816225445);
    expectClose(hc.impactAngularVelocityRadPerS, 856.3313728);
    expectClose(hc.stopAngularDecelRadPerS2, 428165.6864);
    expectClose(hc.handInertialTorqueNmm, 0.1926745589);
    expectClose(hc.handPipeSlipSafetyFactor, 6.228118580);
    expect(hc.status).toBe('ok');
    expect(hc.passed).toBe(true);
  });

  it('matches BaseH1-vert (modern vertical friction clutch) and 2-interface scaling', () => {
    const res = evaluateChronographMechanics({ clutch: { clutchKind: 'vertical-friction' } });
    expect(res.passed).toBe(true);
    const cl = res.clutch;
    expect(cl.clutchKind).toBe('vertical-friction');
    expect(cl.nominalCenterDistanceMm).toBeNull();
    expect(cl.operatingCenterDistanceMm).toBeNull();
    expect(cl.tangentialBacklashMm).toBe(0);
    expect(cl.backlashAngleDeg).toBe(0);
    expect(cl.stutterJumpDeg).toBe(0);
    expect(cl.stutterJumpSec).toBe(0);
    expectClose(cl.effectiveRadiusUniformWearMm, 2.0);
    expectClose(cl.effectiveRadiusUniformPressureMm, 2.06);
    expectClose(cl.staticSlipTorqueNmm, 0.168);
    expectClose(cl.dynamicSlipTorqueNmm, 0.12);
    expectClose(cl.clutchSlipSafetyFactor, 4.2);
    expectClose(cl.disengagedDiscClearanceMm, 0.05);
    expectClose(cl.fourthWheelLoadTorqueNmm, 0.015);
    expectClose(cl.fourthWheelTorqueDrainFraction, 0.08333333333);
    expect(cl.status).toBe('ok');

    const dual = evaluateChronographClutch({ clutchKind: 'vertical-friction', frictionInterfaces: 2 });
    expectClose(dual.staticSlipTorqueNmm, 0.336);
    expectClose(dual.dynamicSlipTorqueNmm, 0.24);
    expectClose(dual.clutchSlipSafetyFactor, 8.4);
  });

  it('matches Trap H13a/b, Trap H14a, Trap H14b-slip/lift, and Trap H15a/b to <= 1e-6', () => {
    const h13a = evaluateColumnWheelIndexing({ pillarWidthMm: 1.25, operatingLeverBeakWidthMm: 0.65 });
    expectClose(h13a.slotArcWidthMm, 0.6349555922);
    expectClose(h13a.slotClearanceMm, -0.01504440785);
    expectClose(h13a.radialClearanceMm, 0.2);
    expect(h13a.status).toBe('column-slot-jam-fail');
    expect(h13a.passed).toBe(false);
    expect(h13a.warnings[0]).toContain('jam');

    const h13b = evaluateColumnWheelIndexing({ ratchetFlankAngleDeg: 78.0, frictionPairId: 'steel-steel-dry' });
    expectClose(h13b.frictionAngleDeg, 14.03624347);
    expectClose(h13b.effectiveFlankAngleDeg, 92.03624347);
    expect(h13b.ratchetSelfLocked).toBe(true);
    expect(h13b.tangentialIndexForceN).toBeNull();
    expect(h13b.detentTorqueNmm).toBeNull();
    expect(h13b.pusherActuationForceN).toBeNull();
    expect(h13b.detentSafetyFactor).toBeNull();
    expect(h13b.status).toBe('ratchet-self-lock-fail');
    expect(h13b.passed).toBe(false);

    const h14a = evaluateChronographClutch({
      clutchKind: 'horizontal-lateral', moduleMm: 0.15, couplingWheelTeeth: 48,
      chronoRunnerTeeth: 48, depthingOffsetMm: 0.06, toothClashFactor: 1.0,
    });
    expectClose(h14a.nominalCenterDistanceMm, 7.2);
    expectClose(h14a.operatingCenterDistanceMm, 7.26);
    expectClose(h14a.tangentialBacklashMm, 0.05567642811);
    expectClose(h14a.backlashAngleDeg, 0.8861178748);
    expectClose(h14a.stutterJumpDeg, 4.636117875);
    expectClose(h14a.stutterJumpSec, 0.7726863125);
    expect(h14a.status).toBe('horizontal-stutter-fail');
    expect(h14a.passed).toBe(false);

    const h14bSlip = evaluateChronographClutch({ clutchKind: 'vertical-friction', axialClampForceN: 0.2 });
    expectClose(h14bSlip.staticSlipTorqueNmm, 0.056);
    expectClose(h14bSlip.dynamicSlipTorqueNmm, 0.04);
    expectClose(h14bSlip.clutchSlipSafetyFactor, 1.4);
    expect(h14bSlip.status).toBe('vertical-slip-fail');
    expect(h14bSlip.passed).toBe(false);

    const h14bLift = evaluateChronographClutch({
      clutchKind: 'vertical-friction', clampLiftTravelMm: 0.04, discAxialRunoutMm: 0.03,
    });
    expectClose(h14bLift.clutchSlipSafetyFactor, 4.2);
    expectClose(h14bLift.disengagedDiscClearanceMm, 0.01);
    expect(h14bLift.status).toBe('vertical-lift-drag-fail');
    expect(h14bLift.passed).toBe(false);

    const h15a = evaluateHeartCamZeroReset({ frictionPairId: 'steel-steel-dry' });
    expectClose(h15a.frictionAngleDeg, 12.40741853);
    expectClose(h15a.maxSlopeAngleDeg, 23.46368500);
    expectClose(h15a.minSlopeAngleDeg, 10.40587391);
    expect(h15a.selfLockAtNose).toBe(true);
    expectClose(h15a.selfLockStartAngleDeg, 128.4353614);
    expect(h15a.minRestoringTorqueNmm).toBe(0);
    expect(h15a.maxRestoringTorqueNmm).toBeGreaterThan(0);
    expect(h15a.minHammerForceN).toBeNull();
    expect(h15a.resetTorqueSafetyFactor).toBe(0);
    expect(h15a.impactEnergyMj).toBe(0);
    expect(h15a.impactAngularVelocityRadPerS).toBe(0);
    expect(h15a.handInertialTorqueNmm).toBe(0);
    expect(h15a.handPipeSlipSafetyFactor).toBeNull();
    expect(h15a.status).toBe('heart-cam-self-lock-fail');
    expect(h15a.passed).toBe(false);

    const h15b = evaluateHeartCamZeroReset({
      hammerForceN: 4.0, handInertiaGmm2: 1.8, impactStopDurationS: 0.001, handPipeSlipTorqueNmm: 0.5,
    });
    expectClose(h15b.minRestoringTorqueNmm, 0.8541732523);
    expectClose(h15b.resetTorqueSafetyFactor, 10.67716565);
    expectClose(h15b.impactEnergyMj, 3.303205806);
    expectClose(h15b.impactAngularVelocityRadPerS, 1239.505867);
    expectClose(h15b.stopAngularDecelRadPerS2, 1239505.867);
    expectClose(h15b.handInertialTorqueNmm, 2.231110560);
    expectClose(h15b.handPipeSlipSafetyFactor, 0.2241036410);
    expect(h15b.status).toBe('hand-pipe-slip-fail');
    expect(h15b.passed).toBe(false);
  });

  it('enforces Hamilton Reconciliation #1 (Edge-FullHeartLock, zero-impulse null SF, horizontal bind) & owner-measured flips', () => {
    const fullLock = evaluateHeartCamZeroReset({ frictionCoeff: 0.5 });
    expect(fullLock.sourceTag).toBe('owner-measured');
    expect(fullLock.selfLockAtNose).toBe(true);
    expect(fullLock.selfLockStartAngleDeg).toBe(0);
    expect(fullLock.minRestoringTorqueNmm).toBe(0);
    expect(fullLock.maxRestoringTorqueNmm).toBe(0);
    expect(fullLock.handPipeSlipSafetyFactor).toBeNull();
    expect(fullLock.status).toBe('heart-cam-self-lock-fail');

    const zeroImpulse = evaluateHeartCamZeroReset({ resetDragTorqueNmm: 0.6 });
    expect(zeroImpulse.selfLockAtNose).toBe(false);
    expect(zeroImpulse.impactEnergyMj).toBe(0);
    expect(zeroImpulse.handInertialTorqueNmm).toBe(0);
    expect(zeroImpulse.handPipeSlipSafetyFactor).toBeNull();
    expect(zeroImpulse.status).toBe('reset-torque-insufficient-fail');
    expect(zeroImpulse.passed).toBe(false);

    const bind = evaluateChronographClutch({ clutchKind: 'horizontal-lateral', depthingOffsetMm: -0.05 });
    expect(bind.tangentialBacklashMm).toBeLessThan(0);
    expect(bind.backlashAngleDeg).toBe(0);
    expect(bind.stutterJumpDeg).toBe(0);
    expect(bind.stutterJumpSec).toBe(0);
    expect(bind.status).toBe('horizontal-overdeep-bind-fail');
    expect(bind.passed).toBe(false);

    const exactZeroBind = evaluateChronographClutch({
      clutchKind: 'horizontal-lateral', nominalBacklashMm: 0, depthingOffsetMm: 0,
    });
    expect(exactZeroBind.tangentialBacklashMm).toBe(0);
    expect(exactZeroBind.status).toBe('horizontal-overdeep-bind-fail');

    expect(evaluateChronographMechanics({ columnWheel: { frictionCoeff: 0.11 } }).sourceTag).toBe('owner-measured');
    expect(evaluateChronographMechanics({ clutch: { clutchKind: 'vertical-friction', staticFrictionCoeff: 0.16 } }).sourceTag).toBe('owner-measured');
    expect(evaluateChronographMechanics({ clutch: { clutchKind: 'vertical-friction', dynamicFrictionCoeff: 0.08 } }).sourceTag).toBe('owner-measured');
    expect(evaluateChronographMechanics({ heartCam: { frictionCoeff: 0.11 } }).sourceTag).toBe('owner-measured');
  });

  it('exercises all secondary warning, fail, and boundary status transitions', () => {
    expect(evaluateColumnWheelIndexing({ pillarCount: 5, ratchetTeethPerPillar: 3 }).ratchetToothCount).toBe(15);
    expect(evaluateColumnWheelIndexing({ pillarCount: 12, pillarWidthMm: 0.4, operatingLeverBeakWidthMm: 0.3 }).pillarCount).toBe(12);
    expect(evaluateColumnWheelIndexing({ leverRadialEngagementMm: 0.66 }).status).toBe('column-slot-jam-fail');
    expect(evaluateColumnWheelIndexing({ pillarRadialDepthMm: 0.55, leverRadialEngagementMm: 0.5 }).status).toBe('marginal-clearance-warn');
    expect(evaluateColumnWheelIndexing({ leverRadialEngagementMm: 0.61 }).status).toBe('marginal-clearance-warn');
    expect(evaluateColumnWheelIndexing({ pillarWidthMm: 0.85, operatingLeverBeakWidthMm: 0.92 }).status).toBe('marginal-clearance-warn');
    expect(evaluateColumnWheelIndexing({ disturbanceTorqueNmm: 2.5 }).status).toBe('detent-slip-fail');
    const highPush = evaluateColumnWheelIndexing({ pusherReturnSpringN: 17.5 });
    expect(highPush.status).toBe('excessive-pusher-force-warn');
    expect(highPush.passed).toBe(true);

    const hStarve = evaluateChronographClutch({ clutchKind: 'horizontal-lateral', chronoRunnerDragTorqueNmm: 0.09, fourthWheelAvailableTorqueNmm: 0.18 });
    expect(hStarve.status).toBe('train-torque-starve-fail');
    expect(hStarve.passed).toBe(false);
    const hWarnStutter = evaluateChronographClutch({ clutchKind: 'horizontal-lateral', toothClashFactor: 0.8 });
    expect(hWarnStutter.status).toBe('marginal-clutch-warn');
    expect(hWarnStutter.passed).toBe(true);
    const hWarnDrain = evaluateChronographClutch({ clutchKind: 'horizontal-lateral', chronoRunnerDragTorqueNmm: 0.05 });
    expect(hWarnDrain.status).toBe('marginal-clutch-warn');

    const vStarve = evaluateChronographClutch({ clutchKind: 'vertical-friction', chronoRunnerDragTorqueNmm: 0.09, fourthWheelAvailableTorqueNmm: 0.18, axialClampForceN: 2.0 });
    expect(vStarve.status).toBe('train-torque-starve-fail');
    const vWarnSlip = evaluateChronographClutch({ clutchKind: 'vertical-friction', axialClampForceN: 0.35 });
    expect(vWarnSlip.status).toBe('marginal-clutch-warn');
    expect(vWarnSlip.passed).toBe(true);
    const vWarnDrain = evaluateChronographClutch({ clutchKind: 'vertical-friction', chronoRunnerDragTorqueNmm: 0.05, axialClampForceN: 1.5 });
    expect(vWarnDrain.status).toBe('marginal-clutch-warn');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', clampLiftTravelMm: 0.05, discAxialRunoutMm: 0.03 }).status).toBe('ok');

    const hcWarnRst = evaluateHeartCamZeroReset({ hammerForceN: 0.65 });
    expect(hcWarnRst.status).toBe('marginal-reset-warn');
    expect(hcWarnRst.passed).toBe(true);
    const hcWarnHand = evaluateHeartCamZeroReset({ handPipeSlipTorqueNmm: 0.35 });
    expect(hcWarnHand.status).toBe('marginal-reset-warn');
    expect(hcWarnHand.passed).toBe(true);
    const hcFail = evaluateChronographMechanics({ heartCam: { frictionPairId: 'steel-steel-dry' } });
    expect(hcFail.passed).toBe(false);
    expect(hcFail.warnings.length).toBeGreaterThan(0);
    expect(hcFail.calculationSheetMarkdown).toContain('FAIL');
  });

  it('throws typed HorologyComplicationsError on every invalid or non-finite input', () => {
    const expectCwErr = (fn: () => unknown): void => {
      try {
        fn();
        expect.unreachable('expected INVALID_COLUMN_WHEEL_PARAMS');
      } catch (err) {
        expect(err).toBeInstanceOf(HorologyComplicationsError);
        expect((err as HorologyComplicationsError).code).toBe('INVALID_COLUMN_WHEEL_PARAMS');
      }
    };
    expectCwErr(() => evaluateColumnWheelIndexing({ pillarCount: 4 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ pillarCount: 13 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ pillarCount: 7.5 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ ratchetTeethPerPillar: 4 as 2 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ pillarPitchRadiusMm: 0 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ ratchetPitchRadiusMm: -1 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ pillarWidthMm: 0 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ pillarWidthMm: 2.0 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ pillarRadialDepthMm: 0 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ pillarRadialDepthMm: 4.8 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ operatingLeverBeakWidthMm: 0 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ leverRadialEngagementMm: 0 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ ratchetFlankAngleDeg: 10 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ ratchetFlankAngleDeg: 85 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ jumperTipForceN: 0 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ frictionPairId: 'unknown' as ChronographFrictionPairId }));
    expectCwErr(() => evaluateColumnWheelIndexing({ frictionCoeff: -0.01 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ pusherReturnSpringN: -1 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ operatingLeverRatio: 0 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ operatingLeverEfficiency: 0 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ operatingLeverEfficiency: 1.01 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ disturbanceTorqueNmm: 0 }));
    expectCwErr(() => evaluateColumnWheelIndexing({ pillarPitchRadiusMm: Number.NaN }));

    const expectClErr = (fn: () => unknown): void => {
      try {
        fn();
        expect.unreachable('expected INVALID_CHRONOGRAPH_CLUTCH_PARAMS');
      } catch (err) {
        expect(err).toBeInstanceOf(HorologyComplicationsError);
        expect((err as HorologyComplicationsError).code).toBe('INVALID_CHRONOGRAPH_CLUTCH_PARAMS');
      }
    };
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'bad' as 'horizontal-lateral' }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', chronoRunnerDragTorqueNmm: 0 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', fourthWheelAvailableTorqueNmm: 0 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', moduleMm: 0.049 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', couplingWheelTeeth: 11 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', chronoRunnerTeeth: 12.5 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', pressureAngleDeg: 10 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', pressureAngleDeg: 35.1 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', nominalBacklashMm: -0.01 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', toothClashFactor: -0.1 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', toothClashFactor: 1.1 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', meshEfficiency: 0 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', meshEfficiency: 1.1 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'horizontal-lateral', depthingOffsetMm: -7.2 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', discInnerRadiusMm: 0 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', discOuterRadiusMm: 1.4 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', axialClampForceN: 0 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', frictionInterfaces: 3 as 1 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', frictionPairId: 'bad' as ChronographFrictionPairId }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', staticFrictionCoeff: 0 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', dynamicFrictionCoeff: 0 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', staticFrictionCoeff: 0.1, dynamicFrictionCoeff: 0.12 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', clampLiftTravelMm: -0.01 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', discAxialRunoutMm: -0.01 }));
    expectClErr(() => evaluateChronographClutch({ clutchKind: 'vertical-friction', startShockTorqueNmm: -0.01 }));

    const expectHcErr = (fn: () => unknown): void => {
      try {
        fn();
        expect.unreachable('expected INVALID_HEART_CAM_PARAMS');
      } catch (err) {
        expect(err).toBeInstanceOf(HorologyComplicationsError);
        expect((err as HorologyComplicationsError).code).toBe('INVALID_HEART_CAM_PARAMS');
      }
    };
    expectHcErr(() => evaluateHeartCamZeroReset({ minRadiusMm: 0 }));
    expectHcErr(() => evaluateHeartCamZeroReset({ minRadiusMm: 2.6, maxRadiusMm: 2.6 }));
    expectHcErr(() => evaluateHeartCamZeroReset({ hammerForceN: 0 }));
    expectHcErr(() => evaluateHeartCamZeroReset({ frictionPairId: 'bad' as ChronographFrictionPairId }));
    expectHcErr(() => evaluateHeartCamZeroReset({ frictionCoeff: -0.1 }));
    expectHcErr(() => evaluateHeartCamZeroReset({ resetDragTorqueNmm: 0 }));
    expectHcErr(() => evaluateHeartCamZeroReset({ runnerAssemblyInertiaGmm2: 0 }));
    expectHcErr(() => evaluateHeartCamZeroReset({ handInertiaGmm2: 0 }));
    expectHcErr(() => evaluateHeartCamZeroReset({ impactStopDurationS: 0 }));
    expectHcErr(() => evaluateHeartCamZeroReset({ handPipeSlipTorqueNmm: 0 }));
    expectHcErr(() => evaluateHeartCamZeroReset({ hammerForceN: Number.POSITIVE_INFINITY }));
  });

  it('builds exact 14.8000 x 5.6000 mm CCW horology 2D schematic, 0-error AC1015 DXF/SVG, and K-08 3x deterministic reports', () => {
    const doc = buildChronographSchematic2D();
    expect(doc.precisionProfile).toBe('horology');
    expect(doc.units).toBe('mm');
    const width = doc.bounds.max[0] - doc.bounds.min[0];
    const height = doc.bounds.max[1] - doc.bounds.min[1];
    expect(Math.abs(width - 14.8)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(height - 5.6)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(doc.bounds.min[0] - -2.8)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(doc.bounds.max[0] - 12.0)).toBeLessThanOrEqual(1e-4);
    for (const c of doc.layers[0]!.contours) {
      expect(signedContourArea(c)).toBeGreaterThan(0);
    }
    expect(doc.layers[1]!.contours.map((c) => c.id)).toContain('horizontal-clutch-mesh');

    const vertDoc = buildChronographSchematic2D({ clutch: { clutchKind: 'vertical-friction' } });
    expect(Math.abs(vertDoc.bounds.max[0] - vertDoc.bounds.min[0] - 14.8)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(vertDoc.bounds.max[1] - vertDoc.bounds.min[1] - 5.6)).toBeLessThanOrEqual(1e-4);
    expect(vertDoc.layers[1]!.contours.map((c) => c.id)).toContain('vertical-clutch-outer');

    const svg = exportToSvg(doc, { palette: 'lightburn-default', marginMm: 2.0, strokeWidthMm: 0.04, includeConstruction: true }).content;
    const dxf = exportToDxf(doc, { version: 'AC1015', includeConstruction: true, outputUnits: 'mm' }).content;
    expect(svg).not.toContain('\r');
    expect(dxf).not.toContain('\r');
    const audit = auditDxf(dxf);
    expect(audit.ok).toBe(true);
    expect(audit.errors).toEqual([]);
    expect(audit.insunits).toBe(4);
    expect(audit.measurement).toBe(1);

    const runs = [0, 1, 2].map(() => evaluateChronographMechanics());
    expect(sha256(runs[0]!.calculationSheetMarkdown)).toBe(sha256(runs[1]!.calculationSheetMarkdown));
    expect(sha256(runs[0]!.calculationSheetMarkdown)).toBe(sha256(runs[2]!.calculationSheetMarkdown));
    expect(sha256(runs[0]!.reportJson)).toBe(sha256(runs[1]!.reportJson));
    expect(sha256(runs[0]!.reportJson)).toBe(sha256(runs[2]!.reportJson));
    expect(runs[0]!.calculationSheetMarkdown).toBe(renderChronographMarkdown(runs[0]!));
    expect(runs[0]!.reportJson).toBe(serializeChronographJson(runs[0]!));
    expect(runs[0]!.calculationSheetMarkdown).not.toContain('\r');
    expect(JSON.parse(runs[0]!.reportJson).passed).toBe(true);
  });

  it('enforces exact warning payloads, status boundaries, schematic metadata & horizontal/vertical clutch geometry', () => {
    const base = evaluateChronographMechanics();
    expect(base.warnings).toEqual([]);
    expect(base.columnWheel.warnings).toEqual([]);
    expect(base.clutch.warnings).toEqual([]);
    expect(base.heartCam.warnings).toEqual([]);
    expect(base.calculationSheetMarkdown).toContain('PASS');
    expect(base.calculationSheetMarkdown).toContain('sourceTag=reference-default');
    expect(base.calculationSheetMarkdown).toContain('Column Wheel:');
    expect(base.calculationSheetMarkdown).toContain('Heart-Cam Zero Reset:');

    const baseVert = evaluateChronographMechanics({ clutch: { clutchKind: 'vertical-friction' } });
    expect(baseVert.warnings).toEqual([]);
    expect(baseVert.clutch.warnings).toEqual([]);

    // Warning payloads on every fail & warn status
    expect(evaluateColumnWheelIndexing({ pillarWidthMm: 1.25, operatingLeverBeakWidthMm: 0.65 }).warnings[0]).toContain('jam');
    const lockCw = evaluateChronographMechanics({ columnWheel: { ratchetFlankAngleDeg: 78, frictionPairId: 'steel-steel-dry' } });
    expect(lockCw.columnWheel.warnings[0]).toContain('self-lock');
    expect(lockCw.calculationSheetMarkdown).toContain('null');
    expect(evaluateColumnWheelIndexing({ disturbanceTorqueNmm: 2.5 }).warnings[0]).toContain('detent');
    expect(evaluateColumnWheelIndexing({ pusherReturnSpringN: 17.5 }).warnings[0]).toContain('pusher');
    expect(evaluateColumnWheelIndexing({ leverRadialEngagementMm: 0.61 }).warnings[0]).toContain('Marginal');
    expect(evaluateChronographClutch({ clutchKind: 'horizontal-lateral', depthingOffsetMm: -0.05 }).warnings[0]).toContain('over-deep');
    expect(evaluateChronographClutch({ clutchKind: 'horizontal-lateral', moduleMm: 0.15, couplingWheelTeeth: 48, chronoRunnerTeeth: 48, depthingOffsetMm: 0.06, toothClashFactor: 1.0 }).warnings[0]).toContain('stutter');
    expect(evaluateChronographClutch({ clutchKind: 'horizontal-lateral', chronoRunnerDragTorqueNmm: 0.09, fourthWheelAvailableTorqueNmm: 0.18 }).warnings[0]).toContain('starvation');
    expect(evaluateChronographClutch({ clutchKind: 'horizontal-lateral', toothClashFactor: 0.8 }).warnings[0]).toContain('Marginal');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', clampLiftTravelMm: 0.04, discAxialRunoutMm: 0.03 }).warnings[0]).toContain('drag');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', axialClampForceN: 0.2 }).warnings[0]).toContain('slip');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', chronoRunnerDragTorqueNmm: 0.09, fourthWheelAvailableTorqueNmm: 0.18, axialClampForceN: 2.0 }).warnings[0]).toContain('starvation');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', axialClampForceN: 0.35 }).warnings[0]).toContain('Marginal');
    expect(evaluateHeartCamZeroReset({ frictionPairId: 'steel-steel-dry' }).warnings[0]).toContain('self-lock');
    expect(evaluateHeartCamZeroReset({ resetDragTorqueNmm: 0.6 }).warnings[0]).toContain('reset');
    expect(evaluateHeartCamZeroReset({ hammerForceN: 4.0, handInertiaGmm2: 1.8, impactStopDurationS: 0.001, handPipeSlipTorqueNmm: 0.5 }).warnings[0]).toContain('hand-pipe');
    expect(evaluateHeartCamZeroReset({ hammerForceN: 0.65 }).warnings[0]).toContain('Marginal');

    // Exact status boundary equalities & valid parameter edges
    const wSlotBase = (2 * Math.PI * 2.4) / 8 - 0.85;
    expect(evaluateColumnWheelIndexing({ operatingLeverBeakWidthMm: wSlotBase - 0.05 }).status).toBe('marginal-clearance-warn');
    expect(evaluateColumnWheelIndexing({ operatingLeverBeakWidthMm: wSlotBase - 0.12 }).status).toBe('ok');
    expect(evaluateColumnWheelIndexing({ pillarRadialDepthMm: 0.75, leverRadialEngagementMm: 0.7 }).status).toBe('marginal-clearance-warn');
    expect(evaluateColumnWheelIndexing({ pillarRadialDepthMm: 0.8, leverRadialEngagementMm: 0.7 }).status).toBe('ok');
    const cwBase = evaluateColumnWheelIndexing();
    expect(evaluateColumnWheelIndexing({ disturbanceTorqueNmm: cwBase.detentTorqueNmm! / 1.5 }).status).toBe('ok');
    expect(evaluateColumnWheelIndexing({ frictionCoeff: 0, operatingLeverEfficiency: 1.0, jumperTipForceN: 0.8, pusherReturnSpringN: 17.2 }).status).toBe('ok');
    expect(evaluateColumnWheelIndexing({ frictionCoeff: 0, pusherReturnSpringN: 0, operatingLeverEfficiency: 1.0 }).status).toBe('ok');
    expect(evaluateColumnWheelIndexing({ ratchetFlankAngleDeg: 40, frictionCoeff: 1.0 }).ratchetSelfLocked).toBe(true);

    expect(evaluateChronographClutch({ clutchKind: 'horizontal-lateral', moduleMm: 0.05, couplingWheelTeeth: 12, chronoRunnerTeeth: 12, pressureAngleDeg: 14.5, nominalBacklashMm: 0.01, toothClashFactor: 0, meshEfficiency: 1.0 }).clutchKind).toBe('horizontal-lateral');
    expect(evaluateChronographClutch({ clutchKind: 'horizontal-lateral', pressureAngleDeg: 35, toothClashFactor: 1.0 }).clutchKind).toBe('horizontal-lateral');
    expect(evaluateChronographClutch({ clutchKind: 'horizontal-lateral', chronoRunnerDragTorqueNmm: 0.05, fourthWheelAvailableTorqueNmm: 0.2, meshEfficiency: 1.0 }).status).toBe('ok');
    expect(evaluateChronographClutch({ clutchKind: 'horizontal-lateral', chronoRunnerDragTorqueNmm: 0.1, fourthWheelAvailableTorqueNmm: 0.2, meshEfficiency: 1.0 }).status).toBe('train-torque-starve-fail');

    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', clampLiftTravelMm: 0.02, discAxialRunoutMm: 0, startShockTorqueNmm: 0, staticFrictionCoeff: 0.1, dynamicFrictionCoeff: 0.1 }).status).toBe('ok');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', axialClampForceN: 0.08 / (0.14 * 2.0), chronoRunnerDragTorqueNmm: 0.015, startShockTorqueNmm: 0.025 }).status).toBe('marginal-clutch-warn');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', axialClampForceN: 0.12 / (0.14 * 2.0), chronoRunnerDragTorqueNmm: 0.015, startShockTorqueNmm: 0.025 }).status).toBe('ok');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', chronoRunnerDragTorqueNmm: 0.05, fourthWheelAvailableTorqueNmm: 0.2, axialClampForceN: 2.0 }).status).toBe('ok');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', chronoRunnerDragTorqueNmm: 0.1, fourthWheelAvailableTorqueNmm: 0.2, axialClampForceN: 2.0 }).status).toBe('train-torque-starve-fail');

    expect(evaluateHeartCamZeroReset({ frictionCoeff: 0 }).status).toBe('ok');
    const hcBase = evaluateHeartCamZeroReset();
    expect(evaluateHeartCamZeroReset({ resetDragTorqueNmm: hcBase.minRestoringTorqueNmm / 1.5 }).status).toBe('marginal-reset-warn');
    expect(evaluateHeartCamZeroReset({ resetDragTorqueNmm: hcBase.minRestoringTorqueNmm / 2.0 }).status).toBe('ok');
    expect(evaluateHeartCamZeroReset({ handPipeSlipTorqueNmm: hcBase.handInertialTorqueNmm * 1.5 }).status).toBe('marginal-reset-warn');
    expect(evaluateHeartCamZeroReset({ handPipeSlipTorqueNmm: hcBase.handInertialTorqueNmm * 2.0 }).status).toBe('ok');

    // Schematic names, contour IDs, closed flags & clutch construction geometry
    const doc = buildChronographSchematic2D();
    expect(doc.name).toBe('horology-chronograph-schematic');
    expect(doc.layers[0]!.name).toBe('chronograph-cut');
    expect(doc.layers[1]!.name).toBe('chronograph-construction');
    expect(doc.layers[0]!.contours.map((c) => c.id)).toEqual(['column-wheel-crown', 'heart-cam-profile']);
    expect(doc.layers[1]!.contours.map((c) => c.id)).toEqual([
      'column-wheel-pitch', 'ratchet-pitch', 'heart-cam-rmin', 'heart-cam-rmax', 'reset-hammer-flat', 'horizontal-clutch-mesh',
    ]);
    expect(doc.layers[1]!.contours.map((c) => c.closed)).toEqual([true, true, true, true, false, false]);
    const hammerFlat = doc.layers[1]!.contours[4]!.curves[0]!;
    expect(hammerFlat.kind).toBe('line');
    if (hammerFlat.kind === 'line') {
      expectClose(hammerFlat.start[0], 6.8, 1e-6);
      expectClose(hammerFlat.end[0], 12.0, 1e-6);
      expectClose(hammerFlat.start[1], 1.1, 1e-6);
    }
    const hMesh = doc.layers[1]!.contours[5]!.curves;
    expect(hMesh).toHaveLength(3);
    if (hMesh[0]!.kind === 'line' && hMesh[1]!.kind === 'arc' && hMesh[2]!.kind === 'arc') {
      expectClose(hMesh[0]!.start[0], 2.19, 1e-6);
      expectClose(hMesh[0]!.end[0], 9.4, 1e-6);
      expectClose(hMesh[1]!.radius, 3.2, 1e-6);
      expectClose(hMesh[2]!.radius, 4.0, 1e-6);
      expect(hMesh[1]!.sweepAngle).toBeGreaterThan(0.5);
      expect(hMesh[2]!.sweepAngle).toBeGreaterThan(0.5);
    }

    const vertDoc = buildChronographSchematic2D({ clutch: { clutchKind: 'vertical-friction', discInnerRadiusMm: 1.5, discOuterRadiusMm: 2.5 } });
    const vInner = vertDoc.layers[1]!.contours.find((c) => c.id === 'vertical-clutch-inner')!;
    const vOuter = vertDoc.layers[1]!.contours.find((c) => c.id === 'vertical-clutch-outer')!;
    expect(vInner.closed).toBe(true);
    expect(vOuter.closed).toBe(true);
    expect(vInner.curves[0]!.kind === 'circle' ? vInner.curves[0]!.radius : 0).toBe(1.5);
    expect(vOuter.curves[0]!.kind === 'circle' ? vOuter.curves[0]!.radius : 0).toBe(2.5);
  });
});
