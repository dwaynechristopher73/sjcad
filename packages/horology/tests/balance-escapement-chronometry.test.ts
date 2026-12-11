import { describe, expect, it } from 'vitest';
import {
  analyzeBalanceHairspringOscillator,
  analyzeMainspringBarrel,
  balanceInertiaGmm2ToKgM2,
  BESSEL_J1_FIRST_ZERO_RAD,
  besselJ1,
  CALIBER_CHRONOMETRY_PRESETS,
  computeTimegrapherIndicatedAmplitudeDeg,
  evaluateEscapementAndTimegrapher,
  evaluateHorologyChronometryWorkbench,
  evaluateIso3159CoscAudit,
  evaluateIso3159CriteriaFromMetrics,
  evaluatePoiseErrorCurve,
  getCaliberChronometryPreset,
  HAIRSPRING_ALLOY_CATALOG,
  hairspringStiffnessNmmToNm,
  HorologyChronometryError,
  ISO_3159_NON_ACCREDITATION_DISCLAIMER,
  ISO_3159_THRESHOLDS,
  POISE_NULL_AMPLITUDE_DEG,
  renderChronometryTimingSheetMarkdown,
  resolveIso3159Category,
  serializeChronometryReportJson,
  type BalanceHairspringInput,
  type CaliberChronometryPresetId,
  type HairspringAlloyId,
  type Iso3159Category,
  type Iso3159CriteriaMetricsInput,
} from '../src/chronometry/index.js';

describe('EQ-HORO-011: Balance-Hairspring Oscillator, Bessel J_1 Poise, Escapement & ISO 3159 / COSC (Trap H2–H6)', () => {
  it('verifies hairspring alloy catalog provenance (Trap H6) and Trap H2 unit conversions across 18k/21.6k/28.8k/36k vph', () => {
    const alloyIds: readonly HairspringAlloyId[] = ['nivarox-1', 'elinvar', 'silicon-sio2'];
    for (const id of alloyIds) {
      const spec = HAIRSPRING_ALLOY_CATALOG[id];
      expect(spec.id).toBe(id);
      expect(spec.label.length).toBeGreaterThan(5);
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.citationNote).toContain('TODO-OWNER');
    }
    expect(HAIRSPRING_ALLOY_CATALOG['nivarox-1'].thermalRateCoeffSPerDayPerC).toBe(-0.18);
    expect(HAIRSPRING_ALLOY_CATALOG['nivarox-1'].isNonMagnetic).toBe(true);
    expect(HAIRSPRING_ALLOY_CATALOG.elinvar.thermalRateCoeffSPerDayPerC).toBe(-0.35);
    expect(HAIRSPRING_ALLOY_CATALOG.elinvar.isNonMagnetic).toBe(false);
    expect(HAIRSPRING_ALLOY_CATALOG['silicon-sio2'].thermalRateCoeffSPerDayPerC).toBe(-0.05);
    expect(HAIRSPRING_ALLOY_CATALOG['silicon-sio2'].isNonMagnetic).toBe(true);

    expect(balanceInertiaGmm2ToKgM2(2.5378957)).toBeCloseTo(2.5378957e-9, 18);
    expect(hairspringStiffnessNmmToNm(1.25)).toBeCloseTo(1.25e-3, 15);

    // Exact A21 Trap H2 worked reference: E = 185,000 MPa (elinvar), b = 0.18 mm, h = 0.035 mm, L = 190 mm
    // k = 6.26200658e-4 N*mm/rad; 1 g*mm^2 === 1,000 mg*mm^2
    const cases: readonly [number, number][] = [
      [18_000, 2.5378957],
      [21_600, 1.7624276],
      [28_800, 0.9913655],
      [36_000, 0.6344739],
    ];
    for (const [targetVph, inertiaGmm2] of cases) {
      const res = analyzeBalanceHairspringOscillator({
        balanceInertiaGmm2: inertiaGmm2,
        balanceMassG: 0.12,
        hairspringAlloyId: 'elinvar',
        hairspringCurveKind: 'phillips-overcoil',
        bladeHeightBMm: 0.18,
        radialThicknessHMm: 0.035,
        activeLengthMm: 190,
        poiseErrorUm: 0.2,
        nominalAmplitudeDeg: 270,
      });
      expect(res.stiffnessNmmPerRad).toBeCloseTo(6.262006578947369e-4, 12);
      expect(res.stiffnessNmPerRad).toBeCloseTo(6.262006578947369e-7, 15);
      expect(Math.abs(res.beatRateVph - targetVph) / targetVph).toBeLessThan(1e-6);
      expect(res.periodS).toBeCloseTo(1 / res.frequencyHz, 12);
      expect(res.halfPeriodBeatMs).toBeCloseTo(500 / res.frequencyHz, 12);
      expect(res.warnings.some((w) => w.includes('magnetically susceptible'))).toBe(true);
    }

    // Trap H2 axis-swap guard: radialThicknessHMm >= bladeHeightBMm MUST throw
    expect(() =>
      analyzeBalanceHairspringOscillator({
        balanceInertiaGmm2: 0.76662,
        balanceMassG: 0.08,
        hairspringAlloyId: 'nivarox-1',
        hairspringCurveKind: 'phillips-overcoil',
        bladeHeightBMm: 0.032,
        radialThicknessHMm: 0.14,
        activeLengthMm: 150,
        poiseErrorUm: 0.2,
        nominalAmplitudeDeg: 270,
      }),
    ).toThrow(HorologyChronometryError);

    expect(() =>
      analyzeBalanceHairspringOscillator({
        balanceInertiaGmm2: 0.76662,
        balanceMassG: 0.08,
        hairspringAlloyId: 'nivarox-1',
        hairspringCurveKind: 'phillips-overcoil',
        bladeHeightBMm: 0.1,
        radialThicknessHMm: 0.1,
        activeLengthMm: 150,
        poiseErrorUm: 0.2,
        nominalAmplitudeDeg: 270,
      }),
    ).toThrow(HorologyChronometryError);
  });

  it('proves exact IEEE-754 besselJ1(x), 219.540580 deg poise null, sign reversal, and Phillips vs Flat isochronism (Trap H3)', () => {
    expect(Object.is(besselJ1(0), 0)).toBe(true);
    expect(besselJ1(-2.5)).toBeCloseTo(-besselJ1(2.5), 15);
    expect(besselJ1(1.0)).toBeCloseTo(0.44005058574493355, 14);
    expect(besselJ1(14.0)).toBeCloseTo(0.1333751546987933, 11);
    expect(besselJ1(Math.PI) / Math.PI).toBeCloseTo(0.09059588, 7);
    expect(Math.abs(besselJ1(BESSEL_J1_FIRST_ZERO_RAD))).toBeLessThanOrEqual(1e-14);
    expect(POISE_NULL_AMPLITUDE_DEG).toBeCloseTo(219.54058, 5);
    // Asymptotic Hankel branch (|x| > 14): known J_1(15) = 0.2051040386135228, J_1(20) = 0.06683312417585004
    expect(besselJ1(15.0)).toBeCloseTo(0.2051040386135228, 12);
    expect(besselJ1(20.0)).toBeCloseTo(0.06683312417585004, 12);
    expect(besselJ1(-20.0)).toBeCloseTo(-0.06683312417585004, 12);
    expect(() => besselJ1(Number.NaN)).toThrow(HorologyChronometryError);
    expect(() => besselJ1(Infinity)).toThrow(HorologyChronometryError);

    // R28 poise benchmark: 1 um poise, m = 0.08 g, I = 1.2 g*mm^2, 4 Hz
    // Solve L so f_0 = 4 Hz exact for Nivarox-1 b=0.14, h=0.032:
    const kTargetNm = 1.2e-9 * (2 * Math.PI * 4) ** 2;
    const activeL = (190_000 * 0.14 * 0.032 ** 3) / (12 * (kTargetNm * 1e3));
    const poiseInput: BalanceHairspringInput = {
      balanceInertiaGmm2: 1.2,
      balanceMassG: 0.08,
      hairspringAlloyId: 'nivarox-1',
      hairspringCurveKind: 'phillips-overcoil',
      bladeHeightBMm: 0.14,
      radialThicknessHMm: 0.032,
      activeLengthMm: activeL,
      poiseErrorUm: 1.0,
      nominalAmplitudeDeg: 280,
    };

    const curve = evaluatePoiseErrorCurve(poiseInput, [
      180,
      POISE_NULL_AMPLITUDE_DEG,
      270,
      300,
    ]);
    const at180 = curve[0]!;
    const atNull = curve[1]!;
    const at270 = curve[2]!;
    const at300 = curve[3]!;

    expect(at180.verticalRateDeltaSPerDay).toBeGreaterThan(0);
    expect(at180.verticalRateDeltaSPerDay).toBeCloseTo(8.102, 2);
    expect(Math.abs(atNull.verticalRateDeltaSPerDay)).toBeLessThanOrEqual(1e-9);
    expect(at270.verticalRateDeltaSPerDay).toBeLessThan(0);
    expect(at270.verticalRateDeltaSPerDay).toBeCloseTo(-5.345, 2);
    expect(at300.verticalRateDeltaSPerDay).toBeLessThan(0);
    expect(at300.verticalRateDeltaSPerDay).toBeCloseTo(-5.885, 2);

    // Phillips overcoil vs flat hairspring isochronism differential
    const phillips = analyzeBalanceHairspringOscillator(poiseInput);
    const flat = analyzeBalanceHairspringOscillator({
      ...poiseInput,
      hairspringCurveKind: 'flat-hairspring',
    });
    expect(phillips.hairspringIsochronismDeltaSPerDay).toBeLessThan(0.8);
    expect(flat.hairspringIsochronismDeltaSPerDay).toBeCloseTo(
      12 * phillips.hairspringIsochronismDeltaSPerDay,
      10,
    );
    expect(flat.hairspringIsochronismDeltaSPerDay).toBeGreaterThan(3.0);
    expect(flat.warnings.some((w) => w.includes('Flat hairspring'))).toBe(true);
    expect(phillips.warnings.some((w) => w.includes('Static poise error'))).toBe(true);
  });

  it('proves Trap H4 49 -> 52 deg acoustic lift-angle sensitivity (286.531 deg), Swiss lever composition, and beat-error bounds', () => {
    // Exact A21 Trap H4 worked proof: true 49 deg -> assumed 52 deg at 270 deg => 286.531 deg (+16.531 deg, +6.12%)
    const sensitivity = computeTimegrapherIndicatedAmplitudeDeg(49, 52, 270, 4.0);
    expect(sensitivity.indicatedAmplitudeDeg).toBeCloseTo(286.530612, 3);
    expect(sensitivity.amplitudeErrorDeg).toBeCloseTo(16.530612, 3);
    expect(sensitivity.amplitudeErrorPercent).toBeCloseTo(6.12245, 3);
    expect(sensitivity.impulseDurationMs).toBeCloseTo(
      (Math.asin(49 / 540) / (Math.PI * 4.0)) * 1000,
      10,
    );

    const preset = getCaliberChronometryPreset('wrist-28k8');
    const barrel = analyzeMainspringBarrel(preset.barrel);
    const osc = analyzeBalanceHairspringOscillator(preset.balance);

    // Clean pass composing analyzeSwissLeverEscapement()
    const cleanAudit = evaluateEscapementAndTimegrapher(osc, barrel, preset.timegrapher);
    expect(cleanAudit.swissLever.teeth).toBe(15);
    expect(cleanAudit.swissLever.halfBeatEscapeAdvanceDeg).toBeCloseTo(12.0, 12);
    expect(cleanAudit.swissLever.hasPositiveDrawOnBothStones).toBe(true);
    expect(cleanAudit.palletForkLiftAngleDeg).toBeCloseTo(10.5, 12);
    expect(cleanAudit.balanceLiftAngleDeg).toBe(52);
    expect(cleanAudit.impliedLeverRatio).toBeCloseTo(52 / 10.5, 12);
    expect(cleanAudit.workshopBeatErrorPass).toBe(true);
    expect(cleanAudit.beatErrorSeverity).toBe('ok');
    expect(cleanAudit.amplitudeStatus).toBe('optimal');
    expect(cleanAudit.predictedAmplitudeFullWindDeg).toBeGreaterThan(220);
    expect(cleanAudit.predictedAmplitudeFullWindDeg).toBeLessThan(330);
    expect(cleanAudit.predictedAmplitude24hDeg).toBeLessThan(
      cleanAudit.predictedAmplitudeFullWindDeg,
    );
    expect(cleanAudit.predictedAmplitude24hDeg).toBeGreaterThan(200);
    expect(cleanAudit.liftAngleSensitivityDegPerDeg).toBeCloseTo(
      cleanAudit.predictedAmplitudeFullWindDeg / 52,
      10,
    );
    const expectedPescUw =
      ((Math.PI *
        osc.frequencyHz *
        osc.balanceInertiaKgM2 *
        osc.angularFrequencyRadPerS ** 2 *
        ((cleanAudit.predictedAmplitudeFullWindDeg * Math.PI) / 180) ** 2) /
        (300 * 0.4)) *
      1e6;
    expect(cleanAudit.computedEscapementPowerUw).toBeCloseTo(expectedPescUw, 10);
    expect(cleanAudit.liftAngleAmplitudeErrorDeg).toBeCloseTo(0, 12);
    expect(cleanAudit.passed).toBe(true);

    // Short < 24h kinematic barrel exercises windFractionAt24h = 0 clamp cleanly
    const shortBarrel = analyzeMainspringBarrel({
      ...preset.barrel,
      goingTrain: { ...preset.barrel.goingTrain, barrelToCenterRatio: 2.0 },
    });
    const shortAudit = evaluateEscapementAndTimegrapher(osc, shortBarrel, preset.timegrapher);
    expect(shortAudit.predictedAmplitude24hDeg).toBeLessThan(shortAudit.predictedAmplitudeFullWindDeg);

    // Lift-angle mismatch warnings (both positive & negative error signs) and boundary lift angles [30, 65]
    const mismatchAudit = evaluateEscapementAndTimegrapher(osc, barrel, {
      ...preset.timegrapher,
      balanceLiftAngleDeg: 49,
      assumedTimegrapherLiftAngleDeg: 52,
    });
    expect(mismatchAudit.liftAngleAmplitudeErrorDeg).toBeGreaterThan(10);
    expect(mismatchAudit.warnings.some((w) => w.includes('lift-angle mismatch') && w.includes('+'))).toBe(true);

    const underMismatch = evaluateEscapementAndTimegrapher(osc, barrel, {
      ...preset.timegrapher,
      balanceLiftAngleDeg: 52,
      assumedTimegrapherLiftAngleDeg: 49,
    });
    expect(underMismatch.liftAngleAmplitudeErrorDeg).toBeLessThan(-10);
    expect(underMismatch.warnings.some((w) => w.includes('lift-angle mismatch') && !w.includes('+'))).toBe(true);

    // Exact beat error boundary values: 0.0, 0.5, 0.8, 1.5
    expect(
      evaluateEscapementAndTimegrapher(osc, barrel, { ...preset.timegrapher, beatErrorMs: 0 })
        .workshopBeatErrorPass,
    ).toBe(true);
    expect(
      evaluateEscapementAndTimegrapher(osc, barrel, { ...preset.timegrapher, beatErrorMs: 0.5 })
        .workshopBeatErrorPass,
    ).toBe(true);
    expect(
      evaluateEscapementAndTimegrapher(osc, barrel, { ...preset.timegrapher, beatErrorMs: 0.8 })
        .beatErrorSeverity,
    ).toBe('ok');
    expect(
      evaluateEscapementAndTimegrapher(osc, barrel, { ...preset.timegrapher, beatErrorMs: 1.5 })
        .beatErrorSeverity,
    ).toBe('warning');

    // Exact lift angle & Q inclusive bounds [30, 65] and [20, 2000]
    expect(
      evaluateEscapementAndTimegrapher(osc, barrel, {
        ...preset.timegrapher,
        balanceLiftAngleDeg: 30,
        oscillatorQualityFactor: 20,
      }).balanceLiftAngleDeg,
    ).toBe(30);
    expect(
      evaluateEscapementAndTimegrapher(osc, barrel, {
        ...preset.timegrapher,
        balanceLiftAngleDeg: 65,
        oscillatorQualityFactor: 2000,
      }).balanceLiftAngleDeg,
    ).toBe(65);

    // Beat error thresholds: 0.6 ms advisory, 1.0 ms warning, 1.6 ms fail
    const advisory = evaluateEscapementAndTimegrapher(osc, barrel, {
      ...preset.timegrapher,
      beatErrorMs: 0.6,
    });
    expect(advisory.workshopBeatErrorPass).toBe(false);
    expect(advisory.beatErrorSeverity).toBe('ok');
    expect(advisory.warnings.some((w) => w.includes('0.50 ms workshop target'))).toBe(true);

    const warn = evaluateEscapementAndTimegrapher(osc, barrel, {
      ...preset.timegrapher,
      beatErrorMs: 1.0,
    });
    expect(warn.beatErrorSeverity).toBe('warning');
    expect(warn.passed).toBe(true);

    const failBeat = evaluateEscapementAndTimegrapher(osc, barrel, {
      ...preset.timegrapher,
      beatErrorMs: 1.6,
    });
    expect(failBeat.beatErrorSeverity).toBe('fail');
    expect(failBeat.passed).toBe(false);

    // Negative draw failure composed directly from analyzeSwissLeverEscapement()
    const badDraw = evaluateEscapementAndTimegrapher(osc, barrel, {
      ...preset.timegrapher,
      escapementParams: { teeth: 15, entryDrawAngleDeg: 4.0, exitDrawAngleDeg: 14.0, frictionCoefficient: 0.12 },
    });
    expect(badDraw.swissLever.hasPositiveDrawOnBothStones).toBe(false);
    expect(badDraw.passed).toBe(false);
    expect(badDraw.warnings.some((w) => w.includes('positive draw margin'))).toBe(true);

    // Low-stall-risk and high-rebanking-risk amplitude statuses
    const lowAmp = evaluateEscapementAndTimegrapher(osc, barrel, {
      ...preset.timegrapher,
      oscillatorQualityFactor: 80,
      escapementEfficiency: 0.25,
    });
    expect(lowAmp.amplitudeStatus).toBe('low-stall-risk');
    expect(lowAmp.passed).toBe(false);

    const highAmp = evaluateEscapementAndTimegrapher(osc, barrel, {
      ...preset.timegrapher,
      oscillatorQualityFactor: 900,
      escapementEfficiency: 0.65,
    });
    expect(highAmp.amplitudeStatus).toBe('high-rebanking-risk');
    expect(highAmp.passed).toBe(false);
  });

  it('enforces all 7 ISO 3159 / COSC criteria for BOTH Category 1 and Category 2 with exact signed vs unsigned bounds (Trap H5)', () => {
    // Category classification boundaries: D <= 20 mm AND area <= 314 mm^2 => category-2
    expect(resolveIso3159Category()).toBe('category-1');
    expect(resolveIso3159Category({ movementDiameterMm: 20.0, movementAreaMm2: 314.0 })).toBe(
      'category-2',
    );
    expect(resolveIso3159Category({ movementDiameterMm: 18.0 })).toBe('category-2');
    expect(resolveIso3159Category({ movementDiameterMm: 20.01 })).toBe('category-1');
    expect(resolveIso3159Category({ movementDiameterMm: 20.0, movementAreaMm2: 314.1 })).toBe(
      'category-1',
    );
    expect(resolveIso3159Category({ movementDiameterMm: 20.0 })).toBe('category-1');
    expect(resolveIso3159Category({ movementAreaMm2: 314 })).toBe('category-2');
    expect(resolveIso3159Category({ movementAreaMm2: 315 })).toBe('category-1');
    expect(resolveIso3159Category({ category: 'category-2' })).toBe('category-2');

    const categories: readonly Iso3159Category[] = ['category-1', 'category-2'];
    for (const cat of categories) {
      const t = ISO_3159_THRESHOLDS[cat];
      const basePass: Iso3159CriteriaMetricsInput = {
        category: cat,
        meanDailyRateSPerDay: 0,
        meanDailyVariationSPerDay: 0.5,
        greatestDailyVariationSPerDay: 1.0,
        verticalMinusHorizontalSPerDay: 0.5,
        maxPositionalSpreadSPerDay: 2.0,
        thermalCoeffSPerDayPerC: -0.1,
        resumptionOfRateSPerDay: 0.2,
      };
      expect(evaluateIso3159CriteriaFromMetrics(basePass).allCriteriaPassed).toBe(true);

      // Criterion 1: signed meanDailyRate [min, max]
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          meanDailyRateSPerDay: t.meanDailyRateMinSPerDay,
        }).meanDailyRatePass,
      ).toBe(true);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          meanDailyRateSPerDay: t.meanDailyRateMinSPerDay - 1e-4,
        }).meanDailyRatePass,
      ).toBe(false);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          meanDailyRateSPerDay: t.meanDailyRateMaxSPerDay,
        }).meanDailyRatePass,
      ).toBe(true);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          meanDailyRateSPerDay: t.meanDailyRateMaxSPerDay + 1e-4,
        }).meanDailyRatePass,
      ).toBe(false);

      // Criterion 2: unsigned meanDailyVariation <= max
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          meanDailyVariationSPerDay: t.maxMeanDailyVariationSPerDay,
        }).meanDailyVariationPass,
      ).toBe(true);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          meanDailyVariationSPerDay: t.maxMeanDailyVariationSPerDay + 1e-4,
        }).meanDailyVariationPass,
      ).toBe(false);

      // Criterion 3: unsigned greatestDailyVariation <= max
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          greatestDailyVariationSPerDay: t.maxGreatestDailyVariationSPerDay,
        }).greatestDailyVariationPass,
      ).toBe(true);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          greatestDailyVariationSPerDay: t.maxGreatestDailyVariationSPerDay + 1e-4,
        }).greatestDailyVariationPass,
      ).toBe(false);

      // Criterion 4: signed asymmetric verticalMinusHorizontal [min, max]
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          verticalMinusHorizontalSPerDay: t.verticalMinusHorizontalMinSPerDay,
        }).verticalMinusHorizontalPass,
      ).toBe(true);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          verticalMinusHorizontalSPerDay: t.verticalMinusHorizontalMinSPerDay - 1e-4,
        }).verticalMinusHorizontalPass,
      ).toBe(false);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          verticalMinusHorizontalSPerDay: t.verticalMinusHorizontalMaxSPerDay,
        }).verticalMinusHorizontalPass,
      ).toBe(true);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          verticalMinusHorizontalSPerDay: t.verticalMinusHorizontalMaxSPerDay + 1e-4,
        }).verticalMinusHorizontalPass,
      ).toBe(false);

      // Criterion 5: unsigned maxPositionalSpread <= max
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          maxPositionalSpreadSPerDay: t.maxPositionalSpreadSPerDay,
        }).maxPositionalSpreadPass,
      ).toBe(true);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          maxPositionalSpreadSPerDay: t.maxPositionalSpreadSPerDay + 1e-4,
        }).maxPositionalSpreadPass,
      ).toBe(false);

      // Criterion 6: unsigned thermal magnitude |c_T| <= max
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          thermalCoeffSPerDayPerC: -t.maxThermalCoeffAbsSPerDayPerC,
        }).thermalCoeffPass,
      ).toBe(true);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          thermalCoeffSPerDayPerC: -(t.maxThermalCoeffAbsSPerDayPerC + 1e-4),
        }).thermalCoeffPass,
      ).toBe(false);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          thermalCoeffSPerDayPerC: t.maxThermalCoeffAbsSPerDayPerC + 1e-4,
        }).thermalCoeffPass,
      ).toBe(false);

      // Criterion 7: signed resumptionOfRate [min, max]
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          resumptionOfRateSPerDay: t.resumptionMinSPerDay,
        }).resumptionOfRatePass,
      ).toBe(true);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          resumptionOfRateSPerDay: t.resumptionMinSPerDay - 1e-4,
        }).resumptionOfRatePass,
      ).toBe(false);
      // Single-criterion failure flips allCriteriaPassed === false for EACH of the 7 criteria independently
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          meanDailyRateSPerDay: t.meanDailyRateMaxSPerDay + 1e-4,
        }).allCriteriaPassed,
      ).toBe(false);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          meanDailyVariationSPerDay: t.maxMeanDailyVariationSPerDay + 1e-4,
        }).allCriteriaPassed,
      ).toBe(false);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          greatestDailyVariationSPerDay: t.maxGreatestDailyVariationSPerDay + 1e-4,
        }).allCriteriaPassed,
      ).toBe(false);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          verticalMinusHorizontalSPerDay: t.verticalMinusHorizontalMaxSPerDay + 1e-4,
        }).allCriteriaPassed,
      ).toBe(false);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          maxPositionalSpreadSPerDay: t.maxPositionalSpreadSPerDay + 1e-4,
        }).allCriteriaPassed,
      ).toBe(false);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          thermalCoeffSPerDayPerC: t.maxThermalCoeffAbsSPerDayPerC + 1e-4,
        }).allCriteriaPassed,
      ).toBe(false);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          resumptionOfRateSPerDay: t.resumptionMaxSPerDay,
        }).resumptionOfRatePass,
      ).toBe(true);
      expect(
        evaluateIso3159CriteriaFromMetrics({
          ...basePass,
          resumptionOfRateSPerDay: t.resumptionMaxSPerDay + 1e-4,
        }).allCriteriaPassed,
      ).toBe(false);
    }

    // Live evaluateIso3159CoscAudit PASS -> FAIL flips, exact 6-position & thermal math, and disclaimer provenance
    const preset = getCaliberChronometryPreset('wrist-28k8');
    const barrel = analyzeMainspringBarrel(preset.barrel);
    const phasedBalance: BalanceHairspringInput = {
      ...preset.balance,
      heavySpotPhaseDeg: 30,
      poiseErrorUm: 0.25,
    };
    const osc = analyzeBalanceHairspringOscillator(phasedBalance);
    const esc = evaluateEscapementAndTimegrapher(osc, barrel, preset.timegrapher);
    const cleanCosc = evaluateIso3159CoscAudit(osc, esc, phasedBalance, preset.coscOptions);

    expect(cleanCosc.sourceTag).toBe('reference-default');
    expect(cleanCosc.disclaimer).toBe(ISO_3159_NON_ACCREDITATION_DISCLAIMER);
    expect(cleanCosc.disclaimer).toContain('NOT an official COSC chronometer certificate');
    expect(cleanCosc.positions).toHaveLength(6);
    expect(cleanCosc.positions[0]!.isochronismDeltaSPerDay).toBeLessThan(0); // 280 deg > 270 deg ref
    expect(cleanCosc.positions[2]!.isochronismDeltaSPerDay).toBeGreaterThan(0); // 255 deg < 270 deg ref
    expect(cleanCosc.positions[1]!.dailyRateSPerDay - cleanCosc.positions[0]!.dailyRateSPerDay).toBeCloseTo(
      0.15,
      12,
    );
    expect(cleanCosc.positions[2]!.poiseDeltaSPerDay).toBeCloseTo(
      -cleanCosc.positions[3]!.poiseDeltaSPerDay,
      12,
    );
    expect(cleanCosc.positions[4]!.poiseDeltaSPerDay).toBeCloseTo(
      -cleanCosc.positions[5]!.poiseDeltaSPerDay,
      12,
    );
    expect(Math.abs(cleanCosc.positions[4]!.poiseDeltaSPerDay)).toBeGreaterThan(0.1);
    const rates = cleanCosc.positions.map((p) => p.dailyRateSPerDay);
    expect(cleanCosc.meanDailyRateSPerDay).toBeCloseTo(
      rates.reduce((a, b) => a + b, 0) / 6,
      12,
    );
    expect(cleanCosc.maxPositionalSpreadSPerDay).toBeCloseTo(
      Math.max(...rates) - Math.min(...rates),
      12,
    );
    const diffs = rates.slice(1).map((r, i) => Math.abs(r - rates[i]!));
    expect(cleanCosc.meanDailyVariationSPerDay).toBeCloseTo(
      diffs.reduce((a, b) => a + b, 0) / 5,
      12,
    );
    expect(cleanCosc.greatestDailyVariationSPerDay).toBeCloseTo(Math.max(...diffs), 12);
    const horizMean = (rates[0]! + rates[1]!) / 2;
    const vertMean = (rates[2]! + rates[3]! + rates[4]! + rates[5]!) / 4;
    expect(cleanCosc.verticalMinusHorizontalSPerDay).toBeCloseTo(vertMean - horizMean, 12);

    expect(cleanCosc.thermalPoints).toHaveLength(3);
    expect(cleanCosc.thermalPoints[0]!.dailyRateSPerDay).toBeCloseTo(
      cleanCosc.meanDailyRateSPerDay + -0.18 * (8 - 23),
      12,
    );
    expect(cleanCosc.thermalPoints[2]!.dailyRateSPerDay).toBeCloseTo(
      cleanCosc.meanDailyRateSPerDay + -0.18 * (38 - 23),
      12,
    );
    expect(cleanCosc.thermalCoeffSPerDayPerC).toBeCloseTo(-0.18, 12);
    expect(cleanCosc.allCriteriaPassed).toBe(true);

    // Beat error > 0.8 ms adds deterministic 0.5 * (beatErrorMs - 0.8) resumption penalty
    const highBeatEsc = evaluateEscapementAndTimegrapher(osc, barrel, {
      ...preset.timegrapher,
      beatErrorMs: 1.4,
    });
    const highBeatCosc = evaluateIso3159CoscAudit(osc, highBeatEsc, phasedBalance, preset.coscOptions);
    expect(highBeatCosc.resumptionOfRateSPerDay - cleanCosc.resumptionOfRateSPerDay).toBeCloseTo(
      0.5 * (1.4 - 0.8),
      12,
    );

    // Large poise error triggers spread/variation FAIL in Cat 1, and explicit resumption override triggers Criterion 7 FAIL
    const badPoiseInput: BalanceHairspringInput = {
      ...preset.balance,
      poiseErrorUm: 3.5,
      baseRegulationOffsetSPerDay: 6.5,
    };
    const badOsc = analyzeBalanceHairspringOscillator(badPoiseInput);
    const badCosc = evaluateIso3159CoscAudit(badOsc, esc, badPoiseInput, {
      category: 'category-1',
      resumptionOfRateSPerDay: 5.5,
    });
    expect(badCosc.meanDailyRatePass).toBe(false);
    expect(badCosc.meanDailyVariationPass).toBe(false);
    expect(badCosc.greatestDailyVariationPass).toBe(false);
    expect(badCosc.maxPositionalSpreadPass).toBe(false);
    expect(badCosc.resumptionOfRatePass).toBe(false);
    expect(badCosc.allCriteriaPassed).toBe(false);
  });

  it('passes all 5 caliber chronometry presets and guarantees K-08 3x byte-identical Markdown & JSON outputs', () => {
    const expectedVph: Readonly<Record<CaliberChronometryPresetId, number>> = {
      'hg3-18k': 18_000,
      'wrist-28k8': 28_800,
      'hg3-28k8-highbeat': 28_800,
      'pocket-21k6': 21_600,
      'hi-beat-36k': 36_000,
    };

    const presetIds = Object.keys(CALIBER_CHRONOMETRY_PRESETS) as CaliberChronometryPresetId[];
    expect(presetIds).toHaveLength(5);

    for (const id of presetIds) {
      const preset = getCaliberChronometryPreset(id);
      const report = evaluateHorologyChronometryWorkbench(preset);
      expect(report.schemaVersion).toBe('1.0.0');
      expect(report.presetId).toBe(id);
      expect(report.precisionProfile).toBe('horology');
      expect(Math.abs(report.oscillator.beatRateVph - expectedVph[id]) / expectedVph[id]).toBeLessThan(
        1e-6,
      );
      expect(report.barrel.passed).toBe(true);
      expect(report.escapementAudit.passed).toBe(true);
      expect(report.coscAudit.allCriteriaPassed).toBe(true);
      expect(report.allPassed).toBe(true);
      if (id === 'hg3-18k') {
        expect(report.barrel.effectivePowerReserveHours).toBeGreaterThanOrEqual(46.0);
      } else {
        expect(report.barrel.effectivePowerReserveHours).toBeGreaterThanOrEqual(42.0);
      }
    }

    // K-08 3x byte determinism on clean PASS (no warnings -> "- None")
    const hg3 = getCaliberChronometryPreset('hg3-18k');
    const r1 = evaluateHorologyChronometryWorkbench(hg3);
    const r2 = evaluateHorologyChronometryWorkbench(hg3);
    const r3 = evaluateHorologyChronometryWorkbench(hg3);
    expect(r1.timingSheetMarkdown).toBe(r2.timingSheetMarkdown);
    expect(r2.timingSheetMarkdown).toBe(r3.timingSheetMarkdown);
    expect(r1.reportJson).toBe(r2.reportJson);
    expect(r2.reportJson).toBe(r3.reportJson);
    expect(r1.timingSheetMarkdown).toContain('# SJ Cad Horology Chronometry Timing Sheet');
    expect(r1.timingSheetMarkdown).toContain('- **Schema Version:** `1.0.0`');
    expect(r1.timingSheetMarkdown).toContain('- **Caliber Preset:** `hg3-18k`');
    expect(r1.timingSheetMarkdown).toContain('- **Precision Profile:** `horology`');
    expect(r1.timingSheetMarkdown).toContain('- **Overall Status:** PASS');
    expect(r1.timingSheetMarkdown).toContain('## 1. Mainspring Barrel & Power Reserve (`EQ-HORO-010`)');
    expect(r1.timingSheetMarkdown).toContain('- **Alloy:** Nivaflex 45/5');
    expect(r1.timingSheetMarkdown).toContain('- **Bridle:** `fixed-bridle`');
    expect(r1.timingSheetMarkdown).toContain('(occupancy 50.0%)');
    expect(r1.timingSheetMarkdown).toContain('## 2. Balance-Hairspring Oscillator & Bessel Poise Curve (`EQ-HORO-011`)');
    expect(r1.timingSheetMarkdown).toContain('## 3. Escapement & Timegrapher Diagnostics');
    expect(r1.timingSheetMarkdown).toContain('## 4. ISO 3159 / COSC Screening (`category-1`, `sourceTag: reference-default`)');
    expect(r1.timingSheetMarkdown).toContain('| Criterion | Measured | Threshold | Status |');
    expect(r1.timingSheetMarkdown).toContain('| Mean Daily Rate |');
    expect(r1.timingSheetMarkdown).toContain('| Mean Daily Variation |');
    expect(r1.timingSheetMarkdown).toContain('| Greatest Variation |');
    expect(r1.timingSheetMarkdown).toContain('| Vertical - Horizontal |');
    expect(r1.timingSheetMarkdown).toContain('| Max Positional Spread |');
    expect(r1.timingSheetMarkdown).toContain('| Thermal Coeff (8–38 C) |');
    expect(r1.timingSheetMarkdown).toContain('| Resumption of Rate |');
    expect(r1.timingSheetMarkdown).toContain('### Warnings\n\n- None\n');
    expect(r1.timingSheetMarkdown.split('\n').length).toBeGreaterThan(35);

    // Individual allPassed single-clause failures: barrel-only, escapement-only, cosc-only
    const barrelOnlyFail = evaluateHorologyChronometryWorkbench({
      ...hg3,
      barrel: {
        ...hg3.barrel,
        goingTrain: { ...hg3.barrel.goingTrain, escapementPowerDemandUw: 4.5 },
      },
    });
    expect(barrelOnlyFail.barrel.passed).toBe(false);
    expect(barrelOnlyFail.escapementAudit.passed).toBe(true);
    expect(barrelOnlyFail.coscAudit.allCriteriaPassed).toBe(true);
    expect(barrelOnlyFail.allPassed).toBe(false);

    const escOnlyFail = evaluateHorologyChronometryWorkbench({
      ...hg3,
      timegrapher: { ...hg3.timegrapher, beatErrorMs: 1.6 },
    });
    expect(escOnlyFail.barrel.passed).toBe(true);
    expect(escOnlyFail.escapementAudit.passed).toBe(false);
    expect(escOnlyFail.coscAudit.allCriteriaPassed).toBe(true);
    expect(escOnlyFail.allPassed).toBe(false);

    const coscOnlyFail = evaluateHorologyChronometryWorkbench({
      ...hg3,
      balance: { ...hg3.balance, baseRegulationOffsetSPerDay: 8.0 },
    });
    expect(coscOnlyFail.barrel.passed).toBe(true);
    expect(coscOnlyFail.escapementAudit.passed).toBe(true);
    expect(coscOnlyFail.coscAudit.allCriteriaPassed).toBe(false);
    expect(coscOnlyFail.allPassed).toBe(false);

    // Custom (no presetId) FAIL case renders non-empty warnings & FAIL status deterministically
    const faultReport = evaluateHorologyChronometryWorkbench({
      barrel: hg3.barrel,
      balance: { ...hg3.balance, hairspringCurveKind: 'flat-hairspring', poiseErrorUm: 5.0 },
      timegrapher: { ...hg3.timegrapher, beatErrorMs: 1.8 },
    });
    expect(faultReport.presetId).toBe('custom');
    expect(faultReport.allPassed).toBe(false);
    expect(faultReport.warnings.length).toBeGreaterThan(0);
    expect(faultReport.timingSheetMarkdown).toContain('Overall Status:** FAIL');
    expect(faultReport.timingSheetMarkdown).toContain('| FAIL |');
    expect(faultReport.timingSheetMarkdown).toContain(`- ${faultReport.warnings[0]!}`);
    expect(faultReport.timingSheetMarkdown).not.toContain('- None');

    const { timingSheetMarkdown: _md, reportJson: _json, ...core } = faultReport;
    expect(renderChronometryTimingSheetMarkdown(core)).toBe(faultReport.timingSheetMarkdown);
    expect(serializeChronometryReportJson(core)).toBe(faultReport.reportJson);
  });

  it('rejects every invalid oscillator, timegrapher, COSC, and preset input with HorologyChronometryError', () => {
    const preset = getCaliberChronometryPreset('wrist-28k8');
    const barrel = analyzeMainspringBarrel(preset.barrel);
    const osc = analyzeBalanceHairspringOscillator(preset.balance);
    const esc = evaluateEscapementAndTimegrapher(osc, barrel, preset.timegrapher);

    const expectErr = (fn: () => unknown, code: string): void => {
      try {
        fn();
        expect.fail(`Expected HorologyChronometryError(${code})`);
      } catch (err) {
        expect(err).toBeInstanceOf(HorologyChronometryError);
        expect((err as HorologyChronometryError).code).toBe(code);
      }
    };

    expectErr(() => balanceInertiaGmm2ToKgM2(0), 'INVALID_BALANCE_PARAMS');
    expectErr(() => hairspringStiffnessNmmToNm(-1), 'INVALID_HAIRSPRING_PARAMS');
    expectErr(
      () => getCaliberChronometryPreset('nonexistent' as CaliberChronometryPresetId),
      'INVALID_CHRONOMETRY_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          balanceInertiaGmm2: -1,
        }),
      'INVALID_BALANCE_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          balanceMassG: 0,
        }),
      'INVALID_BALANCE_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          hairspringAlloyId: 'bad' as HairspringAlloyId,
        }),
      'INVALID_HAIRSPRING_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          hairspringCurveKind: 'bad' as 'phillips-overcoil',
        }),
      'INVALID_HAIRSPRING_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          innerColletRadiusMm: 50,
        }),
      'INVALID_HAIRSPRING_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          poiseErrorUm: -0.1,
        }),
      'INVALID_BALANCE_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          heavySpotPhaseDeg: Number.NaN,
        }),
      'INVALID_BALANCE_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          nominalAmplitudeDeg: 89,
        }),
      'INVALID_BALANCE_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          nominalAmplitudeDeg: 361,
        }),
      'INVALID_BALANCE_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          nominalAmplitudeDeg: 100,
          verticalAmplitudeDropDeg: 50,
        }),
      'INVALID_BALANCE_PARAMS',
    );
    expectErr(
      () =>
        analyzeBalanceHairspringOscillator({
          ...preset.balance,
          baseRegulationOffsetSPerDay: Infinity,
        }),
      'INVALID_CHRONOMETRY_PARAMS',
    );
    expectErr(() => evaluatePoiseErrorCurve(preset.balance, []), 'INVALID_CHRONOMETRY_PARAMS');
    expectErr(() => evaluatePoiseErrorCurve(preset.balance, [0]), 'INVALID_CHRONOMETRY_PARAMS');
    expectErr(() => evaluatePoiseErrorCurve(preset.balance, [361]), 'INVALID_CHRONOMETRY_PARAMS');

    // Timegrapher & escapement validation
    expectErr(
      () => computeTimegrapherIndicatedAmplitudeDeg(52, 52, 26, 4.0),
      'INVALID_ESCAPEMENT_PARAMS',
    );
    expectErr(
      () =>
        evaluateEscapementAndTimegrapher(osc, barrel, {
          ...preset.timegrapher,
          beatErrorMs: -0.1,
        }),
      'INVALID_CHRONOMETRY_PARAMS',
    );
    expectErr(
      () =>
        evaluateEscapementAndTimegrapher(osc, barrel, {
          ...preset.timegrapher,
          beatErrorMs: osc.halfPeriodBeatMs,
        }),
      'INVALID_CHRONOMETRY_PARAMS',
    );
    expectErr(
      () =>
        evaluateEscapementAndTimegrapher(osc, barrel, {
          ...preset.timegrapher,
          balanceLiftAngleDeg: 29,
        }),
      'INVALID_ESCAPEMENT_PARAMS',
    );
    expectErr(
      () =>
        evaluateEscapementAndTimegrapher(osc, barrel, {
          ...preset.timegrapher,
          balanceLiftAngleDeg: 66,
        }),
      'INVALID_ESCAPEMENT_PARAMS',
    );
    expectErr(
      () =>
        evaluateEscapementAndTimegrapher(osc, barrel, {
          ...preset.timegrapher,
          assumedTimegrapherLiftAngleDeg: 70,
        }),
      'INVALID_ESCAPEMENT_PARAMS',
    );
    expectErr(
      () =>
        evaluateEscapementAndTimegrapher(osc, barrel, {
          ...preset.timegrapher,
          escapementEfficiency: 1.0,
        }),
      'INVALID_ESCAPEMENT_PARAMS',
    );
    expectErr(
      () =>
        evaluateEscapementAndTimegrapher(osc, barrel, {
          ...preset.timegrapher,
          oscillatorQualityFactor: 15,
        }),
      'INVALID_CHRONOMETRY_PARAMS',
    );

    // ISO 3159 / COSC validation
    expectErr(
      () => resolveIso3159Category({ category: 'category-3' as Iso3159Category }),
      'INVALID_CHRONOMETRY_PARAMS',
    );
    expectErr(
      () =>
        evaluateIso3159CriteriaFromMetrics({
          category: 'category-3' as Iso3159Category,
          meanDailyRateSPerDay: 0,
          meanDailyVariationSPerDay: 0,
          greatestDailyVariationSPerDay: 0,
          verticalMinusHorizontalSPerDay: 0,
          maxPositionalSpreadSPerDay: 0,
          thermalCoeffSPerDayPerC: 0,
          resumptionOfRateSPerDay: 0,
        }),
      'INVALID_CHRONOMETRY_PARAMS',
    );
    expectErr(
      () =>
        evaluateIso3159CriteriaFromMetrics({
          category: 'category-1',
          meanDailyRateSPerDay: Number.NaN,
          meanDailyVariationSPerDay: 0,
          greatestDailyVariationSPerDay: 0,
          verticalMinusHorizontalSPerDay: 0,
          maxPositionalSpreadSPerDay: 0,
          thermalCoeffSPerDayPerC: 0,
          resumptionOfRateSPerDay: 0,
        }),
      'INVALID_CHRONOMETRY_PARAMS',
    );
    expectErr(
      () =>
        evaluateIso3159CriteriaFromMetrics({
          category: 'category-1',
          meanDailyRateSPerDay: 0,
          meanDailyVariationSPerDay: -0.1,
          greatestDailyVariationSPerDay: 0,
          verticalMinusHorizontalSPerDay: 0,
          maxPositionalSpreadSPerDay: 0,
          thermalCoeffSPerDayPerC: 0,
          resumptionOfRateSPerDay: 0,
        }),
      'INVALID_CHRONOMETRY_PARAMS',
    );
    expectErr(
      () =>
        evaluateIso3159CriteriaFromMetrics({
          category: 'category-1',
          meanDailyRateSPerDay: 0,
          meanDailyVariationSPerDay: 0,
          greatestDailyVariationSPerDay: -0.1,
          verticalMinusHorizontalSPerDay: 0,
          maxPositionalSpreadSPerDay: 0,
          thermalCoeffSPerDayPerC: 0,
          resumptionOfRateSPerDay: 0,
        }),
      'INVALID_CHRONOMETRY_PARAMS',
    );
    expectErr(
      () =>
        evaluateIso3159CriteriaFromMetrics({
          category: 'category-1',
          meanDailyRateSPerDay: 0,
          meanDailyVariationSPerDay: 0,
          greatestDailyVariationSPerDay: 0,
          verticalMinusHorizontalSPerDay: 0,
          maxPositionalSpreadSPerDay: -0.1,
          thermalCoeffSPerDayPerC: 0,
          resumptionOfRateSPerDay: 0,
        }),
      'INVALID_CHRONOMETRY_PARAMS',
    );
    expectErr(
      () =>
        evaluateIso3159CoscAudit(osc, esc, preset.balance, {
          resumptionOfRateSPerDay: Infinity,
        }),
      'INVALID_CHRONOMETRY_PARAMS',
    );
  });
});
