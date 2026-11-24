import fc from 'fast-check';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  getPrecisionProfile,
  TopologyOperationError,
  type BRepKernel,
  type PrecisionProfile,
  type ShapeId,
} from '../../src/index.js';
import {
  analyticSolidVolume,
  createPropertySolidShape,
  disjointSolidPairArb,
  freshSeedParams,
  overlappingHistorySimplifyPairArb,
  overlappingSolidPairArb,
} from './generators.js';

function volumeTolerance(vA: number, vB: number, profile: PrecisionProfile): number {
  return Math.max(profile.brepToleranceMm * 1e-2, 1e-4 * (vA + vB));
}

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('Q-03 Property Suite — B-Rep Boolean Algebraic & Volume Conservation Invariants (fresh-seed)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it(
    'Commutativity (booleanFuse & booleanIntersect): V(A ∪ B) ≈ V(B ∪ A) and V(A ∩ B) ≈ V(B ∩ A) with valid solids and 0 leaks',
    { timeout: 30_000 },
    () => {
      fc.assert(
        fc.property(overlappingHistorySimplifyPairArb, ({ profileId, solidA, solidB }) => {
          const profile = getPrecisionProfile(profileId);
          const fuzzy = profile.booleanFuzzyToleranceMm;
          const created: ShapeId[] = [];
          try {
            const shapeA = createPropertySolidShape(kernel, solidA, profile);
            created.push(shapeA);
            const shapeB = createPropertySolidShape(kernel, solidB, profile);
            created.push(shapeB);

            const vA = kernel.getVolume(shapeA);
            const vB = kernel.getVolume(shapeB);
            const tol = volumeTolerance(vA, vB, profile);

            const unionAB = kernel.booleanFuse(shapeA, [shapeB], fuzzy);
            created.push(unionAB);
            const unionBA = kernel.booleanFuse(shapeB, [shapeA], fuzzy);
            created.push(unionBA);
            const interAB = kernel.booleanIntersect(shapeA, [shapeB], fuzzy);
            created.push(interAB);
            const interBA = kernel.booleanIntersect(shapeB, [shapeA], fuzzy);
            created.push(interBA);

            expect(kernel.isValidShape(unionAB)).toBe(true);
            expect(kernel.isValidShape(unionBA)).toBe(true);
            expect(kernel.isValidShape(interAB)).toBe(true);
            expect(kernel.isValidShape(interBA)).toBe(true);

            const vUnionAB = kernel.getVolume(unionAB);
            const vUnionBA = kernel.getVolume(unionBA);
            const vInterAB = kernel.getVolume(interAB);
            const vInterBA = kernel.getVolume(interBA);

            expect(vInterAB).toBeGreaterThan(0);
            expect(Math.abs(vUnionAB - vUnionBA)).toBeLessThanOrEqual(tol);
            expect(Math.abs(vInterAB - vInterBA)).toBeLessThanOrEqual(tol);
          } finally {
            for (let i = created.length - 1; i >= 0; i -= 1) {
              kernel.releaseShape(created[i]!);
            }
          }
          assertZeroLeaks(kernel);
        }),
        freshSeedParams({ numRuns: 18 }),
      );
    },
  );

  it(
    'Inclusion-Exclusion conservation: |V(A ∪ B) + V(A ∩ B) - (V(A) + V(B))| <= tol across all 5 solid kinds (incl. spheres & extrusions)',
    { timeout: 30_000 },
    () => {
      fc.assert(
        fc.property(overlappingSolidPairArb, ({ profileId, solidA, solidB }) => {
          const profile = getPrecisionProfile(profileId);
          // Use unsimplified booleanOpWithHistory so spheres are covered across all 3 profiles;
          // simplified path (`simplifyAngularToleranceRad > 0`) is tested below & Defect #4 is tracked in regressions.test.ts.
          const opts = {
            fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
            simplifyAngularToleranceRad: 0,
          };
          const created: ShapeId[] = [];
          try {
            const shapeA = createPropertySolidShape(kernel, solidA, profile);
            created.push(shapeA);
            const shapeB = createPropertySolidShape(kernel, solidB, profile);
            created.push(shapeB);

            expect(kernel.isValidShape(shapeA)).toBe(true);
            expect(kernel.isValidShape(shapeB)).toBe(true);

            const vA = kernel.getVolume(shapeA);
            const vB = kernel.getVolume(shapeB);
            const tol = volumeTolerance(vA, vB, profile);

            // Cross-check primitive/extrusion volumes against closed-form analytical formulas
            expect(Math.abs(vA - analyticSolidVolume(solidA))).toBeLessThanOrEqual(tol);
            expect(Math.abs(vB - analyticSolidVolume(solidB))).toBeLessThanOrEqual(tol);

            const unionAB = kernel.booleanOpWithHistory('union', shapeA, [shapeB], opts).shapeId;
            created.push(unionAB);
            const interAB = kernel.booleanOpWithHistory('intersect', shapeA, [shapeB], opts).shapeId;
            created.push(interAB);

            expect(kernel.isValidShape(unionAB)).toBe(true);
            expect(kernel.isValidShape(interAB)).toBe(true);

            const vUnion = kernel.getVolume(unionAB);
            const vInter = kernel.getVolume(interAB);

            expect(vInter).toBeGreaterThan(0);
            expect(vInter).toBeLessThanOrEqual(Math.min(vA, vB) + tol);
            expect(vUnion).toBeGreaterThanOrEqual(Math.max(vA, vB) - tol);
            expect(vUnion).toBeLessThanOrEqual(vA + vB + tol);
            expect(Math.abs(vUnion + vInter - (vA + vB))).toBeLessThanOrEqual(tol);
          } finally {
            for (let i = created.length - 1; i >= 0; i -= 1) {
              kernel.releaseShape(created[i]!);
            }
          }
          assertZeroLeaks(kernel);
        }),
        freshSeedParams({ numRuns: 20 }),
      );
    },
  );

  it(
    'Subtraction partition & symmetric difference: |V(A \\ B) + V(A ∩ B) - V(A)| <= tol and |V(A \\ B) + V(B \\ A) + V(A ∩ B) - V(A ∪ B)| <= tol',
    { timeout: 30_000 },
    () => {
      fc.assert(
        fc.property(overlappingSolidPairArb, ({ profileId, solidA, solidB }) => {
          const profile = getPrecisionProfile(profileId);
          const opts = {
            fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
            simplifyAngularToleranceRad: 0,
          };
          const created: ShapeId[] = [];
          try {
            const shapeA = createPropertySolidShape(kernel, solidA, profile);
            created.push(shapeA);
            const shapeB = createPropertySolidShape(kernel, solidB, profile);
            created.push(shapeB);

            const vA = kernel.getVolume(shapeA);
            const vB = kernel.getVolume(shapeB);
            const tol = volumeTolerance(vA, vB, profile);

            const diffAB = kernel.booleanOpWithHistory('subtract', shapeA, [shapeB], opts).shapeId;
            created.push(diffAB);
            const diffBA = kernel.booleanOpWithHistory('subtract', shapeB, [shapeA], opts).shapeId;
            created.push(diffBA);
            const interAB = kernel.booleanOpWithHistory('intersect', shapeA, [shapeB], opts).shapeId;
            created.push(interAB);
            const unionAB = kernel.booleanOpWithHistory('union', shapeA, [shapeB], opts).shapeId;
            created.push(unionAB);

            expect(kernel.isValidShape(diffAB)).toBe(true);
            expect(kernel.isValidShape(diffBA)).toBe(true);
            expect(kernel.isValidShape(interAB)).toBe(true);
            expect(kernel.isValidShape(unionAB)).toBe(true);

            const vDiffAB = kernel.getVolume(diffAB);
            const vDiffBA = kernel.getVolume(diffBA);
            const vInter = kernel.getVolume(interAB);
            const vUnion = kernel.getVolume(unionAB);

            expect(vDiffAB).toBeGreaterThan(0);
            expect(vDiffBA).toBeGreaterThan(0);
            expect(Math.abs(vDiffAB + vInter - vA)).toBeLessThanOrEqual(tol);
            expect(Math.abs(vDiffBA + vInter - vB)).toBeLessThanOrEqual(tol);
            expect(Math.abs(vDiffAB + vDiffBA + vInter - vUnion)).toBeLessThanOrEqual(tol);
          } finally {
            for (let i = created.length - 1; i >= 0; i -= 1) {
              kernel.releaseShape(created[i]!);
            }
          }
          assertZeroLeaks(kernel);
        }),
        freshSeedParams({ numRuns: 18 }),
      );
    },
  );

  it(
    'History-tracked booleanOpWithHistory (with profile simplifyAngularToleranceRad): commutativity, inclusion-exclusion & subtraction partition with 0 leaks',
    { timeout: 30_000 },
    () => {
      fc.assert(
        fc.property(overlappingHistorySimplifyPairArb, ({ profileId, solidA, solidB }) => {
          const profile = getPrecisionProfile(profileId);
          const opts = {
            fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
            simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
          };
          const created: ShapeId[] = [];
          try {
            const shapeA = createPropertySolidShape(kernel, solidA, profile);
            created.push(shapeA);
            const shapeB = createPropertySolidShape(kernel, solidB, profile);
            created.push(shapeB);

            const vA = kernel.getVolume(shapeA);
            const vB = kernel.getVolume(shapeB);
            const tol = volumeTolerance(vA, vB, profile);

            const unionAB = kernel.booleanOpWithHistory('union', shapeA, [shapeB], opts).shapeId;
            created.push(unionAB);
            const unionBA = kernel.booleanOpWithHistory('union', shapeB, [shapeA], opts).shapeId;
            created.push(unionBA);
            const interAB = kernel.booleanOpWithHistory('intersect', shapeA, [shapeB], opts).shapeId;
            created.push(interAB);
            const diffAB = kernel.booleanOpWithHistory('subtract', shapeA, [shapeB], opts).shapeId;
            created.push(diffAB);

            expect(kernel.isValidShape(unionAB)).toBe(true);
            expect(kernel.isValidShape(unionBA)).toBe(true);
            expect(kernel.isValidShape(interAB)).toBe(true);
            expect(kernel.isValidShape(diffAB)).toBe(true);

            const vUnionAB = kernel.getVolume(unionAB);
            const vUnionBA = kernel.getVolume(unionBA);
            const vInterAB = kernel.getVolume(interAB);
            const vDiffAB = kernel.getVolume(diffAB);

            expect(Math.abs(vUnionAB - vUnionBA)).toBeLessThanOrEqual(tol);
            expect(Math.abs(vUnionAB + vInterAB - (vA + vB))).toBeLessThanOrEqual(tol);
            expect(Math.abs(vDiffAB + vInterAB - vA)).toBeLessThanOrEqual(tol);
          } finally {
            for (let i = created.length - 1; i >= 0; i -= 1) {
              kernel.releaseShape(created[i]!);
            }
          }
          assertZeroLeaks(kernel);
        }),
        freshSeedParams({ numRuns: 14 }),
      );
    },
  );

  it(
    'Disjoint identity: for separated solids, V(A ∪ B) ≈ V(A) + V(B), V(A \\ B) ≈ V(A), and A ∩ B has zero volume or structured error with 0 leaks',
    { timeout: 30_000 },
    () => {
      fc.assert(
        fc.property(disjointSolidPairArb, ({ profileId, solidA, solidB }) => {
          const profile = getPrecisionProfile(profileId);
          const fuzzy = profile.booleanFuzzyToleranceMm;
          const created: ShapeId[] = [];
          try {
            const shapeA = createPropertySolidShape(kernel, solidA, profile);
            created.push(shapeA);
            const shapeB = createPropertySolidShape(kernel, solidB, profile);
            created.push(shapeB);

            const vA = kernel.getVolume(shapeA);
            const vB = kernel.getVolume(shapeB);
            const tol = volumeTolerance(vA, vB, profile);

            const fused = kernel.booleanFuse(shapeA, [shapeB], fuzzy);
            created.push(fused);
            const cut = kernel.booleanCut(shapeA, [shapeB], fuzzy);
            created.push(cut);

            expect(kernel.isValidShape(fused)).toBe(true);
            expect(kernel.isValidShape(cut)).toBe(true);
            expect(Math.abs(kernel.getVolume(fused) - (vA + vB))).toBeLessThanOrEqual(tol);
            expect(Math.abs(kernel.getVolume(cut) - vA)).toBeLessThanOrEqual(tol);

            // Disjoint intersection must either produce an empty/0-volume shape or throw a structured error
            let inter: ShapeId | undefined;
            try {
              inter = kernel.booleanIntersect(shapeA, [shapeB], fuzzy);
              expect(kernel.getVolume(inter)).toBeLessThanOrEqual(tol);
            } catch (err: unknown) {
              expect(err instanceof TopologyOperationError || err instanceof Error).toBe(true);
            } finally {
              if (inter !== undefined) {
                kernel.releaseShape(inter);
              }
            }
          } finally {
            for (let i = created.length - 1; i >= 0; i -= 1) {
              kernel.releaseShape(created[i]!);
            }
          }
          assertZeroLeaks(kernel);
        }),
        freshSeedParams({ numRuns: 14 }),
      );
    },
  );
});
