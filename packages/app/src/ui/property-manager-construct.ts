import type {
  BooleanOperationKind,
  CircularPatternSpacing,
  DisplayUnit,
  DocumentEvaluation,
  EvaluatedFeature,
  FeatureId,
  PatternMode,
  SweepGuideContactKind,
  SweepModeKind,
  SweepSpineRef,
  SweepTransitionKind,
  TopoEdgeSelector,
  TopoFaceSelector,
} from '@sjcad/kernel';
import { formatLength } from '@sjcad/kernel/precision';
import { createEl, createIcon } from './dom.js';
import {
  buildNamedEntityOptions,
  createPmCheckboxRow as buildCheckboxRow,
  createPmGroup,
  createPmInputRow as buildInputRow,
  createPmSelectRow as buildSelectRow,
  populateSelectOptions as populateSelect,
  syncInputValue as syncInput,
  type SelectOptionItem as SelectOption,
  getUiSelectOptions,
} from './panel-helpers.js';
import {
  displayUnitLabel,
  listActiveDatumAxes,
  listActiveSketch3DFeatures,
  listActiveSolidFeatures,
  listPlaneRefChoices,
  listSketchFeatures,
  listUpstreamSolidFeatures,
  type AxisDirPreset,
  type CircularAxisChoice,
  type CircularPatternDraft,
  type ConstructDraft,
  type DatumAxisDraft,
  type DatumAxisDraftMode,
  type DatumPlaneDraft,
  type DatumPlaneDraftMode,
  type FeatureDraft,
  type LinearPatternDraft,
  type LoftDraft,
  type MirrorDraft,
  type PlaneRefChoice,
  type Sketch3DDraft,
  type Sketch3DEntityKind,
  type SweepDraft,
  type SweepLawDraftKind,
} from './state.js';

export interface ConstructPmHost {
  readonly container: HTMLDivElement;
  readonly getDraft: () => FeatureDraft | null;
  readonly emitDraft: (draft: FeatureDraft) => void;
  readonly getEvaluation: () => DocumentEvaluation | null;
  readonly getEditingFeatureId: () => FeatureId | null;
  readonly getDisplayUnit: () => DisplayUnit;
}

interface Vec3Controls {
  readonly wrap: HTMLDivElement;
  readonly x: HTMLInputElement;
  readonly y: HTMLInputElement;
  readonly z: HTMLInputElement;
  readonly unitEl: HTMLSpanElement | null;
}

interface PlanarFacePickerControls {
  readonly box: HTMLDivElement;
  readonly targetSelect: HTMLSelectElement;
  readonly pickBtn: HTMLButtonElement;
  readonly chipEl: HTMLDivElement;
}

function buildVec3Row(
  label: string,
  values: readonly [string, string, string],
  testIds: readonly [string, string, string],
  onChange: (axis: 0 | 1 | 2, value: string) => void,
  unit?: string,
): Vec3Controls {
  const makeCell = (axisLabel: string, value: string, testId: string, axis: 0 | 1 | 2) => {
    const input = createEl('input', {
      className: 'pm-input pm-vec3-input',
      testId,
      attrs: {
        type: 'number',
        step: 'any',
        inputmode: 'decimal',
        'aria-label': `${label} ${axisLabel}`,
      },
    });
    input.value = value;
    input.addEventListener('input', () => onChange(axis, input.value));
    const cell = createEl(
      'label',
      { className: 'pm-vec3-cell' },
      createEl('span', { className: 'pm-vec3-axis', text: axisLabel }),
      input,
    );
    return { cell, input };
  };
  const cx = makeCell('X', values[0], testIds[0], 0);
  const cy = makeCell('Y', values[1], testIds[1], 1);
  const cz = makeCell('Z', values[2], testIds[2], 2);

  let unitEl: HTMLSpanElement | null = null;
  const header = createEl(
    'div',
    { className: 'pm-vec3-header' },
    createEl('span', { className: 'pm-field-label', text: label }),
  );
  if (unit !== undefined) {
    unitEl = createEl('span', { className: 'pm-vec3-unit', text: unit });
    header.append(unitEl);
  }
  const grid = createEl('div', { className: 'pm-vec3-grid' }, cx.cell, cy.cell, cz.cell);
  const wrap = createEl('div', { className: 'pm-vec3-row' }, header, grid);
  return { wrap, x: cx.input, y: cy.input, z: cz.input, unitEl };
}

function buildPlanarFacePicker(
  prefix: string,
  onTargetChange: (featureId: FeatureId) => void,
  onTogglePick: () => void,
): PlanarFacePickerControls {
  const targetRow = buildSelectRow('Face Body', `${prefix}-face-target`, onTargetChange);
  const pickBtn = createEl('button', {
    className: 'pm-ref-face-btn',
    text: 'Pick Planar Face',
    testId: `${prefix}-face-pick`,
    attrs: { type: 'button' },
  });
  pickBtn.addEventListener('click', onTogglePick);
  const chipEl = createEl('div', {
    className: 'pm-ref-face-chip',
    testId: `${prefix}-face-chip`,
  });
  const box = createEl(
    'div',
    { className: 'pm-ref-face-section' },
    targetRow.row,
    createEl(
      'div',
      { className: 'pm-ref-face-row' },
      createEl('span', { className: 'pm-field-label', text: '3D Face' }),
      pickBtn,
    ),
    chipEl,
  );
  return { box, targetSelect: targetRow.select, pickBtn, chipEl };
}

function syncFaceChip(
  chipEl: HTMLDivElement,
  face: TopoFaceSelector | null,
  emptyText: string,
  onClear?: () => void,
): void {
  chipEl.replaceChildren();
  if (face !== null) {
    chipEl.dataset['assigned'] = 'true';
    const meta = face.areaHint !== undefined ? ` (${face.areaHint.toFixed(1)} mm²)` : '';
    chipEl.append(
      createEl('span', {
        className: 'pm-topo-chip-label',
        text: `Face #${String(face.faceIndex)}${meta}`,
      }),
    );
    if (onClear !== undefined) {
      const clearBtn = createEl(
        'button',
        {
          className: 'pm-topo-chip-remove',
          title: 'Clear picked face',
          attrs: { type: 'button', 'aria-label': 'Clear picked face' },
        },
        createIcon('close', 12),
      );
      clearBtn.addEventListener('click', onClear);
      chipEl.append(clearBtn);
    }
  } else {
    chipEl.dataset['assigned'] = 'false';
    chipEl.append(createEl('span', { className: 'pm-ref-face-auto', text: emptyText }));
  }
}

function renderEdgeList(
  container: HTMLDivElement,
  edges: readonly TopoEdgeSelector[],
  unit: DisplayUnit,
  emptyText: string,
  onRemove: (edgeIndex: number) => void,
): void {
  container.replaceChildren();
  if (edges.length === 0) {
    container.append(createEl('div', { className: 'pm-topo-empty', text: emptyText }));
    return;
  }
  for (const edge of edges) {
    const metaText =
      edge.lengthHint !== undefined
        ? formatLength(edge.lengthHint, unit)
        : edge.topoTag ?? '';
    const removeBtn = createEl(
      'button',
      {
        className: 'pm-topo-chip-remove',
        title: `Remove Edge #${String(edge.edgeIndex)}`,
        testId: `pm-edge-chip-remove-${String(edge.edgeIndex)}`,
        attrs: { type: 'button', 'aria-label': `Remove edge ${String(edge.edgeIndex)}` },
      },
      createIcon('close', 12),
    );
    removeBtn.addEventListener('click', () => onRemove(edge.edgeIndex));
    const chip = createEl(
      'div',
      {
        className: 'pm-topo-chip pm-edge-chip',
        testId: `pm-edge-chip-${String(edge.edgeIndex)}`,
        dataset: { edgeIndex: String(edge.edgeIndex) },
      },
      createEl(
        'span',
        { className: 'pm-topo-chip-main' },
        createEl('span', {
          className: 'pm-topo-chip-label',
          text: `Edge #${String(edge.edgeIndex)}`,
        }),
        metaText.length > 0
          ? createEl('span', { className: 'pm-topo-chip-meta', text: metaText })
          : null,
      ),
      removeBtn,
    );
    container.append(chip);
  }
}

const getDirPresetOptions = (): readonly SelectOption[] => getUiSelectOptions('pmc-opts-13');

const getPatternModeOptions = (): readonly SelectOption[] => getUiSelectOptions('pmc-opts-14');

const getBooleanOpOptions = (): readonly SelectOption[] => getUiSelectOptions('pm-opts-1');

interface DatumPlaneControls {
  readonly modeSelect: HTMLSelectElement;
  readonly offsetSection: HTMLFieldSetElement;
  readonly baseSelect: HTMLSelectElement;
  readonly baseFacePicker: PlanarFacePickerControls;
  readonly offsetInput: HTMLInputElement;
  readonly offsetUnit: HTMLSpanElement;
  readonly flipCheckbox: HTMLInputElement;
  readonly pointsSection: HTMLFieldSetElement;
  readonly p1: Vec3Controls;
  readonly p2: Vec3Controls;
  readonly p3: Vec3Controls;
  readonly midSection: HTMLFieldSetElement;
  readonly planeASelect: HTMLSelectElement;
  readonly planeAFacePicker: PlanarFacePickerControls;
  readonly planeBSelect: HTMLSelectElement;
  readonly planeBFacePicker: PlanarFacePickerControls;
  readonly edgeSection: HTMLFieldSetElement;
  readonly edgeTargetSelect: HTMLSelectElement;
  readonly edgeList: HTMLDivElement;
  readonly edgeParamInput: HTMLInputElement;
}

interface DatumAxisControls {
  readonly modeSelect: HTMLSelectElement;
  readonly twoPointsSection: HTMLFieldSetElement;
  readonly startVec: Vec3Controls;
  readonly endVec: Vec3Controls;
  readonly cylinderSection: HTMLFieldSetElement;
  readonly faceTargetSelect: HTMLSelectElement;
  readonly faceLabelEl: HTMLDivElement;
  readonly planesSection: HTMLFieldSetElement;
  readonly planeASelect: HTMLSelectElement;
  readonly planeAFacePicker: PlanarFacePickerControls;
  readonly planeBSelect: HTMLSelectElement;
  readonly planeBFacePicker: PlanarFacePickerControls;
}

interface MirrorControls {
  readonly targetSelect: HTMLSelectElement;
  readonly planeSelect: HTMLSelectElement;
  readonly planeFacePicker: PlanarFacePickerControls;
  readonly keepOriginalCheckbox: HTMLInputElement;
  readonly operationSelect: HTMLSelectElement;
}

interface LinearPatternControls {
  readonly targetSelect: HTMLSelectElement;
  readonly dir1Select: HTMLSelectElement;
  readonly dir1Vec: Vec3Controls;
  readonly spacing1Input: HTMLInputElement;
  readonly spacing1Unit: HTMLSpanElement;
  readonly count1Input: HTMLInputElement;
  readonly enableDir2Checkbox: HTMLInputElement;
  readonly dir2Box: HTMLDivElement;
  readonly dir2Select: HTMLSelectElement;
  readonly dir2Vec: Vec3Controls;
  readonly spacing2Input: HTMLInputElement;
  readonly spacing2Unit: HTMLSpanElement;
  readonly count2Input: HTMLInputElement;
  readonly modeSelect: HTMLSelectElement;
  readonly includeSeedCheckbox: HTMLInputElement;
}

interface CircularPatternControls {
  readonly targetSelect: HTMLSelectElement;
  readonly axisSelect: HTMLSelectElement;
  readonly customAxisBox: HTMLDivElement;
  readonly originVec: Vec3Controls;
  readonly dirVec: Vec3Controls;
  readonly countInput: HTMLInputElement;
  readonly spacingSelect: HTMLSelectElement;
  readonly angleField: HTMLLabelElement;
  readonly angleInput: HTMLInputElement;
  readonly modeSelect: HTMLSelectElement;
  readonly includeSeedCheckbox: HTMLInputElement;
}

interface LoftControls {
  readonly sectionList: HTMLDivElement;
  readonly ruledCheckbox: HTMLInputElement;
  readonly solidCheckbox: HTMLInputElement;
  readonly operationSelect: HTMLSelectElement;
  readonly targetField: HTMLLabelElement;
  readonly targetSelect: HTMLSelectElement;
}

interface SweepControls {
  readonly profileSketchSelect: HTMLSelectElement;
  readonly profileIdSelect: HTMLSelectElement;
  readonly spineKindSelect: HTMLSelectElement;
  readonly spineSketchField: HTMLLabelElement;
  readonly spineSketchSelect: HTMLSelectElement;
  readonly spineSketch3DField: HTMLLabelElement;
  readonly spineSketch3DSelect: HTMLSelectElement;
  readonly spineEdgesBox: HTMLDivElement;
  readonly spineTargetSelect: HTMLSelectElement;
  readonly spineEdgesList: HTMLDivElement;
  readonly modeSelect: HTMLSelectElement;
  readonly upVec: Vec3Controls;
  readonly transitionSelect: HTMLSelectElement;
  readonly lawSelect: HTMLSelectElement;
  readonly lawStartField: HTMLLabelElement;
  readonly lawStartInput: HTMLInputElement;
  readonly lawEndField: HTMLLabelElement;
  readonly lawEndInput: HTMLInputElement;
  readonly operationSelect: HTMLSelectElement;
  readonly targetField: HTMLLabelElement;
  readonly targetSelect: HTMLSelectElement;
  readonly auxSpineSelect: HTMLSelectElement;
  readonly guideContactSelect: HTMLSelectElement;
  readonly curvilinearCheckbox: HTMLInputElement;
  readonly twistInput: HTMLInputElement;
}

interface Sketch3DPointRowControls {
  readonly x: HTMLInputElement;
  readonly y: HTMLInputElement;
  readonly z: HTMLInputElement;
  readonly removeBtn: HTMLButtonElement;
}

interface Sketch3DControls {
  readonly entityKindSelect: HTMLSelectElement;
  readonly closedRow: HTMLLabelElement;
  readonly closedCheckbox: HTMLInputElement;
  readonly constructionCheckbox: HTMLInputElement;
  readonly pointsGroup: HTMLFieldSetElement;
  readonly pointsUnitEl: HTMLSpanElement;
  readonly pointsList: HTMLDivElement;
  readonly addPointBtn: HTMLButtonElement;
  pointRows: Sketch3DPointRowControls[];
  renderedSignature: string;
  readonly helixGroup: HTMLFieldSetElement;
  readonly originVec: Vec3Controls;
  readonly axisVec: Vec3Controls;
  readonly pitchInput: HTMLInputElement;
  readonly pitchUnit: HTMLSpanElement | null;
  readonly heightInput: HTMLInputElement;
  readonly heightUnit: HTMLSpanElement | null;
  readonly radiusInput: HTMLInputElement;
  readonly radiusUnit: HTMLSpanElement | null;
  readonly leftHandedCheckbox: HTMLInputElement;
  readonly faceGroup: HTMLFieldSetElement;
  readonly facePicker: PlanarFacePickerControls;
}

export class ConstructPropertyManagerController {
  readonly #host: ConstructPmHost;
  #datumPlane: DatumPlaneControls | null = null;
  #datumAxis: DatumAxisControls | null = null;
  #mirror: MirrorControls | null = null;
  #linearPattern: LinearPatternControls | null = null;
  #circularPattern: CircularPatternControls | null = null;
  #loft: LoftControls | null = null;
  #sweep: SweepControls | null = null;
  #sketch3d: Sketch3DControls | null = null;

  constructor(host: ConstructPmHost) {
    this.#host = host;
  }

  reset(): void {
    this.#datumPlane = null;
    this.#datumAxis = null;
    this.#mirror = null;
    this.#linearPattern = null;
    this.#circularPattern = null;
    this.#loft = null;
    this.#sweep = null;
    this.#sketch3d = null;
  }

  #listSolidOptions(includeIds: readonly FeatureId[] = []): readonly SelectOption[] {
    const evalDoc = this.#host.getEvaluation();
    const editingId = this.#host.getEditingFeatureId();
    const active = listActiveSolidFeatures(evalDoc, editingId);
    const upstream = listUpstreamSolidFeatures(evalDoc, editingId);
    const candidates: EvaluatedFeature[] = [...active];
    for (const id of includeIds) {
      if (id.length === 0 || candidates.some((s) => s.id === id)) continue;
      const match = upstream.find((s) => s.id === id);
      if (match !== undefined) candidates.push(match);
    }
    return buildNamedEntityOptions(candidates, 'No solid bodies available');
  }

  #makeNameGroup(name: string, kind: ConstructDraft['kind']): HTMLFieldSetElement {
    const nameRow = buildInputRow(
      'Name',
      name,
      'pm-input-name',
      (v) => {
        const cur = this.#host.getDraft();
        if (cur?.kind === kind) {
          this.#host.emitDraft({ ...cur, name: v });
        }
      },
      undefined,
      true,
    );
    return createPmGroup('FEATURE',
      nameRow.row,
    );
  }

  build(draft: ConstructDraft): void {
    this.reset();
    switch (draft.kind) {
      case 'datumPlane':
        this.#buildDatumPlane(draft);
        return;
      case 'datumAxis':
        this.#buildDatumAxis(draft);
        return;
      case 'mirror':
        this.#buildMirror(draft);
        return;
      case 'linearPattern':
        this.#buildLinearPattern(draft);
        return;
      case 'circularPattern':
        this.#buildCircularPattern(draft);
        return;
      case 'loft':
        this.#buildLoft(draft);
        return;
      case 'sweep':
        this.#buildSweep(draft);
        return;
      case 'sketch3d':
        this.#buildSketch3D(draft);
        return;
    }
  }

  sync(draft: ConstructDraft): void {
    switch (draft.kind) {
      case 'datumPlane':
        this.#syncDatumPlane(draft);
        return;
      case 'datumAxis':
        this.#syncDatumAxis(draft);
        return;
      case 'mirror':
        this.#syncMirror(draft);
        return;
      case 'linearPattern':
        this.#syncLinearPattern(draft);
        return;
      case 'circularPattern':
        this.#syncCircularPattern(draft);
        return;
      case 'loft':
        this.#syncLoft(draft);
        return;
      case 'sweep':
        this.#syncSweep(draft);
        return;
      case 'sketch3d':
        this.#syncSketch3D(draft);
        return;
    }
  }

  // ==================== 1. DATUM PLANE ====================
  #buildDatumPlane(draft: DatumPlaneDraft): void {
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    const update = (fn: (cur: DatumPlaneDraft) => DatumPlaneDraft): void => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'datumPlane') this.#host.emitDraft(fn(cur));
    };

    const modeRow = buildSelectRow('Method', 'pm-datum-plane-mode', (val) =>
      update((c) => ({ ...c, mode: val as DatumPlaneDraftMode, pickingFaceSlot: 'none' })),
    );
    const modeGroup = createPmGroup('CONSTRUCTION METHOD',
      modeRow.row,
    );

    // Offset from Plane
    const baseRow = buildSelectRow('Base Plane', 'pm-datum-plane-base', (val) =>
      update((c) => ({
        ...c,
        basePlaneChoice: val as PlaneRefChoice,
        pickingFaceSlot: val === 'planarFace' ? 'base' : 'none',
      })),
    );
    const baseFacePicker = buildPlanarFacePicker(
      'pm-datum-plane-base',
      (id) => update((c) => ({ ...c, baseFaceSourceFeatureId: id, baseFace: null })),
      () =>
        update((c) => ({
          ...c,
          pickingFaceSlot: c.pickingFaceSlot === 'base' ? 'none' : 'base',
        })),
    );
    const offsetRow = buildInputRow(
      'Offset',
      draft.offset,
      'pm-datum-plane-offset',
      (v) => update((c) => ({ ...c, offset: v })),
      unit,
    );
    const flipRow = buildCheckboxRow(
      'Flip normal direction',
      draft.flipNormal,
      'pm-datum-plane-flip',
      (checked) => update((c) => ({ ...c, flipNormal: checked })),
    );
    const offsetSection = createPmGroup('OFFSET FROM PLANE',
      baseRow.row,
      baseFacePicker.box,
      offsetRow.row,
      flipRow.row,
    );

    // Through Three Points
    const p1 = buildVec3Row(
      'Point 1',
      [draft.p1x, draft.p1y, draft.p1z],
      ['pm-datum-plane-p1x', 'pm-datum-plane-p1y', 'pm-datum-plane-p1z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, p1x: v } : axis === 1 ? { ...c, p1y: v } : { ...c, p1z: v },
        ),
      unit,
    );
    const p2 = buildVec3Row(
      'Point 2',
      [draft.p2x, draft.p2y, draft.p2z],
      ['pm-datum-plane-p2x', 'pm-datum-plane-p2y', 'pm-datum-plane-p2z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, p2x: v } : axis === 1 ? { ...c, p2y: v } : { ...c, p2z: v },
        ),
      unit,
    );
    const p3 = buildVec3Row(
      'Point 3',
      [draft.p3x, draft.p3y, draft.p3z],
      ['pm-datum-plane-p3x', 'pm-datum-plane-p3y', 'pm-datum-plane-p3z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, p3x: v } : axis === 1 ? { ...c, p3y: v } : { ...c, p3z: v },
        ),
      unit,
    );
    const pointsSection = createPmGroup('THREE NON-COLLINEAR POINTS',
      p1.wrap,
      p2.wrap,
      p3.wrap,
    );

    // Mid-Plane
    const planeARow = buildSelectRow('Plane A', 'pm-datum-plane-plane-a', (val) =>
      update((c) => ({
        ...c,
        planeAChoice: val as PlaneRefChoice,
        pickingFaceSlot: val === 'planarFace' ? 'planeA' : c.pickingFaceSlot === 'planeA' ? 'none' : c.pickingFaceSlot,
      })),
    );
    const planeAFacePicker = buildPlanarFacePicker(
      'pm-datum-plane-plane-a',
      (id) => update((c) => ({ ...c, planeAFaceSourceFeatureId: id, planeAFace: null })),
      () =>
        update((c) => ({
          ...c,
          pickingFaceSlot: c.pickingFaceSlot === 'planeA' ? 'none' : 'planeA',
        })),
    );
    const planeBRow = buildSelectRow('Plane B', 'pm-datum-plane-plane-b', (val) =>
      update((c) => ({
        ...c,
        planeBChoice: val as PlaneRefChoice,
        pickingFaceSlot: val === 'planarFace' ? 'planeB' : c.pickingFaceSlot === 'planeB' ? 'none' : c.pickingFaceSlot,
      })),
    );
    const planeBFacePicker = buildPlanarFacePicker(
      'pm-datum-plane-plane-b',
      (id) => update((c) => ({ ...c, planeBFaceSourceFeatureId: id, planeBFace: null })),
      () =>
        update((c) => ({
          ...c,
          pickingFaceSlot: c.pickingFaceSlot === 'planeB' ? 'none' : 'planeB',
        })),
    );
    const midSection = createPmGroup('MID-PLANE REFERENCES',
      planeARow.row,
      planeAFacePicker.box,
      planeBRow.row,
      planeBFacePicker.box,
    );

    // Normal to Edge at Param
    const edgeTargetRow = buildSelectRow('Target Solid', 'pm-datum-plane-edge-target', (val) =>
      update((c) => ({ ...c, edgeSourceFeatureId: val, edge: null })),
    );
    const edgeList = createEl('div', {
      className: 'pm-topo-list',
      testId: 'pm-datum-plane-edge-list',
    });
    const edgeParamRow = buildInputRow(
      'Param [0..1]',
      draft.normalizedParam,
      'pm-datum-plane-edge-param',
      (v) => update((c) => ({ ...c, normalizedParam: v })),
    );
    const edgeSection = createPmGroup('NORMAL TO EDGE',
      edgeTargetRow.row,
      createEl(
        'div',
        { className: 'pm-pick-pill', dataset: { mode: 'edge' } },
        createEl('span', { className: 'pm-pick-dot' }),
        createEl('span', { className: 'pm-pick-text', text: '3D Edge Pick (click 1 edge)' }),
      ),
      edgeList,
      edgeParamRow.row,
    );

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'datumPlane'),
      modeGroup,
      offsetSection,
      pointsSection,
      midSection,
      edgeSection,
    );

    this.#datumPlane = {
      modeSelect: modeRow.select,
      offsetSection,
      baseSelect: baseRow.select,
      baseFacePicker,
      offsetInput: offsetRow.input,
      offsetUnit: offsetRow.unitEl!,
      flipCheckbox: flipRow.input,
      pointsSection,
      p1,
      p2,
      p3,
      midSection,
      planeASelect: planeARow.select,
      planeAFacePicker,
      planeBSelect: planeBRow.select,
      planeBFacePicker,
      edgeSection,
      edgeTargetSelect: edgeTargetRow.select,
      edgeList,
      edgeParamInput: edgeParamRow.input,
    };
  }

  #syncDatumPlane(draft: DatumPlaneDraft): void {
    const c = this.#datumPlane;
    if (c === null) return;
    const evalDoc = this.#host.getEvaluation();
    const editingId = this.#host.getEditingFeatureId();
    const unit = displayUnitLabel(this.#host.getDisplayUnit());

    populateSelect(
      c.modeSelect,
      getUiSelectOptions('pmc-opts-15'),
      draft.mode,
    );

    c.offsetSection.hidden = draft.mode !== 'offsetFromPlane';
    c.pointsSection.hidden = draft.mode !== 'throughThreePoints';
    c.midSection.hidden = draft.mode !== 'midPlane';
    c.edgeSection.hidden = draft.mode !== 'normalToEdgeAtParam';

    const planeChoices = listPlaneRefChoices(evalDoc, editingId);
    const solidOpts = this.#listSolidOptions([
      draft.baseFaceSourceFeatureId,
      draft.planeAFaceSourceFeatureId,
      draft.planeBFaceSourceFeatureId,
      draft.edgeSourceFeatureId,
    ]);

    populateSelect(c.baseSelect, planeChoices, draft.basePlaneChoice);
    c.baseFacePicker.box.hidden = draft.basePlaneChoice !== 'planarFace';
    populateSelect(c.baseFacePicker.targetSelect, solidOpts, draft.baseFaceSourceFeatureId);
    const pickingBase = draft.pickingFaceSlot === 'base';
    c.baseFacePicker.pickBtn.dataset['active'] = String(pickingBase);
    c.baseFacePicker.pickBtn.textContent = pickingBase ? 'Picking Face…' : 'Pick Planar Face';
    syncFaceChip(c.baseFacePicker.chipEl, draft.baseFace, 'Click a planar face in 3D', () => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'datumPlane') this.#host.emitDraft({ ...cur, baseFace: null });
    });

    c.offsetUnit.textContent = unit;
    syncInput(c.offsetInput, draft.offset);
    c.flipCheckbox.checked = draft.flipNormal;

    for (const [vec, vals] of [
      [c.p1, [draft.p1x, draft.p1y, draft.p1z]],
      [c.p2, [draft.p2x, draft.p2y, draft.p2z]],
      [c.p3, [draft.p3x, draft.p3y, draft.p3z]],
    ] as const) {
      if (vec.unitEl !== null) vec.unitEl.textContent = unit;
      syncInput(vec.x, vals[0]);
      syncInput(vec.y, vals[1]);
      syncInput(vec.z, vals[2]);
    }

    populateSelect(c.planeASelect, planeChoices, draft.planeAChoice);
    c.planeAFacePicker.box.hidden = draft.planeAChoice !== 'planarFace';
    populateSelect(c.planeAFacePicker.targetSelect, solidOpts, draft.planeAFaceSourceFeatureId);
    const pickingA = draft.pickingFaceSlot === 'planeA';
    c.planeAFacePicker.pickBtn.dataset['active'] = String(pickingA);
    c.planeAFacePicker.pickBtn.textContent = pickingA ? 'Picking Face A…' : 'Pick Face A';
    syncFaceChip(c.planeAFacePicker.chipEl, draft.planeAFace, 'Click Plane A face in 3D', () => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'datumPlane') this.#host.emitDraft({ ...cur, planeAFace: null });
    });

    populateSelect(c.planeBSelect, planeChoices, draft.planeBChoice);
    c.planeBFacePicker.box.hidden = draft.planeBChoice !== 'planarFace';
    populateSelect(c.planeBFacePicker.targetSelect, solidOpts, draft.planeBFaceSourceFeatureId);
    const pickingB = draft.pickingFaceSlot === 'planeB';
    c.planeBFacePicker.pickBtn.dataset['active'] = String(pickingB);
    c.planeBFacePicker.pickBtn.textContent = pickingB ? 'Picking Face B…' : 'Pick Face B';
    syncFaceChip(c.planeBFacePicker.chipEl, draft.planeBFace, 'Click Plane B face in 3D', () => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'datumPlane') this.#host.emitDraft({ ...cur, planeBFace: null });
    });

    populateSelect(c.edgeTargetSelect, solidOpts, draft.edgeSourceFeatureId);
    renderEdgeList(
      c.edgeList,
      draft.edge !== null ? [draft.edge] : [],
      this.#host.getDisplayUnit(),
      'No edge selected — click an edge on the target solid in 3D.',
      () => {
        const cur = this.#host.getDraft();
        if (cur?.kind === 'datumPlane') this.#host.emitDraft({ ...cur, edge: null });
      },
    );
    syncInput(c.edgeParamInput, draft.normalizedParam);
  }

  // ==================== 2. DATUM AXIS ====================
  #buildDatumAxis(draft: DatumAxisDraft): void {
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    const update = (fn: (cur: DatumAxisDraft) => DatumAxisDraft): void => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'datumAxis') this.#host.emitDraft(fn(cur));
    };

    const modeRow = buildSelectRow('Method', 'pm-datum-axis-mode', (val) =>
      update((c) => ({
        ...c,
        mode: val as DatumAxisDraftMode,
        pickingFaceSlot: val === 'cylinderFaceAxis' ? 'cylinder' : 'none',
      })),
    );
    const modeGroup = createPmGroup('AXIS DEFINITION',
      modeRow.row,
    );

    const startVec = buildVec3Row(
      'Start Point',
      [draft.startX, draft.startY, draft.startZ],
      ['pm-datum-axis-start-x', 'pm-datum-axis-start-y', 'pm-datum-axis-start-z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, startX: v } : axis === 1 ? { ...c, startY: v } : { ...c, startZ: v },
        ),
      unit,
    );
    const endVec = buildVec3Row(
      'End Point',
      [draft.endX, draft.endY, draft.endZ],
      ['pm-datum-axis-end-x', 'pm-datum-axis-end-y', 'pm-datum-axis-end-z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, endX: v } : axis === 1 ? { ...c, endY: v } : { ...c, endZ: v },
        ),
      unit,
    );
    const twoPointsSection = createPmGroup('TWO POINTS',
      startVec.wrap,
      endVec.wrap,
    );

    const faceTargetRow = buildSelectRow('Target Solid', 'pm-datum-axis-face-target', (val) =>
      update((c) => ({ ...c, faceSourceFeatureId: val, face: null })),
    );
    const faceLabelEl = createEl('div', {
      className: 'pm-ref-face-chip',
      testId: 'pm-datum-axis-face-label',
    });
    const cylinderSection = createPmGroup('CYLINDER / CONE FACE AXIS',
      faceTargetRow.row,
      createEl(
        'div',
        { className: 'pm-pick-pill', dataset: { mode: 'face' } },
        createEl('span', { className: 'pm-pick-dot' }),
        createEl('span', { className: 'pm-pick-text', text: '3D Face Pick (axisymmetric face)' }),
      ),
      faceLabelEl,
    );

    const planeARow = buildSelectRow('Plane A', 'pm-datum-axis-plane-a', (val) =>
      update((c) => ({
        ...c,
        planeAChoice: val as PlaneRefChoice,
        pickingFaceSlot: val === 'planarFace' ? 'planeA' : c.pickingFaceSlot === 'planeA' ? 'none' : c.pickingFaceSlot,
      })),
    );
    const planeAFacePicker = buildPlanarFacePicker(
      'pm-datum-axis-plane-a',
      (id) => update((c) => ({ ...c, planeAFaceSourceFeatureId: id, planeAFace: null })),
      () =>
        update((c) => ({
          ...c,
          pickingFaceSlot: c.pickingFaceSlot === 'planeA' ? 'none' : 'planeA',
        })),
    );
    const planeBRow = buildSelectRow('Plane B', 'pm-datum-axis-plane-b', (val) =>
      update((c) => ({
        ...c,
        planeBChoice: val as PlaneRefChoice,
        pickingFaceSlot: val === 'planarFace' ? 'planeB' : c.pickingFaceSlot === 'planeB' ? 'none' : c.pickingFaceSlot,
      })),
    );
    const planeBFacePicker = buildPlanarFacePicker(
      'pm-datum-axis-plane-b',
      (id) => update((c) => ({ ...c, planeBFaceSourceFeatureId: id, planeBFace: null })),
      () =>
        update((c) => ({
          ...c,
          pickingFaceSlot: c.pickingFaceSlot === 'planeB' ? 'none' : 'planeB',
        })),
    );
    const planesSection = createPmGroup('INTERSECTING PLANES',
      planeARow.row,
      planeAFacePicker.box,
      planeBRow.row,
      planeBFacePicker.box,
    );

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'datumAxis'),
      modeGroup,
      twoPointsSection,
      cylinderSection,
      planesSection,
    );

    this.#datumAxis = {
      modeSelect: modeRow.select,
      twoPointsSection,
      startVec,
      endVec,
      cylinderSection,
      faceTargetSelect: faceTargetRow.select,
      faceLabelEl,
      planesSection,
      planeASelect: planeARow.select,
      planeAFacePicker,
      planeBSelect: planeBRow.select,
      planeBFacePicker,
    };
  }

  #syncDatumAxis(draft: DatumAxisDraft): void {
    const c = this.#datumAxis;
    if (c === null) return;
    const evalDoc = this.#host.getEvaluation();
    const editingId = this.#host.getEditingFeatureId();
    const unit = displayUnitLabel(this.#host.getDisplayUnit());

    populateSelect(
      c.modeSelect,
      getUiSelectOptions('pmc-opts-16'),
      draft.mode,
    );

    c.twoPointsSection.hidden = draft.mode !== 'twoPoints';
    c.cylinderSection.hidden = draft.mode !== 'cylinderFaceAxis';
    c.planesSection.hidden = draft.mode !== 'planeIntersection';

    if (c.startVec.unitEl !== null) c.startVec.unitEl.textContent = unit;
    if (c.endVec.unitEl !== null) c.endVec.unitEl.textContent = unit;
    syncInput(c.startVec.x, draft.startX);
    syncInput(c.startVec.y, draft.startY);
    syncInput(c.startVec.z, draft.startZ);
    syncInput(c.endVec.x, draft.endX);
    syncInput(c.endVec.y, draft.endY);
    syncInput(c.endVec.z, draft.endZ);

    const solidOpts = this.#listSolidOptions([
      draft.faceSourceFeatureId,
      draft.planeAFaceSourceFeatureId,
      draft.planeBFaceSourceFeatureId,
    ]);
    populateSelect(c.faceTargetSelect, solidOpts, draft.faceSourceFeatureId);
    syncFaceChip(c.faceLabelEl, draft.face, 'Click a cylindrical/conical face in 3D', () => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'datumAxis') this.#host.emitDraft({ ...cur, face: null });
    });

    const planeChoices = listPlaneRefChoices(evalDoc, editingId);
    populateSelect(c.planeASelect, planeChoices, draft.planeAChoice);
    c.planeAFacePicker.box.hidden = draft.planeAChoice !== 'planarFace';
    populateSelect(c.planeAFacePicker.targetSelect, solidOpts, draft.planeAFaceSourceFeatureId);
    const pickingA = draft.pickingFaceSlot === 'planeA';
    c.planeAFacePicker.pickBtn.dataset['active'] = String(pickingA);
    c.planeAFacePicker.pickBtn.textContent = pickingA ? 'Picking Face A…' : 'Pick Face A';
    syncFaceChip(c.planeAFacePicker.chipEl, draft.planeAFace, 'Click Plane A face in 3D', () => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'datumAxis') this.#host.emitDraft({ ...cur, planeAFace: null });
    });

    populateSelect(c.planeBSelect, planeChoices, draft.planeBChoice);
    c.planeBFacePicker.box.hidden = draft.planeBChoice !== 'planarFace';
    populateSelect(c.planeBFacePicker.targetSelect, solidOpts, draft.planeBFaceSourceFeatureId);
    const pickingB = draft.pickingFaceSlot === 'planeB';
    c.planeBFacePicker.pickBtn.dataset['active'] = String(pickingB);
    c.planeBFacePicker.pickBtn.textContent = pickingB ? 'Picking Face B…' : 'Pick Face B';
    syncFaceChip(c.planeBFacePicker.chipEl, draft.planeBFace, 'Click Plane B face in 3D', () => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'datumAxis') this.#host.emitDraft({ ...cur, planeBFace: null });
    });
  }

  // ==================== 3. MIRROR ====================
  #buildMirror(draft: MirrorDraft): void {
    const update = (fn: (cur: MirrorDraft) => MirrorDraft): void => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'mirror') this.#host.emitDraft(fn(cur));
    };

    const targetRow = buildSelectRow('Target Solid', 'pm-mirror-target', (val) =>
      update((c) => ({ ...c, targetFeatureId: val })),
    );
    const planeRow = buildSelectRow('Mirror Plane', 'pm-mirror-plane', (val) =>
      update((c) => ({ ...c, planeChoice: val as PlaneRefChoice })),
    );
    const planeFacePicker = buildPlanarFacePicker(
      'pm-mirror-plane',
      (id) => update((c) => ({ ...c, planeFaceSourceFeatureId: id, planeFace: null })),
      () => {
        /* 3D face pick is always active while planeChoice === 'planarFace' */
      },
    );
    const opRow = buildSelectRow('Operation', 'pm-mirror-operation', (val) =>
      update((c) => ({ ...c, operation: val as 'new' | 'join' })),
    );
    const keepRow = buildCheckboxRow(
      'Keep original body',
      draft.keepOriginal,
      'pm-mirror-keep-original',
      (checked) => update((c) => ({ ...c, keepOriginal: checked })),
    );

    const group = createPmGroup('MIRROR PARAMETERS',
      targetRow.row,
      planeRow.row,
      planeFacePicker.box,
      opRow.row,
      keepRow.row,
    );

    this.#host.container.append(this.#makeNameGroup(draft.name, 'mirror'), group);
    this.#mirror = {
      targetSelect: targetRow.select,
      planeSelect: planeRow.select,
      planeFacePicker,
      keepOriginalCheckbox: keepRow.input,
      operationSelect: opRow.select,
    };
  }

  #syncMirror(draft: MirrorDraft): void {
    const c = this.#mirror;
    if (c === null) return;
    const solidOpts = this.#listSolidOptions([
      draft.targetFeatureId,
      draft.planeFaceSourceFeatureId,
    ]);
    populateSelect(c.targetSelect, solidOpts, draft.targetFeatureId);

    const planeChoices = listPlaneRefChoices(
      this.#host.getEvaluation(),
      this.#host.getEditingFeatureId(),
    );
    populateSelect(c.planeSelect, planeChoices, draft.planeChoice);
    c.planeFacePicker.box.hidden = draft.planeChoice !== 'planarFace';
    populateSelect(c.planeFacePicker.targetSelect, solidOpts, draft.planeFaceSourceFeatureId);
    c.planeFacePicker.pickBtn.dataset['active'] = String(draft.planeChoice === 'planarFace');
    c.planeFacePicker.pickBtn.textContent = 'Click Face in 3D';
    syncFaceChip(c.planeFacePicker.chipEl, draft.planeFace, 'Click a planar mirror face in 3D', () => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'mirror') this.#host.emitDraft({ ...cur, planeFace: null });
    });

    populateSelect(
      c.operationSelect,
      getUiSelectOptions('pmc-opts-17'),
      draft.operation,
    );
    c.keepOriginalCheckbox.checked = draft.keepOriginal;
  }

  // ==================== 4. LINEAR PATTERN ====================
  #buildLinearPattern(draft: LinearPatternDraft): void {
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    const update = (fn: (cur: LinearPatternDraft) => LinearPatternDraft): void => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'linearPattern') this.#host.emitDraft(fn(cur));
    };

    const targetRow = buildSelectRow('Target Solid', 'pm-lpattern-target', (val) =>
      update((c) => ({ ...c, targetFeatureId: val })),
    );
    const dir1Row = buildSelectRow('Direction 1', 'pm-lpattern-dir1', (val) =>
      update((c) => ({ ...c, dir1Preset: val as AxisDirPreset })),
    );
    const dir1Vec = buildVec3Row(
      'Dir 1 Vector',
      [draft.dir1X, draft.dir1Y, draft.dir1Z],
      ['pm-lpattern-dir1-x', 'pm-lpattern-dir1-y', 'pm-lpattern-dir1-z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, dir1X: v } : axis === 1 ? { ...c, dir1Y: v } : { ...c, dir1Z: v },
        ),
    );
    const spacing1Row = buildInputRow(
      'Spacing 1',
      draft.spacing1,
      'pm-lpattern-spacing1',
      (v) => update((c) => ({ ...c, spacing1: v })),
      unit,
    );
    const count1Row = buildInputRow(
      'Count 1',
      draft.count1,
      'pm-lpattern-count1',
      (v) => update((c) => ({ ...c, count1: v })),
    );

    const enableDir2Row = buildCheckboxRow(
      'Enable Direction 2 (2D Grid)',
      draft.enableDir2,
      'pm-lpattern-enable-dir2',
      (checked) => update((c) => ({ ...c, enableDir2: checked })),
    );
    const dir2Row = buildSelectRow('Direction 2', 'pm-lpattern-dir2', (val) =>
      update((c) => ({ ...c, dir2Preset: val as AxisDirPreset })),
    );
    const dir2Vec = buildVec3Row(
      'Dir 2 Vector',
      [draft.dir2X, draft.dir2Y, draft.dir2Z],
      ['pm-lpattern-dir2-x', 'pm-lpattern-dir2-y', 'pm-lpattern-dir2-z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, dir2X: v } : axis === 1 ? { ...c, dir2Y: v } : { ...c, dir2Z: v },
        ),
    );
    const spacing2Row = buildInputRow(
      'Spacing 2',
      draft.spacing2,
      'pm-lpattern-spacing2',
      (v) => update((c) => ({ ...c, spacing2: v })),
      unit,
    );
    const count2Row = buildInputRow(
      'Count 2',
      draft.count2,
      'pm-lpattern-count2',
      (v) => update((c) => ({ ...c, count2: v })),
    );
    const dir2Box = createEl(
      'div',
      { className: 'pm-subblock' },
      dir2Row.row,
      dir2Vec.wrap,
      spacing2Row.row,
      count2Row.row,
    );

    const modeRow = buildSelectRow('Output Mode', 'pm-lpattern-mode', (val) =>
      update((c) => ({ ...c, mode: val as PatternMode })),
    );
    const includeSeedRow = buildCheckboxRow(
      'Include seed body',
      draft.includeSeed,
      'pm-lpattern-include-seed',
      (checked) => update((c) => ({ ...c, includeSeed: checked })),
    );

    const dir1Group = createPmGroup('TARGET & DIRECTION 1',
      targetRow.row,
      dir1Row.row,
      dir1Vec.wrap,
      spacing1Row.row,
      count1Row.row,
    );
    const dir2Group = createPmGroup('DIRECTION 2 & OPTIONS',
      enableDir2Row.row,
      dir2Box,
      modeRow.row,
      includeSeedRow.row,
    );

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'linearPattern'),
      dir1Group,
      dir2Group,
    );
    this.#linearPattern = {
      targetSelect: targetRow.select,
      dir1Select: dir1Row.select,
      dir1Vec,
      spacing1Input: spacing1Row.input,
      spacing1Unit: spacing1Row.unitEl!,
      count1Input: count1Row.input,
      enableDir2Checkbox: enableDir2Row.input,
      dir2Box,
      dir2Select: dir2Row.select,
      dir2Vec,
      spacing2Input: spacing2Row.input,
      spacing2Unit: spacing2Row.unitEl!,
      count2Input: count2Row.input,
      modeSelect: modeRow.select,
      includeSeedCheckbox: includeSeedRow.input,
    };
  }

  #syncLinearPattern(draft: LinearPatternDraft): void {
    const c = this.#linearPattern;
    if (c === null) return;
    const unit = displayUnitLabel(this.#host.getDisplayUnit());

    populateSelect(c.targetSelect, this.#listSolidOptions([draft.targetFeatureId]), draft.targetFeatureId);
    populateSelect(c.dir1Select, getDirPresetOptions(), draft.dir1Preset);
    c.dir1Vec.wrap.hidden = draft.dir1Preset !== 'custom';
    syncInput(c.dir1Vec.x, draft.dir1X);
    syncInput(c.dir1Vec.y, draft.dir1Y);
    syncInput(c.dir1Vec.z, draft.dir1Z);
    c.spacing1Unit.textContent = unit;
    syncInput(c.spacing1Input, draft.spacing1);
    syncInput(c.count1Input, draft.count1);

    c.enableDir2Checkbox.checked = draft.enableDir2;
    c.dir2Box.hidden = !draft.enableDir2;
    populateSelect(c.dir2Select, getDirPresetOptions(), draft.dir2Preset);
    c.dir2Vec.wrap.hidden = draft.dir2Preset !== 'custom';
    syncInput(c.dir2Vec.x, draft.dir2X);
    syncInput(c.dir2Vec.y, draft.dir2Y);
    syncInput(c.dir2Vec.z, draft.dir2Z);
    c.spacing2Unit.textContent = unit;
    syncInput(c.spacing2Input, draft.spacing2);
    syncInput(c.count2Input, draft.count2);

    populateSelect(c.modeSelect, getPatternModeOptions(), draft.mode);
    c.includeSeedCheckbox.checked = draft.includeSeed;
  }

  // ==================== 5. CIRCULAR PATTERN ====================
  #buildCircularPattern(draft: CircularPatternDraft): void {
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    const update = (fn: (cur: CircularPatternDraft) => CircularPatternDraft): void => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'circularPattern') this.#host.emitDraft(fn(cur));
    };

    const targetRow = buildSelectRow('Target Solid', 'pm-cpattern-target', (val) =>
      update((c) => ({ ...c, targetFeatureId: val })),
    );
    const axisRow = buildSelectRow('Rotation Axis', 'pm-cpattern-axis', (val) =>
      update((c) => ({ ...c, axisChoice: val as CircularAxisChoice })),
    );
    const originVec = buildVec3Row(
      'Axis Origin',
      [draft.originX, draft.originY, draft.originZ],
      ['pm-cpattern-origin-x', 'pm-cpattern-origin-y', 'pm-cpattern-origin-z'],
      (axis, v) =>
        update((c) =>
          axis === 0
            ? { ...c, originX: v }
            : axis === 1
              ? { ...c, originY: v }
              : { ...c, originZ: v },
        ),
      unit,
    );
    const dirVec = buildVec3Row(
      'Axis Dir',
      [draft.dirX, draft.dirY, draft.dirZ],
      ['pm-cpattern-dir-x', 'pm-cpattern-dir-y', 'pm-cpattern-dir-z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, dirX: v } : axis === 1 ? { ...c, dirY: v } : { ...c, dirZ: v },
        ),
    );
    const customAxisBox = createEl('div', { className: 'pm-subblock' }, originVec.wrap, dirVec.wrap);

    const countRow = buildInputRow('Count', draft.count, 'pm-cpattern-count', (v) =>
      update((c) => ({ ...c, count: v })),
    );
    const spacingRow = buildSelectRow('Spacing', 'pm-cpattern-spacing', (val) =>
      update((c) => ({ ...c, spacingKind: val as CircularPatternSpacing['kind'] })),
    );
    const angleRow = buildInputRow(
      'Angle',
      draft.angleDeg,
      'pm-cpattern-angle',
      (v) => update((c) => ({ ...c, angleDeg: v })),
      'deg',
    );
    const modeRow = buildSelectRow('Output Mode', 'pm-cpattern-mode', (val) =>
      update((c) => ({ ...c, mode: val as PatternMode })),
    );
    const includeSeedRow = buildCheckboxRow(
      'Include seed body',
      draft.includeSeed,
      'pm-cpattern-include-seed',
      (checked) => update((c) => ({ ...c, includeSeed: checked })),
    );

    const group = createPmGroup('CIRCULAR PATTERN',
      targetRow.row,
      axisRow.row,
      customAxisBox,
      countRow.row,
      spacingRow.row,
      angleRow.row,
      modeRow.row,
      includeSeedRow.row,
    );

    this.#host.container.append(this.#makeNameGroup(draft.name, 'circularPattern'), group);
    this.#circularPattern = {
      targetSelect: targetRow.select,
      axisSelect: axisRow.select,
      customAxisBox,
      originVec,
      dirVec,
      countInput: countRow.input,
      spacingSelect: spacingRow.select,
      angleField: angleRow.row,
      angleInput: angleRow.input,
      modeSelect: modeRow.select,
      includeSeedCheckbox: includeSeedRow.input,
    };
  }

  #syncCircularPattern(draft: CircularPatternDraft): void {
    const c = this.#circularPattern;
    if (c === null) return;
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    populateSelect(c.targetSelect, this.#listSolidOptions([draft.targetFeatureId]), draft.targetFeatureId);

    const axisOpts: SelectOption[] = [];
    for (const axis of listActiveDatumAxes(
      this.#host.getEvaluation(),
      this.#host.getEditingFeatureId(),
    )) {
      axisOpts.push({ value: `datumAxis:${axis.id}`, label: `Datum Axis (${axis.name})` });
    }
    axisOpts.push(...getUiSelectOptions('pmc-explicit-axes'));
    populateSelect(c.axisSelect, axisOpts, draft.axisChoice);

    c.customAxisBox.hidden = draft.axisChoice !== 'explicit:custom';
    if (c.originVec.unitEl !== null) c.originVec.unitEl.textContent = unit;
    syncInput(c.originVec.x, draft.originX);
    syncInput(c.originVec.y, draft.originY);
    syncInput(c.originVec.z, draft.originZ);
    syncInput(c.dirVec.x, draft.dirX);
    syncInput(c.dirVec.y, draft.dirY);
    syncInput(c.dirVec.z, draft.dirZ);

    syncInput(c.countInput, draft.count);
    populateSelect(
      c.spacingSelect,
      getUiSelectOptions('pmc-opts-18'),
      draft.spacingKind,
    );
    c.angleField.hidden = draft.spacingKind === 'equalFullCircle';
    syncInput(c.angleInput, draft.angleDeg);
    populateSelect(c.modeSelect, getPatternModeOptions(), draft.mode);
    c.includeSeedCheckbox.checked = draft.includeSeed;
  }

  // ==================== 6. LOFT ====================
  #buildLoft(draft: LoftDraft): void {
    const update = (fn: (cur: LoftDraft) => LoftDraft): void => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'loft') this.#host.emitDraft(fn(cur));
    };

    const sectionList = createEl('div', { className: 'pm-section-list' });
    const addSectionBtn = createEl('button', {
      className: 'pm-add-btn',
      text: '+ Add Section',
      testId: 'pm-loft-add-section',
      attrs: { type: 'button' },
    });
    addSectionBtn.addEventListener('click', () => {
      update((cur) => {
        const sketches = listSketchFeatures(
          this.#host.getEvaluation(),
          this.#host.getEditingFeatureId(),
        ).filter((s) => s.profiles.length > 0);
        const unused = sketches.find(
          (s) => !cur.sections.some((sec) => sec.sketchFeatureId === s.id),
        );
        const pick = unused ?? sketches[sketches.length - 1];
        return {
          ...cur,
          sections: [...cur.sections, { sketchFeatureId: pick?.id ?? '', profileId: '' }],
        };
      });
    });

    const sectionsGroup = createPmGroup('CROSS SECTIONS (≥ 2)',
      sectionList,
      addSectionBtn,
    );

    const ruledRow = buildCheckboxRow('Ruled surface (straight loft)', draft.ruled, 'pm-loft-ruled', (checked) =>
      update((c) => ({ ...c, ruled: checked })),
    );
    const solidRow = buildCheckboxRow('Create solid body', draft.isSolid, 'pm-loft-solid', (checked) =>
      update((c) => ({ ...c, isSolid: checked })),
    );
    const opRow = buildSelectRow('Operation', 'pm-loft-operation', (val) =>
      update((c) => ({ ...c, operation: val as BooleanOperationKind })),
    );
    const targetRow = buildSelectRow('Target Body', 'pm-loft-target', (val) =>
      update((c) => ({ ...c, targetFeatureIds: val.length > 0 ? [val] : [] })),
    );

    const optionsGroup = createPmGroup('OPTIONS & OPERATION',
      ruledRow.row,
      solidRow.row,
      opRow.row,
      targetRow.row,
    );

    this.#host.container.append(this.#makeNameGroup(draft.name, 'loft'), sectionsGroup, optionsGroup);
    this.#loft = {
      sectionList,
      ruledCheckbox: ruledRow.input,
      solidCheckbox: solidRow.input,
      operationSelect: opRow.select,
      targetField: targetRow.row,
      targetSelect: targetRow.select,
    };
  }

  #syncLoft(draft: LoftDraft): void {
    const c = this.#loft;
    if (c === null) return;
    const evalDoc = this.#host.getEvaluation();
    const editingId = this.#host.getEditingFeatureId();
    const sketches = listSketchFeatures(evalDoc, editingId);
    const sketchOpts: SelectOption[] =
      sketches.length > 0
        ? sketches.map((s) => ({
            value: s.id,
            label: `${s.name} (${String(s.profiles.length)} prof)`,
          }))
        : [{ value: '', label: 'No sketches available' }];

    c.sectionList.replaceChildren();
    if (draft.sections.length === 0) {
      c.sectionList.append(
        createEl('div', {
          className: 'pm-topo-empty',
          text: 'Add at least 2 sketch profile sections to loft.',
        }),
      );
    } else {
      draft.sections.forEach((sec, idx) => {
        const select = createEl('select', {
          className: 'pm-select',
          testId: `pm-loft-section-${String(idx)}`,
          attrs: { 'aria-label': `Loft section ${String(idx + 1)}` },
        });
        populateSelect(select, sketchOpts, sec.sketchFeatureId);
        select.addEventListener('change', () => {
          const cur = this.#host.getDraft();
          if (cur?.kind !== 'loft') return;
          const next = cur.sections.map((item, i) =>
            i === idx ? { sketchFeatureId: select.value, profileId: '' as const } : item,
          );
          this.#host.emitDraft({ ...cur, sections: next });
        });

        const upBtn = createEl('button', {
          className: 'pm-section-icon-btn',
          text: '↑',
          title: 'Move section up',
          testId: `pm-loft-section-up-${String(idx)}`,
          attrs: { type: 'button', 'aria-label': `Move section ${String(idx + 1)} up` },
        });
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', () => {
          const cur = this.#host.getDraft();
          if (cur?.kind !== 'loft' || idx <= 0) return;
          const next = [...cur.sections];
          const [moved] = next.splice(idx, 1);
          next.splice(idx - 1, 0, moved!);
          this.#host.emitDraft({ ...cur, sections: next });
        });

        const downBtn = createEl('button', {
          className: 'pm-section-icon-btn',
          text: '↓',
          title: 'Move section down',
          testId: `pm-loft-section-down-${String(idx)}`,
          attrs: { type: 'button', 'aria-label': `Move section ${String(idx + 1)} down` },
        });
        downBtn.disabled = idx === draft.sections.length - 1;
        downBtn.addEventListener('click', () => {
          const cur = this.#host.getDraft();
          if (cur?.kind !== 'loft' || idx >= cur.sections.length - 1) return;
          const next = [...cur.sections];
          const [moved] = next.splice(idx, 1);
          next.splice(idx + 1, 0, moved!);
          this.#host.emitDraft({ ...cur, sections: next });
        });

        const removeBtn = createEl(
          'button',
          {
            className: 'pm-topo-chip-remove',
            title: `Remove section ${String(idx + 1)}`,
            testId: `pm-loft-section-remove-${String(idx)}`,
            attrs: { type: 'button', 'aria-label': `Remove section ${String(idx + 1)}` },
          },
          createIcon('close', 12),
        );
        removeBtn.addEventListener('click', () => {
          const cur = this.#host.getDraft();
          if (cur?.kind !== 'loft') return;
          this.#host.emitDraft({
            ...cur,
            sections: cur.sections.filter((_, i) => i !== idx),
          });
        });

        const row = createEl(
          'div',
          { className: 'pm-section-row' },
          createEl('span', { className: 'pm-section-idx', text: String(idx + 1) }),
          select,
          upBtn,
          downBtn,
          removeBtn,
        );
        c.sectionList.append(row);

        const secSketch = sketches.find((s) => s.id === sec.sketchFeatureId);
        if (secSketch !== undefined && secSketch.profiles.length > 1) {
          const profSelect = createEl('select', {
            className: 'pm-select',
            testId: `pm-loft-section-profile-${String(idx)}`,
            attrs: { 'aria-label': `Loft section ${String(idx + 1)} profile` },
          });
          populateSelect(
            profSelect,
            [
              { value: '', label: 'Auto (First Profile)' },
              ...secSketch.profiles.map((p, pIdx) => ({
                value: p.id,
                label: `Profile ${String(pIdx + 1)} (${p.area.toFixed(1)} mm²)`,
              })),
            ],
            sec.profileId,
          );
          profSelect.addEventListener('change', () => {
            const cur = this.#host.getDraft();
            if (cur?.kind !== 'loft') return;
            const next = cur.sections.map((item, i) =>
              i === idx ? { ...item, profileId: profSelect.value } : item,
            );
            this.#host.emitDraft({ ...cur, sections: next });
          });
          c.sectionList.append(profSelect);
        }
      });
    }

    c.ruledCheckbox.checked = draft.ruled;
    c.solidCheckbox.checked = draft.isSolid;
    populateSelect(c.operationSelect, getBooleanOpOptions(), draft.operation);
    c.targetField.hidden = draft.operation === 'new';
    populateSelect(
      c.targetSelect,
      this.#listSolidOptions(draft.targetFeatureIds),
      draft.targetFeatureIds[0] ?? '',
    );
  }

  // ==================== 7. SWEEP ====================
  #buildSweep(draft: SweepDraft): void {
    const update = (fn: (cur: SweepDraft) => SweepDraft): void => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'sweep') this.#host.emitDraft(fn(cur));
    };

    const profileSketchRow = buildSelectRow('Profile Sketch', 'pm-sweep-profile-sketch', (val) =>
      update((c) => ({ ...c, profileSketchFeatureId: val, profileId: '' })),
    );
    const profileIdRow = buildSelectRow('Profile', 'pm-sweep-profile-id', (val) =>
      update((c) => ({ ...c, profileId: val })),
    );
    const profileGroup = createPmGroup('PROFILE',
      profileSketchRow.row,
      profileIdRow.row,
    );

    const spineKindRow = buildSelectRow('Spine Type', 'pm-sweep-spine-kind', (val) =>
      update((c) => ({ ...c, spineKind: val as SweepSpineRef['kind'] })),
    );
    const spineSketchRow = buildSelectRow('Spine Sketch', 'pm-sweep-spine-sketch', (val) =>
      update((c) => ({ ...c, spineSketchFeatureId: val })),
    );
    const spineSketch3DRow = buildSelectRow('3D Sketch Spine', 'pm-sweep-spine-sketch3d', (val) =>
      update((c) => ({ ...c, spineSketch3DFeatureId: val })),
    );
    const spineTargetRow = buildSelectRow('Edge Body', 'pm-sweep-spine-target', (val) =>
      update((c) => ({ ...c, spineSourceFeatureId: val, spineEdges: [] })),
    );
    const spineEdgesList = createEl('div', {
      className: 'pm-topo-list',
      testId: 'pm-sweep-spine-edges',
    });
    const spineEdgesBox = createEl(
      'div',
      { className: 'pm-subblock' },
      spineTargetRow.row,
      createEl(
        'div',
        { className: 'pm-pick-pill', dataset: { mode: 'edge' } },
        createEl('span', { className: 'pm-pick-dot' }),
        createEl('span', { className: 'pm-pick-text', text: '3D Edge Pick (spine path)' }),
      ),
      spineEdgesList,
    );
    const spineGroup = createPmGroup('SPINE PATH',
      spineKindRow.row,
      spineSketchRow.row,
      spineSketch3DRow.row,
      spineEdgesBox,
    );

    const modeRow = buildSelectRow('Orientation', 'pm-sweep-mode', (val) =>
      update((c) => ({ ...c, mode: val as SweepModeKind })),
    );
    const upVec = buildVec3Row(
      'Up Vector',
      [draft.upX, draft.upY, draft.upZ],
      ['pm-sweep-up-x', 'pm-sweep-up-y', 'pm-sweep-up-z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, upX: v } : axis === 1 ? { ...c, upY: v } : { ...c, upZ: v },
        ),
    );
    const transitionRow = buildSelectRow('Transition', 'pm-sweep-transition', (val) =>
      update((c) => ({ ...c, transitionMode: val as SweepTransitionKind })),
    );
    const lawRow = buildSelectRow('Scale Law', 'pm-sweep-law', (val) =>
      update((c) => ({ ...c, lawKind: val as SweepLawDraftKind })),
    );
    const lawStartRow = buildInputRow('Start Scale', draft.lawStartFactor, 'pm-sweep-law-start', (v) =>
      update((c) => ({ ...c, lawStartFactor: v })),
    );
    const lawEndRow = buildInputRow('End Scale', draft.lawEndFactor, 'pm-sweep-law-end', (v) =>
      update((c) => ({ ...c, lawEndFactor: v })),
    );
    const opRow = buildSelectRow('Operation', 'pm-sweep-operation', (val) =>
      update((c) => ({ ...c, operation: val as BooleanOperationKind })),
    );
    const targetRow = buildSelectRow('Target Body', 'pm-sweep-target', (val) =>
      update((c) => ({ ...c, targetFeatureIds: val.length > 0 ? [val] : [] })),
    );

    const auxSpineRow = buildSelectRow('Aux Guide', 'pm-sweep-aux-sketch', (val) =>
      update((c) => ({ ...c, auxSpineSketchFeatureId: val })),
    );
    const guideContactRow = buildSelectRow('Guide Contact', 'pm-sweep-guide-contact', (val) =>
      update((c) => ({ ...c, guideContact: val as SweepGuideContactKind })),
    );
    const curvilinearRow = buildCheckboxRow(
      'Curvilinear Equivalence',
      draft.curvilinearEquivalence === true,
      'pm-sweep-curvilinear',
      (checked) => update((c) => ({ ...c, curvilinearEquivalence: checked })),
    );
    const twistRow = buildInputRow(
      'Twist Angle',
      draft.twistAngleDeg ?? '0',
      'pm-sweep-twist-deg',
      (v) => update((c) => ({ ...c, twistAngleDeg: v })),
      '°',
    );
    const sweepAdvancedDetails = createEl(
      'details',
      { className: 'pm-details', testId: 'pm-sweep-advanced' },
      createEl('summary', { className: 'pm-details-summary', text: 'Guide Curve & Twist' }),
      auxSpineRow.row,
      guideContactRow.row,
      curvilinearRow.row,
      twistRow.row,
    );

    const optionsGroup = createPmGroup('SWEEP OPTIONS',
      modeRow.row,
      upVec.wrap,
      transitionRow.row,
      lawRow.row,
      lawStartRow.row,
      lawEndRow.row,
      opRow.row,
      targetRow.row,
      sweepAdvancedDetails,
    );

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'sweep'),
      profileGroup,
      spineGroup,
      optionsGroup,
    );
    this.#sweep = {
      profileSketchSelect: profileSketchRow.select,
      profileIdSelect: profileIdRow.select,
      spineKindSelect: spineKindRow.select,
      spineSketchField: spineSketchRow.row,
      spineSketchSelect: spineSketchRow.select,
      spineSketch3DField: spineSketch3DRow.row,
      spineSketch3DSelect: spineSketch3DRow.select,
      spineEdgesBox,
      spineTargetSelect: spineTargetRow.select,
      spineEdgesList,
      modeSelect: modeRow.select,
      upVec,
      transitionSelect: transitionRow.select,
      lawSelect: lawRow.select,
      lawStartField: lawStartRow.row,
      lawStartInput: lawStartRow.input,
      lawEndField: lawEndRow.row,
      lawEndInput: lawEndRow.input,
      operationSelect: opRow.select,
      targetField: targetRow.row,
      targetSelect: targetRow.select,
      auxSpineSelect: auxSpineRow.select,
      guideContactSelect: guideContactRow.select,
      curvilinearCheckbox: curvilinearRow.input,
      twistInput: twistRow.input,
    };
  }

  #syncSweep(draft: SweepDraft): void {
    const c = this.#sweep;
    if (c === null) return;
    const evalDoc = this.#host.getEvaluation();
    const editingId = this.#host.getEditingFeatureId();
    const sketches = listSketchFeatures(evalDoc, editingId);
    const sketchOpts: SelectOption[] =
      sketches.length > 0
        ? sketches.map((s) => ({
            value: s.id,
            label: `${s.name} (${String(s.profiles.length)} prof)`,
          }))
        : [{ value: '', label: 'No sketches available' }];
    populateSelect(c.profileSketchSelect, sketchOpts, draft.profileSketchFeatureId);

    const profileSketch = sketches.find((s) => s.id === draft.profileSketchFeatureId);
    const profileOpts: SelectOption[] = [{ value: '', label: 'Auto (First Closed Profile)' }];
    if (profileSketch !== undefined) {
      profileSketch.profiles.forEach((p, idx) => {
        profileOpts.push({
          value: p.id,
          label: `Profile ${String(idx + 1)} (${p.area.toFixed(1)} mm²)`,
        });
      });
    }
    populateSelect(c.profileIdSelect, profileOpts, draft.profileId);

    const sketch3Ds = listActiveSketch3DFeatures(evalDoc, editingId);
    const sketch3DOpts: SelectOption[] =
      sketch3Ds.length > 0
        ? sketch3Ds.map((s) => ({
            value: s.id,
            label: `${s.name} (3D)`,
          }))
        : [{ value: '', label: 'No 3D sketches available' }];

    populateSelect(
      c.spineKindSelect,
      getUiSelectOptions('pmc-opts-19'),
      draft.spineKind,
    );
    c.spineSketchField.hidden = draft.spineKind !== 'sketchEntities';
    c.spineSketch3DField.hidden = draft.spineKind !== 'sketch3d';
    c.spineEdgesBox.hidden = draft.spineKind !== 'solidEdges';
    populateSelect(c.spineSketchSelect, sketchOpts, draft.spineSketchFeatureId);
    populateSelect(c.spineSketch3DSelect, sketch3DOpts, draft.spineSketch3DFeatureId ?? '');

    const solidOpts = this.#listSolidOptions([
      draft.spineSourceFeatureId,
      ...draft.targetFeatureIds,
    ]);
    populateSelect(c.spineTargetSelect, solidOpts, draft.spineSourceFeatureId);
    renderEdgeList(
      c.spineEdgesList,
      draft.spineEdges,
      this.#host.getDisplayUnit(),
      'No spine edges selected — click edges on the solid in 3D.',
      (edgeIndex) => {
        const cur = this.#host.getDraft();
        if (cur?.kind !== 'sweep') return;
        this.#host.emitDraft({
          ...cur,
          spineEdges: cur.spineEdges.filter((e) => e.edgeIndex !== edgeIndex),
        });
      },
    );

    populateSelect(
      c.modeSelect,
      getUiSelectOptions('pmc-opts-20'),
      draft.mode,
    );
    c.upVec.wrap.hidden = draft.mode !== 'fixedUp';
    syncInput(c.upVec.x, draft.upX);
    syncInput(c.upVec.y, draft.upY);
    syncInput(c.upVec.z, draft.upZ);

    populateSelect(
      c.auxSpineSelect,
      [
        { value: '', label: 'None' },
        ...(sketches.length > 0 ? sketchOpts : []),
        ...(sketch3Ds.length > 0 ? sketch3DOpts : []),
      ],
      draft.auxSpineSketchFeatureId ?? '',
    );
    populateSelect(
      c.guideContactSelect,
      getUiSelectOptions('pmc-opts-21'),
      draft.guideContact ?? 'none',
    );
    c.curvilinearCheckbox.checked = draft.curvilinearEquivalence === true;
    syncInput(c.twistInput, draft.twistAngleDeg ?? '0');

    populateSelect(
      c.transitionSelect,
      getUiSelectOptions('pmc-opts-22'),
      draft.transitionMode,
    );

    populateSelect(
      c.lawSelect,
      getUiSelectOptions('pmc-opts-23'),
      draft.lawKind,
    );
    c.lawStartField.hidden = draft.lawKind === 'none';
    c.lawEndField.hidden = draft.lawKind === 'none' || draft.lawKind === 'constant';
    syncInput(c.lawStartInput, draft.lawStartFactor);
    syncInput(c.lawEndInput, draft.lawEndFactor);

    populateSelect(c.operationSelect, getBooleanOpOptions(), draft.operation);
    c.targetField.hidden = draft.operation === 'new';
    populateSelect(c.targetSelect, solidOpts, draft.targetFeatureIds[0] ?? '');
  }

  // ==================== 8. 3D SKETCH ====================
  #buildSketch3D(draft: Sketch3DDraft): void {
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    const update = (fn: (cur: Sketch3DDraft) => Sketch3DDraft): void => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'sketch3d') this.#host.emitDraft(fn(cur));
    };

    const kindRow = buildSelectRow('Curve Type', 'pm-sketch3d-entity-kind', (val) =>
      update((c) => {
        const nextKind = val as Sketch3DEntityKind;
        let pts = c.points;
        if (nextKind === 'line3d') {
          pts = pts.length >= 2 ? pts.slice(0, 2) : [...pts, { x: '30', y: '0', z: '10' }];
        } else if (nextKind === 'arc3d') {
          pts =
            pts.length >= 3
              ? pts.slice(0, 3)
              : [...pts, { x: '20', y: '10', z: '10' }, { x: '40', y: '0', z: '0' }].slice(0, 3);
        }
        return {
          ...c,
          entityKind: nextKind,
          points: pts,
          pickingFace: nextKind === 'curveOnSurface3d',
        };
      }),
    );
    const closedRow = buildCheckboxRow(
      'Closed 3D Loop',
      draft.closed,
      'pm-sketch3d-closed',
      (checked) => update((c) => ({ ...c, closed: checked })),
    );
    const constrRow = buildCheckboxRow(
      'Construction Curve',
      draft.construction,
      'pm-sketch3d-construction',
      (checked) => update((c) => ({ ...c, construction: checked })),
    );
    const curveGroup = createPmGroup(
      '3D CURVE ENTITY',
      kindRow.row,
      closedRow.row,
      constrRow.row,
    );

    const pointsUnitEl = createEl('span', { className: 'pm-vec3-unit', text: unit });
    const pointsList = createEl('div', { className: 'pm-sketch3d-points' });
    const addPointBtn = createEl('button', {
      className: 'pm-ref-face-btn',
      text: '+ Add Point',
      testId: 'pm-sketch3d-add-point',
      attrs: { type: 'button' },
    });
    addPointBtn.addEventListener('click', () =>
      update((c) => {
        const last = c.points[c.points.length - 1];
        const nextX = last !== undefined && Number.isFinite(Number(last.x)) ? String(Number(last.x) + 10) : '10';
        return {
          ...c,
          points: [...c.points, { x: nextX, y: last?.y ?? '0', z: last?.z ?? '0' }],
        };
      }),
    );
    const pointsGroup = createPmGroup(
      '3D POINTS',
      createEl(
        'div',
        { className: 'pm-vec3-header' },
        createEl('span', { className: 'pm-field-label', text: 'Coordinates (X / Y / Z)' }),
        pointsUnitEl,
      ),
      pointsList,
      addPointBtn,
    );

    const originVec = buildVec3Row(
      'Origin',
      [draft.originX, draft.originY, draft.originZ],
      ['pm-sketch3d-helix-origin-x', 'pm-sketch3d-helix-origin-y', 'pm-sketch3d-helix-origin-z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, originX: v } : axis === 1 ? { ...c, originY: v } : { ...c, originZ: v },
        ),
      unit,
    );
    const axisVec = buildVec3Row(
      'Axis Direction',
      [draft.axisX, draft.axisY, draft.axisZ],
      ['pm-sketch3d-helix-axis-x', 'pm-sketch3d-helix-axis-y', 'pm-sketch3d-helix-axis-z'],
      (axis, v) =>
        update((c) =>
          axis === 0 ? { ...c, axisX: v } : axis === 1 ? { ...c, axisY: v } : { ...c, axisZ: v },
        ),
    );
    const pitchRow = buildInputRow(
      'Pitch',
      draft.pitch,
      'pm-sketch3d-helix-pitch',
      (v) => update((c) => ({ ...c, pitch: v })),
      unit,
    );
    const heightRow = buildInputRow(
      'Height',
      draft.height,
      'pm-sketch3d-helix-height',
      (v) => update((c) => ({ ...c, height: v })),
      unit,
    );
    const radiusRow = buildInputRow(
      'Radius',
      draft.radius,
      'pm-sketch3d-helix-radius',
      (v) => update((c) => ({ ...c, radius: v })),
      unit,
    );
    const leftHandedRow = buildCheckboxRow(
      'Left-Handed Helix',
      draft.leftHanded,
      'pm-sketch3d-helix-lefthanded',
      (checked) => update((c) => ({ ...c, leftHanded: checked })),
    );
    const helixGroup = createPmGroup(
      'HELIX PARAMETERS',
      originVec.wrap,
      axisVec.wrap,
      pitchRow.row,
      heightRow.row,
      radiusRow.row,
      leftHandedRow.row,
    );

    const facePicker = buildPlanarFacePicker(
      'pm-sketch3d',
      (id) => update((c) => ({ ...c, targetFeatureId: id, face: null })),
      () => update((c) => ({ ...c, pickingFace: !c.pickingFace })),
    );
    const faceGroup = createPmGroup('TARGET SURFACE', facePicker.box);

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'sketch3d'),
      curveGroup,
      faceGroup,
      pointsGroup,
      helixGroup,
    );

    this.#sketch3d = {
      entityKindSelect: kindRow.select,
      closedRow: closedRow.row,
      closedCheckbox: closedRow.input,
      constructionCheckbox: constrRow.input,
      pointsGroup,
      pointsUnitEl,
      pointsList,
      addPointBtn,
      pointRows: [],
      renderedSignature: '',
      helixGroup,
      originVec,
      axisVec,
      pitchInput: pitchRow.input,
      pitchUnit: pitchRow.unitEl,
      heightInput: heightRow.input,
      heightUnit: heightRow.unitEl,
      radiusInput: radiusRow.input,
      radiusUnit: radiusRow.unitEl,
      leftHandedCheckbox: leftHandedRow.input,
      faceGroup,
      facePicker,
    };
  }

  #syncSketch3D(draft: Sketch3DDraft): void {
    const c = this.#sketch3d;
    if (c === null) return;
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    populateSelect(c.entityKindSelect, getUiSelectOptions('pmc-opts-sketch3d-kind'), draft.entityKind);

    const isHelix = draft.entityKind === 'helix3d';
    const isCos = draft.entityKind === 'curveOnSurface3d';
    const supportsClosed =
      draft.entityKind === 'spline3d' || draft.entityKind === 'polyline3d' || isCos;
    const fixedCount = draft.entityKind === 'line3d' ? 2 : draft.entityKind === 'arc3d' ? 3 : null;
    const minPoints = fixedCount ?? (draft.closed ? 3 : 2);

    c.closedRow.hidden = !supportsClosed;
    c.closedCheckbox.checked = draft.closed;
    c.constructionCheckbox.checked = draft.construction;
    c.pointsGroup.hidden = isHelix;
    c.helixGroup.hidden = !isHelix;
    c.faceGroup.hidden = !isCos;
    c.addPointBtn.hidden = fixedCount !== null;

    c.pointsUnitEl.textContent = unit;
    if (c.originVec.unitEl !== null) c.originVec.unitEl.textContent = unit;
    if (c.pitchUnit !== null) c.pitchUnit.textContent = unit;
    if (c.heightUnit !== null) c.heightUnit.textContent = unit;
    if (c.radiusUnit !== null) c.radiusUnit.textContent = unit;

    const sig = `${draft.entityKind}:${String(draft.points.length)}:${String(minPoints)}`;
    if (c.renderedSignature !== sig) {
      c.renderedSignature = sig;
      c.pointsList.replaceChildren();
      const rows: Sketch3DPointRowControls[] = [];
      const labels =
        draft.entityKind === 'line3d'
          ? ['Start', 'End']
          : draft.entityKind === 'arc3d'
            ? ['Start', 'Mid', 'End']
            : null;
      const updatePt = (idx: number, axis: 'x' | 'y' | 'z', val: string): void => {
        const cur = this.#host.getDraft();
        if (cur?.kind !== 'sketch3d') return;
        const nextPts = cur.points.map((pt, i) => (i === idx ? { ...pt, [axis]: val } : pt));
        this.#host.emitDraft({ ...cur, points: nextPts });
      };
      const visibleCount = fixedCount !== null ? Math.min(draft.points.length, fixedCount) : draft.points.length;
      for (let i = 0; i < visibleCount; i += 1) {
        const pt = draft.points[i]!;
        const rowLabel = labels?.[i] ?? `P${String(i + 1)}`;
        const makeAxisInput = (axis: 'x' | 'y' | 'z', val: string): HTMLInputElement => {
          const inp = createEl('input', {
            className: 'pm-input pm-vec3-input',
            testId: `pm-sketch3d-pt-${axis}-${String(i)}`,
            attrs: {
              type: 'number',
              step: 'any',
              inputmode: 'decimal',
              'aria-label': `${rowLabel} ${axis.toUpperCase()}`,
            },
          });
          inp.value = val;
          inp.addEventListener('input', () => updatePt(i, axis, inp.value));
          return inp;
        };
        const ix = makeAxisInput('x', pt.x);
        const iy = makeAxisInput('y', pt.y);
        const iz = makeAxisInput('z', pt.z);
        const removeBtn = createEl('button', {
          className: 'pm-topo-chip-remove',
          text: '×',
          title: `Remove ${rowLabel}`,
          testId: `pm-sketch3d-pt-remove-${String(i)}`,
          attrs: { type: 'button', 'aria-label': `Remove ${rowLabel}` },
        });
        removeBtn.hidden = fixedCount !== null || draft.points.length <= minPoints;
        removeBtn.addEventListener('click', () => {
          const cur = this.#host.getDraft();
          if (cur?.kind !== 'sketch3d' || cur.points.length <= minPoints) return;
          this.#host.emitDraft({ ...cur, points: cur.points.filter((_, idx) => idx !== i) });
        });
        const rowEl = createEl(
          'div',
          { className: 'pm-sketch3d-pt-row' },
          createEl('span', { className: 'pm-sketch3d-pt-label', text: rowLabel }),
          ix,
          iy,
          iz,
          removeBtn,
        );
        c.pointsList.append(rowEl);
        rows.push({ x: ix, y: iy, z: iz, removeBtn });
      }
      c.pointRows = rows;
    } else {
      c.pointRows.forEach((row, i) => {
        const pt = draft.points[i];
        if (pt === undefined) return;
        syncInput(row.x, pt.x);
        syncInput(row.y, pt.y);
        syncInput(row.z, pt.z);
        row.removeBtn.hidden = fixedCount !== null || draft.points.length <= minPoints;
      });
    }

    syncInput(c.originVec.x, draft.originX);
    syncInput(c.originVec.y, draft.originY);
    syncInput(c.originVec.z, draft.originZ);
    syncInput(c.axisVec.x, draft.axisX);
    syncInput(c.axisVec.y, draft.axisY);
    syncInput(c.axisVec.z, draft.axisZ);
    syncInput(c.pitchInput, draft.pitch);
    syncInput(c.heightInput, draft.height);
    syncInput(c.radiusInput, draft.radius);
    c.leftHandedCheckbox.checked = draft.leftHanded;

    const solidOpts = this.#listSolidOptions([draft.targetFeatureId]);
    populateSelect(c.facePicker.targetSelect, solidOpts, draft.targetFeatureId);
    c.facePicker.pickBtn.classList.toggle('active', draft.pickingFace);
    c.facePicker.pickBtn.textContent = draft.pickingFace ? 'Picking Face…' : 'Pick Target Face';
    syncFaceChip(
      c.facePicker.chipEl,
      draft.face,
      'Click a solid face in 3D viewport',
      () => {
        const cur = this.#host.getDraft();
        if (cur?.kind === 'sketch3d') this.#host.emitDraft({ ...cur, face: null });
      },
    );
  }
}
