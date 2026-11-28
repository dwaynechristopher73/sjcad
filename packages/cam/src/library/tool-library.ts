/**
 * Headless CAM Tool Library, CNC Shop Presets & Validation (`M7.1`, `A3` §4.2, `OWNER-INPUTS` §2/`OR-08`).
 *
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm` imports), canonical IEEE-754 mm.
 * All uncalibrated shop defaults carry `sourceTag: 'reference-default'` until owner hardware calibration.
 */

import type { BoundingBox } from '@sjcad/kernel';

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
export const DEFAULT_CNC_ENVELOPE_MM: CamMachineEnvelopePreset = Object.freeze({
  id: 'cnc-envelope-haas-tormach-intersection',
  label: 'Haas Mini Mill / Tormach 1100MX Conservative Intersection (TODO-OWNER)',
  xTravelMm: 406,
  yTravelMm: 279,
  zTravelMm: 254,
  minSpindleRpm: 500,
  maxSpindleRpm: 10_000,
  spindlePowerKw: 1.5,
  referenceMachineClasses: Object.freeze(['Haas Mini Mill', 'Tormach 1100MX'] as const),
  sourceTag: 'reference-default',
});

/** Conservative feeds, speeds, and engagement defaults for `6k–10k rpm` shop CNC class (`A3` §4.2). */
export const DEFAULT_MATERIAL_PRESETS: Readonly<
  Record<CamMaterialPresetId, CamMaterialFeedSpeedPreset>
> = Object.freeze({
  'al-6061-t6': Object.freeze({
    id: 'al-6061-t6',
    name: 'Aluminum 6061-T6',
    recommendedCoating: 'ZrN / Uncoated Carbide',
    recommendedFlutes: 3,
    surfaceSpeedMPerMin: 200,
    chipLoadMmPerTooth: 0.04,
    minChipLoadMmPerTooth: 0.02,
    adaptiveAxialDepthFactor: 1.5,
    adaptiveRadialStepoverPct: 18,
    targetEngagementAngleDeg: 48,
    peckDepthFactor: 1.25,
    coolant: 'mist',
    notes: 'High chip evacuation; never slot dry without air blast or mist/flood coolant.',
    sourceTag: 'reference-default',
  }),
  'brass-c36000': Object.freeze({
    id: 'brass-c36000',
    name: 'Free-Machining Brass C36000',
    recommendedCoating: 'Uncoated Sharp Carbide (0–5 deg rake)',
    recommendedFlutes: 3,
    surfaceSpeedMPerMin: 150,
    chipLoadMmPerTooth: 0.035,
    minChipLoadMmPerTooth: 0.02,
    adaptiveAxialDepthFactor: 1.25,
    adaptiveRadialStepoverPct: 18,
    targetEngagementAngleDeg: 48,
    peckDepthFactor: 1.25,
    coolant: 'air',
    notes: 'Avoid aggressive positive-rake aluminum cutters; run cast C83600 ~20% slower.',
    sourceTag: 'reference-default',
  }),
  'stainless-304-316l': Object.freeze({
    id: 'stainless-304-316l',
    name: 'Stainless Steel 304 / 316L',
    recommendedCoating: 'AlTiN / TiAlN Variable-Helix Carbide',
    recommendedFlutes: 4,
    surfaceSpeedMPerMin: 68,
    chipLoadMmPerTooth: 0.024,
    minChipLoadMmPerTooth: 0.015,
    adaptiveAxialDepthFactor: 1.25,
    adaptiveRadialStepoverPct: 10,
    targetEngagementAngleDeg: 36,
    peckDepthFactor: 0.75,
    coolant: 'flood',
    notes:
      'Mandatory flood coolant and bounded climb engagement (C-06 <= target + 2 deg) to prevent work hardening.',
    sourceTag: 'reference-default',
  }),
});

const DEFAULT_ER20_HOLDER: readonly CamHolderSegment[] = Object.freeze([
  Object.freeze({ heightMm: 22, diameterMm: 34 }),
  Object.freeze({ heightMm: 30, diameterMm: 46 }),
]);

/** Starter shop tool library covering milling, drilling, threading, laser, and knife workflows (`A3` §4.2). */
export const STARTER_SHOP_TOOL_LIBRARY: readonly CamToolDefinition[] = Object.freeze([
  Object.freeze({
    id: 'endmill-flat-3mm',
    name: '3.0 mm 3F Flat Carbide Endmill',
    kind: 'flat-endmill',
    toolNumber: 1,
    lengthOffsetRegister: 1,
    diameterOffsetRegister: 1,
    diameterMm: 3.0,
    cornerRadiusMm: 0,
    fluteLengthMm: 10,
    fluteCount: 3,
    shankDiameterMm: 6.0,
    overallStickoutMm: 20,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'ZrN',
    defaultSpindleRpm: 10_000,
    defaultFeedRateMmPerMin: 900,
    defaultPlungeFeedMmPerMin: 250,
    defaultCoolant: 'mist',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'endmill-flat-6mm',
    name: '6.0 mm 3F Flat Carbide Endmill',
    kind: 'flat-endmill',
    toolNumber: 2,
    lengthOffsetRegister: 2,
    diameterOffsetRegister: 2,
    diameterMm: 6.0,
    cornerRadiusMm: 0,
    fluteLengthMm: 18,
    fluteCount: 3,
    shankDiameterMm: 6.0,
    overallStickoutMm: 28,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'ZrN',
    defaultSpindleRpm: 9_500,
    defaultFeedRateMmPerMin: 1_140,
    defaultPlungeFeedMmPerMin: 300,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'endmill-flat-10mm',
    name: '10.0 mm 4F Flat Carbide Endmill (AlTiN)',
    kind: 'flat-endmill',
    toolNumber: 3,
    lengthOffsetRegister: 3,
    diameterOffsetRegister: 3,
    diameterMm: 10.0,
    cornerRadiusMm: 0,
    fluteLengthMm: 25,
    fluteCount: 4,
    shankDiameterMm: 10.0,
    overallStickoutMm: 36,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'AlTiN',
    defaultSpindleRpm: 6_400,
    defaultFeedRateMmPerMin: 1_020,
    defaultPlungeFeedMmPerMin: 260,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'endmill-flat-12mm',
    name: '12.0 mm 4F Flat Carbide Endmill (AlTiN)',
    kind: 'flat-endmill',
    toolNumber: 4,
    lengthOffsetRegister: 4,
    diameterOffsetRegister: 4,
    diameterMm: 12.0,
    cornerRadiusMm: 0,
    fluteLengthMm: 30,
    fluteCount: 4,
    shankDiameterMm: 12.0,
    overallStickoutMm: 42,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'AlTiN',
    defaultSpindleRpm: 5_300,
    defaultFeedRateMmPerMin: 950,
    defaultPlungeFeedMmPerMin: 240,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'endmill-ball-3mm',
    name: '3.0 mm 2F Ball Carbide Endmill',
    kind: 'ball-endmill',
    toolNumber: 5,
    lengthOffsetRegister: 5,
    diameterOffsetRegister: 5,
    diameterMm: 3.0,
    cornerRadiusMm: 1.5,
    fluteLengthMm: 10,
    fluteCount: 2,
    shankDiameterMm: 6.0,
    overallStickoutMm: 22,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'AlTiN',
    defaultSpindleRpm: 10_000,
    defaultFeedRateMmPerMin: 700,
    defaultPlungeFeedMmPerMin: 200,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'endmill-ball-6mm',
    name: '6.0 mm 3F Ball Carbide Endmill',
    kind: 'ball-endmill',
    toolNumber: 6,
    lengthOffsetRegister: 6,
    diameterOffsetRegister: 6,
    diameterMm: 6.0,
    cornerRadiusMm: 3.0,
    fluteLengthMm: 18,
    fluteCount: 3,
    shankDiameterMm: 6.0,
    overallStickoutMm: 28,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'AlTiN',
    defaultSpindleRpm: 9_500,
    defaultFeedRateMmPerMin: 1_050,
    defaultPlungeFeedMmPerMin: 260,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'endmill-bullnose-6mm-r05',
    name: '6.0 mm R0.5 4F Bull-Nose Carbide Endmill',
    kind: 'bull-nose',
    toolNumber: 7,
    lengthOffsetRegister: 7,
    diameterOffsetRegister: 7,
    diameterMm: 6.0,
    cornerRadiusMm: 0.5,
    fluteLengthMm: 18,
    fluteCount: 4,
    shankDiameterMm: 6.0,
    overallStickoutMm: 28,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'AlTiN',
    defaultSpindleRpm: 8_000,
    defaultFeedRateMmPerMin: 960,
    defaultPlungeFeedMmPerMin: 240,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'endmill-bullnose-10mm-r10',
    name: '10.0 mm R1.0 4F Bull-Nose Carbide Endmill',
    kind: 'bull-nose',
    toolNumber: 8,
    lengthOffsetRegister: 8,
    diameterOffsetRegister: 8,
    diameterMm: 10.0,
    cornerRadiusMm: 1.0,
    fluteLengthMm: 25,
    fluteCount: 4,
    shankDiameterMm: 10.0,
    overallStickoutMm: 36,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'AlTiN',
    defaultSpindleRpm: 6_000,
    defaultFeedRateMmPerMin: 900,
    defaultPlungeFeedMmPerMin: 220,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'chamfer-6mm-90deg',
    name: '6.0 mm 90 deg Spot / Chamfer Mill',
    kind: 'chamfer',
    toolNumber: 9,
    lengthOffsetRegister: 9,
    diameterOffsetRegister: 9,
    diameterMm: 6.0,
    cornerRadiusMm: 0,
    tipAngleDeg: 90,
    fluteLengthMm: 12,
    fluteCount: 2,
    shankDiameterMm: 6.0,
    overallStickoutMm: 24,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'TiAlN',
    defaultSpindleRpm: 8_000,
    defaultFeedRateMmPerMin: 640,
    defaultPlungeFeedMmPerMin: 180,
    defaultCoolant: 'mist',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'drill-5mm-jobber',
    name: '5.0 mm 118 deg Carbide Jobber Drill',
    kind: 'drill',
    toolNumber: 10,
    lengthOffsetRegister: 10,
    diameterOffsetRegister: 10,
    diameterMm: 5.0,
    cornerRadiusMm: 0,
    tipAngleDeg: 118,
    fluteLengthMm: 35,
    fluteCount: 2,
    shankDiameterMm: 5.0,
    overallStickoutMm: 48,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'TiAlN',
    defaultSpindleRpm: 4_500,
    defaultFeedRateMmPerMin: 320,
    defaultPlungeFeedMmPerMin: 320,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'tap-m6x1',
    name: 'M6 x 1.0 Spiral-Flute Rigid Tap',
    kind: 'tap',
    toolNumber: 11,
    lengthOffsetRegister: 11,
    diameterOffsetRegister: 11,
    diameterMm: 6.0,
    cornerRadiusMm: 0,
    fluteLengthMm: 18,
    fluteCount: 3,
    shankDiameterMm: 6.0,
    overallStickoutMm: 38,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'TiN',
    defaultSpindleRpm: 500,
    defaultFeedRateMmPerMin: 500,
    defaultPlungeFeedMmPerMin: 500,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'boring-bar-10mm',
    name: '10.0 mm Micro-Adjustable Finish Boring Bar',
    kind: 'boring-bar',
    toolNumber: 12,
    lengthOffsetRegister: 12,
    diameterOffsetRegister: 12,
    diameterMm: 10.0,
    cornerRadiusMm: 0.2,
    fluteLengthMm: 24,
    fluteCount: 1,
    shankDiameterMm: 10.0,
    overallStickoutMm: 36,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'Carbide Insert',
    defaultSpindleRpm: 3_200,
    defaultFeedRateMmPerMin: 160,
    defaultPlungeFeedMmPerMin: 160,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'thread-mill-m6-4p5mm',
    name: '4.5 mm Single-Profile Carbide Thread Mill',
    kind: 'thread-mill',
    toolNumber: 13,
    lengthOffsetRegister: 13,
    diameterOffsetRegister: 13,
    diameterMm: 4.5,
    cornerRadiusMm: 0,
    tipAngleDeg: 60,
    fluteLengthMm: 14,
    fluteCount: 3,
    shankDiameterMm: 6.0,
    overallStickoutMm: 26,
    holderProfile: DEFAULT_ER20_HOLDER,
    coating: 'AlTiN',
    defaultSpindleRpm: 6_000,
    defaultFeedRateMmPerMin: 360,
    defaultPlungeFeedMmPerMin: 150,
    defaultCoolant: 'flood',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'laser-co2-kerf-0p14mm',
    name: 'CO2 Laser Beam (0.14 mm Leather Kerf Default)',
    kind: 'laser',
    toolNumber: 20,
    lengthOffsetRegister: 20,
    diameterOffsetRegister: 20,
    diameterMm: 0.14,
    cornerRadiusMm: 0,
    fluteLengthMm: 10,
    fluteCount: 0,
    shankDiameterMm: 0.14,
    overallStickoutMm: 10,
    defaultSpindleRpm: 0,
    defaultFeedRateMmPerMin: 1_800,
    defaultPlungeFeedMmPerMin: 1_800,
    defaultCoolant: 'air',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'drag-knife-0p5mm',
    name: 'Swivel Drag-Knife (0.50 mm Blade Offset)',
    kind: 'drag-knife',
    toolNumber: 21,
    lengthOffsetRegister: 21,
    diameterOffsetRegister: 21,
    diameterMm: 0.4,
    cornerRadiusMm: 0,
    fluteLengthMm: 6,
    fluteCount: 1,
    shankDiameterMm: 6.0,
    overallStickoutMm: 18,
    bladeOffsetMm: 0.5,
    defaultSpindleRpm: 0,
    defaultFeedRateMmPerMin: 1_500,
    defaultPlungeFeedMmPerMin: 400,
    defaultCoolant: 'off',
    sourceTag: 'reference-default',
  }),
  Object.freeze({
    id: 'tangential-knife-c-axis',
    name: 'Powered Tangential / Oscillating Knife (C-Axis)',
    kind: 'tangential-knife',
    toolNumber: 22,
    lengthOffsetRegister: 22,
    diameterOffsetRegister: 22,
    diameterMm: 0.4,
    cornerRadiusMm: 0,
    fluteLengthMm: 8,
    fluteCount: 1,
    shankDiameterMm: 6.0,
    overallStickoutMm: 20,
    defaultSpindleRpm: 0,
    defaultFeedRateMmPerMin: 1_800,
    defaultPlungeFeedMmPerMin: 500,
    defaultCoolant: 'off',
    sourceTag: 'reference-default',
  }),
] as const);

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
