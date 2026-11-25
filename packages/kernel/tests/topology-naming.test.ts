import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  buildLoftTopologyTags,
  buildPathSweepTopologyTags,
  buildSweepTopologyTags,
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  propagateTopologyTags,
  TopologyOperationError,
  type BRepEvolution,
  type BRepKernel,
  type RawFaceDescriptor,
  type SketchConstraint,
  type SketchEntity,
} from '../src/index.js';

describe('M3.1a Persistent Topological Naming (EvolutionData.*Indexed)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('assigns deterministic semantic tags to primitives and Extrude/Revolve sweeps', () => {
    const rect = createRectangleSketchPrimitives([0, 0], 12, 8, {
      idPrefix: 'plate',
      fixOrigin: true,
      constrainDimensions: true,
    });
    const revRect = createRectangleSketchPrimitives([5, 0], 4, 6, {
      idPrefix: 'rev',
      fixOrigin: true,
      constrainDimensions: true,
    });

    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 10, depth: 10, height: 10 } },
      { kind: 'cylinder', params: { radius: 4, height: 10, origin: [20, 0, 0] } },
      { kind: 'sphere', params: { radius: 5, origin: [40, 0, 0] } },
      {
        kind: 'sketch',
        params: {
          plane: { kind: 'origin', plane: 'XY' },
          entities: rect.entities,
          constraints: rect.constraints,
        },
      },
      {
        kind: 'extrude',
        params: {
          sketchFeatureId: 'feat-4',
          extent: { kind: 'blind', distance: 2, direction: 'normal' },
          operation: 'new',
        },
      },
      {
        kind: 'sketch',
        params: {
          plane: { kind: 'origin', plane: 'XZ' },
          entities: revRect.entities,
          constraints: revRect.constraints,
        },
      },
      {
        kind: 'revolve',
        params: {
          sketchFeatureId: 'feat-6',
          axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
          angleRad: Math.PI,
          direction: 'positive',
          operation: 'new',
        },
      },
    ]);

    try {
      session.evaluate();

      // Box semantic face tags
      const boxFaceTags = session.getFeatureFaces('feat-1').map((f) => f.topoTag).sort();
      expect(boxFaceTags).toEqual([
        'feat-1:box:xMax',
        'feat-1:box:xMin',
        'feat-1:box:yMax',
        'feat-1:box:yMin',
        'feat-1:box:zMax',
        'feat-1:box:zMin',
      ]);

      // Cylinder semantic face tags + seam flag
      const cylFaceTags = session.getFeatureFaces('feat-2').map((f) => f.topoTag).sort();
      expect(cylFaceTags).toEqual([
        'feat-2:cylinder:bottom',
        'feat-2:cylinder:lateral',
        'feat-2:cylinder:top',
      ]);
      const cylEdges = session.getFeatureEdges('feat-2');
      expect(cylEdges.filter((e) => e.isSeam)).toHaveLength(1);

      // Sphere semantic face tag
      const sphereFaceTags = session.getFeatureFaces('feat-3').map((f) => f.topoTag);
      expect(sphereFaceTags).toEqual(['feat-3:sphere:surface']);

      // Extrude semantic cap + wall:<sketchId>:<entityId> tags
      const extFaceTags = session.getFeatureFaces('feat-5').map((f) => f.topoTag).sort();
      expect(extFaceTags).toEqual([
        'feat-5:capEnd',
        'feat-5:capStart',
        'feat-5:wall:feat-4:plate-l0',
        'feat-5:wall:feat-4:plate-l1',
        'feat-5:wall:feat-4:plate-l2',
        'feat-5:wall:feat-4:plate-l3',
      ]);

      // Revolve (180 deg) semantic cap + wall:<sketchId>:<entityId> tags
      const revFaceTags = session.getFeatureFaces('feat-7').map((f) => f.topoTag).sort();
      expect(revFaceTags).toEqual([
        'feat-7:capEnd',
        'feat-7:capStart',
        'feat-7:wall:feat-6:rev-l0',
        'feat-7:wall:feat-6:rev-l1',
        'feat-7:wall:feat-6:rev-l2',
        'feat-7:wall:feat-6:rev-l3',
      ]);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('survives upstream horology sketch dimension edit AND boolean pocket cut shifting indices', () => {
    const plateRect = createRectangleSketchPrimitives([0, 0], 12, 10, {
      idPrefix: 'plate',
      fixOrigin: true,
      constrainDimensions: true,
    });

    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'sketch',
          name: 'Watch Plate Sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY' },
            entities: plateRect.entities,
            constraints: plateRect.constraints,
          },
        },
        {
          kind: 'extrude',
          name: 'Watch Plate',
          params: {
            sketchFeatureId: 'feat-1',
            extent: { kind: 'blind', distance: 2, direction: 'normal' },
            operation: 'new',
          },
        },
        // Upstream pocket cylinder that will be cut out of the plate (shifting face/edge indices).
        {
          kind: 'cylinder',
          name: 'Jewel Bore Tool',
          params: { radius: 1.5, height: 4, origin: [4, 5, -1] },
        },
        {
          kind: 'boolean',
          name: 'Bored Watch Plate',
          params: {
            operation: 'subtract',
            baseFeatureId: 'feat-2',
            toolFeatureIds: ['feat-3'],
          },
        },
      ],
      { precisionProfile: 'horology' },
    );

    try {
      const initialEval = session.evaluate();
      const boredPlateVolInitial = 12 * 10 * 2 - Math.PI * 1.5 * 1.5 * 2;
      expect(initialEval.totalVisibleVolume).toBeCloseTo(boredPlateVolInitial, 2);

      // Select persistent tagged top-right edge on feat-4 (between capEnd and plate-l1)
      // AND select persistent tagged top face (capEnd) for a downstream sketch boss.
      const edges = session.getFeatureEdges('feat-4');
      const topRightEdge = edges.find(
        (e) =>
          e.topoTag.includes('feat-2:capEnd') && e.topoTag.includes('feat-2:wall:feat-1:plate-l1'),
      );
      expect(topRightEdge).toBeDefined();

      const faces = session.getFeatureFaces('feat-4');
      const topFace = faces.find((f) => f.topoTag === 'feat-2:capEnd');
      expect(topFace).toBeDefined();

      // Add downstream Fillet on tagged top-right edge (R = 0.25 mm, length = 10 mm)
      const filletEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          name: 'Plate Edge Fillet',
          params: {
            targetFeatureId: 'feat-4',
            edges: [
              {
                topoTag: topRightEdge!.topoTag,
                edgeIndex: topRightEdge!.edgeIndex,
                midPointHint: topRightEdge!.midPoint,
                tangentHint: topRightEdge!.tangent,
                lengthHint: topRightEdge!.length,
              },
            ],
            radius: 0.25,
          },
        },
      });
      const filletRemovedInitial = (0.25 * 0.25 - 0.25 * Math.PI * 0.25 * 0.25) * 10;
      const expectedAfterFillet = boredPlateVolInitial - filletRemovedInitial;
      expect(filletEval.totalVisibleVolume).toBeCloseTo(expectedAfterFillet, 2);

      // Verify fillet generated a semantic blend face tag referencing the parent edge tag
      const filletedFaces = session.getFeatureFaces('feat-5');
      expect(
        filletedFaces.some((f) => f.topoTag === `feat-5:blend:${topRightEdge!.topoTag}`),
      ).toBe(true);

      // Attach downstream Sketch on tagged top face of feat-5 (capEnd propagated through fillet!)
      const bossCircleEntities: SketchEntity[] = [
        { id: 'c-pt', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
        { id: 'c-1', kind: 'circle', centerPointId: 'c-pt', radius: 1.0, construction: false },
      ];
      const bossCircleConstraints: SketchConstraint[] = [
        { id: 'c-r', kind: 'radius', entityId: 'c-1', value: 1.0, driving: true },
      ];

      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Top Bridge Boss Sketch',
          params: {
            plane: {
              kind: 'planarFace',
              sourceFeatureId: 'feat-5',
              face: {
                topoTag: topFace!.topoTag,
                faceIndex: topFace!.faceIndex,
                normalHint: topFace!.normal,
                centroidHint: topFace!.centroid,
                areaHint: topFace!.area,
              },
            },
            entities: bossCircleEntities,
            constraints: bossCircleConstraints,
          },
        },
      });
      const withBossEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          name: 'Top Bridge Boss',
          params: {
            sketchFeatureId: 'feat-6',
            extent: { kind: 'blind', distance: 1.0, direction: 'normal' },
            operation: 'join',
            targetFeatureIds: ['feat-5'],
          },
        },
      });
      const bossVol = Math.PI * 1.0 * 1.0 * 1.0;
      expect(withBossEval.totalVisibleVolume).toBeCloseTo(expectedAfterFillet + bossVol, 2);

      // NOW EDIT UPSTREAM SKETCH WIDTH (12 mm -> 16 mm) AND CHANGE UPSTREAM BORE RADIUS (1.5 mm -> 2.2 mm)!
      // This shifts the right wall by +4 mm (far beyond geometric centroid proximity) and alters bore topology.
      const widenedConstraints = plateRect.constraints.map((c) =>
        c.id === 'plate-c-width' && c.kind === 'horizontalDistance' ? { ...c, value: 16 } : c,
      );
      session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-1',
        patch: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY' },
            entities: plateRect.entities,
            constraints: widenedConstraints,
          },
        },
      });
      const afterUpstreamEdits = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-3',
        patch: {
          kind: 'cylinder',
          params: { radius: 2.2, height: 4, origin: [4, 5, -1] },
        },
      });

      const expectedNewVol =
        16 * 10 * 2 - Math.PI * 2.2 * 2.2 * 2 - filletRemovedInitial + bossVol;
      expect(afterUpstreamEdits.totalVisibleVolume).toBeCloseTo(expectedNewVol, 2);
      // Verify the boss is still attached at z = 2..3 on top of the widened 16 mm plate
      expect(afterUpstreamEdits.boundingBox?.max[0]).toBeCloseTo(16, 2);
      expect(afterUpstreamEdits.boundingBox?.max[2]).toBeCloseTo(3, 2);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('orders split faces deterministically (#split0, #split1 by centroid) and names boolean intersection edges', () => {
    const session = new DocumentSession(kernel, [
      // Base box: [0..20] x [0..10] x [0..10]
      { kind: 'box', params: { width: 20, depth: 10, height: 10 } },
      // Cutting slot right across the middle of the top face: [8..12] x [-2..12] x [6..12]
      { kind: 'box', params: { width: 4, depth: 14, height: 6, origin: [8, -2, 6] } },
      {
        kind: 'boolean',
        params: {
          operation: 'subtract',
          baseFeatureId: 'feat-1',
          toolFeatureIds: ['feat-2'],
        },
      },
      // Also test cylinder through-hole for canonical adjacent-face-pair intersection edges
      { kind: 'box', params: { width: 20, depth: 20, height: 10, origin: [40, 0, 0] } },
      { kind: 'cylinder', params: { radius: 4, height: 14, origin: [50, 10, -2] } },
      {
        kind: 'boolean',
        params: {
          operation: 'subtract',
          baseFeatureId: 'feat-4',
          toolFeatureIds: ['feat-5'],
        },
      },
    ]);

    try {
      session.evaluate();

      // Top face feat-1:box:zMax was split cleanly into left (x≈4) and right (x≈16) halves!
      const splitTopFaces = session
        .getFeatureFaces('feat-3')
        .filter((f) => f.topoTag.startsWith('feat-1:box:zMax#split'))
        .sort((a, b) => a.topoTag.localeCompare(b.topoTag));

      expect(splitTopFaces).toHaveLength(2);
      expect(splitTopFaces[0]!.topoTag).toBe('feat-1:box:zMax#split0');
      expect(splitTopFaces[1]!.topoTag).toBe('feat-1:box:zMax#split1');
      // Deterministic centroid ordering: split0 has smaller x centroid (~4) than split1 (~16)
      expect(splitTopFaces[0]!.centroid[0]).toBeCloseTo(4, 2);
      expect(splitTopFaces[1]!.centroid[0]).toBeCloseTo(16, 2);

      // Boolean intersection edges between box top/bottom and cylinder lateral face
      const holeEdges = session.getFeatureEdges('feat-6');
      const topCircleEdge = holeEdges.find(
        (e) => e.topoTag === 'edge(feat-4:box:zMax,feat-5:cylinder:lateral)#0',
      );
      const bottomCircleEdge = holeEdges.find(
        (e) => e.topoTag === 'edge(feat-4:box:zMin,feat-5:cylinder:lateral)#0',
      );
      expect(topCircleEdge).toBeDefined();
      expect(bottomCircleEdge).toBeDefined();
      expect(topCircleEdge!.length).toBeCloseTo(2 * Math.PI * 4, 2);
      expect(bottomCircleEdge!.length).toBeCloseTo(2 * Math.PI * 4, 2);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('throws TopologyOperationError(MISSING_TOPOLOGY_REF) when referenced face or edge is deleted', () => {
    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 20, depth: 20, height: 10 } },
      // Tool that completely removes the +X side of the box (x in [10..25])
      { kind: 'box', params: { width: 15, depth: 30, height: 20, origin: [10, -5, -5] } },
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
      session.evaluate();

      // Inspect original box's xMax face and an edge belonging to xMax BEFORE it was cut away.
      const origBoxFaces = session.getFeatureFaces('feat-1');
      const origXMaxFace = origBoxFaces.find((f) => f.topoTag === 'feat-1:box:xMax')!;
      expect(origXMaxFace).toBeDefined();

      const origBoxEdges = session.getFeatureEdges('feat-1');
      const origXMaxEdge = origBoxEdges.find((e) => e.topoTag.includes('feat-1:box:xMax'))!;
      expect(origXMaxEdge).toBeDefined();

      // Attempting to fillet the deleted xMax edge on feat-3 MUST throw MISSING_TOPOLOGY_REF
      let caughtEdgeErr: unknown;
      try {
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            params: {
              targetFeatureId: 'feat-3',
              edges: [
                {
                  topoTag: origXMaxEdge.topoTag,
                  edgeIndex: origXMaxEdge.edgeIndex,
                  midPointHint: origXMaxEdge.midPoint,
                  tangentHint: origXMaxEdge.tangent,
                  lengthHint: origXMaxEdge.length,
                },
              ],
              radius: 1,
            },
          },
        });
      } catch (e: unknown) {
        caughtEdgeErr = e;
      }
      expect(caughtEdgeErr).toBeInstanceOf(TopologyOperationError);
      expect((caughtEdgeErr as TopologyOperationError).code).toBe('MISSING_TOPOLOGY_REF');

      // Attempting to attach a sketch to the deleted xMax face on feat-3 MUST throw MISSING_TOPOLOGY_REF
      let caughtFaceErr: unknown;
      try {
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: {
              plane: {
                kind: 'planarFace',
                sourceFeatureId: 'feat-3',
                face: {
                  topoTag: origXMaxFace.topoTag,
                  faceIndex: origXMaxFace.faceIndex,
                  normalHint: origXMaxFace.normal,
                  centroidHint: origXMaxFace.centroid,
                  areaHint: origXMaxFace.area,
                },
              },
              entities: [],
              constraints: [],
            },
          },
        });
      } catch (e: unknown) {
        caughtFaceErr = e;
      }
      expect(caughtFaceErr).toBeInstanceOf(TopologyOperationError);
      expect((caughtFaceErr as TopologyOperationError).code).toBe('MISSING_TOPOLOGY_REF');
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('assigns deterministic fallback tags for 1 untagged and 2+ untagged faces across all 4 topology builders (Defect #1 regression)', () => {
    const faces: readonly RawFaceDescriptor[] = [
      { faceIndex: 0, surfaceKind: 'plane', normal: [0, 0, 1], centroid: [0, 0, 0], area: 10 },
      { faceIndex: 1, surfaceKind: 'plane', normal: [0, 0, -1], centroid: [1, 0, 0], area: 10 },
      { faceIndex: 2, surfaceKind: 'plane', normal: [1, 0, 0], centroid: [2, 0, 0], area: 10 },
    ];
    const makeEmptyEvo = (faceCount: number): BRepEvolution => ({
      resultFaceCount: faceCount,
      resultEdgeCount: 0,
      modifiedIndexed: [],
      generatedIndexed: [],
      deletedIndexed: [],
      edgeModifiedIndexed: [],
      edgeGeneratedIndexed: [],
      edgeDeletedIndexed: [],
      firstShapeIndexed: [],
      lastShapeIndexed: [],
      spineGeneratedIndexed: [],
    });

    const singleFace = faces.slice(0, 1);
    const singleEvo = makeEmptyEvo(1);
    const multiFaces = faces;
    const multiEvo = makeEmptyEvo(3);

    // 1. buildSweepTopologyTags
    const sweep1 = buildSweepTopologyTags('ext1', 'sk1', [], singleEvo, singleFace, []);
    expect(sweep1.faceTags).toEqual(['ext1:sweepFace:0']);
    const sweep3 = buildSweepTopologyTags('ext1', 'sk1', [], multiEvo, multiFaces, []);
    expect(sweep3.faceTags).toEqual(['ext1:sweepFace:0', 'ext1:sweepFace:1', 'ext1:sweepFace:2']);

    // 2. buildLoftTopologyTags
    const loft1 = buildLoftTopologyTags('loft1', 2, singleEvo, singleFace, []);
    expect(loft1.faceTags).toEqual(['loft1:loftFace:0']);
    const loft3 = buildLoftTopologyTags('loft1', 2, multiEvo, multiFaces, []);
    expect(loft3.faceTags).toEqual(['loft1:loftFace:0', 'loft1:loftFace:1', 'loft1:loftFace:2']);

    // 3. buildPathSweepTopologyTags
    const pathSweep1 = buildPathSweepTopologyTags('ps1', [], singleEvo, singleFace, []);
    expect(pathSweep1.faceTags).toEqual(['ps1:sweepFace:0']);
    const pathSweep3 = buildPathSweepTopologyTags('ps1', [], multiEvo, multiFaces, []);
    expect(pathSweep3.faceTags).toEqual(['ps1:sweepFace:0', 'ps1:sweepFace:1', 'ps1:sweepFace:2']);

    // 4. propagateTopologyTags
    const prop1 = propagateTopologyTags('op1', 'shell', [], singleEvo, singleFace, []);
    expect(prop1.faceTags).toEqual(['op1:shell:face:0']);
    const prop3 = propagateTopologyTags('op1', 'shell', [], multiEvo, multiFaces, []);
    expect(prop3.faceTags).toEqual(['op1:shell:face:0', 'op1:shell:face:1', 'op1:shell:face:2']);

    // Guard against sparse-array regression (`undefined` or `'undefined#split*'`)
    for (const tags of [
      sweep1.faceTags,
      sweep3.faceTags,
      loft1.faceTags,
      loft3.faceTags,
      pathSweep1.faceTags,
      pathSweep3.faceTags,
      prop1.faceTags,
      prop3.faceTags,
    ]) {
      for (const tag of tags) {
        expect(typeof tag).toBe('string');
        expect(tag).not.toContain('undefined');
      }
    }
  });
});
