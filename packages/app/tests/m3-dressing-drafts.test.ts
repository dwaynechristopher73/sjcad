import { describe, expect, it } from 'vitest';
import type {
  DocumentEvaluation,
  EvaluatedFeature,
  KindSequenceCounters,
  TessellatedMesh,
  TopoEdgeSelector,
  TopoFaceSelector,
} from '@sjcad/kernel';
import {
  computeDefaultBooleanDraft,
  computeDefaultChamferDraft,
  computeDefaultFilletDraft,
  computeDefaultShellDraft,
  createDressingDraftFromFeature,
  listActiveSolidFeatures,
  validateDressingDraft,
  type BooleanDraft,
  type ChamferDraft,
  type FilletDraft,
  type ShellDraft,
} from '../src/ui/m3-dressing-drafts.js';

const DUMMY_MESH: TessellatedMesh = {
  positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
  normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
  indices: new Uint32Array([0, 1, 2]),
  vertexCount: 3,
  triangleCount: 1,
};

const SAMPLE_EDGE: TopoEdgeSelector = {
  topoTag: 'edge(feat-1:box:xMax,feat-1:box:zMax)#0',
  edgeIndex: 2,
  midPointHint: [10, 0, 20],
  tangentHint: [0, 1, 0],
  lengthHint: 20,
};

const SAMPLE_FACE: TopoFaceSelector = {
  topoTag: 'feat-1:box:zMax',
  faceIndex: 5,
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

function makeBoxFeature(
  id: string,
  overrides: {
    name?: string;
    visible?: boolean;
    suppressed?: boolean;
    suppressedByDependency?: boolean;
    rolledBack?: boolean;
    mesh?: TessellatedMesh | null;
  } = {},
): EvaluatedFeature {
  return {
    id,
    name: overrides.name ?? `Box ${id}`,
    kind: 'box',
    params: { width: 20, depth: 20, height: 20, origin: [0, 0, 0] },
    visible: overrides.visible ?? true,
    suppressed: overrides.suppressed ?? false,
    suppressedByDependency: overrides.suppressedByDependency ?? false,
    rolledBack: overrides.rolledBack ?? false,
    volume: 8000,
    boundingBox: { min: [0, 0, 0], max: [20, 20, 20] },
    mesh: overrides.mesh !== undefined ? overrides.mesh : DUMMY_MESH,
    vertexCount: 3,
    triangleCount: 1,
  };
}

function makeSketchFeature(id: string): EvaluatedFeature {
  return {
    id,
    name: `Sketch ${id}`,
    kind: 'sketch',
    params: { plane: { kind: 'origin', plane: 'XY' }, entities: [], constraints: [] },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    frame: { origin: [0, 0, 0], normal: [0, 0, 1], xAxis: [1, 0, 0], yAxis: [0, 1, 0] },
    solveResult: null,
    profiles: [],
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
  };
}

function makeEvaluation(
  features: readonly EvaluatedFeature[],
  counters: Partial<KindSequenceCounters> = {},
): DocumentEvaluation {
  return {
    state: {
      schemaVersion: 4,
      name: 'Test Doc',
      precisionProfile: 'machining',
      features: [],
      rollbackFeatureId: null,
      nextFeatureSequence: features.length + 1,
      nextKindSequence: defaultCounters(counters),
    },
    features,
    featureCount: features.length,
    visibleFeatureCount: features.filter((f) => f.visible).length,
    totalVisibleVolume: 8000,
    boundingBox: { min: [0, 0, 0], max: [20, 20, 20] },
    totalVertexCount: 3,
    totalTriangleCount: 1,
    canUndo: false,
    canRedo: false,
    lastAddedFeatureId: null,
  };
}

describe('m3-dressing-drafts', () => {
  describe('listActiveSolidFeatures', () => {
    it('returns empty array when evaluation is null or has only non-solids / inactive solids', () => {
      expect(listActiveSolidFeatures(null)).toEqual([]);

      const evalOnlyInactive = makeEvaluation([
        makeSketchFeature('sk-1'),
        {
          id: 'dp-1',
          name: 'Datum Plane 1',
          kind: 'datumPlane',
          params: { definition: { kind: 'offsetFromPlane', basePlane: { kind: 'origin', plane: 'XY' }, offset: 10 } },
          visible: true,
          suppressed: false,
          suppressedByDependency: false,
          rolledBack: false,
          frame: { origin: [0, 0, 10], normal: [0, 0, 1], xAxis: [1, 0, 0], yAxis: [0, 1, 0] },
          volume: 0,
          boundingBox: null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        },
        {
          id: 'da-1',
          name: 'Datum Axis 1',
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
        },
        makeBoxFeature('b-sup', { suppressed: true }),
        makeBoxFeature('b-dep', { suppressedByDependency: true }),
        makeBoxFeature('b-rb', { rolledBack: true }),
      ]);
      expect(listActiveSolidFeatures(evalOnlyInactive)).toEqual([]);
    });

    it('filters out solids consumed by dressing, boolean, extrude/revolve, mirror, pattern, loft, and sweep features', () => {
      const b1 = makeBoxFeature('b1');
      const b2 = makeBoxFeature('b2');
      const b3 = makeBoxFeature('b3');
      const b4 = makeBoxFeature('b4');
      const b5 = makeBoxFeature('b5');
      const b6 = makeBoxFeature('b6');
      const b7 = makeBoxFeature('b7');
      const b8 = makeBoxFeature('b8');
      const b9 = makeBoxFeature('b9');
      const b10 = makeBoxFeature('b10');
      const bKeptTool = makeBoxFeature('bKeptTool');
      const bFree = makeBoxFeature('bFree');

      const filletF: EvaluatedFeature = {
        id: 'fil-1',
        name: 'Fillet 1',
        kind: 'fillet',
        params: { targetFeatureId: 'b1', edges: [SAMPLE_EDGE], radius: 2 },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 7900,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      const boolKeepTools: EvaluatedFeature = {
        id: 'bool-1',
        name: 'Boolean 1',
        kind: 'boolean',
        params: {
          operation: 'subtract',
          baseFeatureId: 'b2',
          toolFeatureIds: ['bKeptTool'],
          keepTools: true,
        },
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
      const boolConsumeTools: EvaluatedFeature = {
        id: 'bool-2',
        name: 'Boolean 2',
        kind: 'boolean',
        params: {
          operation: 'union',
          baseFeatureId: 'b3',
          toolFeatureIds: ['b4'],
          keepTools: false,
        },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 14000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      const extrudeCut: EvaluatedFeature = {
        id: 'ext-1',
        name: 'Extrude Cut',
        kind: 'extrude',
        params: {
          sketchFeatureId: 'sk-1',
          extent: { kind: 'blind', distance: 5, direction: 'normal' },
          operation: 'cut',
          targetFeatureIds: ['b5'],
        },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 6000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      const mirrorJoin: EvaluatedFeature = {
        id: 'mir-1',
        name: 'Mirror Join',
        kind: 'mirror',
        params: {
          targetFeatureId: 'b6',
          plane: { kind: 'origin', plane: 'YZ' },
          keepOriginal: true,
          operation: 'join',
        },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 16000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      const linPatSeed: EvaluatedFeature = {
        id: 'lp-1',
        name: 'Linear Pattern',
        kind: 'linearPattern',
        params: {
          targetFeatureId: 'b7',
          direction1: [1, 0, 0],
          spacing1: 30,
          count1: 2,
          mode: 'bodies',
          includeSeed: true,
        },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 16000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      const loftCut: EvaluatedFeature = {
        id: 'loft-1',
        name: 'Loft Cut',
        kind: 'loft',
        params: {
          sections: [{ sketchFeatureId: 'sk-1' }, { sketchFeatureId: 'sk-2' }],
          operation: 'cut',
          targetFeatureIds: ['b8'],
        },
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
      const sweepJoin: EvaluatedFeature = {
        id: 'sw-1',
        name: 'Sweep Join',
        kind: 'sweep',
        params: {
          profileSketchFeatureId: 'sk-1',
          spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-2' },
          operation: 'join',
          targetFeatureIds: ['b9'],
        },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 9000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      // Suppressed consumer must NOT consume b10!
      const suppressedShell: EvaluatedFeature = {
        id: 'sh-sup',
        name: 'Suppressed Shell',
        kind: 'shell',
        params: { targetFeatureId: 'b10', facesToRemove: [], thickness: 2, direction: 'inward' },
        visible: true,
        suppressed: true,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 0,
        boundingBox: null,
        mesh: null,
        vertexCount: 0,
        triangleCount: 0,
      };

      const evaluation = makeEvaluation([
        b1, b2, b3, b4, b5, b6, b7, b8, b9, b10, bKeptTool, bFree,
        filletF, boolKeepTools, boolConsumeTools, extrudeCut, mirrorJoin,
        linPatSeed, loftCut, sweepJoin, suppressedShell,
      ]);

      const activeIds = listActiveSolidFeatures(evaluation).map((f) => f.id);
      for (const consumedId of ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9']) {
        expect(activeIds).not.toContain(consumedId);
      }
      expect(activeIds).toContain('b10');
      expect(activeIds).toContain('bKeptTool');
      expect(activeIds).toContain('bFree');
      expect(activeIds).toContain('fil-1');
    });

    it('respects beforeFeatureId cutoff and mesh fallback hierarchy', () => {
      const b1 = makeBoxFeature('b1', { mesh: null });
      const b2 = makeBoxFeature('b2', { mesh: DUMMY_MESH });
      const evaluation = makeEvaluation([b1, b2]);

      // Create mode (beforeFeatureId === null): prefers non-consumed with mesh !== null
      expect(listActiveSolidFeatures(evaluation, null).map((f) => f.id)).toEqual(['b2']);

      // Edit mode before b2: skips mesh filter and returns non-consumed b1
      expect(listActiveSolidFeatures(evaluation, 'b2').map((f) => f.id)).toEqual(['b1']);

      // When no non-consumed solid has a mesh, falls back to non-consumed without mesh
      const evalNoMesh = makeEvaluation([b1]);
      expect(listActiveSolidFeatures(evalNoMesh, null).map((f) => f.id)).toEqual(['b1']);

      // When all upstream solids are consumed (pathological self-consuming), falls back to all upstream solids
      const selfRef: EvaluatedFeature = {
        id: 'ch-1',
        name: 'Chamfer 1',
        kind: 'chamfer',
        params: {
          targetFeatureId: 'ch-1',
          edges: [SAMPLE_EDGE],
          mode: { kind: 'symmetric', distance: 1 },
        },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 100,
        boundingBox: null,
        mesh: null,
        vertexCount: 0,
        triangleCount: 0,
      };
      expect(listActiveSolidFeatures(makeEvaluation([selfRef]), null).map((f) => f.id)).toEqual(['ch-1']);
    });
  });

  describe('default draft builders', () => {
    it('builds default fillet, chamfer, and shell drafts with unit conversion and target selection', () => {
      const b1 = makeBoxFeature('b1');
      const b2 = makeBoxFeature('b2');
      const evaluation = makeEvaluation([b1, b2], { fillet: 3, chamfer: 4, shell: 5 });

      const filletUm = computeDefaultFilletDraft(evaluation, 'b1', 'um');
      expect(filletUm).toEqual({
        kind: 'fillet',
        name: 'Fillet 3',
        targetFeatureId: 'b1',
        edges: [],
        radiusMode: 'constant',
        radius: '2000',
        radiusStart: '2000',
        radiusEnd: '4000',
      });

      const chamferIn = computeDefaultChamferDraft(evaluation, 'non-existent', 'in');
      expect(chamferIn.name).toBe('Chamfer 4');
      expect(chamferIn.targetFeatureId).toBe('b2'); // falls back to latest active solid
      expect(chamferIn.mode).toBe('symmetric');
      expect(chamferIn.angleDeg).toBe('45');
      expect(Number(chamferIn.distance)).toBeCloseTo(2 / 25.4, 3);
      expect(Number(chamferIn.distance2)).toBeCloseTo(3 / 25.4, 3);

      const shellNull = computeDefaultShellDraft(null, null, 'mm');
      expect(shellNull).toEqual({
        kind: 'shell',
        name: 'Shell 1',
        targetFeatureId: '',
        facesToRemove: [],
        thickness: '2',
        direction: 'inward',
        joinType: 'intersection',
      });
    });

    it('builds default boolean draft for 0, 1, and 2+ active solids with selected target preference', () => {
      const empty = computeDefaultBooleanDraft(null, null);
      expect(empty.targetFeatureId).toBe('');
      expect(empty.toolFeatureIds).toEqual([]);
      expect(empty.operation).toBe('union');
      expect(empty.keepTools).toBe(false);

      const b1 = makeBoxFeature('b1');
      const b2 = makeBoxFeature('b2');
      const b3 = makeBoxFeature('b3');

      const single = computeDefaultBooleanDraft(makeEvaluation([b1]), 'b1');
      expect(single.targetFeatureId).toBe('b1');
      expect(single.toolFeatureIds).toEqual([]);

      const multiSelectedNonLatest = computeDefaultBooleanDraft(
        makeEvaluation([b1, b2, b3], { boolean: 2 }),
        'b2',
      );
      expect(multiSelectedNonLatest.name).toBe('Boolean 2');
      expect(multiSelectedNonLatest.targetFeatureId).toBe('b2');
      expect(multiSelectedNonLatest.toolFeatureIds).toEqual(['b3']);

      // When selected is the latest solid, base falls back to activeSolids[0] and tool is latest.
      const multiSelectedLatest = computeDefaultBooleanDraft(makeEvaluation([b1, b2, b3]), 'b3');
      expect(multiSelectedLatest.targetFeatureId).toBe('b1');
      expect(multiSelectedLatest.toolFeatureIds).toEqual(['b3']);
    });
  });

  describe('createDressingDraftFromFeature', () => {
    it('round-trips constant and variable fillet features across display units', () => {
      const constFillet: EvaluatedFeature = {
        id: 'f1',
        name: 'Edge Round',
        kind: 'fillet',
        params: { targetFeatureId: 'b1', edges: [SAMPLE_EDGE], radius: 2.5 },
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
      const draftConst = createDressingDraftFromFeature(constFillet, 'um');
      expect(draftConst).toEqual({
        kind: 'fillet',
        name: 'Edge Round',
        targetFeatureId: 'b1',
        edges: [SAMPLE_EDGE],
        radiusMode: 'constant',
        radius: '2500',
        radiusStart: '2500',
        radiusEnd: '2500',
      });

      const varFillet: EvaluatedFeature = {
        ...constFillet,
        params: { targetFeatureId: 'b1', edges: [SAMPLE_EDGE], radius: { start: 1, end: 3.5 } },
      };
      const draftVar = createDressingDraftFromFeature(varFillet, 'mm');
      expect(draftVar).toMatchObject({
        kind: 'fillet',
        radiusMode: 'variable',
        radius: '1',
        radiusStart: '1',
        radiusEnd: '3.5',
      });
    });

    it('round-trips symmetric, twoDistance, and distanceAngle chamfer features', () => {
      const base = {
        id: 'c1',
        name: 'Chamfer A',
        kind: 'chamfer' as const,
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 7500,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };

      const sym = createDressingDraftFromFeature(
        {
          ...base,
          params: { targetFeatureId: 'b1', edges: [SAMPLE_EDGE], mode: { kind: 'symmetric', distance: 25.4 } },
        },
        'in',
      );
      expect(sym).toMatchObject({
        kind: 'chamfer',
        mode: 'symmetric',
        distance: '1',
        distance2: '1',
        angleDeg: '45',
        referenceFace: null,
      });

      const twoDist = createDressingDraftFromFeature(
        {
          ...base,
          params: {
            targetFeatureId: 'b1',
            edges: [SAMPLE_EDGE],
            mode: { kind: 'twoDistance', distance1: 2, distance2: 5, referenceFace: SAMPLE_FACE },
          },
        },
        'mm',
      );
      expect(twoDist).toMatchObject({
        mode: 'twoDistance',
        distance: '2',
        distance2: '5',
        referenceFace: SAMPLE_FACE,
      });

      const distAng = createDressingDraftFromFeature(
        {
          ...base,
          params: {
            targetFeatureId: 'b1',
            edges: [SAMPLE_EDGE],
            mode: { kind: 'distanceAngle', distance: 3, angleRad: Math.PI / 6 },
          },
        },
        'mm',
      );
      expect(distAng).toMatchObject({
        mode: 'distanceAngle',
        distance: '3',
        angleDeg: '30',
        referenceFace: null,
      });
    });

    it('round-trips shell and boolean features and returns null for non-dressing features', () => {
      const shell: EvaluatedFeature = {
        id: 's1',
        name: 'Hollow Box',
        kind: 'shell',
        params: {
          targetFeatureId: 'b1',
          facesToRemove: [SAMPLE_FACE],
          thickness: 1.5,
          direction: 'outward',
        },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 2000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      expect(createDressingDraftFromFeature(shell, 'um')).toEqual({
        kind: 'shell',
        name: 'Hollow Box',
        targetFeatureId: 'b1',
        facesToRemove: [SAMPLE_FACE],
        thickness: '1500',
        direction: 'outward',
        joinType: 'intersection',
      });

      const boolFeat: EvaluatedFeature = {
        id: 'bool-1',
        name: 'Cut Body',
        kind: 'boolean',
        params: {
          operation: 'subtract',
          baseFeatureId: 'b1',
          toolFeatureIds: ['b2'],
          keepTools: true,
        },
        visible: true,
        suppressed: false,
        suppressedByDependency: false,
        rolledBack: false,
        volume: 4000,
        boundingBox: null,
        mesh: DUMMY_MESH,
        vertexCount: 3,
        triangleCount: 1,
      };
      expect(createDressingDraftFromFeature(boolFeat)).toEqual({
        kind: 'boolean',
        name: 'Cut Body',
        operation: 'subtract',
        targetFeatureId: 'b1',
        toolFeatureIds: ['b2'],
        keepTools: true,
      });

      expect(createDressingDraftFromFeature(makeBoxFeature('b1'))).toBeNull();
    });
  });

  describe('validateDressingDraft', () => {
    const b1 = makeBoxFeature('b1');
    const b2 = makeBoxFeature('b2');
    const bSup = makeBoxFeature('bSup', { suppressed: true });
    const evaluation = makeEvaluation([b1, b2, bSup]);

    it('validates fillet drafts (errors, constant & variable modes, unit conversion, editing cutoff)', () => {
      const baseDraft: FilletDraft = {
        kind: 'fillet',
        name: '  My Fillet  ',
        targetFeatureId: 'b1',
        edges: [SAMPLE_EDGE],
        radiusMode: 'constant',
        radius: '2',
        radiusStart: '0',
        radiusEnd: '3',
      };

      expect(validateDressingDraft({ ...baseDraft, targetFeatureId: 'bSup' }, evaluation)).toEqual({
        ok: false,
        error: 'Select a target solid body to fillet',
      });
      expect(validateDressingDraft(baseDraft, null)).toEqual({
        ok: false,
        error: 'Select a target solid body to fillet',
      });
      expect(validateDressingDraft({ ...baseDraft, edges: [] }, evaluation)).toEqual({
        ok: false,
        error: 'Select at least one edge on the target solid in the 3D viewport',
      });
      expect(validateDressingDraft({ ...baseDraft, radius: '' }, evaluation)).toEqual({
        ok: false,
        error: 'Radius is required',
      });
      expect(validateDressingDraft({ ...baseDraft, radius: '-1' }, evaluation)).toEqual({
        ok: false,
        error: 'Radius must be a positive number',
      });
      expect(validateDressingDraft({ ...baseDraft, radius: '0' }, evaluation)).toEqual({
        ok: false,
        error: 'Radius must be a positive number',
      });

      // Constant fillet in inches converts to canonical mm
      const okConst = validateDressingDraft({ ...baseDraft, radius: '0.5' }, evaluation, 'in');
      expect(okConst.ok).toBe(true);
      if (okConst.ok && okConst.input.kind === 'fillet') {
        expect(okConst.input.name).toBe('My Fillet');
        expect(okConst.input.params.radius).toBeCloseTo(12.7, 10);
        expect(okConst.preview).toBeNull();
      }

      // Variable fillet: negative start/end and both-zero errors
      expect(
        validateDressingDraft({ ...baseDraft, radiusMode: 'variable', radiusStart: '' }, evaluation),
      ).toEqual({ ok: false, error: 'Start radius is required' });
      expect(
        validateDressingDraft({ ...baseDraft, radiusMode: 'variable', radiusStart: '-0.1' }, evaluation),
      ).toEqual({ ok: false, error: 'Start radius must be a non-negative number' });
      expect(
        validateDressingDraft({ ...baseDraft, radiusMode: 'variable', radiusEnd: 'abc' }, evaluation),
      ).toEqual({ ok: false, error: 'End radius must be a non-negative number' });
      expect(
        validateDressingDraft(
          { ...baseDraft, radiusMode: 'variable', radiusStart: '0', radiusEnd: '0' },
          evaluation,
        ),
      ).toEqual({ ok: false, error: 'At least one variable fillet radius must be positive' });

      // Variable fillet with one zero and one positive in µm is valid; blank name is omitted
      const okVar = validateDressingDraft(
        { ...baseDraft, name: '   ', radiusMode: 'variable', radiusStart: '0', radiusEnd: '1500' },
        evaluation,
        'um',
      );
      expect(okVar.ok).toBe(true);
      if (okVar.ok && okVar.input.kind === 'fillet') {
        expect('name' in okVar.input).toBe(false);
        expect(okVar.input.params.radius).toEqual({ start: 0, end: 1.5 });
      }

      // Editing b1 prevents targeting b2 (downstream)
      expect(
        validateDressingDraft({ ...baseDraft, targetFeatureId: 'b2' }, evaluation, 'mm', 'b1'),
      ).toEqual({ ok: false, error: 'Select a target solid body to fillet' });
    });

    it('validates chamfer drafts across symmetric, twoDistance, and distanceAngle modes', () => {
      const baseDraft: ChamferDraft = {
        kind: 'chamfer',
        name: 'Chamfer 1',
        targetFeatureId: 'b1',
        edges: [SAMPLE_EDGE],
        mode: 'symmetric',
        distance: '2',
        distance2: '4',
        angleDeg: '45',
        referenceFace: null,
        pickingRefFace: false,
      };

      expect(validateDressingDraft({ ...baseDraft, targetFeatureId: '' }, evaluation)).toEqual({
        ok: false,
        error: 'Select a target solid body to chamfer',
      });
      expect(validateDressingDraft({ ...baseDraft, edges: [] }, evaluation)).toEqual({
        ok: false,
        error: 'Select at least one edge on the target solid in the 3D viewport',
      });
      expect(validateDressingDraft({ ...baseDraft, distance: '0' }, evaluation)).toEqual({
        ok: false,
        error: 'Distance must be a positive number',
      });

      const okSym = validateDressingDraft(baseDraft, evaluation, 'um');
      expect(okSym.ok).toBe(true);
      if (okSym.ok && okSym.input.kind === 'chamfer') {
        expect(okSym.input.params.mode).toEqual({ kind: 'symmetric', distance: 0.002 });
      }

      // twoDistance errors and success (with & without referenceFace)
      expect(
        validateDressingDraft({ ...baseDraft, mode: 'twoDistance', distance: '-1' }, evaluation),
      ).toEqual({ ok: false, error: 'Distance 1 must be a positive number' });
      expect(
        validateDressingDraft({ ...baseDraft, mode: 'twoDistance', distance2: '0' }, evaluation),
      ).toEqual({ ok: false, error: 'Distance 2 must be a positive number' });

      const okTwo = validateDressingDraft(
        { ...baseDraft, mode: 'twoDistance', referenceFace: SAMPLE_FACE },
        evaluation,
        'mm',
      );
      expect(okTwo.ok).toBe(true);
      if (okTwo.ok && okTwo.input.kind === 'chamfer') {
        expect(okTwo.input.params.mode).toEqual({
          kind: 'twoDistance',
          distance1: 2,
          distance2: 4,
          referenceFace: SAMPLE_FACE,
        });
      }

      // distanceAngle errors (invalid distance, angle <= 0, angle >= 90) and success
      expect(
        validateDressingDraft({ ...baseDraft, mode: 'distanceAngle', distance: '' }, evaluation),
      ).toEqual({ ok: false, error: 'Distance is required' });
      expect(
        validateDressingDraft({ ...baseDraft, mode: 'distanceAngle', angleDeg: '0' }, evaluation),
      ).toEqual({ ok: false, error: 'Angle must be a positive number' });
      expect(
        validateDressingDraft({ ...baseDraft, mode: 'distanceAngle', angleDeg: '90' }, evaluation),
      ).toEqual({ ok: false, error: 'Angle must be strictly between 0° and 90°' });

      const okAngle = validateDressingDraft(
        { ...baseDraft, mode: 'distanceAngle', distance: '1', angleDeg: '30', referenceFace: SAMPLE_FACE },
        evaluation,
        'in',
      );
      expect(okAngle.ok).toBe(true);
      if (okAngle.ok && okAngle.input.kind === 'chamfer' && okAngle.input.params.mode.kind === 'distanceAngle') {
        expect(okAngle.input.params.mode.distance).toBeCloseTo(25.4, 10);
        expect(okAngle.input.params.mode.angleRad).toBeCloseTo(Math.PI / 6, 10);
        expect(okAngle.input.params.mode.referenceFace).toEqual(SAMPLE_FACE);
      }
    });

    it('validates shell drafts with unit conversion and closed/open faces', () => {
      const baseDraft: ShellDraft = {
        kind: 'shell',
        name: 'Shell 1',
        targetFeatureId: 'b1',
        facesToRemove: [],
        thickness: '500',
        direction: 'outward',
        joinType: 'arc',
      };

      expect(validateDressingDraft({ ...baseDraft, targetFeatureId: 'missing' }, evaluation)).toEqual({
        ok: false,
        error: 'Select a target solid body to shell',
      });
      expect(validateDressingDraft({ ...baseDraft, thickness: '-2' }, evaluation)).toEqual({
        ok: false,
        error: 'Wall thickness must be a positive number',
      });

      const okClosed = validateDressingDraft(baseDraft, evaluation, 'um');
      expect(okClosed.ok).toBe(true);
      if (okClosed.ok && okClosed.input.kind === 'shell') {
        expect(okClosed.input.params).toEqual({
          targetFeatureId: 'b1',
          facesToRemove: [],
          thickness: 0.5,
          direction: 'outward',
          joinType: 'arc',
        });
      }
    });

    it('validates boolean drafts, deduplicating tools and excluding base/inactive/downstream solids', () => {
      const baseDraft: BooleanDraft = {
        kind: 'boolean',
        name: 'Bool 1',
        operation: 'intersect',
        targetFeatureId: 'b1',
        toolFeatureIds: ['b1', 'bSup', 'missing', 'b2', 'b2'],
        keepTools: true,
      };

      expect(validateDressingDraft({ ...baseDraft, targetFeatureId: 'bSup' }, evaluation)).toEqual({
        ok: false,
        error: 'Select a base solid body',
      });
      expect(
        validateDressingDraft({ ...baseDraft, toolFeatureIds: ['b1', 'bSup', 'missing'] }, evaluation),
      ).toEqual({
        ok: false,
        error: 'Select at least one tool solid body',
      });

      const ok = validateDressingDraft(baseDraft, evaluation);
      expect(ok.ok).toBe(true);
      if (ok.ok && ok.input.kind === 'boolean') {
        expect(ok.input.params).toEqual({
          operation: 'intersect',
          baseFeatureId: 'b1',
          toolFeatureIds: ['b2'],
          keepTools: true,
        });
      }
    });
  });
});
