import { AssemblyMathError, type SE3Transform } from './se3.js';
import type {
  MateAxisAlignment,
  MateLocalFrame,
  MateSolveResult,
  MateSolverOptions,
} from './mate-residuals.js';

/** Canonical ordered list of all 19 ADR 011 `A-01` / `G-07` mate constraint kinds. */
export const ALL_ASSEMBLY_MATE_KINDS_V2 = [
  // 11 Core Mates (ADR 007)
  'coincident',
  'concentric',
  'distance',
  'angle',
  'parallel',
  'perpendicular',
  'revolute',
  'slider',
  'cylindrical',
  'gear_ratio',
  'cam_follower',
  // 8 G-07 Mates (ADR 011 A-01)
  'tangent',
  'rigid',
  'planar',
  'ball',
  'pin_slot',
  'limits',
  'rack_pinion',
  'screw',
] as const;

/** All 19 ADR 011 `A-01` / `G-07` mate constraint kinds (`'lock'` aliases `'rigid'` via `lockCurrentOffset: true`). */
export type AssemblyMateKindV2 = (typeof ALL_ASSEMBLY_MATE_KINDS_V2)[number];

/** Inequality travel bounds enforced via projected active-set LM (`limits` mate or joint attachment). */
export interface JointLimitsSpec {
  readonly kind: 'linear' | 'angular';
  /** Minimum allowed signed value (mm for linear, rad for angular). Must satisfy `min <= max`. */
  readonly min: number;
  /** Maximum allowed signed value (mm for linear, rad for angular). */
  readonly max: number;
}

/** Tangent primitive geometry descriptors on a body local frame. */
export type TangentSurfaceSpec =
  | { readonly kind: 'plane' }
  | { readonly kind: 'cylinder'; readonly radiusMm: number }
  | { readonly kind: 'sphere'; readonly radiusMm: number };

/** Supported C1/C2 cam follower displacement laws across `[startAngleRad, endAngleRad]`. */
export type CamLiftLaw = 'dwell' | 'constant_velocity' | 'cycloidal' | 'modified_sine';

/** Cam lift law segment for `cam_follower` mates across `[0, 2*PI)`. */
export interface CamLiftSegment {
  readonly startAngleRad: number;
  readonly endAngleRad: number;
  readonly startLiftMm: number;
  readonly endLiftMm: number;
  readonly law: CamLiftLaw;
}

/** Parametric radial cam profile and roller radius specification (canonical mm / rad). */
export interface CamProfileSpec {
  readonly baseRadiusMm: number;
  readonly followerRollerRadiusMm: number;
  readonly segments: readonly CamLiftSegment[];
}

/** Unified discriminated mate constraint supporting all 19 `A-01` / `G-07` types. */
export interface AssemblyMateConstraint {
  readonly id: string;
  readonly kind: AssemblyMateKindV2;
  readonly suppressed?: boolean | undefined;
  readonly a: MateLocalFrame;
  readonly b: MateLocalFrame;
  /** Optional third carrier body ID for epicyclic/planetary `gear_ratio`, `rack_pinion`, or `cam_follower`. */
  readonly carrierBodyId?: string | undefined;
  readonly alignment?: MateAxisAlignment | undefined;
  // Parameter payloads per kind:
  readonly distanceMm?: number | undefined;
  readonly distanceMode?: 'planar' | 'point-to-point' | undefined;
  readonly alignNormals?: boolean | undefined;
  readonly angleRad?: number | undefined;
  readonly rigidOffset?: SE3Transform | undefined;
  /** When `true` on `'rigid'`, acts as SolidWorks `'lock'` freezing initial relative pose `T_a^{-1} * T_b`. */
  readonly lockCurrentOffset?: boolean | undefined;
  /** Signed ratio `omega_b / omega_a` (e.g. `-(z_a / z_b)` external, `+(z_a / z_b)` internal). */
  readonly gearRatio?: number | undefined;
  /** Pitch radius `R_p` (mm) for `rack_pinion`: `delta_s_b = pitchRadiusMm * delta_theta_a + linearOffsetMm`. */
  readonly pitchRadiusMm?: number | undefined;
  /** Helical pitch `p` (mm/rev) for `screw`: `delta_s = handedness * (pitchMm / (2*PI)) * delta_theta + linearOffsetMm`. */
  readonly screwPitchMm?: number | undefined;
  readonly screwHandedness?: 1 | -1 | undefined;
  readonly phaseOffsetRad?: number | undefined;
  readonly linearOffsetMm?: number | undefined;
  /** Tangent surfaces on bodies A and B + side (`'outside'` external contact or `'inside'` internal contact). */
  readonly tangentA?: TangentSurfaceSpec | undefined;
  readonly tangentB?: TangentSurfaceSpec | undefined;
  readonly tangentSide?: 'outside' | 'inside' | undefined;
  /** Pin-slot parameters: slot axis is frame A's local `xAxis`; optional travel bounds `[slotMinMm, slotMaxMm]` along slot. */
  readonly slotMinMm?: number | undefined;
  readonly slotMaxMm?: number | undefined;
  /** Cam profile & follower mode (`'translating'` along `b.axis` or `'oscillating_lever'`). */
  readonly camProfile?: CamProfileSpec | undefined;
  readonly followerKind?: 'translating' | 'oscillating_lever' | undefined;
  /** Explicit inequality bounds (required for `kind === 'limits'`; optional on `revolute`/`slider`/`cylindrical`/`distance`/`angle`/`pin_slot`). */
  readonly limits?: JointLimitsSpec | undefined;
  /** Optional secondary angular travel bounds on `cylindrical` joints alongside linear axial `limits`. */
  readonly angularLimits?: JointLimitsSpec | undefined;
}

/** Warm-start state carried between interactive drags and `M6.3` kinematic time steps. */
export interface MateSolverWarmStartState {
  readonly poses: Readonly<Record<string, SE3Transform>>;
  /** Unwrapped multi-turn joint angles (rad) keyed by `mateId` (or `${mateId}:a`, `${mateId}:b`). */
  readonly unwrappedAnglesRad: Readonly<Record<string, number>>;
  /** Active inequality bound state keyed by limit channel ID (`'min' | 'max' | null`). */
  readonly activeLimits: Readonly<Record<string, 'min' | 'max' | null>>;
}

/** Per-mate residual error entry for V2 19-mate solver evaluations. */
export interface PerMateErrorV2 {
  readonly mateId: string;
  readonly kind: AssemblyMateKindV2;
  readonly linearErrorMm: number;
  readonly angularErrorRad: number;
}

/** Detailed residual and Jacobian evaluation returned by `evaluateMateSystemV2`. */
export interface MateResidualEvaluationV2 {
  readonly rows: number;
  readonly cols: number;
  readonly residuals: Float64Array;
  readonly jacobian: Float64Array;
  readonly rowUnits: readonly ('linear' | 'angular')[];
  readonly rowMateIds: readonly string[];
  readonly rowKinds: readonly ('equality' | 'limit')[];
  readonly perMateErrors: readonly PerMateErrorV2[];
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
}

/** Configuration options for `solveAssemblyMatesV2`. */
export interface MateSolverV2Options extends MateSolverOptions {
  /** Optional warm-start state carrying multi-turn unwrapped angles and active limit guesses. */
  readonly warmStartState?: MateSolverWarmStartState | undefined;
  /** Maximum active-set KKT outer passes (default `16`). */
  readonly maxActiveSetPasses?: number | undefined;
  /** Tighter internal equality stop target inside LM (default `Math.min(linearTolMm, angularTolRad) * 1e-2`). */
  readonly internalStopTol?: number | undefined;
}

/** Extended diagnostic result returned by `solveAssemblyMatesV2`. */
export interface MateSolveResultV2 extends Omit<MateSolveResult, 'perMateErrors'> {
  readonly perMateErrors: readonly PerMateErrorV2[];
  /** Exact redundant (linearly dependent but satisfied) mate IDs from QR/SVD row analysis. */
  readonly redundantMateIds: readonly string[];
  /** Minimal conflicting mate ID subset when `status === 'conflicting'` (IIS pruning). */
  readonly minimalConflictingMateIds: readonly string[];
  /** Per-body remaining unconstrained DOF count (`0..6`) from null-space column projection. */
  readonly perBodyRemainingDof: Readonly<Record<string, number>>;
  /** Active limit bounds clamped at solution. */
  readonly activeLimits: Readonly<Record<string, 'min' | 'max' | null>>;
  /** Updated warm-start state for next drag or `M6.3` kinematic step. */
  readonly warmStartState: MateSolverWarmStartState;
}

const VALID_MATE_KIND_SET: ReadonlySet<string> = new Set<string>(ALL_ASSEMBLY_MATE_KINDS_V2);

/** Type guard checking whether a string is one of the 19 `AssemblyMateKindV2` kinds. */
export function isAssemblyMateKindV2(kind: string): kind is AssemblyMateKindV2 {
  return VALID_MATE_KIND_SET.has(kind);
}

function assertFiniteNumber(value: number, label: string): void {
  if (!Number.isFinite(value)) {
    throw new AssemblyMathError(
      'INVALID_MATE_INPUT',
      `${label} must be a finite number; received ${String(value)}.`,
    );
  }
}

function assertPositiveFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new AssemblyMathError(
      'INVALID_MATE_INPUT',
      `${label} must be a positive finite number; received ${String(value)}.`,
    );
  }
}

function validateLimitsSpec(limits: JointLimitsSpec, label: string): void {
  if (limits.kind !== 'linear' && limits.kind !== 'angular') {
    throw new AssemblyMathError(
      'INVALID_MATE_INPUT',
      `${label}.kind must be 'linear' or 'angular'; received ${String(limits.kind)}.`,
    );
  }
  assertFiniteNumber(limits.min, `${label}.min`);
  assertFiniteNumber(limits.max, `${label}.max`);
  if (limits.min > limits.max) {
    throw new AssemblyMathError(
      'INVALID_MATE_INPUT',
      `${label} has min (${String(limits.min)}) > max (${String(limits.max)}).`,
    );
  }
}

function validateTangentSurface(spec: TangentSurfaceSpec | undefined, label: string): void {
  if (spec === undefined) {
    throw new AssemblyMathError('INVALID_MATE_INPUT', `${label} is required for tangent mates.`);
  }
  if (spec.kind === 'plane') {
    return;
  }
  if (spec.kind === 'cylinder' || spec.kind === 'sphere') {
    assertPositiveFinite(spec.radiusMm, `${label}.radiusMm`);
    return;
  }
  throw new AssemblyMathError(
    'INVALID_MATE_INPUT',
    `${label} has invalid surface kind.`,
  );
}

function validateCamProfile(profile: CamProfileSpec | undefined, label: string): void {
  if (profile === undefined) {
    throw new AssemblyMathError('INVALID_MATE_INPUT', `${label} is required for cam_follower mates.`);
  }
  assertPositiveFinite(profile.baseRadiusMm, `${label}.baseRadiusMm`);
  if (!Number.isFinite(profile.followerRollerRadiusMm) || profile.followerRollerRadiusMm < 0) {
    throw new AssemblyMathError(
      'INVALID_MATE_INPUT',
      `${label}.followerRollerRadiusMm must be a non-negative finite number; received ${String(profile.followerRollerRadiusMm)}.`,
    );
  }
  if (profile.segments.length === 0) {
    throw new AssemblyMathError(
      'INVALID_MATE_INPUT',
      `${label}.segments must contain at least one lift segment.`,
    );
  }
  for (let i = 0; i < profile.segments.length; i += 1) {
    const seg = profile.segments[i]!;
    assertFiniteNumber(seg.startAngleRad, `${label}.segments[${String(i)}].startAngleRad`);
    assertFiniteNumber(seg.endAngleRad, `${label}.segments[${String(i)}].endAngleRad`);
    assertFiniteNumber(seg.startLiftMm, `${label}.segments[${String(i)}].startLiftMm`);
    assertFiniteNumber(seg.endLiftMm, `${label}.segments[${String(i)}].endLiftMm`);
    if (seg.endAngleRad <= seg.startAngleRad) {
      throw new AssemblyMathError(
        'INVALID_MATE_INPUT',
        `${label}.segments[${String(i)}] requires endAngleRad > startAngleRad.`,
      );
    }
    if (
      seg.law !== 'dwell' &&
      seg.law !== 'constant_velocity' &&
      seg.law !== 'cycloidal' &&
      seg.law !== 'modified_sine'
    ) {
      throw new AssemblyMathError(
        'INVALID_MATE_INPUT',
        `${label}.segments[${String(i)}] has unsupported cam lift law "${String(seg.law)}".`,
      );
    }
    if (profile.baseRadiusMm + Math.min(seg.startLiftMm, seg.endLiftMm) + profile.followerRollerRadiusMm <= 0) {
      throw new AssemblyMathError(
        'INVALID_MATE_INPUT',
        `${label}.segments[${String(i)}] produces a non-positive pitch radius.`,
      );
    }
  }
}

/**
 * Validate structural parameters and numeric bounds of an `AssemblyMateConstraint`,
 * throwing a structured `AssemblyMathError('INVALID_MATE_INPUT', ...)` on invalid inputs.
 */
export function validateAssemblyMateConstraint(mate: AssemblyMateConstraint): void {
  if (typeof mate.id !== 'string' || mate.id.trim().length === 0) {
    throw new AssemblyMathError('INVALID_MATE_INPUT', 'Mate constraint requires a non-empty id.');
  }
  if (!isAssemblyMateKindV2(mate.kind)) {
    throw new AssemblyMathError(
      'INVALID_MATE_INPUT',
      `Mate "${mate.id}" has unsupported kind "${String(mate.kind)}".`,
    );
  }
  if (mate.limits !== undefined) {
    validateLimitsSpec(mate.limits, `Mate "${mate.id}".limits`);
  }
  if (mate.angularLimits !== undefined) {
    validateLimitsSpec(mate.angularLimits, `Mate "${mate.id}".angularLimits`);
    if (mate.angularLimits.kind !== 'angular') {
      throw new AssemblyMathError(
        'INVALID_MATE_INPUT',
        `Mate "${mate.id}".angularLimits must have kind 'angular'.`,
      );
    }
  }
  if (mate.phaseOffsetRad !== undefined) {
    assertFiniteNumber(mate.phaseOffsetRad, `Mate "${mate.id}".phaseOffsetRad`);
  }
  if (mate.linearOffsetMm !== undefined) {
    assertFiniteNumber(mate.linearOffsetMm, `Mate "${mate.id}".linearOffsetMm`);
  }

  switch (mate.kind) {
    case 'distance': {
      const d = mate.distanceMm ?? 0;
      assertFiniteNumber(d, `Mate "${mate.id}".distanceMm`);
      if ((mate.distanceMode ?? 'planar') === 'point-to-point' && d < 0) {
        throw new AssemblyMathError(
          'INVALID_MATE_INPUT',
          `Point-to-point distance mate "${mate.id}" requires distanceMm >= 0.`,
        );
      }
      break;
    }
    case 'angle': {
      const a = mate.angleRad ?? 0;
      assertFiniteNumber(a, `Mate "${mate.id}".angleRad`);
      if (a < 0 || a > Math.PI + 1e-12) {
        throw new AssemblyMathError(
          'INVALID_MATE_INPUT',
          `Angle mate "${mate.id}" angleRad (${String(a)}) must be in [0, pi].`,
        );
      }
      break;
    }
    case 'gear_ratio': {
      const ratio = mate.gearRatio;
      if (ratio === undefined || !Number.isFinite(ratio) || Math.abs(ratio) <= 1e-12) {
        throw new AssemblyMathError(
          'INVALID_MATE_INPUT',
          `Gear ratio mate "${mate.id}" requires a non-zero finite gearRatio.`,
        );
      }
      break;
    }
    case 'rack_pinion': {
      if (mate.pitchRadiusMm === undefined) {
        throw new AssemblyMathError(
          'INVALID_MATE_INPUT',
          `Rack-pinion mate "${mate.id}" requires pitchRadiusMm > 0.`,
        );
      }
      assertPositiveFinite(mate.pitchRadiusMm, `Mate "${mate.id}".pitchRadiusMm`);
      break;
    }
    case 'screw': {
      if (mate.screwPitchMm === undefined) {
        throw new AssemblyMathError(
          'INVALID_MATE_INPUT',
          `Screw mate "${mate.id}" requires screwPitchMm > 0.`,
        );
      }
      assertPositiveFinite(mate.screwPitchMm, `Mate "${mate.id}".screwPitchMm`);
      if (
        mate.screwHandedness !== undefined &&
        mate.screwHandedness !== 1 &&
        mate.screwHandedness !== -1
      ) {
        throw new AssemblyMathError(
          'INVALID_MATE_INPUT',
          `Screw mate "${mate.id}" screwHandedness must be 1 or -1.`,
        );
      }
      break;
    }
    case 'cam_follower': {
      validateCamProfile(mate.camProfile, `Mate "${mate.id}".camProfile`);
      break;
    }
    case 'tangent': {
      validateTangentSurface(mate.tangentA, `Mate "${mate.id}".tangentA`);
      validateTangentSurface(mate.tangentB, `Mate "${mate.id}".tangentB`);
      if (mate.tangentA!.kind === 'plane' && mate.tangentB!.kind === 'plane') {
        throw new AssemblyMathError(
          'INVALID_MATE_INPUT',
          `Tangent mate "${mate.id}" cannot pair two planes (use 'coincident' or 'parallel').`,
        );
      }
      break;
    }
    case 'pin_slot': {
      if (mate.slotMinMm !== undefined) {
        assertFiniteNumber(mate.slotMinMm, `Mate "${mate.id}".slotMinMm`);
      }
      if (mate.slotMaxMm !== undefined) {
        assertFiniteNumber(mate.slotMaxMm, `Mate "${mate.id}".slotMaxMm`);
      }
      if (
        mate.slotMinMm !== undefined &&
        mate.slotMaxMm !== undefined &&
        mate.slotMinMm > mate.slotMaxMm
      ) {
        throw new AssemblyMathError(
          'INVALID_MATE_INPUT',
          `Pin-slot mate "${mate.id}" has slotMinMm (${String(mate.slotMinMm)}) > slotMaxMm (${String(mate.slotMaxMm)}).`,
        );
      }
      break;
    }
    case 'limits': {
      if (mate.limits === undefined) {
        throw new AssemblyMathError(
          'INVALID_MATE_INPUT',
          `Limits mate "${mate.id}" requires a limits specification.`,
        );
      }
      break;
    }
    default:
      break;
  }
}
