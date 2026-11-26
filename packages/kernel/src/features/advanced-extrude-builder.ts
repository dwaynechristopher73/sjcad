import {
  validateVec3,
  type BRepKernel,
  type Offset2DJoinType,
  type ShapeId,
  type StandaloneBooleanOp,
  type ThinWallSide,
  type Vec3,
} from '../port/brep-kernel.js';
import { getPrecisionProfile, type PrecisionProfileId } from '../precision/precision-profile.js';
import type { SketchPlaneFrame, Vec2 } from '../sketch/sketch-schema.js';
import type { SketchProfileRegion } from '../sketch/profile-extractor.js';
import { TopologyOperationError, type BRepEvolution } from '../topology/topology-naming.js';

/** Advanced extrude termination modes (`G-03`). */
export type AdvancedExtrudeExtent =
  | { readonly kind: 'blind'; readonly distanceMm: number }
  | {
      readonly kind: 'upToFace';
      readonly targetShapeId: ShapeId;
      readonly targetFaceIndex: number;
    }
  | { readonly kind: 'upToNext'; readonly targetShapeId: ShapeId }
  | {
      readonly kind: 'offsetFromFace';
      readonly targetShapeId: ShapeId;
      readonly targetFaceIndex: number;
      /** Signed offset along extrusion direction from target face (`< 0` stops short, `> 0` extends past). */
      readonly offsetMm: number;
    };

/** Thin-feature wall specification for annular extrusions. */
export interface ThinExtrudeOptions {
  readonly wallThicknessMm: number;
  readonly side: ThinWallSide;
  readonly joinType?: Offset2DJoinType | undefined;
}

/** Boolean combination mode for an Advanced Extrude. */
export type AdvancedExtrudeOperation = 'new' | 'join' | 'cut' | 'intersect';

/** Full specification for `buildAdvancedExtrude`. */
export interface AdvancedExtrudeSpec {
  readonly frame: SketchPlaneFrame;
  readonly region: SketchProfileRegion;
  readonly extent: AdvancedExtrudeExtent;
  readonly direction?: 'normal' | 'reversed' | undefined;
  /** Optional signed taper angle in canonical SJ Cad radians (via `draftPrismShape`). */
  readonly taperAngleRad?: number | undefined;
  /** Optional thin-walled annular extrusion via `offsetWire2D`. */
  readonly thinFeature?: ThinExtrudeOptions | undefined;
  readonly operation: AdvancedExtrudeOperation;
  /** Target solid for `'join' | 'cut' | 'intersect'` boolean combination. */
  readonly targetShapeId?: ShapeId | undefined;
}

/** Output of `buildAdvancedExtrude`. */
export interface AdvancedExtrudeResult {
  readonly shapeId: ShapeId;
  readonly evolution?: BRepEvolution | undefined;
  readonly volumeMm3: number;
}

function vecDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function vecScale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function vecSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function point2DTo3D(frame: SketchPlaneFrame, pt: Vec2): Vec3 {
  return [
    frame.origin[0] + pt[0] * frame.xAxis[0] + pt[1] * frame.yAxis[0],
    frame.origin[1] + pt[0] * frame.xAxis[1] + pt[1] * frame.yAxis[1],
    frame.origin[2] + pt[0] * frame.xAxis[2] + pt[1] * frame.yAxis[2],
  ];
}

function projectBboxExtentAlongDir(
  bbox: { readonly min: Vec3; readonly max: Vec3 },
  origin: Vec3,
  unitDir: Vec3,
): { readonly minProj: number; readonly maxProj: number } {
  let minProj = Number.POSITIVE_INFINITY;
  let maxProj = Number.NEGATIVE_INFINITY;
  for (const x of [bbox.min[0], bbox.max[0]]) {
    for (const y of [bbox.min[1], bbox.max[1]]) {
      for (const z of [bbox.min[2], bbox.max[2]]) {
        const p = vecDot(vecSub([x, y, z], origin), unitDir);
        if (p < minProj) minProj = p;
        if (p > maxProj) maxProj = p;
      }
    }
  }
  return { minProj, maxProj };
}

function toBooleanOp(op: Exclude<AdvancedExtrudeOperation, 'new'>): StandaloneBooleanOp {
  switch (op) {
    case 'join':
      return 'union';
    case 'cut':
      return 'subtract';
    case 'intersect':
      return 'intersect';
  }
}

/**
 * Build an Advanced Extrude feature (`G-03`) supporting `'blind'`, `'upToFace'` (planar & curved),
 * `'upToNext'`, `'offsetFromFace'`, signed `taperAngleRad`, and `thinFeature` annular profiles,
 * plus `'new' | 'join' | 'cut' | 'intersect'` boolean combination strictly through `BRepKernel`.
 */
export function buildAdvancedExtrude(
  kernel: BRepKernel,
  spec: AdvancedExtrudeSpec,
  profileId: PrecisionProfileId = 'machining',
): AdvancedExtrudeResult {
  const profile = getPrecisionProfile(profileId);
  validateVec3('extrude.frame.origin', spec.frame.origin);
  validateVec3('extrude.frame.xAxis', spec.frame.xAxis);
  validateVec3('extrude.frame.yAxis', spec.frame.yAxis);
  validateVec3('extrude.frame.normal', spec.frame.normal);

  if (spec.operation !== 'new' && spec.targetShapeId === undefined) {
    throw new RangeError(
      `Advanced extrude operation "${spec.operation}" requires a targetShapeId`,
    );
  }
  if (spec.taperAngleRad !== undefined) {
    if (!Number.isFinite(spec.taperAngleRad) || Math.abs(spec.taperAngleRad) >= (85 * Math.PI) / 180) {
      throw new RangeError(
        `Advanced extrude taperAngleRad must be finite within (-85°, +85°), received ${String(spec.taperAngleRad)}`,
      );
    }
  }
  if (spec.extent.kind === 'blind') {
    if (!Number.isFinite(spec.extent.distanceMm) || spec.extent.distanceMm <= 0) {
      throw new RangeError(
        `Blind extrude distanceMm must be positive finite, received ${String(spec.extent.distanceMm)}`,
      );
    }
  } else if (spec.extent.kind === 'offsetFromFace') {
    if (!Number.isFinite(spec.extent.offsetMm)) {
      throw new RangeError(
        `offsetFromFace offsetMm must be finite, received ${String(spec.extent.offsetMm)}`,
      );
    }
  }

  const unitDir: Vec3 =
    spec.direction === 'reversed' ? vecScale(spec.frame.normal, -1) : spec.frame.normal;

  const temps: ShapeId[] = [];
  let resultShapeId: ShapeId | undefined;
  try {
    // 1. Construct base planar profile face (solid or thin-walled annular).
    const profileFaceId =
      spec.thinFeature !== undefined
        ? kernel.createThinProfileFace2D(
            spec.frame,
            spec.region,
            spec.thinFeature.wallThicknessMm,
            spec.thinFeature.side,
            spec.thinFeature.joinType ?? 'arc',
            profile.wireHealingToleranceMm,
          )
        : kernel.createPlanarFaceFromProfile(
            spec.frame,
            spec.region,
            profile.wireHealingToleranceMm,
          );
    temps.push(profileFaceId);

    const buildPrism = (distanceMm: number): ShapeId => {
      const vec = vecScale(unitDir, distanceMm);
      const id =
        spec.taperAngleRad !== undefined && Math.abs(spec.taperAngleRad) > 1e-12
          ? kernel.draftPrismShape(profileFaceId, vec, spec.taperAngleRad)
          : kernel.extrudeShape(profileFaceId, vec);
      temps.push(id);
      return id;
    };

    const pickStartFragment = (fragments: readonly ShapeId[]): ShapeId => {
      let bestId: ShapeId | undefined;
      let bestMinProj = Number.POSITIVE_INFINITY;
      let bestComProj = Number.POSITIVE_INFINITY;
      for (const fragId of fragments) {
        const fBbox = kernel.getBoundingBox(fragId);
        const { minProj } = projectBboxExtentAlongDir(fBbox, spec.frame.origin, unitDir);
        const com = kernel.getCenterOfMass(fragId);
        const comProj = vecDot(vecSub(com, spec.frame.origin), unitDir);
        if (comProj <= 1e-6) {
          continue;
        }
        // Prefer fragment anchored at the start plane (minProj closest to 0), tie-break by smallest comProj.
        const distToStart = Math.abs(minProj);
        if (
          distToStart < bestMinProj - 1e-3 ||
          (Math.abs(distToStart - bestMinProj) <= 1e-3 && comProj < bestComProj)
        ) {
          bestMinProj = distToStart;
          bestComProj = comProj;
          bestId = fragId;
        }
      }
      if (bestId === undefined) {
        throw new TopologyOperationError(
          'INVALID_SOLID_OPERATION',
          'Extrusion extent termination produced no valid solid fragment on the positive side of the sketch plane',
        );
      }
      return bestId;
    };

    // 2. Build the extruded tool solid according to extent mode.
    let toolSolidId: ShapeId;

    if (spec.extent.kind === 'blind') {
      toolSolidId = buildPrism(spec.extent.distanceMm);
    } else if (spec.extent.kind === 'upToFace' || spec.extent.kind === 'offsetFromFace') {
      const targetId = spec.extent.targetShapeId;
      const targetFaceIdx = spec.extent.targetFaceIndex;
      const signedOffsetMm = spec.extent.kind === 'offsetFromFace' ? spec.extent.offsetMm : 0;

      const allFaces = kernel.getFaceDescriptors(targetId);
      if (targetFaceIdx < 0 || targetFaceIdx >= allFaces.length) {
        throw new TopologyOperationError(
          'MISSING_TOPOLOGY_REF',
          `Extrude targetFaceIndex ${String(targetFaceIdx)} is out of bounds (${String(allFaces.length)} faces)`,
        );
      }

      const planarFace = kernel.getPlanarFaces(targetId).find((f) => f.faceIndex === targetFaceIdx);

      if (planarFace !== undefined) {
        const pNormal = planarFace.frame.normal;
        const denom = vecDot(unitDir, pNormal);
        if (Math.abs(denom) <= 1e-6) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            'upToFace target plane is parallel to the extrusion direction (no intersection)',
          );
        }

        const effectiveOrigin = vecAdd(planarFace.frame.origin, vecScale(unitDir, signedOffsetMm));
        const bb2 = spec.region.outerLoop.boundingBox2D;
        const corners2D: readonly Vec2[] = [
          [bb2.min[0], bb2.min[1]],
          [bb2.max[0], bb2.min[1]],
          [bb2.max[0], bb2.max[1]],
          [bb2.min[0], bb2.max[1]],
        ];

        let minD = Number.POSITIVE_INFINITY;
        let maxD = Number.NEGATIVE_INFINITY;
        for (const c2 of corners2D) {
          const c3 = point2DTo3D(spec.frame, c2);
          const d = vecDot(vecSub(effectiveOrigin, c3), pNormal) / denom;
          if (d < minD) minD = d;
          if (d > maxD) maxD = d;
        }

        if (maxD <= 1e-6 || minD <= -1e-6) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            `upToFace target plane lies behind the extrusion start plane (minD=${String(minD)}, maxD=${String(maxD)})`,
          );
        }

        if (Math.abs(maxD - minD) <= 1e-6) {
          // Parallel termination plane: exact height prism.
          toolSolidId = buildPrism(maxD);
        } else {
          // Tilted termination plane: overshoot then split flush against the exact tilted plane `pNormal`.
          const overshoot = maxD + Math.max(2.0, 0.25 * maxD);
          const overshotId = buildPrism(overshoot);
          const frags = kernel.splitShapeWithPlane(overshotId, effectiveOrigin, pNormal);
          temps.push(...frags);
          toolSolidId = pickStartFragment(frags);
        }
      } else {
        // Curved target face (cylinder, cone, sphere, B-spline).
        const extractedFaceId = kernel.extractFaceShape(targetId, targetFaceIdx);
        temps.push(extractedFaceId);

        let effectiveFaceId = extractedFaceId;
        if (Math.abs(signedOffsetMm) > 1e-12) {
          // Shift curved face along extrusion direction for clean signed offsetFromFace semantics.
          effectiveFaceId = kernel.translateShape(
            extractedFaceId,
            vecScale(unitDir, signedOffsetMm),
          );
          temps.push(effectiveFaceId);
        }

        const faceBbox = kernel.getBoundingBox(effectiveFaceId);
        const { maxProj } = projectBboxExtentAlongDir(faceBbox, spec.frame.origin, unitDir);
        if (!Number.isFinite(maxProj) || maxProj <= 1e-6) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            'upToFace curved target face lies behind the extrusion direction',
          );
        }

        const overshoot = maxProj + Math.max(2.0, 0.25 * maxProj);
        const overshotId = buildPrism(overshoot);
        const frags = kernel.splitShapeWithTools(overshotId, [effectiveFaceId]);
        temps.push(...frags);
        if (frags.length < 2) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            'upToFace curved target face does not intersect the extrusion prism',
          );
        }
        toolSolidId = pickStartFragment(frags);
      }
    } else {
      // 'upToNext'
      const targetId = spec.extent.targetShapeId;
      const targetBbox = kernel.getBoundingBox(targetId);
      const { maxProj } = projectBboxExtentAlongDir(targetBbox, spec.frame.origin, unitDir);
      if (!Number.isFinite(maxProj) || maxProj <= 1e-6) {
        throw new TopologyOperationError(
          'INVALID_SOLID_OPERATION',
          'upToNext target body lies behind the extrusion direction',
        );
      }

      const overshoot = maxProj + Math.max(2.0, 0.25 * maxProj);
      const overshotId = buildPrism(overshoot);

      // Verify the extrusion path actually intersects the target body.
      const interId = kernel.booleanIntersect(overshotId, [targetId], profile.booleanFuzzyToleranceMm);
      temps.push(interId);
      const interVol = kernel.isValidShape(interId) ? kernel.getVolume(interId) : 0;
      if (!Number.isFinite(interVol) || interVol <= 1e-9) {
        throw new TopologyOperationError(
          'INVALID_SOLID_OPERATION',
          'upToNext extrusion does not intersect target body',
        );
      }

      if (spec.operation === 'cut') {
        const wallFrags = kernel.unwrapSolids(interId);
        temps.push(...wallFrags);
        toolSolidId = pickStartFragment(wallFrags);
      } else {
        const airCutId = kernel.booleanCut(overshotId, [targetId], profile.booleanFuzzyToleranceMm);
        temps.push(airCutId);
        const airFrags = kernel.unwrapSolids(airCutId);
        temps.push(...airFrags);
        toolSolidId = pickStartFragment(airFrags);
      }
    }

    // 3. Apply boolean operation if requested.
    let finalId: ShapeId;
    let evolution: BRepEvolution | undefined;
    if (spec.operation === 'new') {
      finalId = toolSolidId;
    } else {
      const boolRes = kernel.booleanOpWithHistory(
        toBooleanOp(spec.operation),
        spec.targetShapeId!,
        [toolSolidId],
        {
          fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
          simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
        },
      );
      temps.push(boolRes.shapeId);
      finalId = boolRes.shapeId;
      evolution = boolRes.evolution;
    }

    if (!kernel.isValidShape(finalId)) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Advanced extrude produced an invalid solid',
      );
    }
    const volumeMm3 = kernel.getVolume(finalId);
    if (!Number.isFinite(volumeMm3) || volumeMm3 <= 0) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Advanced extrude produced a degenerate or zero-volume solid',
      );
    }

    resultShapeId = finalId;
    return {
      shapeId: resultShapeId,
      ...(evolution !== undefined ? { evolution } : {}),
      volumeMm3,
    };
  } finally {
    for (const id of temps) {
      if (id !== resultShapeId) {
        kernel.releaseShape(id);
      }
    }
  }
}
