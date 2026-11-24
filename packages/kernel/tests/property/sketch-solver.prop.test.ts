import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  createDoglegSketchSolver,
  getPrecisionProfile,
  type SketchConstraint,
  type SketchEntity,
} from '../../src/index.js';
import {
  buildPerturbedSketchCase,
  buildSe2InvariantSketchCase,
  extractLineLengths,
  freshSeedParams,
  maxPointDisplacement,
  maxRadiusDifference,
  precisionProfileArb,
  profileScaleFor,
  requireSketchPoint,
  scaleSketchUniform,
  se2SketchCaseSpecArb,
  shuffleWithSeed,
  sketchCaseSpecArb,
  transformSketchSe2,
} from './generators.js';

function finiteFloat(min: number, max: number): fc.Arbitrary<number> {
  return fc.double({ min, max, noNaN: true, noDefaultInfinity: true });
}

function lineAngleRad(entities: readonly SketchEntity[], lineId: string): number {
  const line = entities.find((e) => e.id === lineId);
  if (line === undefined || line.kind !== 'line') {
    throw new Error(`Expected line entity "${lineId}"`);
  }
  const a = requireSketchPoint(entities, line.startPointId);
  const b = requireSketchPoint(entities, line.endPointId);
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function wrapAngleDiffRad(a: number, b: number): number {
  let diff = a - b;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return Math.abs(diff);
}

describe('Q-03 Property Suite — 2D Sketch Constraint Solver Algebraic Invariants (fresh-seed)', () => {
  const solver = createDoglegSketchSolver();

  it('SE(2) translation invariance: translating any perturbed sketch + fix targets shifts solved geometry by exact (dx, dy)', () => {
    fc.assert(
      fc.property(
        sketchCaseSpecArb,
        finiteFloat(-40, 40),
        finiteFloat(-40, 40),
        (spec, dxFactor, dyFactor) => {
          const sketch = buildPerturbedSketchCase(spec.archetype, spec.profileId, spec.rngSeed);
          const profile = getPrecisionProfile(spec.profileId);
          const dx = dxFactor * sketch.scale;
          const dy = dyFactor * sketch.scale;

          const baseSolve = solver.solve(sketch.entities, sketch.constraints, { profile });
          expect(baseSolve.converged).toBe(true);
          expect(baseSolve.status).toBe('fully_constrained');
          expect(baseSolve.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

          const translated = transformSketchSe2(sketch.entities, sketch.constraints, dx, dy, 0);
          const translatedSolve = solver.solve(translated.entities, translated.constraints, {
            profile,
          });
          expect(translatedSolve.converged).toBe(true);
          expect(translatedSolve.status).toBe('fully_constrained');
          expect(translatedSolve.dof).toBe(baseSolve.dof);
          expect(translatedSolve.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

          const expectedEntities = transformSketchSe2(
            baseSolve.entities,
            sketch.constraints,
            dx,
            dy,
            0,
          ).entities;

          const coordTol = profile.solverToleranceMm * 25;
          expect(maxPointDisplacement(translatedSolve.entities, expectedEntities)).toBeLessThanOrEqual(
            coordTol,
          );
          expect(maxRadiusDifference(translatedSolve.entities, baseSolve.entities)).toBeLessThanOrEqual(
            coordTol,
          );
        },
      ),
      freshSeedParams({ numRuns: 45 }),
    );
  });

  it('SE(2) rigid-body invariance: arbitrary rotation theta + translation (dx, dy) preserves residuals, edge lengths, inter-line angles, and radii', () => {
    fc.assert(
      fc.property(
        se2SketchCaseSpecArb,
        finiteFloat(-25, 25),
        finiteFloat(-25, 25),
        finiteFloat(-Math.PI, Math.PI),
        (spec, dxFactor, dyFactor, thetaRad) => {
          const sketch = buildSe2InvariantSketchCase(spec.archetype, spec.profileId, spec.rngSeed);
          const profile = getPrecisionProfile(spec.profileId);
          const dx = dxFactor * sketch.scale;
          const dy = dyFactor * sketch.scale;

          const baseSolve = solver.solve(sketch.entities, sketch.constraints, { profile });
          expect(baseSolve.converged).toBe(true);
          expect(baseSolve.status).toBe('fully_constrained');
          expect(baseSolve.dof).toBe(0);
          expect(baseSolve.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

          const rigid = transformSketchSe2(sketch.entities, sketch.constraints, dx, dy, thetaRad);
          const rigidSolve = solver.solve(rigid.entities, rigid.constraints, { profile });
          expect(rigidSolve.converged).toBe(true);
          expect(rigidSolve.status).toBe('fully_constrained');
          expect(rigidSolve.dof).toBe(0);
          expect(rigidSolve.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

          const expectedEntities = transformSketchSe2(
            baseSolve.entities,
            sketch.constraints,
            dx,
            dy,
            thetaRad,
          ).entities;

          const geomTol = profile.solverToleranceMm * 50;
          expect(maxPointDisplacement(rigidSolve.entities, expectedEntities)).toBeLessThanOrEqual(
            geomTol,
          );
          expect(maxRadiusDifference(rigidSolve.entities, baseSolve.entities)).toBeLessThanOrEqual(
            geomTol,
          );

          // Verify edge lengths and relative inter-line angles are strictly SE(2) invariant
          const baseLengths = extractLineLengths(baseSolve.entities);
          const rigidLengths = extractLineLengths(rigidSolve.entities);
          for (const [lineId, baseLen] of baseLengths.entries()) {
            const rigidLen = rigidLengths.get(lineId);
            expect(rigidLen).toBeDefined();
            expect(Math.abs((rigidLen ?? 0) - baseLen)).toBeLessThanOrEqual(geomTol);
          }

          const lineIds = [...baseLengths.keys()];
          for (let i = 1; i < lineIds.length; i += 1) {
            const refId = lineIds[0]!;
            const otherId = lineIds[i]!;
            const baseRelAngle =
              lineAngleRad(baseSolve.entities, otherId) - lineAngleRad(baseSolve.entities, refId);
            const rigidRelAngle =
              lineAngleRad(rigidSolve.entities, otherId) -
              lineAngleRad(rigidSolve.entities, refId);
            expect(wrapAngleDiffRad(baseRelAngle, rigidRelAngle)).toBeLessThanOrEqual(1e-4);
          }
        },
      ),
      freshSeedParams({ numRuns: 45 }),
    );
  });

  it('Constraint-order permutation invariance: shuffling constraints preserves status, DOF, rank, and solved geometry', () => {
    fc.assert(
      fc.property(
        sketchCaseSpecArb,
        fc.integer({ min: 1, max: 0x7fff_ffff }),
        (spec, permSeed) => {
          const sketch = buildPerturbedSketchCase(spec.archetype, spec.profileId, spec.rngSeed);
          const profile = getPrecisionProfile(spec.profileId);

          const baseSolve = solver.solve(sketch.entities, sketch.constraints, { profile });
          expect(baseSolve.converged).toBe(true);
          expect(baseSolve.status).toBe('fully_constrained');

          const shuffled = shuffleWithSeed(sketch.constraints, permSeed);
          const shuffledSolve = solver.solve(sketch.entities, shuffled, { profile });

          expect(shuffledSolve.converged).toBe(true);
          expect(shuffledSolve.status).toBe(baseSolve.status);
          expect(shuffledSolve.dof).toBe(baseSolve.dof);
          expect(shuffledSolve.rank).toBe(baseSolve.rank);
          expect(shuffledSolve.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

          const coordTol = profile.solverToleranceMm * 25;
          expect(maxPointDisplacement(shuffledSolve.entities, baseSolve.entities)).toBeLessThanOrEqual(
            coordTol,
          );
          expect(maxRadiusDifference(shuffledSolve.entities, baseSolve.entities)).toBeLessThanOrEqual(
            coordTol,
          );
        },
      ),
      freshSeedParams({ numRuns: 50 }),
    );
  });

  it('Constraint-order permutation invariance across under-constrained, redundant, and conflicting regimes', () => {
    fc.assert(
      fc.property(
        precisionProfileArb,
        fc.constantFrom<'under_constrained' | 'over_constrained_redundant' | 'over_constrained_conflicting'>(
          'under_constrained',
          'over_constrained_redundant',
          'over_constrained_conflicting',
        ),
        fc.integer({ min: 1, max: 0x7fff_ffff }),
        fc.integer({ min: 1, max: 0x7fff_ffff }),
        (profileId, regime, caseSeed, permSeed) => {
          const base = buildPerturbedSketchCase('rectangle', profileId, caseSeed);
          const profile = getPrecisionProfile(profileId);
          const wConstraint = base.constraints.find((c) => c.id === 'c-w');
          if (wConstraint === undefined || wConstraint.kind !== 'horizontalDistance') {
            throw new Error('Expected c-w horizontalDistance on rectangle');
          }

          let constraints: readonly SketchConstraint[];
          if (regime === 'under_constrained') {
            constraints = base.constraints.filter((c) => c.id !== 'c-h');
          } else if (regime === 'over_constrained_redundant') {
            constraints = [
              ...base.constraints,
              {
                id: 'c-redundant-w',
                kind: 'horizontalDistance',
                pointAId: 'p0',
                pointBId: 'p1',
                value: wConstraint.value,
                signed: true,
                driving: true,
              },
            ];
          } else {
            constraints = [
              ...base.constraints,
              {
                id: 'c-conflict-w',
                kind: 'horizontalDistance',
                pointAId: 'p0',
                pointBId: 'p1',
                value: wConstraint.value * 1.4,
                signed: true,
                driving: true,
              },
            ];
          }

          const baseSolve = solver.solve(base.entities, constraints, { profile });
          expect(baseSolve.status).toBe(regime);

          const shuffled = shuffleWithSeed(constraints, permSeed);
          const shuffledSolve = solver.solve(base.entities, shuffled, { profile });

          expect(shuffledSolve.status).toBe(baseSolve.status);
          expect(shuffledSolve.dof).toBe(baseSolve.dof);
          expect(shuffledSolve.rank).toBe(baseSolve.rank);
        },
      ),
      freshSeedParams({ numRuns: 45 }),
    );
  });

  it('Solve idempotency: re-solving a converged sketch terminates in <= 1 iteration within strict displacement bounds', () => {
    fc.assert(
      fc.property(sketchCaseSpecArb, (spec) => {
        const sketch = buildPerturbedSketchCase(spec.archetype, spec.profileId, spec.rngSeed);
        const profile = getPrecisionProfile(spec.profileId);

        const first = solver.solve(sketch.entities, sketch.constraints, { profile });
        expect(first.converged).toBe(true);
        expect(first.status).toBe('fully_constrained');
        expect(first.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

        const second = solver.solve(first.entities, sketch.constraints, { profile });
        expect(second.converged).toBe(true);
        expect(second.status).toBe(first.status);
        expect(second.dof).toBe(first.dof);
        expect(second.iterations).toBeLessThanOrEqual(1);
        expect(second.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

        // ADR 013 / HARDEN-3 exact displacement ceiling: <= 1e-6 mm (horology/machining), <= 1e-4 mm (leather)
        const maxDispMm = spec.profileId === 'leather' ? 1e-4 : 1e-6;
        expect(maxPointDisplacement(first.entities, second.entities)).toBeLessThanOrEqual(maxDispMm);
        expect(maxRadiusDifference(first.entities, second.entities)).toBeLessThanOrEqual(maxDispMm);
      }),
      freshSeedParams({ numRuns: 60 }),
    );
  });

  it('Uniform scale equivariance: scaling all coordinates and dimensional constraints by k > 0 scales solved points and radii by k', () => {
    fc.assert(
      fc.property(sketchCaseSpecArb, finiteFloat(0.25, 4.0), (spec, k) => {
        const sketch = buildPerturbedSketchCase(spec.archetype, spec.profileId, spec.rngSeed);
        const profile = getPrecisionProfile(spec.profileId);

        const baseSolve = solver.solve(sketch.entities, sketch.constraints, { profile });
        expect(baseSolve.converged).toBe(true);
        expect(baseSolve.status).toBe('fully_constrained');
        expect(baseSolve.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

        const scaledInput = scaleSketchUniform(sketch.entities, sketch.constraints, k);
        const scaledSolve = solver.solve(scaledInput.entities, scaledInput.constraints, { profile });
        expect(scaledSolve.converged).toBe(true);
        expect(scaledSolve.status).toBe('fully_constrained');
        expect(scaledSolve.dof).toBe(0);
        expect(scaledSolve.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

        const expectedScaled = scaleSketchUniform(baseSolve.entities, sketch.constraints, k).entities;
        const coordTol = Math.max(1, k) * profile.solverToleranceMm * 25;
        expect(maxPointDisplacement(scaledSolve.entities, expectedScaled)).toBeLessThanOrEqual(
          coordTol,
        );
        expect(maxRadiusDifference(scaledSolve.entities, expectedScaled)).toBeLessThanOrEqual(
          coordTol,
        );
      }),
      freshSeedParams({ numRuns: 50 }),
    );
  });

  it('DOF & diagnostic monotonicity: adding independent constraints strictly decreases DOF until 0, then a redundant constraint marks over_constrained_redundant', () => {
    fc.assert(
      fc.property(
        precisionProfileArb,
        finiteFloat(0.8, 3.0),
        finiteFloat(0.6, 2.5),
        fc.integer({ min: 1, max: 0x7fff_ffff }),
        (profileId, wMul, hMul, permSeed) => {
          const profile = getPrecisionProfile(profileId);
          const s = profileScaleFor(profileId);
          const w = wMul * s;
          const h = hMul * s;

          const entities: SketchEntity[] = [
            { id: 'p0', kind: 'point', x: 0, y: 0, construction: false },
            { id: 'p1', kind: 'point', x: w, y: 0, construction: false },
            { id: 'p2', kind: 'point', x: w, y: h, construction: false },
            { id: 'p3', kind: 'point', x: 0, y: h, construction: false },
            { id: 'l0', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
            { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
            { id: 'l2', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
            { id: 'l3', kind: 'line', startPointId: 'p3', endPointId: 'p0', construction: false },
          ];

          const fixP0: SketchConstraint = {
            id: 'c-fix',
            kind: 'fix',
            pointId: 'p0',
            x: 0,
            y: 0,
            driving: true,
          };
          const independentConstraints: readonly SketchConstraint[] = shuffleWithSeed(
            [
              { id: 'c-h0', kind: 'horizontal', entityId: 'l0', driving: true },
              { id: 'c-h1', kind: 'horizontal', entityId: 'l2', driving: true },
              { id: 'c-v0', kind: 'vertical', entityId: 'l1', driving: true },
              { id: 'c-v1', kind: 'vertical', entityId: 'l3', driving: true },
              {
                id: 'c-w',
                kind: 'horizontalDistance',
                pointAId: 'p0',
                pointBId: 'p1',
                value: w,
                signed: true,
                driving: true,
              },
              {
                id: 'c-h',
                kind: 'verticalDistance',
                pointAId: 'p0',
                pointBId: 'p3',
                value: h,
                signed: true,
                driving: true,
              },
            ],
            permSeed,
          );

          const active: SketchConstraint[] = [fixP0];
          let prevDof = solver.solve(entities, active, { profile }).dof;
          expect(prevDof).toBe(6);

          for (const nextConstraint of independentConstraints) {
            active.push(nextConstraint);
            const res = solver.solve(entities, active, { profile });
            expect(res.converged).toBe(true);
            expect(res.dof).toBe(prevDof - 1);
            prevDof = res.dof;
          }

          expect(prevDof).toBe(0);
          const fullRes = solver.solve(entities, active, { profile });
          expect(fullRes.status).toBe('fully_constrained');

          // Adding a consistent redundant constraint keeps dof === 0 and flips status to over_constrained_redundant
          const redundantRes = solver.solve(
            entities,
            [...active, { id: 'c-par-redundant', kind: 'parallel', lineAId: 'l0', lineBId: 'l2', driving: true }],
            { profile },
          );
          expect(redundantRes.dof).toBe(0);
          expect(redundantRes.status).toBe('over_constrained_redundant');
          expect(redundantRes.redundantConstraintIds.length).toBeGreaterThan(0);
        },
      ),
      freshSeedParams({ numRuns: 30 }),
    );
  });
});
