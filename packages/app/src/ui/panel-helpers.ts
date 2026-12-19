/**
 * Compact shared DOM panel builders & draft numeric validators for SJ Cad workbench drawers
 * and PropertyManagers (`W6-UI` / Wave 9 Stage 0 Lever P1).
 *
 * Strictly zero runtime imports from `@sjcad/*` (`P-18` Single-Side Worker Import Guard).
 */

import type { DisplayUnit } from '@sjcad/kernel';
import { createEl, createIcon } from './dom.js';

export interface SelectOptionItem<T extends string = string> {
  readonly value: T;
  readonly label: string;
}

export interface TabDefinition<T extends string = string> {
  readonly id: T;
  readonly label: string;
  readonly testId: string;
}

export interface PmInputRow {
  readonly row: HTMLLabelElement;
  readonly labelEl: HTMLSpanElement;
  readonly input: HTMLInputElement;
  readonly unitEl: HTMLSpanElement | null;
}

export interface PmSelectRow {
  readonly row: HTMLLabelElement;
  readonly select: HTMLSelectElement;
}

export interface PmCheckboxRow {
  readonly row: HTMLLabelElement;
  readonly input: HTMLInputElement;
}

/** Build a standard drawer header with title and close button. */
export function createDrawerHeader(
  title: string,
  closeTestId: string,
  closeTitle: string,
  onClose: () => void,
): HTMLDivElement {
  const closeBtn = createEl('button', {
    className: 'studio-close-btn',
    text: '×',
    title: closeTitle,
    testId: closeTestId,
    attrs: { type: 'button', 'aria-label': closeTitle },
  });
  closeBtn.addEventListener('click', onClose);
  return createEl(
    'div',
    { className: 'studio-drawer-header' },
    createEl('span', { className: 'studio-drawer-title', text: title }),
    closeBtn,
  );
}

/** Build a compact labeled or standalone select input. */
export function createSelectField<T extends string>(options: {
  readonly testId: string;
  readonly ariaLabel: string;
  readonly items: readonly SelectOptionItem<T>[];
  readonly className?: string | undefined;
  readonly title?: string | undefined;
  readonly onChange?: ((value: T) => void) | undefined;
}): HTMLSelectElement {
  const select = createEl(
    'select',
    {
      className: options.className ?? 'studio-select studio-input-grow',
      testId: options.testId,
      ...(options.title !== undefined ? { title: options.title } : {}),
      attrs: { 'aria-label': options.ariaLabel },
    },
    ...options.items.map((item) =>
      createEl('option', { text: item.label, attrs: { value: item.value } }),
    ),
  );
  if (options.onChange !== undefined) {
    const handler = options.onChange;
    select.addEventListener('change', () => handler(select.value as T));
  }
  return select;
}

const uiSelectCatalog: Record<string, readonly SelectOptionItem[]> = {};
const uiSelectBindings: { readonly select: HTMLSelectElement; readonly key: string; readonly fallback?: string | undefined }[] = [];

/** Hydrate declarative UI `<select>` option catalogs from `/knowledge/shop-catalogs-v1.json` (`W12-R5a`). */
export function hydrateUiSelectOptions(data: unknown): void {
  if (typeof data !== 'object' || data === null) {
    throw new Error('Invalid uiSelectOptions section in shop-catalogs-v1.json');
  }
  Object.assign(uiSelectCatalog, data as Record<string, readonly SelectOptionItem[]>);
  for (const b of uiSelectBindings) {
    const items = uiSelectCatalog[b.key];
    if (!items || items.length === 0) {
      throw new Error(`Missing required uiSelectOptions.${b.key} in shop-catalogs-v1.json`);
    }
    populateSelectOptions(b.select, items, b.select.value || b.fallback || items[0]!.value, true);
  }
}

/** Retrieve a hydrated UI `<select>` option catalog (`W12-R5a`). */
export function getUiSelectOptions<T extends string = string>(key: string): readonly SelectOptionItem<T>[] {
  const items = uiSelectCatalog[key];
  if (!items) {
    throw new Error(`Missing required uiSelectOptions.${key} in shop-catalogs-v1.json`);
  }
  return items as readonly SelectOptionItem<T>[];
}

/** Build a `<select>` whose declarative `<option>` items are hydrated from `shop-catalogs-v1.json`. */
export function createCatalogSelectField<T extends string>(options: {
  readonly testId: string;
  readonly ariaLabel: string;
  readonly catalogKey?: string | undefined;
  readonly defaultValue?: T | undefined;
  readonly className?: string | undefined;
  readonly title?: string | undefined;
  readonly onChange?: ((value: T) => void) | undefined;
}): HTMLSelectElement {
  const key = options.catalogKey ?? options.testId;
  const existing = uiSelectCatalog[key];
  const select = createSelectField<T>({
    testId: options.testId,
    ariaLabel: options.ariaLabel,
    items:
      (existing as readonly SelectOptionItem<T>[] | undefined) ??
      (options.defaultValue !== undefined ? [{ value: options.defaultValue, label: options.defaultValue }] : []),
    className: options.className,
    title: options.title,
    onChange: options.onChange,
  });
  uiSelectBindings.push({ select, key, fallback: options.defaultValue });
  return select;
}

/** Compact `<div class="studio-row">` helper (`W12-R2`). */
export function createStudioRow(...children: readonly (Node | string | null | undefined)[]): HTMLDivElement {
  return createEl('div', { className: 'studio-row' }, ...children);
}

/** Compact `<label class="mach-field-lbl">` helper (`W12-R2`). */
export function createMachFieldLabel(text: string, control: HTMLElement): HTMLLabelElement {
  return createEl('label', { className: 'mach-field-lbl', text }, control);
}

/** Compact `<label class="mach-check-label">` helper (`W12-R2`). */
export function createMachCheckLabel(checkbox: HTMLInputElement, text: string): HTMLLabelElement {
  return createEl('label', { className: 'mach-check-label' }, checkbox, text);
}

/** Build a compact numeric input field. */
export function createNumberField(options: {
  readonly testId: string;
  readonly ariaLabel: string;
  readonly value?: number | undefined;
  readonly step?: string | undefined;
  readonly min?: string | undefined;
  readonly max?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly className?: string | undefined;
  readonly onChange?: ((value: number) => void) | undefined;
}): HTMLInputElement {
  const attrs: Record<string, string> = {
    type: 'number',
    'aria-label': options.ariaLabel,
  };
  if (options.value !== undefined) attrs['value'] = String(options.value);
  if (options.step !== undefined) attrs['step'] = options.step;
  if (options.min !== undefined) attrs['min'] = options.min;
  if (options.max !== undefined) attrs['max'] = options.max;
  if (options.placeholder !== undefined) attrs['placeholder'] = options.placeholder;

  const input = createEl('input', {
    className: options.className ?? 'studio-input',
    testId: options.testId,
    attrs,
  });
  if (options.onChange !== undefined) {
    const handler = options.onChange;
    input.addEventListener('change', () => handler(Number(input.value)));
  }
  return input;
}

/** Build a horizontal tab strip and active-tab helper. */
export function createTabStrip<T extends string>(
  tabs: readonly TabDefinition<T>[],
  onSelect: (id: T) => void,
  ariaLabel = 'Panel Tabs',
): {
  readonly container: HTMLDivElement;
  readonly buttons: Record<T, HTMLButtonElement>;
  readonly setActive: (activeId: T) => void;
} {
  const buttons = {} as Record<T, HTMLButtonElement>;
  const container = createEl('div', {
    className: 'studio-tabs',
    attrs: { role: 'tablist', 'aria-label': ariaLabel },
  });

  for (const tab of tabs) {
    const btn = createEl('button', {
      className: 'studio-tab',
      text: tab.label,
      testId: tab.testId,
      attrs: { type: 'button', role: 'tab', 'aria-selected': 'false' },
    });
    btn.addEventListener('click', () => onSelect(tab.id));
    buttons[tab.id] = btn;
    container.append(btn);
  }

  const setActive = (activeId: T): void => {
    for (const tab of tabs) {
      const active = tab.id === activeId;
      const btn = buttons[tab.id];
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    }
  };

  return { container, buttons, setActive };
}

/** Deterministic compact human-readable byte size formatter (pure, Node-testable). */
export function formatByteCount(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${String(Math.round(bytes))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Build a labeled `<label>` field wrapping a control element. */
export function createLabeledField(
  label: string,
  control: HTMLElement,
  className = 'studio-field',
  labelClassName?: string,
): HTMLLabelElement {
  return createEl(
    'label',
    { className },
    createEl('span', labelClassName !== undefined ? { className: labelClassName, text: label } : { text: label }),
    control,
  );
}

/** Build a horizontal inline labeled row (`<div class="studio-row">`). */
export function createLabeledRow(
  label: string,
  ...controls: readonly (Node | string | null | undefined)[]
): HTMLDivElement {
  return createEl(
    'div',
    { className: 'studio-row' },
    createEl('span', { className: 'studio-inline-label', text: label }),
    ...controls,
  );
}

/** Build a standard `<button type="button">` wired to a click callback. */
export function createActionButton(
  text: string,
  testId: string,
  onClick: () => void,
  className = 'studio-btn',
  title?: string,
): HTMLButtonElement {
  const btn = createEl('button', {
    className,
    text,
    testId,
    ...(title !== undefined ? { title } : {}),
    attrs: { type: 'button' },
  });
  btn.addEventListener('click', onClick);
  return btn;
}

/** Build a flex row of buttons (`studio-btn-row` or `studio-row`). */
export function createButtonRow(
  className: string,
  ...buttons: readonly (Node | string | null | undefined)[]
): HTMLDivElement {
  return createEl('div', { className }, ...buttons);
}

/** Build a status or alert banner element (defaults to hidden `studio-alert` with `role="alert"`). */
export function createStatusBanner(
  testId: string,
  options?: {
    readonly className?: string | undefined;
    readonly text?: string | undefined;
    readonly role?: string | undefined;
    readonly hidden?: boolean | undefined;
    readonly dataset?: Readonly<Record<string, string>> | undefined;
  },
): HTMLDivElement {
  const className = options?.className ?? 'studio-alert';
  const role = options?.role ?? (className === 'studio-alert' ? 'alert' : undefined);
  const el = createEl('div', {
    className,
    testId,
    ...(options?.text !== undefined ? { text: options.text } : {}),
    ...(role !== undefined ? { attrs: { role } } : {}),
    ...(options?.dataset !== undefined ? { dataset: options.dataset } : {}),
  });
  if (options?.hidden ?? className === 'studio-alert') {
    el.hidden = true;
  }
  return el;
}

/** Build a titled drawer section (`<section class="studio-section">`). */
export function createPanelSection(
  title: string,
  ...children: readonly (Node | string | null | undefined)[]
): HTMLElement {
  return createEl(
    'section',
    { className: 'studio-section' },
    createEl('div', { className: 'studio-section-title', text: title }),
    ...children,
  );
}

/** Build a labeled checkbox pair. */
export function createLabeledCheckbox(
  label: string,
  testId: string,
  checked: boolean,
  onChange?: (checked: boolean) => void,
  labelClassName = 'studio-checkbox-label',
  inputClassName?: string,
): { readonly row: HTMLLabelElement; readonly checkbox: HTMLInputElement } {
  const checkbox = createEl('input', {
    ...(inputClassName !== undefined ? { className: inputClassName } : {}),
    testId,
    attrs: checked ? { type: 'checkbox', checked: 'true' } : { type: 'checkbox' },
  });
  checkbox.checked = checked;
  if (onChange !== undefined) {
    checkbox.addEventListener('change', () => onChange(checkbox.checked));
  }
  const row = createEl('label', { className: labelClassName }, checkbox, createEl('span', { text: label }));
  return { row, checkbox };
}

/** Populate `<select>` options without unnecessary DOM churn, selecting `currentValue`. */
export function populateSelectOptions(
  select: HTMLSelectElement,
  options: readonly SelectOptionItem[],
  currentValue: string,
  fallbackToFirst = false,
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
  if (fallbackToFirst) {
    if (options.some((o) => o.value === currentValue)) {
      select.value = currentValue;
    } else if (options[0] !== undefined) {
      select.value = options[0].value;
    }
  } else if (select.value !== currentValue) {
    select.value = currentValue;
  }
}

/** Sync a PropertyManager `<input>` value without clobbering active user focus. */
export function syncInputValue(input: HTMLInputElement, value: string): void {
  if (document.activeElement !== input && input.value !== value) {
    input.value = value;
  }
}

/** Shared PropertyManager labeled input row (`pm-field` + `pm-input-wrap` + optional `pm-unit`). */
export function createPmInputRow(
  label: string,
  value: string,
  testId: string,
  onInput: (value: string) => void,
  unit?: string,
  isText = false,
): PmInputRow {
  const input = createEl('input', {
    className: 'pm-input',
    testId,
    attrs: isText
      ? { type: 'text', autocomplete: 'off', 'aria-label': label }
      : { type: 'number', step: 'any', inputmode: 'decimal', 'aria-label': label },
  });
  input.value = value;
  input.addEventListener('input', () => onInput(input.value));
  const unitEl =
    unit !== undefined ? createEl('span', { className: 'pm-unit', text: unit }) : null;
  const labelEl = createEl('span', { className: 'pm-field-label', text: label });
  const row = createEl(
    'label',
    { className: 'pm-field' },
    labelEl,
    createEl('div', { className: 'pm-input-wrap' }, input, unitEl),
  );
  return { row, labelEl, input, unitEl };
}

/** Shared PropertyManager labeled select row (`pm-field` + `pm-select`). */
export function createPmSelectRow(
  label: string,
  testId: string,
  onChange: (value: string) => void,
): PmSelectRow {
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

/** Shared PropertyManager labeled checkbox row (`pm-checkbox-field` + `pm-checkbox`). */
export function createPmCheckboxRow(
  label: string,
  checked: boolean,
  testId: string,
  onChange: (checked: boolean) => void,
): PmCheckboxRow {
  const input = createEl('input', {
    className: 'pm-checkbox',
    testId,
    attrs: { type: 'checkbox' },
  });
  input.checked = checked;
  input.addEventListener('change', () => onChange(input.checked));
  const row = createEl(
    'label',
    { className: 'pm-checkbox-field' },
    input,
    createEl('span', { className: 'pm-checkbox-label', text: label }),
  );
  return { row, input };
}

/** Shared PropertyManager `<fieldset class="pm-group">` builder (`W13-R3`). */
export function createPmGroup(
  legend: string,
  ...children: readonly (Node | string | null | undefined)[]
): HTMLFieldSetElement {
  return createEl(
    'fieldset',
    { className: 'pm-group' },
    createEl('legend', { className: 'pm-group-title', text: legend }),
    ...children,
  );
}

/** Shared PropertyManager `<fieldset class="pm-section">` builder. */
export function createPmFieldSet(
  legend: string,
  ...children: readonly (Node | string | null | undefined)[]
): HTMLFieldSetElement {
  return createEl(
    'fieldset',
    { className: 'pm-section' },
    createEl('legend', { className: 'pm-section-title', text: legend }),
    ...children,
  );
}

/** Compact `<div class="studio-hint">` / `<p class="pm-hint">` helper (`W15-R2`). */
export function createHintText(
  text: string,
  className = 'studio-hint',
  testId?: string,
): HTMLDivElement {
  return createEl('div', { className, text, ...(testId !== undefined ? { testId } : {}) });
}

/** Compact key-value readout span pair (`W15-R2`). */
export function createMetricBox(
  label: string,
  testId: string,
  boxClass = 'inspect-metric',
  labelClass = 'metric-label',
  valueClass = 'metric-value',
): { readonly box: HTMLDivElement; readonly labelEl: HTMLSpanElement; readonly value: HTMLSpanElement } {
  const labelEl = createEl('span', { className: labelClass, text: label });
  const value = createEl('span', { className: valueClass, text: '—', testId });
  const box = createEl('div', { className: boxClass }, labelEl, value);
  return { box, labelEl, value };
}

/** Sync a `<select>` element's value if different (`W15-R2`). */
export function syncSelectValue(select: HTMLSelectElement, value: string): void {
  if (select.value !== value) {
    select.value = value;
  }
}

/** Compact `<div class="...">` container row / field group (`W18-R1`). */
export function createDivRow(
  className: string,
  ...children: readonly (Node | string | null | undefined)[]
): HTMLDivElement {
  return createEl('div', { className }, ...children);
}

/** Compact `<div class="..." data-testid="...">` field group (`W18-R1`). */
export function createFieldGroup(
  className: string,
  testId?: string,
  ...children: readonly (Node | string | null | undefined)[]
): HTMLDivElement {
  return createEl('div', { className, ...(testId !== undefined ? { testId } : {}) }, ...children);
}

/** Compact `<span class="...">` badge / metric span (`W18-R1`). */
export function createBadge(
  text: string,
  className = 'studio-badge',
  testId?: string,
): HTMLSpanElement {
  return createEl('span', { className, text, ...(testId !== undefined ? { testId } : {}) });
}

/** Compact `<div class="studio-status-line">` status line (`W18-R1`). */
export function createStatusLine(
  testId?: string,
  text?: string,
  className = 'studio-status-line',
): HTMLDivElement {
  return createEl('div', {
    className,
    ...(testId !== undefined ? { testId } : {}),
    ...(text !== undefined ? { text } : {}),
  });
}

/** Compact `<tr>` builder from text or cell descriptors (`W18-R1`). */
export function createTableRow(
  cells: readonly (string | Node | { readonly text?: string; readonly className?: string; readonly child?: Node })[],
  testId?: string,
): HTMLTableRowElement {
  return createEl(
    'tr',
    testId !== undefined ? { testId } : {},
    ...cells.map((c) => {
      if (typeof c === 'string') return createEl('td', { text: c });
      if (c instanceof Node) return createEl('td', {}, c);
      return createEl(
        'td',
        {
          ...(c.className !== undefined ? { className: c.className } : {}),
          ...(c.text !== undefined ? { text: c.text } : {}),
        },
        c.child,
      );
    }),
  );
}

/** Compact `<table class="..."><thead/><tbody>` builder (`W18-R1`). */
export function createDataTable(
  headers: readonly string[],
  tbody: HTMLTableSectionElement,
  className = 'studio-table',
  testId?: string,
): HTMLTableElement {
  return createEl(
    'table',
    { className, ...(testId !== undefined ? { testId } : {}) },
    createEl('thead', {}, createEl('tr', {}, ...headers.map((t) => createEl('th', { text: t })))),
    tbody,
  );
}

/** Compact empty `<select>` wired with `aria-label` (`W18-R1`). */
export function createEmptySelect(
  testId: string,
  ariaLabel: string,
  className = 'studio-select studio-input-grow',
  onChange?: (value: string) => void,
): HTMLSelectElement {
  const select = createEl('select', { className, testId, attrs: { 'aria-label': ariaLabel } });
  if (onChange !== undefined) {
    select.addEventListener('change', () => onChange(select.value));
  }
  return select;
}

/** Compact PropertyManager `<div class="pm-pick-pill">` helper (`W18-R1`). */
export function createPmPickPill(
  mode: 'edge' | 'face',
  text: string,
  ...extra: readonly (Node | string | null | undefined)[]
): HTMLDivElement {
  return createEl(
    'div',
    { className: 'pm-pick-pill', dataset: { mode } },
    createEl('span', { className: 'pm-pick-dot' }),
    createEl('span', { className: 'pm-pick-text', text }),
    ...extra,
  );
}

/** Compact PropertyManager close-icon remove button (`W18-R1`). */
export function createPmCloseIconBtn(
  title: string,
  ariaLabel: string,
  onClick: () => void,
  testId?: string,
): HTMLButtonElement {
  const btn = createEl(
    'button',
    {
      className: 'pm-topo-chip-remove',
      title,
      ...(testId !== undefined ? { testId } : {}),
      attrs: { type: 'button', 'aria-label': ariaLabel },
    },
    createIcon('close', 12),
  );
  btn.addEventListener('click', onClick);
  return btn;
}

/** Compact `<details>` disclosure section (`W18-R1`). */
export function createDetailsSection(
  summaryText: string,
  className: string,
  summaryClassName: string,
  testId?: string,
  open = false,
  ...children: readonly (Node | string | null | undefined)[]
): HTMLDetailsElement {
  return createEl(
    'details',
    {
      className,
      ...(testId !== undefined ? { testId } : {}),
      ...(open ? { attrs: { open: 'true' } } : {}),
    },
    createEl('summary', { className: summaryClassName, text: summaryText }),
    ...children,
  );
}

const DISPLAY_UNIT_TO_MM: Readonly<Record<DisplayUnit, number>> = {
  mm: 1,
  um: 1e-3,
  in: 25.4,
};

/** Parse a finite number string (pure, Node-testable). */
export function parseFiniteNumber(
  raw: string,
  label: string,
  period = '.',
): { readonly ok: true; readonly value: number } | { readonly ok: false; readonly error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: `${label} is required${period}` };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return { ok: false, error: `${label} must be a finite number${period}` };
  }
  return { ok: true, value };
}

/** Parse a positive length string in `unit` and convert to canonical IEEE-754 mm (pure, Node-testable). */
export function parsePositiveLengthMm(
  raw: string,
  label: string,
  unit: DisplayUnit = 'mm',
): { readonly ok: true; readonly mm: number } | { readonly ok: false; readonly error: string } {
  return parseDisplayLengthMm(raw, unit, label, true);
}

/** Parse a finite (optionally strictly positive) length string in `unit` into canonical mm. */
export function parseDisplayLengthMm(
  raw: string,
  unit: DisplayUnit,
  label: string,
  requirePositive: boolean,
): { readonly ok: true; readonly mm: number } | { readonly ok: false; readonly error: string } {
  const parsed = parseFiniteNumber(raw, label, '.');
  if (!parsed.ok) return parsed;
  const mm = parsed.value * DISPLAY_UNIT_TO_MM[unit];
  if (requirePositive && mm <= 0) {
    return { ok: false, error: `${label} must be greater than 0.` };
  }
  return { ok: true, mm };
}

/** Parse a strictly positive finite number, returning the value or an error string. */
export function parsePositiveNumber(label: string, raw: string): number | string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return `${label} is required`;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) return `${label} must be a positive number`;
  return value;
}

/** Build a solid-body `<select>` option list with standard empty fallback (`W15-R2`). */
export function buildNamedEntityOptions(
  items: readonly { readonly id: string; readonly name: string }[],
  emptyLabel: string,
): readonly SelectOptionItem[] {
  return items.length > 0
    ? items.map((s) => ({ value: s.id, label: s.name }))
    : [{ value: '', label: emptyLabel }];
}

/** Build a compact text input field (`W15-R2`). */
export function createTextField(options: {
  readonly testId: string;
  readonly ariaLabel: string;
  readonly placeholder?: string | undefined;
  readonly value?: string | undefined;
  readonly className?: string | undefined;
}): HTMLInputElement {
  const attrs: Record<string, string> = { type: 'text', 'aria-label': options.ariaLabel };
  if (options.placeholder !== undefined) attrs['placeholder'] = options.placeholder;
  if (options.value !== undefined) attrs['value'] = options.value;
  return createEl('input', {
    className: options.className ?? 'studio-input studio-input-grow',
    testId: options.testId,
    attrs,
  });
}

/** Parse a non-negative finite number, returning the value or an error string. */
export function parseNonNegativeNumber(label: string, raw: string): number | string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return `${label} is required`;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return `${label} must be a non-negative number`;
  return value;
}

/** Parse a 3-component finite numeric vector with optional non-zero length enforcement. */
export function parseVec3Numbers(
  xRaw: string,
  yRaw: string,
  zRaw: string,
  label: string,
  options?: {
    readonly period?: string | undefined;
    readonly requireNonZero?: boolean | undefined;
    readonly zeroError?: string | undefined;
  },
):
  | { readonly ok: true; readonly vec: readonly [number, number, number] }
  | { readonly ok: false; readonly error: string } {
  const period = options?.period ?? '.';
  const rx = parseFiniteNumber(xRaw, `${label} X`, period);
  if (!rx.ok) return rx;
  const ry = parseFiniteNumber(yRaw, `${label} Y`, period);
  if (!ry.ok) return ry;
  const rz = parseFiniteNumber(zRaw, `${label} Z`, period);
  if (!rz.ok) return rz;
  if (options?.requireNonZero === true && Math.hypot(rx.value, ry.value, rz.value) <= 1e-9) {
    return { ok: false, error: options.zeroError ?? `${label} vector must be non-zero${period}` };
  }
  return { ok: true, vec: [rx.value, ry.value, rz.value] };
}

/** Parse a 3-component display-length vector into canonical IEEE-754 millimeters. */
export function parseDisplayVec3Mm(
  xRaw: string,
  yRaw: string,
  zRaw: string,
  unit: DisplayUnit,
  label: string,
  period = '.',
):
  | { readonly ok: true; readonly vec: readonly [number, number, number] }
  | { readonly ok: false; readonly error: string } {
  const parsed = parseVec3Numbers(xRaw, yRaw, zRaw, label, { period });
  if (!parsed.ok) return parsed;
  const scale = DISPLAY_UNIT_TO_MM[unit];
  return {
    ok: true,
    vec: [parsed.vec[0] * scale, parsed.vec[1] * scale, parsed.vec[2] * scale],
  };
}

/** Display suffix for length unit badges (`mm`, `µm`, `in`) (`W25-R3`). */
export function displayUnitSuffix(unit: DisplayUnit): string {
  return unit === 'um' ? 'µm' : unit;
}

/** Format canonical mm value for numeric input display in `unit` (`W25-R3`, bit-exact parity with `fromCanonicalMm`). */
export function formatDisplayLengthValue(
  mm: number,
  unit: DisplayUnit,
  mode: 'std' | 'gdt' | 'specialty' = 'std',
): string {
  const val = unit === 'um' ? mm * 1000 : unit === 'in' ? mm / 25.4 : mm;
  const dec =
    mode === 'gdt'
      ? unit === 'in'
        ? 6
        : unit === 'um'
          ? 2
          : 4
      : mode === 'specialty'
        ? unit === 'in'
          ? 6
          : unit === 'um'
            ? 1
            : 3
        : unit === 'um'
          ? 1
          : 4;
  return String(Number(val.toFixed(dec)));
}

/** Sync a batch of display-unit length inputs' `step`, bounds, and formatted values (`W25-R3`). */
export function syncDisplayLengthFields(
  nextUnit: DisplayUnit,
  fields: readonly (readonly [HTMLInputElement, string, number])[],
  options?: { readonly clearBounds?: boolean | undefined; readonly mode?: 'std' | 'gdt' | 'specialty' | undefined },
): void {
  const isMm = nextUnit === 'mm';
  const mode = options?.mode ?? 'std';
  for (const [inp, mmStep, valMm] of fields) {
    inp.step = isMm ? mmStep : 'any';
    if (options?.clearBounds === true) {
      inp.removeAttribute('min');
      inp.removeAttribute('max');
    }
    if (Number.isFinite(valMm)) {
      inp.value = formatDisplayLengthValue(valMm, nextUnit, mode);
    }
  }
}

/** Bind `input` + `change` listeners converting a display-unit numeric input into canonical mm (`W24-R1`). */
export function bindDisplayLengthInput(
  input: HTMLInputElement,
  getUnit: () => DisplayUnit,
  setMm: (mm: number) => void,
  options?: { readonly positiveOnly?: boolean | undefined; readonly isRawCount?: (() => boolean) | undefined },
): void {
  const sync = (): void => {
    const raw = Number(input.value);
    if (options?.positiveOnly === true) {
      if (!Number.isFinite(raw) || raw <= 0) return;
      setMm(options.isRawCount?.() === true ? raw : raw * DISPLAY_UNIT_TO_MM[getUnit()]);
      return;
    }
    setMm(
      input.value.trim().length > 0 && Number.isFinite(raw)
        ? raw * DISPLAY_UNIT_TO_MM[getUnit()]
        : Number.NaN,
    );
  };
  input.addEventListener('input', sync);
  input.addEventListener('change', sync);
}

/** Validate numeric range checks in order, returning first failure (`W26-R3`). */
export function validateNumericRanges(
  checks: readonly (readonly [number, number, number, string, ('open-lo' | 'open-hi' | 'int')?])[],
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  for (const [v, lo, hi, error, mode] of checks) {
    const validNum = mode === 'int' ? Number.isInteger(v) : Number.isFinite(v);
    const below = mode === 'open-lo' ? v <= lo : v < lo;
    const above = mode === 'open-hi' ? v >= hi : v > hi;
    if (!validNum || below || above) return { ok: false, error };
  }
  return { ok: true };
}

/** Truncate multi-line code preview beyond `maxLines` (`W26-R3`). */
export function formatTruncatedLines(text: string, maxLines: number): string {
  const lines = text.split('\n');
  return lines.length > maxLines
    ? `${lines.slice(0, maxLines).join('\n')}\n... (${String(lines.length - maxLines)} more lines)`
    : text;
}

/** Sync a status/error banner visibility and text (`W26-R3`). */
export function syncBannerText(el: HTMLElement, text: string | null): void {
  const empty = text === null || text.length === 0;
  el.hidden = empty;
  el.textContent = text ?? '';
}

/** Batch-update first text node of labeled controls (`W26-R3`). */
export function setLabelTexts(pairs: readonly (readonly [HTMLLabelElement, string])[]): void {
  for (const [el, txt] of pairs) el.firstChild!.textContent = txt;
}

/** Compact positional wrapper over `createCatalogSelectField` (or `createEmptySelect` when `defaultValue === null`) (`W27-R3`). */
export function sel<T extends string = string>(
  testId: string,
  ariaLabel: string,
  defaultValue?: T | null,
  className?: string,
  onChange?: (value: T) => void,
): HTMLSelectElement {
  if (defaultValue === null) {
    return createEmptySelect(testId, ariaLabel, className, onChange as ((value: string) => void) | undefined);
  }
  return createCatalogSelectField<T>({ testId, ariaLabel, defaultValue, className, onChange });
}

/** Compact positional wrapper over `createNumberField` (`W27-R3`). */
export function makeNumInput(
  testId: string,
  ariaLabel: string,
  value?: number,
  min?: string,
  max?: string,
  step?: string,
  className = 'studio-input studio-input-narrow',
  placeholder?: string,
): HTMLInputElement {
  return createNumberField({ testId, ariaLabel, value, min, max, step, className, placeholder });
}

/** Compact `<span class="studio-inline-label">` helper (`W27-R3`). */
export function inlineLbl(text: string): HTMLSpanElement {
  return createEl('span', { className: 'studio-inline-label', text });
}

/** Batch-toggle `.hidden` across elements (`W27-R3`). */
export function setHidden(hidden: boolean, ...els: readonly HTMLElement[]): void {
  for (const el of els) el.hidden = hidden;
}

/** Batch-toggle `.disabled` across form controls (`W27-R3`). */
export function setDisabled(
  disabled: boolean,
  ...els: readonly (HTMLButtonElement | HTMLInputElement | HTMLSelectElement)[]
): void {
  for (const el of els) el.disabled = disabled;
}

/** Mark element hidden and return it for inline builder chaining (`W27-R3`). */
export function hiddenEl<T extends HTMLElement>(el: T): T {
  el.hidden = true;
  return el;
}

/** Assign non-null dataset keys and delete null/undefined keys (`W27-R3`). */
export function applyDataset(
  el: HTMLElement,
  entries: Readonly<Record<string, string | null | undefined>>,
): void {
  for (const [k, v] of Object.entries(entries)) {
    if (v != null) el.dataset[k] = v;
    else delete el.dataset[k];
  }
}

/** Delete a list of dataset keys from an element (`W27-R3`). */
export function clearDataset(el: HTMLElement, ...keys: readonly string[]): void {
  for (const k of keys) delete el.dataset[k];
}

/** Compact hidden-by-default `<pre>` readout box (`W27-R3`). */
export function createPreBox(
  testId: string,
  className = 'studio-specialty-cutlist',
  hidden = true,
): HTMLPreElement {
  const el = createEl('pre', { className, testId });
  el.hidden = hidden;
  return el;
}

/** Compact empty-state table row (`W27-R3`). */
export function createEmptyTableRow(colspan: string, text: string): HTMLTableRowElement {
  return createEl('tr', {}, createEl('td', { className: 'studio-table-empty', text, attrs: { colspan } }));
}

/** Toggle both `.hidden` and inline `display` on collapsible detail containers (`W27-R3`). */
export function setDisplayVisible(el: HTMLElement, visible: boolean): void {
  el.hidden = !visible;
  el.style.display = visible ? '' : 'none';
}

/** Batch-sync unit-suffixed `<label><span>` texts and display-length inputs (`W27-R3`). */
export function syncUnitFieldGroup(
  nextUnit: DisplayUnit,
  specs: readonly (readonly [HTMLLabelElement, string, HTMLInputElement, string, () => number, boolean?])[],
  options?: { readonly clearBounds?: boolean | undefined; readonly mode?: 'std' | 'gdt' | 'specialty' | undefined; readonly useFirstChild?: boolean | undefined },
): void {
  const s = displayUnitSuffix(nextUnit);
  const isMm = nextUnit === 'mm';
  const rows: (readonly [HTMLInputElement, string, number])[] = [];
  for (const [lbl, base, inp, step, getMm, omitMmSuffix] of specs) {
    const txt = omitMmSuffix === true && isMm ? base : `${base} (${s})`;
    (options?.useFirstChild === true ? lbl.firstChild! : lbl.firstElementChild!).textContent = txt;
    rows.push([inp, step, getMm()]);
  }
  syncDisplayLengthFields(nextUnit, rows, options);
}

/** Lossless canonical-mm formatter for display-unit text inputs (`W29-R3`). */
export function formatLosslessDisplayMm(mm: number, unit: DisplayUnit, precision = 14): string {
  const v = unit === 'um' ? mm * 1000 : unit === 'in' ? mm / 25.4 : mm;
  const rounded = Number(v.toPrecision(precision));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

/** Losslessly convert a numeric display-length string between units (`W29-R3`). */
export function convertDisplayLengthString(
  raw: string,
  fromUnit: DisplayUnit,
  toUnit: DisplayUnit,
  precision = 14,
): string {
  if (fromUnit === toUnit) return raw;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return raw;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return raw;
  return formatLosslessDisplayMm(n * DISPLAY_UNIT_TO_MM[fromUnit], toUnit, precision);
}

/** Format canonical mm for editable numeric draft inputs (`W29-R3`). */
export function formatEditableLengthMm(mm: number, unit: DisplayUnit, inchDigits: 3 | 4 = 3): string {
  const v = unit === 'um' ? mm * 1000 : unit === 'in' ? mm / 25.4 : mm;
  const digits = unit === 'um' ? 1 : unit === 'in' ? inchDigits : 3;
  return String(Number(v.toFixed(digits)));
}

/** Batch-bind display-length `<input>` controls onto a canonical-mm map (`W30-R3`). */
export function bindMmFields<T extends Record<string, number>>(
  mmVals: T,
  getUnit: () => DisplayUnit,
  pairs: readonly (readonly [HTMLInputElement, keyof T])[],
  options?: { readonly positiveOnly?: boolean | undefined },
): void {
  for (const [inp, key] of pairs) {
    bindDisplayLengthInput(inp, getUnit, (mm) => {
      mmVals[key] = mm as T[keyof T];
    }, options);
  }
}

/** Update status element text, optional dataset entries, and optional className (`W30-R3`). */
export function setStatusBox(
  el: HTMLElement,
  text: string,
  dataset?: Readonly<Record<string, string | null | undefined>>,
  className?: string,
): void {
  if (dataset !== undefined) applyDataset(el, dataset);
  if (className !== undefined) el.className = className;
  el.textContent = text;
}

/** Count truthy flags (`W30-R3`). */
export function countTruthy(...flags: readonly boolean[]): number {
  let n = 0;
  for (const f of flags) if (f) n += 1;
  return n;
}

/** Shared collapsible `<details class="mach-d02-details">` builder (`W30-R3`). */
export function createMachDetails(
  detailsId: string,
  summaryId: string,
  summaryText: string,
  ...bodyChildren: readonly (Node | string | null | undefined)[]
): HTMLDetailsElement {
  return createEl(
    'details',
    { className: 'mach-d02-details', testId: detailsId },
    createEl('summary', { className: 'mach-d02-summary', text: summaryText, testId: summaryId }),
    createDivRow('mach-d02-body', ...bodyChildren),
  );
}

/** Shared inline SVG preview mounter with optional empty placeholder and high-contrast stroke lift (`W30-R3`). */
export function mountSvgPreview(
  container: HTMLElement,
  svgText: string,
  options?: {
    readonly emptyLabel?: string | undefined;
    readonly highContrast?: boolean | undefined;
    readonly svgClass?: string | undefined;
  },
): void {
  container.replaceChildren();
  const showEmpty = (msg: string) => container.append(createHintText(msg, 'studio-preview-empty'));
  if (options?.emptyLabel !== undefined && svgText.trim().length === 0) {
    showEmpty(options.emptyLabel);
    return;
  }
  try {
    const root = new DOMParser().parseFromString(svgText, 'image/svg+xml').documentElement;
    if (root === null || root.nodeName.toLowerCase() !== 'svg') {
      if (options?.emptyLabel !== undefined) showEmpty('SVG preview unavailable');
      return;
    }
    const imported = document.importNode(root, true) as unknown as SVGSVGElement;
    imported.removeAttribute('width');
    imported.removeAttribute('height');
    imported.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    if (options?.svgClass !== undefined) imported.classList.add(options.svgClass);
    if (options?.highContrast === true) {
      for (const el of imported.querySelectorAll('g, path, line, polyline, polygon, circle, ellipse, rect')) {
        const stroke = el.getAttribute('stroke');
        if (stroke === '#000000' || stroke === 'black') el.setAttribute('stroke', '#7dd3fc');
        else if (stroke === '#0000FF') el.setAttribute('stroke', '#60a5fa');
      }
    }
    container.append(imported);
  } catch {
    if (options?.emptyLabel !== undefined) showEmpty('SVG preview parse failed');
  }
}

/** Sync a paired metrics status element + `<pre>` sheet readout (`W31-R3`). */
export function renderMetricsPre(
  metricsEl: HTMLElement,
  preEl: HTMLElement,
  active: boolean,
  dataset?: Readonly<Record<string, string | null | undefined>>,
  text?: string,
  markdown?: string,
): void {
  if (!active) {
    metricsEl.hidden = preEl.hidden = true;
    return;
  }
  metricsEl.hidden = false;
  setStatusBox(metricsEl, text ?? '', dataset);
  syncBannerText(preEl, markdown ?? null);
}

/** Batch-sync standalone `<span class="studio-inline-label">` labels and display-length `<input>`s (`W31-R3`). */
export function syncSpanUnitFields(
  unit: DisplayUnit,
  entries: readonly (readonly [HTMLElement, string, HTMLInputElement, number, boolean?])[],
  mode: 'std' | 'gdt' | 'specialty' = 'specialty',
): void {
  const u = displayUnitSuffix(unit);
  for (const [lbl, base, inp, mm, rawInt] of entries) {
    lbl.textContent = rawInt === true ? base : `${base} (${u})`;
    inp.value = rawInt === true ? String(Math.round(mm)) : formatDisplayLengthValue(mm, unit, mode);
  }
}

/** Clear dataset keys and reset status box text (`W32-R3`). */
export function resetStatusBox(el: HTMLElement, text: string, ...keys: readonly string[]): void {
  clearDataset(el, ...keys);
  el.textContent = text;
}

/** Sync textContent of unit badge spans (`W32-R3`). */
export function syncUnitLabels(unit: string, ...els: readonly (HTMLSpanElement | null | undefined)[]): void {
  for (const el of els) if (el != null) el.textContent = unit;
}

/** Toggle active pane visibility across a tab-pane map (`W32-R3`). */
export function setActivePane(activeTab: string, panes: Readonly<Record<string, HTMLElement>>): void {
  for (const [k, el] of Object.entries(panes)) el.hidden = k !== activeTab;
}

class DraftValidationAbort extends Error {}

/** Throw a typed validation abort when `cond` is true (`W32-R3`). */
export function guardDraft(cond: boolean, error: string): void {
  if (cond) throw new DraftValidationAbort(error);
}

/** Unwrap a `{ ok: true } | { ok: false; error }` parse result or abort draft validation (`W32-R3`). */
export function unwrapDraftOk<T extends { readonly ok: true }>(
  r: T | { readonly ok: false; readonly error: string },
): T {
  if (!r.ok) throw new DraftValidationAbort(r.error);
  return r;
}

/** Execute a draft validation body, converting `DraftValidationAbort` into `{ ok: false, error }` (`W32-R3`). */
export function runDraftValidation<R>(fn: () => R): R | { readonly ok: false; readonly error: string } {
  try {
    return fn();
  } catch (e) {
    if (e instanceof DraftValidationAbort) return { ok: false, error: e.message };
    throw e;
  }
}

/** Create a contextual bench pane hidden both via `[hidden]` and `display: none` (`W33-R3`). */
export function createHiddenBenchPane(
  className: string,
  testId: string,
  ...children: readonly (Node | string | null | undefined)[]
): HTMLDivElement {
  const el = createFieldGroup(className, testId, ...children);
  el.hidden = true;
  el.style.display = 'none';
  return el;
}

/** Create a hidden-by-default workbench `<section>` drawer with pointerdown isolation (`W33-R3`). */
export function mountWorkbenchDrawer(
  className: string,
  testId: string,
  ariaLabel: string,
  ...children: readonly (Node | string | null | undefined)[]
): HTMLElement {
  const el = hiddenEl(
    createEl('section', { className, testId, attrs: { 'aria-label': ariaLabel } }, ...children),
  );
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  return el;
}

/** Sync a paired bench status element (`studio-status-line` / `studio-alert`) + markdown `<pre>` readout (`W33-R3`). */
export function syncBenchReportBox(
  statusEl: HTMLElement,
  preEl: HTMLElement,
  passed: boolean,
  text: string,
  dataset: Readonly<Record<string, string | null | undefined>>,
  markdown: string,
): void {
  setStatusBox(statusEl, text, dataset, passed ? 'studio-status-line' : 'studio-alert');
  syncBannerText(preEl, markdown);
}

/** Update a status box when active, or reset text + dataset keys when cleared (`W33-R3`). */
export function syncStatusOrReset(
  el: HTMLElement,
  active: boolean,
  text: string,
  dataset: Readonly<Record<string, string | null | undefined>>,
  resetText: string,
  resetKeys: readonly string[],
): void {
  if (active) setStatusBox(el, text, dataset);
  else resetStatusBox(el, resetText, ...resetKeys);
}

/** Format an optional number with fixed decimals or `'n/a'` fallback (`W35-R3`). */
export function fmtOptFixed(v: number | null | undefined, digits = 2): string {
  return v != null ? v.toFixed(digits) : 'n/a';
}
