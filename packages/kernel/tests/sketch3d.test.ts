import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel } from '../src/adapter/occt-wasm-kernel.js';
import type { BRepKernel, Vec3 } from '../src/port/brep-kernel.js';
import {
  computeArc3DCircumcircle,
  computeHelix3DArcLength,
  computePolyline3DLength,
  normalizeSketch3DParams,
  type Sketch3DFeatureParams,
} from '../src/sketch/sketch3d-schema.js';
import { DocumentSession } from '../src/document/document-session.js';
import {
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  type EvaluatedSketch3DFeature,
  type FeatureId,
} from '../src/document/feature-schema.js';
import {
  deserializeDocument,
  serializeDocument,
} from '../src/document/document-persistence.js';
import { TopologyOperationError } from '../src/topology/topology-naming.js';
import { TimelineReorderError } from '../src/document/timeline-reorder.js';
import type { PrecisionProfileId } from '../src/precision/precision-profile.js';
import type { SketchData } from '../src/sketch/sketch-schema.js';

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function makeCircleSketch(
  radius: number,
  plane: SketchData['plane'],
  idPrefix: string,
): SketchData {
  return {
    plane,
    entities: [
      { id: `${idPrefix}-c`, kind: 'point', x: 0, y: 0, construction: false, fixed: true },
      {
        id: `${idPrefix}-circ`,
        kind: 'circle',
        centerPointId: `${idPrefix}-c`,
        radius,
        construction: false,
      },
    ],
    constraints: [],
  };
}

function makeRectSketch(
  width: number,
  height: number,
  plane: SketchData['plane'],
  idPrefix: string,
): SketchData {
  const hw = width / 2;
  const hh = height / 2;
  return {
    plane,
    entities: [
      { id: `${idPrefix}-p1`, kind: 'point', x: -hw, y: -hh, construction: false, fixed: true },
      { id: `${idPrefix}-p2`, kind: 'point', x: hw, y: -hh, construction: false, fixed: true },
      { id: `${idPrefix}-p3`, kind: 'point', x: hw, y: hh, construction: false, fixed: true },
      { id: `${idPrefix}-p4`, kind: 'point', x: -hw, y: hh, construction: false, fixed: true },
      {
        id: `${idPrefix}-l1`,
        kind: 'line',
        startPointId: `${idPrefix}-p1`,
        endPointId: `${idPrefix}-p2`,
        construction: false,
      },
      {
        id: `${idPrefix}-l2`,
        kind: 'line',
        startPointId: `${idPrefix}-p2`,
        endPointId: `${idPrefix}-p3`,
        construction: false,
      },
      {
        id: `${idPrefix}-l3`,
        kind: 'line',
        startPointId: `${idPrefix}-p3`,
        endPointId: `${idPrefix}-p4`,
        construction: false,
      },
      {
        id: `${idPrefix}-l4`,
        kind: 'line',
        startPointId: `${idPrefix}-p4`,
        endPointId: `${idPrefix}-p1`,
        construction: false,
      },
    ],
    constraints: [],
  };
}

function countOpenAndNonManifoldEdges(
  positions: Float32Array,
  indices: Uint32Array,
): {
  openEdges: number;
  nonManifoldEdges: number;
} {
  // Weld per-face duplicate normal vertices by exact world-mm coordinates (matching STL/3MF X-10).
  const vertKeyToCanonical = new Map<string, number>();
  const vCount = positions.length / 3;
  const canonical = new Int32Array(vCount);
  let nextId = 0;
  for (let v = 0; v < vCount; v++) {
    const x = Math.round(positions[v * 3]! * 1e4);
    const y = Math.round(positions[v * 3 + 1]! * 1e4);
    const z = Math.round(positions[v * 3 + 2]! * 1e4);
    const key = `${String(x)},${String(y)},${String(z)}`;
    let id = vertKeyToCanonical.get(key);
    if (id === undefined) {
      id = nextId++;
      vertKeyToCanonical.set(key, id);
    }
    canonical[v] = id;
  }

  const edgeCounts = new Map<string, number>();
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = canonical[indices[i]!]!;
    const b = canonical[indices[i + 1]!]!;
    const c = canonical[indices[i + 2]!]!;
    if (a === b || b === c || c === a) continue;
    const pairs: ReadonlyArray<readonly [number, number]> = [
      [a, b],
      [b, c],
      [c, a],
    ];
    for (const [u, v] of pairs) {
      const lo = u < v ? u : v;
      const hi = u < v ? v : u;
      const key = `${String(lo)}:${String(hi)}`;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
    }
  }
  let openEdges = 0;
  let nonManifoldEdges = 0;
  for (const count of edgeCounts.values()) {
    if (count === 1) openEdges++;
    else if (count > 2) nonManifoldEdges++;
  }
  return { openEdges, nonManifoldEdges };
}

function hashEvaluationSnapshot(session: DocumentSession): string {
  const evalSnap = session.evaluate();
  const payload = {
    state: evalSnap.state,
    totalVisibleVolume: Number(evalSnap.totalVisibleVolume.toFixed(9)),
    features: evalSnap.features.map((f) => ({
      id: f.id,
      kind: f.kind,
      suppressed: f.suppressed,
      volume: Number(f.volume.toFixed(9)),
      bbox: f.boundingBox,
      wireframe:
        f.kind === 'sketch3d' && f.wireframe !== null
          ? {
              totalLengthMm: Number(f.wireframe.totalLengthMm.toFixed(9)),
              edgeCount: f.wireframe.edgeCount,
              isSingleContiguousWire: f.wireframe.isSingleContiguousWire,
              primaryCount: f.wireframe.primarySegmentsMm.length,
              constructionCount: f.wireframe.constructionSegmentsMm.length,
            }
          : null,
    })),
  };
  return sha256(JSON.stringify(payload));
}

describe('sketch3d-schema pure-TS analytical & validation proofs (EQ-SKETCH-003)', () => {
  it('computes exact tilted 45 deg 3D circumcircle for 90 deg, 180 deg, and 270 deg reflex arcs', () => {
    const r = 25.0;
    const invSqrt2 = Math.SQRT1_2;
    // Plane tilted 45 deg around X-axis: u = (1, 0, 0), v = (0, cos45, sin45), n = (0, -sin45, cos45)
    const pt = (angleRad: number, cx = 0, cy = 0, cz = 0): Vec3 => [
      cx + r * Math.cos(angleRad),
      cy + r * Math.sin(angleRad) * invSqrt2,
      cz + r * Math.sin(angleRad) * invSqrt2,
    ];

    // 90 deg quarter-circle tilted 45 deg
    const q = computeArc3DCircumcircle(pt(0), pt(Math.PI / 4), pt(Math.PI / 2));
    expect(q.center[0]).toBeCloseTo(0, 12);
    expect(q.center[1]).toBeCloseTo(0, 12);
    expect(q.center[2]).toBeCloseTo(0, 12);
    expect(q.radiusMm).toBeCloseTo(r, 12);
    expect(q.normal[0]).toBeCloseTo(0, 12);
    expect(q.normal[1]).toBeCloseTo(-invSqrt2, 12);
    expect(q.normal[2]).toBeCloseTo(invSqrt2, 12);
    expect(q.sweepAngleRad).toBeCloseTo(Math.PI / 2, 12);
    expect(q.arcLengthMm).toBeCloseTo((Math.PI / 2) * r, 12);

    // 180 deg semicircle shifted to non-origin center [12, -7, 33]
    const semi = computeArc3DCircumcircle(
      pt(0, 12, -7, 33),
      pt(Math.PI / 2, 12, -7, 33),
      pt(Math.PI, 12, -7, 33),
    );
    expect(semi.center[0]).toBeCloseTo(12, 11);
    expect(semi.center[1]).toBeCloseTo(-7, 11);
    expect(semi.center[2]).toBeCloseTo(33, 11);
    expect(semi.radiusMm).toBeCloseTo(r, 11);
    expect(semi.sweepAngleRad).toBeCloseTo(Math.PI, 11);
    expect(semi.arcLengthMm).toBeCloseTo(Math.PI * r, 11);

    // 270 deg reflex arc (> pi, triggers rawAngle <= 0 -> +2*pi branch)
    const reflex = computeArc3DCircumcircle(
      pt(0, -3, 5, 11),
      pt(Math.PI * 0.75, -3, 5, 11),
      pt(Math.PI * 1.5, -3, 5, 11),
    );
    expect(reflex.center[0]).toBeCloseTo(-3, 11);
    expect(reflex.center[1]).toBeCloseTo(5, 11);
    expect(reflex.center[2]).toBeCloseTo(11, 11);
    expect(reflex.radiusMm).toBeCloseTo(r, 11);
    expect(reflex.sweepAngleRad).toBeCloseTo(Math.PI * 1.5, 11);
    expect(reflex.arcLengthMm).toBeCloseTo(Math.PI * 1.5 * r, 11);

    // Reverse orientation (clockwise in XY -> normal = [0, 0, -1])
    const cw = computeArc3DCircumcircle([10, 0, 4], [0, -10, 4], [0, 10, 4]);
    expect(cw.center[0]).toBeCloseTo(0, 12);
    expect(cw.center[1]).toBeCloseTo(0, 12);
    expect(cw.center[2]).toBeCloseTo(4, 12);
    expect(cw.normal[0]).toBeCloseTo(0, 12);
    expect(cw.normal[1]).toBeCloseTo(0, 12);
    expect(cw.normal[2]).toBeCloseTo(-1, 12);
    expect(cw.sweepAngleRad).toBeCloseTo(Math.PI * 1.5, 12);
    expect(cw.arcLengthMm).toBeCloseTo(15 * Math.PI, 12);
  });

  it('rejects non-finite, coincident, and collinear arc3d inputs at exact thresholds', () => {
    expect(() => computeArc3DCircumcircle([Number.NaN, 0, 0], [1, 1, 0], [2, 0, 0])).toThrow(
      RangeError,
    );
    expect(() => computeArc3DCircumcircle([0, 0, 0], [1, Infinity, 0], [2, 0, 0])).toThrow(
      RangeError,
    );
    expect(() => computeArc3DCircumcircle([0, 0, 0], [1, 1, 0], [2, 0, -Infinity])).toThrow(
      RangeError,
    );
    // Coincident pairs at exactly 1e-6 mm
    expect(() => computeArc3DCircumcircle([0, 0, 0], [1e-6, 0, 0], [10, 5, 0])).toThrow(RangeError);
    expect(() => computeArc3DCircumcircle([0, 0, 0], [10, 5, 0], [0, 1e-6, 0])).toThrow(RangeError);
    expect(() => computeArc3DCircumcircle([0, 0, 0], [10, 5, 0], [10, 5, 1e-6])).toThrow(
      RangeError,
    );
    // Collinear (cross = 0 and cross = 1e-9 mm^2)
    expect(() => computeArc3DCircumcircle([0, 0, 0], [5, 5, 5], [10, 10, 10])).toThrow(RangeError);
    expect(() => computeArc3DCircumcircle([0, 0, 0], [1, 0, 0], [2, 1e-9, 0])).toThrow(RangeError);
    // Just above collinearity threshold succeeds
    const valid = computeArc3DCircumcircle([0, 0, 0], [1, 0, 0], [2, 1e-5, 0]);
    expect(valid.radiusMm).toBeGreaterThan(0);
    expect(valid.arcLengthMm).toBeGreaterThan(2);
  });

  it('computes exact open & closed 3D polyline lengths and rejects invalid polylines', () => {
    const pts: readonly Vec3[] = [
      [1, 2, 3],
      [4, 6, 3], // len = 5
      [4, 6, 15], // len = 12
    ];
    expect(computePolyline3DLength(pts)).toBeCloseTo(17, 12);
    expect(computePolyline3DLength(pts, false)).toBeCloseTo(17, 12);
    expect(computePolyline3DLength(pts, true)).toBeCloseTo(17 + Math.hypot(3, 4, 12), 12);

    expect(() => computePolyline3DLength([[0, 0, 0]])).toThrow(RangeError);
    expect(() => computePolyline3DLength([[0, 0, 0], [1, 0, 0]], true)).toThrow(RangeError);
    expect(() => computePolyline3DLength([[0, 0, 0], [1, Number.NaN, 0]])).toThrow(RangeError);
  });

  it('computes exact closed-form helix arc lengths and rejects non-positive/non-finite inputs', () => {
    const exact = 4 * Math.hypot(20 * Math.PI, 5);
    expect(computeHelix3DArcLength(10, 5, 20)).toBeCloseTo(exact, 12);
    expect(computeHelix3DArcLength(3.5, 2, 7)).toBeCloseTo(
      3.5 * Math.hypot(7 * Math.PI, 2),
      12,
    );

    expect(() => computeHelix3DArcLength(0, 5, 20)).toThrow(RangeError);
    expect(() => computeHelix3DArcLength(-1, 5, 20)).toThrow(RangeError);
    expect(() => computeHelix3DArcLength(10, 0, 20)).toThrow(RangeError);
    expect(() => computeHelix3DArcLength(10, -2, 20)).toThrow(RangeError);
    expect(() => computeHelix3DArcLength(10, 5, 0)).toThrow(RangeError);
    expect(() => computeHelix3DArcLength(10, 5, Number.NaN)).toThrow(RangeError);
    expect(() => computeHelix3DArcLength(Infinity, 5, 20)).toThrow(RangeError);
  });

  it('normalizes, deep-clones, and validates all 6 Sketch3D entity kinds & edge cases', () => {
    const pStart: [number, number, number] = [0, 0, 0];
    const pEnd: [number, number, number] = [10, 0, 0];
    const input: Sketch3DFeatureParams = {
      wireToleranceMm: 1e-4,
      entities: [
        { id: ' l1 ', kind: 'line3d', start: pStart, end: pEnd, construction: false },
        {
          id: 'poly1',
          kind: 'polyline3d',
          points: [
            [0, 0, 0],
            [5, 0, 0],
            [5, 5, 5],
          ],
          closed: true,
        },
        {
          id: 'arc1',
          kind: 'arc3d',
          start: [10, 0, 0],
          mid: [15, 5, 0],
          end: [20, 0, 0],
          construction: true,
        },
        {
          id: 'spl1',
          kind: 'spline3d',
          points: [
            [0, 0, 0],
            [5, 3, 4],
            [10, 0, 8],
          ],
          startTangent: [1, 0, 0],
          endTangent: [0, 0, 1],
        },
        {
          id: 'spl2',
          kind: 'spline3d',
          points: [
            [0, 0, 0],
            [10, 0, 0],
            [5, 10, 5],
          ],
          closed: true,
        },
        {
          id: 'hel1',
          kind: 'helix3d',
          origin: [1, 2, 3],
          axis: [0, 0, 2],
          pitchMm: 5,
          heightMm: 20,
          radiusMm: 10,
          leftHanded: true,
        },
        {
          id: 'cos1',
          kind: 'curveOnSurface3d',
          targetFeatureId: ' feat-1 ',
          face: {
            topoTag: 'feat-1:cyl:lateral',
            faceIndex: 0,
            normalHint: [1, 0, 0],
            centroidHint: [20, 0, 10],
            areaHint: 120,
          },
          points: [
            [20, 0, 2],
            [0, 20, 10],
            [-20, 0, 18],
          ],
          closed: true,
        },
      ],
    };

    const norm = normalizeSketch3DParams(input);
    expect(norm.wireToleranceMm).toBe(1e-4);
    expect(norm.entities).toHaveLength(7);
    expect(norm.entities[0]!.id).toBe('l1');
    expect(norm.entities[0]!.construction).toBeUndefined();
    expect(norm.entities[2]!.construction).toBe(true);
    expect(norm.entities[5]!.kind === 'helix3d' && norm.entities[5]!.leftHanded).toBe(true);
    expect(
      norm.entities[6]!.kind === 'curveOnSurface3d' && norm.entities[6]!.targetFeatureId,
    ).toBe('feat-1');

    // Deep-clone immutability check
    pStart[0] = 999;
    expect(norm.entities[0]!.kind === 'line3d' && norm.entities[0]!.start[0]).toBe(0);

    // Exhaustive negative validation branches
    expect(() => normalizeSketch3DParams({ entities: [] })).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        wireToleranceMm: 0,
        entities: [{ id: 'a', kind: 'line3d', start: [0, 0, 0], end: [1, 0, 0] }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [{ id: '   ', kind: 'line3d', start: [0, 0, 0], end: [1, 0, 0] }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [
          { id: 'dup', kind: 'line3d', start: [0, 0, 0], end: [1, 0, 0] },
          { id: 'dup', kind: 'line3d', start: [1, 0, 0], end: [2, 0, 0] },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [{ id: 'z', kind: 'line3d', start: [0, 0, 0], end: [0, 0, 1e-6] }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [
          {
            id: 'p-short',
            kind: 'polyline3d',
            points: [
              [0, 0, 0],
              [1e-7, 0, 0],
            ],
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [
          {
            id: 'p-close-dup',
            kind: 'polyline3d',
            closed: true,
            points: [
              [0, 0, 0],
              [5, 0, 0],
              [0, 1e-7, 0],
            ],
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [
          {
            id: 's-one-tan',
            kind: 'spline3d',
            points: [
              [0, 0, 0],
              [5, 0, 0],
            ],
            startTangent: [1, 0, 0],
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [
          {
            id: 's-zero-tan',
            kind: 'spline3d',
            points: [
              [0, 0, 0],
              [5, 0, 0],
            ],
            startTangent: [0, 0, 0],
            endTangent: [1, 0, 0],
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [
          {
            id: 'h-zero-axis',
            kind: 'helix3d',
            origin: [0, 0, 0],
            axis: [0, 0, 1e-10],
            pitchMm: 5,
            heightMm: 20,
            radiusMm: 10,
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [
          {
            id: 'h-bad-pitch',
            kind: 'helix3d',
            origin: [0, 0, 0],
            axis: [0, 0, 1],
            pitchMm: 0,
            heightMm: 20,
            radiusMm: 10,
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [
          {
            id: 'cos-empty-tgt',
            kind: 'curveOnSurface3d',
            targetFeatureId: ' ',
            face: { faceIndex: 0, normalHint: [1, 0, 0], centroidHint: [0, 0, 0] },
            points: [
              [0, 0, 0],
              [1, 0, 0],
            ],
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [
          {
            id: 'cos-neg-face',
            kind: 'curveOnSurface3d',
            targetFeatureId: 'feat-1',
            face: { faceIndex: -1, normalHint: [1, 0, 0], centroidHint: [0, 0, 0] },
            points: [
              [0, 0, 0],
              [1, 0, 0],
            ],
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [
          {
            id: 'cos-bad-area',
            kind: 'curveOnSurface3d',
            targetFeatureId: 'feat-1',
            face: { faceIndex: 0, normalHint: [1, 0, 0], centroidHint: [0, 0, 0], areaHint: 0 },
            points: [
              [0, 0, 0],
              [1, 0, 0],
            ],
          },
        ],
      }),
    ).toThrow(RangeError);
  });
});

describe('sketch3d OCCT BRepKernel & DocumentSession metrology, sweep & history (G-11 #3)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('proves exact tilted 45 deg R=25 mm 90 deg arc3d length <= 1e-9 mm with P-13 = 0', () => {
    const r = 25.0;
    const inv = Math.SQRT1_2;
    const start: Vec3 = [r, 0, 0];
    const mid: Vec3 = [r * inv, r * inv * inv, r * inv * inv];
    const end: Vec3 = [0, r * inv, r * inv];
    const exactLen = (Math.PI / 2) * r;

    const edgeId = kernel.createArc3DEdgeShape(start, mid, end);
    try {
      const sampled = kernel.sampleWireframePolylines(edgeId, { deflectionMm: 0.02 });
      expect(Math.abs(sampled.totalLengthMm - exactLen)).toBeLessThanOrEqual(1e-9);
      expect(sampled.edgeCount).toBe(1);
      expect(sampled.segmentsMm.length).toBeGreaterThanOrEqual(12);
    } finally {
      kernel.releaseShape(edgeId);
    }

    const session = new DocumentSession(kernel, [], { precisionProfile: 'horology' });
    try {
      const ev = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch3d',
          params: {
            entities: [{ id: 'a1', kind: 'arc3d', start, mid, end }],
          },
        },
      });
      const sk3d = ev.features[0] as EvaluatedSketch3DFeature;
      expect(sk3d.kind).toBe('sketch3d');
      expect(sk3d.wireframe).not.toBeNull();
      expect(sk3d.wireframe!.isSingleContiguousWire).toBe(true);
      expect(Math.abs(sk3d.wireframe!.totalLengthMm - exactLen)).toBeLessThanOrEqual(1e-9);
      expect(sk3d.boundingBox).not.toBeNull();
    } finally {
      session.dispose();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('proves exact RH & LH helix3d length <= 1e-6 mm and Pappus-Guldinus tube sweep <= 1e-5 rel', () => {
    const R = 10;
    const P = 5;
    const H = 20;
    const exactLen = computeHelix3DArcLength(R, P, H);
    const tubeR = 1.5;
    const expectedVol = Math.PI * tubeR * tubeR * exactLen;

    for (const leftHanded of [false, true]) {
      const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
      try {
        const ev1 = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch3d',
            params: {
              entities: [
                {
                  id: 'h1',
                  kind: 'helix3d',
                  origin: [0, 0, 0],
                  axis: [0, 0, 1],
                  pitchMm: P,
                  heightMm: H,
                  radiusMm: R,
                  leftHanded,
                },
              ],
            },
          },
        });
        const sk3dId = ev1.lastAddedFeatureId!;
        const sk3d = ev1.features[0] as EvaluatedSketch3DFeature;
        expect(Math.abs(sk3d.wireframe!.totalLengthMm - exactLen)).toBeLessThanOrEqual(1e-6);
        expect(sk3d.wireframe!.isSingleContiguousWire).toBe(true);

        // Place circular cross-section orthogonal to initial helix tangent at (R, 0, 0)
        const s = leftHanded ? -1 : 1;
        const ty = s * 2 * Math.PI * R;
        const tz = P;
        const tLen = Math.hypot(ty, tz);
        const tangent: Vec3 = [0, ty / tLen, tz / tLen];
        const radial: Vec3 = [1, 0, 0];
        const binormal: Vec3 = [0, -tangent[2], tangent[1]];

        const ev2 = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'datumPlane',
            params: {
              definition: {
                kind: 'throughThreePoints',
                p1: [R, 0, 0],
                p2: [R + radial[0], radial[1], radial[2]],
                p3: [R + binormal[0], binormal[1], binormal[2]],
              },
            },
          },
        });
        const planeId = ev2.lastAddedFeatureId!;
        const ev3 = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeCircleSketch(tubeR, { kind: 'datumPlane', datumFeatureId: planeId }, 't'),
          },
        });
        const profId = ev3.lastAddedFeatureId!;
        const ev4 = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sweep',
            params: {
              profileSketchFeatureId: profId,
              spine: { kind: 'sketch3d', sketch3dFeatureId: sk3dId },
              mode: 'fixed',
            },
          },
        });
        const swept = ev4.features.find((f) => f.kind === 'sweep')!;
        expect(swept.volume).toBeGreaterThan(0);
        const volRel = Math.abs(swept.volume - expectedVol) / expectedVol;
        expect(volRel).toBeLessThanOrEqual(1e-5);
      } finally {
        session.dispose();
      }
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  }, 30_000);

  it('proves spline3d + SweepMode.Auxiliary 3D guide rail sweep (10x6 along 40 mm Z-spine <= 1e-5 rel)', () => {
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      const evProf = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: makeRectSketch(10, 6, { kind: 'origin', plane: 'XY' }, 'r'),
        },
      });
      const profId = evProf.lastAddedFeatureId!;

      const evSpine = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch3d',
          params: {
            entities: [{ id: 'zline', kind: 'line3d', start: [0, 0, 0], end: [0, 0, 40] }],
          },
        },
      });
      const spineId = evSpine.lastAddedFeatureId!;

      // 3D spatial spline guide rail twisting around Z-axis at radius 12 mm
      const guidePts: Vec3[] = [0, 10, 20, 30, 40].map((z) => {
        const a = (z / 40) * (Math.PI / 2);
        return [12 * Math.cos(a), 12 * Math.sin(a), z];
      });
      const evGuide = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch3d',
          params: {
            entities: [
              { id: 'rail', kind: 'spline3d', points: guidePts },
              {
                id: 'ref-axis',
                kind: 'line3d',
                start: [0, 0, -5],
                end: [0, 0, 45],
                construction: true,
              },
            ],
          },
        },
      });
      const guideId = evGuide.lastAddedFeatureId!;
      const guideEval = evGuide.features.find((f) => f.id === guideId) as EvaluatedSketch3DFeature;
      expect(guideEval.wireframe!.isSingleContiguousWire).toBe(true);
      expect(guideEval.wireframe!.primarySegmentsMm.length).toBeGreaterThan(0);
      expect(guideEval.wireframe!.constructionSegmentsMm.length).toBe(6);

      const evSweep = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sweep',
          params: {
            profileSketchFeatureId: profId,
            spine: { kind: 'sketch3d', sketch3dFeatureId: spineId },
            mode: 'auxiliary',
            auxSpine: { kind: 'sketch3d', sketch3dFeatureId: guideId },
            guideContact: 'none',
            curvilinearEquivalence: false,
          },
        },
      });
      const sweepFeat = evSweep.features.find((f) => f.kind === 'sweep')!;
      expect(Math.abs(sweepFeat.volume - 2400) / 2400).toBeLessThanOrEqual(1e-5);

      // Verify K-11 validity via STEP round-trip
      const step = session.exportStep({ schema: 'AP242' });
      const reimported = kernel.importStep(step);
      try {
        expect(kernel.isValidShape(reimported)).toBe(true);
        expect(Math.abs(kernel.getVolume(reimported) - 2400) / 2400).toBeLessThanOrEqual(1e-5);
      } finally {
        kernel.releaseShape(reimported);
      }
    } finally {
      session.dispose();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('proves curveOnSurface3d on R=20 mm cylinder lies on x^2+y^2=20^2 within <= 1e-4 mm across horology & machining', () => {
    for (const profile of ['horology', 'machining'] as const) {
      const session = new DocumentSession(kernel, [], { precisionProfile: profile });
      try {
        const evCyl = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'cylinder',
            params: { radius: 20, height: 40 },
          },
        });
        const cylId = evCyl.lastAddedFeatureId!;
        const faces = session.getFeatureFaces(cylId);
        const cylFace = faces.find((f) => f.surfaceKind === 'cylinder')!;
        expect(cylFace).toBeDefined();

        const surfacePts: Vec3[] = [0, 0.4, 0.8, 1.2].map((ang, i) => [
          20 * Math.cos(ang),
          20 * Math.sin(ang),
          5 + i * 9,
        ]);
        const ev3d = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch3d',
            params: {
              entities: [
                {
                  id: 'cos1',
                  kind: 'curveOnSurface3d',
                  targetFeatureId: cylId,
                  face: {
                    topoTag: cylFace.topoTag,
                    faceIndex: cylFace.faceIndex,
                    normalHint: cylFace.normal,
                    centroidHint: cylFace.centroid,
                    areaHint: cylFace.area,
                  },
                  points: surfacePts,
                },
              ],
            },
          },
        });
        const sk3d = ev3d.features.find((f) => f.kind === 'sketch3d') as EvaluatedSketch3DFeature;
        expect(sk3d.wireframe).not.toBeNull();
        const segs = sk3d.wireframe!.primarySegmentsMm;
        expect(segs.length).toBeGreaterThan(0);
        let maxRadErr = 0;
        for (let i = 0; i < segs.length; i += 3) {
          const r = Math.hypot(segs[i]!, segs[i + 1]!);
          maxRadErr = Math.max(maxRadErr, Math.abs(r - 20));
        }
        expect(maxRadErr).toBeLessThanOrEqual(1e-4);
      } finally {
        session.dispose();
      }
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('proves K-11, K-08 deterministic STEP AP242 round-trip (<= 1e-6 rel) & watertight mesh across all 3 profiles', () => {
    const profiles: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];
    for (const profile of profiles) {
      const session = new DocumentSession(kernel, [], { precisionProfile: profile });
      try {
        const evProf = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeCircleSketch(3, { kind: 'origin', plane: 'XY' }, 'p'),
          },
        });
        const profId = evProf.lastAddedFeatureId!;
        // Contiguous 3D line + 3D tangent arc composite path
        const ev3d = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch3d',
            params: {
              entities: [
                { id: 'seg1', kind: 'line3d', start: [0, 0, 0], end: [0, 0, 20] },
                {
                  id: 'seg2',
                  kind: 'arc3d',
                  start: [0, 0, 20],
                  mid: [10 - 10 * Math.SQRT1_2, 0, 20 + 10 * Math.SQRT1_2],
                  end: [10, 0, 30],
                },
              ],
            },
          },
        });
        const sk3dId = ev3d.lastAddedFeatureId!;
        const evSweep = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sweep',
            params: {
              profileSketchFeatureId: profId,
              spine: { kind: 'sketch3d', sketch3dFeatureId: sk3dId },
              mode: 'fixed',
            },
          },
        });
        const sweepFeat = evSweep.features.find((f) => f.kind === 'sweep')!;
        expect(sweepFeat.mesh).not.toBeNull();
        // Watertight 2-manifold mesh (X-10: 0 open edges, 0 non-manifold edges)
        const topo = countOpenAndNonManifoldEdges(
          sweepFeat.mesh!.positions,
          sweepFeat.mesh!.indices,
        );
        expect(topo.openEdges).toBe(0);
        expect(topo.nonManifoldEdges).toBe(0);

        // K-08 deterministic AP242 STEP export (excluding sketch3d wire from solid export)
        const step1 = session.exportStep({ schema: 'AP242' });
        const step2 = session.exportStep({ schema: 'AP242' });
        expect(sha256(step1)).toBe(sha256(step2));

        const reimported = kernel.importStep(step1);
        try {
          expect(kernel.isValidShape(reimported)).toBe(true);
          expect(kernel.getSubShapeCount(reimported, 'solid')).toBe(1);
          const rtVol = kernel.getVolume(reimported);
          expect(Math.abs(rtVol - sweepFeat.volume) / sweepFeat.volume).toBeLessThanOrEqual(1e-6);
        } finally {
          kernel.releaseShape(reimported);
        }
      } finally {
        session.dispose();
      }
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  }, 30_000);

  it('proves E-04 v1 persistence, F-07 undo/redo, F-08 warm==cold, param bindings, configs, entityIds subset & timeline-reorder', () => {
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    let persistedJson = '';
    let warmHash = '';
    try {
      // Base cylinder for curveOnSurface3d dependency check
      const evCyl = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'cylinder', params: { radius: 20, height: 30 } },
      });
      const cylId = evCyl.lastAddedFeatureId!;
      const cylFace = session
        .getFeatureFaces(cylId)
        .find((f) => f.surfaceKind === 'cylinder')!;

      const evProf = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: makeRectSketch(4, 4, { kind: 'origin', plane: 'XY' }, 'b'),
        },
      });
      const profId = evProf.lastAddedFeatureId!;

      // Multi-entity 3D sketch: vertical line + helix + curveOnSurface3d + polyline
      const evSk3d = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch3d',
          params: {
            entities: [
              { id: 'stem', kind: 'line3d', start: [0, 0, 0], end: [0, 0, 25] },
              {
                id: 'coil',
                kind: 'helix3d',
                origin: [40, 0, 0],
                axis: [0, 0, 1],
                pitchMm: 5,
                heightMm: 20,
                radiusMm: 8,
                construction: true,
              },
              {
                id: 'poly',
                kind: 'polyline3d',
                points: [
                  [0, 30, 0],
                  [10, 30, 5],
                  [10, 40, 10],
                ],
                construction: true,
              },
              {
                id: 'surf',
                kind: 'curveOnSurface3d',
                targetFeatureId: cylId,
                face: {
                  topoTag: cylFace.topoTag,
                  faceIndex: cylFace.faceIndex,
                  normalHint: cylFace.normal,
                  centroidHint: cylFace.centroid,
                  areaHint: cylFace.area,
                },
                points: [
                  [20, 0, 5],
                  [0, 20, 15],
                ],
                construction: true,
              },
            ],
          },
        },
      });
      const sk3dId = evSk3d.lastAddedFeatureId!;

      // Sweep using explicit entityIds subset ('stem')
      const evSweep = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sweep',
          params: {
            profileSketchFeatureId: profId,
            spine: { kind: 'sketch3d', sketch3dFeatureId: sk3dId, entityIds: ['stem'] },
            mode: 'fixed',
          },
        },
      });
      const sweepId = evSweep.lastAddedFeatureId!;
      expect(evSweep.features.find((f) => f.id === sweepId)!.volume).toBeCloseTo(4 * 4 * 25, 3);

      // Parameter bindings + DocumentConfigurationTable driving stem.end.z & coil.pitchMm & poly.points.1.z
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'stemH', expression: '25 mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'coilPitch', expression: '5 mm' },
      });
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: sk3dId, targetPath: 'entity.stem.end.z', expression: 'stemH' },
      });
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: sk3dId, targetPath: 'entity.coil.pitchMm', expression: 'coilPitch' },
      });
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: sk3dId, targetPath: 'entity.poly.points.1.z', expression: 'stemH / 2' },
      });

      session.execute({
        type: 'UPSERT_CONFIGURATION',
        row: { id: 'tall', name: 'Tall', parameterOverrides: { stemH: '40', coilPitch: '8' } },
      });
      const evBeforeConfigHash = hashEvaluationSnapshot(session);
      const evTall = session.execute({
        type: 'SET_ACTIVE_CONFIGURATION',
        configurationId: 'tall',
      });
      expect(evTall.features.find((f) => f.id === sweepId)!.volume).toBeCloseTo(4 * 4 * 40, 2);
      const tallSk3d = evTall.features.find((f) => f.id === sk3dId) as EvaluatedSketch3DFeature;
      expect(
        tallSk3d.params.entities[1]!.kind === 'helix3d' && tallSk3d.params.entities[1]!.pitchMm,
      ).toBe(8);
      expect(
        tallSk3d.params.entities[2]!.kind === 'polyline3d' &&
          tallSk3d.params.entities[2]!.points[1]![2],
      ).toBe(20);
      const tallHash = hashEvaluationSnapshot(session);

      // F-07 Undo / Redo hash parity
      session.undo();
      expect(hashEvaluationSnapshot(session)).toBe(evBeforeConfigHash);
      session.redo();
      expect(hashEvaluationSnapshot(session)).toBe(tallHash);

      // timeline-reorder dependency enforcement:
      // 1. Cannot move sketch3d past dependent sweep
      expect(() =>
        session.execute({ type: 'REORDER_FEATURE', featureId: sk3dId, targetIndex: 3 }),
      ).toThrow(TimelineReorderError);
      // 2. Cannot move sketch3d before curveOnSurface3d target cylinder (index 0)
      expect(() =>
        session.execute({ type: 'REORDER_FEATURE', featureId: sk3dId, targetIndex: 0 }),
      ).toThrow(TimelineReorderError);

      // E-04 additive v1 persistence + F-08 warm == cold rebuild parity
      warmHash = hashEvaluationSnapshot(session);
      persistedJson = serializeDocument(session.evaluate().state);
      const parsed = deserializeDocument(persistedJson);
      expect(parsed.schemaVersion).toBe(CURRENT_DOCUMENT_SCHEMA_VERSION);
      expect(CURRENT_DOCUMENT_SCHEMA_VERSION).toBe(1);
    } finally {
      session.dispose();
    }

    // Cold rebuild from persisted JSON
    const coldSession = DocumentSession.fromJSON(kernel, persistedJson);
    try {
      expect(hashEvaluationSnapshot(coldSession)).toBe(warmHash);
    } finally {
      coldSession.dispose();
    }

    // Legacy v1 document without sketch3d counter opens with 0 breaks
    const legacySession = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 10, depth: 10, height: 10 } },
    ]);
    let legacyJson = '';
    try {
      legacyJson = serializeDocument(legacySession.evaluate().state);
    } finally {
      legacySession.dispose();
    }
    expect(legacyJson).not.toContain('"sketch3d"');
    const restoredLegacy = DocumentSession.fromJSON(kernel, legacyJson);
    try {
      expect(restoredLegacy.evaluate().totalVisibleVolume).toBeCloseTo(1000, 6);
    } finally {
      restoredLegacy.dispose();
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('enforces adversarial negative controls & Planar-Only Operation Guard with P-13 = 0', () => {
    // Kernel-level invalid inputs
    expect(() => kernel.createLine3DEdgeShape([0, 0, 0], [0, 0, 0])).toThrow(RangeError);
    expect(() => kernel.createArc3DEdgeShape([0, 0, 0], [5, 0, 0], [10, 0, 0])).toThrow(RangeError);
    const tmpEdge = kernel.createLine3DEdgeShape([0, 0, 0], [10, 0, 0]);
    try {
      expect(() => kernel.sampleWireframePolylines(tmpEdge, { deflectionMm: 0 })).toThrow(
        RangeError,
      );
      expect(() => kernel.sampleWireframePolylines(tmpEdge, { deflectionMm: -0.1 })).toThrow(
        RangeError,
      );
    } finally {
      kernel.releaseShape(tmpEdge);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      // 1. Degenerate sketch3d additions fail transactionally without leaking handles
      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch3d',
            params: {
              entities: [
                { id: 'bad-arc', kind: 'arc3d', start: [0, 0, 0], mid: [1, 1, 1], end: [2, 2, 2] },
              ],
            },
          },
        }),
      ).toThrow(RangeError);
      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch3d',
            params: {
              entities: [{ id: 'bad-line', kind: 'line3d', start: [1, 1, 1], end: [1, 1, 1] }],
            },
          },
        }),
      ).toThrow(RangeError);
      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch3d',
            params: {
              entities: [
                {
                  id: 'bad-helix',
                  kind: 'helix3d',
                  origin: [0, 0, 0],
                  axis: [0, 0, 1],
                  pitchMm: -5,
                  heightMm: 20,
                  radiusMm: 10,
                },
              ],
            },
          },
        }),
      ).toThrow(RangeError);

      // 2. Non-contiguous multi-wire sketch3d evaluates as compound & is rejected as sweep spine
      const evProf = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: makeCircleSketch(2, { kind: 'origin', plane: 'XY' }, 'neg'),
        },
      });
      const profId = evProf.lastAddedFeatureId!;

      const evDisjoint = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch3d',
          params: {
            entities: [
              { id: 'd1', kind: 'line3d', start: [0, 0, 0], end: [0, 0, 10] },
              { id: 'd2', kind: 'line3d', start: [50, 0, 0], end: [50, 0, 10] },
            ],
          },
        },
      });
      const disjointId: FeatureId = evDisjoint.lastAddedFeatureId!;
      const disjointEval = evDisjoint.features.find(
        (f) => f.id === disjointId,
      ) as EvaluatedSketch3DFeature;
      expect(disjointEval.wireframe!.isSingleContiguousWire).toBe(false);
      expect(disjointEval.wireframe!.totalLengthMm).toBeCloseTo(20, 6);

      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sweep',
            params: {
              profileSketchFeatureId: profId,
              spine: { kind: 'sketch3d', sketch3dFeatureId: disjointId },
            },
          },
        }),
      ).toThrow(TopologyOperationError);

      // 3. Planar-Only Operation Guard: extrude AND revolve targeting sketch3d must throw structured error
      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'extrude',
            params: {
              sketchFeatureId: disjointId,
              extent: { kind: 'blind', distance: 10, direction: 'normal' },
              operation: 'new',
            },
          },
        }),
      ).toThrow(TopologyOperationError);

      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'revolve',
            params: {
              sketchFeatureId: disjointId,
              axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
              angleRad: Math.PI,
              direction: 'positive',
              operation: 'new',
            },
          },
        }),
      ).toThrow(TopologyOperationError);

      // 4. Suppressing sketch3d releases its handle and cascade-suppresses nothing improperly
      const evSup = session.execute({
        type: 'SET_FEATURE_SUPPRESSED',
        featureId: disjointId,
        suppressed: true,
      });
      const supFeat = evSup.features.find((f) => f.id === disjointId) as EvaluatedSketch3DFeature;
      expect(supFeat.suppressed).toBe(true);
      expect(supFeat.wireframe).toBeNull();
      expect(supFeat.boundingBox).toBeNull();
      expect(kernel.getActiveShapeCount()).toBe(0);
    } finally {
      session.dispose();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
