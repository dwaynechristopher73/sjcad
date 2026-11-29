import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel, type TessellatedMesh } from '../src/index.js';

function computeSignedMeshVolume(mesh: TessellatedMesh): number {
  const { positions, indices } = mesh;
  let volume6 = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i]!;
    const ib = indices[i + 1]!;
    const ic = indices[i + 2]!;

    const ax = positions[ia * 3]!;
    const ay = positions[ia * 3 + 1]!;
    const az = positions[ia * 3 + 2]!;

    const bx = positions[ib * 3]!;
    const by = positions[ib * 3 + 1]!;
    const bz = positions[ib * 3 + 2]!;

    const cx = positions[ic * 3]!;
    const cy = positions[ic * 3 + 1]!;
    const cz = positions[ic * 3 + 2]!;

    const crossX = by * cz - bz * cy;
    const crossY = bz * cx - bx * cz;
    const crossZ = bx * cy - by * cx;

    volume6 += ax * crossX + ay * crossY + az * crossZ;
  }
  return volume6 / 6;
}

function assertValidStandaloneMesh(mesh: TessellatedMesh): void {
  expect(mesh.positions).toBeInstanceOf(Float32Array);
  expect(mesh.normals).toBeInstanceOf(Float32Array);
  expect(mesh.indices).toBeInstanceOf(Uint32Array);

  expect(mesh.positions.length).toBeGreaterThan(0);
  expect(mesh.positions.length % 3).toBe(0);
  expect(mesh.normals.length).toBe(mesh.positions.length);
  expect(mesh.indices.length % 3).toBe(0);

  expect(mesh.vertexCount).toBe(mesh.positions.length / 3);
  expect(mesh.triangleCount).toBe(mesh.indices.length / 3);

  // Verify standalone buffers suitable for zero-copy Worker transfer.
  expect(mesh.positions.byteOffset).toBe(0);
  expect(mesh.positions.buffer.byteLength).toBe(mesh.positions.byteLength);
  expect(mesh.normals.byteOffset).toBe(0);
  expect(mesh.normals.buffer.byteLength).toBe(mesh.normals.byteLength);
  expect(mesh.indices.byteOffset).toBe(0);
  expect(mesh.indices.buffer.byteLength).toBe(mesh.indices.byteLength);
  expect(mesh.positions.buffer).not.toBe(mesh.normals.buffer);
  expect(mesh.positions.buffer).not.toBe(mesh.indices.buffer);

  for (let i = 0; i < mesh.vertexCount; i++) {
    expect(Number.isFinite(mesh.positions[i * 3]!)).toBe(true);
    expect(Number.isFinite(mesh.positions[i * 3 + 1]!)).toBe(true);
    expect(Number.isFinite(mesh.positions[i * 3 + 2]!)).toBe(true);

    const nx = mesh.normals[i * 3]!;
    const ny = mesh.normals[i * 3 + 1]!;
    const nz = mesh.normals[i * 3 + 2]!;
    expect(Math.abs(Math.hypot(nx, ny, nz) - 1)).toBeLessThan(1e-3);
  }

  for (let i = 0; i < mesh.indices.length; i++) {
    const idx = mesh.indices[i]!;
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(idx).toBeLessThan(mesh.vertexCount);
  }
}

function assertValidStepDocument(step: string): void {
  expect(step.trimStart().startsWith('ISO-10303-21;')).toBe(true);
  expect(step).toContain('HEADER;');
  expect(step).toContain('DATA;');
  expect(step).toContain('ENDSEC;');
  expect(step.trimEnd().endsWith('END-ISO-10303-21;')).toBe(true);
  expect(step).toMatch(/MANIFOLD_SOLID_BREP|CLOSED_SHELL/);
}

describe('BRepKernel parametric primitives (Box, Cylinder, Sphere) & STEP export', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('creates a parametric 20x30x40 Z-up box with exact analytical volume, bbox, mesh, and STEP', () => {
    const shapeId = kernel.createBox({ width: 20, depth: 30, height: 40 });
    try {
      const volume = kernel.getVolume(shapeId);
      expect(Math.abs(volume - 24_000)).toBeLessThan(1e-6);

      const bbox = kernel.getBoundingBox(shapeId);
      expect(Math.abs(bbox.min[0] - 0)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.min[1] - 0)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.min[2] - 0)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.max[0] - 20)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.max[1] - 30)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.max[2] - 40)).toBeLessThan(1e-6);

      const mesh = kernel.tessellate(shapeId, { linearDeflection: 0.1, angularDeflection: 0.5 });
      assertValidStandaloneMesh(mesh);
      expect(mesh.vertexCount).toBeGreaterThanOrEqual(24);
      expect(mesh.triangleCount).toBeGreaterThanOrEqual(12);

      for (let i = 0; i < mesh.vertexCount; i++) {
        expect(mesh.positions[i * 3]!).toBeGreaterThanOrEqual(-1e-4);
        expect(mesh.positions[i * 3]!).toBeLessThanOrEqual(20 + 1e-4);
        expect(mesh.positions[i * 3 + 1]!).toBeGreaterThanOrEqual(-1e-4);
        expect(mesh.positions[i * 3 + 1]!).toBeLessThanOrEqual(30 + 1e-4);
        expect(mesh.positions[i * 3 + 2]!).toBeGreaterThanOrEqual(-1e-4);
        expect(mesh.positions[i * 3 + 2]!).toBeLessThanOrEqual(40 + 1e-4);
      }

      const meshVolume = computeSignedMeshVolume(mesh);
      expect(Math.abs(meshVolume - 24_000)).toBeLessThan(1e-2);

      assertValidStepDocument(kernel.exportStep(shapeId, { schema: 'AP214' }));
    } finally {
      kernel.releaseShape(shapeId);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('creates a parametric Z-up cylinder with exact analytical volume, translated bbox, mesh, and STEP', () => {
    const expectedVolume = Math.PI * 10 * 10 * 30;
    const shapeId = kernel.createCylinder({ radius: 10, height: 30, origin: [25, -10, 5] });
    try {
      const volume = kernel.getVolume(shapeId);
      expect(Math.abs(volume - expectedVolume)).toBeLessThan(1e-6);

      const bbox = kernel.getBoundingBox(shapeId);
      expect(Math.abs(bbox.min[0] - 15)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.min[1] - -20)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.min[2] - 5)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.max[0] - 35)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.max[1] - 0)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.max[2] - 35)).toBeLessThan(1e-6);

      const mesh = kernel.tessellate(shapeId, { linearDeflection: 0.02, angularDeflection: 0.15 });
      assertValidStandaloneMesh(mesh);
      const meshVolume = computeSignedMeshVolume(mesh);
      expect(meshVolume).toBeGreaterThan(0);
      expect(Math.abs(meshVolume - expectedVolume) / expectedVolume).toBeLessThan(0.005);

      assertValidStepDocument(kernel.exportStep(shapeId, { schema: 'AP242' }));
    } finally {
      kernel.releaseShape(shapeId);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('creates a parametric sphere with exact analytical volume, translated bbox, mesh, and STEP', () => {
    const expectedVolume = (4 / 3) * Math.PI * 10 * 10 * 10;
    const shapeId = kernel.createSphere({ radius: 10, origin: [-15, 20, 12] });
    try {
      const volume = kernel.getVolume(shapeId);
      expect(Math.abs(volume - expectedVolume)).toBeLessThan(1e-6);

      const bbox = kernel.getBoundingBox(shapeId);
      expect(Math.abs(bbox.min[0] - -25)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.min[1] - 10)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.min[2] - 2)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.max[0] - -5)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.max[1] - 30)).toBeLessThan(1e-6);
      expect(Math.abs(bbox.max[2] - 22)).toBeLessThan(1e-6);

      const mesh = kernel.tessellate(shapeId, { linearDeflection: 0.02, angularDeflection: 0.15 });
      assertValidStandaloneMesh(mesh);
      const meshVolume = computeSignedMeshVolume(mesh);
      expect(meshVolume).toBeGreaterThan(0);
      expect(Math.abs(meshVolume - expectedVolume) / expectedVolume).toBeLessThan(0.005);

      assertValidStepDocument(kernel.exportStep(shapeId, { schema: 'AP214' }));
    } finally {
      kernel.releaseShape(shapeId);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('builds a compound of multiple primitives and exports valid STEP', () => {
    const boxId = kernel.createBox({ width: 10, depth: 10, height: 10 });
    const cylId = kernel.createCylinder({ radius: 5, height: 15, origin: [25, 0, 0] });
    const sphId = kernel.createSphere({ radius: 6, origin: [50, 0, 6] });
    const compoundId = kernel.makeCompound([boxId, cylId, sphId]);
    try {
      const step = kernel.exportStep(compoundId, { schema: 'AP214' });
      assertValidStepDocument(step);
      const solidMatches = step.match(/MANIFOLD_SOLID_BREP/g) ?? [];
      expect(solidMatches.length).toBeGreaterThanOrEqual(3);
    } finally {
      kernel.releaseShape(compoundId);
      kernel.releaseShape(boxId);
      kernel.releaseShape(cylId);
      kernel.releaseShape(sphId);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('rejects non-positive, non-finite, and empty parameters', () => {
    expect(() => kernel.createBox({ width: 0, depth: 10, height: 10 })).toThrow(RangeError);
    expect(() => kernel.createBox({ width: 10, depth: -5, height: 10 })).toThrow(RangeError);
    expect(() => kernel.createBox({ width: 10, depth: 10, height: Number.NaN })).toThrow(RangeError);
    expect(() => kernel.createBox({ width: 10, depth: 10, height: 10, origin: [Number.POSITIVE_INFINITY, 0, 0] })).toThrow(RangeError);

    expect(() => kernel.createCylinder({ radius: 0, height: 10 })).toThrow(RangeError);
    expect(() => kernel.createCylinder({ radius: 5, height: -1 })).toThrow(RangeError);
    expect(() => kernel.createCylinder({ radius: 5, height: 10, origin: [0, Number.NaN, 0] })).toThrow(RangeError);

    expect(() => kernel.createSphere({ radius: 0 })).toThrow(RangeError);
    expect(() => kernel.createSphere({ radius: Number.NEGATIVE_INFINITY })).toThrow(RangeError);

    expect(() => kernel.makeCompound([])).toThrow(RangeError);
  });

  it('prevents use of released shape handles', () => {
    const shapeId = kernel.createBox({ width: 5, depth: 5, height: 5 });
    expect(Math.abs(kernel.getVolume(shapeId) - 125)).toBeLessThan(1e-6);
    kernel.releaseShape(shapeId);
    expect(() => kernel.getVolume(shapeId)).toThrow(/Unknown or released shape handle/);
    expect(kernel.getActiveShapeCount()).toBe(0);
  });
});
