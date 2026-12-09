export {
  CaxIfPostProcessError,
  extractCaxIfValidationProperties,
  injectCaxIfValidationProperties,
  verifyCaxIfValidationConsistency,
  type CaxIfConsistencyReport,
  type CaxIfInjectionResult,
  type CaxIfPostProcessErrorCode,
  type CaxIfValidationPropertiesInput,
  type ExtractedCaxIfValidationProperties,
} from './cax-if-postprocessor.js';

export {
  CASTING_SHRINK_PRESETS,
  getCastingShrinkPreset,
  listCastingShrinkPresets,
  RESIN_CHORD_TOLERANCE_RANGE_MM,
  RESIN_PRINTER_CHORD_PRESETS,
  resolveShrinkScale,
  type CastingShrinkPreset,
  type CastingShrinkPresetId,
  type ResinPrinterChordPreset,
  type ResinPrinterPresetId,
  type ResolvedShrinkScale,
  type ShrinkScaleAnchor,
  type ShrinkScaleConfig,
  type ShrinkScaleSource,
} from './shrink-presets.js';

export {
  auditMeshWatertightness,
  computeMeshCentroid,
  weldAndScaleMesh,
  weldedGeometryToTessellatedMesh,
  type MeshWatertightnessReport,
  type WatertightAuditOptions,
  type WeldedMeshGeometry,
} from './mesh-watertight.js';

export {
  exportStl,
  parseBinaryStl,
  StlExportError,
  type StlExportOptions,
  type StlExportResult,
  type StlFormat,
} from './stl-exporter.js';

export {
  computeCrc32,
  createDeterministicZip,
  decodeUtf8,
  encodeUtf8,
  readStoredZip,
  type ZipEntryInput,
  type ZipEntryOutput,
} from './zip-writer.js';

export {
  exportThreeMf,
  THREEMF_MODEL_CONTENT_TYPE,
  ThreeMfExportError,
  type ThreeMfExportOptions,
  type ThreeMfExportResult,
  type ThreeMfObjectInput,
} from './threemf-exporter.js';

export {
  BRIDGEPORT_SERIES_I_TRAVEL_MM,
  buildBridgeportDroTable,
  createManufacturingSetupSheet,
  evaluateCastingFlaskFit,
  findForbiddenCncCodeTokens,
  PERFORATED_INVESTMENT_FLASKS,
  renderSetupSheetMarkdown,
  serializeSetupSheetJson,
  SETUP_SHEET_SCHEMA_VERSION,
  type CastingFlaskFitAdvisory,
  type DroBoltCircleSummary,
  type DroGroupingMode,
  type DroHoleInput,
  type DroHoleTableEntry,
  type DroToolPassSchedule,
  type InvestmentFlaskSpec,
  type ManualKneeMillDroSection,
  type ManufacturingSetupSheet,
  type ManufacturingSetupSheetInput,
  type SetupSheetDatum,
  type SetupSheetMachineMode,
  type SetupSheetOperation,
  type SetupSheetRawStock,
  type SetupSheetToleranceCallout,
  type WorkCoordinateSystemCode,
} from './setup-sheet.js';

export * from './setup-package.js';

export {
  auditStepSyntax,
  compareShapeGeometryMetrics,
  exportStepWithCaxIf,
  importEditableStepBody,
  measureShapeGeometry,
  verifyStepRoundTripIdempotence,
  type EditableStepImportResult,
  type ShapeGeometryMetrics,
  type StepCaxIfExportOptions,
  type StepCaxIfExportResult,
  type StepGeometryComparison,
  type StepIdempotenceReport,
  type StepSyntaxAuditResult,
  type XcafExportNodeSpec,
  type XcafStepExportConfig,
  type XcafStepImportedNode,
  type XcafStepImportResult,
} from './step-roundtrip.js';

export * from './xcaf-assembly.js';

export { MATERIAL_COMPENSATION_PRESETS_DATA } from './material-compensation-catalog-data.js';

export {
  computeCompoundCompensationChain,
  computeReciprocalScaleAxis,
  evaluateMaterialCompensation,
  getMaterialCompensationPreset,
  hydrateMaterialCompensationCatalog,
  isIdentityCompensationScale,
  listMaterialCompensationPresets,
  MATERIAL_AUTO_SUGGEST_THRESHOLD,
  MATERIAL_NET_SCALE_MAX,
  MATERIAL_NET_SCALE_MIN,
  MATERIAL_STAGE_DELTA_MAX,
  MATERIAL_STAGE_DELTA_MIN,
  resetMaterialCompensationCatalog,
  resolveExportScaleBridge,
  resolveMaterialCompensationConfig,
  type CompensationRole,
  type CompoundCompensationChainResult,
  type DimensionalBehaviorClass,
  type MaterialCompensationCalibrationOverride,
  type MaterialCompensationCatalogV1,
  type MaterialCompensationConfig,
  type MaterialCompensationEvaluation,
  type MaterialCompensationPresetV1,
  type MaterialCompensationProvenance,
  type MaterialFamilyId,
  type ResolvedMaterialCompensation,
} from './material-compensation.js';

export {
  auditStepAp242SemanticPmiText,
  compareStepAp242PmiRoundTrip,
  convertDrawingGdtToStepPmi,
  GDT_TO_XCAF_TOLERANCE_KIND,
  normalizeStepAp242PmiPayload,
  STEP_AP242_DEFAULT_PMI_TOL_ERROR_MM,
  STEP_AP242_TOLERANCE_ENTITY_KEYWORDS,
  XCAF_TO_GDT_CHARACTERISTIC,
  type NormalizedXcafPmiBundle,
  type StepAp242PmiPayload,
  type StepAp242PmiRoundTripDiff,
  type StepAp242PmiSyntaxAudit,
  type StepPmiDatumSpec,
  type StepPmiFrameSpec,
} from './step-ap242-pmi.js';

export {
  exportStepAp242WithSemanticPmi,
  proposeDefaultStepAp242Pmi,
  verifyStepAp242SemanticPmiRoundTrip,
  type StepAp242PmiExportOptions,
  type StepAp242PmiExportResult,
  type StepAp242PmiRoundTripReport,
} from './step-ap242-pmi-brep.js';

export {
  buildPmi3DAnnotationSceneFromFaces,
  computeDeterministicLeaderLengthMm,
  formatPmi3DCalloutText,
  normalizeUnitVec3Strict,
  PMI_3D_CHARACTERISTIC_GLYPHS,
  projectPmi3DCalloutToScreen,
  projectPmi3DPointToScreen,
  verifyMbdSingleSourceParity,
  type MbdSingleSourceParityReport,
  type Pmi3DAnnotationScene,
  type Pmi3DCalloutAnchor,
  type Pmi3DDatumAnchor,
  type Pmi3DPointScreenProjection,
  type Pmi3DScreenProjection,
} from './pmi-3d-annotations.js';

export {
  extractPmi3DAnnotationsFromBRep,
  type ExtractPmi3DAnnotationsOptions,
} from './pmi-3d-brep.js';
