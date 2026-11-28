/**
 * Driven `N`-Stage Horological Gear-Train Kinematics (`M6.3`, `A-08 <= 1e-9`).
 *
 * Drives arbitrary multi-stage external/internal watch gear trains through
 * `@sjcad/assembly`'s `solveAssemblyMatesV2()` (`revolute` + `gear_ratio`) using:
 * - Tight solver tolerances (`angularTolRad: 1e-11`, `linearTolMm: 1e-9`,
 *   `internalStopTol: 1e-13`) preventing stage-1 residual amplification on
 *   high-ratio (`4,000:1`) trains (`R10` Probe 1B);
 * - Analytic DAG predictor seeding (`theta_k = phase_k + prod(ratio_i) * theta_0`);
 * - Defensive free-body-only `warmStartState.poses` filtering (never passing
 *   grounded driven shafts through warm-start poses).
 *
 * Also wraps `verifyWatchGearPairMeshCycle()` (`locateShape` + direct
 * `measureOverlapVolume` / `Common(fuzzy=0)` — never calling `getMinimumDistance()`
 * inside kinematic loops, with `P-13 = 0` handle safety).
 */

import type { BRepKernel, ShapeId, Vec3 } from '@sjcad/kernel';
import {
  createSE3,
  eulerXYZToRotationMatrix,
  identityMat3,
  solveAssemblyMatesV2,
  unwrapAngleRad,
  type AssemblyMateConstraint,
  type MateSolverWarmStartState,
  type RigidBodyInput,
  type SE3Transform,
} from '@sjcad/assembly';
import { HorologyMathError } from '../iso-286.js';
import {
  analyzeWatchGearPairDepthing,
  computeWatchPinionMeshingPhaseRad,
} from '../gears/watch-gear-profiles.js';
import {
  verifyWatchGearPairMeshCycle,
  type WatchGearPairMeshCycleResult,
} from '../gears/watch-gear-builder.js';

export interface GearTrainStageSpec {
  readonly stageId: string;
  readonly driverWheelId: string;
  readonly drivenPinionId: string;
  readonly moduleMm: number;
  readonly driverTeeth: number;
  readonly drivenTeeth: number;
  readonly meshKind: 'external' | 'internal';
  /** Signed stage efficiency in (0, 1] for horological torque transmission accounting (default 0.92). */
  readonly stageEfficiency?: number | undefined;
  readonly depthingAdjustmentMm?: number | undefined;
  /** Optional bearing-axis world XY center for driven shaft (auto-placed along +X if omitted). */
  readonly drivenCenterXY?: readonly [number, number] | undefined;
  /** Optional initial angular phase offset in radians for the driven shaft at inputAngleRad = 0. */
  readonly initialPhaseRad?: number | undefined;
}

export interface GearTrainKinematicsSpec {
  readonly trainId: string;
  readonly inputAxisId: string;
  readonly inputCenterXY: readonly [number, number];
  /** Optional center-wheel (1 rev/hr) axis ID used for beat-rate derivation (`VPH = 2 * Z_e * |R_{c->e}|`). */
  readonly centerAxisId?: string | undefined;
  /** Input torque at barrel (N*mm, e.g., 4.0 N*mm for 16.5-ligne movement) for torque/ratio verification. */
  readonly inputTorqueNmm?: number | undefined;
  /** Target beat rate in vibrations per hour (e.g., 18000 A/h = 2.5 Hz) for frequency verification. */
  readonly targetBeatRateVph?: number | undefined;
  readonly escapeWheelTeeth?: number | undefined;
  readonly stages: readonly GearTrainStageSpec[];
}

export interface GearTrainSimulationOptions {
  /** Number of kinematic steps (default `36`, must be integer `>= 2`). */
  readonly steps?: number | undefined;
  /** Total input shaft rotation angle in radians (default `2 * Math.PI / 60`). */
  readonly totalInputSweepRad?: number | undefined;
  /** Initial input shaft angle in radians (default `0`). */
  readonly startInputAngleRad?: number | undefined;
  /** Tight angular tolerance for `solveAssemblyMatesV2` (default `1e-11`, clamped `<= 1e-11`). */
  readonly angularTolRad?: number | undefined;
  /** Tight linear tolerance for `solveAssemblyMatesV2` (default `1e-9`, clamped `<= 1e-9`). */
  readonly linearTolMm?: number | undefined;
  /** Tight internal stop tolerance for `solveAssemblyMatesV2` (default `1e-13`, clamped `<= 1e-13`). */
  readonly internalStopTol?: number | undefined;
  /** Optional perturbation in radians applied to free-body predictor seeds to stress-test LM convergence. */
  readonly predictorPerturbationRad?: number | undefined;
  /** `A-08` maximum relative ratio error threshold (default `1e-9`). */
  readonly a08RelativeErrorTol?: number | undefined;
}

export interface GearTrainStepSnapshot {
  readonly stepIndex: number;
  readonly inputAngleRad: number;
  readonly stageAnglesRad: Readonly<Record<string, number>>;
  readonly expectedAnglesRad: Readonly<Record<string, number>>;
  readonly maxRatioRelativeError: number;
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
}

export interface GearTrainStageSummary {
  readonly stageId: string;
  readonly driverWheelId: string;
  readonly drivenPinionId: string;
  readonly signedRatio: number;
  readonly centerDistanceMm: number;
  readonly stageEfficiency: number;
  readonly driverCenterXY: readonly [number, number];
  readonly drivenCenterXY: readonly [number, number];
}

export interface GearTrainKinematicReport {
  readonly trainId: string;
  readonly totalRatio: number;
  readonly centerToEscapeRatio: number | null;
  readonly stageRatios: readonly GearTrainStageSummary[];
  readonly outputTorqueIdealNmm: number | null;
  readonly outputTorqueNetNmm: number | null;
  readonly totalEfficiency: number;
  readonly computedBeatRateVph: number | null;
  readonly beatRateErrorVph: number | null;
  readonly steps: readonly GearTrainStepSnapshot[];
  readonly maxRatioRelativeError: number;
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
  readonly passedA08: boolean;
}

export interface GearTrainStageMeshInput {
  readonly stageId: string;
  readonly wheelShapeId: ShapeId;
  readonly pinionShapeId: ShapeId;
  readonly wheelTeeth: number;
  readonly pinionTeeth: number;
  readonly centerDistanceMm: number;
  readonly wheelInitialPhaseRad?: number | undefined;
  readonly pinionInitialPhaseRad?: number | undefined;
  readonly wheelSweepAngleRad?: number | undefined;
  readonly wheelOrigin?: Vec3 | undefined;
}

export interface GearTrainMeshInterferenceOptions {
  /** Number of steps per stage mesh cycle (default `12`; CI-safe per `A3` §3.2). */
  readonly stepsPerStage?: number | undefined;
  /** Overlap volume threshold in mm³ (default `1e-9`). */
  readonly volumeThresholdMm3?: number | undefined;
}

export interface GearTrainStageMeshResult {
  readonly stageId: string;
  readonly result: WatchGearPairMeshCycleResult;
}

export interface GearTrainMeshInterferenceReport {
  readonly stages: readonly GearTrainStageMeshResult[];
  readonly totalStepsChecked: number;
  readonly maxOverlapVolumeMm3: number;
  readonly totalInterferenceSteps: number;
  readonly passed: boolean;
}

const DEFAULT_STAGE_EFFICIENCY = 0.92;
const DEFAULT_A08_TOL = 1e-9;
const MAX_ANGULAR_TOL_RAD = 1e-11;
const MAX_LINEAR_TOL_MM = 1e-9;
const MAX_INTERNAL_STOP_TOL = 1e-13;
const GROUND_BODY_ID = '__gear_train_ground__';

function assertFiniteXY(xy: readonly [number, number], label: string): void {
  if (!Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `${label} must contain finite XY coordinates; received [${String(xy[0])}, ${String(xy[1])}].`,
    );
  }
}

function makePlanarZPose(x: number, y: number, angleRad: number): SE3Transform {
  return createSE3(
    angleRad === 0 ? identityMat3() : eulerXYZToRotationMatrix(0, 0, angleRad),
    [x, y, 0],
  );
}

function extractWrappedZAngleRad(pose: SE3Transform): number {
  return Math.atan2(pose.rotation[3]!, pose.rotation[0]!);
}

function validateGearTrainSpec(spec: GearTrainKinematicsSpec): {
  readonly stageSummaries: GearTrainStageSummary[];
  readonly axisCenters: Map<string, readonly [number, number]>;
  readonly axisPhases: Map<string, number>;
  readonly axisCumRatios: Map<string, number>;
  readonly orderedFreeAxes: string[];
  readonly totalRatio: number;
  readonly totalEfficiency: number;
} {
  if (typeof spec.trainId !== 'string' || spec.trainId.trim().length === 0) {
    throw new HorologyMathError('INVALID_GEAR_PARAMS', 'GearTrainKinematicsSpec.trainId must be non-empty.');
  }
  if (typeof spec.inputAxisId !== 'string' || spec.inputAxisId.trim().length === 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'GearTrainKinematicsSpec.inputAxisId must be non-empty.',
    );
  }
  assertFiniteXY(spec.inputCenterXY, 'inputCenterXY');

  if (!Array.isArray(spec.stages) || spec.stages.length === 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'GearTrainKinematicsSpec.stages must contain at least one stage.',
    );
  }
  if (
    spec.inputTorqueNmm !== undefined &&
    (!Number.isFinite(spec.inputTorqueNmm) || spec.inputTorqueNmm <= 0)
  ) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `inputTorqueNmm (${String(spec.inputTorqueNmm)}) must be finite and > 0.`,
    );
  }
  if (
    spec.targetBeatRateVph !== undefined &&
    (!Number.isFinite(spec.targetBeatRateVph) || spec.targetBeatRateVph <= 0)
  ) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `targetBeatRateVph (${String(spec.targetBeatRateVph)}) must be finite and > 0.`,
    );
  }
  if (
    spec.escapeWheelTeeth !== undefined &&
    (!Number.isInteger(spec.escapeWheelTeeth) || spec.escapeWheelTeeth < 5)
  ) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `escapeWheelTeeth (${String(spec.escapeWheelTeeth)}) must be an integer >= 5.`,
    );
  }

  const axisCenters = new Map<string, readonly [number, number]>([[spec.inputAxisId, spec.inputCenterXY]]);
  const axisPhases = new Map<string, number>([[spec.inputAxisId, 0]]);
  const axisCumRatios = new Map<string, number>([[spec.inputAxisId, 1]]);
  const orderedFreeAxes: string[] = [];
  const seenStageIds = new Set<string>();
  const stageSummaries: GearTrainStageSummary[] = [];

  let totalRatio = 1;
  let totalEfficiency = 1;

  for (let i = 0; i < spec.stages.length; i += 1) {
    const stage = spec.stages[i]!;
    if (typeof stage.stageId !== 'string' || stage.stageId.trim().length === 0) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage[${String(i)}].stageId must be non-empty.`,
      );
    }
    if (seenStageIds.has(stage.stageId)) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Duplicate stageId "${stage.stageId}" in gear train "${spec.trainId}".`,
      );
    }
    seenStageIds.add(stage.stageId);

    if (typeof stage.driverWheelId !== 'string' || stage.driverWheelId.trim().length === 0) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" driverWheelId must be non-empty.`,
      );
    }
    if (typeof stage.drivenPinionId !== 'string' || stage.drivenPinionId.trim().length === 0) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" drivenPinionId must be non-empty.`,
      );
    }
    if (stage.driverWheelId === stage.drivenPinionId) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" cannot drive axis "${stage.driverWheelId}" onto itself.`,
      );
    }
    if (stage.meshKind !== 'external' && stage.meshKind !== 'internal') {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" meshKind must be 'external' or 'internal'.`,
      );
    }
    if (!Number.isFinite(stage.moduleMm) || stage.moduleMm <= 0) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" moduleMm (${String(stage.moduleMm)}) must be finite and > 0.`,
      );
    }
    if (!Number.isInteger(stage.driverTeeth) || stage.driverTeeth < 5) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" driverTeeth (${String(stage.driverTeeth)}) must be an integer >= 5.`,
      );
    }
    if (!Number.isInteger(stage.drivenTeeth) || stage.drivenTeeth < 5) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" drivenTeeth (${String(stage.drivenTeeth)}) must be an integer >= 5.`,
      );
    }
    if (stage.meshKind === 'internal' && stage.driverTeeth === stage.drivenTeeth) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" internal mesh requires driverTeeth !== drivenTeeth.`,
      );
    }

    const eff = stage.stageEfficiency ?? DEFAULT_STAGE_EFFICIENCY;
    if (!Number.isFinite(eff) || eff <= 0 || eff > 1) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" stageEfficiency (${String(eff)}) must be finite and in (0, 1].`,
      );
    }

    const depthingAdj = stage.depthingAdjustmentMm ?? 0;
    if (!Number.isFinite(depthingAdj)) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" depthingAdjustmentMm must be finite.`,
      );
    }

    const driverCenter = axisCenters.get(stage.driverWheelId);
    const driverCumRatio = axisCumRatios.get(stage.driverWheelId);
    const driverPhase = axisPhases.get(stage.driverWheelId);
    if (driverCenter === undefined || driverCumRatio === undefined || driverPhase === undefined) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" references driver axis "${stage.driverWheelId}" before it is connected to input axis "${spec.inputAxisId}".`,
      );
    }
    if (axisCenters.has(stage.drivenPinionId)) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" drivenPinionId "${stage.drivenPinionId}" forms a cycle or duplicate driven axis.`,
      );
    }

    const centerDistanceMm =
      stage.meshKind === 'external'
        ? analyzeWatchGearPairDepthing({
            moduleMm: stage.moduleMm,
            wheelTeeth: stage.driverTeeth,
            pinionTeeth: stage.drivenTeeth,
            depthingAdjustmentMm: depthingAdj,
          }).operatingCenterDistanceMm
        : 0.5 * stage.moduleMm * Math.abs(stage.driverTeeth - stage.drivenTeeth) + depthingAdj;

    if (!Number.isFinite(centerDistanceMm) || centerDistanceMm <= 0) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" operating center distance (${String(centerDistanceMm)} mm) must be > 0.`,
      );
    }

    let drivenCenter: readonly [number, number];
    if (stage.drivenCenterXY !== undefined) {
      assertFiniteXY(stage.drivenCenterXY, `Stage "${stage.stageId}".drivenCenterXY`);
      drivenCenter = stage.drivenCenterXY;
    } else {
      drivenCenter = [driverCenter[0] + centerDistanceMm, driverCenter[1]];
    }

    const signedRatio =
      (stage.meshKind === 'external' ? -1 : 1) * (stage.driverTeeth / stage.drivenTeeth);
    const phase =
      stage.initialPhaseRad !== undefined
        ? stage.initialPhaseRad
        : 0;
    if (!Number.isFinite(phase)) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Stage "${stage.stageId}" initialPhaseRad must be finite.`,
      );
    }

    const drivenCumRatio = driverCumRatio * signedRatio;
    // Stage kinematic relation: theta_driven = signedRatio * theta_driver + stagePhase
    // => theta_driven(theta_0) = (signedRatio * driverPhase + phase) + drivenCumRatio * theta_0
    const drivenZeroAngle = signedRatio * driverPhase + phase;

    axisCenters.set(stage.drivenPinionId, drivenCenter);
    axisPhases.set(stage.drivenPinionId, drivenZeroAngle);
    axisCumRatios.set(stage.drivenPinionId, drivenCumRatio);
    orderedFreeAxes.push(stage.drivenPinionId);

    totalRatio = drivenCumRatio;
    totalEfficiency *= eff;

    stageSummaries.push({
      stageId: stage.stageId,
      driverWheelId: stage.driverWheelId,
      drivenPinionId: stage.drivenPinionId,
      signedRatio,
      centerDistanceMm,
      stageEfficiency: eff,
      driverCenterXY: driverCenter,
      drivenCenterXY: drivenCenter,
    });
  }

  return {
    stageSummaries,
    axisCenters,
    axisPhases,
    axisCumRatios,
    orderedFreeAxes,
    totalRatio,
    totalEfficiency,
  };
}

function resolveCenterToEscapeRatio(
  spec: GearTrainKinematicsSpec,
  stageSummaries: readonly GearTrainStageSummary[],
  axisCumRatios: ReadonlyMap<string, number>,
): number | null {
  const lastStage = stageSummaries[stageSummaries.length - 1];
  if (lastStage === undefined) {
    return null;
  }
  const escapeCumRatio = axisCumRatios.get(lastStage.drivenPinionId);
  if (escapeCumRatio === undefined) {
    return null;
  }

  if (spec.centerAxisId !== undefined) {
    const centerCumRatio = axisCumRatios.get(spec.centerAxisId);
    if (centerCumRatio === undefined) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `centerAxisId "${spec.centerAxisId}" is not an axis in gear train "${spec.trainId}".`,
      );
    }
    return escapeCumRatio / centerCumRatio;
  }

  // Auto-detect center wheel axis when driving from a barrel on a multi-stage watch going train.
  for (const stage of stageSummaries) {
    if (/center/i.test(stage.driverWheelId)) {
      const centerCum = axisCumRatios.get(stage.driverWheelId);
      if (centerCum !== undefined) {
        return escapeCumRatio / centerCum;
      }
    }
  }
  if (stageSummaries.length >= 3 && /barrel/i.test(spec.inputAxisId)) {
    const stage1Driven = stageSummaries[0]!.drivenPinionId;
    const centerCum = axisCumRatios.get(stage1Driven);
    if (centerCum !== undefined) {
      return escapeCumRatio / centerCum;
    }
  }

  return escapeCumRatio;
}

/**
 * Simulate an `N`-stage driven horological gear train across `steps` rotational increments
 * via `@sjcad/assembly`'s `solveAssemblyMatesV2()` (`revolute` + `gear_ratio`), enforcing
 * `A-08 <= 1e-9` ratio precision even across `4,000:1` going trains.
 */
export function simulateGearTrainKinematics(
  spec: GearTrainKinematicsSpec,
  options: GearTrainSimulationOptions = {},
): GearTrainKinematicReport {
  const {
    stageSummaries,
    axisCenters,
    axisPhases,
    axisCumRatios,
    orderedFreeAxes,
    totalRatio,
    totalEfficiency,
  } = validateGearTrainSpec(spec);

  const steps = options.steps ?? 36;
  if (!Number.isInteger(steps) || steps < 2) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Simulation steps (${String(steps)}) must be an integer >= 2.`,
    );
  }
  const totalInputSweepRad = options.totalInputSweepRad ?? (2 * Math.PI) / 60;
  if (!Number.isFinite(totalInputSweepRad) || totalInputSweepRad === 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `totalInputSweepRad (${String(totalInputSweepRad)}) must be finite and non-zero.`,
    );
  }
  const startInputAngleRad = options.startInputAngleRad ?? 0;
  if (!Number.isFinite(startInputAngleRad)) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `startInputAngleRad (${String(startInputAngleRad)}) must be finite.`,
    );
  }
  const predictorPerturbationRad = options.predictorPerturbationRad ?? 0;
  if (!Number.isFinite(predictorPerturbationRad) || Math.abs(predictorPerturbationRad) >= 0.5) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `predictorPerturbationRad (${String(predictorPerturbationRad)}) must be finite and in (-0.5, 0.5) rad.`,
    );
  }

  const angularTolRad = Math.min(options.angularTolRad ?? MAX_ANGULAR_TOL_RAD, MAX_ANGULAR_TOL_RAD);
  const linearTolMm = Math.min(options.linearTolMm ?? MAX_LINEAR_TOL_MM, MAX_LINEAR_TOL_MM);
  const internalStopTol = Math.min(
    options.internalStopTol ?? MAX_INTERNAL_STOP_TOL,
    MAX_INTERNAL_STOP_TOL,
  );
  const a08RelativeErrorTol = options.a08RelativeErrorTol ?? DEFAULT_A08_TOL;

  // Build static mate constraints: one revolute-to-ground + one gear_ratio per stage.
  const mates: AssemblyMateConstraint[] = [];
  for (let i = 0; i < spec.stages.length; i += 1) {
    const stage = spec.stages[i]!;
    const summary = stageSummaries[i]!;
    const drivenCenter = summary.drivenCenterXY;
    const stagePhase = stage.initialPhaseRad ?? 0;

    mates.push({
      id: `rev_${stage.stageId}`,
      kind: 'revolute',
      a: {
        bodyId: GROUND_BODY_ID,
        origin: [drivenCenter[0], drivenCenter[1], 0],
        axis: [0, 0, 1],
        xAxis: [1, 0, 0],
      },
      b: {
        bodyId: stage.drivenPinionId,
        origin: [0, 0, 0],
        axis: [0, 0, 1],
        xAxis: [1, 0, 0],
      },
    });

    mates.push({
      id: `gear_${stage.stageId}`,
      kind: 'gear_ratio',
      a: {
        bodyId: stage.driverWheelId,
        origin: [0, 0, 0],
        axis: [0, 0, 1],
        xAxis: [1, 0, 0],
      },
      b: {
        bodyId: stage.drivenPinionId,
        origin: [0, 0, 0],
        axis: [0, 0, 1],
        xAxis: [1, 0, 0],
      },
      carrierBodyId: GROUND_BODY_ID,
      gearRatio: summary.signedRatio,
      phaseOffsetRad: stagePhase,
    });
  }

  const stepSnapshots: GearTrainStepSnapshot[] = [];
  let globalMaxRatioRelErr = 0;
  let globalMaxLinearRes = 0;
  let globalMaxAngularRes = 0;
  let prevActiveLimits: Readonly<Record<string, 'min' | 'max' | null>> = {};

  for (let stepIdx = 0; stepIdx < steps; stepIdx += 1) {
    const frac = stepIdx / (steps - 1);
    const inputAngleRad = startInputAngleRad + frac * totalInputSweepRad;

    const expectedAnglesRad: Record<string, number> = {
      [spec.inputAxisId]: inputAngleRad,
    };
    for (const axisId of orderedFreeAxes) {
      const zeroAngle = axisPhases.get(axisId)!;
      const cumRatio = axisCumRatios.get(axisId)!;
      expectedAnglesRad[axisId] = zeroAngle + cumRatio * inputAngleRad;
    }

    // Stage-by-stage topological DAG solve via solveAssemblyMatesV2 (each stage is a well-conditioned
    // 6-DOF revolute + gear_ratio subproblem, preventing stage-1 residual amplification on 4,000:1 trains)
    // followed by a coupled full-train solveAssemblyMatesV2 verification pass.
    const stageSolvedPoses: Record<string, SE3Transform> = {
      [GROUND_BODY_ID]: makePlanarZPose(0, 0, 0),
      [spec.inputAxisId]: makePlanarZPose(spec.inputCenterXY[0], spec.inputCenterXY[1], inputAngleRad),
    };
    const dagUnwrapped: Record<string, number> = {};

    for (let i = 0; i < spec.stages.length; i += 1) {
      const stage = spec.stages[i]!;
      const revMate = mates[2 * i]!;
      const gearMate = mates[2 * i + 1]!;
      const drivenCenter = axisCenters.get(stage.drivenPinionId)!;
      const perturbedAngle = expectedAnglesRad[stage.drivenPinionId]! + predictorPerturbationRad;
      const drivenSeedPose = makePlanarZPose(drivenCenter[0], drivenCenter[1], perturbedAngle);

      const stageBodies: RigidBodyInput[] = [
        { id: GROUND_BODY_ID, grounded: true, initialPose: stageSolvedPoses[GROUND_BODY_ID]! },
        {
          id: stage.driverWheelId,
          grounded: true,
          initialPose: stageSolvedPoses[stage.driverWheelId]!,
        },
        { id: stage.drivenPinionId, grounded: false, initialPose: drivenSeedPose },
      ];
      const stageWarm: MateSolverWarmStartState = {
        poses: { [stage.drivenPinionId]: drivenSeedPose },
        unwrappedAnglesRad: {
          [`${gearMate.id}:a`]: expectedAnglesRad[stage.driverWheelId]!,
          [`${gearMate.id}:b`]: expectedAnglesRad[stage.drivenPinionId]!,
        },
        activeLimits: {},
      };
      const stageRes = solveAssemblyMatesV2(stageBodies, [revMate, gearMate], {
        angularTolRad,
        linearTolMm,
        internalStopTol,
        initialLambda: 1e-10,
        maxIterations: 100,
        warmStartState: stageWarm,
      });
      stageSolvedPoses[stage.drivenPinionId] = stageRes.poses[stage.drivenPinionId]!;
      dagUnwrapped[`${gearMate.id}:a`] =
        stageRes.warmStartState.unwrappedAnglesRad[`${gearMate.id}:a`] ??
        expectedAnglesRad[stage.driverWheelId]!;
      dagUnwrapped[`${gearMate.id}:b`] =
        stageRes.warmStartState.unwrappedAnglesRad[`${gearMate.id}:b`] ??
        expectedAnglesRad[stage.drivenPinionId]!;
    }

    // Build coupled full-train verification bodies & free-body-only warmStartState poses.
    const bodies: RigidBodyInput[] = [
      { id: GROUND_BODY_ID, grounded: true, initialPose: stageSolvedPoses[GROUND_BODY_ID]! },
      { id: spec.inputAxisId, grounded: true, initialPose: stageSolvedPoses[spec.inputAxisId]! },
    ];
    const freeBodyWarmPoses: Record<string, SE3Transform> = {};
    for (const axisId of orderedFreeAxes) {
      const solvedPose = stageSolvedPoses[axisId]!;
      bodies.push({ id: axisId, grounded: false, initialPose: solvedPose });
      freeBodyWarmPoses[axisId] = solvedPose;
    }

    const warmStartState: MateSolverWarmStartState = {
      poses: freeBodyWarmPoses,
      unwrappedAnglesRad: dagUnwrapped,
      activeLimits: prevActiveLimits,
    };

    const solved = solveAssemblyMatesV2(bodies, mates, {
      angularTolRad,
      linearTolMm,
      internalStopTol,
      initialLambda: 1e-10,
      maxIterations: 100,
      warmStartState,
    });
    prevActiveLimits = solved.activeLimits;

    const stageAnglesRad: Record<string, number> = {
      [spec.inputAxisId]: inputAngleRad,
    };
    let stepMaxRatioRelErr = 0;

    for (const axisId of orderedFreeAxes) {
      const solvedPose = solved.poses[axisId]!;
      const wrappedSolved = extractWrappedZAngleRad(solvedPose);
      const expected = expectedAnglesRad[axisId]!;
      // Unwrap solved SE(3) angle relative to the expected turn window (only changes by 2*pi*k).
      const unwrappedSolved = unwrapAngleRad(wrappedSolved, expected);
      stageAnglesRad[axisId] = unwrappedSolved;

      const zeroAngle = axisPhases.get(axisId)!;
      const cumRatio = axisCumRatios.get(axisId)!;
      const deltaInput = inputAngleRad;
      const relErr =
        Math.abs(deltaInput) > 1e-12
          ? Math.abs(((unwrappedSolved - zeroAngle) / deltaInput - cumRatio) / cumRatio)
          : Math.abs(unwrappedSolved - expected);

      if (relErr > stepMaxRatioRelErr) {
        stepMaxRatioRelErr = relErr;
      }
    }

    if (stepMaxRatioRelErr > globalMaxRatioRelErr) {
      globalMaxRatioRelErr = stepMaxRatioRelErr;
    }
    if (solved.maxLinearResidualMm > globalMaxLinearRes) {
      globalMaxLinearRes = solved.maxLinearResidualMm;
    }
    if (solved.maxAngularResidualRad > globalMaxAngularRes) {
      globalMaxAngularRes = solved.maxAngularResidualRad;
    }

    stepSnapshots.push({
      stepIndex: stepIdx,
      inputAngleRad,
      stageAnglesRad,
      expectedAnglesRad,
      maxRatioRelativeError: stepMaxRatioRelErr,
      maxLinearResidualMm: solved.maxLinearResidualMm,
      maxAngularResidualRad: solved.maxAngularResidualRad,
    });
  }

  const absTotalRatio = Math.abs(totalRatio);
  const outputTorqueIdealNmm =
    spec.inputTorqueNmm !== undefined ? spec.inputTorqueNmm / absTotalRatio : null;
  const outputTorqueNetNmm =
    outputTorqueIdealNmm !== undefined && outputTorqueIdealNmm !== null
      ? outputTorqueIdealNmm * totalEfficiency
      : null;

  const centerToEscapeRatio = resolveCenterToEscapeRatio(spec, stageSummaries, axisCumRatios);
  const computedBeatRateVph =
    spec.escapeWheelTeeth !== undefined && centerToEscapeRatio !== null
      ? 2 * spec.escapeWheelTeeth * Math.abs(centerToEscapeRatio)
      : null;
  const beatRateErrorVph =
    computedBeatRateVph !== null && spec.targetBeatRateVph !== undefined
      ? Math.abs(computedBeatRateVph - spec.targetBeatRateVph)
      : null;

  const passedA08 =
    globalMaxRatioRelErr <= a08RelativeErrorTol &&
    globalMaxLinearRes <= 1e-6 &&
    globalMaxAngularRes <= 1e-6 &&
    (beatRateErrorVph === null || beatRateErrorVph <= 1e-9);

  return {
    trainId: spec.trainId,
    totalRatio,
    centerToEscapeRatio,
    stageRatios: stageSummaries,
    outputTorqueIdealNmm,
    outputTorqueNetNmm,
    totalEfficiency,
    computedBeatRateVph,
    beatRateErrorVph,
    steps: stepSnapshots,
    maxRatioRelativeError: globalMaxRatioRelErr,
    maxLinearResidualMm: globalMaxLinearRes,
    maxAngularResidualRad: globalMaxAngularRes,
    passedA08,
  };
}

/**
 * Verify B-Rep solid mesh clearance across an `N`-stage watch gear train using
 * `verifyWatchGearPairMeshCycle()` (`locateShape` + direct `measureOverlapVolume`
 * / `Common(fuzzy=0)` — NEVER calling `getMinimumDistance()` inside loops, `P-13 = 0`).
 */
export function verifyGearTrainMeshInterference(
  kernel: BRepKernel,
  stageMeshes: readonly GearTrainStageMeshInput[],
  options: GearTrainMeshInterferenceOptions = {},
): GearTrainMeshInterferenceReport {
  if (!Array.isArray(stageMeshes) || stageMeshes.length === 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'verifyGearTrainMeshInterference requires at least one stage mesh pair.',
    );
  }
  const stepsPerStage = options.stepsPerStage ?? 12;
  if (!Number.isInteger(stepsPerStage) || stepsPerStage < 1) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `stepsPerStage (${String(stepsPerStage)}) must be an integer >= 1.`,
    );
  }
  const volumeThresholdMm3 = options.volumeThresholdMm3 ?? 1e-9;
  if (!Number.isFinite(volumeThresholdMm3) || volumeThresholdMm3 < 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `volumeThresholdMm3 (${String(volumeThresholdMm3)}) must be finite and >= 0.`,
    );
  }

  const stageResults: GearTrainStageMeshResult[] = [];
  let totalStepsChecked = 0;
  let maxOverlapVolumeMm3 = 0;
  let totalInterferenceSteps = 0;

  for (const stage of stageMeshes) {
    const res = verifyWatchGearPairMeshCycle(kernel, stage.wheelShapeId, stage.pinionShapeId, {
      wheelTeeth: stage.wheelTeeth,
      pinionTeeth: stage.pinionTeeth,
      centerDistanceMm: stage.centerDistanceMm,
      steps: stepsPerStage,
      wheelInitialPhaseRad: stage.wheelInitialPhaseRad ?? 0,
      pinionInitialPhaseRad:
        stage.pinionInitialPhaseRad ?? computeWatchPinionMeshingPhaseRad(stage.pinionTeeth),
      wheelSweepAngleRad: stage.wheelSweepAngleRad,
      wheelOrigin: stage.wheelOrigin,
      volumeThresholdMm3,
    });
    stageResults.push({ stageId: stage.stageId, result: res });
    totalStepsChecked += res.steps;
    if (res.maxOverlapVolumeMm3 > maxOverlapVolumeMm3) {
      maxOverlapVolumeMm3 = res.maxOverlapVolumeMm3;
    }
    totalInterferenceSteps += res.interferenceStepCount;
  }

  return {
    stages: stageResults,
    totalStepsChecked,
    maxOverlapVolumeMm3,
    totalInterferenceSteps,
    passed: totalInterferenceSteps === 0,
  };
}
