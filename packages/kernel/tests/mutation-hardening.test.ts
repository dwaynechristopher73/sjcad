import { describe, expect, it } from 'vitest';
import {
  formatLength,
  fromCanonicalMm,
  getPrecisionProfile,
  isPrecisionProfileId,
  toCanonicalMm,
  type DisplayUnit,
  type PrecisionProfileId,
} from '../src/precision/precision-profile.js';
import {
  buildAxisFromTwoPoints,
  buildMidPlaneFrame,
  buildPlaneFromNormalAndOrigin,
  buildPlaneIntersectionAxis,
  buildPlaneThroughThreePoints,
  offsetPlaneFrame,
} from '../src/datum/datum-geometry.js';
import {
  createFeatureExtensionRegistry,
  FeatureExtensionRegistry,
  FeatureExtensionRegistryError,
  isValidFeatureExtensionKind,
  isValidFeatureExtensionNamespace,
  parseFeatureExtensionKind,
  type FeatureExtensionDescriptor,
} from '../src/document/feature-registry.js';
import {
  deserializeDocument,
  DocumentMigrationError,
  migrateDocumentPayload,
  serializeDocument,
  type DocumentMigrationErrorCode,
} from '../src/document/document-persistence.js';
import type { DocumentState, FeatureKind, KindSequenceCounters } from '../src/document/feature-schema.js';
import type { Vec3 } from '../src/port/brep-kernel.js';
import type { SketchPlaneFrame } from '../src/sketch/sketch-schema.js';
import {
  attachEdgeTags,
  attachFaceTags,
  buildLoftTopologyTags,
  buildPathSweepTopologyTags,
  buildPatternTopologyTags,
  buildPrimitiveTopologyTags,
  buildSweepTopologyTags,
  compareVec3Lex,
  deriveEdgeTagsFromFaces,
  mergeTopologyTagTables,
  parseIndexedEvolution,
  propagateTopologyTags,
  resolveEdgeSelector,
  resolveFaceSelector,
  TOP_ABS_EDGE,
  TOP_ABS_FACE,
  TopologyOperationError,
  type BRepEvolution,
  type RawEdgeDescriptor,
  type RawFaceDescriptor,
  type TopoEdgeSelector,
  type TopoFaceSelector,
  type TopologyTagTable,
} from '../src/topology/topology-naming.js';

// ============================================================================
// Shared pure-TS math & fixture helpers
// ============================================================================

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function norm3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function expectVec3Close(actual: Vec3, expected: Vec3, tol = 1e-9): void {
  expect(actual[0]).toBeCloseTo(expected[0], 9);
  expect(actual[1]).toBeCloseTo(expected[1], 9);
  expect(actual[2]).toBeCloseTo(expected[2], 9);
  expect(Math.hypot(actual[0] - expected[0], actual[1] - expected[1], actual[2] - expected[2])).toBeLessThanOrEqual(tol);
}

function expectOrthonormalRightHanded(frame: SketchPlaneFrame): void {
  expect(norm3(frame.xAxis)).toBeCloseTo(1, 10);
  expect(norm3(frame.yAxis)).toBeCloseTo(1, 10);
  expect(norm3(frame.normal)).toBeCloseTo(1, 10);
  expect(dot3(frame.xAxis, frame.yAxis)).toBeCloseTo(0, 10);
  expect(dot3(frame.xAxis, frame.normal)).toBeCloseTo(0, 10);
  expect(dot3(frame.yAxis, frame.normal)).toBeCloseTo(0, 10);
  expectVec3Close(cross3(frame.xAxis, frame.yAxis), frame.normal, 1e-10);
}

function makeDefaultCounters(overrides: Partial<KindSequenceCounters> = {}): KindSequenceCounters {
  return {
    box: 1,
    cylinder: 1,
    sphere: 1,
    sketch: 1,
    extrude: 1,
    revolve: 1,
    fillet: 1,
    chamfer: 1,
    shell: 1,
    boolean: 1,
    datumPlane: 1,
    datumAxis: 1,
    mirror: 1,
    linearPattern: 1,
    circularPattern: 1,
    loft: 1,
    sweep: 1,
    ...overrides,
  };
}

function makeRawDoc(
  features: unknown[] = [],
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    schemaVersion: 1,
    name: 'Hardening Test Part',
    precisionProfile: 'machining',
    features,
    rollbackFeatureId: null,
    nextFeatureSequence: features.length + 1,
    nextKindSequence: makeDefaultCounters(),
    ...overrides,
  };
}

function makeFeature(
  id: string,
  kind: FeatureKind,
  params: Record<string, unknown>,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id,
    name: `Feat ${id}`,
    kind,
    params,
    visible: true,
    suppressed: false,
    ...extra,
  };
}

function makeFaceSelector(overrides: Partial<TopoFaceSelector> = {}): TopoFaceSelector {
  return {
    topoTag: 'feat-1:box:zMax',
    faceIndex: 0,
    normalHint: [0, 0, 1],
    centroidHint: [0, 0, 10],
    areaHint: 100,
    ...overrides,
  };
}

function makeEdgeSelector(overrides: Partial<TopoEdgeSelector> = {}): TopoEdgeSelector {
  return {
    topoTag: 'edge(feat-1:box:xMax,feat-1:box:zMax)#0',
    edgeIndex: 0,
    midPointHint: [5, 0, 10],
    tangentHint: [0, 1, 0],
    lengthHint: 10,
    ...overrides,
  };
}

function expectMigrationError(
  fn: () => unknown,
  expectedCode: DocumentMigrationErrorCode,
  expectedMessage: string | RegExp,
  expectedOptions?: {
    sourceVersion?: number | undefined;
    targetVersion?: number | undefined;
    hasCause?: boolean;
  },
): DocumentMigrationError {
  let caught: unknown;
  try {
    fn();
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeInstanceOf(DocumentMigrationError);
  const err = caught as DocumentMigrationError;
  expect(err.name).toBe('DocumentMigrationError');
  expect(err.code).toBe(expectedCode);
  if (typeof expectedMessage === 'string') {
    expect(err.message).toContain(expectedMessage);
  } else {
    expect(err.message).toMatch(expectedMessage);
  }
  if (expectedOptions !== undefined) {
    if ('sourceVersion' in expectedOptions) {
      expect(err.sourceVersion).toBe(expectedOptions.sourceVersion);
    }
    if ('targetVersion' in expectedOptions) {
      expect(err.targetVersion).toBe(expectedOptions.targetVersion);
    }
    if (expectedOptions.hasCause === true) {
      expect(err.cause).toBeDefined();
    }
  }
  return err;
}

function makeEmptyEvolution(overrides: Partial<BRepEvolution> = {}): BRepEvolution {
  return {
    resultFaceCount: 0,
    resultEdgeCount: 0,
    modifiedIndexed: [],
    generatedIndexed: [],
    deletedIndexed: [],
    edgeModifiedIndexed: [],
    edgeGeneratedIndexed: [],
    edgeDeletedIndexed: [],
    firstShapeIndexed: [],
    lastShapeIndexed: [],
    spineGeneratedIndexed: [],
    ...overrides,
  };
}

function makeRawFace(
  faceIndex: number,
  normal: Vec3,
  centroid: Vec3,
  area = 100,
  surfaceKind = 'plane',
): RawFaceDescriptor {
  return { faceIndex, surfaceKind, normal, centroid, area };
}

function makeRawEdge(
  edgeIndex: number,
  midPoint: Vec3,
  tangent: Vec3,
  length = 10,
  adjacentFaceIndices: readonly number[] = [0, 1],
  isSeam = false,
): RawEdgeDescriptor {
  return {
    edgeIndex,
    curveKind: 'line',
    midPoint,
    tangent,
    length,
    adjacentFaceIndices,
    isSeam,
  };
}

// ============================================================================
// 1. src/precision/precision-profile.ts
// ============================================================================

describe('Mutation Hardening: precision-profile.ts', () => {
  it('validates precision profile IDs and reports exact unknown-profile error message', () => {
    expect(isPrecisionProfileId('horology')).toBe(true);
    expect(isPrecisionProfileId('machining')).toBe(true);
    expect(isPrecisionProfileId('leather')).toBe(true);
    expect(isPrecisionProfileId('woodworking')).toBe(false);

    expect(getPrecisionProfile('horology').brepToleranceMm).toBe(1e-4);
    expect(getPrecisionProfile('machining').brepToleranceMm).toBe(1e-3);
    expect(getPrecisionProfile('leather').brepToleranceMm).toBe(5e-2);

    expect(() => getPrecisionProfile('unknown-id' as PrecisionProfileId)).toThrowError(
      new RangeError('Unknown precision profile id: "unknown-id"'),
    );
  });

  it('rejects non-finite values in fromCanonicalMm and toCanonicalMm with exact labeled messages', () => {
    expect(() => fromCanonicalMm(Number.NaN, 'mm')).toThrowError(
      new RangeError('Length value (mm) must be a finite number, received NaN'),
    );
    expect(() => fromCanonicalMm(Number.POSITIVE_INFINITY, 'um')).toThrowError(
      new RangeError('Length value (mm) must be a finite number, received Infinity'),
    );
    expect(() => fromCanonicalMm(Number.NEGATIVE_INFINITY, 'in')).toThrowError(
      new RangeError('Length value (mm) must be a finite number, received -Infinity'),
    );

    expect(() => toCanonicalMm(Number.NaN, 'mm')).toThrowError(
      new RangeError('Length value (mm) must be a finite number, received NaN'),
    );
    expect(() => toCanonicalMm(Number.POSITIVE_INFINITY, 'um')).toThrowError(
      new RangeError('Length value (um) must be a finite number, received Infinity'),
    );
    expect(() => toCanonicalMm(Number.NEGATIVE_INFINITY, 'in')).toThrowError(
      new RangeError('Length value (in) must be a finite number, received -Infinity'),
    );
  });

  it('converts exact canonical mm <-> um <-> in values', () => {
    expect(fromCanonicalMm(25.4, 'mm')).toBe(25.4);
    expect(fromCanonicalMm(1.5, 'um')).toBe(1500);
    expect(fromCanonicalMm(25.4, 'in')).toBe(1);

    expect(toCanonicalMm(12.5, 'mm')).toBe(12.5);
    expect(toCanonicalMm(250, 'um')).toBe(0.25);
    expect(toCanonicalMm(2, 'in')).toBe(50.8);
  });

  it('uses unit-specific default decimals when decimals parameter is omitted', () => {
    expect(formatLength(1.23456, 'mm')).toBe('1.235 mm');
    expect(formatLength(1.23456, 'um')).toBe('1234.6 µm');
    expect(formatLength(25.4, 'in')).toBe('1.0000 in');
  });

  it('enforces decimals bounds [0, 12] integers and normalizes negative zero', () => {
    // Boundary valid values 0 and 12
    expect(formatLength(1.6, 'mm', 0)).toBe('2 mm');
    expect(formatLength(1, 'mm', 12)).toBe('1.000000000000 mm');

    // Negative zero normalization
    expect(formatLength(-0, 'mm', 2)).toBe('0.00 mm');
    expect(formatLength(-0.000001, 'mm', 2)).toBe('0.00 mm');
    expect(formatLength(-0.000001, 'um', 0)).toBe('0 µm');

    // Invalid decimal counts
    const invalidDecimals: readonly number[] = [-1, 13, 1.5, Number.NaN, Number.POSITIVE_INFINITY];
    for (const d of invalidDecimals) {
      expect(() => formatLength(10, 'mm' as DisplayUnit, d)).toThrowError(
        new RangeError(`Decimals must be an integer between 0 and 12, received ${String(d)}`),
      );
    }
  });
});

// ============================================================================
// 2. src/datum/datum-geometry.ts
// ============================================================================

describe('Mutation Hardening: datum-geometry.ts', () => {
  it('cleans -0 to +0 in returned datum frames and axes', () => {
    const frame = buildPlaneFromNormalAndOrigin([-0, -0, -0], [-0, -0, 5]);
    expect(Object.is(frame.origin[0], 0)).toBe(true);
    expect(Object.is(frame.origin[1], 0)).toBe(true);
    expect(Object.is(frame.origin[2], 0)).toBe(true);
    expect(Object.is(frame.normal[0], 0)).toBe(true);
    expect(Object.is(frame.normal[1], 0)).toBe(true);
    expect(frame.normal[2]).toBe(1);
    expect(Object.is(frame.xAxis[1], 0)).toBe(true);
    expect(Object.is(frame.xAxis[2], 0)).toBe(true);
    expect(Object.is(frame.yAxis[0], 0)).toBe(true);
    expect(Object.is(frame.yAxis[2], 0)).toBe(true);
  });

  it('validates vector arguments and zero-length normals with exact parameter names', () => {
    expect(() => buildPlaneFromNormalAndOrigin([Number.NaN, 0, 0], [0, 0, 1])).toThrowError(/origin/);
    expect(() => buildPlaneFromNormalAndOrigin([0, 0, 0], [Number.POSITIVE_INFINITY, 0, 0])).toThrowError(/normal/);
    expect(() => buildPlaneFromNormalAndOrigin([0, 0, 0], [0, 0, 0])).toThrowError(
      new RangeError('normal must have non-zero length'),
    );
    expect(() => buildPlaneFromNormalAndOrigin([0, 0, 0], [1e-12, 0, 0])).toThrowError(
      new RangeError('normal must have non-zero length'),
    );
    // Slightly above 1e-12 threshold must succeed
    const tinyOk = buildPlaneFromNormalAndOrigin([0, 0, 0], [2e-12, 0, 0]);
    expectVec3Close(tinyOk.normal, [1, 0, 0]);

    // Non-unit vector normalization with non-zero Y component (kills v[1] * len)
    const scaled = buildPlaneFromNormalAndOrigin([0, 0, 0], [0, 3, 4]);
    expectVec3Close(scaled.normal, [0, 0.6, 0.8]);
    expectOrthonormalRightHanded(scaled);
  });

  it('handles preferredXAxis projection, exact 1e-9 threshold, and 0.9 reference-axis switch', () => {
    expect(() =>
      buildPlaneFromNormalAndOrigin([0, 0, 0], [0, 0, 1], [0, Number.NaN, 0]),
    ).toThrowError(/preferredXAxis/);

    // Non-parallel preferredXAxis is projected onto the plane
    const withPref = buildPlaneFromNormalAndOrigin([1, 2, 3], [0, 0, 1], [0, 3, 4]);
    expectVec3Close(withPref.xAxis, [0, 1, 0]);
    expectVec3Close(withPref.yAxis, [-1, 0, 0]);
    expectVec3Close(withPref.normal, [0, 0, 1]);
    expectOrthonormalRightHanded(withPref);

    // Tilted normal + tilted preferredXAxis with all 3 components non-zero (kills dot/sub/cross sign mutants)
    const tilted = buildPlaneFromNormalAndOrigin([2, -3, 5], [1, 2, 2], [2, 1, -1]);
    expectOrthonormalRightHanded(tilted);
    expectVec3Close(tilted.normal, [1 / 3, 2 / 3, 2 / 3]);
    // Projected preferredXAxis = [2,1,-1] - ((2+2-2)/3)*[1/3,2/3,2/3] = [16/9, 5/9, -13/9]
    const expProj: Vec3 = [16, 5, -13];
    const expLen = norm3(expProj);
    expectVec3Close(tilted.xAxis, [expProj[0] / expLen, expProj[1] / expLen, expProj[2] / expLen]);

    // Exact 1e-9 boundary: projected norm === 1e-9 is NOT > 1e-9, so falls back to [1,0,0]
    const atBoundary = buildPlaneFromNormalAndOrigin([0, 0, 0], [0, 0, 1], [0, 1e-9, 1]);
    expectVec3Close(atBoundary.xAxis, [1, 0, 0]);

    // Just above 1e-9 boundary: projected norm === 2e-9 > 1e-9, so uses projected Y
    const aboveBoundary = buildPlaneFromNormalAndOrigin([0, 0, 0], [0, 0, 1], [0, 2e-9, 1]);
    expectVec3Close(aboveBoundary.xAxis, [0, 1, 0]);

    // Parallel preferredXAxis falls back to default reference axis
    const parallelPref = buildPlaneFromNormalAndOrigin([0, 0, 0], [0, 0, 1], [0, 0, -5]);
    expectVec3Close(parallelPref.xAxis, [1, 0, 0]);

    // Reference axis switch at exact Math.abs(unitNormal[0]) === 0.9:
    // 0.9 < 0.9 is false => chooses ref = [0, 1, 0] instead of [1, 0, 0]
    const nAt09: Vec3 = [0.9, Math.sqrt(1 - 0.81), 0];
    const frameAt09 = buildPlaneFromNormalAndOrigin([0, 0, 0], nAt09);
    expectOrthonormalRightHanded(frameAt09);
    // With ref=[0,1,0], projected = [0,1,0] - n_y*[n_x,n_y,0] = [-n_x*n_y, 1-n_y^2, 0] => xAxis[0] < 0!
    expect(frameAt09.xAxis[0]).toBeLessThan(0);

    // Just below 0.9 => chooses ref = [1, 0, 0] => xAxis[0] > 0
    const nBelow09: Vec3 = [0.89, Math.sqrt(1 - 0.89 * 0.89), 0];
    const frameBelow09 = buildPlaneFromNormalAndOrigin([0, 0, 0], nBelow09);
    expectOrthonormalRightHanded(frameBelow09);
    expect(frameBelow09.xAxis[0]).toBeGreaterThan(0);
  });

  it('offsets plane frames with default flipNormal=false, flipNormal=true, and non-finite rejection', () => {
    const tilted = buildPlaneFromNormalAndOrigin([1, 2, 3], [1, 2, 2], [2, -1, 1]);

    // Default flipNormal = false (omitted 3rd arg)
    const shifted = offsetPlaneFrame(tilted, 6);
    expectVec3Close(shifted.origin, [1 + 2, 2 + 4, 3 + 4]);
    expectVec3Close(shifted.xAxis, tilted.xAxis);
    expectVec3Close(shifted.yAxis, tilted.yAxis);
    expectVec3Close(shifted.normal, tilted.normal);
    expectOrthonormalRightHanded(shifted);

    // flipNormal = true negates all 3 components of yAxis and normal (kills +v[0] mutant)
    const flipped = offsetPlaneFrame(tilted, -3, true);
    expectVec3Close(flipped.origin, [1 - 1, 2 - 2, 3 - 2]);
    expectVec3Close(flipped.xAxis, tilted.xAxis);
    expectVec3Close(flipped.yAxis, [-tilted.yAxis[0], -tilted.yAxis[1], -tilted.yAxis[2]]);
    expectVec3Close(flipped.normal, [-tilted.normal[0], -tilted.normal[1], -tilted.normal[2]]);
    expectOrthonormalRightHanded(flipped);

    expect(() => offsetPlaneFrame(tilted, Number.NaN)).toThrowError(
      new RangeError('Datum plane offset must be a finite number, received NaN'),
    );
    expect(() => offsetPlaneFrame(tilted, Number.POSITIVE_INFINITY)).toThrowError(
      new RangeError('Datum plane offset must be a finite number, received Infinity'),
    );
  });

  it('builds planes through three 3D points and rejects invalid/duplicate/collinear cases', () => {
    // Non-axis-aligned 3D triangle with all non-zero components
    const p1: Vec3 = [1, 2, 3];
    const p2: Vec3 = [2, 4, 6]; // u = [1, 2, 3]
    const p3: Vec3 = [5, 1, 5]; // v = [4, -1, 2]
    const frame = buildPlaneThroughThreePoints(p1, p2, p3);
    expectOrthonormalRightHanded(frame);
    expectVec3Close(frame.origin, p1);
    const uLen = Math.hypot(1, 2, 3);
    expectVec3Close(frame.xAxis, [1 / uLen, 2 / uLen, 3 / uLen]);
    // cross([1,2,3], [4,-1,2]) = [2*2 - 3*(-1), 3*4 - 1*2, 1*(-1) - 2*4] = [7, 10, -9]
    const nLen = Math.hypot(7, 10, -9);
    expectVec3Close(frame.normal, [7 / nLen, 10 / nLen, -9 / nLen]);
    // All 3 points lie on the plane
    expect(dot3(frame.normal, [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]])).toBeCloseTo(0, 10);
    expect(dot3(frame.normal, [p3[0] - p1[0], p3[1] - p1[1], p3[2] - p1[2]])).toBeCloseTo(0, 10);

    // Invalid coordinates name each point
    expect(() => buildPlaneThroughThreePoints([Number.NaN, 0, 0], [1, 0, 0], [0, 1, 0])).toThrowError(/p1/);
    expect(() => buildPlaneThroughThreePoints([0, 0, 0], [Number.NaN, 0, 0], [0, 1, 0])).toThrowError(/p2/);
    expect(() => buildPlaneThroughThreePoints([0, 0, 0], [1, 0, 0], [Number.NaN, 1, 0])).toThrowError(/p3/);

    // Duplicate / <= 1e-12 separation on u only, and on v only
    expect(() => buildPlaneThroughThreePoints([0, 0, 0], [1e-12, 0, 0], [0, 10, 0])).toThrowError(
      new RangeError('Datum plane throughThreePoints requires three distinct points'),
    );
    expect(() => buildPlaneThroughThreePoints([0, 0, 0], [10, 0, 0], [0, 1e-12, 0])).toThrowError(
      new RangeError('Datum plane throughThreePoints requires three distinct points'),
    );

    // Collinear large triangle: crossLen = 10 * 1e-8 = 1e-7 <= 1e-9 * 10 * hypot(10, 1e-8)
    expect(() => buildPlaneThroughThreePoints([0, 0, 0], [10, 0, 0], [10, 1e-8, 0])).toThrowError(
      new RangeError('Datum plane throughThreePoints points must not be collinear'),
    );
    // Tiny orthogonal triangle where crossLen = 1e-12 <= 1e-12 even though crossLen > 1e-9 * lenU * lenV
    expect(() => buildPlaneThroughThreePoints([0, 0, 0], [1e-6, 0, 0], [0, 1e-6, 0])).toThrowError(
      new RangeError('Datum plane throughThreePoints points must not be collinear'),
    );
    // Slightly larger tiny orthogonal triangle (crossLen = 4e-12 > 1e-12) succeeds
    const smallOk = buildPlaneThroughThreePoints([0, 0, 0], [2e-6, 0, 0], [0, 2e-6, 0]);
    expectVec3Close(smallOk.normal, [0, 0, 1]);
  });

  it('builds datum axis from two points and validates degenerate endpoints', () => {
    expect(() => buildAxisFromTwoPoints([Number.NaN, 0, 0], [1, 0, 0])).toThrowError(/start/);
    expect(() => buildAxisFromTwoPoints([0, 0, 0], [0, Number.POSITIVE_INFINITY, 0])).toThrowError(/end/);
    expect(() => buildAxisFromTwoPoints([0, 2, 3], [1e-12, 2, 3])).toThrowError(
      new RangeError('Datum axis twoPoints requires two distinct points'),
    );

    const axis = buildAxisFromTwoPoints([1, 2, 3], [4, 6, 3]);
    expectVec3Close(axis.origin, [1, 2, 3]);
    expectVec3Close(axis.direction, [0.6, 0.8, 0]);
  });

  it('intersects non-orthogonal planes analytically and rejects parallel/coplanar planes', () => {
    const planeA = buildPlaneFromNormalAndOrigin([2, 4, 6], [1, 1, 0]);
    const planeB = buildPlaneFromNormalAndOrigin([1, -3, 5], [0, 1, 1]);
    const axis = buildPlaneIntersectionAxis(planeA, planeB);

    // cross([1,1,0]/sqrt(2), [0,1,1]/sqrt(2)) = [1/2, -1/2, 1/2], norm = sqrt(3)/2 => unitDir = [1,-1,1]/sqrt(3)
    const invSqrt3 = 1 / Math.sqrt(3);
    expectVec3Close(axis.direction, [invSqrt3, -invSqrt3, invSqrt3]);
    expect(norm3(axis.direction)).toBeCloseTo(1, 10);

    // Intersection origin lies on BOTH planes
    expect(dot3(planeA.normal, [axis.origin[0] - planeA.origin[0], axis.origin[1] - planeA.origin[1], axis.origin[2] - planeA.origin[2]])).toBeCloseTo(0, 9);
    expect(dot3(planeB.normal, [axis.origin[0] - planeB.origin[0], axis.origin[1] - planeB.origin[1], axis.origin[2] - planeB.origin[2]])).toBeCloseTo(0, 9);

    // Origin is the closest point on the line to the midpoint of planeA.origin & planeB.origin
    const mid: Vec3 = [1.5, 0.5, 5.5];
    expect(dot3([axis.origin[0] - mid[0], axis.origin[1] - mid[1], axis.origin[2] - mid[2]], axis.direction)).toBeCloseTo(0, 9);

    // Invalid plane normals report exact label
    const badA: SketchPlaneFrame = { ...planeA, normal: [0, 0, 0] };
    expect(() => buildPlaneIntersectionAxis(badA, planeB)).toThrowError(/planeA\.normal/);
    const badB: SketchPlaneFrame = { ...planeB, normal: [0, 0, 0] };
    expect(() => buildPlaneIntersectionAxis(planeA, badB)).toThrowError(/planeB\.normal/);

    // Parallel & exact dirLen === 1e-9 threshold rejection
    const pZ = buildPlaneFromNormalAndOrigin([0, 0, 0], [0, 0, 1]);
    const pAlmostZ: SketchPlaneFrame = { ...pZ, origin: [0, 0, 5], normal: [1e-9, 0, 1] };
    let caught: unknown;
    try {
      buildPlaneIntersectionAxis(pZ, pAlmostZ);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(TopologyOperationError);
    expect((caught as TopologyOperationError).code).toBe('INVALID_SOLID_OPERATION');
    expect((caught as TopologyOperationError).message).toBe(
      'Cannot compute planeIntersection axis for parallel or coplanar planes',
    );
  });

  it('builds mid-plane frames for parallel, antiparallel, acute, orthogonal, and obtuse plane pairs', () => {
    const pZ0 = buildPlaneFromNormalAndOrigin([0, 0, 0], [0, 0, 1]);
    const pZ10 = buildPlaneFromNormalAndOrigin([2, 4, 10], [0, 0, 1]);
    const pZNeg10 = buildPlaneFromNormalAndOrigin([2, 4, 10], [0, 0, -1]);

    // Invalid plane normals
    expect(() => buildMidPlaneFrame({ ...pZ0, normal: [0, 0, 0] }, pZ10)).toThrowError(/planeA\.normal/);
    expect(() => buildMidPlaneFrame(pZ0, { ...pZ10, normal: [0, 0, 0] })).toThrowError(/planeB\.normal/);

    // Parallel
    const midParallel = buildMidPlaneFrame(pZ0, pZ10);
    expectVec3Close(midParallel.origin, [1, 2, 5]);
    expectVec3Close(midParallel.normal, [0, 0, 1]);
    expectOrthonormalRightHanded(midParallel);

    // Antiparallel
    const midAnti = buildMidPlaneFrame(pZ0, pZNeg10);
    expectVec3Close(midAnti.origin, [1, 2, 5]);
    expectVec3Close(midAnti.normal, [0, 0, 1]);

    // Exact parallel threshold boundary: |dot| = 1 - 1e-9 (parallel branch) vs 1 - 2e-9 (non-parallel branch)
    // Note: cos(theta) = 1 - eps => sin(theta) = sqrt(2*eps - eps^2)
    const epsBelow = 5e-10; // dot = 1 - 5e-10 >= 1 - 1e-9 -> parallel
    const pNearParallel = buildPlaneFromNormalAndOrigin([0, 0, 10], [Math.sqrt(2 * epsBelow - epsBelow * epsBelow), 0, 1 - epsBelow]);
    const midNearPar = buildMidPlaneFrame(pZ0, pNearParallel);
    expectVec3Close(midNearPar.origin, [0, 0, 5]);

    const epsAbove = 2e-9; // dot = 1 - 2e-9 < 1 - 1e-9 -> intersection/bisector branch
    const pSlightlyTilted = buildPlaneFromNormalAndOrigin([0, 0, 10], [Math.sqrt(2 * epsAbove - epsAbove * epsAbove), 0, 1 - epsAbove]);
    const midTilted = buildMidPlaneFrame(pZ0, pSlightlyTilted);
    expect(Math.abs(midTilted.origin[0])).toBeGreaterThan(1e4);

    // Orthogonal planes (dot === 0): alignedNB must take nB (dot >= 0, NOT dot > 0)
    const pX = buildPlaneFromNormalAndOrigin([4, 0, 0], [1, 0, 0]);
    const pY = buildPlaneFromNormalAndOrigin([0, 6, 0], [0, 1, 0]);
    const midOrtho = buildMidPlaneFrame(pX, pY);
    expectOrthonormalRightHanded(midOrtho);
    expectVec3Close(midOrtho.normal, [Math.SQRT1_2, Math.SQRT1_2, 0]);
    expectVec3Close(midOrtho.origin, [4, 6, 0]);

    // Acute angle (dot > 0): nA = [1,0,0], nB = [0.6, 0.8, 0]
    const pAcute = buildPlaneFromNormalAndOrigin([0, 0, 0], [0.6, 0.8, 0]);
    const midAcute = buildMidPlaneFrame(buildPlaneFromNormalAndOrigin([0, 0, 0], [1, 0, 0]), pAcute);
    const acuteLen = Math.hypot(1.6, 0.8);
    expectVec3Close(midAcute.normal, [1.6 / acuteLen, 0.8 / acuteLen, 0]);

    // Obtuse angle (dot < 0): nA = [1,0,0], nB = [-0.6, 0.8, 0] -> alignedNB = [0.6, -0.8, 0]
    const pObtuse = buildPlaneFromNormalAndOrigin([0, 0, 0], [-0.6, 0.8, 0]);
    const midObtuse = buildMidPlaneFrame(buildPlaneFromNormalAndOrigin([0, 0, 0], [1, 0, 0]), pObtuse);
    expectVec3Close(midObtuse.normal, [1.6 / acuteLen, -0.8 / acuteLen, 0]);
  });
});

// ============================================================================
// 3. src/document/feature-registry.ts
// ============================================================================

describe('Mutation Hardening: feature-registry.ts', () => {
  function expectRegistryError(
    fn: () => unknown,
    code: FeatureExtensionRegistryError['code'],
    message: string,
    kind?: string,
  ): void {
    let caught: unknown;
    try {
      fn();
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(FeatureExtensionRegistryError);
    const err = caught as FeatureExtensionRegistryError;
    expect(err.name).toBe('FeatureExtensionRegistryError');
    expect(err.code).toBe(code);
    expect(err.message).toBe(message);
    expect(err.kind).toBe(kind);
  }

  it('validates namespace and kind regex anchors and error messages', () => {
    // Anchor `$` on NAMESPACE_SEGMENT_PATTERN: trailing invalid chars must fail
    expect(isValidFeatureExtensionNamespace('leather')).toBe(true);
    expect(isValidFeatureExtensionNamespace('cam-2d')).toBe(true);
    expect(isValidFeatureExtensionNamespace('abc_def')).toBe(false);
    expect(isValidFeatureExtensionNamespace('abcDef')).toBe(false);
    expect(isValidFeatureExtensionNamespace('abc.def')).toBe(false);
    expect(isValidFeatureExtensionNamespace('abc-')).toBe(false);
    expect(isValidFeatureExtensionNamespace('a--b')).toBe(false);
    expect(isValidFeatureExtensionNamespace('')).toBe(false);
    expect(isValidFeatureExtensionNamespace(123 as unknown as string)).toBe(false);
    expect(isValidFeatureExtensionNamespace(['leather'] as unknown as string)).toBe(false);

    // parseFeatureExtensionKind error cases with exact messages
    expectRegistryError(
      () => parseFeatureExtensionKind(''),
      'INVALID_KIND',
      'Feature extension kind must be a non-empty "<namespace>.<name>" string.',
      undefined,
    );
    expectRegistryError(
      () => parseFeatureExtensionKind(42 as unknown as string),
      'INVALID_KIND',
      'Feature extension kind must be a non-empty "<namespace>.<name>" string.',
      undefined,
    );
    expectRegistryError(
      () => parseFeatureExtensionKind('.stitch'),
      'INVALID_KIND',
      'Feature extension kind ".stitch" must contain exactly one "." separating "<namespace>.<name>".',
      '.stitch',
    );
    expectRegistryError(
      () => parseFeatureExtensionKind('leather.'),
      'INVALID_KIND',
      'Feature extension kind "leather." must contain exactly one "." separating "<namespace>.<name>".',
      'leather.',
    );
    expectRegistryError(
      () => parseFeatureExtensionKind('leather.a.b'),
      'INVALID_KIND',
      'Feature extension kind "leather.a.b" must contain exactly one "." separating "<namespace>.<name>".',
      'leather.a.b',
    );
    expectRegistryError(
      () => parseFeatureExtensionKind('Bad.stitch'),
      'INVALID_KIND',
      'Feature extension namespace "Bad" in "Bad.stitch" must match lowercase kebab-case starting with a letter.',
      'Bad.stitch',
    );
    expectRegistryError(
      () => parseFeatureExtensionKind('leather.BadName'),
      'INVALID_KIND',
      'Feature extension name "BadName" in "leather.BadName" must start with a lowercase letter and contain only [a-zA-Z0-9_-].',
      'leather.BadName',
    );
    expect(isValidFeatureExtensionKind('leather.stitch_line-1')).toBe(true);
    expect(isValidFeatureExtensionKind('leather.BadName')).toBe(false);
  });

  it('validates descriptor metadata, trims displayName, supports initialDescriptors, and sorts deterministically', () => {
    const descZ: FeatureExtensionDescriptor = {
      kind: 'zeta.beta',
      displayName: '  Zeta Beta  ',
      version: 1,
    };
    const descA2: FeatureExtensionDescriptor = {
      kind: 'alpha.second',
      displayName: 'Alpha Second',
      version: 2,
    };
    const descA1: FeatureExtensionDescriptor = {
      kind: 'alpha.first',
      displayName: 'Alpha First',
      version: 1,
    };

    // Constructor initialDescriptors & factory
    const reg = createFeatureExtensionRegistry([descZ, descA2, descA1]);
    expect(reg.size).toBe(3);
    expect(reg.lookup('zeta.beta')?.displayName).toBe('Zeta Beta');
    expect(Object.isFrozen(reg.lookup('zeta.beta'))).toBe(true);

    // Lexicographic sort order (registered in mixed non-monotonic order to exercise both < and > branches)
    expect(reg.list().map((d) => d.kind)).toEqual(['alpha.first', 'alpha.second', 'zeta.beta']);
    const mixedReg = createFeatureExtensionRegistry([
      { kind: 'mid.b', displayName: 'Mid B', version: 1 },
      { kind: 'alpha.a', displayName: 'Alpha A', version: 1 },
      { kind: 'zeta.z', displayName: 'Zeta Z', version: 1 },
      { kind: 'beta.c', displayName: 'Beta C', version: 1 },
    ]);
    expect(mixedReg.list().map((d) => d.kind)).toEqual(['alpha.a', 'beta.c', 'mid.b', 'zeta.z']);
    expect(reg.list('alpha').map((d) => d.kind)).toEqual(['alpha.first', 'alpha.second']);

    // Duplicate registration error
    expectRegistryError(
      () => reg.register(descA1),
      'DUPLICATE_KIND',
      'Feature extension kind "alpha.first" is already registered.',
      'alpha.first',
    );

    // Namespace mismatch error
    expectRegistryError(
      () =>
        reg.register({
          kind: 'leather.stitch',
          namespace: 'cam',
          displayName: 'Stitch',
          version: 1,
        }),
      'NAMESPACE_MISMATCH',
      'Feature extension "leather.stitch" declared namespace "cam", expected "leather".',
      'leather.stitch',
    );

    // Invalid displayName (empty, whitespace, non-string)
    expectRegistryError(
      () => reg.register({ kind: 'leather.stitch', displayName: '   ', version: 1 }),
      'INVALID_DESCRIPTOR',
      'Feature extension "leather.stitch" requires a non-empty displayName.',
      'leather.stitch',
    );
    expectRegistryError(
      () =>
        reg.register({
          kind: 'leather.stitch',
          displayName: 123 as unknown as string,
          version: 1,
        }),
      'INVALID_DESCRIPTOR',
      'Feature extension "leather.stitch" requires a non-empty displayName.',
      'leather.stitch',
    );

    // Invalid version
    expectRegistryError(
      () => reg.register({ kind: 'leather.stitch', displayName: 'Stitch', version: 0 }),
      'INVALID_DESCRIPTOR',
      'Feature extension "leather.stitch" requires an integer version >= 1, received 0.',
      'leather.stitch',
    );
    expectRegistryError(
      () => reg.register({ kind: 'leather.stitch', displayName: 'Stitch', version: 1.5 }),
      'INVALID_DESCRIPTOR',
      'Feature extension "leather.stitch" requires an integer version >= 1, received 1.5.',
      'leather.stitch',
    );

    // Invalid namespace filter on list()
    expectRegistryError(
      () => reg.list('INVALID_NS'),
      'INVALID_KIND',
      'Invalid feature extension namespace filter "INVALID_NS".',
      undefined,
    );

    // Immutable copy-on-write helpers
    const reg2 = reg.withRegistered({ kind: 'horology.gear', displayName: 'Gear', version: 1 });
    expect(reg.has('horology.gear')).toBe(false);
    expect(reg2.has('horology.gear')).toBe(true);
    const reg3 = reg2.withUnregistered('horology.gear');
    expect(reg2.has('horology.gear')).toBe(true);
    expect(reg3.has('horology.gear')).toBe(false);

    // Direct class constructor with initialDescriptors
    const direct = new FeatureExtensionRegistry([descA1]);
    expect(direct.size).toBe(1);
    expect(direct.unregister('alpha.first')).toBe(true);
    expect(direct.unregister('alpha.first')).toBe(false);
  });
});

// ============================================================================
// 4. src/document/document-persistence.ts
// ============================================================================

describe('Mutation Hardening: document-persistence.ts', () => {
  it('validates top-level JSON input, targetVersion, envelope headers, and migration loop errors', () => {
    // Non-string input to deserializeDocument
    expectMigrationError(
      () => deserializeDocument(42 as unknown as string),
      'INVALID_JSON',
      'Serialized document input must be a JSON string',
      { targetVersion: 1 },
    );

    // Invalid JSON string wraps SyntaxError as cause
    const parseErr = expectMigrationError(
      () => deserializeDocument('{not valid json'),
      'INVALID_JSON',
      'Failed to parse document JSON:',
      { targetVersion: 1, hasCause: true },
    );
    expect(parseErr.cause).toBeInstanceOf(SyntaxError);

    // Invalid targetVersion
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc(), undefined, -1),
      'INVALID_SCHEMA',
      'Target schemaVersion must be a non-negative integer, received -1',
      { targetVersion: -1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc(), undefined, 1.5),
      'INVALID_SCHEMA',
      'Target schemaVersion must be a non-negative integer, received 1.5',
      { targetVersion: 1.5 },
    );

    // Valid targetVersion = 0 (kills value >= 0 -> value > 0)
    const v0Valid = migrateDocumentPayload(makeRawDoc([], { schemaVersion: 0 }), undefined, 0);
    expect(v0Valid.schemaVersion).toBe(0);

    // Non-object payload
    expectMigrationError(
      () => migrateDocumentPayload([1, 2, 3]),
      'INVALID_SCHEMA',
      'Serialized document payload must be a JSON object',
      { targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(null),
      'INVALID_SCHEMA',
      'Serialized document payload must be a JSON object',
      { targetVersion: 1 },
    );

    // Envelope validation errors
    expectMigrationError(
      () => migrateDocumentPayload({ format: 'wrong-format', schemaVersion: 1, document: makeRawDoc() }),
      'INVALID_SCHEMA',
      'Unsupported document format "wrong-format"; expected "sjcad-document"',
      { targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload({ format: 'sjcad-document', schemaVersion: -1, document: makeRawDoc() }),
      'INVALID_SCHEMA',
      'Envelope schemaVersion must be a non-negative integer, received -1',
      { targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload({ format: 'sjcad-document', schemaVersion: 1, document: 'bad' }),
      'INVALID_SCHEMA',
      'Envelope document field must be an object',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () =>
        migrateDocumentPayload({
          format: 'sjcad-document',
          schemaVersion: 1,
          document: makeRawDoc([], { schemaVersion: 2 }),
        }),
      'INVALID_SCHEMA',
      'Envelope schemaVersion (1) does not match embedded schemaVersion (2)',
      { sourceVersion: 1, targetVersion: 1 },
    );

    // Envelope with embedded schemaVersion === undefined succeeds
    const docUndefinedEmbedded = makeRawDoc();
    docUndefinedEmbedded['schemaVersion'] = undefined;
    const loadedUndefinedEmbedded = migrateDocumentPayload({
      format: 'sjcad-document',
      schemaVersion: 1,
      document: docUndefinedEmbedded,
    });
    expect(loadedUndefinedEmbedded.schemaVersion).toBe(1);

    // Bare document invalid schemaVersion
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { schemaVersion: -2 })),
      'INVALID_SCHEMA',
      'Document schemaVersion must be a non-negative integer, received -2',
      { targetVersion: 1 },
    );

    // Future version rejection
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { schemaVersion: 9 }), undefined, 1),
      'UNSUPPORTED_FUTURE_VERSION',
      'Document schemaVersion 9 is newer than supported version 1',
      { sourceVersion: 9, targetVersion: 1 },
    );

    // Missing migrator
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { schemaVersion: 1 }), undefined, 2),
      'MIGRATION_FAILED',
      'No migrator registered to upgrade document from schemaVersion 1 to 2',
      { sourceVersion: 1, targetVersion: 2 },
    );

    // Throwing migrator
    const boom = new Error('migrator exploded');
    const migThrowErr = expectMigrationError(
      () =>
        migrateDocumentPayload(
          makeRawDoc([], { schemaVersion: 1 }),
          {
            1: () => {
              throw boom;
            },
          },
          2,
        ),
      'MIGRATION_FAILED',
      'Migration from schemaVersion 1 to 2 failed: migrator exploded',
      { sourceVersion: 1, targetVersion: 2, hasCause: true },
    );
    expect(migThrowErr.cause).toBe(boom);

    // Migrator returning non-object
    expectMigrationError(
      () =>
        migrateDocumentPayload(
          makeRawDoc([], { schemaVersion: 1 }),
          { 1: () => null as unknown as Record<string, unknown> },
          2,
        ),
      'MIGRATION_FAILED',
      'Migrator for schemaVersion 1 must return an object',
      { sourceVersion: 1, targetVersion: 2 },
    );

    // Migrator returning unexpected schemaVersion
    expectMigrationError(
      () =>
        migrateDocumentPayload(
          makeRawDoc([], { schemaVersion: 1 }),
          { 1: (p) => ({ ...p, schemaVersion: 99 }) },
          2,
        ),
      'MIGRATION_FAILED',
      'Migrator produced unexpected schemaVersion 99 (expected 2)',
      { sourceVersion: 1, targetVersion: 2 },
    );

    // Migrator omitting schemaVersion auto-advances to currentVersion
    const migratedNoVersion = migrateDocumentPayload(
      makeRawDoc([], { schemaVersion: 1 }),
      {
        1: (p) => {
          const copy = { ...p };
          delete copy['schemaVersion'];
          return copy;
        },
      },
      2,
    );
    expect(migratedNoVersion.schemaVersion).toBe(2);
  });

  it('validates v0->v1 migration edge cases and document-level fields', () => {
    // v0 doc with suppressed: true, existing rollbackFeatureId, and partial nextKindSequence
    const v0WithFlags = {
      name: 'Legacy Part',
      precisionProfile: 'horology',
      features: [
        {
          id: 'feat-1',
          name: 'Box 1',
          kind: 'box',
          params: { width: 10, depth: 10, height: 10 },
          visible: true,
          suppressed: true,
        },
        {
          id: 'feat-2',
          name: 'Box 2',
          kind: 'box',
          params: { width: 5, depth: 5, height: 5 },
          visible: true,
        },
      ],
      rollbackFeatureId: 'feat-1',
      nextFeatureSequence: 3,
      nextKindSequence: { box: 3 },
    };
    const migrated = migrateDocumentPayload(v0WithFlags);
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.rollbackFeatureId).toBe('feat-1');
    expect(migrated.features[0]?.suppressed).toBe(true);
    expect(migrated.features[1]?.suppressed).toBe(false);
    expect(migrated.nextKindSequence.box).toBe(3);
    expect(migrated.nextKindSequence.sweep).toBe(1);

    // v0 doc with non-array features passes through and triggers INVALID_SCHEMA
    expectMigrationError(
      () =>
        migrateDocumentPayload({
          name: 'Bad v0',
          precisionProfile: 'machining',
          features: 'not-an-array',
          nextFeatureSequence: 1,
          nextKindSequence: makeDefaultCounters(),
        }),
      'INVALID_SCHEMA',
      'Document features must be an array',
      { sourceVersion: 0, targetVersion: 1 },
    );

    // v0 doc with non-object feature entry passes through to feature validator
    expectMigrationError(
      () =>
        migrateDocumentPayload({
          name: 'Bad v0 feat',
          precisionProfile: 'machining',
          features: [123],
          nextFeatureSequence: 1,
          nextKindSequence: makeDefaultCounters(),
        }),
      'INVALID_SCHEMA',
      'Document feature at index 0 must be an object',
      { sourceVersion: 0, targetVersion: 1 },
    );

    // Document-level field validations
    expectMigrationError(
      () => serializeDocument(makeRawDoc([], { schemaVersion: -1 }) as unknown as DocumentState),
      'INVALID_SCHEMA',
      'Document schemaVersion must equal 1, received -1',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { name: '   ' })),
      'INVALID_SCHEMA',
      'Document name must be a non-empty string',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { name: 99 })),
      'INVALID_SCHEMA',
      'Document name must be a non-empty string',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { precisionProfile: 'invalid' })),
      'INVALID_SCHEMA',
      'Document precisionProfile must be one of horology, machining, leather; received "invalid"',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { nextFeatureSequence: 0 })),
      'INVALID_SCHEMA',
      'Document nextFeatureSequence must be a positive integer, received 0',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { nextKindSequence: 'bad' })),
      'INVALID_SCHEMA',
      'Document nextKindSequence must be an object',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () =>
        migrateDocumentPayload(
          makeRawDoc([], { nextKindSequence: makeDefaultCounters({ sweep: 0 }) }),
        ),
      'INVALID_SCHEMA',
      'Document nextKindSequence.sweep must be a positive integer, received 0',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { features: 'nope' })),
      'INVALID_SCHEMA',
      'Document features must be an array',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { rollbackFeatureId: 'missing-id' })),
      'INVALID_SCHEMA',
      'Document rollbackFeatureId "missing-id" does not match any feature in the tree',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { rollbackFeatureId: '   ' })),
      'INVALID_SCHEMA',
      'Document rollbackFeatureId must be null or an existing feature id, received    ',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([], { rollbackFeatureId: 123 })),
      'INVALID_SCHEMA',
      'Document rollbackFeatureId must be null or an existing feature id, received 123',
      { sourceVersion: 1, targetVersion: 1 },
    );
  });

  it('validates feature node envelope fields (id, duplicate id, name, kind, visible, suppressed, params)', () => {
    const validBox = makeFeature('f1', 'box', { width: 10, depth: 10, height: 10 });

    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([null])),
      'INVALID_SCHEMA',
      'Document feature at index 0 must be an object',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([{ ...validBox, id: '   ' }])),
      'INVALID_SCHEMA',
      'Document feature at index 0 must have a non-empty string id',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([validBox, validBox])),
      'INVALID_SCHEMA',
      'Document contains duplicate feature id "f1"',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([{ ...validBox, name: '  ' }])),
      'INVALID_SCHEMA',
      'Feature "f1" must have a non-empty string name',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([{ ...validBox, kind: 'torus' }])),
      'INVALID_SCHEMA',
      'Feature "f1" has unsupported kind "torus"',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([{ ...validBox, visible: 'yes' }])),
      'INVALID_SCHEMA',
      'Feature "f1" must have a boolean visible flag',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([{ ...validBox, suppressed: 'no' }])),
      'INVALID_SCHEMA',
      'Feature "f1" suppressed flag must be a boolean when provided',
      { sourceVersion: 1, targetVersion: 1 },
    );
    expectMigrationError(
      () => migrateDocumentPayload(makeRawDoc([{ ...validBox, params: 'bad' }])),
      'INVALID_SCHEMA',
      'Feature "f1" params must be an object',
      { sourceVersion: 1, targetVersion: 1 },
    );
  });

  it('produces canonical key-sorted JSON output in serializeDocument', () => {
    const doc = migrateDocumentPayload(
      makeRawDoc([
        makeFeature('f1', 'box', {
          width: 10,
          origin: [-0, 2, 3],
          height: 30,
          depth: 20,
        }),
      ]),
    );
    const json = serializeDocument(doc);
    // Keys must be canonically sorted: "depth" < "height" < "origin" < "width"
    expect(json.indexOf('"depth"')).toBeLessThan(json.indexOf('"height"'));
    expect(json.indexOf('"height"')).toBeLessThan(json.indexOf('"origin"'));
    expect(json.indexOf('"origin"')).toBeLessThan(json.indexOf('"width"'));
    // Envelope keys sorted: "document" < "format" < "schemaVersion"
    const parsedEnvelope = JSON.parse(json) as Record<string, unknown>;
    expect(Object.keys(parsedEnvelope)).toEqual(['document', 'format', 'schemaVersion']);
    expect(json).not.toContain('-0');

    // Round-trip via deserializeDocument is byte-identical
    const roundTripped = deserializeDocument(json);
    expect(serializeDocument(roundTripped)).toBe(json);
  });

  it('round-trips every valid feature kind and enum variant cleanly', () => {
    const validFeatures: Record<string, unknown>[] = [
      makeFeature('f-box', 'box', { width: 10, depth: 20, height: 30, origin: [1, 2, 3] }),
      makeFeature('f-cyl', 'cylinder', { radius: 5, height: 12 }),
      makeFeature('f-sph', 'sphere', { radius: 8, origin: [0, 0, 0] }),
      makeFeature('f-sk-xy', 'sketch', {
        plane: { kind: 'origin', plane: 'XY' },
        entities: [
          { id: 'p1', kind: 'point', x: 0, y: 0, construction: false },
          { id: 'p2', kind: 'point', x: 10, y: 0, construction: false },
          { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
          { id: 'c1', kind: 'circle', centerPointId: 'p1', radius: 5, construction: true },
          { id: 'a1', kind: 'arc', centerPointId: 'p1', startPointId: 'p1', endPointId: 'p2', radius: 5, ccw: true, construction: false },
        ],
        constraints: [{ id: 'con1', kind: 'horizontal', lineId: 'l1' }],
      }),
      makeFeature('f-sk-xz', 'sketch', {
        plane: { kind: 'origin', plane: 'XZ' },
        entities: [],
        constraints: [],
      }),
      makeFeature('f-sk-yz', 'sketch', {
        plane: { kind: 'origin', plane: 'YZ' },
        entities: [],
        constraints: [],
      }),
      makeFeature('f-sk-datum', 'sketch', {
        plane: { kind: 'datumPlane', datumFeatureId: 'f-dp1' },
        entities: [],
        constraints: [],
      }),
      makeFeature('f-sk-face', 'sketch', {
        plane: { kind: 'planarFace', sourceFeatureId: 'f-box', face: makeFaceSelector() },
        entities: [],
        constraints: [],
      }),
      makeFeature('f-ext-1', 'extrude', {
        sketchFeatureId: 'f-sk-xy',
        operation: 'new',
        extent: { kind: 'blind', distance: 10, direction: 'normal' },
        profileIds: ['prof-0'],
      }),
      makeFeature('f-ext-2', 'extrude', {
        sketchFeatureId: 'f-sk-xy',
        operation: 'join',
        extent: { kind: 'blind', distance: 5, direction: 'reverse' },
        targetFeatureIds: ['f-box'],
      }),
      makeFeature('f-ext-3', 'extrude', {
        sketchFeatureId: 'f-sk-xy',
        operation: 'cut',
        extent: { kind: 'through', direction: 'normal' },
        targetFeatureIds: ['f-box'],
      }),
      makeFeature('f-ext-4', 'extrude', {
        sketchFeatureId: 'f-sk-xy',
        operation: 'intersect',
        extent: { kind: 'through', direction: 'reverse' },
        targetFeatureIds: ['f-box'],
      }),
      makeFeature('f-ext-5', 'extrude', {
        sketchFeatureId: 'f-sk-xy',
        operation: 'cut',
        extent: { kind: 'through', direction: 'both' },
        targetFeatureIds: ['f-box'],
      }),
      makeFeature('f-ext-6', 'extrude', {
        sketchFeatureId: 'f-sk-xy',
        operation: 'new',
        extent: { kind: 'symmetric', distance: 8 },
      }),
      makeFeature('f-rev-1', 'revolve', {
        sketchFeatureId: 'f-sk-xy',
        operation: 'new',
        direction: 'positive',
        angleRad: Math.PI,
        axis: { kind: 'sketchLine', entityId: 'l1' },
        profileIds: ['prof-0'],
      }),
      makeFeature('f-rev-2', 'revolve', {
        sketchFeatureId: 'f-sk-xy',
        operation: 'join',
        direction: 'negative',
        angleRad: Math.PI / 2,
        axis: { kind: 'datumAxis', datumFeatureId: 'f-da1' },
        targetFeatureIds: ['f-box'],
      }),
      makeFeature('f-rev-3', 'revolve', {
        sketchFeatureId: 'f-sk-xy',
        operation: 'cut',
        direction: 'symmetric',
        angleRad: Math.PI / 3,
        axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
        targetFeatureIds: ['f-box'],
      }),
      makeFeature('f-fillet', 'fillet', {
        targetFeatureId: 'f-box',
        edges: [makeEdgeSelector()],
        radius: 1,
        perEdgeRadii: [1.5],
      }),
      makeFeature('f-chamfer-1', 'chamfer', {
        targetFeatureId: 'f-box',
        edges: [makeEdgeSelector()],
        mode: { kind: 'symmetric', distance: 1 },
      }),
      makeFeature('f-chamfer-2', 'chamfer', {
        targetFeatureId: 'f-box',
        edges: [makeEdgeSelector()],
        mode: { kind: 'twoDistance', distance1: 1, distance2: 2 },
      }),
      makeFeature('f-chamfer-3', 'chamfer', {
        targetFeatureId: 'f-box',
        edges: [makeEdgeSelector()],
        mode: { kind: 'distanceAngle', distance: 1, angleRad: Math.PI / 4 },
      }),
      makeFeature('f-shell-1', 'shell', {
        targetFeatureId: 'f-box',
        facesToRemove: [makeFaceSelector()],
        thickness: 1.5,
        direction: 'inward',
        joinType: 'arc',
      }),
      makeFeature('f-shell-2', 'shell', {
        targetFeatureId: 'f-box',
        facesToRemove: [],
        thickness: 2,
        direction: 'outward',
        joinType: 'intersection',
      }),
      makeFeature('f-bool-1', 'boolean', {
        operation: 'union',
        baseFeatureId: 'f-box',
        toolFeatureIds: ['f-cyl'],
      }),
      makeFeature('f-bool-2', 'boolean', {
        operation: 'subtract',
        baseFeatureId: 'f-box',
        toolFeatureIds: ['f-cyl'],
      }),
      makeFeature('f-bool-3', 'boolean', {
        operation: 'intersect',
        baseFeatureId: 'f-box',
        toolFeatureIds: ['f-cyl'],
      }),
      makeFeature('f-dp1', 'datumPlane', {
        definition: { kind: 'offsetFromPlane', basePlane: { kind: 'origin', plane: 'XY' }, offset: 10 },
      }),
      makeFeature('f-dp2', 'datumPlane', {
        definition: { kind: 'throughThreePoints', p1: [0, 0, 0], p2: [10, 0, 0], p3: [0, 10, 0] },
      }),
      makeFeature('f-dp3', 'datumPlane', {
        definition: {
          kind: 'normalToEdgeAtParam',
          sourceFeatureId: 'f-box',
          edge: makeEdgeSelector(),
          normalizedParam: 0.5,
        },
      }),
      makeFeature('f-dp4', 'datumPlane', {
        definition: {
          kind: 'midPlane',
          planeA: { kind: 'origin', plane: 'XY' },
          planeB: { kind: 'origin', plane: 'XZ' },
        },
      }),
      makeFeature('f-da1', 'datumAxis', {
        definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 10] },
      }),
      makeFeature('f-da2', 'datumAxis', {
        definition: { kind: 'cylinderFaceAxis', sourceFeatureId: 'f-cyl', face: makeFaceSelector() },
      }),
      makeFeature('f-da3', 'datumAxis', {
        definition: {
          kind: 'planeIntersection',
          planeA: { kind: 'origin', plane: 'XY' },
          planeB: { kind: 'origin', plane: 'XZ' },
        },
      }),
      makeFeature('f-mirror-1', 'mirror', {
        targetFeatureId: 'f-box',
        plane: { kind: 'origin', plane: 'YZ' },
        operation: 'new',
      }),
      makeFeature('f-mirror-2', 'mirror', {
        targetFeatureId: 'f-box',
        plane: { kind: 'origin', plane: 'YZ' },
        operation: 'join',
      }),
      makeFeature('f-lp-1', 'linearPattern', {
        targetFeatureId: 'f-box',
        direction1: [1, 0, 0],
        spacing1: 20,
        count1: 2,
        direction2: [0, 1, 0],
        spacing2: 20,
        count2: 2,
        mode: 'bodies',
      }),
      makeFeature('f-lp-2', 'linearPattern', {
        targetFeatureId: 'f-box',
        direction1: [1, 0, 0],
        spacing1: 5,
        count1: 2,
        mode: 'fuse',
      }),
      makeFeature('f-cp-1', 'circularPattern', {
        targetFeatureId: 'f-box',
        axis: { kind: 'datumAxis', datumFeatureId: 'f-da1' },
        count: 4,
        spacing: { kind: 'equalFullCircle' },
        mode: 'bodies',
      }),
      makeFeature('f-cp-2', 'circularPattern', {
        targetFeatureId: 'f-box',
        axis: { kind: 'explicit3D', origin: [0, 0, 0], direction: [0, 0, 1] },
        count: 3,
        spacing: { kind: 'totalSpan', totalAngleRad: Math.PI },
        mode: 'fuse',
      }),
      makeFeature('f-cp-3', 'circularPattern', {
        targetFeatureId: 'f-box',
        axis: { kind: 'datumAxis', datumFeatureId: 'f-da1' },
        count: 3,
        spacing: { kind: 'stepAngle', stepAngleRad: Math.PI / 6 },
        mode: 'bodies',
      }),
      makeFeature('f-loft', 'loft', {
        sections: [{ sketchFeatureId: 'f-sk-xy' }, { sketchFeatureId: 'f-sk-xz' }],
        startVertex: [0, 0, 0],
        endVertex: [0, 0, 20],
        operation: 'join',
        targetFeatureIds: ['f-box'],
      }),
      makeFeature('f-sweep-1', 'sweep', {
        profileSketchFeatureId: 'f-sk-xy',
        spine: { kind: 'sketchEntities', sketchFeatureId: 'f-sk-xz', entityIds: ['l1'] },
        mode: 'fixed',
        transitionMode: 'transformed',
        law: { kind: 'none' },
        operation: 'new',
      }),
      makeFeature('f-sweep-2', 'sweep', {
        profileSketchFeatureId: 'f-sk-xy',
        spine: { kind: 'solidEdges', sourceFeatureId: 'f-box', edges: [makeEdgeSelector()] },
        mode: 'frenet',
        transitionMode: 'rightCorner',
        law: { kind: 'linear', endFactor: 0.5 },
        operation: 'join',
        targetFeatureIds: ['f-box'],
      }),
      makeFeature('f-sweep-3', 'sweep', {
        profileSketchFeatureId: 'f-sk-xy',
        spine: { kind: 'sketchEntities', sketchFeatureId: 'f-sk-xz' },
        mode: 'fixedUp',
        up: [0, 0, 1],
        transitionMode: 'roundCorner',
        law: { kind: 'sCurve', endFactor: 1.5 },
      }),
      makeFeature('f-sweep-4', 'sweep', {
        profileSketchFeatureId: 'f-sk-xy',
        spine: { kind: 'sketchEntities', sketchFeatureId: 'f-sk-xz' },
        mode: 'parallel',
      }),
    ];

    const doc = migrateDocumentPayload(makeRawDoc(validFeatures));
    expect(doc.features).toHaveLength(validFeatures.length);
    const json = serializeDocument(doc);
    const reloaded = deserializeDocument(json);
    expect(reloaded.features).toHaveLength(validFeatures.length);
  });

  it('rejects every malformed feature parameter runtime shape across all 17 kinds with exact messages', () => {
    const cases: readonly {
      readonly label: string;
      readonly feature: Record<string, unknown>;
      readonly expectedDetail: string;
    }[] = [
      // Primitives
      {
        label: 'box origin non-array',
        feature: makeFeature('b1', 'box', { width: 10, depth: 10, height: 10, origin: 'bad' }),
        expectedDetail: 'Feature "b1" (box) has invalid parameters: Feature "b1" origin must be a 3-element coordinate tuple',
      },
      {
        label: 'sphere origin length 2',
        feature: makeFeature('s1', 'sphere', { radius: 5, origin: [1, 2] }),
        expectedDetail: 'Feature "s1" (sphere) has invalid parameters: Feature "s1" origin must be a 3-element coordinate tuple',
      },

      // Sketch & assertPlaneRefShape
      {
        label: 'sketch plane not object',
        feature: makeFeature('sk1', 'sketch', { plane: 'XY', entities: [], constraints: [] }),
        expectedDetail: 'Feature "sk1" (sketch) has invalid parameters: Sketch "sk1" plane reference must be an object',
      },
      {
        label: 'sketch origin plane invalid',
        feature: makeFeature('sk1', 'sketch', { plane: { kind: 'origin', plane: 'AB' }, entities: [], constraints: [] }),
        expectedDetail: 'Sketch "sk1" origin plane must be one of XY, XZ, YZ',
      },
      {
        label: 'sketch datumPlane bad id',
        feature: makeFeature('sk1', 'sketch', { plane: { kind: 'datumPlane', datumFeatureId: 99 }, entities: [], constraints: [] }),
        expectedDetail: 'Sketch "sk1" datumPlane reference requires string datumFeatureId',
      },
      {
        label: 'sketch planarFace bad sourceFeatureId',
        feature: makeFeature('sk1', 'sketch', { plane: { kind: 'planarFace', sourceFeatureId: 99, face: {} }, entities: [], constraints: [] }),
        expectedDetail: 'Sketch "sk1" planarFace reference requires sourceFeatureId and face',
      },
      {
        label: 'sketch planarFace bad face',
        feature: makeFeature('sk1', 'sketch', { plane: { kind: 'planarFace', sourceFeatureId: 'b1', face: 'bad' }, entities: [], constraints: [] }),
        expectedDetail: 'Sketch "sk1" planarFace reference requires sourceFeatureId and face',
      },
      {
        label: 'sketch invalid plane kind',
        feature: makeFeature('sk1', 'sketch', { plane: { kind: 'magic' }, entities: [], constraints: [] }),
        expectedDetail: 'Sketch "sk1" has invalid plane reference kind "magic"',
      },
      {
        label: 'sketch entities not array',
        feature: makeFeature('sk1', 'sketch', { plane: { kind: 'origin', plane: 'XY' }, entities: 'no', constraints: [] }),
        expectedDetail: 'Sketch "sk1" requires entities and constraints arrays',
      },
      {
        label: 'sketch constraints not array',
        feature: makeFeature('sk1', 'sketch', { plane: { kind: 'origin', plane: 'XY' }, entities: [], constraints: 'no' }),
        expectedDetail: 'Sketch "sk1" requires entities and constraints arrays',
      },
      {
        label: 'sketch invalid entity non-object',
        feature: makeFeature('sk1', 'sketch', { plane: { kind: 'origin', plane: 'XY' }, entities: ['bad'], constraints: [] }),
        expectedDetail: 'Sketch "sk1" contains an invalid sketch entity',
      },
      {
        label: 'sketch invalid entity bad kind',
        feature: makeFeature('sk1', 'sketch', {
          plane: { kind: 'origin', plane: 'XY' },
          entities: [{ id: 'e1', kind: 'spline', construction: false }],
          constraints: [],
        }),
        expectedDetail: 'Sketch "sk1" contains an invalid sketch entity',
      },
      {
        label: 'sketch invalid entity bad id',
        feature: makeFeature('sk1', 'sketch', {
          plane: { kind: 'origin', plane: 'XY' },
          entities: [{ id: 123, kind: 'point', construction: false }],
          constraints: [],
        }),
        expectedDetail: 'Sketch "sk1" contains an invalid sketch entity',
      },
      {
        label: 'sketch invalid entity bad construction',
        feature: makeFeature('sk1', 'sketch', {
          plane: { kind: 'origin', plane: 'XY' },
          entities: [{ id: 'e1', kind: 'point', construction: 'no' }],
          constraints: [],
        }),
        expectedDetail: 'Sketch "sk1" contains an invalid sketch entity',
      },
      {
        label: 'sketch invalid constraint non-object',
        feature: makeFeature('sk1', 'sketch', { plane: { kind: 'origin', plane: 'XY' }, entities: [], constraints: [null] }),
        expectedDetail: 'Sketch "sk1" contains an invalid sketch constraint',
      },
      {
        label: 'sketch invalid constraint bad id',
        feature: makeFeature('sk1', 'sketch', {
          plane: { kind: 'origin', plane: 'XY' },
          entities: [],
          constraints: [{ id: 1, kind: 'fixed' }],
        }),
        expectedDetail: 'Sketch "sk1" contains an invalid sketch constraint',
      },
      {
        label: 'sketch invalid constraint bad kind',
        feature: makeFeature('sk1', 'sketch', {
          plane: { kind: 'origin', plane: 'XY' },
          entities: [],
          constraints: [{ id: 'c1', kind: 99 }],
        }),
        expectedDetail: 'Sketch "sk1" contains an invalid sketch constraint',
      },

      // Extrude
      {
        label: 'extrude bad sketchFeatureId',
        feature: makeFeature('e1', 'extrude', { sketchFeatureId: 123, operation: 'new', extent: { kind: 'symmetric', distance: 5 } }),
        expectedDetail: 'Extrude "e1" requires string sketchFeatureId',
      },
      {
        label: 'extrude bad operation',
        feature: makeFeature('e1', 'extrude', { sketchFeatureId: 'sk1', operation: 'merge', extent: { kind: 'symmetric', distance: 5 } }),
        expectedDetail: 'Extrude "e1" has invalid boolean operation',
      },
      {
        label: 'extrude missing extent',
        feature: makeFeature('e1', 'extrude', { sketchFeatureId: 'sk1', operation: 'new', extent: null }),
        expectedDetail: 'Extrude "e1" requires an extent object',
      },
      {
        label: 'extrude blind bad direction',
        feature: makeFeature('e1', 'extrude', { sketchFeatureId: 'sk1', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'both' } }),
        expectedDetail: 'Extrude "e1" blind extent has invalid direction',
      },
      {
        label: 'extrude through bad direction',
        feature: makeFeature('e1', 'extrude', { sketchFeatureId: 'sk1', operation: 'new', extent: { kind: 'through', direction: 'sideways' } }),
        expectedDetail: 'Extrude "e1" through extent has invalid direction',
      },
      {
        label: 'extrude invalid extent kind',
        feature: makeFeature('e1', 'extrude', { sketchFeatureId: 'sk1', operation: 'new', extent: { kind: 'upToFace' } }),
        expectedDetail: 'Extrude "e1" has invalid extent kind "upToFace"',
      },
      {
        label: 'extrude bad profileIds non-array',
        feature: makeFeature('e1', 'extrude', { sketchFeatureId: 'sk1', operation: 'new', extent: { kind: 'symmetric', distance: 5 }, profileIds: 'p0' }),
        expectedDetail: 'Extrude "e1" profileIds must be an array of strings',
      },
      {
        label: 'extrude bad targetFeatureIds element',
        feature: makeFeature('e1', 'extrude', { sketchFeatureId: 'sk1', operation: 'new', extent: { kind: 'symmetric', distance: 5 }, targetFeatureIds: ['ok', 42] }),
        expectedDetail: 'Extrude "e1" targetFeatureIds must be an array of strings',
      },

      // Revolve
      {
        label: 'revolve bad sketchFeatureId',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 1, operation: 'new', direction: 'positive', angleRad: 1, axis: { kind: 'sketchLine', entityId: 'l1' } }),
        expectedDetail: 'Revolve "r1" requires string sketchFeatureId',
      },
      {
        label: 'revolve bad operation',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 'sk1', operation: 'bad', direction: 'positive', angleRad: 1, axis: { kind: 'sketchLine', entityId: 'l1' } }),
        expectedDetail: 'Revolve "r1" has invalid boolean operation',
      },
      {
        label: 'revolve bad direction',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 'sk1', operation: 'new', direction: 'both', angleRad: 1, axis: { kind: 'sketchLine', entityId: 'l1' } }),
        expectedDetail: 'Revolve "r1" has invalid direction',
      },
      {
        label: 'revolve missing axis',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 'sk1', operation: 'new', direction: 'positive', angleRad: 1, axis: null }),
        expectedDetail: 'Revolve "r1" requires an axis object',
      },
      {
        label: 'revolve sketchLine bad entityId',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 'sk1', operation: 'new', direction: 'positive', angleRad: 1, axis: { kind: 'sketchLine', entityId: 9 } }),
        expectedDetail: 'Revolve "r1" sketchLine axis requires string entityId',
      },
      {
        label: 'revolve datumAxis bad datumFeatureId',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 'sk1', operation: 'new', direction: 'positive', angleRad: 1, axis: { kind: 'datumAxis', datumFeatureId: 9 } }),
        expectedDetail: 'Revolve "r1" datumAxis requires string datumFeatureId',
      },
      {
        label: 'revolve explicit2D bad point',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 'sk1', operation: 'new', direction: 'positive', angleRad: 1, axis: { kind: 'explicit2D', point: [0, 0, 0], direction: [0, 1] } }),
        expectedDetail: 'Revolve "r1" axis.point must be a 2-element coordinate tuple',
      },
      {
        label: 'revolve explicit2D bad direction',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 'sk1', operation: 'new', direction: 'positive', angleRad: 1, axis: { kind: 'explicit2D', point: [0, 0], direction: 'up' } }),
        expectedDetail: 'Revolve "r1" axis.direction must be a 2-element coordinate tuple',
      },
      {
        label: 'revolve invalid axis kind',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 'sk1', operation: 'new', direction: 'positive', angleRad: 1, axis: { kind: 'weird' } }),
        expectedDetail: 'Revolve "r1" has invalid axis kind "weird"',
      },
      {
        label: 'revolve bad profileIds',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 'sk1', operation: 'new', direction: 'positive', angleRad: 1, axis: { kind: 'sketchLine', entityId: 'l1' }, profileIds: [1] }),
        expectedDetail: 'Revolve "r1" profileIds must be an array of strings',
      },
      {
        label: 'revolve bad targetFeatureIds',
        feature: makeFeature('r1', 'revolve', { sketchFeatureId: 'sk1', operation: 'new', direction: 'positive', angleRad: 1, axis: { kind: 'sketchLine', entityId: 'l1' }, targetFeatureIds: 'b1' }),
        expectedDetail: 'Revolve "r1" targetFeatureIds must be an array of strings',
      },

      // Fillet
      {
        label: 'fillet bad targetFeatureId',
        feature: makeFeature('fil1', 'fillet', { targetFeatureId: 9, edges: [], radius: 1 }),
        expectedDetail: 'Fillet "fil1" requires targetFeatureId and edges array',
      },
      {
        label: 'fillet bad edges',
        feature: makeFeature('fil1', 'fillet', { targetFeatureId: 'b1', edges: 'no', radius: 1 }),
        expectedDetail: 'Fillet "fil1" requires targetFeatureId and edges array',
      },
      {
        label: 'fillet bad perEdgeRadii',
        feature: makeFeature('fil1', 'fillet', { targetFeatureId: 'b1', edges: [makeEdgeSelector()], radius: 1, perEdgeRadii: 'no' }),
        expectedDetail: 'Fillet "fil1" perEdgeRadii must be an array',
      },

      // Chamfer
      {
        label: 'chamfer bad targetFeatureId',
        feature: makeFeature('ch1', 'chamfer', { targetFeatureId: 1, edges: [], mode: { kind: 'symmetric', distance: 1 } }),
        expectedDetail: 'Chamfer "ch1" requires targetFeatureId and edges array',
      },
      {
        label: 'chamfer bad edges',
        feature: makeFeature('ch1', 'chamfer', { targetFeatureId: 'b1', edges: null, mode: { kind: 'symmetric', distance: 1 } }),
        expectedDetail: 'Chamfer "ch1" requires targetFeatureId and edges array',
      },
      {
        label: 'chamfer invalid mode',
        feature: makeFeature('ch1', 'chamfer', { targetFeatureId: 'b1', edges: [makeEdgeSelector()], mode: { kind: 'bevel' } }),
        expectedDetail: 'Chamfer "ch1" has invalid chamfer mode',
      },

      // Shell
      {
        label: 'shell bad targetFeatureId',
        feature: makeFeature('sh1', 'shell', { targetFeatureId: 1, facesToRemove: [], thickness: 1, direction: 'inward' }),
        expectedDetail: 'Shell "sh1" requires targetFeatureId and facesToRemove array',
      },
      {
        label: 'shell bad facesToRemove',
        feature: makeFeature('sh1', 'shell', { targetFeatureId: 'b1', facesToRemove: 'bad', thickness: 1, direction: 'inward' }),
        expectedDetail: 'Shell "sh1" requires targetFeatureId and facesToRemove array',
      },
      {
        label: 'shell bad direction',
        feature: makeFeature('sh1', 'shell', { targetFeatureId: 'b1', facesToRemove: [], thickness: 1, direction: 'both' }),
        expectedDetail: 'Shell "sh1" has invalid direction',
      },
      {
        label: 'shell bad joinType',
        feature: makeFeature('sh1', 'shell', { targetFeatureId: 'b1', facesToRemove: [], thickness: 1, direction: 'inward', joinType: 'miter' }),
        expectedDetail: 'Shell "sh1" has invalid joinType',
      },

      // Boolean
      {
        label: 'boolean bad operation',
        feature: makeFeature('bo1', 'boolean', { operation: 'xor', baseFeatureId: 'b1', toolFeatureIds: ['b2'] }),
        expectedDetail: 'Boolean "bo1" has invalid operation',
      },
      {
        label: 'boolean bad baseFeatureId',
        feature: makeFeature('bo1', 'boolean', { operation: 'union', baseFeatureId: 9, toolFeatureIds: ['b2'] }),
        expectedDetail: 'Boolean "bo1" requires string baseFeatureId',
      },
      {
        label: 'boolean bad toolFeatureIds non-array',
        feature: makeFeature('bo1', 'boolean', { operation: 'union', baseFeatureId: 'b1', toolFeatureIds: 'b2' }),
        expectedDetail: 'Boolean "bo1" requires string[] toolFeatureIds',
      },
      {
        label: 'boolean bad toolFeatureIds element',
        feature: makeFeature('bo1', 'boolean', { operation: 'union', baseFeatureId: 'b1', toolFeatureIds: ['b2', 9] }),
        expectedDetail: 'Boolean "bo1" requires string[] toolFeatureIds',
      },

      // DatumPlane
      {
        label: 'datumPlane missing definition',
        feature: makeFeature('dp1', 'datumPlane', { definition: null }),
        expectedDetail: 'DatumPlane "dp1" requires a definition object',
      },
      {
        label: 'datumPlane offsetFromPlane bad basePlane',
        feature: makeFeature('dp1', 'datumPlane', { definition: { kind: 'offsetFromPlane', basePlane: 'XY', offset: 5 } }),
        expectedDetail: 'DatumPlane "dp1" plane reference must be an object',
      },
      {
        label: 'datumPlane throughThreePoints bad p1/p2/p3',
        feature: makeFeature('dp1', 'datumPlane', { definition: { kind: 'throughThreePoints', p1: [0, 0], p2: [1, 0, 0], p3: [0, 1, 0] } }),
        expectedDetail: 'DatumPlane "dp1" p1 must be a 3-element coordinate tuple',
      },
      {
        label: 'datumPlane throughThreePoints bad p2',
        feature: makeFeature('dp1', 'datumPlane', { definition: { kind: 'throughThreePoints', p1: [0, 0, 0], p2: 'bad', p3: [0, 1, 0] } }),
        expectedDetail: 'DatumPlane "dp1" p2 must be a 3-element coordinate tuple',
      },
      {
        label: 'datumPlane throughThreePoints bad p3',
        feature: makeFeature('dp1', 'datumPlane', { definition: { kind: 'throughThreePoints', p1: [0, 0, 0], p2: [1, 0, 0], p3: [0] } }),
        expectedDetail: 'DatumPlane "dp1" p3 must be a 3-element coordinate tuple',
      },
      {
        label: 'datumPlane normalToEdgeAtParam bad sourceFeatureId',
        feature: makeFeature('dp1', 'datumPlane', { definition: { kind: 'normalToEdgeAtParam', sourceFeatureId: 1, edge: makeEdgeSelector(), normalizedParam: 0.5 } }),
        expectedDetail: 'DatumPlane "dp1" normalToEdgeAtParam requires sourceFeatureId and edge',
      },
      {
        label: 'datumPlane normalToEdgeAtParam bad edge',
        feature: makeFeature('dp1', 'datumPlane', { definition: { kind: 'normalToEdgeAtParam', sourceFeatureId: 'b1', edge: 'bad', normalizedParam: 0.5 } }),
        expectedDetail: 'DatumPlane "dp1" normalToEdgeAtParam requires sourceFeatureId and edge',
      },
      {
        label: 'datumPlane midPlane bad planeA',
        feature: makeFeature('dp1', 'datumPlane', { definition: { kind: 'midPlane', planeA: null, planeB: { kind: 'origin', plane: 'XY' } } }),
        expectedDetail: 'DatumPlane "dp1" planeA plane reference must be an object',
      },
      {
        label: 'datumPlane midPlane bad planeB',
        feature: makeFeature('dp1', 'datumPlane', { definition: { kind: 'midPlane', planeA: { kind: 'origin', plane: 'XY' }, planeB: null } }),
        expectedDetail: 'DatumPlane "dp1" planeB plane reference must be an object',
      },
      {
        label: 'datumPlane invalid definition kind',
        feature: makeFeature('dp1', 'datumPlane', { definition: { kind: 'tangent' } }),
        expectedDetail: 'DatumPlane "dp1" has invalid definition kind "tangent"',
      },

      // DatumAxis
      {
        label: 'datumAxis missing definition',
        feature: makeFeature('da1', 'datumAxis', { definition: 'bad' }),
        expectedDetail: 'DatumAxis "da1" requires a definition object',
      },
      {
        label: 'datumAxis twoPoints bad start',
        feature: makeFeature('da1', 'datumAxis', { definition: { kind: 'twoPoints', start: [0, 0], end: [1, 0, 0] } }),
        expectedDetail: 'DatumAxis "da1" start must be a 3-element coordinate tuple',
      },
      {
        label: 'datumAxis twoPoints bad end',
        feature: makeFeature('da1', 'datumAxis', { definition: { kind: 'twoPoints', start: [0, 0, 0], end: [1, 0] } }),
        expectedDetail: 'DatumAxis "da1" end must be a 3-element coordinate tuple',
      },
      {
        label: 'datumAxis cylinderFaceAxis bad sourceFeatureId',
        feature: makeFeature('da1', 'datumAxis', { definition: { kind: 'cylinderFaceAxis', sourceFeatureId: 1, face: makeFaceSelector() } }),
        expectedDetail: 'DatumAxis "da1" cylinderFaceAxis requires sourceFeatureId and face',
      },
      {
        label: 'datumAxis cylinderFaceAxis bad face',
        feature: makeFeature('da1', 'datumAxis', { definition: { kind: 'cylinderFaceAxis', sourceFeatureId: 'c1', face: null } }),
        expectedDetail: 'DatumAxis "da1" cylinderFaceAxis requires sourceFeatureId and face',
      },
      {
        label: 'datumAxis planeIntersection bad planeA',
        feature: makeFeature('da1', 'datumAxis', { definition: { kind: 'planeIntersection', planeA: null, planeB: { kind: 'origin', plane: 'XY' } } }),
        expectedDetail: 'DatumAxis "da1" planeA plane reference must be an object',
      },
      {
        label: 'datumAxis planeIntersection bad planeB',
        feature: makeFeature('da1', 'datumAxis', { definition: { kind: 'planeIntersection', planeA: { kind: 'origin', plane: 'XY' }, planeB: null } }),
        expectedDetail: 'DatumAxis "da1" planeB plane reference must be an object',
      },
      {
        label: 'datumAxis invalid definition kind',
        feature: makeFeature('da1', 'datumAxis', { definition: { kind: 'curveTangent' } }),
        expectedDetail: 'DatumAxis "da1" has invalid definition kind "curveTangent"',
      },

      // Mirror
      {
        label: 'mirror bad targetFeatureId',
        feature: makeFeature('m1', 'mirror', { targetFeatureId: 9, plane: { kind: 'origin', plane: 'XY' } }),
        expectedDetail: 'Mirror "m1" requires string targetFeatureId',
      },
      {
        label: 'mirror bad plane',
        feature: makeFeature('m1', 'mirror', { targetFeatureId: 'b1', plane: 'XY' }),
        expectedDetail: 'Mirror "m1" plane reference must be an object',
      },
      {
        label: 'mirror bad operation',
        feature: makeFeature('m1', 'mirror', { targetFeatureId: 'b1', plane: { kind: 'origin', plane: 'XY' }, operation: 'cut' }),
        expectedDetail: 'Mirror "m1" has invalid operation',
      },

      // LinearPattern
      {
        label: 'linearPattern bad targetFeatureId',
        feature: makeFeature('lp1', 'linearPattern', { targetFeatureId: 1, direction1: [1, 0, 0], spacing1: 10, count1: 2, mode: 'bodies' }),
        expectedDetail: 'LinearPattern "lp1" requires string targetFeatureId',
      },
      {
        label: 'linearPattern bad direction1',
        feature: makeFeature('lp1', 'linearPattern', { targetFeatureId: 'b1', direction1: [1, 0], spacing1: 10, count1: 2, mode: 'bodies' }),
        expectedDetail: 'LinearPattern "lp1" direction1 must be a 3-element coordinate tuple',
      },
      {
        label: 'linearPattern bad direction2',
        feature: makeFeature('lp1', 'linearPattern', { targetFeatureId: 'b1', direction1: [1, 0, 0], direction2: [0, 1], spacing1: 10, count1: 2, mode: 'bodies' }),
        expectedDetail: 'LinearPattern "lp1" direction2 must be a 3-element coordinate tuple',
      },
      {
        label: 'linearPattern bad mode',
        feature: makeFeature('lp1', 'linearPattern', { targetFeatureId: 'b1', direction1: [1, 0, 0], spacing1: 10, count1: 2, mode: 'merge' }),
        expectedDetail: 'LinearPattern "lp1" has invalid mode',
      },

      // CircularPattern
      {
        label: 'circularPattern bad targetFeatureId',
        feature: makeFeature('cp1', 'circularPattern', { targetFeatureId: 1, mode: 'bodies', count: 3, axis: { kind: 'datumAxis', datumFeatureId: 'da1' }, spacing: { kind: 'equalFullCircle' } }),
        expectedDetail: 'CircularPattern "cp1" requires string targetFeatureId',
      },
      {
        label: 'circularPattern bad mode',
        feature: makeFeature('cp1', 'circularPattern', { targetFeatureId: 'b1', mode: 'bad', count: 3, axis: { kind: 'datumAxis', datumFeatureId: 'da1' }, spacing: { kind: 'equalFullCircle' } }),
        expectedDetail: 'CircularPattern "cp1" has invalid mode',
      },
      {
        label: 'circularPattern missing axis',
        feature: makeFeature('cp1', 'circularPattern', { targetFeatureId: 'b1', mode: 'bodies', count: 3, axis: null, spacing: { kind: 'equalFullCircle' } }),
        expectedDetail: 'CircularPattern "cp1" requires an axis object',
      },
      {
        label: 'circularPattern datumAxis bad id',
        feature: makeFeature('cp1', 'circularPattern', { targetFeatureId: 'b1', mode: 'bodies', count: 3, axis: { kind: 'datumAxis', datumFeatureId: 9 }, spacing: { kind: 'equalFullCircle' } }),
        expectedDetail: 'CircularPattern "cp1" datumAxis requires string datumFeatureId',
      },
      {
        label: 'circularPattern explicit3D bad origin',
        feature: makeFeature('cp1', 'circularPattern', { targetFeatureId: 'b1', mode: 'bodies', count: 3, axis: { kind: 'explicit3D', origin: [0, 0], direction: [0, 0, 1] }, spacing: { kind: 'equalFullCircle' } }),
        expectedDetail: 'CircularPattern "cp1" axis.origin must be a 3-element coordinate tuple',
      },
      {
        label: 'circularPattern explicit3D bad direction',
        feature: makeFeature('cp1', 'circularPattern', { targetFeatureId: 'b1', mode: 'bodies', count: 3, axis: { kind: 'explicit3D', origin: [0, 0, 0], direction: [0, 1] }, spacing: { kind: 'equalFullCircle' } }),
        expectedDetail: 'CircularPattern "cp1" axis.direction must be a 3-element coordinate tuple',
      },
      {
        label: 'circularPattern invalid axis kind',
        feature: makeFeature('cp1', 'circularPattern', { targetFeatureId: 'b1', mode: 'bodies', count: 3, axis: { kind: 'sketchLine' }, spacing: { kind: 'equalFullCircle' } }),
        expectedDetail: 'CircularPattern "cp1" has invalid axis kind',
      },
      {
        label: 'circularPattern invalid spacing',
        feature: makeFeature('cp1', 'circularPattern', { targetFeatureId: 'b1', mode: 'bodies', count: 3, axis: { kind: 'datumAxis', datumFeatureId: 'da1' }, spacing: { kind: 'arbitrary' } }),
        expectedDetail: 'CircularPattern "cp1" has invalid spacing',
      },

      // Loft
      {
        label: 'loft sections not array',
        feature: makeFeature('lo1', 'loft', { sections: 'bad' }),
        expectedDetail: 'Loft "lo1" requires sections array',
      },
      {
        label: 'loft invalid section item',
        feature: makeFeature('lo1', 'loft', { sections: [{ sketchFeatureId: 1 }] }),
        expectedDetail: 'Loft "lo1" contains an invalid section reference',
      },
      {
        label: 'loft bad startVertex',
        feature: makeFeature('lo1', 'loft', { sections: [{ sketchFeatureId: 'sk1' }], startVertex: [0, 0] }),
        expectedDetail: 'Loft "lo1" startVertex must be a 3-element coordinate tuple',
      },
      {
        label: 'loft bad endVertex',
        feature: makeFeature('lo1', 'loft', { sections: [{ sketchFeatureId: 'sk1' }], endVertex: [0, 0] }),
        expectedDetail: 'Loft "lo1" endVertex must be a 3-element coordinate tuple',
      },
      {
        label: 'loft bad operation',
        feature: makeFeature('lo1', 'loft', { sections: [{ sketchFeatureId: 'sk1' }, { sketchFeatureId: 'sk2' }], operation: 'bad' }),
        expectedDetail: 'Loft "lo1" has invalid boolean operation',
      },
      {
        label: 'loft bad targetFeatureIds',
        feature: makeFeature('lo1', 'loft', { sections: [{ sketchFeatureId: 'sk1' }, { sketchFeatureId: 'sk2' }], targetFeatureIds: [1] }),
        expectedDetail: 'Loft "lo1" targetFeatureIds must be an array of strings',
      },

      // Sweep
      {
        label: 'sweep bad profileSketchFeatureId',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 9, spine: { kind: 'sketchEntities', sketchFeatureId: 'sk2' } }),
        expectedDetail: 'Sweep "sw1" requires string profileSketchFeatureId',
      },
      {
        label: 'sweep missing spine',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: null }),
        expectedDetail: 'Sweep "sw1" requires a spine object',
      },
      {
        label: 'sweep sketchEntities bad sketchFeatureId',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'sketchEntities', sketchFeatureId: 9 } }),
        expectedDetail: 'Sweep "sw1" sketchEntities spine requires string sketchFeatureId',
      },
      {
        label: 'sweep sketchEntities bad entityIds',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk2', entityIds: [1] } }),
        expectedDetail: 'Sweep "sw1" spine.entityIds must be an array of strings',
      },
      {
        label: 'sweep solidEdges bad sourceFeatureId',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'solidEdges', sourceFeatureId: 9, edges: [] } }),
        expectedDetail: 'Sweep "sw1" solidEdges spine requires sourceFeatureId and edges',
      },
      {
        label: 'sweep solidEdges bad edges',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'solidEdges', sourceFeatureId: 'b1', edges: 'no' } }),
        expectedDetail: 'Sweep "sw1" solidEdges spine requires sourceFeatureId and edges',
      },
      {
        label: 'sweep invalid spine kind',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'helix' } }),
        expectedDetail: 'Sweep "sw1" has invalid spine kind',
      },
      {
        label: 'sweep bad mode',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk2' }, mode: 'twist' }),
        expectedDetail: 'Sweep "sw1" has invalid mode',
      },
      {
        label: 'sweep bad up',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk2' }, up: [0, 1] }),
        expectedDetail: 'Sweep "sw1" up must be a 3-element coordinate tuple',
      },
      {
        label: 'sweep bad transitionMode',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk2' }, transitionMode: 'sharp' }),
        expectedDetail: 'Sweep "sw1" has invalid transitionMode',
      },
      {
        label: 'sweep bad law non-object',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk2' }, law: 'linear' }),
        expectedDetail: 'Sweep "sw1" has invalid law',
      },
      {
        label: 'sweep bad law unknown kind',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk2' }, law: { kind: 'cubic' } }),
        expectedDetail: 'Sweep "sw1" has invalid law',
      },
      {
        label: 'sweep bad operation',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk2' }, operation: 'xor' }),
        expectedDetail: 'Sweep "sw1" has invalid boolean operation',
      },
      {
        label: 'sweep bad targetFeatureIds',
        feature: makeFeature('sw1', 'sweep', { profileSketchFeatureId: 'sk1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk2' }, targetFeatureIds: [7] }),
        expectedDetail: 'Sweep "sw1" targetFeatureIds must be an array of strings',
      },
    ];

    for (const c of cases) {
      const err = expectMigrationError(
        () => migrateDocumentPayload(makeRawDoc([c.feature])),
        'INVALID_SCHEMA',
        c.expectedDetail,
        { sourceVersion: 1, targetVersion: 1, hasCause: true },
      );
      expect(err.cause, `Expected RangeError cause for case "${c.label}"`).toBeInstanceOf(RangeError);
    }
  });
});

// ============================================================================
// 5. src/topology/topology-naming.ts
// ============================================================================

describe('Mutation Hardening: topology-naming.ts', () => {
  it('constructs TopologyOperationError with exact name and defensive copies', () => {
    const indices = [1, 2];
    const tags = ['e1', 'e2'];
    const err = new TopologyOperationError('FAULTY_EDGES', 'bad edges', {
      faultyEdgeIndices: indices,
      faultyEdgeTags: tags,
      featureId: 'feat-7',
    });
    indices.push(99);
    tags.push('mutated');
    expect(err.name).toBe('TopologyOperationError');
    expect(err.code).toBe('FAULTY_EDGES');
    expect(err.featureId).toBe('feat-7');
    expect(err.faultyEdgeIndices).toEqual([1, 2]);
    expect(err.faultyEdgeTags).toEqual(['e1', 'e2']);
  });

  it('compares 3D vectors lexicographically with exact tie-tolerance boundaries', () => {
    // Positive values where a < b kills a[i] + b[i] mutations (since a-b < 0 while a+b > 0)
    expect(compareVec3Lex([1, 2, 3], [2, 2, 3])).toBeLessThan(0);
    expect(compareVec3Lex([2, 2, 3], [1, 2, 3])).toBeGreaterThan(0);
    // Exact tie boundary on X falls through to Y (0 + 1e-5 === 1e-5 exact in IEEE-754)
    expect(compareVec3Lex([0, 2, 3], [1e-5, 3, 3], 1e-5)).toBeLessThan(0);
    expect(compareVec3Lex([0, 3, 3], [1e-5, 2, 3], 1e-5)).toBeGreaterThan(0);
    // Exact tie boundary on X and Y falls through to Z
    expect(compareVec3Lex([0, 0, 3], [1e-5, 1e-5, 4], 1e-5)).toBeLessThan(0);
    expect(compareVec3Lex([0, 0, 4], [1e-5, 1e-5, 3], 1e-5)).toBeGreaterThan(0);
    // Exact tie on all 3 axes returns 0
    expect(compareVec3Lex([0, 0, 0], [1e-5, 1e-5, 1e-5], 1e-5)).toBe(0);
  });

  it('parses run-length encoded indexed evolution arrays including truncated edges', () => {
    expect(parseIndexedEvolution([])).toEqual([]);
    // Truncated 2-element header is ignored (kills cursor + 2 <= data.length)
    expect(parseIndexedEvolution([0, 1])).toEqual([]);
    // Exact 3-element header with count 0
    expect(parseIndexedEvolution([0, 1, 0])).toEqual([{ inputIdx: 0, sourcePos: 1, targets: [] }]);
    // Normal multi-target entry + truncated trailing target pair (kills cursor + 1 <= data.length)
    const parsed = parseIndexedEvolution([0, 2, 2, TOP_ABS_FACE, 5, TOP_ABS_EDGE, 9, 1, 3, 2, TOP_ABS_FACE, 7, TOP_ABS_EDGE]);
    expect(parsed).toEqual([
      {
        inputIdx: 0,
        sourcePos: 2,
        targets: [
          { kind: TOP_ABS_FACE, resultPos: 5 },
          { kind: TOP_ABS_EDGE, resultPos: 9 },
        ],
      },
      {
        inputIdx: 1,
        sourcePos: 3,
        targets: [{ kind: TOP_ABS_FACE, resultPos: 7 }],
      },
    ]);
  });

  it('derives canonical edge tags for shared, duplicate-adj, seam, boundary, orphan, and tie-broken edges', () => {
    const faceTags = ['f:A', 'f:B'];
    const edges: RawEdgeDescriptor[] = [
      // Two edges between same faces [0,1] in REVERSE midpoint order to verify sorting
      makeRawEdge(0, [10, 0, 0], [0, 1, 0], 5, [1, 0, 1]),
      makeRawEdge(1, [2, 0, 0], [0, 1, 0], 5, [0, 1]),
      // Two edges with identical midpoints between same faces (tie-break a - b)
      makeRawEdge(2, [5, 5, 5], [0, 1, 0], 5, [0, 99]), // missing faceTag 99 -> fallback feat:face:99
      makeRawEdge(3, [5, 5, 5], [0, 1, 0], 5, [0, 99]),
      // Single-face seam and boundary edges
      makeRawEdge(4, [0, 0, 0], [0, 0, 1], 10, [0], true),
      makeRawEdge(5, [0, 0, 0], [0, 0, 1], 10, [1], false),
      // Orphan edge (0 adjacent faces)
      makeRawEdge(6, [0, 0, 0], [1, 0, 0], 1, [], false),
    ];

    const tags = deriveEdgeTagsFromFaces('feat', faceTags, edges);
    expect(tags).toEqual([
      'edge(f:A,f:B)#1',
      'edge(f:A,f:B)#0',
      'edge(f:A,feat:face:99)#0',
      'edge(f:A,feat:face:99)#1',
      'seam(f:A)#0',
      'boundary(f:B)#0',
      'feat:edge:orphan#0',
    ]);
  });

  it('builds primitive topology tags across box boundary normals, duplicate splits, cylinder, and sphere fallback', () => {
    const boxFaces: RawFaceDescriptor[] = [
      makeRawFace(0, [1, 1, 0], [10, 0, 0]), // ax === ay >= az -> xMax (centroid x=10 -> #split1)
      makeRawFace(1, [1, 0, 1], [1, 0, 0]), // ax === az >= ay -> xMax (centroid x=1 -> #split0)
      makeRawFace(2, [-1, 0, 0], [-1, 0, 0]), // xMin
      makeRawFace(3, [0, 1, 1], [0, 1, 0]), // ay === az > ax -> yMax
      makeRawFace(4, [0, -1, 0], [0, -1, 0]), // yMin
      makeRawFace(5, [0, 0, 1], [0, 0, 1]), // zMax
      makeRawFace(6, [0, 0, -1], [0, 0, -1]), // zMin
      makeRawFace(7, [0, 0, 0], [20, 0, 0]), // zero normal -> xMax (#split2)
    ];
    const boxTable = buildPrimitiveTopologyTags('b1', 'box', boxFaces, []);
    expect(boxTable.faceTags).toEqual([
      'b1:box:xMax#split1',
      'b1:box:xMax#split0',
      'b1:box:xMin',
      'b1:box:yMax',
      'b1:box:yMin',
      'b1:box:zMax',
      'b1:box:zMin',
      'b1:box:xMax#split2',
    ]);

    // Sphere with sphere face + non-sphere fallback face
    const sphereFaces: RawFaceDescriptor[] = [
      makeRawFace(0, [0, 0, 1], [0, 0, 5], 100, 'sphere'),
      makeRawFace(1, [0, 0, -1], [0, 0, -5], 10, 'plane'),
    ];
    const sphereTable = buildPrimitiveTopologyTags('sp1', 'sphere', sphereFaces, []);
    expect(sphereTable.faceTags).toEqual(['sp1:sphere:surface', 'sp1:sphere:face:1']);

    // Cylinder top, bottom, lateral
    const cylFaces: RawFaceDescriptor[] = [
      makeRawFace(0, [0, 0, 1], [0, 0, 10], 50, 'plane'),
      makeRawFace(1, [0, 0, -1], [0, 0, 0], 50, 'plane'),
      makeRawFace(2, [1, 0, 0], [5, 0, 5], 100, 'cylinder'),
    ];
    const cylTable = buildPrimitiveTopologyTags('cy1', 'cylinder', cylFaces, []);
    expect(cylTable.faceTags).toEqual(['cy1:cylinder:top', 'cy1:cylinder:bottom', 'cy1:cylinder:lateral']);
  });

  it('builds sweep, pattern, loft, path-sweep, and merged topology tag tables with bounds and guard checks', () => {
    const faces4: RawFaceDescriptor[] = [
      makeRawFace(0, [0, 0, -1], [0, 0, 0]),
      makeRawFace(1, [0, 0, 1], [0, 0, 10]),
      makeRawFace(2, [1, 0, 0], [5, 0, 5]),
      makeRawFace(3, [0, 1, 0], [0, 5, 5]),
    ];
    const faces5: RawFaceDescriptor[] = [
      ...faces4,
      makeRawFace(4, [-1, 0, 0], [-5, 0, 5]),
    ];

    // 1) buildSweepTopologyTags: bounds, already-tagged guard, non-face target ignore, unknown entity fallback
    const sweepTable = buildSweepTopologyTags(
      'ext1',
      'sk1',
      ['lineA'],
      makeEmptyEvolution({
        firstShapeIndexed: [-1, 0, 4],
        lastShapeIndexed: [-1, 1, 4],
        edgeGeneratedIndexed: [
          0, 0, 4, TOP_ABS_FACE, 0, TOP_ABS_EDGE, 2, TOP_ABS_FACE, -1, TOP_ABS_FACE, 2,
          0, 5, 2, TOP_ABS_FACE, 4, TOP_ABS_FACE, 3,
        ],
      }),
      faces4,
      [],
    );
    expect(sweepTable.faceTags).toEqual([
      'ext1:capStart',
      'ext1:capEnd',
      'ext1:wall:sk1:lineA',
      'ext1:wall:sk1:edge-5',
    ]);

    // 2) buildPatternTopologyTags: bodies mode (both padding and slicing) + fuse mode
    const seedTable: TopologyTagTable = {
      faceTags: ['seed:f0', 'seed:f1'],
      edgeTags: ['seed:e0'],
    };
    const patPadded = buildPatternTopologyTags('pat1', seedTable, 2, faces5, []);
    expect(patPadded.faceTags).toEqual([
      'pat1:inst0:seed:f0',
      'pat1:inst0:seed:f1',
      'pat1:inst1:seed:f0',
      'pat1:inst1:seed:f1',
      'pat1:patternFace:4',
    ]);
    const patSliced = buildPatternTopologyTags('pat1', seedTable, 2, faces5.slice(0, 3), []);
    expect(patSliced.faceTags).toEqual([
      'pat1:inst0:seed:f0',
      'pat1:inst0:seed:f1',
      'pat1:inst1:seed:f0',
    ]);
    const patFused = buildPatternTopologyTags(
      'pat2',
      seedTable,
      2,
      faces5.slice(0, 3),
      [],
      makeEmptyEvolution({
        modifiedIndexed: [0, 0, 1, TOP_ABS_FACE, 0, 1, 1, 1, TOP_ABS_FACE, 1],
        edgeGeneratedIndexed: [1, 0, 1, TOP_ABS_FACE, 2],
      }),
    );
    expect(patFused.faceTags).toEqual([
      'pat2:inst0:seed:f0',
      'pat2:inst1:seed:f1',
      'pat2:boolean:edgeGen:pat2:inst1:seed:e0',
    ]);

    // 3) buildLoftTopologyTags: first/last + edgeGenerated + generated
    const loftTable = buildLoftTopologyTags(
      'loft1',
      2,
      makeEmptyEvolution({
        firstShapeIndexed: [-1, 0, 4],
        lastShapeIndexed: [-1, 1, 4],
        edgeGeneratedIndexed: [
          0, 0, 4, TOP_ABS_FACE, 0, TOP_ABS_EDGE, 2, TOP_ABS_FACE, 4, TOP_ABS_FACE, 2,
        ],
        generatedIndexed: [
          1, 0, 4, TOP_ABS_FACE, 2, TOP_ABS_EDGE, 3, TOP_ABS_FACE, -1, TOP_ABS_FACE, 3,
        ],
      }),
      faces4,
      [],
    );
    expect(loftTable.faceTags).toEqual([
      'loft1:capStart',
      'loft1:capEnd',
      'loft1:loftWall:sec0:edge0',
      'loft1:loftWall:sec1:gen0',
    ]);

    // 4) buildPathSweepTopologyTags: first/last + spineGenerated + edgeGenerated + truncated spine
    const faces6: RawFaceDescriptor[] = [
      ...faces5,
      makeRawFace(5, [0, -1, 0], [0, -5, 5]),
    ];
    const pathSweepTable = buildPathSweepTopologyTags(
      'sw1',
      ['pEdge0'],
      makeEmptyEvolution({
        firstShapeIndexed: [-1, 0, 6],
        lastShapeIndexed: [-1, 1, 6],
        // Entry 1: spine 0, profile 0, count 4 -> [0 (already tagged), -1 (oob), 6 (oob), 2 (valid)]
        // Entry 2: spine 1, profile 9 (fallback edge-9), count 2 -> [3] (truncated before 2nd target)
        spineGeneratedIndexed: [0, 0, 4, 0, -1, 6, 2, 1, 9, 2, 3],
        edgeGeneratedIndexed: [
          0, 0, 4, TOP_ABS_FACE, 2, TOP_ABS_EDGE, 4, TOP_ABS_FACE, 6, TOP_ABS_FACE, 4,
          0, 8, 1, TOP_ABS_FACE, 5,
        ],
      }),
      faces6,
      [],
    );
    expect(pathSweepTable.faceTags).toEqual([
      'sw1:capStart',
      'sw1:capEnd',
      'sw1:sweepWall:s0:pEdge0#split1',
      'sw1:sweepWall:s1:edge-9',
      'sw1:sweepWall:s0:pEdge0#split0',
      'sw1:sweepWall:s0:edge-8',
    ]);

    // 5) mergeTopologyTagTables (padded and sliced)
    const mergedPadded = mergeTopologyTagTables(
      [
        { faceTags: ['t1:f0'], edgeTags: [] },
        { faceTags: ['t2:f0'], edgeTags: [] },
      ],
      faces5.slice(0, 3),
      [],
      'cmp1',
    );
    expect(mergedPadded.faceTags).toEqual(['t1:f0', 't2:f0', 'cmp1:compoundFace:2']);

    const mergedSliced = mergeTopologyTagTables(
      [
        { faceTags: ['t1:f0', 't1:f1'], edgeTags: [] },
        { faceTags: ['t2:f0'], edgeTags: [] },
      ],
      faces5.slice(0, 2),
      [],
      'cmp2',
    );
    expect(mergedSliced.faceTags).toEqual(['t1:f0', 't1:f1']);
  });

  it('propagates topology tags across mirror, shell, fillet, chamfer, boolean, deleted parents, and geometric identity fallback', () => {
    const parentTable: TopologyTagTable = {
      faceTags: ['p:f0-del', 'p:f1-cyl', 'p:f2-tilted', 'p:f3-area', 'p:f4-far', 'p:f5-mid', 'p:f6-best', 'p:f7-zero'],
      edgeTags: ['p:e0'],
    };
    // Every distractor parent (f0..f4) has closer centroid (dist=0) to resultFace[4] than f5/f6,
    // so if any filter (deleted, surfaceKind, normalDot, relArea, dist) is mutated off, the wrong tag wins!
    const parentFaces: RawFaceDescriptor[] = [
      makeRawFace(0, [1, 0, 0], [5, 0, 5], 100, 'plane'), // deleted! dist=0 -> must be skipped
      makeRawFace(1, [1, 0, 0], [5, 0, 5], 100, 'cylinder'), // surfaceKind mismatch! dist=0 -> must be skipped
      makeRawFace(2, [0.99, Math.sqrt(1 - 0.99 * 0.99), 0], [5, 0, 5], 100, 'plane'), // normalDot 0.99 < 0.999 -> skipped
      makeRawFace(3, [1, 0, 0], [5, 0, 5], 102, 'plane'), // relArea ~0.0196 >= 0.01 -> skipped
      makeRawFace(4, [1, 0, 0], [5.002, 0, 5], 100, 'plane'), // dist 2e-3 >= 1e-3 -> skipped
      makeRawFace(5, [1, 0, 0], [5.0005, 0, 5], 100, 'plane'), // valid dist=5e-4
      makeRawFace(6, [1, 0, 0], [5.0001, 0, 5], 100.5, 'plane'), // valid dist=1e-4, relArea=0.005 -> wins!
      makeRawFace(7, [0, 1, 0], [0, 5, 5], 0, 'cylinder'), // zero-area cylinder
    ];

    const resultFaces: RawFaceDescriptor[] = [
      makeRawFace(0, [0, 0, 1], [0, 0, 10], 100, 'plane'), // modified
      makeRawFace(1, [0, 0, -1], [0, 0, 0], 100, 'plane'), // edgeGenerated
      makeRawFace(2, [0, 1, 0], [0, 5, 5], 100, 'plane'), // generated
      makeRawFace(3, [0, 0, 1], [0, 0, 10], 100, 'plane'), // unmodifiedFaces (valid + deleted parent guard tested on same slot!)
      makeRawFace(4, [1, 0, 0], [5, 0, 5], 100, 'plane'), // geometric fallback -> must pick p:f6-best over f0..f5
      makeRawFace(5, [0, 1, 0], [0, 5, 5], 0, 'cylinder'), // zero-area exact match -> picks p:f7-zero
    ];

    const evo = makeEmptyEvolution({
      deletedIndexed: [0, 0, 99], // trailing odd element ignored
      modifiedIndexed: [0, 1, 3, TOP_ABS_EDGE, 0, TOP_ABS_FACE, -1, TOP_ABS_FACE, 0],
      edgeGeneratedIndexed: [0, 0, 3, TOP_ABS_FACE, 0, TOP_ABS_FACE, 10, TOP_ABS_FACE, 1],
      generatedIndexed: [0, 9, 2, TOP_ABS_FACE, 1, TOP_ABS_FACE, 2], // missing parent face 9 -> in0:face9
      unmodifiedFaces: [
        [0, 0, 3], // deleted parent (0:0) listed FIRST -> must be skipped so next entry assigns p:f2-tilted!
        [0, 2, 3], // valid
        [0, 2, -1], // oob
        [0, 2, 10], // oob
        [0, 2, 0], // already assigned
      ],
    });

    // Shell opKind: modified -> rim, generated -> offset
    const shellTable = propagateTopologyTags('sh1', 'shell', [parentTable], evo, resultFaces, [], [parentFaces]);
    expect(shellTable.faceTags).toEqual([
      'sh1:rim:p:f1-cyl',
      'sh1:shell:edgeGen:p:e0',
      'sh1:offset:sh1:in0:face9',
      'p:f2-tilted',
      'p:f6-best',
      'p:f7-zero',
    ]);

    // Fillet & Chamfer edgeGenerated -> blend (with missing parent edge fallback)
    const blendEvo = makeEmptyEvolution({
      edgeGeneratedIndexed: [0, 0, 1, TOP_ABS_FACE, 0, 0, 9, 1, TOP_ABS_FACE, 1],
    });
    const filletTable = propagateTopologyTags('fil1', 'fillet', [parentTable], blendEvo, resultFaces.slice(0, 2), []);
    expect(filletTable.faceTags).toEqual(['fil1:blend:p:e0', 'fil1:blend:fil1:in0:edge9']);

    const chamferTable = propagateTopologyTags('ch1', 'chamfer', [parentTable], blendEvo, resultFaces.slice(0, 2), []);
    expect(chamferTable.faceTags).toEqual(['ch1:blend:p:e0', 'ch1:blend:ch1:in0:edge9']);

    // Mirror opKind prefixes modified/unmodified with mirror
    const mirrorTable = propagateTopologyTags(
      'mir1',
      'mirror',
      [parentTable],
      makeEmptyEvolution({ unmodifiedFaces: [[0, 1, 0]] }),
      resultFaces.slice(0, 1),
      [],
    );
    expect(mirrorTable.faceTags).toEqual(['mir1:mirror:p:f1-cyl']);

    // attachFaceTags & attachEdgeTags fallback when tag table is shorter
    const attachedFaces = attachFaceTags(resultFaces.slice(0, 2), { faceTags: ['only-0'], edgeTags: [] });
    expect(attachedFaces[0]?.topoTag).toBe('only-0');
    expect(attachedFaces[1]?.topoTag).toBe('face:1');

    const attachedEdges = attachEdgeTags(
      [makeRawEdge(0, [0, 0, 0], [1, 0, 0]), makeRawEdge(7, [1, 0, 0], [0, 1, 0])],
      { faceTags: [], edgeTags: ['edge-0'] },
    );
    expect(attachedEdges[0]?.topoTag).toBe('edge-0');
    expect(attachedEdges[1]?.topoTag).toBe('edge:7');
  });

  it('resolves face selectors across exact, split-prefix scoring, legacy tagless, strict fallback, and error paths', () => {
    const faces: RawFaceDescriptor[] = [
      makeRawFace(10, [0, 0, 1], [0, 0, 10], 100),
      makeRawFace(11, [0, 0, 1], [10, 0, 10], 100),
      makeRawFace(12, [0, 0, -1], [0, 0, 10], 100), // opposite normal
      makeRawFace(13, [0, 0, 1], [0, 0, 10], 40), // different area
    ];
    const table: TopologyTagTable = {
      faceTags: ['f1:wall#split0', 'f1:wall#split1', 'f1:wall#split2', 'f1:wall#split3', 'f1:extraBeyondFaces'],
      edgeTags: [],
    };

    // (1) Exact match
    expect(
      resolveFaceSelector(
        { topoTag: 'f1:wall#split1', faceIndex: 0, normalHint: [0, 0, 1], centroidHint: [0, 0, 0] },
        faces,
        table,
      ),
    ).toBe(11);

    // Extra tag beyond faces.length does not crash; falls through to geometric fallback / error
    expect(() =>
      resolveFaceSelector(
        { topoTag: 'f1:extraBeyondFaces', faceIndex: 99, normalHint: [1, 0, 0], centroidHint: [999, 0, 0] },
        faces,
        table,
        'feat-oob',
      ),
    ).toThrowError(TopologyOperationError);

    // (2) Split-prefix match: base tag -> split candidates scored by dist + normalPenalty + areaPenalty
    // Candidate 0 (dist 0, normalDot 1, area 100) beats candidate 1 (dist 10), candidate 2 (normalDot -1), candidate 3 (area 40)
    expect(
      resolveFaceSelector(
        { topoTag: 'f1:wall', faceIndex: 99, normalHint: [0, 0, 1], centroidHint: [0, 0, 10], areaHint: 100 },
        faces,
        table,
      ),
    ).toBe(10);

    // Candidate 3 wins when areaHint matches 40 and centroid matches (kills areaPenalty subtraction/multiplication)
    expect(
      resolveFaceSelector(
        { topoTag: 'f1:wall', faceIndex: 99, normalHint: [0, 0, 1], centroidHint: [0.1, 0, 10], areaHint: 40 },
        [faces[0]!, faces[3]!],
        { faceTags: ['f1:wall#split0', 'f1:wall#split3'], edgeTags: [] },
      ),
    ).toBe(13);

    // Split selector resolves back to unsplit base tag (kills stripSplitSuffix)
    expect(
      resolveFaceSelector(
        { topoTag: 'f1:wall#split9', faceIndex: 99, normalHint: [0, 0, 1], centroidHint: [0, 0, 10] },
        [faces[0]!],
        { faceTags: ['f1:wall'], edgeTags: [] },
      ),
    ).toBe(10);

    // Non-matching prefix 'f1:wallOther' is NOT matched as split of 'f1:wall'
    expect(() =>
      resolveFaceSelector(
        { topoTag: 'f1:wall', faceIndex: 99, normalHint: [1, 0, 0], centroidHint: [99, 99, 99] },
        [faces[0]!],
        { faceTags: ['f1:wallOther'], edgeTags: [] },
        'feat-x',
      ),
    ).toThrowError('Failed to resolve face selector ("f1:wall")');

    // (3a) Legacy tagless fast-path (empty string '' or undefined)
    expect(
      resolveFaceSelector(
        { topoTag: '', faceIndex: 11, normalHint: [0, 0, 1], centroidHint: [999, 999, 999] },
        faces,
        { faceTags: [], edgeTags: [] },
      ),
    ).toBe(11);

    // Legacy tagless with misaligned faceIndex normal falls through to geometric loop (minNormalDot = 0.99)
    const tiltedFaces: RawFaceDescriptor[] = [
      makeRawFace(1, [0, 1, 0], [0, 0, 0], 100), // wrong normal
      makeRawFace(2, [0.12, 0, Math.sqrt(1 - 0.12 * 0.12)], [0, 0, 0], 100), // dot ~ 0.9927 >= 0.99
      makeRawFace(3, [0.2, 0, Math.sqrt(1 - 0.2 * 0.2)], [0, 0, 0], 100), // dot ~ 0.9798 < 0.99
    ];
    expect(
      resolveFaceSelector(
        { faceIndex: 1, normalHint: [0, 0, 1], centroidHint: [0, 0, 0] },
        tiltedFaces,
        { faceTags: [], edgeTags: [] },
      ),
    ).toBe(2);

    // (3b) Explicit-tag geometric fallback bounds: minNormalDot=0.999, maxCentroidDist, 25% area gate, areaPenalty*5
    const fallbackFaces: RawFaceDescriptor[] = [
      // Close centroid (0.1) but area off by 20% -> score = 0.1 + 0.2*5 = 1.1
      makeRawFace(20, [0, 0, 1], [0.1, 0, 0], 120),
      // Slightly farther centroid (0.3) but exact area -> score = 0.3 + 0 = 0.3 (wins!)
      makeRawFace(21, [0, 0, 1], [0.3, 0, 0], 100),
      // Area off by 26% (> 0.25) -> rejected despite dist 0!
      makeRawFace(22, [0, 0, 1], [0, 0, 0], 126),
    ];
    expect(
      resolveFaceSelector(
        { topoTag: 'deleted:tag', faceIndex: 0, normalHint: [0, 0, 1], centroidHint: [0, 0, 0], areaHint: 100 },
        fallbackFaces,
        { faceTags: ['other:0', 'other:1', 'other:2'], edgeTags: [] },
      ),
    ).toBe(21);

    // maxCentroidDist = max(0.5, 0.1 * sqrt(areaHint)):
    // areaHint = 100 -> maxCentroidDist = 1.0: dist 0.8 accepted, dist 1.01 rejected
    expect(
      resolveFaceSelector(
        { topoTag: 'deleted:tag', faceIndex: 0, normalHint: [0, 0, 1], centroidHint: [0, 0, 0], areaHint: 100 },
        [makeRawFace(30, [0, 0, 1], [0.8, 0, 0], 100)],
        { faceTags: ['other'], edgeTags: [] },
      ),
    ).toBe(30);
    expect(() =>
      resolveFaceSelector(
        { topoTag: 'deleted:tag', faceIndex: 0, normalHint: [0, 0, 1], centroidHint: [0, 0, 0], areaHint: 100 },
        [makeRawFace(30, [0, 0, 1], [1.01, 0, 0], 100)],
        { faceTags: ['other'], edgeTags: [] },
      ),
    ).toThrowError(TopologyOperationError);

    // areaHint = 4 -> 0.1 * 2 = 0.2 < 0.5 -> clamped to 0.5: dist 0.4 accepted, dist 0.51 rejected
    expect(
      resolveFaceSelector(
        { topoTag: 'deleted:tag', faceIndex: 0, normalHint: [0, 0, 1], centroidHint: [0, 0, 0], areaHint: 4 },
        [makeRawFace(31, [0, 0, 1], [0.4, 0, 0], 4)],
        { faceTags: ['other'], edgeTags: [] },
      ),
    ).toBe(31);
    expect(() =>
      resolveFaceSelector(
        { topoTag: 'deleted:tag', faceIndex: 0, normalHint: [0, 0, 1], centroidHint: [0, 0, 0], areaHint: 4 },
        [makeRawFace(31, [0, 0, 1], [0.51, 0, 0], 4)],
        { faceTags: ['other'], edgeTags: [] },
      ),
    ).toThrowError(TopologyOperationError);

    // Explicit tag rejects normalDot = 0.995 (< 0.999)
    expect(() =>
      resolveFaceSelector(
        { topoTag: 'deleted:tag', faceIndex: 0, normalHint: [0, 0, 1], centroidHint: [0, 0, 0] },
        [makeRawFace(32, [0.1, 0, Math.sqrt(1 - 0.01)], [0, 0, 0], 100)],
        { faceTags: ['other'], edgeTags: [] },
      ),
    ).toThrowError(TopologyOperationError);

    // (4) Exact error messages and featureId for tagged vs tagless missing face
    let caughtTagless: unknown;
    try {
      resolveFaceSelector(
        { faceIndex: 7, normalHint: [0, 0, 1], centroidHint: [0, 0, 0] },
        [makeRawFace(0, [0, 0, -1], [0, 0, 0], 100)],
        { faceTags: [], edgeTags: [] },
        'feat-miss-face',
      );
    } catch (err) {
      caughtTagless = err;
    }
    expect(caughtTagless).toBeInstanceOf(TopologyOperationError);
    expect((caughtTagless as TopologyOperationError).code).toBe('MISSING_TOPOLOGY_REF');
    expect((caughtTagless as TopologyOperationError).featureId).toBe('feat-miss-face');
    expect((caughtTagless as TopologyOperationError).message).toBe('Failed to resolve face selector (index=7)');
  });

  it('resolves edge selectors across exact, stem scoring, seam filtering, strict fallback, and error paths', () => {
    const edges: RawEdgeDescriptor[] = [
      makeRawEdge(10, [0, 0, 0], [1, 0, 0], 20, [0, 1], false),
      makeRawEdge(11, [0, 0, 0], [0, 1, 0], 20, [0, 1], false), // orthogonal tangent
      makeRawEdge(12, [0, 0, 0], [-1, 0, 0], 10, [0, 1], false), // antiparallel tangent, shorter length
    ];
    const table: TopologyTagTable = {
      faceTags: [],
      edgeTags: [
        'edge(f1:wall#split12,f1:capEnd)#0',
        'edge(f1:wall#split13,f1:capEnd)#1',
        'edge(f1:wall#split14,f1:capEnd)#2',
        'edge(extra)#0',
      ],
    };

    // (1) Exact match
    expect(
      resolveEdgeSelector(
        { topoTag: 'edge(f1:wall#split13,f1:capEnd)#1', edgeIndex: 0, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0] },
        edges,
        table,
      ),
    ).toBe(11);

    // (2) Stem match ignoring #split\d+ (multi-digit!) and #k; antiparallel tangent matches with 0 tanPenalty, closer lengthHint wins
    expect(
      resolveEdgeSelector(
        { topoTag: 'edge(f1:wall#split0,f1:capEnd)#9', edgeIndex: 99, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 10 },
        edges,
        table,
      ),
    ).toBe(12);
    expect(
      resolveEdgeSelector(
        { topoTag: 'edge(f1:wall,f1:capEnd)', edgeIndex: 99, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 20 },
        edges,
        table,
      ),
    ).toBe(10);

    // (3) Strict geometric fallback: seam edges skipped, zero tangent rejected, minTangentDot=0.995, maxMidDist, length gate & lenPenalty*5
    const fallbackEdges: RawEdgeDescriptor[] = [
      makeRawEdge(20, [0, 0, 0], [1, 0, 0], 20, [0], true), // seam -> skipped!
      makeRawEdge(21, [0, 0, 0], [0, 0, 0], 20, [0, 1], false), // zero tangent -> skipped!
      makeRawEdge(22, [0, 0, 0], [0.99, Math.sqrt(1 - 0.99 * 0.99), 0], 20, [0, 1], false), // tanDot 0.99 < 0.995 -> skipped!
      makeRawEdge(23, [0, 0, 0], [1, 0, 0], 25.1, [0, 1], false), // length off 25.5% > 25% -> skipped!
      makeRawEdge(24, [0.1, 0, 0], [1, 0, 0], 24, [0, 1], false), // score = 0.1 + 0.2*5 = 1.1
      makeRawEdge(25, [0.4, 0, 0], [-1, 0, 0], 20, [0, 1], false), // antiparallel, score = 0.4 + 0 = 0.4 (wins!)
    ];
    expect(
      resolveEdgeSelector(
        { topoTag: 'deleted:edge', edgeIndex: 0, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 20 },
        fallbackEdges,
        { faceTags: [], edgeTags: [] },
      ),
    ).toBe(25);

    // Explicit tag maxMidDist = max(0.5, 0.1 * lengthHint):
    // lengthHint=20 -> 2.0: dist 1.5 accepted, dist 2.01 rejected
    expect(
      resolveEdgeSelector(
        { topoTag: 'deleted:edge', edgeIndex: 0, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 20 },
        [makeRawEdge(30, [1.5, 0, 0], [1, 0, 0], 20)],
        { faceTags: [], edgeTags: [] },
      ),
    ).toBe(30);
    expect(() =>
      resolveEdgeSelector(
        { topoTag: 'deleted:edge', edgeIndex: 0, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 20 },
        [makeRawEdge(30, [2.01, 0, 0], [1, 0, 0], 20)],
        { faceTags: [], edgeTags: [] },
      ),
    ).toThrowError(TopologyOperationError);

    // Explicit tag with small lengthHint=2 -> clamped to 0.5: dist 0.4 accepted, 0.51 rejected
    expect(
      resolveEdgeSelector(
        { topoTag: 'deleted:edge', edgeIndex: 0, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 2 },
        [makeRawEdge(31, [0.4, 0, 0], [1, 0, 0], 2)],
        { faceTags: [], edgeTags: [] },
      ),
    ).toBe(31);
    expect(() =>
      resolveEdgeSelector(
        { topoTag: 'deleted:edge', edgeIndex: 0, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 2 },
        [makeRawEdge(31, [0.51, 0, 0], [1, 0, 0], 2)],
        { faceTags: [], edgeTags: [] },
      ),
    ).toThrowError(TopologyOperationError);

    // Tagless maxMidDist = max(1.0, 0.25 * lengthHint):
    // lengthHint=20 -> 5.0: dist 4.0 accepted, dist 5.01 rejected
    expect(
      resolveEdgeSelector(
        { topoTag: '', edgeIndex: 0, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 20 },
        [makeRawEdge(32, [4.0, 0, 0], [1, 0, 0], 20)],
        { faceTags: [], edgeTags: [] },
      ),
    ).toBe(32);
    expect(() =>
      resolveEdgeSelector(
        { edgeIndex: 0, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 20 },
        [makeRawEdge(32, [5.01, 0, 0], [1, 0, 0], 20)],
        { faceTags: [], edgeTags: [] },
      ),
    ).toThrowError(TopologyOperationError);

    // Tagless small lengthHint=2 -> clamped to 1.0: dist 0.8 accepted, dist 1.01 rejected
    expect(
      resolveEdgeSelector(
        { edgeIndex: 0, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 2 },
        [makeRawEdge(33, [0.8, 0, 0], [1, 0, 0], 2)],
        { faceTags: [], edgeTags: [] },
      ),
    ).toBe(33);
    expect(() =>
      resolveEdgeSelector(
        { edgeIndex: 0, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0], lengthHint: 2 },
        [makeRawEdge(33, [1.01, 0, 0], [1, 0, 0], 2)],
        { faceTags: [], edgeTags: [] },
      ),
    ).toThrowError(TopologyOperationError);

    // (4) Missing edge error messages & featureId for both tagged and tagless selectors
    let caughtTagged: unknown;
    try {
      resolveEdgeSelector(
        { topoTag: 'edge(a,b)#0', edgeIndex: 3, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0] },
        [],
        { faceTags: [], edgeTags: [] },
        'feat-miss-edge-1',
      );
    } catch (err) {
      caughtTagged = err;
    }
    expect(caughtTagged).toBeInstanceOf(TopologyOperationError);
    expect((caughtTagged as TopologyOperationError).code).toBe('MISSING_TOPOLOGY_REF');
    expect((caughtTagged as TopologyOperationError).featureId).toBe('feat-miss-edge-1');
    expect((caughtTagged as TopologyOperationError).message).toBe('Failed to resolve edge selector ("edge(a,b)#0")');

    let caughtUntagged: unknown;
    try {
      resolveEdgeSelector(
        { edgeIndex: 4, midPointHint: [0, 0, 0], tangentHint: [1, 0, 0] },
        [],
        { faceTags: [], edgeTags: [] },
        'feat-miss-edge-2',
      );
    } catch (err) {
      caughtUntagged = err;
    }
    expect(caughtUntagged).toBeInstanceOf(TopologyOperationError);
    expect((caughtUntagged as TopologyOperationError).featureId).toBe('feat-miss-edge-2');
    expect((caughtUntagged as TopologyOperationError).message).toBe('Failed to resolve edge selector (index=4)');
  });
});
