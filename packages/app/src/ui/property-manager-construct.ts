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
import { createEl } from './dom.js';
import {
  buildNamedEntityOptions,
  createActionButton,
  createBadge,
  createDetailsSection,
  createDivRow,
  createEmptySelect,
  createFieldGroup,
  createHintText,
  createPmCheckboxRow as buildCheckboxRow,
  createPmCloseIconBtn,
  createPmGroup,
  createPmInputRow as buildInputRow,
  createPmPickPill,
  createPmSelectRow as buildSelectRow,
  getUiSelectOptions,
  populateSelectOptions as populateSelect,
  syncInputValue as syncInput,
  type SelectOptionItem as SelectOption,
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
      attrs: { type: 'number', step: 'any', inputmode: 'decimal', 'aria-label': `${label} ${axisLabel}` },
    });
    input.value = value;
    input.addEventListener('input', () => onChange(axis, input.value));
    return { cell: createEl('label', { className: 'pm-vec3-cell' }, createBadge(axisLabel, 'pm-vec3-axis'), input), input };
  };
  const cx = makeCell('X', values[0], testIds[0], 0);
  const cy = makeCell('Y', values[1], testIds[1], 1);
  const cz = makeCell('Z', values[2], testIds[2], 2);
  const unitEl = unit !== undefined ? createBadge(unit, 'pm-vec3-unit') : null;
  const header = createDivRow('pm-vec3-header', createBadge(label, 'pm-field-label'), unitEl);
  const wrap = createDivRow('pm-vec3-row', header, createDivRow('pm-vec3-grid', cx.cell, cy.cell, cz.cell));
  return { wrap, x: cx.input, y: cy.input, z: cz.input, unitEl };
}

function syncVec3(vec: Vec3Controls, vals: readonly [string, string, string], unit?: string): void {
  if (unit !== undefined && vec.unitEl !== null) vec.unitEl.textContent = unit;
  syncInput(vec.x, vals[0]);
  syncInput(vec.y, vals[1]);
  syncInput(vec.z, vals[2]);
}

function buildPlanarFacePicker(
  prefix: string,
  onTargetChange: (featureId: FeatureId) => void,
  onTogglePick: () => void,
): PlanarFacePickerControls {
  const targetRow = buildSelectRow('Face Body', `${prefix}-face-target`, onTargetChange);
  const pickBtn = createActionButton('Pick Planar Face', `${prefix}-face-pick`, onTogglePick, 'pm-ref-face-btn');
  const chipEl = createFieldGroup('pm-ref-face-chip', `${prefix}-face-chip`);
  const box = createDivRow(
    'pm-ref-face-section',
    targetRow.row,
    createDivRow('pm-ref-face-row', createBadge('3D Face', 'pm-field-label'), pickBtn),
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
    chipEl.append(createBadge(`Face #${String(face.faceIndex)}${meta}`, 'pm-topo-chip-label'));
    if (onClear !== undefined) {
      chipEl.append(createPmCloseIconBtn('Clear picked face', 'Clear picked face', onClear));
    }
  } else {
    chipEl.dataset['assigned'] = 'false';
    chipEl.append(createBadge(emptyText, 'pm-ref-face-auto'));
  }
}

function syncPlanePicker(
  select: HTMLSelectElement,
  picker: PlanarFacePickerControls,
  choice: PlaneRefChoice,
  faceSourceId: FeatureId,
  face: TopoFaceSelector | null,
  picking: boolean,
  activeText: string,
  idleText: string,
  emptyText: string,
  planeChoices: readonly SelectOption[],
  solidOpts: readonly SelectOption[],
  onClear: () => void,
): void {
  populateSelect(select, planeChoices, choice);
  picker.box.hidden = choice !== 'planarFace';
  populateSelect(picker.targetSelect, solidOpts, faceSourceId);
  picker.pickBtn.dataset['active'] = String(picking);
  picker.pickBtn.textContent = picking ? activeText : idleText;
  syncFaceChip(picker.chipEl, face, emptyText, onClear);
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
    container.append(createHintText(emptyText, 'pm-topo-empty'));
    return;
  }
  for (const edge of edges) {
    const idxStr = String(edge.edgeIndex);
    const metaText = edge.lengthHint !== undefined ? formatLength(edge.lengthHint, unit) : edge.topoTag ?? '';
    container.append(
      createEl(
        'div',
        { className: 'pm-topo-chip pm-edge-chip', testId: `pm-edge-chip-${idxStr}`, dataset: { edgeIndex: idxStr } },
        createEl(
          'span',
          { className: 'pm-topo-chip-main' },
          createBadge(`Edge #${idxStr}`, 'pm-topo-chip-label'),
          metaText.length > 0 ? createBadge(metaText, 'pm-topo-chip-meta') : null,
        ),
        createPmCloseIconBtn(`Remove Edge #${idxStr}`, `Remove edge ${idxStr}`, () => onRemove(edge.edgeIndex), `pm-edge-chip-remove-${idxStr}`),
      ),
    );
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

  #upd<K extends ConstructDraft['kind']>(
    kind: K,
    fn: (cur: Extract<ConstructDraft, { readonly kind: K }>) => Extract<ConstructDraft, { readonly kind: K }>,
  ): void {
    const cur = this.#host.getDraft();
    if (cur?.kind === kind) this.#host.emitDraft(fn(cur as Extract<ConstructDraft, { readonly kind: K }>));
  }

  #patch<K extends ConstructDraft['kind']>(
    kind: K,
    patch: Partial<Extract<ConstructDraft, { readonly kind: K }>>,
  ): void {
    this.#upd(kind, (c) => ({ ...c, ...patch }));
  }

  #vec3Cb<K extends ConstructDraft['kind']>(
    kind: K,
    keys: readonly [keyof Extract<ConstructDraft, { readonly kind: K }>, keyof Extract<ConstructDraft, { readonly kind: K }>, keyof Extract<ConstructDraft, { readonly kind: K }>],
  ): (axis: 0 | 1 | 2, v: string) => void {
    return (axis, v) => this.#patch(kind, { [keys[axis]]: v } as never);
  }

  #sketchOpts(evalDoc: DocumentEvaluation | null, editingId: FeatureId | null): readonly SelectOption[] {
    const sketches = listSketchFeatures(evalDoc, editingId);
    return sketches.length > 0
      ? sketches.map((s) => ({ value: s.id, label: `${s.name} (${String(s.profiles.length)} prof)` }))
      : [{ value: '', label: 'No sketches available' }];
  }

  #makeNameGroup(name: string, kind: ConstructDraft['kind']): HTMLFieldSetElement {
    return createPmGroup('FEATURE', buildInputRow('Name', name, 'pm-input-name', (v) => this.#patch(kind, { name: v } as never), undefined, true).row);
  }

  build(draft: ConstructDraft): void {
    this.reset();
    switch (draft.kind) {
      case 'datumPlane': this.#buildDatumPlane(draft); return;
      case 'datumAxis': this.#buildDatumAxis(draft); return;
      case 'mirror': this.#buildMirror(draft); return;
      case 'linearPattern': this.#buildLinearPattern(draft); return;
      case 'circularPattern': this.#buildCircularPattern(draft); return;
      case 'loft': this.#buildLoft(draft); return;
      case 'sweep': this.#buildSweep(draft); return;
      case 'sketch3d': this.#buildSketch3D(draft); return;
    }
  }

  sync(draft: ConstructDraft): void {
    switch (draft.kind) {
      case 'datumPlane': this.#syncDatumPlane(draft); return;
      case 'datumAxis': this.#syncDatumAxis(draft); return;
      case 'mirror': this.#syncMirror(draft); return;
      case 'linearPattern': this.#syncLinearPattern(draft); return;
      case 'circularPattern': this.#syncCircularPattern(draft); return;
      case 'loft': this.#syncLoft(draft); return;
      case 'sweep': this.#syncSweep(draft); return;
      case 'sketch3d': this.#syncSketch3D(draft); return;
    }
  }

  #slotCbs(
    kind: 'datumPlane' | 'datumAxis',
    slot: 'base' | 'planeA' | 'planeB',
    choiceKey: string,
    sourceKey: string,
    faceKey: string,
  ) {
    return {
      onChoice: (val: string) =>
        this.#upd(
          kind,
          (c) =>
            ({
              ...c,
              [choiceKey]: val as PlaneRefChoice,
              pickingFaceSlot:
                val === 'planarFace'
                  ? slot
                  : slot === 'base'
                    ? 'none'
                    : (c as { pickingFaceSlot: string }).pickingFaceSlot === slot
                      ? 'none'
                      : (c as { pickingFaceSlot: string }).pickingFaceSlot,
            }) as typeof c,
        ),
      onTarget: (id: string) => this.#patch(kind, { [sourceKey]: id, [faceKey]: null } as never),
      onPick: () =>
        this.#upd(
          kind,
          (c) =>
            ({
              ...c,
              pickingFaceSlot: (c as { pickingFaceSlot: string }).pickingFaceSlot === slot ? 'none' : slot,
            }) as typeof c,
        ),
    };
  }

  // ==================== 1. DATUM PLANE ====================
  #buildDatumPlane(draft: DatumPlaneDraft): void {
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    const modeRow = buildSelectRow('Method', 'pm-datum-plane-mode', (val) =>
      this.#patch('datumPlane', { mode: val as DatumPlaneDraftMode, pickingFaceSlot: 'none' }),
    );
    const baseCb = this.#slotCbs('datumPlane', 'base', 'basePlaneChoice', 'baseFaceSourceFeatureId', 'baseFace');
    const base = {
      row: buildSelectRow('Base Plane', 'pm-datum-plane-base', baseCb.onChoice),
      picker: buildPlanarFacePicker('pm-datum-plane-base', baseCb.onTarget, baseCb.onPick),
    };
    const offsetRow = buildInputRow('Offset', draft.offset, 'pm-datum-plane-offset', (v) => this.#patch('datumPlane', { offset: v }), unit);
    const flipRow = buildCheckboxRow('Flip normal direction', draft.flipNormal, 'pm-datum-plane-flip', (flipNormal) => this.#patch('datumPlane', { flipNormal }));
    const offsetSection = createPmGroup('OFFSET FROM PLANE', base.row.row, base.picker.box, offsetRow.row, flipRow.row);

    const p1 = buildVec3Row('Point 1', [draft.p1x, draft.p1y, draft.p1z], ['pm-datum-plane-p1x', 'pm-datum-plane-p1y', 'pm-datum-plane-p1z'], this.#vec3Cb('datumPlane', ['p1x', 'p1y', 'p1z']), unit);
    const p2 = buildVec3Row('Point 2', [draft.p2x, draft.p2y, draft.p2z], ['pm-datum-plane-p2x', 'pm-datum-plane-p2y', 'pm-datum-plane-p2z'], this.#vec3Cb('datumPlane', ['p2x', 'p2y', 'p2z']), unit);
    const p3 = buildVec3Row('Point 3', [draft.p3x, draft.p3y, draft.p3z], ['pm-datum-plane-p3x', 'pm-datum-plane-p3y', 'pm-datum-plane-p3z'], this.#vec3Cb('datumPlane', ['p3x', 'p3y', 'p3z']), unit);
    const pointsSection = createPmGroup('THREE NON-COLLINEAR POINTS', p1.wrap, p2.wrap, p3.wrap);

    const pACb = this.#slotCbs('datumPlane', 'planeA', 'planeAChoice', 'planeAFaceSourceFeatureId', 'planeAFace');
    const pA = {
      row: buildSelectRow('Plane A', 'pm-datum-plane-plane-a', pACb.onChoice),
      picker: buildPlanarFacePicker('pm-datum-plane-plane-a', pACb.onTarget, pACb.onPick),
    };
    const pBCb = this.#slotCbs('datumPlane', 'planeB', 'planeBChoice', 'planeBFaceSourceFeatureId', 'planeBFace');
    const pB = {
      row: buildSelectRow('Plane B', 'pm-datum-plane-plane-b', pBCb.onChoice),
      picker: buildPlanarFacePicker('pm-datum-plane-plane-b', pBCb.onTarget, pBCb.onPick),
    };
    const midSection = createPmGroup('MID-PLANE REFERENCES', pA.row.row, pA.picker.box, pB.row.row, pB.picker.box);

    const edgeTargetRow = buildSelectRow('Target Solid', 'pm-datum-plane-edge-target', (val) =>
      this.#patch('datumPlane', { edgeSourceFeatureId: val, edge: null }),
    );
    const edgeList = createFieldGroup('pm-topo-list', 'pm-datum-plane-edge-list');
    const edgeParamRow = buildInputRow('Param [0..1]', draft.normalizedParam, 'pm-datum-plane-edge-param', (v) =>
      this.#patch('datumPlane', { normalizedParam: v }),
    );
    const edgeSection = createPmGroup(
      'NORMAL TO EDGE',
      edgeTargetRow.row,
      createPmPickPill('edge', '3D Edge Pick (click 1 edge)'),
      edgeList,
      edgeParamRow.row,
    );

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'datumPlane'),
      createPmGroup('CONSTRUCTION METHOD', modeRow.row),
      offsetSection,
      pointsSection,
      midSection,
      edgeSection,
    );
    this.#datumPlane = {
      modeSelect: modeRow.select,
      offsetSection,
      baseSelect: base.row.select,
      baseFacePicker: base.picker,
      offsetInput: offsetRow.input,
      offsetUnit: offsetRow.unitEl!,
      flipCheckbox: flipRow.input,
      pointsSection,
      p1,
      p2,
      p3,
      midSection,
      planeASelect: pA.row.select,
      planeAFacePicker: pA.picker,
      planeBSelect: pB.row.select,
      planeBFacePicker: pB.picker,
      edgeSection,
      edgeTargetSelect: edgeTargetRow.select,
      edgeList,
      edgeParamInput: edgeParamRow.input,
    };
  }

  #syncDatumPlane(draft: DatumPlaneDraft): void {
    const c = this.#datumPlane;
    if (c === null) return;
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    populateSelect(c.modeSelect, getUiSelectOptions('pmc-opts-15'), draft.mode);

    c.offsetSection.hidden = draft.mode !== 'offsetFromPlane';
    c.pointsSection.hidden = draft.mode !== 'throughThreePoints';
    c.midSection.hidden = draft.mode !== 'midPlane';
    c.edgeSection.hidden = draft.mode !== 'normalToEdgeAtParam';

    const planeChoices = listPlaneRefChoices(this.#host.getEvaluation(), this.#host.getEditingFeatureId());
    const solidOpts = this.#listSolidOptions([draft.baseFaceSourceFeatureId, draft.planeAFaceSourceFeatureId, draft.planeBFaceSourceFeatureId, draft.edgeSourceFeatureId]);

    syncPlanePicker(c.baseSelect, c.baseFacePicker, draft.basePlaneChoice, draft.baseFaceSourceFeatureId, draft.baseFace, draft.pickingFaceSlot === 'base', 'Picking Face…', 'Pick Planar Face', 'Click a planar face in 3D', planeChoices, solidOpts, () => this.#patch('datumPlane', { baseFace: null }));
    c.offsetUnit.textContent = unit;
    syncInput(c.offsetInput, draft.offset);
    c.flipCheckbox.checked = draft.flipNormal;

    syncVec3(c.p1, [draft.p1x, draft.p1y, draft.p1z], unit);
    syncVec3(c.p2, [draft.p2x, draft.p2y, draft.p2z], unit);
    syncVec3(c.p3, [draft.p3x, draft.p3y, draft.p3z], unit);

    syncPlanePicker(c.planeASelect, c.planeAFacePicker, draft.planeAChoice, draft.planeAFaceSourceFeatureId, draft.planeAFace, draft.pickingFaceSlot === 'planeA', 'Picking Face A…', 'Pick Face A', 'Click Plane A face in 3D', planeChoices, solidOpts, () => this.#patch('datumPlane', { planeAFace: null }));
    syncPlanePicker(c.planeBSelect, c.planeBFacePicker, draft.planeBChoice, draft.planeBFaceSourceFeatureId, draft.planeBFace, draft.pickingFaceSlot === 'planeB', 'Picking Face B…', 'Pick Face B', 'Click Plane B face in 3D', planeChoices, solidOpts, () => this.#patch('datumPlane', { planeBFace: null }));

    populateSelect(c.edgeTargetSelect, solidOpts, draft.edgeSourceFeatureId);
    renderEdgeList(c.edgeList, draft.edge !== null ? [draft.edge] : [], this.#host.getDisplayUnit(), 'No edge selected — click an edge on the target solid in 3D.', () => this.#patch('datumPlane', { edge: null }));
    syncInput(c.edgeParamInput, draft.normalizedParam);
  }

  // ==================== 2. DATUM AXIS ====================
  #buildDatumAxis(draft: DatumAxisDraft): void {
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    const modeRow = buildSelectRow('Method', 'pm-datum-axis-mode', (val) =>
      this.#patch('datumAxis', { mode: val as DatumAxisDraftMode, pickingFaceSlot: val === 'cylinderFaceAxis' ? 'cylinder' : 'none' }),
    );
    const startVec = buildVec3Row('Start Point', [draft.startX, draft.startY, draft.startZ], ['pm-datum-axis-start-x', 'pm-datum-axis-start-y', 'pm-datum-axis-start-z'], this.#vec3Cb('datumAxis', ['startX', 'startY', 'startZ']), unit);
    const endVec = buildVec3Row('End Point', [draft.endX, draft.endY, draft.endZ], ['pm-datum-axis-end-x', 'pm-datum-axis-end-y', 'pm-datum-axis-end-z'], this.#vec3Cb('datumAxis', ['endX', 'endY', 'endZ']), unit);
    const twoPointsSection = createPmGroup('TWO POINTS', startVec.wrap, endVec.wrap);

    const faceTargetRow = buildSelectRow('Target Solid', 'pm-datum-axis-face-target', (val) =>
      this.#patch('datumAxis', { faceSourceFeatureId: val, face: null }),
    );
    const faceLabelEl = createFieldGroup('pm-ref-face-chip', 'pm-datum-axis-face-label');
    const cylinderSection = createPmGroup(
      'CYLINDER / CONE FACE AXIS',
      faceTargetRow.row,
      createPmPickPill('face', '3D Face Pick (axisymmetric face)'),
      faceLabelEl,
    );

    const pACb = this.#slotCbs('datumAxis', 'planeA', 'planeAChoice', 'planeAFaceSourceFeatureId', 'planeAFace');
    const pA = {
      row: buildSelectRow('Plane A', 'pm-datum-axis-plane-a', pACb.onChoice),
      picker: buildPlanarFacePicker('pm-datum-axis-plane-a', pACb.onTarget, pACb.onPick),
    };
    const pBCb = this.#slotCbs('datumAxis', 'planeB', 'planeBChoice', 'planeBFaceSourceFeatureId', 'planeBFace');
    const pB = {
      row: buildSelectRow('Plane B', 'pm-datum-axis-plane-b', pBCb.onChoice),
      picker: buildPlanarFacePicker('pm-datum-axis-plane-b', pBCb.onTarget, pBCb.onPick),
    };
    const planesSection = createPmGroup('INTERSECTING PLANES', pA.row.row, pA.picker.box, pB.row.row, pB.picker.box);

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'datumAxis'),
      createPmGroup('AXIS DEFINITION', modeRow.row),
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
      planeASelect: pA.row.select,
      planeAFacePicker: pA.picker,
      planeBSelect: pB.row.select,
      planeBFacePicker: pB.picker,
    };
  }

  #syncDatumAxis(draft: DatumAxisDraft): void {
    const c = this.#datumAxis;
    if (c === null) return;
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    populateSelect(c.modeSelect, getUiSelectOptions('pmc-opts-16'), draft.mode);

    c.twoPointsSection.hidden = draft.mode !== 'twoPoints';
    c.cylinderSection.hidden = draft.mode !== 'cylinderFaceAxis';
    c.planesSection.hidden = draft.mode !== 'planeIntersection';

    syncVec3(c.startVec, [draft.startX, draft.startY, draft.startZ], unit);
    syncVec3(c.endVec, [draft.endX, draft.endY, draft.endZ], unit);

    const solidOpts = this.#listSolidOptions([draft.faceSourceFeatureId, draft.planeAFaceSourceFeatureId, draft.planeBFaceSourceFeatureId]);
    populateSelect(c.faceTargetSelect, solidOpts, draft.faceSourceFeatureId);
    syncFaceChip(c.faceLabelEl, draft.face, 'Click a cylindrical/conical face in 3D', () => this.#patch('datumAxis', { face: null }));

    const planeChoices = listPlaneRefChoices(this.#host.getEvaluation(), this.#host.getEditingFeatureId());
    syncPlanePicker(c.planeASelect, c.planeAFacePicker, draft.planeAChoice, draft.planeAFaceSourceFeatureId, draft.planeAFace, draft.pickingFaceSlot === 'planeA', 'Picking Face A…', 'Pick Face A', 'Click Plane A face in 3D', planeChoices, solidOpts, () => this.#patch('datumAxis', { planeAFace: null }));
    syncPlanePicker(c.planeBSelect, c.planeBFacePicker, draft.planeBChoice, draft.planeBFaceSourceFeatureId, draft.planeBFace, draft.pickingFaceSlot === 'planeB', 'Picking Face B…', 'Pick Face B', 'Click Plane B face in 3D', planeChoices, solidOpts, () => this.#patch('datumAxis', { planeBFace: null }));
  }

  // ==================== 3. MIRROR ====================
  #buildMirror(draft: MirrorDraft): void {
    const targetRow = buildSelectRow('Target Solid', 'pm-mirror-target', (targetFeatureId) => this.#patch('mirror', { targetFeatureId }));
    const planeRow = buildSelectRow('Mirror Plane', 'pm-mirror-plane', (val) => this.#patch('mirror', { planeChoice: val as PlaneRefChoice }));
    const planeFacePicker = buildPlanarFacePicker('pm-mirror-plane', (id) => this.#patch('mirror', { planeFaceSourceFeatureId: id, planeFace: null }), () => {});
    const opRow = buildSelectRow('Operation', 'pm-mirror-operation', (val) => this.#patch('mirror', { operation: val as 'new' | 'join' }));
    const keepRow = buildCheckboxRow('Keep original body', draft.keepOriginal, 'pm-mirror-keep-original', (keepOriginal) => this.#patch('mirror', { keepOriginal }));

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'mirror'),
      createPmGroup('MIRROR PARAMETERS', targetRow.row, planeRow.row, planeFacePicker.box, opRow.row, keepRow.row),
    );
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
    const solidOpts = this.#listSolidOptions([draft.targetFeatureId, draft.planeFaceSourceFeatureId]);
    populateSelect(c.targetSelect, solidOpts, draft.targetFeatureId);

    const planeChoices = listPlaneRefChoices(this.#host.getEvaluation(), this.#host.getEditingFeatureId());
    syncPlanePicker(c.planeSelect, c.planeFacePicker, draft.planeChoice, draft.planeFaceSourceFeatureId, draft.planeFace, draft.planeChoice === 'planarFace', 'Click Face in 3D', 'Click Face in 3D', 'Click a planar mirror face in 3D', planeChoices, solidOpts, () => this.#patch('mirror', { planeFace: null }));
    populateSelect(c.operationSelect, getUiSelectOptions('pmc-opts-17'), draft.operation);
    c.keepOriginalCheckbox.checked = draft.keepOriginal;
  }

  // ==================== 4. LINEAR PATTERN ====================
  #buildLinearPattern(draft: LinearPatternDraft): void {
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    const targetRow = buildSelectRow('Target Solid', 'pm-lpattern-target', (targetFeatureId) => this.#patch('linearPattern', { targetFeatureId }));
    const dir1Row = buildSelectRow('Direction 1', 'pm-lpattern-dir1', (val) => this.#patch('linearPattern', { dir1Preset: val as AxisDirPreset }));
    const dir1Vec = buildVec3Row('Dir 1 Vector', [draft.dir1X, draft.dir1Y, draft.dir1Z], ['pm-lpattern-dir1-x', 'pm-lpattern-dir1-y', 'pm-lpattern-dir1-z'], this.#vec3Cb('linearPattern', ['dir1X', 'dir1Y', 'dir1Z']));
    const spacing1Row = buildInputRow('Spacing 1', draft.spacing1, 'pm-lpattern-spacing1', (spacing1) => this.#patch('linearPattern', { spacing1 }), unit);
    const count1Row = buildInputRow('Count 1', draft.count1, 'pm-lpattern-count1', (count1) => this.#patch('linearPattern', { count1 }));

    const enableDir2Row = buildCheckboxRow('Enable Direction 2 (2D Grid)', draft.enableDir2, 'pm-lpattern-enable-dir2', (enableDir2) => this.#patch('linearPattern', { enableDir2 }));
    const dir2Row = buildSelectRow('Direction 2', 'pm-lpattern-dir2', (val) => this.#patch('linearPattern', { dir2Preset: val as AxisDirPreset }));
    const dir2Vec = buildVec3Row('Dir 2 Vector', [draft.dir2X, draft.dir2Y, draft.dir2Z], ['pm-lpattern-dir2-x', 'pm-lpattern-dir2-y', 'pm-lpattern-dir2-z'], this.#vec3Cb('linearPattern', ['dir2X', 'dir2Y', 'dir2Z']));
    const spacing2Row = buildInputRow('Spacing 2', draft.spacing2, 'pm-lpattern-spacing2', (spacing2) => this.#patch('linearPattern', { spacing2 }), unit);
    const count2Row = buildInputRow('Count 2', draft.count2, 'pm-lpattern-count2', (count2) => this.#patch('linearPattern', { count2 }));
    const dir2Box = createDivRow('pm-subblock', dir2Row.row, dir2Vec.wrap, spacing2Row.row, count2Row.row);

    const modeRow = buildSelectRow('Output Mode', 'pm-lpattern-mode', (val) => this.#patch('linearPattern', { mode: val as PatternMode }));
    const includeSeedRow = buildCheckboxRow('Include seed body', draft.includeSeed, 'pm-lpattern-include-seed', (includeSeed) => this.#patch('linearPattern', { includeSeed }));

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'linearPattern'),
      createPmGroup('TARGET & DIRECTION 1', targetRow.row, dir1Row.row, dir1Vec.wrap, spacing1Row.row, count1Row.row),
      createPmGroup('DIRECTION 2 & OPTIONS', enableDir2Row.row, dir2Box, modeRow.row, includeSeedRow.row),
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
    syncVec3(c.dir1Vec, [draft.dir1X, draft.dir1Y, draft.dir1Z]);
    c.spacing1Unit.textContent = unit;
    syncInput(c.spacing1Input, draft.spacing1);
    syncInput(c.count1Input, draft.count1);

    c.enableDir2Checkbox.checked = draft.enableDir2;
    c.dir2Box.hidden = !draft.enableDir2;
    populateSelect(c.dir2Select, getDirPresetOptions(), draft.dir2Preset);
    c.dir2Vec.wrap.hidden = draft.dir2Preset !== 'custom';
    syncVec3(c.dir2Vec, [draft.dir2X, draft.dir2Y, draft.dir2Z]);
    c.spacing2Unit.textContent = unit;
    syncInput(c.spacing2Input, draft.spacing2);
    syncInput(c.count2Input, draft.count2);

    populateSelect(c.modeSelect, getPatternModeOptions(), draft.mode);
    c.includeSeedCheckbox.checked = draft.includeSeed;
  }

  // ==================== 5. CIRCULAR PATTERN ====================
  #buildCircularPattern(draft: CircularPatternDraft): void {
    const unit = displayUnitLabel(this.#host.getDisplayUnit());
    const targetRow = buildSelectRow('Target Solid', 'pm-cpattern-target', (targetFeatureId) => this.#patch('circularPattern', { targetFeatureId }));
    const axisRow = buildSelectRow('Rotation Axis', 'pm-cpattern-axis', (val) => this.#patch('circularPattern', { axisChoice: val as CircularAxisChoice }));
    const originVec = buildVec3Row('Axis Origin', [draft.originX, draft.originY, draft.originZ], ['pm-cpattern-origin-x', 'pm-cpattern-origin-y', 'pm-cpattern-origin-z'], this.#vec3Cb('circularPattern', ['originX', 'originY', 'originZ']), unit);
    const dirVec = buildVec3Row('Axis Dir', [draft.dirX, draft.dirY, draft.dirZ], ['pm-cpattern-dir-x', 'pm-cpattern-dir-y', 'pm-cpattern-dir-z'], this.#vec3Cb('circularPattern', ['dirX', 'dirY', 'dirZ']));
    const customAxisBox = createDivRow('pm-subblock', originVec.wrap, dirVec.wrap);

    const countRow = buildInputRow('Count', draft.count, 'pm-cpattern-count', (count) => this.#patch('circularPattern', { count }));
    const spacingRow = buildSelectRow('Spacing', 'pm-cpattern-spacing', (val) => this.#patch('circularPattern', { spacingKind: val as CircularPatternSpacing['kind'] }));
    const angleRow = buildInputRow('Angle', draft.angleDeg, 'pm-cpattern-angle', (angleDeg) => this.#patch('circularPattern', { angleDeg }), 'deg');
    const modeRow = buildSelectRow('Output Mode', 'pm-cpattern-mode', (val) => this.#patch('circularPattern', { mode: val as PatternMode }));
    const includeSeedRow = buildCheckboxRow('Include seed body', draft.includeSeed, 'pm-cpattern-include-seed', (includeSeed) => this.#patch('circularPattern', { includeSeed }));

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'circularPattern'),
      createPmGroup('CIRCULAR PATTERN', targetRow.row, axisRow.row, customAxisBox, countRow.row, spacingRow.row, angleRow.row, modeRow.row, includeSeedRow.row),
    );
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

    const axisOpts: SelectOption[] = [
      ...listActiveDatumAxes(this.#host.getEvaluation(), this.#host.getEditingFeatureId()).map((axis) => ({
        value: `datumAxis:${axis.id}`,
        label: `Datum Axis (${axis.name})`,
      })),
      ...getUiSelectOptions('pmc-explicit-axes'),
    ];
    populateSelect(c.axisSelect, axisOpts, draft.axisChoice);

    c.customAxisBox.hidden = draft.axisChoice !== 'explicit:custom';
    syncVec3(c.originVec, [draft.originX, draft.originY, draft.originZ], unit);
    syncVec3(c.dirVec, [draft.dirX, draft.dirY, draft.dirZ]);

    syncInput(c.countInput, draft.count);
    populateSelect(c.spacingSelect, getUiSelectOptions('pmc-opts-18'), draft.spacingKind);
    c.angleField.hidden = draft.spacingKind === 'equalFullCircle';
    syncInput(c.angleInput, draft.angleDeg);
    populateSelect(c.modeSelect, getPatternModeOptions(), draft.mode);
    c.includeSeedCheckbox.checked = draft.includeSeed;
  }

  // ==================== 6. LOFT ====================
  #buildLoft(draft: LoftDraft): void {
    const sectionList = createDivRow('pm-section-list');
    const addSectionBtn = createActionButton(
      '+ Add Section',
      'pm-loft-add-section',
      () =>
        this.#upd('loft', (cur) => {
          const sketches = listSketchFeatures(this.#host.getEvaluation(), this.#host.getEditingFeatureId()).filter((s) => s.profiles.length > 0);
          const pick = sketches.find((s) => !cur.sections.some((sec) => sec.sketchFeatureId === s.id)) ?? sketches[sketches.length - 1];
          return { ...cur, sections: [...cur.sections, { sketchFeatureId: pick?.id ?? '', profileId: '' }] };
        }),
      'pm-add-btn',
    );
    const ruledRow = buildCheckboxRow('Ruled surface (straight loft)', draft.ruled, 'pm-loft-ruled', (ruled) => this.#patch('loft', { ruled }));
    const solidRow = buildCheckboxRow('Create solid body', draft.isSolid, 'pm-loft-solid', (isSolid) => this.#patch('loft', { isSolid }));
    const opRow = buildSelectRow('Operation', 'pm-loft-operation', (val) => this.#patch('loft', { operation: val as BooleanOperationKind }));
    const targetRow = buildSelectRow('Target Body', 'pm-loft-target', (val) => this.#patch('loft', { targetFeatureIds: val.length > 0 ? [val] : [] }));

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'loft'),
      createPmGroup('CROSS SECTIONS (≥ 2)', sectionList, addSectionBtn),
      createPmGroup('OPTIONS & OPERATION', ruledRow.row, solidRow.row, opRow.row, targetRow.row),
    );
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
    const sketchOpts = this.#sketchOpts(evalDoc, editingId);

    c.sectionList.replaceChildren();
    if (draft.sections.length === 0) {
      c.sectionList.append(createHintText('Add at least 2 sketch profile sections to loft.', 'pm-topo-empty'));
    } else {
      const sel = createEmptySelect;
      const makeActionBtn = (title: string, testId: string, onClick: () => void) =>
        createPmCloseIconBtn(title, title, onClick, testId);
      draft.sections.forEach((sec, idx) => {
        const select = sel(`pm-loft-section-${String(idx)}`, `Loft section ${String(idx + 1)}`, 'pm-select', (v) =>
          this.#upd('loft', (cur) => ({
            ...cur,
            sections: cur.sections.map((item, i) => (i === idx ? { sketchFeatureId: v, profileId: '' as const } : item)),
          })),
        );
        populateSelect(select, sketchOpts, sec.sketchFeatureId);

        const moveSection = (dir: -1 | 1): void =>
          this.#upd('loft', (cur) => {
            const target = idx + dir;
            if (target < 0 || target >= cur.sections.length) return cur;
            const next = [...cur.sections];
            const [moved] = next.splice(idx, 1);
            next.splice(target, 0, moved!);
            return { ...cur, sections: next };
          });
        const mkMove = (btn: HTMLButtonElement, label: string, disabled: boolean) => {
          btn.setAttribute('aria-label', `Move section ${String(idx + 1)} ${label}`);
          btn.disabled = disabled;
          return btn;
        };
        const upBtn = mkMove(createActionButton('↑', `pm-loft-section-up-${String(idx)}`, () => moveSection(-1), 'pm-section-icon-btn', 'Move section up'), 'up', idx === 0);
        const downBtn = mkMove(createActionButton('↓', `pm-loft-section-down-${String(idx)}`, () => moveSection(1), 'pm-section-icon-btn', 'Move section down'), 'down', idx === draft.sections.length - 1);
        const removeBtn = makeActionBtn(
          `Remove section ${String(idx + 1)}`,
          `pm-loft-section-remove-${String(idx)}`,
          () => this.#upd('loft', (cur) => ({ ...cur, sections: cur.sections.filter((_, i) => i !== idx) })),
        );

        c.sectionList.append(
          createDivRow(
            'pm-section-row',
            createBadge(String(idx + 1), 'pm-section-idx'),
            select,
            upBtn,
            downBtn,
            removeBtn,
          ),
        );

        const secSketch = sketches.find((s) => s.id === sec.sketchFeatureId);
        if (secSketch !== undefined && secSketch.profiles.length > 1) {
          const profSelect = sel(`pm-loft-section-profile-${String(idx)}`, `Loft section ${String(idx + 1)} profile`, 'pm-select', (v) =>
            this.#upd('loft', (cur) => ({
              ...cur,
              sections: cur.sections.map((item, i) => (i === idx ? { ...item, profileId: v } : item)),
            })),
          );
          populateSelect(
            profSelect,
            [
              { value: '', label: 'Auto (First Profile)' },
              ...secSketch.profiles.map((p, pIdx) => ({ value: p.id, label: `Profile ${String(pIdx + 1)} (${p.area.toFixed(1)} mm²)` })),
            ],
            sec.profileId,
          );
          c.sectionList.append(profSelect);
        }
      });
    }

    c.ruledCheckbox.checked = draft.ruled;
    c.solidCheckbox.checked = draft.isSolid;
    populateSelect(c.operationSelect, getBooleanOpOptions(), draft.operation);
    c.targetField.hidden = draft.operation === 'new';
    populateSelect(c.targetSelect, this.#listSolidOptions(draft.targetFeatureIds), draft.targetFeatureIds[0] ?? '');
  }

  // ==================== 7. SWEEP ====================
  #buildSweep(draft: SweepDraft): void {
    const profileSketchRow = buildSelectRow('Profile Sketch', 'pm-sweep-profile-sketch', (val) => this.#patch('sweep', { profileSketchFeatureId: val, profileId: '' }));
    const profileIdRow = buildSelectRow('Profile', 'pm-sweep-profile-id', (profileId) => this.#patch('sweep', { profileId }));
    const spineKindRow = buildSelectRow('Spine Type', 'pm-sweep-spine-kind', (val) => this.#patch('sweep', { spineKind: val as SweepSpineRef['kind'] }));
    const spineSketchRow = buildSelectRow('Spine Sketch', 'pm-sweep-spine-sketch', (spineSketchFeatureId) => this.#patch('sweep', { spineSketchFeatureId }));
    const spineSketch3DRow = buildSelectRow('3D Sketch Spine', 'pm-sweep-spine-sketch3d', (spineSketch3DFeatureId) => this.#patch('sweep', { spineSketch3DFeatureId }));
    const spineTargetRow = buildSelectRow('Edge Body', 'pm-sweep-spine-target', (val) => this.#patch('sweep', { spineSourceFeatureId: val, spineEdges: [] }));
    const spineEdgesList = createFieldGroup('pm-topo-list', 'pm-sweep-spine-edges');
    const spineEdgesBox = createDivRow('pm-subblock', spineTargetRow.row, createPmPickPill('edge', '3D Edge Pick (spine path)'), spineEdgesList);

    const modeRow = buildSelectRow('Orientation', 'pm-sweep-mode', (val) => this.#patch('sweep', { mode: val as SweepModeKind }));
    const upVec = buildVec3Row('Up Vector', [draft.upX, draft.upY, draft.upZ], ['pm-sweep-up-x', 'pm-sweep-up-y', 'pm-sweep-up-z'], this.#vec3Cb('sweep', ['upX', 'upY', 'upZ']));
    const transitionRow = buildSelectRow('Transition', 'pm-sweep-transition', (val) => this.#patch('sweep', { transitionMode: val as SweepTransitionKind }));
    const lawRow = buildSelectRow('Scale Law', 'pm-sweep-law', (val) => this.#patch('sweep', { lawKind: val as SweepLawDraftKind }));
    const lawStartRow = buildInputRow('Start Scale', draft.lawStartFactor, 'pm-sweep-law-start', (lawStartFactor) => this.#patch('sweep', { lawStartFactor }));
    const lawEndRow = buildInputRow('End Scale', draft.lawEndFactor, 'pm-sweep-law-end', (lawEndFactor) => this.#patch('sweep', { lawEndFactor }));
    const opRow = buildSelectRow('Operation', 'pm-sweep-operation', (val) => this.#patch('sweep', { operation: val as BooleanOperationKind }));
    const targetRow = buildSelectRow('Target Body', 'pm-sweep-target', (val) => this.#patch('sweep', { targetFeatureIds: val.length > 0 ? [val] : [] }));

    const auxSpineRow = buildSelectRow('Aux Guide', 'pm-sweep-aux-sketch', (auxSpineSketchFeatureId) => this.#patch('sweep', { auxSpineSketchFeatureId }));
    const guideContactRow = buildSelectRow('Guide Contact', 'pm-sweep-guide-contact', (val) => this.#patch('sweep', { guideContact: val as SweepGuideContactKind }));
    const curvilinearRow = buildCheckboxRow('Curvilinear Equivalence', draft.curvilinearEquivalence === true, 'pm-sweep-curvilinear', (curvilinearEquivalence) => this.#patch('sweep', { curvilinearEquivalence }));
    const twistRow = buildInputRow('Twist Angle', draft.twistAngleDeg ?? '0', 'pm-sweep-twist-deg', (twistAngleDeg) => this.#patch('sweep', { twistAngleDeg }), '°');
    const sweepAdvancedDetails = createDetailsSection(
      'Guide Curve & Twist',
      'pm-details',
      'pm-details-summary',
      'pm-sweep-advanced',
      false,
      auxSpineRow.row,
      guideContactRow.row,
      curvilinearRow.row,
      twistRow.row,
    );

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'sweep'),
      createPmGroup('PROFILE', profileSketchRow.row, profileIdRow.row),
      createPmGroup('SPINE PATH', spineKindRow.row, spineSketchRow.row, spineSketch3DRow.row, spineEdgesBox),
      createPmGroup('SWEEP OPTIONS', modeRow.row, upVec.wrap, transitionRow.row, lawRow.row, lawStartRow.row, lawEndRow.row, opRow.row, targetRow.row, sweepAdvancedDetails),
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
    const sketchOpts = this.#sketchOpts(evalDoc, editingId);
    populateSelect(c.profileSketchSelect, sketchOpts, draft.profileSketchFeatureId);

    const profileSketch = sketches.find((s) => s.id === draft.profileSketchFeatureId);
    populateSelect(
      c.profileIdSelect,
      [
        { value: '', label: 'Auto (First Closed Profile)' },
        ...(profileSketch?.profiles.map((p, idx) => ({ value: p.id, label: `Profile ${String(idx + 1)} (${p.area.toFixed(1)} mm²)` })) ?? []),
      ],
      draft.profileId,
    );

    const sketch3Ds = listActiveSketch3DFeatures(evalDoc, editingId);
    const sketch3DOpts: SelectOption[] =
      sketch3Ds.length > 0 ? sketch3Ds.map((s) => ({ value: s.id, label: `${s.name} (3D)` })) : [{ value: '', label: 'No 3D sketches available' }];

    populateSelect(c.spineKindSelect, getUiSelectOptions('pmc-opts-19'), draft.spineKind);
    c.spineSketchField.hidden = draft.spineKind !== 'sketchEntities';
    c.spineSketch3DField.hidden = draft.spineKind !== 'sketch3d';
    c.spineEdgesBox.hidden = draft.spineKind !== 'solidEdges';
    populateSelect(c.spineSketchSelect, sketchOpts, draft.spineSketchFeatureId);
    populateSelect(c.spineSketch3DSelect, sketch3DOpts, draft.spineSketch3DFeatureId ?? '');

    const solidOpts = this.#listSolidOptions([draft.spineSourceFeatureId, ...draft.targetFeatureIds]);
    populateSelect(c.spineTargetSelect, solidOpts, draft.spineSourceFeatureId);
    renderEdgeList(c.spineEdgesList, draft.spineEdges, this.#host.getDisplayUnit(), 'No spine edges selected — click edges on the solid in 3D.', (edgeIndex) =>
      this.#upd('sweep', (cur) => ({ ...cur, spineEdges: cur.spineEdges.filter((e) => e.edgeIndex !== edgeIndex) })),
    );

    populateSelect(c.modeSelect, getUiSelectOptions('pmc-opts-20'), draft.mode);
    c.upVec.wrap.hidden = draft.mode !== 'fixedUp';
    syncVec3(c.upVec, [draft.upX, draft.upY, draft.upZ]);

    populateSelect(
      c.auxSpineSelect,
      [{ value: '', label: 'None' }, ...(sketches.length > 0 ? sketchOpts : []), ...(sketch3Ds.length > 0 ? sketch3DOpts : [])],
      draft.auxSpineSketchFeatureId ?? '',
    );
    populateSelect(c.guideContactSelect, getUiSelectOptions('pmc-opts-21'), draft.guideContact ?? 'none');
    c.curvilinearCheckbox.checked = draft.curvilinearEquivalence === true;
    syncInput(c.twistInput, draft.twistAngleDeg ?? '0');

    populateSelect(c.transitionSelect, getUiSelectOptions('pmc-opts-22'), draft.transitionMode);
    populateSelect(c.lawSelect, getUiSelectOptions('pmc-opts-23'), draft.lawKind);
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
    const kindRow = buildSelectRow('Curve Type', 'pm-sketch3d-entity-kind', (val) =>
      this.#upd('sketch3d', (c) => {
        const nextKind = val as Sketch3DEntityKind;
        let pts = c.points;
        if (nextKind === 'line3d') {
          pts = pts.length >= 2 ? pts.slice(0, 2) : [...pts, { x: '30', y: '0', z: '10' }];
        } else if (nextKind === 'arc3d') {
          pts = pts.length >= 3 ? pts.slice(0, 3) : [...pts, { x: '20', y: '10', z: '10' }, { x: '40', y: '0', z: '0' }].slice(0, 3);
        }
        return { ...c, entityKind: nextKind, points: pts, pickingFace: nextKind === 'curveOnSurface3d' };
      }),
    );
    const closedRow = buildCheckboxRow('Closed 3D Loop', draft.closed, 'pm-sketch3d-closed', (closed) => this.#patch('sketch3d', { closed }));
    const constrRow = buildCheckboxRow('Construction Curve', draft.construction, 'pm-sketch3d-construction', (construction) => this.#patch('sketch3d', { construction }));

    const pointsUnitEl = createBadge(unit, 'pm-vec3-unit');
    const pointsList = createDivRow('pm-sketch3d-points');
    const addPointBtn = createActionButton(
      '+ Add Point',
      'pm-sketch3d-add-point',
      () =>
        this.#upd('sketch3d', (c) => {
          const last = c.points[c.points.length - 1];
          const nextX = last !== undefined && Number.isFinite(Number(last.x)) ? String(Number(last.x) + 10) : '10';
          return { ...c, points: [...c.points, { x: nextX, y: last?.y ?? '0', z: last?.z ?? '0' }] };
        }),
      'pm-ref-face-btn',
    );
    const pointsGroup = createPmGroup(
      '3D POINTS',
      createDivRow('pm-vec3-header', createBadge('Coordinates (X / Y / Z)', 'pm-field-label'), pointsUnitEl),
      pointsList,
      addPointBtn,
    );

    const originVec = buildVec3Row('Origin', [draft.originX, draft.originY, draft.originZ], ['pm-sketch3d-helix-origin-x', 'pm-sketch3d-helix-origin-y', 'pm-sketch3d-helix-origin-z'], this.#vec3Cb('sketch3d', ['originX', 'originY', 'originZ']), unit);
    const axisVec = buildVec3Row('Axis Direction', [draft.axisX, draft.axisY, draft.axisZ], ['pm-sketch3d-helix-axis-x', 'pm-sketch3d-helix-axis-y', 'pm-sketch3d-helix-axis-z'], this.#vec3Cb('sketch3d', ['axisX', 'axisY', 'axisZ']));
    const pitchRow = buildInputRow('Pitch', draft.pitch, 'pm-sketch3d-helix-pitch', (pitch) => this.#patch('sketch3d', { pitch }), unit);
    const heightRow = buildInputRow('Height', draft.height, 'pm-sketch3d-helix-height', (height) => this.#patch('sketch3d', { height }), unit);
    const radiusRow = buildInputRow('Radius', draft.radius, 'pm-sketch3d-helix-radius', (radius) => this.#patch('sketch3d', { radius }), unit);
    const leftHandedRow = buildCheckboxRow('Left-Handed Helix', draft.leftHanded, 'pm-sketch3d-helix-lefthanded', (leftHanded) => this.#patch('sketch3d', { leftHanded }));
    const helixGroup = createPmGroup('HELIX PARAMETERS', originVec.wrap, axisVec.wrap, pitchRow.row, heightRow.row, radiusRow.row, leftHandedRow.row);

    const facePicker = buildPlanarFacePicker(
      'pm-sketch3d',
      (id) => this.#patch('sketch3d', { targetFeatureId: id, face: null }),
      () => this.#upd('sketch3d', (c) => ({ ...c, pickingFace: !c.pickingFace })),
    );
    const faceGroup = createPmGroup('TARGET SURFACE', facePicker.box);

    this.#host.container.append(
      this.#makeNameGroup(draft.name, 'sketch3d'),
      createPmGroup('3D CURVE ENTITY', kindRow.row, closedRow.row, constrRow.row),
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
    const supportsClosed = draft.entityKind === 'spline3d' || draft.entityKind === 'polyline3d' || isCos;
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
    if (c.pitchUnit !== null) c.pitchUnit.textContent = unit;
    if (c.heightUnit !== null) c.heightUnit.textContent = unit;
    if (c.radiusUnit !== null) c.radiusUnit.textContent = unit;

    const sig = `${draft.entityKind}:${String(draft.points.length)}:${String(minPoints)}`;
    if (c.renderedSignature !== sig) {
      c.renderedSignature = sig;
      c.pointsList.replaceChildren();
      const rows: Sketch3DPointRowControls[] = [];
      const labels = draft.entityKind === 'line3d' ? ['Start', 'End'] : draft.entityKind === 'arc3d' ? ['Start', 'Mid', 'End'] : null;
      const visibleCount = fixedCount !== null ? Math.min(draft.points.length, fixedCount) : draft.points.length;
      for (let i = 0; i < visibleCount; i += 1) {
        const pt = draft.points[i]!;
        const rowLabel = labels?.[i] ?? `P${String(i + 1)}`;
        const makeAxisInput = (axis: 'x' | 'y' | 'z', val: string): HTMLInputElement => {
          const inp = createEl('input', {
            className: 'pm-input pm-vec3-input',
            testId: `pm-sketch3d-pt-${axis}-${String(i)}`,
            attrs: { type: 'number', step: 'any', inputmode: 'decimal', 'aria-label': `${rowLabel} ${axis.toUpperCase()}` },
          });
          inp.value = val;
          inp.addEventListener('input', () =>
            this.#upd('sketch3d', (cur) => ({
              ...cur,
              points: cur.points.map((p, idx) => (idx === i ? { ...p, [axis]: inp.value } : p)),
            })),
          );
          return inp;
        };
        const ix = makeAxisInput('x', pt.x);
        const iy = makeAxisInput('y', pt.y);
        const iz = makeAxisInput('z', pt.z);
        const removeBtn = createActionButton(
          '×',
          `pm-sketch3d-pt-remove-${String(i)}`,
          () =>
            this.#upd('sketch3d', (cur) =>
              cur.points.length <= minPoints ? cur : { ...cur, points: cur.points.filter((_, idx) => idx !== i) },
            ),
          'pm-topo-chip-remove',
          `Remove ${rowLabel}`,
        );
        removeBtn.setAttribute('aria-label', `Remove ${rowLabel}`);
        removeBtn.hidden = fixedCount !== null || draft.points.length <= minPoints;
        c.pointsList.append(createDivRow('pm-sketch3d-pt-row', createBadge(rowLabel, 'pm-sketch3d-pt-label'), ix, iy, iz, removeBtn));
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

    syncVec3(c.originVec, [draft.originX, draft.originY, draft.originZ], unit);
    syncVec3(c.axisVec, [draft.axisX, draft.axisY, draft.axisZ]);
    syncInput(c.pitchInput, draft.pitch);
    syncInput(c.heightInput, draft.height);
    syncInput(c.radiusInput, draft.radius);
    c.leftHandedCheckbox.checked = draft.leftHanded;

    populateSelect(c.facePicker.targetSelect, this.#listSolidOptions([draft.targetFeatureId]), draft.targetFeatureId);
    c.facePicker.pickBtn.classList.toggle('active', draft.pickingFace);
    c.facePicker.pickBtn.textContent = draft.pickingFace ? 'Picking Face…' : 'Pick Target Face';
    syncFaceChip(c.facePicker.chipEl, draft.face, 'Click a solid face in 3D viewport', () => this.#patch('sketch3d', { face: null }));
  }
}
