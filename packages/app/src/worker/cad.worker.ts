import {
  createDoglegSketchSolver,
  createOcctWasmKernel,
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  deserializeDocument,
  DocumentMigrationError,
  DocumentSession,
  extractSketchProfiles,
  getPrecisionProfile,
  TopologyOperationError,
  type BRepKernel,
  type DocumentEvaluation,
  type DocumentStepExportOptions,
} from '@sjcad/kernel';
import type {
  WorkerMigrationErrorDetails,
  WorkerRequest,
  WorkerResponse,
  WorkerTopologyErrorDetails,
} from './protocol.js';

const workerScope: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;
const sketchSolver = createDoglegSketchSolver();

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

function postEvaluated(
  id: number,
  evaluation: DocumentEvaluation,
  wasmInitMs?: number,
): void {
  const response: WorkerResponse = {
    id,
    ok: true,
    type: 'EVALUATED',
    evaluation,
    ...(wasmInitMs !== undefined ? { wasmInitMs } : {}),
  };
  workerScope.postMessage(response, collectMeshTransferables(evaluation));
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
    const durationMs = performance.now() - startMs;
    const response: WorkerResponse = {
      id: request.id,
      ok: true,
      type: 'SKETCH_SOLVED',
      solveResult,
      profiles,
      durationMs,
    };
    workerScope.postMessage(response);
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

async function handleRequest(request: WorkerRequest): Promise<void> {
  try {
    switch (request.type) {
      case 'INIT': {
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
        if (request.initialDocumentJson !== undefined) {
          session = DocumentSession.fromJSON(kernel, request.initialDocumentJson);
        } else {
          session = new DocumentSession(kernel, request.initialFeatures ?? [], {
            ...(request.documentName !== undefined ? { documentName: request.documentName } : {}),
            ...(request.precisionProfile !== undefined
              ? { precisionProfile: request.precisionProfile }
              : {}),
          });
        }
        const evaluation = session.evaluate();
        postEvaluated(request.id, evaluation, wasmInitMs);
        return;
      }

      case 'EXECUTE': {
        const evaluation = requireSession().execute(request.command);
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

      case 'SERIALIZE_DOCUMENT': {
        const json = requireSession().toJSON();
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'DOCUMENT_SERIALIZED',
          json,
          schemaVersion: CURRENT_DOCUMENT_SCHEMA_VERSION,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'LOAD_DOCUMENT': {
        const state = deserializeDocument(request.json);
        const evaluation = requireSession().loadState(state);
        postEvaluated(request.id, evaluation);
        return;
      }

      case 'EXPORT_STEP': {
        const exportOptions: DocumentStepExportOptions = {
          ...(request.featureId !== undefined ? { featureId: request.featureId } : {}),
          ...(request.schema !== undefined ? { schema: request.schema } : {}),
        };
        const stepText = requireSession().exportStep(exportOptions);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'STEP_EXPORTED',
          stepText,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'INSPECT_PLANAR_FACES': {
        const faces = requireSession().getFeaturePlanarFaces(request.featureId);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'PLANAR_FACES_INSPECTED',
          featureId: request.featureId,
          faces,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'INSPECT_EDGES': {
        const edges = requireSession().getFeatureEdges(request.featureId, {
          includeSamples: true,
        });
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'EDGES_INSPECTED',
          featureId: request.featureId,
          edges,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'INSPECT_FACES': {
        const faces = requireSession().getFeatureFaces(request.featureId);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'FACES_INSPECTED',
          featureId: request.featureId,
          faces,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'SOLVE_SKETCH_PREVIEW': {
        handleSketchSolvePreview(request);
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
    let topologyError: WorkerTopologyErrorDetails | undefined;
    if (error instanceof TopologyOperationError) {
      topologyError = {
        code: error.code,
        ...(error.faultyEdgeIndices !== undefined
          ? { faultyEdgeIndices: [...error.faultyEdgeIndices] }
          : {}),
        ...(error.faultyEdgeTags !== undefined
          ? { faultyEdgeTags: [...error.faultyEdgeTags] }
          : {}),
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
    const response: WorkerResponse = {
      id: request.id,
      ok: false,
      error: message,
      ...(topologyError !== undefined ? { topologyError } : {}),
      ...(migrationError !== undefined ? { migrationError } : {}),
    };
    workerScope.postMessage(response);
  }
}

workerScope.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === 'SOLVE_SKETCH_PREVIEW') {
    // Fast path: pure-TS stateless sketch solve never touches OCCT or DocumentSession.
    handleSketchSolvePreview(request);
    return;
  }
  operationQueue = operationQueue.then(() => handleRequest(request));
});
