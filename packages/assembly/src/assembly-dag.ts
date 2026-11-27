import type {
  AffineMatrix3x4,
  BRepKernel,
  ShapeId,
  XcafColor3,
  XcafLocation,
} from '@sjcad/kernel';
import { cloneSE3, composeSE3, createSE3, identitySE3, type SE3Transform } from './se3.js';
import {
  AssemblyDagError,
  type AssemblyDocument,
  type AssemblyNodeId,
  type ComponentInstanceId,
  type EulerXYZ,
  type FlattenAssemblyOptions,
  type FlattenedPartInstance,
  type MaterialSpec,
  type PartDefinitionId,
} from './assembly-schema.js';

/** Orthonormality and determinant tolerance for rigid `SO(3)` rotation matrices. */
export const ORTHONORMAL_TOLERANCE = 1e-9;

/** Singularity threshold on `cos(ry) = hypot(R[0], R[3])` for `Rz * Ry * Rx` Euler extraction. */
const GIMBAL_COS_EPS = 1e-12;

/** Compute the determinant of a row-major 3x3 matrix. */
function determinant3x3(r: ArrayLike<number>): number {
  const r00 = r[0]!;
  const r01 = r[1]!;
  const r02 = r[2]!;
  const r10 = r[3]!;
  const r11 = r[4]!;
  const r12 = r[5]!;
  const r20 = r[6]!;
  const r21 = r[7]!;
  const r22 = r[8]!;
  return (
    r00 * (r11 * r22 - r12 * r21) -
    r01 * (r10 * r22 - r12 * r20) +
    r02 * (r10 * r21 - r11 * r20)
  );
}

/** Validate that a 9-element row-major array is a finite proper rotation matrix in `SO(3)`. */
export function assertValidRotationMatrix(
  rotation: ArrayLike<number>,
  label = 'rotation',
  tolerance = ORTHONORMAL_TOLERANCE,
): void {
  if (rotation.length !== 9) {
    throw new AssemblyDagError(
      'INVALID_TRANSFORM',
      `${label} must have length 9; received ${String(rotation.length)}.`,
    );
  }
  for (let i = 0; i < 9; i += 1) {
    if (!Number.isFinite(rotation[i])) {
      throw new AssemblyDagError(
        'INVALID_TRANSFORM',
        `${label}[${String(i)}] must be finite; received ${String(rotation[i])}.`,
      );
    }
  }

  // Check R^T * R == I within tolerance.
  for (let c0 = 0; c0 < 3; c0 += 1) {
    for (let c1 = c0; c1 < 3; c1 += 1) {
      const dot =
        rotation[c0]! * rotation[c1]! +
        rotation[3 + c0]! * rotation[3 + c1]! +
        rotation[6 + c0]! * rotation[6 + c1]!;
      const expected = c0 === c1 ? 1 : 0;
      if (Math.abs(dot - expected) > tolerance) {
        throw new AssemblyDagError(
          'INVALID_TRANSFORM',
          `${label} is not orthonormal: (R^T R)[${String(c0)},${String(c1)}] = ${String(dot)}, expected ${String(expected)} (tol=${String(tolerance)}).`,
        );
      }
    }
  }

  const det = determinant3x3(rotation);
  if (!Number.isFinite(det) || Math.abs(det - 1) > tolerance) {
    throw new AssemblyDagError(
      'INVALID_TRANSFORM',
      `${label} must have det(R) = +1; received ${String(det)} (tol=${String(tolerance)}).`,
    );
  }
}

/** Validate that an `SE3Transform` has a finite proper rotation matrix and finite 3D translation. */
export function assertValidSE3Transform(
  transform: SE3Transform,
  label = 'transform',
  tolerance = ORTHONORMAL_TOLERANCE,
): void {
  assertValidRotationMatrix(transform.rotation, `${label}.rotation`, tolerance);
  if (transform.translation.length !== 3) {
    throw new AssemblyDagError(
      'INVALID_TRANSFORM',
      `${label}.translation must have length 3; received ${String(transform.translation.length)}.`,
    );
  }
  for (let i = 0; i < 3; i += 1) {
    if (!Number.isFinite(transform.translation[i])) {
      throw new AssemblyDagError(
        'INVALID_TRANSFORM',
        `${label}.translation[${String(i)}] must be finite; received ${String(transform.translation[i])}.`,
      );
    }
  }
}

/** Validate an sRGB color tuple with components in `[0, 1]`. */
function assertValidColorSrgb(color: XcafColor3, label: string): void {
  if (color.length !== 3) {
    throw new AssemblyDagError(
      'INVALID_MATERIAL',
      `${label} must have 3 color channels; received ${String(color.length)}.`,
    );
  }
  for (let i = 0; i < 3; i += 1) {
    const c = color[i]!;
    if (!Number.isFinite(c) || c < 0 || c > 1) {
      throw new AssemblyDagError(
        'INVALID_MATERIAL',
        `${label}[${String(i)}] must be finite in [0, 1]; received ${String(c)}.`,
      );
    }
  }
}

/** Validate a `MaterialSpec` (non-empty id/name, strictly positive finite density, valid optional color). */
export function validateMaterialSpec(material: MaterialSpec, label = 'material'): void {
  if (typeof material.id !== 'string' || material.id.trim().length === 0) {
    throw new AssemblyDagError('INVALID_MATERIAL', `${label}.id must be a non-empty string.`);
  }
  if (typeof material.name !== 'string' || material.name.trim().length === 0) {
    throw new AssemblyDagError('INVALID_MATERIAL', `${label}.name must be a non-empty string.`);
  }
  if (!Number.isFinite(material.densityGPerCm3) || material.densityGPerCm3 <= 0) {
    throw new AssemblyDagError(
      'INVALID_MATERIAL',
      `${label}.densityGPerCm3 must be a positive finite number; received ${String(material.densityGPerCm3)}.`,
    );
  }
  if (material.colorSrgb !== undefined) {
    assertValidColorSrgb(material.colorSrgb, `${label}.colorSrgb`);
  }
}

/**
 * Convert a rigid `SE3Transform` into a row-major 3x4 affine placement matrix
 * `[r00,r01,r02,tx, r10,r11,r12,ty, r20,r21,r22,tz]`, validating orthonormality (`det(R) = +1`).
 */
export function se3ToAffineMatrix3x4(t: SE3Transform): AffineMatrix3x4 {
  assertValidSE3Transform(t, 'SE3Transform');
  const r = t.rotation;
  const p = t.translation;
  return [
    r[0]!,
    r[1]!,
    r[2]!,
    p[0]!,
    r[3]!,
    r[4]!,
    r[5]!,
    p[1]!,
    r[6]!,
    r[7]!,
    r[8]!,
    p[2]!,
  ];
}

/**
 * Convert a row-major 3x4 affine placement matrix into a rigid `SE3Transform`,
 * verifying finite entries, orthonormality, and `det(R) = +1` within `1e-9`.
 */
export function affineMatrix3x4ToSE3(m: AffineMatrix3x4): SE3Transform {
  if (m.length !== 12) {
    throw new AssemblyDagError(
      'INVALID_TRANSFORM',
      `AffineMatrix3x4 must have length 12; received ${String(m.length)}.`,
    );
  }
  for (let i = 0; i < 12; i += 1) {
    if (!Number.isFinite(m[i])) {
      throw new AssemblyDagError(
        'INVALID_TRANSFORM',
        `AffineMatrix3x4[${String(i)}] must be finite; received ${String(m[i])}.`,
      );
    }
  }
  const rotation = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]] as const;
  assertValidRotationMatrix(rotation, 'AffineMatrix3x4.rotation');
  const translation = [m[3], m[7], m[11]] as const;
  return createSE3(rotation, translation);
}

/**
 * Construct a 3x3 rotation matrix following OCCT XCAF's verified extrinsic XYZ / intrinsic ZYX
 * composition order: `R = Rz(rz) * Ry(ry) * Rx(rx)`.
 */
export function eulerXYZToRotationMatrix(rx: number, ry: number, rz: number): Float64Array {
  if (!Number.isFinite(rx) || !Number.isFinite(ry) || !Number.isFinite(rz)) {
    throw new AssemblyDagError(
      'INVALID_TRANSFORM',
      `Euler angles must be finite; received rx=${String(rx)}, ry=${String(ry)}, rz=${String(rz)}.`,
    );
  }
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  return new Float64Array([
    cz * cy,
    cz * sy * sx - sz * cx,
    cz * sy * cx + sz * sx,
    sz * cy,
    sz * sy * sx + cz * cx,
    sz * sy * cx - cz * sx,
    -sy,
    cy * sx,
    cy * cx,
  ]);
}

/**
 * Extract extrinsic XYZ / intrinsic ZYX Euler angles `(rx, ry, rz)` satisfying
 * `R = Rz(rz) * Ry(ry) * Rx(rx)` (matching OCCT `xcafAddComponent`) with full
 * 53-bit precision and singularity-safe gimbal recovery at `|R[6]| -> 1` (`ry -> ±pi/2`).
 */
export function rotationMatrixToEulerXYZ(r: ArrayLike<number>): EulerXYZ {
  assertValidRotationMatrix(r, 'rotationMatrixToEulerXYZ');

  const sinY = Math.max(-1, Math.min(1, -r[6]!));
  const cosY = Math.hypot(r[0]!, r[3]!);
  const ry = Math.atan2(sinY, cosY);

  if (cosY > GIMBAL_COS_EPS) {
    const rx = Math.atan2(r[7]!, r[8]!);
    const rz = Math.atan2(r[3]!, r[0]!);
    return { rx, ry, rz };
  }

  // Gimbal lock: cos(ry) ~ 0, so only (rx - rz) [for sy = +1] or (rx + rz) [for sy = -1] is determined.
  // Fix rz = 0 and solve rx exactly from the upper-2x2 submatrix (R[1], R[4]).
  const rz = 0;
  const rx = r[6]! < 0 ? Math.atan2(r[1]!, r[4]!) : Math.atan2(-r[1]!, r[4]!);
  return { rx, ry, rz };
}

/** Convert an `SE3Transform` into an `XcafLocation` (`tx, ty, tz, rx, ry, rz`). */
export function se3ToXcafLocation(t: SE3Transform): XcafLocation {
  assertValidSE3Transform(t, 'se3ToXcafLocation');
  const { rx, ry, rz } = rotationMatrixToEulerXYZ(t.rotation);
  return {
    tx: t.translation[0]!,
    ty: t.translation[1]!,
    tz: t.translation[2]!,
    rx,
    ry,
    rz,
  };
}

/**
 * Deterministically validate an `AssemblyDocument` DAG:
 * - Verifies root assembly reference, part definitions, material specs, component references,
 *   rigid transforms, and sRGB color overrides.
 * - Executes 3-color DFS across all assembly nodes to reject any cycle (including self-loops)
 *   while allowing diamond-shared subassemblies (reused subassemblies are valid DAG sharing).
 */
export function validateAssemblyDocument(doc: AssemblyDocument): void {
  if (typeof doc.id !== 'string' || doc.id.trim().length === 0) {
    throw new AssemblyDagError('MISSING_REFERENCE', 'AssemblyDocument.id must be a non-empty string.');
  }
  if (typeof doc.name !== 'string' || doc.name.trim().length === 0) {
    throw new AssemblyDagError(
      'MISSING_REFERENCE',
      'AssemblyDocument.name must be a non-empty string.',
    );
  }
  if (!Object.prototype.hasOwnProperty.call(doc.assemblies, doc.rootAssemblyId)) {
    throw new AssemblyDagError(
      'MISSING_REFERENCE',
      `Root assembly "${doc.rootAssemblyId}" does not exist in AssemblyDocument.assemblies.`,
      { rootAssemblyId: doc.rootAssemblyId },
    );
  }

  // Validate part definitions and material specifications.
  for (const [partKey, part] of Object.entries(doc.parts)) {
    if (part.id !== partKey || part.id.trim().length === 0) {
      throw new AssemblyDagError(
        'MISSING_REFERENCE',
        `PartDefinition key "${partKey}" does not match valid id "${part.id}".`,
        { partKey, partId: part.id },
      );
    }
    if (part.name.trim().length === 0) {
      throw new AssemblyDagError(
        'MISSING_REFERENCE',
        `PartDefinition "${part.id}" requires a non-empty name.`,
        { partId: part.id },
      );
    }
    validateMaterialSpec(part.material, `parts["${part.id}"].material`);
  }

  // Validate assembly nodes, child references, transforms, and color overrides.
  for (const [asmKey, asmNode] of Object.entries(doc.assemblies)) {
    if (asmNode.id !== asmKey || asmNode.id.trim().length === 0) {
      throw new AssemblyDagError(
        'MISSING_REFERENCE',
        `AssemblyNode key "${asmKey}" does not match valid id "${asmNode.id}".`,
        { asmKey, asmId: asmNode.id },
      );
    }
    if (asmNode.name.trim().length === 0) {
      throw new AssemblyDagError(
        'MISSING_REFERENCE',
        `AssemblyNode "${asmNode.id}" requires a non-empty name.`,
        { asmId: asmNode.id },
      );
    }

    const seenChildIds = new Set<string>();
    for (const child of asmNode.children) {
      if (child.id.trim().length === 0 || child.name.trim().length === 0) {
        throw new AssemblyDagError(
          'MISSING_REFERENCE',
          `ComponentInstance in assembly "${asmNode.id}" requires non-empty id and name.`,
          { assemblyId: asmNode.id, instanceId: child.id },
        );
      }
      if (seenChildIds.has(child.id)) {
        throw new AssemblyDagError(
          'MISSING_REFERENCE',
          `Duplicate ComponentInstance id "${child.id}" inside assembly "${asmNode.id}".`,
          { assemblyId: asmNode.id, instanceId: child.id },
        );
      }
      seenChildIds.add(child.id);

      assertValidSE3Transform(
        child.transform,
        `assemblies["${asmNode.id}"].children["${child.id}"].transform`,
      );
      if (child.colorOverrideSrgb !== undefined) {
        assertValidColorSrgb(
          child.colorOverrideSrgb,
          `assemblies["${asmNode.id}"].children["${child.id}"].colorOverrideSrgb`,
        );
      }

      if (child.targetKind === 'part') {
        if (!Object.prototype.hasOwnProperty.call(doc.parts, child.targetId)) {
          throw new AssemblyDagError(
            'MISSING_REFERENCE',
            `ComponentInstance "${child.id}" in assembly "${asmNode.id}" references missing PartDefinition "${child.targetId}".`,
            { assemblyId: asmNode.id, instanceId: child.id, targetId: child.targetId },
          );
        }
      } else {
        if (!Object.prototype.hasOwnProperty.call(doc.assemblies, child.targetId)) {
          throw new AssemblyDagError(
            'MISSING_REFERENCE',
            `ComponentInstance "${child.id}" in assembly "${asmNode.id}" references missing subassembly "${child.targetId}".`,
            { assemblyId: asmNode.id, instanceId: child.id, targetId: child.targetId },
          );
        }
      }
    }
  }

  // 3-color DFS cycle detection (0 = unvisited, 1 = on active stack, 2 = completed).
  // Visiting a state-2 node via a different path is diamond DAG sharing and is explicitly valid.
  const visitState = new Map<AssemblyNodeId, 0 | 1 | 2>();
  const activeStack: AssemblyNodeId[] = [];

  function dfs(nodeId: AssemblyNodeId): void {
    visitState.set(nodeId, 1);
    activeStack.push(nodeId);

    const node = doc.assemblies[nodeId]!;
    for (const child of node.children) {
      if (child.targetKind !== 'subassembly') {
        continue;
      }
      const targetAsmId = child.targetId;
      const state = visitState.get(targetAsmId) ?? 0;
      if (state === 1) {
        const cycleStart = activeStack.indexOf(targetAsmId);
        const cyclePath = [...activeStack.slice(cycleStart), targetAsmId];
        throw new AssemblyDagError(
          'CYCLE_DETECTED',
          `Cyclic subassembly reference detected: ${cyclePath.join(' -> ')}.`,
          { cyclePath },
        );
      }
      if (state === 0) {
        dfs(targetAsmId);
      }
    }

    activeStack.pop();
    visitState.set(nodeId, 2);
  }

  // Start at rootAssemblyId for deterministic diagnostics, then check any disconnected assemblies.
  dfs(doc.rootAssemblyId);
  for (const asmId of Object.keys(doc.assemblies)) {
    if ((visitState.get(asmId) ?? 0) === 0) {
      dfs(asmId);
    }
  }
}

/**
 * Flatten an `AssemblyDocument` into ordered world-space `FlattenedPartInstance` leaves,
 * composing `SE(3)` transforms down arbitrary subassembly nesting depths while honoring
 * suppression, visibility, and color override inheritance.
 */
export function flattenAssemblyInstances(
  doc: AssemblyDocument,
  options?: FlattenAssemblyOptions,
): readonly FlattenedPartInstance[] {
  validateAssemblyDocument(doc);

  const includeSuppressed = options?.includeSuppressed ?? false;
  const includeHidden = options?.includeHidden ?? true;
  const results: FlattenedPartInstance[] = [];

  function visit(
    asmId: AssemblyNodeId,
    parentWorld: SE3Transform,
    pathPrefix: readonly ComponentInstanceId[],
    parentGrounded: boolean,
    parentVisible: boolean,
    parentSuppressed: boolean,
    inheritedColor: XcafColor3 | undefined,
  ): void {
    const asmNode = doc.assemblies[asmId]!;
    for (const child of asmNode.children) {
      const effectiveSuppressed = parentSuppressed || child.suppressed;
      if (effectiveSuppressed && !includeSuppressed) {
        continue;
      }
      const effectiveVisible = parentVisible && child.visible;
      const effectiveGrounded = parentGrounded || child.grounded;
      const worldTransform = composeSE3(parentWorld, child.transform);
      const nextPath = [...pathPrefix, child.id];
      const nextColor = child.colorOverrideSrgb ?? inheritedColor;

      if (child.targetKind === 'subassembly') {
        visit(
          child.targetId,
          worldTransform,
          nextPath,
          effectiveGrounded,
          effectiveVisible,
          effectiveSuppressed,
          nextColor,
        );
      } else {
        if (!effectiveVisible && !includeHidden) {
          continue;
        }
        const part = doc.parts[child.targetId]!;
        const colorSrgb = nextColor ?? part.material.colorSrgb;
        results.push({
          instancePath: nextPath,
          pathKey: nextPath.join('/'),
          leafInstanceId: child.id,
          partDefinitionId: part.id,
          name: child.name,
          worldTransform,
          worldMatrix3x4: se3ToAffineMatrix3x4(worldTransform),
          ...(colorSrgb !== undefined ? { colorSrgb } : {}),
          grounded: effectiveGrounded,
          visible: effectiveVisible,
          suppressed: effectiveSuppressed,
        });
      }
    }
  }

  visit(doc.rootAssemblyId, identitySE3(), [], false, true, false, undefined);
  return results;
}

/** Lookup dictionary or Map of prototype `ShapeId` handles indexed by `PartDefinitionId`. */
export type PrototypeShapeLookup =
  | ReadonlyMap<PartDefinitionId, ShapeId>
  | Readonly<Record<PartDefinitionId, ShapeId>>;

/** Resolve a prototype `ShapeId` from either a `Map` or plain record. */
export function resolvePrototypeShapeId(
  lookup: PrototypeShapeLookup,
  partDefinitionId: PartDefinitionId,
): ShapeId | undefined {
  if (lookup instanceof Map) {
    return lookup.get(partDefinitionId);
  }
  const record = lookup as Readonly<Record<PartDefinitionId, ShapeId>>;
  return Object.prototype.hasOwnProperty.call(record, partDefinitionId)
    ? record[partDefinitionId]
    : undefined;
}

/** Single located O(1) kernel shape handle paired with its flattened assembly instance metadata. */
export interface InstantiatedAssemblyShape {
  readonly instance: FlattenedPartInstance;
  readonly shapeId: ShapeId;
}

/**
 * Handle-tracked collection of O(1) `kernel.locateShape()` instances created from an assembly.
 * Calling `releaseAll()` (or `using` via `Symbol.dispose`) guarantees zero leaked handles (`P-13 = 0`)
 * while leaving caller-owned prototype shapes untouched.
 */
export interface InstantiatedAssemblyShapes extends Disposable {
  readonly instances: readonly InstantiatedAssemblyShape[];
  readonly shapeIds: readonly ShapeId[];
  releaseAll(): void;
}

/**
 * Instantiate every active leaf part of an `AssemblyDocument` using O(1) topology-sharing
 * `kernel.locateShape(protoShapeId, inst.worldMatrix3x4)`.
 *
 * If any reference is missing or any kernel call throws, all already-allocated located handles
 * are released before rethrowing (`P-13 = 0` on error paths).
 */
export function instantiateAssemblyShapes(
  kernel: BRepKernel,
  doc: AssemblyDocument,
  prototypeShapes: PrototypeShapeLookup,
  options?: FlattenAssemblyOptions,
): InstantiatedAssemblyShapes {
  const flattened = flattenAssemblyInstances(doc, options);
  const instantiated: InstantiatedAssemblyShape[] = [];
  const allocatedIds: ShapeId[] = [];

  try {
    for (const instance of flattened) {
      const protoShapeId = resolvePrototypeShapeId(prototypeShapes, instance.partDefinitionId);
      if (protoShapeId === undefined) {
        throw new AssemblyDagError(
          'MISSING_REFERENCE',
          `Missing prototype ShapeId for PartDefinition "${instance.partDefinitionId}" (instance path "${instance.pathKey}").`,
          { partDefinitionId: instance.partDefinitionId, pathKey: instance.pathKey },
        );
      }
      const locatedId = kernel.locateShape(protoShapeId, instance.worldMatrix3x4);
      allocatedIds.push(locatedId);
      instantiated.push({ instance, shapeId: locatedId });
    }
  } catch (error: unknown) {
    for (let i = allocatedIds.length - 1; i >= 0; i -= 1) {
      kernel.releaseShape(allocatedIds[i]!);
    }
    throw error;
  }

  let released = false;
  const releaseAll = (): void => {
    if (released) {
      return;
    }
    released = true;
    for (let i = allocatedIds.length - 1; i >= 0; i -= 1) {
      kernel.releaseShape(allocatedIds[i]!);
    }
  };

  return {
    instances: instantiated,
    shapeIds: allocatedIds,
    releaseAll,
    [Symbol.dispose]: releaseAll,
  };
}

/**
 * Immutably apply solved `SE(3)` component poses to an `AssemblyDocument` node
 * (defaulting to `doc.rootAssemblyId`), validating both the input document and
 * every applied transform (`det(R) = +1`, orthonormal within `1e-9`) without
 * mutating the input document or input pose objects (`F-07` deterministic undo/redo).
 */
export function applySolvedPosesToAssembly(
  doc: AssemblyDocument,
  solvedPoses: Readonly<Record<string, SE3Transform>>,
  assemblyNodeId: AssemblyNodeId = doc.rootAssemblyId,
): AssemblyDocument {
  validateAssemblyDocument(doc);
  if (!Object.prototype.hasOwnProperty.call(doc.assemblies, assemblyNodeId)) {
    throw new AssemblyDagError(
      'MISSING_REFERENCE',
      `Target assembly node "${assemblyNodeId}" does not exist in AssemblyDocument.assemblies.`,
      { assemblyNodeId },
    );
  }

  const targetNode = doc.assemblies[assemblyNodeId]!;
  let changed = false;
  const nextChildren = targetNode.children.map((child) => {
    if (!Object.prototype.hasOwnProperty.call(solvedPoses, child.id)) {
      return child;
    }
    const pose = solvedPoses[child.id]!;
    assertValidSE3Transform(
      pose,
      `solvedPoses["${child.id}"]`,
    );
    changed = true;
    return {
      ...child,
      transform: cloneSE3(pose),
    };
  });

  if (!changed) {
    return {
      ...doc,
      assemblies: { ...doc.assemblies },
    };
  }

  return {
    ...doc,
    assemblies: {
      ...doc.assemblies,
      [assemblyNodeId]: {
        ...targetNode,
        children: nextChildren,
      },
    },
  };
}
