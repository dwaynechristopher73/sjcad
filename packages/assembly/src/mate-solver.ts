/**
 * Full 19-Mate Active-Set `SE(3)` Lie-Algebra Assembly Solver (`A-01`, `A-02`, `G-07`).
 *
 * Extends Wave 4's verified `se3.ts` Lie-algebra foundation to all 19 `MUST-MATCH` mate kinds
 * (11 core + 8 `G-07`, with `'lock'` supported via `rigid` + `lockCurrentOffset: true`),
 * exact right-perturbation analytic Jacobians, connected-component decomposition, damped
 * Levenberg-Marquardt with sparse symmetric `LDL^T` (`n_cols >= 24`), continuous multi-turn
 * angle unwrapping (`MateSolverWarmStartState`), zero-cycling projected active-set KKT
 * `limits`, and dimensionless-scaled QR/SVD diagnostics (`redundantMateIds`, IIS
 * `minimalConflictingMateIds`, `perBodyRemainingDof`).
 */

import type { Vec3 } from '@sjcad/kernel';
import {
  AssemblyMathError,
  cloneSE3,
  composeSE3,
  expSE3,
  identityMat3,
  identitySE3,
  invertSE3,
  leftJacobianInverseSO3,
  logSE3,
  logSO3,
  mulMat3,
  mulMat3TransposeVec3,
  mulMat3Vec3,
  orthonormalizeSO3,
  transformPointSE3,
  transformVectorSE3,
  transposeMat3,
  type SE3Transform,
} from './se3.js';
import type { MateLocalFrame, MateSolveStatus, RigidBodyInput } from './mate-residuals.js';
import {
  validateAssemblyMateConstraint,
  type AssemblyMateConstraint,
  type CamProfileSpec,
  type JointLimitsSpec,
  type MateResidualEvaluationV2,
  type MateSolveResultV2,
  type MateSolverV2Options,
  type MateSolverWarmStartState,
  type PerMateErrorV2,
} from './mate-schema.js';

const TWO_PI = 2 * Math.PI;
const IDENTITY_POSE: SE3Transform = identitySE3();
const WORLD_AXES: readonly Vec3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

interface NormalizedFrame {
  readonly bodyId: string;
  readonly origin: Vec3;
  readonly u: Vec3;
  readonly x: Vec3;
  readonly y: Vec3;
  readonly localRotation: Float64Array;
}

/** Internal evaluation context for active limits, unwrapped angles, and locked rigid offsets. */
export interface MateEvalContextV2 {
  readonly activeLimits?: Readonly<Record<string, 'min' | 'max' | null>> | undefined;
  readonly unwrappedAnglesRad?: Readonly<Record<string, number>> | undefined;
  readonly lockedRigidOffsets?: Readonly<Record<string, SE3Transform>> | undefined;
  /** Optional output map receiving updated unwrapped angles measured during evaluation. */
  readonly outUnwrappedAnglesRad?: Record<string, number> | undefined;
}

interface LimitChannel {
  readonly key: string;
  readonly mateId: string;
  readonly mate: AssemblyMateConstraint;
  readonly spec: JointLimitsSpec;
  readonly axisMode: 'primary_u' | 'slot_x' | 'point_distance';
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function norm3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function normalize3(v: Vec3, label: string): Vec3 {
  if (!Number.isFinite(v[0]) || !Number.isFinite(v[1]) || !Number.isFinite(v[2])) {
    throw new AssemblyMathError('INVALID_MATE_INPUT', `${label} contains non-finite coordinates.`);
  }
  const len = norm3(v);
  if (len <= 1e-12) {
    throw new AssemblyMathError('INVALID_MATE_INPUT', `${label} has zero length.`);
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

function defaultPerpAxis(u: Vec3): Vec3 {
  const ref: Vec3 = Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const c = cross3(u, ref);
  const len = norm3(c);
  return [c[0] / len, c[1] / len, c[2] / len];
}

function normalizeFrame(frame: MateLocalFrame): NormalizedFrame {
  if (
    !Number.isFinite(frame.origin[0]) ||
    !Number.isFinite(frame.origin[1]) ||
    !Number.isFinite(frame.origin[2])
  ) {
    throw new AssemblyMathError(
      'INVALID_MATE_INPUT',
      `Frame origin on body "${frame.bodyId}" is non-finite.`,
    );
  }
  const u = normalize3(frame.axis, `axis on body "${frame.bodyId}"`);
  let xCand: Vec3;
  if (frame.xAxis !== undefined) {
    const rawX = normalize3(frame.xAxis, `xAxis on body "${frame.bodyId}"`);
    const proj = dot3(rawX, u);
    const ortho: Vec3 = [rawX[0] - proj * u[0], rawX[1] - proj * u[1], rawX[2] - proj * u[2]];
    if (norm3(ortho) > 1e-9) {
      xCand = normalize3(ortho, `orthogonalized xAxis on body "${frame.bodyId}"`);
    } else {
      xCand = defaultPerpAxis(u);
    }
  } else {
    xCand = defaultPerpAxis(u);
  }
  const y = cross3(u, xCand);
  const localRotation = new Float64Array([
    xCand[0], y[0], u[0],
    xCand[1], y[1], u[1],
    xCand[2], y[2], u[2],
  ]);
  return { bodyId: frame.bodyId, origin: frame.origin, u, x: xCand, y, localRotation };
}

/** Wrap an angle in radians into `(-pi, pi]`. */
function wrapToPi(angleRad: number): number {
  let a = ((angleRad + Math.PI) % TWO_PI + TWO_PI) % TWO_PI - Math.PI;
  if (a <= -Math.PI) {
    a += TWO_PI;
  }
  return a;
}

/** Wrap an angle in radians into `[0, 2*pi)`. */
function wrapToTwoPi(angleRad: number): number {
  const a = angleRad % TWO_PI;
  return a < 0 ? a + TWO_PI : a;
}

/**
 * Unwrap a newly measured angle `wrappedRad` continuously relative to `previousUnwrappedRad`,
 * preserving arbitrary multi-turn revolutions (`10*pi`, `20*pi`, etc.) without `±pi` branch jumps.
 */
export function unwrapAngleRad(wrappedRad: number, previousUnwrappedRad: number): number {
  return previousUnwrappedRad + wrapToPi(wrappedRad - previousUnwrappedRad);
}

/**
 * Evaluate a `CamProfileSpec` lift law `L(theta)` and exact derivative `L'(theta)` at cam angle
 * `angleRad` (wrapped modulo `2*pi`). Supports `dwell`, `constant_velocity`, `cycloidal`, and
 * C2-smooth `modified_sine`.
 */
export function evaluateCamLiftLaw(
  profile: CamProfileSpec,
  angleRad: number,
): { readonly liftMm: number; readonly dLiftDThetaMmPerRad: number } {
  const theta = wrapToTwoPi(angleRad);
  let seg = profile.segments[profile.segments.length - 1]!;
  for (let i = 0; i < profile.segments.length; i += 1) {
    const candidate = profile.segments[i]!;
    if (
      theta >= candidate.startAngleRad - 1e-12 &&
      (theta < candidate.endAngleRad || i === profile.segments.length - 1)
    ) {
      seg = candidate;
      break;
    }
  }

  const dTheta = seg.endAngleRad - seg.startAngleRad;
  const u = Math.max(0, Math.min(1, (theta - seg.startAngleRad) / dTheta));
  const dL = seg.endLiftMm - seg.startLiftMm;

  switch (seg.law) {
    case 'dwell':
      return { liftMm: seg.startLiftMm, dLiftDThetaMmPerRad: 0 };
    case 'constant_velocity':
      return {
        liftMm: seg.startLiftMm + dL * u,
        dLiftDThetaMmPerRad: dL / dTheta,
      };
    case 'cycloidal': {
      const twoPiU = TWO_PI * u;
      return {
        liftMm: seg.startLiftMm + dL * (u - Math.sin(twoPiU) / TWO_PI),
        dLiftDThetaMmPerRad: (dL / dTheta) * (1 - Math.cos(twoPiU)),
      };
    }
    case 'modified_sine': {
      const denom = Math.PI + 4;
      const k = Math.PI / denom;
      let s: number;
      let dsDu: number;
      if (u <= 0.125) {
        const fourPiU = 4 * Math.PI * u;
        s = k * (u - Math.sin(fourPiU) / (4 * Math.PI));
        dsDu = k * (1 - Math.cos(fourPiU));
      } else if (u <= 0.875) {
        const phi = ((4 * Math.PI) / 3) * (u - 0.125);
        s = k * u - 1 / (4 * denom) + (9 / (4 * denom)) * (1 - Math.cos(phi));
        dsDu = k * (1 + 3 * Math.sin(phi));
      } else {
        const fourPiUm1 = 4 * Math.PI * (u - 1);
        s = k * u + 4 / denom - Math.sin(fourPiUm1) / (4 * denom);
        dsDu = k * (1 - Math.cos(fourPiUm1));
      }
      return {
        liftMm: seg.startLiftMm + dL * s,
        dLiftDThetaMmPerRad: (dL / dTheta) * dsDu,
      };
    }
  }
}

/** Accumulate right-perturbation derivative of `q_W · w` into body's 6-column slot. */
function addPointDotGrad(
  jac: Float64Array,
  rowOffset: number,
  colOffset: number,
  bodyPose: SE3Transform,
  localPt: Vec3,
  worldWeight: Vec3,
  scale = 1,
): void {
  const localW = mulMat3TransposeVec3(bodyPose.rotation, worldWeight);
  const rotGrad = cross3(localPt, localW);
  jac[rowOffset + colOffset] = jac[rowOffset + colOffset]! + scale * rotGrad[0];
  jac[rowOffset + colOffset + 1] = jac[rowOffset + colOffset + 1]! + scale * rotGrad[1];
  jac[rowOffset + colOffset + 2] = jac[rowOffset + colOffset + 2]! + scale * rotGrad[2];
  jac[rowOffset + colOffset + 3] = jac[rowOffset + colOffset + 3]! + scale * localW[0];
  jac[rowOffset + colOffset + 4] = jac[rowOffset + colOffset + 4]! + scale * localW[1];
  jac[rowOffset + colOffset + 5] = jac[rowOffset + colOffset + 5]! + scale * localW[2];
}

/** Accumulate right-perturbation derivative of `d_W · w` into body's 3 rotational columns. */
function addVecDotGrad(
  jac: Float64Array,
  rowOffset: number,
  colOffset: number,
  bodyPose: SE3Transform,
  localVec: Vec3,
  worldWeight: Vec3,
  scale = 1,
): void {
  const localW = mulMat3TransposeVec3(bodyPose.rotation, worldWeight);
  const rotGrad = cross3(localVec, localW);
  jac[rowOffset + colOffset] = jac[rowOffset + colOffset]! + scale * rotGrad[0];
  jac[rowOffset + colOffset + 1] = jac[rowOffset + colOffset + 1]! + scale * rotGrad[1];
  jac[rowOffset + colOffset + 2] = jac[rowOffset + colOffset + 2]! + scale * rotGrad[2];
}

/**
 * Measure exact relative angle `theta = atan2(xRot · yRef, xRot · xRef)` with continuous
 * multi-turn unwrapping and accumulate its exact chain-rule Jacobian (`scale * d(theta)`).
 */
function evalRelativeAngleAndGrad(
  jac: Float64Array | null,
  rowOffset: number,
  poseRef: SE3Transform,
  frameRef: NormalizedFrame,
  colRef: number | undefined,
  poseRot: SE3Transform,
  frameRot: NormalizedFrame,
  colRot: number | undefined,
  prevUnwrapped: number | undefined,
  scale: number,
): number {
  const xRef = transformVectorSE3(poseRef, frameRef.x);
  const yRef = transformVectorSE3(poseRef, frameRef.y);
  const xRot = transformVectorSE3(poseRot, frameRot.x);

  const c = dot3(xRot, xRef);
  const s = dot3(xRot, yRef);
  const wrapped = Math.atan2(s, c);
  const angle = prevUnwrapped !== undefined ? unwrapAngleRad(wrapped, prevUnwrapped) : wrapped;

  if (jac !== null && scale !== 0) {
    const r2 = c * c + s * s;
    if (r2 > 1e-18) {
      const invR2 = scale / r2;
      if (colRot !== undefined) {
        const wRot: Vec3 = [
          (c * yRef[0] - s * xRef[0]) * invR2,
          (c * yRef[1] - s * xRef[1]) * invR2,
          (c * yRef[2] - s * xRef[2]) * invR2,
        ];
        addVecDotGrad(jac, rowOffset, colRot, poseRot, frameRot.x, wRot, 1);
      }
      if (colRef !== undefined) {
        addVecDotGrad(jac, rowOffset, colRef, poseRef, frameRef.y, xRot, c * invR2);
        addVecDotGrad(jac, rowOffset, colRef, poseRef, frameRef.x, xRot, -s * invR2);
      }
    }
  }

  return angle;
}

function collectLimitChannelsForMate(mate: AssemblyMateConstraint): LimitChannel[] {
  const channels: LimitChannel[] = [];
  if (mate.kind === 'limits') {
    if (mate.limits !== undefined) {
      channels.push({
        key: mate.id,
        mateId: mate.id,
        mate,
        spec: mate.limits,
        axisMode: 'primary_u',
      });
    }
    return channels;
  }

  if (mate.kind === 'pin_slot') {
    if (mate.limits !== undefined && mate.limits.kind === 'linear') {
      channels.push({
        key: mate.id,
        mateId: mate.id,
        mate,
        spec: mate.limits,
        axisMode: 'slot_x',
      });
    } else if (mate.slotMinMm !== undefined || mate.slotMaxMm !== undefined) {
      channels.push({
        key: mate.id,
        mateId: mate.id,
        mate,
        spec: {
          kind: 'linear',
          min: mate.slotMinMm ?? -Number.MAX_VALUE * 0.5,
          max: mate.slotMaxMm ?? Number.MAX_VALUE * 0.5,
        },
        axisMode: 'slot_x',
      });
    }
    if (mate.angularLimits !== undefined) {
      channels.push({
        key: `${mate.id}:angular`,
        mateId: mate.id,
        mate,
        spec: mate.angularLimits,
        axisMode: 'primary_u',
      });
    }
    return channels;
  }

  if (mate.limits !== undefined) {
    const axisMode =
      mate.kind === 'distance' && mate.distanceMode === 'point-to-point'
        ? 'point_distance'
        : 'primary_u';
    channels.push({
      key: mate.id,
      mateId: mate.id,
      mate,
      spec: mate.limits,
      axisMode,
    });
  }
  if (mate.angularLimits !== undefined) {
    channels.push({
      key: `${mate.id}:angular`,
      mateId: mate.id,
      mate,
      spec: mate.angularLimits,
      axisMode: 'primary_u',
    });
  }
  return channels;
}

function measureLimitChannelValue(
  channel: LimitChannel,
  posesById: Readonly<Record<string, SE3Transform>>,
  unwrappedAnglesRad: Readonly<Record<string, number>> | undefined,
): number {
  const mate = channel.mate;
  const poseA = posesById[mate.a.bodyId]!;
  const poseB = posesById[mate.b.bodyId]!;
  const fa = normalizeFrame(mate.a);
  const fb = normalizeFrame(mate.b);

  if (channel.spec.kind === 'angular') {
    const angleKey = `${channel.key}:lim`;
    return evalRelativeAngleAndGrad(
      null,
      0,
      poseA,
      fa,
      undefined,
      poseB,
      fb,
      undefined,
      unwrappedAnglesRad?.[angleKey],
      0,
    );
  }

  const oa = transformPointSE3(poseA, fa.origin);
  const ob = transformPointSE3(poseB, fb.origin);
  const diff = sub3(ob, oa);
  if (channel.axisMode === 'point_distance') {
    return norm3(diff);
  }
  if (channel.axisMode === 'slot_x') {
    const xa = transformVectorSE3(poseA, fa.x);
    return dot3(diff, xa);
  }
  const ua = transformVectorSE3(poseA, fa.u);
  return dot3(diff, ua);
}

function captureLockedRigidOffset(
  mate: AssemblyMateConstraint,
  posesById: Readonly<Record<string, SE3Transform>>,
): SE3Transform {
  const poseA = posesById[mate.a.bodyId];
  const poseB = posesById[mate.b.bodyId];
  if (!poseA || !poseB) {
    throw new AssemblyMathError(
      'INVALID_MATE_INPUT',
      `Mate "${mate.id}" references unknown body "${!poseA ? mate.a.bodyId : mate.b.bodyId}".`,
    );
  }
  const fa = normalizeFrame(mate.a);
  const fb = normalizeFrame(mate.b);
  const tLocalA: SE3Transform = {
    rotation: fa.localRotation,
    translation: Float64Array.from(fa.origin),
  };
  const tLocalB: SE3Transform = {
    rotation: fb.localRotation,
    translation: Float64Array.from(fb.origin),
  };
  const tFrameA = composeSE3(poseA, tLocalA);
  const tFrameB = composeSE3(poseB, tLocalB);
  const rel = composeSE3(invertSE3(tFrameA), tFrameB);
  return {
    rotation: orthonormalizeSO3(rel.rotation),
    translation: rel.translation,
  };
}

/**
 * Evaluate exact residuals and right-perturbation analytic Jacobians for all 19
 * `AssemblyMateConstraint` kinds with respect to `freeBodyIds`.
 */
export function evaluateMateSystemV2(
  posesById: Readonly<Record<string, SE3Transform>>,
  freeBodyIds: readonly string[],
  mates: readonly AssemblyMateConstraint[],
  context: MateEvalContextV2 = {},
): MateResidualEvaluationV2 {
  const freeIndex = new Map<string, number>();
  for (let i = 0; i < freeBodyIds.length; i += 1) {
    freeIndex.set(freeBodyIds[i]!, i * 6);
  }

  const activeMates = mates.filter((m) => m.suppressed !== true);
  for (const mate of activeMates) {
    validateAssemblyMateConstraint(mate);
  }

  const cols = freeBodyIds.length * 6;
  const residualList: number[] = [];
  const jacobianRows: Float64Array[] = [];
  const rowUnits: ('linear' | 'angular')[] = [];
  const rowMateIds: string[] = [];
  const rowKinds: ('equality' | 'limit')[] = [];
  const perMateErrors: PerMateErrorV2[] = [];

  let maxLinearResidualMm = 0;
  let maxAngularResidualRad = 0;

  const pushRow = (
    val: number,
    unit: 'linear' | 'angular',
    mateId: string,
    rowKind: 'equality' | 'limit',
  ): Float64Array => {
    const rowArr = new Float64Array(cols);
    residualList.push(val);
    jacobianRows.push(rowArr);
    rowUnits.push(unit);
    rowMateIds.push(mateId);
    rowKinds.push(rowKind);
    return rowArr;
  };

  for (const mate of activeMates) {
    const poseA = posesById[mate.a.bodyId];
    const poseB = posesById[mate.b.bodyId];
    if (!poseA || !poseB) {
      throw new AssemblyMathError(
        'INVALID_MATE_INPUT',
        `Mate "${mate.id}" references unknown body "${!poseA ? mate.a.bodyId : mate.b.bodyId}".`,
      );
    }

    const fa = normalizeFrame(mate.a);
    const fb = normalizeFrame(mate.b);
    const colA = freeIndex.get(fa.bodyId);
    const colB = freeIndex.get(fb.bodyId);

    const oa = transformPointSE3(poseA, fa.origin);
    const ob = transformPointSE3(poseB, fb.origin);
    const ua = transformVectorSE3(poseA, fa.u);
    const xa = transformVectorSE3(poseA, fa.x);
    const ya = transformVectorSE3(poseA, fa.y);
    const ub = transformVectorSE3(poseB, fb.u);
    const xb = transformVectorSE3(poseB, fb.x);
    const diff = sub3(ob, oa);
    const alignSign = mate.alignment === 'anti_aligned' ? -1 : 1;

    const emitAxisAlignRows = (signOverride = alignSign): number => {
      const cRaw = signOverride * dot3(ua, ub);
      const cosAng = Math.max(-1, Math.min(1, cRaw));
      const halfOnePlusC = 0.5 * (1 + cRaw);
      const clamped = halfOnePlusC < 1e-6;
      const g2 = clamped ? 1e-6 : halfOnePlusC;
      const g = Math.sqrt(g2);
      const invG = 1 / g;

      const dotX = signOverride * dot3(ub, xa);
      const dotY = signOverride * dot3(ub, ya);
      const r1 = dotX * invG;
      const r2 = dotY * invG;

      const j1 = pushRow(r1, 'angular', mate.id, 'equality');
      if (colB !== undefined) addVecDotGrad(j1, 0, colB, poseB, fb.u, xa, signOverride * invG);
      if (colA !== undefined) addVecDotGrad(j1, 0, colA, poseA, fa.x, ub, signOverride * invG);
      if (!clamped) {
        const dcScale = -r1 / (4 * g2);
        if (colB !== undefined) addVecDotGrad(j1, 0, colB, poseB, fb.u, ua, signOverride * dcScale);
        if (colA !== undefined) addVecDotGrad(j1, 0, colA, poseA, fa.u, ub, signOverride * dcScale);
      }

      const j2 = pushRow(r2, 'angular', mate.id, 'equality');
      if (colB !== undefined) addVecDotGrad(j2, 0, colB, poseB, fb.u, ya, signOverride * invG);
      if (colA !== undefined) addVecDotGrad(j2, 0, colA, poseA, fa.y, ub, signOverride * invG);
      if (!clamped) {
        const dcScale = -r2 / (4 * g2);
        if (colB !== undefined) addVecDotGrad(j2, 0, colB, poseB, fb.u, ua, signOverride * dcScale);
        if (colA !== undefined) addVecDotGrad(j2, 0, colA, poseA, fa.u, ub, signOverride * dcScale);
      }

      return Math.acos(cosAng);
    };

    const emitLinearAxisDotRow = (
      axisLocalA: Vec3,
      axisWorldA: Vec3,
      offsetMm = 0,
      rowKind: 'equality' | 'limit' = 'equality',
    ): number => {
      const val = dot3(diff, axisWorldA) - offsetMm;
      const j = pushRow(val, 'linear', mate.id, rowKind);
      if (colB !== undefined) addPointDotGrad(j, 0, colB, poseB, fb.origin, axisWorldA, 1);
      if (colA !== undefined) {
        addPointDotGrad(j, 0, colA, poseA, fa.origin, axisWorldA, -1);
        addVecDotGrad(j, 0, colA, poseA, axisLocalA, diff, 1);
      }
      return Math.abs(val);
    };

    const emitPointDistanceRow = (
      targetDistMm: number,
      rowKind: 'equality' | 'limit' = 'equality',
    ): number => {
      const dist = norm3(diff);
      const val = dist - targetDistMm;
      const j = pushRow(val, 'linear', mate.id, rowKind);
      if (dist > 1e-12) {
        const dir: Vec3 = [diff[0] / dist, diff[1] / dist, diff[2] / dist];
        if (colB !== undefined) addPointDotGrad(j, 0, colB, poseB, fb.origin, dir, 1);
        if (colA !== undefined) addPointDotGrad(j, 0, colA, poseA, fa.origin, dir, -1);
      }
      return Math.abs(val);
    };

    let mateLinErr = 0;
    let mateAngErr = 0;

    switch (mate.kind) {
      case 'coincident':
      case 'planar': {
        mateLinErr = emitLinearAxisDotRow(fa.u, ua, 0);
        mateAngErr = emitAxisAlignRows();
        break;
      }
      case 'concentric':
      case 'cylindrical': {
        const e1 = emitLinearAxisDotRow(fa.x, xa, 0);
        const e2 = emitLinearAxisDotRow(fa.y, ya, 0);
        mateLinErr = Math.hypot(e1, e2);
        mateAngErr = emitAxisAlignRows();
        break;
      }
      case 'revolute': {
        const e1 = emitLinearAxisDotRow(fa.x, xa, 0);
        const e2 = emitLinearAxisDotRow(fa.y, ya, 0);
        const e3 = emitLinearAxisDotRow(fa.u, ua, 0);
        mateLinErr = Math.hypot(e1, e2, e3);
        mateAngErr = emitAxisAlignRows();
        break;
      }
      case 'slider': {
        const e1 = emitLinearAxisDotRow(fa.x, xa, 0);
        const e2 = emitLinearAxisDotRow(fa.y, ya, 0);
        mateLinErr = Math.hypot(e1, e2);
        const angAxis = emitAxisAlignRows();
        const rRoll = dot3(xb, ya);
        const jRoll = pushRow(rRoll, 'angular', mate.id, 'equality');
        if (colB !== undefined) addVecDotGrad(jRoll, 0, colB, poseB, fb.x, ya, 1);
        if (colA !== undefined) addVecDotGrad(jRoll, 0, colA, poseA, fa.y, xb, 1);
        const cosRoll = Math.max(-1, Math.min(1, dot3(xa, xb)));
        mateAngErr = Math.max(angAxis, Math.acos(cosRoll));
        break;
      }
      case 'ball': {
        const linErrs: number[] = [];
        for (let k = 0; k < 3; k += 1) {
          const axis = WORLD_AXES[k]!;
          const val = diff[k]!;
          const j = pushRow(val, 'linear', mate.id, 'equality');
          if (colB !== undefined) addPointDotGrad(j, 0, colB, poseB, fb.origin, axis, 1);
          if (colA !== undefined) addPointDotGrad(j, 0, colA, poseA, fa.origin, axis, -1);
          linErrs.push(val);
        }
        mateLinErr = Math.hypot(linErrs[0]!, linErrs[1]!, linErrs[2]!);
        break;
      }
      case 'pin_slot': {
        const eY = emitLinearAxisDotRow(fa.y, ya, 0);
        const eU = emitLinearAxisDotRow(fa.u, ua, 0);
        mateLinErr = Math.hypot(eY, eU);
        mateAngErr = emitAxisAlignRows();
        break;
      }
      case 'parallel': {
        mateAngErr = emitAxisAlignRows();
        break;
      }
      case 'perpendicular': {
        const val = dot3(ua, ub);
        const j = pushRow(val, 'angular', mate.id, 'equality');
        if (colA !== undefined) addVecDotGrad(j, 0, colA, poseA, fa.u, ub, 1);
        if (colB !== undefined) addVecDotGrad(j, 0, colB, poseB, fb.u, ua, 1);
        mateAngErr = Math.abs(Math.acos(Math.max(-1, Math.min(1, val))) - Math.PI / 2);
        break;
      }
      case 'angle': {
        const targetRad = mate.angleRad ?? 0;
        if (targetRad < 1e-9 || Math.abs(targetRad - Math.PI) < 1e-9) {
          const sign = targetRad < 1e-9 ? 1 : -1;
          mateAngErr = emitAxisAlignRows(sign);
        } else {
          const dotVal = dot3(ua, ub);
          const val = dotVal - Math.cos(targetRad);
          const j = pushRow(val, 'angular', mate.id, 'equality');
          if (colA !== undefined) addVecDotGrad(j, 0, colA, poseA, fa.u, ub, 1);
          if (colB !== undefined) addVecDotGrad(j, 0, colB, poseB, fb.u, ua, 1);
          mateAngErr = Math.abs(
            Math.acos(Math.max(-1, Math.min(1, dotVal))) - targetRad,
          );
        }
        break;
      }
      case 'distance': {
        const d = mate.distanceMm ?? 0;
        const mode = mate.distanceMode ?? 'planar';
        if (mode === 'point-to-point') {
          mateLinErr = emitPointDistanceRow(d);
        } else {
          mateLinErr = emitLinearAxisDotRow(fa.u, ua, d);
          if (mate.alignNormals === true) {
            mateAngErr = emitAxisAlignRows();
          }
        }
        break;
      }
      case 'rigid': {
        const effOffset =
          mate.rigidOffset ??
          context.lockedRigidOffsets?.[mate.id] ??
          undefined;
        const offsetR = effOffset ? effOffset.rotation : identityMat3();
        const offsetT = effOffset ? effOffset.translation : new Float64Array(3);
        const rAoff = mulMat3(fa.localRotation, offsetR);
        const offInA = mulMat3Vec3(fa.localRotation, offsetT);
        const pTargetLocalA: Vec3 = [
          fa.origin[0] + offInA[0],
          fa.origin[1] + offInA[1],
          fa.origin[2] + offInA[2],
        ];
        const rTarget = mulMat3(poseA.rotation, rAoff);
        const rFb = mulMat3(poseB.rotation, fb.localRotation);
        const rErr = mulMat3(transposeMat3(rTarget), rFb);
        const omegaErr = logSO3(rErr);

        const jlInvPos = leftJacobianInverseSO3(omegaErr);
        const jlInvNeg = leftJacobianInverseSO3([-omegaErr[0], -omegaErr[1], -omegaErr[2]]);
        const jRotB = mulMat3(jlInvNeg, transposeMat3(fb.localRotation));
        const jRotA = mulMat3(jlInvPos, transposeMat3(rAoff));

        for (let k = 0; k < 3; k += 1) {
          const j = pushRow(omegaErr[k]!, 'angular', mate.id, 'equality');
          if (colB !== undefined) {
            j[colB] = j[colB]! + jRotB[k * 3]!;
            j[colB + 1] = j[colB + 1]! + jRotB[k * 3 + 1]!;
            j[colB + 2] = j[colB + 2]! + jRotB[k * 3 + 2]!;
          }
          if (colA !== undefined) {
            j[colA] = j[colA]! - jRotA[k * 3]!;
            j[colA + 1] = j[colA + 1]! - jRotA[k * 3 + 1]!;
            j[colA + 2] = j[colA + 2]! - jRotA[k * 3 + 2]!;
          }
        }
        mateAngErr = norm3(omegaErr);

        const pTargetWorld = transformPointSE3(poseA, pTargetLocalA);
        const linDiff = sub3(ob, pTargetWorld);
        for (let k = 0; k < 3; k += 1) {
          const axis = WORLD_AXES[k]!;
          const j = pushRow(linDiff[k]!, 'linear', mate.id, 'equality');
          if (colB !== undefined) addPointDotGrad(j, 0, colB, poseB, fb.origin, axis, 1);
          if (colA !== undefined) addPointDotGrad(j, 0, colA, poseA, pTargetLocalA, axis, -1);
        }
        mateLinErr = norm3(linDiff);
        break;
      }
      case 'gear_ratio': {
        const ratio = mate.gearRatio!;
        const phase = mate.phaseOffsetRad ?? 0;
        const carrierId = mate.carrierBodyId;
        const poseC = carrierId !== undefined ? posesById[carrierId] : IDENTITY_POSE;
        if (!poseC) {
          throw new AssemblyMathError(
            'INVALID_MATE_INPUT',
            `Gear ratio mate "${mate.id}" references unknown carrier body "${carrierId}".`,
          );
        }
        const colC = carrierId !== undefined ? freeIndex.get(carrierId) : undefined;
        const keyA = `${mate.id}:a`;
        const keyB = `${mate.id}:b`;

        const jRow = pushRow(0, 'angular', mate.id, 'equality');
        const thetaA = evalRelativeAngleAndGrad(
          jRow,
          0,
          poseC,
          fa,
          colC,
          poseA,
          fa,
          colA,
          context.unwrappedAnglesRad?.[keyA],
          -ratio,
        );
        const thetaB = evalRelativeAngleAndGrad(
          jRow,
          0,
          poseC,
          fb,
          colC,
          poseB,
          fb,
          colB,
          context.unwrappedAnglesRad?.[keyB],
          1,
        );
        if (context.outUnwrappedAnglesRad !== undefined) {
          context.outUnwrappedAnglesRad[keyA] = thetaA;
          context.outUnwrappedAnglesRad[keyB] = thetaB;
        }
        const r = thetaB - (ratio * thetaA + phase);
        residualList[residualList.length - 1] = r;
        mateAngErr = Math.abs(r);
        break;
      }
      case 'rack_pinion': {
        const pitchRadius = mate.pitchRadiusMm!;
        const offsetMm = mate.linearOffsetMm ?? 0;
        const carrierId = mate.carrierBodyId;
        const poseC = carrierId !== undefined ? posesById[carrierId] : IDENTITY_POSE;
        if (!poseC) {
          throw new AssemblyMathError(
            'INVALID_MATE_INPUT',
            `Rack-pinion mate "${mate.id}" references unknown carrier body "${carrierId}".`,
          );
        }
        const colC = carrierId !== undefined ? freeIndex.get(carrierId) : undefined;
        const keyA = `${mate.id}:a`;

        const jRow = pushRow(0, 'linear', mate.id, 'equality');
        const thetaA = evalRelativeAngleAndGrad(
          jRow,
          0,
          poseC,
          fa,
          colC,
          poseA,
          fa,
          colA,
          context.unwrappedAnglesRad?.[keyA],
          -pitchRadius,
        );
        if (context.outUnwrappedAnglesRad !== undefined) {
          context.outUnwrappedAnglesRad[keyA] = thetaA;
        }
        const sB = dot3(diff, ub);
        if (colB !== undefined) {
          addPointDotGrad(jRow, 0, colB, poseB, fb.origin, ub, 1);
          addVecDotGrad(jRow, 0, colB, poseB, fb.u, diff, 1);
        }
        if (colA !== undefined) {
          addPointDotGrad(jRow, 0, colA, poseA, fa.origin, ub, -1);
        }
        const r = sB - (pitchRadius * thetaA + offsetMm);
        residualList[residualList.length - 1] = r;
        mateLinErr = Math.abs(r);
        break;
      }
      case 'screw': {
        const pitch = mate.screwPitchMm!;
        const hand = mate.screwHandedness ?? 1;
        const offsetMm = mate.linearOffsetMm ?? 0;
        const leadPerRad = (hand * pitch) / TWO_PI;

        const jRow = pushRow(0, 'linear', mate.id, 'equality');
        const thetaAB = evalRelativeAngleAndGrad(
          jRow,
          0,
          poseA,
          fa,
          colA,
          poseB,
          fb,
          colB,
          context.unwrappedAnglesRad?.[mate.id],
          -leadPerRad,
        );
        if (context.outUnwrappedAnglesRad !== undefined) {
          context.outUnwrappedAnglesRad[mate.id] = thetaAB;
        }
        const s = dot3(diff, ua);
        if (colB !== undefined) addPointDotGrad(jRow, 0, colB, poseB, fb.origin, ua, 1);
        if (colA !== undefined) {
          addPointDotGrad(jRow, 0, colA, poseA, fa.origin, ua, -1);
          addVecDotGrad(jRow, 0, colA, poseA, fa.u, diff, 1);
        }
        const r = s - (leadPerRad * thetaAB + offsetMm);
        residualList[residualList.length - 1] = r;
        mateLinErr = Math.abs(r);
        break;
      }
      case 'cam_follower': {
        const profile = mate.camProfile!;
        const px = dot3(diff, xa);
        const py = dot3(diff, ya);
        const rho = Math.hypot(px, py);
        const thetaCam = Math.atan2(py, px);
        const { liftMm, dLiftDThetaMmPerRad } = evaluateCamLiftLaw(profile, thetaCam);
        const targetRadius = profile.baseRadiusMm + liftMm + profile.followerRollerRadiusMm;
        const r = rho - targetRadius;
        const jRow = pushRow(r, 'linear', mate.id, 'equality');

        if (rho > 1e-12) {
          const rho2 = rho * rho;
          const wx = px / rho + (dLiftDThetaMmPerRad * py) / rho2;
          const wy = py / rho - (dLiftDThetaMmPerRad * px) / rho2;
          if (colB !== undefined) {
            addPointDotGrad(jRow, 0, colB, poseB, fb.origin, xa, wx);
            addPointDotGrad(jRow, 0, colB, poseB, fb.origin, ya, wy);
          }
          if (colA !== undefined) {
            addPointDotGrad(jRow, 0, colA, poseA, fa.origin, xa, -wx);
            addVecDotGrad(jRow, 0, colA, poseA, fa.x, diff, wx);
            addPointDotGrad(jRow, 0, colA, poseA, fa.origin, ya, -wy);
            addVecDotGrad(jRow, 0, colA, poseA, fa.y, diff, wy);
          }
        }
        mateLinErr = Math.abs(r);
        break;
      }
      case 'tangent': {
        const surfA = mate.tangentA!;
        const surfB = mate.tangentB!;
        const side = mate.tangentSide ?? 'outside';
        const sideSign = side === 'inside' ? -1 : 1;

        const emitPlaneCurved = (
          planePose: SE3Transform,
          planeFrame: NormalizedFrame,
          planeCol: number | undefined,
          planeU: Vec3,
          planeOrigin: Vec3,
          curvedPose: SE3Transform,
          curvedFrame: NormalizedFrame,
          curvedCol: number | undefined,
          curvedOrigin: Vec3,
          curvedU: Vec3,
          curvedRadius: number,
          isCylinder: boolean,
        ): void => {
          const dPC = sub3(curvedOrigin, planeOrigin);
          const val = dot3(dPC, planeU) - sideSign * curvedRadius;
          const j = pushRow(val, 'linear', mate.id, 'equality');
          if (curvedCol !== undefined) {
            addPointDotGrad(j, 0, curvedCol, curvedPose, curvedFrame.origin, planeU, 1);
          }
          if (planeCol !== undefined) {
            addPointDotGrad(j, 0, planeCol, planePose, planeFrame.origin, planeU, -1);
            addVecDotGrad(j, 0, planeCol, planePose, planeFrame.u, dPC, 1);
          }
          mateLinErr = Math.abs(val);

          if (isCylinder && mate.alignNormals === true) {
            const perpVal = dot3(planeU, curvedU);
            const jPerp = pushRow(perpVal, 'angular', mate.id, 'equality');
            if (planeCol !== undefined) {
              addVecDotGrad(jPerp, 0, planeCol, planePose, planeFrame.u, curvedU, 1);
            }
            if (curvedCol !== undefined) {
              addVecDotGrad(jPerp, 0, curvedCol, curvedPose, curvedFrame.u, planeU, 1);
            }
            mateAngErr = Math.abs(
              Math.acos(Math.max(-1, Math.min(1, perpVal))) - Math.PI / 2,
            );
          }
        };

        const emitCylPointDist = (
          cylPose: SE3Transform,
          cylFrame: NormalizedFrame,
          cylCol: number | undefined,
          cylOrigin: Vec3,
          cylU: Vec3,
          ptPose: SE3Transform,
          ptFrame: NormalizedFrame,
          ptCol: number | undefined,
          ptOrigin: Vec3,
          targetDist: number,
        ): void => {
          const dCP = sub3(ptOrigin, cylOrigin);
          const t = dot3(dCP, cylU);
          const vPerp: Vec3 = [
            dCP[0] - t * cylU[0],
            dCP[1] - t * cylU[1],
            dCP[2] - t * cylU[2],
          ];
          const rho = norm3(vPerp);
          const val = rho - targetDist;
          const j = pushRow(val, 'linear', mate.id, 'equality');
          if (rho > 1e-12) {
            const n: Vec3 = [vPerp[0] / rho, vPerp[1] / rho, vPerp[2] / rho];
            if (ptCol !== undefined) addPointDotGrad(j, 0, ptCol, ptPose, ptFrame.origin, n, 1);
            if (cylCol !== undefined) {
              addPointDotGrad(j, 0, cylCol, cylPose, cylFrame.origin, n, -1);
              addVecDotGrad(j, 0, cylCol, cylPose, cylFrame.u, n, -t);
            }
          }
          mateLinErr = Math.abs(val);
        };

        if (surfA.kind === 'plane' && surfB.kind !== 'plane') {
          emitPlaneCurved(
            poseA, fa, colA, ua, oa,
            poseB, fb, colB, ob, ub,
            surfB.radiusMm,
            surfB.kind === 'cylinder',
          );
        } else if (surfB.kind === 'plane' && surfA.kind !== 'plane') {
          emitPlaneCurved(
            poseB, fb, colB, ub, ob,
            poseA, fa, colA, oa, ua,
            surfA.radiusMm,
            surfA.kind === 'cylinder',
          );
        } else if (surfA.kind === 'sphere' && surfB.kind === 'sphere') {
          const targetR =
            side === 'inside'
              ? Math.abs(surfA.radiusMm - surfB.radiusMm)
              : surfA.radiusMm + surfB.radiusMm;
          mateLinErr = emitPointDistanceRow(targetR);
        } else if (surfA.kind === 'cylinder' && surfB.kind === 'sphere') {
          const targetR =
            side === 'inside'
              ? Math.abs(surfA.radiusMm - surfB.radiusMm)
              : surfA.radiusMm + surfB.radiusMm;
          emitCylPointDist(poseA, fa, colA, oa, ua, poseB, fb, colB, ob, targetR);
        } else if (surfA.kind === 'sphere' && surfB.kind === 'cylinder') {
          const targetR =
            side === 'inside'
              ? Math.abs(surfA.radiusMm - surfB.radiusMm)
              : surfA.radiusMm + surfB.radiusMm;
          emitCylPointDist(poseB, fb, colB, ob, ub, poseA, fa, colA, oa, targetR);
        } else if (surfA.kind === 'cylinder' && surfB.kind === 'cylinder') {
          const targetR =
            side === 'inside'
              ? Math.abs(surfA.radiusMm - surfB.radiusMm)
              : surfA.radiusMm + surfB.radiusMm;
          const c = dot3(ua, ub);
          const denom = 1 - c * c;
          if (denom < 1e-10) {
            emitCylPointDist(poseA, fa, colA, oa, ua, poseB, fb, colB, ob, targetR);
          } else {
            const ad = dot3(diff, ua);
            const bd = dot3(diff, ub);
            const tA = (ad - c * bd) / denom;
            const tB = (c * ad - bd) / denom;
            const w: Vec3 = [
              diff[0] + tB * ub[0] - tA * ua[0],
              diff[1] + tB * ub[1] - tA * ua[1],
              diff[2] + tB * ub[2] - tA * ua[2],
            ];
            const rho = norm3(w);
            const val = rho - targetR;
            const j = pushRow(val, 'linear', mate.id, 'equality');
            if (rho > 1e-12) {
              const n: Vec3 = [w[0] / rho, w[1] / rho, w[2] / rho];
              if (colB !== undefined) {
                addPointDotGrad(j, 0, colB, poseB, fb.origin, n, 1);
                addVecDotGrad(j, 0, colB, poseB, fb.u, n, tB);
              }
              if (colA !== undefined) {
                addPointDotGrad(j, 0, colA, poseA, fa.origin, n, -1);
                addVecDotGrad(j, 0, colA, poseA, fa.u, n, -tA);
              }
            }
            mateLinErr = Math.abs(val);
          }
          if (mate.alignNormals === true) {
            mateAngErr = emitAxisAlignRows();
          }
        }
        break;
      }
      case 'limits': {
        // Handled uniformly by limit channel emitter below.
        break;
      }
    }

    // Active-set inequality limit channels (standalone `limits` + inline joint `limits`).
    const limitChannels = collectLimitChannelsForMate(mate);
    for (const channel of limitChannels) {
      let activeBound: 'min' | 'max' | null = null;
      if (context.activeLimits !== undefined) {
        activeBound = context.activeLimits[channel.key] ?? null;
      } else {
        const val = measureLimitChannelValue(channel, posesById, context.unwrappedAnglesRad);
        if (val < channel.spec.min) {
          activeBound = 'min';
        } else if (val > channel.spec.max) {
          activeBound = 'max';
        }
      }

      if (activeBound !== null) {
        const targetVal = activeBound === 'min' ? channel.spec.min : channel.spec.max;
        if (channel.spec.kind === 'angular') {
          const angleKey = `${channel.key}:lim`;
          const jRow = pushRow(0, 'angular', mate.id, 'limit');
          const theta = evalRelativeAngleAndGrad(
            jRow,
            0,
            poseA,
            fa,
            colA,
            poseB,
            fb,
            colB,
            context.unwrappedAnglesRad?.[angleKey],
            1,
          );
          if (context.outUnwrappedAnglesRad !== undefined) {
            context.outUnwrappedAnglesRad[angleKey] = theta;
          }
          const rLim = theta - targetVal;
          residualList[residualList.length - 1] = rLim;
          mateAngErr = Math.max(mateAngErr, Math.abs(rLim));
        } else if (channel.axisMode === 'point_distance') {
          const eLim = emitPointDistanceRow(targetVal, 'limit');
          mateLinErr = Math.max(mateLinErr, eLim);
        } else if (channel.axisMode === 'slot_x') {
          const eLim = emitLinearAxisDotRow(fa.x, xa, targetVal, 'limit');
          mateLinErr = Math.max(mateLinErr, eLim);
        } else {
          const eLim = emitLinearAxisDotRow(fa.u, ua, targetVal, 'limit');
          mateLinErr = Math.max(mateLinErr, eLim);
        }
      } else {
        // Even when inactive, still track unwrapped angle and report any primal violation.
        const val = measureLimitChannelValue(channel, posesById, context.unwrappedAnglesRad);
        if (channel.spec.kind === 'angular' && context.outUnwrappedAnglesRad !== undefined) {
          context.outUnwrappedAnglesRad[`${channel.key}:lim`] = val;
        }
        const violation = Math.max(channel.spec.min - val, val - channel.spec.max, 0);
        if (violation > 0) {
          if (channel.spec.kind === 'angular') {
            mateAngErr = Math.max(mateAngErr, violation);
          } else {
            mateLinErr = Math.max(mateLinErr, violation);
          }
        }
      }
    }

    maxLinearResidualMm = Math.max(maxLinearResidualMm, mateLinErr);
    maxAngularResidualRad = Math.max(maxAngularResidualRad, mateAngErr);
    perMateErrors.push({
      mateId: mate.id,
      kind: mate.kind,
      linearErrorMm: mateLinErr,
      angularErrorRad: mateAngErr,
    });
  }

  const rows = residualList.length;
  const residuals = Float64Array.from(residualList);
  const jacobian = new Float64Array(rows * cols);
  for (let r = 0; r < rows; r += 1) {
    jacobian.set(jacobianRows[r]!, r * cols);
  }

  return {
    rows,
    cols,
    residuals,
    jacobian,
    rowUnits,
    rowMateIds,
    rowKinds,
    perMateErrors,
    maxLinearResidualMm,
    maxAngularResidualRad,
  };
}

/** Dense symmetric positive-definite linear solver via Cholesky with Gaussian pivot fallback. */
function solveDenseLinearSystem(a: Float64Array, b: Float64Array, n: number): Float64Array | null {
  if (n === 0) return new Float64Array(0);
  const l = new Float64Array(n * n);
  let choleskyOk = true;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j <= i; j += 1) {
      let sum = a[i * n + j]!;
      for (let k = 0; k < j; k += 1) {
        sum -= l[i * n + k]! * l[j * n + k]!;
      }
      if (i === j) {
        if (sum <= 1e-18 || !Number.isFinite(sum)) {
          choleskyOk = false;
          break;
        }
        l[i * n + j] = Math.sqrt(sum);
      } else {
        l[i * n + j] = sum / l[j * n + j]!;
      }
    }
    if (!choleskyOk) break;
  }

  if (choleskyOk) {
    const y = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
      let sum = b[i]!;
      for (let k = 0; k < i; k += 1) sum -= l[i * n + k]! * y[k]!;
      y[i] = sum / l[i * n + i]!;
    }
    const x = new Float64Array(n);
    for (let i = n - 1; i >= 0; i -= 1) {
      let sum = y[i]!;
      for (let k = i + 1; k < n; k += 1) sum -= l[k * n + i]! * x[k]!;
      x[i] = sum / l[i * n + i]!;
    }
    return x;
  }

  const m = new Float64Array(a);
  const rhs = new Float64Array(b);
  for (let k = 0; k < n; k += 1) {
    let pivotRow = k;
    let pivotVal = Math.abs(m[k * n + k]!);
    for (let i = k + 1; i < n; i += 1) {
      const v = Math.abs(m[i * n + k]!);
      if (v > pivotVal) {
        pivotVal = v;
        pivotRow = i;
      }
    }
    if (pivotVal <= 1e-18) return null;
    if (pivotRow !== k) {
      for (let j = k; j < n; j += 1) {
        const tmp = m[k * n + j]!;
        m[k * n + j] = m[pivotRow * n + j]!;
        m[pivotRow * n + j] = tmp;
      }
      const tmpB = rhs[k]!;
      rhs[k] = rhs[pivotRow]!;
      rhs[pivotRow] = tmpB;
    }
    const diag = m[k * n + k]!;
    for (let i = k + 1; i < n; i += 1) {
      const factor = m[i * n + k]! / diag;
      for (let j = k + 1; j < n; j += 1) {
        m[i * n + j] = m[i * n + j]! - factor * m[k * n + j]!;
      }
      rhs[i] = rhs[i]! - factor * rhs[k]!;
    }
  }
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i -= 1) {
    let sum = rhs[i]!;
    for (let j = i + 1; j < n; j += 1) sum -= m[i * n + j]! * x[j]!;
    x[i] = sum / m[i * n + i]!;
  }
  return x;
}

/**
 * Pure-TypeScript sparse symmetric `LDL^T` solver for coupled assembly components (`n >= 24`).
 * Stores only structurally non-zero lower-triangular entries per row of `L` (`|val| > 1e-18`),
 * exploiting block-6x6 sparsity in multi-body assembly graphs.
 */
function solveSparseLDLT(
  hRows: readonly Map<number, number>[],
  b: Float64Array,
  n: number,
): Float64Array | null {
  const d = new Float64Array(n);
  const lIdx: number[][] = Array.from({ length: n }, () => []);
  const lVal: number[][] = Array.from({ length: n }, () => []);
  // Column scatter list of lower-triangular entries (col -> list of (row, val)) for fast backsolve
  const colRows: number[][] = Array.from({ length: n }, () => []);
  const colVals: number[][] = Array.from({ length: n }, () => []);
  const work = new Float64Array(n);

  for (let i = 0; i < n; i += 1) {
    // Copy row i lower triangle entries into work[0..i]
    const rowMap = hRows[i]!;
    let diagVal = rowMap.get(i) ?? 0;

    // Collect non-zero indices < i needed for row i via elimination tree scan
    const activeCols = new Set<number>();
    for (const col of rowMap.keys()) {
      if (col < i) {
        activeCols.add(col);
      }
    }
    const sortedInitial = Array.from(activeCols).sort((a, c) => a - c);
    // Propagate fill-in through earlier rows of L
    for (let p = 0; p < sortedInitial.length; p += 1) {
      const k = sortedInitial[p]!;
      // Any column j > k that appears in row k's transpose? Better: scan j from minCol..i-1
      // where row j has non-zero overlap with activeCols.
      work[k] = rowMap.get(k) ?? 0;
    }

    const minCol = sortedInitial.length > 0 ? sortedInitial[0]! : i;
    const rowIdxI = lIdx[i]!;
    const rowValI = lVal[i]!;

    for (let j = minCol; j < i; j += 1) {
      let sum = rowMap.get(j) ?? 0;
      const idxJ = lIdx[j]!;
      const valJ = lVal[j]!;
      for (let t = 0; t < idxJ.length; t += 1) {
        const k = idxJ[t]!;
        const wk = work[k]!;
        if (wk !== 0) {
          sum -= valJ[t]! * wk * d[k]!;
        }
      }
      if (Math.abs(sum) > 1e-18) {
        const lij = sum / d[j]!;
        work[j] = lij;
        rowIdxI.push(j);
        rowValI.push(lij);
        colRows[j]!.push(i);
        colVals[j]!.push(lij);
        diagVal -= lij * lij * d[j]!;
      } else {
        work[j] = 0;
      }
    }

    // Clear work array slots we touched
    for (let t = 0; t < rowIdxI.length; t += 1) {
      work[rowIdxI[t]!] = 0;
    }
    for (let t = 0; t < sortedInitial.length; t += 1) {
      work[sortedInitial[t]!] = 0;
    }

    if (diagVal <= 1e-18 || !Number.isFinite(diagVal)) {
      return null;
    }
    d[i] = diagVal;
  }

  // Forward solve: L y = b
  const y = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    let sum = b[i]!;
    const idxI = lIdx[i]!;
    const valI = lVal[i]!;
    for (let t = 0; t < idxI.length; t += 1) {
      sum -= valI[t]! * y[idxI[t]!]!;
    }
    y[i] = sum;
  }

  // Diagonal solve: D z = y
  const z = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    z[i] = y[i]! / d[i]!;
  }

  // Backward solve: L^T x = z
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i -= 1) {
    let sum = z[i]!;
    const cRows = colRows[i]!;
    const cVals = colVals[i]!;
    for (let t = 0; t < cRows.length; t += 1) {
      sum -= cVals[t]! * x[cRows[t]!]!;
    }
    x[i] = sum;
  }

  return x;
}

/**
 * Symmetric Jacobi eigendecomposition of an `n x n` symmetric matrix `A = V diag(evals) V^T`.
 */
function symmetricJacobiEigen(
  matrix: Float64Array,
  n: number,
  computeVectors: boolean,
): { readonly eigenvalues: Float64Array; readonly eigenvectors: Float64Array } {
  const a = new Float64Array(matrix);
  const v = new Float64Array(computeVectors ? n * n : 0);
  if (computeVectors) {
    for (let i = 0; i < n; i += 1) {
      v[i * n + i] = 1;
    }
  }

  for (let sweep = 0; sweep < 60; sweep += 1) {
    let maxOff = 0;
    for (let p = 0; p < n; p += 1) {
      for (let q = p + 1; q < n; q += 1) {
        const apq = a[p * n + q]!;
        const absApq = Math.abs(apq);
        if (absApq > maxOff) maxOff = absApq;
        if (absApq <= 1e-15) continue;

        const app = a[p * n + p]!;
        const aqq = a[q * n + q]!;
        const tau = (aqq - app) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        a[p * n + p] = app - t * apq;
        a[q * n + q] = aqq + t * apq;
        a[p * n + q] = 0;
        a[q * n + p] = 0;

        for (let r = 0; r < n; r += 1) {
          if (r === p || r === q) continue;
          const arp = a[r * n + p]!;
          const arq = a[r * n + q]!;
          const nrp = c * arp - s * arq;
          const nrq = s * arp + c * arq;
          a[r * n + p] = nrp;
          a[p * n + r] = nrp;
          a[r * n + q] = nrq;
          a[q * n + r] = nrq;
        }

        if (computeVectors) {
          for (let r = 0; r < n; r += 1) {
            const vrp = v[r * n + p]!;
            const vrq = v[r * n + q]!;
            v[r * n + p] = c * vrp - s * vrq;
            v[r * n + q] = s * vrp + c * vrq;
          }
        }
      }
    }
    if (maxOff <= 1e-14) break;
  }

  const eigenvalues = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    eigenvalues[i] = Math.max(0, a[i * n + i]!);
  }
  return { eigenvalues, eigenvectors: v };
}

/** Unit-row equilibrated Jacobian copy (`||row||_2 = 1` for non-zero rows) preserving exact rank & nullspace. */
function equilibrateJacobianRows(
  jac: Float64Array,
  rows: number,
  cols: number,
): Float64Array {
  const scaled = new Float64Array(rows * cols);
  for (let r = 0; r < rows; r += 1) {
    const off = r * cols;
    let normSq = 0;
    for (let c = 0; c < cols; c += 1) {
      const v = jac[off + c]!;
      normSq += v * v;
    }
    const norm = Math.sqrt(normSq);
    if (norm > 1e-14) {
      const inv = 1 / norm;
      for (let c = 0; c < cols; c += 1) {
        scaled[off + c] = jac[off + c]! * inv;
      }
    }
  }
  return scaled;
}

/**
 * Compute exact Jacobian rank, orthonormal null-space basis, per-body remaining DOF (`0..6`),
 * and redundant mate IDs using dimensionless unit-row-equilibrated SVD/QR analysis.
 */
function analyzeJacobianDiagnostics(
  evalState: MateResidualEvaluationV2,
  freeBodyIds: readonly string[],
  converged: boolean,
): {
  readonly jacobianRank: number;
  readonly remainingDof: number;
  readonly perBodyRemainingDof: Readonly<Record<string, number>>;
  readonly redundantMateIds: readonly string[];
} {
  const rows = evalState.rows;
  const cols = evalState.cols;
  const perBodyRemainingDof: Record<string, number> = {};

  if (cols === 0) {
    return {
      jacobianRank: 0,
      remainingDof: 0,
      perBodyRemainingDof,
      redundantMateIds: [],
    };
  }

  if (rows === 0) {
    for (const id of freeBodyIds) {
      perBodyRemainingDof[id] = 6;
    }
    return {
      jacobianRank: 0,
      remainingDof: cols,
      perBodyRemainingDof,
      redundantMateIds: [],
    };
  }

  const scaledJ = equilibrateJacobianRows(evalState.jacobian, rows, cols);

  // Build G = J_scaled^T * J_scaled (cols x cols)
  const gram = new Float64Array(cols * cols);
  for (let r = 0; r < rows; r += 1) {
    const off = r * cols;
    for (let i = 0; i < cols; i += 1) {
      const ji = scaledJ[off + i]!;
      if (ji === 0) continue;
      for (let j = i; j < cols; j += 1) {
        gram[i * cols + j] = gram[i * cols + j]! + ji * scaledJ[off + j]!;
      }
    }
  }
  for (let i = 0; i < cols; i += 1) {
    for (let j = i + 1; j < cols; j += 1) {
      gram[j * cols + i] = gram[i * cols + j]!;
    }
  }

  const { eigenvalues, eigenvectors } = symmetricJacobiEigen(gram, cols, true);
  let maxEig = 0;
  for (let i = 0; i < cols; i += 1) {
    if (eigenvalues[i]! > maxEig) maxEig = eigenvalues[i]!;
  }

  const sigmaMax = Math.sqrt(maxEig);
  const rankTol = Math.max(rows, cols) * 1e-8 * Math.max(1, sigmaMax);
  const rankTolSq = rankTol * rankTol;

  const nullColIndices: number[] = [];
  let jacobianRank = 0;
  for (let i = 0; i < cols; i += 1) {
    if (maxEig > 1e-18 && eigenvalues[i]! > rankTolSq) {
      jacobianRank += 1;
    } else {
      nullColIndices.push(i);
    }
  }
  const remainingDof = nullColIndices.length;

  // Per-body remaining DOF via 6x6 Gram matrix of null-space block N_k (6 x d)
  for (let b = 0; b < freeBodyIds.length; b += 1) {
    const bodyId = freeBodyIds[b]!;
    if (remainingDof === 0) {
      perBodyRemainingDof[bodyId] = 0;
      continue;
    }
    const baseRow = b * 6;
    const gram6 = new Float64Array(36);
    for (let p = 0; p < 6; p += 1) {
      for (let q = p; q < 6; q += 1) {
        let sum = 0;
        for (let t = 0; t < remainingDof; t += 1) {
          const nc = nullColIndices[t]!;
          sum += eigenvectors[(baseRow + p) * cols + nc]! * eigenvectors[(baseRow + q) * cols + nc]!;
        }
        gram6[p * 6 + q] = sum;
        gram6[q * 6 + p] = sum;
      }
    }
    const eig6 = symmetricJacobiEigen(gram6, 6, false).eigenvalues;
    let bodyDof = 0;
    for (let p = 0; p < 6; p += 1) {
      if (eig6[p]! > 1e-8) {
        bodyDof += 1;
      }
    }
    perBodyRemainingDof[bodyId] = bodyDof;
  }

  // Redundant mate IDs via sequential Modified Gram-Schmidt on unit-scaled rows (when converged & rows > rank)
  const redundantMateIds: string[] = [];
  if (converged && rows > jacobianRank) {
    const basis: Float64Array[] = [];
    const mateRowGroups = new Map<string, number[]>();
    const mateOrder: string[] = [];
    for (let r = 0; r < rows; r += 1) {
      const mId = evalState.rowMateIds[r]!;
      let grp = mateRowGroups.get(mId);
      if (!grp) {
        grp = [];
        mateRowGroups.set(mId, grp);
        mateOrder.push(mId);
      }
      grp.push(r);
    }

    for (const mId of mateOrder) {
      const grp = mateRowGroups.get(mId)!;
      let addedRank = 0;
      const pendingBasis: Float64Array[] = [];

      for (const r of grp) {
        const vec = new Float64Array(cols);
        const off = r * cols;
        for (let c = 0; c < cols; c += 1) {
          vec[c] = scaledJ[off + c]!;
        }
        // Two-pass Modified Gram-Schmidt for numerical stability
        for (let pass = 0; pass < 2; pass += 1) {
          for (const q of basis) {
            let dot = 0;
            for (let c = 0; c < cols; c += 1) dot += vec[c]! * q[c]!;
            for (let c = 0; c < cols; c += 1) vec[c] = vec[c]! - dot * q[c]!;
          }
          for (const q of pendingBasis) {
            let dot = 0;
            for (let c = 0; c < cols; c += 1) dot += vec[c]! * q[c]!;
            for (let c = 0; c < cols; c += 1) vec[c] = vec[c]! - dot * q[c]!;
          }
        }
        let nSq = 0;
        for (let c = 0; c < cols; c += 1) nSq += vec[c]! * vec[c]!;
        const nrm = Math.sqrt(nSq);
        if (nrm > 1e-7) {
          const inv = 1 / nrm;
          for (let c = 0; c < cols; c += 1) vec[c] = vec[c]! * inv;
          pendingBasis.push(vec);
          addedRank += 1;
        }
      }

      if (addedRank === 0) {
        redundantMateIds.push(mId);
      } else {
        for (const q of pendingBasis) {
          basis.push(q);
        }
      }
    }
  }

  return {
    jacobianRank,
    remainingDof,
    perBodyRemainingDof,
    redundantMateIds,
  };
}

interface ComponentLmResult {
  readonly evalState: MateResidualEvaluationV2;
  readonly poses: Record<string, SE3Transform>;
  readonly unwrappedAnglesRad: Record<string, number>;
  readonly iterations: number;
  readonly stalled: boolean;
  readonly converged: boolean;
}

/** Run damped Levenberg-Marquardt on a single connected component with fixed active limits. */
function runComponentLM(
  initialPoses: Readonly<Record<string, SE3Transform>>,
  freeBodyIds: readonly string[],
  mates: readonly AssemblyMateConstraint[],
  activeLimits: Readonly<Record<string, 'min' | 'max' | null>>,
  initialUnwrapped: Readonly<Record<string, number>>,
  lockedRigidOffsets: Readonly<Record<string, SE3Transform>>,
  linearTolMm: number,
  angularTolRad: number,
  stopLinearTolMm: number,
  stopAngularTolRad: number,
  maxIterations: number,
  initialLambda: number,
): ComponentLmResult {
  const poses: Record<string, SE3Transform> = {};
  for (const [id, pose] of Object.entries(initialPoses)) {
    poses[id] = cloneSE3(pose);
  }
  const nCols = freeBodyIds.length * 6;
  let currentUnwrapped: Record<string, number> = { ...initialUnwrapped };

  const evalInitialOut: Record<string, number> = {};
  let evalState = evaluateMateSystemV2(poses, freeBodyIds, mates, {
    activeLimits,
    unwrappedAnglesRad: currentUnwrapped,
    lockedRigidOffsets,
    outUnwrappedAnglesRad: evalInitialOut,
  });
  currentUnwrapped = { ...currentUnwrapped, ...evalInitialOut };

  const costOf = (r: Float64Array): number => {
    let sum = 0;
    for (let i = 0; i < r.length; i += 1) sum += r[i]! * r[i]!;
    return 0.5 * sum;
  };

  let currentCost = costOf(evalState.residuals);
  let lambda = initialLambda;
  let iterations = 0;
  let stalledSteps = 0;
  const useSparse = nCols >= 24;

  while (iterations < maxIterations) {
    if (
      evalState.maxLinearResidualMm <= stopLinearTolMm &&
      evalState.maxAngularResidualRad <= stopAngularTolRad
    ) {
      break;
    }
    if (nCols === 0 || evalState.rows === 0) {
      break;
    }

    const rows = evalState.rows;
    const j = evalState.jacobian;
    const r = evalState.residuals;
    const g = new Float64Array(nCols);

    let hDense: Float64Array | null = null;
    let hSparse: Map<number, number>[] | null = null;
    const hDiag = new Float64Array(nCols);

    if (useSparse) {
      hSparse = Array.from({ length: nCols }, () => new Map<number, number>());
      for (let rowIdx = 0; rowIdx < rows; rowIdx += 1) {
        const rowOff = rowIdx * nCols;
        const ri = r[rowIdx]!;
        const nzCols: number[] = [];
        for (let a = 0; a < nCols; a += 1) {
          const ja = j[rowOff + a]!;
          if (ja !== 0) {
            nzCols.push(a);
            g[a] = g[a]! + ja * ri;
          }
        }
        for (let p = 0; p < nzCols.length; p += 1) {
          const a = nzCols[p]!;
          const ja = j[rowOff + a]!;
          hDiag[a] = hDiag[a]! + ja * ja;
          const rowA = hSparse[a]!;
          for (let q = 0; q <= p; q += 1) {
            const b = nzCols[q]!;
            rowA.set(b, (rowA.get(b) ?? 0) + ja * j[rowOff + b]!);
          }
        }
      }
    } else {
      hDense = new Float64Array(nCols * nCols);
      for (let rowIdx = 0; rowIdx < rows; rowIdx += 1) {
        const rowOff = rowIdx * nCols;
        const ri = r[rowIdx]!;
        for (let a = 0; a < nCols; a += 1) {
          const ja = j[rowOff + a]!;
          if (ja === 0) continue;
          g[a] = g[a]! + ja * ri;
          for (let b = a; b < nCols; b += 1) {
            hDense[a * nCols + b] = hDense[a * nCols + b]! + ja * j[rowOff + b]!;
          }
        }
      }
      for (let a = 0; a < nCols; a += 1) {
        hDiag[a] = hDense[a * nCols + a]!;
        for (let b = a + 1; b < nCols; b += 1) {
          hDense[b * nCols + a] = hDense[a * nCols + b]!;
        }
      }
    }

    let gradInf = 0;
    for (let a = 0; a < nCols; a += 1) {
      gradInf = Math.max(gradInf, Math.abs(g[a]!));
    }
    if (gradInf <= 1e-13) {
      stalledSteps += 1;
      if (stalledSteps >= 2) break;
    }

    let accepted = false;
    for (let trial = 0; trial < 12; trial += 1) {
      const negG = new Float64Array(nCols);
      for (let a = 0; a < nCols; a += 1) {
        negG[a] = -g[a]!;
      }

      let step: Float64Array | null;
      if (useSparse && hSparse !== null) {
        const dampedSparse = hSparse.map((rowMap, a) => {
          const clone = new Map(rowMap);
          const diag = hDiag[a]!;
          clone.set(a, diag + lambda * Math.max(1, diag) + 1e-12);
          return clone;
        });
        step = solveSparseLDLT(dampedSparse, negG, nCols);
      } else {
        const damped = new Float64Array(hDense!);
        for (let a = 0; a < nCols; a += 1) {
          const diag = hDiag[a]!;
          damped[a * nCols + a] = diag + lambda * Math.max(1, diag) + 1e-12;
        }
        step = solveDenseLinearSystem(damped, negG, nCols);
      }

      if (!step) {
        lambda = Math.min(1e10, lambda * 10);
        continue;
      }

      let stepNorm = 0;
      for (let a = 0; a < nCols; a += 1) stepNorm += step[a]! * step[a]!;
      stepNorm = Math.sqrt(stepNorm);
      if (!Number.isFinite(stepNorm)) {
        lambda = Math.min(1e10, lambda * 10);
        continue;
      }

      const maxStep = 100.0;
      const scale = stepNorm > maxStep ? maxStep / stepNorm : 1.0;

      const candidatePoses: Record<string, SE3Transform> = { ...poses };
      for (let idx = 0; idx < freeBodyIds.length; idx += 1) {
        const id = freeBodyIds[idx]!;
        const base = idx * 6;
        const twist = [
          step[base]! * scale,
          step[base + 1]! * scale,
          step[base + 2]! * scale,
          step[base + 3]! * scale,
          step[base + 4]! * scale,
          step[base + 5]! * scale,
        ];
        const updated = composeSE3(poses[id]!, expSE3(twist));
        candidatePoses[id] = {
          rotation: orthonormalizeSO3(updated.rotation),
          translation: updated.translation,
        };
      }

      const candUnwrappedOut: Record<string, number> = {};
      const candEval = evaluateMateSystemV2(candidatePoses, freeBodyIds, mates, {
        activeLimits,
        unwrappedAnglesRad: currentUnwrapped,
        lockedRigidOffsets,
        outUnwrappedAnglesRad: candUnwrappedOut,
      });
      const candCost = costOf(candEval.residuals);

      if (candCost < currentCost - 1e-18 || (candCost <= currentCost && stepNorm < 1e-12)) {
        for (const id of freeBodyIds) {
          poses[id] = candidatePoses[id]!;
        }
        currentUnwrapped = { ...currentUnwrapped, ...candUnwrappedOut };
        const improvement = currentCost - candCost;
        evalState = candEval;
        currentCost = candCost;
        lambda = Math.max(1e-10, lambda * 0.3);
        accepted = true;
        if (improvement <= 1e-15 * Math.max(1, currentCost) && stepNorm <= 1e-11) {
          stalledSteps += 1;
        } else {
          stalledSteps = 0;
        }
        break;
      }

      lambda = Math.min(1e10, lambda * 5);
    }

    iterations += 1;
    if (!accepted) {
      stalledSteps += 1;
      if (stalledSteps >= 2) break;
    } else if (stalledSteps >= 3) {
      break;
    }
  }

  const converged =
    evalState.maxLinearResidualMm <= linearTolMm &&
    evalState.maxAngularResidualRad <= angularTolRad;

  return {
    evalState,
    poses,
    unwrappedAnglesRad: currentUnwrapped,
    iterations,
    stalled: stalledSteps >= 2,
    converged,
  };
}

function activeSetSignature(activeLimits: Readonly<Record<string, 'min' | 'max' | null>>): string {
  return Object.keys(activeLimits)
    .sort()
    .map((k) => `${k}:${activeLimits[k] ?? 'null'}`)
    .join('|');
}

/**
 * Compute KKT dual multipliers for currently active limit rows to decide whether any active
 * limit is pulling away from the barrier and should be released.
 */
function findLimitToRelease(
  evalState: MateResidualEvaluationV2,
  channels: readonly LimitChannel[],
  activeLimits: Readonly<Record<string, 'min' | 'max' | null>>,
  currentPoses: Readonly<Record<string, SE3Transform>>,
  initialPoses: Readonly<Record<string, SE3Transform>>,
  freeBodyIds: readonly string[],
): string | null {
  const cols = evalState.cols;
  if (cols === 0) return null;

  // Equality residual gradient g_eq = J_eq^T r_eq
  const gEq = new Float64Array(cols);
  let eqGradNorm = 0;
  const activeLimitRows: { readonly key: string; readonly bound: 'min' | 'max'; readonly rowIdx: number }[] = [];

  const channelByMateId = new Map<string, LimitChannel[]>();
  for (const ch of channels) {
    let arr = channelByMateId.get(ch.mateId);
    if (!arr) {
      arr = [];
      channelByMateId.set(ch.mateId, arr);
    }
    arr.push(ch);
  }
  const seenLimitCountByMate = new Map<string, number>();

  for (let r = 0; r < evalState.rows; r += 1) {
    const off = r * cols;
    if (evalState.rowKinds[r] === 'equality') {
      const rv = evalState.residuals[r]!;
      for (let c = 0; c < cols; c += 1) {
        gEq[c] = gEq[c]! + evalState.jacobian[off + c]! * rv;
      }
    } else {
      const mId = evalState.rowMateIds[r]!;
      const idxInMate = seenLimitCountByMate.get(mId) ?? 0;
      seenLimitCountByMate.set(mId, idxInMate + 1);
      const mateChannels = (channelByMateId.get(mId) ?? []).filter(
        (ch) => (activeLimits[ch.key] ?? null) !== null,
      );
      const ch = mateChannels[idxInMate];
      if (ch !== undefined) {
        const bnd = activeLimits[ch.key];
        if (bnd === 'min' || bnd === 'max') {
          activeLimitRows.push({ key: ch.key, bound: bnd, rowIdx: r });
        }
      }
    }
  }

  for (let c = 0; c < cols; c += 1) {
    eqGradNorm = Math.max(eqGradNorm, Math.abs(gEq[c]!));
  }

  if (activeLimitRows.length === 0) return null;

  // If equality residual gradient is zero, check if initial pose pulls strictly inward away from a warm-started stop.
  let pullDir: Float64Array;
  if (eqGradNorm > 1e-10) {
    // Direction equality mates want to move: -g_eq
    pullDir = new Float64Array(cols);
    for (let c = 0; c < cols; c += 1) {
      pullDir[c] = -gEq[c]!;
    }
  } else {
    // Direction from current pose back toward initial pose
    pullDir = new Float64Array(cols);
    for (let idx = 0; idx < freeBodyIds.length; idx += 1) {
      const id = freeBodyIds[idx]!;
      const rel = composeSE3(invertSE3(currentPoses[id]!), initialPoses[id]!);
      const twist = logSE3(rel);
      const base = idx * 6;
      for (let k = 0; k < 6; k += 1) {
        pullDir[base + k] = twist[k]!;
      }
    }
  }

  // Solve minimum-norm active multiplier projection: (J_A J_A^T) lambda = J_A * pullDir
  // For bound 'max' (q <= max), holding requires pullDir · grad(q) > 0 (lambda >= 0); release if lambda < -1e-9.
  // For bound 'min' (q >= min), holding requires pullDir · grad(q) < 0 (lambda <= 0); release if lambda > +1e-9.
  const mA = activeLimitRows.length;
  const gramA = new Float64Array(mA * mA);
  const rhsA = new Float64Array(mA);

  for (let i = 0; i < mA; i += 1) {
    const offI = activeLimitRows[i]!.rowIdx * cols;
    let rhsSum = 0;
    for (let c = 0; c < cols; c += 1) {
      rhsSum += evalState.jacobian[offI + c]! * pullDir[c]!;
    }
    rhsA[i] = rhsSum;
    for (let j = i; j < mA; j += 1) {
      const offJ = activeLimitRows[j]!.rowIdx * cols;
      let dot = 0;
      for (let c = 0; c < cols; c += 1) {
        dot += evalState.jacobian[offI + c]! * evalState.jacobian[offJ + c]!;
      }
      gramA[i * mA + j] = dot + (i === j ? 1e-12 : 0);
      gramA[j * mA + i] = gramA[i * mA + j]!;
    }
  }

  const lambdas = solveDenseLinearSystem(gramA, rhsA, mA);
  if (!lambdas) return null;

  let worstKey: string | null = null;
  let worstWrongMag = 1e-9;

  for (let i = 0; i < mA; i += 1) {
    const item = activeLimitRows[i]!;
    const lam = lambdas[i]!;
    if (item.bound === 'max' && lam < -worstWrongMag) {
      worstWrongMag = -lam;
      worstKey = item.key;
    } else if (item.bound === 'min' && lam > worstWrongMag) {
      worstWrongMag = lam;
      worstKey = item.key;
    }
  }

  return worstKey;
}

interface ComponentSolveOutput {
  readonly status: MateSolveStatus;
  readonly converged: boolean;
  readonly iterations: number;
  readonly poses: Readonly<Record<string, SE3Transform>>;
  readonly unwrappedAnglesRad: Readonly<Record<string, number>>;
  readonly activeLimits: Readonly<Record<string, 'min' | 'max' | null>>;
  readonly evalState: MateResidualEvaluationV2;
  readonly jacobianRank: number;
  readonly remainingDof: number;
  readonly perBodyRemainingDof: Readonly<Record<string, number>>;
  readonly redundantMateIds: readonly string[];
  readonly conflictingMateIds: readonly string[];
  readonly minimalConflictingMateIds: readonly string[];
}

/** Solve one connected component with projected active-set KKT outer loop + diagnostics. */
function solveSingleComponent(
  initialPoses: Readonly<Record<string, SE3Transform>>,
  freeBodyIds: readonly string[],
  mates: readonly AssemblyMateConstraint[],
  initialActiveLimits: Readonly<Record<string, 'min' | 'max' | null>>,
  initialUnwrapped: Readonly<Record<string, number>>,
  lockedRigidOffsets: Readonly<Record<string, SE3Transform>>,
  linearTolMm: number,
  angularTolRad: number,
  stopLinearTolMm: number,
  stopAngularTolRad: number,
  maxIterations: number,
  initialLambda: number,
  maxActiveSetPasses: number,
  computeIis: boolean,
): ComponentSolveOutput {
  const channels: LimitChannel[] = [];
  for (const m of mates) {
    channels.push(...collectLimitChannelsForMate(m));
  }

  const activeLimits: Record<string, 'min' | 'max' | null> = {};
  for (const ch of channels) {
    activeLimits[ch.key] = initialActiveLimits[ch.key] ?? null;
  }

  const visited = new Set<string>();
  visited.add(activeSetSignature(activeLimits));

  let totalIterations = 0;
  let lastLm: ComponentLmResult | null = null;
  let workingPoses: Readonly<Record<string, SE3Transform>> = initialPoses;
  let workingUnwrapped: Readonly<Record<string, number>> = initialUnwrapped;

  for (let pass = 0; pass < maxActiveSetPasses; pass += 1) {
    const lm = runComponentLM(
      workingPoses,
      freeBodyIds,
      mates,
      activeLimits,
      workingUnwrapped,
      lockedRigidOffsets,
      linearTolMm,
      angularTolRad,
      stopLinearTolMm,
      stopAngularTolRad,
      maxIterations,
      initialLambda,
    );
    totalIterations += lm.iterations;
    lastLm = lm;
    workingPoses = lm.poses;
    workingUnwrapped = lm.unwrappedAnglesRad;

    if (channels.length === 0) {
      break;
    }

    // Step 1: Primal feasibility check on all inactive limit channels.
    let worstChannelKey: string | null = null;
    let worstBound: 'min' | 'max' | null = null;
    let worstNormViolation = 0;

    for (const ch of channels) {
      if ((activeLimits[ch.key] ?? null) !== null) {
        continue;
      }
      const val = measureLimitChannelValue(ch, lm.poses, lm.unwrappedAnglesRad);
      const tol = ch.spec.kind === 'angular' ? angularTolRad : linearTolMm;
      if (val < ch.spec.min - tol) {
        const normViol = (ch.spec.min - val) / tol;
        if (normViol > worstNormViolation) {
          worstNormViolation = normViol;
          worstChannelKey = ch.key;
          worstBound = 'min';
        }
      } else if (val > ch.spec.max + tol) {
        const normViol = (val - ch.spec.max) / tol;
        if (normViol > worstNormViolation) {
          worstNormViolation = normViol;
          worstChannelKey = ch.key;
          worstBound = 'max';
        }
      }
    }

    if (worstChannelKey !== null && worstBound !== null) {
      const nextLimits: Record<string, 'min' | 'max' | null> = {
        ...activeLimits,
        [worstChannelKey]: worstBound,
      };
      const sig = activeSetSignature(nextLimits);
      if (!visited.has(sig)) {
        visited.add(sig);
        activeLimits[worstChannelKey] = worstBound;
        continue;
      }
    }

    // Step 2: Dual feasibility (KKT multiplier sign) check on active limit channels.
    const releaseKey = findLimitToRelease(
      lm.evalState,
      channels,
      activeLimits,
      lm.poses,
      initialPoses,
      freeBodyIds,
    );
    if (releaseKey !== null) {
      const nextLimits: Record<string, 'min' | 'max' | null> = {
        ...activeLimits,
        [releaseKey]: null,
      };
      const sig = activeSetSignature(nextLimits);
      if (!visited.has(sig)) {
        visited.add(sig);
        activeLimits[releaseKey] = null;
        // Re-seed from initial poses when releasing a stale stop so free DOFs relax cleanly
        workingPoses = initialPoses;
        continue;
      }
    }

    break;
  }

  const finalLm = lastLm!;
  const diag = analyzeJacobianDiagnostics(finalLm.evalState, freeBodyIds, finalLm.converged);

  const conflictingMateIds: string[] = [];
  if (!finalLm.converged) {
    for (const err of finalLm.evalState.perMateErrors) {
      if (err.linearErrorMm > linearTolMm || err.angularErrorRad > angularTolRad) {
        conflictingMateIds.push(err.mateId);
      }
    }
  }

  let status: MateSolveStatus;
  if (finalLm.converged) {
    status = 'converged';
  } else if (
    finalLm.stalled ||
    freeBodyIds.length === 0 ||
    finalLm.evalState.rows > diag.jacobianRank ||
    conflictingMateIds.length > 0
  ) {
    status = 'conflicting';
  } else {
    status = 'max_iterations';
  }

  // Deterministic Irreducible Inconsistent Subsystem (IIS) deletion filter when conflicting.
  const minimalConflictingMateIds: string[] = [];
  if (status === 'conflicting' && computeIis && mates.length > 0) {
    const errorSet = new Set(conflictingMateIds);
    // Order candidates so zero-residual mates are pruned first, then conflicting mates.
    let currentSubset: AssemblyMateConstraint[] = [...mates];
    if (currentSubset.length > 40) {
      // Bound worst-case IIS pruning on very large components to mates with non-zero residual
      const filtered = currentSubset.filter((m) => errorSet.has(m.id));
      if (filtered.length > 0) {
        currentSubset = filtered;
      }
    }

    const trialOrder = [
      ...currentSubset.filter((m) => !errorSet.has(m.id)),
      ...currentSubset.filter((m) => errorSet.has(m.id)),
    ];

    for (const candidate of trialOrder) {
      if (currentSubset.length <= 1) break;
      const withoutCandidate = currentSubset.filter((m) => m.id !== candidate.id);
      const testRes = solveSingleComponent(
        initialPoses,
        freeBodyIds,
        withoutCandidate,
        {},
        initialUnwrapped,
        lockedRigidOffsets,
        linearTolMm,
        angularTolRad,
        stopLinearTolMm,
        stopAngularTolRad,
        Math.min(maxIterations, 60),
        initialLambda,
        Math.min(maxActiveSetPasses, 8),
        false,
      );
      if (!testRes.converged) {
        currentSubset = withoutCandidate;
      }
    }

    for (const m of currentSubset) {
      minimalConflictingMateIds.push(m.id);
    }
  }

  return {
    status,
    converged: finalLm.converged,
    iterations: totalIterations,
    poses: finalLm.poses,
    unwrappedAnglesRad: finalLm.unwrappedAnglesRad,
    activeLimits,
    evalState: finalLm.evalState,
    jacobianRank: diag.jacobianRank,
    remainingDof: diag.remainingDof,
    perBodyRemainingDof: diag.perBodyRemainingDof,
    redundantMateIds: diag.redundantMateIds,
    conflictingMateIds,
    minimalConflictingMateIds,
  };
}

/**
 * Full 19-Mate Active-Set `SE(3)` Lie-Algebra Assembly Solver (`A-01`, `A-02`, `G-07`).
 *
 * Decomposes non-grounded bodies into independent undirected connected components, solves each
 * component via projected active-set KKT + damped Levenberg-Marquardt (with sparse symmetric
 * `LDL^T` for `n_cols >= 24`), preserves multi-turn unwrapped angles in `warmStartState`, and
 * emits exact dimensionless-scaled QR/SVD diagnostics (`redundantMateIds`, IIS
 * `minimalConflictingMateIds`, `perBodyRemainingDof`).
 */
export function solveAssemblyMatesV2(
  bodies: readonly RigidBodyInput[],
  mates: readonly AssemblyMateConstraint[],
  options: MateSolverV2Options = {},
): MateSolveResultV2 {
  if (bodies.length === 0) {
    throw new AssemblyMathError('INVALID_MATE_INPUT', 'At least one rigid body is required.');
  }

  const linearTolMm = options.linearTolMm ?? 1e-6;
  const angularTolRad = options.angularTolRad ?? 1e-6;
  const maxIterations = options.maxIterations ?? 100;
  const initialLambda = options.initialLambda ?? 1e-4;
  const maxActiveSetPasses = options.maxActiveSetPasses ?? 16;
  const internalStop = options.internalStopTol ?? Math.min(linearTolMm, angularTolRad) * 1e-2;
  const stopLinearTolMm = Math.min(linearTolMm, internalStop);
  const stopAngularTolRad = Math.min(angularTolRad, internalStop);

  const initialPoses: Record<string, SE3Transform> = {};
  const groundedSet = new Set<string>();
  const allFreeBodyIds: string[] = [];

  for (const body of bodies) {
    if (initialPoses[body.id] !== undefined) {
      throw new AssemblyMathError('INVALID_MATE_INPUT', `Duplicate body id "${body.id}".`);
    }
    const seededPose =
      !body.grounded && options.warmStartState?.poses[body.id] !== undefined
        ? options.warmStartState.poses[body.id]!
        : body.initialPose;
    initialPoses[body.id] = cloneSE3(seededPose);
    if (body.grounded) {
      groundedSet.add(body.id);
    } else {
      allFreeBodyIds.push(body.id);
    }
  }

  const activeMates = mates.filter((m) => m.suppressed !== true);
  const seenMateIds = new Set<string>();
  const lockedRigidOffsets: Record<string, SE3Transform> = {};

  for (const mate of activeMates) {
    validateAssemblyMateConstraint(mate);
    if (seenMateIds.has(mate.id)) {
      throw new AssemblyMathError('INVALID_MATE_INPUT', `Duplicate mate id "${mate.id}".`);
    }
    seenMateIds.add(mate.id);
    if (initialPoses[mate.a.bodyId] === undefined) {
      throw new AssemblyMathError(
        'INVALID_MATE_INPUT',
        `Mate "${mate.id}" references unknown body "${mate.a.bodyId}".`,
      );
    }
    if (initialPoses[mate.b.bodyId] === undefined) {
      throw new AssemblyMathError(
        'INVALID_MATE_INPUT',
        `Mate "${mate.id}" references unknown body "${mate.b.bodyId}".`,
      );
    }
    if (mate.carrierBodyId !== undefined && initialPoses[mate.carrierBodyId] === undefined) {
      throw new AssemblyMathError(
        'INVALID_MATE_INPUT',
        `Mate "${mate.id}" references unknown carrier body "${mate.carrierBodyId}".`,
      );
    }
    if (mate.kind === 'rigid' && mate.lockCurrentOffset === true && mate.rigidOffset === undefined) {
      lockedRigidOffsets[mate.id] = captureLockedRigidOffset(mate, initialPoses);
    }
  }

  // Build undirected connected components over FREE bodies (grounded bodies never bridge components).
  const adj = new Map<string, Set<string>>();
  for (const freeId of allFreeBodyIds) {
    adj.set(freeId, new Set<string>());
  }

  const mateFreeBodies = new Map<string, string[]>();
  const groundOnlyMates: AssemblyMateConstraint[] = [];

  for (const mate of activeMates) {
    const refs: string[] = [];
    if (!groundedSet.has(mate.a.bodyId)) refs.push(mate.a.bodyId);
    if (!groundedSet.has(mate.b.bodyId) && !refs.includes(mate.b.bodyId)) refs.push(mate.b.bodyId);
    if (
      mate.carrierBodyId !== undefined &&
      !groundedSet.has(mate.carrierBodyId) &&
      !refs.includes(mate.carrierBodyId)
    ) {
      refs.push(mate.carrierBodyId);
    }
    mateFreeBodies.set(mate.id, refs);
    if (refs.length === 0) {
      groundOnlyMates.push(mate);
    } else {
      for (let i = 0; i < refs.length; i += 1) {
        for (let j = i + 1; j < refs.length; j += 1) {
          adj.get(refs[i]!)!.add(refs[j]!);
          adj.get(refs[j]!)!.add(refs[i]!);
        }
      }
    }
  }

  const visitedBodies = new Set<string>();
  const components: { readonly freeIds: string[]; readonly mates: AssemblyMateConstraint[] }[] = [];

  for (const startId of allFreeBodyIds) {
    if (visitedBodies.has(startId)) continue;
    const compFree: string[] = [];
    const queue: string[] = [startId];
    visitedBodies.add(startId);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      compFree.push(curr);
      for (const next of adj.get(curr)!) {
        if (!visitedBodies.has(next)) {
          visitedBodies.add(next);
          queue.push(next);
        }
      }
    }
    const compSet = new Set(compFree);
    const compMates = activeMates.filter((m) => {
      const refs = mateFreeBodies.get(m.id)!;
      return refs.length > 0 && compSet.has(refs[0]!);
    });
    components.push({ freeIds: compFree, mates: compMates });
  }

  const finalPoses: Record<string, SE3Transform> = {};
  for (const [id, pose] of Object.entries(initialPoses)) {
    finalPoses[id] = cloneSE3(pose);
  }
  const perBodyRemainingDof: Record<string, number> = {};
  for (const gId of groundedSet) {
    perBodyRemainingDof[gId] = 0;
  }

  const finalUnwrapped: Record<string, number> = {
    ...(options.warmStartState?.unwrappedAnglesRad ?? {}),
  };
  const finalActiveLimits: Record<string, 'min' | 'max' | null> = {};
  const redundantMateIds: string[] = [];
  const conflictingMateIds: string[] = [];
  const minimalConflictingMateIds: string[] = [];
  const perMateErrorById = new Map<string, PerMateErrorV2>();
  const diagnostics: string[] = [];

  let totalIterations = 0;
  let totalEquations = 0;
  let totalRank = 0;
  let totalRemainingDof = 0;
  let maxLinearResidualMm = 0;
  let maxAngularResidualRad = 0;
  let anyConflicting = false;
  let anyMaxIterations = false;

  // Solve each connected component independently.
  for (const comp of components) {
    const out = solveSingleComponent(
      initialPoses,
      comp.freeIds,
      comp.mates,
      options.warmStartState?.activeLimits ?? {},
      finalUnwrapped,
      lockedRigidOffsets,
      linearTolMm,
      angularTolRad,
      stopLinearTolMm,
      stopAngularTolRad,
      maxIterations,
      initialLambda,
      maxActiveSetPasses,
      true,
    );

    for (const id of comp.freeIds) {
      finalPoses[id] = cloneSE3(out.poses[id]!);
      perBodyRemainingDof[id] = out.perBodyRemainingDof[id] ?? 0;
    }
    Object.assign(finalUnwrapped, out.unwrappedAnglesRad);
    Object.assign(finalActiveLimits, out.activeLimits);

    totalIterations += out.iterations;
    totalEquations += out.evalState.rows;
    totalRank += out.jacobianRank;
    totalRemainingDof += out.remainingDof;
    maxLinearResidualMm = Math.max(maxLinearResidualMm, out.evalState.maxLinearResidualMm);
    maxAngularResidualRad = Math.max(maxAngularResidualRad, out.evalState.maxAngularResidualRad);

    for (const err of out.evalState.perMateErrors) {
      perMateErrorById.set(err.mateId, err);
    }
    redundantMateIds.push(...out.redundantMateIds);
    conflictingMateIds.push(...out.conflictingMateIds);
    minimalConflictingMateIds.push(...out.minimalConflictingMateIds);

    if (out.status === 'conflicting') {
      anyConflicting = true;
    } else if (out.status === 'max_iterations') {
      anyMaxIterations = true;
    }
  }

  // Evaluate ground-only mates (0 free bodies).
  if (groundOnlyMates.length > 0) {
    const gUnwrappedOut: Record<string, number> = {};
    const gEval = evaluateMateSystemV2(finalPoses, [], groundOnlyMates, {
      unwrappedAnglesRad: finalUnwrapped,
      lockedRigidOffsets,
      outUnwrappedAnglesRad: gUnwrappedOut,
    });
    Object.assign(finalUnwrapped, gUnwrappedOut);
    totalEquations += gEval.rows;
    maxLinearResidualMm = Math.max(maxLinearResidualMm, gEval.maxLinearResidualMm);
    maxAngularResidualRad = Math.max(maxAngularResidualRad, gEval.maxAngularResidualRad);
    for (const err of gEval.perMateErrors) {
      perMateErrorById.set(err.mateId, err);
      if (err.linearErrorMm > linearTolMm || err.angularErrorRad > angularTolRad) {
        anyConflicting = true;
        conflictingMateIds.push(err.mateId);
        minimalConflictingMateIds.push(err.mateId);
      } else {
        redundantMateIds.push(err.mateId);
      }
    }
  }

  // Restore original mate ordering for perMateErrors.
  const perMateErrors: PerMateErrorV2[] = [];
  for (const mate of activeMates) {
    const err = perMateErrorById.get(mate.id);
    if (err !== undefined) {
      perMateErrors.push(err);
    }
  }

  const converged = !anyConflicting && !anyMaxIterations;
  let status: MateSolveStatus;
  if (converged) {
    status = 'converged';
  } else if (anyConflicting) {
    status = 'conflicting';
    diagnostics.push(
      `Conflicting mate set (IIS=[${minimalConflictingMateIds.join(', ')}]): maxLinear=${maxLinearResidualMm.toExponential(3)} mm, maxAngular=${maxAngularResidualRad.toExponential(3)} rad.`,
    );
  } else {
    status = 'max_iterations';
    diagnostics.push(
      `Mate solver reached maxIterations=${String(maxIterations)} (maxLinear=${maxLinearResidualMm.toExponential(3)} mm, maxAngular=${maxAngularResidualRad.toExponential(3)} rad).`,
    );
  }

  const warmStartPoses: Record<string, SE3Transform> = {};
  for (const [id, pose] of Object.entries(finalPoses)) {
    warmStartPoses[id] = cloneSE3(pose);
  }
  const warmStartState: MateSolverWarmStartState = {
    poses: warmStartPoses,
    unwrappedAnglesRad: finalUnwrapped,
    activeLimits: finalActiveLimits,
  };

  return {
    status,
    converged,
    iterations: totalIterations,
    maxLinearResidualMm,
    maxAngularResidualRad,
    totalEquations,
    jacobianRank: totalRank,
    remainingDof: totalRemainingDof,
    redundantConstraintCount: Math.max(0, totalEquations - totalRank),
    conflictingMateIds,
    minimalConflictingMateIds,
    redundantMateIds,
    perBodyRemainingDof,
    activeLimits: finalActiveLimits,
    poses: finalPoses,
    perMateErrors,
    diagnostics,
    warmStartState,
  };
}
