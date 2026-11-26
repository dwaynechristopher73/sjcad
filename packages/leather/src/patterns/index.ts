export {
  DEFAULT_LEATHER_LAYER_MAPPING,
  LeatherPatternError,
  leatherPatternToExport2DDocument,
  type AlignmentNotch,
  type EdgeSeamAllowance,
  type FoldCreaseSegment,
  type HardwareMarker,
  type HardwarePresetKind,
  type LeatherExport2DOptions,
  type LeatherPattern2D,
  type LeatherPatternErrorCode,
  type LeatherPatternLayerMapping,
  type PatternStitchLine,
  type SeamAllowanceSpec,
  type SeamCornerJoin,
  type SkivingProfileKind,
  type SkivingZone,
} from './pattern-schema.js';

export {
  applyVariableSeamAllowance,
  hasSelfIntersections,
  measurePerEdgeSeamDistance,
  type ApplySeamAllowanceOptions,
  type SeamAllowanceDiagnostic,
  type SeamAllowanceResult,
} from './seam-allowance.js';

export {
  buildGussetPattern,
  DEFAULT_GUSSET_NEUTRAL_AXIS_K,
  GUSSET_NEUTRAL_AXIS_K_MAX,
  GUSSET_NEUTRAL_AXIS_K_MIN,
  type GussetBuildResult,
  type GussetBuildSpec,
  type GussetConstructionKind,
  type GussetSyncStitchSpec,
} from './gusset-builder.js';

export {
  createHardwareMarkerFromPreset,
  evaluateHardwareMarker,
  evaluateSkivingZone,
  HARDWARE_PRESET_SPECS,
  type HardwarePresetDefaults,
} from './skiving-and-hardware.js';

export {
  buildLaminatedPatternStack,
  type LaminatedCoreLayerInput,
  type LaminatedCoreMaterialKind,
  type LaminatedLayerOutput,
  type LaminatedLeatherLayerInput,
  type LaminatedPatternStackResult,
  type LaminatedPatternStackSpec,
} from './laminated-layers.js';

export {
  buildBeltPattern,
  buildBeltTiledExport,
  EU_BELT_SIZES_CM,
  OWNER_BELT_WIDTHS_MM,
  US_BELT_SIZES_IN,
  type BeltBuildResult,
  type BeltHoleShape,
  type BeltKeeperLayout,
  type BeltLaminateOptions,
  type BeltPatternSpec,
  type BeltSizeSystem,
  type BeltStylePreset,
  type BeltTiledExportResult,
  type BeltTipShape,
  type CustomBeltTipProfileFn,
} from './belt-template.js';

export {
  buildWalletPatterns,
  ISO_ID1_CARD_MM,
  US_BANKNOTE_MM,
  type WalletBuildResult,
  type WalletPairedSeamCheck,
  type WalletStyleKind,
  type WalletTemplateSpec,
} from './wallet-template.js';

export {
  buildWatchStrapPatterns,
  STANDARD_SPRING_BAR_DIAMETER_MM,
  type WatchStrapBuildResult,
  type WatchStrapHoleShape,
  type WatchStrapPaddingMode,
  type WatchStrapStyleKind,
  type WatchStrapTemplateSpec,
  type WatchStrapTipShape,
} from './watch-strap-template.js';
