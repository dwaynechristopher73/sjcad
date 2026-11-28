/**
 * Inline 2-Span `Float32Array` Volumetric Tri-Dexel Simulator & Flat SoA BVH
 * Stepped-Holder / Shank / Fixture / Table Collision Engine (`M7.2`, `C-04`, `C-08`, `A4` §3.1).
 */

import type { BoundingBox, TessellatedMesh, Vec3 } from '@sjcad/kernel';
import {
  CamValidationError,
  validateCamToolDefinition,
  validatePositiveStep,
  type CamToolDefinition,
} from '../library/tool-library.js';
import { computeArcMoveGeometry, type CamFixtureKeepOutBox, type ToolpathMove } from '../ir/cam-ir.js';
import { normalizeUnitVec3, slerpUnitVec3 } from '../kinematics/multiaxis-kinematics.js';

export const TRIDEXEL_DEFAULT_MAX_BYTES = 64 * 1024 * 1024;
export const TRIDEXEL_HARD_MAX_BYTES = 128 * 1024 * 1024;
export const TRIDEXEL_EFFECTIVE_BYTES_PER_RAY = 22;
export const TRIDEXEL_DEFAULT_MAX_RAYS = 3_050_000;
export const TRIDEXEL_HARD_MAX_RAYS = 6_100_000;

export interface TriDexelOptions {
  readonly stockBoundsMm: BoundingBox;
  readonly requestedPitchMm: number;
  readonly allowExtendedMemory?: boolean | undefined;
  readonly maxMemoryBytes?: number | undefined;
  readonly disableAutoClamp?: boolean | undefined;
}

export interface TriDexelGridSpec {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly pitchMm: number;
  readonly zRayCount: number;
  readonly yRayCount: number;
  readonly xRayCount: number;
  readonly totalRays: number;
  readonly inlineMemoryBytes: number;
  readonly effectiveBudgetBytes: number;
  readonly wasAutoClamped: boolean;
}

export interface SurfaceMetrologySample {
  readonly point: Vec3;
  readonly normal: Vec3;
}

export interface TriDexelPreviewMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly gridX: number;
  readonly gridY: number;
  readonly triangleCount: number;
  readonly memoryBytes: number;
}

export interface VirtualCutDeviationReport {
  readonly sampleCount: number;
  readonly maxDeviationMm: number;
  readonly meanDeviationMm: number;
  readonly maxGougeMm: number;
  readonly maxRestMm: number;
  readonly gougeCount: number;
  readonly maxAxisStepDeg: number;
  readonly passedTolerance: boolean;
}

export interface HolderCollisionEvent {
  readonly moveIndex: number;
  readonly subStepIndex: number;
  readonly component: 'flute-noncutting' | 'shank' | 'holder' | 'spindle';
  readonly obstacleKind: 'part' | 'fixture' | 'table' | 'stock-rapid';
  readonly obstacleId: string;
  readonly penetrationMm: number;
  readonly tipPositionMm: Vec3;
  readonly toolAxis: Vec3;
}

export interface CollisionCheckReport {
  readonly collisionCount: number;
  readonly maxPenetrationMm: number;
  readonly events: readonly HolderCollisionEvent[];
  readonly checkedSampleCount: number;
}

export interface TiltAwayResult {
  readonly axis: Vec3;
  readonly tiltedDeg: number;
  readonly collisionFree: boolean;
}

const SPAN_EPS = 1e-6;
const OVERFLOW_FLAG = 255;

interface ActiveWorkplaneFrame {
  readonly originMm: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly zAxis: Vec3;
}

function wpPointToWcs(p: Vec3, wp: ActiveWorkplaneFrame | null): Vec3 {
  if (wp === null) return p;
  return [
    wp.originMm[0] + p[0] * wp.xAxis[0] + p[1] * wp.yAxis[0] + p[2] * wp.zAxis[0],
    wp.originMm[1] + p[0] * wp.xAxis[1] + p[1] * wp.yAxis[1] + p[2] * wp.zAxis[1],
    wp.originMm[2] + p[0] * wp.xAxis[2] + p[1] * wp.yAxis[2] + p[2] * wp.zAxis[2],
  ];
}

function wpAxisToWcs(a: Vec3 | undefined, wp: ActiveWorkplaneFrame | null, fallback: Vec3): Vec3 {
  if (wp === null) return a !== undefined ? normalizeUnitVec3(a, 'move.toolAxis') : fallback;
  const loc = a !== undefined ? normalizeUnitVec3(a, 'move.toolAxis') : ([0, 0, 1] as Vec3);
  return normalizeUnitVec3(
    [
      loc[0] * wp.xAxis[0] + loc[1] * wp.yAxis[0] + loc[2] * wp.zAxis[0],
      loc[0] * wp.xAxis[1] + loc[1] * wp.yAxis[1] + loc[2] * wp.zAxis[1],
      loc[0] * wp.xAxis[2] + loc[1] * wp.yAxis[2] + loc[2] * wp.zAxis[2],
    ],
    'wp.toolAxis',
  );
}

/** Resolve memory-bounded Tri-Dexel grid dimensions BEFORE allocating TypedArrays. */
export function resolveTriDexelGridSpec(options: TriDexelOptions): TriDexelGridSpec {
  const { min, max } = options.stockBoundsMm;
  const sx = max[0] - min[0], sy = max[1] - min[1], sz = max[2] - min[2];
  if (!Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(sz) || sx <= 0 || sy <= 0 || sz <= 0) {
    throw new CamValidationError('INVALID_STOCK', 'stockBoundsMm must have positive finite extents.', 'stockBoundsMm');
  }
  validatePositiveStep('requestedPitchMm', options.requestedPitchMm);

  let budget = options.allowExtendedMemory ? TRIDEXEL_HARD_MAX_BYTES : TRIDEXEL_DEFAULT_MAX_BYTES;
  if (options.maxMemoryBytes !== undefined) {
    validatePositiveStep('maxMemoryBytes', options.maxMemoryBytes);
    if (options.maxMemoryBytes > TRIDEXEL_HARD_MAX_BYTES) {
      throw new CamValidationError('TRIDEXEL_MEMORY_LIMIT_EXCEEDED', 'maxMemoryBytes exceeds 128 MiB hard cap.', 'maxMemoryBytes');
    }
    budget = options.maxMemoryBytes;
  }
  const maxRays = Math.min(
    options.allowExtendedMemory || options.maxMemoryBytes !== undefined ? TRIDEXEL_HARD_MAX_RAYS : TRIDEXEL_DEFAULT_MAX_RAYS,
    Math.floor(budget / TRIDEXEL_EFFECTIVE_BYTES_PER_RAY),
  );
  const dims = (p: number): readonly [number, number, number, number] => {
    const nx = Math.max(2, Math.floor(sx / p) + 1);
    const ny = Math.max(2, Math.floor(sy / p) + 1);
    const nz = Math.max(2, Math.floor(sz / p) + 1);
    return [nx, ny, nz, nx * ny + nx * nz + ny * nz];
  };

  let pitchMm = options.requestedPitchMm;
  let [nx, ny, nz, total] = dims(pitchMm);
  let wasAutoClamped = false;
  if (total > maxRays) {
    if (options.disableAutoClamp === true) {
      throw new CamValidationError(
        'TRIDEXEL_MEMORY_LIMIT_EXCEEDED',
        `Tri-Dexel pitch ${pitchMm.toFixed(4)} mm needs ${String(total)} rays, exceeding ${String(maxRays)} cap.`,
        'requestedPitchMm',
      );
    }
    wasAutoClamped = true;
    pitchMm = Math.max(pitchMm, Math.sqrt((sx * sy + sy * sz + sx * sz) / Math.max(12, maxRays * 0.94)));
    [nx, ny, nz, total] = dims(pitchMm);
    while (total > maxRays) {
      pitchMm *= 1.03;
      [nx, ny, nz, total] = dims(pitchMm);
    }
  }
  return {
    nx, ny, nz, pitchMm,
    zRayCount: nx * ny, yRayCount: nx * nz, xRayCount: ny * nz, totalRays: total,
    inlineMemoryBytes: total * 17,
    effectiveBudgetBytes: total * TRIDEXEL_EFFECTIVE_BYTES_PER_RAY,
    wasAutoClamped,
  };
}

function rayCyl(
  wx: number, wy: number, wz: number, axisIdx: 0 | 1 | 2,
  ax: number, ay: number, az: number, r: number, sMin: number, sMax: number, out: [number, number],
): boolean {
  const s0 = wx * ax + wy * ay + wz * az;
  const da = axisIdx === 0 ? ax : axisIdx === 1 ? ay : az;
  const u0x = wx - s0 * ax, u0y = wy - s0 * ay, u0z = wz - s0 * az;
  const dux = (axisIdx === 0 ? 1 : 0) - da * ax;
  const duy = (axisIdx === 1 ? 1 : 0) - da * ay;
  const duz = (axisIdx === 2 ? 1 : 0) - da * az;
  const A = dux * dux + duy * duy + duz * duz;
  const B = u0x * dux + u0y * duy + u0z * duz;
  const C = u0x * u0x + u0y * u0y + u0z * u0z - r * r;
  let lo = -Infinity, hi = Infinity;
  if (A < 1e-14) { if (C > 0) return false; }
  else {
    const disc = B * B - A * C;
    if (disc < 0) return false;
    const sd = Math.sqrt(disc);
    lo = (-B - sd) / A; hi = (-B + sd) / A;
  }
  if (Math.abs(da) < 1e-14) { if (s0 < sMin || s0 > sMax) return false; }
  else {
    const t0 = (sMin - s0) / da, t1 = (sMax - s0) / da;
    lo = Math.max(lo, Math.min(t0, t1));
    hi = Math.min(hi, Math.max(t0, t1));
  }
  if (hi <= lo + SPAN_EPS) return false;
  out[0] = lo; out[1] = hi;
  return true;
}

function raySphere(
  ox: number, oy: number, oz: number, axisIdx: 0 | 1 | 2,
  cx: number, cy: number, cz: number, r: number, out: [number, number],
): boolean {
  const dx = ox - cx, dy = oy - cy, dz = oz - cz;
  const b = axisIdx === 0 ? dx : axisIdx === 1 ? dy : dz;
  const disc = b * b - (dx * dx + dy * dy + dz * dz - r * r);
  if (disc <= 0) return false;
  const sd = Math.sqrt(disc);
  out[0] = -b - sd; out[1] = -b + sd;
  return out[1] > out[0] + SPAN_EPS;
}

/** Memory-bounded inline 2-span `Float32Array` Tri-Dexel volumetric stock simulator (`M7.2`, `C-04`). */
export class TriDexelSimulator {
  readonly spec: TriDexelGridSpec;
  readonly boundsMm: BoundingBox;
  private readonly spans: Float32Array;
  private readonly counts: Uint8Array;
  private readonly overflow = new Map<number, number[]>();
  private readonly yOff: number;
  private readonly xOff: number;
  private readonly iv: [number, number] = [0, 0];
  private readonly iv2: [number, number] = [0, 0];

  constructor(options: TriDexelOptions) {
    this.spec = resolveTriDexelGridSpec(options);
    this.boundsMm = options.stockBoundsMm;
    this.yOff = this.spec.zRayCount;
    this.xOff = this.spec.zRayCount + this.spec.yRayCount;
    this.spans = new Float32Array(this.spec.totalRays * 4);
    this.counts = new Uint8Array(this.spec.totalRays);
    this.reset();
  }

  reset(): void {
    this.overflow.clear();
    const { min, max } = this.boundsMm;
    this.counts.fill(1);
    const fillRange = (start: number, count: number, lo: number, hi: number): void => {
      for (let i = 0; i < count; i += 1) {
        const off = (start + i) * 4;
        this.spans[off] = lo; this.spans[off + 1] = hi;
      }
    };
    fillRange(0, this.spec.zRayCount, min[2], max[2]);
    fillRange(this.yOff, this.spec.yRayCount, min[1], max[1]);
    fillRange(this.xOff, this.spec.xRayCount, min[0], max[0]);
  }

  getMemoryBytes(): number {
    let ov = 0;
    for (const a of this.overflow.values()) ov += 64 + a.length * 8;
    return this.spans.byteLength + this.counts.byteLength + ov;
  }

  getOverflowRayCount(): number {
    return this.overflow.size;
  }

  private subtractInterval(rayIdx: number, cutLo: number, cutHi: number): void {
    const cnt = this.counts[rayIdx]!;
    if (cnt === 0 || cutHi <= cutLo + SPAN_EPS) return;
    const off = rayIdx * 4;
    if (cnt === 1) {
      const a = this.spans[off]!, b = this.spans[off + 1]!;
      if (cutHi <= a + SPAN_EPS || cutLo >= b - SPAN_EPS) return;
      if (cutLo <= a + SPAN_EPS && cutHi >= b - SPAN_EPS) { this.counts[rayIdx] = 0; return; }
      if (cutLo <= a + SPAN_EPS) { this.spans[off] = cutHi; return; }
      if (cutHi >= b - SPAN_EPS) { this.spans[off + 1] = cutLo; return; }
      this.spans[off + 1] = cutLo; this.spans[off + 2] = cutHi; this.spans[off + 3] = b;
      this.counts[rayIdx] = 2;
      return;
    }
    const src = cnt === 2
      ? [this.spans[off]!, this.spans[off + 1]!, this.spans[off + 2]!, this.spans[off + 3]!]
      : (this.overflow.get(rayIdx) ?? []);
    const next: number[] = [];
    for (let i = 0; i < src.length; i += 2) {
      const a = src[i]!, b = src[i + 1]!;
      if (cutHi <= a + SPAN_EPS || cutLo >= b - SPAN_EPS) next.push(a, b);
      else {
        if (cutLo > a + SPAN_EPS) next.push(a, cutLo);
        if (cutHi < b - SPAN_EPS) next.push(cutHi, b);
      }
    }
    const nc = next.length >> 1;
    if (nc <= 2) {
      if (cnt === OVERFLOW_FLAG) this.overflow.delete(rayIdx);
      this.counts[rayIdx] = nc;
      for (let i = 0; i < next.length; i += 1) this.spans[off + i] = next[i]!;
    } else {
      this.counts[rayIdx] = OVERFLOW_FLAG;
      this.overflow.set(rayIdx, next);
    }
  }

  private getRaySpans(rayIdx: number, out: number[]): void {
    out.length = 0;
    const cnt = this.counts[rayIdx]!;
    if (cnt === 0) return;
    if (cnt <= 2) {
      const off = rayIdx * 4;
      for (let i = 0; i < cnt * 2; i += 1) out.push(this.spans[off + i]!);
    } else {
      const arr = this.overflow.get(rayIdx);
      if (arr !== undefined) for (let i = 0; i < arr.length; i += 1) out.push(arr[i]!);
    }
  }

  intersectsStock(tip: Vec3, axis: Vec3, radiusMm: number, lengthMm: number): boolean {
    const { min } = this.boundsMm;
    const { nx, ny, pitchMm } = this.spec;
    const [ax, ay, az] = axis;
    const rx = radiusMm * Math.sqrt(Math.max(0, 1 - ax * ax));
    const ry = radiusMm * Math.sqrt(Math.max(0, 1 - ay * ay));
    const ix0 = Math.max(0, Math.floor((Math.min(tip[0], tip[0] + lengthMm * ax) - rx - min[0]) / pitchMm));
    const ix1 = Math.min(nx - 1, Math.ceil((Math.max(tip[0], tip[0] + lengthMm * ax) + rx - min[0]) / pitchMm));
    const iy0 = Math.max(0, Math.floor((Math.min(tip[1], tip[1] + lengthMm * ay) - ry - min[1]) / pitchMm));
    const iy1 = Math.min(ny - 1, Math.ceil((Math.max(tip[1], tip[1] + lengthMm * ay) + ry - min[1]) / pitchMm));
    const tmp: number[] = [];
    for (let iy = iy0; iy <= iy1; iy += 1) {
      const y = min[1] + iy * pitchMm;
      for (let ix = ix0; ix <= ix1; ix += 1) {
        if (rayCyl(min[0] + ix * pitchMm - tip[0], y - tip[1], -tip[2], 2, ax, ay, az, radiusMm, 0, lengthMm, this.iv)) {
          this.getRaySpans(iy * nx + ix, tmp);
          for (let i = 0; i < tmp.length; i += 2) {
            if (this.iv[1] > tmp[i]! + SPAN_EPS && this.iv[0] < tmp[i + 1]! - SPAN_EPS) return true;
          }
        }
      }
    }
    return false;
  }

  stampCutterPose(tip: Vec3, toolAxis: Vec3, tool: CamToolDefinition): void {
    const r = tool.diameterMm * 0.5;
    const L = tool.fluteLengthMm;
    const isBall = tool.kind === 'ball-endmill';
    const sMin = isBall ? r : 0;
    const [ax, ay, az] = toolAxis;
    const [tx, ty, tz] = tip;
    const rx = r * Math.sqrt(Math.max(0, 1 - ax * ax)) + (isBall ? r : 0);
    const ry = r * Math.sqrt(Math.max(0, 1 - ay * ay)) + (isBall ? r : 0);
    const rz = r * Math.sqrt(Math.max(0, 1 - az * az)) + (isBall ? r : 0);
    const { min } = this.boundsMm;
    const { nx, ny, nz, pitchMm } = this.spec;
    const rng = (a: number, b: number, pad: number, m: number, n: number): readonly [number, number] => [
      Math.max(0, Math.floor((Math.min(a, b) - pad - m) / pitchMm)),
      Math.min(n - 1, Math.ceil((Math.max(a, b) + pad - m) / pitchMm)),
    ];
    const [ix0, ix1] = rng(tx, tx + L * ax, rx, min[0], nx);
    const [iy0, iy1] = rng(ty, ty + L * ay, ry, min[1], ny);
    const [iz0, iz1] = rng(tz, tz + L * az, rz, min[2], nz);
    const bcx = tx + r * ax, bcy = ty + r * ay, bcz = tz + r * az;

    const cut = (rayIdx: number, ox: number, oy: number, oz: number, ai: 0 | 1 | 2): void => {
      if (this.counts[rayIdx] === 0) return;
      if (rayCyl(ox - tx, oy - ty, oz - tz, ai, ax, ay, az, r, sMin, L, this.iv)) this.subtractInterval(rayIdx, this.iv[0], this.iv[1]);
      if (isBall && raySphere(ox, oy, oz, ai, bcx, bcy, bcz, r, this.iv2)) this.subtractInterval(rayIdx, this.iv2[0], this.iv2[1]);
    };

    for (let iy = iy0; iy <= iy1; iy += 1) {
      const y = min[1] + iy * pitchMm;
      for (let ix = ix0; ix <= ix1; ix += 1) cut(iy * nx + ix, min[0] + ix * pitchMm, y, 0, 2);
    }
    for (let iz = iz0; iz <= iz1; iz += 1) {
      const z = min[2] + iz * pitchMm;
      for (let ix = ix0; ix <= ix1; ix += 1) cut(this.yOff + iz * nx + ix, min[0] + ix * pitchMm, 0, z, 1);
      for (let iy = iy0; iy <= iy1; iy += 1) cut(this.xOff + iz * ny + iy, 0, min[1] + iy * pitchMm, z, 0);
    }
  }

  simulateMoves(moves: readonly ToolpathMove[], tool: CamToolDefinition): { readonly stampedPoseCount: number } {
    validateCamToolDefinition(tool);
    const stepMm = Math.max(0.05, this.spec.pitchMm * 0.5);
    let posWcs: Vec3 | null = null;
    let posLocal: Vec3 | null = null;
    let axis: Vec3 = [0, 0, 1];
    let wp: ActiveWorkplaneFrame | null = null;
    let stampedPoseCount = 0;

    for (const m of moves) {
      if (m.kind === 'workplane') {
        wp = m.mode === 'activate' ? { originMm: m.originMm, xAxis: m.xAxis, yAxis: m.yAxis, zAxis: m.zAxis } : null;
        posLocal = null;
        if (wp !== null) axis = wp.zAxis;
      } else if (m.kind === 'rapid') {
        posLocal = m.target;
        posWcs = wpPointToWcs(m.target, wp);
        axis = wpAxisToWcs(m.toolAxis, wp, axis);
      } else if (m.kind === 'linear') {
        const tgtWcs = wpPointToWcs(m.target, wp);
        const na = wpAxisToWcs(m.toolAxis, wp, axis);
        if (posWcs === null) {
          this.stampCutterPose(tgtWcs, na, tool);
          stampedPoseCount += 1;
        } else {
          const steps = Math.max(1, Math.ceil(Math.hypot(tgtWcs[0] - posWcs[0], tgtWcs[1] - posWcs[1], tgtWcs[2] - posWcs[2]) / stepMm));
          for (let s = 0; s <= steps; s += 1) {
            const t = s / steps;
            this.stampCutterPose(
              [posWcs[0] + (tgtWcs[0] - posWcs[0]) * t, posWcs[1] + (tgtWcs[1] - posWcs[1]) * t, posWcs[2] + (tgtWcs[2] - posWcs[2]) * t],
              s === 0 ? axis : s === steps ? na : slerpUnitVec3(axis, na, t),
              tool,
            );
            stampedPoseCount += 1;
          }
        }
        posLocal = m.target; posWcs = tgtWcs; axis = na;
      } else if (m.kind === 'arc-cw' || m.kind === 'arc-ccw') {
        const startLoc = posLocal ?? m.target;
        const geom = computeArcMoveGeometry(startLoc, m);
        const na = wpAxisToWcs(undefined, wp, axis);
        const steps = Math.max(2, Math.ceil(geom.arcLengthMm / stepMm));
        for (let s = 0; s <= steps; s += 1) {
          const t = s / steps;
          const ang = geom.startAngleRad + geom.sweepAngleRad * t;
          const u = geom.radiusMm * Math.cos(ang);
          const v = geom.radiusMm * Math.sin(ang);
          const locPt: Vec3 =
            m.plane === 'XY'
              ? [geom.center[0] + u, geom.center[1] + v, startLoc[2] + (m.target[2] - startLoc[2]) * t]
              : m.plane === 'XZ'
                ? [geom.center[0] + u, startLoc[1] + (m.target[1] - startLoc[1]) * t, geom.center[2] + v]
                : [startLoc[0] + (m.target[0] - startLoc[0]) * t, geom.center[1] + u, geom.center[2] + v];
          this.stampCutterPose(wpPointToWcs(locPt, wp), na, tool);
          stampedPoseCount += 1;
        }
        posLocal = m.target; posWcs = wpPointToWcs(m.target, wp); axis = na;
      } else if (m.kind === 'drill-cycle') {
        posLocal = [m.target[0], m.target[1], m.retractZMm];
        posWcs = wpPointToWcs(posLocal, wp);
      }
    }
    return { stampedPoseCount };
  }

  measureSurfaceDeviation(
    samples: readonly SurfaceMetrologySample[],
    maxAxisStepDeg: number,
    toleranceMm = 0.05,
  ): VirtualCutDeviationReport {
    const { min } = this.boundsMm;
    const { nx, ny, nz, pitchMm } = this.spec;
    const dims: readonly [number, number, number] = [nx, ny, nz];
    const spans: number[] = [];
    let maxDev = 0, sumDev = 0, maxGouge = 0, maxRest = 0, gougeCount = 0, measured = 0;

    for (const s of samples) {
      const p = s.point;
      const n = normalizeUnitVec3(s.normal, 'sample.normal');
      const dom: 0 | 1 | 2 = Math.abs(n[2]) >= Math.abs(n[0]) && Math.abs(n[2]) >= Math.abs(n[1]) ? 2 : Math.abs(n[1]) >= Math.abs(n[0]) ? 1 : 0;
      const uA: 0 | 1 | 2 = dom === 0 ? 1 : 0;
      const vA: 0 | 1 | 2 = dom === 2 ? 1 : 2;
      const iu = Math.max(0, Math.min(dims[uA] - 1, Math.round((p[uA] - min[uA]) / pitchMm)));
      const iv = Math.max(0, Math.min(dims[vA] - 1, Math.round((p[vA] - min[vA]) / pitchMm)));
      const rayIdx = dom === 2 ? iv * nx + iu : dom === 1 ? this.yOff + iv * nx + iu : this.xOff + iv * ny + iu;
      const ru = min[uA] + iu * pitchMm, rv = min[vA] + iv * pitchMm;
      const tExp = p[dom] - ((ru - p[uA]) * n[uA] + (rv - p[vA]) * n[vA]) / n[dom];

      this.getRaySpans(rayIdx, spans);
      if (spans.length === 0) continue;
      let bestSigned = Infinity, bestAbs = Infinity;
      for (let i = 0; i < spans.length; i += 2) {
        const tSurf = n[dom] > 0 ? spans[i + 1]! : spans[i]!;
        const signed = (tSurf - tExp) * n[dom];
        if (Math.abs(signed) < bestAbs) { bestAbs = Math.abs(signed); bestSigned = signed; }
      }
      measured += 1; sumDev += bestAbs;
      if (bestAbs > maxDev) maxDev = bestAbs;
      if (bestSigned < 0) {
        if (-bestSigned > maxGouge) maxGouge = -bestSigned;
        if (-bestSigned > toleranceMm) gougeCount += 1;
      } else if (bestSigned > maxRest) maxRest = bestSigned;
    }

    return {
      sampleCount: measured,
      maxDeviationMm: maxDev,
      meanDeviationMm: measured > 0 ? sumDev / measured : 0,
      maxGougeMm: maxGouge,
      maxRestMm: maxRest,
      gougeCount,
      maxAxisStepDeg,
      passedTolerance: measured > 0 && maxDev <= toleranceMm && gougeCount === 0 && maxAxisStepDeg <= 1.0,
    };
  }

  buildPreviewMesh(maxGridDim = 128): TriDexelPreviewMesh {
    const cap = Math.max(2, Math.min(128, Math.floor(maxGridDim)));
    const gx = Math.min(this.spec.nx, cap), gy = Math.min(this.spec.ny, cap);
    const { min } = this.boundsMm;
    const { nx, ny, pitchMm } = this.spec;
    const positions = new Float32Array(gx * gy * 3);
    const normals = new Float32Array(gx * gy * 3);
    const indices = new Uint32Array((gx - 1) * (gy - 1) * 6);
    const spans: number[] = [];

    for (let j = 0; j < gy; j += 1) {
      const iy = Math.min(ny - 1, Math.round((j * (ny - 1)) / (gy - 1)));
      for (let i = 0; i < gx; i += 1) {
        const ix = Math.min(nx - 1, Math.round((i * (nx - 1)) / (gx - 1)));
        this.getRaySpans(iy * nx + ix, spans);
        const off = (j * gx + i) * 3;
        positions[off] = min[0] + ix * pitchMm;
        positions[off + 1] = min[1] + iy * pitchMm;
        positions[off + 2] = spans.length > 0 ? spans[spans.length - 1]! : min[2];
      }
    }
    for (let j = 0; j < gy; j += 1) {
      const j0 = Math.max(0, j - 1), j1 = Math.min(gy - 1, j + 1);
      for (let i = 0; i < gx; i += 1) {
        const i0 = Math.max(0, i - 1), i1 = Math.min(gx - 1, i + 1);
        const l = (j * gx + i0) * 3, r = (j * gx + i1) * 3, d = (j0 * gx + i) * 3, u = (j1 * gx + i) * 3;
        const zx = (positions[r + 2]! - positions[l + 2]!) / ((positions[r]! - positions[l]!) || 1);
        const zy = (positions[u + 2]! - positions[d + 2]!) / ((positions[u + 1]! - positions[d + 1]!) || 1);
        const len = Math.hypot(-zx, -zy, 1) || 1;
        const off = (j * gx + i) * 3;
        normals[off] = -zx / len; normals[off + 1] = -zy / len; normals[off + 2] = 1 / len;
      }
    }
    let ptr = 0;
    for (let j = 0; j < gy - 1; j += 1) {
      for (let i = 0; i < gx - 1; i += 1) {
        const a = j * gx + i, b = a + 1, c = a + gx, d = c + 1;
        indices[ptr++] = a; indices[ptr++] = b; indices[ptr++] = d;
        indices[ptr++] = a; indices[ptr++] = d; indices[ptr++] = c;
      }
    }
    return {
      positions, normals, indices, gridX: gx, gridY: gy,
      triangleCount: (gx - 1) * (gy - 1) * 2,
      memoryBytes: positions.byteLength + normals.byteLength + indices.byteLength,
    };
  }
}

/* ============================================================================
 * Flat TypedArray SoA 3D Triangle BVH + Exact Swept-Capsule Collision (C-08)
 * ========================================================================== */

function segAabbDistSq(p0: Vec3, p1: Vec3, bMin: Vec3, bMax: Vec3): number {
  const d: Vec3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const ts: number[] = [0, 1];
  for (let k = 0; k < 3; k += 1) {
    const dk = d[k]!;
    if (Math.abs(dk) > 1e-14) {
      const t0 = (bMin[k]! - p0[k]!) / dk;
      const t1 = (bMax[k]! - p0[k]!) / dk;
      if (t0 > 0 && t0 < 1) ts.push(t0);
      if (t1 > 0 && t1 < 1) ts.push(t1);
    }
  }
  ts.sort((a, b) => a - b);
  const evalSq = (t: number): number => {
    let sum = 0;
    for (let k = 0; k < 3; k += 1) {
      const c = p0[k]! + t * d[k]!;
      const e = c < bMin[k]! ? bMin[k]! - c : c > bMax[k]! ? c - bMax[k]! : 0;
      sum += e * e;
    }
    return sum;
  };
  let best = Infinity;
  for (let i = 0; i < ts.length; i += 1) {
    best = Math.min(best, evalSq(ts[i]!));
    if (i + 1 < ts.length) {
      const tm = 0.5 * (ts[i]! + ts[i + 1]!);
      let qa = 0, qb = 0;
      for (let k = 0; k < 3; k += 1) {
        const cm = p0[k]! + tm * d[k]!;
        if (cm < bMin[k]!) { qa += d[k]! * d[k]!; qb += d[k]! * (p0[k]! - bMin[k]!); }
        else if (cm > bMax[k]!) { qa += d[k]! * d[k]!; qb += d[k]! * (p0[k]! - bMax[k]!); }
      }
      if (qa > 1e-14) {
        const tStar = -qb / qa;
        if (tStar > ts[i]! && tStar < ts[i + 1]!) best = Math.min(best, evalSq(tStar));
      }
    }
  }
  return best;
}

function ptTriDistSq(p: Vec3, a: Vec3, b: Vec3, c: Vec3): number {
  const ab: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const ap: Vec3 = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const d1 = ab[0] * ap[0] + ab[1] * ap[1] + ab[2] * ap[2];
  const d2 = ac[0] * ap[0] + ac[1] * ap[1] + ac[2] * ap[2];
  if (d1 <= 0 && d2 <= 0) return ap[0] * ap[0] + ap[1] * ap[1] + ap[2] * ap[2];
  const bp: Vec3 = [p[0] - b[0], p[1] - b[1], p[2] - b[2]];
  const d3 = ab[0] * bp[0] + ab[1] * bp[1] + ab[2] * bp[2];
  const d4 = ac[0] * bp[0] + ac[1] * bp[1] + ac[2] * bp[2];
  if (d3 >= 0 && d4 <= d3) return bp[0] * bp[0] + bp[1] * bp[1] + bp[2] * bp[2];
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    const x = a[0] + v * ab[0] - p[0], y = a[1] + v * ab[1] - p[1], z = a[2] + v * ab[2] - p[2];
    return x * x + y * y + z * z;
  }
  const cp: Vec3 = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
  const d5 = ab[0] * cp[0] + ab[1] * cp[1] + ab[2] * cp[2];
  const d6 = ac[0] * cp[0] + ac[1] * cp[1] + ac[2] * cp[2];
  if (d6 >= 0 && d5 <= d6) return cp[0] * cp[0] + cp[1] * cp[1] + cp[2] * cp[2];
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    const x = a[0] + w * ac[0] - p[0], y = a[1] + w * ac[1] - p[1], z = a[2] + w * ac[2] - p[2];
    return x * x + y * y + z * z;
  }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + d5 - d6);
    const x = b[0] + w * (c[0] - b[0]) - p[0], y = b[1] + w * (c[1] - b[1]) - p[1], z = b[2] + w * (c[2] - b[2]) - p[2];
    return x * x + y * y + z * z;
  }
  const inv = 1 / (va + vb + vc);
  const v = vb * inv, w = vc * inv;
  const x = a[0] + ab[0] * v + ac[0] * w - p[0], y = a[1] + ab[1] * v + ac[1] * w - p[1], z = a[2] + ab[2] * v + ac[2] * w - p[2];
  return x * x + y * y + z * z;
}

function segSegDistSq(p0: Vec3, p1: Vec3, q0: Vec3, q1: Vec3): number {
  const u: Vec3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const v: Vec3 = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]];
  const w: Vec3 = [p0[0] - q0[0], p0[1] - q0[1], p0[2] - q0[2]];
  const a = u[0] * u[0] + u[1] * u[1] + u[2] * u[2];
  const e = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
  const f = v[0] * w[0] + v[1] * w[1] + v[2] * w[2];
  let s = 0, t = 0;
  if (a <= 1e-14 && e <= 1e-14) return w[0] * w[0] + w[1] * w[1] + w[2] * w[2];
  if (a <= 1e-14) t = Math.max(0, Math.min(1, f / e));
  else {
    const c = u[0] * w[0] + u[1] * w[1] + u[2] * w[2];
    if (e <= 1e-14) s = Math.max(0, Math.min(1, -c / a));
    else {
      const b = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
      const den = a * e - b * b;
      s = den !== 0 ? Math.max(0, Math.min(1, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)); }
      else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)); }
    }
  }
  const dx = p0[0] + u[0] * s - (q0[0] + v[0] * t);
  const dy = p0[1] + u[1] * s - (q0[1] + v[1] * t);
  const dz = p0[2] + u[2] * s - (q0[2] + v[2] * t);
  return dx * dx + dy * dy + dz * dz;
}

function segTriDistSq(p0: Vec3, p1: Vec3, a: Vec3, b: Vec3, c: Vec3): number {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
  const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
  const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
  const det = e1x * hx + e1y * hy + e1z * hz;
  if (Math.abs(det) > 1e-14) {
    const inv = 1 / det;
    const sx = p0[0] - a[0], sy = p0[1] - a[1], sz = p0[2] - a[2];
    const u = inv * (sx * hx + sy * hy + sz * hz);
    if (u >= -1e-9 && u <= 1 + 1e-9) {
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
      const v = inv * (dx * qx + dy * qy + dz * qz);
      if (v >= -1e-9 && u + v <= 1 + 1e-9) {
        const t = inv * (e2x * qx + e2y * qy + e2z * qz);
        if (t >= 0 && t <= 1) return 0;
      }
    }
  }
  return Math.min(
    ptTriDistSq(p0, a, b, c),
    ptTriDistSq(p1, a, b, c),
    segSegDistSq(p0, p1, a, b),
    segSegDistSq(p0, p1, b, c),
    segSegDistSq(p0, p1, c, a),
  );
}

class FlatTriangleBvh {
  private readonly pos: Float32Array;
  private readonly idx: Uint32Array;
  private readonly order: Int32Array;
  private readonly bounds: Float32Array;
  private readonly leftOrStart: Int32Array;
  private readonly rightOrCount: Int32Array;
  private readonly stack = new Int32Array(128);
  private nodeCount = 0;

  constructor(mesh: TessellatedMesh) {
    this.pos = mesh.positions;
    this.idx = mesh.indices;
    const nTri = Math.floor(mesh.indices.length / 3);
    const maxNodes = Math.max(1, nTri * 2);
    this.order = new Int32Array(nTri);
    this.bounds = new Float32Array(maxNodes * 6);
    this.leftOrStart = new Int32Array(maxNodes);
    this.rightOrCount = new Int32Array(maxNodes);
    const cent = new Float32Array(nTri * 3);
    for (let t = 0; t < nTri; t += 1) {
      this.order[t] = t;
      const i0 = mesh.indices[t * 3]! * 3, i1 = mesh.indices[t * 3 + 1]! * 3, i2 = mesh.indices[t * 3 + 2]! * 3;
      for (let k = 0; k < 3; k += 1) cent[t * 3 + k] = (mesh.positions[i0 + k]! + mesh.positions[i1 + k]! + mesh.positions[i2 + k]!) / 3;
    }
    if (nTri > 0) this.build(0, nTri, cent);
  }

  private build(start: number, end: number, cent: Float32Array): number {
    const ni = this.nodeCount++;
    const bo = ni * 6;
    const bMin = [Infinity, Infinity, Infinity];
    const bMax = [-Infinity, -Infinity, -Infinity];
    const cMin = [Infinity, Infinity, Infinity];
    const cMax = [-Infinity, -Infinity, -Infinity];
    for (let i = start; i < end; i += 1) {
      const t = this.order[i]!;
      for (let k = 0; k < 3; k += 1) {
        const cv = cent[t * 3 + k]!;
        if (cv < cMin[k]!) cMin[k] = cv; if (cv > cMax[k]!) cMax[k] = cv;
      }
      for (let v = 0; v < 3; v += 1) {
        const vo = this.idx[t * 3 + v]! * 3;
        for (let k = 0; k < 3; k += 1) {
          const pv = this.pos[vo + k]!;
          if (pv < bMin[k]!) bMin[k] = pv; if (pv > bMax[k]!) bMax[k] = pv;
        }
      }
    }
    for (let k = 0; k < 3; k += 1) { this.bounds[bo + k] = bMin[k]!; this.bounds[bo + 3 + k] = bMax[k]!; }
    const count = end - start;
    if (count <= 8) { this.leftOrStart[ni] = start; this.rightOrCount[ni] = -count; return ni; }
    const axis = cMax[0]! - cMin[0]! >= cMax[1]! - cMin[1]! && cMax[0]! - cMin[0]! >= cMax[2]! - cMin[2]! ? 0 : cMax[1]! - cMin[1]! >= cMax[2]! - cMin[2]! ? 1 : 2;
    const split = 0.5 * (cMin[axis]! + cMax[axis]!);
    let mid = start;
    for (let i = start; i < end; i += 1) {
      if (cent[this.order[i]! * 3 + axis]! < split) {
        const tmp = this.order[mid]!; this.order[mid] = this.order[i]!; this.order[i] = tmp; mid += 1;
      }
    }
    if (mid === start || mid === end) mid = (start + end) >> 1;
    this.leftOrStart[ni] = this.build(start, mid, cent);
    this.rightOrCount[ni] = this.build(mid, end, cent);
    return ni;
  }

  minDist(p0: Vec3, p1: Vec3, maxDist: number): readonly [number, Vec3 | null] {
    if (this.nodeCount === 0) return [Infinity, null];
    let bestSq = maxDist * maxDist, bestTri = -1, sp = 0;
    this.stack[sp++] = 0;
    const vAt = (off: number): Vec3 => [this.pos[off]!, this.pos[off + 1]!, this.pos[off + 2]!];
    while (sp > 0) {
      const ni = this.stack[--sp]!;
      const bo = ni * 6;
      if (segAabbDistSq(p0, p1, [this.bounds[bo]!, this.bounds[bo + 1]!, this.bounds[bo + 2]!], [this.bounds[bo + 3]!, this.bounds[bo + 4]!, this.bounds[bo + 5]!]) >= bestSq) continue;
      const rc = this.rightOrCount[ni]!;
      if (rc < 0) {
        for (let i = this.leftOrStart[ni]!, end = i - rc; i < end; i += 1) {
          const t = this.order[i]!;
          const dSq = segTriDistSq(p0, p1, vAt(this.idx[t * 3]! * 3), vAt(this.idx[t * 3 + 1]! * 3), vAt(this.idx[t * 3 + 2]! * 3));
          if (dSq < bestSq) { bestSq = dSq; bestTri = t; if (bestSq <= 1e-14) break; }
        }
      } else {
        this.stack[sp++] = this.leftOrStart[ni]!;
        this.stack[sp++] = rc;
      }
    }
    if (bestTri < 0) return [Infinity, null];
    const a = vAt(this.idx[bestTri * 3]! * 3), b = vAt(this.idx[bestTri * 3 + 1]! * 3), c = vAt(this.idx[bestTri * 3 + 2]! * 3);
    return [Math.sqrt(bestSq), [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]];
  }
}

export interface HolderCollisionDetectorOptions {
  readonly partMesh?: TessellatedMesh | undefined;
  readonly keepOutBoxes?: readonly CamFixtureKeepOutBox[] | undefined;
  readonly tableZMm?: number | undefined;
  readonly clearanceMm?: number | undefined;
  readonly triDexel?: TriDexelSimulator | undefined;
}

/** Flat SoA BVH + Fixture + Table + Rapid-Stock Stepped-Holder Collision Detector (`M7.2`, `C-08`). */
export class HolderCollisionDetector {
  private readonly bvh: FlatTriangleBvh | null;
  private readonly keepOutBoxes: readonly CamFixtureKeepOutBox[];
  private readonly tableZMm: number | null;
  private readonly clearanceMm: number;
  private readonly triDexel: TriDexelSimulator | null;

  constructor(options: HolderCollisionDetectorOptions) {
    this.bvh = options.partMesh !== undefined ? new FlatTriangleBvh(options.partMesh) : null;
    this.keepOutBoxes = options.keepOutBoxes ?? [];
    this.tableZMm = options.tableZMm ?? null;
    this.clearanceMm = options.clearanceMm ?? 0;
    this.triDexel = options.triDexel ?? null;
  }

  checkPose(
    tip: Vec3, toolAxis: Vec3, tool: CamToolDefinition, moveIndex = 0, subStepIndex = 0, isRapid = false,
  ): { readonly events: readonly HolderCollisionEvent[]; readonly repulsiveHint: Vec3 | null } {
    const ax = normalizeUnitVec3(toolAxis, 'toolAxis');
    const segs: { c: 'flute-noncutting' | 'shank' | 'holder'; s0: number; s1: number; r: number; part: boolean }[] = [
      { c: 'flute-noncutting', s0: 0, s1: tool.fluteLengthMm, r: tool.diameterMm * 0.5, part: false },
    ];
    if (tool.overallStickoutMm > tool.fluteLengthMm + 1e-6) {
      segs.push({ c: 'shank', s0: tool.fluteLengthMm, s1: tool.overallStickoutMm, r: tool.shankDiameterMm * 0.5, part: true });
    }
    let sAcc = tool.overallStickoutMm;
    for (const h of tool.holderProfile ?? []) {
      segs.push({ c: 'holder', s0: sAcc, s1: sAcc + h.heightMm, r: h.diameterMm * 0.5, part: true });
      sAcc += h.heightMm;
    }

    const events: HolderCollisionEvent[] = [];
    let hint: Vec3 | null = null;
    const sinT = Math.sqrt(Math.max(0, 1 - ax[2] * ax[2]));

    if (isRapid && this.triDexel?.intersectsStock(tip, ax, tool.diameterMm * 0.5, tool.fluteLengthMm)) {
      events.push({
        moveIndex, subStepIndex, component: 'flute-noncutting', obstacleKind: 'stock-rapid',
        obstacleId: 'tridexel-stock', penetrationMm: tool.diameterMm * 0.5, tipPositionMm: tip, toolAxis: ax,
      });
    }

    for (const seg of segs) {
      const p0: Vec3 = [tip[0] + seg.s0 * ax[0], tip[1] + seg.s0 * ax[1], tip[2] + seg.s0 * ax[2]];
      const p1: Vec3 = [tip[0] + seg.s1 * ax[0], tip[1] + seg.s1 * ax[1], tip[2] + seg.s1 * ax[2]];
      const th = seg.r + this.clearanceMm;
      const mid: Vec3 = [0.5 * (p0[0] + p1[0]), 0.5 * (p0[1] + p1[1]), 0.5 * (p0[2] + p1[2])];

      if (seg.part && this.bvh !== null) {
        const [d, tc] = this.bvh.minDist(p0, p1, th);
        if (d < th - 1e-6) {
          events.push({ moveIndex, subStepIndex, component: seg.c, obstacleKind: 'part', obstacleId: 'part-mesh', penetrationMm: th - d, tipPositionMm: tip, toolAxis: ax });
          if (hint === null && tc !== null) hint = [mid[0] - tc[0], mid[1] - tc[1], mid[2] - tc[2]];
        }
      }
      for (const box of this.keepOutBoxes) {
        const d = Math.sqrt(segAabbDistSq(p0, p1, box.boundsMm.min, box.boundsMm.max));
        if (d < th - 1e-6) {
          events.push({ moveIndex, subStepIndex, component: seg.c, obstacleKind: 'fixture', obstacleId: box.id, penetrationMm: th - d, tipPositionMm: tip, toolAxis: ax });
          if (hint === null) {
            hint = [
              mid[0] - 0.5 * (box.boundsMm.min[0] + box.boundsMm.max[0]),
              mid[1] - 0.5 * (box.boundsMm.min[1] + box.boundsMm.max[1]),
              mid[2] - 0.5 * (box.boundsMm.min[2] + box.boundsMm.max[2]),
            ];
          }
        }
      }
      if (this.tableZMm !== null) {
        const limZ = this.tableZMm + this.clearanceMm;
        const minZ = Math.min(p0[2], p1[2]) - seg.r * sinT;
        if (minZ < limZ - 1e-6) {
          events.push({ moveIndex, subStepIndex, component: seg.c, obstacleKind: 'table', obstacleId: 'machine-table', penetrationMm: limZ - minZ, tipPositionMm: tip, toolAxis: ax });
          if (hint === null) hint = [0, 0, 1];
        }
      }
    }
    return { events, repulsiveHint: hint };
  }

  checkMoves(moves: readonly ToolpathMove[], tool: CamToolDefinition, sampleStepMm = 2.0): CollisionCheckReport {
    validateCamToolDefinition(tool);
    validatePositiveStep('sampleStepMm', sampleStepMm);
    const events: HolderCollisionEvent[] = [];
    let maxPen = 0, checked = 0;
    let pos: Vec3 | null = null;
    let axis: Vec3 = [0, 0, 1];
    let wp: ActiveWorkplaneFrame | null = null;
    const record = (evList: readonly HolderCollisionEvent[]): void => {
      for (const e of evList) { events.push(e); if (e.penetrationMm > maxPen) maxPen = e.penetrationMm; }
    };
    for (let mi = 0; mi < moves.length; mi += 1) {
      const m = moves[mi]!;
      if (m.kind === 'workplane') {
        wp = m.mode === 'activate' ? { originMm: m.originMm, xAxis: m.xAxis, yAxis: m.yAxis, zAxis: m.zAxis } : null;
        if (wp !== null) axis = wp.zAxis;
        continue;
      }
      if (m.kind === 'arc-cw' || m.kind === 'arc-ccw') {
        pos = wpPointToWcs(m.target, wp);
        continue;
      }
      if (m.kind === 'drill-cycle') {
        pos = wpPointToWcs([m.target[0], m.target[1], m.retractZMm], wp);
        continue;
      }
      if (m.kind !== 'rapid' && m.kind !== 'linear') continue;
      const isRapid = m.kind === 'rapid';
      const tgtWcs = wpPointToWcs(m.target, wp);
      const na = wpAxisToWcs(m.toolAxis, wp, axis);
      if (pos === null) {
        checked += 1;
        record(this.checkPose(tgtWcs, na, tool, mi, 0, isRapid).events);
      } else {
        const steps = Math.max(1, Math.ceil(Math.hypot(tgtWcs[0] - pos[0], tgtWcs[1] - pos[1], tgtWcs[2] - pos[2]) / sampleStepMm));
        for (let s = 1; s <= steps; s += 1) {
          const t = s / steps;
          checked += 1;
          record(
            this.checkPose(
              [pos[0] + (tgtWcs[0] - pos[0]) * t, pos[1] + (tgtWcs[1] - pos[1]) * t, pos[2] + (tgtWcs[2] - pos[2]) * t],
              s === steps ? na : slerpUnitVec3(axis, na, t),
              tool, mi, s, isRapid,
            ).events,
          );
        }
      }
      pos = tgtWcs; axis = na;
    }
    return { collisionCount: events.length, maxPenetrationMm: maxPen, events, checkedSampleCount: checked };
  }

  computeTiltAwayAxis(
    tip: Vec3, nominalAxis: Vec3, surfaceNormal: Vec3, tool: CamToolDefinition,
    options?: { readonly maxTiltDeg?: number | undefined; readonly tiltStepDeg?: number | undefined; readonly minNormalDot?: number | undefined },
  ): TiltAwayResult {
    const nom = normalizeUnitVec3(nominalAxis, 'nominalAxis');
    const nrm = normalizeUnitVec3(surfaceNormal, 'surfaceNormal');
    const maxDeg = options?.maxTiltDeg ?? 45;
    const stepDeg = options?.tiltStepDeg ?? 3;
    const minDot = options?.minNormalDot ?? 0.15;
    const init = this.checkPose(tip, nom, tool);
    if (init.events.length === 0) return { axis: nom, tiltedDeg: 0, collisionFree: true };

    const ref: Vec3 = Math.abs(nom[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const u = normalizeUnitVec3([ref[1] * nom[2] - ref[2] * nom[1], ref[2] * nom[0] - ref[0] * nom[2], ref[0] * nom[1] - ref[1] * nom[0]], 'u');
    const v: Vec3 = [nom[1] * u[2] - nom[2] * u[1], nom[2] * u[0] - nom[0] * u[2], nom[0] * u[1] - nom[1] * u[0]];
    const dirs: Vec3[] = [];
    if (init.repulsiveHint !== null) {
      const h = init.repulsiveHint;
      const p = h[0] * nom[0] + h[1] * nom[1] + h[2] * nom[2];
      const rx = h[0] - p * nom[0], ry = h[1] - p * nom[1], rz = h[2] - p * nom[2];
      const rl = Math.hypot(rx, ry, rz);
      if (rl > 1e-6) dirs.push([rx / rl, ry / rl, rz / rl]);
    }
    for (let k = 0; k < 12; k += 1) {
      const phi = (k * Math.PI * 2) / 12;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      dirs.push([u[0] * cp + v[0] * sp, u[1] * cp + v[1] * sp, u[2] * cp + v[2] * sp]);
    }
    for (let deg = stepDeg; deg <= maxDeg + 1e-9; deg += stepDeg) {
      const aDeg = Math.min(deg, maxDeg);
      const ct = Math.cos((aDeg * Math.PI) / 180), st = Math.sin((aDeg * Math.PI) / 180);
      for (const d of dirs) {
        const cand: Vec3 = [nom[0] * ct + d[0] * st, nom[1] * ct + d[1] * st, nom[2] * ct + d[2] * st];
        if (cand[0] * nrm[0] + cand[1] * nrm[1] + cand[2] * nrm[2] < minDot) continue;
        if (this.checkPose(tip, cand, tool).events.length === 0) return { axis: cand, tiltedDeg: aDeg, collisionFree: true };
      }
    }
    return { axis: nom, tiltedDeg: 0, collisionFree: false };
  }
}
