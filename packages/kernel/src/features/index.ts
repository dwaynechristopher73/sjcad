export {
  buildHoleFeature,
  extractHoleDroMetadata,
  ISO_METRIC_THREADS,
  type CounterboreSpec,
  type CountersinkSpec,
  type HoleDroMetadata,
  type HoleFeatureKind,
  type HoleFeatureResult,
  type HoleFeatureSpec,
  type HoleThreadMode,
  type HoleThreadSpec,
  type IsoMetricThreadDesignation,
  type IsoMetricThreadEntry,
  type ResolvedHoleThreadMetadata,
} from './hole-thread-builder.js';

export {
  buildDraftFeature,
  CASTING_DRAFT_PRESETS_RAD,
  MAX_DRAFT_BUILDER_ANGLE_RAD,
  type DraftFeatureResult,
  type DraftFeatureSpec,
} from './draft-builder.js';

export {
  buildRibFeature,
  type RibDirectionMode,
  type RibFeatureResult,
  type RibFeatureSpec,
} from './rib-builder.js';

export {
  buildAdvancedExtrude,
  type AdvancedExtrudeExtent,
  type AdvancedExtrudeOperation,
  type AdvancedExtrudeResult,
  type AdvancedExtrudeSpec,
  type ThinExtrudeOptions,
} from './advanced-extrude-builder.js';

export {
  buildMoveCopyBodyFeature,
  buildScaleBodyFeature,
  buildSplitBodyFeature,
  type MoveCopyBodyFeatureResult,
  type MoveCopyBodyFeatureSpec,
  type MoveCopyTransformSpec,
  type ScaleBodyFeatureResult,
  type ScaleBodyFeatureSpec,
  type SplitBodyFeatureResult,
  type SplitBodyFeatureSpec,
  type SplitBodyToolSpec,
  type SplitKeepSides,
} from './body-ops-builder.js';

export {
  buildAdvancedLoftFeature,
  buildAdvancedSweepFeature,
  M3_4C_F10_CORPUS,
  type AdvancedLoftFeatureResult,
  type AdvancedLoftFeatureSpec,
  type AdvancedSweepFeatureResult,
  type AdvancedSweepFeatureSpec,
  type F10CorpusCase,
} from './loft-sweep-advanced.js';
