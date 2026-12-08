/**
 * Headless Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle Schema, Presets & Validators
 * (`H-07` Phase 2, `EQ-CAM-010`, `OR-08`).
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm` imports), canonical mm.
 */

import type { PrecisionProfileId } from '@sjcad/kernel';
import type { CamWcsOffset } from '../ir/cam-ir.js';
import {
  CamValidationError,
  type CamCoolantMode,
  type CamSourceTag,
  type CamValidationErrorCode,
} from '../library/tool-library.js';
import {
  validateTurningStock,
  type TurningCoordinateMode,
  type TurningDialectId,
  type TurningStockSpec,
} from './turning-schema.js';

export type MillTurnOperationKind =
  | 'millturn-c-polar-polygon'
  | 'millturn-axial-bolt-circle'
  | 'millturn-radial-cross-drill'
  | 'millturn-y-axis-slot'
  | 'millturn-swiss-subspindle-transfer';

export type MillTurnMachinePresetId = 'haas-st10y-millturn' | 'fanuc-0itf-swiss-sub' | 'linuxcnc-cy-millturn';
export type LiveToolOrientation = 'axial' | 'radial';
export type LiveToolKind = 'live-endmill' | 'live-drill' | 'live-slotting-saw';
export type PolarInterpolationMode = 'G112' | 'G12.1' | 'interpolated-xc';
export type SubSpindleBackWorkKind = 'back-chamfer' | 'back-center-drill' | 'back-screw-slot';

export interface LiveToolSpec {
  readonly id: string; readonly name: string; readonly toolNumber: number; readonly offsetRegister: number;
  readonly orientation: LiveToolOrientation; readonly kind: LiveToolKind; readonly diameterMm: number;
  readonly flutes: number; readonly maxRpm: number; readonly minRpm: number;
  readonly spindleDirection: 'cw' | 'ccw'; readonly sourceTag: CamSourceTag;
}

export interface MillTurnMachineCapabilities {
  readonly id: MillTurnMachinePresetId; readonly name: string; readonly dialect: TurningDialectId;
  readonly hasCAxis: true; readonly hasYAxis: boolean; readonly yTravelHalfMm: number;
  readonly hasSubSpindle: boolean; readonly maxMainSpindleRpm: number; readonly maxLiveToolRpm: number;
  readonly maxSubSpindleRpm: number; readonly maxCAxisDegPerMin: number; readonly cAxisIndexResolutionDeg: number;
  readonly polarInterpolationMode: PolarInterpolationMode; readonly defaultCoordinateMode: TurningCoordinateMode;
  readonly sourceTag: CamSourceTag;
}

export interface CPolarPolygonSpec {
  readonly sides: 2 | 4 | 6 | 8;
  readonly acrossFlatsMm: number;
  readonly zStartMm: number;
  readonly zEndMm: number;
  readonly stepdownMm: number;
  readonly cornerRadiusMm?: number | undefined;
  readonly startAngleDeg?: number | undefined;
  readonly liveRpm: number;
  readonly feedMmPerMin: number;
}

export interface AxialBoltCircleSpec {
  readonly holeCount: number;
  readonly boltCircleDiameterMm: number;
  readonly startAngleDeg: number;
  readonly zStartMm: number;
  readonly depthMm: number;
  readonly peckDepthMm: number;
  readonly retractClearanceMm: number;
  readonly liveRpm: number;
  readonly plungeFeedMmPerMin: number;
}

export interface RadialCrossDrillSpec {
  readonly anglesDeg: readonly number[];
  readonly zCenterMm: number;
  readonly depthFromOdMm: number;
  readonly throughHole?: boolean | undefined;
  readonly peckDepthMm: number;
  readonly retractClearanceMm: number;
  readonly liveRpm: number;
  readonly plungeFeedMmPerMin: number;
}

export interface YAxisSlotSpec {
  readonly planeMode: 'radial-yz' | 'face-xy';
  readonly cAngleDeg: number;
  readonly yCenterMm: number;
  readonly slotWidthMm: number;
  readonly zStartMm: number;
  readonly zEndMm: number;
  readonly floorRadiusOrZMm: number;
  readonly stepdownMm: number;
  readonly liveRpm: number;
  readonly feedMmPerMin: number;
}

export interface SwissSubSpindleTransferSpec {
  readonly partLengthMm: number;
  readonly partingZBackMm: number;
  readonly partingBladeWidthMm: number;
  readonly bladeDatumEdge?: 'left' | 'right' | undefined;
  readonly gripLengthMm: number;
  readonly minTransferClearanceMm?: number | undefined;
  readonly syncRpm: number;
  readonly phaseOffsetDeg?: number | undefined;
  readonly subWcsOffset: CamWcsOffset;
  readonly backWorkKind: SubSpindleBackWorkKind;
  readonly backWorkDepthMm: number;
  readonly backWorkTool?: LiveToolSpec | undefined;
  readonly backWorkRpm?: number | undefined;
  readonly backWorkFeedMmPerMin?: number | undefined;
}

export type MillTurnMoveKind =
  | 'comment' | 'tool-change' | 'coolant' | 'main-spindle-stop'
  | 'c-axis-mode' | 'c-axis-clamp' | 'live-spindle-on' | 'live-spindle-off'
  | 'plane-select' | 'polar-mode' | 'feed-mode' | 'spindle-sync'
  | 'sub-collet' | 'sub-wcs' | 'rapid' | 'linear' | 'sub-rapid' | 'sub-linear' | 'parting-cutoff';

export interface MillTurnMove {
  readonly kind: MillTurnMoveKind;
  readonly rMm?: number | undefined;
  readonly yMm?: number | undefined;
  readonly zMm?: number | undefined;
  readonly cDeg?: number | undefined;
  readonly polarXcMm?: number | undefined;
  readonly polarYcMm?: number | undefined;
  readonly subZMm?: number | undefined;
  readonly subCDeg?: number | undefined;
  readonly feedRate?: number | undefined;
  readonly feedMode?: 'mm-per-min' | 'mm-per-rev' | undefined;
  readonly rpm?: number | undefined;
  readonly direction?: 'cw' | 'ccw' | undefined;
  readonly enabled?: boolean | undefined;
  readonly clamped?: boolean | undefined;
  readonly plane?: 'G17' | 'G18' | 'G19' | undefined;
  readonly wcs?: CamWcsOffset | undefined;
  readonly toolNumber?: number | undefined;
  readonly offsetRegister?: number | undefined;
  readonly coolant?: CamCoolantMode | undefined;
  readonly text?: string | undefined;
}

export interface MillTurnAcrossFlatsMeta {
  readonly sides: 2 | 4 | 6 | 8;
  readonly acrossFlatsMm: number;
  readonly toolRadiusMm: number;
  readonly startAngleDeg: number;
  readonly zStartMm: number;
  readonly zEndMm: number;
}

export interface MillTurnSubSpindleMeta {
  readonly partLengthMm: number;
  readonly partingZBackMm: number;
  readonly gripZMm: number;
  readonly partingCutZMm: number;
  readonly transferClearanceMm: number;
  readonly minTransferClearanceMm: number;
  readonly backFaceDatumZMm: number;
  readonly syncRpm: number;
  readonly subWcsOffset: CamWcsOffset;
}

export interface MillTurnOperationResult {
  readonly operationId: string;
  readonly name: string;
  readonly kind: MillTurnOperationKind;
  readonly tool: LiveToolSpec;
  readonly moves: readonly MillTurnMove[];
  readonly estimatedTimeSec: number;
  readonly cAxisIndexCount: number;
  readonly maxYExcursionMm: number;
  readonly minPolarRadiusMm: number | null;
  readonly acrossFlatsMeta?: MillTurnAcrossFlatsMeta | undefined;
  readonly subSpindleMeta?: MillTurnSubSpindleMeta | undefined;
  readonly diagnostics: readonly string[];
}

export interface MillTurnProgram {
  readonly id: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly wcsOffset: CamWcsOffset;
  readonly machine: MillTurnMachineCapabilities;
  readonly stock: TurningStockSpec;
  readonly operations: readonly MillTurnOperationResult[];
  readonly totalEstimatedTimeSec: number;
  readonly hasSubSpindleTransfer: boolean;
  readonly warnings: readonly string[];
}

/** Frozen reference-default mill-turn machine presets (`OR-08`). */
export const MILLTURN_MACHINE_PRESETS: Readonly<Record<MillTurnMachinePresetId, MillTurnMachineCapabilities>> =
  Object.freeze({
    'haas-st10y-millturn': Object.freeze({
      id: 'haas-st10y-millturn', name: 'Haas ST-10Y NGC Reference Mill-Turn', dialect: 'haas-lathe',
      hasCAxis: true, hasYAxis: true, yTravelHalfMm: 50.8, hasSubSpindle: true,
      maxMainSpindleRpm: 6000, maxLiveToolRpm: 6000, maxSubSpindleRpm: 6000,
      maxCAxisDegPerMin: 18_000, cAxisIndexResolutionDeg: 0.001,
      polarInterpolationMode: 'G112', defaultCoordinateMode: 'diameter', sourceTag: 'reference-default',
    }),
    'fanuc-0itf-swiss-sub': Object.freeze({
      id: 'fanuc-0itf-swiss-sub', name: 'Fanuc 0i-TF / Citizen-Class Reference Swiss Sub-Spindle', dialect: 'fanuc-lathe',
      hasCAxis: true, hasYAxis: true, yTravelHalfMm: 25.0, hasSubSpindle: true,
      maxMainSpindleRpm: 10_000, maxLiveToolRpm: 8000, maxSubSpindleRpm: 10_000,
      maxCAxisDegPerMin: 36_000, cAxisIndexResolutionDeg: 0.001,
      polarInterpolationMode: 'G12.1', defaultCoordinateMode: 'diameter', sourceTag: 'reference-default',
    }),
    'linuxcnc-cy-millturn': Object.freeze({
      id: 'linuxcnc-cy-millturn', name: 'LinuxCNC C/Y Reference Mill-Turn', dialect: 'linuxcnc-lathe',
      hasCAxis: true, hasYAxis: true, yTravelHalfMm: 40.0, hasSubSpindle: true,
      maxMainSpindleRpm: 4000, maxLiveToolRpm: 6000, maxSubSpindleRpm: 4000,
      maxCAxisDegPerMin: 14_400, cAxisIndexResolutionDeg: 0.001,
      polarInterpolationMode: 'interpolated-xc', defaultCoordinateMode: 'diameter', sourceTag: 'reference-default',
    }),
  });

/** Frozen starter live-tool presets for industrial & horology scales (`OR-08`). */
export const LIVE_TOOL_PRESETS: readonly LiveToolSpec[] = Object.freeze([
  Object.freeze({ id: 'live-em-6mm-axial', name: 'Axial Live Endmill Ø6.0 mm (4F)', toolNumber: 11, offsetRegister: 11, orientation: 'axial', kind: 'live-endmill', diameterMm: 6.0, flutes: 4, maxRpm: 6000, minRpm: 500, spindleDirection: 'cw', sourceTag: 'reference-default' }),
  Object.freeze({ id: 'live-em-4mm-radial', name: 'Radial Live Endmill Ø4.0 mm (4F)', toolNumber: 12, offsetRegister: 12, orientation: 'radial', kind: 'live-endmill', diameterMm: 4.0, flutes: 4, maxRpm: 6000, minRpm: 500, spindleDirection: 'cw', sourceTag: 'reference-default' }),
  Object.freeze({ id: 'live-em-04mm-horology-axial', name: 'Micro Horology Axial Endmill Ø0.40 mm (2F)', toolNumber: 13, offsetRegister: 13, orientation: 'axial', kind: 'live-endmill', diameterMm: 0.4, flutes: 2, maxRpm: 8000, minRpm: 1000, spindleDirection: 'cw', sourceTag: 'reference-default' }),
  Object.freeze({ id: 'live-drill-3mm-axial', name: 'Axial Live Drill Ø3.0 mm', toolNumber: 14, offsetRegister: 14, orientation: 'axial', kind: 'live-drill', diameterMm: 3.0, flutes: 2, maxRpm: 6000, minRpm: 500, spindleDirection: 'cw', sourceTag: 'reference-default' }),
  Object.freeze({ id: 'live-drill-25mm-radial', name: 'Radial Live Cross-Drill Ø2.5 mm', toolNumber: 15, offsetRegister: 15, orientation: 'radial', kind: 'live-drill', diameterMm: 2.5, flutes: 2, maxRpm: 6000, minRpm: 500, spindleDirection: 'cw', sourceTag: 'reference-default' }),
  Object.freeze({ id: 'live-saw-03mm-horology-radial', name: 'Horology Back-Slot Saw Ø0.30 mm', toolNumber: 16, offsetRegister: 16, orientation: 'radial', kind: 'live-slotting-saw', diameterMm: 0.3, flutes: 4, maxRpm: 8000, minRpm: 1000, spindleDirection: 'cw', sourceTag: 'reference-default' }),
  Object.freeze({ id: 'live-chamfer-4mm-axial', name: 'Axial Live Back-Chamfer / Center Tool Ø4.0 mm', toolNumber: 17, offsetRegister: 17, orientation: 'axial', kind: 'live-endmill', diameterMm: 4.0, flutes: 2, maxRpm: 6000, minRpm: 500, spindleDirection: 'cw', sourceTag: 'reference-default' }),
]);

/** Look up a reference live tool preset by ID. */
export function findLiveToolPreset(id: string): LiveToolSpec | undefined {
  return LIVE_TOOL_PRESETS.find((t) => t.id === id);
}

function assertPositive(field: string, value: number, code: CamValidationErrorCode): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new CamValidationError(code, `${field} must be > 0, received ${String(value)}`, field);
  }
}

/** Validate a live-tooling cutter specification against physical & machine RPM limits. */
export function validateLiveTool(tool: LiveToolSpec, machine?: MillTurnMachineCapabilities): void {
  if (!Number.isInteger(tool.toolNumber) || tool.toolNumber < 1 || tool.toolNumber > 99) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'toolNumber must be an integer in 1..99', 'toolNumber');
  }
  if (!Number.isInteger(tool.offsetRegister) || tool.offsetRegister < 1 || tool.offsetRegister > 99) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'offsetRegister must be an integer in 1..99', 'offsetRegister');
  }
  assertPositive('diameterMm', tool.diameterMm, 'INVALID_TOOL_GEOMETRY');
  if (!Number.isInteger(tool.flutes) || tool.flutes < 1) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'flutes must be an integer >= 1', 'flutes');
  }
  assertPositive('minRpm', tool.minRpm, 'INVALID_TOOL_GEOMETRY');
  assertPositive('maxRpm', tool.maxRpm, 'INVALID_TOOL_GEOMETRY');
  if (tool.minRpm > tool.maxRpm) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'minRpm must be <= maxRpm', 'minRpm');
  }
  if (machine !== undefined && tool.minRpm > machine.maxLiveToolRpm) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', 'Tool minRpm exceeds machine maxLiveToolRpm', 'minRpm');
  }
}

/** Validate mill-turn machine kinematics capabilities. */
export function validateMillTurnMachine(machine: MillTurnMachineCapabilities): void {
  assertPositive('maxMainSpindleRpm', machine.maxMainSpindleRpm, 'KINEMATICS_LIMIT_EXCEEDED');
  assertPositive('maxLiveToolRpm', machine.maxLiveToolRpm, 'KINEMATICS_LIMIT_EXCEEDED');
  assertPositive('maxCAxisDegPerMin', machine.maxCAxisDegPerMin, 'KINEMATICS_LIMIT_EXCEEDED');
  assertPositive('cAxisIndexResolutionDeg', machine.cAxisIndexResolutionDeg, 'KINEMATICS_LIMIT_EXCEEDED');
  if (!Number.isFinite(machine.yTravelHalfMm) || machine.yTravelHalfMm < 0 || (machine.hasYAxis && machine.yTravelHalfMm <= 0)) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', 'Invalid yTravelHalfMm for machine Y-axis config', 'yTravelHalfMm');
  }
  if (machine.hasSubSpindle) {
    assertPositive('maxSubSpindleRpm', machine.maxSubSpindleRpm, 'KINEMATICS_LIMIT_EXCEEDED');
  }
}

/** Validate a complete `MillTurnProgram` prior to post-processing or back-plot verification. */
export function validateMillTurnProgram(program: MillTurnProgram): void {
  validateMillTurnMachine(program.machine);
  validateTurningStock(program.stock);
  if (program.operations.length === 0) {
    throw new CamValidationError('INVALID_OPERATION', 'MillTurnProgram must contain at least one operation', 'operations');
  }
  for (const op of program.operations) {
    validateLiveTool(op.tool, program.machine);
    if (op.moves.length === 0) {
      throw new CamValidationError('INVALID_OPERATION', `Operation "${op.operationId}" contains zero moves`, 'moves');
    }
  }
}
