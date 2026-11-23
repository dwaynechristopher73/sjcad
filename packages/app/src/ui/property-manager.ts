import type {
  BooleanOperationKind,
  DisplayUnit,
  DocumentEvaluation,
  FeatureId,
  SketchProfileId,
} from '@sjcad/kernel';
import { createEl, createIcon } from './dom.js';
import {
  defaultTargetIdsForSketch,
  displayUnitLabel,
  listSketchAxisChoices,
  listSketchFeatures,
  listUpstreamSolidFeatures,
  type ExtrudeDraft,
  type FeatureDraft,
  type LeftPanelMode,
  type PrimitiveDraft,
  type RevolveAxisChoice,
  type RevolveDraft,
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

function kindLabel(kind: FeatureDraft['kind']): string {
  switch (kind) {
    case 'box':
      return 'Box';
    case 'cylinder':
      return 'Cylinder';
    case 'sphere':
      return 'Sphere';
    case 'extrude':
      return 'Extrude';
    case 'revolve':
      return 'Revolve';
  }
}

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

  constructor(callbacks: PropertyManagerCallbacks) {
    this.#callbacks = callbacks;

    this.#titleEl = createEl('span', { className: 'sidebar-title', text: 'PropertyManager' });

    this.#okBtn = createEl(
      'button',
      {
        className: 'pm-btn pm-btn-ok',
        title: 'Confirm feature (Enter)',
        testId: 'pm-ok-btn',
        attrs: { type: 'submit' },
      },
      createIcon('check', 15),
      createEl('span', { text: 'OK' }),
    );

    this.#cancelBtn = createEl(
      'button',
      {
        className: 'pm-btn pm-btn-cancel',
        title: 'Cancel (Escape)',
        testId: 'pm-cancel-btn',
        attrs: { type: 'button' },
      },
      createIcon('close', 15),
      createEl('span', { text: 'Cancel' }),
    );
    this.#cancelBtn.addEventListener('click', () => this.#callbacks.onCancel());

    const header = createEl(
      'div',
      { className: 'sidebar-header pm-header' },
      this.#titleEl,
    );

    const actionBar = createEl(
      'div',
      { className: 'pm-action-bar' },
      this.#okBtn,
      this.#cancelBtn,
    );

    this.#fieldsContainer = createEl('div', { className: 'pm-fields' });
    this.#errorEl = createEl('div', {
      className: 'pm-error',
      testId: 'pm-error',
      attrs: { role: 'alert' },
    });
    this.#errorEl.hidden = true;

    const hint = createEl('div', {
      className: 'pm-hint',
      text: 'Enter to confirm · Esc to cancel',
    });

    this.#formEl = createEl(
      'form',
      { className: 'pm-form' },
      actionBar,
      this.#errorEl,
      this.#fieldsContainer,
      hint,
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

    this.element = createEl(
      'div',
      { className: 'property-manager', testId: 'property-manager' },
      header,
      this.#formEl,
    );
  }

  #emitDraft(nextDraft: FeatureDraft): void {
    this.#currentDraft = nextDraft;
    this.#callbacks.onDraftChange(nextDraft);
  }

  #updatePrimitiveField(key: PrimitiveFieldKey, value: string): void {
    if (
      this.#currentDraft === null ||
      this.#currentDraft.kind === 'extrude' ||
      this.#currentDraft.kind === 'revolve'
    ) {
      return;
    }
    const nextDraft = { ...this.#currentDraft, [key]: value } as PrimitiveDraft;
    this.#emitDraft(nextDraft);
  }

  #buildInputRow(
    label: string,
    value: string,
    testId: string,
    onInput: (value: string) => void,
    unit?: string,
    isText = false,
  ): {
    readonly row: HTMLLabelElement;
    readonly input: HTMLInputElement;
    readonly unitEl: HTMLSpanElement | null;
  } {
    const input = createEl('input', {
      className: 'pm-input',
      testId,
      attrs: isText
        ? { type: 'text', autocomplete: 'off' }
        : { type: 'number', step: 'any', inputmode: 'decimal' },
    });
    input.value = value;
    input.addEventListener('input', () => {
      onInput(input.value);
    });

    const control = createEl('div', { className: 'pm-input-wrap' }, input);
    let unitEl: HTMLSpanElement | null = null;
    if (unit !== undefined) {
      unitEl = createEl('span', { className: 'pm-unit', text: unit });
      control.append(unitEl);
    }

    const row = createEl(
      'label',
      { className: 'pm-field' },
      createEl('span', { className: 'pm-field-label', text: label }),
      control,
    );
    return { row, input, unitEl };
  }

  #buildSelectRow(
    label: string,
    testId: string,
    onChange: (value: string) => void,
  ): { readonly row: HTMLLabelElement; readonly select: HTMLSelectElement } {
    const select = createEl('select', {
      className: 'pm-select',
      testId,
      attrs: { 'aria-label': label },
    });
    select.addEventListener('change', () => onChange(select.value));
    const row = createEl(
      'label',
      { className: 'pm-field' },
      createEl('span', { className: 'pm-field-label', text: label }),
      select,
    );
    return { row, select };
  }

  #toggleProfileSelection(profileId: SketchProfileId): void {
    const draft = this.#currentDraft;
    if (draft === null || (draft.kind !== 'extrude' && draft.kind !== 'revolve')) {
      return;
    }
    const sketches = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
    const sketch = sketches.find((s) => s.id === draft.sketchFeatureId);
    const allIds = sketch?.profiles.map((p) => p.id) ?? [];

    let nextIds: SketchProfileId[];
    if (draft.profileIds.length === 0) {
      // Switching from implicit "all" to explicit single profile selection
      nextIds = [profileId];
    } else if (draft.profileIds.includes(profileId)) {
      nextIds = draft.profileIds.filter((id) => id !== profileId);
    } else {
      nextIds = [...draft.profileIds, profileId];
      if (allIds.length > 0 && nextIds.length === allIds.length) {
        nextIds = [];
      }
    }
    this.#emitDraft({ ...draft, profileIds: nextIds });
  }

  #renderProfileChips(
    container: HTMLDivElement,
    sketchFeatureId: FeatureId,
    selectedProfileIds: readonly SketchProfileId[],
  ): void {
    container.replaceChildren();
    const sketches = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
    const sketch = sketches.find((s) => s.id === sketchFeatureId);
    if (sketch === undefined) {
      container.append(
        createEl('div', {
          className: 'pm-profile-empty',
          text: 'No sketch selected. Create a closed sketch first.',
        }),
      );
      return;
    }
    if (sketch.profiles.length === 0) {
      container.append(
        createEl('div', {
          className: 'pm-profile-empty',
          text: `${sketch.name} has no closed profiles.`,
        }),
      );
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
        createEl('span', {
          className: 'pm-profile-meta',
          text: `${region.area.toFixed(1)} mm²${holeText}`,
        }),
      );
      chip.addEventListener('click', () => this.#toggleProfileSelection(region.id));
      container.append(chip);
    }
  }

  #populateSelectOptions(
    select: HTMLSelectElement,
    options: readonly { readonly value: string; readonly label: string }[],
    currentValue: string,
  ): void {
    const prevKey = Array.from(select.options)
      .map((o) => `${o.value}:${o.textContent ?? ''}`)
      .join('|');
    const nextKey = options.map((o) => `${o.value}:${o.label}`).join('|');
    if (prevKey !== nextKey) {
      select.replaceChildren();
      for (const opt of options) {
        select.append(createEl('option', { text: opt.label, attrs: { value: opt.value } }));
      }
    }
    if (select.value !== currentValue) {
      select.value = currentValue;
    }
  }

  #buildPrimitiveFields(draft: PrimitiveDraft): void {
    const identityGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'FEATURE' }),
      this.#buildInputRow(
        'Name',
        draft.name,
        'pm-input-name',
        (v) => this.#updatePrimitiveField('name', v),
        undefined,
        true,
      ).row,
    );

    const dimsGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'DIMENSIONS' }),
    );

    switch (draft.kind) {
      case 'box':
        dimsGroup.append(
          this.#buildInputRow(
            'Width (X)',
            draft.width,
            'pm-input-width',
            (v) => this.#updatePrimitiveField('width', v),
            'mm',
          ).row,
          this.#buildInputRow(
            'Depth (Y)',
            draft.depth,
            'pm-input-depth',
            (v) => this.#updatePrimitiveField('depth', v),
            'mm',
          ).row,
          this.#buildInputRow(
            'Height (Z)',
            draft.height,
            'pm-input-height',
            (v) => this.#updatePrimitiveField('height', v),
            'mm',
          ).row,
        );
        break;
      case 'cylinder':
        dimsGroup.append(
          this.#buildInputRow(
            'Radius',
            draft.radius,
            'pm-input-radius',
            (v) => this.#updatePrimitiveField('radius', v),
            'mm',
          ).row,
          this.#buildInputRow(
            'Height (Z)',
            draft.height,
            'pm-input-height',
            (v) => this.#updatePrimitiveField('height', v),
            'mm',
          ).row,
        );
        break;
      case 'sphere':
        dimsGroup.append(
          this.#buildInputRow(
            'Radius',
            draft.radius,
            'pm-input-radius',
            (v) => this.#updatePrimitiveField('radius', v),
            'mm',
          ).row,
        );
        break;
    }

    const originGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'ORIGIN / POSITION' }),
      this.#buildInputRow(
        'Origin X',
        draft.originX,
        'pm-input-origin-x',
        (v) => this.#updatePrimitiveField('originX', v),
        'mm',
      ).row,
      this.#buildInputRow(
        'Origin Y',
        draft.originY,
        'pm-input-origin-y',
        (v) => this.#updatePrimitiveField('originY', v),
        'mm',
      ).row,
      this.#buildInputRow(
        'Origin Z',
        draft.originZ,
        'pm-input-origin-z',
        (v) => this.#updatePrimitiveField('originZ', v),
        'mm',
      ).row,
    );

    this.#fieldsContainer.append(identityGroup, dimsGroup, originGroup);
  }

  #buildExtrudeFields(draft: ExtrudeDraft): void {
    const nameRow = this.#buildInputRow(
      'Name',
      draft.name,
      'pm-input-name',
      (v) => {
        if (this.#currentDraft?.kind === 'extrude') {
          this.#emitDraft({ ...this.#currentDraft, name: v });
        }
      },
      undefined,
      true,
    );

    const sketchRow = this.#buildSelectRow('Sketch', 'pm-extrude-sketch-select', (sketchId) => {
      if (this.#currentDraft?.kind !== 'extrude') return;
      const sketches = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
      const chosen = sketches.find((s) => s.id === sketchId);
      const targets = defaultTargetIdsForSketch(
        chosen,
        this.#currentEvaluation,
        this.#currentEditingFeatureId,
      );
      this.#emitDraft({
        ...this.#currentDraft,
        sketchFeatureId: sketchId,
        profileIds: [],
        targetFeatureIds: targets,
      });
    });

    const profileList = createEl('div', {
      className: 'pm-profile-list',
      testId: 'pm-extrude-profile-list',
    });

    const profileGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'PROFILE' }),
      sketchRow.row,
      profileList,
      createEl('div', {
        className: 'pm-subhint',
        text: 'Click profiles above or directly in the 3D viewport',
      }),
    );

    const operationRow = this.#buildSelectRow('Operation', 'pm-extrude-operation', (val) => {
      const current = this.#currentDraft;
      if (current?.kind !== 'extrude') return;
      const op = val as BooleanOperationKind;
      const sketches = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
      const sketch = sketches.find((s) => s.id === current.sketchFeatureId);
      // When switching to Cut on a planar face with Blind extent, default inward ('reverse').
      let nextDir = current.direction;
      if (
        op === 'cut' &&
        current.extentKind === 'blind' &&
        sketch?.params.plane.kind === 'planarFace' &&
        current.direction === 'normal'
      ) {
        nextDir = 'reverse';
      }
      this.#emitDraft({ ...current, operation: op, direction: nextDir });
    });

    const extentRow = this.#buildSelectRow('Extent', 'pm-extrude-extent', (val) => {
      if (this.#currentDraft?.kind !== 'extrude') return;
      const extentKind = val as 'blind' | 'symmetric' | 'through';
      let nextDir = this.#currentDraft.direction;
      if (extentKind === 'through') {
        nextDir = 'both';
      } else if (extentKind === 'blind' && nextDir === 'both') {
        nextDir = 'normal';
      }
      this.#emitDraft({ ...this.#currentDraft, extentKind, direction: nextDir });
    });

    const directionRow = this.#buildSelectRow('Direction', 'pm-extrude-direction', (val) => {
      if (this.#currentDraft?.kind !== 'extrude') return;
      this.#emitDraft({
        ...this.#currentDraft,
        direction: val as 'normal' | 'reverse' | 'both',
      });
    });

    const depthRow = this.#buildInputRow(
      'Depth',
      draft.distance,
      'pm-extrude-depth',
      (v) => {
        if (this.#currentDraft?.kind === 'extrude') {
          this.#emitDraft({ ...this.#currentDraft, distance: v });
        }
      },
      displayUnitLabel(this.#currentDisplayUnit),
    );

    const targetRow = this.#buildSelectRow('Target Body', 'pm-extrude-target-select', (val) => {
      if (this.#currentDraft?.kind !== 'extrude') return;
      this.#emitDraft({
        ...this.#currentDraft,
        targetFeatureIds: val.length > 0 ? [val] : [],
      });
    });

    const identityGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'FEATURE' }),
      nameRow.row,
    );

    const extrudeGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'EXTENT & OPERATION' }),
      operationRow.row,
      extentRow.row,
      directionRow.row,
      depthRow.row,
      targetRow.row,
    );

    this.#fieldsContainer.append(identityGroup, profileGroup, extrudeGroup);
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
    };
  }

  #syncExtrudeControls(draft: ExtrudeDraft): void {
    const c = this.#extrudeControls;
    if (c === null) return;

    const sketches = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
    const sketchOpts =
      sketches.length > 0
        ? sketches.map((s) => ({
            value: s.id,
            label: `${s.name} (${String(s.profiles.length)} ${s.profiles.length === 1 ? 'profile' : 'profiles'})`,
          }))
        : [{ value: '', label: 'No sketches available' }];
    this.#populateSelectOptions(c.sketchSelect, sketchOpts, draft.sketchFeatureId);
    this.#renderProfileChips(c.profileList, draft.sketchFeatureId, draft.profileIds);

    this.#populateSelectOptions(
      c.operationSelect,
      [
        { value: 'new', label: 'New Body' },
        { value: 'join', label: 'Join' },
        { value: 'cut', label: 'Cut' },
        { value: 'intersect', label: 'Intersect' },
      ],
      draft.operation,
    );

    this.#populateSelectOptions(
      c.extentSelect,
      [
        { value: 'blind', label: 'Blind (Distance)' },
        { value: 'symmetric', label: 'Symmetric' },
        { value: 'through', label: 'Through All' },
      ],
      draft.extentKind,
    );

    const dirOpts =
      draft.extentKind === 'through'
        ? [
            { value: 'both', label: 'Both Sides' },
            { value: 'normal', label: 'Normal (+N)' },
            { value: 'reverse', label: 'Reverse (-N)' },
          ]
        : [
            { value: 'normal', label: 'Normal (+N)' },
            { value: 'reverse', label: 'Reverse (-N)' },
          ];
    c.directionField.hidden = draft.extentKind === 'symmetric';
    this.#populateSelectOptions(c.directionSelect, dirOpts, draft.direction);

    c.depthField.hidden = draft.extentKind === 'through';
    c.depthUnit.textContent = displayUnitLabel(this.#currentDisplayUnit);
    if (document.activeElement !== c.depthInput && c.depthInput.value !== draft.distance) {
      c.depthInput.value = draft.distance;
    }

    const needsTargets = draft.operation !== 'new' || draft.extentKind === 'through';
    c.targetField.hidden = !needsTargets;
    const solids = listUpstreamSolidFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
    const solidOpts =
      solids.length > 0
        ? solids.map((s) => ({ value: s.id, label: s.name }))
        : [{ value: '', label: 'No upstream solids' }];
    this.#populateSelectOptions(c.targetSelect, solidOpts, draft.targetFeatureIds[0] ?? '');
  }

  #buildRevolveFields(draft: RevolveDraft): void {
    const nameRow = this.#buildInputRow(
      'Name',
      draft.name,
      'pm-input-name',
      (v) => {
        if (this.#currentDraft?.kind === 'revolve') {
          this.#emitDraft({ ...this.#currentDraft, name: v });
        }
      },
      undefined,
      true,
    );

    const sketchRow = this.#buildSelectRow('Sketch', 'pm-revolve-sketch-select', (sketchId) => {
      if (this.#currentDraft?.kind !== 'revolve') return;
      const sketches = listSketchFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
      const chosen = sketches.find((s) => s.id === sketchId);
      const axisChoices = listSketchAxisChoices(chosen);
      const targets = defaultTargetIdsForSketch(
        chosen,
        this.#currentEvaluation,
        this.#currentEditingFeatureId,
      );
      this.#emitDraft({
        ...this.#currentDraft,
        sketchFeatureId: sketchId,
        profileIds: [],
        axisChoice: axisChoices[0]?.value ?? 'axis:sketch-y',
        targetFeatureIds: targets,
      });
    });

    const profileList = createEl('div', {
      className: 'pm-profile-list',
      testId: 'pm-revolve-profile-list',
    });

    const profileGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'PROFILE' }),
      sketchRow.row,
      profileList,
      createEl('div', {
        className: 'pm-subhint',
        text: 'Click profiles above or directly in the 3D viewport',
      }),
    );

    const axisRow = this.#buildSelectRow('Axis', 'pm-revolve-axis-select', (val) => {
      if (this.#currentDraft?.kind !== 'revolve') return;
      this.#emitDraft({ ...this.#currentDraft, axisChoice: val as RevolveAxisChoice });
    });

    const angleRow = this.#buildInputRow(
      'Angle',
      draft.angleDeg,
      'pm-revolve-angle',
      (v) => {
        if (this.#currentDraft?.kind === 'revolve') {
          this.#emitDraft({ ...this.#currentDraft, angleDeg: v });
        }
      },
      'deg',
    );

    const directionRow = this.#buildSelectRow('Direction', 'pm-revolve-direction', (val) => {
      if (this.#currentDraft?.kind !== 'revolve') return;
      this.#emitDraft({
        ...this.#currentDraft,
        direction: val as 'positive' | 'negative' | 'symmetric',
      });
    });

    const operationRow = this.#buildSelectRow('Operation', 'pm-revolve-operation', (val) => {
      if (this.#currentDraft?.kind !== 'revolve') return;
      this.#emitDraft({ ...this.#currentDraft, operation: val as BooleanOperationKind });
    });

    const targetRow = this.#buildSelectRow('Target Body', 'pm-revolve-target-select', (val) => {
      if (this.#currentDraft?.kind !== 'revolve') return;
      this.#emitDraft({
        ...this.#currentDraft,
        targetFeatureIds: val.length > 0 ? [val] : [],
      });
    });

    const identityGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'FEATURE' }),
      nameRow.row,
    );

    const revolveGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'AXIS & SWEEP' }),
      axisRow.row,
      angleRow.row,
      directionRow.row,
      operationRow.row,
      targetRow.row,
    );

    this.#fieldsContainer.append(identityGroup, profileGroup, revolveGroup);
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
    const sketchOpts =
      sketches.length > 0
        ? sketches.map((s) => ({
            value: s.id,
            label: `${s.name} (${String(s.profiles.length)} ${s.profiles.length === 1 ? 'profile' : 'profiles'})`,
          }))
        : [{ value: '', label: 'No sketches available' }];
    this.#populateSelectOptions(c.sketchSelect, sketchOpts, draft.sketchFeatureId);
    this.#renderProfileChips(c.profileList, draft.sketchFeatureId, draft.profileIds);

    const chosenSketch = sketches.find((s) => s.id === draft.sketchFeatureId);
    const axisOpts = listSketchAxisChoices(chosenSketch);
    this.#populateSelectOptions(c.axisSelect, axisOpts, draft.axisChoice);

    if (document.activeElement !== c.angleInput && c.angleInput.value !== draft.angleDeg) {
      c.angleInput.value = draft.angleDeg;
    }

    this.#populateSelectOptions(
      c.directionSelect,
      [
        { value: 'positive', label: 'Positive (+CCW)' },
        { value: 'negative', label: 'Negative (-CW)' },
        { value: 'symmetric', label: 'Symmetric' },
      ],
      draft.direction,
    );

    this.#populateSelectOptions(
      c.operationSelect,
      [
        { value: 'new', label: 'New Body' },
        { value: 'join', label: 'Join' },
        { value: 'cut', label: 'Cut' },
        { value: 'intersect', label: 'Intersect' },
      ],
      draft.operation,
    );

    c.targetField.hidden = draft.operation === 'new';
    const solids = listUpstreamSolidFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
    const solidOpts =
      solids.length > 0
        ? solids.map((s) => ({ value: s.id, label: s.name }))
        : [{ value: '', label: 'No upstream solids' }];
    this.#populateSelectOptions(c.targetSelect, solidOpts, draft.targetFeatureIds[0] ?? '');
  }

  #buildFields(draft: FeatureDraft): void {
    this.#fieldsContainer.replaceChildren();
    this.#extrudeControls = null;
    this.#revolveControls = null;

    if (draft.kind === 'extrude') {
      this.#buildExtrudeFields(draft);
      return;
    }
    if (draft.kind === 'revolve') {
      this.#buildRevolveFields(draft);
      return;
    }
    this.#buildPrimitiveFields(draft);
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
      this.#extrudeControls = null;
      this.#revolveControls = null;
      return;
    }

    this.#currentEditingFeatureId = panel.featureId;
    this.element.dataset['mode'] = panel.mode;
    this.element.dataset['kind'] = panel.draft.kind;
    this.#titleEl.textContent =
      panel.mode === 'create'
        ? `Create ${kindLabel(panel.draft.kind)}`
        : `Edit ${kindLabel(panel.draft.kind)}`;

    this.#okBtn.disabled = busy;
    this.#cancelBtn.disabled = busy;

    if (panel.error !== null) {
      this.#errorEl.hidden = false;
      this.#errorEl.textContent = panel.error;
    } else {
      this.#errorEl.hidden = true;
      this.#errorEl.textContent = '';
    }

    // Only rebuild form inputs when opening a new create/edit session so active inputs keep focus.
    if (this.#activeSessionKey !== panel.sessionKey) {
      this.#activeSessionKey = panel.sessionKey;
      this.#currentDraft = panel.draft;
      this.#buildFields(panel.draft);
    } else {
      this.#currentDraft = panel.draft;
    }

    if (panel.draft.kind === 'extrude') {
      this.#syncExtrudeControls(panel.draft);
    } else if (panel.draft.kind === 'revolve') {
      this.#syncRevolveControls(panel.draft);
    }
  }
}
