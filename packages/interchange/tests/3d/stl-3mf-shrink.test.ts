import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type BRepKernel,
  type ShapeId,
  type TessellatedMesh,
} from '@sjcad/kernel';
import {
  auditMeshWatertightness,
  CASTING_SHRINK_PRESETS,
  decodeUtf8,
  exportStl,
  exportThreeMf,
  listCastingShrinkPresets,
  parseBinaryStl,
  readStoredZip,
  RESIN_CHORD_TOLERANCE_RANGE_MM,
  RESIN_PRINTER_CHORD_PRESETS,
  resolveShrinkScale,
  StlExportError,
  THREEMF_MODEL_CONTENT_TYPE,
  ThreeMfExportError,
  type CastingShrinkPresetId,
} from '../../src/3d/index.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

/** Measure exact maximum chordal deviation of a triangulated sphere mesh against radius R. */
function measureSphereMaxChordError(mesh: TessellatedMesh, radius: number): number {
  let maxErr = 0;
  for (let t = 0; t < mesh.triangleCount; t += 1) {
    const i0 = mesh.indices[t * 3]! * 3;
    const i1 = mesh.indices[t * 3 + 1]! * 3;
    const i2 = mesh.indices[t * 3 + 2]! * 3;

    const ax = mesh.positions[i0]!;
    const ay = mesh.positions[i0 + 1]!;
    const az = mesh.positions[i0 + 2]!;
    const bx = mesh.positions[i1]!;
    const by = mesh.positions[i1 + 1]!;
    const bz = mesh.positions[i1 + 2]!;
    const cx = mesh.positions[i2]!;
    const cy = mesh.positions[i2 + 1]!;
    const cz = mesh.positions[i2 + 2]!;

    // Check triangle centroid and all 3 edge midpoints against analytic sphere radius R
    const samples: ReadonlyArray<readonly [number, number, number]> = [
      [(ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3],
      [(ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5],
      [(bx + cx) * 0.5, (by + cy) * 0.5, (bz + cz) * 0.5],
      [(cx + ax) * 0.5, (cy + ay) * 0.5, (cz + az) * 0.5],
    ];
    for (const [px, py, pz] of samples) {
      const dist = Math.hypot(px, py, pz);
      const err = Math.abs(radius - dist);
      if (err > maxErr) {
        maxErr = err;
      }
    }
  }
  return maxErr;
}

describe('STL / 3MF Watertight Exporters & Casting Shrink Presets (X-10, OR-03)', () => {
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

  it('OR-03 casting shrink presets cover all REFERENCE-SPECS.md §6 alloys and explicitly tag source as reference-default', () => {
    const expectedAlloys: ReadonlyArray<readonly [CastingShrinkPresetId, number]> = [
      ['C83600', 1.0156],
      ['C85700', 1.0156],
      ['C95400', 1.0156],
      ['C65500', 1.0156],
      ['316L', 1.0215],
      ['17-4PH', 1.0215],
      ['sterling-925', 1.03],
      ['pewter-britannia', 1.0045],
      ['zinc-zamak', 1.0115],
    ];

    expect(listCastingShrinkPresets().length).toBe(10);
    expect(CASTING_SHRINK_PRESETS.none.scaleFactor).toBe(1.0);
    expect(CASTING_SHRINK_PRESETS.none.source).toBe('nominal');

    for (const [id, factor] of expectedAlloys) {
      const preset = CASTING_SHRINK_PRESETS[id];
      expect(preset.scaleFactor).toBeCloseTo(factor, 6);
      expect(preset.source).toBe('reference-default');

      const resolved = resolveShrinkScale({ presetId: id });
      expect(resolved.source).toBe('reference-default');
      expect(resolved.scale).toEqual([factor, factor, factor]);
    }

    // Custom anisotropic per-axis resin DLP calibration override
    const custom = resolveShrinkScale({
      presetId: 'C83600',
      customScale: [1.016, 1.014, 1.019],
      anchor: 'centroid',
    });
    expect(custom.scale).toEqual([1.016, 1.014, 1.019]);
    expect(custom.source).toBe('shop-measured');
    expect(custom.anchor).toBe('centroid');

    // Resin chord tolerance presets honor REFERENCE-SPECS.md §4.4 (0.005–0.012 mm)
    expect(RESIN_CHORD_TOLERANCE_RANGE_MM.minMm).toBe(0.005);
    expect(RESIN_CHORD_TOLERANCE_RANGE_MM.maxMm).toBe(0.012);
    expect(RESIN_PRINTER_CHORD_PRESETS['elegoo-saturn-4-ultra'].chordToleranceMm).toBe(0.005);
    expect(RESIN_PRINTER_CHORD_PRESETS['formlabs-form-4'].chordToleranceMm).toBe(0.012);
  });

  it('X-10 binary and ASCII STL and 3MF exports are watertight with 0 open edges, honor chord tolerance, and apply shrink scale accurately', () => {
    const handles: ShapeId[] = [];
    try {
      // 1. Box casting pattern with C83600 shrink scale (1.0156)
      const boxId = kernel.createBox({ width: 40, depth: 25, height: 10 });
      handles.push(boxId);
      const boxMesh = kernel.tessellate(boxId, {
        linearDeflection: RESIN_PRINTER_CHORD_PRESETS['formlabs-form-4'].chordToleranceMm,
      });

      const audit = auditMeshWatertightness(boxMesh);
      expect(audit.isWatertight).toBe(true);
      expect(audit.openBoundaryEdgeCount).toBe(0);
      expect(audit.nonManifoldEdgeCount).toBe(0);
      expect(audit.inconsistentWindingEdgeCount).toBe(0);
      expect(audit.degenerateTriangleCount).toBe(0);
      expect(audit.hasConsistentOutwardNormals).toBe(true);
      expect(audit.signedVolumeMm3).toBeCloseTo(10000, 2);

      // Binary STL with C83600 shrink scale
      const binStl1 = exportStl(boxMesh, {
        format: 'binary',
        solidName: 'BeltBuckleBlank',
        shrink: { presetId: 'C83600' },
      });
      const binStl2 = exportStl(boxMesh, {
        format: 'binary',
        solidName: 'BeltBuckleBlank',
        shrink: { presetId: 'C83600' },
      });
      expect(binStl1.payload).toBeInstanceOf(Uint8Array);
      expect(binStl1.payload).toEqual(binStl2.payload); // byte-deterministic
      expect(binStl1.shrink.source).toBe('reference-default');

      const parsedBin = parseBinaryStl(binStl1.payload as Uint8Array);
      const binAudit = auditMeshWatertightness(parsedBin);
      expect(binAudit.isWatertight).toBe(true);
      expect(binAudit.openBoundaryEdgeCount).toBe(0);
      // Expected scaled volume = 10000 * 1.0156^3 = 10475.33575... mm^3
      const expectedScaledVol = 10000 * 1.0156 ** 3;
      expect(Math.abs(binAudit.signedVolumeMm3 - expectedScaledVol) / expectedScaledVol).toBeLessThan(1e-5);
      expect(binStl1.boundsMaxMm[0]).toBeCloseTo(40 * 1.0156, 4);
      expect(binStl1.boundsMaxMm[1]).toBeCloseTo(25 * 1.0156, 4);
      expect(binStl1.boundsMaxMm[2]).toBeCloseTo(10 * 1.0156, 4);

      // ASCII STL with anisotropic custom DLP calibration around centroid
      const asciiStl = exportStl(boxMesh, {
        format: 'ascii',
        solidName: 'BuckleCalibrated',
        shrink: { customScale: [1.02, 1.01, 1.03], anchor: 'centroid' },
      });
      expect(typeof asciiStl.payload).toBe('string');
      expect((asciiStl.payload as string).startsWith('solid BuckleCalibrated\n')).toBe(true);
      expect((asciiStl.payload as string).trimEnd().endsWith('endsolid BuckleCalibrated')).toBe(true);
      // Centroid stays at (20, 12.5, 5); extents expand symmetrically
      expect(asciiStl.boundsMaxMm[0] - asciiStl.boundsMinMm[0]).toBeCloseTo(40 * 1.02, 4);
      expect(asciiStl.boundsMaxMm[1] - asciiStl.boundsMinMm[1]).toBeCloseTo(25 * 1.01, 4);
      expect(asciiStl.boundsMaxMm[2] - asciiStl.boundsMinMm[2]).toBeCloseTo(10 * 1.03, 4);
      expect((asciiStl.boundsMinMm[0] + asciiStl.boundsMaxMm[0]) * 0.5).toBeCloseTo(20, 4);

      // 3MF export with sterling-925 shrink preset + deterministic ZIP/CRC-32 verification
      const threeMf1 = exportThreeMf(boxMesh, {
        title: 'SilverBucklePattern',
        shrink: { presetId: 'sterling-925' },
      });
      const threeMf2 = exportThreeMf(boxMesh, {
        title: 'SilverBucklePattern',
        shrink: { presetId: 'sterling-925' },
      });
      expect(threeMf1.mimeType).toBe(THREEMF_MODEL_CONTENT_TYPE);
      expect(threeMf1.payload).toEqual(threeMf2.payload); // byte-deterministic ZIP
      expect(threeMf1.shrink.source).toBe('reference-default');
      expect(threeMf1.boundsMaxMm[0]).toBeCloseTo(40 * 1.03, 4);

      const zipEntries = readStoredZip(threeMf1.payload);
      expect(zipEntries.map((e) => e.path)).toEqual([
        '[Content_Types].xml',
        '_rels/.rels',
        '3D/3dmodel.model',
      ]);
      const contentTypesXml = decodeUtf8(zipEntries[0]!.data);
      const relsXml = decodeUtf8(zipEntries[1]!.data);
      const modelXml = decodeUtf8(zipEntries[2]!.data);
      expect(contentTypesXml).toContain(THREEMF_MODEL_CONTENT_TYPE);
      expect(relsXml).toContain('/3D/3dmodel.model');
      expect(modelXml).toContain('<model unit="millimeter"');
      expect(modelXml).toContain('<metadata name="SJCad.ShrinkPreset">sterling-925</metadata>');
      expect(modelXml).toContain('<metadata name="SJCad.ShrinkSource">reference-default</metadata>');
      expect(modelXml).toContain('<vertices>');
      expect(modelXml).toContain('<triangles>');

      // 2. Curved sphere tessellation honors resin-printer chord error <= setting & exports watertight STL/3MF
      const sphereId = kernel.createSphere({ radius: 10 });
      handles.push(sphereId);
      const chordTol = RESIN_PRINTER_CHORD_PRESETS['formlabs-form-4'].chordToleranceMm; // 0.012 mm
      const sphereMesh = kernel.tessellate(sphereId, { linearDeflection: chordTol });
      const sphereStl = exportStl(sphereMesh, {
        format: 'binary',
        solidName: 'ResinSphere',
      });
      expect(sphereStl.watertightness.isWatertight).toBe(true);
      expect(sphereStl.watertightness.openBoundaryEdgeCount).toBe(0);
      expect(sphereStl.watertightness.degenerateTriangleCount).toBe(0);
      const reparsedSphere = parseBinaryStl(sphereStl.payload as Uint8Array);
      const reparsedAudit = auditMeshWatertightness(reparsedSphere);
      expect(reparsedAudit.isWatertight).toBe(true);
      expect(reparsedAudit.openBoundaryEdgeCount).toBe(0);
      expect(reparsedAudit.degenerateTriangleCount).toBe(0);

      const sphere3mf = exportThreeMf(sphereMesh, { title: 'ResinSphere' });
      expect(sphere3mf.watertightnessReports[0]!.isWatertight).toBe(true);

      const maxChordErr = measureSphereMaxChordError(reparsedSphere, 10);
      expect(maxChordErr).toBeLessThanOrEqual(chordTol);
    } finally {
      for (const id of handles) {
        kernel.releaseShape(id);
      }
    }
  });

  it('detects non-watertight mesh with intentionally deleted triangle and rejects export with typed error', () => {
    const boxId = kernel.createBox({ width: 10, depth: 10, height: 10 });
    try {
      const fullMesh = kernel.tessellate(boxId);
      expect(fullMesh.triangleCount).toBeGreaterThanOrEqual(12);

      // Intentionally delete the last triangle (3 indices) to open a hole with 3 boundary edges
      const brokenMesh: TessellatedMesh = {
        positions: fullMesh.positions,
        normals: fullMesh.normals,
        indices: fullMesh.indices.slice(0, fullMesh.indices.length - 3),
        vertexCount: fullMesh.vertexCount,
        triangleCount: fullMesh.triangleCount - 1,
      };

      const report = auditMeshWatertightness(brokenMesh);
      expect(report.isWatertight).toBe(false);
      expect(report.openBoundaryEdgeCount).toBe(3);
      expect(report.issues.some((msg) => msg.includes('open boundary edges'))).toBe(true);

      let stlErr: unknown = null;
      try {
        exportStl(brokenMesh);
      } catch (err) {
        stlErr = err;
      }
      expect(stlErr).toBeInstanceOf(StlExportError);
      expect((stlErr as StlExportError).code).toBe('NON_WATERTIGHT_MESH');
      expect((stlErr as StlExportError).report?.openBoundaryEdgeCount).toBe(3);

      let mfErr: unknown = null;
      try {
        exportThreeMf(brokenMesh);
      } catch (err) {
        mfErr = err;
      }
      expect(mfErr).toBeInstanceOf(ThreeMfExportError);
      expect((mfErr as ThreeMfExportError).code).toBe('NON_WATERTIGHT_MESH');
      expect((mfErr as ThreeMfExportError).report?.openBoundaryEdgeCount).toBe(3);
    } finally {
      kernel.releaseShape(boxId);
    }
  });

  it('P-13 STL and 3MF watertight export pipeline leaves 0 active JS and WASM shape handles', () => {
    const cylId = kernel.createCylinder({ radius: 8, height: 20 });
    try {
      const mesh = kernel.tessellate(cylId, { linearDeflection: 0.01 });
      const stl = exportStl(mesh, { shrink: { presetId: '316L' } });
      const mf = exportThreeMf(mesh, { shrink: { presetId: '316L' } });
      expect(stl.watertightness.isWatertight).toBe(true);
      expect(mf.watertightnessReports[0]!.isWatertight).toBe(true);
    } finally {
      kernel.releaseShape(cylId);
    }
    assertZeroLeaks(kernel);
  });
});
