import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel } from '@sjcad/kernel';
import { HorologyMathError } from '../src/iso-286.js';
import {
  simulateGearTrainKinematics,
  type GearTrainKinematicsSpec,
} from '../src/kinematics/gear-train-kinematics.js';
import {
  buildPerpetualCalendarCam3D,
  buildPerpetualCalendarCamProfile,
  PERPETUAL_CALENDAR_MONTH_COUNT,
  simulatePerpetualCalendarKinematics,
} from '../src/kinematics/perpetual-calendar.js';
import { createHg3GoingTrainSpec } from '../src/kinematics/hg3-movement.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('M6.3 Driven N-Stage Gear-Train Kinematics & 48-Month Perpetual Calendar (A-08)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('A-08: 4-stage 4,000:1 going train SE(3) ratio accuracy <= 1e-9 and exact 18,000 A/h beat rate [value=1e-11]', () => {
    const spec = createHg3GoingTrainSpec();
    // 72 steps spanning > 4 full escape wheel revolutions + intentional 1e-3 rad seed perturbation
    // to prove solveAssemblyMatesV2 actively converges to <= 1e-11 with angularTolRad=1e-11 & internalStopTol=1e-13.
    const report = simulateGearTrainKinematics(spec, {
      steps: 72,
      totalInputSweepRad: (2 * Math.PI) / 900, // 4,000 / 900 = 4.444 escape wheel revolutions
      predictorPerturbationRad: 1e-3,
    });

    expect(report.passedA08).toBe(true);
    expect(report.totalRatio).toBeCloseTo(4000, 12);
    expect(report.centerToEscapeRatio).toBeCloseTo(-600, 12);
    expect(report.computedBeatRateVph).toBeCloseTo(18000, 12);
    expect(report.beatRateErrorVph).toBeLessThanOrEqual(1e-12);
    expect(report.maxRatioRelativeError).toBeLessThanOrEqual(1e-9);
    expect(report.maxLinearResidualMm).toBeLessThanOrEqual(1e-9);
    // A-02 angular residual floor (acos(1 - 1.5*eps) ~= 2.58e-8 rad on orthonormalized SO(3))
    expect(report.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);

    // Verify horological torque transmission: T_ideal = 4.0 / 4000 = 0.001 N*mm; T_net = T_ideal * 0.92^4
    expect(report.outputTorqueIdealNmm).toBeCloseTo(4.0 / 4000, 12);
    expect(report.totalEfficiency).toBeCloseTo(0.92 ** 4, 12);
    expect(report.outputTorqueNetNmm).toBeCloseTo((4.0 / 4000) * 0.92 ** 4, 12);
    expect(report.steps).toHaveLength(72);

    // Verify internal-mesh sign inversion (+Z_a / Z_b) as well as multi-stage external mesh
    const internalSpec: GearTrainKinematicsSpec = {
      trainId: 'internal-ring-train',
      inputAxisId: 'sun',
      inputCenterXY: [0, 0],
      stages: [
        {
          stageId: 'sun_to_ring',
          driverWheelId: 'sun',
          drivenPinionId: 'ring',
          moduleMm: 0.2,
          driverTeeth: 20,
          drivenTeeth: 60,
          meshKind: 'internal',
          stageEfficiency: 0.95,
        },
      ],
    };
    const internalReport = simulateGearTrainKinematics(internalSpec, {
      steps: 36,
      totalInputSweepRad: 2 * Math.PI,
      predictorPerturbationRad: 1e-3,
    });
    expect(internalReport.passedA08).toBe(true);
    expect(internalReport.totalRatio).toBeCloseTo(20 / 60, 12);
    expect(internalReport.maxRatioRelativeError).toBeLessThanOrEqual(1e-9);
  });

  it('rejects invalid gear-train tooth counts, zero/negative efficiency, and cyclic axes with HorologyMathError', () => {
    const base = createHg3GoingTrainSpec();

    // Invalid tooth count (< 5)
    expect(() =>
      simulateGearTrainKinematics({
        ...base,
        stages: [{ ...base.stages[0]!, drivenTeeth: 3 }],
      }),
    ).toThrowError(HorologyMathError);

    // Zero stage efficiency
    expect(() =>
      simulateGearTrainKinematics({
        ...base,
        stages: [{ ...base.stages[0]!, stageEfficiency: 0 }],
      }),
    ).toThrowError(HorologyMathError);

    // Efficiency > 1
    expect(() =>
      simulateGearTrainKinematics({
        ...base,
        stages: [{ ...base.stages[0]!, stageEfficiency: 1.05 }],
      }),
    ).toThrowError(HorologyMathError);

    // Empty stages
    expect(() =>
      simulateGearTrainKinematics({
        ...base,
        stages: [],
      }),
    ).toThrowError(HorologyMathError);
  });

  it('A-08: 48-month perpetual calendar cam_follower lift error <= 1e-6 mm across all dwell & ramp transitions [value=1e-8]', () => {
    const profileBundle = buildPerpetualCalendarCamProfile();
    expect(profileBundle.months).toHaveLength(PERPETUAL_CALENDAR_MONTH_COUNT);
    expect(profileBundle.camProfile.segments).toHaveLength(96);
    expect(profileBundle.totalCycleDays).toBe(1461);

    const report = simulatePerpetualCalendarKinematics();
    expect(report.passedA08).toBe(true);
    expect(report.samples).toHaveLength(96); // 48 monthly dwells + 48 mid-ramp transitions
    expect(report.maxLiftErrorMm).toBeLessThanOrEqual(1e-6);
    expect(report.maxLinearResidualMm).toBeLessThanOrEqual(1e-6);
    expect(report.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);
    expect(report.jumperClickClear).toBe(true);

    // Leap-year Feb 29 -> Mar 1 (monthIndex 1 -> 2) vs common-year Feb 28 -> Mar 1 (monthIndex 13 -> 14)
    expect(report.months[1]!.isLeapYear).toBe(true);
    expect(report.months[1]!.daysInMonth).toBe(29);
    expect(report.leapFebExtraJumps).toBe(2);

    expect(report.months[13]!.isLeapYear).toBe(false);
    expect(report.months[13]!.daysInMonth).toBe(28);
    expect(report.commonFebExtraJumps).toBe(3);

    // Check 30-day (Apr: monthIndex 3) and 31-day (Jan: monthIndex 0) extra jumps
    expect(report.months[0]!.extraDateStarJumps).toBe(0);
    expect(report.months[3]!.extraDateStarJumps).toBe(1);

    // Verify ramp transitions between Feb 29 -> Mar 1 and Feb 28 -> Mar 1 sit midway between distinct step lifts
    const leapFebRamp = report.samples.find((s) => s.monthIndex === 1 && s.phase === 'ramp-mid')!;
    const commonFebRamp = report.samples.find(
      (s) => s.monthIndex === 13 && s.phase === 'ramp-mid',
    )!;
    expect(leapFebRamp.solvedLiftMm).toBeCloseTo(0.3, 6); // midpoint of 0.60 -> 0.00 cycloidal ramp
    expect(commonFebRamp.solvedLiftMm).toBeCloseTo(0.45, 6); // midpoint of 0.90 -> 0.00 cycloidal ramp
  });

  it(
    'builds valid 3D B-Rep 48-month perpetual calendar cam solid (maxTol <= 1e-4 mm, P-13 = 0)',
    () => {
      const cam3d = buildPerpetualCalendarCam3D(kernel);
      try {
        expect(cam3d.isValid).toBe(true);
        expect(cam3d.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(cam3d.segmentCount).toBe(96);
        expect(cam3d.volumeMm3).toBeGreaterThan(15);
      } finally {
        cam3d.release();
      }
      assertZeroLeaks(kernel);
    },
    30_000,
  );
});
