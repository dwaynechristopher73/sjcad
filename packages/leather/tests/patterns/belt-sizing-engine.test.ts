import { describe, expect, it } from 'vitest';
import {
  BELT_SPECIALTY_PRESETS,
  computeBeltBlankLayout,
  computeContouredBeltArc,
  convertBeltDatum,
  convertGlobalBeltSize,
  DEFAULT_EU_BUCKLE_FOLD_MM,
  DEFAULT_EU_TIP_LENGTH_MM,
  DEFAULT_IWB_HOLSTER_ALLOWANCE_MM,
  DEFAULT_US_BUCKLE_FOLD_MM,
  DEFAULT_US_TIP_LENGTH_MM,
  getBeltSpecialtyPreset,
  type BeltMeasurementDatum,
} from '../../src/patterns/belt-sizing-engine.js';

describe('belt-sizing-engine', () => {
  it('computes exact US 36 in dress belt blank layout L = F + S + T and symmetric hole coordinates', () => {
    const layout = computeBeltBlankLayout({
      sizeSystem: 'US',
      nominalSize: 36,
      preset: 'dress',
      effectiveThicknessMm: 3.6,
    });

    const expectedS = 36 * 25.4; // 914.4 mm
    const expectedF = DEFAULT_US_BUCKLE_FOLD_MM; // 50.8 mm
    const expectedT = DEFAULT_US_TIP_LENGTH_MM; // 139.7 mm
    const expectedL = expectedF + expectedS + expectedT; // 1104.9 mm

    expect(layout.buckleFoldMm).toBeCloseTo(expectedF, 9);
    expect(layout.datumLengthMm).toBeCloseTo(expectedS, 9);
    expect(layout.tipLengthMm).toBeCloseTo(expectedT, 9);
    expect(layout.overallCutLengthMm).toBeCloseTo(expectedL, 9);
    expect(layout.deltaLengthThicknessMm).toBeCloseTo(Math.PI * 3.6, 9);
    expect(layout.adjustmentSpanMm).toBeCloseTo(4 * 25.4, 9);
    expect(layout.centerHoleXMm).toBeCloseTo(expectedF + expectedS, 9);
    expect(layout.holePositionsXMm).toHaveLength(5);
    expect(layout.holePositionsXMm[2]).toBeCloseTo(expectedF + expectedS, 9);
    expect(layout.holePositionsXMm[0]).toBeCloseTo(expectedF + expectedS - 50.8, 9);
    expect(layout.holePositionsXMm[4]).toBeCloseTo(expectedF + expectedS + 50.8, 9);
    expect(layout.requiresLaserTiling).toBe(true); // 1104.9 > 1016 mm
    expect(layout.requiresFullSideHide).toBe(false);
  });

  it('computes EU 90 cm dress belt with exact metric defaults (F=50, S=900, T=150, L=1100)', () => {
    const layout = computeBeltBlankLayout({
      sizeSystem: 'EU',
      nominalSize: 90,
      preset: 'dress',
    });

    expect(layout.buckleFoldMm).toBeCloseTo(DEFAULT_EU_BUCKLE_FOLD_MM, 9);
    expect(layout.datumLengthMm).toBeCloseTo(900.0, 9);
    expect(layout.tipLengthMm).toBeCloseTo(DEFAULT_EU_TIP_LENGTH_MM, 9);
    expect(layout.overallCutLengthMm).toBeCloseTo(1100.0, 9);
    expect(layout.holePitchMm).toBeCloseTo(25.0, 9);
    expect(layout.adjustmentSpanMm).toBeCloseTo(100.0, 9);
    expect(layout.holePositionsXMm[2]).toBeCloseTo(950.0, 9);
  });

  it('computes stacked-ply neutral-axis thickness compensation, stretch delta, and IWB +50.8 mm allowance', () => {
    // Tri-layer steel-core gun belt: 2.4 mm face + 0.51 mm steel + 2.4 mm liner = 5.31 mm
    const layout = computeBeltBlankLayout({
      sizeSystem: 'US',
      nominalSize: 36,
      preset: 'heavy-gun-iwb',
      layerThicknessesMm: [2.4, 0.51, 2.4],
      baselineThicknessMm: 3.2,
      workingStretchPct: 1.0,
      applyThicknessCompensationToCut: true,
    });

    const expectedT = 5.31;
    const expectedDeltaThick = Math.PI * expectedT;
    const expectedStackedCorrection = Math.PI * (expectedT - 3.2);
    const expectedStretch = 914.4 * 0.01;

    expect(layout.effectiveThicknessMm).toBeCloseTo(expectedT, 9);
    expect(layout.deltaLengthThicknessMm).toBeCloseTo(expectedDeltaThick, 9);
    expect(layout.stackedPlyCorrectionMm).toBeCloseTo(expectedStackedCorrection, 9);
    expect(layout.deltaLengthStretchMm).toBeCloseTo(expectedStretch, 9);
    expect(layout.iwbAllowanceMm).toBeCloseTo(DEFAULT_IWB_HOLSTER_ALLOWANCE_MM, 9);
    expect(layout.datumLengthMm).toBeCloseTo(914.4 + 50.8 + expectedDeltaThick, 9);
    expect(layout.holeCount).toBe(7);
    expect(layout.holePitchMm).toBeCloseTo(19.05, 9);
    expect(layout.holePositionsXMm[3]).toBeCloseTo(layout.buckleFoldMm + layout.datumLengthMm, 9);
  });

  it('round-trips datum conversions cleanly across all 4 belt measurement datums (< 1e-9 mm)', () => {
    const datums: readonly BeltMeasurementDatum[] = [
      'D1_buckle_fold_to_center',
      'D2_buckle_tip_to_center',
      'D3_end_to_end_overall',
      'D4_pant_waist_over_clothing',
    ];
    const params = {
      buckleExtensionMm: 42.0,
      buckleFoldMm: 50.8,
      tipLengthMm: 139.7,
      effectiveThicknessMm: 6.4,
      neutralAxisFactorK: 0.5,
      carryAllowanceMm: 50.8,
    };

    const baseD1 = 914.4;
    for (const target of datums) {
      const forward = convertBeltDatum({
        ...params,
        valueMm: baseD1,
        fromDatum: 'D1_buckle_fold_to_center',
        toDatum: target,
      });
      const back = convertBeltDatum({
        ...params,
        valueMm: forward.convertedMm,
        fromDatum: target,
        toDatum: 'D1_buckle_fold_to_center',
      });
      expect(back.convertedMm).toBeCloseTo(baseD1, 9);
    }

    // Verify exact analytical formulas for each datum
    const toD2 = convertBeltDatum({
      ...params,
      valueMm: baseD1,
      fromDatum: 'D1_buckle_fold_to_center',
      toDatum: 'D2_buckle_tip_to_center',
    });
    expect(toD2.convertedMm).toBeCloseTo(baseD1 + 42.0, 9);

    const toD3 = convertBeltDatum({
      ...params,
      valueMm: baseD1,
      fromDatum: 'D1_buckle_fold_to_center',
      toDatum: 'D3_end_to_end_overall',
    });
    expect(toD3.convertedMm).toBeCloseTo(50.8 + baseD1 + 139.7, 9);

    const fromD4 = convertBeltDatum({
      ...params,
      valueMm: 860.0,
      fromDatum: 'D4_pant_waist_over_clothing',
      toDatum: 'D1_buckle_fold_to_center',
    });
    expect(fromD4.convertedMm).toBeCloseTo(860.0 + Math.PI * 6.4 + 50.8, 9);
  });

  it('converts Men, Women, Youth, and Big & Tall global sizes across US/EU/UK/JP/Alpha', () => {
    const mensM = convertGlobalBeltSize({ category: 'mens', unit: 'alpha', value: 'M' });
    expect(mensM.usInches).toBe(34);
    expect(mensM.ukInches).toBe(34);
    expect(mensM.euCm).toBe(85);
    expect(mensM.jpCm).toBe(85);
    expect(mensM.canonicalDatumMm).toBeCloseTo(34 * 25.4, 9);

    const womens90 = convertGlobalBeltSize({ category: 'womens', unit: 'EU_cm', value: 90 });
    expect(womens90.canonicalDatumMm).toBeCloseTo(900, 9);
    expect(womens90.alpha).toBe('L');

    const youth24 = convertGlobalBeltSize({ category: 'youth', unit: 'US_in', value: 24 });
    expect(youth24.euCm).toBe(60);
    expect(youth24.alpha).toBe('S');
    expect(youth24.recommendedWidthMm).toBeCloseTo(25.4, 9);

    const big54 = convertGlobalBeltSize({ category: 'big-and-tall', unit: 'US_in', value: 54 });
    expect(big54.alpha).toBe('4XL');
    expect(big54.euCm).toBe(135);
    expect(big54.hideCutRecommendation).toBe('full-side-or-back');
  });

  it('exposes all 8 specialty presets and computes exact contoured frustum-cone arc radii', () => {
    const presetIds = Object.keys(BELT_SPECIALTY_PRESETS);
    expect(presetIds).toEqual([
      'dress',
      'heavy-gun-iwb',
      'heavy-gun-owb',
      'sam-browne',
      'ranger',
      'h-buckle',
      'ratchet',
      'contoured',
    ]);

    expect(getBeltSpecialtyPreset('ratchet').defaultHoleCount).toBe(0);
    expect(getBeltSpecialtyPreset('ratchet').ratchetIncrementMm).toBeCloseTo(6.35, 9);
    expect(getBeltSpecialtyPreset('h-buckle').defaultBuckleFoldMm).toBe(0);
    expect(getBeltSpecialtyPreset('ranger').taperedBilletWidthMm).toBeCloseTo(25.4, 9);

    const contoured = computeBeltBlankLayout({
      sizeSystem: 'US',
      nominalSize: 34,
      preset: 'contoured',
      contouredTorsoTaperAngleDeg: 12,
    });
    expect(contoured.contouredArc).toBeDefined();

    const alphaRad = (12 * Math.PI) / 180;
    const expectedWaistR = (34 * 25.4) / (2 * Math.PI);
    const expectedUnrollR = expectedWaistR / Math.sin(alphaRad);
    const expectedSweep = contoured.overallCutLengthMm / expectedUnrollR;
    const expectedCamber = expectedUnrollR * (1 - Math.cos(expectedSweep / 2));

    expect(contoured.contouredArc?.centerlineArcRadiusMm).toBeCloseTo(expectedUnrollR, 9);
    expect(contoured.contouredArc?.innerEdgeRadiusMm).toBeCloseTo(expectedUnrollR - 22.5, 9);
    expect(contoured.contouredArc?.outerEdgeRadiusMm).toBeCloseTo(expectedUnrollR + 22.5, 9);
    expect(contoured.contouredArc?.sweepAngleRad).toBeCloseTo(expectedSweep, 9);
    expect(contoured.contouredArc?.camberRiseMm).toBeCloseTo(expectedCamber, 9);

    // Invalid taper angle throws cleanly
    expect(() =>
      computeContouredBeltArc({
        waistCircumferenceMm: 860,
        overallLengthMm: 1050,
        widthMm: 45,
        torsoTaperAngleDeg: 0,
      }),
    ).toThrow(/torsoTaperAngleDeg/);
  });
});
