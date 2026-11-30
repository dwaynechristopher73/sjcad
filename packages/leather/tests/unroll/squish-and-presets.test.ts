import { describe, expect, it } from 'vitest';
import { OWNER_HIDE_LIBRARY } from '../../src/hide-library.js';
import {
  classifyDevelopability,
  resolveHideFlattenPreset,
  squishSurface,
  unrollSurface,
  validateStrainAgainstHidePreset,
  type SquishElasticityPreset,
  type TriangulatedSurfaceMesh,
} from '../../src/unroll/index.js';

/**
 * Build a rotationally symmetric spherical cap mesh (`R = 50 mm`, `maxPolarAngleRad = 45°`):
 * vertex 0 = apex `(0, 0, R)`, followed by `nRings` concentric rings of `nSectors` vertices.
 */
function buildSymmetricSphericalCapMesh(
  radiusMm: number,
  maxPolarAngleRad: number,
  nRings = 8,
  nSectors = 24,
): TriangulatedSurfaceMesh {
  const vertCount = 1 + nRings * nSectors;
  const vertices3D = new Float64Array(vertCount * 3);
  vertices3D[0] = 0;
  vertices3D[1] = 0;
  vertices3D[2] = radiusMm;

  for (let r = 1; r <= nRings; r++) {
    const phi = (maxPolarAngleRad * r) / nRings;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    for (let s = 0; s < nSectors; s++) {
      const theta = (2 * Math.PI * s) / nSectors;
      const idx = 1 + (r - 1) * nSectors + s;
      vertices3D[3 * idx] = radiusMm * sinP * Math.cos(theta);
      vertices3D[3 * idx + 1] = radiusMm * sinP * Math.sin(theta);
      vertices3D[3 * idx + 2] = radiusMm * cosP;
    }
  }

  const tris: number[] = [];
  // Apex fan
  for (let s = 0; s < nSectors; s++) {
    const a = 1 + s;
    const b = 1 + ((s + 1) % nSectors);
    tris.push(0, a, b);
  }
  // Concentric ring bands
  for (let r = 1; r < nRings; r++) {
    const base0 = 1 + (r - 1) * nSectors;
    const base1 = 1 + r * nSectors;
    for (let s = 0; s < nSectors; s++) {
      const sNext = (s + 1) % nSectors;
      const a0 = base0 + s;
      const b0 = base0 + sNext;
      const a1 = base1 + s;
      const b1 = base1 + sNext;
      tris.push(a0, a1, b1);
      tris.push(a0, b1, b0);
    }
  }

  return {
    kind: 'mesh',
    patternId: 'spherical-cap-45deg',
    vertices3D,
    triangles: Uint32Array.from(tris),
  };
}

/**
 * Build a 4-way mirror-symmetric hyperbolic saddle mesh `z = c * (x^2 - y^2)` on `[-half, half]^2`
 * using a union-jack (center-vertex per quad) triangulation so the triangulation itself is
 * strictly symmetric under `x -> -x` and `y -> -y`.
 */
function buildSymmetricSaddleMesh(
  halfExtentMm = 40,
  curvatureCoeff = 0.005,
  gridN = 8,
): TriangulatedSurfaceMesh {
  const cornerStride = gridN + 1;
  const cornerCount = cornerStride * cornerStride;
  const centerCount = gridN * gridN;
  const vertCount = cornerCount + centerCount;
  const vertices3D = new Float64Array(vertCount * 3);

  const evalZ = (x: number, y: number): number => curvatureCoeff * (x * x - y * y);

  for (let j = 0; j <= gridN; j++) {
    const y = -halfExtentMm + (2 * halfExtentMm * j) / gridN;
    for (let i = 0; i <= gridN; i++) {
      const x = -halfExtentMm + (2 * halfExtentMm * i) / gridN;
      const idx = j * cornerStride + i;
      vertices3D[3 * idx] = x;
      vertices3D[3 * idx + 1] = y;
      vertices3D[3 * idx + 2] = evalZ(x, y);
    }
  }

  const tris: number[] = [];
  for (let j = 0; j < gridN; j++) {
    const yc = -halfExtentMm + (2 * halfExtentMm * (j + 0.5)) / gridN;
    for (let i = 0; i < gridN; i++) {
      const xc = -halfExtentMm + (2 * halfExtentMm * (i + 0.5)) / gridN;
      const cIdx = cornerCount + j * gridN + i;
      vertices3D[3 * cIdx] = xc;
      vertices3D[3 * cIdx + 1] = yc;
      vertices3D[3 * cIdx + 2] = evalZ(xc, yc);

      const v00 = j * cornerStride + i;
      const v10 = v00 + 1;
      const v01 = (j + 1) * cornerStride + i;
      const v11 = v01 + 1;

      // 4 CCW triangles around quad center
      tris.push(v00, v10, cIdx);
      tris.push(v10, v11, cIdx);
      tris.push(v11, v01, cIdx);
      tris.push(v01, v00, cIdx);
    }
  }

  return {
    kind: 'mesh',
    patternId: 'hyperbolic-saddle',
    vertices3D,
    triangles: Uint32Array.from(tris),
  };
}

describe('M4.2 Tier 3 Doubly-Curved Squish Flattening & Elasticity Presets (U-04, U-05, OR-13)', () => {
  it('U-04 doubly-curved spherical cap (R=50 mm, 45 deg) flattens with 0 inverted tris, radial symmetry <= 1e-6, and SVD strain map', () => {
    const nRings = 8;
    const nSectors = 24;
    const cap = buildSymmetricSphericalCapMesh(50, Math.PI / 4, nRings, nSectors);

    const cls = classifyDevelopability(cap);
    expect(cls.developabilityClass).toBe('doubly-curved');
    expect(cls.maxGaussianCurvatureDimensionless).toBeGreaterThan(1e-3);

    const res = unrollSurface(cap, { elasticityPreset: 'rigid' });
    expect(res.strain.developabilityClass).toBe('doubly-curved');
    expect(res.strain.algorithmUsed).toBe('lscm-arap');
    expect(res.strain.invertedTriangleCount).toBe(0);

    const triCount = cap.triangles.length / 3;
    expect(res.strain.perTriangleMaxStretch).toHaveLength(triCount);
    expect(res.strain.perTriangleMinStretch).toHaveLength(triCount);
    expect(res.strain.perTriangleArealStrain).toHaveLength(triCount);

    // Measure radial symmetry across all concentric rings relative to flattened apex (vertex 0)
    const v2 = res.correspondence.vertices2D;
    const ax = v2[0]!;
    const ay = v2[1]!;
    let maxRelRadialAsymmetry = 0;

    for (let r = 1; r <= nRings; r++) {
      let minRad = Number.POSITIVE_INFINITY;
      let maxRad = 0;
      for (let s = 0; s < nSectors; s++) {
        const idx = 1 + (r - 1) * nSectors + s;
        const rad = Math.hypot(v2[2 * idx]! - ax, v2[2 * idx + 1]! - ay);
        if (rad < minRad) minRad = rad;
        if (rad > maxRad) maxRad = rad;
      }
      const relSpread = (maxRad - minRad) / Math.max(maxRad, 1e-9);
      if (relSpread > maxRelRadialAsymmetry) {
        maxRelRadialAsymmetry = relSpread;
      }
    }
    expect(maxRelRadialAsymmetry).toBeLessThanOrEqual(1e-6);
  });

  it('U-04 doubly-curved symmetric hyperbolic saddle flattens with 0 inverted tris, mirror symmetry <= 1e-6, and SVD strain map', () => {
    const gridN = 8;
    const saddle = buildSymmetricSaddleMesh(40, 0.005, gridN);

    const cls = classifyDevelopability(saddle);
    expect(cls.developabilityClass).toBe('doubly-curved');

    const res = squishSurface(saddle, { elasticityPreset: 'rigid' });
    expect(res.strain.invertedTriangleCount).toBe(0);
    expect(res.strain.perTriangleArealStrain).toHaveLength(saddle.triangles.length / 3);

    // Measure mirror symmetry via centroid-centered radial distances of paired mirror corners
    // (i, j) vs (gridN - i, j) and (i, gridN - j) — invariant to rigid global rotation!
    const v2 = res.correspondence.vertices2D;
    const cornerStride = gridN + 1;
    const centerIdx = (gridN / 2) * cornerStride + gridN / 2;
    const cx = v2[2 * centerIdx]!;
    const cy = v2[2 * centerIdx + 1]!;

    let maxMirrorAsym = 0;
    for (let j = 0; j <= gridN; j++) {
      for (let i = 0; i <= gridN; i++) {
        const idx = j * cornerStride + i;
        const mxIdx = j * cornerStride + (gridN - i);
        const myIdx = (gridN - j) * cornerStride + i;

        const r0 = Math.hypot(v2[2 * idx]! - cx, v2[2 * idx + 1]! - cy);
        const rx = Math.hypot(v2[2 * mxIdx]! - cx, v2[2 * mxIdx + 1]! - cy);
        const ry = Math.hypot(v2[2 * myIdx]! - cx, v2[2 * myIdx + 1]! - cy);
        const scale = Math.max(40, r0);
        maxMirrorAsym = Math.max(maxMirrorAsym, Math.abs(r0 - rx) / scale, Math.abs(r0 - ry) / scale);
      }
    }
    expect(maxMirrorAsym).toBeLessThanOrEqual(1e-6);
  });

  it('U-05 all 5 ADR 006 elasticity presets (rigid, leather-vegtan, leather-chrome, stretch-only, compress-only) exhibit distinct stretch/compress bias', () => {
    const cap = buildSymmetricSphericalCapMesh(50, Math.PI / 4, 8, 24);
    const saddle = buildSymmetricSaddleMesh(40, 0.005, 8);
    const presets: readonly Exclude<SquishElasticityPreset, 'custom'>[] = [
      'rigid',
      'leather-vegtan',
      'leather-chrome',
      'stretch-only',
      'compress-only',
    ];

    const capResults = new Map<
      Exclude<SquishElasticityPreset, 'custom'>,
      ReturnType<typeof squishSurface>
    >();

    for (const preset of presets) {
      const capRes = squishSurface(cap, { elasticityPreset: preset });
      expect(capRes.strain.invertedTriangleCount).toBe(0);
      capResults.set(preset, capRes);

      const saddleRes = squishSurface(saddle, { elasticityPreset: preset });
      expect(saddleRes.strain.invertedTriangleCount).toBe(0);
    }

    const rigid = capResults.get('rigid')!;
    const vegtan = capResults.get('leather-vegtan')!;
    const chrome = capResults.get('leather-chrome')!;
    const stretchOnly = capResults.get('stretch-only')!;
    const compressOnly = capResults.get('compress-only')!;

    // compress-only suppresses positive stretch relative to rigid
    expect(compressOnly.strain.maxLinearStretchPct).toBeLessThan(rigid.strain.maxLinearStretchPct);
    expect(compressOnly.strain.area2DMm2).toBeLessThan(rigid.strain.area2DMm2);

    // stretch-only suppresses negative compression relative to rigid
    expect(stretchOnly.strain.maxLinearCompressionPct).toBeLessThan(
      rigid.strain.maxLinearCompressionPct,
    );
    expect(stretchOnly.strain.area2DMm2).toBeGreaterThan(rigid.strain.area2DMm2);

    // leather-vegtan resists stretch more heavily than leather-chrome
    expect(vegtan.strain.maxLinearStretchPct).toBeLessThan(chrome.strain.maxLinearStretchPct);
    expect(vegtan.strain.area2DMm2).toBeLessThan(chrome.strain.area2DMm2);

    // custom weights preset works cleanly
    const customRes = squishSurface(cap, {
      elasticityPreset: 'custom',
      customWeights: {
        interiorStretchWeight: 8.0,
        interiorCompressWeight: 1.0,
        boundaryStretchWeight: 10.0,
        boundaryCompressWeight: 1.0,
        maxIterations: 40,
        convergenceDeltaMm: 1e-4,
      },
    });
    expect(customRes.strain.invertedTriangleCount).toBe(0);
    expect(customRes.strain.maxLinearStretchPct).toBeLessThan(chrome.strain.maxLinearStretchPct);
  }, '__stryker__' in globalThis ? 30_000 : 10_000);

  it('OR-13 resolveHideFlattenPreset preserves undefined unmeasured stretch limits and supports caller overrides', () => {
    const cap = buildSymmetricSphericalCapMesh(50, Math.PI / 4, 6, 18);

    // Every stocked owner hide has unmeasured stretch limits -> Zero-Fabrication rule
    for (const hide of OWNER_HIDE_LIBRARY) {
      const resolved = resolveHideFlattenPreset(hide);
      expect(resolved.elasticityPreset).toBe('leather-vegtan');
      expect(resolved.stretchAlongBackbonePct).toBeUndefined();
      expect(resolved.stretchAcrossBackbonePct).toBeUndefined();
      expect(resolved.wetMoldingStretchLimitPct).toBeUndefined();
      expect(resolved.hasMeasuredStretchLimits).toBe(false);
      expect(resolved.diagnostics.length).toBeGreaterThan(0);

      const flattened = squishSurface(cap, { elasticityPreset: resolved.elasticityPreset });
      const check = validateStrainAgainstHidePreset(flattened.strain, resolved);
      expect(check.withinLimits).toBeUndefined();
      expect(check.exceedsAlongBackboneLimit).toBeUndefined();
      expect(check.exceedsAcrossBackboneLimit).toBeUndefined();
      expect(check.exceedsWetMoldingLimit).toBeUndefined();
      expect(check.diagnostics.length).toBeGreaterThan(0);
    }

    // Lookup by hide ID + caller-supplied shop measurement overrides
    const measured = resolveHideFlattenPreset('wickett-and-craig-veg-tan-bridle', {
      stretchAlongBackbonePct: 1.5,
      stretchAcrossBackbonePct: 3.5,
      wetMoldingStretchLimitPct: 8.0,
    });
    expect(measured.hasMeasuredStretchLimits).toBe(true);
    expect(measured.stretchAlongBackbonePct).toBe(1.5);
    expect(measured.stretchAcrossBackbonePct).toBe(3.5);
    expect(measured.wetMoldingStretchLimitPct).toBe(8.0);

    const flattened = squishSurface(cap, { elasticityPreset: measured.elasticityPreset });
    const wetCheck = validateStrainAgainstHidePreset(flattened.strain, measured, 'wet-molding');
    expect(wetCheck.withinLimits).toBe(true);
    expect(wetCheck.exceedsWetMoldingLimit).toBe(false);
  }, '__stryker__' in globalThis ? 30_000 : 10_000);
});
