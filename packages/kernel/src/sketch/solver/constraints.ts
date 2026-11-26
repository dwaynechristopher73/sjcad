import type {
  SketchArcEntity,
  SketchCircleEntity,
  SketchConstraintId,
  SketchEllipseEntity,
  SketchEntityId,
  SketchLineEntity,
  SketchPointEntity,
  SketchPointId,
  Vec2,
} from '../sketch-schema.js';
import {
  evaluateResolvedSpline2D,
  getSplinePointIds,
  resolveSplineBasisFromCoords,
  type CurveEndpointSelector,
  type M4SketchConstraint,
  type M4SketchEntity,
  type SketchSplineEntity,
} from '../sketch-spline.js';

const EPS_LEN = 1e-12;

export interface CompiledEquation {
  /** Null for internal arc-radius or point.fixed equations; non-null for user constraints. */
  readonly ownerConstraintId: SketchConstraintId | null;
  /** True for internal equations (arc radial equations & point.fixed), pinned first in QR. */
  readonly isInternal: boolean;
  /** Variable indices referenced by this equation (for connected-component partitioning). */
  readonly varIndices: readonly number[];
  /** Evaluate residual in canonical mm and optionally accumulate row derivatives into `jacobian`. */
  evaluate(
    x: Float64Array,
    rowIndex: number,
    colCount: number,
    jacobian: Float64Array | null,
  ): number;
}

export interface CompiledSketchSystem {
  readonly entities: readonly M4SketchEntity[];
  readonly pointMap: ReadonlyMap<SketchPointId, SketchPointEntity>;
  readonly lineMap: ReadonlyMap<SketchEntityId, SketchLineEntity>;
  readonly circleMap: ReadonlyMap<SketchEntityId, SketchCircleEntity>;
  readonly arcMap: ReadonlyMap<SketchEntityId, SketchArcEntity>;
  readonly ellipseMap: ReadonlyMap<SketchEntityId, SketchEllipseEntity>;
  readonly splineMap: ReadonlyMap<SketchEntityId, SketchSplineEntity>;
  /** Map from point ID -> starting variable index (x = idx, y = idx + 1). */
  readonly pointVarIndex: ReadonlyMap<SketchPointId, number>;
  /** Map from circle/arc ID -> radius variable index. */
  readonly radiusVarIndex: ReadonlyMap<SketchEntityId, number>;
  /** Variable indices that correspond to circle/arc radii (for positivity guard). */
  readonly radiusVarIndices: readonly number[];
  /** Total scalar variables `n`. */
  readonly variableCount: number;
  /** Initial parameter vector `x0` of length `n`. */
  readonly initialState: Float64Array;
  /** Characteristic sketch scale `L_char = clamp(bboxDiag, 0.05, 1000.0)` in mm. */
  readonly charScale: number;
  /** All driving scalar equations, ordered with internal equations first (pinned for QR). */
  readonly equations: readonly CompiledEquation[];
  /** Count of leading internal equations (arc radial equations + point.fixed). */
  readonly internalEquationCount: number;
  /** Non-driving constraints to be evaluated post-solve. */
  readonly drivenConstraints: readonly M4SketchConstraint[];
  /** Driving coincident point pairs for post-solve cluster mean snapping. */
  readonly coincidentPairs: readonly (readonly [SketchPointId, SketchPointId])[];
}

function addJac(
  jacobian: Float64Array | null,
  row: number,
  colCount: number,
  col: number,
  delta: number,
): void {
  if (jacobian !== null) {
    const idx = row * colCount + col;
    jacobian[idx] = jacobian[idx]! + delta;
  }
}

function uniqueVarIndices(indices: readonly number[]): readonly number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const idx of indices) {
    if (!seen.has(idx)) {
      seen.add(idx);
      out.push(idx);
    }
  }
  return out;
}

function computeSignedLineDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const ux = x2 - x1;
  const uy = y2 - y1;
  const lu = Math.hypot(ux, uy);
  if (lu <= EPS_LEN) {
    return 0;
  }
  const wx = px - x1;
  const wy = py - y1;
  return (wx * uy - wy * ux) / lu;
}

function evalPointOnLine(
  x: Float64Array,
  pIdx: number,
  p1Idx: number,
  p2Idx: number,
  sign: number,
  offset: number,
  row: number,
  colCount: number,
  jacobian: Float64Array | null,
): number {
  const px = x[pIdx]!;
  const py = x[pIdx + 1]!;
  const x1 = x[p1Idx]!;
  const y1 = x[p1Idx + 1]!;
  const x2 = x[p2Idx]!;
  const y2 = x[p2Idx + 1]!;

  const ux = x2 - x1;
  const uy = y2 - y1;
  const lu = Math.hypot(ux, uy);
  if (lu <= EPS_LEN) {
    return -offset;
  }

  const wx = px - x1;
  const wy = py - y1;
  const invLu = 1 / lu;
  const uhx = ux * invLu;
  const uhy = uy * invLu;
  const dPerp = (wx * uy - wy * ux) * invLu;

  if (jacobian !== null) {
    const gPx = sign * uhy;
    const gPy = sign * -uhx;
    const gUx = sign * ((-wy - dPerp * uhx) * invLu);
    const gUy = sign * ((wx - dPerp * uhy) * invLu);

    addJac(jacobian, row, colCount, pIdx, gPx);
    addJac(jacobian, row, colCount, pIdx + 1, gPy);
    addJac(jacobian, row, colCount, p2Idx, gUx);
    addJac(jacobian, row, colCount, p2Idx + 1, gUy);
    addJac(jacobian, row, colCount, p1Idx, -gPx - gUx);
    addJac(jacobian, row, colCount, p1Idx + 1, -gPy - gUy);
  }

  return sign * dPerp - offset;
}

function evalParallelVectors(
  x: Float64Array,
  uStartIdx: number,
  uEndIdx: number,
  vStartIdx: number,
  vEndIdx: number,
  charScale: number,
  row: number,
  colCount: number,
  jacobian: Float64Array | null,
): number {
  const ux = x[uEndIdx]! - x[uStartIdx]!;
  const uy = x[uEndIdx + 1]! - x[uStartIdx + 1]!;
  const vx = x[vEndIdx]! - x[vStartIdx]!;
  const vy = x[vEndIdx + 1]! - x[vStartIdx + 1]!;

  const lu = Math.hypot(ux, uy);
  const lv = Math.hypot(vx, vy);
  if (lu <= EPS_LEN || lv <= EPS_LEN) {
    return 0;
  }

  const invLu = 1 / lu;
  const invLv = 1 / lv;
  const uhx = ux * invLu;
  const uhy = uy * invLu;
  const vhx = vx * invLv;
  const vhy = vy * invLv;
  const s = uhx * vhy - uhy * vhx;

  if (jacobian !== null) {
    const su = charScale * invLu;
    const sv = charScale * invLv;
    const gUx = su * (vhy - s * uhx);
    const gUy = su * (-vhx - s * uhy);
    const gVx = sv * (-uhy - s * vhx);
    const gVy = sv * (uhx - s * vhy);

    addJac(jacobian, row, colCount, uEndIdx, gUx);
    addJac(jacobian, row, colCount, uEndIdx + 1, gUy);
    addJac(jacobian, row, colCount, uStartIdx, -gUx);
    addJac(jacobian, row, colCount, uStartIdx + 1, -gUy);
    addJac(jacobian, row, colCount, vEndIdx, gVx);
    addJac(jacobian, row, colCount, vEndIdx + 1, gVy);
    addJac(jacobian, row, colCount, vStartIdx, -gVx);
    addJac(jacobian, row, colCount, vStartIdx + 1, -gVy);
  }

  return charScale * s;
}

function evalPerpendicularVectors(
  x: Float64Array,
  uStartIdx: number,
  uEndIdx: number,
  vStartIdx: number,
  vEndIdx: number,
  charScale: number,
  row: number,
  colCount: number,
  jacobian: Float64Array | null,
): number {
  const ux = x[uEndIdx]! - x[uStartIdx]!;
  const uy = x[uEndIdx + 1]! - x[uStartIdx + 1]!;
  const vx = x[vEndIdx]! - x[vStartIdx]!;
  const vy = x[vEndIdx + 1]! - x[vStartIdx + 1]!;

  const lu = Math.hypot(ux, uy);
  const lv = Math.hypot(vx, vy);
  if (lu <= EPS_LEN || lv <= EPS_LEN) {
    return 0;
  }

  const invLu = 1 / lu;
  const invLv = 1 / lv;
  const uhx = ux * invLu;
  const uhy = uy * invLu;
  const vhx = vx * invLv;
  const vhy = vy * invLv;
  const c = uhx * vhx + uhy * vhy;

  if (jacobian !== null) {
    const su = charScale * invLu;
    const sv = charScale * invLv;
    const gUx = su * (vhx - c * uhx);
    const gUy = su * (vhy - c * uhy);
    const gVx = sv * (uhx - c * vhx);
    const gVy = sv * (uhy - c * vhy);

    addJac(jacobian, row, colCount, uEndIdx, gUx);
    addJac(jacobian, row, colCount, uEndIdx + 1, gUy);
    addJac(jacobian, row, colCount, uStartIdx, -gUx);
    addJac(jacobian, row, colCount, uStartIdx + 1, -gUy);
    addJac(jacobian, row, colCount, vEndIdx, gVx);
    addJac(jacobian, row, colCount, vEndIdx + 1, gVy);
    addJac(jacobian, row, colCount, vStartIdx, -gVx);
    addJac(jacobian, row, colCount, vStartIdx + 1, -gVy);
  }

  return charScale * c;
}

function evalPointCircleDist(
  x: Float64Array,
  pIdx: number,
  cIdx: number,
  rIdx: number,
  row: number,
  colCount: number,
  jacobian: Float64Array | null,
): number {
  const dx = x[pIdx]! - x[cIdx]!;
  const dy = x[pIdx + 1]! - x[cIdx + 1]!;
  const dist = Math.hypot(dx, dy);
  const radius = x[rIdx]!;

  if (jacobian !== null) {
    if (dist > EPS_LEN) {
      const invD = 1 / dist;
      const ux = dx * invD;
      const uy = dy * invD;
      addJac(jacobian, row, colCount, pIdx, ux);
      addJac(jacobian, row, colCount, pIdx + 1, uy);
      addJac(jacobian, row, colCount, cIdx, -ux);
      addJac(jacobian, row, colCount, cIdx + 1, -uy);
    }
    addJac(jacobian, row, colCount, rIdx, -1);
  }

  return dist - radius;
}

/**
 * Symmetric constraint equation 1: midpoint M = (P1 + P2)/2 lies on mirror line A -> B.
 * Residual: r1 = (M - A) × u_hat (signed perpendicular distance in canonical mm).
 */
function evalSymmetricMidpointOnLine(
  x: Float64Array,
  p1Idx: number,
  p2Idx: number,
  aIdx: number,
  bIdx: number,
  row: number,
  colCount: number,
  jacobian: Float64Array | null,
): number {
  const mx = 0.5 * (x[p1Idx]! + x[p2Idx]!);
  const my = 0.5 * (x[p1Idx + 1]! + x[p2Idx + 1]!);
  const ax = x[aIdx]!;
  const ay = x[aIdx + 1]!;
  const bx = x[bIdx]!;
  const by = x[bIdx + 1]!;

  const ux = bx - ax;
  const uy = by - ay;
  const lu = Math.hypot(ux, uy);
  if (lu <= EPS_LEN) {
    return 0;
  }

  const invLu = 1 / lu;
  const uhx = ux * invLu;
  const uhy = uy * invLu;
  const wx = mx - ax;
  const wy = my - ay;
  const r1 = (wx * uy - wy * ux) * invLu;

  if (jacobian !== null) {
    const gMx = uhy;
    const gMy = -uhx;
    const gUx = (-wy - r1 * uhx) * invLu;
    const gUy = (wx - r1 * uhy) * invLu;

    addJac(jacobian, row, colCount, p1Idx, 0.5 * gMx);
    addJac(jacobian, row, colCount, p1Idx + 1, 0.5 * gMy);
    addJac(jacobian, row, colCount, p2Idx, 0.5 * gMx);
    addJac(jacobian, row, colCount, p2Idx + 1, 0.5 * gMy);
    addJac(jacobian, row, colCount, bIdx, gUx);
    addJac(jacobian, row, colCount, bIdx + 1, gUy);
    addJac(jacobian, row, colCount, aIdx, -gMx - gUx);
    addJac(jacobian, row, colCount, aIdx + 1, -gMy - gUy);
  }

  return r1;
}

/**
 * Symmetric constraint equation 2: vector (P2 - P1) is perpendicular to mirror line direction u_hat.
 * Residual: r2 = (P2 - P1) · u_hat (signed parallel projection in canonical mm).
 */
function evalSymmetricPerpendicular(
  x: Float64Array,
  p1Idx: number,
  p2Idx: number,
  aIdx: number,
  bIdx: number,
  row: number,
  colCount: number,
  jacobian: Float64Array | null,
): number {
  const dx = x[p2Idx]! - x[p1Idx]!;
  const dy = x[p2Idx + 1]! - x[p1Idx + 1]!;
  const ux = x[bIdx]! - x[aIdx]!;
  const uy = x[bIdx + 1]! - x[aIdx + 1]!;
  const lu = Math.hypot(ux, uy);
  if (lu <= EPS_LEN) {
    return 0;
  }

  const invLu = 1 / lu;
  const uhx = ux * invLu;
  const uhy = uy * invLu;
  const r2 = dx * uhx + dy * uhy;

  if (jacobian !== null) {
    const gUx = (dx - r2 * uhx) * invLu;
    const gUy = (dy - r2 * uhy) * invLu;

    addJac(jacobian, row, colCount, p2Idx, uhx);
    addJac(jacobian, row, colCount, p2Idx + 1, uhy);
    addJac(jacobian, row, colCount, p1Idx, -uhx);
    addJac(jacobian, row, colCount, p1Idx + 1, -uhy);
    addJac(jacobian, row, colCount, bIdx, gUx);
    addJac(jacobian, row, colCount, bIdx + 1, gUy);
    addJac(jacobian, row, colCount, aIdx, -gUx);
    addJac(jacobian, row, colCount, aIdx + 1, -gUy);
  }

  return r2;
}

class PointUnionFind {
  readonly #parent = new Map<SketchPointId, SketchPointId>();

  find(id: SketchPointId): SketchPointId {
    let curr = id;
    while (true) {
      const p = this.#parent.get(curr);
      if (p === undefined || p === curr) {
        break;
      }
      curr = p;
    }
    let node = id;
    while (node !== curr) {
      const next = this.#parent.get(node)!;
      this.#parent.set(node, curr);
      node = next;
    }
    return curr;
  }

  union(a: SketchPointId, b: SketchPointId): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.#parent.set(rb, ra);
    }
  }

  connected(a: SketchPointId, b: SketchPointId): boolean {
    return a === b || this.find(a) === this.find(b);
  }
}

function requirePointVar(
  pointVarIndex: ReadonlyMap<SketchPointId, number>,
  id: SketchPointId,
  context: string,
): number {
  const idx = pointVarIndex.get(id);
  if (idx === undefined) {
    throw new Error(`Sketch constraint "${context}" references unknown point "${id}"`);
  }
  return idx;
}

function requireLine(
  lineMap: ReadonlyMap<SketchEntityId, SketchLineEntity>,
  id: SketchEntityId,
  context: string,
): SketchLineEntity {
  const line = lineMap.get(id);
  if (line === undefined) {
    throw new Error(`Sketch constraint "${context}" references unknown line "${id}"`);
  }
  return line;
}

function resolveCircular(
  circleMap: ReadonlyMap<SketchEntityId, SketchCircleEntity>,
  arcMap: ReadonlyMap<SketchEntityId, SketchArcEntity>,
  id: SketchEntityId,
  context: string,
): SketchCircleEntity | SketchArcEntity {
  const circ = circleMap.get(id);
  if (circ !== undefined) {
    return circ;
  }
  const arc = arcMap.get(id);
  if (arc !== undefined) {
    return arc;
  }
  throw new Error(`Sketch constraint "${context}" references unknown circle/arc "${id}"`);
}

function resolveHVPoints(
  constraint: {
    readonly id: SketchConstraintId;
    readonly entityId?: SketchEntityId | undefined;
    readonly pointAId?: SketchPointId | undefined;
    readonly pointBId?: SketchPointId | undefined;
  },
  lineMap: ReadonlyMap<SketchEntityId, SketchLineEntity>,
): readonly [SketchPointId, SketchPointId] {
  if (constraint.entityId !== undefined) {
    const line = requireLine(lineMap, constraint.entityId, constraint.id);
    return [line.startPointId, line.endPointId];
  }
  if (constraint.pointAId !== undefined && constraint.pointBId !== undefined) {
    return [constraint.pointAId, constraint.pointBId];
  }
  throw new Error(
    `Horizontal/Vertical constraint "${constraint.id}" requires either entityId (line) or pointAId + pointBId`,
  );
}

function computeCharacteristicScale(
  points: readonly SketchPointEntity[],
  circles: readonly SketchCircleEntity[],
  arcs: readonly SketchArcEntity[],
  ellipses: readonly SketchEllipseEntity[],
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity>,
): number {
  if (points.length === 0) {
    return 10.0;
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  for (const c of circles) {
    const center = pointMap.get(c.centerPointId);
    if (center !== undefined) {
      const r = Math.abs(c.radius);
      if (center.x - r < minX) minX = center.x - r;
      if (center.y - r < minY) minY = center.y - r;
      if (center.x + r > maxX) maxX = center.x + r;
      if (center.y + r > maxY) maxY = center.y + r;
    }
  }
  for (const a of arcs) {
    const center = pointMap.get(a.centerPointId);
    if (center !== undefined) {
      const r = Math.abs(a.radius);
      if (center.x - r < minX) minX = center.x - r;
      if (center.y - r < minY) minY = center.y - r;
      if (center.x + r > maxX) maxX = center.x + r;
      if (center.y + r > maxY) maxY = center.y + r;
    }
  }
  for (const e of ellipses) {
    const center = pointMap.get(e.centerPointId);
    if (center !== undefined) {
      const r = Math.max(Math.abs(e.majorRadius), Math.abs(e.minorRadius));
      if (center.x - r < minX) minX = center.x - r;
      if (center.y - r < minY) minY = center.y - r;
      if (center.x + r > maxX) maxX = center.x + r;
      if (center.y + r > maxY) maxY = center.y + r;
    }
  }

  const diag = Math.hypot(maxX - minX, maxY - minY);
  if (!Number.isFinite(diag) || diag <= EPS_LEN) {
    return 10.0;
  }
  return Math.max(0.05, Math.min(1000.0, diag));
}

interface JoinCurveRef {
  readonly entity: SketchLineEntity | SketchArcEntity | SketchSplineEntity;
  readonly end: CurveEndpointSelector;
  readonly endpointId: SketchPointId;
  readonly varIndices: readonly number[];
  /** Evaluate oriented unit tangent and signed curvature at the chosen endpoint. */
  evaluateJet(x: Float64Array, travelSign: 1 | -1): {
    readonly tx: number;
    readonly ty: number;
    readonly kappa: number;
  };
}

function buildJoinCurveRef(
  entity: SketchLineEntity | SketchArcEntity | SketchSplineEntity,
  end: CurveEndpointSelector,
  pointVarIndex: ReadonlyMap<SketchPointId, number>,
  radiusVarIndex: ReadonlyMap<SketchEntityId, number>,
  cid: string,
): JoinCurveRef {
  if (entity.kind === 'line') {
    const sIdx = requirePointVar(pointVarIndex, entity.startPointId, cid);
    const eIdx = requirePointVar(pointVarIndex, entity.endPointId, cid);
    const endpointId = end === 'start' ? entity.startPointId : entity.endPointId;
    return {
      entity,
      end,
      endpointId,
      varIndices: uniqueVarIndices([sIdx, sIdx + 1, eIdx, eIdx + 1]),
      evaluateJet(x, travelSign) {
        const dx = x[eIdx]! - x[sIdx]!;
        const dy = x[eIdx + 1]! - x[sIdx + 1]!;
        const len = Math.hypot(dx, dy);
        if (len <= EPS_LEN) {
          return { tx: travelSign, ty: 0, kappa: 0 };
        }
        return {
          tx: (travelSign * dx) / len,
          ty: (travelSign * dy) / len,
          kappa: 0,
        };
      },
    };
  }

  if (entity.kind === 'arc') {
    const cIdx = requirePointVar(pointVarIndex, entity.centerPointId, cid);
    const endpointId = end === 'start' ? entity.startPointId : entity.endPointId;
    const pIdx = requirePointVar(pointVarIndex, endpointId, cid);
    const rIdx = radiusVarIndex.get(entity.id)!;
    const ccwSign = entity.ccw ? 1 : -1;
    return {
      entity,
      end,
      endpointId,
      varIndices: uniqueVarIndices([cIdx, cIdx + 1, pIdx, pIdx + 1, rIdx]),
      evaluateJet(x, travelSign) {
        const rx = x[pIdx]! - x[cIdx]!;
        const ry = x[pIdx + 1]! - x[cIdx + 1]!;
        const rLen = Math.hypot(rx, ry);
        const radius = Math.max(x[rIdx]!, EPS_LEN);
        if (rLen <= EPS_LEN) {
          return { tx: travelSign, ty: 0, kappa: (travelSign * ccwSign) / radius };
        }
        // CCW tangent at P is (-ry, rx) / rLen; CW tangent is (ry, -rx) / rLen.
        const rawTx = (-ccwSign * ry) / rLen;
        const rawTy = (ccwSign * rx) / rLen;
        return {
          tx: travelSign * rawTx,
          ty: travelSign * rawTy,
          kappa: (travelSign * ccwSign) / radius,
        };
      },
    };
  }

  // entity.kind === 'spline'
  const ptIds = getSplinePointIds(entity);
  const ptVarIndices = ptIds.map((pid) => requirePointVar(pointVarIndex, pid, cid));
  const vars: number[] = [];
  for (const idx of ptVarIndices) {
    vars.push(idx, idx + 1);
  }
  const endpointId = end === 'start' ? entity.startPointId : entity.endPointId;
  return {
    entity,
    end,
    endpointId,
    varIndices: uniqueVarIndices(vars),
    evaluateJet(x, travelSign) {
      const coords: Vec2[] = ptVarIndices.map((idx) => [x[idx]!, x[idx + 1]!]);
      const basis = resolveSplineBasisFromCoords(entity, coords);
      const tParam =
        end === 'start'
          ? basis.flatKnots[basis.degree]!
          : basis.flatKnots[basis.controlPoints.length]!;
      const ev = evaluateResolvedSpline2D(basis, tParam);
      return {
        tx: travelSign * ev.tangent[0],
        ty: travelSign * ev.tangent[1],
        kappa: travelSign * ev.signedCurvature,
      };
    },
  };
}

function resolveJoinPairEndpoints(
  entA: SketchLineEntity | SketchArcEntity | SketchSplineEntity,
  entB: SketchLineEntity | SketchArcEntity | SketchSplineEntity,
  explicitEndA: CurveEndpointSelector | undefined,
  explicitEndB: CurveEndpointSelector | undefined,
  uf: PointUnionFind,
  pointVarIndex: ReadonlyMap<SketchPointId, number>,
  initialState: Float64Array,
): readonly [CurveEndpointSelector, CurveEndpointSelector] {
  if (explicitEndA !== undefined && explicitEndB !== undefined) {
    return [explicitEndA, explicitEndB];
  }
  const endsA: readonly CurveEndpointSelector[] =
    explicitEndA !== undefined ? [explicitEndA] : ['end', 'start'];
  const endsB: readonly CurveEndpointSelector[] =
    explicitEndB !== undefined ? [explicitEndB] : ['start', 'end'];

  const getPtId = (
    ent: SketchLineEntity | SketchArcEntity | SketchSplineEntity,
    end: CurveEndpointSelector,
  ): SketchPointId => (end === 'start' ? ent.startPointId : ent.endPointId);

  // Prefer directly shared or coincident-connected endpoints.
  for (const eA of endsA) {
    const pA = getPtId(entA, eA);
    for (const eB of endsB) {
      const pB = getPtId(entB, eB);
      if (uf.connected(pA, pB)) {
        return [eA, eB];
      }
    }
  }

  // Otherwise pick the geometrically closest endpoint pair at initialState.
  let bestPair: readonly [CurveEndpointSelector, CurveEndpointSelector] = [endsA[0]!, endsB[0]!];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const eA of endsA) {
    const idxA = pointVarIndex.get(getPtId(entA, eA));
    if (idxA === undefined) continue;
    for (const eB of endsB) {
      const idxB = pointVarIndex.get(getPtId(entB, eB));
      if (idxB === undefined) continue;
      const d = Math.hypot(
        initialState[idxA]! - initialState[idxB]!,
        initialState[idxA + 1]! - initialState[idxB + 1]!,
      );
      if (d < bestDist) {
        bestDist = d;
        bestPair = [eA, eB];
      }
    }
  }
  return bestPair;
}

function evalScalarWithCentralDiffJacobian(
  x: Float64Array,
  vars: readonly number[],
  row: number,
  colCount: number,
  jacobian: Float64Array | null,
  fn: (state: Float64Array) => number,
): number {
  const val = fn(x);
  if (jacobian !== null) {
    for (let k = 0; k < vars.length; k++) {
      const col = vars[k]!;
      const base = x[col]!;
      const h = 1e-7 * Math.max(1, Math.abs(base));
      try {
        x[col] = base + h;
        const fPlus = fn(x);
        x[col] = base - h;
        const fMinus = fn(x);
        const deriv = (fPlus - fMinus) / (2 * h);
        addJac(jacobian, row, colCount, col, deriv);
      } finally {
        x[col] = base;
      }
    }
  }
  return val;
}

/**
 * Compile sketch entities and constraints into a flat variable vector `x0` and
 * exact analytical scalar equation list with characteristic scaling `L_char`.
 */
export function compileSketchSystem(
  entities: readonly M4SketchEntity[],
  constraints: readonly M4SketchConstraint[],
): CompiledSketchSystem {
  const pointMap = new Map<SketchPointId, SketchPointEntity>();
  const lineMap = new Map<SketchEntityId, SketchLineEntity>();
  const circleMap = new Map<SketchEntityId, SketchCircleEntity>();
  const arcMap = new Map<SketchEntityId, SketchArcEntity>();
  const ellipseMap = new Map<SketchEntityId, SketchEllipseEntity>();
  const splineMap = new Map<SketchEntityId, SketchSplineEntity>();

  const points: SketchPointEntity[] = [];
  const circles: SketchCircleEntity[] = [];
  const arcs: SketchArcEntity[] = [];
  const ellipses: SketchEllipseEntity[] = [];

  for (const entity of entities) {
    switch (entity.kind) {
      case 'point':
        pointMap.set(entity.id, entity);
        points.push(entity);
        break;
      case 'line':
        lineMap.set(entity.id, entity);
        break;
      case 'circle':
        circleMap.set(entity.id, entity);
        circles.push(entity);
        break;
      case 'arc':
        arcMap.set(entity.id, entity);
        arcs.push(entity);
        break;
      case 'ellipse':
        if (!Number.isFinite(entity.majorRadius) || entity.majorRadius <= 0) {
          throw new RangeError(`Sketch ellipse "${entity.id}" must have positive finite majorRadius`);
        }
        if (!Number.isFinite(entity.minorRadius) || entity.minorRadius <= 0) {
          throw new RangeError(`Sketch ellipse "${entity.id}" must have positive finite minorRadius`);
        }
        if (!Number.isFinite(entity.rotationRad)) {
          throw new RangeError(`Sketch ellipse "${entity.id}" must have finite rotationRad`);
        }
        ellipseMap.set(entity.id, entity);
        ellipses.push(entity);
        break;
      case 'spline': {
        const ptIds = getSplinePointIds(entity);
        if (ptIds.length < 2) {
          throw new RangeError(`Sketch spline "${entity.id}" requires at least 2 points`);
        }
        if (!Number.isInteger(entity.degree) || entity.degree < 1) {
          throw new RangeError(`Sketch spline "${entity.id}" degree must be an integer >= 1`);
        }
        splineMap.set(entity.id, entity);
        break;
      }
    }
  }

  const pointVarIndex = new Map<SketchPointId, number>();
  const radiusVarIndex = new Map<SketchEntityId, number>();
  const radiusVarIndices: number[] = [];
  const initialValues: number[] = [];

  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      throw new RangeError(`Sketch point "${p.id}" must have finite coordinates`);
    }
    pointVarIndex.set(p.id, initialValues.length);
    initialValues.push(p.x, p.y);
  }

  for (const c of circles) {
    if (!Number.isFinite(c.radius) || c.radius <= 0) {
      throw new RangeError(`Sketch circle "${c.id}" must have positive finite radius`);
    }
    const idx = initialValues.length;
    radiusVarIndex.set(c.id, idx);
    radiusVarIndices.push(idx);
    initialValues.push(c.radius);
  }

  for (const a of arcs) {
    if (!Number.isFinite(a.radius) || a.radius <= 0) {
      throw new RangeError(`Sketch arc "${a.id}" must have positive finite radius`);
    }
    const idx = initialValues.length;
    radiusVarIndex.set(a.id, idx);
    radiusVarIndices.push(idx);
    initialValues.push(a.radius);
  }

  const initialState = new Float64Array(initialValues);
  const charScale = computeCharacteristicScale(points, circles, arcs, ellipses, pointMap);

  // Build coincident equivalence classes so shared-endpoint tangency works both for
  // directly shared point IDs and for distinct endpoints joined by a driving coincident constraint.
  const uf = new PointUnionFind();
  const coincidentPairs: (readonly [SketchPointId, SketchPointId])[] = [];
  for (const c of constraints) {
    if (c.driving && c.kind === 'coincident') {
      uf.union(c.pointAId, c.pointBId);
      coincidentPairs.push([c.pointAId, c.pointBId]);
    }
  }

  const internalEquations: CompiledEquation[] = [];
  const userEquations: CompiledEquation[] = [];
  const drivenConstraints: M4SketchConstraint[] = [];

  // 1. Internal equations for point.fixed === true (equivalent to Fix constraint).
  for (const p of points) {
    if (p.fixed === true) {
      const pIdx = pointVarIndex.get(p.id)!;
      const fx = p.x;
      const fy = p.y;
      internalEquations.push(
        {
          ownerConstraintId: null,
          isInternal: true,
          varIndices: [pIdx],
          evaluate(x, row, colCount, jacobian) {
            addJac(jacobian, row, colCount, pIdx, 1);
            return x[pIdx]! - fx;
          },
        },
        {
          ownerConstraintId: null,
          isInternal: true,
          varIndices: [pIdx + 1],
          evaluate(x, row, colCount, jacobian) {
            addJac(jacobian, row, colCount, pIdx + 1, 1);
            return x[pIdx + 1]! - fy;
          },
        },
      );
    }
  }

  // 2. Internal Euclidean radial equations for each SketchArcEntity (2 equations per arc).
  for (const arc of arcs) {
    const cIdx = requirePointVar(pointVarIndex, arc.centerPointId, arc.id);
    const sIdx = requirePointVar(pointVarIndex, arc.startPointId, arc.id);
    const eIdx = requirePointVar(pointVarIndex, arc.endPointId, arc.id);
    const rIdx = radiusVarIndex.get(arc.id)!;

    internalEquations.push(
      {
        ownerConstraintId: null,
        isInternal: true,
        varIndices: uniqueVarIndices([sIdx, sIdx + 1, cIdx, cIdx + 1, rIdx]),
        evaluate(x, row, colCount, jacobian) {
          return evalPointCircleDist(x, sIdx, cIdx, rIdx, row, colCount, jacobian);
        },
      },
      {
        ownerConstraintId: null,
        isInternal: true,
        varIndices: uniqueVarIndices([eIdx, eIdx + 1, cIdx, cIdx + 1, rIdx]),
        evaluate(x, row, colCount, jacobian) {
          return evalPointCircleDist(x, eIdx, cIdx, rIdx, row, colCount, jacobian);
        },
      },
    );
  }

  // 3. User constraints (all 18 M2.1 constraint kinds).
  for (const constraint of constraints) {
    if (!constraint.driving) {
      drivenConstraints.push(constraint);
      continue;
    }

    const cid = constraint.id;
    switch (constraint.kind) {
      case 'coincident': {
        const aIdx = requirePointVar(pointVarIndex, constraint.pointAId, cid);
        const bIdx = requirePointVar(pointVarIndex, constraint.pointBId, cid);
        userEquations.push(
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: uniqueVarIndices([aIdx, bIdx]),
            evaluate(x, row, colCount, jacobian) {
              addJac(jacobian, row, colCount, aIdx, 1);
              addJac(jacobian, row, colCount, bIdx, -1);
              return x[aIdx]! - x[bIdx]!;
            },
          },
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: uniqueVarIndices([aIdx + 1, bIdx + 1]),
            evaluate(x, row, colCount, jacobian) {
              addJac(jacobian, row, colCount, aIdx + 1, 1);
              addJac(jacobian, row, colCount, bIdx + 1, -1);
              return x[aIdx + 1]! - x[bIdx + 1]!;
            },
          },
        );
        break;
      }

      case 'fix': {
        const pIdx = requirePointVar(pointVarIndex, constraint.pointId, cid);
        const fx = constraint.x;
        const fy = constraint.y;
        userEquations.push(
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: [pIdx],
            evaluate(x, row, colCount, jacobian) {
              addJac(jacobian, row, colCount, pIdx, 1);
              return x[pIdx]! - fx;
            },
          },
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: [pIdx + 1],
            evaluate(x, row, colCount, jacobian) {
              addJac(jacobian, row, colCount, pIdx + 1, 1);
              return x[pIdx + 1]! - fy;
            },
          },
        );
        break;
      }

      case 'horizontal': {
        const [p1Id, p2Id] = resolveHVPoints(constraint, lineMap);
        const p1Idx = requirePointVar(pointVarIndex, p1Id, cid);
        const p2Idx = requirePointVar(pointVarIndex, p2Id, cid);
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: uniqueVarIndices([p1Idx + 1, p2Idx + 1]),
          evaluate(x, row, colCount, jacobian) {
            addJac(jacobian, row, colCount, p1Idx + 1, -1);
            addJac(jacobian, row, colCount, p2Idx + 1, 1);
            return x[p2Idx + 1]! - x[p1Idx + 1]!;
          },
        });
        break;
      }

      case 'vertical': {
        const [p1Id, p2Id] = resolveHVPoints(constraint, lineMap);
        const p1Idx = requirePointVar(pointVarIndex, p1Id, cid);
        const p2Idx = requirePointVar(pointVarIndex, p2Id, cid);
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: uniqueVarIndices([p1Idx, p2Idx]),
          evaluate(x, row, colCount, jacobian) {
            addJac(jacobian, row, colCount, p1Idx, -1);
            addJac(jacobian, row, colCount, p2Idx, 1);
            return x[p2Idx]! - x[p1Idx]!;
          },
        });
        break;
      }

      case 'parallel': {
        const lA = requireLine(lineMap, constraint.lineAId, cid);
        const lB = requireLine(lineMap, constraint.lineBId, cid);
        const p1Idx = requirePointVar(pointVarIndex, lA.startPointId, cid);
        const p2Idx = requirePointVar(pointVarIndex, lA.endPointId, cid);
        const p3Idx = requirePointVar(pointVarIndex, lB.startPointId, cid);
        const p4Idx = requirePointVar(pointVarIndex, lB.endPointId, cid);
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: uniqueVarIndices([
            p1Idx,
            p1Idx + 1,
            p2Idx,
            p2Idx + 1,
            p3Idx,
            p3Idx + 1,
            p4Idx,
            p4Idx + 1,
          ]),
          evaluate(x, row, colCount, jacobian) {
            return evalParallelVectors(
              x,
              p1Idx,
              p2Idx,
              p3Idx,
              p4Idx,
              charScale,
              row,
              colCount,
              jacobian,
            );
          },
        });
        break;
      }

      case 'perpendicular': {
        const lA = requireLine(lineMap, constraint.lineAId, cid);
        const lB = requireLine(lineMap, constraint.lineBId, cid);
        const p1Idx = requirePointVar(pointVarIndex, lA.startPointId, cid);
        const p2Idx = requirePointVar(pointVarIndex, lA.endPointId, cid);
        const p3Idx = requirePointVar(pointVarIndex, lB.startPointId, cid);
        const p4Idx = requirePointVar(pointVarIndex, lB.endPointId, cid);
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: uniqueVarIndices([
            p1Idx,
            p1Idx + 1,
            p2Idx,
            p2Idx + 1,
            p3Idx,
            p3Idx + 1,
            p4Idx,
            p4Idx + 1,
          ]),
          evaluate(x, row, colCount, jacobian) {
            return evalPerpendicularVectors(
              x,
              p1Idx,
              p2Idx,
              p3Idx,
              p4Idx,
              charScale,
              row,
              colCount,
              jacobian,
            );
          },
        });
        break;
      }

      case 'tangent': {
        const splineA = splineMap.get(constraint.entityAId);
        const splineB = splineMap.get(constraint.entityBId);
        if (splineA !== undefined || splineB !== undefined) {
          const resolveJoinable = (
            id: SketchEntityId,
          ): SketchLineEntity | SketchArcEntity | SketchSplineEntity => {
            const sp = splineMap.get(id);
            if (sp !== undefined) return sp;
            const ln = lineMap.get(id);
            if (ln !== undefined) return ln;
            const ar = arcMap.get(id);
            if (ar !== undefined) return ar;
            throw new Error(
              `Tangent constraint "${cid}" with spline requires line, arc, or spline partner; unknown "${id}"`,
            );
          };
          const entA = resolveJoinable(constraint.entityAId);
          const entB = resolveJoinable(constraint.entityBId);
          const [endA, endB] = resolveJoinPairEndpoints(
            entA,
            entB,
            undefined,
            undefined,
            uf,
            pointVarIndex,
            initialState,
          );
          const refA = buildJoinCurveRef(entA, endA, pointVarIndex, radiusVarIndex, cid);
          const refB = buildJoinCurveRef(entB, endB, pointVarIndex, radiusVarIndex, cid);
          const signA: 1 | -1 = endA === 'end' ? 1 : -1;
          const signB: 1 | -1 = endB === 'start' ? 1 : -1;
          const vars = uniqueVarIndices([...refA.varIndices, ...refB.varIndices]);
          userEquations.push({
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: vars,
            evaluate(x, row, colCount, jacobian) {
              return evalScalarWithCentralDiffJacobian(x, vars, row, colCount, jacobian, (st) => {
                const jA = refA.evaluateJet(st, signA);
                const jB = refB.evaluateJet(st, signB);
                return charScale * (jA.tx * jB.ty - jA.ty * jB.tx);
              });
            },
          });
          break;
        }

        const lineA = lineMap.get(constraint.entityAId);
        const lineB = lineMap.get(constraint.entityBId);

        if (lineA !== undefined || lineB !== undefined) {
          if (lineA !== undefined && lineB !== undefined) {
            throw new Error(`Tangent constraint "${cid}" cannot connect two lines`);
          }
          const line = lineA ?? lineB!;
          const circId = lineA !== undefined ? constraint.entityBId : constraint.entityAId;
          const circ = resolveCircular(circleMap, arcMap, circId, cid);

          const p1Idx = requirePointVar(pointVarIndex, line.startPointId, cid);
          const p2Idx = requirePointVar(pointVarIndex, line.endPointId, cid);
          const cIdx = requirePointVar(pointVarIndex, circ.centerPointId, cid);
          const rIdx = radiusVarIndex.get(circ.id)!;

          // Check for shared endpoint between Line and Arc (direct ID or coincident cluster).
          let sharedArcPointId: SketchPointId | null = null;
          if (circ.kind === 'arc') {
            const lineEndpoints = [line.startPointId, line.endPointId];
            const arcEndpoints = [circ.startPointId, circ.endPointId];
            for (const ap of arcEndpoints) {
              if (lineEndpoints.some((lp) => uf.connected(lp, ap))) {
                sharedArcPointId = ap;
                break;
              }
            }
          }

          if (sharedArcPointId !== null) {
            // Non-degenerate first-order shared-endpoint tangency: (P - C) ⊥ (P2 - P1).
            const pArcIdx = requirePointVar(pointVarIndex, sharedArcPointId, cid);
            userEquations.push({
              ownerConstraintId: cid,
              isInternal: false,
              varIndices: uniqueVarIndices([
                cIdx,
                cIdx + 1,
                pArcIdx,
                pArcIdx + 1,
                p1Idx,
                p1Idx + 1,
                p2Idx,
                p2Idx + 1,
              ]),
              evaluate(x, row, colCount, jacobian) {
                return evalPerpendicularVectors(
                  x,
                  cIdx,
                  pArcIdx,
                  p1Idx,
                  p2Idx,
                  charScale,
                  row,
                  colCount,
                  jacobian,
                );
              },
            });
          } else {
            // General Line - Circle/Arc tangency: s * d_perp(C, L) - r = 0.
            const initDist = computeSignedLineDist(
              initialState[cIdx]!,
              initialState[cIdx + 1]!,
              initialState[p1Idx]!,
              initialState[p1Idx + 1]!,
              initialState[p2Idx]!,
              initialState[p2Idx + 1]!,
            );
            const sign = initDist < 0 ? -1 : 1;
            userEquations.push({
              ownerConstraintId: cid,
              isInternal: false,
              varIndices: uniqueVarIndices([
                cIdx,
                cIdx + 1,
                p1Idx,
                p1Idx + 1,
                p2Idx,
                p2Idx + 1,
                rIdx,
              ]),
              evaluate(x, row, colCount, jacobian) {
                const dTerm = evalPointOnLine(
                  x,
                  cIdx,
                  p1Idx,
                  p2Idx,
                  sign,
                  0,
                  row,
                  colCount,
                  jacobian,
                );
                addJac(jacobian, row, colCount, rIdx, -1);
                return dTerm - x[rIdx]!;
              },
            });
          }
        } else {
          // Circle/Arc - Circle/Arc tangency.
          const circA = resolveCircular(circleMap, arcMap, constraint.entityAId, cid);
          const circB = resolveCircular(circleMap, arcMap, constraint.entityBId, cid);
          const c1Idx = requirePointVar(pointVarIndex, circA.centerPointId, cid);
          const c2Idx = requirePointVar(pointVarIndex, circB.centerPointId, cid);
          const r1Idx = radiusVarIndex.get(circA.id)!;
          const r2Idx = radiusVarIndex.get(circB.id)!;

          // Check for shared endpoint between two Arcs (first-order collinearity).
          let sharedPair: readonly [SketchPointId, SketchPointId] | null = null;
          if (circA.kind === 'arc' && circB.kind === 'arc') {
            const aEnds = [circA.startPointId, circA.endPointId];
            const bEnds = [circB.startPointId, circB.endPointId];
            for (const ap of aEnds) {
              for (const bp of bEnds) {
                if (uf.connected(ap, bp)) {
                  sharedPair = [ap, bp];
                  break;
                }
              }
              if (sharedPair !== null) {
                break;
              }
            }
          }

          if (sharedPair !== null) {
            const pAIdx = requirePointVar(pointVarIndex, sharedPair[0], cid);
            const pBIdx = requirePointVar(pointVarIndex, sharedPair[1], cid);
            userEquations.push({
              ownerConstraintId: cid,
              isInternal: false,
              varIndices: uniqueVarIndices([
                pAIdx,
                pAIdx + 1,
                c1Idx,
                c1Idx + 1,
                pBIdx,
                pBIdx + 1,
                c2Idx,
                c2Idx + 1,
              ]),
              evaluate(x, row, colCount, jacobian) {
                return evalParallelVectors(
                  x,
                  pAIdx,
                  c1Idx,
                  pBIdx,
                  c2Idx,
                  charScale,
                  row,
                  colCount,
                  jacobian,
                );
              },
            });
          } else {
            const initDist = Math.hypot(
              initialState[c2Idx]! - initialState[c1Idx]!,
              initialState[c2Idx + 1]! - initialState[c1Idx + 1]!,
            );
            const initR1 = initialState[r1Idx]!;
            const initR2 = initialState[r2Idx]!;
            const mode = constraint.mode ?? 'auto';
            const useExternal =
              mode === 'external'
                ? true
                : mode === 'internal'
                  ? false
                  : Math.abs(initDist - (initR1 + initR2)) <=
                    Math.abs(initDist - Math.abs(initR1 - initR2));

            if (useExternal) {
              userEquations.push({
                ownerConstraintId: cid,
                isInternal: false,
                varIndices: uniqueVarIndices([
                  c1Idx,
                  c1Idx + 1,
                  c2Idx,
                  c2Idx + 1,
                  r1Idx,
                  r2Idx,
                ]),
                evaluate(x, row, colCount, jacobian) {
                  const dx = x[c2Idx]! - x[c1Idx]!;
                  const dy = x[c2Idx + 1]! - x[c1Idx + 1]!;
                  const dist = Math.hypot(dx, dy);
                  if (jacobian !== null) {
                    if (dist > EPS_LEN) {
                      const invD = 1 / dist;
                      const ux = dx * invD;
                      const uy = dy * invD;
                      addJac(jacobian, row, colCount, c2Idx, ux);
                      addJac(jacobian, row, colCount, c2Idx + 1, uy);
                      addJac(jacobian, row, colCount, c1Idx, -ux);
                      addJac(jacobian, row, colCount, c1Idx + 1, -uy);
                    }
                    addJac(jacobian, row, colCount, r1Idx, -1);
                    addJac(jacobian, row, colCount, r2Idx, -1);
                  }
                  return dist - (x[r1Idx]! + x[r2Idx]!);
                },
              });
            } else {
              const rSign = initR1 >= initR2 ? 1 : -1;
              userEquations.push({
                ownerConstraintId: cid,
                isInternal: false,
                varIndices: uniqueVarIndices([
                  c1Idx,
                  c1Idx + 1,
                  c2Idx,
                  c2Idx + 1,
                  r1Idx,
                  r2Idx,
                ]),
                evaluate(x, row, colCount, jacobian) {
                  const dx = x[c2Idx]! - x[c1Idx]!;
                  const dy = x[c2Idx + 1]! - x[c1Idx + 1]!;
                  const dist = Math.hypot(dx, dy);
                  if (jacobian !== null) {
                    if (dist > EPS_LEN) {
                      const invD = 1 / dist;
                      const ux = dx * invD;
                      const uy = dy * invD;
                      addJac(jacobian, row, colCount, c2Idx, ux);
                      addJac(jacobian, row, colCount, c2Idx + 1, uy);
                      addJac(jacobian, row, colCount, c1Idx, -ux);
                      addJac(jacobian, row, colCount, c1Idx + 1, -uy);
                    }
                    addJac(jacobian, row, colCount, r1Idx, -rSign);
                    addJac(jacobian, row, colCount, r2Idx, rSign);
                  }
                  return dist - rSign * (x[r1Idx]! - x[r2Idx]!);
                },
              });
            }
          }
        }
        break;
      }

      case 'equal': {
        const lineA = lineMap.get(constraint.entityAId);
        const lineB = lineMap.get(constraint.entityBId);
        if (lineA !== undefined && lineB !== undefined) {
          const p1Idx = requirePointVar(pointVarIndex, lineA.startPointId, cid);
          const p2Idx = requirePointVar(pointVarIndex, lineA.endPointId, cid);
          const p3Idx = requirePointVar(pointVarIndex, lineB.startPointId, cid);
          const p4Idx = requirePointVar(pointVarIndex, lineB.endPointId, cid);
          userEquations.push({
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: uniqueVarIndices([
              p1Idx,
              p1Idx + 1,
              p2Idx,
              p2Idx + 1,
              p3Idx,
              p3Idx + 1,
              p4Idx,
              p4Idx + 1,
            ]),
            evaluate(x, row, colCount, jacobian) {
              const ux = x[p2Idx]! - x[p1Idx]!;
              const uy = x[p2Idx + 1]! - x[p1Idx + 1]!;
              const vx = x[p4Idx]! - x[p3Idx]!;
              const vy = x[p4Idx + 1]! - x[p3Idx + 1]!;
              const lu = Math.hypot(ux, uy);
              const lv = Math.hypot(vx, vy);
              if (jacobian !== null) {
                if (lu > EPS_LEN) {
                  const uhx = ux / lu;
                  const uhy = uy / lu;
                  addJac(jacobian, row, colCount, p2Idx, uhx);
                  addJac(jacobian, row, colCount, p2Idx + 1, uhy);
                  addJac(jacobian, row, colCount, p1Idx, -uhx);
                  addJac(jacobian, row, colCount, p1Idx + 1, -uhy);
                }
                if (lv > EPS_LEN) {
                  const vhx = vx / lv;
                  const vhy = vy / lv;
                  addJac(jacobian, row, colCount, p4Idx, -vhx);
                  addJac(jacobian, row, colCount, p4Idx + 1, -vhy);
                  addJac(jacobian, row, colCount, p3Idx, vhx);
                  addJac(jacobian, row, colCount, p3Idx + 1, vhy);
                }
              }
              return lu - lv;
            },
          });
        } else {
          const circA = resolveCircular(circleMap, arcMap, constraint.entityAId, cid);
          const circB = resolveCircular(circleMap, arcMap, constraint.entityBId, cid);
          const r1Idx = radiusVarIndex.get(circA.id)!;
          const r2Idx = radiusVarIndex.get(circB.id)!;
          userEquations.push({
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: uniqueVarIndices([r1Idx, r2Idx]),
            evaluate(x, row, colCount, jacobian) {
              addJac(jacobian, row, colCount, r1Idx, 1);
              addJac(jacobian, row, colCount, r2Idx, -1);
              return x[r1Idx]! - x[r2Idx]!;
            },
          });
        }
        break;
      }

      case 'concentric': {
        const centerAId =
          ellipseMap.get(constraint.entityAId)?.centerPointId ??
          resolveCircular(circleMap, arcMap, constraint.entityAId, cid).centerPointId;
        const centerBId =
          ellipseMap.get(constraint.entityBId)?.centerPointId ??
          resolveCircular(circleMap, arcMap, constraint.entityBId, cid).centerPointId;
        const c1Idx = requirePointVar(pointVarIndex, centerAId, cid);
        const c2Idx = requirePointVar(pointVarIndex, centerBId, cid);
        userEquations.push(
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: uniqueVarIndices([c1Idx, c2Idx]),
            evaluate(x, row, colCount, jacobian) {
              addJac(jacobian, row, colCount, c1Idx, 1);
              addJac(jacobian, row, colCount, c2Idx, -1);
              return x[c1Idx]! - x[c2Idx]!;
            },
          },
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: uniqueVarIndices([c1Idx + 1, c2Idx + 1]),
            evaluate(x, row, colCount, jacobian) {
              addJac(jacobian, row, colCount, c1Idx + 1, 1);
              addJac(jacobian, row, colCount, c2Idx + 1, -1);
              return x[c1Idx + 1]! - x[c2Idx + 1]!;
            },
          },
        );
        break;
      }

      case 'midpoint': {
        const line = requireLine(lineMap, constraint.lineId, cid);
        const pmIdx = requirePointVar(pointVarIndex, constraint.pointId, cid);
        const p1Idx = requirePointVar(pointVarIndex, line.startPointId, cid);
        const p2Idx = requirePointVar(pointVarIndex, line.endPointId, cid);
        userEquations.push(
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: uniqueVarIndices([pmIdx, p1Idx, p2Idx]),
            evaluate(x, row, colCount, jacobian) {
              addJac(jacobian, row, colCount, pmIdx, 1);
              addJac(jacobian, row, colCount, p1Idx, -0.5);
              addJac(jacobian, row, colCount, p2Idx, -0.5);
              return x[pmIdx]! - 0.5 * (x[p1Idx]! + x[p2Idx]!);
            },
          },
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: uniqueVarIndices([pmIdx + 1, p1Idx + 1, p2Idx + 1]),
            evaluate(x, row, colCount, jacobian) {
              addJac(jacobian, row, colCount, pmIdx + 1, 1);
              addJac(jacobian, row, colCount, p1Idx + 1, -0.5);
              addJac(jacobian, row, colCount, p2Idx + 1, -0.5);
              return x[pmIdx + 1]! - 0.5 * (x[p1Idx + 1]! + x[p2Idx + 1]!);
            },
          },
        );
        break;
      }

      case 'pointOnLine': {
        const line = requireLine(lineMap, constraint.lineId, cid);
        const pIdx = requirePointVar(pointVarIndex, constraint.pointId, cid);
        const p1Idx = requirePointVar(pointVarIndex, line.startPointId, cid);
        const p2Idx = requirePointVar(pointVarIndex, line.endPointId, cid);
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: uniqueVarIndices([pIdx, pIdx + 1, p1Idx, p1Idx + 1, p2Idx, p2Idx + 1]),
          evaluate(x, row, colCount, jacobian) {
            return evalPointOnLine(x, pIdx, p1Idx, p2Idx, 1, 0, row, colCount, jacobian);
          },
        });
        break;
      }

      case 'pointOnCircle': {
        const circ = resolveCircular(circleMap, arcMap, constraint.circleOrArcId, cid);
        const pIdx = requirePointVar(pointVarIndex, constraint.pointId, cid);
        const cIdx = requirePointVar(pointVarIndex, circ.centerPointId, cid);
        const rIdx = radiusVarIndex.get(circ.id)!;
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: uniqueVarIndices([pIdx, pIdx + 1, cIdx, cIdx + 1, rIdx]),
          evaluate(x, row, colCount, jacobian) {
            return evalPointCircleDist(x, pIdx, cIdx, rIdx, row, colCount, jacobian);
          },
        });
        break;
      }

      case 'distance': {
        if (!Number.isFinite(constraint.value) || constraint.value < 0) {
          throw new RangeError(
            `Distance constraint "${cid}" value must be finite and >= 0, received ${String(constraint.value)}`,
          );
        }
        const pAIdx = requirePointVar(pointVarIndex, constraint.pointAId, cid);
        const distVal = constraint.value;

        if (constraint.targetKind === 'point') {
          const pBIdx = requirePointVar(pointVarIndex, constraint.targetId, cid);
          if (distVal === 0) {
            // Distance 0 between points emits 2-equation Coincident to prevent zero-norm singularity.
            userEquations.push(
              {
                ownerConstraintId: cid,
                isInternal: false,
                varIndices: uniqueVarIndices([pAIdx, pBIdx]),
                evaluate(x, row, colCount, jacobian) {
                  addJac(jacobian, row, colCount, pAIdx, 1);
                  addJac(jacobian, row, colCount, pBIdx, -1);
                  return x[pAIdx]! - x[pBIdx]!;
                },
              },
              {
                ownerConstraintId: cid,
                isInternal: false,
                varIndices: uniqueVarIndices([pAIdx + 1, pBIdx + 1]),
                evaluate(x, row, colCount, jacobian) {
                  addJac(jacobian, row, colCount, pAIdx + 1, 1);
                  addJac(jacobian, row, colCount, pBIdx + 1, -1);
                  return x[pAIdx + 1]! - x[pBIdx + 1]!;
                },
              },
            );
          } else {
            userEquations.push({
              ownerConstraintId: cid,
              isInternal: false,
              varIndices: uniqueVarIndices([pAIdx, pAIdx + 1, pBIdx, pBIdx + 1]),
              evaluate(x, row, colCount, jacobian) {
                const dx = x[pBIdx]! - x[pAIdx]!;
                const dy = x[pBIdx + 1]! - x[pAIdx + 1]!;
                const dist = Math.hypot(dx, dy);
                if (jacobian !== null && dist > EPS_LEN) {
                  const invD = 1 / dist;
                  const ux = dx * invD;
                  const uy = dy * invD;
                  addJac(jacobian, row, colCount, pBIdx, ux);
                  addJac(jacobian, row, colCount, pBIdx + 1, uy);
                  addJac(jacobian, row, colCount, pAIdx, -ux);
                  addJac(jacobian, row, colCount, pAIdx + 1, -uy);
                }
                return dist - distVal;
              },
            });
          }
        } else {
          const line = requireLine(lineMap, constraint.targetId, cid);
          const p1Idx = requirePointVar(pointVarIndex, line.startPointId, cid);
          const p2Idx = requirePointVar(pointVarIndex, line.endPointId, cid);
          if (distVal === 0) {
            userEquations.push({
              ownerConstraintId: cid,
              isInternal: false,
              varIndices: uniqueVarIndices([pAIdx, pAIdx + 1, p1Idx, p1Idx + 1, p2Idx, p2Idx + 1]),
              evaluate(x, row, colCount, jacobian) {
                return evalPointOnLine(x, pAIdx, p1Idx, p2Idx, 1, 0, row, colCount, jacobian);
              },
            });
          } else {
            const initDist = computeSignedLineDist(
              initialState[pAIdx]!,
              initialState[pAIdx + 1]!,
              initialState[p1Idx]!,
              initialState[p1Idx + 1]!,
              initialState[p2Idx]!,
              initialState[p2Idx + 1]!,
            );
            const sign = initDist < 0 ? -1 : 1;
            userEquations.push({
              ownerConstraintId: cid,
              isInternal: false,
              varIndices: uniqueVarIndices([pAIdx, pAIdx + 1, p1Idx, p1Idx + 1, p2Idx, p2Idx + 1]),
              evaluate(x, row, colCount, jacobian) {
                return evalPointOnLine(
                  x,
                  pAIdx,
                  p1Idx,
                  p2Idx,
                  sign,
                  distVal,
                  row,
                  colCount,
                  jacobian,
                );
              },
            });
          }
        }
        break;
      }

      case 'horizontalDistance': {
        if (!Number.isFinite(constraint.value)) {
          throw new RangeError(`HorizontalDistance constraint "${cid}" requires finite value`);
        }
        const aIdx = requirePointVar(pointVarIndex, constraint.pointAId, cid);
        const bIdx = requirePointVar(pointVarIndex, constraint.pointBId, cid);
        const signed = constraint.signed !== false;
        const sign = signed ? 1 : initialState[bIdx]! - initialState[aIdx]! < 0 ? -1 : 1;
        const target = signed ? constraint.value : Math.abs(constraint.value);
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: uniqueVarIndices([aIdx, bIdx]),
          evaluate(x, row, colCount, jacobian) {
            addJac(jacobian, row, colCount, bIdx, sign);
            addJac(jacobian, row, colCount, aIdx, -sign);
            return sign * (x[bIdx]! - x[aIdx]!) - target;
          },
        });
        break;
      }

      case 'verticalDistance': {
        if (!Number.isFinite(constraint.value)) {
          throw new RangeError(`VerticalDistance constraint "${cid}" requires finite value`);
        }
        const aIdx = requirePointVar(pointVarIndex, constraint.pointAId, cid);
        const bIdx = requirePointVar(pointVarIndex, constraint.pointBId, cid);
        const signed = constraint.signed !== false;
        const sign = signed ? 1 : initialState[bIdx + 1]! - initialState[aIdx + 1]! < 0 ? -1 : 1;
        const target = signed ? constraint.value : Math.abs(constraint.value);
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: uniqueVarIndices([aIdx + 1, bIdx + 1]),
          evaluate(x, row, colCount, jacobian) {
            addJac(jacobian, row, colCount, bIdx + 1, sign);
            addJac(jacobian, row, colCount, aIdx + 1, -sign);
            return sign * (x[bIdx + 1]! - x[aIdx + 1]!) - target;
          },
        });
        break;
      }

      case 'radius': {
        if (!Number.isFinite(constraint.value) || constraint.value <= 0) {
          throw new RangeError(
            `Radius constraint "${cid}" value must be positive finite, received ${String(constraint.value)}`,
          );
        }
        const circ = resolveCircular(circleMap, arcMap, constraint.entityId, cid);
        const rIdx = radiusVarIndex.get(circ.id)!;
        const target = constraint.value;
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: [rIdx],
          evaluate(x, row, colCount, jacobian) {
            addJac(jacobian, row, colCount, rIdx, 1);
            return x[rIdx]! - target;
          },
        });
        break;
      }

      case 'diameter': {
        if (!Number.isFinite(constraint.value) || constraint.value <= 0) {
          throw new RangeError(
            `Diameter constraint "${cid}" value must be positive finite, received ${String(constraint.value)}`,
          );
        }
        const circ = resolveCircular(circleMap, arcMap, constraint.entityId, cid);
        const rIdx = radiusVarIndex.get(circ.id)!;
        const targetRadius = 0.5 * constraint.value;
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: [rIdx],
          evaluate(x, row, colCount, jacobian) {
            addJac(jacobian, row, colCount, rIdx, 1);
            return x[rIdx]! - targetRadius;
          },
        });
        break;
      }

      case 'angle': {
        if (!Number.isFinite(constraint.valueRad)) {
          throw new RangeError(`Angle constraint "${cid}" requires finite valueRad`);
        }
        const lA = requireLine(lineMap, constraint.lineAId, cid);
        const lB = requireLine(lineMap, constraint.lineBId, cid);
        const p1Idx = requirePointVar(pointVarIndex, lA.startPointId, cid);
        const p2Idx = requirePointVar(pointVarIndex, lA.endPointId, cid);
        const p3Idx = requirePointVar(pointVarIndex, lB.startPointId, cid);
        const p4Idx = requirePointVar(pointVarIndex, lB.endPointId, cid);
        const cosA = Math.cos(constraint.valueRad);
        const sinA = Math.sin(constraint.valueRad);
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: uniqueVarIndices([
            p1Idx,
            p1Idx + 1,
            p2Idx,
            p2Idx + 1,
            p3Idx,
            p3Idx + 1,
            p4Idx,
            p4Idx + 1,
          ]),
          evaluate(x, row, colCount, jacobian) {
            const ux = x[p2Idx]! - x[p1Idx]!;
            const uy = x[p2Idx + 1]! - x[p1Idx + 1]!;
            const vx = x[p4Idx]! - x[p3Idx]!;
            const vy = x[p4Idx + 1]! - x[p3Idx + 1]!;
            const luSq = ux * ux + uy * uy;
            const lvSq = vx * vx + vy * vy;
            const lu = Math.sqrt(luSq);
            const lv = Math.sqrt(lvSq);
            if (lu <= EPS_LEN || lv <= EPS_LEN) {
              return 0;
            }

            const uhx = ux / lu;
            const uhy = uy / lu;
            const vhx = vx / lv;
            const vhy = vy / lv;

            const rux = uhx * cosA - uhy * sinA;
            const ruy = uhx * sinA + uhy * cosA;
            const cross = rux * vhy - ruy * vhx;
            const dot = rux * vhx + ruy * vhy;
            const deltaAngle = Math.atan2(cross, dot);

            if (jacobian !== null) {
              const su = charScale / luSq;
              const sv = charScale / lvSq;
              const gP2x = su * uy;
              const gP2y = su * -ux;
              const gP4x = sv * -vy;
              const gP4y = sv * vx;

              addJac(jacobian, row, colCount, p2Idx, gP2x);
              addJac(jacobian, row, colCount, p2Idx + 1, gP2y);
              addJac(jacobian, row, colCount, p1Idx, -gP2x);
              addJac(jacobian, row, colCount, p1Idx + 1, -gP2y);
              addJac(jacobian, row, colCount, p4Idx, gP4x);
              addJac(jacobian, row, colCount, p4Idx + 1, gP4y);
              addJac(jacobian, row, colCount, p3Idx, -gP4x);
              addJac(jacobian, row, colCount, p3Idx + 1, -gP4y);
            }

            return charScale * deltaAngle;
          },
        });
        break;
      }

      case 'symmetric': {
        const mirrorLine = requireLine(lineMap, constraint.mirrorLineId, cid);
        const p1Idx = requirePointVar(pointVarIndex, constraint.pointAId, cid);
        const p2Idx = requirePointVar(pointVarIndex, constraint.pointBId, cid);
        const aIdx = requirePointVar(pointVarIndex, mirrorLine.startPointId, cid);
        const bIdx = requirePointVar(pointVarIndex, mirrorLine.endPointId, cid);
        const vars = uniqueVarIndices([
          p1Idx,
          p1Idx + 1,
          p2Idx,
          p2Idx + 1,
          aIdx,
          aIdx + 1,
          bIdx,
          bIdx + 1,
        ]);
        userEquations.push(
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: vars,
            evaluate(x, row, colCount, jacobian) {
              return evalSymmetricMidpointOnLine(
                x,
                p1Idx,
                p2Idx,
                aIdx,
                bIdx,
                row,
                colCount,
                jacobian,
              );
            },
          },
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: vars,
            evaluate(x, row, colCount, jacobian) {
              return evalSymmetricPerpendicular(
                x,
                p1Idx,
                p2Idx,
                aIdx,
                bIdx,
                row,
                colCount,
                jacobian,
              );
            },
          },
        );
        break;
      }

      case 'collinear': {
        const lA = requireLine(lineMap, constraint.lineAId, cid);
        const lB = requireLine(lineMap, constraint.lineBId, cid);
        const a1Idx = requirePointVar(pointVarIndex, lA.startPointId, cid);
        const b1Idx = requirePointVar(pointVarIndex, lA.endPointId, cid);
        const a2Idx = requirePointVar(pointVarIndex, lB.startPointId, cid);
        const b2Idx = requirePointVar(pointVarIndex, lB.endPointId, cid);
        userEquations.push(
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: uniqueVarIndices([
              a2Idx,
              a2Idx + 1,
              a1Idx,
              a1Idx + 1,
              b1Idx,
              b1Idx + 1,
            ]),
            evaluate(x, row, colCount, jacobian) {
              return evalPointOnLine(x, a2Idx, a1Idx, b1Idx, 1, 0, row, colCount, jacobian);
            },
          },
          {
            ownerConstraintId: cid,
            isInternal: false,
            varIndices: uniqueVarIndices([
              b2Idx,
              b2Idx + 1,
              a1Idx,
              a1Idx + 1,
              b1Idx,
              b1Idx + 1,
            ]),
            evaluate(x, row, colCount, jacobian) {
              return evalPointOnLine(x, b2Idx, a1Idx, b1Idx, 1, 0, row, colCount, jacobian);
            },
          },
        );
        break;
      }

      case 'g2': {
        const resolveG2Curve = (
          id: SketchEntityId,
        ): SketchLineEntity | SketchArcEntity | SketchSplineEntity => {
          const sp = splineMap.get(id);
          if (sp !== undefined) return sp;
          const ar = arcMap.get(id);
          if (ar !== undefined) return ar;
          const ln = lineMap.get(id);
          if (ln !== undefined) return ln;
          throw new Error(
            `G2 constraint "${cid}" references unsupported or unknown curve entity "${id}"`,
          );
        };

        const entA = resolveG2Curve(constraint.entityAId);
        const entB = resolveG2Curve(constraint.entityBId);
        const [endA, endB] = resolveJoinPairEndpoints(
          entA,
          entB,
          constraint.endA,
          constraint.endB,
          uf,
          pointVarIndex,
          initialState,
        );
        const refA = buildJoinCurveRef(entA, endA, pointVarIndex, radiusVarIndex, cid);
        const refB = buildJoinCurveRef(entB, endB, pointVarIndex, radiusVarIndex, cid);
        const signA: 1 | -1 = endA === 'end' ? 1 : -1;
        const signB: 1 | -1 = endB === 'start' ? 1 : -1;

        // 1. G0 position continuity (emitted only when endpoints are not already shared/coincident).
        if (!uf.connected(refA.endpointId, refB.endpointId)) {
          const pAIdx = requirePointVar(pointVarIndex, refA.endpointId, cid);
          const pBIdx = requirePointVar(pointVarIndex, refB.endpointId, cid);
          uf.union(refA.endpointId, refB.endpointId);
          coincidentPairs.push([refA.endpointId, refB.endpointId]);
          userEquations.push(
            {
              ownerConstraintId: cid,
              isInternal: false,
              varIndices: uniqueVarIndices([pAIdx, pBIdx]),
              evaluate(x, row, colCount, jacobian) {
                addJac(jacobian, row, colCount, pAIdx, 1);
                addJac(jacobian, row, colCount, pBIdx, -1);
                return x[pAIdx]! - x[pBIdx]!;
              },
            },
            {
              ownerConstraintId: cid,
              isInternal: false,
              varIndices: uniqueVarIndices([pAIdx + 1, pBIdx + 1]),
              evaluate(x, row, colCount, jacobian) {
                addJac(jacobian, row, colCount, pAIdx + 1, 1);
                addJac(jacobian, row, colCount, pBIdx + 1, -1);
                return x[pAIdx + 1]! - x[pBIdx + 1]!;
              },
            },
          );
        }

        const joinVars = uniqueVarIndices([...refA.varIndices, ...refB.varIndices]);
        const curvScale = charScale * charScale;

        // 2. G1 oriented tangent continuity: L_char * atan2(tA x tB, tA · tB) = 0.
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: joinVars,
          evaluate(x, row, colCount, jacobian) {
            return evalScalarWithCentralDiffJacobian(
              x,
              joinVars,
              row,
              colCount,
              jacobian,
              (st) => {
                const jA = refA.evaluateJet(st, signA);
                const jB = refB.evaluateJet(st, signB);
                return charScale * Math.atan2(jA.tx * jB.ty - jA.ty * jB.tx, jA.tx * jB.tx + jA.ty * jB.ty);
              },
            );
          },
        });

        // 3. G2 signed curvature continuity: L_char^2 * (κ_A - κ_B) = 0 (units: mm).
        userEquations.push({
          ownerConstraintId: cid,
          isInternal: false,
          varIndices: joinVars,
          evaluate(x, row, colCount, jacobian) {
            return evalScalarWithCentralDiffJacobian(
              x,
              joinVars,
              row,
              colCount,
              jacobian,
              (st) => {
                const jA = refA.evaluateJet(st, signA);
                const jB = refB.evaluateJet(st, signB);
                return curvScale * (jA.kappa - jB.kappa);
              },
            );
          },
        });
        break;
      }
    }
  }

  const equations: CompiledEquation[] = [...internalEquations, ...userEquations];

  return {
    entities,
    pointMap,
    lineMap,
    circleMap,
    arcMap,
    ellipseMap,
    splineMap,
    pointVarIndex,
    radiusVarIndex,
    radiusVarIndices,
    variableCount: initialState.length,
    initialState,
    charScale,
    equations,
    internalEquationCount: internalEquations.length,
    drivenConstraints,
    coincidentPairs,
  };
}

/**
 * Evaluate the entire compiled system (residuals and optional dense row-major Jacobian)
 * at parameter vector `x`.
 */
export function evaluateCompiledSystem(
  system: CompiledSketchSystem,
  x: Float64Array,
  computeJacobian: boolean,
): { readonly residuals: Float64Array; readonly jacobian: Float64Array | null } {
  const m = system.equations.length;
  const n = system.variableCount;
  const residuals = new Float64Array(m);
  const jacobian = computeJacobian ? new Float64Array(m * n) : null;

  for (let row = 0; row < m; row++) {
    residuals[row] = system.equations[row]!.evaluate(x, row, n, jacobian);
  }

  return { residuals, jacobian };
}

/**
 * Measure post-solve values (mm or rad) for all non-driving reference dimensions (`driving: false`).
 */
export function evaluateDrivenValues(
  system: CompiledSketchSystem,
  x: Float64Array,
): Readonly<Record<SketchConstraintId, number>> {
  const result: Record<SketchConstraintId, number> = {};

  for (const constraint of system.drivenConstraints) {
    const cid = constraint.id;
    switch (constraint.kind) {
      case 'distance': {
        const pAIdx = requirePointVar(system.pointVarIndex, constraint.pointAId, cid);
        if (constraint.targetKind === 'point') {
          const pBIdx = requirePointVar(system.pointVarIndex, constraint.targetId, cid);
          result[cid] = Math.hypot(x[pBIdx]! - x[pAIdx]!, x[pBIdx + 1]! - x[pAIdx + 1]!);
        } else {
          const line = requireLine(system.lineMap, constraint.targetId, cid);
          const p1Idx = requirePointVar(system.pointVarIndex, line.startPointId, cid);
          const p2Idx = requirePointVar(system.pointVarIndex, line.endPointId, cid);
          result[cid] = Math.abs(
            computeSignedLineDist(
              x[pAIdx]!,
              x[pAIdx + 1]!,
              x[p1Idx]!,
              x[p1Idx + 1]!,
              x[p2Idx]!,
              x[p2Idx + 1]!,
            ),
          );
        }
        break;
      }

      case 'horizontalDistance': {
        const aIdx = requirePointVar(system.pointVarIndex, constraint.pointAId, cid);
        const bIdx = requirePointVar(system.pointVarIndex, constraint.pointBId, cid);
        const diff = x[bIdx]! - x[aIdx]!;
        result[cid] = constraint.signed === false ? Math.abs(diff) : diff;
        break;
      }

      case 'verticalDistance': {
        const aIdx = requirePointVar(system.pointVarIndex, constraint.pointAId, cid);
        const bIdx = requirePointVar(system.pointVarIndex, constraint.pointBId, cid);
        const diff = x[bIdx + 1]! - x[aIdx + 1]!;
        result[cid] = constraint.signed === false ? Math.abs(diff) : diff;
        break;
      }

      case 'radius': {
        const circ = resolveCircular(system.circleMap, system.arcMap, constraint.entityId, cid);
        const rIdx = system.radiusVarIndex.get(circ.id)!;
        result[cid] = x[rIdx]!;
        break;
      }

      case 'diameter': {
        const circ = resolveCircular(system.circleMap, system.arcMap, constraint.entityId, cid);
        const rIdx = system.radiusVarIndex.get(circ.id)!;
        result[cid] = 2 * x[rIdx]!;
        break;
      }

      case 'angle': {
        const lA = requireLine(system.lineMap, constraint.lineAId, cid);
        const lB = requireLine(system.lineMap, constraint.lineBId, cid);
        const p1Idx = requirePointVar(system.pointVarIndex, lA.startPointId, cid);
        const p2Idx = requirePointVar(system.pointVarIndex, lA.endPointId, cid);
        const p3Idx = requirePointVar(system.pointVarIndex, lB.startPointId, cid);
        const p4Idx = requirePointVar(system.pointVarIndex, lB.endPointId, cid);
        const ux = x[p2Idx]! - x[p1Idx]!;
        const uy = x[p2Idx + 1]! - x[p1Idx + 1]!;
        const vx = x[p4Idx]! - x[p3Idx]!;
        const vy = x[p4Idx + 1]! - x[p3Idx + 1]!;
        const cross = ux * vy - uy * vx;
        const dot = ux * vx + uy * vy;
        result[cid] = Math.atan2(cross, dot);
        break;
      }

      default:
        // Non-dimensional geometric constraints marked driving: false are simply inactive.
        break;
    }
  }

  return result;
}
