import {
  createOcctWasmKernel,
  DocumentSession,
  type BRepKernel,
  type DocumentEvaluation,
} from '@sjcad/kernel';
import type { WorkerRequest, WorkerResponse } from './protocol.js';

const workerScope: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;

let kernel: BRepKernel | null = null;
let session: DocumentSession | null = null;
let operationQueue: Promise<void> = Promise.resolve();

function requireSession(): DocumentSession {
  if (session === null) {
    throw new Error('CAD worker session has not been initialized');
  }
  return session;
}

function collectMeshTransferables(evaluation: DocumentEvaluation): Transferable[] {
  const transferables: Transferable[] = [];
  const buffers = [
    evaluation.mesh.positions.buffer,
    evaluation.mesh.normals.buffer,
    evaluation.mesh.indices.buffer,
  ];
  for (const buffer of buffers) {
    if (buffer instanceof ArrayBuffer) {
      transferables.push(buffer);
    }
  }
  return transferables;
}

function postEvaluated(id: number, evaluation: DocumentEvaluation): void {
  const response: WorkerResponse = {
    id,
    ok: true,
    type: 'EVALUATED',
    evaluation,
  };
  workerScope.postMessage(response, collectMeshTransferables(evaluation));
}

async function handleRequest(request: WorkerRequest): Promise<void> {
  try {
    switch (request.type) {
      case 'INIT': {
        if (session !== null) {
          session.dispose(false);
          session = null;
        }
        if (kernel === null) {
          kernel = await createOcctWasmKernel();
        }
        session = new DocumentSession(kernel, request.initialBox);
        const evaluation = session.evaluate();
        postEvaluated(request.id, evaluation);
        return;
      }

      case 'SET_BOX_PARAMS': {
        const evaluation = requireSession().execute({
          type: 'SET_BOX_PARAMS',
          params: request.params,
        });
        postEvaluated(request.id, evaluation);
        return;
      }

      case 'UNDO': {
        const evaluation = requireSession().undo();
        postEvaluated(request.id, evaluation);
        return;
      }

      case 'REDO': {
        const evaluation = requireSession().redo();
        postEvaluated(request.id, evaluation);
        return;
      }

      case 'EXPORT_STEP': {
        const stepText = requireSession().exportStep(
          request.schema !== undefined ? { schema: request.schema } : undefined,
        );
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'STEP_EXPORTED',
          stepText,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'DISPOSE': {
        if (session !== null) {
          session.dispose(true);
          session = null;
          kernel = null;
        } else if (kernel !== null) {
          kernel.dispose();
          kernel = null;
        }
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'DISPOSED',
        };
        workerScope.postMessage(response);
        return;
      }
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    const response: WorkerResponse = {
      id: request.id,
      ok: false,
      error: message,
    };
    workerScope.postMessage(response);
  }
}

workerScope.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  operationQueue = operationQueue.then(() => handleRequest(request));
});
