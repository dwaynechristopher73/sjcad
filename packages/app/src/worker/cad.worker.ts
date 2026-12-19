import {
  buildSheetMetalPart,
  computeCurvatureMap,
  computeDraftAngleMap,
  computeEdgeCurvatureComb,
  computeNurbsCurvatureMap,
  computeSurfaceToSurfaceDeviation,
  computeZebraAnalysisOnMesh,
  createDoglegSketchSolver,
  createLoftedSurface,
  createNetworkSurface,
  createOcctWasmKernel,
  createRuledSurface,
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  deserializeDocument,
  DocumentMigrationError,
  DocumentSession,
  evaluateParameterTable,
  exportConfigurationsToCsv,
  extractHoleDroMetadata,
  extractSketchProfiles,
  generateBeltSizeFamilyConfigurations,
  getActiveConfigurationRow,
  getPrecisionProfile,
  getValidFeatureReorderRange,
  interpolateNurbsCurve3D,
  offsetSurface,
  ParameterError,
  parseConfigurationsFromCsv,
  resolveEffectiveParameters,
  serializeDocument,
  SHEET_METAL_MATERIAL_PRESETS,
  TimelineReorderError,
  TopologyOperationError,
  type ActiveMoldCompensationMeta,
  type AffineMatrix3x4,
  type BoundingBox,
  type BRepKernel,
  type DocumentEvaluation,
  type DocumentStepExportOptions,
  type EvaluatedParameter,
  type FeatureId,
  type NurbsCurveSpec,
  type NurbsSurfaceSpec,
  type ShapeId,
  type SheetMetalFlatPattern,
  type SheetMetalPartSpec,
  type StepSchema,
  type TessellatedMesh,
  type Vec2,
  type Vec3,
  type XcafColor3,
} from '@sjcad/kernel';
import {
  applySolvedPosesToAssembly,
  buildBearingWorkbench,
  buildMachineryMechanismsBenchReport,
  buildSpringsBenchReport,
  checkAssemblyInterference,
  computeAssemblyMassProperties,
  computeCachedPartBomMetrics,
  createSE3,
  evaluateBellevilleDiscSpring,
  evaluateBoltedJoint,
  evaluateExplodedView,
  evaluateHelicalCompressionSpring,
  evaluateHelicalTorsionSpring,
  evaluateShaftKeyway,
  expSO3,
  extractAssemblyBom,
  flattenAssemblyInstances,
  generateAutoExplodedView,
  identityMat3,
  PLANAR_MECHANISM_PRESETS,
  solveAssemblyMatesV2,
  solveCrankSliderPose,
  solveFourBarPose,
  sweepCrankSliderCycle,
  sweepFourBarCycle,
  synthesizeRadialDiscCam,
  validateAssemblyDocument,
  validateAssemblyMateConstraint,
  type AssemblyDocument,
  type AssemblyMateConstraint,
  type AssemblyNode,
  type AutoExplodeStrategy,
  type BearingSchematicPolyline2D,
  type ComponentInstance,
  type PartBomMetrics,
  type PartDefinition,
  type PartMassProperties,
  type RigidBodyInput,
  type SE3Transform,
} from '@sjcad/assembly';
import {
  buildBeltPattern,
  buildBeltTiledExport,
  buildBuckledLoopBelt3D,
  buildGradedBeltSizeRun,
  buildGussetPattern,
  buildLeatherClosureWorkbench,
  buildLeatherFormingWorkbench,
  buildLeatherProductionBom,
  buildLeatherProductionWorkbench,
  buildSpecialtyCutListReport,
  buildSpecialtyLeatherConstruction,
  buildWalletPatterns,
  buildWatchStrapPatterns,
  computeDissimilarNeutralAxis,
  computeGrainAlignmentErrorDeg,
  computeStitchLaceBom,
  convertBeltDatum,
  createConeFrustumInput,
  evaluateHardwareFastenerStackup,
  generate3DLaceRibbonPaths,
  generate3DStitchCurves,
  getCoreOrLinerById,
  getHideMaterialById,
  getLaceSpec,
  getLeatherPhysicsById,
  getThreadSpec,
  hydrateLeatherKnowledgeCatalog,
  isMetallicLace,
  leatherPatternToExport2DDocument,
  nestLeatherPatterns,
  OWNER_HIDE_LIBRARY,
  OWNER_TANNERIES,
  planHideStripYield,
  project3DPointToFlat,
  recommendCobraClass4Setup,
  resolveHideFlattenPreset,
  squishBackCurve,
  STANDARD_CHICAGO_POST_LENGTHS_MM,
  STANDARD_RIVET_POST_LENGTHS_MM,
  unrollSurface,
  validateLeatherStackDFM,
  validateStitchAndLaceFeature,
  validateStrainAgainstHidePreset,
  type BeltMeasurementDatum,
  type BuckleHardwareFinishId,
  type DarbouxEdgeHoleFrame,
  type DarbouxHoleFrame,
  type HideDefectZone,
  type LayerPlyV2,
  type LeatherColorId,
  type LeatherKnowledgePackV1,
  type LeatherLayerStackV2,
  type LeatherPattern2D,
  type NestablePartInput,
  type NestingResult,
  type NestingSheetSpec,
  type Point2D,
  type RuledSurfaceInput,
  type SquishElasticityPreset,
  type TriangulatedSurfaceMesh,
  type UnrollResult,
  type UnrollSurfaceInput,
} from '@sjcad/leather';
import {
  auditDxf,
  buildBridgeportDroTable,
  buildOfflineVerificationCertificate,
  buildPrintableReferenceOverlaySvg,
  computeDocumentBounds,
  createManufacturingSetupSheet,
  DEFAULT_CLICKER_PRESSES,
  DEFAULT_HPGL_TOOL_SLOTS,
  DEFAULT_KERF_PRESETS,
  DEFAULT_LASER_BED_MM,
  encodeUtf8,
  evaluateMaterialCompensation,
  exportAssemblyToXcafStep,
  exportClickerDie,
  exportConfigurationsBatch,
  exportLeatherCamDocument,
  exportStepAp242WithSemanticPmi,
  exportStl,
  exportTajimaDst,
  exportThreeMf,
  exportToDxf,
  exportToHpgl,
  exportToSvg,
  extractPmi3DAnnotationsFromBRep,
  findForbiddenCncCodeTokens,
  generateCalibrationCoupon,
  generateMultiSheetTechnicalDrawing,
  generateMultiViewHlrDrawing,
  generateTechnicalDrawing,
  proposeDefaultStepAp242Pmi,
  type DrawingDroHoleTableSpec,
  type GdtDatumFeatureSpec,
  type GdtFeatureControlFrameSpec,
  type GdtFeatureOfSizeSpec,
  type MultiSheetTechnicalDrawingArtifact,
  type Pmi3DAnnotationScene,
  type StepAp242PmiPayload,
  type StepPmiFrameSpec,
  type TechnicalDrawingOptions,
  hydrateMaterialCompensationCatalog,
  hydrateVirtualMachineCatalog,
  isIdentityCompensationScale,
  listMaterialCompensationPresets,
  listVirtualMachinePresets,
  mergeCalibrationIntoPreset,
  parseHpgl,
  polygonToContour2D,
  renderSetupSheetMarkdown,
  requireVirtualMachinePreset,
  RESIN_PRINTER_CHORD_PRESETS,
  resolveMaterialCompensationConfig,
  serializeSetupSheetJson,
  sheetMetalFlatPatternToExport2D,
  tonnageFactorTonsPerInchToLbfPerMm,
  validateClickerDieBatch,
  verifyClickerDieArtifact,
  verifyKnifePlotterArtifact,
  verifyLaser2DArtifact,
  verifyManualDroArtifact,
  verifyMesh3dpArtifact,
  verifyTajimaDstArtifact,
  type AssemblyXcafNode,
  type ClickerPressSpec,
  type Contour2D,
  type Curve2D,
  type DrawingBomRow,
  type DroHoleInput,
  type Export2DDocument,
  type TechnicalDrawingArtifact,
  type Layer2D,
  type LeatherCamPlyDescriptor,
  type MaterialCompensationCatalogV1,
  type MaterialCompensationConfig,
  type OfflineAccuracyReportV1,
  type OfflineCompensationSummary,
  type ResolvedMaterialCompensation,
  type SetupSheetMachineMode,
  type ShrinkScaleConfig,
  type VirtualMachineCatalogV1,
} from '@sjcad/interchange';
import {
  analyze3DToleranceStack,
  analyzeVda4955SubThresholdFeatures,
  analyzeWatchGearPairDepthing,
  buildDefaultMbdStackBindingsFromScene,
  buildFrictionJewelSolid,
  buildHorologyComplicationsWorkbench,
  buildInvoluteGear3D,
  buildMainspringBarrel,
  buildWatchArbor,
  buildWatchCase3D,
  buildWatchGear3D,
  buildWatchMicroScrewSolid,
  buildWatchMovement3D,
  buildWatchPlateOrBridge,
  evaluateBearingHousingHoleLimits,
  evaluateCaseRotorWorkbench,
  evaluateHorologyChronometryWorkbench,
  evaluateIso286Fit,
  evaluateJewelBearingFit,
  evaluatePmiLinkedToleranceStack,
  getMicroScrewEnvelope,
  toPlateScrewHoleSpec,
  validateSteadyPinPattern,
  verifyWatchGearPairMeshCycle,
  type CaliberChronometryPresetId,
  type CaseRotorWorkbenchInput,
  type CaseRotorWorkbenchPresetId,
  type ChronometryWorkbenchInput,
  type ComplicationsWorkbenchPresetId,
  type HorologyComplicationsWorkbenchInput,
  type JewelBearingSpec,
  type PmiToleranceStackLinkResult,
  type SubThresholdExportWarningReport,
  type WatchGearPairDepthingAnalysis,
  type WatchToothProfileMode,
} from '@sjcad/horology';
import {
  assembleCamProgram,
  backPlotAndVerifyPostOutput,
  buildHighSpeedCamWorkbench,
  buildMultiSetupWorkholdingPlan,
  CamValidationError,
  computeArcMoveGeometry,
  computeMaterialFeedsAndSpeeds,
  createHybridSurfaceModelFromBRep,
  createZMapSimulator,
  DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
  DEFAULT_CNC_ENVELOPE_MM,
  DEFAULT_MATERIAL_PRESETS,
  DEFAULT_WCS_G54,
  evaluateTrochoidalSlotKinematics,
  extractTurningProfileFromBRep,
  findLiveToolPreset,
  findTurningToolPreset,
  generate2DAdaptiveToolpath,
  generate2DContourToolpath,
  generate3DParallelToolpath,
  generate5AxisSwarfToolpath,
  generateMillTurnProgram,
  generateTiltedWorkplane3Plus2Operation,
  generateTrochoidalSlotPlan,
  generateTurningProgram,
  generateWorkholdingProbeRoutine,
  HIGHSPEED_MACHINE_DYNAMICS_PRESETS,
  HolderCollisionDetector,
  MILLTURN_DIALECT_DESCRIPTORS,
  MILLTURN_MACHINE_PRESETS,
  OR08_DEFAULT_OWNER_NOTE,
  postProcessCamProgram,
  postProcessMillTurnProgram,
  postProcessTurningProgram,
  STARTER_SHOP_TOOL_LIBRARY,
  THREAD_MILL_STANDARD_CATALOG,
  TriDexelSimulator,
  TURNING_DIALECT_DESCRIPTORS,
  buildHolemakingWorkbench,
  computeTapDrillDiameterMm,
  verifyCncOfflineArtifact,
  verifyMillTurnBackPlot,
  verifyTurningBackPlot,
  type CamFixtureKeepOutBox,
  type CamOperationResult,
  type CamProgram,
  type CamSetupSpec,
  type CamToolDefinition,
  type CamWcsOffset,
  type HighSpeedWorkbenchInput,
  type HighSpeedWorkbenchResult,
  type HolemakingWorkbenchInput,
  type HolemakingWorkbenchResult,
  type LiveToolSpec,
  type MillTurnProgram,
  type MultiSetupWorkholdingPlan,
  type PostDialectId,
  type TurningProfile2D,
  type TurningProgram,
  type TurningStockSpec,
} from '@sjcad/cam';
import {
  createHorologyViewportTessellationResolver,
  HOROLOGY_FINE_DEFLECTION_MM,
  resolveHorologyViewportLinearDeflection,
} from './horology-deflection.js';
import {
  divergingScalarToRgb,
  draftZoneToRgb,
  zebraIntensityToRgb,
} from '../viewport/surface-analysis-palette.js';
import type {
  AssemblyBomRowPayload,
  AssemblyExplodeEvaluatedPayload,
  AssemblyInterferencePayload,
  AssemblyMateSolvePayload,
  AssemblyMateSummaryInput,
  AssemblyPresetId,
  AssemblyScenePayload,
  AssemblyStepExportPayload,
  AssemblyTreeNodePayload,
  BatchExportArtifactTransfer,
  BatchExportRequestParams,
  BatchExportResultPayload,
  CamGenerateRequestParams,
  CamGenerateResultPayload,
  CamGeometrySource,
  CamPostRequestParams,
  CamPostResultPayload,
  CamSimRequestParams,
  CamSimResultPayload,
  CamStockPreviewPayload,
  CamToolpathOverlayPayload,
  CamWorkholdingGenerateParams,
  ClickerDieBatchRequestParams,
  ClickerDieBatchResultPayload,
  ConfigurationCsvExportPayload,
  ConfigurationCsvImportRequestParams,
  EvaluateMaterialCompensationRequestParams,
  EvaluateMaterialCompensationResultPayload,
  GenerateCalibrationCouponRequestParams,
  GenerateCalibrationCouponResultPayload,
  HlrPackageExportFormat,
  HlrPackageExportPayload,
  HlrPreviewPayload,
  HlrPreviewRequestParams,
  Hg2HandoffExportPayload,
  Hg2MeshCyclePayload,
  Hg2PairPayload,
  Hg2PairRequestParams,
  HorologyCaseRotorPayload,
  HorologyCaseRotorRequestParams,
  HorologyChronometryPayload,
  HorologyChronometryRequestParams,
  HorologyComplicationsPayload,
  HorologyComplicationsRequestParams,
  HorologyFitsPayload,
  HorologyFitsRequestParams,
  HorologyPartPayload,
  HorologyPartRequestParams,
  HorologyStepExportPayload,
  HorologyVda4955Summary,
  InstancedPreviewPrototypePayload,
  InstancedPreviewResultPayload,
  LeatherCamExportRequestParams,
  LeatherCamExportResultPayload,
  LeatherClosureReportSummary,
  LeatherClosureRequestParams,
  LeatherDfmEvalRequestParams,
  LeatherDfmEvalResultPayload,
  LeatherDfmIssuePayload,
  LeatherFormingReportSummary,
  LeatherFormingRequestParams,
  LeatherNestingRequestParams,
  LeatherNestingResultPayload,
  LeatherPatternRequestParams,
  LeatherPatternResultPayload,
  LeatherProductionReportSummary,
  LeatherProductionRequestParams,
  MachineryBearingsReportPayload,
  MachineryMechanismsReportPayload,
  MachineryMechanismsRequestParams,
  MachinerySpringsReportPayload,
  MachinerySpringsRequestParams,
  NurbsPreviewPreset,
  NurbsPreviewResultPayload,
  SheetMetalFlatExportPayload,
  SheetMetalPreviewPayload,
  SheetMetalPreviewRequestParams,
  StitchLacePreview3DPayload,
  StudioMetadataPayload,
  SurfaceAnalysisRequestParams,
  SurfaceAnalysisResultPayload,
  Tier1Export2DRequestParams,
  Tier1Export2DResultPayload,
  Tier1Export3DRequestParams,
  Tier1Export3DResultPayload,
  UnrollSquishRequestParams,
  UnrollSquishResultPayload,
  UnrollSurfacePreset,
  VerifyMachineArtifactRequestParams,
  VerifyMachineArtifactResultPayload,
  WorkerEvaluatedParameterRow,
  WorkerRequest,
  WorkerResponse,
} from './protocol.js';

interface WorkerMessageScope {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<WorkerRequest>) => void): void;
}

const workerScope: WorkerMessageScope | null =
  typeof self !== 'undefined' && typeof self.postMessage === 'function'
    ? (self as unknown as WorkerMessageScope)
    : null;
const sketchSolver = createDoglegSketchSolver();
const horologyTessellationResolver = createHorologyViewportTessellationResolver();

let kernel: BRepKernel | null = null;
let session: DocumentSession | null = null;
let operationQueue: Promise<void> = Promise.resolve();

interface ActiveHorologySingleSession {
  readonly kind: 'single';
  readonly title: string;
  readonly shapeId: ShapeId;
  readonly vda4955: HorologyVda4955Summary;
}

interface ActiveHorologyHg2Session {
  readonly kind: 'hg2';
  readonly shapeIds: readonly ShapeId[];
  readonly wheelShapeId: ShapeId;
  readonly pinionShapeId: ShapeId;
  readonly wheelArborId: ShapeId;
  readonly pinionArborId: ShapeId;
  readonly wheelJewelId: ShapeId;
  readonly pinionJewelId: ShapeId;
  readonly mainplateId: ShapeId;
  readonly bridgeId: ShapeId;
  readonly depthing: WatchGearPairDepthingAnalysis;
  readonly wheelJewelSpec: JewelBearingSpec;
  readonly pinionJewelSpec: JewelBearingSpec;
  readonly wheelJewelReamedHoleMm: number;
  readonly pinionJewelReamedHoleMm: number;
  readonly vda4955: HorologyVda4955Summary;
}

type ActiveHorologyPreview = ActiveHorologySingleSession | ActiveHorologyHg2Session;

let activeHorologyPreview: ActiveHorologyPreview | null = null;

function disposeActiveHorologyPreview(): void {
  if (activeHorologyPreview === null) return;
  if (kernel !== null) {
    releaseShapesBestEffort(
      kernel,
      activeHorologyPreview.kind === 'single'
        ? [activeHorologyPreview.shapeId]
        : activeHorologyPreview.shapeIds,
    );
  }
  activeHorologyPreview = null;
}

interface ActiveAssemblySession {
  readonly presetId: AssemblyPresetId;
  doc: AssemblyDocument;
  readonly prototypeShapes: Map<string, ShapeId>;
  readonly prototypeMeshes: Map<string, TessellatedMesh>;
  readonly partBomMetrics: ReadonlyMap<string, PartBomMetrics>;
  readonly partMassProps: ReadonlyMap<string, PartMassProperties>;
}

let activeAssembly: ActiveAssemblySession | null = null;

interface ActiveSheetMetalSession {
  readonly shapeId: ShapeId;
  readonly spec: SheetMetalPartSpec;
  readonly flatPattern: SheetMetalFlatPattern;
  readonly boundingBox: BoundingBox;
}

let activeSheetMetal: ActiveSheetMetalSession | null = null;

function disposeActiveSheetMetal(): void {
  if (activeSheetMetal === null) return;
  if (kernel !== null) releaseShapesBestEffort(kernel, [activeSheetMetal.shapeId]);
  activeSheetMetal = null;
}

function disposeActiveAssembly(): void {
  if (activeAssembly === null) return;
  if (kernel !== null) releaseShapesBestEffort(kernel, activeAssembly.prototypeShapes.values());
  activeAssembly.prototypeShapes.clear();
  activeAssembly.prototypeMeshes.clear();
  activeAssembly = null;
}

function srgbToHex(color?: XcafColor3): string {
  if (color === undefined) return '#6b9be2';
  const toByte = (v: number): string => clampNum(Math.round(v * 255), 0, 255).toString(16).padStart(2, '0');
  return `#${toByte(color[0])}${toByte(color[1])}${toByte(color[2])}`;
}

// Cached studio patterns & active 2D export document inside the worker (zero main-thread domain imports)
let cachedStudioPatterns: readonly LeatherPattern2D[] = [];
let cachedActive2DDocument: Export2DDocument | null = null;
let cachedActive2DSourceLabel = 'Default Bifold Wallet';
let cachedLastBeltSpec: {
  readonly sizeSystem: 'US' | 'EU';
  readonly sizeValue: number;
  readonly widthMm: number;
  readonly stylePreset: 'dress' | 'heavy-gun';
} = {
  sizeSystem: 'US',
  sizeValue: 38,
  widthMm: 38.1,
  stylePreset: 'dress',
};

function requireSession(): DocumentSession {
  if (session === null) {
    throw new Error('CAD worker session has not been initialized');
  }
  return session;
}

function requireKernel(): BRepKernel {
  if (kernel === null) {
    throw new Error('CAD kernel has not been initialized.');
  }
  return kernel;
}

function formatErrorMessage(error: unknown): string {
  if (error instanceof CamValidationError) {
    return `[${error.code}] ${error.message}`;
  }
  return error instanceof Error ? error.message : String(error);
}

/**
 * Allocate temporary OCCT shapes with guaranteed LIFO `releaseShape` cleanup in `finally` (`P-13 = 0`).
 */
export function withTempShapes<T>(
  k: BRepKernel,
  fn: (track: (id: ShapeId) => ShapeId) => T,
): T {
  const temps: ShapeId[] = [];
  const track = (id: ShapeId): ShapeId => {
    temps.push(id);
    return id;
  };
  try {
    return fn(track);
  } finally {
    while (temps.length > 0) {
      k.releaseShape(temps.pop()!);
    }
  }
}

/**
 * Allocate a single temporary OCCT shape with guaranteed `releaseShape` cleanup in `finally` (`P-13 = 0`).
 */
export function withTempShape<T>(
  k: BRepKernel,
  shapeId: ShapeId,
  fn: (id: ShapeId) => T,
): T {
  try {
    return fn(shapeId);
  } finally {
    k.releaseShape(shapeId);
  }
}

function releaseShapesBestEffort(k: BRepKernel, ids: Iterable<ShapeId>, skip?: ShapeId | null): void {
  for (const id of ids) {
    if (id !== skip) {
      try {
        k.releaseShape(id);
      } catch {
        // Best-effort cleanup
      }
    }
  }
}

function toExactUint8Array(src: Uint8Array): Uint8Array {
  return src.byteOffset === 0 && src.byteLength === src.buffer.byteLength ? src : src.slice();
}

function emptyMeshBuffers(): {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
} {
  return {
    positions: new Float32Array(0),
    normals: new Float32Array(0),
    indices: new Uint32Array(0),
  };
}

export interface ActiveSolidTarget {
  readonly kernel: BRepKernel;
  readonly shapeId: ShapeId;
  readonly featureId: FeatureId;
  readonly title: string;
  readonly bbox: BoundingBox;
  readonly evaluation: DocumentEvaluation;
}

/**
 * Shared leak-free active document solid extractor (`R12` §3.2) unifying Surface Analysis,
 * HLR projection, and Wave 9 active B-Rep CAM. Returns `null` when no visible solid exists
 * and guarantees `releaseShape(tempShapeId)` in `finally` even when `fn` throws (`P-13 = 0`).
 */
export function withActiveDocumentSolidShape<T>(
  fn: (target: ActiveSolidTarget) => T,
  options?: {
    readonly featureId?: FeatureId | undefined;
    readonly kernel?: BRepKernel | undefined;
    readonly session?: DocumentSession | undefined;
  },
): T | null {
  const activeKernel = options?.kernel ?? kernel;
  const activeSession = options?.session ?? session;
  if (activeKernel === null || activeSession === null) return null;
  const evaluation = activeSession.evaluate();
  const visibleSolids = evaluation.features.filter(
    (f) => f.mesh !== null && f.visible && !f.suppressed && !f.suppressedByDependency && !f.rolledBack,
  );
  const chosen =
    (options?.featureId !== undefined
      ? visibleSolids.find((f) => f.id === options.featureId)
      : undefined) ?? visibleSolids[visibleSolids.length - 1];
  if (chosen === undefined) return null;

  const stepText = activeSession.exportStep({ featureId: chosen.id, schema: 'AP214' });
  return withTempShape(activeKernel, activeKernel.importStep(stepText), (tempShapeId) =>
    fn({
      kernel: activeKernel,
      shapeId: tempShapeId,
      featureId: chosen.id,
      title: chosen.name,
      bbox: activeKernel.getBoundingBox(tempShapeId),
      evaluation,
    }),
  );
}

function packMeshBuffers(mesh: TessellatedMesh): {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly vertexCount: number;
  readonly triangleCount: number;
} {
  return {
    positions: new Float32Array(mesh.positions),
    normals: new Float32Array(mesh.normals),
    indices: new Uint32Array(mesh.indices),
    vertexCount: mesh.vertexCount,
    triangleCount: mesh.triangleCount,
  };
}

function extractTessellationTransferables(packed: {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
}): Transferable[] {
  return [packed.positions.buffer, packed.normals.buffer, packed.indices.buffer];
}

function extractOverlayTransferables(overlay: {
  readonly rapidSegments: Float32Array;
  readonly cutSegments: Float32Array;
  readonly axisTickSegments: Float32Array;
}): Transferable[] {
  return [overlay.rapidSegments.buffer, overlay.cutSegments.buffer, overlay.axisTickSegments.buffer];
}

function getSessionActiveMoldComp(): ActiveMoldCompensationMeta | undefined {
  return session !== null ? getActiveMoldCompForExport(session.evaluate()) : undefined;
}

function resolveResinExportMesh(
  activeSession: DocumentSession,
  featureId: FeatureId,
  fallback: TessellatedMesh,
  resinPreset: { readonly chordToleranceMm: number } | undefined,
): TessellatedMesh {
  if (resinPreset === undefined) return fallback;
  try {
    return activeSession.tessellateFeatureWithFaces(featureId, {
      linearDeflection: resinPreset.chordToleranceMm,
      angularDeflection: 0.15,
    });
  } catch {
    return fallback;
  }
}

function packTessellatedMeshPayload(mesh: TessellatedMesh): {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly transferables: Transferable[];
} {
  const packed = packMeshBuffers(mesh);
  return { ...packed, transferables: extractTessellationTransferables(packed) };
}

function mergeActiveMoldComp(
  comp: MaterialCompensationConfig,
  activeMoldComp: ActiveMoldCompensationMeta | undefined,
): MaterialCompensationConfig {
  return activeMoldComp !== undefined && comp.alreadyCompensatedInTree === undefined
    ? { ...comp, alreadyCompensatedInTree: activeMoldComp }
    : comp;
}

function validateFiniteSpec(
  value: number,
  msg: string,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
  strictMin = false,
  strictMax = false,
): void {
  if (
    !Number.isFinite(value) ||
    (strictMin ? value <= min : value < min) ||
    (strictMax ? value >= max : value > max)
  ) {
    throw new RangeError(msg);
  }
}

function clampNum(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function finiteOr(v: number | undefined, fallback: number): number {
  return v !== undefined && Number.isFinite(v) ? v : fallback;
}

function omitUndef<T extends Record<string, unknown>>(
  obj: T,
): { [K in keyof T]?: Exclude<T[K], undefined> } {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out as { [K in keyof T]?: Exclude<T[K], undefined> };
}

/** Cold worker property picker/renamer with optional fallback or undefined-omission (`W34-R2`). */
function mapProps(
  src: object | null | undefined,
  keys: readonly (string | readonly [string, string])[],
  fallback?: unknown,
  omitMissing = false,
): Record<string, unknown> {
  const rec = src as Record<string, unknown> | null | undefined;
  const out: Record<string, unknown> = {};
  for (const entry of keys) {
    const dst = typeof entry === 'string' ? entry : entry[0];
    const k = typeof entry === 'string' ? entry : entry[1];
    const v = rec?.[k];
    if (omitMissing) {
      if (v !== undefined) out[dst] = v;
    } else {
      out[dst] = fallback === undefined ? v : (v ?? fallback);
    }
  }
  return out;
}

function replyPair<P>(res: { readonly payload: P; readonly transferables: Transferable[] }): {
  readonly payload: P;
  readonly transferables: Transferable[];
} {
  return { payload: res.payload, transferables: res.transferables };
}

function makeBeltSpec(base: typeof cachedLastBeltSpec) {
  return { ...base, tipShape: 'english-point' as const, holeShape: 'oval-teardrop' as const };
}

function vecCrossNorm(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  scale = 1,
): readonly [number, number, number] {
  const cx = ay * bz - az * by;
  const cy = az * bx - ax * bz;
  const cz = ax * by - ay * bx;
  const k = scale / (Math.hypot(cx, cy, cz) || 1);
  return [cx * k, cy * k, cz * k];
}

function bboxSpan2D(b: { readonly min: readonly number[]; readonly max: readonly number[] }): {
  readonly widthMm: number;
  readonly heightMm: number;
} {
  return { widthMm: Math.max(0, b.max[0]! - b.min[0]!), heightMm: Math.max(0, b.max[1]! - b.min[1]!) };
}

function buildTiledBeltInfo(tiles: readonly { readonly registrationPointsGlobalMm: readonly unknown[] }[]) {
  return {
    tileCount: tiles.length,
    bedWidthMm: DEFAULT_LASER_BED_MM.widthMm,
    bedHeightMm: DEFAULT_LASER_BED_MM.heightMm,
    registrationMarkCount: tiles.reduce((acc, t) => acc + t.registrationPointsGlobalMm.length, 0),
  };
}

function slugifyName(name: string, fallback: string, lower = false): string {
  const s = name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return (lower ? s.toLowerCase() : s) || fallback;
}

function polyBounds2D(pts: readonly Point2D[]): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

function exportLightburnSvg(doc: Export2DDocument, marginMm: number, strokeWidthMm: number) {
  return exportToSvg(doc, {
    palette: 'lightburn-default',
    marginMm,
    strokeWidthMm,
    includeConstruction: true,
  });
}

function exportAc1015Dxf(doc: Export2DDocument) {
  return exportToDxf(doc, { version: 'AC1015', splineMode: 'native', outputUnits: 'mm' });
}

function packMultiSolidPrototype(
  partId: string,
  mesh: TessellatedMesh,
  defaultColorHex: string,
  instances: InstancedPreviewPrototypePayload['instances'],
  transferables: Transferable[],
  roughness?: number,
  metalness?: number,
): InstancedPreviewPrototypePayload {
  const packed = packTessellatedMeshPayload(mesh);
  transferables.push(...packed.transferables);
  return {
    partId,
    mesh: {
      positions: packed.positions,
      normals: packed.normals,
      indices: packed.indices,
      vertexCount: packed.vertexCount,
      triangleCount: packed.triangleCount,
    },
    defaultColorHex,
    ...(roughness !== undefined ? { roughness } : {}),
    ...(metalness !== undefined ? { metalness } : {}),
    instances,
  };
}

function packVec3Array(pts: readonly Vec3[]): Float32Array {
  const out = new Float32Array(pts.length * 3);
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i]!;
    out[i * 3] = p[0];
    out[i * 3 + 1] = p[1];
    out[i * 3 + 2] = p[2];
  }
  return out;
}

function fillRgbArray(count: number, rgbAt: (i: number) => readonly [number, number, number]): Float32Array {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const [r, g, b] = rgbAt(i);
    out[i * 3] = r;
    out[i * 3 + 1] = g;
    out[i * 3 + 2] = b;
  }
  return out;
}

function isPositiveFinite(v: number | null | undefined): v is number {
  return v !== undefined && v !== null && Number.isFinite(v) && v > 0;
}

function packBinaryTransfer(data: Uint8Array | string): {
  readonly bytes: Uint8Array;
  readonly buffer: ArrayBuffer;
} {
  const bytes = typeof data === 'string' ? encodeUtf8(data) : new Uint8Array(data);
  return { bytes, buffer: bytes.buffer as ArrayBuffer };
}

function formatCompShrinkTag(
  resolvedComp: ResolvedMaterialCompensation | undefined,
  shrink: { readonly presetId: string; readonly scale: readonly [number, number, number]; readonly source: string },
): string {
  if (resolvedComp !== undefined && resolvedComp.doubleCompensationBlocked) {
    return ', Mode B active (export locked 1.0000×)';
  }
  if (resolvedComp !== undefined && resolvedComp.enabled) {
    return `, scale ${resolvedComp.scale[0].toFixed(4)}× (${resolvedComp.provenance})`;
  }
  return shrink.presetId !== 'none' ? `, scale ${shrink.scale[0].toFixed(4)}× (${shrink.source})` : '';
}

function buildStandardSetupSheet(opts: {
  readonly documentTitle: string;
  readonly partName: string;
  readonly precisionProfileId: Parameters<typeof createManufacturingSetupSheet>[0]['precisionProfileId'];
  readonly machineMode: SetupSheetMachineMode;
  readonly bbox: BoundingBox;
  readonly droHoles: NonNullable<Parameters<typeof createManufacturingSetupSheet>[0]['manualDro']>['holes'];
  readonly materialGrade: string;
  readonly stockForm: 'billet' | 'plate' | 'casting-blank';
  readonly datumFaceName?: string | undefined;
  readonly materialCompensation?: ResolvedMaterialCompensation | null | undefined;
  readonly notes?: readonly string[] | undefined;
  readonly roundStock?: boolean | undefined;
}) {
  const isDro = opts.machineMode === 'manual-knee-mill-dro';
  const isCasting = opts.machineMode === 'casting-pattern';
  const rawW = Math.max(1, opts.bbox.max[0] - opts.bbox.min[0]) + 4;
  const rawD = Math.max(1, opts.bbox.max[1] - opts.bbox.min[1]) + 4;
  const rawH = Math.max(1, opts.bbox.max[2] - opts.bbox.min[2]) + 2;
  const dim = (v: number): number => (opts.roundStock === false ? v : Number(v.toFixed(2)));
  const datumOriginMm: Vec3 = [opts.bbox.min[0], opts.bbox.min[1], opts.bbox.max[2]];
  const droDesc = 'Top-Left-Front stock corner edge-finder DRO zero';
  return createManufacturingSetupSheet({
    documentTitle: opts.documentTitle,
    partName: opts.partName,
    xcafBodyName: opts.partName,
    precisionProfileId: opts.precisionProfileId,
    machineMode: opts.machineMode,
    ...(opts.materialCompensation != null ? { materialCompensation: opts.materialCompensation } : {}),
    rawStock: {
      materialGrade: opts.materialGrade,
      stockForm: opts.stockForm,
      widthMm: dim(rawW),
      depthMm: dim(rawD),
      heightMm: dim(rawH),
      stockAllowanceMm: 2,
    },
    datum: {
      wcsCode: isDro || isCasting ? 'MANUAL-DRO-ZERO' : 'G54',
      originMm: datumOriginMm,
      description: isDro ? droDesc : 'Top-Left-Front stock corner datum',
      xcafDatumFaceNames: [opts.datumFaceName ?? `${opts.partName}_Top_Z`],
    },
    ...(isDro ? { manualDro: { datumOriginMm, datumDescription: droDesc, holes: opts.droHoles } } : {}),
    ...(opts.notes !== undefined ? { notes: opts.notes } : {}),
  });
}

function postWorkerResponse(response: WorkerResponse, transferables?: Transferable[]): void {
  if (workerScope === null) return;
  if (transferables !== undefined && transferables.length > 0) {
    workerScope.postMessage(response, transferables);
  } else {
    workerScope.postMessage(response);
  }
}

type WorkerOkResponseType = Extract<WorkerResponse, { readonly ok: true }>['type'];

function respondTransferable(
  id: number,
  type: WorkerOkResponseType,
  result: unknown,
  transferables?: Transferable[],
): void {
  postWorkerResponse({ id, ok: true, type, result } as WorkerResponse, transferables);
}

function collectMeshTransferables(evaluation: DocumentEvaluation): Transferable[] {
  const seen = new Set<ArrayBuffer>();
  const transferables: Transferable[] = [];
  const pushBuffer = (buffer: ArrayBufferLike): void => {
    if (buffer instanceof ArrayBuffer && buffer.byteLength > 0 && !seen.has(buffer)) {
      seen.add(buffer);
      transferables.push(buffer);
    }
  };
  for (const feature of evaluation.features) {
    if (feature.kind === 'sketch3d' && feature.wireframe !== null) {
      pushBuffer(feature.wireframe.primarySegmentsMm.buffer);
      pushBuffer(feature.wireframe.constructionSegmentsMm.buffer);
    }
    if (feature.mesh === null) {
      continue;
    }
    pushBuffer(feature.mesh.positions.buffer);
    pushBuffer(feature.mesh.normals.buffer);
    pushBuffer(feature.mesh.indices.buffer);
    if (feature.mesh.faceGroups !== undefined) {
      pushBuffer(feature.mesh.faceGroups.buffer);
    }
  }
  return transferables;
}

function formatCanonicalParam(param: EvaluatedParameter): string {
  if (param.dimension === 'length') {
    return `${param.value.toFixed(3).replace(/\.?0+$/, '')} mm`;
  }
  if (param.dimension === 'angle') {
    const deg = (param.value * 180) / Math.PI;
    return `${deg.toFixed(2).replace(/\.?0+$/, '')}° (${param.value.toFixed(4)} rad)`;
  }
  return param.value.toFixed(4).replace(/\.?0+$/, '');
}

function buildWorkerEvaluatedParameters(evaluation: DocumentEvaluation): {
  readonly rows: readonly WorkerEvaluatedParameterRow[];
  readonly tableError: string | null;
} {
  const baseSpecs = evaluation.state.parameters ?? [];
  if (baseSpecs.length === 0) {
    return { rows: [], tableError: null };
  }
  const activeRow = getActiveConfigurationRow(evaluation.state.configurations);
  let specs = baseSpecs;
  try {
    specs = resolveEffectiveParameters(baseSpecs, activeRow);
    const table = evaluateParameterTable(specs);
    const rows: WorkerEvaluatedParameterRow[] = specs.map((spec) => {
      const evaluated = table.values[spec.name];
      if (evaluated === undefined) {
        return {
          name: spec.name,
          expression: spec.expression,
          unit: spec.unit,
          evaluatedValue: null,
          dimension: null,
          formattedCanonical: '—',
          error: 'Not evaluated',
        };
      }
      return {
        name: spec.name,
        expression: spec.expression,
        unit: spec.unit,
        evaluatedValue: evaluated.value,
        dimension: evaluated.dimension,
        formattedCanonical: formatCanonicalParam(evaluated),
        error: null,
      };
    });
    return { rows, tableError: null };
  } catch (error: unknown) {
    const message = formatErrorMessage(error);
    return {
      rows: specs.map((spec) => ({
        name: spec.name,
        expression: spec.expression,
        unit: spec.unit,
        evaluatedValue: null,
        dimension: null,
        formattedCanonical: 'ERR',
        error: message,
      })),
      tableError: message,
    };
  }
}

function buildWorkerReorderRanges(
  evaluation: DocumentEvaluation,
): Readonly<Record<FeatureId, readonly [number, number]>> {
  const ranges: Record<FeatureId, readonly [number, number]> = {};
  const features = evaluation.state.features;
  for (const f of features) {
    try {
      ranges[f.id] = getValidFeatureReorderRange(features, f.id);
    } catch {
      // Ignore individual features whose reorder range cannot be resolved.
    }
  }
  return ranges;
}

function postEvaluated(
  id: number,
  evaluation: DocumentEvaluation,
  wasmInitMs?: number,
): void {
  let serializedDocumentJson: string | undefined;
  try {
    serializedDocumentJson = serializeDocument(evaluation.state);
  } catch {
    serializedDocumentJson = undefined;
  }
  const { rows: evaluatedParameters, tableError: parameterTableError } =
    buildWorkerEvaluatedParameters(evaluation);
  const reorderRangesByFeature = buildWorkerReorderRanges(evaluation);
  const response: WorkerResponse = {
    id,
    ok: true,
    type: 'EVALUATED',
    evaluation,
    ...(wasmInitMs !== undefined ? { wasmInitMs } : {}),
    ...(serializedDocumentJson !== undefined ? { serializedDocumentJson } : {}),
    evaluatedParameters,
    parameterTableError,
    reorderRangesByFeature,
  };
  postWorkerResponse(response, collectMeshTransferables(evaluation));
}

function handleSketchSolvePreview(
  request: Extract<WorkerRequest, { readonly type: 'SOLVE_SKETCH_PREVIEW' }>,
): void {
  try {
    const startMs = performance.now();
    const profile = getPrecisionProfile(request.precisionProfile);
    const solveResult = sketchSolver.solve(request.entities, request.constraints, {
      profile,
      ...(request.dragTarget !== undefined ? { dragTarget: request.dragTarget } : {}),
    });
    const profiles =
      request.extractProfiles === true
        ? extractSketchProfiles(solveResult.entities, profile.loopWeldToleranceMm)
        : null;
    postWorkerResponse({
      id: request.id,
      ok: true,
      type: 'SKETCH_SOLVED',
      solveResult,
      profiles,
      durationMs: performance.now() - startMs,
    });
  } catch (error: unknown) {
    postWorkerResponse({
      id: request.id,
      ok: false,
      error: formatErrorMessage(error),
    });
  }
}

function buildStudioMetadata(): StudioMetadataPayload {
  const squishPresets: readonly SquishElasticityPreset[] = [
    'leather-vegtan',
    'leather-chrome',
    'rigid',
    'stretch-only',
    'compress-only',
    'custom',
  ];
  return {
    hides: OWNER_HIDE_LIBRARY,
    tanneries: OWNER_TANNERIES,
    kerfPresets: DEFAULT_KERF_PRESETS,
    clickerPresses: DEFAULT_CLICKER_PRESSES,
    laserBedMm: {
      widthMm: DEFAULT_LASER_BED_MM.widthMm,
      heightMm: DEFAULT_LASER_BED_MM.heightMm,
    },
    squishPresets,
  };
}

function buildGridSurfaceMesh(
  patternId: string,
  nx: number,
  ny: number,
  evalPoint: (u: number, v: number) => Vec3,
): { readonly mesh: TriangulatedSurfaceMesh; readonly interiorCurve3D: readonly Vec3[] } {
  const verts = new Float64Array((nx + 1) * (ny + 1) * 3);
  let vi = 0;
  for (let iy = 0; iy <= ny; iy += 1) {
    const v = (iy / ny) * 2 - 1;
    for (let ix = 0; ix <= nx; ix += 1) {
      const u = (ix / nx) * 2 - 1;
      const p = evalPoint(u, v);
      verts[vi] = p[0];
      verts[vi + 1] = p[1];
      verts[vi + 2] = p[2];
      vi += 3;
    }
  }
  const triCount = nx * ny * 2;
  const tris = new Uint32Array(triCount * 3);
  let ti = 0;
  const stride = nx + 1;
  for (let iy = 0; iy < ny; iy += 1) {
    for (let ix = 0; ix < nx; ix += 1) {
      const i00 = iy * stride + ix;
      const i10 = i00 + 1;
      const i01 = (iy + 1) * stride + ix;
      const i11 = i01 + 1;
      tris[ti] = i00;
      tris[ti + 1] = i10;
      tris[ti + 2] = i11;
      tris[ti + 3] = i00;
      tris[ti + 4] = i11;
      tris[ti + 5] = i01;
      ti += 6;
    }
  }
  const interiorCurve3D: Vec3[] = [];
  const curveSteps = 8;
  for (let i = 0; i <= curveSteps; i += 1) {
    const t = -0.65 + (1.3 * i) / curveSteps;
    interiorCurve3D.push(evalPoint(t, 0.45 * Math.sin(t * Math.PI)));
  }
  return {
    mesh: {
      kind: 'mesh',
      patternId,
      vertices3D: verts,
      triangles: tris,
      grainDirection3D: [1, 0, 0],
    },
    interiorCurve3D,
  };
}

function createSurfacePresetInput(preset: UnrollSurfacePreset): {
  readonly input: UnrollSurfaceInput;
  readonly testCurve3D: readonly Vec3[];
} {
  switch (preset) {
    case 'dome': {
      // Doubly-curved paraboloid dome positioned clearly beside/above starter solids
      const { mesh, interiorCurve3D } = buildGridSurfaceMesh('unroll-dome', 14, 14, (u, v) => {
        const x = 10 + u * 34;
        const y = 15 + v * 34;
        const r2 = u * u + v * v;
        const z = 54 + Math.max(0, 1 - 0.55 * r2) * 18;
        return [x, y, z];
      });
      return { input: mesh, testCurve3D: interiorCurve3D };
    }
    case 'saddle': {
      // Hyperbolic paraboloid saddle with negative Gaussian curvature
      const { mesh, interiorCurve3D } = buildGridSurfaceMesh('unroll-saddle', 14, 14, (u, v) => {
        const x = 10 + u * 34;
        const y = 15 + v * 34;
        const z = 58 + 14 * (u * u - v * v);
        return [x, y, z];
      });
      return { input: mesh, testCurve3D: interiorCurve3D };
    }
    case 'cone-frustum': {
      const cone = createConeFrustumInput({
        patternId: 'unroll-cone-frustum',
        bottomRadiusMm: 34,
        topRadiusMm: 18,
        heightMm: 46,
        uMin: 0,
        uMax: Math.PI * 1.4,
        frame: {
          origin: [10, 15, 48],
          xAxis: [1, 0, 0],
          yAxis: [0, 1, 0],
          zAxis: [0, 0, 1],
        },
      });
      const testCurve3D: Vec3[] = [];
      const sinA = Math.sin(cone.semiAngleRad);
      const cosA = Math.cos(cone.semiAngleRad);
      for (let i = 0; i <= 8; i += 1) {
        const frac = 0.15 + 0.7 * (i / 8);
        const u = cone.uMin + (cone.uMax - cone.uMin) * frac;
        const v = cone.vMin + (cone.vMax - cone.vMin) * (0.25 + 0.5 * frac);
        const r = cone.refRadius + v * sinA;
        testCurve3D.push([
          10 + r * Math.cos(u),
          15 + r * Math.sin(u),
          48 + v * cosA,
        ]);
      }
      return { input: cone, testCurve3D };
    }
    case 'ruled-loft': {
      const ruled: RuledSurfaceInput = {
        kind: 'ruled',
        patternId: 'unroll-ruled-loft',
        uMin: -1,
        uMax: 1,
        initialSubdivisions: 24,
        railA: (u: number): Vec3 => [10 + u * 32, -16 + 10 * Math.cos(u * 1.1), 50],
        railB: (u: number): Vec3 => [10 + u * 32, 42 + 10 * Math.cos(u * 1.1), 76],
      };
      const testCurve3D: Vec3[] = [];
      for (let i = 0; i <= 8; i += 1) {
        const u = -0.65 + (1.3 * i) / 8;
        const v = 0.25 + 0.5 * (i / 8);
        const a = ruled.railA!(u);
        const b = ruled.railB!(u);
        testCurve3D.push([
          a[0] + (b[0] - a[0]) * v,
          a[1] + (b[1] - a[1]) * v,
          a[2] + (b[2] - a[2]) * v,
        ]);
      }
      return { input: ruled, testCurve3D };
    }
  }
}

function unrollResultToExport2DDocument(
  unroll: UnrollResult,
  squishBackPoints2D: readonly Vec2[],
): Export2DDocument {
  const outerPts: Point2D[] = [];
  for (const edge of unroll.outerBoundary) {
    for (const pt of edge.points) {
      const prev = outerPts[outerPts.length - 1];
      if (prev === undefined || Math.hypot(prev[0] - pt[0], prev[1] - pt[1]) > 1e-6) {
        outerPts.push([pt[0], pt[1]]);
      }
    }
  }
  if (outerPts.length >= 2) {
    const first = outerPts[0]!;
    const last = outerPts[outerPts.length - 1]!;
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-4) {
      outerPts.pop();
    }
  }

  const cutContours: Contour2D[] = [];
  if (outerPts.length >= 3) {
    cutContours.push(polygonToContour2D(`${unroll.patternId}-outer`, outerPts, 'outer', 0));
  }

  const stitchContours: Contour2D[] = [];
  if (squishBackPoints2D.length >= 2) {
    const curves = [];
    for (let i = 1; i < squishBackPoints2D.length; i += 1) {
      curves.push({
        kind: 'line' as const,
        start: squishBackPoints2D[i - 1]!,
        end: squishBackPoints2D[i]!,
      });
    }
    stitchContours.push({
      id: `${unroll.patternId}-squishback-curve`,
      role: 'open',
      closed: false,
      nestingDepth: 0,
      curves,
    });
  }

  const layers: Layer2D[] = [];
  if (cutContours.length > 0) {
    layers.push({ name: 'CUT', operation: 'cut', contours: cutContours });
  }
  if (stitchContours.length > 0) {
    layers.push({ name: 'STITCH', operation: 'stitch', contours: stitchContours });
  }

  const bounds = computeDocumentBounds(layers, 0.05);
  return {
    name: unroll.patternId,
    precisionProfile: 'leather',
    units: 'mm',
    bounds,
    layers,
    sourceFeatureIds: [unroll.patternId],
  };
}

function handleRunUnrollSquish(
  params: UnrollSquishRequestParams,
): { readonly payload: UnrollSquishResultPayload; readonly transferables: Transferable[] } {
  const startMs = performance.now();
  const hideProfile = getHideMaterialById(params.hideId) ?? OWNER_HIDE_LIBRARY[0]!;
  const ov = params.measuredStretchOverridePct;
  const resolvedHide = resolveHideFlattenPreset(
    hideProfile,
    ov != null
      ? { stretchAlongBackbonePct: ov, stretchAcrossBackbonePct: ov, wetMoldingStretchLimitPct: ov }
      : undefined,
  );

  const { input, testCurve3D } = createSurfacePresetInput(params.surfacePreset);
  const unroll = unrollSurface(input, {
    mode: params.surfacePreset === 'dome' || params.surfacePreset === 'saddle' ? 'squish-lscm-arap' : 'auto',
    precisionProfile: 'leather',
    elasticityPreset: params.elasticityPreset,
    ...(params.elasticityPreset === 'custom' && params.customWeights !== undefined ? { customWeights: params.customWeights } : {}),
  });

  const { strain, correspondence } = unroll;
  const hideCheck = validateStrainAgainstHidePreset(strain, resolvedHide);
  const projected2D: Vec2[] = testCurve3D.map((pt) => project3DPointToFlat(correspondence, pt).point2D);
  const squishBackRes = squishBackCurve(correspondence, projected2D, {
    clampToNearestBoundary: true,
    boundaryToleranceMm: 0.05,
  });

  let maxRoundTripErrorMm = 0;
  for (const orig of testCurve3D) {
    let bestDist = Infinity;
    for (const m of squishBackRes.points3D) {
      const d = Math.hypot(m[0] - orig[0], m[1] - orig[1], m[2] - orig[2]);
      if (d < bestDist) bestDist = d;
    }
    if (bestDist > maxRoundTripErrorMm) maxRoundTripErrorMm = bestDist;
  }

  const exportDoc = unrollResultToExport2DDocument(unroll, projected2D);
  cachedActive2DDocument = exportDoc;
  cachedActive2DSourceLabel = `Unroll: ${params.surfacePreset} (${params.elasticityPreset})`;

  const vertices3D = new Float32Array(correspondence.vertices3D);
  const triangles = new Uint32Array(correspondence.triangles);
  const perTriangleArealStrain = new Float32Array(strain.perTriangleArealStrain);
  const perTriangleMaxStretch = new Float32Array(strain.perTriangleMaxStretch);
  const perTriangleMinStretch = new Float32Array(strain.perTriangleMinStretch);
  const squishBackCurve3D = packVec3Array(squishBackRes.points3D);

  const payload = {
    patternId: unroll.patternId,
    surfacePreset: params.surfacePreset,
    elasticityPreset: params.elasticityPreset,
    ...mapProps(strain, [
      'developabilityClass', 'algorithmUsed', 'area3DMm2', 'area2DMm2', 'areaDeltaPct',
      'maxBoundaryEdgeErrorMm', 'maxArealStrainPct', 'maxLinearStretchPct',
      'maxLinearCompressionPct', 'invertedTriangleCount',
    ]),
    vertexCount: vertices3D.length / 3,
    triangleCount: triangles.length / 3,
    vertices3D,
    triangles,
    perTriangleArealStrain,
    perTriangleMaxStretch,
    perTriangleMinStretch,
    squishBackCurve3D,
    squishBack: {
      sampleCount: squishBackRes.points3D.length,
      maxRoundTripErrorMm,
      ...mapProps(squishBackRes, ['allInsideDomain', 'maxBoundaryDistanceMm']),
    },
    hideValidation: {
      ...mapProps(hideProfile, [['hideId', 'id'], ['hideName', 'name'], 'tannage']),
      ...mapProps(resolvedHide, [['resolvedPreset', 'elasticityPreset'], 'hasMeasuredStretchLimits']),
      withinLimits: hideCheck.withinLimits ?? null,
      diagnostics: [...resolvedHide.diagnostics, ...hideCheck.diagnostics],
    },
    svgPreview: exportLightburnSvg(exportDoc, 4, 0.6).content,
    warnings: unroll.warnings,
    durationMs: performance.now() - startMs,
  } as unknown as UnrollSquishResultPayload;

  return {
    payload,
    transferables: [
      vertices3D,
      triangles,
      perTriangleArealStrain,
      perTriangleMaxStretch,
      perTriangleMinStretch,
      squishBackCurve3D,
    ].map((a) => a.buffer),
  };
}

export function offsetPatternsForPreview(patterns: readonly LeatherPattern2D[]): readonly LeatherPattern2D[] {
  if (patterns.length <= 1) {
    return patterns;
  }
  const shifted: LeatherPattern2D[] = [];
  let cursorY = 0;
  for (const p of patterns) {
    const { minX, minY, maxY } = polyBounds2D(p.cutContour);
    const dx = -minX;
    const dy = cursorY - minY;
    const shiftPt = (pt: Point2D): Point2D => [pt[0] + dx, pt[1] + dy];
    const shiftPoly = (poly: readonly Point2D[]): Point2D[] => poly.map(shiftPt);
    const shiftSeg = <S extends { readonly start: Point2D; readonly end: Point2D }>(seg: S): S => ({
      ...seg,
      start: shiftPt(seg.start),
      end: shiftPt(seg.end),
    });
    shifted.push({
      ...p,
      netContour: shiftPoly(p.netContour),
      cutContour: shiftPoly(p.cutContour),
      cutHoles: p.cutHoles.map(shiftPoly),
      stitchLines: p.stitchLines.map((sl) => ({
        ...sl,
        stitchLine: {
          ...sl.stitchLine,
          holes: sl.stitchLine.holes.map((h) => ({
            ...h,
            position: shiftPt(h.position),
            contour2D: shiftPoly(h.contour2D),
          })),
        },
      })),
      skivingZones: p.skivingZones.map((z) => ({
        ...z,
        zonePolygons: z.zonePolygons?.map(shiftPoly),
        ...omitUndef({ creaseSegments: z.creaseSegments?.map(shiftSeg) }),
      })),
      hardwareMarkers: p.hardwareMarkers.map((hw) => ({
        ...hw,
        position: shiftPt(hw.position),
        cutContours: hw.cutContours?.map(shiftPoly),
        clearanceContours: hw.clearanceContours?.map(shiftPoly),
      })),
      alignmentNotches: p.alignmentNotches.map((n) => ({ ...n, position: shiftPt(n.position) })),
      foldCreases: p.foldCreases?.map(shiftSeg),
    });
    cursorY += Math.max(10, maxY - minY) + 12;
  }
  return shifted;
}

/** Shared cold leather-workbench note formatter (reused by production, forming, and Wave 32 closures). */
function formatLeatherWorkbenchNote(
  mode: string,
  patternCount: number,
  totalCuttingRuleMm: number,
  tail: string,
): string {
  return `${mode} · ${String(patternCount)} parts · Rule ${totalCuttingRuleMm.toFixed(1)} mm · ${tail}`;
}

export function buildLeatherProductionForWorker(
  p?: LeatherProductionRequestParams,
  beltWidthMm = 38.1,
): {
  readonly title: string;
  readonly patterns: readonly LeatherPattern2D[];
  readonly productionReport: LeatherProductionReportSummary;
  readonly note: string;
} {
  const mode = p?.mode ?? 'contoured-belt';
  const hideCutRegionId = p?.hideCutRegionId ?? 'double-bend';
  const fastenerKind = p?.fastenerKind ?? 'chicago-screw';
  const lo = Math.min(p?.minSize ?? 32, p?.maxSize ?? 40);
  const hi = Math.max(p?.minSize ?? 32, p?.maxSize ?? 40);
  const sizeSystem: 'EU' | 'US' = lo >= 70 ? 'EU' : 'US';
  const mid = Math.round((lo + hi) * 0.5);
  const taper = p?.torsoTaperAngleDeg ?? 10;
  const stack = p?.rawStackMm ?? 6.4;
  const widthMm = beltWidthMm > 0 ? beltWidthMm : 38.1;
  const runCfg = { sizeSystem, geometryKind: 'contoured' as const, widthMm, torsoTaperAngleDeg: taper };

  const resolveFastener = () => {
    const base = { fastenerKind, layerThicknessesMm: [stack * 0.5, stack * 0.5], strapWidthMm: widthMm, endDistanceMm: 12 };
    let cand = p?.candidatePostLengthMm;
    if (cand === undefined) {
      const probe = evaluateHardwareFastenerStackup(base);
      if (probe.recommendedStandardPostMm === null && probe.postFitStatus === 'ok') {
        const ladder = fastenerKind === 'chicago-screw' ? STANDARD_CHICAGO_POST_LENGTHS_MM : STANDARD_RIVET_POST_LENGTHS_MM;
        cand = ladder.reduce((a, b) => (Math.abs(b - probe.selectedPostLengthMm) < Math.abs(a - probe.selectedPostLengthMm) ? b : a));
      }
    }
    return { ...base, candidatePostLengthMm: cand };
  };

  const wb = buildLeatherProductionWorkbench({
    mode,
    contoured: mode === 'contoured-belt' ? { sizeSystem, nominalSize: mid, widthMm, torsoTaperAngleDeg: taper } : undefined,
    gradedRun: mode === 'graded-size-run' ? { ...runCfg, minSize: lo, maxSize: hi } : undefined,
    lacingDisc:
      mode === 'lacing-spiral-disc'
        ? { panelWidthMm: 220, panelHeightMm: 140, cornerRadiusMm: 10, patternKind: p?.lacingPatternKind ?? 'lace-mexican-round-1color', stackThicknessMm: stack }
        : undefined,
    fastener: mode === 'fastener-stackup' ? resolveFastener() : undefined,
  });

  const yieldRun = wb.gradedRun ?? (mode === 'contoured-belt' ? buildGradedBeltSizeRun({ ...runCfg, minSize: mid, maxSize: mid }) : undefined);
  const hideYield = yieldRun !== undefined ? planHideStripYield({ hideCutRegionId, gradedRun: yieldRun }) : undefined;
  const { hidesRequired, totalGrossHideSqFt, netYieldPct, totalCuttingRuleMm, clickerTonnage, costStatus, warnings, productionSheetMarkdown } = buildLeatherProductionBom({
    workbench: wb,
    hideYield,
    hidePricePerSqFtUsd: p?.hidePricePerSqFtUsd ?? null,
    tonnageFactorTonsPerInch: p?.tonnageFactorTonsPerInch ?? null,
  });

  const fa = wb.fastenerAudit;
  const ld = wb.lacingDisc;
  return {
    title: wb.title,
    patterns: wb.patterns,
    productionReport: {
      mode: wb.mode,
      patternCount: wb.patterns.length,
      hideCutRegionId,
      hidesRequired,
      totalGrossHideSqFt,
      netYieldPct,
      interlockCapacityGainRatio: hideYield?.interlockCapacityGainRatio ?? 1,
      stitchArcDifferentialMm: wb.contoured?.stitchArcDifferentialMm ?? null,
      ...mapProps(
        fa,
        [
          ['fastenerPostFitStatus', 'postFitStatus'],
          ['recommendedPostMm', 'recommendedStandardPostMm'],
          ['fastenerSafetyFactor', 'safetyFactor'],
        ],
        null,
      ),
      ...mapProps(ld, [['workingLaceStrandCount', 'workingStrandCount'], 'spliceCount'], null),
      spiralDiscDiameterMm: ld?.spiralDisc.outerDiameterMm ?? null,
      totalCuttingRuleMm,
      tonnageStatus: clickerTonnage.tonnageStatus,
      costStatus,
      warnings,
      productionSheetMarkdown,
    } as LeatherProductionReportSummary,
    note: formatLeatherWorkbenchNote(wb.mode, wb.patterns.length, totalCuttingRuleMm, `Hide ${totalGrossHideSqFt.toFixed(2)} ft² · Cost ${costStatus}`),
  };
}

/** Off-thread helper for Wave 29 leather wet-molding, corner-dart & seam-balance workbench. */
export function buildLeatherFormingForWorker(
  p: LeatherFormingRequestParams | undefined,
  hideLabel?: string,
): {
  readonly title: string;
  readonly patterns: readonly LeatherPattern2D[];
  readonly formingReport: LeatherFormingReportSummary;
  readonly note: string;
} {
  const mode = p?.mode ?? 'wet-mold-tooling';
  const mat = p?.materialLabel ?? hideLabel;
  const wb = buildLeatherFormingWorkbench({
    mode,
    wetMold:
      mode === 'wet-mold-tooling'
        ? {
            ...mapProps(
              p,
              [
                ['drawDepthMm', 'buckDepthMm'],
                'draftAngleDeg', 'candidateCavityGapMm', 'stitchClearanceMm',
                'measuredWetStretchLimitPct', 'formingPressureMpa',
                'topEdgeRadiusMm', 'planCornerRadiusMm', 'dryThicknessMm', 'flangeSlipFraction',
              ],
              undefined,
              true,
            ),
            ...(mat !== undefined ? { materialLabel: mat } : {}),
          }
        : undefined,
    cornerDart:
      mode === 'turned-gusset-darts'
        ? {
            ...mapProps(
              p,
              [
                'cornerStitchRadiusMm', 'pipingCordDiameterMm', 'temper',
                'seamAllowanceMm', 'shellThicknessMm', 'linerThicknessMm', 'pipingWrapThicknessMm',
              ],
              undefined,
              true,
            ),
            ...omitUndef({
              seamSkiveReduction: p?.seamSkivePct !== undefined ? p.seamSkivePct / 100 : undefined,
              materialLabel: mat,
            }),
          }
        : undefined,
    seamBalance:
      mode === 'seam-tension-balance'
        ? mapProps(
            p,
            [
              'stitchMode', 'needleNm', 'topTensionN', 'bobbinTensionN',
              'stackThicknessMm', 'pitchMm', 'topThreadDiaMm', 'bobbinThreadDiaMm',
              'topBreakStrengthN', 'bobbinBreakStrengthN', 'holeLengthMm',
            ],
            undefined,
            true,
          )
        : undefined,
  });
  return {
    title: wb.title,
    patterns: wb.patterns,
    formingReport: {
      mode: wb.mode,
      patternCount: wb.patterns.length,
      passed: wb.passed,
      co2LaserBlocked: wb.co2LaserBlocked,
      totalCuttingRuleMm: wb.totalCuttingRuleMm,
      ...mapProps(
        wb.wetMold,
        [
          'cavityFitStatus', 'stretchStatus', 'peakMeridionalStretchPct', 'wallThinningPct',
          'predictedMinWallThicknessMm', 'presserFootCollision', 'measuredWithinOwnerLimit', 'pressForceStatus',
        ],
        null,
      ),
      ...mapProps(
        wb.cornerDart,
        ['turnStatus', 'dartCountPerCorner', 'pipingStripWidthMm', 'pipingPinchFail', 'turnInversionIndex'],
        null,
      ),
      ...mapProps(
        wb.seamBalance,
        [
          'needleFitStatus', 'tensionBalanceStatus', 'knotDepthFraction',
          'targetCenteringTopTensionN', 'singleCutIntegrityRatio',
        ],
        null,
      ),
      warnings: wb.warnings,
      calculationSheetMarkdown: wb.calculationSheetMarkdown,
      reportJson: wb.reportJson,
    } as LeatherFormingReportSummary,
    note: formatLeatherWorkbenchNote(wb.mode, wb.patterns.length, wb.totalCuttingRuleMm, wb.passed ? 'PASS' : 'CHECK'),
  };
}

/** Off-thread helper for Wave 32 leather zipper-channel, rolled-handle & D-ring Box-X closure workbench. */
export function buildLeatherClosureForWorker(
  p: LeatherClosureRequestParams | undefined,
  hideLabel?: string,
): {
  readonly title: string;
  readonly patterns: readonly LeatherPattern2D[];
  readonly closureReport: LeatherClosureReportSummary;
  readonly note: string;
} {
  const mode = p?.mode ?? 'full-closure-workbench';
  const mat = p?.materialLabel ?? hideLabel;
  const footW =
    p?.presserFootHalfWidthMm ??
    (p?.presserFoot === 'standard-harness-5.0' ? 5.0 : p?.presserFoot === 'narrow-zipper-3.2' ? 3.2 : undefined);
  const optR = (v: number | null | undefined, def: number): number | null => (v === undefined ? def : v === 0 ? null : v);
  const chapeT = p?.chapeThicknessMm ?? 3.2;
  const isFull = mode === 'full-closure-workbench';
  const wantHandle = isFull || mode === 'handle-chape-anchor';
  const matOpt = mat !== undefined ? { materialLabel: mat } : {};
  const wb = buildLeatherClosureWorkbench({
    mode,
    zipper:
      isFull || mode === 'zipper-channel-corners'
        ? {
            gauge: p?.zipperGauge ?? 'size-5',
            cornerCenterlineRadiusMm: optR(p?.cornerCenterlineRadiusMm, 25.0),
            ...mapProps(
              p,
              [
                ['elementKind', 'zipperElementKind'],
                'windowClearancePerSideMm', 'stitchMarginFromWindowMm',
                'windowOpeningLengthMm', 'endTabFoldThicknessMm', 'sliderWidthMm',
              ],
              undefined,
              true,
            ),
            ...(footW !== undefined ? { presserFootHalfWidthMm: footW } : {}),
            ...matOpt,
          }
        : undefined,
    handle: wantHandle
      ? {
          coreDiameterMm: p?.handleCoreDiameterMm ?? 10.0,
          wrapThicknessMm: p?.handleWrapThicknessMm ?? 1.6,
          archCenterlineRadiusMm: optR(p?.handleArchRadiusMm, 75.0),
          ...mapProps(p, ['handleLengthMm', 'cordFootHalfWidthMm'], undefined, true),
          ...matOpt,
        }
      : undefined,
    anchor: wantHandle
      ? {
          chapeWidthMm: p?.chapeWidthMm ?? 25.0,
          chapeThicknessMm: chapeT,
          chapeFoldThicknessMm: p?.chapeFoldThicknessMm ?? Math.min(2.4, chapeT),
          dRingInnerWidthMm: p?.dRingInnerWidthMm ?? 25.5,
          dRingBarDiameterMm: p?.dRingBarDiameterMm ?? 4.5,
          designLoadN: p?.designLoadN ?? 400.0,
          ...mapProps(
            p,
            [
              ['stitchPattern', 'anchorStitchPattern'],
              ['stitchPitchMm', 'anchorStitchPitchMm'],
              ['needleHoleDiaMm', 'anchorNeedleHoleDiaMm'],
              ['threadBreakStrengthN', 'anchorThreadBreakStrengthN'],
            ],
            undefined,
            true,
          ),
          ...matOpt,
        }
      : undefined,
  });
  const { patterns, passed, co2LaserBlocked, totalCuttingRuleMm, warnings, calculationSheetMarkdown, reportJson } = wb;
  const title =
    wb.mode === 'zipper-channel-corners'
      ? 'Zipper Channel & Curved Corners (EQ-LEATH-018)'
      : wb.mode === 'handle-chape-anchor'
        ? 'Rolled Handle & D-Ring Box-X Chape (EQ-LEATH-019)'
        : 'Leather Closure, Handle & Anchor Workbench';
  return {
    title,
    patterns,
    closureReport: {
      mode: wb.mode,
      patternCount: patterns.length,
      passed,
      co2LaserBlocked,
      totalCuttingRuleMm,
      ...mapProps(
        wb.zipper,
        [
          ['zipperSourceTag', 'sourceTag'], ['zipperGauge', 'gauge'],
          'windowOpeningHeightMm', 'sliderWindowClearanceMm', 'tapeEngagementPerSideMm',
          'tapeEngagementStatus', 'presserFootCollision', 'innerCornerToothGapMm',
          'cornerStatus', 'sliderParkStatus', 'endTabBlankLengthMm',
        ],
        null,
      ),
      ...mapProps(
        wb.handle,
        [
          ['handleSourceTag', 'sourceTag'],
          'handleBlankWidthMm', 'outerGrainWrapStrainPct',
          ['handleGrainStatus', 'grainStatus'],
          'archInnerCompressiveStrainPct',
          ['handleArchStatus', 'archBendStatus'],
        ],
        null,
      ),
      ...mapProps(
        wb.anchor,
        [
          ['anchorSourceTag', 'sourceTag'],
          'barLateralClearanceMm', 'barFitStatus', 'unfoldedChapeBlankLengthMm',
          'totalActiveStitchSegments', 'topRowPerforationRatio', 'governingCapacityN',
          'governingMode', 'structuralSafetyFactor', 'structuralStatus',
        ],
        null,
      ),
      warnings,
      calculationSheetMarkdown,
      reportJson,
    } as LeatherClosureReportSummary,
    note: formatLeatherWorkbenchNote(wb.mode, patterns.length, totalCuttingRuleMm, passed ? 'PASS' : 'CHECK'),
  };
}

function handleBuildLeatherPattern(
  params: LeatherPatternRequestParams,
): { readonly payload: LeatherPatternResultPayload; readonly transferables: Transferable[] } {
  const hideProfile = getHideMaterialById(params.hideId) ?? OWNER_HIDE_LIBRARY[0]!;
  let patterns: readonly LeatherPattern2D[] = [];
  let title = '';
  let tiledInfo: LeatherPatternResultPayload['tiledInfo'] = null;
  let preview3D: InstancedPreviewPrototypePayload[] | undefined;
  let specialtyReport: LeatherPatternResultPayload['specialtyReport'];
  let productionReport: LeatherPatternResultPayload['productionReport'];
  let formingReport: LeatherPatternResultPayload['formingReport'];
  let closureReport: LeatherPatternResultPayload['closureReport'];
  const transferables: Transferable[] = [];
  const notes: string[] = [];
  const setOut = (t: string, ps: readonly LeatherPattern2D[], note: string): void => {
    title = t;
    patterns = ps;
    notes.push(note);
  };

  switch (params.kind) {
    case 'belt': {
      const sizeSystem = params.beltSizeSystem ?? 'US';
      const sizeValue = params.beltSizeValue ?? (sizeSystem === 'US' ? 38 : 95);
      const widthMm = params.beltWidthMm ?? 38.1;
      const stylePreset = params.beltStyle ?? 'dress';
      cachedLastBeltSpec = { sizeSystem, sizeValue, widthMm, stylePreset };
      const beltSpec = makeBeltSpec(cachedLastBeltSpec);
      const beltRes = buildBeltPattern(beltSpec);
      tiledInfo = buildTiledBeltInfo(buildBeltTiledExport(beltSpec).tiled.tiles);
      setOut(
        `LG-1 Belt (${sizeSystem} ${String(sizeValue)}, ${widthMm.toFixed(1)} mm ${stylePreset})`,
        beltRes.patterns,
        `Cut length L = ${beltRes.cutLengthMmL.toFixed(1)} mm (${String(beltRes.holeCount)} holes @ ${beltRes.holePitchMm.toFixed(2)} mm pitch)`,
      );
      if (kernel !== null) {
        const belt3d = buildBuckledLoopBelt3D(kernel, {
          belt: beltSpec,
          ...omitUndef({
            leatherColorId: params.leatherColorId as LeatherColorId | undefined,
            buckleStyle: params.buckleStyle,
            hardwareFinishId: params.hardwareFinishId as BuckleHardwareFinishId | undefined,
          }),
        });
        try {
          preview3D = belt3d.parts.map((part) =>
            packMultiSolidPrototype(
              part.partId,
              kernel!.tessellate(part.shapeId, { linearDeflection: 0.25, angularDeflection: 0.25 }),
              part.colorHex,
              [{ instanceId: part.partId, matrix3x4: part.matrix3x4 }],
              transferables,
              part.roughness,
              part.metalness,
            ),
          );
          title = `${title} · ${belt3d.leatherSwatch.name} · ${belt3d.buckleStyle}`;
        } finally {
          belt3d.releaseAll();
        }
      }
      break;
    }
    case 'wallet': {
      const style = params.walletStyle ?? 'bifold-turned';
      const r = buildWalletPatterns({ style });
      setOut(`LG-2 Wallet (${style})`, r.panels, `${String(r.panels.length)} panels · Mating stitch sync: ${r.allMatingStitchCountsMatched ? '1:1 MATCHED' : 'MISMATCH'}`);
      break;
    }
    case 'watch-strap': {
      const style = params.watchStrapStyle ?? 'dress-standard';
      const r = buildWatchStrapPatterns({ style });
      setOut(`LG-5 Watch Strap (${style})`, r.patterns, `Lug/Buckle taper ${String(r.lugWidthMm)}/${String(r.buckleWidthMm)} mm · ${String(r.holePositionsFromLugFoldMm.length)} sizing holes`);
      break;
    }
    case 'gusset': {
      const constructionKind = params.gussetKind ?? 'exterior-flush';
      const depthMm = params.gussetDepthMm ?? 110;
      const r = buildGussetPattern({
        constructionKind,
        depthMm,
        leatherThicknessMm: 2.0,
        seamAllowanceMm: 4.0,
        parentPoints: [[0, 140], [0, 20], [20, 0], [180, 0], [200, 20], [200, 140]],
        syncStitchSpec: { pitch: { kind: 'pricking-iron', pitchMm: 3.85 }, edgeMarginMm: 3.5, holeStyle: 'french-slant' },
      });
      setOut(`LG-3 Gusset (${constructionKind}, depth ${String(depthMm)} mm)`, [r.pattern], `Length ${r.gussetLengthMm.toFixed(2)} mm · Perimeter mismatch ${r.perimeterMismatchMm.toFixed(4)} mm`);
      break;
    }
    case 'specialty-multi-ply': {
      const sp = params.specialty;
      const mode = sp?.mode ?? 'bombe-strap';
      const [dL, dW, dP] = ({
        'bombe-strap': [120, 20, 2],
        'curved-mandrel-strap': [115, 20, 30],
        'drop-in-bag-liner': [240, 180, 80],
        'quilted-panel': [200, 150, 3],
        'mystery-braid-strap': [300, 30, 3],
      } as const)[mode];
      const primaryParamMm = sp?.primaryParamMm ?? dP;
      const built = buildSpecialtyLeatherConstruction({
        mode,
        primaryLengthMm: sp?.primaryLengthMm ?? dL,
        finishedWidthMm: sp?.finishedWidthMm ?? dW,
        stitchPitchMm: sp?.stitchPitchMm ?? 3.85,
        ...(mode === 'bombe-strap'
          ? { bombe: { profile: sp?.bombeProfile ?? 'trapezoidal', crownHeightMm: primaryParamMm } }
          : mode === 'curved-mandrel-strap'
            ? { curvedMandrel: { innerMandrelRadiusMm: primaryParamMm, bendAngleDeg: 180 } }
            : mode === 'drop-in-bag-liner'
              ? { dropInLiner: { attachmentMode: 'floating-drop-in', gussetDepthMm: primaryParamMm } }
              : mode === 'quilted-panel'
                ? { quilting: { cellWidthMm: 25, foamThicknessMm: primaryParamMm } }
                : { mysteryBraid: { strandCount: (primaryParamMm >= 7 ? 7 : primaryParamMm >= 5 ? 5 : 3) as 3 | 5 | 7, temper: 'veg-tan' } }),
      });
      const specRep = buildSpecialtyCutListReport(built, {
        cutProcess: sp?.cutProcess ?? 'clicker-die',
        tonnageFactorTonsPerInch: sp?.tonnageFactorTonsPerInch,
      });
      const maxAbsDelta = (key: 'widthDeltaMm' | 'lengthDeltaMm') => Math.max(0, ...built.plyMetrics.map((r) => Math.abs(r[key])));
      specialtyReport = {
        mode: built.mode,
        plyCount: built.patterns.length,
        maxWidthDeltaMm: maxAbsDelta('widthDeltaMm'),
        maxLengthDeltaMm: maxAbsDelta('lengthDeltaMm'),
        allMatingSeamsMatched: built.allMatingSeamsMatched,
        ...mapProps(specRep, [
          'totalAreaMm2', 'totalCuttingRuleMm', 'totalCuttingRuleIn', 'tonnageStatus',
          'requiredTonnageTons', 'recommendedPress', 'co2LaserBlocked', 'safeCuttingFallback',
          'blockingErrors', 'recommendedCobraNeedleNm', 'cutListMarkdown',
        ]),
        estimatedThreadLengthM: specRep.estimatedThreadLengthMm / 1000,
      } as LeatherPatternResultPayload['specialtyReport'];
      setOut(
        built.title,
        built.patterns,
        `${String(built.patterns.length)} plies · Rule ${specRep.totalCuttingRuleMm.toFixed(1)} mm · Parity: ${built.allMatingSeamsMatched ? '1:1 MATCHED' : 'CHECK'} · Tonnage: ${specRep.tonnageStatus}`,
      );
      break;
    }
    case 'production-grading-lacing': {
      const prod = buildLeatherProductionForWorker(params.production, params.beltWidthMm);
      productionReport = prod.productionReport;
      setOut(prod.title, prod.patterns, prod.note);
      break;
    }
    case 'forming-mold-seam': {
      const form = buildLeatherFormingForWorker(params.forming, hideProfile.name);
      formingReport = form.formingReport;
      setOut(form.title, form.patterns, form.note);
      break;
    }
    case 'closure-handle-anchor': {
      const clos = buildLeatherClosureForWorker(params.closure, hideProfile.name);
      closureReport = clos.closureReport;
      setOut(clos.title, clos.patterns, clos.note);
      break;
    }
  }

  cachedStudioPatterns = patterns;
  const exportDoc = leatherPatternToExport2DDocument(offsetPatternsForPreview(patterns), {
    name: title,
    precisionProfile: 'leather',
    includeAlignmentNotches: true,
  });
  cachedActive2DDocument = exportDoc;
  cachedActive2DSourceLabel = title;

  const stitchHoleCount = patterns.reduce(
    (sum, p) => sum + p.stitchLines.reduce((s2, sl) => s2 + sl.stitchLine.holes.length, 0),
    0,
  );
  const { widthMm: boundsWidthMm, heightMm: boundsHeightMm } = bboxSpan2D(exportDoc.bounds);
  const strokeWidthMm = clampNum(Math.max(boundsWidthMm, boundsHeightMm) * 0.0022, 0.4, 2.2);

  return {
    payload: {
      kind: params.kind,
      title,
      hideId: hideProfile.id,
      hideName: hideProfile.name,
      patternCount: patterns.length,
      partNames: patterns.map((p) => p.name),
      stitchHoleCount,
      boundsWidthMm,
      boundsHeightMm,
      tiledInfo,
      svgPreview: exportLightburnSvg(exportDoc, 6, strokeWidthMm).content,
      preview3D,
      specialtyReport,
      productionReport,
      formingReport,
      closureReport,
      notes,
    },
    transferables,
  };
}

function buildNestingPreviewSvg(
  sheet: NestingSheetSpec,
  nesting: NestingResult,
): string {
  const { minX, maxX, minY, maxY } = polyBounds2D(sheet.boundaryPolygon);
  const pad = 16;
  const vbX = minX - pad;
  const vbY = minY - pad;
  const vbW = Math.max(10, maxX - minX + pad * 2);
  const vbH = Math.max(10, maxY - minY + pad * 2);
  const toPoints = (poly: readonly Point2D[]): string =>
    poly.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

  const partsSvg = nesting.placements
    .filter((pl) => pl.sheetIndex === 0)
    .map((pl, idx) => {
      const palette = ['#4ea1ff', '#38bdf8', '#60a5fa', '#818cf8', '#34d399', '#fbbf24'];
      const stroke = palette[idx % palette.length]!;
      return `<polygon points="${toPoints(pl.placedCutContour)}" fill="${stroke}" fill-opacity="0.22" stroke="${stroke}" stroke-width="1.6"/>`;
    })
    .join('');

  const scarsSvg = sheet.defectZones
    .map(
      (z) =>
        `<polygon points="${toPoints(z.polygon)}" fill="#f87171" fill-opacity="0.30" stroke="#f87171" stroke-width="1.5" stroke-dasharray="6 4"/>`,
    )
    .join('');

  // Grain direction arrow along +X near top-left of hide
  const arrowY = minY + 18;
  const arrowX0 = minX + 24;
  const arrowX1 = Math.min(maxX - 24, arrowX0 + 110);
  const grainArrow = `<g stroke="#fde08a" fill="#fde08a" stroke-width="2">
    <line x1="${arrowX0.toFixed(1)}" y1="${arrowY.toFixed(1)}" x2="${arrowX1.toFixed(1)}" y2="${arrowY.toFixed(1)}"/>
    <polygon points="${arrowX1.toFixed(1)},${arrowY.toFixed(1)} ${(arrowX1 - 10).toFixed(1)},${(arrowY - 5).toFixed(1)} ${(arrowX1 - 10).toFixed(1)},${(arrowY + 5).toFixed(1)}"/>
    <text x="${(arrowX1 + 8).toFixed(1)}" y="${(arrowY + 4).toFixed(1)}" font-size="14" stroke="none" font-family="sans-serif">GRAIN (+X)</text>
  </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}" width="100%" height="100%">
    <polygon points="${toPoints(sheet.boundaryPolygon)}" fill="#261f1a" stroke="#a67c52" stroke-width="2.2"/>
    ${scarsSvg}
    ${partsSvg}
    ${grainArrow}
  </svg>`;
}

function handleRunLeatherNesting(params: LeatherNestingRequestParams): LeatherNestingResultPayload {
  const hideProfile = getHideMaterialById(params.hideId) ?? OWNER_HIDE_LIBRARY[0]!;

  // Ensure we have patterns ready (default to LG-2 wallet if user clicks Nest directly)
  if (cachedStudioPatterns.length === 0) {
    const fallback = buildWalletPatterns({ style: 'bifold-turned' });
    cachedStudioPatterns = fallback.panels;
  }

  // Clamp sheet dimensions to valid positive ranges and auto-expand if needed for long belts
  let sheetW = Math.max(250, params.sheetWidthMm);
  let sheetH = Math.max(200, params.sheetHeightMm);
  for (const p of cachedStudioPatterns) {
    const b = polyBounds2D(p.cutContour);
    const w = b.maxX - b.minX;
    const h = b.maxY - b.minY;
    if (w + 60 > sheetW) sheetW = Math.ceil((w + 80) / 50) * 50;
    if (h + 60 > sheetH) sheetH = Math.ceil((h + 80) / 50) * 50;
  }

  // Natural irregular hide silhouette polygon inside [0..sheetW] x [0..sheetH]
  const scPts = (pts: readonly (readonly [number, number])[]): Point2D[] =>
    pts.map(([fx, fy]) => [sheetW * fx, sheetH * fy]);
  const boundaryPolygon: readonly Point2D[] = [
    [18, 12],
    [sheetW * 0.45, 0],
    [sheetW - 14, 14],
    [sheetW, sheetH * 0.48],
    [sheetW - 18, sheetH - 12],
    [sheetW * 0.55, sheetH],
    [12, sheetH - 16],
    [0, sheetH * 0.52],
  ];

  const defectZones: readonly HideDefectZone[] = params.includeScars
    ? [
        { id: 'scar-brand-1', label: 'Shoulder Brand Scar', polygon: scPts([[0.62, 0.16], [0.72, 0.16], [0.74, 0.28], [0.6, 0.27]]) },
        { id: 'scar-nick-2', label: 'Belly Defect Zone', polygon: scPts([[0.22, 0.74], [0.34, 0.73], [0.33, 0.85], [0.21, 0.84]]) },
      ]
    : [];

  const sheet: NestingSheetSpec = {
    id: `hide-sheet-${hideProfile.id}`,
    name: `${hideProfile.name} Hide`,
    kind: 'irregular-hide',
    boundaryPolygon,
    defectZones,
    borderMarginMm: 8,
    partSpacingMm: Math.max(1, params.partSpacingMm),
    laserKerfMm: 0.14,
    hideGrainAngleRad: 0,
    randomSeed: params.randomSeed,
    maxIterations: 40,
    timeBudgetMs: 1200,
  };

  const qty = clampNum(Math.floor(params.quantityMultiplier), 1, 4);
  const nestInputs: NestablePartInput[] = cachedStudioPatterns.map((pattern) => ({
    patternId: pattern.id,
    pattern,
    quantity: qty,
    grainLock: params.grainLock,
    angleStepDeg: 15,
    allowMirror: false,
  }));

  const nesting = nestLeatherPatterns(sheet, nestInputs);
  const maxGrainErrorDeg = nesting.placements.reduce(
    (mx, pl) => Math.max(mx, computeGrainAlignmentErrorDeg(pl.effectiveGrainAngleRad, sheet.hideGrainAngleRad, params.grainLock)),
    0,
  );

  // Update cachedActive2DDocument so Tier-1 Export can immediately export the nested sheet!
  const cutContours: Contour2D[] = nesting.placements
    .filter((pl) => pl.sheetIndex === 0)
    .map((pl, idx) => polygonToContour2D(`${pl.patternId}-nest-${String(idx)}`, pl.placedCutContour, 'outer', 0));
  const constrContours: Contour2D[] = [
    polygonToContour2D('hide-boundary', sheet.boundaryPolygon, 'outer', 0),
    ...sheet.defectZones.map((z) => polygonToContour2D(`defect-${z.id}`, z.polygon, 'outer', 0)),
  ];
  const layers: Layer2D[] = [
    { name: 'CUT', operation: 'cut', contours: cutContours },
    { name: 'CONSTRUCTION', operation: 'construction', contours: constrContours },
  ];
  cachedActive2DDocument = {
    name: `nested-${hideProfile.id}`,
    precisionProfile: 'leather',
    units: 'mm',
    bounds: computeDocumentBounds(layers, 0.05),
    layers,
    sourceFeatureIds: ['leather-nesting'],
  };
  cachedActive2DSourceLabel = `Nested Hide (${hideProfile.name}, ${String(nesting.placements.length)} parts)`;

  return {
    hideId: hideProfile.id,
    hideName: hideProfile.name,
    placedCount: nesting.placements.length,
    unplacedCount: nesting.unplacedPatternIds.length,
    utilizationPct: nesting.materialUtilization * 100,
    bboxUtilizationPct: nesting.boundingBoxUtilization * 100,
    maxGrainErrorDeg,
    scarZoneCount: defectZones.length,
    svgPreview: buildNestingPreviewSvg(sheet, nesting),
    ...mapProps(nesting, ['sheetsUsed', 'verifiedNonOverlapping', 'verifiedWithinUsableBounds', 'elapsedMs', 'warnings']),
  } as LeatherNestingResultPayload;
}

function getOrCreateActive2DDocument(): { readonly doc: Export2DDocument; readonly label: string } {
  if (cachedActive2DDocument !== null) {
    return { doc: cachedActive2DDocument, label: cachedActive2DSourceLabel };
  }
  const wallet = buildWalletPatterns({ style: 'bifold-turned' });
  const shifted = offsetPatternsForPreview(wallet.panels);
  const doc = leatherPatternToExport2DDocument(shifted, {
    name: 'default-wallet-bifold',
    precisionProfile: 'leather',
  });
  cachedActive2DDocument = doc;
  cachedActive2DSourceLabel = 'Default Bifold Wallet (LG-2)';
  return { doc, label: cachedActive2DSourceLabel };
}

function handleExportTier12D(params: Tier1Export2DRequestParams): Tier1Export2DResultPayload {
  const { doc, label } = getOrCreateActive2DDocument();
  const baseName = slugifyName(doc.name, 'sjcad-pattern');
  const formatDiags = (ds: readonly { readonly code: string; readonly message: string }[]): string[] =>
    ds.map((d) => `${d.code}: ${d.message}`);
  const resolveKerfOpt = () => {
    const kerfWidthMm = DEFAULT_KERF_PRESETS.find((k) => k.id === params.kerfPresetId)?.kerfWidthMm ?? 0;
    return kerfWidthMm > 0 ? { kerf: { kerfWidthMm, joinMode: 'round' as const } } : {};
  };

  const activeMoldComp = getSessionActiveMoldComp();
  const compOpt =
    params.compensation !== undefined
      ? { compensation: mergeActiveMoldComp(params.compensation, activeMoldComp) }
      : {};
  const mk2d = (
    format: Tier1Export2DResultPayload['format'],
    filename: string,
    mimeType: string,
    payloadText: string,
    contourCount: number,
    diags: readonly { readonly code: string; readonly message: string }[],
    extra?: Partial<Tier1Export2DResultPayload>,
  ): Tier1Export2DResultPayload => ({
    format,
    filename,
    mimeType,
    payloadText,
    bytes: payloadText.length,
    sourceLabel: label,
    contourCount,
    warnings: formatDiags(diags),
    ...extra,
  });

  switch (params.format) {
    case 'svg': {
      const svgRes = exportToSvg(doc, {
        palette: params.svgPalette ?? 'lightburn-default',
        ...resolveKerfOpt(),
        ...compOpt,
      });
      return mk2d('svg', `${baseName}.svg`, svgRes.mimeType, svgRes.content, svgRes.stats.contourCount, svgRes.diagnostics);
    }

    case 'dxf': {
      const version = params.dxfVersion ?? 'AC1015';
      const dxfRes = exportToDxf(doc, { version, ...resolveKerfOpt(), ...compOpt });
      return mk2d('dxf', `${baseName}-${version.toLowerCase()}.dxf`, dxfRes.mimeType, dxfRes.content, dxfRes.stats.contourCount, dxfRes.diagnostics, {
        dxfAudit: auditDxf(dxfRes.content),
      });
    }

    case 'clicker-die': {
      const dieRes = exportClickerDie(doc, {
        dxfVersion: params.dxfVersion ?? 'AC1009',
        presses: DEFAULT_CLICKER_PRESSES,
        ...(isPositiveFinite(params.tonnageFactorTonsPerInch)
          ? { tonnageFactorTonsPerInch: params.tonnageFactorTonsPerInch }
          : {}),
      });
      return mk2d(
        'clicker-die',
        `${baseName}-clicker-die.dxf`,
        'application/dxf',
        dieRes.dxf?.content ?? '',
        dieRes.report.closedContourCount,
        dieRes.diagnostics,
        { clickerDieReport: dieRes.report },
      );
    }

    case 'tiled-belt': {
      const tiledBelt = buildBeltTiledExport(makeBeltSpec(cachedLastBeltSpec));
      const firstTile = tiledBelt.tiled.tiles[0];
      const svgFirst = exportToSvg(firstTile !== undefined ? firstTile.tileDocument : tiledBelt.document, {
        palette: params.svgPalette ?? 'lightburn-default',
      });
      return mk2d(
        'tiled-belt',
        `belt-tiled-${String(tiledBelt.tiled.tiles.length)}tiles-tile1.svg`,
        'image/svg+xml',
        svgFirst.content,
        svgFirst.stats.contourCount,
        tiledBelt.tiled.diagnostics,
        {
          sourceLabel: `Tiled Belt (${cachedLastBeltSpec.sizeSystem} ${String(cachedLastBeltSpec.sizeValue)}, ${String(cachedLastBeltSpec.widthMm)} mm)`,
          tiledSummary: buildTiledBeltInfo(tiledBelt.tiled.tiles),
        },
      );
    }

    case 'hpgl': {
      const knifeMode = params.hpglKnifeMode ?? 'drag';
      const bladeOffsetMm = isPositiveFinite(params.hpglBladeOffsetMm) ? params.hpglBladeOffsetMm : 0.5;
      const knifeCompensation =
        knifeMode === 'drag'
          ? { mode: 'drag' as const, bladeOffsetMm }
          : knifeMode === 'tangential'
            ? { mode: 'tangential' as const }
            : undefined;
      const hpglRes = exportToHpgl(doc, {
        unitsPerMm: 40,
        toolSlotMap: DEFAULT_HPGL_TOOL_SLOTS,
        ...(knifeCompensation !== undefined ? { knifeCompensation } : {}),
      });
      const parsed = parseHpgl(hpglRes.content, { unitsPerMm: 40 });
      return mk2d(
        'hpgl',
        `${baseName}-${knifeMode}.plt`,
        hpglRes.mimeType,
        hpglRes.content,
        hpglRes.stats.contourCount,
        hpglRes.diagnostics,
        {
          hpglSummary: {
            unitsPerMm: 40,
            penCount: parsed.penNumbersUsed.length,
            strokeCount: parsed.strokes.length,
            backPlotErrors: parsed.errors.length,
            warningCodes: Array.from(new Set(hpglRes.diagnostics.map((d) => d.code))),
          },
        },
      );
    }
  }
}

function handleValidateClickerDieBatch(
  params: ClickerDieBatchRequestParams,
): ClickerDieBatchResultPayload {
  const patterns =
    cachedStudioPatterns.length > 0
      ? cachedStudioPatterns
      : buildWalletPatterns({ style: 'bifold-turned' }).panels;
  const docs: Export2DDocument[] = patterns.map((p) =>
    leatherPatternToExport2DDocument([p], {
      name: p.name,
      precisionProfile: 'leather',
    }),
  );

  const hasBed = isPositiveFinite(params.pressBedWidthMm) && isPositiveFinite(params.pressBedHeightMm);
  const presses: readonly ClickerPressSpec[] = hasBed
    ? DEFAULT_CLICKER_PRESSES.map((press) => ({
        ...press,
        bedWidthMm: params.pressBedWidthMm!,
        bedHeightMm: params.pressBedHeightMm!,
      }))
    : DEFAULT_CLICKER_PRESSES;

  const report = validateClickerDieBatch(docs, {
    presses,
    ...(isPositiveFinite(params.tonnageFactorTonsPerInch)
      ? { tonnageFactorTonsPerInch: params.tonnageFactorTonsPerInch }
      : {}),
  });

  return {
    report,
    sourceLabels: docs.map((d) => d.name),
  };
}

function buildPresetNurbsSurfaceShape(
  k: BRepKernel,
  preset: NurbsPreviewPreset,
): {
  readonly shapeId: ShapeId;
  readonly title: string;
  readonly notes: string;
  readonly nurbsSpec?: NurbsSurfaceSpec | undefined;
} {
  const temps: ShapeId[] = [];
  let resultId: ShapeId | undefined;
  const makeRailWire = (pts: readonly Vec3[]): ShapeId => {
    const edgeId = k.createNurbsEdgeShape(interpolateNurbsCurve3D(pts));
    const wireId = k.createWireFromEdgesShape([edgeId]);
    temps.push(edgeId, wireId);
    return wireId;
  };
  try {
    if (preset === 'ruled') {
      const wA = makeRailWire([
        [0, 0, 48],
        [15, 6, 54],
        [32, 0, 50],
      ]);
      const wB = makeRailWire([
        [0, 28, 52],
        [15, 22, 62],
        [32, 28, 56],
      ]);
      resultId = createRuledSurface(k, wA, wB);
      return {
        shapeId: resultId,
        title: 'NURBS Ruled Patch (M4.1)',
        notes: 'Exact ruled B-Rep surface between two 3D cubic B-spline rails',
      };
    }

    if (preset === 'lofted') {
      const sections: readonly (readonly Vec3[])[] = [
        [
          [-4, 0, 46],
          [12, -3, 52],
          [28, 0, 46],
        ],
        [
          [-4, 15, 50],
          [12, 15, 64],
          [28, 15, 52],
        ],
        [
          [-4, 30, 48],
          [12, 33, 56],
          [28, 30, 48],
        ],
      ];
      const sectionIds = sections.map(makeRailWire);
      resultId = createLoftedSurface(k, sectionIds, { isSolid: false, ruled: false });
      return {
        shapeId: resultId,
        title: 'NURBS Lofted Surface (M4.1)',
        notes: 'Smooth 3-section freeform NURBS loft',
      };
    }

    // Gordon NetworkSrf (`createNetworkSurface`) over a symmetric 3x3 doubly-curved grid with arched boundaries
    const evalPatch = (u: number, v: number): Vec3 => {
      const x = -6 + u * 38;
      const y = -4 + v * 38;
      const archU = 6 * Math.sin(Math.PI * u);
      const archV = 4 * Math.sin(Math.PI * v);
      const hump = 8 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      const z = 46 + archU + archV + hump;
      return [x, y, z];
    };
    const uvVals = [0, 0.5, 1];
    const sampleT = [0, 0.25, 0.5, 0.75, 1];
    const uCurves: NurbsCurveSpec[] = uvVals.map((v) =>
      interpolateNurbsCurve3D(sampleT.map((u) => evalPatch(u, v))),
    );
    const vCurves: NurbsCurveSpec[] = uvVals.map((u) =>
      interpolateNurbsCurve3D(sampleT.map((v) => evalPatch(u, v))),
    );
    const net = createNetworkSurface(k, uCurves, vCurves, {
      uParams: uvVals,
      vParams: uvVals,
      compatibilityToleranceMm: 0.05,
    });
    resultId = net.shapeId;
    return {
      shapeId: resultId,
      title: 'NURBS Gordon NetworkSrf (M4.1)',
      notes: `3×3 curve network (max gap ${net.maxNetworkGapMm.toFixed(5)} mm)`,
      nurbsSpec: net.nurbs,
    };
  } finally {
    releaseShapesBestEffort(k, temps, resultId);
  }
}

function handlePreviewNurbsSurface(
  preset: NurbsPreviewPreset,
): { readonly payload: NurbsPreviewResultPayload; readonly transferables: Transferable[] } {
  const k = requireKernel();
  return withTempShapes(k, (track) => {
    const built = buildPresetNurbsSurfaceShape(k, preset);
    track(built.shapeId);
    const mesh = k.tessellate(built.shapeId, {
      linearDeflection: 0.12,
      angularDeflection: 0.18,
    });
    const packed = packTessellatedMeshPayload(mesh);
    return {
      payload: {
        preset,
        title: built.title,
        notes: built.notes,
        vertexCount: packed.vertexCount,
        triangleCount: packed.triangleCount,
        positions: packed.positions,
        normals: packed.normals,
        indices: packed.indices,
        boundingBox: k.getBoundingBox(built.shapeId),
      },
      transferables: packed.transferables,
    };
  });
}

function handleRunSurfaceAnalysis(
  params: SurfaceAnalysisRequestParams,
): { readonly payload: SurfaceAnalysisResultPayload; readonly transferables: Transferable[] } {
  const k = requireKernel();

  const analyzeShape = (
    shapeId: ShapeId,
    sourceLabel: string,
    bbox: BoundingBox,
    nurbsSpec?: NurbsSurfaceSpec,
  ): { readonly payload: SurfaceAnalysisResultPayload; readonly transferables: Transferable[] } =>
    withTempShapes(k, (track) => {
      const mesh = k.tessellateWithFaces(shapeId, { linearDeflection: 0.15, angularDeflection: 0.2 });
      const { positions, normals, indices } = packTessellatedMeshPayload(mesh);
      const meshReply = (
        mode: SurfaceAnalysisResultPayload['mode'],
        sampleCount: number,
        summary: string,
        colors: Float32Array,
        extra: Partial<SurfaceAnalysisResultPayload> = {},
        extraBuffers: Transferable[] = [],
      ) => ({
        payload: {
          mode,
          sourceLabel,
          sampleCount,
          summary,
          positions,
          normals,
          indices,
          colors,
          boundingBox: bbox,
          ...extra,
        },
        transferables: [positions.buffer, normals.buffer, indices.buffer, colors.buffer, ...extraBuffers],
      });

      switch (params.mode) {
        case 'zebra': {
          const stripeCount = Math.max(2, params.stripeCount ?? 12);
          const zebra = computeZebraAnalysisOnMesh(mesh, {
            viewDirection: [0.577, -0.577, 0.577],
            stripeAxis: params.stripeAxis ?? [0, 1, 0],
            stripeCount,
          });
          const colors = fillRgbArray(mesh.vertexCount, (i) => zebraIntensityToRgb(zebra.stripeValues[i] ?? 0));
          return meshReply(
            'zebra',
            zebra.sampleCount,
            `Zebra (${sourceLabel}): ${String(stripeCount)} stripes across ${String(zebra.sampleCount)} vertices`,
            colors,
          );
        }

        case 'curvature': {
          const channel = params.curvatureChannel ?? 'gaussian';
          const curv =
            nurbsSpec !== undefined
              ? computeNurbsCurvatureMap(nurbsSpec, { uSamples: 13, vSamples: 13 })
              : computeCurvatureMap(k, shapeId, { faceIndex: 0, uSamples: 11, vSamples: 11 });
          const chKey = ({ gaussian: 'gaussianCurvature', mean: 'meanCurvature', kMin: 'minCurvature', kMax: 'maxCurvature' } as const)[channel];
          const vals = curv.samples.map((s) => s[chKey]);
          const minVal = Math.min(...vals);
          const maxVal = Math.max(...vals);
          const maxAbs = Math.max(Math.abs(minVal), Math.abs(maxVal), 1e-4);
          const samplePoints = packVec3Array(curv.samples.map((s) => s.point));
          const samplePointColors = fillRgbArray(vals.length, (i) => divergingScalarToRgb(vals[i]!, maxAbs));
          const colors = fillRgbArray(mesh.vertexCount, (vi) => {
            const o = vi * 3;
            const [px, py, pz] = [positions[o]!, positions[o + 1]!, positions[o + 2]!];
            let bestIdx = 0;
            let bestD2 = Infinity;
            for (let si = 0; si < curv.samples.length; si += 1) {
              const sp = curv.samples[si]!.point;
              const d2 = (px - sp[0]) ** 2 + (py - sp[1]) ** 2 + (pz - sp[2]) ** 2;
              if (d2 < bestD2) {
                bestD2 = d2;
                bestIdx = si;
              }
            }
            const c = bestIdx * 3;
            return [samplePointColors[c]!, samplePointColors[c + 1]!, samplePointColors[c + 2]!];
          });

          return meshReply(
            'curvature',
            curv.sampleCount,
            `Curvature ${channel} (${sourceLabel}): [${minVal.toFixed(5)}, ${maxVal.toFixed(5)}] (${String(curv.sampleCount)} pts)`,
            colors,
            { samplePoints, samplePointColors },
            [samplePoints.buffer, samplePointColors.buffer],
          );
        }

        case 'comb': {
          const scale = Math.max(1, params.combScale ?? 24);
          const edges = k.getEdgeDescriptors(shapeId);
          if (edges.length === 0) {
            throw new Error('Selected shape has no edges for 3D curvature comb analysis.');
          }
          const bestEdge =
            [...edges]
              .filter((e) => !e.isSeam)
              .sort((a, b) => (b.curveKind !== 'line' ? 1 : 0) - (a.curveKind !== 'line' ? 1 : 0) || b.length - a.length)[0] ??
            edges[0]!;
          const comb = computeEdgeCurvatureComb(k, shapeId, bestEdge.edgeIndex, { sampleCount: 36, scale });
          const combQuillSegments = new Float32Array(comb.samples.length * 6);
          const combEnvelopePoints = new Float32Array(comb.samples.length * 3);
          for (let i = 0; i < comb.samples.length; i += 1) {
            const s = comb.samples[i]!;
            combQuillSegments.set(s.point, i * 6);
            combQuillSegments.set(s.combTip, i * 6 + 3);
            combEnvelopePoints.set(s.combTip, i * 3);
          }
          return {
            payload: {
              mode: 'comb',
              sourceLabel,
              sampleCount: comb.sampleCount,
              summary: `3D Comb (${sourceLabel}, edge #${String(bestEdge.edgeIndex)}): κ ∈ [${comb.minCurvature.toFixed(4)}, ${comb.maxCurvature.toFixed(4)}] mm⁻¹ (scale ${String(scale)})`,
              combQuillSegments,
              combEnvelopePoints,
              boundingBox: bbox,
            },
            transferables: [combQuillSegments.buffer, combEnvelopePoints.buffer],
          };
        }

        case 'draft': {
          const pullDirection: Vec3 = params.pullDirection ?? [0, 0, 1];
          const minDraftAngleDeg = Math.max(0, params.minDraftAngleDeg ?? 2);
          const minDraftAngleRad = (minDraftAngleDeg * Math.PI) / 180;
          const draft = computeDraftAngleMap(k, shapeId, { pullDirection, minDraftAngleRad, samplesPerAxis: 4 });
          const faceClassByIndex = new Map(draft.faceSummaries.map((f) => [f.faceIndex, f.classification]));
          const colors = new Float32Array(mesh.vertexCount * 3);

          if (mesh.faceGroups.length >= 3) {
            for (let g = 0; g + 2 < mesh.faceGroups.length; g += 3) {
              const triStart = mesh.faceGroups[g]!;
              const triCount = mesh.faceGroups[g + 1]!;
              const rgb = draftZoneToRgb(faceClassByIndex.get(mesh.faceGroups[g + 2]!) ?? 'neutral');
              for (let t = triStart; t < triStart + triCount; t += 1) {
                for (let kIdx = 0; kIdx < 3; kIdx += 1) {
                  colors.set(rgb, indices[t * 3 + kIdx]! * 3);
                }
              }
            }
          } else {
            const lenPull = Math.hypot(pullDirection[0], pullDirection[1], pullDirection[2]) || 1;
            const px = pullDirection[0] / lenPull;
            const py = pullDirection[1] / lenPull;
            const pz = pullDirection[2] / lenPull;
            for (let vi = 0; vi < mesh.vertexCount; vi += 1) {
              const dot = clampNum(
                normals[vi * 3]! * px + normals[vi * 3 + 1]! * py + normals[vi * 3 + 2]! * pz,
                -1,
                1,
              );
              const ang = Math.asin(dot);
              colors.set(
                draftZoneToRgb(ang < -1e-4 ? 'undercut' : ang >= minDraftAngleRad - 1e-4 ? 'positive' : 'neutral'),
                vi * 3,
              );
            }
          }

          const undercutPoints = packVec3Array(draft.undercutSampleIndices.map((idx) => draft.samples[idx]!.point));
          const worstUndercutDeg =
            draft.worstUndercutAngleRad !== null ? (draft.worstUndercutAngleRad * 180) / Math.PI : null;
          const { positiveCount, neutralCount, undercutCount, hasUndercut } = draft;
          const undercutFaceCount = draft.undercutFaceIndices.length;
          return meshReply(
            'draft',
            draft.sampleCount,
            `OR-03 Draft (${sourceLabel}, min ${minDraftAngleDeg.toFixed(1)}°): ${String(positiveCount)} pos · ${String(neutralCount)} neutral · ${String(undercutCount)} undercut (${String(undercutFaceCount)} faces)${worstUndercutDeg !== null ? ` · worst ${worstUndercutDeg.toFixed(1)}°` : ''}`,
            colors,
            {
              pullDirection: draft.pullDirection,
              undercutPoints,
              draftStats: { positiveCount, neutralCount, undercutCount, undercutFaceCount, hasUndercut, worstUndercutDeg },
            },
            [undercutPoints.buffer],
          );
        }

        case 'deviation': {
          const refId = track(
            params.nurbsPreset !== undefined
              ? offsetSurface(k, shapeId, 1.25)
              : k.transformShape(shapeId, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1.25]).shapeId,
          );
          const dev = computeSurfaceToSurfaceDeviation(k, shapeId, refId, {
            sourceFaceIndex: 0,
            targetFaceIndex: 0,
            uSamples: 8,
            vSamples: 8,
          });
          const { minMm, maxMm, meanMm, rmsMm } = dev;
          const maxAbs = Math.max(Math.abs(dev.signedMinMm), Math.abs(dev.signedMaxMm), maxMm, 1e-4);
          const samplePoints = packVec3Array(dev.samples.map((s) => s.sourcePoint));
          const samplePointColors = fillRgbArray(dev.samples.length, (i) =>
            divergingScalarToRgb(dev.samples[i]!.signedDistanceMm, maxAbs),
          );
          const meanRgb = divergingScalarToRgb(meanMm, maxAbs);
          return meshReply(
            'deviation',
            dev.sampleCount,
            `Deviation (${sourceLabel}): min ${minMm.toFixed(3)} · max ${maxMm.toFixed(3)} · RMS ${rmsMm.toFixed(3)} mm (${String(dev.sampleCount)} pts)`,
            fillRgbArray(mesh.vertexCount, () => meanRgb),
            { samplePoints, samplePointColors, deviationStats: { minMm, maxMm, meanMm, rmsMm } },
            [samplePoints.buffer, samplePointColors.buffer],
          );
        }
        default: {
          const exhaustive: never = params.mode;
          throw new Error(`Unsupported surface analysis mode: ${String(exhaustive)}`);
        }
      }
    });

  if (params.nurbsPreset !== undefined) {
    const preset = params.nurbsPreset;
    return withTempShapes(k, (track) => {
      const built = buildPresetNurbsSurfaceShape(k, preset);
      track(built.shapeId);
      return analyzeShape(built.shapeId, built.title, k.getBoundingBox(built.shapeId), built.nurbsSpec);
    });
  }

  requireSession();
  const result = withActiveDocumentSolidShape(
    (target) => analyzeShape(target.shapeId, target.title, target.bbox),
    { featureId: params.featureId },
  );
  if (result === null) {
    throw new Error('No visible solid body available for surface analysis.');
  }
  return result;
}

function handleBuildInstancedPreview(
  totalInstancesRequested: number,
): { readonly payload: InstancedPreviewResultPayload; readonly transferables: Transferable[] } {
  const k = requireKernel();
  const totalInstances = clampNum(Math.floor(totalInstancesRequested), 5, 500);
  const transferables: Transferable[] = [];

  return withTempShapes(k, (track) => {
    // 5 real OCCT-tessellated mechanical prototypes (P-13 = 0 leaks in finally)
    const protoSpecs: readonly {
      readonly partId: string;
      readonly colorHex: string;
      readonly build: () => ShapeId;
    }[] = [
      {
        partId: 'housing-block',
        colorHex: '#6b9be2',
        build: () => k.createBox({ width: 9, depth: 9, height: 6, origin: [-4.5, -4.5, -3] }),
      },
      {
        partId: 'precision-bushing',
        colorHex: '#38bdf8',
        build: () => k.createCylinder({ radius: 4.2, height: 8, origin: [0, 0, -4] }),
      },
      {
        partId: 'bearing-ball',
        colorHex: '#94a3b8',
        build: () => k.createSphere({ radius: 4.0, origin: [0, 0, 0] }),
      },
      {
        partId: 'taper-pin',
        colorHex: '#f59e0b',
        build: () =>
          k.createCone({ bottomRadius: 4.2, topRadius: 2.0, height: 8, origin: [0, 0, -4] }),
      },
      {
        partId: 'retainer-ring',
        colorHex: '#34d399',
        build: () => k.createTorus({ majorRadius: 3.6, minorRadius: 1.2, origin: [0, 0, 0] }),
      },
    ];

    const prototypes: InstancedPreviewPrototypePayload[] = [];
    const perProto = Math.floor(totalInstances / protoSpecs.length);
    const nx = 10;
    const ny = 10;
    const spacing = 14;
    let globalIdx = 0;
    let totalTriangles = 0;

    for (let pi = 0; pi < protoSpecs.length; pi += 1) {
      const spec = protoSpecs[pi]!;
      const shapeId = track(spec.build());
      const count = pi === protoSpecs.length - 1 ? totalInstances - globalIdx : perProto;
      const instances: { readonly instanceId: string; readonly matrix3x4: AffineMatrix3x4 }[] = [];

      for (let i = 0; i < count; i += 1) {
        const ix = globalIdx % nx;
        const iy = Math.floor(globalIdx / nx) % ny;
        const iz = Math.floor(globalIdx / (nx * ny));
        instances.push({
          instanceId: `${spec.partId}-${String(globalIdx)}`,
          matrix3x4: makeZAffine(
            (ix * 0.17 + iy * 0.23) % (Math.PI * 2),
            (ix - (nx - 1) * 0.5) * spacing,
            (iy - (ny - 1) * 0.5) * spacing,
            (iz - 2) * spacing,
          ),
        });
        globalIdx += 1;
      }

      const proto = packMultiSolidPrototype(
        spec.partId,
        k.tessellate(shapeId, { linearDeflection: 0.12, angularDeflection: 0.22 }),
        spec.colorHex,
        instances,
        transferables,
      );
      totalTriangles += proto.mesh.triangleCount * count;
      prototypes.push(proto);
    }

    return {
      payload: {
        prototypes,
        totalInstances: globalIdx,
        totalTriangles,
      },
      transferables,
    };
  });
}

function buildAssemblyPresetDocAndShapes(
  k: BRepKernel,
  presetId: AssemblyPresetId,
): { readonly doc: AssemblyDocument; readonly prototypeShapes: Map<string, ShapeId> } {
  const presets = requireWorkerPresets().assemblyPresets;
  const preset = presetId === 'gearbox-subassembly' ? presets.gearbox : presets.voron;
  const shapes = new Map<string, ShapeId>();
  for (const [id, kind, args] of preset.primitives) {
    shapes.set(
      id,
      kind === 'box'
        ? k.createBox({ width: args[0]!, depth: args[1]!, height: args[2]!, origin: [args[3]!, args[4]!, args[5]!] })
        : kind === 'cyl'
          ? k.createCylinder({ radius: args[0]!, height: args[1]!, origin: [args[2]!, args[3]!, args[4]!] })
          : k.createTorus({ majorRadius: args[0]!, minorRadius: args[1]!, origin: [args[2]!, args[3]!, args[4]!] }),
    );
  }
  const parts: Record<string, PartDefinition> = Object.fromEntries(
    preset.parts.map(([id, name, partNumber, matKey]) => [
      id,
      { id, name, partNumber, material: presets.materials[matKey]! },
    ]),
  );
  const assemblies: Record<string, AssemblyNode> = Object.fromEntries(
    preset.assemblies.map(([id, name, children]) => [
      id,
      {
        id,
        name,
        children: children.map(([cid, cname, targetKind, targetId, tx, ty, tz, rz, grounded]): ComponentInstance => ({
          id: cid,
          name: cname,
          targetKind,
          targetId,
          transform: createSE3(rz === 0 ? identityMat3() : expSO3([0, 0, rz]), [tx, ty, tz]),
          grounded,
          suppressed: false,
          visible: true,
        })),
      },
    ]),
  );
  const doc: AssemblyDocument = {
    id: preset.id,
    name: preset.name,
    precisionProfile: 'machining',
    rootAssemblyId: 'asm-root',
    parts,
    assemblies,
  };
  validateAssemblyDocument(doc);
  return { doc, prototypeShapes: shapes };
}

function buildAssemblyTreePayload(
  doc: AssemblyDocument,
  assemblyId: string,
  prefixPath: string,
): readonly AssemblyTreeNodePayload[] {
  const node = doc.assemblies[assemblyId];
  if (node === undefined) return [];
  return node.children.map((child) => {
    const pathKey = prefixPath.length > 0 ? `${prefixPath}/${child.id}` : child.id;
    const partDef = child.targetKind === 'part' ? doc.parts[child.targetId] : undefined;
    return {
      pathKey,
      instanceId: child.id,
      parentAssemblyId: assemblyId,
      name: child.name,
      targetKind: child.targetKind,
      targetId: child.targetId,
      ...(partDef !== undefined ? { materialName: partDef.material.name } : {}),
      ...(partDef !== undefined ? { colorHex: srgbToHex(child.colorOverrideSrgb ?? partDef.material.colorSrgb) } : {}),
      visible: child.visible,
      suppressed: child.suppressed,
      grounded: child.grounded,
      children:
        child.targetKind === 'subassembly'
          ? buildAssemblyTreePayload(doc, child.targetId, pathKey)
          : [],
    };
  });
}

function buildAssemblySceneResponse(
  asm: ActiveAssemblySession,
): { readonly payload: AssemblyScenePayload; readonly transferables: Transferable[] } {
  const visibleLeaves = flattenAssemblyInstances(asm.doc, {
    includeSuppressed: false,
    includeHidden: false,
  });
  const byPart = new Map<string, { instanceId: string; matrix3x4: AffineMatrix3x4; colorHex?: string }[]>();
  for (const leaf of visibleLeaves) {
    let list = byPart.get(leaf.partDefinitionId);
    if (list === undefined) {
      list = [];
      byPart.set(leaf.partDefinitionId, list);
    }
    list.push({
      instanceId: leaf.pathKey,
      matrix3x4: leaf.worldMatrix3x4,
      ...(leaf.colorSrgb !== undefined ? { colorHex: srgbToHex(leaf.colorSrgb) } : {}),
    });
  }

  const transferables: Transferable[] = [];
  const prototypes: InstancedPreviewPrototypePayload[] = [];
  let totalTriangles = 0;

  for (const [partId, instances] of byPart.entries()) {
    const cachedMesh = asm.prototypeMeshes.get(partId);
    if (cachedMesh === undefined || instances.length === 0) continue;
    const proto = packMultiSolidPrototype(
      partId,
      cachedMesh,
      srgbToHex(asm.doc.parts[partId]?.material.colorSrgb),
      instances,
      transferables,
    );
    totalTriangles += proto.mesh.triangleCount * instances.length;
    prototypes.push(proto);
  }

  const bom = extractAssemblyBom(asm.doc, asm.partBomMetrics, {
    includeSuppressed: false,
    includeHidden: true,
  });
  const mass = computeAssemblyMassProperties(asm.doc, asm.partMassProps, {
    includeSuppressed: false,
    includeHidden: true,
  });

  const bomRows: AssemblyBomRowPayload[] = bom.rows.map((r) => ({
    partDefinitionId: r.partDefinitionId,
    partNumber: r.partNumber,
    name: r.name,
    materialName: r.materialName,
    quantity: r.quantity,
    unitMassGrams: r.unitMassGrams,
    totalMassGrams: r.totalMassGrams,
  }));

  return {
    payload: {
      presetId: asm.presetId,
      assemblyId: asm.doc.id,
      assemblyName: asm.doc.name,
      tree: buildAssemblyTreePayload(asm.doc, asm.doc.rootAssemblyId, ''),
      bom: bomRows,
      mass: {
        totalMassGrams: mass.massGrams,
        volumeMm3: mass.volumeMm3,
        surfaceAreaMm2: mass.surfaceAreaMm2,
        centerOfMassMm: mass.centerOfMassMm,
        inertiaDiagonalGmm2: [
          mass.inertiaTensorGmm2[0],
          mass.inertiaTensorGmm2[4],
          mass.inertiaTensorGmm2[8],
        ],
        activeInstanceCount: mass.instanceCount,
        uniquePartCount: mass.uniquePartCount,
      },
      prototypes,
      totalInstances: visibleLeaves.length,
      totalTriangles,
    },
    transferables,
  };
}

function handleLoadAssemblyPreset(
  presetId: AssemblyPresetId,
): { readonly payload: AssemblyScenePayload; readonly transferables: Transferable[] } {
  const k = requireKernel();
  disposeActiveAssembly();
  const { doc, prototypeShapes } = buildAssemblyPresetDocAndShapes(k, presetId);
  try {
    const prototypeMeshes = new Map<string, TessellatedMesh>();
    for (const [partId, shapeId] of prototypeShapes.entries()) {
      prototypeMeshes.set(
        partId,
        k.tessellate(shapeId, { linearDeflection: 0.1, angularDeflection: 0.2 }),
      );
    }
    const partBomMetrics = computeCachedPartBomMetrics(k, doc, prototypeShapes, {
      includeSuppressed: true,
      includeHidden: true,
    });
    const partMassProps = new Map<string, PartMassProperties>();
    for (const [partId, m] of partBomMetrics.entries()) {
      if (m.massProperties !== undefined) {
        partMassProps.set(partId, m.massProperties);
      }
    }
    activeAssembly = {
      presetId,
      doc,
      prototypeShapes,
      prototypeMeshes,
      partBomMetrics,
      partMassProps,
    };
    return buildAssemblySceneResponse(activeAssembly);
  } catch (error) {
    releaseShapesBestEffort(k, prototypeShapes.values());
    throw error;
  }
}

function handleUpdateAssemblyInstance(
  parentAssemblyId: string,
  instanceId: string,
  visible?: boolean,
  suppressed?: boolean,
): { readonly payload: AssemblyScenePayload; readonly transferables: Transferable[] } {
  if (activeAssembly === null) {
    throw new Error('No active assembly loaded.');
  }
  const parent = activeAssembly.doc.assemblies[parentAssemblyId];
  if (parent === undefined) {
    throw new Error(`Unknown parent assembly "${parentAssemblyId}".`);
  }
  let found = false;
  const nextChildren = parent.children.map((child) => {
    if (child.id !== instanceId) return child;
    found = true;
    return {
      ...child,
      ...(visible !== undefined ? { visible } : {}),
      ...(suppressed !== undefined ? { suppressed } : {}),
    };
  });
  if (!found) {
    throw new Error(`Instance "${instanceId}" not found in "${parentAssemblyId}".`);
  }
  const nextAssemblies: Record<string, AssemblyNode> = {
    ...activeAssembly.doc.assemblies,
    [parentAssemblyId]: { ...parent, children: nextChildren },
  };
  const nextDoc: AssemblyDocument = { ...activeAssembly.doc, assemblies: nextAssemblies };
  validateAssemblyDocument(nextDoc);
  activeAssembly.doc = nextDoc;
  return buildAssemblySceneResponse(activeAssembly);
}

function se3ToMat3x4(t: SE3Transform): AffineMatrix3x4 {
  const r = t.rotation;
  const p = t.translation;
  return [
    r[0] ?? 1, r[1] ?? 0, r[2] ?? 0, p[0] ?? 0,
    r[3] ?? 0, r[4] ?? 1, r[5] ?? 0, p[1] ?? 0,
    r[6] ?? 0, r[7] ?? 0, r[8] ?? 1, p[2] ?? 0,
  ];
}

function handleExportAssemblyStep(schema: StepSchema = 'AP242'): AssemblyStepExportPayload {
  if (kernel === null || activeAssembly === null) {
    throw new Error('Load an assembly before exporting AP242 XCAF STEP.');
  }
  const asm = activeAssembly;
  const buildXcafNode = (assemblyId: string, name: string, matrix3x4?: AffineMatrix3x4): AssemblyXcafNode | null => {
    const node = asm.doc.assemblies[assemblyId];
    if (node === undefined) return null;
    const children: AssemblyXcafNode[] = [];
    for (const child of node.children) {
      if (child.suppressed) continue;
      const m = se3ToMat3x4(child.transform);
      if (child.targetKind === 'subassembly') {
        const sub = buildXcafNode(child.targetId, child.name, m);
        if (sub !== null) children.push(sub);
      } else {
        const shapeId = asm.prototypeShapes.get(child.targetId);
        const partDef = asm.doc.parts[child.targetId];
        if (shapeId !== undefined && partDef !== undefined) {
          children.push({
            name: child.name,
            shapeId,
            color: child.colorOverrideSrgb ?? partDef.material.colorSrgb,
            matrix3x4: m,
          });
        }
      }
    }
    if (children.length === 0) return null;
    return {
      name,
      assembly: true,
      ...(matrix3x4 !== undefined ? { matrix3x4 } : {}),
      children,
    };
  };
  const root = buildXcafNode(asm.doc.rootAssemblyId, asm.doc.name);
  if (root === null) {
    throw new Error('Assembly has no active non-suppressed parts to export.');
  }
  const exported = exportAssemblyToXcafStep(kernel, { roots: [root] }, { schema });
  const slug = asm.doc.id.replace(/[^a-zA-Z0-9._-]+/g, '-');
  return {
    filename: `${slug}-${schema.toLowerCase()}.step`,
    stepText: exported.stepText,
    bytes: exported.stepText.length,
    leafCount: exported.leafCount,
    schema: exported.schema,
  };
}

function computePartMeshBoundsMap(
  meshes: ReadonlyMap<string, TessellatedMesh>,
): Record<string, BoundingBox> {
  const bounds: Record<string, BoundingBox> = {};
  for (const [partId, mesh] of meshes.entries()) {
    const pos = mesh.positions;
    if (pos.length < 3) continue;
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i]!;
      const y = pos[i + 1]!;
      const z = pos[i + 2]!;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (z < minZ) minZ = z;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (z > maxZ) maxZ = z;
    }
    bounds[partId] = { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };
  }
  return bounds;
}

function handleEvaluateAssemblyExplode(
  factor: number,
  strategy: AutoExplodeStrategy = 'auto',
  showTraceLines = true,
  spreadFactor?: number,
): { readonly payload: AssemblyExplodeEvaluatedPayload; readonly transferables: Transferable[] } {
  if (activeAssembly === null) {
    throw new Error('Load an assembly before evaluating exploded view.');
  }
  const partBounds = computePartMeshBoundsMap(activeAssembly.prototypeMeshes);
  const spec = generateAutoExplodedView(activeAssembly.doc, partBounds, {
    strategy,
    ...(spreadFactor !== undefined ? { spreadFactor } : {}),
  });
  const evaluated = evaluateExplodedView(
    activeAssembly.doc,
    { ...spec, factor, showTraceLines },
    partBounds,
  );
  const traceSegmentsMm = new Float32Array(evaluated.traceSegmentsMm);
  const transferables: Transferable[] =
    traceSegmentsMm.byteLength > 0 ? [traceSegmentsMm.buffer] : [];
  return {
    payload: {
      factor: evaluated.factor,
      strategy,
      showTraceLines,
      poses: evaluated.poses,
      traceSegmentsMm,
      maxDisplacementMm: evaluated.maxDisplacementMm,
    },
    transferables,
  };
}

function buildDefaultAssemblyMates(presetId: AssemblyPresetId): readonly AssemblyMateSummaryInput[] {
  const defs = requireWorkerPresets().defaultAssemblyMates;
  return presetId === 'gearbox-subassembly' ? defs.gearbox : defs.voron;
}

function summaryMateToConstraint(
  presetId: AssemblyPresetId,
  m: AssemblyMateSummaryInput,
): AssemblyMateConstraint {
  const zAxis: Vec3 = [0, 0, 1];
  const xAxis: Vec3 = [1, 0, 0];

  let originA: Vec3 = [0, 0, 0];
  let axisA: Vec3 = zAxis;
  let originB: Vec3 = [0, 0, 0];
  let axisB: Vec3 = zAxis;

  if (presetId === 'gearbox-subassembly') {
    if (m.bodyA === 'sub-housing' && m.bodyB === 'sub-input') {
      originA = [-18, 0, 10];
    } else if (m.bodyA === 'sub-housing' && m.bodyB === 'wheel-1') {
      originA = [15, 0, 10];
      if (m.kind === 'distance' || m.kind === 'limits') {
        originA = [0, 0, 10];
        axisA = xAxis;
        axisB = xAxis;
      }
    } else if (m.bodyA === 'wheel-1' && m.bodyB === 'brg-out') {
      originA = [0, 0, 16];
      originB = [0, 0, -3];
    } else if (m.bodyA === 'sub-input' && m.bodyB === 'wheel-1') {
      if (m.kind === 'distance' || m.kind === 'limits') {
        axisA = xAxis;
        axisB = xAxis;
      }
    }
  } else {
    if (m.bodyA === 'rail-front' && m.bodyB === 'brk-fr') {
      originA = [44, 0, 0];
      if (m.kind === 'distance' || m.kind === 'limits') {
        originA = [0, 0, 0];
        axisA = xAxis;
        axisB = xAxis;
      }
    } else if (m.bodyA === 'rail-rear' && m.bodyB === 'brk-rl') {
      axisA = [-1, 0, 0];
      axisB = [-1, 0, 0];
    }
  }

  const base: AssemblyMateConstraint = {
    id: m.id,
    kind: m.kind,
    suppressed: m.suppressed,
    a: { bodyId: m.bodyA, origin: originA, axis: axisA },
    b: { bodyId: m.bodyB, origin: originB, axis: axisB },
    ...(m.kind === 'rigid' ? { lockCurrentOffset: true } : {}),
    ...(m.kind === 'distance'
      ? { distanceMm: m.distanceMm ?? 15, distanceMode: 'planar' as const }
      : {}),
    ...(m.kind === 'gear_ratio' ? { gearRatio: m.gearRatio ?? -0.5 } : {}),
    ...(m.kind === 'limits'
      ? {
          limits: {
            kind: 'linear' as const,
            min: m.limitMin ?? 10,
            max: m.limitMax ?? 20,
          },
        }
      : {}),
  };
  validateAssemblyMateConstraint(base);
  return base;
}

function handleSolveAssemblyMates(
  matesInput?: readonly AssemblyMateSummaryInput[],
  applySolvedPoses = true,
): {
  readonly result: AssemblyMateSolvePayload;
  readonly scene: AssemblyScenePayload | null;
  readonly transferables: Transferable[];
} {
  if (activeAssembly === null) {
    throw new Error('No active assembly loaded. Load an assembly preset before solving mates.');
  }
  const asm = activeAssembly;
  const presetId = asm.presetId;
  const targetNodeId = presetId === 'gearbox-subassembly' ? 'asm-geartrain' : 'asm-frame';
  const targetNode = asm.doc.assemblies[targetNodeId];
  if (targetNode === undefined) {
    throw new Error(`Assembly node "${targetNodeId}" not found.`);
  }

  const bodies: RigidBodyInput[] = [];
  if (presetId === 'gearbox-subassembly') {
    bodies.push({
      id: 'sub-housing',
      grounded: true,
      initialPose: createSE3(identityMat3(), [0, 0, -10]),
    });
  }
  for (const child of targetNode.children) {
    if (child.suppressed) continue;
    bodies.push({
      id: child.id,
      grounded: child.grounded,
      initialPose: child.transform,
    });
  }

  const summaryMates =
    matesInput !== undefined && matesInput.length > 0
      ? matesInput
      : buildDefaultAssemblyMates(presetId);

  const constraints = summaryMates.map((m) => summaryMateToConstraint(presetId, m));
  const activeCount = constraints.filter((c) => c.suppressed !== true).length;

  const solved = solveAssemblyMatesV2(bodies, constraints, {
    linearTolMm: 1e-6,
    angularTolRad: 1e-6,
    maxIterations: 100,
  });

  const status: AssemblyMateSolvePayload['status'] =
    solved.status === 'conflicting'
      ? 'conflicting'
      : activeCount === 0 || !solved.converged
        ? 'underconstrained'
        : 'solved';

  let scene: AssemblyScenePayload | null = null;
  let transferables: Transferable[] = [];
  if (applySolvedPoses && solved.converged) {
    const childPoses: Record<string, SE3Transform> = {};
    for (const child of targetNode.children) {
      const p = solved.poses[child.id];
      if (p !== undefined) {
        childPoses[child.id] = p;
      }
    }
    asm.doc = applySolvedPosesToAssembly(asm.doc, childPoses, targetNodeId);
    const built = buildAssemblySceneResponse(asm);
    scene = built.payload;
    transferables = built.transferables;
  }

  return {
    result: {
      presetId,
      status,
      rawStatus: solved.status,
      converged: solved.converged,
      iterations: solved.iterations,
      maxLinearResidualMm: solved.maxLinearResidualMm,
      maxAngularResidualRad: solved.maxAngularResidualRad,
      remainingDof: solved.remainingDof,
      redundantMateIds: solved.redundantMateIds,
      minimalConflictingMateIds: solved.minimalConflictingMateIds,
      mates: summaryMates,
      diagnostics: solved.diagnostics,
    },
    scene,
    transferables,
  };
}

function handleRunAssemblyInterference(
  clearanceLimitMm = 0,
  includeClearPairs = false,
  seedDemoClash = false,
): AssemblyInterferencePayload {
  if (kernel === null || activeAssembly === null) {
    throw new Error('No active assembly loaded. Load an assembly preset before checking interference.');
  }
  if (!Number.isFinite(clearanceLimitMm) || clearanceLimitMm < 0) {
    throw new RangeError('Clearance limit must be a non-negative finite number (mm).');
  }

  const asm = activeAssembly;
  let targetDoc = asm.doc;

  if (seedDemoClash) {
    // Immutably shift one non-grounded component by 2 mm (gearbox) or 18 mm (voron) into its neighbor
    if (asm.presetId === 'gearbox-subassembly') {
      const gt = targetDoc.assemblies['asm-geartrain'];
      if (gt !== undefined) {
        const wheel = gt.children.find((c) => c.id === 'wheel-1');
        if (wheel !== undefined) {
          const shifted = createSE3(wheel.transform.rotation, [
            wheel.transform.translation[0]! - 2,
            wheel.transform.translation[1]!,
            wheel.transform.translation[2]!,
          ]);
          targetDoc = applySolvedPosesToAssembly(targetDoc, { 'wheel-1': shifted }, 'asm-geartrain');
        }
      }
    } else {
      const drv = targetDoc.assemblies['asm-drive'];
      if (drv !== undefined) {
        const idler = drv.children.find((c) => c.id === 'idler-l');
        if (idler !== undefined) {
          const shifted = createSE3(idler.transform.rotation, [
            idler.transform.translation[0]! + 20,
            idler.transform.translation[1]!,
            idler.transform.translation[2]!,
          ]);
          targetDoc = applySolvedPosesToAssembly(targetDoc, { 'idler-l': shifted }, 'asm-drive');
        }
      }
    }
  }

  const report = checkAssemblyInterference(kernel, targetDoc, asm.prototypeShapes, {
    clearanceLimitMm,
    includeClearPairs,
  });

  return {
    presetId: asm.presetId,
    clearanceLimitMm,
    seedDemoClash,
    checkedPairs: report.broadPhaseCandidatePairs,
    culledPairs: report.broadPhaseCulledPairs,
    totalPossiblePairs: report.totalPossiblePairs,
    interferenceCount: report.interferenceCount,
    tangentContactCount: report.tangentContactCount,
    clearanceViolationCount: report.clearanceViolationCount,
    minClearanceMm: report.minClearanceMm,
    pairs: report.pairs.map((p) => ({
      pathKeyA: p.pathKeyA,
      pathKeyB: p.pathKeyB,
      partDefinitionIdA: p.partDefinitionIdA,
      partDefinitionIdB: p.partDefinitionIdB,
      status: p.status,
      minDistanceMm: p.minDistanceMm,
      overlapVolumeMm3: p.overlapVolumeMm3,
      overlapCentroidMm: p.overlapCentroidMm,
    })),
  };
}

export function buildSheetMetalSpecFromParams(params: SheetMetalPreviewRequestParams): SheetMetalPartSpec {
  const presetInfo = SHEET_METAL_MATERIAL_PRESETS[params.materialPresetId];
  if (presetInfo === undefined) {
    throw new RangeError(`Unknown sheet-metal material preset "${String(params.materialPresetId)}".`);
  }
  validateFiniteSpec(params.thicknessMm, 'Sheet thickness must be > 0 mm.', 0, Infinity, true);
  validateFiniteSpec(params.insideBendRadiusMm, 'Inside bend radius must be > 0 mm.', 0, Infinity, true);
  validateFiniteSpec(params.bendAngleDeg, 'Bend angle must be strictly between 0° and 180°.', 0, 180, true, true);
  validateFiniteSpec(params.flangeLengthMm, 'Flange length must be > 0 mm.', 0, Infinity, true);
  const kFactor = params.kFactorOverride ?? presetInfo.defaultKFactor;
  validateFiniteSpec(kFactor, 'K-factor override must be in (0.05, 0.95].', 0.05, 0.95, true);

  const bendAngleRad = (params.bendAngleDeg * Math.PI) / 180;
  const bendRule = {
    thicknessMm: params.thicknessMm,
    defaultInsideRadiusMm: params.insideBendRadiusMm,
    mode: 'k_factor' as const,
    materialPresetId: params.materialPresetId,
    kFactor,
    reliefKind: 'obround' as const,
  };
  const rect = (w: number, h: number): Vec2[] => [[0, 0], [w, 0], [w, h], [0, h]];
  const flange = (
    id: string,
    parentFlangeId: string,
    parentEdgeIndex: number,
    lengthMm: number,
    angleRad: number,
    direction: 'up' | 'down' = 'up',
    miter?: number,
  ): SheetMetalPartSpec['edgeFlanges'][number] => ({
    id,
    parentFlangeId,
    parentEdgeIndex,
    lengthMm,
    bendAngleRad: angleRad,
    direction,
    positionMode: 'material_inside',
    ...(miter !== undefined ? { startMiterAngleRad: miter, endMiterAngleRad: miter } : {}),
  });
  const hole = (id: string, targetFlangeId: string, x: number, y: number, radiusMm: number) => ({
    id,
    targetFlangeId,
    shape: { kind: 'circle' as const, center: [x, y] as Vec2, radiusMm },
  });

  if (params.preset === 'l-bracket') {
    return {
      id: 'sm-l-bracket',
      name: 'L-Bracket 90°',
      precisionProfile: 'machining',
      bendRule,
      basePolygon: rect(80, 50),
      edgeFlanges: [flange('flange-1', 'base', 0, params.flangeLengthMm, bendAngleRad)],
      cutouts: [hole('mount-1', 'base', 20, 28, 3.3), hole('mount-2', 'base', 60, 28, 3.3)],
    };
  }

  if (params.preset === 'u-channel') {
    return {
      id: 'sm-u-channel',
      name: 'U-Channel Bracket',
      precisionProfile: 'machining',
      bendRule,
      basePolygon: rect(100, 60),
      edgeFlanges: [
        flange('wall-front', 'base', 0, params.flangeLengthMm, bendAngleRad),
        flange('wall-rear', 'base', 2, params.flangeLengthMm, bendAngleRad),
      ],
      cutouts: [hole('slot-1', 'base', 25, 30, 4), hole('slot-2', 'base', 75, 30, 4)],
    };
  }

  const sides = ['south', 'east', 'north', 'west'] as const;
  const wallMiterRad = (15 * Math.PI) / 180;
  const includeLips = params.bendAngleDeg < 85 && params.flangeLengthMm >= 40;
  const lipAngleRad = Math.max((5 * Math.PI) / 180, Math.PI * 0.5 - bendAngleRad);
  const walls = sides.map((s, idx) => flange(`wall-${s}`, 'base', idx, params.flangeLengthMm, bendAngleRad, 'up', wallMiterRad));
  const lips = includeLips ? sides.map((s) => flange(`lip-${s}`, `wall-${s}`, 2, 25, lipAngleRad, 'down')) : [];
  const lipBolts = includeLips
    ? sides.flatMap((s) => [
        hole(`bolt-${s[0]!}1`, `lip-${s}`, 35, 13, 3.3),
        hole(`bolt-${s[0]!}2`, `lip-${s}`, 95, 13, 3.3),
      ])
    : [];

  return {
    id: 'mg-1-hopper',
    name: 'MG-1 4-Wall Hopper',
    precisionProfile: 'machining',
    bendRule,
    basePolygon: rect(100, 100),
    edgeFlanges: [...walls, ...lips],
    cutouts: [
      { id: 'chute-opening', targetFlangeId: 'base', shape: { kind: 'rect', center: [50, 50], widthMm: 50, heightMm: 50, cornerRadiusMm: 5 } },
      ...lipBolts,
    ],
    cornerRelief: { kind: 'circular', sizeMm: 4.0 },
  };
}

function handleBuildSheetMetalPreview(
  params: SheetMetalPreviewRequestParams,
): { readonly payload: SheetMetalPreviewPayload; readonly transferables: Transferable[] } {
  const k = requireKernel();
  const spec = buildSheetMetalSpecFromParams(params);
  const presetInfo = SHEET_METAL_MATERIAL_PRESETS[params.materialPresetId]!;
  const built = buildSheetMetalPart(k, spec);

  try {
    const mesh = k.tessellate(built.bentSolidId, {
      linearDeflection: 0.15,
      angularDeflection: 0.22,
    });
    const bbox = k.getBoundingBox(built.bentSolidId);
    const export2d = sheetMetalFlatPatternToExport2D(built.flatPattern, {
      includeBendTangentLines: true,
      includeBendCallouts: true,
    });
    const svgRes = exportLightburnSvg(export2d, 6, 0.5);

    // Replace cached sheet-metal handle cleanly (P-13 = 0)
    disposeActiveSheetMetal();
    activeSheetMetal = {
      shapeId: built.bentSolidId,
      spec,
      flatPattern: built.flatPattern,
      boundingBox: bbox,
    };

    const { transferables, ...packedMesh } = packTessellatedMeshPayload(mesh);
    const materialSource: 'reference-default' | 'shop-measured' =
      params.kFactorOverride != null ? 'shop-measured' : presetInfo.source;
    const fp = built.flatPattern;

    return {
      payload: {
        ...mapProps(fp, ['partId', 'partName', 'thicknessMm', 'totalFlatLengthXMm', 'totalFlatWidthYMm', ['areaMm2', 'flatAreaMm2'], 'dfmWarnings']),
        preset: params.preset,
        materialPresetId: params.materialPresetId,
        materialLabel: presetInfo.label,
        materialSource,
        ...packedMesh,
        boundingBox: bbox,
        flatPatternSvg: svgRes.content,
        bendTable: fp.bendLines.map((b) => ({
          ...mapProps(b, ['bendId', 'direction', 'insideRadiusMm', 'kFactor', 'bendAllowanceMm', 'ossbMm', 'bendDeductionMm']),
          angleDeg: Number(((b.bendAngleRad * 180) / Math.PI).toFixed(1)),
        })),
        holeCount: fp.holeContours.length,
      } as unknown as SheetMetalPreviewPayload,
      transferables,
    };
  } catch (error) {
    releaseShapesBestEffort(k, [built.bentSolidId]);
    throw error;
  }
}

function handleExportSheetMetalFlat(
  format: 'svg' | 'dxf',
  includeBendTangents = true,
  includeBendCallouts = true,
): SheetMetalFlatExportPayload {
  if (activeSheetMetal === null) {
    throw new Error('Build a sheet-metal part before exporting its flat pattern.');
  }
  const doc = sheetMetalFlatPatternToExport2D(activeSheetMetal.flatPattern, {
    includeBendTangentLines: includeBendTangents,
    includeBendCallouts,
  });
  const res = format === 'svg' ? exportLightburnSvg(doc, 6, 0.4) : exportAc1015Dxf(doc);
  const slug = slugifyName(activeSheetMetal.flatPattern.partId, 'sheet-metal');
  return {
    filename: `${slug}-flat.${format}`,
    mimeType: format === 'svg' ? 'image/svg+xml;charset=utf-8' : 'application/dxf;charset=utf-8',
    payloadText: res.content,
    bytes: res.content.length,
  };
}

function harvestDocumentDroHoles(
  evaluation: DocumentEvaluation,
  bbox: BoundingBox,
): DroHoleInput[] {
  const heightMm = Math.max(1, bbox.max[2] - bbox.min[2]);
  const droHoles: DroHoleInput[] = [];
  for (const f of evaluation.features) {
    if (f.kind !== 'hole' || f.suppressed || f.suppressedByDependency || f.rolledBack) continue;
    const hp = f.params;
    const origin: Vec3 =
      hp.placement.kind === 'explicit3D'
        ? hp.placement.origin
        : [hp.placement.center2D[0], hp.placement.center2D[1], bbox.max[2]];
    const axis: Vec3 = hp.placement.kind === 'explicit3D' ? hp.placement.axis : [0, 0, -1];
    const resolvedDepth = hp.through === true ? heightMm : (hp.depth ?? heightMm);
    const meta = extractHoleDroMetadata(
      {
        kind: hp.holeKind,
        origin,
        axis,
        diameterMm: hp.diameter,
        depthMm: resolvedDepth,
        through: hp.through === true,
        ...omitUndef({
          counterbore: hp.counterbore,
          countersink: hp.countersink,
          threadSpec: hp.threadSpec,
          xcafFaceName: hp.xcafFaceName,
          notes: hp.notes,
        }),
      },
      f.name,
      resolvedDepth,
    );
    droHoles.push({
      holeId: meta.holeId,
      worldPositionMm: meta.worldPositionMm,
      diameterMm: meta.diameterMm,
      depthMm: meta.depthMm,
      through: meta.through,
      callout: meta.callout,
      ...omitUndef({ xcafFaceName: meta.xcafFaceName, notes: meta.notes }),
    });
  }
  return droHoles;
}

function withHlrTargetShape<T>(
  source: HlrPreviewRequestParams['source'],
  fn: (target: {
    readonly kernel: BRepKernel;
    readonly shapeId: ShapeId;
    readonly title: string;
    readonly bbox: BoundingBox;
    readonly droHoles: readonly DroHoleInput[];
    readonly bomRows?: readonly DrawingBomRow[] | undefined;
    readonly materialName?: string | undefined;
  }) => T,
): T {
  const k = requireKernel();
  if (source === 'active-assembly') {
    if (activeAssembly === null) {
      throw new Error(
        'No active assembly loaded. Load an assembly preset in Mates & Clash first.',
      );
    }
    const asm = activeAssembly;
    const visibleLeaves = flattenAssemblyInstances(asm.doc, {
      includeSuppressed: false,
      includeHidden: false,
    });
    const bom = extractAssemblyBom(asm.doc, asm.partBomMetrics, {
      includeSuppressed: false,
      includeHidden: true,
    });
    const bomRows: DrawingBomRow[] = bom.rows.map((r, idx) => ({
      itemNumber: idx + 1,
      partNumber: r.partNumber,
      description: r.name,
      material: r.materialName,
      quantity: r.quantity,
      massGrams: r.totalMassGrams,
    }));
    return withTempShapes(k, (track) => {
      const locatedIds: ShapeId[] = [];
      for (const leaf of visibleLeaves) {
        const protoId = asm.prototypeShapes.get(leaf.partDefinitionId);
        if (protoId !== undefined) {
          locatedIds.push(track(k.locateShape(protoId, leaf.worldMatrix3x4)));
        }
      }
      if (locatedIds.length === 0) {
        throw new Error('Active assembly has no visible solid parts to project.');
      }
      const compoundId = locatedIds.length === 1 ? locatedIds[0]! : track(k.makeCompound(locatedIds));
      return fn({
        kernel: k,
        shapeId: compoundId,
        title: asm.doc.name,
        bbox: k.getBoundingBox(compoundId),
        droHoles: [],
        bomRows,
        materialName: 'Multi-Material Assembly',
      });
    });
  }
  if (source === 'active-sheet-metal') {
    if (activeSheetMetal === null) {
      throw new Error(
        'No active sheet-metal part built. Build a sheet-metal part first or select Active Document Solid.',
      );
    }
    const droHoles: DroHoleInput[] = activeSheetMetal.flatPattern.holeContours
      .filter((h): h is Extract<typeof h, { readonly kind: 'circle' }> => h.kind === 'circle')
      .map((h) => ({
        holeId: h.id,
        worldPositionMm: [h.center[0], h.center[1]] as const,
        diameterMm: h.radiusMm * 2,
        depthMm: activeSheetMetal!.spec.bendRule.thicknessMm,
        through: true,
        callout: `Ø${(h.radiusMm * 2).toFixed(2)} mm THRU`,
      }));
    return fn({
      kernel: k,
      shapeId: activeSheetMetal.shapeId,
      title: activeSheetMetal.flatPattern.partName,
      bbox: activeSheetMetal.boundingBox,
      droHoles,
      materialName: 'Sheet Metal Blank',
    });
  }

  requireSession();
  const result = withActiveDocumentSolidShape((target) => {
    const droHoles = harvestDocumentDroHoles(target.evaluation, target.bbox);
    return fn({
      kernel: target.kernel,
      shapeId: target.shapeId,
      title: target.title,
      bbox: target.bbox,
      droHoles,
      materialName: '6061-T6 Aluminum',
    });
  });
  if (result === null) {
    throw new Error('No visible solid body is available for HLR projection.');
  }
  return result;
}

function isPhase2DrawingRequested(params: HlrPreviewRequestParams): boolean {
  const ds = params.drawingSheet;
  return (
    ds !== undefined &&
    (ds.gdtEnabled === true ||
      ds.droHoleTableEnabled === true ||
      ds.multiSheetMode !== undefined ||
      ds.previewSheetIndex !== undefined ||
      ds.pmi3d?.enabled === true)
  );
}

function resolveGdtRule(ds: HlrPreviewRequestParams['drawingSheet']) {
  const ch = ds?.gdtCharacteristic ?? 'position';
  const tol = isPositiveFinite(ds?.gdtToleranceMm) ? ds.gdtToleranceMm : 0.025;
  const isFlat = ch === 'flatness';
  const isRunout = ch === 'circular-runout' || ch === 'total-runout';
  const isConcentric = ch === 'concentricity';
  const effMod = isFlat || isRunout || isConcentric ? ('RFS' as const) : (ds?.gdtModifier ?? 'MMC');
  return { ch, tol, isFlat, isRunout, isConcentric, effMod };
}

function buildUnifiedMbdPmiPayload(
  k: BRepKernel,
  shapeId: ShapeId,
  partLabel: string,
  profile: 'horology' | 'machining' | 'leather',
  ds: HlrPreviewRequestParams['drawingSheet'],
): {
  readonly pmi: StepAp242PmiPayload;
  readonly featureOfSizeByFrameId: Readonly<Record<string, GdtFeatureOfSizeSpec>>;
} {
  const basePmi = proposeDefaultStepAp242Pmi(k, shapeId, partLabel, profile);
  const { ch, tol, isFlat, isRunout, isConcentric, effMod } = resolveGdtRule(ds);
  const datums =
    basePmi.datums.length > 0
      ? basePmi.datums
      : [{ label: 'A', description: 'Primary part datum', identification: 'A' }];
  const primaryRefFace = basePmi.frames.find((f) => f.id === 'FCF_POS_BORE' || f.id === 'FCF_PAR_TOP')?.faceIndex;
  const primaryFrame: StepPmiFrameSpec = {
    id: 'FCF_UI_PRIMARY',
    characteristic: ch,
    toleranceMm: tol,
    diameterZone: ch === 'position' || isConcentric,
    modifier: effMod,
    ...(isFlat
      ? {}
      : {
          datums:
            ch === 'position'
              ? datums.map((d) => ({ label: d.label, modifier: 'RFS' as const }))
              : [{ label: datums[0]!.label, modifier: 'RFS' as const }],
        }),
    ...(primaryRefFace !== undefined ? { faceIndex: primaryRefFace } : {}),
  };
  const flatBase = basePmi.frames.find((f) => f.id === 'FCF_FLAT_A');
  const datumQualFrames =
    isFlat || ch === 'position'
      ? []
      : basePmi.frames.filter((f) => f.id === 'FCF_PERP_B' || f.id === 'FCF_PERP_C');
  const frames: StepPmiFrameSpec[] = isFlat
    ? [primaryFrame]
    : [...(flatBase !== undefined ? [flatBase] : []), ...datumQualFrames, primaryFrame];
  const featureOfSizeByFrameId: Record<string, GdtFeatureOfSizeSpec> = {};
  if (!isFlat && !isRunout && !isConcentric && effMod !== 'RFS') {
    featureOfSizeByFrameId['FCF_UI_PRIMARY'] = {
      kind: 'internal-hole',
      nominalMm: 10.0,
      upperDevMm: 0.02,
      lowerDevMm: 0.0,
    };
  }
  return {
    pmi: { partName: partLabel, precisionProfile: profile, datums, frames },
    featureOfSizeByFrameId,
  };
}

function resolveHlrProfile(
  source: HlrPreviewRequestParams['source'],
): 'horology' | 'machining' | 'leather' {
  return source === 'active-document' && session !== null
    ? session.evaluate().state.precisionProfile
    : 'machining';
}

function buildHlrMultiView(
  k: BRepKernel,
  shapeId: ShapeId,
  title: string,
  params: HlrPreviewRequestParams,
): ReturnType<typeof generateMultiViewHlrDrawing> {
  return generateMultiViewHlrDrawing(k, shapeId, {
    title,
    precisionProfile: 'machining',
    projectionConvention: params.convention,
    views: params.views,
    includeHiddenLines: params.includeHiddenLines,
    viewSpacingMm: 18,
    includeViewLabels: true,
  });
}

function buildSetupSheetArtifacts(sheet: Parameters<typeof renderSetupSheetMarkdown>[0]): {
  readonly setupSheetMarkdown: string;
  readonly setupSheet: unknown;
} {
  return {
    setupSheetMarkdown: renderSetupSheetMarkdown(sheet),
    setupSheet: JSON.parse(serializeSetupSheetJson(sheet)) as unknown,
  };
}

function buildTechnicalDrawingOptionsForTarget(
  title: string,
  bbox: BoundingBox,
  params: HlrPreviewRequestParams,
  bomRows: readonly DrawingBomRow[] | undefined,
  materialName: string | undefined,
): TechnicalDrawingOptions {
  const ds = params.drawingSheet;
  const profile = resolveHlrProfile(params.source);
  const cx = 0.5 * (bbox.min[0] + bbox.max[0]);
  const cy = 0.5 * (bbox.min[1] + bbox.max[1]);
  const cz = 0.5 * (bbox.min[2] + bbox.max[2]);
  const secAxis = ds?.sectionAxis ?? 'Y';
  const secOff = ds?.sectionOffsetMm ?? 0;
  const planeNormal: Vec3 =
    secAxis === 'X' ? [1, 0, 0] : secAxis === 'Z' ? [0, 0, 1] : [0, 1, 0];
  const planeOriginMm: Vec3 = [
    cx + (secAxis === 'X' ? secOff : 0),
    cy + (secAxis === 'Y' ? secOff : 0),
    cz + (secAxis === 'Z' ? secOff : 0),
  ];
  const parentView = params.views[0] ?? 'front';
  const resolvedMaterial = ds?.material?.trim() || materialName || '6061-T6 Aluminum';
  const resolvedPartNum = ds?.partNumber?.trim() || 'SJ-1001';
  const resolvedTitle = ds?.title?.trim() || title;
  const effectiveBomRows: readonly DrawingBomRow[] =
    bomRows !== undefined && bomRows.length > 0
      ? bomRows
      : [
          {
            itemNumber: 1,
            partNumber: resolvedPartNum,
            description: resolvedTitle,
            material: resolvedMaterial,
            quantity: 1,
          },
        ];
  return {
    precisionProfile: profile,
    displayUnit: ds?.displayUnit ?? 'mm',
    sheetFormat: ds?.sheetFormat ?? 'ISO-A3',
    orientation: ds?.orientation ?? 'landscape',
    projectionConvention: params.convention,
    scale: ds?.scale ?? 'auto',
    views: params.views,
    includeHiddenLines: params.includeHiddenLines,
    includeCenterlines: true,
    autoDimensions: ds?.autoDimensions ?? true,
    ...(ds?.sectionEnabled
      ? {
          sectionView: {
            label: 'A',
            parentView,
            planeOriginMm,
            planeNormal,
          },
        }
      : {}),
    ...(ds?.detailEnabled
      ? {
          detailView: {
            label: 'B',
            parentView,
            centerModelMm: [ds.detailCenterXMm, ds.detailCenterYMm] as const,
            radiusModelMm: ds.detailRadiusMm,
            scaleMultiplier: ds.detailScaleMultiplier,
          },
        }
      : {}),
    titleBlock: {
      title: resolvedTitle,
      partNumber: resolvedPartNum,
      revision: ds?.revision?.trim() || 'A',
      material: resolvedMaterial,
    },
    bomRows: effectiveBomRows,
  };
}

function buildTechnicalDrawingForTarget(
  k: BRepKernel,
  shapeId: ShapeId,
  title: string,
  bbox: BoundingBox,
  params: HlrPreviewRequestParams,
  bomRows: readonly DrawingBomRow[] | undefined,
  materialName: string | undefined,
): TechnicalDrawingArtifact {
  return generateTechnicalDrawing(
    k,
    shapeId,
    buildTechnicalDrawingOptionsForTarget(title, bbox, params, bomRows, materialName),
  );
}

function buildMultiSheetDrawingForTarget(
  k: BRepKernel,
  shapeId: ShapeId,
  title: string,
  bbox: BoundingBox,
  params: HlrPreviewRequestParams,
  droHoles: readonly DroHoleInput[],
  bomRows: readonly DrawingBomRow[] | undefined,
  materialName: string | undefined,
): MultiSheetTechnicalDrawingArtifact {
  const ds = params.drawingSheet;
  const baseOpts = buildTechnicalDrawingOptionsForTarget(title, bbox, params, bomRows, materialName);
  const hasFront = params.views.includes('front');
  const hasTop = params.views.includes('top');
  const frontViewId = hasFront ? 'front' : (params.views[0] ?? 'front');
  const topViewId = hasTop ? 'top' : frontViewId;
  const midX = 0.5 * (bbox.min[0] + bbox.max[0]);
  const midY = 0.5 * (bbox.min[1] + bbox.max[1]);

  let datums: readonly GdtDatumFeatureSpec[] | undefined;
  let featureControlFrames: readonly GdtFeatureControlFrameSpec[] | undefined;
  const makeDatumSpec = (label: GdtDatumFeatureSpec['label'], idx: number): GdtDatumFeatureSpec => ({
    id: `ui-datum-${label}`,
    label,
    viewId: idx === 0 ? frontViewId : topViewId,
    anchorModelMm:
      idx === 0
        ? [midX, bbox.min[2]]
        : idx === 1
          ? [midX, bbox.min[1]]
          : [bbox.min[0], midY],
    stemDirection: idx === 2 ? [-1, 0] : [0, -1],
  });
  const makeFcf = (
    id: string,
    characteristic: GdtFeatureControlFrameSpec['characteristic'],
    toleranceMm: number,
    offsetSheetMm: readonly [number, number],
    extra: Partial<GdtFeatureControlFrameSpec> = {},
  ): GdtFeatureControlFrameSpec => {
    const onTop = characteristic === 'position' && hasTop;
    return {
      id,
      viewId: onTop ? topViewId : frontViewId,
      characteristic,
      toleranceMm,
      anchorModelMm: onTop ? [midX, midY] : [bbox.max[0], bbox.min[2]],
      offsetSheetMm,
      ...extra,
    };
  };
  if (ds?.pmi3d?.enabled === true) {
    const profile = baseOpts.precisionProfile ?? 'machining';
    const partLabel = [ds.partNumber?.trim(), ds.title?.trim() || title].filter(Boolean).join(' - ');
    const unified = buildUnifiedMbdPmiPayload(k, shapeId, partLabel, profile, ds);
    datums = unified.pmi.datums.map((d, idx) => makeDatumSpec(d.label, idx));
    featureControlFrames = unified.pmi.frames.map((f, idx) =>
      makeFcf(
        f.id,
        f.characteristic,
        f.toleranceMm,
        idx === 0 ? [-8, -12] : [10, -12],
        omitUndef({ diameterZone: f.diameterZone, modifier: f.modifier, datums: f.datums }),
      ),
    );
  } else if (ds?.gdtEnabled === true) {
    const { ch, tol, isFlat, isConcentric, effMod } = resolveGdtRule(ds);
    const includeDatums = (ds.gdtIncludeDatums ?? true) || !isFlat;
    const datumLabels: readonly GdtDatumFeatureSpec['label'][] = includeDatums ? (hasTop ? ['A', 'B', 'C'] : ['A']) : [];
    const datumList: GdtDatumFeatureSpec[] = datumLabels.map((lbl, idx) => makeDatumSpec(lbl, idx));
    const datumRefs = datumList.map((d) => ({ label: d.label }));
    const fcfList: GdtFeatureControlFrameSpec[] = [
      makeFcf('ui-fcf-primary', ch, tol, [10, -12], {
        diameterZone: ch === 'position' || isConcentric,
        modifier: effMod,
        ...(isFlat ? {} : { datums: ch === 'position' ? datumRefs : [{ label: 'A' }] }),
      }),
    ];
    if (!isFlat && datumList.length > 0) {
      fcfList.push(makeFcf('ui-fcf-datum-flat', 'flatness', tol, [-8, -12], { anchorModelMm: [bbox.min[0], bbox.min[2]] }));
    }
    datums = datumList;
    featureControlFrames = fcfList;
  } else {
    datums = [];
    featureControlFrames = [];
  }

  let droHoleTable: DrawingDroHoleTableSpec | undefined;
  if (ds?.droHoleTableEnabled === true && droHoles.length > 0) {
    const droSection = buildBridgeportDroTable(droHoles, bbox.min, {
      groupingMode: 'monotone-xy',
      rawStock: {
        materialGrade: baseOpts.titleBlock.material || '6061-T6 Aluminum',
        stockForm: 'plate',
        widthMm: Math.max(1e-3, bbox.max[0] - bbox.min[0]),
        depthMm: Math.max(1e-3, bbox.max[1] - bbox.min[1]),
        heightMm: Math.max(1e-3, bbox.max[2] - bbox.min[2]),
      },
    });
    droHoleTable = {
      enabled: true,
      datumLabel: 'DATUM A/B ZERO',
      displayUnit: baseOpts.displayUnit ?? 'mm',
      tagViewId: topViewId,
      ...mapProps(droSection, ['datumOriginMm', 'machineClass', 'holes', 'boltCircles', 'travelWarnings']),
    } as DrawingDroHoleTableSpec;
  }

  return generateMultiSheetTechnicalDrawing(k, shapeId, {
    ...baseOpts,
    sheetMode: ds?.multiSheetMode ?? 'auto',
    autoDatums: false,
    autoGdtFrames: false,
    autoDroHoleTable: ds?.droHoleTableEnabled === true && droHoleTable === undefined,
    datums,
    featureControlFrames,
    ...(droHoleTable !== undefined ? { droHoleTable } : {}),
  });
}

function buildDrawingHlrPreview(
  title: string,
  params: HlrPreviewRequestParams,
  svgPreview: string,
  sheet: TechnicalDrawingArtifact['sheet'],
  art: TechnicalDrawingArtifact,
  extraMeta?: Partial<NonNullable<HlrPreviewPayload['drawingMeta']>>,
  pmi3dScene?: Pmi3DAnnotationScene,
  pmiStackResult?: PmiToleranceStackLinkResult,
): HlrPreviewPayload {
  return {
    title,
    source: params.source,
    convention: params.convention,
    includeHiddenLines: params.includeHiddenLines,
    svgPreview,
    views: params.views.map((view) => ({
      view,
      visibleEdgeCount: art.dimensionCount,
      hiddenEdgeCount: art.sectionHatchLineCount,
      deduplicatedHiddenCount: 0,
    })),
    bounds2D: { widthMm: sheet.widthMm, heightMm: sheet.heightMm },
    totalVisibleEdges: art.dimensionCount,
    totalHiddenEdges: art.sectionHatchLineCount,
    drawingMeta: {
      sheetFormat: sheet.format,
      scaleLabel: art.scaleLabel,
      displayUnit: art.displayUnit,
      viewCount: art.viewCount,
      dimensionCount: art.dimensionCount,
      sectionHatchLineCount: art.sectionHatchLineCount,
      bomRowCount: art.bomRowCount,
      ...extraMeta,
    },
    ...(pmi3dScene !== undefined ? { pmi3dScene } : {}),
    ...(pmiStackResult !== undefined ? { pmiStackResult } : {}),
  };
}

const mkC = (id: string, role: Contour2D['role'], closed: boolean, curves: readonly Curve2D[]): Contour2D => ({
  id, role, closed, nestingDepth: 0, curves,
});
const mkL = (a: readonly [number, number], b: readonly [number, number]): Curve2D => ({
  kind: 'line', start: [a[0], a[1]], end: [b[0], b[1]],
});
const mkCir = (c: readonly [number, number], radius: number): Curve2D => ({
  kind: 'circle', center: [c[0], c[1]], radius,
});
const mkPoly = (pts: readonly (readonly [number, number])[], closed: boolean): Curve2D => ({
  kind: 'polyline', points: pts.map((p) => [p[0], p[1]]), closed,
});
const mkBox = (x0: number, y0: number, x1: number, y1: number): Curve2D =>
  mkPoly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true);
const mkAxes = (id: string, r: number): Contour2D =>
  mkC(id, 'open', false, [mkL([-r, 0], [r, 0]), mkL([0, -r], [0, r])]);
const posFin = (v: number | undefined, d: number, lo = 0.1): number => Math.max(lo, finiteOr(v, d));

function buildBench2DDocument(
  name: string,
  cutContours: readonly Contour2D[],
  penContours: readonly Contour2D[],
  constrContours: readonly Contour2D[],
): Export2DDocument {
  const layers: Layer2D[] = [
    ...(cutContours.length > 0 ? [{ name: 'CUT', operation: 'cut' as const, contours: cutContours }] : []),
    ...(penContours.length > 0 ? [{ name: 'PEN', operation: 'pen' as const, contours: penContours }] : []),
    ...(constrContours.length > 0 ? [{ name: 'CONSTRUCTION', operation: 'construction' as const, contours: constrContours }] : []),
  ];
  return { name, precisionProfile: 'machining', units: 'mm', bounds: computeDocumentBounds(layers, 0.05), layers };
}

function evaluateMechanismsBench(params: HlrPreviewRequestParams): {
  readonly title: string;
  readonly doc: Export2DDocument;
  readonly report: MachineryMechanismsReportPayload;
} {
  const req: MachineryMechanismsRequestParams = params.mechanisms ?? {
    mode: 'four-bar',
    camLaw: 'cycloidal',
    crankRpm: 120,
    boltClass: '10.9',
    boltLubrication: 'dry-black-oxide',
    boltExternalLoadN: 20000,
    shaftDiameterMm: 25,
    shaftTorqueNm: 120,
  };
  const omega = Math.max(0.1, finiteOr(req.crankRpm, 120)) * (Math.PI / 30);
  const cutContours: Contour2D[] = [];
  const penContours: Contour2D[] = [];
  const constrContours: Contour2D[] = [];
  const baseReport = {
    mode: req.mode,
    passed: true,
    ...mapProps(
      null,
      [
        'grashofClass', 'minTransmissionAngleDeg', 'crankSliderStrokeMm', 'quickReturnRatio',
        'camMaxPressureAngleDeg', 'camMinConvexRadiusMm', 'boltStiffnessFactorC',
        'boltSeparationFactorN0', 'boltProofUtilizationPct', 'boltMinEngagementAlMm',
        'shaftTwistDegPerM', 'keyShearSafetyFactor', 'keyCrushingSafetyFactor',
      ],
      null,
    ),
    camHasUndercut: false,
    governingKeyMode: 'none',
    warnings: [],
    calculationSheetMarkdown: '',
  } as unknown as MachineryMechanismsReportPayload;
  const mkKinReport = (
    title: string,
    mode: 'four-bar' | 'crank-slider' | 'radial-cam',
    kinematicsSummaryLines: readonly string[],
    extra: Partial<MachineryMechanismsReportPayload>,
  ): { readonly title: string; readonly report: MachineryMechanismsReportPayload } => ({
    title,
    report: {
      ...baseReport,
      ...extra,
      calculationSheetMarkdown: buildMachineryMechanismsBenchReport({ title, mode, kinematicsSummaryLines }).calculationSheetMarkdown,
    },
  });

  let out: { readonly title: string; readonly report: MachineryMechanismsReportPayload };
  if (req.mode === 'four-bar') {
    const spec = PLANAR_MECHANISM_PRESETS['grashof-crank-rocker'].fourBar;
    const sw = sweepFourBarCycle(spec, { omega2RadPerS: omega, stepCount: 72 });
    const pose = solveFourBarPose(spec, Math.PI / 3, omega, 0);
    const o4: readonly [number, number] = [spec.groundMm, 0];
    cutContours.push(mkC('four-bar-locus', 'outer', true, [mkPoly(sw.couplerLocusMm, true)]));
    penContours.push(mkC('four-bar-links', 'open', false, [
      mkL([0, 0], pose.jointAMm), mkL(pose.jointAMm, pose.jointBMm), mkL(pose.jointBMm, o4), mkL([0, 0], o4),
      mkCir([0, 0], 2.5), mkCir(o4, 2.5), mkCir(pose.jointAMm, 2.5), mkCir(pose.jointBMm, 2.5), mkCir(pose.couplerPointMm, 2),
    ]));
    constrContours.push(mkC('four-bar-crank', 'open', true, [mkCir([0, 0], spec.crankMm)]));
    out = mkKinReport(
      `Grashof 4-Bar Linkage (${sw.classification.linkageClass})`,
      'four-bar',
      [
        `4-Bar (${sw.classification.linkageClass}, L=${spec.groundMm}/${spec.crankMm}/${spec.couplerMm}/${spec.rockerMm} mm, ${req.crankRpm} RPM)`,
        `Min/Max Transmission Angle: ${sw.minTransmissionAngleDeg.toFixed(2)} / ${sw.maxTransmissionAngleDeg.toFixed(2)} deg (${sw.transmissionStatus})`,
        `Pose @ 60 deg: mu=${pose.transmissionAngleDeg.toFixed(2)} deg, w4=${pose.omega4RadPerS.toFixed(3)} rad/s, MA=${pose.mechanicalAdvantage !== null ? pose.mechanicalAdvantage.toFixed(3) : 'n/a'}`,
      ],
      {
        passed: sw.transmissionStatus === 'ok' && !sw.classification.isChangePoint,
        grashofClass: sw.classification.linkageClass,
        minTransmissionAngleDeg: sw.minTransmissionAngleDeg,
        warnings: sw.warnings,
      },
    );
  } else if (req.mode === 'crank-slider') {
    const spec = PLANAR_MECHANISM_PRESETS['offset-crank-slider'].crankSlider;
    const sw = sweepCrankSliderCycle(spec, { omega2RadPerS: omega, stepCount: 72 });
    const pose = solveCrankSliderPose(spec, Math.PI / 4, omega, 0);
    const e = spec.offsetMm ?? 0;
    const [sx, sy] = pose.sliderPinMm;
    cutContours.push(
      mkC('cs-crank', 'outer', true, [mkCir([0, 0], spec.crankRadiusMm)]),
      mkC('cs-slider', 'outer', true, [mkBox(sx - 8, sy - 5, sx + 8, sy + 5)]),
    );
    penContours.push(mkC('cs-links', 'open', false, [
      mkL([0, 0], pose.crankPinMm), mkL(pose.crankPinMm, pose.sliderPinMm),
      mkCir([0, 0], 2.5), mkCir(pose.crankPinMm, 2.5), mkCir(pose.sliderPinMm, 2.5),
    ]));
    constrContours.push(mkC('cs-rail', 'open', false, [mkL([sw.xMinMm, e], [sw.xMaxMm, e])]));
    out = mkKinReport(
      `Offset Crank-Slider (S=${sw.strokeMm.toFixed(2)} mm)`,
      'crank-slider',
      [
        `Offset Crank-Slider (r=${spec.crankRadiusMm}, l=${spec.rodLengthMm}, e=${e} mm, ${req.crankRpm} RPM)`,
        `Exact Stroke: ${sw.strokeMm.toFixed(3)} mm (+${sw.strokeDeltaOverInlineMm.toFixed(3)} mm vs 2r), Q_R=${sw.quickReturnRatio.toFixed(4)}`,
        `Peak Velocity/Accel: ${sw.peakAbsVelocityMmPerS.toFixed(1)} mm/s, ${sw.peakAbsAccelMmPerS2.toFixed(0)} mm/s^2`,
      ],
      { crankSliderStrokeMm: sw.strokeMm, quickReturnRatio: sw.quickReturnRatio, warnings: sw.warnings },
    );
  } else if (req.mode === 'radial-cam') {
    const baseCam = PLANAR_MECHANISM_PRESETS['radial-disc-cam'].radialCam;
    const law = req.camLaw === 'dwell' ? 'cycloidal' : req.camLaw;
    const cam = synthesizeRadialDiscCam({
      ...baseCam,
      omegaRadPerS: omega,
      segments: baseCam.segments.map((s) => (s.law === 'dwell' ? s : { ...s, law })),
    });
    const boreR = clampNum(finiteOr(req.shaftDiameterMm, 25) * 0.5, 4, 14);
    cutContours.push(
      mkC('cam-profile', 'outer', true, [mkPoly(cam.camProfilePointsMm, true)]),
      mkC('cam-bore', 'hole', true, [mkCir([0, 0], boreR)]),
    );
    constrContours.push(
      mkC('cam-pitch', 'open', true, [mkPoly(cam.pitchCurvePointsMm, true)]),
      mkC('cam-circles', 'open', true, [mkCir([0, 0], cam.baseRadiusMm), mkCir([0, 0], cam.primeRadiusMm)]),
    );
    out = mkKinReport(
      `Radial Disc Cam (${law})`,
      'radial-cam',
      [
        `Radial Disc Cam (${law}, Rb=${cam.baseRadiusMm} mm, rf=${cam.rollerRadiusMm} mm, lift=${cam.maxLiftMm.toFixed(1)} mm, ${req.crankRpm} RPM)`,
        `Max Pressure Angle: ${cam.maxAbsPressureAngleDeg.toFixed(2)} deg (<= 30 deg: ${cam.exceedsPressureAngleLimit ? 'FAIL' : 'PASS'})`,
        `Min Convex Cam Radius: ${cam.minConvexCamRadiusMm.toFixed(3)} mm (undercut: ${cam.hasUndercutOrCusp ? 'YES' : 'NO'})`,
      ],
      {
        passed: cam.passed,
        camMaxPressureAngleDeg: cam.maxAbsPressureAngleDeg,
        camMinConvexRadiusMm: cam.minConvexCamRadiusMm,
        camHasUndercut: cam.hasUndercutOrCusp,
        warnings: cam.warnings,
      },
    );
  } else {
    const loadN = Math.max(0, finiteOr(req.boltExternalLoadN, 20000));
    const dO = clampNum(finiteOr(req.shaftDiameterMm, 25), 6, 110);
    const torqueNm = Math.max(0, finiteOr(req.shaftTorqueNm, 120));
    const jointBase = {
      nominalDiameterMm: 10, pitchMm: 1.5, propertyClass: req.boltClass, gripLengthMm: 30,
      memberMaterial: 'steel-1018' as const, lubrication: req.boltLubrication,
      externalTensileLoadN: loadN, tappedHostMaterial: 'aluminum-6061-t6' as const, threadEngagementLengthMm: 10,
    };
    const baseJoint = evaluateBoltedJoint(jointBase);
    const bj = req.boltLubrication === 'moly-anti-seize'
      ? evaluateBoltedJoint({ ...jointBase, appliedTorqueNm: baseJoint.drySpecTorqueNm })
      : baseJoint;
    const sk = evaluateShaftKeyway({
      outerDiameterMm: dO, unsupportedLengthMm: 500, torqueNm, bendingMomentNm: torqueNm * 0.5,
      shaftMaterial: 'steel-1045-cd', hubMaterial: 'aluminum-6061-t6',
      keyEffectiveLengthMm: 32, hasKeyway: true, stiffnessTier: 'general-1.00-deg-m',
    });
    const rS = dO * 0.5, kb = sk.keySpec?.widthBMm ?? 8, kh = sk.keySpec?.heightHMm ?? 7, kt1 = sk.keySpec?.shaftGrooveDepthT1Mm ?? 4;
    cutContours.push(
      mkC('shaft-od', 'outer', true, [mkCir([0, 0], rS)]),
      mkC('hub-od', 'outer', true, [mkCir([0, 0], rS * 1.9)]),
      mkC('parallel-key', 'outer', true, [mkBox(-kb * 0.5, rS - kt1, kb * 0.5, rS - kt1 + kh)]),
    );
    const bx = rS * 3.4;
    penContours.push(mkC('bolt-frustum', 'open', false, [
      mkBox(bx - 5, -15, bx + 5, 15),
      mkL([bx - 7.5, 15], [bx - 16.16, 0]), mkL([bx + 7.5, 15], [bx + 16.16, 0]),
      mkL([bx - 7.5, -15], [bx - 16.16, 0]), mkL([bx + 7.5, -15], [bx + 16.16, 0]),
    ]));
    constrContours.push(mkAxes('shaft-axes', rS * 2.1));
    const title = `Bolted Joint (M10 Cl.${req.boltClass}) & Shaft (Ø${dO.toFixed(1)} mm)`;
    const rep = buildMachineryMechanismsBenchReport({ title, mode: 'bolted-joint-shaft', boltedJoint: bj, shaftKeyway: sk });
    out = {
      title,
      report: {
        ...baseReport,
        passed: rep.passed,
        ...mapProps(bj, [
          ['boltStiffnessFactorC', 'jointStiffnessFactorC'],
          ['boltSeparationFactorN0', 'separationSafetyFactorN0'],
          ['boltProofUtilizationPct', 'proofUtilizationPct'],
          ['boltMinEngagementAlMm', 'minThreadEngagementMm'],
        ]),
        ...mapProps(sk, [
          ['shaftTwistDegPerM', 'twistDegPerMeter'],
          'keyShearSafetyFactor', 'keyCrushingSafetyFactor', 'governingKeyMode',
        ]),
        warnings: rep.warnings,
        calculationSheetMarkdown: rep.calculationSheetMarkdown,
      } as MachineryMechanismsReportPayload,
    };
  }

  return { ...out, doc: buildBench2DDocument(`mechanisms-${req.mode}`, cutContours, penContours, constrContours) };
}

function evaluateSpringsBench(params: HlrPreviewRequestParams): {
  readonly title: string;
  readonly doc: Export2DDocument;
  readonly report: MachinerySpringsReportPayload;
} {
  const req: MachinerySpringsRequestParams = params.springs ?? {
    mode: 'helical-compression',
    wireMaterialId: 'music-wire-a228',
    bellevilleMaterialId: '51CrV4-spring-steel',
    torsionDirection: 'wind-up',
    wireDiameterMm: 2.5,
    meanCoilDiameterMm: 20,
    freeLengthMm: 60,
    bellevilleOuterDiameterMm: 50,
    bellevilleH0OverTRatio: 0.6,
    bellevilleParallelCount: 1,
  };
  const cutContours: Contour2D[] = [];
  const penContours: Contour2D[] = [];
  const constrContours: Contour2D[] = [];
  const mkRep = (
    sourceTag: MachinerySpringsReportPayload['sourceTag'],
    staticSafetyFactor: number,
    fatigueSafetyFactor: number,
    outerEnvelopeWidthMm: number,
    outerEnvelopeHeightMm: number,
    rep: ReturnType<typeof buildSpringsBenchReport>,
    extra: Partial<MachinerySpringsReportPayload>,
  ): MachinerySpringsReportPayload => ({
    mode: req.mode,
    passed: rep.passed,
    sourceTag,
    ...mapProps(
      null,
      [
        'springRateNPerMm', 'wahlFactorKw', 'bucklingSafetyFactor', 'surgeHarmonicRatio',
        'arborClearanceMm', 'bellevilleRegime', 'stackForceLoadingN', 'hysteresisBandwidthPct',
      ],
      null,
    ),
    staticSafetyFactor,
    fatigueSafetyFactor,
    outerEnvelopeWidthMm,
    outerEnvelopeHeightMm,
    warnings: rep.warnings,
    calculationSheetMarkdown: rep.calculationSheetMarkdown,
    reportJson: rep.reportJson,
    ...extra,
  }) as MachinerySpringsReportPayload;

  let title: string;
  let report: MachinerySpringsReportPayload;
  if (req.mode === 'helical-compression') {
    const d = posFin(req.wireDiameterMm, 2.5);
    const D = posFin(req.meanCoilDiameterMm, 20, d * 1.6);
    const na = posFin(req.activeCoils, 8, 1);
    const l0 = posFin(req.freeLengthMm, 60, d * (na + 2) + 0.5);
    const solidDefl = l0 - d * (na + 2);
    const yMax = req.maxDeflectionMm ?? (solidDefl > 16 ? 16 : Math.max(0.5, solidDefl * 0.5));
    const res = evaluateHelicalCompressionSpring({
      wireDiameterMm: d,
      meanCoilDiameterMm: D,
      activeCoils: na,
      freeLengthMm: l0,
      endType: 'squared-ground',
      endFixity: 'fixed-parallel-flat',
      materialId: req.wireMaterialId,
      customMaterial: req.customWireMaterial,
      minDeflectionMm: req.minDeflectionMm ?? Math.min(4, yMax * 0.25),
      maxDeflectionMm: yMax,
      excitationFreqHz: req.excitationFreqHz ?? 10,
      isGuided: req.isGuided ?? false,
    });
    const w = res.outerDiameterMm;
    const steps = clampNum(Math.round(na), 4, 24) * 2;
    const zig: [number, number][] = Array.from({ length: steps + 1 }, (_, i) => [
      i % 2 === 0 ? d * 0.5 : w - d * 0.5,
      d * 0.5 + ((l0 - d) * i) / steps,
    ]);
    cutContours.push(mkC('spr-comp-env', 'outer', true, [mkBox(0, 0, w, l0)]));
    penContours.push(
      mkC('spr-comp-coils', 'open', false, [
        mkPoly(zig, false),
        mkL([0, res.solidHeightMm], [w, res.solidHeightMm]),
        mkL([0, Math.max(0, l0 - res.maxDeflectionMm)], [w, Math.max(0, l0 - res.maxDeflectionMm)]),
      ]),
    );
    constrContours.push(mkC('spr-comp-axis', 'open', false, [mkL([w * 0.5, 0], [w * 0.5, l0])]));
    title = `Helical Compression Spring (d=${d.toFixed(2)}, D=${D.toFixed(1)}, L0=${l0.toFixed(1)} mm)`;
    report = mkRep(
      res.sourceTag,
      res.staticSafetyFactorWahl,
      res.goodmanSafetyFactor,
      w,
      l0,
      buildSpringsBenchReport({ title, mode: 'helical-compression', compression: res }),
      {
        springRateNPerMm: res.springRateNPerMm,
        wahlFactorKw: res.wahlFactorKw,
        bucklingSafetyFactor: res.bucklingSafetyFactor,
        surgeHarmonicRatio: res.surgeHarmonicRatio,
      },
    );
  } else if (req.mode === 'helical-torsion') {
    const d = posFin(req.wireDiameterMm, 2.0);
    const D = posFin(req.meanCoilDiameterMm, 12, d * 1.6);
    const arbor = req.arborDiameterMm !== undefined ? req.arborDiameterMm : Math.min(8.5, (D - d) * 0.85);
    const res = evaluateHelicalTorsionSpring({
      wireDiameterMm: d,
      meanCoilDiameterMm: D,
      bodyCoils: posFin(req.activeCoils, 8, 1),
      leg1LengthMm: 20,
      leg2LengthMm: 20,
      materialId: req.wireMaterialId,
      customMaterial: req.customWireMaterial,
      minTorqueNmm: req.minTorqueNmm ?? 100,
      maxTorqueNmm: req.maxTorqueNmm ?? 700,
      loadingDirection: req.torsionDirection,
      arborDiameterMm: arbor,
    });
    const rOut = (D + d) * 0.5;
    cutContours.push(
      mkC('spr-tors-od', 'outer', true, [mkCir([0, 0], rOut)]),
      mkC('spr-tors-id', 'hole', true, [mkCir([0, 0], (D - d) * 0.5)]),
    );
    const penCurves: Curve2D[] = [mkCir([0, 0], Math.max(0.1, res.deflectedInnerDiameterMm * 0.5))];
    if (arbor !== null && arbor > 0 && arbor * 0.5 < rOut) penCurves.push(mkCir([0, 0], arbor * 0.5));
    penContours.push(mkC('spr-tors-deflected', 'open', true, penCurves));
    constrContours.push(mkAxes('spr-tors-axes', rOut));
    title = `Helical Torsion Spring (${req.torsionDirection}, d=${d.toFixed(2)}, D=${D.toFixed(1)} mm)`;
    report = mkRep(
      res.sourceTag,
      res.staticSafetyFactor,
      res.goodmanSafetyFactor,
      D + d,
      D + d,
      buildSpringsBenchReport({ title, mode: 'helical-torsion', torsion: res }),
      {
        springRateNPerMm: res.angularRateNmmPerDeg,
        wahlFactorKw: res.innerCurvatureKi,
        arborClearanceMm: res.arborClearanceMm,
      },
    );
  } else {
    const de = posFin(req.bellevilleOuterDiameterMm, 50, 5);
    const di = req.bellevilleInnerDiameterMm ?? de * (25.4 / 50);
    const t = posFin(req.bellevilleThicknessMm, 2.0);
    const ratio = posFin(req.bellevilleH0OverTRatio, 0.6, 0.05);
    const h0 = t * ratio;
    const np = Math.round(posFin(req.bellevilleParallelCount, 1, 1));
    const ns = Math.round(posFin(req.bellevilleSeriesCount, 4, 1));
    const res = evaluateBellevilleDiscSpring({
      outerDiameterMm: de,
      innerDiameterMm: di,
      thicknessMm: t,
      freeConeHeightMm: h0,
      minDiscDeflectionMm: req.bellevilleMinDeflectionMm ?? h0 * (0.2 / 1.2),
      maxDiscDeflectionMm: req.bellevilleMaxDeflectionMm ?? h0 * (0.8 / 1.2),
      materialId: req.bellevilleMaterialId,
      customMaterial: req.customBellevilleMaterial,
      parallelCount: np,
      seriesCount: ns,
      coneFrictionMuM: req.coneFrictionMuM ?? 0.05,
      edgeFrictionMuR: req.edgeFrictionMuR ?? 0.03,
      guideRodDiameterMm: req.guideRodDiameterMm !== undefined ? req.guideRodDiameterMm : di - 0.6,
      housingBoreDiameterMm: req.housingBoreDiameterMm !== undefined ? req.housingBoreDiameterMm : de + 0.6,
    });
    const h = res.stackFreeHeightMm;
    const ro = de * 0.5;
    const ri = di * 0.5;
    cutContours.push(mkC('spr-bel-env', 'outer', true, [mkBox(-ro, 0, ro, h)]));
    const stageH = h / ns;
    const penCurves: Curve2D[] = [mkL([-ro, res.stackSolidHeightMm], [ro, res.stackSolidHeightMm])];
    for (let i = 0; i < Math.min(ns, 8); i++) {
      const y0 = i * stageH;
      const y1 = y0 + stageH;
      const yOut = i % 2 === 0 ? y0 : y1;
      const yIn = i % 2 === 0 ? y1 : y0;
      penCurves.push(mkL([-ro, yOut], [-ri, yIn]), mkL([ri, yIn], [ro, yOut]));
    }
    penContours.push(mkC('spr-bel-cones', 'open', false, penCurves));
    constrContours.push(mkC('spr-bel-axis', 'open', false, [mkL([0, 0], [0, h])]));
    title = `Belleville Disc Stack (${String(np)}P x ${String(ns)}S, De=${de.toFixed(1)} mm, h0/t=${ratio.toFixed(2)})`;
    report = mkRep(
      res.sourceTag,
      res.staticOmSafetyFactor,
      res.governingFatigueFactor,
      de,
      h,
      buildSpringsBenchReport({ title, mode: 'belleville-disc-stack', belleville: res }),
      {
        springRateNPerMm: res.discTangentStiffnessAtMaxNPerMm,
        bellevilleRegime: res.regime,
        stackForceLoadingN: res.stackForceLoadingN,
        hysteresisBandwidthPct: res.hysteresisBandwidthPct,
      },
    );
  }
  return { title, doc: buildBench2DDocument(`springs-${req.mode}`, cutContours, penContours, constrContours), report };
}

function evaluateBearingsBench(params: HlrPreviewRequestParams): {
  readonly title: string;
  readonly doc: Export2DDocument;
  readonly report: MachineryBearingsReportPayload;
} {
  const req = params.bearings;
  const mode = req?.mode ?? 'full-bearing-workbench';
  const bearingId = req?.bearingId ?? '7008-C-15deg';
  const fr = Math.max(0, finiteOr(req?.radialLoadN, 2200));
  const fa = finiteOr(req?.axialLoadN, 800);
  const innerRingTempC = finiteOr(req?.innerRingTempC, 50);
  const outerRingTempC = finiteOr(req?.outerRingTempC, 44);
  const shaftTempC = req?.shaftTempC !== undefined ? finiteOr(req.shaftTempC, innerRingTempC) : req?.innerRingTempC === undefined ? 48 : innerRingTempC;
  const housingTempC = req?.housingTempC !== undefined ? finiteOr(req.housingTempC, outerRingTempC) : req?.outerRingTempC === undefined ? 44 : outerRingTempC;
  const wb = buildBearingWorkbench({
    mode,
    life: {
      bearingId,
      radialLoadN: fr,
      axialLoadN: Math.abs(fa),
      speedRpm: posFin(req?.speedRpm, 6000, 1),
      lubricantId: req?.lubricantId ?? 'iso-vg-32',
      operatingTempC: finiteOr(req?.operatingTempC, 65),
      contaminationClass: req?.contaminationClass ?? 'normal-cleanliness',
      reliabilityPct: req?.reliabilityPct ?? 90,
      targetLifeHours: req?.targetLifeHours ?? 10000,
      ...omitUndef({ measuredViscosityMm2PerS: req?.measuredViscosityMm2PerS, customBearing: req?.customBearing }),
    },
    preload: {
      bearingId,
      arrangement: req?.arrangement ?? 'DB',
      bearingSpanMm: posFin(req?.bearingSpanMm, 100, 1),
      overhangMm: req?.overhangMm ?? 40,
      shaftMaterialId: 'steel-52100-4140',
      housingMaterialId: req?.housingMaterialId ?? 'steel-52100-4140',
      shaftInterferenceMm: finiteOr(req?.shaftInterferenceMm, 0.01),
      housingInterferenceMm: finiteOr(req?.housingInterferenceMm, 0),
      innerRingTempC,
      outerRingTempC,
      shaftTempC,
      housingTempC,
      initialPreloadN: Math.max(0, finiteOr(req?.initialPreloadN, 450)),
      externalRadialLoadN: fr,
      externalAxialLoadN: fa,
      ...omitUndef({ initialRadialClearanceMm: req?.initialRadialClearanceMm, customMaterial: req?.customThermalMaterial }),
    },
  });
  const toC = (list: readonly BearingSchematicPolyline2D[], role: Contour2D['role']): Contour2D[] =>
    list.map((p) => mkC(p.id, p.closed ? role : 'open', p.closed, [mkPoly(p.points, p.closed)]));
  const s = wb.schematic2D;
  const l = wb.life;
  const p = wb.preload;
  return {
    title: s.title,
    doc: buildBench2DDocument(
      `bearings-${mode}`,
      toC(s.cutPolylines, 'outer'),
      [...toC(s.penPolylines, 'outer'), ...s.penCircles.map((c) => mkC(c.id, 'outer', true, [mkCir(c.center, c.radiusMm)]))],
      toC(s.constrPolylines, 'open'),
    ),
    report: {
      mode: wb.mode,
      passed: wb.passed,
      sourceTag: wb.sourceTag,
      equivalentDynamicLoadPN: l?.equivalentDynamicLoadPN ?? null,
      basicLifeL10hHours: l?.basicRatingLifeL10hHours ?? null,
      modifiedLifeLnmhHours: l?.modifiedRatingLifeLnmhHours ?? null,
      viscosityRatioKappa: l?.viscosityRatioKappaRaw ?? null,
      lifeFactorAIso: l?.lifeModificationFactorAIso ?? null,
      staticSafetyFactorS0: l?.staticSafetyFactorS0 ?? null,
      speedRatio: l?.speedRatio ?? null,
      effectiveSpreadMm: p?.effectiveSpreadMm ?? null,
      operatingRadialClearanceMm: p?.operatingRadialClearanceMm ?? null,
      effectiveHousingInterferenceMm: p?.effectiveHousingInterferenceMm ?? null,
      thermalPreloadForceN: p?.thermalPreloadForceN ?? null,
      preloadLiftoffForceN: p?.preloadLiftoffForceN ?? null,
      bearingAAxialLoadN: p?.bearingAAxialLoadN ?? null,
      bearingBAxialLoadN: p?.bearingBAxialLoadN ?? null,
      outerEnvelopeWidthMm: s.widthMm,
      outerEnvelopeHeightMm: s.heightMm,
      warnings: wb.warnings,
      calculationSheetMarkdown: wb.calculationSheetMarkdown,
      reportJson: wb.reportJson,
    },
  };
}

function makeBenchHlrPreview(
  params: HlrPreviewRequestParams,
  title: string,
  doc: Export2DDocument,
  extra: Pick<HlrPreviewPayload, 'mechanismsReport' | 'springsReport' | 'bearingsReport'>,
): HlrPreviewPayload {
  const edgeCount = doc.layers.reduce((acc, l) => acc + l.contours.length, 0);
  return {
    title,
    source: params.source,
    convention: params.convention,
    includeHiddenLines: params.includeHiddenLines,
    svgPreview: exportLightburnSvg(doc, 8, 0.45).content,
    views: [{ view: 'front', visibleEdgeCount: edgeCount, hiddenEdgeCount: 0, deduplicatedHiddenCount: 0 }],
    bounds2D: bboxSpan2D(doc.bounds),
    totalVisibleEdges: edgeCount,
    totalHiddenEdges: 0,
    ...extra,
  };
}

function exportBenchHlrArtifact(
  format: HlrPackageExportFormat,
  doc: Export2DDocument,
  slug: string,
  label: string,
  mode: string,
  statusTag: string,
  md: string,
): HlrPackageExportPayload {
  if (format === 'hlr-svg') {
    const c = exportLightburnSvg(doc, 8, 0.35).content;
    return makeHlrTextArtifact(`${slug}.svg`, 'svg', c, `${label} 1:1 SVG (${mode}, ${String(c.length)} B)`);
  }
  if (format === 'hlr-dxf') {
    const c = exportAc1015Dxf(doc).content;
    return makeHlrTextArtifact(`${slug}.dxf`, 'dxf', c, `${label} 1:1 DXF AC1015 (${mode}, ${String(c.length)} B)`);
  }
  return makeHlrTextArtifact(`${slug}-calc-sheet.md`, 'md', md, `${label} Calc Sheet MD (${mode}, ${statusTag}, ${String(md.length)} B)`);
}

const resolveHlrPartLabel = (ds: HlrPreviewRequestParams['drawingSheet'], title: string): string =>
  [ds?.partNumber?.trim(), ds?.title?.trim() || title].filter(Boolean).join(' - ');

const resolveHlrSheetIdx = (ds: HlrPreviewRequestParams['drawingSheet'], count: number): number =>
  clampNum(Math.trunc(ds?.previewSheetIndex ?? 0), 0, count - 1);

export function handleGenerateHlrPreview(params: HlrPreviewRequestParams): HlrPreviewPayload {
  if (params.source === 'mechanisms-bench') {
    const { title, doc, report } = evaluateMechanismsBench(params);
    return makeBenchHlrPreview(params, title, doc, { mechanismsReport: report });
  }
  if (params.source === 'springs-belleville-bench') {
    const { title, doc, report } = evaluateSpringsBench(params);
    return makeBenchHlrPreview(params, title, doc, { springsReport: report });
  }
  if (params.source === 'bearing-life-preload-bench') {
    const { title, doc, report } = evaluateBearingsBench(params);
    return makeBenchHlrPreview(params, title, doc, { bearingsReport: report });
  }
  if (params.views.length === 0) {
    throw new RangeError('Select at least one orthographic or isometric view before generating HLR.');
  }
  return withHlrTargetShape(params.source, ({ kernel: k, shapeId, title, bbox, droHoles, bomRows, materialName }) => {
    const ds = params.drawingSheet;
    if (ds?.enabled === true) {
      if (isPhase2DrawingRequested(params)) {
        const pack = buildMultiSheetDrawingForTarget(k, shapeId, title, bbox, params, droHoles, bomRows, materialName);
        const idx = resolveHlrSheetIdx(ds, pack.sheets.length);
        const activeSheet = pack.sheets[idx]!;
        let pmi3dScene: Pmi3DAnnotationScene | undefined;
        let pmiStackResult: PmiToleranceStackLinkResult | undefined;
        const pmiReq = ds.pmi3d;
        if (pmiReq?.enabled === true) {
          const profile = resolveHlrProfile(params.source);
          const partLabel = resolveHlrPartLabel(ds, title);
          const unified = buildUnifiedMbdPmiPayload(k, shapeId, partLabel, profile, ds);
          pmi3dScene = extractPmi3DAnnotationsFromBRep(k, shapeId, {
            partName: partLabel,
            precisionProfile: profile,
            pmi: unified.pmi,
            featureOfSizeByFrameId: unified.featureOfSizeByFrameId,
          });
          pmiStackResult = evaluatePmiLinkedToleranceStack(
            buildDefaultMbdStackBindingsFromScene(pmi3dScene, {
              gapAxis: pmiReq.gapAxis,
              ...omitUndef({ fosActualMm: pmiReq.fosActualMm }),
              lslMm: pmiReq.lslMm,
              uslMm: pmiReq.uslMm,
            }),
          );
        }
        return buildDrawingHlrPreview(
          title,
          params,
          activeSheet.svg,
          activeSheet.sheet,
          pack.primary,
          {
            sheetCount: pack.sheetCount,
            previewSheetIndex: idx,
            gdtFrameCount: pack.gdtFrameCount,
            datumFeatureCount: pack.datumFeatureCount,
            droHoleCount: pack.droHoleCount,
          },
          pmi3dScene,
          pmiStackResult,
        );
      }
      const art = buildTechnicalDrawingForTarget(k, shapeId, title, bbox, params, bomRows, materialName);
      return buildDrawingHlrPreview(title, params, art.svg, art.sheet, art);
    }
    const hlr = buildHlrMultiView(k, shapeId, title, params);
    let totalVisibleEdges = 0;
    let totalHiddenEdges = 0;
    const views = hlr.views.map(({ view, visibleEdgeCount, hiddenEdgeCount, deduplicatedHiddenCount }) => {
      totalVisibleEdges += visibleEdgeCount;
      totalHiddenEdges += hiddenEdgeCount;
      return { view, visibleEdgeCount, hiddenEdgeCount, deduplicatedHiddenCount };
    });
    return {
      title,
      source: params.source,
      convention: params.convention,
      includeHiddenLines: params.includeHiddenLines,
      svgPreview: exportLightburnSvg(hlr.document, 8, 0.45).content,
      views,
      bounds2D: bboxSpan2D(hlr.document.bounds),
      totalVisibleEdges,
      totalHiddenEdges,
    };
  });
}

const HLR_MIMES = {
  svg: 'image/svg+xml;charset=utf-8',
  dxf: 'application/dxf;charset=utf-8',
  md: 'text/markdown;charset=utf-8',
  json: 'application/json;charset=utf-8',
  step: 'application/step;charset=utf-8',
} as const;

function makeHlrTextArtifact(
  filename: string,
  mimeKind: keyof typeof HLR_MIMES,
  payloadText: string,
  summary: string,
): HlrPackageExportPayload {
  return { filename, mimeType: HLR_MIMES[mimeKind], payloadText, bytes: payloadText.length, summary };
}

export function handleExportHlrOrSetupPackage(
  format: HlrPackageExportFormat,
  params: HlrPreviewRequestParams,
): HlrPackageExportPayload {
  if (params.source === 'mechanisms-bench') {
    const { doc, report } = evaluateMechanismsBench(params);
    return exportBenchHlrArtifact(format, doc, `mechanisms-${report.mode}`, 'Mechanisms', report.mode, report.passed ? 'PASS' : 'WARN', report.calculationSheetMarkdown);
  }
  if (params.source === 'springs-belleville-bench') {
    const { doc, report } = evaluateSpringsBench(params);
    return exportBenchHlrArtifact(format, doc, `springs-${report.mode}`, 'Springs', report.mode, report.passed ? 'PASS' : 'FAIL', report.calculationSheetMarkdown);
  }
  if (params.source === 'bearing-life-preload-bench') {
    const { doc, report } = evaluateBearingsBench(params);
    return exportBenchHlrArtifact(format, doc, `bearings-${report.mode}`, 'Bearings', report.mode, report.passed ? 'PASS' : 'FAIL', report.calculationSheetMarkdown);
  }
  if (params.views.length === 0) {
    throw new RangeError('Select at least one orthographic or isometric view before exporting HLR.');
  }
  return withHlrTargetShape(params.source, ({ kernel: k, shapeId, title, bbox, droHoles, bomRows, materialName }) => {
    const slug = slugifyName(title, 'part', true);
    if (format === 'step-ap242-pmi') {
      const ds = params.drawingSheet;
      const profile = resolveHlrProfile(params.source);
      const partLabel = resolveHlrPartLabel(ds, title);
      const unified = buildUnifiedMbdPmiPayload(k, shapeId, partLabel, profile, ds);
      const res = exportStepAp242WithSemanticPmi(k, shapeId, {
        partName: partLabel,
        precisionProfile: profile,
        pmi: unified.pmi,
        includeCaxIf: true,
      });
      if (!res.syntaxAudit.valid || !res.pmiAudit.valid) {
        throw new Error(`STEP AP242 + PMI export verification failed: ${[...res.syntaxAudit.errors, ...res.pmiAudit.errors].join('; ')}`);
      }
      return makeHlrTextArtifact(
        `${slug}-ap242-pmi.step`,
        'step',
        res.stepText,
        `STEP AP242 + PMI (${String(res.payload.datums.length)} datums, ${String(res.payload.frames.length)} FCFs, CAx-IF GVP v4.6, ${String(res.stepText.length)} B)`,
      );
    }
    if (format === 'drawing-pdf' || format === 'drawing-svg' || format === 'drawing-dxf') {
      const makeDrawingPayload = (
        fmtSlug: string,
        suffix: string,
        pdfSrc: Uint8Array,
        svgText: string,
        dxfText: string,
        pdfLabel: string,
        vecPrefix: string,
        metaSummary: string,
        bomRowCount: number,
      ): HlrPackageExportPayload => {
        const stem = `${slug}-drawing-${fmtSlug}${suffix}`;
        if (format === 'drawing-pdf') {
          const bytes = toExactUint8Array(pdfSrc);
          return {
            filename: `${stem}.pdf`,
            mimeType: 'application/pdf',
            payloadText: '',
            payloadBytes: bytes,
            bytes: bytes.byteLength,
            summary: `${pdfLabel} (${metaSummary}, ${String(bomRowCount)} BOM)`,
          };
        }
        return format === 'drawing-svg'
          ? makeHlrTextArtifact(`${stem}.svg`, 'svg', svgText, `${vecPrefix} SVG (${metaSummary})`)
          : makeHlrTextArtifact(`${stem}.dxf`, 'dxf', dxfText, `${vecPrefix} DXF AC1015 (${metaSummary})`);
      };
      if (isPhase2DrawingRequested(params)) {
        const pack = buildMultiSheetDrawingForTarget(k, shapeId, title, bbox, params, droHoles, bomRows, materialName);
        const art = pack.primary;
        const idx = resolveHlrSheetIdx(params.drawingSheet, pack.sheets.length);
        const activeSheet = pack.sheets[idx]!;
        return makeDrawingPayload(
          art.sheet.format.toLowerCase(),
          format === 'drawing-pdf' ? `-${String(pack.sheetCount)}sh` : `-s${String(idx + 1)}`,
          pack.multiPagePdfBytes,
          activeSheet.svg,
          activeSheet.dxf,
          '1:1 Multi-Sheet PDF 1.4',
          `Drawing Sheet ${String(idx + 1)}`,
          `${art.sheet.format}, ${String(pack.sheetCount)} sheets, ${String(pack.gdtFrameCount)} GD&T, ${String(pack.droHoleCount)} DRO`,
          art.bomRowCount,
        );
      }
      const art = buildTechnicalDrawingForTarget(k, shapeId, title, bbox, params, bomRows, materialName);
      return makeDrawingPayload(
        art.sheet.format.toLowerCase(),
        '',
        art.pdfBytes,
        art.svg,
        art.dxf,
        '1:1 PDF 1.4',
        'Drawing',
        `${art.sheet.format}, ${art.scaleLabel}, ${String(art.viewCount)} views, ${String(art.dimensionCount)} dims`,
        art.bomRowCount,
      );
    }
    const hlr = buildHlrMultiView(k, shapeId, title, params);
    const hlrStem = `${slug}-hlr-${params.convention}`;
    const hlrSvg = format === 'hlr-dxf' ? '' : exportLightburnSvg(hlr.document, 8, 0.35).content;
    const hlrDxf = format === 'hlr-svg' ? '' : exportAc1015Dxf(hlr.document).content;
    if (format === 'hlr-svg' || format === 'hlr-dxf') {
      const isSvg = format === 'hlr-svg';
      const content = isSvg ? hlrSvg : hlrDxf;
      return makeHlrTextArtifact(
        `${hlrStem}.${isSvg ? 'svg' : 'dxf'}`,
        isSvg ? 'svg' : 'dxf',
        content,
        `HLR ${isSvg ? 'SVG' : 'DXF AC1015'} (${params.convention}, ${String(hlr.views.length)} views, ${String(content.length)} B)`,
      );
    }

    const stepAp242 = k.exportStep(shapeId, { schema: 'AP242' });
    const hlrCompCfg = resolveCompConfigWithTree(undefined, undefined, getSessionActiveMoldComp());
    const isSm = params.source === 'active-sheet-metal';
    const sheet = buildStandardSetupSheet({
      documentTitle: title,
      partName: title,
      precisionProfileId: 'machining',
      machineMode: 'manual-knee-mill-dro',
      bbox,
      droHoles,
      materialGrade: isSm ? 'Sheet Metal Blank' : '6061-T6 Aluminum',
      stockForm: isSm ? 'plate' : 'billet',
      materialCompensation: hlrCompCfg !== undefined ? resolveMaterialCompensationConfig(hlrCompCfg) : null,
      notes: [
        `Orthographic HLR drawing: ${params.convention}, ${String(hlr.views.length)} view(s) (${params.views.join(', ')})`,
        `STEP AP242 B-Rep attached (${String(stepAp242.length)} B); manual knee-mill DRO zero (0 G-code tokens).`,
      ],
    });
    const { setupSheet, setupSheetMarkdown } = buildSetupSheetArtifacts(sheet);
    const bundle = JSON.stringify(
      {
        schemaVersion: 1,
        packageKind: 'bridgeport-dro-machining-setup-package',
        title,
        source: params.source,
        machineMode: 'manual-knee-mill-dro',
        wcsCode: 'MANUAL-DRO-ZERO',
        convention: params.convention,
        views: hlr.views.map(({ view, visibleEdgeCount, hiddenEdgeCount }) => ({ view, visibleEdgeCount, hiddenEdgeCount })),
        droHoleCount: droHoles.length,
        setupSheet,
        setupSheetMarkdown,
        artifacts: {
          stepAp242Filename: `${slug}-ap242.step`,
          stepAp242Bytes: stepAp242.length,
          hlrSvgFilename: `${hlrStem}.svg`,
          hlrSvgBytes: hlrSvg.length,
          hlrDxfFilename: `${hlrStem}.dxf`,
          hlrDxfBytes: hlrDxf.length,
        },
        stepAp242,
        hlrSvg,
        hlrDxf,
      },
      null,
      2,
    );
    return makeHlrTextArtifact(
      `${slug}-bridgeport-dro-package.json`,
      'json',
      bundle,
      `Bridgeport DRO Package (MANUAL-DRO-ZERO, ${String(droHoles.length)} holes, AP242 + HLR SVG/DXF, 0 G-code)`,
    );
  });
}

function exportMesh3DArtifact(
  fmt: 'stl' | '3mf',
  primary: { readonly name: string; readonly mesh: TessellatedMesh },
  allSolids: readonly { readonly name: string; readonly mesh: TessellatedMesh }[],
  docTitle: string,
  compOrShrinkOpt: { readonly compensation?: MaterialCompensationConfig; readonly shrink?: ShrinkScaleConfig },
) {
  return fmt === 'stl'
    ? {
        stl: exportStl(primary.mesh, { format: 'binary', solidName: primary.name, ...compOrShrinkOpt, requireWatertight: false }),
        threeMf: null,
      }
    : {
        stl: null,
        threeMf: exportThreeMf(allSolids, { title: docTitle, ...compOrShrinkOpt, requireWatertight: false }),
      };
}

function handleExportTier13D(
  params: Tier1Export3DRequestParams,
): { readonly payload: Tier1Export3DResultPayload; readonly transferables: Transferable[] } {
  const activeSession = requireSession();
  const evaluation = activeSession.evaluate();
  const docName = evaluation.state.name || 'Part1';
  const baseName = slugifyName(docName, 'Part1');

  const activeSolids = findVisibleSolids(evaluation, params.featureId);
  const primarySolid = activeSolids[0];
  if (primarySolid === undefined || primarySolid.mesh === null) {
    throw new Error('No visible solid body is available for 3D interchange export.');
  }

  // OR-03 / OR-16 material compensation & Double-Compensation Guard resolution
  const activeMoldComp = getActiveMoldCompForExport(evaluation, params.featureId);
  let shrinkConfig: ShrinkScaleConfig | undefined;
  let compConfig = resolveCompConfigWithTree(
    params.compensation,
    params.materialId,
    activeMoldComp,
    params.allowDoubleCompensationOverride,
  );
  if (params.compensation === undefined && (params.customShrinkLCadMm !== undefined || params.customShrinkLMetalMm !== undefined)) {
    const lCad = params.customShrinkLCadMm ?? 0;
    const lMet = params.customShrinkLMetalMm ?? 0;
    if (!Number.isFinite(lCad) || lCad <= 0 || !Number.isFinite(lMet) || lMet <= 0) {
      throw new RangeError('Custom casting shrink calibration requires positive L_cad and L_metal (mm).');
    }
    const sTotal = lCad / lMet;
    if (activeMoldComp !== undefined) {
      compConfig = {
        enabled: true,
        customScale: [sTotal, sTotal, sTotal],
        provenance: 'owner-calibrated',
        alreadyCompensatedInTree: activeMoldComp,
        ...(params.allowDoubleCompensationOverride === true ? { allowDoubleCompensationOverride: true } : {}),
      };
    } else {
      compConfig = undefined;
      shrinkConfig = { customScale: [sTotal, sTotal, sTotal], source: 'shop-measured' };
    }
  } else if (
    params.compensation === undefined &&
    (params.materialId === undefined || params.materialId === 'none') &&
    params.shrinkPresetId !== undefined &&
    params.shrinkPresetId !== 'none'
  ) {
    if (activeMoldComp !== undefined) {
      compConfig = resolveCompConfigWithTree(undefined, params.shrinkPresetId, activeMoldComp, params.allowDoubleCompensationOverride);
    } else {
      compConfig = undefined;
      shrinkConfig = { presetId: params.shrinkPresetId };
    }
  }

  const resinPreset =
    params.resinChordPresetId !== undefined
      ? RESIN_PRINTER_CHORD_PRESETS[params.resinChordPresetId]
      : undefined;

  const resolveExportMesh = (featureId: FeatureId, fallback: TessellatedMesh): TessellatedMesh =>
    resolveResinExportMesh(activeSession, featureId, fallback, resinPreset);

  const compOrShrinkOpt =
    compConfig !== undefined
      ? { compensation: compConfig }
      : shrinkConfig !== undefined
        ? { shrink: shrinkConfig }
        : {};

  switch (params.format) {
    case 'stl':
    case '3mf': {
      const { stl, threeMf } = exportMesh3DArtifact(
        params.format,
        { name: primarySolid.name, mesh: resolveExportMesh(primarySolid.id, primarySolid.mesh) },
        activeSolids.map((f) => ({ name: f.name, mesh: resolveExportMesh(f.id, f.mesh!) })),
        docName,
        compOrShrinkOpt,
      );
      const meshRes = stl ?? threeMf!;
      const { bytes, buffer } = packBinaryTransfer(meshRes.payload);
      const { compensation: resolvedComp, shrink } = meshRes;
      const shrinkTag = formatCompShrinkTag(resolvedComp, shrink);
      const watertight = stl ? stl.watertightness.isWatertight : threeMf!.watertightnessReports.every((r) => r.isWatertight);
      const triangleCount = stl ? stl.triangleCount : threeMf!.totalTriangleCount;
      const chordTag = stl && resinPreset !== undefined ? `, chord ${String(resinPreset.chordToleranceMm)} mm` : '';
      return {
        payload: {
          format: params.format,
          filename: `${baseName}.${params.format}`,
          mimeType: stl ? 'application/octet-stream' : threeMf!.mimeType,
          payloadBytes: bytes,
          bytes: bytes.byteLength,
          summary: stl
            ? `STL binary (${String(triangleCount)} tris, ${watertight ? 'watertight' : 'open edges'}${shrinkTag}${chordTag})`
            : `3MF OPC (${String(threeMf!.objectCount)} object(s), ${String(triangleCount)} tris${shrinkTag})`,
          watertight,
          triangleCount,
          shrinkSummary: `${shrink.displayName} (${shrink.source})`,
          ...omitUndef({
            compensation: resolvedComp,
            doubleCompensationBlocked: resolvedComp?.doubleCompensationBlocked,
            warnings: resolvedComp?.warning !== undefined ? [resolvedComp.warning] : undefined,
          }),
        },
        transferables: [buffer],
      };
    }

    case 'setup-sheet-md':
    case 'setup-sheet-json': {
      const bbox = evaluation.boundingBox ?? { min: [0, 0, 0], max: [20, 30, 40] };
      const machineMode: SetupSheetMachineMode = params.machineMode ?? 'cnc-mill';
      const isDro = machineMode === 'manual-knee-mill-dro';
      const isCasting = machineMode === 'casting-pattern';
      const droHoles = harvestDocumentDroHoles(evaluation, bbox);
      const warnings = isDro && droHoles.length === 0 ? ['No active Hole features found — DRO table contains 0 holes.'] : [];
      const notes: string[] = [
        `Active visible bodies: ${activeSolids.map((s) => s.name).join(', ')}`,
        `Total visible volume: ${evaluation.totalVisibleVolume.toFixed(2)} mm^3`,
      ];
      if (isCasting && shrinkConfig !== undefined) {
        notes.push(
          shrinkConfig.customScale !== undefined
            ? `Shop-measured reciprocal casting scale: ${shrinkConfig.customScale[0].toFixed(5)}x`
            : `Casting shrink preset: ${shrinkConfig.presetId ?? 'none'} (Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2)`,
        );
      }
      const sheet = buildStandardSetupSheet({
        documentTitle: docName,
        partName: primarySolid.name,
        precisionProfileId: evaluation.state.precisionProfile,
        machineMode,
        bbox,
        droHoles,
        materialGrade: isCasting ? 'Investment Casting Pattern (Resin/Wax)' : '6061-T6 Aluminum',
        stockForm: isCasting ? 'casting-blank' : 'billet',
        materialCompensation: compConfig !== undefined ? resolveMaterialCompensationConfig(compConfig) : null,
        notes,
      });
      const isMd = params.format === 'setup-sheet-md';
      const text = isMd ? renderSetupSheetMarkdown(sheet) : serializeSetupSheetJson(sheet);
      const ext = isMd ? 'md' : 'json';
      return {
        payload: {
          format: params.format,
          filename: `${baseName}-${isDro ? 'bridgeport-dro' : 'setup-sheet'}.${ext}`,
          mimeType: isMd ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8',
          payloadText: text,
          bytes: text.length,
          summary: `${isDro ? `Bridgeport DRO (${String(droHoles.length)} holes, 0 G-code)` : `Setup Sheet (${machineMode})`} ${ext.toUpperCase()}`,
          machineMode,
          droHoleCount: droHoles.length,
          ...(warnings.length > 0 ? { warnings } : {}),
        },
        transferables: [],
      };
    }
  }
}

function toVdaSummary(report: SubThresholdExportWarningReport): HorologyVda4955Summary {
  return {
    thresholdMm: report.thresholdMm,
    hasWarnings: report.hasWarnings,
    subThresholdEdgeCount: report.subThresholdEdgeCount,
    subThresholdFaceCount: report.subThresholdFaceCount,
    minEdgeLengthMm: report.minEdgeLengthMm,
    advisoryMessage: report.advisoryMessage,
  };
}

function makeZAffine(angleRad: number, tx: number, ty: number, tz: number): AffineMatrix3x4 {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return [c, -s, 0, tx, s, c, 0, ty, 0, 0, 1, tz];
}

function mergeBbox(a: BoundingBox | null, b: BoundingBox): BoundingBox {
  if (a === null) return b;
  return {
    min: [
      Math.min(a.min[0], b.min[0]),
      Math.min(a.min[1], b.min[1]),
      Math.min(a.min[2], b.min[2]),
    ],
    max: [
      Math.max(a.max[0], b.max[0]),
      Math.max(a.max[1], b.max[1]),
      Math.max(a.max[2], b.max[2]),
    ],
  };
}

function createHorologyProtoCollector(k: BRepKernel) {
  const prototypes: InstancedPreviewPrototypePayload[] = [];
  const transferables: Transferable[] = [];
  let combinedBbox: BoundingBox | null = null;
  let totalTri = 0;
  let totalVert = 0;
  let totalInstances = 0;
  let maxDefl = HOROLOGY_FINE_DEFLECTION_MM;
  const push = (
    partId: string,
    shape: ShapeId,
    defl: number | null,
    ang: number,
    color: string,
    instances: readonly { readonly instanceId: string; readonly matrix3x4: AffineMatrix3x4 }[],
    roughness?: number,
    metalness?: number,
  ): void => {
    const bbox = k.getBoundingBox(shape);
    combinedBbox = mergeBbox(combinedBbox, bbox);
    const linearDeflection =
      defl ?? resolveHorologyViewportLinearDeflection(bbox, 'horology', HOROLOGY_FINE_DEFLECTION_MM);
    maxDefl = Math.max(maxDefl, linearDeflection);
    const proto = packMultiSolidPrototype(
      partId,
      k.tessellate(shape, { linearDeflection, angularDeflection: ang }),
      color,
      instances,
      transferables,
      roughness,
      metalness,
    );
    totalInstances += instances.length;
    totalTri += proto.mesh.triangleCount * instances.length;
    totalVert += proto.mesh.vertexCount * instances.length;
    prototypes.push(proto);
  };
  return {
    prototypes,
    transferables,
    push,
    bbox: (fallback: BoundingBox): BoundingBox => combinedBbox ?? fallback,
    stats: () => ({ totalTri, totalVert, totalInstances, maxDefl }),
  };
}

function requireHorologyPreset<T>(
  getMap: () => Readonly<Record<string, T>>,
  id: string,
  label: string,
  override?: T,
): T {
  const preset = override ?? getMap()[id];
  if (preset === undefined) throw new RangeError(`Unknown ${label} preset: ${String(id)}`);
  return preset;
}

const horoRefDefault = (provenanceNote: string) => ({
  provenance: 'reference-default' as const,
  normativelyVerified: false,
  provenanceNote,
});

function handleBuildHorologyPart(
  params: HorologyPartRequestParams,
): { readonly payload: HorologyPartPayload; readonly transferables: Transferable[] } {
  const k = requireKernel();
  const { kind, moduleMm, teeth, matingTeeth, thicknessMm } = params;
  const toothMode: WatchToothProfileMode = params.toothMode ?? 'epicycloid';

  if (kind === 'watch-case' || kind === 'hg3-movement' || kind === 'watch-complete') {
    const col = createHorologyProtoCollector(k);
    let totalVol = 0;
    const includeCase = kind !== 'hg3-movement';
    const includeMovement = kind !== 'watch-case';
    let wc: ReturnType<typeof buildWatchCase3D> | null = null;
    let mov: ReturnType<typeof buildWatchMovement3D> | null = null;

    try {
      wc = includeCase ? buildWatchCase3D(k, { caseDiameterMm: 40.0, lugWidthMm: 20.0 }) : null;
      mov = includeMovement ? buildWatchMovement3D(k, includeCase ? 1.1 : 0) : null;
      if (wc !== null) {
        totalVol += wc.totalVolumeMm3;
        for (const p of wc.parts) {
          col.push(p.partId, p.shapeId, 0.04, 0.2, p.colorHex, [{ instanceId: p.partId, matrix3x4: p.matrix3x4 }], p.roughness, p.metalness);
        }
      }
      if (mov !== null) {
        totalVol += mov.totalVolumeMm3;
        for (const g of mov.groups) {
          const defl = resolveHorologyViewportLinearDeflection(k.getBoundingBox(g.shapeId), 'horology', 0.015);
          col.push(g.partId, g.shapeId, defl, 0.24, g.colorHex, g.instances, g.roughness, g.metalness);
        }
      }
      disposeActiveHorologyPreview();
      const { totalTri, totalVert } = col.stats();
      const [title, depthingSummary] =
        kind === 'watch-case'
          ? ['Watch Case (Ø40mm)', '4 parts · 20 mm lugs · fluted crown']
          : [
              kind === 'hg3-movement' ? 'Full 17-Jewel Movement (Ø36.6×4.5 mm)' : 'Complete Mechanical Watch (Ø40mm + 17J)',
              `17 jewels · 4-stage train · balance · ${String(col.prototypes.length)} protos`,
            ];
      return {
        payload: {
          partId: `horo-${kind}`,
          title,
          kind,
          colorHex: '#c4ccd4',
          ...emptyMeshBuffers(),
          vertexCount: totalVert,
          triangleCount: totalTri,
          boundingBox: col.bbox({ min: [-20, -25, -2], max: [20, 25, 9] }),
          linearDeflectionMm: 0.015,
          volumeMm3: totalVol,
          isValid: (wc?.allValid ?? true) && (mov?.allValid ?? true),
          maxToleranceMm: 1e-4,
          provenance: 'classical-reference',
          normativelyVerified: false,
          provenanceNote: 'Clean-room SJ Cad mechanical watch geometry.',
          depthingSummary,
          vda4955: { thresholdMm: 0.02, hasWarnings: false, subThresholdEdgeCount: 0, subThresholdFaceCount: 0, minEdgeLengthMm: null, advisoryMessage: 'OK' },
          prototypes: col.prototypes,
        },
        transferables: col.transferables,
      };
    } finally {
      mov?.releaseAll();
      wc?.releaseAll();
    }
  }

  if (!['friction-jewel', 'micro-screw', 'stepped-arbor', 'mainplate-blank', 'mainspring-barrel'].includes(kind)) {
    validateFiniteSpec(moduleMm, 'Gear module must be finite and within [0.05, 10.0] mm.', 0.05, 10);
    if (!Number.isInteger(teeth) || teeth < 6 || teeth > 240) {
      throw new RangeError('Tooth count must be an integer in [6, 240].');
    }
    validateFiniteSpec(thicknessMm, 'Thickness / face width must be > 0 mm.', 0, Number.POSITIVE_INFINITY, true);
  }

  let shapeId: ShapeId | null = null;
  let meta: {
    title: string;
    colorHex: string;
    volumeMm3: number;
    isValid: boolean;
    maxToleranceMm: number;
    provenance: HorologyPartPayload['provenance'];
    normativelyVerified: boolean;
    provenanceNote: string;
    depthingSummary: string | null;
  };
  const setBuilt = (
    built: { readonly shapeId: ShapeId; readonly volumeMm3: number; readonly isValid: boolean; readonly maxToleranceMm: number },
    title: string,
    colorHex: string,
    depthingSummary: string,
    opts?: {
      readonly provenance?: HorologyPartPayload['provenance'];
      readonly normativelyVerified?: boolean;
      readonly provenanceNote?: string;
    },
  ): void => {
    shapeId = built.shapeId;
    meta = {
      title,
      colorHex,
      volumeMm3: built.volumeMm3,
      isValid: built.isValid,
      maxToleranceMm: built.maxToleranceMm,
      provenance: opts?.provenance ?? 'analytic',
      normativelyVerified: opts?.normativelyVerified ?? true,
      provenanceNote: opts?.provenanceNote ?? 'Exact parametric horological B-Rep geometry (horology precision profile).',
      depthingSummary,
    };
  };

  try {
    switch (kind) {
      case 'watch-wheel':
      case 'watch-pinion': {
        const isWheel = kind === 'watch-wheel';
        const role = isWheel ? 'wheel' : 'pinion';
        if (!Number.isInteger(matingTeeth) || matingTeeth < 6) {
          throw new RangeError('Mating tooth count must be an integer >= 6.');
        }
        const depthing = analyzeWatchGearPairDepthing({
          moduleMm,
          wheelTeeth: isWheel ? teeth : matingTeeth,
          pinionTeeth: isWheel ? matingTeeth : teeth,
        });
        const approxRootR = 0.5 * (isWheel ? depthing.wheelRootDiameterMm : depthing.pinionRootDiameterMm);
        const boreDia = clampNum(approxRootR * 0.42, 0.12, approxRootR * 0.6);
        const useSpokes = isWheel && params.spokesEnabled !== false && teeth >= 24 && approxRootR >= 0.6;
        const built = buildWatchGear3D(k, {
          mode: toothMode,
          role,
          moduleMm,
          teeth,
          matingTeeth,
          thicknessMm,
          boreDiameterMm: boreDia,
          ...(useSpokes
            ? {
                spokes: {
                  count: 5,
                  hubDiameterMm: Math.max(boreDia + 0.18 * approxRootR, 0.56 * approxRootR),
                  rimWidthMm: Math.max(2 * moduleMm, 0.22 * approxRootR),
                  spokeWidthMm: Math.max(1.8 * moduleMm, 0.14 * approxRootR),
                },
              }
            : {}),
        });
        setBuilt(
          built,
          `Watch ${isWheel ? 'Wheel' : 'Pinion'} (${String(teeth)}T, m=${moduleMm}mm, ${toothMode})`,
          isWheel ? '#d4a84b' : '#9fb4cc',
          `a_w=${depthing.operatingCenterDistanceMm.toFixed(4)} mm · ratio ${depthing.gearRatio.toFixed(3)}:1 · Øtip ${(2 * built.tipRadiusMm).toFixed(3)} mm · tipLand ${built.tipLandWidthMm.toFixed(4)} mm`,
          {
            provenance: built.provenance,
            normativelyVerified: built.normativelyVerified,
            provenanceNote: built.normativelyVerified
              ? 'Owner-licensed watch gear standard table.'
              : 'Classical Reference — normativelyVerified: false (OWNER-INPUTS §4)',
          },
        );
        break;
      }

      case 'involute-spur':
      case 'involute-helical':
      case 'involute-internal': {
        const topology = ({ 'involute-spur': 'external_spur', 'involute-helical': 'external_helical', 'involute-internal': 'internal_ring' } as const)[kind];
        const pitchDia = moduleMm * teeth;
        const built = buildInvoluteGear3D(k, {
          topology,
          moduleMm,
          teeth,
          pressureAngleDeg: 20,
          helixAngleDeg: kind === 'involute-helical' ? (params.helixAngleDeg ?? 15) : 0,
          faceWidthMm: thicknessMm,
          ...(topology === 'internal_ring'
            ? { outerRimDiameterMm: pitchDia + 5.5 * moduleMm }
            : { boreDiameterMm: Math.max(0.2, pitchDia * 0.25) }),
        });
        const g = built.geometry;
        setBuilt(
          built,
          `Involute ${topology.replace('_', ' ')} (${String(teeth)}T, m=${moduleMm}mm)`,
          '#8fb4d8',
          `Øp=${g.pitchDiameterMm.toFixed(3)} mm · Øtip=${g.tipDiameterMm.toFixed(3)} mm · Øroot=${g.rootDiameterMm.toFixed(3)} mm`,
          { provenanceNote: 'ISO 53 / DIN 867 analytic involute (N=25 Chebyshev-roll BSpline flanks).' },
        );
        break;
      }

      case 'mainspring-barrel': {
        const built = buildMainspringBarrel(k, {
          outerDiameterMm: clampNum(Number.isFinite(moduleMm) && moduleMm >= 4 ? moduleMm : 11.5, 4, 24),
          wallThicknessMm: 0.45,
          internalHeightMm: Math.max(0.8, thicknessMm > 0.8 ? thicknessMm : 1.6),
          floorThicknessMm: 0.35,
          arborBoreDiameterMm: 2.2,
        });
        setBuilt(
          built,
          `Mainspring Barrel (Ø${built.outerDiameterMm.toFixed(2)} mm)`,
          '#cfa24e',
          `ID=${built.internalDiameterMm.toFixed(2)} mm · H=${built.totalHeightMm.toFixed(2)} mm · arbor Ø${built.arborBoreDiameterMm.toFixed(2)} mm`,
        );
        break;
      }

      case 'stepped-arbor': {
        const built = buildWatchArbor(k, { steps: requireWorkerPresets().horologyPartPresets.steppedArborSteps });
        setBuilt(
          built,
          `Stepped Watch Arbor (${String(built.stepCount)} steps, L=${built.totalLengthMm.toFixed(2)} mm)`,
          '#b4c5d8',
          `L=${built.totalLengthMm.toFixed(2)} mm · max Ø=${built.maxDiameterMm.toFixed(2)} mm · pivots Ø0.14 mm`,
        );
        break;
      }

      case 'mainplate-blank': {
        const thick = Number.isFinite(thicknessMm) && thicknessMm >= 0.3 ? thicknessMm : 1.2;
        const mp = requireWorkerPresets().horologyPartPresets.mainplateBlank;
        const built = buildWatchPlateOrBridge(k, {
          kind: 'mainplate',
          thicknessMm: thick,
          outerLoop: [{ kind: 'circle', center: [0, 0], radius: 8.5, ccw: true }],
          jewelHoles: mp.jewelHoles,
          steadyPins: mp.steadyPins,
          screwHoles: mp.screwHoles.map(toPlateScrewHoleSpec),
        });
        setBuilt(
          built,
          `Watch Mainplate Blank (Ø17.0 × ${thick.toFixed(2)} mm)`,
          '#c5c1ae',
          `${String(built.jewelHoleCount)} jewel seats · ${String(built.steadyPinCount)} asymmetric pins · ${String(built.screwHoleCount)} S0.8 tapped holes`,
        );
        break;
      }

      case 'friction-jewel': {
        const od = params.jewelOdMm ?? 1.2;
        const bore = params.jewelHoleMm ?? 0.16;
        const thick = params.jewelThicknessMm ?? 0.3;
        const built = buildFrictionJewelSolid(k, {
          id: 'preview-jewel',
          jewelOdMm: od,
          jewelThicknessMm: thick,
          jewelHoleDiameterMm: bore,
          pivotDiameterMm: params.jewelPivotMm ?? 0.15,
          hasOilSink: true,
        });
        setBuilt(
          built,
          `Synthetic Ruby Jewel (OD ${od.toFixed(2)} / Bore ${bore.toFixed(2)} mm)`,
          '#c81d4e',
          `OD=${od.toFixed(3)} mm · Bore=${bore.toFixed(3)} mm · T=${thick.toFixed(3)} mm · oil sink`,
          horoRefDefault('reference-default (0.010 mm press-fit pending NIHS 04-04 / Seitz table)'),
        );
        break;
      }

      case 'micro-screw': {
        const desig = params.screwDesignation ?? 'S0.8';
        const len = params.screwLengthMm ?? 1.8;
        const built = buildWatchMicroScrewSolid(k, desig, len);
        setBuilt(
          built,
          `Watch Micro-Screw ${desig} × ${len.toFixed(2)} mm`,
          '#a8bdd4',
          `Ømajor=${built.majorDiameterMm.toFixed(2)} mm · Øhead=${built.headDiameterMm.toFixed(2)} mm · L=${len.toFixed(2)} mm`,
          horoRefDefault('reference-default nominal envelope pending NIHS 06-10 (OWNER-INPUTS §4)'),
        );
        break;
      }
    }

    const ownedId = shapeId!;
    const bbox = k.getBoundingBox(ownedId);
    const linearDeflectionMm = resolveHorologyViewportLinearDeflection(bbox, 'horology', HOROLOGY_FINE_DEFLECTION_MM);
    const mesh = k.tessellate(ownedId, { linearDeflection: linearDeflectionMm, angularDeflection: 0.18 });
    const vda4955 = toVdaSummary(analyzeVda4955SubThresholdFeatures(k, ownedId));

    disposeActiveHorologyPreview();
    activeHorologyPreview = { kind: 'single', title: meta!.title, shapeId: ownedId, vda4955 };
    shapeId = null;

    const { transferables, ...packedMesh } = packTessellatedMeshPayload(mesh);
    return {
      payload: {
        partId: `horo-${kind}-${String(ownedId)}`,
        kind,
        ...meta!,
        ...packedMesh,
        boundingBox: bbox,
        linearDeflectionMm,
        vda4955,
      },
      transferables,
    };
  } finally {
    if (shapeId !== null) releaseShapesBestEffort(k, [shapeId]);
  }
}

function handleExportHorologyStep(schema: StepSchema = 'AP242'): HorologyStepExportPayload {
  if (kernel === null || activeHorologyPreview === null) {
    throw new Error('Build a horology part or HG-2 pair before exporting STEP.');
  }
  const preview = activeHorologyPreview;
  const stepText =
    preview.kind === 'single'
      ? kernel.exportStep(preview.shapeId, { schema })
      : exportAssemblyToXcafStep(kernel, buildHg2XcafTree(preview), { schema }).stepText;
  const base =
    preview.kind === 'single'
      ? slugifyName(preview.title, 'horology-part', true)
      : 'hg2-watch-gear-pair';
  return {
    filename: `${base}-${schema.toLowerCase()}.step`,
    mimeType: 'application/step;charset=utf-8',
    stepText,
    bytes: stepText.length,
    schema,
    vda4955: activeHorologyPreview.vda4955,
  };
}

export function evaluateHorologyChronometryForWorker(
  req: HorologyChronometryRequestParams,
  presetOverride?: ChronometryWorkbenchInput,
): HorologyChronometryPayload {
  const { presetId, barrelInternalDiameterMm, alloyId, hairspringCurveKind, poiseErrorUm, beatErrorMs, balanceLiftAngleDeg } = req;
  const preset = requireHorologyPreset(
    () => requireWorkerPresets().horologyChronometryPresets,
    presetId,
    'caliber chronometry',
    presetOverride,
  );
  const scale = barrelInternalDiameterMm / preset.barrel.barrelInternalDiameterMm;
  const scaled = Math.abs(scale - 1) > 1e-12;
  const report = evaluateHorologyChronometryWorkbench({
    ...preset,
    barrel: {
      ...preset.barrel,
      barrelInternalDiameterMm,
      arborDiameterMm: scaled ? barrelInternalDiameterMm / 3 : preset.barrel.arborDiameterMm,
      preCurvatureRadiusMm:
        preset.barrel.preCurvatureRadiusMm !== undefined && scaled
          ? preset.barrel.preCurvatureRadiusMm * scale
          : preset.barrel.preCurvatureRadiusMm,
      alloyId,
    },
    balance: { ...preset.balance, hairspringCurveKind, poiseErrorUm },
    timegrapher: { ...preset.timegrapher, beatErrorMs, balanceLiftAngleDeg },
  });
  const { barrel: b, oscillator: o, escapementAudit: e, coscAudit: c, allPassed, warnings, timingSheetMarkdown } = report;
  const poise270 = o.poiseCurve.find((s) => Math.abs(s.amplitudeDeg - 270) < 1e-6);
  return {
    presetId,
    ...mapProps(b, ['usableTurns', 'torquePlateauNmm', 'fatigueSafetyFactor', 'effectivePowerReserveHours', 'reserveLimiter']),
    ...mapProps(o, ['beatRateVph', 'frequencyHz', 'poiseNullAmplitudeDeg']),
    poiseDeltaAt270DegSPerDay: poise270?.verticalRateDeltaSPerDay ?? 0,
    ...mapProps(e, [
      'balanceLiftAngleDeg', 'palletForkLiftAngleDeg', 'beatErrorMs',
      'beatErrorSeverity', 'predictedAmplitudeFullWindDeg',
    ]),
    hasPositiveDrawOnBothStones: e.swissLever.hasPositiveDrawOnBothStones,
    ...mapProps(c, [
      ['coscMeanDailyRateSPerDay', 'meanDailyRateSPerDay'],
      ['coscMaxSpreadSPerDay', 'maxPositionalSpreadSPerDay'],
      ['coscVerticalMinusHorizontalSPerDay', 'verticalMinusHorizontalSPerDay'],
      ['coscThermalCoeffSPerDayPerC', 'thermalCoeffSPerDayPerC'],
      ['coscAllPassed', 'allCriteriaPassed'],
    ]),
    allPassed,
    warnings,
    timingSheetMarkdown,
  } as HorologyChronometryPayload;
}

export function evaluateHorologyCaseRotorForWorker(
  req: HorologyCaseRotorRequestParams,
  presetOverride?: CaseRotorWorkbenchInput,
): HorologyCaseRotorPayload {
  const {
    presetId, orientation, elastomerId, targetDepthM, cordDiameterMm,
    extrusionGapMm, rotorAlloyId, bearingKind, mechanismKind,
  } = req;
  const preset = requireHorologyPreset(
    () => requireWorkerPresets().horologyCaseRotorPresets,
    presetId,
    'case/rotor workbench',
    presetOverride,
  );
  const isUni = mechanismKind === 'unidirectional-clutch';
  const report = evaluateCaseRotorWorkbench({
    presetId,
    sealing: { ...preset.sealing, orientation, elastomerId, targetDepthM, cordDiameterMm, extrusionGapMm },
    winding: {
      ...preset.winding,
      rotor: { ...preset.winding.rotor, rimAlloyId: rotorAlloyId },
      bearingKind,
      mechanismKind,
      ...(preset.winding.mechanismKind === mechanismKind ? {} : { stageEfficiencies: undefined }),
      ...(mechanismKind === 'magic-lever'
        ? {
            magicLever: preset.winding.magicLever ?? {
              camEccentricityMm: 0.5,
              pawlWheelPitchRadiusMm: 2.2,
              pawlWheelTeeth: 24,
              downstreamGearRatio: 16,
              dropBacklashFraction: 0.35,
              camPawlEfficiency: 0.85,
            },
          }
        : {
            reverser: preset.winding.reverser ?? {
              totalGearRatio: isUni ? 150 : 110,
              clutchEfficiency: isUni ? 0.88 : 0.78,
              reversalDeadAngleDeg: isUni ? 14 : 15,
            },
          }),
    },
  });
  const { sealing: s, winding: w, allPassed, warnings, benchSheetMarkdown } = report;
  return {
    presetId,
    ...mapProps(s, ['analyticalRatingTier', 'extrusionSafetyFactor', 'contactSealingMarginMpa', 'disclaimer', ['sealingPassed', 'passed']]),
    effectiveSqueezePct: s.effectiveSqueezeFraction * 100,
    coldEffectiveSqueezePct: s.coldEffectiveSqueezeFraction * 100,
    hotGlandFillPct: s.hotGlandFillFraction * 100,
    ...mapProps(w.massProperties, [
      ['rotorTotalMassG', 'totalMassG'],
      ['rotorCentroidMm', 'centroidEccentricityMm'],
      ['rotorInertiaGmm2', 'momentOfInertiaGmm2'],
      'maxGravitationalTorqueNmm',
    ]),
    ...mapProps(w, [
      'windTorqueSafetyFactor', 'stictionDeadZoneAngleDeg', 'stalled', 'pawlSkip',
      'effectiveTurnsPerDay', 'rotorRevsToFullWind', 'bearingShockSafetyFactor',
      ['windingPassed', 'passed'],
    ]),
    allPassed,
    warnings,
    benchSheetMarkdown,
  } as HorologyCaseRotorPayload;
}

export function evaluateHorologyComplicationsForWorker(
  req: HorologyComplicationsRequestParams,
  presetOverride?: HorologyComplicationsWorkbenchInput,
): HorologyComplicationsPayload {
  const {
    presetId, clutchKind, calendarDriveKind, springAlloyId,
    heartMinRadiusMm, heartMaxRadiusMm, jumperBeamLengthMm, hammerForceN, quicksetTestHour,
  } = req;
  const preset = requireHorologyPreset(
    () => requireWorkerPresets().horologyComplicationsPresets,
    presetId,
    'complications workbench',
    presetOverride,
  );
  const pCh = preset.chronograph;
  const pCal = preset.calendar;
  const report = buildHorologyComplicationsWorkbench({
    mode: 'full-complications-workbench',
    chronograph: {
      columnWheel: pCh?.columnWheel,
      clutch:
        pCh?.clutch?.clutchKind === clutchKind
          ? pCh.clutch
          : { clutchKind },
      heartCam: {
        ...pCh?.heartCam,
        minRadiusMm: heartMinRadiusMm,
        maxRadiusMm: heartMaxRadiusMm,
        hammerForceN,
      },
    },
    calendar: {
      jumper: {
        ...pCal?.jumper,
        springAlloyId,
        beamLengthMm: jumperBeamLengthMm,
      },
      quickset: {
        ...pCal?.quickset,
        calendarDriveKind,
        quicksetTestHour,
      },
      torqueBudget: {
        ...pCal?.torqueBudget,
        calendarDriveKind,
      },
    },
  });
  const ch = report.chronograph!;
  const cal = report.calendar!;
  const dxfCheck = auditDxf(report.schematicDxf);
  return {
    presetId,
    clutchKind,
    calendarDriveKind,
    springAlloyId,
    columnWheelStatus: ch.columnWheel.status,
    ...mapProps(ch.clutch, [['clutchStatus', 'status'], ['clutchStutterDeg', 'stutterJumpDeg']]),
    ...mapProps(ch.heartCam, [
      ['heartCamStatus', 'status'],
      ['heartCamSelfLockAtNose', 'selfLockAtNose'],
      ['heartCamResetSafetyFactor', 'resetTorqueSafetyFactor'],
      'handPipeSlipSafetyFactor',
    ]),
    chronographPassed: ch.passed,
    ...mapProps(cal.jumper, [
      ['jumperStatus', 'status'],
      ['jumperYieldSafetyFactor', 'yieldSafetyFactor'],
      ['jumperFatigueSafetyFactor', 'fatigueSafetyFactor'],
    ]),
    ...mapProps(cal.quickset, [['quicksetStatus', 'status'], 'dangerZoneStartHour', 'dangerZoneEndHour', 'inDangerZone']),
    ...mapProps(cal.torqueBudget, [['torqueBudgetStatus', 'status'], ['calendarTorqueSafetyFactor', 'torqueBudgetSafetyFactor']]),
    calendarPassed: cal.passed,
    schematicSvgBytes: report.schematicSvg.length,
    schematicDxfValid: dxfCheck.ok && dxfCheck.errors.length === 0,
    allPassed: report.allPassed,
    warnings: report.warnings,
    benchSheetMarkdown: report.calculationSheetMarkdown,
  } as HorologyComplicationsPayload;
}

function handleEvaluateHorologyFits(params: HorologyFitsRequestParams): HorologyFitsPayload {
  const { jewelOdMm, jewelHoleMm, pivotDiameterMm, isoNominalMm } = params;
  for (const [val, msg, max] of [
    [jewelOdMm, 'Jewel OD must be > 0 mm.', Infinity],
    [jewelHoleMm, 'Jewel bore must be > 0 mm.', Infinity],
    [pivotDiameterMm, 'Pivot diameter must be > 0 mm.', Infinity],
    [isoNominalMm, 'ISO 286 nominal diameter must be in (0, 500] mm.', 500],
  ] as const) {
    validateFiniteSpec(val, msg, 0, max, true);
  }

  const fitsCfg = requireWorkerPresets().horologyFits;
  const jr = evaluateJewelBearingFit(
    {
      id: 'ui-jewel-fit',
      jewelOdMm,
      jewelThicknessMm: params.jewelThicknessMm ?? 0.3,
      jewelHoleDiameterMm: jewelHoleMm,
      pivotDiameterMm,
      ...omitUndef({ pressFitInterferenceMm: params.pressFitInterferenceMm }),
    },
    fitsCfg.jewelEndshakeConfig,
  );
  const [hZone, sZone] = params.isoFitDesignation.split('/');
  const iso = evaluateIso286Fit(isoNominalMm, hZone?.trim() || 'H7', sZone?.trim() || 'g6');
  const stack3D = analyze3DToleranceStack({
    gapUnitDirection: [0, 0, 1],
    contributors: fitsCfg.stack3DContributors,
    lslMm: 0.01,
    uslMm: 0.03,
  });
  const toStackUm = (prefix: 'sideshake' | 'endshake', s: typeof jr.sideshakeStack) => ({
    [`${prefix}NominalUm`]: s.nominalMm * 1e3,
    [`${prefix}WcMinUm`]: s.worstCase.minMm * 1e3,
    [`${prefix}WcMaxUm`]: s.worstCase.maxMm * 1e3,
    [`${prefix}RssMinUm`]: s.rss.minMm * 1e3,
    [`${prefix}RssMaxUm`]: s.rss.maxMm * 1e3,
    [`${prefix}Cp`]: s.capability?.cp ?? null,
    [`${prefix}Cpk`]: s.capability?.cpk ?? null,
  });
  const chronometry = params.chronometry?.enabled
    ? evaluateHorologyChronometryForWorker(params.chronometry)
    : undefined;
  const caseRotor = params.caseRotor?.enabled
    ? evaluateHorologyCaseRotorForWorker(params.caseRotor)
    : undefined;
  const complications = params.complications?.enabled
    ? evaluateHorologyComplicationsForWorker(params.complications)
    : undefined;
  return {
    jewel: {
      ...mapProps(jr, ['sourceTag', 'citationNote', 'allWithinSpecRss', 'allWithinSpecWorstCase', 'warnings']),
      reamedHoleMm: jr.pressFit.holeDiameterMm,
      interferenceUm: jr.pressFit.interferenceUm,
      pressFitMinUm: jr.pressFitStack.worstCase.minMm * 1e3,
      pressFitMaxUm: jr.pressFitStack.worstCase.maxMm * 1e3,
      ...toStackUm('sideshake', jr.sideshakeStack),
      ...toStackUm('endshake', jr.endshakeStack!),
    } as HorologyFitsPayload['jewel'],
    iso286: {
      ...mapProps(iso, [
        'designation', 'nominalDiameterMm', 'classification',
        'minClearanceUm', 'maxClearanceUm', 'minInterferenceUm', 'maxInterferenceUm',
      ]),
      ...mapProps(iso.hole, [['holeZone', 'zone'], ['holeMinMm', 'minDiameterMm'], ['holeMaxMm', 'maxDiameterMm']]),
      ...mapProps(iso.shaft, [['shaftZone', 'zone'], ['shaftMinMm', 'minDiameterMm'], ['shaftMaxMm', 'maxDiameterMm']]),
    } as HorologyFitsPayload['iso286'],
    bearingHousing: evaluateBearingHousingHoleLimits(isoNominalMm, params.bearingHousingZone),
    screw: getMicroScrewEnvelope(params.screwDesignation),
    steadyPins: validateSteadyPinPattern({
      pins: params.symmetricPinFaultDemo ? fitsCfg.steadyPinsFault : fitsCfg.steadyPinsNormal,
      enforceAsymmetricFoolproof: true,
      referenceCenterXY: [0, 0],
    }),
    stack3D: {
      nominalMm: stack3D.nominalMm,
      worstCaseMinMm: stack3D.worstCase.minMm,
      worstCaseMaxMm: stack3D.worstCase.maxMm,
      rssMinMm: stack3D.rss.minMm,
      rssMaxMm: stack3D.rss.maxMm,
      cpk: stack3D.capability?.cpk ?? null,
    },
    ...omitUndef({ chronometry, caseRotor, complications }),
  };
}

function buildHg2XcafTree(hg2: ActiveHorologyHg2Session): {
  readonly roots: readonly AssemblyXcafNode[];
} {
  const aW = hg2.depthing.operatingCenterDistanceMm;
  const hg2Rows = requireWorkerPresets().hg2XcafRows;
  const shapeByKey: Readonly<Record<string, ShapeId>> = {
    wheel: hg2.wheelShapeId,
    pinion: hg2.pinionShapeId,
    wheelArbor: hg2.wheelArborId,
    pinionArbor: hg2.pinionArborId,
    wheelJewel: hg2.wheelJewelId,
    pinionJewel: hg2.pinionJewelId,
    mainplate: hg2.mainplateId,
    bridge: hg2.bridgeId,
  };
  return {
    roots: [
      {
        name: 'HG-2 Watch Gear Pair & Jewel Subassembly',
        assembly: true,
        children: hg2Rows.map(([name, key, usePhase, useAw, tz, color]) => ({
          name,
          shapeId: shapeByKey[key]!,
          matrix3x4: makeZAffine(usePhase ? hg2.depthing.meshingPinionPhaseRad : 0, useAw ? aW : 0, 0, tz),
          color,
        })),
      },
    ],
  };
}

/**
 * Compose the HG-2 Watch Gear Pair (m = 0.05 mm, 60T × 10T) + stepped arbors + ruby jewels +
 * mainplate/bridge strictly from lean M6.1 + M6.2 primitives (ZERO monolith imports — saves +9,824 B Br11!).
 */
function handleBuildHg2Pair(
  params?: Hg2PairRequestParams,
): { readonly payload: Hg2PairPayload; readonly transferables: Transferable[] } {
  const k = requireKernel();
  const moduleMm = params?.moduleMm ?? 0.05;
  const wheelTeeth = params?.wheelTeeth ?? 60;
  const pinionTeeth = params?.pinionTeeth ?? 10;
  const toothMode: WatchToothProfileMode = params?.toothMode ?? 'epicycloid';

  validateFiniteSpec(moduleMm, 'HG-2 module must be within [0.05, 2.0] mm.', 0.05, 2.0);
  if (!Number.isInteger(wheelTeeth) || wheelTeeth < 24 || !Number.isInteger(pinionTeeth) || pinionTeeth < 6) {
    throw new RangeError('HG-2 requires integer wheelTeeth >= 24 and pinionTeeth >= 6.');
  }

  const depthing = analyzeWatchGearPairDepthing({ moduleMm, wheelTeeth, pinionTeeth });
  const aW = depthing.operatingCenterDistanceMm;
  const mkJewel = (id: string, jewelOdMm: number, jewelHoleDiameterMm: number, pivotDiameterMm: number): JewelBearingSpec => ({
    id, jewelOdMm, jewelThicknessMm: 0.3, jewelHoleDiameterMm, pivotDiameterMm, hasOilSink: true,
  });
  const wheelJewelSpec = mkJewel('hg2-wheel-jewel', 1.0, 0.15, 0.14);
  const pinionJewelSpec = mkJewel('hg2-pinion-jewel', 0.8, 0.13, 0.12);
  const wheelJewelFit = evaluateJewelBearingFit(wheelJewelSpec);
  const pinionJewelFit = evaluateJewelBearingFit(pinionJewelSpec);

  const created: ShapeId[] = [];
  let committed = false;
  const own = <T extends { readonly shapeId: ShapeId }>(r: T): T => {
    created.push(r.shapeId);
    return r;
  };
  const mkJewelHole = (id: string, x: number, boreDiameterMm: number) => ({ id, centerXY: [x, 0] as const, boreDiameterMm });
  const mkSteps = (rows: readonly (readonly [string, number, number, 'pivot' | 'shoulder' | 'wheel_seat' | 'pinion_body'])[]) =>
    rows.map(([id, diameterMm, lengthMm, role]) => ({ id, diameterMm, lengthMm, role }));

  try {
    const wheelRootR = 0.5 * depthing.wheelRootDiameterMm;
    const wheelBore = clampNum(0.32 * wheelRootR, 0.18, 0.44);
    const pinionRootR = 0.5 * depthing.pinionRootDiameterMm;
    const pinionBore = clampNum(0.55 * pinionRootR, 0.1, 0.16);
    const mkGear = (
      role: 'wheel' | 'pinion',
      teeth: number,
      matingTeeth: number,
      thicknessMm: number,
      boreDiameterMm: number,
      spokes?: Parameters<typeof buildWatchGear3D>[1]['spokes'],
    ) => own(buildWatchGear3D(k, { mode: toothMode, role, moduleMm, teeth, matingTeeth, thicknessMm, boreDiameterMm, ...omitUndef({ spokes }) }));
    const wheelRes = mkGear('wheel', wheelTeeth, pinionTeeth, 0.22, wheelBore, {
      count: 5,
      hubDiameterMm: Math.max(wheelBore + 0.22 * wheelRootR, 0.58 * wheelRootR),
      rimWidthMm: Math.max(2 * moduleMm, 0.22 * wheelRootR),
      spokeWidthMm: Math.max(2 * moduleMm, 0.14 * wheelRootR),
    });
    const pinionRes = mkGear('pinion', pinionTeeth, wheelTeeth, 0.34, pinionBore);

    const shdDia = Math.min(0.34, wheelBore * 0.85);
    const wheelArborRes = own(buildWatchArbor(k, {
      steps: mkSteps([
        ['w-piv-l', 0.14, 0.35, 'pivot'],
        ['w-shd-l', shdDia, 0.6, 'shoulder'],
        ['w-seat', wheelBore, 0.22, 'wheel_seat'],
        ['w-shd-u', shdDia, 0.78, 'shoulder'],
        ['w-piv-u', 0.14, 0.35, 'pivot'],
      ]),
    }));

    const pinionArborRes = own(buildWatchArbor(k, {
      steps: mkSteps([
        ['p-piv-l', 0.12, 0.35, 'pivot'],
        ['p-seat', pinionBore, 1.6, 'pinion_body'],
        ['p-piv-u', 0.12, 0.35, 'pivot'],
      ]),
    }));

    const wheelJewelRes = own(buildFrictionJewelSolid(k, wheelJewelSpec));
    const pinionJewelRes = own(buildFrictionJewelSolid(k, pinionJewelSpec));

    const plateCenterX = 0.5 * aW;
    const plateRadius = Math.max(3.6, aW + 0.5 * depthing.wheelTipDiameterMm + 0.9);
    const wHole = wheelJewelFit.pressFit.holeDiameterMm;
    const pHole = pinionJewelFit.pressFit.holeDiameterMm;
    const mainplateRes = own(buildWatchPlateOrBridge(k, {
      kind: 'mainplate',
      thicknessMm: 0.42,
      outerLoop: [{ kind: 'circle', center: [plateCenterX, 0], radius: plateRadius, ccw: true }],
      jewelHoles: [mkJewelHole('jwl-wheel', 0, wHole), mkJewelHole('jwl-pinion', aW, pHole)],
      steadyPins: (
        [
          ['pin-1', -0.62, -0.42],
          ['pin-2', 0.62, 0.48],
        ] as const
      ).map(([id, fx, fy]) => ({ id, centerXY: [plateCenterX + plateRadius * fx, plateRadius * fy] as const, diameterMm: 0.45, depthMm: 0.3 })),
      screwHoles: (
        [
          ['scr-1', -0.6, 0.42],
          ['scr-2', 0.6, -0.46],
        ] as const
      ).map(([id, fx, fy]) => toPlateScrewHoleSpec({ id, centerXY: [plateCenterX + plateRadius * fx, plateRadius * fy], designation: 'S0.8', role: 'tapped' })),
    }));

    const bx0 = -0.68, bx1 = aW + 0.62, by = 0.66;
    const bc: readonly (readonly [number, number])[] = [[bx0, -by], [bx1, -by], [bx1, by], [bx0, by]];
    const bridgeRes = own(buildWatchPlateOrBridge(k, {
      kind: 'bridge',
      thicknessMm: 0.36,
      outerLoop: bc.map((start, i) => ({ kind: 'line' as const, start, end: bc[(i + 1) % 4]! })),
      jewelHoles: [mkJewelHole('jwl-wheel-u', 0, wHole), mkJewelHole('jwl-pinion-u', aW, pHole)],
    }));

    const vda4955 = toVdaSummary(analyzeVda4955SubThresholdFeatures(k, wheelRes.shapeId));

    const protoDefs: readonly (readonly [
      string,
      ShapeId,
      string,
      readonly (readonly [string, number, number, number, number])[],
    ])[] = [
      ['hg2-wheel', wheelRes.shapeId, '#d4a84b', [['hg2-wheel-1', 0, 0, 0, 1.05]]],
      ['hg2-pinion', pinionRes.shapeId, '#9fb4cc', [['hg2-pinion-1', depthing.meshingPinionPhaseRad, aW, 0, 0.99]]],
      ['hg2-wheel-arbor', wheelArborRes.shapeId, '#b4c5d8', [['hg2-wheel-arbor-1', 0, 0, 0, 0.1]]],
      ['hg2-pinion-arbor', pinionArborRes.shapeId, '#b4c5d8', [['hg2-pinion-arbor-1', 0, aW, 0, 0.1]]],
      ['hg2-wheel-jewel', wheelJewelRes.shapeId, '#c81d4e', [['hg2-wjewel-l', 0, 0, 0, 0.12], ['hg2-wjewel-u', 0, 0, 0, 2.08]]],
      ['hg2-pinion-jewel', pinionJewelRes.shapeId, '#c81d4e', [['hg2-pjewel-l', 0, aW, 0, 0.12], ['hg2-pjewel-u', 0, aW, 0, 2.08]]],
      ['hg2-mainplate', mainplateRes.shapeId, '#c5c1ae', [['hg2-mainplate-1', 0, 0, 0, 0]]],
      ['hg2-bridge', bridgeRes.shapeId, '#d4d8df', [['hg2-bridge-1', 0, 0, 0, 2.04]]],
    ];

    const col = createHorologyProtoCollector(k);
    for (const [partId, shapeId, colorHex, rawInst] of protoDefs) {
      col.push(
        partId,
        shapeId,
        null,
        0.2,
        colorHex,
        rawInst.map(([instanceId, rz, tx, ty, tz]) => ({ instanceId, matrix3x4: makeZAffine(rz, tx, ty, tz) })),
      );
    }

    disposeActiveHorologyPreview();
    activeHorologyPreview = {
      kind: 'hg2',
      shapeIds: created,
      wheelShapeId: wheelRes.shapeId,
      pinionShapeId: pinionRes.shapeId,
      wheelArborId: wheelArborRes.shapeId,
      pinionArborId: pinionArborRes.shapeId,
      wheelJewelId: wheelJewelRes.shapeId,
      pinionJewelId: pinionJewelRes.shapeId,
      mainplateId: mainplateRes.shapeId,
      bridgeId: bridgeRes.shapeId,
      depthing,
      wheelJewelSpec,
      pinionJewelSpec,
      wheelJewelReamedHoleMm: wHole,
      pinionJewelReamedHoleMm: pHole,
      vda4955,
    };
    committed = true;

    const { totalInstances, totalTri, maxDefl } = col.stats();
    const fmtJewel = (role: string, od: string, fit: ReturnType<typeof evaluateJewelBearingFit>): string =>
      `${role} Ruby OD ${od} -> ream Ø${fit.pressFit.holeDiameterMm.toFixed(3)} mm (0.010 mm press-fit, sideshake ${(fit.sideshakeStack.nominalMm * 1e3).toFixed(1)} µm)`;
    return {
      payload: {
        prototypes: col.prototypes,
        totalInstances,
        totalTriangles: totalTri,
        boundingBox: col.bbox({ min: [-2, -2, 0], max: [4, 2, 2.5] }),
        linearDeflectionMm: maxDefl,
        moduleMm,
        wheelTeeth,
        pinionTeeth,
        centerDistanceMm: aW,
        gearRatio: depthing.gearRatio,
        depthingSummary: `${String(wheelTeeth)}T × ${String(pinionTeeth)}T (m=${moduleMm} mm) · a_w=${aW.toFixed(4)} mm · ratio ${depthing.gearRatio.toFixed(2)}:1`,
        provenance: depthing.provenance,
        normativelyVerified: depthing.normativelyVerified,
        vda4955,
        wheelJewelSummary: fmtJewel('Wheel', '1.00', wheelJewelFit),
        pinionJewelSummary: fmtJewel('Pinion', '0.80', pinionJewelFit),
      },
      transferables: col.transferables,
    };
  } finally {
    if (!committed) releaseShapesBestEffort(k, created);
  }
}

function handleRunHg2MeshCycle(steps = 12): Hg2MeshCyclePayload {
  if (kernel === null || activeHorologyPreview === null || activeHorologyPreview.kind !== 'hg2') {
    throw new Error('Build the HG-2 Watch Gear Pair before running the 12-step mesh check.');
  }
  const t0 = performance.now();
  const hg2 = activeHorologyPreview;
  const res = verifyWatchGearPairMeshCycle(kernel, hg2.wheelShapeId, hg2.pinionShapeId, {
    wheelTeeth: hg2.depthing.wheelTeeth,
    pinionTeeth: hg2.depthing.pinionTeeth,
    centerDistanceMm: hg2.depthing.operatingCenterDistanceMm,
    steps,
    wheelInitialPhaseRad: 0,
    pinionInitialPhaseRad: hg2.depthing.meshingPinionPhaseRad,
  });
  return {
    steps: res.steps,
    centerDistanceMm: res.centerDistanceMm,
    gearRatio: res.gearRatio,
    maxOverlapVolumeMm3: res.maxOverlapVolumeMm3,
    interferenceStepCount: res.interferenceStepCount,
    passed: res.passed,
    durationMs: performance.now() - t0,
  };
}

function handleExportHg2Handoff(schema: StepSchema = 'AP242'): Hg2HandoffExportPayload {
  if (kernel === null || activeHorologyPreview === null || activeHorologyPreview.kind !== 'hg2') {
    throw new Error('Build the HG-2 Watch Gear Pair before exporting AP242 + H-07 Handoff.');
  }
  const hg2 = activeHorologyPreview;
  const xcaf = buildHg2XcafTree(hg2);
  const stepRes = exportAssemblyToXcafStep(kernel, xcaf, { schema });

  const tpl = requireWorkerPresets().hg2Handoff;
  const sheet = createManufacturingSetupSheet({
    documentTitle: tpl.documentTitle,
    partName: `HG-2 ${String(hg2.depthing.wheelTeeth)}T×${String(hg2.depthing.pinionTeeth)}T (m=${hg2.depthing.moduleMm} mm)`,
    xcafBodyName: 'Mainplate',
    precisionProfileId: 'horology',
    machineMode: 'turning-handoff',
    rawStock: tpl.rawStock,
    datum: tpl.datum,
    criticalTolerances: (
      [
        ['TOL-JWL-WHEEL', `Wheel Jewel Pocket Ø${hg2.wheelJewelReamedHoleMm.toFixed(3)} mm (0.010 mm press-fit reference-default)`, hg2.wheelJewelReamedHoleMm, 0.0015, tpl.jewelInspection],
        ['TOL-JWL-PINION', `Pinion Jewel Pocket Ø${hg2.pinionJewelReamedHoleMm.toFixed(3)} mm (0.010 mm press-fit reference-default)`, hg2.pinionJewelReamedHoleMm, 0.0015, tpl.jewelInspection],
        ['TOL-DEPTHING', `Wheel-to-Pinion Center Distance a_w=${hg2.depthing.operatingCenterDistanceMm.toFixed(4)} mm`, hg2.depthing.operatingCenterDistanceMm, 0.002, tpl.depthingInspection],
      ] as const
    ).map(([id, featureDescription, nominalMm, tol, inspectionMethod]) => ({
      id,
      xcafTargetName: 'Mainplate',
      featureDescription,
      nominalMm,
      plusToleranceMm: tol,
      minusToleranceMm: -tol,
      inspectionMethod,
    })),
    operations: tpl.operations.map((op) =>
      op.stepNumber === 2 ? { ...op, notes: hg2.vda4955.advisoryMessage } : op,
    ),
    notes: tpl.notes,
  });
  const { setupSheet, setupSheetMarkdown } = buildSetupSheetArtifacts(sheet);
  const forbiddenTokens = findForbiddenCncCodeTokens(setupSheetMarkdown);

  const stepFilename = `hg2-watch-gear-pair-${schema.toLowerCase()}.step`;
  const setupFilename = 'hg2-h07-turning-setup-sheet.md';
  const bundleFilename = 'hg2-ap242-h07-handoff-package.json';
  const bundleJson = JSON.stringify(
    {
      schemaVersion: 1,
      packageKind: 'hg2-horology-handoff-package',
      schema,
      h07DeclaredGap: true,
      forbiddenTokenCount: forbiddenTokens.length,
      vda4955: hg2.vda4955,
      setupSheet,
      setupSheetMarkdown,
      stepFilename,
      stepAp242: stepRes.stepText,
    },
    null,
    2,
  );

  return {
    stepFilename,
    stepBytes: stepRes.stepText.length,
    setupFilename,
    setupSheetMarkdown,
    bundleFilename,
    bundleJson,
    bundleBytes: bundleJson.length,
    forbiddenTokenCount: forbiddenTokens.length,
    forbiddenTokens,
    vda4955: hg2.vda4955,
    summary: `AP242 STEP (${String(stepRes.stepText.length)} B) + H-07 DECLARED-GAP Turning Handoff (${String(forbiddenTokens.length)} G-code tokens)`,
  };
}

interface ActiveCamSession {
  readonly program: CamProgram;
  readonly targetSurfaceFn: (xMm: number, yMm: number) => number;
  readonly stockBoundsMm: BoundingBox;
}

let activeCamSession: ActiveCamSession | null = null;
let activeTurningProgram: TurningProgram | null = null;
let activeMillTurnProgram: MillTurnProgram | null = null;
let activeWorkholdingPlan: MultiSetupWorkholdingPlan | null = null;
let activeWorkholdingParams: CamWorkholdingGenerateParams | null = null;
let activeHighSpeedResult: HighSpeedWorkbenchResult | null = null;
let activeHighSpeedInput: HighSpeedWorkbenchInput | null = null;
let activeHolemakingResult: HolemakingWorkbenchResult | null = null;
let activeHolemakingInput: HolemakingWorkbenchInput | null = null;
const disposeActiveCam = (): void => {
  activeCamSession = null;
  activeTurningProgram = null;
  activeMillTurnProgram = null;
  activeWorkholdingPlan = null;
  activeWorkholdingParams = null;
  activeHighSpeedResult = null;
  activeHighSpeedInput = null;
  activeHolemakingResult = null;
  activeHolemakingInput = null;
};

function buildRoundedRectContour2D(x0: number, y0: number, x1: number, y1: number, r: number): Contour2D {
  const hp = Math.PI * 0.5;
  return {
    id: 'cam-part-contour',
    role: 'outer',
    closed: true,
    nestingDepth: 0,
    curves: [
      { kind: 'line', start: [x0 + r, y0], end: [x1 - r, y0] },
      { kind: 'arc', center: [x1 - r, y0 + r], radius: r, startAngle: -hp, sweepAngle: hp },
      { kind: 'line', start: [x1, y0 + r], end: [x1, y1 - r] },
      { kind: 'arc', center: [x1 - r, y1 - r], radius: r, startAngle: 0, sweepAngle: hp },
      { kind: 'line', start: [x1 - r, y1], end: [x0 + r, y1] },
      { kind: 'arc', center: [x0 + r, y1 - r], radius: r, startAngle: hp, sweepAngle: hp },
      { kind: 'line', start: [x0, y1 - r], end: [x0, y0 + r] },
      { kind: 'arc', center: [x0 + r, y0 + r], radius: r, startAngle: Math.PI, sweepAngle: hp },
    ],
  };
}

function isInsideRoundedRect(
  x: number,
  y: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r: number,
): boolean {
  const m = 0.05;
  const ax0 = x0 + m;
  const ay0 = y0 + m;
  const ax1 = x1 - m;
  const ay1 = y1 - m;
  if (x < ax0 || x > ax1 || y < ay0 || y > ay1) return false;
  const cr = Math.max(0, r - m);
  return Math.hypot(x - clampNum(x, ax0 + cr, ax1 - cr), y - clampNum(y, ay0 + cr, ay1 - cr)) <= cr;
}

interface CamWpFrame {
  readonly originMm: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly zAxis: Vec3;
}

const camWpPt = (p: Vec3, wp: CamWpFrame | null): Vec3 =>
  wp === null
    ? p
    : [
        wp.originMm[0] + p[0] * wp.xAxis[0] + p[1] * wp.yAxis[0] + p[2] * wp.zAxis[0],
        wp.originMm[1] + p[0] * wp.xAxis[1] + p[1] * wp.yAxis[1] + p[2] * wp.zAxis[1],
        wp.originMm[2] + p[0] * wp.xAxis[2] + p[1] * wp.yAxis[2] + p[2] * wp.zAxis[2],
      ];

const camWpAx = (a: Vec3 | undefined, wp: CamWpFrame | null): Vec3 => {
  const l: Vec3 = a ?? [0, 0, 1];
  return wp === null
    ? l
    : [
        l[0] * wp.xAxis[0] + l[1] * wp.yAxis[0] + l[2] * wp.zAxis[0],
        l[0] * wp.xAxis[1] + l[1] * wp.yAxis[1] + l[2] * wp.zAxis[1],
        l[0] * wp.xAxis[2] + l[1] * wp.yAxis[2] + l[2] * wp.zAxis[2],
      ];
};

function buildCamToolpathOverlay(program: CamProgram): CamToolpathOverlayPayload {
  const rapids: number[] = [];
  const cuts: number[] = [];
  const quills: number[] = [];
  const bMin: [number, number, number] = [...program.setup.stock.boundingBoxMm.min];
  const bMax: [number, number, number] = [...program.setup.stock.boundingBoxMm.max];
  const grow = (p: Vec3): void => {
    for (let i = 0; i < 3; i += 1) {
      if (p[i]! < bMin[i]!) bMin[i] = p[i]!;
      if (p[i]! > bMax[i]!) bMax[i] = p[i]!;
    }
  };

  for (const op of program.operations) {
    let posLocal: Vec3 | null = null;
    let posWcs: Vec3 | null = null;
    let wp: CamWpFrame | null = null;
    const isMulti = op.axisTier === '4-axis-indexed' || op.axisTier === '5-axis-simultaneous';
    const stride = Math.max(1, Math.floor(op.linearMoveCount / 48));
    let lin = 0;

    for (const m of op.moves) {
      if (m.kind === 'workplane') {
        wp = m.mode === 'activate' ? m : null;
        posLocal = null;
      } else if (m.kind === 'rapid' || m.kind === 'linear') {
        const tgt = camWpPt(m.target, wp);
        grow(tgt);
        if (posWcs !== null) (m.kind === 'rapid' ? rapids : cuts).push(...posWcs, ...tgt);
        if (m.kind === 'linear') {
          const ax = camWpAx(m.toolAxis, wp);
          if ((isMulti || Math.abs(ax[0]) > 1e-4 || Math.abs(ax[1]) > 1e-4) && lin % stride === 0) {
            const top: Vec3 = [tgt[0] + ax[0] * 8, tgt[1] + ax[1] * 8, tgt[2] + ax[2] * 8];
            grow(top);
            quills.push(...tgt, ...top);
          }
          lin += 1;
        }
        posLocal = m.target;
        posWcs = tgt;
      } else if ((m.kind === 'arc-cw' || m.kind === 'arc-ccw') && posLocal !== null) {
        const g = computeArcMoveGeometry(posLocal, m);
        let prevWcs: Vec3 = posWcs ?? camWpPt(posLocal, wp);
        for (let s = 1; s <= 16; s += 1) {
          const t = s / 16;
          const a = g.startAngleRad + g.sweepAngleRad * t;
          const ca = g.radiusMm * Math.cos(a);
          const sa = g.radiusMm * Math.sin(a);
          const lp: Vec3 =
            m.plane === 'XY'
              ? [g.center[0] + ca, g.center[1] + sa, posLocal[2] + (m.target[2] - posLocal[2]) * t]
              : m.plane === 'XZ'
                ? [g.center[0] + ca, posLocal[1] + (m.target[1] - posLocal[1]) * t, g.center[2] + sa]
                : [posLocal[0] + (m.target[0] - posLocal[0]) * t, g.center[1] + ca, g.center[2] + sa];
          const cur = camWpPt(lp, wp);
          grow(cur);
          cuts.push(...prevWcs, ...cur);
          prevWcs = cur;
        }
        posLocal = m.target;
        posWcs = prevWcs;
      }
    }
  }
  return packCamOverlay(rapids, cuts, quills, { min: bMin, max: bMax });
}

function resolveUiCamTool(id: string): CamToolDefinition {
  return (
    STARTER_SHOP_TOOL_LIBRARY.find((t) => t.id === id) ??
    STARTER_SHOP_TOOL_LIBRARY.find((t) => t.id === 'endmill-flat-6mm') ??
    STARTER_SHOP_TOOL_LIBRARY[0]!
  );
}

export function computeSafeMinStepoverMm(spanYMm: number, maxPasses = 400): number {
  const safeSpan = Number.isFinite(spanYMm) && spanYMm > 0 ? spanYMm : 0;
  return Math.max(0.05, Math.ceil(((safeSpan / maxPasses) * 100)) / 100);
}

export function resolveCamStepoverMm(
  requestedStepoverMm: number,
  spanYMm: number,
  maxPasses = 400,
): {
  readonly effectiveStepoverMm: number;
  readonly safeMinStepoverMm: number;
  readonly warning: string | null;
} {
  if (!Number.isFinite(requestedStepoverMm) || requestedStepoverMm <= 0) {
    throw new RangeError('CAM stepover must be a positive finite number.');
  }
  const safeMinStepoverMm = computeSafeMinStepoverMm(spanYMm, maxPasses);
  if (requestedStepoverMm >= safeMinStepoverMm) {
    return { effectiveStepoverMm: requestedStepoverMm, safeMinStepoverMm, warning: null };
  }
  return {
    effectiveStepoverMm: safeMinStepoverMm,
    safeMinStepoverMm,
    warning: `Stepover clamped from ${requestedStepoverMm.toFixed(2)} mm to ${safeMinStepoverMm.toFixed(2)} mm (${String(maxPasses)}-pass interactive cap; reduce stock Y span for finer finish).`,
  };
}

/**
 * Deterministic 3-tier swarf-eligible face selector (`R12` §3.2):
 * Tier 1: cone/cylinder with vertical ruling >= 1.0 mm
 * Tier 2: ruled bspline with straightness <= 0.02 mm and vertical ruling >= 1.0 mm
 * Tier 3: drafted tilted planar walls (0.02 < |nz| < 0.98), excluding flat vertical walls & caps
 */
export function selectSwarfEligibleFaces(k: BRepKernel, shapeId: ShapeId): number[] {
  const faceCount = k.getFaceDescriptors(shapeId).length;
  const tier1: number[] = [];
  const tier2: number[] = [];
  const tier3: number[] = [];
  const dist3 = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const lineErr = (a: Vec3, q: Vec3, m: Vec3, b: Vec3): number =>
    dist3(m, [0.5 * (a[0] + b[0]), 0.5 * (a[1] + b[1]), 0.5 * (a[2] + b[2])]) +
    dist3(q, [0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1], 0.75 * a[2] + 0.25 * b[2]]);

  for (let i = 0; i < faceCount; i += 1) {
    let surf: ReturnType<BRepKernel['getFaceSurfaceData']>;
    let uv: ReturnType<BRepKernel['getFaceUvBounds']>;
    try {
      surf = k.getFaceSurfaceData(shapeId, i);
      uv = k.getFaceUvBounds(shapeId, i);
    } catch {
      continue;
    }
    const uM = 0.5 * (uv.uMin + uv.uMax);
    const vM = 0.5 * (uv.vMin + uv.vMax);
    const pV0 = k.getFacePointOnSurface(shapeId, uM, uv.vMin, i);
    const pV1 = k.getFacePointOnSurface(shapeId, uM, uv.vMax, i);
    const pU0 = k.getFacePointOnSurface(shapeId, uv.uMin, vM, i);
    const pU1 = k.getFacePointOnSurface(shapeId, uv.uMax, vM, i);
    const pMid = k.getFacePointOnSurface(shapeId, uM, vM, i);
    const errV = lineErr(pV0, k.getFacePointOnSurface(shapeId, uM, uv.vMin + 0.25 * (uv.vMax - uv.vMin), i), pMid, pV1);
    const errU = lineErr(pU0, k.getFacePointOnSurface(shapeId, uv.uMin + 0.25 * (uv.uMax - uv.uMin), vM, i), pMid, pU1);
    const isV = errV <= errU;
    const r0 = isV ? pV0 : pU0;
    const r1 = isV ? pV1 : pU1;
    const h = dist3(r0, r1);
    const rulingZ = Math.abs(r1[2] - r0[2]);
    const axZ = h > 1e-9 ? rulingZ / h : 0;

    if (surf.kind === 'cone' || surf.kind === 'cylinder') {
      if (rulingZ >= 1.0 && axZ >= 0.2) tier1.push(i);
    } else if (surf.kind === 'bspline') {
      if (Math.min(errV, errU) <= 0.02 && rulingZ >= 1.0 && axZ >= 0.2) tier2.push(i);
    } else if (surf.kind === 'plane') {
      const n = surf.normal;
      const nLen = Math.hypot(n[0], n[1], n[2]);
      const absNz = nLen > 1e-9 ? Math.abs(n[2]) / nLen : 0;
      if (absNz > 0.02 && absNz < 0.98 && rulingZ >= 1.0 && axZ >= 0.2) tier3.push(i);
    }
  }
  return [...tier1, ...tier2, ...tier3].slice(0, 4);
}

export function generateCamToolpathForContext(
  params: CamGenerateRequestParams,
  ctx: { readonly kernel: BRepKernel; readonly session: DocumentSession | null },
): {
  readonly payload: CamGenerateResultPayload;
  readonly transferables: Transferable[];
  readonly sessionState: {
    readonly program: CamProgram;
    readonly targetSurfaceFn: (xMm: number, yMm: number) => number;
    readonly stockBoundsMm: BoundingBox;
  };
} {
  const { kernel: k, session: activeSession } = ctx;
  if (
    [params.stepdownMm, params.stepoverMm].some((v) => !Number.isFinite(v) || v <= 0) ||
    !Number.isFinite(params.targetEngagementDeg) ||
    params.targetEngagementDeg < 5
  ) {
    throw new RangeError('CAM stepdown, stepover (> 0) and engagement (>= 5 deg) must be valid.');
  }

  const tool: CamToolDefinition = resolveUiCamTool(params.toolId);
  const matPreset = DEFAULT_MATERIAL_PRESETS[params.materialId];
  const feeds = computeMaterialFeedsAndSpeeds(tool, params.materialId);
  const b = activeSession?.evaluate().boundingBox ?? null;
  let [x0, y0, z0] = b !== null ? b.min : [0, 0, 0];
  let x1 = b !== null ? Math.max(b.max[0], x0 + 24) : 40;
  let y1 = b !== null ? Math.max(b.max[1], y0 + 24) : 30;
  let z1 = b !== null ? Math.max(b.max[2], z0 + 10) : 20;
  const pad = params.strategy === '2d-contour' ? tool.diameterMm + 4 : 2;
  let stockBoundsMm: BoundingBox = { min: [x0 - pad, y0 - pad, z0], max: [x1 + pad, y1 + pad, z1] };
  let clearanceZMm = z1 + 12;
  let retractZMm = z1 + 4;
  const is5x = params.strategy === '3plus2-positional' || params.strategy === '5-axis-swarf';

  const makeSetup = (bounds: BoundingBox, clrZ: number, retZ: number): CamSetupSpec => ({
    id: `setup-${params.wcsOffset.toLowerCase()}`,
    name: `${params.strategy} (${params.wcsOffset})`,
    stock: { kind: 'box', boundingBoxMm: bounds, materialId: params.materialId, sourceTag: 'reference-default' },
    wcs: { ...DEFAULT_WCS_G54, gCodeOffset: params.wcsOffset },
    clearanceZMm: clrZ,
    retractZMm: retZ,
    machineEnvelope: DEFAULT_CNC_ENVELOPE_MM,
    ...(is5x ? { kinematics: DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS } : {}),
  });

  let setup = makeSetup(stockBoundsMm, clearanceZMm, retractZMm);
  let op: CamOperationResult;
  let targetSurfaceFn: (xMm: number, yMm: number) => number = () => z0;
  let geometrySource: CamGeometrySource = b !== null ? 'active-document' : 'demo-fallback';
  let geometrySourceLabel =
    b !== null ? 'Active document solid' : 'Demo Proxy Geometry — empty document (40×30×20 mm block)';
  let effectiveStepoverMm = params.stepoverMm;
  const warnings: string[] = [];
  const demoWarn = (suffix = '40×30×20 mm demo block.'): void => {
    warnings.push(`No visible solid in active document — showing labeled ${suffix}`);
  };
  const commonFeeds = {
    spindleRpm: feeds.spindleRpm,
    feedRateMmPerMin: feeds.feedRateMmPerMin,
    plungeFeedMmPerMin: feeds.plungeFeedMmPerMin,
  };

  const applyActiveTargetBounds = (tb: BoundingBox): void => {
    [x0, y0, z0] = tb.min;
    [x1, y1, z1] = tb.max;
    stockBoundsMm = { min: [x0 - 2, y0 - 2, z0], max: [x1 + 2, y1 + 2, z1] };
    clearanceZMm = z1 + 12;
    retractZMm = z1 + 4;
    setup = makeSetup(stockBoundsMm, clearanceZMm, retractZMm);
  };
  const run3DParallelOnShape = (shapeId: ShapeId, linearDeflectionMm: number, floorZ: number): CamOperationResult => {
    const resolved = resolveCamStepoverMm(params.stepoverMm, Math.max(1e-3, y1 - y0));
    effectiveStepoverMm = resolved.effectiveStepoverMm;
    if (resolved.warning !== null) warnings.push(resolved.warning);
    const surfaceModel = createHybridSurfaceModelFromBRep(k, shapeId, { linearDeflectionMm });
    targetSurfaceFn = (x, y) => {
      const z = surfaceModel.evaluateSurfaceZ(x, y);
      return Number.isFinite(z) ? z : floorZ;
    };
    return generate3DParallelToolpath(surfaceModel, {
      operationId: 'op-3d-parallel',
      name: '3D Parallel',
      tool,
      stepoverMm: effectiveStepoverMm,
      toleranceMm: 0.05,
      clearanceZMm,
      retractZMm,
      zigzag: true,
      ...commonFeeds,
    });
  };
  const runSwarfOnFaces = (shapeId: ShapeId, faceIndices: readonly number[]): CamOperationResult =>
    generate5AxisSwarfToolpath(k, shapeId, faceIndices, {
      operationId: 'op-5axis-swarf',
      name: '5-Axis Swarf',
      tool,
      setup,
      kinematics: DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
      rulingCount: 48,
      maxAxisStepDeg: 1.0,
      feedRateMmPerMin: feeds.feedRateMmPerMin,
      tcpcEnabled: true,
    });

  if (params.strategy === '2d-contour') {
    if (b === null) demoWarn();
    const r = Math.min(5, (x1 - x0) * 0.2, (y1 - y0) * 0.2);
    const botZ = Math.max(z0, z1 - Math.min(10, (z1 - z0) * 0.5));
    op = generate2DContourToolpath({
      operationId: 'op-2d-contour',
      name: '2D Contour',
      tool,
      contour: buildRoundedRectContour2D(x0, y0, x1, y1, r),
      side: 'outside',
      climbMilling: true,
      topZMm: z1,
      bottomZMm: botZ,
      stepdownMm: params.stepdownMm,
      clearanceZMm,
      retractZMm,
      leadInRadiusMm: 2,
      leadOutRadiusMm: 2,
      ...commonFeeds,
    });
    targetSurfaceFn = (x, y) => (isInsideRoundedRect(x, y, x0, y0, x1, y1, r) ? z1 : botZ);
  } else if (params.strategy === '2d-adaptive') {
    if (b === null) demoWarn();
    const px0 = x0 + 3, py0 = y0 + 3;
    const px1 = Math.max(px0 + tool.diameterMm * 2.6, x1 - 3);
    const py1 = Math.max(py0 + tool.diameterMm * 2.2, y1 - 3);
    const botZ = Math.max(z0 + 2, z1 - Math.min(6, (z1 - z0) * 0.4));
    op = generate2DAdaptiveToolpath({
      operationId: 'op-2d-adaptive',
      name: '2D Adaptive',
      tool,
      outerBoundary: [[px0, py0], [px1, py0], [px1, py1], [px0, py1]],
      topZMm: z1,
      bottomZMm: botZ,
      stepdownMm: params.stepdownMm,
      targetEngagementDeg: params.targetEngagementDeg,
      clearanceZMm,
      retractZMm,
      ...commonFeeds,
    });
    targetSurfaceFn = (x, y) =>
      x >= px0 + 0.05 && x <= px1 - 0.05 && y >= py0 + 0.05 && y <= py1 - 0.05 ? botZ : z1;
  } else if (params.strategy === '3d-parallel') {
    const activeResult =
      activeSession !== null
        ? withActiveDocumentSolidShape(
            (target) => {
              applyActiveTargetBounds(target.bbox);
              const prof = getPrecisionProfile(target.evaluation.state.precisionProfile);
              const linDefl = Math.min(
                0.1,
                resolveHorologyViewportLinearDeflection(
                  target.bbox,
                  target.evaluation.state.precisionProfile,
                  prof.defaultTessellation.linearDeflectionMm,
                ),
              );
              geometrySource = 'active-document';
              geometrySourceLabel = `Active solid: ${target.title} (${String(target.kernel.getFaceDescriptors(target.shapeId).length)} faces)`;
              return run3DParallelOnShape(target.shapeId, linDefl, z0);
            },
            { kernel: k, session: activeSession },
          )
        : null;

    if (activeResult !== null) {
      op = activeResult;
    } else {
      geometrySource = 'demo-fallback';
      geometrySourceLabel = 'Demo Proxy Geometry — empty document (40×30×20 mm reference block)';
      demoWarn();
      op = withTempShapes(k, (track) =>
        run3DParallelOnShape(track(k.createBox({ width: x1 - x0, depth: y1 - y0, height: z1 - z0, origin: [x0, y0, z0] })), 0.1, z0),
      );
    }
  } else if (params.strategy === '3plus2-positional') {
    if (b === null) demoWarn('40×30×20 mm demo workplane.');
    const t = (20 * Math.PI) / 180;
    const localOp = generate2DContourToolpath({
      operationId: 'op-3plus2-local',
      tool,
      contour: buildRoundedRectContour2D(-10, -8, 10, 8, 3),
      side: 'outside',
      climbMilling: true,
      topZMm: 0,
      bottomZMm: -Math.min(4, params.stepdownMm),
      stepdownMm: params.stepdownMm,
      clearanceZMm: 12,
      retractZMm: 4,
      ...commonFeeds,
    });
    op = generateTiltedWorkplane3Plus2Operation({
      operationId: 'op-3plus2',
      name: '3+2 Workplane',
      tool,
      setup,
      kinematics: DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
      workplaneFrame: {
        originMm: [0.5 * (x0 + x1), 0.5 * (y0 + y1), z1],
        xAxis: [1, 0, 0],
        yAxis: [0, Math.cos(t), Math.sin(t)],
        zAxis: [0, -Math.sin(t), Math.cos(t)],
      },
      localMoves: localOp.moves,
    });
  } else {
    let activeSolidTitle: string | null = null;
    const activeSwarf =
      activeSession !== null
        ? withActiveDocumentSolidShape(
            (target) => {
              activeSolidTitle = target.title;
              const eligible = selectSwarfEligibleFaces(target.kernel, target.shapeId);
              if (eligible.length === 0) return null;
              applyActiveTargetBounds(target.bbox);
              geometrySource = 'active-document';
              geometrySourceLabel = `Active solid: ${target.title} (${String(eligible.length)} swarf face${eligible.length === 1 ? '' : 's'})`;
              return runSwarfOnFaces(target.shapeId, eligible);
            },
            { kernel: k, session: activeSession },
          )
        : null;

    if (activeSwarf !== null) {
      op = activeSwarf;
    } else {
      geometrySource = 'demo-fallback';
      geometrySourceLabel =
        activeSolidTitle !== null
          ? `Demo Proxy Geometry — "${activeSolidTitle}" has no ruled/drafted swarf face`
          : 'Demo Proxy Geometry — empty document (tilted cone 5-axis demo)';
      if (activeSolidTitle !== null) {
        warnings.push(`Active solid "${activeSolidTitle}" has no conical, cylindrical, ruled-NURBS, or drafted swarf face — showing labeled tilted-cone 5-axis demo.`);
      } else {
        demoWarn('tilted-cone 5-axis demo.');
      }
      const cx = 0.5 * (x0 + x1), cy = 0.5 * (y0 + y1);
      const rBot = Math.min(16, (x1 - x0) * 0.4);
      op = withTempShapes(k, (track) => {
        const raw = track(
          k.createCone({
            bottomRadius: rBot,
            topRadius: Math.max(4, rBot * 0.68),
            height: Math.max(12, z1 - z0),
            origin: [cx, cy, z0],
          }),
        );
        const tilted = track(k.rotateShape(raw, [cx, cy, z0], [0, 1, 0], (12 * Math.PI) / 180));
        let faceIdx = 0;
        const nFaces = k.getFaceDescriptors(tilted).length;
        for (let i = 0; i < nFaces; i += 1) {
          if (k.getFaceSurfaceData(tilted, i).kind === 'cone') {
            faceIdx = i;
            break;
          }
        }
        return runSwarfOnFaces(tilted, [faceIdx]);
      });
    }
  }

  const program = assembleCamProgram(`cam-${params.strategy}`, `SJ Cad ${params.strategy}`, setup, [op]);
  const overlay = buildCamToolpathOverlay(program);
  const { linearMoveCount, analyticArcCount, totalCutLengthMm, rapidLengthMm, estimatedTimeSec, maxEngagementAngleDeg } = program;
  return {
    sessionState: { program, targetSurfaceFn, stockBoundsMm },
    payload: buildCamResultPayload(params, {
      programId: program.id,
      strategy: params.strategy,
      axisTier: op.axisTier,
      tool,
      materialName: matPreset.name,
      spindleRpm: feeds.spindleRpm,
      feedRateMmPerMin: feeds.feedRateMmPerMin,
      moveCount: op.moves.length,
      linearMoveCount,
      analyticArcCount,
      totalCutLengthMm,
      rapidLengthMm,
      estimatedTimeSec,
      maxEngagementAngleDeg,
      maxAxisStepDeg: op.maxAxisStepDeg ?? 0,
      warnings,
      overlay,
      geometrySource,
      geometrySourceLabel,
      effectiveStepoverMm,
    }),
    transferables: extractOverlayTransferables(overlay),
  };
}

function packCamOverlay(
  rapid: readonly number[],
  cut: readonly number[],
  quills: readonly number[],
  boundingBox: BoundingBox,
): CamToolpathOverlayPayload {
  return {
    rapidSegments: new Float32Array(rapid),
    cutSegments: new Float32Array(cut),
    axisTickSegments: new Float32Array(quills),
    boundingBox,
  };
}

function buildReferenceTurningProfile(
  stockOdMm: number,
  chuckClearanceZMm: number,
  bladeWidthMm: number,
  machineStyle: 'conventional-chuck' | 'swiss-guide-bushing',
): TurningProfile2D {
  const stockR = stockOdMm / 2;
  const r2 = clampNum(stockR - Math.min(1.0, stockR * 0.15), 0.35, stockR * 0.85);
  const r1 = clampNum(r2 - Math.min(1.5, r2 * 0.25), 0.2, r2 * 0.72);
  const maxSafeLen = Math.max(4, Math.abs(chuckClearanceZMm) - bladeWidthMm - 2.0);
  const targetLen =
    machineStyle === 'swiss-guide-bushing'
      ? Math.min(maxSafeLen, Math.max(10, stockOdMm * 3.35))
      : Math.min(maxSafeLen, Math.max(8, stockOdMm * 1.8));
  const zBack = -Math.round(targetLen * 100) / 100;
  const zMid = -Math.round(targetLen * 0.42 * 100) / 100;
  const ch = Math.min(0.4, r1 * 0.25, Math.abs(zMid) * 0.15);
  return {
    odSegments: [
      { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: r1 - ch, z1Mm: 0 },
      { kind: 'line', r0Mm: r1 - ch, z0Mm: 0, r1Mm: r1, z1Mm: -ch },
      { kind: 'line', r0Mm: r1, z0Mm: -ch, r1Mm: r1, z1Mm: zMid },
      { kind: 'line', r0Mm: r1, z0Mm: zMid, r1Mm: r2, z1Mm: zMid },
      { kind: 'line', r0Mm: r2, z0Mm: zMid, r1Mm: r2, z1Mm: zBack },
    ],
    idSegments: [],
    zFrontMm: 0,
    zBackMm: zBack,
    maxOdMm: r2 * 2,
    minIdMm: 0,
  };
}

function createBboxAccumulator(): {
  grow(x: number, y: number, z: number): void;
  finish(fallback: BoundingBox): BoundingBox;
} {
  let [minX, minY, minZ, maxX, maxY, maxZ] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  return {
    grow(x, y, z) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    },
    finish(fallback) {
      return Number.isFinite(minX) ? { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] } : fallback;
    },
  };
}

function buildTurningOverlay(program: TurningProgram): {
  readonly overlay: CamToolpathOverlayPayload;
  readonly moveCount: number;
  readonly linearMoveCount: number;
  readonly analyticArcCount: number;
  readonly totalCutLengthMm: number;
  readonly rapidLengthMm: number;
} {
  const rapid: number[] = [];
  const cut: number[] = [];
  let moveCount = 0;
  let linearMoveCount = 0;
  let analyticArcCount = 0;
  let totalCutLengthMm = 0;
  let rapidLengthMm = 0;
  const box = createBboxAccumulator();
  const grow = (r: number, z: number): void => box.grow(r, 0, z);
  let curR = program.stock.stockOdMm / 2 + 2;
  let curZ = program.profile.zFrontMm + 2;
  for (const op of program.operations) {
    for (const m of op.moves) {
      if (m.rMm === undefined && m.zMm === undefined) continue;
      const nr = m.rMm ?? curR;
      const nz = m.zMm ?? curZ;
      moveCount += 1;
      const dist = Math.hypot(nr - curR, nz - curZ);
      grow(curR, curZ);
      grow(nr, nz);
      if (m.kind === 'rapid') {
        rapid.push(curR, 0, curZ, nr, 0, nz);
        rapidLengthMm += dist;
      } else if (m.kind === 'linear' || m.kind === 'thread-pass') {
        cut.push(curR, 0, curZ, nr, 0, nz);
        linearMoveCount += 1;
        totalCutLengthMm += dist;
      } else if (m.kind === 'arc-cw' || m.kind === 'arc-ccw') {
        analyticArcCount += 1;
        const cR = curR + (m.centerOffsetRMm ?? 0);
        const cZ = curZ + (m.centerOffsetZMm ?? 0);
        const rad = Math.hypot(curR - cR, curZ - cZ);
        const a0 = Math.atan2(curR - cR, curZ - cZ);
        let a1 = Math.atan2(nr - cR, nz - cZ);
        const cw = m.kind === 'arc-cw';
        if (cw && a1 >= a0) a1 -= 2 * Math.PI;
        if (!cw && a1 <= a0) a1 += 2 * Math.PI;
        const segs = 12;
        let pr = curR;
        let pz = curZ;
        for (let i = 1; i <= segs; i += 1) {
          const ang = a0 + ((a1 - a0) * i) / segs;
          const sr = i === segs ? nr : cR + rad * Math.sin(ang);
          const sz = i === segs ? nz : cZ + rad * Math.cos(ang);
          cut.push(pr, 0, pz, sr, 0, sz);
          totalCutLengthMm += Math.hypot(sr - pr, sz - pz);
          grow(sr, sz);
          pr = sr;
          pz = sz;
        }
      }
      curR = nr;
      curZ = nz;
    }
  }
  const bb = box.finish({
    min: [0, 0, program.profile.zBackMm],
    max: [program.stock.stockOdMm / 2, 0, 0],
  });
  return {
    overlay: packCamOverlay(rapid, cut, [], { min: [-bb.max[0], -bb.max[0], bb.min[2]], max: [bb.max[0], bb.max[0], bb.max[2]] }),
    moveCount,
    linearMoveCount,
    analyticArcCount,
    totalCutLengthMm,
    rapidLengthMm,
  };
}

function resolveTurningContext(
  params: CamGenerateRequestParams,
  k: BRepKernel,
  activeSession: DocumentSession | null,
  fallbackLabel: string,
  checkChuckZ: boolean,
): {
  readonly precisionProfile: 'horology' | 'machining' | 'leather';
  readonly geometrySource: CamGeometrySource;
  readonly geometrySourceLabel: string;
  readonly extracted: TurningProfile2D | null;
} {
  const t = params.turning!;
  const docProfile = activeSession?.evaluate().state.precisionProfile;
  const precisionProfile =
    docProfile ?? (t.machineStyle === 'swiss-guide-bushing' && t.stockOdMm <= 6 ? 'horology' : 'machining');
  let geometrySource: CamGeometrySource = 'demo-fallback';
  let geometrySourceLabel = fallbackLabel;
  const extracted =
    activeSession !== null
      ? withActiveDocumentSolidShape(
          (target) => {
            try {
              const prof = extractTurningProfileFromBRep(target.kernel, target.shapeId);
              if (
                prof.maxOdMm <= t.stockOdMm + 1e-6 &&
                (!checkChuckZ || prof.zBackMm - t.grooveBladeWidthMm >= t.chuckClearanceZMm + 1e-4)
              ) {
                geometrySource = 'active-document';
                geometrySourceLabel = `Active revolved solid: ${target.title} (Ø${prof.maxOdMm.toFixed(2)} × ${(prof.zFrontMm - prof.zBackMm).toFixed(2)} mm)`;
                return prof;
              }
            } catch {
              // Non-axisymmetric active solid falls back cleanly
            }
            return null;
          },
          { kernel: k, session: activeSession },
        )
      : null;
  return { precisionProfile, geometrySource, geometrySourceLabel, extracted };
}

function buildTurningStockSpec(
  params: CamGenerateRequestParams,
  spanLenMm: number,
): TurningStockSpec {
  const t = params.turning!;
  return {
    stockOdMm: t.stockOdMm,
    stockLengthMm: Math.max(Math.abs(t.chuckClearanceZMm) + 12, spanLenMm + t.grooveBladeWidthMm + 15),
    frontFaceAllowanceMm: t.stockOdMm <= 6 ? 0.2 : 0.5,
    chuckClearanceZMm: t.chuckClearanceZMm,
    machineStyle: t.machineStyle,
    guideBushingMaxStickoutRatio: 3.0,
    materialId: params.materialId,
    sourceTag: 'reference-default',
  };
}

function buildCamResultPayload(
  params: CamGenerateRequestParams,
  opts: {
    readonly programId: string;
    readonly strategy?: CamGenerateResultPayload['strategy'];
    readonly axisTier: CamGenerateResultPayload['axisTier'];
    readonly tool: { readonly id: string; readonly name: string };
    readonly materialName?: string;
    readonly spindleRpm?: number;
    readonly feedRateMmPerMin?: number;
    readonly moveCount: number;
    readonly linearMoveCount: number;
    readonly analyticArcCount?: number;
    readonly totalCutLengthMm?: number;
    readonly rapidLengthMm?: number;
    readonly estimatedTimeSec?: number;
    readonly maxEngagementAngleDeg?: number;
    readonly maxAxisStepDeg?: number;
    readonly sourceTag?: CamGenerateResultPayload['sourceTag'];
    readonly warnings: readonly string[];
    readonly overlay: CamToolpathOverlayPayload;
    readonly geometrySource: CamGeometrySource;
    readonly geometrySourceLabel: string;
    readonly effectiveStepoverMm?: number;
    readonly turningMeta?: CamGenerateResultPayload['turningMeta'];
    readonly workholdingMeta?: CamGenerateResultPayload['workholdingMeta'];
    readonly highSpeedMeta?: CamGenerateResultPayload['highSpeedMeta'];
    readonly holemakingMeta?: CamGenerateResultPayload['holemakingMeta'];
  },
): CamGenerateResultPayload {
  const { tool, strategy, materialName, sourceTag, ...rest } = opts;
  return {
    spindleRpm: 0,
    feedRateMmPerMin: 0,
    analyticArcCount: 0,
    totalCutLengthMm: 0,
    rapidLengthMm: 0,
    estimatedTimeSec: 0,
    maxEngagementAngleDeg: 0,
    maxAxisStepDeg: 0,
    ...rest,
    strategy: strategy ?? params.turning!.operation,
    toolId: tool.id,
    toolName: tool.name,
    materialId: params.materialId,
    materialName: materialName ?? DEFAULT_MATERIAL_PRESETS[params.materialId].name,
    wcsOffset: params.wcsOffset,
    sourceTag: sourceTag ?? 'reference-default',
  };
}

function handleGenerateTurningToolpath(
  params: CamGenerateRequestParams,
  k: BRepKernel,
  activeSession: DocumentSession | null,
): { readonly payload: CamGenerateResultPayload; readonly transferables: Transferable[]; readonly program: TurningProgram } {
  const t = params.turning!;
  if (
    [t.stockOdMm, t.threadPitchMm, t.grooveBladeWidthMm, t.cssMPerMin].some((v) => !Number.isFinite(v) || v <= 0) ||
    !Number.isFinite(t.chuckClearanceZMm) ||
    t.chuckClearanceZMm >= 0 ||
    !Number.isFinite(t.maxRpmG50) ||
    t.maxRpmG50 < 100
  ) {
    throw new RangeError('Turning parameters must be valid finite numbers (stockOd > 0, chuckClearanceZ < 0, pitch/blade/CSS > 0, maxRPM >= 100).');
  }
  const { precisionProfile, geometrySource, geometrySourceLabel, extracted } = resolveTurningContext(
    params,
    k,
    activeSession,
    `Demo Proxy Geometry — stepped ${t.machineStyle === 'swiss-guide-bushing' ? 'Swiss arbor' : 'lathe shaft'} (create/select a revolved solid to turn your part)`,
    true,
  );
  const profile =
    extracted ?? buildReferenceTurningProfile(t.stockOdMm, t.chuckClearanceZMm, t.grooveBladeWidthMm, t.machineStyle);
  const stock = buildTurningStockSpec(params, profile.zFrontMm - profile.zBackMm);

  const isMicro = t.stockOdMm <= 6.0 || precisionProfile === 'horology';
  const odTool = findTurningToolPreset(isMicro ? 'turn-od-horology-r005' : 'turn-od-cnmg-r04')!;
  const grooveBase = findTurningToolPreset(isMicro ? 'turn-groove-horology-02mm' : 'turn-groove-2mm')!;
  const partBase = findTurningToolPreset(isMicro ? 'turn-parting-horology-05mm' : 'turn-parting-2mm')!;
  const grooveTool = { ...grooveBase, bladeWidthMm: t.grooveBladeWidthMm };
  const partingTool = { ...partBase, bladeWidthMm: t.grooveBladeWidthMm };
  const threadTool = findTurningToolPreset('turn-thread-60deg')!;

  const partLen = profile.zFrontMm - profile.zBackMm;
  const frontSeg = profile.odSegments.find((s) => s.kind === 'line' && Math.abs(s.r0Mm - s.r1Mm) < 1e-6 && s.r0Mm > 0);
  const frontR = frontSeg !== undefined ? frontSeg.r0Mm : profile.maxOdMm * 0.35;
  const rearR = profile.maxOdMm / 2;
  const gWidth = Math.max(t.grooveBladeWidthMm, t.grooveBladeWidthMm * 1.15);
  const gFrontZ = Math.max(profile.zBackMm + gWidth + 1.0, -partLen * 0.58);
  const gBackZ = gFrontZ - gWidth;
  const threadZStart = -Math.min(0.6, partLen * 0.05);
  const threadZEnd = Math.max(profile.zBackMm + 2.0, -partLen * 0.36);

  const op = t.operation;
  const includeAll = op === 'turn-swiss-complete';
  const program = generateTurningProgram({
    id: `h07-${op}`,
    precisionProfile,
    wcsOffset: params.wcsOffset,
    profile,
    stock,
    odTool,
    surfaceSpeedMPerMin: t.cssMPerMin,
    maxRpmClamp: t.maxRpmG50,
    includeFacing: includeAll || op === 'turn-od-rough',
    includeOdRough: includeAll || op === 'turn-od-rough',
    includeOdFinish: includeAll || op === 'turn-od-finish',
    ...(includeAll || op === 'turn-od-groove'
      ? {
          grooveTool,
          grooves: [
            {
              zFrontMm: gFrontZ,
              zBackMm: gBackZ,
              topRadiusMm: rearR,
              bottomRadiusMm: Math.max(rearR * 0.55, rearR - Math.min(1.2, rearR * 0.25)),
            },
          ],
        }
      : {}),
    ...(includeAll || op === 'turn-od-thread'
      ? {
          threadTool,
          threads: [
            {
              designation: `M${(frontR * 2).toFixed(1)}x${t.threadPitchMm.toFixed(3)}`,
              majorDiameterMm: frontR * 2,
              pitchMm: t.threadPitchMm,
              zStartMm: threadZStart,
              zEndMm: threadZEnd,
            },
          ],
        }
      : {}),
    ...(includeAll || op === 'turn-parting'
      ? {
          partingTool,
          parting: {
            zPartBackMm: profile.zBackMm,
            outerRadiusMm: rearR,
            bladeDatumEdge: 'left',
          },
        }
      : {}),
  });

  const built = buildTurningOverlay(program);
  return {
    program,
    ...buildTurningCamReply(params, t, {
      programId: program.id,
      axisTier: '2.5-axis',
      tool: odTool,
      spindleRpm: Math.round(t.maxRpmG50),
      feedRateMmPerMin: Math.round(t.cssMPerMin),
      ...built,
      estimatedTimeSec: program.totalEstimatedTimeSec,
      warnings: program.warnings,
      geometrySource,
      geometrySourceLabel,
      swissZoneCount: program.swissZoneCount,
      operationCount: program.operations.length,
    }),
  };
}

function buildTurningCamReply(
  params: CamGenerateRequestParams,
  t: NonNullable<CamGenerateRequestParams['turning']>,
  spec: Omit<Parameters<typeof buildCamResultPayload>[1], 'turningMeta'> & {
    readonly swissZoneCount: number;
    readonly operationCount: number;
    readonly turningMetaExtra?: Partial<NonNullable<CamGenerateResultPayload['turningMeta']>>;
  },
): { readonly payload: CamGenerateResultPayload; readonly transferables: Transferable[] } {
  const { swissZoneCount, operationCount, turningMetaExtra, ...base } = spec;
  return {
    payload: buildCamResultPayload(params, {
      ...base,
      turningMeta: {
        machineStyle: t.machineStyle,
        swissZoneCount,
        operationCount,
        stockOdMm: t.stockOdMm,
        chuckClearanceZMm: t.chuckClearanceZMm,
        ...turningMetaExtra,
      },
    }),
    transferables: extractOverlayTransferables(base.overlay),
  };
}

function buildMillTurnOverlay(program: MillTurnProgram): {
  readonly overlay: CamToolpathOverlayPayload;
  readonly moveCount: number;
  readonly linearMoveCount: number;
  readonly totalCutLengthMm: number;
  readonly rapidLengthMm: number;
  readonly cAxisIndexCount: number;
} {
  const rapid: number[] = [];
  const cut: number[] = [];
  const quills: number[] = [];
  let moveCount = 0;
  let linearMoveCount = 0;
  let totalCutLengthMm = 0;
  let rapidLengthMm = 0;
  let cAxisIndexCount = 0;
  const box = createBboxAccumulator();
  const grow = (x: number, y: number, z: number): void => box.grow(x, y, z);
  const quillLen = clampNum(program.stock.stockOdMm * 0.3, 2.0, 8.0);
  let curR = program.stock.stockOdMm / 2 + 2;
  let curY = 0;
  let curZ = 2;
  let curC = 0;
  let curX = curR;
  let curYw = 0;

  for (const op of program.operations) {
    cAxisIndexCount += op.cAxisIndexCount;
    let inSubWcs = false;
    let opCutCounter = 0;
    for (const m of op.moves) {
      if (m.kind === 'sub-wcs') {
        inSubWcs = m.wcs !== 'G54';
        continue;
      }
      if (m.kind !== 'rapid' && m.kind !== 'linear' && m.kind !== 'parting-cutoff' && m.kind !== 'sub-rapid' && m.kind !== 'sub-linear') {
        continue;
      }
      if (m.kind === 'sub-rapid' || m.kind === 'sub-linear') {
        if (m.subZMm === undefined) continue;
        const nz = m.subZMm;
        moveCount += 1;
        grow(0, 0, nz);
        if (m.kind === 'sub-rapid') {
          rapid.push(0, 0, curZ, 0, 0, nz);
          rapidLengthMm += Math.abs(nz - curZ);
        } else {
          cut.push(0, 0, curZ, 0, 0, nz);
          linearMoveCount += 1;
          totalCutLengthMm += Math.abs(nz - curZ);
        }
        curZ = nz;
        continue;
      }
      const nr = m.rMm ?? curR;
      const nyLocal = m.yMm ?? curY;
      const nz = m.zMm ?? curZ;
      const nc = m.cDeg ?? curC;
      let nx: number;
      let nyw: number;
      if (m.polarXcMm !== undefined && m.polarYcMm !== undefined) {
        nx = m.polarXcMm;
        nyw = m.polarYcMm;
      } else {
        const cRad = (nc * Math.PI) / 180;
        const cosC = Math.cos(cRad);
        const sinC = Math.sin(cRad);
        nx = nr * cosC - nyLocal * sinC;
        nyw = nr * sinC + nyLocal * cosC;
      }
      const dist = Math.hypot(nx - curX, nyw - curYw, nz - curZ);
      moveCount += 1;
      grow(curX, curYw, curZ);
      grow(nx, nyw, nz);
      if (m.kind === 'rapid') {
        rapid.push(curX, curYw, curZ, nx, nyw, nz);
        rapidLengthMm += dist;
      } else {
        cut.push(curX, curYw, curZ, nx, nyw, nz);
        linearMoveCount += 1;
        totalCutLengthMm += dist;
        if (quills.length < 720 && opCutCounter % 2 === 0) {
          let qx = 0;
          let qy = 0;
          let qz = 0;
          if (inSubWcs) {
            qz = -quillLen;
          } else if (op.tool.orientation === 'axial') {
            qz = quillLen;
          } else {
            const cRad = (nc * Math.PI) / 180;
            qx = Math.cos(cRad) * quillLen;
            qy = Math.sin(cRad) * quillLen;
          }
          quills.push(nx, nyw, nz, nx + qx, nyw + qy, nz + qz);
          grow(nx + qx, nyw + qy, nz + qz);
        }
        opCutCounter += 1;
      }
      curR = nr;
      curY = nyLocal;
      curZ = nz;
      curC = nc;
      curX = nx;
      curYw = nyw;
    }
  }
  const r = program.stock.stockOdMm / 2;
  return {
    overlay: packCamOverlay(rapid, cut, quills, box.finish({ min: [-r, -r, program.stock.chuckClearanceZMm], max: [r, r, 2] })),
    moveCount,
    linearMoveCount,
    totalCutLengthMm,
    rapidLengthMm,
    cAxisIndexCount,
  };
}

function handleGenerateMillTurnToolpath(
  params: CamGenerateRequestParams,
  k: BRepKernel,
  activeSession: DocumentSession | null,
): { readonly payload: CamGenerateResultPayload; readonly transferables: Transferable[]; readonly program: MillTurnProgram } {
  const t = params.turning!;
  const mt = t.millTurn ?? {
    machinePresetId: 'haas-st10y-millturn' as const,
    featureSizeMm: Math.min(8, t.stockOdMm * 0.68),
    liveToolDiameterMm: Math.min(2, t.stockOdMm * 0.2),
    cutDepthMm: 5,
    featureCount: 6,
    liveRpm: 3000,
    includeSubSpindleTransfer: t.operation === 'millturn-swiss-subspindle-complete',
  };
  const machine = MILLTURN_MACHINE_PRESETS[mt.machinePresetId];
  if (machine === undefined) {
    throw new RangeError(`Unknown mill-turn machine preset: ${String(mt.machinePresetId)}`);
  }
  const { precisionProfile, geometrySource, geometrySourceLabel } = resolveTurningContext(
    params,
    k,
    activeSession,
    `Demo Proxy Geometry — ${machine.name} bar stock (Ø${t.stockOdMm.toFixed(2)} mm)`,
    false,
  );
  const maxPartLen = Math.max(12, Math.abs(t.chuckClearanceZMm) - t.grooveBladeWidthMm - 4);
  const partLen = clampNum(Math.max(24, mt.cutDepthMm + 10), 12, maxPartLen);
  const stock = buildTurningStockSpec(params, partLen);

  const live = (baseId: string): LiveToolSpec => {
    const base = findLiveToolPreset(baseId)!;
    return {
      ...base,
      diameterMm: mt.liveToolDiameterMm,
      minRpm: 100,
      maxRpm: Math.max(base.maxRpm, machine.maxLiveToolRpm),
      sourceTag: 'reference-default',
    };
  };
  const subTool = findLiveToolPreset(precisionProfile === 'horology' ? 'live-saw-03mm-horology-radial' : 'live-chamfer-4mm-axial')!;

  const op = t.operation;
  const wantSub = mt.includeSubSpindleTransfer || op === 'millturn-swiss-subspindle-complete';
  const clampedSides = ([2, 4, 6, 8] as const).includes(Math.round(mt.featureCount) as 2 | 4 | 6 | 8)
    ? (Math.round(mt.featureCount) as 2 | 4 | 6 | 8)
    : 6;
  const holeCount = Math.max(1, Math.round(mt.featureCount));
  const radialAngles = Array.from({ length: holeCount }, (_, i) => Number(((360 * i) / holeCount).toFixed(3)));
  const yCenterMm = Number(Math.min(2.0, t.stockOdMm * 0.15, machine.yTravelHalfMm * 0.35).toFixed(4));
  const gripLen = Math.min(Math.max(precisionProfile === 'horology' ? 1.5 : 3.0, partLen * 0.3), partLen - t.grooveBladeWidthMm - 1.5);
  const drillCommon = {
    peckDepthMm: Math.min(mt.cutDepthMm, mt.liveToolDiameterMm * 2.0),
    retractClearanceMm: 2.0,
    liveRpm: mt.liveRpm,
    plungeFeedMmPerMin: 120,
  };

  const program = generateMillTurnProgram({
    id: `h07-${op}`,
    precisionProfile,
    wcsOffset: params.wcsOffset,
    machine,
    stock,
    ...(op === 'millturn-c-polar-hex' || op === 'millturn-swiss-subspindle-complete'
      ? {
          cPolarPolygons: [{
            tool: live('live-em-6mm-axial'),
            spec: {
              sides: clampedSides,
              acrossFlatsMm: mt.featureSizeMm,
              zStartMm: 0,
              zEndMm: -mt.cutDepthMm,
              stepdownMm: Math.min(mt.cutDepthMm, Math.max(0.5, mt.cutDepthMm / 2)),
              liveRpm: mt.liveRpm,
              feedMmPerMin: 280,
            },
          }],
        }
      : {}),
    ...(op === 'millturn-axial-bolt-circle'
      ? {
          axialBoltCircles: [{
            tool: live('live-drill-3mm-axial'),
            spec: { holeCount, boltCircleDiameterMm: mt.featureSizeMm, startAngleDeg: 0, zStartMm: 0, depthMm: mt.cutDepthMm, ...drillCommon },
          }],
        }
      : {}),
    ...(op === 'millturn-radial-cross-drill'
      ? {
          radialCrossDrills: [{
            tool: live('live-drill-25mm-radial'),
            spec: { anglesDeg: radialAngles, zCenterMm: -clampNum(partLen * 0.4, 4, 12), depthFromOdMm: mt.cutDepthMm, ...drillCommon },
          }],
        }
      : {}),
    ...(op === 'millturn-y-axis-slot' || (op === 'millturn-swiss-subspindle-complete' && machine.hasYAxis)
      ? {
          yAxisSlots: [{
            tool: live('live-em-4mm-radial'),
            spec: {
              planeMode: 'radial-yz',
              cAngleDeg: 0,
              yCenterMm,
              slotWidthMm:
                op === 'millturn-y-axis-slot'
                  ? mt.featureSizeMm
                  : clampNum(mt.featureSizeMm, mt.liveToolDiameterMm, t.stockOdMm * 0.35),
              zStartMm: -2,
              zEndMm: -2 - mt.cutDepthMm,
              floorRadiusOrZMm: Math.max(0.5, t.stockOdMm / 2 - Math.min(2.0, t.stockOdMm * 0.15)),
              stepdownMm: Math.max(0.5, mt.liveToolDiameterMm * 0.5),
              liveRpm: mt.liveRpm,
              feedMmPerMin: 240,
            },
          }],
        }
      : {}),
    ...(wantSub
      ? {
          subSpindleTransfer: {
            tool: subTool,
            spec: {
              partLengthMm: partLen,
              partingZBackMm: -partLen,
              partingBladeWidthMm: t.grooveBladeWidthMm,
              bladeDatumEdge: 'left',
              gripLengthMm: gripLen,
              minTransferClearanceMm: 0.5,
              syncRpm: Math.min(1500, machine.maxMainSpindleRpm, machine.maxSubSpindleRpm),
              subWcsOffset: 'G55',
              backWorkKind: precisionProfile === 'horology' ? 'back-screw-slot' : 'back-chamfer',
              backWorkDepthMm: precisionProfile === 'horology' ? 0.4 : 0.6,
            },
          },
        }
      : {}),
  });

  const { cAxisIndexCount, ...builtOverlay } = buildMillTurnOverlay(program);
  return {
    program,
    ...buildTurningCamReply(params, t, {
      programId: program.id,
      axisTier: '4-axis-indexed',
      tool: program.operations[0]!.tool,
      spindleRpm: Math.round(mt.liveRpm),
      feedRateMmPerMin: 240,
      ...builtOverlay,
      estimatedTimeSec: program.totalEstimatedTimeSec,
      warnings: program.warnings,
      geometrySource,
      geometrySourceLabel,
      swissZoneCount: 1,
      operationCount: program.operations.length,
      turningMetaExtra: {
        millTurnMode: true,
        liveOpCount: program.operations.length,
        hasSubSpindleTransfer: program.hasSubSpindleTransfer,
        cAxisIndexCount,
      },
    }),
  };
}

function pushBoxWireframe(dst: number[], b: BoundingBox): void {
  const x = [b.min[0], b.max[0]];
  const y = [b.min[1], b.max[1]];
  const z = [b.min[2], b.max[2]];
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      dst.push(
        x[0]!, y[i]!, z[j]!, x[1]!, y[i]!, z[j]!,
        x[i]!, y[0]!, z[j]!, x[i]!, y[1]!, z[j]!,
        x[i]!, y[j]!, z[0]!, x[i]!, y[j]!, z[1]!,
      );
    }
  }
}

export function buildWorkholdingPlanForContext(
  params: CamGenerateRequestParams,
  stockBoundsMm: BoundingBox,
  geometrySource: CamGeometrySource,
  geometrySourceLabel: string,
): {
  readonly plan: MultiSetupWorkholdingPlan;
  readonly payload: CamGenerateResultPayload;
  readonly transferables: Transferable[];
} {
  const wh = params.workholding!;
  const secondaryWcs: CamWcsOffset = params.wcsOffset === 'G55' ? 'G56' : 'G55';
  const plan = buildMultiSetupWorkholdingPlan({
    fixtureKind: wh.fixtureKind,
    machineId: wh.machineId,
    flipMode: wh.flipMode,
    stockBoundsMm,
    primaryWcs: params.wcsOffset,
    secondaryWcs,
    jawStepOrParallelHeightMm: wh.jawStepOrParallelHeightMm,
  });
  const rapid: number[] = [];
  const cut: number[] = [];
  const quills: number[] = [];
  const s0 = plan.setups[0]!;
  for (const ko of s0.keepOutBoxes) pushBoxWireframe(rapid, ko.boundsMm);
  pushBoxWireframe(cut, s0.transformedStockBoundsMm);
  const pushAxis = (dst: number[], o: Vec3, a: Vec3): void => {
    dst.push(o[0], o[1], o[2], o[0] + a[0] * 12, o[1] + a[1] * 12, o[2] + a[2] * 12);
  };
  for (const s of plan.setups) {
    const { originMm: o, xAxis, yAxis, zAxis } = s.wcsFrame;
    pushAxis(cut, o, xAxis);
    pushAxis(cut, o, yAxis);
    pushAxis(quills, o, zAxis);
  }
  const overlay = packCamOverlay(rapid, cut, quills, plan.assemblyBoundsMm);
  const segCount = Math.floor((rapid.length + cut.length) / 6);
  const payload = buildCamResultPayload(params, {
    programId: `wh-${wh.fixtureKind}-${wh.machineId}`,
    strategy: 'workholding-and-probing',
    axisTier: wh.flipMode === 'rotary-a90-g55-g57' ? '4-axis-indexed' : '3-axis',
    tool: resolveUiCamTool(params.toolId),
    moveCount: segCount,
    linearMoveCount: segCount,
    sourceTag: plan.sourceTag,
    warnings: plan.warnings,
    overlay,
    geometrySource,
    geometrySourceLabel,
    workholdingMeta: {
      ...mapProps(plan, ['fixtureKind', 'flipMode', 'totalKeepOutCount', 'fitsMachineEnvelope', 'passed']),
      machineId: plan.machine.id,
      setupCount: plan.setups.length,
      wcsList: plan.setups.map((s) => s.wcsOffset),
      collisionCount: plan.collisions.length,
      ...mapProps(s0.stackup, ['jawGripDepthMm', 'recommendedClearanceZMm']),
    } as unknown as NonNullable<CamGenerateResultPayload['workholdingMeta']>,
  });
  return { plan, payload, transferables: extractOverlayTransferables(overlay) };
}

function makePostBackPlot(
  passed: boolean,
  parsedMotionCount: number,
  maxTipErrorMm: number,
  maxAxisErrorDeg: number,
  maxArcRadiusErrorMm: number,
  s: readonly [boolean, boolean, boolean, boolean, boolean, boolean],
  parseErrors: readonly string[],
): CamPostResultPayload['backPlot'] {
  return {
    dialect: 'haas-ngc',
    passed,
    parsedMotionCount,
    maxTipErrorMm,
    maxAxisErrorDeg,
    maxArcRadiusErrorMm,
    safetyChecks: {
      hasSafeStartupModalBlock: s[0],
      hasExplicitUnitLock: s[1],
      hasSafeZFirstRetractBeforeToolChange: s[2],
      hasCleanProgramEnd: s[3],
      hasBalancedTcpcAndWorkplaneCancel: s[4],
      rotaryWithinLimits: s[5],
    },
    parseErrors,
  };
}

function makeCamPostPayload(
  base: {
    readonly dialect: CamPostResultPayload['dialect'];
    readonly displayName: string;
    readonly fileExtension: CamPostResultPayload['fileExtension'];
    readonly filename: string;
    readonly code: string;
    readonly lineCount: number;
    readonly bytes: number;
    readonly sourceTag: CamPostResultPayload['sourceTag'];
    readonly or08OwnerNote: string;
    readonly warnings: readonly string[];
    readonly backPlot: CamPostResultPayload['backPlot'];
  },
  extra?: Partial<Pick<CamPostResultPayload, 'probingBackPlot' | 'millTurnBackPlot' | 'turningBackPlot' | 'highSpeedPostReport' | 'holemakingPostReport'>>,
): CamPostResultPayload {
  return { ...base, ...extra };
}

export function buildWorkholdingProbePostPayload(
  params: CamPostRequestParams,
  plan: MultiSetupWorkholdingPlan | null,
  whParams: CamWorkholdingGenerateParams | null,
): CamPostResultPayload {
  const dialect = params.probingTarget!;
  const setup0 = plan?.setups[0];
  const sb: BoundingBox = setup0?.transformedStockBoundsMm ?? { min: [0, 0, 0], max: [60, 40, 20] };
  const cycle = params.probingCycle ?? whParams?.probeCycle ?? 'bore-boss-center';
  const stylusMm =
    params.probingStylusDiameterMm ??
    whParams?.stylusOrEdgeFinderDiameterMm ??
    (dialect === 'bridgeport-edge-finder-dro' ? 5.08 : 6.0);
  const wcsOffset = setup0?.wcsOffset ?? 'G54';
  const topZ = sb.max[2];
  const clearanceZMm = Math.max(topZ + 10, setup0?.stackup.recommendedClearanceZMm ?? topZ + 15);
  const targetOriginMm: Vec3 =
    cycle === 'corner-xy-pickup'
      ? [sb.min[0], sb.min[1], topZ]
      : [0.5 * (sb.min[0] + sb.max[0]), 0.5 * (sb.min[1] + sb.max[1]), topZ];
  const spanMin = Math.min(sb.max[0] - sb.min[0], sb.max[1] - sb.min[1]);
  const featureSizeMm = clampNum(spanMin * 0.6, stylusMm + 12, 40);
  const out = generateWorkholdingProbeRoutine({
    dialect,
    cycle,
    wcsOffset,
    outputUnits: params.outputUnits ?? 'mm',
    programNumber: params.programNumber ?? 9001,
    stylusOrEdgeFinderDiameterMm: stylusMm,
    targetOriginMm,
    featureSizeMm,
    probeDepthZMm: -5.0,
    clearanceZMm,
    ...(plan !== null ? { workholdingPlan: plan } : {}),
  });
  const bp = out.backPlot;
  const s = bp.safety;
  return makeCamPostPayload(
    {
      ...mapProps(out, ['dialect', 'displayName', 'fileExtension', 'filename', 'code', 'lineCount', 'bytes', 'sourceTag', 'or08OwnerNote', 'warnings']),
      backPlot: makePostBackPlot(
        bp.passed,
        bp.parsedProbeCallCount,
        bp.maxCompensationErrorMm,
        0,
        0,
        [
          s.hasSafeStartupAndUnitLock,
          s.hasValidStylusCompensation,
          s.hasSpindleStoppedForProbe,
          s.hasSafeRetractAndEnd,
          s.hasBalancedProbeOnOff,
          s.hasProtectedPositioning && s.hasValidWcsTarget,
        ],
        bp.failures,
      ),
    } as Parameters<typeof makeCamPostPayload>[0],
    { probingBackPlot: bp },
  );
}

function buildHighSpeedWorkbenchInput(
  params: CamGenerateRequestParams,
  overrides?: {
    readonly machineId?: HighSpeedWorkbenchInput['trochoidal']['machineId'];
    readonly mode?: HighSpeedWorkbenchInput['mode'];
    readonly outputUnits?: 'mm' | 'in';
  },
): HighSpeedWorkbenchInput {
  const hs = params.highSpeed!;
  const tool = resolveUiCamTool(params.toolId);
  const machineId = overrides?.machineId ?? hs.machineId;
  const mach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[machineId];
  const fs = computeMaterialFeedsAndSpeeds(tool, params.materialId);
  return {
    mode: overrides?.mode ?? hs.mode,
    trochoidal: {
      toolDiameterMm: tool.diameterMm,
      fluteCount: tool.fluteCount,
      spindleRpm: hs.spindleRpm ?? clampNum(fs.spindleRpm, mach.minSpindleRpm, mach.maxSpindleRpm),
      slotWidthMm: hs.slotWidthMm,
      slotLengthMm: hs.slotLengthMm,
      axialDepthMm: params.stepdownMm,
      radialStepoverMm: params.stepoverMm,
      targetChipThicknessMm: hs.targetChipThicknessMm ?? DEFAULT_MATERIAL_PRESETS[params.materialId].chipLoadMmPerTooth,
      materialId: params.materialId,
      machineId,
      applyRctf: hs.applyRctf,
      internalCornerRadiusMm: hs.internalCornerRadiusMm,
      outputUnits: overrides?.outputUnits ?? hs.outputUnits ?? 'mm',
    },
    shankDiameterMm: hs.shankDiameterMm ?? tool.shankDiameterMm,
    fluteLengthMm: hs.fluteLengthMm ?? Math.min(Math.max(tool.fluteLengthMm, params.stepdownMm), hs.overallStickoutMm),
    overallStickoutMm: hs.overallStickoutMm,
    substrate: hs.substrate,
    ...omitUndef({ maxAllowedDeflectionMm: hs.maxAllowedDeflectionMm, customFrf: hs.customFrf }),
  };
}

export function handleGenerateHighSpeedCam(params: CamGenerateRequestParams): {
  readonly result: HighSpeedWorkbenchResult;
  readonly input: HighSpeedWorkbenchInput;
  readonly payload: CamGenerateResultPayload;
  readonly transferables: Transferable[];
} {
  const wbInput = buildHighSpeedWorkbenchInput(params);
  const tr = wbInput.trochoidal;
  const result = buildHighSpeedCamWorkbench(wbInput);
  const a = result.trochoidalPlan?.analysis ?? evaluateTrochoidalSlotKinematics(tr);
  const seg = result.trochoidalPlan?.segments ?? null;
  const overlay = packCamOverlay(
    seg?.rapidSegments ?? [],
    seg?.cutSegments ?? [],
    [],
    seg?.boundingBox ?? { min: [0, 0, -params.stepdownMm], max: [tr.slotLengthMm, tr.slotWidthMm, 5] },
  );
  const d = result.dynamics?.deflection;
  const s = result.dynamics?.sld;
  const moveCount = seg !== null ? Math.floor((seg.rapidSegments.length + seg.cutSegments.length) / 6) : 0;
  const payload = buildCamResultPayload(params, {
    programId: `hs-${wbInput.mode}-${tr.machineId}`,
    strategy: 'highspeed-trochoidal-sld',
    axisTier: '2.5-axis',
    tool: resolveUiCamTool(params.toolId),
    spindleRpm: Math.round(tr.spindleRpm),
    feedRateMmPerMin: a.programmedLinearFeedMmPerMin,
    moveCount,
    linearMoveCount: moveCount,
    analyticArcCount: seg?.arcCount ?? 0,
    totalCutLengthMm: a.totalCutLengthMm,
    rapidLengthMm: a.totalReturnLengthMm,
    estimatedTimeSec: a.estimatedCycleTimeSec,
    maxEngagementAngleDeg: a.corner.cornerEngagementAngleDeg,
    sourceTag: result.sourceTag,
    warnings: result.warnings,
    overlay,
    geometrySource: 'active-document',
    geometrySourceLabel: `High-Speed Trochoidal & Chatter SLD (${tr.machineId})`,
    effectiveStepoverMm: tr.radialStepoverMm,
    highSpeedMeta: {
      ...a,
      mode: result.mode,
      substrate: d?.substrate ?? wbInput.substrate ?? 'carbide',
      cornerEngagementAngleDeg: a.corner.cornerEngagementAngleDeg,
      throttledCornerFeedMmPerMin: a.corner.throttledCornerFeedMmPerMin,
      cornerStatus: a.corner.status,
      ...mapProps(d, ['tipDeflectionUm', 'wallTaperErrorUm', 'bendingSafetyFactor'], 0),
      ...mapProps(d, ['deflectionStatus', 'stressStatus', 'powerTorqueStatus'], 'ok'),
      ...mapProps(s, ['unconditionalStableDepthMm', 'criticalDepthAtOperatingRpmMm', 'chatterMarginRatio', 'sweetSpotDepthMm'], 0),
      sweetSpotRpm: s?.sweetSpotRpm ?? tr.spindleRpm,
      ...mapProps(s, ['forcedHarmonicWarning', 'frfCalibrated'], false),
      chatterStatus: s?.chatterStatus ?? 'unconditionally-stable',
      nonCertificationDisclaimer: s?.nonCertificationDisclaimer ?? null,
      forbiddenCncTokenCount: result.trochoidalPlan?.forbiddenCncTokenCount ?? 0,
      passed: result.passed,
      calculationSheetMarkdown: result.calculationSheetMarkdown,
    } as unknown as NonNullable<CamGenerateResultPayload['highSpeedMeta']>,
  });
  return { result, input: wbInput, payload, transferables: extractOverlayTransferables(overlay) };
}

function makeDynamicCamPostPayload(
  machineId: keyof typeof HIGHSPEED_MACHINE_DYNAMICS_PRESETS,
  isManualDroOnly: boolean,
  fileExtension: CamPostResultPayload['fileExtension'],
  filename: string,
  code: string,
  sourceTag: CamPostResultPayload['sourceTag'],
  warnings: readonly string[],
  passed: boolean,
  forbiddenCncTokenCount: number,
  moveCount: number,
  extra: Parameters<typeof makeCamPostPayload>[1],
): CamPostResultPayload {
  const mach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[machineId];
  const droSafe = !isManualDroOnly || forbiddenCncTokenCount === 0;
  const ok = passed && droSafe;
  return makeCamPostPayload(
    {
      dialect: isManualDroOnly ? 'bridgeport-edge-finder-dro' : machineId === 'tormach-1100mx' ? 'linuxcnc-pathpilot' : 'haas-ngc',
      displayName: mach.label,
      fileExtension,
      filename,
      code,
      lineCount: code.split('\n').length,
      bytes: encodeUtf8(code).byteLength,
      sourceTag,
      or08OwnerNote: isManualDroOnly ? mach.ownerTodoNote : OR08_DEFAULT_OWNER_NOTE,
      warnings,
      backPlot: makePostBackPlot(ok, moveCount, 0, 0, 0, [true, true, true, true, true, droSafe], ok ? [] : warnings),
    },
    extra,
  );
}

export function buildHighSpeedCamPostPayload(
  params: CamPostRequestParams,
  activeRes: HighSpeedWorkbenchResult | null,
  activeIn: HighSpeedWorkbenchInput | null,
): CamPostResultPayload {
  const hp = params.highSpeedPost!;
  const units = hp.outputUnits ?? params.outputUnits ?? 'mm';
  let wbInput: HighSpeedWorkbenchInput;
  let wb: HighSpeedWorkbenchResult;
  if (hp.generateSnapshot?.highSpeed?.enabled === true) {
    wbInput = buildHighSpeedWorkbenchInput(hp.generateSnapshot, {
      ...omitUndef({ machineId: hp.machineId, mode: hp.mode }),
      outputUnits: units,
    });
    wb = buildHighSpeedCamWorkbench(wbInput);
  } else if (activeIn !== null) {
    const nextMachine = hp.machineId ?? activeIn.trochoidal.machineId;
    const nextMode = hp.mode ?? activeIn.mode;
    const same =
      activeRes !== null &&
      nextMachine === activeIn.trochoidal.machineId &&
      nextMode === activeIn.mode &&
      units === (activeIn.trochoidal.outputUnits ?? 'mm');
    wbInput = same
      ? activeIn
      : { ...activeIn, mode: nextMode, trochoidal: { ...activeIn.trochoidal, machineId: nextMachine, outputUnits: units } };
    wb = same ? activeRes! : buildHighSpeedCamWorkbench(wbInput);
  } else {
    const machineId = hp.machineId ?? 'haas-mini-mill';
    wbInput = {
      mode: hp.mode ?? 'full-highspeed-workbench',
      trochoidal: {
        toolDiameterMm: 10, fluteCount: 4,
        spindleRpm: Math.min(6400, HIGHSPEED_MACHINE_DYNAMICS_PRESETS[machineId].maxSpindleRpm),
        slotWidthMm: 16, slotLengthMm: 60, axialDepthMm: 8, radialStepoverMm: 1,
        targetChipThicknessMm: 0.04, materialId: 'al-6061-t6', machineId,
        applyRctf: true, internalCornerRadiusMm: 12, outputUnits: units,
      },
      overallStickoutMm: 32, fluteLengthMm: 22, shankDiameterMm: 10, substrate: 'carbide',
    };
    wb = buildHighSpeedCamWorkbench(wbInput);
  }
  const plan = wb.trochoidalPlan ?? generateTrochoidalSlotPlan(wbInput.trochoidal);
  const a = plan.analysis;
  const ok = wb.passed && (!a.isManualDroOnly || plan.forbiddenCncTokenCount === 0);
  const s = wb.dynamics?.sld;
  return makeDynamicCamPostPayload(
    a.machineId, a.isManualDroOnly, plan.fileExtension, plan.filename, plan.ncSnippet,
    wb.sourceTag, wb.warnings, wb.passed, plan.forbiddenCncTokenCount, a.loopCount,
    {
      highSpeedPostReport: {
        ...mapProps(a, ['machineId', 'isManualDroOnly', 'rctfApplied']),
        ...mapProps(plan, ['fileExtension', 'filename', 'forbiddenCncTokenCount', 'svgPreview']),
        passed: ok,
        frfCalibrated: s?.frfCalibrated ?? false,
        sweetSpotRpm: s?.sweetSpotRpm ?? wbInput.trochoidal.spindleRpm,
        cornerStatus: a.corner.status,
        chatterStatus: s?.chatterStatus ?? 'unconditionally-stable',
        deflectionUm: wb.dynamics?.deflection.tipDeflectionUm ?? 0,
        ...mapProps(wb, ['calculationSheetMarkdown', 'reportJson']),
      } as NonNullable<CamPostResultPayload['highSpeedPostReport']>,
    },
  );
}

function buildHolemakingWorkbenchInput(
  params: CamGenerateRequestParams,
  overrides?: {
    readonly machineId?: HolemakingWorkbenchInput['threadMill'] extends infer T
      ? T extends { readonly machineId: infer M } ? M : never : never;
    readonly mode?: HolemakingWorkbenchInput['mode'];
    readonly outputUnits?: 'mm' | 'in';
  },
): HolemakingWorkbenchInput {
  const hm = params.holemaking!;
  const preset = THREAD_MILL_STANDARD_CATALOG[hm.threadPresetId];
  const machineId = overrides?.machineId ?? hm.machineId;
  const mach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS[machineId];
  const isSs = params.materialId === 'stainless-304-316l';
  const threadLen = hm.threadLengthMm ?? Math.min(1.5 * preset.majorDiameterMm, Math.max(2 * preset.pitchMm, hm.holeDepthMm - 2 * preset.pitchMm));
  const neckDia = hm.neckDiameterMm ?? (preset.id === 'M10x1.5' && hm.cutterDiameterMm === 6 ? 4.0 : 0.65 * hm.cutterDiameterMm);
  const stickout = hm.overallStickoutMm ?? (preset.id === 'M10x1.5' && threadLen === 15 ? 26 : Math.max(threadLen + 10, 26));
  const tapPct = hm.tapStyle === 'forming-tap' ? 65 : 75;
  const drillDia = computeTapDrillDiameterMm(preset.majorDiameterMm, preset.pitchMm, hm.tapStyle, tapPct);
  const outUnits = overrides?.outputUnits ?? hm.outputUnits ?? 'mm';
  return {
    mode: overrides?.mode ?? hm.mode,
    threadPresetId: hm.threadPresetId,
    outputUnits: outUnits,
    threadMill: {
      majorDiameterMm: preset.majorDiameterMm,
      pitchMm: preset.pitchMm,
      profileAngleDeg: preset.profileAngleDeg,
      side: hm.side,
      handedness: 'right',
      cutterDiameterMm: hm.cutterDiameterMm,
      neckDiameterMm: neckDia,
      fluteCount: 3,
      cutterStyle: 'multi-form',
      threadLengthMm: threadLen,
      overallStickoutMm: stickout,
      radialPasses: hm.radialPasses ?? 2,
      springPasses: hm.springPasses ?? 1,
      spindleRpm: Math.min(isSs ? 1800 : 4500, mach.maxSpindleRpm),
      targetChipLoadMm: isSs ? 0.025 : 0.03,
      materialId: params.materialId,
      machineId,
      applyCenterlineFeedComp: hm.applyCenterlineFeedComp,
      pitchDiameterTolMm: preset.defaultPitchTolMm,
      outputUnits: outUnits,
      ...omitUndef({ wireDiameterMm: hm.wireDiameterMm }),
    },
    drill: {
      drillDiameterMm: drillDia,
      holeDepthMm: hm.holeDepthMm,
      drillOverhangMm: Math.max(hm.holeDepthMm + 15, 4 * drillDia),
      feedPerRevMm: isSs ? 0.08 : 0.15,
      spindleRpm: Math.min(isSs ? 1600 : 3500, mach.maxSpindleRpm),
      materialId: params.materialId,
      machineId,
      toolMaterialId: hm.toolMaterialId ?? 'carbide-solid',
      piloted: hm.piloted ?? true,
      throughSpindleCoolant: hm.throughSpindleCoolant ?? false,
    },
    rigidTap: {
      majorDiameterMm: preset.majorDiameterMm,
      pitchMm: preset.pitchMm,
      tapStyle: hm.tapStyle,
      tapChamfer: hm.tapChamfer ?? 'bottoming',
      targetThreadPct: tapPct,
      threadDepthMm: threadLen,
      holeDepthMm: hm.holeDepthMm,
      isBlindHole: hm.isBlindHole ?? true,
      spindleRpm: hm.tapSpindleRpm,
      materialId: params.materialId,
      machineId,
      toolMaterialId: hm.toolMaterialId ?? 'hss-cobalt-m42',
      ...omitUndef({
        actualPilotDrillMm: hm.actualPilotDrillMm,
        spindleDecelRevPerS2: hm.spindleDecelRevPerS2,
        tapTorqueFactorOverride: hm.tapTorqueFactorOverride,
      }),
    },
  };
}

export function handleGenerateHolemakingCam(params: CamGenerateRequestParams): {
  readonly result: HolemakingWorkbenchResult;
  readonly input: HolemakingWorkbenchInput;
  readonly payload: CamGenerateResultPayload;
  readonly transferables: Transferable[];
} {
  const hm = params.holemaking!;
  const wbInput = buildHolemakingWorkbenchInput(params);
  const res = buildHolemakingWorkbench(wbInput);
  const seg = res.segments;
  const overlay = packCamOverlay(seg.rapidSegments, seg.cutSegments, [], seg.boundingBox);
  const moveCount = Math.floor((seg.rapidSegments.length + seg.cutSegments.length) / 6);
  const tm = res.threadMill;
  const dr = res.drill;
  const tap = res.rigidTap;
  const payload = buildCamResultPayload(params, {
    programId: `hm-${res.mode}-${res.machineId}`,
    strategy: 'holemaking-thread-tap',
    axisTier: '2.5-axis',
    tool: resolveUiCamTool(params.toolId),
    spindleRpm: Math.round(wbInput.threadMill?.spindleRpm ?? hm.tapSpindleRpm),
    feedRateMmPerMin: tm?.programmedCenterlineFeedMmPerMin ?? tap?.synchronizedFeedMmPerMin ?? dr?.feedRateMmPerMin ?? 0,
    moveCount,
    linearMoveCount: moveCount,
    analyticArcCount: tm !== null ? tm.passes.length + tm.springPasses : 0,
    totalCutLengthMm: Math.floor(seg.cutSegments.length / 6),
    rapidLengthMm: Math.floor(seg.rapidSegments.length / 6),
    estimatedTimeSec: dr?.estimatedCycleTimeSec ?? 1,
    maxEngagementAngleDeg: tm?.helixLeadAngleDeg ?? 0,
    sourceTag: res.sourceTag,
    warnings: res.warnings,
    overlay,
    geometrySource: 'active-document',
    geometrySourceLabel: `Holemaking, Thread-Milling & Rigid-Tapping (${res.machineId})`,
    holemakingMeta: {
      mode: res.mode,
      machineId: res.machineId,
      materialId: res.materialId,
      threadPresetId: hm.threadPresetId,
      side: hm.side,
      tapStyle: hm.tapStyle,
      isManualDroOnly: res.isManualDroOnly,
      sourceTag: res.sourceTag,
      ...mapProps(tm, ['feedCompFactor', 'programmedCenterlineFeedMmPerMin', 'achievedEdgeChipLoadMm', 'tipDeflectionUm', 'pitchDiameterErrorUm'], 0),
      measurementOverWiresMm: tm?.threeWire.measurementOverWiresMm ?? 0,
      ...mapProps(tm, ['clearanceStatus', 'feedStatus', 'deflectionStatus'], 'ok'),
      ...mapProps(dr, ['aspectRatioLd', 'peckCount', 'bucklingSafetyFactor', 'torsionSafetyFactor'], 0),
      peckTier: dr?.peckTier ?? 'standard-g81',
      drillStatus: dr?.status ?? 'ok',
      ...mapProps(tap, ['recommendedTapDrillMm', 'actualThreadPct', 'overtravelDepthMm', 'minSafeBlindHoleDepthMm'], 0),
      bottomClearanceMm: tap?.bottomClearanceMm ?? null,
      tapStatus: tap?.status ?? 'ok',
      forbiddenCncTokenCount: res.forbiddenCncTokenCount,
      allPassed: res.allPassed,
      calculationSheetMarkdown: res.calculationSheetMarkdown,
    } as NonNullable<CamGenerateResultPayload['holemakingMeta']>,
  });
  return { result: res, input: wbInput, payload, transferables: extractOverlayTransferables(overlay) };
}

export function buildHolemakingCamPostPayload(
  params: CamPostRequestParams,
  activeRes: HolemakingWorkbenchResult | null,
  activeIn: HolemakingWorkbenchInput | null,
): CamPostResultPayload {
  const hp = params.holemakingPost!;
  const units = hp.outputUnits ?? params.outputUnits ?? 'mm';
  let wb: HolemakingWorkbenchResult;
  if (hp.generateSnapshot?.holemaking?.enabled === true) {
    wb = buildHolemakingWorkbench(
      buildHolemakingWorkbenchInput(hp.generateSnapshot, {
        ...omitUndef({ machineId: hp.machineId, mode: hp.mode }),
        outputUnits: units,
      }),
    );
  } else if (activeIn !== null) {
    const nextMachine = hp.machineId ?? activeRes?.machineId ?? 'haas-mini-mill';
    const nextMode = hp.mode ?? activeIn.mode;
    const same =
      activeRes !== null &&
      nextMachine === activeRes.machineId &&
      nextMode === activeIn.mode &&
      units === (activeIn.outputUnits ?? 'mm');
    wb = same
      ? activeRes!
      : buildHolemakingWorkbench({
          ...activeIn,
          mode: nextMode,
          outputUnits: units,
          ...(activeIn.threadMill !== undefined ? { threadMill: { ...activeIn.threadMill, machineId: nextMachine, outputUnits: units } } : {}),
          ...(activeIn.drill !== undefined ? { drill: { ...activeIn.drill, machineId: nextMachine } } : {}),
          ...(activeIn.rigidTap !== undefined ? { rigidTap: { ...activeIn.rigidTap, machineId: nextMachine } } : {}),
        });
  } else {
    const machineId = hp.machineId ?? 'haas-mini-mill';
    wb = buildHolemakingWorkbench({
      mode: hp.mode ?? 'full-holemaking-workbench',
      threadPresetId: 'M10x1.5',
      outputUnits: units,
      threadMill: {
        majorDiameterMm: 10, pitchMm: 1.5, side: 'internal', cutterDiameterMm: 6, neckDiameterMm: 4,
        fluteCount: 3, cutterStyle: 'multi-form', threadLengthMm: 15, overallStickoutMm: 26,
        radialPasses: 2, springPasses: 1, spindleRpm: Math.min(4500, HIGHSPEED_MACHINE_DYNAMICS_PRESETS[machineId].maxSpindleRpm),
        targetChipLoadMm: 0.03, materialId: 'al-6061-t6', machineId, applyCenterlineFeedComp: true, outputUnits: units,
      },
      drill: {
        drillDiameterMm: 8.5, holeDepthMm: 22, drillOverhangMm: 45, feedPerRevMm: 0.15,
        spindleRpm: Math.min(3500, HIGHSPEED_MACHINE_DYNAMICS_PRESETS[machineId].maxSpindleRpm),
        materialId: 'al-6061-t6', machineId, toolMaterialId: 'carbide-solid',
      },
      rigidTap: {
        majorDiameterMm: 10, pitchMm: 1.5, tapStyle: 'cutting-tap', tapChamfer: 'bottoming',
        targetThreadPct: 75, threadDepthMm: 15, holeDepthMm: 22, isBlindHole: true, spindleRpm: 600,
        materialId: 'al-6061-t6', machineId, toolMaterialId: 'hss-cobalt-m42',
      },
    });
  }
  const ok = wb.allPassed && (!wb.isManualDroOnly || wb.forbiddenCncTokenCount === 0);
  return makeDynamicCamPostPayload(
    wb.machineId, wb.isManualDroOnly, wb.fileExtension, wb.filename, wb.ncSnippet,
    wb.sourceTag, wb.warnings, wb.allPassed, wb.forbiddenCncTokenCount, wb.drill?.peckCount ?? 1,
    {
      holemakingPostReport: {
        ...mapProps(wb, ['mode', 'machineId', 'isManualDroOnly', 'sourceTag', 'fileExtension', 'filename', 'forbiddenCncTokenCount', 'schematicSvg', 'schematicDxf', 'calculationSheetMarkdown', 'reportJson']),
        allPassed: ok,
        feedCompFactor: wb.threadMill?.feedCompFactor ?? 1,
        feedStatus: wb.threadMill?.feedStatus ?? 'ok',
        tapStatus: wb.rigidTap?.status ?? 'ok',
        overtravelDepthMm: wb.rigidTap?.overtravelDepthMm ?? 0,
        bottomClearanceMm: wb.rigidTap?.bottomClearanceMm ?? null,
        measurementOverWiresMm: wb.threadMill?.threeWire.measurementOverWiresMm ?? 0,
      } as NonNullable<CamPostResultPayload['holemakingPostReport']>,
    },
  );
}

function handleGenerateCamToolpath(
  params: CamGenerateRequestParams,
): { readonly payload: CamGenerateResultPayload; readonly transferables: Transferable[] } {
  if (params.holemaking?.enabled === true) {
    const res = handleGenerateHolemakingCam(params);
    disposeActiveCam();
    activeHolemakingResult = res.result;
    activeHolemakingInput = res.input;
    return replyPair(res);
  }
  if (params.highSpeed?.enabled === true) {
    const res = handleGenerateHighSpeedCam(params);
    disposeActiveCam();
    activeHighSpeedResult = res.result;
    activeHighSpeedInput = res.input;
    return replyPair(res);
  }
  if (params.workholding?.enabled === true) {
    const b = session?.evaluate().boundingBox ?? null;
    const validB =
      b !== null && b.max[0] - b.min[0] > 1e-3 && b.max[1] - b.min[1] > 1e-3 && b.max[2] - b.min[2] > 1e-3;
    const stockBoundsMm: BoundingBox = validB ? b : { min: [0, 0, 0], max: [60, 40, 20] };
    const res = buildWorkholdingPlanForContext(
      params,
      stockBoundsMm,
      validB ? 'active-document' : 'demo-fallback',
      validB ? 'Active document solid' : 'Demo Proxy Geometry — empty document (60×40×20 mm billet)',
    );
    disposeActiveCam();
    activeWorkholdingPlan = res.plan;
    activeWorkholdingParams = params.workholding;
    return replyPair(res);
  }
  const keepWh = activeWorkholdingPlan;
  const keepWhP = activeWorkholdingParams;
  disposeActiveCam();
  activeWorkholdingPlan = keepWh;
  activeWorkholdingParams = keepWhP;
  if (params.turning?.enabled === true) {
    if (params.turning.operation.startsWith('millturn-')) {
      const res = handleGenerateMillTurnToolpath(params, requireKernel(), session);
      activeMillTurnProgram = res.program;
      return replyPair(res);
    }
    const res = handleGenerateTurningToolpath(params, requireKernel(), session);
    activeTurningProgram = res.program;
    return replyPair(res);
  }
  const res = generateCamToolpathForContext(params, { kernel: requireKernel(), session });
  activeCamSession = res.sessionState;
  return replyPair(res);
}

function handleRunCamSimulation(
  params: CamSimRequestParams,
): { readonly payload: CamSimResultPayload; readonly transferables: Transferable[] } {
  if (activeCamSession === null) throw new Error('Generate a CAM toolpath first.');
  if (!Number.isFinite(params.requestedPitchMm) || params.requestedPitchMm <= 0) {
    throw new RangeError('Simulation pitch must be > 0 mm.');
  }
  const { program, targetSurfaceFn, stockBoundsMm } = activeCamSession;
  const keepOutBoxes: CamFixtureKeepOutBox[] =
    activeWorkholdingPlan !== null ? [...activeWorkholdingPlan.setups[0]!.keepOutBoxes] : [];
  if (params.seedFixtureCollision) {
    let mid: Vec3 = [0.5 * (stockBoundsMm.min[0] + stockBoundsMm.max[0]), 0.5 * (stockBoundsMm.min[1] + stockBoundsMm.max[1]), stockBoundsMm.max[2]];
    outer: for (const op of program.operations) {
      let wp: CamWpFrame | null = null;
      for (const m of op.moves) {
        if (m.kind === 'workplane') wp = m.mode === 'activate' ? m : null;
        else if (m.kind === 'linear' && m.role === 'cut') { mid = camWpPt(m.target, wp); break outer; }
      }
    }
    keepOutBoxes.push({
      id: 'fixture-clamp-1',
      label: 'Seeded Vise Clamp',
      boundsMm: { min: [mid[0] - 6, mid[1] - 6, mid[2]], max: [mid[0] + 6, mid[1] + 6, mid[2] + 18] },
    });
  }

  let effectivePitchMm = params.requestedPitchMm;
  let memoryBytes = 0;
  let wasAutoClamped = false;
  let gougeCount = 0;
  let maxGougeDepthMm = 0;
  let stockPreview: CamStockPreviewPayload | null = null;
  let triDexelRef: TriDexelSimulator | undefined;

  const toPreview = (mesh: { readonly positions: Float32Array; readonly normals: Float32Array; readonly indices: Uint32Array; readonly triangleCount: number }, bytes: number): CamStockPreviewPayload => ({
    positions: mesh.positions,
    normals: mesh.normals,
    indices: mesh.indices,
    triangleCount: mesh.triangleCount,
    memoryBytes: bytes,
  });

  if (params.engine === 'zmap') {
    const sim = createZMapSimulator({ stockBoundsMm, requestedPitchMm: params.requestedPitchMm });
    sim.simulateProgram(program);
    const g = sim.verifyGouges(targetSurfaceFn, 0.05);
    gougeCount = g.gougeCount;
    maxGougeDepthMm = g.maxGougeDepthMm;
    effectivePitchMm = Math.max(sim.pitchXMm, sim.pitchYMm);
    memoryBytes = sim.memoryBytes;
    wasAutoClamped = sim.wasAutoClamped;
    if (params.includeStockPreview) {
      const m = sim.buildPreviewMesh(128);
      stockPreview = toPreview(m, m.positions.byteLength + m.normals.byteLength + m.indices.byteLength);
    }
  } else {
    const sim = new TriDexelSimulator({ stockBoundsMm, requestedPitchMm: params.requestedPitchMm });
    for (const op of program.operations) sim.simulateMoves(op.moves, op.tool);
    triDexelRef = sim;
    effectivePitchMm = sim.spec.pitchMm;
    memoryBytes = sim.getMemoryBytes();
    wasAutoClamped = sim.spec.wasAutoClamped;
    if (params.includeStockPreview) {
      const m = sim.buildPreviewMesh(96);
      stockPreview = toPreview(m, m.memoryBytes);
    }
  }

  const detector = new HolderCollisionDetector({
    keepOutBoxes,
    ...(triDexelRef !== undefined ? { triDexel: triDexelRef } : {}),
  });
  let collisionCount = 0;
  let maxPenetrationMm = 0;
  let checkedSampleCount = 0;
  const collPts: number[] = [];
  for (const op of program.operations) {
    const rep = detector.checkMoves(op.moves, op.tool, 2.0);
    collisionCount += rep.collisionCount;
    checkedSampleCount += rep.checkedSampleCount;
    if (rep.maxPenetrationMm > maxPenetrationMm) maxPenetrationMm = rep.maxPenetrationMm;
    for (let i = 0; i < rep.events.length && collPts.length < 300; i += 1) {
      collPts.push(...rep.events[i]!.tipPositionMm);
    }
  }
  const collisionPoints = new Float32Array(collPts);
  const transferables: Transferable[] = [
    collisionPoints.buffer,
    ...(stockPreview !== null ? extractTessellationTransferables(stockPreview) : []),
  ];
  return {
    payload: {
      engine: params.engine,
      effectivePitchMm,
      memoryBytes,
      wasAutoClamped,
      gougeCount,
      maxGougeDepthMm,
      collisionCount,
      maxPenetrationMm,
      checkedSampleCount,
      collisionSummary: collisionCount === 0 ? '0 hits' : `${String(collisionCount)} hit(s), max ${maxPenetrationMm.toFixed(2)} mm`,
      collisionPoints,
      stockPreview,
    },
    transferables,
  };
}

function handlePostProcessCamProgram(params: CamPostRequestParams): CamPostResultPayload {
  if (params.holemakingPost?.enabled === true) {
    return buildHolemakingCamPostPayload(params, activeHolemakingResult, activeHolemakingInput);
  }
  if (params.highSpeedPost?.enabled === true) {
    return buildHighSpeedCamPostPayload(params, activeHighSpeedResult, activeHighSpeedInput);
  }
  if (params.probingTarget !== undefined) {
    return buildWorkholdingProbePostPayload(params, activeWorkholdingPlan, activeWorkholdingParams);
  }
  const units = params.outputUnits ?? 'mm';
  const programNumber = params.programNumber ?? 1001;
  if (params.turningDialect !== undefined) {
    const dialect = params.turningDialect;
    const isMt = activeMillTurnProgram !== null;
    if (!isMt && activeTurningProgram === null) throw new Error('Generate an H-07 turning program first.');
    const prog = isMt ? activeMillTurnProgram! : activeTurningProgram!;
    const out = isMt
      ? postProcessMillTurnProgram(activeMillTurnProgram!, { dialect, units, coordinateMode: 'diameter', programNumber })
      : postProcessTurningProgram(activeTurningProgram!, {
          dialect,
          units,
          coordinateMode: 'diameter',
          programNumber,
          emitCannedThreadCycle: params.emitCannedThreadCycle ?? false,
        });
    const desc = isMt ? MILLTURN_DIALECT_DESCRIPTORS[dialect] : TURNING_DIALECT_DESCRIPTORS[dialect];
    const sharedPost = {
      ...mapProps(out, ['dialect', 'fileExtension', ['code', 'gcode'], 'lineCount', ['bytes', 'byteLength'], 'sourceTag', 'warnings']),
      displayName: desc.label,
      filename: `sjcad-${prog.id}-${out.dialect}${out.fileExtension}`,
    };
    const bp = isMt
      ? verifyMillTurnBackPlot(out.gcode, activeMillTurnProgram!, { dialect, expectedUnits: units, expectedCoordinateMode: 'diameter' })
      : verifyTurningBackPlot(out.gcode, activeTurningProgram!, {
          dialect,
          expectedUnits: units,
          expectedCoordinateMode: 'diameter',
          partingBladeDatumEdge: 'left',
        });
    const mtBp = bp as ReturnType<typeof verifyMillTurnBackPlot>;
    const tBp = bp as ReturnType<typeof verifyTurningBackPlot>;
    const checks: readonly [boolean, boolean, boolean, boolean, boolean, boolean] = isMt
      ? [
          mtBp.safety.hasSafeMillTurnStartup,
          mtBp.safety.hasFeedPerMinuteForLiveTooling,
          mtBp.safety.hasMainSpindleStoppedBeforeLiveEngage,
          mtBp.safety.hasZeroCollisionsAndCleanEnd,
          mtBp.safety.hasBalancedPolarModeCancel,
          mtBp.safety.hasCAxisClampDuringDrillingAndYSlot && mtBp.safety.hasYAxisWithinMachineEnvelope && mtBp.safety.hasSynchronizedSubSpindleTransfer,
        ]
      : [
          tBp.safety.hasG18PlaneAndSafeStartup,
          tBp.safety.hasExplicitUnitAndDiaRadMode,
          tBp.safety.hasG50SpindleClampBeforeCss,
          tBp.safety.hasCleanProgramEndAndRetract,
          tBp.safety.hasFixedRpmDuringThreading,
          tBp.safety.hasZeroChuckJawCollisions,
        ];
    return makeCamPostPayload(
      {
        ...sharedPost,
        or08OwnerNote: isMt
          ? 'OR-08 REFERENCE-DEFAULT MILL-TURN (TODO-OWNER): Verify C-brake, Y-travel limits & sub-spindle sync via dry-run before cutting.'
          : 'OR-08 REFERENCE-DEFAULT LATHE (TODO-OWNER): No physical lathe configured — verify chuck clearance & dry-run before cutting.',
        backPlot: makePostBackPlot(
          bp.passed,
          bp.moveCount,
          bp.maxTipErrorMm,
          isMt ? mtBp.maxCAxisErrorDeg : 0,
          isMt ? mtBp.maxAcrossFlatsErrorMm : tBp.maxArcRadiusErrorMm,
          checks,
          bp.failures,
        ),
      } as Parameters<typeof makeCamPostPayload>[0],
      isMt ? { millTurnBackPlot: mtBp } : { turningBackPlot: tBp },
    );
  }
  if (activeCamSession === null) throw new Error('Generate a CAM toolpath first.');
  const { program } = activeCamSession;
  const opts = {
    dialect: params.dialect,
    outputUnits: units,
    programNumber,
    ...(params.safeRetractMode !== undefined ? { safeRetractMode: params.safeRetractMode } : {}),
  } as const;
  const o = postProcessCamProgram(program, opts);
  return makeCamPostPayload({
    ...mapProps(o, ['dialect', 'displayName', 'fileExtension', 'code', 'lineCount', 'bytes', 'sourceTag', 'or08OwnerNote', 'warnings']),
    filename: `sjcad-${program.id}-${o.dialect}${o.fileExtension}`,
    backPlot: backPlotAndVerifyPostOutput(program, o, opts),
  } as Parameters<typeof makeCamPostPayload>[0]);
}

function handleImportConfigurationCsv(
  params: ConfigurationCsvImportRequestParams,
): DocumentEvaluation {
  const activeSession = requireSession();
  if (params.preset === 'belt-family-31') {
    const existing = new Set((activeSession.evaluate().state.parameters ?? []).map((p) => p.name));
    const defaults: readonly (readonly [string, string])[] = [
      ['waistSize', '36 in'],
      ['beltWidth', '38.1 mm'],
      ['buckleFold', '50.8 mm'],
      ['tipLength', '139.7 mm'],
    ];
    for (const [name, expression] of defaults) {
      if (!existing.has(name)) {
        activeSession.execute({
          type: 'SET_PARAMETER',
          parameter: { name, expression, unit: 'mm' },
        });
      }
    }
    const beltTable = generateBeltSizeFamilyConfigurations({
      systems: ['US', 'EU'],
      waistSizeParameterName: 'waistSize',
      beltWidthParameterName: 'beltWidth',
      beltWidthMm: 38.1,
      buckleFoldParameterName: 'buckleFold',
      tipLengthParameterName: 'tipLength',
      styleLabel: 'Heavy',
    });
    return activeSession.execute({
      type: 'IMPORT_CONFIGURATION_TABLE',
      mode: 'replace',
      activeConfigurationId: beltTable.activeConfigurationId,
      rows: beltTable.rows,
    });
  }
  const rows = parseConfigurationsFromCsv(
    params.csvText ?? '',
    activeSession.evaluate().state.parameters,
  );
  return activeSession.execute({
    type: 'IMPORT_CONFIGURATION_TABLE',
    mode: params.mode ?? 'replace',
    rows,
  });
}

function handleExportConfigurationCsv(): ConfigurationCsvExportPayload {
  const state = requireSession().evaluate().state;
  const baseName = (state.name || 'Part1').replace(/[^a-zA-Z0-9._-]+/g, '-') || 'Part1';
  const csvText = exportConfigurationsToCsv(state.configurations, state.parameters);
  return {
    filename: `${baseName}-configurations.csv`,
    csvText,
    rowCount: state.configurations?.rows.length ?? 0,
  };
}

function handleBatchExportConfigurations(params: BatchExportRequestParams): {
  readonly payload: BatchExportResultPayload;
  readonly transferables: Transferable[];
} {
  const activeSession = requireSession();
  const activeKernel = requireKernel();
  const shrink: ShrinkScaleConfig | undefined =
    params.shrinkPresetId !== undefined && params.shrinkPresetId !== 'none'
      ? { presetId: params.shrinkPresetId }
      : undefined;
  const wantFiles = params.includeIndividualArtifacts === true;
  const batch = exportConfigurationsBatch({
    session: activeSession,
    kernel: activeKernel,
    formats: params.formats,
    ...(params.configurationIds !== undefined ? { configurationIds: params.configurationIds } : {}),
    ...(shrink !== undefined ? { shrink } : {}),
    packZip: !wantFiles,
    render2dForConfiguration: ({ configuration, resolvedParameters }) => {
      const waistMm = resolvedParameters['waistSize'];
      if (waistMm !== undefined && Number.isFinite(waistMm) && waistMm > 0) {
        const isUs = configuration.id.startsWith('us-');
        const sizeSystem = isUs ? ('US' as const) : ('EU' as const);
        const sizeValue = isUs ? Math.round(waistMm / 25.4) : Math.round(waistMm / 10);
        const belt = buildBeltPattern({
          id: configuration.id,
          name: configuration.name,
          sizeSystem,
          sizeValue,
          widthMm: resolvedParameters['beltWidth'] ?? cachedLastBeltSpec.widthMm,
          stylePreset: cachedLastBeltSpec.stylePreset,
          ...(resolvedParameters['buckleFold'] !== undefined
            ? { buckleFoldAllowanceMm: resolvedParameters['buckleFold'] }
            : {}),
          ...(resolvedParameters['tipLength'] !== undefined
            ? { tipLengthMm: resolvedParameters['tipLength'] }
            : {}),
        });
        return [
          leatherPatternToExport2DDocument([belt.primaryPattern], {
            name: belt.primaryPattern.name,
            precisionProfile: 'leather',
          }),
        ];
      }
      return [getOrCreateActive2DDocument().doc];
    },
  });

  const transferables: Transferable[] = [];
  let zipBytes: ArrayBuffer | null = null;
  if (batch.zipBytes !== null) {
    zipBytes = packBinaryTransfer(batch.zipBytes).buffer;
    transferables.push(zipBytes);
  }

  let artifacts: BatchExportArtifactTransfer[] | undefined;
  if (wantFiles) {
    const pushArtifact = (filename: string, mimeType: string, data: Uint8Array | string): void => {
      const { buffer } = packBinaryTransfer(data);
      transferables.push(buffer);
      artifacts!.push({ filename, mimeType, bytes: buffer });
    };
    artifacts = [];
    for (const art of batch.artifacts) pushArtifact(art.filename, art.mimeType, art.data);
    pushArtifact('batch-manifest.json', 'application/json;charset=utf-8', batch.manifestJson);
  }

  return {
    payload: {
      zipFilename: batch.zipFilename,
      zipBytes,
      manifest: batch.manifest,
      manifestJson: batch.manifestJson,
      ...(artifacts !== undefined ? { artifacts } : {}),
    },
    transferables,
  };
}

function disposeAllActivePreviews(): void {
  disposeActiveAssembly();
  disposeActiveSheetMetal();
  disposeActiveHorologyPreview();
  disposeActiveCam();
}

type RequestHandlerMap = {
  readonly [K in WorkerRequest['type']]: (
    req: Extract<WorkerRequest, { readonly type: K }>,
  ) => Promise<void> | void;
};

function respondPayloadResult(
  id: number,
  type: WorkerOkResponseType,
  res: { readonly payload: unknown; readonly transferables: Transferable[] },
): void {
  respondTransferable(id, type, res.payload, res.transferables);
}

interface WorkerAssemblyPresetDef {
  readonly id: string;
  readonly name: string;
  readonly primitives: readonly (readonly [string, 'box' | 'cyl' | 'torus', readonly number[]])[];
  readonly parts: readonly (readonly [string, string, string, string])[];
  readonly assemblies: readonly (readonly [
    string,
    string,
    readonly (readonly [string, string, 'part' | 'subassembly', string, number, number, number, number, boolean])[],
  ])[];
}

interface WorkerPresetsCatalog {
  readonly assemblyPresets: {
    readonly materials: Readonly<
      Record<string, { readonly id: string; readonly name: string; readonly densityGPerCm3: number; readonly colorSrgb: XcafColor3 }>
    >;
    readonly gearbox: WorkerAssemblyPresetDef;
    readonly voron: WorkerAssemblyPresetDef;
  };
  readonly hg2Handoff: {
    readonly documentTitle: string;
    readonly rawStock: {
      readonly materialGrade: string;
      readonly stockForm: 'round';
      readonly widthMm: number;
      readonly depthMm: number;
      readonly heightMm: number;
    };
    readonly datum: {
      readonly wcsCode: 'MANUAL-DRO-ZERO';
      readonly originMm: Vec3;
      readonly description: string;
      readonly xcafDatumFaceNames: readonly string[];
    };
    readonly jewelInspection: string;
    readonly depthingInspection: string;
    readonly operations: readonly {
      readonly stepNumber: number;
      readonly operationName: string;
      readonly toolDescription: string;
      readonly notes?: string;
    }[];
    readonly notes: readonly string[];
  };
  readonly horologyFits: {
    readonly jewelEndshakeConfig: Parameters<typeof evaluateJewelBearingFit>[1];
    readonly steadyPinsFault: Parameters<typeof validateSteadyPinPattern>[0]['pins'];
    readonly steadyPinsNormal: Parameters<typeof validateSteadyPinPattern>[0]['pins'];
    readonly stack3DContributors: Parameters<typeof analyze3DToleranceStack>[0]['contributors'];
  };
  readonly horologyChronometryPresets: Readonly<Record<CaliberChronometryPresetId, ChronometryWorkbenchInput>>;
  readonly horologyCaseRotorPresets: Readonly<Record<CaseRotorWorkbenchPresetId, CaseRotorWorkbenchInput>>;
  readonly horologyComplicationsPresets: Readonly<Record<ComplicationsWorkbenchPresetId, HorologyComplicationsWorkbenchInput>>;
  readonly horologyPartPresets: {
    readonly steppedArborSteps: Parameters<typeof buildWatchArbor>[1]['steps'];
    readonly mainplateBlank: {
      readonly jewelHoles: Parameters<typeof buildWatchPlateOrBridge>[1]['jewelHoles'];
      readonly steadyPins: Parameters<typeof buildWatchPlateOrBridge>[1]['steadyPins'];
      readonly screwHoles: readonly Parameters<typeof toPlateScrewHoleSpec>[0][];
    };
  };
  readonly hg2XcafRows: readonly (readonly [string, string, boolean, boolean, number, XcafColor3])[];
  readonly defaultAssemblyMates: {
    readonly gearbox: readonly AssemblyMateSummaryInput[];
    readonly voron: readonly AssemblyMateSummaryInput[];
  };
}

let shopCatalogsHydrated = false;
let leatherKnowledgeHydrated = false;
let virtualMachinesHydrated = false;
let materialCompHydrated = false;
let workerPresetsCache: WorkerPresetsCatalog | null = null;

function requireWorkerPresets(): WorkerPresetsCatalog {
  if (workerPresetsCache === null) {
    throw new Error(`Worker presets not hydrated from /knowledge/shop-catalogs-v1.json`);
  }
  return workerPresetsCache;
}

async function ensureLazyKnowledgePack<T>(
  url: string,
  alreadyLoaded: boolean,
  onLoaded: (pack: T) => void,
): Promise<boolean> {
  if (alreadyLoaded) return true;
  if (workerScope === null) return true;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url} (HTTP ${String(res.status)})`);
  }
  onLoaded((await res.json()) as T);
  return true;
}

async function ensureLeatherKnowledgeHydrated(): Promise<void> {
  leatherKnowledgeHydrated = await ensureLazyKnowledgePack<LeatherKnowledgePackV1>(
    '/knowledge/leather-knowledge-v1.json',
    leatherKnowledgeHydrated,
    hydrateLeatherKnowledgeCatalog,
  );
}

async function ensureVirtualMachinesHydrated(): Promise<void> {
  virtualMachinesHydrated = await ensureLazyKnowledgePack<VirtualMachineCatalogV1>(
    '/knowledge/virtual-machines-v1.json',
    virtualMachinesHydrated,
    hydrateVirtualMachineCatalog,
  );
}

async function ensureMaterialCompensationHydrated(): Promise<void> {
  materialCompHydrated = await ensureLazyKnowledgePack<MaterialCompensationCatalogV1>(
    '/knowledge/material-compensation-v1.json',
    materialCompHydrated,
    hydrateMaterialCompensationCatalog,
  );
}

export function getActiveMoldCompForExport(
  evaluation: DocumentEvaluation,
  featureId?: FeatureId,
): ActiveMoldCompensationMeta | undefined {
  const solid = evaluation.features.find(
    (f) =>
      f.mesh !== null &&
      f.visible &&
      !f.suppressed &&
      !f.suppressedByDependency &&
      !f.rolledBack &&
      f.activeMoldCompensation !== undefined &&
      (featureId === undefined || f.id === featureId),
  );
  return solid?.activeMoldCompensation;
}

function resolveLeatherPly(
  plyId: string,
  role: LayerPlyV2['role'],
  materialId: string,
  thicknessMm: number,
): { readonly ply: LayerPlyV2; readonly camPly: LeatherCamPlyDescriptor } {
  const lp = getLeatherPhysicsById(materialId);
  const core = lp === undefined ? getCoreOrLinerById(materialId) : undefined;
  const src = lp ?? core;
  const label = src?.name ?? materialId;
  const id = src?.id ?? materialId;
  const laserCutSafe = src?.laserCutSafe ?? true;
  return {
    ply: {
      id: plyId,
      label,
      role,
      thicknessMm,
      elasticModulusMpa: src?.elasticModulusMpa ?? 45,
      materialId: id,
      laserCutSafe,
      ...(src !== undefined
        ? {
            isHygroscopic: lp !== undefined ? (lp.tannage === 'veg-tan' || lp.tannage === 'bridle') : false,
            burnishable: src.burnishable,
            chromeMetalCorrosionRisk: src.chromeMetalCorrosionRisk,
            ...(lp !== undefined
              ? { highWaxOilContent: lp.highWaxOilContent, minSafeSkiveThicknessMm: lp.minSafeSkiveThicknessMm }
              : { requiresDryFilmOrBacking: core!.requiresDryFilmOrBacking }),
          }
        : {}),
    },
    camPly: {
      plyId,
      materialId: id,
      label,
      laserCutSafe,
      ...(lp !== undefined ? { tannage: lp.tannage } : core?.laserBanReason !== undefined ? { laserBanReason: core.laserBanReason } : {}),
    },
  };
}

function buildLeatherStackSpec(params: {
  readonly faceId: string;
  readonly faceThicknessMm: number;
  readonly coreId: string;
  readonly coreThicknessMm: number;
  readonly linerId: string;
  readonly linerThicknessMm: number;
}): { readonly stack: LeatherLayerStackV2; readonly camPlies: readonly LeatherCamPlyDescriptor[]; readonly hasRigidCore: boolean } {
  const plies: LayerPlyV2[] = [];
  const camPlies: LeatherCamPlyDescriptor[] = [];
  const face = resolveLeatherPly('face', 'face', params.faceId, Math.max(0.4, params.faceThicknessMm));
  plies.push(face.ply);
  camPlies.push(face.camPly);
  let hasRigidCore = false;
  if (params.coreId !== 'none' && params.coreThicknessMm > 0) {
    const core = resolveLeatherPly('core', 'core', params.coreId, params.coreThicknessMm);
    plies.push(core.ply);
    camPlies.push(core.camPly);
    const coreSpec = getCoreOrLinerById(params.coreId);
    hasRigidCore = coreSpec?.category === 'rigid-core';
  }
  if (params.linerId !== 'none' && params.linerThicknessMm > 0) {
    const liner = resolveLeatherPly('liner', 'liner', params.linerId, params.linerThicknessMm);
    plies.push(liner.ply);
    camPlies.push(liner.camPly);
  }
  return {
    stack: {
      id: 'w12-active-stack',
      name: 'Active Leather Stack',
      plies,
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
    },
    camPlies,
    hasRigidCore,
  };
}

function buildDarbouxPreviewBuffers(
  params: LeatherDfmEvalRequestParams,
  totalThicknessMm: number,
  beltLenMm: number,
): { readonly preview: StitchLacePreview3DPayload; readonly transferables: Transferable[] } {
  const thread = getThreadSpec(params.threadId) ?? getThreadSpec('ae-poly-138')!;
  const halfW = params.beltWidthMm * 0.5;
  const edgeMargin = 4.0;
  const pitch = clampNum(params.stitchPitchMm, 2.0, 10.0);
  const spanLen = clampNum(beltLenMm * 0.25, 80, 240);
  const count = clampNum(Math.floor(spanLen / pitch), 4, 48);
  const holes: DarbouxHoleFrame[] = Array.from({ length: count }, (_, i) => ({
    position: [-spanLen * 0.5 + i * pitch, halfW - edgeMargin, 0],
    tangent: [1, 0, 0],
    normal: [0, 0, 1],
    binormal: [0, 1, 0],
  }));
  const curves = generate3DStitchCurves({
    holes,
    thread,
    slitLengthMm: Math.max(1.2, thread.diameterRelaxedMm * 1.8),
    profile: params.stitchKind === 'hand-saddle' ? 'hand-saddle-cast' : 'machine-lr',
    stackThicknessMm: totalThicknessMm,
    samplesPerStitch: 4,
  });
  const allArcs = [...curves.frontArcs, ...curves.backArcs];
  const matrices = new Float32Array(allArcs.length * 16);
  const rad = Math.max(0.25, thread.diameterRelaxedMm * 0.55);
  for (let i = 0; i < allArcs.length; i += 1) {
    const a = allArcs[i]!;
    const dx = a.endC[0] - a.startA[0];
    const dy = a.endC[1] - a.startA[1];
    const dz = a.endC[2] - a.startA[2];
    const len = Math.max(0.2, Math.hypot(dx, dy, dz));
    const yx = dx / len, yy = dy / len, yz = dz / len;
    const [xx, xy, xz] =
      Math.abs(yz) < 0.9 ? vecCrossNorm(0, 0, 1, yx, yy, yz) : vecCrossNorm(1, 0, 0, yx, yy, yz);
    const [zx, zy, zz] = [yy * xz - yz * xy, yz * xx - yx * xz, yx * xy - yy * xx];
    matrices.set(
      [
        xx * rad, xy * rad, xz * rad, 0,
        yx * len, yy * len, yz * len, 0,
        zx * rad, zy * rad, zz * rad, 0,
        0.325 * (a.startA[0] + a.endC[0]) + 0.35 * a.controlM[0],
        0.325 * (a.startA[1] + a.endC[1]) + 0.35 * a.controlM[1],
        0.325 * (a.startA[2] + a.endC[2]) + 0.35 * a.controlM[2],
        1,
      ],
      i * 16,
    );
  }

  let { positions: lacePositions, normals: laceNormals, indices: laceIndices } = emptyMeshBuffers();
  let laceColorHex = '#b45309';
  let laceIsMetallic = false;

  const laceSpec = params.laceId !== 'none' ? getLaceSpec(params.laceId) : undefined;
  if (laceSpec !== undefined) {
    laceIsMetallic = isMetallicLace(laceSpec);
    laceColorHex = laceIsMetallic ? '#c8d0d8' : '#8b4513';
    const laceCount = clampNum(Math.floor(spanLen / Math.max(3.5, laceSpec.widthMm * 1.4)), 4, 20);
    const laceStep = spanLen / laceCount;
    const edgeHoles: DarbouxEdgeHoleFrame[] = Array.from({ length: laceCount }, (_, i) => {
      const x = -spanLen * 0.5 + i * laceStep;
      return {
        holePosition: [x, -halfW + 4.5, 0],
        edgePosition: [x, -halfW, 0],
        tangent: [1, 0, 0],
        normal: [0, 0, 1],
        outwardEdgeNormal: [0, -1, 0],
      };
    });
    const lacePatternKind =
      params.lacePattern === 'whipstitch'
        ? 'lace-whip'
        : params.lacePattern === 'mexican-round-braid'
          ? 'lace-mexican-round-1color'
          : 'lace-double-loop';
    const ribbons = generate3DLaceRibbonPaths({
      holes: edgeHoles,
      laceSpec,
      patternKind: lacePatternKind,
      stackThicknessMm: totalThicknessMm,
      samplesPerPass: 10,
    });
    const halfRibbon = Math.max(0.4, laceSpec.widthMm * 0.45);
    const posArr: number[] = [];
    const normArr: number[] = [];
    const idxArr: number[] = [];
    for (const pass of ribbons.passes) {
      const baseV = posArr.length / 3;
      const sCount = pass.samples.length;
      if (sCount < 2) continue;
      for (let si = 0; si < sCount; si += 1) {
        const s = pass.samples[si]!;
        const [tx, ty, tz] = s.tangent;
        const [nx, ny, nz] = s.ribbonNormal;
        const [px, py, pz] = s.position;
        const [bx, by, bz] = vecCrossNorm(nx, ny, nz, tx, ty, tz, halfRibbon);
        posArr.push(px - bx, py - by, pz - bz, px + bx, py + by, pz + bz);
        normArr.push(nx, ny, nz, nx, ny, nz);
      }
      for (let si = 0; si < sCount - 1; si += 1) {
        const v0 = baseV + si * 2;
        idxArr.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
      }
    }
    lacePositions = new Float32Array(posArr);
    laceNormals = new Float32Array(normArr);
    laceIndices = new Uint32Array(idxArr);
  }

  const transferables: Transferable[] = [
    matrices.buffer,
    lacePositions.buffer,
    laceNormals.buffer,
    laceIndices.buffer,
  ];
  return {
    preview: {
      stitchInstanceMatrices: matrices,
      stitchCount: allArcs.length,
      stitchColorHex: '#f5e6c8',
      stitchRadiusMm: rad,
      lacePositions,
      laceNormals,
      laceIndices,
      laceColorHex,
      laceIsMetallic,
    },
    transferables,
  };
}

function resolveCanonicalBeltDatums(
  stack: LeatherLayerStackV2,
  beltDatum: BeltMeasurementDatum,
  beltInputMm: number,
): {
  readonly totalThicknessMm: number;
  readonly kEff: number;
  readonly neutralAxisOffsetMm: number;
  readonly d1: number;
  readonly d2: number;
  readonly d3: number;
  readonly d4: number;
  readonly cutLengthMm: number;
} {
  const neutral = computeDissimilarNeutralAxis(stack);
  const totalThicknessMm = neutral.totalThicknessMm;
  const kEff = neutral.effectiveNeutralAxisFactorK;
  const datumOpts = {
    valueMm: beltInputMm,
    fromDatum: beltDatum,
    effectiveThicknessMm: totalThicknessMm,
    neutralAxisFactorK: kEff,
  };
  const d1 = convertBeltDatum({ ...datumOpts, toDatum: 'D1_buckle_fold_to_center' }).convertedMm;
  const d2 = convertBeltDatum({ ...datumOpts, toDatum: 'D2_buckle_tip_to_center' }).convertedMm;
  const d3 = convertBeltDatum({ ...datumOpts, toDatum: 'D3_end_to_end_overall' }).convertedMm;
  const d4 = convertBeltDatum({ ...datumOpts, toDatum: 'D4_pant_waist_over_clothing' }).convertedMm;
  return {
    totalThicknessMm,
    kEff,
    neutralAxisOffsetMm: neutral.neutralAxisFromInnerMm,
    d1,
    d2,
    d3,
    d4,
    cutLengthMm: d3,
  };
}

export function handleEvaluateLeatherDfm(
  params: LeatherDfmEvalRequestParams,
): { readonly payload: LeatherDfmEvalResultPayload; readonly transferables: Transferable[] } {
  const { stack, camPlies, hasRigidCore } = buildLeatherStackSpec(params);
  const {
    totalThicknessMm,
    kEff,
    neutralAxisOffsetMm,
    d1,
    d2,
    d3,
    d4,
    cutLengthMm,
  } = resolveCanonicalBeltDatums(stack, params.beltDatum, params.beltInputMm);

  const tonnageFactor = params.tonnageFactorTonsPerInch ?? 0.45;
  const shearFactorLbfPerMm = tonnageFactorTonsPerInchToLbfPerMm(tonnageFactor);
  const cuttingRuleLengthMm = 2 * (cutLengthMm + params.beltWidthMm);
  const rubberFactor = 1.0;

  const dfmReport = validateLeatherStackDFM({
    stack,
    productType: 'belt',
    stitchEdgeMarginMm: 4.0,
    cutMethod: params.cutProcess,
    exportTargets: [params.cutProcess],
    coreGeometry: hasRigidCore
      ? {
          isRigidCore: true,
          coreInsetMm: 4.0 + params.coreEdgeClearanceMm,
          minCoreStitchClearanceMm: 2.0,
          strapWidthMm: params.beltWidthMm,
          minCoreCornerRadiusMm: 3.5,
          coreStartFromChapeTailMm: 80,
          buckleFoldMm: 50.8,
          coreHoleRadialClearanceMm: 0.75,
        }
      : undefined,
    clickerPress: {
      cuttingRuleLengthMm,
      shearFactor: shearFactorLbfPerMm,
      rubberFactor,
      pressCapacityTons: 20,
    },
  });

  const threadSpec = getThreadSpec(params.threadId) ?? getThreadSpec('ae-poly-138');
  const laceSpec = params.laceId !== 'none' ? getLaceSpec(params.laceId) : undefined;
  const stitchEdgeMarginMm = 4.0;
  const halfW = params.beltWidthMm * 0.5;
  const coreHalfW = Math.max(1.0, halfW - stitchEdgeMarginMm - params.coreHoleClearanceMm);
  const steelCorePoly: readonly Point2D[] | undefined = hasRigidCore
    ? [
        [80, -coreHalfW],
        [Math.max(160, cutLengthMm - 140), -coreHalfW],
        [Math.max(160, cutLengthMm - 140), coreHalfW],
        [80, coreHalfW],
      ]
    : undefined;
  const sampleHoles = hasRigidCore
    ? [
        { position: [120, halfW - stitchEdgeMarginMm] as Point2D },
        { position: [120 + params.stitchPitchMm, halfW - stitchEdgeMarginMm] as Point2D },
      ]
    : undefined;

  const hasChromeTan = camPlies.some((p) => p.tannage === 'chrome-tan');
  const stitchDfm = validateStitchAndLaceFeature({
    mode: laceSpec !== undefined ? 'lacing' : params.stitchKind === 'hand-saddle' ? 'hand' : 'machine',
    pitchMm: params.stitchPitchMm,
    holeLengthMm: Math.max(1.2, (threadSpec?.diameterRelaxedMm ?? 0.45) * 1.8),
    holeStyle: params.stitchKind === 'hand-saddle' ? 'french-slant' : 'needle-lr',
    edgeMarginMm: stitchEdgeMarginMm,
    stackThicknessMm: totalThicknessMm,
    ...omitUndef({
      thread: threadSpec,
      laceSpec,
      localBendRadiusMm: params.laceBendRadiusMm,
      steelCorePolygon: steelCorePoly,
      holes: sampleHoles,
    }),
    hideTannage: hasChromeTan ? 'chrome-tan' : 'veg-tan',
  });

  const toDfmIssue = (
    src: { readonly severity: LeatherDfmIssuePayload['severity']; readonly title: string; readonly message: string; readonly measuredValue?: number | undefined; readonly thresholdValue?: number | undefined },
    ruleId: string,
    remedy: string,
  ): LeatherDfmIssuePayload => ({
    ruleId,
    severity: src.severity,
    label: src.title,
    message: src.message,
    remedy,
    ...omitUndef({ measuredValue: src.measuredValue, thresholdValue: src.thresholdValue }),
  });
  const dfmIssues: LeatherDfmIssuePayload[] = [
    ...dfmReport.issues.map((i) => toDfmIssue(i, i.ruleId, i.remedy)),
    ...stitchDfm.findings.map((f) => toDfmIssue(f, f.code, f.suggestedFix)),
  ];

  const blockedPlies = camPlies.filter((p) => !p.laserCutSafe).map((p) => p.label ?? p.materialId);
  const co2LaserBlocked = params.cutProcess === 'co2-laser' && blockedPlies.length > 0;
  const chromeTanAdvisory =
    params.cutProcess === 'co2-laser' && hasChromeTan
      ? 'Mandatory HEPA + activated-carbon fume extraction required for chrome-tanned hide on CO2 laser (Cr(VI) char hygiene).'
      : null;

  const clickerTonnageTons = (cuttingRuleLengthMm * shearFactorLbfPerMm * rubberFactor) / 2000;
  const clickerPressRecommendation =
    clickerTonnageTons <= 20
      ? '20T Press'
      : clickerTonnageTons <= 40
        ? '40T Herman Schwabe'
        : 'Two-Hit Die Required (>40T)';

  const cobraRec = recommendCobraClass4Setup({
    stackThicknessMm: totalThicknessMm,
  });

  const bom = computeStitchLaceBom({
    ...(threadSpec !== undefined
      ? {
          stitchRuns: [
            {
              runId: 'belt-perimeter-stitch',
              seamLengthMm: cutLengthMm * 2,
              pitchMm: params.stitchPitchMm,
              stackThicknessMm: totalThicknessMm,
              topThread: threadSpec,
              mode: params.stitchKind === 'hand-saddle' ? 'hand-saddle' : 'machine-iso-301',
            },
          ],
        }
      : {}),
    ...(laceSpec !== undefined
      ? {
          laceRuns: [
            {
              runId: 'edge-braid-lace',
              laceSpec,
              requiredLengthMm: cutLengthMm * 3.5,
              holeCount: Math.max(4, Math.round(cutLengthMm / Math.max(3, laceSpec.widthMm * 1.4))),
            },
          ],
        }
      : {}),
  });

  let preview3D: StitchLacePreview3DPayload | undefined;
  let transferables: Transferable[] = [];
  if (params.include3DPreview === true) {
    const built = buildDarbouxPreviewBuffers(params, totalThicknessMm, cutLengthMm);
    preview3D = built.preview;
    transferables = built.transferables;
  }

  const errorCount = dfmIssues.filter((i) => i.severity === 'error').length;
  const warningCount = dfmIssues.filter((i) => i.severity === 'warning').length;

  return {
    payload: {
      totalThicknessMm,
      effectiveNeutralAxisK: kEff,
      neutralAxisOffsetMm,
      beltDatumMm: {
        d1Mm: d1,
        d2Mm: d2,
        d3Mm: d3,
        d4Mm: d4,
        cutLengthMm,
        needsPassThroughTiling: cutLengthMm > DEFAULT_LASER_BED_MM.widthMm,
      },
      dfmIssues,
      errorCount,
      warningCount,
      co2LaserBlocked,
      co2LaserBlockedPlies: blockedPlies,
      chromeTanAdvisory,
      clickerTonnageTons,
      clickerPressRecommendation,
      cobraClass4Setup: {
        needleSizeMetric: cobraRec.recommendedNeedleNm,
        needleSizeSinger: cobraRec.needleUsRange[0],
        needlePointCode: cobraRec.recommendedPoint,
        spiRange: `${String(cobraRec.spiRange[0])}–${String(cobraRec.spiRange[1])} SPI`,
        notes: cobraRec.productTierLabel,
      },
      bomSummary: {
        threadId: params.threadId,
        threadLengthM: bom.totalThreadLengthMm / 1000,
        stitchCount: Math.max(1, Math.round((cutLengthMm * 2) / Math.max(1, params.stitchPitchMm))),
        laceId: laceSpec?.id ?? null,
        laceLengthM: bom.totalLaceLengthMm / 1000,
      },
      ...(preview3D !== undefined ? { preview3D } : {}),
    },
    transferables,
  };
}

export function handleExportLeatherCam(
  params: LeatherCamExportRequestParams,
): { readonly payload: LeatherCamExportResultPayload; readonly transferables: Transferable[] } {
  const { stack, camPlies } = buildLeatherStackSpec(params);
  const w = params.beltWidthMm ?? 38.1;
  const len =
    params.beltDatum !== undefined && params.beltInputMm !== undefined
      ? resolveCanonicalBeltDatums(stack, params.beltDatum, params.beltInputMm).cutLengthMm
      : (params.beltLengthMm ?? 1100);
  const pitch = Math.max(2.0, params.stitchPitchMm ?? 3.85);
  const outline = polygonToContour2D(
    'belt-cut',
    [
      [0, 0],
      [len, 0],
      [len, w],
      [0, w],
    ],
    'outer',
    0,
  );
  const pts: [number, number][] = [];
  const steps = clampNum(Math.floor((len - 40) / pitch), 4, 2000);
  for (let i = 0; i <= steps; i += 1) {
    pts.push([20 + i * pitch, 4.0]);
  }

  const mkCamRes = (
    ok: boolean,
    format: LeatherCamExportResultPayload['format'],
    filename: string,
    mimeType: string,
    payloadText: string | null,
    payloadBytes: ArrayBuffer | null,
    byteLength: number,
    blockedByRule: string | null,
    advisories: readonly string[],
    summary: string,
    transferables: Transferable[] = [],
  ): { readonly payload: LeatherCamExportResultPayload; readonly transferables: Transferable[] } => ({
    payload: { ok, format, filename, mimeType, payloadText, payloadBytes, byteLength, blockedByRule, advisories, summary },
    transferables,
  });

  if (params.format === 'dst') {
    const dst = exportTajimaDst(
      [{ pointsMm: pts, backTackStitches: 3 }],
      { label: 'SJCAD_BELT', generateClampJigDxf: true },
    );
    const { buffer: ab } = packBinaryTransfer(dst.bytes);
    return mkCamRes(
      true,
      'dst',
      'sjcad-leather-stitch.dst',
      'application/octet-stream',
      null,
      ab,
      ab.byteLength,
      null,
      [`Clamp jig DXF ready (±6.0 mm channel, max quantization err ${dst.maxPerStitchQuantizationErrorMm.toFixed(4)} mm).`],
      `Tajima .DST (${String(dst.stitchCount)} stitches, ${String(dst.jumpCount)} jumps, ${String(ab.byteLength)} B)`,
      [ab],
    );
  }

  const tf = params.tonnageFactorTonsPerInch ?? 0.45;
  const camTarget =
    params.targetProcess === 'co2-laser' || params.targetProcess === 'clicker-die'
      ? params.targetProcess
      : 'knife-plotter';
  const camRes = exportLeatherCamDocument(
    {
      name: 'SJ Cad Leather Stack CAM',
      precisionProfile: 'leather',
      plies: camPlies,
      layers: [{ layer: 'cut', contours: [outline] }],
    },
    {
      targetProcess: camTarget,
      format: params.format,
      kerfWidthMm: params.targetProcess === 'co2-laser' ? 0.14 : 0,
      ...(params.format === 'clicker-die'
        ? { clickerDieOptions: { tonnageFactorTonsPerInch: tf, presses: DEFAULT_CLICKER_PRESSES } }
        : {}),
    },
  );

  if (!camRes.ok || camRes.payload === null) {
    const blocked = camRes.blockedPlyIds.length > 0;
    return mkCamRes(
      false,
      params.format,
      `sjcad-leather.${params.format === 'svg' ? 'svg' : 'dxf'}`,
      camRes.mimeType ?? 'text/plain',
      null,
      null,
      0,
      blocked ? 'DFM-L04' : 'CAM_EXPORT_ERROR',
      camRes.advisories,
      blocked
        ? `BLOCKED (DFM-L04): 0 bytes emitted — unsafe CO2 laser plies: ${camRes.blockedMaterialIds.join(', ')}`
        : 'CAM export refused.',
    );
  }

  const byteLength = encodeUtf8(camRes.payload).byteLength;
  const pressNote =
    camRes.clickerDieReport !== null && camRes.clickerDieReport.requiredTons !== null
      ? ` · ${camRes.clickerDieReport.requiredTons.toFixed(2)} tons (bridged ${tonnageFactorTonsPerInchToLbfPerMm(tf).toFixed(2)} lbf/mm)`
      : '';
  return mkCamRes(
    true,
    params.format,
    params.format === 'svg'
      ? 'sjcad-leather-lightburn.svg'
      : params.format === 'clicker-die'
        ? 'sjcad-leather-clicker-die.dxf'
        : 'sjcad-leather-cam.dxf',
    camRes.mimeType ?? 'image/svg+xml',
    camRes.payload,
    null,
    byteLength,
    null,
    camRes.advisories,
    `${params.format.toUpperCase()} 1:1 ready (${String(byteLength)} B${pressNote})`,
  );
}

async function ensureShopCatalogsHydrated(): Promise<void> {
  if (shopCatalogsHydrated) return;
  const reg = (
    globalThis as Record<symbol, Record<string, ((data: unknown) => void) | undefined> | undefined>
  )[Symbol.for('sjcad.knowledge.hydrators')];
  if (workerScope === null && !reg) {
    shopCatalogsHydrated = true;
    return;
  }
  const res = await fetch('/knowledge/shop-catalogs-worker-v1.json');
  if (!res.ok) {
    throw new Error(`Failed to fetch /knowledge/shop-catalogs-worker-v1.json (HTTP ${String(res.status)})`);
  }
  const pack = (await res.json()) as Record<string, unknown>;
  if (Array.isArray(pack['copyTable'])) {
    const tbl = pack['copyTable'] as readonly string[];
    (globalThis as { __sjT?: (i: number) => string }).__sjT = (i: number): string => {
      const s = tbl[i];
      if (s === undefined) throw new RangeError(`copyTable[${String(i)}]`);
      return s;
    };
  }
  if (Array.isArray(pack['shortCopyTable'])) {
    const stbl = pack['shortCopyTable'] as readonly string[];
    (globalThis as { __sjS?: (i: number) => string }).__sjS = (i: number): string => {
      const s = stbl[i];
      if (s === undefined) throw new RangeError(`shortCopyTable[${String(i)}]`);
      return s;
    };
  }
  (globalThis as { __sjA?: readonly string[] }).__sjA = [
    ...(Array.isArray(pack['copyTable']) ? (pack['copyTable'] as string[]) : []),
    ...(Array.isArray(pack['shortCopyTable']) ? (pack['shortCopyTable'] as string[]) : []),
    ...(Array.isArray(pack['tinyCopyTable']) ? (pack['tinyCopyTable'] as string[]) : []),
  ];
  if ('chunkCopyBlocksOcct' in pack) {
    (globalThis as { __sjPackO?: unknown }).__sjPackO = pack['chunkCopyBlocksOcct'];
  }
  if (reg) {
    for (const [section, hydrate] of Object.entries(reg)) {
      if (hydrate === undefined) continue;
      if (!(section in pack)) {
        throw new Error(`Missing required catalog section "${section}" in shop-catalogs-v1.json`);
      }
      hydrate(pack[section]);
    }
  }
  if (!('workerPresets' in pack) || typeof pack['workerPresets'] !== 'object' || pack['workerPresets'] === null) {
    throw new Error('Missing required catalog section "workerPresets" in shop-catalogs-v1.json');
  }
  workerPresetsCache = pack['workerPresets'] as WorkerPresetsCatalog;
  shopCatalogsHydrated = true;
}

function handleEvaluateMaterialCompensation(
  params: EvaluateMaterialCompensationRequestParams,
): EvaluateMaterialCompensationResultPayload {
  const activeSession = requireSession();
  const evaluation = activeSession.evaluate();
  const activeMoldComp = getActiveMoldCompForExport(evaluation, params.featureId) ?? null;
  const matEval = evaluateMaterialCompensation({
    ...(params.materialId !== undefined ? { materialId: params.materialId } : {}),
    ...(params.stageIds !== undefined ? { stageIds: params.stageIds } : {}),
    ...(params.calibrationOverride !== undefined
      ? { calibrationOverride: params.calibrationOverride }
      : {}),
  });
  let doubleCompensationBlocked = false;
  let doubleCompensationWarning: string | null = null;
  if (activeMoldComp !== null) {
    const guard = resolveMaterialCompensationConfig({
      enabled: true,
      materialId: params.materialId ?? activeMoldComp.materialId,
      alreadyCompensatedInTree: activeMoldComp,
    });
    doubleCompensationBlocked = guard.doubleCompensationBlocked;
    doubleCompensationWarning = guard.warning ?? null;
  }
  return {
    evaluation: matEval,
    activeMoldCompensation: activeMoldComp,
    doubleCompensationBlocked,
    doubleCompensationWarning,
    ...(params.includeCatalog === true ? { materials: listMaterialCompensationPresets() } : {}),
    ...(params.includeVirtualMachines === true
      ? { virtualMachines: listVirtualMachinePresets() }
      : {}),
  };
}

function handleGenerateCalibrationCoupon(
  params: GenerateCalibrationCouponRequestParams,
): { readonly payload: GenerateCalibrationCouponResultPayload; readonly transferables: Transferable[] } {
  const spec = generateCalibrationCoupon(params.couponId);
  const fmt = params.format ?? (spec.document2D !== undefined ? 'svg' : 'stl');
  const dims = Object.entries(spec.nominalFeatures).map(([k, v]) => `${k}=${String(v)}`).join(', ');
  const base = {
    couponId: spec.id,
    title: spec.displayName,
    filename: `sjcad-coupon-${spec.id}.${fmt}`,
    nominalSummary: `${spec.measurementKitRef} (${dims})`,
    notes: spec.notes,
  };
  if ((fmt === 'svg' || fmt === 'dxf') && spec.document2D !== undefined) {
    const text =
      fmt === 'svg'
        ? exportToSvg(spec.document2D, { palette: 'lightburn-default' }).content
        : exportToDxf(spec.document2D, { version: 'AC1015' }).content;
    return {
      payload: {
        ...base,
        mimeType: fmt === 'svg' ? 'image/svg+xml;charset=utf-8' : 'application/dxf;charset=utf-8',
        payloadText: text,
        bytes: text.length,
      },
      transferables: [],
    };
  }
  if (spec.mesh3D === undefined) {
    throw new RangeError(`Coupon "${spec.id}" does not provide a 3D mesh for "${fmt}" export.`);
  }
  const item = { name: spec.id, mesh: spec.mesh3D };
  const exp = exportMesh3DArtifact(fmt === '3mf' ? '3mf' : 'stl', item, [item], spec.displayName, {});
  const raw = exp.stl ? exp.stl.payload : exp.threeMf!.payload;
  const { bytes } = packBinaryTransfer(raw);
  const mimeType = exp.threeMf ? exp.threeMf.mimeType : 'application/octet-stream';
  return {
    payload: { ...base, mimeType, payloadBytes: bytes, bytes: bytes.byteLength },
    transferables: [bytes.buffer],
  };
}

function findVisibleSolids(
  evaluation: DocumentEvaluation,
  featureId?: FeatureId,
): readonly DocumentEvaluation['features'][number][] {
  return evaluation.features.filter(
    (f) =>
      f.mesh !== null &&
      f.visible &&
      !f.suppressed &&
      !f.suppressedByDependency &&
      !f.rolledBack &&
      (featureId === undefined || f.id === featureId),
  );
}

function resolveCompConfigWithTree(
  compensation: MaterialCompensationConfig | undefined,
  materialId: string | undefined,
  activeMoldComp: ActiveMoldCompensationMeta | undefined,
  allowOverride?: boolean,
): MaterialCompensationConfig | undefined {
  const ov = allowOverride === true ? { allowDoubleCompensationOverride: true } : {};
  const tree = activeMoldComp !== undefined ? { alreadyCompensatedInTree: activeMoldComp } : {};
  if (compensation !== undefined) {
    return {
      ...compensation,
      ...(compensation.alreadyCompensatedInTree === undefined ? tree : {}),
      ...ov,
    };
  }
  if (materialId !== undefined && materialId !== 'none') {
    return { enabled: true, materialId, ...tree, ...ov };
  }
  if (activeMoldComp !== undefined) {
    return { enabled: true, materialId: activeMoldComp.materialId, alreadyCompensatedInTree: activeMoldComp };
  }
  return undefined;
}

function handleVerifyMachineArtifact(
  params: VerifyMachineArtifactRequestParams,
): VerifyMachineArtifactResultPayload {
  const t0 = performance.now();
  const activeSession = requireSession();
  const evaluation = activeSession.evaluate();
  const profile = evaluation.state.precisionProfile;
  const preset = mergeCalibrationIntoPreset(
    requireVirtualMachinePreset(params.machinePresetId),
    params.calibration,
  );
  const primarySolid = findVisibleSolids(evaluation)[0];
  const activeMoldComp = getActiveMoldCompForExport(evaluation);

  let report: OfflineAccuracyReportV1;
  let overlaySvg: string | null = null;
  const common = { machinePreset: preset, calibration: params.calibration, precisionProfile: profile };
  const cls = preset.machineClass;

  if (cls === 'printer-dlp' || cls === 'printer-fdm' || cls === 'printer-sls') {
    if (!primarySolid?.mesh || !primarySolid.boundingBox) {
      throw new Error('No visible solid body is available for 3D printer verification.');
    }
    const fmt: 'stl' | '3mf' = params.format === '3mf' ? '3mf' : 'stl';
    const resinPreset =
      params.resinChordPresetId !== undefined ? RESIN_PRINTER_CHORD_PRESETS[params.resinChordPresetId] : undefined;
    const compCfg = resolveCompConfigWithTree(params.compensation, params.materialId, activeMoldComp);
    const resolvedComp = compCfg !== undefined ? resolveMaterialCompensationConfig(compCfg) : null;
    let artifactBytes: Uint8Array | string = params.artifactBytes ?? params.artifactText ?? '';
    if (params.artifactBytes === undefined && params.artifactText === undefined) {
      const targetMesh = resolveResinExportMesh(activeSession, primarySolid.id, primarySolid.mesh, resinPreset);
      const item = { name: primarySolid.name, mesh: targetMesh };
      const exp = exportMesh3DArtifact(
        fmt,
        item,
        [item],
        evaluation.state.name || 'Part1',
        compCfg !== undefined ? { compensation: compCfg } : {},
      );
      artifactBytes = exp.stl ? exp.stl.payload : exp.threeMf!.payload;
    }

    let nominalBoundsMm = primarySolid.boundingBox;
    let nominalVolumeMm3 = primarySolid.volume > 0 ? primarySolid.volume : undefined;
    let compApplied: OfflineCompensationSummary | undefined;
    if (activeMoldComp !== undefined) {
      const [sx, sy, sz] = activeMoldComp.scale;
      nominalBoundsMm = {
        min: [0, 0, 0],
        max: [
          (nominalBoundsMm.max[0] - nominalBoundsMm.min[0]) / sx,
          (nominalBoundsMm.max[1] - nominalBoundsMm.min[1]) / sy,
          (nominalBoundsMm.max[2] - nominalBoundsMm.min[2]) / sz,
        ],
      };
      if (nominalVolumeMm3 !== undefined) nominalVolumeMm3 /= sx * sy * sz;
      compApplied = {
        materialId: activeMoldComp.materialId,
        scale: activeMoldComp.scale,
        mode: sx > 1.0005 ? 'shrinkage' : sx < 0.9995 ? 'expansion' : 'stable',
        source: 'feature-tree-mode-b',
      };
    } else if (resolvedComp !== null && resolvedComp.enabled && !isIdentityCompensationScale(resolvedComp.scale)) {
      compApplied = {
        materialId: resolvedComp.materialId,
        scale: resolvedComp.scale,
        mode: resolvedComp.behavior,
        source: 'export-mode-a',
      };
    }

    report = verifyMesh3dpArtifact({
      ...common,
      format: fmt,
      artifactBytes,
      nominalBoundsMm,
      chordToleranceMm: resinPreset?.chordToleranceMm ?? (preset.xyResolutionMm !== undefined ? preset.xyResolutionMm / 4 : 0.01),
      ...omitUndef({
        nominalVolumeMm3,
        compensationApplied: compApplied,
        castingFlaskId: params.castingFlaskId,
        checkCastingFlaskFit: params.castingFlaskId !== undefined ? true : undefined,
      }),
    });
  } else if (cls === 'laser-engraver' || cls === 'clicker-die' || cls === 'knife-plotter') {
    const { doc } = getOrCreateActive2DDocument();
    const cutLayers = doc.layers.filter((l) => l.operation === 'cut');
    const nominalBoundsMm = bboxSpan2D(computeDocumentBounds(cutLayers.length > 0 ? cutLayers : doc.layers));
    if (cls === 'laser-engraver') {
      const fmt: 'svg' | 'dxf' = params.format === 'dxf' ? 'dxf' : 'svg';
      const kerfMm = params.kerfMm ?? 0;
      const kerfOpt = kerfMm > 0 ? { kerf: { kerfWidthMm: kerfMm, joinMode: 'round' as const } } : {};
      const artifactText =
        params.artifactText ??
        (fmt === 'svg'
          ? exportToSvg(doc, { palette: 'lightburn-default', ...kerfOpt }).content
          : exportToDxf(doc, { version: 'AC1015', ...kerfOpt }).content);
      report = verifyLaser2DArtifact({ ...common, format: fmt, artifactText, nominalBoundsMm, expectedKerfMm: kerfMm });
    } else if (cls === 'clicker-die') {
      const dxfText =
        params.artifactText ??
        exportClickerDie(doc, { dxfVersion: 'AC1009', presses: DEFAULT_CLICKER_PRESSES }).dxf?.content ??
        '';
      report = verifyClickerDieArtifact({ ...common, dxfText, nominalBoundsMm }).report;
    } else {
      const targetContours = cutLayers.flatMap((l) => l.contours);
      const hpglText =
        params.artifactText ??
        exportToHpgl(doc, {
          unitsPerMm: 40,
          toolSlotMap: DEFAULT_HPGL_TOOL_SLOTS,
          knifeCompensation: { mode: 'drag', bladeOffsetMm: 0.25 },
        }).content;
      report = verifyKnifePlotterArtifact({ ...common, hpglText, targetContours, bladeOffsetMm: 0.25 });
    }
    if (cls !== 'knife-plotter' && params.includeOverlaySvg !== false) {
      overlaySvg = buildPrintableReferenceOverlaySvg(doc, { title: `${preset.displayName} — 1:1 Reference Overlay` });
    }
  } else if (cls === 'manual-dro') {
    const bbox = evaluation.boundingBox ?? { min: [0, 0, 0], max: [50, 50, 12] };
    const droHoles = harvestDocumentDroHoles(evaluation, bbox);
    const sheet = buildStandardSetupSheet({
      documentTitle: evaluation.state.name || 'Part1',
      partName: primarySolid?.name ?? 'Part1',
      precisionProfileId: profile,
      machineMode: 'manual-knee-mill-dro',
      bbox,
      droHoles,
      materialGrade: '6061-T6 Aluminum',
      stockForm: 'billet',
      datumFaceName: 'Top_Z',
      roundStock: false,
    });
    report = verifyManualDroArtifact({
      ...common,
      setupSheet: sheet,
      nominalHoles: droHoles,
      renderedText: params.artifactText ?? renderSetupSheetMarkdown(sheet),
    });
  } else if (cls === 'embroidery-dst') {
    const pts: readonly Vec2[] = [[0, 0], [4, 0], [8, 0], [12, 0], [12, 4], [8, 4], [4, 4], [0, 4]];
    report = verifyTajimaDstArtifact({
      ...common,
      dstBytes: params.artifactBytes ?? exportTajimaDst([{ pointsMm: pts }], { label: 'SJCAD_VERIFY' }).bytes,
      nominalStitchPointsMm: pts,
    });
  } else {
    if (activeCamSession === null) {
      handleGenerateCamToolpath({
        toolId: 'endmill-flat-6mm',
        materialId: 'al-6061-t6',
        strategy: '2d-contour',
        wcsOffset: 'G54',
        stepdownMm: 2,
        stepoverMm: 2.5,
        targetEngagementDeg: 45,
      });
    }
    const camSess = activeCamSession!;
    const postOpts = { dialect: (preset.defaultDialect ?? 'haas-ngc') as PostDialectId, outputUnits: 'mm', programNumber: 1001 } as const;
    const postOut = postProcessCamProgram(camSess.program, postOpts);
    report = verifyCncOfflineArtifact({
      ...common,
      program: camSess.program,
      postOutput: params.artifactText !== undefined ? { ...postOut, code: params.artifactText } : postOut,
      postOptions: postOpts,
      targetSurfaceZ: camSess.targetSurfaceFn,
    });
  }

  return {
    report,
    certificate: buildOfflineVerificationCertificate(report),
    overlaySvg,
    preset,
    stageBAirCutBanner:
      cls.startsWith('cnc-') && report.calibrationProvenance !== 'owner-calibrated'
        ? 'Stage B Air-Cut Required: Run +50.00 mm Z-shift air-cut at 25% rapid override in Single Block before first live metal cut (MEASUREMENT-KIT Test 6).'
        : null,
    durationMs: performance.now() - t0,
  };
}

const evalOp = <K extends WorkerRequest['type']>(
  fn: (req: Extract<WorkerRequest, { readonly type: K }>) => DocumentEvaluation,
) => (r: Extract<WorkerRequest, { readonly type: K }>): void => postEvaluated(r.id, fn(r));

const okReply = (
  id: number,
  type: WorkerOkResponseType,
  extra: Record<string, unknown>,
  transferables?: Transferable[],
): void => postWorkerResponse({ id, ok: true, type, ...extra } as WorkerResponse, transferables);

const okOp = (type: WorkerOkResponseType, before?: () => void) => (r: { readonly id: number }): void => {
  before?.();
  okReply(r.id, type, {});
};

const payloadOp = <K extends WorkerRequest['type']>(
  type: WorkerOkResponseType,
  fn: (req: Extract<WorkerRequest, { readonly type: K }>) => { readonly payload: unknown; readonly transferables: Transferable[] },
) => (r: Extract<WorkerRequest, { readonly type: K }>): void => respondPayloadResult(r.id, type, fn(r));

const transferOp = <K extends WorkerRequest['type']>(
  type: WorkerOkResponseType,
  fn: (req: Extract<WorkerRequest, { readonly type: K }>) => unknown,
) => (r: Extract<WorkerRequest, { readonly type: K }>): void => respondTransferable(r.id, type, fn(r));

const REQUEST_HANDLERS: RequestHandlerMap = {
  INIT: async (r) => {
    await ensureShopCatalogsHydrated();
    disposeAllActivePreviews();
    if (session !== null) {
      session.dispose(false);
      session = null;
    }
    let wasmInitMs: number | undefined;
    if (kernel === null) {
      const wasmStartMs = performance.now();
      const [createdKernel] = await Promise.all([
        createOcctWasmKernel(),
        ensureLeatherKnowledgeHydrated(),
      ]);
      kernel = createdKernel;
      wasmInitMs = performance.now() - wasmStartMs;
    } else {
      await ensureLeatherKnowledgeHydrated();
    }
    session =
      r.initialDocumentJson !== undefined
        ? DocumentSession.fromJSON(kernel, r.initialDocumentJson, {
            tessellationResolver: horologyTessellationResolver,
          })
        : new DocumentSession(kernel, r.initialFeatures ?? [], {
            ...omitUndef({ documentName: r.documentName, precisionProfile: r.precisionProfile }),
            tessellationResolver: horologyTessellationResolver,
          });
    postEvaluated(r.id, session.evaluate(), wasmInitMs);
  },
  EXECUTE: evalOp((r) => requireSession().execute(r.command)),
  UNDO: evalOp(() => requireSession().undo()),
  REDO: evalOp(() => requireSession().redo()),
  SERIALIZE_DOCUMENT: (r) =>
    okReply(r.id, 'DOCUMENT_SERIALIZED', { json: requireSession().toJSON(), schemaVersion: CURRENT_DOCUMENT_SCHEMA_VERSION }),
  LOAD_DOCUMENT: evalOp((r) => requireSession().loadState(deserializeDocument(r.json))),
  EXPORT_STEP: async (r) => {
    const activeSession = requireSession();
    const evaluation = activeSession.evaluate();
    const activeMoldComp = getActiveMoldCompForExport(evaluation, r.featureId);
    const opts: DocumentStepExportOptions = omitUndef({ featureId: r.featureId, schema: r.schema });
    if (r.compensation !== undefined) {
      await ensureMaterialCompensationHydrated();
      const resolved = resolveMaterialCompensationConfig(mergeActiveMoldComp(r.compensation, activeMoldComp));
      if (resolved.enabled && !isIdentityCompensationScale(resolved.scale)) {
        const k = requireKernel();
        const solid = findVisibleSolids(evaluation, r.featureId)[0];
        if (solid === undefined) {
          throw new Error('No visible solid body is available for compensated STEP export.');
        }
        const stepText = withTempShapes(k, (track) => {
          const importedId = track(
            k.importStep(activeSession.exportStep({ featureId: solid.id, ...(r.schema !== undefined ? { schema: r.schema } : {}) })),
          );
          const center: Vec3 =
            r.compensation!.anchor === 'origin' ? [0, 0, 0] : k.getCenterOfMass(importedId);
          const [sx, sy, sz] = resolved.scale;
          const iso = Math.abs(sx - sy) <= 1e-12 && Math.abs(sy - sz) <= 1e-12;
          const scaledId = track(
            iso ? k.scaleShape(importedId, center, sx).shapeId : k.scaleShapeAnisotropic(importedId, center, resolved.scale).shapeId,
          );
          return k.exportStep(scaledId, { schema: r.schema ?? 'AP242' });
        });
        okReply(r.id, 'STEP_EXPORTED', { stepText });
        return;
      }
    }
    okReply(r.id, 'STEP_EXPORTED', { stepText: activeSession.exportStep(opts) });
  },
  INSPECT_PLANAR_FACES: (r) => okReply(r.id, 'PLANAR_FACES_INSPECTED', { featureId: r.featureId, faces: requireSession().getFeaturePlanarFaces(r.featureId) }),
  INSPECT_EDGES: (r) => okReply(r.id, 'EDGES_INSPECTED', { featureId: r.featureId, edges: requireSession().getFeatureEdges(r.featureId, { includeSamples: true }) }),
  INSPECT_FACES: (r) => okReply(r.id, 'FACES_INSPECTED', { featureId: r.featureId, faces: requireSession().getFeatureFaces(r.featureId) }),
  SOLVE_SKETCH_PREVIEW: (r) => handleSketchSolvePreview(r),
  GET_STUDIO_METADATA: (r) => okReply(r.id, 'STUDIO_METADATA', { metadata: buildStudioMetadata() }),
  GET_VALID_REORDER_RANGE: (r) => {
    const features = requireSession().evaluate().state.features;
    const [minTargetIndex, maxTargetIndex] = getValidFeatureReorderRange(features, r.featureId);
    okReply(r.id, 'VALID_REORDER_RANGE', {
      featureId: r.featureId,
      currentIndex: features.findIndex((f) => f.id === r.featureId),
      minTargetIndex,
      maxTargetIndex,
    });
  },
  RUN_UNROLL_SQUISH: payloadOp('UNROLL_SQUISH_RESULT', (r) => handleRunUnrollSquish(r.params)),
  BUILD_LEATHER_PATTERN: async (r) => {
    if (r.params.dfmEval !== undefined) {
      await ensureLeatherKnowledgeHydrated();
      const { payload: dfmResult, transferables } = handleEvaluateLeatherDfm(r.params.dfmEval);
      respondPayloadResult(r.id, 'LEATHER_PATTERN_BUILT', {
        payload: {
          kind: 'belt',
          title: 'Leather Stack DFM',
          hideId: '',
          hideName: '',
          patternCount: 0,
          partNames: [],
          stitchHoleCount: dfmResult.bomSummary.stitchCount,
          boundsWidthMm: dfmResult.beltDatumMm.cutLengthMm,
          boundsHeightMm: r.params.dfmEval.beltWidthMm,
          tiledInfo: null,
          svgPreview: '',
          dfmResult,
          notes: [],
        },
        transferables,
      });
      return;
    }
    respondPayloadResult(r.id, 'LEATHER_PATTERN_BUILT', handleBuildLeatherPattern(r.params));
  },
  RUN_LEATHER_NESTING: transferOp('LEATHER_NESTING_RESULT', (r) => handleRunLeatherNesting(r.params)),
  EXPORT_TIER1_2D: async (r) => {
    if (r.params.leatherCam !== undefined) {
      await ensureLeatherKnowledgeHydrated();
      const { payload: leatherCamResult, transferables } = handleExportLeatherCam(r.params.leatherCam);
      respondPayloadResult(r.id, 'TIER1_2D_EXPORTED', {
        payload: {
          format: 'svg',
          filename: leatherCamResult.filename,
          mimeType: leatherCamResult.mimeType,
          payloadText: leatherCamResult.payloadText ?? '',
          bytes: leatherCamResult.byteLength,
          sourceLabel: 'Leather Stack CAM',
          contourCount: 1,
          boundsWidthMm: r.params.leatherCam.beltLengthMm ?? 1100,
          boundsHeightMm: r.params.leatherCam.beltWidthMm ?? 38.1,
          appliedKerfMm: 0,
          dxfAudit: null,
          clickerReport: null,
          hpglSummary: null,
          warnings: leatherCamResult.advisories,
          leatherCamResult,
        },
        transferables,
      });
      return;
    }
    if (r.params.compensation !== undefined) {
      await ensureMaterialCompensationHydrated();
    }
    respondTransferable(r.id, 'TIER1_2D_EXPORTED', handleExportTier12D(r.params));
  },
  EXPORT_TIER1_3D: async (r) => {
    if (
      r.params.compensation !== undefined ||
      (r.params.materialId !== undefined && r.params.materialId !== 'none') ||
      (r.params.shrinkPresetId !== undefined && r.params.shrinkPresetId !== 'none')
    ) {
      await ensureMaterialCompensationHydrated();
    }
    respondPayloadResult(r.id, 'TIER1_3D_EXPORTED', handleExportTier13D(r.params));
  },
  VALIDATE_CLICKER_DIE_BATCH: transferOp('CLICKER_DIE_BATCH_VALIDATED', (r) => handleValidateClickerDieBatch(r.params)),
  PREVIEW_NURBS_SURFACE: payloadOp('NURBS_SURFACE_PREVIEWED', (r) => handlePreviewNurbsSurface(r.preset)),
  RUN_SURFACE_ANALYSIS: payloadOp('SURFACE_ANALYSIS_RESULT', (r) => handleRunSurfaceAnalysis(r.params)),
  BUILD_INSTANCED_PREVIEW: payloadOp('INSTANCED_PREVIEW_BUILT', (r) => handleBuildInstancedPreview(r.instanceCount ?? 500)),
  LOAD_ASSEMBLY_PRESET: payloadOp('ASSEMBLY_UPDATED', (r) => handleLoadAssemblyPreset(r.presetId ?? 'voron-3level-mini')),
  UPDATE_ASSEMBLY_INSTANCE: payloadOp('ASSEMBLY_UPDATED', (r) => handleUpdateAssemblyInstance(r.parentAssemblyId, r.instanceId, r.visible, r.suppressed)),
  EXPORT_ASSEMBLY_STEP: transferOp('ASSEMBLY_STEP_EXPORTED', (r) => handleExportAssemblyStep(r.schema ?? 'AP242')),
  CLEAR_ASSEMBLY: okOp('ASSEMBLY_CLEARED', disposeActiveAssembly),
  SOLVE_ASSEMBLY_MATES: (r) => {
    const { result, scene, transferables } = handleSolveAssemblyMates(r.mates, r.applySolvedPoses);
    okReply(r.id, 'ASSEMBLY_MATES_SOLVED', { result, scene }, transferables);
  },
  RUN_ASSEMBLY_INTERFERENCE: transferOp('ASSEMBLY_INTERFERENCE_RESULT', (r) => handleRunAssemblyInterference(r.clearanceLimitMm, r.includeClearPairs, r.seedDemoClash)),
  EVALUATE_ASSEMBLY_EXPLODE: payloadOp('ASSEMBLY_EXPLODE_EVALUATED', (r) =>
    handleEvaluateAssemblyExplode(r.factor, r.strategy ?? 'auto', r.showTraceLines ?? true, r.spreadFactor),
  ),
  BUILD_SHEET_METAL_PREVIEW: payloadOp('SHEET_METAL_PREVIEW_BUILT', (r) => handleBuildSheetMetalPreview(r.params)),
  CLEAR_SHEET_METAL_PREVIEW: okOp('SHEET_METAL_PREVIEW_CLEARED', disposeActiveSheetMetal),
  EXPORT_SHEET_METAL_FLAT: transferOp('SHEET_METAL_FLAT_EXPORTED', (r) => handleExportSheetMetalFlat(r.format, r.includeBendTangents, r.includeBendCallouts)),
  GENERATE_HLR_PREVIEW: transferOp('HLR_PREVIEW_GENERATED', (r) => handleGenerateHlrPreview(r.params)),
  EXPORT_HLR_OR_SETUP_PACKAGE: async (r) => {
    if (getSessionActiveMoldComp() !== undefined) {
      await ensureMaterialCompensationHydrated();
    }
    const res = handleExportHlrOrSetupPackage(r.format, r.params);
    const transferables: Transferable[] | undefined =
      res.payloadBytes !== undefined ? [res.payloadBytes.buffer] : undefined;
    respondTransferable(r.id, 'HLR_PACKAGE_EXPORTED', res, transferables);
  },
  BUILD_HOROLOGY_PART: payloadOp('HOROLOGY_PART_BUILT', (r) => handleBuildHorologyPart(r.params)),
  CLEAR_HOROLOGY_PREVIEW: okOp('HOROLOGY_PREVIEW_CLEARED', disposeActiveHorologyPreview),
  EXPORT_HOROLOGY_STEP: transferOp('HOROLOGY_STEP_EXPORTED', (r) => handleExportHorologyStep(r.schema ?? 'AP242')),
  EVALUATE_HOROLOGY_FITS: transferOp('HOROLOGY_FITS_EVALUATED', (r) => handleEvaluateHorologyFits(r.params)),
  BUILD_HG2_PAIR: payloadOp('HG2_PAIR_BUILT', (r) => handleBuildHg2Pair(r.params)),
  RUN_HG2_MESH_CYCLE: transferOp('HG2_MESH_CYCLE_RESULT', (r) => handleRunHg2MeshCycle(r.steps ?? 12)),
  EXPORT_HG2_HANDOFF: transferOp('HG2_HANDOFF_EXPORTED', (r) => handleExportHg2Handoff(r.schema ?? 'AP242')),
  GENERATE_CAM_TOOLPATH: payloadOp('CAM_TOOLPATH_GENERATED', (r) => handleGenerateCamToolpath(r.params)),
  RUN_CAM_SIMULATION: payloadOp('CAM_SIMULATION_COMPLETE', (r) => handleRunCamSimulation(r.params)),
  POST_PROCESS_CAM_PROGRAM: transferOp('CAM_POST_PROCESSED', (r) => handlePostProcessCamProgram(r.params)),
  CLEAR_CAM_OVERLAY: okOp('CAM_OVERLAY_CLEARED', disposeActiveCam),
  IMPORT_CONFIGURATION_CSV: evalOp((r) => handleImportConfigurationCsv(r.params)),
  EXPORT_CONFIGURATION_CSV: transferOp('CONFIGURATION_CSV_EXPORTED', () => handleExportConfigurationCsv()),
  BATCH_EXPORT_CONFIGURATIONS: payloadOp('CONFIGURATIONS_BATCH_EXPORTED', (r) => handleBatchExportConfigurations(r.params)),
  VERIFY_MACHINE_ARTIFACT: async (r) => {
    await Promise.all([ensureVirtualMachinesHydrated(), ensureMaterialCompensationHydrated()]);
    respondTransferable(r.id, 'MACHINE_ARTIFACT_VERIFIED', handleVerifyMachineArtifact(r.params));
  },
  GENERATE_CALIBRATION_COUPON: payloadOp('CALIBRATION_COUPON_GENERATED', (r) => handleGenerateCalibrationCoupon(r.params)),
  EVALUATE_MATERIAL_COMPENSATION: async (r) => {
    await Promise.all([
      ensureMaterialCompensationHydrated(),
      ...(r.params.includeVirtualMachines === true ? [ensureVirtualMachinesHydrated()] : []),
    ]);
    respondTransferable(r.id, 'MATERIAL_COMPENSATION_EVALUATED', handleEvaluateMaterialCompensation(r.params));
  },
  DISPOSE: okOp('DISPOSED', () => {
    disposeAllActivePreviews();
    if (session !== null) {
      session.dispose(true);
      session = null;
    } else {
      kernel?.dispose();
    }
    kernel = null;
  }),
};

function buildWorkerErrorResponse(id: number, error: unknown): WorkerResponse {
  const base = { id, ok: false as const, error: formatErrorMessage(error) };
  if (error instanceof TopologyOperationError) {
    return {
      ...base,
      topologyError: {
        code: error.code,
        ...omitUndef({
          faultyEdgeIndices: error.faultyEdgeIndices !== undefined ? [...error.faultyEdgeIndices] : undefined,
          faultyEdgeTags: error.faultyEdgeTags !== undefined ? [...error.faultyEdgeTags] : undefined,
          featureId: error.featureId,
        }),
      },
    };
  }
  if (error instanceof DocumentMigrationError) {
    return {
      ...base,
      migrationError: {
        code: error.code,
        ...omitUndef({ sourceVersion: error.sourceVersion, targetVersion: error.targetVersion }),
      },
    };
  }
  if (error instanceof ParameterError) {
    return {
      ...base,
      parameterError: {
        code: error.code,
        ...omitUndef({
          parameterName: error.parameterName,
          cyclePath: error.cyclePath !== undefined ? [...error.cyclePath] : undefined,
          referencingItems: error.referencingItems !== undefined ? [...error.referencingItems] : undefined,
        }),
      },
    };
  }
  if (error instanceof TimelineReorderError) {
    return {
      ...base,
      timelineReorderError: {
        code: error.code,
        ...omitUndef({
          featureId: error.featureId,
          targetIndex: error.targetIndex,
          blockingFeatureIds: error.blockingFeatureIds.length > 0 ? [...error.blockingFeatureIds] : undefined,
          validRange: error.validRange,
        }),
      },
    };
  }
  return base;
}

async function handleRequest(request: WorkerRequest): Promise<void> {
  try {
    const handler = REQUEST_HANDLERS[request.type] as (req: WorkerRequest) => Promise<void> | void;
    await handler(request);
  } catch (error: unknown) {
    postWorkerResponse(buildWorkerErrorResponse(request.id, error));
  }
}

if (workerScope !== null) {
  workerScope.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
    const request = event.data;
    if (request.type === 'SOLVE_SKETCH_PREVIEW') {
      // Fast path: pure-TS stateless sketch solve never touches OCCT or DocumentSession.
      handleSketchSolvePreview(request);
      return;
    }
    operationQueue = operationQueue.then(() => handleRequest(request));
  });
}
