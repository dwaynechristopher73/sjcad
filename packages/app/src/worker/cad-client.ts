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
  AssemblyInterferencePayload,
  AssemblyMateSolvePayload,
  AssemblyMateSummaryInput,
  AssemblyPresetId,
  AssemblyScenePayload,
  AssemblyStepExportPayload,
  ClickerDieBatchRequestParams,
  ClickerDieBatchResultPayload,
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
  ClickerDieBatchRequestParams,
  ClickerDieBatchResultPayload,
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

  async init(
    initialFeatures: readonly FeatureInput[] = [],
    documentName?: string,
    precisionProfile?: PrecisionProfileId,
    initialDocumentJson?: string,
  ): Promise<DocumentEvaluation> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'INIT',
      ...(initialDocumentJson !== undefined
        ? { initialDocumentJson }
        : {
            initialFeatures,
            ...(documentName !== undefined ? { documentName } : {}),
            ...(precisionProfile !== undefined ? { precisionProfile } : {}),
          }),
    });
    if (response.type !== 'EVALUATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    this.#captureEvaluationExtras(response);
    if (response.wasmInitMs !== undefined) {
      recordPerfDuration('sjcad:worker-wasm-init', response.wasmInitMs);
    }
    return response.evaluation;
  }

  async execute(command: DocumentCommand): Promise<DocumentEvaluation> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EXECUTE',
      command,
    });
    if (response.type !== 'EVALUATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    this.#captureEvaluationExtras(response);
    return response.evaluation;
  }

  async undo(): Promise<DocumentEvaluation> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'UNDO',
    });
    if (response.type !== 'EVALUATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    this.#captureEvaluationExtras(response);
    return response.evaluation;
  }

  async redo(): Promise<DocumentEvaluation> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'REDO',
    });
    if (response.type !== 'EVALUATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    this.#captureEvaluationExtras(response);
    return response.evaluation;
  }

  async serializeDocument(): Promise<{ readonly json: string; readonly schemaVersion: number }> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'SERIALIZE_DOCUMENT',
    });
    if (response.type !== 'DOCUMENT_SERIALIZED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return {
      json: response.json,
      schemaVersion: response.schemaVersion,
    };
  }

  async loadDocument(json: string): Promise<DocumentEvaluation> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'LOAD_DOCUMENT',
      json,
    });
    if (response.type !== 'EVALUATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    this.#captureEvaluationExtras(response);
    return response.evaluation;
  }

  async exportStep(options?: ClientStepExportOptions): Promise<string> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EXPORT_STEP',
      ...(options?.featureId !== undefined ? { featureId: options.featureId } : {}),
      ...(options?.schema !== undefined ? { schema: options.schema } : {}),
    });
    if (response.type !== 'STEP_EXPORTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.stepText;
  }

  async inspectPlanarFaces(featureId: FeatureId): Promise<readonly PlanarFaceInfo[]> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'INSPECT_PLANAR_FACES',
      featureId,
    });
    if (response.type !== 'PLANAR_FACES_INSPECTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.faces;
  }

  async inspectEdges(featureId: FeatureId): Promise<readonly EdgeDescriptor[]> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'INSPECT_EDGES',
      featureId,
    });
    if (response.type !== 'EDGES_INSPECTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.edges;
  }

  async inspectFaces(featureId: FeatureId): Promise<readonly FaceDescriptor[]> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'INSPECT_FACES',
      featureId,
    });
    if (response.type !== 'FACES_INSPECTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.faces;
  }

  async getStudioMetadata(): Promise<StudioMetadataPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'GET_STUDIO_METADATA',
    });
    if (response.type !== 'STUDIO_METADATA') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.metadata;
  }

  async getValidReorderRange(featureId: FeatureId): Promise<ValidReorderRangeResult> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'GET_VALID_REORDER_RANGE',
      featureId,
    });
    if (response.type !== 'VALID_REORDER_RANGE') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return {
      featureId: response.featureId,
      currentIndex: response.currentIndex,
      minTargetIndex: response.minTargetIndex,
      maxTargetIndex: response.maxTargetIndex,
    };
  }

  async runUnrollSquish(params: UnrollSquishRequestParams): Promise<UnrollSquishResultPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'RUN_UNROLL_SQUISH',
      params,
    });
    if (response.type !== 'UNROLL_SQUISH_RESULT') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async buildLeatherPattern(
    params: LeatherPatternRequestParams,
  ): Promise<LeatherPatternResultPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'BUILD_LEATHER_PATTERN',
      params,
    });
    if (response.type !== 'LEATHER_PATTERN_BUILT') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async runLeatherNesting(
    params: LeatherNestingRequestParams,
  ): Promise<LeatherNestingResultPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'RUN_LEATHER_NESTING',
      params,
    });
    if (response.type !== 'LEATHER_NESTING_RESULT') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async exportTier12D(params: Tier1Export2DRequestParams): Promise<Tier1Export2DResultPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EXPORT_TIER1_2D',
      params,
    });
    if (response.type !== 'TIER1_2D_EXPORTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async exportTier13D(params: Tier1Export3DRequestParams): Promise<Tier1Export3DResultPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EXPORT_TIER1_3D',
      params,
    });
    if (response.type !== 'TIER1_3D_EXPORTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async validateClickerDieBatch(
    params: ClickerDieBatchRequestParams,
  ): Promise<ClickerDieBatchResultPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'VALIDATE_CLICKER_DIE_BATCH',
      params,
    });
    if (response.type !== 'CLICKER_DIE_BATCH_VALIDATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async previewNurbsSurface(preset: NurbsPreviewPreset): Promise<NurbsPreviewResultPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'PREVIEW_NURBS_SURFACE',
      preset,
    });
    if (response.type !== 'NURBS_SURFACE_PREVIEWED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async runSurfaceAnalysis(
    params: SurfaceAnalysisRequestParams,
  ): Promise<SurfaceAnalysisResultPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'RUN_SURFACE_ANALYSIS',
      params,
    });
    if (response.type !== 'SURFACE_ANALYSIS_RESULT') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async buildInstancedPreview(instanceCount = 500): Promise<InstancedPreviewResultPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'BUILD_INSTANCED_PREVIEW',
      instanceCount,
    });
    if (response.type !== 'INSTANCED_PREVIEW_BUILT') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async loadAssemblyPreset(presetId?: AssemblyPresetId): Promise<AssemblyScenePayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'LOAD_ASSEMBLY_PRESET',
      ...(presetId !== undefined ? { presetId } : {}),
    });
    if (response.type !== 'ASSEMBLY_UPDATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async updateAssemblyInstance(
    parentAssemblyId: string,
    instanceId: string,
    patch: { readonly visible?: boolean; readonly suppressed?: boolean },
  ): Promise<AssemblyScenePayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'UPDATE_ASSEMBLY_INSTANCE',
      parentAssemblyId,
      instanceId,
      ...(patch.visible !== undefined ? { visible: patch.visible } : {}),
      ...(patch.suppressed !== undefined ? { suppressed: patch.suppressed } : {}),
    });
    if (response.type !== 'ASSEMBLY_UPDATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async exportAssemblyStep(schema: StepSchema = 'AP242'): Promise<AssemblyStepExportPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EXPORT_ASSEMBLY_STEP',
      schema,
    });
    if (response.type !== 'ASSEMBLY_STEP_EXPORTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async clearAssembly(): Promise<void> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'CLEAR_ASSEMBLY',
    });
    if (response.type !== 'ASSEMBLY_CLEARED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
  }

  async solveAssemblyMates(options?: {
    readonly mates?: readonly AssemblyMateSummaryInput[] | undefined;
    readonly applySolvedPoses?: boolean | undefined;
  }): Promise<{ readonly result: AssemblyMateSolvePayload; readonly scene: AssemblyScenePayload | null }> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'SOLVE_ASSEMBLY_MATES',
      ...(options?.mates !== undefined ? { mates: options.mates } : {}),
      ...(options?.applySolvedPoses !== undefined
        ? { applySolvedPoses: options.applySolvedPoses }
        : {}),
    });
    if (response.type !== 'ASSEMBLY_MATES_SOLVED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return { result: response.result, scene: response.scene };
  }

  async runAssemblyInterference(options?: {
    readonly clearanceLimitMm?: number | undefined;
    readonly includeClearPairs?: boolean | undefined;
    readonly seedDemoClash?: boolean | undefined;
  }): Promise<AssemblyInterferencePayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'RUN_ASSEMBLY_INTERFERENCE',
      ...(options?.clearanceLimitMm !== undefined
        ? { clearanceLimitMm: options.clearanceLimitMm }
        : {}),
      ...(options?.includeClearPairs !== undefined
        ? { includeClearPairs: options.includeClearPairs }
        : {}),
      ...(options?.seedDemoClash !== undefined ? { seedDemoClash: options.seedDemoClash } : {}),
    });
    if (response.type !== 'ASSEMBLY_INTERFERENCE_RESULT') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async buildSheetMetalPreview(
    params: SheetMetalPreviewRequestParams,
  ): Promise<SheetMetalPreviewPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'BUILD_SHEET_METAL_PREVIEW',
      params,
    });
    if (response.type !== 'SHEET_METAL_PREVIEW_BUILT') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async clearSheetMetalPreview(): Promise<void> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'CLEAR_SHEET_METAL_PREVIEW',
    });
    if (response.type !== 'SHEET_METAL_PREVIEW_CLEARED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
  }

  async exportSheetMetalFlat(
    format: 'svg' | 'dxf',
    options?: {
      readonly includeBendTangents?: boolean | undefined;
      readonly includeBendCallouts?: boolean | undefined;
    },
  ): Promise<SheetMetalFlatExportPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EXPORT_SHEET_METAL_FLAT',
      format,
      ...(options?.includeBendTangents !== undefined
        ? { includeBendTangents: options.includeBendTangents }
        : {}),
      ...(options?.includeBendCallouts !== undefined
        ? { includeBendCallouts: options.includeBendCallouts }
        : {}),
    });
    if (response.type !== 'SHEET_METAL_FLAT_EXPORTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async generateHlrPreview(params: HlrPreviewRequestParams): Promise<HlrPreviewPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'GENERATE_HLR_PREVIEW',
      params,
    });
    if (response.type !== 'HLR_PREVIEW_GENERATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async exportHlrOrSetupPackage(
    format: HlrPackageExportFormat,
    params: HlrPreviewRequestParams,
  ): Promise<HlrPackageExportPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EXPORT_HLR_OR_SETUP_PACKAGE',
      format,
      params,
    });
    if (response.type !== 'HLR_PACKAGE_EXPORTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async buildHorologyPart(params: HorologyPartRequestParams): Promise<HorologyPartPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'BUILD_HOROLOGY_PART',
      params,
    });
    if (response.type !== 'HOROLOGY_PART_BUILT') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async clearHorologyPreview(): Promise<void> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'CLEAR_HOROLOGY_PREVIEW',
    });
    if (response.type !== 'HOROLOGY_PREVIEW_CLEARED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
  }

  async exportHorologyStep(schema: StepSchema = 'AP242'): Promise<HorologyStepExportPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EXPORT_HOROLOGY_STEP',
      schema,
    });
    if (response.type !== 'HOROLOGY_STEP_EXPORTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async evaluateHorologyFits(params: HorologyFitsRequestParams): Promise<HorologyFitsPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EVALUATE_HOROLOGY_FITS',
      params,
    });
    if (response.type !== 'HOROLOGY_FITS_EVALUATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async buildHg2Pair(params?: Hg2PairRequestParams): Promise<Hg2PairPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'BUILD_HG2_PAIR',
      ...(params !== undefined ? { params } : {}),
    });
    if (response.type !== 'HG2_PAIR_BUILT') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async runHg2MeshCycle(steps = 12): Promise<Hg2MeshCyclePayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'RUN_HG2_MESH_CYCLE',
      steps,
    });
    if (response.type !== 'HG2_MESH_CYCLE_RESULT') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
  }

  async exportHg2Handoff(schema: StepSchema = 'AP242'): Promise<Hg2HandoffExportPayload> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EXPORT_HG2_HANDOFF',
      schema,
    });
    if (response.type !== 'HG2_HANDOFF_EXPORTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.result;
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
