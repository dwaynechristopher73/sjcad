export {
  SHEET_METAL_MATERIAL_PRESETS,
  SheetMetalError,
  type BendAllowanceMode,
  type BendReliefKind,
  type CornerReliefKind,
  type FlangePositionMode,
  type FlatPatternBendLine,
  type FlatPatternHoleContour,
  type HemStyle,
  type SheetMetalBendRule,
  type SheetMetalBuildResult,
  type SheetMetalCutoutSpec,
  type SheetMetalDfmWarning,
  type SheetMetalDfmWarningCode,
  type SheetMetalEdgeFlangeSpec,
  type SheetMetalErrorCode,
  type SheetMetalFlatPattern,
  type SheetMetalHemSpec,
  type SheetMetalMaterialPreset,
  type SheetMetalMaterialPresetId,
  type SheetMetalPartSpec,
} from './sheet-metal-schema.js';

export {
  computeBendParameters,
  computeHemParameters,
  computeParentEdgeTangentOffset,
  computeTwoFlangeFlatLength,
  evaluateSheetMetalDfm,
  resolveBendParametersForFlange,
  resolvePresetKFactor,
  type ComputedBendParameters,
  type ComputedHemParameters,
} from './bend-math.js';

export {
  buildSheetMetalPart,
  computeSheetMetalFlatPattern,
} from './sheet-metal-builder.js';
