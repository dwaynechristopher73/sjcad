import { describe, expect, it } from 'vitest';
import {
  analyzeMainspringBarrel,
  computeGoingTrainPowerSummary,
  GFMM_PER_NMM,
  HorologyChronometryError,
  MAINSPRING_ALLOY_CATALOG,
  MIN_BARREL_AXIAL_CLEARANCE_MM,
  MIN_POWER_RESERVE_HOURS,
  MJ_PER_NMM,
  NMM_PER_GFMM,
  ONE_THIRD_RULE_MAX_RATIO,
  ONE_THIRD_RULE_MIN_RATIO,
  STANDARD_GRAVITY_M_PER_S2,
  type MainspringAlloyId,
  type MainspringBarrelChronometryInput,
} from '../src/chronometry/index.js';
import type {
  GearTrainKinematicReport,
  GearTrainKinematicsSpec,
} from '../src/kinematics/gear-train-kinematics.js';

function makeHg3BarrelInput(
  overrides: Partial<MainspringBarrelChronometryInput> = {},
): MainspringBarrelChronometryInput {
  return {
    barrelInternalDiameterMm: 15.0,
    barrelInternalHeightMm: 2.0,
    arborDiameterMm: 5.0,
    bladeThicknessMm: 0.155,
    bladeHeightMm: 1.7,
    annularOccupancyFraction: 0.5,
    alloyId: 'nivaflex-45-5',
    bridleKind: 'fixed-bridle',
    preCurvatureRadiusMm: 3.65,
    goingTrain: {
      barrelToCenterRatio: 80 / 12,
      stageEfficiencies: [0.92, 0.92, 0.92, 0.92],
      escapementPowerDemandUw: 1.4,
      minUsableBarrelTorqueNmm: 3.5,
    },
    ...overrides,
  };
}

function makeWrist28k8BarrelInput(
  overrides: Partial<MainspringBarrelChronometryInput> = {},
): MainspringBarrelChronometryInput {
  return {
    barrelInternalDiameterMm: 10.6,
    barrelInternalHeightMm: 1.8,
    bladeThicknessMm: 0.112,
    bladeHeightMm: 1.55,
    alloyId: 'nivaflex-45-5',
    bridleKind: 'fixed-bridle',
    preCurvatureRadiusMm: 2.55,
    goingTrain: {
      barrelToCenterRatio: 75 / 12,
      escapementPowerDemandUw: 0.85,
      minUsableBarrelTorqueNmm: 2.0,
    },
    ...overrides,
  };
}

describe('EQ-HORO-010: Mainspring Barrel Chronometry Engine (Trap H1, Trap H6)', () => {
  it('enforces exact SI/horology conversion constants and reference-default alloy provenance (Trap H1, Trap H6)', () => {
    expect(STANDARD_GRAVITY_M_PER_S2).toBe(9.80665);
    expect(NMM_PER_GFMM).toBeCloseTo(9.80665e-3, 15);
    expect(GFMM_PER_NMM * NMM_PER_GFMM).toBeCloseTo(1.0, 15);
    expect(MJ_PER_NMM).toBe(1.0);
    expect(MIN_BARREL_AXIAL_CLEARANCE_MM).toBe(0.05);
    expect(ONE_THIRD_RULE_MIN_RATIO).toBe(0.3);
    expect(ONE_THIRD_RULE_MAX_RATIO).toBe(0.36);
    expect(MIN_POWER_RESERVE_HOURS).toBe(42.0);

    const alloyIds: readonly MainspringAlloyId[] = ['nivaflex-45-5', 'carbon-c1095', 'elgiloy'];
    for (const id of alloyIds) {
      const spec = MAINSPRING_ALLOY_CATALOG[id];
      expect(spec.id).toBe(id);
      expect(spec.label.length).toBeGreaterThan(5);
      expect(spec.compositionNote.length).toBeGreaterThan(10);
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.citationNote).toContain('TODO-OWNER');
      expect(spec.elasticModulusMpa).toBeGreaterThan(150_000);
      expect(spec.yieldStrengthMpa).toBeGreaterThan(1_500);
      expect(spec.barrelCoilEfficiency).toBeGreaterThan(0.7);
      expect(spec.barrelCoilEfficiency).toBeLessThanOrEqual(1.0);
    }
    expect(MAINSPRING_ALLOY_CATALOG['nivaflex-45-5'].elasticModulusMpa).toBe(215_000);
    expect(MAINSPRING_ALLOY_CATALOG['carbon-c1095'].yieldStrengthMpa).toBe(1_850);
    expect(MAINSPRING_ALLOY_CATALOG.elgiloy.elasticModulusMpa).toBe(207_000);
  });

  it('satisfies exact 1/3 arbor rule, 50% equal-area occupancy optimality, and HG-3 46.67+ h reserve parity', () => {
    const res = analyzeMainspringBarrel(makeHg3BarrelInput());

    const rB = 7.5;
    const rA = 2.5;
    const e = 0.155;
    const expectedFreeArea = Math.PI * (rB * rB - rA * rA);
    const expectedSpringArea = 0.5 * expectedFreeArea;
    const expectedLength = expectedSpringArea / e;
    const rMid = Math.sqrt(0.5 * (rB * rB + rA * rA));
    const expectedUnwound = (rB - rMid) / e;
    const expectedWound = (rMid - rA) / e;
    const expectedIdealTurns = expectedWound - expectedUnwound;
    const expectedUsableTurns = expectedIdealTurns * 0.95;

    expect(res.arborToBarrelRatio).toBeCloseTo(1 / 3, 12);
    expect(res.deviatesFromOneThirdRule).toBe(false);
    expect(res.axialClearanceMm).toBeCloseTo(0.3, 12);
    expect(res.arborToBladeRatio).toBeCloseTo(5.0 / 0.155, 12);
    expect(res.freeAnnularAreaMm2).toBeCloseTo(expectedFreeArea, 12);
    expect(res.occupiedSpringAreaMm2).toBeCloseTo(expectedSpringArea, 12);
    expect(res.annularOccupancyFraction).toBeCloseTo(0.5, 12);
    expect(res.activeLengthMm).toBeCloseTo(expectedLength, 12);
    expect(res.unwoundCoilCount).toBeCloseTo(expectedUnwound, 12);
    expect(res.woundCoilCount).toBeCloseTo(expectedWound, 12);
    expect(res.theoreticalUsableTurns).toBeCloseTo(expectedIdealTurns, 12);
    expect(res.usableTurns).toBeCloseTo(expectedUsableTurns, 12);

    // 50% annular occupancy strictly maximizes usable turns vs 40% and 60%
    const res40 = analyzeMainspringBarrel(makeHg3BarrelInput({ annularOccupancyFraction: 0.4 }));
    const res60 = analyzeMainspringBarrel(makeHg3BarrelInput({ annularOccupancyFraction: 0.6 }));
    expect(res.usableTurns).toBeGreaterThan(res40.usableTurns);
    expect(res.usableTurns).toBeGreaterThan(res60.usableTurns);

    // Explicit activeLengthMm override matches 50% occupancy to <= 1e-12
    const resByLen = analyzeMainspringBarrel(
      makeHg3BarrelInput({ activeLengthMm: expectedLength }),
    );
    expect(resByLen.annularOccupancyFraction).toBeCloseTo(0.5, 12);
    expect(resByLen.usableTurns).toBeCloseTo(res.usableTurns, 12);

    // HG-3 80/12 going train reserve >= 46.67 h and passing
    expect(res.barrelToCenterRatio).toBeCloseTo(80 / 12, 12);
    expect(res.goingTrainEfficiency).toBeCloseTo(0.92 ** 4, 12);
    expect(res.kinematicPowerReserveHours).toBeCloseTo(expectedUsableTurns * (80 / 12), 12);
    expect(res.effectivePowerReserveHours).toBeGreaterThanOrEqual(46.67);
    expect(res.reserveLimiter).toBe('kinematic-turns');
    expect(res.warnings).toEqual([]);
    expect(res.passed).toBe(true);
  });

  it('validates wrist-28k8 4 Hz caliber >= 42 h reserve with default 1/3 arbor diameter', () => {
    const res = analyzeMainspringBarrel(makeWrist28k8BarrelInput());

    expect(res.arborDiameterMm).toBeCloseTo(10.6 / 3, 12);
    expect(res.arborToBarrelRatio).toBeCloseTo(1 / 3, 12);
    expect(res.deviatesFromOneThirdRule).toBe(false);
    expect(res.effectivePowerReserveHours).toBeGreaterThanOrEqual(42.0);
    expect(res.effectivePowerReserveHours).toBeCloseTo(44.22, 1);
    expect(res.fatigueSafetyFactor).toBeGreaterThan(1.15);
    expect(res.passed).toBe(true);
  });

  it('enforces Trap H1 neutral-axis stress R_min = d_a/2 + e/2, MPa/mm parity, and 1 N*mm === 1 mJ energy', () => {
    // Pure flat-strip elastic test case (thin blade e = 0.048 mm, R_0 = Infinity)
    const flatInput = makeHg3BarrelInput({
      barrelInternalDiameterMm: 14.5,
      barrelInternalHeightMm: 2.3,
      arborDiameterMm: 4.8,
      bladeThicknessMm: 0.048,
      bladeHeightMm: 2.15,
      preCurvatureRadiusMm: Infinity,
      alloyId: 'nivaflex-45-5',
      curveSamples: 21,
      goingTrain: {
        barrelToCenterRatio: 80 / 12,
        escapementPowerDemandUw: 0.4,
        minUsableBarrelTorqueNmm: 0.3,
      },
    });
    const flat = analyzeMainspringBarrel(flatInput);

    const expectedRMin = 4.8 / 2 + 0.048 / 2;
    const expectedSigmaFlat = (215_000 * 0.048) / (2 * expectedRMin);
    const expectedElasticCap = (2_300 * 2.15 * 0.048 * 0.048) / 6;
    const expectedMomentPeak =
      0.86 * Math.min(expectedElasticCap, expectedSigmaFlat * ((2.15 * 0.048 * 0.048) / 6));

    expect(flat.minNeutralAxisRadiusMm).toBeCloseTo(expectedRMin, 12);
    expect(flat.flatStripBendingStressMpa).toBeCloseTo(expectedSigmaFlat, 12);
    expect(flat.workingBendingStressMpa).toBeCloseTo(expectedSigmaFlat, 12);
    expect(flat.fatigueSafetyFactor).toBeCloseTo(2_300 / expectedSigmaFlat, 12);
    expect(flat.fatigueSafetyFactor).toBeGreaterThan(1.0);
    expect(flat.elasticLimitMomentNmm).toBeCloseTo(expectedElasticCap, 12);
    expect(flat.torqueMaxNmm).toBeCloseTo(expectedMomentPeak, 12);
    expect(flat.torqueMinNmm).toBeCloseTo(
      0.86 *
        ((215_000 * (2.15 * 0.048 ** 3) / 12) / (14.5 / 2 - 0.048 / 2)),
      12,
    );
    const plateauSamples = flat.curve.filter((s) => s.windFraction >= 0.2 - 1e-12 && s.windFraction <= 0.8 + 1e-12);
    const expectedPlateau =
      plateauSamples.reduce((acc, s) => acc + s.torqueNmm, 0) / plateauSamples.length;
    expect(flat.torquePlateauNmm).toBeCloseTo(expectedPlateau, 12);
    expect(flat.energyPowerReserveHours).toBeCloseTo(
      (flat.usableEnergyMj * 1e-3 * flat.goingTrainEfficiency) / (0.4 * 1e-6 * 3600),
      12,
    );
    expect(flat.slipTorqueThresholdNmm).toBeNull();
    expect(flat.curve).toHaveLength(21);
    expect(flat.curve[0]!.remainingEnergyMj).toBe(0);
    expect(flat.curve[20]!.remainingEnergyMj).toBeCloseTo(flat.usableEnergyMj, 12);
    expect(flat.curve[20]!.torqueGfmm).toBeCloseTo(flat.torqueMaxNmm * GFMM_PER_NMM, 12);
    expect(flat.torqueDropRatio).toBeCloseTo(
      (flat.torqueMaxNmm - flat.torqueMinNmm) / flat.torqueMaxNmm,
      12,
    );

    // Pre-curvature omitted behaves identically to Infinity
    const flatOmitted = analyzeMainspringBarrel({
      ...flatInput,
      preCurvatureRadiusMm: undefined,
    });
    expect(flatOmitted.workingBendingStressMpa).toBeCloseTo(flat.workingBendingStressMpa, 12);
    expect(flatOmitted.usableEnergyMj).toBeCloseTo(flat.usableEnergyMj, 12);

    // Verify independent trapezoidal energy integration (1 N*mm*rad === 1 mJ)
    let manualEnergyMj = 0;
    for (let i = 1; i < flat.curve.length; i += 1) {
      const prev = flat.curve[i - 1]!;
      const curr = flat.curve[i]!;
      manualEnergyMj +=
        0.5 * (prev.torqueNmm + curr.torqueNmm) * 2 * Math.PI * (curr.turnsWound - prev.turnsWound);
    }
    expect(flat.usableEnergyMj).toBeCloseTo(manualEnergyMj, 12);

    // S-spring pre-curvature reduces working stress and flattens plateau ratio M_80 / M_20 into ~1.10-1.20
    const sSpring = analyzeMainspringBarrel(makeHg3BarrelInput());
    expect(sSpring.workingBendingStressMpa).toBeLessThan(sSpring.flatStripBendingStressMpa);
    expect(sSpring.plateauRatio80To20).toBeGreaterThan(1.1);
    expect(sSpring.plateauRatio80To20).toBeLessThan(1.2);
  });

  it('flags catastrophic plastic yield & arbor-rule violation on Carbon Steel C1095 undersized arbor (Trap H1)', () => {
    const res = analyzeMainspringBarrel(
      makeHg3BarrelInput({
        barrelInternalDiameterMm: 14.5,
        arborDiameterMm: 3.2,
        bladeThicknessMm: 0.16,
        bladeHeightMm: 1.6,
        alloyId: 'carbon-c1095',
        preCurvatureRadiusMm: undefined,
      }),
    );

    expect(res.arborToBarrelRatio).toBeCloseTo(3.2 / 14.5, 12);
    expect(res.deviatesFromOneThirdRule).toBe(true);
    expect(res.arborToBladeRatio).toBeCloseTo(20, 12);
    expect(res.workingBendingStressMpa).toBeGreaterThan(9_000);
    expect(res.fatigueSafetyFactor).toBeLessThan(1.0);
    expect(res.torqueMaxNmm).toBeCloseTo(0.82 * res.elasticLimitMomentNmm, 12);
    expect(res.passed).toBe(false);
    expect(res.warnings.some((w) => w.includes('Plastic yield exceeded'))).toBe(true);
    expect(res.warnings.some((w) => w.includes('1/3 rule'))).toBe(true);
    expect(res.warnings.some((w) => w.includes('Arbor-to-blade ratio'))).toBe(true);

    // Inclusive boundary checks: phi=0.30/0.65, curveSamples=5/101, slipRatio=0.98, minTorque=0, stageEff=1.0
    const bLow = analyzeMainspringBarrel(
      makeHg3BarrelInput({
        annularOccupancyFraction: 0.3,
        curveSamples: 5,
        bridleKind: 'slipping-bridle',
        slippingBridleRatio: 0.98,
        goingTrain: {
          barrelToCenterRatio: 80 / 12,
          stageEfficiencies: [1.0],
          escapementPowerDemandUw: 1.4,
          minUsableBarrelTorqueNmm: 0,
        },
      }),
    );
    expect(bLow.annularOccupancyFraction).toBeCloseTo(0.3, 12);
    expect(bLow.curve).toHaveLength(5);
    expect(bLow.goingTrainEfficiency).toBe(1.0);
    expect(bLow.curve.every((s) => s.inIsochronousZone)).toBe(true);

    const bHigh = analyzeMainspringBarrel(
      makeHg3BarrelInput({ annularOccupancyFraction: 0.65, curveSamples: 101 }),
    );
    expect(bHigh.annularOccupancyFraction).toBeCloseTo(0.65, 12);
    expect(bHigh.curve).toHaveLength(101);
  });

  it('emits low fatigue margin warning for 1.0 <= SF < 1.15 and verifies exact 1/3 rule boundaries', () => {
    // Low fatigue margin (1.0 <= SF < 1.15): adjust R_0 so sigma_work is ~2100 MPa (SF ~ 1.095)
    const lowMargin = analyzeMainspringBarrel(
      makeHg3BarrelInput({
        preCurvatureRadiusMm: 3.82,
      }),
    );
    expect(lowMargin.fatigueSafetyFactor).toBeGreaterThanOrEqual(1.0);
    expect(lowMargin.fatigueSafetyFactor).toBeLessThan(1.15);
    expect(lowMargin.warnings.some((w) => w.includes('Low fatigue margin'))).toBe(true);
    expect(lowMargin.passed).toBe(true);

    // Exact 1/3 window boundaries [0.30, 0.36]
    const atMin = analyzeMainspringBarrel(
      makeHg3BarrelInput({ barrelInternalDiameterMm: 15.0, arborDiameterMm: 4.5, preCurvatureRadiusMm: 3.2 }),
    );
    const atMax = analyzeMainspringBarrel(
      makeHg3BarrelInput({ barrelInternalDiameterMm: 15.0, arborDiameterMm: 5.4, preCurvatureRadiusMm: 4.0 }),
    );
    const aboveMax = analyzeMainspringBarrel(
      makeHg3BarrelInput({ barrelInternalDiameterMm: 15.0, arborDiameterMm: 5.5, preCurvatureRadiusMm: 4.1 }),
    );
    expect(atMin.deviatesFromOneThirdRule).toBe(false);
    expect(atMax.deviatesFromOneThirdRule).toBe(false);
    expect(aboveMax.deviatesFromOneThirdRule).toBe(true);
  });

  it('models slipping-bridle torque cap vs fixed-bridle and dual power-reserve limiters', () => {
    const fixed = analyzeMainspringBarrel(makeHg3BarrelInput({ bridleKind: 'fixed-bridle' }));
    const slip = analyzeMainspringBarrel(
      makeHg3BarrelInput({
        bridleKind: 'slipping-bridle',
        slippingBridleRatio: 0.88,
      }),
    );

    expect(fixed.slipTorqueThresholdNmm).toBeNull();
    expect(slip.slipTorqueThresholdNmm).not.toBeNull();
    expect(slip.slipTorqueThresholdNmm!).toBeCloseTo(0.88 * fixed.torqueMaxNmm, 12);
    expect(slip.torqueMaxNmm).toBeCloseTo(slip.slipTorqueThresholdNmm!, 12);
    expect(slip.usableTurns).toBeCloseTo((fixed.usableTurns / 0.95) * 0.92, 12);
    expect(slip.curve.every((s) => s.torqueNmm <= slip.slipTorqueThresholdNmm! + 1e-12)).toBe(true);

    // Default slippingBridleRatio = 0.90
    const slipDefault = analyzeMainspringBarrel(
      makeHg3BarrelInput({ bridleKind: 'slipping-bridle' }),
    );
    expect(slipDefault.slipTorqueThresholdNmm!).toBeCloseTo(0.9 * fixed.torqueMaxNmm, 12);

    // Energy-budget limiter & reserve < 42 h failure
    const energyLimited = analyzeMainspringBarrel(
      makeHg3BarrelInput({
        goingTrain: {
          barrelToCenterRatio: 80 / 12,
          escapementPowerDemandUw: 4.5,
          minUsableBarrelTorqueNmm: 3.5,
        },
      }),
    );
    expect(energyLimited.reserveLimiter).toBe('energy-budget');
    expect(energyLimited.energyPowerReserveHours).toBeLessThan(
      energyLimited.kinematicPowerReserveHours,
    );
    expect(energyLimited.effectivePowerReserveHours).toBeCloseTo(
      energyLimited.energyPowerReserveHours,
      12,
    );
    expect(energyLimited.effectivePowerReserveHours).toBeLessThan(42.0);
    expect(energyLimited.passed).toBe(false);
    expect(energyLimited.warnings.some((w) => w.includes('Effective power reserve'))).toBe(true);

    // Plateau torque below minUsableBarrelTorqueNmm fails & marks isochronousZone false
    const highMinTorque = analyzeMainspringBarrel(
      makeHg3BarrelInput({
        goingTrain: {
          barrelToCenterRatio: 80 / 12,
          escapementPowerDemandUw: 1.4,
          minUsableBarrelTorqueNmm: 20.0,
        },
      }),
    );
    expect(highMinTorque.passed).toBe(false);
    expect(highMinTorque.warnings.some((w) => w.includes('Plateau torque'))).toBe(true);
    expect(highMinTorque.curve.every((s) => s.inIsochronousZone === false)).toBe(true);

    // Default minUsableBarrelTorqueNmm = 0.5 * torquePlateauNmm keeps all samples >= 50% plateau in zone
    const defaultMinTorque = analyzeMainspringBarrel(
      makeHg3BarrelInput({
        goingTrain: {
          barrelToCenterRatio: 80 / 12,
          escapementPowerDemandUw: 1.4,
        },
      }),
    );
    expect(defaultMinTorque.curve[defaultMinTorque.curve.length - 1]!.inIsochronousZone).toBe(true);
  });

  it('composes computeGoingTrainPowerSummary with stageEfficiencies, gearTrainSpec, and gearTrainReport', () => {
    const def = computeGoingTrainPowerSummary({
      barrelToCenterRatio: 80 / 12,
      escapementPowerDemandUw: 1.5,
    });
    expect(def.stageCount).toBe(4);
    expect(def.goingTrainEfficiency).toBeCloseTo(0.92 ** 4, 12);

    const custom = computeGoingTrainPowerSummary({
      barrelToCenterRatio: 6.25,
      stageEfficiencies: [0.95, 0.9, 0.9],
      escapementPowerDemandUw: 1.2,
    });
    expect(custom.stageCount).toBe(3);
    expect(custom.goingTrainEfficiency).toBeCloseTo(0.95 * 0.9 * 0.9, 12);

    const spec: GearTrainKinematicsSpec = {
      trainId: 'test-train',
      inputAxisId: 'barrel',
      inputCenterXY: [0, 0],
      stages: [
        {
          stageId: 's1',
          driverWheelId: 'barrel',
          drivenPinionId: 'center',
          moduleMm: 0.12,
          driverTeeth: 80,
          drivenTeeth: 12,
          meshKind: 'external',
          stageEfficiency: 0.94,
        },
        {
          stageId: 's2',
          driverWheelId: 'center',
          drivenPinionId: 'third',
          moduleMm: 0.1,
          driverTeeth: 64,
          drivenTeeth: 8,
          meshKind: 'external',
        },
      ],
    };
    const fromSpec = computeGoingTrainPowerSummary({
      barrelToCenterRatio: 80 / 12,
      gearTrainSpec: spec,
      escapementPowerDemandUw: 1.5,
    });
    expect(fromSpec.stageCount).toBe(2);
    expect(fromSpec.goingTrainEfficiency).toBeCloseTo(0.94 * 0.92, 12);

    const report: GearTrainKinematicReport = {
      trainId: 'test-train',
      totalRatio: 600,
      centerToEscapeRatio: 90,
      stageRatios: [
        {
          stageId: 's1',
          driverWheelId: 'barrel',
          drivenPinionId: 'center',
          signedRatio: -80 / 12,
          centerDistanceMm: 5.52,
          stageEfficiency: 0.93,
          driverCenterXY: [0, 0],
          drivenCenterXY: [5.52, 0],
        },
      ],
      outputTorqueIdealNmm: 0.01,
      outputTorqueNetNmm: 0.007,
      totalEfficiency: 0.74,
      computedBeatRateVph: 18000,
      beatRateErrorVph: 0,
      steps: [],
      maxRatioRelativeError: 0,
      maxLinearResidualMm: 0,
      maxAngularResidualRad: 0,
      passedA08: true,
    };
    const fromReport = computeGoingTrainPowerSummary({
      barrelToCenterRatio: 80 / 12,
      gearTrainReport: report,
      escapementPowerDemandUw: 1.5,
    });
    expect(fromReport.stageCount).toBe(1);
    expect(fromReport.goingTrainEfficiency).toBe(0.74);
  });

  it('rejects every invalid barrel, mainspring, and going-train input with typed HorologyChronometryError', () => {
    const expectError = (fn: () => unknown, expectedCode: string): void => {
      try {
        fn();
        expect.fail(`Expected HorologyChronometryError(${expectedCode})`);
      } catch (err) {
        expect(err).toBeInstanceOf(HorologyChronometryError);
        expect((err as HorologyChronometryError).name).toBe('HorologyChronometryError');
        expect((err as HorologyChronometryError).code).toBe(expectedCode);
        expect((err as HorologyChronometryError).message.length).toBeGreaterThan(5);
      }
    };

    // Exact axial endshake boundary H_b - h = 0.05 mm passes; 0.049 mm throws
    const exactEndshake = analyzeMainspringBarrel(
      makeHg3BarrelInput({ barrelInternalHeightMm: 1.75, bladeHeightMm: 1.7 }),
    );
    expect(exactEndshake.axialClearanceMm).toBeCloseTo(0.05, 12);

    expectError(
      () =>
        analyzeMainspringBarrel(
          makeHg3BarrelInput({ barrelInternalHeightMm: 1.749, bladeHeightMm: 1.7 }),
        ),
      'INVALID_BARREL_PARAMS',
    );
    expectError(
      () =>
        analyzeMainspringBarrel(
          makeHg3BarrelInput({ alloyId: 'unknown-alloy' as MainspringAlloyId }),
        ),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () =>
        analyzeMainspringBarrel(
          makeHg3BarrelInput({ bridleKind: 'broken' as 'fixed-bridle' }),
        ),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ barrelInternalDiameterMm: 0 })),
      'INVALID_BARREL_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ barrelInternalHeightMm: -1 })),
      'INVALID_BARREL_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ arborDiameterMm: 15.0 })),
      'INVALID_BARREL_PARAMS',
    );
    expectError(
      () =>
        analyzeMainspringBarrel(
          makeHg3BarrelInput({
            barrelInternalDiameterMm: 6.0,
            arborDiameterMm: 5.5,
            bladeThicknessMm: 0.2,
          }),
        ),
      'INVALID_BARREL_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ bladeThicknessMm: 0 })),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ bladeHeightMm: Number.NaN })),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ annularOccupancyFraction: 0.29 })),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ annularOccupancyFraction: 0.66 })),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ activeLengthMm: 1000 })),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ preCurvatureRadiusMm: 2.5775 })),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () =>
        analyzeMainspringBarrel(
          makeHg3BarrelInput({
            barrelInternalDiameterMm: 6.0,
            arborDiameterMm: 5.2,
            bladeThicknessMm: 0.2,
          }),
        ),
      'INVALID_BARREL_PARAMS',
    );
    expectError(
      () =>
        computeGoingTrainPowerSummary({
          barrelToCenterRatio: 6,
          escapementPowerDemandUw: 1.5,
          stageEfficiencies: [0],
        }),
      'INVALID_GOING_TRAIN_PARAMS',
    );
    expectError(
      () =>
        computeGoingTrainPowerSummary({
          barrelToCenterRatio: 6,
          escapementPowerDemandUw: 1.5,
          gearTrainReport: {
            trainId: 'bad-eff-report',
            totalRatio: 1,
            centerToEscapeRatio: null,
            stageRatios: [
              {
                stageId: 's1',
                driverWheelId: 'b',
                drivenPinionId: 'c',
                signedRatio: -6,
                centerDistanceMm: 5,
                stageEfficiency: 0.9,
                driverCenterXY: [0, 0],
                drivenCenterXY: [5, 0],
              },
            ],
            outputTorqueIdealNmm: null,
            outputTorqueNetNmm: null,
            totalEfficiency: 1.05,
            computedBeatRateVph: null,
            beatRateErrorVph: null,
            steps: [],
            maxRatioRelativeError: 0,
            maxLinearResidualMm: 0,
            maxAngularResidualRad: 0,
            passedA08: true,
          },
        }),
      'INVALID_GOING_TRAIN_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ preCurvatureRadiusMm: Number.NaN })),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () =>
        analyzeMainspringBarrel(
          makeHg3BarrelInput({ bridleKind: 'slipping-bridle', slippingBridleRatio: 0.7 }),
        ),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () =>
        analyzeMainspringBarrel(
          makeHg3BarrelInput({ bridleKind: 'slipping-bridle', slippingBridleRatio: 0.99 }),
        ),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ curveSamples: 4 })),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ curveSamples: 102 })),
      'INVALID_MAINSPRING_PARAMS',
    );
    expectError(
      () => analyzeMainspringBarrel(makeHg3BarrelInput({ curveSamples: 10.5 })),
      'INVALID_MAINSPRING_PARAMS',
    );

    // Going-train invalid inputs
    expectError(
      () =>
        computeGoingTrainPowerSummary({
          barrelToCenterRatio: 0,
          escapementPowerDemandUw: 1.5,
        }),
      'INVALID_GOING_TRAIN_PARAMS',
    );
    expectError(
      () =>
        computeGoingTrainPowerSummary({
          barrelToCenterRatio: 6,
          escapementPowerDemandUw: -0.5,
        }),
      'INVALID_GOING_TRAIN_PARAMS',
    );
    expectError(
      () =>
        computeGoingTrainPowerSummary({
          barrelToCenterRatio: 6,
          escapementPowerDemandUw: 1.5,
          minUsableBarrelTorqueNmm: -1,
        }),
      'INVALID_GOING_TRAIN_PARAMS',
    );
    expectError(
      () =>
        computeGoingTrainPowerSummary({
          barrelToCenterRatio: 6,
          escapementPowerDemandUw: 1.5,
          stageEfficiencies: [],
        }),
      'INVALID_GOING_TRAIN_PARAMS',
    );
    expectError(
      () =>
        computeGoingTrainPowerSummary({
          barrelToCenterRatio: 6,
          escapementPowerDemandUw: 1.5,
          stageEfficiencies: [0.92, 1.05],
        }),
      'INVALID_GOING_TRAIN_PARAMS',
    );
    expectError(
      () =>
        computeGoingTrainPowerSummary({
          barrelToCenterRatio: 6,
          escapementPowerDemandUw: 1.5,
          gearTrainSpec: {
            trainId: 'empty',
            inputAxisId: 'b',
            inputCenterXY: [0, 0],
            stages: [],
          },
        }),
      'INVALID_GOING_TRAIN_PARAMS',
    );
    expectError(
      () =>
        computeGoingTrainPowerSummary({
          barrelToCenterRatio: 6,
          escapementPowerDemandUw: 1.5,
          gearTrainSpec: {
            trainId: 'bad-eff',
            inputAxisId: 'b',
            inputCenterXY: [0, 0],
            stages: [
              {
                stageId: 's1',
                driverWheelId: 'b',
                drivenPinionId: 'c',
                moduleMm: 0.1,
                driverTeeth: 60,
                drivenTeeth: 10,
                meshKind: 'external',
                stageEfficiency: 0,
              },
            ],
          },
        }),
      'INVALID_GOING_TRAIN_PARAMS',
    );
    expectError(
      () =>
        computeGoingTrainPowerSummary({
          barrelToCenterRatio: 6,
          escapementPowerDemandUw: 1.5,
          gearTrainReport: {
            trainId: 'bad-report',
            totalRatio: 1,
            centerToEscapeRatio: null,
            stageRatios: [],
            outputTorqueIdealNmm: null,
            outputTorqueNetNmm: null,
            totalEfficiency: 0.8,
            computedBeatRateVph: null,
            beatRateErrorVph: null,
            steps: [],
            maxRatioRelativeError: 0,
            maxLinearResidualMm: 0,
            maxAngularResidualRad: 0,
            passedA08: true,
          },
        }),
      'INVALID_GOING_TRAIN_PARAMS',
    );
  });

  it('guarantees K-08 3x byte-identical output determinism', () => {
    const input = makeHg3BarrelInput({ alloyId: 'elgiloy', curveSamples: 13 });
    const run1 = JSON.stringify(analyzeMainspringBarrel(input));
    const run2 = JSON.stringify(analyzeMainspringBarrel(input));
    const run3 = JSON.stringify(analyzeMainspringBarrel(input));
    expect(run1).toBe(run2);
    expect(run2).toBe(run3);
  });
});
