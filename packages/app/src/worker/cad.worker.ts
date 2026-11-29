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
  checkAssemblyInterference,
  computeAssemblyMassProperties,
  computeCachedPartBomMetrics,
  createSE3,
  expSO3,
  extractAssemblyBom,
  flattenAssemblyInstances,
  identityMat3,
  solveAssemblyMatesV2,
  validateAssemblyDocument,
  validateAssemblyMateConstraint,
  type AssemblyDocument,
  type AssemblyMateConstraint,
  type AssemblyNode,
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
  buildGussetPattern,
  buildWalletPatterns,
  buildWatchStrapPatterns,
  computeGrainAlignmentErrorDeg,
  createConeFrustumInput,
  getHideMaterialById,
  leatherPatternToExport2DDocument,
  nestLeatherPatterns,
  OWNER_HIDE_LIBRARY,
  OWNER_TANNERIES,
  project3DPointToFlat,
  resolveHideFlattenPreset,
  squishBackCurve,
  unrollSurface,
  validateStrainAgainstHidePreset,
  type HideDefectZone,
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
  computeDocumentBounds,
  createManufacturingSetupSheet,
  DEFAULT_CLICKER_PRESSES,
  DEFAULT_HPGL_TOOL_SLOTS,
  DEFAULT_KERF_PRESETS,
  DEFAULT_LASER_BED_MM,
  encodeUtf8,
  exportAssemblyToXcafStep,
  exportClickerDie,
  exportConfigurationsBatch,
  exportStl,
  exportThreeMf,
  exportToDxf,
  exportToHpgl,
  exportToSvg,
  findForbiddenCncCodeTokens,
  generateMultiViewHlrDrawing,
  parseHpgl,
  polygonToContour2D,
  renderSetupSheetMarkdown,
  RESIN_PRINTER_CHORD_PRESETS,
  serializeSetupSheetJson,
  sheetMetalFlatPatternToExport2D,
  validateClickerDieBatch,
  type AssemblyXcafNode,
  type ClickerPressSpec,
  type Contour2D,
  type DroHoleInput,
  type Export2DDocument,
  type Layer2D,
  type SetupSheetMachineMode,
  type ShrinkScaleConfig,
} from '@sjcad/interchange';
import {
  analyze3DToleranceStack,
  analyzeVda4955SubThresholdFeatures,
  analyzeWatchGearPairDepthing,
  buildFrictionJewelSolid,
  buildInvoluteGear3D,
  buildMainspringBarrel,
  buildWatchArbor,
  buildWatchGear3D,
  buildWatchMicroScrewSolid,
  buildWatchPlateOrBridge,
  evaluateBearingHousingHoleLimits,
  evaluateIso286Fit,
  evaluateJewelBearingFit,
  getMicroScrewEnvelope,
  toPlateScrewHoleSpec,
  validateSteadyPinPattern,
  verifyWatchGearPairMeshCycle,
  type JewelBearingSpec,
  type SubThresholdExportWarningReport,
  type WatchGearPairDepthingAnalysis,
  type WatchToothProfileMode,
} from '@sjcad/horology';
import {
  assembleCamProgram,
  backPlotAndVerifyPostOutput,
  CamValidationError,
  computeArcMoveGeometry,
  computeMaterialFeedsAndSpeeds,
  createHybridSurfaceModelFromBRep,
  createZMapSimulator,
  DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
  DEFAULT_CNC_ENVELOPE_MM,
  DEFAULT_MATERIAL_PRESETS,
  DEFAULT_WCS_G54,
  generate2DAdaptiveToolpath,
  generate2DContourToolpath,
  generate3DParallelToolpath,
  generate5AxisSwarfToolpath,
  generateTiltedWorkplane3Plus2Operation,
  HolderCollisionDetector,
  postProcessCamProgram,
  STARTER_SHOP_TOOL_LIBRARY,
  TriDexelSimulator,
  type CamFixtureKeepOutBox,
  type CamOperationResult,
  type CamProgram,
  type CamSetupSpec,
  type CamToolDefinition,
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
} from '../viewport/surface-analysis-overlay.js';
import type {
  AssemblyBomRowPayload,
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
  ClickerDieBatchRequestParams,
  ClickerDieBatchResultPayload,
  ConfigurationCsvExportPayload,
  ConfigurationCsvImportRequestParams,
  HlrPackageExportFormat,
  HlrPackageExportPayload,
  HlrPreviewPayload,
  HlrPreviewRequestParams,
  Hg2HandoffExportPayload,
  Hg2MeshCyclePayload,
  Hg2PairPayload,
  Hg2PairRequestParams,
  HorologyFitsPayload,
  HorologyFitsRequestParams,
  HorologyPartPayload,
  HorologyPartRequestParams,
  HorologyStepExportPayload,
  HorologyVda4955Summary,
  InstancedPreviewPrototypePayload,
  InstancedPreviewResultPayload,
  LeatherNestingRequestParams,
  LeatherNestingResultPayload,
  LeatherPatternRequestParams,
  LeatherPatternResultPayload,
  NurbsPreviewPreset,
  NurbsPreviewResultPayload,
  SheetMetalFlatExportPayload,
  SheetMetalPreviewPayload,
  SheetMetalPreviewRequestParams,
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
  WorkerEvaluatedParameterRow,
  WorkerMigrationErrorDetails,
  WorkerParameterErrorDetails,
  WorkerRequest,
  WorkerResponse,
  WorkerTimelineReorderErrorDetails,
  WorkerTopologyErrorDetails,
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
    const ids =
      activeHorologyPreview.kind === 'single'
        ? [activeHorologyPreview.shapeId]
        : activeHorologyPreview.shapeIds;
    for (const shapeId of ids) {
      try {
        kernel.releaseShape(shapeId);
      } catch {
        // Shape already released during kernel teardown
      }
    }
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
  if (kernel !== null) {
    try {
      kernel.releaseShape(activeSheetMetal.shapeId);
    } catch {
      // Shape already released during kernel teardown
    }
  }
  activeSheetMetal = null;
}

function disposeActiveAssembly(): void {
  if (activeAssembly === null) return;
  if (kernel !== null) {
    for (const shapeId of activeAssembly.prototypeShapes.values()) {
      try {
        kernel.releaseShape(shapeId);
      } catch {
        // Shape already released during kernel teardown
      }
    }
  }
  activeAssembly.prototypeShapes.clear();
  activeAssembly.prototypeMeshes.clear();
  activeAssembly = null;
}

function srgbToHex(color?: XcafColor3): string {
  if (color === undefined) return '#6b9be2';
  const toByte = (v: number): string =>
    Math.max(0, Math.min(255, Math.round(v * 255)))
      .toString(16)
      .padStart(2, '0');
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
  const tempShapeId = activeKernel.importStep(stepText);
  try {
    return fn({
      kernel: activeKernel,
      shapeId: tempShapeId,
      featureId: chosen.id,
      title: chosen.name,
      bbox: activeKernel.getBoundingBox(tempShapeId),
      evaluation,
    });
  } finally {
    activeKernel.releaseShape(tempShapeId);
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
  const positions = new Float32Array(mesh.positions);
  const normals = new Float32Array(mesh.normals);
  const indices = new Uint32Array(mesh.indices);
  return {
    positions,
    normals,
    indices,
    vertexCount: mesh.vertexCount,
    triangleCount: mesh.triangleCount,
    transferables: [positions.buffer, normals.buffer, indices.buffer],
  };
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
  for (const feature of evaluation.features) {
    if (feature.mesh === null) {
      continue;
    }
    const buffers: ArrayBufferLike[] = [
      feature.mesh.positions.buffer,
      feature.mesh.normals.buffer,
      feature.mesh.indices.buffer,
    ];
    if (feature.mesh.faceGroups !== undefined) {
      buffers.push(feature.mesh.faceGroups.buffer);
    }
    for (const buffer of buffers) {
      if (buffer instanceof ArrayBuffer && !seen.has(buffer)) {
        seen.add(buffer);
        transferables.push(buffer);
      }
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
  const resolvedHide = resolveHideFlattenPreset(
    hideProfile,
    params.measuredStretchOverridePct !== undefined && params.measuredStretchOverridePct !== null
      ? {
          stretchAlongBackbonePct: params.measuredStretchOverridePct,
          stretchAcrossBackbonePct: params.measuredStretchOverridePct,
          wetMoldingStretchLimitPct: params.measuredStretchOverridePct,
        }
      : undefined,
  );

  const { input, testCurve3D } = createSurfacePresetInput(params.surfacePreset);
  const mode =
    params.surfacePreset === 'dome' || params.surfacePreset === 'saddle'
      ? 'squish-lscm-arap'
      : 'auto';

  const unroll = unrollSurface(input, {
    mode,
    precisionProfile: 'leather',
    elasticityPreset: params.elasticityPreset,
    ...(params.elasticityPreset === 'custom' && params.customWeights !== undefined
      ? { customWeights: params.customWeights }
      : {}),
  });

  const hideCheck = validateStrainAgainstHidePreset(unroll.strain, resolvedHide);

  // Run SquishBack round-trip telemetry: 3D curve -> project3DPointToFlat -> squishBackCurve -> 3D error
  const projected2D: Vec2[] = testCurve3D.map(
    (pt) => project3DPointToFlat(unroll.correspondence, pt).point2D,
  );
  const squishBackRes = squishBackCurve(unroll.correspondence, projected2D, {
    clampToNearestBoundary: true,
    boundaryToleranceMm: 0.05,
  });

  let maxRoundTripErrorMm = 0;
  for (let i = 0; i < testCurve3D.length; i += 1) {
    const orig = testCurve3D[i]!;
    // Find closest reconstructed point on the SquishBack curve for honest round-trip error
    let bestDist = Number.POSITIVE_INFINITY;
    for (const mapped of squishBackRes.points3D) {
      const d = Math.hypot(mapped[0] - orig[0], mapped[1] - orig[1], mapped[2] - orig[2]);
      if (d < bestDist) {
        bestDist = d;
      }
    }
    if (bestDist > maxRoundTripErrorMm) {
      maxRoundTripErrorMm = bestDist;
    }
  }

  const exportDoc = unrollResultToExport2DDocument(unroll, projected2D);
  cachedActive2DDocument = exportDoc;
  cachedActive2DSourceLabel = `Unroll: ${params.surfacePreset} (${params.elasticityPreset})`;

  const svgExport = exportToSvg(exportDoc, {
    palette: 'lightburn-default',
    marginMm: 4,
    strokeWidthMm: 0.6,
    includeConstruction: true,
  });

  const vertices3D = new Float32Array(unroll.correspondence.vertices3D);
  const triangles = new Uint32Array(unroll.correspondence.triangles);
  const perTriangleArealStrain = new Float32Array(unroll.strain.perTriangleArealStrain);
  const perTriangleMaxStretch = new Float32Array(unroll.strain.perTriangleMaxStretch);
  const perTriangleMinStretch = new Float32Array(unroll.strain.perTriangleMinStretch);
  const squishBackCurve3D = new Float32Array(squishBackRes.points3D.length * 3);
  for (let i = 0; i < squishBackRes.points3D.length; i += 1) {
    const pt = squishBackRes.points3D[i]!;
    squishBackCurve3D[i * 3] = pt[0];
    squishBackCurve3D[i * 3 + 1] = pt[1];
    squishBackCurve3D[i * 3 + 2] = pt[2];
  }

  const durationMs = performance.now() - startMs;
  const payload: UnrollSquishResultPayload = {
    patternId: unroll.patternId,
    surfacePreset: params.surfacePreset,
    elasticityPreset: params.elasticityPreset,
    developabilityClass: unroll.strain.developabilityClass,
    algorithmUsed: unroll.strain.algorithmUsed,
    area3DMm2: unroll.strain.area3DMm2,
    area2DMm2: unroll.strain.area2DMm2,
    areaDeltaPct: unroll.strain.areaDeltaPct,
    maxBoundaryEdgeErrorMm: unroll.strain.maxBoundaryEdgeErrorMm,
    maxArealStrainPct: unroll.strain.maxArealStrainPct,
    maxLinearStretchPct: unroll.strain.maxLinearStretchPct,
    maxLinearCompressionPct: unroll.strain.maxLinearCompressionPct,
    invertedTriangleCount: unroll.strain.invertedTriangleCount,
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
      allInsideDomain: squishBackRes.allInsideDomain,
      maxBoundaryDistanceMm: squishBackRes.maxBoundaryDistanceMm,
    },
    hideValidation: {
      hideId: hideProfile.id,
      hideName: hideProfile.name,
      tannage: hideProfile.tannage,
      resolvedPreset: resolvedHide.elasticityPreset,
      hasMeasuredStretchLimits: resolvedHide.hasMeasuredStretchLimits,
      withinLimits: hideCheck.withinLimits ?? null,
      diagnostics: [...resolvedHide.diagnostics, ...hideCheck.diagnostics],
    },
    svgPreview: svgExport.content,
    warnings: unroll.warnings,
    durationMs,
  };

  const transferables: Transferable[] = [
    vertices3D.buffer,
    triangles.buffer,
    perTriangleArealStrain.buffer,
    perTriangleMaxStretch.buffer,
    perTriangleMinStretch.buffer,
    squishBackCurve3D.buffer,
  ];
  return { payload, transferables };
}

function offsetPatternsForPreview(patterns: readonly LeatherPattern2D[]): readonly LeatherPattern2D[] {
  if (patterns.length <= 1) {
    return patterns;
  }
  const shifted: LeatherPattern2D[] = [];
  let cursorY = 0;
  for (const p of patterns) {
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const [x, y] of p.cutContour) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const dx = -minX;
    const dy = cursorY - minY;
    const shiftPt = (pt: Point2D): Point2D => [pt[0] + dx, pt[1] + dy];
    shifted.push({
      ...p,
      netContour: p.netContour.map(shiftPt),
      cutContour: p.cutContour.map(shiftPt),
      cutHoles: p.cutHoles.map((hole) => hole.map(shiftPt)),
      stitchLines: p.stitchLines.map((sl) => ({
        ...sl,
        stitchLine: {
          ...sl.stitchLine,
          holes: sl.stitchLine.holes.map((h) => ({
            ...h,
            position: shiftPt(h.position),
            contour2D: h.contour2D.map(shiftPt),
          })),
        },
      })),
      skivingZones: p.skivingZones.map((z) => ({
        ...z,
        zonePolygons: z.zonePolygons?.map((poly) => poly.map(shiftPt)),
      })),
      hardwareMarkers: p.hardwareMarkers.map((hw) => ({
        ...hw,
        position: shiftPt(hw.position),
        cutContours: hw.cutContours?.map((c) => c.map(shiftPt)),
        clearanceContours: hw.clearanceContours?.map((c) => c.map(shiftPt)),
      })),
      alignmentNotches: p.alignmentNotches.map((n) => ({
        ...n,
        position: shiftPt(n.position),
      })),
      foldCreases: p.foldCreases?.map((fc) => ({
        ...fc,
        start: shiftPt(fc.start),
        end: shiftPt(fc.end),
      })),
    });
    cursorY += Math.max(10, maxY - minY) + 12;
  }
  return shifted;
}

function handleBuildLeatherPattern(params: LeatherPatternRequestParams): LeatherPatternResultPayload {
  const hideProfile = getHideMaterialById(params.hideId) ?? OWNER_HIDE_LIBRARY[0]!;
  let patterns: readonly LeatherPattern2D[] = [];
  let title = '';
  let tiledInfo: LeatherPatternResultPayload['tiledInfo'] = null;
  const notes: string[] = [];

  switch (params.kind) {
    case 'belt': {
      const sizeSystem = params.beltSizeSystem ?? 'US';
      const sizeValue = params.beltSizeValue ?? (sizeSystem === 'US' ? 38 : 95);
      const widthMm = params.beltWidthMm ?? 38.1;
      const stylePreset = params.beltStyle ?? 'dress';
      cachedLastBeltSpec = { sizeSystem, sizeValue, widthMm, stylePreset };
      const beltRes = buildBeltPattern({
        sizeSystem,
        sizeValue,
        widthMm,
        stylePreset,
        tipShape: 'english-point',
        holeShape: 'oval-teardrop',
      });
      const tiledRes = buildBeltTiledExport({
        sizeSystem,
        sizeValue,
        widthMm,
        stylePreset,
        tipShape: 'english-point',
        holeShape: 'oval-teardrop',
      });
      patterns = beltRes.patterns;
      title = `LG-1 Belt (${sizeSystem} ${String(sizeValue)}, ${widthMm.toFixed(1)} mm ${stylePreset})`;
      tiledInfo = {
        tileCount: tiledRes.tiled.tiles.length,
        bedWidthMm: DEFAULT_LASER_BED_MM.widthMm,
        bedHeightMm: DEFAULT_LASER_BED_MM.heightMm,
        registrationMarkCount: tiledRes.tiled.tiles.reduce(
          (acc, t) => acc + t.registrationPointsGlobalMm.length,
          0,
        ),
      };
      notes.push(
        `Cut length L = ${beltRes.cutLengthMmL.toFixed(1)} mm (${String(beltRes.holeCount)} holes @ ${beltRes.holePitchMm.toFixed(2)} mm pitch)`,
      );
      break;
    }
    case 'wallet': {
      const style = params.walletStyle ?? 'bifold-turned';
      const walletRes = buildWalletPatterns({ style });
      patterns = walletRes.panels;
      title = `LG-2 Wallet (${style})`;
      notes.push(
        `${String(walletRes.panels.length)} panels · Mating stitch sync: ${walletRes.allMatingStitchCountsMatched ? '1:1 MATCHED' : 'MISMATCH'}`,
      );
      break;
    }
    case 'watch-strap': {
      const style = params.watchStrapStyle ?? 'dress-standard';
      const strapRes = buildWatchStrapPatterns({ style });
      patterns = strapRes.patterns;
      title = `LG-5 Watch Strap (${style})`;
      notes.push(
        `Lug/Buckle taper ${String(strapRes.lugWidthMm)}/${String(strapRes.buckleWidthMm)} mm · ${String(strapRes.holePositionsFromLugFoldMm.length)} sizing holes`,
      );
      break;
    }
    case 'gusset': {
      const constructionKind = params.gussetKind ?? 'exterior-flush';
      const depthMm = params.gussetDepthMm ?? 110;
      const gussetRes = buildGussetPattern({
        constructionKind,
        depthMm,
        leatherThicknessMm: 2.0,
        seamAllowanceMm: 4.0,
        parentPoints: [
          [0, 140],
          [0, 20],
          [20, 0],
          [180, 0],
          [200, 20],
          [200, 140],
        ],
        syncStitchSpec: {
          pitch: { kind: 'pricking-iron', pitchMm: 3.85 },
          edgeMarginMm: 3.5,
          holeStyle: 'french-slant',
        },
      });
      patterns = [gussetRes.pattern];
      title = `LG-3 Gusset (${constructionKind}, depth ${String(depthMm)} mm)`;
      notes.push(
        `Length ${gussetRes.gussetLengthMm.toFixed(2)} mm · Perimeter mismatch ${gussetRes.perimeterMismatchMm.toFixed(4)} mm`,
      );
      break;
    }
  }

  cachedStudioPatterns = patterns;
  const previewPatterns = offsetPatternsForPreview(patterns);
  const exportDoc = leatherPatternToExport2DDocument(previewPatterns, {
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
  const boundsWidthMm = Math.max(0, exportDoc.bounds.max[0] - exportDoc.bounds.min[0]);
  const boundsHeightMm = Math.max(0, exportDoc.bounds.max[1] - exportDoc.bounds.min[1]);
  const strokeWidthMm = Math.max(0.4, Math.min(2.2, Math.max(boundsWidthMm, boundsHeightMm) * 0.0022));

  const svgExport = exportToSvg(exportDoc, {
    palette: 'lightburn-default',
    marginMm: 6,
    strokeWidthMm,
    includeConstruction: true,
  });

  return {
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
    svgPreview: svgExport.content,
    notes,
  };
}

function buildNestingPreviewSvg(
  sheet: NestingSheetSpec,
  nesting: NestingResult,
): string {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const [x, y] of sheet.boundaryPolygon) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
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
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const [x, y] of p.cutContour) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const w = maxX - minX;
    const h = maxY - minY;
    if (w + 60 > sheetW) sheetW = Math.ceil((w + 80) / 50) * 50;
    if (h + 60 > sheetH) sheetH = Math.ceil((h + 80) / 50) * 50;
  }

  // Natural irregular hide silhouette polygon inside [0..sheetW] x [0..sheetH]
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
        {
          id: 'scar-brand-1',
          label: 'Shoulder Brand Scar',
          polygon: [
            [sheetW * 0.62, sheetH * 0.16],
            [sheetW * 0.72, sheetH * 0.16],
            [sheetW * 0.74, sheetH * 0.28],
            [sheetW * 0.60, sheetH * 0.27],
          ],
        },
        {
          id: 'scar-nick-2',
          label: 'Belly Defect Zone',
          polygon: [
            [sheetW * 0.22, sheetH * 0.74],
            [sheetW * 0.34, sheetH * 0.73],
            [sheetW * 0.33, sheetH * 0.85],
            [sheetW * 0.21, sheetH * 0.84],
          ],
        },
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

  const qty = Math.max(1, Math.min(4, Math.floor(params.quantityMultiplier)));
  const nestInputs: NestablePartInput[] = cachedStudioPatterns.map((pattern) => ({
    patternId: pattern.id,
    pattern,
    quantity: qty,
    grainLock: params.grainLock,
    angleStepDeg: 15,
    allowMirror: false,
  }));

  const nesting = nestLeatherPatterns(sheet, nestInputs);
  let maxGrainErrorDeg = 0;
  for (const pl of nesting.placements) {
    const err = computeGrainAlignmentErrorDeg(
      pl.effectiveGrainAngleRad,
      sheet.hideGrainAngleRad,
      params.grainLock,
    );
    if (err > maxGrainErrorDeg) {
      maxGrainErrorDeg = err;
    }
  }

  // Update cachedActive2DDocument so Tier-1 Export can immediately export the nested sheet!
  const cutContours: Contour2D[] = nesting.placements
    .filter((pl) => pl.sheetIndex === 0)
    .map((pl, idx) =>
      polygonToContour2D(
        `${pl.patternId}-nest-${String(idx)}`,
        pl.placedCutContour,
        'outer',
        0,
      ),
    );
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
    sheetsUsed: nesting.sheetsUsed,
    utilizationPct: nesting.materialUtilization * 100,
    bboxUtilizationPct: nesting.boundingBoxUtilization * 100,
    maxGrainErrorDeg,
    verifiedNonOverlapping: nesting.verifiedNonOverlapping,
    verifiedWithinUsableBounds: nesting.verifiedWithinUsableBounds,
    scarZoneCount: defectZones.length,
    elapsedMs: nesting.elapsedMs,
    svgPreview: buildNestingPreviewSvg(sheet, nesting),
    warnings: nesting.warnings,
  };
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
  const baseName = doc.name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'sjcad-pattern';

  switch (params.format) {
    case 'svg': {
      const kerfPreset = DEFAULT_KERF_PRESETS.find((k) => k.id === params.kerfPresetId);
      const kerfWidthMm = kerfPreset?.kerfWidthMm ?? 0;
      const svgRes = exportToSvg(doc, {
        palette: params.svgPalette ?? 'lightburn-default',
        ...(kerfWidthMm > 0
          ? { kerf: { kerfWidthMm, joinMode: 'round' as const } }
          : {}),
      });
      return {
        format: 'svg',
        filename: `${baseName}.svg`,
        mimeType: svgRes.mimeType,
        payloadText: svgRes.content,
        bytes: svgRes.content.length,
        sourceLabel: label,
        contourCount: svgRes.stats.contourCount,
        warnings: svgRes.diagnostics.map((d) => `${d.code}: ${d.message}`),
      };
    }

    case 'dxf': {
      const version = params.dxfVersion ?? 'AC1015';
      const kerfPreset = DEFAULT_KERF_PRESETS.find((k) => k.id === params.kerfPresetId);
      const kerfWidthMm = kerfPreset?.kerfWidthMm ?? 0;
      const dxfRes = exportToDxf(doc, {
        version,
        ...(kerfWidthMm > 0
          ? { kerf: { kerfWidthMm, joinMode: 'round' as const } }
          : {}),
      });
      const audit = auditDxf(dxfRes.content);
      return {
        format: 'dxf',
        filename: `${baseName}-${version.toLowerCase()}.dxf`,
        mimeType: dxfRes.mimeType,
        payloadText: dxfRes.content,
        bytes: dxfRes.content.length,
        sourceLabel: label,
        contourCount: dxfRes.stats.contourCount,
        dxfAudit: audit,
        warnings: dxfRes.diagnostics.map((d) => `${d.code}: ${d.message}`),
      };
    }

    case 'clicker-die': {
      // Strictly Zero-Fabrication: only pass tonnageFactorTonsPerInch when caller explicitly supplied a positive number
      const hasFactor =
        params.tonnageFactorTonsPerInch !== undefined &&
        params.tonnageFactorTonsPerInch !== null &&
        Number.isFinite(params.tonnageFactorTonsPerInch) &&
        params.tonnageFactorTonsPerInch > 0;
      const dieRes = exportClickerDie(doc, {
        dxfVersion: params.dxfVersion ?? 'AC1009',
        presses: DEFAULT_CLICKER_PRESSES,
        ...(hasFactor ? { tonnageFactorTonsPerInch: params.tonnageFactorTonsPerInch! } : {}),
      });
      const dxfPayload = dieRes.dxf?.content ?? '';
      return {
        format: 'clicker-die',
        filename: `${baseName}-clicker-die.dxf`,
        mimeType: 'application/dxf',
        payloadText: dxfPayload,
        bytes: dxfPayload.length,
        sourceLabel: label,
        contourCount: dieRes.report.closedContourCount,
        clickerDieReport: dieRes.report,
        warnings: dieRes.diagnostics.map((d) => `${d.code}: ${d.message}`),
      };
    }

    case 'tiled-belt': {
      const tiledBelt = buildBeltTiledExport({
        sizeSystem: cachedLastBeltSpec.sizeSystem,
        sizeValue: cachedLastBeltSpec.sizeValue,
        widthMm: cachedLastBeltSpec.widthMm,
        stylePreset: cachedLastBeltSpec.stylePreset,
        tipShape: 'english-point',
        holeShape: 'oval-teardrop',
      });
      const firstTile = tiledBelt.tiled.tiles[0];
      const svgFirst =
        firstTile !== undefined
          ? exportToSvg(firstTile.tileDocument, { palette: params.svgPalette ?? 'lightburn-default' })
          : exportToSvg(tiledBelt.document, { palette: params.svgPalette ?? 'lightburn-default' });
      const regMarks = tiledBelt.tiled.tiles.reduce(
        (acc, t) => acc + t.registrationPointsGlobalMm.length,
        0,
      );
      return {
        format: 'tiled-belt',
        filename: `belt-tiled-${String(tiledBelt.tiled.tiles.length)}tiles-tile1.svg`,
        mimeType: 'image/svg+xml',
        payloadText: svgFirst.content,
        bytes: svgFirst.content.length,
        sourceLabel: `Tiled Belt (${cachedLastBeltSpec.sizeSystem} ${String(cachedLastBeltSpec.sizeValue)}, ${String(cachedLastBeltSpec.widthMm)} mm)`,
        contourCount: svgFirst.stats.contourCount,
        tiledSummary: {
          tileCount: tiledBelt.tiled.tiles.length,
          bedWidthMm: DEFAULT_LASER_BED_MM.widthMm,
          bedHeightMm: DEFAULT_LASER_BED_MM.heightMm,
          registrationMarkCount: regMarks,
        },
        warnings: tiledBelt.tiled.diagnostics.map((d) => `${d.code}: ${d.message}`),
      };
    }

    case 'hpgl': {
      const knifeMode = params.hpglKnifeMode ?? 'drag';
      const bladeOffsetMm =
        params.hpglBladeOffsetMm !== undefined &&
        Number.isFinite(params.hpglBladeOffsetMm) &&
        params.hpglBladeOffsetMm > 0
          ? params.hpglBladeOffsetMm
          : 0.5;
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
      const warningCodes = Array.from(new Set(hpglRes.diagnostics.map((d) => d.code)));
      return {
        format: 'hpgl',
        filename: `${baseName}-${knifeMode}.plt`,
        mimeType: hpglRes.mimeType,
        payloadText: hpglRes.content,
        bytes: hpglRes.content.length,
        sourceLabel: label,
        contourCount: hpglRes.stats.contourCount,
        hpglSummary: {
          unitsPerMm: 40,
          penCount: parsed.penNumbersUsed.length,
          strokeCount: parsed.strokes.length,
          backPlotErrors: parsed.errors.length,
          warningCodes,
        },
        warnings: hpglRes.diagnostics.map((d) => `${d.code}: ${d.message}`),
      };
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

  const hasBed =
    params.pressBedWidthMm !== undefined &&
    params.pressBedWidthMm !== null &&
    params.pressBedHeightMm !== undefined &&
    params.pressBedHeightMm !== null &&
    Number.isFinite(params.pressBedWidthMm) &&
    params.pressBedWidthMm > 0 &&
    Number.isFinite(params.pressBedHeightMm) &&
    params.pressBedHeightMm > 0;

  const presses: readonly ClickerPressSpec[] = hasBed
    ? DEFAULT_CLICKER_PRESSES.map((press) => ({
        ...press,
        bedWidthMm: params.pressBedWidthMm!,
        bedHeightMm: params.pressBedHeightMm!,
      }))
    : DEFAULT_CLICKER_PRESSES;

  const hasFactor =
    params.tonnageFactorTonsPerInch !== undefined &&
    params.tonnageFactorTonsPerInch !== null &&
    Number.isFinite(params.tonnageFactorTonsPerInch) &&
    params.tonnageFactorTonsPerInch > 0;

  const report = validateClickerDieBatch(docs, {
    presses,
    ...(hasFactor ? { tonnageFactorTonsPerInch: params.tonnageFactorTonsPerInch! } : {}),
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
  try {
    if (preset === 'ruled') {
      const cA = interpolateNurbsCurve3D([
        [0, 0, 48],
        [15, 6, 54],
        [32, 0, 50],
      ]);
      const cB = interpolateNurbsCurve3D([
        [0, 28, 52],
        [15, 22, 62],
        [32, 28, 56],
      ]);
      const eA = k.createNurbsEdgeShape(cA);
      const eB = k.createNurbsEdgeShape(cB);
      const wA = k.createWireFromEdgesShape([eA]);
      const wB = k.createWireFromEdgesShape([eB]);
      temps.push(eA, eB, wA, wB);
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
      const sectionIds = sections.map((pts) => {
        const edgeId = k.createNurbsEdgeShape(interpolateNurbsCurve3D(pts));
        const wireId = k.createWireFromEdgesShape([edgeId]);
        temps.push(edgeId, wireId);
        return wireId;
      });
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
    for (const id of temps) {
      if (id !== resultId) {
        k.releaseShape(id);
      }
    }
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
    const mesh = k.tessellateWithFaces(shapeId, {
      linearDeflection: 0.15,
      angularDeflection: 0.2,
    });
    const { positions, normals, indices } = packTessellatedMeshPayload(mesh);

    switch (params.mode) {
      case 'zebra': {
        const stripeCount = Math.max(2, params.stripeCount ?? 12);
        const stripeAxis: Vec3 = params.stripeAxis ?? [0, 1, 0];
        const zebra = computeZebraAnalysisOnMesh(mesh, {
          viewDirection: [0.577, -0.577, 0.577],
          stripeAxis,
          stripeCount,
        });
        const colors = new Float32Array(mesh.vertexCount * 3);
        for (let i = 0; i < mesh.vertexCount; i += 1) {
          const [r, g, b] = zebraIntensityToRgb(zebra.stripeValues[i] ?? 0);
          colors[i * 3] = r;
          colors[i * 3 + 1] = g;
          colors[i * 3 + 2] = b;
        }
        return {
          payload: {
            mode: 'zebra',
            sourceLabel,
            sampleCount: zebra.sampleCount,
            summary: `Zebra (${sourceLabel}): ${String(stripeCount)} stripes across ${String(zebra.sampleCount)} vertices`,
            positions,
            normals,
            indices,
            colors,
            boundingBox: bbox,
          },
          transferables: [positions.buffer, normals.buffer, indices.buffer, colors.buffer],
        };
      }

      case 'curvature': {
        const channel = params.curvatureChannel ?? 'gaussian';
        const curv =
          nurbsSpec !== undefined
            ? computeNurbsCurvatureMap(nurbsSpec, { uSamples: 13, vSamples: 13 })
            : computeCurvatureMap(k, shapeId, { faceIndex: 0, uSamples: 11, vSamples: 11 });
        const pickScalar = (s: (typeof curv.samples)[number]): number =>
          channel === 'gaussian'
            ? s.gaussianCurvature
            : channel === 'mean'
              ? s.meanCurvature
              : channel === 'kMin'
                ? s.minCurvature
                : s.maxCurvature;

        let minVal = Number.POSITIVE_INFINITY;
        let maxVal = Number.NEGATIVE_INFINITY;
        for (const s of curv.samples) {
          const v = pickScalar(s);
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        }
        const maxAbs = Math.max(Math.abs(minVal), Math.abs(maxVal), 1e-4);

        const samplePoints = new Float32Array(curv.samples.length * 3);
        const samplePointColors = new Float32Array(curv.samples.length * 3);
        for (let i = 0; i < curv.samples.length; i += 1) {
          const s = curv.samples[i]!;
          samplePoints[i * 3] = s.point[0];
          samplePoints[i * 3 + 1] = s.point[1];
          samplePoints[i * 3 + 2] = s.point[2];
          const [r, g, b] = divergingScalarToRgb(pickScalar(s), maxAbs);
          samplePointColors[i * 3] = r;
          samplePointColors[i * 3 + 1] = g;
          samplePointColors[i * 3 + 2] = b;
        }

        // Nearest-sample vertex coloring on the tessellated mesh for continuous surface shading
        const colors = new Float32Array(mesh.vertexCount * 3);
        for (let vi = 0; vi < mesh.vertexCount; vi += 1) {
          const px = positions[vi * 3]!;
          const py = positions[vi * 3 + 1]!;
          const pz = positions[vi * 3 + 2]!;
          let bestIdx = 0;
          let bestD2 = Number.POSITIVE_INFINITY;
          for (let si = 0; si < curv.samples.length; si += 1) {
            const sp = curv.samples[si]!.point;
            const dx = px - sp[0];
            const dy = py - sp[1];
            const dz = pz - sp[2];
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < bestD2) {
              bestD2 = d2;
              bestIdx = si;
            }
          }
          colors[vi * 3] = samplePointColors[bestIdx * 3]!;
          colors[vi * 3 + 1] = samplePointColors[bestIdx * 3 + 1]!;
          colors[vi * 3 + 2] = samplePointColors[bestIdx * 3 + 2]!;
        }

        return {
          payload: {
            mode: 'curvature',
            sourceLabel,
            sampleCount: curv.sampleCount,
            summary: `Curvature ${channel} (${sourceLabel}): [${minVal.toFixed(5)}, ${maxVal.toFixed(5)}] (${String(curv.sampleCount)} pts)`,
            positions,
            normals,
            indices,
            colors,
            samplePoints,
            samplePointColors,
            boundingBox: bbox,
          },
          transferables: [
            positions.buffer,
            normals.buffer,
            indices.buffer,
            colors.buffer,
            samplePoints.buffer,
            samplePointColors.buffer,
          ],
        };
      }

      case 'comb': {
        const scale = Math.max(1, params.combScale ?? 24);
        const edges = k.getEdgeDescriptors(shapeId);
        if (edges.length === 0) {
          throw new Error('Selected shape has no edges for 3D curvature comb analysis.');
        }
        // Pick the longest curved (or longest overall) boundary edge for crisp comb visualization
        const bestEdge =
          [...edges]
            .filter((e) => !e.isSeam)
            .sort((a, b) => {
              const aCurve = a.curveKind !== 'line' ? 1 : 0;
              const bCurve = b.curveKind !== 'line' ? 1 : 0;
              if (aCurve !== bCurve) return bCurve - aCurve;
              return b.length - a.length;
            })[0] ?? edges[0]!;

        const comb = computeEdgeCurvatureComb(k, shapeId, bestEdge.edgeIndex, {
          sampleCount: 36,
          scale,
        });
        const combQuillSegments = new Float32Array(comb.samples.length * 6);
        const combEnvelopePoints = new Float32Array(comb.samples.length * 3);
        for (let i = 0; i < comb.samples.length; i += 1) {
          const s = comb.samples[i]!;
          combQuillSegments[i * 6] = s.point[0];
          combQuillSegments[i * 6 + 1] = s.point[1];
          combQuillSegments[i * 6 + 2] = s.point[2];
          combQuillSegments[i * 6 + 3] = s.combTip[0];
          combQuillSegments[i * 6 + 4] = s.combTip[1];
          combQuillSegments[i * 6 + 5] = s.combTip[2];
          combEnvelopePoints[i * 3] = s.combTip[0];
          combEnvelopePoints[i * 3 + 1] = s.combTip[1];
          combEnvelopePoints[i * 3 + 2] = s.combTip[2];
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
        const draft = computeDraftAngleMap(k, shapeId, {
          pullDirection,
          minDraftAngleRad,
          samplesPerAxis: 4,
        });

        const faceClassByIndex = new Map(
          draft.faceSummaries.map((f) => [f.faceIndex, f.classification]),
        );

        // Color every triangle/vertex directly by its B-Rep face draft classification (or normal fallback)
        const colors = new Float32Array(mesh.vertexCount * 3);
        const lenPull = Math.hypot(pullDirection[0], pullDirection[1], pullDirection[2]) || 1;
        const px = pullDirection[0] / lenPull;
        const py = pullDirection[1] / lenPull;
        const pz = pullDirection[2] / lenPull;

        if (mesh.faceGroups.length >= 3) {
          for (let g = 0; g + 2 < mesh.faceGroups.length; g += 3) {
            const triStart = mesh.faceGroups[g]!;
            const triCount = mesh.faceGroups[g + 1]!;
            const fIdx = mesh.faceGroups[g + 2]!;
            const cls = faceClassByIndex.get(fIdx) ?? 'neutral';
            const [r, gCol, b] = draftZoneToRgb(cls);
            for (let t = triStart; t < triStart + triCount; t += 1) {
              for (let kIdx = 0; kIdx < 3; kIdx += 1) {
                const vi = indices[t * 3 + kIdx]!;
                colors[vi * 3] = r;
                colors[vi * 3 + 1] = gCol;
                colors[vi * 3 + 2] = b;
              }
            }
          }
        } else {
          for (let vi = 0; vi < mesh.vertexCount; vi += 1) {
            const nx = normals[vi * 3]!;
            const ny = normals[vi * 3 + 1]!;
            const nz = normals[vi * 3 + 2]!;
            const dot = Math.max(-1, Math.min(1, nx * px + ny * py + nz * pz));
            const ang = Math.asin(dot);
            const cls =
              ang < -1e-4 ? 'undercut' : ang >= minDraftAngleRad - 1e-4 ? 'positive' : 'neutral';
            const [r, g, b] = draftZoneToRgb(cls);
            colors[vi * 3] = r;
            colors[vi * 3 + 1] = g;
            colors[vi * 3 + 2] = b;
          }
        }

        const undercutPoints = new Float32Array(draft.undercutSampleIndices.length * 3);
        for (let i = 0; i < draft.undercutSampleIndices.length; i += 1) {
          const sample = draft.samples[draft.undercutSampleIndices[i]!]!;
          undercutPoints[i * 3] = sample.point[0];
          undercutPoints[i * 3 + 1] = sample.point[1];
          undercutPoints[i * 3 + 2] = sample.point[2];
        }

        const worstUndercutDeg =
          draft.worstUndercutAngleRad !== null
            ? (draft.worstUndercutAngleRad * 180) / Math.PI
            : null;
        return {
          payload: {
            mode: 'draft',
            sourceLabel,
            sampleCount: draft.sampleCount,
            summary: `OR-03 Draft (${sourceLabel}, min ${minDraftAngleDeg.toFixed(1)}°): ${String(draft.positiveCount)} pos · ${String(draft.neutralCount)} neutral · ${String(draft.undercutCount)} undercut (${String(draft.undercutFaceIndices.length)} faces)${worstUndercutDeg !== null ? ` · worst ${worstUndercutDeg.toFixed(1)}°` : ''}`,
            positions,
            normals,
            indices,
            colors,
            pullDirection: draft.pullDirection,
            undercutPoints,
            boundingBox: bbox,
            draftStats: {
              positiveCount: draft.positiveCount,
              neutralCount: draft.neutralCount,
              undercutCount: draft.undercutCount,
              undercutFaceCount: draft.undercutFaceIndices.length,
              hasUndercut: draft.hasUndercut,
              worstUndercutDeg,
            },
          },
          transferables: [
            positions.buffer,
            normals.buffer,
            indices.buffer,
            colors.buffer,
            undercutPoints.buffer,
          ],
        };
      }

      case 'deviation': {
        // Measure surface-to-surface deviation against a translated/offset reference surface (`+1.5 mm` Z)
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
        const maxAbs = Math.max(Math.abs(dev.signedMinMm), Math.abs(dev.signedMaxMm), dev.maxMm, 1e-4);
        const samplePoints = new Float32Array(dev.samples.length * 3);
        const samplePointColors = new Float32Array(dev.samples.length * 3);
        for (let i = 0; i < dev.samples.length; i += 1) {
          const s = dev.samples[i]!;
          samplePoints[i * 3] = s.sourcePoint[0];
          samplePoints[i * 3 + 1] = s.sourcePoint[1];
          samplePoints[i * 3 + 2] = s.sourcePoint[2];
          const [r, g, b] = divergingScalarToRgb(s.signedDistanceMm, maxAbs);
          samplePointColors[i * 3] = r;
          samplePointColors[i * 3 + 1] = g;
          samplePointColors[i * 3 + 2] = b;
        }
        const colors = new Float32Array(mesh.vertexCount * 3);
        for (let vi = 0; vi < mesh.vertexCount; vi += 1) {
          const [r, g, b] = divergingScalarToRgb(dev.meanMm, maxAbs);
          colors[vi * 3] = r;
          colors[vi * 3 + 1] = g;
          colors[vi * 3 + 2] = b;
        }
        return {
          payload: {
            mode: 'deviation',
            sourceLabel,
            sampleCount: dev.sampleCount,
            summary: `Deviation (${sourceLabel}): min ${dev.minMm.toFixed(3)} · max ${dev.maxMm.toFixed(3)} · RMS ${dev.rmsMm.toFixed(3)} mm (${String(dev.sampleCount)} pts)`,
            positions,
            normals,
            indices,
            colors,
            samplePoints,
            samplePointColors,
            boundingBox: bbox,
            deviationStats: {
              minMm: dev.minMm,
              maxMm: dev.maxMm,
              meanMm: dev.meanMm,
              rmsMm: dev.rmsMm,
            },
          },
          transferables: [
            positions.buffer,
            normals.buffer,
            indices.buffer,
            colors.buffer,
            samplePoints.buffer,
            samplePointColors.buffer,
          ],
        };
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
  const totalInstances = Math.max(5, Math.min(500, Math.floor(totalInstancesRequested)));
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
      const packed = packTessellatedMeshPayload(
        k.tessellate(shapeId, {
          linearDeflection: 0.12,
          angularDeflection: 0.22,
        }),
      );
      transferables.push(...packed.transferables);

      const count = pi === protoSpecs.length - 1 ? totalInstances - globalIdx : perProto;
      const instances: {
        readonly instanceId: string;
        readonly matrix3x4: AffineMatrix3x4;
      }[] = [];

      for (let i = 0; i < count; i += 1) {
        const ix = globalIdx % nx;
        const iy = Math.floor(globalIdx / nx) % ny;
        const iz = Math.floor(globalIdx / (nx * ny));
        const tx = (ix - (nx - 1) * 0.5) * spacing;
        const ty = (iy - (ny - 1) * 0.5) * spacing;
        const tz = (iz - 2) * spacing;
        const angle = (ix * 0.17 + iy * 0.23) % (Math.PI * 2);
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        instances.push({
          instanceId: `${spec.partId}-${String(globalIdx)}`,
          matrix3x4: [c, -s, 0, tx, s, c, 0, ty, 0, 0, 1, tz],
        });
        globalIdx += 1;
      }

      totalTriangles += packed.triangleCount * count;
      prototypes.push({
        partId: spec.partId,
        mesh: {
          positions: packed.positions,
          normals: packed.normals,
          indices: packed.indices,
          vertexCount: packed.vertexCount,
          triangleCount: packed.triangleCount,
        },
        defaultColorHex: spec.colorHex,
        instances,
      });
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
  const matAl = { id: 'al-6061', name: '6061-T6 Aluminum', densityGPerCm3: 2.7, colorSrgb: [0.42, 0.61, 0.89] as XcafColor3 };
  const matBrass = { id: 'c360-brass', name: 'C36000 Brass', densityGPerCm3: 8.49, colorSrgb: [0.92, 0.69, 0.24] as XcafColor3 };
  const matSteel = { id: 'ss-304', name: '304 Stainless', densityGPerCm3: 8.0, colorSrgb: [0.68, 0.75, 0.82] as XcafColor3 };
  const matPom = { id: 'pom-delrin', name: 'Delrin POM', densityGPerCm3: 1.41, colorSrgb: [0.22, 0.78, 0.58] as XcafColor3 };

  const shapes = new Map<string, ShapeId>();
  const ci = (
    id: string,
    name: string,
    targetKind: 'part' | 'subassembly',
    targetId: string,
    tx: number,
    ty: number,
    tz: number,
    rz = 0,
    grounded = false,
  ): ComponentInstance => ({
    id,
    name,
    targetKind,
    targetId,
    transform:
      rz === 0
        ? createSE3(identityMat3(), [tx, ty, tz])
        : createSE3(expSO3([0, 0, rz]), [tx, ty, tz]),
    grounded,
    suppressed: false,
    visible: true,
  });

  if (presetId === 'gearbox-subassembly') {
    const parts: Record<string, PartDefinition> = {
      'gb-base': { id: 'gb-base', name: 'Gearbox Housing Base', partNumber: 'GB-100', material: matAl },
      'gb-pinion': { id: 'gb-pinion', name: 'Input Pinion Gear', partNumber: 'GB-201', material: matBrass },
      'gb-wheel': { id: 'gb-wheel', name: 'Output Spur Gear', partNumber: 'GB-202', material: matSteel },
      'gb-bearing': { id: 'gb-bearing', name: '608 Bearing Ring', partNumber: 'ISO-608', material: matPom },
    };
    shapes.set('gb-base', k.createBox({ width: 84, depth: 52, height: 10, origin: [-42, -26, 0] }));
    shapes.set('gb-pinion', k.createCylinder({ radius: 11, height: 18, origin: [0, 0, 0] }));
    shapes.set('gb-wheel', k.createCylinder({ radius: 22, height: 16, origin: [0, 0, 0] }));
    shapes.set('gb-bearing', k.createTorus({ majorRadius: 9, minorRadius: 3, origin: [0, 0, 0] }));

    const doc: AssemblyDocument = {
      id: 'asm-gearbox-demo',
      name: 'Two-Stage Gearbox Subassembly',
      precisionProfile: 'machining',
      rootAssemblyId: 'asm-root',
      parts,
      assemblies: {
        'asm-root': {
          id: 'asm-root',
          name: 'Gearbox Assembly',
          children: [
            ci('sub-housing', 'Housing Subassembly', 'subassembly', 'asm-housing', 0, 0, 0, 0, true),
            ci('sub-geartrain', 'Gear Train Subassembly', 'subassembly', 'asm-geartrain', 0, 0, 10),
          ],
        },
        'asm-housing': {
          id: 'asm-housing',
          name: 'Housing Subassembly',
          children: [ci('base-1', 'Base Plate', 'part', 'gb-base', 0, 0, 0, 0, true)],
        },
        'asm-geartrain': {
          id: 'asm-geartrain',
          name: 'Gear Train Subassembly',
          children: [
            ci('sub-input', 'Input Shaft Unit', 'subassembly', 'asm-input', -18, 0, 0),
            ci('wheel-1', 'Output Gear', 'part', 'gb-wheel', 15, 0, 0),
            ci('brg-out', 'Output Bearing', 'part', 'gb-bearing', 15, 0, 19),
          ],
        },
        'asm-input': {
          id: 'asm-input',
          name: 'Input Shaft Unit',
          children: [
            ci('pinion-1', 'Input Pinion', 'part', 'gb-pinion', 0, 0, 0),
            ci('brg-in', 'Input Bearing', 'part', 'gb-bearing', 0, 0, 21),
          ],
        },
      },
    };
    validateAssemblyDocument(doc);
    return { doc, prototypeShapes: shapes };
  }

  // Default: 3-level Voron-class mechanical subassembly fixture
  const parts: Record<string, PartDefinition> = {
    'rail-2020': { id: 'rail-2020', name: '2020 Extrusion Rail', partNumber: 'VR-2020', material: matAl },
    'corner-cube': { id: 'corner-cube', name: 'Corner Bracket', partNumber: 'VR-BRK-01', material: matSteel },
    'idler-pulley': { id: 'idler-pulley', name: 'GT2 Idler Pulley', partNumber: 'VR-IDL-20', material: matBrass },
    'carriage-blk': { id: 'carriage-blk', name: 'X-Carriage Block', partNumber: 'VR-CAR-01', material: matPom },
    'shcs-m5': { id: 'shcs-m5', name: 'M5 Socket Cap Screw', partNumber: 'ISO-4762-M5', material: matSteel },
  };
  shapes.set('rail-2020', k.createBox({ width: 96, depth: 12, height: 12, origin: [-48, -6, -6] }));
  shapes.set('corner-cube', k.createBox({ width: 16, depth: 16, height: 16, origin: [-8, -8, -8] }));
  shapes.set('idler-pulley', k.createCylinder({ radius: 9, height: 10, origin: [0, 0, -5] }));
  shapes.set('carriage-blk', k.createBox({ width: 22, depth: 20, height: 18, origin: [-11, -10, -9] }));
  shapes.set('shcs-m5', k.createCylinder({ radius: 3.5, height: 10, origin: [0, 0, -5] }));

  const doc: AssemblyDocument = {
    id: 'asm-voron-3level',
    name: 'Voron 3-Level Gantry Assembly',
    precisionProfile: 'machining',
    rootAssemblyId: 'asm-root',
    parts,
    assemblies: {
      'asm-root': {
        id: 'asm-root',
        name: 'Gantry Top Assembly',
        children: [
          ci('sub-frame', 'Frame Subassembly', 'subassembly', 'asm-frame', 0, 0, 0, 0, true),
          ci('sub-motion', 'Motion Subassembly', 'subassembly', 'asm-motion', 0, 0, 18),
        ],
      },
      'asm-frame': {
        id: 'asm-frame',
        name: 'Frame Subassembly',
        children: [
          ci('rail-front', 'Front Rail', 'part', 'rail-2020', 0, -34, 0, 0, true),
          ci('rail-rear', 'Rear Rail', 'part', 'rail-2020', 0, 34, 0, 0, true),
          ci('brk-fl', 'Front-Left Bracket', 'part', 'corner-cube', -44, -34, 0),
          ci('brk-fr', 'Front-Right Bracket', 'part', 'corner-cube', 44, -34, 0),
          ci('brk-rl', 'Rear-Left Bracket', 'part', 'corner-cube', -44, 34, 0),
          ci('brk-rr', 'Rear-Right Bracket', 'part', 'corner-cube', 44, 34, 0),
        ],
      },
      'asm-motion': {
        id: 'asm-motion',
        name: 'Motion Subassembly',
        children: [
          ci('gantry-rail', 'X-Axis Rail', 'part', 'rail-2020', 0, 0, 0),
          ci('sub-drive', 'Drive & Carriage Unit', 'subassembly', 'asm-drive', 0, 0, 12),
        ],
      },
      'asm-drive': {
        id: 'asm-drive',
        name: 'Drive & Carriage Unit',
        children: [
          ci('carriage-1', 'X-Carriage', 'part', 'carriage-blk', 0, 0, 0),
          ci('idler-l', 'Left GT2 Idler', 'part', 'idler-pulley', -36, 0, 0),
          ci('idler-r', 'Right GT2 Idler', 'part', 'idler-pulley', 36, 0, 0),
          ci('bolt-1', 'Carriage Bolt L', 'part', 'shcs-m5', -7, -6, 12),
          ci('bolt-2', 'Carriage Bolt R', 'part', 'shcs-m5', 7, 6, 12),
        ],
      },
    },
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
    const packed = packTessellatedMeshPayload(cachedMesh);
    transferables.push(...packed.transferables);
    totalTriangles += packed.triangleCount * instances.length;
    const partDef = asm.doc.parts[partId];
    prototypes.push({
      partId,
      mesh: {
        positions: packed.positions,
        normals: packed.normals,
        indices: packed.indices,
        vertexCount: packed.vertexCount,
        triangleCount: packed.triangleCount,
      },
      defaultColorHex: srgbToHex(partDef?.material.colorSrgb),
      instances,
    });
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
    for (const shapeId of prototypeShapes.values()) {
      k.releaseShape(shapeId);
    }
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

function buildDefaultAssemblyMates(presetId: AssemblyPresetId): readonly AssemblyMateSummaryInput[] {
  if (presetId === 'gearbox-subassembly') {
    return [
      {
        id: 'mate-gb-revolute-in',
        kind: 'revolute',
        label: 'Revolute: Housing ↔ Input Shaft',
        bodyA: 'sub-housing',
        bodyB: 'sub-input',
        suppressed: false,
      },
      {
        id: 'mate-gb-concentric-out',
        kind: 'concentric',
        label: 'Concentric: Housing ↔ Output Gear',
        bodyA: 'sub-housing',
        bodyB: 'wheel-1',
        suppressed: false,
      },
      {
        id: 'mate-gb-coincident-out',
        kind: 'coincident',
        label: 'Coincident: Housing Top ↔ Output Gear Base',
        bodyA: 'sub-housing',
        bodyB: 'wheel-1',
        suppressed: false,
      },
      {
        id: 'mate-gb-concentric-brg',
        kind: 'concentric',
        label: 'Concentric: Output Gear ↔ Output Bearing',
        bodyA: 'wheel-1',
        bodyB: 'brg-out',
        suppressed: false,
      },
      {
        id: 'mate-gb-coincident-brg',
        kind: 'coincident',
        label: 'Coincident: Output Gear Top ↔ Output Bearing',
        bodyA: 'wheel-1',
        bodyB: 'brg-out',
        suppressed: false,
      },
      {
        id: 'mate-gb-gear-ratio',
        kind: 'gear_ratio',
        label: 'Gear Ratio (-0.5): Input Shaft ↔ Output Gear',
        bodyA: 'sub-input',
        bodyB: 'wheel-1',
        suppressed: false,
        gearRatio: -0.5,
      },
    ];
  }
  return [
    {
      id: 'mate-vr-rigid-fl',
      kind: 'rigid',
      label: 'Rigid Lock: Front Rail ↔ FL Bracket',
      bodyA: 'rail-front',
      bodyB: 'brk-fl',
      suppressed: false,
    },
    {
      id: 'mate-vr-coincident-fr',
      kind: 'coincident',
      label: 'Coincident: Front Rail ↔ FR Bracket',
      bodyA: 'rail-front',
      bodyB: 'brk-fr',
      suppressed: false,
    },
    {
      id: 'mate-vr-distance-rl',
      kind: 'distance',
      label: 'Distance (44 mm): Rear Rail ↔ RL Bracket',
      bodyA: 'rail-rear',
      bodyB: 'brk-rl',
      suppressed: false,
      distanceMm: 44,
    },
  ];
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
  if (!Number.isFinite(params.thicknessMm) || params.thicknessMm <= 0) {
    throw new RangeError('Sheet thickness must be > 0 mm.');
  }
  if (!Number.isFinite(params.insideBendRadiusMm) || params.insideBendRadiusMm <= 0) {
    throw new RangeError('Inside bend radius must be > 0 mm.');
  }
  if (!Number.isFinite(params.bendAngleDeg) || params.bendAngleDeg <= 0 || params.bendAngleDeg >= 180) {
    throw new RangeError('Bend angle must be strictly between 0° and 180°.');
  }
  if (!Number.isFinite(params.flangeLengthMm) || params.flangeLengthMm <= 0) {
    throw new RangeError('Flange length must be > 0 mm.');
  }
  const hasOverride = params.kFactorOverride !== undefined && params.kFactorOverride !== null;
  const kFactor = hasOverride ? params.kFactorOverride : presetInfo.defaultKFactor;
  if (!Number.isFinite(kFactor) || kFactor <= 0.05 || kFactor > 0.95) {
    throw new RangeError('K-factor override must be in (0.05, 0.95].');
  }

  const bendAngleRad = (params.bendAngleDeg * Math.PI) / 180;
  const bendRule = {
    thicknessMm: params.thicknessMm,
    defaultInsideRadiusMm: params.insideBendRadiusMm,
    mode: 'k_factor' as const,
    materialPresetId: params.materialPresetId,
    kFactor,
    reliefKind: 'obround' as const,
  };

  if (params.preset === 'l-bracket') {
    return {
      id: 'sm-l-bracket',
      name: 'L-Bracket 90°',
      precisionProfile: 'machining',
      bendRule,
      basePolygon: [
        [0, 0],
        [80, 0],
        [80, 50],
        [0, 50],
      ],
      edgeFlanges: [
        {
          id: 'flange-1',
          parentFlangeId: 'base',
          parentEdgeIndex: 0,
          lengthMm: params.flangeLengthMm,
          bendAngleRad,
          direction: 'up',
          positionMode: 'material_inside',
        },
      ],
      cutouts: [
        { id: 'mount-1', targetFlangeId: 'base', shape: { kind: 'circle', center: [20, 28], radiusMm: 3.3 } },
        { id: 'mount-2', targetFlangeId: 'base', shape: { kind: 'circle', center: [60, 28], radiusMm: 3.3 } },
      ],
    };
  }

  if (params.preset === 'u-channel') {
    return {
      id: 'sm-u-channel',
      name: 'U-Channel Bracket',
      precisionProfile: 'machining',
      bendRule,
      basePolygon: [
        [0, 0],
        [100, 0],
        [100, 60],
        [0, 60],
      ],
      edgeFlanges: [
        {
          id: 'wall-front',
          parentFlangeId: 'base',
          parentEdgeIndex: 0,
          lengthMm: params.flangeLengthMm,
          bendAngleRad,
          direction: 'up',
          positionMode: 'material_inside',
        },
        {
          id: 'wall-rear',
          parentFlangeId: 'base',
          parentEdgeIndex: 2,
          lengthMm: params.flangeLengthMm,
          bendAngleRad,
          direction: 'up',
          positionMode: 'material_inside',
        },
      ],
      cutouts: [
        { id: 'slot-1', targetFlangeId: 'base', shape: { kind: 'circle', center: [25, 30], radiusMm: 4 } },
        { id: 'slot-2', targetFlangeId: 'base', shape: { kind: 'circle', center: [75, 30], radiusMm: 4 } },
      ],
    };
  }

  // MG-1 4-Wall Sheet-Metal Hopper (matching verified packages/kernel/tests/m5-3-sheet-metal.test.ts)
  const sides = ['south', 'east', 'north', 'west'] as const;
  const wallMiterRad = (15 * Math.PI) / 180;
  const includeLips = params.bendAngleDeg < 85 && params.flangeLengthMm >= 40;
  const lipAngleRad = Math.max((5 * Math.PI) / 180, Math.PI * 0.5 - bendAngleRad);
  const walls: SheetMetalPartSpec['edgeFlanges'][number][] = sides.map((side, idx) => ({
    id: `wall-${side}`,
    parentFlangeId: 'base',
    parentEdgeIndex: idx,
    lengthMm: params.flangeLengthMm,
    bendAngleRad,
    direction: 'up' as const,
    positionMode: 'material_inside' as const,
    startMiterAngleRad: wallMiterRad,
    endMiterAngleRad: wallMiterRad,
  }));
  const lips: SheetMetalPartSpec['edgeFlanges'][number][] = includeLips
    ? sides.map((side) => ({
        id: `lip-${side}`,
        parentFlangeId: `wall-${side}`,
        parentEdgeIndex: 2,
        lengthMm: 25,
        bendAngleRad: lipAngleRad,
        direction: 'down' as const,
        positionMode: 'material_inside' as const,
      }))
    : [];
  const lipBolts: NonNullable<SheetMetalPartSpec['cutouts']>[number][] = includeLips
    ? sides.flatMap((side) => [
        { id: `bolt-${side[0]!}1`, targetFlangeId: `lip-${side}`, shape: { kind: 'circle' as const, center: [35, 13] as Vec2, radiusMm: 3.3 } },
        { id: `bolt-${side[0]!}2`, targetFlangeId: `lip-${side}`, shape: { kind: 'circle' as const, center: [95, 13] as Vec2, radiusMm: 3.3 } },
      ])
    : [];

  return {
    id: 'mg-1-hopper',
    name: 'MG-1 4-Wall Hopper',
    precisionProfile: 'machining',
    bendRule,
    basePolygon: [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ],
    edgeFlanges: [...walls, ...lips],
    cutouts: [
      {
        id: 'chute-opening',
        targetFlangeId: 'base',
        shape: { kind: 'rect', center: [50, 50], widthMm: 50, heightMm: 50, cornerRadiusMm: 5 },
      },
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
    const dfmWarnings = built.flatPattern.dfmWarnings;
    const export2d = sheetMetalFlatPatternToExport2D(built.flatPattern, {
      includeBendTangentLines: true,
      includeBendCallouts: true,
    });
    const svgRes = exportToSvg(export2d, {
      palette: 'lightburn-default',
      marginMm: 6,
      strokeWidthMm: 0.5,
      includeConstruction: true,
    });

    // Replace cached sheet-metal handle cleanly (P-13 = 0)
    disposeActiveSheetMetal();
    activeSheetMetal = {
      shapeId: built.bentSolidId,
      spec,
      flatPattern: built.flatPattern,
      boundingBox: bbox,
    };

    const packed = packTessellatedMeshPayload(mesh);
    const materialSource: 'reference-default' | 'shop-measured' =
      params.kFactorOverride !== undefined && params.kFactorOverride !== null
        ? 'shop-measured'
        : presetInfo.source;

    return {
      payload: {
        partId: built.flatPattern.partId,
        partName: built.flatPattern.partName,
        preset: params.preset,
        materialPresetId: params.materialPresetId,
        materialLabel: presetInfo.label,
        materialSource,
        thicknessMm: built.flatPattern.thicknessMm,
        positions: packed.positions,
        normals: packed.normals,
        indices: packed.indices,
        vertexCount: packed.vertexCount,
        triangleCount: packed.triangleCount,
        boundingBox: bbox,
        flatPatternSvg: svgRes.content,
        bendTable: built.flatPattern.bendLines.map((b) => ({
          bendId: b.bendId,
          direction: b.direction,
          angleDeg: Number(((b.bendAngleRad * 180) / Math.PI).toFixed(1)),
          insideRadiusMm: b.insideRadiusMm,
          kFactor: b.kFactor,
          bendAllowanceMm: b.bendAllowanceMm,
          ossbMm: b.ossbMm,
          bendDeductionMm: b.bendDeductionMm,
        })),
        totalFlatLengthXMm: built.flatPattern.totalFlatLengthXMm,
        totalFlatWidthYMm: built.flatPattern.totalFlatWidthYMm,
        areaMm2: built.flatPattern.flatAreaMm2,
        holeCount: built.flatPattern.holeContours.length,
        dfmWarnings,
      },
      transferables: packed.transferables,
    };
  } catch (error) {
    k.releaseShape(built.bentSolidId);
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
  const res =
    format === 'svg'
      ? exportToSvg(doc, {
          palette: 'lightburn-default',
          marginMm: 6,
          strokeWidthMm: 0.4,
          includeConstruction: true,
        })
      : exportToDxf(doc, {
          version: 'AC1015',
          splineMode: 'native',
          outputUnits: 'mm',
        });
  const slug = activeSheetMetal.flatPattern.partId.replace(/[^a-zA-Z0-9._-]+/g, '-');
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
        ...(hp.counterbore !== undefined ? { counterbore: hp.counterbore } : {}),
        ...(hp.countersink !== undefined ? { countersink: hp.countersink } : {}),
        ...(hp.threadSpec !== undefined ? { threadSpec: hp.threadSpec } : {}),
        ...(hp.xcafFaceName !== undefined ? { xcafFaceName: hp.xcafFaceName } : {}),
        ...(hp.notes !== undefined ? { notes: hp.notes } : {}),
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
      ...(meta.xcafFaceName !== undefined ? { xcafFaceName: meta.xcafFaceName } : {}),
      ...(meta.notes !== undefined ? { notes: meta.notes } : {}),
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
  }) => T,
): T {
  const k = requireKernel();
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
    });
  });
  if (result === null) {
    throw new Error('No visible solid body is available for HLR projection.');
  }
  return result;
}

function handleGenerateHlrPreview(params: HlrPreviewRequestParams): HlrPreviewPayload {
  if (params.views.length === 0) {
    throw new RangeError('Select at least one orthographic or isometric view before generating HLR.');
  }
  return withHlrTargetShape(params.source, ({ kernel: k, shapeId, title }) => {
    const hlr = generateMultiViewHlrDrawing(k, shapeId, {
      title,
      precisionProfile: 'machining',
      projectionConvention: params.convention,
      views: params.views,
      includeHiddenLines: params.includeHiddenLines,
      viewSpacingMm: 18,
      includeViewLabels: true,
    });
    const svgRes = exportToSvg(hlr.document, {
      palette: 'lightburn-default',
      marginMm: 8,
      strokeWidthMm: 0.45,
      includeConstruction: true,
    });
    const b = hlr.document.bounds;
    let totalVisibleEdges = 0;
    let totalHiddenEdges = 0;
    const views = hlr.views.map((v) => {
      totalVisibleEdges += v.visibleEdgeCount;
      totalHiddenEdges += v.hiddenEdgeCount;
      return {
        view: v.view,
        visibleEdgeCount: v.visibleEdgeCount,
        hiddenEdgeCount: v.hiddenEdgeCount,
        deduplicatedHiddenCount: v.deduplicatedHiddenCount,
      };
    });
    return {
      title,
      source: params.source,
      convention: params.convention,
      includeHiddenLines: params.includeHiddenLines,
      svgPreview: svgRes.content,
      views,
      bounds2D: {
        widthMm: Math.max(0, b.max[0] - b.min[0]),
        heightMm: Math.max(0, b.max[1] - b.min[1]),
      },
      totalVisibleEdges,
      totalHiddenEdges,
    };
  });
}

function handleExportHlrOrSetupPackage(
  format: HlrPackageExportFormat,
  params: HlrPreviewRequestParams,
): HlrPackageExportPayload {
  if (params.views.length === 0) {
    throw new RangeError('Select at least one orthographic or isometric view before exporting HLR.');
  }
  return withHlrTargetShape(params.source, ({ kernel: k, shapeId, title, bbox, droHoles }) => {
    const slug = title.replace(/[^a-zA-Z0-9._-]+/g, '-').toLowerCase() || 'part';
    const hlr = generateMultiViewHlrDrawing(k, shapeId, {
      title,
      precisionProfile: 'machining',
      projectionConvention: params.convention,
      views: params.views,
      includeHiddenLines: params.includeHiddenLines,
      viewSpacingMm: 18,
      includeViewLabels: true,
    });

    if (format === 'hlr-svg') {
      const svg = exportToSvg(hlr.document, {
        palette: 'lightburn-default',
        marginMm: 8,
        strokeWidthMm: 0.35,
        includeConstruction: true,
      });
      return {
        filename: `${slug}-hlr-${params.convention}.svg`,
        mimeType: 'image/svg+xml;charset=utf-8',
        payloadText: svg.content,
        bytes: svg.content.length,
        summary: `HLR SVG (${params.convention}, ${String(hlr.views.length)} views, ${String(svg.content.length)} B)`,
      };
    }

    if (format === 'hlr-dxf') {
      const dxf = exportToDxf(hlr.document, {
        version: 'AC1015',
        splineMode: 'native',
        outputUnits: 'mm',
      });
      return {
        filename: `${slug}-hlr-${params.convention}.dxf`,
        mimeType: 'application/dxf;charset=utf-8',
        payloadText: dxf.content,
        bytes: dxf.content.length,
        summary: `HLR DXF AC1015 (${params.convention}, ${String(hlr.views.length)} views, ${String(dxf.content.length)} B)`,
      };
    }

    // Lean worker-composed Bridgeport DRO Setup Package (avoids redundant cax-if-postprocessor pull-in, saving ~3.1 KB Br11!)
    const stepAp242 = k.exportStep(shapeId, { schema: 'AP242' });
    const hlrSvg = exportToSvg(hlr.document, {
      palette: 'lightburn-default',
      marginMm: 8,
      strokeWidthMm: 0.35,
      includeConstruction: true,
    });
    const hlrDxf = exportToDxf(hlr.document, {
      version: 'AC1015',
      splineMode: 'native',
      outputUnits: 'mm',
    });

    const widthMm = Math.max(1, bbox.max[0] - bbox.min[0]);
    const depthMm = Math.max(1, bbox.max[1] - bbox.min[1]);
    const heightMm = Math.max(1, bbox.max[2] - bbox.min[2]);
    const datumOriginMm: Vec3 = [bbox.min[0], bbox.min[1], bbox.max[2]];
    const sheet = createManufacturingSetupSheet({
      documentTitle: title,
      partName: title,
      xcafBodyName: title,
      precisionProfileId: 'machining',
      machineMode: 'manual-knee-mill-dro',
      rawStock: {
        materialGrade: params.source === 'active-sheet-metal' ? 'Sheet Metal Blank' : '6061-T6 Aluminum',
        stockForm: params.source === 'active-sheet-metal' ? 'plate' : 'billet',
        widthMm: Number((widthMm + 4).toFixed(2)),
        depthMm: Number((depthMm + 4).toFixed(2)),
        heightMm: Number((heightMm + 2).toFixed(2)),
        stockAllowanceMm: 2.0,
      },
      datum: {
        wcsCode: 'MANUAL-DRO-ZERO',
        originMm: datumOriginMm,
        description: 'Top-Left-Front stock corner edge-finder DRO zero',
        xcafDatumFaceNames: [`${title}_Top_Z`],
      },
      manualDro: {
        datumOriginMm,
        datumDescription: 'Top-Left-Front stock corner edge-finder DRO zero',
        holes: droHoles,
      },
      notes: [
        `Orthographic HLR drawing: ${params.convention}, ${String(hlr.views.length)} view(s) (${params.views.join(', ')})`,
        `STEP AP242 B-Rep attached (${String(stepAp242.length)} B); manual knee-mill DRO zero (0 G-code tokens).`,
      ],
    });
    const setupSheetMarkdown = renderSetupSheetMarkdown(sheet);
    const setupSheetJson = serializeSetupSheetJson(sheet);

    const bundle = JSON.stringify(
      {
        schemaVersion: 1,
        packageKind: 'bridgeport-dro-machining-setup-package',
        title,
        source: params.source,
        machineMode: 'manual-knee-mill-dro',
        wcsCode: 'MANUAL-DRO-ZERO',
        convention: params.convention,
        views: hlr.views.map((v) => ({
          view: v.view,
          visibleEdgeCount: v.visibleEdgeCount,
          hiddenEdgeCount: v.hiddenEdgeCount,
        })),
        droHoleCount: droHoles.length,
        setupSheet: JSON.parse(setupSheetJson) as unknown,
        setupSheetMarkdown,
        artifacts: {
          stepAp242Filename: `${slug}-ap242.step`,
          stepAp242Bytes: stepAp242.length,
          hlrSvgFilename: `${slug}-hlr-${params.convention}.svg`,
          hlrSvgBytes: hlrSvg.content.length,
          hlrDxfFilename: `${slug}-hlr-${params.convention}.dxf`,
          hlrDxfBytes: hlrDxf.content.length,
        },
        stepAp242,
        hlrSvg: hlrSvg.content,
        hlrDxf: hlrDxf.content,
      },
      null,
      2,
    );

    return {
      filename: `${slug}-bridgeport-dro-package.json`,
      mimeType: 'application/json;charset=utf-8',
      payloadText: bundle,
      bytes: bundle.length,
      summary: `Bridgeport DRO Package (MANUAL-DRO-ZERO, ${String(droHoles.length)} holes, AP242 + HLR SVG/DXF, 0 G-code)`,
    };
  });
}

function handleExportTier13D(
  params: Tier1Export3DRequestParams,
): { readonly payload: Tier1Export3DResultPayload; readonly transferables: Transferable[] } {
  const activeSession = requireSession();
  const evaluation = activeSession.evaluate();
  const docName = evaluation.state.name || 'Part1';
  const baseName = docName.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'Part1';

  const activeSolids = evaluation.features.filter(
    (f) =>
      f.mesh !== null &&
      f.visible &&
      !f.suppressed &&
      !f.suppressedByDependency &&
      !f.rolledBack &&
      (params.featureId === undefined || f.id === params.featureId),
  );
  const primarySolid = activeSolids[0];
  if (primarySolid === undefined || primarySolid.mesh === null) {
    throw new Error('No visible solid body is available for 3D interchange export.');
  }

  // OR-03 shrink scale resolution (custom reciprocal L_cad/L_metal or CASTING_SHRINK_PRESETS)
  let shrinkConfig: ShrinkScaleConfig | undefined;
  if (params.customShrinkLCadMm !== undefined || params.customShrinkLMetalMm !== undefined) {
    const lCad = params.customShrinkLCadMm ?? 0;
    const lMet = params.customShrinkLMetalMm ?? 0;
    if (!Number.isFinite(lCad) || lCad <= 0 || !Number.isFinite(lMet) || lMet <= 0) {
      throw new RangeError('Custom casting shrink calibration requires positive L_cad and L_metal (mm).');
    }
    const sTotal = lCad / lMet;
    shrinkConfig = { customScale: [sTotal, sTotal, sTotal], source: 'shop-measured' };
  } else if (params.shrinkPresetId !== undefined && params.shrinkPresetId !== 'none') {
    shrinkConfig = { presetId: params.shrinkPresetId };
  }

  const resinPreset =
    params.resinChordPresetId !== undefined
      ? RESIN_PRINTER_CHORD_PRESETS[params.resinChordPresetId]
      : undefined;

  const resolveExportMesh = (featureId: FeatureId, fallback: TessellatedMesh): TessellatedMesh => {
    if (resinPreset === undefined) return fallback;
    try {
      return activeSession.tessellateFeatureWithFaces(featureId, {
        linearDeflection: resinPreset.chordToleranceMm,
        angularDeflection: 0.15,
      });
    } catch {
      return fallback;
    }
  };

  switch (params.format) {
    case 'stl': {
      const exportMesh = resolveExportMesh(primarySolid.id, primarySolid.mesh);
      const stl = exportStl(exportMesh, {
        format: 'binary',
        solidName: primarySolid.name,
        ...(shrinkConfig !== undefined ? { shrink: shrinkConfig } : {}),
        requireWatertight: false,
      });
      const bytes =
        stl.payload instanceof Uint8Array
          ? new Uint8Array(stl.payload)
          : new TextEncoder().encode(stl.payload);
      const shrinkTag =
        stl.shrink.presetId !== 'none'
          ? `, scale ${stl.shrink.scale[0].toFixed(4)}× (${stl.shrink.source})`
          : '';
      const chordTag = resinPreset !== undefined ? `, chord ${String(resinPreset.chordToleranceMm)} mm` : '';
      return {
        payload: {
          format: 'stl',
          filename: `${baseName}.stl`,
          mimeType: 'application/octet-stream',
          payloadBytes: bytes,
          bytes: bytes.byteLength,
          summary: `STL binary (${String(stl.triangleCount)} tris, ${stl.watertightness.isWatertight ? 'watertight' : 'open edges'}${shrinkTag}${chordTag})`,
          watertight: stl.watertightness.isWatertight,
          triangleCount: stl.triangleCount,
          shrinkSummary: `${stl.shrink.displayName} (${stl.shrink.source})`,
        },
        transferables: [bytes.buffer],
      };
    }

    case '3mf': {
      const threeMf = exportThreeMf(
        activeSolids.map((f) => ({ name: f.name, mesh: resolveExportMesh(f.id, f.mesh!) })),
        {
          title: docName,
          ...(shrinkConfig !== undefined ? { shrink: shrinkConfig } : {}),
          requireWatertight: false,
        },
      );
      const bytes = new Uint8Array(threeMf.payload);
      const allWatertight = threeMf.watertightnessReports.every((r) => r.isWatertight);
      const shrinkTag =
        threeMf.shrink.presetId !== 'none'
          ? `, scale ${threeMf.shrink.scale[0].toFixed(4)}× (${threeMf.shrink.source})`
          : '';
      return {
        payload: {
          format: '3mf',
          filename: `${baseName}.3mf`,
          mimeType: threeMf.mimeType,
          payloadBytes: bytes,
          bytes: bytes.byteLength,
          summary: `3MF OPC (${String(threeMf.objectCount)} object(s), ${String(threeMf.totalTriangleCount)} tris${shrinkTag})`,
          watertight: allWatertight,
          triangleCount: threeMf.totalTriangleCount,
          shrinkSummary: `${threeMf.shrink.displayName} (${threeMf.shrink.source})`,
        },
        transferables: [bytes.buffer],
      };
    }

    case 'setup-sheet-md':
    case 'setup-sheet-json': {
      const bbox = evaluation.boundingBox ?? { min: [0, 0, 0], max: [20, 30, 40] };
      const widthMm = Math.max(1, bbox.max[0] - bbox.min[0]);
      const depthMm = Math.max(1, bbox.max[1] - bbox.min[1]);
      const heightMm = Math.max(1, bbox.max[2] - bbox.min[2]);
      const machineMode: SetupSheetMachineMode = params.machineMode ?? 'cnc-mill';
      const isDro = machineMode === 'manual-knee-mill-dro';
      const isCasting = machineMode === 'casting-pattern';

      // Auto-harvest active non-suppressed Hole features via extractHoleDroMetadata() (OR-04)
      const droHoles = harvestDocumentDroHoles(evaluation, bbox);

      const warnings: string[] = [];
      if (isDro && droHoles.length === 0) {
        warnings.push('No active Hole features found — DRO table contains 0 holes.');
      }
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

      const datumOriginMm: Vec3 = [bbox.min[0], bbox.min[1], bbox.max[2]];
      const sheet = createManufacturingSetupSheet({
        documentTitle: docName,
        partName: primarySolid.name,
        xcafBodyName: primarySolid.name,
        precisionProfileId: evaluation.state.precisionProfile,
        machineMode,
        rawStock: {
          materialGrade: isCasting ? 'Investment Casting Pattern (Resin/Wax)' : '6061-T6 Aluminum',
          stockForm: isCasting ? 'casting-blank' : 'billet',
          widthMm: Number((widthMm + 4).toFixed(2)),
          depthMm: Number((depthMm + 4).toFixed(2)),
          heightMm: Number((heightMm + 2).toFixed(2)),
          stockAllowanceMm: 2.0,
        },
        datum: {
          wcsCode: isDro || isCasting ? 'MANUAL-DRO-ZERO' : 'G54',
          originMm: datumOriginMm,
          description: isDro
            ? 'Top-Left-Front stock corner edge-finder DRO zero'
            : 'Top-Left-Front stock corner datum',
          xcafDatumFaceNames: [`${primarySolid.name}_Top_Z`],
        },
        ...(isDro
          ? {
              manualDro: {
                datumOriginMm,
                datumDescription: 'Top-Left-Front stock corner edge-finder DRO zero',
                holes: droHoles,
              },
            }
          : {}),
        notes,
      });
      const text =
        params.format === 'setup-sheet-md'
          ? renderSetupSheetMarkdown(sheet)
          : serializeSetupSheetJson(sheet);
      const ext = params.format === 'setup-sheet-md' ? 'md' : 'json';
      const mimeType =
        params.format === 'setup-sheet-md'
          ? 'text/markdown;charset=utf-8'
          : 'application/json;charset=utf-8';
      return {
        payload: {
          format: params.format,
          filename: `${baseName}-${isDro ? 'bridgeport-dro' : 'setup-sheet'}.${ext}`,
          mimeType,
          payloadText: text,
          bytes: text.length,
          summary: `${isDro ? `Bridgeport DRO (${String(droHoles.length)} holes, 0 G-code)` : `Setup Sheet (${machineMode})`} ${ext.toUpperCase()}`,
          machineMode: params.machineMode ?? 'cnc-mill',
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

function handleBuildHorologyPart(
  params: HorologyPartRequestParams,
): { readonly payload: HorologyPartPayload; readonly transferables: Transferable[] } {
  const k = requireKernel();
  const toothMode: WatchToothProfileMode = params.toothMode ?? 'epicycloid';

  if (
    params.kind !== 'friction-jewel' &&
    params.kind !== 'micro-screw' &&
    params.kind !== 'stepped-arbor' &&
    params.kind !== 'mainplate-blank' &&
    params.kind !== 'mainspring-barrel'
  ) {
    if (!Number.isFinite(params.moduleMm) || params.moduleMm < 0.05 || params.moduleMm > 10) {
      throw new RangeError('Gear module must be finite and within [0.05, 10.0] mm.');
    }
    if (!Number.isInteger(params.teeth) || params.teeth < 6 || params.teeth > 240) {
      throw new RangeError('Tooth count must be an integer in [6, 240].');
    }
    if (!Number.isFinite(params.thicknessMm) || params.thicknessMm <= 0) {
      throw new RangeError('Thickness / face width must be > 0 mm.');
    }
  }

  let shapeId: ShapeId | null = null;
  let title = '';
  let colorHex = '#d4a84b';
  let volumeMm3 = 0;
  let isValid = false;
  let maxToleranceMm = 0;
  let provenance: HorologyPartPayload['provenance'] = 'analytic';
  let normativelyVerified = true;
  let provenanceNote = 'Exact parametric horological B-Rep geometry (horology precision profile).';
  let depthingSummary: string | null = null;

  try {
    switch (params.kind) {
      case 'watch-wheel':
      case 'watch-pinion': {
        const role = params.kind === 'watch-wheel' ? 'wheel' : 'pinion';
        if (!Number.isInteger(params.matingTeeth) || params.matingTeeth < 6) {
          throw new RangeError('Mating tooth count must be an integer >= 6.');
        }
        const depthing = analyzeWatchGearPairDepthing({
          moduleMm: params.moduleMm,
          wheelTeeth: role === 'wheel' ? params.teeth : params.matingTeeth,
          pinionTeeth: role === 'wheel' ? params.matingTeeth : params.teeth,
        });
        const approxRootR =
          0.5 * (role === 'wheel' ? depthing.wheelRootDiameterMm : depthing.pinionRootDiameterMm);
        const boreDia = Math.max(0.12, Math.min(approxRootR * 0.42, approxRootR * 0.6));
        const useSpokes = role === 'wheel' && params.spokesEnabled !== false && params.teeth >= 24 && approxRootR >= 0.6;
        const spokes = useSpokes
          ? {
              count: 5,
              hubDiameterMm: Math.max(boreDia + 0.18 * approxRootR, 0.56 * approxRootR),
              rimWidthMm: Math.max(2 * params.moduleMm, 0.22 * approxRootR),
              spokeWidthMm: Math.max(1.8 * params.moduleMm, 0.14 * approxRootR),
            }
          : undefined;
        const built = buildWatchGear3D(k, {
          mode: toothMode,
          role,
          moduleMm: params.moduleMm,
          teeth: params.teeth,
          matingTeeth: params.matingTeeth,
          thicknessMm: params.thicknessMm,
          boreDiameterMm: boreDia,
          ...(spokes !== undefined ? { spokes } : {}),
        });
        shapeId = built.shapeId;
        title = `Watch ${role === 'wheel' ? 'Wheel' : 'Pinion'} (${String(params.teeth)}T, m=${params.moduleMm}mm, ${toothMode})`;
        colorHex = role === 'wheel' ? '#d4a84b' : '#9fb4cc';
        volumeMm3 = built.volumeMm3;
        isValid = built.isValid;
        maxToleranceMm = built.maxToleranceMm;
        provenance = built.provenance;
        normativelyVerified = built.normativelyVerified;
        provenanceNote = built.normativelyVerified
          ? 'Owner-licensed watch gear standard table.'
          : 'Classical Reference — normativelyVerified: false (OWNER-INPUTS §4)';
        depthingSummary = `a_w=${depthing.operatingCenterDistanceMm.toFixed(4)} mm · ratio ${depthing.gearRatio.toFixed(3)}:1 · Øtip ${(2 * built.tipRadiusMm).toFixed(3)} mm · tipLand ${built.tipLandWidthMm.toFixed(4)} mm`;
        break;
      }

      case 'involute-spur':
      case 'involute-helical':
      case 'involute-internal': {
        const topology =
          params.kind === 'involute-spur'
            ? 'external_spur'
            : params.kind === 'involute-helical'
              ? 'external_helical'
              : 'internal_ring';
        const pitchDia = params.moduleMm * params.teeth;
        const helixAngleDeg = params.kind === 'involute-helical' ? (params.helixAngleDeg ?? 15) : 0;
        const built = buildInvoluteGear3D(k, {
          topology,
          moduleMm: params.moduleMm,
          teeth: params.teeth,
          pressureAngleDeg: 20,
          helixAngleDeg,
          faceWidthMm: params.thicknessMm,
          ...(topology === 'internal_ring'
            ? { outerRimDiameterMm: pitchDia + 5.5 * params.moduleMm }
            : { boreDiameterMm: Math.max(0.2, pitchDia * 0.25) }),
        });
        shapeId = built.shapeId;
        title = `Involute ${topology.replace('_', ' ')} (${String(params.teeth)}T, m=${params.moduleMm}mm)`;
        colorHex = '#8fb4d8';
        volumeMm3 = built.volumeMm3;
        isValid = built.isValid;
        maxToleranceMm = built.maxToleranceMm;
        provenance = 'analytic';
        normativelyVerified = true;
        provenanceNote = 'ISO 53 / DIN 867 analytic involute (N=25 Chebyshev-roll BSpline flanks).';
        depthingSummary = `Øp=${built.geometry.pitchDiameterMm.toFixed(3)} mm · Øtip=${built.geometry.tipDiameterMm.toFixed(3)} mm · Øroot=${built.geometry.rootDiameterMm.toFixed(3)} mm`;
        break;
      }

      case 'mainspring-barrel': {
        const od = Math.max(4, Math.min(24, Number.isFinite(params.moduleMm) && params.moduleMm >= 4 ? params.moduleMm : 11.5));
        const built = buildMainspringBarrel(k, {
          outerDiameterMm: od,
          wallThicknessMm: 0.45,
          internalHeightMm: Math.max(0.8, params.thicknessMm > 0.8 ? params.thicknessMm : 1.6),
          floorThicknessMm: 0.35,
          arborBoreDiameterMm: 2.2,
        });
        shapeId = built.shapeId;
        title = `Mainspring Barrel (Ø${built.outerDiameterMm.toFixed(2)} mm)`;
        colorHex = '#cfa24e';
        volumeMm3 = built.volumeMm3;
        isValid = built.isValid;
        maxToleranceMm = built.maxToleranceMm;
        depthingSummary = `ID=${built.internalDiameterMm.toFixed(2)} mm · H=${built.totalHeightMm.toFixed(2)} mm · arbor Ø${built.arborBoreDiameterMm.toFixed(2)} mm`;
        break;
      }

      case 'stepped-arbor': {
        const built = buildWatchArbor(k, {
          steps: [
            { id: 'lower-pivot', diameterMm: 0.14, lengthMm: 0.35, role: 'pivot' },
            { id: 'lower-shoulder', diameterMm: 0.36, lengthMm: 0.65, role: 'shoulder' },
            { id: 'wheel-seat', diameterMm: 0.48, lengthMm: 0.25, role: 'wheel_seat' },
            { id: 'upper-shoulder', diameterMm: 0.36, lengthMm: 0.65, role: 'shoulder' },
            { id: 'upper-pivot', diameterMm: 0.14, lengthMm: 0.35, role: 'pivot' },
          ],
        });
        shapeId = built.shapeId;
        title = `Stepped Watch Arbor (${String(built.stepCount)} steps, L=${built.totalLengthMm.toFixed(2)} mm)`;
        colorHex = '#b4c5d8';
        volumeMm3 = built.volumeMm3;
        isValid = built.isValid;
        maxToleranceMm = built.maxToleranceMm;
        depthingSummary = `L=${built.totalLengthMm.toFixed(2)} mm · max Ø=${built.maxDiameterMm.toFixed(2)} mm · pivots Ø0.14 mm`;
        break;
      }

      case 'mainplate-blank': {
        const thick = Number.isFinite(params.thicknessMm) && params.thicknessMm >= 0.3 ? params.thicknessMm : 1.2;
        const screwHoles = [
          toPlateScrewHoleSpec({ id: 'scr-1', centerXY: [-4.5, 3.0], designation: 'S0.8', role: 'tapped' }),
          toPlateScrewHoleSpec({ id: 'scr-2', centerXY: [4.5, -3.2], designation: 'S0.8', role: 'tapped' }),
        ];
        const built = buildWatchPlateOrBridge(k, {
          kind: 'mainplate',
          thicknessMm: thick,
          outerLoop: [{ kind: 'circle', center: [0, 0], radius: 8.5, ccw: true }],
          jewelHoles: [
            { id: 'jwl-center', centerXY: [0, 0], boreDiameterMm: 1.19, sinkDiameterMm: 1.5, sinkDepthMm: 0.2 },
            { id: 'jwl-train', centerXY: [3.2, 0], boreDiameterMm: 0.99 },
          ],
          steadyPins: [
            { id: 'pin-1', centerXY: [-5.0, -2.5], diameterMm: 0.6, depthMm: 0.6 },
            { id: 'pin-2', centerXY: [5.2, 3.1], diameterMm: 0.6, depthMm: 0.6 },
          ],
          screwHoles,
        });
        shapeId = built.shapeId;
        title = `Watch Mainplate Blank (Ø17.0 × ${thick.toFixed(2)} mm)`;
        colorHex = '#c5c1ae';
        volumeMm3 = built.volumeMm3;
        isValid = built.isValid;
        maxToleranceMm = built.maxToleranceMm;
        depthingSummary = `${String(built.jewelHoleCount)} jewel seats · ${String(built.steadyPinCount)} asymmetric pins · ${String(built.screwHoleCount)} S0.8 tapped holes`;
        break;
      }

      case 'friction-jewel': {
        const od = params.jewelOdMm ?? 1.2;
        const bore = params.jewelHoleMm ?? 0.16;
        const pivot = params.jewelPivotMm ?? 0.15;
        const thick = params.jewelThicknessMm ?? 0.3;
        const built = buildFrictionJewelSolid(k, {
          id: 'preview-jewel',
          jewelOdMm: od,
          jewelThicknessMm: thick,
          jewelHoleDiameterMm: bore,
          pivotDiameterMm: pivot,
          hasOilSink: true,
        });
        shapeId = built.shapeId;
        title = `Synthetic Ruby Jewel (OD ${od.toFixed(2)} / Bore ${bore.toFixed(2)} mm)`;
        colorHex = '#c81d4e';
        volumeMm3 = built.volumeMm3;
        isValid = built.isValid;
        maxToleranceMm = built.maxToleranceMm;
        provenance = 'reference-default';
        normativelyVerified = false;
        provenanceNote = 'reference-default (0.010 mm press-fit pending NIHS 04-04 / Seitz table)';
        depthingSummary = `OD=${od.toFixed(3)} mm · Bore=${bore.toFixed(3)} mm · T=${thick.toFixed(3)} mm · oil sink`;
        break;
      }

      case 'micro-screw': {
        const desig = params.screwDesignation ?? 'S0.8';
        const len = params.screwLengthMm ?? 1.8;
        const built = buildWatchMicroScrewSolid(k, desig, len);
        shapeId = built.shapeId;
        title = `Watch Micro-Screw ${desig} × ${len.toFixed(2)} mm`;
        colorHex = '#a8bdd4';
        volumeMm3 = built.volumeMm3;
        isValid = built.isValid;
        maxToleranceMm = built.maxToleranceMm;
        provenance = 'reference-default';
        normativelyVerified = false;
        provenanceNote = 'reference-default nominal envelope pending NIHS 06-10 (OWNER-INPUTS §4)';
        depthingSummary = `Ømajor=${built.majorDiameterMm.toFixed(2)} mm · Øhead=${built.headDiameterMm.toFixed(2)} mm · L=${len.toFixed(2)} mm`;
        break;
      }
    }

    const bbox = k.getBoundingBox(shapeId);
    const linearDeflectionMm = resolveHorologyViewportLinearDeflection(
      bbox,
      'horology',
      HOROLOGY_FINE_DEFLECTION_MM,
    );
    const mesh = k.tessellate(shapeId, {
      linearDeflection: linearDeflectionMm,
      angularDeflection: 0.18,
    });
    const vda4955 = toVdaSummary(analyzeVda4955SubThresholdFeatures(k, shapeId));

    disposeActiveHorologyPreview();
    activeHorologyPreview = {
      kind: 'single',
      title,
      shapeId,
      vda4955,
    };
    const ownedId = shapeId;
    shapeId = null;

    const packed = packTessellatedMeshPayload(mesh);
    return {
      payload: {
        partId: `horo-${params.kind}-${String(ownedId)}`,
        title,
        kind: params.kind,
        colorHex,
        positions: packed.positions,
        normals: packed.normals,
        indices: packed.indices,
        vertexCount: packed.vertexCount,
        triangleCount: packed.triangleCount,
        boundingBox: bbox,
        linearDeflectionMm,
        volumeMm3,
        isValid,
        maxToleranceMm,
        provenance,
        normativelyVerified,
        provenanceNote,
        depthingSummary,
        vda4955,
      },
      transferables: packed.transferables,
    };
  } finally {
    if (shapeId !== null) {
      k.releaseShape(shapeId);
    }
  }
}

function handleExportHorologyStep(schema: StepSchema = 'AP242'): HorologyStepExportPayload {
  if (kernel === null || activeHorologyPreview === null) {
    throw new Error('Build a horology part or HG-2 pair before exporting STEP.');
  }
  const k = kernel;
  if (activeHorologyPreview.kind === 'single') {
    const stepText = k.exportStep(activeHorologyPreview.shapeId, { schema });
    const slug = activeHorologyPreview.title.replace(/[^a-zA-Z0-9._-]+/g, '-').toLowerCase() || 'horology-part';
    return {
      filename: `${slug}-${schema.toLowerCase()}.step`,
      mimeType: 'application/step;charset=utf-8',
      stepText,
      bytes: stepText.length,
      schema,
      vda4955: activeHorologyPreview.vda4955,
    };
  }
  const xcaf = buildHg2XcafTree(activeHorologyPreview);
  const res = exportAssemblyToXcafStep(k, xcaf, { schema });
  return {
    filename: `hg2-watch-gear-pair-${schema.toLowerCase()}.step`,
    mimeType: 'application/step;charset=utf-8',
    stepText: res.stepText,
    bytes: res.stepText.length,
    schema,
    vda4955: activeHorologyPreview.vda4955,
  };
}

function handleEvaluateHorologyFits(params: HorologyFitsRequestParams): HorologyFitsPayload {
  if (!Number.isFinite(params.jewelOdMm) || params.jewelOdMm <= 0) {
    throw new RangeError('Jewel OD must be > 0 mm.');
  }
  if (!Number.isFinite(params.jewelHoleMm) || params.jewelHoleMm <= 0) {
    throw new RangeError('Jewel bore must be > 0 mm.');
  }
  if (!Number.isFinite(params.pivotDiameterMm) || params.pivotDiameterMm <= 0) {
    throw new RangeError('Pivot diameter must be > 0 mm.');
  }
  if (!Number.isFinite(params.isoNominalMm) || params.isoNominalMm <= 0 || params.isoNominalMm > 500) {
    throw new RangeError('ISO 286 nominal diameter must be in (0, 500] mm.');
  }

  const jewelSpec: JewelBearingSpec = {
    id: 'ui-jewel-fit',
    jewelOdMm: params.jewelOdMm,
    jewelThicknessMm: params.jewelThicknessMm ?? 0.3,
    jewelHoleDiameterMm: params.jewelHoleMm,
    pivotDiameterMm: params.pivotDiameterMm,
    ...(params.pressFitInterferenceMm !== undefined
      ? { pressFitInterferenceMm: params.pressFitInterferenceMm }
      : {}),
  };
  const jewelReport = evaluateJewelBearingFit(jewelSpec, {
    mainplateSeatZMm: 0.4,
    mainplateSeatTolMm: [-0.002, 0.002],
    bridgeStandHeightMm: 1.62,
    bridgeStandTolMm: [-0.002, 0.002],
    arborShoulderToShoulderMm: 1.9,
    arborShoulderTolMm: [-0.002, 0.002],
    lowerJewelProtrusionMm: 0.05,
    lowerJewelTolMm: [-0.001, 0.001],
    upperJewelProtrusionMm: 0.05,
    upperJewelTolMm: [-0.001, 0.001],
  });

  const parts = params.isoFitDesignation.split('/');
  const holeZone = parts[0]?.trim() || 'H7';
  const shaftZone = parts[1]?.trim() || 'g6';
  const isoFit = evaluateIso286Fit(params.isoNominalMm, holeZone, shaftZone);
  const housing = evaluateBearingHousingHoleLimits(params.isoNominalMm, params.bearingHousingZone);
  const screw = getMicroScrewEnvelope(params.screwDesignation);

  const steadyPins = validateSteadyPinPattern({
    pins: params.symmetricPinFaultDemo
      ? [
          { id: 'pin-a', centerXY: [-4.0, 0.0], diameterMm: 0.6, lengthMm: 1.2, fitDesignation: 'H7/m6' },
          { id: 'pin-b', centerXY: [4.0, 0.0], diameterMm: 0.6, lengthMm: 1.2, fitDesignation: 'H7/m6' },
        ]
      : [
          { id: 'pin-a', centerXY: [-4.2, -1.5], diameterMm: 0.6, lengthMm: 1.2, fitDesignation: 'H7/m6' },
          { id: 'pin-b', centerXY: [4.2, 2.2], diameterMm: 0.6, lengthMm: 1.2, fitDesignation: 'H7/p6' },
        ],
    enforceAsymmetricFoolproof: true,
    referenceCenterXY: [0, 0],
  });

  const stack3D = analyze3DToleranceStack({
    gapUnitDirection: [0, 0, 1],
    contributors: [
      { id: 'mainplate', nominalMm: 0.4, lowerTolMm: -0.002, upperTolMm: 0.002, axisVector: [0, 0, 1] },
      { id: 'bridge-stand', nominalMm: 1.62, lowerTolMm: -0.002, upperTolMm: 0.002, axisVector: [0, 0, 1] },
      { id: 'arbor-body', nominalMm: 1.9, lowerTolMm: -0.002, upperTolMm: 0.002, axisVector: [0, 0, -1] },
      { id: 'jewel-seats', nominalMm: 0.1, lowerTolMm: -0.0015, upperTolMm: 0.0015, axisVector: [0, 0, -1] },
    ],
    lslMm: 0.01,
    uslMm: 0.03,
  });

  const endStack = jewelReport.endshakeStack!;
  return {
    jewel: {
      sourceTag: jewelReport.sourceTag,
      citationNote: jewelReport.citationNote,
      reamedHoleMm: jewelReport.pressFit.holeDiameterMm,
      interferenceUm: jewelReport.pressFit.interferenceUm,
      pressFitMinUm: jewelReport.pressFitStack.worstCase.minMm * 1e3,
      pressFitMaxUm: jewelReport.pressFitStack.worstCase.maxMm * 1e3,
      sideshakeNominalUm: jewelReport.sideshakeStack.nominalMm * 1e3,
      sideshakeWcMinUm: jewelReport.sideshakeStack.worstCase.minMm * 1e3,
      sideshakeWcMaxUm: jewelReport.sideshakeStack.worstCase.maxMm * 1e3,
      sideshakeRssMinUm: jewelReport.sideshakeStack.rss.minMm * 1e3,
      sideshakeRssMaxUm: jewelReport.sideshakeStack.rss.maxMm * 1e3,
      sideshakeCp: jewelReport.sideshakeStack.capability?.cp ?? null,
      sideshakeCpk: jewelReport.sideshakeStack.capability?.cpk ?? null,
      endshakeNominalUm: endStack.nominalMm * 1e3,
      endshakeWcMinUm: endStack.worstCase.minMm * 1e3,
      endshakeWcMaxUm: endStack.worstCase.maxMm * 1e3,
      endshakeRssMinUm: endStack.rss.minMm * 1e3,
      endshakeRssMaxUm: endStack.rss.maxMm * 1e3,
      endshakeCp: endStack.capability?.cp ?? null,
      endshakeCpk: endStack.capability?.cpk ?? null,
      allWithinSpecRss: jewelReport.allWithinSpecRss,
      allWithinSpecWorstCase: jewelReport.allWithinSpecWorstCase,
      warnings: jewelReport.warnings,
    },
    iso286: {
      designation: isoFit.designation,
      nominalDiameterMm: isoFit.nominalDiameterMm,
      classification: isoFit.classification,
      holeZone: isoFit.hole.zone,
      holeMinMm: isoFit.hole.minDiameterMm,
      holeMaxMm: isoFit.hole.maxDiameterMm,
      shaftZone: isoFit.shaft.zone,
      shaftMinMm: isoFit.shaft.minDiameterMm,
      shaftMaxMm: isoFit.shaft.maxDiameterMm,
      minClearanceUm: isoFit.minClearanceUm,
      maxClearanceUm: isoFit.maxClearanceUm,
      minInterferenceUm: isoFit.minInterferenceUm,
      maxInterferenceUm: isoFit.maxInterferenceUm,
    },
    bearingHousing: {
      zone: housing.zone,
      nominalDiameterMm: housing.nominalDiameterMm,
      upperDeviationUm: housing.upperDeviationUm,
      lowerDeviationUm: housing.lowerDeviationUm,
      minDiameterMm: housing.minDiameterMm,
      maxDiameterMm: housing.maxDiameterMm,
      toleranceUm: housing.toleranceUm,
    },
    screw: {
      designation: screw.designation,
      majorDiameterMm: screw.majorDiameterMm,
      pitchMm: screw.pitchMm,
      headDiameterMm: screw.headDiameterMm,
      headHeightMm: screw.headHeightMm,
      tapDrillMm: screw.tapDrillMm,
      clearanceHoleMm: screw.clearanceHoleMm,
      counterboreDiameterMm: screw.counterboreDiameterMm,
      sourceTag: screw.sourceTag,
      citationNote: screw.citationNote,
    },
    steadyPins: {
      valid: steadyPins.valid,
      pinCount: steadyPins.pinCount,
      is180DegSymmetric: steadyPins.is180DegSymmetric,
      minCenterDistanceMm: steadyPins.minCenterDistanceMm,
      minEdgeClearanceMm: steadyPins.minEdgeClearanceMm,
      errors: steadyPins.errors,
      warnings: steadyPins.warnings,
    },
    stack3D: {
      nominalMm: stack3D.nominalMm,
      worstCaseMinMm: stack3D.worstCase.minMm,
      worstCaseMaxMm: stack3D.worstCase.maxMm,
      rssMinMm: stack3D.rss.minMm,
      rssMaxMm: stack3D.rss.maxMm,
      cpk: stack3D.capability?.cpk ?? null,
    },
  };
}

function buildHg2XcafTree(hg2: ActiveHorologyHg2Session): {
  readonly roots: readonly AssemblyXcafNode[];
} {
  const aW = hg2.depthing.operatingCenterDistanceMm;
  const rows: readonly [string, ShapeId, number, number, number, XcafColor3][] = [
    ['Wheel_60T_m005', hg2.wheelShapeId, 0, 0, 1.05, [0.83, 0.66, 0.29]],
    ['Pinion_10T_m005', hg2.pinionShapeId, hg2.depthing.meshingPinionPhaseRad, aW, 0.99, [0.62, 0.71, 0.8]],
    ['Wheel_Arbor', hg2.wheelArborId, 0, 0, 0.1, [0.71, 0.77, 0.85]],
    ['Pinion_Arbor', hg2.pinionArborId, 0, aW, 0.1, [0.71, 0.77, 0.85]],
    ['Wheel_Jewel_Lower', hg2.wheelJewelId, 0, 0, 0.12, [0.78, 0.11, 0.31]],
    ['Wheel_Jewel_Upper', hg2.wheelJewelId, 0, 0, 2.08, [0.78, 0.11, 0.31]],
    ['Pinion_Jewel_Lower', hg2.pinionJewelId, 0, aW, 0.12, [0.78, 0.11, 0.31]],
    ['Pinion_Jewel_Upper', hg2.pinionJewelId, 0, aW, 2.08, [0.78, 0.11, 0.31]],
    ['Mainplate', hg2.mainplateId, 0, 0, 0, [0.76, 0.75, 0.66]],
    ['Train_Bridge', hg2.bridgeId, 0, 0, 2.04, [0.83, 0.85, 0.87]],
  ];
  return {
    roots: [
      {
        name: 'HG-2 Watch Gear Pair & Jewel Subassembly',
        assembly: true,
        children: rows.map(([name, shapeId, ang, tx, tz, color]) => ({
          name,
          shapeId,
          matrix3x4: makeZAffine(ang, tx, 0, tz),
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

  if (!Number.isFinite(moduleMm) || moduleMm < 0.05 || moduleMm > 2.0) {
    throw new RangeError('HG-2 module must be within [0.05, 2.0] mm.');
  }
  if (!Number.isInteger(wheelTeeth) || wheelTeeth < 24 || !Number.isInteger(pinionTeeth) || pinionTeeth < 6) {
    throw new RangeError('HG-2 requires integer wheelTeeth >= 24 and pinionTeeth >= 6.');
  }

  const depthing = analyzeWatchGearPairDepthing({ moduleMm, wheelTeeth, pinionTeeth });
  const aW = depthing.operatingCenterDistanceMm;
  const wheelJewelSpec: JewelBearingSpec = {
    id: 'hg2-wheel-jewel',
    jewelOdMm: 1.0,
    jewelThicknessMm: 0.3,
    jewelHoleDiameterMm: 0.15,
    pivotDiameterMm: 0.14,
    hasOilSink: true,
  };
  const pinionJewelSpec: JewelBearingSpec = {
    id: 'hg2-pinion-jewel',
    jewelOdMm: 0.8,
    jewelThicknessMm: 0.3,
    jewelHoleDiameterMm: 0.13,
    pivotDiameterMm: 0.12,
    hasOilSink: true,
  };
  const wheelJewelFit = evaluateJewelBearingFit(wheelJewelSpec);
  const pinionJewelFit = evaluateJewelBearingFit(pinionJewelSpec);

  const created: ShapeId[] = [];
  let committed = false;

  try {
    const wheelRootR = 0.5 * depthing.wheelRootDiameterMm;
    const wheelBore = Math.max(0.18, Math.min(0.44, 0.32 * wheelRootR));
    const wheelRes = buildWatchGear3D(k, {
      mode: toothMode,
      role: 'wheel',
      moduleMm,
      teeth: wheelTeeth,
      matingTeeth: pinionTeeth,
      thicknessMm: 0.22,
      boreDiameterMm: wheelBore,
      spokes: {
        count: 5,
        hubDiameterMm: Math.max(wheelBore + 0.22 * wheelRootR, 0.58 * wheelRootR),
        rimWidthMm: Math.max(2 * moduleMm, 0.22 * wheelRootR),
        spokeWidthMm: Math.max(2 * moduleMm, 0.14 * wheelRootR),
      },
    });
    created.push(wheelRes.shapeId);

    const pinionRootR = 0.5 * depthing.pinionRootDiameterMm;
    const pinionBore = Math.max(0.1, Math.min(0.16, 0.55 * pinionRootR));
    const pinionRes = buildWatchGear3D(k, {
      mode: toothMode,
      role: 'pinion',
      moduleMm,
      teeth: pinionTeeth,
      matingTeeth: wheelTeeth,
      thicknessMm: 0.34,
      boreDiameterMm: pinionBore,
    });
    created.push(pinionRes.shapeId);

    const wheelArborRes = buildWatchArbor(k, {
      steps: [
        { id: 'w-piv-l', diameterMm: 0.14, lengthMm: 0.35, role: 'pivot' },
        { id: 'w-shd-l', diameterMm: Math.min(0.34, wheelBore * 0.85), lengthMm: 0.6, role: 'shoulder' },
        { id: 'w-seat', diameterMm: wheelBore, lengthMm: 0.22, role: 'wheel_seat' },
        { id: 'w-shd-u', diameterMm: Math.min(0.34, wheelBore * 0.85), lengthMm: 0.78, role: 'shoulder' },
        { id: 'w-piv-u', diameterMm: 0.14, lengthMm: 0.35, role: 'pivot' },
      ],
    });
    created.push(wheelArborRes.shapeId);

    const pinionArborRes = buildWatchArbor(k, {
      steps: [
        { id: 'p-piv-l', diameterMm: 0.12, lengthMm: 0.35, role: 'pivot' },
        { id: 'p-seat', diameterMm: pinionBore, lengthMm: 1.6, role: 'pinion_body' },
        { id: 'p-piv-u', diameterMm: 0.12, lengthMm: 0.35, role: 'pivot' },
      ],
    });
    created.push(pinionArborRes.shapeId);

    const wheelJewelRes = buildFrictionJewelSolid(k, wheelJewelSpec);
    created.push(wheelJewelRes.shapeId);
    const pinionJewelRes = buildFrictionJewelSolid(k, pinionJewelSpec);
    created.push(pinionJewelRes.shapeId);

    const plateCenterX = 0.5 * aW;
    const plateRadius = Math.max(3.6, aW + 0.5 * depthing.wheelTipDiameterMm + 0.9);
    const mainplateRes = buildWatchPlateOrBridge(k, {
      kind: 'mainplate',
      thicknessMm: 0.42,
      outerLoop: [{ kind: 'circle', center: [plateCenterX, 0], radius: plateRadius, ccw: true }],
      jewelHoles: [
        { id: 'jwl-wheel', centerXY: [0, 0], boreDiameterMm: wheelJewelFit.pressFit.holeDiameterMm },
        { id: 'jwl-pinion', centerXY: [aW, 0], boreDiameterMm: pinionJewelFit.pressFit.holeDiameterMm },
      ],
      steadyPins: [
        { id: 'pin-1', centerXY: [plateCenterX - plateRadius * 0.62, -plateRadius * 0.42], diameterMm: 0.45, depthMm: 0.3 },
        { id: 'pin-2', centerXY: [plateCenterX + plateRadius * 0.62, plateRadius * 0.48], diameterMm: 0.45, depthMm: 0.3 },
      ],
      screwHoles: [
        toPlateScrewHoleSpec({ id: 'scr-1', centerXY: [plateCenterX - plateRadius * 0.6, plateRadius * 0.42], designation: 'S0.8', role: 'tapped' }),
        toPlateScrewHoleSpec({ id: 'scr-2', centerXY: [plateCenterX + plateRadius * 0.6, -plateRadius * 0.46], designation: 'S0.8', role: 'tapped' }),
      ],
    });
    created.push(mainplateRes.shapeId);

    const bx0 = -0.68;
    const bx1 = aW + 0.62;
    const by = 0.66;
    const bridgeRes = buildWatchPlateOrBridge(k, {
      kind: 'bridge',
      thicknessMm: 0.36,
      outerLoop: [
        { kind: 'line', start: [bx0, -by], end: [bx1, -by] },
        { kind: 'line', start: [bx1, -by], end: [bx1, by] },
        { kind: 'line', start: [bx1, by], end: [bx0, by] },
        { kind: 'line', start: [bx0, by], end: [bx0, -by] },
      ],
      jewelHoles: [
        { id: 'jwl-wheel-u', centerXY: [0, 0], boreDiameterMm: wheelJewelFit.pressFit.holeDiameterMm },
        { id: 'jwl-pinion-u', centerXY: [aW, 0], boreDiameterMm: pinionJewelFit.pressFit.holeDiameterMm },
      ],
    });
    created.push(bridgeRes.shapeId);

    const vda4955 = toVdaSummary(analyzeVda4955SubThresholdFeatures(k, wheelRes.shapeId));

    const protoDefs: readonly {
      readonly partId: string;
      readonly shapeId: ShapeId;
      readonly colorHex: string;
      readonly instances: readonly { readonly instanceId: string; readonly matrix3x4: AffineMatrix3x4 }[];
    }[] = [
      {
        partId: 'hg2-wheel',
        shapeId: wheelRes.shapeId,
        colorHex: '#d4a84b',
        instances: [{ instanceId: 'hg2-wheel-1', matrix3x4: makeZAffine(0, 0, 0, 1.05) }],
      },
      {
        partId: 'hg2-pinion',
        shapeId: pinionRes.shapeId,
        colorHex: '#9fb4cc',
        instances: [{ instanceId: 'hg2-pinion-1', matrix3x4: makeZAffine(depthing.meshingPinionPhaseRad, aW, 0, 0.99) }],
      },
      {
        partId: 'hg2-wheel-arbor',
        shapeId: wheelArborRes.shapeId,
        colorHex: '#b4c5d8',
        instances: [{ instanceId: 'hg2-wheel-arbor-1', matrix3x4: makeZAffine(0, 0, 0, 0.1) }],
      },
      {
        partId: 'hg2-pinion-arbor',
        shapeId: pinionArborRes.shapeId,
        colorHex: '#b4c5d8',
        instances: [{ instanceId: 'hg2-pinion-arbor-1', matrix3x4: makeZAffine(0, aW, 0, 0.1) }],
      },
      {
        partId: 'hg2-wheel-jewel',
        shapeId: wheelJewelRes.shapeId,
        colorHex: '#c81d4e',
        instances: [
          { instanceId: 'hg2-wjewel-l', matrix3x4: makeZAffine(0, 0, 0, 0.12) },
          { instanceId: 'hg2-wjewel-u', matrix3x4: makeZAffine(0, 0, 0, 2.08) },
        ],
      },
      {
        partId: 'hg2-pinion-jewel',
        shapeId: pinionJewelRes.shapeId,
        colorHex: '#c81d4e',
        instances: [
          { instanceId: 'hg2-pjewel-l', matrix3x4: makeZAffine(0, aW, 0, 0.12) },
          { instanceId: 'hg2-pjewel-u', matrix3x4: makeZAffine(0, aW, 0, 2.08) },
        ],
      },
      {
        partId: 'hg2-mainplate',
        shapeId: mainplateRes.shapeId,
        colorHex: '#c5c1ae',
        instances: [{ instanceId: 'hg2-mainplate-1', matrix3x4: makeZAffine(0, 0, 0, 0) }],
      },
      {
        partId: 'hg2-bridge',
        shapeId: bridgeRes.shapeId,
        colorHex: '#d4d8df',
        instances: [{ instanceId: 'hg2-bridge-1', matrix3x4: makeZAffine(0, 0, 0, 2.04) }],
      },
    ];

    const prototypes: InstancedPreviewPrototypePayload[] = [];
    const transferables: Transferable[] = [];
    let totalInstances = 0;
    let totalTriangles = 0;
    let combinedBbox: BoundingBox | null = null;
    let linearDeflectionMm = HOROLOGY_FINE_DEFLECTION_MM;

    for (const def of protoDefs) {
      const bbox = k.getBoundingBox(def.shapeId);
      combinedBbox = mergeBbox(combinedBbox, bbox);
      const defl = resolveHorologyViewportLinearDeflection(bbox, 'horology', HOROLOGY_FINE_DEFLECTION_MM);
      linearDeflectionMm = Math.max(linearDeflectionMm, defl);
      const packed = packTessellatedMeshPayload(
        k.tessellate(def.shapeId, {
          linearDeflection: defl,
          angularDeflection: 0.2,
        }),
      );
      transferables.push(...packed.transferables);
      totalInstances += def.instances.length;
      totalTriangles += packed.triangleCount * def.instances.length;
      prototypes.push({
        partId: def.partId,
        mesh: {
          positions: packed.positions,
          normals: packed.normals,
          indices: packed.indices,
          vertexCount: packed.vertexCount,
          triangleCount: packed.triangleCount,
        },
        defaultColorHex: def.colorHex,
        instances: def.instances,
      });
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
      wheelJewelReamedHoleMm: wheelJewelFit.pressFit.holeDiameterMm,
      pinionJewelReamedHoleMm: pinionJewelFit.pressFit.holeDiameterMm,
      vda4955,
    };
    committed = true;

    return {
      payload: {
        prototypes,
        totalInstances,
        totalTriangles,
        boundingBox: combinedBbox ?? { min: [-2, -2, 0], max: [4, 2, 2.5] },
        linearDeflectionMm,
        moduleMm,
        wheelTeeth,
        pinionTeeth,
        centerDistanceMm: aW,
        gearRatio: depthing.gearRatio,
        depthingSummary: `${String(wheelTeeth)}T × ${String(pinionTeeth)}T (m=${moduleMm} mm) · a_w=${aW.toFixed(4)} mm · ratio ${depthing.gearRatio.toFixed(2)}:1`,
        provenance: depthing.provenance,
        normativelyVerified: depthing.normativelyVerified,
        vda4955,
        wheelJewelSummary: `Wheel Ruby OD 1.00 -> ream Ø${wheelJewelFit.pressFit.holeDiameterMm.toFixed(3)} mm (0.010 mm press-fit, sideshake ${(wheelJewelFit.sideshakeStack.nominalMm * 1e3).toFixed(1)} µm)`,
        pinionJewelSummary: `Pinion Ruby OD 0.80 -> ream Ø${pinionJewelFit.pressFit.holeDiameterMm.toFixed(3)} mm (0.010 mm press-fit, sideshake ${(pinionJewelFit.sideshakeStack.nominalMm * 1e3).toFixed(1)} µm)`,
      },
      transferables,
    };
  } finally {
    if (!committed) {
      for (const id of created) {
        try {
          k.releaseShape(id);
        } catch {
          // Best-effort rollback on error
        }
      }
    }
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

  const sheet = createManufacturingSetupSheet({
    documentTitle: 'HG-2 Horological Watch Gear Pair & Jewel Subassembly',
    partName: `HG-2 ${String(hg2.depthing.wheelTeeth)}T×${String(hg2.depthing.pinionTeeth)}T (m=${hg2.depthing.moduleMm} mm)`,
    xcafBodyName: 'Mainplate',
    precisionProfileId: 'horology',
    machineMode: 'turning-handoff',
    rawStock: {
      materialGrade: 'CuNi18Zn20 German Silver / 20AP Pivot Steel / CuZn39Pb3 Brass',
      stockForm: 'round',
      widthMm: 10.0,
      depthMm: 10.0,
      heightMm: 3.0,
    },
    datum: {
      wcsCode: 'MANUAL-DRO-ZERO',
      originMm: [0, 0, 0],
      description: 'Wheel arbor rotational axis (X=0, Y=0); mainplate datum Z=0.',
      xcafDatumFaceNames: ['Mainplate', 'Train_Bridge'],
    },
    criticalTolerances: [
      {
        id: 'TOL-JWL-WHEEL',
        xcafTargetName: 'Mainplate',
        featureDescription: `Wheel Jewel Pocket Ø${hg2.wheelJewelReamedHoleMm.toFixed(3)} mm (0.010 mm press-fit reference-default)`,
        nominalMm: hg2.wheelJewelReamedHoleMm,
        plusToleranceMm: 0.0015,
        minusToleranceMm: -0.0015,
        inspectionMethod: 'Seitz jewel gauge / optical comparator',
      },
      {
        id: 'TOL-JWL-PINION',
        xcafTargetName: 'Mainplate',
        featureDescription: `Pinion Jewel Pocket Ø${hg2.pinionJewelReamedHoleMm.toFixed(3)} mm (0.010 mm press-fit reference-default)`,
        nominalMm: hg2.pinionJewelReamedHoleMm,
        plusToleranceMm: 0.0015,
        minusToleranceMm: -0.0015,
        inspectionMethod: 'Seitz jewel gauge / optical comparator',
      },
      {
        id: 'TOL-DEPTHING',
        xcafTargetName: 'Mainplate',
        featureDescription: `Wheel-to-Pinion Center Distance a_w=${hg2.depthing.operatingCenterDistanceMm.toFixed(4)} mm`,
        nominalMm: hg2.depthing.operatingCenterDistanceMm,
        plusToleranceMm: 0.002,
        minusToleranceMm: -0.002,
        inspectionMethod: 'Optical CMM / depthing tool',
      },
    ],
    operations: [
      {
        stepNumber: 1,
        operationName: 'Swiss-type sliding-head turning of stepped arbors & pinion (H-07 DECLARED-GAP handoff)',
        toolDescription: 'External Swiss-type lathe CAM + Jacot pivot burnishing',
        notes:
          'H-07 DECLARED-GAP: Native Swiss-type turning G-code CAM is intentionally omitted; hand off exact AP242 STEP + concentricity <= 0.002 mm TIR.',
      },
      {
        stepNumber: 2,
        operationName: 'Micro-EDM / hobbing of m=0.05 mm watch wheel & pinion',
        toolDescription: 'Configure receiver STEP healing tolerance <= 0.001 mm (H-06 VDA 4955 advisory)',
        notes: hg2.vda4955.advisoryMessage,
      },
      {
        stepNumber: 3,
        operationName: 'Ream jewel pockets & press ruby friction jewels (reference-default)',
        toolDescription: 'Horia / Seitz micrometer jeweling press',
        notes: '0.010 mm press-fit & sideshake/endshake bands tagged reference-default pending NIHS 04-04.',
      },
    ],
    notes: [
      'H-07 DECLARED-GAP: Swiss-type turning G-code is intentionally excluded; Tier-1 AP242 STEP + setup sheet is the authoritative vendor handoff.',
      'Standards Hygiene (OWNER-INPUTS.md §4): Classical watch gear proportions (normativelyVerified: false), 0.010 mm jewel press-fit, and S0.8 screw envelopes are reference-default pending FH/NIHS procurement.',
    ],
  });
  const setupSheetMarkdown = renderSetupSheetMarkdown(sheet);
  const setupSheetJson = serializeSetupSheetJson(sheet);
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
      setupSheet: JSON.parse(setupSheetJson) as unknown,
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
const disposeActiveCam = (): void => {
  activeCamSession = null;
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
  return Math.hypot(x - Math.max(ax0 + cr, Math.min(ax1 - cr, x)), y - Math.max(ay0 + cr, Math.min(ay1 - cr, y))) <= cr;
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
  return {
    rapidSegments: new Float32Array(rapids),
    cutSegments: new Float32Array(cuts),
    axisTickSegments: new Float32Array(quills),
    boundingBox: { min: bMin, max: bMax },
  };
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
  const k = ctx.kernel;
  const activeSession = ctx.session;
  if (
    !Number.isFinite(params.stepdownMm) ||
    params.stepdownMm <= 0 ||
    !Number.isFinite(params.stepoverMm) ||
    params.stepoverMm <= 0 ||
    !Number.isFinite(params.targetEngagementDeg) ||
    params.targetEngagementDeg < 5
  ) {
    throw new RangeError('CAM stepdown, stepover (> 0) and engagement (>= 5 deg) must be valid.');
  }

  const tool: CamToolDefinition = resolveUiCamTool(params.toolId);
  const matPreset = DEFAULT_MATERIAL_PRESETS[params.materialId];
  const feeds = computeMaterialFeedsAndSpeeds(tool, params.materialId);
  const b = activeSession?.evaluate().boundingBox ?? null;
  let x0 = b !== null ? b.min[0] : 0;
  let y0 = b !== null ? b.min[1] : 0;
  let z0 = b !== null ? b.min[2] : 0;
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
  const commonFeeds = {
    spindleRpm: feeds.spindleRpm,
    feedRateMmPerMin: feeds.feedRateMmPerMin,
    plungeFeedMmPerMin: feeds.plungeFeedMmPerMin,
  };

  if (params.strategy === '2d-contour') {
    if (b === null) {
      warnings.push('No visible solid in active document — showing labeled 40×30×20 mm demo block.');
    }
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
    if (b === null) {
      warnings.push('No visible solid in active document — showing labeled 40×30×20 mm demo block.');
    }
    const px0 = x0 + 3;
    const py0 = y0 + 3;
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
              const tb = target.bbox;
              x0 = tb.min[0];
              y0 = tb.min[1];
              z0 = tb.min[2];
              x1 = tb.max[0];
              y1 = tb.max[1];
              z1 = tb.max[2];
              stockBoundsMm = { min: [x0 - 2, y0 - 2, z0], max: [x1 + 2, y1 + 2, z1] };
              clearanceZMm = z1 + 12;
              retractZMm = z1 + 4;
              setup = makeSetup(stockBoundsMm, clearanceZMm, retractZMm);

              const resolved = resolveCamStepoverMm(params.stepoverMm, Math.max(1e-3, y1 - y0));
              effectiveStepoverMm = resolved.effectiveStepoverMm;
              if (resolved.warning !== null) warnings.push(resolved.warning);

              const prof = getPrecisionProfile(target.evaluation.state.precisionProfile);
              const linDefl = Math.min(
                0.1,
                resolveHorologyViewportLinearDeflection(
                  tb,
                  target.evaluation.state.precisionProfile,
                  prof.defaultTessellation.linearDeflectionMm,
                ),
              );
              const surfaceModel = createHybridSurfaceModelFromBRep(target.kernel, target.shapeId, {
                linearDeflectionMm: linDefl,
              });
              const floorZ = z0;
              targetSurfaceFn = (x, y) => {
                const z = surfaceModel.evaluateSurfaceZ(x, y);
                return Number.isFinite(z) ? z : floorZ;
              };
              const faceCount = target.kernel.getFaceDescriptors(target.shapeId).length;
              geometrySource = 'active-document';
              geometrySourceLabel = `Active solid: ${target.title} (${String(faceCount)} faces)`;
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
            },
            { kernel: k, session: activeSession },
          )
        : null;

    if (activeResult !== null) {
      op = activeResult;
    } else {
      const resolved = resolveCamStepoverMm(params.stepoverMm, Math.max(1e-3, y1 - y0));
      effectiveStepoverMm = resolved.effectiveStepoverMm;
      if (resolved.warning !== null) warnings.push(resolved.warning);
      geometrySource = 'demo-fallback';
      geometrySourceLabel = 'Demo Proxy Geometry — empty document (40×30×20 mm reference block)';
      warnings.push('No visible solid in active document — showing labeled 40×30×20 mm demo block.');
      op = withTempShapes(k, (track) => {
        const tid = track(k.createBox({ width: x1 - x0, depth: y1 - y0, height: z1 - z0, origin: [x0, y0, z0] }));
        const surfaceModel = createHybridSurfaceModelFromBRep(k, tid, { linearDeflectionMm: 0.1 });
        targetSurfaceFn = (x, y) => {
          const z = surfaceModel.evaluateSurfaceZ(x, y);
          return Number.isFinite(z) ? z : z0;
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
      });
    }
  } else if (params.strategy === '3plus2-positional') {
    if (b === null) {
      warnings.push('No visible solid in active document — showing labeled 40×30×20 mm demo workplane.');
    }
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
              const tb = target.bbox;
              x0 = tb.min[0];
              y0 = tb.min[1];
              z0 = tb.min[2];
              x1 = tb.max[0];
              y1 = tb.max[1];
              z1 = tb.max[2];
              stockBoundsMm = { min: [x0 - 2, y0 - 2, z0], max: [x1 + 2, y1 + 2, z1] };
              clearanceZMm = z1 + 12;
              retractZMm = z1 + 4;
              setup = makeSetup(stockBoundsMm, clearanceZMm, retractZMm);
              geometrySource = 'active-document';
              geometrySourceLabel = `Active solid: ${target.title} (${String(eligible.length)} swarf face${eligible.length === 1 ? '' : 's'})`;
              return generate5AxisSwarfToolpath(target.kernel, target.shapeId, eligible, {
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
      warnings.push(
        activeSolidTitle !== null
          ? `Active solid "${activeSolidTitle}" has no conical, cylindrical, ruled-NURBS, or drafted swarf face — showing labeled tilted-cone 5-axis demo.`
          : 'No visible solid in active document — showing labeled tilted-cone 5-axis demo.',
      );
      const cx = 0.5 * (x0 + x1);
      const cy = 0.5 * (y0 + y1);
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
        return generate5AxisSwarfToolpath(k, tilted, [faceIdx], {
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
      });
    }
  }

  const program = assembleCamProgram(`cam-${params.strategy}`, `SJ Cad ${params.strategy}`, setup, [op]);
  const overlay = buildCamToolpathOverlay(program);
  return {
    sessionState: { program, targetSurfaceFn, stockBoundsMm },
    payload: {
      programId: program.id,
      strategy: params.strategy,
      axisTier: op.axisTier,
      toolId: tool.id,
      toolName: tool.name,
      materialId: params.materialId,
      materialName: matPreset.name,
      wcsOffset: params.wcsOffset,
      spindleRpm: feeds.spindleRpm,
      feedRateMmPerMin: feeds.feedRateMmPerMin,
      moveCount: op.moves.length,
      linearMoveCount: program.linearMoveCount,
      analyticArcCount: program.analyticArcCount,
      totalCutLengthMm: program.totalCutLengthMm,
      rapidLengthMm: program.rapidLengthMm,
      estimatedTimeSec: program.estimatedTimeSec,
      maxEngagementAngleDeg: program.maxEngagementAngleDeg,
      maxAxisStepDeg: op.maxAxisStepDeg ?? 0,
      sourceTag: 'reference-default',
      warnings,
      overlay,
      geometrySource,
      geometrySourceLabel,
      effectiveStepoverMm,
    },
    transferables: [overlay.rapidSegments.buffer, overlay.cutSegments.buffer, overlay.axisTickSegments.buffer],
  };
}

function handleGenerateCamToolpath(
  params: CamGenerateRequestParams,
): { readonly payload: CamGenerateResultPayload; readonly transferables: Transferable[] } {
  const res = generateCamToolpathForContext(params, { kernel: requireKernel(), session });
  activeCamSession = res.sessionState;
  return { payload: res.payload, transferables: res.transferables };
}

function handleRunCamSimulation(
  params: CamSimRequestParams,
): { readonly payload: CamSimResultPayload; readonly transferables: Transferable[] } {
  if (activeCamSession === null) throw new Error('Generate a CAM toolpath first.');
  if (!Number.isFinite(params.requestedPitchMm) || params.requestedPitchMm <= 0) {
    throw new RangeError('Simulation pitch must be > 0 mm.');
  }
  const { program, targetSurfaceFn, stockBoundsMm } = activeCamSession;
  const keepOutBoxes: CamFixtureKeepOutBox[] = [];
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
      const mesh = sim.buildPreviewMesh(128);
      stockPreview = {
        positions: mesh.positions,
        normals: mesh.normals,
        indices: mesh.indices,
        triangleCount: mesh.triangleCount,
        memoryBytes: mesh.positions.byteLength + mesh.normals.byteLength + mesh.indices.byteLength,
      };
    }
  } else {
    const sim = new TriDexelSimulator({ stockBoundsMm, requestedPitchMm: params.requestedPitchMm });
    for (const op of program.operations) sim.simulateMoves(op.moves, op.tool);
    triDexelRef = sim;
    effectivePitchMm = sim.spec.pitchMm;
    memoryBytes = sim.getMemoryBytes();
    wasAutoClamped = sim.spec.wasAutoClamped;
    if (params.includeStockPreview) {
      const mesh = sim.buildPreviewMesh(96);
      stockPreview = {
        positions: mesh.positions,
        normals: mesh.normals,
        indices: mesh.indices,
        triangleCount: mesh.triangleCount,
        memoryBytes: mesh.memoryBytes,
      };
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
  const transferables: Transferable[] = [collisionPoints.buffer];
  if (stockPreview !== null) {
    transferables.push(stockPreview.positions.buffer, stockPreview.normals.buffer, stockPreview.indices.buffer);
  }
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
  if (activeCamSession === null) throw new Error('Generate a CAM toolpath first.');
  const { program } = activeCamSession;
  const opts = {
    dialect: params.dialect,
    outputUnits: params.outputUnits ?? 'mm',
    programNumber: params.programNumber ?? 1001,
    ...(params.safeRetractMode !== undefined ? { safeRetractMode: params.safeRetractMode } : {}),
  } as const;
  const output = postProcessCamProgram(program, opts);
  return {
    dialect: output.dialect,
    displayName: output.displayName,
    fileExtension: output.fileExtension,
    filename: `sjcad-${program.id}-${output.dialect}${output.fileExtension}`,
    code: output.code,
    lineCount: output.lineCount,
    bytes: output.bytes,
    sourceTag: output.sourceTag,
    or08OwnerNote: output.or08OwnerNote,
    warnings: output.warnings,
    backPlot: backPlotAndVerifyPostOutput(program, output, opts),
  };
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
    const copied = new Uint8Array(batch.zipBytes);
    zipBytes = copied.buffer;
    transferables.push(zipBytes);
  }

  let artifacts: BatchExportArtifactTransfer[] | undefined;
  if (wantFiles) {
    artifacts = [];
    for (const art of batch.artifacts) {
      const bytes =
        typeof art.data === 'string' ? encodeUtf8(art.data) : new Uint8Array(art.data);
      const buf = bytes.buffer as ArrayBuffer;
      transferables.push(buf);
      artifacts.push({ filename: art.filename, mimeType: art.mimeType, bytes: buf });
    }
    const manifestBytes = encodeUtf8(batch.manifestJson);
    const manifestBuf = manifestBytes.buffer as ArrayBuffer;
    transferables.push(manifestBuf);
    artifacts.push({
      filename: 'batch-manifest.json',
      mimeType: 'application/json;charset=utf-8',
      bytes: manifestBuf,
    });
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

const REQUEST_HANDLERS: RequestHandlerMap = {
  INIT: async (r) => {
    disposeAllActivePreviews();
    if (session !== null) {
      session.dispose(false);
      session = null;
    }
    let wasmInitMs: number | undefined;
    if (kernel === null) {
      const wasmStartMs = performance.now();
      kernel = await createOcctWasmKernel();
      wasmInitMs = performance.now() - wasmStartMs;
    }
    session =
      r.initialDocumentJson !== undefined
        ? DocumentSession.fromJSON(kernel, r.initialDocumentJson, {
            tessellationResolver: horologyTessellationResolver,
          })
        : new DocumentSession(kernel, r.initialFeatures ?? [], {
            ...(r.documentName !== undefined ? { documentName: r.documentName } : {}),
            ...(r.precisionProfile !== undefined ? { precisionProfile: r.precisionProfile } : {}),
            tessellationResolver: horologyTessellationResolver,
          });
    postEvaluated(r.id, session.evaluate(), wasmInitMs);
  },
  EXECUTE: (r) => postEvaluated(r.id, requireSession().execute(r.command)),
  UNDO: (r) => postEvaluated(r.id, requireSession().undo()),
  REDO: (r) => postEvaluated(r.id, requireSession().redo()),
  SERIALIZE_DOCUMENT: (r) =>
    postWorkerResponse({
      id: r.id,
      ok: true,
      type: 'DOCUMENT_SERIALIZED',
      json: requireSession().toJSON(),
      schemaVersion: CURRENT_DOCUMENT_SCHEMA_VERSION,
    }),
  LOAD_DOCUMENT: (r) => postEvaluated(r.id, requireSession().loadState(deserializeDocument(r.json))),
  EXPORT_STEP: (r) => {
    const opts: DocumentStepExportOptions = {
      ...(r.featureId !== undefined ? { featureId: r.featureId } : {}),
      ...(r.schema !== undefined ? { schema: r.schema } : {}),
    };
    postWorkerResponse({ id: r.id, ok: true, type: 'STEP_EXPORTED', stepText: requireSession().exportStep(opts) });
  },
  INSPECT_PLANAR_FACES: (r) =>
    postWorkerResponse({ id: r.id, ok: true, type: 'PLANAR_FACES_INSPECTED', featureId: r.featureId, faces: requireSession().getFeaturePlanarFaces(r.featureId) }),
  INSPECT_EDGES: (r) =>
    postWorkerResponse({ id: r.id, ok: true, type: 'EDGES_INSPECTED', featureId: r.featureId, edges: requireSession().getFeatureEdges(r.featureId, { includeSamples: true }) }),
  INSPECT_FACES: (r) =>
    postWorkerResponse({ id: r.id, ok: true, type: 'FACES_INSPECTED', featureId: r.featureId, faces: requireSession().getFeatureFaces(r.featureId) }),
  SOLVE_SKETCH_PREVIEW: (r) => handleSketchSolvePreview(r),
  GET_STUDIO_METADATA: (r) =>
    postWorkerResponse({ id: r.id, ok: true, type: 'STUDIO_METADATA', metadata: buildStudioMetadata() }),
  GET_VALID_REORDER_RANGE: (r) => {
    const features = requireSession().evaluate().state.features;
    const [minTargetIndex, maxTargetIndex] = getValidFeatureReorderRange(features, r.featureId);
    postWorkerResponse({
      id: r.id,
      ok: true,
      type: 'VALID_REORDER_RANGE',
      featureId: r.featureId,
      currentIndex: features.findIndex((f) => f.id === r.featureId),
      minTargetIndex,
      maxTargetIndex,
    });
  },
  RUN_UNROLL_SQUISH: (r) => respondPayloadResult(r.id, 'UNROLL_SQUISH_RESULT', handleRunUnrollSquish(r.params)),
  BUILD_LEATHER_PATTERN: (r) => respondTransferable(r.id, 'LEATHER_PATTERN_BUILT', handleBuildLeatherPattern(r.params)),
  RUN_LEATHER_NESTING: (r) => respondTransferable(r.id, 'LEATHER_NESTING_RESULT', handleRunLeatherNesting(r.params)),
  EXPORT_TIER1_2D: (r) => respondTransferable(r.id, 'TIER1_2D_EXPORTED', handleExportTier12D(r.params)),
  EXPORT_TIER1_3D: (r) => respondPayloadResult(r.id, 'TIER1_3D_EXPORTED', handleExportTier13D(r.params)),
  VALIDATE_CLICKER_DIE_BATCH: (r) => respondTransferable(r.id, 'CLICKER_DIE_BATCH_VALIDATED', handleValidateClickerDieBatch(r.params)),
  PREVIEW_NURBS_SURFACE: (r) => respondPayloadResult(r.id, 'NURBS_SURFACE_PREVIEWED', handlePreviewNurbsSurface(r.preset)),
  RUN_SURFACE_ANALYSIS: (r) => respondPayloadResult(r.id, 'SURFACE_ANALYSIS_RESULT', handleRunSurfaceAnalysis(r.params)),
  BUILD_INSTANCED_PREVIEW: (r) => respondPayloadResult(r.id, 'INSTANCED_PREVIEW_BUILT', handleBuildInstancedPreview(r.instanceCount ?? 500)),
  LOAD_ASSEMBLY_PRESET: (r) => respondPayloadResult(r.id, 'ASSEMBLY_UPDATED', handleLoadAssemblyPreset(r.presetId ?? 'voron-3level-mini')),
  UPDATE_ASSEMBLY_INSTANCE: (r) => respondPayloadResult(r.id, 'ASSEMBLY_UPDATED', handleUpdateAssemblyInstance(r.parentAssemblyId, r.instanceId, r.visible, r.suppressed)),
  EXPORT_ASSEMBLY_STEP: (r) => respondTransferable(r.id, 'ASSEMBLY_STEP_EXPORTED', handleExportAssemblyStep(r.schema ?? 'AP242')),
  CLEAR_ASSEMBLY: (r) => {
    disposeActiveAssembly();
    postWorkerResponse({ id: r.id, ok: true, type: 'ASSEMBLY_CLEARED' });
  },
  SOLVE_ASSEMBLY_MATES: (r) => {
    const { result, scene, transferables } = handleSolveAssemblyMates(r.mates, r.applySolvedPoses);
    postWorkerResponse({ id: r.id, ok: true, type: 'ASSEMBLY_MATES_SOLVED', result, scene }, transferables);
  },
  RUN_ASSEMBLY_INTERFERENCE: (r) =>
    respondTransferable(r.id, 'ASSEMBLY_INTERFERENCE_RESULT', handleRunAssemblyInterference(r.clearanceLimitMm, r.includeClearPairs, r.seedDemoClash)),
  BUILD_SHEET_METAL_PREVIEW: (r) => respondPayloadResult(r.id, 'SHEET_METAL_PREVIEW_BUILT', handleBuildSheetMetalPreview(r.params)),
  CLEAR_SHEET_METAL_PREVIEW: (r) => {
    disposeActiveSheetMetal();
    postWorkerResponse({ id: r.id, ok: true, type: 'SHEET_METAL_PREVIEW_CLEARED' });
  },
  EXPORT_SHEET_METAL_FLAT: (r) =>
    respondTransferable(r.id, 'SHEET_METAL_FLAT_EXPORTED', handleExportSheetMetalFlat(r.format, r.includeBendTangents, r.includeBendCallouts)),
  GENERATE_HLR_PREVIEW: (r) => respondTransferable(r.id, 'HLR_PREVIEW_GENERATED', handleGenerateHlrPreview(r.params)),
  EXPORT_HLR_OR_SETUP_PACKAGE: (r) => respondTransferable(r.id, 'HLR_PACKAGE_EXPORTED', handleExportHlrOrSetupPackage(r.format, r.params)),
  BUILD_HOROLOGY_PART: (r) => respondPayloadResult(r.id, 'HOROLOGY_PART_BUILT', handleBuildHorologyPart(r.params)),
  CLEAR_HOROLOGY_PREVIEW: (r) => {
    disposeActiveHorologyPreview();
    postWorkerResponse({ id: r.id, ok: true, type: 'HOROLOGY_PREVIEW_CLEARED' });
  },
  EXPORT_HOROLOGY_STEP: (r) => respondTransferable(r.id, 'HOROLOGY_STEP_EXPORTED', handleExportHorologyStep(r.schema ?? 'AP242')),
  EVALUATE_HOROLOGY_FITS: (r) => respondTransferable(r.id, 'HOROLOGY_FITS_EVALUATED', handleEvaluateHorologyFits(r.params)),
  BUILD_HG2_PAIR: (r) => respondPayloadResult(r.id, 'HG2_PAIR_BUILT', handleBuildHg2Pair(r.params)),
  RUN_HG2_MESH_CYCLE: (r) => respondTransferable(r.id, 'HG2_MESH_CYCLE_RESULT', handleRunHg2MeshCycle(r.steps ?? 12)),
  EXPORT_HG2_HANDOFF: (r) => respondTransferable(r.id, 'HG2_HANDOFF_EXPORTED', handleExportHg2Handoff(r.schema ?? 'AP242')),
  GENERATE_CAM_TOOLPATH: (r) => respondPayloadResult(r.id, 'CAM_TOOLPATH_GENERATED', handleGenerateCamToolpath(r.params)),
  RUN_CAM_SIMULATION: (r) => respondPayloadResult(r.id, 'CAM_SIMULATION_COMPLETE', handleRunCamSimulation(r.params)),
  POST_PROCESS_CAM_PROGRAM: (r) => respondTransferable(r.id, 'CAM_POST_PROCESSED', handlePostProcessCamProgram(r.params)),
  CLEAR_CAM_OVERLAY: (r) => {
    disposeActiveCam();
    postWorkerResponse({ id: r.id, ok: true, type: 'CAM_OVERLAY_CLEARED' });
  },
  IMPORT_CONFIGURATION_CSV: (r) => postEvaluated(r.id, handleImportConfigurationCsv(r.params)),
  EXPORT_CONFIGURATION_CSV: (r) =>
    respondTransferable(r.id, 'CONFIGURATION_CSV_EXPORTED', handleExportConfigurationCsv()),
  BATCH_EXPORT_CONFIGURATIONS: (r) =>
    respondPayloadResult(r.id, 'CONFIGURATIONS_BATCH_EXPORTED', handleBatchExportConfigurations(r.params)),
  DISPOSE: (r) => {
    disposeAllActivePreviews();
    if (session !== null) {
      session.dispose(true);
      session = null;
      kernel = null;
    } else if (kernel !== null) {
      kernel.dispose();
      kernel = null;
    }
    postWorkerResponse({ id: r.id, ok: true, type: 'DISPOSED' });
  },
};

function buildWorkerErrorResponse(id: number, error: unknown): WorkerResponse {
  let topologyError: WorkerTopologyErrorDetails | undefined;
  if (error instanceof TopologyOperationError) {
    topologyError = {
      code: error.code,
      ...(error.faultyEdgeIndices !== undefined ? { faultyEdgeIndices: [...error.faultyEdgeIndices] } : {}),
      ...(error.faultyEdgeTags !== undefined ? { faultyEdgeTags: [...error.faultyEdgeTags] } : {}),
      ...(error.featureId !== undefined ? { featureId: error.featureId } : {}),
    };
  }
  let migrationError: WorkerMigrationErrorDetails | undefined;
  if (error instanceof DocumentMigrationError) {
    migrationError = {
      code: error.code,
      ...(error.sourceVersion !== undefined ? { sourceVersion: error.sourceVersion } : {}),
      ...(error.targetVersion !== undefined ? { targetVersion: error.targetVersion } : {}),
    };
  }
  let parameterError: WorkerParameterErrorDetails | undefined;
  if (error instanceof ParameterError) {
    parameterError = {
      code: error.code,
      ...(error.parameterName !== undefined ? { parameterName: error.parameterName } : {}),
      ...(error.cyclePath !== undefined ? { cyclePath: [...error.cyclePath] } : {}),
      ...(error.referencingItems !== undefined ? { referencingItems: [...error.referencingItems] } : {}),
    };
  }
  let timelineReorderError: WorkerTimelineReorderErrorDetails | undefined;
  if (error instanceof TimelineReorderError) {
    timelineReorderError = {
      code: error.code,
      ...(error.featureId !== undefined ? { featureId: error.featureId } : {}),
      ...(error.targetIndex !== undefined ? { targetIndex: error.targetIndex } : {}),
      ...(error.blockingFeatureIds.length > 0 ? { blockingFeatureIds: [...error.blockingFeatureIds] } : {}),
      ...(error.validRange !== undefined ? { validRange: error.validRange } : {}),
    };
  }
  return {
    id,
    ok: false,
    error: formatErrorMessage(error),
    ...(topologyError !== undefined ? { topologyError } : {}),
    ...(migrationError !== undefined ? { migrationError } : {}),
    ...(parameterError !== undefined ? { parameterError } : {}),
    ...(timelineReorderError !== undefined ? { timelineReorderError } : {}),
  };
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
