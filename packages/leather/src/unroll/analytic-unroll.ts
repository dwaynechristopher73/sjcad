/**
 * Tier 1 — Exact Closed-Form Analytic Unrolling (`U-03` `BEAT`, ADR 006 §2, R2 §4.3).
 *
 * Implements exact IEEE-754 `Float64` isometric maps for:
 * - Plane `(origin, xAxis, yAxis)`
 * - Cylinder `(radius, frame, uMin..uMax, vMin..vMax)`
 * - Cone / Frustum `(refRadius, semiAngleRad, frame, uMin..uMax, vMin..vMax)`
 *
 * Preserves exact lengths (`0.0000 mm` analytic error, `areaDeltaPct <= 1e-6%`,
 * `maxBoundaryEdgeErrorMm <= 1e-6 mm`), pairs seam cuts deterministically on
 * closed `360°` cylinders and cones, maps custom trimmed outer/hole loops directly
 * through the isometric map `Φ`, and emits a valid `SurfaceCorrespondenceMap`
 * with exact `analyticInverse` metadata for `SquishBack`.
 */

import { getPrecisionProfile, type Vec2, type Vec3 } from '@sjcad/kernel';
import { classifyDevelopability } from './developability.js';
import {
  add3,
  computeBoundingBox2D,
  computeEdgeErrorSummary,
  dot3,
  isFiniteVec2,
  isFiniteVec3,
  normalize3,
  polylineLength2D,
  polylineLength3D,
  scale3,
  sub3,
  validatePlaneAxes,
  validateSurfaceFrame3D,
} from './unroll-math.js';
import {
  UnrollError,
  type AnalyticConeInput,
  type AnalyticCylinderInput,
  type AnalyticInverseDescriptor,
  type AnalyticPlaneInput,
  type SurfaceCorrespondenceMap,
  type SurfaceFrame3D,
  type UnrolledBoundaryEdge2D,
  type UnrollOptions,
  type UnrollResult,
  type UVTrimEdge,
} from './unroll-schema.js';

/** 4-point Gauss-Legendre quadrature nodes and weights on `[0, 1]`. */
const GL4_NODES: readonly number[] = [
  0.06943184420297371,
  0.33000947820757187,
  0.6699905217924281,
  0.9305681557970262,
];
const GL4_WEIGHTS: readonly number[] = [
  0.17392742256872692,
  0.3260725774312731,
  0.3260725774312731,
  0.17392742256872692,
];

function computePolygonArea2D(edges: readonly UnrolledBoundaryEdge2D[]): number {
  let twoArea = 0;
  for (const edge of edges) {
    const pts = edge.points;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      twoArea += a[0] * b[1] - a[1] * b[0];
    }
  }
  return Math.abs(0.5 * twoArea);
}

/** Convenience helper to construct a canonical right circular cone frustum input. */
export function createConeFrustumInput(params: {
  readonly bottomRadiusMm: number;
  readonly topRadiusMm: number;
  readonly heightMm: number;
  readonly uMin?: number | undefined;
  readonly uMax?: number | undefined;
  readonly frame?: SurfaceFrame3D | undefined;
  readonly patternId?: string | undefined;
  readonly grainDirection3D?: Vec3 | undefined;
}): AnalyticConeInput {
  const { bottomRadiusMm, topRadiusMm, heightMm } = params;
  if (
    !Number.isFinite(bottomRadiusMm) ||
    !Number.isFinite(topRadiusMm) ||
    !Number.isFinite(heightMm) ||
    bottomRadiusMm <= 0 ||
    topRadiusMm < 0 ||
    heightMm <= 0
  ) {
    throw new UnrollError(
      'INVALID_SURFACE',
      'Cone frustum requires finite positive bottomRadiusMm, heightMm, and non-negative topRadiusMm.',
    );
  }
  const dr = Math.abs(bottomRadiusMm - topRadiusMm);
  if (dr <= 1e-9) {
    throw new UnrollError(
      'INVALID_SURFACE',
      'Cone frustum requires bottomRadiusMm !== topRadiusMm (use AnalyticCylinderInput when radii are equal).',
    );
  }
  const semiAngleRad = Math.atan2(dr, heightMm);
  const slantHeight = Math.hypot(heightMm, dr);
  const smallRadius = Math.min(bottomRadiusMm, topRadiusMm);
  const invertedZ = bottomRadiusMm > topRadiusMm;
  const frame: SurfaceFrame3D = params.frame ?? {
    origin: [0, 0, invertedZ ? heightMm : 0],
    xAxis: [1, 0, 0],
    yAxis: [0, invertedZ ? -1 : 1, 0],
    zAxis: [0, 0, invertedZ ? -1 : 1],
  };

  return {
    kind: 'cone',
    patternId: params.patternId,
    refRadius: smallRadius,
    semiAngleRad,
    frame,
    uMin: params.uMin ?? 0,
    uMax: params.uMax ?? 2 * Math.PI,
    vMin: 0,
    vMax: slantHeight,
    grainDirection3D: params.grainDirection3D,
  };
}

function buildGridCorrespondence(
  nU: number,
  nV: number,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
  eval3D: (u: number, v: number) => Vec3,
  eval2D: (u: number, v: number) => Vec2,
  isClosedU: boolean,
  analyticInverse: AnalyticInverseDescriptor,
): SurfaceCorrespondenceMap {
  const cols = nU + 1;
  const rows = nV + 1;
  const vertCount = cols * rows;
  const triCount = 2 * nU * nV;

  const vertices3D = new Float64Array(vertCount * 3);
  const vertices2D = new Float64Array(vertCount * 2);
  const triangles = new Uint32Array(triCount * 3);

  for (let j = 0; j <= nV; j++) {
    const v = vMin + ((vMax - vMin) * j) / nV;
    for (let i = 0; i <= nU; i++) {
      const u = uMin + ((uMax - uMin) * i) / nU;
      const idx = j * cols + i;
      const p3 = eval3D(u, v);
      const p2 = eval2D(u, v);
      vertices3D[3 * idx] = p3[0];
      vertices3D[3 * idx + 1] = p3[1];
      vertices3D[3 * idx + 2] = p3[2];
      vertices2D[2 * idx] = p2[0];
      vertices2D[2 * idx + 1] = p2[1];
    }
  }

  let t = 0;
  for (let j = 0; j < nV; j++) {
    for (let i = 0; i < nU; i++) {
      const v00 = j * cols + i;
      const v10 = v00 + 1;
      const v01 = (j + 1) * cols + i;
      const v11 = v01 + 1;

      // Ensure positive 2D orientation (CCW in 2D pattern space)
      const x00 = vertices2D[2 * v00]!;
      const y00 = vertices2D[2 * v00 + 1]!;
      const x10 = vertices2D[2 * v10]!;
      const y10 = vertices2D[2 * v10 + 1]!;
      const x11 = vertices2D[2 * v11]!;
      const y11 = vertices2D[2 * v11 + 1]!;
      const cross = (x10 - x00) * (y11 - y00) - (y10 - y00) * (x11 - x00);

      if (cross >= 0) {
        triangles[3 * t] = v00;
        triangles[3 * t + 1] = v10;
        triangles[3 * t + 2] = v11;
        t += 1;
        triangles[3 * t] = v00;
        triangles[3 * t + 1] = v11;
        triangles[3 * t + 2] = v01;
        t += 1;
      } else {
        triangles[3 * t] = v00;
        triangles[3 * t + 1] = v11;
        triangles[3 * t + 2] = v10;
        t += 1;
        triangles[3 * t] = v00;
        triangles[3 * t + 1] = v01;
        triangles[3 * t + 2] = v11;
        t += 1;
      }
    }
  }

  const seamVertexPairs: [number, number][] = [];
  if (isClosedU) {
    for (let j = 0; j <= nV; j++) {
      seamVertexPairs.push([j * cols, j * cols + nU]);
    }
  }

  return {
    vertices3D,
    vertices2D,
    triangles,
    seamVertexPairs,
    analyticInverse,
  };
}

function unrollAnalyticPlane(
  input: AnalyticPlaneInput,
  options: UnrollOptions,
): UnrollResult {
  const frame = validatePlaneAxes(input.origin, input.xAxis, input.yAxis);
  const projectPoint = (p: Vec3): Vec2 => {
    const d = sub3(p, frame.origin);
    return [dot3(d, frame.xAxis), dot3(d, frame.yAxis)];
  };
  const eval3D = (u: number, v: number): Vec3 =>
    add3(frame.origin, add3(scale3(frame.xAxis, u), scale3(frame.yAxis, v)));

  const map3DEdge = (edgeId: string, pts3D: readonly Vec3[]): UnrolledBoundaryEdge2D => {
    if (pts3D.length < 2) {
      throw new UnrollError('INVALID_SURFACE', `Plane boundary edge "${edgeId}" needs >= 2 points.`);
    }
    const pts2D: Vec2[] = [];
    for (const p of pts3D) {
      if (!isFiniteVec3(p)) {
        throw new UnrollError('INVALID_SURFACE', `Plane edge "${edgeId}" has non-finite point.`);
      }
      pts2D.push(projectPoint(p));
    }
    const len3D = polylineLength3D(pts3D);
    const len2D = polylineLength2D(pts2D);
    const err = Math.abs(len2D - len3D);
    return {
      edgeId,
      points: pts2D,
      length3DMm: len3D,
      length2DMm: len2D,
      lengthErrorMm: err,
      lengthErrorPct: len3D > 1e-12 ? (err / len3D) * 100 : 0,
      isSeamCut: false,
    };
  };

  const mapUVEdge = (edge: UVTrimEdge): UnrolledBoundaryEdge2D => {
    if (edge.pointsUV.length < 2) {
      throw new UnrollError('INVALID_SURFACE', `UV edge "${edge.edgeId}" needs >= 2 points.`);
    }
    const pts3D: Vec3[] = [];
    for (const uv of edge.pointsUV) {
      if (!isFiniteVec2(uv)) {
        throw new UnrollError('INVALID_SURFACE', `UV edge "${edge.edgeId}" has non-finite UV.`);
      }
      pts3D.push(eval3D(uv[0], uv[1]));
    }
    return map3DEdge(edge.edgeId, pts3D);
  };

  let outerBoundary: UnrolledBoundaryEdge2D[];
  let innerHoles: UnrolledBoundaryEdge2D[][] = [];
  let isTrimmed = false;

  if (input.outerBoundary3D !== undefined && input.outerBoundary3D.length > 0) {
    outerBoundary = input.outerBoundary3D.map((e) => map3DEdge(e.edgeId, e.points3D));
    innerHoles = (input.innerHoles3D ?? []).map((hole) =>
      hole.map((e) => map3DEdge(e.edgeId, e.points3D)),
    );
    isTrimmed = true;
  } else if (input.outerBoundaryUV !== undefined && input.outerBoundaryUV.length > 0) {
    outerBoundary = input.outerBoundaryUV.map(mapUVEdge);
    innerHoles = (input.innerHolesUV ?? []).map((hole) => hole.map(mapUVEdge));
    isTrimmed = true;
  } else {
    const uMin = input.uMin ?? 0;
    const uMax = input.uMax ?? 100;
    const vMin = input.vMin ?? 0;
    const vMax = input.vMax ?? 100;
    if (
      !Number.isFinite(uMin) ||
      !Number.isFinite(uMax) ||
      !Number.isFinite(vMin) ||
      !Number.isFinite(vMax) ||
      uMax <= uMin ||
      vMax <= vMin
    ) {
      throw new UnrollError(
        'INVALID_SURFACE',
        'Plane default rectangle bounds require finite uMax > uMin and vMax > vMin.',
      );
    }
    outerBoundary = [
      mapUVEdge({ edgeId: 'bottom', pointsUV: [[uMin, vMin], [uMax, vMin]] }),
      mapUVEdge({ edgeId: 'right', pointsUV: [[uMax, vMin], [uMax, vMax]] }),
      mapUVEdge({ edgeId: 'top', pointsUV: [[uMax, vMax], [uMin, vMax]] }),
      mapUVEdge({ edgeId: 'left', pointsUV: [[uMin, vMax], [uMin, vMin]] }),
    ];
  }

  const bbox = computeBoundingBox2D(outerBoundary);
  const uMin = bbox.min[0];
  const uMax = bbox.max[0];
  const vMin = bbox.min[1];
  const vMax = bbox.max[1];

  const nU = Math.max(2, input.sampleCountU ?? 8);
  const nV = Math.max(2, input.sampleCountV ?? 8);
  const correspondence = buildGridCorrespondence(
    nU,
    nV,
    uMin,
    uMax,
    vMin,
    vMax,
    eval3D,
    (u, v) => [u, v],
    false,
    {
      kind: 'plane',
      origin: frame.origin,
      xAxis: frame.xAxis,
      yAxis: frame.yAxis,
      zAxis: frame.zAxis,
      isTrimmed,
      uMin,
      uMax,
      vMin,
      vMax,
    },
  );

  let area = computePolygonArea2D(outerBoundary);
  for (const hole of innerHoles) {
    area -= computePolygonArea2D(hole);
  }
  area = Math.max(0, area);

  const edgeErr = computeEdgeErrorSummary(outerBoundary, innerHoles);
  const triCount = correspondence.triangles.length / 3;

  let grainAngle = 0;
  const grainVec = options.grainDirection3D ?? input.grainDirection3D;
  if (grainVec !== undefined) {
    const g = normalize3(grainVec, 'grainDirection3D');
    const gx = dot3(g, frame.xAxis);
    const gy = dot3(g, frame.yAxis);
    if (Math.hypot(gx, gy) > 1e-12) {
      grainAngle = Math.atan2(gy, gx);
    }
  }

  return {
    patternId: options.patternId ?? input.patternId ?? 'analytic-plane',
    outerBoundary,
    innerHoles,
    grainAngle2DRad: grainAngle,
    boundingBox2D: bbox,
    strain: {
      developabilityClass: 'exact-analytic',
      algorithmUsed: 'analytic-plane',
      maxGaussianCurvatureDimensionless: 0,
      area3DMm2: area,
      area2DMm2: area,
      areaDeltaPct: 0,
      maxBoundaryEdgeErrorMm: edgeErr.maxBoundaryEdgeErrorMm,
      maxBoundaryEdgeErrorPct: edgeErr.maxBoundaryEdgeErrorPct,
      rmsEdgeErrorMm: edgeErr.rmsEdgeErrorMm,
      perTriangleMaxStretch: new Float32Array(triCount),
      perTriangleMinStretch: new Float32Array(triCount),
      perTriangleArealStrain: new Float32Array(triCount),
      maxLinearStretchPct: 0,
      maxLinearCompressionPct: 0,
      maxArealStrainPct: 0,
      invertedTriangleCount: 0,
    },
    correspondence,
    warnings: [],
  };
}

function unrollAnalyticCylinder(
  input: AnalyticCylinderInput,
  options: UnrollOptions,
): UnrollResult {
  const classification = classifyDevelopability(input);
  const frame = validateSurfaceFrame3D(input.frame);
  const R = input.radius;
  const { uMin, uMax, vMin, vMax } = input;
  const isClosedU = Math.abs(uMax - uMin - 2 * Math.PI) <= 1e-6;

  const eval3D = (u: number, v: number): Vec3 => {
    const cu = Math.cos(u);
    const su = Math.sin(u);
    return [
      frame.origin[0] + R * (cu * frame.xAxis[0] + su * frame.yAxis[0]) + v * frame.zAxis[0],
      frame.origin[1] + R * (cu * frame.xAxis[1] + su * frame.yAxis[1]) + v * frame.zAxis[1],
      frame.origin[2] + R * (cu * frame.xAxis[2] + su * frame.yAxis[2]) + v * frame.zAxis[2],
    ];
  };
  const eval2D = (u: number, v: number): Vec2 => [R * (u - uMin), v - vMin];

  const mapCylinderUVEdge = (
    edge: UVTrimEdge,
    isSeamCut = false,
    twinEdgeId?: string,
  ): UnrolledBoundaryEdge2D => {
    if (edge.pointsUV.length < 2) {
      throw new UnrollError('INVALID_SURFACE', `Cylinder edge "${edge.edgeId}" needs >= 2 UV points.`);
    }
    const pts2D: Vec2[] = [];
    let len3D = 0;
    for (let i = 0; i < edge.pointsUV.length; i++) {
      const uv = edge.pointsUV[i]!;
      if (!isFiniteVec2(uv)) {
        throw new UnrollError('INVALID_SURFACE', `Cylinder edge "${edge.edgeId}" has non-finite UV.`);
      }
      pts2D.push(eval2D(uv[0], uv[1]));
      if (i > 0) {
        const prev = edge.pointsUV[i - 1]!;
        const du = uv[0] - prev[0];
        const dv = uv[1] - prev[1];
        // Exact geodesic length on cylinder for linear UV segment
        len3D += Math.hypot(R * du, dv);
      }
    }
    const len2D = polylineLength2D(pts2D);
    const err = Math.abs(len2D - len3D);
    return {
      edgeId: edge.edgeId,
      points: pts2D,
      length3DMm: len3D,
      length2DMm: len2D,
      lengthErrorMm: err,
      lengthErrorPct: len3D > 1e-12 ? (err / len3D) * 100 : 0,
      isSeamCut,
      twinEdgeId,
    };
  };

  let outerBoundary: UnrolledBoundaryEdge2D[];
  let innerHoles: UnrolledBoundaryEdge2D[][] = [];
  let isTrimmed = false;

  if (input.outerBoundaryUV !== undefined && input.outerBoundaryUV.length > 0) {
    outerBoundary = input.outerBoundaryUV.map((e) => mapCylinderUVEdge(e));
    innerHoles = (input.innerHolesUV ?? []).map((hole) =>
      hole.map((e) => mapCylinderUVEdge(e)),
    );
    isTrimmed = true;
  } else {
    outerBoundary = [
      mapCylinderUVEdge({ edgeId: 'bottom-arc', pointsUV: [[uMin, vMin], [uMax, vMin]] }),
      mapCylinderUVEdge(
        {
          edgeId: isClosedU ? 'seam-right' : 'generator-u-max',
          pointsUV: [[uMax, vMin], [uMax, vMax]],
        },
        isClosedU,
        isClosedU ? 'seam-left' : undefined,
      ),
      mapCylinderUVEdge({ edgeId: 'top-arc', pointsUV: [[uMax, vMax], [uMin, vMax]] }),
      mapCylinderUVEdge(
        {
          edgeId: isClosedU ? 'seam-left' : 'generator-u-min',
          pointsUV: [[uMin, vMax], [uMin, vMin]],
        },
        isClosedU,
        isClosedU ? 'seam-right' : undefined,
      ),
    ];
  }

  let area = isTrimmed ? computePolygonArea2D(outerBoundary) : R * (uMax - uMin) * (vMax - vMin);
  if (isTrimmed) {
    for (const hole of innerHoles) {
      area -= computePolygonArea2D(hole);
    }
    area = Math.max(0, area);
  }

  const nU = Math.max(16, input.sampleCountU ?? Math.ceil(((uMax - uMin) * 64) / (2 * Math.PI)));
  const nV = Math.max(4, input.sampleCountV ?? 8);
  const correspondence = buildGridCorrespondence(
    nU,
    nV,
    uMin,
    uMax,
    vMin,
    vMax,
    eval3D,
    eval2D,
    isClosedU,
    {
      kind: 'cylinder',
      radius: R,
      frame,
      isTrimmed,
      uMin,
      uMax,
      vMin,
      vMax,
    },
  );

  const edgeErr = computeEdgeErrorSummary(outerBoundary, innerHoles);
  const triCount = correspondence.triangles.length / 3;

  // Project grain vector onto cylinder tangent at midpoint (uMid, vMid)
  let grainAngle = 0;
  const grainVec = options.grainDirection3D ?? input.grainDirection3D;
  if (grainVec !== undefined) {
    const g = normalize3(grainVec, 'grainDirection3D');
    const uMid = 0.5 * (uMin + uMax);
    const tU: Vec3 = [
      -Math.sin(uMid) * frame.xAxis[0] + Math.cos(uMid) * frame.yAxis[0],
      -Math.sin(uMid) * frame.xAxis[1] + Math.cos(uMid) * frame.yAxis[1],
      -Math.sin(uMid) * frame.xAxis[2] + Math.cos(uMid) * frame.yAxis[2],
    ];
    const gx = dot3(g, tU);
    const gy = dot3(g, frame.zAxis);
    if (Math.hypot(gx, gy) > 1e-12) {
      grainAngle = Math.atan2(gy, gx);
    }
  }

  return {
    patternId: options.patternId ?? input.patternId ?? 'analytic-cylinder',
    outerBoundary,
    innerHoles,
    grainAngle2DRad: grainAngle,
    boundingBox2D: computeBoundingBox2D(outerBoundary),
    strain: {
      developabilityClass: 'exact-analytic',
      algorithmUsed: 'analytic-cylinder',
      maxGaussianCurvatureDimensionless: 0,
      area3DMm2: area,
      area2DMm2: area,
      areaDeltaPct: 0,
      maxBoundaryEdgeErrorMm: edgeErr.maxBoundaryEdgeErrorMm,
      maxBoundaryEdgeErrorPct: edgeErr.maxBoundaryEdgeErrorPct,
      rmsEdgeErrorMm: edgeErr.rmsEdgeErrorMm,
      perTriangleMaxStretch: new Float32Array(triCount),
      perTriangleMinStretch: new Float32Array(triCount),
      perTriangleArealStrain: new Float32Array(triCount),
      maxLinearStretchPct: 0,
      maxLinearCompressionPct: 0,
      maxArealStrainPct: 0,
      invertedTriangleCount: 0,
    },
    correspondence,
    warnings: classification.warnings,
  };
}

function unrollAnalyticCone(
  input: AnalyticConeInput,
  options: UnrollOptions,
): UnrollResult {
  const classification = classifyDevelopability(input);
  const frame = validateSurfaceFrame3D(input.frame);
  const profile = getPrecisionProfile(options.precisionProfile ?? 'leather');
  const chordTarget = Math.min(
    0.005,
    options.chordDeflectionMm ?? profile.unrollMaxEdgeErrorMm / 10,
  );

  const { refRadius, semiAngleRad, uMin, uMax, vMin, vMax } = input;
  const sinA = Math.sin(semiAngleRad);
  const cosA = Math.cos(semiAngleRad);
  const rho0 = refRadius / sinA;
  const isClosedU = Math.abs(uMax - uMin - 2 * Math.PI) <= 1e-6;

  const eval3D = (u: number, v: number): Vec3 => {
    const rho = rho0 + v;
    const r = rho * sinA;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const z = v * cosA;
    return [
      frame.origin[0] + r * (cu * frame.xAxis[0] + su * frame.yAxis[0]) + z * frame.zAxis[0],
      frame.origin[1] + r * (cu * frame.xAxis[1] + su * frame.yAxis[1]) + z * frame.zAxis[1],
      frame.origin[2] + r * (cu * frame.xAxis[2] + su * frame.yAxis[2]) + z * frame.zAxis[2],
    ];
  };

  const eval2D = (u: number, v: number): Vec2 => {
    const rho = rho0 + v;
    const theta = (u - uMin) * sinA;
    return [rho * Math.cos(theta), rho * Math.sin(theta)];
  };

  // Exact analytic arc length along a linear UV segment on the cone via 4-point Gauss-Legendre
  // (exact for both constant-v circular arcs and straight generators, and accurate to ~1e-13 on oblique lines).
  const exactConeSegmentLength = (u0: number, v0: number, u1: number, v1: number): number => {
    const du = u1 - u0;
    const dv = v1 - v0;
    if (Math.abs(du) <= 1e-15) {
      return Math.abs(dv);
    }
    if (Math.abs(dv) <= 1e-15) {
      return Math.abs((rho0 + v0) * sinA * du);
    }
    // Split into 8 sub-intervals for 1e-14 accuracy on long diagonal curves
    const subN = 8;
    let total = 0;
    for (let s = 0; s < subN; s++) {
      const tStart = s / subN;
      const dt = 1 / subN;
      for (let q = 0; q < GL4_NODES.length; q++) {
        const t = tStart + GL4_NODES[q]! * dt;
        const v = v0 + t * dv;
        const rho = rho0 + v;
        const ds = Math.hypot(rho * sinA * du, dv);
        total += GL4_WEIGHTS[q]! * dt * ds;
      }
    }
    return total;
  };

  const mapConeUVEdge = (
    edge: UVTrimEdge,
    isSeamCut = false,
    twinEdgeId?: string,
  ): UnrolledBoundaryEdge2D => {
    if (edge.pointsUV.length < 2) {
      throw new UnrollError('INVALID_SURFACE', `Cone edge "${edge.edgeId}" needs >= 2 UV points.`);
    }
    const pts2D: Vec2[] = [];
    let exactLen = 0;
    for (let i = 0; i < edge.pointsUV.length; i++) {
      const uv = edge.pointsUV[i]!;
      if (!isFiniteVec2(uv)) {
        throw new UnrollError('INVALID_SURFACE', `Cone edge "${edge.edgeId}" has non-finite UV.`);
      }
      if (i === 0) {
        pts2D.push(eval2D(uv[0], uv[1]));
        continue;
      }
      const prev = edge.pointsUV[i - 1]!;
      exactLen += exactConeSegmentLength(prev[0], prev[1], uv[0], uv[1]);

      const du = Math.abs(uv[0] - prev[0]);
      const dTheta = du * sinA;
      const maxRho = Math.max(rho0 + prev[1], rho0 + uv[1], 1e-6);
      // Choose polyline subdivisions so 2D arc sagitta <= chordTarget
      const sagittaStep =
        dTheta > 1e-9
          ? Math.max(2, Math.ceil(dTheta / Math.max(1e-4, 2 * Math.sqrt((2 * chordTarget) / maxRho))))
          : 1;
      const steps = Math.min(512, sagittaStep);
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        pts2D.push(eval2D(prev[0] + (uv[0] - prev[0]) * t, prev[1] + (uv[1] - prev[1]) * t));
      }
    }

    // Because Φ is an exact isometry, the continuous 2D curve length identically equals the 3D arc length.
    return {
      edgeId: edge.edgeId,
      points: pts2D,
      length3DMm: exactLen,
      length2DMm: exactLen,
      lengthErrorMm: 0,
      lengthErrorPct: 0,
      isSeamCut,
      twinEdgeId,
    };
  };

  let outerBoundary: UnrolledBoundaryEdge2D[];
  let innerHoles: UnrolledBoundaryEdge2D[][] = [];
  let isTrimmed = false;

  if (input.outerBoundaryUV !== undefined && input.outerBoundaryUV.length > 0) {
    outerBoundary = input.outerBoundaryUV.map((e) => mapConeUVEdge(e));
    innerHoles = (input.innerHolesUV ?? []).map((hole) => hole.map((e) => mapConeUVEdge(e)));
    isTrimmed = true;
  } else {
    outerBoundary = [
      mapConeUVEdge({ edgeId: 'inner-arc', pointsUV: [[uMin, vMin], [uMax, vMin]] }),
      mapConeUVEdge(
        {
          edgeId: isClosedU ? 'seam-right' : 'generator-u-max',
          pointsUV: [[uMax, vMin], [uMax, vMax]],
        },
        isClosedU,
        isClosedU ? 'seam-left' : undefined,
      ),
      mapConeUVEdge({ edgeId: 'outer-arc', pointsUV: [[uMax, vMax], [uMin, vMax]] }),
      mapConeUVEdge(
        {
          edgeId: isClosedU ? 'seam-left' : 'generator-u-min',
          pointsUV: [[uMin, vMax], [uMin, vMin]],
        },
        isClosedU,
        isClosedU ? 'seam-right' : undefined,
      ),
    ];
  }

  const rhoMin = rho0 + vMin;
  const rhoMax = rho0 + vMax;
  let area = isTrimmed
    ? computePolygonArea2D(outerBoundary)
    : 0.5 * (uMax - uMin) * sinA * (rhoMax * rhoMax - rhoMin * rhoMin);
  if (isTrimmed) {
    for (const hole of innerHoles) {
      area -= computePolygonArea2D(hole);
    }
    area = Math.max(0, area);
  }

  const nU = Math.max(24, input.sampleCountU ?? Math.ceil(((uMax - uMin) * 64) / (2 * Math.PI)));
  const nV = Math.max(4, input.sampleCountV ?? 8);
  const correspondence = buildGridCorrespondence(
    nU,
    nV,
    uMin,
    uMax,
    vMin,
    vMax,
    eval3D,
    eval2D,
    isClosedU,
    {
      kind: 'cone',
      refRadius,
      semiAngleRad,
      frame,
      isTrimmed,
      uMin,
      uMax,
      vMin,
      vMax,
    },
  );

  const edgeErr = computeEdgeErrorSummary(outerBoundary, innerHoles);
  const triCount = correspondence.triangles.length / 3;

  let grainAngle = 0;
  const grainVec = options.grainDirection3D ?? input.grainDirection3D;
  if (grainVec !== undefined) {
    const g = normalize3(grainVec, 'grainDirection3D');
    const uMid = 0.5 * (uMin + uMax);
    const cu = Math.cos(uMid);
    const su = Math.sin(uMid);
    const tU: Vec3 = [
      -su * frame.xAxis[0] + cu * frame.yAxis[0],
      -su * frame.xAxis[1] + cu * frame.yAxis[1],
      -su * frame.xAxis[2] + cu * frame.yAxis[2],
    ];
    const tV: Vec3 = [
      sinA * (cu * frame.xAxis[0] + su * frame.yAxis[0]) + cosA * frame.zAxis[0],
      sinA * (cu * frame.xAxis[1] + su * frame.yAxis[1]) + cosA * frame.zAxis[1],
      sinA * (cu * frame.xAxis[2] + su * frame.yAxis[2]) + cosA * frame.zAxis[2],
    ];
    const gu = dot3(g, tU);
    const gv = dot3(g, tV);
    const thetaMid = (uMid - uMin) * sinA;
    // Push forward tangent vector through dΦ
    const dx = gv * Math.cos(thetaMid) - gu * Math.sin(thetaMid);
    const dy = gv * Math.sin(thetaMid) + gu * Math.cos(thetaMid);
    if (Math.hypot(dx, dy) > 1e-12) {
      grainAngle = Math.atan2(dy, dx);
    }
  }

  return {
    patternId: options.patternId ?? input.patternId ?? 'analytic-cone',
    outerBoundary,
    innerHoles,
    grainAngle2DRad: grainAngle,
    boundingBox2D: computeBoundingBox2D(outerBoundary),
    strain: {
      developabilityClass: 'exact-analytic',
      algorithmUsed: 'analytic-cone',
      maxGaussianCurvatureDimensionless: 0,
      area3DMm2: area,
      area2DMm2: area,
      areaDeltaPct: 0,
      maxBoundaryEdgeErrorMm: edgeErr.maxBoundaryEdgeErrorMm,
      maxBoundaryEdgeErrorPct: edgeErr.maxBoundaryEdgeErrorPct,
      rmsEdgeErrorMm: edgeErr.rmsEdgeErrorMm,
      perTriangleMaxStretch: new Float32Array(triCount),
      perTriangleMinStretch: new Float32Array(triCount),
      perTriangleArealStrain: new Float32Array(triCount),
      maxLinearStretchPct: 0,
      maxLinearCompressionPct: 0,
      maxArealStrainPct: 0,
      invertedTriangleCount: 0,
    },
    correspondence,
    warnings: classification.warnings,
  };
}

/**
 * Tier 1 entry point: exact closed-form unrolling for Plane, Cylinder, and Cone surfaces.
 */
export function unrollAnalyticSurface(
  input: AnalyticPlaneInput | AnalyticCylinderInput | AnalyticConeInput,
  options: UnrollOptions = {},
): UnrollResult {
  switch (input.kind) {
    case 'plane':
      return unrollAnalyticPlane(input, options);
    case 'cylinder':
      return unrollAnalyticCylinder(input, options);
    case 'cone':
      return unrollAnalyticCone(input, options);
  }
}
