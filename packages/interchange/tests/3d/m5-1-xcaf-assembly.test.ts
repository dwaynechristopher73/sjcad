import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type AffineMatrix3x4,
  type BRepKernel,
} from '@sjcad/kernel';
import {
  affineMatrix3x4ToXcafLocation,
  composeAffineMatrix3x4,
  eulerXYZToAffineMatrix3x4,
  exportAssemblyToXcafStep,
  importAssemblyFromXcafStep,
  verifyXcafAssemblyRoundTrip,
  XcafAssemblyError,
  type AssemblyXcafExportTree,
} from '../../src/3d/xcaf-assembly.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

function matrix3x4MaxError(a: AffineMatrix3x4, b: AffineMatrix3x4): number {
  let maxErr = 0;
  for (let i = 0; i < 12; i += 1) {
    const err = Math.abs(a[i]! - b[i]!);
    if (err > maxErr) maxErr = err;
  }
  return maxErr;
}

function expectXcafErrorCode(fn: () => unknown, expectedCode: XcafAssemblyError['code']): void {
  let caught: unknown;
  try {
    fn();
  } catch (error: unknown) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(XcafAssemblyError);
  expect((caught as XcafAssemblyError).code).toBe(expectedCode);
}

describe('M5.1 Multi-Level XCAF STEP AP242 Hierarchy Interchange (A-07 & ADR 007 Spike #1)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterEach(() => {
    assertZeroLeaks(kernel);
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('enforces acyclic package boundary: packages/interchange/src/3d/xcaf-assembly.ts never imports @sjcad/assembly', () => {
    const srcPath = resolve(THIS_DIR, '../../src/3d/xcaf-assembly.ts');
    const source = readFileSync(srcPath, 'utf8');
    expect(source).not.toMatch(/['"]@sjcad\/assembly(?:\/[^'"]*)?['"]/);
    expect(source).not.toMatch(/packages\/assembly/);
  });

  it('ADR 007 Spike #1: empirical XCAFDocument.addChild Euler convention matches R = Rz(rz) * Ry(ry) * Rx(rx) to <= 1e-12 including gimbal singularities', () => {
    const boxId = kernel.createBox({ width: 12, depth: 8, height: 5 });
    try {
      // Direct Spike #1 test: (rx = 0.3, ry = 0.5, rz = 0.7), translation (12.5, -7.25, 4.0)
      const rx = 0.3;
      const ry = 0.5;
      const rz = 0.7;
      const tx = 12.5;
      const ty = -7.25;
      const tz = 4.0;
      const expectedMat = eulerXYZToAffineMatrix3x4(rx, ry, rz, tx, ty, tz);

      const stepText = kernel.exportXcafStep(
        [
          {
            name: 'Spike1Root',
            assembly: true,
            children: [
              {
                shapeId: boxId,
                name: 'Spike1Child',
                color: [0.2, 0.5, 0.8],
                location: { tx, ty, tz, rx, ry, rz },
              },
            ],
          },
        ],
        { schema: 'AP242' },
      );

      const imported = importAssemblyFromXcafStep(kernel, stepText);
      try {
        expect(imported.leaves).toHaveLength(1);
        const childMat = imported.leaves[0]!.worldMatrix3x4;
        const maxErr = matrix3x4MaxError(childMat, expectedMat);
        expect(maxErr).toBeLessThanOrEqual(1e-12);
      } finally {
        imported.releaseAll();
      }

      // Gimbal-adjacent & exact singularity recovery: ry = +pi/2, -pi/2, and pi/2 - 1e-7
      const gimbalCases: readonly AffineMatrix3x4[] = [
        eulerXYZToAffineMatrix3x4(0.4, Math.PI / 2, 0.9, 10.25, -4.5, 8.75),
        eulerXYZToAffineMatrix3x4(-0.65, -Math.PI / 2, 1.15, -3.5, 19.0, -6.25),
        eulerXYZToAffineMatrix3x4(0.25, Math.PI / 2 - 1e-7, -0.55, 5.0, 6.0, 7.0),
      ];

      for (let i = 0; i < gimbalCases.length; i += 1) {
        const targetMat = gimbalCases[i]!;
        const loc = affineMatrix3x4ToXcafLocation(targetMat);
        const gimbalStep = kernel.exportXcafStep(
          [
            {
              name: `GimbalRoot_${String(i)}`,
              assembly: true,
              children: [
                {
                  shapeId: boxId,
                  name: `GimbalChild_${String(i)}`,
                  location: loc,
                },
              ],
            },
          ],
          { schema: 'AP242' },
        );

        const imp = importAssemblyFromXcafStep(kernel, gimbalStep);
        try {
          expect(imp.leaves).toHaveLength(1);
          expect(matrix3x4MaxError(imp.leaves[0]!.worldMatrix3x4, targetMat)).toBeLessThanOrEqual(
            1e-12,
          );
        } finally {
          imp.releaseAll();
        }
      }
    } finally {
      kernel.releaseShape(boxId);
    }
  });

  it('A-07: BOM quantities and multi-level XCAF STEP AP242 hierarchy round-trip (names, colors, placements) [value=1e-6]', () => {
    const housingId = kernel.createBox({ width: 40, depth: 30, height: 12 });
    const shaftId = kernel.createCylinder({ radius: 4, height: 28 });
    const spacerId = kernel.createCylinder({ radius: 6, height: 5 });

    try {
      const subAMat = eulerXYZToAffineMatrix3x4(0.2, -0.3, 0.4, 50, -20, 15);
      const subSubMat = eulerXYZToAffineMatrix3x4(-0.15, 0.5, -0.25, 12, 8, -5);
      const subBMat = eulerXYZToAffineMatrix3x4(0, Math.PI / 2, 0.35, -35, 42, 10);

      const leaf1Local = eulerXYZToAffineMatrix3x4(0.1, 0.2, 0.3, 5, 10, 2);
      const leaf2Local = eulerXYZToAffineMatrix3x4(0.3, -0.4, 0.6, -4, 6, 9);
      const leaf3Local = eulerXYZToAffineMatrix3x4(-0.2, 0.1, 0.8, 15, -3, 4);
      const leaf4Local = eulerXYZToAffineMatrix3x4(0.5, 0.25, -0.7, 0, 12, 18);

      const tree: AssemblyXcafExportTree = {
        roots: [
          {
            name: 'WatchModuleRoot',
            assembly: true,
            children: [
              {
                name: 'DriveSubassembly',
                assembly: true,
                matrix3x4: subAMat,
                children: [
                  {
                    name: 'MainHousing',
                    shapeId: housingId,
                    color: [0.75, 0.78, 0.82],
                    matrix3x4: leaf1Local,
                  },
                  {
                    name: 'PinionSubSubassembly',
                    assembly: true,
                    matrix3x4: subSubMat,
                    children: [
                      {
                        name: 'DriveShaft',
                        shapeId: shaftId,
                        color: [0.85, 0.65, 0.2],
                        matrix3x4: leaf2Local,
                      },
                      {
                        name: 'PrecisionSpacer',
                        shapeId: spacerId,
                        color: [0.2, 0.45, 0.85],
                        matrix3x4: leaf3Local,
                      },
                    ],
                  },
                ],
              },
              {
                name: 'SecondarySubassembly',
                assembly: true,
                matrix3x4: subBMat,
                children: [
                  {
                    name: 'PrecisionSpacer',
                    shapeId: spacerId,
                    color: [0.2, 0.45, 0.85],
                    matrix3x4: leaf4Local,
                  },
                ],
              },
            ],
          },
        ],
      };

      const report = verifyXcafAssemblyRoundTrip(kernel, tree, {
        schema: 'AP242',
        placementToleranceMm: 1e-6,
        rotationTolerance: 1e-6,
        colorTolerance: 1e-3,
        checkDeterminism: true,
      });

      expect(report.errors).toEqual([]);
      expect(report.passed).toBe(true);
      expect(report.deterministic).toBe(true);
      expect(report.exportedLeafCount).toBe(4);
      expect(report.importedLeafCount).toBe(4);
      expect(report.bomMatches).toBe(true);
      expect(report.namesMatch).toBe(true);
      expect(report.colorsMatch).toBe(true);
      expect(report.exportedBom).toEqual({
        DriveShaft: 1,
        MainHousing: 1,
        PrecisionSpacer: 2,
      });
      expect(report.importedBom).toEqual(report.exportedBom);
      expect(report.maxTranslationErrorMm).toBeLessThanOrEqual(1e-6);
      expect(report.maxRotationMatrixError).toBeLessThanOrEqual(1e-6);
      expect(report.maxColorError).toBeLessThanOrEqual(1e-3);

      // Verify explicit 3-level composed world matrix for DriveShaft.
      const expectedDriveShaftWorld = composeAffineMatrix3x4(
        composeAffineMatrix3x4(subAMat, subSubMat),
        leaf2Local,
      );
      const exp = exportAssemblyToXcafStep(kernel, tree, { schema: 'AP242' });
      const imp = importAssemblyFromXcafStep(kernel, exp.stepText);
      try {
        const shaftLeaf = imp.leaves.find((l) => l.name === 'DriveShaft');
        expect(shaftLeaf).toBeDefined();
        expect(
          matrix3x4MaxError(shaftLeaf!.worldMatrix3x4, expectedDriveShaftWorld),
        ).toBeLessThanOrEqual(1e-6);
      } finally {
        imp.releaseAll();
      }
    } finally {
      kernel.releaseShape(spacerId);
      kernel.releaseShape(shaftId);
      kernel.releaseShape(housingId);
    }
  });

  it('rejects empty trees, invalid nodes/transforms/colors, and corrupt/empty STEP strings without leaking handles (P-13 = 0)', () => {
    const boxId = kernel.createBox({ width: 10, depth: 10, height: 10 });
    try {
      expectXcafErrorCode(
        () => exportAssemblyToXcafStep(kernel, { roots: [] }),
        'EMPTY_TREE',
      );
      expectXcafErrorCode(
        () => exportAssemblyToXcafStep(kernel, { roots: [{ name: 'EmptyAsm', assembly: true, children: [] }] }),
        'INVALID_NODE',
      );
      expectXcafErrorCode(
        () =>
          exportAssemblyToXcafStep(kernel, {
            roots: [
              {
                name: 'Root',
                assembly: true,
                children: [
                  {
                    name: 'BadMat',
                    shapeId: boxId,
                    matrix3x4: [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
                  },
                ],
              },
            ],
          }),
        'INVALID_TRANSFORM',
      );
      expectXcafErrorCode(
        () =>
          exportAssemblyToXcafStep(kernel, {
            roots: [
              {
                name: 'ShiftedRoot',
                shapeId: boxId,
                matrix3x4: [1, 0, 0, 5, 0, 1, 0, 0, 0, 0, 1, 0],
              },
            ],
          }),
        'INVALID_TRANSFORM',
      );
      expectXcafErrorCode(
        () =>
          exportAssemblyToXcafStep(kernel, {
            roots: [
              {
                name: 'BadColor',
                shapeId: boxId,
                color: [1.2, 0, 0],
              },
            ],
          }),
        'INVALID_COLOR',
      );
      expectXcafErrorCode(() => importAssemblyFromXcafStep(kernel, ''), 'INVALID_STEP');
      expectXcafErrorCode(
        () => importAssemblyFromXcafStep(kernel, 'NOT-A-VALID-STEP-FILE;;;'),
        'INVALID_STEP',
      );
    } finally {
      kernel.releaseShape(boxId);
    }
  });
});
