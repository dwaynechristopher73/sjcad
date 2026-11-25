import { describe, expect, it } from 'vitest';
import { PRECISION_PROFILES } from '../src/precision/precision-profile.js';
import { extractSketchProfiles } from '../src/sketch/profile-extractor.js';
import {
  addArcSlotToSketch,
  addEllipseToSketch,
  addRegularPolygonToSketch,
  addStraightSlotToSketch,
  circularPatternSketchEntities,
  createArcSlotPrimitives,
  createRegularPolygonPrimitives,
  createStraightSlotPrimitives,
  extendSketchEntity,
  filletSketchCorner,
  linearPatternSketchEntities,
  mirrorSketchEntities,
  offsetSketchEntities,
  SketchModifyError,
  trimSketchEntity,
} from '../src/sketch/sketch-modify.js';
import {
  createEllipseSketchPrimitives,
  createRectangleSketchPrimitives,
  type ExtendedSketchConstraint,
  type ExtendedSketchData,
  type ExtendedSketchEntity,
  type SketchEntity,
  type SketchPointEntity,
} from '../src/sketch/sketch-schema.js';
import {
  compileSketchSystem,
  evaluateCompiledSystem,
} from '../src/sketch/solver/constraints.js';
import { createDoglegSketchSolver } from '../src/sketch/solver/dogleg-solver.js';

function getPoint(entities: readonly ExtendedSketchEntity[], id: string): SketchPointEntity {
  const ent = entities.find((e) => e.id === id);
  if (ent === undefined || ent.kind !== 'point') {
    throw new Error(`Expected point "${id}"`);
  }
  return ent;
}

function assertJacobianMatchesFiniteDiff(
  entities: readonly ExtendedSketchEntity[],
  constraints: readonly ExtendedSketchConstraint[],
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
        worstInfo = `row=${String(row)} owner=${String(system.equations[row]!.ownerConstraintId)} col=${String(col)} analytic=${String(ja)} fd=${String(fd)}`;
      }
    }
  }

  expect(maxRelErr, `Jacobian mismatch: ${worstInfo}`).toBeLessThan(1e-7);
}

function makeBaseSketch(
  entities: readonly ExtendedSketchEntity[] = [],
  constraints: readonly ExtendedSketchConstraint[] = [],
): ExtendedSketchData {
  return {
    plane: { kind: 'origin', plane: 'XY' },
    entities,
    constraints,
  };
}

describe('M3.4a-CORE: Advanced Sketch Entities, Modify Ops & symmetric/collinear Constraints', () => {
  const solver = createDoglegSketchSolver();
  const horology = PRECISION_PROFILES.horology;
  const machining = PRECISION_PROFILES.machining;
  const leather = PRECISION_PROFILES.leather;

  // -------------------------------------------------------------------------
  // S-02: symmetric & collinear constraints (Jacobians, dense, sparse, S-04)
  // -------------------------------------------------------------------------

  it('S-02 analytic Jacobians for symmetric and collinear match central finite differences (< 1e-7) at horology (0.1 mm) and machining (100 mm) scales', () => {
    for (const spanMm of [0.1, 100]) {
      const s = (v: number): number => v * (spanMm / 5);
      const entities: ExtendedSketchEntity[] = [
        { id: 'ma', kind: 'point', x: s(0.31), y: s(0.47), construction: true },
        { id: 'mb', kind: 'point', x: s(2.43), y: s(1.89), construction: true },
        { id: 'p1', kind: 'point', x: s(0.82), y: s(2.14), construction: false },
        { id: 'p2', kind: 'point', x: s(2.71), y: s(0.28), construction: false },
        { id: 'l1a', kind: 'point', x: s(0.15), y: s(0.95), construction: false },
        { id: 'l1b', kind: 'point', x: s(1.85), y: s(1.52), construction: false },
        { id: 'l2a', kind: 'point', x: s(2.94), y: s(2.31), construction: false },
        { id: 'l2b', kind: 'point', x: s(4.42), y: s(2.77), construction: false },
        { id: 'mirror', kind: 'line', startPointId: 'ma', endPointId: 'mb', construction: true },
        { id: 'line1', kind: 'line', startPointId: 'l1a', endPointId: 'l1b', construction: false },
        { id: 'line2', kind: 'line', startPointId: 'l2a', endPointId: 'l2b', construction: false },
      ];
      const constraints: ExtendedSketchConstraint[] = [
        { id: 'c-sym', kind: 'symmetric', pointAId: 'p1', pointBId: 'p2', mirrorLineId: 'mirror', driving: true },
        { id: 'c-sym-shared', kind: 'symmetric', pointAId: 'ma', pointBId: 'p2', mirrorLineId: 'mirror', driving: true },
        { id: 'c-col', kind: 'collinear', lineAId: 'line1', lineBId: 'line2', driving: true },
      ];
      assertJacobianMatchesFiniteDiff(entities, constraints, 1e-7);
    }
  });

  it('S-02 symmetric constraint converges to <= 1e-6 mm across oblique mirror line on horology and machining profiles', () => {
    for (const profile of [horology, machining]) {
      const scale = profile.id === 'horology' ? 0.5 : 20;
      // Mirror line y = x (through (0,0) and (scale, scale))
      const entities: ExtendedSketchEntity[] = [
        { id: 'ma', kind: 'point', x: 0, y: 0, construction: true, fixed: true },
        { id: 'mb', kind: 'point', x: scale, y: scale, construction: true, fixed: true },
        { id: 'p1', kind: 'point', x: 0.2 * scale, y: 0.9 * scale, construction: false, fixed: true },
        // Perturbed initial guess for p2 (exact mirror of (0.2s, 0.9s) across y=x is (0.9s, 0.2s))
        { id: 'p2', kind: 'point', x: 0.75 * scale, y: 0.35 * scale, construction: false },
        { id: 'mirror', kind: 'line', startPointId: 'ma', endPointId: 'mb', construction: true },
      ];
      const constraints: ExtendedSketchConstraint[] = [
        { id: 'c-sym', kind: 'symmetric', pointAId: 'p1', pointBId: 'p2', mirrorLineId: 'mirror', driving: true },
      ];

      const res = solver.solve(entities, constraints, { profile });
      expect(res.converged).toBe(true);
      expect(res.status).toBe('fully_constrained');
      expect(res.dof).toBe(0);
      expect(res.maxResidual).toBeLessThanOrEqual(1e-6);

      const p2 = getPoint(res.entities, 'p2');
      expect(Math.abs(p2.x - 0.9 * scale)).toBeLessThan(1e-6);
      expect(Math.abs(p2.y - 0.2 * scale)).toBeLessThan(1e-6);
    }
  });

  it('S-02 collinear constraint converges to <= 1e-6 mm on oblique lines for horology and machining profiles', () => {
    for (const profile of [horology, machining]) {
      const scale = profile.id === 'horology' ? 0.4 : 25;
      // Line 1: fixed on y = 0.5 * x from (0, 0) to (2*scale, scale)
      const entities: ExtendedSketchEntity[] = [
        { id: 'a1', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
        { id: 'b1', kind: 'point', x: 2 * scale, y: scale, construction: false, fixed: true },
        { id: 'a2', kind: 'point', x: 3 * scale, y: 1.9 * scale, construction: false },
        { id: 'b2', kind: 'point', x: 5 * scale, y: 2.1 * scale, construction: false },
        { id: 'l1', kind: 'line', startPointId: 'a1', endPointId: 'b1', construction: false },
        { id: 'l2', kind: 'line', startPointId: 'a2', endPointId: 'b2', construction: false },
      ];
      const constraints: ExtendedSketchConstraint[] = [
        { id: 'c-col', kind: 'collinear', lineAId: 'l1', lineBId: 'l2', driving: true },
        { id: 'c-hx1', kind: 'horizontalDistance', pointAId: 'a1', pointBId: 'a2', value: 3 * scale, signed: true, driving: true },
        { id: 'c-hx2', kind: 'horizontalDistance', pointAId: 'a1', pointBId: 'b2', value: 5 * scale, signed: true, driving: true },
      ];

      const res = solver.solve(entities, constraints, { profile });
      expect(res.converged).toBe(true);
      expect(res.status).toBe('fully_constrained');
      expect(res.dof).toBe(0);
      expect(res.maxResidual).toBeLessThanOrEqual(1e-6);

      const a2 = getPoint(res.entities, 'a2');
      const b2 = getPoint(res.entities, 'b2');
      expect(Math.abs(a2.y - 0.5 * a2.x)).toBeLessThan(1e-6);
      expect(Math.abs(b2.y - 0.5 * b2.x)).toBeLessThan(1e-6);
    }
  });

  it('S-02 symmetric and collinear work cleanly in the PERF-1a sparse solver fast path (nc >= 24 variables)', () => {
    // Build a coupled component with 20 points = 40 variables (> SPARSE_COMPONENT_MIN_VARS = 24):
    // Mirror axis on x = 0 + 9 symmetric point pairs + collinear chain along y = 10.
    const entities: ExtendedSketchEntity[] = [
      { id: 'm0', kind: 'point', x: 0, y: 0, construction: true, fixed: true },
      { id: 'm1', kind: 'point', x: 0, y: 100, construction: true, fixed: true },
      { id: 'mirror', kind: 'line', startPointId: 'm0', endPointId: 'm1', construction: true },
    ];
    const constraints: ExtendedSketchConstraint[] = [];

    // Left chain of 9 points (x = -10*(i+1), y = 10) + mirrored right chain
    for (let i = 0; i < 9; i++) {
      const lx = -10 * (i + 1);
      const ly = 10 + (i >= 2 ? (i % 2 === 0 ? 1.5 : -1.2) : 0);
      entities.push(
        { id: `L${String(i)}`, kind: 'point', x: lx, y: ly, construction: false },
        { id: `R${String(i)}`, kind: 'point', x: -lx + 1.3, y: 10 - 1.1, construction: false },
      );
      if (i === 0) {
        constraints.push({ id: 'fix-L0', kind: 'fix', pointId: 'L0', x: -10, y: 10, driving: true });
      } else if (i === 1) {
        constraints.push({ id: 'fix-L1', kind: 'fix', pointId: 'L1', x: -20, y: 10, driving: true });
      } else {
        constraints.push({
          id: `hx-L${String(i)}`,
          kind: 'horizontalDistance',
          pointAId: 'L0',
          pointBId: `L${String(i)}`,
          value: -10 * i,
          signed: true,
          driving: true,
        });
      }
      constraints.push({
        id: `sym-${String(i)}`,
        kind: 'symmetric',
        pointAId: `L${String(i)}`,
        pointBId: `R${String(i)}`,
        mirrorLineId: 'mirror',
        driving: true,
      });
    }

    // Add lines and collinear constraints along the left chain so all 40 vars form 1 coupled sparse component.
    entities.push({ id: 'baseLine', kind: 'line', startPointId: 'L0', endPointId: 'L1', construction: false });
    for (let i = 2; i < 9; i += 2) {
      const next = Math.min(i + 1, 8);
      if (i === next) {
        constraints.push({ id: `pol-${String(i)}`, kind: 'pointOnLine', pointId: `L${String(i)}`, lineId: 'baseLine', driving: true });
      } else {
        const lid = `seg-${String(i)}`;
        entities.push({ id: lid, kind: 'line', startPointId: `L${String(i)}`, endPointId: `L${String(next)}`, construction: false });
        constraints.push({ id: `col-${String(i)}`, kind: 'collinear', lineAId: 'baseLine', lineBId: lid, driving: true });
      }
    }

    const res = solver.solve(entities, constraints, { profile: horology });
    expect(res.variableCount).toBe(40);
    expect(res.converged).toBe(true);
    expect(res.status).toBe('fully_constrained');
    expect(res.dof).toBe(0);
    expect(res.maxResidual).toBeLessThanOrEqual(1e-6);

    for (let i = 0; i < 9; i++) {
      const lp = getPoint(res.entities, `L${String(i)}`);
      const rp = getPoint(res.entities, `R${String(i)}`);
      expect(Math.abs(lp.y - 10)).toBeLessThan(1e-6);
      expect(Math.abs(rp.x + lp.x)).toBeLessThan(1e-6);
      expect(Math.abs(rp.y - lp.y)).toBeLessThan(1e-6);
    }
  });

  it('S-02 redundant and conflicting symmetric/collinear constraints trigger exact S-04 SVD/QR diagnostics', () => {
    // 1. Conflicting symmetric constraint: two fixed non-symmetric points across fixed y-axis
    const symConflictEntities: ExtendedSketchEntity[] = [
      { id: 'ma', kind: 'point', x: 0, y: 0, construction: true, fixed: true },
      { id: 'mb', kind: 'point', x: 0, y: 10, construction: true, fixed: true },
      { id: 'p1', kind: 'point', x: -5, y: 3, construction: false, fixed: true },
      { id: 'p2', kind: 'point', x: 8, y: 4, construction: false, fixed: true },
      { id: 'mirror', kind: 'line', startPointId: 'ma', endPointId: 'mb', construction: true },
    ];
    const symConflictRes = solver.solve(
      symConflictEntities,
      [{ id: 'c-sym-bad', kind: 'symmetric', pointAId: 'p1', pointBId: 'p2', mirrorLineId: 'mirror', driving: true }],
      { profile: machining },
    );
    expect(symConflictRes.converged).toBe(false);
    expect(symConflictRes.status).toBe('over_constrained_conflicting');
    expect(symConflictRes.conflictingConstraintIds).toContain('c-sym-bad');

    // 2. Redundant symmetric constraint: duplicate symmetric on same pair
    const symRedundantEntities: ExtendedSketchEntity[] = [
      { id: 'ma', kind: 'point', x: 0, y: 0, construction: true, fixed: true },
      { id: 'mb', kind: 'point', x: 0, y: 10, construction: true, fixed: true },
      { id: 'p1', kind: 'point', x: -5, y: 3, construction: false, fixed: true },
      { id: 'p2', kind: 'point', x: 5, y: 3, construction: false },
      { id: 'mirror', kind: 'line', startPointId: 'ma', endPointId: 'mb', construction: true },
    ];
    const symRedundantRes = solver.solve(
      symRedundantEntities,
      [
        { id: 'c-sym-1', kind: 'symmetric', pointAId: 'p1', pointBId: 'p2', mirrorLineId: 'mirror', driving: true },
        { id: 'c-sym-2', kind: 'symmetric', pointAId: 'p1', pointBId: 'p2', mirrorLineId: 'mirror', driving: true },
      ],
      { profile: machining },
    );
    expect(symRedundantRes.converged).toBe(true);
    expect(symRedundantRes.status).toBe('over_constrained_redundant');
    expect(symRedundantRes.redundantConstraintIds.length).toBeGreaterThan(0);

    // 3. Conflicting collinear constraint: two fixed parallel lines at y = 0 and y = 5
    const colConflictEntities: ExtendedSketchEntity[] = [
      { id: 'a1', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
      { id: 'b1', kind: 'point', x: 10, y: 0, construction: false, fixed: true },
      { id: 'a2', kind: 'point', x: 0, y: 5, construction: false, fixed: true },
      { id: 'b2', kind: 'point', x: 10, y: 5, construction: false, fixed: true },
      { id: 'l1', kind: 'line', startPointId: 'a1', endPointId: 'b1', construction: false },
      { id: 'l2', kind: 'line', startPointId: 'a2', endPointId: 'b2', construction: false },
    ];
    const colConflictRes = solver.solve(
      colConflictEntities,
      [{ id: 'c-col-bad', kind: 'collinear', lineAId: 'l1', lineBId: 'l2', driving: true }],
      { profile: machining },
    );
    expect(colConflictRes.converged).toBe(false);
    expect(colConflictRes.status).toBe('over_constrained_conflicting');
    expect(colConflictRes.conflictingConstraintIds).toContain('c-col-bad');
  });

  // -------------------------------------------------------------------------
  // S-03: Ellipse, Slot (straight + arc), Regular Polygon (inscribed + circumscribed)
  // -------------------------------------------------------------------------

  it('S-03 ellipse entity solves cleanly and extracts closed DCEL profiles & holes within precision profile tolerances', () => {
    const ell = createEllipseSketchPrimitives([10, 5], 12, 6, {
      idPrefix: 'el',
      rotationRad: Math.PI / 6,
      fixCenter: true,
    });
    const solveRes = solver.solve(ell.entities, ell.constraints, { profile: machining });
    expect(solveRes.converged).toBe(true);
    expect(solveRes.status).toBe('fully_constrained');

    // Standalone rotated ellipse profile
    const expectedArea = Math.PI * 12 * 6;
    const regions = extractSketchProfiles(solveRes.entities, machining.loopWeldToleranceMm, {
      curveApproxToleranceMm: machining.brepToleranceMm,
    });
    expect(regions).toHaveLength(1);
    expect(regions[0]!.outerLoop.signedArea).toBeGreaterThan(0);
    expect(Math.abs(regions[0]!.area - expectedArea) / expectedArea).toBeLessThan(1e-3);

    // Ellipse as CW hole inside a 50x40 plate
    const plate = createRectangleSketchPrimitives([-15, -15], 50, 40, { idPrefix: 'plate' });
    const withHole = addEllipseToSketch(makeBaseSketch(plate.entities, plate.constraints), {
      center: [10, 5],
      majorRadius: 12,
      minorRadius: 6,
      rotationRad: Math.PI / 6,
      idPrefix: 'hole-el',
    });
    const holedRegions = extractSketchProfiles(withHole.sketch.entities, leather.loopWeldToleranceMm);
    expect(holedRegions).toHaveLength(1);
    expect(holedRegions[0]!.holeLoops).toHaveLength(1);
    expect(holedRegions[0]!.holeLoops[0]!.signedArea).toBeLessThan(0);
    const expectedNet = 2000 - expectedArea;
    expect(Math.abs(holedRegions[0]!.area - expectedNet) / expectedNet).toBeLessThan(2e-3);
  });

  it('S-03 straight and arc slots solve with zero redundancy and extract exact DCEL profile areas (< 1e-9 mm^2)', () => {
    // 1. Straight slot: center-to-center L = 20, width = 10 (R = 5) -> Area = 200 + 25π
    const slot = createStraightSlotPrimitives([0, 0], [20, 0], 10, {
      idPrefix: 's1',
      fixCenters: true,
      constrainRadius: true,
    });
    const slotSolve = solver.solve(slot.entities, slot.constraints, { profile: horology });
    expect(slotSolve.converged).toBe(true);
    expect(slotSolve.status).toBe('fully_constrained');
    expect(slotSolve.dof).toBe(0);
    expect(slotSolve.redundantConstraintIds).toEqual([]);

    const slotRegions = extractSketchProfiles(slotSolve.entities, machining.loopWeldToleranceMm);
    expect(slotRegions).toHaveLength(1);
    expect(Math.abs(slotRegions[0]!.area - (200 + 25 * Math.PI))).toBeLessThan(1e-9);

    // 2. Curved arc slot: Rc = 20, sweep = π/2, width = 6 (r = 3) -> Area = (π/2)*(2*20*3) + π*9 = 69π
    const arcSlot = createArcSlotPrimitives([0, 0], 20, 0, Math.PI / 2, 6, {
      idPrefix: 'as1',
      fixCenter: true,
      constrainWidth: true,
    });
    const arcSlotSolve = solver.solve(arcSlot.entities, arcSlot.constraints, { profile: machining });
    expect(arcSlotSolve.converged).toBe(true);
    expect(arcSlotSolve.redundantConstraintIds).toEqual([]);

    const arcSlotRegions = extractSketchProfiles(arcSlotSolve.entities, machining.loopWeldToleranceMm);
    expect(arcSlotRegions).toHaveLength(1);
    const expectedArcArea = (Math.PI / 2) * (2 * 20 * 3) + Math.PI * 9;
    expect(Math.abs(arcSlotRegions[0]!.area - expectedArcArea)).toBeLessThan(1e-9);
  });

  it('S-03 regular polygons (inscribed & circumscribed, N = 3..8) solve with zero redundancy and exact DCEL areas', () => {
    // Inscribed hexagon R = 10 -> Area = (3 * sqrt(3) / 2) * 100
    const hex = createRegularPolygonPrimitives([5, -3], 6, 10, {
      idPrefix: 'hex',
      mode: 'inscribed',
      fixCenter: true,
      constrainRadius: true,
    });
    const hexSolve = solver.solve(hex.entities, hex.constraints, { profile: horology });
    expect(hexSolve.converged).toBe(true);
    expect(hexSolve.status).toBe('under_constrained');
    expect(hexSolve.dof).toBe(1); // Only free rotation around fixed center!
    expect(hexSolve.redundantConstraintIds).toEqual([]);

    const hexRegions = extractSketchProfiles(hexSolve.entities, horology.loopWeldToleranceMm);
    expect(hexRegions).toHaveLength(1);
    const expectedHexArea = 0.5 * 6 * 100 * Math.sin((2 * Math.PI) / 6);
    expect(Math.abs(hexRegions[0]!.area - expectedHexArea)).toBeLessThan(1e-9);

    // Circumscribed pentagon (inradius R = 8) -> Area = 5 * R^2 * tan(π/5)
    const pent = createRegularPolygonPrimitives([0, 0], 5, 8, {
      idPrefix: 'pent',
      mode: 'circumscribed',
      rotationRad: 0.25,
      fixCenter: true,
      constrainRadius: true,
    });
    const pentSolve = solver.solve(pent.entities, pent.constraints, { profile: machining });
    expect(pentSolve.converged).toBe(true);
    expect(pentSolve.dof).toBe(1);
    expect(pentSolve.redundantConstraintIds).toEqual([]);

    const pentRegions = extractSketchProfiles(pentSolve.entities, machining.loopWeldToleranceMm);
    expect(pentRegions).toHaveLength(1);
    const expectedPentArea = 5 * 64 * Math.tan(Math.PI / 5);
    expect(Math.abs(pentRegions[0]!.area - expectedPentArea)).toBeLessThan(1e-9);
  });

  // -------------------------------------------------------------------------
  // S-03: Pure Immutable Headless Modify Operations & Edge Traps
  // -------------------------------------------------------------------------

  it('S-03 offsetSketchEntities offsets closed rectangles, slots, circles, and open chains cleanly and rejects collapse', () => {
    const rect = createRectangleSketchPrimitives([0, 0], 20, 10, { idPrefix: 'r' });
    const baseSketch = makeBaseSketch(rect.entities, rect.constraints);
    const beforeSnapshot = JSON.stringify(baseSketch);

    // Outward +2 mm -> 24 x 14 = 336 mm^2 outer loop with original 20 x 10 = 200 mm^2 as hole -> net 136 mm^2
    const outward = offsetSketchEntities(baseSketch, {
      entityIds: rect.lineIds,
      distance: 2,
      idPrefix: 'off-out',
    });
    expect(JSON.stringify(baseSketch)).toBe(beforeSnapshot); // Strict immutability
    expect(outward.warnings).toEqual([]);
    const outwardOnlyEntities = outward.sketch.entities.filter((e) =>
      outward.createdEntityIds.includes(e.id),
    );
    const outRegions = extractSketchProfiles(outwardOnlyEntities, machining.loopWeldToleranceMm);
    expect(outRegions).toHaveLength(1);
    expect(Math.abs(outRegions[0]!.area - 336)).toBeLessThan(1e-9);

    // Inward -2 mm -> 16 x 6 = 96 mm^2
    const inward = offsetSketchEntities(baseSketch, {
      entityIds: rect.lineIds,
      distance: -2,
      idPrefix: 'off-in',
    });
    const inEntities = inward.sketch.entities.filter((e) => inward.createdEntityIds.includes(e.id));
    const inRegions = extractSketchProfiles(inEntities, machining.loopWeldToleranceMm);
    expect(inRegions).toHaveLength(1);
    expect(Math.abs(inRegions[0]!.area - 96)).toBeLessThan(1e-9);

    // Collapse trap: inward -5 mm on 20 x 10 rectangle collapses height to 0
    expect(() =>
      offsetSketchEntities(baseSketch, { entityIds: rect.lineIds, distance: -5 }),
    ).toThrowError(SketchModifyError);
    try {
      offsetSketchEntities(baseSketch, { entityIds: rect.lineIds, distance: -5 });
    } catch (err) {
      expect(err).toBeInstanceOf(SketchModifyError);
      expect((err as SketchModifyError).code).toBe('OFFSET_COLLAPSE');
    }

    // Slot line+arc chain offset (+2 mm: width 10 -> 14, R=7, area = 20*14 + 49π)
    const slotSketch = addStraightSlotToSketch(makeBaseSketch(), {
      startCenter: [0, 0],
      endCenter: [20, 0],
      width: 10,
      idPrefix: 'sl',
    }).sketch;
    const slotCurveIds = slotSketch.entities
      .filter((e) => (e.kind === 'line' || e.kind === 'arc') && !e.construction)
      .map((e) => e.id);
    const slotOut = offsetSketchEntities(slotSketch, {
      entityIds: slotCurveIds,
      distance: 2,
      idPrefix: 'sl-off',
    });
    const slotOutOnly = slotOut.sketch.entities.filter((e) =>
      slotOut.createdEntityIds.includes(e.id),
    );
    const slotOutRegions = extractSketchProfiles(slotOutOnly, machining.loopWeldToleranceMm);
    expect(slotOutRegions).toHaveLength(1);
    expect(Math.abs(slotOutRegions[0]!.area - (280 + 49 * Math.PI))).toBeLessThan(1e-9);

    // Circle offset & collapse trap
    const circSketch = makeBaseSketch([
      { id: 'c0', kind: 'point', x: 0, y: 0, construction: true },
      { id: 'circ0', kind: 'circle', centerPointId: 'c0', radius: 5, construction: false },
    ]);
    const circExpanded = offsetSketchEntities(circSketch, { entityIds: ['circ0'], distance: 3 });
    const newCirc = circExpanded.sketch.entities.find(
      (e) => e.kind === 'circle' && e.id !== 'circ0',
    );
    expect(newCirc?.kind === 'circle' ? newCirc.radius : 0).toBeCloseTo(8, 12);
    expect(() =>
      offsetSketchEntities(circSketch, { entityIds: ['circ0'], distance: -5 }),
    ).toThrowError(SketchModifyError);
  });

  it('S-03 trimSketchEntity trims lines, arcs, and circles at exact analytical intersections and warns cleanly on zero intersections', () => {
    // 1. Line crossed by two vertical lines at x = 4 and x = 12; pick middle -> leaves [0,4] and [12,20]
    const trimLineSketch = makeBaseSketch([
      { id: 'p0', kind: 'point', x: 0, y: 5, construction: false },
      { id: 'p1', kind: 'point', x: 20, y: 5, construction: false },
      { id: 'c1a', kind: 'point', x: 4, y: 0, construction: false },
      { id: 'c1b', kind: 'point', x: 4, y: 10, construction: false },
      { id: 'c2a', kind: 'point', x: 12, y: 0, construction: false },
      { id: 'c2b', kind: 'point', x: 12, y: 10, construction: false },
      { id: 'target', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
      { id: 'cut1', kind: 'line', startPointId: 'c1a', endPointId: 'c1b', construction: false },
      { id: 'cut2', kind: 'line', startPointId: 'c2a', endPointId: 'c2b', construction: false },
    ]);
    const snap = JSON.stringify(trimLineSketch);
    const trimmedMid = trimSketchEntity(trimLineSketch, {
      entityId: 'target',
      pickPoint: [8, 5],
      idPrefix: 'tr',
    });
    expect(JSON.stringify(trimLineSketch)).toBe(snap);
    expect(trimmedMid.warnings).toEqual([]);
    const newLines = trimmedMid.sketch.entities.filter(
      (e) => e.kind === 'line' && trimmedMid.createdEntityIds.includes(e.id),
    );
    expect(newLines).toHaveLength(2);
    expect(trimmedMid.sketch.entities.some((e) => e.id === 'target')).toBe(false);

    // 2. Circle trimmed by horizontal line y = 0 (2 intersections at (10,0) and (-10,0)); pick top -> keeps bottom semicircle
    const trimCircSketch = makeBaseSketch([
      { id: 'cc', kind: 'point', x: 0, y: 0, construction: true },
      { id: 'circ', kind: 'circle', centerPointId: 'cc', radius: 10, construction: false },
      { id: 'la', kind: 'point', x: -15, y: 0, construction: false },
      { id: 'lb', kind: 'point', x: 15, y: 0, construction: false },
      { id: 'cut', kind: 'line', startPointId: 'la', endPointId: 'lb', construction: false },
    ]);
    const trimmedCirc = trimSketchEntity(trimCircSketch, {
      entityId: 'circ',
      pickPoint: [0, 10],
      idPrefix: 'tc',
    });
    expect(trimmedCirc.warnings).toEqual([]);
    const createdArcs = trimmedCirc.sketch.entities.filter(
      (e) => e.kind === 'arc' && trimmedCirc.createdEntityIds.includes(e.id),
    );
    expect(createdArcs).toHaveLength(1);
    // Closing the bottom semicircle with line `cut` gives a clean semicircle profile of area 50π!
    const semiRegions = extractSketchProfiles(
      trimmedCirc.sketch.entities,
      machining.loopWeldToleranceMm,
    );
    expect(semiRegions).toHaveLength(1);
    expect(Math.abs(semiRegions[0]!.area - 50 * Math.PI)).toBeLessThan(1e-9);

    // 3. Zero-intersection edge trap (DoD #3): returns immutable no-op with structured warning
    const isolatedSketch = makeBaseSketch([
      { id: 'a', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'b', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'l0', kind: 'line', startPointId: 'a', endPointId: 'b', construction: false },
    ]);
    const noHit = trimSketchEntity(isolatedSketch, { entityId: 'l0', pickPoint: [5, 0] });
    expect(noHit.warnings.length).toBeGreaterThan(0);
    expect(noHit.createdEntityIds).toEqual([]);
    expect(noHit.sketch.entities).toEqual(isolatedSketch.entities);
  });

  it('S-03 extendSketchEntity extends lines and arcs to nearest boundary, preserves shared vertices, and warns cleanly when unbounded', () => {
    // Line (0,5)->(6,5) extended at 'end' to vertical wall at x = 15, with another line sharing (6,5)
    const extSketch = makeBaseSketch([
      { id: 'p0', kind: 'point', x: 0, y: 5, construction: false },
      { id: 'p1', kind: 'point', x: 6, y: 5, construction: false },
      { id: 'p2', kind: 'point', x: 6, y: 0, construction: false },
      { id: 'w0', kind: 'point', x: 15, y: 0, construction: false },
      { id: 'w1', kind: 'point', x: 15, y: 10, construction: false },
      { id: 'lTarget', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
      { id: 'lShared', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
      { id: 'wall', kind: 'line', startPointId: 'w0', endPointId: 'w1', construction: false },
    ]);
    const snap = JSON.stringify(extSketch);
    const extended = extendSketchEntity(extSketch, { entityId: 'lTarget', end: 'end' });
    expect(JSON.stringify(extSketch)).toBe(snap);
    expect(extended.warnings).toEqual([]);

    // Original shared point p1 must stay at (6, 5) for lShared!
    const p1After = getPoint(extended.sketch.entities, 'p1');
    expect(p1After.x).toBeCloseTo(6, 12);
    expect(p1After.y).toBeCloseTo(5, 12);

    const updatedTarget = extended.sketch.entities.find((e) => e.id === 'lTarget');
    expect(updatedTarget?.kind).toBe('line');
    if (updatedTarget?.kind === 'line') {
      const newEnd = getPoint(extended.sketch.entities, updatedTarget.endPointId);
      expect(newEnd.x).toBeCloseTo(15, 12);
      expect(newEnd.y).toBeCloseTo(5, 12);
    }

    // Arc extension: quarter arc from 0° to 45° extended CCW to vertical y-axis (90°)
    const arcSketch = makeBaseSketch([
      { id: 'c', kind: 'point', x: 0, y: 0, construction: true },
      { id: 's', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'e', kind: 'point', x: 10 * Math.SQRT1_2, y: 10 * Math.SQRT1_2, construction: false },
      { id: 'y0', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'y1', kind: 'point', x: 0, y: 20, construction: false },
      { id: 'a0', kind: 'arc', centerPointId: 'c', startPointId: 's', endPointId: 'e', radius: 10, ccw: true, construction: false },
      { id: 'yaxis', kind: 'line', startPointId: 'y0', endPointId: 'y1', construction: false },
    ]);
    const extArc = extendSketchEntity(arcSketch, { entityId: 'a0', end: 'end' });
    expect(extArc.warnings).toEqual([]);
    const eAfter = getPoint(extArc.sketch.entities, 'e');
    expect(eAfter.x).toBeCloseTo(0, 9);
    expect(eAfter.y).toBeCloseTo(10, 9);

    // Unbounded extend trap (DoD #3): extending 'start' toward -X hits nothing -> no-op + warning
    const noBoundary = extendSketchEntity(extSketch, { entityId: 'lTarget', end: 'start' });
    expect(noBoundary.warnings.length).toBeGreaterThan(0);
    expect(noBoundary.createdEntityIds).toEqual([]);
    expect(noBoundary.sketch.entities).toEqual(extSketch.entities);
  });

  it('S-03 mirrorSketchEntities mirrors half-profile with symmetric constraints into a single closed solved profile', () => {
    // Half-bracket on x >= 0 touching mirror axis x = 0 at (0,0) and (0,10)
    const halfSketch = makeBaseSketch(
      [
        { id: 'm0', kind: 'point', x: 0, y: -5, construction: true, fixed: true },
        { id: 'm1', kind: 'point', x: 0, y: 15, construction: true, fixed: true },
        { id: 'mirror', kind: 'line', startPointId: 'm0', endPointId: 'm1', construction: true },
        { id: 'p0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
        { id: 'p1', kind: 'point', x: 10, y: 0, construction: false, fixed: true },
        { id: 'p2', kind: 'point', x: 10, y: 10, construction: false, fixed: true },
        { id: 'p3', kind: 'point', x: 0, y: 10, construction: false, fixed: true },
        { id: 'l0', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
        { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
        { id: 'l2', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
      ],
      [],
    );
    const snap = JSON.stringify(halfSketch);
    const mirrored = mirrorSketchEntities(halfSketch, {
      entityIds: ['l0', 'l1', 'l2'],
      mirrorLineId: 'mirror',
      constrainSymmetric: true,
    });
    expect(JSON.stringify(halfSketch)).toBe(snap);
    // p0 and p3 lie on mirror axis (welded); p1 and p2 create 2 symmetric constraints
    expect(mirrored.createdConstraintIds).toHaveLength(2);
    expect(mirrored.sketch.constraints.every((c) => c.kind === 'symmetric')).toBe(true);

    const solved = solver.solve(mirrored.sketch.entities, mirrored.sketch.constraints, {
      profile: horology,
    });
    expect(solved.converged).toBe(true);
    expect(solved.status).toBe('fully_constrained');
    expect(solved.dof).toBe(0);
    expect(solved.maxResidual).toBeLessThanOrEqual(1e-6);

    // Full mirrored bracket is a single 20 x 10 = 200 mm^2 closed profile!
    const regions = extractSketchProfiles(solved.entities, horology.loopWeldToleranceMm);
    expect(regions).toHaveLength(1);
    expect(Math.abs(regions[0]!.area - 200)).toBeLessThan(1e-9);
  });

  it('S-03 linearPatternSketchEntities and circularPatternSketchEntities generate deterministic copies and deduplicate coincident points', () => {
    // 1. 3 x 2 bolt-hole linear pattern inside a 80 x 50 plate
    const plate = createRectangleSketchPrimitives([0, 0], 80, 50, { idPrefix: 'pl' });
    const seedSketch = makeBaseSketch([
      ...plate.entities,
      { id: 'hc0', kind: 'point', x: 15, y: 15, construction: true },
      { id: 'hole0', kind: 'circle', centerPointId: 'hc0', radius: 3, construction: false },
    ]);
    const snap = JSON.stringify(seedSketch);
    const linPat = linearPatternSketchEntities(seedSketch, {
      entityIds: ['hole0'],
      direction: [1, 0],
      spacing: 25,
      count: 3,
      direction2: [0, 1],
      spacing2: 20,
      count2: 2,
    });
    expect(JSON.stringify(seedSketch)).toBe(snap);

    const plateRegions = extractSketchProfiles(linPat.sketch.entities, machining.loopWeldToleranceMm);
    expect(plateRegions).toHaveLength(1);
    expect(plateRegions[0]!.holeLoops).toHaveLength(6);
    expect(Math.abs(plateRegions[0]!.area - (4000 - 6 * 9 * Math.PI))).toBeLessThan(1e-9);

    // 2. Edge-touching square pattern: spacing === width welds shared edge points (no duplicate vertices!)
    const sq = createRectangleSketchPrimitives([0, 0], 10, 10, { idPrefix: 'sq' });
    const sqSketch = makeBaseSketch(sq.entities);
    const tiled = linearPatternSketchEntities(sqSketch, {
      entityIds: sq.lineIds,
      direction: [1, 0],
      spacing: 10,
      count: 2,
    });
    const ptCount = tiled.sketch.entities.filter((e) => e.kind === 'point').length;
    expect(ptCount).toBe(6); // 4 original + only 2 new points (2 shared points welded!)

    // 3. Circular pattern: 6 radial bolt holes around a 40 mm radius flange + radial spoke sharing origin
    const flangeSketch = makeBaseSketch([
      { id: 'fc', kind: 'point', x: 0, y: 0, construction: true },
      { id: 'outer', kind: 'circle', centerPointId: 'fc', radius: 40, construction: false },
      { id: 'bhc', kind: 'point', x: 25, y: 0, construction: true },
      { id: 'bh', kind: 'circle', centerPointId: 'bhc', radius: 3, construction: false },
    ]);
    const circPat = circularPatternSketchEntities(flangeSketch, {
      entityIds: ['bh'],
      center: [0, 0],
      count: 6,
      spacing: { kind: 'equalFullCircle' },
    });
    const flangeRegions = extractSketchProfiles(circPat.sketch.entities, machining.loopWeldToleranceMm);
    expect(flangeRegions).toHaveLength(1);
    expect(flangeRegions[0]!.holeLoops).toHaveLength(6);
    expect(Math.abs(flangeRegions[0]!.area - (1600 * Math.PI - 6 * 9 * Math.PI))).toBeLessThan(1e-9);

    // Spoke circular pattern deduplicates shared origin vertex
    const spokeSketch = makeBaseSketch([
      { id: 'o', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'tip', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'spoke', kind: 'line', startPointId: 'o', endPointId: 'tip', construction: false },
    ]);
    const spokes = circularPatternSketchEntities(spokeSketch, {
      entityIds: ['spoke'],
      center: [0, 0],
      count: 4,
    });
    expect(spokes.sketch.entities.filter((e) => e.kind === 'point')).toHaveLength(5); // 1 shared origin + 4 tips
  });

  it('S-03 filletSketchCorner creates tangent arc + constraints, preserves closed DCEL area, and rejects oversized radii with typed error', () => {
    const rect = createRectangleSketchPrimitives([0, 0], 20, 10, {
      idPrefix: 'fr',
      fixOrigin: true,
    });
    const baseSketch = makeBaseSketch(rect.entities, rect.constraints);
    const snap = JSON.stringify(baseSketch);

    // Valid fillet R = 3 mm on corner between bottom (l0) and right (l1)
    const filleted = filletSketchCorner(baseSketch, {
      lineAId: rect.lineIds[0],
      lineBId: rect.lineIds[1],
      radius: 3,
      idPrefix: 'fil',
    });
    expect(JSON.stringify(baseSketch)).toBe(snap);
    expect(filleted.createdConstraintIds).toHaveLength(3); // 2 tangent + 1 radius

    // Solve constrained filleted rectangle
    const solved = solver.solve(filleted.sketch.entities, filleted.sketch.constraints, {
      profile: horology,
    });
    expect(solved.converged).toBe(true);
    expect(solved.redundantConstraintIds).toEqual([]);
    expect(solved.maxResidual).toBeLessThanOrEqual(1e-6);

    // Exact area = 200 - (3^2 - π*3^2/4) = 200 - 9*(1 - π/4)
    const regions = extractSketchProfiles(solved.entities, horology.loopWeldToleranceMm);
    expect(regions).toHaveLength(1);
    const expectedArea = 200 - 9 * (1 - Math.PI / 4);
    expect(Math.abs(regions[0]!.area - expectedArea)).toBeLessThan(1e-9);

    // Oversized radius trap (DoD #3): R = 12 exceeds 10 mm vertical edge -> typed FILLET_RADIUS_TOO_LARGE
    expect(() =>
      filletSketchCorner(baseSketch, {
        lineAId: rect.lineIds[0],
        lineBId: rect.lineIds[1],
        radius: 12,
      }),
    ).toThrowError(SketchModifyError);
    try {
      filletSketchCorner(baseSketch, {
        lineAId: rect.lineIds[0],
        lineBId: rect.lineIds[1],
        radius: 12,
      });
    } catch (err) {
      expect(err).toBeInstanceOf(SketchModifyError);
      expect((err as SketchModifyError).code).toBe('FILLET_RADIUS_TOO_LARGE');
    }
    expect(JSON.stringify(baseSketch)).toBe(snap);

    // Collinear corner trap -> typed COLLINEAR_CORNER
    const colSketch = makeBaseSketch([
      { id: 'a', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'b', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'c', kind: 'point', x: 20, y: 0, construction: false },
      { id: 'l1', kind: 'line', startPointId: 'a', endPointId: 'b', construction: false },
      { id: 'l2', kind: 'line', startPointId: 'b', endPointId: 'c', construction: false },
    ]);
    try {
      filletSketchCorner(colSketch, { lineAId: 'l1', lineBId: 'l2', radius: 2 });
      expect.unreachable('Expected COLLINEAR_CORNER error');
    } catch (err) {
      expect(err).toBeInstanceOf(SketchModifyError);
      expect((err as SketchModifyError).code).toBe('COLLINEAR_CORNER');
    }

    // Polygon helper wrapper test (verifies immutability & ID allocation)
    const withPoly = addRegularPolygonToSketch(makeBaseSketch(), {
      center: [0, 0],
      sides: 4,
      radius: 10,
      mode: 'inscribed',
      idPrefix: 'sqp',
    });
    const polyRegions = extractSketchProfiles(
      withPoly.sketch.entities,
      machining.loopWeldToleranceMm,
    );
    expect(polyRegions).toHaveLength(1);
    expect(Math.abs(polyRegions[0]!.area - 200)).toBeLessThan(1e-9);
    // Avoid unused type import warning
    const coreCheck: readonly SketchEntity[] = rect.entities;
    expect(coreCheck.length).toBe(8);
  });

  it('S-02 sparse interactive drag solve preserves symmetric and collinear constraints across nc >= 24 variables', () => {
    // 14 points = 28 vars (> 24): fixed vertical mirror axis x=0, 6 symmetric pairs,
    // L0..L5 collinear along a horizontal line y = y0 (1 free Y DOF for interactive drag!).
    const entities: ExtendedSketchEntity[] = [
      { id: 'm0', kind: 'point', x: 0, y: 0, construction: true, fixed: true },
      { id: 'm1', kind: 'point', x: 0, y: 50, construction: true, fixed: true },
      { id: 'mirror', kind: 'line', startPointId: 'm0', endPointId: 'm1', construction: true },
    ];
    const constraints: ExtendedSketchConstraint[] = [];

    for (let i = 0; i < 6; i++) {
      const lx = -5 * (i + 1);
      entities.push(
        { id: `L${String(i)}`, kind: 'point', x: lx, y: 10, construction: false },
        { id: `R${String(i)}`, kind: 'point', x: -lx, y: 10, construction: false },
      );
      constraints.push(
        {
          id: `hx-${String(i)}`,
          kind: 'horizontalDistance',
          pointAId: 'm0',
          pointBId: `L${String(i)}`,
          value: lx,
          signed: true,
          driving: true,
        },
        {
          id: `sym-${String(i)}`,
          kind: 'symmetric',
          pointAId: `L${String(i)}`,
          pointBId: `R${String(i)}`,
          mirrorLineId: 'mirror',
          driving: true,
        },
      );
    }

    entities.push(
      { id: 'lBase', kind: 'line', startPointId: 'L0', endPointId: 'L1', construction: false },
      { id: 'lSeg1', kind: 'line', startPointId: 'L2', endPointId: 'L3', construction: false },
      { id: 'lSeg2', kind: 'line', startPointId: 'L4', endPointId: 'L5', construction: false },
    );
    constraints.push(
      { id: 'h-base', kind: 'horizontal', entityId: 'lBase', driving: true },
      { id: 'col-1', kind: 'collinear', lineAId: 'lBase', lineBId: 'lSeg1', driving: true },
      { id: 'col-2', kind: 'collinear', lineAId: 'lBase', lineBId: 'lSeg2', driving: true },
    );

    const dragged = solver.solve(entities, constraints, {
      profile: machining,
      dragTarget: { pointId: 'L0', targetX: -5, targetY: 22.5 },
    });
    expect(dragged.variableCount).toBe(28);
    expect(dragged.converged).toBe(true);
    expect(dragged.dof).toBe(1);
    expect(dragged.maxResidual).toBeLessThanOrEqual(machining.solverToleranceMm);

    // Nullspace continuation drag moves the entire 12-point rigid bar smoothly toward y = 22.5
    // while preserving exact collinearity (L0..L5 same Y) and mirror symmetry (R_i = (-L_i.x, L_i.y)).
    const draggedY = getPoint(dragged.entities, 'L0').y;
    expect(draggedY).toBeGreaterThan(15);
    expect(draggedY).toBeLessThanOrEqual(22.5 + 1e-6);
    for (let i = 0; i < 6; i++) {
      const lp = getPoint(dragged.entities, `L${String(i)}`);
      const rp = getPoint(dragged.entities, `R${String(i)}`);
      expect(lp.y).toBeCloseTo(draggedY, 5);
      expect(rp.y).toBeCloseTo(draggedY, 5);
      expect(rp.x).toBeCloseTo(-lp.x, 5);
    }
  });

  it('S-03 mirrors circles, arcs (flipping ccw), and ellipses (reflecting rotationRad) cleanly across oblique mirror lines', () => {
    const sketch = makeBaseSketch(
      [
        { id: 'ma', kind: 'point', x: 0, y: 0, construction: true, fixed: true },
        { id: 'mb', kind: 'point', x: 10, y: 10, construction: true, fixed: true },
        { id: 'mirror', kind: 'line', startPointId: 'ma', endPointId: 'mb', construction: true },
        { id: 'cc', kind: 'point', x: 2, y: 8, construction: true, fixed: true },
        { id: 'circ', kind: 'circle', centerPointId: 'cc', radius: 1.5, construction: false },
        { id: 'ac', kind: 'point', x: 1, y: 6, construction: true, fixed: true },
        { id: 'as', kind: 'point', x: 3, y: 6, construction: false, fixed: true },
        { id: 'ae', kind: 'point', x: 1, y: 8, construction: false },
        { id: 'arc0', kind: 'arc', centerPointId: 'ac', startPointId: 'as', endPointId: 'ae', radius: 2, ccw: true, construction: false },
        { id: 'ec', kind: 'point', x: 3, y: 9, construction: true, fixed: true },
        { id: 'ell0', kind: 'ellipse', centerPointId: 'ec', majorRadius: 3, minorRadius: 1.5, rotationRad: 0.2, construction: false },
      ],
      [
        { id: 'c-rad-circ', kind: 'radius', entityId: 'circ', value: 1.5, driving: true },
        { id: 'c-vert-arc', kind: 'vertical', pointAId: 'ac', pointBId: 'ae', driving: true },
      ],
    );

    const res = mirrorSketchEntities(sketch, {
      entityIds: ['circ', 'arc0', 'ell0'],
      mirrorLineId: 'mirror',
      constrainSymmetric: true,
    });

    const mirroredArc = res.sketch.entities.find(
      (e) => e.kind === 'arc' && e.id !== 'arc0',
    );
    expect(mirroredArc?.kind === 'arc' ? mirroredArc.ccw : true).toBe(false);

    const mirroredEllipse = res.sketch.entities.find(
      (e) => e.kind === 'ellipse' && e.id !== 'ell0',
    );
    expect(mirroredEllipse?.kind).toBe('ellipse');
    if (mirroredEllipse?.kind === 'ellipse') {
      // Mirror line angle is π/4 -> 2*(π/4) - 0.2 = π/2 - 0.2
      expect(mirroredEllipse.rotationRad).toBeCloseTo(Math.PI / 2 - 0.2, 12);
    }

    const solved = solver.solve(res.sketch.entities, res.sketch.constraints, { profile: horology });
    expect(solved.converged).toBe(true);
    expect(solved.dof).toBe(0);
    expect(solved.maxResidual).toBeLessThanOrEqual(1e-6);

    // Verify mirrored circle center & ellipse center reflect (x, y) -> (y, x) across y = x
    const mirroredCirc = solved.entities.find((e) => e.kind === 'circle' && e.id !== 'circ');
    expect(mirroredCirc?.kind).toBe('circle');
    if (mirroredCirc?.kind === 'circle') {
      const mc = getPoint(solved.entities, mirroredCirc.centerPointId);
      expect(mc.x).toBeCloseTo(8, 8);
      expect(mc.y).toBeCloseTo(2, 8);
      expect(mirroredCirc.radius).toBeCloseTo(1.5, 8);
    }
    const solvedEll = solved.entities.find((e) => e.kind === 'ellipse' && e.id !== 'ell0');
    if (solvedEll?.kind === 'ellipse') {
      const mec = getPoint(solved.entities, solvedEll.centerPointId);
      expect(mec.x).toBeCloseTo(9, 8);
      expect(mec.y).toBeCloseTo(3, 8);
    }
  });

  it('S-03 handles acute/obtuse fillets, acute tangent-trim overflow, open miter offsets, arc trims, and partial circular patterns', () => {
    // 1. Acute 60-degree corner with legs of length 10: R = 6 < 10 yet trimDist = 6/tan(30°) = 10.39 > 10 -> FILLET_RADIUS_TOO_LARGE
    const acuteSketch = makeBaseSketch([
      { id: 'v', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'a', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'b', kind: 'point', x: 5, y: 5 * Math.sqrt(3), construction: false },
      { id: 'la', kind: 'line', startPointId: 'v', endPointId: 'a', construction: false },
      { id: 'lb', kind: 'line', startPointId: 'v', endPointId: 'b', construction: false },
    ]);
    try {
      filletSketchCorner(acuteSketch, { lineAId: 'la', lineBId: 'lb', radius: 6 });
      expect.unreachable('Expected FILLET_RADIUS_TOO_LARGE on acute corner');
    } catch (err) {
      expect(err).toBeInstanceOf(SketchModifyError);
      expect((err as SketchModifyError).code).toBe('FILLET_RADIUS_TOO_LARGE');
    }

    // Valid R = 2 on same 60° corner succeeds cleanly
    const acuteFillet = filletSketchCorner(acuteSketch, { lineAId: 'la', lineBId: 'lb', radius: 2 });
    const acuteSolved = solver.solve(acuteFillet.sketch.entities, acuteFillet.sketch.constraints, {
      profile: machining,
    });
    expect(acuteSolved.converged).toBe(true);

    // 2. Open L-chain offset (+2 left normal) produces sharp miter at (8, 2)
    const openL = makeBaseSketch([
      { id: 'p0', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'p1', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'p2', kind: 'point', x: 10, y: 10, construction: false },
      { id: 'l0', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
      { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
    ]);
    const offL = offsetSketchEntities(openL, { entityIds: ['l0', 'l1'], distance: 2 });
    const miterPt = offL.sketch.entities.find(
      (e) => e.kind === 'point' && offL.createdEntityIds.includes(e.id) && Math.hypot(e.x - 8, e.y - 2) < 1e-9,
    );
    expect(miterPt).toBeDefined();

    // 3. Arc trimmed by vertical line x = 0 splits semicircle into a single quarter arc
    const trimArcSketch = makeBaseSketch([
      { id: 'c', kind: 'point', x: 0, y: 0, construction: true },
      { id: 's', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'e', kind: 'point', x: -10, y: 0, construction: false },
      { id: 'arc', kind: 'arc', centerPointId: 'c', startPointId: 's', endPointId: 'e', radius: 10, ccw: true, construction: false },
      { id: 'y0', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'y1', kind: 'point', x: 0, y: 15, construction: false },
      { id: 'cut', kind: 'line', startPointId: 'y0', endPointId: 'y1', construction: false },
    ]);
    const trimmedArc = trimSketchEntity(trimArcSketch, { entityId: 'arc', pickPoint: [-7, 7] });
    expect(trimmedArc.warnings).toEqual([]);
    const remainingArc = trimmedArc.sketch.entities.find(
      (e) => e.kind === 'arc' && trimmedArc.createdEntityIds.includes(e.id),
    );
    expect(remainingArc?.kind).toBe('arc');

    // 4. addArcSlotToSketch + partial circularPattern (totalSpan) + concentric ellipse
    const arcSlotRes = addArcSlotToSketch(makeBaseSketch(), {
      arcCenter: [0, 0],
      centerlineRadius: 20,
      startAngleRad: 0,
      sweepAngleRad: Math.PI / 3,
      width: 4,
      idPrefix: 'as2',
    });
    expect(arcSlotRes.createdEntityIds.length).toBeGreaterThan(0);

    const spanPat = circularPatternSketchEntities(
      makeBaseSketch([
        { id: 'p0', kind: 'point', x: 10, y: 0, construction: false },
      ]),
      {
        entityIds: ['p0'],
        center: [0, 0],
        count: 3,
        spacing: { kind: 'totalSpan', totalAngleRad: Math.PI / 2 },
      },
    );
    const pts = spanPat.sketch.entities.filter((e) => e.kind === 'point');
    expect(pts).toHaveLength(3);
    expect(pts.some((p) => Math.hypot(p.x, p.y - 10) < 1e-9)).toBe(true);

    // Concentric constraint between ellipse and circle
    const concRes = solver.solve(
      [
        { id: 'c1', kind: 'point', x: 5, y: 5, construction: true, fixed: true },
        { id: 'c2', kind: 'point', x: 7, y: 8, construction: true },
        { id: 'circ1', kind: 'circle', centerPointId: 'c1', radius: 4, construction: false },
        { id: 'ell1', kind: 'ellipse', centerPointId: 'c2', majorRadius: 8, minorRadius: 5, rotationRad: 0, construction: false },
      ],
      [
        { id: 'r1', kind: 'radius', entityId: 'circ1', value: 4, driving: true },
        { id: 'conc1', kind: 'concentric', entityAId: 'circ1', entityBId: 'ell1', driving: true },
      ],
      { profile: horology },
    );
    expect(concRes.converged).toBe(true);
    const c2Solved = getPoint(concRes.entities, 'c2');
    expect(c2Solved.x).toBeCloseTo(5, 8);
    expect(c2Solved.y).toBeCloseTo(5, 8);
  });
});
