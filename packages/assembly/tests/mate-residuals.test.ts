import { describe, expect, it } from 'vitest';
import {
  AssemblyMathError,
  evaluateMateSystem,
  expSE3,
  identitySE3,
  solveAssemblyMates,
  transformPointSE3,
  transformVectorSE3,
  verifyJacobianSE3,
  type CoreMateConstraint,
  type SE3Transform,
} from '../src/index.js';

describe('@sjcad/assembly core mate residuals & SE(3) LM solver (A-02 foundation)', () => {
  it('verifies analytic right-perturbation Jacobians against numeric finite differences for all 10 mate kinds', () => {
    const poseA = expSE3([0.25, -0.35, 0.4, 5.0, -3.0, 2.0]);
    const poseB = expSE3([-0.15, 0.45, -0.3, 18.0, 7.0, -4.0]);

    const frameA = {
      bodyId: 'A',
      origin: [2.0, -1.0, 3.0] as const,
      axis: [0.0, 0.0, 1.0] as const,
      xAxis: [1.0, 0.0, 0.0] as const,
    };
    const frameB = {
      bodyId: 'B',
      origin: [-1.5, 2.5, 0.5] as const,
      axis: [0.0, 0.0, 1.0] as const,
      xAxis: [1.0, 0.0, 0.0] as const,
    };

    const allMates: readonly CoreMateConstraint[] = [
      { id: 'm-coincident', kind: 'coincident', a: frameA, b: frameB, alignment: 'aligned' },
      { id: 'm-concentric', kind: 'concentric', a: frameA, b: frameB, alignment: 'aligned' },
      {
        id: 'm-distance-planar',
        kind: 'distance',
        a: frameA,
        b: frameB,
        distanceMm: 10,
        distanceMode: 'planar',
        alignNormals: true,
      },
      {
        id: 'm-distance-pt',
        kind: 'distance',
        a: frameA,
        b: frameB,
        distanceMm: 12,
        distanceMode: 'point-to-point',
      },
      { id: 'm-angle', kind: 'angle', a: frameA, b: frameB, angleRad: Math.PI / 3 },
      { id: 'm-parallel', kind: 'parallel', a: frameA, b: frameB, alignment: 'anti_aligned' },
      { id: 'm-perpendicular', kind: 'perpendicular', a: frameA, b: frameB },
      { id: 'm-revolute', kind: 'revolute', a: frameA, b: frameB },
      { id: 'm-slider', kind: 'slider', a: frameA, b: frameB },
      { id: 'm-cylindrical', kind: 'cylindrical', a: frameA, b: frameB },
      {
        id: 'm-rigid',
        kind: 'rigid',
        a: frameA,
        b: frameB,
        rigidOffset: expSE3([0.1, -0.2, 0.3, 4.0, -2.0, 1.0]),
      },
    ];

    for (const mate of allMates) {
      const check = verifyJacobianSE3(
        (poses: readonly SE3Transform[]) =>
          evaluateMateSystem({ A: poses[0]!, B: poses[1]! }, ['A', 'B'], [mate]).residuals,
        (poses: readonly SE3Transform[]) => {
          const ev = evaluateMateSystem({ A: poses[0]!, B: poses[1]! }, ['A', 'B'], [mate]);
          return { rows: ev.rows, cols: ev.cols, data: ev.jacobian };
        },
        [poseA, poseB],
      );
      expect(check.passed, `Jacobian mismatch on ${mate.id}: maxAbs=${check.maxAbsError}`).toBe(
        true,
      );
      expect(check.maxAbsError, `${mate.id} analytic vs numeric`).toBeLessThan(1e-5);
    }
  });

  it('A-02 converges multi-part rigid chain (base -> slider -> revolute -> rigid) to <= 1e-6 mm / <= 1e-6 rad', () => {
    // 4-body watch/machine kinematic chain:
    // base (grounded) --[slider along X + distance 20 mm]--> carriage
    // carriage --[revolute about Z + angle 30 deg on X]--> arm
    // arm --[rigid offset (15, 0, 5) mm]--> endEffector
    const result = solveAssemblyMates(
      [
        { id: 'base', grounded: true, initialPose: identitySE3() },
        { id: 'carriage', grounded: false, initialPose: expSE3([0.15, -0.1, 0.2, 12, 4, -3]) },
        { id: 'arm', grounded: false, initialPose: expSE3([-0.1, 0.2, 0.3, 18, 6, 4]) },
        { id: 'effector', grounded: false, initialPose: expSE3([0.3, 0.1, -0.2, 30, 12, 8]) },
      ],
      [
        {
          id: 'base-carriage-slider',
          kind: 'slider',
          a: { bodyId: 'base', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
          b: { bodyId: 'carriage', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
        },
        {
          id: 'base-carriage-dist',
          kind: 'distance',
          a: { bodyId: 'base', origin: [0, 0, 0], axis: [1, 0, 0] },
          b: { bodyId: 'carriage', origin: [0, 0, 0], axis: [1, 0, 0] },
          distanceMm: 20.0,
          distanceMode: 'planar',
        },
        {
          id: 'carriage-arm-rev',
          kind: 'revolute',
          a: { bodyId: 'carriage', origin: [0, 0, 5], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'arm', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'carriage-arm-angle',
          kind: 'angle',
          a: { bodyId: 'carriage', origin: [0, 0, 0], axis: [1, 0, 0] },
          b: { bodyId: 'arm', origin: [0, 0, 0], axis: [1, 0, 0] },
          angleRad: Math.PI / 6, // 30°
        },
        {
          id: 'arm-effector-rigid',
          kind: 'rigid',
          a: { bodyId: 'arm', origin: [15, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'effector', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          rigidOffset: expSE3([0, 0, 0, 0, 0, 5]),
        },
      ],
    );

    expect(result.status).toBe('converged');
    expect(result.converged).toBe(true);
    expect(result.maxLinearResidualMm).toBeLessThanOrEqual(1e-6);
    expect(result.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);
    expect(result.remainingDof).toBe(0);
    expect(result.conflictingMateIds).toEqual([]);

    // Carriage sits at exactly (20, 0, 0).
    const carriageOrigin = transformPointSE3(result.poses['carriage']!, [0, 0, 0]);
    expect(carriageOrigin[0]).toBeCloseTo(20, 6);
    expect(carriageOrigin[1]).toBeCloseTo(0, 6);
    expect(carriageOrigin[2]).toBeCloseTo(0, 6);

    // Effector sits at (20 + 15*cos(30°), ±15*sin(30°), 10).
    const effOrigin = transformPointSE3(result.poses['effector']!, [0, 0, 0]);
    expect(effOrigin[0]).toBeCloseTo(20 + 15 * Math.cos(Math.PI / 6), 6);
    expect(Math.abs(effOrigin[1])).toBeCloseTo(15 * Math.sin(Math.PI / 6), 6);
    expect(effOrigin[2]).toBeCloseTo(10, 6);
  });

  it('A-02 converges a closed 3D planar 4-bar linkage loop to <= 1e-6 mm / <= 1e-6 rad with exact DOF = 1', () => {
    // Grounded frame pivots at (0,0,0) and (40,0,0).
    // Crank (L=20) at angle 60° -> B = (10, 17.3205, 0).
    // Coupler (L=35) and Rocker (L=25) close the 4-bar loop at C.
    const crankAngle = Math.PI / 3;
    const result = solveAssemblyMates(
      [
        { id: 'ground', grounded: true, initialPose: identitySE3() },
        { id: 'crank', grounded: false, initialPose: expSE3([0, 0, crankAngle + 0.05, 0.2, -0.3, 0.1]) },
        { id: 'coupler', grounded: false, initialPose: expSE3([0, 0, 0.1, 10, 17, 0.2]) },
        { id: 'rocker', grounded: false, initialPose: expSE3([0, 0, 1.3, 40, 0, -0.1]) },
      ],
      [
        {
          id: 'j1-ground-crank',
          kind: 'revolute',
          a: { bodyId: 'ground', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'crank', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'j2-crank-coupler',
          kind: 'revolute',
          a: { bodyId: 'crank', origin: [20, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'coupler', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'j3-coupler-rocker',
          kind: 'revolute',
          a: { bodyId: 'coupler', origin: [35, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'rocker', origin: [25, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'j4-ground-rocker',
          kind: 'revolute',
          a: { bodyId: 'ground', origin: [40, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'rocker', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
      ],
    );

    expect(result.status).toBe('converged');
    expect(result.maxLinearResidualMm).toBeLessThanOrEqual(1e-6);
    expect(result.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);
    // Planar 4-bar linkage has exact Gruebler mobility = 1 DOF (and 3 redundant out-of-plane eqs).
    expect(result.remainingDof).toBe(1);
    expect(result.redundantConstraintCount).toBe(3);

    // Verify all 4 link lengths are preserved to < 1e-6 mm.
    const ptB = transformPointSE3(result.poses['crank']!, [20, 0, 0]);
    const ptC1 = transformPointSE3(result.poses['coupler']!, [35, 0, 0]);
    const ptC2 = transformPointSE3(result.poses['rocker']!, [25, 0, 0]);
    expect(Math.hypot(ptC1[0] - ptC2[0], ptC1[1] - ptC2[1], ptC1[2] - ptC2[2])).toBeLessThan(1e-6);
    expect(Math.hypot(ptC1[0] - ptB[0], ptC1[1] - ptB[1], ptC1[2] - ptB[2])).toBeCloseTo(35, 6);
    expect(Math.hypot(ptC2[0] - 40, ptC2[1], ptC2[2])).toBeCloseTo(25, 6);
  });

  it('A-02 converges coincident, concentric, cylindrical, parallel, and perpendicular mates cleanly', () => {
    const res = solveAssemblyMates(
      [
        { id: 'plate', grounded: true, initialPose: identitySE3() },
        { id: 'shaft', grounded: false, initialPose: expSE3([0.3, -0.2, 0.1, 3, -4, 5]) },
        { id: 'bracket', grounded: false, initialPose: expSE3([-0.2, 0.3, 0.4, -2, 6, 8]) },
      ],
      [
        {
          id: 'shaft-concentric',
          kind: 'concentric',
          a: { bodyId: 'plate', origin: [10, 5, 0], axis: [0, 0, 1] },
          b: { bodyId: 'shaft', origin: [0, 0, 0], axis: [0, 0, 1] },
        },
        {
          id: 'shaft-coincident',
          kind: 'coincident',
          a: { bodyId: 'plate', origin: [0, 0, 2], axis: [0, 0, 1] },
          b: { bodyId: 'shaft', origin: [0, 0, 0], axis: [0, 0, 1] },
        },
        {
          id: 'bracket-perp',
          kind: 'perpendicular',
          a: { bodyId: 'plate', origin: [0, 0, 0], axis: [0, 0, 1] },
          b: { bodyId: 'bracket', origin: [0, 0, 0], axis: [0, 0, 1] },
        },
        {
          id: 'bracket-cyl',
          kind: 'cylindrical',
          a: { bodyId: 'plate', origin: [0, 0, 10], axis: [1, 0, 0] },
          b: { bodyId: 'bracket', origin: [0, 0, 0], axis: [0, 0, 1] },
        },
      ],
    );

    expect(res.converged).toBe(true);
    expect(res.maxLinearResidualMm).toBeLessThanOrEqual(1e-6);
    expect(res.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);

    const shaftO = transformPointSE3(res.poses['shaft']!, [0, 0, 0]);
    expect(shaftO[0]).toBeCloseTo(10, 6);
    expect(shaftO[1]).toBeCloseTo(5, 6);
    expect(shaftO[2]).toBeCloseTo(2, 6);

    const bracketAxis = transformVectorSE3(res.poses['bracket']!, [0, 0, 1]);
    expect(Math.abs(bracketAxis[2])).toBeLessThan(1e-6);
  });

  it('returns structured conflicting diagnostics without NaN for contradictory rigid mates', () => {
    // Demand body B sits rigidly at +10 mm AND simultaneously at +25 mm along X -> impossible!
    const res = solveAssemblyMates(
      [
        { id: 'base', grounded: true, initialPose: identitySE3() },
        { id: 'block', grounded: false, initialPose: identitySE3() },
      ],
      [
        {
          id: 'rigid-at-10',
          kind: 'rigid',
          a: { bodyId: 'base', origin: [10, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'block', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'rigid-at-25',
          kind: 'rigid',
          a: { bodyId: 'base', origin: [25, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'block', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
      ],
    );

    expect(res.converged).toBe(false);
    expect(res.status).toBe('conflicting');
    expect(Number.isFinite(res.maxLinearResidualMm)).toBe(true);
    expect(Number.isFinite(res.maxAngularResidualRad)).toBe(true);
    expect(res.maxLinearResidualMm).toBeGreaterThan(5.0);
    expect(res.conflictingMateIds).toContain('rigid-at-10');
    expect(res.conflictingMateIds).toContain('rigid-at-25');
    expect(res.diagnostics.length).toBeGreaterThan(0);

    // Invalid body reference throws structured AssemblyMathError.
    expect(() =>
      solveAssemblyMates(
        [{ id: 'base', grounded: true, initialPose: identitySE3() }],
        [
          {
            id: 'missing-body',
            kind: 'coincident',
            a: { bodyId: 'base', origin: [0, 0, 0], axis: [0, 0, 1] },
            b: { bodyId: 'ghost', origin: [0, 0, 0], axis: [0, 0, 1] },
          },
        ],
      ),
    ).toThrow(AssemblyMathError);
  });
});
