import { describe, expect, it } from 'vitest';
import type { Point2D } from '../../src/stitch-line.js';
import {
  nestLeatherPatterns,
  type NestablePartInput,
  type NestingSheetSpec,
} from '../../src/nesting/index.js';

/**
 * Programmatically generated ESICUP-style irregular nesting benchmark suite (`L-03`).
 * Zero third-party ESICUP XML files are committed (per ADR 011 §6 corpus license hygiene).
 */

/** Concave L-shape of width 60, height 60, cutout 30 x 30 (area = 2700 mm²). Two interlocking L-shapes rotated 0/180 fill a 90 x 60 rectangle with 0 waste! */
function makeInterlockingL(): readonly Point2D[] {
  return [
    [0, 0],
    [60, 0],
    [60, 30],
    [30, 30],
    [30, 60],
    [0, 60],
  ];
}

/** Concave stepped Z/notch shape that interlocks with 180-deg copy to form an exact 80 x 50 rectangle. */
function makeInterlockingStep(): readonly Point2D[] {
  return [
    [0, 0],
    [50, 0],
    [50, 25],
    [30, 25],
    [30, 50],
    [0, 50],
  ];
}

function makeRect(w: number, h: number): readonly Point2D[] {
  return [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
}

describe('@sjcad/leather reproducible ESICUP-style irregular nesting benchmark suite (L-03)', () => {
  it('L-03 achieves >= 95% utilization vs known optimal on interlocking concave L-shape & irregular strip benchmarks with bit-identical seeded determinism', () => {
    // Benchmark 1: Exact interlocking concave L-shape & stepped-notch strip (known optimal = 100% of 170 x 120 strip)
    // - 4 interlocking L-shapes (area 4 * 2700 = 10,800 mm²) pack into 90 x 120 = 10,800 mm² (two 90 x 60 pairs!)
    // - 2 interlocking stepped polygons (area 2 * 2000 = 4,000 mm²) pack into 80 x 50 = 4,000 mm²
    // - 2 rectangles 80 x 35 (area 2 * 2800 = 5,600 mm²) pack into 80 x 70 = 5,600 mm²
    // Total part area = 20,400 mm² == exact 170 x 120 = 20,400 mm² optimal strip!
    const sheet: NestingSheetSpec = {
      id: 'esicup-synthetic-interlock-01',
      name: 'Programmatic Concave Interlocking Strip Benchmark',
      kind: 'rectangle',
      boundaryPolygon: makeRect(260, 120),
      defectZones: [],
      borderMarginMm: 0,
      partSpacingMm: 0,
      laserKerfMm: 0,
      hideGrainAngleRad: 0,
      randomSeed: 1337,
      maxIterations: 40,
      timeBudgetMs: 15_000,
    };

    const parts: readonly NestablePartInput[] = [
      {
        patternId: 'concave-L-60',
        cutContour: makeInterlockingL(),
        quantity: 4,
        grainLock: 'bidirectional-0-180',
      },
      {
        patternId: 'concave-step-50',
        cutContour: makeInterlockingStep(),
        quantity: 2,
        grainLock: 'bidirectional-0-180',
      },
      {
        patternId: 'rect-80x35',
        cutContour: makeRect(80, 35),
        quantity: 2,
        grainLock: 'bidirectional-0-180',
      },
    ];

    const run1 = nestLeatherPatterns(sheet, parts);
    const run2 = nestLeatherPatterns(sheet, parts);

    expect(run1.placements).toHaveLength(8);
    expect(run1.unplacedPatternIds).toHaveLength(0);
    expect(run1.sheetsUsed).toBe(1);
    expect(run1.verifiedNonOverlapping).toBe(true);
    expect(run1.verifiedWithinUsableBounds).toBe(true);
    expect(run1.placedAreaMm2).toBeCloseTo(20_400, 3);

    // Must pack concave pockets tightly: >= 95% bounding-box utilization vs known 100% optimal!
    expect(run1.boundingBoxUtilization).toBeGreaterThanOrEqual(0.95);

    // Bit-identical determinism for identical randomSeed
    expect(run1.placements).toEqual(run2.placements);
    expect(run1.boundingBoxUtilization).toBe(run2.boundingBoxUtilization);
    expect(run1.materialUtilization).toBe(run2.materialUtilization);
  }, 30_000);

  it('L-03 exact-tiling multi-piece rectangle & L-shape kit hits >= 95% sheet utilization with zero overlaps', () => {
    // 200 x 100 sheet tiled exactly by:
    // - 2 interlocking L-shapes (each 60x60 w/ 30x30 notch -> pair = 90x60 = 5400 mm²)
    // - 1 rect 90x40 (3600 mm²)
    // - 2 rects 55x100 (11,000 mm²)
    // Total = 20,000 mm² == 100% of 200 x 100 sheet!
    const sheet: NestingSheetSpec = {
      id: 'esicup-synthetic-exact-200x100',
      name: 'Exact 200x100 Irregular Bin Benchmark',
      kind: 'rectangle',
      boundaryPolygon: makeRect(200, 100),
      defectZones: [],
      borderMarginMm: 0,
      partSpacingMm: 0,
      laserKerfMm: 0,
      hideGrainAngleRad: 0,
      randomSeed: 777,
      maxIterations: 35,
      timeBudgetMs: 15_000,
    };

    const parts: readonly NestablePartInput[] = [
      { patternId: 'strip-55x100', cutContour: makeRect(55, 100), quantity: 2, grainLock: 'locked-0' },
      { patternId: 'L-interlock', cutContour: makeInterlockingL(), quantity: 2, grainLock: 'bidirectional-0-180' },
      { patternId: 'panel-90x40', cutContour: makeRect(90, 40), quantity: 1, grainLock: 'locked-0' },
    ];

    const res1 = nestLeatherPatterns(sheet, parts);
    const res2 = nestLeatherPatterns(sheet, parts);

    expect(res1.placements).toHaveLength(5);
    expect(res1.unplacedPatternIds).toHaveLength(0);
    expect(res1.sheetsUsed).toBe(1);
    expect(res1.verifiedNonOverlapping).toBe(true);
    expect(res1.verifiedWithinUsableBounds).toBe(true);
    expect(res1.materialUtilization).toBeGreaterThanOrEqual(0.95);
    expect(res1.boundingBoxUtilization).toBeGreaterThanOrEqual(0.95);
    expect(res1.placements).toEqual(res2.placements);
  });
});
