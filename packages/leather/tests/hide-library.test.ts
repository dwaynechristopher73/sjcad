import { describe, expect, it } from 'vitest';
import {
  computeGussetClearanceAllowance,
  computeStackThicknessBand,
  computeThicknessBand,
  getHideMaterialById,
  getHideMaterialsByTannery,
  LEATHER_OZ_TO_MM,
  LeatherMathError,
  mmToOz,
  OWNER_HIDE_LIBRARY,
  OWNER_TANNERIES,
  ozToMm,
  SPLIT_PANEL_TOLERANCE_MM,
  SPLIT_PANEL_TOLERANCE_OZ,
  UNSPLIT_HIDE_TOLERANCE_MM,
  UNSPLIT_HIDE_TOLERANCE_OZ,
} from '../src/index.js';

describe('@sjcad/leather hide material library (OR-13)', () => {
  it('models all 4 owner tanneries with zero fabricated stretch or wet-molding values', () => {
    expect(Object.keys(OWNER_TANNERIES)).toEqual([
      'horween',
      'wickett-and-craig',
      'tasman',
      'wyny',
    ]);
    expect(OWNER_HIDE_LIBRARY.length).toBeGreaterThanOrEqual(4);

    for (const tannery of Object.keys(OWNER_TANNERIES) as (keyof typeof OWNER_TANNERIES)[]) {
      const profiles = getHideMaterialsByTannery(tannery);
      expect(profiles.length).toBeGreaterThanOrEqual(1);
    }

    for (const profile of OWNER_HIDE_LIBRARY) {
      expect(getHideMaterialById(profile.id)).toBe(profile);
      expect(['veg-tan', 'veg-retan']).toContain(profile.tannage);
      expect(['full-grain', 'top-grain']).toContain(profile.grain);
      // Zero Fabrication Rule: unmeasured stretch & wet-molding limits MUST be undefined.
      expect(profile.stretchAlongBackbonePct).toBeUndefined();
      expect(profile.stretchAcrossBackbonePct).toBeUndefined();
      expect(profile.wetMoldingStretchLimitPct).toBeUndefined();
      expect(profile.measurementStatus).toBe('unmeasured');
    }
  });

  it('converts leather oz <-> mm exactly (1 oz = 1/64 in = 0.396875 mm) and computes owner tolerance bands', () => {
    expect(LEATHER_OZ_TO_MM).toBeCloseTo(0.396875, 12);
    expect(ozToMm(8)).toBeCloseTo(3.175, 12);
    expect(mmToOz(3.175)).toBeCloseTo(8, 12);

    // Split/skived panel: ±0.5 oz (±0.2 mm).
    const splitBand = computeThicknessBand(4, true);
    expect(splitBand.nominalMm).toBeCloseTo(4 * 0.396875, 12);
    expect(splitBand.toleranceOz).toBe(SPLIT_PANEL_TOLERANCE_OZ);
    expect(splitBand.toleranceMm).toBe(SPLIT_PANEL_TOLERANCE_MM);
    expect(splitBand.minMm).toBeCloseTo(splitBand.nominalMm - 0.2, 12);
    expect(splitBand.maxMm).toBeCloseTo(splitBand.nominalMm + 0.2, 12);

    // Full-weight unsplit hide: ±1.0 oz (±0.4 mm).
    const unsplitBand = computeThicknessBand(9, false);
    expect(unsplitBand.nominalMm).toBeCloseTo(9 * 0.396875, 12);
    expect(unsplitBand.toleranceOz).toBe(UNSPLIT_HIDE_TOLERANCE_OZ);
    expect(unsplitBand.toleranceMm).toBe(UNSPLIT_HIDE_TOLERANCE_MM);
    expect(unsplitBand.minMm).toBeCloseTo(unsplitBand.nominalMm - 0.4, 12);
    expect(unsplitBand.maxMm).toBeCloseTo(unsplitBand.nominalMm + 0.4, 12);
  });

  it('computes laminated belt stack bands and neutral-axis gusset clearances', () => {
    // Double-layer full-grain gun belt (two 7 oz split layers + 0.8 mm stainless core ±0.05 mm).
    const stack = computeStackThicknessBand([
      { label: 'face', nominalOz: 7, isSplit: true },
      { label: 'core', nominalOz: 1, isSplit: true, nonLeatherCoreThicknessMm: 0.8, coreToleranceMm: 0.05 },
      { label: 'liner', nominalOz: 7, isSplit: true },
    ]);

    const expectedNominal = 14 * LEATHER_OZ_TO_MM + 0.8;
    expect(stack.nominalMm).toBeCloseTo(expectedNominal, 10);
    expect(stack.worstCaseHalfBandMm).toBeCloseTo(0.2 + 0.05 + 0.2, 10);
    expect(stack.rssHalfBandMm).toBeCloseTo(Math.hypot(0.2, 0.05, 0.2), 10);

    const gusset = computeGussetClearanceAllowance({
      nominalOz: 5,
      isSplit: true,
      bendAngleRad: Math.PI / 2,
      innerBendRadiusMm: 6.0,
      neutralAxisFactorK: 0.45,
      baseEdgeMarginMm: 3.5,
    });
    const tNom = ozToMm(5);
    expect(gusset.nominalBendAllowanceMm).toBeCloseTo((6.0 + 0.45 * tNom) * (Math.PI / 2), 10);
    expect(gusset.minBendAllowanceMm).toBeLessThan(gusset.nominalBendAllowanceMm);
    expect(gusset.maxBendAllowanceMm).toBeGreaterThan(gusset.nominalBendAllowanceMm);
  });

  it('rejects non-positive or non-finite weights with LeatherMathError', () => {
    expect(() => ozToMm(0)).toThrow(LeatherMathError);
    expect(() => ozToMm(-3)).toThrow(LeatherMathError);
    expect(() => mmToOz(Number.NaN)).toThrow(LeatherMathError);
    expect(() => computeThicknessBand(-1, true)).toThrow(LeatherMathError);
    expect(() => computeStackThicknessBand([])).toThrow(LeatherMathError);
  });
});
