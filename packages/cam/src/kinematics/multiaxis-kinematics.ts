/**
 * Headless 4-Topology Multi-Axis CNC Kinematics, Dual-Branch Pole Avoidance,
 * `3+2` Tilted Workplane Euler Decomposition & `<= 1.0 deg` Move Subdivision (`M7.2`, `R11` §4.1.1).
 *
 * Strictly pure TypeScript (zero DOM/Three.js/`occt-wasm` imports), canonical IEEE-754 mm.
 */

import type { Vec3 } from '@sjcad/kernel';
import { CamValidationError } from '../library/tool-library.js';
import type {
  CamMachineKinematicsConfig,
  CamRotaryAnglesDeg,
  CamWcsFrame,
  ToolpathMove,
} from '../ir/cam-ir.js';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const POLE_EPS = 1e-9;
const LIM_EPS = 1e-9;
const PLANE_EPS = 1e-5;

/** Solved rotary pose with machine coordinates and round-trip self-check metadata. */
export interface SolvedRotaryPose {
  readonly aDeg?: number | undefined;
  readonly bDeg?: number | undefined;
  readonly cDeg?: number | undefined;
  readonly machineXyzMm: Vec3;
  readonly verifiedToolAxis: Vec3;
  readonly branchIndex: 0 | 1;
  readonly nearSingularity: boolean;
}

/** Complete orthonormal `3+2` tilted workplane decomposition for G68.2 / CYCLE800 / PLANE SPATIAL. */
export interface TiltedWorkplaneDecomposition {
  readonly originMm: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly zAxis: Vec3;
  readonly quaternion: readonly [number, number, number, number];
  readonly eulerZYZDeg: readonly [number, number, number];
  readonly eulerXYZDeg: readonly [number, number, number];
  readonly rotaryDeg: CamRotaryAnglesDeg;
}

/** Options controlling 5-axis geodesic/rotary subdivision (`C-04 <= 1.0 deg`). */
export interface SubdivideFiveAxisOptions {
  readonly maxAxisStepDeg?: number | undefined;
  readonly tcpcEnabled?: boolean | undefined;
  readonly computeInverseTimeFeed?: boolean | undefined;
}

/** Result of subdividing and solving rotary coordinates across a 5-axis move sequence. */
export interface SubdivideFiveAxisResult {
  readonly moves: readonly ToolpathMove[];
  readonly maxAxisStepDeg: number;
  readonly maxRotaryStepDeg: number;
  readonly subdividedCount: number;
}

/** Reference default 5-axis A/C trunnion kinematics profile (`sourceTag: 'reference-default'`). */
export const DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS: CamMachineKinematicsConfig = Object.freeze({
  topology: '5-axis-ac-trunnion',
  primaryAxis: 'A',
  secondaryAxis: 'C',
  primaryLimitsDeg: Object.freeze([-110, 110] as const),
  pivotToGaugeLengthMm: 0,
  pivotOffsetMm: Object.freeze([0, 0, 0] as const),
  maxRapidMmPerMin: 12_000,
  maxAxisStepDeg: 1.0,
  supportsTcpc: true,
  supportsTiltedWorkPlane: true,
  supportsInverseTimeFeed: true,
  supportsArcPlanes: true,
  sourceTag: 'reference-default',
});

type Mat3 = readonly [number, number, number, number, number, number, number, number, number];
const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Normalize a 3D vector; throws `CamValidationError('INVALID_OPERATION')` if degenerate. */
export function normalizeUnitVec3(v: Vec3, field = 'toolAxis'): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (!Number.isFinite(len) || len <= 1e-12) {
    throw new CamValidationError('INVALID_OPERATION', `${field} must be a non-zero finite vector.`, field);
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Geodesic angular separation between two unit vectors in degrees (`[0, 180]`). */
export function angleDegBetweenUnitAxes(a: Vec3, b: Vec3): number {
  return Math.acos(clamp(dot3(a, b), -1, 1)) * R2D;
}

/** Geodesic spherical linear interpolation between two unit vectors for `t in [0, 1]`. */
export function slerpUnitVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  const d = clamp(dot3(a, b), -1, 1);
  if (d > 1 - 1e-10) {
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    const z = a[2] + (b[2] - a[2]) * t;
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  }
  const omega = Math.acos(d);
  const s = Math.sin(omega);
  if (s < 1e-10) {
    const orth = normalizeUnitVec3(cross3(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]), 'slerp');
    const c = Math.cos(Math.PI * t);
    const sn = Math.sin(Math.PI * t);
    return [a[0] * c + orth[0] * sn, a[1] * c + orth[1] * sn, a[2] * c + orth[2] * sn];
  }
  const w0 = Math.sin((1 - t) * omega) / s;
  const w1 = Math.sin(t * omega) / s;
  const x = a[0] * w0 + b[0] * w1;
  const y = a[1] * w0 + b[1] * w1;
  const z = a[2] * w0 + b[2] * w1;
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

function rotAxis(axis: 0 | 1 | 2, deg: number): Mat3 {
  const c = Math.cos(deg * D2R);
  const s = Math.sin(deg * D2R);
  return axis === 0
    ? [1, 0, 0, 0, c, -s, 0, s, c]
    : axis === 1
      ? [c, 0, s, 0, 1, 0, -s, 0, c]
      : [c, -s, 0, s, c, 0, 0, 0, 1];
}

function mul3(m: Mat3, n: Mat3): Mat3 {
  return [
    m[0] * n[0] + m[1] * n[3] + m[2] * n[6], m[0] * n[1] + m[1] * n[4] + m[2] * n[7], m[0] * n[2] + m[1] * n[5] + m[2] * n[8],
    m[3] * n[0] + m[4] * n[3] + m[5] * n[6], m[3] * n[1] + m[4] * n[4] + m[5] * n[7], m[3] * n[2] + m[4] * n[5] + m[5] * n[8],
    m[6] * n[0] + m[7] * n[3] + m[8] * n[6], m[6] * n[1] + m[7] * n[4] + m[8] * n[7], m[6] * n[2] + m[7] * n[5] + m[8] * n[8],
  ];
}

const mv3 = (m: Mat3, v: Vec3): Vec3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

const mtv3 = (m: Mat3, v: Vec3): Vec3 => [
  m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
  m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
  m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
];

function tableHeadMats(r: CamRotaryAnglesDeg, topo: CamMachineKinematicsConfig['topology']): readonly [Mat3, Mat3] {
  const a = r.aDeg ?? 0;
  const b = r.bDeg ?? 0;
  const c = r.cDeg ?? 0;
  switch (topo) {
    case '3-axis': return [I3, I3];
    case '4-axis-a': return [rotAxis(0, a), I3];
    case '4-axis-b': return [rotAxis(1, b), I3];
    case '4-axis-c': return [rotAxis(2, c), I3];
    case '5-axis-ac-trunnion': return [mul3(rotAxis(0, a), rotAxis(2, c)), I3];
    case '5-axis-bc-trunnion': return [mul3(rotAxis(1, b), rotAxis(2, c)), I3];
    case '5-axis-bc-head-table': return [rotAxis(2, c), rotAxis(1, b)];
    case '5-axis-ab-head-head': return [I3, mul3(rotAxis(0, a), rotAxis(1, b))];
  }
}

/** Exact forward kinematics across all 8 topologies (`R11` §4.1.1). */
export function solveForwardKinematics(
  machineXyzMm: Vec3,
  rotary: CamRotaryAnglesDeg,
  kinematics: CamMachineKinematicsConfig,
  tcpcEnabled: boolean,
): { readonly tipWcsMm: Vec3; readonly toolAxisWcs: Vec3 } {
  const [rT, rH] = tableHeadMats(rotary, kinematics.topology);
  const hz: Vec3 = [rH[2], rH[5], rH[8]];
  const raw = mtv3(rT, hz);
  const al = Math.hypot(raw[0], raw[1], raw[2]) || 1;
  const toolAxisWcs: Vec3 = [raw[0] / al, raw[1] / al, raw[2] / al];
  if (tcpcEnabled) {
    return { tipWcsMm: [machineXyzMm[0], machineXyzMm[1], machineXyzMm[2]], toolAxisWcs };
  }
  const o = kinematics.pivotOffsetMm ?? [0, 0, 0];
  const lp = kinematics.pivotToGaugeLengthMm ?? 0;
  const unrot = mtv3(rT, [
    machineXyzMm[0] - o[0] + lp * hz[0],
    machineXyzMm[1] - o[1] + lp * hz[1],
    machineXyzMm[2] - o[2] - lp * (1 - hz[2]),
  ]);
  return { tipWcsMm: [o[0] + unrot[0], o[1] + unrot[1], o[2] + unrot[2]], toolAxisWcs };
}

function unwrapNear(deg: number, ref: number): number {
  let d = ((deg - ref) % 360 + 540) % 360 - 180;
  if (d <= -180) d += 360;
  return ref + d;
}

function fitLimits(raw: number, ref: number, lim?: readonly [number, number] | undefined): number | null {
  const near = unwrapNear(raw, ref);
  if (lim === undefined) return near;
  const [lo, hi] = lim;
  if (near >= lo - LIM_EPS && near <= hi + LIM_EPS) return clamp(near, lo, hi);
  const k0 = Math.ceil((lo - LIM_EPS - raw) / 360);
  const k1 = Math.floor((hi + LIM_EPS - raw) / 360);
  let best: number | null = null;
  let bestD = Infinity;
  for (let k = k0; k <= k1; k += 1) {
    const c = clamp(raw + k * 360, lo, hi);
    const d = Math.abs(c - ref);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

function pickBranch(
  p0: number, s0: number, p1: number, s1: number,
  prevP: number, prevS: number, kin: CamMachineKinematicsConfig,
): readonly [number, number, 0 | 1] {
  const opts: readonly (readonly [number, number, 0 | 1])[] = [[p0, s0, 0], [p1, s1, 1]];
  let best: readonly [number, number, 0 | 1] | null = null;
  let bestCost = Infinity;
  for (const [rp, rs, bi] of opts) {
    const p = fitLimits(rp, prevP, kin.primaryLimitsDeg);
    const s = fitLimits(rs, prevS, kin.secondaryLimitsDeg);
    if (p === null || s === null) continue;
    const cost = Math.abs(p - prevP) + Math.abs(s - prevS);
    if (cost < bestCost - 1e-12 || (Math.abs(cost - bestCost) <= 1e-12 && best !== null && bi < best[2])) {
      bestCost = cost;
      best = [p, s, bi];
    }
  }
  if (best === null) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', `Tool axis exceeds travel limits for "${kin.topology}".`, 'kinematics');
  }
  return best;
}

/**
 * Exact inverse kinematics with continuous unwrapping, dual-branch `(-theta1, theta2 ± 180°)`
 * pole avoidance, travel-limit checks (`KINEMATICS_LIMIT_EXCEEDED`), and non-TCPC pivot compensation.
 */
export function solveInverseKinematics(
  tipWcsMm: Vec3,
  toolAxisWcs: Vec3,
  kinematics: CamMachineKinematicsConfig,
  prevRotary: CamRotaryAnglesDeg | null,
  tcpcEnabled: boolean,
): SolvedRotaryPose {
  const [i, j, k] = normalizeUnitVec3(toolAxisWcs, 'toolAxisWcs');
  const pA = prevRotary?.aDeg ?? 0;
  const pB = prevRotary?.bDeg ?? 0;
  const pC = prevRotary?.cDeg ?? 0;
  const xy = Math.hypot(i, j);
  let rotary: CamRotaryAnglesDeg;
  let branchIndex: 0 | 1 = 0;
  let nearSingularity = false;

  const limitErr = (msg: string): never => {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', msg, 'toolAxisWcs');
  };

  switch (kinematics.topology) {
    case '3-axis':
      if (xy > PLANE_EPS || k < 0) limitErr('3-axis machine cannot tilt tool axis.');
      rotary = {};
      break;
    case '4-axis-a': {
      if (Math.abs(i) > PLANE_EPS) limitErr('4-axis-a requires toolAxis X = 0.');
      const a = fitLimits(Math.atan2(j, k) * R2D, pA, kinematics.primaryLimitsDeg);
      if (a === null) limitErr('4-axis-a exceeds primaryLimitsDeg.');
      rotary = { aDeg: a! };
      break;
    }
    case '4-axis-b': {
      if (Math.abs(j) > PLANE_EPS) limitErr('4-axis-b requires toolAxis Y = 0.');
      const b = fitLimits(Math.atan2(-i, k) * R2D, pB, kinematics.primaryLimitsDeg);
      if (b === null) limitErr('4-axis-b exceeds primaryLimitsDeg.');
      rotary = { bDeg: b! };
      break;
    }
    case '4-axis-c': {
      if (xy > PLANE_EPS || k < 0) limitErr('4-axis-c cannot tilt tool axis.');
      const c = fitLimits(pC, pC, kinematics.primaryLimitsDeg ?? kinematics.secondaryLimitsDeg);
      if (c === null) limitErr('4-axis-c exceeds travel limits.');
      rotary = { cDeg: c! };
      break;
    }
    case '5-axis-ac-trunnion':
    case '5-axis-bc-trunnion':
    case '5-axis-bc-head-table': {
      nearSingularity = xy < 1e-4;
      const isAC = kinematics.topology === '5-axis-ac-trunnion';
      const t0 = xy < POLE_EPS ? (k >= 0 ? 0 : 180) : Math.acos(clamp(k, -1, 1)) * R2D;
      const c0 = xy < POLE_EPS
        ? pC
        : (isAC
          ? Math.atan2(i, j)
          : kinematics.topology === '5-axis-bc-trunnion'
            ? Math.atan2(j, -i)
            : Math.atan2(-j, i)) * R2D;
      const [p, s, bi] = pickBranch(t0, c0, -t0, xy < POLE_EPS ? pC : c0 + 180, isAC ? pA : pB, pC, kinematics);
      rotary = isAC ? { aDeg: p, cDeg: s } : { bDeg: p, cDeg: s };
      branchIndex = bi;
      break;
    }
    case '5-axis-ab-head-head': {
      const yz = Math.hypot(j, k);
      nearSingularity = yz < 1e-4;
      const b0 = Math.asin(clamp(i, -1, 1)) * R2D;
      const a0 = yz < POLE_EPS ? pA : Math.atan2(-j, k) * R2D;
      const [p, s, bi] = pickBranch(a0, b0, a0 + 180, 180 - b0, pA, pB, kinematics);
      rotary = { aDeg: p, bDeg: s };
      branchIndex = bi;
      break;
    }
  }

  const [rT, rH] = tableHeadMats(rotary, kinematics.topology);
  let machineXyzMm: Vec3;
  if (tcpcEnabled) {
    machineXyzMm = [tipWcsMm[0], tipWcsMm[1], tipWcsMm[2]];
  } else {
    const o = kinematics.pivotOffsetMm ?? [0, 0, 0];
    const lp = kinematics.pivotToGaugeLengthMm ?? 0;
    const rotRel = mv3(rT, [tipWcsMm[0] - o[0], tipWcsMm[1] - o[1], tipWcsMm[2] - o[2]]);
    machineXyzMm = [
      o[0] + rotRel[0] - lp * rH[2],
      o[1] + rotRel[1] - lp * rH[5],
      o[2] + rotRel[2] + lp * (1 - rH[8]),
    ];
  }
  const fk = solveForwardKinematics(machineXyzMm, rotary, kinematics, tcpcEnabled);
  return {
    ...(rotary.aDeg !== undefined ? { aDeg: rotary.aDeg } : {}),
    ...(rotary.bDeg !== undefined ? { bDeg: rotary.bDeg } : {}),
    ...(rotary.cDeg !== undefined ? { cDeg: rotary.cDeg } : {}),
    machineXyzMm,
    verifiedToolAxis: fk.toolAxisWcs,
    branchIndex,
    nearSingularity,
  };
}

/** Decompose a `3+2` tilted workplane into quaternion, Z-Y-Z (`G68.2`), X-Y-Z (`PLANE SPATIAL`), & rotary pose. */
export function decomposeTiltedWorkplane(
  frame: Pick<CamWcsFrame, 'originMm' | 'xAxis' | 'yAxis' | 'zAxis'>,
  kinematics: CamMachineKinematicsConfig,
): TiltedWorkplaneDecomposition {
  const x = normalizeUnitVec3(frame.xAxis, 'workplane.xAxis');
  const y = normalizeUnitVec3(frame.yAxis, 'workplane.yAxis');
  const z = normalizeUnitVec3(frame.zAxis, 'workplane.zAxis');
  if (
    Math.abs(dot3(x, y)) > 1e-5 ||
    Math.abs(dot3(y, z)) > 1e-5 ||
    Math.abs(dot3(z, x)) > 1e-5 ||
    dot3(cross3(x, y), z) < 1 - 1e-5
  ) {
    throw new CamValidationError('INVALID_WCS_FRAME', 'Workplane frame must be orthonormal right-handed.', 'workplane');
  }

  const [r00, r10, r20] = x;
  const [r01, r11, r21] = y;
  const [r02, r12, r22] = z;

  const tr = r00 + r11 + r22;
  let qw: number, qx: number, qy: number, qz: number;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    qw = 0.25 * s; qx = (r21 - r12) / s; qy = (r02 - r20) / s; qz = (r10 - r01) / s;
  } else if (r00 > r11 && r00 > r22) {
    const s = Math.sqrt(1 + r00 - r11 - r22) * 2;
    qw = (r21 - r12) / s; qx = 0.25 * s; qy = (r01 + r10) / s; qz = (r02 + r20) / s;
  } else if (r11 > r22) {
    const s = Math.sqrt(1 + r11 - r00 - r22) * 2;
    qw = (r02 - r20) / s; qx = (r01 + r10) / s; qy = 0.25 * s; qz = (r12 + r21) / s;
  } else {
    const s = Math.sqrt(1 + r22 - r00 - r11) * 2;
    qw = (r10 - r01) / s; qx = (r02 + r20) / s; qy = (r12 + r21) / s; qz = 0.25 * s;
  }
  const ql = (qw < 0 ? -1 : 1) / (Math.hypot(qw, qx, qy, qz) || 1);

  const beta = Math.acos(clamp(r22, -1, 1));
  const [alpha, gamma] = Math.sin(beta) > POLE_EPS
    ? [Math.atan2(r12, r02), Math.atan2(r21, -r20)]
    : [r22 > 0 ? Math.atan2(r10, r00) : Math.atan2(-r10, -r00), 0];

  const ty = Math.asin(clamp(r02, -1, 1));
  const [tx, tz] = Math.abs(Math.cos(ty)) > POLE_EPS
    ? [Math.atan2(-r12, r22), Math.atan2(-r01, r00)]
    : [Math.atan2(r21, r11), 0];

  const solved = solveInverseKinematics(frame.originMm, z, kinematics, null, true);
  let rotaryDeg: CamRotaryAnglesDeg = {
    ...(solved.aDeg !== undefined ? { aDeg: solved.aDeg } : {}),
    ...(solved.bDeg !== undefined ? { bDeg: solved.bDeg } : {}),
    ...(solved.cDeg !== undefined ? { cDeg: solved.cDeg } : {}),
  };
  if (kinematics.topology === '4-axis-c') {
    const cDeg = fitLimits(Math.atan2(x[1], x[0]) * R2D, 0, kinematics.primaryLimitsDeg ?? kinematics.secondaryLimitsDeg);
    if (cDeg === null) {
      throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', '4-axis-c workplane angle exceeds limits.', 'workplane');
    }
    rotaryDeg = { cDeg };
  }

  return {
    originMm: [frame.originMm[0], frame.originMm[1], frame.originMm[2]],
    xAxis: x,
    yAxis: y,
    zAxis: z,
    quaternion: [qw * ql, qx * ql, qy * ql, qz * ql],
    eulerZYZDeg: [alpha * R2D, beta * R2D, gamma * R2D],
    eulerXYZDeg: [tx * R2D, ty * R2D, tz * R2D],
    rotaryDeg,
  };
}

function maxRotStep(a: CamRotaryAnglesDeg | null, b: CamRotaryAnglesDeg): number {
  if (a === null) return 0;
  return Math.max(
    a.aDeg !== undefined && b.aDeg !== undefined ? Math.abs(b.aDeg - a.aDeg) : 0,
    a.bDeg !== undefined && b.bDeg !== undefined ? Math.abs(b.bDeg - a.bDeg) : 0,
    a.cDeg !== undefined && b.cDeg !== undefined ? Math.abs(b.cDeg - a.cDeg) : 0,
  );
}

/** Subdivide consecutive 5-axis moves so geodesic & rotary steps stay `<= maxAxisStepDeg` (`C-04 <= 1.0 deg`). */
export function subdivideAndSolveFiveAxisMoves(
  moves: readonly ToolpathMove[],
  kinematics: CamMachineKinematicsConfig,
  options?: SubdivideFiveAxisOptions,
): SubdivideFiveAxisResult {
  const stepLimit = options?.maxAxisStepDeg ?? kinematics.maxAxisStepDeg;
  if (!Number.isFinite(stepLimit) || stepLimit <= 0) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', 'maxAxisStepDeg must be positive finite.', 'maxAxisStepDeg');
  }
  const tcpc = options?.tcpcEnabled ?? kinematics.supportsTcpc;
  const wantG93 = options?.computeInverseTimeFeed ?? (!tcpc && kinematics.supportsInverseTimeFeed);
  const out: ToolpathMove[] = [];
  let prevTip: Vec3 | null = null;
  let prevAxis: Vec3 = [0, 0, 1];
  let prevRot: CamRotaryAnglesDeg | null = null;
  let maxAxisStepDeg = 0;
  let maxRotaryStepDeg = 0;
  let subdividedCount = 0;

  const toRot = (s: SolvedRotaryPose): CamRotaryAnglesDeg => ({
    ...(s.aDeg !== undefined ? { aDeg: s.aDeg } : {}),
    ...(s.bDeg !== undefined ? { bDeg: s.bDeg } : {}),
    ...(s.cDeg !== undefined ? { cDeg: s.cDeg } : {}),
  });

  const emitLin = (
    p0: Vec3, a0: Vec3, p1: Vec3, a1: Vec3,
    move: Extract<ToolpathMove, { readonly kind: 'linear' }>, depth: number,
  ): void => {
    const geo = angleDegBetweenUnitAxes(a0, a1);
    const prov = solveInverseKinematics(p1, a1, kinematics, prevRot, tcpc);
    const maxD = Math.max(geo, maxRotStep(prevRot, toRot(prov)));
    if (maxD > stepLimit + 1e-9 && depth < 10) {
      const n = depth === 0 ? Math.max(2, Math.ceil(maxD / (stepLimit * 0.95))) : 2;
      let cp = p0;
      let ca = a0;
      for (let s = 1; s <= n; s += 1) {
        const t = s / n;
        const np: Vec3 = s === n ? p1 : [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t];
        const na = s === n ? a1 : slerpUnitVec3(a0, a1, t);
        emitLin(cp, ca, np, na, move, depth + 1);
        cp = np;
        ca = na;
      }
      if (depth === 0) subdividedCount += 1;
      return;
    }
    const solved = solveInverseKinematics(p1, a1, kinematics, prevRot, tcpc);
    const sr = toRot(solved);
    const rd = maxRotStep(prevRot, sr);
    if (geo > maxAxisStepDeg) maxAxisStepDeg = geo;
    if (rd > maxRotaryStepDeg) maxRotaryStepDeg = rd;
    const ds = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    const g93 = wantG93
      ? clamp(1 / Math.max(ds / Math.max(1e-3, move.feedMmPerMin), rd / 3600, 1e-4 / Math.max(1, move.feedMmPerMin)), 0.01, 9999.999)
      : move.inverseTimeFeedPerMin;
    out.push({
      kind: 'linear',
      target: tcpc ? p1 : solved.machineXyzMm,
      feedMmPerMin: move.feedMmPerMin,
      role: move.role,
      toolAxis: a1,
      ...(solved.aDeg !== undefined ? { aDeg: solved.aDeg } : {}),
      ...(solved.bDeg !== undefined ? { bDeg: solved.bDeg } : {}),
      ...(solved.cDeg !== undefined ? { cAxisDeg: solved.cDeg } : {}),
      ...(g93 !== undefined ? { inverseTimeFeedPerMin: g93 } : {}),
    });
    prevTip = p1; prevAxis = a1; prevRot = sr;
  };

  for (const m of moves) {
    if (m.kind === 'rapid' || (m.kind === 'linear' && prevTip === null)) {
      const a = m.toolAxis !== undefined ? normalizeUnitVec3(m.toolAxis, `${m.kind}.toolAxis`) : prevAxis;
      const s = solveInverseKinematics(m.target, a, kinematics, prevRot, tcpc);
      out.push({
        ...m,
        target: tcpc ? m.target : s.machineXyzMm,
        toolAxis: a,
        ...(s.aDeg !== undefined ? { aDeg: s.aDeg } : {}),
        ...(s.bDeg !== undefined ? { bDeg: s.bDeg } : {}),
        ...(s.cDeg !== undefined ? { cAxisDeg: s.cDeg } : {}),
      });
      prevTip = m.target; prevAxis = a; prevRot = toRot(s);
    } else if (m.kind === 'linear') {
      const a = m.toolAxis !== undefined ? normalizeUnitVec3(m.toolAxis, 'linear.toolAxis') : prevAxis;
      emitLin(prevTip!, prevAxis, m.target, a, m, 0);
    } else {
      out.push(m);
      if (m.kind === 'arc-cw' || m.kind === 'arc-ccw') prevTip = m.target;
      else if (m.kind === 'drill-cycle') prevTip = [m.target[0], m.target[1], m.retractZMm];
    }
  }

  return { moves: out, maxAxisStepDeg, maxRotaryStepDeg, subdividedCount };
}
