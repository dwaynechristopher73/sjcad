import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type AffineMatrix3x4,
  type BRepKernel,
  type ShapeId,
} from '../src/index.js';

describe('INFRA-WASM-1 custom occt-wasm (5.18.6-sjcad.1) patches & bindings', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('supports fillSurfaceShape with G2 continuity via patched BRepFill_Filling.cxx', () => {
    const beforeCount = kernel.getActiveShapeCount();
    const shapesToRelease: ShapeId[] = [];
    try {
      // Build two coplanar flange faces and edges carrying 2D PCurves on each support face
      const leftFace = kernel.createBSplineSurfaceShape([
        [
          [0, 0, 0],
          [10, 0, 0],
        ],
        [
          [0, 10, 0],
          [10, 10, 0],
        ],
      ]);
      const rightFace = kernel.createBSplineSurfaceShape([
        [
          [20, 0, 0],
          [30, 0, 0],
        ],
        [
          [20, 10, 0],
          [30, 10, 0],
        ],
      ]);
      const eLeft = kernel.createEdgeOnSurfaceShape(leftFace, [
        [10, 0, 0],
        [10, 10, 0],
      ]);
      const eRight = kernel.createEdgeOnSurfaceShape(rightFace, [
        [20, 10, 0],
        [20, 0, 0],
      ]);
      const eBridgeTop = kernel.createInterpolatedCurveShape([
        [10, 10, 0],
        [20, 10, 0],
      ]);
      const eBridgeBot = kernel.createInterpolatedCurveShape([
        [20, 0, 0],
        [10, 0, 0],
      ]);
      shapesToRelease.push(leftFace, rightFace, eLeft, eRight, eBridgeTop, eBridgeBot);

      const g2Bridge = kernel.fillSurfaceShape({
        boundaries: [
          { edgeShapeId: eLeft, supportFaceShapeId: leftFace, continuity: 'G2' },
          { edgeShapeId: eBridgeTop, continuity: 'G0' },
          { edgeShapeId: eRight, supportFaceShapeId: rightFace, continuity: 'G2' },
          { edgeShapeId: eBridgeBot, continuity: 'G0' },
        ],
      });
      shapesToRelease.push(g2Bridge);

      expect(kernel.isValidShape(g2Bridge)).toBe(true);
      expect(kernel.getSurfaceArea(g2Bridge)).toBeCloseTo(100, 1);
    } finally {
      for (const id of shapesToRelease) {
        kernel.releaseShape(id);
      }
    }
    expect(kernel.getActiveShapeCount()).toBe(beforeCount);
    expect(kernel.getWasmShapeCount()).toBe(beforeCount);
  });

  it('returns unpermuted surfaceCurvature matching analytic cylinder and sphere values', () => {
    const beforeCount = kernel.getActiveShapeCount();
    const cyl = kernel.createCylinder({ radius: 10, height: 20 });
    const sph = kernel.createSphere({ radius: 10 });
    try {
      const cylFaceCount = kernel.getFaceDescriptors(cyl).length;
      let foundCylFace = false;
      for (let i = 0; i < cylFaceCount; i++) {
        const surf = kernel.getFaceSurfaceData(cyl, i);
        if (surf.kind === 'cylinder') {
          foundCylFace = true;
          const uv = kernel.getFaceUvBounds(cyl, i);
          const curv = kernel.getFaceSurfaceCurvature(
            cyl,
            0.5 * (uv.uMin + uv.uMax),
            0.5 * (uv.vMin + uv.vMax),
            i,
          );
          expect(curv.minCurvature).toBeCloseTo(-0.1, 6);
          expect(curv.maxCurvature).toBeCloseTo(0, 6);
          expect(curv.meanCurvature).toBeCloseTo(-0.05, 6);
          expect(curv.gaussianCurvature).toBeCloseTo(0, 6);
        }
      }
      expect(foundCylFace).toBe(true);

      const sphUv = kernel.getFaceUvBounds(sph, 0);
      const sphCurv = kernel.getFaceSurfaceCurvature(
        sph,
        0.5 * (sphUv.uMin + sphUv.uMax),
        0.5 * (sphUv.vMin + sphUv.vMax),
        0,
      );
      expect(sphCurv.minCurvature).toBeCloseTo(-0.1, 6);
      expect(sphCurv.maxCurvature).toBeCloseTo(-0.1, 6);
      expect(sphCurv.meanCurvature).toBeCloseTo(-0.1, 6);
      expect(sphCurv.gaussianCurvature).toBeCloseTo(0.01, 6);
    } finally {
      kernel.releaseShape(cyl);
      kernel.releaseShape(sph);
    }
    expect(kernel.getActiveShapeCount()).toBe(beforeCount);
  });

  it('round-trips exact SE(3) locationMatrix (including gimbal-lock) and O(1) prototypeKey STEP sharing', () => {
    const beforeCount = kernel.getActiveShapeCount();
    const pin = kernel.createCylinder({ radius: 3, height: 15 });
    const importedIds: ShapeId[] = [];
    try {
      // Exact 90-degree Y-axis rotation (gimbal-lock singularity for Euler XYZ) + translation
      const m1: AffineMatrix3x4 = [0, 0, 1, 25, 0, 1, 0, -10, -1, 0, 0, 5];
      // Exact 45-degree Z-axis rotation + translation
      const c = Math.SQRT1_2;
      const m2: AffineMatrix3x4 = [c, -c, 0, -15, c, c, 0, 30, 0, 0, 1, 12];
      // Exact 90-degree X-axis rotation + translation
      const m3: AffineMatrix3x4 = [1, 0, 0, 40, 0, 0, -1, 5, 0, 1, 0, -8];

      const step = kernel.exportXcafStep([
        {
          name: 'PinArrayAssembly',
          assembly: true,
          children: [
            {
              shapeId: pin,
              name: 'Pin_1',
              prototypeKey: 'pin-proto',
              locationMatrix: m1,
            },
            {
              shapeId: pin,
              name: 'Pin_2',
              prototypeKey: 'pin-proto',
              locationMatrix: m2,
            },
            {
              shapeId: pin,
              name: 'Pin_3',
              prototypeKey: 'pin-proto',
              locationMatrix: m3,
            },
          ],
        },
      ]);

      const nauoCount = (step.match(/NEXT_ASSEMBLY_USAGE_OCCURRENCE/g) ?? []).length;
      const brepCount = (step.match(/ADVANCED_BREP_SHAPE_REPRESENTATION/g) ?? []).length;
      expect(nauoCount).toBe(3);
      expect(brepCount).toBe(1);

      const imported = kernel.importXcafStep(step);
      importedIds.push(...imported.shapeIds);
      expect(imported.roots).toHaveLength(1);
      const asm = imported.roots[0]!;
      expect(asm.isAssembly).toBe(true);
      expect(asm.children).toHaveLength(3);

      const expectedMatrices: readonly AffineMatrix3x4[] = [m1, m2, m3];
      for (let i = 0; i < 3; i++) {
        const actual = asm.children[i]!.location;
        const expected = expectedMatrices[i]!;
        for (let k = 0; k < 12; k++) {
          expect(actual[k]!).toBeCloseTo(expected[k]!, 6);
        }
      }
    } finally {
      for (const id of importedIds) {
        kernel.releaseShape(id);
      }
      kernel.releaseShape(pin);
    }
    expect(kernel.getActiveShapeCount()).toBe(beforeCount);
    expect(kernel.getWasmShapeCount()).toBe(beforeCount);
  });

  it('round-trips XCAFDoc_DimTolTool (X-04 spike) datums and geometric tolerances in AP242 STEP', () => {
    const beforeCount = kernel.getActiveShapeCount();
    const block = kernel.createBox({ width: 30, depth: 20, height: 10 });
    const importedIds: ShapeId[] = [];
    try {
      const step = kernel.exportXcafStep(
        [
          {
            shapeId: block,
            name: 'DatumBlock',
            datums: [{ name: 'A', description: 'Primary base face', faceIndex: 0 }],
            geomTolerances: [
              { kind: 'flatness', valueMm: 0.02, faceIndex: 0, name: 'Flatness_A' },
              {
                kind: 'perpendicularity',
                valueMm: 0.05,
                faceIndex: 1,
                datumNames: ['A'],
                name: 'Perp_To_A',
              },
            ],
          },
        ],
        { schema: 'AP242' },
      );

      expect(step).toContain('FLATNESS_TOLERANCE');
      expect(step).toContain('PERPENDICULARITY_TOLERANCE');
      expect(step).toContain("DATUM(");

      const imported = kernel.importXcafStep(step);
      importedIds.push(...imported.shapeIds);

      const tols = imported.geomTolerances ?? [];
      expect(tols).toHaveLength(2);

      const flatness = tols.find((t) => t.kind === 'flatness');
      expect(flatness).toBeDefined();
      expect(flatness!.valueMm).toBeCloseTo(0.02, 6);
      expect(flatness!.datumNames).toEqual([]);

      const perp = tols.find((t) => t.kind === 'perpendicularity');
      expect(perp).toBeDefined();
      expect(perp!.valueMm).toBeCloseTo(0.05, 6);
      expect(perp!.datumNames).toEqual(['A']);

      // Negative validation paths must throw explicit RangeError
      expect(() =>
        kernel.exportXcafStep([
          {
            shapeId: block,
            name: 'BadMatrix',
            locationMatrix: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          },
        ]),
      ).toThrow(RangeError);

      expect(() =>
        kernel.exportXcafStep([
          {
            shapeId: block,
            name: 'UnknownDatum',
            geomTolerances: [{ kind: 'perpendicularity', valueMm: 0.05, datumNames: ['Z'] }],
          },
        ]),
      ).toThrow(RangeError);

      expect(() =>
        kernel.exportXcafStep([
          {
            shapeId: block,
            name: 'NegativeTol',
            geomTolerances: [{ kind: 'flatness', valueMm: -0.01 }],
          },
        ]),
      ).toThrow(RangeError);

      expect(() =>
        kernel.exportXcafStep([
          {
            shapeId: block,
            name: 'ZeroTol',
            geomTolerances: [{ kind: 'flatness', valueMm: 0 }],
          },
        ]),
      ).toThrow(RangeError);

      expect(() =>
        kernel.exportXcafStep([
          {
            shapeId: block,
            name: 'BadModifier',
            datums: [{ name: 'A', faceIndex: 0 }],
            geomTolerances: [
              {
                kind: 'position',
                valueMm: 0.05,
                modifier: 'INVALID' as unknown as 'MMC',
                datumRefs: [{ name: 'A' }],
              },
            ],
          },
        ]),
      ).toThrow(RangeError);

      expect(() =>
        kernel.exportXcafStep([
          {
            shapeId: block,
            name: 'EmptyDatumRef',
            datums: [{ name: 'A', faceIndex: 0 }],
            geomTolerances: [
              {
                kind: 'position',
                valueMm: 0.05,
                datumRefs: [{ name: '   ' }],
              },
            ],
          },
        ]),
      ).toThrow(RangeError);
    } finally {
      for (const id of importedIds) {
        kernel.releaseShape(id);
      }
      kernel.releaseShape(block);
    }
    expect(kernel.getActiveShapeCount()).toBe(beforeCount);
    expect(kernel.getWasmShapeCount()).toBe(beforeCount);
  });

  it('round-trips extended XCAF PMI (diameterZone, RFS/MMC/LMC, shared-datum [A][B] vs [B][A], datums) via BRepKernel with P-13 = 0', () => {
    const beforeCount = kernel.getActiveShapeCount();
    const block = kernel.createBox({ width: 50, depth: 30, height: 15 });
    const importedIds: ShapeId[] = [];
    try {
      const step = kernel.exportXcafStep(
        [
          {
            shapeId: block,
            name: 'ExtendedPmiBlock',
            datums: [
              { name: 'A', description: 'Primary datum', identification: 'A', faceIndex: 0 },
              { name: 'B', description: 'Secondary datum', identification: 'B', faceIndex: 1 },
            ],
            geomTolerances: [
              {
                kind: 'position',
                valueMm: 0.05,
                diameterZone: true,
                modifier: 'MMC',
                datumRefs: [
                  { name: 'A', modifier: 'RFS' },
                  { name: 'B', modifier: 'MMC' },
                ],
                faceIndex: 2,
                name: 'Pos_AB',
              },
              {
                kind: 'perpendicularity',
                valueMm: 0.0001,
                diameterZone: false,
                modifier: 'LMC',
                datumRefs: [
                  { name: 'B', modifier: 'LMC' },
                  { name: 'A', modifier: 'MMC' },
                ],
                faceIndex: 3,
                name: 'Perp_BA',
              },
            ],
          },
        ],
        { schema: 'AP242' },
      );

      expect(step).toContain('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING');
      expect(step).toContain('POSITION_TOLERANCE');
      expect(step).toContain('PERPENDICULARITY_TOLERANCE');
      expect(step).toContain('.MAXIMUM_MATERIAL_REQUIREMENT.');
      expect(step).toContain('.LEAST_MATERIAL_REQUIREMENT.');
      expect(step).toContain("TOLERANCE_ZONE_FORM('cylindrical or circular')");

      const imported = kernel.importXcafStep(step);
      importedIds.push(...imported.shapeIds);

      expect((imported.datums ?? []).map((d) => d.name)).toEqual(['A', 'B']);
      const tols = imported.geomTolerances ?? [];
      expect(tols).toHaveLength(2);

      const pos = tols.find((t) => t.kind === 'position');
      expect(pos).toBeDefined();
      expect(Math.abs(pos!.valueMm - 0.05)).toBeLessThanOrEqual(1e-9);
      expect(pos!.diameterZone).toBe(true);
      expect(pos!.modifier).toBe('MMC');
      expect(pos!.datumNames).toEqual(['A', 'B']);
      expect(pos!.datumRefs).toEqual([
        { name: 'A', modifier: 'RFS' },
        { name: 'B', modifier: 'MMC' },
      ]);

      const perp = tols.find((t) => t.kind === 'perpendicularity');
      expect(perp).toBeDefined();
      expect(Math.abs(perp!.valueMm - 0.0001)).toBeLessThanOrEqual(1e-9);
      expect(perp!.diameterZone).toBe(false);
      expect(perp!.modifier).toBe('LMC');
      expect(perp!.datumNames).toEqual(['B', 'A']);
      expect(perp!.datumRefs).toEqual([
        { name: 'B', modifier: 'LMC' },
        { name: 'A', modifier: 'MMC' },
      ]);
    } finally {
      for (const id of importedIds) {
        kernel.releaseShape(id);
      }
      kernel.releaseShape(block);
    }
    expect(kernel.getActiveShapeCount()).toBe(beforeCount);
    expect(kernel.getWasmShapeCount()).toBe(beforeCount);
  });

  it('cleanly disposes an independent kernel instance with zero shape leaks', async () => {
    const ephemeral = await createOcctWasmKernel();
    const box = ephemeral.createBox({ width: 10, depth: 10, height: 10 });
    expect(ephemeral.isValidShape(box)).toBe(true);
    ephemeral.releaseShape(box);
    expect(ephemeral.getWasmShapeCount()).toBe(0);
    ephemeral.dispose();
    expect(() => ephemeral.createBox({ width: 1, depth: 1, height: 1 })).toThrow(/disposed/i);
  });
});
