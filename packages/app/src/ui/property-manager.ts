import type {
  BooleanOperationKind,
  DisplayUnit,
  DocumentEvaluation,
  EvaluatedFeature,
  FeatureId,
  ShellDirection,
  ShellJoinType,
  SketchProfileId,
  StandaloneBooleanOp,
  ThinWallSide,
  TopoEdgeSelector,
  TopoFaceSelector,
} from '@sjcad/kernel';
import { formatLength } from '@sjcad/kernel/precision';
import { createEl, createIcon } from './dom.js';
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
  type RevolveAxisChoice,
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
    case 'fillet':
      return 'Fillet';
    case 'chamfer':
      return 'Chamfer';
    case 'shell':
      return 'Shell';
    case 'boolean':
      return 'Boolean';
    case 'datumPlane':
      return 'Datum Plane';
    case 'datumAxis':
      return 'Datum Axis';
    case 'mirror':
      return 'Mirror';
    case 'linearPattern':
      return 'Linear Pattern';
    case 'circularPattern':
      return 'Circular Pattern';
    case 'loft':
      return 'Loft';
    case 'sweep':
      return 'Sweep';
    case 'hole':
      return 'Hole';
    case 'draft':
      return 'Draft';
    case 'rib':
      return 'Rib';
    case 'splitBody':
      return 'Split Body';
    case 'scaleBody':
      return 'Scale Body';
    case 'moveCopyBody':
      return 'Move / Copy Body';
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
    this.#constructController = new ConstructPropertyManagerController({
      container: this.#fieldsContainer,
      getDraft: () => this.#currentDraft,
      emitDraft: (draft) => this.#emitDraft(draft),
      getEvaluation: () => this.#currentEvaluation,
      getEditingFeatureId: () => this.#currentEditingFeatureId,
      getDisplayUnit: () => this.#currentDisplayUnit,
    });
    this.#m34cController = new M34cPropertyManagerController({
      container: this.#fieldsContainer,
      getDraft: () => this.#currentDraft,
      emitDraft: (draft) => this.#emitDraft(draft),
      getEvaluation: () => this.#currentEvaluation,
      getEditingFeatureId: () => this.#currentEditingFeatureId,
      getDisplayUnit: () => this.#currentDisplayUnit,
    });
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
      (this.#currentDraft.kind !== 'box' &&
        this.#currentDraft.kind !== 'cylinder' &&
        this.#currentDraft.kind !== 'sphere')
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
    readonly labelEl: HTMLSpanElement;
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

    const labelEl = createEl('span', { className: 'pm-field-label', text: label });
    const row = createEl('label', { className: 'pm-field' }, labelEl, control);
    return { row, labelEl, input, unitEl };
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
      const extentKind = val as ExtrudeDraft['extentKind'];
      let nextDir = this.#currentDraft.direction;
      if (extentKind === 'through') {
        nextDir = 'both';
      } else if (nextDir === 'both') {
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

    // Widened M3.4c Face Extent controls (hidden unless upToFace / offsetFromFace)
    const faceTargetRow = this.#buildSelectRow('Face Body', 'pm-extrude-face-body', (val) => {
      if (this.#currentDraft?.kind !== 'extrude') return;
      this.#emitDraft({
        ...this.#currentDraft,
        extentFaceSourceFeatureId: val,
        extentFace: null,
      });
    });
    const faceChipEl = createEl('div', {
      className: 'pm-topo-list',
      testId: 'pm-extrude-face-chip',
    });
    const offsetRow = this.#buildInputRow(
      'Face Offset',
      draft.offsetMm ?? '0',
      'pm-extrude-face-offset',
      (v) => {
        if (this.#currentDraft?.kind === 'extrude') {
          this.#emitDraft({ ...this.#currentDraft, offsetMm: v });
        }
      },
      displayUnitLabel(this.#currentDisplayUnit),
    );
    const faceExtentBox = createEl(
      'div',
      { className: 'pm-subblock', testId: 'pm-extrude-face-extent-box' },
      faceTargetRow.row,
      faceChipEl,
      offsetRow.row,
    );
    faceExtentBox.hidden = true;

    // Collapsible M3.4c Taper & Thin-Wall section (collapsed by default -> 0 drift on 02-08 goldens)
    const taperRow = this.#buildInputRow(
      'Taper Angle',
      draft.taperAngleDeg ?? '0',
      'pm-extrude-taper-deg',
      (v) => {
        if (this.#currentDraft?.kind === 'extrude') {
          this.#emitDraft({ ...this.#currentDraft, taperAngleDeg: v });
        }
      },
      '°',
    );
    const thinCheckbox = createEl('input', {
      className: 'pm-checkbox',
      testId: 'pm-extrude-thin-enabled',
      attrs: { type: 'checkbox' },
    });
    thinCheckbox.checked = draft.thinEnabled === true;
    thinCheckbox.addEventListener('change', () => {
      if (this.#currentDraft?.kind === 'extrude') {
        this.#emitDraft({ ...this.#currentDraft, thinEnabled: thinCheckbox.checked });
      }
    });
    const thinToggleRow = createEl(
      'label',
      { className: 'pm-checkbox-field' },
      thinCheckbox,
      createEl('span', { className: 'pm-checkbox-label', text: 'Thin Feature (Hollow Wall)' }),
    );
    const thinThickRow = this.#buildInputRow(
      'Wall Thick.',
      draft.thinWallThickness ?? '2',
      'pm-extrude-thin-thickness',
      (v) => {
        if (this.#currentDraft?.kind === 'extrude') {
          this.#emitDraft({ ...this.#currentDraft, thinWallThickness: v });
        }
      },
      displayUnitLabel(this.#currentDisplayUnit),
    );
    const thinSideRow = this.#buildSelectRow('Wall Side', 'pm-extrude-thin-side', (v) => {
      if (this.#currentDraft?.kind === 'extrude') {
        this.#emitDraft({ ...this.#currentDraft, thinSide: v as ThinWallSide });
      }
    });
    const thinJoinRow = this.#buildSelectRow('Corner Join', 'pm-extrude-thin-join', (v) => {
      if (this.#currentDraft?.kind === 'extrude') {
        this.#emitDraft({ ...this.#currentDraft, thinJoinType: v as 'arc' | 'intersection' });
      }
    });
    const thinSubBox = createEl(
      'div',
      { className: 'pm-subblock' },
      thinThickRow.row,
      thinSideRow.row,
      thinJoinRow.row,
    );
    const advancedDetails = createEl(
      'details',
      { className: 'pm-details', testId: 'pm-extrude-advanced' },
      createEl('summary', { className: 'pm-details-summary', text: 'Advanced Extents / Thin / Taper' }),
      taperRow.row,
      thinToggleRow,
      thinSubBox,
    );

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
      faceExtentBox,
      targetRow.row,
      advancedDetails,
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
      faceExtentBox,
      faceTargetSelect: faceTargetRow.select,
      faceChipEl,
      offsetField: offsetRow.row,
      offsetInput: offsetRow.input,
      offsetUnit: offsetRow.unitEl!,
      taperInput: taperRow.input,
      thinCheckbox,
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
        { value: 'upToNext', label: 'Up To Next' },
        { value: 'upToFace', label: 'Up To Face' },
        { value: 'offsetFromFace', label: 'Offset From Face' },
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

    const isFaceExtent = draft.extentKind === 'upToFace' || draft.extentKind === 'offsetFromFace';
    c.depthField.hidden = draft.extentKind !== 'blind' && draft.extentKind !== 'symmetric';
    const unitLbl = displayUnitLabel(this.#currentDisplayUnit);
    c.depthUnit.textContent = unitLbl;
    if (document.activeElement !== c.depthInput && c.depthInput.value !== draft.distance) {
      c.depthInput.value = draft.distance;
    }

    const solids = listUpstreamSolidFeatures(this.#currentEvaluation, this.#currentEditingFeatureId);
    const solidOpts =
      solids.length > 0
        ? solids.map((s) => ({ value: s.id, label: s.name }))
        : [{ value: '', label: 'No upstream solids' }];

    c.faceExtentBox.hidden = !isFaceExtent;
    this.#populateSelectOptions(
      c.faceTargetSelect,
      solidOpts,
      draft.extentFaceSourceFeatureId ?? draft.targetFeatureIds[0] ?? '',
    );
    c.faceChipEl.replaceChildren(
      createEl('div', {
        className: draft.extentFace ? 'pm-topo-chip' : 'pm-topo-empty',
        text:
          draft.extentFace !== null && draft.extentFace !== undefined
            ? `Face #${String(draft.extentFace.faceIndex)}`
            : 'Click a target face on the solid in the 3D viewport.',
      }),
    );
    c.offsetField.hidden = draft.extentKind !== 'offsetFromFace';
    c.offsetUnit.textContent = unitLbl;
    if (document.activeElement !== c.offsetInput && c.offsetInput.value !== (draft.offsetMm ?? '0')) {
      c.offsetInput.value = draft.offsetMm ?? '0';
    }

    const needsTargets =
      draft.operation !== 'new' ||
      draft.extentKind === 'through' ||
      draft.extentKind === 'upToNext';
    c.targetField.hidden = !needsTargets;
    this.#populateSelectOptions(c.targetSelect, solidOpts, draft.targetFeatureIds[0] ?? '');

    if (document.activeElement !== c.taperInput && c.taperInput.value !== (draft.taperAngleDeg ?? '0')) {
      c.taperInput.value = draft.taperAngleDeg ?? '0';
    }
    c.thinCheckbox.checked = draft.thinEnabled === true;
    c.thinSubBox.hidden = draft.thinEnabled !== true;
    c.thinThicknessUnit.textContent = unitLbl;
    if (
      document.activeElement !== c.thinThicknessInput &&
      c.thinThicknessInput.value !== (draft.thinWallThickness ?? '2')
    ) {
      c.thinThicknessInput.value = draft.thinWallThickness ?? '2';
    }
    this.#populateSelectOptions(
      c.thinSideSelect,
      [
        { value: 'inward', label: 'Inward' },
        { value: 'outward', label: 'Outward' },
        { value: 'midplane', label: 'Midplane' },
      ],
      draft.thinSide ?? 'inward',
    );
    this.#populateSelectOptions(
      c.thinJoinSelect,
      [
        { value: 'arc', label: 'Arc (Rounded)' },
        { value: 'intersection', label: 'Intersection (Sharp)' },
      ],
      draft.thinJoinType ?? 'arc',
    );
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
      const axisChoices = listSketchAxisChoices(
        chosen,
        this.#currentEvaluation,
        this.#currentEditingFeatureId,
      );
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
    const axisOpts = listSketchAxisChoices(
      chosenSketch,
      this.#currentEvaluation,
      this.#currentEditingFeatureId,
    );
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

  #renderEdgeChips(
    container: HTMLDivElement,
    edges: readonly TopoEdgeSelector[],
    onRemove: (edgeIndex: number) => void,
  ): void {
    container.replaceChildren();
    if (edges.length === 0) {
      container.append(
        createEl('div', {
          className: 'pm-topo-empty',
          text: 'No edges selected — click edges on the target solid in the 3D viewport.',
        }),
      );
      return;
    }

    for (const edge of edges) {
      const metaText =
        edge.lengthHint !== undefined
          ? formatLength(edge.lengthHint, this.#currentDisplayUnit)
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

  #renderFaceChips(
    container: HTMLDivElement,
    faces: readonly TopoFaceSelector[],
    onRemove: (faceIndex: number) => void,
  ): void {
    container.replaceChildren();
    if (faces.length === 0) {
      container.append(
        createEl('div', {
          className: 'pm-topo-empty',
          text: '0 faces selected (closed hollow shell). Click 3D faces to remove them.',
        }),
      );
      return;
    }

    for (const face of faces) {
      const metaText =
        face.areaHint !== undefined ? `${face.areaHint.toFixed(1)} mm²` : face.topoTag ?? '';

      const removeBtn = createEl(
        'button',
        {
          className: 'pm-topo-chip-remove',
          title: `Remove Face #${String(face.faceIndex)}`,
          testId: `pm-face-chip-remove-${String(face.faceIndex)}`,
          attrs: { type: 'button', 'aria-label': `Remove face ${String(face.faceIndex)}` },
        },
        createIcon('close', 12),
      );
      removeBtn.addEventListener('click', () => onRemove(face.faceIndex));

      const chip = createEl(
        'div',
        {
          className: 'pm-topo-chip pm-face-chip',
          testId: `pm-face-chip-${String(face.faceIndex)}`,
          dataset: { faceIndex: String(face.faceIndex) },
        },
        createEl(
          'span',
          { className: 'pm-topo-chip-main' },
          createEl('span', {
            className: 'pm-topo-chip-label',
            text: `Face #${String(face.faceIndex)}`,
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

  #buildFilletFields(draft: FilletDraft): void {
    const nameRow = this.#buildInputRow(
      'Name',
      draft.name,
      'pm-input-name',
      (v) => {
        if (this.#currentDraft?.kind === 'fillet') {
          this.#emitDraft({ ...this.#currentDraft, name: v });
        }
      },
      undefined,
      true,
    );

    const targetRow = this.#buildSelectRow('Target Solid', 'pm-fillet-target-select', (val) => {
      if (this.#currentDraft?.kind !== 'fillet') return;
      if (val === this.#currentDraft.targetFeatureId) return;
      this.#emitDraft({ ...this.#currentDraft, targetFeatureId: val, edges: [] });
    });

    const edgeCountEl = createEl('span', { className: 'pm-pick-count', text: '0 selected' });
    const clearEdgesBtn = createEl('button', {
      className: 'pm-clear-btn',
      text: 'Clear',
      testId: 'pm-fillet-clear-edges-btn',
      attrs: { type: 'button' },
    });
    clearEdgesBtn.addEventListener('click', () => {
      if (this.#currentDraft?.kind === 'fillet' && this.#currentDraft.edges.length > 0) {
        this.#emitDraft({ ...this.#currentDraft, edges: [] });
      }
    });

    const pickBar = createEl(
      'div',
      { className: 'pm-pick-pill', dataset: { mode: 'edge' } },
      createEl('span', { className: 'pm-pick-dot' }),
      createEl('span', { className: 'pm-pick-text', text: '3D Edge Pick' }),
      edgeCountEl,
      clearEdgesBtn,
    );

    const edgeList = createEl('div', {
      className: 'pm-topo-list',
      testId: 'pm-fillet-edge-list',
    });

    const radiusModeRow = this.#buildSelectRow('Radius Mode', 'pm-fillet-radius-mode', (val) => {
      if (this.#currentDraft?.kind !== 'fillet') return;
      this.#emitDraft({
        ...this.#currentDraft,
        radiusMode: val as 'constant' | 'variable',
      });
    });

    const unitLabel = displayUnitLabel(this.#currentDisplayUnit);
    const radiusRow = this.#buildInputRow(
      'Radius',
      draft.radius,
      'pm-fillet-radius',
      (v) => {
        if (this.#currentDraft?.kind === 'fillet') {
          this.#emitDraft({ ...this.#currentDraft, radius: v });
        }
      },
      unitLabel,
    );
    const radiusStartRow = this.#buildInputRow(
      'Start Radius',
      draft.radiusStart,
      'pm-fillet-radius-start',
      (v) => {
        if (this.#currentDraft?.kind === 'fillet') {
          this.#emitDraft({ ...this.#currentDraft, radiusStart: v });
        }
      },
      unitLabel,
    );
    const radiusEndRow = this.#buildInputRow(
      'End Radius',
      draft.radiusEnd,
      'pm-fillet-radius-end',
      (v) => {
        if (this.#currentDraft?.kind === 'fillet') {
          this.#emitDraft({ ...this.#currentDraft, radiusEnd: v });
        }
      },
      unitLabel,
    );

    const identityGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'FEATURE' }),
      nameRow.row,
    );

    const selectionGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'TARGET & EDGES' }),
      targetRow.row,
      pickBar,
      edgeList,
    );

    const paramsGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'FILLET RADIUS' }),
      radiusModeRow.row,
      radiusRow.row,
      radiusStartRow.row,
      radiusEndRow.row,
    );

    this.#fieldsContainer.append(identityGroup, selectionGroup, paramsGroup);
    this.#filletControls = {
      targetSelect: targetRow.select,
      edgeCountEl,
      clearEdgesBtn,
      edgeList,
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

    const solids = this.#listTargetSolidCandidates([draft.targetFeatureId]);
    const solidOpts =
      solids.length > 0
        ? solids.map((s) => ({ value: s.id, label: s.name }))
        : [{ value: '', label: 'No solid bodies available' }];
    this.#populateSelectOptions(c.targetSelect, solidOpts, draft.targetFeatureId);

    c.edgeCountEl.textContent = `${String(draft.edges.length)} selected`;
    c.clearEdgesBtn.hidden = draft.edges.length === 0;
    this.#renderEdgeChips(c.edgeList, draft.edges, (edgeIndex) => {
      if (this.#currentDraft?.kind !== 'fillet') return;
      this.#emitDraft({
        ...this.#currentDraft,
        edges: this.#currentDraft.edges.filter((e) => e.edgeIndex !== edgeIndex),
      });
    });

    this.#populateSelectOptions(
      c.radiusModeSelect,
      [
        { value: 'constant', label: 'Constant Radius' },
        { value: 'variable', label: 'Variable (Start → End)' },
      ],
      draft.radiusMode,
    );

    const unit = displayUnitLabel(this.#currentDisplayUnit);
    const isVariable = draft.radiusMode === 'variable';
    c.radiusField.hidden = isVariable;
    c.radiusStartField.hidden = !isVariable;
    c.radiusEndField.hidden = !isVariable;
    c.radiusUnit.textContent = unit;
    c.radiusStartUnit.textContent = unit;
    c.radiusEndUnit.textContent = unit;

    if (document.activeElement !== c.radiusInput && c.radiusInput.value !== draft.radius) {
      c.radiusInput.value = draft.radius;
    }
    if (
      document.activeElement !== c.radiusStartInput &&
      c.radiusStartInput.value !== draft.radiusStart
    ) {
      c.radiusStartInput.value = draft.radiusStart;
    }
    if (document.activeElement !== c.radiusEndInput && c.radiusEndInput.value !== draft.radiusEnd) {
      c.radiusEndInput.value = draft.radiusEnd;
    }
  }

  #buildChamferFields(draft: ChamferDraft): void {
    const nameRow = this.#buildInputRow(
      'Name',
      draft.name,
      'pm-input-name',
      (v) => {
        if (this.#currentDraft?.kind === 'chamfer') {
          this.#emitDraft({ ...this.#currentDraft, name: v });
        }
      },
      undefined,
      true,
    );

    const targetRow = this.#buildSelectRow('Target Solid', 'pm-chamfer-target-select', (val) => {
      if (this.#currentDraft?.kind !== 'chamfer') return;
      if (val === this.#currentDraft.targetFeatureId) return;
      this.#emitDraft({
        ...this.#currentDraft,
        targetFeatureId: val,
        edges: [],
        referenceFace: null,
        pickingRefFace: false,
      });
    });

    const edgeCountEl = createEl('span', { className: 'pm-pick-count', text: '0 selected' });
    const clearEdgesBtn = createEl('button', {
      className: 'pm-clear-btn',
      text: 'Clear',
      testId: 'pm-chamfer-clear-edges-btn',
      attrs: { type: 'button' },
    });
    clearEdgesBtn.addEventListener('click', () => {
      if (this.#currentDraft?.kind === 'chamfer' && this.#currentDraft.edges.length > 0) {
        this.#emitDraft({ ...this.#currentDraft, edges: [] });
      }
    });

    const pickBar = createEl(
      'div',
      { className: 'pm-pick-pill', dataset: { mode: 'edge' } },
      createEl('span', { className: 'pm-pick-dot' }),
      createEl('span', { className: 'pm-pick-text', text: '3D Edge Pick' }),
      edgeCountEl,
      clearEdgesBtn,
    );

    const edgeList = createEl('div', {
      className: 'pm-topo-list',
      testId: 'pm-chamfer-edge-list',
    });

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
    const distanceRow = this.#buildInputRow(
      'Distance',
      draft.distance,
      'pm-chamfer-distance',
      (v) => {
        if (this.#currentDraft?.kind === 'chamfer') {
          this.#emitDraft({ ...this.#currentDraft, distance: v });
        }
      },
      unitLabel,
    );
    const distance2Row = this.#buildInputRow(
      'Distance 2',
      draft.distance2,
      'pm-chamfer-distance2',
      (v) => {
        if (this.#currentDraft?.kind === 'chamfer') {
          this.#emitDraft({ ...this.#currentDraft, distance2: v });
        }
      },
      unitLabel,
    );
    const angleRow = this.#buildInputRow(
      'Angle',
      draft.angleDeg,
      'pm-chamfer-angle',
      (v) => {
        if (this.#currentDraft?.kind === 'chamfer') {
          this.#emitDraft({ ...this.#currentDraft, angleDeg: v });
        }
      },
      'deg',
    );

    const pickRefFaceBtn = createEl('button', {
      className: 'pm-ref-face-btn',
      text: 'Pick Ref Face',
      testId: 'pm-chamfer-pick-ref-face-btn',
      attrs: { type: 'button' },
    });
    pickRefFaceBtn.addEventListener('click', () => {
      if (this.#currentDraft?.kind !== 'chamfer') return;
      this.#emitDraft({
        ...this.#currentDraft,
        pickingRefFace: !this.#currentDraft.pickingRefFace,
      });
    });

    const refFaceChip = createEl('div', {
      className: 'pm-ref-face-chip',
      testId: 'pm-chamfer-ref-face',
    });

    const refFaceSection = createEl(
      'div',
      { className: 'pm-ref-face-section' },
      createEl(
        'div',
        { className: 'pm-ref-face-row' },
        createEl('span', { className: 'pm-field-label', text: 'Ref Face' }),
        pickRefFaceBtn,
      ),
      refFaceChip,
    );

    const identityGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'FEATURE' }),
      nameRow.row,
    );

    const selectionGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'TARGET & EDGES' }),
      targetRow.row,
      pickBar,
      edgeList,
    );

    const paramsGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'CHAMFER SETBACK' }),
      modeRow.row,
      distanceRow.row,
      distance2Row.row,
      angleRow.row,
      refFaceSection,
    );

    this.#fieldsContainer.append(identityGroup, selectionGroup, paramsGroup);
    this.#chamferControls = {
      targetSelect: targetRow.select,
      edgeCountEl,
      clearEdgesBtn,
      edgeList,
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

    const solids = this.#listTargetSolidCandidates([draft.targetFeatureId]);
    const solidOpts =
      solids.length > 0
        ? solids.map((s) => ({ value: s.id, label: s.name }))
        : [{ value: '', label: 'No solid bodies available' }];
    this.#populateSelectOptions(c.targetSelect, solidOpts, draft.targetFeatureId);

    c.edgeCountEl.textContent = `${String(draft.edges.length)} selected`;
    c.clearEdgesBtn.hidden = draft.edges.length === 0;
    this.#renderEdgeChips(c.edgeList, draft.edges, (edgeIndex) => {
      if (this.#currentDraft?.kind !== 'chamfer') return;
      this.#emitDraft({
        ...this.#currentDraft,
        edges: this.#currentDraft.edges.filter((e) => e.edgeIndex !== edgeIndex),
      });
    });

    this.#populateSelectOptions(
      c.modeSelect,
      [
        { value: 'symmetric', label: 'Symmetric (D × 45°)' },
        { value: 'twoDistance', label: 'Two Distances (D1 × D2)' },
        { value: 'distanceAngle', label: 'Distance & Angle (D × θ)' },
      ],
      draft.mode,
    );

    const unit = displayUnitLabel(this.#currentDisplayUnit);
    c.distanceLabelEl.textContent = draft.mode === 'twoDistance' ? 'Distance 1' : 'Distance';
    c.distanceUnit.textContent = unit;
    c.distance2Field.hidden = draft.mode !== 'twoDistance';
    c.distance2Unit.textContent = unit;
    c.angleField.hidden = draft.mode !== 'distanceAngle';

    if (document.activeElement !== c.distanceInput && c.distanceInput.value !== draft.distance) {
      c.distanceInput.value = draft.distance;
    }
    if (document.activeElement !== c.distance2Input && c.distance2Input.value !== draft.distance2) {
      c.distance2Input.value = draft.distance2;
    }
    if (document.activeElement !== c.angleInput && c.angleInput.value !== draft.angleDeg) {
      c.angleInput.value = draft.angleDeg;
    }

    const asymmetric = draft.mode !== 'symmetric';
    c.refFaceSection.hidden = !asymmetric;
    c.pickRefFaceBtn.dataset['active'] = String(draft.pickingRefFace);
    c.pickRefFaceBtn.classList.toggle('active', draft.pickingRefFace);
    c.pickRefFaceBtn.textContent = draft.pickingRefFace ? 'Picking Face…' : 'Pick Ref Face';

    c.refFaceChip.replaceChildren();
    if (draft.referenceFace !== null) {
      const clearFaceBtn = createEl(
        'button',
        {
          className: 'pm-topo-chip-remove',
          title: 'Clear reference face (use Auto)',
          testId: 'pm-chamfer-ref-face-clear',
          attrs: { type: 'button', 'aria-label': 'Clear reference face' },
        },
        createIcon('close', 12),
      );
      clearFaceBtn.addEventListener('click', () => {
        if (this.#currentDraft?.kind !== 'chamfer') return;
        this.#emitDraft({
          ...this.#currentDraft,
          referenceFace: null,
          pickingRefFace: false,
        });
      });
      c.refFaceChip.dataset['assigned'] = 'true';
      c.refFaceChip.append(
        createEl('span', {
          className: 'pm-topo-chip-label',
          text: `Face #${String(draft.referenceFace.faceIndex)}`,
        }),
        clearFaceBtn,
      );
    } else {
      c.refFaceChip.dataset['assigned'] = 'false';
      c.refFaceChip.append(
        createEl('span', {
          className: 'pm-ref-face-auto',
          text: 'Auto (first adjacent face)',
        }),
      );
    }
  }

  #buildShellFields(draft: ShellDraft): void {
    const nameRow = this.#buildInputRow(
      'Name',
      draft.name,
      'pm-input-name',
      (v) => {
        if (this.#currentDraft?.kind === 'shell') {
          this.#emitDraft({ ...this.#currentDraft, name: v });
        }
      },
      undefined,
      true,
    );

    const targetRow = this.#buildSelectRow('Target Solid', 'pm-shell-target-select', (val) => {
      if (this.#currentDraft?.kind !== 'shell') return;
      if (val === this.#currentDraft.targetFeatureId) return;
      this.#emitDraft({ ...this.#currentDraft, targetFeatureId: val, facesToRemove: [] });
    });

    const faceCountEl = createEl('span', { className: 'pm-pick-count', text: '0 faces' });
    const clearFacesBtn = createEl('button', {
      className: 'pm-clear-btn',
      text: 'Clear',
      testId: 'pm-shell-clear-faces-btn',
      attrs: { type: 'button' },
    });
    clearFacesBtn.addEventListener('click', () => {
      if (this.#currentDraft?.kind === 'shell' && this.#currentDraft.facesToRemove.length > 0) {
        this.#emitDraft({ ...this.#currentDraft, facesToRemove: [] });
      }
    });

    const pickBar = createEl(
      'div',
      { className: 'pm-pick-pill', dataset: { mode: 'face' } },
      createEl('span', { className: 'pm-pick-dot' }),
      createEl('span', { className: 'pm-pick-text', text: '3D Face Pick' }),
      faceCountEl,
      clearFacesBtn,
    );

    const faceList = createEl('div', {
      className: 'pm-topo-list',
      testId: 'pm-shell-face-list',
    });

    const thicknessRow = this.#buildInputRow(
      'Thickness',
      draft.thickness,
      'pm-shell-thickness',
      (v) => {
        if (this.#currentDraft?.kind === 'shell') {
          this.#emitDraft({ ...this.#currentDraft, thickness: v });
        }
      },
      displayUnitLabel(this.#currentDisplayUnit),
    );

    const directionRow = this.#buildSelectRow('Direction', 'pm-shell-direction', (val) => {
      if (this.#currentDraft?.kind !== 'shell') return;
      this.#emitDraft({ ...this.#currentDraft, direction: val as ShellDirection });
    });

    const joinTypeRow = this.#buildSelectRow('Corner Join', 'pm-shell-join-type', (val) => {
      if (this.#currentDraft?.kind !== 'shell') return;
      this.#emitDraft({ ...this.#currentDraft, joinType: val as ShellJoinType });
    });

    const identityGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'FEATURE' }),
      nameRow.row,
    );

    const selectionGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'TARGET & FACES TO REMOVE' }),
      targetRow.row,
      pickBar,
      faceList,
      createEl('div', {
        className: 'pm-subhint',
        text: 'Leave 0 faces selected for a closed hollow solid',
      }),
    );

    const paramsGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'WALL PARAMETERS' }),
      thicknessRow.row,
      directionRow.row,
      joinTypeRow.row,
    );

    this.#fieldsContainer.append(identityGroup, selectionGroup, paramsGroup);
    this.#shellControls = {
      targetSelect: targetRow.select,
      faceCountEl,
      clearFacesBtn,
      faceList,
      thicknessInput: thicknessRow.input,
      thicknessUnit: thicknessRow.unitEl!,
      directionSelect: directionRow.select,
      joinTypeSelect: joinTypeRow.select,
    };
  }

  #syncShellControls(draft: ShellDraft): void {
    const c = this.#shellControls;
    if (c === null) return;

    const solids = this.#listTargetSolidCandidates([draft.targetFeatureId]);
    const solidOpts =
      solids.length > 0
        ? solids.map((s) => ({ value: s.id, label: s.name }))
        : [{ value: '', label: 'No solid bodies available' }];
    this.#populateSelectOptions(c.targetSelect, solidOpts, draft.targetFeatureId);

    const count = draft.facesToRemove.length;
    c.faceCountEl.textContent = `${String(count)} ${count === 1 ? 'face' : 'faces'}`;
    c.clearFacesBtn.hidden = count === 0;
    this.#renderFaceChips(c.faceList, draft.facesToRemove, (faceIndex) => {
      if (this.#currentDraft?.kind !== 'shell') return;
      this.#emitDraft({
        ...this.#currentDraft,
        facesToRemove: this.#currentDraft.facesToRemove.filter((f) => f.faceIndex !== faceIndex),
      });
    });

    c.thicknessUnit.textContent = displayUnitLabel(this.#currentDisplayUnit);
    if (document.activeElement !== c.thicknessInput && c.thicknessInput.value !== draft.thickness) {
      c.thicknessInput.value = draft.thickness;
    }

    this.#populateSelectOptions(
      c.directionSelect,
      [
        { value: 'inward', label: 'Inward' },
        { value: 'outward', label: 'Outward' },
      ],
      draft.direction,
    );

    this.#populateSelectOptions(
      c.joinTypeSelect,
      [
        { value: 'intersection', label: 'Intersection (Sharp)' },
        { value: 'arc', label: 'Arc (Rounded)' },
      ],
      draft.joinType,
    );
  }

  #buildBooleanFields(draft: BooleanDraft): void {
    const nameRow = this.#buildInputRow(
      'Name',
      draft.name,
      'pm-input-name',
      (v) => {
        if (this.#currentDraft?.kind === 'boolean') {
          this.#emitDraft({ ...this.#currentDraft, name: v });
        }
      },
      undefined,
      true,
    );

    const operationRow = this.#buildSelectRow('Operation', 'pm-boolean-operation', (val) => {
      if (this.#currentDraft?.kind !== 'boolean') return;
      this.#emitDraft({ ...this.#currentDraft, operation: val as StandaloneBooleanOp });
    });

    const baseRow = this.#buildSelectRow('Base Body', 'pm-boolean-base-select', (val) => {
      if (this.#currentDraft?.kind !== 'boolean') return;
      this.#emitDraft({
        ...this.#currentDraft,
        targetFeatureId: val,
        toolFeatureIds: this.#currentDraft.toolFeatureIds.filter((id) => id !== val),
      });
    });

    const toolList = createEl('div', {
      className: 'pm-topo-list',
      testId: 'pm-boolean-tool-list',
    });

    const keepToolsCheckbox = createEl('input', {
      className: 'pm-checkbox',
      testId: 'pm-boolean-keep-tools',
      attrs: { type: 'checkbox' },
    });
    keepToolsCheckbox.checked = draft.keepTools;
    keepToolsCheckbox.addEventListener('change', () => {
      if (this.#currentDraft?.kind !== 'boolean') return;
      this.#emitDraft({ ...this.#currentDraft, keepTools: keepToolsCheckbox.checked });
    });

    const keepToolsRow = createEl(
      'label',
      { className: 'pm-checkbox-field' },
      keepToolsCheckbox,
      createEl('span', { className: 'pm-checkbox-label', text: 'Keep tool bodies' }),
    );

    const identityGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'FEATURE' }),
      nameRow.row,
    );

    const booleanGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'OPERATION & BASE' }),
      operationRow.row,
      baseRow.row,
      keepToolsRow,
    );

    const toolsGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'TOOL BODIES' }),
      toolList,
    );

    this.#fieldsContainer.append(identityGroup, booleanGroup, toolsGroup);
    this.#booleanControls = {
      operationSelect: operationRow.select,
      baseSelect: baseRow.select,
      toolList,
      keepToolsCheckbox,
    };
  }

  #syncBooleanControls(draft: BooleanDraft): void {
    const c = this.#booleanControls;
    if (c === null) return;

    this.#populateSelectOptions(
      c.operationSelect,
      [
        { value: 'union', label: 'Union (Join)' },
        { value: 'subtract', label: 'Subtract (Cut)' },
        { value: 'intersect', label: 'Intersect' },
      ],
      draft.operation,
    );

    const solids = this.#listTargetSolidCandidates([
      draft.targetFeatureId,
      ...draft.toolFeatureIds,
    ]);
    const baseOpts =
      solids.length > 0
        ? solids.map((s) => ({ value: s.id, label: s.name }))
        : [{ value: '', label: 'No solid bodies available' }];
    this.#populateSelectOptions(c.baseSelect, baseOpts, draft.targetFeatureId);

    c.keepToolsCheckbox.checked = draft.keepTools;

    const toolCandidates = solids.filter((s) => s.id !== draft.targetFeatureId);
    c.toolList.replaceChildren();
    if (toolCandidates.length === 0) {
      c.toolList.append(
        createEl('div', {
          className: 'pm-topo-empty',
          text: 'Create another solid body to select as a boolean tool.',
        }),
      );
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
          attrs: {
            type: 'button',
            role: 'checkbox',
            'aria-checked': String(checked),
          },
        },
        createEl('span', {
          className: 'pm-bool-tool-box',
          text: checked ? '✓' : '',
        }),
        createEl('span', { className: 'pm-topo-chip-label', text: solid.name }),
        createEl('span', { className: 'pm-topo-chip-meta', text: solid.kind }),
      );
      toggle.addEventListener('click', () => {
        if (this.#currentDraft?.kind !== 'boolean') return;
        const already = this.#currentDraft.toolFeatureIds.includes(solid.id);
        const nextTools = already
          ? this.#currentDraft.toolFeatureIds.filter((id) => id !== solid.id)
          : [...this.#currentDraft.toolFeatureIds, solid.id];
        this.#emitDraft({ ...this.#currentDraft, toolFeatureIds: nextTools });
      });
      c.toolList.append(toggle);
    }
  }

  #buildFields(draft: FeatureDraft): void {
    this.#fieldsContainer.replaceChildren();
    this.#extrudeControls = null;
    this.#revolveControls = null;
    this.#filletControls = null;
    this.#chamferControls = null;
    this.#shellControls = null;
    this.#booleanControls = null;
    this.#constructController.reset();
    this.#m34cController.reset();

    switch (draft.kind) {
      case 'extrude':
        this.#buildExtrudeFields(draft);
        return;
      case 'revolve':
        this.#buildRevolveFields(draft);
        return;
      case 'fillet':
        this.#buildFilletFields(draft);
        return;
      case 'chamfer':
        this.#buildChamferFields(draft);
        return;
      case 'shell':
        this.#buildShellFields(draft);
        return;
      case 'boolean':
        this.#buildBooleanFields(draft);
        return;
      case 'datumPlane':
      case 'datumAxis':
      case 'mirror':
      case 'linearPattern':
      case 'circularPattern':
      case 'loft':
      case 'sweep':
        this.#constructController.build(draft);
        return;
      case 'hole':
      case 'draft':
      case 'rib':
      case 'splitBody':
      case 'scaleBody':
      case 'moveCopyBody':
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
      this.#extrudeControls = null;
      this.#revolveControls = null;
      this.#filletControls = null;
      this.#chamferControls = null;
      this.#shellControls = null;
      this.#booleanControls = null;
      this.#constructController.reset();
      this.#m34cController.reset();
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
      if (panel.errorCode !== undefined && panel.errorCode !== null) {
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
      case 'extrude':
        this.#syncExtrudeControls(panel.draft);
        break;
      case 'revolve':
        this.#syncRevolveControls(panel.draft);
        break;
      case 'fillet':
        this.#syncFilletControls(panel.draft);
        break;
      case 'chamfer':
        this.#syncChamferControls(panel.draft);
        break;
      case 'shell':
        this.#syncShellControls(panel.draft);
        break;
      case 'boolean':
        this.#syncBooleanControls(panel.draft);
        break;
      case 'datumPlane':
      case 'datumAxis':
      case 'mirror':
      case 'linearPattern':
      case 'circularPattern':
      case 'loft':
      case 'sweep':
        this.#constructController.sync(panel.draft);
        break;
      case 'hole':
      case 'draft':
      case 'rib':
      case 'splitBody':
      case 'scaleBody':
      case 'moveCopyBody':
        this.#m34cController.sync(panel.draft);
        break;
      default:
        break;
    }
  }
}
