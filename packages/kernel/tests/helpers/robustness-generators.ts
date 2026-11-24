import type {
  BoxParams,
  ChamferEdgeSpec,
  ConeParams,
  CylinderParams,
  FilletEdgeSpec,
  PrecisionProfileId,
  ShellDirection,
  ShellJoinType,
  SketchConstraint,
  SketchEntity,
  SketchPointEntity,
  SphereParams,
  StandaloneBooleanOp,
  Vec3,
} from '../../src/index.js';

/** Deterministic Mulberry32 PRNG suitable for seeded benchmarks and fast-check property tests. */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform pseudo-random number in [min, max). */
export function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

/** Symmetric signed perturbation in [-magnitude, +magnitude). */
export function randSigned(rng: () => number, magnitude: number): number {
  return (rng() * 2 - 1) * magnitude;
}

/** Deterministic element picker from a non-empty readonly array. */
export function randPick<T>(rng: () => number, items: readonly T[]): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index]!;
}

/** Characteristic millimeter scale factor per precision profile. */
export function profileScaleFor(profileId: PrecisionProfileId): number {
  switch (profileId) {
    case 'horology':
      return 1;
    case 'machining':
      return 20;
    case 'leather':
      return 120;
  }
}

export const ALL_PRECISION_PROFILES: readonly PrecisionProfileId[] = [
  'horology',
  'machining',
  'leather',
];

// =============================================================================
// 1. 2D Sketch Solver Robustness & Drag-Path Generators (S-07 + HARDEN-3)
// =============================================================================

export type SketchRobustnessArchetype =
  | 'rectangle'
  | 'lBracket'
  | 'tangentArc'
  | 'concentricRings'
  | 'midpointPerpEqualChain'
  | 'rightTriangle';

export interface GeneratedSketchCase {
  readonly id: string;
  readonly archetype: SketchRobustnessArchetype;
  readonly profileId: PrecisionProfileId;
  readonly scale: number;
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
  readonly expectedDof: number;
}

export type DragOrientationCheck =
  | {
      readonly kind: 'signedTriangleArea';
      readonly label: string;
      readonly pointAId: string;
      readonly pointBId: string;
      readonly pointCId: string;
      readonly expectedSign: 1 | -1;
    }
  | {
      readonly kind: 'arcConvexity';
      readonly label: string;
      readonly centerId: string;
      readonly startId: string;
      readonly endId: string;
      readonly expectedCrossSign: 1 | -1;
    };

export interface GeneratedDragPathCase {
  readonly id: string;
  readonly label: string;
  readonly profileId: PrecisionProfileId;
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
  readonly dragPointId: string;
  readonly waypoints: readonly (readonly [number, number])[];
  readonly orientationChecks: readonly DragOrientationCheck[];
}

/** Compute twice the signed area of triangle (a, b, c): positive iff CCW. */
export function signedTriangleArea2(
  a: readonly [number, number],
  b: readonly [number, number],
  c: readonly [number, number],
): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

/** Look up a point entity by ID or throw. */
export function requireSketchPoint(
  entities: readonly SketchEntity[],
  id: string,
): SketchPointEntity {
  const found = entities.find((e) => e.id === id);
  if (found === undefined || found.kind !== 'point') {
    throw new Error(`Expected sketch point "${id}"`);
  }
  return found;
}

function perturbPt(
  id: string,
  x: number,
  y: number,
  rng: () => number,
  jitter: number,
  fixed = false,
): SketchPointEntity {
  return {
    id,
    kind: 'point',
    x: fixed ? x : x + randSigned(rng, jitter),
    y: fixed ? y : y + randSigned(rng, jitter),
    construction: false,
    ...(fixed ? { fixed: true } : {}),
  };
}

/** Archetype 1: Perturbed fully-constrained rectangle across scales and origins. */
export function generatePerturbedRectangleCase(
  id: string,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedSketchCase {
  const s = profileScaleFor(profileId);
  const ox = randSigned(rng, 2 * s);
  const oy = randSigned(rng, 2 * s);
  const w = randRange(rng, 0.8, 3.2) * s;
  const h = randRange(rng, 0.6, 2.6) * s;
  const jitter = 0.08 * Math.min(w, h);

  const entities: SketchEntity[] = [
    perturbPt('p0', ox, oy, rng, jitter),
    perturbPt('p1', ox + w, oy, rng, jitter),
    perturbPt('p2', ox + w, oy + h, rng, jitter),
    perturbPt('p3', ox, oy + h, rng, jitter),
    { id: 'l0', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
    { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
    { id: 'l2', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
    { id: 'l3', kind: 'line', startPointId: 'p3', endPointId: 'p0', construction: false },
  ];

  const constraints: SketchConstraint[] = [
    { id: 'c-fix', kind: 'fix', pointId: 'p0', x: ox, y: oy, driving: true },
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
  ];

  return {
    id,
    archetype: 'rectangle',
    profileId,
    scale: s,
    entities,
    constraints,
    expectedDof: 0,
  };
}

/** Archetype 2: Perturbed 6-vertex closed L-bracket with orthogonal edges and notch dimensions. */
export function generatePerturbedLBracketCase(
  id: string,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedSketchCase {
  const s = profileScaleFor(profileId);
  const ox = randSigned(rng, s);
  const oy = randSigned(rng, s);
  const w = randRange(rng, 1.6, 3.4) * s;
  const h = randRange(rng, 1.4, 3.0) * s;
  const legX = w * randRange(rng, 0.3, 0.65);
  const legY = h * randRange(rng, 0.3, 0.65);
  const jitter = 0.06 * Math.min(legX, legY, w - legX, h - legY);

  const entities: SketchEntity[] = [
    perturbPt('p0', ox, oy, rng, jitter),
    perturbPt('p1', ox + w, oy, rng, jitter),
    perturbPt('p2', ox + w, oy + legY, rng, jitter),
    perturbPt('p3', ox + legX, oy + legY, rng, jitter),
    perturbPt('p4', ox + legX, oy + h, rng, jitter),
    perturbPt('p5', ox, oy + h, rng, jitter),
    { id: 'l0', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
    { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
    { id: 'l2', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
    { id: 'l3', kind: 'line', startPointId: 'p3', endPointId: 'p4', construction: false },
    { id: 'l4', kind: 'line', startPointId: 'p4', endPointId: 'p5', construction: false },
    { id: 'l5', kind: 'line', startPointId: 'p5', endPointId: 'p0', construction: false },
  ];

  const constraints: SketchConstraint[] = [
    { id: 'c-fix', kind: 'fix', pointId: 'p0', x: ox, y: oy, driving: true },
    { id: 'c-h0', kind: 'horizontal', entityId: 'l0', driving: true },
    { id: 'c-v1', kind: 'vertical', entityId: 'l1', driving: true },
    { id: 'c-h2', kind: 'horizontal', entityId: 'l2', driving: true },
    { id: 'c-v3', kind: 'vertical', entityId: 'l3', driving: true },
    { id: 'c-h4', kind: 'horizontal', entityId: 'l4', driving: true },
    { id: 'c-v5', kind: 'vertical', entityId: 'l5', driving: true },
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
      id: 'c-legy',
      kind: 'verticalDistance',
      pointAId: 'p1',
      pointBId: 'p2',
      value: legY,
      signed: true,
      driving: true,
    },
    {
      id: 'c-legx',
      kind: 'horizontalDistance',
      pointAId: 'p0',
      pointBId: 'p3',
      value: legX,
      signed: true,
      driving: true,
    },
    {
      id: 'c-h',
      kind: 'verticalDistance',
      pointAId: 'p0',
      pointBId: 'p5',
      value: h,
      signed: true,
      driving: true,
    },
  ];

  return {
    id,
    archetype: 'lBracket',
    profileId,
    scale: s,
    entities,
    constraints,
    expectedDof: 0,
  };
}

/** Archetype 3: Perturbed tangent line-to-arc & external tangent circle chain. */
export function generatePerturbedTangentArcCase(
  id: string,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedSketchCase {
  const s = profileScaleFor(profileId);
  const armLen = randRange(rng, 1.0, 2.2) * s;
  const angleRad = (randRange(rng, 20, 65) * Math.PI) / 180;
  const arcR = randRange(rng, 0.25, 0.55) * s;
  const circR = randRange(rng, 0.22, 0.5) * s;
  const jitter = 0.04 * Math.min(arcR, circR);

  const p1x = armLen * Math.cos(angleRad);
  const p1y = armLen * Math.sin(angleRad);
  // Center of CCW arc tangent to arm at p1 lies to the left of the arm vector
  const cx = p1x - arcR * Math.sin(angleRad);
  const cy = p1y + arcR * Math.cos(angleRad);
  const p2x = cx;
  const p2y = cy + arcR;
  const c2x = cx + arcR + circR;
  const c2y = cy;

  const entities: SketchEntity[] = [
    perturbPt('p0', 0, 0, rng, jitter),
    perturbPt('pRef', s, 0, rng, jitter),
    perturbPt('p1', p1x, p1y, rng, jitter),
    perturbPt('ac', cx, cy, rng, jitter),
    perturbPt('p2', p2x, p2y, rng, jitter),
    perturbPt('c2', c2x, c2y, rng, jitter),
    { id: 'lRef', kind: 'line', startPointId: 'p0', endPointId: 'pRef', construction: true },
    { id: 'lArm', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
    {
      id: 'arc1',
      kind: 'arc',
      centerPointId: 'ac',
      startPointId: 'p1',
      endPointId: 'p2',
      radius: arcR * (1 + randSigned(rng, 0.06)),
      ccw: true,
      construction: false,
    },
    {
      id: 'circ2',
      kind: 'circle',
      centerPointId: 'c2',
      radius: circR * (1 + randSigned(rng, 0.06)),
      construction: false,
    },
  ];

  const constraints: SketchConstraint[] = [
    { id: 'c-fix0', kind: 'fix', pointId: 'p0', x: 0, y: 0, driving: true },
    { id: 'c-fixRef', kind: 'fix', pointId: 'pRef', x: s, y: 0, driving: true },
    { id: 'c-ang', kind: 'angle', lineAId: 'lRef', lineBId: 'lArm', valueRad: angleRad, driving: true },
    {
      id: 'c-len',
      kind: 'distance',
      pointAId: 'p0',
      targetKind: 'point',
      targetId: 'p1',
      value: armLen,
      driving: true,
    },
    { id: 'c-arcR', kind: 'radius', entityId: 'arc1', value: arcR, driving: true },
    { id: 'c-tan1', kind: 'tangent', entityAId: 'lArm', entityBId: 'arc1', driving: true },
    { id: 'c-p2v', kind: 'vertical', pointAId: 'ac', pointBId: 'p2', driving: true },
    { id: 'c-circR', kind: 'radius', entityId: 'circ2', value: circR, driving: true },
    { id: 'c-c2h', kind: 'horizontal', pointAId: 'ac', pointBId: 'c2', driving: true },
    {
      id: 'c-tan2',
      kind: 'tangent',
      entityAId: 'arc1',
      entityBId: 'circ2',
      mode: 'external',
      driving: true,
    },
  ];

  return {
    id,
    archetype: 'tangentArc',
    profileId,
    scale: s,
    entities,
    constraints,
    expectedDof: 0,
  };
}

/** Archetype 4: Perturbed concentric rings + satellite equal-diameter hole on pitch circle. */
export function generatePerturbedConcentricRingsCase(
  id: string,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedSketchCase {
  const s = profileScaleFor(profileId);
  const cx = randSigned(rng, 1.5 * s);
  const cy = randSigned(rng, 1.5 * s);
  const rInner = randRange(rng, 0.25, 0.5) * s;
  const rPitch = rInner + randRange(rng, 0.35, 0.7) * s;
  const rOuter = rPitch + randRange(rng, 0.35, 0.7) * s;
  const rSat = randRange(rng, 0.08, 0.2) * s;
  const jitter = 0.05 * rInner;

  const entities: SketchEntity[] = [
    perturbPt('c0', cx, cy, rng, jitter),
    perturbPt('c1', cx, cy, rng, jitter),
    perturbPt('c2', cx, cy, rng, jitter),
    perturbPt('pSat', cx + rPitch, cy, rng, jitter),
    {
      id: 'ringInner',
      kind: 'circle',
      centerPointId: 'c0',
      radius: rInner * (1 + randSigned(rng, 0.08)),
      construction: false,
    },
    {
      id: 'ringPitch',
      kind: 'circle',
      centerPointId: 'c1',
      radius: rPitch * (1 + randSigned(rng, 0.08)),
      construction: true,
    },
    {
      id: 'ringOuter',
      kind: 'circle',
      centerPointId: 'c2',
      radius: rOuter * (1 + randSigned(rng, 0.08)),
      construction: false,
    },
    {
      id: 'satHole',
      kind: 'circle',
      centerPointId: 'pSat',
      radius: rSat * (1 + randSigned(rng, 0.08)),
      construction: false,
    },
  ];

  const constraints: SketchConstraint[] = [
    { id: 'c-fix', kind: 'fix', pointId: 'c0', x: cx, y: cy, driving: true },
    { id: 'c-conc1', kind: 'concentric', entityAId: 'ringInner', entityBId: 'ringPitch', driving: true },
    { id: 'c-conc2', kind: 'concentric', entityAId: 'ringInner', entityBId: 'ringOuter', driving: true },
    { id: 'c-rIn', kind: 'radius', entityId: 'ringInner', value: rInner, driving: true },
    { id: 'c-dPitch', kind: 'diameter', entityId: 'ringPitch', value: 2 * rPitch, driving: true },
    { id: 'c-rOut', kind: 'radius', entityId: 'ringOuter', value: rOuter, driving: true },
    { id: 'c-satOn', kind: 'pointOnCircle', pointId: 'pSat', circleOrArcId: 'ringPitch', driving: true },
    { id: 'c-satH', kind: 'horizontal', pointAId: 'c0', pointBId: 'pSat', driving: true },
    { id: 'c-rSat', kind: 'radius', entityId: 'satHole', value: rSat, driving: true },
  ];

  return {
    id,
    archetype: 'concentricRings',
    profileId,
    scale: s,
    entities,
    constraints,
    expectedDof: 0,
  };
}

/** Archetype 5: Perturbed midpoint + perpendicular + equal-length T-post & crossbar chain. */
export function generatePerturbedMidpointPerpEqualChainCase(
  id: string,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedSketchCase {
  const s = profileScaleFor(profileId);
  const baseLen = randRange(rng, 1.4, 3.0) * s;
  const stemLen = randRange(rng, 0.8, 2.0) * s;
  const jitter = 0.05 * Math.min(baseLen, stemLen);

  // Base p0->p1 horizontal of length baseLen; pMid is midpoint of base;
  // Stem pMid->pTop is perpendicular to base with length stemLen;
  // Wing pTop->pWing is perpendicular to stem (horizontal) and equal in length to stem.
  const entities: SketchEntity[] = [
    perturbPt('p0', 0, 0, rng, jitter),
    perturbPt('p1', baseLen, 0, rng, jitter),
    perturbPt('pMid', 0.5 * baseLen, 0, rng, jitter),
    perturbPt('pTop', 0.5 * baseLen, stemLen, rng, jitter),
    perturbPt('pWing', 0.5 * baseLen + stemLen, stemLen, rng, jitter),
    { id: 'lBase', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
    { id: 'lStem', kind: 'line', startPointId: 'pMid', endPointId: 'pTop', construction: false },
    { id: 'lWing', kind: 'line', startPointId: 'pTop', endPointId: 'pWing', construction: false },
  ];

  const constraints: SketchConstraint[] = [
    { id: 'c-fix', kind: 'fix', pointId: 'p0', x: 0, y: 0, driving: true },
    { id: 'c-baseH', kind: 'horizontal', entityId: 'lBase', driving: true },
    {
      id: 'c-baseW',
      kind: 'horizontalDistance',
      pointAId: 'p0',
      pointBId: 'p1',
      value: baseLen,
      signed: true,
      driving: true,
    },
    { id: 'c-mid', kind: 'midpoint', pointId: 'pMid', lineId: 'lBase', driving: true },
    { id: 'c-perp1', kind: 'perpendicular', lineAId: 'lBase', lineBId: 'lStem', driving: true },
    {
      id: 'c-stemLen',
      kind: 'distance',
      pointAId: 'pMid',
      targetKind: 'point',
      targetId: 'pTop',
      value: stemLen,
      driving: true,
    },
    { id: 'c-perp2', kind: 'perpendicular', lineAId: 'lStem', lineBId: 'lWing', driving: true },
    { id: 'c-eqWing', kind: 'equal', entityAId: 'lStem', entityBId: 'lWing', driving: true },
  ];

  return {
    id,
    archetype: 'midpointPerpEqualChain',
    profileId,
    scale: s,
    entities,
    constraints,
    expectedDof: 0,
  };
}

/** Archetype 6: Perturbed right triangle (mix of leg-leg and leg-hypotenuse definitions). */
export function generatePerturbedRightTriangleCase(
  id: string,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedSketchCase {
  const s = profileScaleFor(profileId);
  const legA = randRange(rng, 0.8, 2.5) * s;
  const legB = randRange(rng, 0.8, 2.5) * s;
  const hyp = Math.hypot(legA, legB);
  const useHypotenuse = rng() > 0.5;
  const jitter = 0.06 * Math.min(legA, legB);

  const entities: SketchEntity[] = [
    perturbPt('p0', 0, 0, rng, jitter),
    perturbPt('p1', legA, 0, rng, jitter),
    perturbPt('p2', 0, legB, rng, jitter),
    { id: 'lA', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
    { id: 'lB', kind: 'line', startPointId: 'p0', endPointId: 'p2', construction: false },
    { id: 'lH', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
  ];

  const constraints: SketchConstraint[] = [
    { id: 'c-fix', kind: 'fix', pointId: 'p0', x: 0, y: 0, driving: true },
    { id: 'c-h', kind: 'horizontal', entityId: 'lA', driving: true },
    { id: 'c-perp', kind: 'perpendicular', lineAId: 'lA', lineBId: 'lB', driving: true },
    {
      id: 'c-legA',
      kind: 'horizontalDistance',
      pointAId: 'p0',
      pointBId: 'p1',
      value: legA,
      signed: true,
      driving: true,
    },
    useHypotenuse
      ? {
          id: 'c-hyp',
          kind: 'distance',
          pointAId: 'p1',
          targetKind: 'point',
          targetId: 'p2',
          value: hyp,
          driving: true,
        }
      : {
          id: 'c-legB',
          kind: 'verticalDistance',
          pointAId: 'p0',
          pointBId: 'p2',
          value: legB,
          signed: true,
          driving: true,
        },
  ];

  return {
    id,
    archetype: 'rightTriangle',
    profileId,
    scale: s,
    entities,
    constraints,
    expectedDof: 0,
  };
}

const SKETCH_ARCHETYPES: readonly SketchRobustnessArchetype[] = [
  'rectangle',
  'lBracket',
  'tangentArc',
  'concentricRings',
  'midpointPerpEqualChain',
  'rightTriangle',
];

/**
 * Generate a deterministic corpus of perturbed, fully-constrained 2D sketches spanning
 * all 6 geometric archetypes and all 3 SJ Cad precision profiles.
 */
export function generateSketchRobustnessCorpus(
  count = 200,
  seed = 0x5070_2026,
): readonly GeneratedSketchCase[] {
  const rng = createSeededRng(seed);
  const cases: GeneratedSketchCase[] = [];

  for (let i = 0; i < count; i += 1) {
    const archetype = SKETCH_ARCHETYPES[i % SKETCH_ARCHETYPES.length]!;
    const profileId = ALL_PRECISION_PROFILES[Math.floor(i / SKETCH_ARCHETYPES.length) % ALL_PRECISION_PROFILES.length]!;
    const id = `s07-${String(i).padStart(3, '0')}-${archetype}-${profileId}`;

    switch (archetype) {
      case 'rectangle':
        cases.push(generatePerturbedRectangleCase(id, profileId, rng));
        break;
      case 'lBracket':
        cases.push(generatePerturbedLBracketCase(id, profileId, rng));
        break;
      case 'tangentArc':
        cases.push(generatePerturbedTangentArcCase(id, profileId, rng));
        break;
      case 'concentricRings':
        cases.push(generatePerturbedConcentricRingsCase(id, profileId, rng));
        break;
      case 'midpointPerpEqualChain':
        cases.push(generatePerturbedMidpointPerpEqualChainCase(id, profileId, rng));
        break;
      case 'rightTriangle':
        cases.push(generatePerturbedRightTriangleCase(id, profileId, rng));
        break;
    }
  }

  return cases;
}

/**
 * Generate continuous multi-step vertex drag paths across all 3 precision profiles to verify
 * 0 branch flips (triangle signed-area orientation & arc convexity invariants preserved).
 */
export function generateDragPathCases(seed = 0x507d_2026): readonly GeneratedDragPathCase[] {
  const rng = createSeededRng(seed);
  const paths: GeneratedDragPathCase[] = [];

  for (const profileId of ALL_PRECISION_PROFILES) {
    const s = profileScaleFor(profileId);

    // 1. Under-constrained rectangle: drag top-right corner p2 along a smooth curved arc
    {
      const w0 = 2.0 * s;
      const h0 = 1.4 * s;
      const steps = 12;
      const waypoints: (readonly [number, number])[] = [];
      for (let k = 1; k <= steps; k += 1) {
        const t = k / steps;
        waypoints.push([
          w0 + (0.9 * s) * Math.sin(t * Math.PI * 0.85) + randSigned(rng, 0.02 * s),
          h0 + (0.7 * s) * (t - 0.3 * Math.sin(t * Math.PI)),
        ]);
      }
      paths.push({
        id: `drag-rect-${profileId}`,
        label: `rectangle corner drag (${profileId})`,
        profileId,
        entities: [
          { id: 'p0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
          { id: 'p1', kind: 'point', x: w0, y: 0, construction: false },
          { id: 'p2', kind: 'point', x: w0, y: h0, construction: false },
          { id: 'p3', kind: 'point', x: 0, y: h0, construction: false },
          { id: 'l0', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
          { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
          { id: 'l2', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
          { id: 'l3', kind: 'line', startPointId: 'p3', endPointId: 'p0', construction: false },
        ],
        constraints: [
          { id: 'c-h0', kind: 'horizontal', entityId: 'l0', driving: true },
          { id: 'c-h1', kind: 'horizontal', entityId: 'l2', driving: true },
          { id: 'c-v0', kind: 'vertical', entityId: 'l1', driving: true },
          { id: 'c-v1', kind: 'vertical', entityId: 'l3', driving: true },
        ],
        dragPointId: 'p2',
        waypoints,
        orientationChecks: [
          {
            kind: 'signedTriangleArea',
            label: 'CCW lower-right triangle (p0, p1, p2)',
            pointAId: 'p0',
            pointBId: 'p1',
            pointCId: 'p2',
            expectedSign: 1,
          },
          {
            kind: 'signedTriangleArea',
            label: 'CCW upper-left triangle (p0, p2, p3)',
            pointAId: 'p0',
            pointBId: 'p2',
            pointCId: 'p3',
            expectedSign: 1,
          },
        ],
      });
    }

    // 2. Two-bar triangle linkage: p0 fixed, p1 slides horizontally, fixed arm lengths L1 & L2;
    //    drag slider p1 continuously and verify knee vertex p2 never flips below the axis!
    {
      const l1 = 1.6 * s;
      const l2 = 1.4 * s;
      const x1Start = 2.0 * s;
      const cosA = (l1 * l1 + x1Start * x1Start - l2 * l2) / (2 * l1 * x1Start);
      const p2x = l1 * cosA;
      const p2y = l1 * Math.sqrt(Math.max(1e-9, 1 - cosA * cosA));
      const steps = 12;
      const waypoints: (readonly [number, number])[] = [];
      for (let k = 1; k <= steps; k += 1) {
        const t = k / steps;
        // Sweep slider smoothly from 2.0s down to 1.2s and back up to 2.3s (always strictly inside (|l1-l2|, l1+l2))
        const targetX = x1Start - 0.7 * s * Math.sin(t * Math.PI) + 0.25 * s * t;
        waypoints.push([targetX, 0]);
      }
      paths.push({
        id: `drag-linkage-${profileId}`,
        label: `two-bar triangle linkage drag (${profileId})`,
        profileId,
        entities: [
          { id: 'p0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
          { id: 'p1', kind: 'point', x: x1Start, y: 0, construction: false },
          { id: 'p2', kind: 'point', x: p2x, y: p2y, construction: false },
          { id: 'lBase', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
          { id: 'lArm1', kind: 'line', startPointId: 'p0', endPointId: 'p2', construction: false },
          { id: 'lArm2', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
        ],
        constraints: [
          { id: 'c-baseH', kind: 'horizontal', entityId: 'lBase', driving: true },
          {
            id: 'c-l1',
            kind: 'distance',
            pointAId: 'p0',
            targetKind: 'point',
            targetId: 'p2',
            value: l1,
            driving: true,
          },
          {
            id: 'c-l2',
            kind: 'distance',
            pointAId: 'p1',
            targetKind: 'point',
            targetId: 'p2',
            value: l2,
            driving: true,
          },
        ],
        dragPointId: 'p1',
        waypoints,
        orientationChecks: [
          {
            kind: 'signedTriangleArea',
            label: 'knee above base (p0, p1, p2) > 0',
            pointAId: 'p0',
            pointBId: 'p1',
            pointCId: 'p2',
            expectedSign: 1,
          },
        ],
      });
    }

    // 3. Tangent horizontal-line-to-quarter-arc drag: p0 fixed, horizontal base l0 to p1,
    //    CCW arc tangent to l0 at p1 with fixed radius R and vertical end p2 above center ac;
    //    drag p1 horizontally along a 12-step path and verify arc convexity never flips.
    {
      const r = 0.5 * s;
      const x1Start = 1.5 * s;
      const steps = 12;
      const waypoints: (readonly [number, number])[] = [];
      for (let k = 1; k <= steps; k += 1) {
        const t = k / steps;
        waypoints.push([x1Start + 0.8 * s * Math.sin(t * Math.PI * 0.9), 0]);
      }
      paths.push({
        id: `drag-tangent-arc-${profileId}`,
        label: `tangent line-to-arc slide drag (${profileId})`,
        profileId,
        entities: [
          { id: 'p0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
          { id: 'p1', kind: 'point', x: x1Start, y: 0, construction: false },
          { id: 'ac', kind: 'point', x: x1Start, y: r, construction: false },
          { id: 'p2', kind: 'point', x: x1Start + r, y: r, construction: false },
          { id: 'lBase', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
          {
            id: 'arc1',
            kind: 'arc',
            centerPointId: 'ac',
            startPointId: 'p1',
            endPointId: 'p2',
            radius: r,
            ccw: true,
            construction: false,
          },
        ],
        constraints: [
          { id: 'c-baseH', kind: 'horizontal', entityId: 'lBase', driving: true },
          { id: 'c-arcR', kind: 'radius', entityId: 'arc1', value: r, driving: true },
          { id: 'c-tan', kind: 'tangent', entityAId: 'lBase', entityBId: 'arc1', driving: true },
          { id: 'c-endH', kind: 'horizontal', pointAId: 'ac', pointBId: 'p2', driving: true },
        ],
        dragPointId: 'p1',
        waypoints,
        orientationChecks: [
          {
            kind: 'arcConvexity',
            label: 'CCW quarter-arc convexity (p1 - ac) x (p2 - ac) > 0',
            centerId: 'ac',
            startId: 'p1',
            endId: 'p2',
            expectedCrossSign: 1,
          },
          {
            kind: 'signedTriangleArea',
            label: 'center stays above base (p0, p1, ac) > 0',
            pointAId: 'p0',
            pointBId: 'p1',
            pointCId: 'ac',
            expectedSign: 1,
          },
        ],
      });
    }

    // 4. Right triangle with fixed leg ratios dragged smoothly along its diagonal
    {
      const a0 = 1.6 * s;
      const b0 = 1.2 * s;
      const steps = 10;
      const waypoints: (readonly [number, number])[] = [];
      for (let k = 1; k <= steps; k += 1) {
        const t = k / steps;
        waypoints.push([0, b0 + 0.9 * s * t]);
      }
      paths.push({
        id: `drag-right-tri-${profileId}`,
        label: `equal-leg right triangle drag (${profileId})`,
        profileId,
        entities: [
          { id: 'p0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
          { id: 'p1', kind: 'point', x: a0, y: 0, construction: false },
          { id: 'p2', kind: 'point', x: 0, y: a0, construction: false },
          { id: 'lA', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
          { id: 'lB', kind: 'line', startPointId: 'p0', endPointId: 'p2', construction: false },
          { id: 'lH', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
        ],
        constraints: [
          { id: 'c-h', kind: 'horizontal', entityId: 'lA', driving: true },
          { id: 'c-perp', kind: 'perpendicular', lineAId: 'lA', lineBId: 'lB', driving: true },
          { id: 'c-eq', kind: 'equal', entityAId: 'lA', entityBId: 'lB', driving: true },
        ],
        dragPointId: 'p2',
        waypoints,
        orientationChecks: [
          {
            kind: 'signedTriangleArea',
            label: 'CCW right triangle (p0, p1, p2) > 0',
            pointAId: 'p0',
            pointBId: 'p1',
            pointCId: 'p2',
            expectedSign: 1,
          },
        ],
      });
    }
  }

  return paths;
}

// =============================================================================
// 2. B-Rep Boolean Robustness Corpus Generator (F-04 + HARDEN-3)
// =============================================================================

export type BooleanRobustnessCategory =
  | 'coplanarFaces'
  | 'tangentCylindersBoxes'
  | 'nearCoincidentOffset'
  | 'thinSliver'
  | 'multiBodyChain';

export type PrimitiveSpec =
  | { readonly kind: 'box'; readonly params: BoxParams }
  | { readonly kind: 'cylinder'; readonly params: CylinderParams }
  | { readonly kind: 'sphere'; readonly params: SphereParams }
  | { readonly kind: 'cone'; readonly params: ConeParams };

export interface GeneratedBooleanCase {
  readonly id: string;
  readonly category: BooleanRobustnessCategory;
  readonly profileId: PrecisionProfileId;
  readonly operation: StandaloneBooleanOp;
  readonly base: PrimitiveSpec;
  readonly tools: readonly PrimitiveSpec[];
  readonly expectPositiveVolume: boolean;
}

/** Analytical volume of a PrimitiveSpec for invariant bounds checks. */
export function analyticPrimitiveVolume(spec: PrimitiveSpec): number {
  switch (spec.kind) {
    case 'box':
      return spec.params.width * spec.params.depth * spec.params.height;
    case 'cylinder':
      return Math.PI * spec.params.radius * spec.params.radius * spec.params.height;
    case 'sphere':
      return (4 / 3) * Math.PI * spec.params.radius ** 3;
    case 'cone': {
      const r1 = spec.params.bottomRadius;
      const r2 = spec.params.topRadius;
      return (Math.PI * spec.params.height * (r1 * r1 + r1 * r2 + r2 * r2)) / 3;
    }
  }
}

function roundMm(value: number): number {
  return Number(value.toFixed(6));
}

function generateCoplanarBooleanCase(
  index: number,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedBooleanCase {
  const s = profileScaleFor(profileId);
  const w = roundMm(randRange(rng, 1.0, 2.2) * s);
  const d = roundMm(randRange(rng, 1.0, 2.2) * s);
  const h = roundMm(randRange(rng, 0.8, 1.8) * s);
  const variant = index % 4;
  const ops: readonly StandaloneBooleanOp[] = ['union', 'subtract', 'intersect'];
  const operation = ops[index % ops.length]!;

  const base: PrimitiveSpec = {
    kind: 'box',
    params: { width: w, depth: d, height: h, origin: [0, 0, 0] },
  };

  let tool: PrimitiveSpec;
  if (variant === 0) {
    // Coplanar bottom (z=0) AND top (z=h) with overlapping X/Y corner
    tool = {
      kind: 'box',
      params: {
        width: roundMm(w * randRange(rng, 0.5, 0.9)),
        depth: roundMm(d * randRange(rng, 0.5, 0.9)),
        height: h,
        origin: [roundMm(w * 0.35), roundMm(d * 0.35), 0],
      },
    };
  } else if (variant === 1) {
    // Coplanar side wall (x=0) and top face (z=h) step-pocket
    const th = roundMm(h * randRange(rng, 0.35, 0.65));
    tool = {
      kind: 'box',
      params: {
        width: roundMm(w * randRange(rng, 0.4, 0.7)),
        depth: roundMm(d * randRange(rng, 0.4, 0.7)),
        height: th,
        origin: [0, roundMm(d * 0.2), roundMm(h - th)],
      },
    };
  } else if (variant === 2) {
    // Coplanar bottom/front/left flush corner block
    tool = {
      kind: 'box',
      params: {
        width: roundMm(w * randRange(rng, 0.3, 0.6)),
        depth: roundMm(d * randRange(rng, 0.3, 0.6)),
        height: roundMm(h * randRange(rng, 0.4, 0.8)),
        origin: [0, 0, 0],
      },
    };
  } else {
    // Coplanar top/bottom vertical cylinder overlapping box interior
    const r = roundMm(Math.min(w, d) * randRange(rng, 0.18, 0.35));
    tool = {
      kind: 'cylinder',
      params: {
        radius: r,
        height: h,
        origin: [roundMm(w * 0.5), roundMm(d * 0.5), 0],
      },
    };
  }

  return {
    id: `f04-coplanar-${String(index).padStart(3, '0')}-${profileId}-${operation}`,
    category: 'coplanarFaces',
    profileId,
    operation,
    base,
    tools: [tool],
    expectPositiveVolume: true,
  };
}

function generateTangentBooleanCase(
  index: number,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedBooleanCase {
  const s = profileScaleFor(profileId);
  const w = roundMm(randRange(rng, 1.2, 2.4) * s);
  const d = roundMm(randRange(rng, 1.2, 2.4) * s);
  const h = roundMm(randRange(rng, 0.9, 1.8) * s);
  const r = roundMm(Math.min(w, d) * randRange(rng, 0.22, 0.38));
  const variant = index % 4;
  const ops: readonly StandaloneBooleanOp[] = ['union', 'subtract', 'intersect'];
  const operation = ops[index % ops.length]!;

  if (variant === 0) {
    // Cylinder inside box with curved wall tangent to x=0 plane (center at x=r)
    const base: PrimitiveSpec = {
      kind: 'box',
      params: { width: w, depth: d, height: h, origin: [0, 0, 0] },
    };
    const tool: PrimitiveSpec = {
      kind: 'cylinder',
      params: {
        radius: r,
        height: roundMm(h * 1.4),
        origin: [r, roundMm(d * 0.5), roundMm(-0.2 * h)],
      },
    };
    return {
      id: `f04-tangent-cylbox-${String(index).padStart(3, '0')}-${profileId}-${operation}`,
      category: 'tangentCylindersBoxes',
      profileId,
      operation,
      base,
      tools: [tool],
      expectPositiveVolume: true,
    };
  }

  if (variant === 1) {
    // Coaxial stepped cylinders sharing exact bottom plane z=0
    const rOuter = roundMm(r * 1.5);
    const base: PrimitiveSpec = {
      kind: 'cylinder',
      params: { radius: rOuter, height: h, origin: [0, 0, 0] },
    };
    const tool: PrimitiveSpec = {
      kind: 'cylinder',
      params: { radius: r, height: roundMm(h * 1.5), origin: [0, 0, 0] },
    };
    return {
      id: `f04-tangent-coax-${String(index).padStart(3, '0')}-${profileId}-${operation}`,
      category: 'tangentCylindersBoxes',
      profileId,
      operation,
      base,
      tools: [tool],
      expectPositiveVolume: true,
    };
  }

  if (variant === 2) {
    // Two parallel cylinders with intersecting interior and one wall internally tangent
    const rBig = roundMm(r * 1.6);
    const rSmall = roundMm(r * 0.8);
    const base: PrimitiveSpec = {
      kind: 'cylinder',
      params: { radius: rBig, height: h, origin: [0, 0, 0] },
    };
    const tool: PrimitiveSpec = {
      kind: 'cylinder',
      params: {
        radius: rSmall,
        height: roundMm(h * 1.2),
        origin: [roundMm(rBig - rSmall), 0, roundMm(-0.1 * h)],
      },
    };
    return {
      id: `f04-tangent-intcyl-${String(index).padStart(3, '0')}-${profileId}-${operation}`,
      category: 'tangentCylindersBoxes',
      profileId,
      operation,
      base,
      tools: [tool],
      expectPositiveVolume: true,
    };
  }

  // Variant 3: Sphere centered on top face (z=h) of a box, overlapping interior and tangent-crossing top edges
  const sr = roundMm(Math.min(w, d, h) * 0.42);
  const base: PrimitiveSpec = {
    kind: 'box',
    params: { width: w, depth: d, height: h, origin: [0, 0, 0] },
  };
  const tool: PrimitiveSpec = {
    kind: 'sphere',
    params: { radius: sr, origin: [roundMm(w * 0.5), roundMm(d * 0.5), h] },
  };
  return {
    id: `f04-tangent-spherebox-${String(index).padStart(3, '0')}-${profileId}-${operation}`,
    category: 'tangentCylindersBoxes',
    profileId,
    operation,
    base,
    tools: [tool],
    expectPositiveVolume: true,
  };
}

const NEAR_COINCIDENT_OFFSETS_MM: readonly number[] = [
  1e-3, 2e-3, 5e-3, 1e-2, 2.5e-2, 5e-2, 8e-2, 1e-1,
];

function generateNearCoincidentBooleanCase(
  index: number,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedBooleanCase {
  const s = profileScaleFor(profileId);
  const w = roundMm(randRange(rng, 1.2, 2.2) * s);
  const d = roundMm(randRange(rng, 1.2, 2.2) * s);
  const h = roundMm(randRange(rng, 1.0, 2.0) * s);
  // Pick offset strictly in [1e-3, 1e-1] mm range (above profile fuzzy tolerance when leather)
  const validOffsets =
    profileId === 'leather'
      ? NEAR_COINCIDENT_OFFSETS_MM.filter((o) => o >= 1e-2)
      : NEAR_COINCIDENT_OFFSETS_MM;
  const eps = validOffsets[index % validOffsets.length]!;
  const sign = index % 2 === 0 ? 1 : -1;
  const ops: readonly StandaloneBooleanOp[] = ['union', 'subtract', 'intersect'];
  const operation = ops[index % ops.length]!;

  const base: PrimitiveSpec = {
    kind: 'box',
    params: { width: w, depth: d, height: h, origin: [0, 0, 0] },
  };

  const tool: PrimitiveSpec =
    index % 3 === 0
      ? {
          kind: 'cylinder',
          params: {
            radius: roundMm(Math.min(w, d) * 0.32),
            height: roundMm(h + sign * eps),
            origin: [roundMm(w * 0.5), roundMm(d * 0.5), roundMm(sign * eps * 0.5)],
          },
        }
      : {
          kind: 'box',
          params: {
            width: roundMm(w * 0.65),
            depth: roundMm(d * 0.65),
            height: roundMm(h + sign * eps),
            origin: [roundMm(w * 0.25), roundMm(sign * eps), roundMm(-sign * eps * 0.5)],
          },
        };

  return {
    id: `f04-nearcoinc-${String(index).padStart(3, '0')}-${profileId}-${operation}-eps${String(eps)}`,
    category: 'nearCoincidentOffset',
    profileId,
    operation,
    base,
    tools: [tool],
    expectPositiveVolume: true,
  };
}

function generateThinSliverBooleanCase(
  index: number,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedBooleanCase {
  const s = profileScaleFor(profileId);
  const w = roundMm(randRange(rng, 1.2, 2.4) * s);
  const d = roundMm(randRange(rng, 1.2, 2.4) * s);
  const h = roundMm(randRange(rng, 0.8, 1.8) * s);
  // Thin sliver overlap or remaining wall thickness scaled cleanly above profile brep tolerance
  const sliver =
    profileId === 'horology'
      ? roundMm(randRange(rng, 0.02, 0.12))
      : profileId === 'machining'
        ? roundMm(randRange(rng, 0.08, 0.45))
        : roundMm(randRange(rng, 0.4, 2.0));
  const ops: readonly StandaloneBooleanOp[] = ['union', 'subtract', 'intersect'];
  const operation = ops[index % ops.length]!;

  const base: PrimitiveSpec = {
    kind: 'box',
    params: { width: w, depth: d, height: h, origin: [0, 0, 0] },
  };

  let tool: PrimitiveSpec;
  if (operation === 'intersect') {
    // Thin overlapping slab of thickness `sliver` along X
    tool = {
      kind: 'box',
      params: {
        width: w,
        depth: roundMm(d * 0.9),
        height: roundMm(h * 0.9),
        origin: [roundMm(w - sliver), roundMm(d * 0.05), roundMm(h * 0.05)],
      },
    };
  } else if (operation === 'subtract') {
    // Deep pocket leaving a thin bottom wall of thickness `sliver`
    tool = {
      kind: 'box',
      params: {
        width: roundMm(w * 0.7),
        depth: roundMm(d * 0.7),
        height: roundMm(h),
        origin: [roundMm(w * 0.15), roundMm(d * 0.15), sliver],
      },
    };
  } else {
    // Thin overlapping rib fused onto box side
    tool = {
      kind: 'box',
      params: {
        width: roundMm(w * 0.5),
        depth: sliver,
        height: roundMm(h * 0.8),
        origin: [roundMm(w * 0.75), roundMm(d * 0.5 - sliver * 0.5), roundMm(h * 0.1)],
      },
    };
  }

  return {
    id: `f04-sliver-${String(index).padStart(3, '0')}-${profileId}-${operation}`,
    category: 'thinSliver',
    profileId,
    operation,
    base,
    tools: [tool],
    expectPositiveVolume: true,
  };
}

function generateMultiBodyBooleanCase(
  index: number,
  profileId: PrecisionProfileId,
  rng: () => number,
): GeneratedBooleanCase {
  const s = profileScaleFor(profileId);
  const w = roundMm(randRange(rng, 2.0, 3.2) * s);
  const d = roundMm(randRange(rng, 1.5, 2.4) * s);
  const h = roundMm(randRange(rng, 0.8, 1.6) * s);
  const ops: readonly StandaloneBooleanOp[] = ['union', 'subtract', 'intersect'];
  const operation = ops[index % ops.length]!;

  const base: PrimitiveSpec = {
    kind: 'box',
    params: { width: w, depth: d, height: h, origin: [0, 0, 0] },
  };

  if (operation === 'intersect') {
    // Two overlapping slabs that both contain the central core of the base box
    const t1: PrimitiveSpec = {
      kind: 'box',
      params: {
        width: roundMm(w * 0.75),
        depth: roundMm(d * 1.2),
        height: roundMm(h * 1.2),
        origin: [roundMm(w * 0.125), roundMm(-0.1 * d), roundMm(-0.1 * h)],
      },
    };
    const t2: PrimitiveSpec = {
      kind: 'cylinder',
      params: {
        radius: roundMm(Math.min(w, d) * 0.45),
        height: roundMm(h * 1.3),
        origin: [roundMm(w * 0.5), roundMm(d * 0.5), roundMm(-0.15 * h)],
      },
    };
    return {
      id: `f04-multibody-${String(index).padStart(3, '0')}-${profileId}-${operation}`,
      category: 'multiBodyChain',
      profileId,
      operation,
      base,
      tools: [t1, t2],
      expectPositiveVolume: true,
    };
  }

  // Multi-bore subtract or multi-boss union (2 or 3 tool bodies)
  const r = roundMm(Math.min(w, d) * 0.14);
  const tool1: PrimitiveSpec = {
    kind: 'cylinder',
    params: {
      radius: r,
      height: roundMm(h * 1.6),
      origin: [roundMm(w * 0.25), roundMm(d * 0.5), roundMm(-0.2 * h)],
    },
  };
  const tool2: PrimitiveSpec = {
    kind: 'cylinder',
    params: {
      radius: r,
      height: roundMm(h * 1.6),
      origin: [roundMm(w * 0.75), roundMm(d * 0.5), roundMm(-0.2 * h)],
    },
  };
  const tools: PrimitiveSpec[] = [tool1, tool2];
  if (index % 2 === 1) {
    tools.push({
      kind: 'box',
      params: {
        width: roundMm(w * 0.2),
        depth: roundMm(d * 0.4),
        height: roundMm(h * 1.4),
        origin: [roundMm(w * 0.4), roundMm(d * 0.3), roundMm(-0.1 * h)],
      },
    });
  }

  return {
    id: `f04-multibody-${String(index).padStart(3, '0')}-${profileId}-${operation}`,
    category: 'multiBodyChain',
    profileId,
    operation,
    base,
    tools,
    expectPositiveVolume: true,
  };
}

/**
 * Generate a deterministic 500-case boolean robustness corpus (100 cases per category:
 * coplanar faces, tangent cylinders/boxes, near-coincident offsets, thin slivers, multi-body chains).
 */
export function generateBooleanRobustnessCorpus(
  count = 500,
  seed = 0xf040_2026,
): readonly GeneratedBooleanCase[] {
  const rng = createSeededRng(seed);
  const cases: GeneratedBooleanCase[] = [];

  for (let i = 0; i < count; i += 1) {
    const profileId = ALL_PRECISION_PROFILES[i % ALL_PRECISION_PROFILES.length]!;
    const bucket = i % 5;
    if (bucket === 0) {
      cases.push(generateCoplanarBooleanCase(i, profileId, rng));
    } else if (bucket === 1) {
      cases.push(generateTangentBooleanCase(i, profileId, rng));
    } else if (bucket === 2) {
      cases.push(generateNearCoincidentBooleanCase(i, profileId, rng));
    } else if (bucket === 3) {
      cases.push(generateThinSliverBooleanCase(i, profileId, rng));
    } else {
      cases.push(generateMultiBodyBooleanCase(i, profileId, rng));
    }
  }

  return cases;
}

// =============================================================================
// 3. Fillet / Chamfer Torture Corpus Generator (F-03 + HARDEN-3)
// =============================================================================

export type FilletChamferBaseKind = 'box' | 'cylinder' | 'lBracket' | 'boredBlock';

export type EdgeSelectionRule =
  | 'singleTopEdge'
  | 'twoParallelTopEdges'
  | 'threeEdgeCorner'
  | 'allTopEdges'
  | 'allVerticalEdges'
  | 'allBoxEdges'
  | 'cylinderTopRim'
  | 'concaveInnerEdge'
  | 'boreTopRim';

export type FilletChamferCategory =
  | 'filletConstant'
  | 'filletVariable'
  | 'filletMultiCorner'
  | 'filletChained'
  | 'chamferSymmetric'
  | 'chamferTwoDistance'
  | 'chamferDistanceAngle'
  | 'impossibleOversized';

export interface GeneratedFilletChamferCase {
  readonly id: string;
  readonly label: string;
  readonly category: FilletChamferCategory;
  readonly profileId: PrecisionProfileId;
  readonly baseKind: FilletChamferBaseKind;
  readonly dims: readonly [number, number, number];
  readonly expectSuccess: boolean;
  readonly op:
    | {
        readonly kind: 'fillet';
        readonly selection: EdgeSelectionRule;
        readonly radius: number | { readonly start: number; readonly end: number };
      }
    | {
        readonly kind: 'chainedFillet';
        readonly stage1Selection: EdgeSelectionRule;
        readonly stage1Radius: number;
        readonly stage2Selection: EdgeSelectionRule;
        readonly stage2Radius: number;
      }
    | {
        readonly kind: 'chamferSymmetric';
        readonly selection: EdgeSelectionRule;
        readonly distance: number;
      }
    | {
        readonly kind: 'chamferTwoDistance';
        readonly selection: EdgeSelectionRule;
        readonly distance1: number;
        readonly distance2: number;
        readonly useReferenceFace: boolean;
      }
    | {
        readonly kind: 'chamferDistanceAngle';
        readonly selection: EdgeSelectionRule;
        readonly distance: number;
        readonly angleRad: number;
        readonly useReferenceFace: boolean;
      };
}

/**
 * Generate the deterministic 40-case fillet & chamfer torture corpus (`F-03`):
 * 36 diverse feasible cases across constant/variable/multi-corner/chained fillets and
 * symmetric/two-distance/distance-angle chamfers + 4 intentionally impossible oversized cases.
 */
export function generateFilletChamferTortureCorpus(): readonly GeneratedFilletChamferCase[] {
  const cases: GeneratedFilletChamferCase[] = [
    // --- Constant-radius fillets across horology / machining / leather (8 cases) ---
    {
      id: 'f03-01',
      label: 'horology micro single-edge fillet (r=0.05 mm)',
      category: 'filletConstant',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.0, 1.5, 1.0],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'singleTopEdge', radius: 0.05 },
    },
    {
      id: 'f03-02',
      label: 'horology deep fillet approaching 40% height (r=0.38 mm)',
      category: 'filletConstant',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.4, 2.0, 1.0],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'singleTopEdge', radius: 0.38 },
    },
    {
      id: 'f03-03',
      label: 'machining box two parallel top edges (r=2.0 mm)',
      category: 'filletConstant',
      profileId: 'machining',
      baseKind: 'box',
      dims: [24, 18, 12],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'twoParallelTopEdges', radius: 2.0 },
    },
    {
      id: 'f03-04',
      label: 'leather large-scale top loop fillet (r=6.0 mm)',
      category: 'filletConstant',
      profileId: 'leather',
      baseKind: 'box',
      dims: [160, 120, 40],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'allTopEdges', radius: 6.0 },
    },
    {
      id: 'f03-05',
      label: 'machining cylinder top rim fillet (r=1.5 mm)',
      category: 'filletConstant',
      profileId: 'machining',
      baseKind: 'cylinder',
      dims: [10, 10, 16],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'cylinderTopRim', radius: 1.5 },
    },
    {
      id: 'f03-06',
      label: 'horology cylinder top rim fillet (r=0.12 mm)',
      category: 'filletConstant',
      profileId: 'horology',
      baseKind: 'cylinder',
      dims: [0.8, 0.8, 1.4],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'cylinderTopRim', radius: 0.12 },
    },
    {
      id: 'f03-07',
      label: 'machining L-bracket concave inner corner fillet (r=2.5 mm)',
      category: 'filletConstant',
      profileId: 'machining',
      baseKind: 'lBracket',
      dims: [24, 20, 12],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'concaveInnerEdge', radius: 2.5 },
    },
    {
      id: 'f03-08',
      label: 'machining bored block hole top rim fillet (r=0.8 mm)',
      category: 'filletConstant',
      profileId: 'machining',
      baseKind: 'boredBlock',
      dims: [24, 24, 12],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'boreTopRim', radius: 0.8 },
    },

    // --- Variable-radius fillets (4 cases) ---
    {
      id: 'f03-09',
      label: 'machining linear variable-radius fillet (0.6 -> 2.4 mm)',
      category: 'filletVariable',
      profileId: 'machining',
      baseKind: 'box',
      dims: [24, 16, 12],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'singleTopEdge', radius: { start: 0.6, end: 2.4 } },
    },
    {
      id: 'f03-10',
      label: 'horology variable-radius fillet (0.04 -> 0.18 mm)',
      category: 'filletVariable',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.2, 1.6, 1.2],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'singleTopEdge', radius: { start: 0.04, end: 0.18 } },
    },
    {
      id: 'f03-11',
      label: 'leather variable-radius fillet (2.0 -> 9.0 mm)',
      category: 'filletVariable',
      profileId: 'leather',
      baseKind: 'box',
      dims: [140, 100, 45],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'singleTopEdge', radius: { start: 2.0, end: 9.0 } },
    },
    {
      id: 'f03-12',
      label: 'machining L-bracket variable concave fillet (0.8 -> 2.6 mm)',
      category: 'filletVariable',
      profileId: 'machining',
      baseKind: 'lBracket',
      dims: [24, 20, 14],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'concaveInnerEdge', radius: { start: 0.8, end: 2.6 } },
    },

    // --- Multi-edge 3-edge corner & full-box fillets (6 cases) ---
    {
      id: 'f03-13',
      label: 'machining 3-edge corner blend (r=2.0 mm)',
      category: 'filletMultiCorner',
      profileId: 'machining',
      baseKind: 'box',
      dims: [20, 18, 14],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'threeEdgeCorner', radius: 2.0 },
    },
    {
      id: 'f03-14',
      label: 'horology 3-edge corner blend (r=0.15 mm)',
      category: 'filletMultiCorner',
      profileId: 'horology',
      baseKind: 'box',
      dims: [1.8, 1.6, 1.2],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'threeEdgeCorner', radius: 0.15 },
    },
    {
      id: 'f03-15',
      label: 'leather 3-edge corner blend (r=8.0 mm)',
      category: 'filletMultiCorner',
      profileId: 'leather',
      baseKind: 'box',
      dims: [120, 100, 60],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'threeEdgeCorner', radius: 8.0 },
    },
    {
      id: 'f03-16',
      label: 'machining all 4 vertical edges fillet (r=3.0 mm)',
      category: 'filletMultiCorner',
      profileId: 'machining',
      baseKind: 'box',
      dims: [22, 18, 12],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'allVerticalEdges', radius: 3.0 },
    },
    {
      id: 'f03-17',
      label: 'machining all 12 box edges full fillet (r=1.8 mm)',
      category: 'filletMultiCorner',
      profileId: 'machining',
      baseKind: 'box',
      dims: [20, 16, 12],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'allBoxEdges', radius: 1.8 },
    },
    {
      id: 'f03-18',
      label: 'horology all 12 box edges full fillet (r=0.12 mm)',
      category: 'filletMultiCorner',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.0, 1.6, 1.2],
      expectSuccess: true,
      op: { kind: 'fillet', selection: 'allBoxEdges', radius: 0.12 },
    },

    // --- Chained 2-stage fillets (4 cases) ---
    {
      id: 'f03-19',
      label: 'machining chained fillet: vertical r=3.0 then top loop r=1.0',
      category: 'filletChained',
      profileId: 'machining',
      baseKind: 'box',
      dims: [24, 20, 14],
      expectSuccess: true,
      op: {
        kind: 'chainedFillet',
        stage1Selection: 'allVerticalEdges',
        stage1Radius: 3.0,
        stage2Selection: 'allTopEdges',
        stage2Radius: 1.0,
      },
    },
    {
      id: 'f03-20',
      label: 'horology chained fillet: vertical r=0.25 then top loop r=0.08',
      category: 'filletChained',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.4, 2.0, 1.4],
      expectSuccess: true,
      op: {
        kind: 'chainedFillet',
        stage1Selection: 'allVerticalEdges',
        stage1Radius: 0.25,
        stage2Selection: 'allTopEdges',
        stage2Radius: 0.08,
      },
    },
    {
      id: 'f03-21',
      label: 'leather chained fillet: vertical r=12.0 then top loop r=4.0',
      category: 'filletChained',
      profileId: 'leather',
      baseKind: 'box',
      dims: [140, 110, 50],
      expectSuccess: true,
      op: {
        kind: 'chainedFillet',
        stage1Selection: 'allVerticalEdges',
        stage1Radius: 12.0,
        stage2Selection: 'allTopEdges',
        stage2Radius: 4.0,
      },
    },
    {
      id: 'f03-22',
      label: 'machining chained fillet: L-bracket concave r=2.5 then top edges r=0.8',
      category: 'filletChained',
      profileId: 'machining',
      baseKind: 'lBracket',
      dims: [26, 22, 14],
      expectSuccess: true,
      op: {
        kind: 'chainedFillet',
        stage1Selection: 'concaveInnerEdge',
        stage1Radius: 2.5,
        stage2Selection: 'allTopEdges',
        stage2Radius: 0.8,
      },
    },

    // --- Chamfer symmetric (5 cases) ---
    {
      id: 'f03-23',
      label: 'horology symmetric single-edge chamfer (d=0.08 mm)',
      category: 'chamferSymmetric',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.0, 1.6, 1.0],
      expectSuccess: true,
      op: { kind: 'chamferSymmetric', selection: 'singleTopEdge', distance: 0.08 },
    },
    {
      id: 'f03-24',
      label: 'machining symmetric 3-edge corner chamfer (d=2.2 mm)',
      category: 'chamferSymmetric',
      profileId: 'machining',
      baseKind: 'box',
      dims: [22, 18, 14],
      expectSuccess: true,
      op: { kind: 'chamferSymmetric', selection: 'threeEdgeCorner', distance: 2.2 },
    },
    {
      id: 'f03-25',
      label: 'machining symmetric all-top-edges chamfer (d=1.5 mm)',
      category: 'chamferSymmetric',
      profileId: 'machining',
      baseKind: 'box',
      dims: [24, 18, 12],
      expectSuccess: true,
      op: { kind: 'chamferSymmetric', selection: 'allTopEdges', distance: 1.5 },
    },
    {
      id: 'f03-26',
      label: 'machining symmetric cylinder rim chamfer (d=1.2 mm)',
      category: 'chamferSymmetric',
      profileId: 'machining',
      baseKind: 'cylinder',
      dims: [10, 10, 16],
      expectSuccess: true,
      op: { kind: 'chamferSymmetric', selection: 'cylinderTopRim', distance: 1.2 },
    },
    {
      id: 'f03-27',
      label: 'leather symmetric all-12-edges chamfer (d=4.5 mm)',
      category: 'chamferSymmetric',
      profileId: 'leather',
      baseKind: 'box',
      dims: [130, 100, 50],
      expectSuccess: true,
      op: { kind: 'chamferSymmetric', selection: 'allBoxEdges', distance: 4.5 },
    },

    // --- Chamfer two-distance (4 cases) ---
    {
      id: 'f03-28',
      label: 'machining two-distance chamfer with explicit ref face (1.2 x 2.8 mm)',
      category: 'chamferTwoDistance',
      profileId: 'machining',
      baseKind: 'box',
      dims: [22, 18, 12],
      expectSuccess: true,
      op: {
        kind: 'chamferTwoDistance',
        selection: 'singleTopEdge',
        distance1: 1.2,
        distance2: 2.8,
        useReferenceFace: true,
      },
    },
    {
      id: 'f03-29',
      label: 'machining two-distance chamfer without explicit ref face (1.5 x 3.0 mm)',
      category: 'chamferTwoDistance',
      profileId: 'machining',
      baseKind: 'box',
      dims: [24, 18, 14],
      expectSuccess: true,
      op: {
        kind: 'chamferTwoDistance',
        selection: 'twoParallelTopEdges',
        distance1: 1.5,
        distance2: 3.0,
        useReferenceFace: false,
      },
    },
    {
      id: 'f03-30',
      label: 'horology two-distance chamfer (0.06 x 0.16 mm)',
      category: 'chamferTwoDistance',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.0, 1.6, 1.2],
      expectSuccess: true,
      op: {
        kind: 'chamferTwoDistance',
        selection: 'singleTopEdge',
        distance1: 0.06,
        distance2: 0.16,
        useReferenceFace: true,
      },
    },
    {
      id: 'f03-31',
      label: 'leather two-distance chamfer (3.0 x 8.0 mm)',
      category: 'chamferTwoDistance',
      profileId: 'leather',
      baseKind: 'box',
      dims: [140, 110, 45],
      expectSuccess: true,
      op: {
        kind: 'chamferTwoDistance',
        selection: 'singleTopEdge',
        distance1: 3.0,
        distance2: 8.0,
        useReferenceFace: true,
      },
    },

    // --- Chamfer distance-angle (5 cases) ---
    {
      id: 'f03-32',
      label: 'machining distance-angle 30 deg with explicit ref face',
      category: 'chamferDistanceAngle',
      profileId: 'machining',
      baseKind: 'box',
      dims: [24, 18, 14],
      expectSuccess: true,
      op: {
        kind: 'chamferDistanceAngle',
        selection: 'singleTopEdge',
        distance: 2.0,
        angleRad: Math.PI / 6,
        useReferenceFace: true,
      },
    },
    {
      id: 'f03-33',
      label: 'machining distance-angle 45 deg multi-edge',
      category: 'chamferDistanceAngle',
      profileId: 'machining',
      baseKind: 'box',
      dims: [24, 18, 14],
      expectSuccess: true,
      op: {
        kind: 'chamferDistanceAngle',
        selection: 'twoParallelTopEdges',
        distance: 1.8,
        angleRad: Math.PI / 4,
        useReferenceFace: true,
      },
    },
    {
      id: 'f03-34',
      label: 'machining distance-angle 60 deg without ref face',
      category: 'chamferDistanceAngle',
      profileId: 'machining',
      baseKind: 'box',
      dims: [24, 18, 14],
      expectSuccess: true,
      op: {
        kind: 'chamferDistanceAngle',
        selection: 'singleTopEdge',
        distance: 1.5,
        angleRad: Math.PI / 3,
        useReferenceFace: false,
      },
    },
    {
      id: 'f03-35',
      label: 'horology distance-angle 35 deg chamfer',
      category: 'chamferDistanceAngle',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.2, 1.8, 1.2],
      expectSuccess: true,
      op: {
        kind: 'chamferDistanceAngle',
        selection: 'singleTopEdge',
        distance: 0.12,
        angleRad: (35 * Math.PI) / 180,
        useReferenceFace: true,
      },
    },
    {
      id: 'f03-36',
      label: 'machining bored block hole rim 45 deg countersink chamfer',
      category: 'chamferDistanceAngle',
      profileId: 'machining',
      baseKind: 'boredBlock',
      dims: [24, 24, 12],
      expectSuccess: true,
      op: {
        kind: 'chamferDistanceAngle',
        selection: 'boreTopRim',
        distance: 0.9,
        angleRad: Math.PI / 4,
        useReferenceFace: true,
      },
    },

    // --- Intentionally impossible oversized cases (4 cases -> must throw structured TopologyOperationError) ---
    {
      id: 'f03-37',
      label: 'impossible oversized single-edge fillet (r=18 mm on 10x10x10 box)',
      category: 'impossibleOversized',
      profileId: 'machining',
      baseKind: 'box',
      dims: [10, 10, 10],
      expectSuccess: false,
      op: { kind: 'fillet', selection: 'singleTopEdge', radius: 18 },
    },
    {
      id: 'f03-38',
      label: 'impossible colliding all-box-edges fillet (r=7 mm on 10x10x10 box)',
      category: 'impossibleOversized',
      profileId: 'machining',
      baseKind: 'box',
      dims: [10, 10, 10],
      expectSuccess: false,
      op: { kind: 'fillet', selection: 'allBoxEdges', radius: 7 },
    },
    {
      id: 'f03-39',
      label: 'impossible oversized symmetric chamfer (d=14 mm on 10x10x10 box)',
      category: 'impossibleOversized',
      profileId: 'machining',
      baseKind: 'box',
      dims: [10, 10, 10],
      expectSuccess: false,
      op: { kind: 'chamferSymmetric', selection: 'allTopEdges', distance: 14 },
    },
    {
      id: 'f03-40',
      label: 'impossible oversized two-distance chamfer (d1=15, d2=15 on 10x10x10 box)',
      category: 'impossibleOversized',
      profileId: 'machining',
      baseKind: 'box',
      dims: [10, 10, 10],
      expectSuccess: false,
      op: {
        kind: 'chamferTwoDistance',
        selection: 'singleTopEdge',
        distance1: 15,
        distance2: 15,
        useReferenceFace: true,
      },
    },
  ];

  return cases;
}

// =============================================================================
// 4. Shell / Offset Torture Corpus Generator (F-05 + HARDEN-3)
// =============================================================================

export type ShellBaseKind = 'box' | 'cylinder' | 'filletedBox' | 'filletedLBracket';

export type ShellRemoveFacesRule =
  | 'topFace'
  | 'topAndBottom'
  | 'topAndFront'
  | 'threeCornerFaces'
  | 'noneClosedHollow';

export interface GeneratedShellCase {
  readonly id: string;
  readonly label: string;
  readonly profileId: PrecisionProfileId;
  readonly baseKind: ShellBaseKind;
  readonly dims: readonly [number, number, number];
  /** Pre-shell concave/vertical fillet radius when baseKind is filletedBox or filletedLBracket. */
  readonly preFilletRadiusMm?: number | undefined;
  readonly removeRule: ShellRemoveFacesRule;
  readonly thicknessMm: number;
  readonly direction: ShellDirection;
  readonly joinType: ShellJoinType;
  readonly expectSuccess: boolean;
}

/**
 * Generate the deterministic 30-case shell/offset torture corpus (`F-05`):
 * 25 feasible cases (inward/outward, multi-face removal, closed hollow cavities, and
 * filleted solids shelled approaching minimum concave fillet radius) + 5 intentionally
 * collapsing/infeasible cases verifying structured TopologyOperationError with 0 silent no-ops.
 */
export function generateShellTortureCorpus(): readonly GeneratedShellCase[] {
  return [
    // --- Basic inward/outward single-face removal across all 3 profiles (6 cases) ---
    {
      id: 'f05-01',
      label: 'horology inward box shell (t=0.15 mm, arc)',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.4, 2.0, 1.5],
      removeRule: 'topFace',
      thicknessMm: 0.15,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-02',
      label: 'horology outward box shell (t=0.12 mm, intersection)',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.2, 1.8, 1.4],
      removeRule: 'topFace',
      thicknessMm: 0.12,
      direction: 'outward',
      joinType: 'intersection',
      expectSuccess: true,
    },
    {
      id: 'f05-03',
      label: 'machining inward box shell (t=1.5 mm, arc)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [24, 20, 14],
      removeRule: 'topFace',
      thicknessMm: 1.5,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-04',
      label: 'machining outward box shell (t=2.0 mm, arc)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [20, 16, 12],
      removeRule: 'topFace',
      thicknessMm: 2.0,
      direction: 'outward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-05',
      label: 'leather inward box shell (t=4.0 mm, intersection)',
      profileId: 'leather',
      baseKind: 'box',
      dims: [140, 100, 50],
      removeRule: 'topFace',
      thicknessMm: 4.0,
      direction: 'inward',
      joinType: 'intersection',
      expectSuccess: true,
    },
    {
      id: 'f05-06',
      label: 'leather outward box shell (t=5.0 mm, arc)',
      profileId: 'leather',
      baseKind: 'box',
      dims: [120, 90, 45],
      removeRule: 'topFace',
      thicknessMm: 5.0,
      direction: 'outward',
      joinType: 'arc',
      expectSuccess: true,
    },

    // --- Cylinder inward/outward open cups & tubes (4 cases) ---
    {
      id: 'f05-07',
      label: 'machining inward cylinder cup (t=1.5 mm)',
      profileId: 'machining',
      baseKind: 'cylinder',
      dims: [10, 10, 18],
      removeRule: 'topFace',
      thicknessMm: 1.5,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-08',
      label: 'machining outward cylinder cup (t=1.8 mm)',
      profileId: 'machining',
      baseKind: 'cylinder',
      dims: [10, 10, 16],
      removeRule: 'topFace',
      thicknessMm: 1.8,
      direction: 'outward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-09',
      label: 'machining open cylinder sleeve (top+bottom removed, t=2.0 mm)',
      profileId: 'machining',
      baseKind: 'cylinder',
      dims: [12, 12, 20],
      removeRule: 'topAndBottom',
      thicknessMm: 2.0,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-10',
      label: 'horology inward cylinder cup (t=0.10 mm)',
      profileId: 'horology',
      baseKind: 'cylinder',
      dims: [1.0, 1.0, 1.8],
      removeRule: 'topFace',
      thicknessMm: 0.1,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },

    // --- Multi-face removal (5 cases) ---
    {
      id: 'f05-11',
      label: 'machining square tube (top+bottom removed, inward t=1.5 mm)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [22, 18, 16],
      removeRule: 'topAndBottom',
      thicknessMm: 1.5,
      direction: 'inward',
      joinType: 'intersection',
      expectSuccess: true,
    },
    {
      id: 'f05-12',
      label: 'machining L-channel (top+front removed, inward t=1.8 mm)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [24, 20, 14],
      removeRule: 'topAndFront',
      thicknessMm: 1.8,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-13',
      label: 'machining open 3-face corner (top+front+right removed, inward t=1.5 mm)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [22, 20, 16],
      removeRule: 'threeCornerFaces',
      thicknessMm: 1.5,
      direction: 'inward',
      joinType: 'intersection',
      expectSuccess: true,
    },
    {
      id: 'f05-14',
      label: 'machining L-channel outward (top+front removed, t=2.0 mm)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [22, 18, 14],
      removeRule: 'topAndFront',
      thicknessMm: 2.0,
      direction: 'outward',
      joinType: 'intersection',
      expectSuccess: true,
    },
    {
      id: 'f05-15',
      label: 'leather square tube outward (top+bottom removed, t=4.5 mm)',
      profileId: 'leather',
      baseKind: 'box',
      dims: [120, 100, 60],
      removeRule: 'topAndBottom',
      thicknessMm: 4.5,
      direction: 'outward',
      joinType: 'arc',
      expectSuccess: true,
    },

    // --- Closed-hollow cavities (4 cases) ---
    {
      id: 'f05-16',
      label: 'machining closed-hollow box inward (t=2.0 mm)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [20, 18, 14],
      removeRule: 'noneClosedHollow',
      thicknessMm: 2.0,
      direction: 'inward',
      joinType: 'intersection',
      expectSuccess: true,
    },
    {
      id: 'f05-17',
      label: 'machining closed-hollow box outward (t=2.0 mm)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [20, 18, 14],
      removeRule: 'noneClosedHollow',
      thicknessMm: 2.0,
      direction: 'outward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-18',
      label: 'machining closed-hollow cylinder inward (t=1.8 mm)',
      profileId: 'machining',
      baseKind: 'cylinder',
      dims: [10, 10, 16],
      removeRule: 'noneClosedHollow',
      thicknessMm: 1.8,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-19',
      label: 'horology closed-hollow box inward (t=0.20 mm)',
      profileId: 'horology',
      baseKind: 'box',
      dims: [2.4, 2.0, 1.6],
      removeRule: 'noneClosedHollow',
      thicknessMm: 0.2,
      direction: 'inward',
      joinType: 'intersection',
      expectSuccess: true,
    },

    // --- Filleted solids shelled approaching minimum concave fillet radius (6 cases) ---
    {
      id: 'f05-20',
      label: 'machining filleted box (R=3.0) inward t=1.50 mm (50% R)',
      profileId: 'machining',
      baseKind: 'filletedBox',
      dims: [26, 22, 16],
      preFilletRadiusMm: 3.0,
      removeRule: 'topFace',
      thicknessMm: 1.5,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-21',
      label: 'machining filleted box (R=3.0) inward t=2.40 mm (80% R)',
      profileId: 'machining',
      baseKind: 'filletedBox',
      dims: [26, 22, 16],
      preFilletRadiusMm: 3.0,
      removeRule: 'topFace',
      thicknessMm: 2.4,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-22',
      label: 'machining filleted box (R=3.0) inward t=2.85 mm (95% R, near minimum concave radius)',
      profileId: 'machining',
      baseKind: 'filletedBox',
      dims: [26, 22, 16],
      preFilletRadiusMm: 3.0,
      removeRule: 'topFace',
      thicknessMm: 2.85,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-23',
      label: 'horology filleted box (R=0.30) inward t=0.27 mm (90% R)',
      profileId: 'horology',
      baseKind: 'filletedBox',
      dims: [2.6, 2.2, 1.6],
      preFilletRadiusMm: 0.3,
      removeRule: 'topFace',
      thicknessMm: 0.27,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-24',
      label: 'machining filleted L-bracket (concave R=3.0) outward t=2.40 mm (80% R)',
      profileId: 'machining',
      baseKind: 'filletedLBracket',
      dims: [28, 24, 16],
      preFilletRadiusMm: 3.0,
      removeRule: 'topFace',
      thicknessMm: 2.4,
      direction: 'outward',
      joinType: 'arc',
      expectSuccess: true,
    },
    {
      id: 'f05-25',
      label: 'machining filleted L-bracket (concave R=3.0) outward t=2.75 mm (92% R)',
      profileId: 'machining',
      baseKind: 'filletedLBracket',
      dims: [28, 24, 16],
      preFilletRadiusMm: 3.0,
      removeRule: 'topFace',
      thicknessMm: 2.75,
      direction: 'outward',
      joinType: 'arc',
      expectSuccess: true,
    },

    // --- Intentionally collapsing / infeasible thicknesses (5 cases -> structured TopologyOperationError, 0 silent no-ops) ---
    {
      id: 'f05-26',
      label: 'infeasible inward box shell exceeding half width (t=6.0 mm on 10x10x10)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [10, 10, 10],
      removeRule: 'topFace',
      thicknessMm: 6.0,
      direction: 'inward',
      joinType: 'intersection',
      expectSuccess: false,
    },
    {
      id: 'f05-27',
      label: 'infeasible inward box shell exactly half width (t=5.0 mm on 10x10x10)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [10, 10, 10],
      removeRule: 'topFace',
      thicknessMm: 5.0,
      direction: 'inward',
      joinType: 'intersection',
      expectSuccess: false,
    },
    {
      id: 'f05-28',
      label: 'infeasible closed-hollow inward collapse (t=6.5 mm on 10x10x10)',
      profileId: 'machining',
      baseKind: 'box',
      dims: [10, 10, 10],
      removeRule: 'noneClosedHollow',
      thicknessMm: 6.5,
      direction: 'inward',
      joinType: 'intersection',
      expectSuccess: false,
    },
    {
      id: 'f05-29',
      label: 'infeasible inward cylinder shell exceeding radius (t=6.0 mm on R=5 cylinder)',
      profileId: 'machining',
      baseKind: 'cylinder',
      dims: [5, 5, 16],
      removeRule: 'topFace',
      thicknessMm: 6.0,
      direction: 'inward',
      joinType: 'arc',
      expectSuccess: false,
    },
    {
      id: 'f05-30',
      label: 'infeasible horology inward collapse (t=0.80 mm on 1.0x1.0x1.0 cube)',
      profileId: 'horology',
      baseKind: 'box',
      dims: [1.0, 1.0, 1.0],
      removeRule: 'topFace',
      thicknessMm: 0.8,
      direction: 'inward',
      joinType: 'intersection',
      expectSuccess: false,
    },
  ];
}

// Re-export spec types for convenience in HARDEN-3 property-based suites
export type { ChamferEdgeSpec, FilletEdgeSpec, Vec3 };
