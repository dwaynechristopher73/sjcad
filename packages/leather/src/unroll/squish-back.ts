/**
 * Barycentric `SquishBack` 2D-to-3D & 3D-to-2D Surface Correspondence Engine (`U-06`).
 *
 * Maps 2D flat-pattern points and polylines (stitch lines, pocket boundaries, trim curves)
 * back onto the 3D surface (`squishBackPoint`, `squishBackCurve`) and projects 3D surface
 * points onto the 2D flat pattern (`project3DPointToFlat`).
 *
 * Uses exact closed-form analytic inverse when `correspondence.analyticInverse` is present
 * (Tier 1 plane/cylinder/cone) and a deterministic uniform 2D grid spatial index + exact
 * barycentric interpolation (with triangle-edge curve splitting) for Tier 2 ruled and
 * Tier 3 `Squish` triangulated correspondence maps.
 */

import type { Vec2, Vec3 } from '@sjcad/kernel';
import { cross3, dist2, isFiniteVec2, isFiniteVec3, norm3, sub3 } from './unroll-math.js';
import {
  UnrollError,
  type AnalyticInverseDescriptor,
  type SurfaceCorrespondenceMap,
} from './unroll-schema.js';

export interface SquishBackOptions {
  /** Tolerance in mm for boundary containment checks (default `1e-5 mm`). */
  readonly boundaryToleranceMm?: number | undefined;
  /**
   * When `false` (default), out-of-domain 2D points throw `UnrollError('OUT_OF_DOMAIN')`.
   * When `true`, clamps onto the nearest boundary triangle and sets `isInsideDomain = false`.
   */
  readonly clampToNearestBoundary?: boolean | undefined;
  /** Target 3D chord deflection in mm for curved analytic `squishBackCurve` subdivision (default `0.01 mm`). */
  readonly curveChordToleranceMm?: number | undefined;
}

export interface SquishBackPointResult {
  readonly point3D: Vec3;
  readonly normal3D: Vec3;
  /** Enclosing triangle index (`-1` when evaluated via exact analytic inverse). */
  readonly triangleIndex: number;
  readonly barycentric: readonly [number, number, number];
  readonly isInsideDomain: boolean;
  /** `0` when inside the 2D domain; positive distance in mm when clamped from outside. */
  readonly distanceToBoundaryMm: number;
}

export interface SquishBackCurveResult {
  readonly points3D: readonly Vec3[];
  readonly normals3D: readonly Vec3[];
  /** Index of the input 2D polyline segment that generated each output 3D point. */
  readonly sourceSegmentIndices: readonly number[];
  readonly allInsideDomain: boolean;
  readonly maxBoundaryDistanceMm: number;
}

export interface Project3DToFlatResult {
  readonly point2D: Vec2;
  readonly triangleIndex: number;
  readonly barycentric: readonly [number, number, number];
  readonly distanceToSurfaceMm: number;
}

interface GridSpatialIndex {
  readonly minX: number;
  readonly minY: number;
  readonly cellW: number;
  readonly cellH: number;
  readonly nx: number;
  readonly ny: number;
  readonly cells: readonly (readonly number[])[];
  readonly vertexNormals3D: Float64Array;
}

const spatialIndexCache = new WeakMap<SurfaceCorrespondenceMap, GridSpatialIndex>();

function getOrBuildSpatialIndex(correspondence: SurfaceCorrespondenceMap): GridSpatialIndex {
  const cached = spatialIndexCache.get(correspondence);
  if (cached !== undefined) {
    return cached;
  }

  const { vertices3D, vertices2D, triangles } = correspondence;
  const vertCount = vertices3D.length / 3;
  const triCount = triangles.length / 3;

  // Compute area-weighted smooth vertex normals in 3D
  const vertexNormals3D = new Float64Array(vertCount * 3);
  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    const p0: Vec3 = [vertices3D[3 * i0]!, vertices3D[3 * i0 + 1]!, vertices3D[3 * i0 + 2]!];
    const p1: Vec3 = [vertices3D[3 * i1]!, vertices3D[3 * i1 + 1]!, vertices3D[3 * i1 + 2]!];
    const p2: Vec3 = [vertices3D[3 * i2]!, vertices3D[3 * i2 + 1]!, vertices3D[3 * i2 + 2]!];
    const fn = cross3(sub3(p1, p0), sub3(p2, p0));
    for (const v of [i0, i1, i2] as const) {
      vertexNormals3D[3 * v] = vertexNormals3D[3 * v]! + fn[0];
      vertexNormals3D[3 * v + 1] = vertexNormals3D[3 * v + 1]! + fn[1];
      vertexNormals3D[3 * v + 2] = vertexNormals3D[3 * v + 2]! + fn[2];
    }
  }
  for (let v = 0; v < vertCount; v++) {
    const nx = vertexNormals3D[3 * v]!;
    const ny = vertexNormals3D[3 * v + 1]!;
    const nz = vertexNormals3D[3 * v + 2]!;
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-12) {
      vertexNormals3D[3 * v] = nx / len;
      vertexNormals3D[3 * v + 1] = ny / len;
      vertexNormals3D[3 * v + 2] = nz / len;
    } else {
      vertexNormals3D[3 * v + 2] = 1;
    }
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < vertices2D.length; i += 2) {
    const x = vertices2D[i]!;
    const y = vertices2D[i + 1]!;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 1;
    maxY = 1;
  }
  const spanX = Math.max(maxX - minX, 1e-6);
  const spanY = Math.max(maxY - minY, 1e-6);
  const gridDim = Math.max(4, Math.min(64, Math.ceil(Math.sqrt(Math.max(1, triCount)))));
  const nx = gridDim;
  const ny = gridDim;
  const cellW = spanX / nx;
  const cellH = spanY / ny;

  const cells: number[][] = Array.from({ length: nx * ny }, () => []);

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    const x0 = vertices2D[2 * i0]!;
    const y0 = vertices2D[2 * i0 + 1]!;
    const x1 = vertices2D[2 * i1]!;
    const y1 = vertices2D[2 * i1 + 1]!;
    const x2 = vertices2D[2 * i2]!;
    const y2 = vertices2D[2 * i2 + 1]!;

    const tMinX = Math.min(x0, x1, x2);
    const tMaxX = Math.max(x0, x1, x2);
    const tMinY = Math.min(y0, y1, y2);
    const tMaxY = Math.max(y0, y1, y2);

    const gx0 = Math.max(0, Math.min(nx - 1, Math.floor((tMinX - minX) / cellW)));
    const gx1 = Math.max(0, Math.min(nx - 1, Math.floor((tMaxX - minX) / cellW)));
    const gy0 = Math.max(0, Math.min(ny - 1, Math.floor((tMinY - minY) / cellH)));
    const gy1 = Math.max(0, Math.min(ny - 1, Math.floor((tMaxY - minY) / cellH)));

    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        cells[gy * nx + gx]!.push(t);
      }
    }
  }

  const built: GridSpatialIndex = {
    minX,
    minY,
    cellW,
    cellH,
    nx,
    ny,
    cells,
    vertexNormals3D,
  };
  spatialIndexCache.set(correspondence, built);
  return built;
}

/** Exact barycentric coordinates of 2D point `p` in triangle `(a, b, c)`. */
function barycentric2D(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
): readonly [number, number, number] | null {
  const v0x = bx - ax;
  const v0y = by - ay;
  const v1x = cx - ax;
  const v1y = cy - ay;
  const denom = v0x * v1y - v0y * v1x;
  if (Math.abs(denom) <= 1e-18) {
    return null;
  }
  const v2x = px - ax;
  const v2y = py - ay;
  const w1 = (v2x * v1y - v2y * v1x) / denom;
  const w2 = (v0x * v2y - v0y * v2x) / denom;
  const w0 = 1 - w1 - w2;
  return [w0, w1, w2];
}

/** Closest point on 2D triangle `(a, b, c)` returning barycentric weights & squared distance. */
function closestPointOnTriangle2D(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
): { readonly w: readonly [number, number, number]; readonly distSq: number } {
  const bary = barycentric2D(px, py, ax, ay, bx, by, cx, cy);
  if (bary !== null && bary[0] >= 0 && bary[1] >= 0 && bary[2] >= 0) {
    return { w: bary, distSq: 0 };
  }

  // Project onto each of the 3 edges
  const projectEdge = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): { readonly t: number; readonly dSq: number } => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-18 ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / lenSq)) : 0;
    const qx = x0 + t * dx;
    const qy = y0 + t * dy;
    return { t, dSq: (px - qx) * (px - qx) + (py - qy) * (py - qy) };
  };

  const e01 = projectEdge(ax, ay, bx, by);
  const e12 = projectEdge(bx, by, cx, cy);
  const e20 = projectEdge(cx, cy, ax, ay);

  if (e01.dSq <= e12.dSq && e01.dSq <= e20.dSq) {
    return { w: [1 - e01.t, e01.t, 0], distSq: e01.dSq };
  }
  if (e12.dSq <= e20.dSq) {
    return { w: [0, 1 - e12.t, e12.t], distSq: e12.dSq };
  }
  return { w: [e20.t, 0, 1 - e20.t], distSq: e20.dSq };
}

/** Closest point on 3D triangle `(p0, p1, p2)` (Ericson, Real-Time Collision Detection). */
function closestPointOnTriangle3D(
  p: Vec3,
  a: Vec3,
  b: Vec3,
  c: Vec3,
): { readonly w: readonly [number, number, number]; readonly distSq: number } {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abz = b[2] - a[2];
  const acx = c[0] - a[0];
  const acy = c[1] - a[1];
  const acz = c[2] - a[2];
  const apx = p[0] - a[0];
  const apy = p[1] - a[1];
  const apz = p[2] - a[2];

  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) {
    return { w: [1, 0, 0], distSq: apx * apx + apy * apy + apz * apz };
  }

  const bpx = p[0] - b[0];
  const bpy = p[1] - b[1];
  const bpz = p[2] - b[2];
  const d3 = abx * bpx + aby * bpy + abz * bpz;
  const d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) {
    return { w: [0, 1, 0], distSq: bpx * bpx + bpy * bpy + bpz * bpz };
  }

  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    const qx = a[0] + v * abx;
    const qy = a[1] + v * aby;
    const qz = a[2] + v * abz;
    return {
      w: [1 - v, v, 0],
      distSq: (p[0] - qx) ** 2 + (p[1] - qy) ** 2 + (p[2] - qz) ** 2,
    };
  }

  const cpx = p[0] - c[0];
  const cpy = p[1] - c[1];
  const cpz = p[2] - c[2];
  const d5 = abx * cpx + aby * cpy + abz * cpz;
  const d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) {
    return { w: [0, 0, 1], distSq: cpx * cpx + cpy * cpy + cpz * cpz };
  }

  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    const qx = a[0] + w * acx;
    const qy = a[1] + w * acy;
    const qz = a[2] + w * acz;
    return {
      w: [1 - w, 0, w],
      distSq: (p[0] - qx) ** 2 + (p[1] - qy) ** 2 + (p[2] - qz) ** 2,
    };
  }

  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    const qx = b[0] + w * (c[0] - b[0]);
    const qy = b[1] + w * (c[1] - b[1]);
    const qz = b[2] + w * (c[2] - b[2]);
    return {
      w: [0, 1 - w, w],
      distSq: (p[0] - qx) ** 2 + (p[1] - qy) ** 2 + (p[2] - qz) ** 2,
    };
  }

  const denom = 1 / (va + vb + vc);
  const v = vb * denom;
  const w = vc * denom;
  const u = 1 - v - w;
  const qx = u * a[0] + v * b[0] + w * c[0];
  const qy = u * a[1] + v * b[1] + w * c[1];
  const qz = u * a[2] + v * b[2] + w * c[2];
  return {
    w: [u, v, w],
    distSq: (p[0] - qx) ** 2 + (p[1] - qy) ** 2 + (p[2] - qz) ** 2,
  };
}

/** Exact closed-form inverse evaluation for untrimmed Tier 1 analytic surfaces. */
function tryAnalyticInverse(
  inv: AnalyticInverseDescriptor,
  point2D: Vec2,
  tolMm: number,
  clamp: boolean,
): SquishBackPointResult | null {
  if (inv.isTrimmed) {
    return null; // Fall back to exact barycentric mesh containment on trimmed patches
  }

  const [x, y] = point2D;

  switch (inv.kind) {
    case 'plane': {
      const clampedX = Math.max(inv.uMin, Math.min(inv.uMax, x));
      const clampedY = Math.max(inv.vMin, Math.min(inv.vMax, y));
      const dist = Math.hypot(x - clampedX, y - clampedY);
      const inside = dist <= tolMm;
      if (!inside && !clamp) {
        throw new UnrollError(
          'OUT_OF_DOMAIN',
          `2D point (${x.toFixed(4)}, ${y.toFixed(4)}) lies ${dist.toFixed(4)} mm outside analytic plane domain.`,
        );
      }
      const ex = inside ? x : clampedX;
      const ey = inside ? y : clampedY;
      return {
        point3D: [
          inv.origin[0] + ex * inv.xAxis[0] + ey * inv.yAxis[0],
          inv.origin[1] + ex * inv.xAxis[1] + ey * inv.yAxis[1],
          inv.origin[2] + ex * inv.xAxis[2] + ey * inv.yAxis[2],
        ],
        normal3D: inv.zAxis,
        triangleIndex: -1,
        barycentric: [1, 0, 0],
        isInsideDomain: inside,
        distanceToBoundaryMm: inside ? 0 : dist,
      };
    }

    case 'cylinder': {
      const xMax = inv.radius * (inv.uMax - inv.uMin);
      const yMax = inv.vMax - inv.vMin;
      const clampedX = Math.max(0, Math.min(xMax, x));
      const clampedY = Math.max(0, Math.min(yMax, y));
      const dist = Math.hypot(x - clampedX, y - clampedY);
      const inside = dist <= tolMm;
      if (!inside && !clamp) {
        throw new UnrollError(
          'OUT_OF_DOMAIN',
          `2D point (${x.toFixed(4)}, ${y.toFixed(4)}) lies ${dist.toFixed(4)} mm outside analytic cylinder domain.`,
        );
      }
      const ex = inside ? x : clampedX;
      const ey = inside ? y : clampedY;
      const u = inv.uMin + ex / inv.radius;
      const v = inv.vMin + ey;
      const cu = Math.cos(u);
      const su = Math.sin(u);
      const radial: Vec3 = [
        cu * inv.frame.xAxis[0] + su * inv.frame.yAxis[0],
        cu * inv.frame.xAxis[1] + su * inv.frame.yAxis[1],
        cu * inv.frame.xAxis[2] + su * inv.frame.yAxis[2],
      ];
      return {
        point3D: [
          inv.frame.origin[0] + inv.radius * radial[0] + v * inv.frame.zAxis[0],
          inv.frame.origin[1] + inv.radius * radial[1] + v * inv.frame.zAxis[1],
          inv.frame.origin[2] + inv.radius * radial[2] + v * inv.frame.zAxis[2],
        ],
        normal3D: radial,
        triangleIndex: -1,
        barycentric: [1, 0, 0],
        isInsideDomain: inside,
        distanceToBoundaryMm: inside ? 0 : dist,
      };
    }

    case 'cone': {
      const sinA = Math.sin(inv.semiAngleRad);
      const cosA = Math.cos(inv.semiAngleRad);
      const rho0 = inv.refRadius / sinA;
      const rhoMin = rho0 + inv.vMin;
      const rhoMax = rho0 + inv.vMax;
      const thetaMax = (inv.uMax - inv.uMin) * sinA;

      const rho = Math.hypot(x, y);
      let theta = Math.atan2(y, x);
      if (theta < -1e-9) {
        theta += 2 * Math.PI;
      }

      // Compute exact distance to annular sector [rhoMin, rhoMax] x [0, thetaMax]
      const clampedRho = Math.max(rhoMin, Math.min(rhoMax, rho));
      let clampedTheta = theta;
      if (theta > thetaMax) {
        // Pick closer radial boundary (0 or thetaMax)
        const distToMax = theta - thetaMax;
        const distToZero = 2 * Math.PI - theta;
        clampedTheta = distToMax <= distToZero ? thetaMax : 0;
      } else if (theta < 0) {
        clampedTheta = 0;
      }

      const cx = clampedRho * Math.cos(clampedTheta);
      const cy = clampedRho * Math.sin(clampedTheta);
      const dist = Math.hypot(x - cx, y - cy);
      const inside = dist <= tolMm;

      if (!inside && !clamp) {
        throw new UnrollError(
          'OUT_OF_DOMAIN',
          `2D point (${x.toFixed(4)}, ${y.toFixed(4)}) lies ${dist.toFixed(4)} mm outside analytic cone domain.`,
        );
      }

      const useRho = inside ? rho : clampedRho;
      const useTheta = inside ? Math.max(0, Math.min(thetaMax, theta)) : clampedTheta;
      const u = inv.uMin + useTheta / sinA;
      const v = useRho - rho0;
      const r = useRho * sinA;
      const cu = Math.cos(u);
      const su = Math.sin(u);
      const radial: Vec3 = [
        cu * inv.frame.xAxis[0] + su * inv.frame.yAxis[0],
        cu * inv.frame.xAxis[1] + su * inv.frame.yAxis[1],
        cu * inv.frame.xAxis[2] + su * inv.frame.yAxis[2],
      ];
      const normal3D: Vec3 = [
        cosA * radial[0] - sinA * inv.frame.zAxis[0],
        cosA * radial[1] - sinA * inv.frame.zAxis[1],
        cosA * radial[2] - sinA * inv.frame.zAxis[2],
      ];
      return {
        point3D: [
          inv.frame.origin[0] + r * radial[0] + v * cosA * inv.frame.zAxis[0],
          inv.frame.origin[1] + r * radial[1] + v * cosA * inv.frame.zAxis[1],
          inv.frame.origin[2] + r * radial[2] + v * cosA * inv.frame.zAxis[2],
        ],
        normal3D,
        triangleIndex: -1,
        barycentric: [1, 0, 0],
        isInsideDomain: inside,
        distanceToBoundaryMm: inside ? 0 : dist,
      };
    }
  }
}

function interpolateTriangle3D(
  correspondence: SurfaceCorrespondenceMap,
  vertexNormals3D: Float64Array,
  triIndex: number,
  w: readonly [number, number, number],
): { readonly point3D: Vec3; readonly normal3D: Vec3 } {
  const { vertices3D, triangles } = correspondence;
  const i0 = triangles[3 * triIndex]!;
  const i1 = triangles[3 * triIndex + 1]!;
  const i2 = triangles[3 * triIndex + 2]!;

  const point3D: Vec3 = [
    w[0] * vertices3D[3 * i0]! + w[1] * vertices3D[3 * i1]! + w[2] * vertices3D[3 * i2]!,
    w[0] * vertices3D[3 * i0 + 1]! + w[1] * vertices3D[3 * i1 + 1]! + w[2] * vertices3D[3 * i2 + 1]!,
    w[0] * vertices3D[3 * i0 + 2]! + w[1] * vertices3D[3 * i1 + 2]! + w[2] * vertices3D[3 * i2 + 2]!,
  ];

  const nx =
    w[0] * vertexNormals3D[3 * i0]! +
    w[1] * vertexNormals3D[3 * i1]! +
    w[2] * vertexNormals3D[3 * i2]!;
  const ny =
    w[0] * vertexNormals3D[3 * i0 + 1]! +
    w[1] * vertexNormals3D[3 * i1 + 1]! +
    w[2] * vertexNormals3D[3 * i2 + 1]!;
  const nz =
    w[0] * vertexNormals3D[3 * i0 + 2]! +
    w[1] * vertexNormals3D[3 * i1 + 2]! +
    w[2] * vertexNormals3D[3 * i2 + 2]!;
  const nLen = Math.hypot(nx, ny, nz);
  const normal3D: Vec3 = nLen > 1e-12 ? [nx / nLen, ny / nLen, nz / nLen] : [0, 0, 1];

  return { point3D, normal3D };
}

/**
 * Map a single 2D flat-pattern point back onto the 3D surface (`U-06`).
 */
export function squishBackPoint(
  correspondence: SurfaceCorrespondenceMap,
  point2D: Vec2,
  options: SquishBackOptions = {},
): SquishBackPointResult {
  if (!isFiniteVec2(point2D)) {
    throw new UnrollError('OUT_OF_DOMAIN', 'squishBackPoint received non-finite 2D coordinates.');
  }

  const tolMm = options.boundaryToleranceMm ?? 1e-5;
  const clamp = options.clampToNearestBoundary ?? false;

  if (correspondence.analyticInverse !== undefined) {
    const analytic = tryAnalyticInverse(correspondence.analyticInverse, point2D, tolMm, clamp);
    if (analytic !== null) {
      return analytic;
    }
  }

  const { vertices2D, triangles } = correspondence;
  const triCount = triangles.length / 3;
  if (triCount === 0) {
    throw new UnrollError('DEGENERATE_MESH', 'Correspondence map contains zero triangles.');
  }

  const index = getOrBuildSpatialIndex(correspondence);
  const [px, py] = point2D;

  // Query candidate triangles from spatial grid cell (plus neighbors if near cell edge)
  const gx = Math.floor((px - index.minX) / index.cellW);
  const gy = Math.floor((py - index.minY) / index.cellH);

  const testTriangle = (t: number): readonly [number, number, number] | null => {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    const ax = vertices2D[2 * i0]!;
    const ay = vertices2D[2 * i0 + 1]!;
    const bx = vertices2D[2 * i1]!;
    const by = vertices2D[2 * i1 + 1]!;
    const cx = vertices2D[2 * i2]!;
    const cy = vertices2D[2 * i2 + 1]!;
    const bary = barycentric2D(px, py, ax, ay, bx, by, cx, cy);
    if (bary === null) return null;
    const edgeScale = Math.max(
      1,
      Math.hypot(bx - ax, by - ay),
      Math.hypot(cx - bx, cy - by),
      Math.hypot(ax - cx, ay - cy),
    );
    const baryEps = Math.max(1e-7, tolMm / edgeScale);
    if (bary[0] >= -baryEps && bary[1] >= -baryEps && bary[2] >= -baryEps) {
      return bary;
    }
    return null;
  };

  if (gx >= 0 && gx < index.nx && gy >= 0 && gy < index.ny) {
    const cell = index.cells[gy * index.nx + gx]!;
    for (const t of cell) {
      const hit = testTriangle(t);
      if (hit !== null) {
        const { point3D, normal3D } = interpolateTriangle3D(
          correspondence,
          index.vertexNormals3D,
          t,
          hit,
        );
        return {
          point3D,
          normal3D,
          triangleIndex: t,
          barycentric: hit,
          isInsideDomain: true,
          distanceToBoundaryMm: 0,
        };
      }
    }
  }

  // Fallback exact nearest triangle search (handles boundary tolerance & clamping deterministically)
  let bestTri = -1;
  let bestDistSq = Number.POSITIVE_INFINITY;
  let bestW: readonly [number, number, number] = [1, 0, 0];

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    const res = closestPointOnTriangle2D(
      px,
      py,
      vertices2D[2 * i0]!,
      vertices2D[2 * i0 + 1]!,
      vertices2D[2 * i1]!,
      vertices2D[2 * i1 + 1]!,
      vertices2D[2 * i2]!,
      vertices2D[2 * i2 + 1]!,
    );
    if (res.distSq < bestDistSq) {
      bestDistSq = res.distSq;
      bestTri = t;
      bestW = res.w;
      if (bestDistSq === 0) break;
    }
  }

  const dist = Math.sqrt(bestDistSq);
  const inside = dist <= tolMm;

  if (!inside && !clamp) {
    throw new UnrollError(
      'OUT_OF_DOMAIN',
      `2D point (${px.toFixed(4)}, ${py.toFixed(4)}) lies ${dist.toFixed(4)} mm outside flat pattern domain.`,
    );
  }

  const { point3D, normal3D } = interpolateTriangle3D(
    correspondence,
    index.vertexNormals3D,
    bestTri,
    bestW,
  );
  return {
    point3D,
    normal3D,
    triangleIndex: bestTri,
    barycentric: bestW,
    isInsideDomain: inside,
    distanceToBoundaryMm: inside ? 0 : dist,
  };
}

/** 2D segment-segment intersection parameter `t ∈ (0, 1)` along `(p0 -> p1)` against `(a -> b)`. */
function segmentIntersectionT(
  p0x: number,
  p0y: number,
  p1x: number,
  p1y: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number | null {
  const rx = p1x - p0x;
  const ry = p1y - p0y;
  const sx = bx - ax;
  const sy = by - ay;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) <= 1e-14) return null;
  const qpx = ax - p0x;
  const qpy = ay - p0y;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * ry - qpy * rx) / denom;
  if (t > 1e-6 && t < 1 - 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) {
    return t;
  }
  return null;
}

/**
 * Map a 2D polyline (e.g. stitch line, pocket edge, or trim curve) back onto the 3D surface (`U-06`),
 * splitting segments across crossed triangle edges (or curved analytic chord steps) for exact 3D fidelity.
 */
export function squishBackCurve(
  correspondence: SurfaceCorrespondenceMap,
  points2D: readonly Vec2[],
  options: SquishBackOptions = {},
): SquishBackCurveResult {
  if (points2D.length < 2) {
    throw new UnrollError('INVALID_SURFACE', 'squishBackCurve requires at least 2 2D points.');
  }
  for (const pt of points2D) {
    if (!isFiniteVec2(pt)) {
      throw new UnrollError('OUT_OF_DOMAIN', 'squishBackCurve contains non-finite 2D point.');
    }
  }

  const points3D: Vec3[] = [];
  const normals3D: Vec3[] = [];
  const sourceSegmentIndices: number[] = [];
  let allInside = true;
  let maxBoundaryDist = 0;

  const pushSample = (pt: Vec2, segIdx: number): void => {
    const mapped = squishBackPoint(correspondence, pt, options);
    if (!mapped.isInsideDomain) allInside = false;
    if (mapped.distanceToBoundaryMm > maxBoundaryDist) {
      maxBoundaryDist = mapped.distanceToBoundaryMm;
    }
    points3D.push(mapped.point3D);
    normals3D.push(mapped.normal3D);
    sourceSegmentIndices.push(segIdx);
  };

  const analytic = correspondence.analyticInverse;
  const chordTol = options.curveChordToleranceMm ?? 0.01;

  if (analytic !== undefined && !analytic.isTrimmed) {
    // Exact analytic curve subdivision
    pushSample(points2D[0]!, 0);
    for (let seg = 0; seg < points2D.length - 1; seg++) {
      const a = points2D[seg]!;
      const b = points2D[seg + 1]!;
      const len = dist2(a, b);
      let steps = 1;
      if (analytic.kind === 'cylinder' && len > 1e-6) {
        const dTheta = Math.abs(b[0] - a[0]) / analytic.radius;
        steps = Math.max(1, Math.min(256, Math.ceil(dTheta / Math.max(1e-3, 2 * Math.sqrt((2 * chordTol) / analytic.radius)))));
      } else if (analytic.kind === 'cone' && len > 1e-6) {
        const minR = Math.max(1, analytic.refRadius);
        steps = Math.max(1, Math.min(256, Math.ceil(len / Math.max(0.25, 2 * Math.sqrt(2 * minR * chordTol)))));
      }
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        pushSample([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], seg);
      }
    }
    return {
      points3D,
      normals3D,
      sourceSegmentIndices,
      allInsideDomain: allInside,
      maxBoundaryDistanceMm: maxBoundaryDist,
    };
  }

  // Triangulated correspondence path: split each 2D segment at every crossed triangle edge
  const { vertices2D, triangles } = correspondence;
  const triCount = triangles.length / 3;

  pushSample(points2D[0]!, 0);
  for (let seg = 0; seg < points2D.length - 1; seg++) {
    const a = points2D[seg]!;
    const b = points2D[seg + 1]!;
    const segMinX = Math.min(a[0], b[0]) - 1e-6;
    const segMaxX = Math.max(a[0], b[0]) + 1e-6;
    const segMinY = Math.min(a[1], b[1]) - 1e-6;
    const segMaxY = Math.max(a[1], b[1]) + 1e-6;

    const splitTs: number[] = [];
    for (let t = 0; t < triCount; t++) {
      const i0 = triangles[3 * t]!;
      const i1 = triangles[3 * t + 1]!;
      const i2 = triangles[3 * t + 2]!;
      const x0 = vertices2D[2 * i0]!;
      const y0 = vertices2D[2 * i0 + 1]!;
      const x1 = vertices2D[2 * i1]!;
      const y1 = vertices2D[2 * i1 + 1]!;
      const x2 = vertices2D[2 * i2]!;
      const y2 = vertices2D[2 * i2 + 1]!;

      if (
        Math.max(x0, x1, x2) < segMinX ||
        Math.min(x0, x1, x2) > segMaxX ||
        Math.max(y0, y1, y2) < segMinY ||
        Math.min(y0, y1, y2) > segMaxY
      ) {
        continue;
      }

      const t01 = segmentIntersectionT(a[0], a[1], b[0], b[1], x0, y0, x1, y1);
      if (t01 !== null) splitTs.push(t01);
      const t12 = segmentIntersectionT(a[0], a[1], b[0], b[1], x1, y1, x2, y2);
      if (t12 !== null) splitTs.push(t12);
      const t20 = segmentIntersectionT(a[0], a[1], b[0], b[1], x2, y2, x0, y0);
      if (t20 !== null) splitTs.push(t20);
    }

    splitTs.sort((u, v) => u - v);
    let lastT = 0;
    for (const tVal of splitTs) {
      if (tVal - lastT < 1e-5) continue;
      lastT = tVal;
      pushSample([a[0] + (b[0] - a[0]) * tVal, a[1] + (b[1] - a[1]) * tVal], seg);
    }
    pushSample(b, seg);
  }

  return {
    points3D,
    normals3D,
    sourceSegmentIndices,
    allInsideDomain: allInside,
    maxBoundaryDistanceMm: maxBoundaryDist,
  };
}

/**
 * Project a 3D point onto the 2D flat pattern via exact analytic inverse (when available
 * and untrimmed) or exact 3D-triangle closest-point barycentric mapping (`U-06`).
 */
export function project3DPointToFlat(
  correspondence: SurfaceCorrespondenceMap,
  point3D: Vec3,
): Project3DToFlatResult {
  if (!isFiniteVec3(point3D)) {
    throw new UnrollError('OUT_OF_DOMAIN', 'project3DPointToFlat received non-finite 3D coordinates.');
  }

  const inv = correspondence.analyticInverse;
  if (inv !== undefined && !inv.isTrimmed) {
    switch (inv.kind) {
      case 'plane': {
        const d = sub3(point3D, inv.origin);
        const u = d[0] * inv.xAxis[0] + d[1] * inv.xAxis[1] + d[2] * inv.xAxis[2];
        const v = d[0] * inv.yAxis[0] + d[1] * inv.yAxis[1] + d[2] * inv.yAxis[2];
        const w = d[0] * inv.zAxis[0] + d[1] * inv.zAxis[1] + d[2] * inv.zAxis[2];
        const uC = Math.max(inv.uMin, Math.min(inv.uMax, u));
        const vC = Math.max(inv.vMin, Math.min(inv.vMax, v));
        return {
          point2D: [uC, vC],
          triangleIndex: -1,
          barycentric: [1, 0, 0],
          distanceToSurfaceMm: Math.hypot(u - uC, v - vC, w),
        };
      }
      case 'cylinder': {
        const d = sub3(point3D, inv.frame.origin);
        const lx = d[0] * inv.frame.xAxis[0] + d[1] * inv.frame.xAxis[1] + d[2] * inv.frame.xAxis[2];
        const ly = d[0] * inv.frame.yAxis[0] + d[1] * inv.frame.yAxis[1] + d[2] * inv.frame.yAxis[2];
        const lz = d[0] * inv.frame.zAxis[0] + d[1] * inv.frame.zAxis[1] + d[2] * inv.frame.zAxis[2];
        let u = Math.atan2(ly, lx);
        while (u < inv.uMin - 1e-9) u += 2 * Math.PI;
        while (u > inv.uMax + 1e-9 && u - 2 * Math.PI >= inv.uMin - 1e-9) u -= 2 * Math.PI;
        const uC = Math.max(inv.uMin, Math.min(inv.uMax, u));
        const vC = Math.max(inv.vMin, Math.min(inv.vMax, lz));
        const surfPt: Vec3 = [
          inv.frame.origin[0] +
            inv.radius * (Math.cos(uC) * inv.frame.xAxis[0] + Math.sin(uC) * inv.frame.yAxis[0]) +
            vC * inv.frame.zAxis[0],
          inv.frame.origin[1] +
            inv.radius * (Math.cos(uC) * inv.frame.xAxis[1] + Math.sin(uC) * inv.frame.yAxis[1]) +
            vC * inv.frame.zAxis[1],
          inv.frame.origin[2] +
            inv.radius * (Math.cos(uC) * inv.frame.xAxis[2] + Math.sin(uC) * inv.frame.yAxis[2]) +
            vC * inv.frame.zAxis[2],
        ];
        return {
          point2D: [inv.radius * (uC - inv.uMin), vC - inv.vMin],
          triangleIndex: -1,
          barycentric: [1, 0, 0],
          distanceToSurfaceMm: norm3(sub3(point3D, surfPt)),
        };
      }
      case 'cone': {
        const sinA = Math.sin(inv.semiAngleRad);
        const cosA = Math.cos(inv.semiAngleRad);
        const rho0 = inv.refRadius / sinA;
        const d = sub3(point3D, inv.frame.origin);
        const lx = d[0] * inv.frame.xAxis[0] + d[1] * inv.frame.xAxis[1] + d[2] * inv.frame.xAxis[2];
        const ly = d[0] * inv.frame.yAxis[0] + d[1] * inv.frame.yAxis[1] + d[2] * inv.frame.yAxis[2];
        const lz = d[0] * inv.frame.zAxis[0] + d[1] * inv.frame.zAxis[1] + d[2] * inv.frame.zAxis[2];
        let u = Math.atan2(ly, lx);
        while (u < inv.uMin - 1e-9) u += 2 * Math.PI;
        while (u > inv.uMax + 1e-9 && u - 2 * Math.PI >= inv.uMin - 1e-9) u -= 2 * Math.PI;
        const uC = Math.max(inv.uMin, Math.min(inv.uMax, u));
        const rRad = Math.hypot(lx, ly);
        // Project (rRad, lz) onto generator line (refRadius + v*sinA, v*cosA)
        const vRaw = (rRad - inv.refRadius) * sinA + lz * cosA;
        const vC = Math.max(inv.vMin, Math.min(inv.vMax, vRaw));
        const rho = rho0 + vC;
        const theta = (uC - inv.uMin) * sinA;
        const r = rho * sinA;
        const surfPt: Vec3 = [
          inv.frame.origin[0] +
            r * (Math.cos(uC) * inv.frame.xAxis[0] + Math.sin(uC) * inv.frame.yAxis[0]) +
            vC * cosA * inv.frame.zAxis[0],
          inv.frame.origin[1] +
            r * (Math.cos(uC) * inv.frame.xAxis[1] + Math.sin(uC) * inv.frame.yAxis[1]) +
            vC * cosA * inv.frame.zAxis[1],
          inv.frame.origin[2] +
            r * (Math.cos(uC) * inv.frame.xAxis[2] + Math.sin(uC) * inv.frame.yAxis[2]) +
            vC * cosA * inv.frame.zAxis[2],
        ];
        return {
          point2D: [rho * Math.cos(theta), rho * Math.sin(theta)],
          triangleIndex: -1,
          barycentric: [1, 0, 0],
          distanceToSurfaceMm: norm3(sub3(point3D, surfPt)),
        };
      }
    }
  }

  const { vertices3D, vertices2D, triangles } = correspondence;
  const triCount = triangles.length / 3;
  if (triCount === 0) {
    throw new UnrollError('DEGENERATE_MESH', 'Correspondence map contains zero triangles.');
  }

  let bestTri = 0;
  let bestDistSq = Number.POSITIVE_INFINITY;
  let bestW: readonly [number, number, number] = [1, 0, 0];

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    const a: Vec3 = [vertices3D[3 * i0]!, vertices3D[3 * i0 + 1]!, vertices3D[3 * i0 + 2]!];
    const b: Vec3 = [vertices3D[3 * i1]!, vertices3D[3 * i1 + 1]!, vertices3D[3 * i1 + 2]!];
    const c: Vec3 = [vertices3D[3 * i2]!, vertices3D[3 * i2 + 1]!, vertices3D[3 * i2 + 2]!];
    const res = closestPointOnTriangle3D(point3D, a, b, c);
    if (res.distSq < bestDistSq) {
      bestDistSq = res.distSq;
      bestTri = t;
      bestW = res.w;
      if (bestDistSq === 0) break;
    }
  }

  const i0 = triangles[3 * bestTri]!;
  const i1 = triangles[3 * bestTri + 1]!;
  const i2 = triangles[3 * bestTri + 2]!;
  const point2D: Vec2 = [
    bestW[0] * vertices2D[2 * i0]! +
      bestW[1] * vertices2D[2 * i1]! +
      bestW[2] * vertices2D[2 * i2]!,
    bestW[0] * vertices2D[2 * i0 + 1]! +
      bestW[1] * vertices2D[2 * i1 + 1]! +
      bestW[2] * vertices2D[2 * i2 + 1]!,
  ];

  return {
    point2D,
    triangleIndex: bestTri,
    barycentric: bestW,
    distanceToSurfaceMm: Math.sqrt(bestDistSq),
  };
}
