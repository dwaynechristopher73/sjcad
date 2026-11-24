import fc from 'fast-check';
import {
  createRectangleSketchPrimitives,
  extractSketchProfiles,
  resolveOriginPlaneFrame,
  type BRepKernel,
  type PrecisionProfile,
  type PrecisionProfileId,
  type ShapeId,
  type SketchConstraint,
  type SketchEntity,
  type SketchPointEntity,
  type Vec3,
} from '../../src/index.js';
import {
  ALL_PRECISION_PROFILES,
  analyticPrimitiveVolume,
  createSeededRng,
  generatePerturbedConcentricRingsCase,
  generatePerturbedLBracketCase,
  generatePerturbedMidpointPerpEqualChainCase,
  generatePerturbedRectangleCase,
  generatePerturbedRightTriangleCase,
  generatePerturbedTangentArcCase,
  profileScaleFor,
  requireSketchPoint,
  type GeneratedSketchCase,
  type PrimitiveSpec,
  type SketchRobustnessArchetype,
} from '../helpers/robustness-generators.js';

export {
  ALL_PRECISION_PROFILES,
  analyticPrimitiveVolume,
  createSeededRng,
  profileScaleFor,
  requireSketchPoint,
  type GeneratedSketchCase,
  type PrimitiveSpec,
  type SketchRobustnessArchetype,
};

// =============================================================================
// 1. Fresh-Seed Execution Parameters (ADR 013 §4 / Q-03)
// =============================================================================

/**
 * Build fast-check parameters that ALWAYS run with a fresh random seed unless
 * `SJCAD_FC_SEED` is explicitly provided for local deterministic replay.
 * On failure, fast-check automatically prints `{ seed, path, counterexample }`.
 */
export function freshSeedParams<T>(
  base: fc.Parameters<T> = {},
): fc.Parameters<T> {
  const params: fc.Parameters<T> = { ...base };
  const rawSeed = process.env['SJCAD_FC_SEED'];
  if (rawSeed !== undefined && rawSeed.trim().length > 0) {
    const parsed = Number(rawSeed.trim());
    if (!Number.isInteger(parsed)) {
      throw new RangeError(
        `SJCAD_FC_SEED must be an integer when set, received "${rawSeed}"`,
      );
    }
    params.seed = parsed;
  }
  const rawPath = process.env['SJCAD_FC_PATH'];
  if (rawPath !== undefined && rawPath.trim().length > 0) {
    params.path = rawPath.trim();
  }
  return params;
}

export const precisionProfileArb: fc.Arbitrary<PrecisionProfileId> = fc.constantFrom(
  ...ALL_PRECISION_PROFILES,
);

export const ALL_SKETCH_ARCHETYPES: readonly SketchRobustnessArchetype[] = [
  'rectangle',
  'lBracket',
  'tangentArc',
  'concentricRings',
  'midpointPerpEqualChain',
  'rightTriangle',
];

export const sketchArchetypeArb: fc.Arbitrary<SketchRobustnessArchetype> = fc.constantFrom(
  ...ALL_SKETCH_ARCHETYPES,
);

// =============================================================================
// 2. Sketch Solver Arbitraries & Geometric Transform Helpers
// =============================================================================

/** Reuse INFRA-BENCH-2's 6 perturbed sketch archetypes directly from robustness-generators.ts. */
export function buildPerturbedSketchCase(
  archetype: SketchRobustnessArchetype,
  profileId: PrecisionProfileId,
  rngSeed: number,
): GeneratedSketchCase {
  const rng = createSeededRng(rngSeed);
  const id = `prop-${archetype}-${profileId}-${String(rngSeed >>> 0)}`;
  switch (archetype) {
    case 'rectangle':
      return generatePerturbedRectangleCase(id, profileId, rng);
    case 'lBracket':
      return generatePerturbedLBracketCase(id, profileId, rng);
    case 'tangentArc':
      return generatePerturbedTangentArcCase(id, profileId, rng);
    case 'concentricRings':
      return generatePerturbedConcentricRingsCase(id, profileId, rng);
    case 'midpointPerpEqualChain':
      return generatePerturbedMidpointPerpEqualChainCase(id, profileId, rng);
    case 'rightTriangle':
      return generatePerturbedRightTriangleCase(id, profileId, rng);
  }
}

export interface SketchCaseSpec {
  readonly archetype: SketchRobustnessArchetype;
  readonly profileId: PrecisionProfileId;
  readonly rngSeed: number;
}

export const sketchCaseSpecArb: fc.Arbitrary<SketchCaseSpec> = fc.record({
  archetype: sketchArchetypeArb,
  profileId: precisionProfileArb,
  rngSeed: fc.integer({ min: 1, max: 0x7fff_ffff }),
});

export type Se2InvariantArchetype =
  | 'orientedRectangle'
  | 'orientedRightTriangle'
  | 'orientedTangentArc'
  | 'orientedConcentricRings'
  | 'orientedMidpointPerpEqualChain';

export const se2ArchetypeArb: fc.Arbitrary<Se2InvariantArchetype> = fc.constantFrom(
  'orientedRectangle',
  'orientedRightTriangle',
  'orientedTangentArc',
  'orientedConcentricRings',
  'orientedMidpointPerpEqualChain',
);

export interface Se2SketchCaseSpec {
  readonly archetype: Se2InvariantArchetype;
  readonly profileId: PrecisionProfileId;
  readonly rngSeed: number;
}

export const se2SketchCaseSpecArb: fc.Arbitrary<Se2SketchCaseSpec> = fc.record({
  archetype: se2ArchetypeArb,
  profileId: precisionProfileArb,
  rngSeed: fc.integer({ min: 1, max: 0x7fff_ffff }),
});

/**
 * Wrap INFRA-BENCH-2's perturbed sketch archetypes into strictly SE(2)-invariant
 * constraint systems (zero world-axis horizontal/vertical constraints; rigid orientation
 * anchored via a fixed construction reference segment `lRef`).
 */
export function buildSe2InvariantSketchCase(
  archetype: Se2InvariantArchetype,
  profileId: PrecisionProfileId,
  rngSeed: number,
): GeneratedSketchCase {
  const rng = createSeededRng(rngSeed);
  const id = `prop-se2-${archetype}-${profileId}-${String(rngSeed >>> 0)}`;

  if (archetype === 'orientedRectangle') {
    const base = generatePerturbedRectangleCase(id, profileId, rng);
    const fixC = base.constraints.find((c) => c.kind === 'fix');
    const wC = base.constraints.find((c) => c.kind === 'horizontalDistance');
    const hC = base.constraints.find((c) => c.kind === 'verticalDistance');
    if (
      fixC === undefined ||
      fixC.kind !== 'fix' ||
      wC === undefined ||
      wC.kind !== 'horizontalDistance' ||
      hC === undefined ||
      hC.kind !== 'verticalDistance'
    ) {
      throw new Error('Unexpected rectangle constraint layout from robustness-generators');
    }
    const ox = fixC.x;
    const oy = fixC.y;
    const entities: SketchEntity[] = [
      ...base.entities,
      { id: 'pRef', kind: 'point', x: ox + base.scale, y: oy, construction: true },
      { id: 'lRef', kind: 'line', startPointId: 'p0', endPointId: 'pRef', construction: true },
    ];
    const constraints: SketchConstraint[] = [
      { id: 'c-fix0', kind: 'fix', pointId: 'p0', x: ox, y: oy, driving: true },
      { id: 'c-fixRef', kind: 'fix', pointId: 'pRef', x: ox + base.scale, y: oy, driving: true },
      { id: 'c-onRef', kind: 'pointOnLine', pointId: 'p1', lineId: 'lRef', driving: true },
      {
        id: 'c-w',
        kind: 'distance',
        pointAId: 'p0',
        targetKind: 'point',
        targetId: 'p1',
        value: wC.value,
        driving: true,
      },
      { id: 'c-perp1', kind: 'perpendicular', lineAId: 'l0', lineBId: 'l1', driving: true },
      { id: 'c-par2', kind: 'parallel', lineAId: 'l0', lineBId: 'l2', driving: true },
      { id: 'c-perp3', kind: 'perpendicular', lineAId: 'l2', lineBId: 'l3', driving: true },
      {
        id: 'c-h',
        kind: 'distance',
        pointAId: 'p0',
        targetKind: 'point',
        targetId: 'p3',
        value: hC.value,
        driving: true,
      },
    ];
    return { ...base, entities, constraints };
  }

  if (archetype === 'orientedRightTriangle') {
    const base = generatePerturbedRightTriangleCase(id, profileId, rng);
    const legAC = base.constraints.find((c) => c.kind === 'horizontalDistance');
    const hypC = base.constraints.find((c) => c.kind === 'distance');
    const legBC = base.constraints.find((c) => c.kind === 'verticalDistance');
    if (legAC === undefined || legAC.kind !== 'horizontalDistance') {
      throw new Error('Unexpected rightTriangle constraint layout from robustness-generators');
    }
    const entities: SketchEntity[] = [
      ...base.entities,
      { id: 'pRef', kind: 'point', x: base.scale, y: 0, construction: true },
      { id: 'lRef', kind: 'line', startPointId: 'p0', endPointId: 'pRef', construction: true },
    ];
    const secondDim: SketchConstraint =
      hypC !== undefined && hypC.kind === 'distance'
        ? hypC
        : {
            id: 'c-legB',
            kind: 'distance',
            pointAId: 'p0',
            targetKind: 'point',
            targetId: 'p2',
            value: legBC !== undefined && legBC.kind === 'verticalDistance' ? legBC.value : base.scale,
            driving: true,
          };
    const constraints: SketchConstraint[] = [
      { id: 'c-fix0', kind: 'fix', pointId: 'p0', x: 0, y: 0, driving: true },
      { id: 'c-fixRef', kind: 'fix', pointId: 'pRef', x: base.scale, y: 0, driving: true },
      { id: 'c-onRef', kind: 'pointOnLine', pointId: 'p1', lineId: 'lRef', driving: true },
      { id: 'c-perp', kind: 'perpendicular', lineAId: 'lA', lineBId: 'lB', driving: true },
      {
        id: 'c-legA',
        kind: 'distance',
        pointAId: 'p0',
        targetKind: 'point',
        targetId: 'p1',
        value: legAC.value,
        driving: true,
      },
      secondDim,
    ];
    return { ...base, entities, constraints };
  }

  if (archetype === 'orientedTangentArc') {
    const base = generatePerturbedTangentArcCase(id, profileId, rng);
    const entities: SketchEntity[] = [
      ...base.entities,
      { id: 'lAcP2', kind: 'line', startPointId: 'ac', endPointId: 'p2', construction: true },
      { id: 'lAcC2', kind: 'line', startPointId: 'ac', endPointId: 'c2', construction: true },
    ];
    const constraints: SketchConstraint[] = base.constraints.map((c): SketchConstraint => {
      if (c.id === 'c-p2v') {
        return { id: 'c-p2perp', kind: 'perpendicular', lineAId: 'lRef', lineBId: 'lAcP2', driving: true };
      }
      if (c.id === 'c-c2h') {
        return { id: 'c-c2par', kind: 'parallel', lineAId: 'lRef', lineBId: 'lAcC2', driving: true };
      }
      return c;
    });
    return { ...base, entities, constraints };
  }

  if (archetype === 'orientedConcentricRings') {
    const base = generatePerturbedConcentricRingsCase(id, profileId, rng);
    const fixC = base.constraints.find((c) => c.kind === 'fix');
    if (fixC === undefined || fixC.kind !== 'fix') {
      throw new Error('Unexpected concentricRings constraint layout from robustness-generators');
    }
    const entities: SketchEntity[] = [
      ...base.entities,
      { id: 'pRef', kind: 'point', x: fixC.x + base.scale, y: fixC.y, construction: true },
      { id: 'lRef', kind: 'line', startPointId: 'c0', endPointId: 'pRef', construction: true },
    ];
    const constraints: SketchConstraint[] = [
      { id: 'c-fixRef', kind: 'fix', pointId: 'pRef', x: fixC.x + base.scale, y: fixC.y, driving: true },
      ...base.constraints.map((c): SketchConstraint =>
        c.id === 'c-satH'
          ? { id: 'c-satOnRef', kind: 'pointOnLine', pointId: 'pSat', lineId: 'lRef', driving: true }
          : c,
      ),
    ];
    return { ...base, entities, constraints };
  }

  // orientedMidpointPerpEqualChain
  const base = generatePerturbedMidpointPerpEqualChainCase(id, profileId, rng);
  const baseWC = base.constraints.find((c) => c.kind === 'horizontalDistance');
  if (baseWC === undefined || baseWC.kind !== 'horizontalDistance') {
    throw new Error('Unexpected midpointPerpEqualChain constraint layout from robustness-generators');
  }
  const entities: SketchEntity[] = [
    ...base.entities,
    { id: 'pRef', kind: 'point', x: base.scale, y: 0, construction: true },
    { id: 'lRef', kind: 'line', startPointId: 'p0', endPointId: 'pRef', construction: true },
  ];
  const constraints: SketchConstraint[] = [
    { id: 'c-fixRef', kind: 'fix', pointId: 'pRef', x: base.scale, y: 0, driving: true },
    ...base.constraints.map((c): SketchConstraint => {
      if (c.id === 'c-baseH') {
        return { id: 'c-baseOnRef', kind: 'pointOnLine', pointId: 'p1', lineId: 'lRef', driving: true };
      }
      if (c.id === 'c-baseW') {
        return {
          id: 'c-baseLen',
          kind: 'distance',
          pointAId: 'p0',
          targetKind: 'point',
          targetId: 'p1',
          value: baseWC.value,
          driving: true,
        };
      }
      return c;
    }),
  ];
  return { ...base, entities, constraints };
}

/** Apply a 2D rigid-body transform p' = R(theta) * p + (dx, dy) to entities and fix constraints. */
export function transformSketchSe2(
  entities: readonly SketchEntity[],
  constraints: readonly SketchConstraint[],
  dx: number,
  dy: number,
  thetaRad: number,
): {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
} {
  const cosT = Math.cos(thetaRad);
  const sinT = Math.sin(thetaRad);
  const mapPoint = (x: number, y: number): readonly [number, number] => [
    cosT * x - sinT * y + dx,
    sinT * x + cosT * y + dy,
  ];

  const transformedEntities: SketchEntity[] = entities.map((e): SketchEntity => {
    if (e.kind !== 'point') {
      return { ...e };
    }
    const [nx, ny] = mapPoint(e.x, e.y);
    return { ...e, x: nx, y: ny };
  });

  const transformedConstraints: SketchConstraint[] = constraints.map((c): SketchConstraint => {
    if (c.kind !== 'fix') {
      return { ...c };
    }
    const [nx, ny] = mapPoint(c.x, c.y);
    return { ...c, x: nx, y: ny };
  });

  return { entities: transformedEntities, constraints: transformedConstraints };
}

/** Uniformly scale all sketch point coordinates, curve radii, and dimensional values by `factor > 0`. */
export function scaleSketchUniform(
  entities: readonly SketchEntity[],
  constraints: readonly SketchConstraint[],
  factor: number,
): {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
} {
  const scaledEntities: SketchEntity[] = entities.map((e): SketchEntity => {
    switch (e.kind) {
      case 'point':
        return { ...e, x: e.x * factor, y: e.y * factor };
      case 'circle':
      case 'arc':
        return { ...e, radius: e.radius * factor };
      case 'line':
        return { ...e };
    }
  });

  const scaledConstraints: SketchConstraint[] = constraints.map((c): SketchConstraint => {
    switch (c.kind) {
      case 'fix':
        return { ...c, x: c.x * factor, y: c.y * factor };
      case 'distance':
      case 'horizontalDistance':
      case 'verticalDistance':
      case 'radius':
      case 'diameter':
        return { ...c, value: c.value * factor };
      default:
        return { ...c };
    }
  });

  return { entities: scaledEntities, constraints: scaledConstraints };
}

/** Deterministically shuffle a readonly array using Fisher-Yates driven by a seed. */
export function shuffleWithSeed<T>(items: readonly T[], seed: number): readonly T[] {
  const copy = [...items];
  const rng = createSeededRng(seed);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

/** Compute the maximum Euclidean point displacement between two matching solved entity arrays. */
export function maxPointDisplacement(
  entitiesA: readonly SketchEntity[],
  entitiesB: readonly SketchEntity[],
): number {
  const pointsB = new Map<string, SketchPointEntity>();
  for (const e of entitiesB) {
    if (e.kind === 'point') {
      pointsB.set(e.id, e);
    }
  }
  let maxDist = 0;
  for (const e of entitiesA) {
    if (e.kind !== 'point') {
      continue;
    }
    const other = pointsB.get(e.id);
    if (other === undefined) {
      throw new Error(`Missing matching point "${e.id}"`);
    }
    const dist = Math.hypot(e.x - other.x, e.y - other.y);
    if (dist > maxDist) {
      maxDist = dist;
    }
  }
  return maxDist;
}

/** Compute the maximum radius difference across circle/arc entities between two solved states. */
export function maxRadiusDifference(
  entitiesA: readonly SketchEntity[],
  entitiesB: readonly SketchEntity[],
): number {
  const radiiB = new Map<string, number>();
  for (const e of entitiesB) {
    if (e.kind === 'circle' || e.kind === 'arc') {
      radiiB.set(e.id, e.radius);
    }
  }
  let maxDiff = 0;
  for (const e of entitiesA) {
    if (e.kind !== 'circle' && e.kind !== 'arc') {
      continue;
    }
    const otherRadius = radiiB.get(e.id);
    if (otherRadius === undefined) {
      throw new Error(`Missing matching radial entity "${e.id}"`);
    }
    const diff = Math.abs(e.radius - otherRadius);
    if (diff > maxDiff) {
      maxDiff = diff;
    }
  }
  return maxDiff;
}

/** Measure every line length and angle between consecutive lines for SE(2) geometric comparison. */
export function extractLineLengths(entities: readonly SketchEntity[]): ReadonlyMap<string, number> {
  const lengths = new Map<string, number>();
  for (const e of entities) {
    if (e.kind !== 'line') {
      continue;
    }
    const a = requireSketchPoint(entities, e.startPointId);
    const b = requireSketchPoint(entities, e.endPointId);
    lengths.set(e.id, Math.hypot(b.x - a.x, b.y - a.y));
  }
  return lengths;
}

// =============================================================================
// 3. B-Rep Boolean Arbitraries & Solid Instantiation Helpers
// =============================================================================

export type PropertySolidSpec =
  | PrimitiveSpec
  | {
      readonly kind: 'extrudedRect';
      readonly width: number;
      readonly depth: number;
      readonly height: number;
      readonly origin: Vec3;
    };

export function analyticSolidVolume(spec: PropertySolidSpec): number {
  if (spec.kind === 'extrudedRect') {
    return spec.width * spec.depth * spec.height;
  }
  return analyticPrimitiveVolume(spec);
}

/** Instantiate a PrimitiveSpec or extruded 2D sketch profile with zero leaked intermediate handles. */
export function createPropertySolidShape(
  kernel: BRepKernel,
  spec: PropertySolidSpec,
  profile: PrecisionProfile,
): ShapeId {
  switch (spec.kind) {
    case 'box':
      return kernel.createBox(spec.params);
    case 'cylinder':
      return kernel.createCylinder(spec.params);
    case 'sphere':
      return kernel.createSphere(spec.params);
    case 'cone':
      return kernel.createCone(spec.params);
    case 'extrudedRect': {
      const [ox, oy, oz] = spec.origin;
      const rect = createRectangleSketchPrimitives([ox, oy], spec.width, spec.depth, {
        idPrefix: 'prop-ext',
      });
      const regions = extractSketchProfiles(rect.entities, profile.loopWeldToleranceMm);
      const region = regions[0];
      if (region === undefined) {
        throw new Error('Failed to extract closed rectangular profile for extrudedRect');
      }
      const frame = resolveOriginPlaneFrame('XY', oz);
      const faceId = kernel.createPlanarFaceFromProfile(
        frame,
        region,
        profile.wireHealingToleranceMm,
      );
      try {
        return kernel.extrudeShape(faceId, [0, 0, spec.height]);
      } finally {
        kernel.releaseShape(faceId);
      }
    }
  }
}

export interface OverlappingSolidPair {
  readonly profileId: PrecisionProfileId;
  readonly solidA: PropertySolidSpec;
  readonly solidB: PropertySolidSpec;
  readonly nonEmptyDifferenceAB: boolean;
  readonly nonEmptyDifferenceBA: boolean;
}

function roundMm(value: number): number {
  return Number(value.toFixed(6));
}

function finiteFloat(min: number, max: number): fc.Arbitrary<number> {
  return fc.double({ min, max, noNaN: true, noDefaultInfinity: true });
}

function buildOverlappingSolidPair(r: {
  readonly profileId: PrecisionProfileId;
  readonly kindA: 'box' | 'cylinder' | 'extrudedRect';
  readonly kindB: 'box' | 'cylinder' | 'sphere' | 'cone' | 'extrudedRect';
  readonly wA: number;
  readonly dA: number;
  readonly hA: number;
  readonly wB: number;
  readonly dB: number;
  readonly hB: number;
  readonly shiftXFrac: number;
  readonly shiftYFrac: number;
  readonly coplanarZ: boolean;
  readonly shiftZFrac: number;
}): OverlappingSolidPair {
  const s = profileScaleFor(r.profileId);
  const wA = roundMm(r.wA * s);
  const dA = roundMm(r.dA * s);
  const hA = roundMm(r.hA * s);
  const wB = roundMm(r.wB * s);
  const dB = roundMm(r.dB * s);
  const hB = roundMm(r.coplanarZ ? hA : r.hB * s);

  // Construct solidA anchored around [0..wA] x [0..dA] x [0..hA]
  let solidA: PropertySolidSpec;
  if (r.kindA === 'box') {
    solidA = {
      kind: 'box',
      params: { width: wA, depth: dA, height: hA, origin: [0, 0, 0] },
    };
  } else if (r.kindA === 'extrudedRect') {
    solidA = {
      kind: 'extrudedRect',
      width: wA,
      depth: dA,
      height: hA,
      origin: [0, 0, 0],
    };
  } else {
    const rA = roundMm(0.5 * Math.min(wA, dA));
    solidA = {
      kind: 'cylinder',
      params: { radius: rA, height: hA, origin: [rA, rA, 0] },
    };
  }

  // Center & extent reference for A so B strictly overlaps A AND protrudes past A's +X boundary
  // while leaving A's -X region strictly outside B.
  const aMaxX = solidA.kind === 'cylinder' ? 2 * solidA.params.radius : wA;
  const aMidY = solidA.kind === 'cylinder' ? solidA.params.radius : 0.5 * dA;
  const zB = r.coplanarZ ? 0 : roundMm(r.shiftZFrac * hA);

  let solidB: PropertySolidSpec;
  if (r.kindB === 'box') {
    const ox = roundMm(aMaxX * r.shiftXFrac);
    const oy = roundMm(aMidY - 0.5 * dB + r.shiftYFrac * Math.min(dA, dB));
    solidB = {
      kind: 'box',
      params: {
        width: roundMm(Math.max(wB, aMaxX * 0.75)),
        depth: dB,
        height: hB,
        origin: [ox, oy, zB],
      },
    };
  } else if (r.kindB === 'extrudedRect') {
    const ox = roundMm(aMaxX * r.shiftXFrac);
    const oy = roundMm(aMidY - 0.5 * dB + r.shiftYFrac * Math.min(dA, dB));
    solidB = {
      kind: 'extrudedRect',
      width: roundMm(Math.max(wB, aMaxX * 0.75)),
      depth: dB,
      height: hB,
      origin: [ox, oy, zB],
    };
  } else if (r.kindB === 'cylinder') {
    const rB = roundMm(0.45 * Math.min(wB, dB, aMaxX));
    // Guarantee cylinder strictly overlaps A's interior AND protrudes past A's +X boundary
    // across 100% of the generator domain (`cx + rB >= aMaxX + 0.6225 * rB`, `cx - rB > 0`).
    const cx = roundMm(aMaxX - rB * (0.15 + 0.35 * r.shiftXFrac));
    const cy = roundMm(aMidY + 0.15 * r.shiftYFrac * rB);
    solidB = {
      kind: 'cylinder',
      params: { radius: rB, height: hB, origin: [cx, cy, zB] },
    };
  } else if (r.kindB === 'sphere') {
    const rB = roundMm(0.42 * Math.min(wB, dB, hA, aMaxX));
    // Guarantee sphere strictly overlaps A's interior AND protrudes past A's +X boundary by >= 0.65 * rB
    const cx = roundMm(aMaxX - rB * (0.15 + 0.3 * r.shiftXFrac));
    const cy = roundMm(aMidY);
    const cz = roundMm(0.5 * hA);
    solidB = {
      kind: 'sphere',
      params: { radius: rB, origin: [cx, cy, cz] },
    };
  } else {
    const rBottom = roundMm(0.48 * Math.min(wB, dB, aMaxX));
    const rTop = roundMm(rBottom * 0.45);
    // Guarantee cone strictly overlaps A's interior AND protrudes past A's +X boundary by >= 0.65 * rBottom
    const cx = roundMm(aMaxX - rBottom * (0.15 + 0.3 * r.shiftXFrac));
    const cy = roundMm(aMidY);
    solidB = {
      kind: 'cone',
      params: { bottomRadius: rBottom, topRadius: rTop, height: hB, origin: [cx, cy, zB] },
    };
  }

  return {
    profileId: r.profileId,
    solidA,
    solidB,
    nonEmptyDifferenceAB: true,
    nonEmptyDifferenceBA: true,
  };
}

/**
 * Generates overlapping solid pairs (boxes, cylinders, spheres, cones, and extruded 2D sketch
 * rectangles) across all 3 precision profiles with guaranteed interior overlap AND non-empty
 * A \ B and B \ A regions so commutativity, inclusion-exclusion, and subtraction partition
 * invariants are exercised on every run.
 */
export const overlappingSolidPairArb: fc.Arbitrary<OverlappingSolidPair> = fc
  .record({
    profileId: precisionProfileArb,
    kindA: fc.constantFrom<'box' | 'cylinder' | 'extrudedRect'>('box', 'cylinder', 'extrudedRect'),
    kindB: fc.constantFrom<'box' | 'cylinder' | 'sphere' | 'cone' | 'extrudedRect'>(
      'box',
      'cylinder',
      'sphere',
      'cone',
      'extrudedRect',
    ),
    wA: finiteFloat(1.2, 2.4),
    dA: finiteFloat(1.2, 2.4),
    hA: finiteFloat(1.0, 2.0),
    wB: finiteFloat(1.0, 2.0),
    dB: finiteFloat(1.0, 2.0),
    hB: finiteFloat(0.9, 1.9),
    shiftXFrac: finiteFloat(0.35, 0.65),
    shiftYFrac: finiteFloat(-0.25, 0.35),
    coplanarZ: fc.boolean(),
    shiftZFrac: finiteFloat(0.15, 0.35),
  })
  .map(buildOverlappingSolidPair);

/**
 * Variant excluding sphere tools for `booleanOpWithHistory` with `simplifyAngularToleranceRad > 0`
 * until Defect #4 (`occt-wasm-kernel.ts::booleanOpWithHistory` UnifySameDomain sphere corruption,
 * permanently tracked in `regressions.test.ts` & `docs/prompts/INBOX.md`) is fixed in a dedicated slice.
 */
export const overlappingHistorySimplifyPairArb: fc.Arbitrary<OverlappingSolidPair> = fc
  .record({
    profileId: precisionProfileArb,
    kindA: fc.constantFrom<'box' | 'cylinder' | 'extrudedRect'>('box', 'cylinder', 'extrudedRect'),
    kindB: fc.constantFrom<'box' | 'cylinder' | 'cone' | 'extrudedRect'>(
      'box',
      'cylinder',
      'cone',
      'extrudedRect',
    ),
    wA: finiteFloat(1.2, 2.4),
    dA: finiteFloat(1.2, 2.4),
    hA: finiteFloat(1.0, 2.0),
    wB: finiteFloat(1.0, 2.0),
    dB: finiteFloat(1.0, 2.0),
    hB: finiteFloat(0.9, 1.9),
    shiftXFrac: finiteFloat(0.35, 0.65),
    shiftYFrac: finiteFloat(-0.25, 0.35),
    coplanarZ: fc.boolean(),
    shiftZFrac: finiteFloat(0.15, 0.35),
  })
  .map(buildOverlappingSolidPair);

export interface DisjointSolidPair {
  readonly profileId: PrecisionProfileId;
  readonly solidA: PropertySolidSpec;
  readonly solidB: PropertySolidSpec;
}

/** Generates strictly disjoint solid pairs separated along +X by a safe positive gap. */
export const disjointSolidPairArb: fc.Arbitrary<DisjointSolidPair> = fc
  .record({
    profileId: precisionProfileArb,
    kindA: fc.constantFrom<'box' | 'cylinder' | 'extrudedRect'>('box', 'cylinder', 'extrudedRect'),
    kindB: fc.constantFrom<'box' | 'cylinder' | 'sphere'>('box', 'cylinder', 'sphere'),
    wA: finiteFloat(0.9, 1.8),
    dA: finiteFloat(0.9, 1.8),
    hA: finiteFloat(0.8, 1.6),
    wB: finiteFloat(0.8, 1.7),
    dB: finiteFloat(0.8, 1.7),
    hB: finiteFloat(0.8, 1.6),
    gapFrac: finiteFloat(0.4, 1.4),
  })
  .map((r): DisjointSolidPair => {
    const s = profileScaleFor(r.profileId);
    const wA = roundMm(r.wA * s);
    const dA = roundMm(r.dA * s);
    const hA = roundMm(r.hA * s);
    const wB = roundMm(r.wB * s);
    const dB = roundMm(r.dB * s);
    const hB = roundMm(r.hB * s);
    const gap = roundMm(r.gapFrac * s);

    let solidA: PropertySolidSpec;
    let aMaxX: number;
    if (r.kindA === 'box') {
      solidA = { kind: 'box', params: { width: wA, depth: dA, height: hA, origin: [0, 0, 0] } };
      aMaxX = wA;
    } else if (r.kindA === 'extrudedRect') {
      solidA = { kind: 'extrudedRect', width: wA, depth: dA, height: hA, origin: [0, 0, 0] };
      aMaxX = wA;
    } else {
      const rA = roundMm(0.5 * Math.min(wA, dA));
      solidA = { kind: 'cylinder', params: { radius: rA, height: hA, origin: [rA, rA, 0] } };
      aMaxX = 2 * rA;
    }

    let solidB: PropertySolidSpec;
    if (r.kindB === 'box') {
      solidB = {
        kind: 'box',
        params: { width: wB, depth: dB, height: hB, origin: [roundMm(aMaxX + gap), 0, 0] },
      };
    } else if (r.kindB === 'cylinder') {
      const rB = roundMm(0.5 * Math.min(wB, dB));
      solidB = {
        kind: 'cylinder',
        params: { radius: rB, height: hB, origin: [roundMm(aMaxX + gap + rB), rB, 0] },
      };
    } else {
      const rB = roundMm(0.45 * Math.min(wB, dB, hB));
      solidB = {
        kind: 'sphere',
        params: { radius: rB, origin: [roundMm(aMaxX + gap + rB), rB, rB] },
      };
    }

    return { profileId: r.profileId, solidA, solidB };
  });
