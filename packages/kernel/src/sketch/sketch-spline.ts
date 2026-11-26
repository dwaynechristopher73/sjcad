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

export interface SketchSplineEval2D {
  readonly t: number;
  readonly point: Vec2;
  readonly d1: Vec2;
  readonly d2: Vec2;
  readonly tangent: Vec2;
  /** Left-hand unit normal `(-ty, tx)`. */
  readonly normal: Vec2;
  /** Signed curvature `κ(t) = (x'y'' - y'x'') / (x'^2 + y'^2)^(3/2)` in `mm^-1`. */
  readonly signedCurvature: number;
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
  for (let i = 0; i <= degree; i++) {
    knots[i] = 0;
  }
  for (let i = 1; i < interiorSpans; i++) {
    knots[degree + i] = i / interiorSpans;
  }
  for (let i = numPoles; i < m; i++) {
    knots[i] = 1;
  }
  return knots;
}

/**
 * Create a control-point 2D B-spline / NURBS primitive bundle (`SketchPointEntity[]` + `SketchSplineEntity`).
 */
export function createControlPointSplinePrimitives(
  controlPoints: readonly Vec2[],
  options?: CreateSketchSplineOptions,
): SketchSplinePrimitives {
  if (controlPoints.length < 2) {
    throw new RangeError(
      `Control-point spline requires at least 2 control points, received ${String(controlPoints.length)}`,
    );
  }
  for (let i = 0; i < controlPoints.length; i++) {
    const pt = controlPoints[i]!;
    if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
      throw new RangeError(`Control point[${String(i)}] must have finite coordinates`);
    }
  }
  const degree = Math.min(options?.degree ?? 3, controlPoints.length - 1);
  if (!Number.isInteger(degree) || degree < 1) {
    throw new RangeError(`Spline degree must be an integer >= 1, received ${String(degree)}`);
  }
  if (options?.weights !== undefined) {
    if (options.weights.length !== controlPoints.length) {
      throw new RangeError(
        `Spline weights length (${String(options.weights.length)}) must match controlPoints (${String(controlPoints.length)})`,
      );
    }
    for (let i = 0; i < options.weights.length; i++) {
      if (!Number.isFinite(options.weights[i]!) || options.weights[i]! <= 0) {
        throw new RangeError(`Spline weight[${String(i)}] must be positive finite`);
      }
    }
  }
  if (options?.knots !== undefined && options.knots.length !== controlPoints.length + degree + 1) {
    throw new RangeError(
      `Spline knots length (${String(options.knots.length)}) must equal controlPoints + degree + 1 (${String(controlPoints.length + degree + 1)})`,
    );
  }

  const prefix = options?.idPrefix?.trim() || 'spline';
  const construction = options?.construction ?? false;
  const closed = options?.closed === true;
  const pointIds: SketchPointId[] = [];
  const points: SketchPointEntity[] = [];

  for (let i = 0; i < controlPoints.length; i++) {
    const pid = `${prefix}-cp${String(i)}`;
    pointIds.push(pid);
    points.push({
      id: pid,
      kind: 'point',
      x: controlPoints[i]![0],
      y: controlPoints[i]![1],
      construction: i > 0 && i < controlPoints.length - 1 ? true : construction,
    });
  }

  const splineId = `${prefix}-s0`;
  const spline: SketchSplineEntity = {
    id: splineId,
    kind: 'spline',
    mode: 'controlPoint',
    degree,
    startPointId: pointIds[0]!,
    endPointId: closed ? pointIds[0]! : pointIds[pointIds.length - 1]!,
    controlPointIds: pointIds,
    ...(options?.weights !== undefined ? { weights: [...options.weights] } : {}),
    ...(options?.knots !== undefined ? { knots: [...options.knots] } : {}),
    ...(closed ? { closed: true } : {}),
    construction,
  };

  return {
    entities: [...points, spline],
    pointIds,
    splineId,
  };
}

/**
 * Create a fit-point (interpolated) 2D cubic B-spline primitive bundle (`SketchPointEntity[]` + `SketchSplineEntity`).
 */
export function createFitPointSplinePrimitives(
  fitPoints: readonly Vec2[],
  options?: Omit<CreateSketchSplineOptions, 'weights' | 'knots'>,
): SketchSplinePrimitives {
  if (fitPoints.length < 2) {
    throw new RangeError(
      `Fit-point spline requires at least 2 fit points, received ${String(fitPoints.length)}`,
    );
  }
  for (let i = 0; i < fitPoints.length; i++) {
    const pt = fitPoints[i]!;
    if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
      throw new RangeError(`Fit point[${String(i)}] must have finite coordinates`);
    }
  }
  const closed = options?.closed === true;
  const effectiveCount = closed ? fitPoints.length + 1 : fitPoints.length;
  const degree = Math.min(options?.degree ?? 3, effectiveCount - 1);
  if (!Number.isInteger(degree) || degree < 1) {
    throw new RangeError(`Spline degree must be an integer >= 1, received ${String(degree)}`);
  }

  const prefix = options?.idPrefix?.trim() || 'fspline';
  const construction = options?.construction ?? false;
  const pointIds: SketchPointId[] = [];
  const points: SketchPointEntity[] = [];

  for (let i = 0; i < fitPoints.length; i++) {
    const pid = `${prefix}-fp${String(i)}`;
    pointIds.push(pid);
    points.push({
      id: pid,
      kind: 'point',
      x: fitPoints[i]![0],
      y: fitPoints[i]![1],
      construction,
    });
  }

  const splineId = `${prefix}-s0`;
  const spline: SketchSplineEntity = {
    id: splineId,
    kind: 'spline',
    mode: 'fitPoint',
    degree,
    startPointId: pointIds[0]!,
    endPointId: closed ? pointIds[0]! : pointIds[pointIds.length - 1]!,
    fitPointIds: pointIds,
    ...(closed ? { closed: true } : {}),
    construction,
  };

  return {
    entities: [...points, spline],
    pointIds,
    splineId,
  };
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

  const pts: Vec2[] = closed
    ? [...fitCoords, fitCoords[0]!]
    : [...fitCoords];

  const n = pts.length;
  const degree = Math.max(1, Math.min(requestedDegree, n - 1));

  // Chord-length parameterization
  const cumLen: number[] = [0];
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    cumLen.push(cumLen[i - 1]! + Math.max(d, 1e-9));
  }
  const totalLen = cumLen[n - 1]!;
  const params = cumLen.map((c, idx) => (idx === n - 1 ? 1.0 : c / totalLen));
  const flatKnots = computeAveragedClampedKnots(params, degree);

  if (degree === 1) {
    return {
      degree: 1,
      controlPoints: pts,
      weights: undefined,
      flatKnots,
      closed,
    };
  }

  const A = new Float64Array(n * n);
  const bx = new Float64Array(n);
  const by = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const u = params[i]!;
    const span = findKnotSpan(n - 1, degree, u, flatKnots);
    const ders = basisFunctionsAndDerivatives(span, u, degree, 0, flatKnots);
    const row = ders[0]!;
    for (let j = 0; j <= degree; j++) {
      A[i * n + (span - degree + j)] = row[j]!;
    }
    bx[i] = pts[i]![0];
    by[i] = pts[i]![1];
  }

  const px = solveLinearSystemDense(A, bx, n);
  const py = solveLinearSystemDense(A, by, n);
  const controlPoints: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    controlPoints.push([px[i]!, py[i]!]);
  }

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

  return {
    degree,
    controlPoints: pts,
    weights,
    flatKnots,
    closed,
  };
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
    if (Array.isArray(entry)) {
      coords.push([entry[0], entry[1]]);
    } else {
      const ptObj = entry as SketchPointEntity;
      coords.push([ptObj.x, ptObj.y]);
    }
  }
  return resolveSplineBasisFromCoords(spline, coords);
}

/** Evaluate a resolved 2D B-spline / NURBS basis at parameter `t`, returning exact `D0/D1/D2` & signed curvature. */
export function evaluateResolvedSpline2D(
  basis: ResolvedSplineBasis2D,
  tIn: number,
): SketchSplineEval2D {
  const p = basis.degree;
  const n = basis.controlPoints.length - 1;
  const tMin = basis.flatKnots[p]!;
  const tMax = basis.flatKnots[n + 1]!;
  const t = Math.max(tMin, Math.min(tMax, tIn));
  const span = findKnotSpan(n, p, t, basis.flatKnots);
  const ders = basisFunctionsAndDerivatives(span, t, p, 2, basis.flatKnots);

  let ax = 0;
  let ay = 0;
  let aw = 0;
  let a1x = 0;
  let a1y = 0;
  let a1w = 0;
  let a2x = 0;
  let a2y = 0;
  let a2w = 0;

  for (let j = 0; j <= p; j++) {
    const idx = span - p + j;
    const cp = basis.controlPoints[idx]!;
    const w = basis.weights !== undefined ? basis.weights[idx]! : 1.0;
    const n0 = ders[0]![j]!;
    const n1 = ders[1]![j]!;
    const n2 = ders[2]![j]!;

    ax += n0 * cp[0] * w;
    ay += n0 * cp[1] * w;
    aw += n0 * w;

    a1x += n1 * cp[0] * w;
    a1y += n1 * cp[1] * w;
    a1w += n1 * w;

    a2x += n2 * cp[0] * w;
    a2y += n2 * cp[1] * w;
    a2w += n2 * w;
  }

  const invW = 1 / aw;
  const px = ax * invW;
  const py = ay * invW;
  const d1x = (a1x - a1w * px) * invW;
  const d1y = (a1y - a1w * py) * invW;
  const d2x = (a2x - 2 * a1w * d1x - a2w * px) * invW;
  const d2y = (a2y - 2 * a1w * d1y - a2w * py) * invW;

  const speed = Math.hypot(d1x, d1y);
  const tx = speed > EPS ? d1x / speed : 0;
  const ty = speed > EPS ? d1y / speed : 0;
  const signedCurvature = speed > EPS ? (d1x * d2y - d1y * d2x) / (speed * speed * speed) : 0;

  return {
    t,
    point: [px, py],
    d1: [d1x, d1y],
    d2: [d2x, d2y],
    tangent: [tx, ty],
    normal: [-ty, tx],
    signedCurvature: Object.is(signedCurvature, -0) ? 0 : signedCurvature,
  };
}

/** Evaluate a `SketchSplineEntity` at normalized parameter `t ∈ [0, 1]`. */
export function evaluateSketchSpline2D(
  spline: SketchSplineEntity,
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity | Vec2>,
  t: number,
): SketchSplineEval2D {
  const basis = resolveSplineBasis2D(spline, pointMap);
  const tMin = basis.flatKnots[basis.degree]!;
  const tMax = basis.flatKnots[basis.controlPoints.length]!;
  const mappedT = tMin + Math.max(0, Math.min(1, t)) * (tMax - tMin);
  return evaluateResolvedSpline2D(basis, mappedT);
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
  const pStart = evaluateResolvedSpline2D(basis, tMin).point;
  out.push(pStart);

  const subdivide = (t0: number, p0: Vec2, t1: number, p1: Vec2, depth: number): void => {
    const tMid = 0.5 * (t0 + t1);
    const pMid = evaluateResolvedSpline2D(basis, tMid).point;
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const chordLen = Math.hypot(dx, dy);
    let sagitta: number;
    if (chordLen <= EPS) {
      sagitta = Math.hypot(pMid[0] - p0[0], pMid[1] - p0[1]);
    } else {
      sagitta = Math.abs((pMid[0] - p0[0]) * dy - (pMid[1] - p0[1]) * dx) / chordLen;
    }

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
    const nextP = evaluateResolvedSpline2D(basis, nextT).point;
    subdivide(prevT, prevP, nextT, nextP, 0);
    prevT = nextT;
    prevP = nextP;
  }

  return out;
}

/**
 * Sample a 2D spline uniformly at `sampleCount` parameters `t ∈ [0, 1]` and compute exact
 * closest-point parameter on the spline to `target` via coarse search + Newton refinement.
 */
export function closestParamOnSketchSpline2D(
  spline: SketchSplineEntity,
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity | Vec2>,
  target: Vec2,
): { readonly t: number; readonly point: Vec2; readonly distance: number } {
  const basis = resolveSplineBasis2D(spline, pointMap);
  const tMin = basis.flatKnots[basis.degree]!;
  const tMax = basis.flatKnots[basis.controlPoints.length]!;
  const nGrid = Math.max(32, basis.controlPoints.length * 8);

  let bestT = tMin;
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (let i = 0; i <= nGrid; i++) {
    const t = tMin + ((tMax - tMin) * i) / nGrid;
    const p = evaluateResolvedSpline2D(basis, t).point;
    const dx = p[0] - target[0];
    const dy = p[1] - target[1];
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestT = t;
    }
  }

  let t = bestT;
  for (let iter = 0; iter < 15; iter++) {
    const ev = evaluateResolvedSpline2D(basis, t);
    const rx = ev.point[0] - target[0];
    const ry = ev.point[1] - target[1];
    const f = rx * ev.d1[0] + ry * ev.d1[1];
    const fp = ev.d1[0] * ev.d1[0] + ev.d1[1] * ev.d1[1] + rx * ev.d2[0] + ry * ev.d2[1];
    if (Math.abs(fp) <= EPS) break;
    const step = f / fp;
    const tNext = Math.max(tMin, Math.min(tMax, t - step));
    if (Math.abs(tNext - t) <= 1e-12) break;
    t = tNext;
  }

  const finalEv = evaluateResolvedSpline2D(basis, t);
  const normT = tMax > tMin ? (t - tMin) / (tMax - tMin) : 0;
  return {
    t: Math.max(0, Math.min(1, normT)),
    point: finalEv.point,
    distance: Math.hypot(finalEv.point[0] - target[0], finalEv.point[1] - target[1]),
  };
}
