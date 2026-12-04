import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type {
  DocumentEvaluation,
  EvaluatedFeature,
  EvaluatedSketch3DFeature,
  KindSequenceCounters,
  SketchEntity,
  SketchPlaneFrame,
  SketchProfileRegion,
  SketchSolveResult,
  TessellatedMesh,
  TopoFaceSelector,
} from '@sjcad/kernel';
import {
  computeDefaultFilletDraft,
  listActiveSolidFeatures,
} from '../src/ui/m3-dressing-drafts.js';
import {
  computeDefaultMirrorDraft,
  computeDefaultSketch3DDraft,
  computeDefaultSweepDraft,
  convertSketch3DDraftDisplayUnit,
  createConstructDraftFromFeature,
  listActiveSketch3DFeatures,
  validateConstructDraft,
  type Sketch3DDraft,
  type SweepDraft,
} from '../src/ui/m3-construct-drafts.js';
import {
  createDraftFromFeature,
  formatFeatureSummary,
  listUpstreamSolidFeatures,
  validateDraft,
} from '../src/ui/state.js';
import { listBindableFieldsForFeature } from '../src/ui/studio-state.js';
import { disposeObject3D } from '../src/viewport/surface-analysis-overlay.js';

const XY_FRAME: SketchPlaneFrame = {
  origin: [0, 0, 0],
  normal: [0, 0, 1],
  xAxis: [1, 0, 0],
  yAxis: [0, 1, 0],
};

const DUMMY_MESH: TessellatedMesh = {
  positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
  normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
  indices: new Uint32Array([0, 1, 2]),
  vertexCount: 3,
  triangleCount: 1,
};

const SAMPLE_FACE: TopoFaceSelector = {
  topoTag: 'box-1:zMax',
  faceIndex: 4,
  normalHint: [0, 0, 1],
  centroidHint: [10, 10, 20],
  areaHint: 400,
};

function defaultCounters(overrides: Partial<KindSequenceCounters> = {}): KindSequenceCounters {
  return {
    box: 1,
    cylinder: 1,
    sphere: 1,
    sketch: 1,
    sketch3d: 1,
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

function makeProfile(id: string): SketchProfileRegion {
  return {
    id,
    outerLoop: {
      id: `${id}:outer`,
      segments: [{ kind: 'circle', sourceEntityId: 'c1', center: [0, 0], radius: 3, ccw: true }],
      signedArea: Math.PI * 9,
      boundingBox2D: { min: [-3, -3], max: [3, 3] },
    },
    holeLoops: [],
    area: Math.PI * 9,
    depth: 0,
  };
}

function makeSolveResult(entities: readonly SketchEntity[]): SketchSolveResult {
  return {
    status: 'fully_constrained',
    converged: true,
    dof: 0,
    rank: 0,
    variableCount: 0,
    equationCount: 0,
    maxResidual: 0,
    iterations: 1,
    entities,
    redundantConstraintIds: [],
    conflictingConstraintIds: [],
    underConstrainedPointIds: [],
    drivenValues: {},
  };
}

function makeBoxFeature(id = 'box-1', name = 'Box 1'): EvaluatedFeature {
  return {
    id,
    kind: 'box',
    name,
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    params: { width: 20, depth: 20, height: 20, origin: [0, 0, 0] },
    volume: 8000,
    boundingBox: { min: [0, 0, 0], max: [20, 20, 20] },
    mesh: DUMMY_MESH,
    vertexCount: 3,
    triangleCount: 1,
  };
}

function makeProfileSketch(id = 'sk-1', name = 'Sketch 1'): EvaluatedFeature {
  return {
    id,
    kind: 'sketch',
    name,
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    params: { plane: { kind: 'origin', plane: 'XY' }, entities: [], constraints: [] },
    frame: XY_FRAME,
    solveResult: makeSolveResult([
      { id: 'p0', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'c1', kind: 'circle', centerPointId: 'p0', radius: 3, construction: false },
    ]),
    profiles: [makeProfile('prof-1')],
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
  };
}

function makeSketch3DFeature(
  id = 'sk3d-1',
  name = '3D Sketch 1',
  overrides: Partial<EvaluatedSketch3DFeature> = {},
): EvaluatedSketch3DFeature {
  return {
    id,
    kind: 'sketch3d',
    name,
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    params: {
      entities: [
        {
          id: 'c1',
          kind: 'spline3d',
          points: [
            [0, 0, 0],
            [20, 10, 10],
            [40, 0, 25],
          ],
        },
      ],
    },
    wireframe: {
      primarySegmentsMm: new Float32Array([0, 0, 0, 20, 10, 10, 20, 10, 10, 40, 0, 25]),
      constructionSegmentsMm: new Float32Array(0),
      totalLengthMm: 51.423,
      edgeCount: 1,
      isSingleContiguousWire: true,
    },
    volume: 0,
    boundingBox: { min: [0, 0, 0], max: [40, 10, 25] },
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
    ...overrides,
  };
}

function makeEvaluation(features: readonly EvaluatedFeature[]): DocumentEvaluation {
  return {
    state: {
      schemaVersion: 1,
      name: 'Part1',
      precisionProfile: 'machining',
      nextFeatureSequence: features.length + 1,
      nextKindSequence: defaultCounters({ sketch3d: features.filter((f) => f.kind === 'sketch3d').length + 1 }),
      features: [],
      rollbackFeatureId: null,
    },
    features,
    featureCount: features.length,
    visibleFeatureCount: features.filter((f) => f.visible).length,
    totalVisibleVolume: features.reduce((sum, f) => sum + f.volume, 0),
    totalVertexCount: 0,
    totalTriangleCount: 0,
    boundingBox: { min: [0, 0, 0], max: [40, 20, 25] },
    canUndo: false,
    canRedo: false,
    lastAddedFeatureId: null,
  };
}

describe('Wave 15 Phase 15B-a — 3D Sketch UI Drafts, Unit Parity, Sweep Binding, Non-Solid Guards & Disposal', () => {
  it('validates all 6 Sketch3D entity kinds and rejects collinear/degenerate/missing-face inputs cleanly', () => {
    const box = makeBoxFeature();
    const evalDoc = makeEvaluation([box]);

    // 1. Default spline3d valid
    const splineDraft = computeDefaultSketch3DDraft(evalDoc, box.id, 'mm');
    const splineRes = validateDraft(splineDraft, evalDoc, 'mm');
    expect(splineRes.ok).toBe(true);
    if (splineRes.ok && splineRes.input.kind === 'sketch3d') {
      expect(splineRes.input.params.entities).toHaveLength(1);
      expect(splineRes.input.params.entities[0]!.kind).toBe('spline3d');
    }

    // 2. line3d valid + coincident endpoint rejected
    const lineDraft: Sketch3DDraft = {
      ...splineDraft,
      entityKind: 'line3d',
      points: [
        { x: '0', y: '0', z: '0' },
        { x: '15', y: '20', z: '25' },
      ],
    };
    expect(validateConstructDraft(lineDraft, evalDoc, 'mm').ok).toBe(true);
    const zeroLine = validateConstructDraft(
      { ...lineDraft, points: [{ x: '5', y: '5', z: '5' }, { x: '5', y: '5', z: '5' }] },
      evalDoc,
      'mm',
    );
    expect(zeroLine.ok).toBe(false);

    // 3. arc3d valid + collinear rejected + coincident start/end rejected
    const arcDraft: Sketch3DDraft = {
      ...splineDraft,
      entityKind: 'arc3d',
      points: [
        { x: '25', y: '0', z: '0' },
        { x: '17.67766953', y: '17.67766953', z: '0' },
        { x: '0', y: '25', z: '0' },
      ],
    };
    expect(validateConstructDraft(arcDraft, evalDoc, 'mm').ok).toBe(true);
    const collinearArc = validateConstructDraft(
      {
        ...arcDraft,
        points: [
          { x: '0', y: '0', z: '0' },
          { x: '10', y: '10', z: '10' },
          { x: '20', y: '20', z: '20' },
        ],
      },
      evalDoc,
      'mm',
    );
    expect(collinearArc.ok).toBe(false);
    if (!collinearArc.ok) expect(collinearArc.error).toMatch(/collinear/i);

    const closedEndpointsArc = validateConstructDraft(
      {
        ...arcDraft,
        points: [
          { x: '0', y: '0', z: '0' },
          { x: '10', y: '5', z: '0' },
          { x: '0', y: '0', z: '0' },
        ],
      },
      evalDoc,
      'mm',
    );
    expect(closedEndpointsArc.ok).toBe(false);

    // 4. polyline3d closed valid + closing-segment degenerate rejected
    const polyDraft: Sketch3DDraft = {
      ...splineDraft,
      entityKind: 'polyline3d',
      closed: true,
      points: [
        { x: '0', y: '0', z: '0' },
        { x: '10', y: '0', z: '0' },
        { x: '10', y: '10', z: '5' },
      ],
    };
    expect(validateConstructDraft(polyDraft, evalDoc, 'mm').ok).toBe(true);
    expect(
      validateConstructDraft(
        {
          ...polyDraft,
          points: [
            { x: '0', y: '0', z: '0' },
            { x: '10', y: '0', z: '0' },
            { x: '0', y: '0', z: '0' },
          ],
        },
        evalDoc,
        'mm',
      ).ok,
    ).toBe(false);
    expect(
      validateConstructDraft({ ...polyDraft, points: [{ x: '0', y: '0', z: '0' }, { x: '10', y: '0', z: '0' }] }, evalDoc, 'mm').ok,
    ).toBe(false);

    // 5. helix3d valid + pitch <= 0 / zero-axis rejected
    const helixDraft: Sketch3DDraft = {
      ...splineDraft,
      entityKind: 'helix3d',
      leftHanded: true,
      construction: true,
    };
    const helixRes = validateConstructDraft(helixDraft, evalDoc, 'mm');
    expect(helixRes.ok).toBe(true);
    expect(validateConstructDraft({ ...helixDraft, pitch: '0' }, evalDoc, 'mm').ok).toBe(false);
    expect(validateConstructDraft({ ...helixDraft, height: '-2' }, evalDoc, 'mm').ok).toBe(false);
    expect(validateConstructDraft({ ...helixDraft, radius: '0' }, evalDoc, 'mm').ok).toBe(false);
    expect(
      validateConstructDraft({ ...helixDraft, axisX: '0', axisY: '0', axisZ: '0' }, evalDoc, 'mm').ok,
    ).toBe(false);

    // 6. curveOnSurface3d valid + missing solid / missing face rejected
    const cosDraft: Sketch3DDraft = {
      ...splineDraft,
      entityKind: 'curveOnSurface3d',
      targetFeatureId: box.id,
      face: SAMPLE_FACE,
      points: [
        { x: '2', y: '2', z: '20' },
        { x: '18', y: '18', z: '20' },
      ],
    };
    expect(validateConstructDraft(cosDraft, evalDoc, 'mm').ok).toBe(true);
    expect(validateConstructDraft({ ...cosDraft, face: null }, evalDoc, 'mm').ok).toBe(false);
    expect(validateConstructDraft({ ...cosDraft, targetFeatureId: 'missing' }, evalDoc, 'mm').ok).toBe(false);
  });

  it('preserves 0.000 um round-trip drift across mm <-> in <-> um unit switching and edit round-trips', () => {
    const evalDoc = makeEvaluation([makeBoxFeature()]);
    const origMm: Sketch3DDraft = {
      ...computeDefaultSketch3DDraft(evalDoc, null, 'mm'),
      entityKind: 'helix3d',
      originX: '12.7',
      originY: '-3.175',
      originZ: '25.4',
      pitch: '6.35',
      height: '38.1',
      radius: '10',
      points: [
        { x: '0', y: '0', z: '0' },
        { x: '17.3456', y: '-8.25', z: '25.4' },
        { x: '50.8', y: '12.7', z: '10.1234' },
      ],
    };

    const asIn = convertSketch3DDraftDisplayUnit(origMm, 'mm', 'in');
    expect(Number(asIn.originZ)).toBe(1);
    expect(Number(asIn.pitch)).toBe(0.25);
    expect(Number(asIn.height)).toBe(1.5);

    const asUm = convertSketch3DDraftDisplayUnit(asIn, 'in', 'um');
    expect(Number(asUm.originZ)).toBe(25400);
    expect(Number(asUm.radius)).toBe(10000);

    const backMm = convertSketch3DDraftDisplayUnit(asUm, 'um', 'mm');
    // Compare canonical mm output from both origMm and backMm -> <= 1e-9 mm (0.000 um drift!)
    const resOrig = validateConstructDraft(origMm, evalDoc, 'mm');
    const resIn = validateConstructDraft(asIn, evalDoc, 'in');
    const resBack = validateConstructDraft(backMm, evalDoc, 'mm');
    expect(resOrig.ok && resIn.ok && resBack.ok).toBe(true);
    if (
      resOrig.ok &&
      resIn.ok &&
      resBack.ok &&
      resOrig.input.kind === 'sketch3d' &&
      resIn.input.kind === 'sketch3d' &&
      resBack.input.kind === 'sketch3d'
    ) {
      const h0 = resOrig.input.params.entities[0]!;
      const hIn = resIn.input.params.entities[0]!;
      const hBack = resBack.input.params.entities[0]!;
      if (h0.kind === 'helix3d' && hIn.kind === 'helix3d' && hBack.kind === 'helix3d') {
        expect(Math.abs(hIn.radiusMm - h0.radiusMm)).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(hBack.radiusMm - h0.radiusMm)).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(hBack.pitchMm - h0.pitchMm)).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(hBack.heightMm - h0.heightMm)).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(hBack.origin[0] - h0.origin[0])).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(hBack.origin[1] - h0.origin[1])).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(hBack.origin[2] - h0.origin[2])).toBeLessThanOrEqual(1e-9);
      }
    }

    // Check point chain round-trip drift <= 1e-9 mm (0.000 um)
    const splineIn = convertSketch3DDraftDisplayUnit({ ...origMm, entityKind: 'spline3d' }, 'mm', 'in');
    const splineBack = convertSketch3DDraftDisplayUnit(splineIn, 'in', 'mm');
    const sOrig = validateConstructDraft({ ...origMm, entityKind: 'spline3d' }, evalDoc, 'mm');
    const sBack = validateConstructDraft(splineBack, evalDoc, 'mm');
    expect(sOrig.ok && sBack.ok).toBe(true);
    if (
      sOrig.ok &&
      sBack.ok &&
      sOrig.input.kind === 'sketch3d' &&
      sBack.input.kind === 'sketch3d'
    ) {
      const e0 = sOrig.input.params.entities[0]!;
      const e1 = sBack.input.params.entities[0]!;
      if (e0.kind === 'spline3d' && e1.kind === 'spline3d') {
        e0.points.forEach((p, idx) => {
          const q = e1.points[idx]!;
          expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])).toBeLessThanOrEqual(1e-9);
        });
      }
    }

    // Round-trip createDraftFromFeature for all entity kinds (incl. extraEntities preservation)
    const entityFixtures: EvaluatedSketch3DFeature[] = [
      makeSketch3DFeature('s-line', 'Line3D', {
        params: {
          entities: [
            { id: 'l1', kind: 'line3d', start: [0, 0, 0], end: [25.4, 0, 0] },
            { id: 'extra1', kind: 'line3d', start: [0, 5, 0], end: [10, 5, 0], construction: true },
          ],
        },
      }),
      makeSketch3DFeature('s-arc', 'Arc3D', {
        params: { entities: [{ id: 'a1', kind: 'arc3d', start: [10, 0, 0], mid: [0, 10, 0], end: [-10, 0, 0] }] },
      }),
      makeSketch3DFeature('s-helix', 'Helix3D', {
        params: {
          entities: [
            { id: 'h1', kind: 'helix3d', origin: [0, 0, 0], axis: [0, 0, 1], pitchMm: 5, heightMm: 20, radiusMm: 10, leftHanded: true },
          ],
        },
      }),
      makeSketch3DFeature('s-cos', 'CoS3D', {
        params: {
          entities: [
            {
              id: 'cos1',
              kind: 'curveOnSurface3d',
              targetFeatureId: 'box-1',
              face: SAMPLE_FACE,
              points: [[1, 1, 20], [10, 10, 20]],
            },
          ],
        },
      }),
    ];
    for (const feat of entityFixtures) {
      const draft = createDraftFromFeature(feat, 'in');
      expect(draft?.kind).toBe('sketch3d');
      if (draft?.kind === 'sketch3d') {
        const res = validateConstructDraft(draft, evalDoc, 'in');
        expect(res.ok).toBe(true);
        if (res.ok && res.input.kind === 'sketch3d') {
          expect(res.input.params.entities.length).toBe(feat.params.entities.length);
        }
      }
    }
  });

  it('wires Sweep spine (kind=sketch3d) and SweepMode.Auxiliary 3D guide rails with contiguous-wire guards', () => {
    const profileSketch = makeProfileSketch('sk-prof', 'Profile Sketch');
    const spine3d = makeSketch3DFeature('sk3d-spine', '3D Spine');
    const guide3d = makeSketch3DFeature('sk3d-guide', '3D Guide');
    const disjoint3d = makeSketch3DFeature('sk3d-disjoint', '3D Disjoint', {
      wireframe: {
        primarySegmentsMm: new Float32Array([0, 0, 0, 10, 0, 0, 50, 0, 0, 60, 0, 0]),
        constructionSegmentsMm: new Float32Array(0),
        totalLengthMm: 20,
        edgeCount: 2,
        isSingleContiguousWire: false,
      },
    });
    const evalDoc = makeEvaluation([profileSketch, spine3d, guide3d, disjoint3d]);

    expect(listActiveSketch3DFeatures(evalDoc).map((s) => s.id)).toEqual([
      'sk3d-spine',
      'sk3d-guide',
      'sk3d-disjoint',
    ]);

    const defSweep = computeDefaultSweepDraft(evalDoc, spine3d.id);
    expect(defSweep.spineKind).toBe('sketch3d');
    expect(defSweep.spineSketch3DFeatureId).toBe(spine3d.id);

    const auxSweep: SweepDraft = {
      ...defSweep,
      mode: 'auxiliary',
      auxSpineSketchFeatureId: guide3d.id,
    };
    const valid = validateConstructDraft(auxSweep, evalDoc, 'mm');
    expect(valid.ok).toBe(true);
    if (valid.ok && valid.input.kind === 'sweep') {
      expect(valid.input.params.spine).toEqual({ kind: 'sketch3d', sketch3dFeatureId: spine3d.id });
      expect(valid.input.params.auxSpine).toEqual({ kind: 'sketch3d', sketch3dFeatureId: guide3d.id });

      // Round-trip back from evaluated sweep feature
      const sweepFeat: EvaluatedFeature = {
        id: 'sw-1',
        kind: 'sweep',
        name: 'Sweep 1',
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        params: valid.input.params,
        volume: 2400,
        boundingBox: { min: [0, 0, 0], max: [40, 10, 25] },
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      const edited = createConstructDraftFromFeature(sweepFeat, 'mm');
      expect(edited?.kind).toBe('sweep');
      if (edited?.kind === 'sweep') {
        expect(edited.spineKind).toBe('sketch3d');
        expect(edited.spineSketch3DFeatureId).toBe(spine3d.id);
        expect(edited.auxSpineSketchFeatureId).toBe(guide3d.id);
      }
    }

    // Disjoint non-contiguous 3D sketch rejected cleanly for both spine & aux guide
    const badSpine = validateConstructDraft(
      { ...defSweep, spineSketch3DFeatureId: disjoint3d.id },
      evalDoc,
      'mm',
    );
    expect(badSpine.ok).toBe(false);
    const badAux = validateConstructDraft(
      { ...defSweep, mode: 'auxiliary', auxSpineSketchFeatureId: disjoint3d.id },
      evalDoc,
      'mm',
    );
    expect(badAux.ok).toBe(false);
  });

  it('excludes sketch3d from all solid-body selectors, exposes Parameter Studio bindings, and formats summaries', () => {
    const box = makeBoxFeature('box-1', 'Box 1');
    const sk3d = makeSketch3DFeature('sk3d-1', '3D Sketch 1');
    const helixSk3d = makeSketch3DFeature('sk3d-h', '3D Helix', {
      params: {
        entities: [
          {
            id: 'h1',
            kind: 'helix3d',
            origin: [0, 0, 0],
            axis: [0, 0, 1],
            pitchMm: 5,
            heightMm: 20,
            radiusMm: 10,
          },
        ],
      },
    });
    const evalDoc = makeEvaluation([box, sk3d, helixSk3d]);

    // Non-solid guards across state.ts, m3-dressing-drafts.ts, and m3-construct-drafts.ts
    expect(listUpstreamSolidFeatures(evalDoc).map((f) => f.id)).toEqual(['box-1']);
    expect(listActiveSolidFeatures(evalDoc).map((f) => f.id)).toEqual(['box-1']);
    expect(computeDefaultFilletDraft(evalDoc, sk3d.id, 'mm').targetFeatureId).toBe('box-1');
    expect(computeDefaultMirrorDraft(evalDoc, sk3d.id).targetFeatureId).toBe('box-1');

    // Parameter Studio bindings match parameter-bindings.ts paths
    const helixBindings = listBindableFieldsForFeature(helixSk3d);
    expect(helixBindings.map((b) => b.targetPath)).toEqual([
      'entity.h1.pitchMm',
      'entity.h1.heightMm',
      'entity.h1.radiusMm',
    ]);
    const splineBindings = listBindableFieldsForFeature(sk3d);
    expect(splineBindings.some((b) => b.targetPath === 'entity.c1.points.0.x')).toBe(true);
    expect(splineBindings.some((b) => b.targetPath === 'entity.c1.points.2.z')).toBe(true);

    // Feature Tree summary formatting across display units & inactive states
    expect(formatFeatureSummary(sk3d, 'mm')).toContain('spline3d');
    expect(formatFeatureSummary(sk3d, 'mm')).toContain('mm');
    expect(formatFeatureSummary(sk3d, 'in')).toContain('in');
    expect(formatFeatureSummary({ ...sk3d, suppressed: true, wireframe: null }, 'mm')).toContain('suppressed');
    expect(formatFeatureSummary({ ...sk3d, rolledBack: true, wireframe: null }, 'mm')).toContain('rolled back');
  });

  it('disposes all Three.js LineSegments, LineDashedMaterial, and fit-point Points cleanly (0 GPU leaks)', () => {
    const group = new THREE.Group();
    const primaryGeom = new THREE.BufferGeometry();
    primaryGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 10, 5, 5]), 3));
    const primaryMat = new THREE.LineBasicMaterial({ color: '#38bdf8' });
    const constrGeom = new THREE.BufferGeometry();
    constrGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0, 10]), 3));
    const constrMat = new THREE.LineDashedMaterial({ color: '#94a3b8', dashSize: 1.8, gapSize: 1.2 });
    const ptsGeom = new THREE.BufferGeometry();
    ptsGeom.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 10, 5, 5], 3));
    const ptsMat = new THREE.PointsMaterial({ color: '#7dd3fc', size: 5, sizeAttenuation: false });

    const spies = [
      vi.spyOn(primaryGeom, 'dispose'),
      vi.spyOn(primaryMat, 'dispose'),
      vi.spyOn(constrGeom, 'dispose'),
      vi.spyOn(constrMat, 'dispose'),
      vi.spyOn(ptsGeom, 'dispose'),
      vi.spyOn(ptsMat, 'dispose'),
    ];

    group.add(
      new THREE.LineSegments(primaryGeom, primaryMat),
      new THREE.LineSegments(constrGeom, constrMat),
      new THREE.Points(ptsGeom, ptsMat),
    );
    disposeObject3D(group);

    for (const spy of spies) {
      expect(spy).toHaveBeenCalledTimes(1);
    }
  });
});
