/**
 * Pure-TS Surface Analysis overlay contracts & color palettes (`M4.1` `U-02`, `W15-R4`).
 * Strictly zero Three.js / DOM / `@sjcad/*` runtime imports so `cad.worker` and `index`
 * never duplicate Three.js or palette code across chunks.
 */

import type { BoundingBox, Vec3 } from '@sjcad/kernel';

export type SurfaceAnalysisMode = 'zebra' | 'curvature' | 'comb' | 'draft' | 'deviation';
export type CurvatureMetricChannel = 'gaussian' | 'mean' | 'kMin' | 'kMax';

export interface SurfaceAnalysisOverlayPayload {
  readonly mode: SurfaceAnalysisMode;
  /** Optional base mesh (positions + normals + indices) for Zebra / Curvature / Draft / Deviation shading. */
  readonly positions?: Float32Array | undefined;
  readonly normals?: Float32Array | undefined;
  readonly indices?: Uint32Array | undefined;
  /** Per-vertex RGB colors in `[0, 1]^3` matching `positions.length`. */
  readonly colors?: Float32Array | undefined;
  /** Optional 3D curvature comb quill segments (`[x0,y0,z0, x1,y1,z1, ...]`). */
  readonly combQuillSegments?: Float32Array | undefined;
  /** Optional 3D curvature comb outer tip envelope (`[x0,y0,z0, ...]`). */
  readonly combEnvelopePoints?: Float32Array | undefined;
  /** Optional 3D sample point markers + colors (for Curvature / Draft / Deviation point clouds). */
  readonly samplePoints?: Float32Array | undefined;
  readonly samplePointColors?: Float32Array | undefined;
  /** Optional `OR-03` pull direction arrow for Draft-Angle Map. */
  readonly pullDirection?: Vec3 | undefined;
  /** Optional undercut marker positions (`[x,y,z, ...]`). */
  readonly undercutPoints?: Float32Array | undefined;
  readonly boundingBox?: BoundingBox | null | undefined;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** High-contrast Zebra reflection stripe color (`0` = charcoal, `1` = crisp ivory). */
export function zebraIntensityToRgb(intensity: number): readonly [number, number, number] {
  const v = clamp01(intensity) >= 0.5 ? 0.96 : 0.09;
  return [v, v, v];
}

/** Diverging blue -> cyan -> emerald -> amber -> crimson colormap for signed curvature / deviation. */
export function divergingScalarToRgb(
  value: number,
  maxAbs: number,
): readonly [number, number, number] {
  const safeMax = Number.isFinite(maxAbs) && maxAbs > 1e-9 ? maxAbs : 1;
  const safeVal = Number.isFinite(value) ? value : 0;
  const t = Math.max(-1, Math.min(1, safeVal / safeMax));
  if (t <= -0.5) {
    const u = (t + 1) / 0.5;
    return [lerp(0.14, 0.08, u), lerp(0.38, 0.72, u), lerp(0.94, 0.88, u)];
  }
  if (t < 0) {
    const u = (t + 0.5) / 0.5;
    return [lerp(0.08, 0.14, u), lerp(0.72, 0.78, u), lerp(0.88, 0.42, u)];
  }
  if (t <= 0.5) {
    const u = t / 0.5;
    return [lerp(0.14, 0.96, u), lerp(0.78, 0.64, u), lerp(0.42, 0.06, u)];
  }
  const u = (t - 0.5) / 0.5;
  return [lerp(0.96, 0.94, u), lerp(0.64, 0.24, u), lerp(0.06, 0.24, u)];
}

/** 3-zone `OR-03` Draft-Angle classification RGB (`positive` green, `neutral` amber, `undercut` red). */
export function draftZoneToRgb(
  zone: 'positive' | 'neutral' | 'undercut',
): readonly [number, number, number] {
  if (zone === 'positive') return [0.16, 0.82, 0.42];
  if (zone === 'neutral') return [0.96, 0.7, 0.1];
  return [0.94, 0.22, 0.24];
}
