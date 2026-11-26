import { describe, expect, it } from 'vitest';
import type { Vec2, Vec3 } from '@sjcad/kernel';
import {
  createConeFrustumInput,
  project3DPointToFlat,
  resolveHideFlattenPreset,
  squishBackCurve,
  squishBackPoint,
  squishSurface,
  unrollRuledSurface,
  unrollSurface,
  UnrollError,
  type AnalyticCylinderInput,
  type RuledSurfaceInput,
  type SurfaceFrame3D,
  type TriangulatedSurfaceMesh,
} from '../../src/unroll/index.js';

const WORLD_FRAME: SurfaceFrame3D = {
  origin: [0, 0, 0],
  xAxis: [1, 0, 0],
  yAxis: [0, 1, 0],
  zAxis: [0, 0, 1],
};

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function buildSphericalCap(R: number, maxPhi: number, nRings = 8, nSectors = 24): TriangulatedSurfaceMesh {
  const vertCount = 1 + nRings * nSectors;
  const vertices3D = new Float64Array(vertCount * 3);
  vertices3D[2] = R;
  for (let r = 1; r <= nRings; r++) {
    const phi = (maxPhi * r) / nRings;
    for (let s = 0; s < nSectors; s++) {
      const th = (2 * Math.PI * s) / nSectors;
      const idx = 1 + (r - 1) * nSectors + s;
      vertices3D[3 * idx] = R * Math.sin(phi) * Math.cos(th);
      vertices3D[3 * idx + 1] = R * Math.sin(phi) * Math.sin(th);
      vertices3D[3 * idx + 2] = R * Math.cos(phi);
    }
  }
  const tris: number[] = [];
  for (let s = 0; s < nSectors; s++) {
    tris.push(0, 1 + s, 1 + ((s + 1) % nSectors));
  }
  for (let r = 1; r < nRings; r++) {
    const b0 = 1 + (r - 1) * nSectors;
    const b1 = 1 + r * nSectors;
    for (let s = 0; s < nSectors; s++) {
      const sn = (s + 1) % nSectors;
      tris.push(b0 + s, b1 + s, b1 + sn);
      tris.push(b0 + s, b1 + sn, b0 + sn);
    }
  }
  return { kind: 'mesh', vertices3D, triangles: Uint32Array.from(tris) };
}

/** Closed regular octahedron (genus 0, Euler χ = 2, zero boundary edges). */
function buildClosedOctahedronMesh(radiusMm = 30): TriangulatedSurfaceMesh {
  const vertices3D = new Float64Array([
    radiusMm, 0, 0,
    -radiusMm, 0, 0,
    0, radiusMm, 0,
    0, -radiusMm, 0,
    0, 0, radiusMm,
    0, 0, -radiusMm,
  ]);
  const triangles = new Uint32Array([
    4, 0, 2,
    4, 2, 1,
    4, 1, 3,
    4, 3, 0,
    5, 2, 0,
    5, 1, 2,
    5, 3, 1,
    5, 0, 3,
  ]);
  return { kind: 'mesh', vertices3D, triangles };
}

describe('M4.2 SquishBack 2D-to-3D Curve Mapping & Failure-Mode Guards (U-06)', () => {
  it('U-06 SquishBack curve round-trip on analytic cylinder and cone achieves <= 0.05 mm error', () => {
    // 1. Cylinder R=25, H=80
    const R = 25;
    const H = 80;
    const cyl: AnalyticCylinderInput = {
      kind: 'cylinder',
      radius: R,
      frame: WORLD_FRAME,
      uMin: 0,
      uMax: Math.PI,
      vMin: 0,
      vMax: H,
    };
    const cylRes = unrollSurface(cyl);

    // Build a 3D helical stitch curve on the cylinder surface -> project to 2D -> SquishBack to 3D
    const cylCurve3D: Vec3[] = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const u = 0.2 + t * (Math.PI - 0.4);
      const v = 10 + t * 60;
      cylCurve3D.push([R * Math.cos(u), R * Math.sin(u), v]);
    }
    const cylCurve2D: Vec2[] = cylCurve3D.map(
      (p) => project3DPointToFlat(cylRes.correspondence, p).point2D,
    );
    const cylBack = squishBackCurve(cylRes.correspondence, cylCurve2D);
    expect(cylBack.allInsideDomain).toBe(true);

    // Every sample point along the squished-back 3D curve lies exactly on the cylinder R=25
    let maxCylSurfErr = 0;
    for (const p of cylBack.points3D) {
      maxCylSurfErr = Math.max(maxCylSurfErr, Math.abs(Math.hypot(p[0], p[1]) - R));
    }
    expect(maxCylSurfErr).toBeLessThanOrEqual(0.05);
    expect(dist3(cylBack.points3D[0]!, cylCurve3D[0]!)).toBeLessThanOrEqual(0.05);
    expect(
      dist3(cylBack.points3D[cylBack.points3D.length - 1]!, cylCurve3D[cylCurve3D.length - 1]!),
    ).toBeLessThanOrEqual(0.05);

    // 2. Truncated cone frustum R1=40, R2=20, H=60
    const cone = createConeFrustumInput({ bottomRadiusMm: 40, topRadiusMm: 20, heightMm: 60 });
    const coneRes = unrollSurface(cone);
    const sinA = Math.sin(cone.semiAngleRad);
    const cosA = Math.cos(cone.semiAngleRad);
    const coneCurve3D: Vec3[] = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const u = 0.5 + t * 4.0;
      const v = 5 + t * 50;
      const r = cone.refRadius + v * sinA;
      const cu = Math.cos(u);
      const su = Math.sin(u);
      coneCurve3D.push([
        cone.frame.origin[0] +
          r * (cu * cone.frame.xAxis[0] + su * cone.frame.yAxis[0]) +
          v * cosA * cone.frame.zAxis[0],
        cone.frame.origin[1] +
          r * (cu * cone.frame.xAxis[1] + su * cone.frame.yAxis[1]) +
          v * cosA * cone.frame.zAxis[1],
        cone.frame.origin[2] +
          r * (cu * cone.frame.xAxis[2] + su * cone.frame.yAxis[2]) +
          v * cosA * cone.frame.zAxis[2],
      ]);
    }
    const coneCurve2D: Vec2[] = coneCurve3D.map(
      (p) => project3DPointToFlat(coneRes.correspondence, p).point2D,
    );
    const coneBack = squishBackCurve(coneRes.correspondence, coneCurve2D);
    expect(coneBack.allInsideDomain).toBe(true);
    expect(dist3(coneBack.points3D[0]!, coneCurve3D[0]!)).toBeLessThanOrEqual(0.05);
    expect(
      dist3(coneBack.points3D[coneBack.points3D.length - 1]!, coneCurve3D[coneCurve3D.length - 1]!),
    ).toBeLessThanOrEqual(0.05);
  });

  it('U-06 SquishBack curve round-trip on developable ruled strip achieves <= 0.05 mm error', () => {
    const R = 35;
    const ruled: RuledSurfaceInput = {
      kind: 'ruled',
      uMin: 0,
      uMax: Math.PI * 0.75,
      railA: (u) => [R * Math.cos(u), R * Math.sin(u), 0],
      railB: (u) => [R * Math.cos(u), R * Math.sin(u), 55 + 8 * Math.sin(u)],
    };
    const res = unrollRuledSurface(ruled, { precisionProfile: 'machining' });

    const curve3D: Vec3[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const u = 0.15 + t * (Math.PI * 0.75 - 0.3);
      const v = 0.25 + 0.5 * t;
      const a = ruled.railA!(u);
      const b = ruled.railB!(u);
      curve3D.push([
        a[0] + v * (b[0] - a[0]),
        a[1] + v * (b[1] - a[1]),
        a[2] + v * (b[2] - a[2]),
      ]);
    }

    const curve2D = curve3D.map((p) => project3DPointToFlat(res.correspondence, p).point2D);
    const back = squishBackCurve(res.correspondence, curve2D);
    expect(back.allInsideDomain).toBe(true);

    // Every round-tripped sample point stays within 0.05 mm of the cylindrical ruled surface
    let maxErr = 0;
    for (const p of back.points3D) {
      maxErr = Math.max(maxErr, Math.abs(Math.hypot(p[0], p[1]) - R));
    }
    expect(maxErr).toBeLessThanOrEqual(0.05);
    expect(dist3(back.points3D[0]!, curve3D[0]!)).toBeLessThanOrEqual(0.05);
    expect(
      dist3(back.points3D[back.points3D.length - 1]!, curve3D[curve3D.length - 1]!),
    ).toBeLessThanOrEqual(0.05);
  });

  it('U-06 SquishBack curve round-trip on doubly-curved spherical cap and hyperbolic saddle achieves <= 0.05 mm error', () => {
    const R = 50;
    const cap = buildSphericalCap(R, Math.PI / 4, 8, 24);
    const res = squishSurface(cap, { elasticityPreset: 'leather-vegtan' });

    // Pick interior 3D mesh vertices forming a smooth path across the cap
    const sampleVerts = [0, 1 + 0, 1 + 24 + 2, 1 + 48 + 4, 1 + 96 + 6];
    const pts3D: Vec3[] = sampleVerts.map((v) => [
      res.correspondence.vertices3D[3 * v]!,
      res.correspondence.vertices3D[3 * v + 1]!,
      res.correspondence.vertices3D[3 * v + 2]!,
    ]);

    // Round-trip: 3D -> flat 2D -> SquishBack 3D
    const pts2D: Vec2[] = [];
    for (const p3 of pts3D) {
      const proj = project3DPointToFlat(res.correspondence, p3);
      expect(proj.distanceToSurfaceMm).toBeLessThanOrEqual(1e-6);
      pts2D.push(proj.point2D);
      const singleBack = squishBackPoint(res.correspondence, proj.point2D);
      expect(singleBack.isInsideDomain).toBe(true);
      expect(dist3(singleBack.point3D, p3)).toBeLessThanOrEqual(0.05);
    }

    const curveBack = squishBackCurve(res.correspondence, pts2D);
    expect(curveBack.allInsideDomain).toBe(true);
    expect(curveBack.points3D.length).toBeGreaterThanOrEqual(pts2D.length);
    expect(dist3(curveBack.points3D[0]!, pts3D[0]!)).toBeLessThanOrEqual(0.05);
    expect(
      dist3(curveBack.points3D[curveBack.points3D.length - 1]!, pts3D[pts3D.length - 1]!),
    ).toBeLessThanOrEqual(0.05);

    // Every split point along the SquishBack curve lies strictly on the 3D triangle mesh
    for (const p of curveBack.points3D) {
      const backProj = project3DPointToFlat(res.correspondence, p);
      expect(backProj.distanceToSurfaceMm).toBeLessThanOrEqual(0.05);
    }

    // Also verify hyperbolic saddle z = 0.005*(x^2 - y^2) round-trip <= 0.05 mm
    const gridN = 6;
    const stride = gridN + 1;
    const saddleVerts = new Float64Array(stride * stride * 3);
    for (let j = 0; j <= gridN; j++) {
      const y = -30 + (60 * j) / gridN;
      for (let i = 0; i <= gridN; i++) {
        const x = -30 + (60 * i) / gridN;
        const idx = j * stride + i;
        saddleVerts[3 * idx] = x;
        saddleVerts[3 * idx + 1] = y;
        saddleVerts[3 * idx + 2] = 0.005 * (x * x - y * y);
      }
    }
    const saddleTris: number[] = [];
    for (let j = 0; j < gridN; j++) {
      for (let i = 0; i < gridN; i++) {
        const v00 = j * stride + i;
        const v10 = v00 + 1;
        const v01 = (j + 1) * stride + i;
        const v11 = v01 + 1;
        saddleTris.push(v00, v10, v11, v00, v11, v01);
      }
    }
    const saddleRes = squishSurface(
      { kind: 'mesh', vertices3D: saddleVerts, triangles: Uint32Array.from(saddleTris) },
      { elasticityPreset: 'leather-chrome' },
    );
    const diagVerts = [stride + 1, 2 * stride + 2, 3 * stride + 3, 4 * stride + 4, 5 * stride + 5];
    const saddlePts3D: Vec3[] = diagVerts.map((v) => [
      saddleVerts[3 * v]!,
      saddleVerts[3 * v + 1]!,
      saddleVerts[3 * v + 2]!,
    ]);
    const saddlePts2D = saddlePts3D.map(
      (p) => project3DPointToFlat(saddleRes.correspondence, p).point2D,
    );
    const saddleBack = squishBackCurve(saddleRes.correspondence, saddlePts2D);
    expect(saddleBack.allInsideDomain).toBe(true);
    expect(dist3(saddleBack.points3D[0]!, saddlePts3D[0]!)).toBeLessThanOrEqual(0.05);
    expect(
      dist3(saddleBack.points3D[saddleBack.points3D.length - 1]!, saddlePts3D[saddlePts3D.length - 1]!),
    ).toBeLessThanOrEqual(0.05);
    for (const p of saddleBack.points3D) {
      expect(project3DPointToFlat(saddleRes.correspondence, p).distanceToSurfaceMm).toBeLessThanOrEqual(0.05);
    }
  });

  it('rejects degenerate triangles, non-manifold edges, closed meshes without autoCutSeams, invalid params, and out-of-domain SquishBack points cleanly', () => {
    // 1. Degenerate zero-area triangle
    const degenMesh: TriangulatedSurfaceMesh = {
      kind: 'mesh',
      vertices3D: new Float64Array([0, 0, 0, 10, 0, 0, 20, 0, 0]),
      triangles: new Uint32Array([0, 1, 2]),
    };
    expect(() => squishSurface(degenMesh)).toThrow(UnrollError);
    try {
      squishSurface(degenMesh);
    } catch (err) {
      expect((err as UnrollError).code).toBe('DEGENERATE_MESH');
    }

    // 2. Non-manifold edge shared by 3 triangles
    const nonManifold: TriangulatedSurfaceMesh = {
      kind: 'mesh',
      vertices3D: new Float64Array([
        0, 0, 0,
        10, 0, 0,
        5, 10, 0,
        5, -10, 0,
        5, 0, 10,
      ]),
      triangles: new Uint32Array([
        0, 1, 2,
        1, 0, 3,
        0, 1, 4,
      ]),
    };
    expect(() => squishSurface(nonManifold)).toThrow(UnrollError);
    try {
      squishSurface(nonManifold);
    } catch (err) {
      expect((err as UnrollError).code).toBe('NON_MANIFOLD_TOPOLOGY');
    }

    // 3. Closed mesh without disk topology throws when autoCutSeams is disabled
    const closedOct = buildClosedOctahedronMesh(30);
    expect(() => squishSurface(closedOct, { autoCutSeams: false })).toThrow(UnrollError);
    try {
      squishSurface(closedOct, { autoCutSeams: false });
    } catch (err) {
      expect((err as UnrollError).code).toBe('NON_MANIFOLD_TOPOLOGY');
    }

    // ...and succeeds cleanly with autoCutSeams: true
    const cutOct = squishSurface(closedOct, { autoCutSeams: true, elasticityPreset: 'rigid' });
    expect(cutOct.correspondence.seamVertexPairs.length).toBeGreaterThan(0);
    expect(cutOct.strain.invertedTriangleCount).toBe(0);
    expect(cutOct.warnings.length).toBeGreaterThan(0);

    // 4. Non-positive radius / invalid cone angle / apex crossing
    expect(() =>
      unrollSurface({
        kind: 'cylinder',
        radius: -5,
        frame: WORLD_FRAME,
        uMin: 0,
        uMax: Math.PI,
        vMin: 0,
        vMax: 50,
      }),
    ).toThrow(UnrollError);

    expect(() =>
      unrollSurface({
        kind: 'cone',
        refRadius: 10,
        semiAngleRad: Math.PI / 2,
        frame: WORLD_FRAME,
        uMin: 0,
        uMax: Math.PI,
        vMin: 0,
        vMax: 50,
      }),
    ).toThrow(UnrollError);

    expect(() =>
      unrollSurface({
        kind: 'cone',
        refRadius: 10,
        semiAngleRad: Math.PI / 6,
        frame: WORLD_FRAME,
        uMin: 0,
        uMax: Math.PI,
        vMin: -30, // rho = 20 - 30 = -10 crosses apex!
        vMax: 20,
      }),
    ).toThrow(UnrollError);

    // 5. mode: 'unroll-exact' on doubly-curved cap throws INVALID_SURFACE
    const cap = buildSphericalCap(50, Math.PI / 4, 4, 12);
    expect(() => unrollSurface(cap, { mode: 'unroll-exact' })).toThrow(UnrollError);

    // 6. Out-of-domain SquishBack throws OUT_OF_DOMAIN by default, or clamps with diagnostics
    const capRes = squishSurface(cap, { elasticityPreset: 'rigid' });
    expect(() => squishBackPoint(capRes.correspondence, [5000, 5000])).toThrow(UnrollError);
    try {
      squishBackPoint(capRes.correspondence, [5000, 5000]);
    } catch (err) {
      expect((err as UnrollError).code).toBe('OUT_OF_DOMAIN');
    }

    const clamped = squishBackPoint(capRes.correspondence, [5000, 5000], {
      clampToNearestBoundary: true,
    });
    expect(clamped.isInsideDomain).toBe(false);
    expect(clamped.distanceToBoundaryMm).toBeGreaterThan(1000);
    expect(Number.isFinite(clamped.point3D[0])).toBe(true);
    expect(Number.isFinite(clamped.point3D[1])).toBe(true);
    expect(Number.isFinite(clamped.point3D[2])).toBe(true);

    // 7. Unknown hide ID or negative stretch override throws UnrollError
    expect(() => resolveHideFlattenPreset('non-existent-hide')).toThrow(UnrollError);
    expect(() =>
      resolveHideFlattenPreset('horween-veg-retan-full-grain', {
        stretchAlongBackbonePct: -1,
      }),
    ).toThrow(UnrollError);
  });
});
