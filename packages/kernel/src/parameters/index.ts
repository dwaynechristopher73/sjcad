export {
  BUILTIN_CONSTANTS,
  BUILTIN_FUNCTION_NAMES,
  isParameterUnit,
  isParameterUnitSuffix,
  PARAMETER_UNIT_DEFINITIONS,
  PARAMETER_UNIT_SUFFIXES,
  ParameterError,
  type EvaluatedExpressionResult,
  type EvaluatedParameter,
  type FeatureParameterBinding,
  type ParameterDimensionKind,
  type ParameterErrorCode,
  type ParameterErrorOptions,
  type ParameterTableEvaluation,
  type ParameterUnit,
  type ParameterUnitDefinition,
  type ParameterUnitSuffix,
  type UserParameterSpec,
} from './parameter-types.js';

export {
  extractAstDependencies,
  extractExpressionDependencies,
  parseParameterExpression,
  type ExpressionAstNode,
} from './expression-parser.js';

export {
  evaluateParameterExpression,
  evaluateParameterTable,
  normalizeFeatureParameterBinding,
  normalizeUserParameterSpec,
  validateParameterName,
} from './parameter-evaluator.js';

export {
  BELT_FAMILY_EU_SIZES_CM,
  BELT_FAMILY_US_SIZES_IN,
  cloneConfigurationTable,
  CONFIGURATION_ID_PATTERN,
  exportConfigurationsToCsv,
  generateBeltSizeFamilyConfigurations,
  getActiveConfigurationRow,
  normalizeConfigurationRow,
  parseConfigurationsFromCsv,
  resolveConfigurationParameters,
  resolveEffectiveParameters,
  validateConfigurationId,
  validateConfigurationRow,
  type BeltSizeFamilyConfigOptions,
  type DocumentConfigurationRow,
  type DocumentConfigurationTable,
} from './configurations.js';
