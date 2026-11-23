import {
  validateBoxParams,
  validateCylinderParams,
  validateSphereParams,
  validateVec3,
  type BoundingBox,
  type BoxParams,
  type CylinderParams,
  type FilletRadiusSpec,
  type ShellDirection,
  type ShellJoinType,
  type SphereParams,
  type StandaloneBooleanOp,
  type StepExportOptions,
  type TessellatedMesh,
  type Vec3,
} from '../port/brep-kernel.js';
import type { PrecisionProfileId } from '../precision/precision-profile.js';
import type {
  SketchConstraint,
  SketchData,
  SketchEntity,
  SketchEntityId,
  SketchPlaneFrame,
  SketchPlaneRef,
  Vec2,
} from '../sketch/sketch-schema.js';
import type {
  SketchProfileId,
  SketchProfileRegion,
} from '../sketch/profile-extractor.js';
import type { SketchSolveResult } from '../sketch/solver/sketch-solver.js';
import type {
  TopoEdgeSelector,
  TopoFaceSelector,
} from '../topology/topology-naming.js';

/** Stable identifier for a feature node in the parametric feature tree. */
export type FeatureId = string;

/** Supported solid primitive kinds (preserved for M1 UI compatibility). */
export type PrimitiveKind = 'box' | 'cylinder' | 'sphere';

/** All supported parametric feature kinds in the feature tree. */
export type FeatureKind =
  | PrimitiveKind
  | 'sketch'
  | 'extrude'
  | 'revolve'
  | 'fillet'
  | 'chamfer'
  | 'shell'
  | 'boolean';

/** Boolean combination mode for sketch-driven solid features. */
export type BooleanOperationKind = 'new' | 'join' | 'cut' | 'intersect';

/** Depth/extent rule for parametric Extrude features. */
export type ExtrudeExtent =
  | {
      readonly kind: 'blind';
      /** Extrusion distance in canonical mm (> 0). */
      readonly distance: number;
      readonly direction: 'normal' | 'reverse';
    }
  | {
      readonly kind: 'symmetric';
      /** Total thickness in canonical mm (> 0, half each side of sketch plane). */
      readonly distance: number;
    }
  | {
      readonly kind: 'through';
      readonly direction: 'normal' | 'reverse' | 'both';
    };

/** Rotation axis specification for parametric Revolve features. */
export type RevolveAxis =
  | {
      readonly kind: 'sketchLine';
      readonly entityId: SketchEntityId;
    }
  | {
      readonly kind: 'explicit2D';
      readonly point: Vec2;
      readonly direction: Vec2;
    };

/** Parameters for a 2D parametric sketch feature. */
export type SketchFeatureParams = SketchData;

/** Parameters for a sketch-driven Extrude solid feature. */
export interface ExtrudeFeatureParams {
  readonly sketchFeatureId: FeatureId;
  /** Selected closed profile region IDs; empty/omitted extrudes all even-depth regions. */
  readonly profileIds?: readonly SketchProfileId[] | undefined;
  readonly extent: ExtrudeExtent;
  readonly operation: BooleanOperationKind;
  /** Target solid feature IDs for join/cut/intersect (and 'through' extents). */
  readonly targetFeatureIds?: readonly FeatureId[] | undefined;
}

/** Parameters for a sketch-driven Revolve solid feature. */
export interface RevolveFeatureParams {
  readonly sketchFeatureId: FeatureId;
  /** Selected closed profile region IDs; empty/omitted revolves all even-depth regions. */
  readonly profileIds?: readonly SketchProfileId[] | undefined;
  readonly axis: RevolveAxis;
  /** Sweep angle in radians, strictly in (0, 2π]. */
  readonly angleRad: number;
  readonly direction: 'positive' | 'negative' | 'symmetric';
  readonly operation: BooleanOperationKind;
  /** Target solid feature IDs for join/cut/intersect. */
  readonly targetFeatureIds?: readonly FeatureId[] | undefined;
}

/** Parameters for a solid Fillet feature (constant or variable per-edge radii). */
export interface FilletFeatureParams {
  readonly targetFeatureId: FeatureId;
  readonly edges: readonly TopoEdgeSelector[];
  readonly radius: FilletRadiusSpec;
  readonly perEdgeRadii?: readonly FilletRadiusSpec[] | undefined;
}

/** Chamfer setback mode (symmetric, two-distance, or distance-angle in radians). */
export type ChamferMode =
  | {
      readonly kind: 'symmetric';
      readonly distance: number;
    }
  | {
      readonly kind: 'twoDistance';
      readonly distance1: number;
      readonly distance2: number;
      readonly referenceFace?: TopoFaceSelector | undefined;
    }
  | {
      readonly kind: 'distanceAngle';
      readonly distance: number;
      /** Angle in canonical SJ Cad radians, strictly in (0, π/2). */
      readonly angleRad: number;
      readonly referenceFace?: TopoFaceSelector | undefined;
    };

/** Parameters for a solid Chamfer feature. */
export interface ChamferFeatureParams {
  readonly targetFeatureId: FeatureId;
  readonly edges: readonly TopoEdgeSelector[];
  readonly mode: ChamferMode;
}

/** Parameters for a solid Shell feature (inward/outward wall thickness). */
export interface ShellFeatureParams {
  readonly targetFeatureId: FeatureId;
  readonly facesToRemove: readonly TopoFaceSelector[];
  readonly thickness: number;
  readonly direction: ShellDirection;
  readonly joinType?: ShellJoinType | undefined;
}

/** Parameters for a standalone Boolean feature (union / subtract / intersect). */
export interface BooleanFeatureParams {
  readonly operation: StandaloneBooleanOp;
  readonly baseFeatureId: FeatureId;
  readonly toolFeatureIds: readonly FeatureId[];
  readonly keepTools?: boolean | undefined;
}

/** Normalized box parameters with explicit finite origin. */
export interface NormalizedBoxParams {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly origin: Vec3;
}

/** Normalized cylinder parameters with explicit finite origin. */
export interface NormalizedCylinderParams {
  readonly radius: number;
  readonly height: number;
  readonly origin: Vec3;
}

/** Normalized sphere parameters with explicit finite origin. */
export interface NormalizedSphereParams {
  readonly radius: number;
  readonly origin: Vec3;
}

export type NormalizedPrimitiveParams =
  | NormalizedBoxParams
  | NormalizedCylinderParams
  | NormalizedSphereParams;

/** Discriminated feature-tree node stored in DocumentState. */
export type FeatureNode =
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'box';
      readonly params: NormalizedBoxParams;
      readonly visible: boolean;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'cylinder';
      readonly params: NormalizedCylinderParams;
      readonly visible: boolean;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'sphere';
      readonly params: NormalizedSphereParams;
      readonly visible: boolean;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'sketch';
      readonly params: SketchFeatureParams;
      readonly visible: boolean;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'extrude';
      readonly params: ExtrudeFeatureParams;
      readonly visible: boolean;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'revolve';
      readonly params: RevolveFeatureParams;
      readonly visible: boolean;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'fillet';
      readonly params: FilletFeatureParams;
      readonly visible: boolean;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'chamfer';
      readonly params: ChamferFeatureParams;
      readonly visible: boolean;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'shell';
      readonly params: ShellFeatureParams;
      readonly visible: boolean;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'boolean';
      readonly params: BooleanFeatureParams;
      readonly visible: boolean;
    };

/** Input payload for adding a new parametric feature. */
export type FeatureInput =
  | {
      readonly kind: 'box';
      readonly name?: string | undefined;
      readonly params: BoxParams;
      readonly visible?: boolean | undefined;
    }
  | {
      readonly kind: 'cylinder';
      readonly name?: string | undefined;
      readonly params: CylinderParams;
      readonly visible?: boolean | undefined;
    }
  | {
      readonly kind: 'sphere';
      readonly name?: string | undefined;
      readonly params: SphereParams;
      readonly visible?: boolean | undefined;
    }
  | {
      readonly kind: 'sketch';
      readonly name?: string | undefined;
      readonly params: SketchFeatureParams;
      readonly visible?: boolean | undefined;
    }
  | {
      readonly kind: 'extrude';
      readonly name?: string | undefined;
      readonly params: ExtrudeFeatureParams;
      readonly visible?: boolean | undefined;
    }
  | {
      readonly kind: 'revolve';
      readonly name?: string | undefined;
      readonly params: RevolveFeatureParams;
      readonly visible?: boolean | undefined;
    }
  | {
      readonly kind: 'fillet';
      readonly name?: string | undefined;
      readonly params: FilletFeatureParams;
      readonly visible?: boolean | undefined;
    }
  | {
      readonly kind: 'chamfer';
      readonly name?: string | undefined;
      readonly params: ChamferFeatureParams;
      readonly visible?: boolean | undefined;
    }
  | {
      readonly kind: 'shell';
      readonly name?: string | undefined;
      readonly params: ShellFeatureParams;
      readonly visible?: boolean | undefined;
    }
  | {
      readonly kind: 'boolean';
      readonly name?: string | undefined;
      readonly params: BooleanFeatureParams;
      readonly visible?: boolean | undefined;
    };

/** Patch payload for updating an existing parametric feature. */
export type FeatureUpdatePatch =
  | {
      readonly kind: 'box';
      readonly name?: string | undefined;
      readonly params: BoxParams;
    }
  | {
      readonly kind: 'cylinder';
      readonly name?: string | undefined;
      readonly params: CylinderParams;
    }
  | {
      readonly kind: 'sphere';
      readonly name?: string | undefined;
      readonly params: SphereParams;
    }
  | {
      readonly kind: 'sketch';
      readonly name?: string | undefined;
      readonly params: SketchFeatureParams;
    }
  | {
      readonly kind: 'extrude';
      readonly name?: string | undefined;
      readonly params: ExtrudeFeatureParams;
    }
  | {
      readonly kind: 'revolve';
      readonly name?: string | undefined;
      readonly params: RevolveFeatureParams;
    }
  | {
      readonly kind: 'fillet';
      readonly name?: string | undefined;
      readonly params: FilletFeatureParams;
    }
  | {
      readonly kind: 'chamfer';
      readonly name?: string | undefined;
      readonly params: ChamferFeatureParams;
    }
  | {
      readonly kind: 'shell';
      readonly name?: string | undefined;
      readonly params: ShellFeatureParams;
    }
  | {
      readonly kind: 'boolean';
      readonly name?: string | undefined;
      readonly params: BooleanFeatureParams;
    };

/** Per-kind monotonic naming counters stored inside DocumentState for deterministic undo/redo. */
export interface KindSequenceCounters {
  readonly box: number;
  readonly cylinder: number;
  readonly sphere: number;
  readonly sketch: number;
  readonly extrude: number;
  readonly revolve: number;
  readonly fillet: number;
  readonly chamfer: number;
  readonly shell: number;
  readonly boolean: number;
}

/** Immutable serializable document state for the parametric feature tree. */
export interface DocumentState {
  readonly name: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly features: readonly FeatureNode[];
  readonly nextFeatureSequence: number;
  readonly nextKindSequence: KindSequenceCounters;
}

/** Serializable command union for deterministic document mutations. */
export type DocumentCommand =
  | {
      readonly type: 'ADD_FEATURE';
      readonly feature: FeatureInput;
      readonly id?: FeatureId | undefined;
    }
  | {
      readonly type: 'UPDATE_FEATURE';
      readonly featureId: FeatureId;
      readonly patch: FeatureUpdatePatch;
    }
  | {
      readonly type: 'DELETE_FEATURE';
      readonly featureId: FeatureId;
    }
  | {
      readonly type: 'TOGGLE_FEATURE_VISIBILITY';
      readonly featureId: FeatureId;
      readonly visible?: boolean | undefined;
    }
  | {
      readonly type: 'SET_PRECISION_PROFILE';
      readonly profile: PrecisionProfileId;
    };

/** Evaluated B-Rep / sketch metrics and optional tessellation for a single feature node. */
export type EvaluatedFeature =
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'box';
      readonly params: NormalizedBoxParams;
      readonly visible: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'cylinder';
      readonly params: NormalizedCylinderParams;
      readonly visible: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'sphere';
      readonly params: NormalizedSphereParams;
      readonly visible: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'sketch';
      readonly params: SketchFeatureParams;
      readonly visible: boolean;
      readonly frame: SketchPlaneFrame;
      readonly solveResult: SketchSolveResult;
      readonly profiles: readonly SketchProfileRegion[];
      readonly volume: 0;
      readonly boundingBox: null;
      readonly mesh: null;
      readonly vertexCount: 0;
      readonly triangleCount: 0;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'extrude';
      readonly params: ExtrudeFeatureParams;
      readonly visible: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'revolve';
      readonly params: RevolveFeatureParams;
      readonly visible: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'fillet';
      readonly params: FilletFeatureParams;
      readonly visible: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'chamfer';
      readonly params: ChamferFeatureParams;
      readonly visible: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'shell';
      readonly params: ShellFeatureParams;
      readonly visible: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'boolean';
      readonly params: BooleanFeatureParams;
      readonly visible: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    };

/** Evaluated B-Rep and tessellation snapshot returned to callers and Workers. */
export interface DocumentEvaluation {
  readonly state: DocumentState;
  readonly features: readonly EvaluatedFeature[];
  readonly featureCount: number;
  readonly visibleFeatureCount: number;
  readonly totalVisibleVolume: number;
  readonly boundingBox: BoundingBox | null;
  readonly totalVertexCount: number;
  readonly totalTriangleCount: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly lastAddedFeatureId: FeatureId | null;
}

/** Options for exporting STEP from a DocumentSession. */
export interface DocumentStepExportOptions extends StepExportOptions {
  /** Export a single specific feature when provided; otherwise exports all active visible solids. */
  readonly featureId?: FeatureId | undefined;
}

const ZERO_ORIGIN: Vec3 = [0, 0, 0];

function cloneVec2(v: Vec2): Vec2 {
  return [v[0], v[1]];
}

function cloneVec3(v: Vec3): Vec3 {
  return [v[0], v[1], v[2]];
}

function validateVec2(name: string, v: Vec2): void {
  if (!Number.isFinite(v[0]) || !Number.isFinite(v[1])) {
    throw new RangeError(
      `2D vector "${name}" must contain finite numbers, received [${String(v[0])}, ${String(v[1])}]`,
    );
  }
}

function cloneTopoFaceSelector(selector: TopoFaceSelector): TopoFaceSelector {
  if (!Number.isInteger(selector.faceIndex) || selector.faceIndex < 0) {
    throw new RangeError(
      `Face selector faceIndex must be a non-negative integer, received ${String(selector.faceIndex)}`,
    );
  }
  validateVec3('face.normalHint', selector.normalHint);
  validateVec3('face.centroidHint', selector.centroidHint);
  if (selector.areaHint !== undefined && (!Number.isFinite(selector.areaHint) || selector.areaHint < 0)) {
    throw new RangeError(
      `Face selector areaHint must be a non-negative finite number, received ${String(selector.areaHint)}`,
    );
  }
  return {
    ...(selector.topoTag !== undefined ? { topoTag: selector.topoTag } : {}),
    faceIndex: selector.faceIndex,
    normalHint: cloneVec3(selector.normalHint),
    centroidHint: cloneVec3(selector.centroidHint),
    ...(selector.areaHint !== undefined ? { areaHint: selector.areaHint } : {}),
  };
}

function cloneTopoEdgeSelector(selector: TopoEdgeSelector): TopoEdgeSelector {
  if (!Number.isInteger(selector.edgeIndex) || selector.edgeIndex < 0) {
    throw new RangeError(
      `Edge selector edgeIndex must be a non-negative integer, received ${String(selector.edgeIndex)}`,
    );
  }
  validateVec3('edge.midPointHint', selector.midPointHint);
  validateVec3('edge.tangentHint', selector.tangentHint);
  if (
    selector.lengthHint !== undefined &&
    (!Number.isFinite(selector.lengthHint) || selector.lengthHint < 0)
  ) {
    throw new RangeError(
      `Edge selector lengthHint must be a non-negative finite number, received ${String(selector.lengthHint)}`,
    );
  }
  return {
    ...(selector.topoTag !== undefined ? { topoTag: selector.topoTag } : {}),
    edgeIndex: selector.edgeIndex,
    midPointHint: cloneVec3(selector.midPointHint),
    tangentHint: cloneVec3(selector.tangentHint),
    ...(selector.lengthHint !== undefined ? { lengthHint: selector.lengthHint } : {}),
  };
}

function cloneFilletRadius(label: string, radius: FilletRadiusSpec): FilletRadiusSpec {
  if (typeof radius === 'number') {
    if (!Number.isFinite(radius) || radius <= 0) {
      throw new RangeError(
        `${label} must be a positive finite number, received ${String(radius)}`,
      );
    }
    return radius;
  }
  if (
    !Number.isFinite(radius.start) ||
    !Number.isFinite(radius.end) ||
    radius.start < 0 ||
    radius.end < 0 ||
    Math.max(radius.start, radius.end) <= 0
  ) {
    throw new RangeError(
      `${label} variable radii must be finite non-negative numbers with at least one positive value`,
    );
  }
  return { start: radius.start, end: radius.end };
}

function clonePlaneRef(plane: SketchPlaneRef): SketchPlaneRef {
  if (plane.offset !== undefined && !Number.isFinite(plane.offset)) {
    throw new RangeError(`Sketch plane offset must be finite, received ${String(plane.offset)}`);
  }
  if (plane.kind === 'origin') {
    return {
      kind: 'origin',
      plane: plane.plane,
      ...(plane.offset !== undefined ? { offset: plane.offset } : {}),
    };
  }
  if (plane.sourceFeatureId.trim().length === 0) {
    throw new RangeError('Planar face sketch reference requires a non-empty sourceFeatureId');
  }
  return {
    kind: 'planarFace',
    sourceFeatureId: plane.sourceFeatureId,
    face: cloneTopoFaceSelector(plane.face),
    ...(plane.offset !== undefined ? { offset: plane.offset } : {}),
  };
}

function cloneSketchEntity(entity: SketchEntity): SketchEntity {
  switch (entity.kind) {
    case 'point':
      if (!Number.isFinite(entity.x) || !Number.isFinite(entity.y)) {
        throw new RangeError(`Sketch point "${entity.id}" coordinates must be finite`);
      }
      return {
        id: entity.id,
        kind: 'point',
        x: entity.x,
        y: entity.y,
        construction: entity.construction,
        ...(entity.fixed !== undefined ? { fixed: entity.fixed } : {}),
      };
    case 'line':
      return {
        id: entity.id,
        kind: 'line',
        startPointId: entity.startPointId,
        endPointId: entity.endPointId,
        construction: entity.construction,
      };
    case 'circle':
      if (!Number.isFinite(entity.radius) || entity.radius <= 0) {
        throw new RangeError(`Sketch circle "${entity.id}" radius must be positive finite`);
      }
      return {
        id: entity.id,
        kind: 'circle',
        centerPointId: entity.centerPointId,
        radius: entity.radius,
        construction: entity.construction,
      };
    case 'arc':
      if (!Number.isFinite(entity.radius) || entity.radius <= 0) {
        throw new RangeError(`Sketch arc "${entity.id}" radius must be positive finite`);
      }
      return {
        id: entity.id,
        kind: 'arc',
        centerPointId: entity.centerPointId,
        startPointId: entity.startPointId,
        endPointId: entity.endPointId,
        radius: entity.radius,
        ccw: entity.ccw,
        construction: entity.construction,
      };
  }
}

function cloneSketchConstraint(constraint: SketchConstraint): SketchConstraint {
  return { ...constraint };
}

function cloneExtrudeExtent(extent: ExtrudeExtent): ExtrudeExtent {
  switch (extent.kind) {
    case 'blind':
      if (!Number.isFinite(extent.distance) || extent.distance <= 0) {
        throw new RangeError(
          `Extrude blind distance must be a positive finite number, received ${String(extent.distance)}`,
        );
      }
      return { kind: 'blind', distance: extent.distance, direction: extent.direction };
    case 'symmetric':
      if (!Number.isFinite(extent.distance) || extent.distance <= 0) {
        throw new RangeError(
          `Extrude symmetric distance must be a positive finite number, received ${String(extent.distance)}`,
        );
      }
      return { kind: 'symmetric', distance: extent.distance };
    case 'through':
      return { kind: 'through', direction: extent.direction };
  }
}

function cloneRevolveAxis(axis: RevolveAxis): RevolveAxis {
  if (axis.kind === 'sketchLine') {
    if (axis.entityId.trim().length === 0) {
      throw new RangeError('Revolve sketchLine axis requires a non-empty entityId');
    }
    return { kind: 'sketchLine', entityId: axis.entityId };
  }
  validateVec2('axis.point', axis.point);
  validateVec2('axis.direction', axis.direction);
  if (Math.hypot(axis.direction[0], axis.direction[1]) <= 1e-12) {
    throw new RangeError('Revolve explicit2D axis direction must have non-zero length');
  }
  return {
    kind: 'explicit2D',
    point: cloneVec2(axis.point),
    direction: cloneVec2(axis.direction),
  };
}

export function normalizeOrigin(origin: Vec3 | undefined): Vec3 {
  return origin === undefined ? cloneVec3(ZERO_ORIGIN) : cloneVec3(origin);
}

export function normalizeBoxParams(params: BoxParams): NormalizedBoxParams {
  validateBoxParams(params);
  return {
    width: params.width,
    depth: params.depth,
    height: params.height,
    origin: normalizeOrigin(params.origin),
  };
}

export function normalizeCylinderParams(params: CylinderParams): NormalizedCylinderParams {
  validateCylinderParams(params);
  return {
    radius: params.radius,
    height: params.height,
    origin: normalizeOrigin(params.origin),
  };
}

export function normalizeSphereParams(params: SphereParams): NormalizedSphereParams {
  validateSphereParams(params);
  return {
    radius: params.radius,
    origin: normalizeOrigin(params.origin),
  };
}

export function normalizeSketchParams(params: SketchFeatureParams): SketchFeatureParams {
  return {
    plane: clonePlaneRef(params.plane),
    entities: params.entities.map(cloneSketchEntity),
    constraints: params.constraints.map(cloneSketchConstraint),
  };
}

export function normalizeExtrudeParams(params: ExtrudeFeatureParams): ExtrudeFeatureParams {
  if (params.sketchFeatureId.trim().length === 0) {
    throw new RangeError('Extrude requires a non-empty sketchFeatureId');
  }
  const extent = cloneExtrudeExtent(params.extent);
  const targetFeatureIds =
    params.targetFeatureIds !== undefined ? [...params.targetFeatureIds] : undefined;
  if (params.operation !== 'new' && (targetFeatureIds === undefined || targetFeatureIds.length === 0)) {
    throw new RangeError(
      `Extrude boolean operation "${params.operation}" requires at least one targetFeatureId`,
    );
  }
  if (extent.kind === 'through' && (targetFeatureIds === undefined || targetFeatureIds.length === 0)) {
    throw new RangeError('Extrude "through" extent requires at least one targetFeatureId');
  }
  return {
    sketchFeatureId: params.sketchFeatureId,
    ...(params.profileIds !== undefined ? { profileIds: [...params.profileIds] } : {}),
    extent,
    operation: params.operation,
    ...(targetFeatureIds !== undefined ? { targetFeatureIds } : {}),
  };
}

export function normalizeRevolveParams(params: RevolveFeatureParams): RevolveFeatureParams {
  if (params.sketchFeatureId.trim().length === 0) {
    throw new RangeError('Revolve requires a non-empty sketchFeatureId');
  }
  if (!Number.isFinite(params.angleRad) || params.angleRad <= 0 || params.angleRad > 2 * Math.PI + 1e-9) {
    throw new RangeError(
      `Revolve angleRad must be strictly in (0, 2π], received ${String(params.angleRad)}`,
    );
  }
  const axis = cloneRevolveAxis(params.axis);
  const targetFeatureIds =
    params.targetFeatureIds !== undefined ? [...params.targetFeatureIds] : undefined;
  if (params.operation !== 'new' && (targetFeatureIds === undefined || targetFeatureIds.length === 0)) {
    throw new RangeError(
      `Revolve boolean operation "${params.operation}" requires at least one targetFeatureId`,
    );
  }
  return {
    sketchFeatureId: params.sketchFeatureId,
    ...(params.profileIds !== undefined ? { profileIds: [...params.profileIds] } : {}),
    axis,
    angleRad: params.angleRad,
    direction: params.direction,
    operation: params.operation,
    ...(targetFeatureIds !== undefined ? { targetFeatureIds } : {}),
  };
}

export function normalizeFilletParams(params: FilletFeatureParams): FilletFeatureParams {
  if (params.targetFeatureId.trim().length === 0) {
    throw new RangeError('Fillet requires a non-empty targetFeatureId');
  }
  if (params.edges.length === 0) {
    throw new RangeError('Fillet requires at least one target edge selector');
  }
  const edges = params.edges.map(cloneTopoEdgeSelector);
  const radius = cloneFilletRadius('Fillet radius', params.radius);
  let perEdgeRadii: readonly FilletRadiusSpec[] | undefined;
  if (params.perEdgeRadii !== undefined) {
    if (params.perEdgeRadii.length !== edges.length) {
      throw new RangeError(
        `Fillet perEdgeRadii length (${String(params.perEdgeRadii.length)}) must match edges length (${String(edges.length)})`,
      );
    }
    perEdgeRadii = params.perEdgeRadii.map((r, idx) =>
      cloneFilletRadius(`Fillet perEdgeRadii[${String(idx)}]`, r),
    );
  }
  return {
    targetFeatureId: params.targetFeatureId,
    edges,
    radius,
    ...(perEdgeRadii !== undefined ? { perEdgeRadii } : {}),
  };
}

export function normalizeChamferParams(params: ChamferFeatureParams): ChamferFeatureParams {
  if (params.targetFeatureId.trim().length === 0) {
    throw new RangeError('Chamfer requires a non-empty targetFeatureId');
  }
  if (params.edges.length === 0) {
    throw new RangeError('Chamfer requires at least one target edge selector');
  }
  const edges = params.edges.map(cloneTopoEdgeSelector);
  let mode: ChamferMode;
  switch (params.mode.kind) {
    case 'symmetric':
      if (!Number.isFinite(params.mode.distance) || params.mode.distance <= 0) {
        throw new RangeError(
          `Chamfer distance must be a positive finite number, received ${String(params.mode.distance)}`,
        );
      }
      mode = { kind: 'symmetric', distance: params.mode.distance };
      break;
    case 'twoDistance':
      if (
        !Number.isFinite(params.mode.distance1) ||
        params.mode.distance1 <= 0 ||
        !Number.isFinite(params.mode.distance2) ||
        params.mode.distance2 <= 0
      ) {
        throw new RangeError('Chamfer twoDistance values must be positive finite numbers');
      }
      mode = {
        kind: 'twoDistance',
        distance1: params.mode.distance1,
        distance2: params.mode.distance2,
        ...(params.mode.referenceFace !== undefined
          ? { referenceFace: cloneTopoFaceSelector(params.mode.referenceFace) }
          : {}),
      };
      break;
    case 'distanceAngle':
      if (!Number.isFinite(params.mode.distance) || params.mode.distance <= 0) {
        throw new RangeError(
          `Chamfer distance must be a positive finite number, received ${String(params.mode.distance)}`,
        );
      }
      if (
        !Number.isFinite(params.mode.angleRad) ||
        params.mode.angleRad <= 0 ||
        params.mode.angleRad >= Math.PI / 2
      ) {
        throw new RangeError(
          `Chamfer angleRad must be strictly in (0, π/2), received ${String(params.mode.angleRad)}`,
        );
      }
      mode = {
        kind: 'distanceAngle',
        distance: params.mode.distance,
        angleRad: params.mode.angleRad,
        ...(params.mode.referenceFace !== undefined
          ? { referenceFace: cloneTopoFaceSelector(params.mode.referenceFace) }
          : {}),
      };
      break;
  }

  return {
    targetFeatureId: params.targetFeatureId,
    edges,
    mode,
  };
}

export function normalizeShellParams(params: ShellFeatureParams): ShellFeatureParams {
  if (params.targetFeatureId.trim().length === 0) {
    throw new RangeError('Shell requires a non-empty targetFeatureId');
  }
  if (!Number.isFinite(params.thickness) || params.thickness <= 0) {
    throw new RangeError(
      `Shell thickness must be a positive finite number, received ${String(params.thickness)}`,
    );
  }
  const facesToRemove = params.facesToRemove.map(cloneTopoFaceSelector);
  return {
    targetFeatureId: params.targetFeatureId,
    facesToRemove,
    thickness: params.thickness,
    direction: params.direction,
    ...(params.joinType !== undefined ? { joinType: params.joinType } : {}),
  };
}

export function normalizeBooleanParams(params: BooleanFeatureParams): BooleanFeatureParams {
  if (params.baseFeatureId.trim().length === 0) {
    throw new RangeError('Boolean feature requires a non-empty baseFeatureId');
  }
  if (params.toolFeatureIds.length === 0) {
    throw new RangeError('Boolean feature requires at least one toolFeatureId');
  }
  for (const tid of params.toolFeatureIds) {
    if (tid.trim().length === 0) {
      throw new RangeError('Boolean toolFeatureIds must not contain empty feature ids');
    }
  }
  return {
    operation: params.operation,
    baseFeatureId: params.baseFeatureId,
    toolFeatureIds: [...params.toolFeatureIds],
    ...(params.keepTools !== undefined ? { keepTools: params.keepTools } : {}),
  };
}

export function cloneFeatureNode(node: FeatureNode): FeatureNode {
  switch (node.kind) {
    case 'box':
      return {
        id: node.id,
        name: node.name,
        kind: 'box',
        params: {
          width: node.params.width,
          depth: node.params.depth,
          height: node.params.height,
          origin: cloneVec3(node.params.origin),
        },
        visible: node.visible,
      };
    case 'cylinder':
      return {
        id: node.id,
        name: node.name,
        kind: 'cylinder',
        params: {
          radius: node.params.radius,
          height: node.params.height,
          origin: cloneVec3(node.params.origin),
        },
        visible: node.visible,
      };
    case 'sphere':
      return {
        id: node.id,
        name: node.name,
        kind: 'sphere',
        params: {
          radius: node.params.radius,
          origin: cloneVec3(node.params.origin),
        },
        visible: node.visible,
      };
    case 'sketch':
      return {
        id: node.id,
        name: node.name,
        kind: 'sketch',
        params: normalizeSketchParams(node.params),
        visible: node.visible,
      };
    case 'extrude':
      return {
        id: node.id,
        name: node.name,
        kind: 'extrude',
        params: normalizeExtrudeParams(node.params),
        visible: node.visible,
      };
    case 'revolve':
      return {
        id: node.id,
        name: node.name,
        kind: 'revolve',
        params: normalizeRevolveParams(node.params),
        visible: node.visible,
      };
    case 'fillet':
      return {
        id: node.id,
        name: node.name,
        kind: 'fillet',
        params: normalizeFilletParams(node.params),
        visible: node.visible,
      };
    case 'chamfer':
      return {
        id: node.id,
        name: node.name,
        kind: 'chamfer',
        params: normalizeChamferParams(node.params),
        visible: node.visible,
      };
    case 'shell':
      return {
        id: node.id,
        name: node.name,
        kind: 'shell',
        params: normalizeShellParams(node.params),
        visible: node.visible,
      };
    case 'boolean':
      return {
        id: node.id,
        name: node.name,
        kind: 'boolean',
        params: normalizeBooleanParams(node.params),
        visible: node.visible,
      };
  }
}

export function cloneDocumentState(state: DocumentState): DocumentState {
  return {
    name: state.name,
    precisionProfile: state.precisionProfile,
    features: state.features.map(cloneFeatureNode),
    nextFeatureSequence: state.nextFeatureSequence,
    nextKindSequence: {
      box: state.nextKindSequence.box,
      cylinder: state.nextKindSequence.cylinder,
      sphere: state.nextKindSequence.sphere,
      sketch: state.nextKindSequence.sketch,
      extrude: state.nextKindSequence.extrude,
      revolve: state.nextKindSequence.revolve,
      fillet: state.nextKindSequence.fillet,
      chamfer: state.nextKindSequence.chamfer,
      shell: state.nextKindSequence.shell,
      boolean: state.nextKindSequence.boolean,
    },
  };
}

export function defaultFeatureName(kind: FeatureKind, index: number): string {
  switch (kind) {
    case 'box':
      return `Box ${String(index)}`;
    case 'cylinder':
      return `Cylinder ${String(index)}`;
    case 'sphere':
      return `Sphere ${String(index)}`;
    case 'sketch':
      return `Sketch ${String(index)}`;
    case 'extrude':
      return `Extrude ${String(index)}`;
    case 'revolve':
      return `Revolve ${String(index)}`;
    case 'fillet':
      return `Fillet ${String(index)}`;
    case 'chamfer':
      return `Chamfer ${String(index)}`;
    case 'shell':
      return `Shell ${String(index)}`;
    case 'boolean':
      return `Boolean ${String(index)}`;
  }
}

export function getFeatureSignature(node: FeatureNode): string {
  switch (node.kind) {
    case 'box':
      return `box:${String(node.params.width)}:${String(node.params.depth)}:${String(node.params.height)}:${String(node.params.origin[0])}:${String(node.params.origin[1])}:${String(node.params.origin[2])}`;
    case 'cylinder':
      return `cylinder:${String(node.params.radius)}:${String(node.params.height)}:${String(node.params.origin[0])}:${String(node.params.origin[1])}:${String(node.params.origin[2])}`;
    case 'sphere':
      return `sphere:${String(node.params.radius)}:${String(node.params.origin[0])}:${String(node.params.origin[1])}:${String(node.params.origin[2])}`;
    case 'sketch':
      return `sketch:${JSON.stringify(node.params)}`;
    case 'extrude':
      return `extrude:${JSON.stringify(node.params)}`;
    case 'revolve':
      return `revolve:${JSON.stringify(node.params)}`;
    case 'fillet':
      return `fillet:${JSON.stringify(node.params)}`;
    case 'chamfer':
      return `chamfer:${JSON.stringify(node.params)}`;
    case 'shell':
      return `shell:${JSON.stringify(node.params)}`;
    case 'boolean':
      return `boolean:${JSON.stringify(node.params)}`;
  }
}

export function cloneBoundingBox(bbox: BoundingBox): BoundingBox {
  return {
    min: [bbox.min[0], bbox.min[1], bbox.min[2]],
    max: [bbox.max[0], bbox.max[1], bbox.max[2]],
  };
}

export function mergeBoundingBoxes(boxes: readonly BoundingBox[]): BoundingBox | null {
  const first = boxes[0];
  if (first === undefined) {
    return null;
  }
  let minX = first.min[0];
  let minY = first.min[1];
  let minZ = first.min[2];
  let maxX = first.max[0];
  let maxY = first.max[1];
  let maxZ = first.max[2];

  for (let i = 1; i < boxes.length; i++) {
    const box = boxes[i]!;
    if (box.min[0] < minX) minX = box.min[0];
    if (box.min[1] < minY) minY = box.min[1];
    if (box.min[2] < minZ) minZ = box.min[2];
    if (box.max[0] > maxX) maxX = box.max[0];
    if (box.max[1] > maxY) maxY = box.max[1];
    if (box.max[2] > maxZ) maxZ = box.max[2];
  }

  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
  };
}
