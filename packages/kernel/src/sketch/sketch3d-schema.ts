import type { Vec3 } from '../port/brep-kernel.js';
import type { FeatureId } from '../document/feature-schema.js';
import type { TopoFaceSelector } from '../topology/topology-naming.js';

export type Sketch3DEntityId = string;

/** 3D spatial curve primitives compilable to exact OCCT TopoDS_Edge / TopoDS_Wire (+0 B WASM). */
export type Sketch3DEntity =
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'line3d';
      readonly start: Vec3;
      readonly end: Vec3;
      readonly construction?: boolean | undefined;
    }
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'polyline3d';
      /** Ordered 3D vertices (>= 2; >= 3 when closed); adjacent vertices must be > 1e-6 mm apart. */
      readonly points: readonly Vec3[];
      readonly closed?: boolean | undefined;
      readonly construction?: boolean | undefined;
    }
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'arc3d';
      /** 3 non-collinear points in world mm (start -> mid -> end) via occt.makeArcEdge. */
      readonly start: Vec3;
      readonly mid: Vec3;
      readonly end: Vec3;
      readonly construction?: boolean | undefined;
    }
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'spline3d';
      /** Interpolated C2 cubic B-spline fit points (>= 2; >= 3 when closed/periodic) via occt.interpolatePoints. */
      readonly points: readonly Vec3[];
      readonly closed?: boolean | undefined;
      readonly startTangent?: Vec3 | undefined;
      readonly endTangent?: Vec3 | undefined;
      readonly construction?: boolean | undefined;
    }
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'helix3d';
      /** Exact 3D helical wire via BRepKernel.createHelixWireShape (springs, threads, watch overcoils). */
      readonly origin: Vec3;
      readonly axis: Vec3;
      readonly pitchMm: number;
      readonly heightMm: number;
      readonly radiusMm: number;
      readonly leftHanded?: boolean | undefined;
      readonly construction?: boolean | undefined;
    }
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'curveOnSurface3d';
      /** 3D curve projected/approximated onto a referenced solid face via BRepKernel.createEdgeOnSurfaceShape. */
      readonly targetFeatureId: FeatureId;
      readonly face: TopoFaceSelector;
      readonly points: readonly Vec3[];
      readonly closed?: boolean | undefined;
      readonly construction?: boolean | undefined;
    };

/** Parameters for a parametric 3D Sketch feature (`kind: 'sketch3d'`). */
export interface Sketch3DFeatureParams {
  readonly entities: readonly Sketch3DEntity[];
  /** Optional explicit wire-joining tolerance override in mm; defaults to profile.wireHealingToleranceMm. */
  readonly wireToleranceMm?: number | undefined;
}

/** Packed zero-copy polyline telemetry emitted on EvaluatedFeature for 3D viewport rendering. */
export interface EvaluatedSketch3DSegmentSet {
  /** Packed [x0,y0,z0, x1,y1,z1, ...] world-mm line segments for THREE.LineSegments (primary curves). */
  readonly primarySegmentsMm: Float32Array;
  /** Packed [x0,y0,z0, x1,y1,z1, ...] world-mm line segments for construction curves. */
  readonly constructionSegmentsMm: Float32Array;
  /** Total exact B-Rep arc length of all non-construction edges in canonical mm. */
  readonly totalLengthMm: number;
  /** Number of non-construction B-Rep edges built into the wire/compound. */
  readonly edgeCount: number;
  /** True iff the non-construction edges assemble into a single contiguous TopoDS_Wire. */
  readonly isSingleContiguousWire: boolean;
}

/** Exact analytical circumcircle geometry for a 3-point spatial arc (`EQ-SKETCH-003`). */
export interface Arc3DCircumcircleResult {
  readonly center: Vec3;
  readonly radiusMm: number;
  readonly normal: Vec3;
  readonly sweepAngleRad: number;
  readonly arcLengthMm: number;
}

const MIN_POINT_DISTANCE_MM = 1e-6;
const MIN_ARC_CROSS_MM2 = 1e-9;
const MIN_VECTOR_NORM = 1e-9;

function cloneFiniteVec3(name: string, v: Vec3): Vec3 {
  const [x, y, z] = v;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    throw new RangeError(
      `Sketch3D ${name} must contain finite coordinates, received [${String(x)}, ${String(y)}, ${String(z)}]`,
    );
  }
  return [x, y, z];
}

function assertPositiveFinite(name: string, value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`Sketch3D ${name} must be a positive finite number, received ${String(value)}`);
  }
  return value;
}

function assertNonZeroVec3(name: string, v: Vec3): Vec3 {
  const cloned = cloneFiniteVec3(name, v);
  if (Math.hypot(cloned[0], cloned[1], cloned[2]) <= MIN_VECTOR_NORM) {
    throw new RangeError(`Sketch3D ${name} must be a non-zero vector`);
  }
  return cloned;
}

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

function validatePointChain(
  label: string,
  points: readonly Vec3[],
  closed: boolean,
): readonly Vec3[] {
  const minCount = closed ? 3 : 2;
  if (points.length < minCount) {
    throw new RangeError(
      `Sketch3D ${label} requires at least ${String(minCount)} points, received ${String(points.length)}`,
    );
  }
  const cloned = points.map((pt, idx) => cloneFiniteVec3(`${label}.points[${String(idx)}]`, pt));
  for (let i = 0; i < cloned.length - 1; i++) {
    if (dist3(cloned[i]!, cloned[i + 1]!) <= MIN_POINT_DISTANCE_MM) {
      throw new RangeError(
        `Sketch3D ${label} consecutive points[${String(i)}] and points[${String(i + 1)}] must be > 1e-6 mm apart`,
      );
    }
  }
  if (closed && dist3(cloned[cloned.length - 1]!, cloned[0]!) <= MIN_POINT_DISTANCE_MM) {
    throw new RangeError(
      `Sketch3D ${label} closing segment between last and first point must be > 1e-6 mm`,
    );
  }
  return cloned;
}

function cloneFaceSelector(label: string, face: TopoFaceSelector): TopoFaceSelector {
  if (!Number.isInteger(face.faceIndex) || face.faceIndex < 0) {
    throw new RangeError(
      `Sketch3D ${label}.face.faceIndex must be a non-negative integer, received ${String(face.faceIndex)}`,
    );
  }
  const normalHint = assertNonZeroVec3(`${label}.face.normalHint`, face.normalHint);
  const centroidHint = cloneFiniteVec3(`${label}.face.centroidHint`, face.centroidHint);
  const areaHint =
    face.areaHint !== undefined ? assertPositiveFinite(`${label}.face.areaHint`, face.areaHint) : undefined;
  return {
    ...(face.topoTag !== undefined ? { topoTag: face.topoTag } : {}),
    faceIndex: face.faceIndex,
    normalHint,
    centroidHint,
    ...(areaHint !== undefined ? { areaHint } : {}),
  };
}

/**
 * Compute exact 3D circumcircle center, radius, unit plane normal, swept angle through `mid`,
 * and exact arc length for a 3-point spatial circular arc (`EQ-SKETCH-003`).
 */
export function computeArc3DCircumcircle(
  start: Vec3,
  mid: Vec3,
  end: Vec3,
): Arc3DCircumcircleResult {
  const p1 = cloneFiniteVec3('arc3d.start', start);
  const p2 = cloneFiniteVec3('arc3d.mid', mid);
  const p3 = cloneFiniteVec3('arc3d.end', end);

  const ax = p2[0] - p1[0];
  const ay = p2[1] - p1[1];
  const az = p2[2] - p1[2];
  const bx = p3[0] - p1[0];
  const by = p3[1] - p1[1];
  const bz = p3[2] - p1[2];

  const aLenSq = ax * ax + ay * ay + az * az;
  const bLenSq = bx * bx + by * by + bz * bz;
  const cLen = dist3(p2, p3);
  if (
    Math.sqrt(aLenSq) <= MIN_POINT_DISTANCE_MM ||
    Math.sqrt(bLenSq) <= MIN_POINT_DISTANCE_MM ||
    cLen <= MIN_POINT_DISTANCE_MM
  ) {
    throw new RangeError('Sketch3D arc3d points must be pairwise > 1e-6 mm apart');
  }

  const nx = ay * bz - az * by;
  const ny = az * bx - ax * bz;
  const nz = ax * by - ay * bx;
  const nLenSq = nx * nx + ny * ny + nz * nz;
  const nLen = Math.sqrt(nLenSq);
  if (nLen <= MIN_ARC_CROSS_MM2) {
    throw new RangeError('Sketch3D arc3d points must not be collinear (||(mid-start) x (end-start)|| > 1e-9 mm^2)');
  }

  // C = P1 + (|b|^2 * (n x a) + |a|^2 * (b x n)) / (2 * |n|^2)
  const nxaX = ny * az - nz * ay;
  const nxaY = nz * ax - nx * az;
  const nxaZ = nx * ay - ny * ax;

  const bxnX = by * nz - bz * ny;
  const bxnY = bz * nx - bx * nz;
  const bxnZ = bx * ny - by * nx;

  const denom = 2 * nLenSq;
  const cx = p1[0] + (bLenSq * nxaX + aLenSq * bxnX) / denom;
  const cy = p1[1] + (bLenSq * nxaY + aLenSq * bxnY) / denom;
  const cz = p1[2] + (bLenSq * nxaZ + aLenSq * bxnZ) / denom;
  const center: Vec3 = [cx, cy, cz];

  const r1x = p1[0] - cx;
  const r1y = p1[1] - cy;
  const r1z = p1[2] - cz;
  const radiusMm = Math.hypot(r1x, r1y, r1z);

  const e3x = nx / nLen;
  const e3y = ny / nLen;
  const e3z = nz / nLen;

  const e1x = r1x / radiusMm;
  const e1y = r1y / radiusMm;
  const e1z = r1z / radiusMm;

  const e2x = e3y * e1z - e3z * e1y;
  const e2y = e3z * e1x - e3x * e1z;
  const e2z = e3x * e1y - e3y * e1x;

  const r3x = p3[0] - cx;
  const r3y = p3[1] - cy;
  const r3z = p3[2] - cz;
  const rawAngle = Math.atan2(r3x * e2x + r3y * e2y + r3z * e2z, r3x * e1x + r3y * e1y + r3z * e1z);
  const sweepAngleRad = rawAngle <= 0 ? rawAngle + 2 * Math.PI : rawAngle;

  return {
    center,
    radiusMm,
    normal: [e3x, e3y, e3z],
    sweepAngleRad,
    arcLengthMm: radiusMm * sweepAngleRad,
  };
}

/** Compute exact Euclidean arc length of a 3D polyline in canonical mm (`EQ-SKETCH-003`). */
export function computePolyline3DLength(points: readonly Vec3[], closed = false): number {
  const minCount = closed ? 3 : 2;
  if (points.length < minCount) {
    throw new RangeError(
      `Sketch3D polyline requires at least ${String(minCount)} points, received ${String(points.length)}`,
    );
  }
  const validated = points.map((pt, idx) => cloneFiniteVec3(`polyline3d[${String(idx)}]`, pt));
  let total = 0;
  for (let i = 0; i < validated.length - 1; i++) {
    total += dist3(validated[i]!, validated[i + 1]!);
  }
  if (closed) {
    total += dist3(validated[validated.length - 1]!, validated[0]!);
  }
  return total;
}

/**
 * Compute exact closed-form 3D cylindrical helix arc length in canonical mm (`EQ-SKETCH-003`):
 * `L = (heightMm / pitchMm) * sqrt((2 * pi * radiusMm)^2 + pitchMm^2)`.
 */
export function computeHelix3DArcLength(
  radiusMm: number,
  pitchMm: number,
  heightMm: number,
): number {
  assertPositiveFinite('helix3d.radiusMm', radiusMm);
  assertPositiveFinite('helix3d.pitchMm', pitchMm);
  assertPositiveFinite('helix3d.heightMm', heightMm);
  return (heightMm / pitchMm) * Math.hypot(2 * Math.PI * radiusMm, pitchMm);
}

/** Validate and deep-clone `Sketch3DFeatureParams` in canonical right-handed Z-up mm. */
export function normalizeSketch3DParams(params: Sketch3DFeatureParams): Sketch3DFeatureParams {
  if (params.entities.length === 0) {
    throw new RangeError('Sketch3D requires at least one 3D entity');
  }
  const wireToleranceMm =
    params.wireToleranceMm !== undefined
      ? assertPositiveFinite('wireToleranceMm', params.wireToleranceMm)
      : undefined;

  const seenIds = new Set<string>();
  const entities: Sketch3DEntity[] = params.entities.map((entity) => {
    const id = entity.id.trim();
    if (id.length === 0) {
      throw new RangeError('Sketch3D entity id must be a non-empty string');
    }
    if (seenIds.has(id)) {
      throw new RangeError(`Sketch3D contains duplicate entity id "${id}"`);
    }
    seenIds.add(id);

    const constructionFlag = entity.construction === true ? { construction: true as const } : {};

    switch (entity.kind) {
      case 'line3d': {
        const start = cloneFiniteVec3(`line3d("${id}").start`, entity.start);
        const end = cloneFiniteVec3(`line3d("${id}").end`, entity.end);
        if (dist3(start, end) <= MIN_POINT_DISTANCE_MM) {
          throw new RangeError(`Sketch3D line3d "${id}" length must be > 1e-6 mm`);
        }
        return { id, kind: 'line3d', start, end, ...constructionFlag };
      }

      case 'polyline3d': {
        const closed = entity.closed === true;
        const points = validatePointChain(`polyline3d("${id}")`, entity.points, closed);
        return {
          id,
          kind: 'polyline3d',
          points,
          ...(closed ? { closed: true as const } : {}),
          ...constructionFlag,
        };
      }

      case 'arc3d': {
        computeArc3DCircumcircle(entity.start, entity.mid, entity.end);
        return {
          id,
          kind: 'arc3d',
          start: [entity.start[0], entity.start[1], entity.start[2]],
          mid: [entity.mid[0], entity.mid[1], entity.mid[2]],
          end: [entity.end[0], entity.end[1], entity.end[2]],
          ...constructionFlag,
        };
      }

      case 'spline3d': {
        const closed = entity.closed === true;
        const points = validatePointChain(`spline3d("${id}")`, entity.points, closed);
        const hasStart = entity.startTangent !== undefined;
        const hasEnd = entity.endTangent !== undefined;
        if (hasStart !== hasEnd) {
          throw new RangeError(
            `Sketch3D spline3d "${id}" requires both startTangent and endTangent when specifying end tangents`,
          );
        }
        const startTangent = hasStart
          ? assertNonZeroVec3(`spline3d("${id}").startTangent`, entity.startTangent!)
          : undefined;
        const endTangent = hasEnd
          ? assertNonZeroVec3(`spline3d("${id}").endTangent`, entity.endTangent!)
          : undefined;
        return {
          id,
          kind: 'spline3d',
          points,
          ...(closed ? { closed: true as const } : {}),
          ...(startTangent !== undefined ? { startTangent } : {}),
          ...(endTangent !== undefined ? { endTangent } : {}),
          ...constructionFlag,
        };
      }

      case 'helix3d': {
        const origin = cloneFiniteVec3(`helix3d("${id}").origin`, entity.origin);
        const axis = assertNonZeroVec3(`helix3d("${id}").axis`, entity.axis);
        const pitchMm = assertPositiveFinite(`helix3d("${id}").pitchMm`, entity.pitchMm);
        const heightMm = assertPositiveFinite(`helix3d("${id}").heightMm`, entity.heightMm);
        const radiusMm = assertPositiveFinite(`helix3d("${id}").radiusMm`, entity.radiusMm);
        return {
          id,
          kind: 'helix3d',
          origin,
          axis,
          pitchMm,
          heightMm,
          radiusMm,
          ...(entity.leftHanded === true ? { leftHanded: true as const } : {}),
          ...constructionFlag,
        };
      }

      case 'curveOnSurface3d': {
        const targetFeatureId = entity.targetFeatureId.trim();
        if (targetFeatureId.length === 0) {
          throw new RangeError(
            `Sketch3D curveOnSurface3d "${id}" requires a non-empty targetFeatureId`,
          );
        }
        const closed = entity.closed === true;
        const face = cloneFaceSelector(`curveOnSurface3d("${id}")`, entity.face);
        const points = validatePointChain(`curveOnSurface3d("${id}")`, entity.points, closed);
        return {
          id,
          kind: 'curveOnSurface3d',
          targetFeatureId,
          face,
          points,
          ...(closed ? { closed: true as const } : {}),
          ...constructionFlag,
        };
      }
    }
  });

  return {
    entities,
    ...(wireToleranceMm !== undefined ? { wireToleranceMm } : {}),
  };
}
