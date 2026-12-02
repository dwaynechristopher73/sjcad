import { describe, expect, it } from 'vitest';
import type { TessellatedMesh } from '@sjcad/kernel';
import {
  auditMeshWatertightness,
  createDeterministicZip,
  exportStl,
  exportThreeMf,
  exportToSvg,
} from '../../src/index.js';
import {
  ALL_CALIBRATION_COUPON_IDS,
  generateCalibrationCoupon,
  MAX_VERIFY_TRIANGLES,
  parseStlBytes,
  parseThreeMfBytes,
  verifyLaser2DArtifact,
  verifyMesh3dpArtifact,
} from '../../src/verify/index.js';

/** Build a clean watertight axis-aligned box mesh [0,w] x [0,d] x [0,h]. */
function makeBoxMesh(w: number, d: number, h: number): TessellatedMesh {
  const v = [
    [0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0],
    [0, 0, h], [w, 0, h], [w, d, h], [0, d, h],
  ] as const;
  const tris: readonly (readonly [number, number, number])[] = [
    [0, 2, 1], [0, 3, 2], // bottom -Z
    [4, 5, 6], [4, 6, 7], // top +Z
    [0, 1, 5], [0, 5, 4], // front -Y
    [2, 3, 7], [2, 7, 6], // back +Y
    [0, 4, 7], [0, 7, 3], // left -X
    [1, 2, 6], [1, 6, 5], // right +X
  ];
  const positions = new Float32Array(tris.length * 9);
  const normals = new Float32Array(tris.length * 9);
  const indices = new Uint32Array(tris.length * 3);
  for (let t = 0; t < tris.length; t += 1) {
    const [ia, ib, ic] = tris[t]!;
    const a = v[ia]!;
    const b = v[ib]!;
    const c = v[ic]!;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    const base = t * 9;
    positions.set([a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]], base);
    for (let k = 0; k < 3; k += 1) {
      normals[base + k * 3] = nx / len;
      normals[base + k * 3 + 1] = ny / len;
      normals[base + k * 3 + 2] = nz / len;
      indices[t * 3 + k] = t * 3 + k;
    }
  }
  return { positions, normals, indices, vertexCount: tris.length * 3, triangleCount: tris.length };
}

/** Build a watertight overhang prism whose underside slopes 60 deg from vertical (shallow 30 deg from horiz). */
function makeOverhangMesh(): TessellatedMesh {
  // Base [0,20]x[0,20] at Z=0..5, then overhangs +X by 17.32 mm over Z=5..15 -> tan(60 deg) = 1.732
  // Simpler exact closed wedge: top X in [0, 25], Z=15; bottom X in [0, 8], Z=0 -> right face goes (8,0) -> (25,15):
  // dx = 17, dz = 15 => overhang from vertical = atan2(17, 15) = 48.6 deg; use dx=26, dz=15 => 60.0 deg!
  const v = [
    [0, 0, 0], [8, 0, 0], [8, 20, 0], [0, 20, 0],
    [0, 0, 15], [34, 0, 15], [34, 20, 15], [0, 20, 15],
  ] as const;
  const tris: readonly (readonly [number, number, number])[] = [
    [0, 2, 1], [0, 3, 2],
    [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4],
    [2, 3, 7], [2, 7, 6],
    [0, 4, 7], [0, 7, 3],
    [1, 2, 6], [1, 6, 5],
  ];
  const positions = new Float32Array(tris.length * 9);
  const normals = new Float32Array(tris.length * 9);
  const indices = new Uint32Array(tris.length * 3);
  for (let t = 0; t < tris.length; t += 1) {
    const [ia, ib, ic] = tris[t]!;
    const a = v[ia]!;
    const b = v[ib]!;
    const c = v[ic]!;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    const base = t * 9;
    positions.set([a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]], base);
    for (let k = 0; k < 3; k += 1) {
      normals[base + k * 3] = nx / len;
      normals[base + k * 3 + 1] = ny / len;
      normals[base + k * 3 + 2] = nz / len;
      indices[t * 3 + k] = t * 3 + k;
    }
  }
  return { positions, normals, indices, vertexCount: tris.length * 3, triangleCount: tris.length };
}

describe('OR-15 Class 3 3D Printer Verifier (VM-3DP-01..05) & Adversarial Traps', () => {
  it('passes clean binary STL, ASCII STL, and 3MF round-trips across DLP/FDM/SLS presets with OR-16 scale & flask fit', () => {
    const cube = makeBoxMesh(20, 20, 20);
    const binStl = exportStl(cube, {
      format: 'binary',
      shrink: { presetId: 'C83600', anchor: 'origin' },
    });
    const binRep = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: binStl.payload as Uint8Array,
      nominalBoundsMm: { min: [0, 0, 0], max: [20, 20, 20] },
      nominalVolumeMm3: 8000,
      machineProfileId: 'elegoo-saturn-4-ultra',
      chordToleranceMm: 0.004,
      compensationApplied: {
        materialId: 'C83600',
        scale: [1.0156, 1.0156, 1.0156],
        mode: 'shrinkage',
        source: 'export-mode-a',
      },
      castingFlaskId: 'flask-2.5x4',
    });
    expect(binRep.overallStatus).toBe('PASS');
    expect(binRep.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-4);
    expect(binRep.checks).toHaveLength(5);
    expect(binRep.checks.every((c) => c.status === 'PASS')).toBe(true);

    // ASCII STL round-trip on Voron 2.4 FDM
    const asciiStl = exportStl(cube, { format: 'ascii' });
    const asciiRep = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: asciiStl.payload as string,
      nominalBoundsMm: { min: [0, 0, 0], max: [20, 20, 20] },
      machineProfileId: 'voron-2-4-fdm',
      chordToleranceMm: 0.05,
    });
    expect(asciiRep.overallStatus).toBe('PASS');
    expect(asciiRep.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-4);

    // 3MF OPC ZIP round-trip on Formlabs Form 4 & SLS PA12
    const threeMf = exportThreeMf([{ name: 'CalibrationCube', mesh: cube }], {
      title: 'Cube3MF',
      shrink: { presetId: 'C83600', anchor: 'centroid' },
    });
    const mfRep = verifyMesh3dpArtifact({
      format: '3mf',
      artifactBytes: threeMf.payload,
      nominalBoundsMm: { min: [0, 0, 0], max: [20, 20, 20] },
      nominalVolumeMm3: 8000,
      machineProfileId: 'formlabs-form-4',
      chordToleranceMm: 0.01,
      compensationApplied: {
        materialId: 'C83600',
        scale: [1.0156, 1.0156, 1.0156],
        mode: 'shrinkage',
        source: 'export-mode-a',
      },
      checkCastingFlaskFit: true,
    });
    expect(mfRep.overallStatus).toBe('PASS');
    expect(mfRep.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-4);

    // SLS PA12 self-supporting printer ignores overhang
    const slsStl = exportStl(makeOverhangMesh(), { format: 'binary' });
    const slsRep = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: slsStl.payload as Uint8Array,
      nominalBoundsMm: { min: [0, 0, 0], max: [34, 20, 15] },
      machineProfileId: 'sls-pa12-industrial',
      chordToleranceMm: 0.02,
    });
    expect(slsRep.overallStatus).toBe('PASS');
  });

  it('enforces MAX_VERIFY_TRIANGLES cap and rejects corrupt STL/3MF inputs cleanly', () => {
    const fakeHeader = new Uint8Array(84);
    new DataView(fakeHeader.buffer).setUint32(80, MAX_VERIFY_TRIANGLES + 1, true);
    expect(() => parseStlBytes(fakeHeader)).toThrow(RangeError);

    expect(() => parseStlBytes('not an stl payload')).toThrow();
    expect(() => parseStlBytes('solid bad\nfacet normal 0 0 1\nvertex 0 0 0\nendfacet\nendsolid bad')).toThrow();

    // Missing unit="millimeter" in 3MF -> VM-3DP-01 FAIL
    const badUnit3mf = createDeterministicZip([
      { path: '[Content_Types].xml', data: '<Types/>' },
      { path: '_rels/.rels', data: '<Relationships/>' },
      {
        path: '3D/3dmodel.model',
        data: '<model unit="inch"><resources><object id="1"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object></resources></model>',
      },
    ]);
    const parsedBadUnit = parseThreeMfBytes(badUnit3mf);
    expect(parsedBadUnit.unit).toBe('inch');
    const unitFail = verifyMesh3dpArtifact({
      format: '3mf',
      artifactBytes: badUnit3mf,
      nominalBoundsMm: { min: [0, 0, 0], max: [1, 1, 0] },
    });
    expect(unitFail.overallStatus).toBe('FAIL');
    expect(unitFail.checks.find((c) => c.id === 'VM-3DP-01')?.status).toBe('FAIL');

    // Corrupt ZIP bytes -> structured FAIL report without crashing
    const corruptRep = verifyMesh3dpArtifact({
      format: '3mf',
      artifactBytes: new Uint8Array([1, 2, 3, 4]),
      nominalBoundsMm: { min: [0, 0, 0], max: [10, 10, 10] },
    });
    expect(corruptRep.overallStatus).toBe('FAIL');
    expect(corruptRep.checks[0]?.id).toBe('VM-3DP-01');
  });

  it('TRAP VM-3DP-01: deleting 1 binary STL triangle (50 bytes) and decrementing uint32 count deterministically FAILs with 3 open boundary edges', () => {
    const cube = makeBoxMesh(20, 20, 20);
    const binStl = exportStl(cube, { format: 'binary' }).payload as Uint8Array;
    const origCount = new DataView(binStl.buffer, binStl.byteOffset, binStl.byteLength).getUint32(80, true);
    expect(origCount).toBe(12);

    // Delete last 50-byte triangle and decrement uint32 count to 11
    const tampered = binStl.slice(0, binStl.byteLength - 50);
    new DataView(tampered.buffer, tampered.byteOffset, tampered.byteLength).setUint32(80, origCount - 1, true);

    const report = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: tampered,
      nominalBoundsMm: { min: [0, 0, 0], max: [20, 20, 20] },
    });
    expect(report.overallStatus).toBe('FAIL');
    const c1 = report.checks.find((c) => c.id === 'VM-3DP-01');
    expect(c1?.status).toBe('FAIL');
    expect(c1?.measuredSummary).toContain('openEdges=3');
  });

  it('TRAP VM-3DP-02: exporting 1.0000x STL/3MF when OR-16 C83600 (1.0156x) was expected (or S^2 double-scaled) deterministically FAILs', () => {
    const box50 = makeBoxMesh(50, 50, 50);
    const unscaledStl = exportStl(box50, { format: 'binary' }).payload as Uint8Array;

    const missingScaleRep = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: unscaledStl,
      nominalBoundsMm: { min: [0, 0, 0], max: [50, 50, 50] },
      compensationApplied: {
        materialId: 'C83600',
        scale: [1.0156, 1.0156, 1.0156],
        mode: 'shrinkage',
        source: 'export-mode-a',
      },
    });
    expect(missingScaleRep.overallStatus).toBe('FAIL');
    const c2 = missingScaleRep.checks.find((c) => c.id === 'VM-3DP-02');
    expect(c2?.status).toBe('FAIL');
    expect(missingScaleRep.maxDimensionalErrorMm).toBeCloseTo(0.78, 3);

    // S^2 double-scaled rejection (1.0156^2 = 1.03144336 on 50 mm -> 51.572 mm vs expected 50.78 mm)
    const doubleScaled = exportThreeMf([{ name: 'DoubleScaled', mesh: makeBoxMesh(50 * 1.0156 * 1.0156, 50 * 1.0156 * 1.0156, 50 * 1.0156 * 1.0156) }]);
    const doubleRep = verifyMesh3dpArtifact({
      format: '3mf',
      artifactBytes: doubleScaled.payload,
      nominalBoundsMm: { min: [0, 0, 0], max: [50, 50, 50] },
      compensationApplied: {
        materialId: 'C83600',
        scale: [1.0156, 1.0156, 1.0156],
        mode: 'shrinkage',
        source: 'feature-tree-mode-b',
      },
    });
    expect(doubleRep.overallStatus).toBe('FAIL');
    expect(doubleRep.checks.find((c) => c.id === 'VM-3DP-02')?.status).toBe('FAIL');
  });

  it('TRAP VM-3DP-03: chordToleranceMm = 0.030 mm on Saturn 4 Ultra (19 um) FAILs and 0.010 mm WARNs', () => {
    const cube = makeBoxMesh(20, 20, 20);
    const stl = exportStl(cube, { format: 'binary' }).payload as Uint8Array;

    const failRep = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: stl,
      nominalBoundsMm: { min: [0, 0, 0], max: [20, 20, 20] },
      machineProfileId: 'elegoo-saturn-4-ultra',
      chordToleranceMm: 0.03,
    });
    expect(failRep.overallStatus).toBe('FAIL');
    expect(failRep.checks.find((c) => c.id === 'VM-3DP-03')?.status).toBe('FAIL');

    const warnRep = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: stl,
      nominalBoundsMm: { min: [0, 0, 0], max: [20, 20, 20] },
      machineProfileId: 'elegoo-saturn-4-ultra',
      chordToleranceMm: 0.01,
    });
    expect(warnRep.checks.find((c) => c.id === 'VM-3DP-03')?.status).toBe('WARN');
  });

  it('TRAP VM-3DP-04: build envelope overflow (250x150x240 mm on Saturn 4 Ultra) AND oversized 4x6 in investment flask deterministically FAIL', () => {
    const oversized = makeBoxMesh(250, 150, 240);
    const stlBig = exportStl(oversized, { format: 'binary' }).payload as Uint8Array;
    const envFail = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: stlBig,
      nominalBoundsMm: { min: [0, 0, 0], max: [250, 150, 240] },
      machineProfileId: 'elegoo-saturn-4-ultra',
    });
    expect(envFail.overallStatus).toBe('FAIL');
    expect(envFail.checks.find((c) => c.id === 'VM-3DP-04')?.status).toBe('FAIL');

    // Fits printer build volume (70x70x40 mm, diagonal ~99 mm > 81.6 mm max safe dia in 4x6 in flask) -> FAIL flask clearance
    const bigCast = makeBoxMesh(70, 70, 40);
    const stlCast = exportStl(bigCast, { format: 'binary' }).payload as Uint8Array;
    const flaskFail = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: stlCast,
      nominalBoundsMm: { min: [0, 0, 0], max: [70, 70, 40] },
      machineProfileId: 'elegoo-saturn-4-ultra',
      castingFlaskId: 'flask-4x6',
    });
    expect(flaskFail.overallStatus).toBe('FAIL');
    expect(flaskFail.checks.find((c) => c.id === 'VM-3DP-04')?.status).toBe('FAIL');

    // H9-T3 Defect 3 regression: 58.5x58.5x20.0 mm pattern has dia=82.73 mm -> 9.43 mm radial clearance (< 10.0 mm mandatory floor)
    // MUST return FAIL under BOTH explicit castingFlaskId: 'flask-4x6' AND generic checkCastingFlaskFit: true!
    const marginalCast = makeBoxMesh(58.5, 58.5, 20.0);
    const stlMarginal = exportStl(marginalCast, { format: 'binary' }).payload as Uint8Array;
    const explicitMarginalFail = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: stlMarginal,
      nominalBoundsMm: { min: [0, 0, 0], max: [58.5, 58.5, 20.0] },
      machineProfileId: 'elegoo-saturn-4-ultra',
      castingFlaskId: 'flask-4x6',
    });
    expect(explicitMarginalFail.overallStatus).toBe('FAIL');
    expect(explicitMarginalFail.checks.find((c) => c.id === 'VM-3DP-04')?.status).toBe('FAIL');

    const genericMarginalFail = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: stlMarginal,
      nominalBoundsMm: { min: [0, 0, 0], max: [58.5, 58.5, 20.0] },
      machineProfileId: 'elegoo-saturn-4-ultra',
      checkCastingFlaskFit: true,
    });
    expect(genericMarginalFail.overallStatus).toBe('FAIL');
    expect(genericMarginalFail.checks.find((c) => c.id === 'VM-3DP-04')?.status).toBe('FAIL');
  });

  it('TRAP VM-3DP-05: 0.25 mm thin wall on DLP (< 0.50 mm) deterministically FAILs and 60 deg overhang WARNs', () => {
    const thinPlate = makeBoxMesh(20, 20, 0.25);
    const thinStl = exportStl(thinPlate, { format: 'binary' }).payload as Uint8Array;
    const wallFail = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: thinStl,
      nominalBoundsMm: { min: [0, 0, 0], max: [20, 20, 0.25] },
      machineProfileId: 'elegoo-saturn-4-ultra',
    });
    expect(wallFail.overallStatus).toBe('FAIL');
    expect(wallFail.checks.find((c) => c.id === 'VM-3DP-05')?.status).toBe('FAIL');
    expect(wallFail.checks.find((c) => c.id === 'VM-3DP-05')?.measuredValueMm).toBeCloseTo(0.25, 3);

    // 60 deg downward-facing overhang on DLP (maxOverhangDeg = 35 deg) -> WARN
    const overhangStl = exportStl(makeOverhangMesh(), { format: 'binary' }).payload as Uint8Array;
    const overhangWarn = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: overhangStl,
      nominalBoundsMm: { min: [0, 0, 0], max: [34, 20, 15] },
      machineProfileId: 'elegoo-saturn-4-ultra',
    });
    expect(overhangWarn.checks.find((c) => c.id === 'VM-3DP-05')?.status).toBe('WARN');
  });
});

describe('OR-15 1-Click Calibration Coupon Generator (All 4 Measurement Kit Coupons)', () => {
  it('generates all 4 watertight / closed calibration coupons with exact nominal dimensions', () => {
    expect(ALL_CALIBRATION_COUPON_IDS).toHaveLength(4);

    // 1. Test 1 — Laser Kerf Coupon (50x50 mm plug + window, 0 kerf)
    const c1 = generateCalibrationCoupon('laser-kerf-test-1');
    expect(c1.document2D).toBeDefined();
    expect(c1.nominalFeatures['plugWidthMm']).toBe(50);
    expect(c1.nominalFeatures['windowWidthMm']).toBe(50);
    const c1Svg = exportToSvg(c1.document2D!);
    const c1Ver = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: c1Svg.content,
      nominalBoundsMm: { widthMm: 130, heightMm: 70 },
      expectedKerfMm: 0,
    });
    expect(c1Ver.overallStatus).toBe('PASS');

    // 2. Test 2 — Mold / Investment Casting Bar (50x12x3/6 mm, Ø6 mm bore, 2 deg draft)
    const c2 = generateCalibrationCoupon('mold-cast-bar-test-2');
    expect(c2.mesh3D).toBeDefined();
    const c2Wt = auditMeshWatertightness(c2.mesh3D!);
    expect(c2Wt.isWatertight).toBe(true);
    expect(c2Wt.openBoundaryEdgeCount).toBe(0);
    expect(c2Wt.nonManifoldEdgeCount).toBe(0);
    expect(c2Wt.inconsistentWindingEdgeCount).toBe(0);
    expect(c2Wt.degenerateTriangleCount).toBe(0);
    expect(c2Wt.signedVolumeMm3).toBeGreaterThan(2000);
    const c2Stl = exportStl(c2.mesh3D!, { format: 'binary' }).payload as Uint8Array;
    const c2Ver = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: c2Stl,
      nominalBoundsMm: c2.nominalBoundsMm,
      machineProfileId: 'elegoo-saturn-4-ultra',
      castingFlaskId: 'flask-3x5',
    });
    expect(c2Ver.overallStatus).toBe('PASS');
    expect(c2Ver.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-4);

    // 3. 3D Printer XYZ Cube (20x20x20 mm w/ Ø10 mm Z/X bores & 45 deg overhang notch)
    const c3 = generateCalibrationCoupon('printer-xyz-cube-3dp');
    expect(c3.mesh3D).toBeDefined();
    const c3Wt = auditMeshWatertightness(c3.mesh3D!);
    expect(c3Wt.isWatertight).toBe(true);
    expect(c3Wt.openBoundaryEdgeCount).toBe(0);
    expect(c3Wt.nonManifoldEdgeCount).toBe(0);
    expect(c3Wt.inconsistentWindingEdgeCount).toBe(0);
    expect(c3Wt.signedVolumeMm3).toBeGreaterThan(6000);
    const c3Mf = exportThreeMf([{ name: 'XYZCube', mesh: c3.mesh3D! }]);
    const c3Ver = verifyMesh3dpArtifact({
      format: '3mf',
      artifactBytes: c3Mf.payload,
      nominalBoundsMm: c3.nominalBoundsMm,
      machineProfileId: 'voron-2-4-fdm',
      chordToleranceMm: 0.05,
    });
    expect(c3Ver.checks.filter((c) => c.id !== 'VM-3DP-05').every((c) => c.status === 'PASS')).toBe(true);
    expect(c3Ver.checks.find((c) => c.id === 'VM-3DP-05')?.status).toBe('WARN'); // horizontal X-bore crown overhang
    expect(c3Ver.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-4);

    // On self-supporting SLS PA12, the exact same 3MF calibration cube passes all 5 checks cleanly
    const c3Sls = verifyMesh3dpArtifact({
      format: '3mf',
      artifactBytes: c3Mf.payload,
      nominalBoundsMm: c3.nominalBoundsMm,
      machineProfileId: 'sls-pa12-industrial',
      chordToleranceMm: 0.02,
    });
    expect(c3Sls.overallStatus).toBe('PASS');

    // 4. Test 6 — CNC Pocket & Boss Coupon (50x50x12 mm)
    const c4 = generateCalibrationCoupon('cnc-pocket-boss-test-6');
    expect(c4.mesh3D).toBeDefined();
    expect(c4.document2D).toBeDefined();
    const c4Wt = auditMeshWatertightness(c4.mesh3D!);
    expect(c4Wt.isWatertight).toBe(true);
    expect(c4Wt.openBoundaryEdgeCount).toBe(0);
    expect(c4Wt.nonManifoldEdgeCount).toBe(0);
    expect(c4Wt.inconsistentWindingEdgeCount).toBe(0);
    // Exact analytical volume: 50*50*12 - (30*30 - 14*14)*4 = 30000 - 2816 = 27184 mm^3
    expect(c4Wt.signedVolumeMm3).toBeCloseTo(27184, 3);
  });
});
