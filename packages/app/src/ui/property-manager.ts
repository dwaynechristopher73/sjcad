import type {
  BooleanOperationKind,
  DisplayUnit,
  DocumentEvaluation,
  EvaluatedFeature,
  FeatureId,
  SketchProfileId,
  TopoEdgeSelector,
  TopoFaceSelector,
} from '@sjcad/kernel';
import { formatLength } from '@sjcad/kernel/precision';
import { createEl, createIcon } from './dom.js';
import {
  buildNamedEntityOptions,
  createActionButton,
  createBadge,
  createDetailsSection,
  createDivRow,
  createFieldGroup,
  createHintText,
  createPmCheckboxRow,
  createPmCloseIconBtn,
  createPmGroup,
  createPmInputRow,
  createPmPickPill,
  createPmSelectRow,
  createStatusBanner,
  getUiSelectOptions,
  populateSelectOptions,
  syncInputValue,
} from './panel-helpers.js';
import { ConstructPropertyManagerController } from './property-manager-construct.js';
import { M34cPropertyManagerController } from './property-manager-m34c.js';
import {
  defaultTargetIdsForSketch,
  displayUnitLabel,
  listActiveSolidFeatures,
  listSketchAxisChoices,
  listSketchFeatures,
  listUpstreamSolidFeatures,
  type BooleanDraft,
  type ChamferDraft,
  type ChamferDraftMode,
  type ExtrudeDraft,
  type FeatureDraft,
  type FilletDraft,
  type LeftPanelMode,
  type PrimitiveDraft,
  type RevolveDraft,
  type ShellDraft,
} from './state.js';

export interface PropertyManagerCallbacks {
  readonly onDraftChange: (draft: FeatureDraft) => void;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

type PrimitiveFieldKey =
  | 'name'
  | 'width'
  | 'depth'
  | 'height'
  | 'radius'
  | 'originX'
  | 'originY'
  | 'originZ';

const KIND_LABELS: Readonly<Record<FeatureDraft['kind'], string>> = {
  box: 'Box',
  cylinder: 'Cylinder',
  sphere: 'Sphere',
  extrude: 'Extrude',
  revolve: 'Revolve',
  fillet: 'Fillet',
  chamfer: 'Chamfer',
  shell: 'Shell',
  boolean: 'Boolean',
  datumPlane: 'Datum Plane',
  datumAxis: 'Datum Axis',
  mirror: 'Mirror',
  linearPattern: 'Linear Pattern',
  circularPattern: 'Circular Pattern',
  loft: 'Loft',
  sweep: 'Sweep',
  sketch3d: '3D Sketch',
  hole: 'Hole',
  draft: 'Draft',
  rib: 'Rib',
  splitBody: 'Split Body',
  scaleBody: 'Scale Body',
  moveCopyBody: 'Move / Copy Body',
  mold_compensation: 'Mold Compensation',
  directEdit: 'Direct Edit',
};

interface ExtrudeControls {
  readonly sketchSelect: HTMLSelectElement;
  readonly profileList: HTMLDivElement;
  readonly operationSelect: HTMLSelectElement;
  readonly extentSelect: HTMLSelectElement;
  readonly directionField: HTMLLabelElement;
  readonly directionSelect: HTMLSelectElement;
  readonly depthField: HTMLLabelElement;
  readonly depthInput: HTMLInputElement;
  readonly depthUnit: HTMLSpanElement;
  readonly targetField: HTMLLabelElement;
  readonly targetSelect: HTMLSelectElement;
  readonly faceExtentBox: HTMLDivElement;
  readonly faceTargetSelect: HTMLSelectElement;
  readonly faceChipEl: HTMLDivElement;
  readonly offsetField: HTMLLabelElement;
  readonly offsetInput: HTMLInputElement;
  readonly offsetUnit: HTMLSpanElement;
  readonly taperInput: HTMLInputElement;
  readonly thinCheckbox: HTMLInputElement;
  readonly thinSubBox: HTMLDivElement;
  readonly thinThicknessInput: HTMLInputElement;
  readonly thinThicknessUnit: HTMLSpanElement;
  readonly thinSideSelect: HTMLSelectElement;
  readonly thinJoinSelect: HTMLSelectElement;
}

interface RevolveControls {
  readonly sketchSelect: HTMLSelectElement;
  readonly profileList: HTMLDivElement;
  readonly axisSelect: HTMLSelectElement;
  readonly angleInput: HTMLInputElement;
  readonly directionSelect: HTMLSelectElement;
  readonly operationSelect: HTMLSelectElement;
  readonly targetField: HTMLLabelElement;
  readonly targetSelect: HTMLSelectElement;
}

interface FilletControls {
  readonly targetSelect: HTMLSelectElement;
  readonly edgeCountEl: HTMLSpanElement;
  readonly clearEdgesBtn: HTMLButtonElement;
  readonly edgeList: HTMLDivElement;
  readonly radiusModeSelect: HTMLSelectElement;
  readonly radiusField: HTMLLabelElement;
  readonly radiusInput: HTMLInputElement;
  readonly radiusUnit: HTMLSpanElement;
  readonly radiusStartField: HTMLLabelElement;
  readonly radiusStartInput: HTMLInputElement;
  readonly radiusStartUnit: HTMLSpanElement;
  readonly radiusEndField: HTMLLabelElement;
  readonly radiusEndInput: HTMLInputElement;
  readonly radiusEndUnit: HTMLSpanElement;
}

interface ChamferControls {
  readonly targetSelect: HTMLSelectElement;
  readonly edgeCountEl: HTMLSpanElement;
  readonly clearEdgesBtn: HTMLButtonElement;
  readonly edgeList: HTMLDivElement;
  readonly modeSelect: HTMLSelectElement;
  readonly distanceLabelEl: HTMLSpanElement;
  readonly distanceInput: HTMLInputElement;
  readonly distanceUnit: HTMLSpanElement;
  readonly distance2Field: HTMLLabelElement;
  readonly distance2Input: HTMLInputElement;
  readonly distance2Unit: HTMLSpanElement;
  readonly angleField: HTMLLabelElement;
  readonly angleInput: HTMLInputElement;
  readonly refFaceSection: HTMLDivElement;
  readonly pickRefFaceBtn: HTMLButtonElement;
  readonly refFaceChip: HTMLDivElement;
}

interface ShellControls {
  readonly targetSelect: HTMLSelectElement;
  readonly faceCountEl: HTMLSpanElement;
  readonly clearFacesBtn: HTMLButtonElement;
  readonly faceList: HTMLDivElement;
  readonly thicknessInput: HTMLInputElement;
  readonly thicknessUnit: HTMLSpanElement;
  readonly directionSelect: HTMLSelectElement;
  readonly joinTypeSelect: HTMLSelectElement;
}

interface BooleanControls {
  readonly operationSelect: HTMLSelectElement;
  readonly baseSelect: HTMLSelectElement;
  readonly toolList: HTMLDivElement;
  readonly keepToolsCheckbox: HTMLInputElement;
}

export class PropertyManagerPanel {
  readonly element: HTMLElement;
  readonly #callbacks: PropertyManagerCallbacks;
  readonly #titleEl: HTMLSpanElement;
  readonly #okBtn: HTMLButtonElement;
  readonly #cancelBtn: HTMLButtonElement;
  readonly #formEl: HTMLFormElement;
  readonly #fieldsContainer: HTMLDivElement;
  readonly #errorEl: HTMLDivElement;

  #activeSessionKey: string | null = null;
  #currentDraft: FeatureDraft | null = null;
  #currentEvaluation: DocumentEvaluation | null = null;
  #currentEditingFeatureId: FeatureId | null = null;
  #currentDisplayUnit: DisplayUnit = 'mm';
  #extrudeControls: ExtrudeControls | null = null;
  #revolveControls: RevolveControls | null = null;
  #filletControls: FilletControls | null = null;
  #chamferControls: ChamferControls | null = null;
  #shellControls: ShellControls | null = null;
  #booleanControls: BooleanControls | null = null;
  readonly #constructController: ConstructPropertyManagerController;
  readonly #m34cController: M34cPropertyManagerController;

  constructor(callbacks: PropertyManagerCallbacks) {
    this.#callbacks = callbacks;

    this.#titleEl = createBadge('PropertyManager', 'sidebar-title');

    this.#okBtn = createEl(
      'button',
      { className: 'pm-btn pm-btn-ok', title: 'Confirm feature (Enter)', testId: 'pm-ok-btn', attrs: { type: 'submit' } },
      createIcon('check', 15),
      createEl('span', { text: 'OK' }),
    );
    this.#cancelBtn = createEl(
      'button',
      { className: 'pm-btn pm-btn-cancel', title: 'Cancel (Escape)', testId: 'pm-cancel-btn', attrs: { type: 'button' } },
      createIcon('close', 15),
      createEl('span', { text: 'Cancel' }),
    );
    this.#cancelBtn.addEventListener('click', () => this.#callbacks.onCancel());

    this.#fieldsContainer = createDivRow('pm-fields');
    const host = {
      container: this.#fieldsContainer,
      getDraft: () => this.#currentDraft,
      emitDraft: (draft: FeatureDraft) => this.#emitDraft(draft),
      getEvaluation: () => this.#currentEvaluation,
      getEditingFeatureId: () => this.#currentEditingFeatureId,
      getDisplayUnit: () => this.#currentDisplayUnit,
    };
    this.#constructController = new ConstructPropertyManagerController(host);
    this.#m34cController = new M34cPropertyManagerController(host);
    this.#errorEl = createStatusBanner('pm-error', { className: 'pm-error', role: 'alert', hidden: true });

    this.#formEl = createEl(
      'form',
      { className: 'pm-form' },
      createDivRow('pm-action-bar', this.#okBtn, this.#cancelBtn),
      this.#errorEl,
      this.#fieldsContainer,
      createHintText('Enter to confirm · Esc to cancel', 'pm-hint'),
    );
    this.#formEl.addEventListener('submit', (event) => {
      event.preventDefault();
      this.#callbacks.onConfirm();
    });
    this.#formEl.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.#callbacks.onCancel();
      }
    });

    this.element = createFieldGroup(
      'property-manager',
      'property-manager',
      createDivRow('sidebar-header pm-header', this.#titleEl),
      this.#formEl,
    );
  }

  #emitDraft(nextDraft: FeatureDraft): void {
    this.#currentDraft = nextDraft;
    this.#callbacks.onDraftChange(nextDraft);
  }

  #patchDraft<K extends FeatureDraft['kind']>(
    kind: K,
    patch: Partial<Extract<FeatureDraft, { readonly kind: K }>>,
  ): void {
    if (this.#currentDraft?.kind === kind) {
      this.#emitDraft({ ...this.#currentDraft, ...patch } as FeatureDraft);
    }
  }

  #patchCb<K extends FeatureDraft['kind']>(
    kind: K,
    key: keyof Extract<FeatureDraft, { readonly kind: K }>,
  ): (v: string) => void {
    return (v) => this.#patchDraft(kind, { [key]: v } as Partial<Extract<FeatureDraft, { readonly kind: K }>>);
  }

  #makeNameGroup<K extends FeatureDraft['kind']>(kind: K, name: string): HTMLFieldSetElement {
    return createPmGroup('FEATURE', this.#buildInputRow('Name', name, 'pm-input-name', this.#patchCb(kind, 'name' as never), undefined, true).row);
  }

  #updatePrimitiveField(key: PrimitiveFieldKey, value: string): void {
    const k = this.#currentDraft?.kind;
    if (k === 'box' || k === 'cylinder' || k === 'sphere') {
      this.#emitDraft({ ...this.#currentDraft!, [key]: value } as PrimitiveDraft);
    }
  }

  #buildInputRow = createPmInputRow;
  #buildSelectRow = createPmSelectRow;
  #populateSelectOptions = populateSelectOptions;

  #sketchOptions(): readonly { readonly value: string; readonly label: string }[] {
    const sketches = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
    return sketches.length > 0
      ? sketches.map((s) => ({
          value: s.id,
          label: `${s.name} (${String(s.profiles.length)} ${s.profiles.length === 1 ? 'profile' : 'profiles'})`,
        }))
      : [{ value: '', label: 'No sketches available' }];
  }

  #toggleProfileSelection(profileId: SketchProfileId): void {
    const draft = this.#currentDraft;
    if (draft === null || (draft.kind !== 'extrude' && draft.kind !== 'revolve')) return;
    const sketches = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
    const allIds = sketches.find((s) => s.id === draft.sketchFeatureId)?.profiles.map((p) => p.id) ?? [];

    let nextIds: SketchProfileId[];
    if (draft.profileIds.length === 0) {
      nextIds = [profileId];
    } else if (draft.profileIds.includes(profileId)) {
      nextIds = draft.profileIds.filter((id) => id !== profileId);
    } else {
      nextIds = [...draft.profileIds, profileId];
      if (allIds.length > 0 && nextIds.length === allIds.length) nextIds = [];
    }
    this.#emitDraft({ ...draft, profileIds: nextIds });
  }

  #renderProfileChips(
    container: HTMLDivElement,
    sketchFeatureId: FeatureId,
    selectedProfileIds: readonly SketchProfileId[],
  ): void {
    container.replaceChildren();
    const sketch = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId).find(
      (s) => s.id === sketchFeatureId,
    );
    if (sketch === undefined) {
      container.append(createHintText('No sketch selected. Create a closed sketch first.', 'pm-profile-empty'));
      return;
    }
    if (sketch.profiles.length === 0) {
      container.append(createHintText(`${sketch.name} has no closed profiles.`, 'pm-profile-empty'));
      return;
    }

    const implicitAll = selectedProfileIds.length === 0;
    for (let i = 0; i < sketch.profiles.length; i++) {
      const region = sketch.profiles[i]!;
      const selected = implicitAll || selectedProfileIds.includes(region.id);
      const holeText =
        region.holeLoops.length > 0
          ? ` · ${String(region.holeLoops.length)} ${region.holeLoops.length === 1 ? 'hole' : 'holes'}`
          : '';
      const chip = createEl(
        'button',
        {
          className: 'pm-profile-chip',
          testId: `pm-profile-item-${region.id}`,
          dataset: { selected: String(selected), profileId: region.id },
          attrs: { type: 'button' },
        },
        createEl('span', { text: `Profile ${String(i + 1)}` }),
        createBadge(`${region.area.toFixed(1)} mm²${holeText}`, 'pm-profile-meta'),
      );
      chip.addEventListener('click', () => this.#toggleProfileSelection(region.id));
      container.append(chip);
    }
  }

  #buildPrimitiveFields(draft: PrimitiveDraft): void {
    const buildInputRow = (label: string, val: string, tid: string, key: PrimitiveFieldKey, unit?: string, isText = false) =>
      this.#buildInputRow(label, val, tid, (v) => this.#updatePrimitiveField(key, v), unit, isText).row;

    const dimsGroup = createPmGroup('DIMENSIONS');
    if (draft.kind === 'box') {
      dimsGroup.append(
        buildInputRow('Width (X)', draft.width, 'pm-input-width', 'width', 'mm'),
        buildInputRow('Depth (Y)', draft.depth, 'pm-input-depth', 'depth', 'mm'),
        buildInputRow('Height (Z)', draft.height, 'pm-input-height', 'height', 'mm'),
      );
    } else if (draft.kind === 'cylinder') {
      dimsGroup.append(
        buildInputRow('Radius', draft.radius, 'pm-input-radius', 'radius', 'mm'),
        buildInputRow('Height (Z)', draft.height, 'pm-input-height', 'height', 'mm'),
      );
    } else {
      dimsGroup.append(buildInputRow('Radius', draft.radius, 'pm-input-radius', 'radius', 'mm'));
    }

    this.#fieldsContainer.append(
      createPmGroup('FEATURE', buildInputRow('Name', draft.name, 'pm-input-name', 'name', undefined, true)),
      dimsGroup,
      createPmGroup(
        'ORIGIN / POSITION',
        buildInputRow('Origin X', draft.originX, 'pm-input-origin-x', 'originX', 'mm'),
        buildInputRow('Origin Y', draft.originY, 'pm-input-origin-y', 'originY', 'mm'),
        buildInputRow('Origin Z', draft.originZ, 'pm-input-origin-z', 'originZ', 'mm'),
      ),
    );
  }

  #buildExtrudeFields(draft: ExtrudeDraft): void {
    const unitLbl = displayUnitLabel(this.#currentDisplayUnit);
    const sketchRow = this.#buildSelectRow('Sketch', 'pm-extrude-sketch-select', (sketchId) => {
      if (this.#currentDraft?.kind !== 'extrude') return;
      const chosen = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId).find((s) => s.id === sketchId);
      this.#emitDraft({
        ...this.#currentDraft,
        sketchFeatureId: sketchId,
        profileIds: [],
        targetFeatureIds: defaultTargetIdsForSketch(chosen, this.#currentEvaluation, this.#currentEditingFeatureId),
      });
    });

    const profileList = createFieldGroup('pm-profile-list', 'pm-extrude-profile-list');
    const profileGroup = createPmGroup(
      'PROFILE',
      sketchRow.row,
      profileList,
      createHintText('Click profiles above or directly in the 3D viewport', 'pm-subhint'),
    );

    const operationRow = this.#buildSelectRow('Operation', 'pm-extrude-operation', (val) => {
      const current = this.#currentDraft;
      if (current?.kind !== 'extrude') return;
      const op = val as BooleanOperationKind;
      const sketch = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId).find((s) => s.id === current.sketchFeatureId);
      const nextDir =
        op === 'cut' && current.extentKind === 'blind' && sketch?.params.plane.kind === 'planarFace' && current.direction === 'normal'
          ? 'reverse'
          : current.direction;
      this.#emitDraft({ ...current, operation: op, direction: nextDir });
    });

    const extentRow = this.#buildSelectRow('Extent', 'pm-extrude-extent', (val) => {
      if (this.#currentDraft?.kind !== 'extrude') return;
      const extentKind = val as ExtrudeDraft['extentKind'];
      const nextDir = extentKind === 'through' ? 'both' : this.#currentDraft.direction === 'both' ? 'normal' : this.#currentDraft.direction;
      this.#emitDraft({ ...this.#currentDraft, extentKind, direction: nextDir });
    });

    const directionRow = this.#buildSelectRow('Direction', 'pm-extrude-direction', this.#patchCb('extrude', 'direction'));
    const depthRow = this.#buildInputRow('Depth', draft.distance, 'pm-extrude-depth', this.#patchCb('extrude', 'distance'), unitLbl);
    const targetRow = this.#buildSelectRow('Target Body', 'pm-extrude-target-select', (val) =>
      this.#patchDraft('extrude', { targetFeatureIds: val.length > 0 ? [val] : [] }),
    );

    const faceTargetRow = this.#buildSelectRow('Face Body', 'pm-extrude-face-body', (val) =>
      this.#patchDraft('extrude', { extentFaceSourceFeatureId: val, extentFace: null }),
    );
    const faceChipEl = createFieldGroup('pm-topo-list', 'pm-extrude-face-chip');
    const offsetRow = this.#buildInputRow('Face Offset', draft.offsetMm ?? '0', 'pm-extrude-face-offset', this.#patchCb('extrude', 'offsetMm'), unitLbl);
    const faceExtentBox = createFieldGroup('pm-subblock', 'pm-extrude-face-extent-box', faceTargetRow.row, faceChipEl, offsetRow.row);
    faceExtentBox.hidden = true;

    const taperRow = this.#buildInputRow('Taper Angle', draft.taperAngleDeg ?? '0', 'pm-extrude-taper-deg', this.#patchCb('extrude', 'taperAngleDeg'), '°');
    const thinToggle = createPmCheckboxRow('Thin Feature (Hollow Wall)', draft.thinEnabled === true, 'pm-extrude-thin-enabled', (checked) =>
      this.#patchDraft('extrude', { thinEnabled: checked }),
    );
    const thinThickRow = this.#buildInputRow('Wall Thick.', draft.thinWallThickness ?? '2', 'pm-extrude-thin-thickness', this.#patchCb('extrude', 'thinWallThickness'), unitLbl);
    const thinSideRow = this.#buildSelectRow('Wall Side', 'pm-extrude-thin-side', this.#patchCb('extrude', 'thinSide'));
    const thinJoinRow = this.#buildSelectRow('Corner Join', 'pm-extrude-thin-join', this.#patchCb('extrude', 'thinJoinType'));
    const thinSubBox = createDivRow('pm-subblock', thinThickRow.row, thinSideRow.row, thinJoinRow.row);
    const advancedDetails = createDetailsSection(
      'Advanced Extents / Thin / Taper',
      'pm-details',
      'pm-details-summary',
      'pm-extrude-advanced',
      false,
      taperRow.row,
      thinToggle.row,
      thinSubBox,
    );

    this.#fieldsContainer.append(
      this.#makeNameGroup('extrude', draft.name),
      profileGroup,
      createPmGroup('EXTENT & OPERATION', operationRow.row, extentRow.row, directionRow.row, depthRow.row, faceExtentBox, targetRow.row, advancedDetails),
    );
    this.#extrudeControls = {
      sketchSelect: sketchRow.select,
      profileList,
      operationSelect: operationRow.select,
      extentSelect: extentRow.select,
      directionField: directionRow.row,
      directionSelect: directionRow.select,
      depthField: depthRow.row,
      depthInput: depthRow.input,
      depthUnit: depthRow.unitEl!,
      targetField: targetRow.row,
      targetSelect: targetRow.select,
      faceExtentBox,
      faceTargetSelect: faceTargetRow.select,
      faceChipEl,
      offsetField: offsetRow.row,
      offsetInput: offsetRow.input,
      offsetUnit: offsetRow.unitEl!,
      taperInput: taperRow.input,
      thinCheckbox: thinToggle.input,
      thinSubBox,
      thinThicknessInput: thinThickRow.input,
      thinThicknessUnit: thinThickRow.unitEl!,
      thinSideSelect: thinSideRow.select,
      thinJoinSelect: thinJoinRow.select,
    };
  }

  #syncExtrudeControls(draft: ExtrudeDraft): void {
    const c = this.#extrudeControls;
    if (c === null) return;

    this.#populateSelectOptions(c.sketchSelect, this.#sketchOptions(), draft.sketchFeatureId);
    this.#renderProfileChips(c.profileList, draft.sketchFeatureId, draft.profileIds);
    this.#populateSelectOptions(c.operationSelect, getUiSelectOptions('pm-opts-1'), draft.operation);
    this.#populateSelectOptions(c.extentSelect, getUiSelectOptions('pm-opts-2'), draft.extentKind);

    c.directionField.hidden = draft.extentKind === 'symmetric';
    this.#populateSelectOptions(
      c.directionSelect,
      getUiSelectOptions(draft.extentKind === 'through' ? 'pm-opts-3' : 'pm-opts-4'),
      draft.direction,
    );

    const isFaceExtent = draft.extentKind === 'upToFace' || draft.extentKind === 'offsetFromFace';
    c.depthField.hidden = draft.extentKind !== 'blind' && draft.extentKind !== 'symmetric';
    const unitLbl = displayUnitLabel(this.#currentDisplayUnit);
    c.depthUnit.textContent = unitLbl;
    syncInputValue(c.depthInput, draft.distance);

    const solidOpts = buildNamedEntityOptions(
      listUpstreamSolidFeatures(this.#currentEvaluation, this.#currentEditingFeatureId),
      'No upstream solids',
    );
    c.faceExtentBox.hidden = !isFaceExtent;
    this.#populateSelectOptions(c.faceTargetSelect, solidOpts, draft.extentFaceSourceFeatureId ?? draft.targetFeatureIds[0] ?? '');
    c.faceChipEl.replaceChildren(
      createHintText(
        draft.extentFace != null
          ? `Face #${String(draft.extentFace.faceIndex)}`
          : 'Click a target face on the solid in the 3D viewport.',
        draft.extentFace ? 'pm-topo-chip' : 'pm-topo-empty',
      ),
    );
    c.offsetField.hidden = draft.extentKind !== 'offsetFromFace';
    c.offsetUnit.textContent = unitLbl;
    syncInputValue(c.offsetInput, draft.offsetMm ?? '0');

    c.targetField.hidden = !(draft.operation !== 'new' || draft.extentKind === 'through' || draft.extentKind === 'upToNext');
    this.#populateSelectOptions(c.targetSelect, solidOpts, draft.targetFeatureIds[0] ?? '');

    syncInputValue(c.taperInput, draft.taperAngleDeg ?? '0');
    c.thinCheckbox.checked = draft.thinEnabled === true;
    c.thinSubBox.hidden = draft.thinEnabled !== true;
    c.thinThicknessUnit.textContent = unitLbl;
    syncInputValue(c.thinThicknessInput, draft.thinWallThickness ?? '2');
    this.#populateSelectOptions(c.thinSideSelect, getUiSelectOptions('pm-opts-5'), draft.thinSide ?? 'inward');
    this.#populateSelectOptions(c.thinJoinSelect, getUiSelectOptions('pm-opts-6'), draft.thinJoinType ?? 'arc');
  }

  #buildRevolveFields(draft: RevolveDraft): void {
    const sketchRow = this.#buildSelectRow('Sketch', 'pm-revolve-sketch-select', (sketchId) => {
      if (this.#currentDraft?.kind !== 'revolve') return;
      const chosen = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId).find((s) => s.id === sketchId);
      const axisChoices = listSketchAxisChoices(chosen, this.#currentEvaluation, this.#currentEditingFeatureId);
      this.#emitDraft({
        ...this.#currentDraft,
        sketchFeatureId: sketchId,
        profileIds: [],
        axisChoice: axisChoices[0]?.value ?? 'axis:sketch-y',
        targetFeatureIds: defaultTargetIdsForSketch(chosen, this.#currentEvaluation, this.#currentEditingFeatureId),
      });
    });

    const profileList = createFieldGroup('pm-profile-list', 'pm-revolve-profile-list');
    const axisRow = this.#buildSelectRow('Axis', 'pm-revolve-axis-select', this.#patchCb('revolve', 'axisChoice'));
    const angleRow = this.#buildInputRow('Angle', draft.angleDeg, 'pm-revolve-angle', this.#patchCb('revolve', 'angleDeg'), 'deg');
    const directionRow = this.#buildSelectRow('Direction', 'pm-revolve-direction', this.#patchCb('revolve', 'direction'));
    const operationRow = this.#buildSelectRow('Operation', 'pm-revolve-operation', this.#patchCb('revolve', 'operation'));
    const targetRow = this.#buildSelectRow('Target Body', 'pm-revolve-target-select', (val) =>
      this.#patchDraft('revolve', { targetFeatureIds: val.length > 0 ? [val] : [] }),
    );

    this.#fieldsContainer.append(
      this.#makeNameGroup('revolve', draft.name),
      createPmGroup('PROFILE', sketchRow.row, profileList, createHintText('Click profiles above or directly in the 3D viewport', 'pm-subhint')),
      createPmGroup('AXIS & SWEEP', axisRow.row, angleRow.row, directionRow.row, operationRow.row, targetRow.row),
    );
    this.#revolveControls = {
      sketchSelect: sketchRow.select,
      profileList,
      axisSelect: axisRow.select,
      angleInput: angleRow.input,
      directionSelect: directionRow.select,
      operationSelect: operationRow.select,
      targetField: targetRow.row,
      targetSelect: targetRow.select,
    };
  }

  #syncRevolveControls(draft: RevolveDraft): void {
    const c = this.#revolveControls;
    if (c === null) return;

    const sketches = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
    this.#populateSelectOptions(c.sketchSelect, this.#sketchOptions(), draft.sketchFeatureId);
    this.#renderProfileChips(c.profileList, draft.sketchFeatureId, draft.profileIds);

    const chosenSketch = sketches.find((s) => s.id === draft.sketchFeatureId);
    this.#populateSelectOptions(
      c.axisSelect,
      listSketchAxisChoices(chosenSketch, this.#currentEvaluation, this.#currentEditingFeatureId),
      draft.axisChoice,
    );
    syncInputValue(c.angleInput, draft.angleDeg);
    this.#populateSelectOptions(c.directionSelect, getUiSelectOptions('pm-opts-7'), draft.direction);
    this.#populateSelectOptions(c.operationSelect, getUiSelectOptions('pm-opts-1'), draft.operation);

    c.targetField.hidden = draft.operation === 'new';
    this.#populateSelectOptions(
      c.targetSelect,
      buildNamedEntityOptions(listUpstreamSolidFeatures(this.#currentEvaluation, this.#currentEditingFeatureId), 'No upstream solids'),
      draft.targetFeatureIds[0] ?? '',
    );
  }

  #listTargetSolidCandidates(includeIds: readonly FeatureId[] = []): readonly EvaluatedFeature[] {
    const active = listActiveSolidFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
    const upstream = listUpstreamSolidFeatures(
      this.#currentEvaluation,
      this.#currentEditingFeatureId,
    );
    const candidates: EvaluatedFeature[] = [...active];
    for (const id of includeIds) {
      if (id.length === 0 || candidates.some((s) => s.id === id)) {
        continue;
      }
      const match = upstream.find((s) => s.id === id);
      if (match !== undefined) {
        candidates.push(match);
      }
    }
    return candidates;
  }

  #renderTopoChips(
    container: HTMLDivElement,
    mode: 'edge' | 'face',
    items: readonly { readonly index: number; readonly meta: string }[],
    emptyText: string,
    onRemove: (index: number) => void,
  ): void {
    container.replaceChildren();
    if (items.length === 0) {
      container.append(createHintText(emptyText, 'pm-topo-empty'));
      return;
    }
    const cap = mode === 'edge' ? 'Edge' : 'Face';
    const dataKey = mode === 'edge' ? 'edgeIndex' : 'faceIndex';
    const makeActionBtn = (title: string, testId: string, ariaLabel: string, onClick: () => void) =>
      createPmCloseIconBtn(title, ariaLabel, onClick, testId);
    for (const item of items) {
      const idxStr = String(item.index);
      const removeBtn =
        mode === 'edge'
          ? makeActionBtn(`Remove ${cap} #${idxStr}`, `pm-edge-chip-remove-${idxStr}`, `Remove ${mode} ${idxStr}`, () => onRemove(item.index))
          : makeActionBtn(`Remove ${cap} #${idxStr}`, `pm-face-chip-remove-${idxStr}`, `Remove ${mode} ${idxStr}`, () => onRemove(item.index));
      container.append(
        createEl(
          'div',
          {
            className: `pm-topo-chip pm-${mode}-chip`,
            testId: `pm-${mode}-chip-${idxStr}`,
            dataset: { [dataKey]: idxStr },
          },
          createEl(
            'span',
            { className: 'pm-topo-chip-main' },
            createBadge(`${cap} #${idxStr}`, 'pm-topo-chip-label'),
            item.meta.length > 0 ? createBadge(item.meta, 'pm-topo-chip-meta') : null,
          ),
          removeBtn,
        ),
      );
    }
  }

  #renderEdgeChips(
    container: HTMLDivElement,
    edges: readonly TopoEdgeSelector[],
    onRemove: (edgeIndex: number) => void,
  ): void {
    this.#renderTopoChips(
      container,
      'edge',
      edges.map((e) => ({
        index: e.edgeIndex,
        meta: e.lengthHint !== undefined ? formatLength(e.lengthHint, this.#currentDisplayUnit) : e.topoTag ?? '',
      })),
      'No edges selected — click edges on the target solid in the 3D viewport.',
      onRemove,
    );
  }

  #renderFaceChips(
    container: HTMLDivElement,
    faces: readonly TopoFaceSelector[],
    onRemove: (faceIndex: number) => void,
  ): void {
    this.#renderTopoChips(
      container,
      'face',
      faces.map((f) => ({
        index: f.faceIndex,
        meta: f.areaHint !== undefined ? `${f.areaHint.toFixed(1)} mm²` : f.topoTag ?? '',
      })),
      '0 faces selected (closed hollow shell). Click 3D faces to remove them.',
      onRemove,
    );
  }

  #buildPickBar(
    mode: 'edge' | 'face',
    label: string,
    initialCountText: string,
    clearBtn: HTMLButtonElement,
    listTestId: string,
  ): {
    readonly countEl: HTMLSpanElement;
    readonly clearBtn: HTMLButtonElement;
    readonly pickBar: HTMLDivElement;
    readonly listEl: HTMLDivElement;
  } {
    const countEl = createBadge(initialCountText, 'pm-pick-count');
    const pickBar = createPmPickPill(mode, label, countEl, clearBtn);
    const listEl = createFieldGroup('pm-topo-list', listTestId);
    return { countEl, clearBtn, pickBar, listEl };
  }

  #buildFilletFields(draft: FilletDraft): void {
    const targetRow = this.#buildSelectRow('Target Solid', 'pm-fillet-target-select', (val) => {
      if (this.#currentDraft?.kind === 'fillet' && val !== this.#currentDraft.targetFeatureId) {
        this.#emitDraft({ ...this.#currentDraft, targetFeatureId: val, edges: [] });
      }
    });
    const pick = this.#buildPickBar(
      'edge',
      '3D Edge Pick',
      '0 selected',
      createActionButton('Clear', 'pm-fillet-clear-edges-btn', () => {
        if (this.#currentDraft?.kind === 'fillet' && this.#currentDraft.edges.length > 0) {
          this.#emitDraft({ ...this.#currentDraft, edges: [] });
        }
      }, 'pm-clear-btn'),
      'pm-fillet-edge-list',
    );

    const radiusModeRow = this.#buildSelectRow('Radius Mode', 'pm-fillet-radius-mode', this.#patchCb('fillet', 'radiusMode'));
    const unitLabel = displayUnitLabel(this.#currentDisplayUnit);
    const radiusRow = this.#buildInputRow('Radius', draft.radius, 'pm-fillet-radius', this.#patchCb('fillet', 'radius'), unitLabel);
    const radiusStartRow = this.#buildInputRow('Start Radius', draft.radiusStart, 'pm-fillet-radius-start', this.#patchCb('fillet', 'radiusStart'), unitLabel);
    const radiusEndRow = this.#buildInputRow('End Radius', draft.radiusEnd, 'pm-fillet-radius-end', this.#patchCb('fillet', 'radiusEnd'), unitLabel);

    this.#fieldsContainer.append(
      this.#makeNameGroup('fillet', draft.name),
      createPmGroup('TARGET & EDGES', targetRow.row, pick.pickBar, pick.listEl),
      createPmGroup('FILLET RADIUS', radiusModeRow.row, radiusRow.row, radiusStartRow.row, radiusEndRow.row),
    );
    this.#filletControls = {
      targetSelect: targetRow.select,
      edgeCountEl: pick.countEl,
      clearEdgesBtn: pick.clearBtn,
      edgeList: pick.listEl,
      radiusModeSelect: radiusModeRow.select,
      radiusField: radiusRow.row,
      radiusInput: radiusRow.input,
      radiusUnit: radiusRow.unitEl!,
      radiusStartField: radiusStartRow.row,
      radiusStartInput: radiusStartRow.input,
      radiusStartUnit: radiusStartRow.unitEl!,
      radiusEndField: radiusEndRow.row,
      radiusEndInput: radiusEndRow.input,
      radiusEndUnit: radiusEndRow.unitEl!,
    };
  }

  #syncFilletControls(draft: FilletDraft): void {
    const c = this.#filletControls;
    if (c === null) return;

    this.#populateSelectOptions(
      c.targetSelect,
      buildNamedEntityOptions(this.#listTargetSolidCandidates([draft.targetFeatureId]), 'No solid bodies available'),
      draft.targetFeatureId,
    );
    c.edgeCountEl.textContent = `${String(draft.edges.length)} selected`;
    c.clearEdgesBtn.hidden = draft.edges.length === 0;
    this.#renderEdgeChips(c.edgeList, draft.edges, (edgeIndex) => {
      if (this.#currentDraft?.kind === 'fillet') {
        this.#emitDraft({ ...this.#currentDraft, edges: this.#currentDraft.edges.filter((e) => e.edgeIndex !== edgeIndex) });
      }
    });

    this.#populateSelectOptions(c.radiusModeSelect, getUiSelectOptions('pm-opts-8'), draft.radiusMode);

    const unit = displayUnitLabel(this.#currentDisplayUnit);
    const isVariable = draft.radiusMode === 'variable';
    c.radiusField.hidden = isVariable;
    c.radiusStartField.hidden = !isVariable;
    c.radiusEndField.hidden = !isVariable;
    c.radiusUnit.textContent = unit;
    c.radiusStartUnit.textContent = unit;
    c.radiusEndUnit.textContent = unit;
    syncInputValue(c.radiusInput, draft.radius);
    syncInputValue(c.radiusStartInput, draft.radiusStart);
    syncInputValue(c.radiusEndInput, draft.radiusEnd);
  }

  #buildChamferFields(draft: ChamferDraft): void {
    const targetRow = this.#buildSelectRow('Target Solid', 'pm-chamfer-target-select', (val) => {
      if (this.#currentDraft?.kind === 'chamfer' && val !== this.#currentDraft.targetFeatureId) {
        this.#emitDraft({ ...this.#currentDraft, targetFeatureId: val, edges: [], referenceFace: null, pickingRefFace: false });
      }
    });
    const pick = this.#buildPickBar(
      'edge',
      '3D Edge Pick',
      '0 selected',
      createActionButton('Clear', 'pm-chamfer-clear-edges-btn', () => {
        if (this.#currentDraft?.kind === 'chamfer' && this.#currentDraft.edges.length > 0) {
          this.#emitDraft({ ...this.#currentDraft, edges: [] });
        }
      }, 'pm-clear-btn'),
      'pm-chamfer-edge-list',
    );

    const modeRow = this.#buildSelectRow('Mode', 'pm-chamfer-mode', (val) => {
      if (this.#currentDraft?.kind !== 'chamfer') return;
      const nextMode = val as ChamferDraftMode;
      this.#emitDraft({
        ...this.#currentDraft,
        mode: nextMode,
        pickingRefFace: nextMode === 'symmetric' ? false : this.#currentDraft.pickingRefFace,
      });
    });

    const unitLabel = displayUnitLabel(this.#currentDisplayUnit);
    const distanceRow = this.#buildInputRow('Distance', draft.distance, 'pm-chamfer-distance', this.#patchCb('chamfer', 'distance'), unitLabel);
    const distance2Row = this.#buildInputRow('Distance 2', draft.distance2, 'pm-chamfer-distance2', this.#patchCb('chamfer', 'distance2'), unitLabel);
    const angleRow = this.#buildInputRow('Angle', draft.angleDeg, 'pm-chamfer-angle', this.#patchCb('chamfer', 'angleDeg'), 'deg');

    const pickRefFaceBtn = createActionButton(
      'Pick Ref Face',
      'pm-chamfer-pick-ref-face-btn',
      () => {
        if (this.#currentDraft?.kind === 'chamfer') {
          this.#emitDraft({ ...this.#currentDraft, pickingRefFace: !this.#currentDraft.pickingRefFace });
        }
      },
      'pm-ref-face-btn',
    );
    const refFaceChip = createFieldGroup('pm-ref-face-chip', 'pm-chamfer-ref-face');
    const refFaceSection = createDivRow(
      'pm-ref-face-section',
      createDivRow('pm-ref-face-row', createBadge('Ref Face', 'pm-field-label'), pickRefFaceBtn),
      refFaceChip,
    );

    this.#fieldsContainer.append(
      this.#makeNameGroup('chamfer', draft.name),
      createPmGroup('TARGET & EDGES', targetRow.row, pick.pickBar, pick.listEl),
      createPmGroup('CHAMFER SETBACK', modeRow.row, distanceRow.row, distance2Row.row, angleRow.row, refFaceSection),
    );
    this.#chamferControls = {
      targetSelect: targetRow.select,
      edgeCountEl: pick.countEl,
      clearEdgesBtn: pick.clearBtn,
      edgeList: pick.listEl,
      modeSelect: modeRow.select,
      distanceLabelEl: distanceRow.labelEl,
      distanceInput: distanceRow.input,
      distanceUnit: distanceRow.unitEl!,
      distance2Field: distance2Row.row,
      distance2Input: distance2Row.input,
      distance2Unit: distance2Row.unitEl!,
      angleField: angleRow.row,
      angleInput: angleRow.input,
      refFaceSection,
      pickRefFaceBtn,
      refFaceChip,
    };
  }

  #syncChamferControls(draft: ChamferDraft): void {
    const c = this.#chamferControls;
    if (c === null) return;

    this.#populateSelectOptions(
      c.targetSelect,
      buildNamedEntityOptions(this.#listTargetSolidCandidates([draft.targetFeatureId]), 'No solid bodies available'),
      draft.targetFeatureId,
    );
    c.edgeCountEl.textContent = `${String(draft.edges.length)} selected`;
    c.clearEdgesBtn.hidden = draft.edges.length === 0;
    this.#renderEdgeChips(c.edgeList, draft.edges, (edgeIndex) => {
      if (this.#currentDraft?.kind === 'chamfer') {
        this.#emitDraft({ ...this.#currentDraft, edges: this.#currentDraft.edges.filter((e) => e.edgeIndex !== edgeIndex) });
      }
    });

    this.#populateSelectOptions(c.modeSelect, getUiSelectOptions('pm-opts-9'), draft.mode);

    const unit = displayUnitLabel(this.#currentDisplayUnit);
    c.distanceLabelEl.textContent = draft.mode === 'twoDistance' ? 'Distance 1' : 'Distance';
    c.distanceUnit.textContent = unit;
    c.distance2Field.hidden = draft.mode !== 'twoDistance';
    c.distance2Unit.textContent = unit;
    c.angleField.hidden = draft.mode !== 'distanceAngle';
    syncInputValue(c.distanceInput, draft.distance);
    syncInputValue(c.distance2Input, draft.distance2);
    syncInputValue(c.angleInput, draft.angleDeg);

    c.refFaceSection.hidden = draft.mode === 'symmetric';
    c.pickRefFaceBtn.dataset['active'] = String(draft.pickingRefFace);
    c.pickRefFaceBtn.classList.toggle('active', draft.pickingRefFace);
    c.pickRefFaceBtn.textContent = draft.pickingRefFace ? 'Picking Face…' : 'Pick Ref Face';

    c.refFaceChip.replaceChildren();
    if (draft.referenceFace !== null) {
      c.refFaceChip.dataset['assigned'] = 'true';
      const makeActionBtn = (title: string, testId: string, ariaLabel: string, onClick: () => void) =>
        createPmCloseIconBtn(title, ariaLabel, onClick, testId);
      c.refFaceChip.append(
        createBadge(`Face #${String(draft.referenceFace.faceIndex)}`, 'pm-topo-chip-label'),
        makeActionBtn(
          'Clear reference face (use Auto)',
          'pm-chamfer-ref-face-clear',
          'Clear reference face',
          () => this.#patchDraft('chamfer', { referenceFace: null, pickingRefFace: false }),
        ),
      );
    } else {
      c.refFaceChip.dataset['assigned'] = 'false';
      c.refFaceChip.append(createBadge('Auto (first adjacent face)', 'pm-ref-face-auto'));
    }
  }

  #buildShellFields(draft: ShellDraft): void {
    const targetRow = this.#buildSelectRow('Target Solid', 'pm-shell-target-select', (val) => {
      if (this.#currentDraft?.kind === 'shell' && val !== this.#currentDraft.targetFeatureId) {
        this.#emitDraft({ ...this.#currentDraft, targetFeatureId: val, facesToRemove: [] });
      }
    });
    const pick = this.#buildPickBar(
      'face',
      '3D Face Pick',
      '0 faces',
      createActionButton('Clear', 'pm-shell-clear-faces-btn', () => {
        if (this.#currentDraft?.kind === 'shell' && this.#currentDraft.facesToRemove.length > 0) {
          this.#emitDraft({ ...this.#currentDraft, facesToRemove: [] });
        }
      }, 'pm-clear-btn'),
      'pm-shell-face-list',
    );

    const thicknessRow = this.#buildInputRow('Thickness', draft.thickness, 'pm-shell-thickness', this.#patchCb('shell', 'thickness'), displayUnitLabel(this.#currentDisplayUnit));
    const directionRow = this.#buildSelectRow('Direction', 'pm-shell-direction', this.#patchCb('shell', 'direction'));
    const joinTypeRow = this.#buildSelectRow('Corner Join', 'pm-shell-join-type', this.#patchCb('shell', 'joinType'));

    this.#fieldsContainer.append(
      this.#makeNameGroup('shell', draft.name),
      createPmGroup(
        'TARGET & FACES TO REMOVE',
        targetRow.row,
        pick.pickBar,
        pick.listEl,
        createHintText('Leave 0 faces selected for a closed hollow solid', 'pm-subhint'),
      ),
      createPmGroup('WALL PARAMETERS', thicknessRow.row, directionRow.row, joinTypeRow.row),
    );
    this.#shellControls = {
      targetSelect: targetRow.select,
      faceCountEl: pick.countEl,
      clearFacesBtn: pick.clearBtn,
      faceList: pick.listEl,
      thicknessInput: thicknessRow.input,
      thicknessUnit: thicknessRow.unitEl!,
      directionSelect: directionRow.select,
      joinTypeSelect: joinTypeRow.select,
    };
  }

  #syncShellControls(draft: ShellDraft): void {
    const c = this.#shellControls;
    if (c === null) return;

    this.#populateSelectOptions(
      c.targetSelect,
      buildNamedEntityOptions(this.#listTargetSolidCandidates([draft.targetFeatureId]), 'No solid bodies available'),
      draft.targetFeatureId,
    );
    const count = draft.facesToRemove.length;
    c.faceCountEl.textContent = `${String(count)} ${count === 1 ? 'face' : 'faces'}`;
    c.clearFacesBtn.hidden = count === 0;
    this.#renderFaceChips(c.faceList, draft.facesToRemove, (faceIndex) => {
      if (this.#currentDraft?.kind === 'shell') {
        this.#emitDraft({ ...this.#currentDraft, facesToRemove: this.#currentDraft.facesToRemove.filter((f) => f.faceIndex !== faceIndex) });
      }
    });

    c.thicknessUnit.textContent = displayUnitLabel(this.#currentDisplayUnit);
    syncInputValue(c.thicknessInput, draft.thickness);
    this.#populateSelectOptions(c.directionSelect, getUiSelectOptions('pm-opts-10'), draft.direction);
    this.#populateSelectOptions(c.joinTypeSelect, getUiSelectOptions('pm-opts-11'), draft.joinType);
  }

  #buildBooleanFields(draft: BooleanDraft): void {
    const operationRow = this.#buildSelectRow('Operation', 'pm-boolean-operation', this.#patchCb('boolean', 'operation'));
    const baseRow = this.#buildSelectRow('Base Body', 'pm-boolean-base-select', (val) => {
      if (this.#currentDraft?.kind === 'boolean') {
        this.#emitDraft({
          ...this.#currentDraft,
          targetFeatureId: val,
          toolFeatureIds: this.#currentDraft.toolFeatureIds.filter((id) => id !== val),
        });
      }
    });
    const toolList = createFieldGroup('pm-topo-list', 'pm-boolean-tool-list');
    const keepTools = createPmCheckboxRow('Keep tool bodies', draft.keepTools, 'pm-boolean-keep-tools', (checked) =>
      this.#patchDraft('boolean', { keepTools: checked }),
    );

    this.#fieldsContainer.append(
      this.#makeNameGroup('boolean', draft.name),
      createPmGroup('OPERATION & BASE', operationRow.row, baseRow.row, keepTools.row),
      createPmGroup('TOOL BODIES', toolList),
    );
    this.#booleanControls = {
      operationSelect: operationRow.select,
      baseSelect: baseRow.select,
      toolList,
      keepToolsCheckbox: keepTools.input,
    };
  }

  #syncBooleanControls(draft: BooleanDraft): void {
    const c = this.#booleanControls;
    if (c === null) return;

    this.#populateSelectOptions(c.operationSelect, getUiSelectOptions('pm-opts-12'), draft.operation);
    const solids = this.#listTargetSolidCandidates([draft.targetFeatureId, ...draft.toolFeatureIds]);
    this.#populateSelectOptions(c.baseSelect, buildNamedEntityOptions(solids, 'No solid bodies available'), draft.targetFeatureId);
    c.keepToolsCheckbox.checked = draft.keepTools;

    const toolCandidates = solids.filter((s) => s.id !== draft.targetFeatureId);
    c.toolList.replaceChildren();
    if (toolCandidates.length === 0) {
      c.toolList.append(createHintText('Create another solid body to select as a boolean tool.', 'pm-topo-empty'));
      return;
    }

    for (const solid of toolCandidates) {
      const checked = draft.toolFeatureIds.includes(solid.id);
      const toggle = createEl(
        'button',
        {
          className: 'pm-bool-tool-chip',
          testId: `pm-boolean-tool-${solid.id}`,
          dataset: { selected: String(checked), featureId: solid.id },
          attrs: { type: 'button', role: 'checkbox', 'aria-checked': String(checked) },
        },
        createBadge(checked ? '✓' : '', 'pm-bool-tool-box'),
        createBadge(solid.name, 'pm-topo-chip-label'),
        createBadge(solid.kind, 'pm-topo-chip-meta'),
      );
      toggle.addEventListener('click', () => {
        if (this.#currentDraft?.kind !== 'boolean') return;
        const already = this.#currentDraft.toolFeatureIds.includes(solid.id);
        this.#emitDraft({
          ...this.#currentDraft,
          toolFeatureIds: already
            ? this.#currentDraft.toolFeatureIds.filter((id) => id !== solid.id)
            : [...this.#currentDraft.toolFeatureIds, solid.id],
        });
      });
      c.toolList.append(toggle);
    }
  }

  #resetControls(): void {
    this.#extrudeControls = null;
    this.#revolveControls = null;
    this.#filletControls = null;
    this.#chamferControls = null;
    this.#shellControls = null;
    this.#booleanControls = null;
    this.#constructController.reset();
    this.#m34cController.reset();
  }

  #buildFields(draft: FeatureDraft): void {
    this.#fieldsContainer.replaceChildren();
    this.#resetControls();

    switch (draft.kind) {
      case 'extrude': this.#buildExtrudeFields(draft); return;
      case 'revolve': this.#buildRevolveFields(draft); return;
      case 'fillet': this.#buildFilletFields(draft); return;
      case 'chamfer': this.#buildChamferFields(draft); return;
      case 'shell': this.#buildShellFields(draft); return;
      case 'boolean': this.#buildBooleanFields(draft); return;
      case 'datumPlane':
      case 'datumAxis':
      case 'mirror':
      case 'linearPattern':
      case 'circularPattern':
      case 'loft':
      case 'sweep':
      case 'sketch3d':
        this.#constructController.build(draft);
        return;
      case 'hole':
      case 'draft':
      case 'rib':
      case 'splitBody':
      case 'scaleBody':
      case 'moveCopyBody':
      case 'mold_compensation':
      case 'directEdit':
        this.#m34cController.build(draft);
        return;
      case 'box':
      case 'cylinder':
      case 'sphere':
        this.#buildPrimitiveFields(draft);
        return;
    }
  }

  render(
    panel: LeftPanelMode,
    busy: boolean,
    evaluation: DocumentEvaluation | null = null,
    displayUnit: DisplayUnit = 'mm',
  ): void {
    this.#currentEvaluation = evaluation;
    this.#currentDisplayUnit = displayUnit;

    if (panel.kind !== 'property-manager') {
      this.#activeSessionKey = null;
      this.#currentDraft = null;
      this.#currentEditingFeatureId = null;
      this.#resetControls();
      return;
    }

    this.#currentEditingFeatureId = panel.featureId;
    this.element.dataset['mode'] = panel.mode;
    this.element.dataset['kind'] = panel.draft.kind;
    this.#titleEl.textContent = `${panel.mode === 'create' ? 'Create' : 'Edit'} ${KIND_LABELS[panel.draft.kind]}`;

    this.#okBtn.disabled = busy;
    this.#cancelBtn.disabled = busy;

    if (panel.error !== null) {
      this.#errorEl.hidden = false;
      this.#errorEl.textContent = panel.error;
      if (panel.errorCode != null) {
        this.#errorEl.dataset['errorCode'] = panel.errorCode;
      } else {
        delete this.#errorEl.dataset['errorCode'];
      }
    } else {
      this.#errorEl.hidden = true;
      this.#errorEl.textContent = '';
      delete this.#errorEl.dataset['errorCode'];
    }

    // Only rebuild form inputs when opening a new create/edit session so active inputs keep focus.
    if (this.#activeSessionKey !== panel.sessionKey) {
      this.#activeSessionKey = panel.sessionKey;
      this.#currentDraft = panel.draft;
      this.#buildFields(panel.draft);
    } else {
      this.#currentDraft = panel.draft;
    }

    switch (panel.draft.kind) {
      case 'extrude': this.#syncExtrudeControls(panel.draft); break;
      case 'revolve': this.#syncRevolveControls(panel.draft); break;
      case 'fillet': this.#syncFilletControls(panel.draft); break;
      case 'chamfer': this.#syncChamferControls(panel.draft); break;
      case 'shell': this.#syncShellControls(panel.draft); break;
      case 'boolean': this.#syncBooleanControls(panel.draft); break;
      case 'datumPlane':
      case 'datumAxis':
      case 'mirror':
      case 'linearPattern':
      case 'circularPattern':
      case 'loft':
      case 'sweep':
      case 'sketch3d':
        this.#constructController.sync(panel.draft);
        break;
      case 'hole':
      case 'draft':
      case 'rib':
      case 'splitBody':
      case 'scaleBody':
      case 'moveCopyBody':
      case 'mold_compensation':
      case 'directEdit':
        this.#m34cController.sync(panel.draft);
        break;
      default:
        break;
    }
  }
}
