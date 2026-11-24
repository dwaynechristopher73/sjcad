import { describe, expect, it } from 'vitest';
import {
  createDoglegSketchSolver,
  createRectangleSketchPrimitives,
  extractSketchProfiles,
  getPrecisionProfile,
  type PrecisionProfileId,
  type SketchConstraint,
  type SketchEntity,
  type SketchPointEntity,
  type SketchProfileLoop,
  type SketchProfileSegment,
} from '../src/index.js';

/** Deterministic Mulberry32 PRNG for reproducible benchmark fault and geometry generation. */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getPoint(entities: readonly SketchEntity[], id: string): SketchPointEntity {
  const entity = entities.find((e) => e.id === id);
  if (entity === undefined || entity.kind !== 'point') {
    throw new Error(`Expected point entity "${id}"`);
  }
  return entity;
}

/**
 * Independent analytical Green's-theorem line integral over a closed planar loop:
 *   Area = (1/2) * oint (x dy - y dx)
 * Evaluated directly on line, circular arc, and full circle segments without calling
 * any internal profile-extractor area helper.
 */
function greensTheoremSegmentArea(seg: SketchProfileSegment): number {
  switch (seg.kind) {
    case 'line': {
      const [x0, y0] = seg.start;
      const [x1, y1] = seg.end;
      return 0.5 * (x0 * y1 - x1 * y0);
    }
    case 'arc': {
      const [cx, cy] = seg.center;
      const r = seg.radius;
      const t0 = seg.startAngle;
      const dt = seg.sweepAngle;
      const t1 = t0 + dt;
      return (
        0.5 *
        (r * r * dt +
          cx * r * (Math.sin(t1) - Math.sin(t0)) -
          cy * r * (Math.cos(t1) - Math.cos(t0)))
      );
    }
    case 'circle': {
      const area = Math.PI * seg.radius * seg.radius;
      return seg.ccw ? area : -area;
    }
  }
}

function greensTheoremLoopArea(loop: SketchProfileLoop): number {
  let sum = 0;
  for (const seg of loop.segments) {
    sum += greensTheoremSegmentArea(seg);
  }
  return sum;
}

/** Build a perturbed, fully-constrained (0 DOF) complex multi-constraint sketch scaled by `s`. */
function buildComplexProfileSketch(scale: number): {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
  readonly expectedP3: readonly [number, number];
  readonly expectedSpan: number;
} {
  const angleRad = (37.5 * Math.PI) / 180;
  const baseLen = 2.0 * scale;
  const armLen = 0.8 * scale;
  const arcR = 0.15 * scale;
  const escR = 0.25 * scale;
  const jewelDiam = 0.1 * scale;
  const pinR = 0.2 * scale;

  const exactP1x = baseLen;
  const exactP1y = 0;
  const exactP2x = exactP1x + armLen * Math.cos(angleRad);
  const exactP2y = exactP1y + armLen * Math.sin(angleRad);
  const exactA1cx = exactP2x - arcR * Math.sin(angleRad);
  const exactA1cy = exactP2y + arcR * Math.cos(angleRad);
  const exactP3x = exactA1cx;
  const exactP3y = exactA1cy + arcR;
  const exactP4x = exactP3x - armLen;
  const exactP4y = exactP3y;
  const exactEcX = exactA1cx + (arcR + escR);
  const exactEcY = exactA1cy;

  const entities: SketchEntity[] = [
    { id: 'p0', kind: 'point', x: 0.02 * scale, y: -0.01 * scale, construction: false },
    { id: 'p1', kind: 'point', x: 1.92 * scale, y: 0.06 * scale, construction: false },
    { id: 'pMid', kind: 'point', x: 1.07 * scale, y: -0.05 * scale, construction: false },
    {
      id: 'p2',
      kind: 'point',
      x: exactP2x + 0.08 * scale,
      y: exactP2y - 0.06 * scale,
      construction: false,
    },
    {
      id: 'a1c',
      kind: 'point',
      x: exactA1cx - 0.04 * scale,
      y: exactA1cy + 0.05 * scale,
      construction: false,
    },
    {
      id: 'p3',
      kind: 'point',
      x: exactP3x + 0.05 * scale,
      y: exactP3y + 0.04 * scale,
      construction: false,
    },
    {
      id: 'p4',
      kind: 'point',
      x: exactP4x - 0.07 * scale,
      y: exactP4y - 0.05 * scale,
      construction: false,
    },
    {
      id: 'pDup',
      kind: 'point',
      x: exactP4x + 0.06 * scale,
      y: exactP4y + 0.04 * scale,
      construction: false,
    },
    {
      id: 'jCenter',
      kind: 'point',
      x: exactA1cx + 0.03 * scale,
      y: exactA1cy - 0.03 * scale,
      construction: false,
    },
    {
      id: 'eCenter',
      kind: 'point',
      x: exactEcX + 0.06 * scale,
      y: exactEcY + 0.04 * scale,
      construction: false,
    },
    { id: 'pLinePt', kind: 'point', x: 1.24 * scale, y: 0.04 * scale, construction: false },

    { id: 'lBase', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
    { id: 'lArm', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
    { id: 'lFlank', kind: 'line', startPointId: 'p3', endPointId: 'p4', construction: false },
    {
      id: 'arc1',
      kind: 'arc',
      centerPointId: 'a1c',
      startPointId: 'p2',
      endPointId: 'p3',
      radius: 0.19 * scale,
      ccw: true,
      construction: false,
    },
    {
      id: 'cJewel',
      kind: 'circle',
      centerPointId: 'jCenter',
      radius: 0.07 * scale,
      construction: false,
    },
    {
      id: 'cEsc',
      kind: 'circle',
      centerPointId: 'eCenter',
      radius: 0.29 * scale,
      construction: false,
    },
    {
      id: 'cPin',
      kind: 'circle',
      centerPointId: 'pMid',
      radius: 0.23 * scale,
      construction: false,
    },
  ];

  const constraints: SketchConstraint[] = [
    { id: 'c-fix', kind: 'fix', pointId: 'p0', x: 0, y: 0, driving: true },
    { id: 'c-base-h', kind: 'horizontal', entityId: 'lBase', driving: true },
    {
      id: 'c-base-w',
      kind: 'horizontalDistance',
      pointAId: 'p0',
      pointBId: 'p1',
      value: baseLen,
      driving: true,
    },
    { id: 'c-mid', kind: 'midpoint', pointId: 'pMid', lineId: 'lBase', driving: true },
    { id: 'c-arm-ang', kind: 'angle', lineAId: 'lBase', lineBId: 'lArm', valueRad: angleRad, driving: true },
    {
      id: 'c-arm-len',
      kind: 'distance',
      pointAId: 'p1',
      targetKind: 'point',
      targetId: 'p2',
      value: armLen,
      driving: true,
    },
    { id: 'c-arc-r', kind: 'radius', entityId: 'arc1', value: arcR, driving: true },
    { id: 'c-arc-tan', kind: 'tangent', entityAId: 'lArm', entityBId: 'arc1', driving: true },
    { id: 'c-p3-v', kind: 'vertical', pointAId: 'a1c', pointBId: 'p3', driving: true },
    { id: 'c-flank-h', kind: 'horizontal', entityId: 'lFlank', driving: true },
    { id: 'c-flank-eq', kind: 'equal', entityAId: 'lArm', entityBId: 'lFlank', driving: true },
    { id: 'c-jewel-conc', kind: 'concentric', entityAId: 'arc1', entityBId: 'cJewel', driving: true },
    { id: 'c-jewel-diam', kind: 'diameter', entityId: 'cJewel', value: jewelDiam, driving: true },
    { id: 'c-esc-r', kind: 'radius', entityId: 'cEsc', value: escR, driving: true },
    { id: 'c-esc-h', kind: 'horizontal', pointAId: 'a1c', pointBId: 'eCenter', driving: true },
    {
      id: 'c-esc-tan',
      kind: 'tangent',
      entityAId: 'arc1',
      entityBId: 'cEsc',
      mode: 'external',
      driving: true,
    },
    { id: 'c-pin-r', kind: 'radius', entityId: 'cPin', value: pinR, driving: true },
    { id: 'c-pol', kind: 'pointOnLine', pointId: 'pLinePt', lineId: 'lBase', driving: true },
    { id: 'c-poc', kind: 'pointOnCircle', pointId: 'pLinePt', circleOrArcId: 'cPin', driving: true },
    { id: 'c-coinc', kind: 'coincident', pointAId: 'pDup', pointBId: 'p4', driving: true },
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

  return {
    entities,
    constraints,
    expectedP3: [exactP3x, exactP3y],
    expectedSpan: Math.hypot(exactP3x, exactP3y),
  };
}

/** Build a perturbed fully-constrained rectangle with explicit IDs. */
function buildPerturbedRect(
  prefix: string,
  ox: number,
  oy: number,
  w: number,
  h: number,
  perturb: number,
): {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
} {
  const entities: SketchEntity[] = [
    { id: `${prefix}-p0`, kind: 'point', x: ox + perturb * 0.4, y: oy - perturb * 0.3, construction: false },
    { id: `${prefix}-p1`, kind: 'point', x: ox + w - perturb * 0.6, y: oy + perturb * 0.5, construction: false },
    { id: `${prefix}-p2`, kind: 'point', x: ox + w + perturb * 0.7, y: oy + h - perturb * 0.4, construction: false },
    { id: `${prefix}-p3`, kind: 'point', x: ox - perturb * 0.5, y: oy + h + perturb * 0.6, construction: false },
    { id: `${prefix}-l0`, kind: 'line', startPointId: `${prefix}-p0`, endPointId: `${prefix}-p1`, construction: false },
    { id: `${prefix}-l1`, kind: 'line', startPointId: `${prefix}-p1`, endPointId: `${prefix}-p2`, construction: false },
    { id: `${prefix}-l2`, kind: 'line', startPointId: `${prefix}-p2`, endPointId: `${prefix}-p3`, construction: false },
    { id: `${prefix}-l3`, kind: 'line', startPointId: `${prefix}-p3`, endPointId: `${prefix}-p0`, construction: false },
  ];

  const constraints: SketchConstraint[] = [
    { id: `${prefix}-fix`, kind: 'fix', pointId: `${prefix}-p0`, x: ox, y: oy, driving: true },
    { id: `${prefix}-h0`, kind: 'horizontal', entityId: `${prefix}-l0`, driving: true },
    { id: `${prefix}-h1`, kind: 'horizontal', entityId: `${prefix}-l2`, driving: true },
    { id: `${prefix}-v0`, kind: 'vertical', entityId: `${prefix}-l1`, driving: true },
    { id: `${prefix}-v1`, kind: 'vertical', entityId: `${prefix}-l3`, driving: true },
    {
      id: `${prefix}-w`,
      kind: 'horizontalDistance',
      pointAId: `${prefix}-p0`,
      pointBId: `${prefix}-p1`,
      value: w,
      driving: true,
    },
    {
      id: `${prefix}-h`,
      kind: 'verticalDistance',
      pointAId: `${prefix}-p0`,
      pointBId: `${prefix}-p3`,
      value: h,
      driving: true,
    },
  ];

  return { entities, constraints };
}

/** Build a perturbed fully-constrained S-curve of two tangent circular arcs. */
function buildTangentSCurve(radius: number): {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
} {
  const entities: SketchEntity[] = [
    { id: 'c1', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
    { id: 'pStart', kind: 'point', x: 0.04 * radius, y: 0.98 * radius, construction: false },
    { id: 'pMid', kind: 'point', x: 1.02 * radius, y: 0.06 * radius, construction: false },
    { id: 'c2', kind: 'point', x: 1.96 * radius, y: 0.08 * radius, construction: false },
    { id: 'pEnd', kind: 'point', x: 2.04 * radius, y: -0.94 * radius, construction: false },
    {
      id: 'arc1',
      kind: 'arc',
      centerPointId: 'c1',
      startPointId: 'pStart',
      endPointId: 'pMid',
      radius: 1.04 * radius,
      ccw: false,
      construction: false,
    },
    {
      id: 'arc2',
      kind: 'arc',
      centerPointId: 'c2',
      startPointId: 'pMid',
      endPointId: 'pEnd',
      radius: 0.96 * radius,
      ccw: true,
      construction: false,
    },
  ];

  const constraints: SketchConstraint[] = [
    { id: 'r1', kind: 'radius', entityId: 'arc1', value: radius, driving: true },
    { id: 'r2', kind: 'radius', entityId: 'arc2', value: radius, driving: true },
    { id: 'vStart', kind: 'vertical', pointAId: 'c1', pointBId: 'pStart', driving: true },
    { id: 'hMid', kind: 'horizontal', pointAId: 'c1', pointBId: 'pMid', driving: true },
    { id: 'tanArcs', kind: 'tangent', entityAId: 'arc1', entityBId: 'arc2', driving: true },
    { id: 'vEnd', kind: 'vertical', pointAId: 'c2', pointBId: 'pEnd', driving: true },
  ];

  return { entities, constraints };
}

/** Build a closed rectangular polygon (4 lines, 4 points) without constraints for DCEL tests. */
function makeRawRectEntities(
  prefix: string,
  x0: number,
  y0: number,
  w: number,
  h: number,
): SketchEntity[] {
  return [
    { id: `${prefix}-p0`, kind: 'point', x: x0, y: y0, construction: false },
    { id: `${prefix}-p1`, kind: 'point', x: x0 + w, y: y0, construction: false },
    { id: `${prefix}-p2`, kind: 'point', x: x0 + w, y: y0 + h, construction: false },
    { id: `${prefix}-p3`, kind: 'point', x: x0, y: y0 + h, construction: false },
    { id: `${prefix}-l0`, kind: 'line', startPointId: `${prefix}-p0`, endPointId: `${prefix}-p1`, construction: false },
    { id: `${prefix}-l1`, kind: 'line', startPointId: `${prefix}-p1`, endPointId: `${prefix}-p2`, construction: false },
    { id: `${prefix}-l2`, kind: 'line', startPointId: `${prefix}-p2`, endPointId: `${prefix}-p3`, construction: false },
    { id: `${prefix}-l3`, kind: 'line', startPointId: `${prefix}-p3`, endPointId: `${prefix}-p0`, construction: false },
  ];
}

describe('Group S — Sketcher Solver & DCEL Profile Gates (INFRA-BENCH-1b)', () => {
  const solver = createDoglegSketchSolver();

  it('S-01: fully constrained 2D sketch solver residual across horology, machining, and leather profiles', () => {
    // ADR 011 ratcheted targets: horology <= 1e-6, machining <= 1e-6 (ratcheted), leather <= 1e-4 mm
    const profileSpecs: readonly {
      readonly profileId: PrecisionProfileId;
      readonly ratchetedMaxResidualMm: number;
      readonly rectW: number;
      readonly rectH: number;
      readonly complexScale: number;
      readonly sCurveRadius: number;
    }[] = [
      {
        profileId: 'horology',
        ratchetedMaxResidualMm: 1e-6,
        rectW: 2.5,
        rectH: 1.8,
        complexScale: 1.0,
        sCurveRadius: 0.5,
      },
      {
        profileId: 'machining',
        ratchetedMaxResidualMm: 1e-6,
        rectW: 60,
        rectH: 40,
        complexScale: 20.0,
        sCurveRadius: 12.0,
      },
      {
        profileId: 'leather',
        ratchetedMaxResidualMm: 1e-4,
        rectW: 420,
        rectH: 280,
        complexScale: 150.0,
        sCurveRadius: 80.0,
      },
    ];

    for (const spec of profileSpecs) {
      const profile = getPrecisionProfile(spec.profileId);

      // 1. Perturbed rectangle
      const rect = buildPerturbedRect(
        `rect-${spec.profileId}`,
        3,
        -2,
        spec.rectW,
        spec.rectH,
        0.04 * Math.min(spec.rectW, spec.rectH),
      );
      const rectRes = solver.solve(rect.entities, rect.constraints, { profile });
      expect(rectRes.status, `rect status (${spec.profileId})`).toBe('fully_constrained');
      expect(rectRes.converged).toBe(true);
      expect(rectRes.dof).toBe(0);
      expect(rectRes.redundantConstraintIds).toEqual([]);
      expect(rectRes.conflictingConstraintIds).toEqual([]);
      expect(rectRes.underConstrainedPointIds).toEqual([]);
      expect(rectRes.maxResidual).toBeLessThanOrEqual(spec.ratchetedMaxResidualMm);
      const p2 = getPoint(rectRes.entities, `rect-${spec.profileId}-p2`);
      expect(Math.abs(p2.x - (3 + spec.rectW))).toBeLessThanOrEqual(spec.ratchetedMaxResidualMm * 10);
      expect(Math.abs(p2.y - (-2 + spec.rectH))).toBeLessThanOrEqual(spec.ratchetedMaxResidualMm * 10);

      // 2. Complex multi-constraint sketch (18+ equations, tangent arc, concentric circles, angle, equal, midpoint, pointOnLine, pointOnCircle, coincident)
      const complex = buildComplexProfileSketch(spec.complexScale);
      const complexRes = solver.solve(complex.entities, complex.constraints, { profile });
      expect(complexRes.status, `complex status (${spec.profileId})`).toBe('fully_constrained');
      expect(complexRes.converged).toBe(true);
      expect(complexRes.dof).toBe(0);
      expect(complexRes.redundantConstraintIds).toEqual([]);
      expect(complexRes.conflictingConstraintIds).toEqual([]);
      expect(complexRes.underConstrainedPointIds).toEqual([]);
      expect(complexRes.maxResidual).toBeLessThanOrEqual(spec.ratchetedMaxResidualMm);
      const solvedP3 = getPoint(complexRes.entities, 'p3');
      expect(Math.hypot(solvedP3.x - complex.expectedP3[0], solvedP3.y - complex.expectedP3[1])).toBeLessThanOrEqual(
        spec.ratchetedMaxResidualMm * 100,
      );
      expect(Math.abs(complexRes.drivenValues['ref-span']! - complex.expectedSpan)).toBeLessThanOrEqual(
        spec.ratchetedMaxResidualMm * 100,
      );

      // 3. Shared-endpoint tangent S-curve
      const sCurve = buildTangentSCurve(spec.sCurveRadius);
      const sRes = solver.solve(sCurve.entities, sCurve.constraints, { profile });
      expect(sRes.status, `S-curve status (${spec.profileId})`).toBe('fully_constrained');
      expect(sRes.converged).toBe(true);
      expect(sRes.dof).toBe(0);
      expect(sRes.redundantConstraintIds).toEqual([]);
      expect(sRes.conflictingConstraintIds).toEqual([]);
      expect(sRes.underConstrainedPointIds).toEqual([]);
      expect(sRes.maxResidual).toBeLessThanOrEqual(spec.ratchetedMaxResidualMm);
      const solvedC2 = getPoint(sRes.entities, 'c2');
      expect(Math.hypot(solvedC2.x - 2 * spec.sCurveRadius, solvedC2.y)).toBeLessThanOrEqual(
        spec.ratchetedMaxResidualMm * 100,
      );
    }
  });

  it('S-04: 30 deterministically seeded redundant and conflicting sketch faults report 100% exact diagnostics', () => {
    const rng = createSeededRng(0x5040_2026);
    const profiles: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];

    interface RedundantFaultCase {
      readonly label: string;
      readonly profileId: PrecisionProfileId;
      readonly entities: readonly SketchEntity[];
      readonly baseConstraints: readonly SketchConstraint[];
      readonly faultConstraints: readonly SketchConstraint[];
      readonly expectedRedundantIds: readonly string[];
    }

    interface ConflictingFaultCase {
      readonly label: string;
      readonly profileId: PrecisionProfileId;
      readonly entities: readonly SketchEntity[];
      readonly baseConstraints: readonly SketchConstraint[];
      readonly faultConstraints: readonly SketchConstraint[];
      readonly mustIncludeIds: readonly string[];
      readonly allowedMinimalConflictPool: readonly string[];
      readonly mustExcludeIds: readonly string[];
    }

    const redundantCases: RedundantFaultCase[] = [];
    const conflictingCases: ConflictingFaultCase[] = [];

    // -------------------------------------------------------------------------
    // 15 deterministically seeded REDUNDANT fault cases
    // -------------------------------------------------------------------------

    // Cases 1–3: Rectangle + redundant right-edge distance across all 3 profiles
    for (let i = 0; i < 3; i += 1) {
      const profileId = profiles[i]!;
      const scale = profileId === 'horology' ? 1 : profileId === 'machining' ? 20 : 120;
      const w = (1.5 + rng() * 2.0) * scale;
      const h = (1.0 + rng() * 1.5) * scale;
      const rect = buildPerturbedRect(`r1-${i}`, 0, 0, w, h, 0.02 * scale);
      const redId = `c-red-dist-${i}`;
      redundantCases.push({
        label: `redundant-rect-height-${profileId}`,
        profileId,
        entities: rect.entities,
        baseConstraints: rect.constraints,
        faultConstraints: [
          ...rect.constraints,
          {
            id: redId,
            kind: 'distance',
            pointAId: `r1-${i}-p1`,
            targetKind: 'point',
            targetId: `r1-${i}-p2`,
            value: h,
            driving: true,
          },
        ],
        expectedRedundantIds: [redId],
      });
    }

    // Cases 4–6: Rectangle + redundant top-edge horizontalDistance
    for (let i = 0; i < 3; i += 1) {
      const profileId = profiles[i]!;
      const scale = profileId === 'horology' ? 1.2 : profileId === 'machining' ? 15 : 90;
      const w = (2.0 + rng() * 1.8) * scale;
      const h = (1.1 + rng() * 1.2) * scale;
      const rect = buildPerturbedRect(`r2-${i}`, 1, -1, w, h, 0.02 * scale);
      const redId = `c-red-hdist-${i}`;
      redundantCases.push({
        label: `redundant-rect-width-${profileId}`,
        profileId,
        entities: rect.entities,
        baseConstraints: rect.constraints,
        faultConstraints: [
          ...rect.constraints,
          {
            id: redId,
            kind: 'horizontalDistance',
            pointAId: `r2-${i}-p3`,
            pointBId: `r2-${i}-p2`,
            value: w,
            driving: true,
          },
        ],
        expectedRedundantIds: [redId],
      });
    }

    // Cases 7–8: Rectangle built with parallel / perpendicular + redundant horizontal / vertical
    for (let i = 0; i < 2; i += 1) {
      const w = 25 + rng() * 20;
      const h = 15 + rng() * 15;
      const rect = buildPerturbedRect(`r3-${i}`, 0, 0, w, h, 0.5);
      const redId = i === 0 ? 'c-red-horiz-from-parallel' : 'c-red-vert-from-perp';
      const base =
        i === 0
          ? rect.constraints.map((c) =>
              c.id === `r3-${i}-h1`
                ? ({
                    id: `r3-${i}-par`,
                    kind: 'parallel',
                    lineAId: `r3-${i}-l0`,
                    lineBId: `r3-${i}-l2`,
                    driving: true,
                  } as const)
                : c,
            )
          : rect.constraints.map((c) =>
              c.id === `r3-${i}-v0`
                ? ({
                    id: `r3-${i}-perp`,
                    kind: 'perpendicular',
                    lineAId: `r3-${i}-l0`,
                    lineBId: `r3-${i}-l1`,
                    driving: true,
                  } as const)
                : c,
            );
      const extra: SketchConstraint =
        i === 0
          ? { id: redId, kind: 'horizontal', entityId: `r3-${i}-l2`, driving: true }
          : { id: redId, kind: 'vertical', entityId: `r3-${i}-l1`, driving: true };
      redundantCases.push({
        label: `redundant-rect-geom-${i}`,
        profileId: 'machining',
        entities: rect.entities,
        baseConstraints: base,
        faultConstraints: [...base, extra],
        expectedRedundantIds: [redId],
      });
    }

    // Cases 9–10: Circle + radius + redundant diameter
    for (let i = 0; i < 2; i += 1) {
      const profileId = i === 0 ? 'horology' : 'machining';
      const r = (i === 0 ? 0.5 : 12) + rng() * (i === 0 ? 0.5 : 8);
      const entities: SketchEntity[] = [
        { id: 'cc', kind: 'point', x: 2, y: 3, construction: false, fixed: true },
        { id: 'circ', kind: 'circle', centerPointId: 'cc', radius: r * 1.08, construction: false },
      ];
      const base: SketchConstraint[] = [
        { id: 'c-rad', kind: 'radius', entityId: 'circ', value: r, driving: true },
      ];
      const redId = `c-red-diam-${i}`;
      redundantCases.push({
        label: `redundant-circle-diam-${i}`,
        profileId,
        entities,
        baseConstraints: base,
        faultConstraints: [
          ...base,
          { id: redId, kind: 'diameter', entityId: 'circ', value: 2 * r, driving: true },
        ],
        expectedRedundantIds: [redId],
      });
    }

    // Cases 11–12: Two equal circles + redundant radius on second circle
    for (let i = 0; i < 2; i += 1) {
      const r = 4 + rng() * 10;
      const entities: SketchEntity[] = [
        { id: 'c1p', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
        { id: 'c2p', kind: 'point', x: 30, y: 0, construction: false, fixed: true },
        { id: 'circ1', kind: 'circle', centerPointId: 'c1p', radius: r * 0.9, construction: false },
        { id: 'circ2', kind: 'circle', centerPointId: 'c2p', radius: r * 1.1, construction: false },
      ];
      const base: SketchConstraint[] = [
        { id: 'c-r1', kind: 'radius', entityId: 'circ1', value: r, driving: true },
        { id: 'c-eq', kind: 'equal', entityAId: 'circ1', entityBId: 'circ2', driving: true },
      ];
      const redId = `c-red-r2-${i}`;
      redundantCases.push({
        label: `redundant-equal-circles-${i}`,
        profileId: 'horology',
        entities,
        baseConstraints: base,
        faultConstraints: [
          ...base,
          { id: redId, kind: 'radius', entityId: 'circ2', value: r, driving: true },
        ],
        expectedRedundantIds: [redId],
      });
    }

    // Case 13: Right triangle + redundant hypotenuse distance
    {
      const a = 6 + rng() * 8;
      const b = 8 + rng() * 10;
      const hyp = Math.hypot(a, b);
      const entities: SketchEntity[] = [
        { id: 'tp0', kind: 'point', x: 0.1, y: -0.1, construction: false },
        { id: 'tp1', kind: 'point', x: a + 0.3, y: 0.2, construction: false },
        { id: 'tp2', kind: 'point', x: -0.2, y: b + 0.3, construction: false },
        { id: 'tl0', kind: 'line', startPointId: 'tp0', endPointId: 'tp1', construction: false },
        { id: 'tl1', kind: 'line', startPointId: 'tp0', endPointId: 'tp2', construction: false },
        { id: 'tl2', kind: 'line', startPointId: 'tp1', endPointId: 'tp2', construction: false },
      ];
      const base: SketchConstraint[] = [
        { id: 't-fix', kind: 'fix', pointId: 'tp0', x: 0, y: 0, driving: true },
        { id: 't-h', kind: 'horizontal', entityId: 'tl0', driving: true },
        { id: 't-v', kind: 'vertical', entityId: 'tl1', driving: true },
        { id: 't-hd', kind: 'horizontalDistance', pointAId: 'tp0', pointBId: 'tp1', value: a, driving: true },
        { id: 't-vd', kind: 'verticalDistance', pointAId: 'tp0', pointBId: 'tp2', value: b, driving: true },
      ];
      redundantCases.push({
        label: 'redundant-right-triangle-hypotenuse',
        profileId: 'horology',
        entities,
        baseConstraints: base,
        faultConstraints: [
          ...base,
          {
            id: 'c-red-hyp',
            kind: 'distance',
            pointAId: 'tp1',
            targetKind: 'point',
            targetId: 'tp2',
            value: hyp,
            driving: true,
          },
        ],
        expectedRedundantIds: ['c-red-hyp'],
      });
    }

    // Case 14: Horizontal line segment + horizontalDistance + redundant distance
    {
      const len = 18 + rng() * 12;
      const entities: SketchEntity[] = [
        { id: 'sp0', kind: 'point', x: 0, y: 0, construction: false },
        { id: 'sp1', kind: 'point', x: len + 1.2, y: 0.5, construction: false },
        { id: 'sl0', kind: 'line', startPointId: 'sp0', endPointId: 'sp1', construction: false },
      ];
      const base: SketchConstraint[] = [
        { id: 's-fix', kind: 'fix', pointId: 'sp0', x: 0, y: 0, driving: true },
        { id: 's-h', kind: 'horizontal', entityId: 'sl0', driving: true },
        { id: 's-hd', kind: 'horizontalDistance', pointAId: 'sp0', pointBId: 'sp1', value: len, driving: true },
      ];
      redundantCases.push({
        label: 'redundant-segment-distance',
        profileId: 'machining',
        entities,
        baseConstraints: base,
        faultConstraints: [
          ...base,
          {
            id: 'c-red-seg-dist',
            kind: 'distance',
            pointAId: 'sp0',
            targetKind: 'point',
            targetId: 'sp1',
            value: len,
            driving: true,
          },
        ],
        expectedRedundantIds: ['c-red-seg-dist'],
      });
    }

    // Case 15: Multi-island sketch with TWO simultaneous redundant constraints (1 per island)
    {
      const w = 30 + rng() * 10;
      const h = 20 + rng() * 10;
      const r = 5 + rng() * 4;
      const rect = buildPerturbedRect('mi', 0, 0, w, h, 0.3);
      const entities: SketchEntity[] = [
        ...rect.entities,
        { id: 'mic', kind: 'point', x: 80, y: 10, construction: false, fixed: true },
        { id: 'micirc', kind: 'circle', centerPointId: 'mic', radius: r * 1.1, construction: false },
      ];
      const base: SketchConstraint[] = [
        ...rect.constraints,
        { id: 'mi-rad', kind: 'radius', entityId: 'micirc', value: r, driving: true },
      ];
      redundantCases.push({
        label: 'redundant-multi-island-pair',
        profileId: 'horology',
        entities,
        baseConstraints: base,
        faultConstraints: [
          ...base,
          {
            id: 'c-red-island1',
            kind: 'distance',
            pointAId: 'mi-p1',
            targetKind: 'point',
            targetId: 'mi-p2',
            value: h,
            driving: true,
          },
          {
            id: 'c-red-island2',
            kind: 'diameter',
            entityId: 'micirc',
            value: 2 * r,
            driving: true,
          },
        ],
        expectedRedundantIds: ['c-red-island1', 'c-red-island2'],
      });
    }

    // -------------------------------------------------------------------------
    // 15 deterministically seeded CONFLICTING fault cases
    // -------------------------------------------------------------------------

    // Cases 16–18: Rectangle + conflicting right-edge height across all 3 profiles (width is independent!)
    for (let i = 0; i < 3; i += 1) {
      const profileId = profiles[i]!;
      const scale = profileId === 'horology' ? 1 : profileId === 'machining' ? 20 : 120;
      const w = (2.0 + rng() * 1.5) * scale;
      const h = (1.2 + rng() * 1.0) * scale;
      const rect = buildPerturbedRect(`cf1-${i}`, 0, 0, w, h, 0.01 * scale);
      const faultId = `c-conf-height-${i}`;
      conflictingCases.push({
        label: `conflict-rect-height-${profileId}`,
        profileId,
        entities: rect.entities,
        baseConstraints: rect.constraints,
        faultConstraints: [
          ...rect.constraints,
          {
            id: faultId,
            kind: 'distance',
            pointAId: `cf1-${i}-p1`,
            targetKind: 'point',
            targetId: `cf1-${i}-p2`,
            value: h + 0.35 * scale,
            driving: true,
          },
        ],
        mustIncludeIds: [faultId, `cf1-${i}-h`],
        allowedMinimalConflictPool: [
          faultId,
          `cf1-${i}-h`,
          `cf1-${i}-h0`,
          `cf1-${i}-h1`,
          `cf1-${i}-v0`,
          `cf1-${i}-v1`,
        ],
        mustExcludeIds: [`cf1-${i}-w`, `cf1-${i}-fix`],
      });
    }

    // Cases 19–21: Rectangle + conflicting top-edge width across all 3 profiles (height is independent!)
    for (let i = 0; i < 3; i += 1) {
      const profileId = profiles[i]!;
      const scale = profileId === 'horology' ? 1 : profileId === 'machining' ? 20 : 120;
      const w = (2.2 + rng() * 1.4) * scale;
      const h = (1.3 + rng() * 0.9) * scale;
      const rect = buildPerturbedRect(`cf2-${i}`, 0, 0, w, h, 0.01 * scale);
      const faultId = `c-conf-width-${i}`;
      conflictingCases.push({
        label: `conflict-rect-width-${profileId}`,
        profileId,
        entities: rect.entities,
        baseConstraints: rect.constraints,
        faultConstraints: [
          ...rect.constraints,
          {
            id: faultId,
            kind: 'horizontalDistance',
            pointAId: `cf2-${i}-p3`,
            pointBId: `cf2-${i}-p2`,
            value: w + 0.4 * scale,
            driving: true,
          },
        ],
        mustIncludeIds: [faultId, `cf2-${i}-w`],
        allowedMinimalConflictPool: [faultId, `cf2-${i}-w`, `cf2-${i}-v0`, `cf2-${i}-v1`],
        mustExcludeIds: [`cf2-${i}-h`, `cf2-${i}-h0`, `cf2-${i}-h1`, `cf2-${i}-fix`],
      });
    }

    // Cases 22–24: Conflicting circle radius vs diameter alongside independent fully-constrained rectangle island
    for (let i = 0; i < 3; i += 1) {
      const profileId = profiles[i]!;
      const scale = profileId === 'horology' ? 1 : profileId === 'machining' ? 15 : 80;
      const r = (0.6 + rng() * 0.5) * scale;
      const rect = buildPerturbedRect(`cf3-${i}`, 0, 0, 2 * scale, 1.5 * scale, 0.01 * scale);
      const entities: SketchEntity[] = [
        ...rect.entities,
        { id: `cf3-c-${i}`, kind: 'point', x: 5 * scale, y: 0, construction: false, fixed: true },
        {
          id: `cf3-circ-${i}`,
          kind: 'circle',
          centerPointId: `cf3-c-${i}`,
          radius: r,
          construction: false,
        },
      ];
      const radId = `cf3-rad-${i}`;
      const faultId = `cf3-conf-diam-${i}`;
      const base: SketchConstraint[] = [
        ...rect.constraints,
        { id: radId, kind: 'radius', entityId: `cf3-circ-${i}`, value: r, driving: true },
      ];
      conflictingCases.push({
        label: `conflict-circle-radius-diam-${profileId}`,
        profileId,
        entities,
        baseConstraints: base,
        faultConstraints: [
          ...base,
          { id: faultId, kind: 'diameter', entityId: `cf3-circ-${i}`, value: 2 * (r + 0.25 * scale), driving: true },
        ],
        mustIncludeIds: [radId, faultId],
        allowedMinimalConflictPool: [radId, faultId],
        mustExcludeIds: rect.constraints.map((c) => c.id),
      });
    }

    // Cases 25–27: Conflicting horizontalDistance on X-axis segment alongside independent circle island
    for (let i = 0; i < 3; i += 1) {
      const len = 10 + rng() * 15;
      const r = 3 + rng() * 5;
      const entities: SketchEntity[] = [
        { id: 'sp0', kind: 'point', x: 0, y: 0, construction: false },
        { id: 'sp1', kind: 'point', x: len, y: 0, construction: false },
        { id: 'sl0', kind: 'line', startPointId: 'sp0', endPointId: 'sp1', construction: false },
        { id: 'ic', kind: 'point', x: 50, y: 20, construction: false, fixed: true },
        { id: 'icirc', kind: 'circle', centerPointId: 'ic', radius: r, construction: false },
      ];
      const base: SketchConstraint[] = [
        { id: 'seg-fix', kind: 'fix', pointId: 'sp0', x: 0, y: 0, driving: true },
        { id: 'seg-h', kind: 'horizontal', entityId: 'sl0', driving: true },
        { id: 'seg-hd', kind: 'horizontalDistance', pointAId: 'sp0', pointBId: 'sp1', value: len, driving: true },
        { id: 'indep-rad', kind: 'radius', entityId: 'icirc', value: r, driving: true },
      ];
      const faultId = `c-conf-seg-${i}`;
      conflictingCases.push({
        label: `conflict-segment-len-${i}`,
        profileId: 'horology',
        entities,
        baseConstraints: base,
        faultConstraints: [
          ...base,
          {
            id: faultId,
            kind: 'horizontalDistance',
            pointAId: 'sp0',
            pointBId: 'sp1',
            value: len + 2.5 + i,
            driving: true,
          },
        ],
        mustIncludeIds: ['seg-hd', faultId],
        allowedMinimalConflictPool: ['seg-hd', faultId],
        mustExcludeIds: ['seg-fix', 'seg-h', 'indep-rad'],
      });
    }

    // Cases 28–30: Two equal circles with conflicting radius on second circle + independent third circle
    for (let i = 0; i < 3; i += 1) {
      const r = 5 + rng() * 8;
      const r3 = 2 + rng() * 4;
      const entities: SketchEntity[] = [
        { id: 'c1p', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
        { id: 'c2p', kind: 'point', x: 25, y: 0, construction: false, fixed: true },
        { id: 'c3p', kind: 'point', x: 50, y: 0, construction: false, fixed: true },
        { id: 'circ1', kind: 'circle', centerPointId: 'c1p', radius: r, construction: false },
        { id: 'circ2', kind: 'circle', centerPointId: 'c2p', radius: r, construction: false },
        { id: 'circ3', kind: 'circle', centerPointId: 'c3p', radius: r3, construction: false },
      ];
      const base: SketchConstraint[] = [
        { id: 'c-r1', kind: 'radius', entityId: 'circ1', value: r, driving: true },
        { id: 'c-eq12', kind: 'equal', entityAId: 'circ1', entityBId: 'circ2', driving: true },
        { id: 'c-r3-indep', kind: 'radius', entityId: 'circ3', value: r3, driving: true },
      ];
      const faultId = `c-conf-r2-${i}`;
      conflictingCases.push({
        label: `conflict-equal-circles-${i}`,
        profileId: 'machining',
        entities,
        baseConstraints: base,
        faultConstraints: [
          ...base,
          { id: faultId, kind: 'radius', entityId: 'circ2', value: r + 1.5 + 0.5 * i, driving: true },
        ],
        mustIncludeIds: ['c-r1', 'c-eq12', faultId],
        allowedMinimalConflictPool: ['c-r1', 'c-eq12', faultId],
        mustExcludeIds: ['c-r3-indep'],
      });
    }

    expect(redundantCases.length + conflictingCases.length).toBe(30);

    // Execute all 15 redundant fault cases -> 100% exact redundantConstraintIds
    for (const rc of redundantCases) {
      const profile = getPrecisionProfile(rc.profileId);
      const baseRes = solver.solve(rc.entities, rc.baseConstraints, { profile });
      expect(baseRes.status, `base should be fully_constrained for ${rc.label}`).toBe('fully_constrained');

      const faultRes = solver.solve(baseRes.entities, rc.faultConstraints, { profile });
      expect(faultRes.status, `expected redundant status for ${rc.label}`).toBe('over_constrained_redundant');
      expect(faultRes.converged, `redundant case must converge for ${rc.label}`).toBe(true);
      expect(faultRes.dof, `redundant case must preserve 0 DOF for ${rc.label}`).toBe(0);
      expect(faultRes.conflictingConstraintIds, `no conflict IDs for ${rc.label}`).toEqual([]);
      expect(
        [...faultRes.redundantConstraintIds].sort(),
        `exact redundantConstraintIds for ${rc.label}`,
      ).toEqual([...rc.expectedRedundantIds].sort());

      // Removing reported redundant IDs restores clean fully_constrained status
      const cleanedConstraints = rc.faultConstraints.filter(
        (c) => !faultRes.redundantConstraintIds.includes(c.id),
      );
      const repaired = solver.solve(baseRes.entities, cleanedConstraints, { profile });
      expect(repaired.status, `removing redundant IDs must restore fully_constrained for ${rc.label}`).toBe(
        'fully_constrained',
      );
    }

    // Execute all 15 conflicting fault cases -> 100% minimal conflictingConstraintIds
    for (const cc of conflictingCases) {
      const profile = getPrecisionProfile(cc.profileId);
      const baseRes = solver.solve(cc.entities, cc.baseConstraints, { profile });
      expect(baseRes.status, `base should be fully_constrained for ${cc.label}`).toBe('fully_constrained');

      const faultRes = solver.solve(baseRes.entities, cc.faultConstraints, { profile });
      expect(faultRes.status, `expected conflicting status for ${cc.label}`).toBe('over_constrained_conflicting');
      expect(faultRes.converged, `conflicting case must not converge for ${cc.label}`).toBe(false);
      expect(faultRes.redundantConstraintIds, `no redundant IDs for ${cc.label}`).toEqual([]);

      // Every required culprit is flagged
      for (const reqId of cc.mustIncludeIds) {
        expect(
          faultRes.conflictingConstraintIds,
          `missing expected conflict ID "${reqId}" for ${cc.label}`,
        ).toContain(reqId);
      }
      // Every reported ID belongs strictly to the minimal conflicting cycle (zero false positives)
      for (const reportedId of faultRes.conflictingConstraintIds) {
        expect(
          cc.allowedMinimalConflictPool,
          `non-minimal blame "${reportedId}" for ${cc.label}`,
        ).toContain(reportedId);
      }
      // Orthogonal/independent constraints are never blamed
      for (const exclId of cc.mustExcludeIds) {
        expect(
          faultRes.conflictingConstraintIds,
          `independent constraint "${exclId}" falsely blamed for ${cc.label}`,
        ).not.toContain(exclId);
      }
    }
  });

  it('S-08: 100 nested and intersecting closed-loop sketches match 100% regions and Green-theorem area <= 1e-9 mm^2', () => {
    const rng = createSeededRng(0x5080_2026);
    const tol = getPrecisionProfile('horology').loopWeldToleranceMm;
    const AREA_TOL_MM2 = 1e-9;

    let totalSketchesVerified = 0;

    function verifyRegionsAgainstAnalyticAndGreens(
      label: string,
      entities: readonly SketchEntity[],
      expectedRegions: readonly {
        readonly depth: number;
        readonly holeCount: number;
        readonly area: number;
      }[],
    ): void {
      const regions = extractSketchProfiles(entities, tol);
      expect(regions.length, `${label}: region count mismatch`).toBe(expectedRegions.length);

      const gotSorted = [...regions].sort((a, b) => a.depth - b.depth || a.area - b.area);
      const expSorted = [...expectedRegions].sort((a, b) => a.depth - b.depth || a.area - b.area);

      for (let i = 0; i < gotSorted.length; i += 1) {
        const got = gotSorted[i]!;
        const exp = expSorted[i]!;
        expect(got.depth, `${label}[${i}]: depth mismatch`).toBe(exp.depth);
        expect(got.holeLoops.length, `${label}[${i}]: hole count mismatch`).toBe(exp.holeCount);
        expect(got.outerLoop.signedArea, `${label}[${i}]: outer loop must be CCW`).toBeGreaterThan(0);

        // Verify independent Green's theorem line integral on outer loop and every hole loop
        const greenOuter = greensTheoremLoopArea(got.outerLoop);
        expect(
          Math.abs(greenOuter - got.outerLoop.signedArea),
          `${label}[${i}]: outer loop Green's theorem discrepancy`,
        ).toBeLessThanOrEqual(AREA_TOL_MM2);

        let greenNet = greenOuter;
        for (const hole of got.holeLoops) {
          expect(hole.signedArea, `${label}[${i}]: hole loop must be CW`).toBeLessThan(0);
          const greenHole = greensTheoremLoopArea(hole);
          expect(
            Math.abs(greenHole - hole.signedArea),
            `${label}[${i}]: hole loop Green's theorem discrepancy`,
          ).toBeLessThanOrEqual(AREA_TOL_MM2);
          greenNet += greenHole;
        }

        expect(
          Math.abs(got.area - exp.area),
          `${label}[${i}]: extracted area vs closed form`,
        ).toBeLessThanOrEqual(AREA_TOL_MM2);
        expect(
          Math.abs(greenNet - exp.area),
          `${label}[${i}]: Green's theorem area vs closed form`,
        ).toBeLessThanOrEqual(AREA_TOL_MM2);
      }

      totalSketchesVerified += 1;
    }

    // -------------------------------------------------------------------------
    // Archetype 1 (20 sketches): Outer rectangle with 1–2 holes + depth-2 island inside first hole
    // -------------------------------------------------------------------------
    for (let i = 0; i < 20; i += 1) {
      const w = 40 + rng() * 40;
      const h = 30 + rng() * 30;
      const rHole1 = 5 + rng() * 4;
      const rIsland = 1.5 + rng() * 2.0;
      const hasSecondHole = i % 2 === 1;
      const rHole2 = 2.5 + rng() * 2.5;

      const entities: SketchEntity[] = [
        ...makeRawRectEntities(`a1-${i}`, 0, 0, w, h),
        { id: `h1c-${i}`, kind: 'point', x: w * 0.3, y: h * 0.5, construction: false },
        { id: `h1-${i}`, kind: 'circle', centerPointId: `h1c-${i}`, radius: rHole1, construction: false },
        { id: `isl-${i}`, kind: 'circle', centerPointId: `h1c-${i}`, radius: rIsland, construction: false },
      ];
      let outerNetArea = w * h - Math.PI * rHole1 * rHole1;
      if (hasSecondHole) {
        entities.push(
          { id: `h2c-${i}`, kind: 'point', x: w * 0.75, y: h * 0.5, construction: false },
          { id: `h2-${i}`, kind: 'circle', centerPointId: `h2c-${i}`, radius: rHole2, construction: false },
        );
        outerNetArea -= Math.PI * rHole2 * rHole2;
      }

      verifyRegionsAgainstAnalyticAndGreens(`archetype1-nested-holes-${i}`, entities, [
        { depth: 0, holeCount: hasSecondHole ? 2 : 1, area: outerNetArea },
        { depth: 2, holeCount: 0, area: Math.PI * rIsland * rIsland },
      ]);
    }

    // -------------------------------------------------------------------------
    // Archetype 2 (20 sketches): Overlapping & cross-intersecting rectangles (X-intersections)
    // -------------------------------------------------------------------------
    for (let i = 0; i < 20; i += 1) {
      if (i < 10) {
        // Two overlapping offset rectangles -> 3 disjoint regions (A\B, A∩B, B\A)
        const wA = 20 + rng() * 15;
        const hA = 16 + rng() * 12;
        const wB = 18 + rng() * 14;
        const hB = 15 + rng() * 12;
        const ox = 5 + rng() * (wA - 10);
        const oy = 4 + rng() * (hA - 8);
        const overlapW = Math.min(wA, ox + wB) - ox;
        const overlapH = Math.min(hA, oy + hB) - oy;
        const overlapArea = overlapW * overlapH;

        const entities: SketchEntity[] = [
          ...makeRawRectEntities(`a2a-${i}`, 0, 0, wA, hA),
          ...makeRawRectEntities(`a2b-${i}`, ox, oy, wB, hB),
        ];

        verifyRegionsAgainstAnalyticAndGreens(`archetype2-overlap-rects-${i}`, entities, [
          { depth: 0, holeCount: 0, area: wA * hA - overlapArea },
          { depth: 0, holeCount: 0, area: overlapArea },
          { depth: 0, holeCount: 0, area: wB * hB - overlapArea },
        ]);
      } else {
        // Symmetric plus-cross of horizontal & vertical bars -> 5 disjoint regions (center + 4 arms)
        const armX = 5 + rng() * 8;
        const armY = 5 + rng() * 8;
        const cw = 6 + rng() * 6;
        const ch = 6 + rng() * 6;

        const entities: SketchEntity[] = [
          ...makeRawRectEntities(`a2h-${i}`, -armX, 0, cw + 2 * armX, ch),
          ...makeRawRectEntities(`a2v-${i}`, 0, -armY, cw, ch + 2 * armY),
        ];

        verifyRegionsAgainstAnalyticAndGreens(`archetype2-cross-rects-${i}`, entities, [
          { depth: 0, holeCount: 0, area: cw * ch },
          { depth: 0, holeCount: 0, area: armX * ch },
          { depth: 0, holeCount: 0, area: armX * ch },
          { depth: 0, holeCount: 0, area: cw * armY },
          { depth: 0, holeCount: 0, area: cw * armY },
        ]);
      }
    }

    // -------------------------------------------------------------------------
    // Archetype 3 (20 sketches): Multi-cell grids with T-junctions, dangling & construction lines
    // -------------------------------------------------------------------------
    for (let i = 0; i < 20; i += 1) {
      const nx = 2 + (i % 3); // 2..4 columns
      const ny = 1 + (Math.floor(i / 3) % 3); // 1..3 rows
      const xs: number[] = [0];
      const ys: number[] = [0];
      for (let ix = 0; ix < nx; ix += 1) {
        xs.push(xs[xs.length - 1]! + 5 + rng() * 10);
      }
      for (let iy = 0; iy < ny; iy += 1) {
        ys.push(ys[ys.length - 1]! + 4 + rng() * 9);
      }
      const totalW = xs[xs.length - 1]!;
      const totalH = ys[ys.length - 1]!;

      const rect = createRectangleSketchPrimitives([0, 0], totalW, totalH, { idPrefix: `g-${i}` });
      const entities: SketchEntity[] = [...rect.entities];

      // Vertical interior dividers
      for (let ix = 1; ix < nx; ix += 1) {
        const x = xs[ix]!;
        entities.push(
          { id: `gv-b-${i}-${ix}`, kind: 'point', x, y: 0, construction: false },
          { id: `gv-t-${i}-${ix}`, kind: 'point', x, y: totalH, construction: false },
          {
            id: `gv-l-${i}-${ix}`,
            kind: 'line',
            startPointId: `gv-b-${i}-${ix}`,
            endPointId: `gv-t-${i}-${ix}`,
            construction: false,
          },
        );
      }
      // Horizontal interior dividers
      for (let iy = 1; iy < ny; iy += 1) {
        const y = ys[iy]!;
        entities.push(
          { id: `gh-l-${i}-${iy}`, kind: 'point', x: 0, y, construction: false },
          { id: `gh-r-${i}-${iy}`, kind: 'point', x: totalW, y, construction: false },
          {
            id: `gh-line-${i}-${iy}`,
            kind: 'line',
            startPointId: `gh-l-${i}-${iy}`,
            endPointId: `gh-r-${i}-${iy}`,
            construction: false,
          },
        );
      }
      // Add a dangling exterior line and a construction diagonal (both must be ignored/pruned)
      entities.push(
        { id: `gd-p-${i}`, kind: 'point', x: totalW + 12, y: totalH * 0.5, construction: false },
        {
          id: `gd-l-${i}`,
          kind: 'line',
          startPointId: rect.pointIds[1],
          endPointId: `gd-p-${i}`,
          construction: false,
        },
        {
          id: `gc-diag-${i}`,
          kind: 'line',
          startPointId: rect.pointIds[0],
          endPointId: rect.pointIds[2],
          construction: true,
        },
      );

      const expectedCells: { depth: number; holeCount: number; area: number }[] = [];
      for (let ix = 0; ix < nx; ix += 1) {
        for (let iy = 0; iy < ny; iy += 1) {
          expectedCells.push({
            depth: 0,
            holeCount: 0,
            area: (xs[ix + 1]! - xs[ix]!) * (ys[iy + 1]! - ys[iy]!),
          });
        }
      }

      verifyRegionsAgainstAnalyticAndGreens(`archetype3-grid-${i}`, entities, expectedCells);
    }

    // -------------------------------------------------------------------------
    // Archetype 4 (20 sketches): Circle-line chord splits & circle-circle Venn intersections
    // -------------------------------------------------------------------------
    for (let i = 0; i < 20; i += 1) {
      if (i < 10) {
        // Circle split by a horizontal chord extending beyond the circle (dangling tails pruned!)
        const r = 8 + rng() * 12;
        const d = (0.1 + rng() * 0.65) * r; // chord offset from center
        const capArea = r * r * Math.acos(d / r) - d * Math.sqrt(r * r - d * d);
        const majorArea = Math.PI * r * r - capArea;

        const entities: SketchEntity[] = [
          { id: `c4-${i}`, kind: 'point', x: 0, y: 0, construction: false },
          { id: `circ4-${i}`, kind: 'circle', centerPointId: `c4-${i}`, radius: r, construction: false },
          { id: `ch0-${i}`, kind: 'point', x: -r * 1.4, y: d, construction: false },
          { id: `ch1-${i}`, kind: 'point', x: r * 1.4, y: d, construction: false },
          { id: `chord-${i}`, kind: 'line', startPointId: `ch0-${i}`, endPointId: `ch1-${i}`, construction: false },
        ];

        verifyRegionsAgainstAnalyticAndGreens(`archetype4-circle-chord-${i}`, entities, [
          { depth: 0, holeCount: 0, area: capArea },
          { depth: 0, holeCount: 0, area: majorArea },
        ]);
      } else {
        // Two equal overlapping circles (vesica piscis / Venn diagram -> 3 regions)
        const r = 7 + rng() * 10;
        const sep = (0.4 + rng() * 1.1) * r; // 0.4R .. 1.5R < 2R
        const lensArea =
          2 * r * r * Math.acos(sep / (2 * r)) - 0.5 * sep * Math.sqrt(4 * r * r - sep * sep);
        const crescentArea = Math.PI * r * r - lensArea;

        const entities: SketchEntity[] = [
          { id: `v1c-${i}`, kind: 'point', x: 0, y: 0, construction: false },
          { id: `v2c-${i}`, kind: 'point', x: sep, y: 0, construction: false },
          { id: `v1-${i}`, kind: 'circle', centerPointId: `v1c-${i}`, radius: r, construction: false },
          { id: `v2-${i}`, kind: 'circle', centerPointId: `v2c-${i}`, radius: r, construction: false },
        ];

        verifyRegionsAgainstAnalyticAndGreens(`archetype4-venn-circles-${i}`, entities, [
          { depth: 0, holeCount: 0, area: lensArea },
          { depth: 0, holeCount: 0, area: crescentArea },
          { depth: 0, holeCount: 0, area: crescentArea },
        ]);
      }
    }

    // -------------------------------------------------------------------------
    // Archetype 5 (20 sketches): Tangent arc stadium slots with holes & 4-ring nested concentric circles
    // -------------------------------------------------------------------------
    for (let i = 0; i < 20; i += 1) {
      if (i < 10) {
        // Tangent stadium slot with centered circular hole
        const halfLen = 8 + rng() * 12;
        const rOuter = 4 + rng() * 6;
        const rHole = 1 + rng() * (rOuter * 0.6);

        const entities: SketchEntity[] = [
          { id: 'sp0', kind: 'point', x: -halfLen, y: -rOuter, construction: false },
          { id: 'sp1', kind: 'point', x: halfLen, y: -rOuter, construction: false },
          { id: 'sp2', kind: 'point', x: halfLen, y: rOuter, construction: false },
          { id: 'sp3', kind: 'point', x: -halfLen, y: rOuter, construction: false },
          { id: 'scr', kind: 'point', x: halfLen, y: 0, construction: false },
          { id: 'scl', kind: 'point', x: -halfLen, y: 0, construction: false },
          { id: 'sl-bot', kind: 'line', startPointId: 'sp0', endPointId: 'sp1', construction: false },
          {
            id: 'sarc-r',
            kind: 'arc',
            centerPointId: 'scr',
            startPointId: 'sp1',
            endPointId: 'sp2',
            radius: rOuter,
            ccw: true,
            construction: false,
          },
          { id: 'sl-top', kind: 'line', startPointId: 'sp2', endPointId: 'sp3', construction: false },
          {
            id: 'sarc-l',
            kind: 'arc',
            centerPointId: 'scl',
            startPointId: 'sp3',
            endPointId: 'sp0',
            radius: rOuter,
            ccw: true,
            construction: false,
          },
          { id: 'sh-c', kind: 'point', x: 0, y: 0, construction: false },
          { id: 'sh-circ', kind: 'circle', centerPointId: 'sh-c', radius: rHole, construction: false },
        ];

        const stadiumArea = 4 * halfLen * rOuter + Math.PI * rOuter * rOuter;
        const holeArea = Math.PI * rHole * rHole;

        verifyRegionsAgainstAnalyticAndGreens(`archetype5-stadium-hole-${i}`, entities, [
          { depth: 0, holeCount: 1, area: stadiumArea - holeArea },
        ]);
      } else {
        // 4 concentric rings (R0 > R1 > R2 > R3) -> 2 annular regions at depth 0 and depth 2
        const r3 = 2 + rng() * 2;
        const r2 = r3 + 2 + rng() * 3;
        const r1 = r2 + 2 + rng() * 3;
        const r0 = r1 + 3 + rng() * 4;

        const entities: SketchEntity[] = [
          { id: 'rc0', kind: 'point', x: 1.5, y: -2.5, construction: false },
          { id: 'ring0', kind: 'circle', centerPointId: 'rc0', radius: r0, construction: false },
          { id: 'ring1', kind: 'circle', centerPointId: 'rc0', radius: r1, construction: false },
          { id: 'ring2', kind: 'circle', centerPointId: 'rc0', radius: r2, construction: false },
          { id: 'ring3', kind: 'circle', centerPointId: 'rc0', radius: r3, construction: false },
        ];

        verifyRegionsAgainstAnalyticAndGreens(`archetype5-4ring-concentric-${i}`, entities, [
          { depth: 0, holeCount: 1, area: Math.PI * (r0 * r0 - r1 * r1) },
          { depth: 2, holeCount: 1, area: Math.PI * (r2 * r2 - r3 * r3) },
        ]);
      }
    }

    expect(totalSketchesVerified).toBe(100);
  });
});
