import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  extractSketchProfiles,
  PRECISION_PROFILES,
  resolveOriginPlaneFrame,
  type BRepKernel,
  type SketchEntity,
} from '../src/index.js';

describe('Sketch-to-BRep Extrude, Revolve, Booleans & DocumentSession (M2.2)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('Test #1 (winding lock): builds valid planar faces with CW holes on XY & XZ and splits >1.5π arcs', () => {
    const startHandles = kernel.getActiveShapeCount();
    const tol = PRECISION_PROFILES.machining.wireHealingToleranceMm;

    // 1a. XY circular plate R=10 with inner circular hole r=3
    const xyEntities: SketchEntity[] = [
      { id: 'c0', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'outer', kind: 'circle', centerPointId: 'c0', radius: 10, construction: false },
      { id: 'hole', kind: 'circle', centerPointId: 'c0', radius: 3, construction: false },
    ];
    const xyRegions = extractSketchProfiles(xyEntities, PRECISION_PROFILES.machining.loopWeldToleranceMm);
    expect(xyRegions).toHaveLength(1);
    const xyRegion = xyRegions[0]!;
    expect(xyRegion.holeLoops).toHaveLength(1);
    expect(xyRegion.holeLoops[0]!.signedArea).toBeLessThan(0);

    const xyFrame = resolveOriginPlaneFrame('XY');
    const xyFace = kernel.createPlanarFaceFromProfile(xyFrame, xyRegion, tol);
    try {
      expect(kernel.isValidShape(xyFace)).toBe(true);
      const area = kernel.getSurfaceArea(xyFace);
      expect(Math.abs(area - xyRegion.area)).toBeLessThan(1e-4);
    } finally {
      kernel.releaseShape(xyFace);
    }

    // 1b. XZ planar face with >1.5π Pac-Man arc split verification
    const r = 10;
    const angleStart = Math.PI / 6; // 30°
    const angleEnd = (11 * Math.PI) / 6; // 330° -> CCW sweep = 300° = 5π/3 > 1.5π
    const pacEntities: SketchEntity[] = [
      { id: 'pc', kind: 'point', x: 0, y: 0, construction: false },
      {
        id: 'ps',
        kind: 'point',
        x: r * Math.cos(angleStart),
        y: r * Math.sin(angleStart),
        construction: false,
      },
      {
        id: 'pe',
        kind: 'point',
        x: r * Math.cos(angleEnd),
        y: r * Math.sin(angleEnd),
        construction: false,
      },
      { id: 'l1', kind: 'line', startPointId: 'pc', endPointId: 'ps', construction: false },
      {
        id: 'a1',
        kind: 'arc',
        centerPointId: 'pc',
        startPointId: 'ps',
        endPointId: 'pe',
        radius: r,
        ccw: true,
        construction: false,
      },
      { id: 'l2', kind: 'line', startPointId: 'pe', endPointId: 'pc', construction: false },
    ];
    const pacRegions = extractSketchProfiles(pacEntities, PRECISION_PROFILES.machining.loopWeldToleranceMm);
    expect(pacRegions).toHaveLength(1);
    const expectedPacArea = (5 / 6) * Math.PI * r * r;
    expect(Math.abs(pacRegions[0]!.area - expectedPacArea)).toBeLessThan(1e-9);

    const xzFrame = resolveOriginPlaneFrame('XZ');
    const pacFace = kernel.createPlanarFaceFromProfile(xzFrame, pacRegions[0]!, tol);
    try {
      expect(kernel.isValidShape(pacFace)).toBe(true);
      expect(Math.abs(kernel.getSurfaceArea(pacFace) - expectedPacArea)).toBeLessThan(1e-4);
    } finally {
      kernel.releaseShape(pacFace);
    }

    expect(kernel.getActiveShapeCount()).toBe(startHandles);
  });

  it('Horology Watch Mainplate (horology profile): R=15 mm circle + 3 jewel holes extruded 1.2 mm (< 1e-4 mm^3)', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'WatchMainplate',
      precisionProfile: 'horology',
    });

    try {
      const skEval = session.execute({
        type: 'ADD_FEATURE',
        id: 'sk-mainplate',
        feature: {
          kind: 'sketch',
          name: 'Mainplate Sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY' },
            entities: [
              { id: 'c-main', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
              { id: 'outer', kind: 'circle', centerPointId: 'c-main', radius: 15, construction: false },
              { id: 'c-j1', kind: 'point', x: 5, y: 0, construction: false, fixed: true },
              { id: 'j1', kind: 'circle', centerPointId: 'c-j1', radius: 0.5, construction: false },
              { id: 'c-j2', kind: 'point', x: -4, y: 6, construction: false, fixed: true },
              { id: 'j2', kind: 'circle', centerPointId: 'c-j2', radius: 0.4, construction: false },
              { id: 'c-j3', kind: 'point', x: -4, y: -6, construction: false, fixed: true },
              { id: 'j3', kind: 'circle', centerPointId: 'c-j3', radius: 0.6, construction: false },
            ],
            constraints: [
              { id: 'r-main', kind: 'radius', entityId: 'outer', value: 15, driving: true },
              { id: 'r-j1', kind: 'radius', entityId: 'j1', value: 0.5, driving: true },
              { id: 'r-j2', kind: 'radius', entityId: 'j2', value: 0.4, driving: true },
              { id: 'r-j3', kind: 'radius', entityId: 'j3', value: 0.6, driving: true },
            ],
          },
        },
      });

      const skFeat = skEval.features[0]!;
      expect(skFeat.kind).toBe('sketch');
      if (skFeat.kind === 'sketch') {
        expect(skFeat.solveResult).not.toBeNull();
        expect(skFeat.solveResult!.status).toBe('fully_constrained');
        expect(skFeat.profiles).toHaveLength(1);
        expect(skFeat.profiles[0]!.holeLoops).toHaveLength(3);
      }

      const extEval = session.execute({
        type: 'ADD_FEATURE',
        id: 'ext-mainplate',
        feature: {
          kind: 'extrude',
          name: 'Mainplate Extrude',
          params: {
            sketchFeatureId: 'sk-mainplate',
            extent: { kind: 'blind', distance: 1.2, direction: 'normal' },
            operation: 'new',
          },
        },
      });

      const expectedVolume = 1.2 * Math.PI * (225 - 0.25 - 0.16 - 0.36);
      expect(Math.abs(extEval.totalVisibleVolume - expectedVolume)).toBeLessThan(1e-4);

      const extFeat = extEval.features.find((f) => f.id === 'ext-mainplate')!;
      expect(extFeat.kind).toBe('extrude');
      expect(extFeat.mesh).not.toBeNull();
      expect(extFeat.triangleCount).toBeGreaterThan(0);

      // Verify underlying B-Rep face & solid validity via kernel directly as well
      const planarFaces = session.getFeaturePlanarFaces('ext-mainplate');
      expect(planarFaces.length).toBe(2);
      const skRegions = skFeat.kind === 'sketch' ? skFeat.profiles : [];
      const directFace = kernel.createPlanarFaceFromProfile(
        resolveOriginPlaneFrame('XY'),
        skRegions[0]!,
        PRECISION_PROFILES.horology.wireHealingToleranceMm,
      );
      const directSolid = kernel.extrudeShape(directFace, [0, 0, 1.2]);
      try {
        expect(kernel.isValidShape(directFace)).toBe(true);
        expect(kernel.isValidShape(directSolid)).toBe(true);
        expect(Math.abs(kernel.getVolume(directSolid) - expectedVolume)).toBeLessThan(1e-4);
      } finally {
        kernel.releaseShape(directSolid);
        kernel.releaseShape(directFace);
      }
    } finally {
      session.dispose();
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('Machining Tangent Stadium Slot (machining profile): Symmetric Extrude 10 mm on XZ (< 1e-3 mm^3, Y in [-5, +5])', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'StadiumSlot',
      precisionProfile: 'machining',
    });

    try {
      session.execute({
        type: 'ADD_FEATURE',
        id: 'sk-stadium',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XZ' },
            entities: [
              { id: 'p0', kind: 'point', x: -10, y: -5, construction: false, fixed: true },
              { id: 'p1', kind: 'point', x: 10, y: -5, construction: false, fixed: true },
              { id: 'p2', kind: 'point', x: 10, y: 5, construction: false, fixed: true },
              { id: 'p3', kind: 'point', x: -10, y: 5, construction: false, fixed: true },
              { id: 'cr', kind: 'point', x: 10, y: 0, construction: false, fixed: true },
              { id: 'cl', kind: 'point', x: -10, y: 0, construction: false, fixed: true },
              { id: 'l-bot', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
              {
                id: 'arc-r',
                kind: 'arc',
                centerPointId: 'cr',
                startPointId: 'p1',
                endPointId: 'p2',
                radius: 5,
                ccw: true,
                construction: false,
              },
              { id: 'l-top', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
              {
                id: 'arc-l',
                kind: 'arc',
                centerPointId: 'cl',
                startPointId: 'p3',
                endPointId: 'p0',
                radius: 5,
                ccw: true,
                construction: false,
              },
            ],
            constraints: [],
          },
        },
      });

      const extEval = session.execute({
        type: 'ADD_FEATURE',
        id: 'ext-stadium',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: 'sk-stadium',
            extent: { kind: 'symmetric', distance: 10 },
            operation: 'new',
          },
        },
      });

      const expectedVolume = (200 + 25 * Math.PI) * 10;
      expect(Math.abs(extEval.totalVisibleVolume - expectedVolume)).toBeLessThan(1e-3);
      expect(extEval.boundingBox).not.toBeNull();
      expect(Math.abs(extEval.boundingBox!.min[1] - -5)).toBeLessThan(1e-4);
      expect(Math.abs(extEval.boundingBox!.max[1] - 5)).toBeLessThan(1e-4);
      expect(Math.abs(extEval.boundingBox!.min[0] - -15)).toBeLessThan(1e-4);
      expect(Math.abs(extEval.boundingBox!.max[0] - 15)).toBeLessThan(1e-4);
      expect(Math.abs(extEval.boundingBox!.min[2] - -5)).toBeLessThan(1e-4);
      expect(Math.abs(extEval.boundingBox!.max[2] - 5)).toBeLessThan(1e-4);
    } finally {
      session.dispose();
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('Sketch-on-Planar-Face + Through Cut + Join + normalized tessellateWithFaces faceGroups', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'FaceCutAndJoin',
      precisionProfile: 'machining',
    });

    try {
      // 1. Base 40x30x20 mm box
      session.execute({
        type: 'ADD_FEATURE',
        id: 'base-box',
        feature: {
          kind: 'box',
          params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] },
        },
      });

      // 2. Inspect planar faces and confirm outward shapeOrientation normal correction on top face (z=20)
      const boxFaces = session.getFeaturePlanarFaces('base-box');
      expect(boxFaces).toHaveLength(6);

      const topFace = boxFaces.find(
        (f) => f.frame.normal[2] > 0.999 && Math.abs(f.frame.origin[2] - 20) < 1e-6,
      );
      expect(topFace).toBeDefined();
      expect(Math.abs(topFace!.frame.origin[0] - 20)).toBeLessThan(1e-6);
      expect(Math.abs(topFace!.frame.origin[1] - 15)).toBeLessThan(1e-6);

      const bottomFace = boxFaces.find(
        (f) => f.frame.normal[2] < -0.999 && Math.abs(f.frame.origin[2]) < 1e-6,
      );
      expect(bottomFace).toBeDefined();

      // 3. Sketch r=5 mm circle centered on top face (local (0,0) = face centroid (20,15,20))
      session.execute({
        type: 'ADD_FEATURE',
        id: 'sk-top-hole',
        feature: {
          kind: 'sketch',
          params: {
            plane: {
              kind: 'planarFace',
              sourceFeatureId: 'base-box',
              face: {
                faceIndex: topFace!.faceIndex,
                normalHint: topFace!.frame.normal,
                centroidHint: topFace!.frame.origin,
              },
            },
            entities: [
              { id: 'hc', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
              { id: 'h-circ', kind: 'circle', centerPointId: 'hc', radius: 5, construction: false },
            ],
            constraints: [],
          },
        },
      });

      // 4. Through Cut downward (-normal) through the 40x30x20 box
      const cutEval = session.execute({
        type: 'ADD_FEATURE',
        id: 'cut-hole',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: 'sk-top-hole',
            extent: { kind: 'through', direction: 'reverse' },
            operation: 'cut',
            targetFeatureIds: ['base-box'],
          },
        },
      });

      const expectedCutVolume = 24000 - 500 * Math.PI;
      expect(Math.abs(cutEval.totalVisibleVolume - expectedCutVolume)).toBeLessThan(1e-3);
      expect(cutEval.visibleFeatureCount).toBe(1);

      // Consumed target base-box remains in feature tree but has suppressed mesh
      const baseBoxEval = cutEval.features.find((f) => f.id === 'base-box')!;
      expect(baseBoxEval.mesh).toBeNull();
      const cutFeatEval = cutEval.features.find((f) => f.id === 'cut-hole')!;
      expect(cutFeatEval.mesh).not.toBeNull();

      // 5. Verify normalized tessellateWithFaces [triStart, triCount, faceIndex] triples
      const cutPlanarFaces = session.getFeaturePlanarFaces('cut-hole');
      expect(cutPlanarFaces).toHaveLength(6); // 6 planar faces + 1 cylindrical bore face = 7 total faces

      const meshWithFaces = session.tessellateFeatureWithFaces('cut-hole');
      expect(meshWithFaces.faceCount).toBe(7);
      expect(meshWithFaces.faceGroups.length).toBe(meshWithFaces.faceCount * 3);

      let expectedTriStart = 0;
      const seenFaceIndices = new Set<number>();
      for (let g = 0; g < meshWithFaces.faceCount; g++) {
        const triStart = meshWithFaces.faceGroups[g * 3]!;
        const triCount = meshWithFaces.faceGroups[g * 3 + 1]!;
        const faceIndex = meshWithFaces.faceGroups[g * 3 + 2]!;
        expect(triStart).toBe(expectedTriStart);
        expect(triCount).toBeGreaterThan(0);
        expect(faceIndex).toBeGreaterThanOrEqual(0);
        expect(faceIndex).toBeLessThan(meshWithFaces.faceCount);
        seenFaceIndices.add(faceIndex);
        expectedTriStart += triCount;
      }
      expect(expectedTriStart).toBe(meshWithFaces.triangleCount);
      for (const pf of cutPlanarFaces) {
        expect(seenFaceIndices.has(pf.faceIndex)).toBe(true);
      }

      // 6. Join boss on the top face of the cut solid (annular boss R=9, r=5, height=4 -> vol = 4*π*(81-25) = 224π)
      const cutTopFace = cutPlanarFaces.find(
        (f) => f.frame.normal[2] > 0.999 && Math.abs(f.frame.origin[2] - 20) < 1e-6,
      );
      expect(cutTopFace).toBeDefined();

      session.execute({
        type: 'ADD_FEATURE',
        id: 'sk-boss',
        feature: {
          kind: 'sketch',
          params: {
            plane: {
              kind: 'planarFace',
              sourceFeatureId: 'cut-hole',
              face: {
                faceIndex: cutTopFace!.faceIndex,
                normalHint: cutTopFace!.frame.normal,
                centroidHint: cutTopFace!.frame.origin,
              },
            },
            entities: [
              { id: 'bc', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
              { id: 'b-out', kind: 'circle', centerPointId: 'bc', radius: 9, construction: false },
              { id: 'b-in', kind: 'circle', centerPointId: 'bc', radius: 5, construction: false },
            ],
            constraints: [],
          },
        },
      });

      const joinEval = session.execute({
        type: 'ADD_FEATURE',
        id: 'join-boss',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: 'sk-boss',
            extent: { kind: 'blind', distance: 4, direction: 'normal' },
            operation: 'join',
            targetFeatureIds: ['cut-hole'],
          },
        },
      });

      const expectedJoinVolume = expectedCutVolume + 4 * Math.PI * (81 - 25);
      expect(Math.abs(joinEval.totalVisibleVolume - expectedJoinVolume)).toBeLessThan(1e-3);
      expect(joinEval.visibleFeatureCount).toBe(1);
      expect(joinEval.features.find((f) => f.id === 'cut-hole')!.mesh).toBeNull();
      expect(joinEval.features.find((f) => f.id === 'join-boss')!.mesh).not.toBeNull();
    } finally {
      session.dispose();
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('Revolve (360°, 180° positive, and 180° symmetric): 10x8 mm rect at u in [10,20] around +Z (< 1e-3 mm^3)', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'RevolveTests',
      precisionProfile: 'machining',
    });

    try {
      const rect = createRectangleSketchPrimitives([10, 0], 10, 8, {
        idPrefix: 'rev',
        fixOrigin: true,
        constrainDimensions: true,
      });

      session.execute({
        type: 'ADD_FEATURE',
        id: 'sk-rev',
        feature: {
          kind: 'sketch',
          params: {
            // XZ plane: u = +X, v = +Z
            plane: { kind: 'origin', plane: 'XZ' },
            entities: [
              ...rect.entities,
              { id: 'ax-p0', kind: 'point', x: 0, y: 0, construction: true, fixed: true },
              { id: 'ax-p1', kind: 'point', x: 0, y: 10, construction: true, fixed: true },
              { id: 'ax-z', kind: 'line', startPointId: 'ax-p0', endPointId: 'ax-p1', construction: true },
            ],
            constraints: rect.constraints,
          },
        },
      });

      // 360° full revolution using construction sketchLine axis
      const fullEval = session.execute({
        type: 'ADD_FEATURE',
        id: 'rev-360',
        feature: {
          kind: 'revolve',
          params: {
            sketchFeatureId: 'sk-rev',
            axis: { kind: 'sketchLine', entityId: 'ax-z' },
            angleRad: 2 * Math.PI,
            direction: 'positive',
            operation: 'new',
          },
        },
      });
      const expected360 = 2400 * Math.PI;
      expect(Math.abs(fullEval.totalVisibleVolume - expected360)).toBeLessThan(1e-3);

      // Update to 180° positive revolution using explicit2D axis
      const halfEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'rev-360',
        patch: {
          kind: 'revolve',
          params: {
            sketchFeatureId: 'sk-rev',
            axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
            angleRad: Math.PI,
            direction: 'positive',
            operation: 'new',
          },
        },
      });
      const expected180 = 1200 * Math.PI;
      expect(Math.abs(halfEval.totalVisibleVolume - expected180)).toBeLessThan(1e-3);

      // Update to 180° symmetric revolution -> Y spans [-20, +20], X spans [0, +20]
      const symEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'rev-360',
        patch: {
          kind: 'revolve',
          params: {
            sketchFeatureId: 'sk-rev',
            axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
            angleRad: Math.PI,
            direction: 'symmetric',
            operation: 'new',
          },
        },
      });
      expect(Math.abs(symEval.totalVisibleVolume - expected180)).toBeLessThan(1e-3);
      expect(symEval.boundingBox).not.toBeNull();
      expect(Math.abs(symEval.boundingBox!.min[1] - -20)).toBeLessThan(1e-4);
      expect(Math.abs(symEval.boundingBox!.max[1] - 20)).toBeLessThan(1e-4);
      expect(Math.abs(symEval.boundingBox!.min[0] - 0)).toBeLessThan(1e-4);
      expect(Math.abs(symEval.boundingBox!.max[0] - 20)).toBeLessThan(1e-4);
    } finally {
      session.dispose();
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('Parametric Sketch Edit + Deterministic Undo/Redo + STEP AP214/AP242 + Zero Handle Leaks', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'ParametricEditPlate',
      precisionProfile: 'machining',
    });

    try {
      const rect40 = createRectangleSketchPrimitives([0, 0], 40, 20, {
        idPrefix: 'pe',
        fixOrigin: true,
        constrainDimensions: true,
      });

      session.execute({
        type: 'ADD_FEATURE',
        id: 'sk-1',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY' },
            entities: rect40.entities,
            constraints: rect40.constraints,
          },
        },
      });

      const initialEval = session.execute({
        type: 'ADD_FEATURE',
        id: 'ext-1',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: 'sk-1',
            extent: { kind: 'blind', distance: 10, direction: 'normal' },
            operation: 'new',
          },
        },
      });
      expect(Math.abs(initialEval.totalVisibleVolume - 8000)).toBeLessThan(1e-3);

      // Edit width constraint from 40 mm -> 50 mm (keeping initial point coords at 40 so solver drives update)
      const updatedConstraints = rect40.constraints.map((c) =>
        c.id === 'pe-c-width' && c.kind === 'horizontalDistance' ? { ...c, value: 50 } : c,
      );
      const editedEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'sk-1',
        patch: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY' },
            entities: rect40.entities,
            constraints: updatedConstraints,
          },
        },
      });
      expect(Math.abs(editedEval.totalVisibleVolume - 10000)).toBeLessThan(1e-3);

      // Undo -> back to 8000 mm^3
      const undoneEval = session.undo();
      expect(Math.abs(undoneEval.totalVisibleVolume - 8000)).toBeLessThan(1e-3);

      // Redo -> back to 10000 mm^3
      const redoneEval = session.redo();
      expect(Math.abs(redoneEval.totalVisibleVolume - 10000)).toBeLessThan(1e-3);

      // Export STEP AP214 & AP242
      const stepAp214 = session.exportStep({ schema: 'AP214' });
      expect(stepAp214.trimStart().startsWith('ISO-10303-21;')).toBe(true);
      expect(stepAp214.trimEnd().endsWith('END-ISO-10303-21;')).toBe(true);
      expect(stepAp214).toContain('AUTOMOTIVE_DESIGN');

      const stepAp242 = session.exportStep({ schema: 'AP242' });
      expect(stepAp242.trimStart().startsWith('ISO-10303-21;')).toBe(true);
      expect(stepAp242.trimEnd().endsWith('END-ISO-10303-21;')).toBe(true);
      expect(stepAp242).toContain('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING');
    } finally {
      session.dispose();
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('Boolean Intersect & Leather precision profile evaluation with zero leaked handles', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'LeatherPanelIntersect',
      precisionProfile: 'leather',
    });

    try {
      session.execute({
        type: 'ADD_FEATURE',
        id: 'panel-base',
        feature: {
          kind: 'box',
          params: { width: 100, depth: 80, height: 2, origin: [0, 0, 0] },
        },
      });

      const clipRect = createRectangleSketchPrimitives([20, 10], 50, 40, {
        idPrefix: 'lth',
        fixOrigin: true,
        constrainDimensions: true,
      });

      session.execute({
        type: 'ADD_FEATURE',
        id: 'sk-clip',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY' },
            entities: clipRect.entities,
            constraints: clipRect.constraints,
          },
        },
      });

      const intEval = session.execute({
        type: 'ADD_FEATURE',
        id: 'ext-intersect',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: 'sk-clip',
            extent: { kind: 'through', direction: 'normal' },
            operation: 'intersect',
            targetFeatureIds: ['panel-base'],
          },
        },
      });

      // Overlap of [0,100]x[0,80]x[0,2] with [20,70]x[10,50]x[0,2] = 50 * 40 * 2 = 4000 mm^3
      expect(Math.abs(intEval.totalVisibleVolume - 4000)).toBeLessThan(1e-2);
      expect(intEval.visibleFeatureCount).toBe(1);
      expect(intEval.features.find((f) => f.id === 'panel-base')!.mesh).toBeNull();
    } finally {
      session.dispose();
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
  });
});
