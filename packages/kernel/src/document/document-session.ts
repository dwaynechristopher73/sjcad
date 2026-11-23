import type {
  BoundingBox,
  BRepKernel,
  ChamferEdgeSpec,
  FilletEdgeSpec,
  PlanarFaceInfo,
  ShapeId,
  StandaloneBooleanOp,
  StepExportOptions,
  TessellatedMeshWithFaces,
  TessellationOptions,
  Vec3,
} from '../port/brep-kernel.js';
import {
  getPrecisionProfile,
  PRECISION_PROFILES,
  type PrecisionProfile,
  type PrecisionProfileId,
} from '../precision/precision-profile.js';
import {
  resolveOriginPlaneFrame,
  type SketchPlaneFrame,
  type SketchPointEntity,
  type Vec2,
} from '../sketch/sketch-schema.js';
import {
  extractSketchProfiles,
  type SketchProfileId,
  type SketchProfileRegion,
} from '../sketch/profile-extractor.js';
import { createDoglegSketchSolver } from '../sketch/solver/dogleg-solver.js';
import type { SketchSolver, SketchSolveResult } from '../sketch/solver/sketch-solver.js';
import {
  attachEdgeTags,
  attachFaceTags,
  buildPrimitiveTopologyTags,
  buildSweepTopologyTags,
  mergeTopologyTagTables,
  propagateTopologyTags,
  resolveEdgeSelector,
  resolveFaceSelector,
  TopologyOperationError,
  type EdgeDescriptor,
  type FaceDescriptor,
  type TopologyTagTable,
} from '../topology/topology-naming.js';
import {
  cloneBoundingBox,
  cloneDocumentState,
  cloneFeatureNode,
  defaultFeatureName,
  getFeatureSignature,
  mergeBoundingBoxes,
  normalizeBooleanParams,
  normalizeBoxParams,
  normalizeChamferParams,
  normalizeCylinderParams,
  normalizeExtrudeParams,
  normalizeFilletParams,
  normalizeRevolveParams,
  normalizeShellParams,
  normalizeSketchParams,
  normalizeSphereParams,
  type BooleanFeatureParams,
  type BooleanOperationKind,
  type ChamferFeatureParams,
  type DocumentCommand,
  type DocumentEvaluation,
  type DocumentState,
  type DocumentStepExportOptions,
  type EvaluatedFeature,
  type ExtrudeFeatureParams,
  type FeatureId,
  type FeatureInput,
  type FeatureNode,
  type FeatureUpdatePatch,
  type FilletFeatureParams,
  type RevolveFeatureParams,
  type ShellFeatureParams,
} from './feature-schema.js';

/** Configuration options for creating a DocumentSession. */
export interface DocumentSessionOptions {
  readonly documentName?: string | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  readonly tessellationOptions?: TessellationOptions | undefined;
}

interface CachedBody {
  readonly signature: string;
  readonly shapeId: ShapeId;
  readonly volume: number;
  readonly boundingBox: BoundingBox;
  readonly topology: TopologyTagTable;
}

interface CachedSketch {
  readonly signature: string;
  readonly frame: SketchPlaneFrame;
  readonly solveResult: SketchSolveResult;
  readonly profiles: readonly SketchProfileRegion[];
}

interface BuiltSolidResult {
  readonly shapeId: ShapeId;
  readonly topology: TopologyTagTable;
}

function point2DTo3D(frame: SketchPlaneFrame, pt: Vec2): Vec3 {
  return [
    frame.origin[0] + pt[0] * frame.xAxis[0] + pt[1] * frame.yAxis[0],
    frame.origin[1] + pt[0] * frame.xAxis[1] + pt[1] * frame.yAxis[1],
    frame.origin[2] + pt[0] * frame.xAxis[2] + pt[1] * frame.yAxis[2],
  ];
}

function vector2DTo3D(frame: SketchPlaneFrame, v: Vec2): Vec3 {
  const vx = v[0] * frame.xAxis[0] + v[1] * frame.yAxis[0];
  const vy = v[0] * frame.xAxis[1] + v[1] * frame.yAxis[1];
  const vz = v[0] * frame.xAxis[2] + v[1] * frame.yAxis[2];
  const len = Math.hypot(vx, vy, vz);
  if (len <= 1e-12) {
    throw new RangeError('2D direction vector must have non-zero length');
  }
  return [vx / len, vy / len, vz / len];
}

function scaleVec3(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function offsetFrameAlongNormal(frame: SketchPlaneFrame, offset: number): SketchPlaneFrame {
  if (offset === 0) {
    return frame;
  }
  return {
    origin: [
      frame.origin[0] + offset * frame.normal[0],
      frame.origin[1] + offset * frame.normal[1],
      frame.origin[2] + offset * frame.normal[2],
    ],
    xAxis: [frame.xAxis[0], frame.xAxis[1], frame.xAxis[2]],
    yAxis: [frame.yAxis[0], frame.yAxis[1], frame.yAxis[2]],
    normal: [frame.normal[0], frame.normal[1], frame.normal[2]],
  };
}

function projectBoundingBoxOntoAxis(
  bbox: BoundingBox,
  origin: Vec3,
  axis: Vec3,
): { readonly minT: number; readonly maxT: number } {
  const xs = [bbox.min[0], bbox.max[0]] as const;
  const ys = [bbox.min[1], bbox.max[1]] as const;
  const zs = [bbox.min[2], bbox.max[2]] as const;
  let minT = Number.POSITIVE_INFINITY;
  let maxT = Number.NEGATIVE_INFINITY;
  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        const t =
          (x - origin[0]) * axis[0] + (y - origin[1]) * axis[1] + (z - origin[2]) * axis[2];
        if (t < minT) minT = t;
        if (t > maxT) maxT = t;
      }
    }
  }
  return { minT, maxT };
}

function selectProfileRegions(
  profiles: readonly SketchProfileRegion[],
  requestedIds: readonly SketchProfileId[] | undefined,
  featureId: FeatureId,
): readonly SketchProfileRegion[] {
  if (requestedIds === undefined || requestedIds.length === 0) {
    if (profiles.length === 0) {
      throw new Error(`Feature "${featureId}" references a sketch with no closed profiles`);
    }
    return profiles;
  }
  const selected: SketchProfileRegion[] = [];
  for (const pid of requestedIds) {
    const match = profiles.find((p) => p.id === pid);
    if (match === undefined) {
      throw new Error(`Feature "${featureId}" references unknown sketch profile "${pid}"`);
    }
    selected.push(match);
  }
  return selected;
}

function mapBooleanKind(operation: Exclude<BooleanOperationKind, 'new'>): StandaloneBooleanOp {
  switch (operation) {
    case 'join':
      return 'union';
    case 'cut':
      return 'subtract';
    case 'intersect':
      return 'intersect';
  }
}

function buildFeatureNode(
  input: FeatureInput,
  id: FeatureId,
  fallbackName: string,
): FeatureNode {
  const trimmedName = input.name?.trim();
  const name = trimmedName !== undefined && trimmedName.length > 0 ? trimmedName : fallbackName;
  const visible = input.visible ?? true;

  switch (input.kind) {
    case 'box':
      return {
        id,
        name,
        kind: 'box',
        params: normalizeBoxParams(input.params),
        visible,
      };
    case 'cylinder':
      return {
        id,
        name,
        kind: 'cylinder',
        params: normalizeCylinderParams(input.params),
        visible,
      };
    case 'sphere':
      return {
        id,
        name,
        kind: 'sphere',
        params: normalizeSphereParams(input.params),
        visible,
      };
    case 'sketch':
      return {
        id,
        name,
        kind: 'sketch',
        params: normalizeSketchParams(input.params),
        visible,
      };
    case 'extrude':
      return {
        id,
        name,
        kind: 'extrude',
        params: normalizeExtrudeParams(input.params),
        visible,
      };
    case 'revolve':
      return {
        id,
        name,
        kind: 'revolve',
        params: normalizeRevolveParams(input.params),
        visible,
      };
    case 'fillet':
      return {
        id,
        name,
        kind: 'fillet',
        params: normalizeFilletParams(input.params),
        visible,
      };
    case 'chamfer':
      return {
        id,
        name,
        kind: 'chamfer',
        params: normalizeChamferParams(input.params),
        visible,
      };
    case 'shell':
      return {
        id,
        name,
        kind: 'shell',
        params: normalizeShellParams(input.params),
        visible,
      };
    case 'boolean':
      return {
        id,
        name,
        kind: 'boolean',
        params: normalizeBooleanParams(input.params),
        visible,
      };
  }
}

function applyFeaturePatch(existing: FeatureNode, patch: FeatureUpdatePatch): FeatureNode {
  if (existing.kind !== patch.kind) {
    throw new Error(
      `Cannot update feature "${existing.id}" of kind "${existing.kind}" with patch kind "${patch.kind}"`,
    );
  }
  const trimmedName = patch.name?.trim();
  const name = trimmedName !== undefined && trimmedName.length > 0 ? trimmedName : existing.name;

  switch (patch.kind) {
    case 'box':
      return {
        id: existing.id,
        name,
        kind: 'box',
        params: normalizeBoxParams(patch.params),
        visible: existing.visible,
      };
    case 'cylinder':
      return {
        id: existing.id,
        name,
        kind: 'cylinder',
        params: normalizeCylinderParams(patch.params),
        visible: existing.visible,
      };
    case 'sphere':
      return {
        id: existing.id,
        name,
        kind: 'sphere',
        params: normalizeSphereParams(patch.params),
        visible: existing.visible,
      };
    case 'sketch':
      return {
        id: existing.id,
        name,
        kind: 'sketch',
        params: normalizeSketchParams(patch.params),
        visible: existing.visible,
      };
    case 'extrude':
      return {
        id: existing.id,
        name,
        kind: 'extrude',
        params: normalizeExtrudeParams(patch.params),
        visible: existing.visible,
      };
    case 'revolve':
      return {
        id: existing.id,
        name,
        kind: 'revolve',
        params: normalizeRevolveParams(patch.params),
        visible: existing.visible,
      };
    case 'fillet':
      return {
        id: existing.id,
        name,
        kind: 'fillet',
        params: normalizeFilletParams(patch.params),
        visible: existing.visible,
      };
    case 'chamfer':
      return {
        id: existing.id,
        name,
        kind: 'chamfer',
        params: normalizeChamferParams(patch.params),
        visible: existing.visible,
      };
    case 'shell':
      return {
        id: existing.id,
        name,
        kind: 'shell',
        params: normalizeShellParams(patch.params),
        visible: existing.visible,
      };
    case 'boolean':
      return {
        id: existing.id,
        name,
        kind: 'boolean',
        params: normalizeBooleanParams(patch.params),
        visible: existing.visible,
      };
  }
}

/**
 * Deterministic parametric document command processor with undo/redo history,
 * persistent EvolutionData topological naming, dependency-propagated caching,
 * multi-body boolean consumption, and leak-free B-Rep shape handle lifecycle management.
 */
export class DocumentSession {
  readonly #kernel: BRepKernel;
  readonly #sketchSolver: SketchSolver;
  readonly #tessellationOptions: TessellationOptions | undefined;
  readonly #bodyCache = new Map<FeatureId, CachedBody>();
  readonly #sketchCache = new Map<FeatureId, CachedSketch>();
  #consumedTargets = new Set<FeatureId>();
  readonly #undoStack: DocumentState[] = [];
  readonly #redoStack: DocumentState[] = [];
  #state: DocumentState;
  #disposed = false;

  constructor(
    kernel: BRepKernel,
    initialFeatures: readonly FeatureInput[] = [],
    options?: DocumentSessionOptions,
  ) {
    this.#kernel = kernel;
    this.#sketchSolver = createDoglegSketchSolver();
    this.#tessellationOptions = options?.tessellationOptions;

    const documentName = options?.documentName?.trim();
    const precisionProfile: PrecisionProfileId =
      options?.precisionProfile !== undefined
        ? getPrecisionProfile(options.precisionProfile).id
        : 'machining';
    let nextFeatureSequence = 1;
    const nextKindSequence = {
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
    };
    const features: FeatureNode[] = [];

    for (const input of initialFeatures) {
      const id = `feat-${String(nextFeatureSequence++)}`;
      const kindIndex = nextKindSequence[input.kind]++;
      const node = buildFeatureNode(input, id, defaultFeatureName(input.kind, kindIndex));
      features.push(node);
    }

    this.#state = {
      name: documentName !== undefined && documentName.length > 0 ? documentName : 'Part1',
      precisionProfile,
      features,
      nextFeatureSequence,
      nextKindSequence,
    };
  }

  #assertActive(): void {
    if (this.#disposed) {
      throw new Error('DocumentSession has been disposed');
    }
  }

  #releaseTempShapes(shapeIds: readonly ShapeId[], keep?: ShapeId): void {
    for (const shapeId of shapeIds) {
      if (shapeId === keep) {
        continue;
      }
      try {
        this.#kernel.releaseShape(shapeId);
      } catch {
        // Best-effort cleanup of temporary shapes.
      }
    }
  }

  #applyBooleanOperationWithTopology(
    featureId: FeatureId,
    operation: BooleanOperationKind,
    toolSolids: readonly ShapeId[],
    toolTopologies: readonly TopologyTagTable[],
    targetFeatureIds: readonly FeatureId[],
    profile: PrecisionProfile,
    tempShapeIds: ShapeId[],
  ): BuiltSolidResult {
    if (operation === 'new') {
      if (toolSolids.length === 1) {
        return { shapeId: toolSolids[0]!, topology: toolTopologies[0]! };
      }
      const compound = this.#kernel.makeCompound(toolSolids);
      tempShapeIds.push(compound);
      const faces = this.#kernel.getFaceDescriptors(compound);
      const edges = this.#kernel.getEdgeDescriptors(compound);
      const topology = mergeTopologyTagTables(toolTopologies, faces, edges, featureId);
      return { shapeId: compound, topology };
    }

    const targetShapeIds: ShapeId[] = [];
    const targetTopologies: TopologyTagTable[] = [];
    for (const tid of targetFeatureIds) {
      const targetBody = this.#bodyCache.get(tid);
      if (targetBody === undefined) {
        throw new Error(`Boolean target feature "${tid}" does not resolve to an upstream solid`);
      }
      targetShapeIds.push(targetBody.shapeId);
      targetTopologies.push(targetBody.topology);
    }

    let baseShapeId: ShapeId;
    let baseTopology: TopologyTagTable;
    if (targetShapeIds.length === 1) {
      baseShapeId = targetShapeIds[0]!;
      baseTopology = targetTopologies[0]!;
    } else {
      baseShapeId = this.#kernel.makeCompound(targetShapeIds);
      tempShapeIds.push(baseShapeId);
      const baseFaces = this.#kernel.getFaceDescriptors(baseShapeId);
      const baseEdges = this.#kernel.getEdgeDescriptors(baseShapeId);
      baseTopology = mergeTopologyTagTables(targetTopologies, baseFaces, baseEdges, featureId);
    }

    const res = this.#kernel.booleanOpWithHistory(
      mapBooleanKind(operation),
      baseShapeId,
      toolSolids,
      {
        fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
        simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
      },
    );
    tempShapeIds.push(res.shapeId);

    const resultFaces = this.#kernel.getFaceDescriptors(res.shapeId);
    const resultEdges = this.#kernel.getEdgeDescriptors(res.shapeId);
    const topology = propagateTopologyTags(
      featureId,
      'boolean',
      [baseTopology, ...toolTopologies],
      res.evolution,
      resultFaces,
      resultEdges,
    );
    return { shapeId: res.shapeId, topology };
  }

  #buildExtrudeShape(
    featureId: FeatureId,
    params: ExtrudeFeatureParams,
    sketch: CachedSketch,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const regions = selectProfileRegions(sketch.profiles, params.profileIds, featureId);
    const targetIds = params.targetFeatureIds ?? [];
    const normal = sketch.frame.normal;

    let startShift = 0;
    let extrudeDist = 0;

    switch (params.extent.kind) {
      case 'blind': {
        const sign = params.extent.direction === 'normal' ? 1 : -1;
        startShift = 0;
        extrudeDist = sign * params.extent.distance;
        break;
      }
      case 'symmetric': {
        startShift = -0.5 * params.extent.distance;
        extrudeDist = params.extent.distance;
        break;
      }
      case 'through': {
        const targetBoxes: BoundingBox[] = [];
        for (const tid of targetIds) {
          const targetBody = this.#bodyCache.get(tid);
          if (targetBody === undefined) {
            throw new Error(
              `Extrude "${featureId}" through-extent target "${tid}" is not an upstream solid`,
            );
          }
          targetBoxes.push(targetBody.boundingBox);
        }
        const mergedTarget = mergeBoundingBoxes(targetBoxes);
        if (mergedTarget === null) {
          throw new Error(`Extrude "${featureId}" through-extent requires at least one target`);
        }
        const { minT, maxT } = projectBoundingBoxOntoAxis(
          mergedTarget,
          sketch.frame.origin,
          normal,
        );
        const span = Math.max(0, maxT - minT);
        const pad = Math.max(1.0, 0.05 * span);
        const entryPad = params.operation === 'cut' || params.operation === 'intersect' ? pad : 0;

        if (params.extent.direction === 'normal') {
          startShift = -entryPad;
          const endT = Math.max(0, maxT) + pad;
          extrudeDist = endT - startShift;
        } else if (params.extent.direction === 'reverse') {
          startShift = entryPad;
          const endT = Math.min(0, minT) - pad;
          extrudeDist = endT - startShift;
        } else {
          startShift = Math.min(0, minT) - pad;
          const endT = Math.max(0, maxT) + pad;
          extrudeDist = endT - startShift;
        }
        break;
      }
    }

    const tempShapeIds: ShapeId[] = [];
    let finalShapeId: ShapeId | undefined;
    try {
      const toolSolids: ShapeId[] = [];
      const toolTopologies: TopologyTagTable[] = [];
      const extrudeVec = scaleVec3(normal, extrudeDist);
      const activeFrame = offsetFrameAlongNormal(sketch.frame, startShift);

      for (const region of regions) {
        const faceWithEdges = this.#kernel.createPlanarFaceFromProfileWithEdges(
          activeFrame,
          region,
          profile.wireHealingToleranceMm,
        );
        tempShapeIds.push(faceWithEdges.shapeId);

        const extruded = this.#kernel.extrudeShapeWithHistory(faceWithEdges.shapeId, extrudeVec);
        tempShapeIds.push(extruded.shapeId);
        toolSolids.push(extruded.shapeId);

        const extFaces = this.#kernel.getFaceDescriptors(extruded.shapeId);
        const extEdges = this.#kernel.getEdgeDescriptors(extruded.shapeId);
        toolTopologies.push(
          buildSweepTopologyTags(
            featureId,
            params.sketchFeatureId,
            faceWithEdges.edgeEntityIds,
            extruded.evolution,
            extFaces,
            extEdges,
          ),
        );
      }

      const result = this.#applyBooleanOperationWithTopology(
        featureId,
        params.operation,
        toolSolids,
        toolTopologies,
        targetIds,
        profile,
        tempShapeIds,
      );
      finalShapeId = result.shapeId;
      return result;
    } finally {
      this.#releaseTempShapes(tempShapeIds, finalShapeId);
    }
  }

  #buildRevolveShape(
    featureId: FeatureId,
    params: RevolveFeatureParams,
    sketch: CachedSketch,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const regions = selectProfileRegions(sketch.profiles, params.profileIds, featureId);
    const targetIds = params.targetFeatureIds ?? [];

    let axisPt2D: Vec2;
    let axisDir2D: Vec2;
    if (params.axis.kind === 'explicit2D') {
      axisPt2D = params.axis.point;
      axisDir2D = params.axis.direction;
    } else {
      const axisEntityId = params.axis.entityId;
      const axisLine = sketch.solveResult.entities.find(
        (e) => e.id === axisEntityId && e.kind === 'line',
      );
      if (axisLine === undefined || axisLine.kind !== 'line') {
        throw new Error(
          `Revolve "${featureId}" references unknown sketch line axis "${axisEntityId}"`,
        );
      }
      const pStart = sketch.solveResult.entities.find(
        (e): e is SketchPointEntity => e.id === axisLine.startPointId && e.kind === 'point',
      );
      const pEnd = sketch.solveResult.entities.find(
        (e): e is SketchPointEntity => e.id === axisLine.endPointId && e.kind === 'point',
      );
      if (pStart === undefined || pEnd === undefined) {
        throw new Error(
          `Revolve "${featureId}" sketch line axis "${axisEntityId}" has missing endpoints`,
        );
      }
      axisPt2D = [pStart.x, pStart.y];
      axisDir2D = [pEnd.x - pStart.x, pEnd.y - pStart.y];
    }

    const axisPoint3D = point2DTo3D(sketch.frame, axisPt2D);
    const axisDirection3D = vector2DTo3D(sketch.frame, axisDir2D);

    const tempShapeIds: ShapeId[] = [];
    let finalShapeId: ShapeId | undefined;
    try {
      const toolSolids: ShapeId[] = [];
      const toolTopologies: TopologyTagTable[] = [];

      for (const region of regions) {
        const faceWithEdges = this.#kernel.createPlanarFaceFromProfileWithEdges(
          sketch.frame,
          region,
          profile.wireHealingToleranceMm,
        );
        tempShapeIds.push(faceWithEdges.shapeId);

        let activeFaceId = faceWithEdges.shapeId;
        let signedAngle = params.angleRad;
        if (params.direction === 'negative') {
          signedAngle = -params.angleRad;
        } else if (params.direction === 'symmetric') {
          const rotatedFaceId = this.#kernel.rotateShape(
            faceWithEdges.shapeId,
            axisPoint3D,
            axisDirection3D,
            -0.5 * params.angleRad,
          );
          tempShapeIds.push(rotatedFaceId);
          activeFaceId = rotatedFaceId;
          signedAngle = params.angleRad;
        }

        const revolved = this.#kernel.revolveShapeWithHistory(
          activeFaceId,
          axisPoint3D,
          axisDirection3D,
          signedAngle,
        );
        tempShapeIds.push(revolved.shapeId);
        toolSolids.push(revolved.shapeId);

        const revFaces = this.#kernel.getFaceDescriptors(revolved.shapeId);
        const revEdges = this.#kernel.getEdgeDescriptors(revolved.shapeId);
        toolTopologies.push(
          buildSweepTopologyTags(
            featureId,
            params.sketchFeatureId,
            faceWithEdges.edgeEntityIds,
            revolved.evolution,
            revFaces,
            revEdges,
          ),
        );
      }

      const result = this.#applyBooleanOperationWithTopology(
        featureId,
        params.operation,
        toolSolids,
        toolTopologies,
        targetIds,
        profile,
        tempShapeIds,
      );
      finalShapeId = result.shapeId;
      return result;
    } finally {
      this.#releaseTempShapes(tempShapeIds, finalShapeId);
    }
  }

  #buildFilletShape(
    featureId: FeatureId,
    params: FilletFeatureParams,
    targetBody: CachedBody,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const targetEdges = this.#kernel.getEdgeDescriptors(targetBody.shapeId);
    const specs: FilletEdgeSpec[] = params.edges.map((sel, idx) => {
      const edgeIndex = resolveEdgeSelector(sel, targetEdges, targetBody.topology, featureId);
      const radius = params.perEdgeRadii?.[idx] ?? params.radius;
      return { edgeIndex, radius };
    });

    let res;
    try {
      res = this.#kernel.filletShape(targetBody.shapeId, specs, profile.minFeatureSizeMm);
    } catch (error: unknown) {
      if (error instanceof TopologyOperationError) {
        const faultyEdgeTags = error.faultyEdgeIndices?.map(
          (ei) => targetBody.topology.edgeTags[ei] ?? `edge:${String(ei)}`,
        );
        throw new TopologyOperationError(error.code, error.message, {
          faultyEdgeIndices: error.faultyEdgeIndices,
          faultyEdgeTags,
          featureId,
        });
      }
      throw error;
    }

    try {
      const resultFaces = this.#kernel.getFaceDescriptors(res.shapeId);
      const resultEdges = this.#kernel.getEdgeDescriptors(res.shapeId);
      const topology = propagateTopologyTags(
        featureId,
        'fillet',
        [targetBody.topology],
        res.evolution,
        resultFaces,
        resultEdges,
      );
      return { shapeId: res.shapeId, topology };
    } catch (error: unknown) {
      this.#kernel.releaseShape(res.shapeId);
      throw error;
    }
  }

  #buildChamferShape(
    featureId: FeatureId,
    params: ChamferFeatureParams,
    targetBody: CachedBody,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const targetEdges = this.#kernel.getEdgeDescriptors(targetBody.shapeId);
    const targetFaces =
      params.mode.kind !== 'symmetric' && params.mode.referenceFace !== undefined
        ? this.#kernel.getFaceDescriptors(targetBody.shapeId)
        : undefined;

    const referenceFaceIndex =
      params.mode.kind !== 'symmetric' &&
      params.mode.referenceFace !== undefined &&
      targetFaces !== undefined
        ? resolveFaceSelector(params.mode.referenceFace, targetFaces, targetBody.topology, featureId)
        : undefined;

    const specs: ChamferEdgeSpec[] = params.edges.map((sel) => {
      const edgeIndex = resolveEdgeSelector(sel, targetEdges, targetBody.topology, featureId);
      switch (params.mode.kind) {
        case 'symmetric':
          return { kind: 'symmetric', edgeIndex, distance: params.mode.distance };
        case 'twoDistance':
          return {
            kind: 'twoDistance',
            edgeIndex,
            distance1: params.mode.distance1,
            distance2: params.mode.distance2,
            ...(referenceFaceIndex !== undefined ? { referenceFaceIndex } : {}),
          };
        case 'distanceAngle':
          return {
            kind: 'distanceAngle',
            edgeIndex,
            distance: params.mode.distance,
            angleRad: params.mode.angleRad,
            ...(referenceFaceIndex !== undefined ? { referenceFaceIndex } : {}),
          };
      }
    });

    let res;
    try {
      res = this.#kernel.chamferShape(targetBody.shapeId, specs, profile.minFeatureSizeMm);
    } catch (error: unknown) {
      if (error instanceof TopologyOperationError) {
        const faultyEdgeTags = error.faultyEdgeIndices?.map(
          (ei) => targetBody.topology.edgeTags[ei] ?? `edge:${String(ei)}`,
        );
        throw new TopologyOperationError(error.code, error.message, {
          faultyEdgeIndices: error.faultyEdgeIndices,
          faultyEdgeTags,
          featureId,
        });
      }
      throw error;
    }

    try {
      const resultFaces = this.#kernel.getFaceDescriptors(res.shapeId);
      const resultEdges = this.#kernel.getEdgeDescriptors(res.shapeId);
      const topology = propagateTopologyTags(
        featureId,
        'chamfer',
        [targetBody.topology],
        res.evolution,
        resultFaces,
        resultEdges,
      );
      return { shapeId: res.shapeId, topology };
    } catch (error: unknown) {
      this.#kernel.releaseShape(res.shapeId);
      throw error;
    }
  }

  #buildShellShape(
    featureId: FeatureId,
    params: ShellFeatureParams,
    targetBody: CachedBody,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const targetFaces = this.#kernel.getFaceDescriptors(targetBody.shapeId);
    const removeFaceIndices = params.facesToRemove.map((sel) =>
      resolveFaceSelector(sel, targetFaces, targetBody.topology, featureId),
    );

    const res = this.#kernel.shellShape(targetBody.shapeId, removeFaceIndices, params.thickness, {
      direction: params.direction,
      toleranceMm: profile.shellToleranceMm,
      joinType: params.joinType,
      booleanFuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
      simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
    });

    try {
      const resultFaces = this.#kernel.getFaceDescriptors(res.shapeId);
      const resultEdges = this.#kernel.getEdgeDescriptors(res.shapeId);
      const topology = propagateTopologyTags(
        featureId,
        'shell',
        [targetBody.topology],
        res.evolution,
        resultFaces,
        resultEdges,
      );
      return { shapeId: res.shapeId, topology };
    } catch (error: unknown) {
      this.#kernel.releaseShape(res.shapeId);
      throw error;
    }
  }

  #buildBooleanShape(
    featureId: FeatureId,
    params: BooleanFeatureParams,
    baseBody: CachedBody,
    toolBodies: readonly CachedBody[],
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const res = this.#kernel.booleanOpWithHistory(
      params.operation,
      baseBody.shapeId,
      toolBodies.map((b) => b.shapeId),
      {
        fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
        simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
      },
    );

    try {
      const resultFaces = this.#kernel.getFaceDescriptors(res.shapeId);
      const resultEdges = this.#kernel.getEdgeDescriptors(res.shapeId);
      const topology = propagateTopologyTags(
        featureId,
        'boolean',
        [baseBody.topology, ...toolBodies.map((b) => b.topology)],
        res.evolution,
        resultFaces,
        resultEdges,
      );
      return { shapeId: res.shapeId, topology };
    } catch (error: unknown) {
      this.#kernel.releaseShape(res.shapeId);
      throw error;
    }
  }

  #syncCache(): void {
    const profile = PRECISION_PROFILES[this.#state.precisionProfile];
    const activeIds = new Set<FeatureId>();
    for (const feature of this.#state.features) {
      activeIds.add(feature.id);
    }

    // Release handles & sketch cache entries for features removed by delete/undo/redo.
    for (const [featureId, cached] of this.#bodyCache.entries()) {
      if (!activeIds.has(featureId)) {
        this.#kernel.releaseShape(cached.shapeId);
        this.#bodyCache.delete(featureId);
      }
    }
    for (const featureId of this.#sketchCache.keys()) {
      if (!activeIds.has(featureId)) {
        this.#sketchCache.delete(featureId);
      }
    }

    const computedSignatures = new Map<FeatureId, string>();
    const consumedTargets = new Set<FeatureId>();

    for (const feature of this.#state.features) {
      if (feature.kind === 'box' || feature.kind === 'cylinder' || feature.kind === 'sphere') {
        const signature = `${profile.id}|${getFeatureSignature(feature)}`;
        computedSignatures.set(feature.id, signature);
        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#kernel.releaseShape(existing.shapeId);
          this.#bodyCache.delete(feature.id);
        }

        const shapeId =
          feature.kind === 'box'
            ? this.#kernel.createBox(feature.params)
            : feature.kind === 'cylinder'
              ? this.#kernel.createCylinder(feature.params)
              : this.#kernel.createSphere(feature.params);

        try {
          const volume = this.#kernel.getVolume(shapeId);
          const boundingBox = this.#kernel.getBoundingBox(shapeId);
          const faces = this.#kernel.getFaceDescriptors(shapeId);
          const edges = this.#kernel.getEdgeDescriptors(shapeId);
          const topology = buildPrimitiveTopologyTags(feature.id, feature.kind, faces, edges);
          this.#bodyCache.set(feature.id, { signature, shapeId, volume, boundingBox, topology });
        } catch (error: unknown) {
          this.#kernel.releaseShape(shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'sketch') {
        let frame: SketchPlaneFrame;
        let planeDepSig: string;
        const planeRef = feature.params.plane;

        if (planeRef.kind === 'origin') {
          frame = resolveOriginPlaneFrame(planeRef.plane, planeRef.offset ?? 0);
          planeDepSig = 'origin';
        } else {
          const sourceBody = this.#bodyCache.get(planeRef.sourceFeatureId);
          const sourceSig = computedSignatures.get(planeRef.sourceFeatureId);
          if (sourceBody === undefined || sourceSig === undefined) {
            throw new Error(
              `Sketch "${feature.id}" references missing upstream solid "${planeRef.sourceFeatureId}"`,
            );
          }

          let baseFrame: SketchPlaneFrame;
          if (planeRef.face.topoTag !== undefined && planeRef.face.topoTag.length > 0) {
            const sourceFaces = this.#kernel.getFaceDescriptors(sourceBody.shapeId);
            const resolvedFaceIndex = resolveFaceSelector(
              planeRef.face,
              sourceFaces,
              sourceBody.topology,
              feature.id,
            );
            const planarFaces = this.#kernel.getPlanarFaces(sourceBody.shapeId);
            const planarMatch = planarFaces.find((pf) => pf.faceIndex === resolvedFaceIndex);
            if (planarMatch === undefined) {
              throw new TopologyOperationError(
                'MISSING_TOPOLOGY_REF',
                `Resolved face "${planeRef.face.topoTag}" (index=${String(resolvedFaceIndex)}) on "${planeRef.sourceFeatureId}" is not planar`,
                { featureId: feature.id },
              );
            }
            baseFrame = planarMatch.frame;
          } else {
            baseFrame = this.#kernel.resolvePlanarFaceFrame(sourceBody.shapeId, planeRef.face);
          }

          frame = offsetFrameAlongNormal(baseFrame, planeRef.offset ?? 0);
          planeDepSig = `${planeRef.sourceFeatureId}@${sourceSig}|${JSON.stringify(frame)}`;
        }

        const signature = `${profile.id}|${planeDepSig}|${getFeatureSignature(feature)}`;
        computedSignatures.set(feature.id, signature);
        const existingSketch = this.#sketchCache.get(feature.id);
        if (existingSketch !== undefined && existingSketch.signature === signature) {
          continue;
        }

        const solveResult = this.#sketchSolver.solve(
          feature.params.entities,
          feature.params.constraints,
          { profile },
        );
        const profiles = extractSketchProfiles(solveResult.entities, profile.loopWeldToleranceMm);
        this.#sketchCache.set(feature.id, {
          signature,
          frame,
          solveResult,
          profiles,
        });
        continue;
      }

      if (feature.kind === 'extrude' || feature.kind === 'revolve') {
        const sketchId = feature.params.sketchFeatureId;
        const sketchCached = this.#sketchCache.get(sketchId);
        const sketchSig = computedSignatures.get(sketchId);
        if (sketchCached === undefined || sketchSig === undefined) {
          throw new Error(
            `Feature "${feature.id}" references missing upstream sketch "${sketchId}"`,
          );
        }

        const targetIds = feature.params.targetFeatureIds ?? [];
        const targetSigs: string[] = [];
        for (const tid of targetIds) {
          const targetSig = computedSignatures.get(tid);
          if (targetSig === undefined || !this.#bodyCache.has(tid)) {
            throw new Error(
              `Feature "${feature.id}" references missing upstream solid target "${tid}"`,
            );
          }
          targetSigs.push(`${tid}@${targetSig}`);
          if (feature.params.operation !== 'new') {
            consumedTargets.add(tid);
          }
        }

        const signature = `${profile.id}|${getFeatureSignature(feature)}|sk:${sketchSig}|tgt:${targetSigs.join(',')}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#kernel.releaseShape(existing.shapeId);
          this.#bodyCache.delete(feature.id);
        }

        const built =
          feature.kind === 'extrude'
            ? this.#buildExtrudeShape(feature.id, feature.params, sketchCached, profile)
            : this.#buildRevolveShape(feature.id, feature.params, sketchCached, profile);

        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(feature.id, {
            signature,
            shapeId: built.shapeId,
            volume,
            boundingBox,
            topology: built.topology,
          });
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'fillet' || feature.kind === 'chamfer' || feature.kind === 'shell') {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `Feature "${feature.id}" references missing upstream solid target "${targetId}"`,
          );
        }
        consumedTargets.add(targetId);

        const signature = `${profile.id}|${getFeatureSignature(feature)}|tgt:${targetId}@${targetSig}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#kernel.releaseShape(existing.shapeId);
          this.#bodyCache.delete(feature.id);
        }

        const built =
          feature.kind === 'fillet'
            ? this.#buildFilletShape(feature.id, feature.params, targetBody, profile)
            : feature.kind === 'chamfer'
              ? this.#buildChamferShape(feature.id, feature.params, targetBody, profile)
              : this.#buildShellShape(feature.id, feature.params, targetBody, profile);

        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(feature.id, {
            signature,
            shapeId: built.shapeId,
            volume,
            boundingBox,
            topology: built.topology,
          });
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      // Standalone Boolean feature: 'boolean'
      const baseId = feature.params.baseFeatureId;
      const baseBody = this.#bodyCache.get(baseId);
      const baseSig = computedSignatures.get(baseId);
      if (baseBody === undefined || baseSig === undefined) {
        throw new Error(
          `Boolean "${feature.id}" references missing upstream base solid "${baseId}"`,
        );
      }
      consumedTargets.add(baseId);

      const toolBodies: CachedBody[] = [];
      const toolSigs: string[] = [];
      for (const tid of feature.params.toolFeatureIds) {
        const toolBody = this.#bodyCache.get(tid);
        const toolSig = computedSignatures.get(tid);
        if (toolBody === undefined || toolSig === undefined) {
          throw new Error(
            `Boolean "${feature.id}" references missing upstream tool solid "${tid}"`,
          );
        }
        toolBodies.push(toolBody);
        toolSigs.push(`${tid}@${toolSig}`);
        if (feature.params.keepTools !== true) {
          consumedTargets.add(tid);
        }
      }

      const signature = `${profile.id}|${getFeatureSignature(feature)}|base:${baseId}@${baseSig}|tools:${toolSigs.join(',')}`;
      computedSignatures.set(feature.id, signature);

      const existing = this.#bodyCache.get(feature.id);
      if (existing !== undefined && existing.signature === signature) {
        continue;
      }
      if (existing !== undefined) {
        this.#kernel.releaseShape(existing.shapeId);
        this.#bodyCache.delete(feature.id);
      }

      const built = this.#buildBooleanShape(
        feature.id,
        feature.params,
        baseBody,
        toolBodies,
        profile,
      );

      try {
        const volume = this.#kernel.getVolume(built.shapeId);
        const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
        this.#bodyCache.set(feature.id, {
          signature,
          shapeId: built.shapeId,
          volume,
          boundingBox,
          topology: built.topology,
        });
      } catch (error: unknown) {
        this.#kernel.releaseShape(built.shapeId);
        throw error;
      }
    }

    this.#consumedTargets = consumedTargets;
  }

  #releaseAllCachedShapes(): void {
    for (const cached of this.#bodyCache.values()) {
      this.#kernel.releaseShape(cached.shapeId);
    }
    this.#bodyCache.clear();
    this.#sketchCache.clear();
    this.#consumedTargets.clear();
  }

  #resolveTessellationOptions(): TessellationOptions {
    if (this.#tessellationOptions !== undefined) {
      return this.#tessellationOptions;
    }
    const { linearDeflectionMm, angularDeflectionRad } =
      PRECISION_PROFILES[this.#state.precisionProfile].defaultTessellation;
    return {
      linearDeflection: linearDeflectionMm,
      angularDeflection: angularDeflectionRad,
    };
  }

  #buildEvaluation(lastAddedFeatureId: FeatureId | null): DocumentEvaluation {
    this.#syncCache();

    const tessellationOptions = this.#resolveTessellationOptions();
    const evaluatedFeatures: EvaluatedFeature[] = [];
    const visibleBoundingBoxes: BoundingBox[] = [];
    let visibleFeatureCount = 0;
    let totalVisibleVolume = 0;
    let totalVertexCount = 0;
    let totalTriangleCount = 0;

    for (const feature of this.#state.features) {
      const cloned = cloneFeatureNode(feature);

      if (cloned.kind === 'sketch') {
        const cachedSketch = this.#sketchCache.get(cloned.id);
        if (cachedSketch === undefined) {
          throw new Error(`Internal error: missing cached sketch for feature "${cloned.id}"`);
        }
        evaluatedFeatures.push({
          id: cloned.id,
          name: cloned.name,
          kind: 'sketch',
          params: cloned.params,
          visible: cloned.visible,
          frame: cachedSketch.frame,
          solveResult: cachedSketch.solveResult,
          profiles: cachedSketch.profiles,
          volume: 0,
          boundingBox: null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        });
        continue;
      }

      const cached = this.#bodyCache.get(cloned.id);
      if (cached === undefined) {
        throw new Error(`Internal error: missing cached B-Rep body for feature "${cloned.id}"`);
      }

      const isConsumed = this.#consumedTargets.has(cloned.id);
      const isActiveVisibleSolid = cloned.visible && !isConsumed;
      const mesh = isActiveVisibleSolid
        ? this.#kernel.tessellateWithFaces(cached.shapeId, tessellationOptions)
        : null;
      const vertexCount = mesh?.vertexCount ?? 0;
      const triangleCount = mesh?.triangleCount ?? 0;

      if (isActiveVisibleSolid) {
        visibleFeatureCount += 1;
        totalVisibleVolume += cached.volume;
        totalVertexCount += vertexCount;
        totalTriangleCount += triangleCount;
        visibleBoundingBoxes.push(cached.boundingBox);
      }

      const bbox = cloneBoundingBox(cached.boundingBox);
      switch (cloned.kind) {
        case 'box':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'box',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'cylinder':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'cylinder',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'sphere':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'sphere',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'extrude':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'extrude',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'revolve':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'revolve',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'fillet':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'fillet',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'chamfer':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'chamfer',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'shell':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'shell',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'boolean':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'boolean',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
      }
    }

    return {
      state: cloneDocumentState(this.#state),
      features: evaluatedFeatures,
      featureCount: evaluatedFeatures.length,
      visibleFeatureCount,
      totalVisibleVolume,
      boundingBox: mergeBoundingBoxes(visibleBoundingBoxes),
      totalVertexCount,
      totalTriangleCount,
      canUndo: this.#undoStack.length > 0,
      canRedo: this.#redoStack.length > 0,
      lastAddedFeatureId,
    };
  }

  /** Build (or rebuild) the current document state and return geometry + mesh metrics. */
  evaluate(): DocumentEvaluation {
    this.#assertActive();
    return this.#buildEvaluation(null);
  }

  /** Inspect planar faces on a solid feature (with outward normals) for sketch-on-face attachment. */
  getFeaturePlanarFaces(featureId: FeatureId): readonly PlanarFaceInfo[] {
    this.#assertActive();
    this.#syncCache();
    const cached = this.#bodyCache.get(featureId);
    if (cached === undefined) {
      throw new Error(`Unknown solid feature id for planar face inspection: "${featureId}"`);
    }
    return this.#kernel.getPlanarFaces(cached.shapeId);
  }

  /** Inspect all faces on a solid feature with persistent topological tags populated. */
  getFeatureFaces(featureId: FeatureId): readonly FaceDescriptor[] {
    this.#assertActive();
    this.#syncCache();
    const cached = this.#bodyCache.get(featureId);
    if (cached === undefined) {
      throw new Error(`Unknown solid feature id for face inspection: "${featureId}"`);
    }
    const rawFaces = this.#kernel.getFaceDescriptors(cached.shapeId);
    return attachFaceTags(rawFaces, cached.topology);
  }

  /** Inspect all edges on a solid feature with persistent topological tags populated. */
  getFeatureEdges(featureId: FeatureId): readonly EdgeDescriptor[] {
    this.#assertActive();
    this.#syncCache();
    const cached = this.#bodyCache.get(featureId);
    if (cached === undefined) {
      throw new Error(`Unknown solid feature id for edge inspection: "${featureId}"`);
    }
    const rawEdges = this.#kernel.getEdgeDescriptors(cached.shapeId);
    return attachEdgeTags(rawEdges, cached.topology);
  }

  /** Tessellate a solid feature with canonical normalized [triStart, triCount, faceIndex] faceGroups. */
  tessellateFeatureWithFaces(
    featureId: FeatureId,
    options?: TessellationOptions,
  ): TessellatedMeshWithFaces {
    this.#assertActive();
    this.#syncCache();
    const cached = this.#bodyCache.get(featureId);
    if (cached === undefined) {
      throw new Error(`Unknown solid feature id for face-grouped tessellation: "${featureId}"`);
    }
    return this.#kernel.tessellateWithFaces(
      cached.shapeId,
      options ?? this.#resolveTessellationOptions(),
    );
  }

  /** Apply a serializable document command, pushing the previous state onto the undo stack. */
  execute(command: DocumentCommand): DocumentEvaluation {
    this.#assertActive();
    const prevState = cloneDocumentState(this.#state);
    const prevRedo = this.#redoStack.map(cloneDocumentState);

    let nextState: DocumentState;
    let addedId: FeatureId | null = null;

    switch (command.type) {
      case 'ADD_FEATURE': {
        const nextFeatureSequence = this.#state.nextFeatureSequence;
        const explicitId = command.id?.trim();
        const id =
          explicitId !== undefined && explicitId.length > 0
            ? explicitId
            : `feat-${String(nextFeatureSequence)}`;

        if (this.#state.features.some((f) => f.id === id)) {
          throw new Error(`Duplicate feature id: "${id}"`);
        }

        const kind = command.feature.kind;
        const kindIndex = this.#state.nextKindSequence[kind];
        const newNode = buildFeatureNode(command.feature, id, defaultFeatureName(kind, kindIndex));

        const nextKindSequence = {
          box: this.#state.nextKindSequence.box + (kind === 'box' ? 1 : 0),
          cylinder: this.#state.nextKindSequence.cylinder + (kind === 'cylinder' ? 1 : 0),
          sphere: this.#state.nextKindSequence.sphere + (kind === 'sphere' ? 1 : 0),
          sketch: this.#state.nextKindSequence.sketch + (kind === 'sketch' ? 1 : 0),
          extrude: this.#state.nextKindSequence.extrude + (kind === 'extrude' ? 1 : 0),
          revolve: this.#state.nextKindSequence.revolve + (kind === 'revolve' ? 1 : 0),
          fillet: this.#state.nextKindSequence.fillet + (kind === 'fillet' ? 1 : 0),
          chamfer: this.#state.nextKindSequence.chamfer + (kind === 'chamfer' ? 1 : 0),
          shell: this.#state.nextKindSequence.shell + (kind === 'shell' ? 1 : 0),
          boolean: this.#state.nextKindSequence.boolean + (kind === 'boolean' ? 1 : 0),
        };

        nextState = {
          name: this.#state.name,
          precisionProfile: this.#state.precisionProfile,
          features: [...this.#state.features.map(cloneFeatureNode), newNode],
          nextFeatureSequence:
            explicitId !== undefined && explicitId.length > 0
              ? nextFeatureSequence
              : nextFeatureSequence + 1,
          nextKindSequence,
        };
        addedId = id;
        break;
      }

      case 'UPDATE_FEATURE': {
        const index = this.#state.features.findIndex((f) => f.id === command.featureId);
        if (index === -1) {
          throw new Error(`Unknown feature id: "${command.featureId}"`);
        }
        const existing = this.#state.features[index]!;
        const updatedNode = applyFeaturePatch(existing, command.patch);

        const nextFeatures = this.#state.features.map((feature, i) =>
          i === index ? updatedNode : cloneFeatureNode(feature),
        );
        nextState = {
          name: this.#state.name,
          precisionProfile: this.#state.precisionProfile,
          features: nextFeatures,
          nextFeatureSequence: this.#state.nextFeatureSequence,
          nextKindSequence: { ...this.#state.nextKindSequence },
        };
        break;
      }

      case 'DELETE_FEATURE': {
        const index = this.#state.features.findIndex((f) => f.id === command.featureId);
        if (index === -1) {
          throw new Error(`Unknown feature id: "${command.featureId}"`);
        }

        const nextFeatures = this.#state.features
          .filter((feature) => feature.id !== command.featureId)
          .map(cloneFeatureNode);
        nextState = {
          name: this.#state.name,
          precisionProfile: this.#state.precisionProfile,
          features: nextFeatures,
          nextFeatureSequence: this.#state.nextFeatureSequence,
          nextKindSequence: { ...this.#state.nextKindSequence },
        };
        break;
      }

      case 'TOGGLE_FEATURE_VISIBILITY': {
        const index = this.#state.features.findIndex((f) => f.id === command.featureId);
        if (index === -1) {
          throw new Error(`Unknown feature id: "${command.featureId}"`);
        }
        const existing = this.#state.features[index]!;
        const targetVisible = command.visible ?? !existing.visible;

        const nextFeatures = this.#state.features.map((feature, i) => {
          const cloned = cloneFeatureNode(feature);
          if (i !== index) {
            return cloned;
          }
          return { ...cloned, visible: targetVisible };
        });
        nextState = {
          name: this.#state.name,
          precisionProfile: this.#state.precisionProfile,
          features: nextFeatures,
          nextFeatureSequence: this.#state.nextFeatureSequence,
          nextKindSequence: { ...this.#state.nextKindSequence },
        };
        break;
      }

      case 'SET_PRECISION_PROFILE': {
        const targetProfile = getPrecisionProfile(command.profile).id;
        nextState = {
          ...cloneDocumentState(this.#state),
          precisionProfile: targetProfile,
        };
        break;
      }
    }

    this.#undoStack.push(prevState);
    this.#redoStack.length = 0;
    this.#state = nextState;

    try {
      return this.#buildEvaluation(addedId);
    } catch (error: unknown) {
      // Transactional rollback: keep session state & undo/redo stacks consistent on build failure.
      this.#state = prevState;
      this.#undoStack.pop();
      this.#redoStack.length = 0;
      this.#redoStack.push(...prevRedo);
      throw error;
    }
  }

  /** Revert the most recent document command deterministically. */
  undo(): DocumentEvaluation {
    this.#assertActive();
    const previous = this.#undoStack.pop();
    if (previous === undefined) {
      return this.#buildEvaluation(null);
    }
    this.#redoStack.push(cloneDocumentState(this.#state));
    this.#state = cloneDocumentState(previous);
    return this.#buildEvaluation(null);
  }

  /** Re-apply the most recently undone document command deterministically. */
  redo(): DocumentEvaluation {
    this.#assertActive();
    const next = this.#redoStack.pop();
    if (next === undefined) {
      return this.#buildEvaluation(null);
    }
    this.#undoStack.push(cloneDocumentState(this.#state));
    this.#state = cloneDocumentState(next);
    return this.#buildEvaluation(null);
  }

  /**
   * Export either a specific feature solid (when `featureId` is provided)
   * or all currently active visible solid features (excluding boolean-consumed targets)
   * as an ISO-10303-21 STEP string.
   */
  exportStep(options?: DocumentStepExportOptions): string {
    this.#assertActive();
    this.#syncCache();

    const stepOptions: StepExportOptions | undefined =
      options?.schema !== undefined ? { schema: options.schema } : undefined;

    if (options?.featureId !== undefined) {
      const cached = this.#bodyCache.get(options.featureId);
      if (cached === undefined) {
        throw new Error(`Unknown solid feature id for STEP export: "${options.featureId}"`);
      }
      return this.#kernel.exportStep(cached.shapeId, stepOptions);
    }

    const visibleShapeIds: ShapeId[] = [];
    for (const feature of this.#state.features) {
      if (!feature.visible || feature.kind === 'sketch' || this.#consumedTargets.has(feature.id)) {
        continue;
      }
      const cached = this.#bodyCache.get(feature.id);
      if (cached !== undefined) {
        visibleShapeIds.push(cached.shapeId);
      }
    }

    if (visibleShapeIds.length === 0) {
      throw new Error('No visible solid features to export');
    }

    if (visibleShapeIds.length === 1) {
      return this.#kernel.exportStep(visibleShapeIds[0]!, stepOptions);
    }

    const compoundId = this.#kernel.makeCompound(visibleShapeIds);
    try {
      return this.#kernel.exportStep(compoundId, stepOptions);
    } finally {
      this.#kernel.releaseShape(compoundId);
    }
  }

  /** Release all cached shape handles. Pass `disposeKernel: true` to also dispose the underlying kernel. */
  dispose(disposeKernel = false): void {
    if (this.#disposed) {
      return;
    }
    this.#disposed = true;
    this.#releaseAllCachedShapes();
    this.#undoStack.length = 0;
    this.#redoStack.length = 0;
    if (disposeKernel) {
      this.#kernel.dispose();
    }
  }
}
