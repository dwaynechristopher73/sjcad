import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  DocumentSession,
  TopologyOperationError,
  type BRepKernel,
  type EdgeDescriptor,
  type FaceDescriptor,
  type PrecisionProfileId,
  type TopoEdgeSelector,
  type TopoFaceSelector,
} from '../src/index.js';

function edgeToSelector(edge: EdgeDescriptor): TopoEdgeSelector {
  return {
    topoTag: edge.topoTag,
    edgeIndex: edge.edgeIndex,
    midPointHint: edge.midPoint,
    tangentHint: edge.tangent,
    lengthHint: edge.length,
  };
}

function faceToSelector(face: FaceDescriptor): TopoFaceSelector {
  return {
    topoTag: face.topoTag,
    faceIndex: face.faceIndex,
    normalHint: face.normal,
    centroidHint: face.centroid,
    areaHint: face.area,
  };
}

function isVerticalEdge(edge: EdgeDescriptor): boolean {
  return Math.abs(edge.tangent[2]) > 0.99;
}

describe('M3.1a Solid Dressing (Fillet, Chamfer, Shell, Standalone Boolean)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('computes exact analytical constant Fillet, variable Fillet, Compound-unwrapped Fillet, and FAULTY_EDGES diagnostics', () => {
    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 20, depth: 20, height: 10 } },
    ]);

    try {
      session.evaluate();
      const boxEdges = session.getFeatureEdges('feat-1');
      const verticalEdges = boxEdges.filter(isVerticalEdge);
      expect(verticalEdges).toHaveLength(4);

      // 1. Constant fillet R=2 on all 4 vertical edges of 20x20x10 box
      // Analytical volume: 4000 - 4 * (R^2 - (pi/4)*R^2) * H = 4000 - 4 * (4 - pi) * 10
      const constEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          params: {
            targetFeatureId: 'feat-1',
            edges: verticalEdges.map(edgeToSelector),
            radius: 2,
          },
        },
      });
      const expectedConstVol = 4000 - 4 * (4 - Math.PI) * 10;
      expect(Math.abs(constEval.totalVisibleVolume - expectedConstVol)).toBeLessThan(1e-2);

      // 2. Variable fillet { start: 1, end: 3 } on a single vertical edge
      const varEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-2',
        patch: {
          kind: 'fillet',
          params: {
            targetFeatureId: 'feat-1',
            edges: [edgeToSelector(verticalEdges[0]!)],
            radius: { start: 1, end: 3 },
          },
        },
      });
      const singleR1Vol = 4000 - (1 - Math.PI / 4) * 10;
      const singleR3Vol = 4000 - (9 - (9 * Math.PI) / 4) * 10;
      expect(varEval.totalVisibleVolume).toBeLessThan(singleR1Vol);
      expect(varEval.totalVisibleVolume).toBeGreaterThan(singleR3Vol);

      // 3. Oversized radius R=50 on 10 mm box -> TopologyOperationError('FAULTY_EDGES') + rollback
      let caughtErr: unknown;
      try {
        session.execute({
          type: 'UPDATE_FEATURE',
          featureId: 'feat-2',
          patch: {
            kind: 'fillet',
            params: {
              targetFeatureId: 'feat-1',
              edges: [edgeToSelector(verticalEdges[0]!)],
              radius: 50,
            },
          },
        });
      } catch (e: unknown) {
        caughtErr = e;
      }
      expect(caughtErr).toBeInstanceOf(TopologyOperationError);
      const topoErr = caughtErr as TopologyOperationError;
      expect(topoErr.code).toBe('FAULTY_EDGES');
      expect(topoErr.faultyEdgeIndices?.length).toBeGreaterThan(0);
      expect(topoErr.faultyEdgeTags?.length).toBeGreaterThan(0);

      // Verify transactional rollback preserved the valid variable fillet state
      expect(session.evaluate().totalVisibleVolume).toBeCloseTo(varEval.totalVisibleVolume, 3);

      // 4. Fillet directly on a Boolean Cut TopoDS_Compound (verifying mandatory compound unwrapping)
      const sessionBool = new DocumentSession(kernel, [
        { kind: 'box', params: { width: 20, depth: 20, height: 10 } },
        { kind: 'cylinder', params: { radius: 3, height: 14, origin: [10, 10, -2] } },
        {
          kind: 'boolean',
          params: {
            operation: 'subtract',
            baseFeatureId: 'feat-1',
            toolFeatureIds: ['feat-2'],
          },
        },
      ]);
      try {
        sessionBool.evaluate();
        const cutEdges = sessionBool.getFeatureEdges('feat-3');
        const cutVertical = cutEdges.find(
          (e) => isVerticalEdge(e) && !e.isSeam && e.topoTag.includes('feat-1:box:xMax'),
        );
        expect(cutVertical).toBeDefined();

        const filletedCompound = sessionBool.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            params: {
              targetFeatureId: 'feat-3',
              edges: [edgeToSelector(cutVertical!)],
              radius: 2,
            },
          },
        });
        const expectedCutFilletVol = 4000 - Math.PI * 9 * 10 - (4 - Math.PI) * 10;
        expect(Math.abs(filletedCompound.totalVisibleVolume - expectedCutFilletVol)).toBeLessThan(
          1e-2,
        );
      } finally {
        sessionBool.dispose(false);
      }

      // 5. Multi-solid compound unwrapping: union of two disjoint boxes -> fillet edge on 1st solid
      const sessionMulti = new DocumentSession(kernel, [
        { kind: 'box', params: { width: 10, depth: 10, height: 10, origin: [0, 0, 0] } },
        { kind: 'box', params: { width: 10, depth: 10, height: 10, origin: [30, 0, 0] } },
        {
          kind: 'boolean',
          params: {
            operation: 'union',
            baseFeatureId: 'feat-1',
            toolFeatureIds: ['feat-2'],
          },
        },
      ]);
      try {
        const unionEval = sessionMulti.evaluate();
        expect(unionEval.totalVisibleVolume).toBeCloseTo(2000, 2);
        const multiEdges = sessionMulti.getFeatureEdges('feat-3');
        const firstBoxVertEdge = multiEdges.find(
          (e) => isVerticalEdge(e) && e.topoTag.includes('feat-1:box:xMax'),
        );
        expect(firstBoxVertEdge).toBeDefined();

        const multiFilletEval = sessionMulti.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            params: {
              targetFeatureId: 'feat-3',
              edges: [edgeToSelector(firstBoxVertEdge!)],
              radius: 1.5,
            },
          },
        });
        const expectedMultiVol = 2000 - (1.5 * 1.5 - (Math.PI * 1.5 * 1.5) / 4) * 10;
        expect(Math.abs(multiFilletEval.totalVisibleVolume - expectedMultiVol)).toBeLessThan(1e-2);
      } finally {
        sessionMulti.dispose(false);
      }
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('computes exact analytical symmetric, twoDistance, and distanceAngle (radian->degree) Chamfers', () => {
    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 20, depth: 20, height: 10 } },
    ]);

    try {
      session.evaluate();
      const boxEdges = session.getFeatureEdges('feat-1');
      const boxFaces = session.getFeatureFaces('feat-1');
      const verticalEdge = boxEdges.find(
        (e) =>
          isVerticalEdge(e) &&
          e.topoTag.includes('feat-1:box:xMax') &&
          e.topoTag.includes('feat-1:box:yMax'),
      )!;
      const xMaxFace = boxFaces.find((f) => f.topoTag === 'feat-1:box:xMax')!;
      expect(verticalEdge).toBeDefined();
      expect(xMaxFace).toBeDefined();

      // 1. Symmetric chamfer d = 2 on 10 mm edge -> removed prism = 0.5 * 2^2 * 10 = 20 mm³
      const symEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'chamfer',
          params: {
            targetFeatureId: 'feat-1',
            edges: [edgeToSelector(verticalEdge)],
            mode: { kind: 'symmetric', distance: 2 },
          },
        },
      });
      expect(symEval.totalVisibleVolume).toBeCloseTo(4000 - 0.5 * 2 * 2 * 10, 3);

      // 2. Two-distance chamfer d1 = 1, d2 = 3 -> removed prism = 0.5 * 1 * 3 * 10 = 15 mm³
      const twoDistEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-2',
        patch: {
          kind: 'chamfer',
          params: {
            targetFeatureId: 'feat-1',
            edges: [edgeToSelector(verticalEdge)],
            mode: {
              kind: 'twoDistance',
              distance1: 1,
              distance2: 3,
              referenceFace: faceToSelector(xMaxFace),
            },
          },
        },
      });
      expect(twoDistEval.totalVisibleVolume).toBeCloseTo(4000 - 0.5 * 1 * 3 * 10, 3);

      // 3. Distance-angle chamfer d = 2, angleRad = pi/6 (30 deg)
      // Removed prism = 0.5 * d * (d * tan(30°)) * 10
      const angleRad = Math.PI / 6;
      const distAngleEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-2',
        patch: {
          kind: 'chamfer',
          params: {
            targetFeatureId: 'feat-1',
            edges: [edgeToSelector(verticalEdge)],
            mode: {
              kind: 'distanceAngle',
              distance: 2,
              angleRad,
              referenceFace: faceToSelector(xMaxFace),
            },
          },
        },
      });
      const expectedRemoved = 0.5 * 2 * (2 * Math.tan(angleRad)) * 10;
      expect(distAngleEval.totalVisibleVolume).toBeCloseTo(4000 - expectedRemoved, 3);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('computes exact analytical inward, outward (Intersection vs Arc), closed hollow, and horology thin-wall Shells', () => {
    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 20, depth: 20, height: 10 } },
    ]);

    try {
      session.evaluate();
      const topFace = session
        .getFeatureFaces('feat-1')
        .find((f) => f.topoTag === 'feat-1:box:zMax')!;
      expect(topFace).toBeDefined();

      // 1. Open-top inward shell: 20x20x10 - 16x16x8 = 1952 mm³
      const inwardEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'shell',
          params: {
            targetFeatureId: 'feat-1',
            facesToRemove: [faceToSelector(topFace)],
            thickness: 2,
            direction: 'inward',
            joinType: 'intersection',
          },
        },
      });
      expect(inwardEval.totalVisibleVolume).toBeCloseTo(1952, 2);

      // 2. Open-top outward shell with JoinType.Intersection: 24x24x12 - 20x20x10 = 2912 mm³
      const outwardIntEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-2',
        patch: {
          kind: 'shell',
          params: {
            targetFeatureId: 'feat-1',
            facesToRemove: [faceToSelector(topFace)],
            thickness: 2,
            direction: 'outward',
            joinType: 'intersection',
          },
        },
      });
      expect(outwardIntEval.totalVisibleVolume).toBeCloseTo(2912, 2);

      // 3. Open-top outward shell with JoinType.Arc: rounded exterior corners (< 2912 mm³)
      const outwardArcEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-2',
        patch: {
          kind: 'shell',
          params: {
            targetFeatureId: 'feat-1',
            facesToRemove: [faceToSelector(topFace)],
            thickness: 2,
            direction: 'outward',
            joinType: 'arc',
          },
        },
      });
      expect(outwardArcEval.totalVisibleVolume).toBeGreaterThan(2700);
      expect(outwardArcEval.totalVisibleVolume).toBeLessThan(2912);

      // 4. Closed hollow shell (facesToRemove: []): 20x20x10 - 16x16x6 = 2464 mm³
      const hollowEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-2',
        patch: {
          kind: 'shell',
          params: {
            targetFeatureId: 'feat-1',
            facesToRemove: [],
            thickness: 2,
            direction: 'inward',
            joinType: 'intersection',
          },
        },
      });
      expect(hollowEval.totalVisibleVolume).toBeCloseTo(2464, 2);
      expect(session.getFeatureFaces('feat-2')).toHaveLength(12);
    } finally {
      session.dispose(false);
    }

    // 5. Horology thin-wall shell: 0.15 mm wall on 10x10x2 mm watch case plate
    const horologySession = new DocumentSession(
      kernel,
      [{ kind: 'box', params: { width: 10, depth: 10, height: 2 } }],
      { precisionProfile: 'horology' },
    );
    try {
      horologySession.evaluate();
      const topFace = horologySession
        .getFeatureFaces('feat-1')
        .find((f) => f.topoTag === 'feat-1:box:zMax')!;
      const thinEval = horologySession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'shell',
          params: {
            targetFeatureId: 'feat-1',
            facesToRemove: [faceToSelector(topFace)],
            thickness: 0.15,
            direction: 'inward',
            joinType: 'intersection',
          },
        },
      });
      const expectedThinVol = 10 * 10 * 2 - 9.7 * 9.7 * 1.85;
      expect(thinEval.totalVisibleVolume).toBeCloseTo(expectedThinVol, 2);
    } finally {
      horologySession.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('evaluates standalone Boolean (union, subtract, intersect) with keepTools true/false consumption rules', () => {
    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 20, depth: 20, height: 10 } },
      { kind: 'cylinder', params: { radius: 4, height: 14, origin: [10, 10, -2] } },
    ]);

    try {
      session.evaluate();
      const cylVol = Math.PI * 16 * 14;
      const overlapVol = Math.PI * 16 * 10;

      // 1. Subtract with keepTools = false (default) -> only boolean result visible
      const subEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'boolean',
          params: {
            operation: 'subtract',
            baseFeatureId: 'feat-1',
            toolFeatureIds: ['feat-2'],
            keepTools: false,
          },
        },
      });
      expect(subEval.visibleFeatureCount).toBe(1);
      expect(subEval.totalVisibleVolume).toBeCloseTo(4000 - overlapVol, 2);

      // 2. Subtract with keepTools = true -> both boolean result AND tool cylinder visible
      const keepEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-3',
        patch: {
          kind: 'boolean',
          params: {
            operation: 'subtract',
            baseFeatureId: 'feat-1',
            toolFeatureIds: ['feat-2'],
            keepTools: true,
          },
        },
      });
      expect(keepEval.visibleFeatureCount).toBe(2);
      expect(keepEval.totalVisibleVolume).toBeCloseTo(4000 - overlapVol + cylVol, 2);

      // 3. Intersect with keepTools = false -> overlap cylinder (R=4, H=10)
      const intEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-3',
        patch: {
          kind: 'boolean',
          params: {
            operation: 'intersect',
            baseFeatureId: 'feat-1',
            toolFeatureIds: ['feat-2'],
          },
        },
      });
      expect(intEval.visibleFeatureCount).toBe(1);
      expect(intEval.totalVisibleVolume).toBeCloseTo(overlapVol, 2);

      // 4. Union with keepTools = false -> box + protruding cylinder caps
      const unionEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-3',
        patch: {
          kind: 'boolean',
          params: {
            operation: 'union',
            baseFeatureId: 'feat-1',
            toolFeatureIds: ['feat-2'],
          },
        },
      });
      expect(unionEval.visibleFeatureCount).toBe(1);
      expect(unionEval.totalVisibleVolume).toBeCloseTo(4000 + cylVol - overlapVol, 2);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('supports horology/machining/leather profiles, deterministic multi-step undo/redo, STEP export, and zero handle leaks', () => {
    const profiles: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];

    for (const profileId of profiles) {
      const session = new DocumentSession(
        kernel,
        [{ kind: 'box', params: { width: 20, depth: 20, height: 10 } }],
        { precisionProfile: profileId },
      );

      try {
        const s0 = session.evaluate();
        expect(s0.totalVisibleVolume).toBeCloseTo(4000, 2);

        const vertEdge = session.getFeatureEdges('feat-1').find(isVerticalEdge)!;
        const s1 = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            params: {
              targetFeatureId: 'feat-1',
              edges: [edgeToSelector(vertEdge)],
              radius: 2,
            },
          },
        });
        const filletedVol = 4000 - (4 - Math.PI) * 10;
        expect(Math.abs(s1.totalVisibleVolume - filletedVol)).toBeLessThan(1e-2);

        const topFace = session
          .getFeatureFaces('feat-2')
          .find((f) => f.topoTag === 'feat-1:box:zMax')!;
        expect(topFace).toBeDefined();

        const s2 = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'shell',
            params: {
              targetFeatureId: 'feat-2',
              facesToRemove: [faceToSelector(topFace)],
              thickness: 1.5,
              direction: 'inward',
              joinType: 'intersection',
            },
          },
        });
        expect(s2.totalVisibleVolume).toBeGreaterThan(1000);
        expect(s2.totalVisibleVolume).toBeLessThan(filletedVol);

        // STEP export AP214 & AP242 on filleted+shelled solid
        const step214 = session.exportStep({ schema: 'AP214' });
        const step242 = session.exportStep({ schema: 'AP242' });
        expect(step214).toContain('ISO-10303-21;');
        expect(step214).toContain('END-ISO-10303-21;');
        expect(step242).toContain('ISO-10303-21;');
        expect(step242).toContain('END-ISO-10303-21;');

        // Multi-step deterministic undo -> redo
        const u1 = session.undo();
        expect(u1.featureCount).toBe(2);
        expect(u1.totalVisibleVolume).toBeCloseTo(s1.totalVisibleVolume, 3);

        const u0 = session.undo();
        expect(u0.featureCount).toBe(1);
        expect(u0.totalVisibleVolume).toBeCloseTo(4000, 3);

        const r1 = session.redo();
        expect(r1.featureCount).toBe(2);
        expect(r1.totalVisibleVolume).toBeCloseTo(s1.totalVisibleVolume, 3);

        const r2 = session.redo();
        expect(r2.featureCount).toBe(3);
        expect(r2.totalVisibleVolume).toBeCloseTo(s2.totalVisibleVolume, 3);
      } finally {
        session.dispose(false);
      }
      expect(kernel.getActiveShapeCount()).toBe(0);
    }
  });

  it('samples opt-in edge polylines (2 pts for lines, 17 pts for curves) respecting orientation and zero handle leaks', () => {
    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 20, depth: 30, height: 40 } },
      { kind: 'cylinder', params: { radius: 10, height: 25, origin: [50, 0, 0] } },
    ]);

    try {
      session.evaluate();

      // 1. Default call & explicit includeSamples: false omit samplePoints
      const defaultBoxEdges = session.getFeatureEdges('feat-1');
      expect(defaultBoxEdges).toHaveLength(12);
      for (const edge of defaultBoxEdges) {
        expect(edge.samplePoints).toBeUndefined();
        expect('samplePoints' in edge).toBe(false);
      }
      const optOutBoxEdges = session.getFeatureEdges('feat-1', { includeSamples: false });
      for (const edge of optOutBoxEdges) {
        expect(edge.samplePoints).toBeUndefined();
        expect('samplePoints' in edge).toBe(false);
      }

      // 2. Box straight edges: 2 endpoints, exact length, midpoint, and orientation matching tangent
      const sampledBoxEdges = session.getFeatureEdges('feat-1', { includeSamples: true });
      expect(sampledBoxEdges).toHaveLength(12);
      for (const edge of sampledBoxEdges) {
        expect(edge.curveKind).toBe('line');
        expect(edge.samplePoints).toBeDefined();
        expect(edge.samplePoints).toHaveLength(2);
        const [p0, p1] = edge.samplePoints!;
        const dx = p1![0] - p0![0];
        const dy = p1![1] - p0![1];
        const dz = p1![2] - p0![2];
        const chordLen = Math.hypot(dx, dy, dz);
        expect(chordLen).toBeCloseTo(edge.length, 6);

        // Midpoint of endpoints matches descriptor midPoint
        const midX = 0.5 * (p0![0] + p1![0]);
        const midY = 0.5 * (p0![1] + p1![1]);
        const midZ = 0.5 * (p0![2] + p1![2]);
        expect(
          Math.hypot(midX - edge.midPoint[0], midY - edge.midPoint[1], midZ - edge.midPoint[2]),
        ).toBeLessThan(1e-6);

        // Direction p0 -> p1 aligns with edge.tangent (proving reversed orientation is respected)
        const dirDot =
          (dx / chordLen) * edge.tangent[0] +
          (dy / chordLen) * edge.tangent[1] +
          (dz / chordLen) * edge.tangent[2];
        expect(dirDot).toBeGreaterThan(0.999999);
      }

      // 3. Cylinder circular edges: 17 uniformly parameterized points lying on radius 10 circle
      const sampledCylEdges = session.getFeatureEdges('feat-2', { includeSamples: true });
      const circularEdges = sampledCylEdges.filter((e) => e.curveKind === 'circle');
      expect(circularEdges).toHaveLength(2);
      for (const edge of circularEdges) {
        expect(edge.samplePoints).toBeDefined();
        expect(edge.samplePoints).toHaveLength(17);
        const pts = edge.samplePoints!;
        // Closed circle: first and last sample coincide
        expect(
          Math.hypot(
            pts[16]![0] - pts[0]![0],
            pts[16]![1] - pts[0]![1],
            pts[16]![2] - pts[0]![2],
          ),
        ).toBeLessThan(1e-6);
        // Middle sample index 8 matches midPoint
        expect(
          Math.hypot(
            pts[8]![0] - edge.midPoint[0],
            pts[8]![1] - edge.midPoint[1],
            pts[8]![2] - edge.midPoint[2],
          ),
        ).toBeLessThan(1e-6);
        // Every sample lies at radius 10 from cylinder axis (50, 0)
        for (const p of pts) {
          expect(Math.hypot(p[0] - 50, p[1])).toBeCloseTo(10, 5);
        }
        // Local secant around midpoint aligns with edge tangent
        const sx = pts[9]![0] - pts[7]![0];
        const sy = pts[9]![1] - pts[7]![1];
        const sz = pts[9]![2] - pts[7]![2];
        const sLen = Math.hypot(sx, sy, sz);
        const secantDot =
          (sx / sLen) * edge.tangent[0] +
          (sy / sLen) * edge.tangent[1] +
          (sz / sLen) * edge.tangent[2];
        expect(secantDot).toBeGreaterThan(0.95);
        // Polyline perimeter approximates 2*pi*R closely (16-gon chord length = 16 * 2*R*sin(pi/16))
        let polyLen = 0;
        for (let i = 1; i < pts.length; i++) {
          polyLen += Math.hypot(
            pts[i]![0] - pts[i - 1]![0],
            pts[i]![1] - pts[i - 1]![1],
            pts[i]![2] - pts[i - 1]![2],
          );
        }
        expect(polyLen).toBeCloseTo(16 * 2 * 10 * Math.sin(Math.PI / 16), 4);
      }

      // 4. Filleted box arc/blend edges: 17 points on curved edges, 2 points on straight edges
      const targetVertEdge = sampledBoxEdges.find(isVerticalEdge)!;
      expect(targetVertEdge).toBeDefined();
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          params: {
            targetFeatureId: 'feat-1',
            edges: [edgeToSelector(targetVertEdge)],
            radius: 2,
          },
        },
      });
      const filletedEdges = session.getFeatureEdges('feat-3', { includeSamples: true });
      const curvedFilletEdges = filletedEdges.filter((e) => e.curveKind !== 'line' && e.length > 1e-6);
      expect(curvedFilletEdges.length).toBeGreaterThanOrEqual(2);
      for (const edge of curvedFilletEdges) {
        expect(edge.samplePoints).toBeDefined();
        expect(edge.samplePoints).toHaveLength(17);
        const pts = edge.samplePoints!;
        expect(
          Math.hypot(
            pts[8]![0] - edge.midPoint[0],
            pts[8]![1] - edge.midPoint[1],
            pts[8]![2] - edge.midPoint[2],
          ),
        ).toBeLessThan(1e-6);
        const sx = pts[9]![0] - pts[7]![0];
        const sy = pts[9]![1] - pts[7]![1];
        const sz = pts[9]![2] - pts[7]![2];
        const sLen = Math.hypot(sx, sy, sz);
        const secantDot =
          (sx / sLen) * edge.tangent[0] +
          (sy / sLen) * edge.tangent[1] +
          (sz / sLen) * edge.tangent[2];
        expect(secantDot).toBeGreaterThan(0.95);
      }
      const straightFilletEdges = filletedEdges.filter((e) => e.curveKind === 'line' && e.length > 1e-6);
      expect(straightFilletEdges.length).toBeGreaterThan(0);
      for (const edge of straightFilletEdges) {
        expect(edge.samplePoints).toHaveLength(2);
      }
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('rejects OCCT silent-noop inward Shell on a face tangent to an adjacent fillet with INVALID_SOLID_OPERATION, transactional rollback, and zero leaked handles', () => {
    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 20, depth: 30, height: 40, origin: [0, 0, 0] } },
    ]);

    try {
      session.evaluate();
      const topFrontEdge = session
        .getFeatureEdges('feat-1')
        .find(
          (e) =>
            Math.abs(e.midPoint[0] - 10) < 1e-3 &&
            Math.abs(e.midPoint[1] - 0) < 1e-3 &&
            Math.abs(e.midPoint[2] - 40) < 1e-3,
        )!;
      expect(topFrontEdge).toBeDefined();

      const filletEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          params: {
            targetFeatureId: 'feat-1',
            edges: [edgeToSelector(topFrontEdge)],
            radius: 2,
          },
        },
      });
      const expectedFilletVol = 24_000 - (4 - Math.PI) * 20;
      expect(filletEval.totalVisibleVolume).toBeCloseTo(expectedFilletVol, 2);

      const topFace = session
        .getFeatureFaces('feat-2')
        .find((f) => f.normal[2] > 0.99 && Math.abs(f.centroid[2] - 40) < 1e-3)!;
      expect(topFace).toBeDefined();

      // In occt-wasm@5.18.1, shelling inward while removing a face C1-tangent to an adjacent fillet
      // silently returns the unmodified solid. Our silent-noop guard must reject it cleanly.
      let caught: unknown;
      try {
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'shell',
            params: {
              targetFeatureId: 'feat-2',
              facesToRemove: [faceToSelector(topFace)],
              thickness: 1.5,
              direction: 'inward',
              joinType: 'intersection',
            },
          },
        });
      } catch (err: unknown) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(TopologyOperationError);
      expect((caught as TopologyOperationError).code).toBe('INVALID_SOLID_OPERATION');

      // Transactional rollback preserved DocumentSession state intact
      const afterEval = session.evaluate();
      expect(afterEval.featureCount).toBe(2);
      expect(afterEval.totalVisibleVolume).toBeCloseTo(expectedFilletVol, 2);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });
});
