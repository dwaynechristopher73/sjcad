import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type {
  DocumentEvaluation,
  EvaluatedDirectFaceEditFeature,
  EvaluatedFeature,
  TopoFaceSelector,
} from '@sjcad/kernel';
import {
  computeDefaultDirectEditDraft,
  convertDirectEditDraftDisplayUnit,
  createM34cDraftFromFeature,
  validateM34cDraft,
  type DirectEditDraft,
} from '../src/ui/m34c-drafts.js';
import { listActiveSolidFeatures } from '../src/ui/m3-dressing-drafts.js';
import {
  createDraftFromFeature,
  formatFeatureSummary,
  validateDraft,
} from '../src/ui/state.js';
import { listBindableFieldsForFeature } from '../src/ui/studio-state.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, '..');

const SAMPLE_FACE_TOP: TopoFaceSelector = {
  topoTag: 'feat-box:top',
  faceIndex: 5,
  normalHint: [0, 0, 1],
  centroidHint: [20, 15, 20],
  areaHint: 1200,
};

const SAMPLE_FACE_SIDE: TopoFaceSelector = {
  topoTag: 'feat-box:right',
  faceIndex: 1,
  normalHint: [1, 0, 0],
  centroidHint: [40, 15, 10],
  areaHint: 600,
};

function makeMixedEvaluation(): DocumentEvaluation {
  const boxFeature: EvaluatedFeature = {
    id: 'feat-box',
    name: 'Box 1',
    kind: 'box',
    params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 24000,
    boundingBox: { min: [0, 0, 0], max: [40, 30, 20] },
    mesh: null,
    vertexCount: 24,
    triangleCount: 12,
  };
  const sketchFeature: EvaluatedFeature = {
    id: 'feat-sketch',
    name: 'Sketch 1',
    kind: 'sketch',
    params: {
      plane: { kind: 'origin', plane: 'XY' },
      entities: [],
      constraints: [],
    },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
    frame: null,
    solveResult: null,
    profiles: [],
  };
  const sketch3dFeature: EvaluatedFeature = {
    id: 'feat-sketch3d',
    name: 'Sketch3D 1',
    kind: 'sketch3d',
    params: {
      entities: [{ id: 'l1', kind: 'line3d', start: [0, 0, 0], end: [10, 0, 0] }],
    },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
    wireframe: null,
  };
  const datumPlaneFeature: EvaluatedFeature = {
    id: 'feat-dp',
    name: 'DatumPlane 1',
    kind: 'datumPlane',
    params: {
      definition: { kind: 'offsetFromPlane', basePlane: { kind: 'origin', plane: 'XY' }, offset: 10 },
    },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
    frame: null,
  };
  const datumAxisFeature: EvaluatedFeature = {
    id: 'feat-da',
    name: 'DatumAxis 1',
    kind: 'datumAxis',
    params: {
      definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 20] },
    },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
    axis: null,
  };

  return {
    state: {
      schemaVersion: 1,
      name: 'DirectEditTest',
      precisionProfile: 'machining',
      nextFeatureSequence: 6,
      nextKindSequence: {
        box: 2,
        cylinder: 1,
        sphere: 1,
        sketch: 2,
        sketch3d: 2,
        extrude: 1,
        revolve: 1,
        fillet: 1,
        chamfer: 1,
        shell: 1,
        boolean: 1,
        datumPlane: 2,
        datumAxis: 2,
        mirror: 1,
        linearPattern: 1,
        circularPattern: 1,
        loft: 1,
        sweep: 1,
        hole: 1,
        draft: 1,
        rib: 1,
        splitBody: 1,
        scaleBody: 1,
        moveCopyBody: 1,
        mold_compensation: 1,
        directEdit: 1,
      },
      features: [],
      parameters: [],
      rollbackFeatureId: null,
    },
    features: [sketchFeature, sketch3dFeature, datumPlaneFeature, datumAxisFeature, boxFeature],
    boundingBox: { min: [0, 0, 0], max: [40, 30, 20] },
    totalVisibleVolume: 24000,
    totalTriangleCount: 12,
    totalVertexCount: 24,
    featureCount: 5,
    visibleFeatureCount: 1,
    canUndo: false,
    canRedo: false,
    lastAddedFeatureId: 'feat-box',
  };
}

function makeDirectEditFeature(
  id: string,
  name: string,
  params: EvaluatedDirectFaceEditFeature['params'],
  volume: number,
): EvaluatedDirectFaceEditFeature {
  return {
    id,
    name,
    kind: 'directEdit',
    params,
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume,
    boundingBox: { min: [0, 0, 0], max: [40, 30, 25] },
    mesh: null,
    vertexCount: 24,
    triangleCount: 12,
  };
}

describe('Wave 16 Phase 16B — Direct Face Edit (G-11 #4) & Anisotropic Mold Comp UI', () => {
  it('filters out non-solids (sketch, sketch3d, datumPlane, datumAxis) and picks active solid as default target', () => {
    const evalDoc = makeMixedEvaluation();
    const solids = listActiveSolidFeatures(evalDoc, null);
    expect(solids.map((s) => s.id)).toEqual(['feat-box']);

    const def = computeDefaultDirectEditDraft(evalDoc, 'feat-sketch3d', 'mm');
    expect(def.kind).toBe('directEdit');
    expect(def.name).toBe('DirectEdit 1');
    expect(def.targetFeatureId).toBe('feat-box');
    expect(def.operation).toBe('offsetFace');
    expect(def.faces).toEqual([]);
    expect(def.distance).toBe('5');
    expect(def.joinType).toBe('intersection');
  });

  it('validates all 4 Direct Face Edit operations, round-trips feature -> draft -> summary, and exposes bindable fields', () => {
    const evalDoc = makeMixedEvaluation();
    const base = computeDefaultDirectEditDraft(evalDoc, 'feat-box', 'mm');

    // 1. offsetFace
    const offDraft: DirectEditDraft = {
      ...base,
      operation: 'offsetFace',
      faces: [SAMPLE_FACE_TOP],
      distance: '5.25',
      joinType: 'arc',
    };
    const offRes = validateDraft(offDraft, evalDoc, 'mm', null);
    expect(offRes.ok).toBe(true);
    if (offRes.ok && offRes.input.kind === 'directEdit') {
      expect(offRes.input.params).toEqual({
        operation: 'offsetFace',
        targetFeatureId: 'feat-box',
        faces: [SAMPLE_FACE_TOP],
        distanceMm: 5.25,
        joinType: 'arc',
      });
      const feat = makeDirectEditFeature('feat-de-1', 'DirectEdit 1', offRes.input.params, 30300);
      const rt = createDraftFromFeature(feat, 'mm');
      expect(rt?.kind).toBe('directEdit');
      if (rt?.kind === 'directEdit') {
        expect(rt.distance).toBe('5.25');
        expect(rt.joinType).toBe('arc');
      }
      expect(formatFeatureSummary(feat, 'mm')).toContain('Offset');
      expect(formatFeatureSummary(feat, 'mm')).toContain('1 face');
      expect(listBindableFieldsForFeature(feat).map((f) => f.targetPath)).toEqual(['distanceMm']);
    }

    // 2. moveFaceTranslate
    const trDraft: DirectEditDraft = {
      ...base,
      operation: 'moveFaceTranslate',
      faces: [SAMPLE_FACE_TOP, SAMPLE_FACE_SIDE],
      dx: '3',
      dy: '4',
      dz: '5',
      joinType: 'intersection',
    };
    const trRes = validateM34cDraft(trDraft, 'mm');
    expect(trRes.ok).toBe(true);
    if (trRes.ok && trRes.input.kind === 'directEdit') {
      expect(trRes.input.params).toEqual({
        operation: 'moveFaceTranslate',
        targetFeatureId: 'feat-box',
        faces: [SAMPLE_FACE_TOP, SAMPLE_FACE_SIDE],
        deltaMm: [3, 4, 5],
        joinType: 'intersection',
      });
      const feat = makeDirectEditFeature('feat-de-2', 'DirectEdit 2', trRes.input.params, 30000);
      const rt = createM34cDraftFromFeature(feat, 'mm');
      expect(rt.kind).toBe('directEdit');
      if (rt.kind === 'directEdit') {
        expect([rt.dx, rt.dy, rt.dz]).toEqual(['3', '4', '5']);
      }
      expect(formatFeatureSummary(feat, 'mm')).toContain('Move');
      expect(formatFeatureSummary(feat, 'mm')).toContain('2 faces');
      expect(listBindableFieldsForFeature(feat).map((f) => f.targetPath)).toEqual([
        'deltaMm.x',
        'deltaMm.y',
        'deltaMm.z',
      ]);
    }

    // 3. moveFaceRotate
    const rotDraft: DirectEditDraft = {
      ...base,
      operation: 'moveFaceRotate',
      faces: [SAMPLE_FACE_TOP],
      axisOriginX: '0',
      axisOriginY: '15',
      axisOriginZ: '20',
      axisDirX: '1',
      axisDirY: '0',
      axisDirZ: '0',
      angleDeg: '10',
    };
    const rotRes = validateM34cDraft(rotDraft, 'mm');
    expect(rotRes.ok).toBe(true);
    if (rotRes.ok && rotRes.input.kind === 'directEdit' && rotRes.input.params.operation === 'moveFaceRotate') {
      expect(rotRes.input.params.angleRad).toBeCloseTo((10 * Math.PI) / 180, 12);
      const feat = makeDirectEditFeature('feat-de-3', 'DirectEdit 3', rotRes.input.params, 24000);
      const rt = createM34cDraftFromFeature(feat, 'mm');
      expect(rt.kind).toBe('directEdit');
      if (rt.kind === 'directEdit') {
        expect(Number(rt.angleDeg)).toBeCloseTo(10, 9);
      }
      expect(formatFeatureSummary(feat, 'mm')).toBe('Rotate 10.0° (1 face)');
      expect(listBindableFieldsForFeature(feat).map((f) => f.targetPath)).toEqual([
        'axisOriginMm.x',
        'axisOriginMm.y',
        'axisOriginMm.z',
        'angleRad',
      ]);
    }

    // 4. deleteFace
    const delDraft: DirectEditDraft = {
      ...base,
      operation: 'deleteFace',
      faces: [SAMPLE_FACE_SIDE],
    };
    const delRes = validateM34cDraft(delDraft, 'mm');
    expect(delRes.ok).toBe(true);
    if (delRes.ok && delRes.input.kind === 'directEdit') {
      expect(delRes.input.params).toEqual({
        operation: 'deleteFace',
        targetFeatureId: 'feat-box',
        faces: [SAMPLE_FACE_SIDE],
        heal: true,
      });
      const feat = makeDirectEditFeature('feat-de-4', 'DirectEdit 4', delRes.input.params, 24000);
      expect(formatFeatureSummary(feat, 'mm')).toBe('Delete & Heal (1 face)');
      expect(listBindableFieldsForFeature(feat)).toEqual([]);
    }
  });

  it('maintains 0.000 um round-trip drift across mm -> um -> in -> mm unit conversions', () => {
    const evalDoc = makeMixedEvaluation();
    const orig: DirectEditDraft = {
      ...computeDefaultDirectEditDraft(evalDoc, 'feat-box', 'mm'),
      faces: [SAMPLE_FACE_TOP],
      distance: '5.125',
      dx: '12.7',
      dy: '-3.175',
      dz: '25.4',
      axisOriginX: '1.001',
      axisOriginY: '15.5',
      axisOriginZ: '20.25',
    };

    const inUm = convertDirectEditDraftDisplayUnit(orig, 'mm', 'um');
    expect(Number(inUm.distance)).toBeCloseTo(5125, 9);
    expect(Number(inUm.dz)).toBeCloseTo(25400, 9);

    const inInches = convertDirectEditDraftDisplayUnit(inUm, 'um', 'in');
    expect(Number(inInches.dz)).toBeCloseTo(1, 12);
    expect(Number(inInches.dx)).toBeCloseTo(0.5, 12);

    const backToMm = convertDirectEditDraftDisplayUnit(inInches, 'in', 'mm');
    const fields = ['distance', 'dx', 'dy', 'dz', 'axisOriginX', 'axisOriginY', 'axisOriginZ'] as const;
    for (const f of fields) {
      const driftMm = Math.abs(Number(backToMm[f]) - Number(orig[f]));
      const driftUm = driftMm * 1000;
      expect(driftUm, `Non-zero drift on ${f}`).toBeLessThanOrEqual(1e-8);
    }

    // Validate under inch units produces exact canonical mm
    const valIn = validateM34cDraft({ ...inInches, operation: 'offsetFace' }, 'in');
    expect(valIn.ok).toBe(true);
    if (valIn.ok && valIn.input.kind === 'directEdit' && valIn.input.params.operation === 'offsetFace') {
      expect(Math.abs(valIn.input.params.distanceMm - 5.125)).toBeLessThanOrEqual(1e-11);
    }

    // Identity conversion returns same reference
    expect(convertDirectEditDraftDisplayUnit(orig, 'mm', 'mm')).toBe(orig);
  });

  it('rejects invalid Direct Edit inputs cleanly (no faces, zero offset/delta, parallel/zero axis, >= 85 deg)', () => {
    const evalDoc = makeMixedEvaluation();
    const base = computeDefaultDirectEditDraft(evalDoc, 'feat-box', 'mm');
    const withFace = { ...base, faces: [SAMPLE_FACE_TOP] };

    expect(validateM34cDraft({ ...withFace, name: '   ' }, 'mm').ok).toBe(false);
    expect(validateM34cDraft({ ...withFace, targetFeatureId: '' }, 'mm').ok).toBe(false);
    expect(validateM34cDraft(base, 'mm').ok).toBe(false);
    expect(validateM34cDraft({ ...withFace, operation: 'offsetFace', distance: '0' }, 'mm').ok).toBe(false);
    expect(validateM34cDraft({ ...withFace, operation: 'offsetFace', distance: '1e-7' }, 'mm').ok).toBe(false);
    expect(validateM34cDraft({ ...withFace, operation: 'offsetFace', distance: 'abc' }, 'mm').ok).toBe(false);
    expect(
      validateM34cDraft({ ...withFace, operation: 'moveFaceTranslate', dx: '0', dy: '0', dz: '0' }, 'mm').ok,
    ).toBe(false);
    expect(
      validateM34cDraft(
        { ...withFace, operation: 'moveFaceRotate', axisDirX: '0', axisDirY: '0', axisDirZ: '0', angleDeg: '10' },
        'mm',
      ).ok,
    ).toBe(false);
    expect(
      validateM34cDraft({ ...withFace, operation: 'moveFaceRotate', angleDeg: '0' }, 'mm').ok,
    ).toBe(false);
    expect(
      validateM34cDraft({ ...withFace, operation: 'moveFaceRotate', angleDeg: '85' }, 'mm').ok,
    ).toBe(false);
    expect(
      validateM34cDraft({ ...withFace, operation: 'moveFaceRotate', angleDeg: '-90' }, 'mm').ok,
    ).toBe(false);
  });

  it('formats anisotropic mold_compensation summary with all 3 axes and verifies knowledge pack wiring', () => {
    const anisoMold: EvaluatedFeature = {
      id: 'feat-mold-aniso',
      name: 'MoldComp Aniso',
      kind: 'mold_compensation',
      params: {
        targetFeatureId: 'feat-box',
        materialId: 'inj-pa66-gf30',
        role: 'positive-pattern',
        enabled: true,
        scaleMode: 'custom-anisotropic',
        resolvedScale: [1.004, 1.01, 1.015],
        customScale: [1.004, 1.01, 1.015],
        anchor: 'centroid',
        keepNominalBody: false,
      },
      visible: true,
      suppressed: false,
      suppressedByDependency: false,
      rolledBack: false,
      volume: 24700,
      boundingBox: { min: [0, 0, 0], max: [40.16, 30.3, 20.3] },
      mesh: null,
      vertexCount: 24,
      triangleCount: 12,
    };
    expect(formatFeatureSummary(anisoMold, 'mm')).toBe('inj-pa66-gf30 (1.0040/1.0100/1.0150×)');

    const shopCatalogs = JSON.parse(
      readFileSync(path.join(APP_DIR, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as {
      uiSelectOptions: Record<string, Array<{ value: string; label: string }>>;
      uiRibbonButtons: Array<{ key: string; testId: string }>;
    };
    expect(shopCatalogs.uiSelectOptions['pm-direct-edit-op']?.map((o) => o.value)).toEqual([
      'offsetFace',
      'moveFaceTranslate',
      'moveFaceRotate',
      'deleteFace',
    ]);
    expect(shopCatalogs.uiSelectOptions['pm-direct-edit-join']?.map((o) => o.value)).toEqual([
      'intersection',
      'arc',
    ]);
    const moldIdx = shopCatalogs.uiRibbonButtons.findIndex((b) => b.key === 'moldComp');
    expect(shopCatalogs.uiRibbonButtons[moldIdx + 1]?.key).toBe('directEdit');
    expect(shopCatalogs.uiRibbonButtons[moldIdx + 1]?.testId).toBe('create-direct-edit-btn');

    const hoverHelp = JSON.parse(
      readFileSync(path.join(APP_DIR, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as { entries: Record<string, { tip?: string }> };
    expect(hoverHelp.entries['pm-mold-scale-mode']?.tip).toMatch(/gp_GTrsf/i);
    expect(hoverHelp.entries['create-direct-edit-btn']).toBeDefined();
  });
});
