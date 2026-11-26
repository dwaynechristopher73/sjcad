import {
  validateBoxParams,
  validateCylinderParams,
  validateSphereParams,
  validateVec3,
  type BoundingBox,
  type BoxParams,
  type CylinderParams,
  type FilletRadiusSpec,
  type PatternMode,
  type ShellDirection,
  type ShellJoinType,
  type SphereParams,
  type StandaloneBooleanOp,
  type StepExportOptions,
  type SweepLawSpec,
  type SweepModeKind,
  type SweepTransitionKind,
  type TessellatedMesh,
  type Vec3,
} from '../port/brep-kernel.js';
import type {
  DatumAxisDefinition,
  DatumAxisFrame,
  DatumPlaneDefinition,
} from '../datum/datum-geometry.js';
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
import {
  normalizeFeatureParameterBinding,
  normalizeUserParameterSpec,
  type FeatureParameterBinding,
  type UserParameterSpec,
} from '../parameters/index.js';

/** Current canonical DocumentState serialization schema version. */
export const CURRENT_DOCUMENT_SCHEMA_VERSION = 1;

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
  | 'boolean'
  | 'datumPlane'
  | 'datumAxis'
  | 'mirror'
  | 'linearPattern'
  | 'circularPattern'
  | 'loft'
  | 'sweep';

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
    }
  | {
      readonly kind: 'datumAxis';
      readonly datumFeatureId: FeatureId;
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

/** Parameters for a zero-handle analytical Datum Plane feature. */
export interface DatumPlaneFeatureParams {
  readonly definition: DatumPlaneDefinition;
}

/** Parameters for a zero-handle analytical Datum Axis feature. */
export interface DatumAxisFeatureParams {
  readonly definition: DatumAxisDefinition;
}

/** Parameters for a Mirror feature across a planar reference. */
export interface MirrorFeatureParams {
  readonly targetFeatureId: FeatureId;
  readonly plane: SketchPlaneRef;
  readonly keepOriginal?: boolean | undefined;
  readonly operation?: 'new' | 'join' | undefined;
}

/** Parameters for a 1D or 2D Linear Pattern feature. */
export interface LinearPatternFeatureParams {
  readonly targetFeatureId: FeatureId;
  readonly direction1: Vec3;
  readonly spacing1: number;
  readonly count1: number;
  readonly direction2?: Vec3 | undefined;
  readonly spacing2?: number | undefined;
  readonly count2?: number | undefined;
  readonly mode: PatternMode;
  readonly includeSeed?: boolean | undefined;
}

/** Unambiguous angular spacing contract for Circular Patterns (locked against M3.1 Test #1). */
export type CircularPatternSpacing =
  | { readonly kind: 'equalFullCircle' }
  | { readonly kind: 'totalSpan'; readonly totalAngleRad: number }
  | { readonly kind: 'stepAngle'; readonly stepAngleRad: number };

/** Axis reference for Circular Patterns. */
export type PatternAxisRef =
  | { readonly kind: 'datumAxis'; readonly datumFeatureId: FeatureId }
  | { readonly kind: 'explicit3D'; readonly origin: Vec3; readonly direction: Vec3 };

/** Parameters for a Circular Pattern feature around a Datum Axis or explicit 3D axis. */
export interface CircularPatternFeatureParams {
  readonly targetFeatureId: FeatureId;
  readonly axis: PatternAxisRef;
  readonly count: number;
  readonly spacing: CircularPatternSpacing;
  readonly mode: PatternMode;
  readonly includeSeed?: boolean | undefined;
}

/** Section profile reference for multi-section Loft features. */
export interface LoftSectionRef {
  readonly sketchFeatureId: FeatureId;
  readonly profileId?: SketchProfileId | undefined;
}

/** Parameters for a multi-section Loft feature. */
export interface LoftFeatureParams {
  readonly sections: readonly LoftSectionRef[];
  readonly isSolid?: boolean | undefined;
  readonly ruled?: boolean | undefined;
  readonly startVertex?: Vec3 | undefined;
  readonly endVertex?: Vec3 | undefined;
  readonly operation?: BooleanOperationKind | undefined;
  readonly targetFeatureIds?: readonly FeatureId[] | undefined;
}

/** Spine path reference for Sweep features. */
export type SweepSpineRef =
  | {
      readonly kind: 'sketchEntities';
      readonly sketchFeatureId: FeatureId;
      readonly entityIds?: readonly SketchEntityId[] | undefined;
    }
  | {
      readonly kind: 'solidEdges';
      readonly sourceFeatureId: FeatureId;
      readonly edges: readonly TopoEdgeSelector[];
    };

/** Parameters for a path Sweep feature. */
export interface SweepFeatureParams {
  readonly profileSketchFeatureId: FeatureId;
  readonly profileId?: SketchProfileId | undefined;
  readonly spine: SweepSpineRef;
  readonly mode?: SweepModeKind | undefined;
  readonly up?: Vec3 | undefined;
  readonly transitionMode?: SweepTransitionKind | undefined;
  readonly withContact?: boolean | undefined;
  readonly withCorrection?: boolean | undefined;
  readonly law?: SweepLawSpec | undefined;
  readonly operation?: BooleanOperationKind | undefined;
  readonly targetFeatureIds?: readonly FeatureId[] | undefined;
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
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'cylinder';
      readonly params: NormalizedCylinderParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'sphere';
      readonly params: NormalizedSphereParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'sketch';
      readonly params: SketchFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'extrude';
      readonly params: ExtrudeFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'revolve';
      readonly params: RevolveFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'fillet';
      readonly params: FilletFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'chamfer';
      readonly params: ChamferFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'shell';
      readonly params: ShellFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'boolean';
      readonly params: BooleanFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'datumPlane';
      readonly params: DatumPlaneFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'datumAxis';
      readonly params: DatumAxisFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'mirror';
      readonly params: MirrorFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'linearPattern';
      readonly params: LinearPatternFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'circularPattern';
      readonly params: CircularPatternFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'loft';
      readonly params: LoftFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'sweep';
      readonly params: SweepFeatureParams;
      readonly visible: boolean;
      readonly suppressed?: boolean | undefined;
    };

/** Input payload for adding a new parametric feature. */
export type FeatureInput =
  | {
      readonly kind: 'box';
      readonly name?: string | undefined;
      readonly params: BoxParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'cylinder';
      readonly name?: string | undefined;
      readonly params: CylinderParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'sphere';
      readonly name?: string | undefined;
      readonly params: SphereParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'sketch';
      readonly name?: string | undefined;
      readonly params: SketchFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'extrude';
      readonly name?: string | undefined;
      readonly params: ExtrudeFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'revolve';
      readonly name?: string | undefined;
      readonly params: RevolveFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'fillet';
      readonly name?: string | undefined;
      readonly params: FilletFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'chamfer';
      readonly name?: string | undefined;
      readonly params: ChamferFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'shell';
      readonly name?: string | undefined;
      readonly params: ShellFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'boolean';
      readonly name?: string | undefined;
      readonly params: BooleanFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'datumPlane';
      readonly name?: string | undefined;
      readonly params: DatumPlaneFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'datumAxis';
      readonly name?: string | undefined;
      readonly params: DatumAxisFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'mirror';
      readonly name?: string | undefined;
      readonly params: MirrorFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'linearPattern';
      readonly name?: string | undefined;
      readonly params: LinearPatternFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'circularPattern';
      readonly name?: string | undefined;
      readonly params: CircularPatternFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'loft';
      readonly name?: string | undefined;
      readonly params: LoftFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly kind: 'sweep';
      readonly name?: string | undefined;
      readonly params: SweepFeatureParams;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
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
    }
  | {
      readonly kind: 'datumPlane';
      readonly name?: string | undefined;
      readonly params: DatumPlaneFeatureParams;
    }
  | {
      readonly kind: 'datumAxis';
      readonly name?: string | undefined;
      readonly params: DatumAxisFeatureParams;
    }
  | {
      readonly kind: 'mirror';
      readonly name?: string | undefined;
      readonly params: MirrorFeatureParams;
    }
  | {
      readonly kind: 'linearPattern';
      readonly name?: string | undefined;
      readonly params: LinearPatternFeatureParams;
    }
  | {
      readonly kind: 'circularPattern';
      readonly name?: string | undefined;
      readonly params: CircularPatternFeatureParams;
    }
  | {
      readonly kind: 'loft';
      readonly name?: string | undefined;
      readonly params: LoftFeatureParams;
    }
  | {
      readonly kind: 'sweep';
      readonly name?: string | undefined;
      readonly params: SweepFeatureParams;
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
  readonly datumPlane: number;
  readonly datumAxis: number;
  readonly mirror: number;
  readonly linearPattern: number;
  readonly circularPattern: number;
  readonly loft: number;
  readonly sweep: number;
}

/** Immutable serializable document state for the parametric feature tree. */
export interface DocumentState {
  readonly schemaVersion: number;
  readonly name: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly features: readonly FeatureNode[];
  readonly rollbackFeatureId: FeatureId | null;
  readonly nextFeatureSequence: number;
  readonly nextKindSequence: KindSequenceCounters;
  /** Optional user-defined parameter & equation table (M3.4b, backward-compatible with v0/v1). */
  readonly parameters?: readonly UserParameterSpec[] | undefined;
  /** Optional expression bindings mapping parameter expressions onto numeric feature fields. */
  readonly parameterBindings?: readonly FeatureParameterBinding[] | undefined;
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
      readonly type: 'SET_FEATURE_SUPPRESSED';
      readonly featureId: FeatureId;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly type: 'SET_ROLLBACK';
      readonly featureId: FeatureId | null;
    }
  | {
      readonly type: 'SET_PRECISION_PROFILE';
      readonly profile: PrecisionProfileId;
    }
  | {
      readonly type: 'SET_PARAMETER';
      readonly parameter: UserParameterSpec;
    }
  | {
      readonly type: 'DELETE_PARAMETER';
      readonly name: string;
      /** When true, automatically unbinds active feature parameterBindings referencing `name`. */
      readonly unbindReferences?: boolean | undefined;
    }
  | {
      readonly type: 'SET_FEATURE_PARAMETER_BINDING';
      readonly binding: FeatureParameterBinding;
    }
  | {
      readonly type: 'CLEAR_FEATURE_PARAMETER_BINDING';
      readonly featureId: FeatureId;
      readonly targetPath: string;
    }
  | {
      readonly type: 'REORDER_FEATURE';
      readonly featureId: FeatureId;
      readonly targetIndex: number;
    };

/** Evaluated B-Rep / sketch metrics and optional tessellation for a single feature node. */
export type EvaluatedFeature =
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'box';
      readonly params: NormalizedBoxParams;
      readonly visible: boolean;
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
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
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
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
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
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
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly frame: SketchPlaneFrame | null;
      readonly solveResult: SketchSolveResult | null;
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
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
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
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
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
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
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
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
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
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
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
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'datumPlane';
      readonly params: DatumPlaneFeatureParams;
      readonly visible: boolean;
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly frame: SketchPlaneFrame | null;
      readonly volume: 0;
      readonly boundingBox: null;
      readonly mesh: null;
      readonly vertexCount: 0;
      readonly triangleCount: 0;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'datumAxis';
      readonly params: DatumAxisFeatureParams;
      readonly visible: boolean;
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly axis: DatumAxisFrame | null;
      readonly volume: 0;
      readonly boundingBox: null;
      readonly mesh: null;
      readonly vertexCount: 0;
      readonly triangleCount: 0;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'mirror';
      readonly params: MirrorFeatureParams;
      readonly visible: boolean;
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'linearPattern';
      readonly params: LinearPatternFeatureParams;
      readonly visible: boolean;
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'circularPattern';
      readonly params: CircularPatternFeatureParams;
      readonly visible: boolean;
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'loft';
      readonly params: LoftFeatureParams;
      readonly visible: boolean;
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
      readonly mesh: TessellatedMesh | null;
      readonly vertexCount: number;
      readonly triangleCount: number;
    }
  | {
      readonly id: FeatureId;
      readonly name: string;
      readonly kind: 'sweep';
      readonly params: SweepFeatureParams;
      readonly visible: boolean;
      readonly suppressed: boolean;
      readonly suppressedByDependency: boolean;
      readonly rolledBack: boolean;
      readonly volume: number;
      readonly boundingBox: BoundingBox | null;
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
  if (plane.kind === 'datumPlane') {
    if (plane.datumFeatureId.trim().length === 0) {
      throw new RangeError('Datum plane reference requires a non-empty datumFeatureId');
    }
    return {
      kind: 'datumPlane',
      datumFeatureId: plane.datumFeatureId,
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
  if (axis.kind === 'datumAxis') {
    if (axis.datumFeatureId.trim().length === 0) {
      throw new RangeError('Revolve datumAxis requires a non-empty datumFeatureId');
    }
    return { kind: 'datumAxis', datumFeatureId: axis.datumFeatureId };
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

function assertNonZeroVec3(label: string, v: Vec3): Vec3 {
  validateVec3(label, v);
  if (Math.hypot(v[0], v[1], v[2]) <= 1e-12) {
    throw new RangeError(`${label} must have non-zero length`);
  }
  return cloneVec3(v);
}

export function normalizeDatumPlaneParams(
  params: DatumPlaneFeatureParams,
): DatumPlaneFeatureParams {
  const def = params.definition;
  switch (def.kind) {
    case 'offsetFromPlane': {
      if (!Number.isFinite(def.offset)) {
        throw new RangeError(
          `DatumPlane offset must be a finite number, received ${String(def.offset)}`,
        );
      }
      return {
        definition: {
          kind: 'offsetFromPlane',
          basePlane: clonePlaneRef(def.basePlane),
          offset: def.offset,
          ...(def.flipNormal !== undefined ? { flipNormal: def.flipNormal } : {}),
        },
      };
    }
    case 'throughThreePoints': {
      validateVec3('datumPlane.p1', def.p1);
      validateVec3('datumPlane.p2', def.p2);
      validateVec3('datumPlane.p3', def.p3);
      return {
        definition: {
          kind: 'throughThreePoints',
          p1: cloneVec3(def.p1),
          p2: cloneVec3(def.p2),
          p3: cloneVec3(def.p3),
        },
      };
    }
    case 'normalToEdgeAtParam': {
      if (def.sourceFeatureId.trim().length === 0) {
        throw new RangeError('DatumPlane normalToEdgeAtParam requires a non-empty sourceFeatureId');
      }
      if (
        !Number.isFinite(def.normalizedParam) ||
        def.normalizedParam < 0 ||
        def.normalizedParam > 1
      ) {
        throw new RangeError(
          `DatumPlane normalizedParam must lie in [0, 1], received ${String(def.normalizedParam)}`,
        );
      }
      return {
        definition: {
          kind: 'normalToEdgeAtParam',
          sourceFeatureId: def.sourceFeatureId,
          edge: cloneTopoEdgeSelector(def.edge),
          normalizedParam: def.normalizedParam,
        },
      };
    }
    case 'midPlane': {
      return {
        definition: {
          kind: 'midPlane',
          planeA: clonePlaneRef(def.planeA),
          planeB: clonePlaneRef(def.planeB),
        },
      };
    }
  }
}

export function normalizeDatumAxisParams(
  params: DatumAxisFeatureParams,
): DatumAxisFeatureParams {
  const def = params.definition;
  switch (def.kind) {
    case 'twoPoints': {
      validateVec3('datumAxis.start', def.start);
      validateVec3('datumAxis.end', def.end);
      if (
        Math.hypot(
          def.end[0] - def.start[0],
          def.end[1] - def.start[1],
          def.end[2] - def.start[2],
        ) <= 1e-12
      ) {
        throw new RangeError('DatumAxis twoPoints requires two distinct points');
      }
      return {
        definition: {
          kind: 'twoPoints',
          start: cloneVec3(def.start),
          end: cloneVec3(def.end),
        },
      };
    }
    case 'cylinderFaceAxis': {
      if (def.sourceFeatureId.trim().length === 0) {
        throw new RangeError('DatumAxis cylinderFaceAxis requires a non-empty sourceFeatureId');
      }
      return {
        definition: {
          kind: 'cylinderFaceAxis',
          sourceFeatureId: def.sourceFeatureId,
          face: cloneTopoFaceSelector(def.face),
        },
      };
    }
    case 'planeIntersection': {
      return {
        definition: {
          kind: 'planeIntersection',
          planeA: clonePlaneRef(def.planeA),
          planeB: clonePlaneRef(def.planeB),
        },
      };
    }
  }
}

export function normalizeMirrorParams(params: MirrorFeatureParams): MirrorFeatureParams {
  if (params.targetFeatureId.trim().length === 0) {
    throw new RangeError('Mirror requires a non-empty targetFeatureId');
  }
  return {
    targetFeatureId: params.targetFeatureId,
    plane: clonePlaneRef(params.plane),
    ...(params.keepOriginal !== undefined ? { keepOriginal: params.keepOriginal } : {}),
    ...(params.operation !== undefined ? { operation: params.operation } : {}),
  };
}

export function normalizeLinearPatternParams(
  params: LinearPatternFeatureParams,
): LinearPatternFeatureParams {
  if (params.targetFeatureId.trim().length === 0) {
    throw new RangeError('LinearPattern requires a non-empty targetFeatureId');
  }
  const direction1 = assertNonZeroVec3('linearPattern.direction1', params.direction1);
  if (!Number.isFinite(params.spacing1) || params.spacing1 <= 0) {
    throw new RangeError(
      `LinearPattern spacing1 must be a positive finite number, received ${String(params.spacing1)}`,
    );
  }
  if (!Number.isInteger(params.count1) || params.count1 < 1) {
    throw new RangeError(
      `LinearPattern count1 must be an integer >= 1, received ${String(params.count1)}`,
    );
  }

  const count2 = params.count2 ?? 1;
  if (!Number.isInteger(count2) || count2 < 1) {
    throw new RangeError(
      `LinearPattern count2 must be an integer >= 1, received ${String(params.count2)}`,
    );
  }
  const totalInstances = params.count1 * count2;
  if (totalInstances < 2 || totalInstances > 200) {
    throw new RangeError(
      `LinearPattern total instance count (count1 * count2) must be in [2, 200], received ${String(totalInstances)}`,
    );
  }

  let direction2: Vec3 | undefined;
  let spacing2: number | undefined;
  if (count2 > 1 || params.direction2 !== undefined || params.spacing2 !== undefined) {
    if (count2 > 1) {
      if (params.direction2 === undefined) {
        throw new RangeError('LinearPattern requires direction2 when count2 > 1');
      }
      direction2 = assertNonZeroVec3('linearPattern.direction2', params.direction2);
      if (params.spacing2 === undefined || !Number.isFinite(params.spacing2) || params.spacing2 <= 0) {
        throw new RangeError(
          `LinearPattern spacing2 must be a positive finite number when count2 > 1, received ${String(params.spacing2)}`,
        );
      }
      spacing2 = params.spacing2;
    } else {
      if (params.direction2 !== undefined) {
        direction2 = assertNonZeroVec3('linearPattern.direction2', params.direction2);
      }
      if (params.spacing2 !== undefined) {
        if (!Number.isFinite(params.spacing2) || params.spacing2 <= 0) {
          throw new RangeError(
            `LinearPattern spacing2 must be a positive finite number, received ${String(params.spacing2)}`,
          );
        }
        spacing2 = params.spacing2;
      }
    }
  }

  return {
    targetFeatureId: params.targetFeatureId,
    direction1,
    spacing1: params.spacing1,
    count1: params.count1,
    ...(direction2 !== undefined ? { direction2 } : {}),
    ...(spacing2 !== undefined ? { spacing2 } : {}),
    ...(params.count2 !== undefined ? { count2: params.count2 } : {}),
    mode: params.mode,
    ...(params.includeSeed !== undefined ? { includeSeed: params.includeSeed } : {}),
  };
}

function clonePatternAxisRef(axis: PatternAxisRef): PatternAxisRef {
  if (axis.kind === 'datumAxis') {
    if (axis.datumFeatureId.trim().length === 0) {
      throw new RangeError('CircularPattern datumAxis requires a non-empty datumFeatureId');
    }
    return { kind: 'datumAxis', datumFeatureId: axis.datumFeatureId };
  }
  validateVec3('circularPattern.axis.origin', axis.origin);
  return {
    kind: 'explicit3D',
    origin: cloneVec3(axis.origin),
    direction: assertNonZeroVec3('circularPattern.axis.direction', axis.direction),
  };
}

function cloneCircularSpacing(spacing: CircularPatternSpacing): CircularPatternSpacing {
  switch (spacing.kind) {
    case 'equalFullCircle':
      return { kind: 'equalFullCircle' };
    case 'totalSpan':
      if (!Number.isFinite(spacing.totalAngleRad) || Math.abs(spacing.totalAngleRad) <= 1e-12) {
        throw new RangeError(
          `CircularPattern totalAngleRad must be a non-zero finite number, received ${String(spacing.totalAngleRad)}`,
        );
      }
      return { kind: 'totalSpan', totalAngleRad: spacing.totalAngleRad };
    case 'stepAngle':
      if (!Number.isFinite(spacing.stepAngleRad) || Math.abs(spacing.stepAngleRad) <= 1e-12) {
        throw new RangeError(
          `CircularPattern stepAngleRad must be a non-zero finite number, received ${String(spacing.stepAngleRad)}`,
        );
      }
      return { kind: 'stepAngle', stepAngleRad: spacing.stepAngleRad };
  }
}

export function normalizeCircularPatternParams(
  params: CircularPatternFeatureParams,
): CircularPatternFeatureParams {
  if (params.targetFeatureId.trim().length === 0) {
    throw new RangeError('CircularPattern requires a non-empty targetFeatureId');
  }
  if (!Number.isInteger(params.count) || params.count < 2 || params.count > 200) {
    throw new RangeError(
      `CircularPattern count must be an integer in [2, 200], received ${String(params.count)}`,
    );
  }
  return {
    targetFeatureId: params.targetFeatureId,
    axis: clonePatternAxisRef(params.axis),
    count: params.count,
    spacing: cloneCircularSpacing(params.spacing),
    mode: params.mode,
    ...(params.includeSeed !== undefined ? { includeSeed: params.includeSeed } : {}),
  };
}

export function normalizeLoftParams(params: LoftFeatureParams): LoftFeatureParams {
  const hasApex = params.startVertex !== undefined || params.endVertex !== undefined;
  const minSections = hasApex ? 1 : 2;
  if (params.sections.length < minSections) {
    throw new RangeError(
      hasApex
        ? 'Loft requires at least 1 section when startVertex or endVertex is specified'
        : 'Loft requires at least 2 sections',
    );
  }
  const sections: LoftSectionRef[] = params.sections.map((sec, idx) => {
    if (sec.sketchFeatureId.trim().length === 0) {
      throw new RangeError(`Loft sections[${String(idx)}] requires a non-empty sketchFeatureId`);
    }
    return {
      sketchFeatureId: sec.sketchFeatureId,
      ...(sec.profileId !== undefined ? { profileId: sec.profileId } : {}),
    };
  });

  if (params.startVertex !== undefined) {
    validateVec3('loft.startVertex', params.startVertex);
  }
  if (params.endVertex !== undefined) {
    validateVec3('loft.endVertex', params.endVertex);
  }

  const operation = params.operation ?? 'new';
  const targetFeatureIds =
    params.targetFeatureIds !== undefined ? [...params.targetFeatureIds] : undefined;
  if (operation !== 'new' && (targetFeatureIds === undefined || targetFeatureIds.length === 0)) {
    throw new RangeError(
      `Loft boolean operation "${operation}" requires at least one targetFeatureId`,
    );
  }

  return {
    sections,
    ...(params.isSolid !== undefined ? { isSolid: params.isSolid } : {}),
    ...(params.ruled !== undefined ? { ruled: params.ruled } : {}),
    ...(params.startVertex !== undefined ? { startVertex: cloneVec3(params.startVertex) } : {}),
    ...(params.endVertex !== undefined ? { endVertex: cloneVec3(params.endVertex) } : {}),
    ...(params.operation !== undefined ? { operation: params.operation } : {}),
    ...(targetFeatureIds !== undefined ? { targetFeatureIds } : {}),
  };
}

function cloneSweepSpineRef(spine: SweepSpineRef): SweepSpineRef {
  if (spine.kind === 'sketchEntities') {
    if (spine.sketchFeatureId.trim().length === 0) {
      throw new RangeError('Sweep sketchEntities spine requires a non-empty sketchFeatureId');
    }
    return {
      kind: 'sketchEntities',
      sketchFeatureId: spine.sketchFeatureId,
      ...(spine.entityIds !== undefined ? { entityIds: [...spine.entityIds] } : {}),
    };
  }
  if (spine.sourceFeatureId.trim().length === 0) {
    throw new RangeError('Sweep solidEdges spine requires a non-empty sourceFeatureId');
  }
  if (spine.edges.length === 0) {
    throw new RangeError('Sweep solidEdges spine requires at least one edge selector');
  }
  return {
    kind: 'solidEdges',
    sourceFeatureId: spine.sourceFeatureId,
    edges: spine.edges.map(cloneTopoEdgeSelector),
  };
}

function cloneSweepLaw(law: SweepLawSpec): SweepLawSpec {
  if (law.kind === 'none') {
    return { kind: 'none' };
  }
  if (!Number.isFinite(law.endFactor) || law.endFactor <= 0) {
    throw new RangeError(
      `Sweep law endFactor must be a positive finite number, received ${String(law.endFactor)}`,
    );
  }
  return { kind: law.kind, endFactor: law.endFactor };
}

export function normalizeSweepParams(params: SweepFeatureParams): SweepFeatureParams {
  if (params.profileSketchFeatureId.trim().length === 0) {
    throw new RangeError('Sweep requires a non-empty profileSketchFeatureId');
  }
  const spine = cloneSweepSpineRef(params.spine);
  const up = params.up !== undefined ? assertNonZeroVec3('sweep.up', params.up) : undefined;
  const law = params.law !== undefined ? cloneSweepLaw(params.law) : undefined;
  const operation = params.operation ?? 'new';
  const targetFeatureIds =
    params.targetFeatureIds !== undefined ? [...params.targetFeatureIds] : undefined;
  if (operation !== 'new' && (targetFeatureIds === undefined || targetFeatureIds.length === 0)) {
    throw new RangeError(
      `Sweep boolean operation "${operation}" requires at least one targetFeatureId`,
    );
  }

  return {
    profileSketchFeatureId: params.profileSketchFeatureId,
    ...(params.profileId !== undefined ? { profileId: params.profileId } : {}),
    spine,
    ...(params.mode !== undefined ? { mode: params.mode } : {}),
    ...(up !== undefined ? { up } : {}),
    ...(params.transitionMode !== undefined ? { transitionMode: params.transitionMode } : {}),
    ...(params.withContact !== undefined ? { withContact: params.withContact } : {}),
    ...(params.withCorrection !== undefined ? { withCorrection: params.withCorrection } : {}),
    ...(law !== undefined ? { law } : {}),
    ...(params.operation !== undefined ? { operation: params.operation } : {}),
    ...(targetFeatureIds !== undefined ? { targetFeatureIds } : {}),
  };
}

export function cloneFeatureNode(node: FeatureNode): FeatureNode {
  const suppressed = node.suppressed === true;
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
        suppressed,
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
        suppressed,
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
        suppressed,
      };
    case 'sketch':
      return {
        id: node.id,
        name: node.name,
        kind: 'sketch',
        params: normalizeSketchParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'extrude':
      return {
        id: node.id,
        name: node.name,
        kind: 'extrude',
        params: normalizeExtrudeParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'revolve':
      return {
        id: node.id,
        name: node.name,
        kind: 'revolve',
        params: normalizeRevolveParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'fillet':
      return {
        id: node.id,
        name: node.name,
        kind: 'fillet',
        params: normalizeFilletParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'chamfer':
      return {
        id: node.id,
        name: node.name,
        kind: 'chamfer',
        params: normalizeChamferParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'shell':
      return {
        id: node.id,
        name: node.name,
        kind: 'shell',
        params: normalizeShellParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'boolean':
      return {
        id: node.id,
        name: node.name,
        kind: 'boolean',
        params: normalizeBooleanParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'datumPlane':
      return {
        id: node.id,
        name: node.name,
        kind: 'datumPlane',
        params: normalizeDatumPlaneParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'datumAxis':
      return {
        id: node.id,
        name: node.name,
        kind: 'datumAxis',
        params: normalizeDatumAxisParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'mirror':
      return {
        id: node.id,
        name: node.name,
        kind: 'mirror',
        params: normalizeMirrorParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'linearPattern':
      return {
        id: node.id,
        name: node.name,
        kind: 'linearPattern',
        params: normalizeLinearPatternParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'circularPattern':
      return {
        id: node.id,
        name: node.name,
        kind: 'circularPattern',
        params: normalizeCircularPatternParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'loft':
      return {
        id: node.id,
        name: node.name,
        kind: 'loft',
        params: normalizeLoftParams(node.params),
        visible: node.visible,
        suppressed,
      };
    case 'sweep':
      return {
        id: node.id,
        name: node.name,
        kind: 'sweep',
        params: normalizeSweepParams(node.params),
        visible: node.visible,
        suppressed,
      };
  }
}

export function cloneDocumentState(state: DocumentState): DocumentState {
  const parameters =
    state.parameters !== undefined && state.parameters.length > 0
      ? state.parameters.map(normalizeUserParameterSpec)
      : undefined;
  const parameterBindings =
    state.parameterBindings !== undefined && state.parameterBindings.length > 0
      ? state.parameterBindings.map(normalizeFeatureParameterBinding)
      : undefined;

  return {
    schemaVersion: state.schemaVersion ?? CURRENT_DOCUMENT_SCHEMA_VERSION,
    name: state.name,
    precisionProfile: state.precisionProfile,
    features: state.features.map(cloneFeatureNode),
    rollbackFeatureId: state.rollbackFeatureId ?? null,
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
      datumPlane: state.nextKindSequence.datumPlane,
      datumAxis: state.nextKindSequence.datumAxis,
      mirror: state.nextKindSequence.mirror,
      linearPattern: state.nextKindSequence.linearPattern,
      circularPattern: state.nextKindSequence.circularPattern,
      loft: state.nextKindSequence.loft,
      sweep: state.nextKindSequence.sweep,
    },
    ...(parameters !== undefined ? { parameters } : {}),
    ...(parameterBindings !== undefined ? { parameterBindings } : {}),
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
    case 'datumPlane':
      return `Datum Plane ${String(index)}`;
    case 'datumAxis':
      return `Datum Axis ${String(index)}`;
    case 'mirror':
      return `Mirror ${String(index)}`;
    case 'linearPattern':
      return `Linear Pattern ${String(index)}`;
    case 'circularPattern':
      return `Circular Pattern ${String(index)}`;
    case 'loft':
      return `Loft ${String(index)}`;
    case 'sweep':
      return `Sweep ${String(index)}`;
  }
}

export function getFeatureSignature(node: FeatureNode): string {
  const suppressedSuffix = node.suppressed === true ? '|sup:1' : '';
  switch (node.kind) {
    case 'box':
      return `box:${String(node.params.width)}:${String(node.params.depth)}:${String(node.params.height)}:${String(node.params.origin[0])}:${String(node.params.origin[1])}:${String(node.params.origin[2])}${suppressedSuffix}`;
    case 'cylinder':
      return `cylinder:${String(node.params.radius)}:${String(node.params.height)}:${String(node.params.origin[0])}:${String(node.params.origin[1])}:${String(node.params.origin[2])}${suppressedSuffix}`;
    case 'sphere':
      return `sphere:${String(node.params.radius)}:${String(node.params.origin[0])}:${String(node.params.origin[1])}:${String(node.params.origin[2])}${suppressedSuffix}`;
    case 'sketch':
      return `sketch:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'extrude':
      return `extrude:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'revolve':
      return `revolve:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'fillet':
      return `fillet:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'chamfer':
      return `chamfer:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'shell':
      return `shell:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'boolean':
      return `boolean:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'datumPlane':
      return `datumPlane:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'datumAxis':
      return `datumAxis:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'mirror':
      return `mirror:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'linearPattern':
      return `linearPattern:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'circularPattern':
      return `circularPattern:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'loft':
      return `loft:${JSON.stringify(node.params)}${suppressedSuffix}`;
    case 'sweep':
      return `sweep:${JSON.stringify(node.params)}${suppressedSuffix}`;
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
