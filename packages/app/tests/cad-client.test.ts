import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  DocumentCommand,
  DocumentEvaluation,
  EdgeDescriptor,
  FaceDescriptor,
  PlanarFaceInfo,
  SketchConstraint,
  SketchEntity,
  SketchProfileRegion,
  SketchSolveResult,
} from '@sjcad/kernel';
import {
  CadWorkerClient,
  CadWorkerError,
  type SketchSolvePreviewPayload,
} from '../src/worker/cad-client.js';
import type {
  WorkerMigrationErrorDetails,
  WorkerRequest,
  WorkerResponse,
  WorkerTopologyErrorDetails,
} from '../src/worker/protocol.js';

type WorkerListener = (event: unknown) => void;

class MockWorker {
  readonly url: string | URL;
  readonly options: WorkerOptions | undefined;
  readonly posted: WorkerRequest[] = [];
  terminated = false;
  readonly #listeners = new Map<string, Set<WorkerListener>>();

  constructor(url: string | URL, options?: WorkerOptions) {
    this.url = url;
    this.options = options;
    MockWorker.instances.push(this);
  }

  static instances: MockWorker[] = [];

  static reset(): void {
    MockWorker.instances = [];
  }

  addEventListener(type: string, listener: WorkerListener): void {
    let set = this.#listeners.get(type);
    if (set === undefined) {
      set = new Set();
      this.#listeners.set(type, set);
    }
    set.add(listener);
  }

  postMessage(message: WorkerRequest): void {
    this.posted.push(message);
  }

  terminate(): void {
    this.terminated = true;
  }

  emitMessage(response: WorkerResponse): void {
    for (const listener of this.#listeners.get('message') ?? []) {
      listener({ data: response });
    }
  }

  emitError(message: string): void {
    for (const listener of this.#listeners.get('error') ?? []) {
      listener({ message });
    }
  }

  emitMessageError(): void {
    for (const listener of this.#listeners.get('messageerror') ?? []) {
      listener({});
    }
  }
}

function makeEvaluation(featureCount = 1): DocumentEvaluation {
  return {
    state: {
      schemaVersion: 3,
      name: 'Client Test',
      precisionProfile: 'machining',
      features: [],
      rollbackFeatureId: null,
      nextFeatureSequence: 1,
      nextKindSequence: {
        box: 1,
        cylinder: 1,
        sphere: 1,
        sketch: 1,
        extrude: 1,
        revolve: 1,
        fillet: 1,
        chamfer: 1,
        shell: 1,
        boolean: 1,
        datumPlane: 1,
        datumAxis: 1,
        mirror: 1,
        linearPattern: 1,
        circularPattern: 1,
        loft: 1,
        sweep: 1,
      },
    },
    features: [],
    featureCount,
    visibleFeatureCount: featureCount,
    totalVisibleVolume: 1000 * featureCount,
    boundingBox: null,
    totalVertexCount: 24,
    totalTriangleCount: 12,
    canUndo: featureCount > 0,
    canRedo: false,
    lastAddedFeatureId: featureCount > 0 ? 'feat-1' : null,
  };
}

function makeSolveResult(x = 10): SketchSolveResult {
  const pt: SketchEntity = { id: 'pt-1', kind: 'point', x, y: 0, construction: false };
  return {
    status: 'under_constrained',
    converged: true,
    dof: 1,
    rank: 1,
    variableCount: 2,
    equationCount: 1,
    maxResidual: 1e-12,
    iterations: 2,
    entities: [pt],
    redundantConstraintIds: [],
    conflictingConstraintIds: [],
    underConstrainedPointIds: ['pt-1'],
    drivenValues: {},
  };
}

function makeSketchPayload(x: number, withOptional = false): SketchSolvePreviewPayload {
  const entities: readonly SketchEntity[] = [
    { id: 'pt-1', kind: 'point', x, y: 0, construction: false },
  ];
  const constraints: readonly SketchConstraint[] = [];
  return withOptional
    ? {
        entities,
        constraints,
        precisionProfile: 'horology',
        dragTarget: { pointId: 'pt-1', targetX: x, targetY: 5 },
        extractProfiles: true,
      }
    : {
        entities,
        constraints,
        precisionProfile: 'machining',
      };
}

function latestWorker(): MockWorker {
  const worker = MockWorker.instances.at(-1);
  if (worker === undefined) {
    throw new Error('Expected MockWorker instance');
  }
  return worker;
}

describe('CadWorkerError', () => {
  it('stores message, name, and optional topologyError / migrationError details', () => {
    const topo: WorkerTopologyErrorDetails = {
      code: 'FAULTY_EDGES',
      faultyEdgeIndices: [1, 2],
      faultyEdgeTags: ['box:e:1', 'box:e:2'],
      featureId: 'fillet-1',
    };
    const migration: WorkerMigrationErrorDetails = {
      code: 'UNSUPPORTED_FUTURE_VERSION',
      sourceVersion: 99,
      targetVersion: 3,
    };

    const err = new CadWorkerError('Structured failure', topo, migration);
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(CadWorkerError);
    expect(err.name).toBe('CadWorkerError');
    expect(err.message).toBe('Structured failure');
    expect(err.topologyError).toEqual(topo);
    expect(err.migrationError).toEqual(migration);

    const bare = new CadWorkerError('No metadata');
    expect(bare.topologyError).toBeUndefined();
    expect(bare.migrationError).toBeUndefined();
  });
});

describe('CadWorkerClient', () => {
  beforeEach(() => {
    MockWorker.reset();
    vi.stubGlobal('Worker', MockWorker);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('constructs module Worker targeting cad.worker.ts', () => {
    new CadWorkerClient();
    const worker = latestWorker();
    expect(worker.url).toBeInstanceOf(URL);
    expect(String(worker.url)).toMatch(/cad\.worker\.ts$/);
    expect(worker.options).toEqual({ type: 'module' });
  });

  it('correlates out-of-order request/response IDs and ignores unknown IDs', async () => {
    const client = new CadWorkerClient();
    const worker = latestWorker();

    const p1 = client.undo();
    const p2 = client.redo();
    const p3 = client.serializeDocument();

    expect(worker.posted.map((m) => ({ id: m.id, type: m.type }))).toEqual([
      { id: 1, type: 'UNDO' },
      { id: 2, type: 'REDO' },
      { id: 3, type: 'SERIALIZE_DOCUMENT' },
    ]);

    // Unknown ID must be silently ignored
    worker.emitMessage({ id: 999, ok: true, type: 'DISPOSED' });

    const eval1 = makeEvaluation(1);
    const eval2 = makeEvaluation(2);

    // Respond out of order: 3 -> 1 -> 2
    worker.emitMessage({ id: 3, ok: true, type: 'DOCUMENT_SERIALIZED', json: '{"v":3}', schemaVersion: 3 });
    worker.emitMessage({ id: 1, ok: true, type: 'EVALUATED', evaluation: eval1 });
    worker.emitMessage({ id: 2, ok: true, type: 'EVALUATED', evaluation: eval2 });

    expect(await p3).toEqual({ json: '{"v":3}', schemaVersion: 3 });
    expect(await p1).toEqual(eval1);
    expect(await p2).toEqual(eval2);
  });

  it('dispatches init() with default features, explicit metadata, or initialDocumentJson', async () => {
    const client = new CadWorkerClient();
    const worker = latestWorker();
    const evalRes = makeEvaluation(0);

    // 1) Default arguments
    const pDefault = client.init();
    expect(worker.posted[0]).toEqual({
      id: 1,
      type: 'INIT',
      initialFeatures: [],
    });
    expect('documentName' in worker.posted[0]!).toBe(false);
    expect('precisionProfile' in worker.posted[0]!).toBe(false);
    worker.emitMessage({ id: 1, ok: true, type: 'EVALUATED', evaluation: evalRes });
    expect(await pDefault).toEqual(evalRes);

    // 2) Explicit features, documentName, precisionProfile
    const pExplicit = client.init([], 'Chronograph Case', 'horology');
    expect(worker.posted[1]).toEqual({
      id: 2,
      type: 'INIT',
      initialFeatures: [],
      documentName: 'Chronograph Case',
      precisionProfile: 'horology',
    });
    worker.emitMessage({ id: 2, ok: true, type: 'EVALUATED', evaluation: evalRes });
    expect(await pExplicit).toEqual(evalRes);

    // 3) initialDocumentJson omits initialFeatures/documentName/precisionProfile
    const pJson = client.init([], 'Ignored', 'leather', '{"schemaVersion":3}');
    expect(worker.posted[2]).toEqual({
      id: 3,
      type: 'INIT',
      initialDocumentJson: '{"schemaVersion":3}',
    });
    expect('initialFeatures' in worker.posted[2]!).toBe(false);
    worker.emitMessage({ id: 3, ok: true, type: 'EVALUATED', evaluation: evalRes });
    expect(await pJson).toEqual(evalRes);
  });

  it('dispatches execute, loadDocument, exportStep, inspectPlanarFaces, inspectEdges, and inspectFaces', async () => {
    const client = new CadWorkerClient();
    const worker = latestWorker();
    const evalRes = makeEvaluation(3);

    const cmd: DocumentCommand = { type: 'SET_PRECISION_PROFILE', profile: 'leather' };
    const pExec = client.execute(cmd);
    expect(worker.posted[0]).toEqual({ id: 1, type: 'EXECUTE', command: cmd });
    worker.emitMessage({ id: 1, ok: true, type: 'EVALUATED', evaluation: evalRes });
    expect(await pExec).toEqual(evalRes);

    const pLoad = client.loadDocument('{"doc":true}');
    expect(worker.posted[1]).toEqual({ id: 2, type: 'LOAD_DOCUMENT', json: '{"doc":true}' });
    worker.emitMessage({ id: 2, ok: true, type: 'EVALUATED', evaluation: evalRes });
    expect(await pLoad).toEqual(evalRes);

    const pStepDefault = client.exportStep();
    expect(worker.posted[2]).toEqual({ id: 3, type: 'EXPORT_STEP' });
    worker.emitMessage({ id: 3, ok: true, type: 'STEP_EXPORTED', stepText: 'ISO-10303-21;DEFAULT' });
    expect(await pStepDefault).toBe('ISO-10303-21;DEFAULT');

    const pStepOpts = client.exportStep({ featureId: 'feat-9', schema: 'AP242' });
    expect(worker.posted[3]).toEqual({
      id: 4,
      type: 'EXPORT_STEP',
      featureId: 'feat-9',
      schema: 'AP242',
    });
    worker.emitMessage({ id: 4, ok: true, type: 'STEP_EXPORTED', stepText: 'ISO-10303-21;AP242' });
    expect(await pStepOpts).toBe('ISO-10303-21;AP242');

    const planarFaces: readonly PlanarFaceInfo[] = [
      {
        faceIndex: 2,
        frame: { origin: [0, 0, 5], xAxis: [1, 0, 0], yAxis: [0, 1, 0], normal: [0, 0, 1] },
        area: 25,
        faceHash: 101,
      },
    ];
    const pPlanar = client.inspectPlanarFaces('feat-1');
    expect(worker.posted[4]).toEqual({ id: 5, type: 'INSPECT_PLANAR_FACES', featureId: 'feat-1' });
    worker.emitMessage({
      id: 5,
      ok: true,
      type: 'PLANAR_FACES_INSPECTED',
      featureId: 'feat-1',
      faces: planarFaces,
    });
    expect(await pPlanar).toEqual(planarFaces);

    const edges: readonly EdgeDescriptor[] = [
      {
        edgeIndex: 0,
        topoTag: 'feat-1:e:0',
        curveKind: 'line',
        midPoint: [1, 0, 0],
        tangent: [1, 0, 0],
        length: 2,
        adjacentFaceIndices: [0, 1],
        isSeam: false,
      },
    ];
    const pEdges = client.inspectEdges('feat-1');
    expect(worker.posted[5]).toEqual({ id: 6, type: 'INSPECT_EDGES', featureId: 'feat-1' });
    worker.emitMessage({ id: 6, ok: true, type: 'EDGES_INSPECTED', featureId: 'feat-1', edges });
    expect(await pEdges).toEqual(edges);

    const faces: readonly FaceDescriptor[] = [
      {
        faceIndex: 0,
        topoTag: 'feat-1:f:0',
        surfaceKind: 'plane',
        normal: [0, 0, 1],
        centroid: [0, 0, 5],
        area: 25,
      },
    ];
    const pFaces = client.inspectFaces('feat-1');
    expect(worker.posted[6]).toEqual({ id: 7, type: 'INSPECT_FACES', featureId: 'feat-1' });
    worker.emitMessage({ id: 7, ok: true, type: 'FACES_INSPECTED', featureId: 'feat-1', faces });
    expect(await pFaces).toEqual(faces);
  });

  it('rejects with CadWorkerError when worker returns topologyError or migrationError, and plain Error otherwise', async () => {
    const client = new CadWorkerClient();
    const worker = latestWorker();

    // 1) topologyError
    const pTopo = client.execute({ type: 'SET_PRECISION_PROFILE', profile: 'machining' });
    const topoDetails: WorkerTopologyErrorDetails = {
      code: 'MISSING_TOPOLOGY_REF',
      faultyEdgeTags: ['box:e:4'],
      featureId: 'chamfer-2',
    };
    worker.emitMessage({
      id: 1,
      ok: false,
      error: 'Edge reference missing',
      topologyError: topoDetails,
    });
    await expect(pTopo).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof CadWorkerError &&
        err.message === 'Edge reference missing' &&
        err.topologyError?.code === 'MISSING_TOPOLOGY_REF' &&
        err.migrationError === undefined
      );
    });

    // 2) migrationError
    const pMig = client.loadDocument('{"schemaVersion":999}');
    const migDetails: WorkerMigrationErrorDetails = {
      code: 'UNSUPPORTED_FUTURE_VERSION',
      sourceVersion: 999,
      targetVersion: 3,
    };
    worker.emitMessage({
      id: 2,
      ok: false,
      error: 'Future schema unsupported',
      migrationError: migDetails,
    });
    await expect(pMig).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof CadWorkerError &&
        err.message === 'Future schema unsupported' &&
        err.migrationError?.code === 'UNSUPPORTED_FUTURE_VERSION' &&
        err.migrationError.sourceVersion === 999 &&
        err.topologyError === undefined
      );
    });

    // 3) Plain Error (no structured details)
    const pPlain = client.undo();
    worker.emitMessage({
      id: 3,
      ok: false,
      error: 'Nothing to undo',
    });
    await expect(pPlain).rejects.toSatisfy((err: unknown) => {
      return err instanceof Error && !(err instanceof CadWorkerError) && err.message === 'Nothing to undo';
    });
  });

  it('rejects with Unexpected worker response type on every mismatched RPC response', async () => {
    const client = new CadWorkerClient();
    const worker = latestWorker();

    const calls: Array<() => Promise<unknown>> = [
      () => client.init(),
      () => client.execute({ type: 'SET_PRECISION_PROFILE', profile: 'machining' }),
      () => client.undo(),
      () => client.redo(),
      () => client.serializeDocument(),
      () => client.loadDocument('{}'),
      () => client.exportStep(),
      () => client.inspectPlanarFaces('f-1'),
      () => client.inspectEdges('f-1'),
      () => client.inspectFaces('f-1'),
      () => client.solveSketchPreview(makeSketchPayload(1)),
    ];

    for (let i = 0; i < calls.length; i++) {
      const id = i + 1;
      const promise = calls[i]!();
      // Respond with DISPOSED (never valid for any of the above)
      worker.emitMessage({ id, ok: true, type: 'DISPOSED' });
      await expect(promise).rejects.toThrow('Unexpected worker response type: DISPOSED');
    }
  });

  it('coalesces concurrent solveSketchPreview calls with single-slot latest-wins semantics', async () => {
    const client = new CadWorkerClient();
    const worker = latestWorker();

    const p1 = client.solveSketchPreview(makeSketchPayload(10, true));
    const p2 = client.solveSketchPreview(makeSketchPayload(20));
    const p3 = client.solveSketchPreview(makeSketchPayload(30));
    const p4 = client.solveSketchPreview(makeSketchPayload(40, true));

    // Only p1 should have been sent to the worker while in flight
    expect(worker.posted).toHaveLength(1);
    expect(worker.posted[0]).toMatchObject({
      id: 1,
      type: 'SOLVE_SKETCH_PREVIEW',
      precisionProfile: 'horology',
      dragTarget: { pointId: 'pt-1', targetX: 10, targetY: 5 },
      extractProfiles: true,
    });

    // Superseded slots p2 and p3 must already resolve cleanly to null
    await expect(p2).resolves.toBeNull();
    await expect(p3).resolves.toBeNull();

    // Complete p1 -> triggers automatic dispatch of latest slot p4
    const profiles: readonly SketchProfileRegion[] = [];
    const res1 = makeSolveResult(10);
    worker.emitMessage({
      id: 1,
      ok: true,
      type: 'SKETCH_SOLVED',
      solveResult: res1,
      profiles,
      durationMs: 0.8,
    });

    expect(await p1).toEqual({ solveResult: res1, profiles, durationMs: 0.8 });

    // Microtask flush lets .then().catch().finally() chain dispatch p4
    await Promise.resolve();
    await Promise.resolve();
    expect(worker.posted).toHaveLength(2);
    expect(worker.posted[1]).toMatchObject({
      id: 2,
      type: 'SOLVE_SKETCH_PREVIEW',
      dragTarget: { pointId: 'pt-1', targetX: 40, targetY: 5 },
    });

    const res4 = makeSolveResult(40);
    worker.emitMessage({
      id: 2,
      ok: true,
      type: 'SKETCH_SOLVED',
      solveResult: res4,
      profiles: null,
      durationMs: 1.2,
    });
    expect(await p4).toEqual({ solveResult: res4, profiles: null, durationMs: 1.2 });
  });

  it('continues draining queued solveSketchPreview slot even when in-flight solve errors', async () => {
    const client = new CadWorkerClient();
    const worker = latestWorker();

    const p1 = client.solveSketchPreview(makeSketchPayload(1));
    const p2 = client.solveSketchPreview(makeSketchPayload(2));

    expect(worker.posted).toHaveLength(1);
    expect('dragTarget' in worker.posted[0]!).toBe(false);
    expect('extractProfiles' in worker.posted[0]!).toBe(false);

    worker.emitMessage({ id: 1, ok: false, error: 'Solver diverged' });
    await expect(p1).rejects.toThrow('Solver diverged');

    // p2 should be dispatched via .finally()
    await Promise.resolve();
    await Promise.resolve();
    expect(worker.posted).toHaveLength(2);

    const res2 = makeSolveResult(2);
    worker.emitMessage({
      id: 2,
      ok: true,
      type: 'SKETCH_SOLVED',
      solveResult: res2,
      profiles: null,
      durationMs: 0.5,
    });
    expect(await p2).toEqual({ solveResult: res2, profiles: null, durationMs: 0.5 });
  });

  it('rejects all pending requests and queued sketch solves on worker error and messageerror events', async () => {
    // 1) worker 'error' event
    const clientA = new CadWorkerClient();
    const workerA = latestWorker();

    const pendingExec = clientA.undo();
    const inFlightSolve = clientA.solveSketchPreview(makeSketchPayload(5));
    const queuedSolve = clientA.solveSketchPreview(makeSketchPayload(6));

    workerA.emitError('WASM OOM trap');

    await expect(pendingExec).rejects.toThrow('CAD worker error: WASM OOM trap');
    await expect(inFlightSolve).rejects.toThrow('CAD worker error: WASM OOM trap');
    await expect(queuedSolve).rejects.toThrow('CAD worker error: WASM OOM trap');

    // Client resets #inFlightSketchSolve on error so a subsequent solve can still be dispatched
    const afterRecover = clientA.solveSketchPreview(makeSketchPayload(7));
    expect(workerA.posted.at(-1)?.type).toBe('SOLVE_SKETCH_PREVIEW');
    workerA.emitMessage({
      id: workerA.posted.at(-1)!.id,
      ok: true,
      type: 'SKETCH_SOLVED',
      solveResult: makeSolveResult(7),
      profiles: null,
      durationMs: 0.3,
    });
    expect((await afterRecover)?.durationMs).toBe(0.3);

    // 2) worker 'messageerror' event
    const clientB = new CadWorkerClient();
    const workerB = latestWorker();

    const pPending = clientB.redo();
    const pSolve1 = clientB.solveSketchPreview(makeSketchPayload(8));
    const pSolve2 = clientB.solveSketchPreview(makeSketchPayload(9));

    workerB.emitMessageError();

    await expect(pPending).rejects.toThrow('CAD worker message deserialization failed');
    await expect(pSolve1).rejects.toThrow('CAD worker message deserialization failed');
    await expect(pSolve2).rejects.toThrow('CAD worker message deserialization failed');
  });

  it('cleans up queued solves, rejects remaining pending requests, terminates worker, and rejects post-dispose calls', async () => {
    const client = new CadWorkerClient();
    const worker = latestWorker();

    const pendingUndo = client.undo();
    const inFlightSolve = client.solveSketchPreview(makeSketchPayload(10));
    const queuedSolve = client.solveSketchPreview(makeSketchPayload(20));

    const disposePromise = client.dispose();

    // Queued solve resolves to null immediately on dispose()
    await expect(queuedSolve).resolves.toBeNull();

    const disposeReq = worker.posted.find((m) => m.type === 'DISPOSE');
    expect(disposeReq).toBeDefined();
    worker.emitMessage({ id: disposeReq!.id, ok: true, type: 'DISPOSED' });

    await disposePromise;
    expect(worker.terminated).toBe(true);

    // Unanswered pending requests are rejected on dispose
    await expect(pendingUndo).rejects.toThrow('CadWorkerClient disposed');
    await expect(inFlightSolve).rejects.toThrow('CadWorkerClient disposed');

    // Second dispose() is an idempotent no-op
    const postedBefore = worker.posted.length;
    await expect(client.dispose()).resolves.toBeUndefined();
    expect(worker.posted).toHaveLength(postedBefore);

    // Post-dispose calls reject immediately without posting to worker
    await expect(client.undo()).rejects.toThrow('CadWorkerClient has been terminated');
    await expect(client.solveSketchPreview(makeSketchPayload(30))).rejects.toThrow(
      'CadWorkerClient has been terminated',
    );
    expect(worker.posted).toHaveLength(postedBefore);
  });

  it('still terminates worker and marks client terminated when DISPOSE request fails', async () => {
    const client = new CadWorkerClient();
    const worker = latestWorker();

    const disposePromise = client.dispose();
    const disposeReq = worker.posted[0]!;
    expect(disposeReq.type).toBe('DISPOSE');
    worker.emitMessage({ id: disposeReq.id, ok: false, error: 'Dispose failed' });

    await expect(disposePromise).rejects.toThrow('Dispose failed');
    expect(worker.terminated).toBe(true);
    await expect(client.init()).rejects.toThrow('CadWorkerClient has been terminated');
  });
});
