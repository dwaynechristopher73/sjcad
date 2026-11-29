/** Canonical dimensional kinds tracked by the SJ Cad parameter & equation engine. */
export type ParameterDimensionKind = 'length' | 'angle' | 'scalar';

/** Supported unit suffixes normalized to canonical kernel mm (length) and rad (angle). */
export type ParameterUnitSuffix = 'mm' | 'cm' | 'm' | 'in' | 'um' | 'deg' | 'rad';

/** Optional declared unit on a UserParameterSpec (including explicit dimensionless scalar). */
export type ParameterUnit = ParameterUnitSuffix | 'scalar';

/** Structured diagnostic codes emitted by the parameter & equation engine. */
export type ParameterErrorCode =
  | 'INVALID_NAME'
  | 'DUPLICATE_NAME'
  | 'INVALID_SYNTAX'
  | 'UNKNOWN_PARAMETER'
  | 'CYCLIC_REFERENCE'
  | 'UNIT_MISMATCH'
  | 'DIVIDE_BY_ZERO'
  | 'NON_FINITE_RESULT'
  | 'PARAMETER_IN_USE'
  | 'INVALID_BINDING_TARGET'
  | 'UNKNOWN_CONFIGURATION'
  | 'DUPLICATE_CONFIGURATION'
  | 'INVALID_CONFIGURATION_CSV';

/** Optional structured metadata carried on a ParameterError. */
export interface ParameterErrorOptions {
  readonly parameterName?: string | undefined;
  readonly cyclePath?: readonly string[] | undefined;
  readonly position?: number | undefined;
  readonly referencingItems?: readonly string[] | undefined;
  readonly cause?: unknown;
}

/** Typed diagnostic error raised for invalid parameter names, syntax, cycles, units, or math errors. */
export class ParameterError extends Error {
  readonly code: ParameterErrorCode;
  readonly parameterName?: string | undefined;
  readonly cyclePath?: readonly string[] | undefined;
  readonly position?: number | undefined;
  readonly referencingItems?: readonly string[] | undefined;

  constructor(code: ParameterErrorCode, message: string, options?: ParameterErrorOptions) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'ParameterError';
    this.code = code;
    this.parameterName = options?.parameterName;
    this.cyclePath = options?.cyclePath !== undefined ? [...options.cyclePath] : undefined;
    this.position = options?.position;
    this.referencingItems =
      options?.referencingItems !== undefined ? [...options.referencingItems] : undefined;
  }
}

/** Serializable user-defined parametric variable / equation entry stored in DocumentState. */
export interface UserParameterSpec {
  readonly name: string;
  readonly expression: string;
  readonly unit?: ParameterUnit | undefined;
  readonly comment?: string | undefined;
}

/** Serializable binding from a parameter expression onto a numeric feature target field. */
export interface FeatureParameterBinding {
  readonly featureId: string;
  readonly targetPath: string;
  readonly expression: string;
}

/** Evaluated canonical value and metadata for a single user parameter. */
export interface EvaluatedParameter {
  readonly name: string;
  readonly expression: string;
  /** Canonical kernel value: mm for length, rad for angle, raw number for scalar. */
  readonly value: number;
  readonly dimension: ParameterDimensionKind;
  readonly unit?: ParameterUnit | undefined;
  readonly dependencies: readonly string[];
  readonly comment?: string | undefined;
}

/** Evaluated result of an entire parameter table in topological evaluation order. */
export interface ParameterTableEvaluation {
  readonly values: Readonly<Record<string, EvaluatedParameter>>;
  readonly evaluationOrder: readonly string[];
}

/** Evaluated result of a standalone expression against a parameter table. */
export interface EvaluatedExpressionResult {
  readonly value: number;
  readonly dimension: ParameterDimensionKind;
  readonly dependencies: readonly string[];
}

/** Conversion metadata from a supported unit suffix to canonical kernel mm or rad. */
export interface ParameterUnitDefinition {
  readonly unit: ParameterUnit;
  readonly dimension: ParameterDimensionKind;
  readonly toCanonicalScale: number;
}

export const PARAMETER_UNIT_DEFINITIONS: Readonly<Record<ParameterUnit, ParameterUnitDefinition>> = {
  mm: { unit: 'mm', dimension: 'length', toCanonicalScale: 1 },
  cm: { unit: 'cm', dimension: 'length', toCanonicalScale: 10 },
  m: { unit: 'm', dimension: 'length', toCanonicalScale: 1000 },
  in: { unit: 'in', dimension: 'length', toCanonicalScale: 25.4 },
  um: { unit: 'um', dimension: 'length', toCanonicalScale: 0.001 },
  deg: { unit: 'deg', dimension: 'angle', toCanonicalScale: Math.PI / 180 },
  rad: { unit: 'rad', dimension: 'angle', toCanonicalScale: 1 },
  scalar: { unit: 'scalar', dimension: 'scalar', toCanonicalScale: 1 },
};

export const PARAMETER_UNIT_SUFFIXES: ReadonlySet<string> = new Set<ParameterUnitSuffix>([
  'mm',
  'cm',
  'm',
  'in',
  'um',
  'deg',
  'rad',
]);

export const BUILTIN_CONSTANTS: Readonly<Record<string, number>> = {
  pi: Math.PI,
  e: Math.E,
};

export const BUILTIN_FUNCTION_NAMES: ReadonlySet<string> = new Set<string>([
  'abs',
  'min',
  'max',
  'sqrt',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'floor',
  'ceil',
  'round',
]);

export function isParameterUnitSuffix(value: string): value is ParameterUnitSuffix {
  return PARAMETER_UNIT_SUFFIXES.has(value);
}

export function isParameterUnit(value: string): value is ParameterUnit {
  return value === 'scalar' || PARAMETER_UNIT_SUFFIXES.has(value);
}
