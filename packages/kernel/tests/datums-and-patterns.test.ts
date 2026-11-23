import { describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  TopologyOperationError,
  type EdgeDescriptor,
  type FaceDescriptor,
  type TopoEdgeSelector,
  type TopoFaceSelector,
  type Vec3,
} from '../src/index.js';

function toFaceSelector(face: FaceDescriptor): TopoFaceSelector {
  return {
    topoTag: face.topoTag,
    faceIndex: face.faceIndex,
    normalHint: face.normal,
    centroidHint: face.centroid,
    areaHint: face.area,
  };
}

function toEdgeSelector(edge: EdgeDescriptor): TopoEdgeSelector {
  return {
    topoTag: edge.topoTag,
    edgeIndex: edge.edgeIndex,
    midPointHint: edge.midPoint,
    tangentHint: edge.tangent,
    lengthHint: edge.length,
  };
}

function vecDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function vecCross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vecDist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function expectRightHandedOrthonormal(frame: {
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly normal: Vec3;
}): void {
  expect(Math.hypot(...frame.xAxis)).toBeCloseTo(1, 9);
  expect(Math.hypot(...frame.yAxis)).toBeCloseTo(1, 9);
  expect(Math.hypot(...frame.normal)).toBeCloseTo(1, 9);
  expect(vecDot(frame.xAxis, frame.yAxis)).toBeCloseTo(0, 9);
  expect(vecDot(frame.xAxis, frame.normal)).toBeCloseTo(0, 9);
  expect(vecDot(frame.yAxis, frame.normal)).toBeCloseTo(0, 9);
  const cross = vecCross(frame.xAxis, frame.yAxis);
  expect(vecDist(cross, frame.normal)).toBeLessThan(1e-9);
}

describe('M3.1b Datums, Mirror, LinearPattern, CircularPattern & M3.1a Hardening', () => {
  it('hardens outward closed-hollow shell persistent tags and releases handles on invalid fillet/chamfer paths', async () => {
    const kernel = await createOcctWasmKernel();
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      const boxEval = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 20, depth: 20, height: 10 } },
      });
      const boxId = boxEval.lastAddedFeatureId!;

      // Outward closed-hollow shell: outer 24x24x14 (8064) - inner 20x20x10 (4000) = 4064 mm^3.
      const shellEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'shell',
          params: {
            targetFeatureId: boxId,
            facesToRemove: [],
            thickness: 2,
            direction: 'outward',
            joinType: 'intersection',
          },
        },
      });
      const shellId = shellEval.lastAddedFeatureId!;
      expect(shellEval.totalVisibleVolume).toBeCloseTo(4064, 2);

      const shellFaces = session.getFeatureFaces(shellId);
      expect(shellFaces).toHaveLength(12);
      const uniqueTags = new Set(shellFaces.map((f) => f.topoTag));
      expect(uniqueTags.size).toBe(12);

      // Verify both outer offset tags and original inner cavity tags survived remapping onto inputIdx = 0.
      const outerTop = shellFaces.find(
        (f) => f.topoTag === `${shellId}:offset:${boxId}:box:zMax`,
      );
      expect(outerTop).toBeDefined();
      expect(outerTop!.centroid[2]).toBeCloseTo(12, 4);

      const innerFacesWithBoxLineage = shellFaces.filter(
        (f) =>
          f.topoTag.includes(`${boxId}:box:`) && !f.topoTag.startsWith(`${shellId}:offset:`),
      );
      expect(innerFacesWithBoxLineage).toHaveLength(6);

      // Attach a downstream sketch onto the tagged outer offset face and extrude a boss.
      const bossRect = createRectangleSketchPrimitives([2, 2], 6, 6, {
        idPrefix: 'boss',
        fixOrigin: true,
        constrainDimensions: true,
      });
      const skEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: {
              kind: 'planarFace',
              sourceFeatureId: shellId,
              face: toFaceSelector(outerTop!),
            },
            entities: bossRect.entities,
            constraints: bossRect.constraints,
          },
        },
      });
      const extEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: skEval.lastAddedFeatureId!,
            extent: { kind: 'blind', distance: 5, direction: 'normal' },
            operation: 'join',
            targetFeatureIds: [shellId],
          },
        },
      });
      expect(extEval.totalVisibleVolume).toBeCloseTo(4064 + 6 * 6 * 5, 2);

      // Forced invalid fillet & chamfer error paths must rollback cleanly with zero handle leaks.
      const handlesBeforeErrors = kernel.getActiveShapeCount();
      const boxEdges = session.getFeatureEdges(boxId);
      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            params: {
              targetFeatureId: boxId,
              edges: [toEdgeSelector(boxEdges[0]!)],
              radius: 50,
            },
          },
        }),
      ).toThrow(TopologyOperationError);
      expect(kernel.getActiveShapeCount()).toBe(handlesBeforeErrors);

      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'chamfer',
            params: {
              targetFeatureId: boxId,
              edges: [toEdgeSelector(boxEdges[0]!)],
              mode: { kind: 'symmetric', distance: 50 },
            },
          },
        }),
      ).toThrow(TopologyOperationError);
      expect(kernel.getActiveShapeCount()).toBe(handlesBeforeErrors);
    } finally {
      session.dispose(false);
      expect(kernel.getActiveShapeCount()).toBe(0);
      kernel.dispose();
    }
  });

  it('evaluates all DatumPlane & DatumAxis modes with zero WASM handles, supports Sketch-on-DatumPlane and Revolve-around-DatumAxis', async () => {
    const kernel = await createOcctWasmKernel();
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      // 1. Pure analytical datums must allocate ZERO OCCT shape handles.
      const dpOffsetEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'offsetFromPlane',
              basePlane: { kind: 'origin', plane: 'XY' },
              offset: 10,
            },
          },
        },
      });
      const dpOffsetId = dpOffsetEval.lastAddedFeatureId!;
      const offsetFrame = session.getDatumPlaneFrame(dpOffsetId);
      expectRightHandedOrthonormal(offsetFrame);
      expect(vecDist(offsetFrame.origin, [0, 0, 10])).toBeLessThan(1e-9);
      expect(vecDist(offsetFrame.normal, [0, 0, 1])).toBeLessThan(1e-9);

      const dpFlipEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'offsetFromPlane',
              basePlane: { kind: 'origin', plane: 'XY' },
              offset: 20,
              flipNormal: true,
            },
          },
        },
      });
      const flipFrame = session.getDatumPlaneFrame(dpFlipEval.lastAddedFeatureId!);
      expectRightHandedOrthonormal(flipFrame);
      expect(vecDist(flipFrame.origin, [0, 0, 20])).toBeLessThan(1e-9);
      expect(vecDist(flipFrame.normal, [0, 0, -1])).toBeLessThan(1e-9);

      const dp3PtEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'throughThreePoints',
              p1: [1, 2, 3],
              p2: [5, 2, 3],
              p3: [1, 6, 3],
            },
          },
        },
      });
      const threePtFrame = session.getDatumPlaneFrame(dp3PtEval.lastAddedFeatureId!);
      expectRightHandedOrthonormal(threePtFrame);
      expect(vecDist(threePtFrame.origin, [1, 2, 3])).toBeLessThan(1e-9);
      expect(vecDist(threePtFrame.normal, [0, 0, 1])).toBeLessThan(1e-9);

      const dpMidEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'midPlane',
              planeA: { kind: 'origin', plane: 'XY', offset: 0 },
              planeB: { kind: 'datumPlane', datumFeatureId: dpOffsetId },
            },
          },
        },
      });
      const midFrame = session.getDatumPlaneFrame(dpMidEval.lastAddedFeatureId!);
      expectRightHandedOrthonormal(midFrame);
      expect(vecDist(midFrame.origin, [0, 0, 5])).toBeLessThan(1e-9);
      expect(vecDist(midFrame.normal, [0, 0, 1])).toBeLessThan(1e-9);

      const daTwoPtEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumAxis',
          params: {
            definition: {
              kind: 'twoPoints',
              start: [0, 0, 0],
              end: [0, 0, 15],
            },
          },
        },
      });
      const daZId = daTwoPtEval.lastAddedFeatureId!;
      const daZ = session.getDatumAxisFrame(daZId);
      expect(vecDist(daZ.origin, [0, 0, 0])).toBeLessThan(1e-9);
      expect(vecDist(daZ.direction, [0, 0, 1])).toBeLessThan(1e-9);

      const daIntersectEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumAxis',
          params: {
            definition: {
              kind: 'planeIntersection',
              planeA: { kind: 'origin', plane: 'XZ', offset: -4 }, // y = +4
              planeB: { kind: 'origin', plane: 'YZ', offset: 7 }, // x = +7
            },
          },
        },
      });
      const daInt = session.getDatumAxisFrame(daIntersectEval.lastAddedFeatureId!);
      expect(daInt.origin[0]).toBeCloseTo(7, 9);
      expect(daInt.origin[1]).toBeCloseTo(4, 9);
      expect(Math.abs(vecDot(daInt.direction, [0, 0, 1]))).toBeCloseTo(1, 9);

      // Zero WASM shape handles for a datum-only document!
      expect(kernel.getActiveShapeCount()).toBe(0);

      // Collinear 3-point plane & parallel plane intersection must fail cleanly.
      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'datumPlane',
            params: {
              definition: {
                kind: 'throughThreePoints',
                p1: [0, 0, 0],
                p2: [5, 0, 0],
                p3: [10, 0, 0],
              },
            },
          },
        }),
      ).toThrow(RangeError);

      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'datumAxis',
            params: {
              definition: {
                kind: 'planeIntersection',
                planeA: { kind: 'origin', plane: 'XY', offset: 0 },
                planeB: { kind: 'origin', plane: 'XY', offset: 10 },
              },
            },
          },
        }),
      ).toThrow(TopologyOperationError);
      expect(kernel.getActiveShapeCount()).toBe(0);

      // 2. Solid-referenced datums: normalToEdgeAtParam + cylinderFaceAxis.
      const cylEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'cylinder',
          params: { radius: 5, height: 12, origin: [15, -8, 4] },
        },
      });
      const cylId = cylEval.lastAddedFeatureId!;
      const cylFaces = session.getFeatureFaces(cylId);
      const lateralFace = cylFaces.find((f) => f.surfaceKind === 'cylinder')!;
      expect(lateralFace).toBeDefined();

      const daCylEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumAxis',
          params: {
            definition: {
              kind: 'cylinderFaceAxis',
              sourceFeatureId: cylId,
              face: toFaceSelector(lateralFace),
            },
          },
        },
      });
      const daCyl = session.getDatumAxisFrame(daCylEval.lastAddedFeatureId!);
      expect(daCyl.origin[0]).toBeCloseTo(15, 6);
      expect(daCyl.origin[1]).toBeCloseTo(-8, 6);
      expect(Math.abs(vecDot(daCyl.direction, [0, 0, 1]))).toBeCloseTo(1, 6);

      const boxEval = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 10, depth: 6, height: 4 } },
      });
      const boxId = boxEval.lastAddedFeatureId!;
      const xEdge = session
        .getFeatureEdges(boxId)
        .find((e) => !e.isSeam && Math.abs(e.tangent[0]) > 0.99 && Math.abs(e.midPoint[2] - 4) < 1e-4)!;
      expect(xEdge).toBeDefined();

      const dpEdgeEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'normalToEdgeAtParam',
              sourceFeatureId: boxId,
              edge: toEdgeSelector(xEdge),
              normalizedParam: 0.5,
            },
          },
        },
      });
      const edgeFrame = session.getDatumPlaneFrame(dpEdgeEval.lastAddedFeatureId!);
      expectRightHandedOrthonormal(edgeFrame);
      expect(vecDist(edgeFrame.origin, xEdge.midPoint)).toBeLessThan(1e-6);
      expect(Math.abs(vecDot(edgeFrame.normal, [1, 0, 0]))).toBeCloseTo(1, 6);

      // 3. Sketch on DatumPlane -> Extrude (exact 20x10x5 = 1000 mm^3 at z in [10, 15]).
      const rect = createRectangleSketchPrimitives([0, 0], 20, 10, {
        idPrefix: 'dp-rect',
        fixOrigin: true,
        constrainDimensions: true,
      });
      const skOnDatumEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'datumPlane', datumFeatureId: dpOffsetId },
            entities: rect.entities,
            constraints: rect.constraints,
          },
        },
      });
      const extEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: skOnDatumEval.lastAddedFeatureId!,
            extent: { kind: 'blind', distance: 5, direction: 'normal' },
            operation: 'new',
          },
        },
      });
      const extFeat = extEval.features.find((f) => f.id === extEval.lastAddedFeatureId)!;
      expect(extFeat.volume).toBeCloseTo(1000, 3);
      expect(extFeat.boundingBox!.min[2]).toBeCloseTo(10, 4);
      expect(extFeat.boundingBox!.max[2]).toBeCloseTo(15, 4);

      // 4. Revolve a sketch around DatumAxis (twoPoints Z axis):
      // Rectangle x in [6, 10], y in [0, 8] on XZ -> exact annular cylinder volume = pi * (10^2 - 6^2) * 8.
      const revRect = createRectangleSketchPrimitives([6, 0], 4, 8, {
        idPrefix: 'rev-rect',
        fixOrigin: true,
        constrainDimensions: true,
      });
      const revSkEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XZ' },
            entities: revRect.entities,
            constraints: revRect.constraints,
          },
        },
      });
      const revEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'revolve',
          params: {
            sketchFeatureId: revSkEval.lastAddedFeatureId!,
            axis: { kind: 'datumAxis', datumFeatureId: daZId },
            angleRad: 2 * Math.PI,
            direction: 'positive',
            operation: 'new',
          },
        },
      });
      const revFeat = revEval.features.find((f) => f.id === revEval.lastAddedFeatureId)!;
      const expectedAnnulusVol = Math.PI * (10 * 10 - 6 * 6) * 8;
      expect(revFeat.volume).toBeCloseTo(expectedAnnulusVol, 1);
    } finally {
      session.dispose(false);
      expect(kernel.getActiveShapeCount()).toBe(0);
      kernel.dispose();
    }
  });

  it('mirrors solids across Origin and DatumPlane in new, replace (keepOriginal=false), and join modes with non-colliding tags', async () => {
    const kernel = await createOcctWasmKernel();
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      // (a) Offset asymmetric box mirrored across Origin YZ (x = 0) with keepOriginal: true, operation: 'new'.
      const bossEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          params: { width: 10, depth: 6, height: 8, origin: [4, 0, 0] },
        },
      });
      const bossId = bossEval.lastAddedFeatureId!;
      const bossVol = 10 * 6 * 8;

      const mirrorNewEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'mirror',
          params: {
            targetFeatureId: bossId,
            plane: { kind: 'origin', plane: 'YZ' },
            keepOriginal: true,
            operation: 'new',
          },
        },
      });
      const mirrorNewId = mirrorNewEval.lastAddedFeatureId!;
      const mirrorNewFeat = mirrorNewEval.features.find((f) => f.id === mirrorNewId)!;
      expect(mirrorNewFeat.volume).toBeCloseTo(bossVol, 3);
      expect(mirrorNewEval.totalVisibleVolume).toBeCloseTo(2 * bossVol, 3);
      expect(mirrorNewFeat.boundingBox!.min[0]).toBeCloseTo(-14, 4);
      expect(mirrorNewFeat.boundingBox!.max[0]).toBeCloseTo(-4, 4);

      const mirrorFaces = session.getFeatureFaces(mirrorNewId);
      expect(mirrorFaces.every((f) => f.topoTag.startsWith(`${mirrorNewId}:mirror:`))).toBe(true);

      // (b) Mirror across a DatumPlane at x = 2 with keepOriginal: false (replaces original).
      const dpEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'offsetFromPlane',
              basePlane: { kind: 'origin', plane: 'YZ' },
              offset: 2,
            },
          },
        },
      });
      const dpId = dpEval.lastAddedFeatureId!;
      session.undo(); // Undo datum? Wait - keep datum, test undo/redo right here cleanly:
      session.redo();

      // Remove mirrorNew to test clean keepOriginal: false on bossId.
      session.execute({ type: 'DELETE_FEATURE', featureId: mirrorNewId });
      const mirrorReplaceEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'mirror',
          params: {
            targetFeatureId: bossId,
            plane: { kind: 'datumPlane', datumFeatureId: dpId },
            keepOriginal: false,
            operation: 'new',
          },
        },
      });
      const mirrorReplaceFeat = mirrorReplaceEval.features.find(
        (f) => f.id === mirrorReplaceEval.lastAddedFeatureId,
      )!;
      expect(mirrorReplaceEval.totalVisibleVolume).toBeCloseTo(bossVol, 3);
      // Reflecting [4, 14] across x = 2 maps to [-10, 0].
      expect(mirrorReplaceFeat.boundingBox!.min[0]).toBeCloseTo(-10, 4);
      expect(mirrorReplaceFeat.boundingBox!.max[0]).toBeCloseTo(0, 4);

      // (c) Mirror a box touching x = 0 with operation: 'join' -> single fused solid of volume 2*V with unique tags.
      const touchEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          params: { width: 10, depth: 8, height: 6, origin: [0, 0, 0] },
        },
      });
      const touchId = touchEval.lastAddedFeatureId!;
      const joinEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'mirror',
          params: {
            targetFeatureId: touchId,
            plane: { kind: 'origin', plane: 'YZ' },
            keepOriginal: true,
            operation: 'join',
          },
        },
      });
      const joinId = joinEval.lastAddedFeatureId!;
      const joinFeat = joinEval.features.find((f) => f.id === joinId)!;
      expect(joinFeat.volume).toBeCloseTo(2 * 10 * 8 * 6, 2);
      expect(joinFeat.boundingBox!.min[0]).toBeCloseTo(-10, 4);
      expect(joinFeat.boundingBox!.max[0]).toBeCloseTo(10, 4);

      const joinFaces = session.getFeatureFaces(joinId);
      const joinTagSet = new Set(joinFaces.map((f) => f.topoTag));
      expect(joinTagSet.size).toBe(joinFaces.length);

      // Undo join restores un-joined touch box.
      const undone = session.undo();
      expect(undone.features.some((f) => f.id === joinId)).toBe(false);
      const redone = session.redo();
      expect(redone.features.some((f) => f.id === joinId)).toBe(true);
    } finally {
      session.dispose(false);
      expect(kernel.getActiveShapeCount()).toBe(0);
      kernel.dispose();
    }
  });

  it('evaluates 1D & 2D LinearPattern in bodies mode (with downstream Fillet on compound) and fuse mode', async () => {
    const kernel = await createOcctWasmKernel();
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      // 1D pattern: 4x box (6x6x10, V = 360) spaced 15 mm along +X.
      const seedEval = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 6, depth: 6, height: 10 } },
      });
      const seedId = seedEval.lastAddedFeatureId!;

      const pat1DEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'linearPattern',
          params: {
            targetFeatureId: seedId,
            direction1: [1, 0, 0],
            spacing1: 15,
            count1: 4,
            mode: 'bodies',
          },
        },
      });
      const pat1DId = pat1DEval.lastAddedFeatureId!;
      expect(pat1DEval.totalVisibleVolume).toBeCloseTo(4 * 360, 2);
      expect(pat1DEval.boundingBox!.min[0]).toBeCloseTo(0, 4);
      expect(pat1DEval.boundingBox!.max[0]).toBeCloseTo(51, 4); // 3 * 15 + 6

      // Downstream Fillet on one vertical edge of instance 2 (x = 30..36) of the patterned compound!
      const patEdges = session.getFeatureEdges(pat1DId);
      const inst2Edge = patEdges.find(
        (e) =>
          !e.isSeam &&
          e.topoTag.includes(`${pat1DId}:inst2:`) &&
          Math.abs(e.tangent[2]) > 0.99,
      )!;
      expect(inst2Edge).toBeDefined();

      const filletRadius = 1.0;
      const filletEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          params: {
            targetFeatureId: pat1DId,
            edges: [toEdgeSelector(inst2Edge)],
            radius: filletRadius,
          },
        },
      });
      const expectedFilletDelta = (1 - Math.PI / 4) * filletRadius * filletRadius * 10;
      expect(filletEval.totalVisibleVolume).toBeCloseTo(4 * 360 - expectedFilletDelta, 2);

      // Undo fillet & update to 2D 3x2 grid.
      session.undo();
      const pat2DEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: pat1DId,
        patch: {
          kind: 'linearPattern',
          params: {
            targetFeatureId: seedId,
            direction1: [1, 0, 0],
            spacing1: 12,
            count1: 3,
            direction2: [0, 1, 0],
            spacing2: 10,
            count2: 2,
            mode: 'bodies',
          },
        },
      });
      expect(pat2DEval.totalVisibleVolume).toBeCloseTo(6 * 360, 2);
      expect(pat2DEval.boundingBox!.max[0]).toBeCloseTo(30, 4); // 2 * 12 + 6
      expect(pat2DEval.boundingBox!.max[1]).toBeCloseTo(16, 4); // 1 * 10 + 6

      // Overlapping struts in mode: 'fuse': 3x (10x4x5) spaced 8 mm -> length 26 x 4 x 5 = 520 mm^3.
      const strutEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          params: { width: 10, depth: 4, height: 5, origin: [0, 40, 0] },
        },
      });
      const strutId = strutEval.lastAddedFeatureId!;
      const fusePatEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'linearPattern',
          params: {
            targetFeatureId: strutId,
            direction1: [1, 0, 0],
            spacing1: 8,
            count1: 3,
            mode: 'fuse',
          },
        },
      });
      const fuseFeat = fusePatEval.features.find((f) => f.id === fusePatEval.lastAddedFeatureId)!;
      expect(fuseFeat.volume).toBeCloseTo(26 * 4 * 5, 2);
    } finally {
      session.dispose(false);
      expect(kernel.getActiveShapeCount()).toBe(0);
      kernel.dispose();
    }
  });

  it('evaluates CircularPattern equalFullCircle, totalSpan, and stepAngle around cylinderFaceAxis DatumAxis in bodies & fuse modes', async () => {
    const kernel = await createOcctWasmKernel();
    const session = new DocumentSession(kernel, [], { precisionProfile: 'horology' });
    try {
      // Central hub cylinder defines a cylinderFaceAxis DatumAxis at Z through (0, 0, 0).
      const hubEval = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'cylinder', params: { radius: 4, height: 5 } },
      });
      const hubId = hubEval.lastAddedFeatureId!;
      const cylFace = session
        .getFeatureFaces(hubId)
        .find((f) => f.surfaceKind === 'cylinder')!;
      const axisEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumAxis',
          params: {
            definition: {
              kind: 'cylinderFaceAxis',
              sourceFeatureId: hubId,
              face: toFaceSelector(cylFace),
            },
          },
        },
      });
      const axisId = axisEval.lastAddedFeatureId!;

      // Radial tooth lug centered at (13, 0, 2.5): angle 0°.
      const lugEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          params: { width: 6, depth: 4, height: 5, origin: [10, -2, 0] },
        },
      });
      const lugId = lugEval.lastAddedFeatureId!;
      const lugVol = 6 * 4 * 5;

      const extractInstanceAnglesDeg = (patternFeatureId: string, count: number): number[] => {
        const faces = session.getFeatureFaces(patternFeatureId);
        const angles: number[] = [];
        for (let k = 0; k < count; k++) {
          const topFace = faces.find(
            (f) => f.topoTag === `${patternFeatureId}:inst${String(k)}:${lugId}:box:zMax`,
          );
          expect(topFace).toBeDefined();
          let deg = (Math.atan2(topFace!.centroid[1], topFace!.centroid[0]) * 180) / Math.PI;
          if (deg < -1e-6) {
            deg += 360;
          }
          angles.push(deg);
        }
        return angles;
      };

      // (a) equalFullCircle: count = 6 -> exact 0°, 60°, 120°, 180°, 240°, 300°.
      const eqEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'circularPattern',
          params: {
            targetFeatureId: lugId,
            axis: { kind: 'datumAxis', datumFeatureId: axisId },
            count: 6,
            spacing: { kind: 'equalFullCircle' },
            mode: 'bodies',
          },
        },
      });
      const patId = eqEval.lastAddedFeatureId!;
      const eqFeat = eqEval.features.find((f) => f.id === patId)!;
      expect(eqFeat.volume).toBeCloseTo(6 * lugVol, 3);
      const eqAngles = extractInstanceAnglesDeg(patId, 6);
      for (let k = 0; k < 6; k++) {
        expect(eqAngles[k]).toBeCloseTo(k * 60, 4);
      }

      // (b) totalSpan: 90° (pi/2) with count = 4 -> exact 0°, 30°, 60°, 90°
      // (explicitly proving we do NOT suffer from raw occt.circularPattern's 0°..67.5° quirk!).
      const spanEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: patId,
        patch: {
          kind: 'circularPattern',
          params: {
            targetFeatureId: lugId,
            axis: { kind: 'datumAxis', datumFeatureId: axisId },
            count: 4,
            spacing: { kind: 'totalSpan', totalAngleRad: Math.PI / 2 },
            mode: 'bodies',
          },
        },
      });
      const spanFeat = spanEval.features.find((f) => f.id === patId)!;
      expect(spanFeat.volume).toBeCloseTo(4 * lugVol, 3);
      const spanAngles = extractInstanceAnglesDeg(patId, 4);
      expect(spanAngles[0]).toBeCloseTo(0, 4);
      expect(spanAngles[1]).toBeCloseTo(30, 4);
      expect(spanAngles[2]).toBeCloseTo(60, 4);
      expect(spanAngles[3]).toBeCloseTo(90, 4);

      // (c) stepAngle: 45° (pi/4) with count = 4 -> exact 0°, 45°, 90°, 135°.
      const stepEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: patId,
        patch: {
          kind: 'circularPattern',
          params: {
            targetFeatureId: lugId,
            axis: { kind: 'datumAxis', datumFeatureId: axisId },
            count: 4,
            spacing: { kind: 'stepAngle', stepAngleRad: Math.PI / 4 },
            mode: 'bodies',
          },
        },
      });
      const stepFeat = stepEval.features.find((f) => f.id === patId)!;
      expect(stepFeat.volume).toBeCloseTo(4 * lugVol, 3);
      const stepAngles = extractInstanceAnglesDeg(patId, 4);
      expect(stepAngles[0]).toBeCloseTo(0, 4);
      expect(stepAngles[1]).toBeCloseTo(45, 4);
      expect(stepAngles[2]).toBeCloseTo(90, 4);
      expect(stepAngles[3]).toBeCloseTo(135, 4);

      // (d) mode: 'fuse' cross pattern: 4 overlapping spokes [0, 12] x [-2, 2] x [0, 4].
      // 2D union area = 4*(10*4) + (4*4) = 176 mm^2 -> volume = 704.0 mm^3.
      const spokeEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          params: { width: 12, depth: 4, height: 4, origin: [0, -2, 0] },
        },
      });
      const spokeId = spokeEval.lastAddedFeatureId!;
      const crossEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'circularPattern',
          params: {
            targetFeatureId: spokeId,
            axis: { kind: 'datumAxis', datumFeatureId: axisId },
            count: 4,
            spacing: { kind: 'equalFullCircle' },
            mode: 'fuse',
          },
        },
      });
      const crossId = crossEval.lastAddedFeatureId!;
      const crossFeat = crossEval.features.find((f) => f.id === crossId)!;
      expect(crossFeat.volume).toBeCloseTo(704, 2);

      // Multi-step undo/redo verification.
      const afterUndo1 = session.undo();
      expect(afterUndo1.features.some((f) => f.id === crossId)).toBe(false);
      const afterUndo2 = session.undo();
      expect(afterUndo2.features.some((f) => f.id === spokeId)).toBe(false);
      session.redo();
      const afterRedo2 = session.redo();
      expect(afterRedo2.features.find((f) => f.id === crossId)!.volume).toBeCloseTo(704, 2);
    } finally {
      session.dispose(false);
      expect(kernel.getActiveShapeCount()).toBe(0);
      kernel.dispose();
    }
  });
});
