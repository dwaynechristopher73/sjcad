/**
 * =============================================================================
 * SJ Cad — Permanent Property-Based Regression Suite (ADR 013 §4 / Q-03)
 * =============================================================================
 *
 * MANDATORY GOVERNANCE RULE:
 * Every failing seed discovered during local or CI runs of `sketch-solver.prop.test.ts`
 * or `booleans.prop.test.ts` MUST be permanently recorded in this file as a deterministic
 * fixed-seed replay (`{ seed, path, endOnFailure: true }`) or minimized explicit fixture
 * BEFORE the corresponding bug fix merges to `main`.
 *
 * Replay any fresh-seed failure locally via:
 *   SJCAD_FC_SEED=<seed> SJCAD_FC_PATH=<path> npm run test --workspace=@sjcad/kernel
 *
 * Never remove a recorded regression entry or weaken its assertion tolerance.
 * =============================================================================
 */

import fc from 'fast-check';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createDoglegSketchSolver,
  createOcctWasmKernel,
  getPrecisionProfile,
  type BRepKernel,
  type PrecisionProfileId,
  type ShapeId,
} from '../../src/index.js';
import {
  analyticSolidVolume,
  buildPerturbedSketchCase,
  buildSe2InvariantSketchCase,
  createPropertySolidShape,
  maxPointDisplacement,
  maxRadiusDifference,
  overlappingSolidPairArb,
  profileScaleFor,
  scaleSketchUniform,
  se2SketchCaseSpecArb,
  shuffleWithSeed,
  sketchCaseSpecArb,
  transformSketchSe2,
} from './generators.js';

describe('Q-03 Permanent Property Regression Harness (deterministic { seed, path, endOnFailure } replays)', () => {
  const solver = createDoglegSketchSolver();
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('Replay harness determinism: identical { seed, path, endOnFailure: true } generates bit-identical inputs across runs', () => {
    const capture = (seed: number, path: string): readonly unknown[] => {
      const seen: unknown[] = [];
      fc.assert(
        fc.property(sketchCaseSpecArb, (spec) => {
          seen.push(spec);
        }),
        { seed, path, numRuns: 1, endOnFailure: true },
      );
      return seen;
    };

    const runA = capture(104729, '0');
    const runB = capture(104729, '0');
    expect(runA).toHaveLength(1);
    expect(runA).toEqual(runB);
  });

  it('Boundary Fixture #1 (Sketch SE(2) rigid-body rotation + translation replay, seed=104729 path="0")', () => {
    fc.assert(
      fc.property(
        se2SketchCaseSpecArb,
        fc.double({ min: -25, max: 25, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: -25, max: 25, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: -Math.PI, max: Math.PI, noNaN: true, noDefaultInfinity: true }),
        (spec, dxFactor, dyFactor, thetaRad) => {
          const sketch = buildSe2InvariantSketchCase(spec.archetype, spec.profileId, spec.rngSeed);
          const profile = getPrecisionProfile(spec.profileId);
          const dx = dxFactor * sketch.scale;
          const dy = dyFactor * sketch.scale;

          const base = solver.solve(sketch.entities, sketch.constraints, { profile });
          expect(base.converged).toBe(true);
          expect(base.status).toBe('fully_constrained');

          const rigid = transformSketchSe2(sketch.entities, sketch.constraints, dx, dy, thetaRad);
          const solved = solver.solve(rigid.entities, rigid.constraints, { profile });
          expect(solved.converged).toBe(true);
          expect(solved.status).toBe('fully_constrained');
          expect(solved.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

          const expected = transformSketchSe2(
            base.entities,
            sketch.constraints,
            dx,
            dy,
            thetaRad,
          ).entities;
          expect(maxPointDisplacement(solved.entities, expected)).toBeLessThanOrEqual(
            profile.solverToleranceMm * 50,
          );
          expect(maxRadiusDifference(solved.entities, base.entities)).toBeLessThanOrEqual(
            profile.solverToleranceMm * 50,
          );
        },
      ),
      { seed: 104729, path: '0', numRuns: 1, endOnFailure: true },
    );
  });

  it('Boundary Fixture #2 (Sketch scale equivariance + constraint shuffle replay, seed=20261124 path="0")', () => {
    fc.assert(
      fc.property(
        sketchCaseSpecArb,
        fc.double({ min: 0.25, max: 4.0, noNaN: true, noDefaultInfinity: true }),
        fc.integer({ min: 1, max: 0x7fff_ffff }),
        (spec, k, permSeed) => {
          const sketch = buildPerturbedSketchCase(spec.archetype, spec.profileId, spec.rngSeed);
          const profile = getPrecisionProfile(spec.profileId);

          const base = solver.solve(sketch.entities, sketch.constraints, { profile });
          expect(base.converged).toBe(true);

          const scaled = scaleSketchUniform(sketch.entities, sketch.constraints, k);
          const shuffledConstraints = shuffleWithSeed(scaled.constraints, permSeed);
          const solved = solver.solve(scaled.entities, shuffledConstraints, { profile });

          expect(solved.converged).toBe(true);
          expect(solved.status).toBe('fully_constrained');
          expect(solved.dof).toBe(0);
          expect(solved.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

          const expected = scaleSketchUniform(base.entities, sketch.constraints, k).entities;
          expect(maxPointDisplacement(solved.entities, expected)).toBeLessThanOrEqual(
            Math.max(1, k) * profile.solverToleranceMm * 25,
          );
        },
      ),
      { seed: 20261124, path: '0', numRuns: 1, endOnFailure: true },
    );
  });

  it('Boundary Fixture #3 (B-Rep boolean inclusion-exclusion & subtraction-partition replay, seed=314159265 path="0", P-13 0 leaks)', () => {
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
          const tol = Math.max(profile.brepToleranceMm * 1e-2, 1e-4 * (vA + vB));

          expect(Math.abs(vA - analyticSolidVolume(solidA))).toBeLessThanOrEqual(tol);
          expect(Math.abs(vB - analyticSolidVolume(solidB))).toBeLessThanOrEqual(tol);

          const unionAB = kernel.booleanOpWithHistory('union', shapeA, [shapeB], opts).shapeId;
          created.push(unionAB);
          const interAB = kernel.booleanOpWithHistory('intersect', shapeA, [shapeB], opts).shapeId;
          created.push(interAB);
          const diffAB = kernel.booleanOpWithHistory('subtract', shapeA, [shapeB], opts).shapeId;
          created.push(diffAB);

          expect(kernel.isValidShape(unionAB)).toBe(true);
          expect(kernel.isValidShape(interAB)).toBe(true);
          expect(kernel.isValidShape(diffAB)).toBe(true);

          const vUnion = kernel.getVolume(unionAB);
          const vInter = kernel.getVolume(interAB);
          const vDiffAB = kernel.getVolume(diffAB);

          expect(Math.abs(vUnion + vInter - (vA + vB))).toBeLessThanOrEqual(tol);
          expect(Math.abs(vDiffAB + vInter - vA)).toBeLessThanOrEqual(tol);
        } finally {
          for (let i = created.length - 1; i >= 0; i -= 1) {
            kernel.releaseShape(created[i]!);
          }
        }
        expect(kernel.getActiveShapeCount()).toBe(0);
        expect(kernel.getWasmShapeCount()).toBe(0);
      }),
      { seed: 314159265, path: '0', numRuns: 1, endOnFailure: true },
    );
  });

  it('DEFECT #4 REPRO (ADR 013 Defect-Discovery Rule): booleanFuse/Cut and booleanOpWithHistory with simplifyAngularTolerance > 0 corrupt box-sphere booleans (seeds 1762667034 / -1110029762 / 972265217 / -1091736015)', () => {
    // Discovered on the first fresh-seed runs of `booleans.prop.test.ts` (2026-11-24):
    //   - booleanOpWithHistory Commutativity:       { seed: 1762667034,  path: "1:0:0:1:1:1:1:1:1:1:1:1", endOnFailure: true }
    //   - booleanOpWithHistory Inclusion-Exclusion: { seed: -1110029762, path: "8:0:1:1:1:1:1:1:1:1:1:1:1", endOnFailure: true }
    //   - booleanOpWithHistory Subtraction:         { seed: 972265217,   path: "13:0:1:1:1:1:1:1:1:1:1", endOnFailure: true }
    //   - booleanFuse/Cut Commutativity:            { seed: -1091736015, path: "17:0:0:1:1:1:1:1:1:1:1:1:1", endOnFailure: true }
    // Shrunk Counterexample (reproduces identically across horology, machining, and leather):
    //   solidA = box(1.2s, 1.2s, 1.0s, origin=[0, 0, 0])
    //   solidB = sphere(radius=0.42s, origin=[1.02s, 0.6s, 0.5s])
    // Root Cause: packages/kernel/src/adapter/occt-wasm-kernel.ts:934-938 (`#runBooleanOp` backing
    // `booleanFuse`/`booleanCut`/`booleanIntersect`) AND lines 1391-1413 (`booleanOpWithHistory`)
    // unconditionally pass `simplifyAngularTolerance > 0` to OCCT `ShapeUpgrade_UnifySameDomain`
    // without validating `this.#occt.isValid(evo.result)` or falling back to `simplifyAngularTolerance: 0`.
    // When a sphere's periodic meridian seam intersects a planar box wall, UnifySameDomain corrupts
    // the spherical cap face:
    //   - `booleanFuse(box, sphere)` & `booleanOpWithHistory('union', ...)` return `isValidShape === false` with volume < V(box)
    //   - `booleanCut(sphere, box)` & `booleanOpWithHistory('subtract', ...)` return `isValidShape === false` with volume <= 0
    // While `simplifyAngularToleranceRad: 0` returns `isValidShape === true` and satisfies
    // inclusion-exclusion and subtraction-partition to < 1e-8 relative error.
    const profiles: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];

    for (const profileId of profiles) {
      const profile = getPrecisionProfile(profileId);
      const s = profileScaleFor(profileId);
      const created: ShapeId[] = [];
      try {
        const box = kernel.createBox({
          width: 1.2 * s,
          depth: 1.2 * s,
          height: 1.0 * s,
          origin: [0, 0, 0],
        });
        created.push(box);
        const sphere = kernel.createSphere({
          radius: 0.42 * s,
          origin: [1.02 * s, 0.6 * s, 0.5 * s],
        });
        created.push(sphere);

        const vBox = kernel.getVolume(box);
        const vSph = kernel.getVolume(sphere);
        const tol = Math.max(profile.brepToleranceMm * 1e-2, 1e-4 * (vBox + vSph));

        // 1. Control: unsimplified booleanOpWithHistory (simplifyAngularToleranceRad: 0) is exact & valid
        const unsimplifiedUnion = kernel.booleanOpWithHistory('union', box, [sphere], {
          fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
          simplifyAngularToleranceRad: 0,
        }).shapeId;
        created.push(unsimplifiedUnion);
        const unsimplifiedInter = kernel.booleanOpWithHistory('intersect', box, [sphere], {
          fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
          simplifyAngularToleranceRad: 0,
        }).shapeId;
        created.push(unsimplifiedInter);
        const unsimplifiedSphMinusBox = kernel.booleanOpWithHistory('subtract', sphere, [box], {
          fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
          simplifyAngularToleranceRad: 0,
        }).shapeId;
        created.push(unsimplifiedSphMinusBox);

        expect(kernel.isValidShape(unsimplifiedUnion)).toBe(true);
        expect(kernel.isValidShape(unsimplifiedInter)).toBe(true);
        expect(kernel.isValidShape(unsimplifiedSphMinusBox)).toBe(true);
        const vUnionOk = kernel.getVolume(unsimplifiedUnion);
        const vInterOk = kernel.getVolume(unsimplifiedInter);
        const vSphDiffOk = kernel.getVolume(unsimplifiedSphMinusBox);
        expect(Math.abs(vUnionOk + vInterOk - (vBox + vSph))).toBeLessThanOrEqual(tol);
        expect(Math.abs(vSphDiffOk + vInterOk - vSph)).toBeLessThanOrEqual(tol);

        // 2. Current defective behavior across both `booleanFuse`/`booleanCut` AND `booleanOpWithHistory`
        //    with `simplifyAngularTolerance > 0`. Once Defect #4 is fixed in `occt-wasm-kernel.ts`
        //    (validating `isValid(evo.result)` & falling back to `simplifyAngularTolerance: 0`), flip
        //    these assertions to `isValidShape === true` + volume parity with `vUnionOk` & `vSphDiffOk`
        //    and re-enable `sphere` inside `overlappingHistorySimplifyPairArb`.
        const fusedDefect = kernel.booleanFuse(box, [sphere], profile.booleanFuzzyToleranceMm);
        created.push(fusedDefect);
        const simplifiedUnion = kernel.booleanOpWithHistory('union', box, [sphere], {
          fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
          simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
        }).shapeId;
        created.push(simplifiedUnion);
        const simplifiedSphMinusBox = kernel.booleanOpWithHistory('subtract', sphere, [box], {
          fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
          simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
        }).shapeId;
        created.push(simplifiedSphMinusBox);

        expect(kernel.isValidShape(fusedDefect)).toBe(false);
        expect(kernel.getVolume(fusedDefect)).toBeLessThan(vBox);
        expect(kernel.isValidShape(simplifiedUnion)).toBe(false);
        expect(kernel.getVolume(simplifiedUnion)).toBeLessThan(vBox);
        expect(kernel.isValidShape(simplifiedSphMinusBox)).toBe(false);
        expect(kernel.getVolume(simplifiedSphMinusBox)).toBeLessThanOrEqual(1e-6);
      } finally {
        for (let i = created.length - 1; i >= 0; i -= 1) {
          kernel.releaseShape(created[i]!);
        }
      }
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    }
  });
});
