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
} from '@sjcad/kernel';
import { createEl } from './dom.js';
import {
  createActionButton,
  createPmCheckboxRow,
  createPmInputRow,
  createPmSelectRow,
  populateSelectOptions,
  type PmInputRow as InputRow,
  type SelectOptionItem as SelectOption,
} from './panel-helpers.js';
import {
  formatHoleDroPreview,
  UI_CASTING_DRAFT_PRESETS,
  UI_ISO_METRIC_THREAD_PRESETS,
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

function populateSelect(
  select: HTMLSelectElement,
  options: readonly SelectOption[],
  value: string,
): void {
  populateSelectOptions(select, options, value, true);
}

function makeGroup(
  title: string,
  ...children: readonly (Node | string | null | undefined)[]
): HTMLFieldSetElement {
  return createEl(
    'fieldset',
    { className: 'pm-group' },
    createEl('legend', { className: 'pm-group-title', text: title }),
    ...children,
  );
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

  #patch<K extends M34cDraft['kind']>(
    kind: K,
    patch: Partial<Extract<M34cDraft, { readonly kind: K }>>,
  ): void {
    const cur = this.#host.getDraft();
    if (cur?.kind === kind) {
      this.#host.emitDraft({ ...cur, ...patch } as FeatureDraft);
    }
  }

  #fieldInput<K extends M34cDraft['kind']>(
    kind: K,
    key: keyof Extract<M34cDraft, { readonly kind: K }>,
    label: string,
    value: string,
    testId: string,
    unitLabel?: string,
    isText = false,
  ): InputRow {
    return createPmInputRow(
      label,
      value,
      testId,
      (v) => this.#patch(kind, { [key]: v } as Partial<Extract<M34cDraft, { readonly kind: K }>>),
      unitLabel,
      isText,
    );
  }

  #fieldSelect<K extends M34cDraft['kind']>(
    kind: K,
    key: keyof Extract<M34cDraft, { readonly kind: K }>,
    label: string,
    testId: string,
    options?: readonly SelectOption[],
    initialValue?: string,
  ): { readonly row: HTMLLabelElement; readonly select: HTMLSelectElement } {
    const res = createPmSelectRow(label, testId, (v) =>
      this.#patch(kind, { [key]: v } as Partial<Extract<M34cDraft, { readonly kind: K }>>),
    );
    if (options !== undefined && initialValue !== undefined) {
      populateSelect(res.select, options, initialValue);
    }
    return res;
  }

  #fieldCheck<K extends M34cDraft['kind']>(
    kind: K,
    key: keyof Extract<M34cDraft, { readonly kind: K }>,
    label: string,
    checked: boolean,
    testId: string,
  ): { readonly row: HTMLLabelElement; readonly checkbox: HTMLInputElement } {
    const res = createPmCheckboxRow(label, checked, testId, (c) =>
      this.#patch(kind, { [key]: c } as Partial<Extract<M34cDraft, { readonly kind: K }>>),
    );
    return { row: res.row, checkbox: res.input };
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
    const u = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#fieldInput('hole', 'name', 'Name', draft.name, 'pm-input-name', undefined, true);
    const targetRow = this.#fieldSelect('hole', 'targetFeatureId', 'Target Body', 'pm-hole-target');
    const holeKindRow = this.#fieldSelect('hole', 'holeKind', 'Hole Type', 'pm-hole-kind', [
      { value: 'simple', label: 'Simple Drill' },
      { value: 'counterbore', label: 'Counterbore (CBore)' },
      { value: 'countersink', label: 'Countersink (CSink)' },
    ], draft.holeKind);
    const diameterRow = this.#fieldInput('hole', 'diameter', 'Bore Ø', draft.diameter, 'pm-hole-diameter', u);
    const depthRow = this.#fieldInput('hole', 'depth', 'Depth', draft.depth, 'pm-hole-depth', u);
    const throughRow = this.#fieldCheck('hole', 'through', 'Through All', draft.through, 'pm-hole-through');

    const cboreDiaRow = this.#fieldInput('hole', 'cboreDiameter', 'CBore Ø', draft.cboreDiameter, 'pm-hole-cbore-dia', u);
    const cboreDepthRow = this.#fieldInput('hole', 'cboreDepth', 'CBore Depth', draft.cboreDepth, 'pm-hole-cbore-depth', u);
    const cboreGroup = createEl('div', { className: 'pm-subgroup' }, cboreDiaRow.row, cboreDepthRow.row);

    const csinkDiaRow = this.#fieldInput('hole', 'csinkDiameter', 'CSink Ø', draft.csinkDiameter, 'pm-hole-csink-dia', u);
    const csinkAngleRow = this.#fieldInput('hole', 'csinkAngleDeg', 'CSink Angle', draft.csinkAngleDeg, 'pm-hole-csink-angle', '°');
    const csinkGroup = createEl('div', { className: 'pm-subgroup' }, csinkDiaRow.row, csinkAngleRow.row);

    const threadEnabledRow = this.#fieldCheck('hole', 'threadEnabled', 'ISO Metric Thread (M3–M12)', draft.threadEnabled, 'pm-hole-thread-enabled');
    const threadDesignationRow = this.#fieldSelect(
      'hole',
      'threadDesignation',
      'ISO Size',
      'pm-hole-thread-size',
      UI_ISO_METRIC_THREAD_PRESETS.map((p) => ({ value: p.designation, label: p.label })),
      draft.threadDesignation,
    );
    const threadModeRow = this.#fieldSelect('hole', 'threadMode', 'Thread Mode', 'pm-hole-thread-mode', [
      { value: 'cosmetic', label: 'Cosmetic (Tap-Drill + Callout)' },
      { value: 'modeled', label: 'Modeled 3D Helical Thread' },
    ], draft.threadMode);
    const threadOptionsDiv = createEl('div', { className: 'pm-subgroup' }, threadDesignationRow.row, threadModeRow.row);

    const oxRow = this.#fieldInput('hole', 'originX', 'Entry X', draft.originX, 'pm-hole-origin-x', u);
    const oyRow = this.#fieldInput('hole', 'originY', 'Entry Y', draft.originY, 'pm-hole-origin-y', u);
    const ozRow = this.#fieldInput('hole', 'originZ', 'Entry Z', draft.originZ, 'pm-hole-origin-z', u);

    const axisPresetRow = this.#fieldSelect('hole', 'axisPreset', 'Drill Axis', 'pm-hole-axis-preset', [
      { value: '-Z', label: '-Z (Down from Top)' },
      { value: '+Z', label: '+Z (Up from Bottom)' },
      { value: '-Y', label: '-Y (Front to Back)' },
      { value: '+Y', label: '+Y (Back to Front)' },
      { value: '-X', label: '-X (Right to Left)' },
      { value: '+X', label: '+X (Left to Right)' },
      { value: 'custom', label: 'Custom Vector' },
    ], draft.axisPreset);
    const axRow = this.#fieldInput('hole', 'axisX', 'Axis X', draft.axisX, 'pm-hole-axis-x');
    const ayRow = this.#fieldInput('hole', 'axisY', 'Axis Y', draft.axisY, 'pm-hole-axis-y');
    const azRow = this.#fieldInput('hole', 'axisZ', 'Axis Z', draft.axisZ, 'pm-hole-axis-z');
    const customAxisDiv = createEl('div', { className: 'pm-subgroup' }, axRow.row, ayRow.row, azRow.row);

    const droReadoutEl = createEl('div', { className: 'pm-dro-readout', testId: 'pm-hole-dro-readout' });

    this.#host.container.append(
      makeGroup('HOLE FEATURE', nameRow.row, targetRow.row),
      makeGroup('GEOMETRY & ISO THREAD', holeKindRow.row, diameterRow.row, depthRow.row, throughRow.row, cboreGroup, csinkGroup, threadEnabledRow.row, threadOptionsDiv),
      makeGroup('PLACEMENT', oxRow.row, oyRow.row, ozRow.row, axisPresetRow.row, customAxisDiv),
      makeGroup('BRIDGEPORT DRO READOUT (OR-04)', droReadoutEl),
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
    const u = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#fieldInput('draft', 'name', 'Name', draft.name, 'pm-input-name', undefined, true);
    const targetRow = createPmSelectRow('Target Body', 'pm-draft-target', (v) =>
      this.#patch('draft', { targetFeatureId: v, faces: [] }),
    );
    const faceListEl = createEl('div', { className: 'pm-topo-list', testId: 'pm-draft-face-list' });
    const angleRow = this.#fieldInput('draft', 'angleDeg', 'Draft Angle', draft.angleDeg, 'pm-draft-angle', '°');

    const presetBar = createEl(
      'div',
      { className: 'pm-preset-row', testId: 'pm-draft-presets' },
      ...UI_CASTING_DRAFT_PRESETS.map((preset) =>
        createActionButton(preset.label, `pm-draft-preset-${preset.id}`, () => {
          angleRow.input.value = String(preset.angleDeg);
          this.#patch('draft', { angleDeg: String(preset.angleDeg) });
        }, 'pm-preset-btn'),
      ),
    );

    const pullRow = this.#fieldSelect('draft', 'pullPreset', 'Pull Dir', 'pm-draft-pull', [
      { value: '+Z', label: '+Z (Top Pull)' },
      { value: '-Z', label: '-Z (Bottom Pull)' },
      { value: '+Y', label: '+Y' },
      { value: '-Y', label: '-Y' },
      { value: '+X', label: '+X' },
      { value: '-X', label: '-X' },
      { value: 'custom', label: 'Custom Vector' },
    ], draft.pullPreset);
    const pxRow = this.#fieldInput('draft', 'pullX', 'Pull X', draft.pullX, 'pm-draft-pull-x');
    const pyRow = this.#fieldInput('draft', 'pullY', 'Pull Y', draft.pullY, 'pm-draft-pull-y');
    const pzRow = this.#fieldInput('draft', 'pullZ', 'Pull Z', draft.pullZ, 'pm-draft-pull-z');
    const customPullDiv = createEl('div', { className: 'pm-subgroup' }, pxRow.row, pyRow.row, pzRow.row);

    const neutralRow = this.#fieldSelect('draft', 'neutralPlaneChoice', 'Neutral Plane', 'pm-draft-neutral-plane');
    const neutralZRow = this.#fieldInput('draft', 'neutralOriginZ', 'Neutral Z', draft.neutralOriginZ, 'pm-draft-neutral-z', u);

    this.#host.container.append(
      makeGroup('DRAFT FEATURE (OR-03)', nameRow.row, targetRow.row),
      makeGroup('FACES TO DRAFT (CLICK IN 3D)', faceListEl),
      makeGroup('ANGLE & DEMOLD DIRECTION', angleRow.row, presetBar, pullRow.row, customPullDiv, neutralRow.row, neutralZRow.row),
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
    const u = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#fieldInput('rib', 'name', 'Name', draft.name, 'pm-input-name', undefined, true);
    const targetRow = this.#fieldSelect('rib', 'targetFeatureId', 'Target Body', 'pm-rib-target');
    const sketchRow = this.#fieldSelect('rib', 'sketchFeatureId', 'Sketch Profile', 'pm-rib-sketch');
    const thicknessRow = this.#fieldInput('rib', 'thickness', 'Thickness', draft.thickness, 'pm-rib-thickness', u);
    const depthRow = this.#fieldInput('rib', 'depth', 'Depth (opt)', draft.depth, 'pm-rib-depth', u);
    const sideRow = this.#fieldSelect('rib', 'sideMode', 'Thickness Side', 'pm-rib-side', [
      { value: 'both', label: 'Both Sides (Symmetric)' },
      { value: 'left', label: 'Left Side' },
      { value: 'right', label: 'Right Side' },
    ], draft.sideMode);
    const dirRow = this.#fieldSelect('rib', 'directionMode', 'Direction', 'pm-rib-direction', [
      { value: 'normal', label: 'Normal to Sketch Plane' },
      { value: 'parallel', label: 'Parallel (Web Stiffener)' },
    ], draft.directionMode);
    const flipRow = this.#fieldCheck('rib', 'flipDirection', 'Flip Direction', draft.flipDirection, 'pm-rib-flip');

    this.#host.container.append(
      makeGroup('RIB FEATURE', nameRow.row, targetRow.row, sketchRow.row),
      makeGroup('WALL & DIRECTION', thicknessRow.row, depthRow.row, sideRow.row, dirRow.row, flipRow.row),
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
    const u = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#fieldInput('splitBody', 'name', 'Name', draft.name, 'pm-input-name', undefined, true);
    const targetRow = this.#fieldSelect('splitBody', 'targetFeatureId', 'Target Body', 'pm-split-target');
    const planeRow = this.#fieldSelect('splitBody', 'planeChoice', 'Split Plane', 'pm-split-plane');
    const oxRow = this.#fieldInput('splitBody', 'explicitOriginX', 'Origin X', draft.explicitOriginX, 'pm-split-ox', u);
    const oyRow = this.#fieldInput('splitBody', 'explicitOriginY', 'Origin Y', draft.explicitOriginY, 'pm-split-oy', u);
    const ozRow = this.#fieldInput('splitBody', 'explicitOriginZ', 'Origin Z', draft.explicitOriginZ, 'pm-split-oz', u);
    const nxRow = this.#fieldInput('splitBody', 'explicitNormalX', 'Normal X', draft.explicitNormalX, 'pm-split-nx');
    const nyRow = this.#fieldInput('splitBody', 'explicitNormalY', 'Normal Y', draft.explicitNormalY, 'pm-split-ny');
    const nzRow = this.#fieldInput('splitBody', 'explicitNormalZ', 'Normal Z', draft.explicitNormalZ, 'pm-split-nz');
    const explicitDiv = createEl('div', { className: 'pm-subgroup' }, oxRow.row, oyRow.row, ozRow.row, nxRow.row, nyRow.row, nzRow.row);

    const keepRow = this.#fieldSelect('splitBody', 'keepSides', 'Keep Sides', 'pm-split-keep', [
      { value: 'both', label: 'Both Fragments' },
      { value: 'positive', label: 'Positive Side (+Normal)' },
      { value: 'negative', label: 'Negative Side (-Normal)' },
    ], draft.keepSides);

    this.#host.container.append(
      makeGroup('SPLIT BODY', nameRow.row, targetRow.row),
      makeGroup('SPLITTING PLANE', planeRow.row, explicitDiv, keepRow.row),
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
    const u = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#fieldInput('scaleBody', 'name', 'Name', draft.name, 'pm-input-name', undefined, true);
    const targetRow = this.#fieldSelect('scaleBody', 'targetFeatureId', 'Target Body', 'pm-scale-target');
    const factorRow = this.#fieldInput('scaleBody', 'factor', 'Scale Factor', draft.factor, 'pm-scale-factor', '×');
    const shrinkHintEl = createEl('div', {
      className: 'pm-subhint',
      text: 'Nominal 1:1 scale. Alloy buttons apply uncalibrated reference defaults.',
      testId: 'pm-scale-preset-note',
    });
    const shrinkPresetBar = createEl(
      'div',
      { className: 'pm-preset-row', testId: 'pm-scale-presets' },
      ...UI_SCALE_QUICK_PRESETS.map((preset) =>
        createActionButton(preset.shortLabel, `pm-scale-preset-${preset.id}`, () => {
          factorRow.input.value = String(preset.scaleFactor);
          shrinkHintEl.textContent =
            preset.source === 'reference-default'
              ? `${preset.shortLabel}: ${REFERENCE_DEFAULT_SHRINK_WARNING}`
              : 'Nominal 1:1 scale (no casting shrink compensation).';
          this.#patch('scaleBody', { factor: String(preset.scaleFactor) });
        }, 'pm-preset-btn'),
      ),
    );
    const anchorRow = this.#fieldSelect('scaleBody', 'anchorMode', 'Scale Center', 'pm-scale-anchor', [
      { value: 'centroid', label: 'Body Centroid' },
      { value: 'origin', label: 'World Origin (0,0,0)' },
      { value: 'custom', label: 'Custom Point' },
    ], draft.anchorMode);
    const axRow = this.#fieldInput('scaleBody', 'anchorX', 'Anchor X', draft.anchorX, 'pm-scale-ax', u);
    const ayRow = this.#fieldInput('scaleBody', 'anchorY', 'Anchor Y', draft.anchorY, 'pm-scale-ay', u);
    const azRow = this.#fieldInput('scaleBody', 'anchorZ', 'Anchor Z', draft.anchorZ, 'pm-scale-az', u);
    const customAnchorDiv = createEl('div', { className: 'pm-subgroup' }, axRow.row, ayRow.row, azRow.row);

    this.#host.container.append(
      makeGroup('SCALE BODY', nameRow.row, targetRow.row),
      makeGroup('UNIFORM SCALE', factorRow.row, shrinkPresetBar, shrinkHintEl, anchorRow.row, customAnchorDiv),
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
    const u = displayUnitLabel(this.#host.getDisplayUnit());
    const nameRow = this.#fieldInput('moveCopyBody', 'name', 'Name', draft.name, 'pm-input-name', undefined, true);
    const targetRow = this.#fieldSelect('moveCopyBody', 'targetFeatureId', 'Target Body', 'pm-movecopy-target');
    const dxRow = this.#fieldInput('moveCopyBody', 'dx', 'Delta X', draft.dx, 'pm-movecopy-dx', u);
    const dyRow = this.#fieldInput('moveCopyBody', 'dy', 'Delta Y', draft.dy, 'pm-movecopy-dy', u);
    const dzRow = this.#fieldInput('moveCopyBody', 'dz', 'Delta Z', draft.dz, 'pm-movecopy-dz', u);
    const rxRow = this.#fieldInput('moveCopyBody', 'rxDeg', 'Rot X', draft.rxDeg, 'pm-movecopy-rx', '°');
    const ryRow = this.#fieldInput('moveCopyBody', 'ryDeg', 'Rot Y', draft.ryDeg, 'pm-movecopy-ry', '°');
    const rzRow = this.#fieldInput('moveCopyBody', 'rzDeg', 'Rot Z', draft.rzDeg, 'pm-movecopy-rz', '°');
    const copyRow = this.#fieldCheck('moveCopyBody', 'copy', 'Create Copy (keep original)', draft.copy, 'pm-movecopy-copy');

    this.#host.container.append(
      makeGroup('MOVE / COPY BODY', nameRow.row, targetRow.row, copyRow.row),
      makeGroup('TRANSLATION', dxRow.row, dyRow.row, dzRow.row),
      makeGroup('EULER ROTATION', rxRow.row, ryRow.row, rzRow.row),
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
