/**
 * Subpath barrel for the headless 3-tier 3D-to-2D surface unrolling & flattening engine (`M4.2`).
 *
 * Exports:
 * - Unified `unrollSurface` dispatcher (Tier 0 -> Tier 1/2/3)
 * - Tier 0 dimensionless developability classifier (`classifyDevelopability`)
 * - Tier 1 exact closed-form analytic unrolling (`unrollAnalyticSurface`, `createConeFrustumInput`)
 * - Tier 2 developable ruled-strip rigid hinge unfolding (`unrollRuledSurface`)
 * - Tier 3 doubly-curved `Squish` LSCM + Asymmetric ARAP solver (`squishSurface`)
 * - Self-contained pure-TS sparse `LDL^T` + RCM solver (`sparse-ldl.ts`)
 * - `OR-13` hide material -> flatten preset hook (`resolveHideFlattenPreset`, `validateStrainAgainstHidePreset`)
 * - Barycentric `SquishBack` 2D-to-3D & 3D-to-2D mapping (`squishBackPoint`, `squishBackCurve`, `project3DPointToFlat`)
 */

import { unrollAnalyticSurface } from './analytic-unroll.js';
import { classifyDevelopability } from './developability.js';
import { unrollRuledSurface } from './ruled-unroll.js';
import { squishSurface } from './squish-solver.js';
import {
  UnrollError,
  type TriangulatedSurfaceMesh,
  type UnrollOptions,
  type UnrollResult,
  type UnrollSurfaceInput,
} from './unroll-schema.js';

/**
 * Unified 3-tier 3D-to-2D surface unrolling & flattening entry point (`M4.2`).
 *
 * Routes automatically via Tier 0 dimensionless Gaussian curvature classification:
 * - `'exact-analytic'` -> Tier 1 closed-form plane/cylinder/cone unrolling (`U-03`)
 * - `'developable-ruled'` -> Tier 2 adaptive ruled-strip rigid hinge unfolding (`U-03`)
 * - `'doubly-curved'` -> Tier 3 LSCM + Asymmetric ARAP `Squish` (`U-04`, `U-05`)
 */
export function unrollSurface(
  input: UnrollSurfaceInput,
  options: UnrollOptions = {},
): UnrollResult {
  const mode = options.mode ?? 'auto';
  const classification = classifyDevelopability(input);

  if (mode === 'squish-lscm-arap') {
    if (input.kind === 'plane' || input.kind === 'cylinder' || input.kind === 'cone') {
      const seed = unrollAnalyticSurface(input, options);
      const mesh: TriangulatedSurfaceMesh = {
        kind: 'mesh',
        patternId: options.patternId ?? input.patternId,
        vertices3D: seed.correspondence.vertices3D,
        triangles: seed.correspondence.triangles,
        grainDirection3D: options.grainDirection3D ?? input.grainDirection3D,
      };
      return squishSurface(mesh, options);
    }
    if (input.kind === 'ruled') {
      const seed = unrollRuledSurface(input, options);
      const mesh: TriangulatedSurfaceMesh = {
        kind: 'mesh',
        patternId: options.patternId ?? input.patternId,
        vertices3D: seed.correspondence.vertices3D,
        triangles: seed.correspondence.triangles,
        grainDirection3D: options.grainDirection3D ?? input.grainDirection3D,
      };
      return squishSurface(mesh, options);
    }
    return squishSurface(input, options);
  }

  if (input.kind === 'plane' || input.kind === 'cylinder' || input.kind === 'cone') {
    return unrollAnalyticSurface(input, options);
  }

  if (input.kind === 'ruled') {
    if (classification.developabilityClass === 'doubly-curved') {
      if (mode === 'unroll-exact') {
        throw new UnrollError(
          'INVALID_SURFACE',
          `Ruled surface is doubly-curved (K_tilde_max = ${classification.maxGaussianCurvatureDimensionless.toExponential(3)} >= 1e-3) and cannot be exact-unrolled; use mode "auto" or "squish-lscm-arap".`,
        );
      }
      // Discretize ruled surface and hand off to Tier 3 Squish
      const strip = unrollRuledSurface(input, options);
      const mesh: TriangulatedSurfaceMesh = {
        kind: 'mesh',
        patternId: options.patternId ?? input.patternId,
        vertices3D: strip.correspondence.vertices3D,
        triangles: strip.correspondence.triangles,
        grainDirection3D: options.grainDirection3D ?? input.grainDirection3D,
      };
      return squishSurface(mesh, options);
    }
    return unrollRuledSurface(input, options);
  }

  // Triangulated surface mesh input
  if (mode === 'unroll-exact' && classification.developabilityClass === 'doubly-curved') {
    throw new UnrollError(
      'INVALID_SURFACE',
      `Mesh is doubly-curved (K_tilde_max = ${classification.maxGaussianCurvatureDimensionless.toExponential(3)} >= 1e-3) and cannot be exact-unrolled; use mode "auto" or "squish-lscm-arap".`,
    );
  }

  return squishSurface(input, options);
}

export * from './unroll-schema.js';
export * from './sparse-ldl.js';
export * from './developability.js';
export * from './analytic-unroll.js';
export * from './ruled-unroll.js';
export * from './squish-solver.js';
export * from './hide-flatten-preset.js';
export * from './squish-back.js';
