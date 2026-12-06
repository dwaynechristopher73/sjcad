/**
 * Headless 2-Axis Turning & Swiss-Type Lathe Schema, Presets & Validators (`H-07` / `G-09`, `EQ-CAM-008`).
 *
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm` imports).
 * Canonical IEEE-754 millimeters (`mm`):
 * - Spindle axis = `Z` (`Z = 0` at finished part front face, `Z < 0` toward chuck/collet).
 * - Internal radial coordinate = `R >= 0` (posted as `X = 2R` in diameter mode `G7`, or `X = R` in radius mode `G8`).
 * - All shipped turning machine & tool presets carry `sourceTag: 'reference-default'` per `OR-08`.
 */

import type { PrecisionProfileId } from '@sjcad/kernel';
import type { CamWcsOffset } from '../ir/cam-ir.js';
import {
  CamValidationError,
  type CamCoolantMode,
  type CamMaterialPresetId,
  type CamSourceTag,
} from '../library/tool-library.js';

/** Supported lathe CNC post-processor dialects (`H-07`, `EQ-CAM-009`). */
export type TurningDialectId = 'haas-lathe' | 'fanuc-lathe' | 'linuxcnc-lathe';

/** Lathe X-axis coordinate mode: diametral (`G7`, `X = 2R`) or radial (`G8`, `X = R`). */
export type TurningCoordinateMode = 'diameter' | 'radius';

/** Lathe workholding kinematics style. */
export type TurningMachineStyle = 'conventional-chuck' | 'swiss-guide-bushing';

/** Supported 2-axis lathe turning operation kinds (`H-07` / `G-09`). */
export type TurningOperationKind =
  | 'turn-face'
  | 'turn-od-rough'
  | 'turn-od-finish'
  | 'turn-id-rough'
  | 'turn-id-finish'
  | 'turn-od-groove'
  | 'turn-od-thread'
  | 'turn-parting';

/** ISO 1832 virtual-tip orientation quadrant (`1..8`) for Tool Nose Radius Compensation (TNR). */
export type TurningTipQuadrant = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** Lathe cutting tool category. */
export type TurningToolKind = 'od-turn' | 'id-bore' | 'groove' | 'thread-60deg' | 'parting';

/** Complete headless lathe insert / tool specification in canonical mm. */
export interface TurningToolSpec {
  readonly id: string;
  readonly name: string;
  readonly toolNumber: number;
  readonly offsetRegister: number;
  readonly kind: TurningToolKind;
  readonly noseRadiusMm: number;
  readonly tipQuadrant: TurningTipQuadrant;
  readonly leadAngleDeg: number;
  readonly bladeWidthMm?: number | undefined;
  readonly minBoreDiameterMm?: number | undefined;
  readonly maxCutDepthMm: number;
  readonly sourceTag: CamSourceTag;
}

/** Exact 2D meridian profile segment in canonical lathe `(R >= 0, Z)` mm coordinates. */
export type TurningProfileSegment =
  | {
      readonly kind: 'line';
      readonly r0Mm: number;
      readonly z0Mm: number;
      readonly r1Mm: number;
      readonly z1Mm: number;
    }
  | {
      readonly kind: 'arc';
      readonly r0Mm: number;
      readonly z0Mm: number;
      readonly r1Mm: number;
      readonly z1Mm: number;
      readonly centerRMm: number;
      readonly centerZMm: number;
      readonly radiusMm: number;
      /** True for `G02` (CW) in canonical `G18` XZ plane (`+Z` right, `+X/+R` up); false for `G03` (CCW). */
      readonly cwInXZ: boolean;
    };

/** Extracted or parametric axisymmetric turning profile in `(R >= 0, Z)` coordinates. */
export interface TurningProfile2D {
  /** Outer diameter meridian segments ordered front-to-back (`+Z -> -Z`). */
  readonly odSegments: readonly TurningProfileSegment[];
  /** Optional inner bore meridian segments ordered front-to-back (`+Z -> -Z`). */
  readonly idSegments: readonly TurningProfileSegment[];
  readonly zFrontMm: number;
  readonly zBackMm: number;
  readonly maxOdMm: number;
  readonly minIdMm: number;
}

/** Raw cylindrical bar/tube stock and workholding safety boundary specification. */
export interface TurningStockSpec {
  readonly stockOdMm: number;
  readonly stockIdMm?: number | undefined;
  readonly stockLengthMm: number;
  readonly frontFaceAllowanceMm: number;
  /** Forbidden jaw/collet plane: any cutting/rapid move with `Z < chuckClearanceZMm` is a collision. */
  readonly chuckClearanceZMm: number;
  readonly machineStyle: TurningMachineStyle;
  /** Maximum unsupported stickout ratio `L_zone / stockOdMm` in Swiss guide-bushing mode (default `3.0`). */
  readonly guideBushingMaxStickoutRatio?: number | undefined;
  readonly materialId: CamMaterialPresetId;
  readonly sourceTag: CamSourceTag;
}

/** ISO 68-1 / NIHS 06-10 / UTS 60-degree single-point external thread specification. */
export interface TurningThreadSpec {
  readonly designation: string;
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly zStartMm: number;
  readonly zEndMm: number;
  /** Optional custom radial thread depth `h_ext` (default `0.6134347 * pitchMm`). */
  readonly threadDepthMm?: number | undefined;
  readonly passCount?: number | undefined;
  /** Zero-infeed spring passes at full depth (default `2`, minimum `2`). */
  readonly springPassCount?: number | undefined;
  /** Modified flank infeed angle in degrees (default `29.5`). */
  readonly infeedAngleDeg?: number | undefined;
  /** Z lead-in run-up distance ahead of `zStartMm` (default `2.5 * pitchMm`). */
  readonly leadInMm?: number | undefined;
}

/** Radial OD groove feature specification. */
export interface TurningGrooveSpec {
  readonly zFrontMm: number;
  readonly zBackMm: number;
  readonly bottomRadiusMm: number;
  readonly topRadiusMm: number;
  readonly peckDepthMm?: number | undefined;
  readonly chamferMm?: number | undefined;
}

/** Parting-off cutoff specification with explicit blade-width Z-datum compensation. */
export interface TurningPartingSpec {
  /** Finished back face datum `Z` of the parted workpiece (typically `profile.zBackMm`). */
  readonly zPartBackMm: number;
  readonly outerRadiusMm: number;
  readonly innerRadiusMm?: number | undefined;
  readonly peckDepthMm?: number | undefined;
  readonly chamferMm?: number | undefined;
  /**
   * Parting blade Z touch-off datum edge:
   * - `'left'` (default, consistent with `turn-od-groove`): chuck-side (`-Z`) edge is zeroed at `Z = 0` ->
   *   tool cuts at `zPartBackMm - bladeWidthMm` so the part-side (`+Z`) edge separates the finished part at exact `zPartBackMm`.
   * - `'right'`: part-side (`+Z`) edge is zeroed at `Z = 0` -> tool cuts unshifted at `zPartBackMm`.
   */
  readonly bladeDatumEdge?: 'left' | 'right' | undefined;
}

/** Canonical turning IR move kind. */
export type TurningMoveKind =
  | 'comment'
  | 'spindle-css'
  | 'spindle-rpm'
  | 'spindle-off'
  | 'coolant'
  | 'tool-change'
  | 'rapid'
  | 'linear'
  | 'arc-cw'
  | 'arc-ccw'
  | 'thread-pass';

/** Semantic motion role for turning moves. */
export type TurningMoveRole =
  | 'approach'
  | 'rough'
  | 'finish'
  | 'groove'
  | 'thread'
  | 'parting'
  | 'retract'
  | 'chamfer';

/** Controller-agnostic 2-axis turning toolpath move in canonical radial `R >= 0, Z` mm coordinates. */
export interface TurningMove {
  readonly kind: TurningMoveKind;
  readonly rMm?: number | undefined;
  readonly zMm?: number | undefined;
  /** Incremental radial arc center offset `I = centerRMm - startRMm` in mm. */
  readonly centerOffsetRMm?: number | undefined;
  /** Incremental axial arc center offset `K = centerZMm - startZMm` in mm. */
  readonly centerOffsetZMm?: number | undefined;
  readonly feedMmPerRev?: number | undefined;
  readonly surfaceSpeedMPerMin?: number | undefined;
  readonly maxRpmClamp?: number | undefined;
  readonly rpm?: number | undefined;
  readonly pitchMm?: number | undefined;
  readonly toolNumber?: number | undefined;
  readonly offsetRegister?: number | undefined;
  readonly coolant?: CamCoolantMode | undefined;
  readonly role?: TurningMoveRole | undefined;
  readonly text?: string | undefined;
}

/** Exact canned threading cycle metadata attached to `turn-od-thread` operations for `G76` posting & back-plot. */
export interface TurningThreadCycleMeta {
  readonly majorRadiusMm: number;
  readonly minorRadiusMm: number;
  readonly totalDepthMm: number;
  readonly firstCutDepthMm: number;
  readonly springPassCount: number;
  readonly pitchMm: number;
  readonly zStartMm: number;
  readonly zEndMm: number;
  readonly clearanceRadiusMm: number;
}

/** Result of generating one turning operation. */
export interface TurningOperationResult {
  readonly operationId: string;
  readonly name: string;
  readonly kind: TurningOperationKind;
  readonly tool: TurningToolSpec;
  readonly moves: readonly TurningMove[];
  readonly estimatedTimeSec: number;
  readonly swissZoneIndex?: number | undefined;
  readonly threadCycleMeta?: TurningThreadCycleMeta | undefined;
  readonly diagnostics: readonly string[];
}

/** Complete multi-operation 2-axis turning program IR. */
export interface TurningProgram {
  readonly id: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly wcsOffset: CamWcsOffset;
  readonly stock: TurningStockSpec;
  readonly profile: TurningProfile2D;
  readonly operations: readonly TurningOperationResult[];
  readonly totalEstimatedTimeSec: number;
  readonly swissZoneCount: number;
  readonly warnings: readonly string[];
}

/** Reference lathe machine preset (`OR-08` `sourceTag: 'reference-default'`). */
export interface TurningMachinePreset {
  readonly id: 'haas-st10-lathe' | 'fanuc-0itf-swiss' | 'linuxcnc-15l-lathe';
  readonly name: string;
  readonly dialect: TurningDialectId;
  readonly machineStyle: TurningMachineStyle;
  readonly defaultCoordinateMode: TurningCoordinateMode;
  readonly maxSpindleRpm: number;
  readonly maxTurningDiameterMm: number;
  readonly maxTurningLengthMm: number;
  readonly guideBushingMaxStickoutRatio?: number | undefined;
  readonly sourceTag: CamSourceTag;
}

/** Reference lathe machine presets strictly tagged `sourceTag: 'reference-default'` per `OR-08`. */
export const TURNING_MACHINE_PRESETS: Readonly<
  Record<TurningMachinePreset['id'], TurningMachinePreset>
> = {
  'haas-st10-lathe': {
    id: 'haas-st10-lathe',
    name: 'Haas ST-10 / TL-1 NGC Reference Lathe',
    dialect: 'haas-lathe',
    machineStyle: 'conventional-chuck',
    defaultCoordinateMode: 'diameter',
    maxSpindleRpm: 6000,
    maxTurningDiameterMm: 254,
    maxTurningLengthMm: 356,
    sourceTag: 'reference-default',
  },
  'fanuc-0itf-swiss': {
    id: 'fanuc-0itf-swiss',
    name: 'Fanuc 0i-TF / Citizen-Class Reference Swiss Lathe',
    dialect: 'fanuc-lathe',
    machineStyle: 'swiss-guide-bushing',
    defaultCoordinateMode: 'diameter',
    maxSpindleRpm: 10000,
    maxTurningDiameterMm: 20,
    maxTurningLengthMm: 180,
    guideBushingMaxStickoutRatio: 3.0,
    sourceTag: 'reference-default',
  },
  'linuxcnc-15l-lathe': {
    id: 'linuxcnc-15l-lathe',
    name: 'LinuxCNC / Tormach 15L Slant-PRO Reference Lathe',
    dialect: 'linuxcnc-lathe',
    machineStyle: 'conventional-chuck',
    defaultCoordinateMode: 'diameter',
    maxSpindleRpm: 3500,
    maxTurningDiameterMm: 152,
    maxTurningLengthMm: 305,
    sourceTag: 'reference-default',
  },
};

/** Starter reference turning tools covering machining and horology Swiss-type turning (`OR-08`). */
export const TURNING_TOOL_PRESETS: readonly TurningToolSpec[] = [
  {
    id: 'turn-od-cnmg-r04',
    name: 'CNMG 120404 OD Rough/Finish (R0.4)',
    toolNumber: 1,
    offsetRegister: 1,
    kind: 'od-turn',
    noseRadiusMm: 0.4,
    tipQuadrant: 3,
    leadAngleDeg: 95,
    maxCutDepthMm: 2.5,
    sourceTag: 'reference-default',
  },
  {
    id: 'turn-od-horology-r005',
    name: 'Micro Swiss OD Finish Insert (R0.05)',
    toolNumber: 1,
    offsetRegister: 1,
    kind: 'od-turn',
    noseRadiusMm: 0.05,
    tipQuadrant: 3,
    leadAngleDeg: 93,
    maxCutDepthMm: 0.3,
    sourceTag: 'reference-default',
  },
  {
    id: 'turn-id-bore-8mm',
    name: 'S08K-SCLCR06 ID Boring Bar (Min Ø10, R0.2)',
    toolNumber: 2,
    offsetRegister: 2,
    kind: 'id-bore',
    noseRadiusMm: 0.2,
    tipQuadrant: 2,
    leadAngleDeg: 95,
    minBoreDiameterMm: 10.0,
    maxCutDepthMm: 1.0,
    sourceTag: 'reference-default',
  },
  {
    id: 'turn-groove-2mm',
    name: 'OD Grooving Blade 2.0 mm',
    toolNumber: 3,
    offsetRegister: 3,
    kind: 'groove',
    noseRadiusMm: 0.05,
    tipQuadrant: 3,
    leadAngleDeg: 90,
    bladeWidthMm: 2.0,
    maxCutDepthMm: 1.5,
    sourceTag: 'reference-default',
  },
  {
    id: 'turn-groove-horology-02mm',
    name: 'Micro Horology Oil-Groove Blade 0.20 mm',
    toolNumber: 3,
    offsetRegister: 3,
    kind: 'groove',
    noseRadiusMm: 0.01,
    tipQuadrant: 3,
    leadAngleDeg: 90,
    bladeWidthMm: 0.2,
    maxCutDepthMm: 0.2,
    sourceTag: 'reference-default',
  },
  {
    id: 'turn-thread-60deg',
    name: 'ISO 60° External Threading Insert (16ER)',
    toolNumber: 4,
    offsetRegister: 4,
    kind: 'thread-60deg',
    noseRadiusMm: 0.05,
    tipQuadrant: 3,
    leadAngleDeg: 60,
    maxCutDepthMm: 0.5,
    sourceTag: 'reference-default',
  },
  {
    id: 'turn-parting-2mm',
    name: 'Parting Cutoff Blade 2.0 mm',
    toolNumber: 5,
    offsetRegister: 5,
    kind: 'parting',
    noseRadiusMm: 0.05,
    tipQuadrant: 3,
    leadAngleDeg: 90,
    bladeWidthMm: 2.0,
    maxCutDepthMm: 1.5,
    sourceTag: 'reference-default',
  },
  {
    id: 'turn-parting-horology-05mm',
    name: 'Micro Swiss Parting Blade 0.50 mm',
    toolNumber: 5,
    offsetRegister: 5,
    kind: 'parting',
    noseRadiusMm: 0.01,
    tipQuadrant: 3,
    leadAngleDeg: 90,
    bladeWidthMm: 0.5,
    maxCutDepthMm: 0.25,
    sourceTag: 'reference-default',
  },
];

/** Look up a starter turning tool preset by ID. */
export function findTurningToolPreset(id: string): TurningToolSpec | undefined {
  return TURNING_TOOL_PRESETS.find((t) => t.id === id);
}

/** Return the canonical turning tolerance floor in mm for the active SJ Cad precision profile. */
export function getTurningToleranceMm(profile: PrecisionProfileId): number {
  if (profile === 'horology') return 1e-4;
  if (profile === 'machining') return 1e-3;
  return 5e-2;
}

function assertFinite(field: string, value: number, code: 'INVALID_TOOL_GEOMETRY' | 'INVALID_STEP_PARAMETER' | 'INVALID_STOCK' | 'INVALID_OPERATION' | 'INVALID_SURFACE'): void {
  if (!Number.isFinite(value)) {
    throw new CamValidationError(code, `${field} must be a finite number`, field);
  }
}

function assertPositive(field: string, value: number, code: 'INVALID_TOOL_GEOMETRY' | 'INVALID_STEP_PARAMETER' | 'INVALID_STOCK' | 'INVALID_OPERATION'): void {
  assertFinite(field, value, code);
  if (value <= 0) {
    throw new CamValidationError(code, `${field} must be > 0, received ${String(value)}`, field);
  }
}

function assertNonNegative(field: string, value: number, code: 'INVALID_TOOL_GEOMETRY' | 'INVALID_STEP_PARAMETER' | 'INVALID_STOCK' | 'INVALID_SURFACE'): void {
  assertFinite(field, value, code);
  if (value < 0) {
    throw new CamValidationError(code, `${field} must be >= 0, received ${String(value)}`, field);
  }
}

/** Validate a turning tool specification against physical lathe geometry invariants. */
export function validateTurningTool(tool: TurningToolSpec): void {
  if (!Number.isInteger(tool.toolNumber) || tool.toolNumber < 1 || tool.toolNumber > 99) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'toolNumber must be an integer in 1..99', 'toolNumber');
  }
  if (!Number.isInteger(tool.offsetRegister) || tool.offsetRegister < 1 || tool.offsetRegister > 99) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'offsetRegister must be an integer in 1..99', 'offsetRegister');
  }
  assertNonNegative('noseRadiusMm', tool.noseRadiusMm, 'INVALID_TOOL_GEOMETRY');
  if (!Number.isInteger(tool.tipQuadrant) || tool.tipQuadrant < 1 || tool.tipQuadrant > 8) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'tipQuadrant must be an integer in 1..8', 'tipQuadrant');
  }
  assertPositive('leadAngleDeg', tool.leadAngleDeg, 'INVALID_TOOL_GEOMETRY');
  if (tool.leadAngleDeg >= 180) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'leadAngleDeg must be < 180', 'leadAngleDeg');
  }
  assertPositive('maxCutDepthMm', tool.maxCutDepthMm, 'INVALID_TOOL_GEOMETRY');
  if (tool.kind === 'groove' || tool.kind === 'parting') {
    if (tool.bladeWidthMm === undefined) {
      throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'bladeWidthMm is required for groove/parting tools', 'bladeWidthMm');
    }
    assertPositive('bladeWidthMm', tool.bladeWidthMm, 'INVALID_TOOL_GEOMETRY');
  } else if (tool.bladeWidthMm !== undefined) {
    assertPositive('bladeWidthMm', tool.bladeWidthMm, 'INVALID_TOOL_GEOMETRY');
  }
  if (tool.minBoreDiameterMm !== undefined) {
    assertPositive('minBoreDiameterMm', tool.minBoreDiameterMm, 'INVALID_TOOL_GEOMETRY');
  }
}

/** Validate a single turning profile segment in `(R >= 0, Z)` coordinates. */
export function validateTurningProfileSegment(seg: TurningProfileSegment, label: string): void {
  assertNonNegative(`${label}.r0Mm`, seg.r0Mm, 'INVALID_SURFACE');
  assertFinite(`${label}.z0Mm`, seg.z0Mm, 'INVALID_SURFACE');
  assertNonNegative(`${label}.r1Mm`, seg.r1Mm, 'INVALID_SURFACE');
  assertFinite(`${label}.z1Mm`, seg.z1Mm, 'INVALID_SURFACE');
  if (seg.kind === 'arc') {
    assertFinite(`${label}.centerRMm`, seg.centerRMm, 'INVALID_SURFACE');
    assertFinite(`${label}.centerZMm`, seg.centerZMm, 'INVALID_SURFACE');
    assertFinite(`${label}.radiusMm`, seg.radiusMm, 'INVALID_SURFACE');
    if (seg.radiusMm <= 0) {
      throw new CamValidationError('INVALID_SURFACE', `${label}.radiusMm must be > 0`, `${label}.radiusMm`);
    }
    const r0 = Math.hypot(seg.r0Mm - seg.centerRMm, seg.z0Mm - seg.centerZMm);
    const r1 = Math.hypot(seg.r1Mm - seg.centerRMm, seg.z1Mm - seg.centerZMm);
    if (Math.abs(r0 - seg.radiusMm) > 1e-3 || Math.abs(r1 - seg.radiusMm) > 1e-3) {
      throw new CamValidationError(
        'INVALID_SURFACE',
        `${label} arc endpoints do not lie on circle radius ${String(seg.radiusMm)} (r0=${r0.toFixed(6)}, r1=${r1.toFixed(6)})`,
        label,
      );
    }
  }
}

/** Validate a 2D axisymmetric turning profile (`odSegments`, `idSegments`, bounds). */
export function validateTurningProfile(profile: TurningProfile2D): void {
  if (profile.odSegments.length === 0) {
    throw new CamValidationError('INVALID_SURFACE', 'profile.odSegments must not be empty', 'odSegments');
  }
  assertFinite('profile.zFrontMm', profile.zFrontMm, 'INVALID_SURFACE');
  assertFinite('profile.zBackMm', profile.zBackMm, 'INVALID_SURFACE');
  if (profile.zFrontMm <= profile.zBackMm) {
    throw new CamValidationError('INVALID_SURFACE', 'profile.zFrontMm must be > profile.zBackMm', 'zBackMm');
  }
  assertNonNegative('profile.minIdMm', profile.minIdMm, 'INVALID_SURFACE');
  assertFinite('profile.maxOdMm', profile.maxOdMm, 'INVALID_SURFACE');
  if (profile.maxOdMm <= 0) {
    throw new CamValidationError('INVALID_SURFACE', 'profile.maxOdMm must be > 0', 'maxOdMm');
  }
  if (profile.minIdMm >= profile.maxOdMm) {
    throw new CamValidationError('INVALID_SURFACE', 'profile.minIdMm must be < profile.maxOdMm', 'minIdMm');
  }
  for (let i = 0; i < profile.odSegments.length; i += 1) {
    validateTurningProfileSegment(profile.odSegments[i]!, `odSegments[${String(i)}]`);
  }
  for (let i = 0; i < profile.idSegments.length; i += 1) {
    validateTurningProfileSegment(profile.idSegments[i]!, `idSegments[${String(i)}]`);
  }
}

/** Validate cylindrical turning stock and chuck/collet safety plane against optional profile. */
export function validateTurningStock(stock: TurningStockSpec, profile?: TurningProfile2D): void {
  assertPositive('stockOdMm', stock.stockOdMm, 'INVALID_STOCK');
  assertPositive('stockLengthMm', stock.stockLengthMm, 'INVALID_STOCK');
  assertNonNegative('frontFaceAllowanceMm', stock.frontFaceAllowanceMm, 'INVALID_STOCK');
  assertFinite('chuckClearanceZMm', stock.chuckClearanceZMm, 'INVALID_STOCK');
  if (stock.stockIdMm !== undefined) {
    assertNonNegative('stockIdMm', stock.stockIdMm, 'INVALID_STOCK');
    if (stock.stockIdMm >= stock.stockOdMm) {
      throw new CamValidationError('INVALID_STOCK', 'stockIdMm must be < stockOdMm', 'stockIdMm');
    }
  }
  if (stock.guideBushingMaxStickoutRatio !== undefined) {
    assertPositive('guideBushingMaxStickoutRatio', stock.guideBushingMaxStickoutRatio, 'INVALID_STOCK');
  }
  if (profile !== undefined) {
    if (stock.stockOdMm + 1e-6 < profile.maxOdMm) {
      throw new CamValidationError(
        'INVALID_STOCK',
        `stockOdMm (${String(stock.stockOdMm)}) is smaller than profile.maxOdMm (${String(profile.maxOdMm)})`,
        'stockOdMm',
      );
    }
    if (profile.zBackMm < stock.chuckClearanceZMm - 1e-9) {
      throw new CamValidationError(
        'INVALID_STOCK',
        `profile.zBackMm (${String(profile.zBackMm)}) intrudes past chuckClearanceZMm (${String(stock.chuckClearanceZMm)})`,
        'chuckClearanceZMm',
      );
    }
  }
}

/** Validate an ISO 68-1 / NIHS 06-10 / UTS 60-degree thread specification. */
export function validateTurningThreadSpec(spec: TurningThreadSpec): void {
  assertPositive('majorDiameterMm', spec.majorDiameterMm, 'INVALID_OPERATION');
  assertPositive('pitchMm', spec.pitchMm, 'INVALID_OPERATION');
  assertFinite('zStartMm', spec.zStartMm, 'INVALID_OPERATION');
  assertFinite('zEndMm', spec.zEndMm, 'INVALID_OPERATION');
  if (spec.zStartMm <= spec.zEndMm) {
    throw new CamValidationError('INVALID_OPERATION', 'thread zStartMm must be > zEndMm (front-to-back)', 'zEndMm');
  }
  if (spec.threadDepthMm !== undefined) {
    assertPositive('threadDepthMm', spec.threadDepthMm, 'INVALID_OPERATION');
    if (spec.threadDepthMm >= spec.majorDiameterMm / 2) {
      throw new CamValidationError('INVALID_OPERATION', 'threadDepthMm must be < majorDiameterMm / 2', 'threadDepthMm');
    }
  }
  if (spec.passCount !== undefined && (!Number.isInteger(spec.passCount) || spec.passCount < 1)) {
    throw new CamValidationError('INVALID_OPERATION', 'passCount must be an integer >= 1', 'passCount');
  }
  if (spec.springPassCount !== undefined && (!Number.isInteger(spec.springPassCount) || spec.springPassCount < 2)) {
    throw new CamValidationError('INVALID_OPERATION', 'springPassCount must be an integer >= 2', 'springPassCount');
  }
  if (spec.infeedAngleDeg !== undefined) {
    assertFinite('infeedAngleDeg', spec.infeedAngleDeg, 'INVALID_OPERATION');
    if (spec.infeedAngleDeg < 0 || spec.infeedAngleDeg > 30) {
      throw new CamValidationError('INVALID_OPERATION', 'infeedAngleDeg must lie in [0, 30]', 'infeedAngleDeg');
    }
  }
  if (spec.leadInMm !== undefined) {
    assertPositive('leadInMm', spec.leadInMm, 'INVALID_OPERATION');
  }
}

/** Validate a complete `TurningProgram` before post-processing or back-plot verification. */
export function validateTurningProgram(program: TurningProgram): void {
  validateTurningProfile(program.profile);
  validateTurningStock(program.stock, program.profile);
  if (program.operations.length === 0) {
    throw new CamValidationError('INVALID_OPERATION', 'TurningProgram must contain at least one operation', 'operations');
  }
  for (const op of program.operations) {
    validateTurningTool(op.tool);
    if (op.moves.length === 0) {
      throw new CamValidationError('INVALID_OPERATION', `Operation "${op.operationId}" contains zero moves`, 'moves');
    }
  }
}
