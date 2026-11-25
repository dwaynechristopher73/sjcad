import { describe, expect, it } from 'vitest';
import {
  applyKerfCompensation,
  auditDxf,
  computeCurveLength,
  createClipper2PolygonKernel,
  discretizeCurve,
  ensurePolygonWinding,
  evaluateBSpline,
  exportClickerDie,
  exportToDxf,
  exportToSvg,
  exportTiled2D,
  getPaletteHex,
  isContourClosed,
  reverseCurve,
  signedContourArea,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
} from '../../src/2d/index.js';

describe('2D Interchange Edge Cases, Rational NURBS & Negative Controls', () => {
  it('covers Polygon2DKernel boolean ops, minkowskiSum, join/end modes, and pointInPolygon states', () => {
    const k = createClipper2PolygonKernel();
    const sqA = [
      [0, 0],
      [20, 0],
      [20, 20],
      [0, 20],
    ] as const;
    const sqB = [
      [10, 0],
      [30, 0],
      [30, 20],
      [10, 20],
    ] as const;

    expect(k.booleanOp('union', [sqA], [sqB], 'non-zero')).toHaveLength(1);
    expect(k.booleanOp('difference', [sqA], [sqB], 'even-odd')).toHaveLength(1);
    expect(k.booleanOp('xor', [sqA], [sqB], 'positive').length).toBeGreaterThanOrEqual(2);
    expect(k.booleanOp('intersection', [sqA], [sqB], 'negative')).toEqual([]);
    expect(k.booleanOp('union', [], [])).toEqual([]);

    // Offset modes: delta=0, bevel, square, round, joined, butt, empty
    expect(k.offset([], 0.1).paths).toEqual([]);
    expect(k.offset([sqA], 0).paths).toHaveLength(1);
    expect(k.offset([sqA], 1, { joinType: 'bevel', endType: 'polygon' }).paths).toHaveLength(1);
    expect(k.offset([sqA], 1, { joinType: 'square', endType: 'joined' }).paths.length).toBeGreaterThanOrEqual(1);
    expect(k.offset([sqA], 1, { joinType: 'round', endType: 'butt' }).paths).toHaveLength(1);
    expect(k.offset([sqA], 1, { joinType: 'round', endType: 'square' }).paths).toHaveLength(1);
    expect(k.offset([sqA], 1, { joinType: 'round', endType: 'round' }).paths).toHaveLength(1);

    // Minkowski sum of two 10x10 squares => 20x20 square
    const unitSq = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ] as const;
    const sum = k.minkowskiSum(unitSq, unitSq, true);
    expect(sum.length).toBeGreaterThanOrEqual(1);
    expect(k.minkowskiSum([], unitSq)).toEqual([]);
    expect(k.minkowskiDiff([], unitSq)).toEqual([]);
    expect(k.rectClip({ min: [0, 0], max: [10, 10] }, [])).toEqual([]);

    // pointInPolygon inside / on / outside
    expect(k.pointInPolygon([10, 10], sqA)).toBe('inside');
    expect(k.pointInPolygon([0, 10], sqA)).toBe('on');
    expect(k.pointInPolygon([50, 50], sqA)).toBe('outside');
    expect(k.pointInPolygon([0, 0], [[0, 0]])).toBe('outside');

    // Winding helper
    expect(ensurePolygonWinding(sqA, true)).toHaveLength(4);
    expect(ensurePolygonWinding(sqA, false)).toHaveLength(4);
  });

  it('evaluates rational NURBS quarter circle, curve reversals, lengths, and closed checks accurately', () => {
    // Exact rational degree-2 NURBS representation of a unit quarter circle (r = 10)
    const r = 10;
    const w = Math.SQRT1_2;
    const nurbsQuarter: Extract<Curve2D, { readonly kind: 'bspline' }> = {
      kind: 'bspline',
      degree: 2,
      poles: [
        [r, 0],
        [r, r],
        [0, r],
      ],
      weights: [1, w, 1],
      knots: [0, 1],
      multiplicities: [3, 3],
      periodic: false,
    };

    const mid = evaluateBSpline(nurbsQuarter, 0.5);
    expect(Math.hypot(mid[0], mid[1])).toBeCloseTo(r, 9);
    expect(computeCurveLength(nurbsQuarter, 1e-4)).toBeCloseTo((Math.PI * r) / 2, 2);

    const revNurbs = reverseCurve(nurbsQuarter);
    expect(revNurbs.kind).toBe('bspline');

    const cubic: Extract<Curve2D, { readonly kind: 'cubic-bezier' }> = {
      kind: 'cubic-bezier',
      p0: [0, 0],
      p1: [5, 10],
      p2: [15, 10],
      p3: [20, 0],
    };
    expect(reverseCurve(cubic).kind).toBe('cubic-bezier');
    expect(computeCurveLength(cubic, 1e-3)).toBeGreaterThan(20);

    const poly: Extract<Curve2D, { readonly kind: 'polyline' }> = {
      kind: 'polyline',
      points: [
        [0, 0],
        [10, 0],
        [10, 10],
      ],
      closed: true,
    };
    expect(reverseCurve(poly).kind).toBe('polyline');
    expect(discretizeCurve(poly, 0.01)).toHaveLength(4);
    expect(computeCurveLength(poly)).toBeCloseTo(20 + 10 * Math.SQRT2, 6);

    const circleContour: Contour2D = {
      id: 'c1',
      role: 'outer',
      closed: true,
      nestingDepth: 0,
      curves: [{ kind: 'circle', center: [0, 0], radius: 5 }],
    };
    expect(isContourClosed(circleContour)).toBe(true);
    expect(signedContourArea(circleContour)).toBeCloseTo(Math.PI * 25, 6);
    expect(reverseCurve(circleContour.curves[0]!).kind).toBe('circle');
  });

  it('detects narrow concave notch kerf collapse, degenerate contours, SVG presets, and DXF audit negatives', () => {
    // Outer contour with a narrow 0.15 mm deep concave slot that bridges/collapses under 0.20 mm kerf
    const notchedOuter: Contour2D = {
      id: 'notched-part',
      role: 'outer',
      closed: true,
      nestingDepth: 0,
      curves: [
        { kind: 'line', start: [0, 0], end: [20, 0] },
        { kind: 'line', start: [20, 0], end: [20, 20] },
        { kind: 'line', start: [20, 20], end: [10.075, 20] },
        { kind: 'line', start: [10.075, 20], end: [10.075, 10] },
        { kind: 'line', start: [10.075, 10], end: [9.925, 10] },
        { kind: 'line', start: [9.925, 10], end: [9.925, 20] },
        { kind: 'line', start: [9.925, 20], end: [0, 20] },
        { kind: 'line', start: [0, 20], end: [0, 0] },
      ],
    };

    const doc: Export2DDocument = {
      name: 'notch-test',
      precisionProfile: 'machining',
      units: 'mm',
      bounds: { min: [0, 0], max: [20, 20] },
      layers: [
        {
          operation: 'cut',
          name: 'CUT',
          contours: [
            notchedOuter,
            { id: 'empty-c', role: 'open', closed: false, nestingDepth: 0, curves: [] },
          ],
        },
        {
          operation: 'score',
          name: 'SCORE',
          contours: [
            {
              id: 'full-arc',
              role: 'open',
              closed: false,
              nestingDepth: 0,
              curves: [{ kind: 'arc', center: [10, 10], radius: 4, startAngle: 0, sweepAngle: 2 * Math.PI }],
            },
          ],
        },
      ],
    };

    const kerfZero = applyKerfCompensation(doc, { kerfWidthMm: 0 });
    expect(kerfZero.diagnostics).toEqual([]);

    const kerfRes = applyKerfCompensation(doc, { kerfWidthMm: 0.2, joinMode: 'miter' });
    expect(kerfRes.diagnostics.some((d) => d.code === 'KERF_FEATURE_COLLAPSED')).toBe(true);

    // SVG presets & degenerate handling
    expect(getPaletteHex('cut', 'rdworks-default')).toBe('#000000');
    const trotecSvg = exportToSvg(doc, { palette: 'trotec-epilog', includeConstruction: false });
    expect(trotecSvg.content).toContain('stroke="#FF0000"');
    expect(trotecSvg.diagnostics.some((d) => d.code === 'DEGENERATE_CURVE_SKIPPED')).toBe(true);

    // DXF polyline lowering & exploded entities (preferLwPolyline: false)
    const dxfExploded = exportToDxf(doc, {
      version: 'AC1015',
      splineMode: 'polyline',
      preferLwPolyline: false,
    });
    expect(auditDxf(dxfExploded.content).ok).toBe(true);

    // DXF audit negative controls: detect invalid R12 handles/LWPOLYLINE and missing EOF
    const badR12 = [
      '0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '0', 'ENDSEC',
      '0', 'SECTION', '2', 'ENTITIES',
      '0', 'LWPOLYLINE', '5', '1A', '100', 'AcDbEntity', '8', '0', '90', '2', '10', '0', '20', '0',
      '0', 'ENDSEC',
    ].join('\n');
    const badAudit = auditDxf(badR12);
    expect(badAudit.ok).toBe(false);
    expect(badAudit.errors.length).toBeGreaterThanOrEqual(4);

    // Clicker-die with zero cutting contours fails cleanly
    const emptyDie = exportClickerDie({
      name: 'empty',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [10, 10] },
      layers: [],
    });
    expect(emptyDie.ok).toBe(false);

    // Tiled export invalid bed validation
    expect(() => exportTiled2D(doc, { bedWidthMm: 10, bedHeightMm: 10, overlapMm: 20 })).toThrow(
      RangeError,
    );
  });
});
