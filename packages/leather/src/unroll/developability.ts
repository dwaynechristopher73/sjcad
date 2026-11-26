/**
 * Tier 0 — Dimensionless Developability Classifier (`ADR 006` §2, `R2` §4.2).
 *
 * Computes scale-invariant dimensionless Gaussian curvature
 * `K_tilde_max = max(|K|) * Area`:
 * - Elementary `plane`, `cylinder`, `cone` -> `'exact-analytic'` (`K_tilde_max = 0`)
 * - General ruled surface or discrete mesh with `K_tilde_max < 1e-3` -> `'developable-ruled'`
 * - Otherwise -> `'doubly-curved'` (route to `Squish`)
 */

import type { Vec3 } from '@sjcad/kernel';
import {
  cross3,
  dot3,
  isFiniteVec3,
  norm3,
  sub3,
  validatePlaneAxes,
  validateSurfaceFrame3D,
} from './unroll-math.js';
import {
  UnrollError,
  type AnalyticConeInput,
  type AnalyticCylinderInput,
  type AnalyticPlaneInput,
  type DevelopabilityClass,
  type RuledSurfaceInput,
  type TriangulatedSurfaceMesh,
  type UnrollSurfaceInput,
} from './unroll-schema.js';

/** Scale-invariant dimensionless Gaussian curvature threshold separating developable from doubly-curved. */
export const DEVELOPABLE_CURVATURE_THRESHOLD = 1e-3;

/** Minimum first fundamental form determinant `EG - F^2` before treating a sample as singular. */
const SINGULAR_METRIC_DET_EPS = 1e-10;

export interface DevelopabilityClassification {
  readonly developabilityClass: DevelopabilityClass;
  readonly maxGaussianCurvatureDimensionless: number;
  readonly maxAbsGaussianCurvature: number;
  readonly area3DMm2: number;
  readonly singularSampleCount: number;
  readonly warnings: readonly string[];
}

function classifyPlane(input: AnalyticPlaneInput): DevelopabilityClassification {
  validatePlaneAxes(input.origin, input.xAxis, input.yAxis);
  let area = 0;
  if (
    input.uMin !== undefined &&
    input.uMax !== undefined &&
    input.vMin !== undefined &&
    input.vMax !== undefined
  ) {
    if (
      !Number.isFinite(input.uMin) ||
      !Number.isFinite(input.uMax) ||
      !Number.isFinite(input.vMin) ||
      !Number.isFinite(input.vMax) ||
      input.uMax <= input.uMin ||
      input.vMax <= input.vMin
    ) {
      throw new UnrollError(
        'INVALID_SURFACE',
        'Plane UV bounds must be finite with uMax > uMin and vMax > vMin.',
      );
    }
    area = (input.uMax - input.uMin) * (input.vMax - input.vMin);
  }
  return {
    developabilityClass: 'exact-analytic',
    maxGaussianCurvatureDimensionless: 0,
    maxAbsGaussianCurvature: 0,
    area3DMm2: area,
    singularSampleCount: 0,
    warnings: [],
  };
}

function classifyCylinder(input: AnalyticCylinderInput): DevelopabilityClassification {
  validateSurfaceFrame3D(input.frame);
  if (!Number.isFinite(input.radius) || input.radius <= 0) {
    throw new UnrollError(
      'INVALID_SURFACE',
      `Cylinder radius must be positive and finite; received ${String(input.radius)}.`,
    );
  }
  if (
    !Number.isFinite(input.uMin) ||
    !Number.isFinite(input.uMax) ||
    input.uMax <= input.uMin ||
    input.uMax - input.uMin > 2 * Math.PI + 1e-6
  ) {
    throw new UnrollError(
      'INVALID_SURFACE',
      `Cylinder angular range [${String(input.uMin)}, ${String(input.uMax)}] must satisfy 0 < uMax - uMin <= 2π.`,
    );
  }
  if (
    !Number.isFinite(input.vMin) ||
    !Number.isFinite(input.vMax) ||
    input.vMax <= input.vMin
  ) {
    throw new UnrollError(
      'INVALID_SURFACE',
      `Cylinder axial bounds [${String(input.vMin)}, ${String(input.vMax)}] must be finite with vMax > vMin.`,
    );
  }
  const area = input.radius * (input.uMax - input.uMin) * (input.vMax - input.vMin);
  return {
    developabilityClass: 'exact-analytic',
    maxGaussianCurvatureDimensionless: 0,
    maxAbsGaussianCurvature: 0,
    area3DMm2: area,
    singularSampleCount: 0,
    warnings: [],
  };
}

function classifyCone(input: AnalyticConeInput): DevelopabilityClassification {
  validateSurfaceFrame3D(input.frame);
  if (!Number.isFinite(input.refRadius) || input.refRadius < 0) {
    throw new UnrollError(
      'INVALID_SURFACE',
      `Cone refRadius must be finite and >= 0; received ${String(input.refRadius)}.`,
    );
  }
  if (
    !Number.isFinite(input.semiAngleRad) ||
    input.semiAngleRad <= 1e-6 ||
    input.semiAngleRad >= Math.PI / 2 - 1e-6
  ) {
    throw new UnrollError(
      'INVALID_SURFACE',
      `Cone semiAngleRad must lie strictly in (0, π/2); received ${String(input.semiAngleRad)}.`,
    );
  }
  if (
    !Number.isFinite(input.uMin) ||
    !Number.isFinite(input.uMax) ||
    input.uMax <= input.uMin ||
    input.uMax - input.uMin > 2 * Math.PI + 1e-6
  ) {
    throw new UnrollError(
      'INVALID_SURFACE',
      `Cone angular range [${String(input.uMin)}, ${String(input.uMax)}] must satisfy 0 < uMax - uMin <= 2π.`,
    );
  }
  if (
    !Number.isFinite(input.vMin) ||
    !Number.isFinite(input.vMax) ||
    input.vMax <= input.vMin
  ) {
    throw new UnrollError(
      'INVALID_SURFACE',
      `Cone generator range [${String(input.vMin)}, ${String(input.vMax)}] must be finite with vMax > vMin.`,
    );
  }

  const sinA = Math.sin(input.semiAngleRad);
  const rhoMin = input.refRadius / sinA + input.vMin;
  const rhoMax = input.refRadius / sinA + input.vMax;
  if (rhoMin < -1e-9 || rhoMax <= 1e-6) {
    throw new UnrollError(
      'INVALID_SURFACE',
      'Cone slant generator bounds cross or collapse into the apex (rho(v) <= 0).',
    );
  }
  const warnings: string[] = [];
  if (rhoMin <= 1e-6) {
    warnings.push('Cone reaches apex singularity at vMin (rho ≈ 0); handled analytically.');
  }
  const area = 0.5 * (input.uMax - input.uMin) * sinA * (rhoMax * rhoMax - rhoMin * rhoMin);
  return {
    developabilityClass: 'exact-analytic',
    maxGaussianCurvatureDimensionless: 0,
    maxAbsGaussianCurvature: 0,
    area3DMm2: area,
    singularSampleCount: 0,
    warnings,
  };
}

function classifyRuledSurface(input: RuledSurfaceInput): DevelopabilityClassification {
  const warnings: string[] = [];
  let singularCount = 0;

  let railA: (u: number) => Vec3;
  let railB: (u: number) => Vec3;
  let uMin: number;
  let uMax: number;
  let sampleCountU: number;

  if (input.railA !== undefined && input.railB !== undefined) {
    railA = input.railA;
    railB = input.railB;
    uMin = input.uMin ?? 0;
    uMax = input.uMax ?? 1;
    if (!Number.isFinite(uMin) || !Number.isFinite(uMax) || uMax <= uMin) {
      throw new UnrollError(
        'INVALID_SURFACE',
        'Ruled surface uMin/uMax must be finite with uMax > uMin.',
      );
    }
    sampleCountU = 17;
  } else if (input.stations !== undefined && input.stations.length >= 2) {
    const stations = input.stations;
    for (let i = 0; i < stations.length; i++) {
      const [a, b] = stations[i]!;
      if (!isFiniteVec3(a) || !isFiniteVec3(b)) {
        throw new UnrollError(
          'INVALID_SURFACE',
          `Ruled station ${String(i)} contains non-finite coordinates.`,
        );
      }
      if (norm3(sub3(b, a)) <= 1e-9) {
        throw new UnrollError(
          'INVALID_SURFACE',
          `Ruled station ${String(i)} has degenerate zero-length ruling.`,
        );
      }
    }
    const nSeg = stations.length - 1;
    uMin = 0;
    uMax = 1;
    sampleCountU = Math.max(stations.length, 17);
    const evalPiecewise = (which: 0 | 1, u: number): Vec3 => {
      const s = Math.max(0, Math.min(1, u)) * nSeg;
      const idx = Math.min(nSeg - 1, Math.floor(s));
      const t = s - idx;
      const p0 = stations[idx]![which];
      const p1 = stations[idx + 1]![which];
      return [
        p0[0] + (p1[0] - p0[0]) * t,
        p0[1] + (p1[1] - p0[1]) * t,
        p0[2] + (p1[2] - p0[2]) * t,
      ];
    };
    railA = (u) => evalPiecewise(0, u);
    railB = (u) => evalPiecewise(1, u);
  } else {
    throw new UnrollError(
      'INVALID_SURFACE',
      'Ruled surface requires either (railA, railB) functions or at least 2 discrete stations.',
    );
  }

  // Evaluate area via triangulated sampling grid and Gaussian curvature using exact
  // ruled-surface identity: K(u, v) = -(det([A'(u), d(u), d'(u)])^2) / (EG - F^2)^2
  const sampleCountV = 9;
  const du = (uMax - uMin) / (sampleCountU - 1);
  const h = Math.max(1e-6 * (uMax - uMin), 1e-7);

  let areaTotal = 0;
  let maxAbsK = 0;

  const evalA: Vec3[] = [];
  const evalB: Vec3[] = [];
  for (let i = 0; i < sampleCountU; i++) {
    const u = uMin + i * du;
    const a = railA(u);
    const b = railB(u);
    if (!isFiniteVec3(a) || !isFiniteVec3(b)) {
      throw new UnrollError('INVALID_SURFACE', 'Ruled rail evaluation produced non-finite values.');
    }
    evalA.push(a);
    evalB.push(b);
  }

  for (let i = 0; i < sampleCountU - 1; i++) {
    const a0 = evalA[i]!;
    const b0 = evalB[i]!;
    const a1 = evalA[i + 1]!;
    const b1 = evalB[i + 1]!;
    const area1 = 0.5 * norm3(cross3(sub3(a1, a0), sub3(b1, a0)));
    const area2 = 0.5 * norm3(cross3(sub3(b1, a0), sub3(b0, a0)));
    areaTotal += area1 + area2;
  }

  if (areaTotal <= 1e-12) {
    throw new UnrollError('INVALID_SURFACE', 'Ruled surface has zero area.');
  }

  for (let i = 0; i < sampleCountU; i++) {
    const u = uMin + i * du;
    const uLo = Math.max(uMin, u - h);
    const uHi = Math.min(uMax, u + h);
    const span = uHi - uLo;
    if (span <= 1e-15) continue;

    const aC = evalA[i]!;
    const bC = evalB[i]!;
    const dC = sub3(bC, aC);

    const aLo = railA(uLo);
    const aHi = railA(uHi);
    const bLo = railB(uLo);
    const bHi = railB(uHi);

    const aPrime: Vec3 = [
      (aHi[0] - aLo[0]) / span,
      (aHi[1] - aLo[1]) / span,
      (aHi[2] - aLo[2]) / span,
    ];
    const dLo = sub3(bLo, aLo);
    const dHi = sub3(bHi, aHi);
    const dPrime: Vec3 = [
      (dHi[0] - dLo[0]) / span,
      (dHi[1] - dLo[1]) / span,
      (dHi[2] - dLo[2]) / span,
    ];

    const triple = dot3(aPrime, cross3(dC, dPrime));
    const tripleSq = triple * triple;

    for (let j = 0; j < sampleCountV; j++) {
      const v = j / (sampleCountV - 1);
      const sU: Vec3 = [
        aPrime[0] + v * dPrime[0],
        aPrime[1] + v * dPrime[1],
        aPrime[2] + v * dPrime[2],
      ];
      const E = dot3(sU, sU);
      const F = dot3(sU, dC);
      const G = dot3(dC, dC);
      const detI = E * G - F * F;
      if (detI < SINGULAR_METRIC_DET_EPS) {
        singularCount += 1;
        continue;
      }
      const absK = tripleSq / (detI * detI);
      if (absK > maxAbsK) {
        maxAbsK = absK;
      }
    }
  }

  if (singularCount > 0) {
    warnings.push(
      `Skipped ${String(singularCount)} near-singular ruled curvature sample(s) (EG - F^2 < 1e-10).`,
    );
  }

  const kDim = maxAbsK * areaTotal;
  const developabilityClass: DevelopabilityClass =
    kDim < DEVELOPABLE_CURVATURE_THRESHOLD ? 'developable-ruled' : 'doubly-curved';

  return {
    developabilityClass,
    maxGaussianCurvatureDimensionless: kDim,
    maxAbsGaussianCurvature: maxAbsK,
    area3DMm2: areaTotal,
    singularSampleCount: singularCount,
    warnings,
  };
}

/**
 * Compute discrete angle-defect Gaussian curvature `K_i = (2π - sum(theta_ij)) / A_mixed_i`
 * (Meyer et al. 2003 mixed Voronoi area) on interior vertices of a triangle mesh.
 */
export function classifyTriangleMesh(
  mesh: TriangulatedSurfaceMesh,
): DevelopabilityClassification {
  const { vertices3D, triangles } = mesh;
  if (vertices3D.length === 0 || vertices3D.length % 3 !== 0) {
    throw new UnrollError(
      'DEGENERATE_MESH',
      'Mesh vertices3D must be non-empty with length divisible by 3.',
    );
  }
  if (triangles.length === 0 || triangles.length % 3 !== 0) {
    throw new UnrollError(
      'DEGENERATE_MESH',
      'Mesh triangles must be non-empty with length divisible by 3.',
    );
  }

  const vertCount = vertices3D.length / 3;
  const triCount = triangles.length / 3;

  for (let i = 0; i < vertices3D.length; i++) {
    if (!Number.isFinite(vertices3D[i]!)) {
      throw new UnrollError(
        'DEGENERATE_MESH',
        `Mesh vertex coordinate at index ${String(i)} is non-finite.`,
      );
    }
  }

  const angleSum = new Float64Array(vertCount);
  const mixedArea = new Float64Array(vertCount);
  const edgeCounts = new Map<number, number>();

  const edgeKey = (a: number, b: number): number => {
    const lo = a < b ? a : b;
    const hi = a < b ? b : a;
    return lo * vertCount + hi;
  };

  let totalArea = 0;
  let singularCount = 0;

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    if (
      i0 >= vertCount ||
      i1 >= vertCount ||
      i2 >= vertCount ||
      i0 === i1 ||
      i1 === i2 ||
      i2 === i0
    ) {
      throw new UnrollError(
        'DEGENERATE_MESH',
        `Triangle ${String(t)} has invalid or duplicate vertex indices (${String(i0)}, ${String(i1)}, ${String(i2)}).`,
      );
    }

    const p0: Vec3 = [vertices3D[3 * i0]!, vertices3D[3 * i0 + 1]!, vertices3D[3 * i0 + 2]!];
    const p1: Vec3 = [vertices3D[3 * i1]!, vertices3D[3 * i1 + 1]!, vertices3D[3 * i1 + 2]!];
    const p2: Vec3 = [vertices3D[3 * i2]!, vertices3D[3 * i2 + 1]!, vertices3D[3 * i2 + 2]!];

    const e01 = sub3(p1, p0);
    const e12 = sub3(p2, p1);
    const e20 = sub3(p0, p2);

    const l01Sq = dot3(e01, e01);
    const l12Sq = dot3(e12, e12);
    const l20Sq = dot3(e20, e20);
    const l01 = Math.sqrt(l01Sq);
    const l12 = Math.sqrt(l12Sq);
    const l20 = Math.sqrt(l20Sq);

    const twoArea = norm3(cross3(e01, sub3(p2, p0)));
    if (twoArea <= 1e-12 || l01 <= 1e-12 || l12 <= 1e-12 || l20 <= 1e-12) {
      throw new UnrollError(
        'DEGENERATE_MESH',
        `Triangle ${String(t)} is degenerate (area <= 5e-13 mm² or zero-length edge).`,
      );
    }
    const triArea = 0.5 * twoArea;
    totalArea += triArea;

    // Angles at i0, i1, i2
    const cos0 = Math.max(-1, Math.min(1, dot3(e01, sub3(p2, p0)) / (l01 * l20)));
    const cos1 = Math.max(-1, Math.min(1, dot3(sub3(p0, p1), e12) / (l01 * l12)));
    const cos2 = Math.max(-1, Math.min(1, dot3(sub3(p1, p2), e20) / (l12 * l20)));

    const ang0 = Math.acos(cos0);
    const ang1 = Math.acos(cos1);
    const ang2 = Math.acos(cos2);

    angleSum[i0] = angleSum[i0]! + ang0;
    angleSum[i1] = angleSum[i1]! + ang1;
    angleSum[i2] = angleSum[i2]! + ang2;

    // Meyer et al. mixed Voronoi area contribution
    const obtuse0 = cos0 < 0;
    const obtuse1 = cos1 < 0;
    const obtuse2 = cos2 < 0;
    if (obtuse0 || obtuse1 || obtuse2) {
      mixedArea[i0] = mixedArea[i0]! + (obtuse0 ? triArea * 0.5 : triArea * 0.25);
      mixedArea[i1] = mixedArea[i1]! + (obtuse1 ? triArea * 0.5 : triArea * 0.25);
      mixedArea[i2] = mixedArea[i2]! + (obtuse2 ? triArea * 0.5 : triArea * 0.25);
    } else {
      const cot0 = dot3(e01, sub3(p2, p0)) / twoArea;
      const cot1 = dot3(sub3(p0, p1), e12) / twoArea;
      const cot2 = dot3(sub3(p1, p2), e20) / twoArea;
      mixedArea[i0] = mixedArea[i0]! + (l01Sq * cot2 + l20Sq * cot1) / 8;
      mixedArea[i1] = mixedArea[i1]! + (l12Sq * cot0 + l01Sq * cot2) / 8;
      mixedArea[i2] = mixedArea[i2]! + (l20Sq * cot1 + l12Sq * cot0) / 8;
    }

    const k01 = edgeKey(i0, i1);
    const k12 = edgeKey(i1, i2);
    const k20 = edgeKey(i2, i0);
    edgeCounts.set(k01, (edgeCounts.get(k01) ?? 0) + 1);
    edgeCounts.set(k12, (edgeCounts.get(k12) ?? 0) + 1);
    edgeCounts.set(k20, (edgeCounts.get(k20) ?? 0) + 1);
  }

  const isBoundary = new Uint8Array(vertCount);
  for (const [key, count] of edgeCounts.entries()) {
    if (count > 2) {
      throw new UnrollError(
        'NON_MANIFOLD_TOPOLOGY',
        `Non-manifold edge shared by ${String(count)} triangles.`,
      );
    }
    if (count === 1) {
      const lo = Math.floor(key / vertCount);
      const hi = key - lo * vertCount;
      isBoundary[lo] = 1;
      isBoundary[hi] = 1;
    }
  }

  let maxAbsK = 0;
  const warnings: string[] = [];

  for (let v = 0; v < vertCount; v++) {
    if (isBoundary[v] === 1) {
      continue;
    }
    const aV = mixedArea[v]!;
    if (aV <= 1e-12) {
      singularCount += 1;
      continue;
    }
    const defect = 2 * Math.PI - angleSum[v]!;
    const absK = Math.abs(defect) / aV;
    if (absK > maxAbsK) {
      maxAbsK = absK;
    }
  }

  if (singularCount > 0) {
    warnings.push(
      `Skipped ${String(singularCount)} interior mesh vertex/vertices with near-zero mixed area.`,
    );
  }

  const kDim = maxAbsK * totalArea;
  const developabilityClass: DevelopabilityClass =
    kDim < DEVELOPABLE_CURVATURE_THRESHOLD ? 'developable-ruled' : 'doubly-curved';

  return {
    developabilityClass,
    maxGaussianCurvatureDimensionless: kDim,
    maxAbsGaussianCurvature: maxAbsK,
    area3DMm2: totalArea,
    singularSampleCount: singularCount,
    warnings,
  };
}

/**
 * Tier 0 entry point: classify any supported surface input as `'exact-analytic'`,
 * `'developable-ruled'`, or `'doubly-curved'`.
 */
export function classifyDevelopability(
  input: UnrollSurfaceInput,
): DevelopabilityClassification {
  switch (input.kind) {
    case 'plane':
      return classifyPlane(input);
    case 'cylinder':
      return classifyCylinder(input);
    case 'cone':
      return classifyCone(input);
    case 'ruled':
      return classifyRuledSurface(input);
    case 'mesh':
    case undefined:
      return classifyTriangleMesh(input);
  }
}
