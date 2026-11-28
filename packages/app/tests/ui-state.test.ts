import { describe, expect, it } from 'vitest';
import type {
  DocumentEvaluation,
  EvaluatedFeature,
  KindSequenceCounters,
  SketchEntity,
  SketchPlaneFrame,
  SketchPlaneRef,
  SketchProfileRegion,
  SketchSolveResult,
  TessellatedMesh,
  TopoEdgeSelector,
  TopoFaceSelector,
} from '@sjcad/kernel';
import {
  RIBBON_TABS,
  computeDefaultDraft,
  computeDefaultExtrudeDraft,
  computeDefaultRevolveDraft,
  createDraftFromFeature,
  defaultTargetIdsForSketch,
  displayUnitLabel,
  formatBoundingBoxDimensions,
  formatFeatureSummary,
  formatVolume,
  isFeatureActive,
  listSketchAxisChoices,
  listSketchFeatures,
  listUpstreamSolidFeatures,
  reconcileSelectedFeature,
  validateDraft,
  type BoxDraft,
  type CylinderDraft,
  type EvaluatedSketchFeature,
  type ExtrudeDraft,
  type RevolveDraft,
  type SphereDraft,
  type WorkbenchState,
} from '../src/ui/state.js';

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

const SAMPLE_EDGE: TopoEdgeSelector = {
  topoTag: 'edge-0',
  edgeIndex: 0,
  midPointHint: [10, 0, 20],
  tangentHint: [0, 1, 0],
};

const SAMPLE_FACE: TopoFaceSelector = {
  topoTag: 'face-0',
  faceIndex: 0,
  normalHint: [0, 0, 1],
  centroidHint: [10, 10, 20],
};

function defaultCounters(overrides: Partial<KindSequenceCounters> = {}): KindSequenceCounters {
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

function makeProfile(id: string): SketchProfileRegion {
  return {
    id,
    outerLoop: {
      id: `${id}:outer`,
      segments: [{ kind: 'circle', sourceEntityId: 'c1', center: [10, 0], radius: 5, ccw: true }],
      signedArea: Math.PI * 25,
      boundingBox2D: { min: [5, -5], max: [15, 5] },
    },
    holeLoops: [],
    area: Math.PI * 25,
    depth: 0,
  };
}

function makeSolveResult(entities: readonly SketchEntity[], dof = 0): SketchSolveResult {
  return {
    status: dof === 0 ? 'fully_constrained' : 'under_constrained',
    converged: true,
    dof,
    rank: 0,
    variableCount: dof,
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

function makeBox(
  id: string,
  opts: {
    visible?: boolean;
    suppressed?: boolean;
    suppressedByDependency?: boolean;
    rolledBack?: boolean;
  } = {},
): EvaluatedFeature {
  return {
    id,
    name: `Box ${id}`,
    kind: 'box',
    params: { width: 20, depth: 30, height: 40, origin: [1, 2, 3] },
    visible: opts.visible ?? true,
    suppressed: opts.suppressed ?? false,
    suppressedByDependency: opts.suppressedByDependency ?? false,
    rolledBack: opts.rolledBack ?? false,
    volume: 24000,
    boundingBox: { min: [1, 2, 3], max: [21, 32, 43] },
    mesh: DUMMY_MESH,
    vertexCount: 3,
    triangleCount: 1,
  };
}

function makeSketch(
  id: string,
  opts: {
    plane?: SketchPlaneRef;
    entities?: readonly SketchEntity[];
    profiles?: readonly SketchProfileRegion[];
    solveResult?: SketchSolveResult | null;
    frame?: SketchPlaneFrame | null;
    suppressed?: boolean;
    suppressedByDependency?: boolean;
    rolledBack?: boolean;
    dof?: number;
  } = {},
): EvaluatedSketchFeature {
  const entities: readonly SketchEntity[] = opts.entities ?? [
    { kind: 'point', id: 'p0', x: 0, y: 0, construction: true, fixed: true },
    { kind: 'point', id: 'p1', x: 0, y: 20, construction: true, fixed: true },
    { kind: 'line', id: 'cl1', startPointId: 'p0', endPointId: 'p1', construction: true },
    { kind: 'point', id: 'p2', x: 5, y: 0, construction: false, fixed: false },
    { kind: 'point', id: 'p3', x: 15, y: 0, construction: false, fixed: false },
    { kind: 'line', id: 'l1', startPointId: 'p2', endPointId: 'p3', construction: false },
  ];
  return {
    id,
    name: `Sketch ${id}`,
    kind: 'sketch',
    params: { plane: opts.plane ?? { kind: 'origin', plane: 'XY' }, entities, constraints: [] },
    visible: true,
    suppressed: opts.suppressed ?? false,
    suppressedByDependency: opts.suppressedByDependency ?? false,
    rolledBack: opts.rolledBack ?? false,
    frame: opts.frame !== undefined ? opts.frame : XY_FRAME,
    solveResult: opts.solveResult !== undefined ? opts.solveResult : makeSolveResult(entities, opts.dof ?? 0),
    profiles: opts.profiles ?? [makeProfile(`prof-${id}`)],
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
  };
}

function makeEval(
  features: readonly EvaluatedFeature[],
  opts: {
    counters?: Partial<KindSequenceCounters>;
    boundingBox?: { readonly min: [number, number, number]; readonly max: [number, number, number] } | null;
    canUndo?: boolean;
    canRedo?: boolean;
    lastAddedFeatureId?: string | null;
  } = {},
): DocumentEvaluation {
  return {
    state: {
      schemaVersion: 4,
      name: 'State Test Doc',
      precisionProfile: 'machining',
      features: [],
      rollbackFeatureId: null,
      nextFeatureSequence: features.length + 1,
      nextKindSequence: defaultCounters(opts.counters),
    },
    features,
    featureCount: features.length,
    visibleFeatureCount: features.filter((f) => f.visible).length,
    totalVisibleVolume: 24000,
    boundingBox: opts.boundingBox !== undefined ? opts.boundingBox : { min: [0, 0, 0], max: [20.2, 30, 40] },
    totalVertexCount: 3,
    totalTriangleCount: 1,
    canUndo: opts.canUndo ?? false,
    canRedo: opts.canRedo ?? false,
    lastAddedFeatureId: opts.lastAddedFeatureId ?? null,
  };
}

describe('ui/state', () => {
  describe('display units & formatting helpers', () => {
    it('returns display unit labels for mm, um, and in and exposes all 9 first-class ribbon tabs', () => {
      expect(displayUnitLabel('mm')).toBe('mm');
      expect(displayUnitLabel('um')).toBe('µm');
      expect(displayUnitLabel('in')).toBe('in');
      expect(RIBBON_TABS).toEqual([
        'solid',
        'sketch',
        'leather',
        'assembly',
        'machinery',
        'horology',
        'cam',
        'inspect',
        'export',
      ]);
    });

    it('formats volumes in mm³, µm³ (fixed & exponential thresholds), and in³', () => {
      expect(formatVolume(123.456, 'mm')).toBe('123.46 mm³');
      expect(formatVolume(0.25, 'um')).toBe('250000000.0 µm³');
      expect(formatVolume(1.5, 'um')).toBe('1.50e+9 µm³');
      expect(formatVolume(25.4 ** 3, 'in')).toBe('1.0000 in³');
    });

    it('formats bounding box dimensions in mm, um, and in', () => {
      const bbox = { min: [0, 0, 0] as [number, number, number], max: [25.4, 50.8, 12.7] as [number, number, number] };
      expect(formatBoundingBoxDimensions(bbox, 'mm')).toBe('25.4 × 50.8 × 12.7');
      expect(formatBoundingBoxDimensions(bbox, 'um')).toBe('25400 × 50800 × 12700');
      expect(formatBoundingBoxDimensions(bbox, 'in')).toBe('1.000 × 2.000 × 0.500');
    });
  });

  describe('active feature filtering, axis choices, targets & selection reconciliation', () => {
    it('evaluates isFeatureActive across all suppress/dependency/rollback combinations', () => {
      expect(isFeatureActive(makeBox('b0'))).toBe(true);
      expect(isFeatureActive(makeBox('b1', { suppressed: true }))).toBe(false);
      expect(isFeatureActive(makeBox('b2', { suppressedByDependency: true }))).toBe(false);
      expect(isFeatureActive(makeBox('b3', { rolledBack: true }))).toBe(false);
    });

    it('lists active sketches and upstream solids respecting beforeFeatureId cutoff', () => {
      expect(listSketchFeatures(null)).toEqual([]);
      expect(listUpstreamSolidFeatures(null)).toEqual([]);

      const evaluation = makeEval([
        makeBox('b1'),
        makeSketch('sk1'),
        makeSketch('sk-sup', { suppressed: true }),
        makeSketch('sk-null', { frame: null }),
        {
          id: 'dp1',
          name: 'DP 1',
          kind: 'datumPlane',
          params: { definition: { kind: 'offsetFromPlane', basePlane: { kind: 'origin', plane: 'XY' }, offset: 5 } },
          visible: true,
          suppressed: false,
          suppressedByDependency: false,
          rolledBack: false,
          frame: XY_FRAME,
          volume: 0,
          boundingBox: null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        },
        makeBox('b-rb', { rolledBack: true }),
        makeBox('b2'),
        makeSketch('sk2'),
      ]);

      expect(listSketchFeatures(evaluation).map((s) => s.id)).toEqual(['sk1', 'sk2']);
      expect(listSketchFeatures(evaluation, 'b2').map((s) => s.id)).toEqual(['sk1']);

      expect(listUpstreamSolidFeatures(evaluation).map((s) => s.id)).toEqual(['b1', 'b2']);
      expect(listUpstreamSolidFeatures(evaluation, 'b2').map((s) => s.id)).toEqual(['b1']);
    });

    it('orders sketch axis choices: centerlines -> regular lines -> active datum axes -> Y/X axes', () => {
      const sk = makeSketch('sk1');
      const da: EvaluatedFeature = {
        id: 'da1',
        name: 'Spindle Axis',
        kind: 'datumAxis',
        params: { definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 10] } },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        axis: { origin: [0, 0, 0], direction: [0, 0, 1] },
        volume: 0,
        boundingBox: null,
        mesh: null,
        vertexCount: 0,
        triangleCount: 0,
      };
      const evaluation = makeEval([sk, da]);

      expect(listSketchAxisChoices(sk, evaluation)).toEqual([
        { value: 'line:cl1', label: 'Centerline (cl1)' },
        { value: 'line:l1', label: 'Sketch Line (l1)' },
        { value: 'datumAxis:da1', label: 'Datum Axis (Spindle Axis)' },
        { value: 'axis:sketch-y', label: 'Sketch Y Axis (vertical)' },
        { value: 'axis:sketch-x', label: 'Sketch X Axis (horizontal)' },
      ]);

      expect(listSketchAxisChoices(undefined, null)).toEqual([
        { value: 'axis:sketch-y', label: 'Sketch Y Axis (vertical)' },
        { value: 'axis:sketch-x', label: 'Sketch X Axis (horizontal)' },
      ]);
    });

    it('resolves defaultTargetIdsForSketch preferring planarFace host -> latest visible -> latest hidden -> empty', () => {
      const b1 = makeBox('b1', { visible: true });
      const b2 = makeBox('b2', { visible: false });
      const skOnB1 = makeSketch('sk-face', {
        plane: { kind: 'planarFace', sourceFeatureId: 'b1', face: SAMPLE_FACE },
      });
      const skOrigin = makeSketch('sk-orig');

      expect(defaultTargetIdsForSketch(skOnB1, makeEval([b1, b2, skOnB1]))).toEqual(['b1']);
      expect(defaultTargetIdsForSketch(skOrigin, makeEval([b1, b2, skOrigin]))).toEqual(['b1']);
      expect(defaultTargetIdsForSketch(skOrigin, makeEval([b2, skOrigin]))).toEqual(['b2']);
      expect(defaultTargetIdsForSketch(skOrigin, makeEval([skOrigin]))).toEqual([]);
    });

    it('reconciles selected feature preferring lastAddedFeatureId -> currentSelected -> last feature -> null', () => {
      const b1 = makeBox('b1');
      const b2 = makeBox('b2');

      expect(reconcileSelectedFeature(makeEval([b1, b2], { lastAddedFeatureId: 'b1' }), 'b2')).toBe('b1');
      expect(reconcileSelectedFeature(makeEval([b1, b2]), 'b1')).toBe('b1');
      expect(reconcileSelectedFeature(makeEval([b1, b2]), 'deleted-id')).toBe('b2');
      expect(reconcileSelectedFeature(makeEval([]), 'deleted-id')).toBeNull();
    });
  });

  describe('default draft builders & createDraftFromFeature', () => {
    it('computes default primitive drafts offset past current boundingBox maxX', () => {
      expect(computeDefaultDraft('box', null)).toEqual({
        kind: 'box',
        name: 'Box 1',
        width: '20',
        depth: '20',
        height: '20',
        originX: '0',
        originY: '0',
        originZ: '0',
      });

      const evaluation = makeEval([makeBox('b1')], {
        boundingBox: { min: [0, 0, 0], max: [20.2, 30, 40] },
        counters: { box: 2, cylinder: 3, sphere: 4 },
      });
      expect(computeDefaultDraft('box', evaluation)).toMatchObject({ name: 'Box 2', originX: '36' });
      expect(computeDefaultDraft('cylinder', evaluation)).toMatchObject({
        name: 'Cylinder 3',
        radius: '10',
        height: '30',
        originX: '46',
      });
      expect(computeDefaultDraft('sphere', evaluation)).toMatchObject({
        name: 'Sphere 4',
        radius: '10',
        originX: '46',
        originZ: '10',
      });
    });

    it('computes default extrude & revolve drafts preferring selected sketch and converting units', () => {
      const b1 = makeBox('b1');
      const sk1 = makeSketch('sk1', { profiles: [makeProfile('p1')] });
      const sk2 = makeSketch('sk2', { profiles: [] });
      const evaluation = makeEval([b1, sk1, sk2], { counters: { extrude: 3, revolve: 2 } });

      const ext = computeDefaultExtrudeDraft(evaluation, 'sk2', 'um');
      expect(ext).toMatchObject({
        kind: 'extrude',
        name: 'Extrude 3',
        sketchFeatureId: 'sk2',
        distance: '10000',
        targetFeatureIds: ['b1'],
      });

      const extNoSelection = computeDefaultExtrudeDraft(evaluation, null, 'in');
      expect(extNoSelection.sketchFeatureId).toBe('sk1'); // latest with profile
      expect(Number(extNoSelection.distance)).toBeCloseTo(10 / 25.4, 3);

      const rev = computeDefaultRevolveDraft(evaluation, null);
      expect(rev).toMatchObject({
        kind: 'revolve',
        name: 'Revolve 2',
        sketchFeatureId: 'sk1',
        axisChoice: 'line:cl1',
        angleDeg: '360',
      });
    });

    it('creates editable drafts from primitive, extrude, revolve, dressing, and construct features; returns null for sketch', () => {
      expect(createDraftFromFeature(makeBox('b1'))).toEqual({
        kind: 'box',
        name: 'Box b1',
        width: '20',
        depth: '30',
        height: '40',
        originX: '1',
        originY: '2',
        originZ: '3',
      });

      const cyl: EvaluatedFeature = {
        id: 'c1',
        name: 'Cyl 1',
        kind: 'cylinder',
        params: { radius: 8, height: 25, origin: [0, 5, 0] },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 5000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      expect(createDraftFromFeature(cyl)).toMatchObject({ kind: 'cylinder', radius: '8', height: '25' });

      const sph: EvaluatedFeature = {
        id: 's1',
        name: 'Sph 1',
        kind: 'sphere',
        params: { radius: 12, origin: [0, 0, 12] },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 7000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      expect(createDraftFromFeature(sph)).toMatchObject({ kind: 'sphere', radius: '12', originZ: '12' });

      const extSym: EvaluatedFeature = {
        id: 'e1',
        name: 'Ext Sym',
        kind: 'extrude',
        params: {
          sketchFeatureId: 'sk1',
          extent: { kind: 'symmetric', distance: 25.4 },
          operation: 'new',
        },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 1000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      expect(createDraftFromFeature(extSym, 'in')).toMatchObject({
        extentKind: 'symmetric',
        direction: 'normal',
        distance: '1',
      });

      const extThrough: EvaluatedFeature = {
        ...extSym,
        params: {
          sketchFeatureId: 'sk1',
          extent: { kind: 'through', direction: 'both' },
          operation: 'cut',
          targetFeatureIds: ['b1'],
        },
      };
      expect(createDraftFromFeature(extThrough, 'um')).toMatchObject({
        extentKind: 'through',
        direction: 'both',
        distance: '10000',
        targetFeatureIds: ['b1'],
      });

      // Revolve: sketchLine, datumAxis, explicit2D horizontal (X)
      const revBase = {
        id: 'r1',
        name: 'Rev 1',
        kind: 'revolve' as const,
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 1000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      expect(
        createDraftFromFeature({
          ...revBase,
          params: {
            sketchFeatureId: 'sk1',
            axis: { kind: 'sketchLine', entityId: 'cl1' },
            angleRad: Math.PI,
            direction: 'symmetric',
            operation: 'new',
          },
        }),
      ).toMatchObject({ axisChoice: 'line:cl1', angleDeg: '180' });
      expect(
        createDraftFromFeature({
          ...revBase,
          params: {
            sketchFeatureId: 'sk1',
            axis: { kind: 'datumAxis', datumFeatureId: 'da1' },
            angleRad: Math.PI / 2,
            direction: 'positive',
            operation: 'new',
          },
        }),
      ).toMatchObject({ axisChoice: 'datumAxis:da1', angleDeg: '90' });
      expect(
        createDraftFromFeature({
          ...revBase,
          params: {
            sketchFeatureId: 'sk1',
            axis: { kind: 'explicit2D', point: [0, 0], direction: [1, 0] },
            angleRad: Math.PI * 2,
            direction: 'positive',
            operation: 'new',
          },
        }),
      ).toMatchObject({ axisChoice: 'axis:sketch-x', angleDeg: '360' });

      // Delegates to dressing & construct builders
      expect(
        createDraftFromFeature({
          id: 'fil1',
          name: 'F',
          kind: 'fillet',
          params: { targetFeatureId: 'b1', edges: [SAMPLE_EDGE], radius: 2 },
          visible: true,
          suppressed: false,
          suppressedByDependency: false,
          rolledBack: false,
          volume: 100,
          boundingBox: null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        })?.kind,
      ).toBe('fillet');
      expect(
        createDraftFromFeature({
          id: 'dp1',
          name: 'DP',
          kind: 'datumPlane',
          params: { definition: { kind: 'offsetFromPlane', basePlane: { kind: 'origin', plane: 'XY' }, offset: 10 } },
          visible: true,
          suppressed: false,
          suppressedByDependency: false,
          rolledBack: false,
          frame: XY_FRAME,
          volume: 0,
          boundingBox: null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        })?.kind,
      ).toBe('datumPlane');

      expect(createDraftFromFeature(makeSketch('sk1'))).toBeNull();
    });
  });

  describe('validateDraft', () => {
    const b1 = makeBox('b1');
    const sk1 = makeSketch('sk1', { profiles: [makeProfile('prof-1')] });
    const skNoProf = makeSketch('sk-empty', { profiles: [] });
    const skBadLines = makeSketch('sk-bad', {
      profiles: [makeProfile('p-bad')],
      entities: [
        { kind: 'point', id: 'p0', x: 5, y: 5, construction: false, fixed: true },
        { kind: 'point', id: 'p1', x: 5, y: 5, construction: false, fixed: true },
        { kind: 'line', id: 'l-zero', startPointId: 'p0', endPointId: 'p1', construction: false },
        { kind: 'line', id: 'l-dangling', startPointId: 'p0', endPointId: 'missing-pt', construction: false },
      ],
    });
    const da1: EvaluatedFeature = {
      id: 'da1',
      name: 'Axis 1',
      kind: 'datumAxis',
      params: { definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 10] } },
      visible: true,
      suppressed: false,
      suppressedByDependency: false,
      rolledBack: false,
      axis: { origin: [0, 0, 0], direction: [0, 0, 1] },
      volume: 0,
      boundingBox: null,
      mesh: null,
      vertexCount: 0,
      triangleCount: 0,
    };
    const evaluation = makeEval([b1, da1, sk1, skNoProf, skBadLines]);

    it('validates box, cylinder, and sphere drafts with origin and positive dimension checks', () => {
      const boxDraft: BoxDraft = {
        kind: 'box',
        name: '  Block  ',
        width: '10',
        depth: '20',
        height: '30',
        originX: '-5',
        originY: '0',
        originZ: '2.5',
      };
      expect(validateDraft({ ...boxDraft, originX: '' })).toEqual({ ok: false, error: 'Origin X is required' });
      expect(validateDraft({ ...boxDraft, originY: 'abc' })).toEqual({
        ok: false,
        error: 'Origin Y must be a valid number',
      });
      expect(validateDraft({ ...boxDraft, originZ: 'Infinity' })).toEqual({
        ok: false,
        error: 'Origin Z must be a valid number',
      });
      expect(validateDraft({ ...boxDraft, width: '0' })).toEqual({
        ok: false,
        error: 'Width (X) must be a positive number',
      });
      expect(validateDraft({ ...boxDraft, depth: '' })).toEqual({ ok: false, error: 'Depth (Y) is required' });
      expect(validateDraft({ ...boxDraft, height: '-2' })).toEqual({
        ok: false,
        error: 'Height (Z) must be a positive number',
      });

      const okBox = validateDraft(boxDraft);
      expect(okBox).toEqual({
        ok: true,
        input: { kind: 'box', name: 'Block', params: { width: 10, depth: 20, height: 30, origin: [-5, 0, 2.5] } },
        patch: { kind: 'box', name: 'Block', params: { width: 10, depth: 20, height: 30, origin: [-5, 0, 2.5] } },
        preview: { kind: 'box', width: 10, depth: 20, height: 30, origin: [-5, 0, 2.5] },
      });

      const cylDraft: CylinderDraft = {
        kind: 'cylinder',
        name: '',
        radius: '5',
        height: '15',
        originX: '0',
        originY: '0',
        originZ: '0',
      };
      expect(validateDraft({ ...cylDraft, radius: '-1' }).ok).toBe(false);
      expect(validateDraft({ ...cylDraft, height: '0' }).ok).toBe(false);
      const okCyl = validateDraft(cylDraft);
      expect(okCyl.ok).toBe(true);
      if (okCyl.ok) {
        expect('name' in okCyl.input).toBe(false);
        expect(okCyl.preview).toEqual({ kind: 'cylinder', radius: 5, height: 15, origin: [0, 0, 0] });
      }

      const sphDraft: SphereDraft = {
        kind: 'sphere',
        name: 'Ball',
        radius: '12',
        originX: '1',
        originY: '2',
        originZ: '3',
      };
      expect(validateDraft({ ...sphDraft, radius: '0' }).ok).toBe(false);
      const okSph = validateDraft(sphDraft);
      expect(okSph.ok).toBe(true);
      if (okSph.ok) {
        expect(okSph.preview).toEqual({ kind: 'sphere', radius: 12, origin: [1, 2, 3] });
      }
    });

    it('validates extrude drafts across blind, symmetric, through extents, units, and boolean targets', () => {
      const base: ExtrudeDraft = {
        kind: 'extrude',
        name: 'Boss',
        sketchFeatureId: 'sk1',
        profileIds: ['prof-1'],
        operation: 'new',
        extentKind: 'blind',
        direction: 'normal',
        distance: '1',
        targetFeatureIds: [],
      };

      expect(validateDraft({ ...base, sketchFeatureId: 'missing' }, evaluation)).toEqual({
        ok: false,
        error: 'Create or select an active sketch with a closed profile first',
      });
      expect(validateDraft({ ...base, sketchFeatureId: 'sk-empty', profileIds: [] }, evaluation)).toEqual({
        ok: false,
        error: 'Sketch "Sketch sk-empty" has no closed profiles to extrude',
      });
      expect(validateDraft({ ...base, profileIds: ['nonexistent'] }, evaluation)).toEqual({
        ok: false,
        error: 'Select at least one closed profile',
      });
      expect(validateDraft({ ...base, distance: '0' }, evaluation)).toEqual({
        ok: false,
        error: 'Depth must be a positive number',
      });

      // Blind extrude in inches converts to 25.4 mm; direction 'both' normalizes to 'normal'
      const okBlind = validateDraft({ ...base, direction: 'both' }, evaluation, 'in');
      expect(okBlind.ok).toBe(true);
      if (okBlind.ok && okBlind.input.kind === 'extrude') {
        expect(okBlind.input.params.extent).toEqual({ kind: 'blind', distance: 25.4, direction: 'normal' });
        expect(okBlind.preview).toMatchObject({ kind: 'extrude', distance: 25.4, direction: 'normal' });
      }

      // Symmetric extrude in µm
      const okSym = validateDraft(
        { ...base, extentKind: 'symmetric', distance: '5000', profileIds: [] },
        evaluation,
        'um',
      );
      expect(okSym.ok).toBe(true);
      if (okSym.ok && okSym.input.kind === 'extrude') {
        expect(okSym.input.params.extent).toEqual({ kind: 'symmetric', distance: 5 });
        expect('profileIds' in okSym.input.params).toBe(false);
      }

      // Through-all requires target solid and computes previewDistance from boundingBox
      const noSolidEval = makeEval([sk1], { boundingBox: null });
      expect(validateDraft({ ...base, extentKind: 'through' }, noSolidEval)).toEqual({
        ok: false,
        error: 'No target solid body available for boolean or through-all operation',
      });

      const okThrough = validateDraft(
        { ...base, extentKind: 'through', direction: 'reverse', operation: 'cut', targetFeatureIds: ['b1', 'stale'] },
        evaluation,
      );
      expect(okThrough.ok).toBe(true);
      if (okThrough.ok && okThrough.input.kind === 'extrude') {
        expect(okThrough.input.params.extent).toEqual({ kind: 'through', direction: 'reverse' });
        expect(okThrough.input.params.targetFeatureIds).toEqual(['b1']);
        expect(okThrough.preview).toMatchObject({ kind: 'extrude', direction: 'reverse' });
      }
      // Also test through-all fallback when evaluation.boundingBox is null
      const nullBboxEval = makeEval([b1, sk1], { boundingBox: null });
      const okThroughNullBbox = validateDraft(
        { ...base, extentKind: 'through', direction: 'normal', operation: 'cut', targetFeatureIds: [] },
        nullBboxEval,
      );
      expect(okThroughNullBbox.ok).toBe(true);
      if (okThroughNullBbox.ok) {
        expect(okThroughNullBbox.preview).toMatchObject({ kind: 'extrude', distance: 44 });
      }
    });

    it('validates revolve drafts across all axis types, angle bounds, and boolean targets', () => {
      const base: RevolveDraft = {
        kind: 'revolve',
        name: 'Shaft',
        sketchFeatureId: 'sk1',
        profileIds: [],
        axisChoice: 'line:cl1',
        angleDeg: '180',
        direction: 'positive',
        operation: 'new',
        targetFeatureIds: [],
      };

      expect(validateDraft({ ...base, sketchFeatureId: 'missing' }, evaluation).ok).toBe(false);
      expect(validateDraft({ ...base, sketchFeatureId: 'sk-empty' }, evaluation).ok).toBe(false);
      expect(validateDraft({ ...base, profileIds: ['bad'] }, evaluation).ok).toBe(false);
      expect(validateDraft({ ...base, angleDeg: '0' }, evaluation).ok).toBe(false);
      expect(validateDraft({ ...base, angleDeg: '361' }, evaluation)).toEqual({
        ok: false,
        error: 'Angle must be at most 360°',
      });

      // Axis error paths: inactive datumAxis, missing line, missing endpoint, zero-length line
      expect(validateDraft({ ...base, axisChoice: 'datumAxis:missing' }, evaluation)).toEqual({
        ok: false,
        error: 'Selected Datum Axis "missing" is inactive or unavailable',
      });
      expect(validateDraft({ ...base, axisChoice: 'line:missing' }, evaluation)).toEqual({
        ok: false,
        error: 'Selected revolve axis "missing" was not found in sketch',
      });
      expect(
        validateDraft({ ...base, sketchFeatureId: 'sk-bad', axisChoice: 'line:l-dangling' }, evaluation),
      ).toEqual({ ok: false, error: 'Revolve axis "l-dangling" has missing endpoints' });
      expect(
        validateDraft({ ...base, sketchFeatureId: 'sk-bad', axisChoice: 'line:l-zero' }, evaluation),
      ).toEqual({ ok: false, error: 'Revolve axis "l-zero" has zero length' });

      // Boolean revolve without solid errors
      expect(validateDraft({ ...base, operation: 'cut' }, makeEval([sk1]))).toEqual({
        ok: false,
        error: 'No target solid body available for boolean revolve operation',
      });

      // Valid sketchLine, axis:sketch-y, axis:sketch-x (produce preview), and datumAxis (null preview)
      const okLine = validateDraft(base, evaluation);
      expect(okLine.ok).toBe(true);
      if (okLine.ok && okLine.input.kind === 'revolve') {
        expect(okLine.input.params.axis).toEqual({ kind: 'sketchLine', entityId: 'cl1' });
        expect(okLine.input.params.angleRad).toBeCloseTo(Math.PI, 10);
        expect(okLine.preview).toMatchObject({ kind: 'revolve', axisOrigin2D: [0, 0], axisDir2D: [0, 20] });
      }

      const okDatum = validateDraft(
        { ...base, profileIds: ['prof-1'], axisChoice: 'datumAxis:da1', operation: 'join', targetFeatureIds: ['b1'] },
        evaluation,
      );
      expect(okDatum.ok).toBe(true);
      if (okDatum.ok && okDatum.input.kind === 'revolve') {
        expect(okDatum.input.params.axis).toEqual({ kind: 'datumAxis', datumFeatureId: 'da1' });
        expect(okDatum.input.params.profileIds).toEqual(['prof-1']);
        expect(okDatum.input.params.targetFeatureIds).toEqual(['b1']);
        expect(okDatum.preview).toBeNull();
      }

      expect(validateDraft({ ...base, axisChoice: 'axis:sketch-y' }, evaluation).ok).toBe(true);
      expect(validateDraft({ ...base, axisChoice: 'axis:sketch-x' }, evaluation).ok).toBe(true);
    });

    it('delegates dressing and construct drafts from validateDraft', () => {
      const filletRes = validateDraft(
        {
          kind: 'fillet',
          name: 'F1',
          targetFeatureId: 'b1',
          edges: [SAMPLE_EDGE],
          radiusMode: 'constant',
          radius: '2',
          radiusStart: '2',
          radiusEnd: '4',
        },
        evaluation,
      );
      expect(filletRes.ok).toBe(true);

      const dpRes = validateDraft(
        {
          kind: 'datumPlane',
          name: 'DP1',
          mode: 'offsetFromPlane',
          basePlaneChoice: 'origin:XY',
          baseFaceSourceFeatureId: '',
          baseFace: null,
          offset: '10',
          flipNormal: false,
          p1x: '0', p1y: '0', p1z: '0',
          p2x: '10', p2y: '0', p2z: '0',
          p3x: '0', p3y: '10', p3z: '0',
          planeAChoice: 'origin:XY', planeAFaceSourceFeatureId: '', planeAFace: null,
          planeBChoice: 'origin:XZ', planeBFaceSourceFeatureId: '', planeBFace: null,
          edgeSourceFeatureId: '', edge: null, normalizedParam: '0.5', pickingFaceSlot: 'none',
        },
        evaluation,
      );
      expect(dpRes.ok).toBe(true);
    });
  });

  describe('formatFeatureSummary — all 17 EvaluatedFeature kinds', () => {
    const solidMeta = {
      visible: true,
      suppressed: false,
      suppressedByDependency: false,
      rolledBack: false,
      volume: 1000,
      boundingBox: null,
      mesh: DUMMY_MESH,
      vertexCount: 3,
      triangleCount: 1,
    };

    it('formats primitives, sketches (active/suppressed/rolledBack), extrude, and revolve across units', () => {
      const box = makeBox('b1');
      expect(formatFeatureSummary(box, 'mm')).toBe('20 × 30 × 40 mm');
      expect(formatFeatureSummary(box, 'um')).toBe('20000.0 µm × 30000.0 µm × 40000.0 µm');

      const cyl: EvaluatedFeature = { ...solidMeta, id: 'c1', name: 'C', kind: 'cylinder', params: { radius: 10, height: 20, origin: [0, 0, 0] } };
      expect(formatFeatureSummary(cyl, 'mm')).toBe('R10 × H20 mm');
      expect(formatFeatureSummary(cyl, 'um')).toBe('R10000.0 µm × H20000.0 µm');

      const sph: EvaluatedFeature = { ...solidMeta, id: 's1', name: 'S', kind: 'sphere', params: { radius: 5, origin: [0, 0, 0] } };
      expect(formatFeatureSummary(sph, 'mm')).toBe('R5 mm');
      expect(formatFeatureSummary(sph, 'um')).toBe('R5000.0 µm');

      expect(formatFeatureSummary(makeSketch('sk1', { dof: 2 }))).toBe('XY (1 profiles, 2 DOF)');
      expect(
        formatFeatureSummary(
          makeSketch('sk2', {
            plane: { kind: 'datumPlane', datumFeatureId: 'dp1' },
            solveResult: null,
            rolledBack: true,
          }),
        ),
      ).toBe('Datum (rolled back)');
      expect(
        formatFeatureSummary(
          makeSketch('sk3', {
            plane: { kind: 'planarFace', sourceFeatureId: 'b1', face: SAMPLE_FACE },
            solveResult: null,
            suppressed: true,
          }),
        ),
      ).toBe('Face (suppressed)');

      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'e1',
          name: 'E1',
          kind: 'extrude',
          params: { sketchFeatureId: 'sk1', extent: { kind: 'through', direction: 'both' }, operation: 'cut' },
        }),
      ).toBe('cut · Through (both)');
      expect(
        formatFeatureSummary(
          {
            ...solidMeta,
            id: 'e2',
            name: 'E2',
            kind: 'extrude',
            params: { sketchFeatureId: 'sk1', extent: { kind: 'blind', distance: 10, direction: 'normal' }, operation: 'new' },
          },
          'mm',
        ),
      ).toBe('new · 10.000 mm (blind)');

      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'r1',
          name: 'R1',
          kind: 'revolve',
          params: {
            sketchFeatureId: 'sk1',
            axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
            angleRad: Math.PI / 2,
            direction: 'symmetric',
            operation: 'join',
          },
        }),
      ).toBe('join · 90° (symmetric)');
    });

    it('formats all dressing and M3.1b construct features', () => {
      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'f1',
          name: 'F1',
          kind: 'fillet',
          params: { targetFeatureId: 'b1', edges: [SAMPLE_EDGE], radius: 2 },
        }),
      ).toBe('R2.000 mm (1 edges)');
      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'f2',
          name: 'F2',
          kind: 'fillet',
          params: { targetFeatureId: 'b1', edges: [SAMPLE_EDGE, SAMPLE_EDGE], radius: { start: 1, end: 3 } },
        }),
      ).toBe('R1.000 mm→3.000 mm (2 edges)');

      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'ch1',
          name: 'CH1',
          kind: 'chamfer',
          params: { targetFeatureId: 'b1', edges: [SAMPLE_EDGE], mode: { kind: 'symmetric', distance: 1.5 } },
        }),
      ).toBe('1.500 mm × 45° (1 edges)');
      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'ch2',
          name: 'CH2',
          kind: 'chamfer',
          params: { targetFeatureId: 'b1', edges: [SAMPLE_EDGE], mode: { kind: 'twoDistance', distance1: 1, distance2: 2 } },
        }),
      ).toBe('1.000 mm × 2.000 mm (1 edges)');
      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'ch3',
          name: 'CH3',
          kind: 'chamfer',
          params: { targetFeatureId: 'b1', edges: [SAMPLE_EDGE], mode: { kind: 'distanceAngle', distance: 2, angleRad: Math.PI / 6 } },
        }),
      ).toBe('2.000 mm × 30° (1 edges)');

      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'sh1',
          name: 'SH1',
          kind: 'shell',
          params: { targetFeatureId: 'b1', facesToRemove: [SAMPLE_FACE], thickness: 2, direction: 'inward' },
        }),
      ).toBe('2.000 mm inward (1 open)');

      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'bo1',
          name: 'BO1',
          kind: 'boolean',
          params: { operation: 'subtract', baseFeatureId: 'b1', toolFeatureIds: ['b2'] },
        }),
      ).toBe('subtract (1 tool)');
      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'bo2',
          name: 'BO2',
          kind: 'boolean',
          params: { operation: 'union', baseFeatureId: 'b1', toolFeatureIds: ['b2', 'b3'] },
        }),
      ).toBe('union (2 tools)');

      expect(
        formatFeatureSummary({
          id: 'dp1',
          name: 'DP1',
          kind: 'datumPlane',
          params: { definition: { kind: 'offsetFromPlane', basePlane: { kind: 'origin', plane: 'XY' }, offset: 10 } },
          visible: true,
          suppressed: false,
          suppressedByDependency: false,
          rolledBack: false,
          frame: XY_FRAME,
          volume: 0,
          boundingBox: null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        }),
      ).toBe('offsetFromPlane');

      expect(
        formatFeatureSummary({
          id: 'da1',
          name: 'DA1',
          kind: 'datumAxis',
          params: { definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 10] } },
          visible: true,
          suppressed: false,
          suppressedByDependency: false,
          rolledBack: false,
          axis: { origin: [0, 0, 0], direction: [0, 0, 1] },
          volume: 0,
          boundingBox: null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        }),
      ).toBe('twoPoints');

      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'm1',
          name: 'M1',
          kind: 'mirror',
          params: { targetFeatureId: 'b1', plane: { kind: 'origin', plane: 'YZ' } },
        }),
      ).toBe('new mirror');

      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'lp1',
          name: 'LP1',
          kind: 'linearPattern',
          params: { targetFeatureId: 'b1', direction1: [1, 0, 0], spacing1: 10, count1: 3, count2: 2, mode: 'bodies' },
        }),
      ).toBe('6× (bodies)');

      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'cp1',
          name: 'CP1',
          kind: 'circularPattern',
          params: {
            targetFeatureId: 'b1',
            axis: { kind: 'explicit3D', origin: [0, 0, 0], direction: [0, 0, 1] },
            count: 6,
            spacing: { kind: 'equalFullCircle' },
            mode: 'bodies',
          },
        }),
      ).toBe('6× equalFullCircle (bodies)');

      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'lo1',
          name: 'LO1',
          kind: 'loft',
          params: { sections: [{ sketchFeatureId: 'sk1' }, { sketchFeatureId: 'sk2' }], ruled: true },
        }),
      ).toBe('2 sections (ruled)');
      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'lo2',
          name: 'LO2',
          kind: 'loft',
          params: { sections: [{ sketchFeatureId: 'sk1' }, { sketchFeatureId: 'sk2' }] },
        }),
      ).toBe('2 sections');

      expect(
        formatFeatureSummary({
          ...solidMeta,
          id: 'sw1',
          name: 'SW1',
          kind: 'sweep',
          params: {
            profileSketchFeatureId: 'sk1',
            spine: { kind: 'sketchEntities', sketchFeatureId: 'sk2' },
          },
        }),
      ).toBe('fixed · sketchEntities');
    });
  });

  describe('WorkbenchState lifecycle transitions', () => {
    it('supports clean immutable transitions across ribbon tabs, draft open/update/cancel, units, and undo/redo flags', () => {
      const initial: WorkbenchState = {
        appStatus: 'ready',
        busy: false,
        autosaveState: 'idle',
        documentAlert: null,
        activeTab: 'solid',
        displayUnit: 'mm',
        sketchMode: 'inactive',
        planePickHint: '',
        sketchSnapshot: null,
        evaluation: makeEval([makeBox('b1')], { canUndo: true, canRedo: false }),
        selectedFeatureId: 'b1',
        leftPanel: { kind: 'tree' },
        originPlanes: { front: false, top: true, right: false },
        displayMode: 'shaded-edges',
        exportSchema: 'AP214',
        exportScope: 'visible',
        stepStatus: { state: 'idle', message: '', bytes: null },
        webglStatus: { ok: true, errorCode: 0, contextLost: false },
      };

      // Open create draft -> update -> switch display unit -> cancel back to tree
      const opened: WorkbenchState = {
        ...initial,
        leftPanel: {
          kind: 'property-manager',
          mode: 'create',
          sessionKey: 'create-box-1',
          featureId: null,
          draft: computeDefaultDraft('box', initial.evaluation),
          error: null,
        },
      };
      expect(opened.leftPanel.kind).toBe('property-manager');
      expect(opened.evaluation?.canUndo).toBe(true);
      expect(opened.evaluation?.canRedo).toBe(false);

      const switchedToSketch: WorkbenchState = {
        ...opened,
        activeTab: 'sketch',
        displayUnit: 'um',
        sketchMode: 'picking-plane',
        leftPanel: { kind: 'tree' },
      };
      expect(switchedToSketch.activeTab).toBe('sketch');
      expect(switchedToSketch.displayUnit).toBe('um');
      expect(switchedToSketch.leftPanel.kind).toBe('tree');
    });
  });
});
