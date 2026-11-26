/**
 * Internal pure-TypeScript 2D/3D vector math, frame validation, analytic 2x2 signed SVD,
 * and shared strain telemetry helpers for `@sjcad/leather` unrolling modules.
 */

import type { Vec2, Vec3 } from '@sjcad/kernel';
import {
  UnrollError,
  type BoundingBox2D,
  type SurfaceFrame3D,
  type UnrolledBoundaryEdge2D,
} from './unroll-schema.js';

export function isFiniteVec2(v: Vec2): boolean {
  return Number.isFinite(v[0]) && Number.isFinite(v[1]);
}

export function isFiniteVec3(v: Vec3): boolean {
  return Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
}

export function add3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scale3(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

export function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function norm3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

export function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function dist2(a: Vec2, b: Vec2): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function normalize3(v: Vec3, label: string): Vec3 {
  if (!isFiniteVec3(v)) {
    throw new UnrollError('INVALID_SURFACE', `${label} contains non-finite coordinates.`);
  }
  const len = norm3(v);
  if (len <= 1e-12) {
    throw new UnrollError('INVALID_SURFACE', `${label} has zero length.`);
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Validate and return an orthonormal right-handed `SurfaceFrame3D`. */
export function validateSurfaceFrame3D(frame: SurfaceFrame3D): SurfaceFrame3D {
  if (!isFiniteVec3(frame.origin)) {
    throw new UnrollError('INVALID_SURFACE', 'Surface frame origin contains non-finite values.');
  }
  const ex = normalize3(frame.xAxis, 'Surface frame xAxis');
  const ez = normalize3(frame.zAxis, 'Surface frame zAxis');
  if (Math.abs(dot3(ex, ez)) > 1e-3) {
    throw new UnrollError(
      'INVALID_SURFACE',
      'Surface frame xAxis and zAxis must be orthogonal.',
    );
  }
  const eyDerived = normalize3(cross3(ez, ex), 'Surface frame yAxis');
  const eyInput = normalize3(frame.yAxis, 'Surface frame yAxis');
  if (dot3(eyDerived, eyInput) < 1 - 1e-3) {
    throw new UnrollError(
      'INVALID_SURFACE',
      'Surface frame (xAxis, yAxis, zAxis) must form a right-handed orthonormal triad.',
    );
  }
  const exOrtho = normalize3(cross3(eyDerived, ez), 'Surface frame xAxis');
  return {
    origin: frame.origin,
    xAxis: exOrtho,
    yAxis: eyDerived,
    zAxis: ez,
  };
}

/** Validate plane axes and return a right-handed orthonormal triad `(xAxis, yAxis, zAxis)`. */
export function validatePlaneAxes(
  origin: Vec3,
  xAxis: Vec3,
  yAxis: Vec3,
): SurfaceFrame3D {
  if (!isFiniteVec3(origin)) {
    throw new UnrollError('INVALID_SURFACE', 'Plane origin contains non-finite values.');
  }
  const ex = normalize3(xAxis, 'Plane xAxis');
  const eyRaw = normalize3(yAxis, 'Plane yAxis');
  const zRaw = cross3(ex, eyRaw);
  const zLen = norm3(zRaw);
  if (zLen <= 1e-9) {
    throw new UnrollError('INVALID_SURFACE', 'Plane xAxis and yAxis are collinear.');
  }
  const ez: Vec3 = [zRaw[0] / zLen, zRaw[1] / zLen, zRaw[2] / zLen];
  const ey = normalize3(cross3(ez, ex), 'Plane yAxis');
  return { origin, xAxis: ex, yAxis: ey, zAxis: ez };
}

export function polylineLength2D(points: readonly Vec2[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist2(points[i - 1]!, points[i]!);
  }
  return total;
}

export function polylineLength3D(points: readonly Vec3[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist3(points[i - 1]!, points[i]!);
  }
  return total;
}

export function computeBoundingBox2D(
  edges: readonly UnrolledBoundaryEdge2D[],
  vertices2D?: Float64Array,
): BoundingBox2D {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const edge of edges) {
    for (const pt of edge.points) {
      if (pt[0] < minX) minX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] > maxY) maxY = pt[1];
    }
  }

  if (vertices2D !== undefined) {
    for (let i = 0; i < vertices2D.length; i += 2) {
      const x = vertices2D[i]!;
      const y = vertices2D[i + 1]!;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  if (!Number.isFinite(minX)) {
    return { min: [0, 0], max: [0, 0] };
  }
  return { min: [minX, minY], max: [maxX, maxY] };
}

export function computeEdgeErrorSummary(
  outerBoundary: readonly UnrolledBoundaryEdge2D[],
  innerHoles: readonly (readonly UnrolledBoundaryEdge2D[])[],
): {
  readonly maxBoundaryEdgeErrorMm: number;
  readonly maxBoundaryEdgeErrorPct: number;
  readonly rmsEdgeErrorMm: number;
} {
  let maxErr = 0;
  let maxPct = 0;
  let sumSq = 0;
  let count = 0;

  const visit = (edge: UnrolledBoundaryEdge2D): void => {
    if (edge.lengthErrorMm > maxErr) maxErr = edge.lengthErrorMm;
    if (edge.lengthErrorPct > maxPct) maxPct = edge.lengthErrorPct;
    sumSq += edge.lengthErrorMm * edge.lengthErrorMm;
    count += 1;
  };

  for (const edge of outerBoundary) {
    visit(edge);
  }
  for (const hole of innerHoles) {
    for (const edge of hole) {
      visit(edge);
    }
  }

  return {
    maxBoundaryEdgeErrorMm: maxErr,
    maxBoundaryEdgeErrorPct: maxPct,
    rmsEdgeErrorMm: count > 0 ? Math.sqrt(sumSq / count) : 0,
  };
}

/**
 * Exact closed-form 2x2 signed SVD:
 * `[[a, b], [c, d]] = U * diag(sigma1, sigma2) * V^T`
 * with `det(U) = det(V) = +1`, `sigma1 >= |sigma2|`, and `sign(sigma2) = sign(det)`.
 */
export interface Svd2x2Result {
  readonly u00: number;
  readonly u01: number;
  readonly u10: number;
  readonly u11: number;
  readonly v00: number;
  readonly v01: number;
  readonly v10: number;
  readonly v11: number;
  readonly sigma1: number;
  readonly sigma2: number;
  readonly det: number;
}

export function svd2x2Signed(a: number, b: number, c: number, d: number): Svd2x2Result {
  const e = 0.5 * (a + d);
  const f = 0.5 * (a - d);
  const g = 0.5 * (b + c);
  const h = 0.5 * (c - b);

  const q = Math.hypot(e, h);
  const r = Math.hypot(f, g);

  const sigma1 = q + r;
  const sigma2 = q - r;

  const alpha = q > 0 ? Math.atan2(h, e) : 0;
  const beta = r > 0 ? Math.atan2(g, f) : 0;

  const thetaL = 0.5 * (beta + alpha);
  const thetaR = 0.5 * (beta - alpha);

  const cL = Math.cos(thetaL);
  const sL = Math.sin(thetaL);
  const cR = Math.cos(thetaR);
  const sR = Math.sin(thetaR);

  return {
    u00: cL,
    u01: -sL,
    u10: sL,
    u11: cL,
    v00: cR,
    v01: -sR,
    v10: sR,
    v11: cR,
    sigma1,
    sigma2,
    det: a * d - b * c,
  };
}

export interface TriangleStrainSummary {
  readonly area3DMm2: number;
  readonly area2DMm2: number;
  readonly perTriangleMaxStretch: Float32Array;
  readonly perTriangleMinStretch: Float32Array;
  readonly perTriangleArealStrain: Float32Array;
  readonly maxLinearStretchPct: number;
  readonly maxLinearCompressionPct: number;
  readonly maxArealStrainPct: number;
  readonly invertedTriangleCount: number;
}

/**
 * Compute per-triangle SVD principal stretches `(sigma1 - 1, sigma2 - 1)`,
 * areal strain `(sigma1 * sigma2 - 1)`, total 3D/2D areas, and inverted triangle count
 * for a 3D-to-2D triangle correspondence mesh.
 */
export function computeMeshStrainSummary(
  vertices3D: Float64Array,
  vertices2D: Float64Array,
  triangles: Uint32Array,
): TriangleStrainSummary {
  const triCount = triangles.length / 3;
  const perTriangleMaxStretch = new Float32Array(triCount);
  const perTriangleMinStretch = new Float32Array(triCount);
  const perTriangleArealStrain = new Float32Array(triCount);

  let area3DTotal = 0;
  let area2DTotal = 0;
  let maxStretch = 0;
  let maxCompress = 0;
  let maxAreal = 0;
  let invertedCount = 0;

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;

    const p0x = vertices3D[3 * i0]!;
    const p0y = vertices3D[3 * i0 + 1]!;
    const p0z = vertices3D[3 * i0 + 2]!;

    const e1x = vertices3D[3 * i1]! - p0x;
    const e1y = vertices3D[3 * i1 + 1]! - p0y;
    const e1z = vertices3D[3 * i1 + 2]! - p0z;

    const e2x = vertices3D[3 * i2]! - p0x;
    const e2y = vertices3D[3 * i2 + 1]! - p0y;
    const e2z = vertices3D[3 * i2 + 2]! - p0z;

    const l1 = Math.hypot(e1x, e1y, e1z);
    if (l1 <= 1e-12) {
      invertedCount += 1;
      continue;
    }

    const p2xLocal = (e1x * e2x + e1y * e2y + e1z * e2z) / l1;
    const cx = e1y * e2z - e1z * e2y;
    const cy = e1z * e2x - e1x * e2z;
    const cz = e1x * e2y - e1y * e2x;
    const twoA3 = Math.hypot(cx, cy, cz);
    const p2yLocal = twoA3 / l1;
    if (p2yLocal <= 1e-12) {
      invertedCount += 1;
      continue;
    }

    const a3 = 0.5 * twoA3;
    area3DTotal += a3;

    const q0x = vertices2D[2 * i0]!;
    const q0y = vertices2D[2 * i0 + 1]!;
    const d1x = vertices2D[2 * i1]! - q0x;
    const d1y = vertices2D[2 * i1 + 1]! - q0y;
    const d2x = vertices2D[2 * i2]! - q0x;
    const d2y = vertices2D[2 * i2 + 1]! - q0y;

    const signedTwoA2 = d1x * d2y - d1y * d2x;
    area2DTotal += 0.5 * signedTwoA2;

    // Local 2D basis: P = [[l1, p2xLocal], [0, p2yLocal]]
    // P^{-1} = [[1/l1, -p2xLocal/(l1*p2yLocal)], [0, 1/p2yLocal]]
    // J = [d1, d2] * P^{-1}
    const invL1 = 1 / l1;
    const invP2y = 1 / p2yLocal;
    const j00 = d1x * invL1;
    const j10 = d1y * invL1;
    const j01 = (d2x - d1x * p2xLocal * invL1) * invP2y;
    const j11 = (d2y - d1y * p2xLocal * invL1) * invP2y;

    const svd = svd2x2Signed(j00, j01, j10, j11);
    if (svd.det <= 0 || svd.sigma2 <= 0) {
      invertedCount += 1;
    }

    const stretch1 = svd.sigma1 - 1;
    const stretch2 = svd.sigma2 - 1;
    const areal = svd.sigma1 * svd.sigma2 - 1;

    perTriangleMaxStretch[t] = stretch1;
    perTriangleMinStretch[t] = stretch2;
    perTriangleArealStrain[t] = areal;

    if (stretch1 > maxStretch) maxStretch = stretch1;
    if (-stretch2 > maxCompress) maxCompress = -stretch2;
    const absAreal = Math.abs(areal);
    if (absAreal > maxAreal) maxAreal = absAreal;
  }

  return {
    area3DMm2: area3DTotal,
    area2DMm2: area2DTotal,
    perTriangleMaxStretch,
    perTriangleMinStretch,
    perTriangleArealStrain,
    maxLinearStretchPct: maxStretch * 100,
    maxLinearCompressionPct: maxCompress * 100,
    maxArealStrainPct: maxAreal * 100,
    invertedTriangleCount: invertedCount,
  };
}

/** Project a 3D grain direction vector onto a flat 2D correspondence mesh (weighted average). */
export function projectGrainDirectionTo2D(
  grainDirection3D: Vec3 | undefined,
  vertices3D: Float64Array,
  vertices2D: Float64Array,
  triangles: Uint32Array,
): number {
  if (grainDirection3D === undefined) {
    return 0;
  }
  const g = normalize3(grainDirection3D, 'grainDirection3D');
  const triCount = triangles.length / 3;
  let sumX = 0;
  let sumY = 0;

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;

    const p0x = vertices3D[3 * i0]!;
    const p0y = vertices3D[3 * i0 + 1]!;
    const p0z = vertices3D[3 * i0 + 2]!;

    const e1x = vertices3D[3 * i1]! - p0x;
    const e1y = vertices3D[3 * i1 + 1]! - p0y;
    const e1z = vertices3D[3 * i1 + 2]! - p0z;

    const e2x = vertices3D[3 * i2]! - p0x;
    const e2y = vertices3D[3 * i2 + 1]! - p0y;
    const e2z = vertices3D[3 * i2 + 2]! - p0z;

    const l1 = Math.hypot(e1x, e1y, e1z);
    if (l1 <= 1e-12) continue;

    const u1x = e1x / l1;
    const u1y = e1y / l1;
    const u1z = e1z / l1;

    const p2x = e2x * u1x + e2y * u1y + e2z * u1z;
    const perpX = e2x - p2x * u1x;
    const perpY = e2y - p2x * u1y;
    const perpZ = e2z - p2x * u1z;
    const p2y = Math.hypot(perpX, perpY, perpZ);
    if (p2y <= 1e-12) continue;

    const u2x = perpX / p2y;
    const u2y = perpY / p2y;
    const u2z = perpZ / p2y;

    // Project grain vector into local tangent frame
    const gx = g[0] * u1x + g[1] * u1y + g[2] * u1z;
    const gy = g[0] * u2x + g[1] * u2y + g[2] * u2z;

    const q0x = vertices2D[2 * i0]!;
    const q0y = vertices2D[2 * i0 + 1]!;
    const d1x = vertices2D[2 * i1]! - q0x;
    const d1y = vertices2D[2 * i1 + 1]! - q0y;
    const d2x = vertices2D[2 * i2]! - q0x;
    const d2y = vertices2D[2 * i2 + 1]! - q0y;

    const invL1 = 1 / l1;
    const invP2y = 1 / p2y;
    const j00 = d1x * invL1;
    const j10 = d1y * invL1;
    const j01 = (d2x - d1x * p2x * invL1) * invP2y;
    const j11 = (d2y - d1y * p2x * invL1) * invP2y;

    const area = 0.5 * l1 * p2y;
    sumX += area * (j00 * gx + j01 * gy);
    sumY += area * (j10 * gx + j11 * gy);
  }

  if (Math.hypot(sumX, sumY) <= 1e-12) {
    return 0;
  }
  return Math.atan2(sumY, sumX);
}
