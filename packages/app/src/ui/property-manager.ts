import { createEl, createIcon } from './dom.js';
import type { LeftPanelMode, PrimitiveDraft } from './state.js';

export interface PropertyManagerCallbacks {
  readonly onDraftChange: (draft: PrimitiveDraft) => void;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

type DraftFieldKey =
  | 'name'
  | 'width'
  | 'depth'
  | 'height'
  | 'radius'
  | 'originX'
  | 'originY'
  | 'originZ';

function kindLabel(kind: PrimitiveDraft['kind']): string {
  switch (kind) {
    case 'box':
      return 'Box';
    case 'cylinder':
      return 'Cylinder';
    case 'sphere':
      return 'Sphere';
  }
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
  #currentDraft: PrimitiveDraft | null = null;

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

  #updateField(key: DraftFieldKey, value: string): void {
    if (this.#currentDraft === null) {
      return;
    }
    const nextDraft = { ...this.#currentDraft, [key]: value } as PrimitiveDraft;
    this.#currentDraft = nextDraft;
    this.#callbacks.onDraftChange(nextDraft);
  }

  #buildInputRow(
    label: string,
    key: DraftFieldKey,
    value: string,
    testId: string,
    unit?: string,
    isText = false,
  ): HTMLLabelElement {
    const input = createEl('input', {
      className: 'pm-input',
      testId,
      attrs: isText
        ? { type: 'text', autocomplete: 'off' }
        : { type: 'number', step: 'any', inputmode: 'decimal' },
    });
    input.value = value;
    input.addEventListener('input', () => {
      this.#updateField(key, input.value);
    });

    const control = createEl('div', { className: 'pm-input-wrap' }, input);
    if (unit !== undefined) {
      control.append(createEl('span', { className: 'pm-unit', text: unit }));
    }

    return createEl(
      'label',
      { className: 'pm-field' },
      createEl('span', { className: 'pm-field-label', text: label }),
      control,
    );
  }

  #buildFields(draft: PrimitiveDraft): void {
    this.#fieldsContainer.replaceChildren();

    const identityGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'FEATURE' }),
      this.#buildInputRow('Name', 'name', draft.name, 'pm-input-name', undefined, true),
    );

    const dimsGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'DIMENSIONS' }),
    );

    switch (draft.kind) {
      case 'box':
        dimsGroup.append(
          this.#buildInputRow('Width (X)', 'width', draft.width, 'pm-input-width', 'mm'),
          this.#buildInputRow('Depth (Y)', 'depth', draft.depth, 'pm-input-depth', 'mm'),
          this.#buildInputRow('Height (Z)', 'height', draft.height, 'pm-input-height', 'mm'),
        );
        break;
      case 'cylinder':
        dimsGroup.append(
          this.#buildInputRow('Radius', 'radius', draft.radius, 'pm-input-radius', 'mm'),
          this.#buildInputRow('Height (Z)', 'height', draft.height, 'pm-input-height', 'mm'),
        );
        break;
      case 'sphere':
        dimsGroup.append(
          this.#buildInputRow('Radius', 'radius', draft.radius, 'pm-input-radius', 'mm'),
        );
        break;
    }

    const originGroup = createEl(
      'fieldset',
      { className: 'pm-group' },
      createEl('legend', { className: 'pm-group-title', text: 'ORIGIN / POSITION' }),
      this.#buildInputRow('Origin X', 'originX', draft.originX, 'pm-input-origin-x', 'mm'),
      this.#buildInputRow('Origin Y', 'originY', draft.originY, 'pm-input-origin-y', 'mm'),
      this.#buildInputRow('Origin Z', 'originZ', draft.originZ, 'pm-input-origin-z', 'mm'),
    );

    this.#fieldsContainer.append(identityGroup, dimsGroup, originGroup);
  }

  render(panel: LeftPanelMode, busy: boolean): void {
    if (panel.kind !== 'property-manager') {
      this.#activeSessionKey = null;
      this.#currentDraft = null;
      return;
    }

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
  }
}
