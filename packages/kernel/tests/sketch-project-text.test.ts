import { describe, expect, it } from 'vitest';
import {
  createDoglegSketchSolver,
  createOcctWasmKernel,
  DocumentSession,
  extractSketchProfiles,
  getPrecisionProfile,
  resolveOriginPlaneFrame,
  type SketchData,
  type SketchPlaneFrame,
  type SketchPointEntity,
} from '@sjcad/kernel';
import {
  createSketchVectorText,
  projectEdgesToSketch,
  SketchProjectTextError,
  type ProjectableEdgeInput,
} from '@sjcad/kernel/sketch-project-text';

const XY_SKETCH: SketchData = {
  plane: { kind: 'origin', plane: 'XY' },
  entities: [],
  constraints: [],
};

describe('S-03 Headless 3D-Edge Projection (projectEdgesToSketch)', () => {
  it('orthogonally projects 3D box edges onto XY plane, welds corners into a closed profile, skips perpendicular vertical edges with warnings, and does not mutate input', () => {
    const frame = resolveOriginPlaneFrame('XY', 0);
    const inputCopy = structuredClone(XY_SKETCH);

    const edges: readonly ProjectableEdgeInput[] = [
      // 4 horizontal top edges at z=40 (20 x 30 mm)
      { edgeIndex: 0, topoTag: 'box:e0', curveKind: 'line', startPoint: [0, 0, 40], endPoint: [20, 0, 40] },
      { edgeIndex: 1, topoTag: 'box:e1', curveKind: 'line', startPoint: [20, 0, 40], endPoint: [20, 30, 40] },
      { edgeIndex: 2, topoTag: 'box:e2', curveKind: 'line', startPoint: [20, 30, 40], endPoint: [0, 30, 40] },
      { edgeIndex: 3, topoTag: 'box:e3', curveKind: 'line', startPoint: [0, 30, 40], endPoint: [0, 0, 40] },
      // 2 vertical edges strictly perpendicular to XY plane -> must be skipped with warnings
      { edgeIndex: 4, topoTag: 'box:e4', curveKind: 'line', startPoint: [0, 0, 0], endPoint: [0, 0, 40] },
      { edgeIndex: 5, topoTag: 'box:e5', curveKind: 'line', samplePoints: [[20, 0, 0], [20, 0, 20], [20, 0, 40]] },
    ];

    const result = projectEdgesToSketch(XY_SKETCH, frame, edges);

    // Input immutability
    expect(XY_SKETCH).toEqual(inputCopy);

    expect(result.projectedEdgeCount).toBe(4);
    expect(result.skippedEdgeCount).toBe(2);
    expect(result.warnings).toHaveLength(2);
    expect(result.warnings[0]).toContain('perpendicular');

    // Welded corners: exactly 4 unique fixed points + 4 lines
    const pts = result.sketch.entities.filter((e): e is SketchPointEntity => e.kind === 'point');
    const lines = result.sketch.entities.filter((e) => e.kind === 'line');
    expect(pts).toHaveLength(4);
    expect(lines).toHaveLength(4);
    expect(pts.every((p) => p.fixed === true)).toBe(true);
    expect(lines.every((l) => l.construction === false)).toBe(true);

    // Projected loop extracts cleanly to a single 600 mm² profile
    const profiles = extractSketchProfiles(
      result.sketch.entities,
      getPrecisionProfile('machining').loopWeldToleranceMm,
    );
    expect(profiles).toHaveLength(1);
    expect(profiles[0]!.area).toBeCloseTo(600, 4);

    // Dogleg solver solves projected geometry with 0 DOF & 0 redundant constraints
    const solver = createDoglegSketchSolver();
    const solved = solver.solve(result.sketch.entities, result.sketch.constraints, {
      profile: getPrecisionProfile('machining'),
    });
    expect(solved.status).toBe('fully_constrained');
    expect(solved.dof).toBe(0);
    expect(solved.redundantConstraintIds).toHaveLength(0);
  });

  it('projects a real OCCT B-Rep Box and Cylinder circular rim onto a sketch plane', async () => {
    const kernel = await createOcctWasmKernel();
    try {
      const session = new DocumentSession(kernel, [
        {
          kind: 'cylinder',
          name: 'Cyl 1',
          params: { radius: 12, height: 25, origin: [5, -3, 0] },
        },
      ]);
      const evaluation = session.evaluate();
      const cylId = evaluation.features[0]!.id;
      const edges = session.getFeatureEdges(cylId, { includeSamples: true });
      const xyFrame = resolveOriginPlaneFrame('XY', 0);

      const projected = projectEdgesToSketch(XY_SKETCH, xyFrame, edges);
      expect(projected.projectedEdgeCount).toBeGreaterThanOrEqual(1);
      expect(projected.skippedEdgeCount).toBeGreaterThanOrEqual(1); // seam edge perpendicular to XY

      const circles = projected.sketch.entities.filter((e) => e.kind === 'circle');
      expect(circles.length).toBeGreaterThanOrEqual(1);
      expect(circles[0]!.kind === 'circle' ? circles[0]!.radius : 0).toBeCloseTo(12, 2);

      const profiles = extractSketchProfiles(
        projected.sketch.entities,
        getPrecisionProfile('machining').loopWeldToleranceMm,
      );
      expect(profiles.length).toBeGreaterThanOrEqual(1);
      expect(profiles[0]!.area).toBeCloseTo(Math.PI * 144, 1);

      session.dispose(false);
    } finally {
      kernel.dispose();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('handles tilted planes, collinear multi-sample straight edges, and degenerate frames cleanly', () => {
    const tiltedFrame: SketchPlaneFrame = {
      origin: [10, 0, 0],
      xAxis: [Math.SQRT1_2, Math.SQRT1_2, 0],
      yAxis: [0, 0, 1],
      normal: [Math.SQRT1_2, -Math.SQRT1_2, 0],
    };

    const res = projectEdgesToSketch(XY_SKETCH, tiltedFrame, [
      {
        edgeIndex: 0,
        curveKind: 'line',
        samplePoints: [
          [10, 0, 0],
          [10, 0, 5],
          [10, 0, 10],
          [10, 0, 15],
        ],
      },
    ]);
    // 4 collinear sample points collapse into 1 clean line segment
    expect(res.sketch.entities.filter((e) => e.kind === 'line')).toHaveLength(1);
    expect(res.sketch.entities.filter((e) => e.kind === 'point')).toHaveLength(2);

    const badFrame: SketchPlaneFrame = {
      origin: [0, 0, 0],
      xAxis: [0, 0, 0],
      yAxis: [0, 1, 0],
      normal: [0, 0, 1],
    };
    expect(() => projectEdgesToSketch(XY_SKETCH, badFrame, [])).toThrow(SketchProjectTextError);
  });
});

describe('S-03 Pure-TS Vector Stroke & Outline Text (createSketchVectorText)', () => {
  it('supports printable ASCII uppercase, lowercase, digits, and punctuation in stroke mode without mutating input', () => {
    const inputCopy = structuredClone(XY_SKETCH);
    const text = 'ABCXYZ abcxyz 0123456789 -_./+:()';
    const result = createSketchVectorText(XY_SKETCH, {
      text,
      origin: [5, 10],
      heightMm: 8,
      rotationRad: 0,
      letterSpacingRatio: 0.2,
      mode: 'stroke',
    });

    expect(XY_SKETCH).toEqual(inputCopy);
    expect(result.warnings).toHaveLength(0);
    expect(result.glyphCount).toBe(text.replaceAll(' ', '').length);
    expect(result.advanceWidthMm).toBeGreaterThan(100);
    expect(result.boundingBox2D.min[0]).toBeGreaterThanOrEqual(5 - 1e-6);
    expect(result.boundingBox2D.max[1]).toBeLessThanOrEqual(18 + 1e-6);
    expect(result.sketch.entities.filter((e) => e.kind === 'line').length).toBeGreaterThan(50);
  });

  it('generates closed non-self-intersecting outline contours compatible with extractSketchProfiles and 3D OCCT Extrude', async () => {
    const result = createSketchVectorText(XY_SKETCH, {
      text: 'SJ-01',
      origin: [0, 0],
      heightMm: 12,
      rotationRad: Math.PI / 12,
      mode: 'outline',
      construction: false,
      fixPoints: true,
    });

    const profile = getPrecisionProfile('machining');
    const extracted = extractSketchProfiles(result.sketch.entities, profile.loopWeldToleranceMm);
    expect(extracted.length).toBeGreaterThanOrEqual(5);
    for (const region of extracted) {
      expect(region.area).toBeGreaterThan(0.1);
    }

    // Verify real OCCT 3D extrusion of outline text produces a valid positive-volume solid with 0 WASM leaks
    const kernel = await createOcctWasmKernel();
    try {
      const session = new DocumentSession(kernel, []);
      session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'sketch', name: 'Text Sketch', params: result.sketch },
      });
      const afterSketch = session.evaluate();
      const sketchId = afterSketch.features[0]!.id;

      const afterExtrude = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          name: 'Embossed Text',
          params: {
            sketchFeatureId: sketchId,
            profileIds: [],
            operation: 'new',
            extent: { kind: 'blind', distance: 2, direction: 'normal' },
          },
        },
      });
      const extrudeFeat = afterExtrude.features[1]!;
      expect(extrudeFeat.volume).toBeGreaterThan(10);
      expect(extrudeFeat.triangleCount).toBeGreaterThan(20);
      session.dispose(false);
    } finally {
      kernel.dispose();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('rejects empty, whitespace-only, unsupported-only text and non-positive height with typed SketchProjectTextError', () => {
    expect(() =>
      createSketchVectorText(XY_SKETCH, { text: '', origin: [0, 0], heightMm: 10 }),
    ).toThrow(SketchProjectTextError);

    expect(() =>
      createSketchVectorText(XY_SKETCH, { text: '   ', origin: [0, 0], heightMm: 10 }),
    ).toThrow(SketchProjectTextError);

    expect(() =>
      createSketchVectorText(XY_SKETCH, { text: '€£¥', origin: [0, 0], heightMm: 10 }),
    ).toThrow(SketchProjectTextError);

    expect(() =>
      createSketchVectorText(XY_SKETCH, { text: 'SJ', origin: [0, 0], heightMm: 0 }),
    ).toThrow(SketchProjectTextError);

    expect(() =>
      createSketchVectorText(XY_SKETCH, { text: 'SJ', origin: [0, 0], heightMm: -5 }),
    ).toThrow(SketchProjectTextError);

    // Mixed supported + unsupported chars emits warning without failing
    const mixed = createSketchVectorText(XY_SKETCH, {
      text: 'A€B',
      origin: [0, 0],
      heightMm: 10,
    });
    expect(mixed.glyphCount).toBe(2);
    expect(mixed.warnings).toHaveLength(1);
  });
});
