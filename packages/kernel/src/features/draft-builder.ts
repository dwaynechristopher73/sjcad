import {
  validateVec3,
  type BRepKernel,
  type NeutralPlaneSpec,
  type ShapeId,
  type Vec3,
} from '../port/brep-kernel.js';
import { TopologyOperationError, type BRepEvolution } from '../topology/topology-naming.js';

/** Maximum allowable builder draft angle magnitude in radians (strictly < 45°). */
export const MAX_DRAFT_BUILDER_ANGLE_RAD = (45 * Math.PI) / 180;

/** Owner casting pattern draft angle presets (`OR-03` for `MG-4` buckle & `HG-1` watch case). */
export const CASTING_DRAFT_PRESETS_RAD = {
  /** Precision investment / lost-wax watch-case pattern (1.5°). */
  precisionWatchCase: (1.5 * Math.PI) / 180,
  /** Standard investment casting for brass/bronze hardware (`MG-4` buckle, 2.0°). */
  investmentBrassHardware: (2.0 * Math.PI) / 180,
  /** Deeper sand-casting / resin-mold pattern draft (3.0°). */
  sandCastingPattern: (3.0 * Math.PI) / 180,
} as const;

/** Input specification for a parametric Draft feature (`OR-03`). */
export interface DraftFeatureSpec {
  readonly faceIndices: readonly number[];
  /** Draft angle in canonical SJ Cad radians, strictly in `(-45°, +45°)` non-zero (uniform or per-face). */
  readonly angleRad: number | readonly number[];
  /** Pull (demolding) direction vector. */
  readonly pullDirection: Vec3;
  /** Neutral plane where drafted faces preserve their section. */
  readonly neutralPlane: NeutralPlaneSpec;
}

/** Output of `buildDraftFeature`. */
export interface DraftFeatureResult {
  readonly shapeId: ShapeId;
  readonly evolution: BRepEvolution;
  readonly draftedFaceCount: number;
  readonly volumeMm3: number;
}

function assertNonZeroVec3(label: string, v: Vec3): void {
  validateVec3(label, v);
  if (Math.hypot(v[0], v[1], v[2]) <= 1e-12) {
    throw new RangeError(`${label} must have non-zero length`);
  }
}

/**
 * Build a parametric Draft feature (`OR-03`) strictly through `BRepKernel`.
 * Validates pull direction, neutral plane, and draft angle strictly in `(-45°, +45°)` non-zero,
 * and rejects inverted/self-intersecting results with `TopologyOperationError('INVALID_SOLID_OPERATION')`.
 */
export function buildDraftFeature(
  kernel: BRepKernel,
  targetShapeId: ShapeId,
  spec: DraftFeatureSpec,
): DraftFeatureResult {
  if (spec.faceIndices.length === 0) {
    throw new RangeError('Draft feature requires at least one face index');
  }
  for (let i = 0; i < spec.faceIndices.length; i++) {
    const fi = spec.faceIndices[i]!;
    if (!Number.isInteger(fi) || fi < 0) {
      throw new RangeError(
        `Draft feature faceIndices[${String(i)}] must be a non-negative integer, received ${String(fi)}`,
      );
    }
  }

  const angles: readonly number[] =
    typeof spec.angleRad === 'number' ? [spec.angleRad] : spec.angleRad;
  if (typeof spec.angleRad !== 'number' && angles.length !== spec.faceIndices.length) {
    throw new RangeError(
      `Draft per-face angleRad length (${String(angles.length)}) must match faceIndices length (${String(spec.faceIndices.length)})`,
    );
  }
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i]!;
    if (
      !Number.isFinite(a) ||
      Math.abs(a) <= 1e-9 ||
      Math.abs(a) >= MAX_DRAFT_BUILDER_ANGLE_RAD
    ) {
      throw new RangeError(
        `Draft angleRad must be non-zero finite strictly within (-45°, +45°), received ${String(a)} rad`,
      );
    }
  }

  assertNonZeroVec3('draft.pullDirection', spec.pullDirection);
  validateVec3('draft.neutralPlane.origin', spec.neutralPlane.origin);
  assertNonZeroVec3('draft.neutralPlane.normal', spec.neutralPlane.normal);

  const drafted = kernel.draftFacesShape(
    targetShapeId,
    spec.faceIndices,
    spec.angleRad,
    spec.pullDirection,
    spec.neutralPlane,
  );

  let keep = false;
  try {
    if (!kernel.isValidShape(drafted.shapeId)) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Draft feature produced an invalid or self-intersecting solid',
      );
    }
    const volumeMm3 = kernel.getVolume(drafted.shapeId);
    if (!Number.isFinite(volumeMm3) || volumeMm3 <= 0) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Draft feature produced a zero-volume or inverted solid',
      );
    }
    keep = true;
    return {
      shapeId: drafted.shapeId,
      evolution: drafted.evolution,
      draftedFaceCount: spec.faceIndices.length,
      volumeMm3,
    };
  } finally {
    if (!keep) {
      kernel.releaseShape(drafted.shapeId);
    }
  }
}
