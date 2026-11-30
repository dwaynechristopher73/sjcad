import { describe, expect, it } from 'vitest';
import {
  createDoglegSketchSolver,
  getPrecisionProfile,
  type SketchEntity,
} from '../src/index.js';
import {
  generateDragPathCases,
  generateSketchRobustnessCorpus,
  requireSketchPoint,
  signedTriangleArea2,
  type DragOrientationCheck,
} from './helpers/robustness-generators.js';

function evaluateOrientationSign(
  entities: readonly SketchEntity[],
  check: DragOrientationCheck,
): number {
  if (check.kind === 'signedTriangleArea') {
    const a = requireSketchPoint(entities, check.pointAId);
    const b = requireSketchPoint(entities, check.pointBId);
    const c = requireSketchPoint(entities, check.pointCId);
    const area2 = signedTriangleArea2([a.x, a.y], [b.x, b.y], [c.x, c.y]);
    return area2 > 0 ? 1 : area2 < 0 ? -1 : 0;
  }

  const center = requireSketchPoint(entities, check.centerId);
  const start = requireSketchPoint(entities, check.startId);
  const end = requireSketchPoint(entities, check.endId);
  const cross =
    (start.x - center.x) * (end.y - center.y) - (start.y - center.y) * (end.x - center.x);
  return cross > 0 ? 1 : cross < 0 ? -1 : 0;
}

describe('Group S — Sketcher Perturbed Convergence & Drag Stability (INFRA-BENCH-2)', () => {
  const solver = createDoglegSketchSolver();

  it('S-07: 200-sketch perturbed convergence >= 99.5% across profiles and 0 branch flips across continuous vertex drags', () => {
    // -------------------------------------------------------------------------
    // Part 1: Deterministic 200-sketch procedural corpus with perturbed starts
    // -------------------------------------------------------------------------
    const corpus = generateSketchRobustnessCorpus(200, 0x5070_2026);
    expect(corpus.length).toBe(200);

    let convergedCount = 0;
    const failedCases: string[] = [];
    const archetypeCounts = new Map<string, number>();
    const profileCounts = new Map<string, number>();

    for (const sketchCase of corpus) {
      archetypeCounts.set(
        sketchCase.archetype,
        (archetypeCounts.get(sketchCase.archetype) ?? 0) + 1,
      );
      profileCounts.set(
        sketchCase.profileId,
        (profileCounts.get(sketchCase.profileId) ?? 0) + 1,
      );

      const profile = getPrecisionProfile(sketchCase.profileId);
      const res = solver.solve(sketchCase.entities, sketchCase.constraints, { profile });

      const ok =
        res.converged &&
        res.status === 'fully_constrained' &&
        res.dof === sketchCase.expectedDof &&
        res.maxResidual <= profile.solverToleranceMm &&
        res.redundantConstraintIds.length === 0 &&
        res.conflictingConstraintIds.length === 0;

      if (ok) {
        convergedCount += 1;
      } else {
        failedCases.push(
          `${sketchCase.id}: status=${res.status} converged=${String(res.converged)} dof=${String(res.dof)} maxResidual=${String(res.maxResidual)} (tol=${String(profile.solverToleranceMm)})`,
        );
      }
    }

    // Verify balanced coverage across all 6 archetypes and all 3 profiles
    expect(archetypeCounts.size).toBe(6);
    expect(profileCounts.size).toBe(3);

    const convergenceRatePct = (convergedCount / corpus.length) * 100;
    expect(
      convergenceRatePct,
      `S-07 convergence ${convergenceRatePct.toFixed(2)}% below 99.5% (${failedCases.slice(0, 5).join('; ')})`,
    ).toBeGreaterThanOrEqual(99.5);

    // -------------------------------------------------------------------------
    // Part 2: Continuous multi-step vertex drag paths -> 0 branch flips
    // -------------------------------------------------------------------------
    const dragPaths = generateDragPathCases(0x507d_2026);
    expect(dragPaths.length).toBeGreaterThanOrEqual(12);

    let totalDragSteps = 0;
    let branchFlips = 0;
    const flipDetails: string[] = [];

    for (const pathCase of dragPaths) {
      const profile = getPrecisionProfile(pathCase.profileId);

      // Baseline initial solve to confirm clean starting branch
      const initSolve = solver.solve(pathCase.entities, pathCase.constraints, { profile });
      expect(initSolve.converged, `${pathCase.id}: initial solve must converge`).toBe(true);
      expect(
        initSolve.maxResidual,
        `${pathCase.id}: initial residual exceeds profile tolerance`,
      ).toBeLessThanOrEqual(profile.solverToleranceMm);

      let currentEntities = initSolve.entities;
      for (const check of pathCase.orientationChecks) {
        const expected =
          check.kind === 'signedTriangleArea' ? check.expectedSign : check.expectedCrossSign;
        expect(
          evaluateOrientationSign(currentEntities, check),
          `${pathCase.id}: initial branch mismatch on ${check.label}`,
        ).toBe(expected);
      }

      for (let stepIdx = 0; stepIdx < pathCase.waypoints.length; stepIdx += 1) {
        const [targetX, targetY] = pathCase.waypoints[stepIdx]!;
        const stepSolve = solver.solve(currentEntities, pathCase.constraints, {
          profile,
          dragTarget: {
            pointId: pathCase.dragPointId,
            targetX,
            targetY,
          },
        });

        totalDragSteps += 1;
        expect(
          stepSolve.converged,
          `${pathCase.id} step ${String(stepIdx)}: drag solve failed to converge (status=${stepSolve.status}, residual=${String(stepSolve.maxResidual)})`,
        ).toBe(true);
        expect(
          stepSolve.maxResidual,
          `${pathCase.id} step ${String(stepIdx)}: residual exceeds profile tolerance`,
        ).toBeLessThanOrEqual(profile.solverToleranceMm);

        for (const check of pathCase.orientationChecks) {
          const expected =
            check.kind === 'signedTriangleArea' ? check.expectedSign : check.expectedCrossSign;
          const actualSign = evaluateOrientationSign(stepSolve.entities, check);
          if (actualSign !== expected) {
            branchFlips += 1;
            flipDetails.push(
              `${pathCase.id} step ${String(stepIdx)} (${check.label}): expected sign ${String(expected)}, got ${String(actualSign)}`,
            );
          }
        }

        // Advance starting state continuously from the previous solved frame
        currentEntities = stepSolve.entities;
      }
    }

    expect(totalDragSteps).toBeGreaterThanOrEqual(120);
    expect(branchFlips, `Detected drag branch flips: ${flipDetails.join('; ')}`).toBe(0);
  }, '__stryker__' in globalThis ? 60_000 : 15_000);
});
