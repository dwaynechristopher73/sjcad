import { describe, expect, it } from 'vitest';
import {
  BOLT_LUBRICATION_CATALOG,
  BOLT_PROPERTY_CLASS_CATALOG,
  CLAMPED_MEMBER_MATERIAL_CATALOG,
  MechanismError,
  PARALLEL_KEY_CATALOG,
  SHAFT_MATERIAL_CATALOG,
  buildMachineryMechanismsBenchReport,
  computeFrustumMemberStiffnessNPerMm,
  computeMetricTensileStressAreaMm2,
  evaluateBoltedJoint,
  evaluateShaftKeyway,
  renderMachineryBenchMarkdown,
  selectParallelKeyForShaft,
  serializeMachineryBenchJson,
  type BoltedJointInput,
  type ShaftKeywayInput,
} from '../../src/mechanisms/index.js';

function expectMechanismError(fn: () => unknown, code: string): void {
  try {
    fn();
    expect.fail(`Expected MechanismError(${code})`);
  } catch (err) {
    expect(err).toBeInstanceOf(MechanismError);
    const mErr = err as MechanismError;
    expect(mErr.code).toBe(code);
    expect(mErr.message.length).toBeGreaterThan(5);
  }
}

describe('EQ-ASSY-007 — Bolted Joint Mechanics (Trap M7, Trap M8 & Hamilton Reconciliation #2)', () => {
  const refBolt: BoltedJointInput = {
    nominalDiameterMm: 10,
    pitchMm: 1.5,
    propertyClass: '10.9',
    gripLengthMm: 30,
    unthreadedGripLengthMm: 15,
    washerBearingDiameterMm: 15,
    memberMaterial: 'steel-1018',
    preloadFractionOfProof: 0.75,
    lubrication: 'dry-black-oxide',
    externalTensileLoadN: 20000,
  };

  it('matches R30/A23 exact M10x1.5 Class 10.9 reference to <= 1e-6 (incl. two-frusta series km & multi-layer stacks)', () => {
    expect(computeMetricTensileStressAreaMm2(10, 1.5)).toBeCloseTo(57.989597, 5);
    expect(computeFrustumMemberStiffnessNPerMm(207000, 10, 15, 15)).toBeCloseTo(3871994.455, 2);

    const res = evaluateBoltedJoint(refBolt);
    expect(res.sourceTag).toBe('reference-default');
    expect(res.tensileStressAreaMm2).toBeCloseTo(57.989597, 5);
    expect(res.nominalShankAreaMm2).toBeCloseTo(78.539816, 5);
    expect(res.boltStiffnessNPerMm).toBeCloseTo(460354.968, 2);
    expect(res.memberStiffnessNPerMm).toBeCloseTo(1935997.227, 2);
    expect(res.jointStiffnessFactorC).toBeCloseTo(0.192106556, 8);
    expect(res.proofLoadN).toBeCloseTo(48131.365, 2);
    expect(res.targetPreloadN).toBeCloseTo(36098.524, 2);
    expect(res.actualPreloadN).toBeCloseTo(36098.524, 2);
    expect(res.proofUtilizationPct).toBeCloseTo(75.0, 8);
    expect(res.drySpecTorqueNm).toBeCloseTo(72.197048, 5);
    expect(res.recommendedTorqueNm).toBeCloseTo(72.197048, 5);
    expect(res.appliedTorqueNm).toBeCloseTo(72.197048, 5);
    expect(res.boltTensionUnderLoadN).toBeCloseTo(39940.655, 2);
    expect(res.remainingClampForceN).toBeCloseTo(19940.655, 2);
    expect(res.separationSafetyFactorN0).toBeCloseTo(2.234114, 5);
    expect(res.proofSafetyFactorNp).toBeCloseTo(1.205072, 5);
    expect(res.overloadFactorNl).toBeCloseTo(3.131814, 5);
    expect(res.preloadStressMpa).toBeCloseTo(622.5, 5);
    expect(res.alternatingStressMpa).toBeCloseTo(33.127762, 5);
    expect(res.meanStressMpa).toBeCloseTo(655.627762, 5);
    expect(res.goodmanFatigueFactor).toBeCloseTo(1.698537, 5);
    expect(res.soderbergFatigueFactor).toBeCloseTo(1.408916, 5);
    expect(res.preloadStatus).toBe('ok');
    expect(res.separationStatus).toBe('clamped');
    expect(res.threadStripStatus).toBe('not-applicable');
    expect(res.minThreadEngagementMm).toBeNull();
    expect(res.threadStrippingSafetyFactor).toBeNull();
    expect(res.passed).toBe(true);
    expect(res.warnings).toHaveLength(0);

    // Default optional params (empty clampedLayers falls back to gripLengthMm, default unthreadedGripLengthMm = L/2, Dw = 1.5*d)
    const withEmptyLayers = evaluateBoltedJoint({
      nominalDiameterMm: 10,
      pitchMm: 1.5,
      propertyClass: '10.9',
      gripLengthMm: 30,
      memberMaterial: 'steel-1018',
      clampedLayers: [],
      lubrication: 'dry-black-oxide',
      externalTensileLoadN: 20000,
    });
    expect(withEmptyLayers.memberStiffnessNPerMm).toBeCloseTo(res.memberStiffnessNPerMm, 5);
    expect(withEmptyLayers.boltStiffnessNPerMm).toBeCloseTo(res.boltStiffnessNPerMm, 5);

    // Multi-layer homogeneous parity: single 30mm straddling midplane, 15+15mm, and 6+18+6mm (straddling midplane with z > 0)
    const multiSingle = evaluateBoltedJoint({ ...refBolt, clampedLayers: [{ thicknessMm: 30, elasticModulusMpa: 207000 }] });
    const multiSplit = evaluateBoltedJoint({
      ...refBolt,
      clampedLayers: [
        { thicknessMm: 15, elasticModulusMpa: 207000 },
        { thicknessMm: 15, elasticModulusMpa: 207000 },
      ],
    });
    const multiThree = evaluateBoltedJoint({
      ...refBolt,
      clampedLayers: [
        { thicknessMm: 6, elasticModulusMpa: 207000 },
        { thicknessMm: 18, elasticModulusMpa: 207000 },
        { thicknessMm: 6, elasticModulusMpa: 207000 },
      ],
    });
    expect(multiSingle.memberStiffnessNPerMm).toBeCloseTo(res.memberStiffnessNPerMm, 5);
    expect(multiSplit.memberStiffnessNPerMm).toBeCloseTo(res.memberStiffnessNPerMm, 5);
    expect(multiThree.memberStiffnessNPerMm).toBeCloseTo(res.memberStiffnessNPerMm, 5);

    // Heterogeneous asymmetric stack (5mm steel + 20mm aluminum + 5mm cast iron) matches exact series frusta
    const tan30 = Math.tan(Math.PI / 6);
    const k1 = computeFrustumMemberStiffnessNPerMm(207000, 10, 15, 5);
    const k2a = computeFrustumMemberStiffnessNPerMm(68900, 10, 15 + 2 * 5 * tan30, 10);
    const k2b = computeFrustumMemberStiffnessNPerMm(68900, 10, 15 + 2 * 5 * tan30, 10);
    const k3 = computeFrustumMemberStiffnessNPerMm(100000, 10, 15, 5);
    const expectedKm = 1 / (1 / k1 + 1 / k2a + 1 / k2b + 1 / k3);
    const hetero = evaluateBoltedJoint({
      ...refBolt,
      clampedLayers: [
        { thicknessMm: 5, elasticModulusMpa: 207000 },
        { thicknessMm: 20, elasticModulusMpa: 68900 },
        { thicknessMm: 5, elasticModulusMpa: 100000 },
      ],
    });
    expect(hetero.memberStiffnessNPerMm).toBeCloseTo(expectedKm, 4);
    expect(hetero.jointStiffnessFactorC).toBeGreaterThan(res.jointStiffnessFactorC);

    // Fully threaded grip (ld = 0) and fully unthreaded grip (ld = 30) boundaries
    const allThreaded = evaluateBoltedJoint({ ...refBolt, unthreadedGripLengthMm: 0 });
    const allUnthreaded = evaluateBoltedJoint({ ...refBolt, unthreadedGripLengthMm: 30 });
    expect(allUnthreaded.boltStiffnessNPerMm).toBeGreaterThan(allThreaded.boltStiffnessNPerMm);
  });

  it('Trap M7 & Reconciliation #2: flags dry torque on moly bolt (125% F_p over-yield), non-negative fatigue clamp, boundary conditions & P = 0 guard', () => {
    const molyProper = evaluateBoltedJoint({ ...refBolt, lubrication: 'moly-anti-seize' });
    expect(molyProper.recommendedTorqueNm).toBeCloseTo(43.318229, 5);
    expect(molyProper.drySpecTorqueNm).toBeCloseTo(72.197048, 5);
    expect(molyProper.passed).toBe(true);

    // Trap M7: apply dry spec torque (72.197048 N*m) to moly-lubricated bolt (K = 0.12)
    const trapM7 = evaluateBoltedJoint({
      ...refBolt,
      lubrication: 'moly-anti-seize',
      appliedTorqueNm: molyProper.drySpecTorqueNm,
    });
    expect(trapM7.actualPreloadN).toBeCloseTo(60164.207, 2);
    expect(trapM7.proofUtilizationPct).toBeCloseTo(125.0, 6);
    expect(trapM7.preloadStatus).toBe('over-yield-trap');
    expect(trapM7.passed).toBe(false);
    // Binding Hamilton Reconciliation #2: sigma_i = 1037.5 > Sy = 940 -> clamped to 0 (NEVER -0.432659!)
    expect(trapM7.soderbergFatigueFactor).toBe(0);
    expect(trapM7.goodmanFatigueFactor).toBeGreaterThan(0);
    expect(trapM7.overloadFactorNl).toBe(0);
    expect(trapM7.warnings.some((w) => w.includes('Over-yield'))).toBe(true);

    // Exact boundary preload fractions: 0.50 (50% ok) and 1.00 (100% ok)
    const at50 = evaluateBoltedJoint({ ...refBolt, preloadFractionOfProof: 0.5, externalTensileLoadN: 5000 });
    expect(at50.preloadStatus).toBe('ok');
    expect(at50.passed).toBe(true);
    const at100 = evaluateBoltedJoint({ ...refBolt, preloadFractionOfProof: 1.0, externalTensileLoadN: 0 });
    expect(at100.preloadStatus).toBe('ok');
    expect(at100.overloadFactorNl).toBe(0);
    expect(at100.passed).toBe(true);

    // Only proofSafetyFactorNp fails (preload ok, clamped, Goodman ok, but Fb > Fp)
    const proofOnlyFail = evaluateBoltedJoint({
      ...refBolt,
      preloadFractionOfProof: 0.99,
      externalTensileLoadN: 10000,
    });
    expect(proofOnlyFail.preloadStatus).toBe('ok');
    expect(proofOnlyFail.separationStatus).toBe('clamped');
    expect(proofOnlyFail.proofSafetyFactorNp).toBeLessThan(1);
    expect(proofOnlyFail.goodmanFatigueFactor).toBeGreaterThan(1);
    expect(proofOnlyFail.passed).toBe(false);
    expect(proofOnlyFail.warnings.some((w) => w.includes('proof strength'))).toBe(true);

    // Only Goodman fatigue fails (preload ok, clamped, proof ok, high alternating load on softer member)
    const fatigueOnlyFail = evaluateBoltedJoint({
      ...refBolt,
      propertyClass: '8.8',
      memberMaterial: 'aluminum-6061-t6',
      preloadFractionOfProof: 0.65,
      externalTensileLoadN: 26000,
    });
    expect(fatigueOnlyFail.preloadStatus).toBe('ok');
    expect(fatigueOnlyFail.separationStatus).toBe('clamped');
    expect(fatigueOnlyFail.proofSafetyFactorNp).toBeGreaterThanOrEqual(1);
    expect(fatigueOnlyFail.goodmanFatigueFactor).toBeLessThan(1);
    expect(fatigueOnlyFail.passed).toBe(false);
    expect(fatigueOnlyFail.warnings.some((w) => w.includes('Goodman'))).toBe(true);

    // Exact joint separation boundary (remainingClampForceN === 0 -> joint-separated)
    const sepLoad = molyProper.actualPreloadN / (1 - molyProper.jointStiffnessFactorC);
    const exactSep = evaluateBoltedJoint({ ...refBolt, externalTensileLoadN: sepLoad });
    expect(exactSep.remainingClampForceN).toBeCloseTo(0, 8);
    expect(exactSep.separationStatus).toBe('joint-separated');
    expect(exactSep.passed).toBe(false);
    expect(exactSep.warnings.some((w) => w.includes('separates'))).toBe(true);

    // Under-preloaded + stainless galling warning
    const lowPreload = evaluateBoltedJoint({
      ...refBolt,
      lubrication: 'stainless-dry-galling-risk',
      preloadFractionOfProof: 0.3,
      externalTensileLoadN: 1000,
    });
    expect(lowPreload.preloadStatus).toBe('under-preloaded');
    expect(lowPreload.separationStatus).toBe('clamped');
    expect(lowPreload.passed).toBe(false);
    expect(lowPreload.warnings.some((w) => w.includes('galling'))).toBe(true);
    expect(lowPreload.warnings.some((w) => w.includes('Under-preloaded'))).toBe(true);

    // Binding Hamilton Reconciliation #2: P === 0 division-by-zero & exact Sy/Sut boundaries
    const zeroLoad = evaluateBoltedJoint({ ...refBolt, externalTensileLoadN: 0 });
    expect(zeroLoad.separationSafetyFactorN0).toBe(Number.POSITIVE_INFINITY);
    expect(zeroLoad.overloadFactorNl).toBe(Number.POSITIVE_INFINITY);
    expect(zeroLoad.goodmanFatigueFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroLoad.soderbergFatigueFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroLoad.passed).toBe(true);

    const exactYieldTorque = (0.12 * (940 * molyProper.tensileStressAreaMm2) * 10) / 1000;
    const atSyP0 = evaluateBoltedJoint({ ...refBolt, lubrication: 'moly-anti-seize', appliedTorqueNm: exactYieldTorque, externalTensileLoadN: 0 });
    expect(atSyP0.soderbergFatigueFactor).toBe(0);
    expect(atSyP0.goodmanFatigueFactor).toBe(Number.POSITIVE_INFINITY);

    const exactUltTorque = (0.12 * (1040 * molyProper.tensileStressAreaMm2) * 10) / 1000;
    const atSutP0 = evaluateBoltedJoint({ ...refBolt, lubrication: 'moly-anti-seize', appliedTorqueNm: exactUltTorque, externalTensileLoadN: 0 });
    expect(atSutP0.goodmanFatigueFactor).toBe(0);
    expect(atSutP0.soderbergFatigueFactor).toBe(0);
  });

  it('Trap M8: computes exact tapped-hole thread stripping engagement in 6061-T6, 1018, and 4140 including exact SF = 1.0 boundary', () => {
    const al1D = evaluateBoltedJoint({
      ...refBolt,
      tappedHostMaterial: 'aluminum-6061-t6',
      threadEngagementLengthMm: 10,
    });
    expect(al1D.minThreadEngagementMm).toBeCloseTo(14.301159, 5);
    expect(al1D.threadStrippingSafetyFactor).toBeCloseTo(0.699244, 5);
    expect(al1D.threadStripStatus).toBe('stripping-risk');
    expect(al1D.passed).toBe(false);
    expect(al1D.warnings.some((w) => w.includes('stripping'))).toBe(true);

    // Exact boundary SF === 1.0 -> ok
    const alExact = evaluateBoltedJoint({
      ...refBolt,
      tappedHostMaterial: 'aluminum-6061-t6',
      threadEngagementLengthMm: al1D.minThreadEngagementMm!,
    });
    expect(alExact.threadStrippingSafetyFactor).toBeCloseTo(1.0, 10);
    expect(alExact.threadStripStatus).toBe('ok');
    expect(alExact.passed).toBe(true);

    const steel1018 = evaluateBoltedJoint({ ...refBolt, tappedHostMaterial: 'steel-1018' });
    expect(steel1018.minThreadEngagementMm).toBeCloseTo(10.075816, 5);
    expect(steel1018.threadStrippingSafetyFactor).toBeNull();
    expect(steel1018.threadStripStatus).toBe('not-applicable');

    const steel4140 = evaluateBoltedJoint({ ...refBolt, tappedHostMaterial: 'steel-4140' });
    expect(steel4140.minThreadEngagementMm).toBeCloseTo(5.215717, 5);
  });

  it('rejects invalid bolted-joint inputs with MechanismError(INVALID_BOLTED_JOINT_PARAMS)', () => {
    expectMechanismError(() => computeMetricTensileStressAreaMm2(0, 1.5), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => computeMetricTensileStressAreaMm2(10, 0), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => computeMetricTensileStressAreaMm2(10, 10 / 0.938194), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => computeFrustumMemberStiffnessNPerMm(0, 10, 15, 15), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => computeFrustumMemberStiffnessNPerMm(207000, 0, 15, 15), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => computeFrustumMemberStiffnessNPerMm(207000, 10, 0, 15), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => computeFrustumMemberStiffnessNPerMm(207000, 10, 10, 15), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => computeFrustumMemberStiffnessNPerMm(207000, 10, 15, 0), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, gripLengthMm: 0 }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, unthreadedGripLengthMm: -0.1 }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, unthreadedGripLengthMm: 35 }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, unthreadedGripLengthMm: Number.NaN }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, washerBearingDiameterMm: 10 }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, washerBearingDiameterMm: Number.NaN }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, preloadFractionOfProof: 0 }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, preloadFractionOfProof: 1.2 }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, preloadFractionOfProof: Number.NaN }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, appliedTorqueNm: 0 }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, externalTensileLoadN: -10 }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, clampedLayers: [{ thicknessMm: 0, elasticModulusMpa: 207000 }] }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, clampedLayers: [{ thicknessMm: 10, elasticModulusMpa: 0 }] }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, tappedHostMaterial: 'aluminum-6061-t6', threadEngagementLengthMm: 0 }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, propertyClass: '99.9' as never }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, lubrication: 'butter' as never }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, memberMaterial: 'wood' as never }), 'INVALID_BOLTED_JOINT_PARAMS');
    expectMechanismError(() => evaluateBoltedJoint({ ...refBolt, tappedHostMaterial: 'unobtainium' as never }), 'INVALID_BOLTED_JOINT_PARAMS');
  });
});

describe('EQ-ASSY-007 — Shaft-Keyway Torque, Wind-Up & Hub Crushing (Trap M9 & Hamilton Reconciliation #3)', () => {
  const refShaft: ShaftKeywayInput = {
    outerDiameterMm: 25,
    innerDiameterMm: 0,
    unsupportedLengthMm: 500,
    torqueNm: 120,
    bendingMomentNm: 60,
    shaftMaterial: 'steel-1045-cd',
    hubMaterial: 'aluminum-6061-t6',
    keyYieldStrengthMpa: 370,
    keyEffectiveLengthMm: 32,
    stiffnessTier: 'general-1.00-deg-m',
  };

  it('Trap M9 & Reconciliation #3: proves 2.260845 deg/m stiffness failure & 2.373551x Al hub crushing governance using h_eff = 3.0 mm (NEVER 3.3 mm!)', () => {
    const key = selectParallelKeyForShaft(25);
    expect(key.widthBMm).toBe(8);
    expect(key.heightHMm).toBe(7);
    expect(key.shaftGrooveDepthT1Mm).toBe(4.0);
    expect(key.hubGrooveDepthT2Mm).toBe(3.3);
    expect(key.sourceTag).toBe('reference-default');

    // Catalog range boundary verification (including exact min/max transition boundaries)
    expect(selectParallelKeyForShaft(6).widthBMm).toBe(2);
    expect(selectParallelKeyForShaft(8).widthBMm).toBe(2);
    expect(selectParallelKeyForShaft(8.01).widthBMm).toBe(3);
    expect(selectParallelKeyForShaft(22).widthBMm).toBe(6);
    expect(selectParallelKeyForShaft(22.01).widthBMm).toBe(8);
    expect(selectParallelKeyForShaft(110).widthBMm).toBe(28);

    const res = evaluateShaftKeyway(refShaft);
    expect(res.sourceTag).toBe('reference-default');
    expect(res.polarMomentJmm4).toBeCloseTo(38349.519697, 5);
    expect(res.areaMomentImm4).toBeCloseTo(19174.759849, 5);
    expect(res.nominalTorsionalShearMpa).toBeCloseTo(39.113919, 5);
    expect(res.nominalBendingStressMpa).toBeCloseTo(39.113919, 5);
    expect(res.vonMisesNominalMpa).toBeCloseTo(78.227838, 5);
    expect(res.shaftYieldFactorNominal).toBeCloseTo(6.775082, 5);
    expect(res.vonMisesKeyseatMpa).toBeCloseTo(219.803520, 5);
    expect(res.shaftYieldFactorKeyseat).toBeCloseTo(2.411244, 5);
    expect(res.keywayWeakeningFactorKw).toBeCloseTo(0.76, 6);

    // Trap M9 Part A: stiffness-governed wind-up
    expect(res.twistAngleRad).toBeCloseTo(0.019729593, 8);
    expect(res.twistAngleDeg).toBeCloseTo(1.130422, 5);
    expect(res.twistDegPerMeter).toBeCloseTo(2.260845, 5);
    expect(res.stiffnessLimitDegPerMeter).toBe(1.0);
    expect(res.stiffnessStatus).toBe('exceeds-stiffness-limit');
    expect(res.passed).toBe(false);

    // Trap M9 Part B + Binding Hamilton Reconciliation #3: h_eff = min(4.0, 7.0 - 4.0) = 3.0 mm
    expect(res.tangentialForceN).toBeCloseTo(9600, 6);
    expect(res.keyShearStressMpa).toBeCloseTo(37.5, 6);
    expect(res.keyCrushingStressMpa).toBeCloseTo(100.0, 6);
    expect(res.keyShearSafetyFactor).toBeCloseTo(5.696523, 5);
    expect(res.keyCrushingSafetyFactor).toBeCloseTo(2.4, 6);
    expect(res.governingCrushingYieldMpa).toBe(240);
    expect(res.governingKeyMode).toBe('crushing');
    expect(res.keyShearSafetyFactor / res.keyCrushingSafetyFactor).toBeCloseTo(2.373551, 5);
    expect(res.warnings.some((w) => w.includes('wind-up'))).toBe(true);
    expect(res.warnings.some((w) => w.includes('crushing governs'))).toBe(true);

    // Default keyEffectiveLengthMm = 1.25 * dO (omitting keyEffectiveLengthMm & hubMaterial)
    const defaultKeyLen = evaluateShaftKeyway({
      outerDiameterMm: 40,
      unsupportedLengthMm: 400,
      torqueNm: 100,
      shaftMaterial: 'steel-1045-cd',
    });
    expect(defaultKeyLen.keyEffectiveLengthMm).toBeCloseTo(50, 8);
    expect(defaultKeyLen.governingCrushingYieldMpa).toBe(370);
    expect(defaultKeyLen.stiffnessStatus).toBe('ok');
    expect(defaultKeyLen.passed).toBe(true);

    // Exact Kf = 1 and Kfs = 1 boundary (valid) + exact stiffness boundary (twistDegPerMeter === 1.0 -> ok!)
    const j40 = (Math.PI / 32) * 40 ** 4;
    const exact1DegPerM = ((1.0 * Math.PI) / 180) * (79300 * j40) / 1_000_000;
    const atLimit = evaluateShaftKeyway({
      outerDiameterMm: 40,
      unsupportedLengthMm: 500,
      torqueNm: exact1DegPerM,
      shaftMaterial: 'steel-1045-cd',
      bendingKf: 1,
      torsionKfs: 1,
      stiffnessTier: 'general-1.00-deg-m',
    });
    expect(atLimit.twistDegPerMeter).toBeCloseTo(1.0, 8);
    expect(atLimit.stiffnessStatus).toBe('ok');
    expect(atLimit.passed).toBe(true);

    // Precision 0.25 deg/m tier fails on 40 mm shaft @ 120 N*m
    const bigPrecision = evaluateShaftKeyway({ ...refShaft, outerDiameterMm: 40, stiffnessTier: 'precision-0.25-deg-m' });
    expect(bigPrecision.stiffnessLimitDegPerMeter).toBe(0.25);
    expect(bigPrecision.stiffnessStatus).toBe('exceeds-stiffness-limit');
    expect(bigPrecision.passed).toBe(false);

    // Key crushing only failure (stiffness ok, shaft yield ok, short keyEffectiveLengthMm fails crushing)
    const shortKeyFail = evaluateShaftKeyway({
      outerDiameterMm: 40,
      unsupportedLengthMm: 200,
      torqueNm: 200,
      shaftMaterial: 'steel-4140-ht',
      hubMaterial: 'aluminum-6061-t6',
      keyEffectiveLengthMm: 8,
    });
    expect(shortKeyFail.stiffnessStatus).toBe('ok');
    expect(shortKeyFail.shaftYieldFactorKeyseat).toBeGreaterThan(1);
    expect(shortKeyFail.keyShearSafetyFactor).toBeGreaterThan(1);
    expect(shortKeyFail.keyCrushingSafetyFactor).toBeLessThan(1);
    expect(shortKeyFail.passed).toBe(false);
    expect(shortKeyFail.warnings.some((w) => w.includes('Parallel key capacity'))).toBe(true);

    // Shaft keyseat yield only failure (stiffness ok via low torque, huge bending moment fails shaft yield!)
    const bendingFail = evaluateShaftKeyway({
      outerDiameterMm: 40,
      unsupportedLengthMm: 200,
      torqueNm: 20,
      bendingMomentNm: 1800,
      shaftMaterial: 'bronze-c93200',
      hasKeyway: false,
    });
    expect(bendingFail.stiffnessStatus).toBe('ok');
    expect(bendingFail.shaftYieldFactorKeyseat).toBeLessThan(1);
    expect(bendingFail.passed).toBe(false);
    expect(bendingFail.warnings.some((w) => w.includes('Keyseat von Mises'))).toBe(true);

    // Hollow shaft & keyless shaft & zero-torque edge cases
    const hollow = evaluateShaftKeyway({ ...refShaft, outerDiameterMm: 40, innerDiameterMm: 20, hasKeyway: false });
    expect(hollow.keySpec).toBeNull();
    expect(hollow.keywayWeakeningFactorKw).toBe(1);
    expect(hollow.governingKeyMode).toBe('none');
    expect(hollow.vonMisesKeyseatMpa).toBeCloseTo(hollow.vonMisesNominalMpa, 10);
    expect(hollow.polarMomentJmm4).toBeCloseTo((Math.PI / 32) * (40 ** 4 - 20 ** 4), 6);
    expect(hollow.warnings).toHaveLength(0);
    expect(hollow.passed).toBe(true);

    const zeroTorque = evaluateShaftKeyway({ ...refShaft, outerDiameterMm: 40, torqueNm: 0, bendingMomentNm: 0 });
    expect(zeroTorque.shaftYieldFactorNominal).toBe(Number.POSITIVE_INFINITY);
    expect(zeroTorque.shaftYieldFactorKeyseat).toBe(Number.POSITIVE_INFINITY);
    expect(zeroTorque.keyShearSafetyFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroTorque.keyCrushingSafetyFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroTorque.passed).toBe(true);
  });

  it('rejects invalid shaft-keyway inputs and verifies all reference catalog labels & sourceTags', () => {
    expectMechanismError(() => selectParallelKeyForShaft(0), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => selectParallelKeyForShaft(5.9), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => selectParallelKeyForShaft(110.1), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, outerDiameterMm: 0 }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, innerDiameterMm: -1 }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, innerDiameterMm: 25 }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, unsupportedLengthMm: 0 }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, torqueNm: -1 }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, bendingMomentNm: -5 }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, keyYieldStrengthMpa: 0 }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, keyEffectiveLengthMm: 0 }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, bendingKf: 0.99 }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, torsionKfs: 0.99 }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, shaftMaterial: 'unknown' as never }), 'INVALID_SHAFT_KEYWAY_PARAMS');
    expectMechanismError(() => evaluateShaftKeyway({ ...refShaft, hubMaterial: 'unknown' as never }), 'INVALID_SHAFT_KEYWAY_PARAMS');

    for (const spec of Object.values(BOLT_PROPERTY_CLASS_CATALOG)) {
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.label.length).toBeGreaterThan(5);
    }
    for (const spec of Object.values(BOLT_LUBRICATION_CATALOG)) {
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.label.length).toBeGreaterThan(5);
    }
    for (const spec of Object.values(CLAMPED_MEMBER_MATERIAL_CATALOG)) {
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.label.length).toBeGreaterThan(5);
    }
    for (const spec of PARALLEL_KEY_CATALOG) {
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.widthBMm).toBeGreaterThan(0);
    }
    for (const spec of Object.values(SHAFT_MATERIAL_CATALOG)) {
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.label.length).toBeGreaterThan(5);
    }
  });

  it('K-08 3x: renders exact deterministic LF-only zero-timestamp Markdown & JSON sheets without NaN', () => {
    const passBolt = evaluateBoltedJoint({
      nominalDiameterMm: 10,
      pitchMm: 1.5,
      propertyClass: '10.9',
      gripLengthMm: 30,
      memberMaterial: 'steel-1018',
      lubrication: 'dry-black-oxide',
      externalTensileLoadN: 0,
    });
    const failShaft = evaluateShaftKeyway(refShaft);
    const input = {
      title: 'MG-2 Gear Reducer Bench',
      mode: 'bolted-joint-shaft' as const,
      boltedJoint: passBolt,
      shaftKeyway: failShaft,
      kinematicsSummaryLines: ['Grashof crank-rocker mu_min = 41.75 deg'],
    };

    const r1 = buildMachineryMechanismsBenchReport(input);
    const r2 = buildMachineryMechanismsBenchReport(input);
    const r3 = buildMachineryMechanismsBenchReport(input);
    expect(r1.calculationSheetMarkdown).toBe(r2.calculationSheetMarkdown);
    expect(r2.calculationSheetMarkdown).toBe(r3.calculationSheetMarkdown);
    expect(r1.reportJson).toBe(r2.reportJson);
    expect(r2.reportJson).toBe(r3.reportJson);

    // Exact Markdown line-by-line structural verification (kills join/heading/template mutants)
    expect(r1.calculationSheetMarkdown.includes('\r')).toBe(false);
    expect(r1.calculationSheetMarkdown.includes('NaN')).toBe(false);
    const mdLines = r1.calculationSheetMarkdown.split('\n');
    expect(mdLines[0]).toBe('# MG-2 Gear Reducer Bench');
    expect(mdLines[1]).toBe('');
    expect(mdLines[2]).toBe('- Schema Version: `1.0.0`');
    expect(mdLines[3]).toBe('- Mode: `bolted-joint-shaft`');
    expect(mdLines[4]).toBe('- Overall Status: `FAIL`');
    expect(mdLines[5]).toContain('reference-default');
    expect(mdLines).toContain('## Planar Mechanism Kinematics (EQ-ASSY-006)');
    expect(mdLines).toContain('- Grashof crank-rocker mu_min = 41.75 deg');
    expect(mdLines).toContain('## Bolted Joint Engineering (EQ-ASSY-007)');
    expect(mdLines.some((l) => l.startsWith('- Tensile Stress Area A_t: 57.9896 mm^2'))).toBe(true);
    expect(mdLines.some((l) => l.startsWith('- Stiffness k_b / k_m / C: 460354.97 / 1935997.23 N/mm'))).toBe(true);
    expect(mdLines.some((l) => l.startsWith('- Preload Actual / Proof Utilization: 36098.52 N (75.00% F_p, ok)'))).toBe(true);
    expect(mdLines.some((l) => l.startsWith('- Torque Recommended / Applied / Dry: 72.197 / 72.197 / 72.197 N*m'))).toBe(true);
    expect(mdLines.some((l) => l.startsWith('- Separation n_0 / Proof n_p / Overload n_L: Infinity / 1.3333 / Infinity'))).toBe(true);
    expect(mdLines.some((l) => l.startsWith('- Fatigue Goodman / Soderberg: Infinity / Infinity'))).toBe(true);
    expect(mdLines.some((l) => l.startsWith('- Min Thread Engagement / Stripping SF: n/a mm / n/a (not-applicable)'))).toBe(true);
    expect(mdLines).toContain('## Shaft & Parallel Keyway Engineering (EQ-ASSY-007)');
    expect(mdLines.some((l) => l.startsWith('- Polar Moment J / Bending Moment I: 38349.520 / 19174.760 mm^4'))).toBe(true);
    expect(mdLines.some((l) => l.startsWith('- Von Mises Nominal / Keyseat: 78.228 / 219.804 MPa (k_w = 0.7600)'))).toBe(true);
    expect(mdLines.some((l) => l.startsWith('- Wind-Up Twist: 2.2608 deg/m (limit 1.00 deg/m, exceeds-stiffness-limit)'))).toBe(true);
    expect(mdLines.some((l) => l.startsWith('- Key Shear / Crushing SF: 5.6965 / 2.4000 (governing: crushing)'))).toBe(true);
    expect(mdLines).toContain('## Warnings');
    expect(mdLines.some((l) => l.startsWith('- Shaft wind-up'))).toBe(true);

    // Exact JSON verification (including null/array defaults and Infinity/-Infinity serialization)
    expect(r1.reportJson.includes('\r')).toBe(false);
    expect(r1.reportJson.includes('NaN')).toBe(false);
    const parsed = JSON.parse(r1.reportJson) as {
      passed: boolean;
      kinematicsSummaryLines: string[];
      boltedJoint: { separationSafetyFactorN0: string };
      shaftKeyway: { twistDegPerMeter: number };
    };
    expect(parsed.passed).toBe(false);
    expect(parsed.kinematicsSummaryLines).toEqual(['Grashof crank-rocker mu_min = 41.75 deg']);
    expect(parsed.boltedJoint.separationSafetyFactorN0).toBe('Infinity');
    expect(parsed.shaftKeyway.twistDegPerMeter).toBeCloseTo(2.260845, 5);

    // Passing minimal report without bolted/shaft/kinematics/warnings sections
    const minimal = buildMachineryMechanismsBenchReport({ title: 'Cam Check', mode: 'radial-cam' });
    expect(minimal.passed).toBe(true);
    expect(minimal.warnings).toHaveLength(0);
    expect(minimal.calculationSheetMarkdown).toContain('- Overall Status: `PASS`');
    expect(minimal.calculationSheetMarkdown).not.toContain('## Warnings');
    expect(minimal.calculationSheetMarkdown).not.toContain('## Planar Mechanism Kinematics');
    expect(minimal.calculationSheetMarkdown).not.toContain('## Bolted Joint Engineering');
    expect(minimal.calculationSheetMarkdown).not.toContain('## Shaft & Parallel Keyway Engineering');
    const minParsed = JSON.parse(minimal.reportJson) as {
      kinematicsSummaryLines: string[];
      boltedJoint: unknown;
      shaftKeyway: unknown;
    };
    expect(minParsed.kinematicsSummaryLines).toEqual([]);
    expect(minParsed.boltedJoint).toBeNull();
    expect(minParsed.shaftKeyway).toBeNull();

    // Direct render/serialize helper parity + negative-infinity JSON serialization branch
    const directMd = renderMachineryBenchMarkdown(
      { schemaVersion: '1.0.0', title: 'Direct', mode: 'four-bar', passed: true, warnings: [] },
      { title: 'Direct', mode: 'four-bar', kinematicsSummaryLines: [] },
    );
    expect(directMd).toContain('# Direct');
    expect(directMd).not.toContain('## Planar Mechanism Kinematics');
    const negInfJson = serializeMachineryBenchJson(
      { schemaVersion: '1.0.0', title: 'Direct', mode: 'four-bar', passed: true, warnings: [] },
      {
        title: 'Direct',
        mode: 'four-bar',
        boltedJoint: { ...passBolt, separationSafetyFactorN0: Number.NEGATIVE_INFINITY },
      },
    );
    expect(negInfJson).toContain('"-Infinity"');
  });
});
