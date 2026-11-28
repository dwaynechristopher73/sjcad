/**
 * Headless Stock, WCS & Controller-Agnostic `CamProgram` Intermediate Representation (`M7.1`).
 *
 * Enforces `OWNER-INPUTS` §7 `OR-08` non-lock-in:
 * - Zero G-code text strings and zero controller dialect post-processor code in `M7.1`.
 * - Canonical IEEE-754 millimeters (`mm`), right-handed Z-up coordinate system.
 * - `M7.3` lowers `CamProgram` IR into controller-specific dialects.
 */

import type { BoundingBox, Vec2, Vec3 } from '@sjcad/kernel';
import {
  CamValidationError,
  type CamCoolantMode,
  type CamMachineEnvelopePreset,
  type CamSourceTag,
  type CamToolDefinition,
} from '../library/tool-library.js';

/** Symbolic CNC work coordinate system register identifier. */
export type CamWcsOffset = 'G54' | 'G55' | 'G56' | 'G57' | 'G58' | 'G59';

/** Raw workpiece stock geometry definition in canonical millimeters. */
export interface CamStockDefinition {
  readonly kind: 'box' | 'cylinder' | 'solid';
  readonly boundingBoxMm: BoundingBox;
  readonly materialId: string;
  readonly cylinderRadiusMm?: number | undefined;
  readonly cylinderCenterXY?: Vec2 | undefined;
  readonly topAllowanceMm?: number | undefined;
  readonly bottomAllowanceMm?: number | undefined;
  readonly radialAllowanceMm?: number | undefined;
  readonly sourceTag: CamSourceTag;
}

/** Right-handed orthonormal work coordinate system frame. */
export interface CamWcsFrame {
  readonly gCodeOffset: CamWcsOffset;
  readonly originMm: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly zAxis: Vec3;
}

/** Optional vise/clamp/fixture keep-out volume for `M7.2` collision checks (`C-08`). */
export interface CamFixtureKeepOutBox {
  readonly id: string;
  readonly label: string;
  readonly boundsMm: BoundingBox;
}

/** Supported CNC/plotter machining axis tiers. */
export type CamAxisTier =
  | '2.5-axis'
  | '3-axis'
  | '4-axis-indexed'
  | '5-axis-simultaneous';

/** Supported multi-axis CNC rotary kinematics topologies (`M7.2`, `R11` §3.1). */
export type CamMachineRotaryTopology =
  | '3-axis'
  | '4-axis-a'
  | '4-axis-b'
  | '4-axis-c'
  | '5-axis-ac-trunnion'
  | '5-axis-bc-trunnion'
  | '5-axis-bc-head-table'
  | '5-axis-ab-head-head';

/** Canonical CNC rotary axis letter identifier. */
export type CamRotaryAxisName = 'A' | 'B' | 'C';

/** Controller-agnostic multi-axis machine kinematics specification (`M7.2`/`M7.3`). */
export interface CamMachineKinematicsConfig {
  readonly topology: CamMachineRotaryTopology;
  readonly primaryAxis?: CamRotaryAxisName | undefined;
  readonly secondaryAxis?: CamRotaryAxisName | undefined;
  /** Inclusive travel limits `[minDeg, maxDeg]` for primary tilt/rotary axis (e.g. `[-110, 110]` on trunnion). */
  readonly primaryLimitsDeg?: readonly [number, number] | undefined;
  /** Inclusive travel limits `[minDeg, maxDeg]` for secondary rotary axis (undefined = continuous unwrapped). */
  readonly secondaryLimitsDeg?: readonly [number, number] | undefined;
  /** Distance from rotary pivot center to tool gauge line / tip in mm (used for non-TCPC pre-transform & FK). */
  readonly pivotToGaugeLengthMm?: number | undefined;
  /** Pivot center offset relative to setup WCS origin in mm (default `[0, 0, 0]`). */
  readonly pivotOffsetMm?: Vec3 | undefined;
  readonly maxRapidMmPerMin: number;
  /** Max allowed rotary/tool-axis angular change per move in degrees (default `1.0`, `C-04`). */
  readonly maxAxisStepDeg: number;
  readonly supportsTcpc: boolean;
  readonly supportsTiltedWorkPlane: boolean;
  readonly supportsInverseTimeFeed: boolean;
  readonly supportsArcPlanes: boolean;
  readonly sourceTag: CamSourceTag;
}

/** Complete CAM setup contract pairing raw stock, WCS, safe planes, and fixture keep-outs. */
export interface CamSetupSpec {
  readonly id: string;
  readonly name: string;
  readonly stock: CamStockDefinition;
  readonly wcs: CamWcsFrame;
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly keepOutBoxes?: readonly CamFixtureKeepOutBox[] | undefined;
  readonly machineEnvelope?: CamMachineEnvelopePreset | undefined;
  readonly kinematics?: CamMachineKinematicsConfig | undefined;
}

/** Supported 2.5D, knife/laser, 3-axis, and multi-axis CAM operation strategy kinds (`M7.1`/`M7.2`, `C-01`, `G-10`). */
export type CamStrategyKind =
  | '2d-contour'
  | '2d-face'
  | '2d-pocket'
  | '2d-adaptive'
  | '2d-slot'
  | '2d-chamfer'
  | '2d-engrave'
  | 'drill'
  | 'tap'
  | 'bore'
  | 'thread-mill'
  | 'drag-knife'
  | 'tangential-knife'
  | 'laser-cut'
  | '3d-parallel'
  | '3d-waterline'
  | '3d-scallop'
  | '3d-pencil'
  | '3d-rest'
  | '4-axis-indexed'
  | '3plus2-positional'
  | '5-axis-swarf'
  | '5-axis-surface';

/** Pre-solved rotary coordinates attached optionally to indexed/simultaneous IR moves. */
export interface CamRotaryAnglesDeg {
  readonly aDeg?: number | undefined;
  readonly bDeg?: number | undefined;
  readonly cDeg?: number | undefined;
}

/** Semantic motion role carried by linear toolpath moves. */
export type LinearMoveRole =
  | 'lead-in'
  | 'cut'
  | 'plunge'
  | 'ramp'
  | 'lead-out'
  | 'link'
  | 'trochoid-return';

/** Semantic motion role carried by analytic circular/helical arc moves. */
export type ArcMoveRole = 'lead-in' | 'cut' | 'lead-out' | 'helix-ramp' | 'thread-mill';

/** Supported canned drilling/tapping/boring cycle semantics. */
export type DrillCycleKind = 'spot' | 'standard' | 'peck' | 'chip-break' | 'rigid-tap' | 'bore';

/** Controller-agnostic toolpath IR instruction (zero G-code text strings in `M7.1`). */
export type ToolpathMove =
  | { readonly kind: 'comment'; readonly text: string }
  | { readonly kind: 'wcs'; readonly gCodeOffset: CamWcsOffset }
  | {
      readonly kind: 'workplane';
      readonly mode: 'activate' | 'cancel';
      readonly originMm: Vec3;
      readonly xAxis: Vec3;
      readonly yAxis: Vec3;
      readonly zAxis: Vec3;
      /** Intrinsic Z-Y-Z Euler angles `[I, J, K]` in degrees for Fanuc/Haas `G68.2`. */
      readonly eulerZYZDeg?: readonly [number, number, number] | undefined;
      /** Spatial X-Y-Z angles `[SPA, SPB, SPC]` in degrees for Heidenhain `PLANE SPATIAL` / Siemens `CYCLE800`. */
      readonly eulerXYZDeg?: readonly [number, number, number] | undefined;
      readonly rotaryDeg?: CamRotaryAnglesDeg | undefined;
    }
  | {
      readonly kind: 'rtcp';
      readonly enabled: boolean;
      readonly lengthOffsetRegister?: number | undefined;
    }
  | {
      readonly kind: 'feed-mode';
      readonly mode: 'units-per-min' | 'inverse-time';
    }
  | {
      readonly kind: 'tool-change';
      readonly toolNumber: number;
      readonly lengthOffsetRegister: number;
      readonly diameterOffsetRegister: number;
      readonly toolName: string;
    }
  | { readonly kind: 'spindle'; readonly state: 'cw' | 'ccw' | 'off'; readonly rpm: number }
  | { readonly kind: 'coolant'; readonly mode: CamCoolantMode }
  | {
      readonly kind: 'rapid';
      readonly target: Vec3;
      /** Unit tool-axis vector `[i, j, k]` pointing from tool tip toward spindle nose (default `[0, 0, 1]`). */
      readonly toolAxis?: Vec3 | undefined;
      readonly aDeg?: number | undefined;
      readonly bDeg?: number | undefined;
      readonly cAxisDeg?: number | undefined;
    }
  | {
      readonly kind: 'linear';
      readonly target: Vec3;
      readonly feedMmPerMin: number;
      readonly role: LinearMoveRole;
      readonly toolAxis?: Vec3 | undefined;
      readonly aDeg?: number | undefined;
      readonly bDeg?: number | undefined;
      readonly cAxisDeg?: number | undefined;
      /** Inverse-time feed rate (`1/min` = `feedMmPerMin / segmentLengthMm`) for `G93` moves. */
      readonly inverseTimeFeedPerMin?: number | undefined;
    }
  | {
      readonly kind: 'arc-cw' | 'arc-ccw';
      readonly plane: 'XY' | 'XZ' | 'YZ';
      readonly target: Vec3;
      readonly centerOffset: Vec3;
      readonly feedMmPerMin: number;
      readonly role: ArcMoveRole;
    }
  | {
      readonly kind: 'drill-cycle';
      readonly cycle: DrillCycleKind;
      readonly target: Vec3;
      readonly retractZMm: number;
      readonly peckDepthMm?: number | undefined;
      readonly pitchMm?: number | undefined;
      readonly dwellSec?: number | undefined;
      readonly feedMmPerMin: number;
    };

/** Cutter radius compensation side metadata preserved for downstream post-processors. */
export type CutterCompensationMode = 'center' | 'left' | 'right';

/** Complete headless result of a single CAM operation. */
export interface CamOperationResult {
  readonly operationId: string;
  readonly name: string;
  readonly strategy: CamStrategyKind;
  readonly axisTier: CamAxisTier;
  readonly tool: CamToolDefinition;
  readonly moves: readonly ToolpathMove[];
  readonly estimatedTimeSec: number;
  readonly totalCutLengthMm: number;
  readonly rapidLengthMm: number;
  readonly analyticArcCount: number;
  readonly linearMoveCount: number;
  readonly drillCycleCount: number;
  readonly maxEngagementAngleDeg: number;
  readonly maxAxisStepDeg?: number | undefined;
  readonly cutterCompensation?: CutterCompensationMode | undefined;
  readonly diagnostics: readonly string[];
}

/** Complete multi-operation controller-agnostic CAM program. */
export interface CamProgram {
  readonly id: string;
  readonly name: string;
  readonly setup: CamSetupSpec;
  readonly operations: readonly CamOperationResult[];
  readonly estimatedTimeSec: number;
  readonly totalCutLengthMm: number;
  readonly rapidLengthMm: number;
  readonly analyticArcCount: number;
  readonly linearMoveCount: number;
  readonly maxEngagementAngleDeg: number;
}

/** Default right-handed Z-up `G54` work coordinate system at world origin. */
export const DEFAULT_WCS_G54: CamWcsFrame = Object.freeze({
  gCodeOffset: 'G54',
  originMm: Object.freeze([0, 0, 0] as const),
  xAxis: Object.freeze([1, 0, 0] as const),
  yAxis: Object.freeze([0, 1, 0] as const),
  zAxis: Object.freeze([0, 0, 1] as const),
});

function isFiniteVec3(v: Vec3): boolean {
  return Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function len3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

/** Validate that a `CamWcsFrame` is finite, orthonormal, and right-handed. */
export function validateCamWcsFrame(frame: CamWcsFrame): void {
  if (
    !isFiniteVec3(frame.originMm) ||
    !isFiniteVec3(frame.xAxis) ||
    !isFiniteVec3(frame.yAxis) ||
    !isFiniteVec3(frame.zAxis)
  ) {
    throw new CamValidationError(
      'INVALID_WCS_FRAME',
      'WCS origin and axes must contain finite numbers.',
      'wcs',
    );
  }
  const lx = len3(frame.xAxis);
  const ly = len3(frame.yAxis);
  const lz = len3(frame.zAxis);
  if (Math.abs(lx - 1) > 1e-6 || Math.abs(ly - 1) > 1e-6 || Math.abs(lz - 1) > 1e-6) {
    throw new CamValidationError(
      'INVALID_WCS_FRAME',
      `WCS axes must be unit vectors (lengths: [${lx.toFixed(6)}, ${ly.toFixed(6)}, ${lz.toFixed(6)}]).`,
      'wcs',
    );
  }
  const dxy = Math.abs(dot3(frame.xAxis, frame.yAxis));
  const dyz = Math.abs(dot3(frame.yAxis, frame.zAxis));
  const dzx = Math.abs(dot3(frame.zAxis, frame.xAxis));
  if (dxy > 1e-6 || dyz > 1e-6 || dzx > 1e-6) {
    throw new CamValidationError(
      'INVALID_WCS_FRAME',
      `WCS axes must be mutually orthogonal (dots: [${dxy.toExponential(2)}, ${dyz.toExponential(2)}, ${dzx.toExponential(2)}]).`,
      'wcs',
    );
  }
  const handedness = dot3(cross3(frame.xAxis, frame.yAxis), frame.zAxis);
  if (handedness < 1 - 1e-6) {
    throw new CamValidationError(
      'INVALID_WCS_FRAME',
      `WCS frame must be right-handed (det = ${handedness.toFixed(6)}).`,
      'wcs',
    );
  }
}

/** Validate a `CamStockDefinition` bounding box and optional cylinder dimensions. */
export function validateCamStockDefinition(stock: CamStockDefinition): void {
  const { min, max } = stock.boundingBoxMm;
  if (!isFiniteVec3(min) || !isFiniteVec3(max)) {
    throw new CamValidationError(
      'INVALID_STOCK',
      'Stock boundingBoxMm must contain finite coordinates.',
      'stock.boundingBoxMm',
    );
  }
  if (max[0] <= min[0] || max[1] <= min[1] || max[2] <= min[2]) {
    throw new CamValidationError(
      'INVALID_STOCK',
      'Stock boundingBoxMm max must be strictly greater than min along X, Y, and Z.',
      'stock.boundingBoxMm',
    );
  }
  if (stock.kind === 'cylinder') {
    if (
      stock.cylinderRadiusMm === undefined ||
      !Number.isFinite(stock.cylinderRadiusMm) ||
      stock.cylinderRadiusMm <= 0
    ) {
      throw new CamValidationError(
        'INVALID_STOCK',
        'Cylindrical stock requires a positive finite cylinderRadiusMm.',
        'stock.cylinderRadiusMm',
      );
    }
  }
}

/** Validate a complete `CamSetupSpec` including stock, WCS, safe Z planes, and keep-out boxes. */
export function validateCamSetupSpec(setup: CamSetupSpec): void {
  validateCamStockDefinition(setup.stock);
  validateCamWcsFrame(setup.wcs);
  if (!Number.isFinite(setup.clearanceZMm) || !Number.isFinite(setup.retractZMm)) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      'Setup clearanceZMm and retractZMm must be finite numbers.',
      'clearanceZMm',
    );
  }
  if (setup.clearanceZMm < setup.retractZMm) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      `Setup clearanceZMm (${String(setup.clearanceZMm)}) must be >= retractZMm (${String(setup.retractZMm)}).`,
      'clearanceZMm',
    );
  }
  if (setup.keepOutBoxes !== undefined) {
    for (const box of setup.keepOutBoxes) {
      const { min, max } = box.boundsMm;
      if (!isFiniteVec3(min) || !isFiniteVec3(max) || max[0] <= min[0] || max[1] <= min[1] || max[2] <= min[2]) {
        throw new CamValidationError(
          'INVALID_STOCK',
          `Fixture keep-out box "${box.id}" has invalid bounds.`,
          'keepOutBoxes',
        );
      }
    }
  }
}

/** Compute exact arc sweep angle in `(0, 2*PI]` and 3D helical arc length for an IR arc move. */
export function computeArcMoveGeometry(
  start: Vec3,
  move: Extract<ToolpathMove, { readonly kind: 'arc-cw' | 'arc-ccw' }>,
): {
  readonly center: Vec3;
  readonly radiusMm: number;
  readonly startAngleRad: number;
  readonly sweepAngleRad: number;
  readonly arcLengthMm: number;
} {
  const cx = start[0] + move.centerOffset[0];
  const cy = start[1] + move.centerOffset[1];
  const cz = start[2] + move.centerOffset[2];

  let u0: number;
  let v0: number;
  let u1: number;
  let v1: number;
  let axialDelta: number;

  if (move.plane === 'XY') {
    u0 = start[0] - cx;
    v0 = start[1] - cy;
    u1 = move.target[0] - cx;
    v1 = move.target[1] - cy;
    axialDelta = move.target[2] - start[2];
  } else if (move.plane === 'XZ') {
    u0 = start[0] - cx;
    v0 = start[2] - cz;
    u1 = move.target[0] - cx;
    v1 = move.target[2] - cz;
    axialDelta = move.target[1] - start[1];
  } else {
    u0 = start[1] - cy;
    v0 = start[2] - cz;
    u1 = move.target[1] - cy;
    v1 = move.target[2] - cz;
    axialDelta = move.target[0] - start[0];
  }

  const radiusMm = Math.hypot(u0, v0);
  const startAngleRad = Math.atan2(v0, u0);
  const endAngleRad = Math.atan2(v1, u1);

  let signedSweep: number;
  if (move.kind === 'arc-ccw') {
    signedSweep = endAngleRad - startAngleRad;
    while (signedSweep <= 1e-9) signedSweep += 2 * Math.PI;
    while (signedSweep > 2 * Math.PI + 1e-9) signedSweep -= 2 * Math.PI;
  } else {
    signedSweep = endAngleRad - startAngleRad;
    while (signedSweep >= -1e-9) signedSweep -= 2 * Math.PI;
    while (signedSweep < -2 * Math.PI - 1e-9) signedSweep += 2 * Math.PI;
  }

  const planarArcLen = radiusMm * Math.abs(signedSweep);
  const arcLengthMm = Math.hypot(planarArcLen, axialDelta);
  return {
    center: [cx, cy, cz],
    radiusMm,
    startAngleRad,
    sweepAngleRad: signedSweep,
    arcLengthMm,
  };
}

/** Deterministic metrics computed directly from a `ToolpathMove[]` sequence. */
export interface ToolpathMetricsSummary {
  readonly estimatedTimeSec: number;
  readonly totalCutLengthMm: number;
  readonly rapidLengthMm: number;
  readonly analyticArcCount: number;
  readonly linearMoveCount: number;
  readonly drillCycleCount: number;
}

/** Compute deterministic lengths, move counts, and cycle-time estimate from a `ToolpathMove[]`. */
export function computeToolpathMetrics(
  moves: readonly ToolpathMove[],
  rapidFeedMmPerMin = 6_000,
): ToolpathMetricsSummary {
  let pos: Vec3 = [0, 0, 0];
  let hasPos = false;
  let totalCutLengthMm = 0;
  let rapidLengthMm = 0;
  let estimatedTimeSec = 0;
  let analyticArcCount = 0;
  let linearMoveCount = 0;
  let drillCycleCount = 0;

  for (const move of moves) {
    switch (move.kind) {
      case 'rapid': {
        if (hasPos) {
          const dist = Math.hypot(
            move.target[0] - pos[0],
            move.target[1] - pos[1],
            move.target[2] - pos[2],
          );
          rapidLengthMm += dist;
          estimatedTimeSec += (dist / Math.max(1, rapidFeedMmPerMin)) * 60;
        }
        pos = move.target;
        hasPos = true;
        break;
      }
      case 'linear': {
        linearMoveCount += 1;
        if (hasPos) {
          const dist = Math.hypot(
            move.target[0] - pos[0],
            move.target[1] - pos[1],
            move.target[2] - pos[2],
          );
          totalCutLengthMm += dist;
          estimatedTimeSec += (dist / Math.max(1e-3, move.feedMmPerMin)) * 60;
        }
        pos = move.target;
        hasPos = true;
        break;
      }
      case 'arc-cw':
      case 'arc-ccw': {
        analyticArcCount += 1;
        const startPos: Vec3 = hasPos ? pos : move.target;
        const geom = computeArcMoveGeometry(startPos, move);
        totalCutLengthMm += geom.arcLengthMm;
        estimatedTimeSec += (geom.arcLengthMm / Math.max(1e-3, move.feedMmPerMin)) * 60;
        pos = move.target;
        hasPos = true;
        break;
      }
      case 'drill-cycle': {
        drillCycleCount += 1;
        const depth = Math.max(0, move.retractZMm - move.target[2]);
        const xyDist = hasPos
          ? Math.hypot(move.target[0] - pos[0], move.target[1] - pos[1])
          : 0;
        rapidLengthMm += xyDist + depth;
        totalCutLengthMm += depth;
        estimatedTimeSec +=
          ((xyDist + depth) / Math.max(1, rapidFeedMmPerMin)) * 60 +
          (depth / Math.max(1e-3, move.feedMmPerMin)) * 60 +
          (move.dwellSec ?? 0);
        pos = [move.target[0], move.target[1], move.retractZMm];
        hasPos = true;
        break;
      }
      case 'comment':
      case 'wcs':
      case 'workplane':
      case 'rtcp':
      case 'feed-mode':
      case 'tool-change':
      case 'spindle':
      case 'coolant':
        break;
    }
  }

  return {
    estimatedTimeSec,
    totalCutLengthMm,
    rapidLengthMm,
    analyticArcCount,
    linearMoveCount,
    drillCycleCount,
  };
}

/** Assemble a validated, controller-agnostic `CamProgram` from one or more `CamOperationResult`s. */
export function assembleCamProgram(
  id: string,
  name: string,
  setup: CamSetupSpec,
  operations: readonly CamOperationResult[],
): CamProgram {
  validateCamSetupSpec(setup);
  if (id.trim().length === 0) {
    throw new CamValidationError('INVALID_OPERATION', 'Program id must be non-empty.', 'id');
  }
  let estimatedTimeSec = 0;
  let totalCutLengthMm = 0;
  let rapidLengthMm = 0;
  let analyticArcCount = 0;
  let linearMoveCount = 0;
  let maxEngagementAngleDeg = 0;

  for (const op of operations) {
    estimatedTimeSec += op.estimatedTimeSec;
    totalCutLengthMm += op.totalCutLengthMm;
    rapidLengthMm += op.rapidLengthMm;
    analyticArcCount += op.analyticArcCount;
    linearMoveCount += op.linearMoveCount;
    if (op.maxEngagementAngleDeg > maxEngagementAngleDeg) {
      maxEngagementAngleDeg = op.maxEngagementAngleDeg;
    }
  }

  return {
    id,
    name,
    setup,
    operations: [...operations],
    estimatedTimeSec,
    totalCutLengthMm,
    rapidLengthMm,
    analyticArcCount,
    linearMoveCount,
    maxEngagementAngleDeg,
  };
}
