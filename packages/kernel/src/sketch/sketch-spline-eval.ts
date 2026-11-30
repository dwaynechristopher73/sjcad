import type {
  ExtendedSketchConstraint,
  ExtendedSketchEntity,
  SketchConstraintId,
  SketchEntityId,
  SketchPlaneRef,
  SketchPointEntity,
  SketchPointId,
  Vec2,
} from './sketch-schema.js';
import {
  basisFunctionsAndDerivatives,
  computeAveragedClampedKnots,
  findKnotSpan,
  solveLinearSystemDense,
} from '../surfacing/nurbs-eval.js';

export type SketchSplineMode = 'controlPoint' | 'fitPoint';

/**
 * First-class 2D sketch B-spline / NURBS curve entity (M4.1 `S-03`), kept strictly additive
 * outside frozen `sketch-schema.ts` so existing `packages/app/src/sketch/*` callers compile
 * with zero breaks.
 */
export interface SketchSplineEntity {
  readonly id: SketchEntityId;
  readonly kind: 'spline';
  readonly mode: SketchSplineMode;
  /** Polynomial degree (default 3; clamped to `[1, pointCount - 1]`). */
  readonly degree: number;
  readonly startPointId: SketchPointId;
  readonly endPointId: SketchPointId;
  /** Control point IDs when `mode === 'controlPoint'` (`[0] === startPointId`, `[last] === endPointId`). */
  readonly controlPointIds?: readonly SketchPointId[] | undefined;
  /** Interpolated fit-point IDs when `mode === 'fitPoint'` (`[0] === startPointId`, `[last] === endPointId`). */
  readonly fitPointIds?: readonly SketchPointId[] | undefined;
  /** Optional positive weights for rational control-point splines. */
  readonly weights?: readonly number[] | undefined;
  /** Optional explicit flat clamped knot vector (`length = controlPointIds.length + degree + 1`). */
  readonly knots?: readonly number[] | undefined;
  readonly closed?: boolean | undefined;
  readonly construction: boolean;
}

export type CurveEndpointSelector = 'start' | 'end';

/**
 * `G2` curvature-continuity constraint (M4.1 `S-02` = 21 total constraints) joining two sketch
 * curves (`spline`-`spline`, `spline`-`arc`, or `spline`-`line`) at a shared or referenced
 * endpoint with coincident position (`G0`), collinear tangent (`G1`), and equal signed curvature (`G2`).
 */
export interface SketchG2Constraint {
  readonly id: SketchConstraintId;
  readonly kind: 'g2';
  readonly entityAId: SketchEntityId;
  readonly entityBId: SketchEntityId;
  /** Optional explicit endpoint on entity A; auto-detected from shared/coincident endpoints if omitted. */
  readonly endA?: CurveEndpointSelector | undefined;
  /** Optional explicit endpoint on entity B; auto-detected from shared/coincident endpoints if omitted. */
  readonly endB?: CurveEndpointSelector | undefined;
  readonly driving: boolean;
}

/** Additive M4.1 sketch entity union extending `ExtendedSketchEntity` with 2D splines. */
export type M4SketchEntity = ExtendedSketchEntity | SketchSplineEntity;

/** Additive M4.1 sketch constraint union extending `ExtendedSketchConstraint` with `G2`. */
export type M4SketchConstraint = ExtendedSketchConstraint | SketchG2Constraint;

/**
 * Standalone structurally identical `M4SketchData` interface (avoids `TS2344` against frozen
 * `SketchData<TEntity extends ExtendedSketchEntity>` while remaining 100% assignable to/from
 * `SketchData` and `ExtendedSketchData`).
 */
export interface M4SketchData<
  TEntity extends M4SketchEntity = M4SketchEntity,
  TConstraint extends M4SketchConstraint = M4SketchConstraint,
> {
  readonly plane: SketchPlaneRef;
  readonly entities: readonly TEntity[];
  readonly constraints: readonly TConstraint[];
}

export interface CreateSketchSplineOptions {
  readonly idPrefix?: string | undefined;
  readonly degree?: number | undefined;
  readonly weights?: readonly number[] | undefined;
  readonly knots?: readonly number[] | undefined;
  readonly closed?: boolean | undefined;
  readonly construction?: boolean | undefined;
}

export interface SketchSplinePrimitives {
  readonly entities: readonly (SketchPointEntity | SketchSplineEntity)[];
  readonly pointIds: readonly SketchPointId[];
  readonly splineId: SketchEntityId;
}

export interface ResolvedSplineBasis2D {
  readonly degree: number;
  readonly controlPoints: readonly Vec2[];
  readonly weights: readonly number[] | undefined;
  readonly flatKnots: readonly number[];
  readonly closed: boolean;
}

const EPS = 1e-12;

/** Return the ordered point IDs defining a `SketchSplineEntity` (control points or fit points). */
export function getSplinePointIds(spline: SketchSplineEntity): readonly SketchPointId[] {
  if (spline.mode === 'controlPoint') {
    if (spline.controlPointIds !== undefined && spline.controlPointIds.length >= 2) {
      return spline.controlPointIds;
    }
  } else if (spline.fitPointIds !== undefined && spline.fitPointIds.length >= 2) {
    return spline.fitPointIds;
  }
  return [spline.startPointId, spline.endPointId];
}

/** Build a clamped uniform flat knot vector in `[0, 1]` for `numPoles` and `degree`. */
export function buildClampedUniformKnots(numPoles: number, degree: number): readonly number[] {
  const m = numPoles + degree + 1;
  const knots: number[] = new Array<number>(m);
  const interiorSpans = numPoles - degree;
  for (let i = 0; i <= degree; i++) knots[i] = 0;
  for (let i = 1; i < interiorSpans; i++) knots[degree + i] = i / interiorSpans;
  for (let i = numPoles; i < m; i++) knots[i] = 1;
  return knots;
}

function buildSplinePrimitives(
  mode: SketchSplineMode,
  coords: readonly Vec2[],
  options?: CreateSketchSplineOptions,
): SketchSplinePrimitives {
  const label = mode === 'controlPoint' ? 'Control' : 'Fit';
  if (coords.length < 2) {
    throw new RangeError(
      `${label}-point spline requires at least 2 ${label.toLowerCase()} points, received ${String(coords.length)}`,
    );
  }
  for (let i = 0; i < coords.length; i++) {
    const pt = coords[i]!;
    if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
      throw new RangeError(`${label} point[${String(i)}] must have finite coordinates`);
    }
  }
  const closed = options?.closed === true;
  const effectiveCount = mode === 'fitPoint' && closed ? coords.length + 1 : coords.length;
  const degree = Math.min(options?.degree ?? 3, effectiveCount - 1);
  if (!Number.isInteger(degree) || degree < 1) {
    throw new RangeError(`Spline degree must be an integer >= 1, received ${String(degree)}`);
  }
  if (mode === 'controlPoint') {
    if (options?.weights !== undefined) {
      if (options.weights.length !== coords.length) {
        throw new RangeError(
          `Spline weights length (${String(options.weights.length)}) must match controlPoints (${String(coords.length)})`,
        );
      }
      for (let i = 0; i < options.weights.length; i++) {
        if (!Number.isFinite(options.weights[i]!) || options.weights[i]! <= 0) {
          throw new RangeError(`Spline weight[${String(i)}] must be positive finite`);
        }
      }
    }
    if (options?.knots !== undefined && options.knots.length !== coords.length + degree + 1) {
      throw new RangeError(
        `Spline knots length (${String(options.knots.length)}) must equal controlPoints + degree + 1 (${String(coords.length + degree + 1)})`,
      );
    }
  }

  const prefix = options?.idPrefix?.trim() || (mode === 'controlPoint' ? 'spline' : 'fspline');
  const ptTag = mode === 'controlPoint' ? 'cp' : 'fp';
  const construction = options?.construction ?? false;
  const pointIds: SketchPointId[] = [];
  const points: SketchPointEntity[] = [];

  for (let i = 0; i < coords.length; i++) {
    const pid = `${prefix}-${ptTag}${String(i)}`;
    pointIds.push(pid);
    points.push({
      id: pid,
      kind: 'point',
      x: coords[i]![0],
      y: coords[i]![1],
      construction:
        mode === 'controlPoint' && i > 0 && i < coords.length - 1 ? true : construction,
    });
  }

  const splineId = `${prefix}-s0`;
  const spline: SketchSplineEntity = {
    id: splineId,
    kind: 'spline',
    mode,
    degree,
    startPointId: pointIds[0]!,
    endPointId: closed ? pointIds[0]! : pointIds[pointIds.length - 1]!,
    ...(mode === 'controlPoint' ? { controlPointIds: pointIds } : { fitPointIds: pointIds }),
    ...(mode === 'controlPoint' && options?.weights !== undefined
      ? { weights: [...options.weights] }
      : {}),
    ...(mode === 'controlPoint' && options?.knots !== undefined
      ? { knots: [...options.knots] }
      : {}),
    ...(closed ? { closed: true } : {}),
    construction,
  };

  return { entities: [...points, spline], pointIds, splineId };
}

/** Create a control-point 2D B-spline / NURBS primitive bundle (`SketchPointEntity[]` + `SketchSplineEntity`). */
export function createControlPointSplinePrimitives(
  controlPoints: readonly Vec2[],
  options?: CreateSketchSplineOptions,
): SketchSplinePrimitives {
  return buildSplinePrimitives('controlPoint', controlPoints, options);
}

/** Create a fit-point (interpolated) 2D cubic B-spline primitive bundle (`SketchPointEntity[]` + `SketchSplineEntity`). */
export function createFitPointSplinePrimitives(
  fitPoints: readonly Vec2[],
  options?: Omit<CreateSketchSplineOptions, 'weights' | 'knots'>,
): SketchSplinePrimitives {
  return buildSplinePrimitives('fitPoint', fitPoints, options);
}

/**
 * Interpolate 2D fit points into exact clamped `C^2` B-spline control points and flat knot vector
 * using chord-length parameterization (Piegl & Tiller A9.1).
 */
export function interpolateFitPoints2D(
  fitCoords: readonly Vec2[],
  requestedDegree = 3,
  closed = false,
): ResolvedSplineBasis2D {
  if (fitCoords.length < 2) {
    throw new RangeError('Fit-point interpolation requires at least 2 points');
  }
  const pts: Vec2[] = closed ? [...fitCoords, fitCoords[0]!] : [...fitCoords];
  const n = pts.length;
  const degree = Math.max(1, Math.min(requestedDegree, n - 1));

  const cumLen: number[] = [0];
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    cumLen.push(cumLen[i - 1]! + Math.max(d, 1e-9));
  }
  const totalLen = cumLen[n - 1]!;
  const params = cumLen.map((c, idx) => (idx === n - 1 ? 1.0 : c / totalLen));
  const flatKnots = computeAveragedClampedKnots(params, degree);

  if (degree === 1) {
    return { degree: 1, controlPoints: pts, weights: undefined, flatKnots, closed };
  }

  const A = new Float64Array(n * n);
  const bx = new Float64Array(n);
  const by = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const u = params[i]!;
    const span = findKnotSpan(n - 1, degree, u, flatKnots);
    const row = basisFunctionsAndDerivatives(span, u, degree, 0, flatKnots)[0]!;
    for (let j = 0; j <= degree; j++) {
      A[i * n + (span - degree + j)] = row[j]!;
    }
    bx[i] = pts[i]![0];
    by[i] = pts[i]![1];
  }

  const px = solveLinearSystemDense(A, bx, n);
  const py = solveLinearSystemDense(A, by, n);
  const controlPoints: Vec2[] = [];
  for (let i = 0; i < n; i++) controlPoints.push([px[i]!, py[i]!]);

  return {
    degree,
    controlPoints,
    weights: undefined,
    flatKnots,
    closed,
  };
}

/** Resolve a `SketchSplineEntity` from raw ordered 2D point coordinates into its exact B-spline basis. */
export function resolveSplineBasisFromCoords(
  spline: SketchSplineEntity,
  coords: readonly Vec2[],
): ResolvedSplineBasis2D {
  const closed = spline.closed === true;
  if (spline.mode === 'fitPoint') {
    return interpolateFitPoints2D(coords, spline.degree, closed);
  }
  const pts: Vec2[] = closed && coords.length >= 3 ? [...coords, coords[0]!] : [...coords];
  const degree = Math.max(1, Math.min(spline.degree, pts.length - 1));
  const weights =
    spline.weights !== undefined && spline.weights.length === coords.length
      ? closed && coords.length >= 3
        ? [...spline.weights, spline.weights[0]!]
        : [...spline.weights]
      : undefined;
  const flatKnots =
    spline.knots !== undefined && spline.knots.length === pts.length + degree + 1
      ? spline.knots
      : buildClampedUniformKnots(pts.length, degree);
  return { degree, controlPoints: pts, weights, flatKnots, closed };
}

/** Resolve a `SketchSplineEntity` using a sketch point map (`SketchPointId -> { x, y } | Vec2`). */
export function resolveSplineBasis2D(
  spline: SketchSplineEntity,
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity | Vec2>,
): ResolvedSplineBasis2D {
  const ptIds = getSplinePointIds(spline);
  const coords: Vec2[] = [];
  for (const pid of ptIds) {
    const entry = pointMap.get(pid);
    if (entry === undefined) {
      throw new Error(`Sketch spline "${spline.id}" references missing point "${pid}"`);
    }
    coords.push(Array.isArray(entry) ? [entry[0], entry[1]] : [(entry as SketchPointEntity).x, (entry as SketchPointEntity).y]);
  }
  return resolveSplineBasisFromCoords(spline, coords);
}

/** Display-only D0 evaluation of a resolved 2D B-spline / NURBS basis at parameter `t`. */
export function evaluateResolvedSplinePoint2D(basis: ResolvedSplineBasis2D, tIn: number): Vec2 {
  const p = basis.degree;
  const n = basis.controlPoints.length - 1;
  const t = Math.max(basis.flatKnots[p]!, Math.min(basis.flatKnots[n + 1]!, tIn));
  const span = findKnotSpan(n, p, t, basis.flatKnots);
  const N = basisFunctionsAndDerivatives(span, t, p, 0, basis.flatKnots)[0]!;
  let ax = 0;
  let ay = 0;
  let aw = 0;
  for (let j = 0; j <= p; j++) {
    const idx = span - p + j;
    const cp = basis.controlPoints[idx]!;
    const w = basis.weights !== undefined ? basis.weights[idx]! : 1.0;
    const nw = N[j]! * w;
    ax += nw * cp[0];
    ay += nw * cp[1];
    aw += nw;
  }
  return [ax / aw, ay / aw];
}

/** Display-only D0 evaluation of a `SketchSplineEntity` at normalized parameter `t ∈ [0, 1]`. */
export function evaluateSketchSplinePoint2D(
  spline: SketchSplineEntity,
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity | Vec2>,
  t: number,
): Vec2 {
  const basis = resolveSplineBasis2D(spline, pointMap);
  const tMin = basis.flatKnots[basis.degree]!;
  const tMax = basis.flatKnots[basis.controlPoints.length]!;
  return evaluateResolvedSplinePoint2D(basis, tMin + Math.max(0, Math.min(1, t)) * (tMax - tMin));
}

/**
 * Adaptively discretize a 2D `SketchSplineEntity` into an ordered polyline whose chord sagitta
 * deviation is guaranteed `<= chordToleranceMm`, preserving exact start/end points.
 */
export function discretizeSketchSpline2D(
  spline: SketchSplineEntity,
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity | Vec2>,
  chordToleranceMm: number,
  maxDepth = 10,
): readonly Vec2[] {
  if (!Number.isFinite(chordToleranceMm) || chordToleranceMm <= 0) {
    throw new RangeError(
      `Spline chordToleranceMm must be positive finite, received ${String(chordToleranceMm)}`,
    );
  }
  const basis = resolveSplineBasis2D(spline, pointMap);
  const tMin = basis.flatKnots[basis.degree]!;
  const tMax = basis.flatKnots[basis.controlPoints.length]!;
  const initialSeeds = Math.max(8, basis.controlPoints.length * 4);

  const out: Vec2[] = [];
  const pStart = evaluateResolvedSplinePoint2D(basis, tMin);
  out.push(pStart);

  const subdivide = (t0: number, p0: Vec2, t1: number, p1: Vec2, depth: number): void => {
    const tMid = 0.5 * (t0 + t1);
    const pMid = evaluateResolvedSplinePoint2D(basis, tMid);
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const chordLen = Math.hypot(dx, dy);
    const sagitta =
      chordLen <= EPS
        ? Math.hypot(pMid[0] - p0[0], pMid[1] - p0[1])
        : Math.abs((pMid[0] - p0[0]) * dy - (pMid[1] - p0[1]) * dx) / chordLen;

    if (depth < maxDepth && sagitta > chordToleranceMm) {
      subdivide(t0, p0, tMid, pMid, depth + 1);
      subdivide(tMid, pMid, t1, p1, depth + 1);
    } else {
      out.push(p1);
    }
  };

  let prevT = tMin;
  let prevP = pStart;
  for (let i = 1; i <= initialSeeds; i++) {
    const nextT = i === initialSeeds ? tMax : tMin + ((tMax - tMin) * i) / initialSeeds;
    const nextP = evaluateResolvedSplinePoint2D(basis, nextT);
    subdivide(prevT, prevP, nextT, nextP, 0);
    prevT = nextT;
    prevP = nextP;
  }

  return out;
}
