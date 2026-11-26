import { createHash } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentMigrationError,
  DocumentSession,
  ParameterError,
  TopologyOperationError,
  type BRepKernel,
  type DocumentEvaluation,
  type FaceDescriptor,
  type SketchData,
  type SketchPlaneRef,
  type TopoFaceSelector,
} from '../src/index.js';
import { CASTING_DRAFT_PRESETS_RAD, ISO_METRIC_THREADS } from '../src/features/index.js';
import { TimelineReorderError } from '../src/document/document-session.js';
import {
  deserializeDocument,
  migrateDocumentPayload,
  serializeDocument,
} from '../src/document/document-persistence.js';

const GCODE_TOKEN_PATTERN = /\bG(?:0?[0-3]|1[7-9]|2[01]|28|4[0-9]|5[3-9]|7[0-6]|8[0-9]|9[0-9])\b/;

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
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

function makeRectSketch(
  plane: SketchPlaneRef,
  originX: number,
  originY: number,
  width: number,
  height: number,
  prefix = 'r',
): SketchData {
  const rect = createRectangleSketchPrimitives([originX, originY], width, height, {
    idPrefix: prefix,
    fixOrigin: true,
    constrainDimensions: true,
  });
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
  prefix = 'c',
): SketchData {
  return {
    plane,
    entities: [
      { id: `${prefix}-center`, kind: 'point', x: cx, y: cy, construction: false, fixed: true },
      {
        id: `${prefix}-circle`,
        kind: 'circle',
        centerPointId: `${prefix}-center`,
        radius,
        construction: false,
      },
    ],
    constraints: [
      {
        id: `${prefix}-rad`,
        kind: 'radius',
        entityId: `${prefix}-circle`,
        value: radius,
        driving: true,
      },
    ],
  };
}

function makeOpenPolylineSketch(
  plane: SketchPlaneRef,
  pts: readonly (readonly [number, number])[],
  prefix = 'pl',
): SketchData {
  const entities: SketchData['entities'][number][] = [];
  for (let i = 0; i < pts.length; i++) {
    entities.push({
      id: `${prefix}-p${String(i)}`,
      kind: 'point',
      x: pts[i]![0],
      y: pts[i]![1],
      construction: false,
      fixed: true,
    });
  }
  for (let i = 0; i < pts.length - 1; i++) {
    entities.push({
      id: `${prefix}-l${String(i)}`,
      kind: 'line',
      startPointId: `${prefix}-p${String(i)}`,
      endPointId: `${prefix}-p${String(i + 1)}`,
      construction: false,
    });
  }
  return { plane, entities, constraints: [] };
}

function hashEvalSummary(evaluation: DocumentEvaluation): string {
  const h = createHash('sha256');
  h.update(
    JSON.stringify({
      state: evaluation.state,
      featureCount: evaluation.featureCount,
      visibleFeatureCount: evaluation.visibleFeatureCount,
      totalVisibleVolume: Number(evaluation.totalVisibleVolume.toFixed(6)),
      features: evaluation.features.map((f) => ({
        id: f.id,
        kind: f.kind,
        suppressed: f.suppressed,
        suppressedByDependency: f.suppressedByDependency,
        rolledBack: f.rolledBack,
        volume: Number(f.volume.toFixed(6)),
        holeDroMetadata: f.kind === 'hole' ? f.holeDroMetadata : undefined,
        fragmentCount: f.kind === 'splitBody' ? f.fragmentCount : undefined,
      })),
    }),
  );
  return h.digest('hex');
}

describe('M3.4c-DOC — DocumentSession Feature Integration, Persistence, Bindings & Reorder', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterEach(() => {
    assertZeroLeaks(kernel);
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('evaluates Hole features (simple, counterbore, countersink, cosmetic & modeled threads) with OR-04 DRO metadata', () => {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Manifold Plate',
          params: { width: 60, depth: 30, height: 12, origin: [0, 0, 0] },
        },
      ],
      { documentName: 'HoleDroSuite', precisionProfile: 'machining' },
    );

    try {
      session.evaluate();
      const topFace = session.getFeatureFaces('feat-1').find((f) => f.normal[2] > 0.99);
      expect(topFace).toBeDefined();

      // 1. Simple blind hole via plane2D on planarFace
      const eval1 = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'hole',
          name: 'Locating Blind Hole',
          params: {
            targetFeatureId: 'feat-1',
            placement: {
              kind: 'plane2D',
              plane: { kind: 'planarFace', sourceFeatureId: 'feat-1', face: toFaceSelector(topFace!) },
              center2D: [-18, 0],
            },
            holeKind: 'simple',
            diameter: 6,
            depth: 7,
          },
        },
      });
      expect(session.isFeatureValid('feat-2')).toBe(true);
      const hole1 = eval1.features.find((f) => f.id === 'feat-2');
      expect(hole1?.kind).toBe('hole');
      if (hole1?.kind === 'hole') {
        expect(hole1.holeDroMetadata).toBeDefined();
        expect(hole1.holeDroMetadata?.holeId).toBe('feat-2');
        expect(hole1.holeDroMetadata?.diameterMm).toBeCloseTo(6, 6);
        expect(hole1.holeDroMetadata?.depthMm).toBeCloseTo(7, 6);
        expect(hole1.holeDroMetadata?.through).toBe(false);
        expect(GCODE_TOKEN_PATTERN.test(hole1.holeDroMetadata?.callout ?? '')).toBe(false);
      }
      const expectedVol1 = 60 * 30 * 12 - Math.PI * 3 * 3 * 7;
      expect(Math.abs(eval1.totalVisibleVolume - expectedVol1) / expectedVol1).toBeLessThan(1e-6);

      // 2. Counterbore through hole via explicit3D
      const eval2 = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'hole',
          name: 'M5 SHCS Counterbore',
          params: {
            targetFeatureId: 'feat-2',
            placement: { kind: 'explicit3D', origin: [26, 15, 12], axis: [0, 0, -1] },
            holeKind: 'counterbore',
            diameter: 5,
            through: true,
            counterbore: { diameterMm: 10, depthMm: 4 },
          },
        },
      });
      expect(session.isFeatureValid('feat-3')).toBe(true);
      const expectedVol2 = expectedVol1 - (Math.PI * 5 * 5 * 4 + Math.PI * 2.5 * 2.5 * 8);
      expect(Math.abs(eval2.totalVisibleVolume - expectedVol2) / expectedVol2).toBeLessThan(1e-6);

      // 3. Countersink through hole
      const eval3 = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'hole',
          name: 'M4 FHCS Countersink',
          params: {
            targetFeatureId: 'feat-3',
            placement: { kind: 'explicit3D', origin: [40, 15, 12], axis: [0, 0, -1] },
            holeKind: 'countersink',
            diameter: 4,
            through: true,
            countersink: { diameterMm: 10, angleRad: Math.PI / 2 },
          },
        },
      });
      expect(session.isFeatureValid('feat-4')).toBe(true);
      const coneVol = (Math.PI * 3 / 3) * (25 + 4 + 10);
      const boreVol = Math.PI * 4 * (12 - 3);
      const expectedVol3 = expectedVol2 - (coneVol + boreVol);
      expect(Math.abs(eval3.totalVisibleVolume - expectedVol3) / expectedVol3).toBeLessThan(1e-6);

      // 4. Cosmetic ISO metric M5 thread with OR-04 DRO callout
      const eval4 = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'hole',
          name: 'M5 Tapped Hole',
          params: {
            targetFeatureId: 'feat-4',
            placement: { kind: 'explicit3D', origin: [52, 8, 12], axis: [0, 0, -1] },
            holeKind: 'simple',
            diameter: 5,
            depth: 8,
            threadSpec: { mode: 'cosmetic', designation: 'M5' },
            xcafFaceName: 'FACE_M5_TAP',
            notes: 'Bridgeport DRO tap M5x0.8',
          },
        },
      });
      expect(session.isFeatureValid('feat-5')).toBe(true);
      const hole4 = eval4.features.find((f) => f.id === 'feat-5');
      expect(hole4?.kind).toBe('hole');
      if (hole4?.kind === 'hole') {
        expect(hole4.holeDroMetadata).toEqual({
          holeId: 'feat-5',
          worldPositionMm: [52, 8],
          diameterMm: ISO_METRIC_THREADS.M5.tapDrillDiameterMm,
          depthMm: 8,
          through: false,
          callout: 'Drill Ø4.2 mm + Tap M5x0.8',
          xcafFaceName: 'FACE_M5_TAP',
          notes: 'Bridgeport DRO tap M5x0.8',
        });
        expect(GCODE_TOKEN_PATTERN.test(hole4.holeDroMetadata?.callout ?? '')).toBe(false);
        expect(hole4.threadMetadata?.designation).toBe('M5x0.8');
      }

      // 5. Modeled helical M6 thread
      const eval5 = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'hole',
          name: 'Modeled M6 Thread',
          params: {
            targetFeatureId: 'feat-5',
            placement: { kind: 'explicit3D', origin: [52, 22, 12], axis: [0, 0, -1] },
            holeKind: 'simple',
            diameter: 5.0,
            depth: 8,
            threadSpec: { mode: 'modeled', designation: 'M6', threadDepthMm: 6 },
          },
        },
      });
      expect(session.isFeatureValid('feat-6')).toBe(true);
      const bareBoreVol = eval4.totalVisibleVolume - Math.PI * 2.5 * 2.5 * 8;
      expect(eval5.totalVisibleVolume).toBeLessThan(bareBoreVol - 1);
    } finally {
      session.dispose(false);
    }
  });

  it('evaluates Draft (OR-03) and Rib (normal & parallel) features accurately and enforces diagnostic traps', () => {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Cast Pattern Block',
          params: { width: 20, depth: 20, height: 10, origin: [0, 0, 0] },
        },
      ],
      { documentName: 'DraftAndRib', precisionProfile: 'machining' },
    );

    try {
      session.evaluate();
      const sideFaces = session
        .getFeatureFaces('feat-1')
        .filter((f) => Math.abs(f.normal[2]) < 0.1)
        .map(toFaceSelector);
      expect(sideFaces.length).toBe(4);

      // Diagnostic trap: 0° and >= 45° draft angles fail loudly without mutating state
      const beforeJson = session.toJSON();
      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'draft',
            params: {
              targetFeatureId: 'feat-1',
              faces: sideFaces,
              angleRad: 0,
              neutralPlane: { kind: 'explicit', origin: [0, 0, 0], normal: [0, 0, 1] },
            },
          },
        }),
      ).toThrow(RangeError);
      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'draft',
            params: {
              targetFeatureId: 'feat-1',
              faces: sideFaces,
              angleRad: (45 * Math.PI) / 180,
              neutralPlane: { kind: 'explicit', origin: [0, 0, 0], normal: [0, 0, 1] },
            },
          },
        }),
      ).toThrow(RangeError);

      // Diagnostic trap: missing upstream face selector throws MISSING_TOPOLOGY_REF
      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'draft',
            params: {
              targetFeatureId: 'feat-1',
              faces: [
                {
                  topoTag: 'feat-1:box:nonExistentFace',
                  faceIndex: 99,
                  normalHint: [0.577, 0.577, 0.577],
                  centroidHint: [999, 999, 999],
                  areaHint: 123,
                },
              ],
              angleRad: CASTING_DRAFT_PRESETS_RAD.investmentBrassHardware,
              neutralPlane: { kind: 'origin', plane: 'XY' },
            },
          },
        }),
      ).toThrow(TopologyOperationError);
      expect(session.toJSON()).toBe(beforeJson);

      // Valid OR-03 2° brass hardware draft
      const angle = CASTING_DRAFT_PRESETS_RAD.investmentBrassHardware;
      const draftEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'draft',
          name: 'Casting Draft 2deg',
          params: {
            targetFeatureId: 'feat-1',
            faces: sideFaces,
            angleRad: angle,
            neutralPlane: { kind: 'origin', plane: 'XY' },
          },
        },
      });
      expect(session.isFeatureValid('feat-2')).toBe(true);
      const topW = 20 - 2 * 10 * Math.tan(angle);
      const expectedFrustumVol = (10 / 3) * (20 * 20 + topW * topW + 20 * topW);
      expect(
        Math.abs(draftEval.totalVisibleVolume - expectedFrustumVol) / expectedFrustumVol,
      ).toBeLessThan(1e-5);

      // Add a normal rib on top of the drafted block (sketch at Z=15 extruding -Z 7 mm into block)
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Rib Chain',
          params: makeOpenPolylineSketch(
            { kind: 'origin', plane: 'XY', offset: 14 },
            [
              [4, 10],
              [16, 10],
            ],
            'rib1',
          ),
        },
      });
      const ribEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'rib',
          name: 'Top Stiffener Rib',
          params: {
            targetFeatureId: 'feat-2',
            sketchFeatureId: 'feat-3',
            thickness: 2,
            depth: 6,
            directionMode: 'normal',
            sideMode: 'both',
            flipDirection: true,
          },
        },
      });
      expect(session.isFeatureValid('feat-4')).toBe(true);
      // 12 mm long x 2 mm thick x 4 mm above Z=10 = 96 mm^3 added volume
      const addedVol = ribEval.totalVisibleVolume - draftEval.totalVisibleVolume;
      expect(Math.abs(addedVol - 96) / 96).toBeLessThan(1e-4);

      // Parallel rib inside a fresh L-bracket
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          name: 'Bracket Floor',
          params: { width: 20, depth: 20, height: 4, origin: [40, 0, 0] },
        },
      });
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          name: 'Bracket Wall',
          params: { width: 4, depth: 20, height: 16, origin: [40, 0, 0] },
        },
      });
      const lBracketEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'boolean',
          name: 'L-Bracket',
          params: { operation: 'union', baseFeatureId: 'feat-5', toolFeatureIds: ['feat-6'] },
        },
      });
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Parallel Gusset Sketch',
          params: makeOpenPolylineSketch(
            { kind: 'origin', plane: 'XZ', offset: -10 },
            [
              [44, 14],
              [56, 4],
            ],
            'prib',
          ),
        },
      });
      const pRibEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'rib',
          name: 'Parallel Web Rib',
          params: {
            targetFeatureId: 'feat-7',
            sketchFeatureId: 'feat-8',
            thickness: 3,
            directionMode: 'parallel',
            sideMode: 'both',
          },
        },
      });
      expect(session.isFeatureValid('feat-9')).toBe(true);
      // Right triangle web: 0.5 * 12 * 10 * 3 = 180 mm^3
      const lAdded = pRibEval.totalVisibleVolume - lBracketEval.totalVisibleVolume;
      expect(Math.abs(lAdded - 180) / 180).toBeLessThan(1e-4);
    } finally {
      session.dispose(false);
    }
  });

  it('evaluates widened Extrude (upToFace, upToNext, offsetFromFace, taper, thin) and widened Sweep (auxiliary guide & twist)', () => {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Stop Plate',
          params: { width: 20, depth: 20, height: 4, origin: [0, 0, 20] },
        },
      ],
      { documentName: 'AdvExtrudeAndSweep', precisionProfile: 'machining' },
    );

    try {
      session.evaluate();
      const bottomFace = session.getFeatureFaces('feat-1').find((f) => f.normal[2] < -0.99);
      expect(bottomFace).toBeDefined();

      // Diagnostic trap: upToFace missing selector -> MISSING_TOPOLOGY_REF
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Boss Sketch',
          params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 4, 4, 10, 10, 'b'),
        },
      });
      expect(() =>
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'extrude',
            params: {
              sketchFeatureId: 'feat-2',
              extent: {
                kind: 'upToFace',
                targetFeatureId: 'feat-1',
                face: {
                  topoTag: 'feat-1:box:missing',
                  faceIndex: 42,
                  normalHint: [0, 1, 0],
                  centroidHint: [999, 999, 999],
                  areaHint: 1,
                },
              },
              operation: 'new',
            },
          },
        }),
      ).toThrow(TopologyOperationError);

      // 1. upToFace (10 x 10 x 20 = 2000 mm^3)
      const upToFaceEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          name: 'UpToFace Boss',
          params: {
            sketchFeatureId: 'feat-2',
            extent: {
              kind: 'upToFace',
              targetFeatureId: 'feat-1',
              face: toFaceSelector(bottomFace!),
            },
            operation: 'new',
          },
        },
      });
      const fUpTo = upToFaceEval.features.find((f) => f.id === 'feat-3');
      expect(fUpTo?.volume).toBeCloseTo(2000, 3);
      expect(session.isFeatureValid('feat-3')).toBe(true);

      // 2. offsetFromFace (-5 mm -> 10 x 10 x 15 = 1500 mm^3)
      const offsetEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          name: 'OffsetFromFace Boss',
          params: {
            sketchFeatureId: 'feat-2',
            extent: {
              kind: 'offsetFromFace',
              targetFeatureId: 'feat-1',
              face: toFaceSelector(bottomFace!),
              offsetMm: -5,
            },
            operation: 'new',
          },
        },
      });
      const fOff = offsetEval.features.find((f) => f.id === 'feat-4');
      expect(fOff?.volume).toBeCloseTo(1500, 3);

      // 3. upToNext cut through a solid box
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          name: 'Wall Block',
          params: { width: 20, depth: 20, height: 10, origin: [40, 0, 0] },
        },
      });
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Hole Cut Sketch',
          params: makeCircleSketch({ kind: 'origin', plane: 'XY' }, 50, 10, 3, 'utn'),
        },
      });
      const utnEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          name: 'UpToNext Cut',
          params: {
            sketchFeatureId: 'feat-6',
            extent: { kind: 'upToNext', direction: 'normal' },
            operation: 'cut',
            targetFeatureIds: ['feat-5'],
          },
        },
      });
      const fUtn = utnEval.features.find((f) => f.id === 'feat-7');
      const expectedUtnVol = 20 * 20 * 10 - Math.PI * 9 * 10;
      expect(Math.abs((fUtn?.volume ?? 0) - expectedUtnVol) / expectedUtnVol).toBeLessThan(1e-5);

      // 4. Tapered extrude + Thin-walled extrude
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Taper Sketch',
          params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 80, 0, 10, 10, 'tp'),
        },
      });
      const taperEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          name: 'Tapered Boss',
          params: {
            sketchFeatureId: 'feat-8',
            extent: { kind: 'blind', distance: 10, direction: 'normal' },
            operation: 'new',
            taperAngleRad: (5 * Math.PI) / 180,
          },
        },
      });
      const fTaper = taperEval.features.find((f) => f.id === 'feat-9');
      expect(fTaper?.volume).toBeGreaterThan(0);
      expect(fTaper?.volume).not.toBeCloseTo(1000, 1);
      expect(session.isFeatureValid('feat-9')).toBe(true);

      const thinEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'extrude',
          name: 'Thin Wall Tube',
          params: {
            sketchFeatureId: 'feat-8',
            extent: { kind: 'blind', distance: 10, direction: 'normal' },
            operation: 'new',
            thinFeature: { wallThicknessMm: 2, side: 'inward', joinType: 'intersection' },
          },
        },
      });
      const fThin = thinEval.features.find((f) => f.id === 'feat-10');
      // Outer 10x10 - inner 6x6 = 64 mm^2 * 10 = 640 mm^3
      expect(Math.abs((fThin?.volume ?? 0) - 640) / 640).toBeLessThan(1e-4);

      // 5. Widened Sweep: helical twist + auxiliary guide curve (curvilinearEquivalence: false)
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Sweep Square Profile',
          params: makeRectSketch({ kind: 'origin', plane: 'XY' }, -3, -3, 6, 6, 'swp'),
        },
      });
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Sweep Vertical Spine',
          params: makeOpenPolylineSketch(
            { kind: 'origin', plane: 'XZ' },
            [
              [0, 0],
              [0, 20],
            ],
            'spn',
          ),
        },
      });
      const twistEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sweep',
          name: 'Twisted Bar 90deg',
          params: {
            profileSketchFeatureId: 'feat-11',
            spine: { kind: 'sketchEntities', sketchFeatureId: 'feat-12' },
            twistAngleRad: Math.PI / 2,
            curvilinearEquivalence: false,
          },
        },
      });
      const fTwist = twistEval.features.find((f) => f.id === 'feat-13');
      // Cavalieri principle: volume = 6 * 6 * 20 = 720 mm^3
      expect(Math.abs((fTwist?.volume ?? 0) - 720) / 720).toBeLessThan(1e-4);
      expect(session.isFeatureValid('feat-13')).toBe(true);

      // Auxiliary guide sweep
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          name: 'Sweep Aux Guide',
          params: makeOpenPolylineSketch(
            { kind: 'origin', plane: 'XZ' },
            [
              [10, 0],
              [14, 20],
            ],
            'aux',
          ),
        },
      });
      const auxEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sweep',
          name: 'Guide Sweep',
          params: {
            profileSketchFeatureId: 'feat-11',
            spine: { kind: 'sketchEntities', sketchFeatureId: 'feat-12' },
            mode: 'auxiliary',
            auxSpine: { kind: 'sketchEntities', sketchFeatureId: 'feat-14' },
            guideContact: 'none',
            curvilinearEquivalence: false,
          },
        },
      });
      const fAux = auxEval.features.find((f) => f.id === 'feat-15');
      expect(Math.abs((fAux?.volume ?? 0) - 720) / 720).toBeLessThan(1e-4);
      expect(session.isFeatureValid('feat-15')).toBe(true);
    } finally {
      session.dispose(false);
    }
  });

  it('evaluates SplitBody (multi-solid fragments & keepSides), ScaleBody, and MoveCopyBody (move vs copy)', () => {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Split Source',
          params: { width: 20, depth: 10, height: 10, origin: [0, 0, 0] },
        },
      ],
      { documentName: 'BodyOpsSuite', precisionProfile: 'machining' },
    );

    try {
      // SplitBody keepSides: 'both' -> 2 fragments (each 1000 mm^3)
      const splitEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'splitBody',
          name: 'Halve Block',
          params: {
            targetFeatureId: 'feat-1',
            tool: { kind: 'plane', origin: [10, 0, 0], normal: [1, 0, 0] },
            keepSides: 'both',
          },
        },
      });
      expect(session.isFeatureValid('feat-2')).toBe(true);
      const splitFeat = splitEval.features.find((f) => f.id === 'feat-2');
      expect(splitFeat?.kind).toBe('splitBody');
      if (splitFeat?.kind === 'splitBody') {
        expect(splitFeat.fragmentCount).toBe(2);
        expect(splitFeat.fragments.length).toBe(2);
        expect(splitFeat.fragments[0]!.volume).toBeCloseTo(1000, 4);
        expect(splitFeat.fragments[1]!.volume).toBeCloseTo(1000, 4);
        expect(splitFeat.fragments[0]!.mesh).not.toBeNull();
        expect(splitFeat.fragments[1]!.mesh).not.toBeNull();
      }
      const splitFaces = session.getFeatureFaces('feat-2');
      expect(splitFaces.some((f) => f.topoTag.startsWith('feat-2:split0:'))).toBe(true);
      expect(splitFaces.some((f) => f.topoTag.startsWith('feat-2:split1:'))).toBe(true);

      // Update keepSides to 'positive' -> 1 fragment (1000 mm^3)
      const posEval = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-2',
        patch: {
          kind: 'splitBody',
          params: {
            targetFeatureId: 'feat-1',
            tool: { kind: 'plane', origin: [10, 0, 0], normal: [1, 0, 0] },
            keepSides: 'positive',
          },
        },
      });
      const posFeat = posEval.features.find((f) => f.id === 'feat-2');
      expect(posFeat?.kind === 'splitBody' ? posFeat.fragmentCount : 0).toBe(1);
      expect(posEval.totalVisibleVolume).toBeCloseTo(1000, 4);

      // ScaleBody by 1.5x about centroid -> 1000 * 1.5^3 = 3375 mm^3
      const scaleEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'scaleBody',
          name: 'Scale 1.5x',
          params: { targetFeatureId: 'feat-2', factor: 1.5, anchor: 'centroid' },
        },
      });
      expect(session.isFeatureValid('feat-3')).toBe(true);
      expect(scaleEval.totalVisibleVolume).toBeCloseTo(3375, 3);

      // MoveCopyBody with copy: true -> preserves source (2 visible bodies, 2 * 3375 = 6750 mm^3)
      const copyEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'moveCopyBody',
          name: 'Copy Shifted',
          params: {
            targetFeatureId: 'feat-3',
            transform: { kind: 'translation', offsetMm: [50, 0, 0] },
            copy: true,
          },
        },
      });
      expect(copyEval.visibleFeatureCount).toBe(2);
      expect(copyEval.totalVisibleVolume).toBeCloseTo(6750, 3);

      // MoveCopyBody with copy: false -> consumes source (1 visible body + 1 copied = 2 visible bodies total, rotated)
      const moveEval = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'moveCopyBody',
          name: 'Move Rotated',
          params: {
            targetFeatureId: 'feat-4',
            transform: {
              kind: 'rotation',
              axisOrigin: [65, 5, 5],
              axisDirection: [0, 0, 1],
              angleRad: Math.PI / 4,
            },
            copy: false,
          },
        },
      });
      expect(moveEval.visibleFeatureCount).toBe(2);
      expect(moveEval.totalVisibleVolume).toBeCloseTo(6750, 3);
      expect(session.isFeatureValid('feat-5')).toBe(true);
    } finally {
      session.dispose(false);
    }
  });

  it('supports parameter bindings, dependency-safe REORDER_FEATURE, suppress/rollback, E-04 v0/v1 persistence, F-07, and F-08 across M3.4c features', () => {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Master Block',
          params: { width: 30, depth: 30, height: 12, origin: [0, 0, 0] },
        },
      ],
      {
        documentName: 'ParamReorderPersist',
        precisionProfile: 'machining',
        parameters: [
          { name: 'holeD', expression: '6 mm', unit: 'mm' },
          { name: 'holeDepth', expression: '8 mm', unit: 'mm' },
          { name: 'draftDeg', expression: '2 deg', unit: 'rad' },
          { name: 'shrinkFactor', expression: '1.05', unit: 'scalar' },
          { name: 'shiftX', expression: '45 mm', unit: 'mm' },
        ],
      },
    );

    try {
      session.evaluate();
      const sideFaces = session
        .getFeatureFaces('feat-1')
        .filter((f) => Math.abs(f.normal[2]) < 0.1)
        .map(toFaceSelector);

      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'draft',
          name: 'Param Draft',
          params: {
            targetFeatureId: 'feat-1',
            faces: sideFaces,
            angleRad: (1 * Math.PI) / 180,
            neutralPlane: { kind: 'origin', plane: 'XY' },
          },
        },
      });
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'hole',
          name: 'Param Hole',
          params: {
            targetFeatureId: 'feat-2',
            placement: { kind: 'explicit3D', origin: [15, 15, 12], axis: [0, 0, -1] },
            holeKind: 'simple',
            diameter: 4,
            depth: 5,
          },
        },
      });
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'scaleBody',
          name: 'Param Scale',
          params: { targetFeatureId: 'feat-3', factor: 1.0, anchor: 'centroid' },
        },
      });
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'moveCopyBody',
          name: 'Param Copy',
          params: {
            targetFeatureId: 'feat-4',
            transform: { kind: 'translation', offsetMm: [10, 0, 0] },
            copy: true,
          },
        },
      });
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          name: 'Independent Pin',
          params: { width: 4, depth: 4, height: 4, origin: [-20, 0, 0] },
        },
      });

      // Bind parameters to M3.4c features
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: 'feat-2', targetPath: 'angleRad', expression: 'draftDeg' },
      });
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: 'feat-3', targetPath: 'diameter', expression: 'holeD' },
      });
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: 'feat-3', targetPath: 'depth', expression: 'holeDepth' },
      });
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: 'feat-4', targetPath: 'factor', expression: 'shrinkFactor' },
      });
      const boundEval = session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: 'feat-5', targetPath: 'transform.offsetMm.x', expression: 'shiftX' },
      });

      const holeEvalFeat = boundEval.features.find((f) => f.id === 'feat-3');
      expect(holeEvalFeat?.kind === 'hole' ? holeEvalFeat.holeDroMetadata?.diameterMm : 0).toBeCloseTo(
        6,
        6,
      );
      expect(holeEvalFeat?.kind === 'hole' ? holeEvalFeat.holeDroMetadata?.depthMm : 0).toBeCloseTo(
        8,
        6,
      );

      // Diagnostic trap: unit-mismatched bindings fail loudly without mutating state
      const preBadBindJson = session.toJSON();
      expect(() =>
        session.execute({
          type: 'SET_FEATURE_PARAMETER_BINDING',
          binding: { featureId: 'feat-3', targetPath: 'diameter', expression: 'draftDeg' },
        }),
      ).toThrow(ParameterError);
      expect(() =>
        session.execute({
          type: 'SET_FEATURE_PARAMETER_BINDING',
          binding: { featureId: 'feat-2', targetPath: 'angleRad', expression: 'holeD' },
        }),
      ).toThrow(ParameterError);
      expect(() =>
        session.execute({
          type: 'SET_FEATURE_PARAMETER_BINDING',
          binding: { featureId: 'feat-4', targetPath: 'factor', expression: 'holeD' },
        }),
      ).toThrow(ParameterError);
      expect(session.toJSON()).toBe(preBadBindJson);

      // Diagnostic trap: illegal REORDER_FEATURE across M3.4c dependencies fails loudly
      expect(() =>
        session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-3', targetIndex: 0 }),
      ).toThrow(TimelineReorderError);
      expect(() =>
        session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-4', targetIndex: 1 }),
      ).toThrow(TimelineReorderError);
      expect(() =>
        session.execute({ type: 'REORDER_FEATURE', featureId: 'feat-5', targetIndex: 2 }),
      ).toThrow(TimelineReorderError);
      expect(session.toJSON()).toBe(preBadBindJson);

      // Valid reorder: move independent feat-6 to index 0
      const reordered = session.execute({
        type: 'REORDER_FEATURE',
        featureId: 'feat-6',
        targetIndex: 0,
      });
      expect(reordered.state.features[0]!.id).toBe('feat-6');

      // Suppress feat-2 (draft) -> cascades to feat-3 (hole), feat-4 (scale), feat-5 (copy), un-consuming feat-1!
      const supEval = session.execute({
        type: 'SET_FEATURE_SUPPRESSED',
        featureId: 'feat-2',
        suppressed: true,
      });
      expect(supEval.features.find((f) => f.id === 'feat-3')?.suppressedByDependency).toBe(true);
      expect(supEval.features.find((f) => f.id === 'feat-4')?.suppressedByDependency).toBe(true);
      expect(supEval.features.find((f) => f.id === 'feat-5')?.suppressedByDependency).toBe(true);
      expect(supEval.totalVisibleVolume).toBeCloseTo(30 * 30 * 12 + 4 * 4 * 4, 3);

      // F-07 undo/redo determinism
      const undoSup = session.undo();
      expect(hashEvalSummary(undoSup)).toBe(hashEvalSummary(reordered));
      const redoSup = session.redo();
      expect(hashEvalSummary(redoSup)).toBe(hashEvalSummary(supEval));
      const restored = session.undo();
      expect(hashEvalSummary(restored)).toBe(hashEvalSummary(reordered));

      // E-04 deterministic serialization & F-08 warm vs cold rebuild equivalence
      const json1 = session.toJSON();
      const json2 = session.toJSON();
      expect(json1).toBe(json2);

      const cold = DocumentSession.fromJSON(kernel, json1);
      try {
        const coldEval = cold.evaluate();
        expect(hashEvalSummary(coldEval)).toBe(hashEvalSummary(restored));
      } finally {
        cold.dispose(false);
      }

      // E-04 backward-compatibility: v1 document omitting the 6 optional M3.4c counters loads cleanly
      const parsed = JSON.parse(json1) as { document: Record<string, unknown> };
      const strippedCounters = {
        ...(parsed.document['nextKindSequence'] as Record<string, unknown>),
      };
      delete strippedCounters['hole'];
      delete strippedCounters['draft'];
      delete strippedCounters['rib'];
      delete strippedCounters['splitBody'];
      delete strippedCounters['scaleBody'];
      delete strippedCounters['moveCopyBody'];
      const v1Legacy = {
        ...parsed,
        document: { ...parsed.document, nextKindSequence: strippedCounters },
      };
      const migratedLegacy = migrateDocumentPayload(v1Legacy);
      expect(migratedLegacy.features.length).toBe(6);
      expect(serializeDocument(migratedLegacy)).toBe(
        serializeDocument(deserializeDocument(serializeDocument(migratedLegacy))),
      );

      // Diagnostic trap: corrupted M3.4c JSON payloads throw DocumentMigrationError('INVALID_SCHEMA')
      const corruptPayloads: unknown[] = [
        // Invalid optional counter (0)
        {
          ...parsed,
          document: {
            ...parsed.document,
            nextKindSequence: { ...strippedCounters, hole: 0 },
          },
        },
        // Invalid draft angle (>= 45 deg)
        {
          ...parsed,
          document: {
            ...parsed.document,
            features: (parsed.document['features'] as Record<string, unknown>[]).map((f) =>
              f['kind'] === 'draft'
                ? {
                    ...f,
                    params: { ...(f['params'] as Record<string, unknown>), angleRad: 1.0 },
                  }
                : f,
            ),
          },
        },
        // Invalid scaleBody factor (-2)
        {
          ...parsed,
          document: {
            ...parsed.document,
            features: (parsed.document['features'] as Record<string, unknown>[]).map((f) =>
              f['kind'] === 'scaleBody'
                ? {
                    ...f,
                    params: { ...(f['params'] as Record<string, unknown>), factor: -2 },
                  }
                : f,
            ),
          },
        },
        // Malformed moveCopyBody matrix3x4
        {
          ...parsed,
          document: {
            ...parsed.document,
            features: (parsed.document['features'] as Record<string, unknown>[]).map((f) =>
              f['kind'] === 'moveCopyBody'
                ? {
                    ...f,
                    params: {
                      ...(f['params'] as Record<string, unknown>),
                      transform: { kind: 'matrix3x4', matrix: [1, 2, 3] },
                    },
                  }
                : f,
            ),
          },
        },
      ];
      for (const bad of corruptPayloads) {
        expect(() => migrateDocumentPayload(bad)).toThrow(DocumentMigrationError);
      }
    } finally {
      session.dispose(false);
    }
  });
});
