import { describe, expect, it } from 'vitest';
import {
  SPRING_BUCKLING_FIXITY_ALPHA,
  SPRING_WIRE_MATERIAL_CATALOG,
  SpringBenchError,
  TORSION_UNWIND_YIELD_KNOCKDOWN,
  computeBergstrasserFactor,
  computeTorsionCurvatureFactors,
  computeWahlFactor,
  evaluateHelicalCompressionSpring,
  evaluateHelicalTorsionSpring,
  type HelicalCompressionSpringInput,
  type HelicalSpringEndType,
  type HelicalTorsionSpringInput,
  type SpringBucklingEndFixity,
  type SpringWireMaterialId,
} from '../../src/springs/index.js';

const BASE_S1: HelicalCompressionSpringInput = {
  wireDiameterMm: 2.5,
  meanCoilDiameterMm: 20.0,
  activeCoils: 8,
  freeLengthMm: 60.0,
  endType: 'squared-ground',
  endFixity: 'fixed-parallel-flat',
  materialId: 'music-wire-a228',
  minDeflectionMm: 4.0,
  maxDeflectionMm: 16.0,
  excitationFreqHz: 10.0,
  isGuided: false,
};

const BASE_S2: HelicalTorsionSpringInput = {
  wireDiameterMm: 2.0,
  meanCoilDiameterMm: 12.0,
  bodyCoils: 8,
  leg1LengthMm: 20.0,
  leg2LengthMm: 20.0,
  materialId: 'music-wire-a228',
  minTorqueNmm: 100.0,
  maxTorqueNmm: 700.0,
  loadingDirection: 'wind-up',
  arborDiameterMm: 8.5,
};

function expectNear(actual: number, expected: number, tol = 1e-6): void {
  const scale = Math.max(1, Math.abs(expected));
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tol * scale);
}

describe('EQ-ASSY-008 — Helical Compression & Torsion Springs', () => {
  it('verifies BaseS1 clean compression spring baseline to <= 1e-6', () => {
    const r = evaluateHelicalCompressionSpring(BASE_S1);
    expectNear(r.springIndexC, 8.0);
    expectNear(r.outerDiameterMm, 22.5);
    expectNear(r.innerDiameterMm, 17.5);
    expect(r.totalCoils).toBe(10);
    expectNear(r.solidHeightMm, 25.0);
    expectNear(r.pitchMm, 6.875);
    expectNear(r.solidDeflectionMm, 35.0);
    expectNear(r.springRateNPerMm, 6.17980957031);
    expectNear(r.minForceN, 6.17980957031 * 4.0);
    expectNear(r.maxForceN, 6.17980957031 * 16.0);
    expectNear(r.solidForceN, 6.17980957031 * 35.0);
    expectNear(r.minDeflectionMm, 4.0);
    expectNear(r.maxDeflectionMm, 16.0);
    expectNear(r.clashGapMm, 19.0);
    expectNear(r.clashAllowanceFraction, 1.1875);
    expectNear(r.directShearFactorKs, 1.0625);
    expectNear(r.bergstrasserFactorKb, 1.17241379310);
    expectNear(r.wahlFactorKw, 1.18401785714);
    expectNear(r.sutMpa, 1935.92015500);
    expectNear(r.ssyMpa, 871.164069752);
    expectNear(r.ssuMpa, 0.67 * 1935.92015500);
    expectNear(r.sseMpa, 340.490613825);
    expectNear(r.targetFatigueStrengthMpa, 340.490613825);
    expectNear(r.wahlShearStressMaxMpa, 381.595646714);
    expectNear(r.nominalShearStressMpa, 381.595646714 / 1.18401785714);
    expectNear(r.directShearStressMpa, r.nominalShearStressMpa * 1.0625);
    expectNear(r.bergstrasserShearStressMpa, r.nominalShearStressMpa * r.bergstrasserFactorKb);
    expect(r.wahlShearStressSolidMpa).toBeGreaterThan(r.wahlShearStressMaxMpa);
    expectNear(r.staticSafetyFactorWahl, 2.28295075495);
    expectNear(r.staticSafetyFactorDirect, r.ssyMpa / r.directShearStressMpa);
    expectNear(r.staticSafetyFactorNominal, r.ssyMpa / r.nominalShearStressMpa);
    expectNear(r.solidSafetyFactorWahl, r.ssyMpa / r.wahlShearStressSolidMpa);
    expectNear(r.soderbergSafetyFactor, 1.44083996204);
    expectNear(r.goodmanSafetyFactor, 1.65523047924);
    expectNear(r.gerberSafetyFactor, 2.04348206560);
    expect(r.soderbergSafetyFactor).toBeLessThan(r.goodmanSafetyFactor);
    expect(r.goodmanSafetyFactor).toBeLessThan(r.gerberSafetyFactor);
    expect(r.estimatedLifeCycles).toBeNull();
    expectNear(r.absoluteStableLengthMm, 103.847716507);
    expect(r.criticalBucklingDeflectionMm).toBeNull();
    expect(r.bucklingSafetyFactor).toBeNull();
    expectNear(r.fundamentalSurgeFreqHz, 282.424809981);
    expectNear(r.surgeHarmonicRatio!, 28.2424809981);
    expect(r.indexStatus).toBe('ok');
    expect(r.clashStatus).toBe('ok');
    expect(r.staticStressStatus).toBe('ok');
    expect(r.bucklingStatus).toBe('unconditionally-stable');
    expect(r.surgeStatus).toBe('ok');
    expect(r.fatigueStatus).toBe('ok');
    expect(r.passed).toBe(true);
    expect(r.sourceTag).toBe('reference-default');
    expect(r.warnings).toEqual([]);
  });

  it('verifies BaseS2 torsion spring baseline & Hamilton Rec. #1c fatigue-margin-warn lock', () => {
    const r = evaluateHelicalTorsionSpring(BASE_S2);
    expectNear(r.springIndexC, 6.0);
    expectNear(r.innerCurvatureKi, 1.14166666667);
    expectNear(r.outerCurvatureKo, 0.886904761905);
    expectNear(r.equivalentTurnsNe, 8.35367765132);
    expectNear(r.angularRateNmmPerRad, 516.239694660);
    expectNear(r.angularRateNmmPerDeg, 9.01008240130);
    expectNear(r.maxDeflectionDeg, 77.6907434164);
    expectNear(r.maxDeflectionRev, 0.215807620601);
    expectNear(r.maxDeflectionRad, 700.0 / 516.239694660);
    expectNear(r.innerBendingStressMaxMpa, 1017.53060283);
    expectNear(r.outerBendingStressMaxMpa, r.outerCurvatureKo * ((32 * 700) / (Math.PI * 8)));
    expectNear(r.effectiveBendingYieldMpa, 1559.67458695);
    expectNear(r.staticSafetyFactor, 1.53280361555);
    expectNear(r.soderbergSafetyFactor, 1.00410932035);
    expectNear(r.goodmanSafetyFactor, 1.09422169525);
    expectNear(r.gerberSafetyFactor, 1.35552026878);
    expectNear(r.freeInnerDiameterMm, 10.0);
    expectNear(r.deflectedInnerDiameterMm, 9.68479161553);
    expectNear(r.arborClearanceMm!, 1.18479161553);
    expect(r.indexStatus).toBe('ok');
    expect(r.staticStressStatus).toBe('ok');
    expect(r.fatigueStatus).toBe('fatigue-margin-warn');
    expect(r.windingDirectionStatus).toBe('ok');
    expect(r.arborStatus).toBe('ok');
    expect(r.passed).toBe(true);
    expect(r.sourceTag).toBe('reference-default');
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain('Narrow bending Goodman fatigue margin');

    // Clean passing torsion with zero warnings
    const cleanTors = evaluateHelicalTorsionSpring({ ...BASE_S2, minTorqueNmm: 50, maxTorqueNmm: 300 });
    expect(cleanTors.fatigueStatus).toBe('ok');
    expect(cleanTors.warnings).toEqual([]);
    expect(cleanTors.passed).toBe(true);
  });

  it('catches Trap S1 tight-index C=3 Wahl curvature yield & Basquin finite life (@1e5 / @5e5 / <=1e3)', () => {
    const baseTrapS1: HelicalCompressionSpringInput = {
      wireDiameterMm: 4.0,
      meanCoilDiameterMm: 12.0,
      activeCoils: 6,
      freeLengthMm: 45.0,
      endType: 'squared-ground',
      endFixity: 'fixed-parallel-flat',
      materialId: 'music-wire-a228',
      minForceN: 200.0,
      maxForceN: 1100.0,
      excitationFreqHz: 5.0,
    };
    const r = evaluateHelicalCompressionSpring(baseTrapS1);
    expectNear(r.springRateNPerMm, 250.0);
    expectNear(r.minDeflectionMm, 200.0 / 250.0);
    expectNear(r.maxDeflectionMm, 1100.0 / 250.0);
    expectNear(r.directShearFactorKs, 1.16666666667);
    expectNear(r.bergstrasserFactorKb, 1.55555555556);
    expectNear(r.wahlFactorKw, 1.58);
    expectNear(r.nominalShearStressMpa, 525.211312203);
    expectNear(r.directShearStressMpa, 612.746530904);
    expectNear(r.wahlShearStressMaxMpa, 829.833873281);
    expectNear(r.ssyMpa, 813.771653162);
    expectNear(r.staticSafetyFactorNominal, 1.54941760441);
    expectNear(r.staticSafetyFactorDirect, 1.32807223235);
    expectNear(r.staticSafetyFactorWahl, 0.980644053423);
    expectNear(r.goodmanSafetyFactor, 0.728486526666);
    expectNear(r.soderbergSafetyFactor, 0.636712081982);
    expectNear(r.gerberSafetyFactor, 0.896935453161);
    expectNear(r.estimatedLifeCycles!, 193059.564984);
    expect(r.indexStatus).toBe('tight-index-warn');
    expect(r.staticStressStatus).toBe('yield-fail');
    expect(r.fatigueStatus).toBe('fatigue-fail');
    expect(r.passed).toBe(false);
    expect(r.warnings.some((w) => w.includes('Tight spring index C = 3.000'))).toBe(true);
    expect(r.warnings.some((w) => w.includes('Wahl static shear stress'))).toBe(true);
    expect(r.warnings.some((w) => w.includes('Goodman fatigue failure'))).toBe(true);

    const r1e5 = evaluateHelicalCompressionSpring({ ...baseTrapS1, targetCycles: 1e5 });
    expectNear(r1e5.goodmanSafetyFactor, 1.04858050207);
    expect(r1e5.fatigueStatus).toBe('fatigue-margin-warn');
    expect(r1e5.warnings.some((w) => w.includes('Narrow Goodman fatigue margin'))).toBe(true);

    const r5e5 = evaluateHelicalCompressionSpring({ ...baseTrapS1, targetCycles: 5e5 });
    expectNear(r5e5.goodmanSafetyFactor, 0.931076620662);
    expect(r5e5.fatigueStatus).toBe('fatigue-fail');

    const r1e3 = evaluateHelicalCompressionSpring({ ...baseTrapS1, targetCycles: 1e3 });
    expectNear(r1e3.targetFatigueStrengthMpa, 0.90 * r1e3.ssuMpa);
    const r500 = evaluateHelicalCompressionSpring({ ...baseTrapS1, targetCycles: 500 });
    expectNear(r500.targetFatigueStrengthMpa, 0.90 * r500.ssuMpa);
    const r1e7 = evaluateHelicalCompressionSpring({ ...baseTrapS1, targetCycles: 1e7 });
    expectNear(r1e7.targetFatigueStrengthMpa, r1e7.sseMpa);
  });

  it('catches Trap S2 slender Euler-Haringx buckling & clears when isGuided = true', () => {
    const trapS2: HelicalCompressionSpringInput = {
      wireDiameterMm: 1.5,
      meanCoilDiameterMm: 12.0,
      activeCoils: 20,
      freeLengthMm: 96.0,
      endType: 'squared-ground',
      endFixity: 'fixed-parallel-flat',
      materialId: 'music-wire-a228',
      minDeflectionMm: 4.0,
      maxDeflectionMm: 28.0,
      excitationFreqHz: 5.0,
      isGuided: false,
    };
    const r = evaluateHelicalCompressionSpring(trapS2);
    expectNear(r.staticSafetyFactorWahl, 2.10725854010);
    expectNear(r.goodmanSafetyFactor, 1.31751085190);
    expectNear(r.clashAllowanceFraction, 1.25);
    expectNear(r.surgeHarmonicRatio!, 37.6566413308);
    expectNear(r.absoluteStableLengthMm, 62.3086299039);
    expectNear(r.criticalBucklingDeflectionMm!, 18.8667872941);
    expectNear(r.bucklingSafetyFactor!, 0.673813831933);
    expect(r.bucklingStatus).toBe('buckling-fail');
    expect(r.passed).toBe(false);
    expect(r.warnings.some((w) => w.includes('Euler-Haringx buckling failure'))).toBe(true);

    const guided = evaluateHelicalCompressionSpring({ ...trapS2, isGuided: true });
    expect(guided.bucklingStatus).toBe('guided-constrained');
    expect(guided.passed).toBe(true);
    expect(guided.warnings).toEqual([]);

    // Exact buckling boundary n_buck === 1.0 -> warn; === 1.25 -> ok
    const yCr = r.criticalBucklingDeflectionMm!;
    const exact1 = evaluateHelicalCompressionSpring({ ...trapS2, minDeflectionMm: 2.0, maxDeflectionMm: yCr });
    expect(exact1.bucklingStatus).toBe('buckling-margin-warn');
    expect(exact1.warnings.some((w) => w.includes('Low buckling margin'))).toBe(true);
    expect(exact1.passed).toBe(true);

    const exact125 = evaluateHelicalCompressionSpring({ ...trapS2, minDeflectionMm: 2.0, maxDeflectionMm: yCr / 1.25 });
    expect(exact125.bucklingStatus).toBe('ok');
    expect(exact125.passed).toBe(true);

    const zeroBuck = evaluateHelicalCompressionSpring({ ...trapS2, minDeflectionMm: 0, maxDeflectionMm: 0 });
    expect(zeroBuck.bucklingSafetyFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroBuck.bucklingStatus).toBe('ok');
  });

  it('catches Trap S3 longitudinal surge resonance (6th harmonic) and tests exact surge boundaries', () => {
    const trapS3: HelicalCompressionSpringInput = {
      wireDiameterMm: 2.0,
      meanCoilDiameterMm: 20.0,
      activeCoils: 12,
      freeLengthMm: 60.0,
      endType: 'squared-ground',
      endFixity: 'fixed-parallel-flat',
      materialId: 'chrome-vanadium-a231',
      minDeflectionMm: 4.0,
      maxDeflectionMm: 14.0,
      excitationFreqHz: 24.5,
    };
    const r = evaluateHelicalCompressionSpring(trapS3);
    expectNear(r.staticSafetyFactorWahl, 5.43731951598);
    expectNear(r.goodmanSafetyFactor, 3.93175866576);
    expectNear(r.absoluteStableLengthMm, 105.435754044);
    expectNear(r.clashAllowanceFraction, 1.28571428571);
    expectNear(r.fundamentalSurgeFreqHz, 147.050909148);
    expectNear(r.surgeHarmonicRatio!, 6.00207792440);
    expect(r.bucklingStatus).toBe('unconditionally-stable');
    expect(r.surgeStatus).toBe('surge-resonance-fail');
    expect(r.passed).toBe(false);
    expect(r.warnings.some((w) => w.includes('Longitudinal surge resonance failure'))).toBe(true);

    const exact10 = evaluateHelicalCompressionSpring({ ...trapS3, excitationFreqHz: r.fundamentalSurgeFreqHz / 10.0 });
    expect(exact10.surgeStatus).toBe('surge-margin-warn');
    expect(exact10.warnings.some((w) => w.includes('Narrow surge separation margin'))).toBe(true);
    expect(exact10.passed).toBe(true);

    const exact15 = evaluateHelicalCompressionSpring({ ...trapS3, excitationFreqHz: r.fundamentalSurgeFreqHz / 15.0 });
    expect(exact15.surgeStatus).toBe('ok');
    expect(exact15.warnings).toEqual([]);

    const noSurge = evaluateHelicalCompressionSpring({ ...trapS3, excitationFreqHz: 0 });
    expect(noSurge.surgeHarmonicRatio).toBeNull();
    expect(noSurge.surgeStatus).toBe('not-applicable');

    const fixedFree = evaluateHelicalCompressionSpring({ ...trapS3, endFixity: 'fixed-free', excitationFreqHz: 0 });
    expectNear(fixedFree.fundamentalSurgeFreqHz, 0.5 * r.fundamentalSurgeFreqHz);
  });

  it('catches Trap S4a wrong-way unwind 0.60x knockdown & Trap S4b wind-up arbor binding', () => {
    expect(TORSION_UNWIND_YIELD_KNOCKDOWN).toBe(0.6);
    const s4a = evaluateHelicalTorsionSpring({
      ...BASE_S2,
      maxTorqueNmm: 850.0,
      loadingDirection: 'unwind',
    });
    expectNear(s4a.effectiveBendingYieldMpa, 935.804752173);
    expectNear(s4a.innerBendingStressMaxMpa, 1235.57287487);
    expectNear(s4a.staticSafetyFactor, 0.757385315918);
    expectNear(s4a.goodmanSafetyFactor, 0.889528953181);
    expectNear(s4a.deflectedInnerDiameterMm, 10.4063900887);
    expect(s4a.windingDirectionStatus).toBe('unwind-residual-stress-fail');
    expect(s4a.staticStressStatus).toBe('yield-fail');
    expect(s4a.fatigueStatus).toBe('fatigue-fail');
    expect(s4a.passed).toBe(false);
    expect(s4a.warnings.some((w) => w.includes('Wrong-way unwind loading'))).toBe(true);
    expect(s4a.warnings.some((w) => w.includes('Inner-fiber bending stress'))).toBe(true);
    expect(s4a.warnings.some((w) => w.includes('Bending Goodman fatigue failure'))).toBe(true);

    // Isolated unwind failure (passes yield, fatigue, arbor)
    const isolatedUnwind = evaluateHelicalTorsionSpring({
      ...BASE_S2,
      minTorqueNmm: 50,
      maxTorqueNmm: 200,
      loadingDirection: 'unwind',
    });
    expect(isolatedUnwind.staticStressStatus).toBe('ok');
    expect(isolatedUnwind.fatigueStatus).toBe('ok');
    expect(isolatedUnwind.arborStatus).toBe('ok');
    expect(isolatedUnwind.windingDirectionStatus).toBe('unwind-residual-stress-fail');
    expect(isolatedUnwind.passed).toBe(false);

    // Isolated torsion yield failure (passes fatigue, wind-up, arbor)
    const isolatedYieldTors = evaluateHelicalTorsionSpring({
      ...BASE_S2,
      minTorqueNmm: 300,
      maxTorqueNmm: 400,
      customMaterial: { bendingYieldMpa: 500, bendingEnduranceMpa: 2000, sutMpa: 3000 },
    });
    expect(isolatedYieldTors.staticStressStatus).toBe('yield-fail');
    expect(isolatedYieldTors.fatigueStatus).toBe('ok');
    expect(isolatedYieldTors.passed).toBe(false);

    // Isolated torsion fatigue failure (passes static yield, wind-up, arbor)
    const isolatedFatigueTors = evaluateHelicalTorsionSpring({
      ...BASE_S2,
      minTorqueNmm: 0,
      maxTorqueNmm: 500,
      customMaterial: { bendingYieldMpa: 3000, bendingEnduranceMpa: 200, sutMpa: 2000 },
    });
    expect(isolatedFatigueTors.staticStressStatus).toBe('ok');
    expect(isolatedFatigueTors.fatigueStatus).toBe('fatigue-fail');
    expect(isolatedFatigueTors.passed).toBe(false);

    const s4b = evaluateHelicalTorsionSpring({
      ...BASE_S2,
      minTorqueNmm: 250.0,
      maxTorqueNmm: 750.0,
      loadingDirection: 'wind-up',
      arborDiameterMm: 9.75,
    });
    expectNear(s4b.staticSafetyFactor, 1.43061670784);
    expectNear(s4b.soderbergSafetyFactor, 1.01496455624);
    expectNear(s4b.goodmanSafetyFactor, 1.13284128449);
    expectNear(s4b.deflectedInnerDiameterMm, 9.66290919431);
    expectNear(s4b.arborClearanceMm!, -0.0870908056933);
    expect(s4b.arborStatus).toBe('arbor-bind-fail');
    expect(s4b.fatigueStatus).toBe('fatigue-margin-warn');
    expect(s4b.passed).toBe(false);
    expect(s4b.warnings.some((w) => w.includes('Wind-up arbor binding'))).toBe(true);

    // Exact arbor clearance === 0 -> fail; === 0.05 * freeID -> ok; < 0.05 -> warn
    const baseS2Res = evaluateHelicalTorsionSpring(BASE_S2);
    const bindExact = evaluateHelicalTorsionSpring({ ...BASE_S2, arborDiameterMm: baseS2Res.deflectedInnerDiameterMm });
    expect(bindExact.arborStatus).toBe('arbor-bind-fail');
    const tightArbor = evaluateHelicalTorsionSpring({ ...BASE_S2, arborDiameterMm: 9.4 });
    expect(tightArbor.arborStatus).toBe('tight-arbor-warn');
    expect(tightArbor.warnings.some((w) => w.includes('Tight arbor clearance'))).toBe(true);
    expect(tightArbor.passed).toBe(true);
    const exactOkArbor = evaluateHelicalTorsionSpring({ ...BASE_S2, arborDiameterMm: baseS2Res.deflectedInnerDiameterMm - 0.5 });
    expect(exactOkArbor.arborStatus).toBe('ok');

    const noArbor = evaluateHelicalTorsionSpring({ ...BASE_S2, arborDiameterMm: null });
    expect(noArbor.arborClearanceMm).toBeNull();
    expect(noArbor.arborStatus).toBe('not-applicable');
  });

  it('enforces exact material-dependent Euler-Haringx (Rec. #1a) across all 5 alloys, 4 fixities, 4 end types & shot-peening', () => {
    const expectedAlloys: Record<SpringWireMaterialId, readonly [number, RegExp]> = {
      'music-wire-a228': [2.596192913, /Music Wire/],
      'chrome-vanadium-a231': [2.635893851, /Chrome-Vanadium/],
      'oil-tempered-a229': [2.594133971, /Oil-Tempered/],
      'stainless-17-7ph': [2.660964377, /17-7 PH/],
      'stainless-302-a313': [2.719328762, /302 Stainless/],
    };
    for (const [id, [ratio, labelRe]] of Object.entries(expectedAlloys) as [SpringWireMaterialId, readonly [number, RegExp]][]) {
      expect(SPRING_WIRE_MATERIAL_CATALOG[id].sourceTag).toBe('reference-default');
      expect(SPRING_WIRE_MATERIAL_CATALOG[id].label).toMatch(labelRe);
      const r = evaluateHelicalCompressionSpring({ ...BASE_S1, materialId: id, endFixity: 'pivoted-both' });
      expectNear(r.absoluteStableLengthMm / BASE_S1.meanCoilDiameterMm, ratio, 1e-6);
      const peened = evaluateHelicalCompressionSpring({ ...BASE_S1, materialId: id, shotPeened: true });
      expect(peened.sseMpa).toBeGreaterThan(r.sseMpa);
      const tPeened = evaluateHelicalTorsionSpring({ ...BASE_S2, materialId: id, shotPeened: true });
      const tUnpeened = evaluateHelicalTorsionSpring({ ...BASE_S2, materialId: id, shotPeened: false });
      expect(tPeened.goodmanSafetyFactor).toBeGreaterThan(tUnpeened.goodmanSafetyFactor);
    }

    const fixities: SpringBucklingEndFixity[] = ['fixed-parallel-flat', 'fixed-pivoted', 'pivoted-both', 'fixed-free'];
    for (const fixity of fixities) {
      const r = evaluateHelicalCompressionSpring({ ...BASE_S1, endFixity: fixity });
      expectNear(r.absoluteStableLengthMm, (20.0 * 2.596192913) / SPRING_BUCKLING_FIXITY_ALPHA[fixity], 1e-6);
    }

    const endCases: readonly [HelicalSpringEndType, number, number, number][] = [
      ['plain', 8, 22.5, (60 - 2.5) / 8],
      ['plain-ground', 9, 22.5, 60 / 8],
      ['squared-closed', 10, 27.5, (60 - 7.5) / 8],
      ['squared-ground', 10, 25.0, (60 - 5.0) / 8],
    ];
    for (const [endType, nt, ls, pitch] of endCases) {
      const r = evaluateHelicalCompressionSpring({ ...BASE_S1, endType });
      expect(r.totalCoils).toBe(nt);
      expectNear(r.solidHeightMm, ls);
      expectNear(r.pitchMm, pitch);
    }
  });

  it('enforces zero-branch Gerber/Goodman NaN guards (Rec. #1b), exact boundaries, isolated fails & customMaterial', () => {
    const staticComp = evaluateHelicalCompressionSpring({ ...BASE_S1, minDeflectionMm: 10.0, maxDeflectionMm: 10.0 });
    expect(Number.isFinite(staticComp.goodmanSafetyFactor)).toBe(true);
    expectNear(staticComp.goodmanSafetyFactor, staticComp.ssuMpa / staticComp.meanStressMpa);
    expectNear(staticComp.gerberSafetyFactor, staticComp.ssuMpa / staticComp.meanStressMpa);
    expectNear(staticComp.soderbergSafetyFactor, staticComp.ssyMpa / staticComp.meanStressMpa);
    expect(staticComp.estimatedLifeCycles).toBeNull();

    const zeroComp = evaluateHelicalCompressionSpring({ ...BASE_S1, minDeflectionMm: 0, maxDeflectionMm: 0 });
    expect(zeroComp.goodmanSafetyFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroComp.soderbergSafetyFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroComp.gerberSafetyFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroComp.staticSafetyFactorNominal).toBe(Number.POSITIVE_INFINITY);
    expect(zeroComp.staticSafetyFactorDirect).toBe(Number.POSITIVE_INFINITY);
    expect(zeroComp.staticSafetyFactorWahl).toBe(Number.POSITIVE_INFINITY);
    expect(zeroComp.clashAllowanceFraction).toBe(Number.POSITIVE_INFINITY);
    expect(zeroComp.estimatedLifeCycles).toBeNull();

    const zeroForceComp = evaluateHelicalCompressionSpring({ ...BASE_S1, minDeflectionMm: undefined, maxDeflectionMm: undefined, minForceN: 0, maxForceN: 0 });
    expect(zeroForceComp.maxDeflectionMm).toBe(0);
    expect(zeroForceComp.goodmanSafetyFactor).toBe(Number.POSITIVE_INFINITY);

    const revComp = evaluateHelicalCompressionSpring({ ...BASE_S1, minDeflectionMm: -5.0, maxDeflectionMm: 5.0 });
    expectNear(revComp.goodmanSafetyFactor, revComp.sseMpa / revComp.alternatingStressMpa);
    expectNear(revComp.soderbergSafetyFactor, revComp.goodmanSafetyFactor);
    expectNear(revComp.gerberSafetyFactor, revComp.goodmanSafetyFactor);

    const negMeanTors = evaluateHelicalTorsionSpring({ ...BASE_S2, minTorqueNmm: -300, maxTorqueNmm: 100 });
    expect(negMeanTors.meanStressMpa).toBeLessThan(0);
    expectNear(negMeanTors.goodmanSafetyFactor, negMeanTors.gerberSafetyFactor);
    expectNear(negMeanTors.goodmanSafetyFactor, negMeanTors.soderbergSafetyFactor);

    const staticTors = evaluateHelicalTorsionSpring({ ...BASE_S2, minTorqueNmm: 400, maxTorqueNmm: 400 });
    expectNear(staticTors.goodmanSafetyFactor, staticTors.gerberSafetyFactor);
    expect(staticTors.soderbergSafetyFactor).toBeLessThan(staticTors.goodmanSafetyFactor);

    const zeroTors = evaluateHelicalTorsionSpring({ ...BASE_S2, minTorqueNmm: 0, maxTorqueNmm: 0 });
    expect(zeroTors.goodmanSafetyFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroTors.staticSafetyFactor).toBe(Number.POSITIVE_INFINITY);

    // Exact index boundaries C === 4.0 and C === 12.0 -> ok (both compression and torsion)
    expect(evaluateHelicalCompressionSpring({ ...BASE_S1, wireDiameterMm: 2.5, meanCoilDiameterMm: 10.0 }).indexStatus).toBe('ok');
    expect(evaluateHelicalCompressionSpring({ ...BASE_S1, wireDiameterMm: 2.5, meanCoilDiameterMm: 30.0 }).indexStatus).toBe('ok');
    expect(evaluateHelicalTorsionSpring({ ...BASE_S2, wireDiameterMm: 2.0, meanCoilDiameterMm: 8.0, arborDiameterMm: null }).indexStatus).toBe('ok');
    expect(evaluateHelicalTorsionSpring({ ...BASE_S2, wireDiameterMm: 2.0, meanCoilDiameterMm: 24.0, arborDiameterMm: null }).indexStatus).toBe('ok');

    // Exact clash boundary 10% -> ok, < 10% -> low-clash-warn, isolated coil-bind-fail
    const ys = 35.0;
    const clash10 = evaluateHelicalCompressionSpring({ ...BASE_S1, minDeflectionMm: 10, maxDeflectionMm: ys / 1.1 });
    expect(clash10.clashStatus).toBe('ok');
    const lowClash = evaluateHelicalCompressionSpring({ ...BASE_S1, minDeflectionMm: 5.0, maxDeflectionMm: 33.0 });
    expect(lowClash.clashStatus).toBe('low-clash-warn');
    expect(lowClash.warnings.some((w) => w.includes('Low clash allowance 6.06%'))).toBe(true);
    expect(lowClash.staticStressStatus).toBe('low-margin-warn');
    expect(lowClash.warnings.some((w) => w.includes('Low Wahl static yield margin'))).toBe(true);

    const isolatedBind = evaluateHelicalCompressionSpring({
      ...BASE_S1,
      minDeflectionMm: 35.0,
      maxDeflectionMm: 35.0,
      customMaterial: { torsionalYieldMpa: 2500, sutMpa: 3000, torsionalEnduranceMpa: 1200 },
    });
    expect(isolatedBind.clashStatus).toBe('coil-bind-fail');
    expect(isolatedBind.staticStressStatus).toBe('ok');
    expect(isolatedBind.fatigueStatus).toBe('ok');
    expect(isolatedBind.passed).toBe(false);
    expect(isolatedBind.warnings.some((w) => w.includes('Coil bind failure'))).toBe(true);

    // Isolated compression yield-fail & isolated fatigue-fail & exact static/fatigue boundaries
    const refTauW = evaluateHelicalCompressionSpring(BASE_S1).wahlShearStressMaxMpa;
    const exactYield1 = evaluateHelicalCompressionSpring({ ...BASE_S1, customMaterial: { torsionalYieldMpa: refTauW } });
    expect(exactYield1.staticStressStatus).toBe('low-margin-warn');
    const exactYield125 = evaluateHelicalCompressionSpring({ ...BASE_S1, customMaterial: { torsionalYieldMpa: refTauW * 1.25 } });
    expect(exactYield125.staticStressStatus).toBe('ok');
    const isoCompYield = evaluateHelicalCompressionSpring({ ...BASE_S1, customMaterial: { torsionalYieldMpa: refTauW * 0.9, torsionalEnduranceMpa: 1000, sutMpa: 3000 } });
    expect(isoCompYield.staticStressStatus).toBe('yield-fail');
    expect(isoCompYield.fatigueStatus).toBe('ok');
    expect(isoCompYield.passed).toBe(false);
    const isoCompFat = evaluateHelicalCompressionSpring({ ...BASE_S1, customMaterial: { torsionalYieldMpa: 2500, torsionalEnduranceMpa: 100 } });
    expect(isoCompFat.staticStressStatus).toBe('ok');
    expect(isoCompFat.fatigueStatus).toBe('fatigue-fail');
    expect(isoCompFat.passed).toBe(false);

    // Exact wire diameter [0.1, 16.0] boundary: NO extrapolation warning at 0.1 and 16.0
    const dMinOk = evaluateHelicalCompressionSpring({ ...BASE_S1, wireDiameterMm: 0.1, meanCoilDiameterMm: 0.8, freeLengthMm: 2.5, minDeflectionMm: 0.1, maxDeflectionMm: 0.4 });
    expect(dMinOk.warnings.some((w) => w.includes('correlation range'))).toBe(false);
    const dMaxOk = evaluateHelicalCompressionSpring({ ...BASE_S1, wireDiameterMm: 16.0, meanCoilDiameterMm: 128.0, freeLengthMm: 380.0, minDeflectionMm: 10, maxDeflectionMm: 40 });
    expect(dMaxOk.warnings.some((w) => w.includes('correlation range'))).toBe(false);

    const looseBind = evaluateHelicalCompressionSpring({
      ...BASE_S1, wireDiameterMm: 1.0, meanCoilDiameterMm: 14.0, activeCoils: 5, freeLengthMm: 20.0, minDeflectionMm: 1.0, maxDeflectionMm: 13.0,
    });
    expect(looseBind.indexStatus).toBe('loose-index-warn');
    expect(looseBind.warnings.some((w) => w.includes('Loose spring index'))).toBe(true);
    expect(looseBind.clashStatus).toBe('coil-bind-fail');
    expect(looseBind.passed).toBe(false);

    const overUlt = evaluateHelicalCompressionSpring({
      ...BASE_S1, minDeflectionMm: 20.0, maxDeflectionMm: 34.0, customMaterial: { sutMpa: 600, torsionalEnduranceMpa: 120 },
    });
    expect(overUlt.estimatedLifeCycles).toBe(0);
    expect(overUlt.sourceTag).toBe('owner-calibrated');

    const customAll = evaluateHelicalCompressionSpring({
      ...BASE_S1, wireDiameterMm: 20.0, meanCoilDiameterMm: 160.0, freeLengthMm: 400.0, minDeflectionMm: 10.0, maxDeflectionMm: 40.0,
      customMaterial: {
        sutMpa: 1800, shearModulusMpa: 79000, elasticModulusMpa: 205000, densityGPerCm3: 7.82,
        torsionalYieldMpa: 900, bendingYieldMpa: 1400, torsionalEnduranceMpa: 360, bendingEnduranceMpa: 650,
      },
    });
    expect(customAll.sourceTag).toBe('owner-calibrated');
    expect(customAll.warnings.some((w) => w.includes('correlation range'))).toBe(false);

    const extrap = evaluateHelicalCompressionSpring({
      ...BASE_S1, wireDiameterMm: 18.0, meanCoilDiameterMm: 144.0, freeLengthMm: 360.0, minDeflectionMm: 10.0, maxDeflectionMm: 30.0, customMaterial: {},
    });
    expect(extrap.sourceTag).toBe('reference-default');
    expect(extrap.warnings.some((w) => w.includes('correlation range'))).toBe(true);

    const torsEdges = evaluateHelicalTorsionSpring({
      ...BASE_S2, wireDiameterMm: 0.08, meanCoilDiameterMm: 1.12, minTorqueNmm: 0.01, maxTorqueNmm: 0.06, arborDiameterMm: null,
    });
    expect(torsEdges.indexStatus).toBe('loose-index-warn');
    expect(torsEdges.warnings.some((w) => w.includes('Loose spring index'))).toBe(true);
    expect(torsEdges.warnings.some((w) => w.includes('correlation range'))).toBe(true);

    const torsTight = evaluateHelicalTorsionSpring({
      ...BASE_S2, wireDiameterMm: 3.0, meanCoilDiameterMm: 10.5, minTorqueNmm: 200, maxTorqueNmm: 2700, arborDiameterMm: null,
    });
    expect(torsTight.indexStatus).toBe('tight-index-warn');
    expect(torsTight.warnings.some((w) => w.includes('Tight spring index'))).toBe(true);
    expect(torsTight.staticStressStatus).toBe('low-margin-warn');
    expect(torsTight.warnings.some((w) => w.includes('Low static bending yield margin'))).toBe(true);
  });

  it('throws SpringBenchError with exact error codes & messages on invalid geometry, load, and material inputs', () => {
    expect(() => computeWahlFactor(1.5)).toThrow(/springIndexC/);
    expect(() => computeBergstrasserFactor(Number.NaN)).toThrow(/springIndexC/);
    expect(() => computeTorsionCurvatureFactors(1.2)).toThrow(/springIndexC/);

    try {
      computeWahlFactor(1.0);
    } catch (e) {
      expect(e).toBeInstanceOf(RangeError);
      expect(e).toBeInstanceOf(SpringBenchError);
      expect((e as SpringBenchError).name).toBe('SpringBenchError');
      expect((e as SpringBenchError).code).toBe('INVALID_SPRING_GEOMETRY');
    }

    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, wireDiameterMm: 0 })).toThrow(/wireDiameterMm must be finite and > 0/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, meanCoilDiameterMm: -1 })).toThrow(/meanCoilDiameterMm must be finite and > 0/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, activeCoils: 0 })).toThrow(/activeCoils must be finite and > 0/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, freeLengthMm: 0 })).toThrow(/freeLengthMm must be finite and > 0/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, wireDiameterMm: 4, meanCoilDiameterMm: 6 })).toThrow(/springIndexC/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, freeLengthMm: 25.0 })).toThrow(/exceed solidHeightMm/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, endType: 'bad' as HelicalSpringEndType })).toThrow(/Unknown endType/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, endFixity: 'bad' as SpringBucklingEndFixity })).toThrow(/Unknown endFixity/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, materialId: 'bad' as SpringWireMaterialId })).toThrow(/Unknown spring wire materialId/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, maxDeflectionMm: undefined, maxForceN: undefined })).toThrow(/Provide either maxDeflectionMm or maxForceN/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, minDeflectionMm: 20, maxDeflectionMm: 10 })).toThrow(/Deflection bounds/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, minDeflectionMm: Number.NaN, maxDeflectionMm: 10 })).toThrow(/Deflection bounds/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, minDeflectionMm: -10, maxDeflectionMm: -1 })).toThrow(/Deflection bounds/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, maxDeflectionMm: undefined, minForceN: 200, maxForceN: 100 })).toThrow(/Force bounds/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, maxDeflectionMm: undefined, minForceN: Number.NaN, maxForceN: 100 })).toThrow(/Force bounds/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, maxDeflectionMm: undefined, minForceN: -20, maxForceN: -5 })).toThrow(/Force bounds/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, excitationFreqHz: -1 })).toThrow(/excitationFreqHz must be finite and >= 0/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, targetCycles: 0 })).toThrow(/targetCycles must be finite and > 0/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, customMaterial: { elasticModulusMpa: 80000, shearModulusMpa: 80000 } })).toThrow(/elasticModulusMpa must exceed shearModulusMpa/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, customMaterial: { sutMpa: 590 } })).toThrow(/Zimmerli mean strength/);
    expect(() => evaluateHelicalCompressionSpring({ ...BASE_S1, customMaterial: { densityGPerCm3: 0 } })).toThrow(/customMaterial override must be finite and > 0/);

    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, wireDiameterMm: 0 })).toThrow(/wireDiameterMm/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, meanCoilDiameterMm: 0 })).toThrow(/meanCoilDiameterMm/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, bodyCoils: 0 })).toThrow(/bodyCoils/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, wireDiameterMm: 4, meanCoilDiameterMm: 6 })).toThrow(/springIndexC/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, loadingDirection: 'bad' as 'wind-up' })).toThrow(/Unknown loadingDirection/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, minTorqueNmm: 500, maxTorqueNmm: 200 })).toThrow(/Torque bounds/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, minTorqueNmm: Number.NaN, maxTorqueNmm: 200 })).toThrow(/Torque bounds/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, minTorqueNmm: -200, maxTorqueNmm: -10 })).toThrow(/Torque bounds/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, leg1LengthMm: -1 })).toThrow(/leg1LengthMm/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, leg2LengthMm: -1 })).toThrow(/leg2LengthMm/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, arborDiameterMm: 0 })).toThrow(/arborDiameterMm/);
    expect(() => evaluateHelicalTorsionSpring({ ...BASE_S2, loadingDirection: 'unwind', maxTorqueNmm: 50000 })).toThrow(/Unwind angular deflection/);
  });
});
