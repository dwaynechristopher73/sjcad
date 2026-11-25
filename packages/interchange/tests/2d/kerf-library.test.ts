import { describe, expect, it } from 'vitest';
import {
  applyKerfCompensation,
  computeDocumentBounds,
  computeKerfFromCoupon,
  createClipper2PolygonKernel,
  createDefaultKerfLibrary,
  DEFAULT_KERF_PRESETS,
  type Contour2D,
  type Export2DDocument,
} from '../../src/2d/index.js';

function rectContour(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  role: 'outer' | 'hole',
  nestingDepth: number,
): Contour2D {
  const pts: readonly [number, number][] =
    role === 'outer'
      ? [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ]
      : [
          [x, y],
          [x, y + h],
          [x + w, y + h],
          [x + w, y],
        ];
  return {
    id,
    role,
    closed: true,
    nestingDepth,
    curves: [
      { kind: 'line', start: pts[0]!, end: pts[1]! },
      { kind: 'line', start: pts[1]!, end: pts[2]! },
      { kind: 'line', start: pts[2]!, end: pts[3]! },
      { kind: 'line', start: pts[3]!, end: pts[0]! },
    ],
  };
}

describe('KerfLibrary & Kerf Compensation (OR-07, X-08)', () => {
  it('OR-07: seeds REFERENCE-SPECS §5 defaults, supports full CRUD lookup, and computes coupon kerf accurately', () => {
    const lib = createDefaultKerfLibrary();
    expect(lib.list().length).toBe(DEFAULT_KERF_PRESETS.length);

    // Seeded 0.14 mm CO2 leather reference default
    const leatherDefault = lib.get('co2-laser-leather-1.4mm');
    expect(leatherDefault).toBeDefined();
    expect(leatherDefault?.kerfWidthMm).toBeCloseTo(0.14, 9);
    expect(leatherDefault?.source).toBe('reference_default');

    // Seeded 0.15 mm fiber steel and 0.00 mm clicker die
    expect(lib.get('fiber-laser-steel-1.0mm')?.kerfWidthMm).toBeCloseTo(0.15, 9);
    expect(lib.get('clicker-die-zero-kerf')?.kerfWidthMm).toBe(0);
    expect(lib.get('clicker-die-zero-kerf')?.source).toBe('process_zero');

    // Coupon calibration: 50.00 mm square hole measures 50.16 mm, part measures 49.84 mm => kerf = 0.16 mm
    const measuredKerf = computeKerfFromCoupon(50.16, 49.84);
    expect(measuredKerf).toBeCloseTo(0.16, 9);

    // Upsert shop-measured preset and query by composite key (case/whitespace insensitive)
    lib.upsert({
      id: 'shop-trotec-horween-2.4mm',
      machine: 'Trotec Speedy 400',
      material: 'Horween Chromexcel',
      thicknessMm: 2.4,
      powerSpeedLabel: '45W / 20 mm/s',
      kerfWidthMm: measuredKerf,
      source: 'shop_measured',
      measuredDateIso: '2026-11-25',
    });

    const found = lib.findByKey({
      machine: '  trotec   speedy 400 ',
      material: 'horween chromexcel',
      thicknessMm: 2.4,
      powerSpeedLabel: '45W / 20 mm/s',
    });
    expect(found?.id).toBe('shop-trotec-horween-2.4mm');
    expect(
      lib.resolveKerfMm({
        machine: 'Trotec Speedy 400',
        material: 'Horween Chromexcel',
        thicknessMm: 2.4,
        powerSpeedLabel: '45W / 20 mm/s',
      }),
    ).toBeCloseTo(0.16, 9);

    expect(lib.remove('shop-trotec-horween-2.4mm')).toBe(true);
    expect(lib.remove('shop-trotec-horween-2.4mm')).toBe(false);
    expect(lib.get('shop-trotec-horween-2.4mm')).toBeUndefined();

    // Validation guards
    expect(() => computeKerfFromCoupon(49.8, 50.0)).toThrow(RangeError);
    expect(() => computeKerfFromCoupon(0, 50.0)).toThrow(RangeError);
    expect(() =>
      lib.upsert({
        id: 'bad',
        machine: 'M',
        material: 'L',
        thicknessMm: -1,
        powerSpeedLabel: 'P',
        kerfWidthMm: 0.1,
        source: 'shop_measured',
      }),
    ).toThrow(RangeError);
  });

  it('X-08 laser kerf compensation on 50 x 30 mm plate + 10 mm hole at 0.20 mm kerf within +/-1e-4 mm and emits KERF_FEATURE_COLLAPSED', () => {
    const kernel = createClipper2PolygonKernel();

    const plate = rectContour('plate-outer', 0, 0, 50, 30, 'outer', 0);
    const roundHole: Contour2D = {
      id: 'center-hole',
      role: 'hole',
      closed: true,
      nestingDepth: 1,
      parentContourId: 'plate-outer',
      curves: [{ kind: 'circle', center: [25, 15], radius: 5.0 }],
    };
    const rectSlot = rectContour('rect-hole', 5, 10, 10, 6, 'hole', 1);
    const stitchLine: Contour2D = {
      id: 'stitch-open',
      role: 'open',
      closed: false,
      nestingDepth: 0,
      curves: [{ kind: 'line', start: [3, 3], end: [47, 3] }],
    };

    const doc: Export2DDocument = {
      name: 'x08-plate',
      precisionProfile: 'machining',
      units: 'mm',
      bounds: { min: [0, 0], max: [50, 30] },
      layers: [
        { operation: 'cut', name: 'CUT', contours: [plate, roundHole, rectSlot] },
        { operation: 'stitch', name: 'STITCH', contours: [stitchLine] },
      ],
    };

    const result = applyKerfCompensation(
      doc,
      { kerfWidthMm: 0.2, joinMode: 'miter', miterLimit: 4.0 },
      kernel,
    );

    expect(result.diagnostics).toEqual([]);

    const cutLayer = result.doc.layers.find((l) => l.operation === 'cut')!;
    const outPlate = cutLayer.contours.find((c) => c.id === 'plate-outer')!;
    const outHole = cutLayer.contours.find((c) => c.id === 'center-hole')!;
    const outRectHole = cutLayer.contours.find((c) => c.id === 'rect-hole')!;

    // Outer 50 x 30 mm plate grows outward by +0.10 mm per side -> 50.20 x 30.20 mm
    const plateBounds = computeDocumentBounds([
      { operation: 'cut', name: 'CUT', contours: [outPlate] },
    ]);
    expect(Math.abs(plateBounds.min[0] - -0.1)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(plateBounds.max[0] - 50.1)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(plateBounds.min[1] - -0.1)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(plateBounds.max[1] - 30.1)).toBeLessThanOrEqual(1e-4);

    // 10 mm circular hole shrinks inward by -0.10 mm radius -> diameter 9.80 mm (radius 4.90 mm)
    expect(outHole.curves).toHaveLength(1);
    const holeCircle = outHole.curves[0]!;
    expect(holeCircle.kind).toBe('circle');
    if (holeCircle.kind === 'circle') {
      expect(Math.abs(holeCircle.radius * 2 - 9.8)).toBeLessThanOrEqual(1e-4);
    }

    // 10 x 6 mm rectangular hole shrinks inward by -0.10 mm per side -> 9.80 x 5.80 mm
    const rectHoleBounds = computeDocumentBounds([
      { operation: 'cut', name: 'CUT', contours: [outRectHole] },
    ]);
    expect(Math.abs(rectHoleBounds.max[0] - rectHoleBounds.min[0] - 9.8)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(rectHoleBounds.max[1] - rectHoleBounds.min[1] - 5.8)).toBeLessThanOrEqual(1e-4);

    // Non-cut stitch layer remains strictly untouched (0 offset)
    const stitchLayer = result.doc.layers.find((l) => l.operation === 'stitch')!;
    expect(stitchLayer.contours).toEqual([stitchLine]);

    // Collapse trap: 0.15 mm circular hole & 0.15 mm slot hole under 0.20 mm kerf MUST emit KERF_FEATURE_COLLAPSED
    const microHole: Contour2D = {
      id: 'micro-pinhole',
      role: 'hole',
      closed: true,
      nestingDepth: 1,
      curves: [{ kind: 'circle', center: [10, 10], radius: 0.075 }],
    };
    const narrowSlot = rectContour('narrow-slot', 20, 10, 5, 0.15, 'hole', 1);
    const collapseDoc: Export2DDocument = {
      name: 'x08-collapse',
      precisionProfile: 'machining',
      units: 'mm',
      bounds: { min: [0, 0], max: [50, 30] },
      layers: [{ operation: 'cut', name: 'CUT', contours: [plate, microHole, narrowSlot] }],
    };

    const collapseRes = applyKerfCompensation(collapseDoc, { kerfWidthMm: 0.2 }, kernel);
    const collapsedIds = collapseRes.diagnostics
      .filter((d) => d.code === 'KERF_FEATURE_COLLAPSED')
      .map((d) => d.contourId);
    expect(collapsedIds).toEqual(['micro-pinhole', 'narrow-slot']);
    expect(collapseRes.doc.layers[0]!.contours.map((c) => c.id)).toEqual(['plate-outer']);
  });
});
