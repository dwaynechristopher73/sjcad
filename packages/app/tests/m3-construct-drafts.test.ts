import { describe, expect, it } from 'vitest';
import type {
  DocumentEvaluation,
  EvaluatedFeature,
  KindSequenceCounters,
  SketchEntity,
  SketchPlaneFrame,
  SketchProfileRegion,
  SketchSolveResult,
  TessellatedMesh,
  TopoEdgeSelector,
  TopoFaceSelector,
} from '@sjcad/kernel';
import {
  computeDefaultCircularPatternDraft,
  computeDefaultDatumAxisDraft,
  computeDefaultDatumPlaneDraft,
  computeDefaultLinearPatternDraft,
  computeDefaultLoftDraft,
  computeDefaultMirrorDraft,
  computeDefaultSweepDraft,
  createConstructDraftFromFeature,
  listActiveDatumAxes,
  listActiveDatumPlanes,
  listPlaneRefChoices,
  validateConstructDraft,
  type CircularPatternDraft,
  type DatumAxisDraft,
  type DatumPlaneDraft,
  type EvaluatedDatumAxisFeature,
  type EvaluatedDatumPlaneFeature,
  type LinearPatternDraft,
  type LoftDraft,
  type MirrorDraft,
  type SweepDraft,
} from '../src/ui/m3-construct-drafts.js';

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

const SAMPLE_EDGE: TopoEdgeSelector = {
  topoTag: 'edge(box-1:xMax,box-1:zMax)#0',
  edgeIndex: 1,
  midPointHint: [20, 10, 20],
  tangentHint: [0, 1, 0],
  lengthHint: 20,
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
      segments: [{ kind: 'circle', sourceEntityId: 'c1', center: [0, 0], radius: 10, ccw: true }],
      signedArea: Math.PI * 100,
      boundingBox2D: { min: [-10, -10], max: [10, 10] },
    },
    holeLoops: [],
    area: Math.PI * 100,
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

function makeBox(
  id: string,
  flags: { suppressed?: boolean; suppressedByDependency?: boolean; rolledBack?: boolean } = {},
): EvaluatedFeature {
  return {
    id,
    name: `Box ${id}`,
    kind: 'box',
    params: { width: 20, depth: 20, height: 20, origin: [0, 0, 0] },
    visible: true,
    suppressed: flags.suppressed ?? false,
    suppressedByDependency: flags.suppressedByDependency ?? false,
    rolledBack: flags.rolledBack ?? false,
    volume: 8000,
    boundingBox: { min: [0, 0, 0], max: [20, 20, 20] },
    mesh: DUMMY_MESH,
    vertexCount: 3,
    triangleCount: 1,
  };
}

function makeDatumPlane(
  id: string,
  opts: {
    name?: string;
    suppressed?: boolean;
    suppressedByDependency?: boolean;
    rolledBack?: boolean;
    frame?: SketchPlaneFrame | null;
  } = {},
): EvaluatedDatumPlaneFeature {
  return {
    id,
    name: opts.name ?? `Datum Plane ${id}`,
    kind: 'datumPlane',
    params: {
      definition: {
        kind: 'offsetFromPlane',
        basePlane: { kind: 'origin', plane: 'XY' },
        offset: 15,
      },
    },
    visible: true,
    suppressed: opts.suppressed ?? false,
    suppressedByDependency: opts.suppressedByDependency ?? false,
    rolledBack: opts.rolledBack ?? false,
    frame: opts.frame !== undefined ? opts.frame : XY_FRAME,
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
  };
}

function makeDatumAxis(
  id: string,
  opts: {
    name?: string;
    suppressed?: boolean;
    suppressedByDependency?: boolean;
    rolledBack?: boolean;
    axis?: { readonly origin: [number, number, number]; readonly direction: [number, number, number] } | null;
  } = {},
): EvaluatedDatumAxisFeature {
  return {
    id,
    name: opts.name ?? `Datum Axis ${id}`,
    kind: 'datumAxis',
    params: {
      definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 50] },
    },
    visible: true,
    suppressed: opts.suppressed ?? false,
    suppressedByDependency: opts.suppressedByDependency ?? false,
    rolledBack: opts.rolledBack ?? false,
    axis: opts.axis !== undefined ? opts.axis : { origin: [0, 0, 0], direction: [0, 0, 1] },
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
  };
}

function makeSketch(
  id: string,
  opts: {
    name?: string;
    profiles?: readonly SketchProfileRegion[];
    entities?: readonly SketchEntity[];
    suppressed?: boolean;
    suppressedByDependency?: boolean;
    rolledBack?: boolean;
    frame?: SketchPlaneFrame | null;
    solveResult?: SketchSolveResult | null;
  } = {},
): EvaluatedFeature {
  const entities = opts.entities ?? [
    { kind: 'point', id: 'p1', x: 0, y: 0, construction: false, fixed: true },
    { kind: 'point', id: 'p2', x: 20, y: 0, construction: false, fixed: false },
    { kind: 'line', id: 'l1', startPointId: 'p1', endPointId: 'p2', construction: false },
  ];
  return {
    id,
    name: opts.name ?? `Sketch ${id}`,
    kind: 'sketch',
    params: { plane: { kind: 'origin', plane: 'XY' }, entities, constraints: [] },
    visible: true,
    suppressed: opts.suppressed ?? false,
    suppressedByDependency: opts.suppressedByDependency ?? false,
    rolledBack: opts.rolledBack ?? false,
    frame: opts.frame !== undefined ? opts.frame : XY_FRAME,
    solveResult: opts.solveResult !== undefined ? opts.solveResult : makeSolveResult(entities),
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
  counters: Partial<KindSequenceCounters> = {},
): DocumentEvaluation {
  return {
    state: {
      schemaVersion: 4,
      name: 'Construct Test Doc',
      precisionProfile: 'machining',
      features: [],
      rollbackFeatureId: null,
      nextFeatureSequence: features.length + 1,
      nextKindSequence: defaultCounters(counters),
    },
    features,
    featureCount: features.length,
    visibleFeatureCount: features.length,
    totalVisibleVolume: 8000,
    boundingBox: { min: [0, 0, 0], max: [20, 20, 20] },
    totalVertexCount: 3,
    totalTriangleCount: 1,
    canUndo: false,
    canRedo: false,
    lastAddedFeatureId: null,
  };
}

describe('m3-construct-drafts', () => {
  describe('active datum & plane reference listing', () => {
    it('filters out suppressed, dependency-suppressed, rolledBack, and null-geometry datums and honors beforeFeatureId', () => {
      expect(listActiveDatumPlanes(null)).toEqual([]);
      expect(listActiveDatumAxes(null)).toEqual([]);

      const evaluation = makeEval([
        makeDatumPlane('dp-ok'),
        makeDatumPlane('dp-sup', { suppressed: true }),
        makeDatumPlane('dp-dep', { suppressedByDependency: true }),
        makeDatumPlane('dp-rb', { rolledBack: true }),
        makeDatumPlane('dp-null', { frame: null }),
        makeDatumAxis('da-ok'),
        makeDatumAxis('da-sup', { suppressed: true }),
        makeDatumAxis('da-dep', { suppressedByDependency: true }),
        makeDatumAxis('da-rb', { rolledBack: true }),
        makeDatumAxis('da-null', { axis: null }),
        makeBox('cutoff'),
        makeDatumPlane('dp-after'),
        makeDatumAxis('da-after'),
      ]);

      expect(listActiveDatumPlanes(evaluation).map((p) => p.id)).toEqual(['dp-ok', 'dp-after']);
      expect(listActiveDatumPlanes(evaluation, 'cutoff').map((p) => p.id)).toEqual(['dp-ok']);

      expect(listActiveDatumAxes(evaluation).map((a) => a.id)).toEqual(['da-ok', 'da-after']);
      expect(listActiveDatumAxes(evaluation, 'cutoff').map((a) => a.id)).toEqual(['da-ok']);

      expect(listPlaneRefChoices(evaluation, 'cutoff')).toEqual([
        { value: 'origin:XY', label: 'Top Plane (XY)' },
        { value: 'origin:XZ', label: 'Front Plane (XZ)' },
        { value: 'origin:YZ', label: 'Right Plane (YZ)' },
        { value: 'datumPlane:dp-ok', label: 'Datum (Datum Plane dp-ok)' },
        { value: 'planarFace', label: 'Planar Face (3D Pick)' },
      ]);
    });
  });

  describe('default draft builders for all 7 M3.1b construct kinds', () => {
    it('builds defaults with unit conversion, active datum preference, and sketch profile selection', () => {
      const box1 = makeBox('box-1');
      const dp1 = makeDatumPlane('dp-1');
      const da1 = makeDatumAxis('da-1');
      const skProf1 = makeSketch('sk-1', { profiles: [makeProfile('p1')] });
      const skProf2 = makeSketch('sk-2', { profiles: [makeProfile('p2')] });
      const skProf3 = makeSketch('sk-3', { profiles: [makeProfile('p3')] });
      const skOpen = makeSketch('sk-open', { profiles: [] });

      const evaluation = makeEval(
        [box1, dp1, da1, skProf1, skProf2, skProf3, skOpen],
        {
          datumPlane: 2,
          datumAxis: 3,
          mirror: 4,
          linearPattern: 5,
          circularPattern: 6,
          loft: 7,
          sweep: 8,
        },
      );

      const dpDraft = computeDefaultDatumPlaneDraft(evaluation, 'dp-1', 'um');
      expect(dpDraft.name).toBe('Datum Plane 2');
      expect(dpDraft.basePlaneChoice).toBe('datumPlane:dp-1');
      expect(dpDraft.planeBChoice).toBe('datumPlane:dp-1');
      expect(dpDraft.offset).toBe('25000');
      expect(dpDraft.p2x).toBe('20000');

      const dpDefaultNull = computeDefaultDatumPlaneDraft(null, null, 'in');
      expect(dpDefaultNull.basePlaneChoice).toBe('origin:XY');
      expect(dpDefaultNull.planeBChoice).toBe('origin:XZ');
      expect(Number(dpDefaultNull.offset)).toBeCloseTo(25 / 25.4, 3);

      const daDraft = computeDefaultDatumAxisDraft(evaluation, 'box-1', 'um');
      expect(daDraft.name).toBe('Datum Axis 3');
      expect(daDraft.endZ).toBe('50000');
      expect(daDraft.faceSourceFeatureId).toBe('box-1');

      const mirDraft = computeDefaultMirrorDraft(evaluation, 'box-1');
      expect(mirDraft).toMatchObject({
        kind: 'mirror',
        name: 'Mirror 4',
        targetFeatureId: 'box-1',
        planeChoice: 'origin:YZ',
        keepOriginal: true,
        operation: 'new',
      });

      const lpDraft = computeDefaultLinearPatternDraft(evaluation, 'box-1', 'in');
      expect(lpDraft.name).toBe('Linear Pattern 5');
      expect(lpDraft.dir1Preset).toBe('X');
      expect(Number(lpDraft.spacing1)).toBeCloseTo(30 / 25.4, 3);
      expect(lpDraft.count1).toBe('3');
      expect(lpDraft.enableDir2).toBe(false);

      const cpWithAxis = computeDefaultCircularPatternDraft(evaluation, 'box-1', 'mm');
      expect(cpWithAxis.name).toBe('Circular Pattern 6');
      expect(cpWithAxis.axisChoice).toBe('datumAxis:da-1');
      expect(cpWithAxis.count).toBe('4');

      const cpNoAxis = computeDefaultCircularPatternDraft(makeEval([box1]), null, 'mm');
      expect(cpNoAxis.axisChoice).toBe('explicit:Z');

      // Loft takes the last 2 sketches with closed profiles; 1 profile -> 1 section; 0 -> []
      const loftMulti = computeDefaultLoftDraft(evaluation, 'box-1');
      expect(loftMulti.name).toBe('Loft 7');
      expect(loftMulti.sections).toEqual([
        { sketchFeatureId: 'sk-2', profileId: '' },
        { sketchFeatureId: 'sk-3', profileId: '' },
      ]);
      expect(computeDefaultLoftDraft(makeEval([skProf1]), null).sections).toEqual([
        { sketchFeatureId: 'sk-1', profileId: '' },
      ]);
      expect(computeDefaultLoftDraft(null, null).sections).toEqual([]);

      // Sweep prefers selected profile sketch and prefers open-path sketch as spine
      const sweepDraft = computeDefaultSweepDraft(evaluation, 'sk-2');
      expect(sweepDraft.name).toBe('Sweep 8');
      expect(sweepDraft.profileSketchFeatureId).toBe('sk-2');
      expect(sweepDraft.spineSketchFeatureId).toBe('sk-open');
      expect(sweepDraft.spineKind).toBe('sketchEntities');

      // Sweep falls back to another closed sketch as spine when no open sketch exists
      const sweepNoOpen = computeDefaultSweepDraft(makeEval([skProf1, skProf2]), null);
      expect(sweepNoOpen.profileSketchFeatureId).toBe('sk-1');
      expect(sweepNoOpen.spineSketchFeatureId).toBe('sk-2');
    });
  });

  describe('createConstructDraftFromFeature', () => {
    it('converts all 4 datumPlane modes and all 3 datumAxis modes with display unit conversion', () => {
      const baseDp = {
        id: 'dp-1',
        name: 'DP',
        kind: 'datumPlane' as const,
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        frame: XY_FRAME,
        volume: 0 as const,
        boundingBox: null,
        mesh: null,
        vertexCount: 0 as const,
        triangleCount: 0 as const,
      };

      expect(
        createConstructDraftFromFeature(
          {
            ...baseDp,
            params: {
              definition: {
                kind: 'offsetFromPlane',
                basePlane: { kind: 'datumPlane', datumFeatureId: 'dp-0' },
                offset: 12.5,
                flipNormal: true,
              },
            },
          },
          'um',
        ),
      ).toMatchObject({
        kind: 'datumPlane',
        mode: 'offsetFromPlane',
        basePlaneChoice: 'datumPlane:dp-0',
        offset: '12500',
        flipNormal: true,
      });

      expect(
        createConstructDraftFromFeature(
          {
            ...baseDp,
            params: {
              definition: {
                kind: 'throughThreePoints',
                p1: [0, 0, 0],
                p2: [25.4, 0, 0],
                p3: [0, 50.8, 0],
              },
            },
          },
          'in',
        ),
      ).toMatchObject({
        mode: 'throughThreePoints',
        p2x: '1',
        p3y: '2',
      });

      expect(
        createConstructDraftFromFeature(
          {
            ...baseDp,
            params: {
              definition: {
                kind: 'midPlane',
                planeA: { kind: 'origin', plane: 'XY' },
                planeB: { kind: 'planarFace', sourceFeatureId: 'b1', face: SAMPLE_FACE },
              },
            },
          },
          'mm',
        ),
      ).toMatchObject({
        mode: 'midPlane',
        planeAChoice: 'origin:XY',
        planeBChoice: 'planarFace',
        planeBFaceSourceFeatureId: 'b1',
        planeBFace: SAMPLE_FACE,
      });

      expect(
        createConstructDraftFromFeature(
          {
            ...baseDp,
            params: {
              definition: {
                kind: 'normalToEdgeAtParam',
                sourceFeatureId: 'b1',
                edge: SAMPLE_EDGE,
                normalizedParam: 0.25,
              },
            },
          },
          'mm',
        ),
      ).toMatchObject({
        mode: 'normalToEdgeAtParam',
        edgeSourceFeatureId: 'b1',
        edge: SAMPLE_EDGE,
        normalizedParam: '0.25',
      });

      const baseDa = {
        id: 'da-1',
        name: 'DA',
        kind: 'datumAxis' as const,
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        axis: { origin: [0, 0, 0] as [number, number, number], direction: [0, 0, 1] as [number, number, number] },
        volume: 0 as const,
        boundingBox: null,
        mesh: null,
        vertexCount: 0 as const,
        triangleCount: 0 as const,
      };

      expect(
        createConstructDraftFromFeature(
          {
            ...baseDa,
            params: { definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 25.4] } },
          },
          'in',
        ),
      ).toMatchObject({ mode: 'twoPoints', endZ: '1' });

      expect(
        createConstructDraftFromFeature(
          {
            ...baseDa,
            params: { definition: { kind: 'cylinderFaceAxis', sourceFeatureId: 'cyl-1', face: SAMPLE_FACE } },
          },
          'mm',
        ),
      ).toMatchObject({ mode: 'cylinderFaceAxis', faceSourceFeatureId: 'cyl-1', face: SAMPLE_FACE });

      expect(
        createConstructDraftFromFeature(
          {
            ...baseDa,
            params: {
              definition: {
                kind: 'planeIntersection',
                planeA: { kind: 'origin', plane: 'XY' },
                planeB: { kind: 'origin', plane: 'YZ' },
              },
            },
          },
          'mm',
        ),
      ).toMatchObject({ mode: 'planeIntersection', planeAChoice: 'origin:XY', planeBChoice: 'origin:YZ' });
    });

    it('converts mirror, linearPattern, circularPattern, loft, and sweep features and returns null for others', () => {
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

      expect(
        createConstructDraftFromFeature({
          ...solidMeta,
          id: 'm1',
          name: 'Mirror 1',
          kind: 'mirror',
          params: {
            targetFeatureId: 'b1',
            plane: { kind: 'origin', plane: 'XZ' },
            keepOriginal: false,
            operation: 'join',
          },
        }),
      ).toMatchObject({
        kind: 'mirror',
        planeChoice: 'origin:XZ',
        planeFaceSourceFeatureId: 'b1',
        keepOriginal: false,
        operation: 'join',
      });

      expect(
        createConstructDraftFromFeature(
          {
            ...solidMeta,
            id: 'lp1',
            name: 'LP 2D',
            kind: 'linearPattern',
            params: {
              targetFeatureId: 'b1',
              direction1: [0, 5, 0],
              spacing1: 10,
              count1: 3,
              direction2: [1, 1, 0],
              spacing2: 20,
              count2: 2,
              mode: 'bodies',
              includeSeed: false,
            },
          },
          'um',
        ),
      ).toMatchObject({
        dir1Preset: 'Y',
        spacing1: '10000',
        enableDir2: true,
        dir2Preset: 'custom',
        spacing2: '20000',
        includeSeed: false,
      });

      // Zero-length vector falls back to custom preset
      expect(
        createConstructDraftFromFeature({
          ...solidMeta,
          id: 'lp0',
          name: 'LP Zero',
          kind: 'linearPattern',
          params: {
            targetFeatureId: 'b1',
            direction1: [0, 0, 0],
            spacing1: 10,
            count1: 2,
            mode: 'bodies',
          },
        }),
      ).toMatchObject({ dir1Preset: 'custom', enableDir2: false });

      // Circular pattern: datumAxis, explicit preset, explicit custom, totalSpan & stepAngle
      expect(
        createConstructDraftFromFeature({
          ...solidMeta,
          id: 'cp1',
          name: 'CP Datum',
          kind: 'circularPattern',
          params: {
            targetFeatureId: 'b1',
            axis: { kind: 'datumAxis', datumFeatureId: 'da-1' },
            count: 6,
            spacing: { kind: 'totalSpan', totalAngleRad: Math.PI },
            mode: 'bodies',
          },
        }),
      ).toMatchObject({ axisChoice: 'datumAxis:da-1', spacingKind: 'totalSpan', angleDeg: '180' });

      expect(
        createConstructDraftFromFeature({
          ...solidMeta,
          id: 'cp2',
          name: 'CP Explicit X',
          kind: 'circularPattern',
          params: {
            targetFeatureId: 'b1',
            axis: { kind: 'explicit3D', origin: [0, 0, 0], direction: [1, 0, 0] },
            count: 4,
            spacing: { kind: 'stepAngle', stepAngleRad: Math.PI / 4 },
            mode: 'bodies',
          },
        }),
      ).toMatchObject({ axisChoice: 'explicit:X', spacingKind: 'stepAngle', angleDeg: '45' });

      expect(
        createConstructDraftFromFeature(
          {
            ...solidMeta,
            id: 'cp3',
            name: 'CP Custom Origin',
            kind: 'circularPattern',
            params: {
              targetFeatureId: 'b1',
              axis: { kind: 'explicit3D', origin: [10, 0, 0], direction: [0, 0, 1] },
              count: 4,
              spacing: { kind: 'equalFullCircle' },
              mode: 'bodies',
            },
          },
          'um',
        ),
      ).toMatchObject({ axisChoice: 'explicit:custom', originX: '10000' });

      expect(
        createConstructDraftFromFeature({
          ...solidMeta,
          id: 'l1',
          name: 'Loft 1',
          kind: 'loft',
          params: {
            sections: [{ sketchFeatureId: 'sk-1', profileId: 'p1' }, { sketchFeatureId: 'sk-2' }],
            ruled: true,
            isSolid: false,
            operation: 'join',
            targetFeatureIds: ['b1'],
          },
        }),
      ).toEqual({
        kind: 'loft',
        name: 'Loft 1',
        sections: [
          { sketchFeatureId: 'sk-1', profileId: 'p1' },
          { sketchFeatureId: 'sk-2', profileId: '' },
        ],
        ruled: true,
        isSolid: false,
        operation: 'join',
        targetFeatureIds: ['b1'],
      });

      expect(
        createConstructDraftFromFeature({
          ...solidMeta,
          id: 'sw1',
          name: 'Sweep 1',
          kind: 'sweep',
          params: {
            profileSketchFeatureId: 'sk-1',
            profileId: 'p1',
            spine: { kind: 'solidEdges', sourceFeatureId: 'b1', edges: [SAMPLE_EDGE] },
            mode: 'fixedUp',
            up: [0, 1, 0],
            transitionMode: 'roundCorner',
            law: { kind: 'linear', endFactor: 0.25 },
            operation: 'cut',
            targetFeatureIds: ['b1'],
          },
        }),
      ).toMatchObject({
        kind: 'sweep',
        spineKind: 'solidEdges',
        spineSourceFeatureId: 'b1',
        spineEdges: [SAMPLE_EDGE],
        mode: 'fixedUp',
        upY: '1',
        lawKind: 'linear',
        lawEndFactor: '0.25',
        operation: 'cut',
      });

      expect(createConstructDraftFromFeature(makeBox('b1'))).toBeNull();
    });
  });

  describe('validateConstructDraft — all 7 M3.1b feature kinds', () => {
    const b1 = makeBox('b1');
    const bSup = makeBox('bSup', { suppressed: true });
    const bDep = makeBox('bDep', { suppressedByDependency: true });
    const bRb = makeBox('bRb', { rolledBack: true });
    const dp1 = makeDatumPlane('dp-1');
    const dpSup = makeDatumPlane('dp-sup', { suppressed: true });
    const da1 = makeDatumAxis('da-1');
    const daRb = makeDatumAxis('da-rb', { rolledBack: true });
    const sk1 = makeSketch('sk-1', { profiles: [makeProfile('p1')] });
    const sk2 = makeSketch('sk-2', { profiles: [makeProfile('p2')] });
    const skEmpty = makeSketch('sk-empty', {
      profiles: [],
      entities: [{ kind: 'point', id: 'pt1', x: 0, y: 0, construction: false, fixed: true }],
    });
    const skConstructionOnly = makeSketch('sk-const', {
      profiles: [],
      entities: [
        { kind: 'point', id: 'p1', x: 0, y: 0, construction: true, fixed: true },
        { kind: 'point', id: 'p2', x: 10, y: 0, construction: true, fixed: false },
        { kind: 'line', id: 'cl1', startPointId: 'p1', endPointId: 'p2', construction: true },
      ],
    });
    const skSpine = makeSketch('sk-spine', { profiles: [] });
    const skSup = makeSketch('sk-sup', { suppressed: true });

    const evaluation = makeEval([
      b1, bSup, bDep, bRb,
      dp1, dpSup,
      da1, daRb,
      sk1, sk2, skEmpty, skConstructionOnly, skSpine, skSup,
    ]);

    it('validates datumPlane across all 4 modes including unit conversion and error paths', () => {
      const base: DatumPlaneDraft = computeDefaultDatumPlaneDraft(evaluation, null, 'mm');

      // offsetFromPlane: inactive datum, missing planarFace solid, null planarFace, invalid offset, valid in inches
      expect(
        validateConstructDraft({ ...base, basePlaneChoice: 'datumPlane:dp-sup' }, evaluation),
      ).toEqual({ ok: false, error: 'Base Plane: selected Datum Plane is inactive or unavailable' });
      expect(
        validateConstructDraft(
          { ...base, basePlaneChoice: 'planarFace', baseFaceSourceFeatureId: 'bRb', baseFace: SAMPLE_FACE },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Base Plane: select an active target solid for planar face picking' });
      expect(
        validateConstructDraft(
          { ...base, basePlaneChoice: 'planarFace', baseFaceSourceFeatureId: 'b1', baseFace: null },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Base Plane: pick a planar face on the solid in the 3D viewport' });
      expect(validateConstructDraft({ ...base, offset: '' }, evaluation)).toEqual({
        ok: false,
        error: 'Offset is required',
      });
      expect(validateConstructDraft({ ...base, offset: 'NaN' }, evaluation)).toEqual({
        ok: false,
        error: 'Offset must be a finite number',
      });

      const okOffset = validateConstructDraft(
        {
          ...base,
          basePlaneChoice: 'planarFace',
          baseFaceSourceFeatureId: 'b1',
          baseFace: SAMPLE_FACE,
          offset: '-1',
          flipNormal: true,
        },
        evaluation,
        'in',
      );
      expect(okOffset.ok).toBe(true);
      if (okOffset.ok && okOffset.input.kind === 'datumPlane') {
        expect(okOffset.input.params.definition).toEqual({
          kind: 'offsetFromPlane',
          basePlane: { kind: 'planarFace', sourceFeatureId: 'b1', face: SAMPLE_FACE },
          offset: -25.4,
          flipNormal: true,
        });
      }

      // throughThreePoints: coincident, collinear, valid with µm conversion
      expect(
        validateConstructDraft(
          { ...base, mode: 'throughThreePoints', p1x: '0', p1y: '0', p1z: '0', p2x: '0', p2y: '0', p2z: '0' },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Three-point datum plane requires three distinct points' });

      expect(
        validateConstructDraft(
          {
            ...base,
            mode: 'throughThreePoints',
            p1x: '0', p1y: '0', p1z: '0',
            p2x: '10', p2y: '0', p2z: '0',
            p3x: '25', p3y: '0', p3z: '0',
          },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Three points must not be collinear' });

      const ok3Pt = validateConstructDraft(
        {
          ...base,
          mode: 'throughThreePoints',
          p1x: '0', p1y: '0', p1z: '0',
          p2x: '1000', p2y: '0', p2z: '0',
          p3x: '0', p3y: '2000', p3z: '0',
        },
        evaluation,
        'um',
      );
      expect(ok3Pt.ok).toBe(true);
      if (ok3Pt.ok && ok3Pt.input.kind === 'datumPlane') {
        expect(ok3Pt.input.params.definition).toEqual({
          kind: 'throughThreePoints',
          p1: [0, 0, 0],
          p2: [1, 0, 0],
          p3: [0, 2, 0],
        });
      }

      // midPlane
      expect(
        validateConstructDraft({ ...base, mode: 'midPlane', planeAChoice: 'datumPlane:dp-sup' }, evaluation),
      ).toEqual({ ok: false, error: 'Plane A: selected Datum Plane is inactive or unavailable' });
      expect(
        validateConstructDraft({ ...base, mode: 'midPlane', planeBChoice: 'datumPlane:dp-sup' }, evaluation),
      ).toEqual({ ok: false, error: 'Plane B: selected Datum Plane is inactive or unavailable' });
      const okMid = validateConstructDraft(
        { ...base, mode: 'midPlane', planeAChoice: 'origin:XY', planeBChoice: 'datumPlane:dp-1' },
        evaluation,
      );
      expect(okMid.ok).toBe(true);

      // normalToEdgeAtParam
      expect(
        validateConstructDraft({ ...base, mode: 'normalToEdgeAtParam', edgeSourceFeatureId: 'bDep' }, evaluation),
      ).toEqual({ ok: false, error: 'Select an active target solid for edge picking' });
      expect(
        validateConstructDraft(
          { ...base, mode: 'normalToEdgeAtParam', edgeSourceFeatureId: 'b1', edge: null },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Pick an edge on the target solid in the 3D viewport' });
      expect(
        validateConstructDraft(
          {
            ...base,
            mode: 'normalToEdgeAtParam',
            edgeSourceFeatureId: 'b1',
            edge: SAMPLE_EDGE,
            normalizedParam: '1.2',
          },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Normalized parameter must lie in [0, 1]' });
      const okEdge = validateConstructDraft(
        {
          ...base,
          mode: 'normalToEdgeAtParam',
          edgeSourceFeatureId: 'b1',
          edge: SAMPLE_EDGE,
          normalizedParam: '0.5',
        },
        evaluation,
      );
      expect(okEdge.ok).toBe(true);
    });

    it('validates datumAxis across twoPoints, cylinderFaceAxis, and planeIntersection', () => {
      const base: DatumAxisDraft = computeDefaultDatumAxisDraft(evaluation, 'b1', 'mm');

      expect(
        validateConstructDraft(
          { ...base, mode: 'twoPoints', startX: '5', startY: '5', startZ: '5', endX: '5', endY: '5', endZ: '5' },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Start and end points must be distinct' });

      const ok2Pt = validateConstructDraft(
        { ...base, mode: 'twoPoints', startZ: '0', endZ: '2' },
        evaluation,
        'in',
      );
      expect(ok2Pt.ok).toBe(true);
      if (ok2Pt.ok && ok2Pt.input.kind === 'datumAxis') {
        expect(ok2Pt.input.params.definition).toEqual({
          kind: 'twoPoints',
          start: [0, 0, 0],
          end: [0, 0, 50.8],
        });
      }

      expect(
        validateConstructDraft({ ...base, mode: 'cylinderFaceAxis', faceSourceFeatureId: 'bSup' }, evaluation),
      ).toEqual({ ok: false, error: 'Select an active target solid for face picking' });
      expect(
        validateConstructDraft({ ...base, mode: 'cylinderFaceAxis', faceSourceFeatureId: 'b1', face: null }, evaluation),
      ).toEqual({ ok: false, error: 'Pick a cylindrical or conical face in the 3D viewport' });
      expect(
        validateConstructDraft(
          { ...base, mode: 'cylinderFaceAxis', faceSourceFeatureId: 'b1', face: SAMPLE_FACE },
          evaluation,
        ).ok,
      ).toBe(true);

      expect(
        validateConstructDraft({ ...base, mode: 'planeIntersection', planeAChoice: 'datumPlane:dp-sup' }, evaluation).ok,
      ).toBe(false);
      expect(
        validateConstructDraft({ ...base, mode: 'planeIntersection', planeBChoice: 'datumPlane:dp-sup' }, evaluation).ok,
      ).toBe(false);
      expect(
        validateConstructDraft(
          { ...base, mode: 'planeIntersection', planeAChoice: 'origin:XY', planeBChoice: 'origin:XZ' },
          evaluation,
        ).ok,
      ).toBe(true);
    });

    it('validates mirror drafts with active solid & plane checks', () => {
      const base: MirrorDraft = computeDefaultMirrorDraft(evaluation, 'b1');

      expect(validateConstructDraft({ ...base, targetFeatureId: 'bRb' }, evaluation)).toEqual({
        ok: false,
        error: 'Select an active target solid body to mirror',
      });
      expect(validateConstructDraft({ ...base, planeChoice: 'datumPlane:dp-sup' }, evaluation)).toEqual({
        ok: false,
        error: 'Mirror Plane: selected Datum Plane is inactive or unavailable',
      });

      const ok = validateConstructDraft(
        { ...base, planeChoice: 'datumPlane:dp-1', keepOriginal: false, operation: 'join' },
        evaluation,
      );
      expect(ok.ok).toBe(true);
      if (ok.ok && ok.input.kind === 'mirror') {
        expect(ok.input.params).toEqual({
          targetFeatureId: 'b1',
          plane: { kind: 'datumPlane', datumFeatureId: 'dp-1' },
          keepOriginal: false,
          operation: 'join',
        });
      }
    });

    it('validates linearPattern 1D/2D bounds, presets, custom zero-vector guard, and unit conversion', () => {
      const base: LinearPatternDraft = computeDefaultLinearPatternDraft(evaluation, 'b1', 'mm');

      expect(validateConstructDraft({ ...base, targetFeatureId: 'bSup' }, evaluation)).toEqual({
        ok: false,
        error: 'Select an active target solid body to pattern',
      });
      expect(validateConstructDraft(base, null)).toEqual({
        ok: false,
        error: 'Select an active target solid body to pattern',
      });
      expect(
        validateConstructDraft({ ...base, dir1Preset: 'custom', dir1X: '0', dir1Y: '0', dir1Z: '0' }, evaluation),
      ).toEqual({ ok: false, error: 'Direction 1 vector must have non-zero length' });
      expect(validateConstructDraft({ ...base, spacing1: '' }, evaluation)).toEqual({
        ok: false,
        error: 'Spacing 1 is required',
      });
      expect(validateConstructDraft({ ...base, spacing1: '-5' }, evaluation)).toEqual({
        ok: false,
        error: 'Spacing 1 must be a positive number',
      });
      expect(validateConstructDraft({ ...base, count1: '' }, evaluation)).toEqual({
        ok: false,
        error: 'Count 1 is required',
      });
      expect(validateConstructDraft({ ...base, count1: '2.5' }, evaluation)).toEqual({
        ok: false,
        error: 'Count 1 must be an integer between 1 and 200',
      });
      expect(validateConstructDraft({ ...base, count1: '1', enableDir2: false }, evaluation)).toEqual({
        ok: false,
        error: 'Total instance count (Count 1 × Count 2 = 1) must be in [2, 200]',
      });
      expect(
        validateConstructDraft({ ...base, count1: '15', enableDir2: true, count2: '15' }, evaluation),
      ).toEqual({
        ok: false,
        error: 'Total instance count (Count 1 × Count 2 = 225) must be in [2, 200]',
      });
      expect(
        validateConstructDraft({ ...base, enableDir2: true, spacing2: '0' }, evaluation),
      ).toEqual({ ok: false, error: 'Spacing 2 must be a positive number' });

      const ok2D = validateConstructDraft(
        {
          ...base,
          dir1Preset: 'Z',
          spacing1: '1000',
          count1: '2',
          enableDir2: true,
          dir2Preset: 'custom',
          dir2X: '1',
          dir2Y: '1',
          dir2Z: '0',
          spacing2: '2000',
          count2: '3',
          includeSeed: false,
        },
        evaluation,
        'um',
      );
      expect(ok2D.ok).toBe(true);
      if (ok2D.ok && ok2D.input.kind === 'linearPattern') {
        expect(ok2D.input.params).toEqual({
          targetFeatureId: 'b1',
          direction1: [0, 0, 1],
          spacing1: 1,
          count1: 2,
          direction2: [1, 1, 0],
          spacing2: 2,
          count2: 3,
          mode: 'bodies',
          includeSeed: false,
        });
      }
    });

    it('validates circularPattern axis modes, count bounds, angle spacing modes, and custom origin units', () => {
      const base: CircularPatternDraft = computeDefaultCircularPatternDraft(evaluation, 'b1', 'mm');

      expect(validateConstructDraft({ ...base, targetFeatureId: '' }, evaluation)).toEqual({
        ok: false,
        error: 'Select an active target solid body to pattern',
      });
      expect(validateConstructDraft({ ...base, count: '1' }, evaluation)).toEqual({
        ok: false,
        error: 'Count must be an integer between 2 and 200',
      });
      expect(validateConstructDraft({ ...base, axisChoice: 'datumAxis:da-rb' }, evaluation)).toEqual({
        ok: false,
        error: 'Selected Datum Axis is inactive or unavailable',
      });
      expect(
        validateConstructDraft(
          { ...base, axisChoice: 'explicit:custom', dirX: '0', dirY: '0', dirZ: '0' },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Axis Direction vector must have non-zero length' });
      expect(
        validateConstructDraft({ ...base, spacingKind: 'stepAngle', angleDeg: '0' }, evaluation),
      ).toEqual({ ok: false, error: 'Angle must be non-zero' });

      const okCustom = validateConstructDraft(
        {
          ...base,
          axisChoice: 'explicit:custom',
          originX: '1',
          originY: '0',
          originZ: '0',
          dirX: '0',
          dirY: '1',
          dirZ: '0',
          spacingKind: 'totalSpan',
          angleDeg: '180',
        },
        evaluation,
        'in',
      );
      expect(okCustom.ok).toBe(true);
      if (okCustom.ok && okCustom.input.kind === 'circularPattern') {
        expect(okCustom.input.params.axis).toEqual({
          kind: 'explicit3D',
          origin: [25.4, 0, 0],
          direction: [0, 1, 0],
        });
        expect(okCustom.input.params.spacing).toEqual({
          kind: 'totalSpan',
          totalAngleRad: Math.PI,
        });
      }

      // Exercise explicit:X, explicit:Y, explicit:Z, datumAxis, and stepAngle
      expect(validateConstructDraft({ ...base, axisChoice: 'explicit:X' }, evaluation).ok).toBe(true);
      expect(validateConstructDraft({ ...base, axisChoice: 'explicit:Y' }, evaluation).ok).toBe(true);
      expect(validateConstructDraft({ ...base, axisChoice: 'explicit:Z' }, evaluation).ok).toBe(true);
      const okStep = validateConstructDraft(
        { ...base, axisChoice: 'datumAxis:da-1', spacingKind: 'stepAngle', angleDeg: '-45' },
        evaluation,
      );
      expect(okStep.ok).toBe(true);
      if (okStep.ok && okStep.input.kind === 'circularPattern') {
        expect(okStep.input.params.spacing).toEqual({
          kind: 'stepAngle',
          stepAngleRad: -Math.PI / 4,
        });
      }
    });

    it('validates loft section count, active sketches, profile IDs, and boolean targets', () => {
      const base: LoftDraft = {
        kind: 'loft',
        name: 'Loft 1',
        sections: [
          { sketchFeatureId: 'sk-1', profileId: 'p1' },
          { sketchFeatureId: 'sk-2', profileId: '' },
        ],
        ruled: true,
        isSolid: true,
        operation: 'new',
        targetFeatureIds: [],
      };

      expect(validateConstructDraft({ ...base, sections: [base.sections[0]!] }, evaluation)).toEqual({
        ok: false,
        error: 'Loft requires at least 2 sketch profile sections',
      });
      expect(
        validateConstructDraft(
          { ...base, sections: [{ sketchFeatureId: 'sk-sup', profileId: '' }, base.sections[1]!] },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Section 1: select an active sketch' });
      expect(
        validateConstructDraft(
          { ...base, sections: [base.sections[0]!, { sketchFeatureId: 'sk-empty', profileId: '' }] },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Section 2 ("Sketch sk-empty") has no closed profiles' });
      expect(
        validateConstructDraft(
          { ...base, sections: [{ sketchFeatureId: 'sk-1', profileId: 'missing-prof' }, base.sections[1]!] },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'Section 1: selected profile was not found in "Sketch sk-1"' });
      expect(
        validateConstructDraft({ ...base, operation: 'cut', targetFeatureIds: ['bSup'] }, evaluation),
      ).toEqual({ ok: false, error: 'Select a target solid body for boolean loft operation' });

      const okJoin = validateConstructDraft(
        { ...base, operation: 'join', targetFeatureIds: ['b1', 'bSup'] },
        evaluation,
      );
      expect(okJoin.ok).toBe(true);
      if (okJoin.ok && okJoin.input.kind === 'loft') {
        expect(okJoin.input.params).toEqual({
          sections: [{ sketchFeatureId: 'sk-1', profileId: 'p1' }, { sketchFeatureId: 'sk-2' }],
          isSolid: true,
          ruled: true,
          operation: 'join',
          targetFeatureIds: ['b1'],
        });
      }
    });

    it('validates sweep profiles, sketch & solid spines, fixedUp vectors, scaling laws, and boolean targets', () => {
      const base: SweepDraft = {
        kind: 'sweep',
        name: 'Sweep 1',
        profileSketchFeatureId: 'sk-1',
        profileId: 'p1',
        spineKind: 'sketchEntities',
        spineSketchFeatureId: 'sk-spine',
        spineSourceFeatureId: 'b1',
        spineEdges: [SAMPLE_EDGE],
        mode: 'fixed',
        upX: '0',
        upY: '0',
        upZ: '1',
        transitionMode: 'transformed',
        lawKind: 'none',
        lawStartFactor: '1',
        lawEndFactor: '0.5',
        operation: 'new',
        targetFeatureIds: [],
      };

      expect(validateConstructDraft({ ...base, profileSketchFeatureId: 'sk-sup' }, evaluation)).toEqual({
        ok: false,
        error: 'Select an active profile sketch with a closed profile',
      });
      expect(validateConstructDraft({ ...base, profileSketchFeatureId: 'sk-empty', profileId: '' }, evaluation)).toEqual({
        ok: false,
        error: 'Profile sketch "Sketch sk-empty" has no closed profiles',
      });
      expect(validateConstructDraft({ ...base, profileId: 'bad-prof' }, evaluation)).toEqual({
        ok: false,
        error: 'Selected profile was not found in the profile sketch',
      });

      // Sketch spine errors
      expect(validateConstructDraft({ ...base, spineSketchFeatureId: 'sk-sup' }, evaluation)).toEqual({
        ok: false,
        error: 'Select an active spine sketch',
      });
      expect(validateConstructDraft({ ...base, spineSketchFeatureId: 'sk-const' }, evaluation)).toEqual({
        ok: false,
        error: 'Spine sketch "Sketch sk-const" has no non-construction curve entities',
      });

      // Solid edges spine errors
      expect(
        validateConstructDraft({ ...base, spineKind: 'solidEdges', spineSourceFeatureId: 'bRb' }, evaluation),
      ).toEqual({ ok: false, error: 'Select an active target solid for spine edge picking' });
      expect(
        validateConstructDraft({ ...base, spineKind: 'solidEdges', spineEdges: [] }, evaluation),
      ).toEqual({ ok: false, error: 'Pick at least one spine edge in the 3D viewport' });

      // fixedUp, auxSpine, twistAngle & law validation errors
      expect(
        validateConstructDraft({ ...base, mode: 'fixedUp', upX: '0', upY: '0', upZ: '0' }, evaluation),
      ).toEqual({ ok: false, error: 'Up Vector vector must have non-zero length' });
      expect(
        validateConstructDraft({ ...base, mode: 'auxiliary', auxSpineSketchFeatureId: 'sk-missing' }, evaluation),
      ).toEqual({ ok: false, error: 'Selected auxiliary guide sketch is inactive or unavailable' });
      expect(
        validateConstructDraft({ ...base, twistAngleDeg: 'not-a-number' }, evaluation),
      ).toEqual({ ok: false, error: 'Sweep twist angle must be a finite number' });
      expect(
        validateConstructDraft({ ...base, lawKind: 'constant', lawStartFactor: '0' }, evaluation),
      ).toEqual({ ok: false, error: 'Start Scale must be a positive number' });
      expect(
        validateConstructDraft({ ...base, lawKind: 'linear', lawStartFactor: '-1' }, evaluation),
      ).toEqual({ ok: false, error: 'Start Scale must be a positive number' });
      expect(
        validateConstructDraft({ ...base, lawKind: 'sCurve', lawEndFactor: '0' }, evaluation),
      ).toEqual({ ok: false, error: 'End Scale must be a positive number' });
      expect(
        validateConstructDraft({ ...base, operation: 'cut', targetFeatureIds: [] }, evaluation),
      ).toEqual({ ok: false, error: 'Select a target solid body for boolean sweep operation' });

      // Constant law emits { kind: 'none' }
      const okConstLaw = validateConstructDraft({ ...base, lawKind: 'constant' }, evaluation);
      expect(okConstLaw.ok).toBe(true);
      if (okConstLaw.ok && okConstLaw.input.kind === 'sweep') {
        expect(okConstLaw.input.params.law).toEqual({ kind: 'none' });
      }

      // Full solidEdges + fixedUp + sCurve + boolean cut
      const okFull = validateConstructDraft(
        {
          ...base,
          spineKind: 'solidEdges',
          mode: 'fixedUp',
          upX: '0',
          upY: '1',
          upZ: '0',
          lawKind: 'sCurve',
          lawStartFactor: '1',
          lawEndFactor: '0.4',
          operation: 'cut',
          targetFeatureIds: ['b1'],
        },
        evaluation,
      );
      expect(okFull.ok).toBe(true);
      if (okFull.ok && okFull.input.kind === 'sweep') {
        expect(okFull.input.params).toEqual({
          profileSketchFeatureId: 'sk-1',
          profileId: 'p1',
          spine: { kind: 'solidEdges', sourceFeatureId: 'b1', edges: [SAMPLE_EDGE] },
          mode: 'fixedUp',
          up: [0, 1, 0],
          transitionMode: 'transformed',
          law: { kind: 'sCurve', endFactor: 0.4 },
          operation: 'cut',
          targetFeatureIds: ['b1'],
        });
      }

      // Editing cutoff excludes downstream features (e.g., editing dp-1 cannot reference sk-1 which comes after it)
      expect(
        validateConstructDraft(base, evaluation, 'mm', 'dp-1'),
      ).toEqual({ ok: false, error: 'Select an active profile sketch with a closed profile' });
    });
  });
});
