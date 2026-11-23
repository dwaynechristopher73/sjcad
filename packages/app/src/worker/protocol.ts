import type {
  DocumentCommand,
  DocumentEvaluation,
  FeatureId,
  FeatureInput,
  PlanarFaceInfo,
  PrecisionProfileId,
  SketchConstraint,
  SketchDragTarget,
  SketchEntity,
  SketchProfileRegion,
  SketchSolveResult,
  StepSchema,
} from '@sjcad/kernel';

export type WorkerRequest =
  | {
      readonly id: number;
      readonly type: 'INIT';
      readonly initialFeatures?: readonly FeatureInput[] | undefined;
      readonly documentName?: string | undefined;
      readonly precisionProfile?: PrecisionProfileId | undefined;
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
      readonly type: 'SOLVE_SKETCH_PREVIEW';
      readonly entities: readonly SketchEntity[];
      readonly constraints: readonly SketchConstraint[];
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
      readonly type: 'SKETCH_SOLVED';
      readonly solveResult: SketchSolveResult;
      readonly profiles: readonly SketchProfileRegion[] | null;
      readonly durationMs: number;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'DISPOSED';
    };

export interface WorkerErrorResponse {
  readonly id: number;
  readonly ok: false;
  readonly error: string;
}

export type WorkerResponse = WorkerSuccessResponse | WorkerErrorResponse;
