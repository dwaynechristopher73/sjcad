import type {
  AffineMatrix3x4,
  BoundingBox,
  InertiaTensor3x3,
  PrecisionProfileId,
  Vec3,
  XcafColor3,
} from '@sjcad/kernel';
import { createSE3, type SE3Transform } from './se3.js';
import {
  validateAssemblyMateConstraint,
  type AssemblyMateConstraint,
} from './mate-schema.js';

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
  /** Optional 3D mate constraints binding child instances of this assembly node (M5.2). */
  readonly mates?: readonly AssemblyMateConstraint[] | undefined;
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

const SERIALIZED_ORTHONORMAL_TOL = 1e-9;

function normalizeZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

function assertValidSerializedSE3(
  rotation: readonly number[],
  translation: readonly number[],
  label: string,
): SE3Transform {
  if (rotation.length !== 9) {
    throw new AssemblyDagError(
      'INVALID_TRANSFORM',
      `${label}.rotation must have length 9; received ${String(rotation.length)}.`,
    );
  }
  if (translation.length !== 3) {
    throw new AssemblyDagError(
      'INVALID_TRANSFORM',
      `${label}.translation must have length 3; received ${String(translation.length)}.`,
    );
  }
  for (let i = 0; i < 9; i += 1) {
    if (typeof rotation[i] !== 'number' || !Number.isFinite(rotation[i])) {
      throw new AssemblyDagError(
        'INVALID_TRANSFORM',
        `${label}.rotation[${String(i)}] must be a finite number.`,
      );
    }
  }
  for (let i = 0; i < 3; i += 1) {
    if (typeof translation[i] !== 'number' || !Number.isFinite(translation[i])) {
      throw new AssemblyDagError(
        'INVALID_TRANSFORM',
        `${label}.translation[${String(i)}] must be a finite number.`,
      );
    }
  }
  for (let c0 = 0; c0 < 3; c0 += 1) {
    for (let c1 = c0; c1 < 3; c1 += 1) {
      const dot =
        rotation[c0]! * rotation[c1]! +
        rotation[3 + c0]! * rotation[3 + c1]! +
        rotation[6 + c0]! * rotation[6 + c1]!;
      const expected = c0 === c1 ? 1 : 0;
      if (Math.abs(dot - expected) > SERIALIZED_ORTHONORMAL_TOL) {
        throw new AssemblyDagError(
          'INVALID_TRANSFORM',
          `${label}.rotation is not orthonormal: (R^T R)[${String(c0)},${String(c1)}] = ${String(dot)}.`,
        );
      }
    }
  }
  const det =
    rotation[0]! * (rotation[4]! * rotation[8]! - rotation[5]! * rotation[7]!) -
    rotation[1]! * (rotation[3]! * rotation[8]! - rotation[5]! * rotation[6]!) +
    rotation[2]! * (rotation[3]! * rotation[7]! - rotation[4]! * rotation[6]!);
  if (!Number.isFinite(det) || Math.abs(det - 1) > SERIALIZED_ORTHONORMAL_TOL) {
    throw new AssemblyDagError(
      'INVALID_TRANSFORM',
      `${label}.rotation must have det(R) = +1; received ${String(det)}.`,
    );
  }
  return createSE3(rotation, translation);
}

/** Canonical plain-JSON representation of an `SE3Transform` (exact 9-element rotation + 3-element translation). */
export interface SerializedSE3Transform {
  readonly rotation: readonly number[];
  readonly translation: readonly number[];
}

function serializeSE3Transform(t: SE3Transform): SerializedSE3Transform {
  return {
    rotation: Array.from(t.rotation, normalizeZero),
    translation: Array.from(t.translation, normalizeZero),
  };
}

function canonicalizeJsonValue(value: unknown): unknown {
  if (typeof value === 'number') {
    return normalizeZero(value);
  }
  if (value instanceof Float64Array) {
    return Array.from(value, normalizeZero);
  }
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeJsonValue(item));
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sortedKeys = Object.keys(record).sort();
    const out: Record<string, unknown> = {};
    for (const key of sortedKeys) {
      const entry = record[key];
      if (entry !== undefined) {
        out[key] = canonicalizeJsonValue(entry);
      }
    }
    return out;
  }
  return value;
}

function serializeMateConstraint(mate: AssemblyMateConstraint): Record<string, unknown> {
  const raw: Record<string, unknown> = { ...mate };
  if (mate.rigidOffset !== undefined) {
    raw['rigidOffset'] = serializeSE3Transform(mate.rigidOffset);
  }
  return canonicalizeJsonValue(raw) as Record<string, unknown>;
}

/**
 * Deterministically serialize an `AssemblyDocument` (including optional `AssemblyNode.mates`)
 * into canonical timestamp-free JSON with exact 9-element rotation arrays and sorted object keys.
 */
export function serializeAssemblyDocument(doc: AssemblyDocument): string {
  const partsOut: Record<string, unknown> = {};
  for (const partId of Object.keys(doc.parts).sort()) {
    partsOut[partId] = canonicalizeJsonValue(doc.parts[partId]);
  }

  const assembliesOut: Record<string, unknown> = {};
  for (const asmId of Object.keys(doc.assemblies).sort()) {
    const node = doc.assemblies[asmId]!;
    const childrenOut = node.children.map((child) => {
      const childObj: Record<string, unknown> = {
        grounded: child.grounded,
        id: child.id,
        name: child.name,
        suppressed: child.suppressed,
        targetId: child.targetId,
        targetKind: child.targetKind,
        transform: serializeSE3Transform(child.transform),
        visible: child.visible,
      };
      if (child.colorOverrideSrgb !== undefined) {
        childObj['colorOverrideSrgb'] = child.colorOverrideSrgb.map(normalizeZero);
      }
      return canonicalizeJsonValue(childObj);
    });
    const nodeObj: Record<string, unknown> = {
      children: childrenOut,
      id: node.id,
      name: node.name,
    };
    if (node.mates !== undefined) {
      nodeObj['mates'] = node.mates.map((m) => serializeMateConstraint(m));
    }
    assembliesOut[asmId] = canonicalizeJsonValue(nodeObj);
  }

  const payload = {
    assemblies: assembliesOut,
    id: doc.id,
    name: doc.name,
    parts: partsOut,
    precisionProfile: doc.precisionProfile,
    rootAssemblyId: doc.rootAssemblyId,
  };
  return JSON.stringify(payload, null, 2);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function deserializeSE3Field(raw: unknown, label: string): SE3Transform {
  if (!isPlainRecord(raw)) {
    throw new AssemblyDagError('INVALID_TRANSFORM', `${label} must be an SE3Transform object.`);
  }
  const rot = raw['rotation'];
  const trans = raw['translation'];
  if (!Array.isArray(rot) || !Array.isArray(trans)) {
    throw new AssemblyDagError(
      'INVALID_TRANSFORM',
      `${label} must contain array fields "rotation" and "translation".`,
    );
  }
  return assertValidSerializedSE3(rot as readonly number[], trans as readonly number[], label);
}

/**
 * Deserialize a JSON string produced by `serializeAssemblyDocument` back into a validated
 * `AssemblyDocument`, restoring `Float64Array` `SE3Transform`s and checking SO(3) orthonormality
 * and mate parameter validity on load.
 */
export function deserializeAssemblyDocument(json: string): AssemblyDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json) as unknown;
  } catch (error: unknown) {
    throw new AssemblyDagError(
      'MISSING_REFERENCE',
      `Failed to parse AssemblyDocument JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (!isPlainRecord(parsed)) {
    throw new AssemblyDagError('MISSING_REFERENCE', 'AssemblyDocument JSON root must be an object.');
  }

  const id = parsed['id'];
  const name = parsed['name'];
  const precisionProfile = parsed['precisionProfile'];
  const rootAssemblyId = parsed['rootAssemblyId'];
  const rawParts = parsed['parts'];
  const rawAssemblies = parsed['assemblies'];

  if (
    typeof id !== 'string' ||
    typeof name !== 'string' ||
    typeof rootAssemblyId !== 'string' ||
    (precisionProfile !== 'horology' &&
      precisionProfile !== 'machining' &&
      precisionProfile !== 'leather') ||
    !isPlainRecord(rawParts) ||
    !isPlainRecord(rawAssemblies)
  ) {
    throw new AssemblyDagError(
      'MISSING_REFERENCE',
      'AssemblyDocument JSON is missing required top-level fields or has an invalid precisionProfile.',
    );
  }

  const parts: Record<PartDefinitionId, PartDefinition> = {};
  for (const [partKey, rawPart] of Object.entries(rawParts)) {
    if (!isPlainRecord(rawPart) || !isPlainRecord(rawPart['material'])) {
      throw new AssemblyDagError(
        'MISSING_REFERENCE',
        `PartDefinition "${partKey}" is malformed in JSON.`,
      );
    }
    parts[partKey] = rawPart as unknown as PartDefinition;
  }

  const assemblies: Record<AssemblyNodeId, AssemblyNode> = {};
  for (const [asmKey, rawAsm] of Object.entries(rawAssemblies)) {
    if (
      !isPlainRecord(rawAsm) ||
      typeof rawAsm['id'] !== 'string' ||
      typeof rawAsm['name'] !== 'string' ||
      !Array.isArray(rawAsm['children'])
    ) {
      throw new AssemblyDagError(
        'MISSING_REFERENCE',
        `AssemblyNode "${asmKey}" is malformed in JSON.`,
      );
    }

    const children: ComponentInstance[] = [];
    for (let i = 0; i < rawAsm['children'].length; i += 1) {
      const rawChild = rawAsm['children'][i];
      if (!isPlainRecord(rawChild) || typeof rawChild['id'] !== 'string') {
        throw new AssemblyDagError(
          'MISSING_REFERENCE',
          `ComponentInstance [${String(i)}] in assembly "${asmKey}" is malformed.`,
        );
      }
      const transform = deserializeSE3Field(
        rawChild['transform'],
        `assemblies["${asmKey}"].children["${rawChild['id']}"].transform`,
      );
      children.push({
        ...(rawChild as unknown as ComponentInstance),
        transform,
      });
    }

    let mates: AssemblyMateConstraint[] | undefined;
    if (rawAsm['mates'] !== undefined) {
      if (!Array.isArray(rawAsm['mates'])) {
        throw new AssemblyDagError(
          'MISSING_REFERENCE',
          `AssemblyNode "${asmKey}".mates must be an array when present.`,
        );
      }
      mates = [];
      for (let i = 0; i < rawAsm['mates'].length; i += 1) {
        const rawMate = rawAsm['mates'][i];
        if (!isPlainRecord(rawMate)) {
          throw new AssemblyDagError(
            'MISSING_REFERENCE',
            `Mate [${String(i)}] in assembly "${asmKey}" is malformed.`,
          );
        }
        const mateObj: Record<string, unknown> = { ...rawMate };
        if (rawMate['rigidOffset'] !== undefined) {
          mateObj['rigidOffset'] = deserializeSE3Field(
            rawMate['rigidOffset'],
            `assemblies["${asmKey}"].mates[${String(i)}].rigidOffset`,
          );
        }
        const mate = mateObj as unknown as AssemblyMateConstraint;
        validateAssemblyMateConstraint(mate);
        mates.push(mate);
      }
    }

    assemblies[asmKey] = {
      id: rawAsm['id'],
      name: rawAsm['name'],
      children,
      ...(mates !== undefined ? { mates } : {}),
    };
  }

  return {
    id,
    name,
    precisionProfile,
    rootAssemblyId,
    parts,
    assemblies,
  };
}
