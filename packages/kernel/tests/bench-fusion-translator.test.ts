import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  computeAnalyticalLoopSignedArea,
  isFusionGalleryDesignJson,
  translateFusionGalleryDesign,
  type FusionGalleryDesignJson,
  type FusionProfileLoop,
  type TranslatedFusionExtrudeOp,
} from '../src/bench/fusion-gallery-translator.js';
import { createOcctWasmKernel, type BRepKernel, type MetricResult, type ShapeId } from '../src/index.js';

interface ReplayWorkerModule {
  readonly executeTranslatedFusionOps: (
    kernel: BRepKernel,
    ops: readonly TranslatedFusionExtrudeOp[],
  ) => { readonly shapeId: ShapeId; readonly bodyCount: number } | null;
}

interface ReplayEntry {
  readonly corpusId: string;
  readonly metricId: string;
  readonly status: 'measured' | 'skipped';
  readonly result: MetricResult | null;
  readonly replayedCount?: number;
  readonly crashes?: number;
  readonly leakedHandles: number;
  readonly details: readonly {
    readonly file: string;
    readonly valid: boolean;
    readonly replayed?: boolean;
    readonly bodyCount?: number;
    readonly expectedBodyCount?: number;
    readonly volumeRelError?: number;
    readonly pass: boolean;
    readonly error?: string;
    readonly unsupportedReasons?: readonly string[];
  }[];
}

interface ReplayCorporaModule {
  readonly replayFusion360Gallery: (options?: {
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
    readonly forceSubprocess?: boolean;
    readonly chunkSize?: number;
    readonly concurrency?: number;
    readonly unitScaleToMm?: number;
  }) => Promise<ReplayEntry>;
}

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const KERNEL_DIR = path.resolve(THIS_DIR, '..');
const WORKER_SCRIPT_PATH = path.join(KERNEL_DIR, 'scripts', 'replay-corpora-worker.mjs');
const REPLAY_SCRIPT_PATH = path.join(KERNEL_DIR, 'scripts', 'replay-corpora.mjs');
const KERNEL_INDEX_PATH = path.join(KERNEL_DIR, 'src', 'index.ts');

/** Helper: build a closed rectangular Fusion 360 Gallery `Line3D` loop in local sketch cm. */
function makeRectLinesCm(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cw = false,
): FusionProfileLoop {
  const pts: readonly (readonly [number, number])[] = cw
    ? [
        [x0, y0],
        [x0, y1],
        [x1, y1],
        [x1, y0],
      ]
    : [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ];
  return {
    is_outer: !cw,
    profile_curves: pts.map((p, i) => {
      const next = pts[(i + 1) % pts.length]!;
      return {
        type: 'Line3D',
        curve: `line_${i}`,
        start_point: { x: p[0], y: p[1], z: 0 },
        end_point: { x: next[0], y: next[1], z: 0 },
      };
    }),
  };
}

describe('Fusion 360 Gallery r1.0.1 translator & F-02 zero-self-comparison replay', () => {
  let kernel: BRepKernel;
  let workerMod: ReplayWorkerModule;
  let replayMod: ReplayCorporaModule;
  const tempDirs: string[] = [];

  function createTempDir(prefix: string): string {
    const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
    workerMod = (await import(pathToFileURL(WORKER_SCRIPT_PATH).href)) as ReplayWorkerModule;
    replayMod = (await import(pathToFileURL(REPLAY_SCRIPT_PATH).href)) as ReplayCorporaModule;
  });

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir !== undefined) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('keeps fusion-gallery-translator strictly unexported from packages/kernel/src/index.ts (+0 B bundle)', () => {
    const indexSrc = readFileSync(KERNEL_INDEX_PATH, 'utf8');
    expect(indexSrc).not.toContain('fusion-gallery-translator');
    expect(indexSrc).not.toContain('translateFusionGalleryDesign');
  });

  it('translates Line3D, Arc3D, Circle3D holes, CCW/CW orientation, OffsetStart, and cm->mm scaling accurately', () => {
    // 40 mm x 20 mm rounded-end slot (20 mm straight + two R=10 mm semicircular arcs) with R=4 mm through-hole
    // Stored in Fusion cm (unitScaleToMm = 10), intentionally given CW outer loop & CCW hole loop to test auto-reorientation!
    const design: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_1' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_1' },
      ],
      entities: {
        sk_1: {
          type: 'Sketch',
          transform: {
            origin: { x: 0, y: 0, z: 0.5 }, // z = +5 mm
            x_axis: { x: 1, y: 0, z: 0 },
            y_axis: { x: 0, y: 1, z: 0 },
            z_axis: { x: 0, y: 0, z: 1 },
          },
          profiles: {
            prof_slot: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    // Deliberately CW traversal around slot: top line right-to-left, left semicircle, bottom line, right semicircle
                    {
                      type: 'Line3D',
                      curve: 'c0',
                      start_point: { x: 2, y: 1, z: 0 },
                      end_point: { x: 0, y: 1, z: 0 },
                    },
                    {
                      type: 'Arc3D',
                      curve: 'c1',
                      center_point: { x: 0, y: 0, z: 0 },
                      radius: 1,
                      start_point: { x: 0, y: 1, z: 0 },
                      end_point: { x: 0, y: -1, z: 0 },
                      start_angle: 0,
                      end_angle: Math.PI,
                      reference_vector: { x: 0, y: 1, z: 0 },
                      normal: { x: 0, y: 0, z: 1 },
                    },
                    {
                      type: 'Line3D',
                      curve: 'c2',
                      start_point: { x: 0, y: -1, z: 0 },
                      end_point: { x: 2, y: -1, z: 0 },
                    },
                    {
                      type: 'Arc3D',
                      curve: 'c3',
                      center_point: { x: 2, y: 0, z: 0 },
                      radius: 1,
                      start_point: { x: 2, y: -1, z: 0 },
                      end_point: { x: 2, y: 1, z: 0 },
                      start_angle: 0,
                      end_angle: Math.PI,
                      reference_vector: { x: 0, y: -1, z: 0 },
                      normal: { x: 0, y: 0, z: 1 },
                    },
                  ],
                },
                {
                  is_outer: false,
                  profile_curves: [
                    {
                      type: 'Circle3D',
                      curve: 'hole_0',
                      center_point: { x: 1, y: 0, z: 0 },
                      radius: 0.4, // 4 mm radius
                    },
                  ],
                },
              ],
            },
          },
        },
        ext_1: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_1', profile: 'prof_slot' }],
          operation: 'NewBodyFeatureOperation',
          start_extent: {
            type: 'OffsetStartDefinition',
            offset: { value: 0.2 }, // +2 mm offset -> base at z = 7 mm
          },
          extent_type: 'OneSideFeatureExtentType',
          extent_one: {
            type: 'DistanceExtentDefinition',
            distance: { value: 1.0 }, // 10 mm height
            taper_angle: { value: 0 },
          },
        },
      },
    };

    expect(isFusionGalleryDesignJson(design)).toBe(true);
    const translated = translateFusionGalleryDesign(design, { unitScaleToMm: 10 });
    expect(translated.ok).toBe(true);
    expect(translated.unsupportedReasons).toEqual([]);
    expect(translated.ops).toHaveLength(1);

    const op = translated.ops[0]!;
    expect(op.startOffsetMm).toBeCloseTo(2, 9);
    expect(op.distanceOneMm).toBeCloseTo(10, 9);
    const region = op.profiles[0]!.region;
    expect(region.outerLoop.signedArea).toBeGreaterThan(0);
    expect(region.holeLoops).toHaveLength(1);
    expect(region.holeLoops[0]!.signedArea).toBeLessThan(0);

    // Exact area: rect (20 x 20 = 400) + circle (pi * 10^2) - hole (pi * 4^2)
    const expectedAreaMm2 = 400 + Math.PI * (100 - 16);
    expect(region.area).toBeCloseTo(expectedAreaMm2, 6);
    expect(computeAnalyticalLoopSignedArea(region.outerLoop.segments)).toBeCloseTo(
      400 + Math.PI * 100,
      6,
    );

    const built = workerMod.executeTranslatedFusionOps(kernel, translated.ops);
    expect(built).not.toBeNull();
    try {
      expect(kernel.isValidShape(built!.shapeId)).toBe(true);
      expect(built!.bodyCount).toBe(1);
      const expectedVol = expectedAreaMm2 * 10;
      const measuredVol = kernel.getVolume(built!.shapeId);
      expect(Math.abs(measuredVol - expectedVol) / expectedVol).toBeLessThanOrEqual(1e-6);

      const bb = kernel.getBoundingBox(built!.shapeId);
      expect(bb.min[2]).toBeCloseTo(7, 4); // origin z=5 + startOffset 2
      expect(bb.max[2]).toBeCloseTo(17, 4); // 7 + 10
    } finally {
      if (built !== null) {
        kernel.releaseShape(built.shapeId);
      }
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('discretizes Ellipse3D and NurbsCurve3D within <= 1e-4 mm chord accuracy and builds valid OCCT solids', () => {
    const ellipseDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_ell' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_ell' },
      ],
      entities: {
        sk_ell: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'Ellipse3D',
                      curve: 'ell_0',
                      center_point: { x: 0, y: 0, z: 0 },
                      major_axis: { x: 1, y: 0, z: 0 },
                      major_radius: 2.0, // 20 mm
                      minor_radius: 1.0, // 10 mm
                      normal: { x: 0, y: 0, z: 1 },
                    },
                  ],
                },
              ],
            },
          },
        },
        ext_ell: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_ell', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 0.5 } }, // 5 mm
        },
      },
    };

    const ellRes = translateFusionGalleryDesign(ellipseDesign, { unitScaleToMm: 10 });
    expect(ellRes.ok).toBe(true);
    const ellBuilt = workerMod.executeTranslatedFusionOps(kernel, ellRes.ops);
    expect(ellBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(ellBuilt!.shapeId)).toBe(true);
      const exactVol = Math.PI * 20 * 10 * 5;
      const relErr = Math.abs(kernel.getVolume(ellBuilt!.shapeId) - exactVol) / exactVol;
      expect(relErr).toBeLessThan(1e-4);
    } finally {
      if (ellBuilt !== null) kernel.releaseShape(ellBuilt.shapeId);
    }

    // NURBS quadratic arch closed by straight line
    const nurbsDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_nurbs' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_nurbs' },
      ],
      entities: {
        sk_nurbs: {
          type: 'Sketch',
          profiles: {
            p0: {
              loops: [
                {
                  is_outer: true,
                  profile_curves: [
                    {
                      type: 'NurbsCurve3D',
                      curve: 'n0',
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
        ext_nurbs: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_nurbs', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } }, // 10 mm
        },
      },
    };

    const nurbsRes = translateFusionGalleryDesign(nurbsDesign, { unitScaleToMm: 10 });
    expect(nurbsRes.ok).toBe(true);
    const nurbsBuilt = workerMod.executeTranslatedFusionOps(kernel, nurbsRes.ops);
    expect(nurbsBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(nurbsBuilt!.shapeId)).toBe(true);
      // Parabola y = 4x(2-x)/4 -> in mm: x in [0, 20], max y = 10 mm -> area = (2/3) * 20 * 10 = 133.3333... mm^2
      const expectedVol = ((2 / 3) * 20 * 10) * 10;
      const relErr = Math.abs(kernel.getVolume(nurbsBuilt!.shapeId) - expectedVol) / expectedVol;
      expect(relErr).toBeLessThan(1e-4);
    } finally {
      if (nurbsBuilt !== null) kernel.releaseShape(nurbsBuilt.shapeId);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  }, 30_000);

  it('replays Symmetric, TwoSides, ThroughAll, Taper, Join, Cut, Intersect, and Multi-Body NewBody ops', () => {
    // Design:
    // 1) Base block [0,20] x [0,20], Symmetric half-length=0.5 cm -> z in [-5, +5] (20x20x10 = 4000 mm^3)
    // 2) Join boss [0,10] x [0,10], TwoSides d1=0.8 cm (+8 mm), d2=0.6 cm (-6 mm) -> adds 10x10x3 on top + 10x10x1 on bottom = +400 mm^3 -> 4400 mm^3
    // 3) Cut through-all hole [12,18] x [12,18] -> removes 6x6x10 = -360 mm^3 -> 4040 mm^3
    // 4) NewBody separate block [30,40] x [0,10] x [0,5] -> +500 mm^3, bodyCount = 2 -> total 4540 mm^3
    const multiOpDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_base' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_base' },
        { index: 2, type: 'Sketch', entity: 'sk_boss' },
        { index: 3, type: 'ExtrudeFeature', entity: 'ext_boss' },
        { index: 4, type: 'Sketch', entity: 'sk_cut' },
        { index: 5, type: 'ExtrudeFeature', entity: 'ext_cut' },
        { index: 6, type: 'Sketch', entity: 'sk_second' },
        { index: 7, type: 'ExtrudeFeature', entity: 'ext_second' },
      ],
      entities: {
        sk_base: {
          type: 'Sketch',
          profiles: { p0: { loops: [makeRectLinesCm(0, 0, 2, 2)] } },
        },
        ext_base: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_base', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'SymmetricFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 0.5 } },
        },
        sk_boss: {
          type: 'Sketch',
          profiles: { p0: { loops: [makeRectLinesCm(0, 0, 1, 1)] } },
        },
        ext_boss: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_boss', profile: 'p0' }],
          operation: 'JoinFeatureOperation',
          extent_type: 'TwoSidesFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 0.8 } },
          extent_two: { type: 'DistanceExtentDefinition', distance: { value: 0.6 } },
        },
        sk_cut: {
          type: 'Sketch',
          transform: {
            origin: { x: 0, y: 0, z: -0.5 },
            x_axis: { x: 1, y: 0, z: 0 },
            y_axis: { x: 0, y: 1, z: 0 },
            z_axis: { x: 0, y: 0, z: 1 },
          },
          profiles: { p0: { loops: [makeRectLinesCm(1.2, 1.2, 1.8, 1.8)] } },
        },
        ext_cut: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_cut', profile: 'p0' }],
          operation: 'CutFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'ThroughAllExtentDefinition' },
        },
        sk_second: {
          type: 'Sketch',
          profiles: { p0: { loops: [makeRectLinesCm(3, 0, 4, 1)] } },
        },
        ext_second: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_second', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 0.5 } },
        },
      },
    };

    const translated = translateFusionGalleryDesign(multiOpDesign, { unitScaleToMm: 10 });
    expect(translated.ok).toBe(true);
    expect(translated.ops).toHaveLength(4);

    const built = workerMod.executeTranslatedFusionOps(kernel, translated.ops);
    expect(built).not.toBeNull();
    try {
      expect(kernel.isValidShape(built!.shapeId)).toBe(true);
      expect(built!.bodyCount).toBe(2);
      const expectedVol = 4540;
      const measuredVol = kernel.getVolume(built!.shapeId);
      expect(Math.abs(measuredVol - expectedVol) / expectedVol).toBeLessThanOrEqual(1e-6);
    } finally {
      if (built !== null) kernel.releaseShape(built.shapeId);
    }

    // Intersect + Taper test
    const intersectDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk1' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext1' },
        { index: 2, type: 'Sketch', entity: 'sk2' },
        { index: 3, type: 'ExtrudeFeature', entity: 'ext2' },
      ],
      entities: {
        sk1: { type: 'Sketch', profiles: { p0: { loops: [makeRectLinesCm(0, 0, 2, 2)] } } },
        ext1: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk1', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
        sk2: { type: 'Sketch', profiles: { p0: { loops: [makeRectLinesCm(1, 0, 3, 2)] } } },
        ext2: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk2', profile: 'p0' }],
          operation: 'IntersectFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
        },
      },
    };
    const intTrans = translateFusionGalleryDesign(intersectDesign, { unitScaleToMm: 10 });
    expect(intTrans.ok).toBe(true);
    const intBuilt = workerMod.executeTranslatedFusionOps(kernel, intTrans.ops);
    expect(intBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(intBuilt!.shapeId)).toBe(true);
      expect(kernel.getVolume(intBuilt!.shapeId)).toBeCloseTo(2000, 4); // [10,20]x[0,20]x[0,10]
    } finally {
      if (intBuilt !== null) kernel.releaseShape(intBuilt.shapeId);
    }

    // Tapered extrude (draftPrismShape)
    const taperDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_t' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_t' },
      ],
      entities: {
        sk_t: { type: 'Sketch', profiles: { p0: { loops: [makeRectLinesCm(-1, -1, 1, 1)] } } },
        ext_t: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_t', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: {
            type: 'DistanceExtentDefinition',
            distance: { value: 1.0 }, // 10 mm
            taper_angle: { value: 0.08 }, // ~4.58 deg
          },
        },
      },
    };
    const taperTrans = translateFusionGalleryDesign(taperDesign, { unitScaleToMm: 10 });
    expect(taperTrans.ok).toBe(true);
    const taperBuilt = workerMod.executeTranslatedFusionOps(kernel, taperTrans.ops);
    expect(taperBuilt).not.toBeNull();
    try {
      expect(kernel.isValidShape(taperBuilt!.shapeId)).toBe(true);
      // Positive Fusion taper_angle (+0.08 rad) flares outward along extrusion vector -> volume > untapered 4000 mm^3
      expect(kernel.getVolume(taperBuilt!.shapeId)).toBeGreaterThan(4050);
    } finally {
      if (taperBuilt !== null) kernel.releaseShape(taperBuilt.shapeId);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('proves F-02 real sequence/entities replay end-to-end and strictly bans silent self-comparison on unsupported/empty JSON', async () => {
    const cacheDir = createTempDir('sjcad-f02-real-replay-');
    const fusionDir = path.join(cacheDir, 'fusion360-gallery');
    mkdirSync(fusionDir, { recursive: true });

    // Create ground-truth STEP for a 20 x 10 x 5 mm box (1000 mm^3)
    const boxId = kernel.createBox({ width: 20, depth: 10, height: 5 });
    let boxStep = '';
    try {
      boxStep = kernel.exportStep(boxId, { schema: 'AP242' });
    } finally {
      kernel.releaseShape(boxId);
    }

    // 1. Real { sequence, entities } design MUST pass with replayed=true & volRel <= 1e-5
    const validDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_1' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_1' },
      ],
      entities: {
        sk_1: {
          type: 'Sketch',
          profiles: { p0: { loops: [makeRectLinesCm(0, 0, 2, 1)] } },
        },
        ext_1: {
          type: 'ExtrudeFeature',
          profiles: [{ sketch: 'sk_1', profile: 'p0' }],
          operation: 'NewBodyFeatureOperation',
          extent_type: 'OneSideFeatureExtentType',
          extent_one: { type: 'DistanceExtentDefinition', distance: { value: 0.5 } },
        },
      },
    };
    writeFileSync(path.join(fusionDir, 'design_real_01.step'), boxStep, 'utf8');
    writeFileSync(path.join(fusionDir, 'design_real_01.json'), JSON.stringify(validDesign), 'utf8');

    const passOutcome = await replayMod.replayFusion360Gallery({ cacheDir, kernel });
    expect(passOutcome.status).toBe('measured');
    expect(passOutcome.leakedHandles).toBe(0);
    expect(passOutcome.replayedCount).toBe(1);
    expect(passOutcome.result?.pass).toBe(true);
    expect(passOutcome.result?.value).toBe(100);
    expect(passOutcome.details[0]?.replayed).toBe(true);
    expect(passOutcome.details[0]?.volumeRelError).toBeLessThanOrEqual(1e-5);

    // 2. Trap: real Fusion JSON with an unsupported feature (FilletFeature) MUST fail honestly (NEVER self-compare!)
    const unsupportedDesign: FusionGalleryDesignJson = {
      sequence: [
        { index: 0, type: 'Sketch', entity: 'sk_1' },
        { index: 1, type: 'ExtrudeFeature', entity: 'ext_1' },
        { index: 2, type: 'FilletFeature', entity: 'fillet_1' },
      ],
      entities: {
        ...validDesign.entities,
        fillet_1: { type: 'FilletFeature' },
      },
    };
    const unsupportedTrans = translateFusionGalleryDesign(unsupportedDesign);
    expect(unsupportedTrans.ok).toBe(false);
    expect(unsupportedTrans.unsupportedReasons.some((r) => r.includes('FilletFeature'))).toBe(true);

    writeFileSync(path.join(fusionDir, 'design_unsupported_02.step'), boxStep, 'utf8');
    writeFileSync(
      path.join(fusionDir, 'design_unsupported_02.json'),
      JSON.stringify(unsupportedDesign),
      'utf8',
    );

    // 3. Trap: old loophole JSON with only expectedVolumeMm3 (no sequence/operations) MUST fail honestly!
    writeFileSync(path.join(fusionDir, 'design_loophole_03.step'), boxStep, 'utf8');
    writeFileSync(
      path.join(fusionDir, 'design_loophole_03.json'),
      JSON.stringify({ expectedVolumeMm3: 1000, expectedBodyCount: 1 }),
      'utf8',
    );

    // 4. Trap: STEP without companion JSON MUST fail honestly (never self-compare refVolume to refVolume)!
    writeFileSync(path.join(fusionDir, 'design_no_json_04.step'), boxStep, 'utf8');

    const mixedOutcome = await replayMod.replayFusion360Gallery({ cacheDir, kernel });
    expect(mixedOutcome.status).toBe('measured');
    expect(mixedOutcome.leakedHandles).toBe(0);
    expect(mixedOutcome.replayedCount).toBe(1); // ONLY design_real_01 actually replayed!
    expect(mixedOutcome.result?.passedTestCount).toBe(1);
    expect(mixedOutcome.result?.testCount).toBe(4);
    expect(mixedOutcome.result?.pass).toBe(false);
    expect(mixedOutcome.result?.value).toBe(25);

    const byFile = new Map(mixedOutcome.details.map((d) => [d.file, d]));
    expect(byFile.get('design_real_01.step')?.pass).toBe(true);
    expect(byFile.get('design_unsupported_02.step')?.pass).toBe(false);
    expect(byFile.get('design_unsupported_02.step')?.replayed).toBe(false);
    expect(byFile.get('design_unsupported_02.step')?.error).toContain('FilletFeature');
    expect(byFile.get('design_loophole_03.step')?.pass).toBe(false);
    expect(byFile.get('design_loophole_03.step')?.replayed).toBe(false);
    expect(byFile.get('design_no_json_04.step')?.pass).toBe(false);
    expect(byFile.get('design_no_json_04.step')?.replayed).toBe(false);

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
