import { describe, expect, it } from 'vitest';
import type { SketchConstraint, SketchEntity } from '../src/sketch/sketch-schema.js';
import {
  compileSketchSystem,
  evaluateCompiledSystem,
} from '../src/sketch/solver/constraints.js';

/**
 * Verify every entry of the analytical Jacobian against central finite differences:
 *   J_fd[r, c] = (r(x + h e_c) - r(x - h e_c)) / (2h)
 * asserting max relative error |J_a - J_fd| / max(1, |J_fd|) < 1e-7.
 */
function assertJacobianMatchesFiniteDiff(
  entities: readonly SketchEntity[],
  constraints: readonly SketchConstraint[],
  h = 1e-7,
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
        worstInfo = `row=${String(row)} (owner=${String(system.equations[row]!.ownerConstraintId)}) col=${String(col)} analytic=${String(ja)} fd=${String(fd)}`;
      }
    }
  }

  expect(maxRelErr, `Jacobian mismatch: ${worstInfo}`).toBeLessThan(1e-7);
}

/**
 * Build a comprehensive test fixture covering ALL 18 M2.1 constraint kinds,
 * internal SketchArc radial equations, shared-endpoint Line-Arc and Arc-Arc tangency,
 * general Line-Circle and Circle-Circle (external + internal) tangency,
 * and both point-point and point-line distances, scaled by `scale` (`0.1 mm` or `100 mm`).
 */
function buildFullConstraintFixture(spanMm: number): {
  entities: SketchEntity[];
  constraints: SketchConstraint[];
} {
  // Raw fixture coordinates span ~5 units; scale by spanMm / 5 so the sketch
  // bounding-box extent matches `spanMm` (0.1 mm horology, 100 mm machining).
  const s = (v: number): number => v * (spanMm / 5);

  const entities: SketchEntity[] = [
    // General points in non-degenerate, non-aligned positions
    { id: 'p0', kind: 'point', x: s(0.13), y: s(0.27), construction: false, fixed: true },
    { id: 'p1', kind: 'point', x: s(1.42), y: s(0.61), construction: false },
    { id: 'p2', kind: 'point', x: s(2.15), y: s(1.88), construction: false },
    { id: 'p3', kind: 'point', x: s(0.35), y: s(2.11), construction: false },
    { id: 'p4', kind: 'point', x: s(1.08), y: s(1.23), construction: false },
    { id: 'p5', kind: 'point', x: s(1.94), y: s(0.47), construction: false },
    // Circle centers
    { id: 'c1', kind: 'point', x: s(2.85), y: s(1.12), construction: false },
    { id: 'c2', kind: 'point', x: s(4.35), y: s(1.74), construction: false },
    { id: 'c3', kind: 'point', x: s(3.15), y: s(1.31), construction: false },
    // Arc 1 (shares p1 with line l0) & Arc 2 (shares pArcMid with Arc 1)
    { id: 'a1c', kind: 'point', x: s(1.75), y: s(1.55), construction: false },
    { id: 'pArcMid', kind: 'point', x: s(2.41), y: s(1.39), construction: false },
    { id: 'a2c', kind: 'point', x: s(3.12), y: s(1.18), construction: false },
    { id: 'pArcEnd', kind: 'point', x: s(3.49), y: s(0.55), construction: false },

    // Lines
    { id: 'l0', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
    { id: 'l1', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
    { id: 'l2', kind: 'line', startPointId: 'p4', endPointId: 'p5', construction: false },

    // Circles
    { id: 'circ1', kind: 'circle', centerPointId: 'c1', radius: s(0.73), construction: false },
    { id: 'circ2', kind: 'circle', centerPointId: 'c2', radius: s(0.62), construction: false },
    { id: 'circ3', kind: 'circle', centerPointId: 'c3', radius: s(0.29), construction: false },

    // Arcs (each adds 2 internal Euclidean radial equations)
    {
      id: 'arc1',
      kind: 'arc',
      centerPointId: 'a1c',
      startPointId: 'p1',
      endPointId: 'pArcMid',
      radius: s(0.84),
      ccw: true,
      construction: false,
    },
    {
      id: 'arc2',
      kind: 'arc',
      centerPointId: 'a2c',
      startPointId: 'pArcMid',
      endPointId: 'pArcEnd',
      radius: s(0.68),
      ccw: false,
      construction: false,
    },
  ];

  const constraints: SketchConstraint[] = [
    // 1. coincident
    { id: 'c-coinc', kind: 'coincident', pointAId: 'p4', pointBId: 'p5', driving: true },
    // 2. fix
    { id: 'c-fix', kind: 'fix', pointId: 'p1', x: s(1.5), y: s(0.5), driving: true },
    // 3. horizontal (line + point pair)
    { id: 'c-horiz-line', kind: 'horizontal', entityId: 'l0', driving: true },
    { id: 'c-horiz-pts', kind: 'horizontal', pointAId: 'p2', pointBId: 'p3', driving: true },
    // 4. vertical (line + point pair)
    { id: 'c-vert-line', kind: 'vertical', entityId: 'l1', driving: true },
    { id: 'c-vert-pts', kind: 'vertical', pointAId: 'p1', pointBId: 'p4', driving: true },
    // 5. parallel
    { id: 'c-par', kind: 'parallel', lineAId: 'l0', lineBId: 'l1', driving: true },
    // 6. perpendicular
    { id: 'c-perp', kind: 'perpendicular', lineAId: 'l0', lineBId: 'l2', driving: true },
    // 7. tangent (all 4 forms: general Line-Circle, shared-endpoint Line-Arc, shared-endpoint Arc-Arc, Circle-Circle external & internal)
    { id: 'c-tan-line-circ', kind: 'tangent', entityAId: 'l1', entityBId: 'circ1', driving: true },
    { id: 'c-tan-line-arc-shared', kind: 'tangent', entityAId: 'l0', entityBId: 'arc1', driving: true },
    { id: 'c-tan-arc-arc-shared', kind: 'tangent', entityAId: 'arc1', entityBId: 'arc2', driving: true },
    {
      id: 'c-tan-circ-ext',
      kind: 'tangent',
      entityAId: 'circ1',
      entityBId: 'circ2',
      mode: 'external',
      driving: true,
    },
    {
      id: 'c-tan-circ-int',
      kind: 'tangent',
      entityAId: 'circ1',
      entityBId: 'circ3',
      mode: 'internal',
      driving: true,
    },
    // 8. equal (Line-Line and Circle-Arc)
    { id: 'c-eq-lines', kind: 'equal', entityAId: 'l0', entityBId: 'l1', driving: true },
    { id: 'c-eq-radii', kind: 'equal', entityAId: 'circ1', entityBId: 'arc1', driving: true },
    // 9. concentric
    { id: 'c-conc', kind: 'concentric', entityAId: 'circ1', entityBId: 'circ3', driving: true },
    // 10. midpoint
    { id: 'c-mid', kind: 'midpoint', pointId: 'p4', lineId: 'l0', driving: true },
    // 11. pointOnLine
    { id: 'c-pol', kind: 'pointOnLine', pointId: 'p5', lineId: 'l1', driving: true },
    // 12. pointOnCircle
    { id: 'c-poc', kind: 'pointOnCircle', pointId: 'p2', circleOrArcId: 'circ1', driving: true },
    // 13. distance (point-point > 0, point-point === 0, point-line > 0, point-line === 0)
    {
      id: 'c-dist-pp',
      kind: 'distance',
      pointAId: 'p0',
      targetKind: 'point',
      targetId: 'p2',
      value: s(2.0),
      driving: true,
    },
    {
      id: 'c-dist-pp-zero',
      kind: 'distance',
      pointAId: 'p3',
      targetKind: 'point',
      targetId: 'p4',
      value: 0,
      driving: true,
    },
    {
      id: 'c-dist-pl',
      kind: 'distance',
      pointAId: 'p3',
      targetKind: 'line',
      targetId: 'l0',
      value: s(1.1),
      driving: true,
    },
    {
      id: 'c-dist-pl-zero',
      kind: 'distance',
      pointAId: 'p5',
      targetKind: 'line',
      targetId: 'l0',
      value: 0,
      driving: true,
    },
    // 14. horizontalDistance (signed + unsigned)
    {
      id: 'c-hdist-signed',
      kind: 'horizontalDistance',
      pointAId: 'p0',
      pointBId: 'p2',
      value: s(1.9),
      signed: true,
      driving: true,
    },
    {
      id: 'c-hdist-unsigned',
      kind: 'horizontalDistance',
      pointAId: 'p2',
      pointBId: 'p0',
      value: s(1.9),
      signed: false,
      driving: true,
    },
    // 15. verticalDistance (signed + unsigned)
    {
      id: 'c-vdist-signed',
      kind: 'verticalDistance',
      pointAId: 'p0',
      pointBId: 'p3',
      value: s(1.7),
      signed: true,
      driving: true,
    },
    {
      id: 'c-vdist-unsigned',
      kind: 'verticalDistance',
      pointAId: 'p3',
      pointBId: 'p0',
      value: s(1.7),
      signed: false,
      driving: true,
    },
    // 16. radius
    { id: 'c-rad', kind: 'radius', entityId: 'circ1', value: s(0.75), driving: true },
    // 17. diameter
    { id: 'c-diam', kind: 'diameter', entityId: 'arc2', value: s(1.4), driving: true },
    // 18. angle (including acute and obtuse angles)
    {
      id: 'c-ang-acute',
      kind: 'angle',
      lineAId: 'l0',
      lineBId: 'l2',
      valueRad: (37.5 * Math.PI) / 180,
      driving: true,
    },
    {
      id: 'c-ang-obtuse',
      kind: 'angle',
      lineAId: 'l1',
      lineBId: 'l2',
      valueRad: (125 * Math.PI) / 180,
      driving: true,
    },
  ];

  return { entities, constraints };
}

describe('Sketch analytical Jacobian vs central finite differences', () => {
  it('matches finite differences (< 1e-7 relative error) across all 18 constraints + internal arc equations at 0.1 mm horology scale', () => {
    const { entities, constraints } = buildFullConstraintFixture(0.1);
    assertJacobianMatchesFiniteDiff(entities, constraints, 1e-7);
  });

  it('matches finite differences (< 1e-7 relative error) across all 18 constraints + internal arc equations at 100 mm machining scale', () => {
    const { entities, constraints } = buildFullConstraintFixture(100);
    assertJacobianMatchesFiniteDiff(entities, constraints, 1e-7);
  });

  it('matches finite differences (< 1e-7 relative error) for shared-endpoint tangency joined via coincident constraint', () => {
    const entities: SketchEntity[] = [
      { id: 'p0', kind: 'point', x: 0.0, y: 0.0, construction: false },
      { id: 'p1', kind: 'point', x: 1.2, y: 0.4, construction: false },
      { id: 'p1b', kind: 'point', x: 1.22, y: 0.39, construction: false },
      { id: 'p2', kind: 'point', x: 2.1, y: 1.1, construction: false },
      { id: 'ac', kind: 'point', x: 1.4, y: 1.3, construction: false },
      { id: 'l0', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
      {
        id: 'arc0',
        kind: 'arc',
        centerPointId: 'ac',
        startPointId: 'p1b',
        endPointId: 'p2',
        radius: 0.95,
        ccw: true,
        construction: false,
      },
    ];
    const constraints: SketchConstraint[] = [
      { id: 'coinc', kind: 'coincident', pointAId: 'p1', pointBId: 'p1b', driving: true },
      { id: 'tan', kind: 'tangent', entityAId: 'l0', entityBId: 'arc0', driving: true },
    ];
    assertJacobianMatchesFiniteDiff(entities, constraints, 1e-7);
  });
});
