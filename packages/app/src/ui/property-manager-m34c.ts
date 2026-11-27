/**
 * Modular PropertyManager controller for the 6 `M3.4c-DOC` solid features:
 * `hole`, `draft`, `rib`, `splitBody`, `scaleBody`, `moveCopyBody`.
 *
 * Strictly zero runtime imports from `@sjcad/kernel` root barrel (`P-18` guard).
 */

import type {
  DisplayUnit,
  DocumentEvaluation,
  FeatureId,
  HoleFeatureKind,
  HoleThreadMode,
  IsoMetricThreadDesignation,
  RibDirectionMode,
  RibSideMode,
  SplitKeepSides,
} from '@sjcad/kernel';
import { createEl } from './dom.js';
import {
  formatHoleDroPreview,
  UI_CASTING_DRAFT_PRESETS,
  UI_ISO_METRIC_THREAD_PRESETS,
  type AxisDirectionChoice,
  type DraftFeatureDraft,
  type HoleDraft,
  type M34cDraft,
  type MoveCopyBodyDraft,
  type RibDraft,
  type ScaleBodyDraft,
  type SplitBodyDraft,
} from './m34c-drafts.js';
import {
  REFERENCE_DEFAULT_SHRINK_WARNING,
  UI_SCALE_QUICK_PRESETS,
} from './shop-readiness.js';
import {
  displayUnitLabel,
  listActiveDatumPlanes,
  listActiveSolidFeatures,
  listSketchFeatures,
  type FeatureDraft,
} from './state.js';

export interface M34cPmHost {
  readonly container: HTMLDivElement;
  readonly getDraft: () => FeatureDraft | null;
  readonly emitDraft: (draft: FeatureDraft) => void;
  readonly getEvaluation: () => DocumentEvaluation | null;
  readonly getEditingFeatureId: () => FeatureId | null;
  readonly getDisplayUnit: () => DisplayUnit;
}

interface SelectOption {
  readonly value: string;
  readonly label: string;
}

interface InputRow {
  readonly row: HTMLLabelElement;
  readonly input: HTMLInputElement;
  readonly unitEl: HTMLSpanElement | null;
}

function populateSelect(
  select: HTMLSelectElement,
  options: readonly SelectOption[],
  value: string,
): void {
  select.replaceChildren();
  for (const opt of options) {
    select.append(createEl('option', { text: opt.label, attrs: { value: opt.value } }));
  }
  if (options.some((o) => o.value === value)) {
    select.value = value;
  } else if (options[0] !== undefined) {
    select.value = options[0].value;
  }
}

export class M34cPropertyManagerController {
  readonly #host: M34cPmHost;

  #holeControls: {
    readonly targetSelect: HTMLSelectElement;
    readonly holeKindSelect: HTMLSelectElement;
    readonly diameterRow: InputRow;
    readonly depthRow: InputRow;
    readonly throughCheckbox: HTMLInputElement;
    readonly cboreGroup: HTMLDivElement;
    readonly cboreDiaRow: InputRow;
    readonly cboreDepthRow: InputRow;
    readonly csinkGroup: HTMLDivElement;
    readonly csinkDiaRow: InputRow;
    readonly csinkAngleRow: InputRow;
    readonly threadEnabledCheckbox: HTMLInputElement;
    readonly threadOptionsDiv: HTMLDivElement;
    readonly threadDesignationSelect: HTMLSelectElement;
    readonly threadModeSelect: HTMLSelectElement;
    readonly axisPresetSelect: HTMLSelectElement;
    readonly customAxisDiv: HTMLDivElement;
    readonly droReadoutEl: HTMLDivElement;
  } | null = null;

  #draftControls: {
    readonly targetSelect: HTMLSelectElement;
    readonly faceListEl: HTMLDivElement;
    readonly angleRow: InputRow;
    readonly pullSelect: HTMLSelectElement;
    readonly customPullDiv: HTMLDivElement;
    readonly neutralSelect: HTMLSelectElement;
    readonly neutralZRow: InputRow;
  } | null = null;

  #ribControls: {
    readonly targetSelect: HTMLSelectElement;
    readonly sketchSelect: HTMLSelectElement;
    readonly thicknessRow: InputRow;
    readonly depthRow: InputRow;
    readonly sideSelect: HTMLSelectElement;
    readonly dirSelect: HTMLSelectElement;
    readonly flipCheckbox: HTMLInputElement;
  } | null = null;

  #splitControls: {
    readonly targetSelect: HTMLSelectElement;
    readonly planeSelect: HTMLSelectElement;
    readonly explicitDiv: HTMLDivElement;
    readonly keepSelect: HTMLSelectElement;
  } | null = null;

  #scaleControls: {
    readonly targetSelect: HTMLSelectElement;
    readonly anchorSelect: HTMLSelectElement;
    readonly customAnchorDiv: HTMLDivElement;
  } | null = null;

  #moveCopyControls: {
    readonly targetSelect: HTMLSelectElement;
    readonly copyCheckbox: HTMLInputElement;
  } | null = null;

  constructor(host: M34cPmHost) {
    this.#host = host;
  }

  reset(): void {
    this.#holeControls = null;
    this.#draftControls = null;
    this.#ribControls = null;
    this.#splitControls = null;
    this.#scaleControls = null;
    this.#moveCopyControls = null;
  }

  #makeInputRow(
    label: string,
    value: string,
    testId: string,
    onChange: (val: string) => void,
    unitLabel?: string,
    isText = false,
  ): InputRow {
    const input = createEl('input', {
      className: 'pm-input',
      testId,
      attrs: {
        type: isText ? 'text' : 'number',
        step: isText ? '' : 'any',
        value,
        'aria-label': label,
      },
    });
    if (isText) {
      input.removeAttribute('step');
    }
    input.addEventListener('input', () => onChange(input.value));
    const unitEl =
      unitLabel !== undefined ? createEl('span', { className: 'pm-unit', text: unitLabel }) : null;
    const row = createEl(
      'label',
      { className: 'pm-field' },
      createEl('span', { className: 'pm-field-label', text: label }),
      createEl('div', { className: 'pm-input-wrap' }, input, unitEl),
    );
    return { row, input, unitEl };
  }

  #makeSelectRow(
    label: string,
    testId: string,
    onChange: (val: string) => void,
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

  #makeCheckboxRow(
    label: string,
    checked: boolean,
    testId: string,
    onChange: (checked: boolean) => void,
  ): { readonly row: HTMLLabelElement; readonly checkbox: HTMLInputElement } {
    const checkbox = createEl('input', {
      className: 'pm-checkbox',
      testId,
      attrs: { type: 'checkbox' },
    });
    checkbox.checked = checked;
    checkbox.addEventListener('change', () => onChange(checkbox.checked));
    const row = createEl(
      'label',
      { className: 'pm-checkbox-field' },
      checkbox,
      createEl('span', { className: 'pm-checkbox-label', text: label }),
    );
    return { row, checkbox };
  }

  #solidOptions(): readonly SelectOption[] {
    const solids = listActiveSolidFeatures(this.#host.getEvaluation(), this.#host.getEditingFeatureId());
    if (solids.length === 0) {
      return [{ value: '', label: 'No solid bodies available' }];
    }
    return solids.map((s) => ({ value: s.id, label: `${s.name} (${s.kind})` }));
  }

  #planeOptions(): readonly SelectOption[] {
    const datums = listActiveDatumPlanes(this.#host.getEvaluation(), this.#host.getEditingFeatureId());
    const opts: SelectOption[] = [
      { value: 'origin:XY', label: 'Origin XY (Top)' },
      { value: 'origin:XZ', label: 'Origin XZ (Front)' },
      { value: 'origin:YZ', label: 'Origin YZ (Right)' },
      ...datums.map((d) => ({ value: `datumPlane:${d.id}`, label: `Datum: ${d.name}` })),
      { value: 'explicit', label: 'Explicit Plane (Origin + Normal)' },
    ];
    return opts;
  }

  build(draft: M34cDraft): void {
    this.reset();
    switch (draft.kind) {
      case 'hole':
        this.#buildHole(draft);
        return;
      case 'draft':
        this.#buildDraft(draft);
        return;
      case 'rib':
        this.#buildRib(draft);
        return;
      case 'splitBody':
        this.#buildSplitBody(draft);
        return;
      case 'scaleBody':
        this.#buildScaleBody(draft);
        return;
      case 'moveCopyBody':
        this.#buildMoveCopyBody(draft);
        return;
    }
  }

  sync(draft: M34cDraft): void {
    switch (draft.kind) {
      case 'hole':
        this.#syncHole(draft);
        return;
      case 'draft':
        this.#syncDraft(draft);
        return;
      case 'rib':
        this.#syncRib(draft);
        return;
      case 'splitBody':
        this.#syncSplitBody(draft);
        return;
      case 'scaleBody':
        this.#syncScaleBody(draft);
        return;
      case 'moveCopyBody':
        this.#syncMoveCopyBody(draft);
        return;
    }
  }

  // =========================================================================
  // 1. HOLE (ISO M3-M12 + Counterbore / Countersink + OR-04 DRO Readout)
  // =========================================================================
  #buildHole(draft: HoleDraft): void {
    const unitLbl = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#makeInputRow('Name', draft.name, 'pm-input-name', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, name: v });
    }, undefined, true);

    const targetRow = this.#makeSelectRow('Target Body', 'pm-hole-target', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, targetFeatureId: v });
    });

    const holeKindRow = this.#makeSelectRow('Hole Type', 'pm-hole-kind', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, holeKind: v as HoleFeatureKind });
    });
    populateSelect(
      holeKindRow.select,
      [
        { value: 'simple', label: 'Simple Drill' },
        { value: 'counterbore', label: 'Counterbore (CBore)' },
        { value: 'countersink', label: 'Countersink (CSink)' },
      ],
      draft.holeKind,
    );

    const diameterRow = this.#makeInputRow('Bore Ø', draft.diameter, 'pm-hole-diameter', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, diameter: v });
    }, unitLbl);

    const depthRow = this.#makeInputRow('Depth', draft.depth, 'pm-hole-depth', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, depth: v });
    }, unitLbl);

    const throughRow = this.#makeCheckboxRow('Through All', draft.through, 'pm-hole-through', (checked) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, through: checked });
    });

    const cboreDiaRow = this.#makeInputRow('CBore Ø', draft.cboreDiameter, 'pm-hole-cbore-dia', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, cboreDiameter: v });
    }, unitLbl);
    const cboreDepthRow = this.#makeInputRow('CBore Depth', draft.cboreDepth, 'pm-hole-cbore-depth', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, cboreDepth: v });
    }, unitLbl);
    const cboreGroup = createEl('div', { className: 'pm-subgroup' }, cboreDiaRow.row, cboreDepthRow.row);

    const csinkDiaRow = this.#makeInputRow('CSink Ø', draft.csinkDiameter, 'pm-hole-csink-dia', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, csinkDiameter: v });
    }, unitLbl);
    const csinkAngleRow = this.#makeInputRow('CSink Angle', draft.csinkAngleDeg, 'pm-hole-csink-angle', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, csinkAngleDeg: v });
    }, '°');
    const csinkGroup = createEl('div', { className: 'pm-subgroup' }, csinkDiaRow.row, csinkAngleRow.row);

    const threadEnabledRow = this.#makeCheckboxRow(
      'ISO Metric Thread (M3–M12)',
      draft.threadEnabled,
      'pm-hole-thread-enabled',
      (checked) => {
        const cur = this.#host.getDraft();
        if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, threadEnabled: checked });
      },
    );
    const threadDesignationRow = this.#makeSelectRow('ISO Size', 'pm-hole-thread-size', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') {
        this.#host.emitDraft({ ...cur, threadDesignation: v as IsoMetricThreadDesignation });
      }
    });
    populateSelect(
      threadDesignationRow.select,
      UI_ISO_METRIC_THREAD_PRESETS.map((p) => ({ value: p.designation, label: p.label })),
      draft.threadDesignation,
    );
    const threadModeRow = this.#makeSelectRow('Thread Mode', 'pm-hole-thread-mode', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, threadMode: v as HoleThreadMode });
    });
    populateSelect(
      threadModeRow.select,
      [
        { value: 'cosmetic', label: 'Cosmetic (Tap-Drill + Callout)' },
        { value: 'modeled', label: 'Modeled 3D Helical Thread' },
      ],
      draft.threadMode,
    );
    const threadOptionsDiv = createEl(
      'div',
      { className: 'pm-subgroup' },
      threadDesignationRow.row,
      threadModeRow.row,
    );

    const oxRow = this.#makeInputRow('Entry X', draft.originX, 'pm-hole-origin-x', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, originX: v });
    }, unitLbl);
    const oyRow = this.#makeInputRow('Entry Y', draft.originY, 'pm-hole-origin-y', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, originY: v });
    }, unitLbl);
    const ozRow = this.#makeInputRow('Entry Z', draft.originZ, 'pm-hole-origin-z', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, originZ: v });
    }, unitLbl);

    const axisPresetRow = this.#makeSelectRow('Drill Axis', 'pm-hole-axis-preset', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, axisPreset: v as AxisDirectionChoice });
    });
    populateSelect(
      axisPresetRow.select,
      [
        { value: '-Z', label: '-Z (Down from Top)' },
        { value: '+Z', label: '+Z (Up from Bottom)' },
        { value: '-Y', label: '-Y (Front to Back)' },
        { value: '+Y', label: '+Y (Back to Front)' },
        { value: '-X', label: '-X (Right to Left)' },
        { value: '+X', label: '+X (Left to Right)' },
        { value: 'custom', label: 'Custom Vector' },
      ],
      draft.axisPreset,
    );
    const axRow = this.#makeInputRow('Axis X', draft.axisX, 'pm-hole-axis-x', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, axisX: v });
    });
    const ayRow = this.#makeInputRow('Axis Y', draft.axisY, 'pm-hole-axis-y', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, axisY: v });
    });
    const azRow = this.#makeInputRow('Axis Z', draft.axisZ, 'pm-hole-axis-z', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'hole') this.#host.emitDraft({ ...cur, axisZ: v });
    });
    const customAxisDiv = createEl('div', { className: 'pm-subgroup' }, axRow.row, ayRow.row, azRow.row);

    const droReadoutEl = createEl('div', {
      className: 'pm-dro-readout',
      testId: 'pm-hole-dro-readout',
    });

    this.#host.container.append(
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'HOLE FEATURE' }), nameRow.row, targetRow.row),
      createEl(
        'fieldset',
        { className: 'pm-group' },
        createEl('legend', { className: 'pm-group-title', text: 'GEOMETRY & ISO THREAD' }),
        holeKindRow.row,
        diameterRow.row,
        depthRow.row,
        throughRow.row,
        cboreGroup,
        csinkGroup,
        threadEnabledRow.row,
        threadOptionsDiv,
      ),
      createEl(
        'fieldset',
        { className: 'pm-group' },
        createEl('legend', { className: 'pm-group-title', text: 'PLACEMENT' }),
        oxRow.row,
        oyRow.row,
        ozRow.row,
        axisPresetRow.row,
        customAxisDiv,
      ),
      createEl(
        'fieldset',
        { className: 'pm-group' },
        createEl('legend', { className: 'pm-group-title', text: 'BRIDGEPORT DRO READOUT (OR-04)' }),
        droReadoutEl,
      ),
    );

    this.#holeControls = {
      targetSelect: targetRow.select,
      holeKindSelect: holeKindRow.select,
      diameterRow,
      depthRow,
      throughCheckbox: throughRow.checkbox,
      cboreGroup,
      cboreDiaRow,
      cboreDepthRow,
      csinkGroup,
      csinkDiaRow,
      csinkAngleRow,
      threadEnabledCheckbox: threadEnabledRow.checkbox,
      threadOptionsDiv,
      threadDesignationSelect: threadDesignationRow.select,
      threadModeSelect: threadModeRow.select,
      axisPresetSelect: axisPresetRow.select,
      customAxisDiv,
      droReadoutEl,
    };
  }

  #syncHole(draft: HoleDraft): void {
    const c = this.#holeControls;
    if (c === null) return;
    populateSelect(c.targetSelect, this.#solidOptions(), draft.targetFeatureId);
    c.holeKindSelect.value = draft.holeKind;
    c.throughCheckbox.checked = draft.through;
    c.depthRow.row.hidden = draft.through;
    c.cboreGroup.hidden = draft.holeKind !== 'counterbore';
    c.csinkGroup.hidden = draft.holeKind !== 'countersink';
    c.threadEnabledCheckbox.checked = draft.threadEnabled;
    c.threadOptionsDiv.hidden = !draft.threadEnabled;
    c.threadDesignationSelect.value = draft.threadDesignation;
    c.threadModeSelect.value = draft.threadMode;
    c.diameterRow.input.disabled = draft.threadEnabled;
    c.axisPresetSelect.value = draft.axisPreset;
    c.customAxisDiv.hidden = draft.axisPreset !== 'custom';

    const dro = formatHoleDroPreview(draft, this.#host.getDisplayUnit());
    c.droReadoutEl.replaceChildren(
      createEl('div', { className: 'pm-dro-line', text: `POS: ${dro.positionText}` }),
      createEl('div', { className: 'pm-dro-line', text: `DEPTH: ${dro.depthText}` }),
      createEl('div', { className: 'pm-dro-callout', text: dro.callout }),
    );
  }

  // =========================================================================
  // 2. DRAFT (Face Picker + 1.5°/2.0°/3.0° Casting Presets)
  // =========================================================================
  #buildDraft(draft: DraftFeatureDraft): void {
    const unitLbl = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#makeInputRow('Name', draft.name, 'pm-input-name', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'draft') this.#host.emitDraft({ ...cur, name: v });
    }, undefined, true);

    const targetRow = this.#makeSelectRow('Target Body', 'pm-draft-target', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'draft') {
        this.#host.emitDraft({ ...cur, targetFeatureId: v, faces: [] });
      }
    });

    const faceListEl = createEl('div', { className: 'pm-topo-list', testId: 'pm-draft-face-list' });

    const angleRow = this.#makeInputRow('Draft Angle', draft.angleDeg, 'pm-draft-angle', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'draft') this.#host.emitDraft({ ...cur, angleDeg: v });
    }, '°');

    const presetBar = createEl(
      'div',
      { className: 'pm-preset-row', testId: 'pm-draft-presets' },
      ...UI_CASTING_DRAFT_PRESETS.map((preset) => {
        const btn = createEl('button', {
          className: 'pm-preset-btn',
          text: preset.label,
          testId: `pm-draft-preset-${preset.id}`,
          attrs: { type: 'button' },
        });
        btn.addEventListener('click', () => {
          const cur = this.#host.getDraft();
          if (cur?.kind === 'draft') {
            angleRow.input.value = String(preset.angleDeg);
            this.#host.emitDraft({ ...cur, angleDeg: String(preset.angleDeg) });
          }
        });
        return btn;
      }),
    );

    const pullRow = this.#makeSelectRow('Pull Dir', 'pm-draft-pull', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'draft') this.#host.emitDraft({ ...cur, pullPreset: v as AxisDirectionChoice });
    });
    populateSelect(
      pullRow.select,
      [
        { value: '+Z', label: '+Z (Top Pull)' },
        { value: '-Z', label: '-Z (Bottom Pull)' },
        { value: '+Y', label: '+Y' },
        { value: '-Y', label: '-Y' },
        { value: '+X', label: '+X' },
        { value: '-X', label: '-X' },
        { value: 'custom', label: 'Custom Vector' },
      ],
      draft.pullPreset,
    );
    const pxRow = this.#makeInputRow('Pull X', draft.pullX, 'pm-draft-pull-x', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'draft') this.#host.emitDraft({ ...cur, pullX: v });
    });
    const pyRow = this.#makeInputRow('Pull Y', draft.pullY, 'pm-draft-pull-y', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'draft') this.#host.emitDraft({ ...cur, pullY: v });
    });
    const pzRow = this.#makeInputRow('Pull Z', draft.pullZ, 'pm-draft-pull-z', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'draft') this.#host.emitDraft({ ...cur, pullZ: v });
    });
    const customPullDiv = createEl('div', { className: 'pm-subgroup' }, pxRow.row, pyRow.row, pzRow.row);

    const neutralRow = this.#makeSelectRow('Neutral Plane', 'pm-draft-neutral-plane', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'draft') {
        this.#host.emitDraft({
          ...cur,
          neutralPlaneChoice: v as DraftFeatureDraft['neutralPlaneChoice'],
        });
      }
    });
    const neutralZRow = this.#makeInputRow('Neutral Z', draft.neutralOriginZ, 'pm-draft-neutral-z', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'draft') this.#host.emitDraft({ ...cur, neutralOriginZ: v });
    }, unitLbl);

    this.#host.container.append(
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'DRAFT FEATURE (OR-03)' }), nameRow.row, targetRow.row),
      createEl(
        'fieldset',
        { className: 'pm-group' },
        createEl('legend', { className: 'pm-group-title', text: 'FACES TO DRAFT (CLICK IN 3D)' }),
        faceListEl,
      ),
      createEl(
        'fieldset',
        { className: 'pm-group' },
        createEl('legend', { className: 'pm-group-title', text: 'ANGLE & DEMOLD DIRECTION' }),
        angleRow.row,
        presetBar,
        pullRow.row,
        customPullDiv,
        neutralRow.row,
        neutralZRow.row,
      ),
    );

    this.#draftControls = {
      targetSelect: targetRow.select,
      faceListEl,
      angleRow,
      pullSelect: pullRow.select,
      customPullDiv,
      neutralSelect: neutralRow.select,
      neutralZRow,
    };
  }

  #syncDraft(draft: DraftFeatureDraft): void {
    const c = this.#draftControls;
    if (c === null) return;
    populateSelect(c.targetSelect, this.#solidOptions(), draft.targetFeatureId);
    populateSelect(c.neutralSelect, this.#planeOptions(), draft.neutralPlaneChoice);
    c.pullSelect.value = draft.pullPreset;
    c.customPullDiv.hidden = draft.pullPreset !== 'custom';
    c.neutralZRow.row.hidden = draft.neutralPlaneChoice !== 'explicit';

    c.faceListEl.replaceChildren();
    if (draft.faces.length === 0) {
      c.faceListEl.append(
        createEl('div', {
          className: 'pm-topo-empty',
          text: 'Click side faces of the target solid in the 3D viewport to select.',
        }),
      );
    } else {
      for (const face of draft.faces) {
        const removeBtn = createEl('button', {
          className: 'pm-topo-remove',
          text: '×',
          title: `Remove face #${String(face.faceIndex)}`,
          attrs: { type: 'button' },
        });
        removeBtn.addEventListener('click', () => {
          const cur = this.#host.getDraft();
          if (cur?.kind !== 'draft') return;
          this.#host.emitDraft({
            ...cur,
            faces: cur.faces.filter((f) => f.faceIndex !== face.faceIndex),
          });
        });
        c.faceListEl.append(
          createEl(
            'div',
            { className: 'pm-topo-chip', testId: `pm-draft-face-${String(face.faceIndex)}` },
            createEl('span', { className: 'pm-topo-chip-label', text: `Face #${String(face.faceIndex)}` }),
            removeBtn,
          ),
        );
      }
    }
  }

  // =========================================================================
  // 3. RIB
  // =========================================================================
  #buildRib(draft: RibDraft): void {
    const unitLbl = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#makeInputRow('Name', draft.name, 'pm-input-name', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'rib') this.#host.emitDraft({ ...cur, name: v });
    }, undefined, true);
    const targetRow = this.#makeSelectRow('Target Body', 'pm-rib-target', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'rib') this.#host.emitDraft({ ...cur, targetFeatureId: v });
    });
    const sketchRow = this.#makeSelectRow('Sketch Profile', 'pm-rib-sketch', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'rib') this.#host.emitDraft({ ...cur, sketchFeatureId: v });
    });
    const thicknessRow = this.#makeInputRow('Thickness', draft.thickness, 'pm-rib-thickness', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'rib') this.#host.emitDraft({ ...cur, thickness: v });
    }, unitLbl);
    const depthRow = this.#makeInputRow('Depth (opt)', draft.depth, 'pm-rib-depth', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'rib') this.#host.emitDraft({ ...cur, depth: v });
    }, unitLbl);
    const sideRow = this.#makeSelectRow('Thickness Side', 'pm-rib-side', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'rib') this.#host.emitDraft({ ...cur, sideMode: v as RibSideMode });
    });
    populateSelect(
      sideRow.select,
      [
        { value: 'both', label: 'Both Sides (Symmetric)' },
        { value: 'left', label: 'Left Side' },
        { value: 'right', label: 'Right Side' },
      ],
      draft.sideMode,
    );
    const dirRow = this.#makeSelectRow('Direction', 'pm-rib-direction', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'rib') this.#host.emitDraft({ ...cur, directionMode: v as RibDirectionMode });
    });
    populateSelect(
      dirRow.select,
      [
        { value: 'normal', label: 'Normal to Sketch Plane' },
        { value: 'parallel', label: 'Parallel (Web Stiffener)' },
      ],
      draft.directionMode,
    );
    const flipRow = this.#makeCheckboxRow('Flip Direction', draft.flipDirection, 'pm-rib-flip', (checked) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'rib') this.#host.emitDraft({ ...cur, flipDirection: checked });
    });

    this.#host.container.append(
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'RIB FEATURE' }), nameRow.row, targetRow.row, sketchRow.row),
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'WALL & DIRECTION' }), thicknessRow.row, depthRow.row, sideRow.row, dirRow.row, flipRow.row),
    );

    this.#ribControls = {
      targetSelect: targetRow.select,
      sketchSelect: sketchRow.select,
      thicknessRow,
      depthRow,
      sideSelect: sideRow.select,
      dirSelect: dirRow.select,
      flipCheckbox: flipRow.checkbox,
    };
  }

  #syncRib(draft: RibDraft): void {
    const c = this.#ribControls;
    if (c === null) return;
    populateSelect(c.targetSelect, this.#solidOptions(), draft.targetFeatureId);
    const sketches = listSketchFeatures(this.#host.getEvaluation(), this.#host.getEditingFeatureId());
    const skOpts: SelectOption[] =
      sketches.length > 0
        ? sketches.map((s) => ({ value: s.id, label: s.name }))
        : [{ value: '', label: 'Create a 2D Sketch first' }];
    populateSelect(c.sketchSelect, skOpts, draft.sketchFeatureId);
    c.sideSelect.value = draft.sideMode;
    c.dirSelect.value = draft.directionMode;
    c.flipCheckbox.checked = draft.flipDirection;
  }

  // =========================================================================
  // 4. SPLIT BODY
  // =========================================================================
  #buildSplitBody(draft: SplitBodyDraft): void {
    const unitLbl = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#makeInputRow('Name', draft.name, 'pm-input-name', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'splitBody') this.#host.emitDraft({ ...cur, name: v });
    }, undefined, true);
    const targetRow = this.#makeSelectRow('Target Body', 'pm-split-target', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'splitBody') this.#host.emitDraft({ ...cur, targetFeatureId: v });
    });
    const planeRow = this.#makeSelectRow('Split Plane', 'pm-split-plane', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'splitBody') {
        this.#host.emitDraft({ ...cur, planeChoice: v as SplitBodyDraft['planeChoice'] });
      }
    });
    const oxRow = this.#makeInputRow('Origin X', draft.explicitOriginX, 'pm-split-ox', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'splitBody') this.#host.emitDraft({ ...cur, explicitOriginX: v });
    }, unitLbl);
    const oyRow = this.#makeInputRow('Origin Y', draft.explicitOriginY, 'pm-split-oy', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'splitBody') this.#host.emitDraft({ ...cur, explicitOriginY: v });
    }, unitLbl);
    const ozRow = this.#makeInputRow('Origin Z', draft.explicitOriginZ, 'pm-split-oz', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'splitBody') this.#host.emitDraft({ ...cur, explicitOriginZ: v });
    }, unitLbl);
    const nxRow = this.#makeInputRow('Normal X', draft.explicitNormalX, 'pm-split-nx', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'splitBody') this.#host.emitDraft({ ...cur, explicitNormalX: v });
    });
    const nyRow = this.#makeInputRow('Normal Y', draft.explicitNormalY, 'pm-split-ny', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'splitBody') this.#host.emitDraft({ ...cur, explicitNormalY: v });
    });
    const nzRow = this.#makeInputRow('Normal Z', draft.explicitNormalZ, 'pm-split-nz', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'splitBody') this.#host.emitDraft({ ...cur, explicitNormalZ: v });
    });
    const explicitDiv = createEl('div', { className: 'pm-subgroup' }, oxRow.row, oyRow.row, ozRow.row, nxRow.row, nyRow.row, nzRow.row);

    const keepRow = this.#makeSelectRow('Keep Sides', 'pm-split-keep', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'splitBody') this.#host.emitDraft({ ...cur, keepSides: v as SplitKeepSides });
    });
    populateSelect(
      keepRow.select,
      [
        { value: 'both', label: 'Both Fragments' },
        { value: 'positive', label: 'Positive Side (+Normal)' },
        { value: 'negative', label: 'Negative Side (-Normal)' },
      ],
      draft.keepSides,
    );

    this.#host.container.append(
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'SPLIT BODY' }), nameRow.row, targetRow.row),
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'SPLITTING PLANE' }), planeRow.row, explicitDiv, keepRow.row),
    );
    this.#splitControls = {
      targetSelect: targetRow.select,
      planeSelect: planeRow.select,
      explicitDiv,
      keepSelect: keepRow.select,
    };
  }

  #syncSplitBody(draft: SplitBodyDraft): void {
    const c = this.#splitControls;
    if (c === null) return;
    populateSelect(c.targetSelect, this.#solidOptions(), draft.targetFeatureId);
    populateSelect(c.planeSelect, this.#planeOptions(), draft.planeChoice);
    c.explicitDiv.hidden = draft.planeChoice !== 'explicit';
    c.keepSelect.value = draft.keepSides;
  }

  // =========================================================================
  // 5. SCALE BODY
  // =========================================================================
  #buildScaleBody(draft: ScaleBodyDraft): void {
    const unitLbl = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#makeInputRow('Name', draft.name, 'pm-input-name', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'scaleBody') this.#host.emitDraft({ ...cur, name: v });
    }, undefined, true);
    const targetRow = this.#makeSelectRow('Target Body', 'pm-scale-target', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'scaleBody') this.#host.emitDraft({ ...cur, targetFeatureId: v });
    });
    const factorRow = this.#makeInputRow('Scale Factor', draft.factor, 'pm-scale-factor', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'scaleBody') this.#host.emitDraft({ ...cur, factor: v });
    }, '×');
    const shrinkHintEl = createEl('div', {
      className: 'pm-subhint',
      text: 'Nominal 1:1 scale. Alloy buttons apply uncalibrated reference defaults.',
      testId: 'pm-scale-preset-note',
    });
    const shrinkPresetBar = createEl(
      'div',
      { className: 'pm-preset-row', testId: 'pm-scale-presets' },
      ...UI_SCALE_QUICK_PRESETS.map((preset) => {
        const btn = createEl('button', {
          className: 'pm-preset-btn',
          text: preset.shortLabel,
          testId: `pm-scale-preset-${preset.id}`,
          attrs: { type: 'button' },
        });
        btn.addEventListener('click', () => {
          const cur = this.#host.getDraft();
          if (cur?.kind === 'scaleBody') {
            factorRow.input.value = String(preset.scaleFactor);
            shrinkHintEl.textContent =
              preset.source === 'reference-default'
                ? `${preset.shortLabel}: ${REFERENCE_DEFAULT_SHRINK_WARNING}`
                : 'Nominal 1:1 scale (no casting shrink compensation).';
            this.#host.emitDraft({ ...cur, factor: String(preset.scaleFactor) });
          }
        });
        return btn;
      }),
    );
    const anchorRow = this.#makeSelectRow('Scale Center', 'pm-scale-anchor', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'scaleBody') {
        this.#host.emitDraft({ ...cur, anchorMode: v as ScaleBodyDraft['anchorMode'] });
      }
    });
    populateSelect(
      anchorRow.select,
      [
        { value: 'centroid', label: 'Body Centroid' },
        { value: 'origin', label: 'World Origin (0,0,0)' },
        { value: 'custom', label: 'Custom Point' },
      ],
      draft.anchorMode,
    );
    const axRow = this.#makeInputRow('Anchor X', draft.anchorX, 'pm-scale-ax', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'scaleBody') this.#host.emitDraft({ ...cur, anchorX: v });
    }, unitLbl);
    const ayRow = this.#makeInputRow('Anchor Y', draft.anchorY, 'pm-scale-ay', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'scaleBody') this.#host.emitDraft({ ...cur, anchorY: v });
    }, unitLbl);
    const azRow = this.#makeInputRow('Anchor Z', draft.anchorZ, 'pm-scale-az', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'scaleBody') this.#host.emitDraft({ ...cur, anchorZ: v });
    }, unitLbl);
    const customAnchorDiv = createEl('div', { className: 'pm-subgroup' }, axRow.row, ayRow.row, azRow.row);

    this.#host.container.append(
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'SCALE BODY' }), nameRow.row, targetRow.row),
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'UNIFORM SCALE' }), factorRow.row, shrinkPresetBar, shrinkHintEl, anchorRow.row, customAnchorDiv),
    );
    this.#scaleControls = {
      targetSelect: targetRow.select,
      anchorSelect: anchorRow.select,
      customAnchorDiv,
    };
  }

  #syncScaleBody(draft: ScaleBodyDraft): void {
    const c = this.#scaleControls;
    if (c === null) return;
    populateSelect(c.targetSelect, this.#solidOptions(), draft.targetFeatureId);
    c.anchorSelect.value = draft.anchorMode;
    c.customAnchorDiv.hidden = draft.anchorMode !== 'custom';
  }

  // =========================================================================
  // 6. MOVE / COPY BODY
  // =========================================================================
  #buildMoveCopyBody(draft: MoveCopyBodyDraft): void {
    const unitLbl = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#makeInputRow('Name', draft.name, 'pm-input-name', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'moveCopyBody') this.#host.emitDraft({ ...cur, name: v });
    }, undefined, true);
    const targetRow = this.#makeSelectRow('Target Body', 'pm-movecopy-target', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'moveCopyBody') this.#host.emitDraft({ ...cur, targetFeatureId: v });
    });
    const dxRow = this.#makeInputRow('Delta X', draft.dx, 'pm-movecopy-dx', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'moveCopyBody') this.#host.emitDraft({ ...cur, dx: v });
    }, unitLbl);
    const dyRow = this.#makeInputRow('Delta Y', draft.dy, 'pm-movecopy-dy', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'moveCopyBody') this.#host.emitDraft({ ...cur, dy: v });
    }, unitLbl);
    const dzRow = this.#makeInputRow('Delta Z', draft.dz, 'pm-movecopy-dz', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'moveCopyBody') this.#host.emitDraft({ ...cur, dz: v });
    }, unitLbl);
    const rxRow = this.#makeInputRow('Rot X', draft.rxDeg, 'pm-movecopy-rx', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'moveCopyBody') this.#host.emitDraft({ ...cur, rxDeg: v });
    }, '°');
    const ryRow = this.#makeInputRow('Rot Y', draft.ryDeg, 'pm-movecopy-ry', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'moveCopyBody') this.#host.emitDraft({ ...cur, ryDeg: v });
    }, '°');
    const rzRow = this.#makeInputRow('Rot Z', draft.rzDeg, 'pm-movecopy-rz', (v) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'moveCopyBody') this.#host.emitDraft({ ...cur, rzDeg: v });
    }, '°');
    const copyRow = this.#makeCheckboxRow('Create Copy (keep original)', draft.copy, 'pm-movecopy-copy', (checked) => {
      const cur = this.#host.getDraft();
      if (cur?.kind === 'moveCopyBody') this.#host.emitDraft({ ...cur, copy: checked });
    });

    this.#host.container.append(
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'MOVE / COPY BODY' }), nameRow.row, targetRow.row, copyRow.row),
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'TRANSLATION' }), dxRow.row, dyRow.row, dzRow.row),
      createEl('fieldset', { className: 'pm-group' }, createEl('legend', { className: 'pm-group-title', text: 'EULER ROTATION' }), rxRow.row, ryRow.row, rzRow.row),
    );
    this.#moveCopyControls = {
      targetSelect: targetRow.select,
      copyCheckbox: copyRow.checkbox,
    };
  }

  #syncMoveCopyBody(draft: MoveCopyBodyDraft): void {
    const c = this.#moveCopyControls;
    if (c === null) return;
    populateSelect(c.targetSelect, this.#solidOptions(), draft.targetFeatureId);
    c.copyCheckbox.checked = draft.copy;
  }
}
