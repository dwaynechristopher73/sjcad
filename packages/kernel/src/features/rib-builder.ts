import {
  validateVec3,
  type BRepKernel,
  type Offset2DJoinType,
  type RibSideMode,
  type ShapeId,
  type Vec3,
} from '../port/brep-kernel.js';
import { getPrecisionProfile, type PrecisionProfileId } from '../precision/precision-profile.js';
import type { SketchPlaneFrame, Vec2 } from '../sketch/sketch-schema.js';
import type { SketchProfileRegion } from '../sketch/profile-extractor.js';
import { TopologyOperationError, type BRepEvolution } from '../topology/topology-naming.js';

/** Rib extrusion mode relative to the sketch plane. */
export type RibDirectionMode = 'normal' | 'parallel';

/** Specification for a parametric structural Rib feature (`G-03`). */
export interface RibFeatureSpec {
  readonly frame: SketchPlaneFrame;
  /** Open 2D polyline chain on `frame` defining the rib profile (at least 2 points). */
  readonly points2D: readonly Vec2[];
  /** Rib wall thickness in canonical mm (> 0). */
  readonly thicknessMm: number;
  /** Thickness placement relative to the open sketch chain (`'left' | 'right' | 'both'`). */
  readonly side: RibSideMode;
  /** `'normal'` extrudes thickened chain perpendicular to sketch plane; `'parallel'` extrudes web parallel to sketch plane. */
  readonly direction: RibDirectionMode;
  /** Optional explicit extrusion depth in mm (for `'normal'`, or fill depth along `fillDirection2D` for `'parallel'`). */
  readonly depthMm?: number | undefined;
  /** Flip default extrusion direction (negates `frame.normal` in `'normal'` mode or `fillDirection2D` in `'parallel'` mode). */
  readonly flipDirection?: boolean | undefined;
  /** Explicit 2D in-plane fill direction for `'parallel'` web ribs (optional; auto-points toward target CoM). */
  readonly fillDirection2D?: Vec2 | undefined;
  /** Corner join strategy for multi-segment open chains (default `'intersection'`). */
  readonly joinType?: Offset2DJoinType | undefined;
}

/** Output of `buildRibFeature`. */
export interface RibFeatureResult {
  readonly shapeId: ShapeId;
  readonly evolution: BRepEvolution;
  readonly addedVolumeMm3: number;
  readonly totalVolumeMm3: number;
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

function project3DTo2D(frame: SketchPlaneFrame, pt: Vec3): Vec2 {
  const rel = vecSub(pt, frame.origin);
  return [vecDot(rel, frame.xAxis), vecDot(rel, frame.yAxis)];
}

function buildPolygonProfileRegion(pts: readonly Vec2[]): SketchProfileRegion {
  // Compute signed area; enforce CCW outer loop.
  let area2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  const ordered = area2 >= 0 ? pts : [...pts].reverse();
  const signedArea = Math.abs(0.5 * area2);

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const p of ordered) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }

  const segments = ordered.map((start, idx) => ({
    kind: 'line' as const,
    sourceEntityId: `rib-edge-${String(idx)}`,
    start,
    end: ordered[(idx + 1) % ordered.length]!,
  }));

  return {
    id: 'rib-web-profile',
    outerLoop: {
      id: 'rib-web-outer',
      segments,
      signedArea,
      boundingBox2D: { min: [minX, minY], max: [maxX, maxY] },
    },
    holeLoops: [],
    area: signedArea,
    depth: 0,
  };
}

/**
 * Build a structural Rib feature (`G-03`) from an open 2D sketch chain and fuse it cleanly
 * onto `targetShapeId` strictly through `BRepKernel`.
 */
export function buildRibFeature(
  kernel: BRepKernel,
  targetShapeId: ShapeId,
  spec: RibFeatureSpec,
  profileId: PrecisionProfileId = 'machining',
): RibFeatureResult {
  const profile = getPrecisionProfile(profileId);
  validateVec3('rib.frame.origin', spec.frame.origin);
  validateVec3('rib.frame.xAxis', spec.frame.xAxis);
  validateVec3('rib.frame.yAxis', spec.frame.yAxis);
  validateVec3('rib.frame.normal', spec.frame.normal);
  if (spec.points2D.length < 2) {
    throw new RangeError(`Rib requires at least 2 sketch points, received ${String(spec.points2D.length)}`);
  }
  for (let i = 0; i < spec.points2D.length; i++) {
    const p = spec.points2D[i]!;
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      throw new RangeError(`Rib points2D[${String(i)}] must contain finite coordinates`);
    }
  }
  if (!Number.isFinite(spec.thicknessMm) || spec.thicknessMm <= 0) {
    throw new RangeError(
      `Rib thicknessMm must be positive finite, received ${String(spec.thicknessMm)}`,
    );
  }
  if (spec.depthMm !== undefined && (!Number.isFinite(spec.depthMm) || spec.depthMm <= 0)) {
    throw new RangeError(
      `Rib depthMm must be positive finite when provided, received ${String(spec.depthMm)}`,
    );
  }

  const targetVolume = kernel.getVolume(targetShapeId);
  const targetBbox = kernel.getBoundingBox(targetShapeId);
  const targetCom = kernel.getCenterOfMass(targetShapeId);
  const joinType = spec.joinType ?? 'intersection';

  const temps: ShapeId[] = [];
  let resultShapeId: ShapeId | undefined;
  try {
    let ribSolidId: ShapeId;

    if (spec.direction === 'normal') {
      const ribFaceId = kernel.createOpenChainOffsetFace2D(
        spec.frame,
        spec.points2D,
        spec.thicknessMm,
        spec.side,
        joinType,
        profile.wireHealingToleranceMm,
      );
      temps.push(ribFaceId);

      const extDir: Vec3 =
        spec.flipDirection === true ? vecScale(spec.frame.normal, -1) : spec.frame.normal;

      let depth = spec.depthMm;
      if (depth === undefined) {
        // Auto-extend along extDir to meet the far bound of targetShapeId.
        let maxProj = Number.NEGATIVE_INFINITY;
        for (const x of [targetBbox.min[0], targetBbox.max[0]]) {
          for (const y of [targetBbox.min[1], targetBbox.max[1]]) {
            for (const z of [targetBbox.min[2], targetBbox.max[2]]) {
              const p = vecDot(vecSub([x, y, z], spec.frame.origin), extDir);
              if (p > maxProj) maxProj = p;
            }
          }
        }
        if (!Number.isFinite(maxProj) || maxProj <= 1e-6) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            'Rib normal direction points away from target body',
          );
        }
        depth = maxProj;
      }

      ribSolidId = kernel.extrudeShape(ribFaceId, vecScale(extDir, depth));
      temps.push(ribSolidId);
    } else {
      // 'parallel': stiffener web lying in `spec.frame`, extruded across thickness perpendicular to `frame`.
      const firstPt = spec.points2D[0]!;
      const lastPt = spec.points2D[spec.points2D.length - 1]!;
      const chordX = lastPt[0] - firstPt[0];
      const chordY = lastPt[1] - firstPt[1];
      const chordLen = Math.hypot(chordX, chordY);
      if (chordLen <= 1e-9) {
        throw new RangeError('Parallel rib open chain must have distinct start and end points');
      }

      let fillDir: Vec2;
      if (spec.fillDirection2D !== undefined) {
        const len = Math.hypot(spec.fillDirection2D[0], spec.fillDirection2D[1]);
        if (!Number.isFinite(len) || len <= 1e-9) {
          throw new RangeError('Rib fillDirection2D must have non-zero finite length');
        }
        fillDir = [spec.fillDirection2D[0] / len, spec.fillDirection2D[1] / len];
      } else {
        // Default perpendicular to chord pointing toward target body center of mass projected to 2D.
        const perpA: Vec2 = [-chordY / chordLen, chordX / chordLen];
        const mid2D: Vec2 = [0.5 * (firstPt[0] + lastPt[0]), 0.5 * (firstPt[1] + lastPt[1])];
        const com2D = project3DTo2D(spec.frame, targetCom);
        const toComX = com2D[0] - mid2D[0];
        const toComY = com2D[1] - mid2D[1];
        fillDir = toComX * perpA[0] + toComY * perpA[1] >= 0 ? perpA : [-perpA[0], -perpA[1]];
      }
      if (spec.flipDirection === true) {
        fillDir = [-fillDir[0], -fillDir[1]];
      }

      // Compute fill depth from spec.depthMm or projection of target bounding box along fillDir.
      let fillDepth = spec.depthMm;
      if (fillDepth === undefined) {
        const fillDir3D = vecAdd(
          vecScale(spec.frame.xAxis, fillDir[0]),
          vecScale(spec.frame.yAxis, fillDir[1]),
        );
        let maxDelta = 0;
        for (const pt2D of spec.points2D) {
          const p3 = point2DTo3D(spec.frame, pt2D);
          for (const x of [targetBbox.min[0], targetBbox.max[0]]) {
            for (const y of [targetBbox.min[1], targetBbox.max[1]]) {
              for (const z of [targetBbox.min[2], targetBbox.max[2]]) {
                const d = vecDot(vecSub([x, y, z], p3), fillDir3D);
                if (d > maxDelta) maxDelta = d;
              }
            }
          }
        }
        if (maxDelta <= 1e-6) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            'Parallel rib fill direction points away from target body',
          );
        }
        fillDepth = maxDelta;
      }

      // Close open chain behind the rib along fillDir to form the web face polygon.
      const backEnd: Vec2 = [lastPt[0] + fillDepth * fillDir[0], lastPt[1] + fillDepth * fillDir[1]];
      const backStart: Vec2 = [
        firstPt[0] + fillDepth * fillDir[0],
        firstPt[1] + fillDepth * fillDir[1],
      ];
      const polygon2D: Vec2[] = [...spec.points2D, backEnd, backStart];
      const webRegion = buildPolygonProfileRegion(polygon2D);

      const webOriginShift =
        spec.side === 'both'
          ? -0.5 * spec.thicknessMm
          : spec.side === 'right'
            ? -spec.thicknessMm
            : 0;
      const shiftedFrame: SketchPlaneFrame = {
        ...spec.frame,
        origin: vecAdd(spec.frame.origin, vecScale(spec.frame.normal, webOriginShift)),
      };
      const webFaceId = kernel.createPlanarFaceFromProfile(
        shiftedFrame,
        webRegion,
        profile.wireHealingToleranceMm,
      );
      temps.push(webFaceId);

      const rawWebSolid = kernel.extrudeShape(
        webFaceId,
        vecScale(spec.frame.normal, spec.thicknessMm),
      );
      temps.push(rawWebSolid);

      // Clip parallel rib strictly inside targetShapeId's bounding box so the back extension never protrudes.
      const bboxSolid = kernel.createBox({
        width: targetBbox.max[0] - targetBbox.min[0],
        depth: targetBbox.max[1] - targetBbox.min[1],
        height: targetBbox.max[2] - targetBbox.min[2],
        origin: targetBbox.min,
      });
      temps.push(bboxSolid);

      ribSolidId = kernel.booleanIntersect(
        rawWebSolid,
        [bboxSolid],
        profile.booleanFuzzyToleranceMm,
      );
      temps.push(ribSolidId);
    }

    const fused = kernel.booleanOpWithHistory('union', targetShapeId, [ribSolidId], {
      fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
      simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
    });
    temps.push(fused.shapeId);

    if (!kernel.isValidShape(fused.shapeId)) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Rib union produced an invalid solid',
      );
    }

    const totalVolumeMm3 = kernel.getVolume(fused.shapeId);
    const addedVolumeMm3 = totalVolumeMm3 - targetVolume;
    if (!Number.isFinite(addedVolumeMm3) || addedVolumeMm3 <= 1e-9) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Rib did not add positive volume to target body',
      );
    }

    resultShapeId = fused.shapeId;
    return {
      shapeId: resultShapeId,
      evolution: fused.evolution,
      addedVolumeMm3,
      totalVolumeMm3,
    };
  } finally {
    for (const id of temps) {
      if (id !== resultShapeId) {
        kernel.releaseShape(id);
      }
    }
  }
}
