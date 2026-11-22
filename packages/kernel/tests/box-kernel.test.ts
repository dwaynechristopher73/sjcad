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

describe('BRepKernel parametric box & STEP export', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('creates a parametric 20x30x40 box with exact analytical volume and bounding box', () => {
    const shapeId = kernel.createBox({ width: 20, height: 30, depth: 40 });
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
    } finally {
      kernel.releaseShape(shapeId);
    }
  });

  it('tessellates the box into a valid, closed, outward-winding triangle mesh with standalone buffers', () => {
    const shapeId = kernel.createBox({ width: 20, height: 30, depth: 40 });
    try {
      const mesh = kernel.tessellate(shapeId, { linearDeflection: 0.1, angularDeflection: 0.5 });

      expect(mesh.positions).toBeInstanceOf(Float32Array);
      expect(mesh.normals).toBeInstanceOf(Float32Array);
      expect(mesh.indices).toBeInstanceOf(Uint32Array);

      expect(mesh.positions.length).toBeGreaterThan(0);
      expect(mesh.positions.length % 3).toBe(0);
      expect(mesh.normals.length).toBe(mesh.positions.length);
      expect(mesh.indices.length % 3).toBe(0);

      expect(mesh.vertexCount).toBe(mesh.positions.length / 3);
      expect(mesh.triangleCount).toBe(mesh.indices.length / 3);
      expect(mesh.vertexCount).toBeGreaterThanOrEqual(24);
      expect(mesh.triangleCount).toBeGreaterThanOrEqual(12);

      // Verify standalone buffers suitable for zero-copy Worker transfer.
      expect(mesh.positions.byteOffset).toBe(0);
      expect(mesh.positions.buffer.byteLength).toBe(mesh.positions.byteLength);
      expect(mesh.normals.byteOffset).toBe(0);
      expect(mesh.normals.buffer.byteLength).toBe(mesh.normals.byteLength);
      expect(mesh.indices.byteOffset).toBe(0);
      expect(mesh.indices.buffer.byteLength).toBe(mesh.indices.byteLength);
      expect(mesh.positions.buffer).not.toBe(mesh.normals.buffer);
      expect(mesh.positions.buffer).not.toBe(mesh.indices.buffer);

      // Verify every vertex position is finite and within the exact box bounds.
      for (let i = 0; i < mesh.vertexCount; i++) {
        const x = mesh.positions[i * 3]!;
        const y = mesh.positions[i * 3 + 1]!;
        const z = mesh.positions[i * 3 + 2]!;
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(y)).toBe(true);
        expect(Number.isFinite(z)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(-1e-4);
        expect(x).toBeLessThanOrEqual(20 + 1e-4);
        expect(y).toBeGreaterThanOrEqual(-1e-4);
        expect(y).toBeLessThanOrEqual(30 + 1e-4);
        expect(z).toBeGreaterThanOrEqual(-1e-4);
        expect(z).toBeLessThanOrEqual(40 + 1e-4);

        const nx = mesh.normals[i * 3]!;
        const ny = mesh.normals[i * 3 + 1]!;
        const nz = mesh.normals[i * 3 + 2]!;
        const len = Math.hypot(nx, ny, nz);
        expect(Math.abs(len - 1)).toBeLessThan(1e-3);
      }

      // Verify every triangle index is within vertex bounds.
      for (let i = 0; i < mesh.indices.length; i++) {
        const idx = mesh.indices[i]!;
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(mesh.vertexCount);
      }

      // Signed volume of closed outward-facing mesh must match analytical box volume.
      const meshVolume = computeSignedMeshVolume(mesh);
      expect(Math.abs(meshVolume - 24_000)).toBeLessThan(1e-2);
    } finally {
      kernel.releaseShape(shapeId);
    }
  });

  it('exports valid ISO-10303-21 STEP containing exact B-Rep solid entities', () => {
    const shapeId = kernel.createBox({ width: 20, height: 30, depth: 40 });
    try {
      const step = kernel.exportStep(shapeId, { schema: 'AP214' });
      expect(step.trimStart().startsWith('ISO-10303-21;')).toBe(true);
      expect(step).toContain('HEADER;');
      expect(step).toContain('DATA;');
      expect(step).toContain('ENDSEC;');
      expect(step.trimEnd().endsWith('END-ISO-10303-21;')).toBe(true);
      expect(step).toMatch(/MANIFOLD_SOLID_BREP|CLOSED_SHELL/);
    } finally {
      kernel.releaseShape(shapeId);
    }
  });

  it('rejects non-positive and non-finite box parameters', () => {
    expect(() => kernel.createBox({ width: 0, height: 10, depth: 10 })).toThrow(RangeError);
    expect(() => kernel.createBox({ width: 10, height: -5, depth: 10 })).toThrow(RangeError);
    expect(() => kernel.createBox({ width: 10, height: 10, depth: Number.NaN })).toThrow(RangeError);
    expect(() => kernel.createBox({ width: Number.POSITIVE_INFINITY, height: 10, depth: 10 })).toThrow(RangeError);
  });

  it('prevents use of released shape handles', () => {
    const shapeId = kernel.createBox({ width: 5, height: 5, depth: 5 });
    expect(Math.abs(kernel.getVolume(shapeId) - 125)).toBeLessThan(1e-6);
    kernel.releaseShape(shapeId);
    expect(() => kernel.getVolume(shapeId)).toThrow(/Unknown or released shape handle/);
  });
});
