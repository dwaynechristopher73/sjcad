import type { SketchPointEntity, SketchPointId, Vec2 } from './sketch-schema.js';
import { basisFunctionsAndDerivatives, findKnotSpan } from '../surfacing/nurbs-eval.js';
import {
  buildClampedUniformKnots,
  createControlPointSplinePrimitives,
  createFitPointSplinePrimitives,
  discretizeSketchSpline2D,
  evaluateResolvedSplinePoint2D,
  evaluateSketchSplinePoint2D,
  getSplinePointIds,
  interpolateFitPoints2D,
  resolveSplineBasis2D,
  resolveSplineBasisFromCoords,
  type CreateSketchSplineOptions,
  type CurveEndpointSelector,
  type M4SketchConstraint,
  type M4SketchData,
  type M4SketchEntity,
  type ResolvedSplineBasis2D,
  type SketchG2Constraint,
  type SketchSplineEntity,
  type SketchSplineMode,
  type SketchSplinePrimitives,
} from './sketch-spline-eval.js';

export {
  buildClampedUniformKnots,
  createControlPointSplinePrimitives,
  createFitPointSplinePrimitives,
  discretizeSketchSpline2D,
  evaluateResolvedSplinePoint2D,
  evaluateSketchSplinePoint2D,
  getSplinePointIds,
  interpolateFitPoints2D,
  resolveSplineBasis2D,
  resolveSplineBasisFromCoords,
  type CreateSketchSplineOptions,
  type CurveEndpointSelector,
  type M4SketchConstraint,
  type M4SketchData,
  type M4SketchEntity,
  type ResolvedSplineBasis2D,
  type SketchG2Constraint,
  type SketchSplineEntity,
  type SketchSplineMode,
  type SketchSplinePrimitives,
};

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

const EPS = 1e-12;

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
    const p = evaluateResolvedSplinePoint2D(basis, t);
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
