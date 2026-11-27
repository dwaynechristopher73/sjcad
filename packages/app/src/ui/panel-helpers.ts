/**
 * Compact shared DOM panel builders for Wave 6–7 workbench drawers (`W6-UI`, `A2` §2.2 Lever 2).
 *
 * Strictly zero runtime imports from `@sjcad/*` (`P-18` Single-Side Worker Import Guard).
 */

import { createEl } from './dom.js';

export interface SelectOptionItem<T extends string = string> {
  readonly value: T;
  readonly label: string;
}

export interface TabDefinition<T extends string = string> {
  readonly id: T;
  readonly label: string;
  readonly testId: string;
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
  readonly onChange?: ((value: T) => void) | undefined;
}): HTMLSelectElement {
  const select = createEl(
    'select',
    {
      className: options.className ?? 'studio-select studio-input-grow',
      testId: options.testId,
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

/** Build a compact numeric input field. */
export function createNumberField(options: {
  readonly testId: string;
  readonly ariaLabel: string;
  readonly value: number;
  readonly step?: string | undefined;
  readonly min?: string | undefined;
  readonly max?: string | undefined;
  readonly className?: string | undefined;
  readonly onChange?: ((value: number) => void) | undefined;
}): HTMLInputElement {
  const attrs: Record<string, string> = {
    type: 'number',
    value: String(options.value),
    'aria-label': options.ariaLabel,
  };
  if (options.step !== undefined) attrs['step'] = options.step;
  if (options.min !== undefined) attrs['min'] = options.min;
  if (options.max !== undefined) attrs['max'] = options.max;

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
