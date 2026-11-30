import { describe, expect, it } from 'vitest';
import { getLaceSpec, getThreadSpec } from '../../src/stitching/catalog.js';
import {
  generate3DLaceRibbonPaths,
  generate3DStitchCurves,
  solveMatingSeamParity,
  type DarbouxEdgeHoleFrame,
  type DarbouxHoleFrame,
} from '../../src/stitching/mating-parity.js';

describe('stitching/mating-parity — Mating Seam Parity, 3D Darboux Stitch & Lace Sweeping', () => {
  it('locks mating panels to identical integer hole count N_shared + 1 with quarter notches and reverse-slant mirror', () => {
    const res = solveMatingSeamParity({
      panelAPath: [
        [0, 0],
        [100, 0],
        [100, 80],
      ],
      panelBPath: [
        [0, 0],
        [181.2, 0],
      ],
      targetPitchMm: 3.85,
      panelASlantDeg: 42,
      reverseSlantMirrorB: true,
    });

    // L_A = 180 mm, L_B = 181.2 mm -> strain = 1.2 / 181.2 = 0.66% (<= 1.5% no ease warning)
    expect(res.lengthAMm).toBeCloseTo(180, 6);
    expect(res.lengthBMm).toBeCloseTo(181.2, 6);
    expect(res.easeWarningTriggered).toBe(false);
    expect(res.sharedIntervalCount).toBe(Math.round((180 + 181.2) / (2 * 3.85)));
    expect(res.panelAHoles.length).toBe(res.sharedIntervalCount + 1);
    expect(res.panelBHoles.length).toBe(res.sharedIntervalCount + 1);
    expect(res.panelAHoles.length).toBe(res.panelBHoles.length);

    // Normalized fractions u_k = k / N_shared match identically
    expect(res.panelAHoles[0]!.fraction).toBe(0);
    expect(res.panelBHoles[res.sharedIntervalCount]!.fraction).toBe(1);

    // Quarter-span alignment notches emitted at 0.25, 0.50, 0.75 on both panels
    expect(res.alignmentNotchesA.map((n) => n.fraction)).toEqual([0.25, 0.5, 0.75]);
    expect(res.alignmentNotchesB.map((n) => n.fraction)).toEqual([0.25, 0.5, 0.75]);
    expect(res.alignmentNotchesB[1]!.position[0]).toBeCloseTo(90.6, 4);

    // Reverse-Slant Mirroring sets theta_B = -theta_A
    expect(res.panelASlantDeg).toBe(42);
    expect(res.panelBSlantDeg).toBe(-42);
    expect(res.requiresReverseFrenchIron).toBe(true);
    expect(res.panelBHoles.every((h) => h.slantAngleDeg === -42)).toBe(true);
  });

  it('triggers ease/gathering warning when mating edge strain exceeds 1.5%', () => {
    const mismatch = solveMatingSeamParity({
      panelAPath: [
        [0, 0],
        [100, 0],
      ],
      panelBPath: [
        [0, 0],
        [104, 0],
      ],
      targetPitchMm: 4.0,
    });
    expect(mismatch.easeStrainRatio).toBeCloseTo(4 / 104, 6);
    expect(mismatch.easeWarningTriggered).toBe(true);
    expect(mismatch.easeWarning).toMatch(/mismatch/i);
    // Still enforces exact integer hole parity!
    expect(mismatch.panelAHoles.length).toBe(mismatch.panelBHoles.length);
  });

  it('synthesizes 3D Darboux-frame thread quadratic Beziers differentiating cast, uncast, LR, S, and PCL profiles', () => {
    const thread = getThreadSpec('ritza-25-0.8')!;
    const holes: readonly DarbouxHoleFrame[] = [0, 4, 8, 12].map((x) => ({
      position: [x, 0, 0],
      tangent: [1, 0, 0],
      normal: [0, 0, 1],
    }));

    const cast = generate3DStitchCurves({
      holes,
      thread,
      slitLengthMm: 1.5,
      slantAngleDeg: 42,
      profile: 'hand-saddle-cast',
      stackThicknessMm: 4.0,
    });
    expect(cast.frontArcs.length).toBe(3);
    expect(cast.backArcs.length).toBe(3);
    expect(cast.frontSlantDeg).toBe(42);
    expect(cast.backSlantDeg).toBe(42);
    // Front crown rises above +t/2 = +2.0 mm; back crown drops below -2.0 mm
    expect(cast.frontArcs[0]!.controlM[2]).toBeGreaterThan(2.0);
    expect(cast.backArcs[0]!.controlM[2]).toBeLessThan(-2.0);
    // Flat braided Ritza cross-section aspect ratio preserved
    expect(cast.frontArcs[0]!.crossSectionWidthMm).toBe(0.8);
    expect(cast.frontArcs[0]!.crossSectionHeightMm).toBeCloseTo(0.8 / 1.8, 6);

    const uncast = generate3DStitchCurves({
      holes,
      thread,
      slitLengthMm: 1.5,
      slantAngleDeg: 42,
      profile: 'hand-saddle-uncast',
      stackThicknessMm: 4.0,
    });
    expect(uncast.frontSlantDeg).toBe(42);
    expect(uncast.backSlantDeg).toBe(5);

    const lr = generate3DStitchCurves({
      holes,
      thread,
      slitLengthMm: 1.5,
      profile: 'machine-lr',
      stackThicknessMm: 4.0,
    });
    expect(lr.frontSlantDeg).toBe(35);
    expect(lr.backSlantDeg).toBe(0);

    const sNeedle = generate3DStitchCurves({
      holes,
      thread,
      slitLengthMm: 1.5,
      profile: 'machine-s',
      stackThicknessMm: 4.0,
    });
    expect(sNeedle.frontSlantDeg).toBe(0);
    expect(sNeedle.backSlantDeg).toBe(0);

    const pcl = generate3DStitchCurves({
      holes,
      thread,
      slitLengthMm: 1.5,
      profile: 'machine-pcl',
      stackThicknessMm: 4.0,
    });
    // PCL "string of pearls" has the highest elevated crown (0.95 * d)
    expect(pcl.crownHeightMm).toBeGreaterThan(lr.crownHeightMm);
    expect(pcl.crownHeightMm).toBeCloseTo(0.95 * thread.diameterRelaxedMm, 6);
  });

  it('computes 3D interwoven edge-lacing ribbons with over/under Z-layering and stainless R_min Frenet kink detection', () => {
    const makeEdgeHoles = (marginMm: number): readonly DarbouxEdgeHoleFrame[] =>
      [0, 6, 12, 18].map((x) => ({
        holePosition: [x, -marginMm, 0],
        edgePosition: [x, 0, 0],
        tangent: [1, 0, 0],
        normal: [0, 0, 1],
        outwardEdgeNormal: [0, 1, 0],
      }));

    // 1) Thin 2.0 mm wallet edge + Weaver 316L Stainless Cantle Lace (R_min = 2.0 mm) -> MUST FLAG KINK RISK!
    const ssCantle = getLaceSpec('weaver-ss316l-3-16-cantle')!;
    const thinMetal = generate3DLaceRibbonPaths({
      holes: makeEdgeHoles(6.0),
      laceSpec: ssCantle,
      patternKind: 'lace-double-loop',
      stackThicknessMm: 2.0,
      samplesPerPass: 20,
    });
    expect(thinMetal.passCount).toBe(6); // 3 intervals x (1 OVER + 1 UNDER)
    expect(thinMetal.passes.some((p) => p.layerRole === 'over')).toBe(true);
    expect(thinMetal.passes.some((p) => p.layerRole === 'under')).toBe(true);
    expect(thinMetal.passes[0]!.samples[0]!.radialLayerOffsetMm).toBeCloseTo(
      0.55 * ssCantle.thicknessMm,
      6,
    );
    expect(thinMetal.passes[1]!.samples[0]!.radialLayerOffsetMm).toBeCloseTo(
      -0.45 * ssCantle.thicknessMm,
      6,
    );
    expect(thinMetal.hasKinkRisk).toBe(true);
    expect(thinMetal.kinkRiskSamples.length).toBeGreaterThan(0);
    expect(thinMetal.minObservedBendRadiusMm).toBeLessThan(ssCantle.minBendRadiusMm);

    // 2) Thick 10.0 mm saddle cantle + Weaver 316L Stainless Cantle Lace (R_min = 2.0 mm) -> ZERO KINK RISK!
    const thickCantle = generate3DLaceRibbonPaths({
      holes: makeEdgeHoles(8.0),
      laceSpec: ssCantle,
      patternKind: 'lace-double-loop',
      stackThicknessMm: 10.0,
      samplesPerPass: 20,
    });
    expect(thickCantle.hasKinkRisk).toBe(false);
    expect(thickCantle.kinkRiskSamples.length).toBe(0);
    expect(thickCantle.minObservedBendRadiusMm).toBeGreaterThanOrEqual(ssCantle.minBendRadiusMm);

    // 3) Stiff 7x7 aircraft cable (R_min = 7.2 mm) STILL flags kink risk even on 8.0 mm edge!
    const cable7x7 = getLaceSpec('ss316l-cable-7x7-1.2mm')!;
    const stiffCable = generate3DLaceRibbonPaths({
      holes: makeEdgeHoles(8.0),
      laceSpec: cable7x7,
      patternKind: 'lace-whip',
      stackThicknessMm: 8.0,
      samplesPerPass: 20,
    });
    expect(stiffCable.hasKinkRisk).toBe(true);
    expect(stiffCable.kinkRiskSamples[0]!.deficitMm).toBeGreaterThan(0);
  });
});
