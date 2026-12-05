import type { AffineMatrix3x4, Vec3 } from '../port/brep-kernel.js';
import type { FeatureId } from '../document/feature-schema.js';
import type { TopoFaceSelector } from '../topology/topology-naming.js';

/** Supported Direct Face Edit (G-11 #4) B-Rep face modification modes. */
export type DirectFaceEditKind =
  | 'offsetFace'
  | 'moveFaceTranslate'
  | 'moveFaceRotate'
  | 'deleteFace';

/** Corner join strategy for BRepOffset_MakeOffset face offsets and translations. */
export type DirectFaceOffsetJoinType = 'arc' | 'intersection';

/** Parameters for a parametric Direct Face Edit feature (`kind: 'directEdit'`). */
export type DirectFaceEditFeatureParams =
  | {
      readonly operation: 'offsetFace';
      readonly targetFeatureId: FeatureId;
      /** One or more persistent face selectors on targetFeatureId. */
      readonly faces: readonly TopoFaceSelector[];
      /** Signed offset distance along outward face normal in canonical mm (|d| > 1e-6). */
      readonly distanceMm: number;
      /** Corner join strategy for BRepOffset_MakeOffset (defaults to 'intersection'). */
      readonly joinType?: DirectFaceOffsetJoinType | undefined;
    }
  | {
      readonly operation: 'moveFaceTranslate';
      readonly targetFeatureId: FeatureId;
      readonly faces: readonly TopoFaceSelector[];
      /** World-space translation vector in canonical mm (||deltaMm|| > 1e-6). */
      readonly deltaMm: Vec3;
      readonly joinType?: DirectFaceOffsetJoinType | undefined;
    }
  | {
      readonly operation: 'moveFaceRotate';
      readonly targetFeatureId: FeatureId;
      readonly faces: readonly TopoFaceSelector[];
      /** World-space pivot point on the rotation axis in canonical mm. */
      readonly axisOriginMm: Vec3;
      /** Non-zero world-space rotation axis direction (normalized internally). */
      readonly axisDirection: Vec3;
      /** Signed rotation angle in radians around axisDirection (0 < |angleRad| < 85 deg). */
      readonly angleRad: number;
    }
  | {
      readonly operation: 'deleteFace';
      readonly targetFeatureId: FeatureId;
      /** One or more persistent face selectors (fillets, chamfers, holes, pockets, bosses) to remove & heal. */
      readonly faces: readonly TopoFaceSelector[];
      /** Must remain true for closed solid defeaturing; open-surface removal rejected cleanly. */
      readonly heal?: boolean | undefined;
    };

const MIN_DISTANCE_MM = 1e-6;
const MIN_VECTOR_NORM = 1e-9;
const MIN_ROTATION_CROSS_NORM = 1e-6;
const MIN_ROTATE_ANGLE_RAD = 1e-9;
const MAX_ROTATE_ANGLE_RAD = (85 * Math.PI) / 180;

function assertFiniteVec3(name: string, v: Vec3): Vec3 {
  if (!Number.isFinite(v[0]) || !Number.isFinite(v[1]) || !Number.isFinite(v[2])) {
    throw new RangeError(
      `DirectEdit ${name} must contain finite numbers, received [${String(v[0])}, ${String(v[1])}, ${String(v[2])}]`,
    );
  }
  return [v[0], v[1], v[2]];
}

function normalizeUnitVec3(name: string, v: Vec3): Vec3 {
  assertFiniteVec3(name, v);
  const len = Math.hypot(v[0], v[1], v[2]);
  if (!Number.isFinite(len) || len <= MIN_VECTOR_NORM) {
    throw new RangeError(`DirectEdit ${name} must have non-zero length (> ${String(MIN_VECTOR_NORM)})`);
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

function normalizeJoinType(
  joinType: DirectFaceOffsetJoinType | undefined,
): DirectFaceOffsetJoinType {
  if (joinType === undefined) {
    return 'intersection';
  }
  if (joinType !== 'arc' && joinType !== 'intersection') {
    throw new RangeError(`DirectEdit joinType must be "arc" or "intersection", received "${String(joinType)}"`);
  }
  return joinType;
}

function cloneAndValidateFaceSelector(selector: TopoFaceSelector): TopoFaceSelector {
  if (!Number.isInteger(selector.faceIndex) || selector.faceIndex < 0) {
    throw new RangeError(
      `DirectEdit face selector faceIndex must be a non-negative integer, received ${String(selector.faceIndex)}`,
    );
  }
  const normalHint = assertFiniteVec3('face.normalHint', selector.normalHint);
  const centroidHint = assertFiniteVec3('face.centroidHint', selector.centroidHint);
  if (selector.areaHint !== undefined && (!Number.isFinite(selector.areaHint) || selector.areaHint < 0)) {
    throw new RangeError(
      `DirectEdit face selector areaHint must be a non-negative finite number, received ${String(selector.areaHint)}`,
    );
  }
  return {
    ...(selector.topoTag !== undefined ? { topoTag: selector.topoTag } : {}),
    faceIndex: selector.faceIndex,
    normalHint,
    centroidHint,
    ...(selector.areaHint !== undefined ? { areaHint: selector.areaHint } : {}),
  };
}

/**
 * Exact planar face translation normal-offset projection (EQ-BREP-001):
 * d_F = deltaMm · n_hat_F, normalizing unitFaceNormal and validating ||n||_2 > 1e-9.
 */
export function computePlanarFaceNormalOffsetMm(deltaMm: Vec3, unitFaceNormal: Vec3): number {
  assertFiniteVec3('deltaMm', deltaMm);
  const n = normalizeUnitVec3('unitFaceNormal', unitFaceNormal);
  return deltaMm[0] * n[0] + deltaMm[1] * n[1] + deltaMm[2] * n[2];
}

/**
 * Exact neutral-plane unit normal for planar/cylindrical/conical face rotation (EQ-BREP-001):
 * n_neutral = (a_hat × n_hat_F) / ||a_hat × n_hat_F||_2, throwing RangeError when ||a_hat × n_hat_F||_2 <= 1e-6.
 */
export function computeRotationNeutralPlaneNormal(unitAxis: Vec3, unitFaceNormal: Vec3): Vec3 {
  const a = normalizeUnitVec3('unitAxis', unitAxis);
  const n = normalizeUnitVec3('unitFaceNormal', unitFaceNormal);
  const cx = a[1] * n[2] - a[2] * n[1];
  const cy = a[2] * n[0] - a[0] * n[2];
  const cz = a[0] * n[1] - a[1] * n[0];
  const crossNorm = Math.hypot(cx, cy, cz);
  if (!Number.isFinite(crossNorm) || crossNorm <= MIN_ROTATION_CROSS_NORM) {
    throw new RangeError(
      `DirectEdit rotation axis is parallel to face normal (|axis x faceNormal| = ${String(crossNorm)} <= ${String(MIN_ROTATION_CROSS_NORM)})`,
    );
  }
  return [cx / crossNorm, cy / crossNorm, cz / crossNorm];
}

/**
 * Exact 3x4 row-major affine matrix for anisotropic scaling [Sx, Sy, Sz] about anchorMm (EQ-BREP-002):
 * M = [Sx, 0, 0, Cx*(1-Sx), 0, Sy, 0, Cy*(1-Sy), 0, 0, Sz, Cz*(1-Sz)].
 */
export function computeAnisotropicScaleMatrix(
  scaleXyz: readonly [number, number, number],
  anchorMm: Vec3,
): AffineMatrix3x4 {
  const [sx, sy, sz] = scaleXyz;
  if (
    !Number.isFinite(sx) ||
    !Number.isFinite(sy) ||
    !Number.isFinite(sz) ||
    sx <= 0 ||
    sy <= 0 ||
    sz <= 0
  ) {
    throw new RangeError(
      `Anisotropic scale factors must be positive finite numbers, received [${String(sx)}, ${String(sy)}, ${String(sz)}]`,
    );
  }
  const [cx, cy, cz] = assertFiniteVec3('anchorMm', anchorMm);
  return [
    sx,
    0,
    0,
    cx * (1 - sx),
    0,
    sy,
    0,
    cy * (1 - sy),
    0,
    0,
    sz,
    cz * (1 - sz),
  ];
}

/**
 * Exact 3x3 linear submatrix determinant det(A) of a row-major 3x4 affine matrix (EQ-BREP-002):
 * V' = |det(A)| * V.
 */
export function computeAffineVolumeDeterminant(matrix3x4: readonly number[]): number {
  if (matrix3x4.length !== 12) {
    throw new RangeError(
      `Affine matrix3x4 must have 12 elements, received ${String(matrix3x4.length)}`,
    );
  }
  for (let i = 0; i < 12; i++) {
    if (!Number.isFinite(matrix3x4[i])) {
      throw new RangeError(
        `Affine matrix3x4[${String(i)}] must be finite, received ${String(matrix3x4[i])}`,
      );
    }
  }
  const a00 = matrix3x4[0]!;
  const a01 = matrix3x4[1]!;
  const a02 = matrix3x4[2]!;
  const a10 = matrix3x4[4]!;
  const a11 = matrix3x4[5]!;
  const a12 = matrix3x4[6]!;
  const a20 = matrix3x4[8]!;
  const a21 = matrix3x4[9]!;
  const a22 = matrix3x4[10]!;
  return (
    a00 * (a11 * a22 - a12 * a21) -
    a01 * (a10 * a22 - a12 * a20) +
    a02 * (a10 * a21 - a11 * a20)
  );
}

/** Validate and normalize Direct Face Edit feature parameters into canonical form. */
export function normalizeDirectFaceEditParams(
  params: DirectFaceEditFeatureParams,
): DirectFaceEditFeatureParams {
  if (params.targetFeatureId.trim().length === 0) {
    throw new RangeError('DirectEdit requires a non-empty targetFeatureId');
  }
  if (params.faces.length === 0) {
    throw new RangeError('DirectEdit requires at least one face selector');
  }
  const faces = params.faces.map(cloneAndValidateFaceSelector);

  switch (params.operation) {
    case 'offsetFace': {
      if (!Number.isFinite(params.distanceMm) || Math.abs(params.distanceMm) <= MIN_DISTANCE_MM) {
        throw new RangeError(
          `DirectEdit offsetFace distanceMm must be finite with |d| > ${String(MIN_DISTANCE_MM)}, received ${String(params.distanceMm)}`,
        );
      }
      return {
        operation: 'offsetFace',
        targetFeatureId: params.targetFeatureId,
        faces,
        distanceMm: params.distanceMm,
        joinType: normalizeJoinType(params.joinType),
      };
    }

    case 'moveFaceTranslate': {
      const deltaMm = assertFiniteVec3('deltaMm', params.deltaMm);
      const norm = Math.hypot(deltaMm[0], deltaMm[1], deltaMm[2]);
      if (norm <= MIN_DISTANCE_MM) {
        throw new RangeError(
          `DirectEdit moveFaceTranslate deltaMm must have norm > ${String(MIN_DISTANCE_MM)}, received ${String(norm)}`,
        );
      }
      return {
        operation: 'moveFaceTranslate',
        targetFeatureId: params.targetFeatureId,
        faces,
        deltaMm,
        joinType: normalizeJoinType(params.joinType),
      };
    }

    case 'moveFaceRotate': {
      const axisOriginMm = assertFiniteVec3('axisOriginMm', params.axisOriginMm);
      const axisDirection = normalizeUnitVec3('axisDirection', params.axisDirection);
      if (
        !Number.isFinite(params.angleRad) ||
        Math.abs(params.angleRad) <= MIN_ROTATE_ANGLE_RAD ||
        Math.abs(params.angleRad) >= MAX_ROTATE_ANGLE_RAD
      ) {
        throw new RangeError(
          `DirectEdit moveFaceRotate angleRad must be finite with 0 < |angleRad| < 85 deg, received ${String(params.angleRad)}`,
        );
      }
      return {
        operation: 'moveFaceRotate',
        targetFeatureId: params.targetFeatureId,
        faces,
        axisOriginMm,
        axisDirection,
        angleRad: params.angleRad,
      };
    }

    case 'deleteFace': {
      if (params.heal === false) {
        throw new RangeError(
          'DirectEdit deleteFace requires heal=true (open-surface unhealed removal is unsupported on closed solids)',
        );
      }
      return {
        operation: 'deleteFace',
        targetFeatureId: params.targetFeatureId,
        faces,
        heal: true,
      };
    }
  }
}
