/**
 * Pure TypeScript 3D per-triangle strain heatmap color mapping & non-indexed buffer builder (`M4-UI`).
 * Zero DOM or Three.js runtime imports so Tier-A unit tests run directly in Node.
 */

export type StrainHeatmapChannel = 'areal' | 'maxStretch' | 'minStretch';

export interface StrainHeatmapOverlayData {
  readonly vertices3D: Float32Array;
  readonly triangles: Uint32Array;
  readonly perTriangleArealStrain: Float32Array;
  readonly perTriangleMaxStretch: Float32Array;
  readonly perTriangleMinStretch: Float32Array;
  readonly squishBackCurve3D?: Float32Array | undefined;
}

export interface StrainRange {
  readonly min: number;
  readonly max: number;
  readonly maxAbs: number;
}

export interface StrainHeatmapBuffers {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly colors: Float32Array;
  readonly triangleCount: number;
  readonly range: StrainRange;
  readonly boundingBox: {
    readonly min: readonly [number, number, number];
    readonly max: readonly [number, number, number];
  } | null;
}

function clamp(v: number, lo: number, hi: number): number {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Diverging perceptual strain colormap in linear RGB `[0, 1]^3`:
 * - `-1.0` (compression): royal blue `(0.15, 0.39, 0.92)`
 * - `-0.5`: cyan `(0.08, 0.72, 0.85)`
 * - ` 0.0` (zero strain): emerald green `(0.13, 0.77, 0.37)`
 * - `+0.5`: amber `(0.96, 0.62, 0.04)`
 * - `+1.0` (tension): crimson red `(0.94, 0.27, 0.27)`
 */
export function strainValueToRgb(
  value: number,
  maxAbs: number,
): readonly [number, number, number] {
  const safeMax = Number.isFinite(maxAbs) && maxAbs > 1e-6 ? maxAbs : 0.01;
  const safeVal = Number.isFinite(value) ? value : 0;
  const t = clamp(safeVal / safeMax, -1, 1);

  if (t <= -0.5) {
    const u = (t + 1) / 0.5;
    return [lerp(0.15, 0.08, u), lerp(0.39, 0.72, u), lerp(0.92, 0.85, u)];
  }
  if (t < 0) {
    const u = (t + 0.5) / 0.5;
    return [lerp(0.08, 0.13, u), lerp(0.72, 0.77, u), lerp(0.85, 0.37, u)];
  }
  if (t <= 0.5) {
    const u = t / 0.5;
    return [lerp(0.13, 0.96, u), lerp(0.77, 0.62, u), lerp(0.37, 0.04, u)];
  }
  const u = (t - 0.5) / 0.5;
  return [lerp(0.96, 0.94, u), lerp(0.62, 0.27, u), lerp(0.04, 0.27, u)];
}

export function selectStrainChannelArray(
  data: StrainHeatmapOverlayData,
  channel: StrainHeatmapChannel,
): Float32Array {
  switch (channel) {
    case 'areal':
      return data.perTriangleArealStrain;
    case 'maxStretch':
      return data.perTriangleMaxStretch;
    case 'minStretch':
      return data.perTriangleMinStretch;
  }
}

export function computeStrainRange(values: Float32Array): StrainRange {
  if (values.length === 0) {
    return { min: 0, max: 0, maxAbs: 0.01 };
  }
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i]!;
    if (!Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { min: 0, max: 0, maxAbs: 0.01 };
  }
  const maxAbs = Math.max(Math.abs(min), Math.abs(max), 1e-4);
  return { min, max, maxAbs };
}

/**
 * Expand indexed `vertices3D` + `triangles` into non-indexed flat-shaded vertex buffers
 * so every triangle displays its exact per-triangle strain color without vertex averaging.
 */
export function buildStrainHeatmapBuffers(
  data: StrainHeatmapOverlayData,
  channel: StrainHeatmapChannel,
): StrainHeatmapBuffers {
  const { vertices3D, triangles } = data;
  const triCount = Math.floor(triangles.length / 3);
  const channelValues = selectStrainChannelArray(data, channel);
  const range = computeStrainRange(channelValues);

  const positions = new Float32Array(triCount * 9);
  const normals = new Float32Array(triCount * 9);
  const colors = new Float32Array(triCount * 9);

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (let t = 0; t < triCount; t += 1) {
    const i0 = triangles[t * 3]!;
    const i1 = triangles[t * 3 + 1]!;
    const i2 = triangles[t * 3 + 2]!;

    const x0 = vertices3D[i0 * 3] ?? 0;
    const y0 = vertices3D[i0 * 3 + 1] ?? 0;
    const z0 = vertices3D[i0 * 3 + 2] ?? 0;

    const x1 = vertices3D[i1 * 3] ?? 0;
    const y1 = vertices3D[i1 * 3 + 1] ?? 0;
    const z1 = vertices3D[i1 * 3 + 2] ?? 0;

    const x2 = vertices3D[i2 * 3] ?? 0;
    const y2 = vertices3D[i2 * 3 + 1] ?? 0;
    const z2 = vertices3D[i2 * 3 + 2] ?? 0;

    if (x0 < minX) minX = x0;
    if (y0 < minY) minY = y0;
    if (z0 < minZ) minZ = z0;
    if (x0 > maxX) maxX = x0;
    if (y0 > maxY) maxY = y0;
    if (z0 > maxZ) maxZ = z0;

    if (x1 < minX) minX = x1;
    if (y1 < minY) minY = y1;
    if (z1 < minZ) minZ = z1;
    if (x1 > maxX) maxX = x1;
    if (y1 > maxY) maxY = y1;
    if (z1 > maxZ) maxZ = z1;

    if (x2 < minX) minX = x2;
    if (y2 < minY) minY = y2;
    if (z2 < minZ) minZ = z2;
    if (x2 > maxX) maxX = x2;
    if (y2 > maxY) maxY = y2;
    if (z2 > maxZ) maxZ = z2;

    const ux = x1 - x0;
    const uy = y1 - y0;
    const uz = z1 - z0;
    const vx = x2 - x0;
    const vy = y2 - y0;
    const vz = z2 - z0;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen > 1e-12) {
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    } else {
      nx = 0;
      ny = 0;
      nz = 1;
    }

    const strainVal = channelValues[t] ?? 0;
    const [r, g, b] = strainValueToRgb(strainVal, range.maxAbs);

    const base = t * 9;
    positions[base] = x0;
    positions[base + 1] = y0;
    positions[base + 2] = z0;
    positions[base + 3] = x1;
    positions[base + 4] = y1;
    positions[base + 5] = z1;
    positions[base + 6] = x2;
    positions[base + 7] = y2;
    positions[base + 8] = z2;

    for (let k = 0; k < 3; k += 1) {
      normals[base + k * 3] = nx;
      normals[base + k * 3 + 1] = ny;
      normals[base + k * 3 + 2] = nz;
      colors[base + k * 3] = r;
      colors[base + k * 3 + 1] = g;
      colors[base + k * 3 + 2] = b;
    }
  }

  return {
    positions,
    normals,
    colors,
    triangleCount: triCount,
    range,
    boundingBox:
      triCount > 0 && Number.isFinite(minX)
        ? { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] }
        : null,
  };
}
