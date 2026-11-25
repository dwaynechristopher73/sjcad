import { describe, expect, it } from 'vitest';
import type { Vec2 } from '@sjcad/kernel';
import { createClipper2PolygonKernel } from '../../src/2d/clipper2-polygon-kernel.js';
import {
  CLIPPER_SCALE,
  computePolygonsBounds,
  signedPolygonArea,
  type Polygon2D,
} from '../../src/2d/polygon-kernel.js';

function makeRect(x: number, y: number, width: number, height: number): Polygon2D {
  return [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ];
}

describe('ADR 010 §6 Polygon2DKernel Install Spike (clipper2-ts)', () => {
  const kernel = createClipper2PolygonKernel();

  it('Spike 1: compiles under strict TS, exposes 1e6 (1 nm) scale, and achieves <= 1e-6 mm horology micro-kerf accuracy on 0.05 mm geometry', () => {
    expect(kernel.backendName).toBe('clipper2-ts');
    expect(kernel.scale).toBe(CLIPPER_SCALE);
    expect(kernel.scale).toBe(1_000_000);

    // 0.05 mm watch-scale micro-tab offset outward by +0.005 mm (10 um kerf => 5 um half-kerf)
    const microSquare = makeRect(12.345, -7.891, 0.05, 0.05);
    const result = kernel.offset([microSquare], 0.005, {
      joinType: 'miter',
      miterLimit: 4.0,
    });

    expect(result.diagnostics).toEqual([]);
    expect(result.collapsedInputCount).toBe(0);
    expect(result.paths).toHaveLength(1);

    const bounds = computePolygonsBounds(result.paths);
    expect(bounds).not.toBeNull();
    const width = bounds!.max[0] - bounds!.min[0];
    const height = bounds!.max[1] - bounds!.min[1];
    expect(Math.abs(width - 0.06)).toBeLessThanOrEqual(1e-6);
    expect(Math.abs(height - 0.06)).toBeLessThanOrEqual(1e-6);

    const area = signedPolygonArea(result.paths[0]!);
    expect(Math.abs(area - 0.06 * 0.06)).toBeLessThanOrEqual(1e-9);
  });

  it('Spike 2: preserves exact integer cross-products above 94.9 mm on a 2000 x 1500 mm leather panel with near-collinear diagonal', () => {
    // Panel well beyond the unguarded 94.9 mm (sqrt(2^53)/1e6) overflow limit, shifted far from origin too.
    const ox = 5_000;
    const oy = 3_000;
    const panel: Polygon2D = [
      [ox, oy],
      [ox + 2_000, oy],
      // Slight 0.01 mm bulge at midpoint of 2000 x 1500 diagonal — tests near-collinear cross-product exactness
      [ox + 2_000, oy + 1_500],
      [ox + 1_000, oy + 1_500.01],
      [ox, oy + 1_500],
    ];

    const halfKerf = 0.07; // 0.14 mm CO2 leather kerf
    const offsetRes = kernel.offset([panel], halfKerf, {
      joinType: 'miter',
      miterLimit: 4.0,
    });

    expect(offsetRes.diagnostics).toEqual([]);
    expect(offsetRes.paths).toHaveLength(1);

    const bounds = computePolygonsBounds(offsetRes.paths)!;
    expect(Math.abs(bounds.min[0] - (ox - halfKerf))).toBeLessThanOrEqual(1e-5);
    expect(Math.abs(bounds.max[0] - (ox + 2_000 + halfKerf))).toBeLessThanOrEqual(1e-5);
    expect(Math.abs(bounds.min[1] - (oy - halfKerf))).toBeLessThanOrEqual(1e-5);
    expect(Math.abs(bounds.max[1] - (oy + 1_500.01 + halfKerf))).toBeLessThanOrEqual(1e-4);

    // Near-collinear boolean intersection across a 2000 x 1500 diagonal must produce exact area
    const upperTri: Polygon2D = [
      [ox, oy],
      [ox + 2_000, oy + 1_500],
      [ox, oy + 1_500],
    ];
    const clipRect = makeRect(ox, oy, 2_000, 1_500);
    const inter = kernel.booleanOp('intersection', [upperTri], [clipRect]);
    expect(inter).toHaveLength(1);
    const expectedTriArea = 0.5 * 2_000 * 1_500;
    expect(Math.abs(signedPolygonArea(inter[0]!) - expectedTriArea)).toBeLessThanOrEqual(1e-3);
  });

  it('Spike 3: emits typed KERF_FEATURE_COLLAPSED diagnostic when 0.15 mm feature collapses under 0.20 mm kerf', () => {
    // 0.15 mm narrow slot/strip shrunk inward by 0.10 mm half-kerf (total kerf = 0.20 mm > 0.15 mm)
    const narrowFeature = makeRect(0, 0, 10, 0.15);
    const result = kernel.offset([narrowFeature], -0.1, { joinType: 'round' });

    expect(result.paths).toHaveLength(0);
    expect(result.collapsedInputCount).toBe(1);
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]?.code).toBe('KERF_FEATURE_COLLAPSED');
    expect(result.diagnostics[0]?.severity).toBe('warning');
  });

  it('Spike 4: executes non-convex minkowskiDiff (NFP) accurately and enforces MAX_ABS_SCALED_COORD overflow guard', () => {
    // L-shaped non-convex polygon A and rectangular polygon B
    const lShape: Polygon2D = [
      [0, 0],
      [40, 0],
      [40, 10],
      [10, 10],
      [10, 30],
      [0, 30],
    ];
    const boxB = makeRect(0, 0, 10, 10);

    const nfp = kernel.minkowskiDiff(boxB, lShape, true);
    expect(nfp.length).toBeGreaterThanOrEqual(1);

    // Union the raw Minkowski difference faces to get exact NFP outer footprint
    const nfpUnion = kernel.booleanOp('union', nfp, [], 'non-zero');
    expect(nfpUnion).toHaveLength(1);

    const bounds = computePolygonsBounds(nfpUnion)!;
    // path - pattern: x in [0 - 10, 40 - 0] = [-10, 40], y in [0 - 10, 30 - 0] = [-10, 30]
    expect(Math.abs(bounds.min[0] - -10)).toBeLessThanOrEqual(1e-5);
    expect(Math.abs(bounds.max[0] - 40)).toBeLessThanOrEqual(1e-5);
    expect(Math.abs(bounds.min[1] - -10)).toBeLessThanOrEqual(1e-5);
    expect(Math.abs(bounds.max[1] - 30)).toBeLessThanOrEqual(1e-5);

    // Non-convex concavity preserved: point (30, 25) must lie outside the L-shape NFP
    const concavityProbe: Vec2 = [30, 25];
    expect(kernel.pointInPolygon(concavityProbe, nfpUnion[0]!)).toBe('outside');

    // Overflow guard: span > 2e8 mm (half-span > 1e8 mm => scaled > 1e14) must throw RangeError
    const hugePolygon: Polygon2D = [
      [0, 0],
      [3e8, 0],
      [3e8, 10],
      [0, 10],
    ];
    expect(() => kernel.offset([hugePolygon], 0.1)).toThrow(RangeError);
  });
});
