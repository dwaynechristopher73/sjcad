import { describe, expect, it, vi } from 'vitest';
import type {
  DocumentEvaluation,
  EvaluatedFeature,
  KindSequenceCounters,
  M4SketchEntity,
  SketchData,
  SketchPlaneFrame,
  SketchPlaneRef,
  SketchSolveResult,
} from '@sjcad/kernel';
import {
  countTreeNodes,
  formatAssemblyInertiaReadout,
  formatAssemblyMassReadout,
  sumBomQuantities,
} from '../src/ui/assembly-panel.js';
import {
  computeReciprocalShrinkFactor,
  isReferenceDefaultShrinkPreset,
  REFERENCE_DEFAULT_SHRINK_WARNING,
  UI_CASTING_SHRINK_PRESETS,
  UI_RESIN_CHORD_PRESETS,
} from '../src/ui/shop-readiness.js';
import {
  computeDefaultDraftFeatureDraft,
  computeDefaultHoleDraft,
  computeDefaultScaleBodyDraft,
  formatHoleDroPreview,
} from '../src/ui/m34c-drafts.js';
import { computeDefaultExtrudeDraft, validateDraft } from '../src/ui/state.js';
import { computeDefaultSweepDraft, validateConstructDraft } from '../src/ui/m3-construct-drafts.js';
import {
  SketchSessionController,
  toCommitSketchData,
  type SketchSessionSnapshot,
} from '../src/sketch/sketch-session.js';
import type {
  CadWorkerClient,
  SketchSolvePreviewPayload,
  SketchSolvePreviewResult,
} from '../src/worker/cad-client.js';
import type {
  AssemblyBomRowPayload,
  AssemblyMassSummaryPayload,
  AssemblyTreeNodePayload,
} from '../src/worker/protocol.js';

const XY_PLANE: SketchPlaneRef = { kind: 'origin', plane: 'XY' };
const XY_FRAME: SketchPlaneFrame = {
  origin: [0, 0, 0],
  xAxis: [1, 0, 0],
  yAxis: [0, 1, 0],
  normal: [0, 0, 1],
};
const NO_MOD = { shiftKey: false, altKey: false } as const;
const NO_HIT = { pointId: null, entityId: null, constraintId: null } as const;

function makeCounters(): KindSequenceCounters {
  return {
    box: 2,
    cylinder: 1,
    sphere: 1,
    sketch: 3,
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
    hole: 1,
    draft: 1,
    rib: 1,
    splitBody: 1,
    scaleBody: 1,
    moveCopyBody: 1,
  };
}

function makeEvaluationWithSketches(): DocumentEvaluation {
  const box: EvaluatedFeature = {
    id: 'feat-1',
    name: 'Box 1',
    kind: 'box',
    params: { width: 20, depth: 30, height: 40, origin: [0, 0, 0] },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 24000,
    boundingBox: { min: [0, 0, 0], max: [20, 30, 40] },
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
  };
  const profileSketchData: SketchData = {
    plane: XY_PLANE,
    entities: [
      { id: 'p1', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'p2', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'p3', kind: 'point', x: 10, y: 10, construction: false },
      { id: 'p4', kind: 'point', x: 0, y: 10, construction: false },
      { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
      { id: 'l2', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
      { id: 'l3', kind: 'line', startPointId: 'p3', endPointId: 'p4', construction: false },
      { id: 'l4', kind: 'line', startPointId: 'p4', endPointId: 'p1', construction: false },
    ],
    constraints: [],
  };
  const spineSketchData: SketchData = {
    plane: { kind: 'origin', plane: 'XZ' },
    entities: [
      { id: 'sp1', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'sp2', kind: 'point', x: 0, y: 40, construction: false },
      { id: 'sl1', kind: 'line', startPointId: 'sp1', endPointId: 'sp2', construction: false },
    ],
    constraints: [],
  };
  const auxSketchData: SketchData = {
    plane: { kind: 'origin', plane: 'XZ' },
    entities: [
      { id: 'ap1', kind: 'point', x: 15, y: 0, construction: false },
      { id: 'ap2', kind: 'point', x: 20, y: 40, construction: false },
      { id: 'al1', kind: 'line', startPointId: 'ap1', endPointId: 'ap2', construction: false },
    ],
    constraints: [],
  };

  const makeSolve = (entities: SketchData['entities']): SketchSolveResult => ({
    status: 'under_constrained',
    converged: true,
    dof: 4,
    rank: 0,
    variableCount: 8,
    equationCount: 0,
    maxResidual: 0,
    iterations: 1,
    entities: [...entities],
    redundantConstraintIds: [],
    conflictingConstraintIds: [],
    underConstrainedPointIds: [],
    drivenValues: {},
  });

  const skProfile: EvaluatedFeature = {
    id: 'sk-1',
    name: 'Sketch 1',
    kind: 'sketch',
    params: profileSketchData,
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
    frame: XY_FRAME,
    solveResult: makeSolve(profileSketchData.entities),
    profiles: [
      {
        id: 'prof-1',
        outerLoop: {
          id: 'prof-1:outer',
          segments: [{ kind: 'circle', sourceEntityId: 'c1', center: [5, 5], radius: 5, ccw: true }],
          signedArea: Math.PI * 25,
          boundingBox2D: { min: [0, 0], max: [10, 10] },
        },
        holeLoops: [],
        area: Math.PI * 25,
        depth: 0,
      },
    ],
  };
  const skSpine: EvaluatedFeature = {
    id: 'sk-2',
    name: 'Spine Sketch',
    kind: 'sketch',
    params: spineSketchData,
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
    frame: { origin: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 0, 1], normal: [0, -1, 0] },
    solveResult: makeSolve(spineSketchData.entities),
    profiles: [],
  };
  const skAux: EvaluatedFeature = {
    id: 'sk-3',
    name: 'Aux Guide',
    kind: 'sketch',
    params: auxSketchData,
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 0,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
    frame: { origin: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 0, 1], normal: [0, -1, 0] },
    solveResult: makeSolve(auxSketchData.entities),
    profiles: [],
  };

  return {
    state: {
      schemaVersion: 3,
      name: 'W5UiTest',
      precisionProfile: 'machining',
      features: [
        { id: 'feat-1', name: 'Box 1', kind: 'box', params: box.params, visible: true },
        { id: 'sk-1', name: 'Sketch 1', kind: 'sketch', params: profileSketchData, visible: true },
        { id: 'sk-2', name: 'Spine Sketch', kind: 'sketch', params: spineSketchData, visible: true },
        { id: 'sk-3', name: 'Aux Guide', kind: 'sketch', params: auxSketchData, visible: true },
      ],
      rollbackFeatureId: null,
      nextFeatureSequence: 5,
      nextKindSequence: makeCounters(),
    },
    features: [box, skProfile, skSpine, skAux],
    featureCount: 4,
    visibleFeatureCount: 4,
    totalVisibleVolume: 24000,
    boundingBox: { min: [0, 0, 0], max: [20, 30, 40] },
    totalVertexCount: 0,
    totalTriangleCount: 0,
    canUndo: false,
    canRedo: false,
    lastAddedFeatureId: 'sk-3',
  };
}

function createMockSketchSession(): {
  readonly controller: SketchSessionController;
  readonly snapshots: SketchSessionSnapshot[];
} {
  const snapshots: SketchSessionSnapshot[] = [];
  const solveSketchPreview = vi.fn(
    (payload: SketchSolvePreviewPayload): Promise<SketchSolvePreviewResult | null> =>
      Promise.resolve({
        solveResult: {
          status: 'under_constrained',
          converged: true,
          dof: 4,
          rank: 0,
          variableCount: 8,
          equationCount: 0,
          maxResidual: 0,
          iterations: 1,
          entities: payload.entities.map((e) => ({ ...e })) as M4SketchEntity[],
          redundantConstraintIds: [],
          conflictingConstraintIds: [],
          underConstrainedPointIds: [],
          drivenValues: {},
        },
        profiles: [],
        durationMs: 0.3,
      }),
  );
  const client = { solveSketchPreview } as unknown as CadWorkerClient;
  const controller = new SketchSessionController(client, (s) => snapshots.push(s));
  controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');
  return { controller, snapshots };
}

describe('W5-UI: AssemblyWorkbenchPanel formatting & tree metrics', () => {
  it('formats mass/CoM/inertia and aggregates tree visibility, suppression, and BOM totals', () => {
    const mass: AssemblyMassSummaryPayload = {
      totalMassGrams: 482.75,
      volumeMm3: 178800,
      surfaceAreaMm2: 42100,
      centerOfMassMm: [12.5, -4.25, 30.125],
      inertiaDiagonalGmm2: [12045.4, 9876.2, 15432.8],
      activeInstanceCount: 14,
      uniquePartCount: 5,
    };
    expect(formatAssemblyMassReadout(mass)).toContain('482.75 g');
    expect(formatAssemblyMassReadout(mass)).toContain('(12.50, -4.25, 30.13) mm');
    expect(formatAssemblyMassReadout(mass)).toContain('14 active (5 parts)');
    expect(formatAssemblyInertiaReadout(mass)).toBe('Ixx 12045.4 · Iyy 9876.2 · Izz 15432.8 g·mm²');

    const tree: readonly AssemblyTreeNodePayload[] = [
      {
        pathKey: 'sub-a',
        parentAssemblyId: 'root',
        instanceId: 'sub-a',
        name: 'Gantry Subassembly',
        targetKind: 'subassembly',
        targetId: 'asm-gantry',
        visible: true,
        suppressed: false,
        grounded: true,
        children: [
          {
            pathKey: 'sub-a/p1',
            parentAssemblyId: 'asm-gantry',
            instanceId: 'p1',
            name: 'Carriage',
            targetKind: 'part',
            targetId: 'part-carriage',
            visible: true,
            suppressed: false,
            grounded: false,
            children: [],
          },
          {
            pathKey: 'sub-a/p2',
            parentAssemblyId: 'asm-gantry',
            instanceId: 'p2',
            name: 'Hidden Bushing',
            targetKind: 'part',
            targetId: 'part-bushing',
            visible: false,
            suppressed: false,
            grounded: false,
            children: [],
          },
        ],
      },
      {
        pathKey: 'sub-b',
        parentAssemblyId: 'root',
        instanceId: 'sub-b',
        name: 'Suppressed Sub',
        targetKind: 'subassembly',
        targetId: 'asm-sup',
        visible: true,
        suppressed: true,
        grounded: false,
        children: [
          {
            pathKey: 'sub-b/p3',
            parentAssemblyId: 'asm-sup',
            instanceId: 'p3',
            name: 'Pin',
            targetKind: 'part',
            targetId: 'part-pin',
            visible: true,
            suppressed: false,
            grounded: false,
            children: [],
          },
        ],
      },
    ];
    expect(countTreeNodes(tree)).toEqual({
      total: 5,
      visibleLeaves: 1,
      suppressedCount: 1,
    });

    const bom: readonly AssemblyBomRowPayload[] = [
      { partDefinitionId: 'p1', partNumber: 'SJ-01', name: 'Frame', materialName: 'Al', quantity: 2, unitMassGrams: 50, totalMassGrams: 100 },
      { partDefinitionId: 'p2', partNumber: 'SJ-02', name: 'Pin', materialName: 'Steel', quantity: 6, unitMassGrams: 5, totalMassGrams: 30 },
    ];
    expect(sumBomQuantities(bom)).toBe(8);
  });
});

describe('W5-UI: Hamilton OR-03 Casting Shrink, Resin Chord & OR-04 Dual mm/in DRO', () => {
  it('enforces Zero-Fabrication reference-default warnings and exact reciprocal S_total = L_cad / L_metal', () => {
    expect(UI_CASTING_SHRINK_PRESETS[0]?.id).toBe('none');
    expect(UI_CASTING_SHRINK_PRESETS[0]?.scaleFactor).toBe(1.0);
    expect(isReferenceDefaultShrinkPreset('none')).toBe(false);
    expect(isReferenceDefaultShrinkPreset('custom')).toBe(false);
    expect(isReferenceDefaultShrinkPreset('C83600')).toBe(true);
    expect(isReferenceDefaultShrinkPreset('316L')).toBe(true);
    expect(isReferenceDefaultShrinkPreset('sterling-925')).toBe(true);
    expect(REFERENCE_DEFAULT_SHRINK_WARNING).toBe(
      'Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2',
    );
    expect(UI_RESIN_CHORD_PRESETS.map((p) => p.chordToleranceMm)).toEqual([null, 0.005, 0.008, 0.012]);

    // Exact reciprocal S_total = 50 / 49.23 (NOT linear 1 + (50-49.23)/50)
    const exact = computeReciprocalShrinkFactor('50', '49.23');
    expect(exact.ok).toBe(true);
    if (exact.ok) {
      expect(exact.sTotal).toBeCloseTo(50 / 49.23, 10);
      expect(exact.sTotal).toBeGreaterThan(1 + (50 - 49.23) / 50);
    }

    // Invalid custom inputs rejected cleanly
    expect(computeReciprocalShrinkFactor('0', '49').ok).toBe(false);
    expect(computeReciprocalShrinkFactor('50', '-5').ok).toBe(false);
    expect(computeReciprocalShrinkFactor('NaN', '50').ok).toBe(false);
    expect(computeReciprocalShrinkFactor('100', '10').ok).toBe(false);
  });

  it('aligns Draft default to 2 deg, ScaleBody default to 1.0, and formats dual mm/in DRO without G-code', () => {
    const ev = makeEvaluationWithSketches();
    expect(computeDefaultDraftFeatureDraft(ev, 'feat-1').angleDeg).toBe('2');
    expect(computeDefaultScaleBodyDraft(ev, 'feat-1').factor).toBe('1.0');

    const holeDraft = {
      ...computeDefaultHoleDraft(ev, 'feat-1'),
      originX: '25.4',
      originY: '12.7',
      depth: '12.7',
      holeKind: 'counterbore' as const,
      threadEnabled: true,
      threadDesignation: 'M6' as const,
      cboreDiameter: '10',
      cboreDepth: '4',
    };
    const dro = formatHoleDroPreview(holeDraft, 'mm');
    expect(dro.callout).toContain('M6x1');
    expect(dro.callout).toContain('CBore');
    expect(dro.positionText).toContain('25.400 mm (1.0000 in)');
    expect(dro.positionText).toContain('12.700 mm (0.5000 in)');
    expect(dro.depthText).toContain('12.700 mm (0.5000 in)');
    expect(`${dro.positionText} ${dro.depthText} ${dro.callout}`).not.toMatch(/\b[GM]\d+\b/);
  });
});

describe('W5-UI: 2D Sketch Spline (controlPoint/fitPoint), G2 constraint & commit lowering', () => {
  it('draws fitPoint and controlPoint splines, handles <3 pt & Escape cancel, applies G2 & rejects incompatible G2', () => {
    const { controller } = createMockSketchSession();

    // 1. Draw an anchor line first: (0,0) -> (20,0)
    controller.setTool('line');
    controller.handlePointerDown(0, 0, 1, NO_MOD, NO_HIT);
    controller.handlePointerDown(20, 0, 1, NO_MOD, NO_HIT);
    controller.handleEscape();
    const lineId = controller.getSnapshot().entities.find((e) => e.kind === 'line')?.id;
    expect(lineId).toBeDefined();

    // 2. Fit-point spline: < 3 points warns cleanly instead of crashing
    controller.setTool('spline-fit');
    controller.handlePointerDown(20, 0, 1, NO_MOD, NO_HIT);
    controller.handlePointerDown(35, 15, 1, NO_MOD, NO_HIT);
    expect(controller.commitActiveSpline()).toBe(false);
    expect(controller.getSnapshot().statusMessage?.text).toContain('at least 3');

    // Add 3rd & 4th points and commit
    controller.handlePointerDown(50, -5, 1, NO_MOD, NO_HIT);
    controller.handlePointerDown(70, 10, 1, NO_MOD, NO_HIT);
    expect(controller.commitActiveSpline()).toBe(true);

    const snapAfterFit = controller.getSnapshot();
    const fitSpline = snapAfterFit.entities.find((e) => e.kind === 'spline');
    expect(fitSpline).toBeDefined();
    if (fitSpline?.kind === 'spline') {
      expect(fitSpline.mode).toBe('fitPoint');
      expect((fitSpline.fitPointIds ?? fitSpline.controlPointIds ?? []).length).toBeGreaterThanOrEqual(4);
    }

    // 3. Control-point spline + Escape cancel leaves entity count unchanged
    const countBeforeCancel = controller.getSnapshot().entities.length;
    controller.setTool('spline-control');
    controller.handlePointerDown(0, 30, 1, NO_MOD, NO_HIT);
    controller.handlePointerDown(20, 45, 1, NO_MOD, NO_HIT);
    controller.handleEscape();
    expect(controller.getSnapshot().entities.length).toBe(countBeforeCancel);

    // 4. Apply valid G2 constraint on spline + line
    controller.setTool('select');
    controller.handlePointerDown(35, 10, 1, NO_MOD, { pointId: null, entityId: fitSpline!.id, constraintId: null });
    controller.handlePointerDown(10, 0, 1, { shiftKey: true, altKey: false }, { pointId: null, entityId: lineId!, constraintId: null });
    expect(controller.applyConstraint('g2')).toBe(true);
    expect(controller.getSnapshot().constraints.some((c) => c.kind === 'g2')).toBe(true);

    // 5. Incompatible G2 (only 1 line selected) shows explicit non-crashing warning
    controller.handlePointerDown(10, 0, 1, NO_MOD, { pointId: null, entityId: lineId!, constraintId: null });
    expect(controller.applyConstraint('g2')).toBe(false);
    expect(controller.getSnapshot().statusMessage?.text).toContain('G2');

    // 6. toCommitSketchData lowers SketchSplineEntity via discretizeSketchSpline2D & strips 'g2'
    const commitData = toCommitSketchData(
      {
        plane: XY_PLANE,
        entities: controller.getSnapshot().entities,
        constraints: controller.getSnapshot().constraints,
      },
      'machining',
    );
    expect(commitData.entities.every((e) => (e as M4SketchEntity).kind !== 'spline')).toBe(true);
    expect(commitData.constraints.every((c) => (c.kind as string) !== 'g2')).toBe(true);
    expect(commitData.entities.filter((e) => e.kind === 'line').length).toBeGreaterThan(4);
  });
});

describe('W5-UI: Widened M3.4c Extrude & Sweep PropertyManager Draft Validation', () => {
  it('validates upToFace, upToNext, offsetFromFace, taperAngleDeg and thinFeature with edge traps', () => {
    const ev = makeEvaluationWithSketches();
    const base = computeDefaultExtrudeDraft(ev, 'sk-1', 'mm');

    // upToNext valid
    const upToNext = validateDraft({ ...base, extentKind: 'upToNext', operation: 'join' }, ev, 'mm');
    expect(upToNext.ok).toBe(true);
    if (upToNext.ok && upToNext.input.kind === 'extrude') {
      expect(upToNext.input.params.extent.kind).toBe('upToNext');
    }

    // upToFace without picked face fails cleanly; with picked face succeeds
    expect(validateDraft({ ...base, extentKind: 'upToFace', extentFace: null }, ev, 'mm').ok).toBe(false);
    const face = {
      faceIndex: 1,
      topoTag: 'feat-1:f:1',
      normalHint: [0, 0, 1] as const,
      centroidHint: [10, 15, 40] as const,
    };
    const upToFace = validateDraft(
      { ...base, extentKind: 'upToFace', extentFaceSourceFeatureId: 'feat-1', extentFace: face },
      ev,
      'mm',
    );
    expect(upToFace.ok).toBe(true);
    if (upToFace.ok && upToFace.input.kind === 'extrude') {
      expect(upToFace.input.params.extent.kind).toBe('upToFace');
    }

    // offsetFromFace valid
    const offFace = validateDraft(
      {
        ...base,
        extentKind: 'offsetFromFace',
        extentFaceSourceFeatureId: 'feat-1',
        extentFace: face,
        offsetMm: '-2.5',
      },
      ev,
      'mm',
    );
    expect(offFace.ok).toBe(true);
    if (offFace.ok && offFace.input.kind === 'extrude') {
      expect(offFace.input.params.extent).toMatchObject({ kind: 'offsetFromFace', offsetMm: -2.5 });
    }

    // Taper & thinFeature valid + edge traps (|angle| >= 85 deg, wallThickness <= 0)
    expect(validateDraft({ ...base, taperAngleDeg: '85' }, ev, 'mm').ok).toBe(false);
    expect(validateDraft({ ...base, taperAngleDeg: '-90' }, ev, 'mm').ok).toBe(false);
    expect(validateDraft({ ...base, thinEnabled: true, thinWallThickness: '0' }, ev, 'mm').ok).toBe(false);
    const taperedThin = validateDraft(
      {
        ...base,
        taperAngleDeg: '5',
        thinEnabled: true,
        thinWallThickness: '2',
        thinSide: 'inward',
        thinJoinType: 'arc',
      },
      ev,
      'mm',
    );
    expect(taperedThin.ok).toBe(true);
    if (taperedThin.ok && taperedThin.input.kind === 'extrude') {
      expect(taperedThin.input.params.taperAngleRad).toBeCloseTo((5 * Math.PI) / 180, 10);
      expect(taperedThin.input.params.thinFeature).toEqual({
        wallThicknessMm: 2,
        side: 'inward',
        joinType: 'arc',
      });
    }
  });

  it('validates widened Sweep auxiliary spine, guideContact, curvilinearEquivalence (default false) and twistAngleRad', () => {
    const ev = makeEvaluationWithSketches();
    const base = computeDefaultSweepDraft(ev, 'sk-1');
    expect(base.curvilinearEquivalence).toBe(false);

    // auxiliary mode without auxSpine fails cleanly
    expect(
      validateConstructDraft(
        {
          ...base,
          profileSketchFeatureId: 'sk-1',
          spineSketchFeatureId: 'sk-2',
          mode: 'auxiliary',
          auxSpineSketchFeatureId: '',
        },
        ev,
        'mm',
      ).ok,
    ).toBe(false);

    const validAux = validateConstructDraft(
      {
        ...base,
        profileSketchFeatureId: 'sk-1',
        spineSketchFeatureId: 'sk-2',
        mode: 'auxiliary',
        auxSpineSketchFeatureId: 'sk-3',
        guideContact: 'contact',
        curvilinearEquivalence: false,
        twistAngleDeg: '45',
      },
      ev,
      'mm',
    );
    expect(validAux.ok).toBe(true);
    if (validAux.ok && validAux.input.kind === 'sweep') {
      expect(validAux.input.params.mode).toBe('auxiliary');
      expect(validAux.input.params.auxSpine).toEqual({ kind: 'sketchEntities', sketchFeatureId: 'sk-3' });
      expect(validAux.input.params.guideContact).toBe('contact');
      expect(validAux.input.params.curvilinearEquivalence).toBeUndefined();
      expect(validAux.input.params.twistAngleRad).toBeCloseTo(Math.PI / 4, 10);
    }

    const withCurvilinear = validateConstructDraft(
      {
        ...base,
        profileSketchFeatureId: 'sk-1',
        spineSketchFeatureId: 'sk-2',
        mode: 'auxiliary',
        auxSpineSketchFeatureId: 'sk-3',
        curvilinearEquivalence: true,
      },
      ev,
      'mm',
    );
    expect(withCurvilinear.ok).toBe(true);
    if (withCurvilinear.ok && withCurvilinear.input.kind === 'sweep') {
      expect(withCurvilinear.input.params.curvilinearEquivalence).toBe(true);
    }
  });
});
