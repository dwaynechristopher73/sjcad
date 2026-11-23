import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, DocumentSession, type BRepKernel } from '../src/index.js';

describe('DocumentSession multi-primitive feature tree & deterministic undo/redo', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('supports adding, editing, hiding, deleting Box/Cylinder/Sphere with deterministic undo/redo and STEP export', () => {
    const cylVol = Math.PI * 10 * 10 * 30;
    const sphVol = (4 / 3) * Math.PI * 10 * 10 * 10;

    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Box 1',
          params: { width: 20, depth: 30, height: 40, origin: [0, 0, 0] },
        },
      ],
      { documentName: 'TestPart' },
    );

    try {
      // 1. Initial evaluation
      const initial = session.evaluate();
      expect(initial.state.name).toBe('TestPart');
      expect(initial.featureCount).toBe(1);
      expect(initial.visibleFeatureCount).toBe(1);
      expect(Math.abs(initial.totalVisibleVolume - 24_000)).toBeLessThan(1e-6);
      expect(initial.canUndo).toBe(false);
      expect(initial.canRedo).toBe(false);
      expect(kernel.getActiveShapeCount()).toBe(1);
      const boxId = initial.features[0]!.id;

      // 2. ADD_FEATURE: Cylinder
      const withCyl = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'cylinder',
          params: { radius: 10, height: 30, origin: [40, 15, 0] },
        },
      });
      expect(withCyl.featureCount).toBe(2);
      expect(withCyl.visibleFeatureCount).toBe(2);
      expect(withCyl.lastAddedFeatureId).toBe('feat-2');
      expect(withCyl.features[1]!.name).toBe('Cylinder 1');
      expect(Math.abs(withCyl.totalVisibleVolume - (24_000 + cylVol))).toBeLessThan(1e-6);
      expect(withCyl.canUndo).toBe(true);
      expect(withCyl.canRedo).toBe(false);
      expect(kernel.getActiveShapeCount()).toBe(2);
      const cylId = withCyl.lastAddedFeatureId!;

      // 3. ADD_FEATURE: Sphere
      const withSphere = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sphere',
          params: { radius: 10, origin: [80, 15, 10] },
        },
      });
      expect(withSphere.featureCount).toBe(3);
      expect(withSphere.visibleFeatureCount).toBe(3);
      expect(withSphere.features[2]!.name).toBe('Sphere 1');
      expect(Math.abs(withSphere.totalVisibleVolume - (24_000 + cylVol + sphVol))).toBeLessThan(1e-6);
      expect(kernel.getActiveShapeCount()).toBe(3);
      const sphereId = withSphere.lastAddedFeatureId!;

      // Compound STEP export of all 3 visible bodies must release temporary compound handle.
      const compoundStep = session.exportStep({ schema: 'AP214' });
      expect(compoundStep.trimStart().startsWith('ISO-10303-21;')).toBe(true);
      expect(compoundStep.trimEnd().endsWith('END-ISO-10303-21;')).toBe(true);
      expect((compoundStep.match(/MANIFOLD_SOLID_BREP/g) ?? []).length).toBeGreaterThanOrEqual(3);
      expect(kernel.getActiveShapeCount()).toBe(3);

      // Single-feature STEP export of the cylinder.
      const singleStep = session.exportStep({ featureId: cylId, schema: 'AP242' });
      expect(singleStep.trimStart().startsWith('ISO-10303-21;')).toBe(true);
      expect(singleStep.trimEnd().endsWith('END-ISO-10303-21;')).toBe(true);
      expect(kernel.getActiveShapeCount()).toBe(3);

      // 4. UPDATE_FEATURE: Resize Box 1 to 10x10x10 and rename
      const editedBox = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: boxId,
        patch: {
          kind: 'box',
          name: 'Base Block',
          params: { width: 10, depth: 10, height: 10, origin: [0, 0, 0] },
        },
      });
      expect(editedBox.features[0]!.name).toBe('Base Block');
      expect(Math.abs(editedBox.features[0]!.volume - 1_000)).toBeLessThan(1e-6);
      expect(Math.abs(editedBox.totalVisibleVolume - (1_000 + cylVol + sphVol))).toBeLessThan(1e-6);
      expect(kernel.getActiveShapeCount()).toBe(3);

      // 5. TOGGLE_FEATURE_VISIBILITY: Hide Cylinder
      const hiddenCyl = session.execute({
        type: 'TOGGLE_FEATURE_VISIBILITY',
        featureId: cylId,
      });
      expect(hiddenCyl.featureCount).toBe(3);
      expect(hiddenCyl.visibleFeatureCount).toBe(2);
      expect(hiddenCyl.features[1]!.visible).toBe(false);
      expect(hiddenCyl.features[1]!.mesh).toBeNull();
      expect(hiddenCyl.features[1]!.triangleCount).toBe(0);
      expect(Math.abs(hiddenCyl.totalVisibleVolume - (1_000 + sphVol))).toBeLessThan(1e-6);

      // 6. DELETE_FEATURE: Delete Sphere
      const deletedSphere = session.execute({
        type: 'DELETE_FEATURE',
        featureId: sphereId,
      });
      expect(deletedSphere.featureCount).toBe(2);
      expect(deletedSphere.visibleFeatureCount).toBe(1);
      expect(Math.abs(deletedSphere.totalVisibleVolume - 1_000)).toBeLessThan(1e-6);
      expect(kernel.getActiveShapeCount()).toBe(2);

      // 7. Multi-step deterministic UNDO across all 5 mutations
      const u1 = session.undo(); // restores Sphere (Cyl still hidden, Box still 10x10x10)
      expect(u1.featureCount).toBe(3);
      expect(u1.visibleFeatureCount).toBe(2);
      expect(Math.abs(u1.totalVisibleVolume - (1_000 + sphVol))).toBeLessThan(1e-6);
      expect(u1.canRedo).toBe(true);

      const u2 = session.undo(); // shows Cylinder again
      expect(u2.visibleFeatureCount).toBe(3);
      expect(u2.features[1]!.visible).toBe(true);
      expect(u2.features[1]!.mesh).not.toBeNull();
      expect(Math.abs(u2.totalVisibleVolume - (1_000 + cylVol + sphVol))).toBeLessThan(1e-6);

      const u3 = session.undo(); // restores Box 1 to 20x30x40 and name 'Box 1'
      expect(u3.features[0]!.name).toBe('Box 1');
      expect(Math.abs(u3.totalVisibleVolume - (24_000 + cylVol + sphVol))).toBeLessThan(1e-6);

      const u4 = session.undo(); // removes Sphere
      expect(u4.featureCount).toBe(2);
      expect(Math.abs(u4.totalVisibleVolume - (24_000 + cylVol))).toBeLessThan(1e-6);

      const u5 = session.undo(); // removes Cylinder -> back to initial
      expect(u5.featureCount).toBe(1);
      expect(Math.abs(u5.totalVisibleVolume - 24_000)).toBeLessThan(1e-6);
      expect(u5.canUndo).toBe(false);
      expect(u5.canRedo).toBe(true);
      expect(kernel.getActiveShapeCount()).toBe(1);

      // 8. Multi-step deterministic REDO back to final state
      session.redo(); // +Cyl
      session.redo(); // +Sphere
      session.redo(); // Edit Box
      session.redo(); // Hide Cyl
      const r5 = session.redo(); // Delete Sphere
      expect(r5.featureCount).toBe(2);
      expect(r5.visibleFeatureCount).toBe(1);
      expect(r5.features[0]!.name).toBe('Base Block');
      expect(Math.abs(r5.totalVisibleVolume - 1_000)).toBeLessThan(1e-6);
      expect(r5.canUndo).toBe(true);
      expect(r5.canRedo).toBe(false);

      // 9. Executing a new command after undo clears redo history deterministically
      session.undo();
      const branched = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          params: { width: 5, depth: 5, height: 5, origin: [-20, 0, 0] },
        },
      });
      expect(branched.canRedo).toBe(false);
      expect(Math.abs(branched.totalVisibleVolume - (1_000 + sphVol + 125))).toBeLessThan(1e-6);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('rejects STEP export when all features are hidden or deleted and validates error cases', () => {
    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 10, depth: 10, height: 10 } },
    ]);
    try {
      const initial = session.evaluate();
      const boxId = initial.features[0]!.id;

      // Reject mismatched kind patch
      expect(() =>
        session.execute({
          type: 'UPDATE_FEATURE',
          featureId: boxId,
          patch: { kind: 'sphere', params: { radius: 5 } },
        }),
      ).toThrow(/Cannot update feature/);

      // Hide the only solid -> STEP export without featureId must fail cleanly
      const hidden = session.execute({
        type: 'TOGGLE_FEATURE_VISIBILITY',
        featureId: boxId,
        visible: false,
      });
      expect(hidden.visibleFeatureCount).toBe(0);
      expect(hidden.boundingBox).toBeNull();
      expect(() => session.exportStep()).toThrow(/No visible solid features to export/);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('returns normalized monotonic faceGroups on evaluated visible solids with zero handle leaks', () => {
    const session = new DocumentSession(kernel, [
      {
        kind: 'box',
        name: 'Box 1',
        params: { width: 20, depth: 30, height: 40, origin: [0, 0, 0] },
      },
    ]);
    try {
      const evaluation = session.evaluate();
      const boxFeature = evaluation.features[0]!;
      expect(boxFeature.mesh).not.toBeNull();
      const mesh = boxFeature.mesh!;
      expect(mesh.faceGroups).toBeInstanceOf(Int32Array);
      expect(mesh.faceCount).toBe(6);

      const faceGroups = mesh.faceGroups!;
      expect(faceGroups.length).toBe(6 * 3);

      let prevTriEnd = 0;
      const seenFaces = new Set<number>();
      for (let g = 0; g < 6; g++) {
        const triStart = faceGroups[g * 3]!;
        const triCount = faceGroups[g * 3 + 1]!;
        const faceIndex = faceGroups[g * 3 + 2]!;
        expect(triStart).toBeGreaterThanOrEqual(prevTriEnd);
        expect(triCount).toBeGreaterThan(0);
        expect(faceIndex).toBeGreaterThanOrEqual(0);
        expect(faceIndex).toBeLessThan(6);
        seenFaces.add(faceIndex);
        prevTriEnd = triStart + triCount;
      }
      expect(prevTriEnd).toBe(mesh.triangleCount);
      expect(seenFaces.size).toBe(6);

      const planarFaces = session.getFeaturePlanarFaces(boxFeature.id);
      expect(planarFaces.length).toBe(6);
      for (const face of planarFaces) {
        expect(seenFaces.has(face.faceIndex)).toBe(true);
      }
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });
});
