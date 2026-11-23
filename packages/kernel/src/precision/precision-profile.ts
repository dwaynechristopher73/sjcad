/** Canonical domain precision profiles defined in NORTH-STAR.md and ADR 005. */
export type PrecisionProfileId = 'horology' | 'machining' | 'leather';

/** Non-destructive UI presentation units (kernel math remains strictly IEEE-754 mm). */
export type DisplayUnit = 'mm' | 'um' | 'in';

/** Default tessellation deflection parameters in canonical kernel units. */
export interface ProfileTessellationDefaults {
  readonly linearDeflectionMm: number;
  readonly angularDeflectionRad: number;
}

/** Unified precision profile contract reconciled across R1–R4 and locked in ADR 005. */
export interface PrecisionProfile {
  readonly id: PrecisionProfileId;
  readonly label: string;
  /** B-Rep modeling tolerance in canonical mm. */
  readonly brepToleranceMm: number;
  /** Maximum acceptable 2D/3D constraint solver infinity-norm residual in canonical mm. */
  readonly solverToleranceMm: number;
  /** Internal solver stop target (100x tighter than solverToleranceMm). */
  readonly solverInternalStopMm: number;
  /** Boolean fuzzy tolerance in canonical mm (10x tighter than brepToleranceMm). */
  readonly booleanFuzzyToleranceMm: number;
  /** Boolean same-domain face/edge simplification angular tolerance in radians (R5 §2.3). */
  readonly booleanSimplifyAngularTolRad: number;
  /** 3D shell / offset / thicken reconstruction tolerance in canonical mm (R5 §2.3). */
  readonly shellToleranceMm: number;
  /** 3D pipe-shell sweep 3D approximation tolerance in canonical mm (R5 §2.3). */
  readonly sweepTol3dMm: number;
  /** 3D pipe-shell sweep boundary tolerance in canonical mm (R5 §2.3). */
  readonly sweepBoundTolMm: number;
  /** 3D pipe-shell sweep angular tolerance in radians (R5 §2.3). */
  readonly sweepTolAngularRad: number;
  /** Wire-healing tolerance in canonical mm. */
  readonly wireHealingToleranceMm: number;
  /** Endpoint welding tolerance for closed-loop profile extraction in canonical mm. */
  readonly loopWeldToleranceMm: number;
  /** Minimum valid non-degenerate curve length or arc radius in canonical mm. */
  readonly minFeatureSizeMm: number;
  /** Maximum acceptable edge length error for developable surface unrolling in canonical mm. */
  readonly unrollMaxEdgeErrorMm: number;
  /** Default tessellation quality controls mapped onto BRepKernel TessellationOptions. */
  readonly defaultTessellation: ProfileTessellationDefaults;
  /** Default presentational display unit for UI controls. */
  readonly defaultDisplayUnit: DisplayUnit;
  /** Default decimal places for UI length formatting. */
  readonly defaultDisplayDecimals: number;
}

const MM_PER_INCH = 25.4;
const UM_PER_MM = 1000;

export const PRECISION_PROFILES: Readonly<Record<PrecisionProfileId, PrecisionProfile>> = {
  horology: {
    id: 'horology',
    label: 'Horology (Watchmaking)',
    brepToleranceMm: 1e-4,
    solverToleranceMm: 1e-6,
    solverInternalStopMm: 1e-8,
    booleanFuzzyToleranceMm: 1e-5,
    booleanSimplifyAngularTolRad: 1e-4,
    shellToleranceMm: 1e-5,
    sweepTol3dMm: 1e-5,
    sweepBoundTolMm: 1e-5,
    sweepTolAngularRad: 1e-3,
    wireHealingToleranceMm: 1e-5,
    loopWeldToleranceMm: 1e-5,
    minFeatureSizeMm: 1e-3,
    unrollMaxEdgeErrorMm: 5e-3,
    defaultTessellation: {
      linearDeflectionMm: 5e-4,
      angularDeflectionRad: 0.15,
    },
    defaultDisplayUnit: 'mm',
    defaultDisplayDecimals: 4,
  },
  machining: {
    id: 'machining',
    label: 'Industrial Machining',
    brepToleranceMm: 1e-3,
    solverToleranceMm: 1e-5,
    solverInternalStopMm: 1e-7,
    booleanFuzzyToleranceMm: 1e-4,
    booleanSimplifyAngularTolRad: 1e-4,
    shellToleranceMm: 1e-4,
    sweepTol3dMm: 1e-4,
    sweepBoundTolMm: 1e-4,
    sweepTolAngularRad: 1e-2,
    wireHealingToleranceMm: 1e-4,
    loopWeldToleranceMm: 1e-4,
    minFeatureSizeMm: 1e-2,
    unrollMaxEdgeErrorMm: 2e-2,
    defaultTessellation: {
      linearDeflectionMm: 1e-2,
      angularDeflectionRad: 0.25,
    },
    defaultDisplayUnit: 'mm',
    defaultDisplayDecimals: 3,
  },
  leather: {
    id: 'leather',
    label: 'Leathercraft & Surfacing',
    brepToleranceMm: 5e-2,
    solverToleranceMm: 1e-4,
    solverInternalStopMm: 1e-6,
    booleanFuzzyToleranceMm: 1e-3,
    booleanSimplifyAngularTolRad: 5e-4,
    shellToleranceMm: 1e-3,
    sweepTol3dMm: 1e-2,
    sweepBoundTolMm: 1e-2,
    sweepTolAngularRad: 2e-2,
    wireHealingToleranceMm: 1e-3,
    loopWeldToleranceMm: 5e-3,
    minFeatureSizeMm: 5e-2,
    unrollMaxEdgeErrorMm: 5e-2,
    defaultTessellation: {
      linearDeflectionMm: 5e-2,
      angularDeflectionRad: 0.35,
    },
    defaultDisplayUnit: 'mm',
    defaultDisplayDecimals: 2,
  },
} as const;

/** Runtime type guard for PrecisionProfileId values. */
export function isPrecisionProfileId(value: string): value is PrecisionProfileId {
  return value === 'horology' || value === 'machining' || value === 'leather';
}

/** Retrieve a canonical PrecisionProfile by ID, throwing on unknown profile IDs. */
export function getPrecisionProfile(id: PrecisionProfileId): PrecisionProfile {
  if (!isPrecisionProfileId(id)) {
    throw new RangeError(`Unknown precision profile id: "${String(id)}"`);
  }
  return PRECISION_PROFILES[id];
}

function assertFiniteValue(label: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${label} must be a finite number, received ${String(value)}`);
  }
}

/** Convert a canonical millimeter value into a presentational DisplayUnit. */
export function fromCanonicalMm(valueMm: number, unit: DisplayUnit): number {
  assertFiniteValue('Length value (mm)', valueMm);
  switch (unit) {
    case 'mm':
      return valueMm;
    case 'um':
      return valueMm * UM_PER_MM;
    case 'in':
      return valueMm / MM_PER_INCH;
  }
}

/** Convert a presentational DisplayUnit value back into canonical millimeters. */
export function toCanonicalMm(value: number, unit: DisplayUnit): number {
  assertFiniteValue(`Length value (${unit})`, value);
  switch (unit) {
    case 'mm':
      return value;
    case 'um':
      return value / UM_PER_MM;
    case 'in':
      return value * MM_PER_INCH;
  }
}

function defaultDecimalsForUnit(unit: DisplayUnit): number {
  switch (unit) {
    case 'mm':
      return 3;
    case 'um':
      return 1;
    case 'in':
      return 4;
  }
}

function unitSuffix(unit: DisplayUnit): string {
  switch (unit) {
    case 'mm':
      return 'mm';
    case 'um':
      return 'µm';
    case 'in':
      return 'in';
  }
}

/** Format a canonical millimeter length into a human-readable string in the requested unit. */
export function formatLength(valueMm: number, unit: DisplayUnit, decimals?: number): string {
  const resolvedDecimals = decimals ?? defaultDecimalsForUnit(unit);
  if (!Number.isInteger(resolvedDecimals) || resolvedDecimals < 0 || resolvedDecimals > 12) {
    throw new RangeError(
      `Decimals must be an integer between 0 and 12, received ${String(resolvedDecimals)}`,
    );
  }
  const converted = fromCanonicalMm(valueMm, unit);
  const rounded = Number(converted.toFixed(resolvedDecimals));
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  return `${normalized.toFixed(resolvedDecimals)} ${unitSuffix(unit)}`;
}
