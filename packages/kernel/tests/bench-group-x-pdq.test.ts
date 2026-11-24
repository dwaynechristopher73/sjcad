import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  checkShapePdq,
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  extractSketchProfiles,
  getPdqThresholdMm,
  getPdqToleranceLimitMm,
  PRECISION_PROFILES,
  resolveOriginPlaneFrame,
  VDA_4955_DEFAULT_THRESHOLD_MM,
  type BRepKernel,
  type PrecisionProfileId,
  type RawEdgeDescriptor,
  type RawFaceDescriptor,
  type ShapeId,
  type ShapeMaxTolerances,
  type SketchEntity,
} from '../src/index.js';

const ALL_PROFILES: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];

interface MockPdqFixture {
  readonly valid?: boolean;
  readonly tolerances?: Partial<ShapeMaxTolerances>;
  readonly faces?: readonly RawFaceDescriptor[];
  readonly edges?: readonly RawEdgeDescriptor[];
}

function createMockPdqKernel(fixture: MockPdqFixture): {
  kernel: BRepKernel;
  shapeId: ShapeId;
} {
  const defaultFaces: readonly RawFaceDescriptor[] = [
    {
      faceIndex: 0,
      surfaceKind: 'plane',
      normal: [0, 0, 1],
      centroid: [5, 5, 10],
      area: 100,
    },
  ];
  const defaultEdges: readonly RawEdgeDescriptor[] = [
    {
      edgeIndex: 0,
      curveKind: 'line',
      midPoint: [5, 0, 10],
      tangent: [1, 0, 0],
      length: 10,
      adjacentFaceIndices: [0, 1],
      isSeam: false,
    },
  ];
  const tolerances: ShapeMaxTolerances = {
    maxVertexToleranceMm: fixture.tolerances?.maxVertexToleranceMm ?? 1e-7,
    maxEdgeToleranceMm: fixture.tolerances?.maxEdgeToleranceMm ?? 1e-7,
    maxFaceToleranceMm: fixture.tolerances?.maxFaceToleranceMm ?? 1e-7,
    maxToleranceMm:
      fixture.tolerances?.maxToleranceMm ??
      Math.max(
        fixture.tolerances?.maxVertexToleranceMm ?? 1e-7,
        fixture.tolerances?.maxEdgeToleranceMm ?? 1e-7,
        fixture.tolerances?.maxFaceToleranceMm ?? 1e-7,
      ),
    vertexCount: fixture.tolerances?.vertexCount ?? 8,
    edgeCount: fixture.tolerances?.edgeCount ?? (fixture.edges ?? defaultEdges).length,
    faceCount: fixture.tolerances?.faceCount ?? (fixture.faces ?? defaultFaces).length,
  };

  const mockKernel = {
    isValidShape: () => fixture.valid ?? true,
    getShapeMaxTolerances: () => tolerances,
    getFaceDescriptors: () => fixture.faces ?? defaultFaces,
    getEdgeDescriptors: () => fixture.edges ?? defaultEdges,
  } as unknown as BRepKernel;

  return {
    kernel: mockKernel,
    shapeId: 'mock-shape-1' as ShapeId,
  };
}

describe('Group X — Profile-Scaled PDQ Checker (INFRA-BENCH-2 / X-13)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('X-13 profile thresholds match VDA 4955 (0.020 mm machining/leather) and horology minFeatureSizeMm (0.001 mm)', () => {
    expect(VDA_4955_DEFAULT_THRESHOLD_MM).toBe(0.02);
    expect(getPdqThresholdMm('horology')).toBe(PRECISION_PROFILES.horology.minFeatureSizeMm);
    expect(getPdqThresholdMm('horology')).toBe(1e-3);
    expect(getPdqThresholdMm('machining')).toBe(0.02);
    expect(getPdqThresholdMm('leather')).toBe(0.02);

    expect(getPdqToleranceLimitMm('horology')).toBe(1e-4);
    expect(getPdqToleranceLimitMm('machining')).toBe(1e-3);
    expect(getPdqToleranceLimitMm('leather')).toBe(0.02);

    expect(() => getPdqThresholdMm('unknown' as PrecisionProfileId)).toThrow(RangeError);
    expect(() => getPdqToleranceLimitMm('unknown' as PrecisionProfileId)).toThrow(RangeError);
  });

  it('X-13 clean canonical solids (Box, Cylinder, Cone, Sphere, Torus, Filleted, Chamfered, Shelled, Lofted, Swept) report 0 violations across all profiles with 0 handle leaks', () => {
    for (const profileId of ALL_PROFILES) {
      const profile = PRECISION_PROFILES[profileId];
      const expectedThreshold = getPdqThresholdMm(profileId);
      const expectedTolLimit = getPdqToleranceLimitMm(profileId);

      const shapes: Array<{ readonly label: string; readonly shapeId: ShapeId }> = [];
      const tempShapes: ShapeId[] = [];

      try {
        // Elementary primitives
        shapes.push({
          label: 'Box',
          shapeId: kernel.createBox({ width: 20, depth: 15, height: 10 }),
        });
        shapes.push({
          label: 'Cylinder',
          shapeId: kernel.createCylinder({ radius: 10, height: 20 }),
        });
        shapes.push({
          label: 'Cone (frustum)',
          shapeId: kernel.createCone({ bottomRadius: 10, topRadius: 4, height: 20 }),
        });
        shapes.push({
          label: 'Cone (pointed apex)',
          shapeId: kernel.createCone({ bottomRadius: 10, topRadius: 0, height: 20 }),
        });
        shapes.push({
          label: 'Sphere',
          shapeId: kernel.createSphere({ radius: 10 }),
        });
        shapes.push({
          label: 'Torus',
          shapeId: kernel.createTorus({ majorRadius: 15, minorRadius: 4 }),
        });

        // Dressed solids (Fillet, Chamfer, Shell)
        const baseBox = kernel.createBox({ width: 20, depth: 20, height: 20 });
        tempShapes.push(baseBox);

        shapes.push({
          label: 'Filleted Box',
          shapeId: kernel.filletShape(baseBox, [{ edgeIndex: 0, radius: 2 }], profile.minFeatureSizeMm)
            .shapeId,
        });
        shapes.push({
          label: 'Chamfered Box',
          shapeId: kernel.chamferShape(
            baseBox,
            [{ kind: 'symmetric', edgeIndex: 0, distance: 2 }],
            profile.minFeatureSizeMm,
          ).shapeId,
        });
        shapes.push({
          label: 'Shelled Box',
          shapeId: kernel.shellShape(baseBox, [5], 2, {
            direction: 'inward',
            toleranceMm: profile.shellToleranceMm,
            booleanFuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
            simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
          }).shapeId,
        });

        // Lofted solid
        const xy = resolveOriginPlaneFrame('XY');
        const xyTop = { ...xy, origin: [0, 0, 20] as const };
        const rectBottom = createRectangleSketchPrimitives([-10, -10], 20, 20);
        const rectTop = createRectangleSketchPrimitives([-5, -5], 10, 10);
        const regionBottom = extractSketchProfiles(rectBottom.entities, profile.loopWeldToleranceMm)[0];
        const regionTop = extractSketchProfiles(rectTop.entities, profile.loopWeldToleranceMm)[0];
        expect(regionBottom).toBeDefined();
        expect(regionTop).toBeDefined();

        shapes.push({
          label: 'Lofted Solid',
          shapeId: kernel.loftShape(
            [
              { frame: xy, region: regionBottom! },
              { frame: xyTop, region: regionTop! },
            ],
            {
              isSolid: true,
              ruled: false,
              wireHealingToleranceMm: profile.wireHealingToleranceMm,
            },
          ).shapeId,
        });

        // Swept solid
        const sweepProfileRect = createRectangleSketchPrimitives([-2, -2], 4, 4);
        const sweepRegion = extractSketchProfiles(
          sweepProfileRect.entities,
          profile.loopWeldToleranceMm,
        )[0];
        expect(sweepRegion).toBeDefined();
        const xz = resolveOriginPlaneFrame('XZ');
        const spineEntities: readonly SketchEntity[] = [
          { id: 'sp0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
          { id: 'sp1', kind: 'point', x: 0, y: 20, construction: false, fixed: true },
          {
            id: 'sl0',
            kind: 'line',
            startPointId: 'sp0',
            endPointId: 'sp1',
            construction: false,
          },
        ];
        shapes.push({
          label: 'Swept Solid',
          shapeId: kernel.sweepShape(
            xy,
            sweepRegion!,
            { kind: 'sketchEntities', frame: xz, entities: spineEntities },
            {
              mode: 'fixed',
              transitionMode: 'transformed',
              wireHealingToleranceMm: profile.wireHealingToleranceMm,
              tol3dMm: profile.sweepTol3dMm,
              boundTolMm: profile.sweepBoundTolMm,
              tolAngularRad: profile.sweepTolAngularRad,
              booleanSimplifyAngularTolRad: profile.booleanSimplifyAngularTolRad,
            },
          ).shapeId,
        });

        // Exported & re-imported STEP AP242 solid
        const stepText = kernel.exportStep(shapes[0]!.shapeId, { schema: 'AP242' });
        shapes.push({
          label: 'STEP AP242 Round-Trip Box',
          shapeId: kernel.importStep(stepText),
        });

        for (const { label, shapeId } of shapes) {
          const activeBefore = kernel.getActiveShapeCount();
          const wasmBefore = kernel.getWasmShapeCount();

          const report = checkShapePdq(kernel, shapeId, profileId);

          expect(report.ok, `${profileId} ${label}: ${JSON.stringify(report.violations)}`).toBe(
            true,
          );
          expect(report.profileId).toBe(profileId);
          expect(report.thresholdMm).toBe(expectedThreshold);
          expect(report.toleranceLimitMm).toBe(expectedTolLimit);
          expect(report.sliverAreaThresholdMm2).toBeCloseTo(
            expectedThreshold * expectedThreshold,
            15,
          );
          expect(report.violationCount).toBe(0);
          expect(report.violations).toEqual([]);
          expect(report.maxVertexTol).toBeLessThanOrEqual(expectedTolLimit);
          expect(report.maxEdgeTol).toBeLessThanOrEqual(expectedTolLimit);
          expect(report.maxFaceTol).toBeLessThanOrEqual(expectedTolLimit);
          expect(report.inspectedEdgeCount).toBeGreaterThan(0);
          expect(report.inspectedFaceCount).toBeGreaterThan(0);

          // Check itself must leak 0 JS and 0 WASM handles
          expect(kernel.getActiveShapeCount()).toBe(activeBefore);
          expect(kernel.getWasmShapeCount()).toBe(wasmBefore);
        }
      } finally {
        for (const { shapeId } of shapes) {
          kernel.releaseShape(shapeId);
        }
        for (const shapeId of tempShapes) {
          kernel.releaseShape(shapeId);
        }
      }

      // P-13 zero-leak check after each profile sweep
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    }
  });

  it('X-13 real OCCT sub-threshold geometry triggers profile-scaled TINY_EDGE and SLIVER_FACE deterministically with 0 leaks', () => {
    const watchScaleWafer = kernel.createBox({ width: 5, depth: 5, height: 0.005 });
    const subHorologyWafer = kernel.createBox({ width: 5, depth: 5, height: 0.0005 });
    const machiningSliverRod = kernel.createBox({ width: 0.005, depth: 0.005, height: 10 });
    const horologySliverRod = kernel.createBox({ width: 0.0005, depth: 0.0005, height: 1 });
    const tinyTipCone = kernel.createCone({ bottomRadius: 10, topRadius: 0.001, height: 20 });

    try {
      // 1. 0.005 mm wafer: valid for horology (threshold 0.001 mm), TINY_EDGE for machining/leather (0.020 mm)
      const waferHorology = checkShapePdq(kernel, watchScaleWafer, 'horology');
      expect(waferHorology.ok).toBe(true);
      expect(waferHorology.violationCount).toBe(0);

      for (const profileId of ['machining', 'leather'] as const) {
        const report = checkShapePdq(kernel, watchScaleWafer, profileId);
        expect(report.ok).toBe(false);
        const tinyEdges = report.violations.filter((v) => v.code === 'TINY_EDGE');
        expect(tinyEdges).toHaveLength(4);
        for (const v of tinyEdges) {
          expect(v.entityKind).toBe('edge');
          expect(v.entityIndex).not.toBeNull();
          expect(v.measured).toBeCloseTo(0.005, 6);
          expect(v.threshold).toBe(0.02);
        }
        expect(report.violations.filter((v) => v.code === 'SLIVER_FACE')).toHaveLength(0);
      }

      // 2. 0.0005 mm wafer: below horology minFeatureSizeMm (0.001 mm) -> fails ALL 3 profiles
      for (const profileId of ALL_PROFILES) {
        const report = checkShapePdq(kernel, subHorologyWafer, profileId);
        expect(report.ok).toBe(false);
        const tinyEdges = report.violations.filter((v) => v.code === 'TINY_EDGE');
        expect(tinyEdges).toHaveLength(4);
        expect(tinyEdges[0]!.measured).toBeCloseTo(0.0005, 7);
        expect(tinyEdges[0]!.threshold).toBe(getPdqThresholdMm(profileId));
      }

      // 3. 0.005 x 0.005 x 10 mm rod: end-cap faces have area 2.5e-5 mm² < 4e-4 mm² (0.020²),
      //    but > 1e-6 mm² (0.001²) -> passes horology, triggers 2 SLIVER_FACE + 8 TINY_EDGE on machining/leather
      const rodHorology = checkShapePdq(kernel, machiningSliverRod, 'horology');
      expect(rodHorology.ok).toBe(true);
      expect(rodHorology.violationCount).toBe(0);

      for (const profileId of ['machining', 'leather'] as const) {
        const report = checkShapePdq(kernel, machiningSliverRod, profileId);
        expect(report.ok).toBe(false);
        const sliverFaces = report.violations.filter((v) => v.code === 'SLIVER_FACE');
        const tinyEdges = report.violations.filter((v) => v.code === 'TINY_EDGE');
        expect(sliverFaces).toHaveLength(2);
        expect(tinyEdges).toHaveLength(8);
        for (const sf of sliverFaces) {
          expect(sf.entityKind).toBe('face');
          expect(sf.measured).toBeCloseTo(2.5e-5, 9);
          expect(sf.threshold).toBeCloseTo(4e-4, 12);
        }
      }

      // 4. 0.0005 x 0.0005 x 1 mm rod: end-cap faces have area 2.5e-7 mm² < 1e-6 mm² -> fails horology too
      const microRodHorology = checkShapePdq(kernel, horologySliverRod, 'horology');
      expect(microRodHorology.ok).toBe(false);
      expect(microRodHorology.violations.filter((v) => v.code === 'SLIVER_FACE')).toHaveLength(2);
      expect(microRodHorology.violations.filter((v) => v.code === 'TINY_EDGE')).toHaveLength(8);

      // 5. Cone with tiny nonzero top radius 0.001 mm (circumference ~0.00628 mm, cap area ~3.14e-6 mm²)
      //    must NOT be exempted by pointed-cone apex singularity logic under machining/leather
      const tinyConeMachining = checkShapePdq(kernel, tinyTipCone, 'machining');
      expect(tinyConeMachining.ok).toBe(false);
      expect(tinyConeMachining.violations.filter((v) => v.code === 'TINY_EDGE')).toHaveLength(1);
      expect(tinyConeMachining.violations.filter((v) => v.code === 'SLIVER_FACE')).toHaveLength(1);

      const tinyConeHorology = checkShapePdq(kernel, tinyTipCone, 'horology');
      expect(tinyConeHorology.ok).toBe(true);
    } finally {
      kernel.releaseShape(watchScaleWafer);
      kernel.releaseShape(subHorologyWafer);
      kernel.releaseShape(machiningSliverRod);
      kernel.releaseShape(horologySliverRod);
      kernel.releaseShape(tinyTipCone);
    }

    // P-13 handle hygiene invariant
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('X-13 detects TOLERANCE_VIOLATION, INVALID_SHAPE, degenerate SLIVER_FACE, and edge-case TINY_EDGE deterministically', () => {
    // 1. INVALID_SHAPE detection
    {
      const { kernel: mock, shapeId } = createMockPdqKernel({ valid: false });
      const report = checkShapePdq(mock, shapeId, 'machining');
      expect(report.ok).toBe(false);
      expect(report.violationCount).toBe(1);
      expect(report.violations[0]).toMatchObject({
        code: 'INVALID_SHAPE',
        entityKind: 'shape',
        entityIndex: null,
        measured: null,
        threshold: null,
      });
    }

    // 2. TOLERANCE_VIOLATION across all 3 profiles (including VDA 4955 0.020 mm cap on leather)
    const tolCases: readonly {
      profileId: PrecisionProfileId;
      passingTol: number;
      failingTol: number;
    }[] = [
      { profileId: 'horology', passingTol: 1e-4, failingTol: 1.01e-4 },
      { profileId: 'machining', passingTol: 1e-3, failingTol: 1.01e-3 },
      { profileId: 'leather', passingTol: 0.02, failingTol: 0.021 },
    ];

    for (const { profileId, passingTol, failingTol } of tolCases) {
      const okFixture = createMockPdqKernel({
        tolerances: {
          maxVertexToleranceMm: passingTol,
          maxEdgeToleranceMm: passingTol,
          maxFaceToleranceMm: passingTol,
          maxToleranceMm: passingTol,
        },
      });
      const okReport = checkShapePdq(okFixture.kernel, okFixture.shapeId, profileId);
      expect(okReport.ok, `${profileId} boundary tol=${passingTol}`).toBe(true);

      const failFixture = createMockPdqKernel({
        tolerances: {
          maxVertexToleranceMm: failingTol,
          maxEdgeToleranceMm: failingTol,
          maxFaceToleranceMm: failingTol,
          maxToleranceMm: failingTol,
        },
      });
      const failReport = checkShapePdq(failFixture.kernel, failFixture.shapeId, profileId);
      expect(failReport.ok).toBe(false);
      const tolViolations = failReport.violations.filter((v) => v.code === 'TOLERANCE_VIOLATION');
      expect(tolViolations).toHaveLength(3);
      expect(tolViolations.map((v) => v.entityKind)).toEqual(['vertex', 'edge', 'face']);
      expect(failReport.maxVertexTol).toBe(failingTol);
      expect(failReport.maxEdgeTol).toBe(failingTol);
      expect(failReport.maxFaceTol).toBe(failingTol);
    }

    // 3. Non-finite / negative tolerance and shape-wide tolerance fallback
    {
      const nanFixture = createMockPdqKernel({
        tolerances: {
          maxVertexToleranceMm: Number.NaN,
          maxEdgeToleranceMm: -1e-5,
          maxFaceToleranceMm: 1e-7,
          maxToleranceMm: 1e-7,
        },
      });
      const nanReport = checkShapePdq(nanFixture.kernel, nanFixture.shapeId, 'machining');
      expect(nanReport.ok).toBe(false);
      expect(nanReport.violations.filter((v) => v.code === 'TOLERANCE_VIOLATION')).toHaveLength(2);

      const fallbackFixture = createMockPdqKernel({
        tolerances: {
          maxVertexToleranceMm: 1e-7,
          maxEdgeToleranceMm: 1e-7,
          maxFaceToleranceMm: 1e-7,
          maxToleranceMm: 0.05,
        },
      });
      const fallbackReport = checkShapePdq(
        fallbackFixture.kernel,
        fallbackFixture.shapeId,
        'machining',
      );
      expect(fallbackReport.ok).toBe(false);
      expect(fallbackReport.violations).toHaveLength(1);
      expect(fallbackReport.violations[0]).toMatchObject({
        code: 'TOLERANCE_VIOLATION',
        entityKind: 'shape',
        measured: 0.05,
        threshold: 1e-3,
      });
    }

    // 4. Degenerate SLIVER_FACE bounds (zero area, NaN centroid, zero normal)
    {
      const { kernel: mock, shapeId } = createMockPdqKernel({
        faces: [
          {
            faceIndex: 0,
            surfaceKind: 'plane',
            normal: [0, 0, 1],
            centroid: [0, 0, 0],
            area: 0,
          },
          {
            faceIndex: 1,
            surfaceKind: 'plane',
            normal: [0, 0, 1],
            centroid: [0, Number.NaN, 0],
            area: 25,
          },
          {
            faceIndex: 2,
            surfaceKind: 'bspline',
            normal: [0, 0, 0],
            centroid: [1, 2, 3],
            area: 25,
          },
        ],
      });
      const report = checkShapePdq(mock, shapeId, 'horology');
      expect(report.ok).toBe(false);
      const sliverViolations = report.violations.filter((v) => v.code === 'SLIVER_FACE');
      expect(sliverViolations).toHaveLength(3);
      expect(sliverViolations.map((v) => v.entityIndex)).toEqual([0, 1, 2]);
    }

    // 5. TINY_EDGE boundary & degenerate planar/shared edge must NOT be exempted
    {
      const { kernel: mock, shapeId } = createMockPdqKernel({
        faces: [
          {
            faceIndex: 0,
            surfaceKind: 'plane',
            normal: [0, 0, 1],
            centroid: [0, 0, 0],
            area: 100,
          },
          {
            faceIndex: 1,
            surfaceKind: 'sphere',
            normal: [0, 0, 1],
            centroid: [0, 0, 0],
            area: 100,
          },
        ],
        edges: [
          // Exact threshold equality -> PASS
          {
            edgeIndex: 0,
            curveKind: 'line',
            midPoint: [0, 0, 0],
            tangent: [1, 0, 0],
            length: 0.02,
            adjacentFaceIndices: [0],
            isSeam: false,
          },
          // Degenerate zero-length edge on a planar face -> MUST FAIL
          {
            edgeIndex: 1,
            curveKind: 'line',
            midPoint: [0, 0, 0],
            tangent: [0, 0, 0],
            length: 0,
            adjacentFaceIndices: [0],
            isSeam: false,
          },
          // Degenerate zero-length edge shared by two faces (including sphere) -> MUST FAIL
          {
            edgeIndex: 2,
            curveKind: 'other',
            midPoint: [0, 0, 0],
            tangent: [0, 0, 0],
            length: 0,
            adjacentFaceIndices: [0, 1],
            isSeam: false,
          },
          // True sphere UV pole singularity -> EXEMPT
          {
            edgeIndex: 3,
            curveKind: 'other',
            midPoint: [0, 0, 10],
            tangent: [0, 0, 0],
            length: 1e-15,
            adjacentFaceIndices: [1],
            isSeam: false,
          },
          // Non-finite length -> MUST FAIL
          {
            edgeIndex: 4,
            curveKind: 'bspline',
            midPoint: [0, 0, 0],
            tangent: [1, 0, 0],
            length: Number.NaN,
            adjacentFaceIndices: [0],
            isSeam: false,
          },
        ],
      });

      const report = checkShapePdq(mock, shapeId, 'machining');
      expect(report.ok).toBe(false);
      const tinyEdges = report.violations.filter((v) => v.code === 'TINY_EDGE');
      expect(tinyEdges.map((v) => v.entityIndex)).toEqual([1, 2, 4]);
    }

    // 6. Combined multi-violation shape aggregates all 4 codes in one report
    {
      const { kernel: mock, shapeId } = createMockPdqKernel({
        valid: false,
        tolerances: {
          maxVertexToleranceMm: 0.05,
          maxEdgeToleranceMm: 1e-7,
          maxFaceToleranceMm: 1e-7,
          maxToleranceMm: 0.05,
        },
        faces: [
          {
            faceIndex: 0,
            surfaceKind: 'plane',
            normal: [0, 0, 1],
            centroid: [0, 0, 0],
            area: 1e-8,
          },
        ],
        edges: [
          {
            edgeIndex: 0,
            curveKind: 'line',
            midPoint: [0, 0, 0],
            tangent: [1, 0, 0],
            length: 1e-4,
            adjacentFaceIndices: [0],
            isSeam: false,
          },
        ],
      });
      const report = checkShapePdq(mock, shapeId, 'horology');
      expect(report.ok).toBe(false);
      expect(report.violationCount).toBe(4);
      expect(report.violations).toHaveLength(4);
      expect(report.violations.map((v) => v.code)).toEqual([
        'INVALID_SHAPE',
        'TOLERANCE_VIOLATION',
        'SLIVER_FACE',
        'TINY_EDGE',
      ]);
    }

    // Confirm real OCCT kernel still holds 0 active / WASM handles
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
