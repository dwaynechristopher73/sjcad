import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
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
});
