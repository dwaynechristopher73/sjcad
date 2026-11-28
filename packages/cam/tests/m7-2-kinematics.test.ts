import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@sjcad/kernel';
import { CamValidationError } from '../src/library/tool-library.js';
import type { CamMachineKinematicsConfig, CamMachineRotaryTopology, ToolpathMove } from '../src/ir/cam-ir.js';
import {
  DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
  angleDegBetweenUnitAxes,
  decomposeTiltedWorkplane,
  normalizeUnitVec3,
  solveForwardKinematics,
  solveInverseKinematics,
  subdivideAndSolveFiveAxisMoves,
} from '../src/kinematics/multiaxis-kinematics.js';

const DEG_TO_RAD = Math.PI / 180;

function makeKinematics(
  topology: CamMachineRotaryTopology,
  overrides?: Partial<CamMachineKinematicsConfig>,
): CamMachineKinematicsConfig {
  return {
    ...DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
    topology,
    primaryLimitsDeg: topology === '5-axis-ab-head-head' ? [-110, 110] : [-110, 110],
    secondaryLimitsDeg: topology === '5-axis-ab-head-head' ? [-110, 110] : undefined,
    pivotToGaugeLengthMm: 150,
    pivotOffsetMm: [12, -8, -45],
    ...overrides,
  };
}

function mulMat3(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(9).fill(0);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      out[r * 3 + c] =
        a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!;
    }
  }
  return out;
}

function rotX(deg: number): number[] {
  const r = deg * DEG_TO_RAD;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}

function rotY(deg: number): number[] {
  const r = deg * DEG_TO_RAD;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}

function rotZ(deg: number): number[] {
  const r = deg * DEG_TO_RAD;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

describe('M7.2 Multi-Axis Kinematics, Pole Avoidance & 3+2 Euler Decomposition', () => {
  it(
    '4-topology FK/IK round-trip holds <= 1e-5 deg axis and <= 1e-6 mm non-TCPC tip across 500 poses',
    { timeout: 15_000 },
    () => {
      const topologies: readonly CamMachineRotaryTopology[] = [
        '5-axis-ac-trunnion',
        '5-axis-bc-trunnion',
        '5-axis-bc-head-table',
        '5-axis-ab-head-head',
      ];

      let globalMaxAxisErrDeg = 0;
      let globalMaxTipErrMm = 0;

      for (const topology of topologies) {
        const kin = makeKinematics(topology);
        let prev = null as { aDeg?: number; bDeg?: number; cDeg?: number } | null;

        for (let k = 0; k < 500; k += 1) {
          // Deterministic golden-angle upper-hemisphere sampling (tilt <= 75 deg inside ±110 deg limits)
          const t = (k + 0.5) / 500;
          const tiltRad = (5 + 68 * Math.sqrt(t)) * DEG_TO_RAD;
          const azimRad = k * 2.399963229728653;
          const axis: Vec3 = [
            Math.sin(tiltRad) * Math.cos(azimRad),
            Math.sin(tiltRad) * Math.sin(azimRad),
            Math.cos(tiltRad),
          ];
          const tip: Vec3 = [
            40 * Math.cos(azimRad * 0.7),
            35 * Math.sin(azimRad * 0.5),
            15 + 25 * t,
          ];

          for (const tcpc of [true, false]) {
            const solved = solveInverseKinematics(tip, axis, kin, prev, tcpc);
            const fk = solveForwardKinematics(
              solved.machineXyzMm,
              { aDeg: solved.aDeg, bDeg: solved.bDeg, cDeg: solved.cDeg },
              kin,
              tcpc,
            );
            const axisErrDeg = angleDegBetweenUnitAxes(axis, fk.toolAxisWcs);
            const tipErrMm = Math.hypot(
              tip[0] - fk.tipWcsMm[0],
              tip[1] - fk.tipWcsMm[1],
              tip[2] - fk.tipWcsMm[2],
            );
            if (axisErrDeg > globalMaxAxisErrDeg) globalMaxAxisErrDeg = axisErrDeg;
            if (tipErrMm > globalMaxTipErrMm) globalMaxTipErrMm = tipErrMm;

            if (!tcpc) {
              prev = {
                ...(solved.aDeg !== undefined ? { aDeg: solved.aDeg } : {}),
                ...(solved.bDeg !== undefined ? { bDeg: solved.bDeg } : {}),
                ...(solved.cDeg !== undefined ? { cDeg: solved.cDeg } : {}),
              };
            }
          }
        }
      }

      expect(globalMaxAxisErrDeg).toBeLessThanOrEqual(1e-5);
      expect(globalMaxTipErrMm).toBeLessThanOrEqual(1e-6);
    },
  );

  it('dual-branch pole avoidance cuts near-pole |ΔC| from ~178 deg to <= 10 deg and holds C at exact pole', () => {
    const kin = makeKinematics('5-axis-ac-trunnion');
    const a1 = normalizeUnitVec3([-0.05, 0.001, 1]);
    const a2 = normalizeUnitVec3([+0.05, 0.001, 1]);

    const p1 = solveInverseKinematics([0, 0, 20], a1, kin, null, true);
    const p2 = solveInverseKinematics(
      [10, 0, 20],
      a2,
      kin,
      { aDeg: p1.aDeg, cDeg: p1.cDeg },
      true,
    );

    const deltaC = Math.abs((p2.cDeg ?? 0) - (p1.cDeg ?? 0));
    expect(deltaC).toBeLessThanOrEqual(10);
    expect(angleDegBetweenUnitAxes(a2, p2.verifiedToolAxis)).toBeLessThanOrEqual(1e-5);

    // Exact Z-pole preserves previous C angle identically
    const pPole = solveInverseKinematics(
      [5, 0, 20],
      [0, 0, 1],
      kin,
      { aDeg: p2.aDeg, cDeg: p2.cDeg },
      true,
    );
    expect(pPole.nearSingularity).toBe(true);
    expect(pPole.cDeg).toBeCloseTo(p2.cDeg ?? 0, 9);
  });

  it('subdivideAndSolveFiveAxisMoves enforces maxAxisStepDeg <= 1.0 deg and populates rotary & G93 feeds', () => {
    const kin = makeKinematics('5-axis-ac-trunnion', { maxAxisStepDeg: 1.0 });
    const rawMoves: ToolpathMove[] = [
      { kind: 'rapid', target: [0, 0, 50], toolAxis: normalizeUnitVec3([-0.2, 0.02, 1]) },
      { kind: 'linear', target: [20, 0, 50], feedMmPerMin: 1000, role: 'cut', toolAxis: normalizeUnitVec3([0.2, 0.02, 1]) },
      { kind: 'linear', target: [40, 15, 45], feedMmPerMin: 1000, role: 'cut', toolAxis: normalizeUnitVec3([0.25, 0.25, 0.935]) },
    ];

    const res = subdivideAndSolveFiveAxisMoves(rawMoves, kin, {
      maxAxisStepDeg: 1.0,
      tcpcEnabled: false,
      computeInverseTimeFeed: true,
    });

    expect(res.subdividedCount).toBeGreaterThanOrEqual(2);
    expect(res.maxAxisStepDeg).toBeLessThanOrEqual(1.0 + 1e-6);
    expect(res.maxRotaryStepDeg).toBeLessThanOrEqual(1.0 + 1e-6);

    const linMoves = res.moves.filter(
      (m): m is Extract<ToolpathMove, { readonly kind: 'linear' }> => m.kind === 'linear',
    );
    expect(linMoves.length).toBeGreaterThan(20);
    for (const m of linMoves) {
      expect(m.aDeg).toBeTypeOf('number');
      expect(m.cAxisDeg).toBeTypeOf('number');
      expect(m.inverseTimeFeedPerMin).toBeGreaterThanOrEqual(0.01);
      expect(m.inverseTimeFeedPerMin).toBeLessThanOrEqual(9999.999);
    }
  });

  it('decomposeTiltedWorkplane reconstructs R via intrinsic Z-Y-Z (G68.2) and spatial X-Y-Z (PLANE SPATIAL)', () => {
    const kin = makeKinematics('5-axis-ac-trunnion');
    const testRotations = [
      mulMat3(rotZ(35), mulMat3(rotY(28), rotZ(-42))),
      mulMat3(rotX(-18), mulMat3(rotY(32), rotZ(65))),
      rotZ(45), // beta = 0 gimbal boundary
    ];

    for (const R of testRotations) {
      const frame = {
        originMm: [15, -20, 30] as Vec3,
        xAxis: [R[0]!, R[3]!, R[6]!] as Vec3,
        yAxis: [R[1]!, R[4]!, R[7]!] as Vec3,
        zAxis: [R[2]!, R[5]!, R[8]!] as Vec3,
      };
      const decomp = decomposeTiltedWorkplane(frame, kin);

      // Quaternion unit norm
      const qLen = Math.hypot(
        decomp.quaternion[0],
        decomp.quaternion[1],
        decomp.quaternion[2],
        decomp.quaternion[3],
      );
      expect(Math.abs(qLen - 1)).toBeLessThan(1e-12);

      // Intrinsic Z-Y-Z reconstruction: Rz(I) * Ry(J) * Rz(K) === R
      const [ei, ej, ek] = decomp.eulerZYZDeg;
      const rZyz = mulMat3(rotZ(ei), mulMat3(rotY(ej), rotZ(ek)));
      for (let idx = 0; idx < 9; idx += 1) {
        expect(Math.abs(rZyz[idx]! - R[idx]!)).toBeLessThan(1e-9);
      }

      // Spatial X-Y-Z reconstruction: Rx(SPA) * Ry(SPB) * Rz(SPC) === R
      const [sx, sy, sz] = decomp.eulerXYZDeg;
      const rXyz = mulMat3(rotX(sx), mulMat3(rotY(sy), rotZ(sz)));
      for (let idx = 0; idx < 9; idx += 1) {
        expect(Math.abs(rXyz[idx]! - R[idx]!)).toBeLessThan(1e-9);
      }
    }
  });

  it('rejects out-of-range rotary poses and off-plane 4-axis axes with KINEMATICS_LIMIT_EXCEEDED', () => {
    const tightTrunnion = makeKinematics('5-axis-ac-trunnion', { primaryLimitsDeg: [-45, 45] });
    const steepAxis = normalizeUnitVec3([0, Math.sin(70 * DEG_TO_RAD), Math.cos(70 * DEG_TO_RAD)]);
    expect(() => solveInverseKinematics([0, 0, 0], steepAxis, tightTrunnion, null, true)).toThrowError(
      CamValidationError,
    );
    try {
      solveInverseKinematics([0, 0, 0], steepAxis, tightTrunnion, null, true);
    } catch (err) {
      expect((err as CamValidationError).code).toBe('KINEMATICS_LIMIT_EXCEEDED');
    }

    // 4-axis-a rejects non-zero X component; 4-axis-b rejects non-zero Y component; 4-axis-c rejects tilt
    const kin4A = makeKinematics('4-axis-a', { primaryLimitsDeg: [-180, 180] });
    const kin4B = makeKinematics('4-axis-b', { primaryLimitsDeg: [-180, 180] });
    const kin4C = makeKinematics('4-axis-c', { primaryLimitsDeg: [-180, 180] });

    for (const [kin, badAxis] of [
      [kin4A, normalizeUnitVec3([0.3, 0.2, 0.93])],
      [kin4B, normalizeUnitVec3([0.2, 0.3, 0.93])],
      [kin4C, normalizeUnitVec3([0.2, 0, 0.98])],
    ] as const) {
      let caughtCode: string | null = null;
      try {
        solveInverseKinematics([0, 0, 0], badAxis, kin, null, true);
      } catch (err) {
        caughtCode = (err as CamValidationError).code;
      }
      expect(caughtCode).toBe('KINEMATICS_LIMIT_EXCEEDED');
    }
  });
});
