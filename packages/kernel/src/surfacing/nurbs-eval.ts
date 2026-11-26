import type {
  BRepKernel,
  ExactSurfaceGeometry,
  NurbsCurveSpec,
  NurbsSurfaceSpec,
  ShapeId,
  TessellatedMesh,
  Vec3,
} from '../port/brep-kernel.js';
import type { Vec2 } from '../sketch/sketch-schema.js';

export type SurfacingErrorCode =
  | 'INVALID_NURBS_SPEC'
  | 'INVALID_KNOT_VECTOR'
  | 'INVALID_PARAMETER'
  | 'INCOMPATIBLE_NETWORK'
  | 'DEGENERATE_SURFACE'
  | 'CONTINUITY_ERROR'
  | 'TRIM_ERROR'
  | 'UNTRIM_ERROR'
  | 'EXTEND_ERROR'
  | 'OFFSET_ERROR';

/** Structured headless surfacing error with deterministic diagnostic code. */
export class SurfacingError extends Error {
  readonly code: SurfacingErrorCode;

  constructor(code: SurfacingErrorCode, message: string) {
    super(message);
    this.name = 'SurfacingError';
    this.code = code;
  }
}

export interface NurbsCurveEvaluation {
  readonly parameter: number;
  readonly point: Vec3;
  readonly d1: Vec3;
  readonly d2: Vec3;
  readonly tangent: Vec3;
  readonly principalNormal: Vec3;
  readonly curvature: number;
  readonly radiusOfCurvature: number;
}

export interface NurbsSurfaceEvaluation {
  readonly u: number;
  readonly v: number;
  readonly point: Vec3;
  readonly du: Vec3;
  readonly dv: Vec3;
  readonly duu: Vec3;
  readonly duv: Vec3;
  readonly dvv: Vec3;
  readonly normal: Vec3;
  /** First fundamental form coefficients (E = Su·Su, F = Su·Sv, G = Sv·Sv). */
  readonly E: number;
  readonly F: number;
  readonly G: number;
  /** Second fundamental form coefficients (L = Suu·N, M = Suv·N, N = Svv·N). */
  readonly L: number;
  readonly M: number;
  readonly N: number;
  readonly gaussianCurvature: number;
  readonly meanCurvature: number;
  readonly minCurvature: number;
  readonly maxCurvature: number;
  readonly principalDirMin: Vec3;
  readonly principalDirMax: Vec3;
}

export interface SurfaceUVProjectionResult {
  readonly u: number;
  readonly v: number;
  readonly point: Vec3;
  readonly distanceMm: number;
  readonly converged: boolean;
}

const EPS = 1e-12;

function add3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale3(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function norm3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function normalize3(v: Vec3): Vec3 {
  const len = norm3(v);
  if (!Number.isFinite(len) || len <= EPS) {
    return [0, 0, 0];
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

function assertFiniteVec3(label: string, v: Vec3): void {
  if (!Number.isFinite(v[0]) || !Number.isFinite(v[1]) || !Number.isFinite(v[2])) {
    throw new SurfacingError('INVALID_NURBS_SPEC', `${label} must contain finite coordinates`);
  }
}

/** Expand distinct knots + multiplicities into a flat non-decreasing knot vector `U`. */
export function expandKnotVector(
  knots: readonly number[],
  multiplicities: readonly number[],
): readonly number[] {
  if (knots.length < 2 || knots.length !== multiplicities.length) {
    throw new SurfacingError(
      'INVALID_KNOT_VECTOR',
      `Knots (${String(knots.length)}) and multiplicities (${String(multiplicities.length)}) must match and have length >= 2`,
    );
  }
  const expanded: number[] = [];
  for (let i = 0; i < knots.length; i++) {
    const k = knots[i]!;
    const m = multiplicities[i]!;
    if (!Number.isFinite(k)) {
      throw new SurfacingError('INVALID_KNOT_VECTOR', `Knot[${String(i)}] is not finite`);
    }
    if (i > 0 && k <= knots[i - 1]!) {
      throw new SurfacingError('INVALID_KNOT_VECTOR', 'Distinct knots must be strictly increasing');
    }
    if (!Number.isInteger(m) || m < 1) {
      throw new SurfacingError(
        'INVALID_KNOT_VECTOR',
        `Multiplicity[${String(i)}] must be an integer >= 1`,
      );
    }
    for (let r = 0; r < m; r++) {
      expanded.push(k);
    }
  }
  return expanded;
}

/** Compress a flat non-decreasing knot vector into distinct `(knots, multiplicities)`. */
export function compressKnotVector(
  flatKnots: readonly number[],
  eps = 1e-12,
): { readonly knots: readonly number[]; readonly multiplicities: readonly number[] } {
  if (flatKnots.length < 2) {
    throw new SurfacingError('INVALID_KNOT_VECTOR', 'Flat knot vector must have length >= 2');
  }
  const knots: number[] = [flatKnots[0]!];
  const multiplicities: number[] = [1];
  for (let i = 1; i < flatKnots.length; i++) {
    const k = flatKnots[i]!;
    if (!Number.isFinite(k)) {
      throw new SurfacingError('INVALID_KNOT_VECTOR', 'Flat knot vector contains non-finite value');
    }
    const prev = knots[knots.length - 1]!;
    if (k < prev - eps) {
      throw new SurfacingError('INVALID_KNOT_VECTOR', 'Flat knot vector must be non-decreasing');
    }
    if (Math.abs(k - prev) <= eps) {
      multiplicities[multiplicities.length - 1] = multiplicities[multiplicities.length - 1]! + 1;
    } else {
      knots.push(k);
      multiplicities.push(1);
    }
  }
  return { knots, multiplicities };
}

/** Validate a 3D `NurbsCurveSpec` and return its expanded flat knot vector. */
export function validateNurbsCurveSpec(spec: NurbsCurveSpec): readonly number[] {
  if (!Number.isInteger(spec.degree) || spec.degree < 1) {
    throw new SurfacingError(
      'INVALID_NURBS_SPEC',
      `NURBS curve degree must be integer >= 1, received ${String(spec.degree)}`,
    );
  }
  if (spec.poles.length < spec.degree + 1) {
    throw new SurfacingError(
      'INVALID_NURBS_SPEC',
      `NURBS curve requires at least ${String(spec.degree + 1)} poles, received ${String(spec.poles.length)}`,
    );
  }
  for (let i = 0; i < spec.poles.length; i++) {
    assertFiniteVec3(`poles[${String(i)}]`, spec.poles[i]!);
  }
  if (spec.weights !== undefined) {
    if (spec.weights.length !== spec.poles.length) {
      throw new SurfacingError(
        'INVALID_NURBS_SPEC',
        `NURBS curve weights length (${String(spec.weights.length)}) must match poles (${String(spec.poles.length)})`,
      );
    }
    for (let i = 0; i < spec.weights.length; i++) {
      const w = spec.weights[i]!;
      if (!Number.isFinite(w) || w <= 0) {
        throw new SurfacingError(
          'INVALID_NURBS_SPEC',
          `NURBS curve weight[${String(i)}] must be positive finite`,
        );
      }
    }
  }
  const flat = expandKnotVector(spec.knots, spec.multiplicities);
  const expected = spec.poles.length + spec.degree + 1;
  if (spec.periodic !== true && flat.length !== expected) {
    throw new SurfacingError(
      'INVALID_KNOT_VECTOR',
      `Non-periodic NURBS curve flat knot count (${String(flat.length)}) must equal poles + degree + 1 (${String(expected)})`,
    );
  }
  return flat;
}

/** Validate a 3D `NurbsSurfaceSpec` and return expanded U and V knot vectors. */
export function validateNurbsSurfaceSpec(spec: NurbsSurfaceSpec): {
  readonly flatU: readonly number[];
  readonly flatV: readonly number[];
} {
  if (!Number.isInteger(spec.degreeU) || spec.degreeU < 1) {
    throw new SurfacingError(
      'INVALID_NURBS_SPEC',
      `NURBS surface degreeU must be integer >= 1, received ${String(spec.degreeU)}`,
    );
  }
  if (!Number.isInteger(spec.degreeV) || spec.degreeV < 1) {
    throw new SurfacingError(
      'INVALID_NURBS_SPEC',
      `NURBS surface degreeV must be integer >= 1, received ${String(spec.degreeV)}`,
    );
  }
  const nbU = spec.poles.length;
  if (nbU < spec.degreeU + 1) {
    throw new SurfacingError(
      'INVALID_NURBS_SPEC',
      `NURBS surface requires at least ${String(spec.degreeU + 1)} U rows, received ${String(nbU)}`,
    );
  }
  const nbV = spec.poles[0]!.length;
  if (nbV < spec.degreeV + 1) {
    throw new SurfacingError(
      'INVALID_NURBS_SPEC',
      `NURBS surface requires at least ${String(spec.degreeV + 1)} V columns, received ${String(nbV)}`,
    );
  }
  for (let i = 0; i < nbU; i++) {
    const row = spec.poles[i]!;
    if (row.length !== nbV) {
      throw new SurfacingError(
        'INVALID_NURBS_SPEC',
        `NURBS surface row ${String(i)} has ${String(row.length)} columns, expected ${String(nbV)}`,
      );
    }
    for (let j = 0; j < nbV; j++) {
      assertFiniteVec3(`poles[${String(i)}][${String(j)}]`, row[j]!);
    }
  }
  if (spec.weights !== undefined) {
    if (spec.weights.length !== nbU) {
      throw new SurfacingError('INVALID_NURBS_SPEC', 'NURBS surface weights row count mismatch');
    }
    for (let i = 0; i < nbU; i++) {
      const wRow = spec.weights[i]!;
      if (wRow.length !== nbV) {
        throw new SurfacingError(
          'INVALID_NURBS_SPEC',
          `NURBS surface weights row ${String(i)} column count mismatch`,
        );
      }
      for (let j = 0; j < nbV; j++) {
        const w = wRow[j]!;
        if (!Number.isFinite(w) || w <= 0) {
          throw new SurfacingError(
            'INVALID_NURBS_SPEC',
            `NURBS surface weight[${String(i)}][${String(j)}] must be positive finite`,
          );
        }
      }
    }
  }
  const flatU = expandKnotVector(spec.knotsU, spec.multiplicitiesU);
  const flatV = expandKnotVector(spec.knotsV, spec.multiplicitiesV);
  if (spec.periodicU !== true && flatU.length !== nbU + spec.degreeU + 1) {
    throw new SurfacingError(
      'INVALID_KNOT_VECTOR',
      `NURBS surface U knot count (${String(flatU.length)}) must equal nbU + degreeU + 1 (${String(nbU + spec.degreeU + 1)})`,
    );
  }
  if (spec.periodicV !== true && flatV.length !== nbV + spec.degreeV + 1) {
    throw new SurfacingError(
      'INVALID_KNOT_VECTOR',
      `NURBS surface V knot count (${String(flatV.length)}) must equal nbV + degreeV + 1 (${String(nbV + spec.degreeV + 1)})`,
    );
  }
  return { flatU, flatV };
}

/**
 * Piegl & Tiller Algorithm A2.1: binary search for knot span index `span`
 * such that `U[span] <= u < U[span + 1]` (or `span = n` when `u == U[n + 1]`).
 * Here `n = numPoles - 1`.
 */
export function findKnotSpan(
  n: number,
  degree: number,
  u: number,
  flatKnots: readonly number[],
): number {
  const uMin = flatKnots[degree]!;
  const uMax = flatKnots[n + 1]!;
  if (u <= uMin) {
    return degree;
  }
  if (u >= uMax) {
    return n;
  }
  let low = degree;
  let high = n + 1;
  let mid = Math.floor((low + high) / 2);
  while (u < flatKnots[mid]! || u >= flatKnots[mid + 1]!) {
    if (u < flatKnots[mid]!) {
      high = mid;
    } else {
      low = mid;
    }
    mid = Math.floor((low + high) / 2);
  }
  return mid;
}

/**
 * Piegl & Tiller Algorithm A2.3: compute non-zero B-spline basis functions and derivatives
 * up to order `maxDeriv` (`<= degree`) at parameter `u`.
 * Returns `ders[k][j]` = k-th derivative of `N_{span - degree + j, degree}(u)` for `0 <= j <= degree`.
 */
export function basisFunctionsAndDerivatives(
  span: number,
  u: number,
  degree: number,
  maxDeriv: number,
  flatKnots: readonly number[],
): readonly Float64Array[] {
  const dMax = Math.min(maxDeriv, degree);
  const p1 = degree + 1;
  const ndu: Float64Array[] = Array.from({ length: p1 }, () => new Float64Array(p1));
  const left = new Float64Array(p1);
  const right = new Float64Array(p1);

  ndu[0]![0] = 1.0;
  for (let j = 1; j <= degree; j++) {
    left[j] = u - flatKnots[span + 1 - j]!;
    right[j] = flatKnots[span + j]! - u;
    let saved = 0.0;
    for (let r = 0; r < j; r++) {
      ndu[j]![r] = right[r + 1]! + left[j - r]!;
      const temp = ndu[r]![j - 1]! / ndu[j]![r]!;
      ndu[r]![j] = saved + right[r + 1]! * temp;
      saved = left[j - r]! * temp;
    }
    ndu[j]![j] = saved;
  }

  const ders: Float64Array[] = Array.from({ length: maxDeriv + 1 }, () => new Float64Array(p1));
  for (let j = 0; j <= degree; j++) {
    ders[0]![j] = ndu[j]![degree]!;
  }

  const a: [Float64Array, Float64Array] = [new Float64Array(p1), new Float64Array(p1)];

  for (let r = 0; r <= degree; r++) {
    let s1 = 0;
    let s2 = 1;
    a[0][0] = 1.0;

    for (let k = 1; k <= dMax; k++) {
      let d = 0.0;
      const rk = r - k;
      const pk = degree - k;
      if (r >= k) {
        a[s2]![0] = a[s1]![0]! / ndu[pk + 1]![rk]!;
        d = a[s2]![0]! * ndu[rk]![pk]!;
      }
      const j1 = rk >= -1 ? 1 : -rk;
      const j2 = r - 1 <= pk ? k - 1 : degree - r;
      for (let j = j1; j <= j2; j++) {
        a[s2]![j] = (a[s1]![j]! - a[s1]![j - 1]!) / ndu[pk + 1]![rk + j]!;
        d += a[s2]![j]! * ndu[rk + j]![pk]!;
      }
      if (r <= pk) {
        a[s2]![k] = -a[s1]![k - 1]! / ndu[pk + 1]![r]!;
        d += a[s2]![k]! * ndu[r]![pk]!;
      }
      ders[k]![r] = d;
      const tmp = s1;
      s1 = s2;
      s2 = tmp;
    }
  }

  let rFac = degree;
  for (let k = 1; k <= dMax; k++) {
    for (let j = 0; j <= degree; j++) {
      ders[k]![j] = ders[k]![j]! * rFac;
    }
    rFac *= degree - k;
  }

  return ders;
}

/**
 * Evaluate a 3D rational/non-rational NURBS curve at parameter `t`, returning exact `D0`, `D1`,
 * `D2`, unit tangent, principal normal, and curvature via Cox-de Boor rational quotient rule.
 */
export function evaluateNurbsCurve(spec: NurbsCurveSpec, t: number): NurbsCurveEvaluation {
  if (!Number.isFinite(t)) {
    throw new SurfacingError('INVALID_PARAMETER', `Curve parameter t must be finite, got ${String(t)}`);
  }
  const flat = validateNurbsCurveSpec(spec);
  const p = spec.degree;
  const n = spec.poles.length - 1;
  const tMin = flat[p]!;
  const tMax = flat[n + 1]!;
  const u = Math.max(tMin, Math.min(tMax, t));
  const span = findKnotSpan(n, p, u, flat);
  const ders = basisFunctionsAndDerivatives(span, u, p, 2, flat);

  let ax = 0;
  let ay = 0;
  let az = 0;
  let aw = 0;
  let a1x = 0;
  let a1y = 0;
  let a1z = 0;
  let a1w = 0;
  let a2x = 0;
  let a2y = 0;
  let a2z = 0;
  let a2w = 0;

  for (let j = 0; j <= p; j++) {
    const idx = span - p + j;
    const pole = spec.poles[idx]!;
    const w = spec.weights !== undefined ? spec.weights[idx]! : 1.0;
    const n0 = ders[0]![j]!;
    const n1 = ders[1]![j]!;
    const n2 = ders[2]![j]!;

    ax += n0 * pole[0] * w;
    ay += n0 * pole[1] * w;
    az += n0 * pole[2] * w;
    aw += n0 * w;

    a1x += n1 * pole[0] * w;
    a1y += n1 * pole[1] * w;
    a1z += n1 * pole[2] * w;
    a1w += n1 * w;

    a2x += n2 * pole[0] * w;
    a2y += n2 * pole[1] * w;
    a2z += n2 * pole[2] * w;
    a2w += n2 * w;
  }

  const invW = 1 / aw;
  const point: Vec3 = [ax * invW, ay * invW, az * invW];
  const d1: Vec3 = [
    (a1x - a1w * point[0]) * invW,
    (a1y - a1w * point[1]) * invW,
    (a1z - a1w * point[2]) * invW,
  ];
  const d2: Vec3 = [
    (a2x - 2 * a1w * d1[0] - a2w * point[0]) * invW,
    (a2y - 2 * a1w * d1[1] - a2w * point[1]) * invW,
    (a2z - 2 * a1w * d1[2] - a2w * point[2]) * invW,
  ];

  const speed = norm3(d1);
  const tangent = normalize3(d1);
  const c1xc2 = cross3(d1, d2);
  const c1xc2Norm = norm3(c1xc2);
  const curvature = speed > EPS ? c1xc2Norm / (speed * speed * speed) : 0;

  // Principal normal N = normalize(d2 - (d2·T)T)
  const d2Proj = dot3(d2, tangent);
  const normalRaw = sub3(d2, scale3(tangent, d2Proj));
  const principalNormal = normalize3(normalRaw);
  const radiusOfCurvature = curvature > EPS ? 1 / curvature : Number.POSITIVE_INFINITY;

  return {
    parameter: u,
    point,
    d1,
    d2,
    tangent,
    principalNormal,
    curvature,
    radiusOfCurvature,
  };
}

/**
 * Evaluate a 3D rational/non-rational tensor-product NURBS surface at `(u, v)`, returning exact
 * `D0`, `D1`, `D2`, unit normal, first & second fundamental forms `(E, F, G, L, M, N)`,
 * Gaussian/mean/principal curvatures, and orthonormal principal directions.
 */
export function evaluateNurbsSurface(
  spec: NurbsSurfaceSpec,
  uIn: number,
  vIn: number,
): NurbsSurfaceEvaluation {
  if (!Number.isFinite(uIn) || !Number.isFinite(vIn)) {
    throw new SurfacingError(
      'INVALID_PARAMETER',
      `Surface parameters (u, v) must be finite, received (${String(uIn)}, ${String(vIn)})`,
    );
  }
  const { flatU, flatV } = validateNurbsSurfaceSpec(spec);
  return evaluateNurbsSurfaceWithKnots(spec, flatU, flatV, uIn, vIn);
}

/** Fast internal surface evaluator when flat knots have already been validated. */
export function evaluateNurbsSurfaceWithKnots(
  spec: NurbsSurfaceSpec,
  flatU: readonly number[],
  flatV: readonly number[],
  uIn: number,
  vIn: number,
): NurbsSurfaceEvaluation {
  const p = spec.degreeU;
  const q = spec.degreeV;
  const nU = spec.poles.length - 1;
  const nV = spec.poles[0]!.length - 1;
  const u = Math.max(flatU[p]!, Math.min(flatU[nU + 1]!, uIn));
  const v = Math.max(flatV[q]!, Math.min(flatV[nV + 1]!, vIn));

  const spanU = findKnotSpan(nU, p, u, flatU);
  const spanV = findKnotSpan(nV, q, v, flatV);
  const dersU = basisFunctionsAndDerivatives(spanU, u, p, 2, flatU);
  const dersV = basisFunctionsAndDerivatives(spanV, v, q, 2, flatV);

  // Homogeneous derivatives Aders[ku][kv] = [x, y, z, w] for ku + kv <= 2.
  const accum = (ku: number, kv: number): [number, number, number, number] => {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let sw = 0;
    const nuArr = dersU[ku]!;
    const nvArr = dersV[kv]!;
    for (let i = 0; i <= p; i++) {
      const ui = spanU - p + i;
      const nu = nuArr[i]!;
      if (nu === 0) continue;
      const poleRow = spec.poles[ui]!;
      const wRow = spec.weights !== undefined ? spec.weights[ui]! : undefined;
      for (let j = 0; j <= q; j++) {
        const nv = nvArr[j]!;
        if (nv === 0) continue;
        const vj = spanV - q + j;
        const pole = poleRow[vj]!;
        const w = wRow !== undefined ? wRow[vj]! : 1.0;
        const b = nu * nv;
        const bw = b * w;
        sx += bw * pole[0];
        sy += bw * pole[1];
        sz += bw * pole[2];
        sw += bw;
      }
    }
    return [sx, sy, sz, sw];
  };

  const A00 = accum(0, 0);
  const A10 = accum(1, 0);
  const A01 = accum(0, 1);
  const A20 = accum(2, 0);
  const A11 = accum(1, 1);
  const A02 = accum(0, 2);

  const w0 = A00[3];
  const invW = 1 / w0;
  const point: Vec3 = [A00[0] * invW, A00[1] * invW, A00[2] * invW];
  const du: Vec3 = [
    (A10[0] - A10[3] * point[0]) * invW,
    (A10[1] - A10[3] * point[1]) * invW,
    (A10[2] - A10[3] * point[2]) * invW,
  ];
  const dv: Vec3 = [
    (A01[0] - A01[3] * point[0]) * invW,
    (A01[1] - A01[3] * point[1]) * invW,
    (A01[2] - A01[3] * point[2]) * invW,
  ];
  const duu: Vec3 = [
    (A20[0] - 2 * A10[3] * du[0] - A20[3] * point[0]) * invW,
    (A20[1] - 2 * A10[3] * du[1] - A20[3] * point[1]) * invW,
    (A20[2] - 2 * A10[3] * du[2] - A20[3] * point[2]) * invW,
  ];
  const duv: Vec3 = [
    (A11[0] - A10[3] * dv[0] - A01[3] * du[0] - A11[3] * point[0]) * invW,
    (A11[1] - A10[3] * dv[1] - A01[3] * du[1] - A11[3] * point[1]) * invW,
    (A11[2] - A10[3] * dv[2] - A01[3] * du[2] - A11[3] * point[2]) * invW,
  ];
  const dvv: Vec3 = [
    (A02[0] - 2 * A01[3] * dv[0] - A02[3] * point[0]) * invW,
    (A02[1] - 2 * A01[3] * dv[1] - A02[3] * point[1]) * invW,
    (A02[2] - 2 * A01[3] * dv[2] - A02[3] * point[2]) * invW,
  ];

  const crossUv = cross3(du, dv);
  const normal = normalize3(crossUv);

  const E = dot3(du, du);
  const F = dot3(du, dv);
  const G = dot3(dv, dv);
  const L = dot3(duu, normal);
  const M = dot3(duv, normal);
  const N = dot3(dvv, normal);

  const detI = E * G - F * F;
  let gaussianCurvature = 0;
  let meanCurvature = 0;
  let minCurvature = 0;
  let maxCurvature = 0;
  let principalDirMin: Vec3 = normalize3(du);
  let principalDirMax: Vec3 = normalize3(cross3(normal, principalDirMin));

  if (detI > 1e-24) {
    gaussianCurvature = (L * N - M * M) / detI;
    meanCurvature = (E * N - 2 * F * M + G * L) / (2 * detI);
    const disc = Math.max(0, meanCurvature * meanCurvature - gaussianCurvature);
    const sqrtDisc = Math.sqrt(disc);
    minCurvature = meanCurvature - sqrtDisc;
    maxCurvature = meanCurvature + sqrtDisc;

    // Shape operator S = I^-1 II in (du, dv) tangent basis:
    // S = (1/detI) * [ G*L - F*M,  G*M - F*N ;
    //                 -F*L + E*M, -F*M + E*N ]
    const s00 = (G * L - F * M) / detI;
    const s01 = (G * M - F * N) / detI;
    const s10 = (-F * L + E * M) / detI;
    const s11 = (-F * M + E * N) / detI;

    const pickEigenvector = (lambda: number): Vec3 => {
      const a00 = s00 - lambda;
      const a01 = s01;
      const a10 = s10;
      const a11 = s11 - lambda;
      const r0Norm = Math.hypot(a00, a01);
      const r1Norm = Math.hypot(a10, a11);
      let cU: number;
      let cV: number;
      if (r0Norm >= r1Norm && r0Norm > EPS) {
        cU = -a01;
        cV = a00;
      } else if (r1Norm > EPS) {
        cU = -a11;
        cV = a10;
      } else {
        cU = 1;
        cV = 0;
      }
      const vec = add3(scale3(du, cU), scale3(dv, cV));
      return normalize3(vec);
    };

    if (sqrtDisc > 1e-10) {
      principalDirMin = pickEigenvector(minCurvature);
      principalDirMax = normalize3(cross3(normal, principalDirMin));
    }
  }

  return {
    u,
    v,
    point,
    du,
    dv,
    duu,
    duv,
    dvv,
    normal,
    E,
    F,
    G,
    L,
    M,
    N,
    gaussianCurvature: Object.is(gaussianCurvature, -0) ? 0 : gaussianCurvature,
    meanCurvature: Object.is(meanCurvature, -0) ? 0 : meanCurvature,
    minCurvature: Object.is(minCurvature, -0) ? 0 : minCurvature,
    maxCurvature: Object.is(maxCurvature, -0) ? 0 : maxCurvature,
    principalDirMin,
    principalDirMax,
  };
}

/**
 * Compute exact directional normal curvature `κ_n(dir)` at an evaluated surface point along
 * a 3D tangent direction `dir` (projected into the `(du, dv)` tangent plane).
 */
export function computeDirectionalNormalCurvature(
  evalResult: NurbsSurfaceEvaluation,
  tangentDir3D: Vec3,
): number {
  const { du, dv, E, F, G, L, M, N } = evalResult;
  const detI = E * G - F * F;
  if (detI <= 1e-24) {
    return 0;
  }
  const b0 = dot3(tangentDir3D, du);
  const b1 = dot3(tangentDir3D, dv);
  const alpha = (G * b0 - F * b1) / detI;
  const beta = (-F * b0 + E * b1) / detI;
  const denom = E * alpha * alpha + 2 * F * alpha * beta + G * beta * beta;
  if (denom <= 1e-24) {
    return 0;
  }
  const num = L * alpha * alpha + 2 * M * alpha * beta + N * beta * beta;
  return num / denom;
}

/**
 * Closest-point UV projection onto a 3D NURBS surface using coarse grid seeding followed by
 * damped Gauss-Newton iteration on `||S(u,v) - P||^2`.
 */
export function projectPointToNurbsSurfaceUV(
  spec: NurbsSurfaceSpec,
  targetPoint: Vec3,
  options?: {
    readonly initialUV?: Vec2 | undefined;
    readonly gridSamples?: number | undefined;
    readonly maxIterations?: number | undefined;
    readonly toleranceMm?: number | undefined;
  },
): SurfaceUVProjectionResult {
  assertFiniteVec3('targetPoint', targetPoint);
  const { flatU, flatV } = validateNurbsSurfaceSpec(spec);
  const uMin = flatU[spec.degreeU]!;
  const uMax = flatU[spec.poles.length]!;
  const vMin = flatV[spec.degreeV]!;
  const vMax = flatV[spec.poles[0]!.length]!;

  let bestU = 0.5 * (uMin + uMax);
  let bestV = 0.5 * (vMin + vMax);
  let bestDistSq = Number.POSITIVE_INFINITY;

  if (options?.initialUV !== undefined) {
    bestU = Math.max(uMin, Math.min(uMax, options.initialUV[0]));
    bestV = Math.max(vMin, Math.min(vMax, options.initialUV[1]));
    const ev = evaluateNurbsSurfaceWithKnots(spec, flatU, flatV, bestU, bestV);
    const diff = sub3(ev.point, targetPoint);
    bestDistSq = dot3(diff, diff);
  } else {
    const nGrid = Math.max(5, options?.gridSamples ?? 9);
    for (let i = 0; i < nGrid; i++) {
      const u = uMin + ((uMax - uMin) * i) / (nGrid - 1);
      for (let j = 0; j < nGrid; j++) {
        const v = vMin + ((vMax - vMin) * j) / (nGrid - 1);
        const ev = evaluateNurbsSurfaceWithKnots(spec, flatU, flatV, u, v);
        const diff = sub3(ev.point, targetPoint);
        const dSq = dot3(diff, diff);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestU = u;
          bestV = v;
        }
      }
    }
  }

  const maxIter = options?.maxIterations ?? 30;
  const tolMm = options?.toleranceMm ?? 1e-8;
  let u = bestU;
  let v = bestV;
  let ev = evaluateNurbsSurfaceWithKnots(spec, flatU, flatV, u, v);
  let diff = sub3(ev.point, targetPoint);
  let distSq = dot3(diff, diff);
  let converged = Math.sqrt(distSq) <= tolMm;

  for (let iter = 0; iter < maxIter; iter++) {
    const g0 = dot3(diff, ev.du);
    const g1 = dot3(diff, ev.dv);
    if (Math.hypot(g0, g1) <= tolMm * 1e-3 && Math.sqrt(distSq) <= tolMm) {
      converged = true;
      break;
    }

    // Gauss-Newton Hessian J^T J = [E, F; F, G] with small Levenberg damping
    const h00 = ev.E + 1e-12;
    const h01 = ev.F;
    const h11 = ev.G + 1e-12;
    const det = h00 * h11 - h01 * h01;
    if (Math.abs(det) <= 1e-24) {
      break;
    }
    const duStep = -(h11 * g0 - h01 * g1) / det;
    const dvStep = -(-h01 * g0 + h00 * g1) / det;

    if (Math.hypot(duStep, dvStep) <= 1e-12 * Math.max(uMax - uMin, vMax - vMin)) {
      converged = true;
      break;
    }

    let stepScale = 1.0;
    let improved = false;
    for (let ls = 0; ls < 12; ls++) {
      const uNext = Math.max(uMin, Math.min(uMax, u + stepScale * duStep));
      const vNext = Math.max(vMin, Math.min(vMax, v + stepScale * dvStep));
      const evNext = evaluateNurbsSurfaceWithKnots(spec, flatU, flatV, uNext, vNext);
      const diffNext = sub3(evNext.point, targetPoint);
      const dSqNext = dot3(diffNext, diffNext);
      if (dSqNext < distSq - 1e-24) {
        u = uNext;
        v = vNext;
        ev = evNext;
        diff = diffNext;
        distSq = dSqNext;
        improved = true;
        break;
      }
      stepScale *= 0.5;
    }
    if (!improved) {
      converged = true;
      break;
    }
  }

  return {
    u,
    v,
    point: ev.point,
    distanceMm: Math.sqrt(distSq),
    converged,
  };
}

/**
 * Reconstruct per-vertex UV coordinates `[u0, v0, u1, v1, ...]` for a tessellated face mesh
 * (bridging `occt-wasm@5.18.1`'s omission of UVs in `RawMeshData`).
 */
export function reconstructMeshUVs(
  kernel: BRepKernel,
  shapeId: ShapeId,
  mesh: TessellatedMesh,
  faceIndex = 0,
): Float32Array {
  const geom: ExactSurfaceGeometry = kernel.getFaceSurfaceData(shapeId, faceIndex);
  const uvs = new Float32Array(mesh.vertexCount * 2);

  if (geom.kind === 'plane') {
    const yAxis = normalize3(cross3(geom.normal, geom.xDirection));
    for (let i = 0; i < mesh.vertexCount; i++) {
      const px = mesh.positions[i * 3]! - geom.location[0];
      const py = mesh.positions[i * 3 + 1]! - geom.location[1];
      const pz = mesh.positions[i * 3 + 2]! - geom.location[2];
      uvs[i * 2] = px * geom.xDirection[0] + py * geom.xDirection[1] + pz * geom.xDirection[2];
      uvs[i * 2 + 1] = px * yAxis[0] + py * yAxis[1] + pz * yAxis[2];
    }
    return uvs;
  }

  if (geom.kind === 'bspline') {
    const nurbs = geom.nurbs;
    for (let i = 0; i < mesh.vertexCount; i++) {
      const pt: Vec3 = [
        mesh.positions[i * 3]!,
        mesh.positions[i * 3 + 1]!,
        mesh.positions[i * 3 + 2]!,
      ];
      const proj = projectPointToNurbsSurfaceUV(nurbs, pt, { gridSamples: 7, maxIterations: 20 });
      uvs[i * 2] = proj.u;
      uvs[i * 2 + 1] = proj.v;
    }
    return uvs;
  }

  for (let i = 0; i < mesh.vertexCount; i++) {
    const pt: Vec3 = [
      mesh.positions[i * 3]!,
      mesh.positions[i * 3 + 1]!,
      mesh.positions[i * 3 + 2]!,
    ];
    const [u, v] = kernel.getFaceUvFromPoint(shapeId, pt, faceIndex);
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  return uvs;
}

// ---------------------------------------------------------------------------
// Exact Linear Algebra & B-Spline Curve / Surface Synthesis Helpers
// ---------------------------------------------------------------------------

/** Solve dense linear system `A x = b` (`n x n`) via Gaussian elimination with partial pivoting. */
export function solveLinearSystemDense(A: Float64Array, b: Float64Array, n: number): Float64Array {
  const mat = new Float64Array(A);
  const rhs = new Float64Array(b);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let pivotAbs = Math.abs(mat[col * n + col]!);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(mat[r * n + col]!);
      if (val > pivotAbs) {
        pivotAbs = val;
        pivotRow = r;
      }
    }
    if (pivotAbs <= 1e-14) {
      throw new SurfacingError(
        'DEGENERATE_SURFACE',
        `Singular linear system during B-spline interpolation at column ${String(col)}`,
      );
    }
    if (pivotRow !== col) {
      for (let c = col; c < n; c++) {
        const tmp = mat[col * n + c]!;
        mat[col * n + c] = mat[pivotRow * n + c]!;
        mat[pivotRow * n + c] = tmp;
      }
      const tmpB = rhs[col]!;
      rhs[col] = rhs[pivotRow]!;
      rhs[pivotRow] = tmpB;
    }
    const diag = mat[col * n + col]!;
    for (let r = col + 1; r < n; r++) {
      const factor = mat[r * n + col]! / diag;
      if (factor === 0) continue;
      mat[r * n + col] = 0;
      for (let c = col + 1; c < n; c++) {
        mat[r * n + c] = mat[r * n + c]! - factor * mat[col * n + c]!;
      }
      rhs[r] = rhs[r]! - factor * rhs[col]!;
    }
  }

  const sol = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let sum = rhs[r]!;
    for (let c = r + 1; c < n; c++) {
      sum -= mat[r * n + c]! * sol[c]!;
    }
    sol[r] = sum / mat[r * n + r]!;
  }
  return sol;
}

/**
 * Compute chord-length normalized parameters in `[0, 1]` and Piegl & Tiller Eq. (9.8)
 * averaged clamped knot vector for global B-spline interpolation of `n` points.
 */
export function computeAveragedClampedKnots(
  params: readonly number[],
  degree: number,
): readonly number[] {
  const n = params.length;
  const flat: number[] = [];
  for (let i = 0; i <= degree; i++) {
    flat.push(params[0]!);
  }
  for (let j = 1; j <= n - degree - 1; j++) {
    let sum = 0;
    for (let i = j; i < j + degree; i++) {
      sum += params[i]!;
    }
    flat.push(sum / degree);
  }
  for (let i = 0; i <= degree; i++) {
    flat.push(params[n - 1]!);
  }
  return flat;
}

/**
 * Global non-rational B-spline curve interpolation through 3D points (Piegl & Tiller Algorithm A9.1).
 */
export function interpolateNurbsCurve3D(
  points: readonly Vec3[],
  options?: {
    readonly degree?: number | undefined;
    readonly parameters?: readonly number[] | undefined;
  },
): NurbsCurveSpec {
  const n = points.length;
  if (n < 2) {
    throw new SurfacingError(
      'INVALID_NURBS_SPEC',
      `interpolateNurbsCurve3D requires at least 2 points, received ${String(n)}`,
    );
  }
  for (let i = 0; i < n; i++) {
    assertFiniteVec3(`points[${String(i)}]`, points[i]!);
  }
  const degree = Math.min(options?.degree ?? 3, n - 1);
  if (!Number.isInteger(degree) || degree < 1) {
    throw new SurfacingError('INVALID_NURBS_SPEC', `Invalid curve degree ${String(degree)}`);
  }

  let params: number[];
  if (options?.parameters !== undefined) {
    if (options.parameters.length !== n) {
      throw new SurfacingError('INVALID_PARAMETER', 'parameters length must match points length');
    }
    params = [...options.parameters];
  } else {
    const cumLen = [0];
    for (let i = 1; i < n; i++) {
      cumLen.push(cumLen[i - 1]! + norm3(sub3(points[i]!, points[i - 1]!)));
    }
    const total = cumLen[n - 1]!;
    if (total <= EPS) {
      throw new SurfacingError('DEGENERATE_SURFACE', 'Interpolation points are all coincident');
    }
    params = cumLen.map((d) => d / total);
    params[n - 1] = 1.0;
  }

  const flatKnots = computeAveragedClampedKnots(params, degree);
  const A = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    const u = params[i]!;
    const span = findKnotSpan(n - 1, degree, u, flatKnots);
    const ders = basisFunctionsAndDerivatives(span, u, degree, 0, flatKnots);
    const row = ders[0]!;
    for (let j = 0; j <= degree; j++) {
      A[i * n + (span - degree + j)] = row[j]!;
    }
  }

  const bx = new Float64Array(n);
  const by = new Float64Array(n);
  const bz = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    bx[i] = points[i]![0];
    by[i] = points[i]![1];
    bz[i] = points[i]![2];
  }

  const px = solveLinearSystemDense(A, bx, n);
  const py = solveLinearSystemDense(A, by, n);
  const pz = solveLinearSystemDense(A, bz, n);

  const poles: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    poles.push([px[i]!, py[i]!, pz[i]!]);
  }
  const { knots, multiplicities } = compressKnotVector(flatKnots);
  return { degree, poles, knots, multiplicities, periodic: false };
}

/** Exact single-knot insertion into a 3D (possibly rational) NURBS curve (Boehm's algorithm A5.1). */
export function insertCurveKnot(spec: NurbsCurveSpec, knotValue: number, times = 1): NurbsCurveSpec {
  const flat = validateNurbsCurveSpec(spec);
  if (!Number.isInteger(times) || times < 1) {
    return spec;
  }
  const p = spec.degree;
  const n = spec.poles.length - 1;
  const isRational = spec.weights !== undefined;

  let curFlat = [...flat];
  let curPoles: [number, number, number, number][] = spec.poles.map((pt, i) => {
    const w = isRational ? spec.weights![i]! : 1.0;
    return [pt[0] * w, pt[1] * w, pt[2] * w, w];
  });

  for (let t = 0; t < times; t++) {
    const curN = curPoles.length - 1;
    const k = findKnotSpan(curN, p, knotValue, curFlat);
    const nextFlat = [...curFlat.slice(0, k + 1), knotValue, ...curFlat.slice(k + 1)];
    const nextPoles: [number, number, number, number][] = new Array(curPoles.length + 1);

    for (let i = 0; i <= k - p; i++) {
      nextPoles[i] = curPoles[i]!;
    }
    for (let i = k - p + 1; i <= k; i++) {
      const denom = curFlat[i + p]! - curFlat[i]!;
      const alpha = denom > EPS ? (knotValue - curFlat[i]!) / denom : 0;
      const prev = curPoles[i - 1]!;
      const curr = curPoles[i]!;
      nextPoles[i] = [
        alpha * curr[0] + (1 - alpha) * prev[0],
        alpha * curr[1] + (1 - alpha) * prev[1],
        alpha * curr[2] + (1 - alpha) * prev[2],
        alpha * curr[3] + (1 - alpha) * prev[3],
      ];
    }
    for (let i = k + 1; i <= curPoles.length; i++) {
      nextPoles[i] = curPoles[i - 1]!;
    }

    curFlat = nextFlat;
    curPoles = nextPoles;
    void n;
  }

  const poles: Vec3[] = curPoles.map(([xw, yw, zw, w]) => [xw / w, yw / w, zw / w]);
  const weights = isRational ? curPoles.map(([, , , w]) => w) : undefined;
  const { knots, multiplicities } = compressKnotVector(curFlat);
  return {
    degree: p,
    poles,
    ...(weights !== undefined ? { weights } : {}),
    knots,
    multiplicities,
    periodic: false,
  };
}

/** Exact degree elevation of a 3D NURBS curve by `elevateBy` using Bezier extraction & recombination. */
export function elevateCurveDegree(spec: NurbsCurveSpec, elevateBy: number): NurbsCurveSpec {
  validateNurbsCurveSpec(spec);
  if (!Number.isInteger(elevateBy) || elevateBy < 0) {
    throw new SurfacingError(
      'INVALID_PARAMETER',
      `elevateBy must be a non-negative integer, received ${String(elevateBy)}`,
    );
  }
  if (elevateBy === 0) {
    return spec;
  }

  let cur = spec;
  for (let step = 0; step < elevateBy; step++) {
    const p = cur.degree;
    const origMults = [...cur.multiplicities];
    const origKnots = [...cur.knots];
    const isRational = cur.weights !== undefined;

    // 1. Insert interior knots up to multiplicity `p` to decompose into Bezier segments.
    let bez = cur;
    for (let i = 1; i < origKnots.length - 1; i++) {
      const need = p - origMults[i]!;
      if (need > 0) {
        bez = insertCurveKnot(bez, origKnots[i]!, need);
      }
    }

    // 2. Elevate each Bezier segment of degree p -> p+1.
    const numSegs = origKnots.length - 1;
    const homPoles: [number, number, number, number][] = bez.poles.map((pt, i) => {
      const w = isRational ? bez.weights![i]! : 1.0;
      return [pt[0] * w, pt[1] * w, pt[2] * w, w];
    });

    const elevatedHom: [number, number, number, number][] = [];
    for (let s = 0; s < numSegs; s++) {
      const base = s * p;
      const segEle: [number, number, number, number][] = new Array(p + 2);
      segEle[0] = homPoles[base]!;
      segEle[p + 1] = homPoles[base + p]!;
      for (let i = 1; i <= p; i++) {
        const alpha = i / (p + 1);
        const pPrev = homPoles[base + i - 1]!;
        const pCurr = homPoles[base + i]!;
        segEle[i] = [
          alpha * pPrev[0] + (1 - alpha) * pCurr[0],
          alpha * pPrev[1] + (1 - alpha) * pCurr[1],
          alpha * pPrev[2] + (1 - alpha) * pCurr[2],
          alpha * pPrev[3] + (1 - alpha) * pCurr[3],
        ];
      }
      if (s === 0) {
        elevatedHom.push(...segEle);
      } else {
        elevatedHom.push(...segEle.slice(1));
      }
    }

    const newP = p + 1;
    const newMults = origKnots.map((_, i) =>
      i === 0 || i === origKnots.length - 1 ? newP + 1 : newP,
    );
    const poles: Vec3[] = elevatedHom.map(([xw, yw, zw, w]) => [xw / w, yw / w, zw / w]);
    const weights = isRational ? elevatedHom.map(([, , , w]) => w) : undefined;
    cur = {
      degree: newP,
      poles,
      ...(weights !== undefined ? { weights } : {}),
      knots: origKnots,
      multiplicities: newMults,
      periodic: false,
    };
  }

  return cur;
}

/** Normalize a curve's knot domain linearly to `[0, 1]`. */
export function normalizeCurveDomain(spec: NurbsCurveSpec): NurbsCurveSpec {
  validateNurbsCurveSpec(spec);
  const k0 = spec.knots[0]!;
  const k1 = spec.knots[spec.knots.length - 1]!;
  const span = k1 - k0;
  if (Math.abs(k0) <= EPS && Math.abs(k1 - 1) <= EPS) {
    return spec;
  }
  const knots = spec.knots.map((k, idx) =>
    idx === 0 ? 0 : idx === spec.knots.length - 1 ? 1 : (k - k0) / span,
  );
  return { ...spec, knots };
}

/**
 * Unify a set of 3D NURBS curves onto a common domain `[0, 1]`, common maximum degree,
 * and exact merged knot vector (via degree elevation and Boehm knot insertion).
 */
export function unifyNurbsCurves(curves: readonly NurbsCurveSpec[]): readonly NurbsCurveSpec[] {
  if (curves.length === 0) {
    throw new SurfacingError('INVALID_NURBS_SPEC', 'unifyNurbsCurves requires at least one curve');
  }
  const normalized = curves.map(normalizeCurveDomain);
  let maxDeg = 1;
  for (const c of normalized) {
    if (c.degree > maxDeg) maxDeg = c.degree;
  }
  const elevated = normalized.map((c) => elevateCurveDegree(c, maxDeg - c.degree));

  // Build union of distinct knots with maximum multiplicity across all curves.
  const mergedKnots: { knot: number; mult: number }[] = [];
  const knotEps = 1e-9;
  for (const c of elevated) {
    for (let i = 0; i < c.knots.length; i++) {
      const kv = c.knots[i]!;
      const mv = c.multiplicities[i]!;
      const existing = mergedKnots.find((entry) => Math.abs(entry.knot - kv) <= knotEps);
      if (existing !== undefined) {
        if (mv > existing.mult) existing.mult = mv;
      } else {
        mergedKnots.push({ knot: kv, mult: mv });
      }
    }
  }
  mergedKnots.sort((a, b) => a.knot - b.knot);

  return elevated.map((c) => {
    let refined = c;
    for (const target of mergedKnots) {
      if (target.knot <= knotEps || target.knot >= 1 - knotEps) continue;
      let curMult = 0;
      for (let i = 0; i < refined.knots.length; i++) {
        if (Math.abs(refined.knots[i]! - target.knot) <= knotEps) {
          curMult = refined.multiplicities[i]!;
          break;
        }
      }
      const need = target.mult - curMult;
      if (need > 0) {
        refined = insertCurveKnot(refined, target.knot, need);
      }
    }
    return refined;
  });
}

/**
 * Refine a NURBS surface along U or V by inserting a knot `knotValue` `times` across every
 * iso-curve row/column (exact surface knot insertion).
 */
export function insertSurfaceKnot(
  spec: NurbsSurfaceSpec,
  direction: 'U' | 'V',
  knotValue: number,
  times = 1,
): NurbsSurfaceSpec {
  validateNurbsSurfaceSpec(spec);
  if (times <= 0) return spec;
  const nbU = spec.poles.length;
  const nbV = spec.poles[0]!.length;

  if (direction === 'U') {
    const refinedCols: NurbsCurveSpec[] = [];
    for (let j = 0; j < nbV; j++) {
      const colPoles: Vec3[] = [];
      const colWeights: number[] | undefined = spec.weights !== undefined ? [] : undefined;
      for (let i = 0; i < nbU; i++) {
        colPoles.push(spec.poles[i]![j]!);
        if (colWeights !== undefined) colWeights.push(spec.weights![i]![j]!);
      }
      refinedCols.push(
        insertCurveKnot(
          {
            degree: spec.degreeU,
            poles: colPoles,
            ...(colWeights !== undefined ? { weights: colWeights } : {}),
            knots: spec.knotsU,
            multiplicities: spec.multiplicitiesU,
            periodic: spec.periodicU,
          },
          knotValue,
          times,
        ),
      );
    }
    const newNbU = refinedCols[0]!.poles.length;
    const poles: Vec3[][] = Array.from({ length: newNbU }, (_, i) =>
      Array.from({ length: nbV }, (_, j) => refinedCols[j]!.poles[i]!),
    );
    const weights =
      spec.weights !== undefined
        ? Array.from({ length: newNbU }, (_, i) =>
            Array.from({ length: nbV }, (_, j) => refinedCols[j]!.weights![i]!),
          )
        : undefined;
    return {
      ...spec,
      poles,
      ...(weights !== undefined ? { weights } : {}),
      knotsU: refinedCols[0]!.knots,
      multiplicitiesU: refinedCols[0]!.multiplicities,
    };
  }

  const refinedRows: NurbsCurveSpec[] = [];
  for (let i = 0; i < nbU; i++) {
    refinedRows.push(
      insertCurveKnot(
        {
          degree: spec.degreeV,
          poles: spec.poles[i]!,
          ...(spec.weights !== undefined ? { weights: spec.weights[i]! } : {}),
          knots: spec.knotsV,
          multiplicities: spec.multiplicitiesV,
          periodic: spec.periodicV,
        },
        knotValue,
        times,
      ),
    );
  }
  const poles = refinedRows.map((r) => r.poles);
  const weights =
    spec.weights !== undefined ? refinedRows.map((r) => r.weights!) : undefined;
  return {
    ...spec,
    poles,
    ...(weights !== undefined ? { weights } : {}),
    knotsV: refinedRows[0]!.knots,
    multiplicitiesV: refinedRows[0]!.multiplicities,
  };
}

/** Elevate a NURBS surface's degree along U or V without altering its geometry. */
export function elevateSurfaceDegree(
  spec: NurbsSurfaceSpec,
  direction: 'U' | 'V',
  elevateBy: number,
): NurbsSurfaceSpec {
  validateNurbsSurfaceSpec(spec);
  if (elevateBy <= 0) return spec;
  const nbU = spec.poles.length;
  const nbV = spec.poles[0]!.length;

  if (direction === 'U') {
    const eleCols: NurbsCurveSpec[] = [];
    for (let j = 0; j < nbV; j++) {
      const colPoles: Vec3[] = [];
      const colWeights: number[] | undefined = spec.weights !== undefined ? [] : undefined;
      for (let i = 0; i < nbU; i++) {
        colPoles.push(spec.poles[i]![j]!);
        if (colWeights !== undefined) colWeights.push(spec.weights![i]![j]!);
      }
      eleCols.push(
        elevateCurveDegree(
          {
            degree: spec.degreeU,
            poles: colPoles,
            ...(colWeights !== undefined ? { weights: colWeights } : {}),
            knots: spec.knotsU,
            multiplicities: spec.multiplicitiesU,
          },
          elevateBy,
        ),
      );
    }
    const newNbU = eleCols[0]!.poles.length;
    const poles: Vec3[][] = Array.from({ length: newNbU }, (_, i) =>
      Array.from({ length: nbV }, (_, j) => eleCols[j]!.poles[i]!),
    );
    const weights =
      spec.weights !== undefined
        ? Array.from({ length: newNbU }, (_, i) =>
            Array.from({ length: nbV }, (_, j) => eleCols[j]!.weights![i]!),
          )
        : undefined;
    return {
      ...spec,
      degreeU: spec.degreeU + elevateBy,
      poles,
      ...(weights !== undefined ? { weights } : {}),
      knotsU: eleCols[0]!.knots,
      multiplicitiesU: eleCols[0]!.multiplicities,
    };
  }

  const eleRows: NurbsCurveSpec[] = [];
  for (let i = 0; i < nbU; i++) {
    eleRows.push(
      elevateCurveDegree(
        {
          degree: spec.degreeV,
          poles: spec.poles[i]!,
          ...(spec.weights !== undefined ? { weights: spec.weights[i]! } : {}),
          knots: spec.knotsV,
          multiplicities: spec.multiplicitiesV,
        },
        elevateBy,
      ),
    );
  }
  return {
    ...spec,
    degreeV: spec.degreeV + elevateBy,
    poles: eleRows.map((r) => r.poles),
    ...(spec.weights !== undefined ? { weights: eleRows.map((r) => r.weights!) } : {}),
    knotsV: eleRows[0]!.knots,
    multiplicitiesV: eleRows[0]!.multiplicities,
  };
}

/**
 * Extend a non-periodic 3D NURBS curve at `'start'` or `'end'` by `distanceMm` using an appended
 * `C^1`/`C^2`-continuous Bezier span of degree `p`, leaving the original curve 100% identical on
 * its original parameter domain while preserving exact boundary position (`G0`), tangent (`G1`),
 * and (when `continuity === 'G2'` and `degree >= 2`) curvature (`G2`).
 */
export function extendNurbsCurveBoundary(
  spec: NurbsCurveSpec,
  end: 'start' | 'end',
  distanceMm: number,
  continuity: 'G1' | 'G2' = 'G2',
): NurbsCurveSpec {
  const flat = validateNurbsCurveSpec(spec);
  if (!Number.isFinite(distanceMm) || distanceMm <= 0) {
    throw new SurfacingError(
      'EXTEND_ERROR',
      `Extension distanceMm must be positive finite, received ${String(distanceMm)}`,
    );
  }
  const p = spec.degree;
  const uStart = spec.knots[0]!;
  const uEnd = spec.knots[spec.knots.length - 1]!;
  const tEval = end === 'start' ? uStart : uEnd;
  const ev = evaluateNurbsCurve(spec, tEval);
  const speed = norm3(ev.d1);
  if (speed <= EPS) {
    throw new SurfacingError('EXTEND_ERROR', 'Cannot extend curve from degenerate zero-tangent end');
  }

  // Choose extension knot span length `h` proportional to `distanceMm / speed` so the Bezier
  // extension segment has length approximately `distanceMm`.
  const h = distanceMm / speed;

  // Build degree-p Bezier segment Q_0..Q_p on [0, h] matching C(tEval), +/-C'(tEval), C''(tEval).
  // For `end === 'end'`: Q(s) for s in [0, h] has Q(0)=P, Q'(0)=D1, Q''(0)=D2.
  //   Q_0 = P
  //   Q_1 = P + (h / p) * D1
  //   Q_2 = 2*Q_1 - Q_0 + (h^2 / (p*(p-1))) * D2   (when continuity==='G2' && p>=2, else linear)
  //   Q_k (k >= 3) = linear continuation matching constant/smooth velocity: Q_k = Q_0 + (k/p)*h*D1 + ...
  // Better: exact Taylor polynomial of degree min(2,p) re-expressed in Bernstein basis of degree p
  // on [0, h] guarantees exact Q(0)=P, Q'(0)=D1, Q''(0)=D2 AND smooth quadratic/linear motion!
  const dirSign = end === 'end' ? 1 : -1;
  const d1 = scale3(ev.d1, dirSign);
  const d2: Vec3 = continuity === 'G2' && p >= 2 ? ev.d2 : [0, 0, 0];

  // Convert Taylor poly P + d1*s + 0.5*d2*s^2 (s in [0, h]) exactly to degree-p Bernstein control points:
  // s^0 -> 1, s^1 -> h * (k / p), s^2 -> h^2 * (k*(k-1)) / (p*(p-1))!
  const extPoles: Vec3[] = [];
  for (let k = 0; k <= p; k++) {
    const c1 = (h * k) / p;
    const c2 = p >= 2 ? (0.5 * h * h * k * (k - 1)) / (p * (p - 1)) : 0;
    extPoles.push([
      ev.point[0] + c1 * d1[0] + c2 * d2[0],
      ev.point[1] + c1 * d1[1] + c2 * d2[1],
      ev.point[2] + c1 * d1[2] + c2 * d2[2],
    ]);
  }

  // Merge original curve with appended Bezier segment at a C^0 knot of multiplicity `p`
  // (geometrically C^2 / G^2 across the seam because derivatives match identically!).
  const origWeights = spec.weights !== undefined ? [...spec.weights] : undefined;
  const newKnots = [...spec.knots];
  const newMults = [...spec.multiplicities];

  let mergedPoles: Vec3[];
  let mergedWeights: number[] | undefined;

  if (end === 'end') {
    const endW = origWeights !== undefined ? origWeights[origWeights.length - 1]! : 1.0;
    mergedPoles = [...spec.poles, ...extPoles.slice(1)];
    if (origWeights !== undefined) {
      mergedWeights = [...origWeights, ...Array.from({ length: p }, () => endW)];
    }
    newMults[newMults.length - 1] = p;
    newKnots.push(uEnd + h);
    newMults.push(p + 1);
  } else {
    // Reverse extPoles so it runs from newStart (uStart - h) into uStart.
    const revExt = [...extPoles].reverse();
    const startW = origWeights !== undefined ? origWeights[0]! : 1.0;
    mergedPoles = [...revExt.slice(0, p), ...spec.poles];
    if (origWeights !== undefined) {
      mergedWeights = [...Array.from({ length: p }, () => startW), ...origWeights];
    }
    newMults[0] = p;
    newKnots.unshift(uStart - h);
    newMults.unshift(p + 1);
  }

  void flat;
  return {
    degree: p,
    poles: mergedPoles,
    ...(mergedWeights !== undefined ? { weights: mergedWeights } : {}),
    knots: newKnots,
    multiplicities: newMults,
    periodic: false,
  };
}

/**
 * Extend a 3D NURBS surface along `'uMin' | 'uMax' | 'vMin' | 'vMax'` by `distanceMm`, preserving
 * exact boundary `G1` or `G2` continuity across the original boundary seam by appending an exact
 * Hermite/Taylor-Bernstein span along every iso-curve row or column.
 */
export function extendNurbsSurfaceBoundary(
  spec: NurbsSurfaceSpec,
  boundary: 'uMin' | 'uMax' | 'vMin' | 'vMax',
  distanceMm: number,
  continuity: 'G1' | 'G2' = 'G2',
): NurbsSurfaceSpec {
  validateNurbsSurfaceSpec(spec);
  if (!Number.isFinite(distanceMm) || distanceMm <= 0) {
    throw new SurfacingError(
      'EXTEND_ERROR',
      `Surface extension distanceMm must be positive finite, received ${String(distanceMm)}`,
    );
  }

  const nbU = spec.poles.length;
  const nbV = spec.poles[0]!.length;

  // Compute uniform parameter span `h` from mean boundary tangent speed so all iso-curves share
  // the exact same knot extension value!
  if (boundary === 'uMin' || boundary === 'uMax') {
    const end = boundary === 'uMin' ? 'start' : 'end';
    const uBound = boundary === 'uMin' ? spec.knotsU[0]! : spec.knotsU[spec.knotsU.length - 1]!;
    let speedSum = 0;
    const cols: NurbsCurveSpec[] = [];
    for (let j = 0; j < nbV; j++) {
      const colPoles: Vec3[] = [];
      const colWeights: number[] | undefined = spec.weights !== undefined ? [] : undefined;
      for (let i = 0; i < nbU; i++) {
        colPoles.push(spec.poles[i]![j]!);
        if (colWeights !== undefined) colWeights.push(spec.weights![i]![j]!);
      }
      const c: NurbsCurveSpec = {
        degree: spec.degreeU,
        poles: colPoles,
        ...(colWeights !== undefined ? { weights: colWeights } : {}),
        knots: spec.knotsU,
        multiplicities: spec.multiplicitiesU,
        periodic: false,
      };
      cols.push(c);
      speedSum += norm3(evaluateNurbsCurve(c, uBound).d1);
    }
    const meanSpeed = speedSum / nbV;
    if (meanSpeed <= EPS) {
      throw new SurfacingError('EXTEND_ERROR', 'Cannot extend surface from degenerate boundary');
    }
    const h = distanceMm / meanSpeed;
    const p = spec.degreeU;
    const dirSign = end === 'end' ? 1 : -1;

    const extendedCols: { poles: Vec3[]; weights?: number[] }[] = cols.map((c) => {
      const ev = evaluateNurbsCurve(c, uBound);
      const d1 = scale3(ev.d1, dirSign);
      const d2: Vec3 = continuity === 'G2' && p >= 2 ? ev.d2 : [0, 0, 0];
      const extPoles: Vec3[] = [];
      for (let k = 0; k <= p; k++) {
        const c1 = (h * k) / p;
        const c2 = p >= 2 ? (0.5 * h * h * k * (k - 1)) / (p * (p - 1)) : 0;
        extPoles.push([
          ev.point[0] + c1 * d1[0] + c2 * d2[0],
          ev.point[1] + c1 * d1[1] + c2 * d2[1],
          ev.point[2] + c1 * d1[2] + c2 * d2[2],
        ]);
      }
      if (end === 'end') {
        const endW = c.weights !== undefined ? c.weights[c.weights.length - 1]! : 1;
        return {
          poles: [...c.poles, ...extPoles.slice(1)],
          ...(c.weights !== undefined
            ? { weights: [...c.weights, ...Array.from({ length: p }, () => endW)] }
            : {}),
        };
      }
      const rev = [...extPoles].reverse();
      const startW = c.weights !== undefined ? c.weights[0]! : 1;
      return {
        poles: [...rev.slice(0, p), ...c.poles],
        ...(c.weights !== undefined
          ? { weights: [...Array.from({ length: p }, () => startW), ...c.weights] }
          : {}),
      };
    });

    const newKnotsU = [...spec.knotsU];
    const newMultsU = [...spec.multiplicitiesU];
    if (end === 'end') {
      newMultsU[newMultsU.length - 1] = p;
      newKnotsU.push(uBound + h);
      newMultsU.push(p + 1);
    } else {
      newMultsU[0] = p;
      newKnotsU.unshift(uBound - h);
      newMultsU.unshift(p + 1);
    }

    const newNbU = extendedCols[0]!.poles.length;
    const poles: Vec3[][] = Array.from({ length: newNbU }, (_, i) =>
      Array.from({ length: nbV }, (_, j) => extendedCols[j]!.poles[i]!),
    );
    const weights =
      spec.weights !== undefined
        ? Array.from({ length: newNbU }, (_, i) =>
            Array.from({ length: nbV }, (_, j) => extendedCols[j]!.weights![i]!),
          )
        : undefined;

    return {
      ...spec,
      poles,
      ...(weights !== undefined ? { weights } : {}),
      knotsU: newKnotsU,
      multiplicitiesU: newMultsU,
      periodicU: false,
    };
  }

  // boundary === 'vMin' | 'vMax'
  const end = boundary === 'vMin' ? 'start' : 'end';
  const vBound = boundary === 'vMin' ? spec.knotsV[0]! : spec.knotsV[spec.knotsV.length - 1]!;
  let speedSum = 0;
  const rows: NurbsCurveSpec[] = [];
  for (let i = 0; i < nbU; i++) {
    const c: NurbsCurveSpec = {
      degree: spec.degreeV,
      poles: spec.poles[i]!,
      ...(spec.weights !== undefined ? { weights: spec.weights[i]! } : {}),
      knots: spec.knotsV,
      multiplicities: spec.multiplicitiesV,
      periodic: false,
    };
    rows.push(c);
    speedSum += norm3(evaluateNurbsCurve(c, vBound).d1);
  }
  const meanSpeed = speedSum / nbU;
  if (meanSpeed <= EPS) {
    throw new SurfacingError('EXTEND_ERROR', 'Cannot extend surface from degenerate boundary');
  }
  const h = distanceMm / meanSpeed;
  const q = spec.degreeV;
  const dirSign = end === 'end' ? 1 : -1;

  const extendedRows = rows.map((c) => {
    const ev = evaluateNurbsCurve(c, vBound);
    const d1 = scale3(ev.d1, dirSign);
    const d2: Vec3 = continuity === 'G2' && q >= 2 ? ev.d2 : [0, 0, 0];
    const extPoles: Vec3[] = [];
    for (let k = 0; k <= q; k++) {
      const c1 = (h * k) / q;
      const c2 = q >= 2 ? (0.5 * h * h * k * (k - 1)) / (q * (q - 1)) : 0;
      extPoles.push([
        ev.point[0] + c1 * d1[0] + c2 * d2[0],
        ev.point[1] + c1 * d1[1] + c2 * d2[1],
        ev.point[2] + c1 * d1[2] + c2 * d2[2],
      ]);
    }
    if (end === 'end') {
      const endW = c.weights !== undefined ? c.weights[c.weights.length - 1]! : 1;
      return {
        poles: [...c.poles, ...extPoles.slice(1)],
        ...(c.weights !== undefined
          ? { weights: [...c.weights, ...Array.from({ length: q }, () => endW)] }
          : {}),
      };
    }
    const rev = [...extPoles].reverse();
    const startW = c.weights !== undefined ? c.weights[0]! : 1;
    return {
      poles: [...rev.slice(0, q), ...c.poles],
      ...(c.weights !== undefined
        ? { weights: [...Array.from({ length: q }, () => startW), ...c.weights] }
        : {}),
    };
  });

  const newKnotsV = [...spec.knotsV];
  const newMultsV = [...spec.multiplicitiesV];
  if (end === 'end') {
    newMultsV[newMultsV.length - 1] = q;
    newKnotsV.push(vBound + h);
    newMultsV.push(q + 1);
  } else {
    newMultsV[0] = q;
    newKnotsV.unshift(vBound - h);
    newMultsV.unshift(q + 1);
  }

  return {
    ...spec,
    poles: extendedRows.map((r) => r.poles),
    ...(spec.weights !== undefined ? { weights: extendedRows.map((r) => r.weights!) } : {}),
    knotsV: newKnotsV,
    multiplicitiesV: newMultsV,
    periodicV: false,
  };
}
