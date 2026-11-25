/**
 * Pure TypeScript Rigid-Body `SO(3)` / `SE(3)` Lie Algebra Engine.
 *
 * Implements double-precision `Float64Array` Rodrigues exponential/logarithm
 * (`expSO3`, `logSO3`) with Taylor expansions near `theta -> 0` and exact
 * rank-1 extraction near `theta -> pi`, exact `SE(3)` exponential/logarithm
 * (`expSE3`, `logSE3`) via singularity-free closed-form left Jacobian `J_l`
 * and `J_l^{-1}`, rigid composition/inversion/point/vector transforms, and a
 * right-perturbation numeric-vs-analytic Jacobian verifier.
 *
 * Twist convention: `twist6 = [wx, wy, wz, vx, vy, vz]` (rotation `omega` in
 * radians first, translation `v` in canonical mm second).
 */

import type { Vec3 } from '@sjcad/kernel';

export type Mat3Array = Float64Array; // length 9, row-major
export type Vec3Array = Float64Array; // length 3
export type Twist6 = readonly [
  wx: number,
  wy: number,
  wz: number,
  vx: number,
  vy: number,
  vz: number,
];

/** Immutable-convention rigid-body `SE(3)` pose (row-major 3x3 rotation + translation in mm). */
export interface SE3Transform {
  readonly rotation: Float64Array;
  readonly translation: Float64Array;
}

export type AssemblyMathErrorCode =
  | 'INVALID_SE3_INPUT'
  | 'INVALID_MATE_INPUT'
  | 'CONFLICTING_MATES';

export class AssemblyMathError extends RangeError {
  readonly code: AssemblyMathErrorCode;

  constructor(code: AssemblyMathErrorCode, message: string) {
    super(message);
    this.name = 'AssemblyMathError';
    this.code = code;
  }
}

export interface JacobianVerificationResult {
  readonly maxAbsError: number;
  readonly maxRelError: number;
  readonly worstRow: number;
  readonly worstCol: number;
  readonly passed: boolean;
}

const SMALL_ANGLE = 1e-6;
const NEAR_PI = Math.PI - 1e-5;

function assertFiniteArray(arr: ArrayLike<number>, expectedLen: number, label: string): void {
  if (arr.length !== expectedLen) {
    throw new AssemblyMathError(
      'INVALID_SE3_INPUT',
      `${label} must have length ${expectedLen}; received ${arr.length}.`,
    );
  }
  for (let i = 0; i < expectedLen; i++) {
    if (!Number.isFinite(arr[i])) {
      throw new AssemblyMathError(
        'INVALID_SE3_INPUT',
        `${label}[${i}] is not finite (${String(arr[i])}).`,
      );
    }
  }
}

/** Return the 3x3 identity matrix (row-major `Float64Array`). */
export function identityMat3(): Float64Array {
  return new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
}

/** Return the identity `SE(3)` transform. */
export function identitySE3(): SE3Transform {
  return {
    rotation: identityMat3(),
    translation: new Float64Array(3),
  };
}

/** Construct an `SE3Transform` from a row-major 9-element rotation and 3-element translation. */
export function createSE3(
  rotation: ArrayLike<number>,
  translation: ArrayLike<number>,
): SE3Transform {
  assertFiniteArray(rotation, 9, 'rotation');
  assertFiniteArray(translation, 3, 'translation');
  return {
    rotation: Float64Array.from(rotation),
    translation: Float64Array.from(translation),
  };
}

/** Clone an `SE3Transform`. */
export function cloneSE3(t: SE3Transform): SE3Transform {
  return {
    rotation: new Float64Array(t.rotation),
    translation: new Float64Array(t.translation),
  };
}

/** 3x3 skew-symmetric matrix `[omega]_x` (`so(3)` hat operator). */
export function hatSO3(omega: ArrayLike<number>): Float64Array {
  assertFiniteArray(omega, 3, 'omega');
  const wx = omega[0]!;
  const wy = omega[1]!;
  const wz = omega[2]!;
  return new Float64Array([0, -wz, wy, wz, 0, -wx, -wy, wx, 0]);
}

/** Extract rotation vector `omega` from a 3x3 skew-symmetric matrix (`so(3)` vee operator). */
export function veeSO3(mat: ArrayLike<number>): Vec3 {
  assertFiniteArray(mat, 9, 'skewMat');
  return [
    0.5 * (mat[7]! - mat[5]!),
    0.5 * (mat[2]! - mat[6]!),
    0.5 * (mat[3]! - mat[1]!),
  ];
}

/** Multiply two row-major 3x3 matrices `A * B`. */
export function mulMat3(a: ArrayLike<number>, b: ArrayLike<number>): Float64Array {
  const out = new Float64Array(9);
  for (let r = 0; r < 3; r++) {
    const r3 = r * 3;
    const a0 = a[r3]!;
    const a1 = a[r3 + 1]!;
    const a2 = a[r3 + 2]!;
    out[r3] = a0 * b[0]! + a1 * b[3]! + a2 * b[6]!;
    out[r3 + 1] = a0 * b[1]! + a1 * b[4]! + a2 * b[7]!;
    out[r3 + 2] = a0 * b[2]! + a1 * b[5]! + a2 * b[8]!;
  }
  return out;
}

/** Transpose a row-major 3x3 matrix. */
export function transposeMat3(m: ArrayLike<number>): Float64Array {
  return new Float64Array([
    m[0]!, m[3]!, m[6]!,
    m[1]!, m[4]!, m[7]!,
    m[2]!, m[5]!, m[8]!,
  ]);
}

/** Multiply a row-major 3x3 matrix by a 3-vector. */
export function mulMat3Vec3(m: ArrayLike<number>, v: ArrayLike<number>): Vec3 {
  const x = v[0]!;
  const y = v[1]!;
  const z = v[2]!;
  return [
    m[0]! * x + m[1]! * y + m[2]! * z,
    m[3]! * x + m[4]! * y + m[5]! * z,
    m[6]! * x + m[7]! * y + m[8]! * z,
  ];
}

/** Multiply transpose of a row-major 3x3 matrix by a 3-vector (`M^T * v`). */
export function mulMat3TransposeVec3(m: ArrayLike<number>, v: ArrayLike<number>): Vec3 {
  const x = v[0]!;
  const y = v[1]!;
  const z = v[2]!;
  return [
    m[0]! * x + m[3]! * y + m[6]! * z,
    m[1]! * x + m[4]! * y + m[7]! * z,
    m[2]! * x + m[5]! * y + m[8]! * z,
  ];
}

/**
 * Rodrigues exponential map `exp: so(3) -> SO(3)`.
 * Uses a 4th-order Taylor expansion for `||omega|| < 1e-6` to avoid `0/0` cancellation.
 */
export function expSO3(omega: ArrayLike<number>): Float64Array {
  assertFiniteArray(omega, 3, 'omega');
  const wx = omega[0]!;
  const wy = omega[1]!;
  const wz = omega[2]!;
  const theta2 = wx * wx + wy * wy + wz * wz;
  const theta = Math.sqrt(theta2);

  let a: number;
  let b: number;
  if (theta < SMALL_ANGLE) {
    a = 1 - theta2 / 6 + (theta2 * theta2) / 120;
    b = 0.5 - theta2 / 24 + (theta2 * theta2) / 720;
  } else {
    a = Math.sin(theta) / theta;
    b = (1 - Math.cos(theta)) / theta2;
  }

  // [w]_x^2 entries
  const xx = wx * wx;
  const yy = wy * wy;
  const zz = wz * wz;
  const xy = wx * wy;
  const xz = wx * wz;
  const yz = wy * wz;

  return new Float64Array([
    1 - b * (yy + zz),
    -a * wz + b * xy,
    a * wy + b * xz,
    a * wz + b * xy,
    1 - b * (xx + zz),
    -a * wx + b * yz,
    -a * wy + b * xz,
    a * wx + b * yz,
    1 - b * (xx + yy),
  ]);
}

/**
 * Singularity-safe `SO(3)` logarithm `log: SO(3) -> so(3)`.
 * Uses Taylor expansion near `theta -> 0` and symmetric rank-1 extraction of
 * `0.5*(R + R^T) - cos(theta)*I = (1 - cos(theta)) * u u^T` near `theta -> pi`.
 */
export function logSO3(r: ArrayLike<number>): Vec3 {
  assertFiniteArray(r, 9, 'rotation');
  const trace = r[0]! + r[4]! + r[8]!;
  const cosTheta = Math.max(-1, Math.min(1, 0.5 * (trace - 1)));

  // Skew vector v = vee(R - R^T) = 2 * sin(theta) * u
  const vx = r[7]! - r[5]!;
  const vy = r[2]! - r[6]!;
  const vz = r[3]! - r[1]!;
  const sinTheta = 0.5 * Math.hypot(vx, vy, vz);
  // atan2(sinTheta, cosTheta) preserves full 53-bit precision near both theta = 0 and theta = pi.
  const theta = Math.atan2(sinTheta, cosTheta);

  if (theta < SMALL_ANGLE) {
    const theta2 = theta * theta;
    const scale = 0.5 + theta2 / 12 + (7 * theta2 * theta2) / 720;
    return [scale * vx, scale * vy, scale * vz];
  }

  if (theta > NEAR_PI) {
    // Symmetric outer-product matrix: S = (0.5*(R + R^T) - cosTheta * I) / (1 - cosTheta) = u u^T
    const invOneMinusCos = 1 / Math.max(1e-15, 1 - cosTheta);
    const s00 = (r[0]! - cosTheta) * invOneMinusCos;
    const s11 = (r[4]! - cosTheta) * invOneMinusCos;
    const s22 = (r[8]! - cosTheta) * invOneMinusCos;
    const s01 = 0.5 * (r[1]! + r[3]!) * invOneMinusCos;
    const s02 = 0.5 * (r[2]! + r[6]!) * invOneMinusCos;
    const s12 = 0.5 * (r[5]! + r[7]!) * invOneMinusCos;

    let ux: number;
    let uy: number;
    let uz: number;
    if (s00 >= s11 && s00 >= s22) {
      ux = Math.sqrt(Math.max(0, s00));
      const inv = ux > 1e-15 ? 1 / ux : 0;
      uy = s01 * inv;
      uz = s02 * inv;
    } else if (s11 >= s22) {
      uy = Math.sqrt(Math.max(0, s11));
      const inv = uy > 1e-15 ? 1 / uy : 0;
      ux = s01 * inv;
      uz = s12 * inv;
    } else {
      uz = Math.sqrt(Math.max(0, s22));
      const inv = uz > 1e-15 ? 1 / uz : 0;
      ux = s02 * inv;
      uy = s12 * inv;
    }

    const norm = Math.hypot(ux, uy, uz);
    if (norm > 1e-15) {
      ux /= norm;
      uy /= norm;
      uz /= norm;
    } else {
      ux = 1;
      uy = 0;
      uz = 0;
    }

    // Align axis sign with skew part when sin(theta) is numerically informative.
    const dotSkew = ux * vx + uy * vy + uz * vz;
    if (dotSkew < -1e-14) {
      ux = -ux;
      uy = -uy;
      uz = -uz;
    }
    return [theta * ux, theta * uy, theta * uz];
  }

  const scale = theta / (2 * sinTheta);
  return [scale * vx, scale * vy, scale * vz];
}

/**
 * Closed-form left Jacobian of `SO(3)`:
 * `J_l(omega) = I + ((1 - cos(theta))/theta^2)[omega]_x + ((theta - sin(theta))/theta^3)[omega]_x^2`.
 */
export function leftJacobianSO3(omega: ArrayLike<number>): Float64Array {
  assertFiniteArray(omega, 3, 'omega');
  const wx = omega[0]!;
  const wy = omega[1]!;
  const wz = omega[2]!;
  const theta2 = wx * wx + wy * wy + wz * wz;
  const theta = Math.sqrt(theta2);

  let c1: number;
  let c2: number;
  if (theta < SMALL_ANGLE) {
    c1 = 0.5 - theta2 / 24 + (theta2 * theta2) / 720;
    c2 = 1 / 6 - theta2 / 120 + (theta2 * theta2) / 5040;
  } else {
    c1 = (1 - Math.cos(theta)) / theta2;
    c2 = (theta - Math.sin(theta)) / (theta2 * theta);
  }

  const xx = wx * wx;
  const yy = wy * wy;
  const zz = wz * wz;
  const xy = wx * wy;
  const xz = wx * wz;
  const yz = wy * wz;

  return new Float64Array([
    1 - c2 * (yy + zz),
    -c1 * wz + c2 * xy,
    c1 * wy + c2 * xz,
    c1 * wz + c2 * xy,
    1 - c2 * (xx + zz),
    -c1 * wx + c2 * yz,
    -c1 * wy + c2 * xz,
    c1 * wx + c2 * yz,
    1 - c2 * (xx + yy),
  ]);
}

/**
 * Singularity-free inverse left Jacobian of `SO(3)`:
 * `J_l^{-1}(omega) = I - 0.5[omega]_x + ((1 - 0.5*theta*cot(theta/2))/theta^2)[omega]_x^2`.
 * Using `cot(theta/2) = cos(theta/2)/sin(theta/2)` makes `J_l^{-1}` smooth and exact at `theta = pi`.
 */
export function leftJacobianInverseSO3(omega: ArrayLike<number>): Float64Array {
  assertFiniteArray(omega, 3, 'omega');
  const wx = omega[0]!;
  const wy = omega[1]!;
  const wz = omega[2]!;
  const theta2 = wx * wx + wy * wy + wz * wz;
  const theta = Math.sqrt(theta2);

  let c2: number;
  if (theta < SMALL_ANGLE) {
    c2 = 1 / 12 + theta2 / 720 + (theta2 * theta2) / 30240;
  } else {
    const half = 0.5 * theta;
    const cotHalf = Math.cos(half) / Math.sin(half);
    c2 = (1 - half * cotHalf) / theta2;
  }

  const xx = wx * wx;
  const yy = wy * wy;
  const zz = wz * wz;
  const xy = wx * wy;
  const xz = wx * wz;
  const yz = wy * wz;

  return new Float64Array([
    1 - c2 * (yy + zz),
    0.5 * wz + c2 * xy,
    -0.5 * wy + c2 * xz,
    -0.5 * wz + c2 * xy,
    1 - c2 * (xx + zz),
    0.5 * wx + c2 * yz,
    0.5 * wy + c2 * xz,
    -0.5 * wx + c2 * yz,
    1 - c2 * (xx + yy),
  ]);
}

/** Exact `SE(3)` exponential map `exp: se(3) -> SE(3)` for `[wx, wy, wz, vx, vy, vz]`. */
export function expSE3(twist: ArrayLike<number>): SE3Transform {
  assertFiniteArray(twist, 6, 'twist');
  const omega = [twist[0]!, twist[1]!, twist[2]!];
  const v = [twist[3]!, twist[4]!, twist[5]!];
  const rotation = expSO3(omega);
  const jl = leftJacobianSO3(omega);
  const t = mulMat3Vec3(jl, v);
  return {
    rotation,
    translation: new Float64Array(t),
  };
}

/** Exact `SE(3)` logarithm `log: SE(3) -> se(3)` returning `[wx, wy, wz, vx, vy, vz]`. */
export function logSE3(transform: SE3Transform): Twist6 {
  assertFiniteArray(transform.rotation, 9, 'transform.rotation');
  assertFiniteArray(transform.translation, 3, 'transform.translation');
  const omega = logSO3(transform.rotation);
  const jlInv = leftJacobianInverseSO3(omega);
  const v = mulMat3Vec3(jlInv, transform.translation);
  return [omega[0], omega[1], omega[2], v[0], v[1], v[2]];
}

/** Compose two rigid transforms `A * B`. */
export function composeSE3(a: SE3Transform, b: SE3Transform): SE3Transform {
  const rotation = mulMat3(a.rotation, b.rotation);
  const rb = mulMat3Vec3(a.rotation, b.translation);
  const translation = new Float64Array([
    rb[0] + a.translation[0]!,
    rb[1] + a.translation[1]!,
    rb[2] + a.translation[2]!,
  ]);
  return { rotation, translation };
}

/** Invert a rigid transform `T^{-1} = (R^T, -R^T t)`. */
export function invertSE3(t: SE3Transform): SE3Transform {
  const rt = transposeMat3(t.rotation);
  const negRtT = mulMat3Vec3(rt, [
    -t.translation[0]!,
    -t.translation[1]!,
    -t.translation[2]!,
  ]);
  return {
    rotation: rt,
    translation: new Float64Array(negRtT),
  };
}

/** Transform a 3D point `p` by rigid transform `T`: `R * p + t`. */
export function transformPointSE3(t: SE3Transform, p: ArrayLike<number>): Vec3 {
  const rp = mulMat3Vec3(t.rotation, p);
  return [
    rp[0] + t.translation[0]!,
    rp[1] + t.translation[1]!,
    rp[2] + t.translation[2]!,
  ];
}

/** Transform a 3D free vector `v` by rigid transform `T`: `R * v`. */
export function transformVectorSE3(t: SE3Transform, v: ArrayLike<number>): Vec3 {
  return mulMat3Vec3(t.rotation, v);
}

/** Re-orthonormalize a 3x3 rotation matrix onto `SO(3)` via polar/Gram-Schmidt projection. */
export function orthonormalizeSO3(r: ArrayLike<number>): Float64Array {
  // Column vectors
  let c0x = r[0]!;
  let c0y = r[3]!;
  let c0z = r[6]!;
  const n0 = Math.hypot(c0x, c0y, c0z);
  c0x /= n0;
  c0y /= n0;
  c0z /= n0;

  let c1x = r[1]!;
  let c1y = r[4]!;
  let c1z = r[7]!;
  const dot01 = c0x * c1x + c0y * c1y + c0z * c1z;
  c1x -= dot01 * c0x;
  c1y -= dot01 * c0y;
  c1z -= dot01 * c0z;
  const n1 = Math.hypot(c1x, c1y, c1z);
  c1x /= n1;
  c1y /= n1;
  c1z /= n1;

  // c2 = c0 x c1 guarantees det(R) = +1
  const c2x = c0y * c1z - c0z * c1y;
  const c2y = c0z * c1x - c0x * c1z;
  const c2z = c0x * c1y - c0y * c1x;

  return new Float64Array([c0x, c1x, c2x, c0y, c1y, c2y, c0z, c1z, c2z]);
}

/**
 * Right-perturbation numeric-vs-analytic Jacobian verifier on `SE(3)^N`.
 * Perturbs each pose `k` via `T_k * expSE3(±eps * e_j)` for `j = 0..5` and compares
 * central finite differences against the analytic Jacobian matrix (`rows x (6 * N)`).
 */
export function verifyJacobianSE3(
  residualFn: (poses: readonly SE3Transform[]) => Float64Array,
  analyticJacobianFn: (poses: readonly SE3Transform[]) => {
    readonly rows: number;
    readonly cols: number;
    readonly data: Float64Array;
  },
  poses: readonly SE3Transform[],
  options: { readonly eps?: number; readonly absTol?: number; readonly relTol?: number } = {},
): JacobianVerificationResult {
  const eps = options.eps ?? 1e-7;
  const absTol = options.absTol ?? 1e-5;
  const relTol = options.relTol ?? 1e-5;

  const jac = analyticJacobianFn(poses);
  const expectedCols = poses.length * 6;
  if (jac.cols !== expectedCols) {
    throw new AssemblyMathError(
      'INVALID_SE3_INPUT',
      `Analytic Jacobian cols (${jac.cols}) != 6 * poses.length (${expectedCols}).`,
    );
  }

  let maxAbsError = 0;
  let maxRelError = 0;
  let worstRow = -1;
  let worstCol = -1;

  for (let bodyIdx = 0; bodyIdx < poses.length; bodyIdx++) {
    for (let dof = 0; dof < 6; dof++) {
      const col = bodyIdx * 6 + dof;
      const deltaPlus = new Float64Array(6);
      deltaPlus[dof] = eps;
      const deltaMinus = new Float64Array(6);
      deltaMinus[dof] = -eps;

      const posesPlus = poses.map((p, idx) =>
        idx === bodyIdx ? composeSE3(p, expSE3(deltaPlus)) : p,
      );
      const posesMinus = poses.map((p, idx) =>
        idx === bodyIdx ? composeSE3(p, expSE3(deltaMinus)) : p,
      );

      const rPlus = residualFn(posesPlus);
      const rMinus = residualFn(posesMinus);

      for (let row = 0; row < jac.rows; row++) {
        const numeric = (rPlus[row]! - rMinus[row]!) / (2 * eps);
        const analytic = jac.data[row * jac.cols + col]!;
        const absErr = Math.abs(analytic - numeric);
        const denom = Math.max(1, Math.abs(numeric), Math.abs(analytic));
        const relErr = absErr / denom;
        if (absErr > maxAbsError) {
          maxAbsError = absErr;
          worstRow = row;
          worstCol = col;
        }
        if (relErr > maxRelError) {
          maxRelError = relErr;
        }
      }
    }
  }

  return {
    maxAbsError,
    maxRelError,
    worstRow,
    worstCol,
    passed: maxAbsError <= absTol || maxRelError <= relTol,
  };
}
