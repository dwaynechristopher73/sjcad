import { describe, expect, it } from 'vitest';
import {
  createSE3,
  eulerXYZToRotationMatrix,
  identitySE3,
  transformPointSE3,
  transformVectorSE3,
  type AssemblyMateConstraint,
  type MateSolverWarmStartState,
  type RigidBodyInput,
  type SE3Transform,
  solveAssemblyMatesV2,
} from '../src/index.js';

function makeTransform(
  tx: number,
  ty: number,
  tz: number,
  rx = 0,
  ry = 0,
  rz = 0,
): SE3Transform {
  return createSE3(eulerXYZToRotationMatrix(rx, ry, rz), [tx, ty, tz]);
}

function zAngleOf(pose: SE3Transform): number {
  const xw = transformVectorSE3(pose, [1, 0, 0]);
  return Math.atan2(xw[1], xw[0]);
}

function wrapAngleDiff(a: number, b: number): number {
  let d = (a - b) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

describe('Pre-Wave 7 Seam Prep: M5.2 warm-start grounded-body guard (mate-solver.ts:2287)', () => {
  it('advances grounded driven input shafts across multi-turn warm-started gear-train sweeps (A-02 <= 1e-6)', () => {
    const centerDistanceMm = 30;
    const gearRatio = 4; // input Z=40 -> follower Z=10 -> follower rotates -4x input
    const mates: readonly AssemblyMateConstraint[] = [
      // Revolute on follower around world Z at (30, 0, 0)
      {
        id: 'follower-concentric',
        kind: 'concentric',
        a: { bodyId: 'frame', origin: [centerDistanceMm, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'follower', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      {
        id: 'follower-coincident',
        kind: 'coincident',
        a: { bodyId: 'frame', origin: [centerDistanceMm, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'follower', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      // External meshing gear between grounded driven input shaft and free follower
      {
        id: 'stage1-gear',
        kind: 'gear_ratio',
        a: { bodyId: 'driver', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'follower', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        gearRatio: -gearRatio,
        phaseOffsetRad: 0,
      },
    ];

    const steps = 24;
    const totalInputSweepRad = Math.PI; // follower sweeps -4*PI (2 full revolutions)
    let warmStartState: MateSolverWarmStartState | undefined;

    for (let step = 0; step <= steps; step++) {
      const driverAngleRad = (totalInputSweepRad * step) / steps;
      const driverPose = makeTransform(0, 0, 0, 0, 0, driverAngleRad);
      const bodies: readonly RigidBodyInput[] = [
        { id: 'frame', grounded: true, initialPose: identitySE3() },
        { id: 'driver', grounded: true, initialPose: driverPose },
        { id: 'follower', grounded: false, initialPose: makeTransform(centerDistanceMm, 0, 0) },
      ];

      const res = solveAssemblyMatesV2(bodies, mates, {
        linearTolMm: 1e-6,
        angularTolRad: 1e-6,
        warmStartState,
      });

      expect(res.converged).toBe(true);
      expect(res.maxLinearResidualMm).toBeLessThanOrEqual(1e-6);
      expect(res.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);

      // Grounded driven shaft MUST match the commanded driverPose (never frozen at step 0!)
      const solvedDriverAngle = zAngleOf(res.poses['driver']!);
      expect(Math.abs(wrapAngleDiff(solvedDriverAngle, driverAngleRad))).toBeLessThanOrEqual(1e-12);

      // Free follower must advance continuously at -gearRatio * driverAngleRad
      const expectedFollowerAngle = -gearRatio * driverAngleRad;
      const solvedFollowerAngle = zAngleOf(res.poses['follower']!);
      expect(Math.abs(wrapAngleDiff(solvedFollowerAngle, expectedFollowerAngle))).toBeLessThanOrEqual(
        1e-6,
      );

      // Unwrapped multi-turn gear angle tracking stays monotonic across 2 full follower turns
      const unwrappedFollower = res.warmStartState.unwrappedAnglesRad['stage1-gear:b']!;
      expect(Math.abs(unwrappedFollower - expectedFollowerAngle)).toBeLessThanOrEqual(1e-6);

      warmStartState = res.warmStartState;
    }
  });

  it('respects translated grounded bodies when warmStartState carries an older pose', () => {
    const mates: readonly AssemblyMateConstraint[] = [
      {
        id: 'slider-coincident',
        kind: 'coincident',
        a: { bodyId: 'carriage', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'follower', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      {
        id: 'slider-concentric',
        kind: 'concentric',
        a: { bodyId: 'carriage', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'follower', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
    ];

    let warmStartState: MateSolverWarmStartState | undefined;
    for (const xMm of [0, 12.5, 27.25, -8.75]) {
      const res = solveAssemblyMatesV2(
        [
          { id: 'carriage', grounded: true, initialPose: makeTransform(xMm, 3, -2) },
          { id: 'follower', grounded: false, initialPose: identitySE3() },
        ],
        mates,
        { warmStartState },
      );

      expect(res.converged).toBe(true);
      expect(res.maxLinearResidualMm).toBeLessThanOrEqual(1e-6);
      expect(res.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);

      const carriageOrigin = transformPointSE3(res.poses['carriage']!, [0, 0, 0]);
      const followerOrigin = transformPointSE3(res.poses['follower']!, [0, 0, 0]);
      expect(carriageOrigin[0]).toBeCloseTo(xMm, 9);
      expect(followerOrigin[0]).toBeCloseTo(xMm, 6);
      expect(followerOrigin[1]).toBeCloseTo(3, 6);
      expect(followerOrigin[2]).toBeCloseTo(-2, 6);

      warmStartState = res.warmStartState;
    }
  });
});
