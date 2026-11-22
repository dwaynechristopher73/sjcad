import type {
  BoxParams,
  DocumentEvaluation,
  StepSchema,
} from '@sjcad/kernel';
import type {
  WorkerRequest,
  WorkerResponse,
  WorkerSuccessResponse,
} from './protocol.js';

interface PendingRequest {
  readonly resolve: (response: WorkerSuccessResponse) => void;
  readonly reject: (error: Error) => void;
}

/** Main-thread RPC bridge for the off-thread B-Rep Web Worker. */
export class CadWorkerClient {
  readonly #worker: Worker;
  readonly #pending = new Map<number, PendingRequest>();
  #nextId = 1;
  #terminated = false;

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

  async init(initialBox: BoxParams): Promise<DocumentEvaluation> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'INIT',
      initialBox,
    });
    if (response.type !== 'EVALUATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.evaluation;
  }

  async setBoxParams(params: BoxParams): Promise<DocumentEvaluation> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'SET_BOX_PARAMS',
      params,
    });
    if (response.type !== 'EVALUATED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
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
    return response.evaluation;
  }

  async exportStep(schema?: StepSchema): Promise<string> {
    const response = await this.#send({
      id: this.#nextId++,
      type: 'EXPORT_STEP',
      ...(schema !== undefined ? { schema } : {}),
    });
    if (response.type !== 'STEP_EXPORTED') {
      throw new Error(`Unexpected worker response type: ${response.type}`);
    }
    return response.stepText;
  }

  async dispose(): Promise<void> {
    if (this.#terminated) {
      return;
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
