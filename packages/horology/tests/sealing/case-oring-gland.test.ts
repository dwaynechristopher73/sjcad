import { describe, expect, it } from 'vitest';
import {
  analyzeWatchCaseORingGland,
  CASE_SEALING_NON_CERTIFICATION_DISCLAIMER,
  classifyWaterResistanceScreeningTier,
  computeGentYoungsModulusMpa,
  computeHydrostaticPressureMpa,
  DEFAULT_EXTRUSION_LIP_INDEX_LIMIT,
  ELASTOMER_COMPOUND_CATALOG,
  evaluateWatchCaseORingDepthSweep,
  FRESHWATER_DENSITY_KG_PER_M3,
  HorologySealingError,
  REFERENCE_AMBIENT_TEMP_C,
  renderCaseORingGlandMarkdown,
  SEAWATER_DENSITY_KG_PER_M3,
  serializeCaseORingGlandJson,
  WATCH_CASE_ALLOY_CATALOG,
  type ElastomerCompoundId,
  type WatchCaseAlloyId,
  type WatchCaseORingGlandInput,
} from '../../src/sealing/index.js';

function makeRef1AxialInput(
  overrides: Partial<WatchCaseORingGlandInput> = {},
): WatchCaseORingGlandInput {
  return {
    orientation: 'axial-caseback',
    cordDiameterMm: 0.8,
    ringInnerDiameterMm: 31.0,
    installedInnerDiameterMm: 31.93,
    glandDepthMm: 0.62,
    glandWidthMm: 1.05,
    cornerFilletRadiusMm: 0.08,
    elastomerId: 'fkm-70a',
    caseAlloyId: 'steel-316l',
    hotServiceTempC: 60,
    coldServiceTempC: -10,
    targetDepthM: 200,
    extrusionGapMm: 0.05,
    ...overrides,
  };
}

function makeRef2CrownStemInput(
  overrides: Partial<WatchCaseORingGlandInput> = {},
): WatchCaseORingGlandInput {
  return {
    orientation: 'radial-crown-stem',
    cordDiameterMm: 0.5,
    ringInnerDiameterMm: 1.95,
    installedInnerDiameterMm: 2.0,
    glandDepthMm: 0.42,
    glandWidthMm: 0.68,
    cornerFilletRadiusMm: 0.05,
    elastomerId: 'fkm-70a',
    caseAlloyId: 'steel-316l',
    hotServiceTempC: 60,
    coldServiceTempC: -10,
    targetDepthM: 200,
    extrusionGapMm: 0.04,
    dynamicFrictionCoeff: 0.18,
    ...overrides,
  };
}

describe('EQ-HORO-012: Watch-Case O-Ring Gland Squeeze & Extrusion Sealing Engine (Trap H7–Trap H9)', () => {
  it('verifies reference-default catalogs, constants, and verbatim non-certification disclaimer', () => {
    expect(REFERENCE_AMBIENT_TEMP_C).toBe(23.0);
    expect(SEAWATER_DENSITY_KG_PER_M3).toBe(1025.0);
    expect(FRESHWATER_DENSITY_KG_PER_M3).toBe(1000.0);
    expect(DEFAULT_EXTRUSION_LIP_INDEX_LIMIT).toBe(0.12);
    expect(CASE_SEALING_NON_CERTIFICATION_DISCLAIMER).toBe(
      'Analytical engineering pre-screening only (classical continuum elasticity & reference-default elastomer properties) — NOT an ISO 22810, ISO 6425, or DIN 8310 accredited water-resistance certification. Verify physical watch cases via calibrated dry-vacuum and wet-pressure proof testing.',
    );

    const elastomerIds: readonly ElastomerCompoundId[] = [
      'fkm-70a',
      'nbr-70a',
      'nbr-60a',
      'epdm-70a',
      'silicone-70a',
    ];
    for (const id of elastomerIds) {
      const spec = ELASTOMER_COMPOUND_CATALOG[id];
      expect(spec.id).toBe(id);
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.citationNote).toContain('TODO-OWNER');
      expect(spec.poissonRatio).toBe(0.495);
      expect(spec.linearCtePerK).toBeGreaterThan(1e-4);
      expect(spec.minServiceTempC).toBeLessThan(0);
      expect(spec.maxServiceTempC).toBeGreaterThanOrEqual(100);
      expect(spec.defaultFluidSwellFraction).toBeGreaterThan(0);
    }
    expect(ELASTOMER_COMPOUND_CATALOG['fkm-70a'].label).toBe('FKM Fluoroelastomer 70 Shore A');
    expect(ELASTOMER_COMPOUND_CATALOG['nbr-70a'].label).toBe('NBR Nitrile 70 Shore A');
    expect(ELASTOMER_COMPOUND_CATALOG['nbr-60a'].label).toBe('NBR Nitrile 60 Shore A');
    expect(ELASTOMER_COMPOUND_CATALOG['epdm-70a'].label).toBe('EPDM Peroxide-Cured 70 Shore A');
    expect(ELASTOMER_COMPOUND_CATALOG['silicone-70a'].label).toBe('VMQ Silicone 70 Shore A');
    expect(ELASTOMER_COMPOUND_CATALOG['fkm-70a'].linearCtePerK).toBe(1.6e-4);
    expect(ELASTOMER_COMPOUND_CATALOG['fkm-70a'].minServiceTempC).toBe(-20);
    expect(ELASTOMER_COMPOUND_CATALOG['fkm-70a'].defaultFluidSwellFraction).toBe(0.04);
    expect(ELASTOMER_COMPOUND_CATALOG['nbr-70a'].linearCtePerK).toBe(1.8e-4);
    expect(ELASTOMER_COMPOUND_CATALOG['nbr-60a'].nominalShoreA).toBe(60);

    const alloyIds: readonly WatchCaseAlloyId[] = [
      'steel-316l',
      'titanium-gr5',
      'brass-c360',
      'bronze-cusn8',
      'gold-18k',
    ];
    for (const id of alloyIds) {
      const spec = WATCH_CASE_ALLOY_CATALOG[id];
      expect(spec.id).toBe(id);
      expect(spec.sourceTag).toBe('reference-default');
      expect(spec.linearCtePerK).toBeGreaterThan(5e-6);
      expect(spec.elasticModulusMpa).toBeGreaterThan(80_000);
    }
    expect(WATCH_CASE_ALLOY_CATALOG['steel-316l'].label).toBe('316L Austenitic Stainless Steel');
    expect(WATCH_CASE_ALLOY_CATALOG['titanium-gr5'].label).toBe('Grade 5 Titanium (Ti-6Al-4V)');
    expect(WATCH_CASE_ALLOY_CATALOG['brass-c360'].label).toBe('Free-Machining Brass (C360)');
    expect(WATCH_CASE_ALLOY_CATALOG['bronze-cusn8'].label).toBe('Marine Phosphor Bronze (CuSn8)');
    expect(WATCH_CASE_ALLOY_CATALOG['gold-18k'].label).toBe('18k Case Gold (Au 750)');
    expect(WATCH_CASE_ALLOY_CATALOG['steel-316l'].linearCtePerK).toBe(1.6e-5);
    expect(WATCH_CASE_ALLOY_CATALOG['titanium-gr5'].linearCtePerK).toBe(8.6e-6);
  });

  it('computes exact Gent modulus, hydrostatic pressure, and tier classification boundaries', () => {
    expect(computeGentYoungsModulusMpa(70)).toBeCloseTo(5.520507, 6);
    expect(computeGentYoungsModulusMpa(60)).toBeCloseTo(3.605073, 6);
    expect(computeGentYoungsModulusMpa(20)).toBeGreaterThan(0.6);
    expect(computeGentYoungsModulusMpa(95)).toBeGreaterThan(30);
    expect(() => computeGentYoungsModulusMpa(19.9)).toThrowError(HorologySealingError);
    expect(() => computeGentYoungsModulusMpa(95.1)).toThrowError(HorologySealingError);
    expect(() => computeGentYoungsModulusMpa(Number.NaN)).toThrowError(HorologySealingError);

    expect(computeHydrostaticPressureMpa(0)).toBe(0);
    expect(computeHydrostaticPressureMpa(200)).toBeCloseTo(2.01036325, 6);
    expect(computeHydrostaticPressureMpa(200, 'freshwater')).toBeCloseTo(1.96133, 6);
    expect(computeHydrostaticPressureMpa(100, 'seawater', 1.25)).toBeCloseTo(1.256477, 6);
    expect(() => computeHydrostaticPressureMpa(-1)).toThrowError(HorologySealingError);
    expect(() => computeHydrostaticPressureMpa(100, 'mercury' as 'seawater')).toThrowError(
      HorologySealingError,
    );
    expect(() => computeHydrostaticPressureMpa(100, 'seawater', 0.99)).toThrowError(
      HorologySealingError,
    );

    expect(classifyWaterResistanceScreeningTier(50, false)).toBe('unrated');
    expect(classifyWaterResistanceScreeningTier(Number.NaN, true)).toBe('unrated');
    expect(classifyWaterResistanceScreeningTier(Number.POSITIVE_INFINITY, true)).toBe('unrated');
    expect(classifyWaterResistanceScreeningTier(2.999, true)).toBe('unrated');
    expect(classifyWaterResistanceScreeningTier(3.0, true)).toBe('3-atm-30m');
    expect(classifyWaterResistanceScreeningTier(4.999, true)).toBe('3-atm-30m');
    expect(classifyWaterResistanceScreeningTier(5.0, true)).toBe('5-atm-50m');
    expect(classifyWaterResistanceScreeningTier(9.999, true)).toBe('5-atm-50m');
    expect(classifyWaterResistanceScreeningTier(10.0, true)).toBe('10-atm-100m');
    expect(classifyWaterResistanceScreeningTier(19.999, true)).toBe('10-atm-100m');
    expect(classifyWaterResistanceScreeningTier(20.0, true)).toBe('20-atm-200m');
    expect(classifyWaterResistanceScreeningTier(29.999, true)).toBe('20-atm-200m');
    expect(classifyWaterResistanceScreeningTier(30.0, true)).toBe('30-atm-300m-plus');
  });

  it('matches Ref 1 (200 m axial dive caseback) to <= 1e-6 including Reconciliation #2a full contact width', () => {
    const res = analyzeWatchCaseORingGland(makeRef1AxialInput());

    expect(res.orientation).toBe('axial-caseback');
    expect(res.elastomerId).toBe('fkm-70a');
    expect(res.caseAlloyId).toBe('steel-316l');
    expect(res.sourceTag).toBe('reference-default');
    expect(res.disclaimer).toBe(CASE_SEALING_NON_CERTIFICATION_DISCLAIMER);
    expect(res.circumferentialStretchFraction).toBeCloseTo(0.03, 12);
    expect(res.effectiveCordDiameterMm).toBeCloseTo(0.78838, 6);
    expect(res.incompressibleCordDiameterMm).toBeCloseTo(0.788263, 6);
    expect(res.naiveSqueezeFraction).toBeCloseTo(0.225, 6);
    expect(res.effectiveSqueezeFraction).toBeCloseTo(0.21357714, 6);
    expect(res.coldEffectiveSqueezeFraction).toBeCloseTo(0.20982022, 6);
    expect(res.dryGlandFillFraction).toBeCloseTo(0.74787686, 6);
    expect(res.hotGlandFillFraction).toBeCloseTo(0.78967177, 6);
    expect(res.elasticModulusMpa).toBeCloseTo(5.520507, 6);
    expect(res.shearModulusMpa).toBeCloseTo(1.846323, 6);
    expect(res.compressionLineLoadNPerMm).toBeCloseTo(0.557633, 6);
    expect(res.contactBandWidthMm).toBeCloseTo(0.391281, 6);
    expect(res.dryContactStressMpa).toBeCloseTo(1.814553, 6);
    expect(res.hydrostaticPressureMpa).toBeCloseTo(2.010363, 6);
    expect(res.hydrostaticPressureBar).toBeCloseTo(20.103633, 5);
    expect(res.selfEnergizedContactStressMpa).toBeCloseTo(3.785107, 6);
    expect(res.contactSealingMarginMpa).toBeCloseTo(1.774743, 6);
    expect(res.criticalExtrusionPressureMpa).toBeCloseTo(10.445416, 6);
    expect(res.extrusionSafetyFactor).toBeCloseTo(5.195785, 6);
    expect(res.maxAnalyticalSafeBar).toBeCloseTo(69.636108, 5);
    expect(res.analyticalRatingTier).toBe('30-atm-300m-plus');
    expect(res.gasketSeatingForceN).toBeCloseTo(57.317846, 6);
    expect(res.internalSeparationForceN).toBeCloseTo(420.381377, 6);
    expect(res.totalCasebackClampForceN).toBeCloseTo(477.699222, 6);
    expect(res.perScrewPreloadN).toBeCloseTo(79.616537, 6);
    expect(res.perScrewTorqueNmm).toBeCloseTo(19.107969, 6);
    expect(res.squeezeStatus).toBe('ok');
    expect(res.fillStatus).toBe('ok');
    expect(res.coldStatus).toBe('ok');
    expect(res.extrusionStatus).toBe('ok');
    expect(res.stretchWarning).toBe(false);
    expect(res.stretchCritical).toBe(false);
    expect(res.passed).toBe(true);
    expect(res.warnings).toEqual([]);
  });

  it('matches Ref 2 (200 m radial crown-stem) to <= 1e-6 with Reconciliation #2b orientation-dependent D_g,mean', () => {
    const res = analyzeWatchCaseORingGland(makeRef2CrownStemInput());

    expect(res.effectiveCordDiameterMm).toBeCloseTo(0.493773, 6);
    expect(res.effectiveSqueezeFraction).toBeCloseTo(0.14940661, 6);
    expect(res.coldEffectiveSqueezeFraction).toBeCloseTo(0.14534314, 6);
    expect(res.dryGlandFillFraction).toBeCloseTo(0.69882284, 6);
    expect(res.hotGlandFillFraction).toBeCloseTo(0.73787638, 6);
    expect(res.dryContactStressMpa).toBeCloseTo(1.367262, 6);
    expect(res.extrusionSafetyFactor).toBeCloseTo(4.067738, 6);
    expect(res.crownStemDragTorqueNmm).toBeCloseTo(0.224262, 6);
    expect(res.squeezeStatus).toBe('ok');
    expect(res.passed).toBe(true);

    // radial-crystal uses static squeeze window [15%, 30%] and radial D_g,mean = D_inst + h_g
    const crystal = analyzeWatchCaseORingGland(
      makeRef1AxialInput({ orientation: 'radial-crystal', glandWidthMm: 1.15 }),
    );
    expect(crystal.passed).toBe(true);
    expect(crystal.glandVolumeAmbientMm3).toBeLessThan(
      Math.PI * (31.93 + 1.15) * (1.15 * 0.62 - (2 - Math.PI / 2) * 0.08 * 0.08),
    );
  });

  it('catches Trap H7(a) +12% stretch thinning and Trap H7(b) +25% negative-squeeze open-gap with 0 NaN at nu = 0.50', () => {
    const h7a = analyzeWatchCaseORingGland(
      makeRef1AxialInput({
        ringInnerDiameterMm: 28.0,
        installedInnerDiameterMm: 31.36,
        glandDepthMm: 0.68,
        targetDepthM: 100,
      }),
    );
    expect(h7a.naiveSqueezeFraction).toBeCloseTo(0.15, 6);
    expect(h7a.effectiveCordDiameterMm).toBeCloseTo(0.756357, 6);
    expect(h7a.incompressibleCordDiameterMm).toBeCloseTo(0.755929, 6);
    expect(h7a.effectiveSqueezeFraction).toBeCloseTo(0.10095414, 6);
    expect(h7a.dryContactStressMpa).toBeCloseTo(1.015751, 6);
    expect(h7a.gasketSeatingForceN).toBeCloseTo(16.914194, 6);
    expect(h7a.squeezeStatus).toBe('under-squeezed');
    expect(h7a.stretchWarning).toBe(true);
    expect(h7a.stretchCritical).toBe(true);
    expect(h7a.analyticalRatingTier).toBe('unrated');
    expect(h7a.passed).toBe(false);

    // Stretch in (5%, 8%] triggers stretchWarning without stretchCritical
    const warnStretch = analyzeWatchCaseORingGland(
      makeRef1AxialInput({ ringInnerDiameterMm: 30.0, installedInnerDiameterMm: 31.8 }),
    );
    expect(warnStretch.stretchWarning).toBe(true);
    expect(warnStretch.stretchCritical).toBe(false);
    expect(warnStretch.warnings.some((w) => w.includes('Elevated circumferential stretch'))).toBe(true);

    // Trap H7(b) negative squeeze (nu = 0.495 AND nu = 0.50 exact incompressible limit -> 0 NaN!)
    for (const measuredPoissonRatio of [undefined, 0.5] as const) {
      const h7b = analyzeWatchCaseORingGland(
        makeRef1AxialInput({
          ringInnerDiameterMm: 26.0,
          installedInnerDiameterMm: 32.5,
          glandDepthMm: 0.72,
          targetDepthM: 50,
          measuredPoissonRatio,
        }),
      );
      expect(h7b.naiveSqueezeFraction).toBeCloseTo(0.1, 6);
      if (measuredPoissonRatio === undefined) {
        expect(h7b.effectiveCordDiameterMm).toBeCloseTo(0.716341, 6);
        expect(h7b.effectiveSqueezeFraction).toBeCloseTo(-0.00510855, 6);
      } else {
        expect(h7b.sourceTag).toBe('owner-measured');
        expect(h7b.effectiveCordDiameterMm).toBeCloseTo(h7b.incompressibleCordDiameterMm, 12);
      }
      expect(h7b.compressionLineLoadNPerMm).toBe(0);
      expect(h7b.contactBandWidthMm).toBe(0);
      expect(h7b.dryContactStressMpa).toBe(0);
      expect(h7b.selfEnergizedContactStressMpa).toBe(0);
      expect(h7b.contactSealingMarginMpa).toBeLessThan(0);
      expect(h7b.maxAnalyticalSafeBar).toBe(0);
      expect(h7b.squeezeStatus).toBe('no-contact-leak');
      expect(h7b.analyticalRatingTier).toBe('unrated');
      expect(h7b.passed).toBe(false);
      expect(h7b.calculationSheetMarkdown).not.toContain('NaN');
      expect(h7b.reportJson).not.toContain('NaN');
    }

    // Over-squeezed static (> 30%) and dynamic (> 18%)
    const overStatic = analyzeWatchCaseORingGland(makeRef1AxialInput({ glandDepthMm: 0.52 }));
    expect(overStatic.squeezeStatus).toBe('over-squeezed');
    expect(overStatic.passed).toBe(false);
    const overDyn = analyzeWatchCaseORingGland(makeRef2CrownStemInput({ glandDepthMm: 0.39 }));
    expect(overDyn.squeezeStatus).toBe('over-squeezed');
    expect(overDyn.passed).toBe(false);
  });

  it('catches Trap H8(a) hot overfill (> 85%, > 90%, >= 100%) and Trap H8(b) cold contraction extremes', () => {
    const h8a = analyzeWatchCaseORingGland(
      makeRef1AxialInput({
        elastomerId: 'nbr-70a',
        installedInnerDiameterMm: 31.62,
        glandDepthMm: 0.64,
        glandWidthMm: 0.94,
        cornerFilletRadiusMm: 0.1,
        hotServiceTempC: 63,
        measuredFluidSwellFraction: 0.1,
      }),
    );
    expect(h8a.ringVolumeInstalledMm3).toBeCloseTo(50.226492, 6);
    expect(h8a.ringVolumeHotMm3).toBeCloseTo(56.334034, 6);
    expect(h8a.glandVolumeHotMm3).toBeCloseTo(61.216095, 6);
    expect(h8a.dryGlandFillFraction).toBeCloseTo(0.82205387, 6);
    expect(h8a.hotGlandFillFraction).toBeCloseTo(0.92024874, 6);
    expect(h8a.fillStatus).toBe('severe-overfill-above-90pct');
    expect(h8a.passed).toBe(false);

    const fill87 = analyzeWatchCaseORingGland(makeRef1AxialInput({ glandWidthMm: 0.94 }));
    expect(fill87.fillStatus).toBe('overfill-above-85pct');
    expect(fill87.passed).toBe(false);

    const lockFill = analyzeWatchCaseORingGland(makeRef1AxialInput({ glandWidthMm: 0.8 }));
    expect(lockFill.fillStatus).toBe('hydraulic-lock-collision');
    expect(lockFill.passed).toBe(false);

    const h8b = analyzeWatchCaseORingGland(
      makeRef1AxialInput({
        caseAlloyId: 'titanium-gr5',
        glandDepthMm: 0.665,
        coldServiceTempC: -30,
      }),
    );
    expect(h8b.effectiveSqueezeFraction).toBeCloseTo(0.15649806, 6);
    expect(h8b.coldEffectiveSqueezeFraction).toBeCloseTo(0.14967175, 6);
    expect(h8b.coldStatus).toBe('below-elastomer-tmin-and-low-squeeze');
    expect(h8b.passed).toBe(false);

    const coldTminOnly = analyzeWatchCaseORingGland(
      makeRef1AxialInput({ coldServiceTempC: -25 }),
    );
    expect(coldTminOnly.coldStatus).toBe('below-elastomer-tmin');
    expect(coldTminOnly.passed).toBe(false);

    const coldSqueezeOnly = analyzeWatchCaseORingGland(
      makeRef1AxialInput({ elastomerId: 'epdm-70a', glandDepthMm: 0.668, coldServiceTempC: -35 }),
    );
    expect(coldSqueezeOnly.coldStatus).toBe('low-cold-squeeze');
    expect(coldSqueezeOnly.passed).toBe(false);
  });

  it('catches Trap H9 extrusion blowout with Reconciliation #4 tier decoupling (passed=false, tier=5-atm-50m) & depth=0 guard', () => {
    const h9 = analyzeWatchCaseORingGland(
      makeRef1AxialInput({
        elastomerId: 'nbr-60a',
        installedInnerDiameterMm: 31.62,
        targetDepthM: 300,
        extrusionGapMm: 0.25,
      }),
    );
    expect(h9.elasticModulusMpa).toBeCloseTo(3.605073, 6);
    expect(h9.shearModulusMpa).toBeCloseTo(1.20571, 6);
    expect(h9.hydrostaticPressureMpa).toBeCloseTo(3.015545, 6);
    expect(h9.selfEnergizedContactStressMpa).toBeCloseTo(4.158354, 6);
    expect(h9.contactSealingMarginMpa).toBeCloseTo(1.142809, 6);
    expect(h9.extrusionLipIndex).toBeCloseTo(0.263973, 6);
    expect(h9.criticalExtrusionPressureMpa).toBeCloseTo(1.370844, 6);
    expect(h9.extrusionSafetyFactor).toBeCloseTo(0.454593, 6);
    expect(h9.maxAnalyticalSafeBar).toBeCloseTo(9.138963, 5);
    expect(h9.extrusionStatus).toBe('extrusion-blowout-fail');
    expect(h9.analyticalRatingTier).toBe('5-atm-50m');
    expect(h9.passed).toBe(false);

    // Warning low margin: 1.0 <= SF_ext < 1.5
    const warnMargin = analyzeWatchCaseORingGland(
      makeRef1AxialInput({ targetDepthM: 800, extrusionGapMm: 0.05 }),
    );
    expect(warnMargin.extrusionSafetyFactor).toBeGreaterThanOrEqual(1.0);
    expect(warnMargin.extrusionSafetyFactor).toBeLessThan(1.5);
    expect(warnMargin.extrusionStatus).toBe('warning-low-margin');
    expect(warnMargin.passed).toBe(false);

    // targetDepthM === 0 guard (Reconciliation #2c) and incompressible nu = 0.50 on healthy gland
    const zeroDepth = analyzeWatchCaseORingGland(
      makeRef1AxialInput({ targetDepthM: 0, measuredPoissonRatio: 0.5 }),
    );
    expect(zeroDepth.hydrostaticPressureMpa).toBe(0);
    expect(zeroDepth.extrusionSafetyFactor).toBe(Number.POSITIVE_INFINITY);
    expect(zeroDepth.extrusionStatus).toBe('ok');
    expect(zeroDepth.maxAnalyticalSafeBar).toBeCloseTo(
      (zeroDepth.criticalExtrusionPressureMpa / 1.5) * 10,
      6,
    );
    expect(zeroDepth.passed).toBe(true);
    expect(zeroDepth.calculationSheetMarkdown).toContain('Infinity');
    expect(zeroDepth.calculationSheetMarkdown).not.toContain('NaN');
    expect(zeroDepth.reportJson).not.toContain('NaN');
    expect(() => JSON.parse(zeroDepth.reportJson)).not.toThrow();

    // Owner-measured modulus / Shore A overrides flip sourceTag
    const measuredMod = analyzeWatchCaseORingGland(
      makeRef1AxialInput({ measuredElasticModulusMpa: 6.0 }),
    );
    expect(measuredMod.sourceTag).toBe('owner-measured');
    expect(measuredMod.elasticModulusMpa).toBe(6.0);
    const measuredShore = analyzeWatchCaseORingGland(makeRef1AxialInput({ measuredShoreA: 75 }));
    expect(measuredShore.sourceTag).toBe('owner-measured');
    expect(measuredShore.elasticModulusMpa).toBeCloseTo(computeGentYoungsModulusMpa(75), 12);
  });

  it('evaluates depth sweeps, K-08 3x LF-only determinism, and full error validation', () => {
    const sweep = evaluateWatchCaseORingDepthSweep(makeRef1AxialInput());
    expect(sweep.samples).toHaveLength(6);
    expect(sweep.maxPassingDepthM).toBe(300);

    const h9Sweep = evaluateWatchCaseORingDepthSweep(
      makeRef1AxialInput({
        elastomerId: 'nbr-60a',
        installedInnerDiameterMm: 31.62,
        targetDepthM: 300,
        extrusionGapMm: 0.25,
      }),
      [0, 50, 100, 300],
    );
    expect(h9Sweep.maxPassingDepthM).toBe(50);

    const failSweep = evaluateWatchCaseORingDepthSweep(
      makeRef1AxialInput({ glandDepthMm: 0.52 }),
      [0, 30],
    );
    expect(failSweep.maxPassingDepthM).toBe(0);

    // K-08 3x determinism & disclaimer verbatim check
    const runs = [0, 1, 2].map(() => analyzeWatchCaseORingGland(makeRef1AxialInput()));
    expect(runs[0]!.calculationSheetMarkdown).toBe(runs[1]!.calculationSheetMarkdown);
    expect(runs[1]!.calculationSheetMarkdown).toBe(runs[2]!.calculationSheetMarkdown);
    expect(runs[0]!.reportJson).toBe(runs[1]!.reportJson);
    expect(runs[1]!.reportJson).toBe(runs[2]!.reportJson);
    expect(runs[0]!.calculationSheetMarkdown).toBe(
      [
        '# SJ Cad Watch-Case O-Ring Gland Analysis (`EQ-HORO-012`)',
        '',
        `> ${CASE_SEALING_NON_CERTIFICATION_DISCLAIMER}`,
        '',
        '- **Orientation:** `axial-caseback` | **Elastomer:** `fkm-70a` | **Case Alloy:** `steel-316l` | **Provenance:** `reference-default`',
        '- **Overall Status:** PASS | **Analytical Screening Tier:** `30-atm-300m-plus` (max safe 69.64 bar)',
        '',
        '| Parameter | Value | Status / Notes |',
        '| :--- | ---: | :--- |',
        '| Circumferential Stretch | 3.000 % | warn=false, crit=false |',
        '| Effective Cord Diameter (d_eff / d_incomp) | 0.788380 mm | incomp 0.788263 mm |',
        '| Squeeze (Effective / Naive / Cold) | 21.358 % | naive 22.500 %, cold 20.982 % (`ok` / `ok`) |',
        '| Gland Fill (Dry / Hot) | 78.967 % | dry 74.788 % (`ok`) |',
        '| Gent Modulus (E / G) | 5.5205 MPa | G = 1.8463 MPa |',
        '| Hertzian Contact (p_c0 / width) | 1.8146 MPa | width 0.3913 mm, f_line 0.5576 N/mm |',
        '| Hydrostatic Head & Margin | 2.0104 MPa (20.10 bar) | margin 1.7747 MPa |',
        '| Extrusion (SF_ext / P_crit) | 5.1958 | P_crit 10.4454 MPa, Pi 0.0231 (`ok`) |',
        '| Caseback Clamp / Screw Torque | 477.699 N | 79.617 N/screw, 19.108 N·mm |',
        '| Crown-Stem Rotational Drag | 160.7453 N·mm | dynamic seal drag |',
        '',
        '### Warnings',
        '',
        '- None',
      ].join('\n') + '\n',
    );
    expect(runs[0]!.reportJson).toContain(CASE_SEALING_NON_CERTIFICATION_DISCLAIMER);
    const { calculationSheetMarkdown: _m, reportJson: _j, ...core } = runs[0]!;
    expect(renderCaseORingGlandMarkdown(core)).toBe(runs[0]!.calculationSheetMarkdown);
    expect(serializeCaseORingGlandJson(core)).toBe(runs[0]!.reportJson);

    const warnRun = analyzeWatchCaseORingGland(
      makeRef1AxialInput({ elastomerId: 'nbr-60a', targetDepthM: 300, extrusionGapMm: 0.25 }),
    );
    expect(warnRun.calculationSheetMarkdown).toContain('- **Overall Status:** FAIL |');
    expect(warnRun.calculationSheetMarkdown).toContain(
      '- Extrusion margin violation (extrusion-blowout-fail): SF_ext=0.452, P_crit=1.364 MPa.',
    );

    // Exact boundary acceptances (inclusive edges & zero defaults)
    const boundOk = analyzeWatchCaseORingGland(
      makeRef1AxialInput({
        installedInnerDiameterMm: 31.0 * 0.97,
        cornerFilletRadiusMm: 0,
        measuredFluidSwellFraction: 0,
        hotServiceTempC: 23,
        coldServiceTempC: 23,
        internalDryTestBar: 0,
        dynamicFrictionCoeff: 0,
        casebackScrewCount: 1,
      }),
    );
    expect(boundOk.circumferentialStretchFraction).toBeCloseTo(-0.03, 12);
    expect(boundOk.internalSeparationForceN).toBe(0);
    expect(boundOk.crownStemDragTorqueNmm).toBe(0);
    expect(boundOk.perScrewPreloadN).toBeCloseTo(boundOk.totalCasebackClampForceN, 12);

    const maxStretchOk = analyzeWatchCaseORingGland(
      makeRef1AxialInput({
        installedInnerDiameterMm: 31.0 * 1.35,
        glandDepthMm: 0.7,
        measuredFluidSwellFraction: 1.0,
      }),
    );
    expect(maxStretchOk.circumferentialStretchFraction).toBeCloseTo(0.35, 12);
    expect(maxStretchOk.warnings.some((w) => w.includes('Critical circumferential stretch (35.00% > 8%).'))).toBe(true);
    expect(maxStretchOk.warnings.some((w) => w.includes('Hot thermal+swell gland overfill'))).toBe(true);
    expect(maxStretchOk.warnings.some((w) => w.includes('Squeeze gate failed'))).toBe(true);
    expect(maxStretchOk.warnings.some((w) => w.includes('Cold service warning'))).toBe(true);
    expect(maxStretchOk.warnings.some((w) => w.includes('Non-positive self-energized contact margin'))).toBe(true);

    // Validation errors across all 5 error codes
    const expectCode = (fn: () => unknown, code: string) => {
      try {
        fn();
        expect.unreachable('Expected HorologySealingError');
      } catch (err) {
        expect(err).toBeInstanceOf(HorologySealingError);
        expect((err as HorologySealingError).name).toBe('HorologySealingError');
        expect((err as HorologySealingError).code).toBe(code);
      }
    };
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ orientation: 'bad' as 'axial-caseback' })),
      'INVALID_GLAND_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ elastomerId: 'bad' as 'fkm-70a' })),
      'INVALID_ELASTOMER_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ caseAlloyId: 'bad' as 'steel-316l' })),
      'INVALID_GLAND_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ cordDiameterMm: 0 })),
      'INVALID_ORING_GEOMETRY',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ ringInnerDiameterMm: -1 })),
      'INVALID_ORING_GEOMETRY',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ installedInnerDiameterMm: Number.NaN })),
      'INVALID_ORING_GEOMETRY',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ glandDepthMm: 0 })),
      'INVALID_GLAND_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ glandWidthMm: -0.5 })),
      'INVALID_GLAND_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ cornerFilletRadiusMm: -0.01 })),
      'INVALID_GLAND_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ cornerFilletRadiusMm: 0.31 })),
      'INVALID_GLAND_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ installedInnerDiameterMm: 29.0 })),
      'INVALID_STRETCH_RANGE',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ installedInnerDiameterMm: 42.5 })),
      'INVALID_STRETCH_RANGE',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ measuredPoissonRatio: 0 })),
      'INVALID_ELASTOMER_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ measuredPoissonRatio: 0.51 })),
      'INVALID_ELASTOMER_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ measuredElasticModulusMpa: 0 })),
      'INVALID_ELASTOMER_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ measuredFluidSwellFraction: -0.01 })),
      'INVALID_ELASTOMER_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ measuredFluidSwellFraction: 1.05 })),
      'INVALID_ELASTOMER_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ hotServiceTempC: -20, coldServiceTempC: 10 })),
      'INVALID_ELASTOMER_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ extrusionGapMm: 0 })),
      'INVALID_HYDROSTATIC_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ extrusionIndexLimit: 0 })),
      'INVALID_HYDROSTATIC_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ casebackScrewCount: 0 })),
      'INVALID_GLAND_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ casebackScrewCount: 2.5 })),
      'INVALID_GLAND_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ casebackScrewNominalDiaMm: 0 })),
      'INVALID_GLAND_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ nutFactorK: 0 })),
      'INVALID_GLAND_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ internalDryTestBar: -1 })),
      'INVALID_HYDROSTATIC_PARAMS',
    );
    expectCode(
      () => analyzeWatchCaseORingGland(makeRef1AxialInput({ dynamicFrictionCoeff: -0.1 })),
      'INVALID_ELASTOMER_PARAMS',
    );
    expectCode(() => evaluateWatchCaseORingDepthSweep(makeRef1AxialInput(), []), 'INVALID_HYDROSTATIC_PARAMS');
    expectCode(
      () => evaluateWatchCaseORingDepthSweep(makeRef1AxialInput(), [-5]),
      'INVALID_HYDROSTATIC_PARAMS',
    );
  });
});
