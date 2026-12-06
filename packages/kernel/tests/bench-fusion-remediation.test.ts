import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  convertRegionEllipsesToRationalBSplines,
  translateFusionGalleryDesign,
  type FusionGalleryDesignJson,
  type FusionProfileLoop,
  type TranslatedFusionExtrudeOp,
} from '../src/bench/fusion-gallery-translator.js';
import {
  createOcctWasmKernel,
  type BRepKernel,
  type ShapeId,
  type SketchPlaneFrame,
} from '../src/index.js';
import type { BRepProfileSegment, SketchProfileRegion } from '../src/sketch/profile-extractor.js';

interface ReplayWorkerModule {
  readonly F02_MAX_VOL_REL_ERROR: number;
  readonly robustBooleanFuse: (
    kernel: BRepKernel,
    shapeIds: readonly ShapeId[],
    options?: { readonly expectedSolidCount?: number },
  ) => ShapeId;
  readonly executeTranslatedFusionOps: (
    kernel: BRepKernel,
    ops: readonly TranslatedFusionExtrudeOp[],
  ) => { readonly shapeId: ShapeId; readonly bodyCount: number } | null;
  readonly evaluateSingleFusionDesign: (
    kernel: BRepKernel,
    stepPath: string,
    corpusDir: string,
    options?: Record<string, unknown>,
  ) => {
    readonly detail: {
      readonly valid: boolean;
      readonly replayed: boolean;
      readonly pass: boolean;
      readonly error?: string;
    };
    readonly leakedHandles: number;
  };
}

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKER_SCRIPT_PATH = path.resolve(THIS_DIR, '..', 'scripts', 'replay-corpora-worker.mjs');
const KERNEL_INDEX_PATH = path.resolve(THIS_DIR, '..', 'src', 'index.ts');

const XY_FRAME: SketchPlaneFrame = {
  origin: [0, 0, 0],
  xAxis: [1, 0, 0],
  yAxis: [0, 1, 0],
  normal: [0, 0, 1],
};

function makeRectLoopCm(x0: number, y0: number, x1: number, y1: number, isOuter = true): FusionProfileLoop {
  const pts: readonly (readonly [number, number])[] = isOuter
    ? [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ]
    : [
        [x0, y0],
        [x0, y1],
        [x1, y1],
        [x1, y0],
      ];
  return {
    is_outer: isOuter,
    profile_curves: pts.map((p, i) => {
      const next = pts[(i + 1) % pts.length]!;
      return {
        type: 'Line3D',
        curve: `l_${i}`,
        start_point: { x: p[0], y: p[1], z: 0 },
        end_point: { x: next[0], y: next[1], z: 0 },
      };
    }),
  };
}

describe('Wave 12 Track C — F-02 exact OCCT curves, UUID scoping, signed TwoSides & loop repair', () => {
  let kernel: BRepKernel;
  let workerMod: ReplayWorkerModule;
  const tempDirs: string[] = [];

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
    workerMod = (await import(pathToFileURL(WORKER_SCRIPT_PATH).href)) as ReplayWorkerModule;
  });

  afterEach(() => {
    while (tempDirs.length > 0) {
      const d = tempDirs.pop();
      if (d !== undefined) rmSync(d, { recursive: true, force: true });
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('builds exact native OCCT ellipse extrusions (full, partial, CW/CCW, and minorRadius > majorRadius swap) with volRel <= 1e-8', () => {
    // 1. Direct kernel test with minorRadius > majorRadius (must swap axes internally without Standard_ConstructionError!)
    const swappedRegion: SketchProfileRegion<BRepProfileSegment> = {
      id: 'swapped_ellipse',
      outerLoop: {
        id: 'swapped_outer',
        segments: [
          {
            kind: 'ellipse',
            sourceEntityId: 'ell_swap',
            center: [5, -3],
            majorAxisDir: [1, 0],
            majorRadius: 8, // intentionally smaller than minorRadius!
            minorRadius: 15,
            startAngle: 0,
            endAngle: 2 * Math.PI,
            ccw: true,
            start: [13, -3],
            end: [13, -3],
          },
        ],
        signedArea: Math.PI * 8 * 15,
        boundingBox2D: { min: [-3, -18], max: [13, 12] },
      },
      holeLoops: [],
      area: Math.PI * 8 * 15,
      depth: 0,
    };

    const faceId = kernel.createPlanarFaceFromProfile(XY_FRAME, swappedRegion, 1e-4);
    let solidId: ShapeId | null = null;
    try {
      solidId = kernel.extrudeShape(faceId, [0, 0, 10]);
      expect(kernel.isValidShape(solidId)).toBe(true);
      const expectedVol = Math.PI * 8 * 15 * 10;
      const volRel = Math.abs(kernel.getVolume(solidId) - expectedVol) / expectedVol;
      expect(volRel).toBeLessThanOrEqual(1e-8);
      const bb = kernel.getBoundingBox(solidId);
      expect(bb.min[0]).toBeCloseTo(5 - 8, 5);
      expect(bb.max[0]).toBeCloseTo(5 + 8, 5);
      expect(bb.min[1]).toBeCloseTo(-3 - 15, 5);
      expect(bb.max[1]).toBeCloseTo(-3 + 15, 5);
    } finally {
      if (solidId !== null) kernel.releaseShape(solidId);
      kernel.releaseShape(faceId);
    }

    // 2. Fusion JSON: partial EllipticalArc3D (semi-ellipse) + closing Line3D, rotated 30°, with swapped radii
    const thetaRot = Math.PI / 6;
    const ux = Math.cos(thetaRot);
    const uy = Math.sin(thetaRot);
    const semiEllipseDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext' },
      ],
      entities: {
        sk: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'EllipticalArc3D',
                      curve: 'ea0',
                      center_point: { x: 0, y: 0, z: 0 },
                      major_axis: { x: ux, y: uy, z: 0 },
                      major_radius: 1.0, // 10 mm (smaller than minor!)
                      minor_radius: 2.0, // 20 mm
                      start_angle: 0,
                      end_angle: Math.PI,
                      normal: { x: 0, y: 0, z: 1 },
                    },
                    {
                      type: 'Line3D',
                      curve: 'l0',
                      start_point: { x: -ux * 1.0, y: -uy * 1.0, z: 0 },
                      end_point: { x: ux * 1.0, y: uy * 1.0, z: 0 },
                    },
                  ],
                },
              ],
            },
          },
        },
        ext: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };

    const translated = translateFusionGalleryDesign(semiEllipseDesign, { unitScaleToMm: 10 });
    expect(translated.ok).toBe(true);
    expect(translated.ops[0]!.profiles[0]!.region.outerLoop.segments.some((s) => s.kind === 'ellipse')).toBe(true);

    const built = workerMod.executeTranslatedFusionOps(kernel, translated.ops);
    expect(built).not.toBeNull();
    try {
      expect(kernel.isValidShape(built!.shapeId)).toBe(true);
      const expectedVol = 0.5 * Math.PI * 10 * 20 * 10;
      const volRel = Math.abs(kernel.getVolume(built!.shapeId) - expectedVol) / expectedVol;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (built !== null) kernel.releaseShape(built.shapeId);
    }
  });

  it('builds exact native OCCT BSpline extrusions with volRel <= 1e-8 and falls back cleanly on malformed splines with P-13 = 0', () => {
    // Clamped quadratic parabolic NURBS arc closed by a Line3D
    const nurbsDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext' },
      ],
      entities: {
        sk: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'NurbsCurve3D',
                      curve: 'nb0',
                      degree: 2,
                      control_points: [
                        { x: 0, y: 0, z: 0 },
                        { x: 1, y: 2, z: 0 },
                        { x: 2, y: 0, z: 0 },
                      ],
                      knots: [0, 0, 0, 1, 1, 1],
                      start_point: { x: 0, y: 0, z: 0 },
                      end_point: { x: 2, y: 0, z: 0 },
                    },
                    {
                      type: 'Line3D',
                      curve: 'l0',
                      start_point: { x: 2, y: 0, z: 0 },
                      end_point: { x: 0, y: 0, z: 0 },
                    },
                  ],
                },
              ],
            },
          },
        },
        ext: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };

    const translated = translateFusionGalleryDesign(nurbsDesign, { unitScaleToMm: 10 });
    expect(translated.ok).toBe(true);
    expect(
      translated.ops[0]!.profiles[0]!.region.outerLoop.segments.some((s) => s.kind === 'bspline'),
    ).toBe(true);

    const built = workerMod.executeTranslatedFusionOps(kernel, translated.ops);
    expect(built).not.toBeNull();
    try {
      expect(kernel.isValidShape(built!.shapeId)).toBe(true);
      const expectedVol = (2 / 3) * 20 * 10 * 10;
      const volRel = Math.abs(kernel.getVolume(built!.shapeId) - expectedVol) / expectedVol;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (built !== null) kernel.releaseShape(built.shapeId);
    }

    // Malformed BSpline injected directly into executeTranslatedFusionOps (invalid knot count triggering OCCT throw -> polyline fallback with P-13 = 0)
    const malformedOp: TranslatedFusionExtrudeOp = {
      index: 0,
      entityId: 'ext_malformed',
      operation: 'newBody',
      extentType: 'oneSide',
      extentOneKind: 'distance',
      extentTwoKind: 'distance',
      distanceOneMm: 10,
      distanceTwoMm: 0,
      symmetricWholeLength: false,
      taperOneRad: 0,
      taperTwoRad: 0,
      startOffsetMm: 0,
      affectedBodyIds: [],
      resultBodyIds: [],
      profiles: [
        {
          sketchId: 'sk_bad',
          profileId: 'p0',
          frame: XY_FRAME,
          region: {
            id: 'bad_bspline_region',
            outerLoop: {
              id: 'bad_outer',
              segments: [
                {
                  kind: 'bspline',
                  sourceEntityId: 'bad_nb',
                  degree: 2,
                  controlPoints: [
                    [0, 0],
                    [10, 20],
                    [20, 0],
                  ],
                  weights: [1, 1, 1],
                  knots: [0, 1],
                  multiplicities: [4, 4], // deliberately illegal for OCCT (sum 8 != 3+2+1=6) -> triggers fallback
                  periodic: false,
                  start: [0, 0],
                  end: [20, 0],
                },
                {
                  kind: 'line',
                  sourceEntityId: 'close_l',
                  start: [20, 0],
                  end: [0, 0],
                },
              ],
              signedArea: 200,
              boundingBox2D: { min: [0, 0], max: [20, 20] },
            },
            holeLoops: [],
            area: 200,
            depth: 0,
          },
        },
      ],
    };

    const fallbackBuilt = workerMod.executeTranslatedFusionOps(kernel, [malformedOp]);
    expect(fallbackBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(fallbackBuilt!.shapeId)).toBe(true);
      expect(kernel.getVolume(fallbackBuilt!.shapeId)).toBeGreaterThan(0);
    } finally {
      if (fallbackBuilt !== null) kernel.releaseShape(fallbackBuilt.shapeId);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('computes exact signed TwoSides interval extrusion for (pos,neg), (neg,pos), and (neg,neg) cases', () => {
    const cases = [
      // [dist1Cm, dist2Cm, expectedZMinMm, expectedZMaxMm]
      { name: 'pos_neg', d1: 3.81, d2: -1.27, zMin: 12.7, zMax: 38.1 }, // exact [12.7, 38.1] => 25.4 * A
      { name: 'neg_pos', d1: -1.0, d2: 3.0, zMin: -30.0, zMax: -10.0 },
      { name: 'neg_neg', d1: -1.0, d2: -3.0, zMin: -10.0, zMax: 30.0 },
    ] as const;

    for (const c of cases) {
      const design: FusionGalleryDesignJson = {
        sequence: [
          { index: 0, type: 'Sketch', entity: 'sk' },
          { index: 1, type: 'ExtrudeFeature', entity: 'ext' },
        ],
        entities: {
          sk: { type: 'Sketch', profiles: { p0: { loops: [makeRectLoopCm(0, 0, 2, 1)] } } }, // 20 x 10 mm = 200 mm^2
          ext: {
            type: 'ExtrudeFeature',
            profiles: [{ sketch: 'sk', profile: 'p0' }],
            operation: 'NewBodyFeatureOperation',
            extent_type: 'TwoSidesFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: { value: c.d1 } },
            extent_two: { type: 'DistanceExtentDefinition', distance: { value: c.d2 } },
          },
        },
      };
      const translated = translateFusionGalleryDesign(design, { unitScaleToMm: 10 });
      expect(translated.ok).toBe(true);
      const built = workerMod.executeTranslatedFusionOps(kernel, translated.ops);
      expect(built).not.toBeNull();
      try {
        expect(kernel.isValidShape(built!.shapeId)).toBe(true);
        const expectedSpan = c.zMax - c.zMin;
        const expectedVol = 200 * expectedSpan;
        const volRel = Math.abs(kernel.getVolume(built!.shapeId) - expectedVol) / expectedVol;
        expect(volRel).toBeLessThanOrEqual(1e-8);
        const bb = kernel.getBoundingBox(built!.shapeId);
        expect(bb.min[2]).toBeCloseTo(c.zMin, 5);
        expect(bb.max[2]).toBeCloseTo(c.zMax, 5);
      } finally {
        if (built !== null) kernel.releaseShape(built.shapeId);
      }
    }
  });

  it('scopes Cut/NewBody strictly by extrude_bodies UUIDs (preserving overlapping sibling bodies and preventing tangent collapse)', () => {
    // 1) Two tangent-touching profiles in a single NewBody with 2 distinct extrude_bodies UUIDs -> must NOT fuse into 1 body!
    // 2) Cut overlapping BOTH bodies spatially, but extrude_bodies = ['body_A'] -> MUST cut ONLY body_A and leave body_B untouched!
    const design: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_two' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_two' },
        { index: 2, type: 'Sketch', entity: 'sk_cut' },
        { index: 3, type: 'ExtrudeFeature', entity: 'ext_cut' },
      ],
      entities: {
        sk_two: {
          type: 'Sketch',
          profiles: {
            pA: { loops: [makeRectLoopCm(0, 0, 1, 1)] }, // [0,10] x [0,10]
            pB: { loops: [makeRectLoopCm(1, 0, 2, 1)] }, // [10,20] x [0,10] (tangent at x=10!)
          },
        },
        ext_two: {
          type: 'ExtrudeFeature',
          profiles: [
            { sketch: 'sk_two', profile: 'pA' },
            { sketch: 'sk_two', profile: 'pB' },
          ],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
          extrude_bodies: ['body_A', 'body_B'],
          bodies: { body_A: { index: 0 }, body_B: { index: 1 } },
        },
        sk_cut: {
          type: 'Sketch',
          profiles: {
            pCut: { loops: [makeRectLoopCm(0.5, 0, 1.5, 1)] }, // [5,15] x [0,10] overlaps BOTH body_A and body_B!
          },
        },
        ext_cut: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_cut', profile: 'pCut' }],
          operation: 'CutFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
          extrude_bodies: ['body_A'], // strictly target body_A ONLY!
          bodies: { body_A: { index: 0 }, body_B: { index: 1 } },
        },
      },
    };

    const translated = translateFusionGalleryDesign(design, { unitScaleToMm: 10 });
    expect(translated.ok).toBe(true);
    expect(translated.ops[0]!.affectedBodyIds).toEqual(['body_A', 'body_B']);
    expect(translated.ops[1]!.affectedBodyIds).toEqual(['body_A']);

    const built = workerMod.executeTranslatedFusionOps(kernel, translated.ops);
    expect(built).not.toBeNull();
    try {
      expect(kernel.isValidShape(built!.shapeId)).toBe(true);
      expect(built!.bodyCount).toBe(2);
      // body_A: [0,5]x[0,10]x[0,10] = 500 mm^3; body_B untouched: [10,20]x[0,10]x[0,10] = 1000 mm^3 => total 1500 mm^3
      const expectedVol = 1500;
      const volRel = Math.abs(kernel.getVolume(built!.shapeId) - expectedVol) / expectedVol;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (built !== null) kernel.releaseShape(built.shapeId);
    }
  });

  it('repairs arbitrary-curve slit-bridges, outerLoops.length > 1 containment, staged micro-bridge gaps, and whole-sketch world coordMode', () => {
    // 1) Arbitrary-curve slit-bridge: outer square [0,40]x[0,40] connected via A->B & B->A slit lines to inner square hole [10,30]x[10,30]
    const slitDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_slit' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_slit' },
      ],
      entities: {
        sk_slit: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    // Outer rectangle (40 x 40 mm in cm)
                    { type: 'Line3D', curve: 'o0', start_point: { x: 0, y: 0, z: 0 }, end_point: { x: 4, y: 0, z: 0 } },
                    { type: 'Line3D', curve: 'o1', start_point: { x: 4, y: 0, z: 0 }, end_point: { x: 4, y: 4, z: 0 } },
                    { type: 'Line3D', curve: 'o2', start_point: { x: 4, y: 4, z: 0 }, end_point: { x: 0, y: 4, z: 0 } },
                    { type: 'Line3D', curve: 'o3', start_point: { x: 0, y: 4, z: 0 }, end_point: { x: 0, y: 0, z: 0 } },
                    // Back-and-forth slit bridge (0,0) -> (1,1) and (1,1) -> (0,0)
                    { type: 'Line3D', curve: 's0', start_point: { x: 0, y: 0, z: 0 }, end_point: { x: 1, y: 1, z: 0 } },
                    { type: 'Line3D', curve: 's1', start_point: { x: 1, y: 1, z: 0 }, end_point: { x: 0, y: 0, z: 0 } },
                    // Inner square hole (20 x 20 mm)
                    { type: 'Line3D', curve: 'h0', start_point: { x: 1, y: 1, z: 0 }, end_point: { x: 1, y: 3, z: 0 } },
                    { type: 'Line3D', curve: 'h1', start_point: { x: 1, y: 3, z: 0 }, end_point: { x: 3, y: 3, z: 0 } },
                    { type: 'Line3D', curve: 'h2', start_point: { x: 3, y: 3, z: 0 }, end_point: { x: 3, y: 1, z: 0 } },
                    { type: 'Line3D', curve: 'h3', start_point: { x: 3, y: 1, z: 0 }, end_point: { x: 1, y: 1, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_slit: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_slit', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 0.5 } },
        },
      },
    };

    const slitRes = translateFusionGalleryDesign(slitDesign, { unitScaleToMm: 10 });
    expect(slitRes.ok).toBe(true);
    expect(slitRes.ops[0]!.profiles[0]!.region.holeLoops).toHaveLength(1);
    const slitBuilt = workerMod.executeTranslatedFusionOps(kernel, slitRes.ops);
    expect(slitBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(slitBuilt!.shapeId)).toBe(true);
      // Area = 40*40 - 20*20 = 1200 mm^2; height = 5 mm => 6000 mm^3
      expect(Math.abs(kernel.getVolume(slitBuilt!.shapeId) - 6000) / 6000).toBeLessThanOrEqual(1e-8);
    } finally {
      if (slitBuilt !== null) kernel.releaseShape(slitBuilt.shapeId);
    }

    // 2) outerLoops.length > 1 (2 disjoint outer loops + 1 inner hole strictly inside outer #2)
    const multiOuterDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_mo' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_mo' },
      ],
      entities: {
        sk_mo: {
          type: 'Sketch',
          profiles: {
            p_multi: {
              loops: [
                makeRectLoopCm(0, 0, 1, 1, true), // 10x10 = 100 mm^2
                makeRectLoopCm(3, 0, 6, 3, true), // 30x30 = 900 mm^2
                makeRectLoopCm(4, 1, 5, 2, false), // 10x10 = -100 mm^2 inside outer #2
              ],
            },
          },
        },
        ext_mo: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_mo', profile: 'p_multi' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const moRes = translateFusionGalleryDesign(multiOuterDesign, { unitScaleToMm: 10 });
    expect(moRes.ok).toBe(true);
    expect(moRes.ops[0]!.profiles).toHaveLength(2);
    const moBuilt = workerMod.executeTranslatedFusionOps(kernel, moRes.ops);
    expect(moBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(moBuilt!.shapeId)).toBe(true);
      expect(moBuilt!.bodyCount).toBe(2);
      // Total area = 100 + (900 - 100) = 900 mm^2; height = 10 mm => 9000 mm^3
      expect(Math.abs(kernel.getVolume(moBuilt!.shapeId) - 9000) / 9000).toBeLessThanOrEqual(1e-8);
    } finally {
      if (moBuilt !== null) kernel.releaseShape(moBuilt.shapeId);
    }

    // 3) Staged endpoint micro-bridge (0.03 mm gap on 400 mm perimeter = 0.0075% < 0.5% => bridged cleanly!)
    const microGapDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_gap' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_gap' },
      ],
      entities: {
        sk_gap: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Line3D', curve: 'g0', start_point: { x: 0, y: 0, z: 0 }, end_point: { x: 10, y: 0, z: 0 } },
                    { type: 'Line3D', curve: 'g1', start_point: { x: 10, y: 0, z: 0 }, end_point: { x: 10, y: 10, z: 0 } },
                    { type: 'Line3D', curve: 'g2', start_point: { x: 10, y: 10, z: 0 }, end_point: { x: 0, y: 10, z: 0 } },
                    // 0.003 cm = 0.03 mm gap at closing corner (exceeds 0.01 mm, within 0.05 mm & < 0.5% of 400 mm perimeter)
                    { type: 'Line3D', curve: 'g3', start_point: { x: 0, y: 10, z: 0 }, end_point: { x: 0, y: 0.003, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_gap: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_gap', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const gapRes = translateFusionGalleryDesign(microGapDesign, { unitScaleToMm: 10 });
    expect(gapRes.ok).toBe(true);
    const gapBuilt = workerMod.executeTranslatedFusionOps(kernel, gapRes.ops);
    expect(gapBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(gapBuilt!.shapeId)).toBe(true);
      expect(Math.abs(kernel.getVolume(gapBuilt!.shapeId) - 100_000) / 100_000).toBeLessThan(1e-5);
    } finally {
      if (gapBuilt !== null) kernel.releaseShape(gapBuilt.shapeId);
    }

    // 4) Anti-gaming: evaluateSingleFusionDesign rejects empty/missing JSON (never falls back to refShapeId)
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'sjcad-f02-antigaming-'));
    tempDirs.push(tmpDir);
    const boxId = kernel.createBox({ width: 10, depth: 10, height: 10 });
    let stepText = '';
    try {
      stepText = kernel.exportStep(boxId, { schema: 'AP242' });
    } finally {
      kernel.releaseShape(boxId);
    }
    const stepPath = path.join(tmpDir, 'bad.step');
    writeFileSync(stepPath, stepText, 'utf8');
    writeFileSync(path.join(tmpDir, 'bad.json'), JSON.stringify({}), 'utf8');
    const antiGaming = workerMod.evaluateSingleFusionDesign(kernel, stepPath, tmpDir);
    expect(antiGaming.detail.pass).toBe(false);
    expect(antiGaming.detail.replayed).toBe(false);
    expect(antiGaming.leakedHandles).toBe(0);
  });

  it('decomposes packed Circle3D + open-curve hole loops cleanly and fuses multi-profile Join into exact target bodyCount', () => {
    // 1) Packed HOLE loop with 1 Circle3D + 1 rectangular Line3D hole inside one is_outer: false loop
    const packedHoleDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_ph' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_ph' },
      ],
      entities: {
        sk_ph: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                makeRectLoopCm(0, 0, 6, 4, true), // 60 x 40 = 2400 mm^2
                {
                  is_outer: false,
                  profile_curves: [
                    {
                      type: 'Circle3D',
                      curve: 'hc0',
                      center_point: { x: 1.5, y: 2, z: 0 },
                      radius: 0.5, // R=5 mm -> pi*25
                    },
                    { type: 'Line3D', curve: 'hr0', start_point: { x: 3.5, y: 1, z: 0 }, end_point: { x: 3.5, y: 3, z: 0 } },
                    { type: 'Line3D', curve: 'hr1', start_point: { x: 3.5, y: 3, z: 0 }, end_point: { x: 5.0, y: 3, z: 0 } },
                    { type: 'Line3D', curve: 'hr2', start_point: { x: 5.0, y: 3, z: 0 }, end_point: { x: 5.0, y: 1, z: 0 } },
                    { type: 'Line3D', curve: 'hr3', start_point: { x: 5.0, y: 1, z: 0 }, end_point: { x: 3.5, y: 1, z: 0 } }, // 15 x 20 = 300 mm^2
                  ],
                },
              ],
            },
          },
        },
        ext_ph: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_ph', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const phRes = translateFusionGalleryDesign(packedHoleDesign, { unitScaleToMm: 10 });
    expect(phRes.ok).toBe(true);
    expect(phRes.ops[0]!.profiles[0]!.region.holeLoops).toHaveLength(2);
    const phBuilt = workerMod.executeTranslatedFusionOps(kernel, phRes.ops);
    expect(phBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(phBuilt!.shapeId)).toBe(true);
      const expectedVol = (2400 - Math.PI * 25 - 300) * 10;
      expect(Math.abs(kernel.getVolume(phBuilt!.shapeId) - expectedVol) / expectedVol).toBeLessThanOrEqual(1e-8);
    } finally {
      if (phBuilt !== null) kernel.releaseShape(phBuilt.shapeId);
    }

    // 2) Disjoint Join with 4 profiles (2 touching pairs) -> extrude_bodies declares 2 UUIDs -> fuses each touching pair cleanly to bodyCount = 3
    const joinDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk1' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext1' },
        { index: 2, type: 'Sketch', entity: 'sk2' },
        { index: 3, type: 'ExtrudeFeature', entity: 'ext2' },
      ],
      entities: {
        sk1: { type: 'Sketch', profiles: { p0: { loops: [makeRectLoopCm(0, 0, 1, 1, true)] } } },
        ext1: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk1', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
          extrude_bodies: ['b0'],
          bodies: { b0: { index: 0 } },
        },
        sk2: {
          type: 'Sketch',
          profiles: {
            a1: { loops: [makeRectLoopCm(3, 0, 4, 1, true)] },
            a2: { loops: [makeRectLoopCm(4, 0, 5, 1, true)] }, // touches a1
            c1: { loops: [makeRectLoopCm(7, 0, 8, 1, true)] },
            c2: { loops: [makeRectLoopCm(8, 0, 9, 1, true)] }, // touches c1
          },
        },
        ext2: {
          type: 'ExtrudeFeature',
          profiles: [
            { sketch: 'sk2', profile: 'a1' },
            { sketch: 'sk2', profile: 'a2' },
            { sketch: 'sk2', profile: 'c1' },
            { sketch: 'sk2', profile: 'c2' },
          ],
          operation: 'JoinFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
          extrude_bodies: ['b1', 'b2'],
          bodies: { b0: { index: 0 }, b1: { index: 1 }, b2: { index: 2 } },
        },
      },
    };
    const jRes = translateFusionGalleryDesign(joinDesign, { unitScaleToMm: 10 });
    expect(jRes.ok).toBe(true);
    const jBuilt = workerMod.executeTranslatedFusionOps(kernel, jRes.ops);
    expect(jBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(jBuilt!.shapeId)).toBe(true);
      expect(jBuilt!.bodyCount).toBe(3);
      expect(Math.abs(kernel.getVolume(jBuilt!.shapeId) - 5000) / 5000).toBeLessThanOrEqual(1e-8);
    } finally {
      if (jBuilt !== null) kernel.releaseShape(jBuilt.shapeId);
    }
  });

  it('Wave 14 Track B — peels solitary one-way Line3D slit bridges (45359_1768ab3f_0027) and Tarjan bridge-line multi-hole chains (112376_edba6451_0004) with volRel <= 1e-8 and P-13 = 0', () => {
    // 1) Specimen mirroring 45359_1768ab3f_0027: outer U-shape (3 Line3D + 1 semicircle Arc3D) +
    //    inner Circle3D hole joined by a solitary one-way Line3D radial slit (-0.2, 0) -> (-0.5, 0)
    const solitarySlitDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_45359' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_45359' },
      ],
      entities: {
        sk_45359: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Line3D', curve: 'l0', start_point: { x: -0.5, y: -1.0, z: 0 }, end_point: { x: 0.5, y: -1.0, z: 0 } },
                    { type: 'Line3D', curve: 'l1', start_point: { x: 0.5, y: 0.0, z: 0 }, end_point: { x: 0.5, y: -1.0, z: 0 } },
                    {
                      type: 'Arc3D',
                      curve: 'a0',
                      center_point: { x: 0, y: 0, z: 0 },
                      radius: 0.5,
                      start_point: { x: 0.5, y: 0, z: 0 },
                      end_point: { x: -0.5, y: 0, z: 0 },
                      start_angle: 0,
                      end_angle: Math.PI,
                      reference_vector: { x: 1, y: 0, z: 0 },
                      normal: { x: 0, y: 0, z: 1 },
                    },
                    // Solitary one-way radial Line3D slit connecting inner Circle3D to outer Arc3D/Line3D junction
                    { type: 'Line3D', curve: 'slit_0', start_point: { x: -0.2, y: 0, z: 0 }, end_point: { x: -0.5, y: 0, z: 0 } },
                    { type: 'Circle3D', curve: 'c0', center_point: { x: 0, y: 0, z: 0 }, radius: 0.2 },
                    { type: 'Line3D', curve: 'l2', start_point: { x: -0.5, y: 0, z: 0 }, end_point: { x: -0.5, y: -1.0, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_45359: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_45359', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } }, // 10 mm
        },
      },
    };

    const slitRes = translateFusionGalleryDesign(solitarySlitDesign, { unitScaleToMm: 10 });
    expect(slitRes.ok).toBe(true);
    expect(slitRes.ops[0]!.profiles[0]!.region.holeLoops).toHaveLength(1);
    const slitBuilt = workerMod.executeTranslatedFusionOps(kernel, slitRes.ops);
    expect(slitBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(slitBuilt!.shapeId)).toBe(true);
      // Exact area in mm^2: rect (10 x 10 = 100) + semicircle (0.5 * pi * 5^2) - circle hole (pi * 2^2)
      const expectedAreaMm2 = 100 + 0.5 * Math.PI * 25 - Math.PI * 4;
      const expectedVol = expectedAreaMm2 * 10;
      const volRel = Math.abs(kernel.getVolume(slitBuilt!.shapeId) - expectedVol) / expectedVol;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (slitBuilt !== null) kernel.releaseShape(slitBuilt.shapeId);
    }

    // 2) Specimen mirroring 112376_edba6451_0004: single is_outer:false hole loop packing
    //    2 Circle3D + 6 Arc3D (3 closed 2-semicircle holes) + 4 horizontal Line3D connectors
    //    (2 degree-1 end connectors + 2 Tarjan bridge-edge connectors between the 3 Arc3D holes)
    const r = 0.25; // 2.5 mm radius
    const centers = [-5.0, -2.5, 0.0, 2.5, 5.0] as const;
    const makeSemiPair = (cx: number, idx: number) => [
      {
        type: 'Arc3D' as const,
        curve: `a_top_${idx}`,
        center_point: { x: cx, y: 0, z: 0 },
        radius: r,
        start_point: { x: cx + r, y: 0, z: 0 },
        end_point: { x: cx - r, y: 0, z: 0 },
        start_angle: 0,
        end_angle: Math.PI,
        reference_vector: { x: 1, y: 0, z: 0 },
        normal: { x: 0, y: 0, z: 1 },
      },
      {
        type: 'Arc3D' as const,
        curve: `a_bot_${idx}`,
        center_point: { x: cx, y: 0, z: 0 },
        radius: r,
        start_point: { x: cx - r, y: 0, z: 0 },
        end_point: { x: cx + r, y: 0, z: 0 },
        start_angle: 0,
        end_angle: Math.PI,
        reference_vector: { x: -1, y: 0, z: 0 },
        normal: { x: 0, y: 0, z: 1 },
      },
    ];
    const multiHoleChainDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_112376' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_112376' },
      ],
      entities: {
        sk_112376: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                makeRectLoopCm(-7, -2, 7, 2, true), // 140 x 40 = 5600 mm^2
                {
                  is_outer: false,
                  profile_curves: [
                    { type: 'Circle3D', curve: 'c_left', center_point: { x: centers[0], y: 0, z: 0 }, radius: r },
                    { type: 'Line3D', curve: 'br_0', start_point: { x: centers[0] + r, y: 0, z: 0 }, end_point: { x: centers[1] - r, y: 0, z: 0 } },
                    ...makeSemiPair(centers[1], 1),
                    { type: 'Line3D', curve: 'br_1', start_point: { x: centers[1] + r, y: 0, z: 0 }, end_point: { x: centers[2] - r, y: 0, z: 0 } },
                    ...makeSemiPair(centers[2], 2),
                    { type: 'Line3D', curve: 'br_2', start_point: { x: centers[2] + r, y: 0, z: 0 }, end_point: { x: centers[3] - r, y: 0, z: 0 } },
                    ...makeSemiPair(centers[3], 3),
                    { type: 'Line3D', curve: 'br_3', start_point: { x: centers[3] + r, y: 0, z: 0 }, end_point: { x: centers[4] - r, y: 0, z: 0 } },
                    { type: 'Circle3D', curve: 'c_right', center_point: { x: centers[4], y: 0, z: 0 }, radius: r },
                  ],
                },
              ],
            },
          },
        },
        ext_112376: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_112376', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 0.5 } }, // 5 mm
        },
      },
    };

    const chainRes = translateFusionGalleryDesign(multiHoleChainDesign, { unitScaleToMm: 10 });
    expect(chainRes.ok).toBe(true);
    expect(chainRes.ops[0]!.profiles[0]!.region.holeLoops).toHaveLength(5);
    const chainBuilt = workerMod.executeTranslatedFusionOps(kernel, chainRes.ops);
    expect(chainBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(chainBuilt!.shapeId)).toBe(true);
      const expectedAreaMm2 = 5600 - 5 * Math.PI * 2.5 * 2.5;
      const expectedVol = expectedAreaMm2 * 5;
      const volRel = Math.abs(kernel.getVolume(chainBuilt!.shapeId) - expectedVol) / expectedVol;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (chainBuilt !== null) kernel.releaseShape(chainBuilt.shapeId);
    }

    // 3) Solitary one-way Tarjan bridge Line3D joining outer square + inner square hole (no Circle3D, no reversed pair)
    const singleBridgeDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_tb' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_tb' },
      ],
      entities: {
        sk_tb: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Line3D', curve: 'o0', start_point: { x: 0, y: 0, z: 0 }, end_point: { x: 4, y: 0, z: 0 } },
                    { type: 'Line3D', curve: 'o1', start_point: { x: 4, y: 0, z: 0 }, end_point: { x: 4, y: 4, z: 0 } },
                    { type: 'Line3D', curve: 'o2', start_point: { x: 4, y: 4, z: 0 }, end_point: { x: 0, y: 4, z: 0 } },
                    { type: 'Line3D', curve: 'o3', start_point: { x: 0, y: 4, z: 0 }, end_point: { x: 0, y: 0, z: 0 } },
                    // Single one-way Tarjan bridge connecting (0,0) -> (1,1)
                    { type: 'Line3D', curve: 'bridge', start_point: { x: 0, y: 0, z: 0 }, end_point: { x: 1, y: 1, z: 0 } },
                    { type: 'Line3D', curve: 'h0', start_point: { x: 1, y: 1, z: 0 }, end_point: { x: 1, y: 3, z: 0 } },
                    { type: 'Line3D', curve: 'h1', start_point: { x: 1, y: 3, z: 0 }, end_point: { x: 3, y: 3, z: 0 } },
                    { type: 'Line3D', curve: 'h2', start_point: { x: 3, y: 3, z: 0 }, end_point: { x: 3, y: 1, z: 0 } },
                    { type: 'Line3D', curve: 'h3', start_point: { x: 3, y: 1, z: 0 }, end_point: { x: 1, y: 1, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_tb: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_tb', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };

    const tbRes = translateFusionGalleryDesign(singleBridgeDesign, { unitScaleToMm: 10 });
    expect(tbRes.ok).toBe(true);
    expect(tbRes.ops[0]!.profiles[0]!.region.holeLoops).toHaveLength(1);
    const tbBuilt = workerMod.executeTranslatedFusionOps(kernel, tbRes.ops);
    expect(tbBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(tbBuilt!.shapeId)).toBe(true);
      // Area = 40*40 - 20*20 = 1200 mm^2; height = 10 mm => 12000 mm^3
      const volRel = Math.abs(kernel.getVolume(tbBuilt!.shapeId) - 12000) / 12000;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (tbBuilt !== null) kernel.releaseShape(tbBuilt.shapeId);
    }

    // 4) Negative controls:
    //    (a) Broken non-slit open Arc3D mixed with Circle3D MUST be rejected (never silently stripped!)
    const brokenArcDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_bad_arc' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_bad_arc' },
      ],
      entities: {
        sk_bad_arc: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Circle3D', curve: 'c0', center_point: { x: 0, y: 0, z: 0 }, radius: 1.0 },
                    // Open quarter-arc that does NOT form a closed loop -> MUST NOT be stripped!
                    {
                      type: 'Arc3D',
                      curve: 'open_arc',
                      center_point: { x: 0, y: 0, z: 0 },
                      radius: 2.0,
                      start_point: { x: 2, y: 0, z: 0 },
                      end_point: { x: 0, y: 2, z: 0 },
                      start_angle: 0,
                      end_angle: Math.PI / 2,
                      reference_vector: { x: 1, y: 0, z: 0 },
                      normal: { x: 0, y: 0, z: 1 },
                    },
                  ],
                },
              ],
            },
          },
        },
        ext_bad_arc: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_bad_arc', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const brokenArcRes = translateFusionGalleryDesign(brokenArcDesign, { unitScaleToMm: 10 });
    expect(brokenArcRes.ok).toBe(false);

    //    (b) Floating dead-end Line3D spur (endpoint (5, 5) does not touch any loop or ring) MUST be rejected!
    const floatingSpurDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_spur' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_spur' },
      ],
      entities: {
        sk_spur: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Circle3D', curve: 'c0', center_point: { x: 0, y: 0, z: 0 }, radius: 0.5 },
                    { type: 'Line3D', curve: 'o0', start_point: { x: -2, y: -2, z: 0 }, end_point: { x: 2, y: -2, z: 0 } },
                    { type: 'Line3D', curve: 'o1', start_point: { x: 2, y: -2, z: 0 }, end_point: { x: 2, y: 2, z: 0 } },
                    { type: 'Line3D', curve: 'o2', start_point: { x: 2, y: 2, z: 0 }, end_point: { x: -2, y: 2, z: 0 } },
                    { type: 'Line3D', curve: 'o3', start_point: { x: -2, y: 2, z: 0 }, end_point: { x: -2, y: -2, z: 0 } },
                    // Dangling spur floating out to (5, 5) — NOT on any loop or circle!
                    { type: 'Line3D', curve: 'spur', start_point: { x: 2, y: 2, z: 0 }, end_point: { x: 5, y: 5, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_spur: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_spur', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const floatingSpurRes = translateFusionGalleryDesign(floatingSpurDesign, { unitScaleToMm: 10 });
    expect(floatingSpurRes.ok).toBe(false);
  });

  it('Wave 14 Track B — enforces exact Fusion 360 taper_angle sign convention (+flares outward, -tapers inward) on +dist and -dist extrusions (volRel <= 1e-8)', () => {
    // 20 x 20 mm square extruded 10 mm with +/-15 deg taper angle:
    // Exact frustum volume V = h/3 * (s0^2 + s1^2 + s0*s1), where s1 = s0 + 2 * h * tan(taper)
    const h = 10;
    const s0 = 20;
    const angleRad = Math.PI / 12; // 15 deg
    const cases = [
      { distCm: 1.0, taperRad: angleRad, expectedTopSide: s0 + 2 * h * Math.tan(angleRad) },
      { distCm: 1.0, taperRad: -angleRad, expectedTopSide: s0 - 2 * h * Math.tan(angleRad) },
      { distCm: -1.0, taperRad: angleRad, expectedTopSide: s0 + 2 * h * Math.tan(angleRad) },
      { distCm: -1.0, taperRad: -angleRad, expectedTopSide: s0 - 2 * h * Math.tan(angleRad) },
    ] as const;

    for (const c of cases) {
      const design: FusionGalleryDesignJson = {
        sequence: [
          { index: 0, type: 'Sketch', entity: 'sk' },
          { index: 1, type: 'ExtrudeFeature', entity: 'ext' },
        ],
        entities: {
          sk: { type: 'Sketch', profiles: { p0: { loops: [makeRectLoopCm(-1, -1, 1, 1, true)] } } },
          ext: {
            type: 'ExtrudeFeature',
            profiles: [{ sketch: 'sk', profile: 'p0' }],
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: {
              type: 'DistanceExtentDefinition',
              distance: { value: c.distCm },
              taper_angle: { value: c.taperRad },
            },
          },
        },
      };
      const translated = translateFusionGalleryDesign(design, { unitScaleToMm: 10 });
      expect(translated.ok).toBe(true);
      const built = workerMod.executeTranslatedFusionOps(kernel, translated.ops);
      expect(built).not.toBeNull();
      try {
        expect(kernel.isValidShape(built!.shapeId)).toBe(true);
        const s1 = c.expectedTopSide;
        const expectedVol = (h / 3) * (s0 * s0 + s1 * s1 + s0 * s1);
        const volRel = Math.abs(kernel.getVolume(built!.shapeId) - expectedVol) / expectedVol;
        expect(volRel).toBeLessThanOrEqual(1e-8);
      } finally {
        if (built !== null) kernel.releaseShape(built.shapeId);
      }
    }
  });

  it('Wave 15 Track B — robustBooleanFuse sequential multi-profile union, multi-body expectedSolidCount preservation, and unified intersect tools (volRel <= 1e-8, P-13 = 0)', () => {
    // 1) Direct robustBooleanFuse on 3 touching coplanar boxes -> single valid solid with exact volume
    const b1 = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [0, 0, 0] });
    const b2 = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [10, 0, 0] });
    const b3 = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [20, 0, 0] });
    let fused: ShapeId | null = null;
    try {
      fused = workerMod.robustBooleanFuse(kernel, [b1, b2, b3], { expectedSolidCount: 1 });
      expect(kernel.isValidShape(fused)).toBe(true);
      const expectedVol = 3000;
      const volRel = Math.abs(kernel.getVolume(fused) - expectedVol) / expectedVol;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (fused !== null) kernel.releaseShape(fused);
      kernel.releaseShape(b1);
      kernel.releaseShape(b2);
      kernel.releaseShape(b3);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    // Negative control: empty shapeIds throws cleanly with P-13 = 0
    expect(() => workerMod.robustBooleanFuse(kernel, [])).toThrow(RangeError);

    // 2) Sub-1e-3 gap multi-body preservation (mirrors 91555): 3 profiles where p0 & p1 touch,
    //    p2 sits 0.0004 mm (< 1e-3 fuzzy) away from p1, and Fusion declares 2 body UUIDs ->
    //    fuzzy=0 preserves bodyCount = 2 without false bridging!
    const nearGapDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_gap2' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_gap2' },
      ],
      entities: {
        sk_gap2: {
          type: 'Sketch',
          profiles: {
            p0: { loops: [makeRectLoopCm(0, 0, 1, 1, true)] }, // [0,10] x [0,10]
            p1: { loops: [makeRectLoopCm(1, 0, 2, 1, true)] }, // [10,20] x [0,10] (touches p0)
            p2: { loops: [makeRectLoopCm(2.00004, 0, 3.00004, 1, true)] }, // 0.0004 mm gap from p1!
          },
        },
        ext_gap2: {
          type: 'ExtrudeFeature',
          profiles: [
            { sketch: 'sk_gap2', profile: 'p0' },
            { sketch: 'sk_gap2', profile: 'p1' },
            { sketch: 'sk_gap2', profile: 'p2' },
          ],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
          extrude_bodies: ['b_left', 'b_right'],
          bodies: { b_left: { index: 0 }, b_right: { index: 1 } },
        },
      },
    };
    const gapTr = translateFusionGalleryDesign(nearGapDesign, { unitScaleToMm: 10 });
    expect(gapTr.ok).toBe(true);
    const gapBuilt = workerMod.executeTranslatedFusionOps(kernel, gapTr.ops);
    expect(gapBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(gapBuilt!.shapeId)).toBe(true);
      expect(gapBuilt!.bodyCount).toBe(2);
      const volRel = Math.abs(kernel.getVolume(gapBuilt!.shapeId) - 3000) / 3000;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (gapBuilt !== null) kernel.releaseShape(gapBuilt.shapeId);
    }

    // 3) Multi-profile Intersect unified tool solid (mirrors 52682): 2 touching intersect profiles
    //    must unify before booleanIntersect so bodyCount stays 1 (not split into 2 fragments).
    const intersectDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_base' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_base' },
        { index: 2, type: 'Sketch', entity: 'sk_int' },
        { index: 3, type: 'ExtrudeFeature', entity: 'ext_int' },
      ],
      entities: {
        sk_base: { type: 'Sketch', profiles: { p0: { loops: [makeRectLoopCm(0, 0, 4, 2, true)] } } },
        ext_base: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_base', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
          extrude_bodies: ['b0'],
          bodies: { b0: { index: 0 } },
        },
        sk_int: {
          type: 'Sketch',
          profiles: {
            t0: { loops: [makeRectLoopCm(0.5, 0, 2.0, 2, true)] }, // [5,20] x [0,20]
            t1: { loops: [makeRectLoopCm(2.0, 0, 3.5, 2, true)] }, // [20,35] x [0,20] (touches t0 at x=20!)
          },
        },
        ext_int: {
          type: 'ExtrudeFeature',
          profiles: [
            { sketch: 'sk_int', profile: 't0' },
            { sketch: 'sk_int', profile: 't1' },
          ],
          operation: 'IntersectFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
          extrude_bodies: ['b0'],
          bodies: { b0: { index: 0 } },
        },
      },
    };
    const intTr = translateFusionGalleryDesign(intersectDesign, { unitScaleToMm: 10 });
    expect(intTr.ok).toBe(true);
    const intBuilt = workerMod.executeTranslatedFusionOps(kernel, intTr.ops);
    expect(intBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(intBuilt!.shapeId)).toBe(true);
      expect(intBuilt!.bodyCount).toBe(1);
      // [5,35] x [0,20] x [0,10] = 6000 mm^3
      const volRel = Math.abs(kernel.getVolume(intBuilt!.shapeId) - 6000) / 6000;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (intBuilt !== null) kernel.releaseShape(intBuilt.shapeId);
    }
  });

  it('Wave 15 Track B — matches analytical TwoSides tapered frustums and coplanar multi-profile tapered faces to <= 1e-8 rel (P-13 = 0)', () => {
    // 1) TwoSides tapered square frustums V = V1 + V2, where V_i = (h_i/3)*(A1 + A2 + sqrt(A1*A2))
    const s0 = 20;
    const a1 = s0 * s0;
    const frustumVol = (h: number, taperRad: number): number => {
      const sEnd = s0 + 2 * h * Math.tan(taperRad);
      const a2 = sEnd * sEnd;
      return (h / 3) * (a1 + a2 + Math.sqrt(a1 * a2));
    };

    const twoSideCases = [
      { d1Cm: 1.2, t1: Math.PI / 18, d2Cm: 0.8, t2: Math.PI / 18 }, // +10 deg, +10 deg
      { d1Cm: 1.2, t1: -Math.PI / 18, d2Cm: 0.8, t2: -Math.PI / 18 }, // -10 deg, -10 deg
      { d1Cm: 1.5, t1: Math.PI / 18, d2Cm: 1.0, t2: -Math.PI / 18 }, // mixed +10 deg / -10 deg
    ] as const;

    for (const c of twoSideCases) {
      const design: FusionGalleryDesignJson = {
        sequence: [
          { index: 0, type: 'Sketch', entity: 'sk_ts' },
          { index: 1, type: 'ExtrudeFeature', entity: 'ext_ts' },
        ],
        entities: {
          sk_ts: { type: 'Sketch', profiles: { p0: { loops: [makeRectLoopCm(-1, -1, 1, 1, true)] } } },
          ext_ts: {
            type: 'ExtrudeFeature',
            profiles: [{ sketch: 'sk_ts', profile: 'p0' }],
            operation: 'NewBodyFeatureOperation',
            extent_type: 'TwoSidesFeatureExtentType',
            extent_one: {
              type: 'DistanceExtentDefinition',
              distance: { value: c.d1Cm },
              taper_angle: { value: c.t1 },
            },
            extent_two: {
              type: 'DistanceExtentDefinition',
              distance: { value: c.d2Cm },
              taper_angle: { value: c.t2 },
            },
          },
        },
      };
      const tr = translateFusionGalleryDesign(design, { unitScaleToMm: 10 });
      expect(tr.ok).toBe(true);
      const built = workerMod.executeTranslatedFusionOps(kernel, tr.ops);
      expect(built).not.toBeNull();
      try {
        expect(kernel.isValidShape(built!.shapeId)).toBe(true);
        expect(built!.bodyCount).toBe(1);
        const expectedVol = frustumVol(c.d1Cm * 10, c.t1) + frustumVol(c.d2Cm * 10, c.t2);
        const volRel = Math.abs(kernel.getVolume(built!.shapeId) - expectedVol) / expectedVol;
        expect(volRel).toBeLessThanOrEqual(1e-8);
        // Negative control: inverted taper sign on side 2 would differ by > 5%!
        const invertedSide2Vol = frustumVol(c.d1Cm * 10, c.t1) + frustumVol(c.d2Cm * 10, -c.t2);
        expect(Math.abs(kernel.getVolume(built!.shapeId) - invertedSide2Vol) / expectedVol).toBeGreaterThan(0.05);
      } finally {
        if (built !== null) kernel.releaseShape(built.shapeId);
      }
    }

    // 2) Coplanar multi-profile concentric annulus + plug tapered together (mirrors 43010 & 136987):
    //    outer R=10 mm with R=4 mm hole + inner R=4 mm plug extruded 10 mm with -5 deg taper ->
    //    must merge planar faces before draftPrismShape to match solid frustum volume with bodyCount=1!
    const hMm = 10;
    const r0 = 10;
    const taperRad = -(5 * Math.PI) / 180;
    const r1 = r0 + hMm * Math.tan(taperRad);
    const expectedConeFrustumVol =
      (hMm / 3) * (Math.PI * r0 * r0 + Math.PI * r1 * r1 + Math.PI * r0 * r1);

    const concentricDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_conc' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_conc' },
      ],
      entities: {
        sk_conc: {
          type: 'Sketch',
          profiles: {
            ring: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [{ type: 'Circle3D', curve: 'c_out', center_point: { x: 0, y: 0, z: 0 }, radius: 1.0 }],
                },
                {
                  is_outer: false,
                  profile_curves: [{ type: 'Circle3D', curve: 'c_in', center_point: { x: 0, y: 0, z: 0 }, radius: 0.4 }],
                },
              ],
            },
            plug: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [{ type: 'Circle3D', curve: 'c_plug', center_point: { x: 0, y: 0, z: 0 }, radius: 0.4 }],
                },
              ],
            },
          },
        },
        ext_conc: {
          type: 'ExtrudeFeature',
          profiles: [
            { sketch: 'sk_conc', profile: 'ring' },
            { sketch: 'sk_conc', profile: 'plug' },
          ],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: {
            type: 'DistanceExtentDefinition',
            distance: { value: 1.0 },
            taper_angle: { value: taperRad },
          },
          extrude_bodies: ['b_cone'],
          bodies: { b_cone: { index: 0 } },
        },
      },
    };
    const concTr = translateFusionGalleryDesign(concentricDesign, { unitScaleToMm: 10 });
    expect(concTr.ok).toBe(true);
    const concBuilt = workerMod.executeTranslatedFusionOps(kernel, concTr.ops);
    expect(concBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(concBuilt!.shapeId)).toBe(true);
      expect(concBuilt!.bodyCount).toBe(1);
      const volRel =
        Math.abs(kernel.getVolume(concBuilt!.shapeId) - expectedConeFrustumVol) / expectedConeFrustumVol;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (concBuilt !== null) kernel.releaseShape(concBuilt.shapeId);
    }
  });

  it('Wave 15 Track B — resolves untrimmed EllipticalArc3D crescents & normal-handedness without emitting complementary 2pi-sweep arcs (volRel <= 1e-8, P-13 = 0)', () => {
    // 1) Untrimmed EllipticalArc3D crescent ring bounded by horizontal y = 0 line segments (mirrors 49016):
    //    outer ellipse a=20, b=10 mm; inner ellipse a=16, b=8 mm; bottom half crescent (y <= 0).
    //    Exact crescent area = 0.5 * pi * (20*10 - 16*8) = 36*pi mm^2 = 1.130973355... cm^2
    const expectedCrescentAreaMm2 = 0.5 * Math.PI * (20 * 10 - 16 * 8);
    const fullAnnulusAreaMm2 = Math.PI * (20 * 10 - 16 * 8);
    const crescentDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_cresc' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_cresc' },
      ],
      entities: {
        sk_cresc: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    // Untrimmed EllipticalArc3D (no start_angle/end_angle, no start_point/end_point!)
                    {
                      type: 'EllipticalArc3D',
                      curve: 'ea_out',
                      center_point: { x: 0, y: 0, z: 0 },
                      major_axis: { x: 1, y: 0, z: 0 },
                      major_axis_radius: 2.0,
                      minor_axis_radius: 1.0,
                      normal: { x: 0, y: 0, z: 1 },
                    },
                    {
                      type: 'Line3D',
                      curve: 'l_right',
                      start_point: { x: 1.6, y: 0, z: 0 },
                      end_point: { x: 2.0, y: 0, z: 0 },
                    },
                    {
                      type: 'EllipticalArc3D',
                      curve: 'ea_in',
                      center_point: { x: 0, y: 0, z: 0 },
                      major_axis: { x: 1, y: 0, z: 0 },
                      major_axis_radius: 1.6,
                      minor_axis_radius: 0.8,
                      normal: { x: 0, y: 0, z: 1 },
                    },
                    {
                      type: 'Line3D',
                      curve: 'l_left',
                      start_point: { x: -2.0, y: 0, z: 0 },
                      end_point: { x: -1.6, y: 0, z: 0 },
                    },
                  ],
                },
              ],
              properties: {
                area: expectedCrescentAreaMm2 / 100, // in cm^2
                centroid: { x: 0, y: -0.6, z: 0 }, // strictly bottom half (y < 0)
              },
            },
          },
        },
        ext_cresc: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_cresc', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } }, // 10 mm
        },
      },
    };
    const crescTr = translateFusionGalleryDesign(crescentDesign, { unitScaleToMm: 10 });
    expect(crescTr.ok).toBe(true);
    const crescBuilt = workerMod.executeTranslatedFusionOps(kernel, crescTr.ops);
    expect(crescBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(crescBuilt!.shapeId)).toBe(true);
      const expectedVol = expectedCrescentAreaMm2 * 10;
      const measuredVol = kernel.getVolume(crescBuilt!.shapeId);
      expect(Math.abs(measuredVol - expectedVol) / expectedVol).toBeLessThanOrEqual(1e-8);
      // Negative control: must NOT emit the full annulus (2x volume)!
      expect(Math.abs(measuredVol - fullAnnulusAreaMm2 * 10) / expectedVol).toBeGreaterThan(0.9);
      const bb = kernel.getBoundingBox(crescBuilt!.shapeId);
      expect(bb.min[1]).toBeCloseTo(-10, 5);
      expect(bb.max[1]).toBeCloseTo(0, 5);
    } finally {
      if (crescBuilt !== null) kernel.releaseShape(crescBuilt.shapeId);
    }

    // 2) Quarter EllipticalArc3D with inverted normal (0,0,-1) vs start_point/end_point handedness:
    //    a = 20 mm, b = 10 mm, theta in [0, pi/2] in +Z frame -> quarter-ellipse area = (1/4)*pi*20*10 = 50*pi mm^2.
    //    Complementary 3/4-ellipse arc would have area 150*pi mm^2 (3x larger) -> negative control rejects it!
    const quarterExpectedArea = 0.25 * Math.PI * 20 * 10;
    const complementaryArea = 0.75 * Math.PI * 20 * 10;
    const handednessDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_qell' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_qell' },
      ],
      entities: {
        sk_qell: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'EllipticalArc3D',
                      curve: 'ea_q',
                      center_point: { x: 0, y: 0, z: 0 },
                      major_axis: { x: 1, y: 0, z: 0 },
                      major_radius: 2.0,
                      minor_radius: 1.0,
                      start_angle: 0,
                      end_angle: Math.PI / 2,
                      start_point: { x: 2.0, y: 0, z: 0 },
                      end_point: { x: 0, y: 1.0, z: 0 },
                      normal: { x: 0, y: 0, z: -1 }, // deliberately inverted normal vs start_point/end_point!
                    },
                    { type: 'Line3D', curve: 'l1', start_point: { x: 0, y: 1.0, z: 0 }, end_point: { x: 0, y: 0, z: 0 } },
                    { type: 'Line3D', curve: 'l2', start_point: { x: 0, y: 0, z: 0 }, end_point: { x: 2.0, y: 0, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_qell: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_qell', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const hTr = translateFusionGalleryDesign(handednessDesign, { unitScaleToMm: 10 });
    expect(hTr.ok).toBe(true);
    expect(hTr.ops[0]!.profiles[0]!.region.area).toBeCloseTo(quarterExpectedArea, 10);
    const hBuilt = workerMod.executeTranslatedFusionOps(kernel, hTr.ops);
    expect(hBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(hBuilt!.shapeId)).toBe(true);
      const expectedVol = quarterExpectedArea * 10;
      const measuredVol = kernel.getVolume(hBuilt!.shapeId);
      expect(Math.abs(measuredVol - expectedVol) / expectedVol).toBeLessThanOrEqual(1e-7);
      // Negative control: complementary 2*pi - sweep arc MUST NOT be emitted!
      expect(Math.abs(measuredVol - complementaryArea * 10) / expectedVol).toBeGreaterThan(1.5);
    } finally {
      if (hBuilt !== null) kernel.releaseShape(hBuilt.shapeId);
    }
  });

  it('Wave 15 Track B — snaps sub-1e-3 mm arc-line micro-gaps, matches bodyReferencePoints UUIDs spatially, rejects malformed inputs cleanly with P-13 = 0, and guards unexported barrel + 1e-5 lock', () => {
    // 1) Arc-line loop with 3e-6 mm micro-gap (above OCCT Precision::Confusion 1e-7 mm) -> snapped cleanly to valid solid
    const microGapArcDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_mg' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_mg' },
      ],
      entities: {
        sk_mg: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'Arc3D',
                      curve: 'a0',
                      center_point: { x: 0, y: 0, z: 0 },
                      radius: 1.0,
                      start_point: { x: 1.0, y: 0, z: 0 },
                      end_point: { x: -1.0, y: 0, z: 0 },
                      start_angle: 0,
                      end_angle: Math.PI,
                      reference_vector: { x: 1, y: 0, z: 0 },
                      normal: { x: 0, y: 0, z: 1 },
                    },
                    // Intentional 3e-7 cm = 3e-6 mm endpoint mismatch at (-10, 0) & (10, 0)
                    { type: 'Line3D', curve: 'l0', start_point: { x: -1.0000003, y: 0.0000002, z: 0 }, end_point: { x: -1.0, y: -1.0, z: 0 } },
                    { type: 'Line3D', curve: 'l1', start_point: { x: -1.0, y: -1.0, z: 0 }, end_point: { x: 1.0, y: -1.0, z: 0 } },
                    { type: 'Line3D', curve: 'l2', start_point: { x: 1.0, y: -1.0, z: 0 }, end_point: { x: 1.0000002, y: -0.0000002, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_mg: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_mg', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const mgTr = translateFusionGalleryDesign(microGapArcDesign, { unitScaleToMm: 10 });
    expect(mgTr.ok).toBe(true);
    const mgBuilt = workerMod.executeTranslatedFusionOps(kernel, mgTr.ops);
    expect(mgBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(mgBuilt!.shapeId)).toBe(true);
      const expectedVol = (0.5 * Math.PI * 100 + 20 * 10) * 10;
      const volRel = Math.abs(kernel.getVolume(mgBuilt!.shapeId) - expectedVol) / expectedVol;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (mgBuilt !== null) kernel.releaseShape(mgBuilt.shapeId);
    }

    // 2) Spatial bodyReferencePoints UUID matching (mirrors 115637):
    //    2 disjoint bodies declared in REVERSE order in extrude_bodies vs profiles; point_on_face binds exact UUIDs
    //    so downstream Cut targeting 'body_right' cuts ONLY the right body!
    const spatialUuidDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_u' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_u' },
        { index: 2, type: 'Sketch', entity: 'sk_c' },
        { index: 3, type: 'ExtrudeFeature', entity: 'ext_c' },
      ],
      entities: {
        sk_u: {
          type: 'Sketch',
          profiles: {
            left: { loops: [makeRectLoopCm(0, 0, 1, 1, true)] }, // x in [0, 10]
            right: { loops: [makeRectLoopCm(3, 0, 4, 1, true)] }, // x in [30, 40]
          },
        },
        ext_u: {
          type: 'ExtrudeFeature',
          profiles: [
            { sketch: 'sk_u', profile: 'left' },
            { sketch: 'sk_u', profile: 'right' },
          ],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
          // Deliberately reversed UUID order relative to profile array!
          extrude_bodies: ['body_right', 'body_left'],
          bodies: {
            body_right: { index: 0, faces: ['f_right'] },
            body_left: { index: 1, faces: ['f_left'] },
          },
          faces: {
            f_right: { point_on_face: { x: 3.5, y: 0.5, z: 0.5 } },
            f_left: { point_on_face: { x: 0.5, y: 0.5, z: 0.5 } },
          },
        },
        sk_c: {
          type: 'Sketch',
          profiles: {
            cut_both: { loops: [makeRectLoopCm(0.2, 0.2, 3.8, 0.8, true)] }, // overlaps BOTH bodies spatially!
          },
        },
        ext_c: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_c', profile: 'cut_both' }],
          operation: 'CutFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
          extrude_bodies: ['body_right'], // cut ONLY body_right!
          bodies: { body_right: { index: 0 }, body_left: { index: 1 } },
        },
      },
    };
    const uTr = translateFusionGalleryDesign(spatialUuidDesign, { unitScaleToMm: 10 });
    expect(uTr.ok).toBe(true);
    const uBuilt = workerMod.executeTranslatedFusionOps(kernel, uTr.ops);
    expect(uBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(uBuilt!.shapeId)).toBe(true);
      expect(uBuilt!.bodyCount).toBe(2);
      // body_left untouched = 1000 mm^3; body_right cut by [30,38]x[2,8]x[0,10] = 480 mm^3 -> 520 mm^3 => total 1520 mm^3
      const volRel = Math.abs(kernel.getVolume(uBuilt!.shapeId) - 1520) / 1520;
      expect(volRel).toBeLessThanOrEqual(1e-8);
    } finally {
      if (uBuilt !== null) kernel.releaseShape(uBuilt.shapeId);
    }

    // 3) Malformed / degenerate EllipticalArc3D & empty profile inputs fail cleanly with P-13 = 0
    const badEllipseDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_bad' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_bad' },
      ],
      entities: {
        sk_bad: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'EllipticalArc3D',
                      curve: 'bad_ea',
                      center_point: { x: Number.NaN, y: 0, z: 0 },
                      major_axis: { x: 0, y: 0, z: 0 },
                      major_radius: -1,
                      minor_radius: 0,
                    },
                  ],
                },
              ],
            },
          },
        },
        ext_bad: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_bad', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const badRes = translateFusionGalleryDesign(badEllipseDesign, { unitScaleToMm: 10 });
    expect(badRes.ok).toBe(false);
    expect(badRes.ops).toHaveLength(0);
    expect(workerMod.executeTranslatedFusionOps(kernel, [])).toBeNull();
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    // 4) Explicit barrel & locked tolerance guard (+0 B P-18, F02_MAX_VOL_REL_ERROR = 1e-5 immutable!)
    const indexSrc = readFileSync(KERNEL_INDEX_PATH, 'utf8');
    expect(indexSrc).not.toContain('fusion-gallery-translator');
    expect(indexSrc).not.toContain('translateFusionGalleryDesign');
    expect(workerMod.F02_MAX_VOL_REL_ERROR).toBe(1e-5);
  });

  it('Wave 17 Track B — pre-fuses untapered coplanar multi-profile faces with exact area preservation, clamps inward-taper cone apex, and resolves tiny-chord Arc3D direction', () => {
    // 1) Untapered coplanar 3-profile grid sharing edges with 1 target body UUID -> pre-fuses to bodyCount = 1, volRel <= 1e-8
    const coplanarGridDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_grid' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_grid' },
      ],
      entities: {
        sk_grid: {
          type: 'Sketch',
          profiles: {
            p0: { loops: [makeRectLoopCm(0, 0, 1, 1, true)] },
            p1: { loops: [makeRectLoopCm(1, 0, 2, 1, true)] },
            p2: { loops: [makeRectLoopCm(2, 0, 3, 1, true)] },
          },
        },
        ext_grid: {
          type: 'ExtrudeFeature',
          profiles: [
            { sketch: 'sk_grid', profile: 'p0' },
            { sketch: 'sk_grid', profile: 'p1' },
            { sketch: 'sk_grid', profile: 'p2' },
          ],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'SymmetricFeatureExtentType',
          extent_one: { type: 'SymmetricExtentDefinition', distance: { value: 0.5 }, is_full_length: false },
          extrude_bodies: ['single_body'],
          bodies: { single_body: { index: 0 } },
        },
      },
    };
    const gridTr = translateFusionGalleryDesign(coplanarGridDesign, { unitScaleToMm: 10 });
    expect(gridTr.ok).toBe(true);
    const gridBuilt = workerMod.executeTranslatedFusionOps(kernel, gridTr.ops);
    expect(gridBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(gridBuilt!.shapeId)).toBe(true);
      expect(gridBuilt!.bodyCount).toBe(1);
      // 30 x 10 x 10 mm = 3000 mm^3
      expect(Math.abs(kernel.getVolume(gridBuilt!.shapeId) - 3000) / 3000).toBeLessThanOrEqual(1e-8);
    } finally {
      if (gridBuilt !== null) kernel.releaseShape(gridBuilt.shapeId);
    }

    // 2) Tiny-chord / huge-radius Arc3D (R = 500 mm, rawDelta = 0.0005 rad) must NOT flip to 359.97 deg complement
    const R = 50; // 500 mm in cm
    const dTheta = 0.0005;
    const pStart = { x: R, y: 0, z: 0 };
    const pEnd = { x: R * Math.cos(dTheta), y: R * Math.sin(dTheta), z: 0 };
    const pCorner = { x: R - 1, y: 0.5 * R * Math.sin(dTheta), z: 0 };
    const tinyArcDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_arc' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_arc' },
      ],
      entities: {
        sk_arc: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'Arc3D',
                      curve: 'tiny_arc',
                      center_point: { x: 0, y: 0, z: 0 },
                      radius: R,
                      start_point: pStart,
                      end_point: pEnd,
                      start_angle: 0,
                      end_angle: dTheta,
                      reference_vector: { x: 1, y: 0, z: 0 },
                      normal: { x: 0, y: 0, z: 1 },
                    },
                    { type: 'Line3D', curve: 'l1', start_point: pEnd, end_point: pCorner },
                    { type: 'Line3D', curve: 'l2', start_point: pCorner, end_point: pStart },
                  ],
                },
              ],
            },
          },
        },
        ext_arc: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_arc', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const arcTr = translateFusionGalleryDesign(tinyArcDesign, { unitScaleToMm: 10 });
    expect(arcTr.ok).toBe(true);
    const arcSeg = arcTr.ops[0]!.profiles[0]!.region.outerLoop.segments.find((s) => s.kind === 'arc');
    expect(arcSeg).toBeDefined();
    if (arcSeg !== undefined && arcSeg.kind === 'arc') {
      expect(Math.abs(Math.abs(arcSeg.sweepAngle) - dTheta)).toBeLessThan(1e-6);
    }
    const arcBuilt = workerMod.executeTranslatedFusionOps(kernel, arcTr.ops);
    expect(arcBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(arcBuilt!.shapeId)).toBe(true);
      const triAreaMm2 =
        0.5 *
        Math.abs(
          (pEnd.x - pStart.x) * (pCorner.y - pStart.y) - (pCorner.x - pStart.x) * (pEnd.y - pStart.y),
        ) *
        100;
      const segAreaMm2 = 0.5 * 500 * 500 * (dTheta - Math.sin(dTheta));
      const expectedVol = (triAreaMm2 + segAreaMm2) * 10;
      expect(Math.abs(kernel.getVolume(arcBuilt!.shapeId) - expectedVol) / expectedVol).toBeLessThanOrEqual(
        1e-8,
      );
    } finally {
      if (arcBuilt !== null) kernel.releaseShape(arcBuilt.shapeId);
    }

    // 3) Extreme inward-taper circle (R = 1 mm, dist = 1 mm, taper = -70 deg -> h_apex = 0.36397 mm) clamps cleanly to cone apex
    const taperRad = (-70 * Math.PI) / 180;
    const coneApexDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_cone' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_cone' },
      ],
      entities: {
        sk_cone: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Circle3D', curve: 'c0', center_point: { x: 0, y: 0, z: 0 }, radius: 0.1 }, // R = 1 mm
                  ],
                },
              ],
            },
          },
        },
        ext_cone: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_cone', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: {
            type: 'DistanceExtentDefinition',
            distance: { value: 0.1 }, // 1.0 mm > h_apex = 0.36397 mm
            taper_angle: { value: taperRad },
          },
        },
      },
    };
    const coneTr = translateFusionGalleryDesign(coneApexDesign, { unitScaleToMm: 10 });
    expect(coneTr.ok).toBe(true);
    const coneBuilt = workerMod.executeTranslatedFusionOps(kernel, coneTr.ops);
    expect(coneBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(coneBuilt!.shapeId)).toBe(true);
      const hApex = 1.0 / Math.tan(Math.abs(taperRad));
      const expectedConeVol = (Math.PI * 1.0 * 1.0 * hApex) / 3;
      expect(
        Math.abs(kernel.getVolume(coneBuilt!.shapeId) - expectedConeVol) / expectedConeVol,
      ).toBeLessThanOrEqual(1e-8);
    } finally {
      if (coneBuilt !== null) kernel.releaseShape(coneBuilt.shapeId);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('Wave 17 Track B — resolves untrimmed EllipticalArc3D adjacent to NurbsCurve3D, deduplicates split full-ellipse hole quarters, and detects constant-offset world-plane sketches', () => {
    // 1) Untrimmed EllipticalArc3D bounded by a NurbsCurve3D omitting start_point/end_point (must read control_points[0]/[last])
    const ellNurbsDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_en' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_en' },
      ],
      entities: {
        sk_en: {
          type: 'Sketch',
          profiles: {
            p0: {
              properties: { area: 0.5 * Math.PI * 2 * 1 },
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'EllipticalArc3D',
                      curve: 'ea_untrimmed',
                      center_point: { x: 0, y: 0, z: 0 },
                      major_axis: { x: 1, y: 0, z: 0 },
                      major_axis_radius: 2.0, // 20 mm
                      minor_axis_radius: 1.0, // 10 mm
                      normal: { x: 0, y: 0, z: 1 },
                    },
                    {
                      type: 'NurbsCurve3D',
                      curve: 'nb_close',
                      degree: 1,
                      // Deliberately omit start_point and end_point: endpoints must be read from control_points
                      control_points: [
                        { x: -2.0, y: 0, z: 0 },
                        { x: 2.0, y: 0, z: 0 },
                      ],
                      knots: [0, 0, 1, 1],
                    },
                  ],
                },
              ],
            },
          },
        },
        ext_en: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_en', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const enTr = translateFusionGalleryDesign(ellNurbsDesign, { unitScaleToMm: 10 });
    expect(enTr.ok).toBe(true);
    const enBuilt = workerMod.executeTranslatedFusionOps(kernel, enTr.ops);
    expect(enBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(enBuilt!.shapeId)).toBe(true);
      const expectedVol = 0.5 * Math.PI * 20 * 10 * 10;
      expect(Math.abs(kernel.getVolume(enBuilt!.shapeId) - expectedVol) / expectedVol).toBeLessThanOrEqual(
        1e-8,
      );
    } finally {
      if (enBuilt !== null) kernel.releaseShape(enBuilt.shapeId);
    }

    // 2) Duplicate untrimmed full-ellipse quarters in an inner hole loop collapse to 1 hole (not 4x subtracted)
    const dupHoleCurve = {
      type: 'EllipticalArc3D' as const,
      curve: 'dup_ell_hole',
      center_point: { x: 0, y: 0, z: 0 },
      major_axis: { x: 1, y: 0, z: 0 },
      major_axis_radius: 1.0, // 10 mm
      minor_axis_radius: 0.5, // 5 mm
      normal: { x: 0, y: 0, z: 1 },
    };
    const dupHoleDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_dh' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_dh' },
      ],
      entities: {
        sk_dh: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'Ellipse3D',
                      curve: 'outer_ell',
                      center_point: { x: 0, y: 0, z: 0 },
                      major_axis: { x: 1, y: 0, z: 0 },
                      major_axis_radius: 2.0, // 20 mm
                      minor_axis_radius: 1.0, // 10 mm
                      normal: { x: 0, y: 0, z: 1 },
                    },
                  ],
                },
                {
                  is_outer: false,
                  profile_curves: [dupHoleCurve, dupHoleCurve, dupHoleCurve, dupHoleCurve],
                },
              ],
            },
          },
        },
        ext_dh: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_dh', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 0.5 } },
        },
      },
    };
    const dhTr = translateFusionGalleryDesign(dupHoleDesign, { unitScaleToMm: 10 });
    expect(dhTr.ok).toBe(true);
    expect(dhTr.ops[0]!.profiles[0]!.region.holeLoops).toHaveLength(1);
    const dhBuilt = workerMod.executeTranslatedFusionOps(kernel, dhTr.ops);
    expect(dhBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(dhBuilt!.shapeId)).toBe(true);
      const expectedVol = Math.PI * (20 * 10 - 10 * 5) * 5;
      expect(Math.abs(kernel.getVolume(dhBuilt!.shapeId) - expectedVol) / expectedVol).toBeLessThanOrEqual(
        1e-8,
      );
    } finally {
      if (dhBuilt !== null) kernel.releaseShape(dhBuilt.shapeId);
    }

    // 3) Constant-offset world-space sketch (origin=(0,0,0), normal=(0,1,0), points all on plane y=50 cm)
    const offsetWorldDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_ow' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_ow' },
      ],
      entities: {
        sk_ow: {
          type: 'Sketch',
          transform: {
            origin: { x: 0, y: 0, z: 0 },
            x_axis: { x: 1, y: 0, z: 0 },
            y_axis: { x: 0, y: 0, z: -1 },
            z_axis: { x: 0, y: 1, z: 0 },
          },
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Line3D', curve: 'w0', start_point: { x: 0, y: 50, z: 10 }, end_point: { x: 2, y: 50, z: 10 } },
                    { type: 'Line3D', curve: 'w1', start_point: { x: 2, y: 50, z: 10 }, end_point: { x: 2, y: 50, z: 13 } },
                    { type: 'Line3D', curve: 'w2', start_point: { x: 2, y: 50, z: 13 }, end_point: { x: 0, y: 50, z: 13 } },
                    { type: 'Line3D', curve: 'w3', start_point: { x: 0, y: 50, z: 13 }, end_point: { x: 0, y: 50, z: 10 } },
                  ],
                },
              ],
            },
          },
        },
        ext_ow: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_ow', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 4.0 } }, // 40 mm
        },
      },
    };
    const owTr = translateFusionGalleryDesign(offsetWorldDesign, { unitScaleToMm: 10 });
    expect(owTr.ok).toBe(true);
    const owBuilt = workerMod.executeTranslatedFusionOps(kernel, owTr.ops);
    expect(owBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(owBuilt!.shapeId)).toBe(true);
      // 20 x 30 x 40 mm = 24000 mm^3 at y in [500, 540]
      expect(Math.abs(kernel.getVolume(owBuilt!.shapeId) - 24000) / 24000).toBeLessThanOrEqual(1e-8);
      const bb = kernel.getBoundingBox(owBuilt!.shapeId);
      expect(bb.min[1]).toBeCloseTo(500, 5);
      expect(bb.max[1]).toBeCloseTo(540, 5);
    } finally {
      if (owBuilt !== null) kernel.releaseShape(owBuilt.shapeId);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('Wave 18 Track B — Cluster F18-A/B/C: coplanar 3D plane fit + non-coplanar negative control, local-Z offset, rational Bezier ellipses, and tapered offset-slicing/apex/ellipse-loft (P-13 = 0)', () => {
    expect(workerMod.F02_MAX_VOL_REL_ERROR).toBe(1e-5);

    // 1) Cluster F18-A: Coplanar 3D sketch-local triangle perpendicular to sketch XY (x=6.656 cm constant, maxRes <= 1e-14 mm)
    const coplanar3dDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_c3d' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_c3d' },
      ],
      entities: {
        sk_c3d: {
          type: 'Sketch',
          transform: {
            origin: { x: 0, y: 4, z: 0 },
            x_axis: { x: -1, y: 0, z: 0 },
            y_axis: { x: 0, y: 0, z: 1 },
            z_axis: { x: 0, y: 1, z: 0 },
          },
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Line3D', curve: 'c0', start_point: { x: 6.656, y: 0, z: 0 }, end_point: { x: 6.656, y: 1.2, z: 0 } },
                    { type: 'Line3D', curve: 'c1', start_point: { x: 6.656, y: 1.2, z: 0 }, end_point: { x: 6.656, y: 0, z: 0.4 } },
                    { type: 'Line3D', curve: 'c2', start_point: { x: 6.656, y: 0, z: 0.4 }, end_point: { x: 6.656, y: 0, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_c3d: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_c3d', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 0.5 } }, // 5 mm along world (-1,0,0)
        },
      },
    };
    const c3dTr = translateFusionGalleryDesign(coplanar3dDesign, { unitScaleToMm: 10 });
    expect(c3dTr.ok).toBe(true);
    const c3dBuilt = workerMod.executeTranslatedFusionOps(kernel, c3dTr.ops);
    expect(c3dBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(c3dBuilt!.shapeId)).toBe(true);
      // Right triangle: legs 12 mm x 4 mm => area = 24 mm^2, height = 5 mm => vol = 120 mm^3
      expect(Math.abs(kernel.getVolume(c3dBuilt!.shapeId) - 120) / 120).toBeLessThanOrEqual(1e-8);
      const bb = kernel.getBoundingBox(c3dBuilt!.shapeId);
      expect(bb.min[0]).toBeCloseTo(-71.56, 4);
      expect(bb.max[0]).toBeCloseTo(-66.56, 4);
    } finally {
      if (c3dBuilt !== null) kernel.releaseShape(c3dBuilt.shapeId);
    }

    // 2) Negative control: non-coplanar 3D skew quad (residual = 0.7 mm >> 1e-4 mm) MUST NOT fit a plane!
    const skew3dDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_skew' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_skew' },
      ],
      entities: {
        sk_skew: {
          type: 'Sketch',
          transform: {
            origin: { x: 0, y: 0, z: 0 },
            x_axis: { x: 1, y: 0, z: 0 },
            y_axis: { x: 0, y: 1, z: 0 },
            z_axis: { x: 0, y: 0, z: 1 },
          },
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Line3D', curve: 's0', start_point: { x: 1, y: 0, z: 0 }, end_point: { x: 1, y: 1, z: 0 } },
                    { type: 'Line3D', curve: 's1', start_point: { x: 1, y: 1, z: 0 }, end_point: { x: 1.2, y: 1, z: 1 } }, // non-coplanar!
                    { type: 'Line3D', curve: 's2', start_point: { x: 1.2, y: 1, z: 1 }, end_point: { x: 1, y: 0, z: 1 } },
                    { type: 'Line3D', curve: 's3', start_point: { x: 1, y: 0, z: 1 }, end_point: { x: 1, y: 0, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_skew: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_skew', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const skewTr = translateFusionGalleryDesign(skew3dDesign, { unitScaleToMm: 10 });
    // Plane fit strictly rejected because maxResidual > 1e-4 mm -> frame normal remains unshifted [0,0,1]
    if (skewTr.ok) {
      expect(skewTr.ops[0]!.profiles[0]!.frame.normal).toEqual([0, 0, 1]);
    }

    // 3) Cluster F18-C: Constant non-zero local-Z plane offset (z = -1.9 cm = -19 mm along sketch normal)
    const localZOffsetDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_lz' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_lz' },
      ],
      entities: {
        sk_lz: {
          type: 'Sketch',
          transform: {
            origin: { x: 0, y: 0, z: 0 },
            x_axis: { x: 0, y: 0, z: -1 },
            y_axis: { x: 0, y: 1, z: 0 },
            z_axis: { x: 1, y: 0, z: 0 },
          },
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Line3D', curve: 'z0', start_point: { x: 2, y: 0, z: -1.9 }, end_point: { x: 5, y: 0, z: -1.9 } },
                    { type: 'Line3D', curve: 'z1', start_point: { x: 5, y: 0, z: -1.9 }, end_point: { x: 5, y: 1, z: -1.9 } },
                    { type: 'Line3D', curve: 'z2', start_point: { x: 5, y: 1, z: -1.9 }, end_point: { x: 2, y: 1, z: -1.9 } },
                    { type: 'Line3D', curve: 'z3', start_point: { x: 2, y: 1, z: -1.9 }, end_point: { x: 2, y: 0, z: -1.9 } },
                  ],
                },
              ],
            },
          },
        },
        ext_lz: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_lz', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 0.3 } }, // +3 mm along +X
        },
      },
    };
    const lzTr = translateFusionGalleryDesign(localZOffsetDesign, { unitScaleToMm: 10 });
    expect(lzTr.ok).toBe(true);
    const lzBuilt = workerMod.executeTranslatedFusionOps(kernel, lzTr.ops);
    expect(lzBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(lzBuilt!.shapeId)).toBe(true);
      expect(Math.abs(kernel.getVolume(lzBuilt!.shapeId) - 900) / 900).toBeLessThanOrEqual(1e-8);
      const bb = kernel.getBoundingBox(lzBuilt!.shapeId);
      expect(bb.min[0]).toBeCloseTo(-19, 5);
      expect(bb.max[0]).toBeCloseTo(-16, 5);
    } finally {
      if (lzBuilt !== null) kernel.releaseShape(lzBuilt.shapeId);
    }

    // 4) Cluster F18-C: Exact rational quadratic Bezier ellipse conversion (`volRel <= 1e-8`)
    const ellRegion: SketchProfileRegion<BRepProfileSegment> = {
      id: 'rb_ell',
      outerLoop: {
        id: 'rb_ell_outer',
        segments: [
          {
            kind: 'ellipse',
            sourceEntityId: 'e0',
            center: [0, 0],
            majorAxisDir: [1, 0],
            majorRadius: 25,
            minorRadius: 12,
            startAngle: 0,
            endAngle: 2 * Math.PI,
            ccw: true,
            start: [25, 0],
            end: [25, 0],
          },
        ],
        signedArea: Math.PI * 25 * 12,
        boundingBox2D: { min: [-25, -12], max: [25, 12] },
      },
      holeLoops: [],
      area: Math.PI * 25 * 12,
      depth: 0,
    };
    const rbRegion = convertRegionEllipsesToRationalBSplines(ellRegion);
    expect(rbRegion.outerLoop.segments).toHaveLength(4);
    expect(rbRegion.outerLoop.segments.every((s) => s.kind === 'bspline' && s.degree === 2)).toBe(true);
    const rbFace = kernel.createPlanarFaceFromProfile(XY_FRAME, rbRegion, 1e-4);
    let rbSolid: ShapeId | null = null;
    try {
      rbSolid = kernel.extrudeShape(rbFace, [0, 0, 10]);
      expect(kernel.isValidShape(rbSolid)).toBe(true);
      const expectedVol = Math.PI * 25 * 12 * 10;
      expect(Math.abs(kernel.getVolume(rbSolid) - expectedVol) / expectedVol).toBeLessThanOrEqual(1e-8);
    } finally {
      if (rbSolid !== null) kernel.releaseShape(rbSolid);
      kernel.releaseShape(rbFace);
    }

    // 5) Cluster F18-B: Inward-taper convex-fillet arc-collapse offset slicing (rounded rect r=1 mm, -15 deg, d=9.3 mm)
    const roundedRectTaperDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_rr' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_rr' },
      ],
      entities: {
        sk_rr: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Arc3D', curve: 'a0', center_point: { x: 1.99, y: -0.8, z: 0 }, radius: 0.1, start_point: { x: 1.99, y: -0.9, z: 0 }, end_point: { x: 2.09, y: -0.8, z: 0 }, start_angle: 0, end_angle: Math.PI / 2, reference_vector: { x: 0, y: -1, z: 0 }, normal: { x: 0, y: 0, z: 1 } },
                    { type: 'Line3D', curve: 'l0', start_point: { x: 2.09, y: -0.8, z: 0 }, end_point: { x: 2.09, y: 0.8, z: 0 } },
                    { type: 'Arc3D', curve: 'a1', center_point: { x: 1.99, y: 0.8, z: 0 }, radius: 0.1, start_point: { x: 2.09, y: 0.8, z: 0 }, end_point: { x: 1.99, y: 0.9, z: 0 }, start_angle: 0, end_angle: Math.PI / 2, reference_vector: { x: 1, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } },
                    { type: 'Line3D', curve: 'l1', start_point: { x: 1.99, y: 0.9, z: 0 }, end_point: { x: -1.99, y: 0.9, z: 0 } },
                    { type: 'Arc3D', curve: 'a2', center_point: { x: -1.99, y: 0.8, z: 0 }, radius: 0.1, start_point: { x: -1.99, y: 0.9, z: 0 }, end_point: { x: -2.09, y: 0.8, z: 0 }, start_angle: 0, end_angle: Math.PI / 2, reference_vector: { x: 0, y: 1, z: 0 }, normal: { x: 0, y: 0, z: 1 } },
                    { type: 'Line3D', curve: 'l2', start_point: { x: -2.09, y: 0.8, z: 0 }, end_point: { x: -2.09, y: -0.8, z: 0 } },
                    { type: 'Arc3D', curve: 'a3', center_point: { x: -1.99, y: -0.8, z: 0 }, radius: 0.1, start_point: { x: -2.09, y: -0.8, z: 0 }, end_point: { x: -1.99, y: -0.9, z: 0 }, start_angle: 0, end_angle: Math.PI / 2, reference_vector: { x: -1, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } },
                    { type: 'Line3D', curve: 'l3', start_point: { x: -1.99, y: -0.9, z: 0 }, end_point: { x: 1.99, y: -0.9, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_rr: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_rr', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: {
            type: 'DistanceExtentDefinition',
            distance: { value: 0.93 }, // 9.3 mm
            taper_angle: { value: (-15 * Math.PI) / 180 },
          },
        },
      },
    };
    const rrTr = translateFusionGalleryDesign(roundedRectTaperDesign, { unitScaleToMm: 10 });
    expect(rrTr.ok).toBe(true);
    const rrBuilt = workerMod.executeTranslatedFusionOps(kernel, rrTr.ops);
    expect(rrBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(rrBuilt!.shapeId)).toBe(true);
      expect(Math.abs(kernel.getVolume(rrBuilt!.shapeId) - 5687.3919) / 5687.3919).toBeLessThanOrEqual(1e-5);
    } finally {
      if (rrBuilt !== null) kernel.releaseShape(rrBuilt.shapeId);
    }

    // 6) Cluster F18-B: Triangle inward-taper apex-collapse clamp (exact pyramid volume <= 1e-8)
    const triApexDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_tri' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_tri' },
      ],
      entities: {
        sk_tri: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    { type: 'Line3D', curve: 't0', start_point: { x: 0, y: 0, z: 0 }, end_point: { x: 3, y: 0, z: 0 } },
                    { type: 'Line3D', curve: 't1', start_point: { x: 3, y: 0, z: 0 }, end_point: { x: 1.5, y: 2.598076211353316, z: 0 } },
                    { type: 'Line3D', curve: 't2', start_point: { x: 1.5, y: 2.598076211353316, z: 0 }, end_point: { x: 0, y: 0, z: 0 } },
                  ],
                },
              ],
            },
          },
        },
        ext_tri: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_tri', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: {
            type: 'DistanceExtentDefinition',
            distance: { value: 2.0 }, // 20 mm > exact pyramid apex height
            taper_angle: { value: (-60 * Math.PI) / 180 },
          },
        },
      },
    };
    const triTr = translateFusionGalleryDesign(triApexDesign, { unitScaleToMm: 10 });
    expect(triTr.ok).toBe(true);
    const triBuilt = workerMod.executeTranslatedFusionOps(kernel, triTr.ops);
    expect(triBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(triBuilt!.shapeId)).toBe(true);
      // Equilateral triangle side 30 mm: area = 225*sqrt(3), inradius = 5*sqrt(3), h_apex = inradius / tan(60 deg) = 5 mm
      const expectedPyramidVol = (225 * Math.sqrt(3) * 5) / 3;
      expect(Math.abs(kernel.getVolume(triBuilt!.shapeId) - expectedPyramidVol) / expectedPyramidVol).toBeLessThanOrEqual(1e-8);
    } finally {
      if (triBuilt !== null) kernel.releaseShape(triBuilt.shapeId);
    }

    // 7) Cluster F18-B: Outward-tapered Ellipse3D multi-section parallel-offset ruled loft (P-13 = 0)
    const ellTaperDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_et' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_et' },
      ],
      entities: {
        sk_et: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'Ellipse3D',
                      curve: 'et0',
                      center_point: { x: 0, y: 0, z: 0 },
                      major_axis: { x: 1, y: 0, z: 0 },
                      major_axis_radius: 5.0, // 50 mm
                      minor_axis_radius: 1.5, // 15 mm
                      normal: { x: 0, y: 0, z: 1 },
                    },
                  ],
                },
              ],
            },
          },
        },
        ext_et: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_et', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: {
            type: 'DistanceExtentDefinition',
            distance: { value: 3.5 }, // 35 mm
            taper_angle: { value: (30 * Math.PI) / 180 },
          },
        },
      },
    };
    const etTr = translateFusionGalleryDesign(ellTaperDesign, { unitScaleToMm: 10 });
    expect(etTr.ok).toBe(true);
    const etBuilt = workerMod.executeTranslatedFusionOps(kernel, etTr.ops);
    expect(etBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(etBuilt!.shapeId)).toBe(true);
      expect(Math.abs(kernel.getVolume(etBuilt!.shapeId) - 174982.7517) / 174982.7517).toBeLessThanOrEqual(5e-4);
    } finally {
      if (etBuilt !== null) kernel.releaseShape(etBuilt.shapeId);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
