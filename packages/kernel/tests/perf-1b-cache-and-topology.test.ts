import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  type BRepKernel,
  type FeatureInput,
  type PrecisionProfileId,
} from '../src/index.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('PERF-1b lazy topology, mesh cache isolation & adapter metadata cache regressions', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('preserves exact volume, persistent topology tags, and warm==cold parity across horology, machining, and leather profiles', () => {
    const profiles: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];

    for (const profileId of profiles) {
      const scale = profileId === 'horology' ? 0.1 : profileId === 'leather' ? 2.0 : 1.0;
      const rect = createRectangleSketchPrimitives([20 * scale, 10 * scale], 12 * scale, 10 * scale, {
        idPrefix: `perf1b-${profileId}`,
        fixOrigin: true,
        constrainDimensions: true,
      });

      const inputs: readonly FeatureInput[] = [
        {
          kind: 'box',
          name: 'Plate',
          params: {
            width: 60 * scale,
            depth: 30 * scale,
            height: 10 * scale,
            origin: [0, 0, 0],
          },
        },
        {
          kind: 'sketch',
          name: 'PocketSketch',
          params: {
            plane: { kind: 'origin', plane: 'XY', offset: 10 * scale },
            entities: rect.entities,
            constraints: rect.constraints,
          },
        },
        {
          kind: 'extrude',
          name: 'PocketCut',
          params: {
            sketchFeatureId: 'feat-2',
            extent: { kind: 'blind', distance: 4 * scale, direction: 'reverse' },
            operation: 'cut',
            targetFeatureIds: ['feat-1'],
          },
        },
      ];

      const warm = new DocumentSession(kernel, inputs, {
        documentName: `Warm-${profileId}`,
        precisionProfile: profileId,
      });
      const cold = new DocumentSession(kernel, inputs, {
        documentName: `Warm-${profileId}`,
        precisionProfile: profileId,
      });

      try {
        warm.evaluate();
        // Edit leaf feature twice without inspecting topology in between (lazy fast path).
        warm.execute({
          type: 'UPDATE_FEATURE',
          featureId: 'feat-3',
          patch: {
            kind: 'extrude',
            params: {
              sketchFeatureId: 'feat-2',
              extent: { kind: 'blind', distance: 6 * scale, direction: 'reverse' },
              operation: 'cut',
              targetFeatureIds: ['feat-1'],
            },
          },
        });
        const warmFinal = warm.execute({
          type: 'UPDATE_FEATURE',
          featureId: 'feat-3',
          patch: {
            kind: 'extrude',
            params: {
              sketchFeatureId: 'feat-2',
              extent: { kind: 'blind', distance: 5 * scale, direction: 'reverse' },
              operation: 'cut',
              targetFeatureIds: ['feat-1'],
            },
          },
        });

        // Build matching cold session directly at final depth = 5 * scale.
        const coldFinal = cold.execute({
          type: 'UPDATE_FEATURE',
          featureId: 'feat-3',
          patch: {
            kind: 'extrude',
            params: {
              sketchFeatureId: 'feat-2',
              extent: { kind: 'blind', distance: 5 * scale, direction: 'reverse' },
              operation: 'cut',
              targetFeatureIds: ['feat-1'],
            },
          },
        });

        const expectedVolume = 60 * 30 * 10 * scale ** 3 - 12 * 10 * 5 * scale ** 3;
        expect(warmFinal.totalVisibleVolume).toBeCloseTo(expectedVolume, 5);
        expect(coldFinal.totalVisibleVolume).toBeCloseTo(expectedVolume, 5);
        expect(warm.isFeatureValid('feat-3')).toBe(true);
        expect(cold.isFeatureValid('feat-3')).toBe(true);

        // Materialize lazy topology tags on both and assert exact equality.
        const warmFaces = warm.getFeatureFaces('feat-3');
        const coldFaces = cold.getFeatureFaces('feat-3');
        const warmEdges = warm.getFeatureEdges('feat-3');
        const coldEdges = cold.getFeatureEdges('feat-3');

        expect(warmFaces.map((f) => f.topoTag)).toEqual(coldFaces.map((f) => f.topoTag));
        expect(warmEdges.map((e) => e.topoTag)).toEqual(coldEdges.map((e) => e.topoTag));

        // Add downstream fillet using a lazily-materialized edge tag on feat-3.
        const targetEdge = warmEdges.find(
          (e) => !e.isSeam && Math.abs(e.tangent[2]) > 0.99 && e.length > 4 * scale,
        );
        expect(targetEdge).toBeDefined();
        const filletedEval = warm.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            name: 'CornerFillet',
            params: {
              targetFeatureId: 'feat-3',
              radius: 0.5 * scale,
              edges: [
                {
                  topoTag: targetEdge!.topoTag,
                  edgeIndex: targetEdge!.edgeIndex,
                  midPointHint: targetEdge!.midPoint,
                  tangentHint: targetEdge!.tangent,
                  lengthHint: targetEdge!.length,
                },
              ],
            },
          },
        });
        expect(filletedEval.totalVisibleVolume).toBeLessThan(expectedVolume);
        expect(warm.isFeatureValid('feat-4')).toBe(true);
        expect(warm.getFeatureFaces('feat-4').length).toBeGreaterThan(warmFaces.length);

        // Undo & redo must remain deterministic and valid.
        const afterUndo = warm.undo();
        expect(afterUndo.totalVisibleVolume).toBeCloseTo(expectedVolume, 5);
        const afterRedo = warm.redo();
        expect(afterRedo.totalVisibleVolume).toBeCloseTo(filletedEval.totalVisibleVolume, 8);
      } finally {
        warm.dispose(false);
        cold.dispose(false);
      }
      assertZeroLeaks(kernel);
    }
  });

  it('returns isolated standalone TypedArray copies from the mesh cache and respects tessellation option changes', () => {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'BlockA',
          params: { width: 20, depth: 15, height: 10, origin: [0, 0, 0] },
        },
        {
          kind: 'sphere',
          name: 'SphereB',
          params: { radius: 8, origin: [40, 0, 0] },
        },
      ],
      { documentName: 'MeshCacheIsolation', precisionProfile: 'machining' },
    );

    try {
      const eval1 = session.evaluate();
      const mesh1 = eval1.features[0]?.mesh;
      expect(mesh1).not.toBeNull();
      expect(mesh1!.faceGroups).toBeDefined();
      const expectedPositions = new Float32Array(mesh1!.positions);
      const expectedNormals = new Float32Array(mesh1!.normals);
      const expectedIndices = new Uint32Array(mesh1!.indices);
      const expectedFaceGroups = new Int32Array(mesh1!.faceGroups!);

      // Mutate returned buffers to verify cache cannot be poisoned or detached by Worker transfer.
      mesh1!.positions.fill(-999);
      mesh1!.normals.fill(0);
      mesh1!.indices.fill(0);
      mesh1!.faceGroups!.fill(-1);

      const eval2 = session.evaluate();
      const mesh2 = eval2.features[0]?.mesh;
      expect(mesh2).not.toBeNull();
      expect(mesh2!.faceGroups).toBeDefined();
      expect(mesh2!.positions.buffer).not.toBe(mesh1!.positions.buffer);
      expect(mesh2!.normals.buffer).not.toBe(mesh1!.normals.buffer);
      expect(mesh2!.indices.buffer).not.toBe(mesh1!.indices.buffer);
      expect(mesh2!.faceGroups!.buffer).not.toBe(mesh1!.faceGroups!.buffer);
      expect(mesh2!.positions).toEqual(expectedPositions);
      expect(mesh2!.normals).toEqual(expectedNormals);
      expect(mesh2!.indices).toEqual(expectedIndices);
      expect(mesh2!.faceGroups).toEqual(expectedFaceGroups);

      // Requesting finer tessellation options must not serve the coarser cached mesh.
      const defaultSphere = eval1.features[1]?.mesh;
      expect(defaultSphere).not.toBeNull();
      const fineSphere = session.tessellateFeatureWithFaces('feat-2', {
        linearDeflection: 0.002,
        angularDeflection: 0.08,
      });
      expect(fineSphere.triangleCount).toBeGreaterThan(defaultSphere!.triangleCount);

      // Switching precision profile updates default tessellation and invalidates body cache cleanly.
      const leatherEval = session.execute({
        type: 'SET_PRECISION_PROFILE',
        profile: 'leather',
      });
      const leatherSphereMesh = leatherEval.features[1]?.mesh;
      expect(leatherSphereMesh).not.toBeNull();
      expect(defaultSphere!.triangleCount).toBeGreaterThan(leatherSphereMesh!.triangleCount);
    } finally {
      session.dispose(false);
    }
    assertZeroLeaks(kernel);
  });

  it('invalidates adapter edge-adjacency and spherical-face caches cleanly on releaseShape with zero leaks', () => {
    const cylId = kernel.createCylinder({ radius: 10, height: 20, origin: [0, 0, 0] });
    try {
      const edges1 = kernel.getEdgeDescriptors(cylId);
      const edges2 = kernel.getEdgeDescriptors(cylId);
      expect(edges2).toEqual(edges1);
      expect(edges1.some((e) => e.isSeam)).toBe(true);

      // Fillet a non-seam circular edge after cached edge-adjacency lookup.
      const rimEdge = edges1.find((e) => !e.isSeam && e.curveKind === 'circle');
      expect(rimEdge).toBeDefined();
      const filleted = kernel.filletShape(cylId, [{ edgeIndex: rimEdge!.edgeIndex, radius: 1.5 }], 0.01);
      try {
        expect(kernel.isValidShape(filleted.shapeId)).toBe(true);
      } finally {
        kernel.releaseShape(filleted.shapeId);
      }
    } finally {
      kernel.releaseShape(cylId);
    }
    assertZeroLeaks(kernel);

    // Create a sphere then release, then create a box (exercising potential arena handle reuse).
    const sphereId = kernel.createSphere({ radius: 12, origin: [0, 0, 0] });
    let sphereTris = 0;
    try {
      const m1 = kernel.tessellate(sphereId, { linearDeflection: 0.05, angularDeflection: 0.25 });
      const m2 = kernel.tessellateWithFaces(sphereId, { linearDeflection: 0.05, angularDeflection: 0.25 });
      expect(m1.triangleCount).toBeGreaterThan(100);
      expect(m2.triangleCount).toBe(m1.triangleCount);
      sphereTris = m1.triangleCount;
    } finally {
      kernel.releaseShape(sphereId);
    }
    assertZeroLeaks(kernel);

    const boxId = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [0, 0, 0] });
    try {
      const boxEdges = kernel.getEdgeDescriptors(boxId);
      expect(boxEdges).toHaveLength(12);
      expect(boxEdges.every((e) => !e.isSeam)).toBe(true);
      const boxMesh = kernel.tessellateWithFaces(boxId, { linearDeflection: 0.05, angularDeflection: 0.25 });
      expect(boxMesh.triangleCount).toBe(12);
      expect(boxMesh.triangleCount).toBeLessThan(sphereTris);
    } finally {
      kernel.releaseShape(boxId);
    }
    assertZeroLeaks(kernel);
  });
});
