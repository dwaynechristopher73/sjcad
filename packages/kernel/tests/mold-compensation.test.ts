import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel } from '../src/adapter/occt-wasm-kernel.js';
import {
  deserializeDocument,
  serializeDocument,
} from '../src/document/document-persistence.js';
import { DocumentSession } from '../src/document/document-session.js';
import {
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  defaultFeatureName,
  normalizeMoldCompensationParams,
  type MoldCompensationFeatureParams,
} from '../src/document/feature-schema.js';
import {
  getExpectedBindingDimension,
  resolveFeatureWithBindings,
} from '../src/document/parameter-bindings.js';
import { getDirectFeatureDependencies } from '../src/document/timeline-reorder.js';
import type { BRepKernel, ShapeId } from '../src/port/brep-kernel.js';

function makeMoldParams(
  targetFeatureId: string,
  overrides?: Partial<MoldCompensationFeatureParams>,
): MoldCompensationFeatureParams {
  return {
    targetFeatureId,
    materialId: 'C83600',
    role: 'positive-pattern',
    enabled: true,
    scaleMode: 'auto-material',
    resolvedScale: [1.0156, 1.0156, 1.0156],
    anchor: 'origin',
    keepNominalBody: false,
    ...overrides,
  };
}

describe('Wave 13 Track B — Step 0 Anisotropic Spike & Mode B mold_compensation', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('Wave 16 gp_GTrsf upgrade: scaleShapeAnisotropic scales [1.004,1.010,1.015] natively without averaging & round-trips STEP AP242', () => {
    const matrix: readonly [
      number, number, number, number,
      number, number, number, number,
      number, number, number, number,
    ] = [1.004, 0, 0, 0, 0, 1.01, 0, 0, 0, 0, 1.01, 0];

    const handles: ShapeId[] = [];
    const track = (id: ShapeId): ShapeId => {
      handles.push(id);
      return id;
    };

    try {
      const box = track(kernel.createBox({ width: 50, depth: 50, height: 50 }));
      const cyl = track(kernel.createCylinder({ radius: 25, height: 50 }));
      const edges = kernel.getEdgeDescriptors(box);
      const filleted = kernel.filletShape(box, [{ edgeIndex: edges[0]!.edgeIndex, radius: 3 }], 1e-3);
      track(filleted.shapeId);

      // Historical reference: transformShape (gp_Trsf::SetValues) orthonormalizes non-uniform diagonal to cbrt(det).
      const cbrtScale = Math.cbrt(1.004 * 1.01 * 1.01);
      for (const shape of [box, cyl, filleted.shapeId]) {
        const transformed = kernel.transformShape(shape, matrix);
        track(transformed.shapeId);
        const bbox = kernel.getBoundingBox(transformed.shapeId);
        const dx = bbox.max[0] - bbox.min[0];
        const dy = bbox.max[1] - bbox.min[1];
        const dz = bbox.max[2] - bbox.min[2];
        expect(Math.abs(dx - 50 * cbrtScale)).toBeLessThan(1e-5);
        expect(Math.abs(dy - 50 * cbrtScale)).toBeLessThan(1e-5);
        expect(Math.abs(dz - 50 * cbrtScale)).toBeLessThan(1e-5);
      }

      // Isotropic fast-path on scaleShapeAnisotropic delegates cleanly to scaleShape (<= 1e-6 mm)
      const iso = kernel.scaleShapeAnisotropic(box, [0, 0, 0], [1.0156, 1.0156, 1.0156]);
      track(iso.shapeId);
      expect(kernel.isValidShape(iso.shapeId)).toBe(true);
      const isoBox = kernel.getBoundingBox(iso.shapeId);
      expect(Math.abs(isoBox.max[0] - isoBox.min[0] - 50.78)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(isoBox.max[1] - isoBox.min[1] - 50.78)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(isoBox.max[2] - isoBox.min[2] - 50.78)).toBeLessThanOrEqual(1e-6);

      // Wave 16: Anisotropic B-Rep scaling via gp_GTrsf preserves exact per-axis dimensions & volume (<= 1e-8 rel)
      const aniso = kernel.scaleShapeAnisotropic(box, [25, 25, 25], [1.004, 1.01, 1.015]);
      track(aniso.shapeId);
      expect(kernel.isValidShape(aniso.shapeId)).toBe(true);
      const anisoBox = kernel.getBoundingBox(aniso.shapeId);
      expect(Math.abs(anisoBox.max[0] - anisoBox.min[0] - 50.2)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(anisoBox.max[1] - anisoBox.min[1] - 50.5)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(anisoBox.max[2] - anisoBox.min[2] - 50.75)).toBeLessThanOrEqual(1e-6);
      const expectedAnisoVol = 50 * 50 * 50 * 1.004 * 1.01 * 1.015;
      expect(
        Math.abs(kernel.getVolume(aniso.shapeId) - expectedAnisoVol) / expectedAnisoVol,
      ).toBeLessThanOrEqual(1e-8);
      // Anchor [25, 25, 25] stays fixed
      expect(Math.abs(0.5 * (anisoBox.min[0] + anisoBox.max[0]) - 25)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(0.5 * (anisoBox.min[1] + anisoBox.max[1]) - 25)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(0.5 * (anisoBox.min[2] + anisoBox.max[2]) - 25)).toBeLessThanOrEqual(1e-6);

      // STEP AP242 deterministic round-trip (K-08) on anisotropic B-Rep solid
      const stepA = kernel.exportStep(aniso.shapeId, { schema: 'AP242' });
      const stepB = kernel.exportStep(aniso.shapeId, { schema: 'AP242' });
      expect(stepA).toBe(stepB);
      const reimported = track(kernel.importStep(stepA));
      expect(kernel.isValidShape(reimported)).toBe(true);
      const reVol = kernel.getVolume(reimported);
      expect(Math.abs(reVol - expectedAnisoVol) / expectedAnisoVol).toBeLessThanOrEqual(1e-6);
      const reBox = kernel.getBoundingBox(reimported);
      expect(Math.abs(reBox.max[0] - reBox.min[0] - 50.2)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(reBox.max[1] - reBox.min[1] - 50.5)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(reBox.max[2] - reBox.min[2] - 50.75)).toBeLessThanOrEqual(1e-6);

      // Non-positive / non-finite scale factors rejected with RangeError
      expect(() => kernel.scaleShapeAnisotropic(box, [0, 0, 0], [0, 1, 1])).toThrow(RangeError);
      expect(() => kernel.scaleShapeAnisotropic(box, [0, 0, 0], [-1, 1, 1])).toThrow(RangeError);
      expect(() => kernel.scaleShapeAnisotropic(box, [0, 0, 0], [1, Number.NaN, 1])).toThrow(RangeError);
    } finally {
      for (const h of handles) {
        kernel.releaseShape(h);
      }
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('evaluates shrinking (C83600 1.0156x) and expanding (hydrocal-fgr95 0.99850225x) 50 mm cubes within <= 1e-6 mm & P-13 = 0', () => {
    const session = new DocumentSession(kernel, [], { precisionProfile: 'horology' });
    try {
      const boxEval = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 50, depth: 50, height: 50, origin: [0, 0, 0] } },
      });
      const boxId = boxEval.lastAddedFeatureId!;

      // 1. C83600 Shrinking metal -> Scale UP 1.0156x -> 50.780000 mm
      const compEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'mold_compensation',
          params: makeMoldParams(boxId, {
            materialId: 'C83600',
            resolvedScale: [1.0156, 1.0156, 1.0156],
            anchor: 'origin',
          }),
        },
      });
      const compId = compEval.lastAddedFeatureId!;
      const compFeat = compEval.features.find((f) => f.id === compId)!;
      expect(compFeat.kind).toBe('mold_compensation');
      expect(compFeat.name).toBe('Mold Compensation 1');
      expect(compFeat.boundingBox).not.toBeNull();
      const bbox = compFeat.boundingBox!;
      expect(Math.abs(bbox.max[0] - bbox.min[0] - 50.78)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(bbox.max[1] - bbox.min[1] - 50.78)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(bbox.max[2] - bbox.min[2] - 50.78)).toBeLessThanOrEqual(1e-6);
      const expectedVol = 50 * 50 * 50 * 1.0156 ** 3;
      expect(Math.abs(compFeat.volume - expectedVol) / expectedVol).toBeLessThanOrEqual(1e-6);
      expect(compFeat.activeMoldCompensation).toEqual({
        featureId: compId,
        featureName: 'Mold Compensation 1',
        materialId: 'C83600',
        role: 'positive-pattern',
        scale: [1.0156, 1.0156, 1.0156],
      });
      expect(compEval.visibleFeatureCount).toBe(1);

      // 2. Expanding Hydrocal FGR-95 (+0.15% -> S = 1/1.0015 = 0.9985022466300549x -> 49.925112 mm)
      const hydroScale = 1 / 1.0015;
      const expandEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: compId,
        patch: {
          kind: 'mold_compensation',
          params: makeMoldParams(boxId, {
            materialId: 'hydrocal-fgr95',
            role: 'mold-cavity',
            resolvedScale: [hydroScale, hydroScale, hydroScale],
            anchor: 'centroid',
          }),
        },
      });
      const expFeat = expandEval.features.find((f) => f.id === compId)!;
      const expBox = expFeat.boundingBox!;
      const expectedDim = 50 * hydroScale; // 49.9251123315...
      expect(Math.abs(expBox.max[0] - expBox.min[0] - expectedDim)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(expBox.max[1] - expBox.min[1] - expectedDim)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(expBox.max[2] - expBox.min[2] - expectedDim)).toBeLessThanOrEqual(1e-6);
      // Centroid anchor preserves center at [25, 25, 25]
      expect(Math.abs((expBox.min[0] + expBox.max[0]) / 2 - 25)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs((expBox.min[1] + expBox.max[1]) / 2 - 25)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs((expBox.min[2] + expBox.max[2]) / 2 - 25)).toBeLessThanOrEqual(1e-6);
      expect(expFeat.activeMoldCompensation?.materialId).toBe('hydrocal-fgr95');

      // 3. F-07 Deterministic Undo/Redo
      const undone = session.undo();
      const undoneFeat = undone.features.find((f) => f.id === compId)!;
      expect(Math.abs(undoneFeat.boundingBox!.max[0] - undoneFeat.boundingBox!.min[0] - 50.78)).toBeLessThanOrEqual(1e-6);
      const redone = session.redo();
      const redoneFeat = redone.features.find((f) => f.id === compId)!;
      expect(Math.abs(redoneFeat.boundingBox!.max[0] - redoneFeat.boundingBox!.min[0] - expectedDim)).toBeLessThanOrEqual(1e-6);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('handles enabled: false & [1,1,1] zero-handle passthrough, keepNominalBody: true, and native anisotropic gp_GTrsf Mode B', () => {
    const session = new DocumentSession(kernel);
    try {
      const boxEval = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 50, depth: 50, height: 50 } },
      });
      const boxId = boxEval.lastAddedFeatureId!;
      const handlesAfterBox = kernel.getActiveShapeCount();
      const wasmAfterBox = kernel.getWasmShapeCount();

      // enabled: false -> zero extra WASM handles, nominal 50.000 mm, activeMoldCompensation undefined
      const disabledEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'mold_compensation',
          params: makeMoldParams(boxId, { enabled: false }),
        },
      });
      const compId = disabledEval.lastAddedFeatureId!;
      expect(kernel.getActiveShapeCount()).toBe(handlesAfterBox);
      expect(kernel.getWasmShapeCount()).toBe(wasmAfterBox);
      const disabledFeat = disabledEval.features.find((f) => f.id === compId)!;
      expect(disabledFeat.activeMoldCompensation).toBeUndefined();
      expect(Math.abs(disabledFeat.boundingBox!.max[0] - disabledFeat.boundingBox!.min[0] - 50)).toBeLessThanOrEqual(1e-6);

      // identity [1, 1, 1] with enabled: true -> zero-handle passthrough
      const idEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: compId,
        patch: {
          kind: 'mold_compensation',
          params: makeMoldParams(boxId, { enabled: true, resolvedScale: [1, 1, 1] }),
        },
      });
      expect(kernel.getActiveShapeCount()).toBe(handlesAfterBox);
      expect(kernel.getWasmShapeCount()).toBe(wasmAfterBox);
      expect(idEval.features.find((f) => f.id === compId)!.activeMoldCompensation).toBeUndefined();

      // keepNominalBody: true with active scaling -> BOTH nominal & compensated solids remain visible
      const keepEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: compId,
        patch: {
          kind: 'mold_compensation',
          params: makeMoldParams(boxId, {
            enabled: true,
            keepNominalBody: true,
            resolvedScale: [1.0156, 1.0156, 1.0156],
          }),
        },
      });
      expect(keepEval.visibleFeatureCount).toBe(2);
      const nominalFeat = keepEval.features.find((f) => f.id === boxId)!;
      const scaledFeat = keepEval.features.find((f) => f.id === compId)!;
      expect(nominalFeat.activeMoldCompensation).toBeUndefined();
      expect(scaledFeat.activeMoldCompensation).toBeDefined();
      expect(Math.abs(nominalFeat.boundingBox!.max[0] - nominalFeat.boundingBox!.min[0] - 50)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(scaledFeat.boundingBox!.max[0] - scaledFeat.boundingBox!.min[0] - 50.78)).toBeLessThanOrEqual(1e-6);

      // Wave 16: Anisotropic Mode B evaluates natively via gp_GTrsf with exact per-axis spans & volume
      const anisoEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: compId,
        patch: {
          kind: 'mold_compensation',
          params: makeMoldParams(boxId, {
            materialId: 'inj-pa66-gf30',
            scaleMode: 'custom-anisotropic',
            resolvedScale: [1.004, 1.01, 1.015],
            anchor: 'centroid',
          }),
        },
      });
      const anisoFeat = anisoEval.features.find((f) => f.id === compId)!;
      expect(anisoFeat.activeMoldCompensation?.scale).toEqual([1.004, 1.01, 1.015]);
      const aBox = anisoFeat.boundingBox!;
      expect(Math.abs(aBox.max[0] - aBox.min[0] - 50.2)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(aBox.max[1] - aBox.min[1] - 50.5)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(aBox.max[2] - aBox.min[2] - 50.75)).toBeLessThanOrEqual(1e-6);
      const expectedModeBVol = 50 * 50 * 50 * 1.004 * 1.01 * 1.015;
      expect(
        Math.abs(anisoFeat.volume - expectedModeBVol) / expectedModeBVol,
      ).toBeLessThanOrEqual(1e-8);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('propagates activeMoldCompensation across downstream modifying features and clears on suppress, disable, or rollback', () => {
    const session = new DocumentSession(kernel);
    try {
      const boxEval = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 50, depth: 50, height: 50 } },
      });
      const boxId = boxEval.lastAddedFeatureId!;

      const compEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'mold_compensation',
          params: makeMoldParams(boxId, {
            materialId: 'C83600',
            resolvedScale: [1.0156, 1.0156, 1.0156],
          }),
        },
      });
      const compId = compEval.lastAddedFeatureId!;

      // Downstream Fillet
      const edges = session.getFeatureEdges(compId);
      const filletEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          params: {
            targetFeatureId: compId,
            edges: [
              {
                topoTag: edges[0]!.topoTag,
                edgeIndex: edges[0]!.edgeIndex,
                midPointHint: edges[0]!.midPoint,
                tangentHint: edges[0]!.tangent,
                lengthHint: edges[0]!.length,
              },
            ],
            radius: 2,
          },
        },
      });
      const filletId = filletEval.lastAddedFeatureId!;
      expect(filletEval.features.find((f) => f.id === filletId)!.activeMoldCompensation).toEqual({
        featureId: compId,
        featureName: 'Mold Compensation 1',
        materialId: 'C83600',
        role: 'positive-pattern',
        scale: [1.0156, 1.0156, 1.0156],
      });

      // Downstream Chamfer
      const fEdges = session.getFeatureEdges(filletId);
      const sharpEdge = fEdges.find((e) => e.curveKind === 'line')!;
      const chamferEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'chamfer',
          params: {
            targetFeatureId: filletId,
            edges: [
              {
                topoTag: sharpEdge.topoTag,
                edgeIndex: sharpEdge.edgeIndex,
                midPointHint: sharpEdge.midPoint,
                tangentHint: sharpEdge.tangent,
                lengthHint: sharpEdge.length,
              },
            ],
            mode: { kind: 'symmetric', distance: 1 },
          },
        },
      });
      const chamferId = chamferEval.lastAddedFeatureId!;
      expect(chamferEval.features.find((f) => f.id === chamferId)!.activeMoldCompensation?.featureId).toBe(compId);

      // Downstream MoveCopyBody
      const moveEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'moveCopyBody',
          params: {
            targetFeatureId: chamferId,
            copy: false,
            transform: { kind: 'translation', offsetMm: [10, 0, 0] },
          },
        },
      });
      const moveId = moveEval.lastAddedFeatureId!;
      expect(moveEval.features.find((f) => f.id === moveId)!.activeMoldCompensation?.featureId).toBe(compId);

      // Downstream Boolean (union with nominal tool box)
      const toolEval = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 10, depth: 10, height: 10, origin: [10, 0, 0] } },
      });
      const toolId = toolEval.lastAddedFeatureId!;
      const boolEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'boolean',
          params: {
            operation: 'union',
            baseFeatureId: moveId,
            toolFeatureIds: [toolId],
            keepTools: false,
          },
        },
      });
      const boolId = boolEval.lastAddedFeatureId!;
      expect(boolEval.features.find((f) => f.id === boolId)!.activeMoldCompensation?.featureId).toBe(compId);

      // Suppressing mold_compensation clears activeMoldCompensation across the whole chain
      const supEval = session.execute({
        type: 'SET_FEATURE_SUPPRESSED',
        featureId: compId,
        suppressed: true,
      });
      for (const f of supEval.features) {
        expect(f.activeMoldCompensation).toBeUndefined();
      }

      // Unsuppress restores lineage
      const unsupEval = session.execute({
        type: 'SET_FEATURE_SUPPRESSED',
        featureId: compId,
        suppressed: false,
      });
      expect(unsupEval.features.find((f) => f.id === boolId)!.activeMoldCompensation?.featureId).toBe(compId);

      // Disabling enabled: false clears activeMoldCompensation across the whole chain
      const disEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: compId,
        patch: {
          kind: 'mold_compensation',
          params: makeMoldParams(boxId, { enabled: false }),
        },
      });
      for (const f of disEval.features) {
        expect(f.activeMoldCompensation).toBeUndefined();
      }

      // Re-enable then rollback before mold_compensation clears activeMoldCompensation
      session.undo();
      const rbEval = session.execute({
        type: 'SET_ROLLBACK',
        featureId: boxId,
      });
      for (const f of rbEval.features) {
        expect(f.activeMoldCompensation).toBeUndefined();
      }
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('supports E-04 v1 persistence round-trip, parameter bindings, dependencies, and strict bounds validation', () => {
    const session = new DocumentSession(kernel, [], { documentName: 'MoldPart', precisionProfile: 'machining' });
    try {
      const boxEval = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 50, depth: 50, height: 50 } },
      });
      const boxId = boxEval.lastAddedFeatureId!;
      const compEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'mold_compensation',
          params: makeMoldParams(boxId, {
            stageIds: ['dlp-castable-resin', 'jewelry-gypsum-investment', 'C83600'],
            customScale: [1.0156, 1.0156, 1.0156],
          }),
        },
      });
      const compId = compEval.lastAddedFeatureId!;
      const compNode = compEval.state.features.find((f) => f.id === compId)!;

      // Timeline dependency extraction & naming
      expect(getDirectFeatureDependencies(compNode)).toEqual([boxId]);
      expect(defaultFeatureName('mold_compensation', 2)).toBe('Mold Compensation 2');

      // Parameter bindings: customScaleUniform / customScaleX / Y / Z
      expect(getExpectedBindingDimension(compNode, 'customScaleUniform')).toBe('scalar');
      expect(getExpectedBindingDimension(compNode, 'customScaleX')).toBe('scalar');
      expect(getExpectedBindingDimension(compNode, 'customScaleY')).toBe('scalar');
      expect(getExpectedBindingDimension(compNode, 'customScaleZ')).toBe('scalar');
      expect(() => getExpectedBindingDimension(compNode, 'unknown')).toThrow();

      const boundUniform = resolveFeatureWithBindings(
        compNode,
        [{ featureId: compId, targetPath: 'customScaleUniform', expression: 's' }],
        {
          s: {
            name: 's',
            expression: '1.03',
            value: 1.03,
            unit: 'scalar',
            dimension: 'scalar',
            dependencies: [],
          },
        },
      );
      expect(boundUniform.kind).toBe('mold_compensation');
      if (boundUniform.kind === 'mold_compensation') {
        expect(boundUniform.params.resolvedScale).toEqual([1.03, 1.03, 1.03]);
        expect(boundUniform.params.scaleMode).toBe('custom-isotropic');
      }

      const boundX = resolveFeatureWithBindings(
        compNode,
        [{ featureId: compId, targetPath: 'customScaleX', expression: 'sx' }],
        {
          sx: {
            name: 'sx',
            expression: '1.02',
            value: 1.02,
            unit: 'scalar',
            dimension: 'scalar',
            dependencies: [],
          },
        },
      );
      if (boundX.kind === 'mold_compensation') {
        expect(boundX.params.resolvedScale).toEqual([1.02, 1.0156, 1.0156]);
        expect(boundX.params.scaleMode).toBe('custom-anisotropic');
      }

      // Persistence round-trip keeps CURRENT_DOCUMENT_SCHEMA_VERSION === 1
      expect(CURRENT_DOCUMENT_SCHEMA_VERSION).toBe(1);
      const json = serializeDocument(compEval.state);
      const restoredState = deserializeDocument(json);
      expect(restoredState.schemaVersion).toBe(1);

      const hydrated = DocumentSession.fromJSON(kernel, json);
      try {
        const hydEval = hydrated.evaluate();
        const hydFeat = hydEval.features.find((f) => f.id === compId)!;
        expect(hydFeat.kind).toBe('mold_compensation');
        expect(Math.abs(hydFeat.boundingBox!.max[0] - hydFeat.boundingBox!.min[0] - 50.78)).toBeLessThanOrEqual(1e-6);
        expect(hydFeat.activeMoldCompensation?.materialId).toBe('C83600');
      } finally {
        hydrated.dispose(false);
      }

      // Bounds validation rejects out-of-range scales outside [0.50, 2.00]
      expect(() =>
        normalizeMoldCompensationParams(makeMoldParams(boxId, { resolvedScale: [0.49, 1, 1] })),
      ).toThrow(RangeError);
      expect(() =>
        normalizeMoldCompensationParams(makeMoldParams(boxId, { resolvedScale: [2.01, 1, 1] })),
      ).toThrow(RangeError);
      expect(() =>
        normalizeMoldCompensationParams(makeMoldParams(boxId, { materialId: '   ' })),
      ).toThrow(RangeError);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
