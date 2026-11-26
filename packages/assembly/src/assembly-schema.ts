import type {
  AffineMatrix3x4,
  BoundingBox,
  InertiaTensor3x3,
  PrecisionProfileId,
  Vec3,
  XcafColor3,
} from '@sjcad/kernel';
import type { SE3Transform } from './se3.js';

/** Unique identifier for a reusable part definition inside an `AssemblyDocument`. */
export type PartDefinitionId = string;

/** Unique identifier for an assembly or subassembly container node inside an `AssemblyDocument`. */
export type AssemblyNodeId = string;

/** Unique identifier for a placed component instance within its parent `AssemblyNode`. */
export type ComponentInstanceId = string;

/** Alias matching R3/ADR 007 terminology for component instance IDs. */
export type InstanceId = ComponentInstanceId;

/** Extrinsic XYZ / intrinsic ZYX Euler angles matching OCCT XCAF `Rz(rz) * Ry(ry) * Rx(rx)`. */
export interface EulerXYZ {
  readonly rx: number;
  readonly ry: number;
  readonly rz: number;
}

/** Physical material specification for mass properties and default XCAF appearance. */
export interface MaterialSpec {
  readonly id: string;
  readonly name: string;
  /** Material density in g/cm^3 (`1 g/cm^3 = 1e-3 g/mm^3`). Must be finite and strictly positive. */
  readonly densityGPerCm3: number;
  /** Optional default sRGB color tuple with components in `[0, 1]`. */
  readonly colorSrgb?: XcafColor3 | undefined;
}

/** Immutable reusable part definition referenced by one or more leaf component instances. */
export interface PartDefinition {
  readonly id: PartDefinitionId;
  readonly name: string;
  readonly partNumber?: string | undefined;
  readonly material: MaterialSpec;
}

/** Target discriminator for a placed component instance. */
export type ComponentTargetKind = 'part' | 'subassembly';

/** Placed occurrence of either a `PartDefinition` or a nested `AssemblyNode` subassembly. */
export interface ComponentInstance {
  readonly id: ComponentInstanceId;
  readonly name: string;
  readonly targetKind: ComponentTargetKind;
  readonly targetId: PartDefinitionId | AssemblyNodeId;
  /** Rigid `SE(3)` pose relative to the parent `AssemblyNode` frame (canonical mm). */
  readonly transform: SE3Transform;
  readonly grounded: boolean;
  readonly suppressed: boolean;
  readonly visible: boolean;
  readonly colorOverrideSrgb?: XcafColor3 | undefined;
}

/** Immutable assembly or subassembly container node in the assembly DAG. */
export interface AssemblyNode {
  readonly id: AssemblyNodeId;
  readonly name: string;
  readonly children: readonly ComponentInstance[];
}

/** Immutable root multi-level assembly DAG document. */
export interface AssemblyDocument {
  readonly id: string;
  readonly name: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly rootAssemblyId: AssemblyNodeId;
  readonly parts: Readonly<Record<PartDefinitionId, PartDefinition>>;
  readonly assemblies: Readonly<Record<AssemblyNodeId, AssemblyNode>>;
}

/** Flattened leaf part occurrence with composed world `SE(3)` pose and 3x4 affine matrix. */
export interface FlattenedPartInstance {
  /** Full ordered component instance ID path from root assembly child down to leaf. */
  readonly instancePath: readonly ComponentInstanceId[];
  /** Deterministic slash-joined path key unique even under diamond-shared subassemblies. */
  readonly pathKey: string;
  readonly leafInstanceId: ComponentInstanceId;
  readonly partDefinitionId: PartDefinitionId;
  readonly name: string;
  readonly worldTransform: SE3Transform;
  readonly worldMatrix3x4: AffineMatrix3x4;
  readonly colorSrgb?: XcafColor3 | undefined;
  readonly grounded: boolean;
  readonly visible: boolean;
  readonly suppressed: boolean;
}

/** Options controlling assembly DAG flattening visibility and suppression filtering. */
export interface FlattenAssemblyOptions {
  /** Include suppressed components and subtrees (default `false`). */
  readonly includeSuppressed?: boolean | undefined;
  /** Include hidden (`visible === false`) components (default `true`). */
  readonly includeHidden?: boolean | undefined;
}

/** Exact physical mass, center of mass, and symmetric 3x3 inertia tensor for a part. */
export interface PartMassProperties {
  readonly partDefinitionId?: PartDefinitionId | undefined;
  readonly volumeMm3: number;
  readonly surfaceAreaMm2: number;
  readonly densityGPerCm3: number;
  readonly massGrams: number;
  /** Center of mass in the part's local coordinate frame (canonical mm). */
  readonly centerOfMassMm: Vec3;
  /** Symmetric 3x3 inertia tensor about `centerOfMassMm` in `g*mm^2` (row-major length 9). */
  readonly inertiaTensorGmm2: InertiaTensor3x3;
}

/** Aggregated physical mass properties for a multi-level assembly via the parallel-axis theorem. */
export interface AssemblyMassProperties {
  readonly volumeMm3: number;
  readonly surfaceAreaMm2: number;
  readonly massGrams: number;
  /** Center of mass in the assembly world coordinate frame (canonical mm). */
  readonly centerOfMassMm: Vec3;
  /** Symmetric 3x3 inertia tensor about world `centerOfMassMm` in `g*mm^2` (row-major length 9). */
  readonly inertiaTensorGmm2: InertiaTensor3x3;
  readonly instanceCount: number;
  readonly uniquePartCount: number;
}

/** Cached per-part geometric metrics needed for deterministic BOM generation. */
export interface PartBomMetrics {
  readonly unitMassGrams: number;
  readonly boundingBoxMm: BoundingBox;
  readonly massProperties?: PartMassProperties | undefined;
}

/** Single aggregated row in a deterministic Bill of Materials (BOM). */
export interface BomRow {
  readonly partDefinitionId: PartDefinitionId;
  readonly name: string;
  readonly partNumber: string;
  readonly materialId: string;
  readonly materialName: string;
  readonly quantity: number;
  readonly unitMassGrams: number;
  readonly totalMassGrams: number;
  readonly boundingBoxMm: BoundingBox;
}

/** Complete deterministic Bill of Materials extracted from an `AssemblyDocument`. */
export interface AssemblyBom {
  readonly assemblyId: string;
  readonly assemblyName: string;
  readonly totalUniqueParts: number;
  readonly totalInstanceCount: number;
  readonly totalMassGrams: number;
  readonly rows: readonly BomRow[];
}

/** Structured error codes emitted by assembly DAG validation, transforms, and rollups. */
export type AssemblyDagErrorCode =
  | 'CYCLE_DETECTED'
  | 'MISSING_REFERENCE'
  | 'INVALID_TRANSFORM'
  | 'INVALID_MATERIAL';

/** Structured error thrown for invalid assembly DAG topology, transforms, or materials. */
export class AssemblyDagError extends RangeError {
  readonly code: AssemblyDagErrorCode;
  readonly details?: Readonly<Record<string, unknown>> | undefined;

  constructor(
    code: AssemblyDagErrorCode,
    message: string,
    details?: Readonly<Record<string, unknown>>,
  ) {
    super(message);
    this.name = 'AssemblyDagError';
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}
