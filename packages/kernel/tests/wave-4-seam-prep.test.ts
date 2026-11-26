import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type AffineMatrix3x4, type BRepKernel } from '../src/index.js';

describe('Wave 4 seam prep: locateShape, getWasmHeapBytes & pure-assembly XcafExportNode', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('locates shapes with O(1) rigid transforms without mutating prototype and with zero leaks', () => {
    const proto = kernel.createBox({ width: 10, depth: 20, height: 30 });
    const shiftedMatrix: AffineMatrix3x4 = [1, 0, 0, 50, 0, 1, 0, -25, 0, 0, 1, 10];
    const located = kernel.locateShape(proto, shiftedMatrix);
    let locatedReleased = false;

    try {
      expect(kernel.isValidShape(located)).toBe(true);
      expect(kernel.getVolume(located)).toBeCloseTo(6_000, 6);
      const protoCom = kernel.getCenterOfMass(proto);
      const locCom = kernel.getCenterOfMass(located);
      expect(protoCom[0]).toBeCloseTo(5, 6);
      expect(protoCom[1]).toBeCloseTo(10, 6);
      expect(protoCom[2]).toBeCloseTo(15, 6);
      expect(locCom[0]).toBeCloseTo(55, 6);
      expect(locCom[1]).toBeCloseTo(-15, 6);
      expect(locCom[2]).toBeCloseTo(25, 6);

      // Releasing located copy leaves prototype intact.
      kernel.releaseShape(located);
      locatedReleased = true;
      expect(kernel.isValidShape(proto)).toBe(true);
      expect(kernel.getVolume(proto)).toBeCloseTo(6_000, 6);

      // Reject singular & non-finite matrices cleanly.
      const singular: AffineMatrix3x4 = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
      expect(() => kernel.locateShape(proto, singular)).toThrow(RangeError);
      const nonFinite: AffineMatrix3x4 = [1, 0, 0, Number.NaN, 0, 1, 0, 0, 0, 0, 1, 0];
      expect(() => kernel.locateShape(proto, nonFinite)).toThrow(RangeError);
    } finally {
      if (!locatedReleased) {
        kernel.releaseShape(located);
      }
      kernel.releaseShape(proto);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('reports live WASM linear heap bytes via getWasmHeapBytes()', () => {
    const heapBytes = kernel.getWasmHeapBytes();
    expect(Number.isInteger(heapBytes)).toBe(true);
    expect(heapBytes).toBeGreaterThanOrEqual(64 * 1024 * 1024);
    expect(heapBytes).toBeLessThan(4 * 1024 * 1024 * 1024);
  });

  it('exports and re-imports multi-level pure-assembly XcafExportNode hierarchies with zero leaks', () => {
    const partA = kernel.createBox({ width: 10, depth: 10, height: 10 });
    const partB = kernel.createCylinder({ radius: 4, height: 12 });
    try {
      const stepText = kernel.exportXcafStep(
        [
          {
            name: 'TopAssembly',
            assembly: true,
            children: [
              {
                name: 'SubAssembly',
                assembly: true,
                location: { tx: 20, ty: 0, tz: 0 },
                children: [
                  {
                    shapeId: partA,
                    name: 'BlockPart',
                    color: [0.2, 0.4, 0.8],
                    location: { tx: 5, ty: 0, tz: 0 },
                  },
                ],
              },
              {
                shapeId: partB,
                name: 'PinPart',
                color: [0.8, 0.3, 0.2],
                location: { tx: 0, ty: 15, tz: 0 },
              },
            ],
          },
        ],
        { schema: 'AP242' },
      );

      expect(stepText).toContain('ISO-10303-21;');
      expect(stepText).toContain('TopAssembly');
      expect(stepText).toContain('SubAssembly');
      expect(stepText).toContain('BlockPart');
      expect(stepText).toContain('PinPart');

      const imported = kernel.importXcafStep(stepText);
      try {
        expect(imported.roots.length).toBeGreaterThanOrEqual(1);
        const top = imported.roots[0];
        expect(top?.name).toBe('TopAssembly');
        expect(top?.isAssembly).toBe(true);
        expect(top?.children.length).toBe(2);
        const sub = top?.children.find((c) => c.name === 'SubAssembly');
        expect(sub?.isAssembly).toBe(true);
        expect(sub?.children.some((c) => c.name === 'BlockPart')).toBe(true);
        expect(imported.shapeIds.length).toBeGreaterThanOrEqual(2);
      } finally {
        for (const id of imported.shapeIds) {
          kernel.releaseShape(id);
        }
      }

      // Reject empty pure-assembly container & faceOverrides without shapeId.
      expect(() =>
        kernel.exportXcafStep([{ name: 'EmptyAsm', assembly: true, children: [] }]),
      ).toThrow(RangeError);
      expect(() =>
        kernel.exportXcafStep([
          {
            name: 'BadOverridesAsm',
            faceOverrides: [{ faceIndex: 0, name: 'f0' }],
            children: [{ shapeId: partA, name: 'Leaf' }],
          },
        ]),
      ).toThrow(RangeError);
    } finally {
      kernel.releaseShape(partB);
      kernel.releaseShape(partA);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
