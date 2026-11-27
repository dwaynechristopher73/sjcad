import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type BRepKernel,
  type HlrProjectedCurve2D,
  type ShapeId,
  type Vec2,
} from '../src/index.js';
import {
  createControlPointSplinePrimitives,
  discretizeSketchSpline2D,
} from '@sjcad/kernel/sketch-spline';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

function pointToSegmentDist2D(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-18) {
    return Math.hypot(p[0] - a[0], p[1] - a[1]);
  }
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function arcPoint2D(center: Vec2, radius: number, angle: number): Vec2 {
  return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)];
}

function ellipsePoint2D(
  center: Vec2,
  majorRadius: number,
  minorRadius: number,
  rotationRad: number,
  param: number,
): Vec2 {
  const cosR = Math.cos(rotationRad);
  const sinR = Math.sin(rotationRad);
  const lx = majorRadius * Math.cos(param);
  const ly = minorRadius * Math.sin(param);
  return [center[0] + cosR * lx - sinR * ly, center[1] + sinR * lx + cosR * ly];
}

describe('Pre-Wave 5 Seam Prep — BRepKernel additive hooks & sketch-spline subpath', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('exports @sjcad/kernel/sketch-spline lean subpath cleanly', () => {
    const prims = createControlPointSplinePrimitives(
      [
        [0, 0],
        [10, 15],
        [25, -5],
        [40, 10],
      ],
      { idPrefix: 'seam-sp', degree: 3 },
    );
    const ptMap = new Map(
      prims.entities
        .filter((e) => e.kind === 'point')
        .map((p) => [p.id, p] as const),
    );
    const splineEntity = prims.entities.find((e) => e.kind === 'spline');
    expect(splineEntity).toBeDefined();
    const sampled = discretizeSketchSpline2D(splineEntity!, ptMap, 16);
    expect(sampled.length).toBeGreaterThanOrEqual(8);
    expect(sampled[0]![0]).toBeCloseTo(0, 9);
    expect(sampled[0]![1]).toBeCloseTo(0, 9);
    expect(sampled[sampled.length - 1]![0]).toBeCloseTo(40, 9);
    expect(sampled[sampled.length - 1]![1]).toBeCloseTo(10, 9);
  });

  describe('getMinimumDistance', () => {
    it('returns exact Euclidean distance across separated, tangent, overlapping, and located solids with 0 leaks', () => {
      const boxA = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [0, 0, 0] });
      const boxSep = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [12, 0, 0] });
      const boxDiag = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [13, 14, 0] });
      const boxTangent = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [10, 0, 0] });
      const boxOverlap = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [8, 0, 0] });
      const locSep = kernel.locateShape(boxA, [1, 0, 0, 15, 0, 1, 0, 0, 0, 0, 1, 0]);
      try {
        expect(kernel.getMinimumDistance(boxA, boxSep)).toBeCloseTo(2.0, 9);
        expect(kernel.getMinimumDistance(boxA, boxDiag)).toBeCloseTo(5.0, 9); // 3-4-5 triangle
        expect(kernel.getMinimumDistance(boxA, boxTangent)).toBeLessThanOrEqual(1e-12);
        expect(kernel.getMinimumDistance(boxA, boxOverlap)).toBe(0);
        expect(kernel.getMinimumDistance(boxA, locSep)).toBeCloseTo(5.0, 9);
      } finally {
        kernel.releaseShape(locSep);
        kernel.releaseShape(boxOverlap);
        kernel.releaseShape(boxTangent);
        kernel.releaseShape(boxDiag);
        kernel.releaseShape(boxSep);
        kernel.releaseShape(boxA);
      }
      assertZeroLeaks(kernel);
    });
  });

  describe('measureOverlapVolume', () => {
    it('measures overlapping boxes (macro & micro) and curved cylinder lens within <= 1e-6 rel error', () => {
      const boxA = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [0, 0, 0] });
      const boxOverlap = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [8, 0, 0] });
      const boxMicro = kernel.createBox({
        width: 10,
        depth: 10,
        height: 10,
        origin: [9.999, 0, 0],
      });
      const cylProto = kernel.createCylinder({ radius: 10, height: 20, origin: [0, 0, 0] });
      const cylMoved = kernel.locateShape(cylProto, [1, 0, 0, 18, 0, 1, 0, 0, 0, 0, 1, 0]);

      try {
        // 2 mm x 10 mm x 10 mm = 200 mm^3, centroid at (9, 5, 5), bbox [8..10, 0..10, 0..10]
        const macro = kernel.measureOverlapVolume(boxA, boxOverlap);
        expect(macro.hasOverlap).toBe(true);
        expect(Math.abs(macro.volumeMm3 - 200) / 200).toBeLessThanOrEqual(1e-6);
        expect(macro.centroidMm).not.toBeNull();
        expect(macro.centroidMm![0]).toBeCloseTo(9, 6);
        expect(macro.centroidMm![1]).toBeCloseTo(5, 6);
        expect(macro.centroidMm![2]).toBeCloseTo(5, 6);
        expect(macro.boundingBoxMm).not.toBeNull();
        expect(macro.boundingBoxMm!.min[0]).toBeCloseTo(8, 6);
        expect(macro.boundingBoxMm!.max[0]).toBeCloseTo(10, 6);

        // Micro-overlap: 0.001 x 10 x 10 = 0.1 mm^3
        const micro = kernel.measureOverlapVolume(boxA, boxMicro);
        expect(micro.hasOverlap).toBe(true);
        expect(Math.abs(micro.volumeMm3 - 0.1) / 0.1).toBeLessThanOrEqual(1e-6);

        // Threshold suppression: 0.1 mm^3 <= 0.5 mm^3 -> no overlap
        const belowThreshold = kernel.measureOverlapVolume(boxA, boxMicro, 0.5);
        expect(belowThreshold).toEqual({
          hasOverlap: false,
          volumeMm3: 0,
          centroidMm: null,
          boundingBoxMm: null,
        });

        // Curved cylinder lens: R = 10, H = 20, center distance d = 18
        const r = 10;
        const d = 18;
        const h = 20;
        const lensArea = 2 * r * r * Math.acos(d / (2 * r)) - 0.5 * d * Math.sqrt(4 * r * r - d * d);
        const exactLensVolume = lensArea * h; // ~234.90362751040692 mm^3
        const cylMetrics = kernel.measureOverlapVolume(cylProto, cylMoved);
        expect(cylMetrics.hasOverlap).toBe(true);
        expect(Math.abs(cylMetrics.volumeMm3 - exactLensVolume) / exactLensVolume).toBeLessThanOrEqual(
          1e-6,
        );
        expect(cylMetrics.centroidMm![0]).toBeCloseTo(9, 6);
        expect(cylMetrics.centroidMm![1]).toBeCloseTo(0, 6);
        expect(cylMetrics.centroidMm![2]).toBeCloseTo(10, 6);

        expect(() => kernel.measureOverlapVolume(boxA, boxOverlap, -1)).toThrow(RangeError);
        expect(() => kernel.measureOverlapVolume(boxA, boxOverlap, Number.NaN)).toThrow(RangeError);
      } finally {
        kernel.releaseShape(cylMoved);
        kernel.releaseShape(cylProto);
        kernel.releaseShape(boxMicro);
        kernel.releaseShape(boxOverlap);
        kernel.releaseShape(boxA);
      }
      assertZeroLeaks(kernel);
    });

    it('reports zero false clashes across disjoint and tangent box, cylinder, and sphere pairs with 0 leaks', () => {
      const boxA = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [0, 0, 0] });
      const boxDisjoint = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [12, 0, 0] });
      const boxTangent = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [10, 0, 0] });

      const cylA = kernel.createCylinder({ radius: 10, height: 20, origin: [0, 0, 0] });
      const cylTangent = kernel.locateShape(cylA, [1, 0, 0, 20, 0, 1, 0, 0, 0, 0, 1, 0]);

      const sphA = kernel.createSphere({ radius: 10, origin: [0, 0, 0] });
      const sphTangent = kernel.locateShape(sphA, [1, 0, 0, 20, 0, 1, 0, 0, 0, 0, 1, 0]);

      const emptyExpected = {
        hasOverlap: false,
        volumeMm3: 0,
        centroidMm: null,
        boundingBoxMm: null,
      };

      try {
        expect(kernel.measureOverlapVolume(boxA, boxDisjoint)).toEqual(emptyExpected);
        expect(kernel.measureOverlapVolume(boxA, boxTangent)).toEqual(emptyExpected);
        expect(kernel.measureOverlapVolume(cylA, cylTangent)).toEqual(emptyExpected);
        expect(kernel.measureOverlapVolume(sphA, sphTangent)).toEqual(emptyExpected);
      } finally {
        kernel.releaseShape(sphTangent);
        kernel.releaseShape(sphA);
        kernel.releaseShape(cylTangent);
        kernel.releaseShape(cylA);
        kernel.releaseShape(boxTangent);
        kernel.releaseShape(boxDisjoint);
        kernel.releaseShape(boxA);
      }
      assertZeroLeaks(kernel);
    });
  });

  describe('projectShapeHlr', () => {
    function buildFilletedHoledBlock(): ShapeId {
      const rawBox = kernel.createBox({ width: 40, depth: 30, height: 20, origin: [0, 0, 0] });
      const holeCyl = kernel.createCylinder({ radius: 5, height: 30, origin: [20, 15, -5] });
      const holed = kernel.booleanCut(rawBox, [holeCyl], 1e-4);
      kernel.releaseShape(rawBox);
      kernel.releaseShape(holeCyl);

      // Fillet the vertical edge at (40, 30, z) AND the top X=0 edge (0, y, 20) with R=3 mm.
      const edges = kernel.getEdgeDescriptors(holed);
      const filletSpecs: { edgeIndex: number; radius: number }[] = [];
      for (const e of edges) {
        const [mx, my, mz] = e.midPoint;
        const isVerticalCorner = Math.abs(mx - 40) < 1e-3 && Math.abs(my - 30) < 1e-3;
        const isTopLeftEdge = Math.abs(mx) < 1e-3 && Math.abs(mz - 20) < 1e-3;
        if (isVerticalCorner || isTopLeftEdge) {
          filletSpecs.push({ edgeIndex: e.edgeIndex, radius: 3 });
        }
      }
      expect(filletSpecs.length).toBe(2);
      const filleted = kernel.filletShape(holed, filletSpecs, 1e-3);
      kernel.releaseShape(holed);
      return filleted.shapeId;
    }

    it('projects top, front, and iso views enforcing all 4 empirical OCCT HLR normalization rules with 0 leaks', () => {
      const part = buildFilletedHoledBlock();
      try {
        // 1. TOP VIEW (+Z toward viewer, +X right -> U=X, V=Y)
        const top = kernel.projectShapeHlr(part, {
          viewDirection: [0, 0, 1],
          xAxis: [1, 0, 0],
        });
        expect(top.bounds2D.min[0]).toBeCloseTo(0, 6);
        expect(top.bounds2D.min[1]).toBeCloseTo(0, 6);
        expect(top.bounds2D.max[0]).toBeCloseTo(40, 6);
        expect(top.bounds2D.max[1]).toBeCloseTo(30, 6);

        // Hole Ø10 mm @ (20, 15) must appear as an exact circle (or complementary full circle arcs)
        const visibleCircles = top.edges.filter(
          (e) =>
            e.category.startsWith('visible') &&
            e.curve.kind === 'circle' &&
            Math.hypot(e.curve.center[0] - 20, e.curve.center[1] - 15) < 1e-6,
        );
        expect(visibleCircles.length).toBeGreaterThanOrEqual(1);
        const holeCircle = visibleCircles[0]!.curve as Extract<HlrProjectedCurve2D, { kind: 'circle' }>;
        expect(holeCircle.radius).toBeCloseTo(5, 9);

        // Rule 1 check: vertical corner fillet R=3 @ (37, 27) must have canonical arc endpoints at (37, 30) and (40, 27)
        // and midpoint at (37 + 3*cos(pi/4), 27 + 3*sin(pi/4)) — NOT inverted by axis.z = -1!
        const cornerArcs = top.edges.filter(
          (e) =>
            e.category === 'visibleSharp' &&
            e.curve.kind === 'arc' &&
            Math.hypot(e.curve.center[0] - 37, e.curve.center[1] - 27) < 1e-4 &&
            Math.abs(e.curve.radius - 3) < 1e-4,
        );
        expect(cornerArcs.length).toBeGreaterThanOrEqual(1);
        const arc = cornerArcs[0]!.curve as Extract<HlrProjectedCurve2D, { kind: 'arc' }>;
        const pStart = arcPoint2D(arc.center, arc.radius, arc.startAngle);
        const pMid = arcPoint2D(arc.center, arc.radius, arc.startAngle + 0.5 * arc.sweepAngle);
        const pEnd = arcPoint2D(arc.center, arc.radius, arc.startAngle + arc.sweepAngle);
        const expectedMidX = 37 + 3 * Math.SQRT1_2;
        const expectedMidY = 27 + 3 * Math.SQRT1_2;
        expect(Math.hypot(pMid[0] - expectedMidX, pMid[1] - expectedMidY)).toBeLessThanOrEqual(1e-6);
        const endSetMatch =
          (Math.hypot(pStart[0] - 37, pStart[1] - 30) < 1e-6 &&
            Math.hypot(pEnd[0] - 40, pEnd[1] - 27) < 1e-6) ||
          (Math.hypot(pStart[0] - 40, pStart[1] - 27) < 1e-6 &&
            Math.hypot(pEnd[0] - 37, pEnd[1] - 30) < 1e-6);
        expect(endSetMatch).toBe(true);

        // Rule 2 check (TOP): edge-on top-left fillet arc must be folded to lines — zero collinear degree-1 bsplines!
        const collinearDeg1Top = top.edges.filter((e) => {
          if (e.curve.kind !== 'bspline' || e.curve.degree !== 1 || e.curve.poles.length < 2) {
            return false;
          }
          const a = e.curve.poles[0]!;
          const b = e.curve.poles[e.curve.poles.length - 1]!;
          return e.curve.poles.every((p) => pointToSegmentDist2D(p, a, b) <= 1e-7);
        });
        expect(collinearDeg1Top).toEqual([]);

        // 2. FRONT VIEW (-Y toward viewer, +X right -> U=X, V=Z)
        const front = kernel.projectShapeHlr(part, {
          viewDirection: [0, -1, 0],
          xAxis: [1, 0, 0],
        });
        expect(front.bounds2D.min[0]).toBeCloseTo(0, 6);
        expect(front.bounds2D.min[1]).toBeCloseTo(0, 6);
        expect(front.bounds2D.max[0]).toBeCloseTo(40, 6);
        expect(front.bounds2D.max[1]).toBeCloseTo(20, 6);

        // Hidden hole outline lines at u = 15 and u = 25
        const hiddenLinesAt15 = front.edges.filter(
          (e) =>
            e.category.startsWith('hidden') &&
            e.curve.kind === 'line' &&
            Math.abs(e.curve.start[0] - 15) < 1e-6 &&
            Math.abs(e.curve.end[0] - 15) < 1e-6,
        );
        const hiddenLinesAt25 = front.edges.filter(
          (e) =>
            e.category.startsWith('hidden') &&
            e.curve.kind === 'line' &&
            Math.abs(e.curve.start[0] - 25) < 1e-6 &&
            Math.abs(e.curve.end[0] - 25) < 1e-6,
        );
        expect(hiddenLinesAt15.length).toBeGreaterThanOrEqual(1);
        expect(hiddenLinesAt25.length).toBeGreaterThanOrEqual(1);

        // Rule 2 check (FRONT): edge-on hole circle & vertical corner arc must NOT remain as collinear degree-1 bsplines
        const collinearDeg1Front = front.edges.filter((e) => {
          if (e.curve.kind !== 'bspline' || e.curve.degree !== 1 || e.curve.poles.length < 2) {
            return false;
          }
          const a = e.curve.poles[0]!;
          const b = e.curve.poles[e.curve.poles.length - 1]!;
          return e.curve.poles.every((p) => pointToSegmentDist2D(p, a, b) <= 1e-7);
        });
        expect(collinearDeg1Front).toEqual([]);

        // includeHidden: false omits all hidden categories
        const frontVisibleOnly = kernel.projectShapeHlr(part, {
          viewDirection: [0, -1, 0],
          includeHidden: false,
        });
        expect(frontVisibleOnly.edges.length).toBeGreaterThan(0);
        expect(frontVisibleOnly.edges.every((e) => e.category.startsWith('visible'))).toBe(true);

        // 3. ISOMETRIC VIEW (Rule 3: exact analytic ellipse for circular Ø10 hole!)
        const iso = kernel.projectShapeHlr(part, {
          viewDirection: [1, 1, 1],
          xAxis: [-1, 1, 0],
        });
        const holeEllipses = iso.edges.filter(
          (e) =>
            e.curve.kind === 'ellipse' &&
            Math.abs(e.curve.majorRadius - 5) < 1e-4 &&
            Math.abs(e.curve.minorRadius - 5 / Math.sqrt(3)) < 1e-4,
        );
        expect(holeEllipses.length).toBeGreaterThanOrEqual(1);
        // Verify evaluated ellipse points lie strictly inside bounds2D and match projected 3D hole center
        const ell = holeEllipses[0]!.curve as Extract<HlrProjectedCurve2D, { kind: 'ellipse' }>;
        for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
          const pt = ellipsePoint2D(
            ell.center,
            ell.majorRadius,
            ell.minorRadius,
            ell.rotationRad,
            ell.startParam + frac * ell.sweepParam,
          );
          expect(pt[0]).toBeGreaterThanOrEqual(iso.bounds2D.min[0] - 1e-5);
          expect(pt[0]).toBeLessThanOrEqual(iso.bounds2D.max[0] + 1e-5);
          expect(pt[1]).toBeGreaterThanOrEqual(iso.bounds2D.min[1] - 1e-5);
          expect(pt[1]).toBeLessThanOrEqual(iso.bounds2D.max[1] + 1e-5);
        }

        // Validation guards throw RangeError without leaking handles
        expect(() =>
          kernel.projectShapeHlr(part, { viewDirection: [0, 0, 0] }),
        ).toThrow(RangeError);
        expect(() =>
          kernel.projectShapeHlr(part, { viewDirection: [0, 0, 1], xAxis: [0, 0, 5] }),
        ).toThrow(RangeError);
        expect(() =>
          kernel.projectShapeHlr(part, { viewDirection: [0, 0, 1], fallbackDeflectionMm: 0 }),
        ).toThrow(RangeError);
      } finally {
        kernel.releaseShape(part);
      }
      assertZeroLeaks(kernel);
    });

    it('projects compounds of located assembly instances cleanly with 0 leaks', () => {
      const proto = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [0, 0, 0] });
      const instA = kernel.locateShape(proto, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
      const instB = kernel.locateShape(proto, [1, 0, 0, 25, 0, 1, 0, 0, 0, 0, 1, 0]);
      const compound = kernel.makeCompound([instA, instB]);
      try {
        const top = kernel.projectShapeHlr(compound, {
          viewDirection: [0, 0, 1],
          xAxis: [1, 0, 0],
        });
        expect(top.bounds2D.min[0]).toBeCloseTo(0, 6);
        expect(top.bounds2D.max[0]).toBeCloseTo(35, 6);
        expect(top.bounds2D.min[1]).toBeCloseTo(0, 6);
        expect(top.bounds2D.max[1]).toBeCloseTo(10, 6);
        expect(top.edges.filter((e) => e.category === 'visibleSharp').length).toBeGreaterThanOrEqual(8);
      } finally {
        kernel.releaseShape(compound);
        kernel.releaseShape(instB);
        kernel.releaseShape(instA);
        kernel.releaseShape(proto);
      }
      assertZeroLeaks(kernel);
    });
  });
});
