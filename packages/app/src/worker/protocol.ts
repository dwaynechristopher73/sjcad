import type {
  BoxParams,
  DocumentEvaluation,
  StepSchema,
} from '@sjcad/kernel';

export type WorkerRequest =
  | {
      readonly id: number;
      readonly type: 'INIT';
      readonly initialBox: BoxParams;
    }
  | {
      readonly id: number;
      readonly type: 'SET_BOX_PARAMS';
      readonly params: BoxParams;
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
      readonly schema?: StepSchema | undefined;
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
      readonly type: 'DISPOSED';
    };

export interface WorkerErrorResponse {
  readonly id: number;
  readonly ok: false;
  readonly error: string;
}

export type WorkerResponse = WorkerSuccessResponse | WorkerErrorResponse;
