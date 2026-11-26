import type {
  ExtendedSketchConstraint,
  ExtendedSketchEntity,
  SketchArcEntity,
  SketchCircleEntity,
  SketchConstraint,
  SketchConstraintId,
  SketchEntity,
  SketchEntityId,
  SketchLineEntity,
  SketchPointEntity,
  SketchPointId,
  Vec2,
} from './sketch-schema.js';
import { createEllipseSketchPrimitives } from './sketch-schema.js';
import {
  closestParamOnSketchSpline2D,
  discretizeSketchSpline2D,
  evaluateSketchSpline2D,
  getSplinePointIds,
  type M4SketchConstraint,
  type M4SketchData,
  type M4SketchEntity,
  type SketchSplineEntity,
} from './sketch-spline.js';

const TWO_PI = 2 * Math.PI;
const DEFAULT_TOL_MM = 1e-5;
const EPS_LEN = 1e-9;

export type SketchModifyErrorCode =
  | 'INVALID_PARAMETER'
  | 'ENTITY_NOT_FOUND'
  | 'UNSUPPORTED_ENTITY'
  | 'DEGENERATE_GEOMETRY'
  | 'FILLET_RADIUS_TOO_LARGE'
  | 'COLLINEAR_CORNER'
  | 'NO_SHARED_CORNER'
  | 'OFFSET_COLLAPSE';

/** Typed diagnostic error thrown by headless sketch modify operations without mutating input state. */
export class SketchModifyError extends Error {
  readonly code: SketchModifyErrorCode;
  readonly entityIds: readonly SketchEntityId[];

  constructor(
    code: SketchModifyErrorCode,
    message: string,
    entityIds: readonly SketchEntityId[] = [],
  ) {
    super(message);
    this.name = 'SketchModifyError';
    this.code = code;
    this.entityIds = [...entityIds];
  }
}

/** Standard immutable return envelope for all headless M3.4a/M4.1 sketch modify operations. */
export interface SketchModifyResult<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
> {
  readonly sketch: M4SketchData<TEntity, TConstraint>;
  readonly createdEntityIds: readonly SketchEntityId[];
  readonly createdConstraintIds: readonly SketchConstraintId[];
  readonly warnings: readonly string[];
}

export interface CreateStraightSlotOptions {
  readonly idPrefix?: string | undefined;
  readonly construction?: boolean | undefined;
  readonly constrain?: boolean | undefined;
  readonly fixCenters?: boolean | undefined;
  readonly constrainRadius?: boolean | undefined;
}

export interface StraightSlotSketchPrimitives {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
  readonly centerPointIds: readonly [SketchPointId, SketchPointId];
  readonly cornerPointIds: readonly [SketchPointId, SketchPointId, SketchPointId, SketchPointId];
  readonly lineIds: readonly [SketchEntityId, SketchEntityId];
  readonly arcIds: readonly [SketchEntityId, SketchEntityId];
  readonly centerlineId: SketchEntityId;
}

export interface CreateArcSlotOptions {
  readonly idPrefix?: string | undefined;
  readonly construction?: boolean | undefined;
  readonly constrain?: boolean | undefined;
  readonly fixCenter?: boolean | undefined;
  readonly constrainWidth?: boolean | undefined;
}

export interface ArcSlotSketchPrimitives {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
  readonly arcCenterPointId: SketchPointId;
  readonly capCenterPointIds: readonly [SketchPointId, SketchPointId];
  readonly cornerPointIds: readonly [SketchPointId, SketchPointId, SketchPointId, SketchPointId];
  readonly arcIds: readonly [SketchEntityId, SketchEntityId, SketchEntityId, SketchEntityId];
}

export type RegularPolygonMode = 'inscribed' | 'circumscribed';

export interface CreateRegularPolygonOptions {
  readonly idPrefix?: string | undefined;
  readonly mode?: RegularPolygonMode | undefined;
  readonly rotationRad?: number | undefined;
  readonly construction?: boolean | undefined;
  readonly constrain?: boolean | undefined;
  readonly fixCenter?: boolean | undefined;
  readonly constrainRadius?: boolean | undefined;
}

export interface RegularPolygonSketchPrimitives {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
  readonly centerPointId: SketchPointId;
  readonly constructionCircleId: SketchEntityId;
  readonly vertexPointIds: readonly SketchPointId[];
  readonly edgeLineIds: readonly SketchEntityId[];
}

export interface OffsetSketchEntitiesParams {
  readonly entityIds: readonly SketchEntityId[];
  /**
   * Signed perpendicular offset distance in canonical mm.
   * For closed loops and circles, positive expands outward and negative shrinks inward.
   * For open chains, positive shifts along the left normal (-uy, ux).
   */
  readonly distance: number;
  readonly idPrefix?: string | undefined;
  readonly miterLimit?: number | undefined;
  readonly construction?: boolean | undefined;
  readonly weldToleranceMm?: number | undefined;
}

export interface TrimSketchEntityParams {
  readonly entityId: SketchEntityId;
  readonly pickPoint: Vec2;
  readonly idPrefix?: string | undefined;
  readonly toleranceMm?: number | undefined;
}

export interface ExtendSketchEntityParams {
  readonly entityId: SketchEntityId;
  readonly end: 'start' | 'end';
  readonly idPrefix?: string | undefined;
  readonly toleranceMm?: number | undefined;
}

export interface MirrorSketchEntitiesParams {
  readonly entityIds: readonly SketchEntityId[];
  readonly mirrorLineId: SketchEntityId;
  /** Automatically attach `symmetric` constraints between source and mirrored points (default true). */
  readonly constrainSymmetric?: boolean | undefined;
  readonly idPrefix?: string | undefined;
  readonly toleranceMm?: number | undefined;
}

export interface LinearPatternSketchEntitiesParams {
  readonly entityIds: readonly SketchEntityId[];
  readonly direction: Vec2;
  readonly spacing: number;
  /** Total instances including original (>= 2). */
  readonly count: number;
  readonly direction2?: Vec2 | undefined;
  readonly spacing2?: number | undefined;
  readonly count2?: number | undefined;
  readonly coincidenceToleranceMm?: number | undefined;
  readonly idPrefix?: string | undefined;
}

export type CircularSketchPatternSpacing =
  | { readonly kind: 'equalFullCircle' }
  | { readonly kind: 'totalSpan'; readonly totalAngleRad: number }
  | { readonly kind: 'stepAngle'; readonly stepAngleRad: number };

export interface CircularPatternSketchEntitiesParams {
  readonly entityIds: readonly SketchEntityId[];
  readonly center: Vec2;
  /** Total instances including original (>= 2). */
  readonly count: number;
  /** Angular spacing rule (defaults to `{ kind: 'equalFullCircle' }`). */
  readonly spacing?: CircularSketchPatternSpacing | undefined;
  readonly coincidenceToleranceMm?: number | undefined;
  readonly idPrefix?: string | undefined;
}

export interface FilletSketchCornerParams {
  readonly lineAId: SketchEntityId;
  readonly lineBId: SketchEntityId;
  readonly radius: number;
  readonly idPrefix?: string | undefined;
  /** Automatically attach tangent + radius constraints (default true). */
  readonly constrain?: boolean | undefined;
  readonly toleranceMm?: number | undefined;
}

// ---------------------------------------------------------------------------
// Internal deterministic helpers & pure 2D analytic geometry
// ---------------------------------------------------------------------------

function normalizeZero(v: number): number {
  return Object.is(v, -0) ? 0 : v;
}

function mod2Pi(angle: number): number {
  let a = angle % TWO_PI;
  if (a < 0) a += TWO_PI;
  if (a >= TWO_PI - 1e-12) a = 0;
  return a;
}

function dist2(a: Vec2, b: Vec2): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function circlePt(center: Vec2, radius: number, angle: number): Vec2 {
  return [
    normalizeZero(center[0] + radius * Math.cos(angle)),
    normalizeZero(center[1] + radius * Math.sin(angle)),
  ];
}

function assertFiniteVec2(label: string, v: Vec2): void {
  if (!Number.isFinite(v[0]) || !Number.isFinite(v[1])) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      `${label} must have finite coordinates, received [${String(v[0])}, ${String(v[1])}]`,
    );
  }
}

function assertPositiveFinite(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      `${label} must be a positive finite number, received ${String(value)}`,
    );
  }
}

function cloneEntity<TEntity extends M4SketchEntity>(entity: TEntity): TEntity {
  return { ...entity };
}

function cloneConstraint<TConstraint extends M4SketchConstraint>(
  constraint: TConstraint,
): TConstraint {
  return { ...constraint };
}

function cloneSketchData<
  TEntity extends M4SketchEntity,
  TConstraint extends M4SketchConstraint,
>(sketch: M4SketchData<TEntity, TConstraint>): M4SketchData<TEntity, TConstraint> {
  return {
    plane: sketch.plane,
    entities: sketch.entities.map(cloneEntity),
    constraints: sketch.constraints.map(cloneConstraint),
  };
}

class DeterministicIdAllocator {
  readonly #usedEntityIds: Set<SketchEntityId>;
  readonly #usedConstraintIds: Set<SketchConstraintId>;
  readonly #entityCounters = new Map<string, number>();
  readonly #constraintCounters = new Map<string, number>();

  constructor(
    entities: readonly M4SketchEntity[],
    constraints: readonly M4SketchConstraint[],
  ) {
    this.#usedEntityIds = new Set(entities.map((e) => e.id));
    this.#usedConstraintIds = new Set(constraints.map((c) => c.id));
  }

  allocEntity(base: string): SketchEntityId {
    let idx = this.#entityCounters.get(base) ?? 0;
    while (true) {
      const candidate = `${base}-${String(idx)}`;
      idx += 1;
      if (!this.#usedEntityIds.has(candidate)) {
        this.#usedEntityIds.add(candidate);
        this.#entityCounters.set(base, idx);
        return candidate;
      }
    }
  }

  allocConstraint(base: string): SketchConstraintId {
    let idx = this.#constraintCounters.get(base) ?? 0;
    while (true) {
      const candidate = `${base}-${String(idx)}`;
      idx += 1;
      if (!this.#usedConstraintIds.has(candidate)) {
        this.#usedConstraintIds.add(candidate);
        this.#constraintCounters.set(base, idx);
        return candidate;
      }
    }
  }
}

function buildPointMap(
  entities: readonly M4SketchEntity[],
): Map<SketchPointId, SketchPointEntity> {
  const map = new Map<SketchPointId, SketchPointEntity>();
  for (const e of entities) {
    if (e.kind === 'point') {
      map.set(e.id, e);
    }
  }
  return map;
}

function getPointVec(
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity>,
  id: SketchPointId,
  contextId: SketchEntityId,
): Vec2 {
  const p = pointMap.get(id);
  if (p === undefined) {
    throw new SketchModifyError(
      'ENTITY_NOT_FOUND',
      `Referenced sketch point "${id}" not found for entity "${contextId}"`,
      [contextId, id],
    );
  }
  return [p.x, p.y];
}

function constraintReferencesAny(
  c: M4SketchConstraint,
  ids: ReadonlySet<SketchEntityId>,
): boolean {
  switch (c.kind) {
    case 'coincident':
    case 'horizontalDistance':
    case 'verticalDistance':
      return ids.has(c.pointAId) || ids.has(c.pointBId);
    case 'fix':
      return ids.has(c.pointId);
    case 'horizontal':
    case 'vertical':
      return (
        (c.entityId !== undefined && ids.has(c.entityId)) ||
        (c.pointAId !== undefined && ids.has(c.pointAId)) ||
        (c.pointBId !== undefined && ids.has(c.pointBId))
      );
    case 'parallel':
    case 'perpendicular':
    case 'angle':
    case 'collinear':
      return ids.has(c.lineAId) || ids.has(c.lineBId);
    case 'tangent':
    case 'equal':
    case 'concentric':
    case 'g2':
      return ids.has(c.entityAId) || ids.has(c.entityBId);
    case 'midpoint':
    case 'pointOnLine':
      return ids.has(c.pointId) || ids.has(c.lineId);
    case 'pointOnCircle':
      return ids.has(c.pointId) || ids.has(c.circleOrArcId);
    case 'distance':
      return ids.has(c.pointAId) || ids.has(c.targetId);
    case 'radius':
    case 'diameter':
      return ids.has(c.entityId);
    case 'symmetric':
      return ids.has(c.pointAId) || ids.has(c.pointBId) || ids.has(c.mirrorLineId);
  }
}

function collectReferencedPointIds(entity: M4SketchEntity): readonly SketchPointId[] {
  switch (entity.kind) {
    case 'point':
      return [entity.id];
    case 'line':
      return [entity.startPointId, entity.endPointId];
    case 'circle':
    case 'ellipse':
      return [entity.centerPointId];
    case 'arc':
      return [entity.centerPointId, entity.startPointId, entity.endPointId];
    case 'spline':
      return getSplinePointIds(entity);
  }
}

function isPointReferencedByAny(
  entities: readonly M4SketchEntity[],
  pointId: SketchPointId,
  excludeEntityIds?: ReadonlySet<SketchEntityId>,
): boolean {
  for (const e of entities) {
    if (e.kind === 'point') continue;
    if (excludeEntityIds?.has(e.id) === true) continue;
    if (collectReferencedPointIds(e).includes(pointId)) {
      return true;
    }
  }
  return false;
}

interface CanonicalArc {
  readonly center: Vec2;
  readonly radius: number;
  /** CCW start angle in [0, 2π). */
  readonly ccwStartAngle: number;
  /** CCW sweep in (0, 2π). */
  readonly ccwSweep: number;
  readonly startPt: Vec2;
  readonly endPt: Vec2;
}

function canonicalizeArc(
  arc: SketchArcEntity,
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity>,
): CanonicalArc {
  const center = getPointVec(pointMap, arc.centerPointId, arc.id);
  const rawStart = getPointVec(pointMap, arc.startPointId, arc.id);
  const rawEnd = getPointVec(pointMap, arc.endPointId, arc.id);
  const ccwStartPt = arc.ccw ? rawStart : rawEnd;
  const ccwEndPt = arc.ccw ? rawEnd : rawStart;
  const ccwStartAngle = mod2Pi(Math.atan2(ccwStartPt[1] - center[1], ccwStartPt[0] - center[0]));
  const ccwEndAngle = mod2Pi(Math.atan2(ccwEndPt[1] - center[1], ccwEndPt[0] - center[0]));
  let ccwSweep = ccwEndAngle - ccwStartAngle;
  while (ccwSweep <= 0) ccwSweep += TWO_PI;
  while (ccwSweep > TWO_PI) ccwSweep -= TWO_PI;
  return {
    center,
    radius: arc.radius,
    ccwStartAngle,
    ccwSweep,
    startPt: rawStart,
    endPt: rawEnd,
  };
}

function pointOnLineSegmentParam(p0: Vec2, p1: Vec2, pt: Vec2, tol: number): number | null {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const len = Math.hypot(dx, dy);
  if (len <= EPS_LEN) return null;
  const t = ((pt[0] - p0[0]) * dx + (pt[1] - p0[1]) * dy) / (len * len);
  const tTol = tol / len;
  if (t < -tTol || t > 1 + tTol) return null;
  const tc = Math.max(0, Math.min(1, t));
  const px = p0[0] + tc * dx;
  const py = p0[1] + tc * dy;
  if (Math.hypot(pt[0] - px, pt[1] - py) > tol) return null;
  return tc;
}

function pointOnArcOffset(arc: CanonicalArc, pt: Vec2, tol: number): number | null {
  const rDist = dist2(arc.center, pt);
  if (Math.abs(rDist - arc.radius) > tol) return null;
  const ang = mod2Pi(Math.atan2(pt[1] - arc.center[1], pt[0] - arc.center[0]));
  let u = ang - arc.ccwStartAngle;
  while (u < 0) u += TWO_PI;
  while (u >= TWO_PI) u -= TWO_PI;
  const angTol = tol / Math.max(arc.radius, EPS_LEN);
  if (u <= arc.ccwSweep + angTol) {
    return Math.max(0, Math.min(arc.ccwSweep, u));
  }
  if (TWO_PI - u <= angTol) {
    return 0;
  }
  return null;
}

function intersectInfiniteLines(
  a0: Vec2,
  a1: Vec2,
  b0: Vec2,
  b1: Vec2,
): { readonly point: Vec2; readonly ta: number; readonly tb: number } | null {
  const dax = a1[0] - a0[0];
  const day = a1[1] - a0[1];
  const dbx = b1[0] - b0[0];
  const dby = b1[1] - b0[1];
  const la = Math.hypot(dax, day);
  const lb = Math.hypot(dbx, dby);
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) <= 1e-12 * Math.max(la * lb, 1e-12)) {
    return null;
  }
  const rx = b0[0] - a0[0];
  const ry = b0[1] - a0[1];
  const ta = (rx * dby - ry * dbx) / denom;
  const tb = (rx * day - ry * dax) / denom;
  return {
    point: [normalizeZero(a0[0] + ta * dax), normalizeZero(a0[1] + ta * day)],
    ta,
    tb,
  };
}

function intersectInfiniteLineCircle(
  p0: Vec2,
  p1: Vec2,
  center: Vec2,
  radius: number,
  tol: number,
): Vec2[] {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const A = dx * dx + dy * dy;
  if (A <= EPS_LEN * EPS_LEN) return [];
  const ax = p0[0] - center[0];
  const ay = p0[1] - center[1];
  const B = 2 * (ax * dx + ay * dy);
  const C = ax * ax + ay * ay - radius * radius;
  const disc = B * B - 4 * A * C;
  const pts: Vec2[] = [];
  if (disc >= 0) {
    const s = Math.sqrt(disc);
    const t1 = (-B - s) / (2 * A);
    const t2 = (-B + s) / (2 * A);
    pts.push([normalizeZero(p0[0] + t1 * dx), normalizeZero(p0[1] + t1 * dy)]);
    if (s > 1e-12 * A) {
      pts.push([normalizeZero(p0[0] + t2 * dx), normalizeZero(p0[1] + t2 * dy)]);
    }
  } else {
    const tClosest = -B / (2 * A);
    const pt: Vec2 = [normalizeZero(p0[0] + tClosest * dx), normalizeZero(p0[1] + tClosest * dy)];
    if (Math.abs(dist2(pt, center) - radius) <= tol) {
      pts.push(pt);
    }
  }
  return pts;
}

function intersectCircles(
  c1: Vec2,
  r1: number,
  c2: Vec2,
  r2: number,
  tol: number,
): Vec2[] {
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const d = Math.hypot(dx, dy);
  if (d <= tol || d > r1 + r2 + tol || d < Math.abs(r1 - r2) - tol) {
    return [];
  }
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const hSq = r1 * r1 - a * a;
  const ux = dx / d;
  const uy = dy / d;
  const mx = c1[0] + a * ux;
  const my = c1[1] + a * uy;
  if (hSq <= 0) {
    return [[normalizeZero(mx), normalizeZero(my)]];
  }
  const h = Math.sqrt(hSq);
  return [
    [normalizeZero(mx - h * uy), normalizeZero(my + h * ux)],
    [normalizeZero(mx + h * uy), normalizeZero(my - h * ux)],
  ];
}

function dedupeSorted(values: readonly number[], eps: number): number[] {
  if (values.length === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [sorted[0]!];
  for (let i = 1; i < sorted.length; i++) {
    const v = sorted[i]!;
    if (v - out[out.length - 1]! > eps) {
      out.push(v);
    }
  }
  return out;
}

function computeBoundedCurveIntersections(
  target: SketchLineEntity | SketchArcEntity | SketchCircleEntity,
  cutter: SketchLineEntity | SketchArcEntity | SketchCircleEntity,
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity>,
  tol: number,
): Vec2[] {
  const candidates: Vec2[] = [];

  if (target.kind === 'line' && cutter.kind === 'line') {
    const a0 = getPointVec(pointMap, target.startPointId, target.id);
    const a1 = getPointVec(pointMap, target.endPointId, target.id);
    const b0 = getPointVec(pointMap, cutter.startPointId, cutter.id);
    const b1 = getPointVec(pointMap, cutter.endPointId, cutter.id);
    const hit = intersectInfiniteLines(a0, a1, b0, b1);
    if (hit !== null) {
      candidates.push(hit.point);
    }
    candidates.push(b0, b1);
  } else if (target.kind === 'line' && (cutter.kind === 'circle' || cutter.kind === 'arc')) {
    const a0 = getPointVec(pointMap, target.startPointId, target.id);
    const a1 = getPointVec(pointMap, target.endPointId, target.id);
    const cCenter = getPointVec(pointMap, cutter.centerPointId, cutter.id);
    candidates.push(...intersectInfiniteLineCircle(a0, a1, cCenter, cutter.radius, tol));
    if (cutter.kind === 'arc') {
      candidates.push(
        getPointVec(pointMap, cutter.startPointId, cutter.id),
        getPointVec(pointMap, cutter.endPointId, cutter.id),
      );
    }
  } else if ((target.kind === 'circle' || target.kind === 'arc') && cutter.kind === 'line') {
    const tCenter = getPointVec(pointMap, target.centerPointId, target.id);
    const b0 = getPointVec(pointMap, cutter.startPointId, cutter.id);
    const b1 = getPointVec(pointMap, cutter.endPointId, cutter.id);
    candidates.push(...intersectInfiniteLineCircle(b0, b1, tCenter, target.radius, tol));
    candidates.push(b0, b1);
  } else if (
    (target.kind === 'circle' || target.kind === 'arc') &&
    (cutter.kind === 'circle' || cutter.kind === 'arc')
  ) {
    const tCenter = getPointVec(pointMap, target.centerPointId, target.id);
    const cCenter = getPointVec(pointMap, cutter.centerPointId, cutter.id);
    candidates.push(...intersectCircles(tCenter, target.radius, cCenter, cutter.radius, tol));
    if (cutter.kind === 'arc') {
      candidates.push(
        getPointVec(pointMap, cutter.startPointId, cutter.id),
        getPointVec(pointMap, cutter.endPointId, cutter.id),
      );
    }
  }

  const isOnEntity = (
    ent: SketchLineEntity | SketchArcEntity | SketchCircleEntity,
    pt: Vec2,
  ): boolean => {
    if (ent.kind === 'line') {
      const p0 = getPointVec(pointMap, ent.startPointId, ent.id);
      const p1 = getPointVec(pointMap, ent.endPointId, ent.id);
      return pointOnLineSegmentParam(p0, p1, pt, tol) !== null;
    }
    if (ent.kind === 'arc') {
      return pointOnArcOffset(canonicalizeArc(ent, pointMap), pt, tol) !== null;
    }
    const c = getPointVec(pointMap, ent.centerPointId, ent.id);
    return Math.abs(dist2(c, pt) - ent.radius) <= tol;
  };

  return candidates.filter((pt) => isOnEntity(target, pt) && isOnEntity(cutter, pt));
}

// ---------------------------------------------------------------------------
// 1. Parametric Slot & Regular Polygon Generators (S-03)
// ---------------------------------------------------------------------------

/**
 * Construct a parametric straight stadium slot out of canonical constrained primitives:
 * 2 parallel lines + 2 tangent semicircular arcs + construction centerline,
 * with exact zero-redundancy constraints (4 shared-endpoint tangents + 1 equal-radius).
 */
export function createStraightSlotPrimitives(
  startCenter: Vec2,
  endCenter: Vec2,
  width: number,
  options?: CreateStraightSlotOptions,
): StraightSlotSketchPrimitives {
  assertFiniteVec2('Slot startCenter', startCenter);
  assertFiniteVec2('Slot endCenter', endCenter);
  assertPositiveFinite('Slot width', width);

  const dx = endCenter[0] - startCenter[0];
  const dy = endCenter[1] - startCenter[1];
  const centerDist = Math.hypot(dx, dy);
  if (centerDist <= EPS_LEN) {
    throw new SketchModifyError(
      'DEGENERATE_GEOMETRY',
      'Straight slot startCenter and endCenter must be distinct points',
    );
  }

  const ux = dx / centerDist;
  const uy = dy / centerDist;
  const nx = -uy;
  const ny = ux;
  const radius = 0.5 * width;

  const prefix = options?.idPrefix?.trim() || 'slot';
  const construction = options?.construction ?? false;
  const constrain = options?.constrain ?? true;

  const c1Id = `${prefix}-c0`;
  const c2Id = `${prefix}-c1`;
  const p0Id = `${prefix}-p0`;
  const p1Id = `${prefix}-p1`;
  const p2Id = `${prefix}-p2`;
  const p3Id = `${prefix}-p3`;
  const lBottomId = `${prefix}-l0`;
  const lTopId = `${prefix}-l1`;
  const arcEndId = `${prefix}-a0`;
  const arcStartId = `${prefix}-a1`;
  const centerlineId = `${prefix}-cl`;

  const entities: SketchEntity[] = [
    { id: c1Id, kind: 'point', x: normalizeZero(startCenter[0]), y: normalizeZero(startCenter[1]), construction: true },
    { id: c2Id, kind: 'point', x: normalizeZero(endCenter[0]), y: normalizeZero(endCenter[1]), construction: true },
    {
      id: p0Id,
      kind: 'point',
      x: normalizeZero(startCenter[0] - radius * nx),
      y: normalizeZero(startCenter[1] - radius * ny),
      construction,
    },
    {
      id: p1Id,
      kind: 'point',
      x: normalizeZero(endCenter[0] - radius * nx),
      y: normalizeZero(endCenter[1] - radius * ny),
      construction,
    },
    {
      id: p2Id,
      kind: 'point',
      x: normalizeZero(endCenter[0] + radius * nx),
      y: normalizeZero(endCenter[1] + radius * ny),
      construction,
    },
    {
      id: p3Id,
      kind: 'point',
      x: normalizeZero(startCenter[0] + radius * nx),
      y: normalizeZero(startCenter[1] + radius * ny),
      construction,
    },
    { id: lBottomId, kind: 'line', startPointId: p0Id, endPointId: p1Id, construction },
    {
      id: arcEndId,
      kind: 'arc',
      centerPointId: c2Id,
      startPointId: p1Id,
      endPointId: p2Id,
      radius,
      ccw: true,
      construction,
    },
    { id: lTopId, kind: 'line', startPointId: p2Id, endPointId: p3Id, construction },
    {
      id: arcStartId,
      kind: 'arc',
      centerPointId: c1Id,
      startPointId: p3Id,
      endPointId: p0Id,
      radius,
      ccw: true,
      construction,
    },
    { id: centerlineId, kind: 'line', startPointId: c1Id, endPointId: c2Id, construction: true },
  ];

  const constraints: SketchConstraint[] = [];
  if (constrain) {
    constraints.push(
      { id: `${prefix}-c-tan0`, kind: 'tangent', entityAId: lBottomId, entityBId: arcEndId, driving: true },
      { id: `${prefix}-c-tan1`, kind: 'tangent', entityAId: lTopId, entityBId: arcEndId, driving: true },
      { id: `${prefix}-c-tan2`, kind: 'tangent', entityAId: lTopId, entityBId: arcStartId, driving: true },
      { id: `${prefix}-c-tan3`, kind: 'tangent', entityAId: lBottomId, entityBId: arcStartId, driving: true },
      { id: `${prefix}-c-eq`, kind: 'equal', entityAId: arcStartId, entityBId: arcEndId, driving: true },
    );
  }
  if (options?.fixCenters === true) {
    constraints.push(
      { id: `${prefix}-c-fix0`, kind: 'fix', pointId: c1Id, x: startCenter[0], y: startCenter[1], driving: true },
      { id: `${prefix}-c-fix1`, kind: 'fix', pointId: c2Id, x: endCenter[0], y: endCenter[1], driving: true },
    );
  }
  if (options?.constrainRadius === true) {
    constraints.push({
      id: `${prefix}-c-rad`,
      kind: 'radius',
      entityId: arcStartId,
      value: radius,
      driving: true,
    });
  }

  return {
    entities,
    constraints,
    centerPointIds: [c1Id, c2Id],
    cornerPointIds: [p0Id, p1Id, p2Id, p3Id],
    lineIds: [lBottomId, lTopId],
    arcIds: [arcEndId, arcStartId],
    centerlineId,
  };
}

/**
 * Construct a parametric curved arc slot out of 4 tangent circular arcs
 * (outer concentric arc, inner concentric arc, and 2 semicircular end caps) + construction centerline arc.
 */
export function createArcSlotPrimitives(
  arcCenter: Vec2,
  centerlineRadius: number,
  startAngleRad: number,
  sweepAngleRad: number,
  width: number,
  options?: CreateArcSlotOptions,
): ArcSlotSketchPrimitives {
  assertFiniteVec2('Arc slot center', arcCenter);
  assertPositiveFinite('Arc slot centerlineRadius', centerlineRadius);
  assertPositiveFinite('Arc slot width', width);
  if (!Number.isFinite(startAngleRad) || !Number.isFinite(sweepAngleRad)) {
    throw new SketchModifyError('INVALID_PARAMETER', 'Arc slot angles must be finite');
  }
  const absSweep = Math.abs(sweepAngleRad);
  if (absSweep <= 1e-4 || absSweep >= TWO_PI - 1e-3) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      `Arc slot sweepAngleRad magnitude must be strictly in (1e-4, 2π - 1e-3), received ${String(sweepAngleRad)}`,
    );
  }
  const capRadius = 0.5 * width;
  const innerRadius = centerlineRadius - capRadius;
  const outerRadius = centerlineRadius + capRadius;
  if (innerRadius <= 1e-4) {
    throw new SketchModifyError(
      'DEGENERATE_GEOMETRY',
      `Arc slot width (${String(width)}) must be strictly less than 2 * centerlineRadius (${String(2 * centerlineRadius)})`,
    );
  }

  // Canonicalize sweep to CCW [a0, a1] so outer boundary is always strictly CCW.
  const a0 = sweepAngleRad > 0 ? startAngleRad : startAngleRad + sweepAngleRad;
  const a1 = sweepAngleRad > 0 ? startAngleRad + sweepAngleRad : startAngleRad;

  const prefix = options?.idPrefix?.trim() || 'arcslot';
  const construction = options?.construction ?? false;
  const constrain = options?.constrain ?? true;

  const oId = `${prefix}-o`;
  const c1Id = `${prefix}-c0`;
  const c2Id = `${prefix}-c1`;
  const p0Id = `${prefix}-p0`; // outer start
  const p1Id = `${prefix}-p1`; // outer end
  const p2Id = `${prefix}-p2`; // inner end
  const p3Id = `${prefix}-p3`; // inner start

  const arcOuterId = `${prefix}-a0`;
  const arcCapEndId = `${prefix}-a1`;
  const arcInnerId = `${prefix}-a2`;
  const arcCapStartId = `${prefix}-a3`;

  const c1Pt = circlePt(arcCenter, centerlineRadius, a0);
  const c2Pt = circlePt(arcCenter, centerlineRadius, a1);
  const p0Pt = circlePt(arcCenter, outerRadius, a0);
  const p1Pt = circlePt(arcCenter, outerRadius, a1);
  const p2Pt = circlePt(arcCenter, innerRadius, a1);
  const p3Pt = circlePt(arcCenter, innerRadius, a0);

  const entities: SketchEntity[] = [
    { id: oId, kind: 'point', x: normalizeZero(arcCenter[0]), y: normalizeZero(arcCenter[1]), construction: true },
    { id: c1Id, kind: 'point', x: c1Pt[0], y: c1Pt[1], construction: true },
    { id: c2Id, kind: 'point', x: c2Pt[0], y: c2Pt[1], construction: true },
    { id: p0Id, kind: 'point', x: p0Pt[0], y: p0Pt[1], construction },
    { id: p1Id, kind: 'point', x: p1Pt[0], y: p1Pt[1], construction },
    { id: p2Id, kind: 'point', x: p2Pt[0], y: p2Pt[1], construction },
    { id: p3Id, kind: 'point', x: p3Pt[0], y: p3Pt[1], construction },
    {
      id: arcOuterId,
      kind: 'arc',
      centerPointId: oId,
      startPointId: p0Id,
      endPointId: p1Id,
      radius: outerRadius,
      ccw: true,
      construction,
    },
    {
      id: arcCapEndId,
      kind: 'arc',
      centerPointId: c2Id,
      startPointId: p1Id,
      endPointId: p2Id,
      radius: capRadius,
      ccw: true,
      construction,
    },
    {
      id: arcInnerId,
      kind: 'arc',
      centerPointId: oId,
      startPointId: p2Id,
      endPointId: p3Id,
      radius: innerRadius,
      ccw: false,
      construction,
    },
    {
      id: arcCapStartId,
      kind: 'arc',
      centerPointId: c1Id,
      startPointId: p3Id,
      endPointId: p0Id,
      radius: capRadius,
      ccw: true,
      construction,
    },
  ];

  // Exact zero-redundancy constraint set: 4 concentric/tangent arcs yield 8 internal radial eqs
  // + 4 shared-endpoint tangents = 12 independent eqs on 18 vars (exact 6 free DOFs: Ox, Oy, θ0, Δθ, Rc, r).
  const constraints: SketchConstraint[] = [];
  if (constrain) {
    constraints.push(
      { id: `${prefix}-c-tan0`, kind: 'tangent', entityAId: arcOuterId, entityBId: arcCapEndId, driving: true },
      { id: `${prefix}-c-tan1`, kind: 'tangent', entityAId: arcCapEndId, entityBId: arcInnerId, driving: true },
      { id: `${prefix}-c-tan2`, kind: 'tangent', entityAId: arcInnerId, entityBId: arcCapStartId, driving: true },
      { id: `${prefix}-c-tan3`, kind: 'tangent', entityAId: arcCapStartId, entityBId: arcOuterId, driving: true },
    );
  }
  if (options?.fixCenter === true) {
    constraints.push({
      id: `${prefix}-c-fix`,
      kind: 'fix',
      pointId: oId,
      x: arcCenter[0],
      y: arcCenter[1],
      driving: true,
    });
  }
  if (options?.constrainWidth === true) {
    constraints.push({
      id: `${prefix}-c-capr`,
      kind: 'radius',
      entityId: arcCapStartId,
      value: capRadius,
      driving: true,
    });
  }

  return {
    entities,
    constraints,
    arcCenterPointId: oId,
    capCenterPointIds: [c1Id, c2Id],
    cornerPointIds: [p0Id, p1Id, p2Id, p3Id],
    arcIds: [arcOuterId, arcCapEndId, arcInnerId, arcCapStartId],
  };
}

/**
 * Construct a parametric regular N-gon (`N >= 3`, inscribed or circumscribed)
 * out of canonical CCW lines + construction circle + exact zero-redundancy constraints
 * (`N` pointOnCircle/tangent + `N - 1` equal-length constraints).
 */
export function createRegularPolygonPrimitives(
  center: Vec2,
  sides: number,
  radius: number,
  options?: CreateRegularPolygonOptions,
): RegularPolygonSketchPrimitives {
  assertFiniteVec2('Regular polygon center', center);
  assertPositiveFinite('Regular polygon radius', radius);
  if (!Number.isInteger(sides) || sides < 3 || sides > 256) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      `Regular polygon sides must be an integer in [3, 256], received ${String(sides)}`,
    );
  }
  const rotationRad = options?.rotationRad ?? 0;
  if (!Number.isFinite(rotationRad)) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      `Regular polygon rotationRad must be finite, received ${String(rotationRad)}`,
    );
  }

  const mode: RegularPolygonMode = options?.mode ?? 'inscribed';
  const prefix = options?.idPrefix?.trim() || 'poly';
  const construction = options?.construction ?? false;
  const constrain = options?.constrain ?? true;

  const vertexRadius = mode === 'inscribed' ? radius : radius / Math.cos(Math.PI / sides);
  const centerPointId = `${prefix}-c`;
  const constructionCircleId = `${prefix}-circ`;

  const entities: SketchEntity[] = [
    {
      id: centerPointId,
      kind: 'point',
      x: normalizeZero(center[0]),
      y: normalizeZero(center[1]),
      construction: true,
    },
    {
      id: constructionCircleId,
      kind: 'circle',
      centerPointId,
      radius,
      construction: true,
    },
  ];

  const vertexPointIds: SketchPointId[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = rotationRad + (TWO_PI * i) / sides;
    const pt = circlePt(center, vertexRadius, angle);
    const pid = `${prefix}-p${String(i)}`;
    vertexPointIds.push(pid);
    entities.push({
      id: pid,
      kind: 'point',
      x: pt[0],
      y: pt[1],
      construction,
    });
  }

  const edgeLineIds: SketchEntityId[] = [];
  for (let i = 0; i < sides; i++) {
    const lid = `${prefix}-l${String(i)}`;
    edgeLineIds.push(lid);
    entities.push({
      id: lid,
      kind: 'line',
      startPointId: vertexPointIds[i]!,
      endPointId: vertexPointIds[(i + 1) % sides]!,
      construction,
    });
  }

  const constraints: SketchConstraint[] = [];
  if (constrain) {
    if (mode === 'inscribed') {
      for (let i = 0; i < sides; i++) {
        constraints.push({
          id: `${prefix}-c-poc${String(i)}`,
          kind: 'pointOnCircle',
          pointId: vertexPointIds[i]!,
          circleOrArcId: constructionCircleId,
          driving: true,
        });
      }
    } else {
      for (let i = 0; i < sides; i++) {
        constraints.push({
          id: `${prefix}-c-tan${String(i)}`,
          kind: 'tangent',
          entityAId: edgeLineIds[i]!,
          entityBId: constructionCircleId,
          driving: true,
        });
      }
    }
    const baseEdgeId = edgeLineIds[0]!;
    for (let i = 1; i < sides; i++) {
      constraints.push({
        id: `${prefix}-c-eq${String(i)}`,
        kind: 'equal',
        entityAId: baseEdgeId,
        entityBId: edgeLineIds[i]!,
        driving: true,
      });
    }
  }

  if (options?.fixCenter === true) {
    constraints.push({
      id: `${prefix}-c-fix`,
      kind: 'fix',
      pointId: centerPointId,
      x: center[0],
      y: center[1],
      driving: true,
    });
  }
  if (options?.constrainRadius === true) {
    constraints.push({
      id: `${prefix}-c-rad`,
      kind: 'radius',
      entityId: constructionCircleId,
      value: radius,
      driving: true,
    });
  }

  return {
    entities,
    constraints,
    centerPointId,
    constructionCircleId,
    vertexPointIds,
    edgeLineIds,
  };
}

function appendBundleToSketch<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  bundleEntities: readonly ExtendedSketchEntity[],
  bundleConstraints: readonly ExtendedSketchConstraint[],
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  const existingEntityIds = new Set(sketch.entities.map((e) => e.id));
  const existingConstraintIds = new Set(sketch.constraints.map((c) => c.id));
  for (const e of bundleEntities) {
    if (existingEntityIds.has(e.id)) {
      throw new SketchModifyError(
        'INVALID_PARAMETER',
        `Entity ID collision "${e.id}" — pass a distinct idPrefix`,
        [e.id],
      );
    }
  }
  for (const c of bundleConstraints) {
    if (existingConstraintIds.has(c.id)) {
      throw new SketchModifyError(
        'INVALID_PARAMETER',
        `Constraint ID collision "${c.id}" — pass a distinct idPrefix`,
      );
    }
  }

  const nextSketch: M4SketchData<
    TEntity | ExtendedSketchEntity,
    TConstraint | ExtendedSketchConstraint
  > = {
    plane: sketch.plane,
    entities: [...sketch.entities.map(cloneEntity), ...bundleEntities.map(cloneEntity)],
    constraints: [...sketch.constraints.map(cloneConstraint), ...bundleConstraints.map(cloneConstraint)],
  };
  return {
    sketch: nextSketch,
    createdEntityIds: bundleEntities.map((e) => e.id),
    createdConstraintIds: bundleConstraints.map((c) => c.id),
    warnings: [],
  };
}

/** Immutably append a parametric straight slot into a SketchData. */
export function addStraightSlotToSketch<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: {
    readonly startCenter: Vec2;
    readonly endCenter: Vec2;
    readonly width: number;
  } & CreateStraightSlotOptions,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  const bundle = createStraightSlotPrimitives(
    params.startCenter,
    params.endCenter,
    params.width,
    params,
  );
  return appendBundleToSketch(sketch, bundle.entities, bundle.constraints);
}

/** Immutably append a parametric curved arc slot into a SketchData. */
export function addArcSlotToSketch<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: {
    readonly arcCenter: Vec2;
    readonly centerlineRadius: number;
    readonly startAngleRad: number;
    readonly sweepAngleRad: number;
    readonly width: number;
  } & CreateArcSlotOptions,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  const bundle = createArcSlotPrimitives(
    params.arcCenter,
    params.centerlineRadius,
    params.startAngleRad,
    params.sweepAngleRad,
    params.width,
    params,
  );
  return appendBundleToSketch(sketch, bundle.entities, bundle.constraints);
}

/** Immutably append a parametric regular N-gon into a SketchData. */
export function addRegularPolygonToSketch<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: {
    readonly center: Vec2;
    readonly sides: number;
    readonly radius: number;
  } & CreateRegularPolygonOptions,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  const bundle = createRegularPolygonPrimitives(
    params.center,
    params.sides,
    params.radius,
    params,
  );
  return appendBundleToSketch(sketch, bundle.entities, bundle.constraints);
}

/** Immutably append an ellipse entity + center point into a SketchData. */
export function addEllipseToSketch<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: {
    readonly center: Vec2;
    readonly majorRadius: number;
    readonly minorRadius: number;
    readonly rotationRad?: number | undefined;
    readonly idPrefix?: string | undefined;
    readonly construction?: boolean | undefined;
    readonly fixCenter?: boolean | undefined;
  },
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  const bundle = createEllipseSketchPrimitives(
    params.center,
    params.majorRadius,
    params.minorRadius,
    params,
  );
  return appendBundleToSketch(sketch, bundle.entities, bundle.constraints);
}

// ---------------------------------------------------------------------------
// 2. Offset Sketch Entities (S-03)
// ---------------------------------------------------------------------------

interface OrientedChainSeg {
  readonly entity: SketchLineEntity | SketchArcEntity;
  readonly start: Vec2;
  readonly end: Vec2;
  readonly startPointId: SketchPointId;
  readonly endPointId: SketchPointId;
  /** True if traversed in the entity's natural start->end order. */
  readonly forward: boolean;
  /** For arcs: center, radius, and signed traversal sweep (> 0 CCW, < 0 CW). */
  readonly arcCenter?: Vec2;
  readonly arcRadius?: number;
  readonly arcStartAngle?: number;
  readonly arcSignedSweep?: number;
}

function makeOrientedSeg(
  entity: SketchLineEntity | SketchArcEntity,
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity>,
  forward: boolean,
): OrientedChainSeg {
  const pS = getPointVec(pointMap, entity.startPointId, entity.id);
  const pE = getPointVec(pointMap, entity.endPointId, entity.id);
  if (entity.kind === 'line') {
    if (dist2(pS, pE) <= EPS_LEN) {
      throw new SketchModifyError(
        'DEGENERATE_GEOMETRY',
        `Cannot offset zero-length line "${entity.id}"`,
        [entity.id],
      );
    }
    return {
      entity,
      start: forward ? pS : pE,
      end: forward ? pE : pS,
      startPointId: forward ? entity.startPointId : entity.endPointId,
      endPointId: forward ? entity.endPointId : entity.startPointId,
      forward,
    };
  }
  const can = canonicalizeArc(entity, pointMap);
  const naturalSignedSweep = entity.ccw ? can.ccwSweep : -can.ccwSweep;
  const signedSweep = forward ? naturalSignedSweep : -naturalSignedSweep;
  const start = forward ? pS : pE;
  const end = forward ? pE : pS;
  const startAngle = mod2Pi(Math.atan2(start[1] - can.center[1], start[0] - can.center[0]));
  return {
    entity,
    start,
    end,
    startPointId: forward ? entity.startPointId : entity.endPointId,
    endPointId: forward ? entity.endPointId : entity.startPointId,
    forward,
    arcCenter: can.center,
    arcRadius: can.radius,
    arcStartAngle: startAngle,
    arcSignedSweep: signedSweep,
  };
}

function pointsMatch(aId: SketchPointId, aPt: Vec2, bId: SketchPointId, bPt: Vec2, tol: number): boolean {
  return aId === bId || dist2(aPt, bPt) <= tol;
}

function buildOrderedChains(
  segs: readonly (SketchLineEntity | SketchArcEntity)[],
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity>,
  tol: number,
): { readonly segments: OrientedChainSeg[]; readonly closed: boolean }[] {
  const used = new Uint8Array(segs.length);
  const chains: { readonly segments: OrientedChainSeg[]; readonly closed: boolean }[] = [];

  for (let i = 0; i < segs.length; i++) {
    if (used[i] === 1) continue;
    used[i] = 1;
    const chain: OrientedChainSeg[] = [makeOrientedSeg(segs[i]!, pointMap, true)];

    // Extend forward from chain tail.
    let grew = true;
    while (grew) {
      grew = false;
      const tail = chain[chain.length - 1]!;
      for (let j = 0; j < segs.length; j++) {
        if (used[j] === 1) continue;
        const cand = segs[j]!;
        const cS = getPointVec(pointMap, cand.startPointId, cand.id);
        const cE = getPointVec(pointMap, cand.endPointId, cand.id);
        if (pointsMatch(tail.endPointId, tail.end, cand.startPointId, cS, tol)) {
          used[j] = 1;
          chain.push(makeOrientedSeg(cand, pointMap, true));
          grew = true;
          break;
        }
        if (pointsMatch(tail.endPointId, tail.end, cand.endPointId, cE, tol)) {
          used[j] = 1;
          chain.push(makeOrientedSeg(cand, pointMap, false));
          grew = true;
          break;
        }
      }
    }

    // Extend backward from chain head.
    grew = true;
    while (grew) {
      grew = false;
      const head = chain[0]!;
      for (let j = 0; j < segs.length; j++) {
        if (used[j] === 1) continue;
        const cand = segs[j]!;
        const cS = getPointVec(pointMap, cand.startPointId, cand.id);
        const cE = getPointVec(pointMap, cand.endPointId, cand.id);
        if (pointsMatch(head.startPointId, head.start, cand.endPointId, cE, tol)) {
          used[j] = 1;
          chain.unshift(makeOrientedSeg(cand, pointMap, true));
          grew = true;
          break;
        }
        if (pointsMatch(head.startPointId, head.start, cand.startPointId, cS, tol)) {
          used[j] = 1;
          chain.unshift(makeOrientedSeg(cand, pointMap, false));
          grew = true;
          break;
        }
      }
    }

    const head = chain[0]!;
    const tail = chain[chain.length - 1]!;
    const closed =
      chain.length >= 2 &&
      pointsMatch(tail.endPointId, tail.end, head.startPointId, head.start, tol);
    chains.push({ segments: chain, closed });
  }

  return chains;
}

function computeChainSignedArea(chain: readonly OrientedChainSeg[]): number {
  let area = 0;
  for (const s of chain) {
    area += 0.5 * (s.start[0] * s.end[1] - s.end[0] * s.start[1]);
    if (s.entity.kind === 'arc') {
      const r = s.arcRadius!;
      const sw = s.arcSignedSweep!;
      area += 0.5 * r * r * (sw - Math.sin(sw));
    }
  }
  return area;
}

interface OffsetPrimitiveDraft {
  readonly kind: 'line' | 'arc';
  readonly sourceId: SketchEntityId;
  readonly origStart: Vec2;
  readonly origEnd: Vec2;
  readonly origDir?: Vec2;
  start: Vec2;
  end: Vec2;
  readonly center?: Vec2;
  readonly radius?: number;
  readonly ccw?: boolean;
  readonly construction: boolean;
}

/**
 * Signed perpendicular offset of line/arc/circle/spline entities with clean line-line miter joins
 * and strict zero-radius / segment-collapse validation.
 */
export function offsetSketchEntities<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: OffsetSketchEntitiesParams,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  if (!Number.isFinite(params.distance) || Math.abs(params.distance) <= EPS_LEN) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      `Offset distance must be a non-zero finite number, received ${String(params.distance)}`,
    );
  }
  if (params.entityIds.length === 0) {
    throw new SketchModifyError('INVALID_PARAMETER', 'Offset requires at least one entityId');
  }
  const miterLimit = params.miterLimit ?? 10;
  if (!Number.isFinite(miterLimit) || miterLimit < 1) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      `Offset miterLimit must be >= 1, received ${String(miterLimit)}`,
    );
  }
  const weldTol = params.weldToleranceMm ?? DEFAULT_TOL_MM;
  const minRadius = 1e-6;
  const prefix = params.idPrefix?.trim() || 'offset';

  const entityMap = new Map<SketchEntityId, M4SketchEntity>();
  for (const e of sketch.entities) {
    entityMap.set(e.id, e);
  }
  const pointMap = buildPointMap(sketch.entities);

  const circles: SketchCircleEntity[] = [];
  const splines: SketchSplineEntity[] = [];
  const chainCurves: (SketchLineEntity | SketchArcEntity)[] = [];
  const seenIds = new Set<SketchEntityId>();

  for (const id of params.entityIds) {
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    const ent = entityMap.get(id);
    if (ent === undefined) {
      throw new SketchModifyError('ENTITY_NOT_FOUND', `Sketch entity "${id}" not found`, [id]);
    }
    if (ent.kind === 'circle') {
      circles.push(ent);
    } else if (ent.kind === 'spline') {
      splines.push(ent);
    } else if (ent.kind === 'line' || ent.kind === 'arc') {
      chainCurves.push(ent);
    } else {
      throw new SketchModifyError(
        'UNSUPPORTED_ENTITY',
        `Offset supports line, arc, circle, and spline entities; received "${ent.kind}" ("${id}")`,
        [id],
      );
    }
  }

  const allocator = new DeterministicIdAllocator(sketch.entities, sketch.constraints);
  const newEntities: M4SketchEntity[] = [];
  const createdEntityIds: SketchEntityId[] = [];
  const warnings: string[] = [];

  // 1. Offset standalone circles.
  for (const circle of circles) {
    const newRadius = circle.radius + params.distance;
    if (!Number.isFinite(newRadius) || newRadius <= minRadius) {
      throw new SketchModifyError(
        'OFFSET_COLLAPSE',
        `Offset distance ${String(params.distance)} collapses circle "${circle.id}" (radius ${String(circle.radius)} -> ${String(newRadius)})`,
        [circle.id],
      );
    }
    const center = getPointVec(pointMap, circle.centerPointId, circle.id);
    const construction = params.construction ?? circle.construction;
    const cPtId = allocator.allocEntity(`${prefix}-pt`);
    const cId = allocator.allocEntity(`${prefix}-circ`);
    newEntities.push(
      { id: cPtId, kind: 'point', x: center[0], y: center[1], construction: true },
      { id: cId, kind: 'circle', centerPointId: cPtId, radius: newRadius, construction },
    );
    createdEntityIds.push(cPtId, cId);
  }

  // 1b. Offset standalone 2D splines by sampling along left normal `(-ty, tx)` and refitting.
  for (const spline of splines) {
    const sampleCount = Math.max(9, getSplinePointIds(spline).length * 2 + 1);
    const offsetFitPts: Vec2[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const t = i / (sampleCount - 1);
      const ev = evaluateSketchSpline2D(spline, pointMap, t);
      // Offset curve collapses locally when 1 - distance * signedCurvature <= 0
      // (normal points toward center of curvature when signedCurvature > 0).
      const localScale = 1 - params.distance * ev.signedCurvature;
      if (localScale <= 1e-4) {
        throw new SketchModifyError(
          'OFFSET_COLLAPSE',
          `Offset distance ${String(params.distance)} collapses spline "${spline.id}" near t=${t.toFixed(3)}`,
          [spline.id],
        );
      }
      offsetFitPts.push([
        normalizeZero(ev.point[0] + params.distance * ev.normal[0]),
        normalizeZero(ev.point[1] + params.distance * ev.normal[1]),
      ]);
    }
    const construction = params.construction ?? spline.construction;
    const fitIds: SketchPointId[] = [];
    const emitPts = spline.closed === true ? offsetFitPts.slice(0, -1) : offsetFitPts;
    for (const pt of emitPts) {
      const pid = allocator.allocEntity(`${prefix}-pt`);
      fitIds.push(pid);
      newEntities.push({ id: pid, kind: 'point', x: pt[0], y: pt[1], construction });
      createdEntityIds.push(pid);
    }
    const sid = allocator.allocEntity(`${prefix}-sp`);
    newEntities.push({
      id: sid,
      kind: 'spline',
      mode: 'fitPoint',
      degree: Math.min(spline.degree, Math.max(1, fitIds.length - 1)),
      startPointId: fitIds[0]!,
      endPointId: spline.closed === true ? fitIds[0]! : fitIds[fitIds.length - 1]!,
      fitPointIds: fitIds,
      ...(spline.closed === true ? { closed: true } : {}),
      construction,
    });
    createdEntityIds.push(sid);
  }

  // 2. Offset line/arc chains.
  const chains = buildOrderedChains(chainCurves, pointMap, weldTol);
  for (const chain of chains) {
    // Sign convention:
    // - Open chains: positive distance shifts along left normal (-uy, ux) -> normalSign = +1.
    // - Closed loops: positive distance expands OUTWARD (right normal on CCW loops, left normal on CW loops).
    let normalSign = 1;
    if (chain.closed) {
      const signedArea = computeChainSignedArea(chain.segments);
      normalSign = signedArea >= 0 ? -1 : 1;
    }
    const signedOffset = params.distance * normalSign;

    const drafts: OffsetPrimitiveDraft[] = [];
    for (const seg of chain.segments) {
      const construction = params.construction ?? seg.entity.construction;
      if (seg.entity.kind === 'line') {
        const dx = seg.end[0] - seg.start[0];
        const dy = seg.end[1] - seg.start[1];
        const len = Math.hypot(dx, dy);
        const ux = dx / len;
        const uy = dy / len;
        // Left normal is (-uy, ux); shift by signedOffset * leftNormal.
        const ox = -uy * signedOffset;
        const oy = ux * signedOffset;
        drafts.push({
          kind: 'line',
          sourceId: seg.entity.id,
          origStart: seg.start,
          origEnd: seg.end,
          origDir: [ux, uy],
          start: [normalizeZero(seg.start[0] + ox), normalizeZero(seg.start[1] + oy)],
          end: [normalizeZero(seg.end[0] + ox), normalizeZero(seg.end[1] + oy)],
          construction,
        });
      } else {
        const c = seg.arcCenter!;
        const r = seg.arcRadius!;
        const sw = seg.arcSignedSweep!;
        // For a CCW arc (sw > 0), left normal points INWARD (-radial), so radial delta = -signedOffset.
        // For a CW arc (sw < 0), left normal points OUTWARD (+radial), so radial delta = +signedOffset.
        const radialDelta = sw > 0 ? -signedOffset : signedOffset;
        const newR = r + radialDelta;
        if (!Number.isFinite(newR) || newR <= minRadius) {
          throw new SketchModifyError(
            'OFFSET_COLLAPSE',
            `Offset distance ${String(params.distance)} collapses arc "${seg.entity.id}" (radius ${String(r)} -> ${String(newR)})`,
            [seg.entity.id],
          );
        }
        const aStart = seg.arcStartAngle!;
        const aEnd = mod2Pi(aStart + sw);
        drafts.push({
          kind: 'arc',
          sourceId: seg.entity.id,
          origStart: seg.start,
          origEnd: seg.end,
          start: circlePt(c, newR, aStart),
          end: circlePt(c, newR, aEnd),
          center: c,
          radius: newR,
          ccw: sw > 0,
          construction,
        });
      }
    }

    // Join adjacent offset drafts (miter line-line joins, bevel if exceeding miterLimit).
    const emittedDrafts: OffsetPrimitiveDraft[] = [];
    const bevelInsertions = new Map<number, { readonly start: Vec2; readonly end: Vec2; readonly construction: boolean }>();
    const joinCount = chain.closed ? drafts.length : drafts.length - 1;

    for (let j = 0; j < joinCount; j++) {
      const a = drafts[j]!;
      const b = drafts[(j + 1) % drafts.length]!;
      if (dist2(a.end, b.start) <= weldTol) {
        const mid: Vec2 = [normalizeZero(0.5 * (a.end[0] + b.start[0])), normalizeZero(0.5 * (a.end[1] + b.start[1]))];
        a.end = mid;
        b.start = mid;
        continue;
      }

      if (a.kind === 'line' && b.kind === 'line') {
        const hit = intersectInfiniteLines(a.start, a.end, b.start, b.end);
        if (hit !== null) {
          const miterDist = dist2(a.origEnd, hit.point);
          if (miterDist <= miterLimit * Math.abs(params.distance) + weldTol) {
            a.end = hit.point;
            b.start = hit.point;
          } else {
            bevelInsertions.set(j, { start: a.end, end: b.start, construction: a.construction && b.construction });
            warnings.push(
              `Offset corner between "${a.sourceId}" and "${b.sourceId}" exceeded miterLimit (${String(miterLimit)}); inserted bevel segment`,
            );
          }
        } else {
          bevelInsertions.set(j, { start: a.end, end: b.start, construction: a.construction && b.construction });
        }
      } else if (a.kind === 'line' && b.kind === 'arc') {
        const hits = intersectInfiniteLineCircle(a.start, a.end, b.center!, b.radius!, weldTol);
        if (hits.length > 0) {
          let best = hits[0]!;
          let bestD = dist2(best, a.end);
          for (let k = 1; k < hits.length; k++) {
            const d = dist2(hits[k]!, a.end);
            if (d < bestD) {
              bestD = d;
              best = hits[k]!;
            }
          }
          a.end = best;
          b.start = best;
        } else {
          bevelInsertions.set(j, { start: a.end, end: b.start, construction: a.construction && b.construction });
        }
      } else if (a.kind === 'arc' && b.kind === 'line') {
        const hits = intersectInfiniteLineCircle(b.start, b.end, a.center!, a.radius!, weldTol);
        if (hits.length > 0) {
          let best = hits[0]!;
          let bestD = dist2(best, b.start);
          for (let k = 1; k < hits.length; k++) {
            const d = dist2(hits[k]!, b.start);
            if (d < bestD) {
              bestD = d;
              best = hits[k]!;
            }
          }
          a.end = best;
          b.start = best;
        } else {
          bevelInsertions.set(j, { start: a.end, end: b.start, construction: a.construction && b.construction });
        }
      } else if (a.kind === 'arc' && b.kind === 'arc') {
        const hits = intersectCircles(a.center!, a.radius!, b.center!, b.radius!, weldTol);
        if (hits.length > 0) {
          let best = hits[0]!;
          let bestD = dist2(best, a.end);
          for (let k = 1; k < hits.length; k++) {
            const d = dist2(hits[k]!, a.end);
            if (d < bestD) {
              bestD = d;
              best = hits[k]!;
            }
          }
          a.end = best;
          b.start = best;
        } else {
          bevelInsertions.set(j, { start: a.end, end: b.start, construction: a.construction && b.construction });
        }
      }
    }

    // Validate no line collapsed or flipped direction after miter trimming.
    for (let j = 0; j < drafts.length; j++) {
      const d = drafts[j]!;
      if (d.kind === 'line') {
        const dx = d.end[0] - d.start[0];
        const dy = d.end[1] - d.start[1];
        const len = Math.hypot(dx, dy);
        const proj = dx * d.origDir![0] + dy * d.origDir![1];
        if (len <= minRadius || proj <= minRadius) {
          throw new SketchModifyError(
            'OFFSET_COLLAPSE',
            `Offset distance ${String(params.distance)} collapsed or inverted segment "${d.sourceId}"`,
            [d.sourceId],
          );
        }
      } else {
        if (dist2(d.start, d.end) <= minRadius) {
          throw new SketchModifyError(
            'OFFSET_COLLAPSE',
            `Offset distance ${String(params.distance)} collapsed arc "${d.sourceId}"`,
            [d.sourceId],
          );
        }
      }
      emittedDrafts.push(d);
      const bevel = bevelInsertions.get(j);
      if (bevel !== undefined && dist2(bevel.start, bevel.end) > minRadius) {
        emittedDrafts.push({
          kind: 'line',
          sourceId: d.sourceId,
          origStart: bevel.start,
          origEnd: bevel.end,
          start: bevel.start,
          end: bevel.end,
          construction: bevel.construction,
        });
      }
    }

    // Materialize shared vertices & curve entities deterministically.
    const chainVertIds: SketchPointId[] = [];
    for (let k = 0; k < emittedDrafts.length; k++) {
      const d = emittedDrafts[k]!;
      const pId = allocator.allocEntity(`${prefix}-pt`);
      chainVertIds.push(pId);
      newEntities.push({
        id: pId,
        kind: 'point',
        x: d.start[0],
        y: d.start[1],
        construction: d.construction,
      });
      createdEntityIds.push(pId);
    }

    let tailEndId: SketchPointId | undefined;
    if (!chain.closed) {
      const last = emittedDrafts[emittedDrafts.length - 1]!;
      tailEndId = allocator.allocEntity(`${prefix}-pt`);
      newEntities.push({
        id: tailEndId,
        kind: 'point',
        x: last.end[0],
        y: last.end[1],
        construction: last.construction,
      });
      createdEntityIds.push(tailEndId);
    }

    for (let k = 0; k < emittedDrafts.length; k++) {
      const d = emittedDrafts[k]!;
      const startId = chainVertIds[k]!;
      const endId =
        k + 1 < emittedDrafts.length
          ? chainVertIds[k + 1]!
          : chain.closed
            ? chainVertIds[0]!
            : tailEndId!;
      if (d.kind === 'line') {
        const lid = allocator.allocEntity(`${prefix}-l`);
        newEntities.push({
          id: lid,
          kind: 'line',
          startPointId: startId,
          endPointId: endId,
          construction: d.construction,
        });
        createdEntityIds.push(lid);
      } else {
        const cId = allocator.allocEntity(`${prefix}-ac`);
        const aid = allocator.allocEntity(`${prefix}-a`);
        newEntities.push(
          { id: cId, kind: 'point', x: d.center![0], y: d.center![1], construction: true },
          {
            id: aid,
            kind: 'arc',
            centerPointId: cId,
            startPointId: startId,
            endPointId: endId,
            radius: d.radius!,
            ccw: d.ccw!,
            construction: d.construction,
          },
        );
        createdEntityIds.push(cId, aid);
      }
    }
  }

  return {
    sketch: {
      plane: sketch.plane,
      entities: [
        ...sketch.entities.map(cloneEntity),
        ...(newEntities as (TEntity | ExtendedSketchEntity)[]),
      ],
      constraints: sketch.constraints.map(cloneConstraint),
    },
    createdEntityIds,
    createdConstraintIds: [],
    warnings,
  };
}

// ---------------------------------------------------------------------------
// 3. Trim Sketch Entity (S-03)
// ---------------------------------------------------------------------------

/**
 * Intersect a target line, arc, circle, or spline against all other non-construction sketch entities,
 * split at intersections, and remove only the sub-segment containing `pickPoint`.
 * Returns an immutable no-op with a structured warning if no valid cutting intersections exist.
 */
export function trimSketchEntity<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: TrimSketchEntityParams,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  assertFiniteVec2('Trim pickPoint', params.pickPoint);
  const tol = params.toleranceMm ?? DEFAULT_TOL_MM;
  assertPositiveFinite('Trim toleranceMm', tol);
  const prefix = params.idPrefix?.trim() || 'trim';

  const target = sketch.entities.find((e) => e.id === params.entityId);
  if (target === undefined) {
    throw new SketchModifyError(
      'ENTITY_NOT_FOUND',
      `Trim target entity "${params.entityId}" not found`,
      [params.entityId],
    );
  }
  if (
    target.kind !== 'line' &&
    target.kind !== 'arc' &&
    target.kind !== 'circle' &&
    target.kind !== 'spline'
  ) {
    throw new SketchModifyError(
      'UNSUPPORTED_ENTITY',
      `Trim supports line, arc, circle, and spline entities; received "${target.kind}" ("${target.id}")`,
      [target.id],
    );
  }

  const pointMap = buildPointMap(sketch.entities);
  const cutters: (SketchLineEntity | SketchArcEntity | SketchCircleEntity)[] = [];
  for (const e of sketch.entities) {
    if (e.id === target.id || e.construction) continue;
    if (e.kind === 'line' || e.kind === 'arc' || e.kind === 'circle') {
      cutters.push(e);
    }
  }

  const allocator = new DeterministicIdAllocator(sketch.entities, sketch.constraints);

  if (target.kind === 'spline') {
    const poly = discretizeSketchSpline2D(target, pointMap, Math.max(tol, 1e-3));
    const rawSplitTs: number[] = [];
    for (let sIdx = 0; sIdx < poly.length - 1; sIdx++) {
      const a0 = poly[sIdx]!;
      const a1 = poly[sIdx + 1]!;
      for (const cutter of cutters) {
        const cands: Vec2[] = [];
        if (cutter.kind === 'line') {
          const b0 = getPointVec(pointMap, cutter.startPointId, cutter.id);
          const b1 = getPointVec(pointMap, cutter.endPointId, cutter.id);
          const hit = intersectInfiniteLines(a0, a1, b0, b1);
          if (
            hit !== null &&
            pointOnLineSegmentParam(a0, a1, hit.point, tol) !== null &&
            pointOnLineSegmentParam(b0, b1, hit.point, tol) !== null
          ) {
            cands.push(hit.point);
          }
        } else {
          const c = getPointVec(pointMap, cutter.centerPointId, cutter.id);
          for (const pt of intersectInfiniteLineCircle(a0, a1, c, cutter.radius, tol)) {
            if (pointOnLineSegmentParam(a0, a1, pt, tol) !== null) {
              if (
                cutter.kind === 'circle' ||
                pointOnArcOffset(canonicalizeArc(cutter, pointMap), pt, tol) !== null
              ) {
                cands.push(pt);
              }
            }
          }
        }
        for (const pt of cands) {
          const proj = closestParamOnSketchSpline2D(target, pointMap, pt);
          if (proj.t > 1e-4 && proj.t < 1 - 1e-4) {
            rawSplitTs.push(proj.t);
          }
        }
      }
    }

    const splits = dedupeSorted(rawSplitTs, 1e-3);
    if (splits.length === 0) {
      return {
        sketch: cloneSketchData(sketch),
        createdEntityIds: [],
        createdConstraintIds: [],
        warnings: [`No interior intersections found to trim spline "${target.id}"`],
      };
    }

    const pickProj = closestParamOnSketchSpline2D(target, pointMap, params.pickPoint);
    const knots = [0, ...splits, 1];
    let removeIdx = knots.length - 2;
    for (let i = 0; i < knots.length - 1; i++) {
      if (pickProj.t >= knots[i]! - 1e-12 && pickProj.t <= knots[i + 1]! + 1e-12) {
        removeIdx = i;
        break;
      }
    }

    const removedIds = new Set<SketchEntityId>([target.id]);
    const nextEntities: M4SketchEntity[] = sketch.entities
      .filter((e) => e.id !== target.id)
      .map(cloneEntity);
    const createdEntityIds: SketchEntityId[] = [];

    const keptSpans: (readonly [number, number])[] = [];
    if (removeIdx > 0) keptSpans.push([0, knots[removeIdx]!]);
    if (removeIdx + 1 < knots.length - 1) keptSpans.push([knots[removeIdx + 1]!, 1]);

    for (const [ta, tb] of keptSpans) {
      const nFit = Math.max(5, Math.ceil((tb - ta) * 8) + 2);
      const fitIds: SketchPointId[] = [];
      for (let i = 0; i < nFit; i++) {
        const t = ta + ((tb - ta) * i) / (nFit - 1);
        const pt = evaluateSketchSpline2D(target, pointMap, t).point;
        if (i === 0 && ta === 0) {
          fitIds.push(target.startPointId);
        } else if (i === nFit - 1 && tb === 1) {
          fitIds.push(target.endPointId);
        } else {
          const pid = allocator.allocEntity(`${prefix}-pt`);
          nextEntities.push({
            id: pid,
            kind: 'point',
            x: normalizeZero(pt[0]),
            y: normalizeZero(pt[1]),
            construction: target.construction,
          });
          createdEntityIds.push(pid);
          fitIds.push(pid);
        }
      }
      const sid = allocator.allocEntity(`${prefix}-sp`);
      nextEntities.push({
        id: sid,
        kind: 'spline',
        mode: 'fitPoint',
        degree: Math.min(target.degree, fitIds.length - 1),
        startPointId: fitIds[0]!,
        endPointId: fitIds[fitIds.length - 1]!,
        fitPointIds: fitIds,
        construction: target.construction,
      });
      createdEntityIds.push(sid);
    }

    const nextConstraints = sketch.constraints
      .filter((c) => !constraintReferencesAny(c, removedIds))
      .map(cloneConstraint);

    return {
      sketch: {
        plane: sketch.plane,
        entities: nextEntities as (TEntity | ExtendedSketchEntity)[],
        constraints: nextConstraints,
      },
      createdEntityIds,
      createdConstraintIds: [],
      warnings: [],
    };
  }

  const hitPoints: Vec2[] = [];
  for (const cutter of cutters) {
    hitPoints.push(...computeBoundedCurveIntersections(target, cutter, pointMap, tol));
  }

  if (target.kind === 'line') {
    const p0 = getPointVec(pointMap, target.startPointId, target.id);
    const p1 = getPointVec(pointMap, target.endPointId, target.id);
    const len = dist2(p0, p1);
    if (len <= EPS_LEN) {
      throw new SketchModifyError('DEGENERATE_GEOMETRY', `Line "${target.id}" has zero length`, [
        target.id,
      ]);
    }
    const tTol = tol / len;
    const rawSplits: number[] = [];
    for (const pt of hitPoints) {
      const t = pointOnLineSegmentParam(p0, p1, pt, tol);
      if (t !== null && t > tTol && t < 1 - tTol) {
        rawSplits.push(t);
      }
    }
    const splits = dedupeSorted(rawSplits, tTol);
    if (splits.length === 0) {
      return {
        sketch: cloneSketchData(sketch),
        createdEntityIds: [],
        createdConstraintIds: [],
        warnings: [`No interior intersections found to trim line "${target.id}"`],
      };
    }

    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const tPick = Math.max(
      0,
      Math.min(1, ((params.pickPoint[0] - p0[0]) * dx + (params.pickPoint[1] - p0[1]) * dy) / (len * len)),
    );
    const knots = [0, ...splits, 1];
    let removeIdx = knots.length - 2;
    for (let i = 0; i < knots.length - 1; i++) {
      if (tPick >= knots[i]! - 1e-12 && tPick <= knots[i + 1]! + 1e-12) {
        removeIdx = i;
        break;
      }
    }

    const removedIds = new Set<SketchEntityId>([target.id]);
    const nextEntities: (TEntity | ExtendedSketchEntity)[] = sketch.entities
      .filter((e) => e.id !== target.id)
      .map(cloneEntity);
    const createdEntityIds: SketchEntityId[] = [];

    // Build kept intervals (merge contiguous kept intervals cleanly so we only cut at the removed interval's boundaries).
    const keptSpans: (readonly [number, number])[] = [];
    if (removeIdx > 0) {
      keptSpans.push([0, knots[removeIdx]!]);
    }
    if (removeIdx + 1 < knots.length - 1) {
      keptSpans.push([knots[removeIdx + 1]!, 1]);
    }

    for (const [ta, tb] of keptSpans) {
      let sId: SketchPointId;
      if (ta === 0) {
        sId = target.startPointId;
      } else {
        sId = allocator.allocEntity(`${prefix}-pt`);
        nextEntities.push({
          id: sId,
          kind: 'point',
          x: normalizeZero(p0[0] + ta * dx),
          y: normalizeZero(p0[1] + ta * dy),
          construction: target.construction,
        });
        createdEntityIds.push(sId);
      }

      let eId: SketchPointId;
      if (tb === 1) {
        eId = target.endPointId;
      } else {
        eId = allocator.allocEntity(`${prefix}-pt`);
        nextEntities.push({
          id: eId,
          kind: 'point',
          x: normalizeZero(p0[0] + tb * dx),
          y: normalizeZero(p0[1] + tb * dy),
          construction: target.construction,
        });
        createdEntityIds.push(eId);
      }

      const lid = allocator.allocEntity(`${prefix}-l`);
      nextEntities.push({
        id: lid,
        kind: 'line',
        startPointId: sId,
        endPointId: eId,
        construction: target.construction,
      });
      createdEntityIds.push(lid);
    }

    const nextConstraints = sketch.constraints
      .filter((c) => !constraintReferencesAny(c, removedIds))
      .map(cloneConstraint);

    return {
      sketch: { plane: sketch.plane, entities: nextEntities, constraints: nextConstraints },
      createdEntityIds,
      createdConstraintIds: [],
      warnings: [],
    };
  }

  if (target.kind === 'arc') {
    const can = canonicalizeArc(target, pointMap);
    const angTol = tol / Math.max(can.radius, EPS_LEN);
    const rawSplits: number[] = [];
    for (const pt of hitPoints) {
      const u = pointOnArcOffset(can, pt, tol);
      if (u !== null && u > angTol && u < can.ccwSweep - angTol) {
        rawSplits.push(u);
      }
    }
    const splits = dedupeSorted(rawSplits, angTol);
    if (splits.length === 0) {
      return {
        sketch: cloneSketchData(sketch),
        createdEntityIds: [],
        createdConstraintIds: [],
        warnings: [`No interior intersections found to trim arc "${target.id}"`],
      };
    }

    const pickAng = mod2Pi(Math.atan2(params.pickPoint[1] - can.center[1], params.pickPoint[0] - can.center[0]));
    let uPick = pickAng - can.ccwStartAngle;
    while (uPick < 0) uPick += TWO_PI;
    while (uPick >= TWO_PI) uPick -= TWO_PI;
    if (uPick > can.ccwSweep) {
      // Snap out-of-sweep pick to nearer arc endpoint.
      uPick = uPick - can.ccwSweep < TWO_PI - uPick ? can.ccwSweep : 0;
    }

    const knots = [0, ...splits, can.ccwSweep];
    let removeIdx = knots.length - 2;
    for (let i = 0; i < knots.length - 1; i++) {
      if (uPick >= knots[i]! - 1e-12 && uPick <= knots[i + 1]! + 1e-12) {
        removeIdx = i;
        break;
      }
    }

    const ccwStartPtId = target.ccw ? target.startPointId : target.endPointId;
    const ccwEndPtId = target.ccw ? target.endPointId : target.startPointId;

    const removedIds = new Set<SketchEntityId>([target.id]);
    const nextEntities: (TEntity | ExtendedSketchEntity)[] = sketch.entities
      .filter((e) => e.id !== target.id)
      .map(cloneEntity);
    const createdEntityIds: SketchEntityId[] = [];

    const keptSpans: (readonly [number, number])[] = [];
    if (removeIdx > 0) {
      keptSpans.push([0, knots[removeIdx]!]);
    }
    if (removeIdx + 1 < knots.length - 1) {
      keptSpans.push([knots[removeIdx + 1]!, can.ccwSweep]);
    }

    for (const [ua, ub] of keptSpans) {
      let sId: SketchPointId;
      if (ua === 0) {
        sId = ccwStartPtId;
      } else {
        sId = allocator.allocEntity(`${prefix}-pt`);
        const pt = circlePt(can.center, can.radius, can.ccwStartAngle + ua);
        nextEntities.push({ id: sId, kind: 'point', x: pt[0], y: pt[1], construction: target.construction });
        createdEntityIds.push(sId);
      }

      let eId: SketchPointId;
      if (ub === can.ccwSweep) {
        eId = ccwEndPtId;
      } else {
        eId = allocator.allocEntity(`${prefix}-pt`);
        const pt = circlePt(can.center, can.radius, can.ccwStartAngle + ub);
        nextEntities.push({ id: eId, kind: 'point', x: pt[0], y: pt[1], construction: target.construction });
        createdEntityIds.push(eId);
      }

      const aid = allocator.allocEntity(`${prefix}-a`);
      nextEntities.push({
        id: aid,
        kind: 'arc',
        centerPointId: target.centerPointId,
        startPointId: target.ccw ? sId : eId,
        endPointId: target.ccw ? eId : sId,
        radius: target.radius,
        ccw: target.ccw,
        construction: target.construction,
      });
      createdEntityIds.push(aid);
    }

    const nextConstraints = sketch.constraints
      .filter((c) => !constraintReferencesAny(c, removedIds))
      .map(cloneConstraint);

    return {
      sketch: { plane: sketch.plane, entities: nextEntities, constraints: nextConstraints },
      createdEntityIds,
      createdConstraintIds: [],
      warnings: [],
    };
  }

  // target.kind === 'circle'
  const center = getPointVec(pointMap, target.centerPointId, target.id);
  const angTol = tol / Math.max(target.radius, EPS_LEN);
  const rawAngles = hitPoints.map((pt) => mod2Pi(Math.atan2(pt[1] - center[1], pt[0] - center[0])));
  const angles = dedupeSorted(rawAngles, angTol);
  if (angles.length >= 2 && TWO_PI - angles[angles.length - 1]! + angles[0]! <= angTol) {
    angles.pop();
  }
  if (angles.length < 2) {
    return {
      sketch: cloneSketchData(sketch),
      createdEntityIds: [],
      createdConstraintIds: [],
      warnings: [
        `Circle "${target.id}" requires at least 2 distinct boundary intersections to trim (found ${String(angles.length)})`,
      ],
    };
  }

  const pickAng = mod2Pi(Math.atan2(params.pickPoint[1] - center[1], params.pickPoint[0] - center[0]));
  let removeIdx = angles.length - 1;
  for (let i = 0; i < angles.length - 1; i++) {
    if (pickAng >= angles[i]! && pickAng <= angles[i + 1]!) {
      removeIdx = i;
      break;
    }
  }
  const keepStartAng = angles[(removeIdx + 1) % angles.length]!;
  const keepEndAng = angles[removeIdx]!;

  const removedIds = new Set<SketchEntityId>([target.id]);
  const nextEntities: (TEntity | ExtendedSketchEntity)[] = sketch.entities
    .filter((e) => e.id !== target.id)
    .map(cloneEntity);
  const createdEntityIds: SketchEntityId[] = [];

  const sPt = circlePt(center, target.radius, keepStartAng);
  const ePt = circlePt(center, target.radius, keepEndAng);
  const sId = allocator.allocEntity(`${prefix}-pt`);
  const eId = allocator.allocEntity(`${prefix}-pt`);
  const aid = allocator.allocEntity(`${prefix}-a`);
  nextEntities.push(
    { id: sId, kind: 'point', x: sPt[0], y: sPt[1], construction: target.construction },
    { id: eId, kind: 'point', x: ePt[0], y: ePt[1], construction: target.construction },
    {
      id: aid,
      kind: 'arc',
      centerPointId: target.centerPointId,
      startPointId: sId,
      endPointId: eId,
      radius: target.radius,
      ccw: true,
      construction: target.construction,
    },
  );
  createdEntityIds.push(sId, eId, aid);

  const nextConstraints = sketch.constraints
    .filter((c) => !constraintReferencesAny(c, removedIds))
    .map(cloneConstraint);

  return {
    sketch: { plane: sketch.plane, entities: nextEntities, constraints: nextConstraints },
    createdEntityIds,
    createdConstraintIds: [],
    warnings: [],
  };
}

// ---------------------------------------------------------------------------
// 4. Extend Sketch Entity (S-03)
// ---------------------------------------------------------------------------

/**
 * Extend a line, arc, or spline endpoint cleanly to the nearest analytical boundary intersection
 * along its forward tangent/curve. Returns an immutable no-op with a structured warning
 * when no boundary intersection exists.
 */
export function extendSketchEntity<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: ExtendSketchEntityParams,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  const tol = params.toleranceMm ?? DEFAULT_TOL_MM;
  assertPositiveFinite('Extend toleranceMm', tol);
  const prefix = params.idPrefix?.trim() || 'extend';

  const target = sketch.entities.find((e) => e.id === params.entityId);
  if (target === undefined) {
    throw new SketchModifyError(
      'ENTITY_NOT_FOUND',
      `Extend target entity "${params.entityId}" not found`,
      [params.entityId],
    );
  }
  if (target.kind !== 'line' && target.kind !== 'arc' && target.kind !== 'spline') {
    throw new SketchModifyError(
      'UNSUPPORTED_ENTITY',
      `Extend supports line, arc, and spline entities; received "${target.kind}" ("${target.id}")`,
      [target.id],
    );
  }

  const pointMap = buildPointMap(sketch.entities);
  const boundaries: (SketchLineEntity | SketchArcEntity | SketchCircleEntity)[] = [];
  for (const e of sketch.entities) {
    if (e.id === target.id || e.construction) continue;
    if (e.kind === 'line' || e.kind === 'arc' || e.kind === 'circle') {
      boundaries.push(e);
    }
  }

  const isOnBoundary = (
    b: SketchLineEntity | SketchArcEntity | SketchCircleEntity,
    pt: Vec2,
  ): boolean => {
    if (b.kind === 'line') {
      const b0 = getPointVec(pointMap, b.startPointId, b.id);
      const b1 = getPointVec(pointMap, b.endPointId, b.id);
      return pointOnLineSegmentParam(b0, b1, pt, tol) !== null;
    }
    if (b.kind === 'arc') {
      return pointOnArcOffset(canonicalizeArc(b, pointMap), pt, tol) !== null;
    }
    const c = getPointVec(pointMap, b.centerPointId, b.id);
    return Math.abs(dist2(c, pt) - b.radius) <= tol;
  };

  let bestPoint: Vec2 | null = null;
  let bestParam = Number.POSITIVE_INFINITY;

  if (target.kind === 'line') {
    const p0 = getPointVec(pointMap, target.startPointId, target.id);
    const p1 = getPointVec(pointMap, target.endPointId, target.id);
    const len = dist2(p0, p1);
    if (len <= EPS_LEN) {
      throw new SketchModifyError('DEGENERATE_GEOMETRY', `Line "${target.id}" has zero length`, [
        target.id,
      ]);
    }
    const origin = params.end === 'end' ? p1 : p0;
    const ux = (params.end === 'end' ? p1[0] - p0[0] : p0[0] - p1[0]) / len;
    const uy = (params.end === 'end' ? p1[1] - p0[1] : p0[1] - p1[1]) / len;
    const rayEnd: Vec2 = [origin[0] + ux, origin[1] + uy];

    for (const b of boundaries) {
      const cands: Vec2[] = [];
      if (b.kind === 'line') {
        const b0 = getPointVec(pointMap, b.startPointId, b.id);
        const b1 = getPointVec(pointMap, b.endPointId, b.id);
        const hit = intersectInfiniteLines(origin, rayEnd, b0, b1);
        if (hit !== null) cands.push(hit.point);
      } else {
        const c = getPointVec(pointMap, b.centerPointId, b.id);
        cands.push(...intersectInfiniteLineCircle(origin, rayEnd, c, b.radius, tol));
      }
      for (const pt of cands) {
        if (!isOnBoundary(b, pt)) continue;
        const s = (pt[0] - origin[0]) * ux + (pt[1] - origin[1]) * uy;
        const perp = Math.abs((pt[0] - origin[0]) * uy - (pt[1] - origin[1]) * ux);
        if (s > tol && perp <= tol && s < bestParam) {
          bestParam = s;
          bestPoint = pt;
        }
      }
    }
  } else if (target.kind === 'arc') {
    const can = canonicalizeArc(target, pointMap);
    const angTol = tol / Math.max(can.radius, EPS_LEN);
    const maxRemaining = TWO_PI - can.ccwSweep - angTol;
    const endPointVec = params.end === 'end' ? can.endPt : can.startPt;
    const startAng = mod2Pi(Math.atan2(endPointVec[1] - can.center[1], endPointVec[0] - can.center[0]));
    // Extending 'end' continues in the arc's natural direction (ccw ? +1 : -1).
    // Extending 'start' continues opposite the arc's natural direction (ccw ? -1 : +1).
    const dirSign = params.end === 'end' ? (target.ccw ? 1 : -1) : target.ccw ? -1 : 1;

    for (const b of boundaries) {
      const cands: Vec2[] = [];
      if (b.kind === 'line') {
        const b0 = getPointVec(pointMap, b.startPointId, b.id);
        const b1 = getPointVec(pointMap, b.endPointId, b.id);
        cands.push(...intersectInfiniteLineCircle(b0, b1, can.center, can.radius, tol));
      } else {
        const c = getPointVec(pointMap, b.centerPointId, b.id);
        cands.push(...intersectCircles(can.center, can.radius, c, b.radius, tol));
      }
      for (const pt of cands) {
        if (!isOnBoundary(b, pt)) continue;
        const ang = mod2Pi(Math.atan2(pt[1] - can.center[1], pt[0] - can.center[0]));
        let delta = dirSign > 0 ? ang - startAng : startAng - ang;
        while (delta < 0) delta += TWO_PI;
        while (delta >= TWO_PI) delta -= TWO_PI;
        if (delta > angTol && delta < maxRemaining && delta < bestParam) {
          bestParam = delta;
          bestPoint = circlePt(can.center, can.radius, ang);
        }
      }
    }
  } else {
    // target.kind === 'spline': extend linearly along outward endpoint tangent to nearest boundary.
    if (target.closed === true) {
      throw new SketchModifyError(
        'UNSUPPORTED_ENTITY',
        `Cannot extend closed spline "${target.id}"`,
        [target.id],
      );
    }
    const ev = evaluateSketchSpline2D(target, pointMap, params.end === 'end' ? 1 : 0);
    const origin = ev.point;
    const dirSign = params.end === 'end' ? 1 : -1;
    const ux = dirSign * ev.tangent[0];
    const uy = dirSign * ev.tangent[1];
    if (Math.hypot(ux, uy) <= EPS_LEN) {
      throw new SketchModifyError(
        'DEGENERATE_GEOMETRY',
        `Spline "${target.id}" has zero tangent at ${params.end}`,
        [target.id],
      );
    }
    const rayEnd: Vec2 = [origin[0] + ux, origin[1] + uy];
    for (const b of boundaries) {
      const cands: Vec2[] = [];
      if (b.kind === 'line') {
        const b0 = getPointVec(pointMap, b.startPointId, b.id);
        const b1 = getPointVec(pointMap, b.endPointId, b.id);
        const hit = intersectInfiniteLines(origin, rayEnd, b0, b1);
        if (hit !== null) cands.push(hit.point);
      } else {
        const c = getPointVec(pointMap, b.centerPointId, b.id);
        cands.push(...intersectInfiniteLineCircle(origin, rayEnd, c, b.radius, tol));
      }
      for (const pt of cands) {
        if (!isOnBoundary(b, pt)) continue;
        const s = (pt[0] - origin[0]) * ux + (pt[1] - origin[1]) * uy;
        const perp = Math.abs((pt[0] - origin[0]) * uy - (pt[1] - origin[1]) * ux);
        if (s > tol && perp <= tol && s < bestParam) {
          bestParam = s;
          bestPoint = pt;
        }
      }
    }
  }

  if (bestPoint === null) {
    return {
      sketch: cloneSketchData(sketch),
      createdEntityIds: [],
      createdConstraintIds: [],
      warnings: [
        `No boundary intersection found when extending ${target.kind} "${target.id}" (${params.end})`,
      ],
    };
  }

  const allocator = new DeterministicIdAllocator(sketch.entities, sketch.constraints);
  const createdEntityIds: SketchEntityId[] = [];

  if (target.kind === 'spline') {
    const newPtId = allocator.allocEntity(`${prefix}-pt`);
    createdEntityIds.push(newPtId);
    const ptIds = getSplinePointIds(target);
    const updatedIds = params.end === 'end' ? [...ptIds, newPtId] : [newPtId, ...ptIds];
    const nextEntities: M4SketchEntity[] = sketch.entities.map((e): M4SketchEntity => {
      if (e.id === target.id && e.kind === 'spline') {
        return {
          ...e,
          startPointId: updatedIds[0]!,
          endPointId: updatedIds[updatedIds.length - 1]!,
          ...(e.mode === 'controlPoint'
            ? { controlPointIds: updatedIds, knots: undefined }
            : { fitPointIds: updatedIds }),
        };
      }
      return cloneEntity(e);
    });
    nextEntities.push({
      id: newPtId,
      kind: 'point',
      x: normalizeZero(bestPoint[0]),
      y: normalizeZero(bestPoint[1]),
      construction: target.construction,
    });
    return {
      sketch: {
        plane: sketch.plane,
        entities: nextEntities as (TEntity | ExtendedSketchEntity)[],
        constraints: sketch.constraints.map(cloneConstraint),
      },
      createdEntityIds,
      createdConstraintIds: [],
      warnings: [],
    };
  }

  const endpointId = params.end === 'end' ? target.endPointId : target.startPointId;
  const excludeTarget = new Set<SketchEntityId>([target.id]);
  const isShared = isPointReferencedByAny(sketch.entities, endpointId, excludeTarget);

  if (!isShared) {
    const nextEntities = sketch.entities.map((e): TEntity | ExtendedSketchEntity => {
      if (e.kind === 'point' && e.id === endpointId) {
        return { ...e, x: bestPoint![0], y: bestPoint![1] };
      }
      return cloneEntity(e);
    });
    return {
      sketch: {
        plane: sketch.plane,
        entities: nextEntities,
        constraints: sketch.constraints.map(cloneConstraint),
      },
      createdEntityIds: [],
      createdConstraintIds: [],
      warnings: [],
    };
  }

  const newPtId = allocator.allocEntity(`${prefix}-pt`);
  createdEntityIds.push(newPtId);
  const nextEntities: (TEntity | ExtendedSketchEntity)[] = sketch.entities.map(
    (e): TEntity | ExtendedSketchEntity => {
      if (e.id === target.id && (e.kind === 'line' || e.kind === 'arc')) {
        return params.end === 'end'
          ? { ...e, endPointId: newPtId }
          : { ...e, startPointId: newPtId };
      }
      return cloneEntity(e);
    },
  );
  nextEntities.push({
    id: newPtId,
    kind: 'point',
    x: bestPoint[0],
    y: bestPoint[1],
    construction: target.construction,
  });

  return {
    sketch: {
      plane: sketch.plane,
      entities: nextEntities,
      constraints: sketch.constraints.map(cloneConstraint),
    },
    createdEntityIds,
    createdConstraintIds: [],
    warnings: [],
  };
}

// ---------------------------------------------------------------------------
// 5. Mirror Sketch Entities (S-03 + S-02 `symmetric`)
// ---------------------------------------------------------------------------

/**
 * Mirror selected entities across a mirror line, reversing arc orientation and reflecting
 * ellipse rotation angles. Automatically attaches `symmetric` constraints between source
 * and mirrored points (`constrainSymmetric: true` default) and `equal` constraints on mirrored circles.
 */
export function mirrorSketchEntities<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: MirrorSketchEntitiesParams,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  if (params.entityIds.length === 0) {
    throw new SketchModifyError('INVALID_PARAMETER', 'Mirror requires at least one entityId');
  }
  const tol = params.toleranceMm ?? 1e-9;
  const constrainSymmetric = params.constrainSymmetric ?? true;
  const prefix = params.idPrefix?.trim() || 'mirror';

  const entityMap = new Map<SketchEntityId, M4SketchEntity>();
  for (const e of sketch.entities) {
    entityMap.set(e.id, e);
  }
  const pointMap = buildPointMap(sketch.entities);

  const mirrorLine = entityMap.get(params.mirrorLineId);
  if (mirrorLine === undefined) {
    throw new SketchModifyError(
      'ENTITY_NOT_FOUND',
      `Mirror line "${params.mirrorLineId}" not found`,
      [params.mirrorLineId],
    );
  }
  if (mirrorLine.kind !== 'line') {
    throw new SketchModifyError(
      'UNSUPPORTED_ENTITY',
      `Mirror axis "${params.mirrorLineId}" must be a line entity`,
      [params.mirrorLineId],
    );
  }

  const a = getPointVec(pointMap, mirrorLine.startPointId, mirrorLine.id);
  const b = getPointVec(pointMap, mirrorLine.endPointId, mirrorLine.id);
  const uxRaw = b[0] - a[0];
  const uyRaw = b[1] - a[1];
  const len = Math.hypot(uxRaw, uyRaw);
  if (len <= EPS_LEN) {
    throw new SketchModifyError(
      'DEGENERATE_GEOMETRY',
      `Mirror line "${mirrorLine.id}" has zero length`,
      [mirrorLine.id],
    );
  }
  const ux = uxRaw / len;
  const uy = uyRaw / len;
  const mirrorAngle = Math.atan2(uy, ux);

  const reflectPoint = (p: Vec2): Vec2 => {
    const wx = p[0] - a[0];
    const wy = p[1] - a[1];
    const proj = wx * ux + wy * uy;
    const fx = a[0] + proj * ux;
    const fy = a[1] + proj * uy;
    return [normalizeZero(2 * fx - p[0]), normalizeZero(2 * fy - p[1])];
  };

  const selectedEntities: M4SketchEntity[] = [];
  const seen = new Set<SketchEntityId>();
  const warnings: string[] = [];

  for (const id of params.entityIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    if (id === params.mirrorLineId) {
      warnings.push(`Skipped mirror line "${id}" from mirrored selection`);
      continue;
    }
    const ent = entityMap.get(id);
    if (ent === undefined) {
      throw new SketchModifyError('ENTITY_NOT_FOUND', `Sketch entity "${id}" not found`, [id]);
    }
    selectedEntities.push(ent);
  }

  const allocator = new DeterministicIdAllocator(sketch.entities, sketch.constraints);
  const newEntities: M4SketchEntity[] = [];
  const newConstraints: ExtendedSketchConstraint[] = [];
  const createdEntityIds: SketchEntityId[] = [];
  const createdConstraintIds: SketchConstraintId[] = [];
  const mirroredPointMap = new Map<SketchPointId, SketchPointId>();

  const ensureMirroredPoint = (sourcePtId: SketchPointId): SketchPointId => {
    const existing = mirroredPointMap.get(sourcePtId);
    if (existing !== undefined) return existing;

    const src = pointMap.get(sourcePtId);
    if (src === undefined) {
      throw new SketchModifyError(
        'ENTITY_NOT_FOUND',
        `Referenced point "${sourcePtId}" not found`,
        [sourcePtId],
      );
    }
    const reflected = reflectPoint([src.x, src.y]);
    if (dist2([src.x, src.y], reflected) <= tol) {
      // Point lies directly on the mirror line: reuse it cleanly to avoid overlapping duplicates.
      mirroredPointMap.set(sourcePtId, sourcePtId);
      return sourcePtId;
    }

    const newPtId = allocator.allocEntity(`${prefix}-pt`);
    newEntities.push({
      id: newPtId,
      kind: 'point',
      x: reflected[0],
      y: reflected[1],
      construction: src.construction,
    });
    createdEntityIds.push(newPtId);
    mirroredPointMap.set(sourcePtId, newPtId);

    if (constrainSymmetric) {
      const symId = allocator.allocConstraint(`${prefix}-sym`);
      newConstraints.push({
        id: symId,
        kind: 'symmetric',
        pointAId: sourcePtId,
        pointBId: newPtId,
        mirrorLineId: params.mirrorLineId,
        driving: true,
      });
      createdConstraintIds.push(symId);
    }

    return newPtId;
  };

  for (const ent of selectedEntities) {
    if (ent.kind === 'point') {
      ensureMirroredPoint(ent.id);
    } else if (ent.kind === 'line') {
      const sId = ensureMirroredPoint(ent.startPointId);
      const eId = ensureMirroredPoint(ent.endPointId);
      const lid = allocator.allocEntity(`${prefix}-l`);
      newEntities.push({
        id: lid,
        kind: 'line',
        startPointId: sId,
        endPointId: eId,
        construction: ent.construction,
      });
      createdEntityIds.push(lid);
    } else if (ent.kind === 'circle') {
      const cId = ensureMirroredPoint(ent.centerPointId);
      const cid = allocator.allocEntity(`${prefix}-circ`);
      newEntities.push({
        id: cid,
        kind: 'circle',
        centerPointId: cId,
        radius: ent.radius,
        construction: ent.construction,
      });
      createdEntityIds.push(cid);
      if (constrainSymmetric) {
        const eqId = allocator.allocConstraint(`${prefix}-eq`);
        newConstraints.push({
          id: eqId,
          kind: 'equal',
          entityAId: ent.id,
          entityBId: cid,
          driving: true,
        });
        createdConstraintIds.push(eqId);
      }
    } else if (ent.kind === 'arc') {
      const cId = ensureMirroredPoint(ent.centerPointId);
      const sId = ensureMirroredPoint(ent.startPointId);
      const eId = ensureMirroredPoint(ent.endPointId);
      const aid = allocator.allocEntity(`${prefix}-a`);
      newEntities.push({
        id: aid,
        kind: 'arc',
        centerPointId: cId,
        startPointId: sId,
        endPointId: eId,
        radius: ent.radius,
        ccw: !ent.ccw,
        construction: ent.construction,
      });
      createdEntityIds.push(aid);
    } else if (ent.kind === 'ellipse') {
      const cId = ensureMirroredPoint(ent.centerPointId);
      const eid = allocator.allocEntity(`${prefix}-ell`);
      newEntities.push({
        id: eid,
        kind: 'ellipse',
        centerPointId: cId,
        majorRadius: ent.majorRadius,
        minorRadius: ent.minorRadius,
        rotationRad: normalizeZero(2 * mirrorAngle - ent.rotationRad),
        construction: ent.construction,
      });
      createdEntityIds.push(eid);
    } else {
      // spline
      const srcIds = getSplinePointIds(ent);
      const mirroredIds = srcIds.map((pid) => ensureMirroredPoint(pid));
      const sid = allocator.allocEntity(`${prefix}-sp`);
      newEntities.push({
        ...ent,
        id: sid,
        startPointId: mirroredIds[0]!,
        endPointId: ent.closed === true ? mirroredIds[0]! : mirroredIds[mirroredIds.length - 1]!,
        ...(ent.mode === 'controlPoint'
          ? { controlPointIds: mirroredIds }
          : { fitPointIds: mirroredIds }),
      });
      createdEntityIds.push(sid);
    }
  }

  return {
    sketch: {
      plane: sketch.plane,
      entities: [
        ...sketch.entities.map(cloneEntity),
        ...(newEntities as (TEntity | ExtendedSketchEntity)[]),
      ],
      constraints: [...sketch.constraints.map(cloneConstraint), ...newConstraints],
    },
    createdEntityIds,
    createdConstraintIds,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// 6. Linear & Circular Sketch Patterns (S-03)
// ---------------------------------------------------------------------------

function resolveSelectedForPattern<
  TEntity extends M4SketchEntity,
  TConstraint extends M4SketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  entityIds: readonly SketchEntityId[],
): readonly M4SketchEntity[] {
  if (entityIds.length === 0) {
    throw new SketchModifyError('INVALID_PARAMETER', 'Pattern requires at least one entityId');
  }
  const entityMap = new Map<SketchEntityId, M4SketchEntity>();
  for (const e of sketch.entities) {
    entityMap.set(e.id, e);
  }
  const seen = new Set<SketchEntityId>();
  const selected: M4SketchEntity[] = [];
  for (const id of entityIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const ent = entityMap.get(id);
    if (ent === undefined) {
      throw new SketchModifyError('ENTITY_NOT_FOUND', `Sketch entity "${id}" not found`, [id]);
    }
    selected.push(ent);
  }
  return selected;
}

function applyPatternInstances<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  selected: readonly M4SketchEntity[],
  transforms: readonly {
    readonly mapPoint: (pt: Vec2) => Vec2;
    readonly deltaAngleRad: number;
  }[],
  coincidenceTol: number,
  prefix: string,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  const pointMap = buildPointMap(sketch.entities);
  const allocator = new DeterministicIdAllocator(sketch.entities, sketch.constraints);
  const allPoints: { readonly id: SketchPointId; readonly x: number; readonly y: number }[] = [];
  for (const p of pointMap.values()) {
    allPoints.push({ id: p.id, x: p.x, y: p.y });
  }

  const newEntities: M4SketchEntity[] = [];
  const createdEntityIds: SketchEntityId[] = [];

  const findOrCreatePoint = (
    srcPtId: SketchPointId,
    mapPoint: (pt: Vec2) => Vec2,
    instancePtMap: Map<SketchPointId, SketchPointId>,
  ): SketchPointId => {
    const cached = instancePtMap.get(srcPtId);
    if (cached !== undefined) return cached;

    const src = pointMap.get(srcPtId);
    if (src === undefined) {
      throw new SketchModifyError('ENTITY_NOT_FOUND', `Referenced point "${srcPtId}" not found`, [
        srcPtId,
      ]);
    }
    const [tx, ty] = mapPoint([src.x, src.y]);
    for (const existing of allPoints) {
      if (Math.hypot(tx - existing.x, ty - existing.y) <= coincidenceTol) {
        instancePtMap.set(srcPtId, existing.id);
        return existing.id;
      }
    }

    const newPtId = allocator.allocEntity(`${prefix}-pt`);
    allPoints.push({ id: newPtId, x: tx, y: ty });
    newEntities.push({
      id: newPtId,
      kind: 'point',
      x: tx,
      y: ty,
      construction: src.construction,
    });
    createdEntityIds.push(newPtId);
    instancePtMap.set(srcPtId, newPtId);
    return newPtId;
  };

  for (const tf of transforms) {
    const instancePtMap = new Map<SketchPointId, SketchPointId>();
    for (const ent of selected) {
      if (ent.kind === 'point') {
        findOrCreatePoint(ent.id, tf.mapPoint, instancePtMap);
      } else if (ent.kind === 'line') {
        const sId = findOrCreatePoint(ent.startPointId, tf.mapPoint, instancePtMap);
        const eId = findOrCreatePoint(ent.endPointId, tf.mapPoint, instancePtMap);
        const lid = allocator.allocEntity(`${prefix}-l`);
        newEntities.push({
          id: lid,
          kind: 'line',
          startPointId: sId,
          endPointId: eId,
          construction: ent.construction,
        });
        createdEntityIds.push(lid);
      } else if (ent.kind === 'circle') {
        const cId = findOrCreatePoint(ent.centerPointId, tf.mapPoint, instancePtMap);
        const cid = allocator.allocEntity(`${prefix}-circ`);
        newEntities.push({
          id: cid,
          kind: 'circle',
          centerPointId: cId,
          radius: ent.radius,
          construction: ent.construction,
        });
        createdEntityIds.push(cid);
      } else if (ent.kind === 'arc') {
        const cId = findOrCreatePoint(ent.centerPointId, tf.mapPoint, instancePtMap);
        const sId = findOrCreatePoint(ent.startPointId, tf.mapPoint, instancePtMap);
        const eId = findOrCreatePoint(ent.endPointId, tf.mapPoint, instancePtMap);
        const aid = allocator.allocEntity(`${prefix}-a`);
        newEntities.push({
          id: aid,
          kind: 'arc',
          centerPointId: cId,
          startPointId: sId,
          endPointId: eId,
          radius: ent.radius,
          ccw: ent.ccw,
          construction: ent.construction,
        });
        createdEntityIds.push(aid);
      } else if (ent.kind === 'ellipse') {
        const cId = findOrCreatePoint(ent.centerPointId, tf.mapPoint, instancePtMap);
        const eid = allocator.allocEntity(`${prefix}-ell`);
        newEntities.push({
          id: eid,
          kind: 'ellipse',
          centerPointId: cId,
          majorRadius: ent.majorRadius,
          minorRadius: ent.minorRadius,
          rotationRad: normalizeZero(ent.rotationRad + tf.deltaAngleRad),
          construction: ent.construction,
        });
        createdEntityIds.push(eid);
      } else {
        const srcIds = getSplinePointIds(ent);
        const mappedIds = srcIds.map((pid) => findOrCreatePoint(pid, tf.mapPoint, instancePtMap));
        const sid = allocator.allocEntity(`${prefix}-sp`);
        newEntities.push({
          ...ent,
          id: sid,
          startPointId: mappedIds[0]!,
          endPointId: ent.closed === true ? mappedIds[0]! : mappedIds[mappedIds.length - 1]!,
          ...(ent.mode === 'controlPoint'
            ? { controlPointIds: mappedIds }
            : { fitPointIds: mappedIds }),
        });
        createdEntityIds.push(sid);
      }
    }
  }

  return {
    sketch: {
      plane: sketch.plane,
      entities: [
        ...sketch.entities.map(cloneEntity),
        ...(newEntities as (TEntity | ExtendedSketchEntity)[]),
      ],
      constraints: sketch.constraints.map(cloneConstraint),
    },
    createdEntityIds,
    createdConstraintIds: [],
    warnings: [],
  };
}

/**
 * Generate deterministic translated copies of selected sketch entities (`count` total instances
 * including the original), welding coincident points within `coincidenceToleranceMm`.
 */
export function linearPatternSketchEntities<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: LinearPatternSketchEntitiesParams,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  assertFiniteVec2('Linear pattern direction', params.direction);
  assertPositiveFinite('Linear pattern spacing', params.spacing);
  if (!Number.isInteger(params.count) || params.count < 2) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      `Linear pattern count must be an integer >= 2, received ${String(params.count)}`,
    );
  }
  const d1Len = Math.hypot(params.direction[0], params.direction[1]);
  if (d1Len <= EPS_LEN) {
    throw new SketchModifyError('DEGENERATE_GEOMETRY', 'Linear pattern direction must be non-zero');
  }
  const u1x = params.direction[0] / d1Len;
  const u1y = params.direction[1] / d1Len;

  const count2 = params.count2 ?? 1;
  if (!Number.isInteger(count2) || count2 < 1) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      `Linear pattern count2 must be an integer >= 1, received ${String(count2)}`,
    );
  }
  let u2x = 0;
  let u2y = 0;
  let spacing2 = 0;
  if (count2 > 1) {
    if (params.direction2 === undefined || params.spacing2 === undefined) {
      throw new SketchModifyError(
        'INVALID_PARAMETER',
        'Linear pattern count2 > 1 requires direction2 and spacing2',
      );
    }
    assertFiniteVec2('Linear pattern direction2', params.direction2);
    assertPositiveFinite('Linear pattern spacing2', params.spacing2);
    const d2Len = Math.hypot(params.direction2[0], params.direction2[1]);
    if (d2Len <= EPS_LEN) {
      throw new SketchModifyError(
        'DEGENERATE_GEOMETRY',
        'Linear pattern direction2 must be non-zero',
      );
    }
    u2x = params.direction2[0] / d2Len;
    u2y = params.direction2[1] / d2Len;
    spacing2 = params.spacing2;
  }

  const coincidenceTol = params.coincidenceToleranceMm ?? DEFAULT_TOL_MM;
  if (!Number.isFinite(coincidenceTol) || coincidenceTol < 0) {
    throw new SketchModifyError('INVALID_PARAMETER', 'coincidenceToleranceMm must be >= 0');
  }
  const selected = resolveSelectedForPattern(sketch, params.entityIds);
  const prefix = params.idPrefix?.trim() || 'lpat';

  const transforms: { readonly mapPoint: (pt: Vec2) => Vec2; readonly deltaAngleRad: number }[] = [];
  for (let j = 0; j < count2; j++) {
    for (let i = 0; i < params.count; i++) {
      if (i === 0 && j === 0) continue;
      const dx = i * params.spacing * u1x + j * spacing2 * u2x;
      const dy = i * params.spacing * u1y + j * spacing2 * u2y;
      transforms.push({
        mapPoint: (pt) => [normalizeZero(pt[0] + dx), normalizeZero(pt[1] + dy)],
        deltaAngleRad: 0,
      });
    }
  }

  return applyPatternInstances(sketch, selected, transforms, coincidenceTol, prefix);
}

/**
 * Generate deterministic rotated copies of selected sketch entities around `center` (`count` total
 * instances including the original), welding coincident points within `coincidenceToleranceMm`.
 */
export function circularPatternSketchEntities<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: CircularPatternSketchEntitiesParams,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  assertFiniteVec2('Circular pattern center', params.center);
  if (!Number.isInteger(params.count) || params.count < 2) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      `Circular pattern count must be an integer >= 2, received ${String(params.count)}`,
    );
  }
  const spacing: CircularSketchPatternSpacing = params.spacing ?? { kind: 'equalFullCircle' };
  let stepAngleRad: number;
  if (spacing.kind === 'equalFullCircle') {
    stepAngleRad = TWO_PI / params.count;
  } else if (spacing.kind === 'totalSpan') {
    if (!Number.isFinite(spacing.totalAngleRad) || Math.abs(spacing.totalAngleRad) <= EPS_LEN) {
      throw new SketchModifyError(
        'INVALID_PARAMETER',
        `Circular pattern totalAngleRad must be non-zero finite, received ${String(spacing.totalAngleRad)}`,
      );
    }
    stepAngleRad = spacing.totalAngleRad / (params.count - 1);
  } else {
    if (!Number.isFinite(spacing.stepAngleRad) || Math.abs(spacing.stepAngleRad) <= EPS_LEN) {
      throw new SketchModifyError(
        'INVALID_PARAMETER',
        `Circular pattern stepAngleRad must be non-zero finite, received ${String(spacing.stepAngleRad)}`,
      );
    }
    stepAngleRad = spacing.stepAngleRad;
  }

  const coincidenceTol = params.coincidenceToleranceMm ?? DEFAULT_TOL_MM;
  if (!Number.isFinite(coincidenceTol) || coincidenceTol < 0) {
    throw new SketchModifyError('INVALID_PARAMETER', 'coincidenceToleranceMm must be >= 0');
  }
  const selected = resolveSelectedForPattern(sketch, params.entityIds);
  const prefix = params.idPrefix?.trim() || 'cpat';
  const [cx, cy] = params.center;

  const transforms: { readonly mapPoint: (pt: Vec2) => Vec2; readonly deltaAngleRad: number }[] = [];
  for (let k = 1; k < params.count; k++) {
    const ang = k * stepAngleRad;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    transforms.push({
      mapPoint: (pt) => {
        const rx = pt[0] - cx;
        const ry = pt[1] - cy;
        return [
          normalizeZero(cx + rx * cosA - ry * sinA),
          normalizeZero(cy + rx * sinA + ry * cosA),
        ];
      },
      deltaAngleRad: ang,
    });
  }

  return applyPatternInstances(sketch, selected, transforms, coincidenceTol, prefix);
}

// ---------------------------------------------------------------------------
// 7. Fillet Sketch Corner (S-03)
// ---------------------------------------------------------------------------

/**
 * Replace the sharp vertex shared by two non-collinear lines with a tangent circular arc
 * of radius `R`, trimmed line endpoints, and optional `tangent` + `radius` constraints.
 * Rejects radii exceeding either adjacent segment length or trim distance with a typed
 * `SketchModifyError('FILLET_RADIUS_TOO_LARGE')` without mutating or corrupting the sketch.
 */
export function filletSketchCorner<
  TEntity extends M4SketchEntity = ExtendedSketchEntity,
  TConstraint extends M4SketchConstraint = ExtendedSketchConstraint,
>(
  sketch: M4SketchData<TEntity, TConstraint>,
  params: FilletSketchCornerParams,
): SketchModifyResult<TEntity | ExtendedSketchEntity, TConstraint | ExtendedSketchConstraint> {
  assertPositiveFinite('Fillet radius', params.radius);
  const tol = params.toleranceMm ?? DEFAULT_TOL_MM;
  assertPositiveFinite('Fillet toleranceMm', tol);
  if (params.lineAId === params.lineBId) {
    throw new SketchModifyError(
      'INVALID_PARAMETER',
      'Fillet requires two distinct line entities',
      [params.lineAId],
    );
  }

  const lineA = sketch.entities.find((e) => e.id === params.lineAId);
  const lineB = sketch.entities.find((e) => e.id === params.lineBId);
  if (lineA === undefined) {
    throw new SketchModifyError('ENTITY_NOT_FOUND', `Line "${params.lineAId}" not found`, [
      params.lineAId,
    ]);
  }
  if (lineB === undefined) {
    throw new SketchModifyError('ENTITY_NOT_FOUND', `Line "${params.lineBId}" not found`, [
      params.lineBId,
    ]);
  }
  if (lineA.kind !== 'line' || lineB.kind !== 'line') {
    throw new SketchModifyError(
      'UNSUPPORTED_ENTITY',
      'Corner fillet requires two line entities',
      [lineA.id, lineB.id],
    );
  }

  const pointMap = buildPointMap(sketch.entities);
  const aS = getPointVec(pointMap, lineA.startPointId, lineA.id);
  const aE = getPointVec(pointMap, lineA.endPointId, lineA.id);
  const bS = getPointVec(pointMap, lineB.startPointId, lineB.id);
  const bE = getPointVec(pointMap, lineB.endPointId, lineB.id);

  // Locate shared corner vertex (exact ID match first, then geometric coincidence within tol).
  let aCornerIsStart: boolean;
  let bCornerIsStart: boolean;
  let sharedCornerPointIds: SketchPointId[];

  if (lineA.startPointId === lineB.startPointId) {
    aCornerIsStart = true;
    bCornerIsStart = true;
    sharedCornerPointIds = [lineA.startPointId];
  } else if (lineA.startPointId === lineB.endPointId) {
    aCornerIsStart = true;
    bCornerIsStart = false;
    sharedCornerPointIds = [lineA.startPointId];
  } else if (lineA.endPointId === lineB.startPointId) {
    aCornerIsStart = false;
    bCornerIsStart = true;
    sharedCornerPointIds = [lineA.endPointId];
  } else if (lineA.endPointId === lineB.endPointId) {
    aCornerIsStart = false;
    bCornerIsStart = false;
    sharedCornerPointIds = [lineA.endPointId];
  } else if (dist2(aS, bS) <= tol) {
    aCornerIsStart = true;
    bCornerIsStart = true;
    sharedCornerPointIds = [lineA.startPointId, lineB.startPointId];
  } else if (dist2(aS, bE) <= tol) {
    aCornerIsStart = true;
    bCornerIsStart = false;
    sharedCornerPointIds = [lineA.startPointId, lineB.endPointId];
  } else if (dist2(aE, bS) <= tol) {
    aCornerIsStart = false;
    bCornerIsStart = true;
    sharedCornerPointIds = [lineA.endPointId, lineB.startPointId];
  } else if (dist2(aE, bE) <= tol) {
    aCornerIsStart = false;
    bCornerIsStart = false;
    sharedCornerPointIds = [lineA.endPointId, lineB.endPointId];
  } else {
    throw new SketchModifyError(
      'NO_SHARED_CORNER',
      `Lines "${lineA.id}" and "${lineB.id}" do not share a corner vertex within ${String(tol)} mm`,
      [lineA.id, lineB.id],
    );
  }

  const cornerPt = aCornerIsStart ? aS : aE;
  const farA = aCornerIsStart ? aE : aS;
  const farB = bCornerIsStart ? bE : bS;

  const lenA = dist2(cornerPt, farA);
  const lenB = dist2(cornerPt, farB);
  if (lenA <= tol || lenB <= tol) {
    throw new SketchModifyError(
      'DEGENERATE_GEOMETRY',
      `Lines "${lineA.id}" and "${lineB.id}" must have non-zero lengths to fillet`,
      [lineA.id, lineB.id],
    );
  }

  const ux = (farA[0] - cornerPt[0]) / lenA;
  const uy = (farA[1] - cornerPt[1]) / lenA;
  const vx = (farB[0] - cornerPt[0]) / lenB;
  const vy = (farB[1] - cornerPt[1]) / lenB;

  const cross = ux * vy - uy * vx;
  const dotVal = Math.max(-1, Math.min(1, ux * vx + uy * vy));
  if (Math.abs(cross) <= 1e-9) {
    throw new SketchModifyError(
      'COLLINEAR_CORNER',
      `Lines "${lineA.id}" and "${lineB.id}" are collinear and cannot be filleted`,
      [lineA.id, lineB.id],
    );
  }

  const theta = Math.acos(dotVal);
  const halfTheta = 0.5 * theta;
  const trimDist = params.radius / Math.tan(halfTheta);

  if (
    trimDist >= lenA - tol ||
    trimDist >= lenB - tol ||
    params.radius > lenA ||
    params.radius > lenB
  ) {
    throw new SketchModifyError(
      'FILLET_RADIUS_TOO_LARGE',
      `Fillet radius ${String(params.radius)} mm (tangent trim ${trimDist.toFixed(4)} mm) exceeds adjacent segment length (lenA=${lenA.toFixed(4)} mm, lenB=${lenB.toFixed(4)} mm)`,
      [lineA.id, lineB.id],
    );
  }

  const tanA: Vec2 = [
    normalizeZero(cornerPt[0] + trimDist * ux),
    normalizeZero(cornerPt[1] + trimDist * uy),
  ];
  const tanB: Vec2 = [
    normalizeZero(cornerPt[0] + trimDist * vx),
    normalizeZero(cornerPt[1] + trimDist * vy),
  ];

  const bxRaw = ux + vx;
  const byRaw = uy + vy;
  const bLen = Math.hypot(bxRaw, byRaw);
  const centerDist = params.radius / Math.sin(halfTheta);
  const center: Vec2 = [
    normalizeZero(cornerPt[0] + centerDist * (bxRaw / bLen)),
    normalizeZero(cornerPt[1] + centerDist * (byRaw / bLen)),
  ];

  // Determine exact short-arc direction from tanA to tanB around center.
  const arcCross =
    (tanA[0] - center[0]) * (tanB[1] - center[1]) -
    (tanA[1] - center[1]) * (tanB[0] - center[0]);
  const ccw = arcCross > 0;

  const prefix = params.idPrefix?.trim() || 'fillet';
  const constrain = params.constrain ?? true;
  const construction = lineA.construction && lineB.construction;
  const allocator = new DeterministicIdAllocator(sketch.entities, sketch.constraints);

  const pTanAId = allocator.allocEntity(`${prefix}-pt`);
  const pTanBId = allocator.allocEntity(`${prefix}-pt`);
  const pCenterId = allocator.allocEntity(`${prefix}-c`);
  const arcId = allocator.allocEntity(`${prefix}-a`);

  const excludePair = new Set<SketchEntityId>([lineA.id, lineB.id]);
  const removableCornerIds = new Set<SketchPointId>();
  for (const cpId of sharedCornerPointIds) {
    if (!isPointReferencedByAny(sketch.entities, cpId, excludePair)) {
      removableCornerIds.add(cpId);
    }
  }

  const nextEntities: (TEntity | ExtendedSketchEntity)[] = [];
  for (const e of sketch.entities) {
    if (e.kind === 'point' && removableCornerIds.has(e.id)) {
      continue;
    }
    if (e.id === lineA.id && e.kind === 'line') {
      nextEntities.push(
        aCornerIsStart
          ? { ...e, startPointId: pTanAId }
          : { ...e, endPointId: pTanAId },
      );
      continue;
    }
    if (e.id === lineB.id && e.kind === 'line') {
      nextEntities.push(
        bCornerIsStart
          ? { ...e, startPointId: pTanBId }
          : { ...e, endPointId: pTanBId },
      );
      continue;
    }
    nextEntities.push(cloneEntity(e));
  }

  nextEntities.push(
    { id: pTanAId, kind: 'point', x: tanA[0], y: tanA[1], construction },
    { id: pTanBId, kind: 'point', x: tanB[0], y: tanB[1], construction },
    { id: pCenterId, kind: 'point', x: center[0], y: center[1], construction: true },
    {
      id: arcId,
      kind: 'arc',
      centerPointId: pCenterId,
      startPointId: pTanAId,
      endPointId: pTanBId,
      radius: params.radius,
      ccw,
      construction,
    },
  );

  const warnings: string[] = [];
  const nextConstraints: (TConstraint | ExtendedSketchConstraint)[] = [];
  for (const c of sketch.constraints) {
    if (removableCornerIds.size > 0 && constraintReferencesAny(c, removableCornerIds)) {
      warnings.push(`Dropped constraint "${c.id}" referencing replaced corner vertex`);
      continue;
    }
    nextConstraints.push(cloneConstraint(c));
  }

  const createdConstraintIds: SketchConstraintId[] = [];
  if (constrain) {
    const tanAId = allocator.allocConstraint(`${prefix}-tan`);
    const tanBId = allocator.allocConstraint(`${prefix}-tan`);
    const radId = allocator.allocConstraint(`${prefix}-rad`);
    nextConstraints.push(
      { id: tanAId, kind: 'tangent', entityAId: lineA.id, entityBId: arcId, driving: true },
      { id: tanBId, kind: 'tangent', entityAId: lineB.id, entityBId: arcId, driving: true },
      { id: radId, kind: 'radius', entityId: arcId, value: params.radius, driving: true },
    );
    createdConstraintIds.push(tanAId, tanBId, radId);
  }

  return {
    sketch: {
      plane: sketch.plane,
      entities: nextEntities,
      constraints: nextConstraints,
    },
    createdEntityIds: [pTanAId, pTanBId, pCenterId, arcId],
    createdConstraintIds,
    warnings,
  };
}
