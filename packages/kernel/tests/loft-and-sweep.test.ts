import { describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  PRECISION_PROFILES,
  type EdgeDescriptor,
  type PrecisionProfileId,
  type SketchEntity,
  type TopoEdgeSelector,
} from '../src/index.js';

function toEdgeSelector(edge: EdgeDescriptor): TopoEdgeSelector {
  return {
    topoTag: edge.topoTag,
    edgeIndex: edge.edgeIndex,
    midPointHint: edge.midPoint,
    tangentHint: edge.tangent,
    lengthHint: edge.length,
  };
}

function createCircleSketchEntities(
  prefix: string,
  cx: number,
  cy: number,
  radius: number,
): readonly SketchEntity[] {
  return [
    { id: `${prefix}-c`, kind: 'point', x: cx, y: cy, construction: false, fixed: true },
    {
      id: `${prefix}-circle`,
      kind: 'circle',
      centerPointId: `${prefix}-c`,
      radius,
      construction: false,
    },
  ];
}

describe('M3.1b Multi-Section Loft & Path Sweep', () => {
  it('computes exact analytical Loft frustum, flipped-plane smooth 3-section loft, apex pyramid, downstream Fillet, and STEP export', async () => {
    const kernel = await createOcctWasmKernel();
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      // (a) Square-to-square ruled frustum: 20x20 at z=0 -> 10x10 at z=12 (centered at (10,10)).
      // Exact analytical volume = h/3 * (A1 + A2 + sqrt(A1*A2)) = 12/3 * (400 + 100 + 200) = 2800.0 mm^3.
      const base20 = createRectangleSketchPrimitives([0, 0], 20, 20, {
        idPrefix: 's0',
        fixOrigin: true,
        constrainDimensions: true,
      });
      const top10 = createRectangleSketchPrimitives([5, 5], 10, 10, {
        idPrefix: 's1',
        fixOrigin: true,
        constrainDimensions: true,
      });

      const sk0Id = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY', offset: 0 },
            entities: base20.entities,
            constraints: base20.constraints,
          },
        },
      }).lastAddedFeatureId!;

      const sk1Id = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY', offset: 12 },
            entities: top10.entities,
            constraints: top10.constraints,
          },
        },
      }).lastAddedFeatureId!;

      const frustumEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'loft',
          params: {
            sections: [{ sketchFeatureId: sk0Id }, { sketchFeatureId: sk1Id }],
            isSolid: true,
            ruled: true,
          },
        },
      });
      const frustumId = frustumEval.lastAddedFeatureId!;
      const frustumFeat = frustumEval.features.find((f) => f.id === frustumId)!;
      expect(frustumFeat.volume).toBeCloseTo(2800.0, 2);

      // Verify persistent cap tags and apply downstream Fillet on a capEnd edge + STEP export.
      const frustumFaces = session.getFeatureFaces(frustumId);
      expect(frustumFaces.some((f) => f.topoTag === `${frustumId}:capStart`)).toBe(true);
      expect(frustumFaces.some((f) => f.topoTag === `${frustumId}:capEnd`)).toBe(true);

      const capEndEdge = session
        .getFeatureEdges(frustumId)
        .find((e) => !e.isSeam && e.topoTag.includes(`${frustumId}:capEnd`))!;
      expect(capEndEdge).toBeDefined();

      const filletedLoftEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          params: {
            targetFeatureId: frustumId,
            edges: [toEdgeSelector(capEndEdge)],
            radius: 0.5,
          },
        },
      });
      const filletedLoftId = filletedLoftEval.lastAddedFeatureId!;
      expect(filletedLoftEval.features.find((f) => f.id === filletedLoftId)!.volume).toBeLessThan(
        2800.0,
      );
      expect(
        filletedLoftEval.features.find((f) => f.id === filletedLoftId)!.volume,
      ).toBeGreaterThan(2790.0);

      const stepText = session.exportStep({ featureId: filletedLoftId, schema: 'AP242' });
      expect(stepText).toContain('ISO-10303-21;');
      expect(stepText).toContain('END-ISO-10303-21;');

      // (b) Smooth 3-section loft with middle section on a FLIPPED-NORMAL DatumPlane (zero hourglass twist).
      const flippedDatumId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'offsetFromPlane',
              basePlane: { kind: 'origin', plane: 'XY' },
              offset: 10,
              flipNormal: true,
            },
          },
        },
      }).lastAddedFeatureId!;

      const secA = createRectangleSketchPrimitives([40, 0], 12, 12, {
        idPrefix: 'sm0',
        fixOrigin: true,
        constrainDimensions: true,
      });
      // Because flipNormal negates yAxis (xAxis unchanged), y in [-14, -2] on flipped plane maps to world y in [2, 14] (centered at [46, 6] if y in [-14, 2]).
      // Place centered at world (46, 6): on flipped plane (xAxis=+X, yAxis=-Y), local (40, -12) -> world (40, 12); local width 12, height 12 from (38, -14) covers world x=[38..54], y=[-2..14].
      const secB = createRectangleSketchPrimitives([38, -14], 16, 16, {
        idPrefix: 'sm1',
        fixOrigin: true,
        constrainDimensions: true,
      });
      const secC = createRectangleSketchPrimitives([40, 0], 12, 12, {
        idPrefix: 'sm2',
        fixOrigin: true,
        constrainDimensions: true,
      });

      const sm0Id = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY', offset: 0 },
            entities: secA.entities,
            constraints: secA.constraints,
          },
        },
      }).lastAddedFeatureId!;
      const sm1Id = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'datumPlane', datumFeatureId: flippedDatumId },
            entities: secB.entities,
            constraints: secB.constraints,
          },
        },
      }).lastAddedFeatureId!;
      const sm2Id = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY', offset: 20 },
            entities: secC.entities,
            constraints: secC.constraints,
          },
        },
      }).lastAddedFeatureId!;

      const smoothLoftEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'loft',
          params: {
            sections: [
              { sketchFeatureId: sm0Id },
              { sketchFeatureId: sm1Id },
              { sketchFeatureId: sm2Id },
            ],
            isSolid: true,
            ruled: false,
          },
        },
      });
      const smoothFeat = smoothLoftEval.features.find(
        (f) => f.id === smoothLoftEval.lastAddedFeatureId,
      )!;
      // Straight prism 12x12x20 would be 2880; bulging to 16x16 at mid-height yields > 3500 mm^3 (an hourglass twist would collapse well below 2880!).
      expect(smoothFeat.volume).toBeGreaterThan(3500);
      expect(smoothFeat.boundingBox!.min[2]).toBeCloseTo(0, 3);
      expect(smoothFeat.boundingBox!.max[2]).toBeCloseTo(20, 3);

      // (c) Pyramid loft with apex endVertex: 20x20 base at z=0 to apex [10, 10, 15].
      // Exact analytical volume = 1/3 * 400 * 15 = 2000.0 mm^3.
      const pyramidEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'loft',
          params: {
            sections: [{ sketchFeatureId: sk0Id }],
            isSolid: true,
            ruled: true,
            endVertex: [10, 10, 15],
          },
        },
      });
      const pyramidId = pyramidEval.lastAddedFeatureId!;
      const pyramidFeat = pyramidEval.features.find((f) => f.id === pyramidId)!;
      expect(pyramidFeat.volume).toBeCloseTo(2000.0, 2);
      expect(pyramidFeat.boundingBox!.max[2]).toBeCloseTo(15, 4);

      // Deterministic undo/redo on pyramid loft.
      const afterUndo = session.undo();
      expect(afterUndo.features.some((f) => f.id === pyramidId)).toBe(false);
      const afterRedo = session.redo();
      expect(afterRedo.features.find((f) => f.id === pyramidId)!.volume).toBeCloseTo(2000.0, 2);
    } finally {
      session.dispose(false);
      expect(kernel.getActiveShapeCount()).toBe(0);
      kernel.dispose();
    }
  });

  it('computes exact analytical Sweeps: straight circular pipe, 90° arc Pappus bend, and Linear scaling law (auto lawLength)', async () => {
    const kernel = await createOcctWasmKernel();
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      // (a) Circular profile (R = 3 mm on XY) swept along straight Z line (L = 20 mm on XZ).
      // Exact cylinder volume = pi * 9 * 20 = 180*pi mm^3.
      const circleSkId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY' },
            entities: createCircleSketchEntities('prof-c', 0, 0, 3),
            constraints: [],
          },
        },
      }).lastAddedFeatureId!;

      const lineSpineSkId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XZ' },
            entities: [
              { id: 'sp0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
              { id: 'sp1', kind: 'point', x: 0, y: 20, construction: false, fixed: true },
              {
                id: 'spine-line',
                kind: 'line',
                startPointId: 'sp0',
                endPointId: 'sp1',
                construction: false,
              },
            ],
            constraints: [],
          },
        },
      }).lastAddedFeatureId!;

      const pipeEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sweep',
          params: {
            profileSketchFeatureId: circleSkId,
            spine: {
              kind: 'sketchEntities',
              sketchFeatureId: lineSpineSkId,
              entityIds: ['spine-line'],
            },
            mode: 'fixed',
            transitionMode: 'transformed',
          },
        },
      });
      const pipeId = pipeEval.lastAddedFeatureId!;
      const pipeFeat = pipeEval.features.find((f) => f.id === pipeId)!;
      expect(Math.abs(pipeFeat.volume - Math.PI * 9 * 20)).toBeLessThan(1e-2);

      // Verify persistent sweep tags (capStart, capEnd, sweepWall).
      const pipeFaces = session.getFeatureFaces(pipeId);
      expect(pipeFaces.some((f) => f.topoTag === `${pipeId}:capStart`)).toBe(true);
      expect(pipeFaces.some((f) => f.topoTag === `${pipeId}:capEnd`)).toBe(true);
      expect(pipeFaces.some((f) => f.topoTag.includes(':sweepWall:'))).toBe(true);

      // (b) 4x4 square centered at (10, 0, 0) on XZ swept along a 90° quarter-circle arc (R = 10) on XY.
      // Exact Pappus volume = A * (pi/2 * R) = 16 * 5*pi = 80*pi mm^3.
      const bendRect = createRectangleSketchPrimitives([8, -2], 4, 4, {
        idPrefix: 'bend-prof',
        fixOrigin: true,
        constrainDimensions: true,
      });
      const bendProfSkId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XZ' },
            entities: bendRect.entities,
            constraints: bendRect.constraints,
          },
        },
      }).lastAddedFeatureId!;

      const arcSpineSkId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY' },
            entities: [
              { id: 'ac', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
              { id: 'as', kind: 'point', x: 10, y: 0, construction: false, fixed: true },
              { id: 'ae', kind: 'point', x: 0, y: 10, construction: false, fixed: true },
              {
                id: 'arc-spine',
                kind: 'arc',
                centerPointId: 'ac',
                startPointId: 'as',
                endPointId: 'ae',
                radius: 10,
                ccw: true,
                construction: false,
              },
            ],
            constraints: [],
          },
        },
      }).lastAddedFeatureId!;

      const bendEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sweep',
          params: {
            profileSketchFeatureId: bendProfSkId,
            spine: {
              kind: 'sketchEntities',
              sketchFeatureId: arcSpineSkId,
              entityIds: ['arc-spine'],
            },
            mode: 'fixed',
            transitionMode: 'transformed',
          },
        },
      });
      const bendFeat = bendEval.features.find((f) => f.id === bendEval.lastAddedFeatureId)!;
      expect(Math.abs(bendFeat.volume - 80 * Math.PI)).toBeLessThan(5e-2);

      // (c) Scaling law (SweepLaw.Linear, endFactor = 0.5):
      // 4x4 square centered at (0,0) on XY swept L = 12 mm -> exact frustum 12/3 * (16 + 4 + 8) = 112.0 mm^3.
      const lawRect = createRectangleSketchPrimitives([-2, -2], 4, 4, {
        idPrefix: 'law-sq',
        fixOrigin: true,
        constrainDimensions: true,
      });
      const lawProfSkId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY' },
            entities: lawRect.entities,
            constraints: lawRect.constraints,
          },
        },
      }).lastAddedFeatureId!;

      const lawSpineSkId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XZ' },
            entities: [
              { id: 'lp0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
              { id: 'lp1', kind: 'point', x: 0, y: 12, construction: false, fixed: true },
              {
                id: 'law-line',
                kind: 'line',
                startPointId: 'lp0',
                endPointId: 'lp1',
                construction: false,
              },
            ],
            constraints: [],
          },
        },
      }).lastAddedFeatureId!;

      const lawEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sweep',
          params: {
            profileSketchFeatureId: lawProfSkId,
            spine: {
              kind: 'sketchEntities',
              sketchFeatureId: lawSpineSkId,
              entityIds: ['law-line'],
            },
            mode: 'fixed',
            transitionMode: 'transformed',
            law: { kind: 'linear', endFactor: 0.5 },
          },
        },
      });
      const lawFeat = lawEval.features.find((f) => f.id === lawEval.lastAddedFeatureId)!;
      expect(lawFeat.volume).toBeCloseTo(112.0, 2);

      // (d) Holed annular profile (outer R = 5, inner hole R = 3) swept L = 20 mm -> hollow pipe volume pi * (25 - 9) * 20 = 320*pi.
      const hollowSkId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY' },
            entities: [
              { id: 'hc', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
              { id: 'ho', kind: 'circle', centerPointId: 'hc', radius: 5, construction: false },
              { id: 'hi', kind: 'circle', centerPointId: 'hc', radius: 3, construction: false },
            ],
            constraints: [],
          },
        },
      }).lastAddedFeatureId!;
      const hollowEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sweep',
          params: {
            profileSketchFeatureId: hollowSkId,
            spine: {
              kind: 'sketchEntities',
              sketchFeatureId: lineSpineSkId,
              entityIds: ['spine-line'],
            },
          },
        },
      });
      const hollowId = hollowEval.lastAddedFeatureId!;
      const hollowFeat = hollowEval.features.find((f) => f.id === hollowId)!;
      expect(Math.abs(hollowFeat.volume - Math.PI * (25 - 9) * 20)).toBeLessThan(5e-2);
      const hollowFaces = session.getFeatureFaces(hollowId);
      expect(hollowFaces.some((f) => f.topoTag === `${hollowId}:capStart`)).toBe(true);
      expect(hollowFaces.some((f) => f.topoTag === `${hollowId}:capEnd`)).toBe(true);
    } finally {
      session.dispose(false);
      expect(kernel.getActiveShapeCount()).toBe(0);
      kernel.dispose();
    }
  });

  it('sweeps a profile along a tagged solid edge (spine.kind === "solidEdges") with boolean cut', async () => {
    const kernel = await createOcctWasmKernel();
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      const boxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 20, depth: 20, height: 10 } },
      }).lastAddedFeatureId!;

      // Pick the top-right edge along Y at x = 20, z = 10.
      const topRightEdge = session
        .getFeatureEdges(boxId)
        .find(
          (e) =>
            !e.isSeam &&
            Math.abs(e.midPoint[0] - 20) < 1e-4 &&
            Math.abs(e.midPoint[2] - 10) < 1e-4 &&
            Math.abs(e.tangent[1]) > 0.99,
        )!;
      expect(topRightEdge).toBeDefined();

      // Create a DatumPlane normal to that edge at normalizedParam = 0 (start of edge).
      const normalPlaneId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'normalToEdgeAtParam',
              sourceFeatureId: boxId,
              edge: toEdgeSelector(topRightEdge),
              normalizedParam: 0,
            },
          },
        },
      }).lastAddedFeatureId!;

      // Sketch a 2x2 square centered at (0,0) on that normal plane (so a 1x1 quadrant overlaps the box corner!).
      const grooveRect = createRectangleSketchPrimitives([-1, -1], 2, 2, {
        idPrefix: 'groove',
        fixOrigin: true,
        constrainDimensions: true,
      });
      const grooveSkId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'datumPlane', datumFeatureId: normalPlaneId },
            entities: grooveRect.entities,
            constraints: grooveRect.constraints,
          },
        },
      }).lastAddedFeatureId!;

      // Sweep along the tagged solid edge and cut a 1x1x20 rabbet along the corner!
      const cutSweepEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sweep',
          params: {
            profileSketchFeatureId: grooveSkId,
            spine: {
              kind: 'solidEdges',
              sourceFeatureId: boxId,
              edges: [toEdgeSelector(topRightEdge)],
            },
            mode: 'fixed',
            transitionMode: 'transformed',
            operation: 'cut',
            targetFeatureIds: [boxId],
          },
        },
      });
      // Box volume 4000 - (1 * 1 * 20) rabbet = 3980.0 mm^3.
      expect(cutSweepEval.totalVisibleVolume).toBeCloseTo(3980.0, 2);
    } finally {
      session.dispose(false);
      expect(kernel.getActiveShapeCount()).toBe(0);
      kernel.dispose();
    }
  });

  it('verifies R5 §2.3 sweep tolerances across horology, machining, and leather profiles with STEP export and undo/redo', async () => {
    expect(PRECISION_PROFILES.horology.sweepTol3dMm).toBe(1e-5);
    expect(PRECISION_PROFILES.horology.sweepBoundTolMm).toBe(1e-5);
    expect(PRECISION_PROFILES.horology.sweepTolAngularRad).toBe(1e-3);
    expect(PRECISION_PROFILES.machining.sweepTol3dMm).toBe(1e-4);
    expect(PRECISION_PROFILES.machining.sweepBoundTolMm).toBe(1e-4);
    expect(PRECISION_PROFILES.machining.sweepTolAngularRad).toBe(1e-2);
    expect(PRECISION_PROFILES.leather.sweepTol3dMm).toBe(1e-2);
    expect(PRECISION_PROFILES.leather.sweepBoundTolMm).toBe(1e-2);
    expect(PRECISION_PROFILES.leather.sweepTolAngularRad).toBe(2e-2);

    const cases: readonly {
      readonly profile: PrecisionProfileId;
      readonly width: number;
      readonly height: number;
      readonly length: number;
      readonly schema: 'AP214' | 'AP242';
    }[] = [
      { profile: 'horology', width: 0.4, height: 0.4, length: 5, schema: 'AP242' },
      { profile: 'machining', width: 6, height: 4, length: 40, schema: 'AP214' },
      { profile: 'leather', width: 25, height: 3, length: 300, schema: 'AP242' },
    ];

    for (const tc of cases) {
      const kernel = await createOcctWasmKernel();
      const session = new DocumentSession(kernel, [], { precisionProfile: tc.profile });
      try {
        const rect = createRectangleSketchPrimitives(
          [-tc.width / 2, -tc.height / 2],
          tc.width,
          tc.height,
          { idPrefix: tc.profile, fixOrigin: true, constrainDimensions: true },
        );
        const profSkId = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: {
              plane: { kind: 'origin', plane: 'XY' },
              entities: rect.entities,
              constraints: rect.constraints,
            },
          },
        }).lastAddedFeatureId!;

        const spineSkId = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: {
              plane: { kind: 'origin', plane: 'XZ' },
              entities: [
                { id: 'p0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
                { id: 'p1', kind: 'point', x: 0, y: tc.length, construction: false, fixed: true },
                {
                  id: 'l0',
                  kind: 'line',
                  startPointId: 'p0',
                  endPointId: 'p1',
                  construction: false,
                },
              ],
              constraints: [],
            },
          },
        }).lastAddedFeatureId!;

        const sweepEval = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sweep',
            params: {
              profileSketchFeatureId: profSkId,
              spine: { kind: 'sketchEntities', sketchFeatureId: spineSkId, entityIds: ['l0'] },
            },
          },
        });
        const sweepId = sweepEval.lastAddedFeatureId!;
        const expectedVol = tc.width * tc.height * tc.length;
        expect(sweepEval.totalVisibleVolume).toBeCloseTo(expectedVol, tc.profile === 'horology' ? 4 : 2);

        const stepText = session.exportStep({ featureId: sweepId, schema: tc.schema });
        expect(stepText).toContain('ISO-10303-21;');
        expect(stepText).toContain('END-ISO-10303-21;');

        const undone = session.undo();
        expect(undone.features.some((f) => f.id === sweepId)).toBe(false);
        const redone = session.redo();
        expect(redone.totalVisibleVolume).toBeCloseTo(expectedVol, tc.profile === 'horology' ? 4 : 2);
      } finally {
        session.dispose(false);
        expect(kernel.getActiveShapeCount()).toBe(0);
        kernel.dispose();
      }
    }
  });
});
