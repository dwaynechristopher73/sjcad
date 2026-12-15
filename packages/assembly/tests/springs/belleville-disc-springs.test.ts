import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  BELLEVILLE_CYCLIC_DEFLECTION_LIMIT_RATIO,
  BELLEVILLE_MATERIAL_CATALOG,
  SPRING_BENCH_PRESETS,
  SpringBenchError,
  buildSpringsBenchReport,
  computeAlmenLaszloConstants,
  evaluateBellevilleDiscPoint,
  evaluateBellevilleDiscSpring,
  evaluateHelicalCompressionSpring,
  evaluateHelicalTorsionSpring,
  renderSpringsBenchMarkdown,
  serializeSpringsBenchJson,
  type BellevilleDiscSpringInput,
  type BellevilleMaterialId,
  type SpringsBenchReportInput,
} from '../../src/springs/index.js';

const BASE_S3: BellevilleDiscSpringInput = {
  outerDiameterMm: 50.0,
  innerDiameterMm: 25.4,
  thicknessMm: 2.0,
  freeConeHeightMm: 1.2,
  minDiscDeflectionMm: 0.2,
  maxDiscDeflectionMm: 0.8,
  materialId: '51CrV4-spring-steel',
  parallelCount: 1,
  seriesCount: 4,
  coneFrictionMuM: 0.05,
  edgeFrictionMuR: 0.03,
  guideRodDiameterMm: 24.8,
  housingBoreDiameterMm: 50.6,
};

function expectNear(actual: number, expected: number, tol = 1e-6): void {
  const scale = Math.max(1, Math.abs(expected));
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tol * scale);
}

/** Independent rigid-section elasticity formula: sigma_t(r, z) = (E / (1 - nu^2)) * (phi / r) * [(r - r0)*(beta - phi/2) - z]. */
function rigidSectionStressMpa(
  de: number, di: number, t: number, h0: number, s: number, E: number, nu: number, r: number, z: number,
): number {
  const a = de * 0.5;
  const b = di * 0.5;
  const r0 = (a - b) / Math.log(de / di);
  const phi = s / (a - b);
  const beta = h0 / (a - b);
  return (E / (1 - nu * nu)) * (phi / r) * ((r - r0) * (beta - 0.5 * phi) - z);
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

describe('EQ-ASSY-009 — Almen-Laszlo Belleville Disc Springs & Unified Reporter', () => {
  it('verifies BaseS3 baseline, curveSamples, 15-digit rigid-section stress identity (<= 1e-12 MPa) & Rec. #1c lock', () => {
    expect(BELLEVILLE_CYCLIC_DEFLECTION_LIMIT_RATIO).toBe(0.75);
    const r = evaluateBellevilleDiscSpring(BASE_S3);
    expectNear(r.diameterRatioDelta, 1.96850393701);
    expectNear(r.coneRatioH0OverT, 0.6);
    expectNear(r.deflectionRatioSMaxOverH0, 0.8 / 1.2);
    expectNear(r.almenM, 0.682601577529);
    expectNear(r.almenC1, 1.21257624012);
    expectNear(r.almenC2, 1.36555273656);
    expectNear(r.discForceAtMaxN, 3667.60243634);
    expectNear(r.discForceFlatN, 5093.89227269);
    expectNear(r.discTangentStiffnessAtMaxNPerMm, 3735.52099997);
    expectNear(r.discMinTangentStiffnessNPerMm, 3480.82638634);
    expect(r.snapPeakDeflectionMm).toBeNull();
    expect(r.snapPeakForceN).toBeNull();
    expect(r.snapValleyDeflectionMm).toBeNull();
    expect(r.snapValleyForceN).toBeNull();
    expectNear(r.stressesAtMax.sigmaOmMpa, -810.718134776);
    expectNear(r.stressesAtMax.sigmaIMpa, -1571.11193809);
    expectNear(r.stressesAtMax.sigmaIIMpa, 747.547572812);
    expectNear(r.stressesAtMax.sigmaIIIMpa, 850.905779603);
    expectNear(r.staticOmSafetyFactor, 1.72686404799);
    expectNear(r.fatigueGoodmanPointII, 1.32495601310);
    expectNear(r.fatigueGoodmanPointIII, 1.21269469857);
    expect(r.governingFatiguePoint).toBe('III');
    expectNear(r.governingFatigueFactor, 1.21269469857);
    expect(r.parallelCount).toBe(1);
    expect(r.seriesCount).toBe(4);
    expectNear(r.stackFreeHeightMm, 4 * (1.2 + 2.0));
    expectNear(r.stackSolidHeightMm, 8.0);
    expectNear(r.stackDeflectionAtMaxMm, 3.2);
    expectNear(r.stackSlendernessRatio, 12.8 / 50.0);
    expectNear(r.frictionFactorTotal, 0.03);
    expectNear(r.stackForceIdealN, 3667.60243634);
    expectNear(r.stackForceLoadingN, 3781.03343952);
    expectNear(r.stackForceUnloadingN, 3560.77906440);
    expectNear(r.hysteresisBandwidthPct, 6.00540486438);
    expectNear(r.loadedOuterDiameterMm, 50.1879427814);
    expectNear(r.housingBoreClearanceMm!, 0.412057218583);
    expectNear(r.loadedInnerDiameterMm, 25.2237151391);
    expectNear(r.guideRodClearanceMm!, 0.423715139141);
    expect(r.regime).toBe('regressive-monotonic');
    expect(r.snapThroughStatus).toBe('monotonic-ok');
    expect(r.deflectionStatus).toBe('ok');
    expect(r.frictionStatus).toBe('ok');
    expect(r.guideStatus).toBe('ok');
    expect(r.staticStressStatus).toBe('ok');
    expect(r.fatigueStatus).toBe('fatigue-margin-warn');
    expect(r.passed).toBe(true);
    expect(r.sourceTag).toBe('reference-default');
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain('Narrow cyclic tensile Goodman fatigue margin at Point III');

    // Exact curveSamples numerical verification (deflection, ideal/load/unload, tangentStiffness)
    expect(r.curveSamples).toHaveLength(25);
    expect(r.curveSamples[0]!.deflectionMm).toBe(0);
    expect(r.curveSamples[0]!.forceIdealN).toBe(0);
    // Index 16 of 24 corresponds to s = (16/24)*1.2 = 0.8 mm = sMax!
    const sAtMax = r.curveSamples[16]!;
    expectNear(sAtMax.deflectionMm, 3.2);
    expectNear(sAtMax.forceIdealN, r.stackForceIdealN);
    expectNear(sAtMax.forceLoadingN, r.stackForceLoadingN);
    expectNear(sAtMax.forceUnloadingN, r.stackForceUnloadingN);
    expectNear(sAtMax.tangentStiffnessNPerMm, r.discTangentStiffnessAtMaxNPerMm / 4);
    expectNear(r.curveSamples[24]!.deflectionMm, 4.8);
    expectNear(r.curveSamples[24]!.forceIdealN, r.discForceFlatN);

    // 15-digit rigid-section stress identity (<= 1e-12 MPa)
    const mat = BELLEVILLE_MATERIAL_CATALOG['51CrV4-spring-steel'];
    const sI = rigidSectionStressMpa(50, 25.4, 2.0, 1.2, 0.8, mat.elasticModulusMpa, mat.poissonRatio, 12.7, 1.0);
    const sII = rigidSectionStressMpa(50, 25.4, 2.0, 1.2, 0.8, mat.elasticModulusMpa, mat.poissonRatio, 12.7, -1.0);
    const sIII = rigidSectionStressMpa(50, 25.4, 2.0, 1.2, 0.8, mat.elasticModulusMpa, mat.poissonRatio, 25.0, -1.0);
    expect(Math.abs(r.stressesAtMax.sigmaIMpa - sI)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(r.stressesAtMax.sigmaIIMpa - sII)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(r.stressesAtMax.sigmaIIIMpa - sIII)).toBeLessThanOrEqual(1e-12);
  });

  it('catches Trap S5a snap-through, Trap S5b bistable inversion & exact Zero-Rate Plateau (|k(h0)| <= 1e-12)', () => {
    const s5a = evaluateBellevilleDiscSpring({
      outerDiameterMm: 50.0,
      innerDiameterMm: 25.4,
      thicknessMm: 1.25,
      freeConeHeightMm: 2.5,
      minDiscDeflectionMm: 0.2,
      maxDiscDeflectionMm: 1.8,
      materialId: '51CrV4-spring-steel',
    });
    expectNear(s5a.snapPeakDeflectionMm!, 1.47937927384);
    expectNear(s5a.snapPeakForceN!, 3296.03787610);
    expectNear(s5a.discForceAtMaxN, 3202.58578629);
    expectNear(s5a.discTangentStiffnessAtMaxNPerMm, -548.853627038);
    expectNear(s5a.discMinTangentStiffnessNPerMm, -1036.35503595);
    expectNear(s5a.snapValleyForceN!, 1885.73730364);
    expectNear(s5a.fatigueGoodmanPointIII, 0.480412579627);
    expect(s5a.regime).toBe('snap-through-negative-rate');
    expect(s5a.snapThroughStatus).toBe('snap-through-unstable-fail');
    expect(s5a.fatigueStatus).toBe('fatigue-fail');
    expect(s5a.passed).toBe(false);
    expect(s5a.warnings.some((w) => w.includes('Snap-through instability'))).toBe(true);
    expect(s5a.warnings.some((w) => w.includes('Cyclic tensile Goodman fatigue failure'))).toBe(true);

    // Rigid-section identity on S5a (<= 1e-12 MPa)
    const mat = BELLEVILLE_MATERIAL_CATALOG['51CrV4-spring-steel'];
    expect(Math.abs(s5a.stressesAtMax.sigmaIMpa - rigidSectionStressMpa(50, 25.4, 1.25, 2.5, 1.8, mat.elasticModulusMpa, mat.poissonRatio, 12.7, 0.625))).toBeLessThanOrEqual(1e-12);

    // Isolated snap-through-unstable-fail (high custom strength so stress/fatigue pass)
    const isoSnap = evaluateBellevilleDiscSpring({
      outerDiameterMm: 50, innerDiameterMm: 25.4, thicknessMm: 1.25, freeConeHeightMm: 2.5,
      minDiscDeflectionMm: 1.5, maxDiscDeflectionMm: 1.5, materialId: '51CrV4-spring-steel',
      customMaterial: { yieldStrengthMpa: 5000, ultimateStrengthMpa: 6000, enduranceLimitMpa: 3000 },
    });
    expect(isoSnap.snapThroughStatus).toBe('snap-through-unstable-fail');
    expect(isoSnap.staticStressStatus).toBe('ok');
    expect(isoSnap.fatigueStatus).toBe('ok');
    expect(isoSnap.passed).toBe(false);

    const s5aWarn = evaluateBellevilleDiscSpring({
      outerDiameterMm: 50.0, innerDiameterMm: 25.4, thicknessMm: 1.25, freeConeHeightMm: 2.5,
      minDiscDeflectionMm: 0.2, maxDiscDeflectionMm: 1.0, materialId: '51CrV4-spring-steel',
    });
    expect(s5aWarn.snapThroughStatus).toBe('snap-through-risk-warn');
    expect(s5aWarn.warnings.some((w) => w.includes('Snap-through cone ratio'))).toBe(true);

    const s5b = evaluateBellevilleDiscSpring({
      outerDiameterMm: 50.0, innerDiameterMm: 25.4, thicknessMm: 1.0, freeConeHeightMm: 3.2,
      minDiscDeflectionMm: 0.2, maxDiscDeflectionMm: 2.8, materialId: '51CrV4-spring-steel',
    });
    expectNear(s5b.snapPeakDeflectionMm!, 1.54269294738);
    expectNear(s5b.snapValleyDeflectionMm!, 4.85730705262);
    expectNear(s5b.snapValleyForceN!, -717.426991460);
    expectNear(s5b.stressesAtMax.sigmaOmMpa, -1418.75673586);
    expectNear(s5b.staticOmSafetyFactor, 0.986779455996);
    expectNear(s5b.fatigueGoodmanPointIII, 0.306043805348);
    expect(s5b.regime).toBe('bistable-inversion');
    expect(s5b.snapThroughStatus).toBe('bistable-inversion-fail');
    expect(s5b.staticStressStatus).toBe('yield-fail');
    expect(s5b.fatigueStatus).toBe('fatigue-fail');
    expect(s5b.passed).toBe(false);
    expect(s5b.warnings.some((w) => w.includes('Bistable inversion regime'))).toBe(true);
    expect(s5b.warnings.some((w) => w.includes('Static stress failure at OM'))).toBe(true);

    // Exact regime boundaries
    const zeroRate = evaluateBellevilleDiscSpring({
      outerDiameterMm: 50.0, innerDiameterMm: 25.4, thicknessMm: 2.0, freeConeHeightMm: 2.0 * Math.SQRT2,
      minDiscDeflectionMm: 0.2, maxDiscDeflectionMm: 1.0, materialId: '51CrV4-spring-steel',
    });
    expect(Math.abs(zeroRate.discMinTangentStiffnessNPerMm)).toBeLessThanOrEqual(1e-12);
    expect(zeroRate.regime).toBe('zero-stiffness-plateau');
    expect(zeroRate.snapThroughStatus).toBe('zero-rate-plateau-warn');
    expect(zeroRate.warnings.some((w) => w.includes('Zero-stiffness plateau regime'))).toBe(true);

    const plateauLow = evaluateBellevilleDiscSpring({ ...BASE_S3, thicknessMm: 1.0, freeConeHeightMm: Math.SQRT2 - 0.0199, minDiscDeflectionMm: 0.1, maxDiscDeflectionMm: 0.5 });
    expect(plateauLow.regime).toBe('zero-stiffness-plateau');
    const plateauHigh = evaluateBellevilleDiscSpring({ ...BASE_S3, thicknessMm: 1.0, freeConeHeightMm: Math.SQRT2 + 0.0199, minDiscDeflectionMm: 0.1, maxDiscDeflectionMm: 0.5 });
    expect(plateauHigh.regime).toBe('zero-stiffness-plateau');
    const exact2Sqrt2 = evaluateBellevilleDiscSpring({ ...BASE_S3, thicknessMm: 1.0, freeConeHeightMm: 2 * Math.SQRT2, minDiscDeflectionMm: 0.1, maxDiscDeflectionMm: 0.5 });
    expect(exact2Sqrt2.regime).toBe('snap-through-negative-rate');

    const nearLin = evaluateBellevilleDiscSpring({
      ...BASE_S3, thicknessMm: 2.0, freeConeHeightMm: 0.8, minDiscDeflectionMm: 0.1, maxDiscDeflectionMm: 0.4,
    });
    expect(nearLin.regime).toBe('near-linear');
    expect(nearLin.snapThroughStatus).toBe('monotonic-ok');
    expect(nearLin.warnings).toEqual([]);
  });

  it('catches Trap S6 parallel-stack friction hysteresis, cyclic bottoming & radial guide seizure', () => {
    const s6 = evaluateBellevilleDiscSpring({
      outerDiameterMm: 50.0, innerDiameterMm: 25.4, thicknessMm: 2.0, freeConeHeightMm: 1.4,
      minDiscDeflectionMm: 0.15, maxDiscDeflectionMm: 1.25, materialId: '51CrV4-spring-steel',
      parallelCount: 5, seriesCount: 2, coneFrictionMuM: 0.10, edgeFrictionMuR: 0.05,
      guideRodDiameterMm: 25.2, housingBoreDiameterMm: 50.2,
    });
    expectNear(s6.frictionFactorTotal, 0.45);
    expectNear(s6.stackForceIdealN, 27301.7370670);
    expectNear(s6.stackForceLoadingN, 49639.5219400);
    expectNear(s6.stackForceUnloadingN, 18828.7841841);
    expectNear(s6.hysteresisBandwidthPct, 112.852664577);
    expectNear(s6.fatigueGoodmanPointIII, 0.732942482017);
    expectNear(s6.loadedOuterDiameterMm, 50.2908353284);
    expectNear(s6.housingBoreClearanceMm!, -0.090835328357);
    expectNear(s6.loadedInnerDiameterMm, 25.1268109381);
    expectNear(s6.guideRodClearanceMm!, -0.073189061887);
    expect(s6.frictionStatus).toBe('excessive-hysteresis-fail');
    expect(s6.deflectionStatus).toBe('bottoming-overload-fail');
    expect(s6.fatigueStatus).toBe('fatigue-fail');
    expect(s6.guideStatus).toBe('guide-bind-fail');
    expect(s6.passed).toBe(false);
    expect(s6.warnings.some((w) => w.includes('Excessive parallel-stack friction hysteresis'))).toBe(true);
    expect(s6.warnings.some((w) => w.includes('Cyclic deflection ratio 89.29%'))).toBe(true);
    expect(s6.warnings.some((w) => w.includes('Radial guide seizure at s_max'))).toBe(true);

    const mat = BELLEVILLE_MATERIAL_CATALOG['51CrV4-spring-steel'];
    expect(Math.abs(s6.stressesAtMax.sigmaIIIMpa - rigidSectionStressMpa(50, 25.4, 2.0, 1.4, 1.25, mat.elasticModulusMpa, mat.poissonRatio, 25.0, -1.0))).toBeLessThanOrEqual(1e-12);
  });

  it('enforces guideStatus precedence, inferred isGuided, exact boundaries, all 5 presets & customMaterial', () => {
    // Radial guide-bind-fail MUST take precedence over stack-buckling-fail (Rec. #1c)
    const bindOverBuckle = evaluateBellevilleDiscSpring({
      ...BASE_S3, seriesCount: 60, guideRodDiameterMm: 25.35, housingBoreDiameterMm: 50.05,
    });
    expect(bindOverBuckle.stackSlendernessRatio).toBeGreaterThan(3.0);
    expect(bindOverBuckle.guideStatus).toBe('guide-bind-fail');

    // Bore-only and rod-only exact zero-clearance bind
    const rodBindExact = evaluateBellevilleDiscSpring({
      ...BASE_S3, guideRodDiameterMm: 25.223715139141, housingBoreDiameterMm: null,
    });
    expect(rodBindExact.guideStatus).toBe('guide-bind-fail');
    const boreBindExact = evaluateBellevilleDiscSpring({
      ...BASE_S3, guideRodDiameterMm: null, housingBoreDiameterMm: 50.187942781417,
    });
    expect(boreBindExact.guideStatus).toBe('guide-bind-fail');

    // Inferred isGuided = false -> unguided limit 1.5; housing-only or rod-only -> guided limit 3.0
    const unguidedSlender = evaluateBellevilleDiscSpring({
      ...BASE_S3, seriesCount: 30, guideRodDiameterMm: null, housingBoreDiameterMm: null,
    });
    expect(unguidedSlender.guideStatus).toBe('stack-buckling-fail');
    expect(unguidedSlender.warnings.some((w) => w.includes('1.5 (unguided)'))).toBe(true);
    expect(unguidedSlender.passed).toBe(false);

    const guidedRodOk = evaluateBellevilleDiscSpring({
      ...BASE_S3, seriesCount: 30, guideRodDiameterMm: 24.5, housingBoreDiameterMm: null,
    });
    expect(guidedRodOk.guideStatus).toBe('ok');
    const guidedBoreOk = evaluateBellevilleDiscSpring({
      ...BASE_S3, seriesCount: 30, guideRodDiameterMm: null, housingBoreDiameterMm: 51.0,
    });
    expect(guidedBoreOk.guideStatus).toBe('ok');

    const guidedTooTall = evaluateBellevilleDiscSpring({
      ...BASE_S3, seriesCount: 60, guideRodDiameterMm: 24.5, housingBoreDiameterMm: null,
    });
    expect(guidedTooTall.guideStatus).toBe('stack-buckling-fail');
    expect(guidedTooTall.warnings.some((w) => w.includes('3.0 (guided)'))).toBe(true);

    // Deflection boundaries: sMax === 0.75 * h0 (exact binary64: 0.75 * 1.0 = 0.75) -> ok, sMax > h0 -> flattened-bottomed-fail
    const defl75 = evaluateBellevilleDiscSpring({ ...BASE_S3, freeConeHeightMm: 1.0, maxDiscDeflectionMm: 0.75 });
    expect(defl75.deflectionStatus).toBe('ok');

    const flattened = evaluateBellevilleDiscSpring({ ...BASE_S3, maxDiscDeflectionMm: 1.5, curveSampleCount: 5 });
    expect(flattened.deflectionStatus).toBe('flattened-bottomed-fail');
    expect(flattened.warnings.some((w) => w.includes('Disc flattened/bottomed'))).toBe(true);
    expect(flattened.passed).toBe(false);
    expectNear(flattened.curveSamples[4]!.deflectionMm, 4 * 1.5);

    // Static high-deflection-warn & friction boundaries (0.20 warn, 0.35 fail, parallelCount 3 ok / 4 warn / 5 fail)
    const staticHighDefl = evaluateBellevilleDiscSpring({
      ...BASE_S3, minDiscDeflectionMm: 1.0, maxDiscDeflectionMm: 1.0,
      parallelCount: 4, coneFrictionMuM: 0.05, edgeFrictionMuR: 0.03,
    });
    expect(staticHighDefl.deflectionStatus).toBe('high-deflection-warn');
    expect(staticHighDefl.warnings.some((w) => w.includes('High static deflection ratio 83.33%'))).toBe(true);
    expect(staticHighDefl.frictionStatus).toBe('high-friction-warn');
    expect(staticHighDefl.warnings.some((w) => w.includes('Elevated stack friction hysteresis'))).toBe(true);
    expect(Number.isFinite(staticHighDefl.governingFatigueFactor)).toBe(true);

    const fricExact20 = evaluateBellevilleDiscSpring({ ...BASE_S3, parallelCount: 3, coneFrictionMuM: 0.05, edgeFrictionMuR: 0.10 });
    expect(fricExact20.frictionStatus).toBe('high-friction-warn');
    const fricExact35 = evaluateBellevilleDiscSpring({
      ...BASE_S3, parallelCount: 2, coneFrictionMuM: 0.25, edgeFrictionMuR: 0.10,
      customMaterial: { enduranceLimitMpa: 2000 },
    });
    expect(fricExact35.frictionStatus).toBe('excessive-hysteresis-fail');
    expect(fricExact35.passed).toBe(false);
    const fricP5ZeroMu = evaluateBellevilleDiscSpring({
      ...BASE_S3, parallelCount: 5, coneFrictionMuM: 0, edgeFrictionMuR: 0, customMaterial: { enduranceLimitMpa: 2000 },
    });
    expect(fricP5ZeroMu.frictionStatus).toBe('excessive-hysteresis-fail');
    expect(fricP5ZeroMu.passed).toBe(false);

    // Zero deflection & compressive Point II stress clamp
    const zeroDefl = evaluateBellevilleDiscSpring({ ...BASE_S3, minDiscDeflectionMm: 0, maxDiscDeflectionMm: 0 });
    expect(zeroDefl.staticOmSafetyFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroDefl.governingFatigueFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroDefl.fatigueStatus).toBe('ok');

    // Negative/compressive sigma_II at small deflection on steep cone exercises meanPos <= 0 branch in goodmanTensileFactor
    const steepNegPt2 = evaluateBellevilleDiscSpring({
      outerDiameterMm: 50, innerDiameterMm: 25.4, thicknessMm: 1.0, freeConeHeightMm: 2.2,
      minDiscDeflectionMm: 0.05, maxDiscDeflectionMm: 0.2, materialId: '51CrV4-spring-steel',
    });
    expect(steepNegPt2.stressesAtMax.sigmaIIMpa).toBeLessThan(0);
    expect(steepNegPt2.fatigueGoodmanPointII).toBeGreaterThan(0);

    // Point II governing at higher delta & low cone ratio
    const pt2Gov = evaluateBellevilleDiscSpring({
      ...BASE_S3, outerDiameterMm: 56.0, innerDiameterMm: 20.0, thicknessMm: 2.0, freeConeHeightMm: 0.5,
      minDiscDeflectionMm: 0.05, maxDiscDeflectionMm: 0.35, guideRodDiameterMm: null, housingBoreDiameterMm: null,
    });
    expect(pt2Gov.governingFatiguePoint).toBe('II');

    // Low static OM margin warn & exact 1.0 / 1.25 static boundaries
    const refOm = Math.abs(evaluateBellevilleDiscSpring(BASE_S3).stressesAtMax.sigmaOmMpa);
    const lowOm = evaluateBellevilleDiscSpring({ ...BASE_S3, customMaterial: { yieldStrengthMpa: refOm } });
    expect(lowOm.staticStressStatus).toBe('low-margin-warn');
    expect(lowOm.warnings.some((w) => w.includes('Low static stress margin at OM'))).toBe(true);
    expect(lowOm.sourceTag).toBe('owner-calibrated');
    const okOm = evaluateBellevilleDiscSpring({ ...BASE_S3, customMaterial: { yieldStrengthMpa: refOm * 1.25 } });
    expect(okOm.staticStressStatus).toBe('ok');

    // All 5 presets & labels
    const labelMap: Record<BellevilleMaterialId, RegExp> = {
      '51CrV4-spring-steel': /51CrV4/,
      '1075-carbon-spring-steel': /1075/,
      '17-7ph-stainless': /17-7 PH/,
      'inconel-718': /Inconel 718/,
      'phosphor-bronze-c510': /Phosphor Bronze/,
    };
    for (const [id, re] of Object.entries(labelMap) as [BellevilleMaterialId, RegExp][]) {
      expect(BELLEVILLE_MATERIAL_CATALOG[id].sourceTag).toBe('reference-default');
      expect(BELLEVILLE_MATERIAL_CATALOG[id].label).toMatch(re);
      const res = evaluateBellevilleDiscSpring({ ...BASE_S3, materialId: id, customMaterial: {} });
      expect(res.sourceTag).toBe('reference-default');
      expect(res.discForceAtMaxN).toBeGreaterThan(0);
    }

    const customFull = evaluateBellevilleDiscSpring({
      ...BASE_S3,
      customMaterial: {
        elasticModulusMpa: 210000, poissonRatio: 0.28, yieldStrengthMpa: 1500, ultimateStrengthMpa: 1750, enduranceLimitMpa: 700,
      },
    });
    expect(customFull.sourceTag).toBe('owner-calibrated');
    expect(customFull.fatigueStatus).toBe('ok');
    expect(customFull.warnings).toEqual([]);
  });

  it('verifies SPRING_BENCH_PRESETS, mill-cert disclaimer, Markdown/JSON fields, 0 DRO sheets & K-08 3x determinism', () => {
    expect(SPRING_BENCH_PRESETS.compressionBaseline.isGuided).toBe(false);
    const comp = evaluateHelicalCompressionSpring(SPRING_BENCH_PRESETS.compressionBaseline);
    const tors = evaluateHelicalTorsionSpring(SPRING_BENCH_PRESETS.torsionBaseline);
    const bell = evaluateBellevilleDiscSpring(SPRING_BENCH_PRESETS.bellevilleBaseline);
    expect(comp.passed).toBe(true);
    expect(tors.passed).toBe(true);
    expect(bell.passed).toBe(true);

    const modes: readonly SpringsBenchReportInput[] = [
      { title: 'Wave 31 Compression Sheet', mode: 'helical-compression', compression: comp },
      { title: 'Wave 31 Torsion Sheet', mode: 'helical-torsion', torsion: tors },
      { title: 'Wave 31 Belleville Sheet', mode: 'belleville-disc-stack', belleville: bell },
    ];

    const forbiddenDro = /\b(G0[0123]|G9[01]|M0[356]|BRIDGEPORT|DRO\s+SHEET)\b/i;
    for (const req of modes) {
      const r1 = buildSpringsBenchReport(req);
      const r2 = buildSpringsBenchReport(req);
      const r3 = buildSpringsBenchReport(req);
      expect(r1.schemaVersion).toBe('1.0.0');
      expect(r1.title).toBe(req.title);
      expect(r1.mode).toBe(req.mode);
      expect(r1.passed).toBe(true);
      expect(r1.calculationSheetMarkdown).toBe(renderSpringsBenchMarkdown(req));
      expect(r1.reportJson).toBe(serializeSpringsBenchJson(req));
      expect(sha256(r1.calculationSheetMarkdown)).toBe(sha256(r2.calculationSheetMarkdown));
      expect(sha256(r2.calculationSheetMarkdown)).toBe(sha256(r3.calculationSheetMarkdown));
      expect(sha256(r1.reportJson)).toBe(sha256(r2.reportJson));
      expect(sha256(r2.reportJson)).toBe(sha256(r3.reportJson));
      expect(r1.calculationSheetMarkdown).not.toContain('\r');
      expect(r1.reportJson).not.toContain('\r');
      expect(r1.calculationSheetMarkdown.endsWith('\n')).toBe(true);
      expect(r1.calculationSheetMarkdown.split('\n').length).toBeGreaterThan(10);
      expect(r1.calculationSheetMarkdown).toContain(`# ${req.title}`);
      expect(r1.calculationSheetMarkdown).toContain('- Schema Version: `1.0.0`');
      expect(r1.calculationSheetMarkdown).toContain(`- Mode: \`${req.mode}\``);
      expect(r1.calculationSheetMarkdown).toContain('- Overall Status: `PASS`');
      expect(r1.calculationSheetMarkdown).toContain('reference-default');
      expect(r1.calculationSheetMarkdown).toContain('mill-lot tensile and heat-treat certificates');
      expect(forbiddenDro.test(r1.calculationSheetMarkdown)).toBe(false);
      expect(forbiddenDro.test(r1.reportJson)).toBe(false);
      expect(r1.calculationSheetMarkdown).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);

      const parsed = JSON.parse(r1.reportJson) as {
        schemaVersion: string;
        title: string;
        mode: string;
        passed: boolean;
        sourceTag: string;
        compression: { springIndexC: number } | null;
        torsion: { springIndexC: number } | null;
        belleville: { almenM: number } | null;
      };
      expect(parsed.schemaVersion).toBe('1.0.0');
      expect(parsed.title).toBe(req.title);
      expect(parsed.mode).toBe(req.mode);
      expect(parsed.passed).toBe(true);
      expect(parsed.sourceTag).toBe('reference-default');
      if (req.compression) {
        expect(parsed.compression?.springIndexC).toBe(8);
        expect(parsed.torsion).toBeNull();
        expect(parsed.belleville).toBeNull();
      } else if (req.torsion) {
        expect(parsed.torsion?.springIndexC).toBe(6);
        expect(parsed.compression).toBeNull();
        expect(parsed.belleville).toBeNull();
      } else if (req.belleville) {
        expect(typeof parsed.belleville?.almenM).toBe('number');
        expect(parsed.compression).toBeNull();
        expect(parsed.torsion).toBeNull();
      }
    }

    // Specific Markdown section/field assertions across all 3 modes
    const mdComp = renderSpringsBenchMarkdown(modes[0]!);
    expect(mdComp).toContain('## Helical Compression Spring Engineering (EQ-ASSY-008)');
    expect(mdComp).toContain('- Index C / Rate k / Solid Height L_s: 8.0000 / 6.1798 N/mm / 25.0000 mm');
    expect(mdComp).toContain('- Curvature Factors K_s / K_B / K_W: 1.0625 / 1.1724 / 1.1840');
    expect(mdComp).toContain('- Wahl Shear Stress Max / Solid: 381.596 /');
    expect(mdComp).toContain('- Fatigue Soderberg / Goodman / Gerber: 1.4408 / 1.6552 / 2.0435 (N_est = n/a, ok)');
    expect(mdComp).toContain('- Euler-Haringx L_0,abs / y_cr / n_buck: 103.8477 mm / n/a mm / n/a (unconditionally-stable)');
    expect(mdComp).toContain('- Longitudinal Surge f_n / Ratio: 282.425 Hz / 28.2425 (ok)');
    expect(mdComp).not.toContain('## Warnings');

    const mdTors = renderSpringsBenchMarkdown(modes[1]!);
    expect(mdTors).toContain('## Helical Torsion Spring Engineering (EQ-ASSY-008)');
    expect(mdTors).toContain('- Index C / Equivalent Turns N_e / Rate: 6.0000 / 8.3537 / 516.240 N*mm/rad');
    expect(mdTors).toContain('- Curvature Factors K_i / K_o: 1.1417 / 0.8869');
    expect(mdTors).toContain('- Deflection Max: 77.691 deg (0.2158 rev)');
    expect(mdTors).toContain('- Inner Bending Stress / S_y,eff / n_y: 1017.531 / 1559.675 MPa / 1.5328');
    expect(mdTors).toContain('- Fatigue Soderberg / Goodman / Gerber: 1.0041 / 1.0942 / 1.3555 (fatigue-margin-warn)');
    expect(mdTors).toContain('- Deflected ID / Arbor Clearance: 9.6848 mm / 1.1848 mm (ok)');
    expect(mdTors).toContain('## Warnings');

    const mdBell = renderSpringsBenchMarkdown(modes[2]!);
    expect(mdBell).toContain('## Almen-Laszlo Belleville Conical Disc Spring Engineering (EQ-ASSY-009)');
    expect(mdBell).toContain('- Geometry delta / h0/t / s_max/h0: 1.9685 / 0.6000 / 0.6667');
    expect(mdBell).toContain('- Almen-Laszlo Constants M_AL / C1 / C2: 0.682602 / 1.212576 / 1.365553');
    expect(mdBell).toContain('- Single Disc Force / Flat Force / Tangent Rate: 3667.602 / 5093.892 N / 3735.521 N/mm');
    expect(mdBell).toContain('- Rim Stresses (OM / I / II / III): -810.718 / -1571.112 / 747.548 / 850.906 MPa');
    expect(mdBell).toContain('- Static n_s,OM / Governing Fatigue (III): 1.7269 (ok) / 1.2127 (fatigue-margin-warn)');
    expect(mdBell).toContain('- Stack (1P x 4S) Ideal / Loading / Unloading: 3667.602 / 3781.033 / 3560.779 N');
    expect(mdBell).toContain('- Loaded OD / ID / Bore Clr / Rod Clr: 50.1879 / 25.2237 / 0.4121 / 0.4237 mm (ok)');

    // Owner-calibrated provenance, Infinity & -Infinity JSON sanitization, empty & FAIL reports
    const customZero = evaluateBellevilleDiscSpring({
      ...BASE_S3, minDiscDeflectionMm: 0, maxDiscDeflectionMm: 0, customMaterial: { yieldStrengthMpa: 1450 },
    });
    const calReport = buildSpringsBenchReport({
      title: 'Calibrated Zero', mode: 'belleville-disc-stack', belleville: customZero,
    });
    expect(calReport.calculationSheetMarkdown).toContain('owner-calibrated custom material parameters supplied');
    expect(calReport.calculationSheetMarkdown).toContain('Infinity');
    const calParsed = JSON.parse(calReport.reportJson) as { belleville: { staticOmSafetyFactor: string; almenM: number }; sourceTag: string };
    expect(calParsed.sourceTag).toBe('owner-calibrated');
    expect(calParsed.belleville.staticOmSafetyFactor).toBe('Infinity');
    expect(typeof calParsed.belleville.almenM).toBe('number');

    const negInfReport = serializeSpringsBenchJson({
      title: 'NegInf', mode: 'belleville-disc-stack',
      belleville: { ...bell, staticOmSafetyFactor: Number.NEGATIVE_INFINITY },
    });
    expect(JSON.parse(negInfReport).belleville.staticOmSafetyFactor).toBe('-Infinity');

    const emptyRep = buildSpringsBenchReport({ title: 'Empty', mode: 'helical-compression' });
    expect(emptyRep.passed).toBe(true);
    expect(emptyRep.warnings).toEqual([]);
    expect(emptyRep.calculationSheetMarkdown).toContain('reference-default');

    const failComp = evaluateHelicalCompressionSpring({ ...SPRING_BENCH_PRESETS.compressionBaseline, maxDeflectionMm: 35.0 });
    expect(buildSpringsBenchReport({ title: 'FailComp', mode: 'helical-compression', compression: failComp }).passed).toBe(false);
    const failTors = evaluateHelicalTorsionSpring({ ...SPRING_BENCH_PRESETS.torsionBaseline, loadingDirection: 'unwind' });
    expect(buildSpringsBenchReport({ title: 'FailTors', mode: 'helical-torsion', torsion: failTors }).passed).toBe(false);
    const failBell = evaluateBellevilleDiscSpring({ ...BASE_S3, maxDiscDeflectionMm: 1.2 });
    const failReport = buildSpringsBenchReport({ title: 'Fail Check', mode: 'belleville-disc-stack', belleville: failBell });
    expect(failReport.passed).toBe(false);
    expect(failReport.warnings.length).toBeGreaterThan(0);
    expect(failReport.calculationSheetMarkdown).toContain('`FAIL`');
    expect(failReport.calculationSheetMarkdown).toContain('## Warnings\n\n- ');
  });

  it('throws SpringBenchError with exact messages on invalid Belleville geometry, stack, and material parameters', () => {
    expect(() => computeAlmenLaszloConstants(50, 50 / 1.1)).toThrow(/Diameter ratio delta/);
    expect(() => computeAlmenLaszloConstants(60, 10)).toThrow(/Diameter ratio delta/);
    expect(computeAlmenLaszloConstants(50, 10).delta).toBe(5.0);
    expect(() => computeAlmenLaszloConstants(0, 10)).toThrow(/outerDiameterMm must be finite and > 0/);
    expect(() => computeAlmenLaszloConstants(50, 0)).toThrow(/innerDiameterMm must be finite and > 0/);
    expect(() => evaluateBellevilleDiscPoint(50, 25, 0, 1.2, 0.5, 206000, 0.3)).toThrow(/thicknessMm/);
    expect(() => evaluateBellevilleDiscPoint(50, 25, 2, 0, 0.5, 206000, 0.3)).toThrow(/freeConeHeightMm/);
    expect(() => evaluateBellevilleDiscPoint(50, 25, 2, 1.2, -0.1, 206000, 0.3)).toThrow(/deflectionMm must be finite and >= 0/);
    expect(() => evaluateBellevilleDiscPoint(50, 25, 2, 1.2, 0.5, 0, 0.3)).toThrow(/elasticModulusMpa/);
    expect(() => evaluateBellevilleDiscPoint(50, 25, 2, 1.2, 0.5, 206000, 0.5)).toThrow(/poissonRatio/);
    expect(() => evaluateBellevilleDiscPoint(50, 25, 2, 1.2, 0.5, 206000, 0)).toThrow(/poissonRatio/);

    try {
      evaluateBellevilleDiscSpring({ ...BASE_S3, parallelCount: 0 });
    } catch (e) {
      expect(e).toBeInstanceOf(SpringBenchError);
      expect((e as SpringBenchError).code).toBe('INVALID_BELLEVILLE_STACK');
    }

    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, materialId: 'bad' as BellevilleMaterialId })).toThrow(/Unknown Belleville materialId/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, customMaterial: { elasticModulusMpa: 0 } })).toThrow(/elasticModulusMpa/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, customMaterial: { poissonRatio: 0.5 } })).toThrow(/poissonRatio/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, customMaterial: { poissonRatio: 0 } })).toThrow(/poissonRatio/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, customMaterial: { yieldStrengthMpa: 0 } })).toThrow(/yieldStrengthMpa/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, customMaterial: { ultimateStrengthMpa: 0 } })).toThrow(/ultimateStrengthMpa/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, customMaterial: { enduranceLimitMpa: 0 } })).toThrow(/enduranceLimitMpa/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, thicknessMm: 0 })).toThrow(/thicknessMm/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, freeConeHeightMm: 0 })).toThrow(/freeConeHeightMm/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, minDiscDeflectionMm: -0.1 })).toThrow(/minDiscDeflectionMm/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, maxDiscDeflectionMm: -0.1 })).toThrow(/maxDiscDeflectionMm/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, minDiscDeflectionMm: 0.9, maxDiscDeflectionMm: 0.5 })).toThrow(/minDiscDeflectionMm must be <= maxDiscDeflectionMm/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, parallelCount: 0 })).toThrow(/parallelCount must be a positive integer/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, seriesCount: 1.5 })).toThrow(/seriesCount must be a positive integer/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, coneFrictionMuM: -0.01 })).toThrow(/coneFrictionMuM/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, edgeFrictionMuR: -0.01 })).toThrow(/edgeFrictionMuR/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, parallelCount: 10, coneFrictionMuM: 0.1, edgeFrictionMuR: 0.05 })).toThrow(/Total stack friction factor/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, curveSampleCount: 1 })).toThrow(/curveSampleCount must be an integer in \[2, 201\]/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, curveSampleCount: 202 })).toThrow(/curveSampleCount must be an integer in \[2, 201\]/);
    expect(evaluateBellevilleDiscSpring({ ...BASE_S3, curveSampleCount: 2 }).curveSamples).toHaveLength(2);
    expect(evaluateBellevilleDiscSpring({ ...BASE_S3, curveSampleCount: 201 }).curveSamples).toHaveLength(201);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, guideRodDiameterMm: 0 })).toThrow(/guideRodDiameterMm/);
    expect(() => evaluateBellevilleDiscSpring({ ...BASE_S3, housingBoreDiameterMm: -5 })).toThrow(/housingBoreDiameterMm/);
  });
});
