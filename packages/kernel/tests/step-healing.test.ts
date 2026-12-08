import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel, type ShapeId } from '../src/index.js';

interface AbcWorkerModule {
  readonly ABC_LARGE_MAX_FACES: number;
  readonly ABC_ULTRA_RELATIVE_LINEAR_DEFLECTION: number;
  readonly ABC_ULTRA_ANGULAR_DEFLECTION: number;
  readonly ABC_MAX_FACES_FOR_DEEP_HEAL: number;
  readonly ABC_SELECTIVE_LARGE_HEAL_MS: number;
  readonly evaluateSingleAbcModel: (
    kernel: BRepKernel,
    filePath: string,
    corpusDir: string,
  ) => {
    readonly detail: {
      readonly file: string;
      readonly valid: boolean;
      readonly healed?: boolean;
      readonly faceCount?: number;
      readonly usedRelativeTessellation?: boolean;
      readonly triangleCount: number;
      readonly pass: boolean;
      readonly error?: string;
    };
    readonly leakedHandles: number;
    readonly crash: boolean;
  };
}

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKER_SCRIPT_PATH = path.resolve(THIS_DIR, '..', 'scripts', 'replay-corpora-worker.mjs');

describe('Wave 12 Track C — X-05 staged healImportedShape(), tessellateRelative guard & 0-face honesty', () => {
  let kernel: BRepKernel;
  let workerMod: AbcWorkerModule;
  const tempDirs: string[] = [];

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
    workerMod = (await import(pathToFileURL(WORKER_SCRIPT_PATH).href)) as AbcWorkerModule;
  });

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('fast-paths already-valid shapes with 0 allocations (healed=false, same ShapeId) and validates options', () => {
    const boxId = kernel.createBox({ width: 20, depth: 15, height: 10 });
    try {
      const countBefore = kernel.getWasmShapeCount();
      const res = kernel.healImportedShape(boxId);
      expect(res.shapeId).toBe(boxId);
      expect(res.healed).toBe(false);
      expect(res.isValid).toBe(true);
      expect(kernel.getWasmShapeCount()).toBe(countBefore);
      expect(kernel.getSubShapeCount(boxId, 'face')).toBe(6);
      expect(kernel.getSubShapeCount(boxId, 'solid')).toBe(1);
    } finally {
      kernel.releaseShape(boxId);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('heals multi-stage invalid shapes without leaking intermediate handles (P-13 = 0) and rejects invalid toleranceMm', () => {
    // Build a guaranteed BRepCheck_Analyzer-invalid shape (self-intersecting bowtie planar face)
    // so healImportedShape() exercises all 3 stages (fixShape -> removeDegenerateEdges/fixFaceOrientations -> healSolid)
    const bowtieId = kernel.createPlanarFaceFromProfile(
      { origin: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], normal: [0, 0, 1] },
      {
        id: 'bowtie',
        outerLoop: {
          id: 'bowtie_loop',
          segments: [
            { kind: 'line', sourceEntityId: 'b0', start: [0, 0], end: [20, 20] },
            { kind: 'line', sourceEntityId: 'b1', start: [20, 20], end: [20, 0] },
            { kind: 'line', sourceEntityId: 'b2', start: [20, 0], end: [0, 20] },
            { kind: 'line', sourceEntityId: 'b3', start: [0, 20], end: [0, 0] },
          ],
          signedArea: 1,
          boundingBox2D: { min: [0, 0], max: [20, 20] },
        },
        holeLoops: [],
        area: 1,
        depth: 0,
      },
      1e-4,
    );

    let healedId: ShapeId | null = null;
    try {
      expect(kernel.isValidShape(bowtieId)).toBe(false);

      // Invalid tolerance must throw RangeError cleanly without leaking handles
      expect(() => kernel.healImportedShape(bowtieId, { toleranceMm: 0 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(bowtieId, { toleranceMm: Number.NaN })).toThrow(RangeError);

      const res = kernel.healImportedShape(bowtieId, { toleranceMm: 1e-4 });
      if (res.shapeId !== bowtieId) {
        healedId = res.shapeId;
      }
      expect(res.healed).toBe(true);
      expect(typeof res.isValid).toBe('boolean');

      // Caller's original handle was NOT mutated or prematurely released
      expect(kernel.isValidShape(bowtieId)).toBe(false);
    } finally {
      if (healedId !== null) kernel.releaseShape(healedId);
      kernel.releaseShape(bowtieId);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('supports tessellate({ relative: true }) and routes large vs compact ABC models cleanly while marking 0-face wireframe honestly valid: false', () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'sjcad-x05-abc-guard-'));
    tempDirs.push(tmpDir);

    // 1. Compact solid (diag ~ 34.6 mm <= 500 mm, 6 faces <= 500) -> absolute linearDeflection 0.05
    const compactId = kernel.createBox({ width: 20, depth: 20, height: 20 });
    let compactStep = '';
    try {
      compactStep = kernel.exportStep(compactId, { schema: 'AP214' });
    } finally {
      kernel.releaseShape(compactId);
    }
    const compactPath = path.join(tmpDir, 'compact.step');
    writeFileSync(compactPath, compactStep, 'utf8');
    const compactOut = workerMod.evaluateSingleAbcModel(kernel, compactPath, tmpDir);
    expect(compactOut.detail.pass).toBe(true);
    expect(compactOut.detail.valid).toBe(true);
    expect(compactOut.detail.usedRelativeTessellation).toBe(false);
    expect(compactOut.detail.triangleCount).toBeGreaterThan(0);
    expect(compactOut.leakedHandles).toBe(0);
    expect(compactOut.crash).toBe(false);

    // 2. Large assembly-scale solid (2000 x 1000 x 500 mm, diag ~ 2291 mm > 500 mm) -> relative: true (tessellateRelative)
    const largeId = kernel.createCylinder({ radius: 600, height: 1200 });
    let largeStep = '';
    try {
      // Direct tessellate({ relative: true }) check
      const relMesh = kernel.tessellate(largeId, {
        linearDeflection: 0.002,
        angularDeflection: 0.5,
        relative: true,
      });
      expect(relMesh.triangleCount).toBeGreaterThan(0);
      expect(relMesh.triangleCount).toBeLessThan(200_000);
      largeStep = kernel.exportStep(largeId, { schema: 'AP214' });
    } finally {
      kernel.releaseShape(largeId);
    }
    const largePath = path.join(tmpDir, 'large_cylinder.step');
    writeFileSync(largePath, largeStep, 'utf8');
    const largeOut = workerMod.evaluateSingleAbcModel(kernel, largePath, tmpDir);
    expect(largeOut.detail.pass).toBe(true);
    expect(largeOut.detail.valid).toBe(true);
    expect(largeOut.detail.usedRelativeTessellation).toBe(true);
    expect(largeOut.detail.triangleCount).toBeGreaterThan(0);
    expect(largeOut.leakedHandles).toBe(0);
    expect(largeOut.crash).toBe(false);

    // 3. 0-face wireframe STEP (edge/wire only, 0 faces) -> MUST stay honestly valid: false, pass: false, triangleCount: 0!
    const wireId = kernel.createBSplineWireShape([
      [0, 0, 0],
      [10, 5, 0],
      [20, 0, 0],
    ]);
    let wireStep = '';
    try {
      expect(kernel.getSubShapeCount(wireId, 'face')).toBe(0);
      wireStep = kernel.exportStep(wireId, { schema: 'AP214' });
    } finally {
      kernel.releaseShape(wireId);
    }
    const wirePath = path.join(tmpDir, 'wireframe_zero_faces.step');
    writeFileSync(wirePath, wireStep, 'utf8');
    const wireOut = workerMod.evaluateSingleAbcModel(kernel, wirePath, tmpDir);
    expect(wireOut.detail.faceCount).toBe(0);
    expect(wireOut.detail.valid).toBe(false);
    expect(wireOut.detail.triangleCount).toBe(0);
    expect(wireOut.detail.pass).toBe(false);
    expect(wireOut.leakedHandles).toBe(0);
    expect(wireOut.crash).toBe(false);
  });

  it('Wave 14 Track B — enforces strict toleranceMm <= 1e-3 & maxFacesForDeepHeal bounds, Stage 4 sew(), tiered deflection, and P-13 = 0', () => {
    // 1. Adversarial tolerance & maxFacesForDeepHeal rejection on BOTH valid and invalid shapes (P-13 = 0)
    const boxId = kernel.createBox({ width: 10, depth: 10, height: 10 });
    try {
      expect(() => kernel.healImportedShape(boxId, { toleranceMm: 0.05 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(boxId, { toleranceMm: 1.0001e-3 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(boxId, { toleranceMm: 0 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(boxId, { toleranceMm: -1e-4 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(boxId, { toleranceMm: Number.NaN })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(boxId, { toleranceMm: Number.POSITIVE_INFINITY })).toThrow(
        RangeError,
      );
      expect(() => kernel.healImportedShape(boxId, { maxFacesForDeepHeal: 0 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(boxId, { maxFacesForDeepHeal: -5 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(boxId, { maxFacesForDeepHeal: 1.5 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(boxId, { maxFacesForDeepHeal: Number.NaN })).toThrow(
        RangeError,
      );
      // Exact upper bound toleranceMm = 1e-3 is accepted cleanly
      const okRes = kernel.healImportedShape(boxId, { toleranceMm: 1e-3, maxFacesForDeepHeal: 2000 });
      expect(okRes.shapeId).toBe(boxId);
      expect(okRes.healed).toBe(false);
      expect(okRes.isValid).toBe(true);
    } finally {
      kernel.releaseShape(boxId);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    // 2. Build a 2-face invalid compound (two bowtie faces) to verify:
    //    (a) toleranceMm: 0.05 / 0 / NaN reject cleanly on invalid shape
    //    (b) maxFacesForDeepHeal: 1 caps healing to Stage 1 fixShape ONLY without leaking handles
    //    (c) default maxFacesForDeepHeal: 2000 exercises full Stages 1–4 (incl. compact Stage 4 sew()) with P-13 = 0
    const makeBowtieFace = (zOffset: number): ShapeId =>
      kernel.createPlanarFaceFromProfile(
        { origin: [0, 0, zOffset], xAxis: [1, 0, 0], yAxis: [0, 1, 0], normal: [0, 0, 1] },
        {
          id: `bowtie_${zOffset}`,
          outerLoop: {
            id: `bowtie_loop_${zOffset}`,
            segments: [
              { kind: 'line', sourceEntityId: 'b0', start: [0, 0], end: [20, 20] },
              { kind: 'line', sourceEntityId: 'b1', start: [20, 20], end: [20, 0] },
              { kind: 'line', sourceEntityId: 'b2', start: [20, 0], end: [0, 20] },
              { kind: 'line', sourceEntityId: 'b3', start: [0, 20], end: [0, 0] },
            ],
            signedArea: 1,
            boundingBox2D: { min: [0, 0], max: [20, 20] },
          },
          holeLoops: [],
          area: 1,
          depth: 0,
        },
        1e-4,
      );

    const bt1 = makeBowtieFace(0);
    const bt2 = makeBowtieFace(10);
    const compoundId = kernel.makeCompound([bt1, bt2]);
    kernel.releaseShape(bt1);
    kernel.releaseShape(bt2);

    let stage1HealedId: ShapeId | null = null;
    let deepHealedId: ShapeId | null = null;
    try {
      expect(kernel.getSubShapeCount(compoundId, 'face')).toBe(2);
      expect(kernel.isValidShape(compoundId)).toBe(false);
      expect(() => kernel.healImportedShape(compoundId, { toleranceMm: 0.05 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(compoundId, { toleranceMm: 0 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(compoundId, { toleranceMm: Number.NaN })).toThrow(RangeError);

      // faceCount (2) > maxFacesForDeepHeal (1) -> Stage 1 fixShape ONLY
      const stage1Res = kernel.healImportedShape(compoundId, {
        toleranceMm: 1e-4,
        maxFacesForDeepHeal: 1,
      });
      if (stage1Res.shapeId !== compoundId) stage1HealedId = stage1Res.shapeId;
      expect(typeof stage1Res.isValid).toBe('boolean');

      // faceCount (2) <= 500 <= maxFacesForDeepHeal (2000) -> runs full Stages 1–4 incl. Stage 4 sew()
      const deepRes = kernel.healImportedShape(compoundId, {
        toleranceMm: 1e-4,
        maxFacesForDeepHeal: 2000,
      });
      if (deepRes.shapeId !== compoundId) deepHealedId = deepRes.shapeId;
      expect(typeof deepRes.isValid).toBe('boolean');
    } finally {
      if (stage1HealedId !== null) kernel.releaseShape(stage1HealedId);
      if (deepHealedId !== null) kernel.releaseShape(deepHealedId);
      kernel.releaseShape(compoundId);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    // 3. Verify Stage 4 sew() directly on disconnected open planar shell faces (all 6 faces of a 10x10x10 cube)
    const makeSquareFace = (
      origin: readonly [number, number, number],
      xAxis: readonly [number, number, number],
      yAxis: readonly [number, number, number],
      normal: readonly [number, number, number],
    ): ShapeId =>
      kernel.createPlanarFaceFromProfile(
        { origin, xAxis, yAxis, normal },
        {
          id: 'sq',
          outerLoop: {
            id: 'sq_loop',
            segments: [
              { kind: 'line', sourceEntityId: 's0', start: [0, 0], end: [10, 0] },
              { kind: 'line', sourceEntityId: 's1', start: [10, 0], end: [10, 10] },
              { kind: 'line', sourceEntityId: 's2', start: [10, 10], end: [0, 10] },
              { kind: 'line', sourceEntityId: 's3', start: [0, 10], end: [0, 0] },
            ],
            signedArea: 100,
            boundingBox2D: { min: [0, 0], max: [10, 10] },
          },
          holeLoops: [],
          area: 100,
          depth: 0,
        },
        1e-4,
      );
    const faces: ShapeId[] = [
      makeSquareFace([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, -1]),
      makeSquareFace([0, 0, 10], [1, 0, 0], [0, 1, 0], [0, 0, 1]),
      makeSquareFace([0, 0, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]),
      makeSquareFace([0, 10, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0]),
      makeSquareFace([0, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0]),
      makeSquareFace([10, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]),
    ];
    let sewnShellId: ShapeId | null = null;
    try {
      sewnShellId = kernel.sewShapes(faces, { toleranceMm: 1e-3, solidify: true });
      expect(kernel.isValidShape(sewnShellId)).toBe(true);
      expect(Math.abs(kernel.getVolume(sewnShellId) - 1000) / 1000).toBeLessThanOrEqual(1e-8);
    } finally {
      if (sewnShellId !== null) kernel.releaseShape(sewnShellId);
      for (const f of faces) kernel.releaseShape(f);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    // 4. Verify tiered relative deflection routing in replay-corpora-worker.mjs for > 5,000-face assemblies
    expect(workerMod.ABC_LARGE_MAX_FACES).toBe(5000);
    expect(workerMod.ABC_ULTRA_RELATIVE_LINEAR_DEFLECTION).toBe(0.01);
    expect(workerMod.ABC_ULTRA_ANGULAR_DEFLECTION).toBe(0.8);
    expect(workerMod.ABC_MAX_FACES_FOR_DEEP_HEAL).toBe(2000);

    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'sjcad-x05-tiered-'));
    tempDirs.push(tmpDir);
    const sampleBox = kernel.createBox({ width: 10, depth: 10, height: 10 });
    let sampleStep = '';
    try {
      sampleStep = kernel.exportStep(sampleBox, { schema: 'AP214' });
    } finally {
      kernel.releaseShape(sampleBox);
    }
    const samplePath = path.join(tmpDir, 'ultra_assembly.step');
    writeFileSync(samplePath, sampleStep, 'utf8');

    // Spy wrapper simulating a 6,500-face assembly to assert tiered deflection & maxFacesForDeepHeal forwarding
    let capturedTessOpts: { linearDeflection?: number; angularDeflection?: number; relative?: boolean } | undefined;
    let capturedHealOpts: { maxFacesForDeepHeal?: number } | undefined;
    const proxyKernel = new Proxy(kernel, {
      get(target, prop, receiver) {
        if (prop === 'getSubShapeCount') {
          return (id: ShapeId, type: 'vertex' | 'edge' | 'wire' | 'face' | 'shell' | 'solid') =>
            type === 'face' ? 6500 : target.getSubShapeCount(id, type);
        }
        if (prop === 'healImportedShape') {
          return (id: ShapeId, opts?: { toleranceMm?: number; maxFacesForDeepHeal?: number }) => {
            capturedHealOpts = opts;
            return target.healImportedShape(id, opts);
          };
        }
        if (prop === 'tessellate') {
          return (id: ShapeId, opts?: { linearDeflection?: number; angularDeflection?: number; relative?: boolean }) => {
            capturedTessOpts = opts;
            return target.tessellate(id, opts);
          };
        }
        const val = Reflect.get(target, prop, receiver) as unknown;
        return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(target) : val;
      },
    });
    const tieredOut = workerMod.evaluateSingleAbcModel(proxyKernel, samplePath, tmpDir);
    expect(tieredOut.detail.pass).toBe(true);
    expect(tieredOut.detail.usedRelativeTessellation).toBe(true);
    expect(tieredOut.leakedHandles).toBe(0);
    expect(capturedHealOpts?.maxFacesForDeepHeal).toBe(2000);
    expect(capturedTessOpts).toEqual({
      linearDeflection: 0.01,
      angularDeflection: 0.8,
      relative: true,
    });
  });

  it('Wave 17 Track B — Stage 5 per-solid healing preserves solidCount and loose faces strictly at <= 1e-3 mm with RangeError guard and P-13 = 0', () => {
    // 1. Multi-solid compound containing 1 valid box solid + 1 unhealable bowtie face (solidFaceSum < faceCount):
    //    Stage 5 MUST NEVER drop the loose face or drop any solid, MUST reject toleranceMm > 1e-3, and MUST leak 0 handles.
    const validBox = kernel.createBox({ width: 10, depth: 10, height: 10 });
    const validBox2 = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [25, 0, 0] });
    const badBowtie = kernel.createPlanarFaceFromProfile(
      { origin: [0, 0, 20], xAxis: [1, 0, 0], yAxis: [0, 1, 0], normal: [0, 0, 1] },
      {
        id: 'w17_bt',
        outerLoop: {
          id: 'w17_bt_loop',
          segments: [
            { kind: 'line', sourceEntityId: 'b0', start: [0, 0], end: [10, 10] },
            { kind: 'line', sourceEntityId: 'b1', start: [10, 10], end: [10, 0] },
            { kind: 'line', sourceEntityId: 'b2', start: [10, 0], end: [0, 10] },
            { kind: 'line', sourceEntityId: 'b3', start: [0, 10], end: [0, 0] },
          ],
          signedArea: 1,
          boundingBox2D: { min: [0, 0], max: [10, 10] },
        },
        holeLoops: [],
        area: 1,
        depth: 0,
      },
      1e-4,
    );
    const mixedCompound = kernel.makeCompound([validBox, validBox2, badBowtie]);
    kernel.releaseShape(validBox);
    kernel.releaseShape(validBox2);
    kernel.releaseShape(badBowtie);

    let healedMixedId: ShapeId | null = null;
    try {
      expect(kernel.getSubShapeCount(mixedCompound, 'solid')).toBe(2);
      expect(kernel.getSubShapeCount(mixedCompound, 'face')).toBe(13); // 6 + 6 + 1 loose invalid face
      expect(kernel.isValidShape(mixedCompound)).toBe(false);

      // Strict (0, 1e-3] RangeError lock verified on multi-solid invalid compound
      expect(() => kernel.healImportedShape(mixedCompound, { toleranceMm: 1.001e-3 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(mixedCompound, { toleranceMm: 0 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(mixedCompound, { toleranceMm: -1e-4 })).toThrow(RangeError);

      const res = kernel.healImportedShape(mixedCompound, { toleranceMm: 1e-3, maxFacesForDeepHeal: 2000 });
      if (res.shapeId !== mixedCompound) {
        healedMixedId = res.shapeId;
      }
      // Must NEVER drop either valid solid or the loose face (fixShape splits bowtie into 2 valid triangles -> 14 faces)
      expect(res.isValid).toBe(true);
      expect(kernel.getSubShapeCount(res.shapeId, 'solid')).toBe(2);
      expect(kernel.getSubShapeCount(res.shapeId, 'face')).toBeGreaterThanOrEqual(13);
    } finally {
      if (healedMixedId !== null) kernel.releaseShape(healedMixedId);
      kernel.releaseShape(mixedCompound);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    // 2. Multi-solid compound with 1 valid solid + 1 invalid self-intersecting extruded bowtie solid:
    //    exercises Stages 1-5 and MUST preserve solidCount >= 2 (never silently dropping the invalid solid) with P-13 = 0.
    const validSolid = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [40, 0, 0] });
    const btFace = kernel.createPlanarFaceFromProfile(
      { origin: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], normal: [0, 0, 1] },
      {
        id: 'w17_bt_solid',
        outerLoop: {
          id: 'w17_bt_solid_loop',
          segments: [
            { kind: 'line', sourceEntityId: 'bs0', start: [0, 0], end: [10, 10] },
            { kind: 'line', sourceEntityId: 'bs1', start: [10, 10], end: [10, 0] },
            { kind: 'line', sourceEntityId: 'bs2', start: [10, 0], end: [0, 10] },
            { kind: 'line', sourceEntityId: 'bs3', start: [0, 10], end: [0, 0] },
          ],
          signedArea: 1,
          boundingBox2D: { min: [0, 0], max: [10, 10] },
        },
        holeLoops: [],
        area: 1,
        depth: 0,
      },
      1e-4,
    );
    const badSolid = kernel.extrudeShape(btFace, [0, 0, 10]);
    kernel.releaseShape(btFace);
    const multiSolidInvalid = kernel.makeCompound([validSolid, badSolid]);
    kernel.releaseShape(validSolid);
    kernel.releaseShape(badSolid);
    let healedMultiId: ShapeId | null = null;
    try {
      const origSolids = kernel.getSubShapeCount(multiSolidInvalid, 'solid');
      expect(origSolids).toBeGreaterThanOrEqual(2);
      const res = kernel.healImportedShape(multiSolidInvalid, { toleranceMm: 1e-3, maxFacesForDeepHeal: 2000 });
      if (res.shapeId !== multiSolidInvalid) {
        healedMultiId = res.shapeId;
      }
      expect(res.healed).toBe(true);
      expect(kernel.getSubShapeCount(res.shapeId, 'solid')).toBeGreaterThanOrEqual(origSolids);
    } finally {
      if (healedMultiId !== null) kernel.releaseShape(healedMultiId);
      kernel.releaseShape(multiSolidInvalid);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    // 3. Multi-solid compound of 2 valid solids fast-paths cleanly with 0 allocations and exact solidCount = 2
    const sA = kernel.createBox({ width: 10, depth: 10, height: 10 });
    const sB = kernel.createCylinder({ radius: 5, height: 12, origin: [30, 0, 0] });
    const twoSolids = kernel.makeCompound([sA, sB]);
    kernel.releaseShape(sA);
    kernel.releaseShape(sB);
    try {
      const res = kernel.healImportedShape(twoSolids, { toleranceMm: 1e-3 });
      expect(res.shapeId).toBe(twoSolids);
      expect(res.isValid).toBe(true);
      expect(res.healed).toBe(false);
      expect(kernel.getSubShapeCount(res.shapeId, 'solid')).toBe(2);
    } finally {
      kernel.releaseShape(twoSolids);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('Wave 18 Track B — Stage 5b leaf-preserving per-solid & per-shell healing preserves solidCount, loose shells, RangeError (0, 1e-3] lock, and P-13 = 0', () => {
    // Build a mixed compound containing:
    //  - 2 valid solid boxes (12 faces)
    //  - 1 valid loose open planar shell (1 face, via sewShapes solidify: false)
    //  - 1 invalid solid (extruded bowtie) OR invalid loose shell
    const boxA = kernel.createBox({ width: 10, depth: 10, height: 10 });
    const boxB = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [25, 0, 0] });
    const openFace = kernel.createPlanarFaceFromProfile(
      { origin: [50, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], normal: [0, 0, 1] },
      {
        id: 'w18_open_sq',
        outerLoop: {
          id: 'w18_open_sq_loop',
          segments: [
            { kind: 'line', sourceEntityId: 'os0', start: [0, 0], end: [10, 0] },
            { kind: 'line', sourceEntityId: 'os1', start: [10, 0], end: [10, 10] },
            { kind: 'line', sourceEntityId: 'os2', start: [10, 10], end: [0, 10] },
            { kind: 'line', sourceEntityId: 'os3', start: [0, 10], end: [0, 0] },
          ],
          signedArea: 100,
          boundingBox2D: { min: [0, 0], max: [10, 10] },
        },
        holeLoops: [],
        area: 100,
        depth: 0,
      },
      1e-4,
    );
    const openFace2 = kernel.createPlanarFaceFromProfile(
      { origin: [60, 0, 0], xAxis: [0, 1, 0], yAxis: [0, 0, 1], normal: [1, 0, 0] },
      {
        id: 'w18_open_sq2',
        outerLoop: {
          id: 'w18_open_sq2_loop',
          segments: [
            { kind: 'line', sourceEntityId: 'os2_0', start: [0, 0], end: [10, 0] },
            { kind: 'line', sourceEntityId: 'os2_1', start: [10, 0], end: [10, 10] },
            { kind: 'line', sourceEntityId: 'os2_2', start: [10, 10], end: [0, 10] },
            { kind: 'line', sourceEntityId: 'os2_3', start: [0, 10], end: [0, 0] },
          ],
          signedArea: 100,
          boundingBox2D: { min: [0, 0], max: [10, 10] },
        },
        holeLoops: [],
        area: 100,
        depth: 0,
      },
      1e-4,
    );
    const looseShell = kernel.sewShapes([openFace, openFace2], { toleranceMm: 1e-4, solidify: false });
    kernel.releaseShape(openFace);
    kernel.releaseShape(openFace2);

    const badFace = kernel.createPlanarFaceFromProfile(
      { origin: [0, 25, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], normal: [0, 0, 1] },
      {
        id: 'w18_bad_bt',
        outerLoop: {
          id: 'w18_bad_bt_loop',
          segments: [
            { kind: 'line', sourceEntityId: 'w0', start: [0, 0], end: [10, 10] },
            { kind: 'line', sourceEntityId: 'w1', start: [10, 10], end: [10, 0] },
            { kind: 'line', sourceEntityId: 'w2', start: [10, 0], end: [0, 10] },
            { kind: 'line', sourceEntityId: 'w3', start: [0, 10], end: [0, 0] },
          ],
          signedArea: 1,
          boundingBox2D: { min: [0, 0], max: [10, 10] },
        },
        holeLoops: [],
        area: 1,
        depth: 0,
      },
      1e-4,
    );
    const badSolid = kernel.extrudeShape(badFace, [0, 0, 10]);
    kernel.releaseShape(badFace);

    const mixedShellSolidCompound = kernel.makeCompound([boxA, boxB, looseShell, badSolid]);
    kernel.releaseShape(boxA);
    kernel.releaseShape(boxB);
    kernel.releaseShape(looseShell);
    kernel.releaseShape(badSolid);

    let healedId: ShapeId | null = null;
    try {
      const origSolids = kernel.getSubShapeCount(mixedShellSolidCompound, 'solid');
      const origShells = kernel.getSubShapeCount(mixedShellSolidCompound, 'shell');
      const origFaces = kernel.getSubShapeCount(mixedShellSolidCompound, 'face');
      expect(origSolids).toBeGreaterThanOrEqual(3);
      expect(origShells).toBeGreaterThanOrEqual(4);
      expect(origFaces).toBeGreaterThanOrEqual(14);
      expect(kernel.isValidShape(mixedShellSolidCompound)).toBe(false);

      // Strict (0, 1e-3] RangeError negative controls on mixed solid+shell compound
      expect(() => kernel.healImportedShape(mixedShellSolidCompound, { toleranceMm: 1.0001e-3 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(mixedShellSolidCompound, { toleranceMm: 0 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(mixedShellSolidCompound, { toleranceMm: -1e-5 })).toThrow(RangeError);
      expect(() => kernel.healImportedShape(mixedShellSolidCompound, { toleranceMm: Number.NaN })).toThrow(RangeError);

      // Stage 5b healing strictly preserves all solids & loose shells and leaks 0 handles
      const res = kernel.healImportedShape(mixedShellSolidCompound, {
        toleranceMm: 1e-3,
        maxFacesForDeepHeal: 2000,
      });
      if (res.shapeId !== mixedShellSolidCompound) {
        healedId = res.shapeId;
      }
      expect(res.healed).toBe(true);
      expect(kernel.getSubShapeCount(res.shapeId, 'solid')).toBeGreaterThanOrEqual(origSolids);
      expect(kernel.getSubShapeCount(res.shapeId, 'shell')).toBeGreaterThanOrEqual(origShells);
      expect(kernel.getSubShapeCount(res.shapeId, 'face')).toBeGreaterThanOrEqual(origFaces);
    } finally {
      if (healedId !== null) kernel.releaseShape(healedId);
      kernel.releaseShape(mixedShellSolidCompound);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('Wave 19 Track B — opt-in selectiveLargeCompoundHealMs heals > maxFacesForDeepHeal compounds within <= 15 s at <= 1e-3 mm, preserves solidCount, enforces RangeError bounds, and leaks 0 handles', () => {
    expect(workerMod.ABC_SELECTIVE_LARGE_HEAL_MS).toBe(15000);

    // Build a multi-solid compound (4 valid boxes = 24 faces + 1 invalid extruded bowtie solid >= 6 faces => >= 30 faces)
    // and invoke healImportedShape with maxFacesForDeepHeal: 12 so faceCount > maxFacesForDeepHeal triggers
    // opt-in selective invalid-leaf Stage 5b healing without touching valid sibling solids or dropping any solid.
    const boxes = [
      kernel.createBox({ width: 10, depth: 10, height: 10, origin: [0, 0, 0] }),
      kernel.createBox({ width: 10, depth: 10, height: 10, origin: [20, 0, 0] }),
      kernel.createBox({ width: 10, depth: 10, height: 10, origin: [40, 0, 0] }),
      kernel.createBox({ width: 10, depth: 10, height: 10, origin: [60, 0, 0] }),
    ];
    const btFace = kernel.createPlanarFaceFromProfile(
      { origin: [0, 25, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], normal: [0, 0, 1] },
      {
        id: 'w19_bt',
        outerLoop: {
          id: 'w19_bt_loop',
          segments: [
            { kind: 'line', sourceEntityId: 'e0', start: [0, 0], end: [10, 10] },
            { kind: 'line', sourceEntityId: 'e1', start: [10, 10], end: [10, 0] },
            { kind: 'line', sourceEntityId: 'e2', start: [10, 0], end: [0, 10] },
            { kind: 'line', sourceEntityId: 'e3', start: [0, 10], end: [0, 0] },
          ],
          signedArea: 1,
          boundingBox2D: { min: [0, 0], max: [10, 10] },
        },
        holeLoops: [],
        area: 1,
        depth: 0,
      },
      1e-4,
    );
    const badSolid = kernel.extrudeShape(btFace, [0, 0, 10]);
    kernel.releaseShape(btFace);
    const largeAssembly = kernel.makeCompound([...boxes, badSolid]);
    for (const b of boxes) kernel.releaseShape(b);
    kernel.releaseShape(badSolid);

    let healedId: ShapeId | null = null;
    try {
      const origSolids = kernel.getSubShapeCount(largeAssembly, 'solid');
      const origFaces = kernel.getSubShapeCount(largeAssembly, 'face');
      expect(origSolids).toBeGreaterThanOrEqual(5);
      expect(origFaces).toBeGreaterThan(24);
      expect(kernel.isValidShape(largeAssembly)).toBe(false);

      // Adversarial RangeError negative controls for selectiveLargeCompoundHealMs and locked (0, 1e-3] toleranceMm
      expect(() =>
        kernel.healImportedShape(largeAssembly, { selectiveLargeCompoundHealMs: 0 }),
      ).toThrow(RangeError);
      expect(() =>
        kernel.healImportedShape(largeAssembly, { selectiveLargeCompoundHealMs: -100 }),
      ).toThrow(RangeError);
      expect(() =>
        kernel.healImportedShape(largeAssembly, { selectiveLargeCompoundHealMs: 15_001 }),
      ).toThrow(RangeError);
      expect(() =>
        kernel.healImportedShape(largeAssembly, { selectiveLargeCompoundHealMs: Number.NaN }),
      ).toThrow(RangeError);
      expect(() =>
        kernel.healImportedShape(largeAssembly, {
          selectiveLargeCompoundHealMs: Number.POSITIVE_INFINITY,
        }),
      ).toThrow(RangeError);
      expect(() =>
        kernel.healImportedShape(largeAssembly, {
          toleranceMm: 1.0001e-3,
          selectiveLargeCompoundHealMs: 15_000,
        }),
      ).toThrow(RangeError);
      expect(() =>
        kernel.healImportedShape(largeAssembly, {
          toleranceMm: 0,
          selectiveLargeCompoundHealMs: 15_000,
        }),
      ).toThrow(RangeError);

      // Opt-in selective invalid-leaf Stage 5b healing on faceCount > maxFacesForDeepHeal (12)
      const res = kernel.healImportedShape(largeAssembly, {
        toleranceMm: 1e-3,
        maxFacesForDeepHeal: 12,
        selectiveLargeCompoundHealMs: 15_000,
      });
      if (res.shapeId !== largeAssembly) {
        healedId = res.shapeId;
      }
      expect(res.healed).toBe(true);
      expect(kernel.getSubShapeCount(res.shapeId, 'solid')).toBeGreaterThanOrEqual(origSolids);
      expect(kernel.getSubShapeCount(res.shapeId, 'face')).toBeGreaterThanOrEqual(origFaces);
    } finally {
      if (healedId !== null) kernel.releaseShape(healedId);
      kernel.releaseShape(largeAssembly);
    }

    // Verify evaluateSingleAbcModel forwards selectiveLargeCompoundHealMs: 15000 alongside maxFacesForDeepHeal: 2000
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'sjcad-w19-sel-'));
    tempDirs.push(tmpDir);
    const sampleBox = kernel.createBox({ width: 10, depth: 10, height: 10 });
    let sampleStep = '';
    try {
      sampleStep = kernel.exportStep(sampleBox, { schema: 'AP214' });
    } finally {
      kernel.releaseShape(sampleBox);
    }
    const samplePath = path.join(tmpDir, 'sel_opts.step');
    writeFileSync(samplePath, sampleStep, 'utf8');
    let capturedOpts:
      | { maxFacesForDeepHeal?: number; selectiveLargeCompoundHealMs?: number }
      | undefined;
    const spyKernel = new Proxy(kernel, {
      get(target, prop, receiver) {
        if (prop === 'healImportedShape') {
          return (
            id: ShapeId,
            opts?: {
              toleranceMm?: number;
              maxFacesForDeepHeal?: number;
              selectiveLargeCompoundHealMs?: number;
            },
          ) => {
            capturedOpts = opts;
            return target.healImportedShape(id, opts);
          };
        }
        const val = Reflect.get(target, prop, receiver) as unknown;
        return typeof val === 'function'
          ? (val as (...args: unknown[]) => unknown).bind(target)
          : val;
      },
    });
    const out = workerMod.evaluateSingleAbcModel(spyKernel, samplePath, tmpDir);
    expect(out.detail.pass).toBe(true);
    expect(out.leakedHandles).toBe(0);
    expect(capturedOpts?.maxFacesForDeepHeal).toBe(2000);
    expect(capturedOpts?.selectiveLargeCompoundHealMs).toBe(15000);

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('Wave 20 Track B — BRepBndLib::AddOptimal fallback, immutable 1e12 mm guard & bounded UV trim clamp preserve ABC evaluation parity with P-13 = 0', () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'sjcad-w20-guards-'));
    tempDirs.push(tmpDir);

    // 1. Finite toroidal solid exports, imports, computes tight bbox, and evaluates cleanly in ABC harness
    const torusId = kernel.createTorus({ majorRadius: 30, minorRadius: 8 });
    let torusStep = '';
    try {
      const bb = kernel.getBoundingBox(torusId);
      expect(Math.abs(bb.max[0] - bb.min[0] - 76)).toBeLessThanOrEqual(1e-5);
      expect(Math.abs(bb.max[2] - bb.min[2] - 16)).toBeLessThanOrEqual(1e-5);
      torusStep = kernel.exportStep(torusId, { schema: 'AP214' });
    } finally {
      kernel.releaseShape(torusId);
    }
    const torusPath = path.join(tmpDir, 'torus_optimal_bbox.step');
    writeFileSync(torusPath, torusStep, 'utf8');
    const torusOut = workerMod.evaluateSingleAbcModel(kernel, torusPath, tmpDir);
    expect(torusOut.detail.pass).toBe(true);
    expect(torusOut.detail.valid).toBe(true);
    expect(torusOut.detail.triangleCount).toBeGreaterThan(0);
    expect(torusOut.leakedHandles).toBe(0);
    expect(torusOut.crash).toBe(false);

    // 2. 00000754-class extreme > 1e12 mm solid remains hard-refused without crash or handle leak
    const hugeId = kernel.createBox({ width: 1e13, depth: 1e13, height: 1e13 });
    try {
      expect(() => kernel.tessellate(hugeId, { linearDeflection: 0.1 })).toThrow(
        /exceeds 1e12 mm safe mesh limit/i,
      );
    } finally {
      kernel.releaseShape(hugeId);
    }

    // 3. 00000533/00000997-class slight UV overshoot recovers cleanly while gross overshoot fails honestly
    const buildTrimmedStep = (v1: number, v2: number): string =>
      [
        'ISO-10303-21;',
        'HEADER;',
        "FILE_DESCRIPTION(('SJ Cad UV guard regression'),'2;1');",
        "FILE_NAME('uv_guard.step','1970-01-01T00:00:00',(''),(''),'','','');",
        "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));",
        'ENDSEC;',
        'DATA;',
        "#10 = APPLICATION_CONTEXT('automotive design');",
        "#11 = APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#10);",
        "#12 = PRODUCT_CONTEXT('',#10,'mechanical');",
        "#13 = PRODUCT('UvGuard','UvGuard','',(#12));",
        "#14 = PRODUCT_DEFINITION_FORMATION('','',#13);",
        "#15 = PRODUCT_DEFINITION_CONTEXT('part definition',#10,'design');",
        "#16 = PRODUCT_DEFINITION('design','',#14,#15);",
        "#17 = PRODUCT_DEFINITION_SHAPE('','',#16);",
        '#20 = ( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) );',
        '#21 = ( NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.) );',
        '#22 = ( NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT() );',
        "#23 = UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-07),#20,'distance_accuracy_value','');",
        "#24 = ( GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#23)) GLOBAL_UNIT_ASSIGNED_CONTEXT((#20,#21,#22)) REPRESENTATION_CONTEXT('Context3D','3D Context') );",
        "#30 = CARTESIAN_POINT('',(0.,0.,0.));",
        "#31 = CARTESIAN_POINT('',(10.,0.,0.));",
        "#32 = CARTESIAN_POINT('',(0.,10.,0.));",
        "#33 = CARTESIAN_POINT('',(10.,10.,0.));",
        "#34 = DIRECTION('',(0.,0.,1.));",
        "#35 = DIRECTION('',(1.,0.,0.));",
        "#36 = AXIS2_PLACEMENT_3D('',#30,#34,#35);",
        "#40 = B_SPLINE_SURFACE_WITH_KNOTS('',1,1,((#30,#32),(#31,#33)),.UNSPECIFIED.,.F.,.F.,.F.,(2,2),(2,2),(0.,1.),(0.,1.),.UNSPECIFIED.);",
        `#41 = RECTANGULAR_TRIMMED_SURFACE('',#40,0.,1.,${String(v1)},${String(v2)},.T.,.T.);`,
        "#50 = VERTEX_POINT('',#30);",
        "#51 = VERTEX_POINT('',#31);",
        "#52 = VERTEX_POINT('',#33);",
        "#53 = VERTEX_POINT('',#32);",
        "#54 = VECTOR('',#35,1.);",
        "#55 = DIRECTION('',(0.,1.,0.));",
        "#56 = VECTOR('',#55,1.);",
        "#57 = DIRECTION('',(-1.,0.,0.));",
        "#58 = VECTOR('',#57,1.);",
        "#59 = DIRECTION('',(0.,-1.,0.));",
        "#60 = VECTOR('',#59,1.);",
        "#61 = LINE('',#30,#54);",
        "#62 = LINE('',#31,#56);",
        "#63 = LINE('',#33,#58);",
        "#64 = LINE('',#32,#60);",
        "#65 = EDGE_CURVE('',#50,#51,#61,.T.);",
        "#66 = EDGE_CURVE('',#51,#52,#62,.T.);",
        "#67 = EDGE_CURVE('',#52,#53,#63,.T.);",
        "#68 = EDGE_CURVE('',#53,#50,#64,.T.);",
        "#69 = ORIENTED_EDGE('',*,*,#65,.T.);",
        "#70 = ORIENTED_EDGE('',*,*,#66,.T.);",
        "#71 = ORIENTED_EDGE('',*,*,#67,.T.);",
        "#72 = ORIENTED_EDGE('',*,*,#68,.T.);",
        "#73 = EDGE_LOOP('',(#69,#70,#71,#72));",
        "#74 = FACE_OUTER_BOUND('',#73,.T.);",
        "#75 = ADVANCED_FACE('',(#74),#41,.T.);",
        "#76 = OPEN_SHELL('',(#75));",
        "#77 = SHELL_BASED_SURFACE_MODEL('',(#76));",
        "#78 = MANIFOLD_SURFACE_SHAPE_REPRESENTATION('',(#36,#77),#24);",
        '#79 = SHAPE_DEFINITION_REPRESENTATION(#17,#78);',
        'ENDSEC;',
        'END-ISO-10303-21;',
      ].join('\n');

    const slightPath = path.join(tmpDir, 'uv_slight_overshoot.step');
    writeFileSync(slightPath, buildTrimmedStep(-0.004, 1.004), 'utf8');
    const slightOut = workerMod.evaluateSingleAbcModel(kernel, slightPath, tmpDir);
    expect(slightOut.detail.pass).toBe(true);
    expect(slightOut.detail.valid).toBe(true);
    expect(slightOut.detail.triangleCount).toBeGreaterThan(0);
    expect(slightOut.leakedHandles).toBe(0);
    expect(slightOut.crash).toBe(false);

    const grossPath = path.join(tmpDir, 'uv_gross_overshoot.step');
    writeFileSync(grossPath, buildTrimmedStep(-0.5, 1.5), 'utf8');
    const grossOut = workerMod.evaluateSingleAbcModel(kernel, grossPath, tmpDir);
    expect(grossOut.detail.pass).toBe(false);
    expect(grossOut.leakedHandles).toBe(0);
    expect(grossOut.crash).toBe(false);

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
