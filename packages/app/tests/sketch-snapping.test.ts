import { describe, expect, it } from 'vitest';
import type { SketchEntity, SketchPointEntity } from '@sjcad/kernel';
import { computeAdaptiveGridStepMm, resolveSketchSnap } from '../src/sketch/sketch-snapping.js';

function pt(id: string, x: number, y: number, construction = false): SketchPointEntity {
  return { id, kind: 'point', x, y, construction };
}

describe('computeAdaptiveGridStepMm', () => {
  it('selects 1-2-5-10 nice grid steps in mm and sets majorStepMm = 5 * minorStepMm', () => {
    // rawStep = mmPerPx * 36
    // norm <= 1.5 -> 1: mmPerPx = 0.03 => raw = 1.08 => minor = 1
    expect(computeAdaptiveGridStepMm(0.03, 'mm')).toEqual({ minorStepMm: 1, majorStepMm: 5 });
    // 1.5 < norm <= 3.5 -> 2: mmPerPx = 0.06 => raw = 2.16 => minor = 2
    expect(computeAdaptiveGridStepMm(0.06, 'mm')).toEqual({ minorStepMm: 2, majorStepMm: 10 });
    // 3.5 < norm <= 7.5 -> 5: mmPerPx = 0.15 => raw = 5.4 => minor = 5
    expect(computeAdaptiveGridStepMm(0.15, 'mm')).toEqual({ minorStepMm: 5, majorStepMm: 25 });
    // norm > 7.5 -> 10: mmPerPx = 0.25 => raw = 9.0 => minor = 10
    expect(computeAdaptiveGridStepMm(0.25, 'mm')).toEqual({ minorStepMm: 10, majorStepMm: 50 });
  });

  it('adapts 1-2-5 steps cleanly to um and in display units', () => {
    // um: mmPerPx = 0.001 => 0.036 mm = 36 um => norm = 3.6 => nice = 5 => 50 um = 0.05 mm
    const umStep = computeAdaptiveGridStepMm(0.001, 'um');
    expect(umStep.minorStepMm).toBeCloseTo(0.05, 9);
    expect(umStep.majorStepMm).toBeCloseTo(0.25, 9);

    // in: mmPerPx = 0.5 => 18 mm = 0.70866 in => exp = -1, norm = 7.0866 => nice = 5 => 0.5 in = 12.7 mm
    const inStep = computeAdaptiveGridStepMm(0.5, 'in');
    expect(inStep.minorStepMm).toBeCloseTo(12.7, 9);
    expect(inStep.majorStepMm).toBeCloseTo(63.5, 9);
  });

  it('falls back to mmPerPx = 0.25 for non-finite, zero, or negative inputs', () => {
    const fallback = computeAdaptiveGridStepMm(0.25, 'mm');
    expect(computeAdaptiveGridStepMm(Number.NaN, 'mm')).toEqual(fallback);
    expect(computeAdaptiveGridStepMm(Number.POSITIVE_INFINITY, 'mm')).toEqual(fallback);
    expect(computeAdaptiveGridStepMm(0, 'mm')).toEqual(fallback);
    expect(computeAdaptiveGridStepMm(-1, 'mm')).toEqual(fallback);
    expect(computeAdaptiveGridStepMm(1e-12, 'mm')).toEqual(fallback);
  });
});

describe('resolveSketchSnap', () => {
  it('returns kind=none with raw coordinates when suppressSnap is true', () => {
    const entities: readonly SketchEntity[] = [pt('p0', 0, 0), pt('p1', 10, 10)];
    const res = resolveSketchSnap(0.1, -0.2, {
      entities,
      mmPerPx: 1,
      displayUnit: 'mm',
      suppressSnap: true,
      anchorPoint: [10, 10],
    });
    expect(res).toEqual({ x: 0.1, y: -0.2, kind: 'none', label: '' });
  });

  it('falls back to mmPerPx = 0.25 when options.mmPerPx is invalid', () => {
    // Fallback origin radius = 10 * 0.25 = 2.5 mm
    const inside = resolveSketchSnap(2.0, 0, {
      entities: [],
      mmPerPx: Number.NaN,
      displayUnit: 'mm',
      suppressSnap: false,
    });
    expect(inside.kind).toBe('origin');

    const outside = resolveSketchSnap(3.0, 0, {
      entities: [],
      mmPerPx: -5,
      displayUnit: 'mm',
      suppressSnap: false,
      gridSnapEnabled: false,
    });
    expect(outside.kind).toBe('none');
  });

  describe('Priority 1: Origin (0, 0)', () => {
    it('scales snap radius with mmPerPx (10 px) and snaps to origin when no point exists there', () => {
      const zoomedIn = resolveSketchSnap(0.95, 0, {
        entities: [],
        mmPerPx: 0.1, // radius = 1.0 mm
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(zoomedIn).toEqual({ x: 0, y: 0, kind: 'origin', label: 'Origin (0, 0)' });

      const outsideZoomedIn = resolveSketchSnap(1.05, 0, {
        entities: [],
        mmPerPx: 0.1,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(outsideZoomedIn.kind).toBe('none');

      const zoomedOut = resolveSketchSnap(18, 0, {
        entities: [],
        mmPerPx: 2.0, // radius = 20 mm
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(zoomedOut.kind).toBe('origin');
    });

    it('reuses an existing non-excluded point at the origin and ignores an excluded one', () => {
      const entities: readonly SketchEntity[] = [pt('p-origin', 1e-5, -1e-5)];

      const reused = resolveSketchSnap(1, 1, {
        entities,
        mmPerPx: 0.5,
        displayUnit: 'mm',
        suppressSnap: false,
      });
      expect(reused).toEqual({
        x: 1e-5,
        y: -1e-5,
        kind: 'point',
        label: 'Origin (0, 0)',
        targetPointId: 'p-origin',
      });

      const excluded = resolveSketchSnap(1, 1, {
        entities,
        mmPerPx: 0.5,
        displayUnit: 'mm',
        suppressSnap: false,
        excludePointIds: new Set(['p-origin']),
      });
      expect(excluded).toEqual({ x: 0, y: 0, kind: 'origin', label: 'Origin (0, 0)' });
    });

    it('prioritizes origin over a closer non-origin existing point when both are within 10 px', () => {
      const entities: readonly SketchEntity[] = [pt('p-near', 2, 0)];
      const res = resolveSketchSnap(2.1, 0, {
        entities,
        mmPerPx: 0.5, // origin radius = 5 mm
        displayUnit: 'mm',
        suppressSnap: false,
      });
      expect(res.kind).toBe('origin');
      expect(res.x).toBe(0);
      expect(res.y).toBe(0);
    });
  });

  describe('Priority 2: Existing Point', () => {
    it('selects the closest non-excluded point within 10 px and beats midpoint/onCurve/grid', () => {
      const entities: readonly SketchEntity[] = [
        pt('p1', 20, 20),
        pt('p2', 24, 20),
        pt('p3', 26, 20),
        { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p3', construction: false },
      ];

      // Midpoint of l1 is (23, 20), p2 is at (24, 20). Cursor at (23.2, 20) is closer to midpoint,
      // yet Priority 2 (Point) still beats Priority 3 (Midpoint) within 10 px!
      const res = resolveSketchSnap(23.2, 20, {
        entities,
        mmPerPx: 0.25, // point radius = 2.5 mm, mid radius = 2.0 mm
        displayUnit: 'mm',
        suppressSnap: false,
      });
      expect(res).toEqual({
        x: 24,
        y: 20,
        kind: 'point',
        label: 'Point',
        targetPointId: 'p2',
      });

      // Excluding p2 drops to p3? dist(23.2, 26) = 2.8 > 2.5, dist(23.2, 20) = 3.2 > 2.5 -> midpoint!
      const resExcluded = resolveSketchSnap(23.2, 20, {
        entities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        excludePointIds: new Set(['p2']),
      });
      expect(resExcluded).toEqual({
        x: 23,
        y: 20,
        kind: 'midpoint',
        label: 'Midpoint',
        targetEntityId: 'l1',
      });
    });
  });

  describe('Priority 3: Line Midpoint', () => {
    it('picks the closest line midpoint within 8 px and skips lines with missing or excluded endpoints', () => {
      const entities: readonly SketchEntity[] = [
        pt('a1', 20, 10),
        pt('a2', 40, 10), // midpoint (30, 10)
        pt('b1', 20, 12),
        pt('b2', 40, 12), // midpoint (30, 12)
        { id: 'line-a', kind: 'line', startPointId: 'a1', endPointId: 'a2', construction: false },
        { id: 'line-b', kind: 'line', startPointId: 'b1', endPointId: 'b2', construction: false },
        { id: 'line-dangling', kind: 'line', startPointId: 'missing', endPointId: 'a2', construction: false },
      ];

      const res = resolveSketchSnap(30.2, 11.4, {
        entities,
        mmPerPx: 0.5, // midpoint radius = 4 mm
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(res).toEqual({
        x: 30,
        y: 12,
        kind: 'midpoint',
        label: 'Midpoint',
        targetEntityId: 'line-b',
      });

      // Excluding b1 skips line-b and falls back to line-a
      const resExcl = resolveSketchSnap(30.2, 11.4, {
        entities,
        mmPerPx: 0.5,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        excludePointIds: new Set(['b1']),
      });
      expect(resExcl.kind).toBe('midpoint');
      expect(resExcl.targetEntityId).toBe('line-a');
    });
  });

  describe('Priority 4: On-Curve (Line / Circle / Arc)', () => {
    it('projects onto interior of a line segment (0.02 < t < 0.98) and ignores endpoints or degenerate lines', () => {
      const entities: readonly SketchEntity[] = [
        pt('p1', 20, 20),
        pt('p2', 60, 20),
        pt('p-zero-a', 20, 20),
        pt('p-zero-b', 20, 20),
        { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
        { id: 'l-zero', kind: 'line', startPointId: 'p-zero-a', endPointId: 'p-zero-b', construction: false },
        { id: 'l-dangling', kind: 'line', startPointId: 'p1', endPointId: 'nope', construction: false },
      ];

      // t = 0.25 -> (30, 20), cursor at (30, 21.5) within 8*0.25 = 2 mm, far from midpoint (40, 20)
      const onLine = resolveSketchSnap(30, 21.5, {
        entities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(onLine.kind).toBe('onCurve');
      expect(onLine.label).toBe('On Line');
      expect(onLine.targetEntityId).toBe('l1');
      expect(onLine.x).toBeCloseTo(30, 9);
      expect(onLine.y).toBeCloseTo(20, 9);

      // Near t <= 0.02 (x = 20.5 => t = 0.0125), exclude endpoints so point snap doesn't catch it
      const nearEnd = resolveSketchSnap(20.5, 20.5, {
        entities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        excludePointIds: new Set(['p1', 'p-zero-a', 'p-zero-b']),
      });
      expect(nearEnd.kind).toBe('none');

      // Also test t <= 0.02 without excluding l1 endpoints by placing cursor outside point radius?
      // Point radius = 10*0.05 = 0.5, curve radius = 8*0.05 = 0.4; at t = 0.01 on length-100 line, x = 21, dist to p1 = 1 > 0.5
      const longLine: readonly SketchEntity[] = [
        pt('lp1', 20, 20),
        pt('lp2', 120, 20),
        { id: 'll', kind: 'line', startPointId: 'lp1', endPointId: 'lp2', construction: false },
      ];
      const tooCloseToStart = resolveSketchSnap(21, 20.1, {
        entities: longLine,
        mmPerPx: 0.05, // pointRadius = 0.5, curveRadius = 0.4
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(tooCloseToStart.kind).toBe('none');
    });

    it('projects radially onto a circle and skips invalid/excluded/center-coincident cases', () => {
      const entities: readonly SketchEntity[] = [
        pt('c1', 50, 50),
        pt('c-zero', 90, 90),
        { id: 'circ1', kind: 'circle', centerPointId: 'c1', radius: 10, construction: false },
        { id: 'circ-zero', kind: 'circle', centerPointId: 'c-zero', radius: 0, construction: false },
        { id: 'circ-missing', kind: 'circle', centerPointId: 'missing', radius: 10, construction: false },
      ];

      // Cursor at (50 + 11, 50) -> radialDist = 11, d = 1 <= 8*0.25 = 2
      const onCirc = resolveSketchSnap(61, 50, {
        entities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(onCirc.kind).toBe('onCurve');
      expect(onCirc.label).toBe('On Circle');
      expect(onCirc.targetEntityId).toBe('circ1');
      expect(onCirc.x).toBeCloseTo(60, 9);
      expect(onCirc.y).toBeCloseTo(50, 9);

      // Excluded center skips circle
      const exclCirc = resolveSketchSnap(61, 50, {
        entities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        excludePointIds: new Set(['c1']),
      });
      expect(exclCirc.kind).toBe('none');

      // Cursor at exact circle center (with center point excluded) skips radialDist <= 1e-9
      const atCenter = resolveSketchSnap(50, 50, {
        entities: [
          pt('c2', 50, 50),
          { id: 'circ2', kind: 'circle', centerPointId: 'c2', radius: 0.5, construction: false },
        ],
        mmPerPx: 0.25, // curveRadius = 2.0 > 0.5
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        excludePointIds: new Set(['c2']),
      });
      expect(atCenter.kind).toBe('none');
    });

    it('projects onto CCW and CW arcs (including ±pi angle wrap-around) and ignores out-of-sweep angles', () => {
      // CCW arc wrapping across ±pi: center (50, 50), radius 10, start 135°, end -135°
      const r = 10;
      const d45 = r * Math.SQRT1_2;
      const ccwEntities: readonly SketchEntity[] = [
        pt('c', 50, 50),
        pt('s', 50 - d45, 50 + d45), // 135 deg
        pt('e', 50 - d45, 50 - d45), // -135 deg
        {
          id: 'arc-ccw',
          kind: 'arc',
          centerPointId: 'c',
          startPointId: 's',
          endPointId: 'e',
          radius: r,
          ccw: true,
          construction: false,
        },
        {
          id: 'arc-dangling',
          kind: 'arc',
          centerPointId: 'c',
          startPointId: 's',
          endPointId: 'missing',
          radius: r,
          ccw: true,
          construction: false,
        },
      ];

      // Angle 180 deg = (-10, 0) offset -> (39.5, 50) is ON the CCW wrap-around arc
      const onCcw = resolveSketchSnap(39.5, 50, {
        entities: ccwEntities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(onCcw.kind).toBe('onCurve');
      expect(onCcw.label).toBe('On Arc');
      expect(onCcw.targetEntityId).toBe('arc-ccw');
      expect(onCcw.x).toBeCloseTo(40, 9);
      expect(onCcw.y).toBeCloseTo(50, 9);

      // Angle 0 deg -> (60.5, 50) is OUTSIDE the CCW arc
      const offCcw = resolveSketchSnap(60.5, 50, {
        entities: ccwEntities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(offCcw.kind).toBe('none');

      // Excluded arc point skips arc
      const exclArc = resolveSketchSnap(39.5, 50, {
        entities: ccwEntities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        excludePointIds: new Set(['e']),
      });
      expect(exclArc.kind).toBe('none');

      // CW arc from 90° to 0° (first quadrant)
      const cwEntities: readonly SketchEntity[] = [
        pt('c', 50, 50),
        pt('s', 50, 60), // 90 deg
        pt('e', 60, 50), // 0 deg
        {
          id: 'arc-cw',
          kind: 'arc',
          centerPointId: 'c',
          startPointId: 's',
          endPointId: 'e',
          radius: 10,
          ccw: false,
          construction: false,
        },
      ];

      // 45° is inside CW [90° -> 0°]
      const onCw = resolveSketchSnap(50 + d45 + 0.5, 50 + d45 + 0.5, {
        entities: cwEntities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(onCw.kind).toBe('onCurve');
      expect(onCw.targetEntityId).toBe('arc-cw');

      // 225° is outside CW [90° -> 0°]
      const offCw = resolveSketchSnap(50 - d45, 50 - d45, {
        entities: cwEntities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(offCw.kind).toBe('none');
    });

    it('picks the closest curve among competing line and circle candidates', () => {
      const entities: readonly SketchEntity[] = [
        pt('p1', 40, 60),
        pt('p2', 80, 60), // line at y = 60
        pt('c1', 50, 50),
        { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
        { id: 'circ1', kind: 'circle', centerPointId: 'c1', radius: 10.6, construction: false }, // top of circle at (50, 60.6)
      ];

      // Cursor at (50, 60.5): 0.1 mm from circle vs 0.5 mm from line
      const res = resolveSketchSnap(50, 60.5, {
        entities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(res.kind).toBe('onCurve');
      expect(res.targetEntityId).toBe('circ1');
    });
  });

  describe('Priority 5: H / V / Perpendicular / Tangent Alignment', () => {
    it('snaps horizontal and vertical within ±3.5 deg when dist > 4 px, and ignores close or steeper angles', () => {
      // dist <= 4 * mmPerPx (4 * 0.25 = 1.0 mm) -> no alignment
      const tooClose = resolveSketchSnap(20.8, 20.01, {
        entities: [],
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        anchorPoint: [20, 20],
      });
      expect(tooClose.kind).toBe('none');

      // Horizontal: 2° above horizontal from (20, 20), dx = 20, dy = 20 * tan(2°) ≈ 0.698
      const horiz = resolveSketchSnap(40, 20.6, {
        entities: [],
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        anchorPoint: [20, 20],
      });
      expect(horiz).toEqual({
        x: 40,
        y: 20,
        kind: 'horizontal',
        label: 'Horizontal (H)',
        guideStart: [20, 20],
      });

      // Vertical: 2° off vertical from (20, 20)
      const vert = resolveSketchSnap(20.6, 40, {
        entities: [],
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        anchorPoint: [20, 20],
      });
      expect(vert).toEqual({
        x: 20,
        y: 40,
        kind: 'vertical',
        label: 'Vertical (V)',
        guideStart: [20, 20],
      });

      // 5° off horizontal -> outside ±3.5° tolerance -> no snap
      const steep = resolveSketchSnap(40, 20 + 20 * Math.tan((5 * Math.PI) / 180), {
        entities: [],
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        anchorPoint: [20, 20],
      });
      expect(steep.kind).toBe('none');
    });

    it('snaps perpendicular to a diagonal previousLine and skips zero-length previousLine.dir', () => {
      // Previous line goes at +45 deg (dir = [10, 10]), perpendicular is (-1, 1) / sqrt(2)
      const perp = resolveSketchSnap(20 - 10, 20 + 10.3, {
        entities: [],
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        anchorPoint: [20, 20],
        previousLine: { id: 'line-prev', dir: [10, 10] },
      });
      expect(perp.kind).toBe('perpendicular');
      expect(perp.label).toBe('Perpendicular (⊥)');
      expect(perp.targetEntityId).toBe('line-prev');
      expect(perp.guideStart).toEqual([20, 20]);
      // Projection onto (-1, 1) satisfies (x - 20) + (y - 20) == 0
      expect((perp.x - 20) + (perp.y - 20)).toBeCloseTo(0, 9);

      // Zero-length dir is safely skipped
      const zeroDir = resolveSketchSnap(10, 30.3, {
        entities: [],
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        anchorPoint: [20, 20],
        previousLine: { id: 'line-zero', dir: [0, 0] },
      });
      expect(zeroDir.kind).toBe('none');
    });

    it('snaps tangent to an arc sharing startPointId (at start or end) and skips invalid/unrelated arcs', () => {
      // Arc centered at (20, 20), radius 10; endpoint at 45° = (20 + 7.071, 20 + 7.071)
      // Radius vector = (1, 1)/sqrt(2), tangent vector = (-1, 1)/sqrt(2)
      const d = 10 * Math.SQRT1_2;
      const ax = 20 + d;
      const ay = 20 + d;

      const entities: readonly SketchEntity[] = [
        pt('c', 20, 20),
        pt('s', 30, 20),
        pt('e', ax, ay),
        pt('other', 80, 80),
        pt('c-degen', ax, ay),
        {
          id: 'arc-unrelated',
          kind: 'arc',
          centerPointId: 'c',
          startPointId: 's',
          endPointId: 'other',
          radius: 10,
          ccw: true,
          construction: false,
        },
        {
          id: 'arc-missing-center',
          kind: 'arc',
          centerPointId: 'missing',
          startPointId: 'e',
          endPointId: 's',
          radius: 10,
          ccw: true,
          construction: false,
        },
        {
          id: 'arc-degen-radius',
          kind: 'arc',
          centerPointId: 'c-degen',
          startPointId: 'e',
          endPointId: 's',
          radius: 10,
          ccw: true,
          construction: false,
        },
        {
          id: 'arc-main',
          kind: 'arc',
          centerPointId: 'c',
          startPointId: 's',
          endPointId: 'e',
          radius: 10,
          ccw: true,
          construction: false,
        },
      ];

      // Move roughly along tangent (-1, 1) from anchor (ax, ay)
      const tan = resolveSketchSnap(ax - 10, ay + 10.2, {
        entities,
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
        anchorPoint: [ax, ay],
        startPointId: 'e',
      });
      expect(tan.kind).toBe('tangent');
      expect(tan.label).toBe('Tangent (T)');
      expect(tan.targetEntityId).toBe('arc-main');
      expect(tan.guideStart).toEqual([ax, ay]);
      // Tangent vector is perpendicular to radius (1, 1), so (x - ax) + (y - ay) == 0
      expect((tan.x - ax) + (tan.y - ay)).toBeCloseTo(0, 9);
    });
  });

  describe('Priority 6: Adaptive 1-2-5 Grid & No-Snap Fallback', () => {
    it('snaps to adaptive grid intersections within 6 px and normalizes -0 to +0', () => {
      // mmPerPx = 0.25 -> minorStepMm = 10, grid snap radius = 6 * 0.25 = 1.5 mm
      const gridSnap = resolveSketchSnap(-0.01, 20.5, {
        entities: [],
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
      });
      expect(gridSnap).toEqual({ x: 0, y: 20, kind: 'grid', label: 'Grid' });
      expect(Object.is(gridSnap.x, 0)).toBe(true);
      expect(Object.is(gridSnap.y, 20)).toBe(true);

      // Outside 6 * 0.25 = 1.5 mm from (20, 20) -> no snap
      const miss = resolveSketchSnap(22.0, 22.0, {
        entities: [],
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
      });
      expect(miss).toEqual({ x: 22.0, y: 22.0, kind: 'none', label: '' });

      // gridSnapEnabled = false disables grid snapping even right on an intersection
      const disabled = resolveSketchSnap(20.1, 20.1, {
        entities: [],
        mmPerPx: 0.25,
        displayUnit: 'mm',
        suppressSnap: false,
        gridSnapEnabled: false,
      });
      expect(disabled).toEqual({ x: 20.1, y: 20.1, kind: 'none', label: '' });
    });
  });
});
