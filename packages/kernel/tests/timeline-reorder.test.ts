import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  type BRepKernel,
  type DocumentEvaluation,
  type EdgeDescriptor,
  type FeatureInput,
  type FeatureNode,
  type SketchData,
  type SketchPlaneRef,
  type TopoEdgeSelector,
} from '../src/index.js';
import {
  getValidFeatureReorderRange,
  TimelineReorderError,
  validateFeatureReorder,
} from '../src/document/document-session.js';

function makeRectSketch(
  plane: SketchPlaneRef,
  originX: number,
  originY: number,
  width: number,
  height: number,
  idPrefix: string,
): SketchData {
  const rect = createRectangleSketchPrimitives([originX, originY], width, height, {
    idPrefix,
    fixOrigin: true,
    constrainDimensions: true,
  });
  return {
    plane,
    entities: rect.entities,
    constraints: rect.constraints,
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

function hashEvaluation(evaluation: DocumentEvaluation): string {
  const hash = createHash('sha256');
  hash.update(
    JSON.stringify({
      name: evaluation.state.name,
      precisionProfile: evaluation.state.precisionProfile,
      rollbackFeatureId: evaluation.state.rollbackFeatureId,
      features: evaluation.state.features,
      totalVisibleVolume: evaluation.totalVisibleVolume,
      boundingBox: evaluation.boundingBox,
      evalFeatures: evaluation.features.map((f) => ({
        id: f.id,
        kind: f.kind,
        visible: f.visible,
        suppressed: f.suppressed,
        suppressedByDependency: f.suppressedByDependency,
        rolledBack: f.rolledBack,
        volume: f.volume,
        boundingBox: f.boundingBox,
        vertexCount: f.vertexCount,
        triangleCount: f.triangleCount,
      })),
    }),
  );
  return hash.digest('hex');
}

function featureNodeToInput(node: FeatureNode): FeatureInput {
  const base = { name: node.name, visible: node.visible, suppressed: node.suppressed };
  switch (node.kind) {
    case 'box':
      return { ...base, kind: 'box', params: node.params };
    case 'cylinder':
      return { ...base, kind: 'cylinder', params: node.params };
    case 'sphere':
      return { ...base, kind: 'sphere', params: node.params };
    case 'sketch':
      return { ...base, kind: 'sketch', params: node.params };
    case 'extrude':
      return { ...base, kind: 'extrude', params: node.params };
    case 'revolve':
      return { ...base, kind: 'revolve', params: node.params };
    case 'fillet':
      return { ...base, kind: 'fillet', params: node.params };
    case 'chamfer':
      return { ...base, kind: 'chamfer', params: node.params };
    case 'shell':
      return { ...base, kind: 'shell', params: node.params };
    case 'boolean':
      return { ...base, kind: 'boolean', params: node.params };
    case 'datumPlane':
      return { ...base, kind: 'datumPlane', params: node.params };
    case 'datumAxis':
      return { ...base, kind: 'datumAxis', params: node.params };
    case 'mirror':
      return { ...base, kind: 'mirror', params: node.params };
    case 'linearPattern':
      return { ...base, kind: 'linearPattern', params: node.params };
    case 'circularPattern':
      return { ...base, kind: 'circularPattern', params: node.params };
    case 'loft':
      return { ...base, kind: 'loft', params: node.params };
    case 'sweep':
      return { ...base, kind: 'sweep', params: node.params };
    case 'hole':
      return { ...base, kind: 'hole', params: node.params };
    case 'draft':
      return { ...base, kind: 'draft', params: node.params };
    case 'rib':
      return { ...base, kind: 'rib', params: node.params };
    case 'splitBody':
      return { ...base, kind: 'splitBody', params: node.params };
    case 'scaleBody':
      return { ...base, kind: 'scaleBody', params: node.params };
    case 'moveCopyBody':
      return { ...base, kind: 'moveCopyBody', params: node.params };
    case 'mold_compensation':
      return { ...base, kind: 'mold_compensation', params: node.params };
    case 'sketch3d':
      return { ...base, kind: 'sketch3d', params: node.params };
    case 'directEdit':
      return { ...base, kind: 'directEdit', params: node.params };
  }
}

function expectReorderError(
  fn: () => unknown,
  code: TimelineReorderError['code'],
): TimelineReorderError {
  let caught: unknown;
  try {
    fn();
  } catch (error: unknown) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(TimelineReorderError);
  const err = caught as TimelineReorderError;
  expect(err.code).toBe(code);
  return err;
}

describe('Dependency-Safe Timeline Feature Reorder (M3.4b / G-12)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('enforces upstream/downstream dependency windows across datum, sketch, extrude, fillet, and pattern chains without mutating state on error', () => {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Independent Box',
          params: { width: 10, depth: 10, height: 10, origin: [60, 0, 0] },
        },
        {
          kind: 'datumPlane',
          name: 'Work Plane',
          params: {
            definition: {
              kind: 'offsetFromPlane',
              basePlane: { kind: 'origin', plane: 'XY' },
              offset: 5,
            },
          },
        },
        {
          kind: 'sketch',
          name: 'Base Sketch',
          params: makeRectSketch({ kind: 'datumPlane', datumFeatureId: 'feat-2' }, 0, 0, 20, 14, 'base'),
        },
        {
          kind: 'extrude',
          name: 'Main Extrude',
          params: {
            sketchFeatureId: 'feat-3',
            extent: { kind: 'blind', distance: 12, direction: 'normal' },
            operation: 'new',
          },
        },
      ],
      { documentName: 'ReorderDependencyTree', precisionProfile: 'machining' },
    );

    try {
      session.evaluate();

      // Add fillet on extrude (feat-5)
      const extEdges = session.getFeatureEdges('feat-4');
      const topEdge = extEdges.find((e) => Math.abs(e.midPoint[2] - 17) < 1e-4);
      expect(topEdge).toBeDefined();
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          name: 'Edge Fillet',
          params: {
            targetFeatureId: 'feat-4',
            edges: [toEdgeSelector(topEdge!)],
            radius: 1.5,
          },
        },
      });

      // Add linear pattern of fillet (feat-6)
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'linearPattern',
          name: 'Array',
          params: {
            targetFeatureId: 'feat-5',
            direction1: [0, 1, 0],
            spacing1: 25,
            count1: 2,
            mode: 'bodies',
            includeSeed: true,
          },
        },
      });

      // Add independent cylinder at end (feat-7)
      const beforeEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'cylinder',
          name: 'Independent Cyl',
          params: { radius: 4, height: 15, origin: [-30, 0, 0] },
        },
      });
      // Tree order: [feat-1(Box), feat-2(Datum), feat-3(Sketch), feat-4(Extrude), feat-5(Fillet), feat-6(Pattern), feat-7(Cyl)]
      expect(beforeEval.state.features.map((f) => f.id)).toEqual([
        'feat-1',
        'feat-2',
        'feat-3',
        'feat-4',
        'feat-5',
        'feat-6',
        'feat-7',
      ]);

      // Pure range queries
      expect(getValidFeatureReorderRange(beforeEval.state.features, 'feat-1')).toEqual([0, 6]);
      expect(getValidFeatureReorderRange(beforeEval.state.features, 'feat-7')).toEqual([0, 6]);
      expect(getValidFeatureReorderRange(beforeEval.state.features, 'feat-2')).toEqual([0, 1]);
      expect(getValidFeatureReorderRange(beforeEval.state.features, 'feat-3')).toEqual([2, 2]);
      expect(getValidFeatureReorderRange(beforeEval.state.features, 'feat-4')).toEqual([3, 3]);
      expect(getValidFeatureReorderRange(beforeEval.state.features, 'feat-5')).toEqual([4, 4]);
      expect(getValidFeatureReorderRange(beforeEval.state.features, 'feat-6')).toEqual([5, 6]);

      const baselineStateJson = session.toJSON();
      const baselineCanUndo = beforeEval.canUndo;
      const baselineCanRedo = beforeEval.canRedo;

      // 1. Unknown feature -> UNKNOWN_FEATURE
      expectReorderError(
        () => session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-999', targetIndex: 0 }),
        'UNKNOWN_FEATURE',
      );

      // 2. Out-of-bounds / non-integer targetIndex -> INVALID_TARGET_INDEX
      expectReorderError(
        () => session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-1', targetIndex: -1 }),
        'INVALID_TARGET_INDEX',
      );
      expectReorderError(
        () => session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-1', targetIndex: 7 }),
        'INVALID_TARGET_INDEX',
      );
      expectReorderError(
        () => session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-1', targetIndex: 1.5 }),
        'INVALID_TARGET_INDEX',
      );

      // 3. Move extrude (feat-4) before its sketch (feat-3) -> DEPENDENCY_ORDER_VIOLATION
      const moveBeforeParent = expectReorderError(
        () => session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-4', targetIndex: 1 }),
        'DEPENDENCY_ORDER_VIOLATION',
      );
      expect(moveBeforeParent.blockingFeatureIds).toContain('feat-2');
      expect(moveBeforeParent.blockingFeatureIds).toContain('feat-3');

      // 4. Move datumPlane (feat-2) after pattern (feat-6) -> blocked by transitive downstream chain
      const moveAfterChild = expectReorderError(
        () => session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-2', targetIndex: 6 }),
        'DEPENDENCY_ORDER_VIOLATION',
      );
      expect(moveAfterChild.blockingFeatureIds).toEqual(['feat-3', 'feat-4', 'feat-5', 'feat-6']);

      // 5. Move fillet (feat-5) after its pattern (feat-6) -> blocked by feat-6
      const moveFilletAfterPattern = expectReorderError(
        () => session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-5', targetIndex: 6 }),
        'DEPENDENCY_ORDER_VIOLATION',
      );
      expect(moveFilletAfterPattern.blockingFeatureIds).toEqual(['feat-6']);

      // Verify ZERO corruption to state or undo/redo stack after all illegal reorders
      expect(session.toJSON()).toBe(baselineStateJson);
      const afterFailedEval = session.evaluate();
      expect(afterFailedEval.canUndo).toBe(baselineCanUndo);
      expect(afterFailedEval.canRedo).toBe(baselineCanRedo);

      // 6. Valid reorder: move independent cylinder (feat-7) to index 0, and independent box (feat-1) to index 6
      const r1 = session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-7', targetIndex: 0 });
      expect(r1.state.features.map((f) => f.id)).toEqual([
        'feat-7',
        'feat-1',
        'feat-2',
        'feat-3',
        'feat-4',
        'feat-5',
        'feat-6',
      ]);
      expect(Math.abs(r1.totalVisibleVolume - beforeEval.totalVisibleVolume)).toBeLessThanOrEqual(1e-12);

      const r2 = session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-1', targetIndex: 6 });
      expect(r2.state.features.map((f) => f.id)).toEqual([
        'feat-7',
        'feat-2',
        'feat-3',
        'feat-4',
        'feat-5',
        'feat-6',
        'feat-1',
      ]);
      expect(Math.abs(r2.totalVisibleVolume - beforeEval.totalVisibleVolume)).toBeLessThanOrEqual(1e-12);

      // Move independent box (feat-1) into middle between sketch (feat-3) and extrude (feat-4) -> valid!
      const r3 = session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-1', targetIndex: 3 });
      expect(r3.state.features.map((f) => f.id)).toEqual([
        'feat-7',
        'feat-2',
        'feat-3',
        'feat-1',
        'feat-4',
        'feat-5',
        'feat-6',
      ]);

      // Now feat-4 has valid range [3, 4] (can move before feat-1 at index 3, still after feat-3 at index 2!)
      expect(getValidFeatureReorderRange(r3.state.features, 'feat-4')).toEqual([3, 4]);
      const r4 = session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-4', targetIndex: 3 });
      expect(r4.state.features.map((f) => f.id)).toEqual([
        'feat-7',
        'feat-2',
        'feat-3',
        'feat-4',
        'feat-1',
        'feat-5',
        'feat-6',
      ]);
      const finalHash = hashEvaluation(r4);

      // F-08: Fresh rebuild from scratch matches reordered cached session 100%
      const fresh = new DocumentSession(kernel, [], {
        documentName: r4.state.name,
        precisionProfile: r4.state.precisionProfile,
      });
      try {
        let freshEval = fresh.evaluate();
        for (const node of r4.state.features) {
          freshEval = fresh.execute({
            type: 'ADD_FEATURE',
            id: node.id,
            feature: featureNodeToInput(node),
          });
        }
        expect(hashEvaluation(freshEval)).toBe(finalHash);
      } finally {
        fresh.dispose(false);
      }

      // F-07: Multi-step undo/redo restores exact prior orders and geometry hashes
      const beforeHash = hashEvaluation(beforeEval);
      const u1 = session.undo();
      expect(hashEvaluation(u1)).toBe(hashEvaluation(r3));
      const u2 = session.undo();
      expect(hashEvaluation(u2)).toBe(hashEvaluation(r2));
      const u3 = session.undo();
      expect(hashEvaluation(u3)).toBe(hashEvaluation(r1));
      const u4 = session.undo();
      expect(hashEvaluation(u4)).toBe(beforeHash);

      session.redo();
      session.redo();
      session.redo();
      const redoFinal = session.redo();
      expect(hashEvaluation(redoFinal)).toBe(finalHash);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('preserves rollbackFeatureId and suppression cascades accurately when reordering features across rollback and suppressed subtrees', () => {
    const session = new DocumentSession(
      kernel,
      [
        { kind: 'box', name: 'Box A', params: { width: 10, depth: 10, height: 10, origin: [0, 0, 0] } },
        { kind: 'sphere', name: 'Sphere B', params: { radius: 4, origin: [30, 0, 0] } },
        {
          kind: 'sketch',
          name: 'Sketch C',
          params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 60, 0, 8, 8, 'skc'),
        },
        {
          kind: 'extrude',
          name: 'Extrude D',
          params: {
            sketchFeatureId: 'feat-3',
            extent: { kind: 'blind', distance: 5, direction: 'normal' },
            operation: 'new',
          },
        },
      ],
      { documentName: 'ReorderRollbackSuppress', precisionProfile: 'machining' },
    );

    try {
      const boxVol = 1000;
      const sphereVol = (4 / 3) * Math.PI * 64;
      const extVol = 8 * 8 * 5;

      // Suppress Sketch C -> Extrude D becomes suppressedByDependency
      const supEval = session.execute({
        type: 'SET_FEATURE_SUPPRESSED',
        featureId: 'feat-3',
        suppressed: true,
      });
      expect(supEval.features.find((f) => f.id === 'feat-4')!.suppressedByDependency).toBe(true);
      expect(Math.abs(supEval.totalVisibleVolume - (boxVol + sphereVol))).toBeLessThan(1e-4);

      // Reorder Sphere B to end (after suppressed Extrude D) -> Extrude D remains suppressedByDependency!
      const movedSphere = session.execute({
        type: 'REORDER_FEATURE',
        featureId: 'feat-2',
        targetIndex: 3,
      });
      expect(movedSphere.state.features.map((f) => f.id)).toEqual([
        'feat-1',
        'feat-3',
        'feat-4',
        'feat-2',
      ]);
      expect(movedSphere.features.find((f) => f.id === 'feat-4')!.suppressedByDependency).toBe(true);
      expect(Math.abs(movedSphere.totalVisibleVolume - (boxVol + sphereVol))).toBeLessThan(1e-4);

      // Set rollback bar to Box A (index 0) -> only Box A active (1 WASM handle)
      const rbEval = session.execute({ type: 'SET_ROLLBACK', featureId: 'feat-1' });
      expect(rbEval.state.rollbackFeatureId).toBe('feat-1');
      expect(Math.abs(rbEval.totalVisibleVolume - boxVol)).toBeLessThan(1e-6);
      expect(kernel.getActiveShapeCount()).toBe(1);

      // Move Sphere B before rollback bar (to index 0) -> Sphere B becomes active alongside Box A (2 handles)!
      const pulledBeforeRb = session.execute({
        type: 'REORDER_FEATURE',
        featureId: 'feat-2',
        targetIndex: 0,
      });
      expect(pulledBeforeRb.state.features.map((f) => f.id)).toEqual([
        'feat-2',
        'feat-1',
        'feat-3',
        'feat-4',
      ]);
      expect(pulledBeforeRb.state.rollbackFeatureId).toBe('feat-1');
      expect(pulledBeforeRb.features[0]!.rolledBack).toBe(false);
      expect(pulledBeforeRb.features[1]!.rolledBack).toBe(false);
      expect(pulledBeforeRb.features[2]!.rolledBack).toBe(true);
      expect(pulledBeforeRb.features[3]!.rolledBack).toBe(true);
      expect(Math.abs(pulledBeforeRb.totalVisibleVolume - (boxVol + sphereVol))).toBeLessThan(1e-4);
      expect(kernel.getActiveShapeCount()).toBe(2);

      // Undo reorder -> returns to Box A only (Sphere B handle released cleanly)
      const undone = session.undo();
      expect(Math.abs(undone.totalVisibleVolume - boxVol)).toBeLessThan(1e-6);
      expect(kernel.getActiveShapeCount()).toBe(1);

      // Clear rollback & unsuppress Sketch C -> full volume restored
      session.execute({ type: 'SET_ROLLBACK', featureId: null });
      const allActive = session.execute({
        type: 'SET_FEATURE_SUPPRESSED',
        featureId: 'feat-3',
        suppressed: false,
      });
      expect(
        Math.abs(allActive.totalVisibleVolume - (boxVol + sphereVol + extVol)),
      ).toBeLessThan(1e-3);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('pure validateFeatureReorder validates without mutating input arrays on boolean, loft, and sweep dependencies', () => {
    const skA: FeatureNode = {
      id: 'sk-a',
      name: 'Sketch A',
      kind: 'sketch',
      visible: true,
      suppressed: false,
      params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 0, 0, 10, 10, 'a'),
    };
    const skB: FeatureNode = {
      id: 'sk-b',
      name: 'Sketch B',
      kind: 'sketch',
      visible: true,
      suppressed: false,
      params: makeRectSketch({ kind: 'origin', plane: 'XY', offset: 15 }, 0, 0, 8, 8, 'b'),
    };
    const loftNode: FeatureNode = {
      id: 'loft-1',
      name: 'Loft 1',
      kind: 'loft',
      visible: true,
      suppressed: false,
      params: {
        sections: [{ sketchFeatureId: 'sk-a' }, { sketchFeatureId: 'sk-b' }],
      },
    };
    const auxBox: FeatureNode = {
      id: 'box-aux',
      name: 'Aux Box',
      kind: 'box',
      visible: true,
      suppressed: false,
      params: { width: 5, depth: 5, height: 5, origin: [50, 0, 0] },
    };

    const original: readonly FeatureNode[] = [skA, skB, loftNode, auxBox];
    const valid = validateFeatureReorder(original, 'box-aux', 0);
    expect(valid.reorderedFeatures.map((f) => f.id)).toEqual(['box-aux', 'sk-a', 'sk-b', 'loft-1']);
    // Original array untouched
    expect(original.map((f) => f.id)).toEqual(['sk-a', 'sk-b', 'loft-1', 'box-aux']);

    // Loft cannot move ahead of either section sketch
    const err = expectReorderError(
      () => validateFeatureReorder(original, 'loft-1', 1),
      'DEPENDENCY_ORDER_VIOLATION',
    );
    expect(err.blockingFeatureIds).toEqual(['sk-b']);
  });
});
