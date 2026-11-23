import {
  validateBoxParams,
  validateCylinderParams,
  validateSphereParams,
  type BoundingBox,
  type BoxParams,
  type CylinderParams,
  type SphereParams,
  type StepExportOptions,
  type TessellatedMesh,
  type Vec3,
} from '../port/brep-kernel.js';
import type { PrecisionProfileId } from '../precision/precision-profile.js';

/** Stable identifier for a feature node in the parametric feature tree. */
export type FeatureId = string;

/** Supported solid primitive kinds in Milestone 1. */
export type PrimitiveKind = 'box' | 'cylinder' | 'sphere';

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
    };

/** Input payload for adding a new primitive feature. */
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
    };

/** Patch payload for updating an existing primitive feature. */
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
    };

/** Per-primitive monotonic naming counters stored inside DocumentState for deterministic undo/redo. */
export interface KindSequenceCounters {
  readonly box: number;
  readonly cylinder: number;
  readonly sphere: number;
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

/** Evaluated B-Rep metrics and optional tessellation for a single feature node. */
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
  /** Export a single specific feature when provided; otherwise exports all visible features. */
  readonly featureId?: FeatureId | undefined;
}

const ZERO_ORIGIN: Vec3 = [0, 0, 0];

function cloneVec3(v: Vec3): Vec3 {
  return [v[0], v[1], v[2]];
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
    },
  };
}

export function defaultFeatureName(kind: PrimitiveKind, index: number): string {
  switch (kind) {
    case 'box':
      return `Box ${String(index)}`;
    case 'cylinder':
      return `Cylinder ${String(index)}`;
    case 'sphere':
      return `Sphere ${String(index)}`;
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
