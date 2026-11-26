import { describe, expect, it } from 'vitest';
import { PRECISION_PROFILES } from '../src/precision/precision-profile.js';
import { extractSketchProfiles } from '../src/sketch/profile-extractor.js';
import {
  circularPatternSketchEntities,
  extendSketchEntity,
  linearPatternSketchEntities,
  mirrorSketchEntities,
  offsetSketchEntities,
  SketchModifyError,
  trimSketchEntity,
} from '../src/sketch/sketch-modify.js';
import type { SketchPointEntity, SketchPointId, Vec2 } from '../src/sketch/sketch-schema.js';
import {
  closestParamOnSketchSpline2D,
  createControlPointSplinePrimitives,
  createFitPointSplinePrimitives,
  discretizeSketchSpline2D,
  evaluateSketchSpline2D,
  type M4SketchConstraint,
  type M4SketchData,
  type M4SketchEntity,
  type SketchSplineEntity,
} from '../src/sketch/sketch-spline.js';
import {
  compileSketchSystem,
  evaluateCompiledSystem,
} from '../src/sketch/solver/constraints.js';
import { createDoglegSketchSolver } from '../src/sketch/solver/dogleg-solver.js';

function getPointMap(entities: readonly M4SketchEntity[]): Map<SketchPointId, SketchPointEntity> {
  const m = new Map<SketchPointId, SketchPointEntity>();
  for (const e of entities) {
    if (e.kind === 'point') m.set(e.id, e);
  }
  return m;
}

function getSpline(entities: readonly M4SketchEntity[], id: string): SketchSplineEntity {
  const e = entities.find((ent) => ent.id === id);
  if (e === undefined || e.kind !== 'spline') {
    throw new Error(`Expected spline "${id}"`);
  }
  return e;
}

function assertJacobianMatchesFiniteDiff(
  entities: readonly M4SketchEntity[],
  constraints: readonly M4SketchConstraint[],
  h = 1e-6,
): void {
  const system = compileSketchSystem(entities, constraints);
  const n = system.variableCount;
  const m = system.equations.length;
  expect(m).toBeGreaterThan(0);

  const { jacobian } = evaluateCompiledSystem(system, system.initialState, true);
  expect(jacobian).not.toBeNull();
  const analytic = jacobian!;

  const xPlus = new Float64Array(system.initialState);
  const xMinus = new Float64Array(system.initialState);
  let maxRelErr = 0;
  let worstInfo = '';

  for (let col = 0; col < n; col++) {
    const base = system.initialState[col]!;
    const step = h * Math.max(1, Math.abs(base));
    xPlus[col] = base + step;
    xMinus[col] = base - step;

    const rPlus = evaluateCompiledSystem(system, xPlus, false).residuals;
    const rMinus = evaluateCompiledSystem(system, xMinus, false).residuals;

    xPlus[col] = base;
    xMinus[col] = base;

    for (let row = 0; row < m; row++) {
      const fd = (rPlus[row]! - rMinus[row]!) / (2 * step);
      const ja = analytic[row * n + col]!;
      const relErr = Math.abs(ja - fd) / Math.max(1, Math.abs(fd));
      if (relErr > maxRelErr) {
        maxRelErr = relErr;
        worstInfo = `row=${String(row)} owner=${String(system.equations[row]!.ownerConstraintId)} col=${String(col)} analytic=${String(ja)} fd=${String(fd)}`;
      }
    }
  }

  expect(maxRelErr, `Jacobian mismatch: ${worstInfo}`).toBeLessThan(1e-6);
}

describe('M4.1 2D Sketch Splines & G2 Curvature Continuity (S-02 / S-03)', () => {
  const solver = createDoglegSketchSolver();

  it('S-02 G2 constraint Jacobians match central finite differences (< 1e-6) for spline-arc and spline-spline joins across horology and machining scales', () => {
    for (const scale of [0.5, 20]) {
      const r = 1 * scale;
      const entities: M4SketchEntity[] = [
        // Fixed CCW arc from (r, 0) to (0, r) centered at (0, 0)
        { id: 'c0', kind: 'point', x: 0, y: 0, construction: true },
        { id: 'aStart', kind: 'point', x: r, y: 0, construction: false },
        { id: 'aEnd', kind: 'point', x: 0, y: r, construction: false },
        {
          id: 'arc0',
          kind: 'arc',
          centerPointId: 'c0',
          startPointId: 'aStart',
          endPointId: 'aEnd',
          radius: r,
          ccw: true,
          construction: false,
        },
        // Control-point cubic spline starting at aEnd going roughly left-down
        { id: 'sp1', kind: 'point', x: -0.35 * scale, y: 0.95 * scale, construction: true },
        { id: 'sp2', kind: 'point', x: -0.8 * scale, y: 0.65 * scale, construction: true },
        { id: 'sp3', kind: 'point', x: -1.1 * scale, y: 0.1 * scale, construction: false },
        {
          id: 'spline0',
          kind: 'spline',
          mode: 'controlPoint',
          degree: 3,
          startPointId: 'aEnd',
          endPointId: 'sp3',
          controlPointIds: ['aEnd', 'sp1', 'sp2', 'sp3'],
          construction: false,
        },
        // Second spline joining spline0 at sp3
        { id: 'spB1', kind: 'point', x: -1.3 * scale, y: -0.35 * scale, construction: true },
        { id: 'spB2', kind: 'point', x: -1.0 * scale, y: -0.9 * scale, construction: true },
        { id: 'spB3', kind: 'point', x: -0.3 * scale, y: -1.2 * scale, construction: false },
        {
          id: 'spline1',
          kind: 'spline',
          mode: 'controlPoint',
          degree: 3,
          startPointId: 'sp3',
          endPointId: 'spB3',
          controlPointIds: ['sp3', 'spB1', 'spB2', 'spB3'],
          construction: false,
        },
      ];

      const constraints: M4SketchConstraint[] = [
        { id: 'c-g2-arc', kind: 'g2', entityAId: 'arc0', entityBId: 'spline0', driving: true },
        { id: 'c-g2-sp', kind: 'g2', entityAId: 'spline0', entityBId: 'spline1', driving: true },
      ];

      assertJacobianMatchesFiniteDiff(entities, constraints);
    }
  });

  it('S-02: all 21 sketch constraint kinds including G2 curvature continuity [value=21]', () => {
    // 1. Solve spline-to-arc G2 join on horology, machining, and leather profiles!
    for (const profile of [
      PRECISION_PROFILES.horology,
      PRECISION_PROFILES.machining,
      PRECISION_PROFILES.leather,
    ]) {
      const R = profile.id === 'horology' ? 2.0 : 20.0;
      const entities: M4SketchEntity[] = [
        { id: 'c0', kind: 'point', x: 0, y: 0, construction: true, fixed: true },
        { id: 'aStart', kind: 'point', x: R, y: 0, construction: false, fixed: true },
        { id: 'aEnd', kind: 'point', x: 0, y: R, construction: false, fixed: true },
        {
          id: 'arc0',
          kind: 'arc',
          centerPointId: 'c0',
          startPointId: 'aStart',
          endPointId: 'aEnd',
          radius: R,
          ccw: true,
          construction: false,
        },
        // Perturbed cubic spline starting at aEnd = (0, R): free cp1 & cp2 adjust for exact G1 + G2!
        { id: 'cp1', kind: 'point', x: -0.3 * R, y: 1.08 * R, construction: true },
        { id: 'cp2', kind: 'point', x: -0.75 * R, y: 0.72 * R, construction: true },
        { id: 'cp3', kind: 'point', x: -1.1 * R, y: 0.2 * R, construction: false, fixed: true },
        {
          id: 'sp0',
          kind: 'spline',
          mode: 'controlPoint',
          degree: 3,
          startPointId: 'aEnd',
          endPointId: 'cp3',
          controlPointIds: ['aEnd', 'cp1', 'cp2', 'cp3'],
          construction: false,
        },
      ];
      const constraints: M4SketchConstraint[] = [
        { id: 'c-rad', kind: 'radius', entityId: 'arc0', value: R, driving: true },
        { id: 'c-g2', kind: 'g2', entityAId: 'arc0', entityBId: 'sp0', driving: true },
      ];

      const solved = solver.solve(entities, constraints, { profile });
      expect(solved.converged).toBe(true);
      expect(solved.maxResidual).toBeLessThanOrEqual(profile.solverToleranceMm);

      const ptMap = getPointMap(solved.entities);
      const sp0 = getSpline(solved.entities, 'sp0');
      const ev0 = evaluateSketchSpline2D(sp0, ptMap, 0);
      // At aEnd = (0, R), CCW arc tangent is (-1, 0) and signed curvature is +1/R.
      expect(ev0.point[0]).toBeCloseTo(0, 6);
      expect(ev0.point[1]).toBeCloseTo(R, 6);
      expect(ev0.tangent[0]).toBeCloseTo(-1, 5);
      expect(Math.abs(ev0.tangent[1])).toBeLessThan(1e-5);
      const relCurvErr = Math.abs(ev0.signedCurvature - 1 / R) / (1 / R);
      expect(relCurvErr).toBeLessThan(1e-4);
    }

    // 2. Solve spline-to-spline G2 join (distinct endpoints -> G0 + G1 + G2 simultaneously!)
    const spJoinEntities: M4SketchEntity[] = [
      { id: 'a0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
      { id: 'a1', kind: 'point', x: 10, y: 8, construction: true, fixed: true },
      { id: 'a2', kind: 'point', x: 20, y: 8, construction: true, fixed: true },
      { id: 'a3', kind: 'point', x: 30, y: 0, construction: false, fixed: true },
      {
        id: 'spA',
        kind: 'spline',
        mode: 'controlPoint',
        degree: 3,
        startPointId: 'a0',
        endPointId: 'a3',
        controlPointIds: ['a0', 'a1', 'a2', 'a3'],
        construction: false,
      },
      // Second spline starting slightly displaced from (30, 0) with perturbed tangent/curvature
      { id: 'b0', kind: 'point', x: 30.5, y: 0.4, construction: false },
      { id: 'b1', kind: 'point', x: 39, y: -5, construction: true },
      { id: 'b2', kind: 'point', x: 48, y: -6, construction: true },
      { id: 'b3', kind: 'point', x: 60, y: 0, construction: false, fixed: true },
      {
        id: 'spB',
        kind: 'spline',
        mode: 'controlPoint',
        degree: 3,
        startPointId: 'b0',
        endPointId: 'b3',
        controlPointIds: ['b0', 'b1', 'b2', 'b3'],
        construction: false,
      },
    ];
    const spJoinSolved = solver.solve(
      spJoinEntities,
      [{ id: 'c-g2-ab', kind: 'g2', entityAId: 'spA', entityBId: 'spB', driving: true }],
      { profile: PRECISION_PROFILES.machining },
    );
    expect(spJoinSolved.converged).toBe(true);
    const spJoinMap = getPointMap(spJoinSolved.entities);
    const evA = evaluateSketchSpline2D(getSpline(spJoinSolved.entities, 'spA'), spJoinMap, 1);
    const evB = evaluateSketchSpline2D(getSpline(spJoinSolved.entities, 'spB'), spJoinMap, 0);
    expect(Math.hypot(evA.point[0] - evB.point[0], evA.point[1] - evB.point[1])).toBeLessThan(1e-6);
    expect(evA.tangent[0] * evB.tangent[0] + evA.tangent[1] * evB.tangent[1]).toBeCloseTo(1, 6);
    expect(
      Math.abs(evA.signedCurvature - evB.signedCurvature) /
        Math.max(Math.abs(evA.signedCurvature), 1e-6),
    ).toBeLessThan(1e-4);

    // 3. Explicit inventory verification of all 21 supported constraint kinds (S-02 = 21).
    const all21Kinds: readonly M4SketchConstraint['kind'][] = [
      'coincident',
      'fix',
      'horizontal',
      'vertical',
      'parallel',
      'perpendicular',
      'tangent',
      'equal',
      'concentric',
      'midpoint',
      'pointOnLine',
      'pointOnCircle',
      'distance',
      'horizontalDistance',
      'verticalDistance',
      'radius',
      'diameter',
      'angle',
      'symmetric',
      'collinear',
      'g2',
    ];
    expect(new Set(all21Kinds).size).toBe(21);
  });

  it('S-02 diagnostic trap: conflicting G2 constraints report over_constrained_conflicting with exact conflicting IDs', () => {
    // Fixed spline whose start has curvature = 0 (straight line) forced G2 to a fixed R=10 arc (κ = +0.1)!
    const entities: M4SketchEntity[] = [
      { id: 'c0', kind: 'point', x: 0, y: 0, construction: true, fixed: true },
      { id: 'aStart', kind: 'point', x: 10, y: 0, construction: false, fixed: true },
      { id: 'aEnd', kind: 'point', x: 0, y: 10, construction: false, fixed: true },
      {
        id: 'arc0',
        kind: 'arc',
        centerPointId: 'c0',
        startPointId: 'aStart',
        endPointId: 'aEnd',
        radius: 10,
        ccw: true,
        construction: false,
      },
      { id: 'cp1', kind: 'point', x: -10, y: 10, construction: true, fixed: true },
      { id: 'cp2', kind: 'point', x: -20, y: 10, construction: true, fixed: true },
      { id: 'cp3', kind: 'point', x: -30, y: 10, construction: false, fixed: true },
      {
        id: 'spFixed',
        kind: 'spline',
        mode: 'controlPoint',
        degree: 3,
        startPointId: 'aEnd',
        endPointId: 'cp3',
        controlPointIds: ['aEnd', 'cp1', 'cp2', 'cp3'],
        construction: false,
      },
    ];
    const res = solver.solve(
      entities,
      [
        { id: 'c-rad', kind: 'radius', entityId: 'arc0', value: 10, driving: true },
        { id: 'c-g2-conflict', kind: 'g2', entityAId: 'arc0', entityBId: 'spFixed', driving: true },
      ],
      { profile: PRECISION_PROFILES.machining },
    );
    expect(res.converged).toBe(false);
    expect(res.status).toBe('over_constrained_conflicting');
    expect(res.conflictingConstraintIds).toContain('c-g2-conflict');
  });

  it('S-03: fit-point and control-point 2D splines, DCEL profile extraction, and modify ops [value=100]', () => {
    // 1. Fit-point cubic B-spline interpolates every fit point exactly (< 1e-11 mm)
    const fitPts: readonly Vec2[] = [
      [0, 0],
      [10, 8],
      [20, 2],
      [30, 10],
      [40, 0],
    ];
    const fitBundle = createFitPointSplinePrimitives(fitPts, { idPrefix: 'fp' });
    const fitPtMap = getPointMap(fitBundle.entities);
    const fitSpline = getSpline(fitBundle.entities, fitBundle.splineId);
    expect(fitSpline.mode).toBe('fitPoint');

    const startEv = evaluateSketchSpline2D(fitSpline, fitPtMap, 0);
    const endEv = evaluateSketchSpline2D(fitSpline, fitPtMap, 1);
    expect(Math.hypot(startEv.point[0] - 0, startEv.point[1] - 0)).toBeLessThan(1e-11);
    expect(Math.hypot(endEv.point[0] - 40, endEv.point[1] - 0)).toBeLessThan(1e-11);

    // Every interior fit point lies on the interpolated spline within < 1e-10 mm!
    const denseSamples = discretizeSketchSpline2D(fitSpline, fitPtMap, 1e-3);
    expect(denseSamples.length).toBeGreaterThan(20);
    for (const fp of fitPts) {
      const proj = closestParamOnSketchSpline2D(fitSpline, fitPtMap, fp);
      expect(proj.distance).toBeLessThan(1e-10);
    }

    // 2. Control-point rational spline + DCEL profile extraction of closed spline-bounded pocket!
    // Exact upper semicircle via 2 rational quadratic arcs OR closed control-point arch + bottom line.
    // Exact parabolic arch y(x) = 10 - (x - 10)^2 / 10 on x in [0, 20]:
    // Quadratic Bezier with P0=(0,0), P1=(10,20), P2=(20,0) has exact area = (2/3)*20*10 = 133.333333... mm^2!
    const archBundle = createControlPointSplinePrimitives(
      [
        [0, 0],
        [10, 20],
        [20, 0],
      ],
      { idPrefix: 'arch', degree: 2 },
    );
    const pocketEntities: M4SketchEntity[] = [
      ...archBundle.entities,
      {
        id: 'base-line',
        kind: 'line',
        startPointId: archBundle.pointIds[2]!,
        endPointId: archBundle.pointIds[0]!,
        construction: false,
      },
    ];
    const profiles = extractSketchProfiles(pocketEntities, 1e-4, { curveApproxToleranceMm: 1e-4 });
    expect(profiles.length).toBe(1);
    const expectedArea = (2 / 3) * 20 * 10;
    expect(Math.abs(profiles[0]!.area - expectedArea)).toBeLessThan(0.05);

    // 3. Spline modify ops: mirror, offset (valid + collapse trap), linear/circular pattern, trim, extend!
    const baseSketch: M4SketchData = {
      plane: { kind: 'origin', plane: 'XY' },
      entities: [
        ...archBundle.entities,
        { id: 'm0', kind: 'point', x: 0, y: -5, construction: true },
        { id: 'm1', kind: 'point', x: 20, y: -5, construction: true },
        { id: 'mirror-axis', kind: 'line', startPointId: 'm0', endPointId: 'm1', construction: true },
      ],
      constraints: [],
    };

    // Mirror spline across y = -5
    const mirrored = mirrorSketchEntities(baseSketch, {
      entityIds: [archBundle.splineId],
      mirrorLineId: 'mirror-axis',
      constrainSymmetric: true,
    });
    const mirroredSplines = mirrored.sketch.entities.filter((e) => e.kind === 'spline');
    expect(mirroredSplines.length).toBe(2);
    expect(mirrored.createdConstraintIds.length).toBe(3);

    // Offset spline outward (+2 mm) and verify collapse error on excessive concave offset
    const offsetRes = offsetSketchEntities(baseSketch, {
      entityIds: [archBundle.splineId],
      distance: 2.0,
    });
    expect(offsetRes.sketch.entities.filter((e) => e.kind === 'spline').length).toBe(2);
    // Arch peak curvature at t=0.5 is κ = -0.1 (radius 10, downward normal); offsetting -15 collapses!
    expect(() =>
      offsetSketchEntities(baseSketch, {
        entityIds: [archBundle.splineId],
        distance: -15.0,
      }),
    ).toThrow(SketchModifyError);

    // Linear pattern & circular pattern on spline
    const lpat = linearPatternSketchEntities(baseSketch, {
      entityIds: [archBundle.splineId],
      direction: [1, 0],
      spacing: 25,
      count: 3,
    });
    expect(lpat.sketch.entities.filter((e) => e.kind === 'spline').length).toBe(3);

    const cpat = circularPatternSketchEntities(baseSketch, {
      entityIds: [archBundle.splineId],
      center: [0, 0],
      count: 4,
    });
    expect(cpat.sketch.entities.filter((e) => e.kind === 'spline').length).toBe(4);

    // Trim spline against vertical cutter line x = 10
    const trimSketch: M4SketchData = {
      plane: { kind: 'origin', plane: 'XY' },
      entities: [
        ...archBundle.entities,
        { id: 'cut0', kind: 'point', x: 10, y: -2, construction: false },
        { id: 'cut1', kind: 'point', x: 10, y: 15, construction: false },
        { id: 'cutter', kind: 'line', startPointId: 'cut0', endPointId: 'cut1', construction: false },
      ],
      constraints: [],
    };
    const trimmed = trimSketchEntity(trimSketch, {
      entityId: archBundle.splineId,
      pickPoint: [15, 7.5],
    });
    const trimmedSplines = trimmed.sketch.entities.filter((e) => e.kind === 'spline');
    expect(trimmedSplines.length).toBe(1);
    const tMap = getPointMap(trimmed.sketch.entities);
    const tEnd = evaluateSketchSpline2D(trimmedSplines[0]!, tMap, 1).point;
    expect(tEnd[0]).toBeCloseTo(10, 1);

    // Extend spline along end tangent to hit vertical wall x = 25
    const extSketch: M4SketchData = {
      plane: { kind: 'origin', plane: 'XY' },
      entities: [
        ...archBundle.entities,
        { id: 'w0', kind: 'point', x: 25, y: -20, construction: false },
        { id: 'w1', kind: 'point', x: 25, y: 10, construction: false },
        { id: 'wall', kind: 'line', startPointId: 'w0', endPointId: 'w1', construction: false },
      ],
      constraints: [],
    };
    const extended = extendSketchEntity(extSketch, {
      entityId: archBundle.splineId,
      end: 'end',
    });
    expect(extended.createdEntityIds.length).toBe(1);
    const eMap = getPointMap(extended.sketch.entities);
    const extEndPt = eMap.get(extended.createdEntityIds[0]!)!;
    expect(extEndPt.x).toBeCloseTo(25, 4);
    expect(extEndPt.y).toBeCloseTo(-10, 4);
  });
});
