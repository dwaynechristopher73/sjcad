import { describe, expect, it } from 'vitest';
import {
  analyzeMainspringBarrel,
  GFMM_PER_NMM,
  NMM_PER_GFMM,
  STANDARD_GRAVITY_M_PER_S2,
  type MainspringBarrelChronometryInput,
} from '../../src/chronometry/mainspring-barrel.js';
import {
  analyzeAutomaticRotorWinding,
  CASE_ROTOR_WORKBENCH_PRESETS,
  computeCompositeRotorMassProperties,
  DEFAULT_DROP_SHOCK_G,
  DEFAULT_WRIST_ACCEL_G,
  DEFAULT_WRIST_CADENCE_REV_PER_HOUR,
  evaluateCaseRotorWorkbench,
  HorologyWindingError,
  renderAutomaticRotorMarkdown,
  renderCaseRotorBenchMarkdown,
  ROTOR_ALLOY_CATALOG,
  ROTOR_BEARING_CATALOG,
  serializeAutomaticRotorJson,
  serializeCaseRotorBenchJson,
  type AutomaticRotorWindingInput,
  type CaseRotorWorkbenchPresetId,
  type CompositeRotorGeometryInput,
  type RotorAlloyId,
  type RotorBearingKind,
} from '../../src/winding/index.js';

function makeWrist28k8SlipBarrel(): MainspringBarrelChronometryInput {
  return {
    barrelInternalDiameterMm: 10.6,
    barrelInternalHeightMm: 1.8,
    bladeThicknessMm: 0.112,
    bladeHeightMm: 1.55,
    annularOccupancyFraction: 0.5,
    alloyId: 'nivaflex-45-5',
    bridleKind: 'slipping-bridle',
    preCurvatureRadiusMm: 2.55,
    slippingBridleRatio: 0.9,
    goingTrain: {
      barrelToCenterRatio: 75 / 12,
      stageEfficiencies: [0.92, 0.92, 0.92, 0.92],
      escapementPowerDemandUw: 0.85,
      minUsableBarrelTorqueNmm: 2.0,
    },
  };
}

function makeTrapH10Rotor(
  overrides: Partial<CompositeRotorGeometryInput> = {},
): CompositeRotorGeometryInput {
  return {
    boreRadiusMm: 1.2,
    hubOuterRadiusMm: 3.0,
    hubThicknessMm: 0.45,
    hubAlloyId: 'brass-c360',
    webOuterRadiusMm: 9.5,
    webThicknessMm: 0.45,
    webAlloyId: 'brass-c360',
    rimOuterRadiusMm: 12.5,
    rimThicknessMm: 1.1,
    rimAlloyId: 'tungsten-heavy-18',
    sectorHalfAngleDeg: 90,
    ...overrides,
  };
}

function makeTrapH10Input(
  overrides: Partial<AutomaticRotorWindingInput> = {},
): AutomaticRotorWindingInput {
  return {
    rotor: makeTrapH10Rotor(),
    bearingKind: 'ball-bearing',
    mechanismKind: 'magic-lever',
    magicLever: {
      camEccentricityMm: 0.5,
      pawlWheelPitchRadiusMm: 2.2,
      pawlWheelTeeth: 24,
      downstreamGearRatio: 16,
      dropBacklashFraction: 0.35,
      camPawlEfficiency: 0.85,
    },
    barrelInput: makeWrist28k8SlipBarrel(),
    ...overrides,
  };
}

describe('EQ-HORO-013: Automatic Winding Rotor, Magic-Lever & Reverser Engine (Trap H10–Trap H12)', () => {
  it('verifies catalogs, constants, and exact live wrist-28k8 slipping-bridle NMM_PER_GFMM parity (<= 1e-12)', () => {
    expect(DEFAULT_WRIST_ACCEL_G).toBe(0.5);
    expect(DEFAULT_DROP_SHOCK_G).toBe(5000.0);
    expect(DEFAULT_WRIST_CADENCE_REV_PER_HOUR).toBe(120.0);

    const alloyIds: readonly RotorAlloyId[] = [
      'tungsten-heavy-18',
      'gold-22k',
      'platinum-950',
      'brass-c360',
      'steel-316l',
    ];
    for (const id of alloyIds) {
      const spec = ROTOR_ALLOY_CATALOG[id];
      expect(spec.id).toBe(id);
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.densityGPerCm3).toBeGreaterThanOrEqual(8.0);
    }
    expect(ROTOR_ALLOY_CATALOG['tungsten-heavy-18'].label).toBe('Tungsten Heavy Alloy (W-Ni-Fe 18.0)');
    expect(ROTOR_ALLOY_CATALOG['gold-22k'].label).toBe('22k Yellow Gold (Au 916)');
    expect(ROTOR_ALLOY_CATALOG['platinum-950'].label).toBe('Platinum 950 (Pt-Ru)');
    expect(ROTOR_ALLOY_CATALOG['brass-c360'].label).toBe('Free-Machining Brass (C360)');
    expect(ROTOR_ALLOY_CATALOG['steel-316l'].label).toBe('316L Austenitic Stainless Steel');
    expect(ROTOR_ALLOY_CATALOG['tungsten-heavy-18'].densityGPerCm3).toBe(18.0);
    expect(ROTOR_ALLOY_CATALOG['brass-c360'].densityGPerCm3).toBe(8.5);
    expect(ROTOR_ALLOY_CATALOG['platinum-950'].densityGPerCm3).toBe(20.7);

    const bearings: readonly RotorBearingKind[] = ['ball-bearing', 'sleeve-bushing'];
    for (const id of bearings) {
      const spec = ROTOR_BEARING_CATALOG[id];
      expect(spec.id).toBe(id);
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.staticRadialLoadRatingN).toBeGreaterThan(50);
    }
    expect(ROTOR_BEARING_CATALOG['ball-bearing'].label).toBe('Micro Ball Bearing (5-Ball Ceramic/Steel)');
    expect(ROTOR_BEARING_CATALOG['sleeve-bushing'].label).toBe('Jeweled / Bronze Sleeve Bushing');
    expect(ROTOR_BEARING_CATALOG['ball-bearing'].frictionCoeff).toBe(0.004);
    expect(ROTOR_BEARING_CATALOG['ball-bearing'].staticRadialLoadRatingN).toBe(180);
    expect(ROTOR_BEARING_CATALOG['sleeve-bushing'].frictionCoeff).toBe(0.14);
    expect(ROTOR_BEARING_CATALOG['sleeve-bushing'].staticRadialLoadRatingN).toBe(95);

    // Live wrist-28k8 slipping-bridle coupling parity (Reconciliation #1)
    const barrel = analyzeMainspringBarrel(makeWrist28k8SlipBarrel());
    expect(barrel.usableTurns).toBeCloseTo(6.851592014, 9);
    expect(barrel.slipTorqueThresholdNmm).toBeCloseTo(4.725741922, 9);
    expect(barrel.barrelToCenterRatio).toBeCloseTo(6.25, 12);
    expect(barrel.kinematicPowerReserveHours).toBeCloseTo(42.82245, 5);

    const byInput = analyzeAutomaticRotorWinding(makeTrapH10Input());
    const byAnalysis = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ barrelInput: undefined, barrelAnalysis: barrel }),
    );
    const byExplicit = analyzeAutomaticRotorWinding(
      makeTrapH10Input({
        barrelInput: undefined,
        explicitBarrelTorqueNmm: barrel.slipTorqueThresholdNmm ?? barrel.torqueMaxNmm,
        explicitUsableTurns: barrel.usableTurns,
        explicitBarrelToCenterRatio: barrel.barrelToCenterRatio,
      }),
    );
    expect(byInput.targetBarrelTorqueNmm).toBeCloseTo(4.725741922, 9);
    expect(byAnalysis.targetBarrelTorqueNmm).toBeCloseTo(byInput.targetBarrelTorqueNmm, 12);
    expect(byExplicit.windTorqueSafetyFactor).toBeCloseTo(byInput.windTorqueSafetyFactor, 12);
    expect(byInput.massProperties.maxGravitationalTorqueNmm).toBeCloseTo(
      byInput.massProperties.staticFirstMomentGmm * NMM_PER_GFMM,
      12,
    );
    expect(byInput.massProperties.maxGravitationalTorqueGfmm).toBeCloseTo(
      byInput.massProperties.staticFirstMomentGmm,
      12,
    );
    expect(byInput.massProperties.maxGravitationalTorqueNmm * GFMM_PER_NMM).toBeCloseTo(
      byInput.massProperties.staticFirstMomentGmm,
      12,
    );
    expect(byInput.shockRadialBearingLoadN).toBeCloseTo(
      byInput.massProperties.totalMassG * 1e-3 * DEFAULT_DROP_SHOCK_G * STANDARD_GRAVITY_M_PER_S2,
      12,
    );

    // Fixed-bridle fallback uses torqueMaxNmm when slipTorqueThresholdNmm === null
    const fixedBarrel = analyzeMainspringBarrel({
      ...makeWrist28k8SlipBarrel(),
      bridleKind: 'fixed-bridle',
    });
    const byFixed = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ barrelInput: undefined, barrelAnalysis: fixedBarrel }),
    );
    expect(byFixed.targetBarrelTorqueNmm).toBeCloseTo(fixedBarrel.torqueMaxNmm, 12);
  });

  it('matches Trap H10 (tungsten Magic Lever + wrist-28k8 + 5,000 g shock) to <= 1e-6', () => {
    const res = analyzeAutomaticRotorWinding(makeTrapH10Input());
    const m = res.massProperties;

    expect(res.sourceTag).toBe('reference-default');
    expect(m.totalMassG).toBeCloseTo(2.631736, 6);
    expect(m.staticFirstMomentGmm).toBeCloseTo(16.581356, 6);
    expect(m.centroidEccentricityMm).toBeCloseTo(6.300539, 6);
    expect(m.momentOfInertiaGmm2).toBeCloseTo(277.697176, 6);
    expect(m.maxGravitationalTorqueNmm).toBeCloseTo(0.162608, 6);
    expect(m.hubMassG + m.webMassG + m.rimMassG).toBeCloseTo(m.totalMassG, 12);
    expect(res.bearingFrictionTorqueNmm).toBeCloseTo(0.000186, 6);
    expect(res.totalReductionRatio).toBeCloseTo(110.584061, 6);
    expect(res.trainEfficiency).toBeCloseTo(0.8464, 6);
    expect(res.mechanicalTorqueEfficiency).toBeCloseTo(0.71944, 6);
    expect(res.directionalCaptureFactor).toBe(1.0);
    expect(res.pawlPitchMm).toBeCloseTo(0.575959, 6);
    expect(res.pawlSkip).toBe(false);
    expect(res.deliveredBarrelTorqueNmm).toBeCloseTo(12.922045, 6);
    expect(res.windTorqueSafetyFactor).toBeCloseTo(2.734395, 6);
    expect(res.stalled).toBe(false);
    expect(res.stictionDeadZoneAngleDeg).toBeCloseTo(21.49601, 6);
    expect(res.reversalDeadAngleDeg).toBeCloseTo(36.285395, 6);
    expect(res.deadAngleCaptureFactor).toBeCloseTo(0.798414, 6);
    expect(res.effectiveOscillatoryEfficiency).toBeCloseTo(0.71944 * 0.79841447, 6);
    expect(res.barrelTurnsPer24h).toBeCloseTo(3.84, 6);
    expect(res.effectiveTurnsPerDay).toBeCloseTo(531.857589, 5);
    expect(res.rotorRevsToFullWind).toBeCloseTo(948.976877, 5);
    expect(res.estimatedHoursToFullWind).toBeCloseTo(7.908141, 6);
    expect(res.peakRotorAngularAccelRadPerS2).toBeCloseTo(663.766208, 4);
    expect(res.shockRadialBearingLoadN).toBeCloseTo(129.042575, 5);
    expect(res.bearingShockSafetyFactor).toBeCloseTo(1.394888, 6);
    expect(res.passed).toBe(true);
    expect(res.warnings).toEqual([]);
    expect(res.calculationSheetMarkdown).toBe(
      [
        '# SJ Cad Automatic Winding Rotor & Magic-Lever Analysis (`EQ-HORO-013`)',
        '',
        '- **Mechanism:** `magic-lever` | **Bearing:** `ball-bearing` | **Provenance:** `reference-default`',
        '- **Overall Status:** PASS | **Stalled:** false | **Pawl Skip:** false',
        '',
        '| Parameter | Value | Notes |',
        '| :--- | ---: | :--- |',
        '| Rotor Mass / Eccentricity | 2.631736 g | r_cm = 6.300539 mm, M_1 = 16.581356 g·mm |',
        '| Moment of Inertia (I) | 277.697176 g·mm^2 | tau_grav = 0.162608 N·mm (16.581356 gf·mm) |',
        '| Bearing Friction / Target Barrel | 0.000186 N·mm | target barrel = 4.725742 N·mm |',
        '| Ratio & Efficiency | 110.5841 : 1 | eta_torque = 71.94 %, eta_osc = 57.44 % |',
        '| Delivered Barrel Torque & SF | 12.9220 N·mm | SF_wind = 2.7344, i_min = 50.552 |',
        '| Stiction Dead-Zone Angle (phi_min) | 21.4960 deg | dead angle = 36.2854 deg (kappa = 0.7984) |',
        '| TPD (Ideal / Effective) | 531.858 TPD | ideal = 424.643 TPD (3.840 barrel rev/24h) |',
        '| Full-Wind Revolutions & Time | 948.977 rev | 7.908 h active wear |',
        '| Dynamic Angular Accel (alpha) | 663.766 rad/s^2 | tau_wrist = 0.081304 N·mm |',
        '| Drop-Shock Bearing Load & SF | 129.043 N | SF_shock = 1.3949 |',
        '',
        '### Warnings',
        '',
        '- None',
      ].join('\n') + '\n',
    );

    // Same tungsten rotor on 95 N sleeve fails 5,000 g drop shock (SF = 0.736191 < 1.0)
    const sleeveShock = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ bearingKind: 'sleeve-bushing' }),
    );
    expect(sleeveShock.bearingShockSafetyFactor).toBeCloseTo(0.736191, 6);
    expect(sleeveShock.passed).toBe(false);
    expect(sleeveShock.warnings.some((w) => w.includes('Drop-shock radial bearing overload'))).toBe(
      true,
    );

    // Advisory shock warning when 1.0 <= SF_shock < 1.25 (still passes per Reconciliation #4)
    const narrowShock = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ measuredBearingStaticLoadRatingN: 150 }),
    );
    expect(narrowShock.sourceTag).toBe('owner-measured');
    expect(narrowShock.bearingShockSafetyFactor).toBeGreaterThanOrEqual(1.0);
    expect(narrowShock.bearingShockSafetyFactor).toBeLessThan(1.25);
    expect(narrowShock.passed).toBe(true);
    expect(narrowShock.warnings.some((w) => w.includes('Advisory narrow drop-shock'))).toBe(true);
  });

  it('catches Trap H11(a) brass stall, Trap H11(b) tungsten rescue, and Trap H11(c) exact zero 180° disk (Reconciliation #3a)', () => {
    const h11a = analyzeAutomaticRotorWinding({
      rotor: makeTrapH10Rotor({
        hubThicknessMm: 0.55,
        webThicknessMm: 0.55,
        rimThicknessMm: 0.55,
        rimAlloyId: 'brass-c360',
      }),
      bearingKind: 'sleeve-bushing',
      mechanismKind: 'bidirectional-reverser',
      reverser: { totalGearRatio: 110, clutchEfficiency: 0.78, reversalDeadAngleDeg: 15 },
      barrelInput: makeWrist28k8SlipBarrel(),
    });
    expect(h11a.massProperties.totalMassG).toBeCloseTo(1.19236, 6);
    expect(h11a.massProperties.staticFirstMomentGmm).toBeCloseTo(6.00309, 6);
    expect(h11a.massProperties.maxGravitationalTorqueNmm).toBeCloseTo(0.05887, 6);
    expect(h11a.bearingFrictionTorqueNmm).toBeCloseTo(0.001146, 6);
    expect(h11a.mechanicalTorqueEfficiency).toBeCloseTo(0.558787, 6);
    expect(h11a.deliveredBarrelTorqueNmm).toBeCloseTo(3.54811, 6);
    expect(h11a.windTorqueSafetyFactor).toBeCloseTo(0.750805, 6);
    expect(h11a.stalled).toBe(true);
    expect(h11a.stictionDeadZoneAngleDeg).toBeNull();
    expect(h11a.minRequiredReductionRatio).toBeCloseTo(183.136784, 5);
    expect(h11a.pawlPitchMm).toBeNull();
    expect(h11a.pawlSkip).toBe(false);
    expect(h11a.passed).toBe(false);
    expect(h11a.calculationSheetMarkdown).toContain('STALLED');

    const h11b = analyzeAutomaticRotorWinding({
      rotor: makeTrapH10Rotor({ hubThicknessMm: 0.55, webThicknessMm: 0.55 }),
      bearingKind: 'ball-bearing',
      mechanismKind: 'bidirectional-reverser',
      reverser: { totalGearRatio: 110, clutchEfficiency: 0.78, reversalDeadAngleDeg: 15 },
      barrelInput: makeWrist28k8SlipBarrel(),
    });
    expect(h11b.massProperties.totalMassG).toBeCloseTo(2.760407, 6);
    expect(h11b.massProperties.staticFirstMomentGmm).toBeCloseTo(17.051902, 6);
    expect(h11b.deliveredBarrelTorqueNmm).toBeCloseTo(10.266576, 6);
    expect(h11b.windTorqueSafetyFactor).toBeCloseTo(2.172479, 6);
    expect(h11b.stictionDeadZoneAngleDeg).toBeCloseTo(27.447307, 6);
    expect(h11b.bearingShockSafetyFactor).toBeCloseTo(1.329868, 6);
    expect(h11b.stalled).toBe(false);
    expect(h11b.passed).toBe(true);

    // Trap H11(c) exact zero clamp at theta_s = 180° (Reconciliation #3a: NO 2.088e-15 residual!)
    const h11c = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ rotor: makeTrapH10Rotor({ sectorHalfAngleDeg: 180 }) }),
    );
    expect(h11c.massProperties.staticFirstMomentGmm).toBe(0);
    expect(h11c.massProperties.centroidEccentricityMm).toBe(0);
    expect(h11c.massProperties.maxGravitationalTorqueNmm).toBe(0);
    expect(h11c.massProperties.maxGravitationalTorqueGfmm).toBe(0);
    expect(h11c.deliveredBarrelTorqueNmm).toBe(0);
    expect(h11c.stalled).toBe(true);
    expect(h11c.stictionDeadZoneAngleDeg).toBeNull();
    expect(h11c.minRequiredReductionRatio).toBe(Number.POSITIVE_INFINITY);
    expect(h11c.passed).toBe(false);
    expect(h11c.calculationSheetMarkdown).not.toContain('NaN');

    // Non-stalled low torque margin (1.0 < SF_wind < targetTorqueMargin)
    const lowMargin = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ targetTorqueMargin: 3.0 }),
    );
    expect(lowMargin.stalled).toBe(false);
    expect(lowMargin.windTorqueSafetyFactor).toBeGreaterThan(1.0);
    expect(lowMargin.windTorqueSafetyFactor).toBeLessThan(3.0);
    expect(lowMargin.passed).toBe(false);
    expect(lowMargin.warnings.some((w) => w.includes('Low winding torque margin'))).toBe(true);
  });

  it('catches Trap H12(a) Magic-Lever pawl skip, Trap H12(b) unidirectional 90° TPD inflation, and zero-capture guard (#3b/#3c)', () => {
    const h12a = analyzeAutomaticRotorWinding(
      makeTrapH10Input({
        magicLever: {
          camEccentricityMm: 0.25,
          pawlWheelPitchRadiusMm: 2.2,
          pawlWheelTeeth: 24,
          downstreamGearRatio: 16,
          dropBacklashFraction: 0.35,
          camPawlEfficiency: 0.85,
        },
      }),
    );
    expect(h12a.pawlPitchMm).toBeCloseTo(0.575959, 6);
    expect(h12a.pawlSkip).toBe(true);
    expect(h12a.reversalDeadAngleDeg).toBeCloseTo(72.57079, 5);
    expect(h12a.deadAngleCaptureFactor).toBeCloseTo(0.596829, 6);
    expect(h12a.effectiveTurnsPerDay).toBeCloseTo(1422.996659, 4);
    expect(h12a.passed).toBe(false);
    expect(h12a.warnings.some((w) => w.includes('pawl skip'))).toBe(true);

    const h12b = analyzeAutomaticRotorWinding({
      rotor: makeTrapH10Rotor(),
      bearingKind: 'ball-bearing',
      mechanismKind: 'unidirectional-clutch',
      reverser: { totalGearRatio: 150, clutchEfficiency: 0.88, reversalDeadAngleDeg: 14 },
      stageEfficiencies: [0.92, 0.92, 0.92],
      wristSwingAngleDeg: 90,
      barrelInput: makeWrist28k8SlipBarrel(),
    });
    expect(h12b.idealTurnsPerDay).toBeCloseTo(576.0, 6);
    expect(h12b.directionalCaptureFactor).toBe(0.5);
    expect(h12b.deadAngleCaptureFactor).toBeCloseTo(0.84444444, 6);
    expect(h12b.effectiveTurnsPerDay).toBeCloseTo(1364.210526, 5);
    expect(h12b.rotorRevsToFullWind).toBeCloseTo(2434.118215, 4);
    expect(h12b.estimatedHoursToFullWind).toBeCloseTo(20.284318, 5);
    expect(h12b.passed).toBe(true);

    // Reconciliation #3c: zero-capture guard when wristSwingAngleDeg <= reversalDeadAngleDeg
    const zeroCap = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ wristSwingAngleDeg: 30 }),
    );
    expect(zeroCap.deadAngleCaptureFactor).toBe(0);
    expect(zeroCap.effectiveTurnsPerDay).toBe(Number.POSITIVE_INFINITY);
    expect(zeroCap.rotorRevsToFullWind).toBe(Number.POSITIVE_INFINITY);
    expect(zeroCap.estimatedHoursToFullWind).toBe(Number.POSITIVE_INFINITY);
    expect(zeroCap.passed).toBe(false);
    expect(zeroCap.warnings.some((w) => w.includes('Zero oscillatory capture'))).toBe(true);
    expect(zeroCap.calculationSheetMarkdown).toContain('Infinity');
    expect(zeroCap.calculationSheetMarkdown).not.toContain('NaN');
  });

  it('evaluates all 5 CASE_ROTOR_WORKBENCH_PRESETS with K-08 3x LF-only determinism and owner-measured overrides', () => {
    const presetIds: readonly CaseRotorWorkbenchPresetId[] = [
      'dive-200m-magic-lever',
      'dress-50m-twin-reverser',
      'tool-300m-crown-stem',
      'unidirectional-90deg-desk',
      'brass-stall-trap-demo',
    ];
    for (const presetId of presetIds) {
      const preset = CASE_ROTOR_WORKBENCH_PRESETS[presetId];
      const runs = [0, 1, 2].map(() => evaluateCaseRotorWorkbench(preset));
      expect(runs[0]!.benchSheetMarkdown).toBe(runs[1]!.benchSheetMarkdown);
      expect(runs[1]!.benchSheetMarkdown).toBe(runs[2]!.benchSheetMarkdown);
      expect(runs[0]!.reportJson).toBe(runs[1]!.reportJson);
      expect(runs[1]!.reportJson).toBe(runs[2]!.reportJson);
      expect(runs[0]!.benchSheetMarkdown).not.toContain('\r');
      expect(runs[0]!.benchSheetMarkdown).not.toContain('NaN');
      expect(runs[0]!.reportJson).not.toContain('NaN');

      const { benchSheetMarkdown: _bm, reportJson: _bj, ...benchCore } = runs[0]!;
      expect(renderCaseRotorBenchMarkdown(benchCore)).toBe(runs[0]!.benchSheetMarkdown);
      expect(serializeCaseRotorBenchJson(benchCore)).toBe(runs[0]!.reportJson);

      const { calculationSheetMarkdown: _wm, reportJson: _wj, ...windCore } = runs[0]!.winding;
      expect(renderAutomaticRotorMarkdown(windCore)).toBe(runs[0]!.winding.calculationSheetMarkdown);
      expect(serializeAutomaticRotorJson(windCore)).toBe(runs[0]!.winding.reportJson);

      if (presetId === 'brass-stall-trap-demo') {
        expect(runs[0]!.sealing.passed).toBe(false);
        expect(runs[0]!.winding.passed).toBe(false);
        expect(runs[0]!.allPassed).toBe(false);
        expect(runs[0]!.warnings).toEqual([
          ...runs[0]!.sealing.warnings,
          ...runs[0]!.winding.warnings,
        ]);
        expect(runs[0]!.warnings.length).toBeGreaterThanOrEqual(2);
        expect(runs[0]!.benchSheetMarkdown).toContain('- **Overall Workbench Status:** FAIL');
        expect(runs[0]!.benchSheetMarkdown).toContain(
          '- **Case O-Ring Sealing (`EQ-HORO-012`):** FAIL (`5-atm-50m`, SF_ext = 0.455)',
        );
        expect(runs[0]!.benchSheetMarkdown).toContain(
          '- **Automatic Rotor Winding (`EQ-HORO-013`):** FAIL (SF_wind = 0.751, TPD_eff = 460.8)',
        );
      } else {
        expect(runs[0]!.sealing.passed).toBe(true);
        expect(runs[0]!.winding.passed).toBe(true);
        expect(runs[0]!.allPassed).toBe(true);
        expect(runs[0]!.warnings).toEqual([]);
      }
    }

    // Exact combined bench sheet format check & single-failure allPassed checks (kills && -> || mutant!)
    const diveBench = evaluateCaseRotorWorkbench(CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever']);
    expect(diveBench.benchSheetMarkdown).toBe(
      [
        '# SJ Cad Case Sealing & Automatic Rotor Workbench (`dive-200m-magic-lever`)',
        '',
        '- **Overall Workbench Status:** PASS',
        '- **Case O-Ring Sealing (`EQ-HORO-012`):** PASS (`30-atm-300m-plus`, SF_ext = 5.196)',
        '- **Automatic Rotor Winding (`EQ-HORO-013`):** PASS (SF_wind = 2.734, TPD_eff = 531.9)',
        '',
        '---',
        '',
        diveBench.sealing.calculationSheetMarkdown.trimEnd(),
        '',
        '---',
        '',
        diveBench.winding.calculationSheetMarkdown.trimEnd(),
      ].join('\n') + '\n',
    );
    const sealOnlyFail = evaluateCaseRotorWorkbench({
      ...CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever'],
      sealing: CASE_ROTOR_WORKBENCH_PRESETS['brass-stall-trap-demo'].sealing,
    });
    expect(sealOnlyFail.sealing.passed).toBe(false);
    expect(sealOnlyFail.winding.passed).toBe(true);
    expect(sealOnlyFail.allPassed).toBe(false);
    expect(sealOnlyFail.warnings).toEqual(sealOnlyFail.sealing.warnings);

    const windOnlyFail = evaluateCaseRotorWorkbench({
      ...CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever'],
      winding: CASE_ROTOR_WORKBENCH_PRESETS['brass-stall-trap-demo'].winding,
    });
    expect(windOnlyFail.sealing.passed).toBe(true);
    expect(windOnlyFail.winding.passed).toBe(false);
    expect(windOnlyFail.allPassed).toBe(false);
    expect(windOnlyFail.warnings).toEqual(windOnlyFail.winding.warnings);

    // Exact boundary acceptances (inclusive edges: bore=0, teeth=4, drop=0/1, eff=1, dead=0/180, margin=1, SF_shock=1.0/1.25)
    const edgeOk = analyzeAutomaticRotorWinding(
      makeTrapH10Input({
        rotor: makeTrapH10Rotor({ boreRadiusMm: 0 }),
        measuredBearingFrictionCoeff: 0,
        wristAccelerationG: 0,
        targetTorqueMargin: 1.0,
        stageEfficiencies: [1.0],
        magicLever: {
          camEccentricityMm: 1.0,
          pawlWheelPitchRadiusMm: 1.0,
          pawlWheelTeeth: 4,
          downstreamGearRatio: 64,
          dropBacklashFraction: 0,
          camPawlEfficiency: 1.0,
        },
      }),
    );
    expect(edgeOk.bearingFrictionTorqueNmm).toBe(0);
    expect(edgeOk.wristAccelTorqueNmm).toBe(0);
    expect(edgeOk.reversalDeadAngleDeg).toBe(0);
    expect(edgeOk.deadAngleCaptureFactor).toBe(1);
    expect(edgeOk.trainEfficiency).toBe(1);
    expect(edgeOk.passed).toBe(true);

    const exactShock1 = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ measuredBearingStaticLoadRatingN: diveBench.winding.shockRadialBearingLoadN }),
    );
    expect(exactShock1.bearingShockSafetyFactor).toBeCloseTo(1.0, 12);
    expect(exactShock1.passed).toBe(true);
    expect(exactShock1.warnings.some((w) => w.includes('Advisory narrow drop-shock'))).toBe(true);

    const exactShock125 = analyzeAutomaticRotorWinding(
      makeTrapH10Input({
        measuredBearingStaticLoadRatingN: diveBench.winding.shockRadialBearingLoadN * 1.25,
      }),
    );
    expect(exactShock125.bearingShockSafetyFactor).toBeCloseTo(1.25, 12);
    expect(exactShock125.warnings).toEqual([]);

    const exactMargin = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ targetTorqueMargin: diveBench.winding.windTorqueSafetyFactor }),
    );
    expect(exactMargin.passed).toBe(true);
    expect(exactMargin.warnings).toEqual([]);

    // Owner-measured overrides flip sourceTag
    const measuredDensity = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ rotor: makeTrapH10Rotor({ measuredRimDensityGPerCm3: 19.3 }) }),
    );
    expect(measuredDensity.sourceTag).toBe('owner-measured');
    expect(measuredDensity.massProperties.totalMassG).toBeGreaterThan(2.631736);

    const measuredMu = analyzeAutomaticRotorWinding(
      makeTrapH10Input({ measuredBearingFrictionCoeff: 0.01, measuredBearingRadiusMm: 1.5 }),
    );
    expect(measuredMu.sourceTag).toBe('owner-measured');
  });

  it('validates all rotor, bearing, mechanism, barrel-coupling, and shock error paths', () => {
    const expectCode = (fn: () => unknown, code: string) => {
      try {
        fn();
        expect.unreachable('Expected HorologyWindingError');
      } catch (err) {
        expect(err).toBeInstanceOf(HorologyWindingError);
        expect((err as HorologyWindingError).name).toBe('HorologyWindingError');
        expect((err as HorologyWindingError).code).toBe(code);
      }
    };

    expectCode(
      () => computeCompositeRotorMassProperties(makeTrapH10Rotor({ boreRadiusMm: -0.1 })),
      'INVALID_ROTOR_GEOMETRY',
    );
    expectCode(
      () => computeCompositeRotorMassProperties(makeTrapH10Rotor({ hubOuterRadiusMm: 1.2 })),
      'INVALID_ROTOR_GEOMETRY',
    );
    expectCode(
      () => computeCompositeRotorMassProperties(makeTrapH10Rotor({ webOuterRadiusMm: 3.0 })),
      'INVALID_ROTOR_GEOMETRY',
    );
    expectCode(
      () => computeCompositeRotorMassProperties(makeTrapH10Rotor({ rimOuterRadiusMm: 9.5 })),
      'INVALID_ROTOR_GEOMETRY',
    );
    expectCode(
      () => computeCompositeRotorMassProperties(makeTrapH10Rotor({ rimThicknessMm: 0 })),
      'INVALID_ROTOR_GEOMETRY',
    );
    expectCode(
      () => computeCompositeRotorMassProperties(makeTrapH10Rotor({ sectorHalfAngleDeg: 0 })),
      'INVALID_ROTOR_GEOMETRY',
    );
    expectCode(
      () => computeCompositeRotorMassProperties(makeTrapH10Rotor({ sectorHalfAngleDeg: 181 })),
      'INVALID_ROTOR_GEOMETRY',
    );
    expectCode(
      () =>
        computeCompositeRotorMassProperties(
          makeTrapH10Rotor({ hubAlloyId: 'unobtanium' as RotorAlloyId }),
        ),
      'INVALID_ROTOR_GEOMETRY',
    );
    expectCode(
      () => computeCompositeRotorMassProperties(makeTrapH10Rotor({ measuredRimDensityGPerCm3: 0 })),
      'INVALID_ROTOR_GEOMETRY',
    );
    expectCode(
      () =>
        analyzeAutomaticRotorWinding(
          makeTrapH10Input({ bearingKind: 'air-bearing' as RotorBearingKind }),
        ),
      'INVALID_BEARING_PARAMS',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ measuredBearingFrictionCoeff: -0.01 })),
      'INVALID_BEARING_PARAMS',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ measuredBearingRadiusMm: 0 })),
      'INVALID_BEARING_PARAMS',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ measuredBearingStaticLoadRatingN: 0 })),
      'INVALID_BEARING_PARAMS',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ wristSwingAngleDeg: 0 })),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ wristAccelerationG: -0.1 })),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ wristCadenceRevPerHour: 0 })),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ dropShockG: 0 })),
      'INVALID_SHOCK_PARAMS',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ targetTorqueMargin: 0.9 })),
      'INVALID_BARREL_COUPLING',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ barrelInput: undefined })),
      'INVALID_BARREL_COUPLING',
    );
    expectCode(
      () =>
        analyzeAutomaticRotorWinding(
          makeTrapH10Input({
            barrelInput: undefined,
            explicitBarrelTorqueNmm: 0,
            explicitUsableTurns: 6,
            explicitBarrelToCenterRatio: 6,
          }),
        ),
      'INVALID_BARREL_COUPLING',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ magicLever: undefined })),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () =>
        analyzeAutomaticRotorWinding(
          makeTrapH10Input({
            magicLever: {
              camEccentricityMm: 0.5,
              pawlWheelPitchRadiusMm: 2.2,
              pawlWheelTeeth: 3,
              downstreamGearRatio: 16,
            },
          }),
        ),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () =>
        analyzeAutomaticRotorWinding(
          makeTrapH10Input({
            magicLever: {
              camEccentricityMm: 0.5,
              pawlWheelPitchRadiusMm: 2.2,
              pawlWheelTeeth: 24,
              downstreamGearRatio: 16,
              dropBacklashFraction: 1.5,
            },
          }),
        ),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () =>
        analyzeAutomaticRotorWinding(
          makeTrapH10Input({
            magicLever: {
              camEccentricityMm: 0.5,
              pawlWheelPitchRadiusMm: 2.2,
              pawlWheelTeeth: 24,
              downstreamGearRatio: 16,
              camPawlEfficiency: 1.2,
            },
          }),
        ),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () =>
        analyzeAutomaticRotorWinding(
          makeTrapH10Input({ mechanismKind: 'bidirectional-reverser', reverser: undefined }),
        ),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () =>
        analyzeAutomaticRotorWinding(
          makeTrapH10Input({
            mechanismKind: 'bidirectional-reverser',
            reverser: { totalGearRatio: 110, clutchEfficiency: 0 },
          }),
        ),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () =>
        analyzeAutomaticRotorWinding(
          makeTrapH10Input({
            mechanismKind: 'bidirectional-reverser',
            reverser: { totalGearRatio: 110, reversalDeadAngleDeg: 185 },
          }),
        ),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () =>
        analyzeAutomaticRotorWinding(
          makeTrapH10Input({ mechanismKind: 'bad-mech' as 'magic-lever' }),
        ),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ stageEfficiencies: [] })),
      'INVALID_WINDING_MECHANISM',
    );
    expectCode(
      () => analyzeAutomaticRotorWinding(makeTrapH10Input({ stageEfficiencies: [0.92, 1.05] })),
      'INVALID_WINDING_MECHANISM',
    );
  });
});
