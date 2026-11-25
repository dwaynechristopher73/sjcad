/**
 * Core Rigid Mate Residuals, Exact Right-Perturbation `SE(3)` Jacobians, and
 * Pure-TypeScript Damped Levenberg-Marquardt Rigid-Chain Solver (`A-02` Foundation).
 *
 * Supports all 10 core rigid mates:
 * `coincident`, `concentric`, `distance`, `angle`, `parallel`, `perpendicular`,
 * `revolute`, `slider`, `cylindrical`, and `rigid`.
 *
 * Converges multi-part chains and closed kinematic loops to `<= 1e-6 mm` linear
 * and `<= 1e-6 rad` angular residual (`A-02` horology target), and diagnoses
 * conflicting/over-constrained mates structurally via SVD rank analysis without
 * silently producing `NaN`.
 */

import type { Vec3 } from '@sjcad/kernel';
import {
  AssemblyMathError,
  cloneSE3,
  composeSE3,
  expSE3,
  identityMat3,
  leftJacobianInverseSO3,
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

export type CoreMateKind =
  | 'coincident'
  | 'concentric'
  | 'distance'
  | 'angle'
  | 'parallel'
  | 'perpendicular'
  | 'revolute'
  | 'slider'
  | 'cylindrical'
  | 'rigid';

export type MateAxisAlignment = 'aligned' | 'anti_aligned';

/** Local rigid coordinate frame attached to a body (canonical mm, unit axes). */
export interface MateLocalFrame {
  readonly bodyId: string;
  readonly origin: Vec3;
  /** Primary local axis / face normal (normalized automatically if non-unit). */
  readonly axis: Vec3;
  /** Optional local X reference orthogonal to `axis` (auto-completed if omitted). */
  readonly xAxis?: Vec3;
}

export interface CoreMateConstraint {
  readonly id: string;
  readonly kind: CoreMateKind;
  readonly a: MateLocalFrame;
  readonly b: MateLocalFrame;
  readonly alignment?: MateAxisAlignment;
  /** Target distance in mm (used by `'distance'`). */
  readonly distanceMm?: number;
  /** Distance interpretation (`'planar'` signed normal distance or `'point-to-point'`). */
  readonly distanceMode?: 'planar' | 'point-to-point';
  /** Whether `'distance'` in `'planar'` mode also constrains normals parallel (default `false`). */
  readonly alignNormals?: boolean;
  /** Target angle in radians in `[0, pi]` (used by `'angle'`). */
  readonly angleRad?: number;
  /** Optional relative rigid offset `T_offset` from frame A to frame B (used by `'rigid'`). */
  readonly rigidOffset?: SE3Transform;
}

export interface RigidBodyInput {
  readonly id: string;
  readonly grounded: boolean;
  readonly initialPose: SE3Transform;
}

export interface MateResidualEvaluation {
  readonly rows: number;
  readonly cols: number;
  /** Stacked residual vector (linear entries in mm, angular entries in rad). */
  readonly residuals: Float64Array;
  /** Row-major Jacobian matrix (`rows x cols`) w.r.t. right-perturbed free body twists. */
  readonly jacobian: Float64Array;
  /** Per-row unit classification (`'linear'` mm or `'angular'` rad). */
  readonly rowUnits: readonly ('linear' | 'angular')[];
  readonly perMateErrors: readonly {
    readonly mateId: string;
    readonly kind: CoreMateKind;
    readonly linearErrorMm: number;
    readonly angularErrorRad: number;
  }[];
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
}

export type MateSolveStatus = 'converged' | 'conflicting' | 'max_iterations';

export interface MateSolverOptions {
  readonly linearTolMm?: number;
  readonly angularTolRad?: number;
  readonly maxIterations?: number;
  readonly initialLambda?: number;
}

export interface MateSolveResult {
  readonly status: MateSolveStatus;
  readonly converged: boolean;
  readonly iterations: number;
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
  readonly totalEquations: number;
  readonly jacobianRank: number;
  readonly remainingDof: number;
  readonly redundantConstraintCount: number;
  readonly conflictingMateIds: readonly string[];
  readonly poses: Readonly<Record<string, SE3Transform>>;
  readonly perMateErrors: MateResidualEvaluation['perMateErrors'];
  readonly diagnostics: readonly string[];
}

interface NormalizedFrame {
  readonly bodyId: string;
  readonly origin: Vec3;
  readonly u: Vec3; // primary axis (local Z)
  readonly x: Vec3; // tangent X
  readonly y: Vec3; // tangent Y = u x x
  readonly localRotation: Float64Array; // columns [x, y, u]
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
  // Columns are [x, y, u] -> right-handed basis since u x x = y => x x y = u.
  const localRotation = new Float64Array([
    xCand[0], y[0], u[0],
    xCand[1], y[1], u[1],
    xCand[2], y[2], u[2],
  ]);
  return {
    bodyId: frame.bodyId,
    origin: frame.origin,
    u,
    x: xCand,
    y,
    localRotation,
  };
}

function defaultPerpAxis(u: Vec3): Vec3 {
  const ref: Vec3 = Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const c = cross3(u, ref);
  const len = norm3(c);
  return [c[0] / len, c[1] / len, c[2] / len];
}

/**
 * Helper: accumulate derivative of a world point `q_W = R * q_L + t` dotted with a
 * fixed/world vector `w` (`delta(q_W) · w`) into body's 6-column right-perturbation slot.
 *
 * Since `delta(q_W) = R (delta_omega x q_L) + R delta_v`:
 *   `delta(q_W) · w = (q_L x (R^T w)) · delta_omega + (R^T w) · delta_v`
 */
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

/**
 * Helper: accumulate derivative of a world vector `d_W = R * d_L` dotted with `w`
 * (`delta(d_W) · w = (d_L x (R^T w)) · delta_omega`) into body's rotational 3-column slot.
 */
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

function mateRowCount(mate: CoreMateConstraint): number {
  switch (mate.kind) {
    case 'coincident':
      return 3;
    case 'concentric':
    case 'cylindrical':
      return 4;
    case 'revolute':
    case 'slider':
      return 5;
    case 'rigid':
      return 6;
    case 'parallel':
      return 2;
    case 'perpendicular':
      return 1;
    case 'angle': {
      const a = mate.angleRad ?? 0;
      return a < 1e-9 || Math.abs(a - Math.PI) < 1e-9 ? 2 : 1;
    }
    case 'distance': {
      const mode = mate.distanceMode ?? 'planar';
      return mode === 'planar' && mate.alignNormals === true ? 3 : 1;
    }
  }
}

/**
 * Evaluate exact residuals and right-perturbation analytic Jacobians for a list of
 * rigid mates with respect to the ordered `freeBodyIds` twist columns.
 */
export function evaluateMateSystem(
  posesById: Readonly<Record<string, SE3Transform>>,
  freeBodyIds: readonly string[],
  mates: readonly CoreMateConstraint[],
): MateResidualEvaluation {
  const freeIndex = new Map<string, number>();
  for (let i = 0; i < freeBodyIds.length; i++) {
    freeIndex.set(freeBodyIds[i]!, i * 6);
  }

  let totalRows = 0;
  for (const mate of mates) {
    totalRows += mateRowCount(mate);
  }
  const cols = freeBodyIds.length * 6;
  const residuals = new Float64Array(totalRows);
  const jacobian = new Float64Array(totalRows * cols);
  const rowUnits: ('linear' | 'angular')[] = [];
  const perMateErrors: {
    readonly mateId: string;
    readonly kind: CoreMateKind;
    readonly linearErrorMm: number;
    readonly angularErrorRad: number;
  }[] = [];

  let maxLinearResidualMm = 0;
  let maxAngularResidualRad = 0;
  let row = 0;

  for (const mate of mates) {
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
      // Hemisphere-safe minimal 2-equation residual:
      //   f1 = (s * ub · xa) / g,   f2 = (s * ub · ya) / g,   g = sqrt(0.5*(1 + c))
      // where c = s * (ua · ub). Its norm is 2*sin(theta/2), strictly monotone on [0, pi),
      // eliminating the false 180° local minimum of sin(theta) while keeping exact rank 2.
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

      residuals[row] = r1;
      rowUnits.push('angular');
      const off1 = row * cols;
      if (colB !== undefined) addVecDotGrad(jacobian, off1, colB, poseB, fb.u, xa, signOverride * invG);
      if (colA !== undefined) addVecDotGrad(jacobian, off1, colA, poseA, fa.x, ub, signOverride * invG);
      if (!clamped) {
        const dcScale = -r1 / (4 * g2);
        if (colB !== undefined) addVecDotGrad(jacobian, off1, colB, poseB, fb.u, ua, signOverride * dcScale);
        if (colA !== undefined) addVecDotGrad(jacobian, off1, colA, poseA, fa.u, ub, signOverride * dcScale);
      }
      row += 1;

      residuals[row] = r2;
      rowUnits.push('angular');
      const off2 = row * cols;
      if (colB !== undefined) addVecDotGrad(jacobian, off2, colB, poseB, fb.u, ya, signOverride * invG);
      if (colA !== undefined) addVecDotGrad(jacobian, off2, colA, poseA, fa.y, ub, signOverride * invG);
      if (!clamped) {
        const dcScale = -r2 / (4 * g2);
        if (colB !== undefined) addVecDotGrad(jacobian, off2, colB, poseB, fb.u, ua, signOverride * dcScale);
        if (colA !== undefined) addVecDotGrad(jacobian, off2, colA, poseA, fa.u, ub, signOverride * dcScale);
      }
      row += 1;

      return Math.acos(cosAng);
    };

    const emitLinearAxisDotRow = (axisLocalA: Vec3, axisWorldA: Vec3, offsetMm = 0): number => {
      const val = dot3(diff, axisWorldA) - offsetMm;
      residuals[row] = val;
      rowUnits.push('linear');
      const off = row * cols;
      if (colB !== undefined) addPointDotGrad(jacobian, off, colB, poseB, fb.origin, axisWorldA, 1);
      if (colA !== undefined) {
        addPointDotGrad(jacobian, off, colA, poseA, fa.origin, axisWorldA, -1);
        addVecDotGrad(jacobian, off, colA, poseA, axisLocalA, diff, 1);
      }
      row += 1;
      return Math.abs(val);
    };

    let mateLinErr = 0;
    let mateAngErr = 0;

    switch (mate.kind) {
      case 'coincident': {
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
        // Lock roll around primary axis: xb · ya = 0
        const rRoll = dot3(xb, ya);
        residuals[row] = rRoll;
        rowUnits.push('angular');
        const offRoll = row * cols;
        if (colB !== undefined) addVecDotGrad(jacobian, offRoll, colB, poseB, fb.x, ya, 1);
        if (colA !== undefined) addVecDotGrad(jacobian, offRoll, colA, poseA, fa.y, xb, 1);
        row += 1;
        const cosRoll = Math.max(-1, Math.min(1, dot3(xa, xb)));
        mateAngErr = Math.max(angAxis, Math.acos(cosRoll));
        break;
      }
      case 'parallel': {
        mateAngErr = emitAxisAlignRows();
        break;
      }
      case 'perpendicular': {
        const val = dot3(ua, ub);
        residuals[row] = val;
        rowUnits.push('angular');
        const off = row * cols;
        if (colA !== undefined) addVecDotGrad(jacobian, off, colA, poseA, fa.u, ub, 1);
        if (colB !== undefined) addVecDotGrad(jacobian, off, colB, poseB, fb.u, ua, 1);
        row += 1;
        mateAngErr = Math.abs(Math.acos(Math.max(-1, Math.min(1, val))) - Math.PI / 2);
        break;
      }
      case 'angle': {
        const targetRad = mate.angleRad ?? 0;
        if (!Number.isFinite(targetRad) || targetRad < 0 || targetRad > Math.PI + 1e-12) {
          throw new AssemblyMathError(
            'INVALID_MATE_INPUT',
            `Angle mate "${mate.id}" angleRad (${String(targetRad)}) must be in [0, pi].`,
          );
        }
        if (targetRad < 1e-9 || Math.abs(targetRad - Math.PI) < 1e-9) {
          const sign = targetRad < 1e-9 ? 1 : -1;
          mateAngErr = emitAxisAlignRows(sign);
        } else {
          const dotVal = dot3(ua, ub);
          const val = dotVal - Math.cos(targetRad);
          residuals[row] = val;
          rowUnits.push('angular');
          const off = row * cols;
          if (colA !== undefined) addVecDotGrad(jacobian, off, colA, poseA, fa.u, ub, 1);
          if (colB !== undefined) addVecDotGrad(jacobian, off, colB, poseB, fb.u, ua, 1);
          row += 1;
          mateAngErr = Math.abs(
            Math.acos(Math.max(-1, Math.min(1, dotVal))) - targetRad,
          );
        }
        break;
      }
      case 'distance': {
        const d = mate.distanceMm ?? 0;
        if (!Number.isFinite(d)) {
          throw new AssemblyMathError(
            'INVALID_MATE_INPUT',
            `Distance mate "${mate.id}" distanceMm must be finite.`,
          );
        }
        const mode = mate.distanceMode ?? 'planar';
        if (mode === 'point-to-point') {
          if (d < 0) {
            throw new AssemblyMathError(
              'INVALID_MATE_INPUT',
              `Point-to-point distance mate "${mate.id}" requires distanceMm >= 0.`,
            );
          }
          const dist = norm3(diff);
          const val = dist - d;
          residuals[row] = val;
          rowUnits.push('linear');
          const off = row * cols;
          if (dist > 1e-12) {
            const dir: Vec3 = [diff[0] / dist, diff[1] / dist, diff[2] / dist];
            if (colB !== undefined) addPointDotGrad(jacobian, off, colB, poseB, fb.origin, dir, 1);
            if (colA !== undefined) addPointDotGrad(jacobian, off, colA, poseA, fa.origin, dir, -1);
          }
          row += 1;
          mateLinErr = Math.abs(val);
        } else {
          mateLinErr = emitLinearAxisDotRow(fa.u, ua, d);
          if (mate.alignNormals === true) {
            mateAngErr = emitAxisAlignRows();
          }
        }
        break;
      }
      case 'rigid': {
        // Target frame B attached to body A: T_targetLocalA = T_localA * T_offset
        const offsetR = mate.rigidOffset ? mate.rigidOffset.rotation : identityMat3();
        const offsetT = mate.rigidOffset ? mate.rigidOffset.translation : new Float64Array(3);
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

        // Exact SO(3) right-perturbation Jacobian:
        // d(omegaErr)/d(omega_b) = J_l^{-1}(-omegaErr) * R_localB^T
        // d(omegaErr)/d(omega_a) = -J_l^{-1}(omegaErr) * R_Aoff^T
        const jlInvPos = leftJacobianInverseSO3(omegaErr);
        const jlInvNeg = leftJacobianInverseSO3([-omegaErr[0], -omegaErr[1], -omegaErr[2]]);
        const jRotB = mulMat3(jlInvNeg, transposeMat3(fb.localRotation));
        const jRotA = mulMat3(jlInvPos, transposeMat3(rAoff));

        for (let k = 0; k < 3; k++) {
          residuals[row] = omegaErr[k]!;
          rowUnits.push('angular');
          const off = row * cols;
          if (colB !== undefined) {
            jacobian[off + colB] = jacobian[off + colB]! + jRotB[k * 3]!;
            jacobian[off + colB + 1] = jacobian[off + colB + 1]! + jRotB[k * 3 + 1]!;
            jacobian[off + colB + 2] = jacobian[off + colB + 2]! + jRotB[k * 3 + 2]!;
          }
          if (colA !== undefined) {
            jacobian[off + colA] = jacobian[off + colA]! - jRotA[k * 3]!;
            jacobian[off + colA + 1] = jacobian[off + colA + 1]! - jRotA[k * 3 + 1]!;
            jacobian[off + colA + 2] = jacobian[off + colA + 2]! - jRotA[k * 3 + 2]!;
          }
          row += 1;
        }
        mateAngErr = norm3(omegaErr);

        // Linear position residual: r_lin = ob - pTargetWorld (3 world components in mm).
        const pTargetWorld = transformPointSE3(poseA, pTargetLocalA);
        const linDiff = sub3(ob, pTargetWorld);
        const worldAxes: readonly Vec3[] = [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ];
        for (let k = 0; k < 3; k++) {
          residuals[row] = linDiff[k]!;
          rowUnits.push('linear');
          const off = row * cols;
          const axis = worldAxes[k]!;
          if (colB !== undefined) addPointDotGrad(jacobian, off, colB, poseB, fb.origin, axis, 1);
          if (colA !== undefined) addPointDotGrad(jacobian, off, colA, poseA, pTargetLocalA, axis, -1);
          row += 1;
        }
        mateLinErr = norm3(linDiff);
        break;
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

  return {
    rows: totalRows,
    cols,
    residuals,
    jacobian,
    rowUnits,
    perMateErrors,
    maxLinearResidualMm,
    maxAngularResidualRad,
  };
}

/** Solve symmetric positive-definite linear system `A x = b` (`n x n`) via Cholesky with Gaussian pivot fallback. */
function solveLinearSystem(a: Float64Array, b: Float64Array, n: number): Float64Array | null {
  if (n === 0) return new Float64Array(0);
  // Try Cholesky first for speed & precision.
  const l = new Float64Array(n * n);
  let choleskyOk = true;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = a[i * n + j]!;
      for (let k = 0; k < j; k++) {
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
    for (let i = 0; i < n; i++) {
      let sum = b[i]!;
      for (let k = 0; k < i; k++) sum -= l[i * n + k]! * y[k]!;
      y[i] = sum / l[i * n + i]!;
    }
    const x = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let sum = y[i]!;
      for (let k = i + 1; k < n; k++) sum -= l[k * n + i]! * x[k]!;
      x[i] = sum / l[i * n + i]!;
    }
    return x;
  }

  // Fallback: Gaussian elimination with partial pivoting.
  const m = new Float64Array(a);
  const rhs = new Float64Array(b);
  for (let k = 0; k < n; k++) {
    let pivotRow = k;
    let pivotVal = Math.abs(m[k * n + k]!);
    for (let i = k + 1; i < n; i++) {
      const v = Math.abs(m[i * n + k]!);
      if (v > pivotVal) {
        pivotVal = v;
        pivotRow = i;
      }
    }
    if (pivotVal <= 1e-18) return null;
    if (pivotRow !== k) {
      for (let j = k; j < n; j++) {
        const tmp = m[k * n + j]!;
        m[k * n + j] = m[pivotRow * n + j]!;
        m[pivotRow * n + j] = tmp;
      }
      const tmpB = rhs[k]!;
      rhs[k] = rhs[pivotRow]!;
      rhs[pivotRow] = tmpB;
    }
    const diag = m[k * n + k]!;
    for (let i = k + 1; i < n; i++) {
      const factor = m[i * n + k]! / diag;
      for (let j = k + 1; j < n; j++) {
        m[i * n + j] = m[i * n + j]! - factor * m[k * n + j]!;
      }
      rhs[i] = rhs[i]! - factor * rhs[k]!;
    }
  }
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let sum = rhs[i]!;
    for (let j = i + 1; j < n; j++) sum -= m[i * n + j]! * x[j]!;
    x[i] = sum / m[i * n + i]!;
  }
  return x;
}

/**
 * Estimate numerical rank of `J` (`rows x cols`) via cyclic Jacobi eigenvalues of
 * the smaller Gram matrix (`J^T J` or `J J^T`).
 */
function computeJacobianRank(jac: Float64Array, rows: number, cols: number): number {
  const n = Math.min(rows, cols);
  if (n === 0) return 0;

  const gram = new Float64Array(n * n);
  if (rows <= cols) {
    // G = J * J^T (rows x rows)
    for (let i = 0; i < rows; i++) {
      for (let j = i; j < rows; j++) {
        let sum = 0;
        for (let k = 0; k < cols; k++) {
          sum += jac[i * cols + k]! * jac[j * cols + k]!;
        }
        gram[i * n + j] = sum;
        gram[j * n + i] = sum;
      }
    }
  } else {
    // G = J^T * J (cols x cols)
    for (let i = 0; i < cols; i++) {
      for (let j = i; j < cols; j++) {
        let sum = 0;
        for (let k = 0; k < rows; k++) {
          sum += jac[k * cols + i]! * jac[k * cols + j]!;
        }
        gram[i * n + j] = sum;
        gram[j * n + i] = sum;
      }
    }
  }

  // Symmetric Jacobi eigenvalue sweeps on Gram matrix.
  for (let sweep = 0; sweep < 50; sweep++) {
    let maxOff = 0;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = gram[p * n + q]!;
        if (Math.abs(apq) > maxOff) maxOff = Math.abs(apq);
        if (Math.abs(apq) <= 1e-15) continue;
        const app = gram[p * n + p]!;
        const aqq = gram[q * n + q]!;
        const tau = (aqq - app) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        gram[p * n + p] = app - t * apq;
        gram[q * n + q] = aqq + t * apq;
        gram[p * n + q] = 0;
        gram[q * n + p] = 0;

        for (let r = 0; r < n; r++) {
          if (r === p || r === q) continue;
          const arp = gram[r * n + p]!;
          const arq = gram[r * n + q]!;
          const nrp = c * arp - s * arq;
          const nrq = s * arp + c * arq;
          gram[r * n + p] = nrp;
          gram[p * n + r] = nrp;
          gram[r * n + q] = nrq;
          gram[q * n + r] = nrq;
        }
      }
    }
    if (maxOff <= 1e-14) break;
  }

  let maxEig = 0;
  for (let i = 0; i < n; i++) {
    const ev = Math.max(0, gram[i * n + i]!);
    if (ev > maxEig) maxEig = ev;
  }
  if (maxEig <= 1e-18) return 0;

  const sigmaMax = Math.sqrt(maxEig);
  const tol = Math.max(rows, cols) * 1e-9 * sigmaMax;
  const tolSq = tol * tol;
  let rank = 0;
  for (let i = 0; i < n; i++) {
    if (gram[i * n + i]! > tolSq) {
      rank += 1;
    }
  }
  return rank;
}

/**
 * Pure-TS damped Levenberg-Marquardt rigid-body `SE(3)` mate solver (`A-02` Foundation).
 *
 * Updates free bodies strictly on the `SE(3)` manifold via right-multiplicative
 * exponential updates `T_i <- T_i * expSE3(delta_xi_i)`, enforces `<= 1e-6 mm`
 * linear and `<= 1e-6 rad` angular tolerances by default, and returns structured
 * `'conflicting'` diagnostics when mates are geometrically inconsistent.
 */
export function solveAssemblyMates(
  bodies: readonly RigidBodyInput[],
  mates: readonly CoreMateConstraint[],
  options: MateSolverOptions = {},
): MateSolveResult {
  if (bodies.length === 0) {
    throw new AssemblyMathError('INVALID_MATE_INPUT', 'At least one rigid body is required.');
  }

  const linearTolMm = options.linearTolMm ?? 1e-6;
  const angularTolRad = options.angularTolRad ?? 1e-6;
  const maxIterations = options.maxIterations ?? 100;
  let lambda = options.initialLambda ?? 1e-4;

  const poses: Record<string, SE3Transform> = {};
  const freeBodyIds: string[] = [];
  for (const body of bodies) {
    if (poses[body.id] !== undefined) {
      throw new AssemblyMathError('INVALID_MATE_INPUT', `Duplicate body id "${body.id}".`);
    }
    poses[body.id] = cloneSE3(body.initialPose);
    if (!body.grounded) {
      freeBodyIds.push(body.id);
    }
  }

  const nCols = freeBodyIds.length * 6;
  let evalState = evaluateMateSystem(poses, freeBodyIds, mates);

  const costOf = (r: Float64Array): number => {
    let sum = 0;
    for (let i = 0; i < r.length; i++) sum += r[i]! * r[i]!;
    return 0.5 * sum;
  };

  let currentCost = costOf(evalState.residuals);
  let iterations = 0;
  let stalledSteps = 0;

  while (iterations < maxIterations) {
    if (
      evalState.maxLinearResidualMm <= linearTolMm &&
      evalState.maxAngularResidualRad <= angularTolRad
    ) {
      break;
    }
    if (nCols === 0 || evalState.rows === 0) {
      break;
    }

    // Build normal equations: H = J^T J, g = J^T r
    const rows = evalState.rows;
    const j = evalState.jacobian;
    const r = evalState.residuals;
    const h = new Float64Array(nCols * nCols);
    const g = new Float64Array(nCols);

    for (let rowIdx = 0; rowIdx < rows; rowIdx++) {
      const rowOff = rowIdx * nCols;
      const ri = r[rowIdx]!;
      for (let a = 0; a < nCols; a++) {
        const ja = j[rowOff + a]!;
        if (ja === 0) continue;
        g[a] = g[a]! + ja * ri;
        for (let b = a; b < nCols; b++) {
          h[a * nCols + b] = h[a * nCols + b]! + ja * j[rowOff + b]!;
        }
      }
    }
    for (let a = 0; a < nCols; a++) {
      for (let b = a + 1; b < nCols; b++) {
        h[b * nCols + a] = h[a * nCols + b]!;
      }
    }

    let gradInf = 0;
    for (let a = 0; a < nCols; a++) {
      gradInf = Math.max(gradInf, Math.abs(g[a]!));
    }
    if (gradInf <= 1e-13) {
      // Stationary point with non-zero residual -> conflicting mates.
      stalledSteps += 1;
      if (stalledSteps >= 2) break;
    }

    let accepted = false;
    for (let trial = 0; trial < 12; trial++) {
      const damped = new Float64Array(h);
      const negG = new Float64Array(nCols);
      for (let a = 0; a < nCols; a++) {
        const diag = h[a * nCols + a]!;
        damped[a * nCols + a] = diag + lambda * Math.max(1, diag) + 1e-12;
        negG[a] = -g[a]!;
      }

      const step = solveLinearSystem(damped, negG, nCols);
      if (!step) {
        lambda = Math.min(1e10, lambda * 10);
        continue;
      }

      let stepNorm = 0;
      for (let a = 0; a < nCols; a++) stepNorm += step[a]! * step[a]!;
      stepNorm = Math.sqrt(stepNorm);
      if (!Number.isFinite(stepNorm)) {
        lambda = Math.min(1e10, lambda * 10);
        continue;
      }

      // Clamp overly large single-iteration steps to stay in local SE(3) chart.
      const maxStep = 100.0;
      const scale = stepNorm > maxStep ? maxStep / stepNorm : 1.0;

      const candidatePoses: Record<string, SE3Transform> = { ...poses };
      for (let idx = 0; idx < freeBodyIds.length; idx++) {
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

      const candEval = evaluateMateSystem(candidatePoses, freeBodyIds, mates);
      const candCost = costOf(candEval.residuals);

      if (candCost < currentCost - 1e-18 || (candCost <= currentCost && stepNorm < 1e-12)) {
        for (const id of freeBodyIds) {
          poses[id] = candidatePoses[id]!;
        }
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
  const jacobianRank = computeJacobianRank(evalState.jacobian, evalState.rows, evalState.cols);
  const remainingDof = Math.max(0, nCols - jacobianRank);
  const redundantConstraintCount = Math.max(0, evalState.rows - jacobianRank);

  const conflictingMateIds: string[] = [];
  const diagnostics: string[] = [];
  if (!converged) {
    for (const err of evalState.perMateErrors) {
      if (err.linearErrorMm > linearTolMm || err.angularErrorRad > angularTolRad) {
        conflictingMateIds.push(err.mateId);
      }
    }
  }

  let status: MateSolveStatus;
  if (converged) {
    status = 'converged';
  } else if (stalledSteps >= 2 || nCols === 0 || evalState.rows > jacobianRank) {
    status = 'conflicting';
    diagnostics.push(
      `Conflicting or over-constrained mate set (${conflictingMateIds.join(', ')}): maxLinear=${evalState.maxLinearResidualMm.toExponential(3)} mm, maxAngular=${evalState.maxAngularResidualRad.toExponential(3)} rad.`,
    );
  } else {
    status = 'max_iterations';
    diagnostics.push(
      `Mate solver reached maxIterations=${maxIterations} without converging (maxLinear=${evalState.maxLinearResidualMm.toExponential(3)} mm, maxAngular=${evalState.maxAngularResidualRad.toExponential(3)} rad).`,
    );
  }

  return {
    status,
    converged,
    iterations,
    maxLinearResidualMm: evalState.maxLinearResidualMm,
    maxAngularResidualRad: evalState.maxAngularResidualRad,
    totalEquations: evalState.rows,
    jacobianRank,
    remainingDof,
    redundantConstraintCount,
    conflictingMateIds,
    poses,
    perMateErrors: evalState.perMateErrors,
    diagnostics,
  };
}
