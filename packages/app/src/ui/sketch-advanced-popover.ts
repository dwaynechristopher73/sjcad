import type {
  FeatureId,
  RegularPolygonMode,
} from '@sjcad/kernel';
import type { SketchVectorTextMode } from '@sjcad/kernel/sketch-project-text';
import type {
  GeometricConstraintKind,
  SketchToolId,
} from '../sketch/sketch-session.js';
import { createEl } from './dom.js';
import {
  createActionButton,
  createNumberField,
  createSelectField,
  populateSelectOptions,
} from './panel-helpers.js';
import type { WorkbenchState } from './state.js';

export interface SketchAdvancedPopoverCallbacks {
  readonly onClose: () => void;
  readonly onSelectTool: (tool: SketchToolId) => void;
  readonly onChangePolygonOptions: (sides: number, mode: RegularPolygonMode) => void;
  readonly onChangeFilletRadius: (radiusMm: number) => void;
  readonly onApplyFillet: (radiusMm: number) => void;
  readonly onApplyOffset: (distanceMm: number) => void;
  readonly onApplyMirror: () => void;
  readonly onApplyLinearPattern: (params: {
    readonly count: number;
    readonly spacingMm: number;
    readonly dx: number;
    readonly dy: number;
  }) => void;
  readonly onApplyCircularPattern: (params: {
    readonly count: number;
    readonly cx: number;
    readonly cy: number;
  }) => void;
  readonly onProjectBodyEdges: (featureId: FeatureId | null) => void;
  readonly onAddVectorText: (params: {
    readonly text: string;
    readonly heightMm: number;
    readonly originX: number;
    readonly originY: number;
    readonly mode: SketchVectorTextMode;
  }) => void;
  readonly onApplyConstraint: (kind: GeometricConstraintKind) => void;
  readonly canApplyConstraint: (kind: GeometricConstraintKind) => boolean;
}

const POINTER_TOOLS: readonly SketchToolId[] = [
  'ellipse',
  'straightSlot',
  'arcSlot',
  'regularPolygon',
  'trim',
  'extend',
  'fillet',
];

export class SketchAdvancedPopover {
  readonly element: HTMLDivElement;
  readonly #callbacks: SketchAdvancedPopoverCallbacks;
  readonly #toolButtons = new Map<SketchToolId, HTMLButtonElement>();
  readonly #polygonSidesInput: HTMLInputElement;
  readonly #polygonModeSelect: HTMLSelectElement;
  readonly #filletRadiusInput: HTMLInputElement;
  readonly #filletApplyBtn: HTMLButtonElement;
  readonly #offsetDistanceInput: HTMLInputElement;
  readonly #offsetApplyBtn: HTMLButtonElement;
  readonly #mirrorApplyBtn: HTMLButtonElement;
  readonly #linCountInput: HTMLInputElement;
  readonly #linSpacingInput: HTMLInputElement;
  readonly #linDxInput: HTMLInputElement;
  readonly #linDyInput: HTMLInputElement;
  readonly #linApplyBtn: HTMLButtonElement;
  readonly #circCountInput: HTMLInputElement;
  readonly #circCxInput: HTMLInputElement;
  readonly #circCyInput: HTMLInputElement;
  readonly #circApplyBtn: HTMLButtonElement;
  readonly #projectSourceSelect: HTMLSelectElement;
  readonly #projectApplyBtn: HTMLButtonElement;
  readonly #textInput: HTMLInputElement;
  readonly #textHeightInput: HTMLInputElement;
  readonly #textOriginXInput: HTMLInputElement;
  readonly #textOriginYInput: HTMLInputElement;
  readonly #textModeSelect: HTMLSelectElement;
  readonly #textApplyBtn: HTMLButtonElement;
  readonly #symmetricBtn: HTMLButtonElement;
  readonly #collinearBtn: HTMLButtonElement;

  #open = false;
  #lastSolidOptionKey = '';

  constructor(callbacks: SketchAdvancedPopoverCallbacks) {
    this.#callbacks = callbacks;

    const closeBtn = createActionButton(
      '×',
      'sketch-advanced-close-btn',
      () => callbacks.onClose(),
      'sketch-adv-close',
      'Close Advanced Sketch Tools (Esc)',
    );
    closeBtn.setAttribute('aria-label', 'Close Advanced Sketch Tools');

    const header = createEl(
      'div',
      { className: 'sketch-adv-header' },
      createEl('span', { className: 'sketch-adv-title', text: 'ADVANCED SKETCH TOOLS' }),
      closeBtn,
    );

    const makeToolBtn = (tool: SketchToolId, label: string, title: string): HTMLButtonElement => {
      const btn = createActionButton(
        label,
        `sketch-tool-${tool}`,
        () => {
          callbacks.onSelectTool(tool);
          callbacks.onClose();
        },
        'sketch-adv-btn',
        title,
      );
      this.#toolButtons.set(tool, btn);
      return btn;
    };

    const makeActionBtn = (
      label: string,
      testId: string,
      title: string,
      onClick: () => void,
    ): HTMLButtonElement =>
      createActionButton(label, testId, onClick, 'sketch-adv-btn sketch-adv-btn-accent', title);

    const makeNumInput = (
      testId: string,
      value: string,
      ariaLabel: string,
      step = 'any',
    ): HTMLInputElement =>
      createNumberField({
        testId,
        ariaLabel,
        value: Number(value),
        step,
        className: 'sketch-adv-input',
      });
    const lbl = (text: string) => createEl('span', { className: 'sketch-adv-param-label', text });
    const paramRow = (...children: readonly (Node | string | null | undefined)[]) =>
      createEl('div', { className: 'sketch-adv-param-row' }, ...children);
    const btnRow = (...children: readonly (Node | string | null | undefined)[]) =>
      createEl('div', { className: 'sketch-adv-btn-row' }, ...children);
    const section = (title: string, ...children: readonly (Node | string | null | undefined)[]) =>
      createEl(
        'div',
        { className: 'sketch-adv-section' },
        createEl('div', { className: 'sketch-adv-section-label', text: title }),
        ...children,
      );

    // Section 1: CREATE+
    const ellipseBtn = makeToolBtn(
      'ellipse',
      'Ellipse',
      '3-click Ellipse: center -> major axis -> minor axis',
    );
    const straightSlotBtn = makeToolBtn(
      'straightSlot',
      'Straight Slot',
      '3-click Straight Slot: center 1 -> center 2 -> width',
    );
    const arcSlotBtn = makeToolBtn(
      'arcSlot',
      'Arc Slot',
      '3-click Arc Slot: arc center -> start -> end',
    );
    const polygonBtn = makeToolBtn(
      'regularPolygon',
      'Polygon',
      '2-click Regular Polygon: center -> radius',
    );

    this.#polygonSidesInput = makeNumInput('sketch-polygon-sides', '6', 'Polygon sides', '1');
    this.#polygonSidesInput.min = '3';
    this.#polygonSidesInput.max = '64';

    this.#polygonModeSelect = createSelectField({
      testId: 'sketch-polygon-mode',
      ariaLabel: 'Polygon radius mode',
      className: 'sketch-adv-select',
      items: [
        { value: 'inscribed', label: 'Inscribed' },
        { value: 'circumscribed', label: 'Circumscribed' },
      ],
    });
    const syncPolygon = (): void => {
      callbacks.onChangePolygonOptions(
        Number(this.#polygonSidesInput.value),
        this.#polygonModeSelect.value as RegularPolygonMode,
      );
    };
    this.#polygonSidesInput.addEventListener('change', syncPolygon);
    this.#polygonModeSelect.addEventListener('change', syncPolygon);

    const createSection = section(
      'CREATE+',
      btnRow(ellipseBtn, straightSlotBtn, arcSlotBtn, polygonBtn),
      paramRow(lbl('Sides'), this.#polygonSidesInput, this.#polygonModeSelect),
    );

    // Section 2: MODIFY
    const trimBtn = makeToolBtn('trim', 'Trim', 'Click entity segment to trim at nearest intersections');
    const extendBtn = makeToolBtn('extend', 'Extend', 'Click line/arc near endpoint to extend to nearest boundary');
    const filletToolBtn = makeToolBtn('fillet', 'Fillet Tool', 'Click 2 lines sharing a corner to fillet');

    this.#filletRadiusInput = makeNumInput('sketch-fillet-radius', '3', 'Fillet radius mm');
    this.#filletRadiusInput.addEventListener('change', () => {
      callbacks.onChangeFilletRadius(Number(this.#filletRadiusInput.value));
    });
    this.#filletApplyBtn = makeActionBtn(
      'Fillet Sel.',
      'sketch-fillet-apply-btn',
      'Apply corner fillet to 2 selected lines',
      () => callbacks.onApplyFillet(Number(this.#filletRadiusInput.value)),
    );

    this.#offsetDistanceInput = makeNumInput('sketch-offset-distance', '3', 'Offset distance mm');
    this.#offsetApplyBtn = makeActionBtn(
      'Offset',
      'sketch-offset-apply-btn',
      'Offset selected sketch entities by distance (mm)',
      () => callbacks.onApplyOffset(Number(this.#offsetDistanceInput.value)),
    );

    this.#mirrorApplyBtn = makeActionBtn(
      'Mirror',
      'sketch-mirror-apply-btn',
      'Mirror selected entities across selected construction line (or last selected line)',
      () => callbacks.onApplyMirror(),
    );

    this.#linCountInput = makeNumInput('sketch-linear-pattern-count', '3', 'Linear pattern count', '1');
    this.#linSpacingInput = makeNumInput('sketch-linear-pattern-spacing', '15', 'Linear pattern spacing mm');
    this.#linDxInput = makeNumInput('sketch-linear-pattern-dx', '1', 'Linear pattern direction X');
    this.#linDyInput = makeNumInput('sketch-linear-pattern-dy', '0', 'Linear pattern direction Y');
    this.#linApplyBtn = makeActionBtn(
      'Lin. Pattern',
      'sketch-linear-pattern-apply-btn',
      'Linear pattern selected entities',
      () =>
        callbacks.onApplyLinearPattern({
          count: Number(this.#linCountInput.value),
          spacingMm: Number(this.#linSpacingInput.value),
          dx: Number(this.#linDxInput.value),
          dy: Number(this.#linDyInput.value),
        }),
    );

    this.#circCountInput = makeNumInput('sketch-circular-pattern-count', '4', 'Circular pattern count', '1');
    this.#circCxInput = makeNumInput('sketch-circular-pattern-cx', '0', 'Circular pattern center X');
    this.#circCyInput = makeNumInput('sketch-circular-pattern-cy', '0', 'Circular pattern center Y');
    this.#circApplyBtn = makeActionBtn(
      'Circ. Pattern',
      'sketch-circular-pattern-apply-btn',
      'Circular pattern selected entities around (Cx, Cy)',
      () =>
        callbacks.onApplyCircularPattern({
          count: Number(this.#circCountInput.value),
          cx: Number(this.#circCxInput.value),
          cy: Number(this.#circCyInput.value),
        }),
    );

    const modifySection = section(
      'MODIFY',
      btnRow(trimBtn, extendBtn, filletToolBtn, this.#mirrorApplyBtn),
      paramRow(lbl('R'), this.#filletRadiusInput, this.#filletApplyBtn, lbl('Off'), this.#offsetDistanceInput, this.#offsetApplyBtn),
      paramRow(lbl('N'), this.#linCountInput, lbl('Sp'), this.#linSpacingInput, lbl('Dir'), this.#linDxInput, this.#linDyInput, this.#linApplyBtn),
      paramRow(lbl('N'), this.#circCountInput, lbl('C'), this.#circCxInput, this.#circCyInput, this.#circApplyBtn),
    );

    // Section 3: PROJECT 3D & VECTOR TEXT
    this.#projectSourceSelect = createSelectField({
      testId: 'sketch-project-source',
      ariaLabel: 'Source solid for 3D edge projection',
      className: 'sketch-adv-select',
      items: [],
    });
    this.#projectApplyBtn = makeActionBtn(
      'Project 3D',
      'sketch-tool-project',
      'Project edges of selected solid body orthogonally onto the sketch plane',
      () => {
        const val = this.#projectSourceSelect.value;
        callbacks.onProjectBodyEdges(val.length > 0 ? val : null);
      },
    );

    this.#textInput = createEl('input', {
      className: 'sketch-adv-input sketch-adv-input-text',
      testId: 'sketch-text-input',
      attrs: {
        type: 'text',
        value: 'SJ',
        placeholder: 'Text',
        'aria-label': 'Sketch text content',
      },
    });
    this.#textHeightInput = makeNumInput('sketch-text-height', '10', 'Text height mm');
    this.#textOriginXInput = makeNumInput('sketch-text-origin-x', '0', 'Text origin X mm');
    this.#textOriginYInput = makeNumInput('sketch-text-origin-y', '0', 'Text origin Y mm');
    this.#textModeSelect = createSelectField({
      testId: 'sketch-text-mode',
      ariaLabel: 'Sketch text mode',
      className: 'sketch-adv-select',
      items: [
        { value: 'outline', label: 'Outline' },
        { value: 'stroke', label: 'Stroke' },
      ],
    });
    this.#textApplyBtn = makeActionBtn(
      'Add Text',
      'sketch-text-apply-btn',
      'Insert vector text into active sketch',
      () =>
        callbacks.onAddVectorText({
          text: this.#textInput.value,
          heightMm: Number(this.#textHeightInput.value),
          originX: Number(this.#textOriginXInput.value),
          originY: Number(this.#textOriginYInput.value),
          mode: this.#textModeSelect.value as SketchVectorTextMode,
        }),
    );

    const projectTextSection = section(
      'PROJECT & TEXT',
      paramRow(this.#projectSourceSelect, this.#projectApplyBtn),
      paramRow(this.#textInput, lbl('H'), this.#textHeightInput, this.#textModeSelect),
      paramRow(lbl('X'), this.#textOriginXInput, lbl('Y'), this.#textOriginYInput, this.#textApplyBtn),
    );

    // Section 4: CONSTRAINTS+
    this.#symmetricBtn = createActionButton(
      '⇄ Symmetric',
      'sketch-constraint-symmetric',
      () => callbacks.onApplyConstraint('symmetric'),
      'sketch-adv-btn',
      'Symmetric constraint (select 2 points + 1 mirror line)',
    );
    this.#collinearBtn = createActionButton(
      '═ Collinear',
      'sketch-constraint-collinear',
      () => callbacks.onApplyConstraint('collinear'),
      'sketch-adv-btn',
      'Collinear constraint (select 2 lines)',
    );

    const constraintsSection = section('CONSTRAINTS+', btnRow(this.#symmetricBtn, this.#collinearBtn));

    this.element = createEl(
      'div',
      {
        className: 'sketch-advanced-popover',
        testId: 'sketch-advanced-popover',
      },
      header,
      createSection,
      modifySection,
      projectTextSection,
      constraintsSection,
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
    });
  }

  isOpen(): boolean {
    return this.#open;
  }

  setOpen(open: boolean): void {
    this.#open = open;
    this.element.hidden = !open;
  }

  render(state: WorkbenchState): void {
    const editing = state.sketchMode === 'editing';
    if (!editing && this.#open) {
      this.#open = false;
    }
    this.element.hidden = !this.#open || !editing;

    const snap = state.sketchSnapshot;
    for (const tool of POINTER_TOOLS) {
      const btn = this.#toolButtons.get(tool);
      if (btn !== undefined) {
        btn.disabled = !editing;
        const active = editing && snap?.activeTool === tool;
        btn.classList.toggle('active', active);
        btn.dataset['active'] = String(active);
      }
    }

    this.#filletApplyBtn.disabled = !editing;
    this.#offsetApplyBtn.disabled = !editing;
    this.#mirrorApplyBtn.disabled = !editing;
    this.#linApplyBtn.disabled = !editing;
    this.#circApplyBtn.disabled = !editing;
    this.#textApplyBtn.disabled = !editing;
    this.#symmetricBtn.disabled = !editing || !this.#callbacks.canApplyConstraint('symmetric');
    this.#collinearBtn.disabled = !editing || !this.#callbacks.canApplyConstraint('collinear');

    // Sync visible solid features for 3D-Edge Project source selector
    const solidFeatures = (state.evaluation?.features ?? []).filter(
      (f) =>
        f.mesh !== null &&
        f.visible &&
        !f.suppressed &&
        !f.suppressedByDependency &&
        !f.rolledBack,
    );
    const optionKey = solidFeatures.map((f) => `${f.id}:${f.name}`).join('|');
    if (optionKey !== this.#lastSolidOptionKey) {
      this.#lastSolidOptionKey = optionKey;
      const prev = this.#projectSourceSelect.value;
      const opts =
        solidFeatures.length === 0
          ? [{ value: '', label: 'No solid body' }]
          : solidFeatures.map((f) => ({ value: f.id, label: f.name }));
      const nextVal =
        solidFeatures.length === 0
          ? ''
          : solidFeatures.some((f) => f.id === prev)
            ? prev
            : solidFeatures[solidFeatures.length - 1]!.id;
      populateSelectOptions(this.#projectSourceSelect, opts, nextVal);
    }
    this.#projectApplyBtn.disabled = !editing || solidFeatures.length === 0;
  }
}
