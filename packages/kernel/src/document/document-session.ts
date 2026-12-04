import type {
  BoundingBox,
  BRepKernel,
  ChamferEdgeSpec,
  EdgeDescriptorOptions,
  FilletEdgeSpec,
  LoftSectionInput,
  NeutralPlaneSpec,
  PlanarFaceInfo,
  ShapeId,
  StandaloneBooleanOp,
  StepExportOptions,
  SweepSpineSpec,
  TessellatedMeshWithFaces,
  TessellationOptions,
  Vec3,
} from '../port/brep-kernel.js';
import {
  buildAdvancedExtrude,
  buildAdvancedLoftFeature,
  buildAdvancedSweepFeature,
  buildDraftFeature,
  buildHoleFeature,
  buildMoveCopyBodyFeature,
  buildRibFeature,
  buildScaleBodyFeature,
  buildSplitBodyFeature,
  extractHoleDroMetadata,
  type AdvancedExtrudeExtent,
  type HoleDroMetadata,
  type HoleFeatureSpec,
  type ResolvedHoleThreadMetadata,
  type SplitBodyToolSpec,
} from '../features/index.js';
import {
  buildAxisFromTwoPoints,
  buildMidPlaneFrame,
  buildPlaneFromNormalAndOrigin,
  buildPlaneIntersectionAxis,
  buildPlaneThroughThreePoints,
  offsetPlaneFrame,
  type DatumAxisFrame,
} from '../datum/datum-geometry.js';
import {
  getPrecisionProfile,
  PRECISION_PROFILES,
  type PrecisionProfile,
  type PrecisionProfileId,
} from '../precision/precision-profile.js';
import {
  resolveOriginPlaneFrame,
  type SketchEntity,
  type SketchEntityId,
  type SketchPlaneFrame,
  type SketchPlaneRef,
  type SketchPointEntity,
  type Vec2,
} from '../sketch/sketch-schema.js';
import {
  normalizeSketch3DParams,
  type EvaluatedSketch3DSegmentSet,
  type Sketch3DEntity,
  type Sketch3DFeatureParams,
} from '../sketch/sketch3d-schema.js';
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
  buildLoftTopologyTags,
  buildPathSweepTopologyTags,
  buildPatternTopologyTags,
  buildPrimitiveTopologyTags,
  buildSweepTopologyTags,
  mergeTopologyTagTables,
  propagateTopologyTags,
  resolveEdgeSelector,
  resolveFaceSelector,
  TopologyOperationError,
  type BRepEvolution,
  type EdgeDescriptor,
  type FaceDescriptor,
  type TopologyTagTable,
} from '../topology/topology-naming.js';
import {
  cloneBoundingBox,
  cloneDocumentState,
  cloneFeatureNode,
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  defaultFeatureName,
  getFeatureSignature,
  mergeBoundingBoxes,
  normalizeBooleanParams,
  normalizeBoxParams,
  normalizeChamferParams,
  normalizeCircularPatternParams,
  normalizeCylinderParams,
  normalizeDatumAxisParams,
  normalizeDatumPlaneParams,
  normalizeDraftParams,
  normalizeExtrudeParams,
  normalizeFilletParams,
  normalizeHoleParams,
  normalizeLinearPatternParams,
  normalizeLoftParams,
  normalizeMirrorParams,
  normalizeMoldCompensationParams,
  normalizeMoveCopyBodyParams,
  normalizeRevolveParams,
  normalizeRibParams,
  normalizeScaleBodyParams,
  normalizeShellParams,
  normalizeSketchParams,
  normalizeSphereParams,
  normalizeSplitBodyParams,
  normalizeSweepParams,
  type ActiveMoldCompensationMeta,
  type BooleanFeatureParams,
  type BooleanOperationKind,
  type ChamferFeatureParams,
  type CircularPatternFeatureParams,
  type DatumAxisFeatureParams,
  type DatumPlaneFeatureParams,
  type DocumentCommand,
  type DocumentEvaluation,
  type DocumentState,
  type DocumentStepExportOptions,
  type DraftFeatureParams,
  type EvaluatedFeature,
  type EvaluatedSplitBodyFragment,
  type ExtrudeFeatureParams,
  type FeatureId,
  type FeatureInput,
  type FeatureNode,
  type FeatureUpdatePatch,
  type FilletFeatureParams,
  type HoleFeatureParams,
  type KindSequenceCounters,
  type LinearPatternFeatureParams,
  type LoftFeatureParams,
  type MirrorFeatureParams,
  type MoldCompensationFeatureParams,
  type MoveCopyBodyFeatureParams,
  type PatternAxisRef,
  type RevolveFeatureParams,
  type RibFeatureParams,
  type ScaleBodyFeatureParams,
  type ShellFeatureParams,
  type SplitBodyFeatureParams,
  type SweepFeatureParams,
  type SweepSpineRef,
} from './feature-schema.js';
import {
  deserializeDocument,
  migrateDocumentPayload,
  serializeDocument,
} from './document-persistence.js';
import {
  cloneConfigurationTable,
  evaluateParameterTable,
  extractExpressionDependencies,
  getActiveConfigurationRow,
  normalizeConfigurationRow,
  normalizeFeatureParameterBinding,
  normalizeUserParameterSpec,
  ParameterError,
  resolveEffectiveParameters,
  validateConfigurationRow,
  type DocumentConfigurationRow,
  type DocumentConfigurationTable,
  type EvaluatedParameter,
  type FeatureParameterBinding,
  type ParameterTableEvaluation,
  type UserParameterSpec,
} from '../parameters/index.js';
import {
  resolveFeatureWithBindings,
  validateFeatureParameterBinding,
} from './parameter-bindings.js';
import {
  getDirectFeatureDependencies,
  getValidFeatureReorderRange,
  TimelineReorderError,
  validateFeatureReorder,
  type FeatureReorderValidation,
  type TimelineReorderErrorCode,
  type TimelineReorderErrorOptions,
} from './timeline-reorder.js';

export {
  getDirectFeatureDependencies,
  getValidFeatureReorderRange,
  TimelineReorderError,
  validateFeatureReorder,
  type FeatureReorderValidation,
  type TimelineReorderErrorCode,
  type TimelineReorderErrorOptions,
};

/** Optional per-body tessellation override hook evaluated against each body's bounding box. */
export type DocumentTessellationResolver = (
  bbox: BoundingBox,
  precisionProfile: PrecisionProfileId,
  base: TessellationOptions,
) => TessellationOptions | undefined;

/** Configuration options for creating a DocumentSession. */
export interface DocumentSessionOptions {
  readonly documentName?: string | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  readonly tessellationOptions?: TessellationOptions | undefined;
  readonly tessellationResolver?: DocumentTessellationResolver | undefined;
  readonly parameters?: readonly UserParameterSpec[] | undefined;
  readonly parameterBindings?: readonly FeatureParameterBinding[] | undefined;
}

type TopologyResolver = () => TopologyTagTable;

interface CachedSplitFragment {
  readonly fragmentIndex: number;
  readonly shapeId: ShapeId;
  readonly volume: number;
  readonly boundingBox: BoundingBox;
  cachedMeshKey: string | null;
  cachedMesh: TessellatedMeshWithFaces | null;
}

interface CachedBody {
  readonly signature: string;
  readonly shapeId: ShapeId;
  readonly volume: number;
  readonly boundingBox: BoundingBox;
  topology: TopologyTagTable | null;
  readonly resolveTopology: TopologyResolver;
  cachedMeshKey: string | null;
  cachedMesh: TessellatedMeshWithFaces | null;
  readonly holeDroMetadata?: HoleDroMetadata | undefined;
  readonly holeThreadMetadata?: ResolvedHoleThreadMetadata | null | undefined;
  readonly splitFragments?: readonly CachedSplitFragment[] | undefined;
  /** True when shapeId is borrowed from an upstream CachedBody (zero-handle passthrough; never released here). */
  readonly borrowedShape?: boolean | undefined;
}

interface CachedSketch {
  readonly signature: string;
  readonly frame: SketchPlaneFrame;
  readonly solveResult: SketchSolveResult;
  readonly profiles: readonly SketchProfileRegion[];
}

interface CachedSketch3D {
  readonly signature: string;
  readonly shapeId: ShapeId | null;
  readonly boundingBox: BoundingBox | null;
  readonly wireframe: EvaluatedSketch3DSegmentSet;
  readonly params: Sketch3DFeatureParams;
}

interface CachedDatumPlane {
  readonly signature: string;
  readonly frame: SketchPlaneFrame;
}

interface CachedDatumAxis {
  readonly signature: string;
  readonly axis: DatumAxisFrame;
}

interface BuiltSolidResult {
  readonly shapeId: ShapeId;
  readonly resolveTopology: TopologyResolver;
  readonly holeDroMetadata?: HoleDroMetadata | undefined;
  readonly holeThreadMetadata?: ResolvedHoleThreadMetadata | null | undefined;
  readonly splitFragments?: readonly CachedSplitFragment[] | undefined;
  /** True when shapeId is borrowed from an upstream CachedBody (zero-handle passthrough; never released here). */
  readonly borrowedShape?: boolean | undefined;
}

const EMPTY_BREP_EVOLUTION: BRepEvolution = {
  resultFaceCount: 0,
  resultEdgeCount: 0,
  modifiedIndexed: [],
  generatedIndexed: [],
  deletedIndexed: [],
  edgeModifiedIndexed: [],
  edgeGeneratedIndexed: [],
  edgeDeletedIndexed: [],
  firstShapeIndexed: [],
  lastShapeIndexed: [],
  spineGeneratedIndexed: [],
};

function extractOpenPolylineChain2D(
  entities: readonly SketchEntity[],
  entityIds: readonly SketchEntityId[] | undefined,
  weldTolMm: number,
  featureId: FeatureId,
): readonly Vec2[] {
  const pointsById = new Map<SketchEntityId, Vec2>();
  const allLines: Extract<SketchEntity, { readonly kind: 'line' }>[] = [];
  for (const ent of entities) {
    if (ent.kind === 'point') {
      pointsById.set(ent.id, [ent.x, ent.y]);
    } else if (ent.kind === 'line') {
      allLines.push(ent);
    }
  }

  let selectedLines: Extract<SketchEntity, { readonly kind: 'line' }>[];
  if (entityIds !== undefined && entityIds.length > 0) {
    const lineById = new Map(allLines.map((l) => [l.id, l]));
    selectedLines = [];
    for (const eid of entityIds) {
      const line = lineById.get(eid);
      if (line === undefined) {
        throw new RangeError(`Rib "${featureId}" references unknown sketch line entity "${eid}"`);
      }
      selectedLines.push(line);
    }
  } else {
    selectedLines = allLines.filter((l) => !l.construction);
  }

  if (selectedLines.length === 0) {
    throw new RangeError(`Rib "${featureId}" sketch contains no non-construction line entities`);
  }

  const tol = Math.max(weldTolMm, 1e-6);
  const vertices: Vec2[] = [];
  const findOrAddVertex = (pt: Vec2): number => {
    for (let i = 0; i < vertices.length; i++) {
      const v = vertices[i]!;
      if (Math.hypot(v[0] - pt[0], v[1] - pt[1]) <= tol) {
        return i;
      }
    }
    vertices.push([pt[0], pt[1]]);
    return vertices.length - 1;
  };

  const adj: { readonly to: number; readonly edgeIdx: number }[][] = [];
  const ensureAdj = (v: number): void => {
    while (adj.length <= v) {
      adj.push([]);
    }
  };

  let edgeCount = 0;
  for (const line of selectedLines) {
    const pStart = pointsById.get(line.startPointId);
    const pEnd = pointsById.get(line.endPointId);
    if (pStart === undefined || pEnd === undefined) {
      throw new RangeError(`Rib "${featureId}" line "${line.id}" has missing endpoint point`);
    }
    if (Math.hypot(pEnd[0] - pStart[0], pEnd[1] - pStart[1]) <= 1e-9) {
      throw new RangeError(`Rib "${featureId}" line "${line.id}" has zero length`);
    }
    const v0 = findOrAddVertex(pStart);
    const v1 = findOrAddVertex(pEnd);
    if (v0 === v1) {
      throw new RangeError(`Rib "${featureId}" line "${line.id}" collapses onto a single vertex`);
    }
    ensureAdj(Math.max(v0, v1));
    adj[v0]!.push({ to: v1, edgeIdx: edgeCount });
    adj[v1]!.push({ to: v0, edgeIdx: edgeCount });
    edgeCount += 1;
  }

  const endpoints: number[] = [];
  for (let v = 0; v < vertices.length; v++) {
    const deg = adj[v]?.length ?? 0;
    if (deg === 1) {
      endpoints.push(v);
    } else if (deg !== 2) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        `Rib "${featureId}" sketch must form a single non-branching open polyline chain`,
      );
    }
  }
  if (endpoints.length !== 2) {
    throw new TopologyOperationError(
      'INVALID_SOLID_OPERATION',
      `Rib "${featureId}" sketch must be a single open polyline chain (found ${String(endpoints.length)} endpoints)`,
    );
  }

  const ordered: Vec2[] = [];
  const usedEdges = new Set<number>();
  let current = endpoints[0]!;
  ordered.push(vertices[current]!);
  while (usedEdges.size < edgeCount) {
    const nextEdge = adj[current]!.find((e) => !usedEdges.has(e.edgeIdx));
    if (nextEdge === undefined) {
      break;
    }
    usedEdges.add(nextEdge.edgeIdx);
    current = nextEdge.to;
    ordered.push(vertices[current]!);
  }

  if (usedEdges.size !== edgeCount) {
    throw new TopologyOperationError(
      'INVALID_SOLID_OPERATION',
      `Rib "${featureId}" sketch contains disconnected line segments`,
    );
  }
  return ordered;
}

function cloneMeshWithFaces(mesh: TessellatedMeshWithFaces): TessellatedMeshWithFaces {
  const positions = new Float32Array(mesh.positions.length);
  positions.set(mesh.positions);
  const normals = new Float32Array(mesh.normals.length);
  normals.set(mesh.normals);
  const indices = new Uint32Array(mesh.indices.length);
  indices.set(mesh.indices);
  const faceGroups = new Int32Array(mesh.faceGroups.length);
  faceGroups.set(mesh.faceGroups);
  return {
    positions,
    normals,
    indices,
    vertexCount: mesh.vertexCount,
    triangleCount: mesh.triangleCount,
    faceGroups,
    faceCount: mesh.faceCount,
  };
}

function normalizeUnitVec3(label: string, v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (!Number.isFinite(len) || len <= 1e-12) {
    throw new RangeError(`${label} must have non-zero length`);
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

function clonePlaneFrame(frame: SketchPlaneFrame): SketchPlaneFrame {
  return {
    origin: [frame.origin[0], frame.origin[1], frame.origin[2]],
    xAxis: [frame.xAxis[0], frame.xAxis[1], frame.xAxis[2]],
    yAxis: [frame.yAxis[0], frame.yAxis[1], frame.yAxis[2]],
    normal: [frame.normal[0], frame.normal[1], frame.normal[2]],
  };
}

function cloneDatumAxisFrame(axis: DatumAxisFrame): DatumAxisFrame {
  return {
    origin: [axis.origin[0], axis.origin[1], axis.origin[2]],
    direction: [axis.direction[0], axis.direction[1], axis.direction[2]],
  };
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
  const suppressed = input.suppressed === true;

  switch (input.kind) {
    case 'box':
      return {
        id,
        name,
        kind: 'box',
        params: normalizeBoxParams(input.params),
        visible,
        suppressed,
      };
    case 'cylinder':
      return {
        id,
        name,
        kind: 'cylinder',
        params: normalizeCylinderParams(input.params),
        visible,
        suppressed,
      };
    case 'sphere':
      return {
        id,
        name,
        kind: 'sphere',
        params: normalizeSphereParams(input.params),
        visible,
        suppressed,
      };
    case 'sketch':
      return {
        id,
        name,
        kind: 'sketch',
        params: normalizeSketchParams(input.params),
        visible,
        suppressed,
      };
    case 'extrude':
      return {
        id,
        name,
        kind: 'extrude',
        params: normalizeExtrudeParams(input.params),
        visible,
        suppressed,
      };
    case 'revolve':
      return {
        id,
        name,
        kind: 'revolve',
        params: normalizeRevolveParams(input.params),
        visible,
        suppressed,
      };
    case 'fillet':
      return {
        id,
        name,
        kind: 'fillet',
        params: normalizeFilletParams(input.params),
        visible,
        suppressed,
      };
    case 'chamfer':
      return {
        id,
        name,
        kind: 'chamfer',
        params: normalizeChamferParams(input.params),
        visible,
        suppressed,
      };
    case 'shell':
      return {
        id,
        name,
        kind: 'shell',
        params: normalizeShellParams(input.params),
        visible,
        suppressed,
      };
    case 'boolean':
      return {
        id,
        name,
        kind: 'boolean',
        params: normalizeBooleanParams(input.params),
        visible,
        suppressed,
      };
    case 'datumPlane':
      return {
        id,
        name,
        kind: 'datumPlane',
        params: normalizeDatumPlaneParams(input.params),
        visible,
        suppressed,
      };
    case 'datumAxis':
      return {
        id,
        name,
        kind: 'datumAxis',
        params: normalizeDatumAxisParams(input.params),
        visible,
        suppressed,
      };
    case 'mirror':
      return {
        id,
        name,
        kind: 'mirror',
        params: normalizeMirrorParams(input.params),
        visible,
        suppressed,
      };
    case 'linearPattern':
      return {
        id,
        name,
        kind: 'linearPattern',
        params: normalizeLinearPatternParams(input.params),
        visible,
        suppressed,
      };
    case 'circularPattern':
      return {
        id,
        name,
        kind: 'circularPattern',
        params: normalizeCircularPatternParams(input.params),
        visible,
        suppressed,
      };
    case 'loft':
      return {
        id,
        name,
        kind: 'loft',
        params: normalizeLoftParams(input.params),
        visible,
        suppressed,
      };
    case 'sweep':
      return {
        id,
        name,
        kind: 'sweep',
        params: normalizeSweepParams(input.params),
        visible,
        suppressed,
      };
    case 'hole':
      return {
        id,
        name,
        kind: 'hole',
        params: normalizeHoleParams(input.params),
        visible,
        suppressed,
      };
    case 'draft':
      return {
        id,
        name,
        kind: 'draft',
        params: normalizeDraftParams(input.params),
        visible,
        suppressed,
      };
    case 'rib':
      return {
        id,
        name,
        kind: 'rib',
        params: normalizeRibParams(input.params),
        visible,
        suppressed,
      };
    case 'splitBody':
      return {
        id,
        name,
        kind: 'splitBody',
        params: normalizeSplitBodyParams(input.params),
        visible,
        suppressed,
      };
    case 'scaleBody':
      return {
        id,
        name,
        kind: 'scaleBody',
        params: normalizeScaleBodyParams(input.params),
        visible,
        suppressed,
      };
    case 'moveCopyBody':
      return {
        id,
        name,
        kind: 'moveCopyBody',
        params: normalizeMoveCopyBodyParams(input.params),
        visible,
        suppressed,
      };
    case 'mold_compensation':
      return {
        id,
        name,
        kind: 'mold_compensation',
        params: normalizeMoldCompensationParams(input.params),
        visible,
        suppressed,
      };
    case 'sketch3d':
      return {
        id,
        name,
        kind: 'sketch3d',
        params: normalizeSketch3DParams(input.params),
        visible,
        suppressed,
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
  const suppressed = existing.suppressed === true;

  switch (patch.kind) {
    case 'box':
      return {
        id: existing.id,
        name,
        kind: 'box',
        params: normalizeBoxParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'cylinder':
      return {
        id: existing.id,
        name,
        kind: 'cylinder',
        params: normalizeCylinderParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'sphere':
      return {
        id: existing.id,
        name,
        kind: 'sphere',
        params: normalizeSphereParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'sketch':
      return {
        id: existing.id,
        name,
        kind: 'sketch',
        params: normalizeSketchParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'extrude':
      return {
        id: existing.id,
        name,
        kind: 'extrude',
        params: normalizeExtrudeParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'revolve':
      return {
        id: existing.id,
        name,
        kind: 'revolve',
        params: normalizeRevolveParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'fillet':
      return {
        id: existing.id,
        name,
        kind: 'fillet',
        params: normalizeFilletParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'chamfer':
      return {
        id: existing.id,
        name,
        kind: 'chamfer',
        params: normalizeChamferParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'shell':
      return {
        id: existing.id,
        name,
        kind: 'shell',
        params: normalizeShellParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'boolean':
      return {
        id: existing.id,
        name,
        kind: 'boolean',
        params: normalizeBooleanParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'datumPlane':
      return {
        id: existing.id,
        name,
        kind: 'datumPlane',
        params: normalizeDatumPlaneParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'datumAxis':
      return {
        id: existing.id,
        name,
        kind: 'datumAxis',
        params: normalizeDatumAxisParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'mirror':
      return {
        id: existing.id,
        name,
        kind: 'mirror',
        params: normalizeMirrorParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'linearPattern':
      return {
        id: existing.id,
        name,
        kind: 'linearPattern',
        params: normalizeLinearPatternParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'circularPattern':
      return {
        id: existing.id,
        name,
        kind: 'circularPattern',
        params: normalizeCircularPatternParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'loft':
      return {
        id: existing.id,
        name,
        kind: 'loft',
        params: normalizeLoftParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'sweep':
      return {
        id: existing.id,
        name,
        kind: 'sweep',
        params: normalizeSweepParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'hole':
      return {
        id: existing.id,
        name,
        kind: 'hole',
        params: normalizeHoleParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'draft':
      return {
        id: existing.id,
        name,
        kind: 'draft',
        params: normalizeDraftParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'rib':
      return {
        id: existing.id,
        name,
        kind: 'rib',
        params: normalizeRibParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'splitBody':
      return {
        id: existing.id,
        name,
        kind: 'splitBody',
        params: normalizeSplitBodyParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'scaleBody':
      return {
        id: existing.id,
        name,
        kind: 'scaleBody',
        params: normalizeScaleBodyParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'moveCopyBody':
      return {
        id: existing.id,
        name,
        kind: 'moveCopyBody',
        params: normalizeMoveCopyBodyParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'mold_compensation':
      return {
        id: existing.id,
        name,
        kind: 'mold_compensation',
        params: normalizeMoldCompensationParams(patch.params),
        visible: existing.visible,
        suppressed,
      };
    case 'sketch3d':
      return {
        id: existing.id,
        name,
        kind: 'sketch3d',
        params: normalizeSketch3DParams(patch.params),
        visible: existing.visible,
        suppressed,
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
  readonly #tessellationResolver: DocumentTessellationResolver | undefined;
  readonly #bodyCache = new Map<FeatureId, CachedBody>();
  readonly #sketchCache = new Map<FeatureId, CachedSketch>();
  readonly #sketch3DCache = new Map<FeatureId, CachedSketch3D>();
  readonly #datumPlaneCache = new Map<FeatureId, CachedDatumPlane>();
  readonly #datumAxisCache = new Map<FeatureId, CachedDatumAxis>();
  #consumedTargets = new Set<FeatureId>();
  #configSuppressedIds = new Set<FeatureId>();
  #suppressedByDep = new Set<FeatureId>();
  #rolledBackIds = new Set<FeatureId>();
  #evaluatedParameters: ParameterTableEvaluation = { values: {}, evaluationOrder: [] };
  #resolvedFeatures = new Map<FeatureId, FeatureNode>();
  #activeMoldCompByFeature = new Map<FeatureId, ActiveMoldCompensationMeta>();
  readonly #undoStack: DocumentState[] = [];
  readonly #redoStack: DocumentState[] = [];
  #state: DocumentState;
  #disposed = false;

  /** Hydrate a DocumentSession from a `.sjcad.json` (or legacy `v0`) JSON string. */
  static fromJSON(
    kernel: BRepKernel,
    json: string,
    options?: Pick<DocumentSessionOptions, 'tessellationOptions' | 'tessellationResolver'>,
  ): DocumentSession {
    const state = deserializeDocument(json);
    const session = new DocumentSession(kernel, [], {
      documentName: state.name,
      precisionProfile: state.precisionProfile,
      tessellationOptions: options?.tessellationOptions,
      tessellationResolver: options?.tessellationResolver,
    });
    try {
      session.loadState(state);
      return session;
    } catch (error: unknown) {
      session.dispose(false);
      throw error;
    }
  }

  constructor(
    kernel: BRepKernel,
    initialFeatures: readonly FeatureInput[] = [],
    options?: DocumentSessionOptions,
  ) {
    this.#kernel = kernel;
    this.#sketchSolver = createDoglegSketchSolver();
    this.#tessellationOptions = options?.tessellationOptions;
    this.#tessellationResolver = options?.tessellationResolver;

    const documentName = options?.documentName?.trim();
    const precisionProfile: PrecisionProfileId =
      options?.precisionProfile !== undefined
        ? getPrecisionProfile(options.precisionProfile).id
        : 'machining';
    let nextFeatureSequence = 1;
    const nextKindSequence: {
      box: number;
      cylinder: number;
      sphere: number;
      sketch: number;
      extrude: number;
      revolve: number;
      fillet: number;
      chamfer: number;
      shell: number;
      boolean: number;
      datumPlane: number;
      datumAxis: number;
      mirror: number;
      linearPattern: number;
      circularPattern: number;
      loft: number;
      sweep: number;
      hole?: number;
      draft?: number;
      rib?: number;
      splitBody?: number;
      scaleBody?: number;
      moveCopyBody?: number;
      mold_compensation?: number;
      sketch3d?: number;
    } = {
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
    };
    const features: FeatureNode[] = [];

    for (const input of initialFeatures) {
      const id = `feat-${String(nextFeatureSequence++)}`;
      const kindIndex = nextKindSequence[input.kind] ?? 1;
      nextKindSequence[input.kind] = kindIndex + 1;
      const node = buildFeatureNode(input, id, defaultFeatureName(input.kind, kindIndex));
      features.push(node);
    }

    const normalizedParameters =
      options?.parameters !== undefined && options.parameters.length > 0
        ? options.parameters.map(normalizeUserParameterSpec)
        : undefined;
    const initialEvalParams: ParameterTableEvaluation =
      normalizedParameters !== undefined
        ? evaluateParameterTable(normalizedParameters)
        : { values: {}, evaluationOrder: [] };

    let normalizedBindings: FeatureParameterBinding[] | undefined;
    if (options?.parameterBindings !== undefined && options.parameterBindings.length > 0) {
      const featureById = new Map<FeatureId, FeatureNode>(features.map((f) => [f.id, f]));
      const dedup = new Map<string, FeatureParameterBinding>();
      for (const rawBinding of options.parameterBindings) {
        const binding = normalizeFeatureParameterBinding(rawBinding);
        const target = featureById.get(binding.featureId);
        if (target === undefined) {
          throw new ParameterError(
            'INVALID_BINDING_TARGET',
            `Parameter binding references unknown featureId "${binding.featureId}"`,
          );
        }
        validateFeatureParameterBinding(target, binding, initialEvalParams.values);
        dedup.set(`${binding.featureId}::${binding.targetPath}`, binding);
      }
      normalizedBindings = [...dedup.values()].sort((a, b) =>
        a.featureId !== b.featureId
          ? a.featureId.localeCompare(b.featureId)
          : a.targetPath.localeCompare(b.targetPath),
      );
    }

    this.#evaluatedParameters = initialEvalParams;
    this.#state = {
      schemaVersion: CURRENT_DOCUMENT_SCHEMA_VERSION,
      name: documentName !== undefined && documentName.length > 0 ? documentName : 'Part1',
      precisionProfile,
      features,
      rollbackFeatureId: null,
      nextFeatureSequence,
      nextKindSequence,
      ...(normalizedParameters !== undefined ? { parameters: normalizedParameters } : {}),
      ...(normalizedBindings !== undefined ? { parameterBindings: normalizedBindings } : {}),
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

  #releaseCachedBody(cached: CachedBody): void {
    if (cached.borrowedShape === true) {
      return;
    }
    const released = new Set<ShapeId>();
    if (cached.splitFragments !== undefined) {
      for (const frag of cached.splitFragments) {
        if (!released.has(frag.shapeId)) {
          released.add(frag.shapeId);
          this.#kernel.releaseShape(frag.shapeId);
        }
      }
    }
    if (!released.has(cached.shapeId)) {
      this.#kernel.releaseShape(cached.shapeId);
    }
  }

  #releaseCachedSketch3D(cached: CachedSketch3D): void {
    if (cached.shapeId !== null) {
      this.#kernel.releaseShape(cached.shapeId);
    }
  }

  #getBodyTopology(cached: CachedBody): TopologyTagTable {
    if (cached.topology === null) {
      cached.topology = cached.resolveTopology();
    }
    return cached.topology;
  }

  #getBodyMesh(cached: CachedBody, options: TessellationOptions): TessellatedMeshWithFaces {
    const key = `${String(options.linearDeflection ?? '')}|${String(options.angularDeflection ?? '')}`;
    if (cached.cachedMesh === null || cached.cachedMeshKey !== key) {
      cached.cachedMesh = this.#kernel.tessellateWithFaces(cached.shapeId, options);
      cached.cachedMeshKey = key;
    }
    return cloneMeshWithFaces(cached.cachedMesh);
  }

  #getSplitFragmentMesh(
    frag: CachedSplitFragment,
    options: TessellationOptions,
  ): TessellatedMeshWithFaces {
    const key = `${String(options.linearDeflection ?? '')}|${String(options.angularDeflection ?? '')}`;
    if (frag.cachedMesh === null || frag.cachedMeshKey !== key) {
      frag.cachedMesh = this.#kernel.tessellateWithFaces(frag.shapeId, options);
      frag.cachedMeshKey = key;
    }
    return cloneMeshWithFaces(frag.cachedMesh);
  }

  #createCachedBody(
    signature: string,
    shapeId: ShapeId,
    volume: number,
    boundingBox: BoundingBox,
    resolveTopology: TopologyResolver,
    extras?: {
      readonly holeDroMetadata?: HoleDroMetadata | undefined;
      readonly holeThreadMetadata?: ResolvedHoleThreadMetadata | null | undefined;
      readonly splitFragments?: readonly CachedSplitFragment[] | undefined;
      readonly borrowedShape?: boolean | undefined;
    },
  ): CachedBody {
    return {
      signature,
      shapeId,
      volume,
      boundingBox,
      topology: null,
      resolveTopology,
      cachedMeshKey: null,
      cachedMesh: null,
      ...(extras?.holeDroMetadata !== undefined
        ? { holeDroMetadata: extras.holeDroMetadata }
        : {}),
      ...(extras?.holeThreadMetadata !== undefined
        ? { holeThreadMetadata: extras.holeThreadMetadata }
        : {}),
      ...(extras?.splitFragments !== undefined ? { splitFragments: extras.splitFragments } : {}),
      ...(extras?.borrowedShape === true ? { borrowedShape: true } : {}),
    };
  }

  #applyBooleanOperationWithTopology(
    featureId: FeatureId,
    operation: BooleanOperationKind,
    toolSolids: readonly ShapeId[],
    toolTopologyResolvers: readonly TopologyResolver[],
    targetFeatureIds: readonly FeatureId[],
    profile: PrecisionProfile,
    tempShapeIds: ShapeId[],
  ): BuiltSolidResult {
    if (operation === 'new') {
      if (toolSolids.length === 1) {
        return { shapeId: toolSolids[0]!, resolveTopology: toolTopologyResolvers[0]! };
      }
      // Resolve tool topologies eagerly before temp tool handles are released in caller finally.
      const resolvedToolTopologies = toolTopologyResolvers.map((resolve) => resolve());
      const compound = this.#kernel.makeCompound(toolSolids);
      tempShapeIds.push(compound);
      return {
        shapeId: compound,
        resolveTopology: () => {
          const faces = this.#kernel.getFaceDescriptors(compound);
          const edges = this.#kernel.getEdgeDescriptors(compound);
          return mergeTopologyTagTables(resolvedToolTopologies, faces, edges, featureId);
        },
      };
    }

    const targetShapeIds: ShapeId[] = [];
    const targetTopologies: TopologyTagTable[] = [];
    for (const tid of targetFeatureIds) {
      const targetBody = this.#bodyCache.get(tid);
      if (targetBody === undefined) {
        throw new Error(`Boolean target feature "${tid}" does not resolve to an upstream solid`);
      }
      targetShapeIds.push(targetBody.shapeId);
      targetTopologies.push(this.#getBodyTopology(targetBody));
    }

    // Resolve temporary tool topologies before tempShapeIds releases them.
    const resolvedToolTopologies = toolTopologyResolvers.map((resolve) => resolve());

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

    const parentTopologies: readonly TopologyTagTable[] = [baseTopology, ...resolvedToolTopologies];
    const evolution = res.evolution;
    const resultShapeId = res.shapeId;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return propagateTopologyTags(
          featureId,
          'boolean',
          parentTopologies,
          evolution,
          resultFaces,
          resultEdges,
        );
      },
    };
  }

  #buildAdvancedExtrudeShape(
    featureId: FeatureId,
    params: ExtrudeFeatureParams,
    sketch: CachedSketch,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const regions = selectProfileRegions(sketch.profiles, params.profileIds, featureId);
    const targetIds = params.targetFeatureIds ?? [];
    const normal = sketch.frame.normal;

    const resolveExtentForRegion = (): {
      readonly frame: SketchPlaneFrame;
      readonly extent: AdvancedExtrudeExtent;
      readonly direction: 'normal' | 'reversed';
      readonly symmetricDualTaperDist?: number | undefined;
    } => {
      switch (params.extent.kind) {
        case 'blind':
          return {
            frame: sketch.frame,
            extent: { kind: 'blind', distanceMm: params.extent.distance },
            direction: params.extent.direction === 'reverse' ? 'reversed' : 'normal',
          };
        case 'symmetric':
          if (params.taperAngleRad !== undefined && Math.abs(params.taperAngleRad) > 1e-12) {
            return {
              frame: sketch.frame,
              extent: { kind: 'blind', distanceMm: 0.5 * params.extent.distance },
              direction: 'normal',
              symmetricDualTaperDist: 0.5 * params.extent.distance,
            };
          }
          return {
            frame: offsetFrameAlongNormal(sketch.frame, -0.5 * params.extent.distance),
            extent: { kind: 'blind', distanceMm: params.extent.distance },
            direction: 'normal',
          };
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

          let startShift = 0;
          let extrudeDist = 0;
          if (params.extent.direction === 'normal') {
            startShift = -entryPad;
            extrudeDist = Math.max(0, maxT) + pad - startShift;
          } else if (params.extent.direction === 'reverse') {
            startShift = entryPad;
            extrudeDist = Math.min(0, minT) - pad - startShift;
          } else {
            startShift = Math.min(0, minT) - pad;
            extrudeDist = Math.max(0, maxT) + pad - startShift;
          }
          return {
            frame: offsetFrameAlongNormal(sketch.frame, startShift),
            extent: { kind: 'blind', distanceMm: Math.abs(extrudeDist) },
            direction: extrudeDist >= 0 ? 'normal' : 'reversed',
          };
        }
        case 'upToFace': {
          const extTargetBody = this.#bodyCache.get(params.extent.targetFeatureId);
          if (extTargetBody === undefined) {
            throw new Error(
              `Extrude "${featureId}" upToFace target "${params.extent.targetFeatureId}" does not resolve to an upstream solid`,
            );
          }
          const targetFaces = this.#kernel.getFaceDescriptors(extTargetBody.shapeId);
          const targetFaceIndex = resolveFaceSelector(
            params.extent.face,
            targetFaces,
            this.#getBodyTopology(extTargetBody),
            featureId,
          );
          return {
            frame: sketch.frame,
            extent: {
              kind: 'upToFace',
              targetShapeId: extTargetBody.shapeId,
              targetFaceIndex,
            },
            direction: params.extent.direction === 'reverse' ? 'reversed' : 'normal',
          };
        }
        case 'offsetFromFace': {
          const extTargetBody = this.#bodyCache.get(params.extent.targetFeatureId);
          if (extTargetBody === undefined) {
            throw new Error(
              `Extrude "${featureId}" offsetFromFace target "${params.extent.targetFeatureId}" does not resolve to an upstream solid`,
            );
          }
          const targetFaces = this.#kernel.getFaceDescriptors(extTargetBody.shapeId);
          const targetFaceIndex = resolveFaceSelector(
            params.extent.face,
            targetFaces,
            this.#getBodyTopology(extTargetBody),
            featureId,
          );
          return {
            frame: sketch.frame,
            extent: {
              kind: 'offsetFromFace',
              targetShapeId: extTargetBody.shapeId,
              targetFaceIndex,
              offsetMm: params.extent.offsetMm,
            },
            direction: params.extent.direction === 'reverse' ? 'reversed' : 'normal',
          };
        }
        case 'upToNext': {
          const upToNextTargetId = params.extent.targetFeatureId ?? targetIds[0];
          if (upToNextTargetId === undefined) {
            throw new Error(`Extrude "${featureId}" upToNext extent requires a target solid`);
          }
          const extTargetBody = this.#bodyCache.get(upToNextTargetId);
          if (extTargetBody === undefined) {
            throw new Error(
              `Extrude "${featureId}" upToNext target "${upToNextTargetId}" does not resolve to an upstream solid`,
            );
          }
          return {
            frame: sketch.frame,
            extent: { kind: 'upToNext', targetShapeId: extTargetBody.shapeId },
            direction: params.extent.direction === 'reverse' ? 'reversed' : 'normal',
          };
        }
      }
    };

    const resolvedExtent = resolveExtentForRegion();
    const tempShapeIds: ShapeId[] = [];
    let finalShapeId: ShapeId | undefined;
    try {
      const buildFallbackTopology = (shapeId: ShapeId): TopologyResolver => () => {
        const faces = this.#kernel.getFaceDescriptors(shapeId);
        const edges = this.#kernel.getEdgeDescriptors(shapeId);
        return propagateTopologyTags(
          featureId,
          'extrude',
          [],
          EMPTY_BREP_EVOLUTION,
          faces,
          edges,
        );
      };

      const buildSingleRegionNew = (region: SketchProfileRegion): ShapeId => {
        if (resolvedExtent.symmetricDualTaperDist !== undefined) {
          const posRes = buildAdvancedExtrude(
            this.#kernel,
            {
              frame: resolvedExtent.frame,
              region,
              extent: { kind: 'blind', distanceMm: resolvedExtent.symmetricDualTaperDist },
              direction: 'normal',
              ...(params.taperAngleRad !== undefined ? { taperAngleRad: params.taperAngleRad } : {}),
              ...(params.thinFeature !== undefined ? { thinFeature: params.thinFeature } : {}),
              operation: 'new',
            },
            profile.id,
          );
          tempShapeIds.push(posRes.shapeId);
          const negRes = buildAdvancedExtrude(
            this.#kernel,
            {
              frame: resolvedExtent.frame,
              region,
              extent: { kind: 'blind', distanceMm: resolvedExtent.symmetricDualTaperDist },
              direction: 'reversed',
              ...(params.taperAngleRad !== undefined ? { taperAngleRad: params.taperAngleRad } : {}),
              ...(params.thinFeature !== undefined ? { thinFeature: params.thinFeature } : {}),
              operation: 'new',
            },
            profile.id,
          );
          tempShapeIds.push(negRes.shapeId);
          const fused = this.#kernel.booleanOpWithHistory('union', posRes.shapeId, [negRes.shapeId], {
            fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
            simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
          });
          tempShapeIds.push(fused.shapeId);
          return fused.shapeId;
        }
        const built = buildAdvancedExtrude(
          this.#kernel,
          {
            frame: resolvedExtent.frame,
            region,
            extent: resolvedExtent.extent,
            direction: resolvedExtent.direction,
            ...(params.taperAngleRad !== undefined ? { taperAngleRad: params.taperAngleRad } : {}),
            ...(params.thinFeature !== undefined ? { thinFeature: params.thinFeature } : {}),
            operation: 'new',
          },
          profile.id,
        );
        tempShapeIds.push(built.shapeId);
        return built.shapeId;
      };

      if (params.operation === 'new') {
        const toolSolids: ShapeId[] = [];
        const toolResolvers: TopologyResolver[] = [];
        for (const region of regions) {
          const sid = buildSingleRegionNew(region);
          toolSolids.push(sid);
          toolResolvers.push(buildFallbackTopology(sid));
        }
        const res = this.#applyBooleanOperationWithTopology(
          featureId,
          'new',
          toolSolids,
          toolResolvers,
          [],
          profile,
          tempShapeIds,
        );
        finalShapeId = res.shapeId;
        return res;
      }

      // Operation is 'join' | 'cut' | 'intersect'.
      // Resolve base solid (single or merged compound).
      const targetShapeIds: ShapeId[] = [];
      const targetTopologies: TopologyTagTable[] = [];
      for (const tid of targetIds) {
        const targetBody = this.#bodyCache.get(tid);
        if (targetBody === undefined) {
          throw new Error(`Boolean target feature "${tid}" does not resolve to an upstream solid`);
        }
        targetShapeIds.push(targetBody.shapeId);
        targetTopologies.push(this.#getBodyTopology(targetBody));
      }
      let currentBaseId: ShapeId;
      let currentBaseTopology: TopologyTagTable;
      if (targetShapeIds.length === 1) {
        currentBaseId = targetShapeIds[0]!;
        currentBaseTopology = targetTopologies[0]!;
      } else {
        currentBaseId = this.#kernel.makeCompound(targetShapeIds);
        tempShapeIds.push(currentBaseId);
        const baseFaces = this.#kernel.getFaceDescriptors(currentBaseId);
        const baseEdges = this.#kernel.getEdgeDescriptors(currentBaseId);
        currentBaseTopology = mergeTopologyTagTables(targetTopologies, baseFaces, baseEdges, featureId);
      }

      if (resolvedExtent.symmetricDualTaperDist !== undefined) {
        const toolSolids: ShapeId[] = [];
        const toolResolvers: TopologyResolver[] = [];
        for (const region of regions) {
          const sid = buildSingleRegionNew(region);
          toolSolids.push(sid);
          toolResolvers.push(buildFallbackTopology(sid));
        }
        const res = this.#applyBooleanOperationWithTopology(
          featureId,
          params.operation,
          toolSolids,
          toolResolvers,
          targetIds,
          profile,
          tempShapeIds,
        );
        finalShapeId = res.shapeId;
        return res;
      }

      let lastEvolution: BRepEvolution | undefined;
      for (let i = 0; i < regions.length; i++) {
        const region = regions[i]!;
        const built = buildAdvancedExtrude(
          this.#kernel,
          {
            frame: resolvedExtent.frame,
            region,
            extent: resolvedExtent.extent,
            direction: resolvedExtent.direction,
            ...(params.taperAngleRad !== undefined ? { taperAngleRad: params.taperAngleRad } : {}),
            ...(params.thinFeature !== undefined ? { thinFeature: params.thinFeature } : {}),
            operation: params.operation,
            targetShapeId: currentBaseId,
          },
          profile.id,
        );
        tempShapeIds.push(built.shapeId);
        if (i < regions.length - 1) {
          const interFaces = this.#kernel.getFaceDescriptors(built.shapeId);
          const interEdges = this.#kernel.getEdgeDescriptors(built.shapeId);
          currentBaseTopology = propagateTopologyTags(
            featureId,
            'boolean',
            [currentBaseTopology],
            built.evolution ?? EMPTY_BREP_EVOLUTION,
            interFaces,
            interEdges,
          );
        }
        currentBaseId = built.shapeId;
        lastEvolution = built.evolution;
      }

      finalShapeId = currentBaseId;
      const capturedShapeId = currentBaseId;
      const capturedParentTopo = currentBaseTopology;
      const capturedEvo = lastEvolution ?? EMPTY_BREP_EVOLUTION;
      return {
        shapeId: capturedShapeId,
        resolveTopology: () => {
          const resultFaces = this.#kernel.getFaceDescriptors(capturedShapeId);
          const resultEdges = this.#kernel.getEdgeDescriptors(capturedShapeId);
          return propagateTopologyTags(
            featureId,
            'boolean',
            [capturedParentTopo],
            capturedEvo,
            resultFaces,
            resultEdges,
          );
        },
      };
    } finally {
      this.#releaseTempShapes(tempShapeIds, finalShapeId);
    }
  }

  #buildExtrudeShape(
    featureId: FeatureId,
    params: ExtrudeFeatureParams,
    sketch: CachedSketch,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const usesAdvanced =
      params.extent.kind === 'upToFace' ||
      params.extent.kind === 'upToNext' ||
      params.extent.kind === 'offsetFromFace' ||
      params.taperAngleRad !== undefined ||
      params.thinFeature !== undefined;
    if (usesAdvanced) {
      return this.#buildAdvancedExtrudeShape(featureId, params, sketch, profile);
    }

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
      const toolTopologyResolvers: TopologyResolver[] = [];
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

        const extShapeId = extruded.shapeId;
        const extEvolution = extruded.evolution;
        const edgeEntityIds = faceWithEdges.edgeEntityIds;
        const sketchFeatureId = params.sketchFeatureId;
        toolTopologyResolvers.push(() => {
          const extFaces = this.#kernel.getFaceDescriptors(extShapeId);
          const extEdges = this.#kernel.getEdgeDescriptors(extShapeId);
          return buildSweepTopologyTags(
            featureId,
            sketchFeatureId,
            edgeEntityIds,
            extEvolution,
            extFaces,
            extEdges,
          );
        });
      }

      const result = this.#applyBooleanOperationWithTopology(
        featureId,
        params.operation,
        toolSolids,
        toolTopologyResolvers,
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

    let axisPoint3D: Vec3;
    let axisDirection3D: Vec3;
    if (params.axis.kind === 'datumAxis') {
      const datumAxis = this.#datumAxisCache.get(params.axis.datumFeatureId);
      if (datumAxis === undefined) {
        throw new Error(
          `Revolve "${featureId}" references missing upstream datum axis "${params.axis.datumFeatureId}"`,
        );
      }
      axisPoint3D = datumAxis.axis.origin;
      axisDirection3D = datumAxis.axis.direction;
    } else {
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

      axisPoint3D = point2DTo3D(sketch.frame, axisPt2D);
      axisDirection3D = vector2DTo3D(sketch.frame, axisDir2D);
    }

    const tempShapeIds: ShapeId[] = [];
    let finalShapeId: ShapeId | undefined;
    try {
      const toolSolids: ShapeId[] = [];
      const toolTopologyResolvers: TopologyResolver[] = [];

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

        const revShapeId = revolved.shapeId;
        const revEvolution = revolved.evolution;
        const edgeEntityIds = faceWithEdges.edgeEntityIds;
        const sketchFeatureId = params.sketchFeatureId;
        toolTopologyResolvers.push(() => {
          const revFaces = this.#kernel.getFaceDescriptors(revShapeId);
          const revEdges = this.#kernel.getEdgeDescriptors(revShapeId);
          return buildSweepTopologyTags(
            featureId,
            sketchFeatureId,
            edgeEntityIds,
            revEvolution,
            revFaces,
            revEdges,
          );
        });
      }

      const result = this.#applyBooleanOperationWithTopology(
        featureId,
        params.operation,
        toolSolids,
        toolTopologyResolvers,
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
    const targetTopology = this.#getBodyTopology(targetBody);
    const targetEdges = this.#kernel.getEdgeDescriptors(targetBody.shapeId);
    const specs: FilletEdgeSpec[] = params.edges.map((sel, idx) => {
      const edgeIndex = resolveEdgeSelector(sel, targetEdges, targetTopology, featureId);
      const radius = params.perEdgeRadii?.[idx] ?? params.radius;
      return { edgeIndex, radius };
    });

    let res;
    try {
      res = this.#kernel.filletShape(targetBody.shapeId, specs, profile.minFeatureSizeMm);
    } catch (error: unknown) {
      if (error instanceof TopologyOperationError) {
        const faultyEdgeTags = error.faultyEdgeIndices?.map(
          (ei) => targetTopology.edgeTags[ei] ?? `edge:${String(ei)}`,
        );
        throw new TopologyOperationError(error.code, error.message, {
          faultyEdgeIndices: error.faultyEdgeIndices,
          faultyEdgeTags,
          featureId,
        });
      }
      throw error;
    }

    const resultShapeId = res.shapeId;
    const evolution = res.evolution;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return propagateTopologyTags(
          featureId,
          'fillet',
          [targetTopology],
          evolution,
          resultFaces,
          resultEdges,
        );
      },
    };
  }

  #buildChamferShape(
    featureId: FeatureId,
    params: ChamferFeatureParams,
    targetBody: CachedBody,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const targetTopology = this.#getBodyTopology(targetBody);
    const targetEdges = this.#kernel.getEdgeDescriptors(targetBody.shapeId);
    const targetFaces =
      params.mode.kind !== 'symmetric' && params.mode.referenceFace !== undefined
        ? this.#kernel.getFaceDescriptors(targetBody.shapeId)
        : undefined;

    const referenceFaceIndex =
      params.mode.kind !== 'symmetric' &&
      params.mode.referenceFace !== undefined &&
      targetFaces !== undefined
        ? resolveFaceSelector(params.mode.referenceFace, targetFaces, targetTopology, featureId)
        : undefined;

    const specs: ChamferEdgeSpec[] = params.edges.map((sel) => {
      const edgeIndex = resolveEdgeSelector(sel, targetEdges, targetTopology, featureId);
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
          (ei) => targetTopology.edgeTags[ei] ?? `edge:${String(ei)}`,
        );
        throw new TopologyOperationError(error.code, error.message, {
          faultyEdgeIndices: error.faultyEdgeIndices,
          faultyEdgeTags,
          featureId,
        });
      }
      throw error;
    }

    const resultShapeId = res.shapeId;
    const evolution = res.evolution;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return propagateTopologyTags(
          featureId,
          'chamfer',
          [targetTopology],
          evolution,
          resultFaces,
          resultEdges,
        );
      },
    };
  }

  #buildShellShape(
    featureId: FeatureId,
    params: ShellFeatureParams,
    targetBody: CachedBody,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const targetTopology = this.#getBodyTopology(targetBody);
    const targetFaces = this.#kernel.getFaceDescriptors(targetBody.shapeId);
    const removeFaceIndices = params.facesToRemove.map((sel) =>
      resolveFaceSelector(sel, targetFaces, targetTopology, featureId),
    );

    const res = this.#kernel.shellShape(targetBody.shapeId, removeFaceIndices, params.thickness, {
      direction: params.direction,
      toleranceMm: profile.shellToleranceMm,
      joinType: params.joinType,
      booleanFuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
      simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
    });

    const resultShapeId = res.shapeId;
    const evolution = res.evolution;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return propagateTopologyTags(
          featureId,
          'shell',
          [targetTopology],
          evolution,
          resultFaces,
          resultEdges,
        );
      },
    };
  }

  #buildBooleanShape(
    featureId: FeatureId,
    params: BooleanFeatureParams,
    baseBody: CachedBody,
    toolBodies: readonly CachedBody[],
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const parentTopologies: readonly TopologyTagTable[] = [
      this.#getBodyTopology(baseBody),
      ...toolBodies.map((b) => this.#getBodyTopology(b)),
    ];
    const res = this.#kernel.booleanOpWithHistory(
      params.operation,
      baseBody.shapeId,
      toolBodies.map((b) => b.shapeId),
      {
        fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
        simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
      },
    );

    const resultShapeId = res.shapeId;
    const evolution = res.evolution;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return propagateTopologyTags(
          featureId,
          'boolean',
          parentTopologies,
          evolution,
          resultFaces,
          resultEdges,
        );
      },
    };
  }

  #resolvePlaneRef(
    planeRef: SketchPlaneRef,
    featureId: FeatureId,
    computedSignatures: ReadonlyMap<FeatureId, string>,
  ): { readonly frame: SketchPlaneFrame; readonly depSig: string } {
    if (planeRef.kind === 'origin') {
      const frame = resolveOriginPlaneFrame(planeRef.plane, planeRef.offset ?? 0);
      return { frame, depSig: `origin:${planeRef.plane}:${String(planeRef.offset ?? 0)}` };
    }

    if (planeRef.kind === 'datumPlane') {
      const datumCached = this.#datumPlaneCache.get(planeRef.datumFeatureId);
      const datumSig = computedSignatures.get(planeRef.datumFeatureId);
      if (datumCached === undefined || datumSig === undefined) {
        throw new Error(
          `Feature "${featureId}" references missing upstream datum plane "${planeRef.datumFeatureId}"`,
        );
      }
      const frame = offsetPlaneFrame(datumCached.frame, planeRef.offset ?? 0, false);
      return {
        frame,
        depSig: `datumPlane:${planeRef.datumFeatureId}@${datumSig}|${JSON.stringify(frame)}`,
      };
    }

    const sourceBody = this.#bodyCache.get(planeRef.sourceFeatureId);
    const sourceSig = computedSignatures.get(planeRef.sourceFeatureId);
    if (sourceBody === undefined || sourceSig === undefined) {
      throw new Error(
        `Feature "${featureId}" references missing upstream solid "${planeRef.sourceFeatureId}"`,
      );
    }

    let baseFrame: SketchPlaneFrame;
    if (planeRef.face.topoTag !== undefined && planeRef.face.topoTag.length > 0) {
      const sourceFaces = this.#kernel.getFaceDescriptors(sourceBody.shapeId);
      const resolvedFaceIndex = resolveFaceSelector(
        planeRef.face,
        sourceFaces,
        this.#getBodyTopology(sourceBody),
        featureId,
      );
      const planarFaces = this.#kernel.getPlanarFaces(sourceBody.shapeId);
      const planarMatch = planarFaces.find((pf) => pf.faceIndex === resolvedFaceIndex);
      if (planarMatch === undefined) {
        throw new TopologyOperationError(
          'MISSING_TOPOLOGY_REF',
          `Resolved face "${planeRef.face.topoTag}" (index=${String(resolvedFaceIndex)}) on "${planeRef.sourceFeatureId}" is not planar`,
          { featureId },
        );
      }
      baseFrame = planarMatch.frame;
    } else {
      baseFrame = this.#kernel.resolvePlanarFaceFrame(sourceBody.shapeId, planeRef.face);
    }

    const frame = offsetFrameAlongNormal(baseFrame, planeRef.offset ?? 0);
    return {
      frame,
      depSig: `planarFace:${planeRef.sourceFeatureId}@${sourceSig}|${JSON.stringify(frame)}`,
    };
  }

  #resolveAxisRef(
    axisRef: PatternAxisRef,
    featureId: FeatureId,
    computedSignatures: ReadonlyMap<FeatureId, string>,
  ): { readonly axis: DatumAxisFrame; readonly depSig: string } {
    if (axisRef.kind === 'datumAxis') {
      const cached = this.#datumAxisCache.get(axisRef.datumFeatureId);
      const sig = computedSignatures.get(axisRef.datumFeatureId);
      if (cached === undefined || sig === undefined) {
        throw new Error(
          `Feature "${featureId}" references missing upstream datum axis "${axisRef.datumFeatureId}"`,
        );
      }
      return {
        axis: cached.axis,
        depSig: `datumAxis:${axisRef.datumFeatureId}@${sig}`,
      };
    }

    const axis: DatumAxisFrame = {
      origin: [axisRef.origin[0], axisRef.origin[1], axisRef.origin[2]],
      direction: normalizeUnitVec3('axis.direction', axisRef.direction),
    };
    return {
      axis,
      depSig: `explicit3D:${JSON.stringify(axis)}`,
    };
  }

  #evaluateDatumPlane(
    featureId: FeatureId,
    params: DatumPlaneFeatureParams,
    computedSignatures: ReadonlyMap<FeatureId, string>,
  ): { readonly frame: SketchPlaneFrame; readonly depSig: string } {
    const def = params.definition;
    switch (def.kind) {
      case 'offsetFromPlane': {
        const base = this.#resolvePlaneRef(def.basePlane, featureId, computedSignatures);
        const frame = offsetPlaneFrame(base.frame, def.offset, def.flipNormal ?? false);
        return { frame, depSig: `offset(${base.depSig})` };
      }
      case 'throughThreePoints': {
        const frame = buildPlaneThroughThreePoints(def.p1, def.p2, def.p3);
        return { frame, depSig: 'threePoints' };
      }
      case 'normalToEdgeAtParam': {
        const sourceBody = this.#bodyCache.get(def.sourceFeatureId);
        const sourceSig = computedSignatures.get(def.sourceFeatureId);
        if (sourceBody === undefined || sourceSig === undefined) {
          throw new Error(
            `DatumPlane "${featureId}" references missing upstream solid "${def.sourceFeatureId}"`,
          );
        }
        const sourceEdges = this.#kernel.getEdgeDescriptors(sourceBody.shapeId);
        const edgeIndex = resolveEdgeSelector(
          def.edge,
          sourceEdges,
          this.#getBodyTopology(sourceBody),
          featureId,
        );
        const ptTan = this.#kernel.evaluateEdgePointAndTangent(
          sourceBody.shapeId,
          edgeIndex,
          def.normalizedParam,
        );
        const frame = buildPlaneFromNormalAndOrigin(ptTan.point, ptTan.tangent);
        return {
          frame,
          depSig: `edge:${def.sourceFeatureId}@${sourceSig}|${JSON.stringify(frame)}`,
        };
      }
      case 'midPlane': {
        const pA = this.#resolvePlaneRef(def.planeA, featureId, computedSignatures);
        const pB = this.#resolvePlaneRef(def.planeB, featureId, computedSignatures);
        const frame = buildMidPlaneFrame(pA.frame, pB.frame);
        return { frame, depSig: `mid(${pA.depSig},${pB.depSig})` };
      }
    }
  }

  #evaluateDatumAxis(
    featureId: FeatureId,
    params: DatumAxisFeatureParams,
    computedSignatures: ReadonlyMap<FeatureId, string>,
  ): { readonly axis: DatumAxisFrame; readonly depSig: string } {
    const def = params.definition;
    switch (def.kind) {
      case 'twoPoints': {
        const axis = buildAxisFromTwoPoints(def.start, def.end);
        return { axis, depSig: 'twoPoints' };
      }
      case 'cylinderFaceAxis': {
        const sourceBody = this.#bodyCache.get(def.sourceFeatureId);
        const sourceSig = computedSignatures.get(def.sourceFeatureId);
        if (sourceBody === undefined || sourceSig === undefined) {
          throw new Error(
            `DatumAxis "${featureId}" references missing upstream solid "${def.sourceFeatureId}"`,
          );
        }
        const sourceFaces = this.#kernel.getFaceDescriptors(sourceBody.shapeId);
        const faceIndex = resolveFaceSelector(
          def.face,
          sourceFaces,
          this.#getBodyTopology(sourceBody),
          featureId,
        );
        const axisInfo = this.#kernel.getFaceSurfaceAxis(sourceBody.shapeId, faceIndex);
        const axis: DatumAxisFrame = {
          origin: axisInfo.origin,
          direction: axisInfo.direction,
        };
        return {
          axis,
          depSig: `cylFace:${def.sourceFeatureId}@${sourceSig}|${JSON.stringify(axis)}`,
        };
      }
      case 'planeIntersection': {
        const pA = this.#resolvePlaneRef(def.planeA, featureId, computedSignatures);
        const pB = this.#resolvePlaneRef(def.planeB, featureId, computedSignatures);
        const axis = buildPlaneIntersectionAxis(pA.frame, pB.frame);
        return { axis, depSig: `intersect(${pA.depSig},${pB.depSig})` };
      }
    }
  }

  #buildMirrorShape(
    featureId: FeatureId,
    params: MirrorFeatureParams,
    targetBody: CachedBody,
    planeFrame: SketchPlaneFrame,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const targetTopology = this.#getBodyTopology(targetBody);
    const tempShapeIds: ShapeId[] = [];
    let finalShapeId: ShapeId | undefined;
    try {
      const mirrored = this.#kernel.mirrorShape(
        targetBody.shapeId,
        planeFrame.origin,
        planeFrame.normal,
      );
      tempShapeIds.push(mirrored.shapeId);

      const mirroredShapeId = mirrored.shapeId;
      const mirrorEvolution = mirrored.evolution;
      const resolveMirrorTopology: TopologyResolver = () => {
        const mirrorFaces = this.#kernel.getFaceDescriptors(mirroredShapeId);
        const mirrorEdges = this.#kernel.getEdgeDescriptors(mirroredShapeId);
        return propagateTopologyTags(
          featureId,
          'mirror',
          [targetTopology],
          mirrorEvolution,
          mirrorFaces,
          mirrorEdges,
        );
      };

      if (params.operation === 'join') {
        const mirrorTopology = resolveMirrorTopology();
        const fused = this.#kernel.booleanOpWithHistory(
          'union',
          targetBody.shapeId,
          [mirrored.shapeId],
          {
            fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
            simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
          },
        );
        tempShapeIds.push(fused.shapeId);
        finalShapeId = fused.shapeId;
        const fusedShapeId = fused.shapeId;
        const fusedEvolution = fused.evolution;
        return {
          shapeId: fusedShapeId,
          resolveTopology: () => {
            const resultFaces = this.#kernel.getFaceDescriptors(fusedShapeId);
            const resultEdges = this.#kernel.getEdgeDescriptors(fusedShapeId);
            return propagateTopologyTags(
              featureId,
              'boolean',
              [targetTopology, mirrorTopology],
              fusedEvolution,
              resultFaces,
              resultEdges,
            );
          },
        };
      }

      finalShapeId = mirrored.shapeId;
      return { shapeId: mirroredShapeId, resolveTopology: resolveMirrorTopology };
    } finally {
      this.#releaseTempShapes(tempShapeIds, finalShapeId);
    }
  }

  #buildLinearPatternShape(
    featureId: FeatureId,
    params: LinearPatternFeatureParams,
    targetBody: CachedBody,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const u1 = normalizeUnitVec3('linearPattern.direction1', params.direction1);
    const c1 = params.count1;
    const s1 = params.spacing1;
    const c2 = params.count2 ?? 1;
    const s2 = params.spacing2 ?? 0;
    const u2: Vec3 =
      c2 > 1 && params.direction2 !== undefined
        ? normalizeUnitVec3('linearPattern.direction2', params.direction2)
        : [0, 0, 0];

    const offsets: Vec3[] = [];
    for (let j = 0; j < c2; j++) {
      for (let i = 0; i < c1; i++) {
        if (i === 0 && j === 0) {
          continue;
        }
        offsets.push([
          i * s1 * u1[0] + j * s2 * u2[0],
          i * s1 * u1[1] + j * s2 * u2[1],
          i * s1 * u1[2] + j * s2 * u2[2],
        ]);
      }
    }

    const seedTopology = this.#getBodyTopology(targetBody);
    const includeSeed = params.includeSeed !== false;
    const instanceCount = (includeSeed ? 1 : 0) + offsets.length;
    const res = this.#kernel.linearPatternShape(
      targetBody.shapeId,
      offsets,
      params.mode,
      includeSeed,
      {
        fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
        simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
      },
    );

    const resultShapeId = res.shapeId;
    const fusedEvolution = params.mode === 'fuse' && instanceCount > 1 ? res.evolution : undefined;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return buildPatternTopologyTags(
          featureId,
          seedTopology,
          instanceCount,
          resultFaces,
          resultEdges,
          fusedEvolution,
        );
      },
    };
  }

  #buildCircularPatternShape(
    featureId: FeatureId,
    params: CircularPatternFeatureParams,
    targetBody: CachedBody,
    axisFrame: DatumAxisFrame,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const count = params.count;
    const anglesRad: number[] = [];
    for (let k = 1; k < count; k++) {
      switch (params.spacing.kind) {
        case 'equalFullCircle':
          anglesRad.push((2 * Math.PI * k) / count);
          break;
        case 'totalSpan':
          anglesRad.push((params.spacing.totalAngleRad * k) / (count - 1));
          break;
        case 'stepAngle':
          anglesRad.push(params.spacing.stepAngleRad * k);
          break;
      }
    }

    const seedTopology = this.#getBodyTopology(targetBody);
    const includeSeed = params.includeSeed !== false;
    const instanceCount = (includeSeed ? 1 : 0) + anglesRad.length;
    const res = this.#kernel.circularPatternShape(
      targetBody.shapeId,
      axisFrame.origin,
      axisFrame.direction,
      anglesRad,
      params.mode,
      includeSeed,
      {
        fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
        simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
      },
    );

    const resultShapeId = res.shapeId;
    const fusedEvolution = params.mode === 'fuse' && instanceCount > 1 ? res.evolution : undefined;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return buildPatternTopologyTags(
          featureId,
          seedTopology,
          instanceCount,
          resultFaces,
          resultEdges,
          fusedEvolution,
        );
      },
    };
  }

  #resolveSweepSpineSpec(
    spine: SweepSpineRef,
    featureId: FeatureId,
    label: string,
    profile: PrecisionProfile,
    tempShapeIds: ShapeId[],
  ): SweepSpineSpec {
    if (spine.kind === 'sketchEntities') {
      const spineSketch = this.#sketchCache.get(spine.sketchFeatureId);
      if (spineSketch === undefined) {
        throw new Error(
          `Sweep "${featureId}" references missing upstream ${label} sketch "${spine.sketchFeatureId}"`,
        );
      }
      return {
        kind: 'sketchEntities',
        frame: spineSketch.frame,
        entities: spineSketch.solveResult.entities,
        ...(spine.entityIds !== undefined ? { entityIds: spine.entityIds } : {}),
      };
    }
    if (spine.kind === 'sketch3d') {
      const cached3D = this.#sketch3DCache.get(spine.sketch3dFeatureId);
      if (cached3D === undefined) {
        throw new TopologyOperationError(
          'INVALID_SOLID_OPERATION',
          `Sweep "${featureId}" references missing or suppressed upstream ${label} 3D sketch "${spine.sketch3dFeatureId}"`,
          { featureId },
        );
      }
      if (spine.entityIds !== undefined && spine.entityIds.length > 0) {
        const subsetIds = new Set(spine.entityIds);
        const subsetEntities = cached3D.params.entities.filter((e) => subsetIds.has(e.id));
        if (subsetEntities.length !== subsetIds.size) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            `Sweep "${featureId}" ${label} references unknown entityIds on 3D sketch "${spine.sketch3dFeatureId}"`,
            { featureId },
          );
        }
        const subsetEdgeIds: ShapeId[] = [];
        for (const entity of subsetEntities) {
          const builtIds = this.#buildSketch3DEntityEdges(featureId, entity, profile, tempShapeIds);
          subsetEdgeIds.push(...builtIds);
        }
        const tolMm = cached3D.params.wireToleranceMm ?? profile.wireHealingToleranceMm;
        const assembled = this.#assembleSketch3DWireOrCompound(
          subsetEdgeIds,
          subsetEntities.length === 1 && subsetEntities[0]!.kind === 'helix3d',
          tolMm,
          tempShapeIds,
        );
        if (!assembled.isSingleContiguousWire || assembled.shapeId === null) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            `Sweep "${featureId}" ${label} subset on 3D sketch "${spine.sketch3dFeatureId}" is not a single contiguous wire`,
            { featureId },
          );
        }
        return {
          kind: 'wireShape',
          wireShapeId: assembled.shapeId,
        };
      }
      if (!cached3D.wireframe.isSingleContiguousWire || cached3D.shapeId === null) {
        throw new TopologyOperationError(
          'INVALID_SOLID_OPERATION',
          `Sweep "${featureId}" ${label} 3D sketch "${spine.sketch3dFeatureId}" is not a single contiguous wire`,
          { featureId },
        );
      }
      return {
        kind: 'wireShape',
        wireShapeId: cached3D.shapeId,
      };
    }
    const sourceBody = this.#bodyCache.get(spine.sourceFeatureId);
    if (sourceBody === undefined) {
      throw new Error(
        `Sweep "${featureId}" references missing upstream solid ${label} "${spine.sourceFeatureId}"`,
      );
    }
    const sourceEdges = this.#kernel.getEdgeDescriptors(sourceBody.shapeId);
    const sourceTopology = this.#getBodyTopology(sourceBody);
    const edgeIndices = spine.edges.map((sel) =>
      resolveEdgeSelector(sel, sourceEdges, sourceTopology, featureId),
    );
    return {
      kind: 'solidEdges',
      sourceShapeId: sourceBody.shapeId,
      edgeIndices,
    };
  }

  #buildLoftShape(
    featureId: FeatureId,
    params: LoftFeatureParams,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const sectionInputs: LoftSectionInput[] = [];
    for (const secRef of params.sections) {
      const sketch = this.#sketchCache.get(secRef.sketchFeatureId);
      if (sketch === undefined) {
        throw new Error(
          `Loft "${featureId}" references missing upstream sketch "${secRef.sketchFeatureId}"`,
        );
      }
      const regions = selectProfileRegions(
        sketch.profiles,
        secRef.profileId !== undefined ? [secRef.profileId] : undefined,
        featureId,
      );
      sectionInputs.push({ frame: sketch.frame, region: regions[0]! });
    }

    const tempShapeIds: ShapeId[] = [];
    let finalShapeId: ShapeId | undefined;
    try {
      const lofted = buildAdvancedLoftFeature(
        this.#kernel,
        {
          sections: sectionInputs,
          isSolid: params.isSolid ?? true,
          ruled: params.ruled ?? false,
          ...(params.startVertex !== undefined ? { startVertex: params.startVertex } : {}),
          ...(params.endVertex !== undefined ? { endVertex: params.endVertex } : {}),
        },
        profile.id,
      );
      tempShapeIds.push(lofted.shapeId);

      const loftedShapeId = lofted.shapeId;
      const loftEvolution = lofted.evolution;
      const sectionCount = sectionInputs.length;
      const resolveLoftTopology: TopologyResolver = () => {
        const loftFaces = this.#kernel.getFaceDescriptors(loftedShapeId);
        const loftEdges = this.#kernel.getEdgeDescriptors(loftedShapeId);
        return buildLoftTopologyTags(
          featureId,
          sectionCount,
          loftEvolution,
          loftFaces,
          loftEdges,
        );
      };

      const result = this.#applyBooleanOperationWithTopology(
        featureId,
        params.operation ?? 'new',
        [lofted.shapeId],
        [resolveLoftTopology],
        params.targetFeatureIds ?? [],
        profile,
        tempShapeIds,
      );
      finalShapeId = result.shapeId;
      return result;
    } finally {
      this.#releaseTempShapes(tempShapeIds, finalShapeId);
    }
  }

  #buildSweepShape(
    featureId: FeatureId,
    params: SweepFeatureParams,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const profileSketch = this.#sketchCache.get(params.profileSketchFeatureId);
    if (profileSketch === undefined) {
      throw new Error(
        `Sweep "${featureId}" references missing upstream profile sketch "${params.profileSketchFeatureId}"`,
      );
    }
    const profileRegions = selectProfileRegions(
      profileSketch.profiles,
      params.profileId !== undefined ? [params.profileId] : undefined,
      featureId,
    );
    const profileRegion = profileRegions[0]!;
    const tempShapeIds: ShapeId[] = [];
    let finalShapeId: ShapeId | undefined;
    try {
      const spineSpec = this.#resolveSweepSpineSpec(
        params.spine,
        featureId,
        'spine',
        profile,
        tempShapeIds,
      );
      const auxSpineSpec =
        params.auxSpine !== undefined
          ? this.#resolveSweepSpineSpec(
              params.auxSpine,
              featureId,
              'auxSpine',
              profile,
              tempShapeIds,
            )
          : undefined;

      const usesAdvanced =
        params.mode === 'auxiliary' ||
        auxSpineSpec !== undefined ||
        params.guideContact !== undefined ||
        params.curvilinearEquivalence !== undefined ||
        params.twistAngleRad !== undefined;

      const swept = usesAdvanced
        ? buildAdvancedSweepFeature(
            this.#kernel,
            {
              profileFrame: profileSketch.frame,
              profileRegion,
              spine: spineSpec,
              mode: params.mode ?? 'fixed',
              ...(params.up !== undefined ? { up: params.up } : {}),
              ...(auxSpineSpec !== undefined ? { auxSpine: auxSpineSpec } : {}),
              ...(params.guideContact !== undefined ? { guideContact: params.guideContact } : {}),
              curvilinearEquivalence: params.curvilinearEquivalence ?? false,
              ...(params.twistAngleRad !== undefined
                ? { twistAngleRad: params.twistAngleRad }
                : {}),
              transitionMode: params.transitionMode ?? 'transformed',
              ...(params.withContact !== undefined ? { withContact: params.withContact } : {}),
              ...(params.withCorrection !== undefined
                ? { withCorrection: params.withCorrection }
                : {}),
              ...(params.law !== undefined ? { law: params.law } : {}),
            },
            profile.id,
          )
        : this.#kernel.sweepShape(profileSketch.frame, profileRegion, spineSpec, {
            mode: params.mode ?? 'fixed',
            ...(params.up !== undefined ? { up: params.up } : {}),
            transitionMode: params.transitionMode ?? 'transformed',
            ...(params.withContact !== undefined ? { withContact: params.withContact } : {}),
            ...(params.withCorrection !== undefined
              ? { withCorrection: params.withCorrection }
              : {}),
            ...(params.law !== undefined ? { law: params.law } : {}),
            wireHealingToleranceMm: profile.wireHealingToleranceMm,
            tol3dMm: profile.sweepTol3dMm,
            boundTolMm: profile.sweepBoundTolMm,
            tolAngularRad: profile.sweepTolAngularRad,
            booleanSimplifyAngularTolRad: profile.booleanSimplifyAngularTolRad,
          });
      tempShapeIds.push(swept.shapeId);

      const sweptShapeId = swept.shapeId;
      const sweptEvolution = swept.evolution;
      const profileEdgeEntityIds = swept.profileEdgeEntityIds;
      const resolveSweepTopology: TopologyResolver = () => {
        const sweepFaces = this.#kernel.getFaceDescriptors(sweptShapeId);
        const sweepEdges = this.#kernel.getEdgeDescriptors(sweptShapeId);
        return buildPathSweepTopologyTags(
          featureId,
          profileEdgeEntityIds,
          sweptEvolution,
          sweepFaces,
          sweepEdges,
        );
      };

      const result = this.#applyBooleanOperationWithTopology(
        featureId,
        params.operation ?? 'new',
        [swept.shapeId],
        [resolveSweepTopology],
        params.targetFeatureIds ?? [],
        profile,
        tempShapeIds,
      );
      finalShapeId = result.shapeId;
      return result;
    } finally {
      this.#releaseTempShapes(tempShapeIds, finalShapeId);
    }
  }

  #buildHoleShape(
    featureId: FeatureId,
    params: HoleFeatureParams,
    targetBody: CachedBody,
    resolvedOrigin: Vec3,
    resolvedAxis: Vec3,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const targetTopology = this.#getBodyTopology(targetBody);
    const holeSpec: HoleFeatureSpec = {
      kind: params.holeKind,
      origin: resolvedOrigin,
      axis: resolvedAxis,
      diameterMm: params.diameter,
      ...(params.depth !== undefined ? { depthMm: params.depth } : {}),
      ...(params.through !== undefined ? { through: params.through } : {}),
      ...(params.counterbore !== undefined ? { counterbore: params.counterbore } : {}),
      ...(params.countersink !== undefined ? { countersink: params.countersink } : {}),
      ...(params.threadSpec !== undefined ? { threadSpec: params.threadSpec } : {}),
      ...(params.xcafFaceName !== undefined ? { xcafFaceName: params.xcafFaceName } : {}),
      ...(params.notes !== undefined ? { notes: params.notes } : {}),
    };

    const built = buildHoleFeature(this.#kernel, targetBody.shapeId, holeSpec, profile.id);
    let keep = false;
    try {
      const droMetadata = extractHoleDroMetadata(holeSpec, featureId, built.effectiveDepthMm);
      const resultShapeId = built.shapeId;
      const evolution = built.evolution;
      keep = true;
      return {
        shapeId: resultShapeId,
        holeDroMetadata: droMetadata,
        holeThreadMetadata: built.threadMetadata,
        resolveTopology: () => {
          const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
          const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
          return propagateTopologyTags(
            featureId,
            'boolean',
            [targetTopology],
            evolution,
            resultFaces,
            resultEdges,
          );
        },
      };
    } finally {
      if (!keep) {
        this.#kernel.releaseShape(built.shapeId);
      }
    }
  }

  #buildDraftShape(
    featureId: FeatureId,
    params: DraftFeatureParams,
    targetBody: CachedBody,
    neutralPlane: NeutralPlaneSpec,
  ): BuiltSolidResult {
    const targetTopology = this.#getBodyTopology(targetBody);
    const targetFaces = this.#kernel.getFaceDescriptors(targetBody.shapeId);
    const faceIndices = params.faces.map((sel) =>
      resolveFaceSelector(sel, targetFaces, targetTopology, featureId),
    );
    const pullDirection = params.pullDirection ?? neutralPlane.normal;

    const built = buildDraftFeature(this.#kernel, targetBody.shapeId, {
      faceIndices,
      angleRad: params.perFaceAnglesRad ?? params.angleRad,
      pullDirection,
      neutralPlane,
    });

    const resultShapeId = built.shapeId;
    const evolution = built.evolution;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return propagateTopologyTags(
          featureId,
          'shell',
          [targetTopology],
          evolution,
          resultFaces,
          resultEdges,
        );
      },
    };
  }

  #buildRibShape(
    featureId: FeatureId,
    params: RibFeatureParams,
    targetBody: CachedBody,
    sketch: CachedSketch,
    profile: PrecisionProfile,
  ): BuiltSolidResult {
    const targetTopology = this.#getBodyTopology(targetBody);
    const points2D = extractOpenPolylineChain2D(
      sketch.solveResult.entities,
      params.entityIds,
      profile.loopWeldToleranceMm,
      featureId,
    );

    const built = buildRibFeature(
      this.#kernel,
      targetBody.shapeId,
      {
        frame: sketch.frame,
        points2D,
        thicknessMm: params.thickness,
        side: params.sideMode,
        direction: params.directionMode,
        ...(params.depth !== undefined ? { depthMm: params.depth } : {}),
        ...(params.flipDirection !== undefined ? { flipDirection: params.flipDirection } : {}),
        ...(params.fillDirection2D !== undefined
          ? { fillDirection2D: params.fillDirection2D }
          : {}),
        ...(params.joinType !== undefined ? { joinType: params.joinType } : {}),
      },
      profile.id,
    );

    const resultShapeId = built.shapeId;
    const evolution = built.evolution;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return propagateTopologyTags(
          featureId,
          'boolean',
          [targetTopology],
          evolution,
          resultFaces,
          resultEdges,
        );
      },
    };
  }

  #buildSplitBodyShape(
    featureId: FeatureId,
    params: SplitBodyFeatureParams,
    targetBody: CachedBody,
    resolvedTool: SplitBodyToolSpec,
  ): BuiltSolidResult {
    const built = buildSplitBodyFeature(this.#kernel, targetBody.shapeId, {
      tool: resolvedTool,
      keepSides: params.keepSides ?? 'both',
    });

    const ownedIds: ShapeId[] = [...built.shapeIds];
    let keep = false;
    try {
      const splitFragments: CachedSplitFragment[] = built.shapeIds.map((fragId, idx) => ({
        fragmentIndex: idx,
        shapeId: fragId,
        volume: built.volumesMm3[idx]!,
        boundingBox: this.#kernel.getBoundingBox(fragId),
        cachedMeshKey: null,
        cachedMesh: null,
      }));

      let mainShapeId: ShapeId;
      if (built.shapeIds.length === 1) {
        mainShapeId = built.shapeIds[0]!;
      } else {
        mainShapeId = this.#kernel.makeCompound(built.shapeIds);
        ownedIds.push(mainShapeId);
      }

      const capturedFragments = splitFragments;
      const capturedMainId = mainShapeId;
      keep = true;
      return {
        shapeId: capturedMainId,
        splitFragments: capturedFragments,
        resolveTopology: () => {
          const perFragmentTables: TopologyTagTable[] = capturedFragments.map((frag) => {
            const fragFaces = this.#kernel.getFaceDescriptors(frag.shapeId);
            const fragEdges = this.#kernel.getEdgeDescriptors(frag.shapeId);
            return {
              faceTags: fragFaces.map(
                (_, fi) => `${featureId}:split${String(frag.fragmentIndex)}:face:${String(fi)}`,
              ),
              edgeTags: fragEdges.map(
                (_, ei) => `${featureId}:split${String(frag.fragmentIndex)}:edge:${String(ei)}`,
              ),
            };
          });
          const mainFaces = this.#kernel.getFaceDescriptors(capturedMainId);
          const mainEdges = this.#kernel.getEdgeDescriptors(capturedMainId);
          return mergeTopologyTagTables(perFragmentTables, mainFaces, mainEdges, featureId);
        },
      };
    } finally {
      if (!keep) {
        this.#releaseTempShapes(ownedIds);
      }
    }
  }

  #buildScaleBodyShape(
    featureId: FeatureId,
    params: ScaleBodyFeatureParams,
    targetBody: CachedBody,
  ): BuiltSolidResult {
    const targetTopology = this.#getBodyTopology(targetBody);
    const built = buildScaleBodyFeature(this.#kernel, targetBody.shapeId, {
      factor: params.factor,
      ...(params.anchor !== undefined ? { anchor: params.anchor } : {}),
    });
    const resultShapeId = built.shapeId;
    const evolution = built.evolution;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return propagateTopologyTags(
          featureId,
          'mirror',
          [targetTopology],
          evolution,
          resultFaces,
          resultEdges,
        );
      },
    };
  }

  #buildMoldCompensationShape(
    featureId: FeatureId,
    params: MoldCompensationFeatureParams,
    targetBody: CachedBody,
  ): BuiltSolidResult {
    const targetTopology = this.#getBodyTopology(targetBody);
    const center: Vec3 =
      params.anchor === 'origin' ? [0, 0, 0] : this.#kernel.getCenterOfMass(targetBody.shapeId);
    const built = this.#kernel.scaleShapeAnisotropic(
      targetBody.shapeId,
      center,
      params.resolvedScale,
    );
    const resultShapeId = built.shapeId;
    const evolution = built.evolution;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return propagateTopologyTags(
          featureId,
          'mirror',
          [targetTopology],
          evolution,
          resultFaces,
          resultEdges,
        );
      },
    };
  }

  #buildMoveCopyBodyShape(
    featureId: FeatureId,
    params: MoveCopyBodyFeatureParams,
    targetBody: CachedBody,
  ): BuiltSolidResult {
    const targetTopology = this.#getBodyTopology(targetBody);
    const built = buildMoveCopyBodyFeature(this.#kernel, targetBody.shapeId, {
      transform: params.transform,
      copy: params.copy,
    });
    const resultShapeId = built.shapeId;
    const evolution = built.evolution;
    return {
      shapeId: resultShapeId,
      resolveTopology: () => {
        const resultFaces = this.#kernel.getFaceDescriptors(resultShapeId);
        const resultEdges = this.#kernel.getEdgeDescriptors(resultShapeId);
        return propagateTopologyTags(
          featureId,
          'mirror',
          [targetTopology],
          evolution,
          resultFaces,
          resultEdges,
        );
      },
    };
  }

  #buildSketch3DEntityEdges(
    featureId: FeatureId,
    entity: Sketch3DEntity,
    profile: PrecisionProfile,
    tempShapeIds: ShapeId[],
  ): readonly ShapeId[] {
    switch (entity.kind) {
      case 'line3d': {
        const id = this.#kernel.createLine3DEdgeShape(entity.start, entity.end);
        tempShapeIds.push(id);
        return [id];
      }
      case 'polyline3d': {
        const edgeIds: ShapeId[] = [];
        for (let i = 0; i < entity.points.length - 1; i++) {
          const id = this.#kernel.createLine3DEdgeShape(entity.points[i]!, entity.points[i + 1]!);
          tempShapeIds.push(id);
          edgeIds.push(id);
        }
        if (entity.closed === true) {
          const closeId = this.#kernel.createLine3DEdgeShape(
            entity.points[entity.points.length - 1]!,
            entity.points[0]!,
          );
          tempShapeIds.push(closeId);
          edgeIds.push(closeId);
        }
        return edgeIds;
      }
      case 'arc3d': {
        const id = this.#kernel.createArc3DEdgeShape(entity.start, entity.mid, entity.end);
        tempShapeIds.push(id);
        return [id];
      }
      case 'spline3d': {
        const id = this.#kernel.createInterpolatedCurveShape(entity.points, {
          ...(entity.closed === true ? { periodic: true } : {}),
          ...(entity.startTangent !== undefined && entity.endTangent !== undefined
            ? { startTangent: entity.startTangent, endTangent: entity.endTangent }
            : {}),
        });
        tempShapeIds.push(id);
        return [id];
      }
      case 'helix3d': {
        const id = this.#kernel.createHelixWireShape(
          entity.origin,
          entity.axis,
          entity.pitchMm,
          entity.heightMm,
          entity.radiusMm,
          entity.leftHanded === true,
        );
        tempShapeIds.push(id);
        return [id];
      }
      case 'curveOnSurface3d': {
        const targetBody = this.#bodyCache.get(entity.targetFeatureId);
        if (targetBody === undefined) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            `Sketch3D "${featureId}" curveOnSurface3d "${entity.id}" references missing upstream solid "${entity.targetFeatureId}"`,
            { featureId },
          );
        }
        const targetFaces = this.#kernel.getFaceDescriptors(targetBody.shapeId);
        const targetTopology = this.#getBodyTopology(targetBody);
        const faceIndex = resolveFaceSelector(entity.face, targetFaces, targetTopology, featureId);
        const faceShapeId = this.#kernel.extractFaceShape(targetBody.shapeId, faceIndex);
        tempShapeIds.push(faceShapeId);
        const edgeId = this.#kernel.createEdgeOnSurfaceShape(
          faceShapeId,
          entity.points,
          Math.min(profile.brepToleranceMm, 1e-3),
          entity.closed === true,
        );
        tempShapeIds.push(edgeId);
        return [edgeId];
      }
    }
  }

  #areEdgesSingleContiguousChain(edgeIds: readonly ShapeId[], wireToleranceMm: number): boolean {
    const clusters: Vec3[] = [];
    const edgeVerts: Array<readonly [number, number]> = [];
    const clusterEdges: number[][] = [];
    const findOrAddCluster = (pt: Vec3): number => {
      for (let i = 0; i < clusters.length; i++) {
        const c = clusters[i]!;
        if (Math.hypot(pt[0] - c[0], pt[1] - c[1], pt[2] - c[2]) <= wireToleranceMm) {
          return i;
        }
      }
      clusters.push(pt);
      clusterEdges.push([]);
      return clusters.length - 1;
    };

    for (let eIdx = 0; eIdx < edgeIds.length; eIdx++) {
      const id = edgeIds[eIdx]!;
      const pStart = this.#kernel.evaluateEdgePointAndTangent(id, 0, 0).point;
      const pEnd = this.#kernel.evaluateEdgePointAndTangent(id, 0, 1).point;
      const v0 = findOrAddCluster(pStart);
      const v1 = findOrAddCluster(pEnd);
      edgeVerts.push([v0, v1]);
      clusterEdges[v0]!.push(eIdx);
      if (v1 !== v0) {
        clusterEdges[v1]!.push(eIdx);
      } else {
        // Closed single edge cannot form a single simple chain with other edges.
        return false;
      }
    }
    for (const incident of clusterEdges) {
      if (incident.length > 2) {
        return false;
      }
    }
    const visited = new Set<number>([0]);
    const queue: number[] = [0];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const [u, v] = edgeVerts[cur]!;
      for (const nextEdge of [...clusterEdges[u]!, ...clusterEdges[v]!]) {
        if (!visited.has(nextEdge)) {
          visited.add(nextEdge);
          queue.push(nextEdge);
        }
      }
    }
    return visited.size === edgeIds.length;
  }

  #assembleSketch3DWireOrCompound(
    edgeIds: readonly ShapeId[],
    isSingleHelixWire: boolean,
    wireToleranceMm: number,
    tempShapeIds: ShapeId[],
  ): { readonly shapeId: ShapeId | null; readonly isSingleContiguousWire: boolean } {
    if (edgeIds.length === 0) {
      return { shapeId: null, isSingleContiguousWire: false };
    }
    if (edgeIds.length === 1) {
      if (isSingleHelixWire) {
        return { shapeId: edgeIds[0]!, isSingleContiguousWire: true };
      }
      const wireId = this.#kernel.createWireFromEdgesShape([edgeIds[0]!]);
      tempShapeIds.push(wireId);
      return { shapeId: wireId, isSingleContiguousWire: true };
    }
    if (this.#areEdgesSingleContiguousChain(edgeIds, wireToleranceMm)) {
      try {
        const wireId = this.#kernel.createWireFromEdgesShape(edgeIds);
        tempShapeIds.push(wireId);
        if (wireToleranceMm > 1e-3 || this.#kernel.isValidShape(wireId)) {
          return { shapeId: wireId, isSingleContiguousWire: true };
        }
      } catch {
        // Fall through to compound fallback when OCCT wire assembly declines.
      }
    }
    const compoundId = this.#kernel.makeCompound(edgeIds);
    tempShapeIds.push(compoundId);
    return { shapeId: compoundId, isSingleContiguousWire: false };
  }

  #buildSketch3DShape(
    featureId: FeatureId,
    params: Sketch3DFeatureParams,
    profile: PrecisionProfile,
  ): Omit<CachedSketch3D, 'signature' | 'params'> {
    const tempShapeIds: ShapeId[] = [];
    let finalPrimaryShapeId: ShapeId | undefined;
    try {
      const primaryEntities = params.entities.filter((e) => e.construction !== true);
      const constructionEntities = params.entities.filter((e) => e.construction === true);

      const primaryEdgeIds: ShapeId[] = [];
      for (const entity of primaryEntities) {
        primaryEdgeIds.push(
          ...this.#buildSketch3DEntityEdges(featureId, entity, profile, tempShapeIds),
        );
      }
      const constructionEdgeIds: ShapeId[] = [];
      for (const entity of constructionEntities) {
        constructionEdgeIds.push(
          ...this.#buildSketch3DEntityEdges(featureId, entity, profile, tempShapeIds),
        );
      }

      const wireTolMm = params.wireToleranceMm ?? profile.wireHealingToleranceMm;
      const assembled = this.#assembleSketch3DWireOrCompound(
        primaryEdgeIds,
        primaryEntities.length === 1 && primaryEntities[0]!.kind === 'helix3d',
        wireTolMm,
        tempShapeIds,
      );
      const sampleDeflectionMm = Math.max(0.02, profile.defaultTessellation.linearDeflectionMm);

      let primarySegmentsMm: Float32Array = new Float32Array(0);
      let totalLengthMm = 0;
      let edgeCount = 0;
      let boundingBox: BoundingBox | null = null;
      if (assembled.shapeId !== null) {
        const sampled = this.#kernel.sampleWireframePolylines(assembled.shapeId, {
          deflectionMm: sampleDeflectionMm,
        });
        primarySegmentsMm = sampled.segmentsMm;
        totalLengthMm = sampled.totalLengthMm;
        edgeCount = sampled.edgeCount;
        boundingBox = this.#kernel.getBoundingBox(assembled.shapeId);
        finalPrimaryShapeId = assembled.shapeId;
      }

      let constructionSegmentsMm: Float32Array = new Float32Array(0);
      if (constructionEdgeIds.length > 0) {
        const cShapeId =
          constructionEdgeIds.length === 1
            ? constructionEdgeIds[0]!
            : this.#kernel.makeCompound(constructionEdgeIds);
        if (constructionEdgeIds.length > 1) {
          tempShapeIds.push(cShapeId);
        }
        const sampledC = this.#kernel.sampleWireframePolylines(cShapeId, {
          deflectionMm: sampleDeflectionMm,
        });
        constructionSegmentsMm = sampledC.segmentsMm;
        if (boundingBox === null) {
          boundingBox = this.#kernel.getBoundingBox(cShapeId);
        }
      }

      return {
        shapeId: finalPrimaryShapeId ?? null,
        boundingBox,
        wireframe: {
          primarySegmentsMm,
          constructionSegmentsMm,
          totalLengthMm,
          edgeCount,
          isSingleContiguousWire: assembled.isSingleContiguousWire,
        },
      };
    } finally {
      this.#releaseTempShapes(tempShapeIds, finalPrimaryShapeId);
    }
  }

  #syncCache(): void {
    const profile = PRECISION_PROFILES[this.#state.precisionProfile];
    const activeIds = new Set<FeatureId>();
    for (const feature of this.#state.features) {
      activeIds.add(feature.id);
    }

    const rolledBackIds = new Set<FeatureId>();
    const activeConfigRow = getActiveConfigurationRow(this.#state.configurations);
    const configSuppressedIds = new Set<FeatureId>(activeConfigRow?.suppressedFeatureIds ?? []);
    const suppressedByDep = new Set<FeatureId>();
    const inactiveIds = new Set<FeatureId>();

    const rollbackId = this.#state.rollbackFeatureId;
    let rollbackIndex = -1;
    if (rollbackId !== null) {
      rollbackIndex = this.#state.features.findIndex((f) => f.id === rollbackId);
      if (rollbackIndex === -1) {
        throw new Error(`Invalid rollbackFeatureId "${rollbackId}" in DocumentState`);
      }
    }

    for (let i = 0; i < this.#state.features.length; i++) {
      const feature = this.#state.features[i]!;
      if (rollbackId !== null && i > rollbackIndex) {
        rolledBackIds.add(feature.id);
        inactiveIds.add(feature.id);
        continue;
      }
      if (feature.suppressed === true || configSuppressedIds.has(feature.id)) {
        inactiveIds.add(feature.id);
        continue;
      }
      const deps = getDirectFeatureDependencies(feature);
      if (deps.some((depId) => inactiveIds.has(depId))) {
        suppressedByDep.add(feature.id);
        inactiveIds.add(feature.id);
      }
    }

    // Release handles & cache entries for removed, suppressed, cascade-suppressed, or rolled-back features.
    for (const [featureId, cached] of this.#bodyCache.entries()) {
      if (!activeIds.has(featureId) || inactiveIds.has(featureId)) {
        this.#releaseCachedBody(cached);
        this.#bodyCache.delete(featureId);
      }
    }
    for (const featureId of this.#sketchCache.keys()) {
      if (!activeIds.has(featureId) || inactiveIds.has(featureId)) {
        this.#sketchCache.delete(featureId);
      }
    }
    for (const [featureId, cached] of this.#sketch3DCache.entries()) {
      if (!activeIds.has(featureId) || inactiveIds.has(featureId)) {
        this.#releaseCachedSketch3D(cached);
        this.#sketch3DCache.delete(featureId);
      }
    }
    for (const featureId of this.#datumPlaneCache.keys()) {
      if (!activeIds.has(featureId) || inactiveIds.has(featureId)) {
        this.#datumPlaneCache.delete(featureId);
      }
    }
    for (const featureId of this.#datumAxisCache.keys()) {
      if (!activeIds.has(featureId) || inactiveIds.has(featureId)) {
        this.#datumAxisCache.delete(featureId);
      }
    }

    const effectiveParameters = resolveEffectiveParameters(this.#state.parameters, activeConfigRow);
    const evaluatedParameters: ParameterTableEvaluation =
      effectiveParameters.length > 0
        ? evaluateParameterTable(effectiveParameters)
        : { values: {}, evaluationOrder: [] };

    const bindingsByFeature = new Map<FeatureId, FeatureParameterBinding[]>();
    if (this.#state.parameterBindings !== undefined && this.#state.parameterBindings.length > 0) {
      for (const binding of this.#state.parameterBindings) {
        let list = bindingsByFeature.get(binding.featureId);
        if (list === undefined) {
          list = [];
          bindingsByFeature.set(binding.featureId, list);
        }
        list.push(binding);
      }
    }

    const computedSignatures = new Map<FeatureId, string>();
    const consumedTargets = new Set<FeatureId>();
    const resolvedFeatures = new Map<FeatureId, FeatureNode>();

    for (const rawFeature of this.#state.features) {
      if (inactiveIds.has(rawFeature.id)) {
        continue;
      }
      const featureBindings = bindingsByFeature.get(rawFeature.id);
      const feature =
        featureBindings !== undefined && featureBindings.length > 0
          ? resolveFeatureWithBindings(rawFeature, featureBindings, evaluatedParameters.values)
          : rawFeature;
      if (feature !== rawFeature) {
        resolvedFeatures.set(feature.id, feature);
      }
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
          const featureId = feature.id;
          const primitiveKind = feature.kind;
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(signature, shapeId, volume, boundingBox, () => {
              const faces = this.#kernel.getFaceDescriptors(shapeId);
              const edges = this.#kernel.getEdgeDescriptors(shapeId);
              return buildPrimitiveTopologyTags(featureId, primitiveKind, faces, edges);
            }),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'datumPlane') {
        const resolved = this.#evaluateDatumPlane(feature.id, feature.params, computedSignatures);
        const signature = `${profile.id}|${resolved.depSig}|${getFeatureSignature(feature)}`;
        computedSignatures.set(feature.id, signature);
        const existing = this.#datumPlaneCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        this.#datumPlaneCache.set(feature.id, { signature, frame: resolved.frame });
        continue;
      }

      if (feature.kind === 'datumAxis') {
        const resolved = this.#evaluateDatumAxis(feature.id, feature.params, computedSignatures);
        const signature = `${profile.id}|${resolved.depSig}|${getFeatureSignature(feature)}`;
        computedSignatures.set(feature.id, signature);
        const existing = this.#datumAxisCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        this.#datumAxisCache.set(feature.id, { signature, axis: resolved.axis });
        continue;
      }

      if (feature.kind === 'sketch') {
        const resolvedPlane = this.#resolvePlaneRef(
          feature.params.plane,
          feature.id,
          computedSignatures,
        );
        const signature = `${profile.id}|${resolvedPlane.depSig}|${getFeatureSignature(feature)}`;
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
          frame: resolvedPlane.frame,
          solveResult,
          profiles,
        });
        continue;
      }

      if (feature.kind === 'sketch3d') {
        const depSigs: string[] = [];
        for (const entity of feature.params.entities) {
          if (entity.kind === 'curveOnSurface3d') {
            const tid = entity.targetFeatureId;
            const tSig = computedSignatures.get(tid);
            if (tSig === undefined || !this.#bodyCache.has(tid)) {
              throw new TopologyOperationError(
                'INVALID_SOLID_OPERATION',
                `Sketch3D "${feature.id}" curveOnSurface3d "${entity.id}" references missing upstream solid "${tid}"`,
                { featureId: feature.id },
              );
            }
            depSigs.push(`${tid}@${tSig}`);
          }
        }
        const signature = `${profile.id}|${getFeatureSignature(feature)}|deps:${depSigs.join(',')}`;
        computedSignatures.set(feature.id, signature);
        const existing3D = this.#sketch3DCache.get(feature.id);
        if (existing3D !== undefined && existing3D.signature === signature) {
          continue;
        }
        if (existing3D !== undefined) {
          this.#releaseCachedSketch3D(existing3D);
          this.#sketch3DCache.delete(feature.id);
        }
        const built3D = this.#buildSketch3DShape(feature.id, feature.params, profile);
        this.#sketch3DCache.set(feature.id, {
          signature,
          ...built3D,
          params: feature.params,
        });
        continue;
      }

      if (feature.kind === 'extrude' || feature.kind === 'revolve') {
        const sketchId = feature.params.sketchFeatureId;
        const sketchCached = this.#sketchCache.get(sketchId);
        const sketchSig = computedSignatures.get(sketchId);
        if (sketchCached === undefined || sketchSig === undefined) {
          if (
            this.#sketch3DCache.has(sketchId) ||
            this.#state.features.some((f) => f.id === sketchId && f.kind === 'sketch3d')
          ) {
            throw new TopologyOperationError(
              'INVALID_SOLID_OPERATION',
              `Planar operation "${feature.kind}" ("${feature.id}") cannot target non-planar 3D sketch "${sketchId}"; use Sweep or a planar 2D sketch instead`,
              { featureId: feature.id },
            );
          }
          throw new Error(
            `Feature "${feature.id}" references missing upstream sketch "${sketchId}"`,
          );
        }

        let axisDepSig = '';
        if (feature.kind === 'revolve' && feature.params.axis.kind === 'datumAxis') {
          const axisId = feature.params.axis.datumFeatureId;
          const axisSig = computedSignatures.get(axisId);
          if (axisSig === undefined || !this.#datumAxisCache.has(axisId)) {
            throw new Error(
              `Revolve "${feature.id}" references missing upstream datum axis "${axisId}"`,
            );
          }
          axisDepSig = `|ax:${axisId}@${axisSig}`;
        }

        let extentDepSig = '';
        if (feature.kind === 'extrude') {
          if (
            feature.params.extent.kind === 'upToFace' ||
            feature.params.extent.kind === 'offsetFromFace'
          ) {
            const extTid = feature.params.extent.targetFeatureId;
            const extSig = computedSignatures.get(extTid);
            if (extSig === undefined || !this.#bodyCache.has(extTid)) {
              throw new Error(
                `Extrude "${feature.id}" references missing upstream extent target "${extTid}"`,
              );
            }
            extentDepSig = `|extTgt:${extTid}@${extSig}`;
          } else if (
            feature.params.extent.kind === 'upToNext' &&
            feature.params.extent.targetFeatureId !== undefined
          ) {
            const extTid = feature.params.extent.targetFeatureId;
            const extSig = computedSignatures.get(extTid);
            if (extSig === undefined || !this.#bodyCache.has(extTid)) {
              throw new Error(
                `Extrude "${feature.id}" references missing upstream upToNext target "${extTid}"`,
              );
            }
            extentDepSig = `|extTgt:${extTid}@${extSig}`;
          }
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

        const signature = `${profile.id}|${getFeatureSignature(feature)}|sk:${sketchSig}${axisDepSig}${extentDepSig}|tgt:${targetSigs.join(',')}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#releaseCachedBody(existing);
          this.#bodyCache.delete(feature.id);
        }

        const built =
          feature.kind === 'extrude'
            ? this.#buildExtrudeShape(feature.id, feature.params, sketchCached, profile)
            : this.#buildRevolveShape(feature.id, feature.params, sketchCached, profile);

        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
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
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'boolean') {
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
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'mirror') {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `Mirror "${feature.id}" references missing upstream solid "${targetId}"`,
          );
        }
        const resolvedPlane = this.#resolvePlaneRef(
          feature.params.plane,
          feature.id,
          computedSignatures,
        );
        if (feature.params.operation === 'join' || feature.params.keepOriginal === false) {
          consumedTargets.add(targetId);
        }

        const signature = `${profile.id}|${getFeatureSignature(feature)}|tgt:${targetId}@${targetSig}|pl:${resolvedPlane.depSig}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#kernel.releaseShape(existing.shapeId);
          this.#bodyCache.delete(feature.id);
        }

        const built = this.#buildMirrorShape(
          feature.id,
          feature.params,
          targetBody,
          resolvedPlane.frame,
          profile,
        );
        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'linearPattern') {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `LinearPattern "${feature.id}" references missing upstream solid "${targetId}"`,
          );
        }
        if (feature.params.includeSeed !== false) {
          consumedTargets.add(targetId);
        }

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

        const built = this.#buildLinearPatternShape(feature.id, feature.params, targetBody, profile);
        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'circularPattern') {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `CircularPattern "${feature.id}" references missing upstream solid "${targetId}"`,
          );
        }
        const resolvedAxis = this.#resolveAxisRef(
          feature.params.axis,
          feature.id,
          computedSignatures,
        );
        if (feature.params.includeSeed !== false) {
          consumedTargets.add(targetId);
        }

        const signature = `${profile.id}|${getFeatureSignature(feature)}|tgt:${targetId}@${targetSig}|ax:${resolvedAxis.depSig}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#kernel.releaseShape(existing.shapeId);
          this.#bodyCache.delete(feature.id);
        }

        const built = this.#buildCircularPatternShape(
          feature.id,
          feature.params,
          targetBody,
          resolvedAxis.axis,
          profile,
        );
        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'loft') {
        const sectionSigs: string[] = [];
        for (const sec of feature.params.sections) {
          const skSig = computedSignatures.get(sec.sketchFeatureId);
          if (skSig === undefined || !this.#sketchCache.has(sec.sketchFeatureId)) {
            throw new Error(
              `Loft "${feature.id}" references missing upstream sketch "${sec.sketchFeatureId}"`,
            );
          }
          sectionSigs.push(`${sec.sketchFeatureId}@${skSig}`);
        }

        const operation = feature.params.operation ?? 'new';
        const targetIds = feature.params.targetFeatureIds ?? [];
        const targetSigs: string[] = [];
        for (const tid of targetIds) {
          const tSig = computedSignatures.get(tid);
          if (tSig === undefined || !this.#bodyCache.has(tid)) {
            throw new Error(
              `Loft "${feature.id}" references missing upstream solid target "${tid}"`,
            );
          }
          targetSigs.push(`${tid}@${tSig}`);
          if (operation !== 'new') {
            consumedTargets.add(tid);
          }
        }

        const signature = `${profile.id}|${getFeatureSignature(feature)}|sec:${sectionSigs.join(',')}|tgt:${targetSigs.join(',')}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#kernel.releaseShape(existing.shapeId);
          this.#bodyCache.delete(feature.id);
        }

        const built = this.#buildLoftShape(feature.id, feature.params, profile);
        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'sweep') {
        const profileSkId = feature.params.profileSketchFeatureId;
        const profileSkSig = computedSignatures.get(profileSkId);
        if (profileSkSig === undefined || !this.#sketchCache.has(profileSkId)) {
          throw new Error(
            `Sweep "${feature.id}" references missing upstream profile sketch "${profileSkId}"`,
          );
        }

        let spineDepSig: string;
        if (feature.params.spine.kind === 'sketchEntities') {
          const spSkId = feature.params.spine.sketchFeatureId;
          const spSkSig = computedSignatures.get(spSkId);
          if (spSkSig === undefined || !this.#sketchCache.has(spSkId)) {
            throw new Error(
              `Sweep "${feature.id}" references missing upstream spine sketch "${spSkId}"`,
            );
          }
          spineDepSig = `sk:${spSkId}@${spSkSig}`;
        } else if (feature.params.spine.kind === 'sketch3d') {
          const sp3dId = feature.params.spine.sketch3dFeatureId;
          const sp3dSig = computedSignatures.get(sp3dId);
          if (sp3dSig === undefined || !this.#sketch3DCache.has(sp3dId)) {
            throw new TopologyOperationError(
              'INVALID_SOLID_OPERATION',
              `Sweep "${feature.id}" references missing or suppressed upstream 3D sketch spine "${sp3dId}"`,
              { featureId: feature.id },
            );
          }
          spineDepSig = `sk3d:${sp3dId}@${sp3dSig}`;
        } else {
          const srcId = feature.params.spine.sourceFeatureId;
          const srcSig = computedSignatures.get(srcId);
          if (srcSig === undefined || !this.#bodyCache.has(srcId)) {
            throw new Error(
              `Sweep "${feature.id}" references missing upstream solid spine "${srcId}"`,
            );
          }
          spineDepSig = `solid:${srcId}@${srcSig}`;
        }

        let auxSpineDepSig = '';
        if (feature.params.auxSpine !== undefined) {
          if (feature.params.auxSpine.kind === 'sketchEntities') {
            const auxSkId = feature.params.auxSpine.sketchFeatureId;
            const auxSkSig = computedSignatures.get(auxSkId);
            if (auxSkSig === undefined || !this.#sketchCache.has(auxSkId)) {
              throw new Error(
                `Sweep "${feature.id}" references missing upstream auxSpine sketch "${auxSkId}"`,
              );
            }
            auxSpineDepSig = `|aux:sk:${auxSkId}@${auxSkSig}`;
          } else if (feature.params.auxSpine.kind === 'sketch3d') {
            const aux3dId = feature.params.auxSpine.sketch3dFeatureId;
            const aux3dSig = computedSignatures.get(aux3dId);
            if (aux3dSig === undefined || !this.#sketch3DCache.has(aux3dId)) {
              throw new TopologyOperationError(
                'INVALID_SOLID_OPERATION',
                `Sweep "${feature.id}" references missing or suppressed upstream 3D sketch auxSpine "${aux3dId}"`,
                { featureId: feature.id },
              );
            }
            auxSpineDepSig = `|aux:sk3d:${aux3dId}@${aux3dSig}`;
          } else {
            const auxSrcId = feature.params.auxSpine.sourceFeatureId;
            const auxSrcSig = computedSignatures.get(auxSrcId);
            if (auxSrcSig === undefined || !this.#bodyCache.has(auxSrcId)) {
              throw new Error(
                `Sweep "${feature.id}" references missing upstream solid auxSpine "${auxSrcId}"`,
              );
            }
            auxSpineDepSig = `|aux:solid:${auxSrcId}@${auxSrcSig}`;
          }
        }

        const operation = feature.params.operation ?? 'new';
        const targetIds = feature.params.targetFeatureIds ?? [];
        const targetSigs: string[] = [];
        for (const tid of targetIds) {
          const tSig = computedSignatures.get(tid);
          if (tSig === undefined || !this.#bodyCache.has(tid)) {
            throw new Error(
              `Sweep "${feature.id}" references missing upstream solid target "${tid}"`,
            );
          }
          targetSigs.push(`${tid}@${tSig}`);
          if (operation !== 'new') {
            consumedTargets.add(tid);
          }
        }

        const signature = `${profile.id}|${getFeatureSignature(feature)}|prof:${profileSkId}@${profileSkSig}|spine:${spineDepSig}${auxSpineDepSig}|tgt:${targetSigs.join(',')}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#releaseCachedBody(existing);
          this.#bodyCache.delete(feature.id);
        }

        const built = this.#buildSweepShape(feature.id, feature.params, profile);
        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'hole') {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `Hole "${feature.id}" references missing upstream solid target "${targetId}"`,
          );
        }
        consumedTargets.add(targetId);

        let resolvedOrigin: Vec3;
        let resolvedAxis: Vec3;
        let placementDepSig: string;
        if (feature.params.placement.kind === 'plane2D') {
          const resolvedPlane = this.#resolvePlaneRef(
            feature.params.placement.plane,
            feature.id,
            computedSignatures,
          );
          resolvedOrigin = point2DTo3D(resolvedPlane.frame, feature.params.placement.center2D);
          resolvedAxis =
            feature.params.placement.flipAxis === true
              ? resolvedPlane.frame.normal
              : scaleVec3(resolvedPlane.frame.normal, -1);
          placementDepSig = `plane2D:${resolvedPlane.depSig}`;
        } else {
          resolvedOrigin = feature.params.placement.origin;
          resolvedAxis = feature.params.placement.axis;
          placementDepSig = 'explicit3D';
        }

        const signature = `${profile.id}|${getFeatureSignature(feature)}|tgt:${targetId}@${targetSig}|pl:${placementDepSig}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#releaseCachedBody(existing);
          this.#bodyCache.delete(feature.id);
        }

        const built = this.#buildHoleShape(
          feature.id,
          feature.params,
          targetBody,
          resolvedOrigin,
          resolvedAxis,
          profile,
        );
        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
              {
                holeDroMetadata: built.holeDroMetadata,
                holeThreadMetadata: built.holeThreadMetadata,
              },
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'draft') {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `Draft "${feature.id}" references missing upstream solid target "${targetId}"`,
          );
        }
        consumedTargets.add(targetId);

        let neutralPlane: NeutralPlaneSpec;
        let npDepSig: string;
        if (feature.params.neutralPlane.kind === 'explicit') {
          neutralPlane = {
            origin: feature.params.neutralPlane.origin,
            normal: feature.params.neutralPlane.normal,
          };
          npDepSig = 'explicit';
        } else {
          const resolvedPlane = this.#resolvePlaneRef(
            feature.params.neutralPlane,
            feature.id,
            computedSignatures,
          );
          neutralPlane = {
            origin: resolvedPlane.frame.origin,
            normal: resolvedPlane.frame.normal,
          };
          npDepSig = resolvedPlane.depSig;
        }

        const signature = `${profile.id}|${getFeatureSignature(feature)}|tgt:${targetId}@${targetSig}|np:${npDepSig}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#releaseCachedBody(existing);
          this.#bodyCache.delete(feature.id);
        }

        const built = this.#buildDraftShape(feature.id, feature.params, targetBody, neutralPlane);
        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'rib') {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `Rib "${feature.id}" references missing upstream solid target "${targetId}"`,
          );
        }
        const sketchId = feature.params.sketchFeatureId;
        const sketchCached = this.#sketchCache.get(sketchId);
        const sketchSig = computedSignatures.get(sketchId);
        if (sketchCached === undefined || sketchSig === undefined) {
          throw new Error(
            `Rib "${feature.id}" references missing upstream sketch "${sketchId}"`,
          );
        }
        consumedTargets.add(targetId);

        const signature = `${profile.id}|${getFeatureSignature(feature)}|tgt:${targetId}@${targetSig}|sk:${sketchId}@${sketchSig}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#releaseCachedBody(existing);
          this.#bodyCache.delete(feature.id);
        }

        const built = this.#buildRibShape(
          feature.id,
          feature.params,
          targetBody,
          sketchCached,
          profile,
        );
        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'splitBody') {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `SplitBody "${feature.id}" references missing upstream solid target "${targetId}"`,
          );
        }
        consumedTargets.add(targetId);

        let resolvedTool: SplitBodyToolSpec;
        let toolDepSig: string;
        if (feature.params.tool.kind === 'planeRef') {
          const resolvedPlane = this.#resolvePlaneRef(
            feature.params.tool.plane,
            feature.id,
            computedSignatures,
          );
          resolvedTool = {
            kind: 'plane',
            origin: resolvedPlane.frame.origin,
            normal: resolvedPlane.frame.normal,
          };
          toolDepSig = `planeRef:${resolvedPlane.depSig}`;
        } else if (feature.params.tool.kind === 'plane') {
          resolvedTool = {
            kind: 'plane',
            origin: feature.params.tool.origin,
            normal: feature.params.tool.normal,
          };
          toolDepSig = 'plane';
        } else {
          const toolShapeIds: ShapeId[] = [];
          const toolSigs: string[] = [];
          for (const tid of feature.params.tool.toolFeatureIds) {
            const toolBody = this.#bodyCache.get(tid);
            const toolSig = computedSignatures.get(tid);
            if (toolBody === undefined || toolSig === undefined) {
              throw new Error(
                `SplitBody "${feature.id}" references missing upstream tool solid "${tid}"`,
              );
            }
            toolShapeIds.push(toolBody.shapeId);
            toolSigs.push(`${tid}@${toolSig}`);
            if (feature.params.keepTools !== true) {
              consumedTargets.add(tid);
            }
          }
          resolvedTool = { kind: 'tools', toolShapeIds };
          toolDepSig = `tools:${toolSigs.join(',')}`;
        }

        const signature = `${profile.id}|${getFeatureSignature(feature)}|tgt:${targetId}@${targetSig}|tool:${toolDepSig}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#releaseCachedBody(existing);
          this.#bodyCache.delete(feature.id);
        }

        const built = this.#buildSplitBodyShape(
          feature.id,
          feature.params,
          targetBody,
          resolvedTool,
        );
        try {
          const volume =
            built.splitFragments !== undefined
              ? built.splitFragments.reduce((sum, f) => sum + f.volume, 0)
              : this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
              { splitFragments: built.splitFragments },
            ),
          );
        } catch (error: unknown) {
          const toRelease = new Set<ShapeId>([built.shapeId]);
          if (built.splitFragments !== undefined) {
            for (const frag of built.splitFragments) {
              toRelease.add(frag.shapeId);
            }
          }
          this.#releaseTempShapes([...toRelease]);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'scaleBody') {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `ScaleBody "${feature.id}" references missing upstream solid target "${targetId}"`,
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
          this.#releaseCachedBody(existing);
          this.#bodyCache.delete(feature.id);
        }

        const built = this.#buildScaleBodyShape(feature.id, feature.params, targetBody);
        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'mold_compensation') {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `MoldCompensation "${feature.id}" references missing upstream solid target "${targetId}"`,
          );
        }
        if (!feature.params.keepNominalBody) {
          consumedTargets.add(targetId);
        }

        const signature = `${profile.id}|${getFeatureSignature(feature)}|tgt:${targetId}@${targetSig}`;
        computedSignatures.set(feature.id, signature);

        const [sx, sy, sz] = feature.params.resolvedScale;
        const isPassthrough =
          !feature.params.enabled ||
          (Math.abs(sx - 1) <= 1e-12 && Math.abs(sy - 1) <= 1e-12 && Math.abs(sz - 1) <= 1e-12);

        const existing = this.#bodyCache.get(feature.id);
        if (
          existing !== undefined &&
          existing.signature === signature &&
          (!isPassthrough || (existing.borrowedShape === true && existing.shapeId === targetBody.shapeId))
        ) {
          continue;
        }
        if (existing !== undefined) {
          this.#releaseCachedBody(existing);
          this.#bodyCache.delete(feature.id);
        }

        if (isPassthrough) {
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              targetBody.shapeId,
              targetBody.volume,
              cloneBoundingBox(targetBody.boundingBox),
              () => this.#getBodyTopology(targetBody),
              { borrowedShape: true },
            ),
          );
          continue;
        }

        const built = this.#buildMoldCompensationShape(feature.id, feature.params, targetBody);
        try {
          if (!this.#kernel.isValidShape(built.shapeId)) {
            throw new TopologyOperationError(
              'INVALID_SOLID_OPERATION',
              `MoldCompensation "${feature.id}" produced an invalid B-Rep solid`,
              { featureId: feature.id },
            );
          }
          const volume = this.#kernel.getVolume(built.shapeId);
          if (!Number.isFinite(volume) || volume <= 0) {
            throw new TopologyOperationError(
              'INVALID_SOLID_OPERATION',
              `MoldCompensation "${feature.id}" produced a non-positive volume solid`,
              { featureId: feature.id },
            );
          }
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
        continue;
      }

      // Move/Copy Body feature: 'moveCopyBody'
      {
        const targetId = feature.params.targetFeatureId;
        const targetBody = this.#bodyCache.get(targetId);
        const targetSig = computedSignatures.get(targetId);
        if (targetBody === undefined || targetSig === undefined) {
          throw new Error(
            `MoveCopyBody "${feature.id}" references missing upstream solid target "${targetId}"`,
          );
        }
        if (!feature.params.copy) {
          consumedTargets.add(targetId);
        }

        const signature = `${profile.id}|${getFeatureSignature(feature)}|tgt:${targetId}@${targetSig}`;
        computedSignatures.set(feature.id, signature);

        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#releaseCachedBody(existing);
          this.#bodyCache.delete(feature.id);
        }

        const built = this.#buildMoveCopyBodyShape(feature.id, feature.params, targetBody);
        try {
          const volume = this.#kernel.getVolume(built.shapeId);
          const boundingBox = this.#kernel.getBoundingBox(built.shapeId);
          this.#bodyCache.set(
            feature.id,
            this.#createCachedBody(
              signature,
              built.shapeId,
              volume,
              boundingBox,
              built.resolveTopology,
            ),
          );
        } catch (error: unknown) {
          this.#kernel.releaseShape(built.shapeId);
          throw error;
        }
      }
    }

    const activeMoldCompByFeature = new Map<FeatureId, ActiveMoldCompensationMeta>();
    for (const rawFeature of this.#state.features) {
      if (inactiveIds.has(rawFeature.id)) {
        continue;
      }
      const feature = resolvedFeatures.get(rawFeature.id) ?? rawFeature;
      switch (feature.kind) {
        case 'mold_compensation': {
          const [sx, sy, sz] = feature.params.resolvedScale;
          const isIdentity =
            Math.abs(sx - 1) <= 1e-12 && Math.abs(sy - 1) <= 1e-12 && Math.abs(sz - 1) <= 1e-12;
          if (feature.params.enabled && !isIdentity) {
            activeMoldCompByFeature.set(feature.id, {
              featureId: feature.id,
              featureName: feature.name,
              materialId: feature.params.materialId,
              role: feature.params.role,
              scale: [sx, sy, sz],
            });
          } else {
            const upstream = activeMoldCompByFeature.get(feature.params.targetFeatureId);
            if (upstream !== undefined) {
              activeMoldCompByFeature.set(feature.id, upstream);
            }
          }
          break;
        }
        case 'fillet':
        case 'chamfer':
        case 'shell':
        case 'draft':
        case 'hole':
        case 'splitBody':
        case 'scaleBody':
        case 'moveCopyBody':
        case 'mirror':
        case 'linearPattern':
        case 'circularPattern':
        case 'rib': {
          const upstream = activeMoldCompByFeature.get(feature.params.targetFeatureId);
          if (upstream !== undefined) {
            activeMoldCompByFeature.set(feature.id, upstream);
          }
          break;
        }
        case 'boolean': {
          let upstream = activeMoldCompByFeature.get(feature.params.baseFeatureId);
          if (upstream === undefined) {
            for (const toolId of feature.params.toolFeatureIds) {
              const found = activeMoldCompByFeature.get(toolId);
              if (found !== undefined) {
                upstream = found;
                break;
              }
            }
          }
          if (upstream !== undefined) {
            activeMoldCompByFeature.set(feature.id, upstream);
          }
          break;
        }
        case 'extrude':
        case 'revolve':
        case 'loft':
        case 'sweep': {
          if (feature.params.operation !== 'new' && feature.params.targetFeatureIds !== undefined) {
            for (const targetId of feature.params.targetFeatureIds) {
              const found = activeMoldCompByFeature.get(targetId);
              if (found !== undefined) {
                activeMoldCompByFeature.set(feature.id, found);
                break;
              }
            }
          }
          break;
        }
        default:
          break;
      }
    }

    this.#consumedTargets = consumedTargets;
    this.#configSuppressedIds = configSuppressedIds;
    this.#suppressedByDep = suppressedByDep;
    this.#rolledBackIds = rolledBackIds;
    this.#evaluatedParameters = evaluatedParameters;
    this.#resolvedFeatures = resolvedFeatures;
    this.#activeMoldCompByFeature = activeMoldCompByFeature;
  }

  #releaseAllCachedShapes(): void {
    for (const cached of this.#bodyCache.values()) {
      this.#releaseCachedBody(cached);
    }
    this.#bodyCache.clear();
    this.#sketchCache.clear();
    for (const cached of this.#sketch3DCache.values()) {
      this.#releaseCachedSketch3D(cached);
    }
    this.#sketch3DCache.clear();
    this.#datumPlaneCache.clear();
    this.#datumAxisCache.clear();
    this.#consumedTargets.clear();
    this.#configSuppressedIds.clear();
    this.#activeMoldCompByFeature.clear();
    this.#suppressedByDep.clear();
    this.#rolledBackIds.clear();
    this.#resolvedFeatures.clear();
    this.#evaluatedParameters = { values: {}, evaluationOrder: [] };
  }

  #validateConfigurationRows(
    rows: readonly DocumentConfigurationRow[],
    parameters: readonly UserParameterSpec[] | undefined,
    bindings: readonly FeatureParameterBinding[] | undefined,
  ): void {
    const featureById =
      bindings !== undefined && bindings.length > 0
        ? new Map<FeatureId, FeatureNode>(this.#state.features.map((f) => [f.id, f]))
        : null;
    for (const row of rows) {
      const rowEval = validateConfigurationRow(row, parameters);
      if (featureById !== null && bindings !== undefined) {
        const suppressedSet = new Set<string>(row.suppressedFeatureIds ?? []);
        for (const binding of bindings) {
          if (suppressedSet.has(binding.featureId)) {
            continue;
          }
          const target = featureById.get(binding.featureId);
          if (target !== undefined) {
            validateFeatureParameterBinding(target, binding, rowEval.values);
          }
        }
      }
    }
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

  #resolveTessellationOptionsForBody(
    bbox: BoundingBox,
    base: TessellationOptions,
  ): TessellationOptions {
    if (this.#tessellationResolver === undefined) {
      return base;
    }
    return (
      this.#tessellationResolver(cloneBoundingBox(bbox), this.#state.precisionProfile, {
        ...base,
      }) ?? base
    );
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
      const effectiveFeature = this.#resolvedFeatures.get(feature.id) ?? feature;
      const cloned = cloneFeatureNode(effectiveFeature);
      const suppressed = cloned.suppressed === true || this.#configSuppressedIds.has(cloned.id);
      const suppressedByDependency = this.#suppressedByDep.has(cloned.id);
      const rolledBack = this.#rolledBackIds.has(cloned.id);
      const isInactive = suppressed || suppressedByDependency || rolledBack;

      if (cloned.kind === 'datumPlane') {
        if (isInactive) {
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'datumPlane',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            frame: null,
            volume: 0,
            boundingBox: null,
            mesh: null,
            vertexCount: 0,
            triangleCount: 0,
          });
          continue;
        }
        const cachedPlane = this.#datumPlaneCache.get(cloned.id);
        if (cachedPlane === undefined) {
          throw new Error(`Internal error: missing cached datum plane for feature "${cloned.id}"`);
        }
        evaluatedFeatures.push({
          id: cloned.id,
          name: cloned.name,
          kind: 'datumPlane',
          params: cloned.params,
          visible: cloned.visible,
          suppressed: false,
          suppressedByDependency: false,
          rolledBack: false,
          frame: clonePlaneFrame(cachedPlane.frame),
          volume: 0,
          boundingBox: null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        });
        continue;
      }

      if (cloned.kind === 'datumAxis') {
        if (isInactive) {
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'datumAxis',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            axis: null,
            volume: 0,
            boundingBox: null,
            mesh: null,
            vertexCount: 0,
            triangleCount: 0,
          });
          continue;
        }
        const cachedAxis = this.#datumAxisCache.get(cloned.id);
        if (cachedAxis === undefined) {
          throw new Error(`Internal error: missing cached datum axis for feature "${cloned.id}"`);
        }
        evaluatedFeatures.push({
          id: cloned.id,
          name: cloned.name,
          kind: 'datumAxis',
          params: cloned.params,
          visible: cloned.visible,
          suppressed: false,
          suppressedByDependency: false,
          rolledBack: false,
          axis: cloneDatumAxisFrame(cachedAxis.axis),
          volume: 0,
          boundingBox: null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        });
        continue;
      }

      if (cloned.kind === 'sketch') {
        if (isInactive) {
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'sketch',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            frame: null,
            solveResult: null,
            profiles: [],
            volume: 0,
            boundingBox: null,
            mesh: null,
            vertexCount: 0,
            triangleCount: 0,
          });
          continue;
        }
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
          suppressed: false,
          suppressedByDependency: false,
          rolledBack: false,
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

      if (cloned.kind === 'sketch3d') {
        if (isInactive) {
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'sketch3d',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            wireframe: null,
            volume: 0,
            boundingBox: null,
            mesh: null,
            vertexCount: 0,
            triangleCount: 0,
          });
          continue;
        }
        const cached3D = this.#sketch3DCache.get(cloned.id);
        if (cached3D === undefined) {
          throw new Error(`Internal error: missing cached 3D sketch for feature "${cloned.id}"`);
        }
        evaluatedFeatures.push({
          id: cloned.id,
          name: cloned.name,
          kind: 'sketch3d',
          params: cloned.params,
          visible: cloned.visible,
          suppressed: false,
          suppressedByDependency: false,
          rolledBack: false,
          wireframe: {
            primarySegmentsMm: new Float32Array(cached3D.wireframe.primarySegmentsMm),
            constructionSegmentsMm: new Float32Array(cached3D.wireframe.constructionSegmentsMm),
            totalLengthMm: cached3D.wireframe.totalLengthMm,
            edgeCount: cached3D.wireframe.edgeCount,
            isSingleContiguousWire: cached3D.wireframe.isSingleContiguousWire,
          },
          volume: 0,
          boundingBox:
            cached3D.boundingBox !== null ? cloneBoundingBox(cached3D.boundingBox) : null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        });
        continue;
      }

      let volume = 0;
      let bbox: BoundingBox | null = null;
      let mesh: TessellatedMeshWithFaces | null = null;
      let vertexCount = 0;
      let triangleCount = 0;
      let holeDroMetadata: HoleDroMetadata | undefined;
      let holeThreadMetadata: ResolvedHoleThreadMetadata | null | undefined;
      let evaluatedFragments: EvaluatedSplitBodyFragment[] = [];

      if (!isInactive) {
        const cached = this.#bodyCache.get(cloned.id);
        if (cached === undefined) {
          throw new Error(`Internal error: missing cached B-Rep body for feature "${cloned.id}"`);
        }

        const isConsumed = this.#consumedTargets.has(cloned.id);
        const isActiveVisibleSolid = cloned.visible && !isConsumed;
        mesh = isActiveVisibleSolid
          ? this.#getBodyMesh(
              cached,
              this.#resolveTessellationOptionsForBody(cached.boundingBox, tessellationOptions),
            )
          : null;
        vertexCount = mesh?.vertexCount ?? 0;
        triangleCount = mesh?.triangleCount ?? 0;
        volume = cached.volume;
        bbox = cloneBoundingBox(cached.boundingBox);
        holeDroMetadata =
          cached.holeDroMetadata !== undefined
            ? {
                ...cached.holeDroMetadata,
                worldPositionMm: [
                  cached.holeDroMetadata.worldPositionMm[0],
                  cached.holeDroMetadata.worldPositionMm[1],
                ],
              }
            : undefined;
        holeThreadMetadata =
          cached.holeThreadMetadata !== undefined && cached.holeThreadMetadata !== null
            ? { ...cached.holeThreadMetadata }
            : cached.holeThreadMetadata;

        if (cached.splitFragments !== undefined) {
          evaluatedFragments = cached.splitFragments.map((frag) => {
            const fragMesh = isActiveVisibleSolid
              ? this.#getSplitFragmentMesh(
                  frag,
                  this.#resolveTessellationOptionsForBody(frag.boundingBox, tessellationOptions),
                )
              : null;
            return {
              fragmentIndex: frag.fragmentIndex,
              volume: frag.volume,
              boundingBox: cloneBoundingBox(frag.boundingBox),
              mesh: fragMesh,
              vertexCount: fragMesh?.vertexCount ?? 0,
              triangleCount: fragMesh?.triangleCount ?? 0,
            };
          });
        }

        if (isActiveVisibleSolid) {
          visibleFeatureCount += 1;
          totalVisibleVolume += cached.volume;
          totalVertexCount += vertexCount;
          totalTriangleCount += triangleCount;
          visibleBoundingBoxes.push(cached.boundingBox);
        }
      }

      switch (cloned.kind) {
        case 'box':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'box',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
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
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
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
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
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
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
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
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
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
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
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
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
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
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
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
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'mirror':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'mirror',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'linearPattern':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'linearPattern',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'circularPattern':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'circularPattern',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'loft':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'loft',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'sweep':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'sweep',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'hole':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'hole',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            ...(holeDroMetadata !== undefined ? { holeDroMetadata } : {}),
            ...(holeThreadMetadata !== undefined ? { threadMetadata: holeThreadMetadata } : {}),
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'draft':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'draft',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'rib':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'rib',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'splitBody':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'splitBody',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            fragmentCount: evaluatedFragments.length,
            fragments: evaluatedFragments,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'scaleBody':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'scaleBody',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'moveCopyBody':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'moveCopyBody',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'mold_compensation':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'mold_compensation',
            params: cloned.params,
            visible: cloned.visible,
            suppressed,
            suppressedByDependency,
            rolledBack,
            volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
      }
      if (!suppressed && !rolledBack && evaluatedFeatures.length > 0) {
        const activeComp = this.#activeMoldCompByFeature.get(cloned.id);
        if (activeComp !== undefined) {
          const idx = evaluatedFeatures.length - 1;
          evaluatedFeatures[idx] = {
            ...evaluatedFeatures[idx]!,
            activeMoldCompensation: {
              ...activeComp,
              scale: [activeComp.scale[0], activeComp.scale[1], activeComp.scale[2]],
            },
          };
        }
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

  /** Return the evaluated user parameter table in deterministic topological order. */
  getEvaluatedParameters(): ParameterTableEvaluation {
    this.#assertActive();
    this.#syncCache();
    const clonedValues: Record<string, EvaluatedParameter> = {};
    for (const name of this.#evaluatedParameters.evaluationOrder) {
      const entry = this.#evaluatedParameters.values[name]!;
      clonedValues[name] = {
        ...entry,
        dependencies: [...entry.dependencies],
      };
    }
    return {
      values: clonedValues,
      evaluationOrder: [...this.#evaluatedParameters.evaluationOrder],
    };
  }

  /** Serialize the current DocumentState to deterministic canonical `.sjcad.json`. */
  toJSON(): string {
    this.#assertActive();
    return serializeDocument(this.#state);
  }

  /**
   * Replace the active document with a validated/migrated DocumentState.
   * Always releases all cached WASM shape handles prior to hydration, resets undo/redo stacks,
   * and preserves transactional safety with zero leaked handles if evaluation fails.
   */
  loadState(state: DocumentState): DocumentEvaluation {
    this.#assertActive();
    const validatedState = migrateDocumentPayload(state);
    const prevState = cloneDocumentState(this.#state);
    const prevUndo = this.#undoStack.map(cloneDocumentState);
    const prevRedo = this.#redoStack.map(cloneDocumentState);

    this.#releaseAllCachedShapes();
    this.#undoStack.length = 0;
    this.#redoStack.length = 0;
    this.#state = validatedState;

    try {
      return this.#buildEvaluation(null);
    } catch (error: unknown) {
      this.#releaseAllCachedShapes();
      this.#state = prevState;
      this.#undoStack.length = 0;
      this.#undoStack.push(...prevUndo);
      this.#redoStack.length = 0;
      this.#redoStack.push(...prevRedo);
      throw error;
    }
  }

  /** Read the resolved analytical coordinate frame for a DatumPlane feature (zero WASM handles). */
  getDatumPlaneFrame(featureId: FeatureId): SketchPlaneFrame {
    this.#assertActive();
    this.#syncCache();
    const cached = this.#datumPlaneCache.get(featureId);
    if (cached === undefined) {
      throw new Error(`Unknown datum plane feature id: "${featureId}"`);
    }
    return clonePlaneFrame(cached.frame);
  }

  /** Read the resolved analytical origin & unit direction for a DatumAxis feature (zero WASM handles). */
  getDatumAxisFrame(featureId: FeatureId): DatumAxisFrame {
    this.#assertActive();
    this.#syncCache();
    const cached = this.#datumAxisCache.get(featureId);
    if (cached === undefined) {
      throw new Error(`Unknown datum axis feature id: "${featureId}"`);
    }
    return cloneDatumAxisFrame(cached.axis);
  }

  /** Check B-Rep topological and geometric validity of an evaluated solid feature. */
  isFeatureValid(featureId: FeatureId): boolean {
    this.#assertActive();
    this.#syncCache();
    const cached = this.#bodyCache.get(featureId);
    if (cached === undefined) {
      throw new Error(`Unknown solid feature id for validity inspection: "${featureId}"`);
    }
    if (!this.#kernel.isValidShape(cached.shapeId)) {
      return false;
    }
    if (cached.splitFragments !== undefined) {
      for (const frag of cached.splitFragments) {
        if (!this.#kernel.isValidShape(frag.shapeId)) {
          return false;
        }
      }
    }
    return true;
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
    return attachFaceTags(rawFaces, this.#getBodyTopology(cached));
  }

  /** Inspect all edges on a solid feature with persistent topological tags populated. */
  getFeatureEdges(
    featureId: FeatureId,
    options?: EdgeDescriptorOptions,
  ): readonly EdgeDescriptor[] {
    this.#assertActive();
    this.#syncCache();
    const cached = this.#bodyCache.get(featureId);
    if (cached === undefined) {
      throw new Error(`Unknown solid feature id for edge inspection: "${featureId}"`);
    }
    const rawEdges = this.#kernel.getEdgeDescriptors(cached.shapeId, options);
    return attachEdgeTags(rawEdges, this.#getBodyTopology(cached));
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
    return this.#getBodyMesh(
      cached,
      options ??
        this.#resolveTessellationOptionsForBody(
          cached.boundingBox,
          this.#resolveTessellationOptions(),
        ),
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
        const kindIndex = this.#state.nextKindSequence[kind] ?? 1;
        const newNode = buildFeatureNode(command.feature, id, defaultFeatureName(kind, kindIndex));

        const prevCounters = this.#state.nextKindSequence;
        const nextKindSequence: KindSequenceCounters = {
          box: prevCounters.box + (kind === 'box' ? 1 : 0),
          cylinder: prevCounters.cylinder + (kind === 'cylinder' ? 1 : 0),
          sphere: prevCounters.sphere + (kind === 'sphere' ? 1 : 0),
          sketch: prevCounters.sketch + (kind === 'sketch' ? 1 : 0),
          extrude: prevCounters.extrude + (kind === 'extrude' ? 1 : 0),
          revolve: prevCounters.revolve + (kind === 'revolve' ? 1 : 0),
          fillet: prevCounters.fillet + (kind === 'fillet' ? 1 : 0),
          chamfer: prevCounters.chamfer + (kind === 'chamfer' ? 1 : 0),
          shell: prevCounters.shell + (kind === 'shell' ? 1 : 0),
          boolean: prevCounters.boolean + (kind === 'boolean' ? 1 : 0),
          datumPlane: prevCounters.datumPlane + (kind === 'datumPlane' ? 1 : 0),
          datumAxis: prevCounters.datumAxis + (kind === 'datumAxis' ? 1 : 0),
          mirror: prevCounters.mirror + (kind === 'mirror' ? 1 : 0),
          linearPattern: prevCounters.linearPattern + (kind === 'linearPattern' ? 1 : 0),
          circularPattern: prevCounters.circularPattern + (kind === 'circularPattern' ? 1 : 0),
          loft: prevCounters.loft + (kind === 'loft' ? 1 : 0),
          sweep: prevCounters.sweep + (kind === 'sweep' ? 1 : 0),
          ...(kind === 'hole' || prevCounters.hole !== undefined
            ? { hole: (prevCounters.hole ?? 1) + (kind === 'hole' ? 1 : 0) }
            : {}),
          ...(kind === 'draft' || prevCounters.draft !== undefined
            ? { draft: (prevCounters.draft ?? 1) + (kind === 'draft' ? 1 : 0) }
            : {}),
          ...(kind === 'rib' || prevCounters.rib !== undefined
            ? { rib: (prevCounters.rib ?? 1) + (kind === 'rib' ? 1 : 0) }
            : {}),
          ...(kind === 'splitBody' || prevCounters.splitBody !== undefined
            ? { splitBody: (prevCounters.splitBody ?? 1) + (kind === 'splitBody' ? 1 : 0) }
            : {}),
          ...(kind === 'scaleBody' || prevCounters.scaleBody !== undefined
            ? { scaleBody: (prevCounters.scaleBody ?? 1) + (kind === 'scaleBody' ? 1 : 0) }
            : {}),
          ...(kind === 'moveCopyBody' || prevCounters.moveCopyBody !== undefined
            ? {
                moveCopyBody:
                  (prevCounters.moveCopyBody ?? 1) + (kind === 'moveCopyBody' ? 1 : 0),
              }
            : {}),
          ...(kind === 'mold_compensation' || prevCounters.mold_compensation !== undefined
            ? {
                mold_compensation:
                  (prevCounters.mold_compensation ?? 1) + (kind === 'mold_compensation' ? 1 : 0),
              }
            : {}),
          ...(kind === 'sketch3d' || prevCounters.sketch3d !== undefined
            ? {
                sketch3d: (prevCounters.sketch3d ?? 1) + (kind === 'sketch3d' ? 1 : 0),
              }
            : {}),
        };

        let nextFeatures: FeatureNode[];
        let nextRollbackFeatureId: FeatureId | null = this.#state.rollbackFeatureId;
        if (this.#state.rollbackFeatureId !== null) {
          const rollbackIndex = this.#state.features.findIndex(
            (f) => f.id === this.#state.rollbackFeatureId,
          );
          if (rollbackIndex === -1) {
            throw new Error(
              `Invalid rollbackFeatureId "${this.#state.rollbackFeatureId}" in DocumentState`,
            );
          }
          nextFeatures = this.#state.features.map(cloneFeatureNode);
          nextFeatures.splice(rollbackIndex + 1, 0, newNode);
          nextRollbackFeatureId = id;
        } else {
          nextFeatures = [...this.#state.features.map(cloneFeatureNode), newNode];
        }

        nextState = {
          ...cloneDocumentState(this.#state),
          features: nextFeatures,
          rollbackFeatureId: nextRollbackFeatureId,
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
          ...cloneDocumentState(this.#state),
          features: nextFeatures,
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
        let nextRollbackFeatureId = this.#state.rollbackFeatureId;
        if (nextRollbackFeatureId === command.featureId) {
          nextRollbackFeatureId = index > 0 ? this.#state.features[index - 1]!.id : null;
        }
        const remainingBindings =
          this.#state.parameterBindings !== undefined
            ? this.#state.parameterBindings
                .filter((b) => b.featureId !== command.featureId)
                .map(normalizeFeatureParameterBinding)
            : [];
        const base = cloneDocumentState(this.#state);
        const prunedConfigs =
          base.configurations !== undefined
            ? cloneConfigurationTable({
                activeConfigurationId: base.configurations.activeConfigurationId,
                rows: base.configurations.rows.map((row) => {
                  const nextSuppressed = row.suppressedFeatureIds?.filter(
                    (fid) => fid !== command.featureId,
                  );
                  return {
                    id: row.id,
                    name: row.name,
                    parameterOverrides: row.parameterOverrides,
                    ...(nextSuppressed !== undefined && nextSuppressed.length > 0
                      ? { suppressedFeatureIds: nextSuppressed }
                      : {}),
                    ...(row.description !== undefined ? { description: row.description } : {}),
                  };
                }),
              })
            : undefined;
        nextState = {
          schemaVersion: base.schemaVersion,
          name: base.name,
          precisionProfile: base.precisionProfile,
          features: nextFeatures,
          rollbackFeatureId: nextRollbackFeatureId,
          nextFeatureSequence: base.nextFeatureSequence,
          nextKindSequence: base.nextKindSequence,
          ...(base.parameters !== undefined && base.parameters.length > 0
            ? { parameters: base.parameters }
            : {}),
          ...(remainingBindings.length > 0 ? { parameterBindings: remainingBindings } : {}),
          ...(prunedConfigs !== undefined ? { configurations: prunedConfigs } : {}),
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
          ...cloneDocumentState(this.#state),
          features: nextFeatures,
        };
        break;
      }

      case 'SET_FEATURE_SUPPRESSED': {
        const index = this.#state.features.findIndex((f) => f.id === command.featureId);
        if (index === -1) {
          throw new Error(`Unknown feature id: "${command.featureId}"`);
        }
        const existing = this.#state.features[index]!;
        const targetSuppressed = command.suppressed ?? !(existing.suppressed === true);

        const nextFeatures = this.#state.features.map((feature, i) => {
          const cloned = cloneFeatureNode(feature);
          if (i !== index) {
            return cloned;
          }
          return { ...cloned, suppressed: targetSuppressed };
        });
        nextState = {
          ...cloneDocumentState(this.#state),
          features: nextFeatures,
        };
        break;
      }

      case 'SET_ROLLBACK': {
        if (
          command.featureId !== null &&
          !this.#state.features.some((f) => f.id === command.featureId)
        ) {
          throw new Error(`Unknown rollback feature id: "${command.featureId}"`);
        }
        nextState = {
          ...cloneDocumentState(this.#state),
          rollbackFeatureId: command.featureId,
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

      case 'SET_PARAMETER': {
        const normalized = normalizeUserParameterSpec(command.parameter);
        const currentParams = (this.#state.parameters ?? []).map(normalizeUserParameterSpec);
        const existingIdx = currentParams.findIndex((p) => p.name === normalized.name);
        const nextParams =
          existingIdx >= 0
            ? currentParams.map((p, i) => (i === existingIdx ? normalized : p))
            : [...currentParams, normalized];

        // Atomically validate the full parameter DAG, feature bindings, and configuration rows before mutating state.
        const evaluatedNext = evaluateParameterTable(nextParams);
        if (this.#state.parameterBindings !== undefined && this.#state.parameterBindings.length > 0) {
          const featureById = new Map<FeatureId, FeatureNode>(
            this.#state.features.map((f) => [f.id, f]),
          );
          for (const binding of this.#state.parameterBindings) {
            const target = featureById.get(binding.featureId);
            if (target !== undefined) {
              validateFeatureParameterBinding(target, binding, evaluatedNext.values);
            }
          }
        }
        if (this.#state.configurations !== undefined) {
          this.#validateConfigurationRows(
            this.#state.configurations.rows,
            nextParams,
            this.#state.parameterBindings,
          );
        }

        nextState = {
          ...cloneDocumentState(this.#state),
          parameters: nextParams,
        };
        break;
      }

      case 'DELETE_PARAMETER': {
        const targetName = command.name;
        const currentParams = (this.#state.parameters ?? []).map(normalizeUserParameterSpec);
        const existingIdx = currentParams.findIndex((p) => p.name === targetName);
        if (existingIdx === -1) {
          throw new ParameterError(
            'UNKNOWN_PARAMETER',
            `Cannot delete unknown parameter "${targetName}"`,
            { parameterName: targetName },
          );
        }

        const remainingParams = currentParams.filter((p) => p.name !== targetName);
        const referencingParams: string[] = [];
        for (const param of remainingParams) {
          const deps = extractExpressionDependencies(param.expression, param.name);
          if (deps.includes(targetName)) {
            referencingParams.push(param.name);
          }
        }

        const currentBindings = (this.#state.parameterBindings ?? []).map(
          normalizeFeatureParameterBinding,
        );
        const referencingBindings: FeatureParameterBinding[] = [];
        const keptBindings: FeatureParameterBinding[] = [];
        for (const binding of currentBindings) {
          const deps = extractExpressionDependencies(
            binding.expression,
            `${binding.featureId}.${binding.targetPath}`,
          );
          if (deps.includes(targetName)) {
            referencingBindings.push(binding);
          } else {
            keptBindings.push(binding);
          }
        }

        const referencingConfigs: string[] = [];
        if (this.#state.configurations !== undefined) {
          for (const row of this.#state.configurations.rows) {
            for (const [overrideKey, overrideExpr] of Object.entries(row.parameterOverrides)) {
              if (
                overrideKey === targetName ||
                extractExpressionDependencies(overrideExpr, `${row.id}.${overrideKey}`).includes(
                  targetName,
                )
              ) {
                referencingConfigs.push(`config:${row.id}.${overrideKey}`);
              }
            }
          }
        }

        if (referencingParams.length > 0) {
          const allRefs = [
            ...referencingParams,
            ...referencingBindings.map((b) => `${b.featureId}.${b.targetPath}`),
            ...referencingConfigs,
          ];
          throw new ParameterError(
            'PARAMETER_IN_USE',
            `Cannot delete parameter "${targetName}": still referenced by ${allRefs.join(', ')}`,
            { parameterName: targetName, referencingItems: allRefs },
          );
        }

        if (
          (referencingBindings.length > 0 || referencingConfigs.length > 0) &&
          command.unbindReferences !== true
        ) {
          const refs = [
            ...referencingBindings.map((b) => `${b.featureId}.${b.targetPath}`),
            ...referencingConfigs,
          ];
          throw new ParameterError(
            'PARAMETER_IN_USE',
            `Cannot delete parameter "${targetName}": still referenced by ${refs.join(', ')}`,
            { parameterName: targetName, referencingItems: refs },
          );
        }

        const nextBindings = command.unbindReferences === true ? keptBindings : currentBindings;
        const base = cloneDocumentState(this.#state);
        let nextConfigs = base.configurations;
        if (nextConfigs !== undefined && referencingConfigs.length > 0) {
          nextConfigs = cloneConfigurationTable({
            activeConfigurationId: nextConfigs.activeConfigurationId,
            rows: nextConfigs.rows.map((row) => {
              const cleanedOverrides: Record<string, string> = {};
              for (const [overrideKey, overrideExpr] of Object.entries(row.parameterOverrides)) {
                if (
                  overrideKey !== targetName &&
                  !extractExpressionDependencies(overrideExpr, `${row.id}.${overrideKey}`).includes(
                    targetName,
                  )
                ) {
                  cleanedOverrides[overrideKey] = overrideExpr;
                }
              }
              return {
                id: row.id,
                name: row.name,
                parameterOverrides: cleanedOverrides,
                ...(row.suppressedFeatureIds !== undefined
                  ? { suppressedFeatureIds: row.suppressedFeatureIds }
                  : {}),
                ...(row.description !== undefined ? { description: row.description } : {}),
              };
            }),
          });
          if (nextConfigs !== undefined) {
            this.#validateConfigurationRows(nextConfigs.rows, remainingParams, nextBindings);
          }
        }
        nextState = {
          schemaVersion: base.schemaVersion,
          name: base.name,
          precisionProfile: base.precisionProfile,
          features: base.features,
          rollbackFeatureId: base.rollbackFeatureId,
          nextFeatureSequence: base.nextFeatureSequence,
          nextKindSequence: base.nextKindSequence,
          ...(remainingParams.length > 0 ? { parameters: remainingParams } : {}),
          ...(nextBindings.length > 0 ? { parameterBindings: nextBindings } : {}),
          ...(nextConfigs !== undefined ? { configurations: nextConfigs } : {}),
        };
        break;
      }

      case 'SET_FEATURE_PARAMETER_BINDING': {
        const normalized = normalizeFeatureParameterBinding(command.binding);
        const targetFeature = this.#state.features.find((f) => f.id === normalized.featureId);
        if (targetFeature === undefined) {
          throw new ParameterError(
            'INVALID_BINDING_TARGET',
            `Cannot bind parameter expression to unknown feature "${normalized.featureId}"`,
          );
        }
        const evaluatedParams =
          this.#state.parameters !== undefined && this.#state.parameters.length > 0
            ? evaluateParameterTable(this.#state.parameters)
            : { values: {}, evaluationOrder: [] };
        validateFeatureParameterBinding(targetFeature, normalized, evaluatedParams.values);
        if (this.#state.configurations !== undefined) {
          this.#validateConfigurationRows(
            this.#state.configurations.rows,
            this.#state.parameters,
            [normalized],
          );
        }

        const currentBindings = (this.#state.parameterBindings ?? []).map(
          normalizeFeatureParameterBinding,
        );
        const nextBindings = currentBindings.filter(
          (b) => !(b.featureId === normalized.featureId && b.targetPath === normalized.targetPath),
        );
        nextBindings.push(normalized);
        nextBindings.sort((a, b) =>
          a.featureId !== b.featureId
            ? a.featureId.localeCompare(b.featureId)
            : a.targetPath.localeCompare(b.targetPath),
        );

        nextState = {
          ...cloneDocumentState(this.#state),
          parameterBindings: nextBindings,
        };
        break;
      }

      case 'CLEAR_FEATURE_PARAMETER_BINDING': {
        const targetFeatureId = command.featureId.trim();
        const targetPath = command.targetPath.trim();
        const nextBindings = (this.#state.parameterBindings ?? [])
          .filter((b) => !(b.featureId === targetFeatureId && b.targetPath === targetPath))
          .map(normalizeFeatureParameterBinding);
        const base = cloneDocumentState(this.#state);
        nextState = {
          schemaVersion: base.schemaVersion,
          name: base.name,
          precisionProfile: base.precisionProfile,
          features: base.features,
          rollbackFeatureId: base.rollbackFeatureId,
          nextFeatureSequence: base.nextFeatureSequence,
          nextKindSequence: base.nextKindSequence,
          ...(base.parameters !== undefined && base.parameters.length > 0
            ? { parameters: base.parameters }
            : {}),
          ...(nextBindings.length > 0 ? { parameterBindings: nextBindings } : {}),
          ...(base.configurations !== undefined ? { configurations: base.configurations } : {}),
        };
        break;
      }

      case 'REORDER_FEATURE': {
        const validation = validateFeatureReorder(
          this.#state.features,
          command.featureId,
          command.targetIndex,
        );
        nextState = {
          ...cloneDocumentState(this.#state),
          features: validation.reorderedFeatures,
        };
        break;
      }

      case 'SET_ACTIVE_CONFIGURATION': {
        const base = cloneDocumentState(this.#state);
        const current = base.configurations;
        if (command.configurationId === null) {
          const nextConfigs =
            current !== undefined && current.rows.length > 0
              ? { activeConfigurationId: null, rows: current.rows }
              : undefined;
          nextState = {
            schemaVersion: base.schemaVersion,
            name: base.name,
            precisionProfile: base.precisionProfile,
            features: base.features,
            rollbackFeatureId: base.rollbackFeatureId,
            nextFeatureSequence: base.nextFeatureSequence,
            nextKindSequence: base.nextKindSequence,
            ...(base.parameters !== undefined ? { parameters: base.parameters } : {}),
            ...(base.parameterBindings !== undefined
              ? { parameterBindings: base.parameterBindings }
              : {}),
            ...(nextConfigs !== undefined ? { configurations: nextConfigs } : {}),
          };
          break;
        }

        const targetRow = current?.rows.find((r) => r.id === command.configurationId);
        if (current === undefined || targetRow === undefined) {
          throw new ParameterError(
            'UNKNOWN_CONFIGURATION',
            `Unknown configuration id "${command.configurationId}"`,
          );
        }
        this.#validateConfigurationRows([targetRow], base.parameters, base.parameterBindings);
        nextState = {
          ...base,
          configurations: {
            activeConfigurationId: targetRow.id,
            rows: current.rows,
          },
        };
        break;
      }

      case 'UPSERT_CONFIGURATION': {
        const normalizedRow = normalizeConfigurationRow(command.row);
        this.#validateConfigurationRows(
          [normalizedRow],
          this.#state.parameters,
          this.#state.parameterBindings,
        );
        const base = cloneDocumentState(this.#state);
        const currentRows = base.configurations?.rows ?? [];
        const existingIdx = currentRows.findIndex((r) => r.id === normalizedRow.id);
        const nextRows =
          existingIdx >= 0
            ? currentRows.map((r, i) => (i === existingIdx ? normalizedRow : r))
            : [...currentRows, normalizedRow];
        const nextConfigs: DocumentConfigurationTable = {
          activeConfigurationId: base.configurations?.activeConfigurationId ?? null,
          rows: nextRows,
        };
        nextState = {
          ...base,
          configurations: nextConfigs,
        };
        break;
      }

      case 'DELETE_CONFIGURATION': {
        const base = cloneDocumentState(this.#state);
        const current = base.configurations;
        if (current === undefined || !current.rows.some((r) => r.id === command.configurationId)) {
          throw new ParameterError(
            'UNKNOWN_CONFIGURATION',
            `Cannot delete unknown configuration "${command.configurationId}"`,
          );
        }
        const remainingRows = current.rows.filter((r) => r.id !== command.configurationId);
        const nextActiveId =
          current.activeConfigurationId === command.configurationId
            ? null
            : current.activeConfigurationId;
        const nextConfigs = cloneConfigurationTable({
          activeConfigurationId: nextActiveId,
          rows: remainingRows,
        });
        nextState = {
          schemaVersion: base.schemaVersion,
          name: base.name,
          precisionProfile: base.precisionProfile,
          features: base.features,
          rollbackFeatureId: base.rollbackFeatureId,
          nextFeatureSequence: base.nextFeatureSequence,
          nextKindSequence: base.nextKindSequence,
          ...(base.parameters !== undefined ? { parameters: base.parameters } : {}),
          ...(base.parameterBindings !== undefined
            ? { parameterBindings: base.parameterBindings }
            : {}),
          ...(nextConfigs !== undefined ? { configurations: nextConfigs } : {}),
        };
        break;
      }

      case 'IMPORT_CONFIGURATION_TABLE': {
        const seenIncoming = new Set<string>();
        const normalizedIncoming: DocumentConfigurationRow[] = [];
        for (const rawRow of command.rows) {
          const normalized = normalizeConfigurationRow(rawRow);
          if (seenIncoming.has(normalized.id)) {
            throw new ParameterError(
              'DUPLICATE_CONFIGURATION',
              `Duplicate configuration id "${normalized.id}" in import table`,
            );
          }
          seenIncoming.add(normalized.id);
          normalizedIncoming.push(normalized);
        }

        const base = cloneDocumentState(this.#state);
        let mergedRows: DocumentConfigurationRow[];
        if (command.mode === 'replace') {
          mergedRows = normalizedIncoming;
        } else {
          mergedRows = [...(base.configurations?.rows ?? [])];
          for (const incoming of normalizedIncoming) {
            const idx = mergedRows.findIndex((r) => r.id === incoming.id);
            if (idx >= 0) {
              mergedRows[idx] = incoming;
            } else {
              mergedRows.push(incoming);
            }
          }
        }

        let nextActiveId: string | null;
        if (command.activeConfigurationId !== undefined) {
          if (
            command.activeConfigurationId !== null &&
            !mergedRows.some((r) => r.id === command.activeConfigurationId)
          ) {
            throw new ParameterError(
              'UNKNOWN_CONFIGURATION',
              `Active configuration id "${command.activeConfigurationId}" not found in imported table`,
            );
          }
          nextActiveId = command.activeConfigurationId;
        } else {
          const prevActive = base.configurations?.activeConfigurationId ?? null;
          nextActiveId =
            prevActive !== null && mergedRows.some((r) => r.id === prevActive) ? prevActive : null;
        }

        this.#validateConfigurationRows(mergedRows, base.parameters, base.parameterBindings);
        const nextConfigs = cloneConfigurationTable({
          activeConfigurationId: nextActiveId,
          rows: mergedRows,
        });
        nextState = {
          schemaVersion: base.schemaVersion,
          name: base.name,
          precisionProfile: base.precisionProfile,
          features: base.features,
          rollbackFeatureId: base.rollbackFeatureId,
          nextFeatureSequence: base.nextFeatureSequence,
          nextKindSequence: base.nextKindSequence,
          ...(base.parameters !== undefined ? { parameters: base.parameters } : {}),
          ...(base.parameterBindings !== undefined
            ? { parameterBindings: base.parameterBindings }
            : {}),
          ...(nextConfigs !== undefined ? { configurations: nextConfigs } : {}),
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
      if (
        !feature.visible ||
        feature.kind === 'sketch' ||
        feature.kind === 'sketch3d' ||
        feature.kind === 'datumPlane' ||
        feature.kind === 'datumAxis' ||
        this.#consumedTargets.has(feature.id)
      ) {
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
