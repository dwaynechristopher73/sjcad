import type {
  DocumentCommand,
  DocumentEvaluation,
  DocumentMigrationErrorCode,
  EdgeDescriptor,
  ExtendedSketchConstraint,
  ExtendedSketchEntity,
  FaceDescriptor,
  FeatureId,
  FeatureInput,
  PlanarFaceInfo,
  PrecisionProfileId,
  SketchDragTarget,
  SketchProfileRegion,
  SketchSolveResult,
  StepSchema,
  TopologyErrorCode,
} from '@sjcad/kernel';

export type WorkerRequest =
  | {
      readonly id: number;
      readonly type: 'INIT';
      readonly initialFeatures?: readonly FeatureInput[] | undefined;
      readonly documentName?: string | undefined;
      readonly precisionProfile?: PrecisionProfileId | undefined;
      readonly initialDocumentJson?: string | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'EXECUTE';
      readonly command: DocumentCommand;
    }
  | {
      readonly id: number;
      readonly type: 'UNDO';
    }
  | {
      readonly id: number;
      readonly type: 'REDO';
    }
  | {
      readonly id: number;
      readonly type: 'SERIALIZE_DOCUMENT';
    }
  | {
      readonly id: number;
      readonly type: 'LOAD_DOCUMENT';
      readonly json: string;
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_STEP';
      readonly featureId?: FeatureId | undefined;
      readonly schema?: StepSchema | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'INSPECT_PLANAR_FACES';
      readonly featureId: FeatureId;
    }
  | {
      readonly id: number;
      readonly type: 'INSPECT_EDGES';
      readonly featureId: FeatureId;
    }
  | {
      readonly id: number;
      readonly type: 'INSPECT_FACES';
      readonly featureId: FeatureId;
    }
  | {
      readonly id: number;
      readonly type: 'SOLVE_SKETCH_PREVIEW';
      readonly entities: readonly ExtendedSketchEntity[];
      readonly constraints: readonly ExtendedSketchConstraint[];
      readonly precisionProfile: PrecisionProfileId;
      readonly dragTarget?: SketchDragTarget | undefined;
      readonly extractProfiles?: boolean | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'DISPOSE';
    };

export type WorkerSuccessResponse =
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'EVALUATED';
      readonly evaluation: DocumentEvaluation;
      readonly wasmInitMs?: number | undefined;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'STEP_EXPORTED';
      readonly stepText: string;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'PLANAR_FACES_INSPECTED';
      readonly featureId: FeatureId;
      readonly faces: readonly PlanarFaceInfo[];
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'EDGES_INSPECTED';
      readonly featureId: FeatureId;
      readonly edges: readonly EdgeDescriptor[];
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'FACES_INSPECTED';
      readonly featureId: FeatureId;
      readonly faces: readonly FaceDescriptor[];
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'SKETCH_SOLVED';
      readonly solveResult: SketchSolveResult<ExtendedSketchEntity>;
      readonly profiles: readonly SketchProfileRegion[] | null;
      readonly durationMs: number;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'DOCUMENT_SERIALIZED';
      readonly json: string;
      readonly schemaVersion: number;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'DISPOSED';
    };

export interface WorkerTopologyErrorDetails {
  readonly code: TopologyErrorCode;
  readonly faultyEdgeIndices?: readonly number[] | undefined;
  readonly faultyEdgeTags?: readonly string[] | undefined;
  readonly featureId?: string | undefined;
}

export interface WorkerMigrationErrorDetails {
  readonly code: DocumentMigrationErrorCode;
  readonly sourceVersion?: number | undefined;
  readonly targetVersion?: number | undefined;
}

export interface WorkerErrorResponse {
  readonly id: number;
  readonly ok: false;
  readonly error: string;
  readonly topologyError?: WorkerTopologyErrorDetails | undefined;
  readonly migrationError?: WorkerMigrationErrorDetails | undefined;
}

export type WorkerResponse = WorkerSuccessResponse | WorkerErrorResponse;
