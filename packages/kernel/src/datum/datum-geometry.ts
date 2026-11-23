import type { FeatureId } from '../document/feature-schema.js';
import { validateVec3, type Vec3 } from '../port/brep-kernel.js';
import type { SketchPlaneFrame, SketchPlaneRef } from '../sketch/sketch-schema.js';
import {
  TopologyOperationError,
  type TopoEdgeSelector,
  type TopoFaceSelector,
} from '../topology/topology-naming.js';

/** Analytical 3D datum axis defined by an origin point and unit direction vector (zero WASM handles). */
export interface DatumAxisFrame {
  readonly origin: Vec3;
  readonly direction: Vec3;
}

/** Parametric definition for a zero-handle analytical Datum Plane feature. */
export type DatumPlaneDefinition =
  | {
      readonly kind: 'offsetFromPlane';
      readonly basePlane: SketchPlaneRef;
      /** Signed offset along the base plane normal in canonical mm. */
      readonly offset: number;
      /** Optional normal reversal (keeps right-handed frame by negating yAxis and normal). */
      readonly flipNormal?: boolean | undefined;
    }
  | {
      readonly kind: 'throughThreePoints';
      readonly p1: Vec3;
      readonly p2: Vec3;
      readonly p3: Vec3;
    }
  | {
      readonly kind: 'normalToEdgeAtParam';
      readonly sourceFeatureId: FeatureId;
      readonly edge: TopoEdgeSelector;
      /** Normalized curve parameter in [0, 1] along the edge. */
      readonly normalizedParam: number;
    }
  | {
      readonly kind: 'midPlane';
      readonly planeA: SketchPlaneRef;
      readonly planeB: SketchPlaneRef;
    };

/** Parametric definition for a zero-handle analytical Datum Axis feature. */
export type DatumAxisDefinition =
  | {
      readonly kind: 'twoPoints';
      readonly start: Vec3;
      readonly end: Vec3;
    }
  | {
      readonly kind: 'cylinderFaceAxis';
      readonly sourceFeatureId: FeatureId;
      readonly face: TopoFaceSelector;
    }
  | {
      readonly kind: 'planeIntersection';
      readonly planeA: SketchPlaneRef;
      readonly planeB: SketchPlaneRef;
    };

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function cleanVec3(v: Vec3): Vec3 {
  return [normalizeZero(v[0]), normalizeZero(v[1]), normalizeZero(v[2])];
}

function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function vecSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vecScale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function vecNegate(v: Vec3): Vec3 {
  return [-v[0], -v[1], -v[2]];
}

function vecDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function vecCross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vecNorm(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function normalizeUnit(name: string, v: Vec3): Vec3 {
  validateVec3(name, v);
  const len = vecNorm(v);
  if (len <= 1e-12) {
    throw new RangeError(`${name} must have non-zero length`);
  }
  return cleanVec3([v[0] / len, v[1] / len, v[2] / len]);
}

/**
 * Construct an exact right-handed orthonormal `SketchPlaneFrame` (`normal = cross(xAxis, yAxis)`)
 * from an origin, a plane normal, and an optional preferred X-axis direction.
 */
export function buildPlaneFromNormalAndOrigin(
  origin: Vec3,
  normal: Vec3,
  preferredXAxis?: Vec3,
): SketchPlaneFrame {
  validateVec3('origin', origin);
  const unitNormal = normalizeUnit('normal', normal);

  let xAxis: Vec3 | undefined;
  if (preferredXAxis !== undefined) {
    validateVec3('preferredXAxis', preferredXAxis);
    const projected = vecSub(preferredXAxis, vecScale(unitNormal, vecDot(preferredXAxis, unitNormal)));
    if (vecNorm(projected) > 1e-9) {
      xAxis = normalizeUnit('xAxis', projected);
    }
  }

  if (xAxis === undefined) {
    const ref: Vec3 = Math.abs(unitNormal[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const projected = vecSub(ref, vecScale(unitNormal, vecDot(ref, unitNormal)));
    xAxis = normalizeUnit('xAxis', projected);
  }

  const yAxis = normalizeUnit('yAxis', vecCross(unitNormal, xAxis));

  return {
    origin: cleanVec3(origin),
    xAxis,
    yAxis,
    normal: unitNormal,
  };
}

/** Offset an existing plane frame along its normal with optional normal reversal. */
export function offsetPlaneFrame(
  frame: SketchPlaneFrame,
  offset: number,
  flipNormal = false,
): SketchPlaneFrame {
  if (!Number.isFinite(offset)) {
    throw new RangeError(`Datum plane offset must be a finite number, received ${String(offset)}`);
  }
  const shiftedOrigin = cleanVec3(vecAdd(frame.origin, vecScale(frame.normal, offset)));
  if (!flipNormal) {
    return {
      origin: shiftedOrigin,
      xAxis: cleanVec3(frame.xAxis),
      yAxis: cleanVec3(frame.yAxis),
      normal: cleanVec3(frame.normal),
    };
  }
  // Negating both yAxis and normal preserves exact right-handedness: cross(xAxis, -yAxis) = -normal.
  return {
    origin: shiftedOrigin,
    xAxis: cleanVec3(frame.xAxis),
    yAxis: cleanVec3(vecNegate(frame.yAxis)),
    normal: cleanVec3(vecNegate(frame.normal)),
  };
}

/**
 * Build a right-handed orthonormal plane passing through three non-collinear 3D points,
 * with origin at `p1`, `xAxis` along `p2 - p1`, and `normal` along `cross(p2 - p1, p3 - p1)`.
 */
export function buildPlaneThroughThreePoints(
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
): SketchPlaneFrame {
  validateVec3('p1', p1);
  validateVec3('p2', p2);
  validateVec3('p3', p3);

  const u = vecSub(p2, p1);
  const v = vecSub(p3, p1);
  const lenU = vecNorm(u);
  const lenV = vecNorm(v);
  if (lenU <= 1e-12 || lenV <= 1e-12) {
    throw new RangeError('Datum plane throughThreePoints requires three distinct points');
  }

  const crossUV = vecCross(u, v);
  const crossLen = vecNorm(crossUV);
  if (crossLen <= 1e-9 * lenU * lenV || crossLen <= 1e-12) {
    throw new RangeError('Datum plane throughThreePoints points must not be collinear');
  }

  const xAxis = normalizeUnit('xAxis', u);
  const normal = normalizeUnit('normal', crossUV);
  const yAxis = normalizeUnit('yAxis', vecCross(normal, xAxis));

  return {
    origin: cleanVec3(p1),
    xAxis,
    yAxis,
    normal,
  };
}

/**
 * Construct a DatumAxisFrame passing through two distinct 3D points (`start` -> `end`).
 */
export function buildAxisFromTwoPoints(start: Vec3, end: Vec3): DatumAxisFrame {
  validateVec3('start', start);
  validateVec3('end', end);
  const delta = vecSub(end, start);
  if (vecNorm(delta) <= 1e-12) {
    throw new RangeError('Datum axis twoPoints requires two distinct points');
  }
  return {
    origin: cleanVec3(start),
    direction: normalizeUnit('axis.direction', delta),
  };
}

/**
 * Intersect two non-parallel planes into an exact analytical 3D line (`DatumAxisFrame`).
 * Throws `TopologyOperationError('INVALID_SOLID_OPERATION', ...)` when the planes are parallel.
 */
export function buildPlaneIntersectionAxis(
  planeA: SketchPlaneFrame,
  planeB: SketchPlaneFrame,
): DatumAxisFrame {
  const nA = normalizeUnit('planeA.normal', planeA.normal);
  const nB = normalizeUnit('planeB.normal', planeB.normal);
  const dir = vecCross(nA, nB);
  const dirLen = vecNorm(dir);
  if (dirLen <= 1e-9) {
    throw new TopologyOperationError(
      'INVALID_SOLID_OPERATION',
      'Cannot compute planeIntersection axis for parallel or coplanar planes',
    );
  }

  const unitDir = cleanVec3([dir[0] / dirLen, dir[1] / dirLen, dir[2] / dirLen]);
  const dA = vecDot(nA, planeA.origin);
  const dB = vecDot(nB, planeB.origin);
  const c = vecDot(nA, nB);
  const denom = 1 - c * c;
  const a = (dA - c * dB) / denom;
  const b = (dB - c * dA) / denom;
  const p0 = vecAdd(vecScale(nA, a), vecScale(nB, b));

  // Project midpoint of the two plane origins onto the intersection line for a well-conditioned origin.
  const midOrigins = vecScale(vecAdd(planeA.origin, planeB.origin), 0.5);
  const t = vecDot(vecSub(midOrigins, p0), unitDir);
  const origin = cleanVec3(vecAdd(p0, vecScale(unitDir, t)));

  return { origin, direction: unitDir };
}

/**
 * Construct a mid-plane halfway between two parallel planes, or the angle-bisector plane
 * through the intersection line of two non-parallel planes.
 */
export function buildMidPlaneFrame(
  planeA: SketchPlaneFrame,
  planeB: SketchPlaneFrame,
): SketchPlaneFrame {
  const nA = normalizeUnit('planeA.normal', planeA.normal);
  const nB = normalizeUnit('planeB.normal', planeB.normal);
  const dot = vecDot(nA, nB);

  if (Math.abs(dot) >= 1 - 1e-9) {
    const midOrigin = cleanVec3(vecScale(vecAdd(planeA.origin, planeB.origin), 0.5));
    return buildPlaneFromNormalAndOrigin(midOrigin, nA, planeA.xAxis);
  }

  const intersection = buildPlaneIntersectionAxis(planeA, planeB);
  const alignedNB = dot >= 0 ? nB : vecNegate(nB);
  const bisectorNormal = normalizeUnit('midPlane.normal', vecAdd(nA, alignedNB));
  return buildPlaneFromNormalAndOrigin(intersection.origin, bisectorNormal, intersection.direction);
}
