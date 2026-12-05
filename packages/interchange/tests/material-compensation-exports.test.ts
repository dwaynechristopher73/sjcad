import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  DocumentSession,
  type BRepKernel,
  type ShapeId,
} from '@sjcad/kernel';
import { auditMeshWatertightness } from '../src/3d/mesh-watertight.js';
import { exportStepWithCaxIf } from '../src/3d/step-roundtrip.js';
import { exportStl, parseBinaryStl } from '../src/3d/stl-exporter.js';
import { exportThreeMf } from '../src/3d/threemf-exporter.js';
import { readStoredZip } from '../src/3d/zip-writer.js';

function getMeshBounds(positions: Float32Array): { dx: number; dy: number; dz: number } {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!;
    const y = positions[i + 1]!;
    const z = positions[i + 2]!;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  return { dx: maxX - minX, dy: maxY - minY, dz: maxZ - minZ };
}

describe('OR-16 Mode A & Mode B OCCT Export Integration (STL, 3MF, STEP, Double-Compensation Guard, P-13 = 0)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('exports Mode A STL, 3MF (with sjcad:compensation metadata), and STEP within <= 1e-4 / 1e-6 mm including exact anisotropic STL/3MF', () => {
    const handles: ShapeId[] = [];
    const track = (id: ShapeId): ShapeId => {
      handles.push(id);
      return id;
    };

    try {
      const box = track(kernel.createBox({ width: 50, depth: 50, height: 50, origin: [0, 0, 0] }));
      const mesh = kernel.tessellate(box, { linearDeflection: 0.005, angularDeflection: 0.1 });

      // 1. Mode A Binary STL with shrinking C83600 (1.0156x -> 50.780000 mm)
      const stlBrass = exportStl(mesh, {
        format: 'binary',
        solidName: 'cube_brass',
        compensation: { enabled: true, materialId: 'C83600', anchor: 'origin' },
      });
      expect(stlBrass.compensation?.behavior).toBe('shrinkage');
      expect(stlBrass.watertightness.isWatertight).toBe(true);
      const parsedBrass = parseBinaryStl(stlBrass.payload as Uint8Array);
      expect(auditMeshWatertightness(parsedBrass).isWatertight).toBe(true);
      const brassDims = getMeshBounds(parsedBrass.positions);
      expect(Math.abs(brassDims.dx - 50.78)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(brassDims.dy - 50.78)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(brassDims.dz - 50.78)).toBeLessThanOrEqual(1e-4);

      // 2. Mode A 3MF with expanding hydrocal-fgr95 (1/1.0015 -> 49.925112 mm) + sjcad:compensation metadata
      const hydroExpected = 50 / 1.0015;
      const mfHydro = exportThreeMf(mesh, {
        title: 'cube_hydrocal',
        compensation: { enabled: true, materialId: 'hydrocal-fgr95', role: 'mold-cavity' },
      });
      expect(mfHydro.compensation?.behavior).toBe('expansion');
      expect(Math.abs(mfHydro.boundsMaxMm[0] - mfHydro.boundsMinMm[0] - hydroExpected)).toBeLessThanOrEqual(1e-4);
      const zipEntries = readStoredZip(mfHydro.payload);
      const modelEntry = zipEntries.find((e) => e.path === '3D/3dmodel.model')!;
      const modelXml = new TextDecoder().decode(modelEntry.data);
      expect(modelXml).toContain('unit="millimeter"');
      expect(modelXml).toContain('name="sjcad:compensation"');
      expect(modelXml).toContain('hydrocal-fgr95');

      // 3. Mode A Exact Anisotropic [1.004, 1.010, 1.010] STL & 3MF (works natively regardless of OCCT B-Rep!)
      const stlAniso = exportStl(mesh, {
        format: 'binary',
        compensation: {
          enabled: true,
          materialId: 'inj-pa66-gf30',
          customScale: [1.004, 1.01, 1.01],
        },
      });
      const parsedAniso = parseBinaryStl(stlAniso.payload as Uint8Array);
      expect(auditMeshWatertightness(parsedAniso).isWatertight).toBe(true);
      const anisoDims = getMeshBounds(parsedAniso.positions);
      expect(Math.abs(anisoDims.dx - 50.2)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(anisoDims.dy - 50.5)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(anisoDims.dz - 50.5)).toBeLessThanOrEqual(1e-4);

      const mfAniso = exportThreeMf(mesh, {
        compensation: {
          enabled: true,
          materialId: 'inj-pa66-gf30',
          customScale: [1.004, 1.01, 1.01],
        },
      });
      expect(Math.abs(mfAniso.boundsMaxMm[0] - mfAniso.boundsMinMm[0] - 50.2)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(mfAniso.boundsMaxMm[1] - mfAniso.boundsMinMm[1] - 50.5)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(mfAniso.boundsMaxMm[2] - mfAniso.boundsMinMm[2] - 50.5)).toBeLessThanOrEqual(1e-4);

      // 4. Mode A STEP with C83600 (<= 1e-6 mm) & Hydrocal (<= 1e-6 mm) + P-13 zero leak
      const activeBeforeStep = kernel.getActiveShapeCount();
      const wasmBeforeStep = kernel.getWasmShapeCount();
      const stepBrass = exportStepWithCaxIf(kernel, box, {
        schema: 'AP242',
        bodyName: 'CubeBrass',
        compensation: { enabled: true, materialId: 'C83600' },
      });
      expect(stepBrass.consistency.passed).toBe(true);
      expect(Math.abs(stepBrass.metrics.bounds.max[0] - stepBrass.metrics.bounds.min[0] - 50.78)).toBeLessThanOrEqual(1e-6);
      expect(kernel.getActiveShapeCount()).toBe(activeBeforeStep);
      expect(kernel.getWasmShapeCount()).toBe(wasmBeforeStep);

      const stepHydro = exportStepWithCaxIf(kernel, box, {
        schema: 'AP242',
        compensation: { enabled: true, materialId: 'hydrocal-fgr95', anchor: 'centroid' },
      });
      expect(stepHydro.consistency.passed).toBe(true);
      expect(Math.abs(stepHydro.metrics.bounds.max[0] - stepHydro.metrics.bounds.min[0] - hydroExpected)).toBeLessThanOrEqual(1e-6);
      expect(kernel.getActiveShapeCount()).toBe(activeBeforeStep);
      expect(kernel.getWasmShapeCount()).toBe(wasmBeforeStep);

      // 5. Mode A Anisotropic STEP (inj-pa66-gf30: [-0.4%, -1.0%, -1.0%]) scales natively via gp_GTrsf & round-trips with zero leaks
      const stepAniso = exportStepWithCaxIf(kernel, box, {
        schema: 'AP242',
        bodyName: 'CubePA66GF30',
        compensation: { enabled: true, materialId: 'inj-pa66-gf30' },
      });
      expect(stepAniso.consistency.passed).toBe(true);
      const sxPa66 = 1 / (1 - 0.004);
      const syPa66 = 1 / (1 - 0.01);
      const szPa66 = 1 / (1 - 0.01);
      expect(
        Math.abs(stepAniso.metrics.bounds.max[0] - stepAniso.metrics.bounds.min[0] - 50 * sxPa66),
      ).toBeLessThanOrEqual(1e-6);
      expect(
        Math.abs(stepAniso.metrics.bounds.max[1] - stepAniso.metrics.bounds.min[1] - 50 * syPa66),
      ).toBeLessThanOrEqual(1e-6);
      expect(
        Math.abs(stepAniso.metrics.bounds.max[2] - stepAniso.metrics.bounds.min[2] - 50 * szPa66),
      ).toBeLessThanOrEqual(1e-6);
      const expectedPa66Vol = 50 * 50 * 50 * sxPa66 * syPa66 * szPa66;
      expect(
        Math.abs(stepAniso.metrics.volumeMm3 - expectedPa66Vol) / expectedPa66Vol,
      ).toBeLessThanOrEqual(1e-6);
      expect(kernel.getActiveShapeCount()).toBe(activeBeforeStep);
      expect(kernel.getWasmShapeCount()).toBe(wasmBeforeStep);
    } finally {
      for (const h of handles) {
        kernel.releaseShape(h);
      }
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('H9-T4 Double-Compensation Guard trap: exporting active Mode B mold_compensation (1.0156x) via Mode A C83600 locks export to 1.0000x (50.780000 mm, NOT S^2 = 51.572168 mm)', () => {
    const session = new DocumentSession(kernel, [], { precisionProfile: 'horology' });
    try {
      const boxEval = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 50, depth: 50, height: 50, origin: [0, 0, 0] } },
      });
      const boxId = boxEval.lastAddedFeatureId!;

      const compEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'mold_compensation',
          params: {
            targetFeatureId: boxId,
            materialId: 'C83600',
            role: 'positive-pattern',
            enabled: true,
            scaleMode: 'auto-material',
            resolvedScale: [1.0156, 1.0156, 1.0156],
            anchor: 'origin',
            keepNominalBody: false,
          },
        },
      });
      const compId = compEval.lastAddedFeatureId!;
      const compFeature = compEval.features.find((f) => f.id === compId)!;
      expect(compFeature.activeMoldCompensation).toBeDefined();

      // Mode A STL on the already-compensated Mode B mesh -> strictly 50.780000 mm (NOT 51.572168 mm!)
      const stlRes = exportStl(compFeature.mesh!, {
        format: 'binary',
        compensation: {
          enabled: true,
          materialId: 'C83600',
          alreadyCompensatedInTree: compFeature.activeMoldCompensation,
        },
      });
      expect(stlRes.compensation?.doubleCompensationBlocked).toBe(true);
      expect(stlRes.compensation?.scale).toEqual([1, 1, 1]);
      const parsed = parseBinaryStl(stlRes.payload as Uint8Array);
      const dims = getMeshBounds(parsed.positions);
      expect(Math.abs(dims.dx - 50.78)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(dims.dx - 50 * 1.0156 * 1.0156)).toBeGreaterThan(0.75);

      // Mode A 3MF also blocked strictly to 50.780000 mm
      const mfRes = exportThreeMf(compFeature.mesh!, {
        compensation: {
          enabled: true,
          materialId: 'C83600',
          alreadyCompensatedInTree: compFeature.activeMoldCompensation,
        },
      });
      expect(mfRes.compensation?.doubleCompensationBlocked).toBe(true);
      expect(Math.abs(mfRes.boundsMaxMm[0] - mfRes.boundsMinMm[0] - 50.78)).toBeLessThanOrEqual(1e-4);

      // Mode A STEP also blocked strictly to 50.780000 mm (<= 1e-6 mm)
      const compStepRaw = session.exportStep({ schema: 'AP242' });
      const compShapeId = kernel.importStep(compStepRaw);
      try {
        const stepRes = exportStepWithCaxIf(kernel, compShapeId, {
          compensation: {
            enabled: true,
            materialId: 'C83600',
            alreadyCompensatedInTree: compFeature.activeMoldCompensation,
          },
        });
        expect(stepRes.compensation?.doubleCompensationBlocked).toBe(true);
        expect(Math.abs(stepRes.metrics.bounds.max[0] - stepRes.metrics.bounds.min[0] - 50.78)).toBeLessThanOrEqual(1e-6);
      } finally {
        kernel.releaseShape(compShapeId);
      }
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
