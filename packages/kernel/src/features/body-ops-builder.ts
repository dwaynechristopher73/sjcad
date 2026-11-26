import {
  validateVec3,
  type AffineMatrix3x4,
  type BRepKernel,
  type ShapeId,
  type Vec3,
} from '../port/brep-kernel.js';
import { TopologyOperationError, type BRepEvolution } from '../topology/topology-naming.js';

/** Side retention mode for planar Split Body operations. */
export type SplitKeepSides = 'both' | 'positive' | 'negative';

/** Tool specification for Split Body (`G-03`). */
export type SplitBodyToolSpec =
  | {
      readonly kind: 'plane';
      readonly origin: Vec3;
      readonly normal: Vec3;
    }
  | {
      readonly kind: 'tools';
      readonly toolShapeIds: readonly ShapeId[];
    };

/** Input specification for `buildSplitBodyFeature`. */
export interface SplitBodyFeatureSpec {
  readonly tool: SplitBodyToolSpec;
  readonly keepSides?: SplitKeepSides | undefined;
}

/** Output of `buildSplitBodyFeature`. Caller owns every `ShapeId` in `shapeIds`. */
export interface SplitBodyFeatureResult {
  readonly shapeIds: readonly ShapeId[];
  readonly fragmentCount: number;
  readonly volumesMm3: readonly number[];
}

/** Input specification for `buildScaleBodyFeature`. */
export interface ScaleBodyFeatureSpec {
  /** Uniform positive scale factor (`> 0`). */
  readonly factor: number;
  /** Scale center: `'centroid'` (default), `'origin'`, or explicit world `Vec3`. */
  readonly anchor?: 'centroid' | 'origin' | Vec3 | undefined;
}

/** Output of `buildScaleBodyFeature`. */
export interface ScaleBodyFeatureResult {
  readonly shapeId: ShapeId;
  readonly evolution: BRepEvolution;
  readonly centerMm: Vec3;
  readonly factor: number;
  readonly volumeMm3: number;
}

/** Transform specification for `buildMoveCopyBodyFeature`. */
export type MoveCopyTransformSpec =
  | { readonly kind: 'translation'; readonly offsetMm: Vec3 }
  | {
      readonly kind: 'rotation';
      readonly axisOrigin: Vec3;
      readonly axisDirection: Vec3;
      readonly angleRad: number;
    }
  | {
      readonly kind: 'euler';
      readonly translationMm?: Vec3 | undefined;
      /** Intrinsic XYZ Euler angles `[rx, ry, rz]` in canonical radians. */
      readonly rotationRad?: Vec3 | undefined;
      readonly pivotMm?: Vec3 | undefined;
    }
  | { readonly kind: 'matrix3x4'; readonly matrix: AffineMatrix3x4 };

/** Input specification for `buildMoveCopyBodyFeature`. */
export interface MoveCopyBodyFeatureSpec {
  readonly transform: MoveCopyTransformSpec;
  /** When true, marks the operation as copy (leaving caller's original body intact alongside the returned transformed body). */
  readonly copy?: boolean | undefined;
}

/** Output of `buildMoveCopyBodyFeature`. */
export interface MoveCopyBodyFeatureResult {
  readonly shapeId: ShapeId;
  readonly evolution: BRepEvolution;
  readonly copied: boolean;
  readonly matrix3x4: AffineMatrix3x4;
  readonly volumeMm3: number;
}

function normalizeVec3(label: string, v: Vec3): Vec3 {
  validateVec3(label, v);
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len <= 1e-12) {
    throw new RangeError(`${label} must have non-zero length`);
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

function buildRotationMatrix3x4(origin: Vec3, unitAxis: Vec3, angleRad: number): AffineMatrix3x4 {
  const [ox, oy, oz] = origin;
  const [ux, uy, uz] = unitAxis;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const t = 1 - c;

  const r00 = t * ux * ux + c;
  const r01 = t * ux * uy - s * uz;
  const r02 = t * ux * uz + s * uy;

  const r10 = t * ux * uy + s * uz;
  const r11 = t * uy * uy + c;
  const r12 = t * uy * uz - s * ux;

  const r20 = t * ux * uz - s * uy;
  const r21 = t * uy * uz + s * ux;
  const r22 = t * uz * uz + c;

  const tx = ox - (r00 * ox + r01 * oy + r02 * oz);
  const ty = oy - (r10 * ox + r11 * oy + r12 * oz);
  const tz = oz - (r20 * ox + r21 * oy + r22 * oz);

  return [r00, r01, r02, tx, r10, r11, r12, ty, r20, r21, r22, tz];
}

function buildEulerMatrix3x4(
  translation: Vec3,
  rotationRad: Vec3,
  pivot: Vec3,
): AffineMatrix3x4 {
  const [rx, ry, rz] = rotationRad;
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  // R = Rz * Ry * Rx
  const r00 = cz * cy;
  const r01 = cz * sy * sx - sz * cx;
  const r02 = cz * sy * cx + sz * sx;

  const r10 = sz * cy;
  const r11 = sz * sy * sx + cz * cx;
  const r12 = sz * sy * cx - cz * sx;

  const r20 = -sy;
  const r21 = cy * sx;
  const r22 = cy * cx;

  const [px, py, pz] = pivot;
  const tx = translation[0] + px - (r00 * px + r01 * py + r02 * pz);
  const ty = translation[1] + py - (r10 * px + r11 * py + r12 * pz);
  const tz = translation[2] + pz - (r20 * px + r21 * py + r22 * pz);

  return [r00, r01, r02, tx, r10, r11, r12, ty, r20, r21, r22, tz];
}

/**
 * Split a solid body using an infinite plane or tool shape(s) strictly through `BRepKernel`,
 * returning deterministic centroid-sorted valid solid fragments.
 */
export function buildSplitBodyFeature(
  kernel: BRepKernel,
  targetShapeId: ShapeId,
  spec: SplitBodyFeatureSpec,
): SplitBodyFeatureResult {
  const keepSides = spec.keepSides ?? 'both';
  let allFragments: readonly ShapeId[];

  if (spec.tool.kind === 'plane') {
    validateVec3('split.plane.origin', spec.tool.origin);
    const unitNormal = normalizeVec3('split.plane.normal', spec.tool.normal);
    allFragments = kernel.splitShapeWithPlane(targetShapeId, spec.tool.origin, unitNormal);
  } else {
    if (spec.tool.toolShapeIds.length === 0) {
      throw new RangeError('Split body tool mode requires at least one toolShapeId');
    }
    allFragments = kernel.splitShapeWithTools(targetShapeId, spec.tool.toolShapeIds);
  }

  const keptIds: ShapeId[] = [];
  const volumesMm3: number[] = [];
  let succeeded = false;
  try {
    const unitNormal =
      spec.tool.kind === 'plane' ? normalizeVec3('split.plane.normal', spec.tool.normal) : null;
    const planeOrigin = spec.tool.kind === 'plane' ? spec.tool.origin : null;

    for (const fragId of allFragments) {
      if (!kernel.isValidShape(fragId)) {
        throw new TopologyOperationError(
          'INVALID_SOLID_OPERATION',
          'Split body produced an invalid solid fragment',
        );
      }
      if (keepSides !== 'both' && unitNormal !== null && planeOrigin !== null) {
        const com = kernel.getCenterOfMass(fragId);
        const signedSide =
          (com[0] - planeOrigin[0]) * unitNormal[0] +
          (com[1] - planeOrigin[1]) * unitNormal[1] +
          (com[2] - planeOrigin[2]) * unitNormal[2];
        if (keepSides === 'positive' && signedSide < 0) {
          continue;
        }
        if (keepSides === 'negative' && signedSide > 0) {
          continue;
        }
      }
      keptIds.push(fragId);
      volumesMm3.push(kernel.getVolume(fragId));
    }

    if (keptIds.length === 0) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        `Split body with keepSides="${keepSides}" retained zero solid fragments`,
      );
    }

    succeeded = true;
    return {
      shapeIds: keptIds,
      fragmentCount: keptIds.length,
      volumesMm3,
    };
  } finally {
    const keepSet = succeeded ? new Set<ShapeId>(keptIds) : new Set<ShapeId>();
    for (const fragId of allFragments) {
      if (!keepSet.has(fragId)) {
        kernel.releaseShape(fragId);
      }
    }
  }
}

/**
 * Uniformly scale a solid body about its centroid, world origin, or explicit anchor point
 * strictly through `BRepKernel` (supporting `OR-03` casting shrink scaling).
 */
export function buildScaleBodyFeature(
  kernel: BRepKernel,
  targetShapeId: ShapeId,
  spec: ScaleBodyFeatureSpec,
): ScaleBodyFeatureResult {
  if (!Number.isFinite(spec.factor) || spec.factor <= 0) {
    throw new RangeError(
      `Scale body factor must be a positive finite number, received ${String(spec.factor)}`,
    );
  }

  let centerMm: Vec3;
  if (spec.anchor === undefined || spec.anchor === 'centroid') {
    centerMm = kernel.getCenterOfMass(targetShapeId);
  } else if (spec.anchor === 'origin') {
    centerMm = [0, 0, 0];
  } else {
    validateVec3('scale.anchor', spec.anchor);
    centerMm = spec.anchor;
  }

  const scaled = kernel.scaleShape(targetShapeId, centerMm, spec.factor);
  let keep = false;
  try {
    if (!kernel.isValidShape(scaled.shapeId)) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Scale body produced an invalid solid',
      );
    }
    const volumeMm3 = kernel.getVolume(scaled.shapeId);
    if (!Number.isFinite(volumeMm3) || volumeMm3 <= 0) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Scale body produced a degenerate solid',
      );
    }
    keep = true;
    return {
      shapeId: scaled.shapeId,
      evolution: scaled.evolution,
      centerMm,
      factor: spec.factor,
      volumeMm3,
    };
  } finally {
    if (!keep) {
      kernel.releaseShape(scaled.shapeId);
    }
  }
}

/**
 * Move or copy a solid body via translation, axis rotation, XYZ Euler rotation, or explicit
 * 3×4 affine matrix strictly through `BRepKernel`.
 */
export function buildMoveCopyBodyFeature(
  kernel: BRepKernel,
  targetShapeId: ShapeId,
  spec: MoveCopyBodyFeatureSpec,
): MoveCopyBodyFeatureResult {
  let matrix3x4: AffineMatrix3x4;
  switch (spec.transform.kind) {
    case 'translation': {
      validateVec3('moveCopy.offsetMm', spec.transform.offsetMm);
      const [dx, dy, dz] = spec.transform.offsetMm;
      matrix3x4 = [1, 0, 0, dx, 0, 1, 0, dy, 0, 0, 1, dz];
      break;
    }
    case 'rotation': {
      validateVec3('moveCopy.axisOrigin', spec.transform.axisOrigin);
      const unitAxis = normalizeVec3('moveCopy.axisDirection', spec.transform.axisDirection);
      if (!Number.isFinite(spec.transform.angleRad)) {
        throw new RangeError(
          `Move/Copy rotation angleRad must be finite, received ${String(spec.transform.angleRad)}`,
        );
      }
      matrix3x4 = buildRotationMatrix3x4(
        spec.transform.axisOrigin,
        unitAxis,
        spec.transform.angleRad,
      );
      break;
    }
    case 'euler': {
      const tr: Vec3 = spec.transform.translationMm ?? [0, 0, 0];
      const rot: Vec3 = spec.transform.rotationRad ?? [0, 0, 0];
      const piv: Vec3 = spec.transform.pivotMm ?? [0, 0, 0];
      validateVec3('moveCopy.translationMm', tr);
      validateVec3('moveCopy.rotationRad', rot);
      validateVec3('moveCopy.pivotMm', piv);
      matrix3x4 = buildEulerMatrix3x4(tr, rot, piv);
      break;
    }
    case 'matrix3x4': {
      matrix3x4 = spec.transform.matrix;
      break;
    }
  }

  const moved = kernel.transformShape(targetShapeId, matrix3x4);
  let keep = false;
  try {
    if (!kernel.isValidShape(moved.shapeId)) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Move/Copy body produced an invalid solid',
      );
    }
    const volumeMm3 = kernel.getVolume(moved.shapeId);
    if (!Number.isFinite(volumeMm3) || volumeMm3 <= 0) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Move/Copy body produced a degenerate solid',
      );
    }
    keep = true;
    return {
      shapeId: moved.shapeId,
      evolution: moved.evolution,
      copied: spec.copy === true,
      matrix3x4,
      volumeMm3,
    };
  } finally {
    if (!keep) {
      kernel.releaseShape(moved.shapeId);
    }
  }
}
