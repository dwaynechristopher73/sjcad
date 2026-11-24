import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  getPrecisionProfile,
  resolveOriginPlaneFrame,
  type BRepKernel,
  type EdgeDescriptor,
  type FaceDescriptor,
  type FeatureId,
  type FeatureKind,
  type PrecisionProfileId,
  type SketchData,
  type SketchPlaneRef,
  type StepSchema,
  type TopoEdgeSelector,
  type TopoFaceSelector,
  type Vec3,
} from '../src/index.js';

function makeRectSketch(
  plane: SketchPlaneRef,
  originX: number,
  originY: number,
  width: number,
  height: number,
): SketchData {
  const rect = createRectangleSketchPrimitives([originX, originY], width, height);
  return {
    plane,
    entities: rect.entities,
    constraints: rect.constraints,
  };
}

function makeCircleSketch(
  plane: SketchPlaneRef,
  cx: number,
  cy: number,
  radius: number,
): SketchData {
  return {
    plane,
    entities: [
      { id: 'c_center', kind: 'point', x: cx, y: cy, construction: false, fixed: true },
      { id: 'c_circle', kind: 'circle', centerPointId: 'c_center', radius, construction: false },
    ],
    constraints: [],
  };
}

function toEdgeSelector(edge: EdgeDescriptor): TopoEdgeSelector {
  return {
    topoTag: edge.topoTag,
    edgeIndex: edge.edgeIndex,
    midPointHint: edge.midPoint,
    tangentHint: edge.tangent,
    lengthHint: edge.length,
  };
}

function toFaceSelector(face: FaceDescriptor): TopoFaceSelector {
  return {
    topoTag: face.topoTag,
    faceIndex: face.faceIndex,
    normalHint: face.normal,
    centroidHint: face.centroid,
    areaHint: face.area,
  };
}

function vecDist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function relError(measured: number, expected: number): number {
  return Math.abs(measured - expected) / Math.max(Math.abs(expected), 1e-30);
}

function angleBetweenUnitVectors(a: Vec3, b: Vec3): number {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  return Math.acos(dot);
}

/**
 * Shared 20+ solid-operation parametric known-answer part used by K-03 and K-06.
 * All bosses, pockets, holes, patterns, and corner fillets are pairwise disjoint
 * so the closed-form volume and outer bounding box are analytically exact.
 */
function buildAndVerify20OpPart(
  kernel: BRepKernel,
  profile: PrecisionProfileId,
  offset: Vec3,
  dimTolMm: number,
): {
  volume: number;
  expectedVolume: number;
  maxDimErrorMm: number;
  solidOpCount: number;
} {
  const [ox, oy, oz] = offset;
  const session = new DocumentSession(kernel, [], {
    documentName: `K-03-20op-${profile}`,
    precisionProfile: profile,
  });

  try {
    // Datum planes at z = oz (base) and z = oz + 10 (plate top)
    const basePlaneId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'datumPlane',
        params: {
          definition: {
            kind: 'offsetFromPlane',
            basePlane: { kind: 'origin', plane: 'XY' },
            offset: oz,
          },
        },
      },
    }).lastAddedFeatureId!;

    const topPlaneId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'datumPlane',
        params: {
          definition: {
            kind: 'offsetFromPlane',
            basePlane: { kind: 'origin', plane: 'XY' },
            offset: oz + 10,
          },
        },
      },
    }).lastAddedFeatureId!;

    const basePlaneRef: SketchPlaneRef = { kind: 'datumPlane', datumFeatureId: basePlaneId };
    const topPlaneRef: SketchPlaneRef = { kind: 'datumPlane', datumFeatureId: topPlaneId };

    let solidOps = 0;

    // Op 1: Base plate 100 x 80 x 10 mm extruded +Z from z = oz
    const skBase = session.execute({
      type: 'ADD_FEATURE',
      feature: { kind: 'sketch', params: makeRectSketch(basePlaneRef, ox, oy, 100, 80) },
    }).lastAddedFeatureId!;
    let currentBodyId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'extrude',
        params: {
          sketchFeatureId: skBase,
          extent: { kind: 'blind', distance: 10, direction: 'normal' },
          operation: 'new',
        },
      },
    }).lastAddedFeatureId!;
    solidOps += 1;
    let expectedVolume = 100 * 80 * 10;

    // Ops 2–4: 3 disjoint rectangular bosses joined onto top face (z = oz + 10)
    const bosses: readonly [number, number, number, number, number][] = [
      [6, 6, 10, 10, 5],
      [22, 6, 10, 10, 4],
      [38, 6, 10, 10, 3],
    ];
    for (const [bx, by, bw, bd, bh] of bosses) {
      const sk = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'sketch', params: makeRectSketch(topPlaneRef, ox + bx, oy + by, bw, bd) },
      }).lastAddedFeatureId!;
      currentBodyId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: sk,
            extent: { kind: 'blind', distance: bh, direction: 'normal' },
            operation: 'join',
            targetFeatureIds: [currentBodyId],
          },
        },
      }).lastAddedFeatureId!;
      solidOps += 1;
      expectedVolume += bw * bd * bh;
    }

    // Ops 5–8: 4 disjoint rectangular pockets cut downward from top face
    const pockets: readonly [number, number, number, number, number][] = [
      [54, 6, 10, 10, 4],
      [70, 6, 10, 10, 5],
      [84, 6, 10, 10, 10], // through slot
      [6, 24, 12, 10, 6],
    ];
    for (const [px, py, pw, pd, pdepth] of pockets) {
      const sk = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'sketch', params: makeRectSketch(topPlaneRef, ox + px, oy + py, pw, pd) },
      }).lastAddedFeatureId!;
      currentBodyId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: sk,
            extent: { kind: 'blind', distance: pdepth, direction: 'reverse' },
            operation: 'cut',
            targetFeatureIds: [currentBodyId],
          },
        },
      }).lastAddedFeatureId!;
      solidOps += 1;
      expectedVolume -= pw * pd * pdepth;
    }

    // Ops 9–12: 4 disjoint circular cuts (2 blind, 2 through)
    const holes: readonly [number, number, number, number][] = [
      [30, 30, 3, 10],
      [44, 30, 4, 5],
      [60, 30, 3.5, 6],
      [76, 30, 3, 10],
    ];
    for (const [hx, hy, hr, hdepth] of holes) {
      const sk = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'sketch', params: makeCircleSketch(topPlaneRef, ox + hx, oy + hy, hr) },
      }).lastAddedFeatureId!;
      currentBodyId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: sk,
            extent: { kind: 'blind', distance: hdepth, direction: 'reverse' },
            operation: 'cut',
            targetFeatureIds: [currentBodyId],
          },
        },
      }).lastAddedFeatureId!;
      solidOps += 1;
      expectedVolume -= Math.PI * hr * hr * hdepth;
    }

    // Ops 13–15: Linear pattern of 4 cylindrical pins joined onto top face
    const linSeedId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'cylinder',
        params: { radius: 2, height: 6, origin: [ox + 14, oy + 52, oz + 10] },
      },
    }).lastAddedFeatureId!;
    solidOps += 1;

    const linPatternId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'linearPattern',
        params: {
          targetFeatureId: linSeedId,
          direction1: [1, 0, 0],
          spacing1: 10,
          count1: 4,
          mode: 'bodies',
          includeSeed: true,
        },
      },
    }).lastAddedFeatureId!;
    solidOps += 1;

    currentBodyId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'boolean',
        params: {
          operation: 'union',
          baseFeatureId: currentBodyId,
          toolFeatureIds: [linPatternId],
          keepTools: false,
        },
      },
    }).lastAddedFeatureId!;
    solidOps += 1;
    expectedVolume += 4 * Math.PI * 2 * 2 * 6;

    // Ops 16–18: Circular pattern of 4 cylindrical pins around (ox + 78, oy + 58) joined onto top face
    const circSeedId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'cylinder',
        params: { radius: 1.5, height: 5, origin: [ox + 86, oy + 58, oz + 10] },
      },
    }).lastAddedFeatureId!;
    solidOps += 1;

    const circPatternId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'circularPattern',
        params: {
          targetFeatureId: circSeedId,
          axis: { kind: 'explicit3D', origin: [ox + 78, oy + 58, oz + 10], direction: [0, 0, 1] },
          count: 4,
          spacing: { kind: 'equalFullCircle' },
          mode: 'bodies',
          includeSeed: true,
        },
      },
    }).lastAddedFeatureId!;
    solidOps += 1;

    currentBodyId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'boolean',
        params: {
          operation: 'union',
          baseFeatureId: currentBodyId,
          toolFeatureIds: [circPatternId],
          keepTools: false,
        },
      },
    }).lastAddedFeatureId!;
    solidOps += 1;
    expectedVolume += 4 * Math.PI * 1.5 * 1.5 * 5;

    // Ops 19–20: Additional box boss joined at (ox + 10, oy + 66)
    const extraBossId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'box',
        params: { width: 12, depth: 8, height: 4, origin: [ox + 10, oy + 66, oz + 10] },
      },
    }).lastAddedFeatureId!;
    solidOps += 1;
    currentBodyId = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'boolean',
        params: {
          operation: 'union',
          baseFeatureId: currentBodyId,
          toolFeatureIds: [extraBossId],
          keepTools: false,
        },
      },
    }).lastAddedFeatureId!;
    solidOps += 1;
    expectedVolume += 12 * 8 * 4;

    // Op 21: Fillet the 4 outer vertical edges of the 100 x 80 x 10 base plate (R = 2 mm)
    const outerCorners: readonly [number, number][] = [
      [ox, oy],
      [ox + 100, oy],
      [ox + 100, oy + 80],
      [ox, oy + 80],
    ];
    const edges = session.getFeatureEdges(currentBodyId);
    const cornerSelectors: TopoEdgeSelector[] = [];
    for (const [cx, cy] of outerCorners) {
      const match = edges.find(
        (e) =>
          Math.abs(e.midPoint[0] - cx) < 1e-4 &&
          Math.abs(e.midPoint[1] - cy) < 1e-4 &&
          Math.abs(e.midPoint[2] - (oz + 5)) < 1e-4 &&
          Math.abs(e.length - 10) < 1e-4,
      );
      expect(match, `expected outer corner edge at (${cx}, ${cy})`).toBeDefined();
      cornerSelectors.push(toEdgeSelector(match!));
    }

    const finalEval = session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'fillet',
        params: {
          targetFeatureId: currentBodyId,
          edges: cornerSelectors,
          radius: 2,
        },
      },
    });
    const finalFeatureId = finalEval.lastAddedFeatureId!;
    solidOps += 1;
    expectedVolume -= 4 * (1 - Math.PI / 4) * 2 * 2 * 10;

    expect(solidOps).toBeGreaterThanOrEqual(20);
    expect(session.isFeatureValid(finalFeatureId)).toBe(true);

    const finalFeature = finalEval.features.find((f) => f.id === finalFeatureId);
    expect(finalFeature).toBeDefined();
    if (
      finalFeature === undefined ||
      finalFeature.kind === 'sketch' ||
      finalFeature.kind === 'datumPlane' ||
      finalFeature.kind === 'datumAxis'
    ) {
      throw new Error('Expected solid final feature');
    }

    const volRelErr = relError(finalFeature.volume, expectedVolume);
    expect(volRelErr).toBeLessThanOrEqual(1e-7);

    // Outer bounds: X=[ox, ox+100], Y=[oy, oy+80], Z=[oz, oz+16] (tallest pin is z=oz+16)
    const bbox = finalFeature.boundingBox;
    if (bbox === null) {
      throw new Error('Expected non-null boundingBox on active solid final feature');
    }
    const dimErrors = [
      Math.abs(bbox.min[0] - ox),
      Math.abs(bbox.max[0] - (ox + 100)),
      Math.abs(bbox.min[1] - oy),
      Math.abs(bbox.max[1] - (oy + 80)),
      Math.abs(bbox.min[2] - oz),
      Math.abs(bbox.max[2] - (oz + 16)),
    ];
    const maxDimErrorMm = Math.max(...dimErrors);
    expect(maxDimErrorMm).toBeLessThanOrEqual(dimTolMm);

    return {
      volume: finalFeature.volume,
      expectedVolume,
      maxDimErrorMm,
      solidOpCount: solidOps,
    };
  } finally {
    session.dispose(false);
  }
}

describe('Group K — Kernel Precision, Validity & Determinism Gates (INFRA-BENCH-1a)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('K-01 smallest feature survives extrude -> cut -> fillet -> STEP round trip across all profiles', () => {
    const cases: readonly {
      readonly profile: PrecisionProfileId;
      readonly stepMm: number;
      readonly dimTolMm: number;
    }[] = [
      { profile: 'horology', stepMm: 1e-3, dimTolMm: 1e-5 },
      { profile: 'machining', stepMm: 1e-2, dimTolMm: 1e-4 },
      { profile: 'leather', stepMm: 5e-2, dimTolMm: 1e-3 },
    ];

    for (const c of cases) {
      const session = new DocumentSession(kernel, [], {
        documentName: `K-01-${c.profile}`,
        precisionProfile: c.profile,
      });
      let importedId: ReturnType<BRepKernel['importStep']> | null = null;

      try {
        const w = 100 * c.stepMm;
        const d = 100 * c.stepMm;
        const h = 20 * c.stepMm;
        const pw = 40 * c.stepMm;
        const pd = 40 * c.stepMm;
        const filletR = c.stepMm;

        // 1. Extrude base block
        const baseSketchId = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 0, 0, w, d),
          },
        }).lastAddedFeatureId!;
        const extrudeId = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'extrude',
            params: {
              sketchFeatureId: baseSketchId,
              extent: { kind: 'blind', distance: h, direction: 'normal' },
              operation: 'new',
            },
          },
        }).lastAddedFeatureId!;

        // 2. Cut micro-step pocket of depth = stepMm from top face
        const topPlaneId = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'datumPlane',
            params: {
              definition: {
                kind: 'offsetFromPlane',
                basePlane: { kind: 'origin', plane: 'XY' },
                offset: h,
              },
            },
          },
        }).lastAddedFeatureId!;
        const pocketSketchId = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeRectSketch(
              { kind: 'datumPlane', datumFeatureId: topPlaneId },
              30 * c.stepMm,
              30 * c.stepMm,
              pw,
              pd,
            ),
          },
        }).lastAddedFeatureId!;
        const cutId = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'extrude',
            params: {
              sketchFeatureId: pocketSketchId,
              extent: { kind: 'blind', distance: c.stepMm, direction: 'reverse' },
              operation: 'cut',
              targetFeatureIds: [extrudeId],
            },
          },
        }).lastAddedFeatureId!;

        // 3. Fillet one outer vertical edge with radius = stepMm
        const cutEdges = session.getFeatureEdges(cutId);
        const cornerEdge = cutEdges.find(
          (e) =>
            Math.abs(e.midPoint[0]) < c.stepMm * 1e-2 &&
            Math.abs(e.midPoint[1]) < c.stepMm * 1e-2 &&
            Math.abs(e.midPoint[2] - h / 2) < c.stepMm * 1e-2,
        );
        expect(cornerEdge, `expected outer vertical corner edge for ${c.profile}`).toBeDefined();

        const filletEval = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            params: {
              targetFeatureId: cutId,
              edges: [toEdgeSelector(cornerEdge!)],
              radius: filletR,
            },
          },
        });
        const filletId = filletEval.lastAddedFeatureId!;
        expect(session.isFeatureValid(filletId)).toBe(true);

        // 4. STEP AP242 round trip
        const stepText = session.exportStep({ schema: 'AP242' });
        importedId = kernel.importStep(stepText);
        expect(kernel.isValidShape(importedId)).toBe(true);

        // Verify outer bbox dimensions after STEP round trip
        const bbox = kernel.getBoundingBox(importedId);
        expect(Math.abs(bbox.min[0] - 0)).toBeLessThanOrEqual(c.dimTolMm);
        expect(Math.abs(bbox.max[0] - w)).toBeLessThanOrEqual(c.dimTolMm);
        expect(Math.abs(bbox.min[1] - 0)).toBeLessThanOrEqual(c.dimTolMm);
        expect(Math.abs(bbox.max[1] - d)).toBeLessThanOrEqual(c.dimTolMm);
        expect(Math.abs(bbox.min[2] - 0)).toBeLessThanOrEqual(c.dimTolMm);
        expect(Math.abs(bbox.max[2] - h)).toBeLessThanOrEqual(c.dimTolMm);

        // Verify the micro-step pocket floor survived STEP round trip at exact depth stepMm
        const faces = kernel.getFaceDescriptors(importedId);
        const zUpFaces = faces.filter((f) => f.surfaceKind === 'plane' && f.normal[2] > 0.999);
        const topFace = zUpFaces.find((f) => Math.abs(f.centroid[2] - h) <= c.dimTolMm);
        const pocketFloor = zUpFaces.find(
          (f) => Math.abs(f.centroid[2] - (h - c.stepMm)) <= c.dimTolMm,
        );
        expect(topFace, `top face missing after STEP round-trip (${c.profile})`).toBeDefined();
        expect(
          pocketFloor,
          `step pocket floor (${c.stepMm} mm) missing after STEP round-trip (${c.profile})`,
        ).toBeDefined();
        expect(
          Math.abs(topFace!.centroid[2] - pocketFloor!.centroid[2] - c.stepMm),
        ).toBeLessThanOrEqual(c.dimTolMm);

        // Verify exact analytical volume survived STEP round trip
        const expectedVol = w * d * h - pw * pd * c.stepMm - (1 - Math.PI / 4) * filletR * filletR * h;
        const importedVol = kernel.getVolume(importedId);
        expect(relError(importedVol, expectedVol)).toBeLessThanOrEqual(1e-6);
      } finally {
        if (importedId !== null) {
          kernel.releaseShape(importedId);
        }
        session.dispose(false);
      }
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('K-02 volume, surface area, and centroid of box, cylinder, cone, sphere, torus at 0.05 / 50 / 5,000 mm', () => {
    const scales = [0.05, 50, 5000] as const;

    for (const s of scales) {
      const planarTol = s >= 50 ? 1e-10 : 1e-8;
      const curvedTol = s >= 50 ? 1e-9 : 1e-7;

      // 1. Box
      {
        const w = s;
        const d = 1.2 * s;
        const h = 0.8 * s;
        const origin: Vec3 = [0.3 * s, -0.2 * s, 0.1 * s];
        const id = kernel.createBox({ width: w, depth: d, height: h, origin });
        try {
          const expVol = w * d * h;
          const expArea = 2 * (w * d + d * h + h * w);
          const expCom: Vec3 = [origin[0] + w / 2, origin[1] + d / 2, origin[2] + h / 2];
          expect(relError(kernel.getVolume(id), expVol)).toBeLessThanOrEqual(planarTol);
          expect(relError(kernel.getSurfaceArea(id), expArea)).toBeLessThanOrEqual(planarTol);
          expect(vecDist(kernel.getCenterOfMass(id), expCom) / s).toBeLessThanOrEqual(planarTol);
        } finally {
          kernel.releaseShape(id);
        }
      }

      // 2. Cylinder
      {
        const r = 0.5 * s;
        const h = s;
        const origin: Vec3 = [0.2 * s, 0.3 * s, -0.1 * s];
        const id = kernel.createCylinder({ radius: r, height: h, origin });
        try {
          const expVol = Math.PI * r * r * h;
          const expArea = 2 * Math.PI * r * (r + h);
          const expCom: Vec3 = [origin[0], origin[1], origin[2] + h / 2];
          expect(relError(kernel.getVolume(id), expVol)).toBeLessThanOrEqual(curvedTol);
          expect(relError(kernel.getSurfaceArea(id), expArea)).toBeLessThanOrEqual(curvedTol);
          expect(vecDist(kernel.getCenterOfMass(id), expCom) / s).toBeLessThanOrEqual(curvedTol);
        } finally {
          kernel.releaseShape(id);
        }
      }

      // 3. Cone (frustum)
      {
        const r1 = 0.5 * s;
        const r2 = 0.2 * s;
        const h = s;
        const origin: Vec3 = [-0.2 * s, 0.1 * s, 0.3 * s];
        const id = kernel.createCone({ bottomRadius: r1, topRadius: r2, height: h, origin });
        try {
          const rSum = r1 * r1 + r1 * r2 + r2 * r2;
          const expVol = (Math.PI * h * rSum) / 3;
          const slant = Math.hypot(r1 - r2, h);
          const expArea = Math.PI * r1 * r1 + Math.PI * r2 * r2 + Math.PI * (r1 + r2) * slant;
          const zCom = (h / 4) * ((r1 * r1 + 2 * r1 * r2 + 3 * r2 * r2) / rSum);
          const expCom: Vec3 = [origin[0], origin[1], origin[2] + zCom];
          expect(relError(kernel.getVolume(id), expVol)).toBeLessThanOrEqual(curvedTol);
          expect(relError(kernel.getSurfaceArea(id), expArea)).toBeLessThanOrEqual(curvedTol);
          expect(vecDist(kernel.getCenterOfMass(id), expCom) / s).toBeLessThanOrEqual(curvedTol);
        } finally {
          kernel.releaseShape(id);
        }
      }

      // 4. Sphere
      {
        const r = 0.5 * s;
        const origin: Vec3 = [0.1 * s, -0.3 * s, 0.2 * s];
        const id = kernel.createSphere({ radius: r, origin });
        try {
          const expVol = (4 / 3) * Math.PI * r * r * r;
          const expArea = 4 * Math.PI * r * r;
          expect(relError(kernel.getVolume(id), expVol)).toBeLessThanOrEqual(curvedTol);
          expect(relError(kernel.getSurfaceArea(id), expArea)).toBeLessThanOrEqual(curvedTol);
          expect(vecDist(kernel.getCenterOfMass(id), origin) / s).toBeLessThanOrEqual(curvedTol);
        } finally {
          kernel.releaseShape(id);
        }
      }

      // 5. Torus
      {
        const majorR = 0.6 * s;
        const minorR = 0.2 * s;
        const origin: Vec3 = [-0.1 * s, 0.2 * s, -0.2 * s];
        const id = kernel.createTorus({ majorRadius: majorR, minorRadius: minorR, origin });
        try {
          const expVol = 2 * Math.PI * Math.PI * majorR * minorR * minorR;
          const expArea = 4 * Math.PI * Math.PI * majorR * minorR;
          expect(relError(kernel.getVolume(id), expVol)).toBeLessThanOrEqual(curvedTol);
          expect(relError(kernel.getSurfaceArea(id), expArea)).toBeLessThanOrEqual(curvedTol);
          expect(vecDist(kernel.getCenterOfMass(id), origin) / s).toBeLessThanOrEqual(curvedTol);
        } finally {
          kernel.releaseShape(id);
        }
      }
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('K-03 20-operation known-answer part matches closed-form volume and profile dim limits', { timeout: 30_000 }, () => {
    const profileCases: readonly { profile: PrecisionProfileId; dimTolMm: number }[] = [
      { profile: 'horology', dimTolMm: 1e-5 },
      { profile: 'machining', dimTolMm: 1e-4 },
      { profile: 'leather', dimTolMm: 1e-3 },
    ];

    for (const { profile, dimTolMm } of profileCases) {
      const result = buildAndVerify20OpPart(kernel, profile, [0, 0, 0], dimTolMm);
      expect(result.solidOpCount).toBeGreaterThanOrEqual(20);
      expect(relError(result.volume, result.expectedVolume)).toBeLessThanOrEqual(1e-7);
      expect(result.maxDimErrorMm).toBeLessThanOrEqual(dimTolMm);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('K-04 tolerance growth stays <= 1e-5 / 1e-4 / 1e-3 mm after 50 chained booleans', () => {
    const baseW = 260;
    const baseD = 20;
    const baseH = 10;
    let currentId = kernel.createBox({ width: baseW, depth: baseD, height: baseH });
    let expectedVol = baseW * baseD * baseH;

    try {
      const fuzzy = getPrecisionProfile('horology').brepToleranceMm;
      for (let i = 0; i < 50; i += 1) {
        const x = 4 + i * 5;
        if (i % 2 === 0) {
          // Cut a 2 x 6 x 4 mm notch from top face
          const toolId = kernel.createBox({
            width: 2,
            depth: 6,
            height: 4,
            origin: [x, 7, baseH - 4],
          });
          const nextId = kernel.booleanCut(currentId, [toolId], fuzzy);
          kernel.releaseShape(toolId);
          kernel.releaseShape(currentId);
          currentId = nextId;
          expectedVol -= 2 * 6 * 4;
        } else {
          // Fuse a 2 x 6 x 3 mm boss onto top face
          const toolId = kernel.createBox({
            width: 2,
            depth: 6,
            height: 3,
            origin: [x, 7, baseH],
          });
          const nextId = kernel.booleanFuse(currentId, [toolId], fuzzy);
          kernel.releaseShape(toolId);
          kernel.releaseShape(currentId);
          currentId = nextId;
          expectedVol += 2 * 6 * 3;
        }
      }

      expect(kernel.isValidShape(currentId)).toBe(true);
      expect(relError(kernel.getVolume(currentId), expectedVol)).toBeLessThanOrEqual(1e-8);

      const wasmBefore = kernel.getWasmShapeCount();
      const tolerances = kernel.getShapeMaxTolerances(currentId);
      const wasmAfter = kernel.getWasmShapeCount();
      expect(wasmAfter).toBe(wasmBefore);

      expect(tolerances.vertexCount).toBeGreaterThan(0);
      expect(tolerances.edgeCount).toBeGreaterThan(0);
      expect(tolerances.faceCount).toBeGreaterThan(0);
      expect(tolerances.maxToleranceMm).toBe(
        Math.max(
          tolerances.maxVertexToleranceMm,
          tolerances.maxEdgeToleranceMm,
          tolerances.maxFaceToleranceMm,
        ),
      );
      // Q1 horology gate <= 1e-5 mm (which also satisfies machining <= 1e-4 and leather <= 1e-3)
      expect(tolerances.maxToleranceMm).toBeLessThanOrEqual(1e-5);
    } finally {
      kernel.releaseShape(currentId);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('K-05 360-instance circular pattern angular closure and datum axis direction error <= 1e-11 rad', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'K-05-angular-closure',
      precisionProfile: 'horology',
    });

    let seedId: ReturnType<BRepKernel['createBox']> | null = null;
    let rotated360Id: ReturnType<BRepKernel['rotateShape']> | null = null;
    let patternId: ReturnType<BRepKernel['circularPatternShape']>['shapeId'] | null = null;

    try {
      // 1. Datum axis direction error <= 1e-11 rad (twoPoints, planeIntersection, cylinderFaceAxis)
      const axisTwoPtsId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumAxis',
          params: {
            definition: {
              kind: 'twoPoints',
              start: [1, 2, 3],
              end: [4, 6, 15],
            },
          },
        },
      }).lastAddedFeatureId!;
      const len = Math.hypot(3, 4, 12); // exact 13
      const expectedDir: Vec3 = [3 / len, 4 / len, 12 / len];
      const twoPtsAxis = session.getDatumAxisFrame(axisTwoPtsId);
      expect(angleBetweenUnitVectors(twoPtsAxis.direction, expectedDir)).toBeLessThanOrEqual(
        1e-11,
      );

      const planeAId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'throughThreePoints',
              p1: [0, 0, 0],
              p2: [10, 0, 0],
              p3: [0, 10, 10],
            },
          },
        },
      }).lastAddedFeatureId!;
      const axisIntersectId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumAxis',
          params: {
            definition: {
              kind: 'planeIntersection',
              planeA: { kind: 'datumPlane', datumFeatureId: planeAId },
              planeB: { kind: 'origin', plane: 'XY' },
            },
          },
        },
      }).lastAddedFeatureId!;
      const intersectAxis = session.getDatumAxisFrame(axisIntersectId);
      const intersectAngle = Math.min(
        angleBetweenUnitVectors(intersectAxis.direction, [1, 0, 0]),
        angleBetweenUnitVectors(intersectAxis.direction, [-1, 0, 0]),
      );
      expect(intersectAngle).toBeLessThanOrEqual(1e-11);

      const cylId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'cylinder', params: { radius: 5, height: 20, origin: [7, -3, 2] } },
      }).lastAddedFeatureId!;
      const cylFaces = session.getFeatureFaces(cylId);
      const sideFace = cylFaces.find(
        (f) => f.surfaceKind === 'cylinder' || Math.abs(f.centroid[2] - 12) < 1e-3,
      );
      expect(sideFace).toBeDefined();
      const cylAxisId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumAxis',
          params: {
            definition: {
              kind: 'cylinderFaceAxis',
              sourceFeatureId: cylId,
              face: toFaceSelector(sideFace!),
            },
          },
        },
      }).lastAddedFeatureId!;
      const cylAxis = session.getDatumAxisFrame(cylAxisId);
      const cylAngle = Math.min(
        angleBetweenUnitVectors(cylAxis.direction, [0, 0, 1]),
        angleBetweenUnitVectors(cylAxis.direction, [0, 0, -1]),
      );
      expect(cylAngle).toBeLessThanOrEqual(1e-11);

      // 2. 360-instance circular pattern angular closure <= 1e-11 rad
      const ringRadius = 100;
      const boxSide = 0.5;
      seedId = kernel.createBox({
        width: boxSide,
        depth: boxSide,
        height: 2,
        origin: [ringRadius - boxSide / 2, -boxSide / 2, 0],
      });
      const seedCom = kernel.getCenterOfMass(seedId);

      // Full 360-degree rotation closure (360 * (2*PI/360))
      const stepRad = (2 * Math.PI) / 360;
      const fullTurnRad = 360 * stepRad;
      rotated360Id = kernel.rotateShape(seedId, [0, 0, 0], [0, 0, 1], fullTurnRad);
      const rotCom = kernel.getCenterOfMass(rotated360Id);
      const closureAngleRad = Math.atan2(rotCom[1], rotCom[0]) - Math.atan2(seedCom[1], seedCom[0]);
      expect(Math.abs(closureAngleRad)).toBeLessThanOrEqual(1e-11);
      expect(vecDist(rotCom, seedCom) / ringRadius).toBeLessThanOrEqual(1e-11);

      // Real 360-instance circularPatternShape (angles 1..359 + seed = 360 bodies)
      const angles: number[] = [];
      for (let i = 1; i < 360; i += 1) {
        angles.push((2 * Math.PI * i) / 360);
      }
      const patternRes = kernel.circularPatternShape(
        seedId,
        [0, 0, 0],
        [0, 0, 1],
        angles,
        'bodies',
        true,
        { fuzzyToleranceMm: 1e-4, simplifyAngularToleranceRad: 1e-6 },
      );
      patternId = patternRes.shapeId;

      expect(kernel.isValidShape(patternId)).toBe(true);
      const expectedPatternVol = 360 * boxSide * boxSide * 2;
      expect(relError(kernel.getVolume(patternId), expectedPatternVol)).toBeLessThanOrEqual(1e-9);

      // Exact symmetric ring centroid must close to [0, 0, 1] -> equivalent angular imbalance <= 1e-11 rad
      const patternCom = kernel.getCenterOfMass(patternId);
      expect(Math.hypot(patternCom[0], patternCom[1]) / ringRadius).toBeLessThanOrEqual(1e-11);
      expect(Math.abs(patternCom[2] - 1)).toBeLessThanOrEqual(1e-11);
    } finally {
      if (patternId !== null) {
        kernel.releaseShape(patternId);
      }
      if (rotated360Id !== null) {
        kernel.releaseShape(rotated360Id);
      }
      if (seedId !== null) {
        kernel.releaseShape(seedId);
      }
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('K-06 modeling envelope repeats 20-op K-03 part at 0, 1 m, and 10 m from origin', { timeout: 30_000 }, () => {
    const offsets: readonly Vec3[] = [
      [0, 0, 0],
      [1_000, -1_000, 1_000],
      [10_000, -10_000, 10_000],
    ];

    for (const offset of offsets) {
      const result = buildAndVerify20OpPart(kernel, 'horology', offset, 1e-5);
      expect(result.solidOpCount).toBeGreaterThanOrEqual(20);
      expect(relError(result.volume, result.expectedVolume)).toBeLessThanOrEqual(1e-7);
      expect(result.maxDimErrorMm).toBeLessThanOrEqual(1e-5);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('K-08 canonical STEP export bytes are 100% identical across 3 runs (AP203, AP214, AP242)', () => {
    const schemas: readonly { readonly schema: StepSchema; readonly headerToken: string }[] = [
      { schema: 'AP203', headerToken: 'CONFIG_CONTROL_DESIGN' },
      { schema: 'AP214', headerToken: 'AUTOMOTIVE_DESIGN' },
      { schema: 'AP242', headerToken: 'AP242_MANAGED_MODEL_BASED_3D_ENGINEERING' },
    ];

    for (const { schema, headerToken } of schemas) {
      const exports: string[] = [];
      let referenceVol = 0;

      for (let run = 0; run < 3; run += 1) {
        const session = new DocumentSession(kernel, [], {
          documentName: `K-08-${schema}`,
          precisionProfile: 'machining',
        });
        try {
          const boxId = session.execute({
            type: 'ADD_FEATURE',
            feature: { kind: 'box', params: { width: 30, depth: 20, height: 15 } },
          }).lastAddedFeatureId!;
          const edges = session.getFeatureEdges(boxId);
          const verticalEdge = edges.find(
            (e) =>
              Math.abs(e.midPoint[0]) < 1e-4 &&
              Math.abs(e.midPoint[1]) < 1e-4 &&
              Math.abs(e.midPoint[2] - 7.5) < 1e-4,
          );
          expect(verticalEdge).toBeDefined();
          const evalRes = session.execute({
            type: 'ADD_FEATURE',
            feature: {
              kind: 'fillet',
              params: {
                targetFeatureId: boxId,
                edges: [toEdgeSelector(verticalEdge!)],
                radius: 2,
              },
            },
          });
          const filleted = evalRes.features.find((f) => f.id === evalRes.lastAddedFeatureId);
          expect(filleted).toBeDefined();
          if (
            filleted &&
            filleted.kind !== 'sketch' &&
            filleted.kind !== 'datumPlane' &&
            filleted.kind !== 'datumAxis'
          ) {
            referenceVol = filleted.volume;
          }
          exports.push(session.exportStep({ schema }));
        } finally {
          session.dispose(false);
        }
      }

      const [run1, run2, run3] = exports as [string, string, string];
      expect(run1.startsWith('ISO-10303-21;')).toBe(true);
      expect(run1.trimEnd().endsWith('END-ISO-10303-21;')).toBe(true);
      expect(run1).toContain(headerToken);

      expect(Buffer.compare(Buffer.from(run1, 'utf8'), Buffer.from(run2, 'utf8'))).toBe(0);
      expect(Buffer.compare(Buffer.from(run2, 'utf8'), Buffer.from(run3, 'utf8'))).toBe(0);

      // Re-import canonical STEP to prove syntax & geometry remained valid
      const imported = kernel.importStep(run1);
      try {
        expect(kernel.isValidShape(imported)).toBe(true);
        expect(relError(kernel.getVolume(imported), referenceVol)).toBeLessThanOrEqual(1e-7);
      } finally {
        kernel.releaseShape(imported);
      }
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('K-09 tessellation chordal deviation on sphere, torus, and B-spline loft face <= linearDeflectionMm', { timeout: 30_000 }, () => {
    const profileScales: readonly {
      readonly profileId: PrecisionProfileId;
      readonly sphereR: number;
      readonly torusMajorR: number;
      readonly torusMinorR: number;
      readonly loftHeight: number;
      readonly loftBaseR: number;
      readonly loftMidR: number;
    }[] = [
      {
        profileId: 'horology',
        sphereR: 1.5,
        torusMajorR: 3,
        torusMinorR: 0.8,
        loftHeight: 2,
        loftBaseR: 1,
        loftMidR: 1.3,
      },
      {
        profileId: 'machining',
        sphereR: 10,
        torusMajorR: 20,
        torusMinorR: 5,
        loftHeight: 20,
        loftBaseR: 10,
        loftMidR: 14,
      },
      {
        profileId: 'leather',
        sphereR: 25,
        torusMajorR: 50,
        torusMinorR: 12,
        loftHeight: 40,
        loftBaseR: 20,
        loftMidR: 28,
      },
    ];

    function maxSurfaceDeviation(
      positions: Float32Array,
      indices: Uint32Array,
      distFn: (x: number, y: number, z: number) => number,
    ): number {
      let maxDev = 0;
      for (let i = 0; i < positions.length; i += 3) {
        const d = distFn(positions[i]!, positions[i + 1]!, positions[i + 2]!);
        if (d > maxDev) {
          maxDev = d;
        }
      }
      for (let t = 0; t < indices.length; t += 3) {
        const i0 = indices[t]! * 3;
        const i1 = indices[t + 1]! * 3;
        const i2 = indices[t + 2]! * 3;
        const x0 = positions[i0]!, y0 = positions[i0 + 1]!, z0 = positions[i0 + 2]!;
        const x1 = positions[i1]!, y1 = positions[i1 + 1]!, z1 = positions[i1 + 2]!;
        const x2 = positions[i2]!, y2 = positions[i2 + 1]!, z2 = positions[i2 + 2]!;

        // Check edge midpoints and triangle centroid (true chordal sagitta on curved surfaces)
        const samplePts: readonly [number, number, number][] = [
          [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
          [(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2],
          [(x2 + x0) / 2, (y2 + y0) / 2, (z2 + z0) / 2],
          [(x0 + x1 + x2) / 3, (y0 + y1 + y2) / 3, (z0 + z1 + z2) / 3],
        ];
        for (const [sx, sy, sz] of samplePts) {
          const d = distFn(sx, sy, sz);
          if (d > maxDev) {
            maxDev = d;
          }
        }
      }
      return maxDev;
    }

    for (const cfg of profileScales) {
      const profile = getPrecisionProfile(cfg.profileId);
      const { linearDeflectionMm, angularDeflectionRad } = profile.defaultTessellation;

      // 1. Sphere chordal deviation
      const sphereId = kernel.createSphere({ radius: cfg.sphereR });
      try {
        const mesh = kernel.tessellate(sphereId, {
          linearDeflection: linearDeflectionMm,
          angularDeflection: angularDeflectionRad,
        });
        expect(mesh.indices.length).toBeGreaterThan(0);
        const maxDev = maxSurfaceDeviation(mesh.positions, mesh.indices, (x, y, z) =>
          Math.abs(Math.hypot(x, y, z) - cfg.sphereR),
        );
        expect(maxDev).toBeLessThanOrEqual(linearDeflectionMm);
      } finally {
        kernel.releaseShape(sphereId);
      }

      // 2. Torus chordal deviation
      const torusId = kernel.createTorus({
        majorRadius: cfg.torusMajorR,
        minorRadius: cfg.torusMinorR,
      });
      try {
        const mesh = kernel.tessellate(torusId, {
          linearDeflection: linearDeflectionMm,
          angularDeflection: angularDeflectionRad,
        });
        expect(mesh.indices.length).toBeGreaterThan(0);
        const maxDev = maxSurfaceDeviation(mesh.positions, mesh.indices, (x, y, z) => {
          const rho = Math.hypot(x, y);
          return Math.abs(Math.hypot(rho - cfg.torusMajorR, z) - cfg.torusMinorR);
        });
        expect(maxDev).toBeLessThanOrEqual(linearDeflectionMm);
      } finally {
        kernel.releaseShape(torusId);
      }

      // 3. Smooth B-spline loft face (3 circular sections -> axisymmetric B-spline surface)
      const session = new DocumentSession(kernel, [], {
        documentName: `K-09-loft-${cfg.profileId}`,
        precisionProfile: cfg.profileId,
      });
      try {
        const pMidId = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'datumPlane',
            params: {
              definition: {
                kind: 'offsetFromPlane',
                basePlane: { kind: 'origin', plane: 'XY' },
                offset: cfg.loftHeight / 2,
              },
            },
          },
        }).lastAddedFeatureId!;
        const pTopId = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'datumPlane',
            params: {
              definition: {
                kind: 'offsetFromPlane',
                basePlane: { kind: 'origin', plane: 'XY' },
                offset: cfg.loftHeight,
              },
            },
          },
        }).lastAddedFeatureId!;
        const sk0 = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeCircleSketch({ kind: 'origin', plane: 'XY' }, 0, 0, cfg.loftBaseR),
          },
        }).lastAddedFeatureId!;
        const sk1 = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeCircleSketch(
              { kind: 'datumPlane', datumFeatureId: pMidId },
              0,
              0,
              cfg.loftMidR,
            ),
          },
        }).lastAddedFeatureId!;
        const sk2 = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeCircleSketch(
              { kind: 'datumPlane', datumFeatureId: pTopId },
              0,
              0,
              cfg.loftBaseR,
            ),
          },
        }).lastAddedFeatureId!;

        const loftId = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'loft',
            params: {
              sections: [
                { sketchFeatureId: sk0 },
                { sketchFeatureId: sk1 },
                { sketchFeatureId: sk2 },
              ],
              isSolid: true,
              ruled: false,
            },
          },
        }).lastAddedFeatureId!;
        expect(session.isFeatureValid(loftId)).toBe(true);

        // Reference radius curve r(z) sampled from exact B-spline surface vertices
        const refMesh = session.tessellateFeatureWithFaces(loftId, {
          linearDeflection: Math.max(linearDeflectionMm * 0.25, 2.5e-4),
          angularDeflection: Math.min(angularDeflectionRad, 0.1),
        });
        const zMargin = cfg.loftHeight * 0.005;
        const zRadiusPairs: [number, number][] = [];
        for (let i = 0; i < refMesh.positions.length; i += 3) {
          const x = refMesh.positions[i]!;
          const y = refMesh.positions[i + 1]!;
          const z = refMesh.positions[i + 2]!;
          if (z > zMargin && z < cfg.loftHeight - zMargin) {
            zRadiusPairs.push([z, Math.hypot(x, y)]);
          }
        }
        zRadiusPairs.sort((a, b) => a[0] - b[0]);
        expect(zRadiusPairs.length).toBeGreaterThan(50);

        const lookupLoftRadius = (z: number): number => {
          let lo = 0;
          let hi = zRadiusPairs.length - 1;
          while (lo + 1 < hi) {
            const mid = (lo + hi) >> 1;
            if (zRadiusPairs[mid]![0] <= z) {
              lo = mid;
            } else {
              hi = mid;
            }
          }
          const [z0, r0] = zRadiusPairs[lo]!;
          const [z1, r1] = zRadiusPairs[hi]!;
          if (Math.abs(z1 - z0) < 1e-12) {
            return r0;
          }
          const t = (z - z0) / (z1 - z0);
          return r0 + t * (r1 - r0);
        };

        const mesh = session.tessellateFeatureWithFaces(loftId, {
          linearDeflection: linearDeflectionMm,
          angularDeflection: angularDeflectionRad,
        });
        expect(mesh.indices.length).toBeGreaterThan(0);

        let maxLoftDev = 0;
        for (let t = 0; t < mesh.indices.length; t += 3) {
          const i0 = mesh.indices[t]! * 3;
          const i1 = mesh.indices[t + 1]! * 3;
          const i2 = mesh.indices[t + 2]! * 3;
          const z0 = mesh.positions[i0 + 2]!;
          const z1 = mesh.positions[i1 + 2]!;
          const z2 = mesh.positions[i2 + 2]!;
          if (
            (Math.abs(z0) < 1e-5 && Math.abs(z1) < 1e-5 && Math.abs(z2) < 1e-5) ||
            (Math.abs(z0 - cfg.loftHeight) < 1e-5 &&
              Math.abs(z1 - cfg.loftHeight) < 1e-5 &&
              Math.abs(z2 - cfg.loftHeight) < 1e-5)
          ) {
            continue;
          }
          const x0 = mesh.positions[i0]!, y0 = mesh.positions[i0 + 1]!;
          const x1 = mesh.positions[i1]!, y1 = mesh.positions[i1 + 1]!;
          const x2 = mesh.positions[i2]!, y2 = mesh.positions[i2 + 1]!;
          const samplePts: readonly [number, number, number][] = [
            [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
            [(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2],
            [(x2 + x0) / 2, (y2 + y0) / 2, (z2 + z0) / 2],
            [(x0 + x1 + x2) / 3, (y0 + y1 + y2) / 3, (z0 + z1 + z2) / 3],
          ];
          for (const [sx, sy, sz] of samplePts) {
            if (sz > zMargin * 2 && sz < cfg.loftHeight - zMargin * 2) {
              const dev = Math.abs(Math.hypot(sx, sy) - lookupLoftRadius(sz));
              if (dev > maxLoftDev) {
                maxLoftDev = dev;
              }
            }
          }
        }
        expect(maxLoftDev).toBeLessThanOrEqual(linearDeflectionMm);
      } finally {
        session.dispose(false);
      }
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('K-10 mass properties center of mass and 3x3 inertia tensor match closed form <= 1e-6 rel', () => {
    function assertTensorClose(
      measured: readonly number[],
      expectedDiag: readonly [number, number, number],
      relTol: number,
    ): void {
      expect(measured).toHaveLength(9);
      const [ixx, iyy, izz] = expectedDiag;
      const maxDiag = Math.max(ixx, iyy, izz);
      expect(relError(measured[0]!, ixx)).toBeLessThanOrEqual(relTol);
      expect(relError(measured[4]!, iyy)).toBeLessThanOrEqual(relTol);
      expect(relError(measured[8]!, izz)).toBeLessThanOrEqual(relTol);
      for (const offIdx of [1, 2, 3, 5, 6, 7]) {
        expect(Math.abs(measured[offIdx]!) / maxDiag).toBeLessThanOrEqual(relTol);
      }
    }

    // 1. Box (20 x 30 x 40) at [15, -25, 10]
    {
      const w = 20, d = 30, h = 40;
      const origin: Vec3 = [15, -25, 10];
      const id = kernel.createBox({ width: w, depth: d, height: h, origin });
      try {
        const m = w * d * h;
        const expCom: Vec3 = [origin[0] + w / 2, origin[1] + d / 2, origin[2] + h / 2];
        expect(vecDist(kernel.getCenterOfMass(id), expCom)).toBeLessThanOrEqual(1e-6);
        assertTensorClose(
          kernel.getInertia(id),
          [(m * (d * d + h * h)) / 12, (m * (w * w + h * h)) / 12, (m * (w * w + d * d)) / 12],
          1e-6,
        );
      } finally {
        kernel.releaseShape(id);
      }
    }

    // 2. Cylinder (r=12, h=35) at [-10, 20, 5]
    {
      const r = 12, h = 35;
      const origin: Vec3 = [-10, 20, 5];
      const id = kernel.createCylinder({ radius: r, height: h, origin });
      try {
        const m = Math.PI * r * r * h;
        const expCom: Vec3 = [origin[0], origin[1], origin[2] + h / 2];
        expect(vecDist(kernel.getCenterOfMass(id), expCom)).toBeLessThanOrEqual(1e-6);
        const ixy = (m * (3 * r * r + h * h)) / 12;
        const izz = (m * r * r) / 2;
        assertTensorClose(kernel.getInertia(id), [ixy, ixy, izz], 1e-6);
      } finally {
        kernel.releaseShape(id);
      }
    }

    // 3. Pointed Cone (r1=15, r2=0, h=30) at [8, -12, 4]
    {
      const r = 15, h = 30;
      const origin: Vec3 = [8, -12, 4];
      const id = kernel.createCone({ bottomRadius: r, topRadius: 0, height: h, origin });
      try {
        const m = (Math.PI * r * r * h) / 3;
        const expCom: Vec3 = [origin[0], origin[1], origin[2] + h / 4];
        expect(vecDist(kernel.getCenterOfMass(id), expCom)).toBeLessThanOrEqual(1e-6);
        const ixy = m * ((3 * r * r) / 20 + (3 * h * h) / 80);
        const izz = (3 * m * r * r) / 10;
        assertTensorClose(kernel.getInertia(id), [ixy, ixy, izz], 1e-6);
      } finally {
        kernel.releaseShape(id);
      }
    }

    // 4. Sphere (r=18) at [5, 7, -9]
    {
      const r = 18;
      const origin: Vec3 = [5, 7, -9];
      const id = kernel.createSphere({ radius: r, origin });
      try {
        const m = (4 / 3) * Math.PI * r * r * r;
        expect(vecDist(kernel.getCenterOfMass(id), origin)).toBeLessThanOrEqual(1e-6);
        const iso = (2 * m * r * r) / 5;
        assertTensorClose(kernel.getInertia(id), [iso, iso, iso], 1e-6);
      } finally {
        kernel.releaseShape(id);
      }
    }

    // 5. Torus (R=25, r=6) at [-4, 9, 11]
    {
      const R = 25, r = 6;
      const origin: Vec3 = [-4, 9, 11];
      const id = kernel.createTorus({ majorRadius: R, minorRadius: r, origin });
      try {
        const m = 2 * Math.PI * Math.PI * R * r * r;
        expect(vecDist(kernel.getCenterOfMass(id), origin)).toBeLessThanOrEqual(1e-6);
        const ixy = m * (0.5 * R * R + 0.625 * r * r);
        const izz = m * (R * R + 0.75 * r * r);
        assertTensorClose(kernel.getInertia(id), [ixy, ixy, izz], 1e-6);
      } finally {
        kernel.releaseShape(id);
      }
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('K-11 isValidShape returns true across all 14 solid FeatureKinds in DocumentSession', () => {
    const ALL_SOLID_FEATURE_KINDS: readonly FeatureKind[] = [
      'box',
      'cylinder',
      'sphere',
      'extrude',
      'revolve',
      'fillet',
      'chamfer',
      'shell',
      'boolean',
      'mirror',
      'linearPattern',
      'circularPattern',
      'loft',
      'sweep',
    ];

    const session = new DocumentSession(kernel, [], {
      documentName: 'K-11-all-14-solid-kinds',
      precisionProfile: 'machining',
    });

    const verifiedKinds = new Map<FeatureKind, FeatureId>();

    try {
      // 1. box
      const boxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 20, depth: 20, height: 20 } },
      }).lastAddedFeatureId!;
      verifiedKinds.set('box', boxId);

      // 2. cylinder
      const cylId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'cylinder', params: { radius: 6, height: 15, origin: [40, 0, 0] } },
      }).lastAddedFeatureId!;
      verifiedKinds.set('cylinder', cylId);

      // 3. sphere
      const sphereId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'sphere', params: { radius: 8, origin: [70, 0, 8] } },
      }).lastAddedFeatureId!;
      verifiedKinds.set('sphere', sphereId);

      // 4. extrude
      const extSketchId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 0, 40, 20, 20),
        },
      }).lastAddedFeatureId!;
      const extrudeId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          params: {
            sketchFeatureId: extSketchId,
            extent: { kind: 'blind', distance: 15, direction: 'normal' },
            operation: 'new',
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('extrude', extrudeId);

      // 5. revolve
      const revSketchId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: makeRectSketch({ kind: 'origin', plane: 'XZ' }, 10, 0, 6, 12),
        },
      }).lastAddedFeatureId!;
      const revolveId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'revolve',
          params: {
            sketchFeatureId: revSketchId,
            axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
            angleRad: 2 * Math.PI,
            direction: 'positive',
            operation: 'new',
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('revolve', revolveId);

      // 6. fillet (on box)
      const boxEdges = session.getFeatureEdges(boxId);
      const filletId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          params: {
            targetFeatureId: boxId,
            edges: [toEdgeSelector(boxEdges[0]!)],
            radius: 2,
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('fillet', filletId);

      // 7. chamfer (on extrude)
      const extEdges = session.getFeatureEdges(extrudeId);
      const chamferId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'chamfer',
          params: {
            targetFeatureId: extrudeId,
            edges: [toEdgeSelector(extEdges[0]!)],
            mode: { kind: 'symmetric', distance: 1.5 },
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('chamfer', chamferId);

      // 8. shell (on a dedicated clean box)
      const shellBaseId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 20, depth: 20, height: 20, origin: [100, 0, 0] } },
      }).lastAddedFeatureId!;
      const shellFaces = session.getFeatureFaces(shellBaseId);
      const topFace = shellFaces.find((f) => Math.abs(f.centroid[2] - 20) < 1e-3);
      expect(topFace).toBeDefined();
      const shellId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'shell',
          params: {
            targetFeatureId: shellBaseId,
            facesToRemove: [toFaceSelector(topFace!)],
            thickness: 2,
            direction: 'inward',
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('shell', shellId);

      // 9. boolean (union of two overlapping boxes)
      const boolBaseId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 14, depth: 14, height: 14, origin: [140, 0, 0] } },
      }).lastAddedFeatureId!;
      const boolToolId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 14, depth: 14, height: 14, origin: [147, 7, 0] } },
      }).lastAddedFeatureId!;
      const booleanId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'boolean',
          params: {
            operation: 'union',
            baseFeatureId: boolBaseId,
            toolFeatureIds: [boolToolId],
            keepTools: false,
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('boolean', booleanId);

      // 10. mirror (cylinder mirrored across YZ plane)
      const mirrorSeedId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'cylinder', params: { radius: 4, height: 10, origin: [10, 80, 0] } },
      }).lastAddedFeatureId!;
      const mirrorId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'mirror',
          params: {
            targetFeatureId: mirrorSeedId,
            plane: { kind: 'origin', plane: 'YZ' },
            keepOriginal: true,
            operation: 'new',
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('mirror', mirrorId);

      // 11. linearPattern
      const linSeedId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 4, depth: 4, height: 4, origin: [0, 110, 0] } },
      }).lastAddedFeatureId!;
      const linearPatternId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'linearPattern',
          params: {
            targetFeatureId: linSeedId,
            direction1: [1, 0, 0],
            spacing1: 8,
            count1: 3,
            mode: 'bodies',
            includeSeed: true,
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('linearPattern', linearPatternId);

      // 12. circularPattern
      const circSeedId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'cylinder', params: { radius: 2, height: 6, origin: [10, 140, 0] } },
      }).lastAddedFeatureId!;
      const circularPatternId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'circularPattern',
          params: {
            targetFeatureId: circSeedId,
            axis: { kind: 'explicit3D', origin: [0, 140, 0], direction: [0, 0, 1] },
            count: 4,
            spacing: { kind: 'equalFullCircle' },
            mode: 'bodies',
            includeSeed: true,
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('circularPattern', circularPatternId);

      // 13. loft
      const loftTopPlaneId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'offsetFromPlane',
              basePlane: { kind: 'origin', plane: 'XY' },
              offset: 15,
            },
          },
        },
      }).lastAddedFeatureId!;
      const loftSk0 = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: makeCircleSketch({ kind: 'origin', plane: 'XY' }, 60, 110, 8),
        },
      }).lastAddedFeatureId!;
      const loftSk1 = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: makeCircleSketch(
            { kind: 'datumPlane', datumFeatureId: loftTopPlaneId },
            60,
            110,
            5,
          ),
        },
      }).lastAddedFeatureId!;
      const loftId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'loft',
          params: {
            sections: [{ sketchFeatureId: loftSk0 }, { sketchFeatureId: loftSk1 }],
            isSolid: true,
            ruled: true,
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('loft', loftId);

      // 14. sweep (circular profile on XY swept along vertical straight line on XZ)
      const sweepProfileSk = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: makeCircleSketch({ kind: 'origin', plane: 'XY' }, 100, 110, 3),
        },
      }).lastAddedFeatureId!;
      const sweepSpinePlaneId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'datumPlane',
          params: {
            definition: {
              kind: 'offsetFromPlane',
              basePlane: { kind: 'origin', plane: 'XZ' },
              offset: -110,
            },
          },
        },
      }).lastAddedFeatureId!;
      const spineFrame = session.getDatumPlaneFrame(sweepSpinePlaneId);
      const xzFrame = resolveOriginPlaneFrame('XZ');
      expect(xzFrame.normal[1]).toBe(-1);
      expect(Math.abs(spineFrame.origin[1] - 110)).toBeLessThan(1e-9);

      const sweepSpineSk = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'datumPlane', datumFeatureId: sweepSpinePlaneId },
            entities: [
              { id: 'sp0', kind: 'point', x: 100, y: 0, construction: false, fixed: true },
              { id: 'sp1', kind: 'point', x: 100, y: 20, construction: false, fixed: true },
              {
                id: 'spine_line',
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
      const sweepId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sweep',
          params: {
            profileSketchFeatureId: sweepProfileSk,
            spine: {
              kind: 'sketchEntities',
              sketchFeatureId: sweepSpineSk,
              entityIds: ['spine_line'],
            },
            mode: 'fixed',
          },
        },
      }).lastAddedFeatureId!;
      verifiedKinds.set('sweep', sweepId);

      expect(verifiedKinds.size).toBe(ALL_SOLID_FEATURE_KINDS.length);
      for (const kind of ALL_SOLID_FEATURE_KINDS) {
        const fid = verifiedKinds.get(kind);
        expect(fid, `missing solid feature kind "${kind}"`).toBeDefined();
        expect(session.isFeatureValid(fid!), `isValidShape failed for "${kind}"`).toBe(true);
      }
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('P-13 zero leaked JS and WASM shape handles after full kernel & session lifecycle', () => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    // Exercise direct BRepKernel primitives, mass queries, tolerance readback, and STEP round trip
    const shapes = [
      kernel.createBox({ width: 10, depth: 12, height: 14 }),
      kernel.createCylinder({ radius: 5, height: 10 }),
      kernel.createSphere({ radius: 6 }),
      kernel.createCone({ bottomRadius: 8, topRadius: 3, height: 12 }),
      kernel.createTorus({ majorRadius: 15, minorRadius: 4 }),
    ];
    expect(kernel.getActiveShapeCount()).toBe(shapes.length);
    expect(kernel.getWasmShapeCount()).toBe(shapes.length);

    for (const id of shapes) {
      kernel.getCenterOfMass(id);
      kernel.getInertia(id);
      kernel.getShapeMaxTolerances(id);
      const step = kernel.exportStep(id, { schema: 'AP242' });
      const reimported = kernel.importStep(step);
      expect(kernel.isValidShape(reimported)).toBe(true);
      kernel.releaseShape(reimported);
      kernel.releaseShape(id);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    // Exercise DocumentSession create -> edit -> undo -> redo -> dispose
    const session = new DocumentSession(kernel, [], {
      documentName: 'P-13-leak-check',
      precisionProfile: 'horology',
    });
    try {
      const boxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 15, depth: 15, height: 15 } },
      }).lastAddedFeatureId!;
      session.execute({
        type: 'UPDATE_FEATURE',
        featureId: boxId,
        patch: { kind: 'box', params: { width: 25, depth: 15, height: 15 } },
      });
      session.undo();
      session.redo();
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
