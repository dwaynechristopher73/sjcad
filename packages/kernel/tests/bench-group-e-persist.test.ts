import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  deserializeDocument,
  DocumentMigrationError,
  DocumentSession,
  migrateDocumentPayload,
  serializeDocument,
  type BRepKernel,
  type DocumentMigrator,
  type DocumentState,
  type EdgeDescriptor,
  type FaceDescriptor,
  type PrecisionProfileId,
  type SketchData,
  type SketchPlaneRef,
  type TopoEdgeSelector,
  type TopoFaceSelector,
} from '../src/index.js';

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

function toFaceSelector(face: FaceDescriptor): TopoFaceSelector {
  return {
    topoTag: face.topoTag,
    faceIndex: face.faceIndex,
    normalHint: face.normal,
    centroidHint: face.centroid,
    areaHint: face.area,
  };
}

function expectBoundingBoxClose(
  actual: { readonly min: readonly [number, number, number]; readonly max: readonly [number, number, number] } | null,
  expected: { readonly min: readonly [number, number, number]; readonly max: readonly [number, number, number] } | null,
  tol = 1e-12,
): void {
  if (expected === null) {
    expect(actual).toBeNull();
    return;
  }
  expect(actual).not.toBeNull();
  for (let i = 0; i < 3; i++) {
    expect(Math.abs(actual!.min[i]! - expected.min[i]!)).toBeLessThanOrEqual(tol);
    expect(Math.abs(actual!.max[i]! - expected.max[i]!)).toBeLessThanOrEqual(tol);
  }
}

describe('Group E — Document Persistence, Forward Migration, Suppress & Timeline Rollback (INFRA-PERSIST-1)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('E-04: schemaVersion=1, legacy v0 migration (primitives+sketch+extrude+fillet+datumPlane+linearPattern), multi-hop v0->v1->v2, and structured migration errors [value=100]', () => {
    expect(CURRENT_DOCUMENT_SCHEMA_VERSION).toBe(1);

    // Build a reference multi-kind document (box + datumPlane + sketch + extrude + fillet + linearPattern)
    const refSession = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Base Box',
          params: { width: 20, depth: 16, height: 10, origin: [0, 0, 0] },
        },
      ],
      { documentName: 'LegacyFixturePart', precisionProfile: 'machining' },
    );

    let refState: DocumentState;
    let refVolume: number;
    let refBbox: { readonly min: readonly [number, number, number]; readonly max: readonly [number, number, number] } | null;

    try {
      const baseEval = refSession.evaluate();
      expect(baseEval.state.schemaVersion).toBe(1);
      expect(baseEval.state.rollbackFeatureId).toBeNull();
      const boxId = baseEval.features[0]!.id;

      // Datum plane offset 10 mm from XY (top of box)
      const dpEval = refSession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          name: 'Top Offset Plane',
          params: {
            definition: {
              kind: 'offsetFromPlane',
              basePlane: { kind: 'origin', plane: 'XY' },
              offset: 10,
            },
          },
        },
      });
      const datumId = dpEval.lastAddedFeatureId!;

      // Sketch on the datum plane
      const skEval = refSession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Boss Sketch',
          params: makeRectSketch({ kind: 'datumPlane', datumFeatureId: datumId }, 4, 4, 8, 8, 'boss'),
        },
      });
      const sketchId = skEval.lastAddedFeatureId!;

      // Extrude join onto base box
      const extEval = refSession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          name: 'Top Boss',
          params: {
            sketchFeatureId: sketchId,
            extent: { kind: 'blind', distance: 6, direction: 'normal' },
            operation: 'join',
            targetFeatureIds: [boxId],
          },
        },
      });
      const extId = extEval.lastAddedFeatureId!;

      // Fillet top-most edge of the extruded boss
      const extEdges = refSession.getFeatureEdges(extId);
      const topBossEdge = extEdges.find(
        (e) => Math.abs(e.midPoint[2] - 16) < 1e-4 && e.length > 1,
      );
      expect(topBossEdge).toBeDefined();

      const filEval = refSession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          name: 'Boss Fillet',
          params: {
            targetFeatureId: extId,
            edges: [toEdgeSelector(topBossEdge!)],
            radius: 1.0,
          },
        },
      });
      const filId = filEval.lastAddedFeatureId!;

      // Linear pattern of the filleted body
      const patEval = refSession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'linearPattern',
          name: 'Part Array',
          params: {
            targetFeatureId: filId,
            direction1: [1, 0, 0],
            spacing1: 30,
            count1: 2,
            mode: 'bodies',
            includeSeed: true,
          },
        },
      });

      refState = patEval.state;
      refVolume = patEval.totalVisibleVolume;
      refBbox = patEval.boundingBox;
      expect(refVolume).toBeGreaterThan(6000);
    } finally {
      refSession.dispose(false);
    }

    // Construct an authentic legacy unversioned v0 payload:
    // - no envelope (`format`)
    // - no `schemaVersion`
    // - no `rollbackFeatureId`
    // - no `suppressed` on features
    // - partial `nextKindSequence` (only early counters)
    const legacyV0Payload = {
      name: refState.name,
      precisionProfile: refState.precisionProfile,
      features: refState.features.map((f) => {
        const { suppressed: _omit, ...rest } = f;
        return rest;
      }),
      nextFeatureSequence: refState.nextFeatureSequence,
      nextKindSequence: {
        box: refState.nextKindSequence.box,
        cylinder: refState.nextKindSequence.cylinder,
        sphere: refState.nextKindSequence.sphere,
        sketch: refState.nextKindSequence.sketch,
        extrude: refState.nextKindSequence.extrude,
        fillet: refState.nextKindSequence.fillet,
        datumPlane: refState.nextKindSequence.datumPlane,
        linearPattern: refState.nextKindSequence.linearPattern,
      },
    };

    const migratedV1 = deserializeDocument(JSON.stringify(legacyV0Payload));
    expect(migratedV1.schemaVersion).toBe(1);
    expect(migratedV1.rollbackFeatureId).toBeNull();
    expect(migratedV1.features).toHaveLength(refState.features.length);
    for (const f of migratedV1.features) {
      expect(f.suppressed).toBe(false);
    }
    expect(migratedV1.nextKindSequence.sweep).toBe(1);
    expect(migratedV1.nextKindSequence.loft).toBe(1);
    expect(migratedV1.nextKindSequence.linearPattern).toBe(refState.nextKindSequence.linearPattern);

    // Evaluate migrated v1 document in DocumentSession and verify exact geometry (<= 1e-12)
    const migratedSession = DocumentSession.fromJSON(kernel, JSON.stringify(legacyV0Payload));
    try {
      const migratedEval = migratedSession.evaluate();
      expect(Math.abs(migratedEval.totalVisibleVolume - refVolume)).toBeLessThanOrEqual(1e-12);
      expectBoundingBoxClose(migratedEval.boundingBox, refBbox, 1e-12);
    } finally {
      migratedSession.dispose(false);
    }

    // Custom multi-hop v0 -> v1 -> v2 forward migration
    const v1ToV2: DocumentMigrator = (doc) => ({
      ...doc,
      schemaVersion: 2,
      name: `${String(doc['name'])}_v2`,
    });
    const migratedV2 = migrateDocumentPayload(legacyV0Payload, { 1: v1ToV2 }, 2);
    expect(migratedV2.schemaVersion).toBe(2);
    expect(migratedV2.name).toBe('LegacyFixturePart_v2');
    expect(migratedV2.rollbackFeatureId).toBeNull();
    expect(migratedV2.features).toHaveLength(refState.features.length);

    // Future schemaVersion (999) rejected with UNSUPPORTED_FUTURE_VERSION
    const futureEnvelope = {
      format: 'sjcad-document',
      schemaVersion: 999,
      document: { ...refState, schemaVersion: 999 },
    };
    let futureErr: unknown;
    try {
      deserializeDocument(JSON.stringify(futureEnvelope));
    } catch (err: unknown) {
      futureErr = err;
    }
    expect(futureErr).toBeInstanceOf(DocumentMigrationError);
    expect((futureErr as DocumentMigrationError).code).toBe('UNSUPPORTED_FUTURE_VERSION');
    expect((futureErr as DocumentMigrationError).sourceVersion).toBe(999);
    expect((futureErr as DocumentMigrationError).targetVersion).toBe(1);

    // Malformed JSON rejected with INVALID_JSON
    let jsonErr: unknown;
    try {
      deserializeDocument('{ not valid json');
    } catch (err: unknown) {
      jsonErr = err;
    }
    expect(jsonErr).toBeInstanceOf(DocumentMigrationError);
    expect((jsonErr as DocumentMigrationError).code).toBe('INVALID_JSON');

    // Corrupted schemas / params rejected with INVALID_SCHEMA
    const invalidPayloads: readonly unknown[] = [
      null,
      [],
      { format: 'wrong-format', schemaVersion: 1, document: refState },
      { format: 'sjcad-document', schemaVersion: 1, document: { ...refState, schemaVersion: 0 } },
      { ...refState, precisionProfile: 'atomic' },
      { ...refState, rollbackFeatureId: 'non-existent-feat' },
      { ...refState, nextFeatureSequence: 0 },
      { ...refState, nextKindSequence: { box: 1 } },
      { ...refState, features: [refState.features[0], refState.features[0]] },
      {
        ...refState,
        features: [
          {
            id: 'bad-box',
            name: 'Bad Box',
            kind: 'box',
            visible: true,
            suppressed: false,
            params: { width: -5, depth: 10, height: 10, origin: [0, 0, 0] },
          },
        ],
      },
      {
        ...refState,
        features: [
          {
            id: 'bad-kind',
            name: 'Unknown',
            kind: 'hyperboloid',
            visible: true,
            suppressed: false,
            params: {},
          },
        ],
      },
    ];

    for (const badPayload of invalidPayloads) {
      let schemaErr: unknown;
      try {
        migrateDocumentPayload(badPayload);
      } catch (err: unknown) {
        schemaErr = err;
      }
      expect(schemaErr).toBeInstanceOf(DocumentMigrationError);
      expect((schemaErr as DocumentMigrationError).code).toBe('INVALID_SCHEMA');
    }

    // Throwing custom migrator wrapped in MIGRATION_FAILED
    let migErr: unknown;
    try {
      migrateDocumentPayload(
        legacyV0Payload,
        {
          1: () => {
            throw new Error('simulated migration crash');
          },
        },
        2,
      );
    } catch (err: unknown) {
      migErr = err;
    }
    expect(migErr).toBeInstanceOf(DocumentMigrationError);
    expect((migErr as DocumentMigrationError).code).toBe('MIGRATION_FAILED');

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('serializeDocument -> deserializeDocument -> DocumentSession.fromJSON is byte-deterministic and preserves all 3 precision profiles, counters, suppress, rollback, and geometry <= 1e-12', () => {
    const profiles: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];

    for (const profile of profiles) {
      const session = new DocumentSession(
        kernel,
        [
          {
            kind: 'box',
            name: 'Body A',
            params: { width: 12, depth: 8, height: 5, origin: [1, 2, 3] },
          },
          {
            kind: 'cylinder',
            name: 'Pin B',
            params: { radius: 2, height: 9, origin: [20, 0, 0] },
            suppressed: true,
          },
          {
            kind: 'sphere',
            name: 'Ball C',
            params: { radius: 3, origin: [40, 0, 0] },
          },
        ],
        { documentName: `Profile_${profile}`, precisionProfile: profile },
      );

      try {
        // Set rollback to Pin B (so Ball C is rolled back while Pin B is suppressed)
        const evalBefore = session.execute({
          type: 'SET_ROLLBACK',
          featureId: 'feat-2',
        });

        const json1 = session.toJSON();
        const json2 = session.toJSON();
        expect(json1).toBe(json2);

        // Verify envelope has schemaVersion: 1 and NO timestamp fields
        const parsedEnv = JSON.parse(json1) as Record<string, unknown>;
        expect(parsedEnv['format']).toBe('sjcad-document');
        expect(parsedEnv['schemaVersion']).toBe(1);
        expect(parsedEnv['timestamp']).toBeUndefined();
        expect(parsedEnv['savedAt']).toBeUndefined();

        const roundTrippedState = deserializeDocument(json1);
        expect(roundTrippedState).toEqual(evalBefore.state);
        expect(serializeDocument(roundTrippedState)).toBe(json1);

        // Rehydrate in a fresh DocumentSession via fromJSON
        const restored = DocumentSession.fromJSON(kernel, json1);
        try {
          const evalAfter = restored.evaluate();
          expect(evalAfter.state).toEqual(evalBefore.state);
          expect(evalAfter.state.precisionProfile).toBe(profile);
          expect(evalAfter.state.rollbackFeatureId).toBe('feat-2');
          expect(evalAfter.features[1]!.suppressed).toBe(true);
          expect(evalAfter.features[2]!.rolledBack).toBe(true);
          expect(Math.abs(evalAfter.totalVisibleVolume - evalBefore.totalVisibleVolume)).toBeLessThanOrEqual(1e-12);
          expectBoundingBoxClose(evalAfter.boundingBox, evalBefore.boundingBox, 1e-12);
          expect(restored.toJSON()).toBe(json1);
        } finally {
          restored.dispose(false);
        }
      } finally {
        session.dispose(false);
      }
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('suppress cascades safely across upstream->downstream dependencies, releases WASM handles, restores upstream visibility & STEP export, and revives exact geometry on unsuppress', () => {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Base Block',
          params: { width: 20, depth: 20, height: 10, origin: [0, 0, 0] },
        },
      ],
      { documentName: 'SuppressCascadePart', precisionProfile: 'machining' },
    );

    try {
      const boxEval = session.evaluate();
      const boxId = boxEval.features[0]!.id;
      const boxVol = boxEval.totalVisibleVolume;
      expect(Math.abs(boxVol - 4000)).toBeLessThan(1e-6);

      // Sketch on top planar face of Base Block
      const boxFaces = session.getFeatureFaces(boxId);
      const topFace = boxFaces.find(
        (f) => f.normal[2] > 0.999 && Math.abs(f.centroid[2] - 10) < 1e-4,
      );
      expect(topFace).toBeDefined();

      const skEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Top Face Sketch',
          params: makeRectSketch(
            { kind: 'planarFace', sourceFeatureId: boxId, face: toFaceSelector(topFace!) },
            -4,
            -4,
            8,
            8,
            'tf',
          ),
        },
      });
      const skId = skEval.lastAddedFeatureId!;

      // Extrude join boss on top face
      const extEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          name: 'Boss Extrude',
          params: {
            sketchFeatureId: skId,
            extent: { kind: 'blind', distance: 5, direction: 'normal' },
            operation: 'join',
            targetFeatureIds: [boxId],
          },
        },
      });
      const extId = extEval.lastAddedFeatureId!;
      const bossTotalVol = extEval.totalVisibleVolume;
      expect(Math.abs(bossTotalVol - (4000 + 8 * 8 * 5))).toBeLessThan(1e-4);

      // Fillet an edge of Boss Extrude
      const extEdges = session.getFeatureEdges(extId);
      const bossTopEdge = extEdges.find((e) => Math.abs(e.midPoint[2] - 15) < 1e-4);
      expect(bossTopEdge).toBeDefined();

      const filEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          name: 'Boss Edge Fillet',
          params: {
            targetFeatureId: extId,
            edges: [toEdgeSelector(bossTopEdge!)],
            radius: 1.0,
          },
        },
      });
      const filId = filEval.lastAddedFeatureId!;
      const filletedVol = filEval.totalVisibleVolume;
      expect(filletedVol).toBeLessThan(bossTotalVol);
      expect(filEval.visibleFeatureCount).toBe(1); // Only Fillet is unconsumed
      const activeHandlesAll = kernel.getActiveShapeCount();
      expect(activeHandlesAll).toBe(3); // Box, Extrude, Fillet

      // 1. Suppress Fillet -> restores upstream Boss Extrude visibility, volume, and STEP export; releases Fillet handle
      const supFil = session.execute({
        type: 'SET_FEATURE_SUPPRESSED',
        featureId: filId,
      });
      expect(supFil.visibleFeatureCount).toBe(1);
      expect(Math.abs(supFil.totalVisibleVolume - bossTotalVol)).toBeLessThanOrEqual(1e-12);
      const filFeatSup = supFil.features.find((f) => f.id === filId)!;
      expect(filFeatSup.suppressed).toBe(true);
      expect(filFeatSup.suppressedByDependency).toBe(false);
      expect(filFeatSup.rolledBack).toBe(false);
      expect(filFeatSup.mesh).toBeNull();
      expect(filFeatSup.boundingBox).toBeNull();
      expect(filFeatSup.volume).toBe(0);
      expect(filFeatSup.triangleCount).toBe(0);
      expect(kernel.getActiveShapeCount()).toBe(2); // Fillet handle released!

      const stepWithoutFillet = session.exportStep();
      expect(stepWithoutFillet.trimStart().startsWith('ISO-10303-21;')).toBe(true);
      expect(() => session.exportStep({ featureId: filId })).toThrow();

      // Unsuppress Fillet (toggle omitted) -> restores exact filleted volume
      const unsupFil = session.execute({
        type: 'SET_FEATURE_SUPPRESSED',
        featureId: filId,
      });
      expect(Math.abs(unsupFil.totalVisibleVolume - filletedVol)).toBeLessThanOrEqual(1e-12);
      expect(kernel.getActiveShapeCount()).toBe(3);

      // 2. Suppress Base Block -> cascades to Sketch, Boss Extrude, and Fillet; releases ALL 3 handles
      const supBox = session.execute({
        type: 'SET_FEATURE_SUPPRESSED',
        featureId: boxId,
        suppressed: true,
      });
      expect(supBox.visibleFeatureCount).toBe(0);
      expect(supBox.totalVisibleVolume).toBe(0);
      expect(supBox.totalTriangleCount).toBe(0);
      expect(supBox.boundingBox).toBeNull();
      expect(kernel.getActiveShapeCount()).toBe(0);

      const boxAfterSup = supBox.features.find((f) => f.id === boxId)!;
      const skAfterSup = supBox.features.find((f) => f.id === skId)!;
      const extAfterSup = supBox.features.find((f) => f.id === extId)!;
      const filAfterSup = supBox.features.find((f) => f.id === filId)!;

      expect(boxAfterSup.suppressed).toBe(true);
      expect(boxAfterSup.suppressedByDependency).toBe(false);

      expect(skAfterSup.suppressed).toBe(false);
      expect(skAfterSup.suppressedByDependency).toBe(true);
      expect(skAfterSup.kind === 'sketch' && skAfterSup.frame === null).toBe(true);
      expect(skAfterSup.kind === 'sketch' && skAfterSup.solveResult === null).toBe(true);
      expect(skAfterSup.kind === 'sketch' && skAfterSup.profiles.length === 0).toBe(true);

      expect(extAfterSup.suppressed).toBe(false);
      expect(extAfterSup.suppressedByDependency).toBe(true);
      expect(extAfterSup.volume).toBe(0);
      expect(extAfterSup.boundingBox).toBeNull();

      expect(filAfterSup.suppressed).toBe(false);
      expect(filAfterSup.suppressedByDependency).toBe(true);
      expect(filAfterSup.volume).toBe(0);
      expect(filAfterSup.boundingBox).toBeNull();

      // STEP export with no active visible solids throws cleanly
      expect(() => session.exportStep()).toThrow(/No visible solid features/);

      // 3. Unsuppress Base Block -> revives entire chain with exact geometry
      const revived = session.execute({
        type: 'SET_FEATURE_SUPPRESSED',
        featureId: boxId,
        suppressed: false,
      });
      expect(Math.abs(revived.totalVisibleVolume - filletedVol)).toBeLessThanOrEqual(1e-12);
      expect(revived.features.every((f) => !f.suppressed && !f.suppressedByDependency)).toBe(true);
      expect(kernel.getActiveShapeCount()).toBe(3);

      // 4. Undo/Redo determinism for SET_FEATURE_SUPPRESSED
      const undone = session.undo();
      expect(undone.visibleFeatureCount).toBe(0);
      expect(kernel.getActiveShapeCount()).toBe(0);
      const redone = session.redo();
      expect(Math.abs(redone.totalVisibleVolume - filletedVol)).toBeLessThanOrEqual(1e-12);
      expect(kernel.getActiveShapeCount()).toBe(3);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('timeline rollback excludes downstream features from volume & STEP export, supports mid-tree ADD_FEATURE insertion, steps back on DELETE_FEATURE, and supports deterministic undo/redo', () => {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Base',
          params: { width: 20, depth: 20, height: 10, origin: [0, 0, 0] },
        },
      ],
      { documentName: 'RollbackPart', precisionProfile: 'machining' },
    );

    try {
      const e0 = session.evaluate();
      const boxId = e0.features[0]!.id;
      const boxVol = e0.totalVisibleVolume;

      // Add Fillet on Base
      const boxEdges = session.getFeatureEdges(boxId);
      const topEdge = boxEdges.find((e) => Math.abs(e.midPoint[2] - 10) < 1e-4);
      expect(topEdge).toBeDefined();

      const e1 = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          name: 'Top Fillet',
          params: {
            targetFeatureId: boxId,
            edges: [toEdgeSelector(topEdge!)],
            radius: 2,
          },
        },
      });
      const filId = e1.lastAddedFeatureId!;
      const filVol = e1.totalVisibleVolume;
      expect(filVol).toBeLessThan(boxVol);

      // Add independent Sphere after Fillet
      const e2 = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sphere',
          name: 'Accent Sphere',
          params: { radius: 4, origin: [40, 0, 0] },
        },
      });
      const sphereId = e2.lastAddedFeatureId!;
      const sphereVol = (4 / 3) * Math.PI * 64;
      expect(Math.abs(e2.totalVisibleVolume - (filVol + sphereVol))).toBeLessThan(1e-4);
      expect(kernel.getActiveShapeCount()).toBe(3);

      // 1. Rollback to Base -> Fillet & Sphere are rolledBack, handles released, Base restored!
      const rb1 = session.execute({
        type: 'SET_ROLLBACK',
        featureId: boxId,
      });
      expect(rb1.state.rollbackFeatureId).toBe(boxId);
      expect(rb1.visibleFeatureCount).toBe(1);
      expect(Math.abs(rb1.totalVisibleVolume - boxVol)).toBeLessThanOrEqual(1e-12);
      expect(rb1.features[0]!.rolledBack).toBe(false);
      expect(rb1.features[1]!.rolledBack).toBe(true);
      expect(rb1.features[1]!.mesh).toBeNull();
      expect(rb1.features[1]!.boundingBox).toBeNull();
      expect(rb1.features[2]!.rolledBack).toBe(true);
      expect(kernel.getActiveShapeCount()).toBe(1);

      // STEP export while rolled back only includes Base (1 MANIFOLD_SOLID_BREP, not sphere)
      const stepAtBase = session.exportStep();
      expect((stepAtBase.match(/MANIFOLD_SOLID_BREP/g) ?? []).length).toBe(1);
      expect(() => session.exportStep({ featureId: sphereId })).toThrow();

      // 2. Mid-tree ADD_FEATURE while rolled back to Base inserts right after Base and advances rollbackFeatureId!
      const cylVol = Math.PI * 9 * 10;
      const inserted = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'cylinder',
          name: 'Mid Cylinder',
          params: { radius: 3, height: 10, origin: [-20, 0, 0] },
        },
      });
      const cylId = inserted.lastAddedFeatureId!;
      expect(inserted.state.features.map((f) => f.id)).toEqual([boxId, cylId, filId, sphereId]);
      expect(inserted.state.rollbackFeatureId).toBe(cylId);
      expect(inserted.visibleFeatureCount).toBe(2);
      expect(Math.abs(inserted.totalVisibleVolume - (boxVol + cylVol))).toBeLessThan(1e-4);
      expect(inserted.features[2]!.rolledBack).toBe(true);
      expect(inserted.features[3]!.rolledBack).toBe(true);
      expect(kernel.getActiveShapeCount()).toBe(2);

      // 3. DELETE_FEATURE deleting rollbackFeatureId steps rollbackFeatureId back to Base!
      const afterDeleteRb = session.execute({
        type: 'DELETE_FEATURE',
        featureId: cylId,
      });
      expect(afterDeleteRb.state.features.map((f) => f.id)).toEqual([boxId, filId, sphereId]);
      expect(afterDeleteRb.state.rollbackFeatureId).toBe(boxId);
      expect(Math.abs(afterDeleteRb.totalVisibleVolume - boxVol)).toBeLessThanOrEqual(1e-12);
      expect(kernel.getActiveShapeCount()).toBe(1);

      // Undo DELETE_FEATURE -> restores Mid Cylinder and rollbackFeatureId === cylId
      const undoDel = session.undo();
      expect(undoDel.state.rollbackFeatureId).toBe(cylId);
      expect(undoDel.state.features.map((f) => f.id)).toEqual([boxId, cylId, filId, sphereId]);

      // Restore End of Part (SET_ROLLBACK null) -> all 4 features active!
      const endOfPart = session.execute({
        type: 'SET_ROLLBACK',
        featureId: null,
      });
      expect(endOfPart.state.rollbackFeatureId).toBeNull();
      expect(endOfPart.features.every((f) => !f.rolledBack)).toBe(true);
      expect(Math.abs(endOfPart.totalVisibleVolume - (filVol + cylVol + sphereVol))).toBeLessThan(
        1e-4,
      );
      expect(kernel.getActiveShapeCount()).toBe(4);

      // Undo End of Part -> returns to cylId rollback
      const undoEnd = session.undo();
      expect(undoEnd.state.rollbackFeatureId).toBe(cylId);
      expect(kernel.getActiveShapeCount()).toBe(2);

      // Redo End of Part -> returns to null rollback
      const redoEnd = session.redo();
      expect(redoEnd.state.rollbackFeatureId).toBeNull();
      expect(kernel.getActiveShapeCount()).toBe(4);

      // Deleting the first feature when rollbackFeatureId points to it steps rollbackFeatureId to null
      const singleSession = new DocumentSession(kernel, [
        { kind: 'box', params: { width: 5, depth: 5, height: 5 } },
        { kind: 'sphere', params: { radius: 2, origin: [20, 0, 0] } },
      ]);
      try {
        singleSession.execute({ type: 'SET_ROLLBACK', featureId: 'feat-1' });
        const afterDelFirst = singleSession.execute({
          type: 'DELETE_FEATURE',
          featureId: 'feat-1',
        });
        expect(afterDelFirst.state.rollbackFeatureId).toBeNull();
        expect(afterDelFirst.features).toHaveLength(1);
        expect(afterDelFirst.features[0]!.rolledBack).toBe(false);
      } finally {
        singleSession.dispose(false);
      }
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('P-13: zero leaked JS and WASM shape handles across repeated loadState(), fromJSON(), transactional failure rollback, and dispose() cycles', () => {
    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 10, depth: 10, height: 10 } },
    ]);

    try {
      const initialEval = session.evaluate();
      expect(kernel.getActiveShapeCount()).toBe(1);
      const initialJson = session.toJSON();

      // Build a second state with 2 solids
      const otherSession = new DocumentSession(kernel, [
        { kind: 'cylinder', params: { radius: 4, height: 12 } },
        { kind: 'sphere', params: { radius: 5, origin: [30, 0, 0] } },
      ]);
      const otherJson = otherSession.toJSON();
      const otherState = otherSession.evaluate().state;
      otherSession.dispose(false);
      expect(kernel.getActiveShapeCount()).toBe(1);

      // Repeated loadState() switches must never accumulate handles
      for (let i = 0; i < 5; i++) {
        const loadedOther = session.loadState(otherState);
        expect(loadedOther.visibleFeatureCount).toBe(2);
        expect(loadedOther.canUndo).toBe(false);
        expect(loadedOther.canRedo).toBe(false);
        expect(kernel.getActiveShapeCount()).toBe(2);

        const loadedInitial = session.loadState(initialEval.state);
        expect(loadedInitial.visibleFeatureCount).toBe(1);
        expect(kernel.getActiveShapeCount()).toBe(1);
      }

      // Transactional failure in loadState() (missing upstream sketch reference during build)
      // must keep previous valid state intact and leak 0 handles
      const brokenRefState: DocumentState = {
        schemaVersion: 1,
        name: 'BrokenRef',
        precisionProfile: 'machining',
        rollbackFeatureId: null,
        nextFeatureSequence: 3,
        nextKindSequence: {
          ...initialEval.state.nextKindSequence,
          extrude: 2,
        },
        features: [
          initialEval.state.features[0]!,
          {
            id: 'feat-bad-ext',
            name: 'Broken Extrude',
            kind: 'extrude',
            visible: true,
            suppressed: false,
            params: {
              sketchFeatureId: 'does-not-exist',
              extent: { kind: 'blind', distance: 5, direction: 'normal' },
              operation: 'new',
            },
          },
        ],
      };

      expect(() => session.loadState(brokenRefState)).toThrow(/missing upstream sketch/);
      // Session restored cleanly to previous state and can re-evaluate with exact 1 handle
      const recovered = session.evaluate();
      expect(recovered.state.name).toBe(initialEval.state.name);
      expect(recovered.visibleFeatureCount).toBe(1);
      expect(kernel.getActiveShapeCount()).toBe(1);

      // fromJSON cycles
      for (let i = 0; i < 3; i++) {
        const hydrated = DocumentSession.fromJSON(kernel, i % 2 === 0 ? otherJson : initialJson);
        hydrated.evaluate();
        hydrated.dispose(false);
      }
      expect(kernel.getActiveShapeCount()).toBe(1);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
