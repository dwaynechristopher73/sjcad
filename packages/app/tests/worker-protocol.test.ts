import { describe, expect, expectTypeOf, it } from 'vitest';
import type {
  DocumentCommand,
  DocumentEvaluation,
  DocumentMigrationErrorCode,
  EdgeDescriptor,
  FaceDescriptor,
  PlanarFaceInfo,
  SketchConstraint,
  SketchEntity,
  SketchProfileRegion,
  SketchSolveResult,
  TopologyErrorCode,
} from '@sjcad/kernel';
import type {
  WorkerErrorResponse,
  WorkerMigrationErrorDetails,
  WorkerRequest,
  WorkerResponse,
  WorkerSuccessResponse,
  WorkerTopologyErrorDetails,
} from '../src/worker/protocol.js';

function makeMinimalEvaluation(): DocumentEvaluation {
  return {
    state: {
      schemaVersion: 3,
      name: 'Test Part',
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
    featureCount: 0,
    visibleFeatureCount: 0,
    totalVisibleVolume: 0,
    boundingBox: null,
    totalVertexCount: 0,
    totalTriangleCount: 0,
    canUndo: false,
    canRedo: false,
    lastAddedFeatureId: null,
  };
}

function makeMinimalSolveResult(): SketchSolveResult {
  return {
    status: 'fully_constrained',
    converged: true,
    dof: 0,
    rank: 0,
    variableCount: 0,
    equationCount: 0,
    maxResidual: 0,
    iterations: 1,
    entities: [],
    redundantConstraintIds: [],
    conflictingConstraintIds: [],
    underConstrainedPointIds: [],
    drivenValues: {},
  };
}

function describeRequestType(req: WorkerRequest): string {
  switch (req.type) {
    case 'INIT':
      return `INIT:${String(req.id)}`;
    case 'EXECUTE':
      return `EXECUTE:${req.command.type}`;
    case 'UNDO':
      return 'UNDO';
    case 'REDO':
      return 'REDO';
    case 'SERIALIZE_DOCUMENT':
      return 'SERIALIZE_DOCUMENT';
    case 'LOAD_DOCUMENT':
      return `LOAD_DOCUMENT:${String(req.json.length)}`;
    case 'EXPORT_STEP':
      return `EXPORT_STEP:${req.schema ?? 'default'}`;
    case 'INSPECT_PLANAR_FACES':
      return `INSPECT_PLANAR_FACES:${req.featureId}`;
    case 'INSPECT_EDGES':
      return `INSPECT_EDGES:${req.featureId}`;
    case 'INSPECT_FACES':
      return `INSPECT_FACES:${req.featureId}`;
    case 'SOLVE_SKETCH_PREVIEW':
      return `SOLVE_SKETCH_PREVIEW:${req.precisionProfile}`;
    case 'GET_STUDIO_METADATA':
      return 'GET_STUDIO_METADATA';
    case 'GET_VALID_REORDER_RANGE':
      return `GET_VALID_REORDER_RANGE:${req.featureId}`;
    case 'RUN_UNROLL_SQUISH':
      return `RUN_UNROLL_SQUISH:${req.params.surfacePreset}`;
    case 'BUILD_LEATHER_PATTERN':
      return `BUILD_LEATHER_PATTERN:${req.params.kind}`;
    case 'RUN_LEATHER_NESTING':
      return `RUN_LEATHER_NESTING:${req.params.grainLock}`;
    case 'EXPORT_TIER1_2D':
      return `EXPORT_TIER1_2D:${req.params.format}`;
    case 'EXPORT_TIER1_3D':
      return `EXPORT_TIER1_3D:${req.params.format}`;
    case 'VALIDATE_CLICKER_DIE_BATCH':
      return 'VALIDATE_CLICKER_DIE_BATCH';
    case 'PREVIEW_NURBS_SURFACE':
      return `PREVIEW_NURBS_SURFACE:${req.preset}`;
    case 'RUN_SURFACE_ANALYSIS':
      return `RUN_SURFACE_ANALYSIS:${req.params.mode}`;
    case 'BUILD_INSTANCED_PREVIEW':
      return `BUILD_INSTANCED_PREVIEW:${String(req.instanceCount ?? 500)}`;
    case 'LOAD_ASSEMBLY_PRESET':
      return `LOAD_ASSEMBLY_PRESET:${req.presetId}`;
    case 'UPDATE_ASSEMBLY_INSTANCE':
      return `UPDATE_ASSEMBLY_INSTANCE:${req.parentAssemblyId}:${req.instanceId}`;
    case 'EXPORT_ASSEMBLY_STEP':
      return `EXPORT_ASSEMBLY_STEP:${req.schema ?? 'AP242'}`;
    case 'CLEAR_ASSEMBLY':
      return 'CLEAR_ASSEMBLY';
    case 'SOLVE_ASSEMBLY_MATES':
      return `SOLVE_ASSEMBLY_MATES:${String(req.mates?.length ?? 0)}`;
    case 'RUN_ASSEMBLY_INTERFERENCE':
      return `RUN_ASSEMBLY_INTERFERENCE:${String(req.clearanceLimitMm ?? 0)}`;
    case 'EVALUATE_ASSEMBLY_EXPLODE':
      return `EVALUATE_ASSEMBLY_EXPLODE:${String(req.factor)}:${req.strategy ?? 'auto'}`;
    case 'BUILD_SHEET_METAL_PREVIEW':
      return `BUILD_SHEET_METAL_PREVIEW:${req.params.preset}`;
    case 'CLEAR_SHEET_METAL_PREVIEW':
      return 'CLEAR_SHEET_METAL_PREVIEW';
    case 'EXPORT_SHEET_METAL_FLAT':
      return `EXPORT_SHEET_METAL_FLAT:${req.format}`;
    case 'GENERATE_HLR_PREVIEW':
      return `GENERATE_HLR_PREVIEW:${req.params.convention}`;
    case 'EXPORT_HLR_OR_SETUP_PACKAGE':
      return `EXPORT_HLR_OR_SETUP_PACKAGE:${req.format}`;
    case 'BUILD_HOROLOGY_PART':
      return `BUILD_HOROLOGY_PART:${req.params.kind}`;
    case 'CLEAR_HOROLOGY_PREVIEW':
      return 'CLEAR_HOROLOGY_PREVIEW';
    case 'EXPORT_HOROLOGY_STEP':
      return `EXPORT_HOROLOGY_STEP:${req.schema ?? 'AP242'}`;
    case 'EVALUATE_HOROLOGY_FITS':
      return `EVALUATE_HOROLOGY_FITS:${req.params.screwDesignation}`;
    case 'BUILD_HG2_PAIR':
      return `BUILD_HG2_PAIR:${String(req.params?.moduleMm ?? 0.05)}`;
    case 'RUN_HG2_MESH_CYCLE':
      return `RUN_HG2_MESH_CYCLE:${String(req.steps ?? 12)}`;
    case 'EXPORT_HG2_HANDOFF':
      return `EXPORT_HG2_HANDOFF:${req.schema ?? 'AP242'}`;
    case 'GENERATE_CAM_TOOLPATH':
      return `GENERATE_CAM_TOOLPATH:${req.params.strategy}`;
    case 'RUN_CAM_SIMULATION':
      return `RUN_CAM_SIMULATION:${req.params.engine}`;
    case 'POST_PROCESS_CAM_PROGRAM':
      return `POST_PROCESS_CAM_PROGRAM:${req.params.dialect}`;
    case 'CLEAR_CAM_OVERLAY':
      return 'CLEAR_CAM_OVERLAY';
    case 'IMPORT_CONFIGURATION_CSV':
      return `IMPORT_CONFIGURATION_CSV:${req.params.preset ?? req.params.mode ?? 'replace'}`;
    case 'EXPORT_CONFIGURATION_CSV':
      return 'EXPORT_CONFIGURATION_CSV';
    case 'BATCH_EXPORT_CONFIGURATIONS':
      return `BATCH_EXPORT_CONFIGURATIONS:${req.params.formats.join(',')}`;
    case 'VERIFY_MACHINE_ARTIFACT':
      return `VERIFY_MACHINE_ARTIFACT:${req.params.machinePresetId}:${req.params.format}`;
    case 'GENERATE_CALIBRATION_COUPON':
      return `GENERATE_CALIBRATION_COUPON:${req.params.couponId}`;
    case 'EVALUATE_MATERIAL_COMPENSATION':
      return `EVALUATE_MATERIAL_COMPENSATION:${req.params.materialId ?? 'none'}`;
    case 'DISPOSE':
      return 'DISPOSE';
  }
}

function describeSuccessResponse(res: WorkerSuccessResponse): string {
  switch (res.type) {
    case 'EVALUATED':
      return `EVALUATED:${String(res.evaluation.featureCount)}`;
    case 'STEP_EXPORTED':
      return `STEP_EXPORTED:${String(res.stepText.length)}`;
    case 'PLANAR_FACES_INSPECTED':
      return `PLANAR_FACES_INSPECTED:${res.featureId}:${String(res.faces.length)}`;
    case 'EDGES_INSPECTED':
      return `EDGES_INSPECTED:${res.featureId}:${String(res.edges.length)}`;
    case 'FACES_INSPECTED':
      return `FACES_INSPECTED:${res.featureId}:${String(res.faces.length)}`;
    case 'SKETCH_SOLVED':
      return `SKETCH_SOLVED:${res.solveResult.status}:${String(res.durationMs)}`;
    case 'DOCUMENT_SERIALIZED':
      return `DOCUMENT_SERIALIZED:v${String(res.schemaVersion)}`;
    case 'STUDIO_METADATA':
      return `STUDIO_METADATA:${String(res.metadata.hides.length)}`;
    case 'VALID_REORDER_RANGE':
      return `VALID_REORDER_RANGE:${res.featureId}:${String(res.minTargetIndex)}..${String(res.maxTargetIndex)}`;
    case 'UNROLL_SQUISH_RESULT':
      return `UNROLL_SQUISH_RESULT:${res.result.algorithmUsed}`;
    case 'LEATHER_PATTERN_BUILT':
      return `LEATHER_PATTERN_BUILT:${res.result.kind}`;
    case 'LEATHER_NESTING_RESULT':
      return `LEATHER_NESTING_RESULT:${String(res.result.placedCount)}`;
    case 'TIER1_2D_EXPORTED':
      return `TIER1_2D_EXPORTED:${res.result.format}`;
    case 'TIER1_3D_EXPORTED':
      return `TIER1_3D_EXPORTED:${res.result.format}`;
    case 'CLICKER_DIE_BATCH_VALIDATED':
      return `CLICKER_DIE_BATCH_VALIDATED:${res.result.report.tonnageStatus}`;
    case 'NURBS_SURFACE_PREVIEWED':
      return `NURBS_SURFACE_PREVIEWED:${res.result.preset}`;
    case 'SURFACE_ANALYSIS_RESULT':
      return `SURFACE_ANALYSIS_RESULT:${res.result.mode}`;
    case 'INSTANCED_PREVIEW_BUILT':
      return `INSTANCED_PREVIEW_BUILT:${String(res.result.totalInstances)}`;
    case 'ASSEMBLY_UPDATED':
      return `ASSEMBLY_UPDATED:${res.result.presetId}:${String(res.result.totalInstances)}`;
    case 'ASSEMBLY_STEP_EXPORTED':
      return `ASSEMBLY_STEP_EXPORTED:${res.result.schema}:${String(res.result.bytes)}`;
    case 'ASSEMBLY_CLEARED':
      return 'ASSEMBLY_CLEARED';
    case 'ASSEMBLY_MATES_SOLVED':
      return `ASSEMBLY_MATES_SOLVED:${res.result.status}`;
    case 'ASSEMBLY_INTERFERENCE_RESULT':
      return `ASSEMBLY_INTERFERENCE_RESULT:${String(res.result.interferenceCount)}`;
    case 'ASSEMBLY_EXPLODE_EVALUATED':
      return `ASSEMBLY_EXPLODE_EVALUATED:${String(res.result.factor)}:${String(res.result.poses.length)}`;
    case 'SHEET_METAL_PREVIEW_BUILT':
      return `SHEET_METAL_PREVIEW_BUILT:${res.result.preset}`;
    case 'SHEET_METAL_PREVIEW_CLEARED':
      return 'SHEET_METAL_PREVIEW_CLEARED';
    case 'SHEET_METAL_FLAT_EXPORTED':
      return `SHEET_METAL_FLAT_EXPORTED:${res.result.filename}`;
    case 'HLR_PREVIEW_GENERATED':
      return `HLR_PREVIEW_GENERATED:${String(res.result.views.length)}`;
    case 'HLR_PACKAGE_EXPORTED':
      return `HLR_PACKAGE_EXPORTED:${res.result.filename}`;
    case 'HOROLOGY_PART_BUILT':
      return `HOROLOGY_PART_BUILT:${res.result.kind}`;
    case 'HOROLOGY_PREVIEW_CLEARED':
      return 'HOROLOGY_PREVIEW_CLEARED';
    case 'HOROLOGY_STEP_EXPORTED':
      return `HOROLOGY_STEP_EXPORTED:${res.result.filename}`;
    case 'HOROLOGY_FITS_EVALUATED':
      return `HOROLOGY_FITS_EVALUATED:${res.result.screw.designation}`;
    case 'HG2_PAIR_BUILT':
      return `HG2_PAIR_BUILT:${String(res.result.totalInstances)}`;
    case 'HG2_MESH_CYCLE_RESULT':
      return `HG2_MESH_CYCLE_RESULT:${String(res.result.interferenceStepCount)}`;
    case 'HG2_HANDOFF_EXPORTED':
      return `HG2_HANDOFF_EXPORTED:${res.result.bundleFilename}`;
    case 'CAM_TOOLPATH_GENERATED':
      return `CAM_TOOLPATH_GENERATED:${res.result.strategy}`;
    case 'CAM_SIMULATION_COMPLETE':
      return `CAM_SIMULATION_COMPLETE:${res.result.engine}`;
    case 'CAM_POST_PROCESSED':
      return `CAM_POST_PROCESSED:${res.result.dialect}`;
    case 'CAM_OVERLAY_CLEARED':
      return 'CAM_OVERLAY_CLEARED';
    case 'CONFIGURATION_CSV_EXPORTED':
      return `CONFIGURATION_CSV_EXPORTED:${res.result.filename}`;
    case 'CONFIGURATIONS_BATCH_EXPORTED':
      return `CONFIGURATIONS_BATCH_EXPORTED:${res.result.zipFilename}`;
    case 'MACHINE_ARTIFACT_VERIFIED':
      return `MACHINE_ARTIFACT_VERIFIED:${res.result.report.overallStatus}`;
    case 'CALIBRATION_COUPON_GENERATED':
      return `CALIBRATION_COUPON_GENERATED:${res.result.couponId}`;
    case 'MATERIAL_COMPENSATION_EVALUATED':
      return `MATERIAL_COMPENSATION_EVALUATED:${res.result.evaluation.materialId}`;
    case 'DISPOSED':
      return 'DISPOSED';
  }
}

describe('worker/protocol contracts', () => {
  it('supports all 12 WorkerRequest variants and preserves structured-clone fidelity', () => {
    const command: DocumentCommand = {
      type: 'SET_PRECISION_PROFILE',
      profile: 'horology',
    };
    const entities: readonly SketchEntity[] = [
      { id: 'pt-1', kind: 'point', x: 0, y: 0, construction: false },
    ];
    const constraints: readonly SketchConstraint[] = [
      { id: 'c-1', kind: 'fix', pointId: 'pt-1', x: 0, y: 0, driving: true },
    ];

    const requests: readonly WorkerRequest[] = [
      {
        id: 1,
        type: 'INIT',
        initialFeatures: [],
        documentName: 'Watch Plate',
        precisionProfile: 'horology',
      },
      {
        id: 2,
        type: 'INIT',
        initialDocumentJson: '{"schemaVersion":3}',
      },
      { id: 3, type: 'EXECUTE', command },
      { id: 4, type: 'UNDO' },
      { id: 5, type: 'REDO' },
      { id: 6, type: 'SERIALIZE_DOCUMENT' },
      { id: 7, type: 'LOAD_DOCUMENT', json: '{"schemaVersion":3}' },
      { id: 8, type: 'EXPORT_STEP', featureId: 'feat-1', schema: 'AP242' },
      { id: 9, type: 'INSPECT_PLANAR_FACES', featureId: 'feat-1' },
      { id: 10, type: 'INSPECT_EDGES', featureId: 'feat-1' },
      { id: 11, type: 'INSPECT_FACES', featureId: 'feat-1' },
      {
        id: 12,
        type: 'SOLVE_SKETCH_PREVIEW',
        entities,
        constraints,
        precisionProfile: 'leather',
        dragTarget: { pointId: 'pt-1', targetX: 12.5, targetY: -3.25 },
        extractProfiles: true,
      },
      { id: 13, type: 'DISPOSE' },
    ];

    expect(requests.map(describeRequestType)).toEqual([
      'INIT:1',
      'INIT:2',
      'EXECUTE:SET_PRECISION_PROFILE',
      'UNDO',
      'REDO',
      'SERIALIZE_DOCUMENT',
      'LOAD_DOCUMENT:19',
      'EXPORT_STEP:AP242',
      'INSPECT_PLANAR_FACES:feat-1',
      'INSPECT_EDGES:feat-1',
      'INSPECT_FACES:feat-1',
      'SOLVE_SKETCH_PREVIEW:leather',
      'DISPOSE',
    ]);

    for (const req of requests) {
      expect(structuredClone(req)).toEqual(req);
    }
  });

  it('supports all 8 WorkerSuccessResponse variants with ok=true discriminant', () => {
    const planarFace: PlanarFaceInfo = {
      faceIndex: 0,
      frame: {
        origin: [0, 0, 10],
        xAxis: [1, 0, 0],
        yAxis: [0, 1, 0],
        normal: [0, 0, 1],
      },
      area: 100,
      faceHash: 42,
    };
    const edge: EdgeDescriptor = {
      edgeIndex: 0,
      topoTag: 'feat-1:e:0',
      curveKind: 'line',
      midPoint: [5, 0, 0],
      tangent: [1, 0, 0],
      length: 10,
      adjacentFaceIndices: [0, 1],
      isSeam: false,
    };
    const face: FaceDescriptor = {
      faceIndex: 0,
      topoTag: 'feat-1:f:0',
      surfaceKind: 'plane',
      normal: [0, 0, 1],
      centroid: [5, 5, 10],
      area: 100,
    };
    const profiles: readonly SketchProfileRegion[] = [];

    const responses: readonly WorkerSuccessResponse[] = [
      { id: 1, ok: true, type: 'EVALUATED', evaluation: makeMinimalEvaluation() },
      { id: 2, ok: true, type: 'STEP_EXPORTED', stepText: 'ISO-10303-21;' },
      { id: 3, ok: true, type: 'PLANAR_FACES_INSPECTED', featureId: 'feat-1', faces: [planarFace] },
      { id: 4, ok: true, type: 'EDGES_INSPECTED', featureId: 'feat-1', edges: [edge] },
      { id: 5, ok: true, type: 'FACES_INSPECTED', featureId: 'feat-1', faces: [face] },
      {
        id: 6,
        ok: true,
        type: 'SKETCH_SOLVED',
        solveResult: makeMinimalSolveResult(),
        profiles,
        durationMs: 1.75,
      },
      { id: 7, ok: true, type: 'DOCUMENT_SERIALIZED', json: '{}', schemaVersion: 3 },
      { id: 8, ok: true, type: 'DISPOSED' },
    ];

    expect(responses.every((r) => r.ok)).toBe(true);
    expect(responses.map(describeSuccessResponse)).toEqual([
      'EVALUATED:0',
      'STEP_EXPORTED:13',
      'PLANAR_FACES_INSPECTED:feat-1:1',
      'EDGES_INSPECTED:feat-1:1',
      'FACES_INSPECTED:feat-1:1',
      'SKETCH_SOLVED:fully_constrained:1.75',
      'DOCUMENT_SERIALIZED:v3',
      'DISPOSED',
    ]);

    for (const res of responses) {
      expect(structuredClone(res)).toEqual(res);
    }
  });

  it('narrows WorkerResponse cleanly on ok discriminant for success and error payloads', () => {
    const okRes: WorkerResponse = { id: 1, ok: true, type: 'DISPOSED' };
    const errRes: WorkerResponse = {
      id: 2,
      ok: false,
      error: 'Fillet failed on selected edge',
      topologyError: {
        code: 'FAULTY_EDGES',
        faultyEdgeIndices: [0, 3],
        faultyEdgeTags: ['box-1:e:0', 'box-1:e:3'],
        featureId: 'fillet-2',
      },
    };

    const summarize = (res: WorkerResponse): string => {
      if (res.ok) {
        expectTypeOf(res).toEqualTypeOf<WorkerSuccessResponse>();
        return `OK:${res.type}`;
      }
      expectTypeOf(res).toEqualTypeOf<WorkerErrorResponse>();
      return `ERR:${res.topologyError?.code ?? res.migrationError?.code ?? 'GENERIC'}`;
    };

    expect(summarize(okRes)).toBe('OK:DISPOSED');
    expect(summarize(errRes)).toBe('ERR:FAULTY_EDGES');
  });

  it('enforces structured WorkerTopologyErrorDetails for every TopologyErrorCode', () => {
    const codes: readonly TopologyErrorCode[] = [
      'MISSING_TOPOLOGY_REF',
      'FAULTY_EDGES',
      'INVALID_SOLID_OPERATION',
    ];

    const payloads: readonly WorkerTopologyErrorDetails[] = codes.map((code, idx) => ({
      code,
      faultyEdgeIndices: [idx],
      faultyEdgeTags: [`feat-${String(idx)}:e:0`],
      featureId: `feat-${String(idx)}`,
    }));

    expect(payloads.map((p) => p.code)).toEqual(codes);
    for (const details of payloads) {
      const errorResponse: WorkerErrorResponse = {
        id: 10,
        ok: false,
        error: `Topology error: ${details.code}`,
        topologyError: details,
      };
      expect(structuredClone(errorResponse)).toEqual(errorResponse);
    }

    const minimal: WorkerTopologyErrorDetails = { code: 'INVALID_SOLID_OPERATION' };
    expect(minimal.faultyEdgeIndices).toBeUndefined();
    expect(minimal.faultyEdgeTags).toBeUndefined();
    expect(minimal.featureId).toBeUndefined();
  });

  it('enforces structured WorkerMigrationErrorDetails for every DocumentMigrationErrorCode', () => {
    const codes: readonly DocumentMigrationErrorCode[] = [
      'INVALID_JSON',
      'INVALID_SCHEMA',
      'UNSUPPORTED_FUTURE_VERSION',
      'MIGRATION_FAILED',
    ];

    const payloads: readonly WorkerMigrationErrorDetails[] = codes.map((code, idx) => ({
      code,
      sourceVersion: idx + 1,
      targetVersion: 3,
    }));

    expect(payloads.map((p) => p.code)).toEqual(codes);
    for (const details of payloads) {
      const errorResponse: WorkerErrorResponse = {
        id: 20,
        ok: false,
        error: `Migration error: ${details.code}`,
        migrationError: details,
      };
      expect(structuredClone(errorResponse)).toEqual(errorResponse);
    }

    const minimal: WorkerMigrationErrorDetails = { code: 'INVALID_JSON' };
    expect(minimal.sourceVersion).toBeUndefined();
    expect(minimal.targetVersion).toBeUndefined();
  });
});
