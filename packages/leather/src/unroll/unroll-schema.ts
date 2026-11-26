/**
 * Core data contracts, elasticity presets, and structured error types for the
 * headless 3-tier 3D-to-2D surface unrolling & flattening engine (`M4.2`).
 *
 * Strictly pure TypeScript (zero DOM, Three.js, or `occt-wasm` imports).
 * All coordinates are canonical IEEE-754 double-precision millimeters (`mm`),
 * right-handed Z-up (`+X` Right, `+Y` Back, `+Z` Up).
 */

import type { PrecisionProfileId, Vec2, Vec3 } from '@sjcad/kernel';

/** Structured error codes emitted by the unrolling & flattening engine. */
export type UnrollErrorCode =
  | 'INVALID_SURFACE'
  | 'DEGENERATE_MESH'
  | 'NON_MANIFOLD_TOPOLOGY'
  | 'CONVERGENCE_FAILED'
  | 'OUT_OF_DOMAIN'
  | 'INVALID_WEIGHTS';

/** Structured error thrown on degenerate geometry, invalid topology, or out-of-domain queries. */
export class UnrollError extends RangeError {
  readonly code: UnrollErrorCode;

  constructor(code: UnrollErrorCode, message: string) {
    super(message);
    this.name = 'UnrollError';
    this.code = code;
  }
}

/** Scale-invariant Gaussian curvature developability class (ADR 006 §2, R2 §4.2). */
export type DevelopabilityClass = 'exact-analytic' | 'developable-ruled' | 'doubly-curved';

/** User-selectable flattening strategy. */
export type FlattenAlgorithmMode = 'auto' | 'unroll-exact' | 'squish-lscm-arap';

/** Concrete algorithm executed to produce an `UnrollResult`. */
export type UnrollAlgorithmUsed =
  | 'analytic-plane'
  | 'analytic-cylinder'
  | 'analytic-cone'
  | 'ruling-hinge'
  | 'lscm-arap';

/** ADR 006 / Rhino `Squish` elasticity presets for doubly-curved flattening (`U-05`). */
export type SquishElasticityPreset =
  | 'rigid'
  | 'leather-vegtan'
  | 'leather-chrome'
  | 'stretch-only'
  | 'compress-only'
  | 'custom';

/** Asymmetric stretch/compression weights and solver convergence controls. */
export interface SquishElasticityWeights {
  readonly interiorStretchWeight: number;
  readonly interiorCompressWeight: number;
  readonly boundaryStretchWeight: number;
  readonly boundaryCompressWeight: number;
  readonly maxIterations: number;
  readonly convergenceDeltaMm: number;
}

/** Built-in ADR 006 §2 `Squish` elasticity presets (`U-05`). */
export const SQUISH_ELASTICITY_PRESETS: Readonly<
  Record<Exclude<SquishElasticityPreset, 'custom'>, SquishElasticityWeights>
> = Object.freeze({
  rigid: Object.freeze({
    interiorStretchWeight: 1.0,
    interiorCompressWeight: 1.0,
    boundaryStretchWeight: 1.0,
    boundaryCompressWeight: 1.0,
    maxIterations: 40,
    convergenceDeltaMm: 1e-4,
  }),
  'leather-vegtan': Object.freeze({
    interiorStretchWeight: 4.0,
    interiorCompressWeight: 1.0,
    boundaryStretchWeight: 6.0,
    boundaryCompressWeight: 2.0,
    maxIterations: 50,
    convergenceDeltaMm: 1e-4,
  }),
  'leather-chrome': Object.freeze({
    interiorStretchWeight: 1.5,
    interiorCompressWeight: 2.0,
    boundaryStretchWeight: 2.5,
    boundaryCompressWeight: 3.0,
    maxIterations: 50,
    convergenceDeltaMm: 1e-4,
  }),
  'stretch-only': Object.freeze({
    interiorStretchWeight: 1.0,
    interiorCompressWeight: 100.0,
    boundaryStretchWeight: 1.0,
    boundaryCompressWeight: 100.0,
    maxIterations: 80,
    convergenceDeltaMm: 1e-4,
  }),
  'compress-only': Object.freeze({
    interiorStretchWeight: 100.0,
    interiorCompressWeight: 1.0,
    boundaryStretchWeight: 100.0,
    boundaryCompressWeight: 1.0,
    maxIterations: 80,
    convergenceDeltaMm: 1e-4,
  }),
});

/** Right-handed 3D coordinate frame in canonical millimeters. */
export interface SurfaceFrame3D {
  readonly origin: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly zAxis: Vec3;
}

/** Named boundary edge polyline defined in 3D space (for planar surfaces). */
export interface BoundaryEdge3DInput {
  readonly edgeId: string;
  readonly points3D: readonly Vec3[];
}

/** Named boundary edge polyline defined in surface `(u, v)` parameter space. */
export interface UVTrimEdge {
  readonly edgeId: string;
  readonly pointsUV: readonly Vec2[];
}

/** Tier 1 analytic plane input. */
export interface AnalyticPlaneInput {
  readonly kind: 'plane';
  readonly patternId?: string | undefined;
  readonly origin: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly uMin?: number | undefined;
  readonly uMax?: number | undefined;
  readonly vMin?: number | undefined;
  readonly vMax?: number | undefined;
  readonly outerBoundary3D?: readonly BoundaryEdge3DInput[] | undefined;
  readonly innerHoles3D?: readonly (readonly BoundaryEdge3DInput[])[] | undefined;
  readonly outerBoundaryUV?: readonly UVTrimEdge[] | undefined;
  readonly innerHolesUV?: readonly (readonly UVTrimEdge[])[] | undefined;
  readonly grainDirection3D?: Vec3 | undefined;
  readonly sampleCountU?: number | undefined;
  readonly sampleCountV?: number | undefined;
}

/** Tier 1 analytic cylinder input: `S(u, v) = origin + R*(cos(u)*xAxis + sin(u)*yAxis) + v*zAxis`. */
export interface AnalyticCylinderInput {
  readonly kind: 'cylinder';
  readonly patternId?: string | undefined;
  readonly radius: number;
  readonly frame: SurfaceFrame3D;
  /** Angular parameter bounds in radians (`uMax > uMin`, `uMax - uMin <= 2π`). */
  readonly uMin: number;
  readonly uMax: number;
  /** Axial height parameter bounds in mm (`vMax > vMin`). */
  readonly vMin: number;
  readonly vMax: number;
  readonly outerBoundaryUV?: readonly UVTrimEdge[] | undefined;
  readonly innerHolesUV?: readonly (readonly UVTrimEdge[])[] | undefined;
  readonly grainDirection3D?: Vec3 | undefined;
  readonly sampleCountU?: number | undefined;
  readonly sampleCountV?: number | undefined;
}

/**
 * Tier 1 analytic cone / frustum input:
 * `rho(v) = refRadius / sin(semiAngleRad) + v`,
 * `r(v) = rho(v) * sin(semiAngleRad) = refRadius + v * sin(semiAngleRad)`,
 * `S(u, v) = origin + r(v)*(cos(u)*xAxis + sin(u)*yAxis) + (v*cos(semiAngleRad))*zAxis`.
 */
export interface AnalyticConeInput {
  readonly kind: 'cone';
  readonly patternId?: string | undefined;
  /** Cone radius at `v = 0` in mm (`>= 0`). */
  readonly refRadius: number;
  /** Cone half-apex angle in radians, strictly in `(0, π/2)`. */
  readonly semiAngleRad: number;
  readonly frame: SurfaceFrame3D;
  /** Angular parameter bounds in radians (`uMax > uMin`, `uMax - uMin <= 2π`). */
  readonly uMin: number;
  readonly uMax: number;
  /** Slant generator parameter bounds in mm (`vMax > vMin`, with `rho(v) > 0` everywhere). */
  readonly vMin: number;
  readonly vMax: number;
  readonly outerBoundaryUV?: readonly UVTrimEdge[] | undefined;
  readonly innerHolesUV?: readonly (readonly UVTrimEdge[])[] | undefined;
  readonly grainDirection3D?: Vec3 | undefined;
  readonly sampleCountU?: number | undefined;
  readonly sampleCountV?: number | undefined;
}

/** Tier 2 ruled surface input: either continuous parametric rail curves or discrete ruling stations. */
export interface RuledSurfaceInput {
  readonly kind: 'ruled';
  readonly patternId?: string | undefined;
  /** Parametric rail curve at `v = 0` over `[uMin, uMax]`. */
  readonly railA?: ((u: number) => Vec3) | undefined;
  /** Parametric rail curve at `v = 1` over `[uMin, uMax]`. */
  readonly railB?: ((u: number) => Vec3) | undefined;
  readonly uMin?: number | undefined;
  readonly uMax?: number | undefined;
  /** Discrete ruling station pairs `[A_i, B_i]` (used when `railA`/`railB` are not provided). */
  readonly stations?: readonly (readonly [Vec3, Vec3])[] | undefined;
  /** True when the ruled surface forms a closed sleeve whose `uMin` and `uMax` edges meet at a seam. */
  readonly isClosedU?: boolean | undefined;
  /** Optional trimmed outer boundary in `(u, v)` space (`v ∈ [0, 1]`). */
  readonly outerBoundaryUV?: readonly UVTrimEdge[] | undefined;
  /** Optional interior holes in `(u, v)` space (`v ∈ [0, 1]`). */
  readonly innerHolesUV?: readonly (readonly UVTrimEdge[])[] | undefined;
  readonly grainDirection3D?: Vec3 | undefined;
  /** Initial uniform sampling divisions before adaptive sagitta refinement. */
  readonly initialSubdivisions?: number | undefined;
}

/** Tier 3 (or general discrete) triangulated surface mesh input. */
export interface TriangulatedSurfaceMesh {
  readonly kind?: 'mesh' | undefined;
  readonly patternId?: string | undefined;
  /** Flat array of 3D vertex coordinates `[x0, y0, z0, ...]` in mm (`length = 3 * V`). */
  readonly vertices3D: Float64Array;
  /** Flat array of 0-based triangle vertex indices `[i0, j0, k0, ...]` (`length = 3 * T`). */
  readonly triangles: Uint32Array;
  /** Optional explicit boundary edges (vertex index pairs). */
  readonly boundaryEdges?: readonly (readonly [number, number])[] | undefined;
  /** Optional explicit seam-cut edges (vertex index pairs) to slice before flattening. */
  readonly seamEdges?: readonly (readonly [number, number])[] | undefined;
  readonly grainDirection3D?: Vec3 | undefined;
}

/** Union of all supported headless unroll surface inputs. */
export type UnrollSurfaceInput =
  | AnalyticPlaneInput
  | AnalyticCylinderInput
  | AnalyticConeInput
  | RuledSurfaceInput
  | TriangulatedSurfaceMesh;

/** Options controlling unroll classification, tolerance, elasticity, and seam slicing. */
export interface UnrollOptions {
  readonly mode?: FlattenAlgorithmMode | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  readonly elasticityPreset?: SquishElasticityPreset | undefined;
  readonly customWeights?: SquishElasticityWeights | undefined;
  readonly chordDeflectionMm?: number | undefined;
  readonly autoCutSeams?: boolean | undefined;
  readonly maxAcceptableStrainPct?: number | undefined;
  readonly patternId?: string | undefined;
  readonly grainDirection3D?: Vec3 | undefined;
}

/** Per-edge 2D unrolled boundary report with exact 3D-vs-2D length telemetry (`U-03` `BEAT`). */
export interface UnrolledBoundaryEdge2D {
  readonly edgeId: string;
  /** 2D polyline in canonical mm on the XY pattern plane (`Z = 0`). */
  readonly points: readonly Vec2[];
  readonly length3DMm: number;
  readonly length2DMm: number;
  readonly lengthErrorMm: number;
  readonly lengthErrorPct: number;
  /** True when this edge was created by slicing a cut seam (paired with `twinEdgeId`). */
  readonly isSeamCut: boolean;
  readonly twinEdgeId?: string | undefined;
}

/** Full surface strain & geometric fidelity metrics emitted by all 3 tiers. */
export interface UnrollStrainMetrics {
  readonly developabilityClass: DevelopabilityClass;
  readonly algorithmUsed: UnrollAlgorithmUsed;
  readonly maxGaussianCurvatureDimensionless: number;
  readonly area3DMm2: number;
  readonly area2DMm2: number;
  readonly areaDeltaPct: number;
  readonly maxBoundaryEdgeErrorMm: number;
  readonly maxBoundaryEdgeErrorPct: number;
  readonly rmsEdgeErrorMm: number;
  /** Per-triangle principal max stretch (`sigma1 - 1`), length = `triangleCount`. */
  readonly perTriangleMaxStretch: Float32Array;
  /** Per-triangle principal min stretch / compression (`sigma2 - 1`), length = `triangleCount`. */
  readonly perTriangleMinStretch: Float32Array;
  /** Per-triangle areal strain (`sigma1 * sigma2 - 1`), length = `triangleCount`. */
  readonly perTriangleArealStrain: Float32Array;
  /** Maximum positive linear stretch across triangles in percent (`>= 0`). */
  readonly maxLinearStretchPct: number;
  /** Maximum negative linear compression magnitude across triangles in percent (`>= 0`). */
  readonly maxLinearCompressionPct: number;
  /** Maximum absolute areal strain across triangles in percent (`>= 0`). */
  readonly maxArealStrainPct: number;
  /** Number of triangles with `det(J_t) <= 0` (MUST be `0` for valid cuttable patterns). */
  readonly invertedTriangleCount: number;
}

/** Optional exact analytic inverse metadata attached by Tier 1 surfaces for machine-precision `SquishBack`. */
export type AnalyticInverseDescriptor =
  | {
      readonly kind: 'plane';
      readonly origin: Vec3;
      readonly xAxis: Vec3;
      readonly yAxis: Vec3;
      readonly zAxis: Vec3;
      readonly isTrimmed: boolean;
      readonly uMin: number;
      readonly uMax: number;
      readonly vMin: number;
      readonly vMax: number;
    }
  | {
      readonly kind: 'cylinder';
      readonly radius: number;
      readonly frame: SurfaceFrame3D;
      readonly isTrimmed: boolean;
      readonly uMin: number;
      readonly uMax: number;
      readonly vMin: number;
      readonly vMax: number;
    }
  | {
      readonly kind: 'cone';
      readonly refRadius: number;
      readonly semiAngleRad: number;
      readonly frame: SurfaceFrame3D;
      readonly isTrimmed: boolean;
      readonly uMin: number;
      readonly uMax: number;
      readonly vMin: number;
      readonly vMax: number;
    };

/** Barycentric correspondence table enabling 2D -> 3D `SquishBack` and 3D -> 2D projection (`U-06`). */
export interface SurfaceCorrespondenceMap {
  readonly vertices3D: Float64Array;
  readonly vertices2D: Float64Array;
  readonly triangles: Uint32Array;
  readonly seamVertexPairs: readonly (readonly [number, number])[];
  readonly analyticInverse?: AnalyticInverseDescriptor | undefined;
}

/** Axis-aligned 2D bounding box in canonical mm. */
export interface BoundingBox2D {
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Complete output of 3D-to-2D surface unrolling or `Squish` flattening. */
export interface UnrollResult {
  readonly patternId: string;
  readonly outerBoundary: readonly UnrolledBoundaryEdge2D[];
  readonly innerHoles: readonly (readonly UnrolledBoundaryEdge2D[])[];
  readonly grainAngle2DRad: number;
  readonly boundingBox2D: BoundingBox2D;
  readonly strain: UnrollStrainMetrics;
  readonly correspondence: SurfaceCorrespondenceMap;
  readonly warnings: readonly string[];
}

/** Validate and resolve `SquishElasticityWeights` from preset or custom weights. */
export function resolveSquishWeights(
  preset: SquishElasticityPreset,
  customWeights?: SquishElasticityWeights | undefined,
): SquishElasticityWeights {
  if (preset !== 'custom') {
    return SQUISH_ELASTICITY_PRESETS[preset];
  }
  if (customWeights === undefined) {
    throw new UnrollError(
      'INVALID_WEIGHTS',
      'customWeights must be provided when elasticityPreset is "custom".',
    );
  }
  const fields: readonly [string, number][] = [
    ['interiorStretchWeight', customWeights.interiorStretchWeight],
    ['interiorCompressWeight', customWeights.interiorCompressWeight],
    ['boundaryStretchWeight', customWeights.boundaryStretchWeight],
    ['boundaryCompressWeight', customWeights.boundaryCompressWeight],
  ];
  for (const [name, value] of fields) {
    if (!Number.isFinite(value) || value < 0) {
      throw new UnrollError(
        'INVALID_WEIGHTS',
        `${name} must be a finite non-negative number; received ${String(value)}.`,
      );
    }
  }
  if (
    customWeights.interiorStretchWeight + customWeights.interiorCompressWeight <= 0 ||
    customWeights.boundaryStretchWeight + customWeights.boundaryCompressWeight <= 0
  ) {
    throw new UnrollError(
      'INVALID_WEIGHTS',
      'Stretch and compression weights cannot both be zero.',
    );
  }
  if (
    !Number.isInteger(customWeights.maxIterations) ||
    customWeights.maxIterations < 1 ||
    customWeights.maxIterations > 2000
  ) {
    throw new UnrollError(
      'INVALID_WEIGHTS',
      `maxIterations must be an integer in [1, 2000]; received ${String(customWeights.maxIterations)}.`,
    );
  }
  if (
    !Number.isFinite(customWeights.convergenceDeltaMm) ||
    customWeights.convergenceDeltaMm <= 0
  ) {
    throw new UnrollError(
      'INVALID_WEIGHTS',
      `convergenceDeltaMm must be positive and finite; received ${String(customWeights.convergenceDeltaMm)}.`,
    );
  }
  return customWeights;
}
