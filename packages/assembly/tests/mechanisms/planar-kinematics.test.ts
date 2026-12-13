import { describe, expect, it } from 'vitest';
import {
  MechanismError,
  PLANAR_MECHANISM_PRESETS,
  classifyGrashofFourBar,
  evaluateRadialCamMotionLaw,
  solveCrankSliderPose,
  solveFourBarPose,
  sweepCrankSliderCycle,
  sweepFourBarCycle,
  synthesizeRadialDiscCam,
  type FourBarLinkageInput,
  type RadialCamInput,
} from '../../src/mechanisms/index.js';

const DEG = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

describe('EQ-ASSY-006 — Grashof 4-Bar Linkage Kinematics (Trap M4)', () => {
  const refFourBar: FourBarLinkageInput = {
    groundMm: 100,
    crankMm: 40,
    couplerMm: 90,
    rockerMm: 70,
    branch: 'open',
  };

  it('classifies all 6 Grashof linkage classes accurately with exact margins and analytic transmission angles', () => {
    const crankRocker = classifyGrashofFourBar(refFourBar);
    expect(crankRocker.linkageClass).toBe('crank-rocker');
    expect(crankRocker.shortestMm).toBe(40);
    expect(crankRocker.longestMm).toBe(100);
    expect(crankRocker.grashofMarginMm).toBeCloseTo(20, 12);
    expect(crankRocker.inputFullRotation).toBe(true);
    expect(crankRocker.isChangePoint).toBe(false);
    expect(crankRocker.analyticMinTransmissionDeg).toBeCloseTo(41.752205202, 8);
    expect(crankRocker.analyticMaxTransmissionDeg).toBeCloseTo(90, 8);
    expect(crankRocker.warnings).toHaveLength(0);

    // Double-crank (ground is shortest)
    const doubleCrank = classifyGrashofFourBar({ groundMm: 40, crankMm: 100, couplerMm: 90, rockerMm: 70 });
    expect(doubleCrank.linkageClass).toBe('double-crank');
    expect(doubleCrank.inputFullRotation).toBe(true);
    expect(doubleCrank.analyticMinTransmissionDeg).toBeCloseTo(41.752205202, 8);
    expect(doubleCrank.analyticMaxTransmissionDeg).toBeCloseTo(90, 8);

    // Double-crank where c0 and cPi share sign (analyticMaxTransmissionDeg < 90)
    const doubleCrankAcute = classifyGrashofFourBar({ groundMm: 20, crankMm: 50, couplerMm: 80, rockerMm: 80 });
    expect(doubleCrankAcute.linkageClass).toBe('double-crank');
    expect(doubleCrankAcute.inputFullRotation).toBe(true);
    expect(doubleCrankAcute.analyticMaxTransmissionDeg!).toBeLessThan(90);
    expect(doubleCrankAcute.analyticMaxTransmissionDeg!).toBeGreaterThan(doubleCrankAcute.analyticMinTransmissionDeg!);

    // Rocker-crank (output rocker is shortest -> input cannot rotate 360)
    const rockerCrank = classifyGrashofFourBar({ groundMm: 100, crankMm: 70, couplerMm: 90, rockerMm: 40 });
    expect(rockerCrank.linkageClass).toBe('rocker-crank');
    expect(rockerCrank.inputFullRotation).toBe(false);
    expect(rockerCrank.analyticMinTransmissionDeg).toBeNull();
    expect(rockerCrank.analyticMaxTransmissionDeg).toBeNull();
    expect(rockerCrank.warnings.some((w) => w.includes('rocker-crank'))).toBe(true);

    // Grashof double-rocker (coupler is shortest)
    const grashofDoubleRocker = classifyGrashofFourBar({ groundMm: 100, crankMm: 70, couplerMm: 40, rockerMm: 90 });
    expect(grashofDoubleRocker.linkageClass).toBe('grashof-double-rocker');
    expect(grashofDoubleRocker.inputFullRotation).toBe(false);
    expect(grashofDoubleRocker.warnings.some((w) => w.includes('grashof-double-rocker'))).toBe(true);

    // Change-point (S + L = P + Q -> 40 + 100 = 60 + 80)
    const changePoint = classifyGrashofFourBar({ groundMm: 100, crankMm: 40, couplerMm: 60, rockerMm: 80 });
    expect(changePoint.linkageClass).toBe('change-point');
    expect(changePoint.isChangePoint).toBe(true);
    expect(changePoint.grashofMarginMm).toBeCloseTo(0, 12);
    expect(changePoint.inputFullRotation).toBe(true);
    expect(changePoint.analyticMinTransmissionDeg).toBeCloseTo(0, 8);
    expect(changePoint.warnings.some((w) => w.includes('Change-point'))).toBe(true);
    expect(changePoint.warnings.some((w) => w.includes('Critical jamming'))).toBe(true);

    // Triple-rocker (S + L > P + Q -> 40 + 110 > 60 + 70)
    const tripleRocker = classifyGrashofFourBar({ groundMm: 110, crankMm: 40, couplerMm: 60, rockerMm: 70 });
    expect(tripleRocker.linkageClass).toBe('triple-rocker');
    expect(tripleRocker.grashofMarginMm).toBeCloseTo(-20, 12);
    expect(tripleRocker.inputFullRotation).toBe(false);
  });

  it('matches R30/A23 exact 100/40/90/70 @ 60 deg reference to <= 1e-9 and verifies nonzero-alpha2 FD parity <= 1e-7', () => {
    const pose = solveFourBarPose(refFourBar, 60 * DEG, 10, 0);
    expect(pose.closureResidualMm).toBeLessThanOrEqual(1e-12);
    expect(pose.singular).toBe(false);
    expect(pose.theta3Rad * RAD_TO_DEG).toBeCloseTo(23.095256209, 8);
    expect(pose.theta4Rad * RAD_TO_DEG).toBeCloseTo(87.718322683, 8);
    expect(pose.jointAMm[0]).toBeCloseTo(20, 12);
    expect(pose.jointAMm[1]).toBeCloseTo(40 * Math.sin(60 * DEG), 12);
    expect(pose.jointBMm[0]).toBeCloseTo(102.786857987, 8);
    expect(pose.jointBMm[1]).toBeCloseTo(69.944502447, 8);
    expect(pose.transmissionAngleDeg).toBeCloseTo(64.623066475, 8);
    expect(pose.omega3RadPerS).toBeCloseTo(-2.287996530, 8);
    expect(pose.omega4RadPerS).toBeCloseTo(3.797809665, 8);
    expect(pose.alpha3RadPerS2).toBeCloseTo(33.612978953, 8);
    expect(pose.alpha4RadPerS2).toBeCloseTo(51.181188176, 8);
    expect(pose.mechanicalAdvantage).toBeCloseTo(2.633096675, 8);

    // Default coupler midpoint check + custom coupler point offset check
    expect(pose.couplerPointMm[0]).toBeCloseTo((pose.jointAMm[0] + pose.jointBMm[0]) / 2, 12);
    expect(pose.couplerPointMm[1]).toBeCloseTo((pose.jointAMm[1] + pose.jointBMm[1]) / 2, 12);
    const customCp = solveFourBarPose({ ...refFourBar, couplerPointRadiusMm: 30, couplerPointAngleRad: Math.PI / 6 }, 60 * DEG, 10, 0);
    expect(customCp.couplerPointMm[0]).toBeCloseTo(pose.jointAMm[0] + 30 * Math.cos(pose.theta3Rad + Math.PI / 6), 12);
    expect(customCp.couplerPointMm[1]).toBeCloseTo(pose.jointAMm[1] + 30 * Math.sin(pose.theta3Rad + Math.PI / 6), 12);

    // Crossed branch produces distinct valid closed pose
    const crossed = solveFourBarPose({ ...refFourBar, branch: 'crossed' }, 60 * DEG, 10, 0);
    expect(crossed.closureResidualMm).toBeLessThanOrEqual(1e-12);
    expect(crossed.theta3Rad).not.toBeCloseTo(pose.theta3Rad, 2);
    expect(crossed.jointBMm[1]).toBeLessThan(0);

    // Nonzero alpha2 = 7 rad/s^2 exact A23 values AND central finite-difference parity <= 1e-7
    const w2 = 10;
    const a2 = 7;
    const poseA2 = solveFourBarPose(refFourBar, 60 * DEG, w2, a2);
    expect(poseA2.alpha3RadPerS2).toBeCloseTo(32.011381382, 8);
    expect(poseA2.alpha4RadPerS2).toBeCloseTo(53.839654941, 8);

    const dt = 1e-6;
    const thPlus = 60 * DEG + w2 * dt + 0.5 * a2 * dt * dt;
    const thMinus = 60 * DEG - w2 * dt + 0.5 * a2 * dt * dt;
    const pPlus = solveFourBarPose(refFourBar, thPlus, w2 + a2 * dt, a2);
    const pMinus = solveFourBarPose(refFourBar, thMinus, w2 - a2 * dt, a2);
    const fdW3 = (pPlus.theta3Rad - pMinus.theta3Rad) / (2 * dt);
    const fdW4 = (pPlus.theta4Rad - pMinus.theta4Rad) / (2 * dt);
    const fdA3 = (pPlus.omega3RadPerS - pMinus.omega3RadPerS) / (2 * dt);
    const fdA4 = (pPlus.omega4RadPerS - pMinus.omega4RadPerS) / (2 * dt);
    expect(Math.abs(poseA2.omega3RadPerS - fdW3)).toBeLessThan(1e-7);
    expect(Math.abs(poseA2.omega4RadPerS - fdW4)).toBeLessThan(1e-7);
    expect(Math.abs(poseA2.alpha3RadPerS2 - fdA3)).toBeLessThan(1e-7);
    expect(Math.abs(poseA2.alpha4RadPerS2 - fdA4)).toBeLessThan(1e-7);

    // Rocker dead-center (omega2 = 0 -> omega4 = 0 -> mechanicalAdvantage = null)
    const zeroW = solveFourBarPose(refFourBar, 60 * DEG, 0, 0);
    expect(zeroW.omega4RadPerS).toBe(0);
    expect(zeroW.mechanicalAdvantage).toBeNull();
  });

  it('Trap M4: catches Grashof low-transmission jamming (29.737902 deg < 40 deg), critical < 25 deg, and change-point singularity with 0 NaN', () => {
    // Reference sweep passes
    const okSweep = sweepFourBarCycle(refFourBar, { omega2RadPerS: 10, stepCount: 72 });
    expect(okSweep.samples).toHaveLength(72);
    expect(okSweep.couplerLocusMm).toHaveLength(72);
    expect(okSweep.minTransmissionAngleDeg).toBeCloseTo(41.752205202, 8);
    expect(okSweep.maxTransmissionAngleDeg).toBeCloseTo(90, 8);
    expect(okSweep.transmissionStatus).toBe('ok');
    expect(okSweep.peakAbsOmega4RadPerS).toBeGreaterThan(3.5);
    expect(okSweep.peakAbsAlpha4RadPerS2).toBeGreaterThan(50);

    // Trap M4: 100/45/80/70 is Grashof (+5 mm) yet mu_min = 29.737902 deg < 40 deg!
    const lowMuSweep = sweepFourBarCycle({ groundMm: 100, crankMm: 45, couplerMm: 80, rockerMm: 70 }, { stepCount: 72 });
    expect(lowMuSweep.classification.linkageClass).toBe('crank-rocker');
    expect(lowMuSweep.minTransmissionAngleDeg).toBeCloseTo(29.737902, 5);
    expect(lowMuSweep.transmissionStatus).toBe('warning-below-40deg');
    expect(lowMuSweep.warnings.some((w) => w.includes('< 40 deg'))).toBe(true);

    // Change-point 100/40/60/80 hits exact toggle at theta2 = pi -> singular: true, 0 NaN/Infinity!
    const cpInput: FourBarLinkageInput = { groundMm: 100, crankMm: 40, couplerMm: 60, rockerMm: 80 };
    const cpAtPi = solveFourBarPose(cpInput, Math.PI, 10, 0);
    expect(cpAtPi.singular).toBe(true);
    expect(cpAtPi.transmissionAngleDeg).toBeCloseTo(0, 8);
    expect(cpAtPi.mechanicalAdvantage).toBeNull();
    expect(Number.isFinite(cpAtPi.omega3RadPerS)).toBe(true);
    expect(Number.isFinite(cpAtPi.alpha4RadPerS2)).toBe(true);

    const cpSweep = sweepFourBarCycle(cpInput, { stepCount: 36 });
    expect(cpSweep.transmissionStatus).toBe('critical-jamming-below-25deg');
    expect(cpSweep.samples.some((s) => s.singular)).toBe(true);
    expect(cpSweep.warnings.some((w) => w.includes('Singular toggle'))).toBe(true);
    for (const s of cpSweep.samples) {
      expect(Number.isFinite(s.omega3RadPerS)).toBe(true);
      expect(Number.isFinite(s.alpha3RadPerS2)).toBe(true);
      expect(Number.isFinite(s.closureResidualMm)).toBe(true);
    }
  });

  it('rejects non-assemblable, invalid, and unreachable 4-bar inputs with typed MechanismError codes', () => {
    const expectCode = (fn: () => unknown, code: string) => {
      try {
        fn();
        expect.fail(`Expected MechanismError(${code})`);
      } catch (err) {
        expect(err).toBeInstanceOf(MechanismError);
        expect((err as MechanismError).code).toBe(code);
      }
    };

    expectCode(() => classifyGrashofFourBar({ groundMm: 0, crankMm: 40, couplerMm: 90, rockerMm: 70 }), 'INVALID_FOUR_BAR_PARAMS');
    expectCode(() => classifyGrashofFourBar({ groundMm: 100, crankMm: -1, couplerMm: 90, rockerMm: 70 }), 'INVALID_FOUR_BAR_PARAMS');
    expectCode(() => classifyGrashofFourBar({ ...refFourBar, couplerPointRadiusMm: -5 }), 'INVALID_FOUR_BAR_PARAMS');
    expectCode(() => classifyGrashofFourBar({ ...refFourBar, couplerPointAngleRad: Number.NaN }), 'INVALID_FOUR_BAR_PARAMS');
    expectCode(() => classifyGrashofFourBar({ groundMm: 300, crankMm: 40, couplerMm: 90, rockerMm: 70 }), 'NON_ASSEMBLABLE_LINKAGE');
    expectCode(() => solveFourBarPose(refFourBar, Number.POSITIVE_INFINITY), 'INVALID_FOUR_BAR_PARAMS');
    expectCode(() => solveFourBarPose({ groundMm: 110, crankMm: 40, couplerMm: 60, rockerMm: 70 }, Math.PI), 'FOUR_BAR_POSITION_UNREACHABLE');
    expectCode(() => sweepFourBarCycle({ groundMm: 100, crankMm: 70, couplerMm: 90, rockerMm: 40 }), 'FOUR_BAR_POSITION_UNREACHABLE');
    expectCode(() => sweepFourBarCycle(refFourBar, { stepCount: 6 }), 'INVALID_FOUR_BAR_PARAMS');
    expectCode(() => sweepFourBarCycle(refFourBar, { stepCount: 1000 }), 'INVALID_FOUR_BAR_PARAMS');
  });
});

describe('EQ-ASSY-006 — Offset Crank-Slider Kinematics (Trap M5)', () => {
  const refSlider = { crankRadiusMm: 30, rodLengthMm: 100, offsetMm: 20 };

  it('matches R30/A23 exact offset stroke, dead centers, quick-return ratio, pose @ 45 deg, and nonzero-alpha2 FD parity <= 1e-6', () => {
    const sweep = sweepCrankSliderCycle(refSlider, { omega2RadPerS: 20, stepCount: 72 });
    expect(sweep.rodRatioLambda).toBeCloseTo(0.3, 12);
    expect(sweep.xMaxMm).toBeCloseTo(128.452325787, 8);
    expect(sweep.xMinMm).toBeCloseTo(67.082039325, 8);
    expect(sweep.strokeMm).toBeCloseTo(61.370286462, 8);
    expect(sweep.naiveInlineStrokeMm).toBe(60);
    expect(sweep.strokeDeltaOverInlineMm).toBeCloseTo(1.370286462, 8);
    expect(sweep.extendedDeadCenterDeg).toBeCloseTo(8.849883098, 8);
    expect(sweep.retractedDeadCenterDeg).toBeCloseTo(196.601549599, 8);
    expect(sweep.quickReturnRatio).toBeCloseTo(1.090005707, 8);
    expect(sweep.maxAbsRodAngleDeg).toBeCloseTo(30, 8);
    expect(sweep.samples).toHaveLength(72);
    expect(sweep.warnings.some((w) => w.includes('Q_R='))).toBe(true);

    // Pose at 45 deg, omega2 = 20, alpha2 = 0
    const pose45 = solveCrankSliderPose(refSlider, 45 * DEG, 20, 0);
    expect(pose45.sliderPositionMm).toBeCloseTo(121.205843852, 8);
    expect(pose45.rodAngleRad * RAD_TO_DEG).toBeCloseTo(0.695131419, 8);
    expect(pose45.sliderVelocityMmPerS).toBeCloseTo(-429.411633809, 8);
    expect(pose45.sliderAccelMmPerS2).toBeCloseTo(-10182.727548322, 8);
    expect(pose45.crankPinMm[0]).toBeCloseTo(30 * Math.cos(45 * DEG), 12);
    expect(pose45.crankPinMm[1]).toBeCloseTo(30 * Math.sin(45 * DEG), 12);
    expect(pose45.sliderPinMm).toEqual([pose45.sliderPositionMm, 20]);

    // Dead-center exact positions match xMax / xMin
    const extPose = solveCrankSliderPose(refSlider, sweep.extendedDeadCenterDeg * DEG, 20, 0);
    const retPose = solveCrankSliderPose(refSlider, sweep.retractedDeadCenterDeg * DEG, 20, 0);
    expect(extPose.sliderPositionMm).toBeCloseTo(sweep.xMaxMm, 12);
    expect(retPose.sliderPositionMm).toBeCloseTo(sweep.xMinMm, 12);
    expect(Math.abs(extPose.sliderVelocityMmPerS)).toBeLessThan(1e-10);
    expect(Math.abs(retPose.sliderVelocityMmPerS)).toBeLessThan(1e-10);

    // Nonzero alpha2 = 13 rad/s^2 central finite-difference parity <= 1e-6
    const w2 = 20;
    const a2 = 13;
    const poseA2 = solveCrankSliderPose(refSlider, 45 * DEG, w2, a2);
    const dt = 1e-6;
    const pPlus = solveCrankSliderPose(refSlider, 45 * DEG + w2 * dt + 0.5 * a2 * dt * dt, w2 + a2 * dt, a2);
    const pMinus = solveCrankSliderPose(refSlider, 45 * DEG - w2 * dt + 0.5 * a2 * dt * dt, w2 - a2 * dt, a2);
    expect(Math.abs(poseA2.sliderVelocityMmPerS - (pPlus.sliderPositionMm - pMinus.sliderPositionMm) / (2 * dt))).toBeLessThan(1e-6);
    expect(Math.abs(poseA2.sliderAccelMmPerS2 - (pPlus.sliderVelocityMmPerS - pMinus.sliderVelocityMmPerS) / (2 * dt))).toBeLessThan(1e-6);

    // Inline slider (e = 0) has S = 2r, Q_R = 1, and negative offset wraps extendedDeadCenterDeg into [0, 360)
    const inlineSweep = sweepCrankSliderCycle({ crankRadiusMm: 40, rodLengthMm: 100 });
    expect(inlineSweep.strokeMm).toBeCloseTo(80, 12);
    expect(inlineSweep.strokeDeltaOverInlineMm).toBeCloseTo(0, 12);
    expect(inlineSweep.quickReturnRatio).toBeCloseTo(1, 12);
    expect(inlineSweep.warnings.some((w) => w.includes('High rod ratio'))).toBe(true);

    const negOffsetSweep = sweepCrankSliderCycle({ crankRadiusMm: 30, rodLengthMm: 100, offsetMm: -20 });
    expect(negOffsetSweep.strokeMm).toBeCloseTo(61.370286462, 8);
    expect(negOffsetSweep.quickReturnRatio).toBeCloseTo(1.090005707, 8);
    expect(negOffsetSweep.extendedDeadCenterDeg).toBeGreaterThan(350);
  });

  it('Trap M5: throws MechanismError(CRANK_SLIDER_LOCKUP) when |e| + r >= l and rejects invalid params', () => {
    const expectCode = (fn: () => unknown, code: string) => {
      try {
        fn();
        expect.fail(`Expected MechanismError(${code})`);
      } catch (err) {
        expect(err).toBeInstanceOf(MechanismError);
        expect((err as MechanismError).code).toBe(code);
      }
    };

    expectCode(() => solveCrankSliderPose({ crankRadiusMm: 30, rodLengthMm: 100, offsetMm: 70 }, 0), 'CRANK_SLIDER_LOCKUP');
    expectCode(() => sweepCrankSliderCycle({ crankRadiusMm: 30, rodLengthMm: 100, offsetMm: -75 }), 'CRANK_SLIDER_LOCKUP');
    expectCode(() => solveCrankSliderPose({ crankRadiusMm: 0, rodLengthMm: 100 }, 0), 'INVALID_CRANK_SLIDER_PARAMS');
    expectCode(() => solveCrankSliderPose({ crankRadiusMm: 30, rodLengthMm: -10 }, 0), 'INVALID_CRANK_SLIDER_PARAMS');
    expectCode(() => solveCrankSliderPose({ crankRadiusMm: 30, rodLengthMm: 100, offsetMm: Number.NaN }, 0), 'INVALID_CRANK_SLIDER_PARAMS');
    expectCode(() => sweepCrankSliderCycle(refSlider, { stepCount: 5 }), 'INVALID_CRANK_SLIDER_PARAMS');
  });
});

describe('EQ-ASSY-006 — Radial Disc Cam-Follower Synthesis (Trap M6 + Hamilton Reconciliation #1)', () => {
  const makeCam = (law: 'cycloidal' | 'harmonic' | 'poly345', offsetMm = 0, sampleCount = 180): RadialCamInput => ({
    baseRadiusMm: 40,
    rollerRadiusMm: 10,
    offsetMm,
    omegaRadPerS: 10,
    sampleCount,
    segments: [
      { law, spanDeg: 120, liftDeltaMm: 20 },
      { law: 'dwell', spanDeg: 60, liftDeltaMm: 0 },
      { law, spanDeg: 120, liftDeltaMm: -20 },
      { law: 'dwell', spanDeg: 60, liftDeltaMm: 0 },
    ],
  });

  it('verifies cycloidal, harmonic, poly345, and dwell motion laws with exact derivatives', () => {
    const beta = 120 * DEG;
    const cycMid = evaluateRadialCamMotionLaw('cycloidal', 0.5, 20, beta);
    expect(cycMid.s).toBeCloseTo(10, 12);
    expect(cycMid.dsDTheta).toBeCloseTo(19.098593171, 8);
    expect(cycMid.d2sDTheta2).toBeCloseTo(0, 10);
    expect(cycMid.d3sDTheta3).toBeLessThan(0);

    const shmStart = evaluateRadialCamMotionLaw('harmonic', 0, 20, beta);
    const shmMid = evaluateRadialCamMotionLaw('harmonic', 0.5, 20, beta);
    expect(shmStart.s).toBeCloseTo(0, 12);
    expect(shmMid.s).toBeCloseTo(10, 12);
    expect(shmMid.d3sDTheta3).toBeLessThan(0);

    const p345Mid = evaluateRadialCamMotionLaw('poly345', 0.5, 20, beta);
    expect(p345Mid.s).toBeCloseTo(10, 12);
    expect(p345Mid.dsDTheta).toBeCloseTo((20 / beta) * 1.875, 10);
    expect(p345Mid.d2sDTheta2).toBeCloseTo(0, 10);

    const dwell = evaluateRadialCamMotionLaw('dwell', 0.5, 0, beta);
    expect(dwell).toEqual({ s: 0, dsDTheta: 0, d2sDTheta2: 0, d3sDTheta3: 0 });
  });

  it('matches R30/A23 exact extrema <= 1e-6 on default 180-pt grid via decoupled fine sub-grid (Hamilton Reconciliation #1)', () => {
    const cyc = synthesizeRadialDiscCam(makeCam('cycloidal'));
    expect(cyc.primeRadiusMm).toBe(50);
    expect(cyc.maxLiftMm).toBeCloseTo(20, 10);
    expect(cyc.samples).toHaveLength(180);
    expect(cyc.pitchCurvePointsMm).toHaveLength(180);
    expect(cyc.camProfilePointsMm).toHaveLength(180);
    expect(cyc.maxAbsPressureAngleDeg).toBeCloseTo(17.846592, 5);
    expect(cyc.minConvexPitchRadiusMm).toBeCloseTo(47.774146, 5);
    expect(cyc.minConvexCamRadiusMm).toBeCloseTo(37.774146, 5);
    expect(cyc.hasUndercutOrCusp).toBe(false);
    expect(cyc.exceedsPressureAngleLimit).toBe(false);
    expect(cyc.passed).toBe(true);
    expect(cyc.warnings).toHaveLength(0);

    // Verify exact dwell circle radius: |p_pitch| = Rp = 50, |p_cam| = Rb = 40 to <= 1e-9 mm
    const dwellSample = cyc.samples[cyc.samples.length - 1]!;
    expect(Math.hypot(dwellSample.pitchPointMm[0], dwellSample.pitchPointMm[1])).toBeCloseTo(50, 9);
    expect(Math.hypot(dwellSample.camProfilePointMm[0], dwellSample.camProfilePointMm[1])).toBeCloseTo(40, 9);

    const shm = synthesizeRadialDiscCam(makeCam('harmonic'));
    expect(shm.maxAbsPressureAngleDeg).toBeCloseTo(14.227318, 5);
    expect(shm.minConvexPitchRadiusMm).toBeCloseTo(52.972973, 5);
    expect(shm.minConvexCamRadiusMm).toBeCloseTo(42.972973, 5);
    expect(shm.passed).toBe(true);

    // poly345 proves Hamilton Reconciliation #1: default sampleCount=180 STILL hits exact 16.811156 deg / 49.368957 mm!
    const p345 = synthesizeRadialDiscCam(makeCam('poly345', 0, 180));
    expect(p345.maxAbsPressureAngleDeg).toBeCloseTo(16.811156, 5);
    expect(p345.minConvexPitchRadiusMm).toBeCloseTo(49.368957, 5);
    expect(p345.minConvexCamRadiusMm).toBeCloseTo(39.368957, 5);
    expect(p345.passed).toBe(true);
  });

  it('verifies offset e = +8 mm curvature exactness, dwell radius, and rise-vs-return pressure angle asymmetry (Reconciliation #1)', () => {
    const offsetCam = synthesizeRadialDiscCam(makeCam('cycloidal', 8, 360));
    // u = 0.35 of 120 deg rise => theta = 42 deg => sample index 42
    const pt42 = offsetCam.samples[42]!;
    expect(pt42.thetaDeg).toBeCloseTo(42, 12);
    expect(pt42.pressureAngleDeg).toBeCloseTo(7.585721, 5);
    expect(pt42.pitchRadiusOfCurvatureMm).toBeCloseTo(88.442635, 5);

    // Dwell check with offset e = +8 mm: |p_pitch| = 50, |p_cam| = 40 to <= 1e-9 mm
    const dwellPt = offsetCam.samples[330]!;
    expect(Math.hypot(dwellPt.pitchPointMm[0], dwellPt.pitchPointMm[1])).toBeCloseTo(50, 9);
    expect(Math.hypot(dwellPt.camProfilePointMm[0], dwellPt.camProfilePointMm[1])).toBeCloseTo(40, 9);

    // Rise max |alpha| drops 17.85 -> 10.661122 deg while return max |alpha| rises to 24.900131 deg!
    const offsetFine = synthesizeRadialDiscCam(makeCam('cycloidal', 8, 720));
    const riseMax = Math.max(...offsetFine.samples.slice(0, 241).map((s) => Math.abs(s.pressureAngleDeg)));
    expect(riseMax).toBeCloseTo(10.661122, 3);
    expect(offsetCam.maxAbsPressureAngleDeg).toBeCloseTo(24.900131, 5);
    // Symmetric negative offset e = -8 mm produces identical global max |alpha| = 24.900131 deg (on rise)
    const negOffsetCam = synthesizeRadialDiscCam(makeCam('cycloidal', -8, 180));
    expect(negOffsetCam.maxAbsPressureAngleDeg).toBeCloseTo(24.900131, 5);
  });

  it('Trap M6: detects true convex-nose undercut/cusp (rho_cam = -2.004599 mm < 0) and > 30 deg pressure angle', () => {
    const undercutCam = synthesizeRadialDiscCam({
      baseRadiusMm: 18,
      rollerRadiusMm: 14,
      offsetMm: 0,
      omegaRadPerS: 10,
      sampleCount: 180,
      segments: [
        { law: 'cycloidal', spanDeg: 45, liftDeltaMm: 20 },
        { law: 'dwell', spanDeg: 90, liftDeltaMm: 0 },
        { law: 'cycloidal', spanDeg: 135, liftDeltaMm: -20 },
        { law: 'dwell', spanDeg: 90, liftDeltaMm: 0 },
      ],
    });
    expect(undercutCam.primeRadiusMm).toBe(32);
    expect(undercutCam.maxAbsPressureAngleDeg).toBeCloseTo(51.151272, 5);
    expect(undercutCam.minConvexPitchRadiusMm).toBeCloseTo(11.995401, 5);
    expect(undercutCam.minConvexCamRadiusMm).toBeCloseTo(-2.004599, 5);
    expect(undercutCam.hasUndercutOrCusp).toBe(true);
    expect(undercutCam.exceedsPressureAngleLimit).toBe(true);
    expect(undercutCam.passed).toBe(false);
    expect(undercutCam.warnings.some((w) => w.includes('undercut/cusp'))).toBe(true);
    expect(undercutCam.warnings.some((w) => w.includes('30 deg'))).toBe(true);
  });

  it('validates cam inputs, rejects invalid schedules/offsets, and exposes frozen reference-default presets', () => {
    const expectCode = (fn: () => unknown) => {
      try {
        fn();
        expect.fail('Expected INVALID_CAM_PARAMS');
      } catch (err) {
        expect(err).toBeInstanceOf(MechanismError);
        expect((err as MechanismError).code).toBe('INVALID_CAM_PARAMS');
      }
    };

    expectCode(() => evaluateRadialCamMotionLaw('cycloidal', -0.1, 20, 1));
    expectCode(() => evaluateRadialCamMotionLaw('cycloidal', 1.1, 20, 1));
    expectCode(() => evaluateRadialCamMotionLaw('cycloidal', 0.5, 20, 0));
    expectCode(() => synthesizeRadialDiscCam({ ...makeCam('cycloidal'), baseRadiusMm: 0 }));
    expectCode(() => synthesizeRadialDiscCam({ ...makeCam('cycloidal'), rollerRadiusMm: -1 }));
    expectCode(() => synthesizeRadialDiscCam({ ...makeCam('cycloidal'), offsetMm: 50 }));
    expectCode(() => synthesizeRadialDiscCam({ ...makeCam('cycloidal'), sampleCount: 12 }));
    expectCode(() => synthesizeRadialDiscCam({ ...makeCam('cycloidal'), segments: [] }));
    expectCode(() =>
      synthesizeRadialDiscCam({
        ...makeCam('cycloidal'),
        segments: [{ law: 'dwell', spanDeg: 360, liftDeltaMm: 5 }],
      }),
    );
    expectCode(() =>
      synthesizeRadialDiscCam({
        ...makeCam('cycloidal'),
        segments: [{ law: 'cycloidal', spanDeg: 180, liftDeltaMm: 20 }],
      }),
    );
    expectCode(() =>
      synthesizeRadialDiscCam({
        ...makeCam('cycloidal'),
        segments: [
          { law: 'cycloidal', spanDeg: 180, liftDeltaMm: 20 },
          { law: 'cycloidal', spanDeg: 180, liftDeltaMm: -10 },
        ],
      }),
    );
    expectCode(() =>
      synthesizeRadialDiscCam({
        ...makeCam('cycloidal'),
        segments: [
          { law: 'cycloidal', spanDeg: 180, liftDeltaMm: -10 },
          { law: 'cycloidal', spanDeg: 180, liftDeltaMm: 10 },
        ],
      }),
    );

    // All-dwell cam fallback & pressure-angle-only failure (no undercut) to test passed conjunction
    const allDwell = synthesizeRadialDiscCam({
      baseRadiusMm: 40,
      rollerRadiusMm: 10,
      offsetMm: 0,
      omegaRadPerS: 10,
      sampleCount: 36,
      segments: [{ law: 'dwell', spanDeg: 360, liftDeltaMm: 0 }],
    });
    expect(allDwell.minConvexPitchRadiusMm).toBe(50);
    expect(allDwell.minConvexCamRadiusMm).toBe(40);
    expect(allDwell.hasUndercutOrCusp).toBe(false);
    expect(allDwell.passed).toBe(true);

    // High pressure angle (> 30 deg) with small roller (rf = 2 mm) -> no undercut, exceedsPressureAngleLimit = true -> passed = false
    const alphaOnlyFail = synthesizeRadialDiscCam({
      baseRadiusMm: 30,
      rollerRadiusMm: 2,
      offsetMm: 0,
      omegaRadPerS: 10,
      sampleCount: 180,
      segments: [
        { law: 'cycloidal', spanDeg: 60, liftDeltaMm: 25 },
        { law: 'dwell', spanDeg: 60, liftDeltaMm: 0 },
        { law: 'cycloidal', spanDeg: 180, liftDeltaMm: -25 },
        { law: 'dwell', spanDeg: 60, liftDeltaMm: 0 },
      ],
    });
    expect(alphaOnlyFail.hasUndercutOrCusp).toBe(false);
    expect(alphaOnlyFail.exceedsPressureAngleLimit).toBe(true);
    expect(alphaOnlyFail.passed).toBe(false);

    // Presets smoke, labels & sourceTag check
    expect(Object.keys(PLANAR_MECHANISM_PRESETS)).toEqual([
      'grashof-crank-rocker',
      'offset-crank-slider',
      'radial-disc-cam',
    ]);
    for (const preset of Object.values(PLANAR_MECHANISM_PRESETS)) {
      expect(preset.sourceTag).toBe('reference-default');
      expect(preset.label.length).toBeGreaterThan(5);
      expect(classifyGrashofFourBar(preset.fourBar).linkageClass).toBe('crank-rocker');
      expect(sweepCrankSliderCycle(preset.crankSlider).strokeMm).toBeCloseTo(61.370286462, 8);
      expect(synthesizeRadialDiscCam(preset.radialCam).passed).toBe(true);
    }
  });
});
