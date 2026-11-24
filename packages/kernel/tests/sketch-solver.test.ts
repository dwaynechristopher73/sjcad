import { describe, expect, it } from 'vitest';
import {
  createDoglegSketchSolver,
  createRectangleSketchPrimitives,
  getPrecisionProfile,
  resolveOriginPlaneFrame,
  type OriginPlaneId,
  type SketchConstraint,
  type SketchEntity,
  type SketchPointEntity,
} from '../src/index.js';
import { computeSvd } from '../src/sketch/solver/linear-algebra.js';

function getPoint(entities: readonly SketchEntity[], id: string): SketchPointEntity {
  const entity = entities.find((e) => e.id === id);
  if (entity === undefined || entity.kind !== 'point') {
    throw new Error(`Expected point entity "${id}"`);
  }
  return entity;
}

describe('Origin plane frames (Z-up right-handed)', () => {
  it('resolves orthonormal right-handed XY, XZ, YZ frames with signed normal offsets', () => {
    const planes: readonly OriginPlaneId[] = ['XY', 'XZ', 'YZ'];
    for (const plane of planes) {
      const frame = resolveOriginPlaneFrame(plane, 12.5);
      const [xx, xy, xz] = frame.xAxis;
      const [yx, yy, yz] = frame.yAxis;
      const [nx, ny, nz] = frame.normal;

      // Unit length
      expect(Math.hypot(xx, xy, xz)).toBeCloseTo(1, 12);
      expect(Math.hypot(yx, yy, yz)).toBeCloseTo(1, 12);
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 12);

      // Orthogonality
      expect(xx * yx + xy * yy + xz * yz).toBeCloseTo(0, 12);
      expect(xx * nx + xy * ny + xz * nz).toBeCloseTo(0, 12);
      expect(yx * nx + yy * ny + yz * nz).toBeCloseTo(0, 12);

      // Right-handed cross(xAxis, yAxis) === normal
      expect(xy * yz - xz * yy).toBeCloseTo(nx, 12);
      expect(xz * yx - xx * yz).toBeCloseTo(ny, 12);
      expect(xx * yy - xy * yx).toBeCloseTo(nz, 12);

      // Offset applied along normal
      expect(frame.origin[0]).toBeCloseTo(12.5 * nx, 12);
      expect(frame.origin[1]).toBeCloseTo(12.5 * ny, 12);
      expect(frame.origin[2]).toBeCloseTo(12.5 * nz, 12);
    }

    expect(resolveOriginPlaneFrame('XY').normal).toEqual([0, 0, 1]);
    expect(resolveOriginPlaneFrame('XZ').normal).toEqual([0, -1, 0]);
    expect(resolveOriginPlaneFrame('YZ').normal).toEqual([1, 0, 0]);
  });
});

describe('Linear algebra One-Sided Jacobi SVD accuracy', () => {
  it('reconstructs tall, square, and wide matrices with orthonormal U and V (< 1e-13)', () => {
    const cases: readonly { rows: number; cols: number; data: readonly number[] }[] = [
      {
        rows: 4,
        cols: 2,
        data: [3, 1, -2, 4, 0.5, -1.5, 2, 2],
      },
      {
        rows: 3,
        cols: 3,
        data: [1, 2, 3, 4, 5, 6, 7, 8, 10],
      },
      {
        rows: 2,
        cols: 5,
        data: [1, -2, 3, 0.5, -1, -1, 4, 0.25, -3, 2],
      },
    ];

    for (const { rows, cols, data } of cases) {
      const a = new Float64Array(data);
      const svd = computeSvd(a, rows, cols, { fullU: true, fullV: true });
      const k = Math.min(rows, cols);

      // Verify U^T U = I_rows
      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < rows; j++) {
          let dotVal = 0;
          for (let r = 0; r < rows; r++) {
            dotVal += svd.u[r * rows + i]! * svd.u[r * rows + j]!;
          }
          expect(Math.abs(dotVal - (i === j ? 1 : 0))).toBeLessThan(1e-13);
        }
      }

      // Verify V^T V = I_cols
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < cols; j++) {
          let dotVal = 0;
          for (let r = 0; r < cols; r++) {
            dotVal += svd.v[r * cols + i]! * svd.v[r * cols + j]!;
          }
          expect(Math.abs(dotVal - (i === j ? 1 : 0))).toBeLessThan(1e-13);
        }
      }

      // Verify U * diag(S) * V^T = A
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          let recon = 0;
          for (let s = 0; s < k; s++) {
            recon += svd.u[r * rows + s]! * svd.s[s]! * svd.v[c * cols + s]!;
          }
          expect(Math.abs(recon - a[r * cols + c]!)).toBeLessThan(1e-13);
        }
      }
    }
  });
});

describe('Dogleg/LM 2D SketchSolver', () => {
  const solver = createDoglegSketchSolver();
  const horology = getPrecisionProfile('horology');
  const machining = getPrecisionProfile('machining');

  it('tracks rectangle DOF progression (8 -> 6 -> 2 -> 0), exact redundant ID, and minimal conflicting subset', () => {
    // Slightly perturbed initial rectangle corners so the solver must actually solve.
    const entities: SketchEntity[] = [
      { id: 'p0', kind: 'point', x: 0.4, y: -0.3, construction: false },
      { id: 'p1', kind: 'point', x: 35.2, y: 1.4, construction: false },
      { id: 'p2', kind: 'point', x: 38.7, y: 21.8, construction: false },
      { id: 'p3', kind: 'point', x: -1.1, y: 23.5, construction: false },
      { id: 'l0', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
      { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
      { id: 'l2', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
      { id: 'l3', kind: 'line', startPointId: 'p3', endPointId: 'p0', construction: false },
    ];

    // Step 1: Unconstrained -> 8 DOF
    const r8 = solver.solve(entities, [], { profile: horology });
    expect(r8.status).toBe('under_constrained');
    expect(r8.converged).toBe(true);
    expect(r8.dof).toBe(8);
    expect(r8.underConstrainedPointIds).toEqual(['p0', 'p1', 'p2', 'p3']);

    // Step 2: Add Fix(p0) -> 6 DOF
    const cFix: SketchConstraint = {
      id: 'c-fix',
      kind: 'fix',
      pointId: 'p0',
      x: 0,
      y: 0,
      driving: true,
    };
    const r6 = solver.solve(entities, [cFix], { profile: horology });
    expect(r6.status).toBe('under_constrained');
    expect(r6.dof).toBe(6);
    expect(r6.underConstrainedPointIds).toEqual(['p1', 'p2', 'p3']);

    // Step 3: Add 2 Horizontal + 2 Vertical -> 2 DOF
    const cHV: SketchConstraint[] = [
      cFix,
      { id: 'c-h0', kind: 'horizontal', entityId: 'l0', driving: true },
      { id: 'c-h1', kind: 'horizontal', entityId: 'l2', driving: true },
      { id: 'c-v0', kind: 'vertical', entityId: 'l1', driving: true },
      { id: 'c-v1', kind: 'vertical', entityId: 'l3', driving: true },
    ];
    const r2 = solver.solve(entities, cHV, { profile: horology });
    expect(r2.status).toBe('under_constrained');
    expect(r2.dof).toBe(2);
    expect(r2.maxResidual).toBeLessThanOrEqual(1e-6);

    // Step 4: Add HorizontalDistance(40) + VerticalDistance(25) -> 0 DOF (fully_constrained)
    const cFull: SketchConstraint[] = [
      ...cHV,
      {
        id: 'c-w',
        kind: 'horizontalDistance',
        pointAId: 'p0',
        pointBId: 'p1',
        value: 40,
        driving: true,
      },
      {
        id: 'c-h',
        kind: 'verticalDistance',
        pointAId: 'p0',
        pointBId: 'p3',
        value: 25,
        driving: true,
      },
    ];
    const r0 = solver.solve(entities, cFull, { profile: horology });
    expect(r0.status).toBe('fully_constrained');
    expect(r0.converged).toBe(true);
    expect(r0.dof).toBe(0);
    expect(r0.maxResidual).toBeLessThanOrEqual(1e-6);
    expect(r0.underConstrainedPointIds).toEqual([]);
    expect(r0.redundantConstraintIds).toEqual([]);
    expect(r0.conflictingConstraintIds).toEqual([]);

    expect(getPoint(r0.entities, 'p0').x).toBeCloseTo(0, 8);
    expect(getPoint(r0.entities, 'p0').y).toBeCloseTo(0, 8);
    expect(getPoint(r0.entities, 'p1').x).toBeCloseTo(40, 8);
    expect(getPoint(r0.entities, 'p1').y).toBeCloseTo(0, 8);
    expect(getPoint(r0.entities, 'p2').x).toBeCloseTo(40, 8);
    expect(getPoint(r0.entities, 'p2').y).toBeCloseTo(25, 8);
    expect(getPoint(r0.entities, 'p3').x).toBeCloseTo(0, 8);
    expect(getPoint(r0.entities, 'p3').y).toBeCloseTo(25, 8);

    // Step 5: Add redundant Distance(p1, p2, 25) -> over_constrained_redundant, dof === 0, exact ID
    const rRedundant = solver.solve(
      r0.entities,
      [
        ...cFull,
        {
          id: 'c-redundant-height',
          kind: 'distance',
          pointAId: 'p1',
          targetKind: 'point',
          targetId: 'p2',
          value: 25,
          driving: true,
        },
      ],
      { profile: horology },
    );
    expect(rRedundant.status).toBe('over_constrained_redundant');
    expect(rRedundant.converged).toBe(true);
    expect(rRedundant.dof).toBe(0);
    expect(rRedundant.maxResidual).toBeLessThanOrEqual(1e-6);
    expect(rRedundant.redundantConstraintIds).toEqual(['c-redundant-height']);

    // Step 6: Replace with conflicting Distance(p1, p2, 30) -> over_constrained_conflicting
    const rConflict = solver.solve(
      r0.entities,
      [
        ...cFull,
        {
          id: 'c-conflict-height',
          kind: 'distance',
          pointAId: 'p1',
          targetKind: 'point',
          targetId: 'p2',
          value: 30,
          driving: true,
        },
      ],
      { profile: horology },
    );
    expect(rConflict.status).toBe('over_constrained_conflicting');
    expect(rConflict.converged).toBe(false);
    expect(rConflict.conflictingConstraintIds).toContain('c-conflict-height');
    expect(rConflict.conflictingConstraintIds).toContain('c-h');
    // Horizontal width constraint is in an independent x-component and must NOT be blamed!
    expect(rConflict.conflictingConstraintIds).not.toContain('c-w');
  });

  it('solves createRectangleSketchPrimitives to exact 0 DOF when fixed and dimensioned', () => {
    const rect = createRectangleSketchPrimitives([5, -3], 40, 25, {
      idPrefix: 'plate',
      fixOrigin: true,
      constrainDimensions: true,
    });
    const res = solver.solve(rect.entities, rect.constraints, { profile: machining });
    expect(res.status).toBe('fully_constrained');
    expect(res.dof).toBe(0);
    expect(res.maxResidual).toBeLessThanOrEqual(1e-6);
    expect(getPoint(res.entities, rect.pointIds[2]).x).toBeCloseTo(45, 8);
    expect(getPoint(res.entities, rect.pointIds[2]).y).toBeCloseTo(22, 8);
  });

  it('converges horology micro-scale bridge contour (0.05 mm - 3.0 mm) to <= 1e-6 mm with exact driven reference value', () => {
    const angleRad = (37.5 * Math.PI) / 180;
    const armLen = 0.8;
    const arcR = 0.15;
    const escR = 0.25;

    // Exact analytical target coordinates (used only to compute perturbed initial guess & verify solution)
    const exactP1x = 2.0;
    const exactP1y = 0.0;
    const exactP2x = exactP1x + armLen * Math.cos(angleRad);
    const exactP2y = exactP1y + armLen * Math.sin(angleRad);
    // Outward left normal to l_arm: (-sin(angle), cos(angle))
    const exactA1cx = exactP2x - arcR * Math.sin(angleRad);
    const exactA1cy = exactP2y + arcR * Math.cos(angleRad);
    const exactP3x = exactA1cx;
    const exactP3y = exactA1cy + arcR;
    const exactP4x = exactP3x - armLen;
    const exactP4y = exactP3y;
    const exactEcX = exactA1cx + (arcR + escR);
    const exactEcY = exactA1cy;

    // Deliberately perturb initial entities by ~5-15% of feature size
    const entities: SketchEntity[] = [
      { id: 'p0', kind: 'point', x: 0.02, y: -0.01, construction: false },
      { id: 'p1', kind: 'point', x: 1.92, y: 0.06, construction: false },
      { id: 'pMid', kind: 'point', x: 1.07, y: -0.05, construction: false },
      { id: 'p2', kind: 'point', x: exactP2x + 0.08, y: exactP2y - 0.06, construction: false },
      { id: 'a1c', kind: 'point', x: exactA1cx - 0.04, y: exactA1cy + 0.05, construction: false },
      { id: 'p3', kind: 'point', x: exactP3x + 0.05, y: exactP3y + 0.04, construction: false },
      { id: 'p4', kind: 'point', x: exactP4x - 0.07, y: exactP4y - 0.05, construction: false },
      { id: 'pDup', kind: 'point', x: exactP4x + 0.06, y: exactP4y + 0.04, construction: false },
      { id: 'jCenter', kind: 'point', x: exactA1cx + 0.03, y: exactA1cy - 0.03, construction: false },
      { id: 'eCenter', kind: 'point', x: exactEcX + 0.06, y: exactEcY + 0.04, construction: false },
      { id: 'pLinePt', kind: 'point', x: 1.24, y: 0.04, construction: false },

      { id: 'lBase', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
      { id: 'lArm', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
      { id: 'lFlank', kind: 'line', startPointId: 'p3', endPointId: 'p4', construction: false },
      {
        id: 'arc1',
        kind: 'arc',
        centerPointId: 'a1c',
        startPointId: 'p2',
        endPointId: 'p3',
        radius: 0.19,
        ccw: true,
        construction: false,
      },
      { id: 'cJewel', kind: 'circle', centerPointId: 'jCenter', radius: 0.07, construction: false },
      { id: 'cEsc', kind: 'circle', centerPointId: 'eCenter', radius: 0.29, construction: false },
      { id: 'cPin', kind: 'circle', centerPointId: 'pMid', radius: 0.23, construction: false },
    ];

    const constraints: SketchConstraint[] = [
      { id: 'c-fix', kind: 'fix', pointId: 'p0', x: 0, y: 0, driving: true },
      { id: 'c-base-h', kind: 'horizontal', entityId: 'lBase', driving: true },
      { id: 'c-base-w', kind: 'horizontalDistance', pointAId: 'p0', pointBId: 'p1', value: 2.0, driving: true },
      { id: 'c-mid', kind: 'midpoint', pointId: 'pMid', lineId: 'lBase', driving: true },
      { id: 'c-arm-ang', kind: 'angle', lineAId: 'lBase', lineBId: 'lArm', valueRad: angleRad, driving: true },
      { id: 'c-arm-len', kind: 'distance', pointAId: 'p1', targetKind: 'point', targetId: 'p2', value: armLen, driving: true },
      { id: 'c-arc-r', kind: 'radius', entityId: 'arc1', value: arcR, driving: true },
      { id: 'c-arc-tan', kind: 'tangent', entityAId: 'lArm', entityBId: 'arc1', driving: true },
      { id: 'c-p3-v', kind: 'vertical', pointAId: 'a1c', pointBId: 'p3', driving: true },
      { id: 'c-flank-h', kind: 'horizontal', entityId: 'lFlank', driving: true },
      { id: 'c-flank-eq', kind: 'equal', entityAId: 'lArm', entityBId: 'lFlank', driving: true },
      { id: 'c-jewel-conc', kind: 'concentric', entityAId: 'arc1', entityBId: 'cJewel', driving: true },
      { id: 'c-jewel-diam', kind: 'diameter', entityId: 'cJewel', value: 0.1, driving: true },
      { id: 'c-esc-r', kind: 'radius', entityId: 'cEsc', value: escR, driving: true },
      { id: 'c-esc-h', kind: 'horizontal', pointAId: 'a1c', pointBId: 'eCenter', driving: true },
      { id: 'c-esc-tan', kind: 'tangent', entityAId: 'arc1', entityBId: 'cEsc', mode: 'external', driving: true },
      { id: 'c-pin-r', kind: 'radius', entityId: 'cPin', value: 0.2, driving: true },
      { id: 'c-pol', kind: 'pointOnLine', pointId: 'pLinePt', lineId: 'lBase', driving: true },
      { id: 'c-poc', kind: 'pointOnCircle', pointId: 'pLinePt', circleOrArcId: 'cPin', driving: true },
      { id: 'c-coinc', kind: 'coincident', pointAId: 'pDup', pointBId: 'p4', driving: true },
      // Non-driving reference dimension
      {
        id: 'ref-span',
        kind: 'distance',
        pointAId: 'p0',
        targetKind: 'point',
        targetId: 'p3',
        value: 0,
        driving: false,
      },
    ];

    // Warm up JIT once, then measure representative solve time.
    solver.solve(entities, constraints, { profile: horology });
    const startMs = performance.now();
    const res = solver.solve(entities, constraints, { profile: horology });
    const elapsedMs = performance.now() - startMs;

    expect(res.status).toBe('fully_constrained');
    expect(res.converged).toBe(true);
    expect(res.dof).toBe(0);
    expect(res.maxResidual).toBeLessThanOrEqual(1e-6);
    expect(res.iterations).toBeLessThan(50);
    // Wall-clock timing is enforced on all normal test/verify runs; skip only under Stryker AST or V8 coverage instrumentation overhead.
    const vitestCoverageEnabled =
      (
        globalThis as {
          __vitest_worker__?: { config?: { coverage?: { enabled?: boolean } } };
        }
      ).__vitest_worker__?.config?.coverage?.enabled === true;
    const isInstrumented =
      '__stryker__' in globalThis || '__stryker2__' in globalThis || vitestCoverageEnabled;
    if (!isInstrumented) {
      expect(elapsedMs).toBeLessThan(10);
    }
    expect(res.underConstrainedPointIds).toEqual([]);

    const solvedP3 = getPoint(res.entities, 'p3');
    expect(solvedP3.x).toBeCloseTo(exactP3x, 6);
    expect(solvedP3.y).toBeCloseTo(exactP3y, 6);

    // Driven reference dimension must match analytical distance within 1e-6 mm.
    const expectedSpan = Math.hypot(exactP3x, exactP3y);
    expect(Math.abs(res.drivenValues['ref-span']! - expectedSpan)).toBeLessThan(1e-6);

    // Post-solve Coincident cluster snapping produces bit-identical coordinates.
    const solvedP4 = getPoint(res.entities, 'p4');
    const solvedPDup = getPoint(res.entities, 'pDup');
    expect(solvedPDup.x).toBe(solvedP4.x);
    expect(solvedPDup.y).toBe(solvedP4.y);
  });

  it('maintains branch-stable, conflict-free interactive drag across a 120 deg arc in 20 steps (point-on-circle and 4-bar linkage)', () => {
    // 1. Point-on-Circle drag across 120 deg in 20 steps
    const circleEntities: SketchEntity[] = [
      { id: 'c', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
      { id: 'p', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'circ', kind: 'circle', centerPointId: 'c', radius: 10, construction: false },
    ];
    const circleConstraints: SketchConstraint[] = [
      { id: 'cr', kind: 'radius', entityId: 'circ', value: 10, driving: true },
      { id: 'cpoc', kind: 'pointOnCircle', pointId: 'p', circleOrArcId: 'circ', driving: true },
    ];

    let currEntities: readonly SketchEntity[] = circleEntities;
    let prevAngle = 0;
    const totalArcRad = (120 * Math.PI) / 180;

    for (let step = 1; step <= 20; step++) {
      const targetAngle = (step / 20) * totalArcRad;
      const res = solver.solve(currEntities, circleConstraints, {
        profile: horology,
        dragTarget: {
          pointId: 'p',
          targetX: 10 * Math.cos(targetAngle),
          targetY: 10 * Math.sin(targetAngle),
        },
      });
      expect(res.converged).toBe(true);
      expect(res.status).toBe('under_constrained');
      expect(res.dof).toBe(1);
      expect(res.maxResidual).toBeLessThanOrEqual(1e-6);
      expect(res.conflictingConstraintIds).toEqual([]);

      const pt = getPoint(res.entities, 'p');
      expect(Math.abs(Math.hypot(pt.x, pt.y) - 10)).toBeLessThanOrEqual(1e-6);
      const angle = Math.atan2(pt.y, pt.x);
      expect(angle).toBeGreaterThan(prevAngle);
      prevAngle = angle;
      currEntities = res.entities;
    }
    expect(prevAngle).toBeCloseTo(totalArcRad, 3);

    // 2. Grashof 4-bar linkage drag across 120 deg crank sweep in 20 steps (zero branch flip)
    const crankLen = 10;
    const couplerLen = 28;
    const rockerLen = 20;
    const groundLen = 30;

    const initCrankAngle = (20 * Math.PI) / 180;
    const bx0 = crankLen * Math.cos(initCrankAngle);
    const by0 = crankLen * Math.sin(initCrankAngle);
    // Exact open-branch (yC > 0) circle-circle intersection for C
    const dxBD = groundLen - bx0;
    const dyBD = -by0;
    const dBD = Math.hypot(dxBD, dyBD);
    const aDist = (couplerLen * couplerLen - rockerLen * rockerLen + dBD * dBD) / (2 * dBD);
    const hDist = Math.sqrt(Math.max(0, couplerLen * couplerLen - aDist * aDist));
    const mx = bx0 + (aDist / dBD) * dxBD;
    const my = by0 + (aDist / dBD) * dyBD;
    const cx0 = mx - (hDist / dBD) * dyBD;
    const cy0 = my + (hDist / dBD) * dxBD;

    let linkageEntities: readonly SketchEntity[] = [
      { id: 'A', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
      { id: 'D', kind: 'point', x: groundLen, y: 0, construction: false, fixed: true },
      { id: 'B', kind: 'point', x: bx0, y: by0, construction: false },
      { id: 'C', kind: 'point', x: cx0, y: cy0, construction: false },
      { id: 'crank', kind: 'line', startPointId: 'A', endPointId: 'B', construction: false },
      { id: 'coupler', kind: 'line', startPointId: 'B', endPointId: 'C', construction: false },
      { id: 'rocker', kind: 'line', startPointId: 'C', endPointId: 'D', construction: false },
    ];
    const linkageConstraints: SketchConstraint[] = [
      { id: 'dAB', kind: 'distance', pointAId: 'A', targetKind: 'point', targetId: 'B', value: crankLen, driving: true },
      { id: 'dBC', kind: 'distance', pointAId: 'B', targetKind: 'point', targetId: 'C', value: couplerLen, driving: true },
      { id: 'dCD', kind: 'distance', pointAId: 'C', targetKind: 'point', targetId: 'D', value: rockerLen, driving: true },
    ];

    let prevCrankAngle = initCrankAngle;
    for (let step = 1; step <= 20; step++) {
      const targetCrankAngle = initCrankAngle + (step / 20) * totalArcRad;
      const res = solver.solve(linkageEntities, linkageConstraints, {
        profile: horology,
        dragTarget: {
          pointId: 'B',
          targetX: crankLen * Math.cos(targetCrankAngle),
          targetY: crankLen * Math.sin(targetCrankAngle),
        },
      });
      expect(res.converged).toBe(true);
      expect(res.status).toBe('under_constrained');
      expect(res.dof).toBe(1);
      expect(res.maxResidual).toBeLessThanOrEqual(1e-6);
      expect(res.conflictingConstraintIds).toEqual([]);

      const ptB = getPoint(res.entities, 'B');
      const ptC = getPoint(res.entities, 'C');
      const currAngle = Math.atan2(ptB.y, ptB.x);
      expect(currAngle).toBeGreaterThan(prevCrankAngle);
      // Zero branch flip: coupler-rocker joint stays strictly on upper branch (y_C > 0)
      expect(ptC.y).toBeGreaterThan(5);
      prevCrankAngle = currAngle;
      linkageEntities = res.entities;
    }
    expect(prevCrankAngle).toBeCloseTo(initCrankAngle + totalArcRad, 2);
  });

  it('partitions disconnected multi-island sketches independently with exact per-point underConstrainedPointIds', () => {
    const island1 = createRectangleSketchPrimitives([0, 0], 20, 10, {
      idPrefix: 'i1',
      fixOrigin: true,
      constrainDimensions: true,
    });
    const entities: SketchEntity[] = [
      ...island1.entities,
      // Island 2: circle with fixed radius (5 mm) but free center (2 DOF)
      { id: 'i2-center', kind: 'point', x: 50, y: 15, construction: false },
      { id: 'i2-circle', kind: 'circle', centerPointId: 'i2-center', radius: 3, construction: false },
      // Island 3: completely unconstrained floating point (2 DOF)
      { id: 'i3-free', kind: 'point', x: -10, y: -10, construction: false },
    ];
    const constraints: SketchConstraint[] = [
      ...island1.constraints,
      { id: 'i2-rad', kind: 'radius', entityId: 'i2-circle', value: 5, driving: true },
    ];

    const res = solver.solve(entities, constraints, { profile: horology });
    expect(res.status).toBe('under_constrained');
    expect(res.converged).toBe(true);
    expect(res.dof).toBe(4);
    expect(res.maxResidual).toBeLessThanOrEqual(1e-6);
    expect(res.underConstrainedPointIds).toEqual(['i2-center', 'i3-free']);

    // Verify circle radius solved cleanly even while other islands were unconstrained
    const solvedCirc = res.entities.find((e) => e.id === 'i2-circle');
    expect(solvedCirc?.kind).toBe('circle');
    if (solvedCirc?.kind === 'circle') {
      expect(solvedCirc.radius).toBeCloseTo(5, 8);
    }
  });

  it('handles arc-arc shared-endpoint tangency, redundant arc radius pinning, locked-point drag, and 1000 mm leather scale', () => {
    // 1. S-curve of two arcs sharing endpoint pMid with first-order tangency
    const sCurveEntities: SketchEntity[] = [
      { id: 'c1', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
      { id: 'pStart', kind: 'point', x: 0.2, y: 4.9, construction: false },
      { id: 'pMid', kind: 'point', x: 5.1, y: 0.3, construction: false },
      { id: 'c2', kind: 'point', x: 9.8, y: 0.4, construction: false },
      { id: 'pEnd', kind: 'point', x: 10.2, y: -4.7, construction: false },
      {
        id: 'arc1',
        kind: 'arc',
        centerPointId: 'c1',
        startPointId: 'pStart',
        endPointId: 'pMid',
        radius: 5.2,
        ccw: false,
        construction: false,
      },
      {
        id: 'arc2',
        kind: 'arc',
        centerPointId: 'c2',
        startPointId: 'pMid',
        endPointId: 'pEnd',
        radius: 4.8,
        ccw: true,
        construction: false,
      },
    ];
    const sCurveConstraints: SketchConstraint[] = [
      { id: 'r1', kind: 'radius', entityId: 'arc1', value: 5, driving: true },
      { id: 'r2', kind: 'radius', entityId: 'arc2', value: 5, driving: true },
      { id: 'vStart', kind: 'vertical', pointAId: 'c1', pointBId: 'pStart', driving: true },
      { id: 'hMid', kind: 'horizontal', pointAId: 'c1', pointBId: 'pMid', driving: true },
      { id: 'tanArcs', kind: 'tangent', entityAId: 'arc1', entityBId: 'arc2', driving: true },
      { id: 'vEnd', kind: 'vertical', pointAId: 'c2', pointBId: 'pEnd', driving: true },
    ];

    const sRes = solver.solve(sCurveEntities, sCurveConstraints, { profile: horology });
    expect(sRes.status).toBe('fully_constrained');
    expect(sRes.dof).toBe(0);
    expect(sRes.maxResidual).toBeLessThanOrEqual(1e-6);
    expect(getPoint(sRes.entities, 'c2').x).toBeCloseTo(10, 6);
    expect(getPoint(sRes.entities, 'c2').y).toBeCloseTo(0, 6);

    // Adding a redundant radius on arc1 must blame the user constraint (never internal arc equations)
    const redArc = solver.solve(
      sRes.entities,
      [
        ...sCurveConstraints,
        { id: 'r1-dup', kind: 'diameter', entityId: 'arc1', value: 10, driving: true },
      ],
      { profile: horology },
    );
    expect(redArc.status).toBe('over_constrained_redundant');
    expect(redArc.dof).toBe(0);
    expect(redArc.redundantConstraintIds).toEqual(['r1-dup']);

    // Dragging a fully constrained (0 DOF) point must not cause conflicts or move the point
    const lockedDrag = solver.solve(sRes.entities, sCurveConstraints, {
      profile: horology,
      dragTarget: { pointId: 'pMid', targetX: 7.5, targetY: 2.5 },
    });
    expect(lockedDrag.status).toBe('fully_constrained');
    expect(lockedDrag.converged).toBe(true);
    expect(lockedDrag.conflictingConstraintIds).toEqual([]);
    expect(getPoint(lockedDrag.entities, 'pMid').x).toBeCloseTo(5, 6);
    expect(getPoint(lockedDrag.entities, 'pMid').y).toBeCloseTo(0, 6);

    // 2. Large 1000 mm leather panel with parallel + perpendicular + point-line distance + line-circle tangent
    const leather = getPrecisionProfile('leather');
    const leatherEntities: SketchEntity[] = [
      { id: 'lp0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
      { id: 'lp1', kind: 'point', x: 980, y: 15, construction: false },
      { id: 'lp2', kind: 'point', x: 990, y: 610, construction: false },
      { id: 'lp3', kind: 'point', x: -12, y: 590, construction: false },
      { id: 'lc', kind: 'point', x: 510, y: 310, construction: false },
      { id: 'll0', kind: 'line', startPointId: 'lp0', endPointId: 'lp1', construction: false },
      { id: 'll1', kind: 'line', startPointId: 'lp1', endPointId: 'lp2', construction: false },
      { id: 'll2', kind: 'line', startPointId: 'lp3', endPointId: 'lp2', construction: false },
      { id: 'll3', kind: 'line', startPointId: 'lp0', endPointId: 'lp3', construction: false },
      { id: 'lcirc', kind: 'circle', centerPointId: 'lc', radius: 280, construction: false },
    ];
    const leatherConstraints: SketchConstraint[] = [
      { id: 'lh0', kind: 'horizontal', entityId: 'll0', driving: true },
      { id: 'lpar', kind: 'parallel', lineAId: 'll0', lineBId: 'll2', driving: true },
      { id: 'lperp1', kind: 'perpendicular', lineAId: 'll0', lineBId: 'll1', driving: true },
      { id: 'lperp2', kind: 'perpendicular', lineAId: 'll0', lineBId: 'll3', driving: true },
      { id: 'lw', kind: 'distance', pointAId: 'lp0', targetKind: 'point', targetId: 'lp1', value: 1000, driving: true },
      { id: 'ldpl', kind: 'distance', pointAId: 'lp2', targetKind: 'line', targetId: 'll0', value: 600, driving: true },
      { id: 'lrad', kind: 'radius', entityId: 'lcirc', value: 300, driving: true },
      { id: 'ltan0', kind: 'tangent', entityAId: 'll0', entityBId: 'lcirc', driving: true },
      { id: 'lhdistC', kind: 'horizontalDistance', pointAId: 'lp0', pointBId: 'lc', value: 500, driving: true },
    ];

    const leatherRes = solver.solve(leatherEntities, leatherConstraints, { profile: leather });
    expect(leatherRes.status).toBe('fully_constrained');
    expect(leatherRes.dof).toBe(0);
    expect(leatherRes.maxResidual).toBeLessThanOrEqual(leather.solverToleranceMm);
    expect(getPoint(leatherRes.entities, 'lc').x).toBeCloseTo(500, 4);
    expect(getPoint(leatherRes.entities, 'lc').y).toBeCloseTo(300, 4);
  });
});
