import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel, type ShapeId } from '../src/index.js';

interface AbcWorkerModule {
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
});
