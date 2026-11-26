import { describe, expect, it } from 'vitest';
import { createClipper2PolygonKernel } from '@sjcad/interchange';
import type { Point2D } from '../../src/stitch-line.js';
import { LeatherPatternError } from '../../src/patterns/index.js';
import {
  computeGrainAlignmentErrorDeg,
  computeMultiPolygonArea,
  nestLeatherPatterns,
  type HideDefectZone,
  type NestablePartInput,
  type NestingSheetSpec,
} from '../../src/nesting/index.js';

/** Realistic irregular vegetable-tanned side hide (~1150 x 680 mm) with curved shoulder/belly. */
const IRREGULAR_HIDE_BOUNDARY: readonly Point2D[] = [
  [30, 60],
  [260, 20],
  [580, 10],
  [900, 25],
  [1120, 75],
  [1150, 280],
  [1130, 560],
  [920, 650],
  [600, 675],
  [280, 645],
  [45, 585],
  [0, 340],
];

/** Two interior scar/brand defect polygons well inside the hide usable area. */
const HIDE_DEFECT_ZONES: readonly HideDefectZone[] = [
  {
    id: 'scar-brand-1',
    label: 'Ranch Brand Scar',
    polygon: [
      [340, 250],
      [425, 245],
      [435, 330],
      [350, 340],
    ],
  },
  {
    id: 'scar-belly-2',
    label: 'Tick Bite / Thin Belly Scar',
    polygon: [
      [740, 360],
      [830, 350],
      [845, 435],
      [755, 445],
    ],
  },
];

function makeRect(w: number, h: number): readonly Point2D[] {
  return [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
}

function makeLPanel(w: number, h: number, cutW: number, cutH: number): readonly Point2D[] {
  return [
    [0, 0],
    [w, 0],
    [w, h - cutH],
    [w - cutW, h - cutH],
    [w - cutW, h],
    [0, h],
  ];
}

function makeTSlotPanel(w: number, h: number, wing: number, footH: number): readonly Point2D[] {
  return [
    [wing, 0],
    [w - wing, 0],
    [w - wing, footH],
    [w, footH],
    [w, h],
    [0, h],
    [0, footH],
    [wing, footH],
  ];
}

function buildMixedTwelvePanelKit(grainLock: 'bidirectional-0-180' | 'locked-0'): readonly NestablePartInput[] {
  return [
    { patternId: 'bifold-shell', cutContour: makeRect(216, 90), quantity: 2, grainLock },
    { patternId: 'bifold-liner', cutContour: makeRect(216, 86), quantity: 2, grainLock },
    { patternId: 'concave-gusset-L', cutContour: makeLPanel(140, 95, 60, 45), quantity: 2, grainLock },
    { patternId: 'card-tslot-pocket', cutContour: makeTSlotPanel(100, 64, 10, 18), quantity: 4, grainLock },
    { patternId: 'strap-blank', cutContour: makeRect(180, 38), quantity: 2, grainLock },
  ]; // 2 + 2 + 2 + 4 + 2 = 12 mixed concave & rectangular panels
}

describe('@sjcad/leather irregular hide nesting with defect exclusion & grain lock (L-04)', () => {
  it('L-04 nests >= 12 mixed concave/rectangular panels on irregular hide with >= 2 scars: 0 overlaps, 0 defect hits, grain <= 1 deg, bit-identical per seed', () => {
    const kernel = createClipper2PolygonKernel();
    const partSpacingMm = 2.0;
    const laserKerfMm = 0.2;
    const halfClearance = 0.5 * (partSpacingMm + laserKerfMm); // 1.1 mm

    for (const grainLock of ['bidirectional-0-180', 'locked-0'] as const) {
      const sheet: NestingSheetSpec = {
        id: `hide-vegtan-${grainLock}`,
        name: 'Irregular Veg-Tan Side Hide',
        kind: 'irregular-hide',
        boundaryPolygon: IRREGULAR_HIDE_BOUNDARY,
        defectZones: HIDE_DEFECT_ZONES,
        borderMarginMm: 10,
        partSpacingMm,
        laserKerfMm,
        hideGrainAngleRad: grainLock === 'locked-0' ? 0.12 : 0, // test non-zero backbone tilt too!
        randomSeed: 20261126,
        maxIterations: 24,
        timeBudgetMs: 15_000,
      };
      const parts = buildMixedTwelvePanelKit(grainLock);

      const resA = nestLeatherPatterns(sheet, parts, kernel);
      const resB = nestLeatherPatterns(sheet, parts, kernel);

      // All 12 panels placed on 1 hide with exact post-verification true
      expect(resA.placements).toHaveLength(12);
      expect(resA.unplacedPatternIds).toHaveLength(0);
      expect(resA.sheetsUsed).toBe(1);
      expect(resA.verifiedNonOverlapping).toBe(true);
      expect(resA.verifiedWithinUsableBounds).toBe(true);
      expect(resA.materialUtilization).toBeCloseTo(resA.placedAreaMm2 / resA.usableSheetAreaMm2, 9);
      expect(resA.boundingBoxUtilization).toBeGreaterThan(0.5);

      // Independent verification: 0 defect overlaps, 0 inflated pairwise overlaps, grain <= 1 deg
      const inflatedPlaced = resA.placements.map((p) => {
        const inf = kernel.offset([p.placedCutContour], halfClearance, {
          joinType: 'miter',
          miterLimit: 2.0,
        });
        return inf.paths[0]!;
      });

      for (let i = 0; i < resA.placements.length; i += 1) {
        const placement = resA.placements[i]!;
        const grainErrDeg = computeGrainAlignmentErrorDeg(
          placement.effectiveGrainAngleRad,
          sheet.hideGrainAngleRad,
          grainLock,
        );
        expect(grainErrDeg).toBeLessThanOrEqual(1.0);
        expect(grainErrDeg).toBeLessThan(1e-6);

        // Zero overlap with every defect scar polygon
        for (const defect of HIDE_DEFECT_ZONES) {
          const hit = kernel.booleanOp(
            'intersection',
            [placement.placedCutContour],
            [defect.polygon],
            'non-zero',
          );
          expect(Math.abs(computeMultiPolygonArea(hit))).toBe(0);
        }

        // Zero pairwise overlap even after +1.1 mm clearance inflation
        for (let j = i + 1; j < resA.placements.length; j += 1) {
          const overlap = kernel.booleanOp(
            'intersection',
            [inflatedPlaced[i]!],
            [inflatedPlaced[j]!],
            'non-zero',
          );
          expect(Math.abs(computeMultiPolygonArea(overlap))).toBeLessThanOrEqual(1e-5);
        }
      }

      // Bit-identical determinism for identical randomSeed (excluding wall-clock elapsedMs)
      expect(resA.placements).toEqual(resB.placements);
      expect(resA.materialUtilization).toBe(resB.materialUtilization);
      expect(resA.boundingBoxUtilization).toBe(resB.boundingBoxUtilization);
      expect(resA.sheetsUsed).toBe(resB.sheetsUsed);
    }
  }, 30_000);

  it('spawns additional sheets cleanly on overflow and reports oversized unplaceable parts without silent overlap or NaN', () => {
    const smallSheet: NestingSheetSpec = {
      id: 'small-sheet',
      name: 'Small Sheet 200 x 120',
      kind: 'rectangle',
      boundaryPolygon: makeRect(200, 120),
      defectZones: [],
      borderMarginMm: 5,
      partSpacingMm: 2,
      laserKerfMm: 0.2,
      hideGrainAngleRad: 0,
      randomSeed: 42,
      maxIterations: 8,
      timeBudgetMs: 5_000,
    };

    const res = nestLeatherPatterns(smallSheet, [
      { patternId: 'fit-panel', cutContour: makeRect(140, 80), quantity: 2, grainLock: 'locked-0' },
      { patternId: 'oversized-belt', cutContour: makeRect(400, 40), quantity: 1, grainLock: 'locked-0' },
    ]);

    expect(res.placements).toHaveLength(2);
    expect(res.sheetsUsed).toBe(2); // 2nd fit-panel cleanly spills onto sheet 1
    expect(res.unplacedPatternIds).toEqual(['oversized-belt']);
    expect(res.warnings.length).toBeGreaterThan(0);
    expect(res.verifiedNonOverlapping).toBe(true);
    expect(res.verifiedWithinUsableBounds).toBe(true);
    expect(Number.isFinite(res.materialUtilization)).toBe(true);

    // Invalid negative borderMarginMm throws structured error
    expect(() =>
      nestLeatherPatterns({ ...smallSheet, borderMarginMm: -2 }, []),
    ).toThrow(LeatherPatternError);
  });
});
