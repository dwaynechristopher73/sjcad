import { describe, expect, it } from 'vitest';
import {
  AssemblyMathError,
  composeSE3,
  expSE3,
  expSO3,
  identitySE3,
  invertSE3,
  leftJacobianInverseSO3,
  leftJacobianSO3,
  logSE3,
  logSO3,
  mulMat3,
  transformPointSE3,
  transformVectorSE3,
  verifyJacobianSE3,
  type SE3Transform,
} from '../src/index.js';

function maxMatDiff(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let maxErr = 0;
  for (let i = 0; i < a.length; i++) {
    maxErr = Math.max(maxErr, Math.abs(a[i]! - b[i]!));
  }
  return maxErr;
}

describe('@sjcad/assembly SE(3) / SO(3) Lie algebra', () => {
  it('round-trips expSE3(logSE3(T)) cleanly at theta = 0, 1e-9, general angles, and theta = pi with zero NaN', () => {
    const cases: readonly { readonly label: string; readonly twist: readonly [number, number, number, number, number, number] }[] = [
      { label: 'theta=0 pure translation', twist: [0, 0, 0, 12.5, -4.2, 8.75] },
      { label: 'theta=0 identity', twist: [0, 0, 0, 0, 0, 0] },
      { label: 'theta=1e-9 tiny rotation', twist: [1e-9, 0, 0, 3.0, -2.0, 5.0] },
      { label: 'theta=1e-9 diagonal tiny', twist: [6e-10, -6e-10, 5e-10, -1.5, 4.5, 0.25] },
      { label: 'general 3D twist', twist: [0.45, -0.72, 1.13, 25.0, -14.3, 9.8] },
      { label: 'near-pi (pi - 1e-7)', twist: [Math.PI - 1e-7, 0, 0, 10.0, -5.0, 2.5] },
      { label: 'exact theta=pi about X', twist: [Math.PI, 0, 0, 7.0, -3.0, 4.0] },
      { label: 'exact theta=pi about Y', twist: [0, Math.PI, 0, -2.0, 9.0, -1.0] },
      { label: 'exact theta=pi about Z', twist: [0, 0, Math.PI, 4.0, 5.0, -6.0] },
      {
        label: 'exact theta=pi about diagonal axis',
        twist: [
          Math.PI / Math.sqrt(3),
          -Math.PI / Math.sqrt(3),
          Math.PI / Math.sqrt(3),
          15.0,
          -8.0,
          11.0,
        ],
      },
    ];

    for (const c of cases) {
      const T = expSE3(c.twist);
      const xi = logSE3(T);
      for (const val of xi) {
        expect(Number.isFinite(val), `${c.label}: logSE3 produced non-finite value`).toBe(true);
      }

      const T2 = expSE3(xi);
      const rotErr = maxMatDiff(T.rotation, T2.rotation);
      const transErr = maxMatDiff(T.translation, T2.translation);
      expect(rotErr, `${c.label} rotation round-trip`).toBeLessThan(1e-11);
      expect(transErr, `${c.label} translation round-trip`).toBeLessThan(1e-10);

      // Verify J_l * J_l^{-1} = I across all angles including 0, 1e-9, and pi.
      const omega = [xi[0], xi[1], xi[2]];
      const jl = leftJacobianSO3(omega);
      const jlInv = leftJacobianInverseSO3(omega);
      const prod = mulMat3(jl, jlInv);
      expect(maxMatDiff(prod, [1, 0, 0, 0, 1, 0, 0, 0, 1]), `${c.label} J_l * J_l^-1`).toBeLessThan(
        1e-11,
      );
    }
  });

  it('satisfies group composition, inversion, and point/vector rigid transform axioms', () => {
    const a = expSE3([0.3, -0.5, 0.7, 10, 20, -5]);
    const b = expSE3([-0.8, 0.2, 0.4, -3, 7, 14]);
    const ab = composeSE3(a, b);
    const aInv = invertSE3(a);
    const id = composeSE3(a, aInv);
    const idRef = identitySE3();

    expect(maxMatDiff(id.rotation, idRef.rotation)).toBeLessThan(1e-13);
    expect(maxMatDiff(id.translation, idRef.translation)).toBeLessThan(1e-12);

    const p: readonly [number, number, number] = [2.5, -1.75, 4.25];
    const pViaCompose = transformPointSE3(ab, p);
    const pSequential = transformPointSE3(a, transformPointSE3(b, p));
    expect(maxMatDiff(pViaCompose, pSequential)).toBeLessThan(1e-12);

    const v: readonly [number, number, number] = [0.6, -0.8, 0.0];
    const vRot = transformVectorSE3(a, v);
    expect(Math.hypot(vRot[0], vRot[1], vRot[2])).toBeCloseTo(1.0, 13);

    // expSO3 / logSO3 direct round-trip at pi
    const rPi = expSO3([0, Math.PI, 0]);
    const wPi = logSO3(rPi);
    expect(Math.hypot(wPi[0], wPi[1], wPi[2])).toBeCloseTo(Math.PI, 12);
  });

  it('verifies right-perturbation analytic vs numeric Jacobians on SE(3)', () => {
    // Test verifyJacobianSE3 on world-point transformation f(T) = R * q_L + t
    const qLocal = [3.0, -4.0, 5.0] as const;
    const pose0 = expSE3([0.2, -0.4, 0.6, 10, -5, 8]);

    const res = verifyJacobianSE3(
      (poses: readonly SE3Transform[]) => {
        const pt = transformPointSE3(poses[0]!, qLocal);
        return Float64Array.from(pt);
      },
      (poses: readonly SE3Transform[]) => {
        // d(R q_L + t)/d[omega, v] = [ -R [q_L]_x, R ]
        const R = poses[0]!.rotation;
        const [qx, qy, qz] = qLocal;
        const skewQ = new Float64Array([0, -qz, qy, qz, 0, -qx, -qy, qx, 0]);
        const rSkewQ = mulMat3(R, skewQ);
        const data = new Float64Array(18);
        for (let row = 0; row < 3; row++) {
          data[row * 6] = -rSkewQ[row * 3]!;
          data[row * 6 + 1] = -rSkewQ[row * 3 + 1]!;
          data[row * 6 + 2] = -rSkewQ[row * 3 + 2]!;
          data[row * 6 + 3] = R[row * 3]!;
          data[row * 6 + 4] = R[row * 3 + 1]!;
          data[row * 6 + 5] = R[row * 3 + 2]!;
        }
        return { rows: 3, cols: 6, data };
      },
      [pose0],
    );

    expect(res.passed).toBe(true);
    expect(res.maxAbsError).toBeLessThan(1e-7);
  });

  it('rejects non-finite SE(3) inputs with AssemblyMathError', () => {
    expect(() => expSO3([Number.NaN, 0, 0])).toThrow(AssemblyMathError);
    expect(() => expSE3([0, 0, 0, Number.POSITIVE_INFINITY, 0, 0])).toThrow(AssemblyMathError);
  });
});
