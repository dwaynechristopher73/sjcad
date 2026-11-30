/**
 * Headless CAM Tool Library, CNC Shop Presets & Validation (`M7.1`, `A3` §4.2, `OWNER-INPUTS` §2/`OR-08`).
 *
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm` imports), canonical IEEE-754 mm.
 * All uncalibrated shop defaults carry `sourceTag: 'reference-default'` until owner hardware calibration.
 */

import type { BoundingBox } from '@sjcad/kernel';
import {
  DEFAULT_CNC_ENVELOPE_DATA,
  DEFAULT_MATERIAL_PRESETS_DATA,
  STARTER_SHOP_TOOL_LIBRARY_DATA,
} from './tool-library-catalog-data.js';

/** Provenance tag distinguishing uncalibrated reference presets from owner-measured values. */
export type CamSourceTag = 'reference-default' | 'owner-calibrated';

/** Structured error codes for CAM parameter, geometry, WCS, stock, and memory validation. */
export type CamValidationErrorCode =
  | 'INVALID_TOOL_GEOMETRY'
  | 'INVALID_STEP_PARAMETER'
  | 'INVALID_WCS_FRAME'
  | 'INVALID_STOCK'
  | 'EMPTY_OFFSET_COLLAPSE'
  | 'ZMAP_MEMORY_LIMIT_EXCEEDED'
  | 'INVALID_OPERATION'
  | 'INVALID_SURFACE'
  | 'UNSUPPORTED_DIALECT_FEATURE'
  | 'KINEMATICS_LIMIT_EXCEEDED'
  | 'TRIDEXEL_MEMORY_LIMIT_EXCEEDED'
  | 'POST_BACKPLOT_MISMATCH';

/** Structured validation error thrown by all headless `@sjcad/cam` validators and kernels. */
export class CamValidationError extends Error {
  readonly code: CamValidationErrorCode;
  readonly field?: string | undefined;

  constructor(code: CamValidationErrorCode, message: string, field?: string) {
    super(message);
    this.name = 'CamValidationError';
    this.code = code;
    this.field = field;
  }
}

/** Supported CAM cutting tool categories covering 2.5D, 3-axis, laser, and knife operations. */
export type CamToolKind =
  | 'flat-endmill'
  | 'ball-endmill'
  | 'bull-nose'
  | 'chamfer'
  | 'drill'
  | 'tap'
  | 'boring-bar'
  | 'thread-mill'
  | 'laser'
  | 'drag-knife'
  | 'tangential-knife';

/** Controller-agnostic coolant mode recorded in canonical `CamProgram` IR. */
export type CamCoolantMode = 'off' | 'flood' | 'mist' | 'air' | 'through-spindle';

/** Stepped cylindrical holder segment measured upward from the tool gauge line (for `M7.2` `C-08`). */
export interface CamHolderSegment {
  readonly heightMm: number;
  readonly diameterMm: number;
}

/** Complete headless CAM cutting tool definition in canonical millimeters. */
export interface CamToolDefinition {
  readonly id: string;
  readonly name: string;
  readonly kind: CamToolKind;
  readonly toolNumber: number;
  readonly lengthOffsetRegister: number;
  readonly diameterOffsetRegister: number;
  readonly diameterMm: number;
  readonly cornerRadiusMm: number;
  readonly tipAngleDeg?: number | undefined;
  readonly fluteLengthMm: number;
  readonly fluteCount: number;
  readonly shankDiameterMm: number;
  readonly overallStickoutMm: number;
  readonly holderProfile?: readonly CamHolderSegment[] | undefined;
  readonly coating?: string | undefined;
  readonly defaultSpindleRpm: number;
  readonly defaultFeedRateMmPerMin: number;
  readonly defaultPlungeFeedMmPerMin: number;
  readonly defaultCoolant: CamCoolantMode;
  /** Trailing blade offset for `drag-knife` tools in mm. */
  readonly bladeOffsetMm?: number | undefined;
  readonly sourceTag: CamSourceTag;
}

/** Conservative CNC machine envelope preset (Haas Mini Mill / Tormach 1100MX class per `A3` §4.2). */
export interface CamMachineEnvelopePreset {
  readonly id: string;
  readonly label: string;
  readonly xTravelMm: number;
  readonly yTravelMm: number;
  readonly zTravelMm: number;
  readonly minSpindleRpm: number;
  readonly maxSpindleRpm: number;
  readonly spindlePowerKw: number;
  readonly referenceMachineClasses: readonly string[];
  readonly sourceTag: CamSourceTag;
}

/** Shop material machining preset identifiers (`A3` §4.2 Table C). */
export type CamMaterialPresetId = 'al-6061-t6' | 'brass-c36000' | 'stainless-304-316l';

/** Conservative cutting parameter preset keyed by shop alloy (`A3` §4.2 Table C). */
export interface CamMaterialFeedSpeedPreset {
  readonly id: CamMaterialPresetId;
  readonly name: string;
  readonly recommendedCoating: string;
  readonly recommendedFlutes: number;
  readonly surfaceSpeedMPerMin: number;
  readonly chipLoadMmPerTooth: number;
  readonly minChipLoadMmPerTooth: number;
  readonly adaptiveAxialDepthFactor: number;
  readonly adaptiveRadialStepoverPct: number;
  readonly targetEngagementAngleDeg: number;
  readonly peckDepthFactor: number;
  readonly coolant: CamCoolantMode;
  readonly notes: string;
  readonly sourceTag: CamSourceTag;
}

/** Computed feeds, speeds, and adaptive stepover recommendation for a tool + material pair. */
export interface ComputedFeedsAndSpeeds {
  readonly toolId: string;
  readonly materialId: CamMaterialPresetId;
  readonly spindleRpm: number;
  readonly feedRateMmPerMin: number;
  readonly plungeFeedMmPerMin: number;
  readonly adaptiveAxialDepthMm: number;
  readonly adaptiveStepoverMm: number;
  readonly targetEngagementAngleDeg: number;
  readonly peckDepthMm: number;
  readonly coolant: CamCoolantMode;
  readonly sourceTag: CamSourceTag;
}

/**
 * Conservative intersection of Haas Mini Mill (`406 × 356 × 381 / 406 × 305 × 254 mm`)
 * and Tormach 1100MX (`457 × 279 × 413 mm`) envelopes (`A3` §4.2, `REFERENCE-SPECS` §4.3).
 */
export const DEFAULT_CNC_ENVELOPE_MM: CamMachineEnvelopePreset = DEFAULT_CNC_ENVELOPE_DATA;

/** Conservative feeds, speeds, and engagement defaults for `6k–10k rpm` shop CNC class (`A3` §4.2). */
export const DEFAULT_MATERIAL_PRESETS: Readonly<
  Record<CamMaterialPresetId, CamMaterialFeedSpeedPreset>
> = DEFAULT_MATERIAL_PRESETS_DATA;

/** Starter shop tool library covering milling, drilling, threading, laser, and knife workflows (`A3` §4.2). */
export const STARTER_SHOP_TOOL_LIBRARY: readonly CamToolDefinition[] = STARTER_SHOP_TOOL_LIBRARY_DATA;

/** Validate a positive finite numeric machining step parameter. */
export function validatePositiveStep(field: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new CamValidationError(
      'INVALID_STEP_PARAMETER',
      `${field} must be a positive finite number, received ${String(value)}.`,
      field,
    );
  }
}

/** Validate a non-negative finite numeric machining parameter. */
export function validateNonNegativeFinite(field: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new CamValidationError(
      'INVALID_STEP_PARAMETER',
      `${field} must be a non-negative finite number, received ${String(value)}.`,
      field,
    );
  }
}

/** Validate a `CamToolDefinition`, throwing `CamValidationError` on invalid geometry or registers. */
export function validateCamToolDefinition(tool: CamToolDefinition): void {
  if (tool.id.trim().length === 0) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'Tool id must be non-empty.', 'id');
  }
  if (!Number.isInteger(tool.toolNumber) || tool.toolNumber < 1) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `toolNumber must be a positive integer, received ${String(tool.toolNumber)}.`,
      'toolNumber',
    );
  }
  if (!Number.isInteger(tool.lengthOffsetRegister) || tool.lengthOffsetRegister < 0) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `lengthOffsetRegister must be a non-negative integer, received ${String(tool.lengthOffsetRegister)}.`,
      'lengthOffsetRegister',
    );
  }
  if (!Number.isInteger(tool.diameterOffsetRegister) || tool.diameterOffsetRegister < 0) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `diameterOffsetRegister must be a non-negative integer, received ${String(tool.diameterOffsetRegister)}.`,
      'diameterOffsetRegister',
    );
  }
  if (!Number.isFinite(tool.diameterMm) || tool.diameterMm <= 0) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `diameterMm must be strictly positive, received ${String(tool.diameterMm)}.`,
      'diameterMm',
    );
  }
  const radiusMm = tool.diameterMm * 0.5;
  if (!Number.isFinite(tool.cornerRadiusMm) || tool.cornerRadiusMm < 0) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `cornerRadiusMm must be non-negative, received ${String(tool.cornerRadiusMm)}.`,
      'cornerRadiusMm',
    );
  }
  if (tool.cornerRadiusMm > radiusMm + 1e-9) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `cornerRadiusMm (${String(tool.cornerRadiusMm)}) cannot exceed tool radius (${String(radiusMm)}).`,
      'cornerRadiusMm',
    );
  }
  if (tool.kind === 'ball-endmill' && Math.abs(tool.cornerRadiusMm - radiusMm) > 1e-6) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `Ball endmill cornerRadiusMm (${String(tool.cornerRadiusMm)}) must equal diameterMm / 2 (${String(radiusMm)}).`,
      'cornerRadiusMm',
    );
  }
  if (tool.kind === 'flat-endmill' && tool.cornerRadiusMm > 1e-9) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `Flat endmill cornerRadiusMm must be 0, received ${String(tool.cornerRadiusMm)}.`,
      'cornerRadiusMm',
    );
  }
  if (
    tool.kind === 'bull-nose' &&
    (tool.cornerRadiusMm <= 1e-9 || tool.cornerRadiusMm >= radiusMm - 1e-9)
  ) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `Bull-nose cornerRadiusMm (${String(tool.cornerRadiusMm)}) must be strictly in (0, diameterMm / 2).`,
      'cornerRadiusMm',
    );
  }
  if (tool.tipAngleDeg !== undefined) {
    if (!Number.isFinite(tool.tipAngleDeg) || tool.tipAngleDeg <= 0 || tool.tipAngleDeg >= 180) {
      throw new CamValidationError(
        'INVALID_TOOL_GEOMETRY',
        `tipAngleDeg must be in (0, 180), received ${String(tool.tipAngleDeg)}.`,
        'tipAngleDeg',
      );
    }
  }
  if (!Number.isFinite(tool.fluteLengthMm) || tool.fluteLengthMm <= 0) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `fluteLengthMm must be strictly positive, received ${String(tool.fluteLengthMm)}.`,
      'fluteLengthMm',
    );
  }
  if (!Number.isInteger(tool.fluteCount) || tool.fluteCount < 0) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `fluteCount must be a non-negative integer, received ${String(tool.fluteCount)}.`,
      'fluteCount',
    );
  }
  if (!Number.isFinite(tool.shankDiameterMm) || tool.shankDiameterMm <= 0) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `shankDiameterMm must be strictly positive, received ${String(tool.shankDiameterMm)}.`,
      'shankDiameterMm',
    );
  }
  if (!Number.isFinite(tool.overallStickoutMm) || tool.overallStickoutMm < tool.fluteLengthMm) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `overallStickoutMm (${String(tool.overallStickoutMm)}) must be >= fluteLengthMm (${String(tool.fluteLengthMm)}).`,
      'overallStickoutMm',
    );
  }
  if (tool.holderProfile !== undefined) {
    for (let i = 0; i < tool.holderProfile.length; i += 1) {
      const seg = tool.holderProfile[i]!;
      if (!Number.isFinite(seg.heightMm) || seg.heightMm <= 0) {
        throw new CamValidationError(
          'INVALID_TOOL_GEOMETRY',
          `holderProfile[${String(i)}].heightMm must be strictly positive.`,
          'holderProfile',
        );
      }
      if (!Number.isFinite(seg.diameterMm) || seg.diameterMm <= 0) {
        throw new CamValidationError(
          'INVALID_TOOL_GEOMETRY',
          `holderProfile[${String(i)}].diameterMm must be strictly positive.`,
          'holderProfile',
        );
      }
    }
  }
  if (!Number.isFinite(tool.defaultSpindleRpm) || tool.defaultSpindleRpm < 0) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `defaultSpindleRpm must be non-negative, received ${String(tool.defaultSpindleRpm)}.`,
      'defaultSpindleRpm',
    );
  }
  if (!Number.isFinite(tool.defaultFeedRateMmPerMin) || tool.defaultFeedRateMmPerMin <= 0) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `defaultFeedRateMmPerMin must be strictly positive, received ${String(tool.defaultFeedRateMmPerMin)}.`,
      'defaultFeedRateMmPerMin',
    );
  }
  if (!Number.isFinite(tool.defaultPlungeFeedMmPerMin) || tool.defaultPlungeFeedMmPerMin <= 0) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `defaultPlungeFeedMmPerMin must be strictly positive, received ${String(tool.defaultPlungeFeedMmPerMin)}.`,
      'defaultPlungeFeedMmPerMin',
    );
  }
  if (tool.kind === 'drag-knife') {
    if (
      tool.bladeOffsetMm === undefined ||
      !Number.isFinite(tool.bladeOffsetMm) ||
      tool.bladeOffsetMm <= 0
    ) {
      throw new CamValidationError(
        'INVALID_TOOL_GEOMETRY',
        'drag-knife tool requires a positive finite bladeOffsetMm.',
        'bladeOffsetMm',
      );
    }
  }
}

/** Look up a starter shop tool by id. */
export function findStarterShopTool(toolId: string): CamToolDefinition | undefined {
  return STARTER_SHOP_TOOL_LIBRARY.find((tool) => tool.id === toolId);
}

/**
 * Compute conservative feeds, speeds, and adaptive stepover for a tool + material pair,
 * clamping spindle RPM into the active CNC machine envelope.
 */
export function computeMaterialFeedsAndSpeeds(
  tool: CamToolDefinition,
  materialId: CamMaterialPresetId,
  envelope: CamMachineEnvelopePreset = DEFAULT_CNC_ENVELOPE_MM,
): ComputedFeedsAndSpeeds {
  validateCamToolDefinition(tool);
  const preset = DEFAULT_MATERIAL_PRESETS[materialId];
  const rawRpm = (1_000 * preset.surfaceSpeedMPerMin) / (Math.PI * tool.diameterMm);
  const spindleRpm = Math.round(
    Math.max(envelope.minSpindleRpm, Math.min(envelope.maxSpindleRpm, rawRpm)),
  );
  const flutes = Math.max(1, tool.fluteCount || preset.recommendedFlutes);
  const chipLoad = Math.max(
    preset.minChipLoadMmPerTooth,
    preset.chipLoadMmPerTooth * Math.min(1.25, Math.max(0.5, tool.diameterMm / 6)),
  );
  const feedRateMmPerMin = Math.round(spindleRpm * flutes * chipLoad);
  const plungeFeedMmPerMin = Math.max(50, Math.round(feedRateMmPerMin * 0.25));
  const adaptiveAxialDepthMm = Math.min(
    tool.fluteLengthMm,
    tool.diameterMm * preset.adaptiveAxialDepthFactor,
  );
  const radiusMm = tool.diameterMm * 0.5;
  const targetRad = (preset.targetEngagementAngleDeg * Math.PI) / 180;
  const aeFromAngle = radiusMm * (1 - Math.cos(targetRad));
  const aeFromPct = tool.diameterMm * (preset.adaptiveRadialStepoverPct / 100);
  const adaptiveStepoverMm = Math.min(aeFromAngle, aeFromPct);
  const peckDepthMm = tool.diameterMm * preset.peckDepthFactor;

  return {
    toolId: tool.id,
    materialId,
    spindleRpm,
    feedRateMmPerMin,
    plungeFeedMmPerMin,
    adaptiveAxialDepthMm,
    adaptiveStepoverMm,
    targetEngagementAngleDeg: preset.targetEngagementAngleDeg,
    peckDepthMm,
    coolant: preset.coolant,
    sourceTag:
      tool.sourceTag === 'owner-calibrated' &&
      preset.sourceTag === 'owner-calibrated' &&
      envelope.sourceTag === 'owner-calibrated'
        ? 'owner-calibrated'
        : 'reference-default',
  };
}

/** Check whether a stock bounding box fits within the configured CNC machine travel envelope. */
export function checkStockFitsMachineEnvelope(
  stockBoundsMm: BoundingBox,
  envelope: CamMachineEnvelopePreset = DEFAULT_CNC_ENVELOPE_MM,
): {
  readonly fits: boolean;
  readonly spanMm: readonly [number, number, number];
  readonly exceededAxes: readonly ('X' | 'Y' | 'Z')[];
  readonly sourceTag: CamSourceTag;
} {
  const dx = stockBoundsMm.max[0] - stockBoundsMm.min[0];
  const dy = stockBoundsMm.max[1] - stockBoundsMm.min[1];
  const dz = stockBoundsMm.max[2] - stockBoundsMm.min[2];
  const exceededAxes: ('X' | 'Y' | 'Z')[] = [];
  if (dx > envelope.xTravelMm + 1e-9) exceededAxes.push('X');
  if (dy > envelope.yTravelMm + 1e-9) exceededAxes.push('Y');
  if (dz > envelope.zTravelMm + 1e-9) exceededAxes.push('Z');
  return {
    fits: exceededAxes.length === 0,
    spanMm: [dx, dy, dz],
    exceededAxes,
    sourceTag: envelope.sourceTag,
  };
}
