import { describe, expect, it } from 'vitest';
import {
  ENDMILL_SUBSTRATE_PROPERTIES,
  HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER,
  HIGHSPEED_MATERIAL_KIENZLE_PRESETS,
  HighSpeedCamError,
  buildHighSpeedCamWorkbench,
  evaluateAltintasBudakSld,
  evaluateCantileverEndmillDeflection,
  evaluateDeflectionAndChatterSld,
  getFluteCoreStiffnessFactor,
  renderHighSpeedWorkbenchMarkdown,
  serializeHighSpeedWorkbenchJson,
  type EndmillDeflectionAndSldInput,
  type HighSpeedWorkbenchInput,
  type TrochoidalSlotInput,
} from '../../src/highspeed/index.js';

const expectTol = (actual: number, expected: number, tol = 1e-6): void => {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tol);
};

const BASE_B1: EndmillDeflectionAndSldInput = {
  toolDiameterMm: 10,
  shankDiameterMm: 10,
  fluteLengthMm: 22,
  overallStickoutMm: 32,
  fluteCount: 4,
  axialDepthMm: 8.0,
  radialStepoverMm: 1.0,
  chipLoadMmPerTooth: 0.04 * (5 / 3),
  spindleRpm: 6400,
  materialId: 'al-6061-t6',
  machineId: 'haas-mini-mill',
  substrate: 'carbide',
};

const BASE_B2: EndmillDeflectionAndSldInput = {
  toolDiameterMm: 3.0,
  shankDiameterMm: 6.0,
  fluteLengthMm: 10,
  overallStickoutMm: 18,
  fluteCount: 3,
  axialDepthMm: 3.0,
  radialStepoverMm: 0.3,
  chipLoadMmPerTooth: 0.025,
  spindleRpm: 10000,
  materialId: 'al-6061-t6',
  machineId: 'haas-mini-mill',
  substrate: 'carbide',
};

const BASE_TROCHOIDAL: TrochoidalSlotInput = {
  toolDiameterMm: 10,
  fluteCount: 4,
  spindleRpm: 6400,
  slotWidthMm: 16,
  slotLengthMm: 60,
  axialDepthMm: 8.0,
  radialStepoverMm: 1.0,
  targetChipThicknessMm: 0.04,
  materialId: 'al-6061-t6',
  machineId: 'haas-mini-mill',
  applyRctf: true,
  internalCornerRadiusMm: 12.0,
};

function computeAltintasDeterminantResidual(
  ratio: number,
  kr: number,
  mode: 'climb' | 'conventional',
  reG: number,
  imG: number,
): number {
  const theta = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * ratio)));
  const phiSt = mode === 'climb' ? Math.PI - theta : 0;
  const phiEx = mode === 'climb' ? Math.PI : theta;
  const f = (phi: number): readonly [number, number, number, number] => [
    0.5 * (Math.cos(2 * phi) - 2 * kr * phi + kr * Math.sin(2 * phi)),
    0.5 * (-Math.sin(2 * phi) - 2 * phi + kr * Math.cos(2 * phi)),
    0.5 * (-Math.sin(2 * phi) + 2 * phi + kr * Math.cos(2 * phi)),
    0.5 * (-Math.cos(2 * phi) - 2 * kr * phi - kr * Math.sin(2 * phi)),
  ];
  const ex = f(phiEx), st = f(phiSt);
  const axx = ex[0] - st[0], axy = ex[1] - st[1], ayx = ex[2] - st[2], ayy = ex[3] - st[3];
  const a0 = axx * ayy - axy * ayx;
  const a1 = axx + ayy;
  const disc = a1 * a1 - 4 * a0;
  const sr = disc >= 0 ? Math.sqrt(disc) : 0;
  const si = disc < 0 ? Math.sqrt(-disc) : 0;
  const roots: readonly (readonly [number, number])[] = [
    [(-a1 + sr) / (2 * a0), si / (2 * a0)],
    [(-a1 - sr) / (2 * a0), -si / (2 * a0)],
  ];
  const cMul = (ar: number, ai: number, br: number, bi: number): readonly [number, number] => [
    ar * br - ai * bi, ar * bi + ai * br,
  ];
  const gMag2 = reG * reG + imG * imG;
  let maxRes = 0;
  for (const [ur, ui] of roots) {
    const lamR = (ur * reG + ui * imG) / gMag2;
    const lamI = (ui * reG - ur * imG) / gMag2;
    const [lgR, lgI] = cMul(lamR, lamI, reG, imG);
    const [p1r, p1i] = cMul(1 + lgR * axx, lgI * axx, 1 + lgR * ayy, lgI * ayy);
    const [p2r, p2i] = cMul(lgR * axy, lgI * axy, lgR * ayx, lgI * ayx);
    maxRes = Math.max(maxRes, Math.hypot(p1r - p2r, p1i - p2i));
  }
  return maxRes;
}

describe('EQ-CAM-015 — Stepped-Shank Endmill Deflection & Altintas-Budak Analytical Chatter SLD', () => {
  it('locks substrate properties, disclaimer text & flute-core stiffness factors kappa_core(z)', () => {
    expect(ENDMILL_SUBSTRATE_PROPERTIES.carbide).toEqual({ elasticModulusMpa: 600000, allowableBendingStressMpa: 1500 });
    expect(ENDMILL_SUBSTRATE_PROPERTIES.hss).toEqual({ elasticModulusMpa: 210000, allowableBendingStressMpa: 850 });
    expect(HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER).toContain('REFERENCE-DEFAULT FRF (TODO-OWNER TAP TEST)');
    expect(getFluteCoreStiffnessFactor(1)).toBe(0.78);
    expect(getFluteCoreStiffnessFactor(2)).toBe(0.78);
    expect(getFluteCoreStiffnessFactor(3)).toBe(0.8);
    expect(getFluteCoreStiffnessFactor(4)).toBe(0.82);
    expect(getFluteCoreStiffnessFactor(5)).toBe(0.85);
    expect(getFluteCoreStiffnessFactor(7)).toBe(0.85);
  });

  it('matches Baseline B1 (Nominal Ø10 4F Carbide PASS) to <= 1e-6 with reference-default FRF disclaimer', () => {
    const res = evaluateDeflectionAndChatterSld(BASE_B1);
    const { deflection: d, sld } = res;

    expect(res.passed).toBe(true);
    expect(res.sourceTag).toBe('reference-default');
    expect(d.substrate).toBe('carbide');
    expect(d.deflectionStatus).toBe('ok');
    expect(d.stressStatus).toBe('ok');
    expect(d.powerTorqueStatus).toBe('ok');

    expectTol(d.specificCuttingForceMpa, 1186.0832);
    expectTol(d.peakLateralForceN, 396.258309);
    expectTol(d.cuttingPowerKw, 0.2699);
    expectTol(d.spindleTorqueNm, 0.402711);
    expectTol(d.effectiveFluteCoreDiaMm, 8.2);
    expectTol(d.shankInertiaMm4, 490.873852);
    expectTol(d.fluteInertiaMm4, 221.93475);
    expectTol(d.tipDeflectionUm, 16.180403);
    expectTol(d.tipDeflectionMm, 0.01618);
    expectTol(d.wallTaperErrorUm, 6.300447);
    expectTol(d.shankBendingStressMpa, 113.015112);
    expectTol(d.fluteShoulderStressMpa, 131.767843);
    expectTol(d.maxBendingStressMpa, 131.767843);
    expectTol(d.bendingSafetyFactor, 11.383658);

    expect(sld.frfCalibrated).toBe(false);
    expect(sld.sourceTag).toBe('reference-default');
    expect(sld.nonCertificationDisclaimer).toBe(HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER);
    expect(sld.chatterStatus).toBe('stable-lobe-pocket');
    expectTol(sld.criticalFreqAtMinDepthHz, 1219.2);
    expectTol(sld.frfRealAtMinDepthMPerN, -3.526111e-7, 1e-12);
    expectTol(sld.frfImagAtMinDepthMPerN, -7.774584e-7, 1e-12);
    expectTol(sld.phaseLagAtMinDepthDeg, Math.atan2(sld.frfImagAtMinDepthMPerN, sld.frfRealAtMinDepthMPerN) * (180 / Math.PI));
    expect(sld.phaseLagAtMinDepthDeg).toBeGreaterThan(-180);
    expect(sld.phaseLagAtMinDepthDeg).toBeLessThan(0);
    expectTol(sld.unconditionalStableDepthMm, 7.253495);
    expectTol(sld.criticalDepthAtOperatingRpmMm, 39.271815);
    expectTol(sld.chatterMarginRatio, 4.908977);
    expect(sld.sweetSpotRpm).toBe(10000);
    expectTol(sld.sweetSpotDepthMm, 64.86684);
    expect(sld.forcedHarmonicWarning).toBe(false);
    expect(sld.lobes).toHaveLength(41); // k = 0..40 (capped at 40)
    expectTol(sld.lobes[0]!.troughRpm, 27835.19, 1e-2);
    expectTol(sld.lobes[1]!.troughRpm, 11036.75, 1e-2);
    expectTol(sld.lobes[2]!.troughRpm, 6882.92, 1e-2);
    expectTol(sld.lobes[3]!.troughRpm, 5000.81, 1e-2);
    expect(sld.stabilityEnvelope[0]!.spindleRpm).toBe(500);
    expect(sld.stabilityEnvelope[sld.stabilityEnvelope.length - 1]!.spindleRpm).toBe(10000);
    expect(res.warnings).toEqual([HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER]);

    // When kMax < 40 (e.g. z=6 on Haas -> ceil(60*1200*1.45/(6*500))+2 = 37 -> 38 lobes)
    const z6Sld = evaluateAltintasBudakSld({ ...BASE_B1, fluteCount: 6 });
    expect(z6Sld.lobes).toHaveLength(38);
  });

  it('matches Baseline B2 (Stepped-Shank Ø3/Ø6 T1 Carbide PASS) to <= 1e-6', () => {
    const res = evaluateDeflectionAndChatterSld(BASE_B2);
    expect(res.passed).toBe(true);
    expect(res.deflection.deflectionStatus).toBe('near-limit-warn');
    expect(res.sld.chatterStatus).toBe('unconditionally-stable');
    expectTol(res.deflection.effectiveFluteCoreDiaMm, 2.4);
    expectTol(res.deflection.shankInertiaMm4, 63.617251);
    expectTol(res.deflection.fluteInertiaMm4, 1.628602);
    expectTol(res.deflection.shankInertiaMm4 / res.deflection.fluteInertiaMm4, 39.0625);
    expectTol(res.deflection.tipDeflectionUm, 21.557898);
    expectTol(res.deflection.wallTaperErrorUm, 8.416291);
    expectTol(res.deflection.shankBendingStressMpa, 55.406842);
    expectTol(res.deflection.fluteShoulderStressMpa, 445.983105);
    expectTol(res.deflection.bendingSafetyFactor, 3.363356);
    expectTol(res.sld.unconditionalStableDepthMm, 7.568222);
    expectTol(res.sld.criticalDepthAtOperatingRpmMm, 9.99651);
    expect(res.warnings).toContain('Tip deflection (21.56 um) > 75% tolerance.');
  });

  it('enforces Trap C3 (a) Carbide vs (b) HSS exact 600/210 ratio & fracture FAIL to <= 1e-6', () => {
    const c3Base: EndmillDeflectionAndSldInput = {
      toolDiameterMm: 6, shankDiameterMm: 6, fluteLengthMm: 30, overallStickoutMm: 50,
      fluteCount: 3, axialDepthMm: 15, radialStepoverMm: 0.9, chipLoadMmPerTooth: 0.035,
      spindleRpm: 3600, materialId: 'stainless-304-316l', machineId: 'haas-mini-mill',
    };
    const c3a = evaluateDeflectionAndChatterSld({ ...c3Base, substrate: 'carbide' });
    const c3b = evaluateDeflectionAndChatterSld({ ...c3Base, substrate: 'hss' });

    expectTol(c3a.deflection.specificCuttingForceMpa, 5367.951171);
    expectTol(c3a.deflection.peakLateralForceN, 2132.289277);
    expectTol(c3a.deflection.tipDeflectionUm, 2266.408731);
    expectTol(c3a.deflection.maxBendingStressMpa, 4418.807013);
    expectTol(c3a.deflection.bendingSafetyFactor, 0.339458);
    expect(c3a.deflection.deflectionStatus).toBe('tolerance-exceeded-fail');
    expect(c3a.deflection.stressStatus).toBe('fracture-risk-fail');
    expect(c3a.passed).toBe(false);
    expect(c3a.warnings).toContain('Tip deflection (2266.41 um) exceeds tolerance.');
    expect(c3a.warnings).toContain('Bending SF (0.34) < 1.5: fracture risk.');

    expectTol(c3b.deflection.tipDeflectionUm, 6475.453517);
    expectTol(c3b.deflection.tipDeflectionUm / c3a.deflection.tipDeflectionUm, 600 / 210);
    expectTol(c3b.deflection.bendingSafetyFactor, 0.19236);
    expect(c3b.deflection.deflectionStatus).toBe('tolerance-exceeded-fail');
    expect(c3b.deflection.stressStatus).toBe('fracture-risk-fail');
    expect(c3b.passed).toBe(false);
  });

  it('enforces Trap C4 (a) Chatter FAIL @ 7000 RPM and (b) Sweet-Spot Recovery @ 10000 RPM to <= 1e-6', () => {
    const c4Base: EndmillDeflectionAndSldInput = {
      toolDiameterMm: 10, shankDiameterMm: 10, fluteLengthMm: 25, overallStickoutMm: 36,
      fluteCount: 4, axialDepthMm: 5.0, radialStepoverMm: 5.0, chipLoadMmPerTooth: 0.04,
      spindleRpm: 7000, materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    };
    const c4a = evaluateDeflectionAndChatterSld(c4Base);
    expectTol(c4a.sld.unconditionalStableDepthMm, 1.209117);
    expectTol(c4a.sld.criticalDepthAtOperatingRpmMm, 1.212372);
    expectTol(c4a.sld.chatterMarginRatio, 0.242474);
    expect(c4a.sld.sweetSpotRpm).toBe(10000);
    expect(c4a.sld.chatterStatus).toBe('chatter-unstable-fail');
    expect(c4a.passed).toBe(false);
    expect(c4a.warnings).toContain('Chatter unstable (b_lim=1.212 mm < a_p); try sweet spot 10000 RPM.');

    const c4b = evaluateDeflectionAndChatterSld({ ...c4Base, spindleRpm: c4a.sld.sweetSpotRpm });
    expectTol(c4b.sld.criticalDepthAtOperatingRpmMm, 14.67897);
    expectTol(c4b.sld.chatterMarginRatio, 2.935794);
    expectTol(c4b.deflection.tipDeflectionUm, 15.415673);
    expect(c4b.sld.chatterStatus).toBe('stable-lobe-pocket');
    expect(c4b.passed).toBe(true);
  });

  it('enforces Trap C5 (a) Tormach Power/Torque Overload FAIL, individual P/T gates & (b) 9000 RPM Forced Harmonic WARN', () => {
    const c5a = evaluateDeflectionAndChatterSld({
      toolDiameterMm: 12, shankDiameterMm: 12, fluteLengthMm: 30, overallStickoutMm: 42,
      fluteCount: 4, axialDepthMm: 15, radialStepoverMm: 4.0, chipLoadMmPerTooth: 0.05,
      spindleRpm: 2500, materialId: 'stainless-304-316l', machineId: 'tormach-1100mx',
    });
    expectTol(c5a.deflection.cuttingPowerKw, 2.25887);
    expectTol(c5a.deflection.spindleTorqueNm, 8.628247);
    expect(c5a.deflection.powerTorqueStatus).toBe('spindle-overload-fail');
    expect(c5a.deflection.stressStatus).toBe('low-margin-warn');
    expect(c5a.passed).toBe(false);
    expect(c5a.warnings).toContain('Spindle overload (2.259 kW / 8.628 N*m).');
    expect(c5a.warnings).toContain('Bending SF (1.84) < 2.5: low margin.');

    // Individual power-only overload (high RPM: P > 1.5 kW, T < 8 N*m) vs torque-only overload (low RPM: T > 8 N*m, P < 1.5 kW)
    const powerOnly = evaluateCantileverEndmillDeflection({
      toolDiameterMm: 12, shankDiameterMm: 12, fluteLengthMm: 30, overallStickoutMm: 42,
      fluteCount: 4, axialDepthMm: 10, radialStepoverMm: 4.0, chipLoadMmPerTooth: 0.05,
      spindleRpm: 4000, materialId: 'stainless-304-316l', machineId: 'tormach-1100mx',
    });
    expect(powerOnly.cuttingPowerKw).toBeGreaterThan(1.5);
    expect(powerOnly.spindleTorqueNm).toBeLessThan(8.0);
    expect(powerOnly.powerTorqueStatus).toBe('spindle-overload-fail');

    const torqueOnly = evaluateCantileverEndmillDeflection({
      toolDiameterMm: 12, shankDiameterMm: 12, fluteLengthMm: 30, overallStickoutMm: 42,
      fluteCount: 4, axialDepthMm: 16, radialStepoverMm: 4.0, chipLoadMmPerTooth: 0.05,
      spindleRpm: 1200, materialId: 'stainless-304-316l', machineId: 'tormach-1100mx',
    });
    expect(torqueOnly.cuttingPowerKw).toBeLessThan(1.5);
    expect(torqueOnly.spindleTorqueNm).toBeGreaterThan(8.0);
    expect(torqueOnly.powerTorqueStatus).toBe('spindle-overload-fail');

    // Torque-only high-load-warn (0.8*8 = 6.4 < T <= 8, P <= 1.2)
    const torqueWarn = evaluateCantileverEndmillDeflection({
      toolDiameterMm: 12, shankDiameterMm: 12, fluteLengthMm: 30, overallStickoutMm: 42,
      fluteCount: 4, axialDepthMm: 13, radialStepoverMm: 4.0, chipLoadMmPerTooth: 0.05,
      spindleRpm: 1200, materialId: 'stainless-304-316l', machineId: 'tormach-1100mx',
    });
    expect(torqueWarn.cuttingPowerKw).toBeLessThan(1.2);
    expect(torqueWarn.spindleTorqueNm).toBeGreaterThan(6.4);
    expect(torqueWarn.spindleTorqueNm).toBeLessThan(8.0);
    expect(torqueWarn.powerTorqueStatus).toBe('high-load-warn');

    // High-engagement cut a_e > D/2 with z_eng > 1 (proves hMax = fz and max(1, z_eng) = z_eng!)
    const fullSlot = evaluateCantileverEndmillDeflection({
      ...BASE_B1, radialStepoverMm: 8.0, chipLoadMmPerTooth: 0.04, fluteCount: 6,
    });
    expect(fullSlot.engagedFluteCountMean).toBeGreaterThan(2.0);
    expectTol(
      fullSlot.peakTangentialForceN,
      fullSlot.specificCuttingForceMpa * 8.0 * 0.04 * fullSlot.engagedFluteCountMean,
    );

    // Individual failure gates on evaluateDeflectionAndChatterSld().passed
    const deflFailOnly = evaluateDeflectionAndChatterSld({ ...BASE_B1, maxAllowedDeflectionMm: 0.01 });
    expect(deflFailOnly.deflection.deflectionStatus).toBe('tolerance-exceeded-fail');
    expect(deflFailOnly.deflection.stressStatus).toBe('ok');
    expect(deflFailOnly.deflection.powerTorqueStatus).toBe('ok');
    expect(deflFailOnly.sld.chatterStatus).toBe('stable-lobe-pocket');
    expect(deflFailOnly.passed).toBe(false);

    const stressFailOnly = evaluateDeflectionAndChatterSld({
      ...BASE_B2, axialDepthMm: 2.5, maxAllowedDeflectionMm: 1.0, substrate: 'hss',
      radialStepoverMm: 1.5, chipLoadMmPerTooth: 0.06, fluteLengthMm: 10, overallStickoutMm: 18,
      customFrf: { naturalFreqHz: 1500, dampingRatio: 0.06, modalStiffnessNPerM: 5e7 },
    });
    expect(stressFailOnly.deflection.deflectionStatus).toBe('ok');
    expect(stressFailOnly.deflection.stressStatus).toBe('fracture-risk-fail');
    expect(stressFailOnly.deflection.powerTorqueStatus).toBe('ok');
    expect(stressFailOnly.sld.chatterStatus).toBe('unconditionally-stable');
    expect(stressFailOnly.passed).toBe(false);

    const powerFailOnly = evaluateDeflectionAndChatterSld({
      toolDiameterMm: 16, shankDiameterMm: 16, fluteLengthMm: 30, overallStickoutMm: 40,
      fluteCount: 4, axialDepthMm: 10, radialStepoverMm: 4.0, chipLoadMmPerTooth: 0.05,
      spindleRpm: 4500, materialId: 'stainless-304-316l', machineId: 'tormach-1100mx',
      maxAllowedDeflectionMm: 1.0,
      customFrf: { naturalFreqHz: 1500, dampingRatio: 0.06, modalStiffnessNPerM: 5e8 },
    });
    expect(powerFailOnly.deflection.deflectionStatus).toBe('ok');
    expect(powerFailOnly.deflection.stressStatus).toBe('ok');
    expect(powerFailOnly.deflection.powerTorqueStatus).toBe('spindle-overload-fail');
    expect(powerFailOnly.sld.chatterStatus).toBe('unconditionally-stable');
    expect(powerFailOnly.passed).toBe(false);

    // Trap C5(b): 9000 RPM forced harmonic + exact 5% boundary check
    const c5b = evaluateDeflectionAndChatterSld({
      toolDiameterMm: 10, shankDiameterMm: 10, fluteLengthMm: 25, overallStickoutMm: 36,
      fluteCount: 4, axialDepthMm: 6.0, radialStepoverMm: 1.0, chipLoadMmPerTooth: 0.05,
      spindleRpm: 9000, materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    expectTol(c5b.sld.toothPassingFreqHz, 600.0);
    expectTol(c5b.sld.dominantHarmonicRatio, 2.0);
    expectTol(c5b.sld.criticalDepthAtOperatingRpmMm, 33.682748);
    expect(c5b.sld.forcedHarmonicWarning).toBe(true);
    expect(c5b.passed).toBe(true);
    expect(c5b.warnings).toContain('Forced harmonic resonance near f_t=600.00 Hz (f_n/f_t=2.000).');

    // Exact 5% harmonic boundary: f_n = 1200, 2*f_t = 1140 -> f_t = 570 -> N = 8550 (exact 5.0% -> true); N = 8500 (5.56% -> false)
    expect(evaluateAltintasBudakSld({ ...BASE_B1, spindleRpm: 8550 }).forcedHarmonicWarning).toBe(true);
    expect(evaluateAltintasBudakSld({ ...BASE_B1, spindleRpm: 8500 }).forcedHarmonicWarning).toBe(false);
  });

  it('enforces Trap C6(b) customFrf owner-calibrated override, brass-c36000 & SLD det residual < 1e-12 across 5%-100% climb/conv', () => {
    const c6b = evaluateDeflectionAndChatterSld({
      ...BASE_B1,
      customFrf: { naturalFreqHz: 1350, dampingRatio: 0.042, modalStiffnessNPerM: 1.8e7, calibrationNote: 'Tap Test #1' },
    });
    expect(c6b.sld.frfCalibrated).toBe(true);
    expect(c6b.sld.sourceTag).toBe('owner-calibrated');
    expect(c6b.sourceTag).toBe('owner-calibrated');
    expect(c6b.sld.nonCertificationDisclaimer).toBeNull();
    expect(c6b.warnings).toEqual([]); // zero warnings when owner-calibrated and passing!
    expectTol(c6b.sld.unconditionalStableDepthMm, 10.477596);
    expectTol(c6b.sld.criticalDepthAtOperatingRpmMm, 20.373805);
    expect(c6b.sld.sweetSpotRpm).toBe(7250);
    expectTol(c6b.sld.sweetSpotDepthMm, 49.7921);

    // Dedicated brass-c36000 check (A26 §5.2: b_lim_min = 4.1816 mm @ 10%, fz = 0.04)
    const brassSld = evaluateAltintasBudakSld({ ...BASE_B1, materialId: 'brass-c36000', chipLoadMmPerTooth: 0.04 });
    expectTol(brassSld.unconditionalStableDepthMm, 4.181643, 1e-4);

    // 5%–100% climb & conventional determinant residual < 1e-12, monotonic b_lim_min, isotropic climb===conv
    const kr = HIGHSPEED_MATERIAL_KIENZLE_PRESETS['al-6061-t6'].radialForceRatioKr;
    let prevMinB = Infinity;
    for (const ratio of [0.05, 0.1, 0.25, 0.5, 0.75, 1.0]) {
      const climb = evaluateAltintasBudakSld({
        ...BASE_B1, radialStepoverMm: 10 * ratio, chipLoadMmPerTooth: 0.04, millingMode: 'climb',
      });
      const conv = evaluateAltintasBudakSld({
        ...BASE_B1, radialStepoverMm: 10 * ratio, chipLoadMmPerTooth: 0.04, millingMode: 'conventional',
      });
      expectTol(climb.unconditionalStableDepthMm, conv.unconditionalStableDepthMm, 1e-9);
      expect(climb.unconditionalStableDepthMm).toBeLessThan(prevMinB);
      prevMinB = climb.unconditionalStableDepthMm;
      const resClimb = computeAltintasDeterminantResidual(
        ratio, kr, 'climb', climb.frfRealAtMinDepthMPerN, climb.frfImagAtMinDepthMPerN,
      );
      const resConv = computeAltintasDeterminantResidual(
        ratio, kr, 'conventional', conv.frfRealAtMinDepthMPerN, conv.frfImagAtMinDepthMPerN,
      );
      expect(resClimb).toBeLessThan(1e-12);
      expect(resConv).toBeLessThan(1e-12);
    }

    // Bridgeport non-50-multiple endpoint (60..4200): verify last envelope point matches operating evaluation at 4200 RPM!
    const bpSld = evaluateAltintasBudakSld({ ...BASE_B1, machineId: 'bridgeport-series-1', spindleRpm: 4200 });
    expect(bpSld.stabilityEnvelope[0]!.spindleRpm).toBe(60);
    const bpLast = bpSld.stabilityEnvelope[bpSld.stabilityEnvelope.length - 1]!;
    expect(bpLast.spindleRpm).toBe(4200);
    expectTol(bpLast.criticalDepthMm, bpSld.criticalDepthAtOperatingRpmMm);
    expect(bpLast.criticalDepthMm).toBeGreaterThan(bpSld.unconditionalStableDepthMm);

    // Direct marginal stability check (1.0 <= margin < 1.25) & exact boundary checks
    const c4Pocket = evaluateAltintasBudakSld({ ...BASE_B1, radialStepoverMm: 5.0, chipLoadMmPerTooth: 0.04, spindleRpm: 10000 });
    const targetAp = c4Pocket.criticalDepthAtOperatingRpmMm / 1.15;
    const margRes = evaluateDeflectionAndChatterSld({
      ...BASE_B1, radialStepoverMm: 5.0, chipLoadMmPerTooth: 0.04, spindleRpm: 10000, axialDepthMm: targetAp,
    });
    expect(margRes.sld.chatterStatus).toBe('marginal-stability-warn');
    expect(margRes.warnings).toContain('Marginal chatter stability (1.15x < 1.25x).');

    // Exact unconditionalStableDepthMm boundary -> unconditionally-stable
    const baseMinB = evaluateAltintasBudakSld(BASE_B1).unconditionalStableDepthMm;
    const atMinB = evaluateAltintasBudakSld({ ...BASE_B1, axialDepthMm: baseMinB });
    expect(atMinB.chatterStatus).toBe('unconditionally-stable');

    // Exact 1.25x chatterMarginRatio boundary -> stable-lobe-pocket
    const at125 = evaluateAltintasBudakSld({
      ...BASE_B1, radialStepoverMm: 5.0, chipLoadMmPerTooth: 0.04, spindleRpm: 10000,
      axialDepthMm: c4Pocket.criticalDepthAtOperatingRpmMm / 1.25,
    });
    expect(at125.chatterStatus).toBe('stable-lobe-pocket');
  });

  it('couples trochoidal actualChipLoadMm in buildHighSpeedCamWorkbench() across all 3 modes with exact Markdown & K-08 3x determinism', () => {
    const full = buildHighSpeedCamWorkbench({ mode: 'full-highspeed-workbench', trochoidal: BASE_TROCHOIDAL });
    expect(full.passed).toBe(true);
    expect(full.title).toBe('High-Speed CAM Workbench (haas-mini-mill / al-6061-t6)');
    expect(full.sourceTag).toBe('reference-default');
    expect(full.trochoidalPlan).not.toBeNull();
    expect(full.dynamics).not.toBeNull();
    expect(full.warnings).toEqual([HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER]);
    // Exact match to BaseB1 proving actualChipLoadMm (0.066667, NOT raw 0.04) and defaults (L=32, Lf=22, ds=10) were coupled!
    expectTol(full.dynamics!.deflection.tipDeflectionUm, 16.180403);
    expectTol(full.dynamics!.sld.unconditionalStableDepthMm, 7.253495);

    const fullLines = full.calculationSheetMarkdown.split('\n');
    expect(fullLines[0]).toBe('# High-Speed CAM Workbench (haas-mini-mill / al-6061-t6)');
    expect(fullLines[1]).toBe('');
    expect(fullLines[2]).toBe('- **Mode:** `full-highspeed-workbench` | **Source:** `reference-default` | **Verdict:** PASS');
    expect(fullLines[4]).toBe('## Trochoidal Slot & RCTF (EQ-CAM-014)');
    expect(fullLines[5]).toContain('Engagement: 36.8699 deg');
    expect(fullLines[6]).toContain('Feed linear/loop: 1706.667 / 640.000 mm/min');
    expect(fullLines[7]).toContain('File: `trochoidal-slot-haas-ngc.nc`');
    expect(fullLines[9]).toBe('## Endmill Deflection & Chatter SLD (EQ-CAM-015)');
    expect(fullLines[10]).toContain('Substrate: `carbide` | k_c: 1186.083 MPa');
    expect(fullLines[11]).toContain('Tip / Taper: 16.180 / 6.300 um');
    expect(fullLines[12]).toContain('b_lim_min=7.2535 mm | b_lim(N)=39.2718 mm');
    expect(fullLines[13]).toContain('chatter=`stable-lobe-pocket`, frfCalibrated=false');
    expect(fullLines[14]).toBe('');
    expect(fullLines[15]).toBe('## Warnings');
    expect(fullLines[16]).toBe(`- ${HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER}`);

    // Trochoidal-only mode with 0 warnings -> no Warnings section, no Dynamics section
    const trochOnly = buildHighSpeedCamWorkbench({ mode: 'trochoidal-slot-rctf', trochoidal: BASE_TROCHOIDAL });
    expect(trochOnly.trochoidalPlan).not.toBeNull();
    expect(trochOnly.dynamics).toBeNull();
    expect(trochOnly.passed).toBe(true);
    expect(trochOnly.warnings).toEqual([]);
    expect(trochOnly.calculationSheetMarkdown).toContain('## Trochoidal Slot & RCTF (EQ-CAM-014)');
    expect(trochOnly.calculationSheetMarkdown).not.toContain('## Endmill Deflection');
    expect(trochOnly.calculationSheetMarkdown).not.toContain('## Warnings');

    // SLD-only mode with owner-calibrated customFrf -> 0 warnings, no Trochoidal section
    const sldOnly = buildHighSpeedCamWorkbench({
      mode: 'deflection-chatter-sld',
      trochoidal: BASE_TROCHOIDAL,
      customFrf: { naturalFreqHz: 1350, dampingRatio: 0.042, modalStiffnessNPerM: 1.8e7 },
    });
    expect(sldOnly.trochoidalPlan).toBeNull();
    expect(sldOnly.dynamics).not.toBeNull();
    expect(sldOnly.sourceTag).toBe('owner-calibrated');
    expect(sldOnly.warnings).toEqual([]);
    expect(sldOnly.calculationSheetMarkdown).not.toContain('## Trochoidal Slot');
    expect(sldOnly.calculationSheetMarkdown).not.toContain('## Warnings');
    expectTol(sldOnly.dynamics!.deflection.tipDeflectionUm, 16.180403);
    expect(sldOnly.passed).toBe(true);

    // Workbench FAIL when trochoidal fails ONLY vs when dynamics fails ONLY (kills passed logical mutants & FAIL text)
    const trochFailWb = buildHighSpeedCamWorkbench({
      mode: 'full-highspeed-workbench',
      trochoidal: { ...BASE_TROCHOIDAL, internalCornerRadiusMm: 5.1 },
    });
    expect(trochFailWb.trochoidalPlan!.analysis.passed).toBe(false);
    expect(trochFailWb.dynamics!.passed).toBe(true);
    expect(trochFailWb.passed).toBe(false);
    expect(trochFailWb.calculationSheetMarkdown).toContain('**Verdict:** FAIL');

    const dynFailWb = buildHighSpeedCamWorkbench({
      mode: 'full-highspeed-workbench',
      trochoidal: BASE_TROCHOIDAL,
      maxAllowedDeflectionMm: 0.005,
    });
    expect(dynFailWb.trochoidalPlan!.analysis.passed).toBe(true);
    expect(dynFailWb.dynamics!.passed).toBe(false);
    expect(dynFailWb.passed).toBe(false);
    expect(dynFailWb.calculationSheetMarkdown).toContain('**Verdict:** FAIL');

    // K-08 3x byte-identical LF-only determinism across all 3 modes
    for (const mode of ['trochoidal-slot-rctf', 'deflection-chatter-sld', 'full-highspeed-workbench'] as const) {
      const runs = [0, 1, 2].map(() => buildHighSpeedCamWorkbench({ mode, trochoidal: BASE_TROCHOIDAL }));
      expect(runs[1]!.calculationSheetMarkdown).toBe(runs[0]!.calculationSheetMarkdown);
      expect(runs[2]!.calculationSheetMarkdown).toBe(runs[0]!.calculationSheetMarkdown);
      expect(runs[1]!.reportJson).toBe(runs[0]!.reportJson);
      expect(runs[2]!.reportJson).toBe(runs[0]!.reportJson);
      expect(runs[0]!.calculationSheetMarkdown).not.toContain('\r');
      expect(runs[0]!.reportJson).not.toContain('\r');
      expect(renderHighSpeedWorkbenchMarkdown(runs[0]!)).toBe(runs[0]!.calculationSheetMarkdown);
      expect(serializeHighSpeedWorkbenchJson(runs[0]!)).toBe(runs[0]!.reportJson);
    }

    // fluteCoreFactorOverride === 1.0 boundary, overallStickoutMm === fluteLengthMm, axialDepthMm === fluteLengthMm, fluteCount === 1
    const exactGeom = evaluateCantileverEndmillDeflection({
      ...BASE_B1, fluteCount: 1, fluteLengthMm: 20, overallStickoutMm: 20, axialDepthMm: 20, fluteCoreFactorOverride: 1.0,
    });
    expectTol(exactGeom.effectiveFluteCoreDiaMm, 10.0);
    expect(exactGeom.tipDeflectionUm).toBeGreaterThan(0);
  });

  it('rejects invalid deflection, FRF & workbench inputs with typed HighSpeedCamError codes & messages', () => {
    const expectCode = (fn: () => unknown, code: string, msgFragment: string): void => {
      try {
        fn();
        expect.unreachable(`Expected ${code}`);
      } catch (err) {
        expect(err).toBeInstanceOf(HighSpeedCamError);
        expect((err as HighSpeedCamError).code).toBe(code);
        expect((err as HighSpeedCamError).message).toContain(msgFragment);
      }
    };
    expectCode(() => getFluteCoreStiffnessFactor(0), 'INVALID_DEFLECTION_PARAMS', 'fluteCount');
    expectCode(() => getFluteCoreStiffnessFactor(2.5), 'INVALID_DEFLECTION_PARAMS', 'fluteCount');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, toolDiameterMm: 0 }), 'INVALID_DEFLECTION_PARAMS', 'toolDiameterMm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, shankDiameterMm: 0 }), 'INVALID_DEFLECTION_PARAMS', 'shankDiameterMm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, fluteLengthMm: 0 }), 'INVALID_DEFLECTION_PARAMS', 'fluteLengthMm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, overallStickoutMm: 0 }), 'INVALID_DEFLECTION_PARAMS', 'overallStickoutMm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, fluteCount: 0 }), 'INVALID_DEFLECTION_PARAMS', 'fluteCount');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, fluteCount: 1.5 }), 'INVALID_DEFLECTION_PARAMS', 'fluteCount');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, axialDepthMm: 0 }), 'INVALID_DEFLECTION_PARAMS', 'axialDepthMm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, radialStepoverMm: 0 }), 'INVALID_DEFLECTION_PARAMS', 'radialStepoverMm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, chipLoadMmPerTooth: 0 }), 'INVALID_DEFLECTION_PARAMS', 'chipLoadMmPerTooth');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, spindleRpm: 0 }), 'INVALID_DEFLECTION_PARAMS', 'spindleRpm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, overallStickoutMm: 10, fluteLengthMm: 22 }), 'INVALID_DEFLECTION_PARAMS', 'overallStickoutMm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, axialDepthMm: 25, fluteLengthMm: 22 }), 'INVALID_DEFLECTION_PARAMS', 'axialDepthMm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, radialStepoverMm: 12 }), 'INVALID_DEFLECTION_PARAMS', 'radialStepoverMm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, fluteCoreFactorOverride: 1.5 }), 'INVALID_DEFLECTION_PARAMS', 'fluteCoreFactorOverride');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, fluteCoreFactorOverride: 0 }), 'INVALID_DEFLECTION_PARAMS', 'fluteCoreFactorOverride');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, maxAllowedDeflectionMm: 0 }), 'INVALID_DEFLECTION_PARAMS', 'maxAllowedDeflectionMm');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, machineId: 'bad' as EndmillDeflectionAndSldInput['machineId'] }), 'INVALID_DEFLECTION_PARAMS', 'Unknown');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, materialId: 'bad' as EndmillDeflectionAndSldInput['materialId'] }), 'INVALID_DEFLECTION_PARAMS', 'Unknown');
    expectCode(() => evaluateCantileverEndmillDeflection({ ...BASE_B1, substrate: 'wood' as EndmillDeflectionAndSldInput['substrate'] }), 'INVALID_DEFLECTION_PARAMS', 'substrate');

    expectCode(() => evaluateAltintasBudakSld({ ...BASE_B1, toolDiameterMm: 0 }), 'INVALID_DEFLECTION_PARAMS', 'toolDiameterMm');
    expectCode(() => evaluateAltintasBudakSld({ ...BASE_B1, customFrf: { naturalFreqHz: 0, dampingRatio: 0.03, modalStiffnessNPerM: 1e7 } }), 'INVALID_SLD_FRF_PARAMS', 'customFrf');
    expectCode(() => evaluateAltintasBudakSld({ ...BASE_B1, customFrf: { naturalFreqHz: 1200, dampingRatio: 0.5, modalStiffnessNPerM: 1e7 } }), 'INVALID_SLD_FRF_PARAMS', 'customFrf');
    expectCode(() => evaluateAltintasBudakSld({ ...BASE_B1, customFrf: { naturalFreqHz: 1200, dampingRatio: 0, modalStiffnessNPerM: 1e7 } }), 'INVALID_SLD_FRF_PARAMS', 'customFrf');
    expectCode(() => evaluateAltintasBudakSld({ ...BASE_B1, customFrf: { naturalFreqHz: 1200, dampingRatio: 0.03, modalStiffnessNPerM: 0 } }), 'INVALID_SLD_FRF_PARAMS', 'customFrf');
    expectCode(() => evaluateAltintasBudakSld(BASE_B1, 0), 'INVALID_SLD_FRF_PARAMS', 'specificCuttingForceMpa');

    expectCode(
      () => buildHighSpeedCamWorkbench({ mode: 'invalid' as HighSpeedWorkbenchInput['mode'], trochoidal: BASE_TROCHOIDAL }),
      'INVALID_HIGHSPEED_WORKBENCH_PARAMS',
      'Unsupported workbench mode',
    );
  });
});
