import type { BRepKernel, NurbsSurfaceSpec, ShapeId, Vec3 } from '../port/brep-kernel.js';
import type { PrecisionProfile } from '../precision/precision-profile.js';
import {
  computeDirectionalNormalCurvature,
  evaluateNurbsSurfaceWithKnots,
  SurfacingError,
  validateNurbsSurfaceSpec,
} from './nurbs-eval.js';
import type { SurfaceBoundarySide } from './surface-builders.js';

export type AchievedContinuityLevel = 'none' | 'G0' | 'G1' | 'G2';

export interface PatchContinuitySample {
  readonly index: number;
  readonly t: number;
  readonly pointA: Vec3;
  readonly pointB: Vec3;
  readonly normalA: Vec3;
  readonly normalB: Vec3;
  readonly curvatureA: number;
  readonly curvatureB: number;
  readonly g0GapMm: number;
  readonly g1AngleDeg: number;
  readonly g2RelJumpPct: number;
}

export interface PatchContinuityReport {
  readonly sampleCount: number;
  readonly g0ToleranceMm: number;
  readonly g1ToleranceDeg: number;
  readonly g2TolerancePct: number;
  readonly maxG0Mm: number;
  readonly maxG1Deg: number;
  readonly maxG2Pct: number;
  readonly meanG0Mm: number;
  readonly meanG1Deg: number;
  readonly meanG2Pct: number;
  readonly g0Pass: boolean;
  readonly g1Pass: boolean;
  readonly g2Pass: boolean;
  readonly achievedLevel: AchievedContinuityLevel;
  readonly worstG0Sample: PatchContinuitySample;
  readonly worstG1Sample: PatchContinuitySample;
  readonly worstG2Sample: PatchContinuitySample;
  readonly samples: readonly PatchContinuitySample[];
}

export interface CheckPatchContinuityOptions {
  /** Precision profile governing `G0` tolerance (`profile.brepToleranceMm`). */
  readonly profile?: PrecisionProfile | undefined;
  /** Override `G0` position tolerance in mm (defaults to `profile.brepToleranceMm ?? 1e-3`). */
  readonly g0ToleranceMm?: number | undefined;
  /** Override `G1` normal angle tolerance in degrees (ADR 011 `U-01` default: `0.05 deg`). */
  readonly g1ToleranceDeg?: number | undefined;
  /** Override `G2` relative normal-curvature jump tolerance in percent (ADR 011 `U-01` default: `1.0%`). */
  readonly g2TolerancePct?: number | undefined;
  /** Number of deterministic interior+endpoint samples along the shared seam (default: `25`). */
  readonly sampleCount?: number | undefined;
  /** Optional explicit seam sample points in 3D (auto-detected from shared edges if omitted). */
  readonly seamPoints?: readonly Vec3[] | undefined;
  /** Optional explicit edge index on shape A when auto-sampling the seam. */
  readonly edgeIndexA?: number | undefined;
  /** Optional face index on shape A / B (defaults to `0`). */
  readonly faceIndexA?: number | undefined;
  readonly faceIndexB?: number | undefined;
  /** Curvature zero floor (`mm^-1`) below which both patches are treated as locally flat (`0%` jump). */
  readonly curvatureEpsilon?: number | undefined;
  /** Require normals to point in the same hemisphere (default `false`: compares unsigned tangent planes). */
  readonly requireAlignedNormals?: boolean | undefined;
}

const RAD_TO_DEG = 180 / Math.PI;
const EPS = 1e-12;

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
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
  const l = norm3(v);
  return l > EPS ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 0];
}

function computeG1AngleDeg(
  nA: Vec3,
  nB: Vec3,
  requireAligned: boolean,
): { readonly angleDeg: number; readonly signB: number } {
  const d = dot3(nA, nB);
  const signB = !requireAligned && d < 0 ? -1 : 1;
  const alignedB: Vec3 = signB < 0 ? [-nB[0], -nB[1], -nB[2]] : nB;
  const crossNorm = norm3(cross3(nA, alignedB));
  const alignedDot = dot3(nA, alignedB);
  return { angleDeg: Math.atan2(crossNorm, alignedDot) * RAD_TO_DEG, signB };
}

function computeG2RelJumpPct(kA: number, kB: number, epsCurv: number): number {
  const denom = Math.max(Math.abs(kA), Math.abs(kB));
  if (denom <= epsCurv) {
    return 0;
  }
  return (100 * Math.abs(kA - kB)) / Math.max(denom, epsCurv);
}

function summarizeReport(
  samples: readonly PatchContinuitySample[],
  g0ToleranceMm: number,
  g1ToleranceDeg: number,
  g2TolerancePct: number,
): PatchContinuityReport {
  if (samples.length === 0) {
    throw new SurfacingError('CONTINUITY_ERROR', 'No valid seam samples available for continuity check');
  }
  let worstG0 = samples[0]!;
  let worstG1 = samples[0]!;
  let worstG2 = samples[0]!;
  let sumG0 = 0;
  let sumG1 = 0;
  let sumG2 = 0;

  for (const s of samples) {
    sumG0 += s.g0GapMm;
    sumG1 += s.g1AngleDeg;
    sumG2 += s.g2RelJumpPct;
    if (s.g0GapMm > worstG0.g0GapMm) worstG0 = s;
    if (s.g1AngleDeg > worstG1.g1AngleDeg) worstG1 = s;
    if (s.g2RelJumpPct > worstG2.g2RelJumpPct) worstG2 = s;
  }

  const n = samples.length;
  const maxG0Mm = worstG0.g0GapMm;
  const maxG1Deg = worstG1.g1AngleDeg;
  const maxG2Pct = worstG2.g2RelJumpPct;
  const g0Pass = maxG0Mm <= g0ToleranceMm;
  const g1Pass = g0Pass && maxG1Deg <= g1ToleranceDeg;
  const g2Pass = g1Pass && maxG2Pct <= g2TolerancePct;

  const achievedLevel: AchievedContinuityLevel = g2Pass
    ? 'G2'
    : g1Pass
      ? 'G1'
      : g0Pass
        ? 'G0'
        : 'none';

  return {
    sampleCount: n,
    g0ToleranceMm,
    g1ToleranceDeg,
    g2TolerancePct,
    maxG0Mm,
    maxG1Deg,
    maxG2Pct,
    meanG0Mm: sumG0 / n,
    meanG1Deg: sumG1 / n,
    meanG2Pct: sumG2 / n,
    g0Pass,
    g1Pass,
    g2Pass,
    achievedLevel,
    worstG0Sample: worstG0,
    worstG1Sample: worstG1,
    worstG2Sample: worstG2,
    samples,
  };
}

function boundaryUVAtParam(
  side: SurfaceBoundarySide,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
  t: number,
): readonly [number, number] {
  switch (side) {
    case 'uMin':
      return [uMin, vMin + t * (vMax - vMin)];
    case 'uMax':
      return [uMax, vMin + t * (vMax - vMin)];
    case 'vMin':
      return [uMin + t * (uMax - uMin), vMin];
    case 'vMax':
      return [uMin + t * (uMax - uMin), vMax];
  }
}

/**
 * Pure-TS `U-01` patch continuity checker comparing two NURBS surfaces directly along their
 * specified boundary sides (`G0` position gap, `G1` normal angle in degrees, and `G2` relative
 * cross-seam normal-curvature jump in percent).
 */
export function checkNurbsPatchContinuity(
  surfaceA: NurbsSurfaceSpec,
  boundaryA: SurfaceBoundarySide,
  surfaceB: NurbsSurfaceSpec,
  boundaryB: SurfaceBoundarySide,
  options?: Pick<
    CheckPatchContinuityOptions,
    | 'profile'
    | 'g0ToleranceMm'
    | 'g1ToleranceDeg'
    | 'g2TolerancePct'
    | 'sampleCount'
    | 'curvatureEpsilon'
    | 'requireAlignedNormals'
  > & { readonly reverseBoundaryB?: boolean | undefined },
): PatchContinuityReport {
  const { flatU: flatUA, flatV: flatVA } = validateNurbsSurfaceSpec(surfaceA);
  const { flatU: flatUB, flatV: flatVB } = validateNurbsSurfaceSpec(surfaceB);

  const g0Tol = options?.g0ToleranceMm ?? options?.profile?.brepToleranceMm ?? 1e-3;
  const g1Tol = options?.g1ToleranceDeg ?? 0.05;
  const g2Tol = options?.g2TolerancePct ?? 1.0;
  const sampleCount = Math.max(3, options?.sampleCount ?? 25);
  const epsCurv = options?.curvatureEpsilon ?? 1e-6;
  const requireAligned = options?.requireAlignedNormals === true;
  const revB = options?.reverseBoundaryB === true;

  const uMinA = flatUA[surfaceA.degreeU]!;
  const uMaxA = flatUA[surfaceA.poles.length]!;
  const vMinA = flatVA[surfaceA.degreeV]!;
  const vMaxA = flatVA[surfaceA.poles[0]!.length]!;

  const uMinB = flatUB[surfaceB.degreeU]!;
  const uMaxB = flatUB[surfaceB.poles.length]!;
  const vMinB = flatVB[surfaceB.degreeV]!;
  const vMaxB = flatVB[surfaceB.poles[0]!.length]!;

  const samples: PatchContinuitySample[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const t = i / (sampleCount - 1);
    const tB = revB ? 1 - t : t;
    const [uA, vA] = boundaryUVAtParam(boundaryA, uMinA, uMaxA, vMinA, vMaxA, t);
    const [uB, vB] = boundaryUVAtParam(boundaryB, uMinB, uMaxB, vMinB, vMaxB, tB);

    const evA = evaluateNurbsSurfaceWithKnots(surfaceA, flatUA, flatVA, uA, vA);
    const evB = evaluateNurbsSurfaceWithKnots(surfaceB, flatUB, flatVB, uB, vB);

    const g0GapMm = norm3(sub3(evA.point, evB.point));
    const { angleDeg: g1AngleDeg, signB } = computeG1AngleDeg(evA.normal, evB.normal, requireAligned);

    // Cross-seam direction orthogonal to seam tangent inside tangent plane.
    const seamTanA =
      boundaryA === 'uMin' || boundaryA === 'uMax' ? normalize3(evA.dv) : normalize3(evA.du);
    const crossDir = normalize3(cross3(evA.normal, seamTanA));

    const kA = computeDirectionalNormalCurvature(evA, crossDir);
    const kB = signB * computeDirectionalNormalCurvature(evB, crossDir);
    const g2RelJumpPct = computeG2RelJumpPct(kA, kB, epsCurv);

    samples.push({
      index: i,
      t,
      pointA: evA.point,
      pointB: evB.point,
      normalA: evA.normal,
      normalB: signB < 0 ? [-evB.normal[0], -evB.normal[1], -evB.normal[2]] : evB.normal,
      curvatureA: kA,
      curvatureB: kB,
      g0GapMm,
      g1AngleDeg,
      g2RelJumpPct,
    });
  }

  return summarizeReport(samples, g0Tol, g1Tol, g2Tol);
}

/**
 * Evaluate directional normal curvature on any B-Rep face `(shapeId, faceIndex)` at `(u, v)` along
 * `crossDir`, using exact NURBS `D1/D2` fundamental forms whenever available and exact analytic or
 * repaired `getFaceSurfaceCurvature` fallback otherwise.
 */
function evaluateFaceDirectionalCurvature(
  kernel: BRepKernel,
  shapeId: ShapeId,
  faceIndex: number,
  u: number,
  v: number,
  crossDir: Vec3,
  nurbsCache: {
    readonly nurbs: NurbsSurfaceSpec | null;
    readonly flatU: readonly number[] | null;
    readonly flatV: readonly number[] | null;
    readonly normalFlipSign: number;
  },
): { readonly point: Vec3; readonly normal: Vec3; readonly curvature: number } {
  const point = kernel.getFacePointOnSurface(shapeId, u, v, faceIndex);
  const normal = kernel.getFaceSurfaceNormal(shapeId, u, v, faceIndex);

  if (nurbsCache.nurbs !== null && nurbsCache.flatU !== null && nurbsCache.flatV !== null) {
    const ev = evaluateNurbsSurfaceWithKnots(
      nurbsCache.nurbs,
      nurbsCache.flatU,
      nurbsCache.flatV,
      u,
      v,
    );
    const sign = dot3(ev.normal, normal) < 0 ? -1 : 1;
    const k = sign * computeDirectionalNormalCurvature(ev, crossDir);
    return { point, normal, curvature: k };
  }

  // Fallback for analytic/non-NURBS faces: evaluate principal curvatures + cross-section finite diff
  // of normal along crossDir for exact directional normal curvature.
  const curv = kernel.getFaceSurfaceCurvature(shapeId, u, v, faceIndex);
  if (Math.abs(curv.maxCurvature - curv.minCurvature) <= 1e-9) {
    return { point, normal, curvature: curv.meanCurvature };
  }
  // Estimate directional normal curvature κ_n(d) = -dN/ds · d via small tangent step projected onto face.
  const epsStep = 1e-4;
  const pStep: Vec3 = [
    point[0] + epsStep * crossDir[0],
    point[1] + epsStep * crossDir[1],
    point[2] + epsStep * crossDir[2],
  ];
  const [u2, v2] = kernel.getFaceUvFromPoint(shapeId, pStep, faceIndex);
  const p2 = kernel.getFacePointOnSurface(shapeId, u2, v2, faceIndex);
  const n2 = kernel.getFaceSurfaceNormal(shapeId, u2, v2, faceIndex);
  const dp = sub3(p2, point);
  const ds = norm3(dp);
  if (ds > 1e-9) {
    const dirActual = [dp[0] / ds, dp[1] / ds, dp[2] / ds] as Vec3;
    const dn = sub3(n2, normal);
    // Weingarten sign convention consistent with L = Suu·N = -Nu·Su => κ_n(d) = - (dN/ds)·d
    const kDir = -dot3(dn, dirActual) / ds;
    // Clamp into [minCurvature, maxCurvature] with tiny tolerance for numeric stability.
    const lo = curv.minCurvature - 1e-4;
    const hi = curv.maxCurvature + 1e-4;
    if (kDir >= lo && kDir <= hi) {
      return { point, normal, curvature: kDir };
    }
  }
  return { point, normal, curvature: curv.meanCurvature };
}

/**
 * `U-01` B-Rep patch continuity checker: evaluates `G0` position gap (`<= brepToleranceMm`),
 * `G1` normal angle deviation (`<= 0.05 deg`), and `G2` relative normal-curvature jump (`<= 1%`)
 * across deterministic samples along the shared seam of two adjacent B-Rep faces.
 */
export function checkPatchContinuity(
  kernel: BRepKernel,
  faceAId: ShapeId,
  faceBId: ShapeId,
  options?: CheckPatchContinuityOptions,
): PatchContinuityReport {
  const g0Tol = options?.g0ToleranceMm ?? options?.profile?.brepToleranceMm ?? 1e-3;
  const g1Tol = options?.g1ToleranceDeg ?? 0.05;
  const g2Tol = options?.g2TolerancePct ?? 1.0;
  const sampleCount = Math.max(3, options?.sampleCount ?? 25);
  const epsCurv = options?.curvatureEpsilon ?? 1e-6;
  const requireAligned = options?.requireAlignedNormals === true;
  const faceIndexA = options?.faceIndexA ?? 0;
  const faceIndexB = options?.faceIndexB ?? 0;

  if (!Number.isFinite(g0Tol) || g0Tol <= 0) {
    throw new SurfacingError('CONTINUITY_ERROR', `g0ToleranceMm must be positive finite`);
  }
  if (!Number.isFinite(g1Tol) || g1Tol <= 0) {
    throw new SurfacingError('CONTINUITY_ERROR', `g1ToleranceDeg must be positive finite`);
  }
  if (!Number.isFinite(g2Tol) || g2Tol <= 0) {
    throw new SurfacingError('CONTINUITY_ERROR', `g2TolerancePct must be positive finite`);
  }

  // Prepare NURBS caches for exact analytical D1/D2 curvature when faces are B-splines.
  const buildCache = (shapeId: ShapeId, faceIndex: number) => {
    const geom = kernel.getFaceSurfaceData(shapeId, faceIndex);
    const nurbs =
      geom.kind === 'bspline'
        ? geom.nurbs
        : geom.kind === 'other' && geom.nurbs !== undefined
          ? geom.nurbs
          : null;
    if (nurbs !== null) {
      const { flatU, flatV } = validateNurbsSurfaceSpec(nurbs);
      return { nurbs, flatU, flatV, normalFlipSign: 1 };
    }
    return { nurbs: null, flatU: null, flatV: null, normalFlipSign: 1 };
  };
  const cacheA = buildCache(faceAId, faceIndexA);
  const cacheB = buildCache(faceBId, faceIndexB);

  // Determine ordered seam sample points + tangents.
  let seamSamples: { readonly point: Vec3; readonly tangent: Vec3; readonly t: number }[];
  if (options?.seamPoints !== undefined && options.seamPoints.length >= 2) {
    const pts = options.seamPoints;
    seamSamples = pts.map((pt, i) => {
      const prev = pts[Math.max(0, i - 1)]!;
      const next = pts[Math.min(pts.length - 1, i + 1)]!;
      return {
        point: pt,
        tangent: normalize3(sub3(next, prev)),
        t: i / (pts.length - 1),
      };
    });
  } else {
    // Auto-select edge on face A whose midpoint lies closest to face B.
    const edgesA = kernel.getEdgeDescriptors(faceAId);
    if (edgesA.length === 0) {
      throw new SurfacingError('CONTINUITY_ERROR', 'Face A has no boundary edges for seam detection');
    }
    let chosenEdgeIndex = options?.edgeIndexA;
    if (chosenEdgeIndex === undefined) {
      let bestDist = Number.POSITIVE_INFINITY;
      let bestIdx = 0;
      for (const edge of edgesA) {
        if (edge.length <= 1e-9) continue;
        const projB = kernel.projectPointOnFace(faceBId, edge.midPoint, faceIndexB);
        const d = norm3(sub3(projB, edge.midPoint));
        if (d < bestDist) {
          bestDist = d;
          bestIdx = edge.edgeIndex;
        }
      }
      chosenEdgeIndex = bestIdx;
    }

    seamSamples = [];
    for (let i = 0; i < sampleCount; i++) {
      const t = i / (sampleCount - 1);
      const { point, tangent } = kernel.evaluateEdgePointAndTangent(faceAId, chosenEdgeIndex, t);
      seamSamples.push({ point, tangent, t });
    }
  }

  const samples: PatchContinuitySample[] = [];
  for (let i = 0; i < seamSamples.length; i++) {
    const s = seamSamples[i]!;
    const [uA, vA] = kernel.getFaceUvFromPoint(faceAId, s.point, faceIndexA);
    const [uB, vB] = kernel.getFaceUvFromPoint(faceBId, s.point, faceIndexB);

    const nA0 = kernel.getFaceSurfaceNormal(faceAId, uA, vA, faceIndexA);
    const crossDir = normalize3(cross3(nA0, s.tangent));

    const evalA = evaluateFaceDirectionalCurvature(
      kernel,
      faceAId,
      faceIndexA,
      uA,
      vA,
      crossDir,
      cacheA,
    );
    const evalB = evaluateFaceDirectionalCurvature(
      kernel,
      faceBId,
      faceIndexB,
      uB,
      vB,
      crossDir,
      cacheB,
    );

    const g0GapMm = norm3(sub3(evalA.point, evalB.point));
    const { angleDeg: g1AngleDeg, signB } = computeG1AngleDeg(
      evalA.normal,
      evalB.normal,
      requireAligned,
    );
    const kA = evalA.curvature;
    const kB = signB * evalB.curvature;
    const g2RelJumpPct = computeG2RelJumpPct(kA, kB, epsCurv);

    samples.push({
      index: i,
      t: s.t,
      pointA: evalA.point,
      pointB: evalB.point,
      normalA: evalA.normal,
      normalB:
        signB < 0 ? [-evalB.normal[0], -evalB.normal[1], -evalB.normal[2]] : evalB.normal,
      curvatureA: kA,
      curvatureB: kB,
      g0GapMm,
      g1AngleDeg,
      g2RelJumpPct,
    });
  }

  return summarizeReport(samples, g0Tol, g1Tol, g2Tol);
}
