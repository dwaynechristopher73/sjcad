import { describe, expect, it } from 'vitest';
import {
  AssemblyMathError,
  composeSE3,
  createSE3,
  expSE3,
  identitySE3,
  invertSE3,
  transformPointSE3,
  transformVectorSE3,
  verifyJacobianSE3,
  type SE3Transform,
} from '../src/se3.js';
import type { MateLocalFrame, RigidBodyInput } from '../src/mate-residuals.js';
import {
  ALL_ASSEMBLY_MATE_KINDS_V2,
  type AssemblyMateConstraint,
  type CamProfileSpec,
} from '../src/mate-schema.js';
import {
  evaluateCamLiftLaw,
  evaluateMateSystemV2,
  solveAssemblyMatesV2,
} from '../src/mate-solver.js';
import {
  AssemblyDagError,
  deserializeAssemblyDocument,
  serializeAssemblyDocument,
  type AssemblyDocument,
} from '../src/assembly-schema.js';
import {
  applySolvedPosesToAssembly,
  eulerXYZToRotationMatrix,
  validateAssemblyDocument,
} from '../src/assembly-dag.js';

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

const SAMPLE_CAM_PROFILE: CamProfileSpec = {
  baseRadiusMm: 20,
  followerRollerRadiusMm: 5,
  segments: [
    { startAngleRad: 0, endAngleRad: Math.PI / 2, startLiftMm: 0, endLiftMm: 10, law: 'cycloidal' },
    { startAngleRad: Math.PI / 2, endAngleRad: Math.PI, startLiftMm: 10, endLiftMm: 10, law: 'dwell' },
    {
      startAngleRad: Math.PI,
      endAngleRad: 1.5 * Math.PI,
      startLiftMm: 10,
      endLiftMm: 4,
      law: 'modified_sine',
    },
    {
      startAngleRad: 1.5 * Math.PI,
      endAngleRad: 2 * Math.PI,
      startLiftMm: 4,
      endLiftMm: 0,
      law: 'constant_velocity',
    },
  ],
};

describe('M5.2 Full 19-Mate Active-Set SE(3) Solver (A-01 / A-02 / G-07)', () => {
  it('A-01: all 19 MUST-MATCH assembly mate types (core 11 + G-07 8) verified via Jacobian, convergence, and DOF [value=19]', () => {
    expect(ALL_ASSEMBLY_MATE_KINDS_V2).toHaveLength(19);

    const frameA: MateLocalFrame = {
      bodyId: 'A',
      origin: [2.0, -1.0, 3.0],
      axis: [0, 0, 1],
      xAxis: [1, 0, 0],
    };
    const frameB: MateLocalFrame = {
      bodyId: 'B',
      origin: [-1.5, 2.5, 0.5],
      axis: [0, 0, 1],
      xAxis: [1, 0, 0],
    };

    const poseA = expSE3([0.22, -0.18, 0.31, 4.0, -2.5, 1.5]);
    const poseB = expSE3([-0.14, 0.25, -0.22, 22.0, 14.0, -3.5]);

    interface MateAuditCase {
      readonly kind: (typeof ALL_ASSEMBLY_MATE_KINDS_V2)[number];
      readonly mate: AssemblyMateConstraint;
      readonly expectedFreeDofOnSingleBody: number;
      readonly activeLimitsForJac?: Readonly<Record<string, 'min' | 'max' | null>>;
      readonly solveBodies?: readonly RigidBodyInput[];
      readonly solveMates?: readonly AssemblyMateConstraint[];
    }

    const auditCases: readonly MateAuditCase[] = [
      {
        kind: 'coincident',
        mate: { id: 'a01-coincident', kind: 'coincident', a: frameA, b: frameB },
        expectedFreeDofOnSingleBody: 3,
      },
      {
        kind: 'concentric',
        mate: { id: 'a01-concentric', kind: 'concentric', a: frameA, b: frameB },
        expectedFreeDofOnSingleBody: 2,
      },
      {
        kind: 'distance',
        mate: {
          id: 'a01-distance',
          kind: 'distance',
          a: frameA,
          b: frameB,
          distanceMm: 12,
          distanceMode: 'planar',
        },
        expectedFreeDofOnSingleBody: 5,
      },
      {
        kind: 'angle',
        mate: { id: 'a01-angle', kind: 'angle', a: frameA, b: frameB, angleRad: Math.PI / 3 },
        expectedFreeDofOnSingleBody: 5,
      },
      {
        kind: 'parallel',
        mate: { id: 'a01-parallel', kind: 'parallel', a: frameA, b: frameB },
        expectedFreeDofOnSingleBody: 4,
      },
      {
        kind: 'perpendicular',
        mate: { id: 'a01-perpendicular', kind: 'perpendicular', a: frameA, b: frameB },
        expectedFreeDofOnSingleBody: 5,
      },
      {
        kind: 'revolute',
        mate: { id: 'a01-revolute', kind: 'revolute', a: frameA, b: frameB },
        expectedFreeDofOnSingleBody: 1,
      },
      {
        kind: 'slider',
        mate: { id: 'a01-slider', kind: 'slider', a: frameA, b: frameB },
        expectedFreeDofOnSingleBody: 1,
      },
      {
        kind: 'cylindrical',
        mate: { id: 'a01-cylindrical', kind: 'cylindrical', a: frameA, b: frameB },
        expectedFreeDofOnSingleBody: 2,
      },
      {
        kind: 'gear_ratio',
        mate: {
          id: 'a01-gear',
          kind: 'gear_ratio',
          a: { bodyId: 'A', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'B', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          gearRatio: -0.5,
          phaseOffsetRad: 0.1,
        },
        expectedFreeDofOnSingleBody: 5,
      },
      {
        kind: 'cam_follower',
        mate: {
          id: 'a01-cam',
          kind: 'cam_follower',
          a: { bodyId: 'A', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'B', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          camProfile: SAMPLE_CAM_PROFILE,
        },
        expectedFreeDofOnSingleBody: 5,
      },
      {
        kind: 'tangent',
        mate: {
          id: 'a01-tangent',
          kind: 'tangent',
          a: frameA,
          b: frameB,
          tangentA: { kind: 'cylinder', radiusMm: 10 },
          tangentB: { kind: 'sphere', radiusMm: 6 },
          tangentSide: 'outside',
        },
        expectedFreeDofOnSingleBody: 5,
      },
      {
        kind: 'rigid',
        mate: {
          id: 'a01-rigid',
          kind: 'rigid',
          a: frameA,
          b: frameB,
          rigidOffset: expSE3([0.1, -0.2, 0.3, 4.0, -2.0, 1.0]),
        },
        expectedFreeDofOnSingleBody: 0,
      },
      {
        kind: 'planar',
        mate: { id: 'a01-planar', kind: 'planar', a: frameA, b: frameB },
        expectedFreeDofOnSingleBody: 3,
      },
      {
        kind: 'ball',
        mate: { id: 'a01-ball', kind: 'ball', a: frameA, b: frameB },
        expectedFreeDofOnSingleBody: 3,
      },
      {
        kind: 'pin_slot',
        mate: { id: 'a01-pin-slot', kind: 'pin_slot', a: frameA, b: frameB },
        expectedFreeDofOnSingleBody: 2,
      },
      {
        kind: 'limits',
        mate: {
          id: 'a01-limits',
          kind: 'limits',
          a: { bodyId: 'A', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'B', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          limits: { kind: 'linear', min: 0, max: 10 },
        },
        activeLimitsForJac: { 'a01-limits': 'max' },
        expectedFreeDofOnSingleBody: 5,
        solveBodies: [
          { id: 'A', grounded: true, initialPose: identitySE3() },
          { id: 'B', grounded: false, initialPose: makeTransform(0, 0, 18) },
        ],
      },
      {
        kind: 'rack_pinion',
        mate: {
          id: 'a01-rack-pinion',
          kind: 'rack_pinion',
          a: { bodyId: 'A', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'B', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
          pitchRadiusMm: 15,
        },
        expectedFreeDofOnSingleBody: 5,
      },
      {
        kind: 'screw',
        mate: {
          id: 'a01-screw',
          kind: 'screw',
          a: { bodyId: 'A', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'B', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          screwPitchMm: 2.0,
          screwHandedness: 1,
        },
        expectedFreeDofOnSingleBody: 5,
      },
    ];

    const coveredKinds = new Set<string>();
    for (const tc of auditCases) {
      coveredKinds.add(tc.kind);

      // 1. Analytic vs numeric Jacobian verification across both bodies.
      const jacCheck = verifyJacobianSE3(
        (poses) =>
          evaluateMateSystemV2(
            { A: poses[0]!, B: poses[1]! },
            ['A', 'B'],
            [tc.mate],
            tc.activeLimitsForJac ? { activeLimits: tc.activeLimitsForJac } : {},
          ).residuals,
        (poses) => {
          const ev = evaluateMateSystemV2(
            { A: poses[0]!, B: poses[1]! },
            ['A', 'B'],
            [tc.mate],
            tc.activeLimitsForJac ? { activeLimits: tc.activeLimitsForJac } : {},
          );
          return { rows: ev.rows, cols: ev.cols, data: ev.jacobian };
        },
        [poseA, poseB],
      );
      expect(jacCheck.passed, `Jacobian check failed on ${tc.kind}: err=${jacCheck.maxAbsError}`).toBe(true);
      expect(jacCheck.maxAbsError, `Jacobian maxAbsError on ${tc.kind}`).toBeLessThanOrEqual(1e-5);

      // 2. Convergence + exact remaining DOF verification (A grounded, B free).
      const bodies: readonly RigidBodyInput[] = tc.solveBodies ?? [
        { id: 'A', grounded: true, initialPose: identitySE3() },
        { id: 'B', grounded: false, initialPose: poseB },
      ];
      const solved = solveAssemblyMatesV2(bodies, tc.solveMates ?? [tc.mate]);
      expect(solved.converged, `Solver failed to converge on ${tc.kind}`).toBe(true);
      expect(solved.maxLinearResidualMm, `Linear residual on ${tc.kind}`).toBeLessThanOrEqual(1e-6);
      expect(solved.maxAngularResidualRad, `Angular residual on ${tc.kind}`).toBeLessThanOrEqual(1e-6);
      expect(solved.remainingDof, `Remaining DOF on ${tc.kind}`).toBe(tc.expectedFreeDofOnSingleBody);
      expect(solved.perBodyRemainingDof['A']).toBe(0);
      expect(solved.perBodyRemainingDof['B']).toBe(tc.expectedFreeDofOnSingleBody);
    }

    // Also verify all 5 tangent primitive pairs (plane-sphere, plane-cylinder, sphere-sphere,
    // cylinder-cylinder skew, cylinder-sphere) + rigid lockCurrentOffset mode.
    const extraTangentPairs: readonly AssemblyMateConstraint[] = [
      {
        id: 'tan-plane-sphere',
        kind: 'tangent',
        a: frameA,
        b: frameB,
        tangentA: { kind: 'plane' },
        tangentB: { kind: 'sphere', radiusMm: 8 },
        tangentSide: 'outside',
      },
      {
        id: 'tan-plane-cyl',
        kind: 'tangent',
        a: frameA,
        b: frameB,
        tangentA: { kind: 'plane' },
        tangentB: { kind: 'cylinder', radiusMm: 7 },
        alignNormals: true,
      },
      {
        id: 'tan-sphere-sphere',
        kind: 'tangent',
        a: frameA,
        b: frameB,
        tangentA: { kind: 'sphere', radiusMm: 10 },
        tangentB: { kind: 'sphere', radiusMm: 6 },
        tangentSide: 'inside',
      },
      {
        id: 'tan-cyl-cyl-skew',
        kind: 'tangent',
        a: frameA,
        b: frameB,
        tangentA: { kind: 'cylinder', radiusMm: 9 },
        tangentB: { kind: 'cylinder', radiusMm: 5 },
        tangentSide: 'outside',
      },
      {
        id: 'tan-limits-angular',
        kind: 'limits',
        a: frameA,
        b: frameB,
        limits: { kind: 'angular', min: -0.5, max: 0.5 },
      },
    ];
    for (const mate of extraTangentPairs) {
      const ctx = mate.kind === 'limits' ? { activeLimits: { [mate.id]: 'max' as const } } : {};
      const chk = verifyJacobianSE3(
        (poses) => evaluateMateSystemV2({ A: poses[0]!, B: poses[1]! }, ['A', 'B'], [mate], ctx).residuals,
        (poses) => {
          const ev = evaluateMateSystemV2({ A: poses[0]!, B: poses[1]! }, ['A', 'B'], [mate], ctx);
          return { rows: ev.rows, cols: ev.cols, data: ev.jacobian };
        },
        [poseA, poseB],
      );
      expect(chk.maxAbsError, `Extra Jacobian check failed on ${mate.id}`).toBeLessThanOrEqual(1e-5);
    }

    // Verify SolidWorks 'lock' mode (`rigid` with `lockCurrentOffset: true`).
    const lockRes = solveAssemblyMatesV2(
      [
        { id: 'A', grounded: false, initialPose: makeTransform(10, 0, 0, 0, 0, 0.4) },
        { id: 'B', grounded: false, initialPose: makeTransform(25, 5, 2, 0.1, 0, 0.9) },
        { id: 'G', grounded: true, initialPose: identitySE3() },
      ],
      [
        {
          id: 'move-a',
          kind: 'rigid',
          a: { bodyId: 'G', origin: [0, 0, 0], axis: [0, 0, 1] },
          b: { bodyId: 'A', origin: [0, 0, 0], axis: [0, 0, 1] },
          rigidOffset: makeTransform(40, 10, 0, 0, 0, 1.1),
        },
        {
          id: 'lock-ab',
          kind: 'rigid',
          a: { bodyId: 'A', origin: [0, 0, 0], axis: [0, 0, 1] },
          b: { bodyId: 'B', origin: [0, 0, 0], axis: [0, 0, 1] },
          lockCurrentOffset: true,
        },
      ],
    );
    expect(lockRes.converged).toBe(true);
    const relInit = composeSE3(
      invertSE3(makeTransform(10, 0, 0, 0, 0, 0.4)),
      makeTransform(25, 5, 2, 0.1, 0, 0.9),
    );
    const relSolved = composeSE3(invertSE3(lockRes.poses['A']!), lockRes.poses['B']!);
    for (let i = 0; i < 3; i += 1) {
      expect(relSolved.translation[i]!).toBeCloseTo(relInit.translation[i]!, 6);
    }

    expect(coveredKinds.size).toBe(19);
  });

  it('A-02: SE(3) Lie-algebra active-set mate solver max residual across linkage, MG-2 two-stage gear reducer, multi-turn screw, rack-pinion, cam-follower, and limits [value=1e-6]', () => {
    let worstResidual = 0;

    // 1. Closed planar 4-bar linkage (ground 100 mm, crank 40 mm, coupler 90 mm, rocker 70 mm)
    const crankAngle = 0.6;
    const linkageRes = solveAssemblyMatesV2(
      [
        { id: 'ground', grounded: true, initialPose: identitySE3() },
        { id: 'crank', grounded: false, initialPose: makeTransform(0, 0, 0, 0, 0, crankAngle) },
        { id: 'coupler', grounded: false, initialPose: makeTransform(32, 24, 0, 0, 0, 0.35) },
        { id: 'rocker', grounded: false, initialPose: makeTransform(100, 0, 0, 0, 0, 1.35) },
      ],
      [
        {
          id: 'j1',
          kind: 'revolute',
          a: { bodyId: 'ground', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'crank', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'j2',
          kind: 'revolute',
          a: { bodyId: 'crank', origin: [40, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'coupler', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'j3',
          kind: 'revolute',
          a: { bodyId: 'coupler', origin: [90, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'rocker', origin: [70, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'j4',
          kind: 'revolute',
          a: { bodyId: 'ground', origin: [100, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'rocker', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
      ],
    );
    expect(linkageRes.converged).toBe(true);
    expect(linkageRes.remainingDof).toBe(1);
    expect(linkageRes.perBodyRemainingDof['crank']).toBe(1);
    expect(linkageRes.perBodyRemainingDof['coupler']).toBe(1);
    expect(linkageRes.perBodyRemainingDof['rocker']).toBe(1);
    worstResidual = Math.max(
      worstResidual,
      linkageRes.maxLinearResidualMm,
      linkageRes.maxAngularResidualRad,
    );

    // 2. MG-2 Core Two-Stage Gear Reducer (10 bodies -> 9 free = 54 cols >= 24 => exercises sparse LDL^T!)
    //    Stage 1: z1=16 -> z2=48 (ratio = -1/3); Stage 2: z3=18 -> z4=54 (ratio = -1/3) => net +1/9.
    const inputDriveAngle = 1.8; // rad -> inter = -0.6 rad, output = +0.2 rad
    const reducerRes = solveAssemblyMatesV2(
      [
        { id: 'housing', grounded: true, initialPose: identitySE3() },
        { id: 'in-shaft', grounded: false, initialPose: makeTransform(0.2, -0.3, 0.1, 0.05, 0, 1.5) },
        { id: 'in-pinion', grounded: false, initialPose: makeTransform(0.5, 0.1, 10.5, 0, 0.04, 1.4) },
        { id: 'inter-gear', grounded: false, initialPose: makeTransform(63.5, 0.4, 10.2, 0, 0, -0.4) },
        { id: 'inter-pinion', grounded: false, initialPose: makeTransform(64.2, -0.2, 24.8, 0, 0, -0.5) },
        { id: 'out-gear', grounded: false, initialPose: makeTransform(135.5, 0.3, 25.1, 0, 0, 0.1) },
        { id: 'bearing-in', grounded: false, initialPose: makeTransform(0.3, 0.2, -0.2, 0.02, 0, 0) },
        { id: 'bearing-out', grounded: false, initialPose: makeTransform(136.2, -0.1, 0.1, 0, 0.03, 0) },
        { id: 'bolt-1', grounded: false, initialPose: makeTransform(-19.5, 20.4, 0.2, 0, 0, 0) },
        { id: 'bolt-2', grounded: false, initialPose: makeTransform(156.4, -20.2, -0.3, 0, 0, 0) },
      ],
      [
        {
          id: 'rev-in-shaft',
          kind: 'revolute',
          a: { bodyId: 'housing', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'in-shaft', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'drive-in',
          kind: 'limits',
          a: { bodyId: 'housing', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'in-shaft', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          limits: { kind: 'angular', min: inputDriveAngle, max: inputDriveAngle },
        },
        {
          id: 'rigid-in-pinion',
          kind: 'rigid',
          a: { bodyId: 'in-shaft', origin: [0, 0, 10], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'in-pinion', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'rev-inter',
          kind: 'revolute',
          a: { bodyId: 'housing', origin: [64, 0, 10], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'inter-gear', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'gear-stage-1',
          kind: 'gear_ratio',
          a: { bodyId: 'in-pinion', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'inter-gear', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          carrierBodyId: 'housing',
          gearRatio: -16 / 48,
        },
        {
          id: 'rigid-inter-pinion',
          kind: 'rigid',
          a: { bodyId: 'inter-gear', origin: [0, 0, 15], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'inter-pinion', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'rev-out',
          kind: 'revolute',
          a: { bodyId: 'housing', origin: [136, 0, 25], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'out-gear', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'gear-stage-2',
          kind: 'gear_ratio',
          a: { bodyId: 'inter-pinion', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'out-gear', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          carrierBodyId: 'housing',
          gearRatio: -18 / 54,
        },
        {
          id: 'rigid-brg-in',
          kind: 'rigid',
          a: { bodyId: 'housing', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'bearing-in', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'rigid-brg-out',
          kind: 'rigid',
          a: { bodyId: 'housing', origin: [136, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'bearing-out', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'rigid-bolt-1',
          kind: 'rigid',
          a: { bodyId: 'housing', origin: [-20, 20, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'bolt-1', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'rigid-bolt-2',
          kind: 'rigid',
          a: { bodyId: 'housing', origin: [156, -20, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'bolt-2', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
      ],
    );
    expect(reducerRes.converged).toBe(true);
    expect(reducerRes.remainingDof).toBe(0);
    expect(zAngleOf(reducerRes.poses['in-pinion']!)).toBeCloseTo(1.8, 7);
    expect(zAngleOf(reducerRes.poses['inter-gear']!)).toBeCloseTo(-0.6, 7);
    expect(zAngleOf(reducerRes.poses['out-gear']!)).toBeCloseTo(0.2, 7);
    worstResidual = Math.max(
      worstResidual,
      reducerRes.maxLinearResidualMm,
      reducerRes.maxAngularResidualRad,
    );

    // 3. Multi-turn screw: 5 full revolutions (10*pi rad), pitch 2 mm -> exact axial travel 10.000000 mm
    const screwBodies: readonly RigidBodyInput[] = [
      { id: 'nut', grounded: true, initialPose: identitySE3() },
      { id: 'bolt', grounded: false, initialPose: identitySE3() },
    ];
    let screwWarm = solveAssemblyMatesV2(screwBodies, [
      {
        id: 'cyl',
        kind: 'cylindrical',
        a: { bodyId: 'nut', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'bolt', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      {
        id: 'scr',
        kind: 'screw',
        a: { bodyId: 'nut', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'bolt', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        screwPitchMm: 2.0,
        screwHandedness: 1,
      },
    ]).warmStartState;

    const totalTurns = 5;
    const stepsPerTurn = 4; // pi/2 per step
    const totalSteps = totalTurns * stepsPerTurn;
    for (let step = 1; step <= totalSteps; step += 1) {
      const targetTheta = (step * 2 * Math.PI) / stepsPerTurn;
      const stepRes = solveAssemblyMatesV2(
        screwBodies,
        [
          {
            id: 'cyl',
            kind: 'cylindrical',
            a: { bodyId: 'nut', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
            b: { bodyId: 'bolt', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          },
          {
            id: 'scr',
            kind: 'screw',
            a: { bodyId: 'nut', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
            b: { bodyId: 'bolt', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
            screwPitchMm: 2.0,
            screwHandedness: 1,
          },
          {
            id: 'drive-theta',
            kind: 'limits',
            a: { bodyId: 'nut', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
            b: { bodyId: 'bolt', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
            limits: { kind: 'angular', min: targetTheta, max: targetTheta },
          },
        ],
        { warmStartState: screwWarm },
      );
      expect(stepRes.converged).toBe(true);
      screwWarm = stepRes.warmStartState;
      worstResidual = Math.max(
        worstResidual,
        stepRes.maxLinearResidualMm,
        stepRes.maxAngularResidualRad,
      );
    }
    expect(screwWarm.unwrappedAnglesRad['scr']).toBeCloseTo(10 * Math.PI, 6);
    expect(screwWarm.poses['bolt']!.translation[2]!).toBeCloseTo(10.0, 6);

    // 4. Rack-and-pinion: R_p = 15 mm, pinion theta = pi/2 -> rack travel = 15 * pi/2 = 23.5619449 mm
    const rpRes = solveAssemblyMatesV2(
      [
        { id: 'frame', grounded: true, initialPose: identitySE3() },
        { id: 'pinion', grounded: false, initialPose: makeTransform(0, 0, 0, 0, 0, Math.PI / 2) },
        { id: 'rack', grounded: false, initialPose: makeTransform(18, 15, 0) },
      ],
      [
        {
          id: 'rev-p',
          kind: 'revolute',
          a: { bodyId: 'frame', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'pinion', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: 'hold-p',
          kind: 'limits',
          a: { bodyId: 'frame', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'pinion', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          limits: { kind: 'angular', min: Math.PI / 2, max: Math.PI / 2 },
        },
        {
          id: 'slide-r',
          kind: 'slider',
          a: { bodyId: 'frame', origin: [0, 15, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
          b: { bodyId: 'rack', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
        },
        {
          id: 'rp',
          kind: 'rack_pinion',
          a: { bodyId: 'pinion', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'rack', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
          pitchRadiusMm: 15,
        },
      ],
    );
    expect(rpRes.converged).toBe(true);
    expect(rpRes.poses['rack']!.translation[0]!).toBeCloseTo(15 * (Math.PI / 2), 6);
    worstResidual = Math.max(worstResidual, rpRes.maxLinearResidualMm, rpRes.maxAngularResidualRad);

    // 5. Cam-follower across 0..360° in 15° steps covering cycloidal, dwell, modified_sine, constant_velocity
    for (let deg = 0; deg < 360; deg += 15) {
      const camTheta = (deg * Math.PI) / 180;
      const expectedLift = evaluateCamLiftLaw(SAMPLE_CAM_PROFILE, -camTheta).liftMm;
      const expectedRadius =
        SAMPLE_CAM_PROFILE.baseRadiusMm + expectedLift + SAMPLE_CAM_PROFILE.followerRollerRadiusMm;
      const camRes = solveAssemblyMatesV2(
        [
          { id: 'cam', grounded: true, initialPose: makeTransform(0, 0, 0, 0, 0, camTheta) },
          { id: 'frame', grounded: true, initialPose: identitySE3() },
          { id: 'follower', grounded: false, initialPose: makeTransform(expectedRadius + 2.5, 0, 0) },
        ],
        [
          {
            id: 'follower-slide',
            kind: 'slider',
            a: { bodyId: 'frame', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
            b: { bodyId: 'follower', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
          },
          {
            id: 'cam-mate',
            kind: 'cam_follower',
            a: { bodyId: 'cam', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
            b: { bodyId: 'follower', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
            camProfile: SAMPLE_CAM_PROFILE,
          },
        ],
      );
      expect(camRes.converged, `Cam-follower failed at deg=${deg}`).toBe(true);
      expect(camRes.poses['follower']!.translation[0]!).toBeCloseTo(expectedRadius, 6);
      worstResidual = Math.max(
        worstResidual,
        camRes.maxLinearResidualMm,
        camRes.maxAngularResidualRad,
      );
    }

    // 6. Active-set limits clamping & KKT release (revolute [0, pi/2], slider [0, 50], pin_slot [0, 30])
    const revClamped = solveAssemblyMatesV2(
      [
        { id: 'base', grounded: true, initialPose: identitySE3() },
        { id: 'arm', grounded: false, initialPose: makeTransform(0, 0, 0, 0, 0, 2.1) },
      ],
      [
        {
          id: 'rev-lim',
          kind: 'revolute',
          a: { bodyId: 'base', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'arm', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          limits: { kind: 'angular', min: 0, max: Math.PI / 2 },
        },
      ],
    );
    expect(revClamped.converged).toBe(true);
    expect(revClamped.activeLimits['rev-lim']).toBe('max');
    expect(zAngleOf(revClamped.poses['arm']!)).toBeCloseTo(Math.PI / 2, 6);
    worstResidual = Math.max(
      worstResidual,
      revClamped.maxLinearResidualMm,
      revClamped.maxAngularResidualRad,
    );

    // Release active limit when dragged back into interior [0, pi/2]
    const revReleased = solveAssemblyMatesV2(
      [
        { id: 'base', grounded: true, initialPose: identitySE3() },
        { id: 'arm', grounded: false, initialPose: makeTransform(0, 0, 0, 0, 0, 0.6) },
      ],
      [
        {
          id: 'rev-lim',
          kind: 'revolute',
          a: { bodyId: 'base', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'arm', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          limits: { kind: 'angular', min: 0, max: Math.PI / 2 },
        },
      ],
      {
        warmStartState: {
          poses: { base: identitySE3(), arm: makeTransform(0, 0, 0, 0, 0, 0.6) },
          unwrappedAnglesRad: revClamped.warmStartState.unwrappedAnglesRad,
          activeLimits: { 'rev-lim': 'max' },
        },
      },
    );
    expect(revReleased.converged).toBe(true);
    expect(revReleased.activeLimits['rev-lim']).toBeNull();
    expect(zAngleOf(revReleased.poses['arm']!)).toBeCloseTo(0.6, 6);

    const sliderClamped = solveAssemblyMatesV2(
      [
        { id: 'rail', grounded: true, initialPose: identitySE3() },
        { id: 'block', grounded: false, initialPose: makeTransform(72, 2, -1) },
      ],
      [
        {
          id: 'slide-lim',
          kind: 'slider',
          a: { bodyId: 'rail', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
          b: { bodyId: 'block', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
          limits: { kind: 'linear', min: 0, max: 50 },
        },
      ],
    );
    expect(sliderClamped.converged).toBe(true);
    expect(sliderClamped.activeLimits['slide-lim']).toBe('max');
    expect(sliderClamped.poses['block']!.translation[0]!).toBeCloseTo(50, 6);
    worstResidual = Math.max(
      worstResidual,
      sliderClamped.maxLinearResidualMm,
      sliderClamped.maxAngularResidualRad,
    );

    const slotClamped = solveAssemblyMatesV2(
      [
        { id: 'plate', grounded: true, initialPose: identitySE3() },
        { id: 'pin', grounded: false, initialPose: makeTransform(-15, 3, 2) },
      ],
      [
        {
          id: 'slot-lim',
          kind: 'pin_slot',
          a: { bodyId: 'plate', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: 'pin', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          slotMinMm: 0,
          slotMaxMm: 30,
        },
      ],
    );
    expect(slotClamped.converged).toBe(true);
    expect(slotClamped.activeLimits['slot-lim']).toBe('min');
    expect(slotClamped.poses['pin']!.translation[0]!).toBeCloseTo(0, 6);
    worstResidual = Math.max(
      worstResidual,
      slotClamped.maxLinearResidualMm,
      slotClamped.maxAngularResidualRad,
    );

    expect(worstResidual).toBeLessThanOrEqual(1e-6);
  });

  it('diagnoses all 10 seeded conflicting and redundant fault fixtures cleanly while isolating independent connected components', () => {
    const fZ = (bodyId: string, origin: readonly [number, number, number] = [0, 0, 0]): MateLocalFrame => ({
      bodyId,
      origin,
      axis: [0, 0, 1],
      xAxis: [1, 0, 0],
    });
    const fX = (bodyId: string, origin: readonly [number, number, number] = [0, 0, 0]): MateLocalFrame => ({
      bodyId,
      origin,
      axis: [1, 0, 0],
      xAxis: [0, 1, 0],
    });

    // --- 5 Conflicting Fault Fixtures (exact IIS minimalConflictingMateIds) ---
    // Conflict 1: Two contradictory planar distances + unrelated satisfied parallel mate + independent healthy component
    const c1 = solveAssemblyMatesV2(
      [
        { id: 'G', grounded: true, initialPose: identitySE3() },
        { id: 'B1', grounded: false, initialPose: makeTransform(0, 0, 15) },
        { id: 'B2', grounded: false, initialPose: makeTransform(5, 5, 5) },
      ],
      [
        { id: 'c1-d10', kind: 'distance', a: fZ('G'), b: fZ('B1'), distanceMm: 10 },
        { id: 'c1-d25', kind: 'distance', a: fZ('G'), b: fZ('B1'), distanceMm: 25 },
        { id: 'c1-par', kind: 'parallel', a: fZ('G'), b: fZ('B1') },
        // Independent connected component on B2 must converge cleanly despite B1 conflict!
        { id: 'c1-indep-rigid', kind: 'rigid', a: fZ('G', [50, 0, 0]), b: fZ('B2') },
      ],
    );
    expect(c1.status).toBe('conflicting');
    expect(c1.minimalConflictingMateIds).toEqual(['c1-d10', 'c1-d25']);
    expect(c1.poses['B2']!.translation[0]!).toBeCloseTo(50, 6);
    expect(c1.poses['B2']!.translation[1]!).toBeCloseTo(0, 6);
    expect(c1.poses['B2']!.translation[2]!).toBeCloseTo(0, 6);

    // Conflict 2: Impossible 3-mate distance triangle along Z (0 -> B = 10, B -> C = 10, 0 -> C = 35)
    const c2 = solveAssemblyMatesV2(
      [
        { id: 'G', grounded: true, initialPose: identitySE3() },
        { id: 'B', grounded: false, initialPose: makeTransform(0, 0, 10) },
        { id: 'C', grounded: false, initialPose: makeTransform(0, 0, 20) },
      ],
      [
        { id: 'c2-gb', kind: 'distance', a: fZ('G'), b: fZ('B'), distanceMm: 10, alignNormals: true },
        { id: 'c2-bc', kind: 'distance', a: fZ('B'), b: fZ('C'), distanceMm: 10, alignNormals: true },
        { id: 'c2-gc', kind: 'distance', a: fZ('G'), b: fZ('C'), distanceMm: 35, alignNormals: true },
      ],
    );
    expect(c2.status).toBe('conflicting');
    expect(c2.minimalConflictingMateIds).toEqual(['c2-gb', 'c2-bc', 'c2-gc']);

    // Conflict 3: Contradictory parallel + perpendicular on same axes
    const c3 = solveAssemblyMatesV2(
      [
        { id: 'G', grounded: true, initialPose: identitySE3() },
        { id: 'B', grounded: false, initialPose: makeTransform(0, 0, 0, 0.3, 0, 0) },
      ],
      [
        { id: 'c3-par', kind: 'parallel', a: fZ('G'), b: fZ('B') },
        { id: 'c3-perp', kind: 'perpendicular', a: fZ('G'), b: fZ('B') },
        { id: 'c3-dist', kind: 'distance', a: fZ('G'), b: fZ('B'), distanceMm: 5 },
      ],
    );
    expect(c3.status).toBe('conflicting');
    expect(c3.minimalConflictingMateIds).toEqual(['c3-par', 'c3-perp']);

    // Conflict 4: Slider limit [0, 10] contradicted by equality distance 25
    const c4 = solveAssemblyMatesV2(
      [
        { id: 'G', grounded: true, initialPose: identitySE3() },
        { id: 'B', grounded: false, initialPose: makeTransform(12, 0, 0) },
      ],
      [
        { id: 'c4-lim', kind: 'limits', a: fX('G'), b: fX('B'), limits: { kind: 'linear', min: 0, max: 10 } },
        { id: 'c4-d25', kind: 'distance', a: fX('G'), b: fX('B'), distanceMm: 25 },
      ],
    );
    expect(c4.status).toBe('conflicting');
    expect(c4.minimalConflictingMateIds).toEqual(['c4-lim', 'c4-d25']);

    // Conflict 5: Ground-to-ground violated mate
    const c5 = solveAssemblyMatesV2(
      [
        { id: 'G1', grounded: true, initialPose: identitySE3() },
        { id: 'G2', grounded: true, initialPose: makeTransform(0, 0, 20) },
      ],
      [{ id: 'c5-ground', kind: 'distance', a: fZ('G1'), b: fZ('G2'), distanceMm: 5 }],
    );
    expect(c5.status).toBe('conflicting');
    expect(c5.minimalConflictingMateIds).toEqual(['c5-ground']);

    // --- 5 Redundant Fault Fixtures (converged === true + exact redundantMateIds) ---
    // Redundant 1: Duplicate coincident
    const r1 = solveAssemblyMatesV2(
      [
        { id: 'G', grounded: true, initialPose: identitySE3() },
        { id: 'B', grounded: false, initialPose: makeTransform(2, 3, 5, 0.1, -0.1, 0) },
      ],
      [
        { id: 'r1-coinc-1', kind: 'coincident', a: fZ('G'), b: fZ('B') },
        { id: 'r1-coinc-2', kind: 'coincident', a: fZ('G'), b: fZ('B') },
      ],
    );
    expect(r1.converged).toBe(true);
    expect(r1.redundantMateIds).toEqual(['r1-coinc-2']);

    // Redundant 2: Parallel implied by revolute
    const r2 = solveAssemblyMatesV2(
      [
        { id: 'G', grounded: true, initialPose: identitySE3() },
        { id: 'B', grounded: false, initialPose: makeTransform(1, -2, 3, 0.2, 0.1, 0.4) },
      ],
      [
        { id: 'r2-rev', kind: 'revolute', a: fZ('G'), b: fZ('B') },
        { id: 'r2-par', kind: 'parallel', a: fZ('G'), b: fZ('B') },
      ],
    );
    expect(r2.converged).toBe(true);
    expect(r2.redundantMateIds).toEqual(['r2-par']);

    // Redundant 3: Coincident implied by rigid
    const r3 = solveAssemblyMatesV2(
      [
        { id: 'G', grounded: true, initialPose: identitySE3() },
        { id: 'B', grounded: false, initialPose: makeTransform(4, -1, 2, 0.1, 0.2, 0.3) },
      ],
      [
        { id: 'r3-rigid', kind: 'rigid', a: fZ('G'), b: fZ('B') },
        { id: 'r3-coinc', kind: 'coincident', a: fZ('G'), b: fZ('B') },
      ],
    );
    expect(r3.converged).toBe(true);
    expect(r3.redundantMateIds).toEqual(['r3-coinc']);

    // Redundant 4: Duplicate planar distance
    const r4 = solveAssemblyMatesV2(
      [
        { id: 'G', grounded: true, initialPose: identitySE3() },
        { id: 'B', grounded: false, initialPose: makeTransform(0, 0, 2) },
      ],
      [
        { id: 'r4-d1', kind: 'distance', a: fZ('G'), b: fZ('B'), distanceMm: 10 },
        { id: 'r4-d2', kind: 'distance', a: fZ('G'), b: fZ('B'), distanceMm: 10 },
      ],
    );
    expect(r4.converged).toBe(true);
    expect(r4.redundantMateIds).toEqual(['r4-d2']);

    // Redundant 5: Ball joint implied by rigid
    const r5 = solveAssemblyMatesV2(
      [
        { id: 'G', grounded: true, initialPose: identitySE3() },
        { id: 'B', grounded: false, initialPose: makeTransform(3, 4, 5, 0.2, -0.2, 0.1) },
      ],
      [
        { id: 'r5-rigid', kind: 'rigid', a: fZ('G'), b: fZ('B') },
        { id: 'r5-ball', kind: 'ball', a: fZ('G'), b: fZ('B') },
      ],
    );
    expect(r5.converged).toBe(true);
    expect(r5.redundantMateIds).toEqual(['r5-ball']);
  });

  it('serializes AssemblyDocument with mates deterministically, applies poses immutably, and rejects invalid inputs', () => {
    const baseDoc: AssemblyDocument = {
      id: 'mate-doc-1',
      name: 'Mated Subassembly',
      precisionProfile: 'horology',
      rootAssemblyId: 'root',
      parts: {
        plate: {
          id: 'plate',
          name: 'Baseplate',
          material: { id: 'brass', name: 'Brass', densityGPerCm3: 8.44 },
        },
        gear: {
          id: 'gear',
          name: 'Spur Gear',
          material: { id: 'steel', name: 'Steel', densityGPerCm3: 8.0 },
        },
      },
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: [
            {
              id: 'p1',
              name: 'Base',
              targetKind: 'part',
              targetId: 'plate',
              transform: identitySE3(),
              grounded: true,
              suppressed: false,
              visible: true,
            },
            {
              id: 'g1',
              name: 'Gear1',
              targetKind: 'part',
              targetId: 'gear',
              transform: makeTransform(12, 3, -1, 0, 0, 0.25),
              grounded: false,
              suppressed: false,
              visible: true,
            },
          ],
          mates: [
            {
              id: 'm-rev',
              kind: 'revolute',
              a: { bodyId: 'p1', origin: [10, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
              b: { bodyId: 'g1', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
              limits: { kind: 'angular', min: 0, max: Math.PI },
            },
          ],
        },
      },
    };

    const jsonA = serializeAssemblyDocument(baseDoc);
    const jsonB = serializeAssemblyDocument(baseDoc);
    expect(jsonA).toBe(jsonB);

    const restored = deserializeAssemblyDocument(jsonA);
    validateAssemblyDocument(restored);
    expect(restored.assemblies['root']!.mates).toHaveLength(1);
    expect(serializeAssemblyDocument(restored)).toBe(jsonA);

    // Reject corrupted non-orthonormal SE(3) rotation on load
    const badJson = jsonA.replace('"rotation": [\n              1,', '"rotation": [\n              2,');
    expect(() => deserializeAssemblyDocument(badJson)).toThrow(AssemblyDagError);

    // Immutable applySolvedPosesToAssembly does not mutate baseDoc
    const solved = solveAssemblyMatesV2(
      [
        { id: 'p1', grounded: true, initialPose: baseDoc.assemblies['root']!.children[0]!.transform },
        { id: 'g1', grounded: false, initialPose: baseDoc.assemblies['root']!.children[1]!.transform },
      ],
      baseDoc.assemblies['root']!.mates!,
    );
    expect(solved.converged).toBe(true);
    const origX = baseDoc.assemblies['root']!.children[1]!.transform.translation[0]!;
    const updatedDoc = applySolvedPosesToAssembly(baseDoc, solved.poses);
    expect(baseDoc.assemblies['root']!.children[1]!.transform.translation[0]!).toBe(origX);
    expect(updatedDoc.assemblies['root']!.children[1]!.transform.translation[0]!).toBeCloseTo(10, 6);
    expect(transformPointSE3(updatedDoc.assemblies['root']!.children[1]!.transform, [0, 0, 0])[0]).toBeCloseTo(10, 6);

    // Structured validation guards (min > max, zero radius, invalid cam, zero gear ratio)
    const twoBodies: readonly RigidBodyInput[] = [
      { id: 'A', grounded: true, initialPose: identitySE3() },
      { id: 'B', grounded: false, initialPose: identitySE3() },
    ];
    const fA: MateLocalFrame = { bodyId: 'A', origin: [0, 0, 0], axis: [0, 0, 1] };
    const fB: MateLocalFrame = { bodyId: 'B', origin: [0, 0, 0], axis: [0, 0, 1] };

    expect(() =>
      solveAssemblyMatesV2(twoBodies, [
        { id: 'bad-lim', kind: 'limits', a: fA, b: fB, limits: { kind: 'linear', min: 10, max: 5 } },
      ]),
    ).toThrow(AssemblyMathError);
    expect(() =>
      solveAssemblyMatesV2(twoBodies, [
        {
          id: 'bad-tan',
          kind: 'tangent',
          a: fA,
          b: fB,
          tangentA: { kind: 'sphere', radiusMm: 0 },
          tangentB: { kind: 'plane' },
        },
      ]),
    ).toThrow(AssemblyMathError);
    expect(() =>
      solveAssemblyMatesV2(twoBodies, [
        {
          id: 'bad-cam',
          kind: 'cam_follower',
          a: fA,
          b: fB,
          camProfile: { baseRadiusMm: 0, followerRollerRadiusMm: 2, segments: SAMPLE_CAM_PROFILE.segments },
        },
      ]),
    ).toThrow(AssemblyMathError);
    expect(() =>
      solveAssemblyMatesV2(twoBodies, [
        { id: 'bad-gear', kind: 'gear_ratio', a: fA, b: fB, gearRatio: 0 },
      ]),
    ).toThrow(AssemblyMathError);
  });
});
