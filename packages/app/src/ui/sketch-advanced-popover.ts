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

    const closeBtn = createEl('button', {
      className: 'sketch-adv-close',
      text: '×',
      title: 'Close Advanced Sketch Tools (Esc)',
      testId: 'sketch-advanced-close-btn',
      attrs: { type: 'button', 'aria-label': 'Close Advanced Sketch Tools' },
    });
    closeBtn.addEventListener('click', () => callbacks.onClose());

    const header = createEl(
      'div',
      { className: 'sketch-adv-header' },
      createEl('span', { className: 'sketch-adv-title', text: 'ADVANCED SKETCH TOOLS (M3.4a)' }),
      closeBtn,
    );

    const makeToolBtn = (tool: SketchToolId, label: string, title: string): HTMLButtonElement => {
      const btn = createEl('button', {
        className: 'sketch-adv-btn',
        text: label,
        title,
        testId: `sketch-tool-${tool}`,
        attrs: { type: 'button' },
      });
      btn.addEventListener('click', () => {
        callbacks.onSelectTool(tool);
        callbacks.onClose();
      });
      this.#toolButtons.set(tool, btn);
      return btn;
    };

    const makeActionBtn = (
      label: string,
      testId: string,
      title: string,
      onClick: () => void,
    ): HTMLButtonElement => {
      const btn = createEl('button', {
        className: 'sketch-adv-btn sketch-adv-btn-accent',
        text: label,
        title,
        testId,
        attrs: { type: 'button' },
      });
      btn.addEventListener('click', onClick);
      return btn;
    };

    const makeNumInput = (
      testId: string,
      value: string,
      ariaLabel: string,
      step = 'any',
    ): HTMLInputElement =>
      createEl('input', {
        className: 'sketch-adv-input',
        testId,
        attrs: {
          type: 'number',
          step,
          value,
          'aria-label': ariaLabel,
        },
      });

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

    this.#polygonModeSelect = createEl(
      'select',
      {
        className: 'sketch-adv-select',
        testId: 'sketch-polygon-mode',
        attrs: { 'aria-label': 'Polygon radius mode' },
      },
      createEl('option', { text: 'Inscribed', attrs: { value: 'inscribed' } }),
      createEl('option', { text: 'Circumscribed', attrs: { value: 'circumscribed' } }),
    );
    const syncPolygon = (): void => {
      const sides = Number(this.#polygonSidesInput.value);
      const mode = this.#polygonModeSelect.value as RegularPolygonMode;
      callbacks.onChangePolygonOptions(sides, mode);
    };
    this.#polygonSidesInput.addEventListener('change', syncPolygon);
    this.#polygonModeSelect.addEventListener('change', syncPolygon);

    const createSection = createEl(
      'div',
      { className: 'sketch-adv-section' },
      createEl('div', { className: 'sketch-adv-section-label', text: 'CREATE+' }),
      createEl(
        'div',
        { className: 'sketch-adv-btn-row' },
        ellipseBtn,
        straightSlotBtn,
        arcSlotBtn,
        polygonBtn,
      ),
      createEl(
        'div',
        { className: 'sketch-adv-param-row' },
        createEl('span', { className: 'sketch-adv-param-label', text: 'Sides' }),
        this.#polygonSidesInput,
        this.#polygonModeSelect,
      ),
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

    const modifySection = createEl(
      'div',
      { className: 'sketch-adv-section' },
      createEl('div', { className: 'sketch-adv-section-label', text: 'MODIFY' }),
      createEl(
        'div',
        { className: 'sketch-adv-btn-row' },
        trimBtn,
        extendBtn,
        filletToolBtn,
        this.#mirrorApplyBtn,
      ),
      createEl(
        'div',
        { className: 'sketch-adv-param-row' },
        createEl('span', { className: 'sketch-adv-param-label', text: 'R' }),
        this.#filletRadiusInput,
        this.#filletApplyBtn,
        createEl('span', { className: 'sketch-adv-param-label', text: 'Off' }),
        this.#offsetDistanceInput,
        this.#offsetApplyBtn,
      ),
      createEl(
        'div',
        { className: 'sketch-adv-param-row' },
        createEl('span', { className: 'sketch-adv-param-label', text: 'N' }),
        this.#linCountInput,
        createEl('span', { className: 'sketch-adv-param-label', text: 'Sp' }),
        this.#linSpacingInput,
        createEl('span', { className: 'sketch-adv-param-label', text: 'Dir' }),
        this.#linDxInput,
        this.#linDyInput,
        this.#linApplyBtn,
      ),
      createEl(
        'div',
        { className: 'sketch-adv-param-row' },
        createEl('span', { className: 'sketch-adv-param-label', text: 'N' }),
        this.#circCountInput,
        createEl('span', { className: 'sketch-adv-param-label', text: 'C' }),
        this.#circCxInput,
        this.#circCyInput,
        this.#circApplyBtn,
      ),
    );

    // Section 3: PROJECT 3D & VECTOR TEXT
    this.#projectSourceSelect = createEl('select', {
      className: 'sketch-adv-select',
      testId: 'sketch-project-source',
      attrs: { 'aria-label': 'Source solid for 3D edge projection' },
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
    this.#textModeSelect = createEl(
      'select',
      {
        className: 'sketch-adv-select',
        testId: 'sketch-text-mode',
        attrs: { 'aria-label': 'Sketch text mode' },
      },
      createEl('option', { text: 'Outline', attrs: { value: 'outline' } }),
      createEl('option', { text: 'Stroke', attrs: { value: 'stroke' } }),
    );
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

    const projectTextSection = createEl(
      'div',
      { className: 'sketch-adv-section' },
      createEl('div', { className: 'sketch-adv-section-label', text: 'PROJECT & TEXT' }),
      createEl(
        'div',
        { className: 'sketch-adv-param-row' },
        this.#projectSourceSelect,
        this.#projectApplyBtn,
      ),
      createEl(
        'div',
        { className: 'sketch-adv-param-row' },
        this.#textInput,
        createEl('span', { className: 'sketch-adv-param-label', text: 'H' }),
        this.#textHeightInput,
        this.#textModeSelect,
      ),
      createEl(
        'div',
        { className: 'sketch-adv-param-row' },
        createEl('span', { className: 'sketch-adv-param-label', text: 'X' }),
        this.#textOriginXInput,
        createEl('span', { className: 'sketch-adv-param-label', text: 'Y' }),
        this.#textOriginYInput,
        this.#textApplyBtn,
      ),
    );

    // Section 4: CONSTRAINTS+
    this.#symmetricBtn = createEl('button', {
      className: 'sketch-adv-btn',
      text: '⇄ Symmetric',
      title: 'Symmetric constraint (select 2 points + 1 mirror line)',
      testId: 'sketch-constraint-symmetric',
      attrs: { type: 'button' },
    });
    this.#symmetricBtn.addEventListener('click', () => callbacks.onApplyConstraint('symmetric'));

    this.#collinearBtn = createEl('button', {
      className: 'sketch-adv-btn',
      text: '═ Collinear',
      title: 'Collinear constraint (select 2 lines)',
      testId: 'sketch-constraint-collinear',
      attrs: { type: 'button' },
    });
    this.#collinearBtn.addEventListener('click', () => callbacks.onApplyConstraint('collinear'));

    const constraintsSection = createEl(
      'div',
      { className: 'sketch-adv-section' },
      createEl('div', { className: 'sketch-adv-section-label', text: 'CONSTRAINTS+' }),
      createEl(
        'div',
        { className: 'sketch-adv-btn-row' },
        this.#symmetricBtn,
        this.#collinearBtn,
      ),
    );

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
      this.#projectSourceSelect.replaceChildren();
      if (solidFeatures.length === 0) {
        this.#projectSourceSelect.append(
          createEl('option', { text: 'No solid body', attrs: { value: '' } }),
        );
      } else {
        for (const f of solidFeatures) {
          this.#projectSourceSelect.append(
            createEl('option', { text: f.name, attrs: { value: f.id } }),
          );
        }
        if (solidFeatures.some((f) => f.id === prev)) {
          this.#projectSourceSelect.value = prev;
        } else {
          this.#projectSourceSelect.value = solidFeatures[solidFeatures.length - 1]!.id;
        }
      }
    }
    this.#projectApplyBtn.disabled = !editing || solidFeatures.length === 0;
  }
}
