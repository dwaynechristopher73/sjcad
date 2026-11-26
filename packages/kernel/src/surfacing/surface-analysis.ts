import type {
  BRepKernel,
  ExactSurfaceGeometry,
  NurbsCurveSpec,
  NurbsSurfaceSpec,
  ShapeId,
  TessellatedMesh,
  TessellationOptions,
  Vec3,
} from '../port/brep-kernel.js';
import type { SketchPointEntity, SketchPointId, Vec2 } from '../sketch/sketch-schema.js';
import {
  evaluateSketchSpline2D,
  type SketchSplineEntity,
} from '../sketch/sketch-spline.js';
import {
  evaluateNurbsCurve,
  evaluateNurbsSurfaceWithKnots,
  projectPointToNurbsSurfaceUV,
  SurfacingError,
  validateNurbsCurveSpec,
  validateNurbsSurfaceSpec,
} from './nurbs-eval.js';

const EPS = 1e-12;
const RAD_TO_DEG = 180 / Math.PI;

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function norm3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function normalize3(label: string, v: Vec3): Vec3 {
  if (!Number.isFinite(v[0]) || !Number.isFinite(v[1]) || !Number.isFinite(v[2])) {
    throw new SurfacingError('INVALID_PARAMETER', `${label} must contain finite coordinates`);
  }
  const l = norm3(v);
  if (l <= EPS) {
    throw new SurfacingError('INVALID_PARAMETER', `${label} must be a non-zero vector`);
  }
  return [v[0] / l, v[1] / l, v[2] / l];
}

function normalize3Safe(v: Vec3): Vec3 {
  const l = norm3(v);
  return l > EPS ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 1];
}

// ---------------------------------------------------------------------------
// Tool 1 of 5 (`U-02`): Zebra Reflection Stripe Analysis
// ---------------------------------------------------------------------------

export interface ZebraAnalysisOptions {
  /** Unit viewing direction from surface toward viewer (default `[0, 0, 1]`). */
  readonly viewDirection?: Vec3 | undefined;
  /** Stripe orientation axis in world space (default `[0, 1, 0]`). */
  readonly stripeAxis?: Vec3 | undefined;
  /** Number of light/dark stripe cycles across the reflection hemisphere (default `12`). */
  readonly stripeCount?: number | undefined;
  readonly tessellation?: TessellationOptions | undefined;
}

export interface ZebraAnalysisResult {
  readonly sampleCount: number;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** Smooth reflection stripe scalar intensity in `[0, 1]` per vertex. */
  readonly stripeValues: Float32Array;
  /** Binary stripe band indicator (`0` = dark, `1` = light) per vertex. */
  readonly stripeBands: Uint8Array;
  readonly viewDirection: Vec3;
  readonly stripeAxis: Vec3;
  readonly stripeCount: number;
}

/** Compute headless Zebra reflection stripe intensities directly over a `TessellatedMesh`. */
export function computeZebraAnalysisOnMesh(
  mesh: TessellatedMesh,
  options?: Omit<ZebraAnalysisOptions, 'tessellation'>,
): ZebraAnalysisResult {
  const viewDir = normalize3('viewDirection', options?.viewDirection ?? [0, 0, 1]);
  const stripeAxis = normalize3('stripeAxis', options?.stripeAxis ?? [0, 1, 0]);
  const stripeCount = options?.stripeCount ?? 12;
  if (!Number.isFinite(stripeCount) || stripeCount <= 0) {
    throw new SurfacingError(
      'INVALID_PARAMETER',
      `stripeCount must be positive finite, received ${String(stripeCount)}`,
    );
  }

  const n = mesh.vertexCount;
  const stripeValues = new Float32Array(n);
  const stripeBands = new Uint8Array(n);

  for (let i = 0; i < n; i++) {
    const nx = mesh.normals[i * 3]!;
    const ny = mesh.normals[i * 3 + 1]!;
    const nz = mesh.normals[i * 3 + 2]!;
    const unitN = normalize3Safe([nx, ny, nz]);

    // Reflected view ray R = 2(N·V)N - V
    const ndv = dot3(unitN, viewDir);
    const rx = 2 * ndv * unitN[0] - viewDir[0];
    const ry = 2 * ndv * unitN[1] - viewDir[1];
    const rz = 2 * ndv * unitN[2] - viewDir[2];
    const unitR = normalize3Safe([rx, ry, rz]);

    const proj = Math.max(-1, Math.min(1, dot3(unitR, stripeAxis)));
    const phi = Math.acos(proj) / Math.PI; // in [0, 1]
    const intensity = 0.5 + 0.5 * Math.cos(2 * Math.PI * stripeCount * phi);
    stripeValues[i] = intensity;
    stripeBands[i] = intensity >= 0.5 ? 1 : 0;
  }

  return {
    sampleCount: n,
    positions: new Float32Array(mesh.positions),
    normals: new Float32Array(mesh.normals),
    stripeValues,
    stripeBands,
    viewDirection: viewDir,
    stripeAxis,
    stripeCount,
  };
}

/** Compute headless Zebra reflection stripe field for a B-Rep shape via `kernel.tessellate`. */
export function computeZebraAnalysis(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options?: ZebraAnalysisOptions,
): ZebraAnalysisResult {
  const mesh = kernel.tessellate(shapeId, options?.tessellation);
  return computeZebraAnalysisOnMesh(mesh, options);
}

// ---------------------------------------------------------------------------
// Tool 2 of 5 (`U-02`): Gaussian / Mean / Principal Curvature Map
// ---------------------------------------------------------------------------

export interface CurvatureMapOptions {
  readonly uSamples?: number | undefined;
  readonly vSamples?: number | undefined;
  readonly faceIndex?: number | undefined;
  /** Exclude UV samples classified `'out'` of trimmed face bounds (default `true`). */
  readonly filterTrimmed?: boolean | undefined;
}

export interface CurvatureMapSample {
  readonly u: number;
  readonly v: number;
  readonly point: Vec3;
  readonly normal: Vec3;
  readonly gaussianCurvature: number;
  readonly meanCurvature: number;
  readonly minCurvature: number;
  readonly maxCurvature: number;
}

export interface CurvatureMapResult {
  readonly sampleCount: number;
  readonly samples: readonly CurvatureMapSample[];
  readonly minGaussian: number;
  readonly maxGaussian: number;
  readonly minMean: number;
  readonly maxMean: number;
  readonly minPrincipal: number;
  readonly maxPrincipal: number;
}

function summarizeCurvatureMap(samples: readonly CurvatureMapSample[]): CurvatureMapResult {
  if (samples.length === 0) {
    throw new SurfacingError('DEGENERATE_SURFACE', 'Curvature map produced zero valid surface samples');
  }
  let minGaussian = Number.POSITIVE_INFINITY;
  let maxGaussian = Number.NEGATIVE_INFINITY;
  let minMean = Number.POSITIVE_INFINITY;
  let maxMean = Number.NEGATIVE_INFINITY;
  let minPrincipal = Number.POSITIVE_INFINITY;
  let maxPrincipal = Number.NEGATIVE_INFINITY;

  for (const s of samples) {
    if (s.gaussianCurvature < minGaussian) minGaussian = s.gaussianCurvature;
    if (s.gaussianCurvature > maxGaussian) maxGaussian = s.gaussianCurvature;
    if (s.meanCurvature < minMean) minMean = s.meanCurvature;
    if (s.meanCurvature > maxMean) maxMean = s.meanCurvature;
    if (s.minCurvature < minPrincipal) minPrincipal = s.minCurvature;
    if (s.maxCurvature > maxPrincipal) maxPrincipal = s.maxCurvature;
  }

  return {
    sampleCount: samples.length,
    samples,
    minGaussian,
    maxGaussian,
    minMean,
    maxMean,
    minPrincipal,
    maxPrincipal,
  };
}

/** Pure-TS curvature map evaluated directly over a `NurbsSurfaceSpec` UV grid. */
export function computeNurbsCurvatureMap(
  spec: NurbsSurfaceSpec,
  options?: Pick<CurvatureMapOptions, 'uSamples' | 'vSamples'>,
): CurvatureMapResult {
  const { flatU, flatV } = validateNurbsSurfaceSpec(spec);
  const nu = Math.max(2, options?.uSamples ?? 11);
  const nv = Math.max(2, options?.vSamples ?? 11);
  const uMin = flatU[spec.degreeU]!;
  const uMax = flatU[spec.poles.length]!;
  const vMin = flatV[spec.degreeV]!;
  const vMax = flatV[spec.poles[0]!.length]!;

  const samples: CurvatureMapSample[] = [];
  for (let i = 0; i < nu; i++) {
    const u = uMin + ((uMax - uMin) * i) / (nu - 1);
    for (let j = 0; j < nv; j++) {
      const v = vMin + ((vMax - vMin) * j) / (nv - 1);
      const ev = evaluateNurbsSurfaceWithKnots(spec, flatU, flatV, u, v);
      samples.push({
        u,
        v,
        point: ev.point,
        normal: ev.normal,
        gaussianCurvature: ev.gaussianCurvature,
        meanCurvature: ev.meanCurvature,
        minCurvature: ev.minCurvature,
        maxCurvature: ev.maxCurvature,
      });
    }
  }
  return summarizeCurvatureMap(samples);
}

/**
 * Compute headless Gaussian (`K`), Mean (`H`), and principal (`kMin`, `kMax`) curvature map over a
 * B-Rep face (`shapeId`, `faceIndex`), using exact NURBS `D1/D2` evaluation for B-spline faces and
 * repaired `kernel.getFaceSurfaceCurvature` for analytic/general faces.
 */
export function computeCurvatureMap(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options?: CurvatureMapOptions,
): CurvatureMapResult {
  const faceIndex = options?.faceIndex ?? 0;
  const nu = Math.max(2, options?.uSamples ?? 11);
  const nv = Math.max(2, options?.vSamples ?? 11);
  const filterTrimmed = options?.filterTrimmed !== false;

  const bounds = kernel.getFaceUvBounds(shapeId, faceIndex);
  const geom: ExactSurfaceGeometry = kernel.getFaceSurfaceData(shapeId, faceIndex);
  const nurbs =
    geom.kind === 'bspline'
      ? geom.nurbs
      : geom.kind === 'other' && geom.nurbs !== undefined
        ? geom.nurbs
        : null;
  const knots = nurbs !== null ? validateNurbsSurfaceSpec(nurbs) : null;

  // Avoid singular sphere/cone poles at exact vMin/vMax endpoints by insetting slightly.
  const insetU = (bounds.uMax - bounds.uMin) * 1e-3;
  const insetV = (bounds.vMax - bounds.vMin) * 1e-3;
  const uStart = bounds.uMin + insetU;
  const uEnd = bounds.uMax - insetU;
  const vStart = bounds.vMin + insetV;
  const vEnd = bounds.vMax - insetV;

  const samples: CurvatureMapSample[] = [];
  for (let i = 0; i < nu; i++) {
    const u = nu === 1 ? 0.5 * (uStart + uEnd) : uStart + ((uEnd - uStart) * i) / (nu - 1);
    for (let j = 0; j < nv; j++) {
      const v = nv === 1 ? 0.5 * (vStart + vEnd) : vStart + ((vEnd - vStart) * j) / (nv - 1);
      if (filterTrimmed && kernel.classifyFacePoint(shapeId, u, v, faceIndex) === 'out') {
        continue;
      }
      const point = kernel.getFacePointOnSurface(shapeId, u, v, faceIndex);
      const normal = kernel.getFaceSurfaceNormal(shapeId, u, v, faceIndex);
      if (nurbs !== null && knots !== null) {
        const ev = evaluateNurbsSurfaceWithKnots(nurbs, knots.flatU, knots.flatV, u, v);
        const flip = dot3(ev.normal, normal) < 0 ? -1 : 1;
        const kMin = flip < 0 ? -ev.maxCurvature : ev.minCurvature;
        const kMax = flip < 0 ? -ev.minCurvature : ev.maxCurvature;
        const mean = flip * ev.meanCurvature;
        samples.push({
          u,
          v,
          point,
          normal,
          gaussianCurvature: ev.gaussianCurvature,
          meanCurvature: mean,
          minCurvature: kMin,
          maxCurvature: kMax,
        });
      } else {
        const curv = kernel.getFaceSurfaceCurvature(shapeId, u, v, faceIndex);
        samples.push({
          u,
          v,
          point,
          normal,
          gaussianCurvature: curv.gaussianCurvature,
          meanCurvature: curv.meanCurvature,
          minCurvature: curv.minCurvature,
          maxCurvature: curv.maxCurvature,
        });
      }
    }
  }

  return summarizeCurvatureMap(samples);
}

// ---------------------------------------------------------------------------
// Tool 3 of 5 (`U-02`): 3D Curve & 2D Sketch Spline Curvature Comb
// ---------------------------------------------------------------------------

export interface CurvatureCombOptions {
  readonly sampleCount?: number | undefined;
  /** Visual scale factor (`mm^2`) multiplying curvature (`mm^-1`) to produce comb needle length (`mm`). */
  readonly scale?: number | undefined;
}

export interface CurvatureCombSample3D {
  readonly parameter: number;
  readonly point: Vec3;
  readonly tangent: Vec3;
  readonly principalNormal: Vec3;
  readonly curvature: number;
  readonly combTip: Vec3;
}

export interface CurvatureCombResult3D {
  readonly sampleCount: number;
  readonly scale: number;
  readonly minCurvature: number;
  readonly maxCurvature: number;
  readonly samples: readonly CurvatureCombSample3D[];
}

export interface CurvatureCombSample2D {
  readonly t: number;
  readonly point: Vec2;
  readonly tangent: Vec2;
  readonly normal: Vec2;
  readonly signedCurvature: number;
  readonly combTip: Vec2;
}

export interface CurvatureCombResult2D {
  readonly sampleCount: number;
  readonly scale: number;
  readonly minSignedCurvature: number;
  readonly maxSignedCurvature: number;
  readonly maxAbsCurvature: number;
  readonly inflectionCount: number;
  readonly samples: readonly CurvatureCombSample2D[];
}

/** Compute ordered 3D curvature comb geometry over a `NurbsCurveSpec`. */
export function computeCurveCurvatureComb(
  curve: NurbsCurveSpec,
  options?: CurvatureCombOptions,
): CurvatureCombResult3D {
  const flat = validateNurbsCurveSpec(curve);
  const sampleCount = Math.max(2, options?.sampleCount ?? 33);
  const scale = options?.scale ?? 10.0;
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new SurfacingError('INVALID_PARAMETER', `Comb scale must be positive finite`);
  }

  const tMin = flat[curve.degree]!;
  const tMax = flat[curve.poles.length]!;
  const samples: CurvatureCombSample3D[] = [];
  let minCurvature = Number.POSITIVE_INFINITY;
  let maxCurvature = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < sampleCount; i++) {
    const t = tMin + ((tMax - tMin) * i) / (sampleCount - 1);
    const ev = evaluateNurbsCurve(curve, t);
    const tip: Vec3 = [
      ev.point[0] + scale * ev.curvature * ev.principalNormal[0],
      ev.point[1] + scale * ev.curvature * ev.principalNormal[1],
      ev.point[2] + scale * ev.curvature * ev.principalNormal[2],
    ];
    if (ev.curvature < minCurvature) minCurvature = ev.curvature;
    if (ev.curvature > maxCurvature) maxCurvature = ev.curvature;
    samples.push({
      parameter: t,
      point: ev.point,
      tangent: ev.tangent,
      principalNormal: ev.principalNormal,
      curvature: ev.curvature,
      combTip: tip,
    });
  }

  return {
    sampleCount,
    scale,
    minCurvature,
    maxCurvature,
    samples,
  };
}

/** Compute 3D curvature comb directly from a B-Rep edge via `kernel.getEdgeNurbsData`. */
export function computeEdgeCurvatureComb(
  kernel: BRepKernel,
  shapeId: ShapeId,
  edgeIndex = 0,
  options?: CurvatureCombOptions,
): CurvatureCombResult3D {
  const nurbsCurve = kernel.getEdgeNurbsData(shapeId, edgeIndex);
  return computeCurveCurvatureComb(nurbsCurve, options);
}

/** Compute ordered 2D signed curvature comb geometry over a `SketchSplineEntity`. */
export function computeSketchSplineCurvatureComb(
  spline: SketchSplineEntity,
  pointMap: ReadonlyMap<SketchPointId, SketchPointEntity | Vec2>,
  options?: CurvatureCombOptions,
): CurvatureCombResult2D {
  const sampleCount = Math.max(2, options?.sampleCount ?? 33);
  const scale = options?.scale ?? 10.0;
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new SurfacingError('INVALID_PARAMETER', `Comb scale must be positive finite`);
  }

  const samples: CurvatureCombSample2D[] = [];
  let minSigned = Number.POSITIVE_INFINITY;
  let maxSigned = Number.NEGATIVE_INFINITY;
  let maxAbs = 0;
  let inflectionCount = 0;
  let prevSign = 0;

  for (let i = 0; i < sampleCount; i++) {
    const t = i / (sampleCount - 1);
    const ev = evaluateSketchSpline2D(spline, pointMap, t);
    const k = ev.signedCurvature;
    const tip: Vec2 = [
      ev.point[0] + scale * k * ev.normal[0],
      ev.point[1] + scale * k * ev.normal[1],
    ];
    if (k < minSigned) minSigned = k;
    if (k > maxSigned) maxSigned = k;
    if (Math.abs(k) > maxAbs) maxAbs = Math.abs(k);
    const sign = Math.abs(k) > 1e-8 ? (k > 0 ? 1 : -1) : 0;
    if (sign !== 0) {
      if (prevSign !== 0 && sign !== prevSign) {
        inflectionCount += 1;
      }
      prevSign = sign;
    }
    samples.push({
      t,
      point: ev.point,
      tangent: ev.tangent,
      normal: ev.normal,
      signedCurvature: k,
      combTip: tip,
    });
  }

  return {
    sampleCount,
    scale,
    minSignedCurvature: minSigned,
    maxSignedCurvature: maxSigned,
    maxAbsCurvature: maxAbs,
    inflectionCount,
    samples,
  };
}

// ---------------------------------------------------------------------------
// Tool 4 of 5 (`U-02` + `OR-03`): Draft-Angle Inspection & Undercut Flagging
// ---------------------------------------------------------------------------

export type DraftClassification = 'positive' | 'neutral' | 'undercut';

export interface DraftAngleMapOptions {
  /** Demolding pull direction vector (normalized internally). */
  readonly pullDirection: Vec3;
  /** Minimum required positive draft angle in radians (`>= 0`, e.g. `2 deg = 2 * Math.PI / 180`). */
  readonly minDraftAngleRad: number;
  /** Angular tolerance band around zero/min-draft in radians (default `1e-4 rad`). */
  readonly neutralToleranceRad?: number | undefined;
  /** Optional subset of canonical 0-based face indices to inspect (default: all faces). */
  readonly faceIndices?: readonly number[] | undefined;
  /** UV grid samples per axis on each face (default `5`, yielding up to `25` samples/face). */
  readonly samplesPerAxis?: number | undefined;
}

export interface DraftSample {
  readonly sampleIndex: number;
  readonly faceIndex: number;
  readonly u: number;
  readonly v: number;
  readonly point: Vec3;
  readonly normal: Vec3;
  /** Signed draft angle `arcsin(n · pullDir)` in radians (`< 0` => undercut, `> 0` => positive draft). */
  readonly draftAngleRad: number;
  readonly draftAngleDeg: number;
  readonly classification: DraftClassification;
  readonly meetsMinDraft: boolean;
}

export interface DraftFaceSummary {
  readonly faceIndex: number;
  readonly sampleCount: number;
  readonly minDraftAngleRad: number;
  readonly maxDraftAngleRad: number;
  readonly classification: DraftClassification;
  readonly undercutSampleCount: number;
  readonly meetsMinDraft: boolean;
}

export interface DraftAngleMapResult {
  readonly pullDirection: Vec3;
  readonly minDraftAngleRad: number;
  readonly sampleCount: number;
  readonly positiveCount: number;
  readonly neutralCount: number;
  readonly undercutCount: number;
  readonly hasUndercut: boolean;
  readonly undercutSampleIndices: readonly number[];
  readonly undercutFaceIndices: readonly number[];
  readonly minDraftAngleObservedRad: number;
  readonly maxDraftAngleObservedRad: number;
  readonly worstUndercutAngleRad: number | null;
  readonly faceSummaries: readonly DraftFaceSummary[];
  readonly samples: readonly DraftSample[];
}

/**
 * Compute headless draft-angle inspection & undercut flagging (`U-02` + `OR-03` for `MG-4`/`HG-1`
 * cast patterns) against an explicit pull direction and minimum draft threshold.
 */
export function computeDraftAngleMap(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options: DraftAngleMapOptions,
): DraftAngleMapResult {
  const pullDir = normalize3('pullDirection', options.pullDirection);
  const minDraftRad = options.minDraftAngleRad;
  if (!Number.isFinite(minDraftRad) || minDraftRad < 0 || minDraftRad >= 0.5 * Math.PI) {
    throw new SurfacingError(
      'INVALID_PARAMETER',
      `minDraftAngleRad must lie in [0, pi/2), received ${String(minDraftRad)}`,
    );
  }
  const neutralTol = options.neutralToleranceRad ?? 1e-4;
  if (!Number.isFinite(neutralTol) || neutralTol < 0) {
    throw new SurfacingError('INVALID_PARAMETER', 'neutralToleranceRad must be non-negative finite');
  }
  const samplesPerAxis = Math.max(2, options.samplesPerAxis ?? 5);

  const descriptors = kernel.getFaceDescriptors(shapeId);
  const targetFaces =
    options.faceIndices !== undefined
      ? [...options.faceIndices]
      : descriptors.map((d) => d.faceIndex);
  if (targetFaces.length === 0) {
    throw new SurfacingError('DEGENERATE_SURFACE', 'Shape has no faces to inspect for draft angle');
  }

  const samples: DraftSample[] = [];
  const faceSummaries: DraftFaceSummary[] = [];
  const undercutSampleIndices: number[] = [];
  const undercutFaceIndices: number[] = [];

  let positiveCount = 0;
  let neutralCount = 0;
  let undercutCount = 0;
  let globalMin = Number.POSITIVE_INFINITY;
  let globalMax = Number.NEGATIVE_INFINITY;
  let worstUndercut: number | null = null;

  for (const faceIndex of targetFaces) {
    const bounds = kernel.getFaceUvBounds(shapeId, faceIndex);
    const insetU = (bounds.uMax - bounds.uMin) * 0.05;
    const insetV = (bounds.vMax - bounds.vMin) * 0.05;
    const u0 = bounds.uMin + insetU;
    const u1 = bounds.uMax - insetU;
    const v0 = bounds.vMin + insetV;
    const v1 = bounds.vMax - insetV;

    let faceMin = Number.POSITIVE_INFINITY;
    let faceMax = Number.NEGATIVE_INFINITY;
    let faceSamples = 0;
    let faceUndercuts = 0;
    let facePositives = 0;

    for (let i = 0; i < samplesPerAxis; i++) {
      const u = u0 + ((u1 - u0) * i) / (samplesPerAxis - 1);
      for (let j = 0; j < samplesPerAxis; j++) {
        const v = v0 + ((v1 - v0) * j) / (samplesPerAxis - 1);
        if (kernel.classifyFacePoint(shapeId, u, v, faceIndex) === 'out') {
          continue;
        }
        const point = kernel.getFacePointOnSurface(shapeId, u, v, faceIndex);
        const normal = kernel.getFaceSurfaceNormal(shapeId, u, v, faceIndex);
        const proj = Math.max(-1, Math.min(1, dot3(normal, pullDir)));
        const angleRad = Math.asin(proj);

        let classification: DraftClassification;
        if (angleRad < -neutralTol) {
          classification = 'undercut';
        } else if (
          minDraftRad > 0
            ? angleRad >= minDraftRad - neutralTol
            : angleRad > neutralTol
        ) {
          classification = 'positive';
        } else {
          classification = 'neutral';
        }

        const meetsMinDraft = angleRad >= minDraftRad - neutralTol;
        const sampleIndex = samples.length;
        samples.push({
          sampleIndex,
          faceIndex,
          u,
          v,
          point,
          normal,
          draftAngleRad: angleRad,
          draftAngleDeg: angleRad * RAD_TO_DEG,
          classification,
          meetsMinDraft,
        });

        faceSamples += 1;
        if (angleRad < faceMin) faceMin = angleRad;
        if (angleRad > faceMax) faceMax = angleRad;
        if (angleRad < globalMin) globalMin = angleRad;
        if (angleRad > globalMax) globalMax = angleRad;

        if (classification === 'undercut') {
          undercutCount += 1;
          faceUndercuts += 1;
          undercutSampleIndices.push(sampleIndex);
          if (worstUndercut === null || angleRad < worstUndercut) {
            worstUndercut = angleRad;
          }
        } else if (classification === 'positive') {
          positiveCount += 1;
          facePositives += 1;
        } else {
          neutralCount += 1;
        }
      }
    }

    if (faceSamples > 0) {
      const faceClass: DraftClassification =
        faceUndercuts > 0
          ? 'undercut'
          : facePositives === faceSamples
            ? 'positive'
            : 'neutral';
      if (faceUndercuts > 0) {
        undercutFaceIndices.push(faceIndex);
      }
      faceSummaries.push({
        faceIndex,
        sampleCount: faceSamples,
        minDraftAngleRad: faceMin,
        maxDraftAngleRad: faceMax,
        classification: faceClass,
        undercutSampleCount: faceUndercuts,
        meetsMinDraft: faceMin >= minDraftRad - neutralTol,
      });
    }
  }

  if (samples.length === 0) {
    throw new SurfacingError('DEGENERATE_SURFACE', 'Draft angle map produced zero valid samples');
  }

  return {
    pullDirection: pullDir,
    minDraftAngleRad: minDraftRad,
    sampleCount: samples.length,
    positiveCount,
    neutralCount,
    undercutCount,
    hasUndercut: undercutCount > 0,
    undercutSampleIndices,
    undercutFaceIndices,
    minDraftAngleObservedRad: globalMin,
    maxDraftAngleObservedRad: globalMax,
    worstUndercutAngleRad: worstUndercut,
    faceSummaries,
    samples,
  };
}

// ---------------------------------------------------------------------------
// Tool 5 of 5 (`U-02`): Point-to-Surface & Surface-to-Surface Deviation Map
// ---------------------------------------------------------------------------

export interface DeviationSample {
  readonly sourcePoint: Vec3;
  readonly targetPoint: Vec3;
  readonly unsignedDistanceMm: number;
  readonly signedDistanceMm: number;
  readonly deviationVector: Vec3;
}

export interface DeviationMapResult {
  readonly sampleCount: number;
  readonly minMm: number;
  readonly maxMm: number;
  readonly meanMm: number;
  readonly rmsMm: number;
  readonly signedMinMm: number;
  readonly signedMaxMm: number;
  readonly samples: readonly DeviationSample[];
}

function summarizeDeviation(samples: readonly DeviationSample[]): DeviationMapResult {
  if (samples.length === 0) {
    throw new SurfacingError('INVALID_PARAMETER', 'Deviation map requires at least one sample');
  }
  let minMm = Number.POSITIVE_INFINITY;
  let maxMm = Number.NEGATIVE_INFINITY;
  let signedMinMm = Number.POSITIVE_INFINITY;
  let signedMaxMm = Number.NEGATIVE_INFINITY;
  let sum = 0;
  let sumSq = 0;

  for (const s of samples) {
    const d = s.unsignedDistanceMm;
    if (d < minMm) minMm = d;
    if (d > maxMm) maxMm = d;
    if (s.signedDistanceMm < signedMinMm) signedMinMm = s.signedDistanceMm;
    if (s.signedDistanceMm > signedMaxMm) signedMaxMm = s.signedDistanceMm;
    sum += d;
    sumSq += d * d;
  }

  return {
    sampleCount: samples.length,
    minMm,
    maxMm,
    meanMm: sum / samples.length,
    rmsMm: Math.sqrt(sumSq / samples.length),
    signedMinMm,
    signedMaxMm,
    samples,
  };
}

/** Compute signed and unsigned point-to-surface deviation from query 3D points to a target face. */
export function computePointToSurfaceDeviation(
  kernel: BRepKernel,
  points: readonly Vec3[],
  targetShapeId: ShapeId,
  targetFaceIndex = 0,
): DeviationMapResult {
  if (points.length === 0) {
    throw new SurfacingError('INVALID_PARAMETER', 'points must be non-empty');
  }
  const geom = kernel.getFaceSurfaceData(targetShapeId, targetFaceIndex);
  const nurbs = geom.kind === 'bspline' ? geom.nurbs : null;
  const samples: DeviationSample[] = [];

  for (const pt of points) {
    let closest: Vec3;
    let normal: Vec3;
    if (nurbs !== null) {
      const proj = projectPointToNurbsSurfaceUV(nurbs, pt, { gridSamples: 9, maxIterations: 25 });
      closest = proj.point;
      normal = kernel.getFaceSurfaceNormal(targetShapeId, proj.u, proj.v, targetFaceIndex);
    } else {
      closest = kernel.projectPointOnFace(targetShapeId, pt, targetFaceIndex);
      const [u, v] = kernel.getFaceUvFromPoint(targetShapeId, closest, targetFaceIndex);
      normal = kernel.getFaceSurfaceNormal(targetShapeId, u, v, targetFaceIndex);
    }
    const devVec = sub3(pt, closest);
    const unsignedDist = norm3(devVec);
    const signedDist = dot3(devVec, normal);
    samples.push({
      sourcePoint: pt,
      targetPoint: closest,
      unsignedDistanceMm: unsignedDist,
      signedDistanceMm: signedDist,
      deviationVector: devVec,
    });
  }

  return summarizeDeviation(samples);
}

/** Compute surface-to-surface signed/unsigned deviation map between two B-Rep faces. */
export function computeSurfaceToSurfaceDeviation(
  kernel: BRepKernel,
  sourceShapeId: ShapeId,
  targetShapeId: ShapeId,
  options?: {
    readonly sourceFaceIndex?: number | undefined;
    readonly targetFaceIndex?: number | undefined;
    readonly uSamples?: number | undefined;
    readonly vSamples?: number | undefined;
  },
): DeviationMapResult {
  const srcFaceIdx = options?.sourceFaceIndex ?? 0;
  const tgtFaceIdx = options?.targetFaceIndex ?? 0;
  const nu = Math.max(2, options?.uSamples ?? 9);
  const nv = Math.max(2, options?.vSamples ?? 9);

  const bounds = kernel.getFaceUvBounds(sourceShapeId, srcFaceIdx);
  const insetU = (bounds.uMax - bounds.uMin) * 0.05;
  const insetV = (bounds.vMax - bounds.vMin) * 0.05;
  const u0 = bounds.uMin + insetU;
  const u1 = bounds.uMax - insetU;
  const v0 = bounds.vMin + insetV;
  const v1 = bounds.vMax - insetV;

  const sourcePoints: Vec3[] = [];
  for (let i = 0; i < nu; i++) {
    const u = u0 + ((u1 - u0) * i) / (nu - 1);
    for (let j = 0; j < nv; j++) {
      const v = v0 + ((v1 - v0) * j) / (nv - 1);
      if (kernel.classifyFacePoint(sourceShapeId, u, v, srcFaceIdx) === 'out') {
        continue;
      }
      sourcePoints.push(kernel.getFacePointOnSurface(sourceShapeId, u, v, srcFaceIdx));
    }
  }

  return computePointToSurfaceDeviation(kernel, sourcePoints, targetShapeId, tgtFaceIdx);
}
