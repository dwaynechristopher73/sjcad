import type {
  DocumentCommand,
  DocumentEvaluation,
  EdgeDescriptor,
  FaceDescriptor,
  FeatureId,
  FeatureInput,
  M4SketchConstraint,
  M4SketchEntity,
  PlanarFaceInfo,
  PrecisionProfileId,
  SketchDragTarget,
  SketchProfileRegion,
  SketchSolveResult,
  StepSchema,
} from '@sjcad/kernel';
import { recordPerfDuration } from '../perf-telemetry.js';
import type {
  AssemblyExplodeEvaluatedPayload,
  AssemblyExplodeStrategy,
  AssemblyInterferencePayload,
  AssemblyMateSolvePayload,
  AssemblyMateSummaryInput,
  AssemblyPresetId,
  AssemblyScenePayload,
  AssemblyStepExportPayload,
  BatchExportArtifactTransfer,
  BatchExportRequestParams,
  BatchExportResultPayload,
  CamGenerateRequestParams,
  CamGenerateResultPayload,
  CamGeometrySource,
  CamPostRequestParams,
  CamPostResultPayload,
  CamSimEngineId,
  CamSimRequestParams,
  CamSimResultPayload,
  CamStockPreviewPayload,
  CamToolpathOverlayPayload,
  CamUiStrategyId,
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
  HorologyFitsPayload,
  HorologyFitsRequestParams,
  HorologyPartKind,
  HorologyPartPayload,
  HorologyPartRequestParams,
  HorologyStepExportPayload,
  HorologyVda4955Summary,
  InstancedPreviewResultPayload,
  LeatherCamExportFormatKind,
  LeatherCamExportRequestParams,
  LeatherCamExportResultPayload,
  LeatherDfmEvalRequestParams,
  LeatherDfmEvalResultPayload,
  LeatherDfmIssuePayload,
  LeatherNestingRequestParams,
  LeatherNestingResultPayload,
  LeatherPatternRequestParams,
  LeatherPatternResultPayload,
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
  VerifyMachineArtifactRequestParams,
  VerifyMachineArtifactResultPayload,
  WorkerEvaluatedParameterRow,
  WorkerEvaluationExtras,
  WorkerMigrationErrorDetails,
  WorkerParameterErrorDetails,
  WorkerRequest,
  WorkerResponse,
  WorkerSuccessResponse,
  WorkerTimelineReorderErrorDetails,
  WorkerTopologyErrorDetails,
} from './protocol.js';

export type {
  AssemblyInterferencePayload,
  AssemblyMateSolvePayload,
  AssemblyMateSummaryInput,
  AssemblyPresetId,
  AssemblyScenePayload,
  AssemblyStepExportPayload,
  BatchExportArtifactTransfer,
  BatchExportRequestParams,
  BatchExportResultPayload,
  CamGenerateRequestParams,
  CamGenerateResultPayload,
  CamGeometrySource,
  CamPostRequestParams,
  CamPostResultPayload,
  CamSimEngineId,
  CamSimRequestParams,
  CamSimResultPayload,
  CamStockPreviewPayload,
  CamToolpathOverlayPayload,
  CamUiStrategyId,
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
  HorologyFitsPayload,
  HorologyFitsRequestParams,
  HorologyPartKind,
  HorologyPartPayload,
  HorologyPartRequestParams,
  HorologyStepExportPayload,
  HorologyVda4955Summary,
  InstancedPreviewResultPayload,
  LeatherCamExportFormatKind,
  LeatherCamExportRequestParams,
  LeatherCamExportResultPayload,
  LeatherDfmEvalRequestParams,
  LeatherDfmEvalResultPayload,
  LeatherDfmIssuePayload,
  LeatherNestingRequestParams,
  LeatherNestingResultPayload,
  LeatherPatternRequestParams,
  LeatherPatternResultPayload,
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
  VerifyMachineArtifactRequestParams,
  VerifyMachineArtifactResultPayload,
  WorkerEvaluatedParameterRow,
  WorkerEvaluationExtras,
  WorkerMigrationErrorDetails,
  WorkerParameterErrorDetails,
  WorkerTimelineReorderErrorDetails,
  WorkerTopologyErrorDetails,
};

/** Error rejected by CadWorkerClient when a worker operation reports structured diagnostics. */
export class CadWorkerError extends Error {
  readonly topologyError: WorkerTopologyErrorDetails | undefined;
  readonly migrationError: WorkerMigrationErrorDetails | undefined;
  readonly parameterError: WorkerParameterErrorDetails | undefined;
  readonly timelineReorderError: WorkerTimelineReorderErrorDetails | undefined;

  constructor(
    message: string,
    topologyError?: WorkerTopologyErrorDetails,
    migrationError?: WorkerMigrationErrorDetails,
    parameterError?: WorkerParameterErrorDetails,
    timelineReorderError?: WorkerTimelineReorderErrorDetails,
  ) {
    super(message);
    this.name = 'CadWorkerError';
    this.topologyError = topologyError;
    this.migrationError = migrationError;
    this.parameterError = parameterError;
    this.timelineReorderError = timelineReorderError;
  }
}

interface PendingRequest {
  readonly resolve: (response: WorkerSuccessResponse) => void;
  readonly reject: (error: Error) => void;
}

export interface ClientStepExportOptions {
  readonly featureId?: FeatureId | undefined;
  readonly schema?: StepSchema | undefined;
}

export interface SketchSolvePreviewPayload {
  readonly entities: readonly M4SketchEntity[];
  readonly constraints: readonly M4SketchConstraint[];
  readonly precisionProfile: PrecisionProfileId;
  readonly dragTarget?: SketchDragTarget | undefined;
  readonly extractProfiles?: boolean | undefined;
}

export interface SketchSolvePreviewResult {
  readonly solveResult: SketchSolveResult<M4SketchEntity>;
  readonly profiles: readonly SketchProfileRegion[] | null;
  readonly durationMs: number;
}

export interface ValidReorderRangeResult {
  readonly featureId: FeatureId;
  readonly currentIndex: number;
  readonly minTargetIndex: number;
  readonly maxTargetIndex: number;
}

interface CoalescedSolveSlot {
  readonly payload: SketchSolvePreviewPayload;
  readonly resolve: (result: SketchSolvePreviewResult | null) => void;
  readonly reject: (error: Error) => void;
}

/** Main-thread RPC bridge for the off-thread B-Rep, Leathercraft, Interchange & 2D Sketch Solver Web Worker. */
export class CadWorkerClient {
  readonly #worker: Worker;
  readonly #pending = new Map<number, PendingRequest>();
  #inFlightSketchSolve = false;
  #queuedSketchSolve: CoalescedSolveSlot | null = null;
  #lastEvaluationExtras: WorkerEvaluationExtras = {};
  #nextId = 1;
  #terminated = false;

  getLastEvaluationExtras(): WorkerEvaluationExtras {
    return this.#lastEvaluationExtras;
  }

  #captureEvaluationExtras(
    response: Extract<WorkerSuccessResponse, { readonly type: 'EVALUATED' }>,
  ): void {
    this.#lastEvaluationExtras = {
      ...(response.serializedDocumentJson !== undefined
        ? { serializedDocumentJson: response.serializedDocumentJson }
        : {}),
      ...(response.evaluatedParameters !== undefined
        ? { evaluatedParameters: response.evaluatedParameters }
        : {}),
      ...(response.parameterTableError !== undefined
        ? { parameterTableError: response.parameterTableError }
        : {}),
      ...(response.reorderRangesByFeature !== undefined
        ? { reorderRangesByFeature: response.reorderRangesByFeature }
        : {}),
    };
  }

  constructor() {
    this.#worker = new Worker(new URL('./cad.worker.ts', import.meta.url), {
      type: 'module',
    });

    this.#worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
      const response = event.data;
      const pending = this.#pending.get(response.id);
      if (pending === undefined) {
        return;
      }
      this.#pending.delete(response.id);
      if (response.ok) {
        pending.resolve(response);
      } else if (
        response.topologyError !== undefined ||
        response.migrationError !== undefined ||
        response.parameterError !== undefined ||
        response.timelineReorderError !== undefined
      ) {
        pending.reject(
          new CadWorkerError(
            response.error,
            response.topologyError,
            response.migrationError,
            response.parameterError,
            response.timelineReorderError,
          ),
        );
      } else {
        pending.reject(new Error(response.error));
      }
    });

    this.#worker.addEventListener('error', (event: ErrorEvent) => {
      this.#rejectAll(new Error(`CAD worker error: ${event.message}`));
    });

    this.#worker.addEventListener('messageerror', () => {
      this.#rejectAll(new Error('CAD worker message deserialization failed'));
    });
  }

  #rejectAll(error: Error): void {
    for (const pending of this.#pending.values()) {
      pending.reject(error);
    }
    this.#pending.clear();
    this.#inFlightSketchSolve = false;
    if (this.#queuedSketchSolve !== null) {
      const queued = this.#queuedSketchSolve;
      this.#queuedSketchSolve = null;
      queued.reject(error);
    }
  }

  #send(request: WorkerRequest): Promise<WorkerSuccessResponse> {
    if (this.#terminated) {
      return Promise.reject(new Error('CadWorkerClient has been terminated'));
    }
    return new Promise<WorkerSuccessResponse>((resolve, reject) => {
      this.#pending.set(request.id, { resolve, reject });
      this.#worker.postMessage(request);
    });
  }

  #dispatchSketchSolve(slot: CoalescedSolveSlot): void {
    if (this.#terminated) {
      this.#inFlightSketchSolve = false;
      slot.reject(new Error('CadWorkerClient has been terminated'));
      return;
    }

    this.#inFlightSketchSolve = true;
    const request: WorkerRequest = {
      id: this.#nextId++,
      type: 'SOLVE_SKETCH_PREVIEW',
      entities: slot.payload.entities,
      constraints: slot.payload.constraints,
      precisionProfile: slot.payload.precisionProfile,
      ...(slot.payload.dragTarget !== undefined ? { dragTarget: slot.payload.dragTarget } : {}),
      ...(slot.payload.extractProfiles !== undefined
        ? { extractProfiles: slot.payload.extractProfiles }
        : {}),
    };

    void this.#send(request)
      .then((response) => {
        if (response.type !== 'SKETCH_SOLVED') {
          slot.reject(new Error(`Unexpected worker response type: ${response.type}`));
        } else {
          slot.resolve({
            solveResult: response.solveResult,
            profiles: response.profiles,
            durationMs: response.durationMs,
          });
        }
      })
      .catch((error: unknown) => {
        slot.reject(error instanceof Error ? error : new Error(String(error)));
      })
      .finally(() => {
        this.#inFlightSketchSolve = false;
        const nextSlot = this.#queuedSketchSolve;
        this.#queuedSketchSolve = null;
        if (nextSlot !== null && !this.#terminated) {
          this.#dispatchSketchSolve(nextSlot);
        }
      });
  }

  async #expect<T extends WorkerSuccessResponse['type']>(
    request: WorkerRequest,
    expected: T,
  ): Promise<Extract<WorkerSuccessResponse, { readonly type: T }>> {
    const response = await this.#send(request);
    if (response.type !== expected) {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response as Extract<WorkerSuccessResponse, { readonly type: T }>;
  }

  async init(
    initialFeatures: readonly FeatureInput[] = [],
    documentName?: string,
    precisionProfile?: PrecisionProfileId,
    initialDocumentJson?: string,
  ): Promise<DocumentEvaluation> {
    const response = await this.#expect(
      {
        id: this.#nextId++,
        type: 'INIT',
        ...(initialDocumentJson !== undefined
          ? { initialDocumentJson }
          : {
              initialFeatures,
              ...(documentName !== undefined ? { documentName } : {}),
              ...(precisionProfile !== undefined ? { precisionProfile } : {}),
            }),
      },
      'EVALUATED',
    );
    this.#captureEvaluationExtras(response);
    if (response.wasmInitMs !== undefined) {
      recordPerfDuration('sjcad:worker-wasm-init', response.wasmInitMs);
    }
    return response.evaluation;
  }

  async execute(command: DocumentCommand): Promise<DocumentEvaluation> {
    const response = await this.#expect({ id: this.#nextId++, type: 'EXECUTE', command }, 'EVALUATED');
    this.#captureEvaluationExtras(response);
    return response.evaluation;
  }

  async undo(): Promise<DocumentEvaluation> {
    const response = await this.#expect({ id: this.#nextId++, type: 'UNDO' }, 'EVALUATED');
    this.#captureEvaluationExtras(response);
    return response.evaluation;
  }

  async redo(): Promise<DocumentEvaluation> {
    const response = await this.#expect({ id: this.#nextId++, type: 'REDO' }, 'EVALUATED');
    this.#captureEvaluationExtras(response);
    return response.evaluation;
  }

  async serializeDocument(): Promise<{ readonly json: string; readonly schemaVersion: number }> {
    const r = await this.#expect({ id: this.#nextId++, type: 'SERIALIZE_DOCUMENT' }, 'DOCUMENT_SERIALIZED');
    return { json: r.json, schemaVersion: r.schemaVersion };
  }

  async loadDocument(json: string): Promise<DocumentEvaluation> {
    const response = await this.#expect({ id: this.#nextId++, type: 'LOAD_DOCUMENT', json }, 'EVALUATED');
    this.#captureEvaluationExtras(response);
    return response.evaluation;
  }

  async exportStep(options?: ClientStepExportOptions): Promise<string> {
    return (
      await this.#expect(
        {
          id: this.#nextId++,
          type: 'EXPORT_STEP',
          ...(options?.featureId !== undefined ? { featureId: options.featureId } : {}),
          ...(options?.schema !== undefined ? { schema: options.schema } : {}),
        },
        'STEP_EXPORTED',
      )
    ).stepText;
  }

  async inspectPlanarFaces(featureId: FeatureId): Promise<readonly PlanarFaceInfo[]> {
    return (await this.#expect({ id: this.#nextId++, type: 'INSPECT_PLANAR_FACES', featureId }, 'PLANAR_FACES_INSPECTED')).faces;
  }

  async inspectEdges(featureId: FeatureId): Promise<readonly EdgeDescriptor[]> {
    return (await this.#expect({ id: this.#nextId++, type: 'INSPECT_EDGES', featureId }, 'EDGES_INSPECTED')).edges;
  }

  async inspectFaces(featureId: FeatureId): Promise<readonly FaceDescriptor[]> {
    return (await this.#expect({ id: this.#nextId++, type: 'INSPECT_FACES', featureId }, 'FACES_INSPECTED')).faces;
  }

  async getStudioMetadata(): Promise<StudioMetadataPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'GET_STUDIO_METADATA' }, 'STUDIO_METADATA')).metadata;
  }

  async getValidReorderRange(featureId: FeatureId): Promise<ValidReorderRangeResult> {
    const r = await this.#expect({ id: this.#nextId++, type: 'GET_VALID_REORDER_RANGE', featureId }, 'VALID_REORDER_RANGE');
    return {
      featureId: r.featureId,
      currentIndex: r.currentIndex,
      minTargetIndex: r.minTargetIndex,
      maxTargetIndex: r.maxTargetIndex,
    };
  }

  async runUnrollSquish(params: UnrollSquishRequestParams): Promise<UnrollSquishResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'RUN_UNROLL_SQUISH', params }, 'UNROLL_SQUISH_RESULT')).result;
  }

  async buildLeatherPattern(params: LeatherPatternRequestParams): Promise<LeatherPatternResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'BUILD_LEATHER_PATTERN', params }, 'LEATHER_PATTERN_BUILT')).result;
  }

  async runLeatherNesting(params: LeatherNestingRequestParams): Promise<LeatherNestingResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'RUN_LEATHER_NESTING', params }, 'LEATHER_NESTING_RESULT')).result;
  }

  async exportTier12D(params: Tier1Export2DRequestParams): Promise<Tier1Export2DResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'EXPORT_TIER1_2D', params }, 'TIER1_2D_EXPORTED')).result;
  }

  async exportTier13D(params: Tier1Export3DRequestParams): Promise<Tier1Export3DResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'EXPORT_TIER1_3D', params }, 'TIER1_3D_EXPORTED')).result;
  }

  async validateClickerDieBatch(params: ClickerDieBatchRequestParams): Promise<ClickerDieBatchResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'VALIDATE_CLICKER_DIE_BATCH', params }, 'CLICKER_DIE_BATCH_VALIDATED')).result;
  }

  async previewNurbsSurface(preset: NurbsPreviewPreset): Promise<NurbsPreviewResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'PREVIEW_NURBS_SURFACE', preset }, 'NURBS_SURFACE_PREVIEWED')).result;
  }

  async runSurfaceAnalysis(params: SurfaceAnalysisRequestParams): Promise<SurfaceAnalysisResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'RUN_SURFACE_ANALYSIS', params }, 'SURFACE_ANALYSIS_RESULT')).result;
  }

  async buildInstancedPreview(instanceCount = 500): Promise<InstancedPreviewResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'BUILD_INSTANCED_PREVIEW', instanceCount }, 'INSTANCED_PREVIEW_BUILT')).result;
  }

  async loadAssemblyPreset(presetId?: AssemblyPresetId): Promise<AssemblyScenePayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'LOAD_ASSEMBLY_PRESET', ...(presetId !== undefined ? { presetId } : {}) }, 'ASSEMBLY_UPDATED')).result;
  }

  async updateAssemblyInstance(
    parentAssemblyId: string,
    instanceId: string,
    patch: { readonly visible?: boolean; readonly suppressed?: boolean },
  ): Promise<AssemblyScenePayload> {
    return (
      await this.#expect(
        {
          id: this.#nextId++,
          type: 'UPDATE_ASSEMBLY_INSTANCE',
          parentAssemblyId,
          instanceId,
          ...(patch.visible !== undefined ? { visible: patch.visible } : {}),
          ...(patch.suppressed !== undefined ? { suppressed: patch.suppressed } : {}),
        },
        'ASSEMBLY_UPDATED',
      )
    ).result;
  }

  async exportAssemblyStep(schema: StepSchema = 'AP242'): Promise<AssemblyStepExportPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'EXPORT_ASSEMBLY_STEP', schema }, 'ASSEMBLY_STEP_EXPORTED')).result;
  }

  async clearAssembly(): Promise<void> {
    await this.#expect({ id: this.#nextId++, type: 'CLEAR_ASSEMBLY' }, 'ASSEMBLY_CLEARED');
  }

  async solveAssemblyMates(options?: {
    readonly mates?: readonly AssemblyMateSummaryInput[] | undefined;
    readonly applySolvedPoses?: boolean | undefined;
  }): Promise<{ readonly result: AssemblyMateSolvePayload; readonly scene: AssemblyScenePayload | null }> {
    const r = await this.#expect(
      {
        id: this.#nextId++,
        type: 'SOLVE_ASSEMBLY_MATES',
        ...(options?.mates !== undefined ? { mates: options.mates } : {}),
        ...(options?.applySolvedPoses !== undefined ? { applySolvedPoses: options.applySolvedPoses } : {}),
      },
      'ASSEMBLY_MATES_SOLVED',
    );
    return { result: r.result, scene: r.scene };
  }

  async runAssemblyInterference(options?: {
    readonly clearanceLimitMm?: number | undefined;
    readonly includeClearPairs?: boolean | undefined;
    readonly seedDemoClash?: boolean | undefined;
  }): Promise<AssemblyInterferencePayload> {
    return (
      await this.#expect(
        {
          id: this.#nextId++,
          type: 'RUN_ASSEMBLY_INTERFERENCE',
          ...(options?.clearanceLimitMm !== undefined ? { clearanceLimitMm: options.clearanceLimitMm } : {}),
          ...(options?.includeClearPairs !== undefined ? { includeClearPairs: options.includeClearPairs } : {}),
          ...(options?.seedDemoClash !== undefined ? { seedDemoClash: options.seedDemoClash } : {}),
        },
        'ASSEMBLY_INTERFERENCE_RESULT',
      )
    ).result;
  }

  async evaluateAssemblyExplode(options: {
    readonly factor: number;
    readonly strategy?: AssemblyExplodeStrategy | undefined;
    readonly showTraceLines?: boolean | undefined;
    readonly spreadFactor?: number | undefined;
  }): Promise<AssemblyExplodeEvaluatedPayload> {
    return (
      await this.#expect(
        {
          id: this.#nextId++,
          type: 'EVALUATE_ASSEMBLY_EXPLODE',
          factor: options.factor,
          ...(options.strategy !== undefined ? { strategy: options.strategy } : {}),
          ...(options.showTraceLines !== undefined ? { showTraceLines: options.showTraceLines } : {}),
          ...(options.spreadFactor !== undefined ? { spreadFactor: options.spreadFactor } : {}),
        },
        'ASSEMBLY_EXPLODE_EVALUATED',
      )
    ).result;
  }

  async buildSheetMetalPreview(params: SheetMetalPreviewRequestParams): Promise<SheetMetalPreviewPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'BUILD_SHEET_METAL_PREVIEW', params }, 'SHEET_METAL_PREVIEW_BUILT')).result;
  }

  async clearSheetMetalPreview(): Promise<void> {
    await this.#expect({ id: this.#nextId++, type: 'CLEAR_SHEET_METAL_PREVIEW' }, 'SHEET_METAL_PREVIEW_CLEARED');
  }

  async exportSheetMetalFlat(
    format: 'svg' | 'dxf',
    options?: {
      readonly includeBendTangents?: boolean | undefined;
      readonly includeBendCallouts?: boolean | undefined;
    },
  ): Promise<SheetMetalFlatExportPayload> {
    return (
      await this.#expect(
        {
          id: this.#nextId++,
          type: 'EXPORT_SHEET_METAL_FLAT',
          format,
          ...(options?.includeBendTangents !== undefined ? { includeBendTangents: options.includeBendTangents } : {}),
          ...(options?.includeBendCallouts !== undefined ? { includeBendCallouts: options.includeBendCallouts } : {}),
        },
        'SHEET_METAL_FLAT_EXPORTED',
      )
    ).result;
  }

  async generateHlrPreview(params: HlrPreviewRequestParams): Promise<HlrPreviewPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'GENERATE_HLR_PREVIEW', params }, 'HLR_PREVIEW_GENERATED')).result;
  }

  async exportHlrOrSetupPackage(format: HlrPackageExportFormat, params: HlrPreviewRequestParams): Promise<HlrPackageExportPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'EXPORT_HLR_OR_SETUP_PACKAGE', format, params }, 'HLR_PACKAGE_EXPORTED')).result;
  }

  async buildHorologyPart(params: HorologyPartRequestParams): Promise<HorologyPartPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'BUILD_HOROLOGY_PART', params }, 'HOROLOGY_PART_BUILT')).result;
  }

  async clearHorologyPreview(): Promise<void> {
    await this.#expect({ id: this.#nextId++, type: 'CLEAR_HOROLOGY_PREVIEW' }, 'HOROLOGY_PREVIEW_CLEARED');
  }

  async exportHorologyStep(schema: StepSchema = 'AP242'): Promise<HorologyStepExportPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'EXPORT_HOROLOGY_STEP', schema }, 'HOROLOGY_STEP_EXPORTED')).result;
  }

  async evaluateHorologyFits(params: HorologyFitsRequestParams): Promise<HorologyFitsPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'EVALUATE_HOROLOGY_FITS', params }, 'HOROLOGY_FITS_EVALUATED')).result;
  }

  async buildHg2Pair(params?: Hg2PairRequestParams): Promise<Hg2PairPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'BUILD_HG2_PAIR', ...(params !== undefined ? { params } : {}) }, 'HG2_PAIR_BUILT')).result;
  }

  async runHg2MeshCycle(steps = 12): Promise<Hg2MeshCyclePayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'RUN_HG2_MESH_CYCLE', steps }, 'HG2_MESH_CYCLE_RESULT')).result;
  }

  async exportHg2Handoff(schema: StepSchema = 'AP242'): Promise<Hg2HandoffExportPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'EXPORT_HG2_HANDOFF', schema }, 'HG2_HANDOFF_EXPORTED')).result;
  }

  async generateCamToolpath(params: CamGenerateRequestParams): Promise<CamGenerateResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'GENERATE_CAM_TOOLPATH', params }, 'CAM_TOOLPATH_GENERATED')).result;
  }

  async runCamSimulation(params: CamSimRequestParams): Promise<CamSimResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'RUN_CAM_SIMULATION', params }, 'CAM_SIMULATION_COMPLETE')).result;
  }

  async postProcessCamProgram(params: CamPostRequestParams): Promise<CamPostResultPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'POST_PROCESS_CAM_PROGRAM', params }, 'CAM_POST_PROCESSED')).result;
  }

  async clearCamOverlay(): Promise<void> {
    await this.#expect({ id: this.#nextId++, type: 'CLEAR_CAM_OVERLAY' }, 'CAM_OVERLAY_CLEARED');
  }

  async importConfigurationCsv(params: ConfigurationCsvImportRequestParams): Promise<DocumentEvaluation> {
    const response = await this.#expect(
      { id: this.#nextId++, type: 'IMPORT_CONFIGURATION_CSV', params },
      'EVALUATED',
    );
    this.#captureEvaluationExtras(response);
    return response.evaluation;
  }

  async exportConfigurationCsv(): Promise<ConfigurationCsvExportPayload> {
    return (await this.#expect({ id: this.#nextId++, type: 'EXPORT_CONFIGURATION_CSV' }, 'CONFIGURATION_CSV_EXPORTED')).result;
  }

  async batchExportConfigurations(params: BatchExportRequestParams): Promise<BatchExportResultPayload> {
    return (
      await this.#expect(
        { id: this.#nextId++, type: 'BATCH_EXPORT_CONFIGURATIONS', params },
        'CONFIGURATIONS_BATCH_EXPORTED',
      )
    ).result;
  }

  async evaluateLeatherDfm(params: LeatherDfmEvalRequestParams): Promise<LeatherDfmEvalResultPayload> {
    const built = await this.buildLeatherPattern({ kind: 'belt', hideId: '', dfmEval: params });
    if (built.dfmResult === undefined) {
      throw new Error('Worker did not return leather DFM evaluation payload.');
    }
    return built.dfmResult;
  }

  async exportLeatherCam(params: LeatherCamExportRequestParams): Promise<LeatherCamExportResultPayload> {
    const exported = await this.exportTier12D({ format: 'svg', leatherCam: params });
    if (exported.leatherCamResult === undefined) {
      throw new Error('Worker did not return leather CAM export payload.');
    }
    return exported.leatherCamResult;
  }

  async verifyMachineArtifact(
    params: VerifyMachineArtifactRequestParams,
  ): Promise<VerifyMachineArtifactResultPayload> {
    return (
      await this.#expect(
        { id: this.#nextId++, type: 'VERIFY_MACHINE_ARTIFACT', params },
        'MACHINE_ARTIFACT_VERIFIED',
      )
    ).result;
  }

  async generateCalibrationCoupon(
    params: GenerateCalibrationCouponRequestParams,
  ): Promise<GenerateCalibrationCouponResultPayload> {
    return (
      await this.#expect(
        { id: this.#nextId++, type: 'GENERATE_CALIBRATION_COUPON', params },
        'CALIBRATION_COUPON_GENERATED',
      )
    ).result;
  }

  async evaluateMaterialCompensation(
    params: EvaluateMaterialCompensationRequestParams,
  ): Promise<EvaluateMaterialCompensationResultPayload> {
    return (
      await this.#expect(
        { id: this.#nextId++, type: 'EVALUATE_MATERIAL_COMPENSATION', params },
        'MATERIAL_COMPENSATION_EVALUATED',
      )
    ).result;
  }

  /**
   * Single-slot latest-wins coalescing sketch solver RPC.
   * Guarantees at most 1 solve in flight + 1 pending latest slot regardless of pointer frequency.
   * Any superseded queued slot resolves cleanly to `null` with zero unhandled rejections.
   */
  solveSketchPreview(
    payload: SketchSolvePreviewPayload,
  ): Promise<SketchSolvePreviewResult | null> {
    if (this.#terminated) {
      return Promise.reject(new Error('CadWorkerClient has been terminated'));
    }
    return new Promise<SketchSolvePreviewResult | null>((resolve, reject) => {
      const slot: CoalescedSolveSlot = { payload, resolve, reject };
      if (!this.#inFlightSketchSolve) {
        this.#dispatchSketchSolve(slot);
        return;
      }
      if (this.#queuedSketchSolve !== null) {
        this.#queuedSketchSolve.resolve(null);
      }
      this.#queuedSketchSolve = slot;
    });
  }

  async dispose(): Promise<void> {
    if (this.#terminated) {
      return;
    }
    if (this.#queuedSketchSolve !== null) {
      const queued = this.#queuedSketchSolve;
      this.#queuedSketchSolve = null;
      queued.resolve(null);
    }
    try {
      await this.#send({
        id: this.#nextId++,
        type: 'DISPOSE',
      });
    } finally {
      this.#terminated = true;
      this.#rejectAll(new Error('CadWorkerClient disposed'));
      this.#worker.terminate();
    }
  }
}
