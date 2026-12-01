/**
 * OR-14 Toggleable Universal Hover-Help delegated controller (`ADR 025` §2, `R16` §2.2–2.3).
 *
 * Single `document.body`/`window` delegated controller (`P-17 = 0`, `P-13 = 0`, zero npm deps):
 * - External catalog `/knowledge/hover-help-v1.json` fetched non-blocking after ready frame (`+0 ms` `P-01`).
 * - Persistence key `sjcad:hover-help-enabled:v1` (default `ON`, safe try/catch fallback).
 * - Shortcuts: `F1` (global), `Shift+?` (outside text inputs), `Escape` (instant hide).
 * - Native `title` stashing (`data-native-title`) on pointer/focus in BOTH `ON` and `OFF` states.
 * - Timing: `220 ms` cold / `40 ms` warm / `0 ms` cancel; pointer vs keyboard modality guard so mouse
 *   clicks NEVER flash phantom cards while keyboard `Tab` (`:focus-visible`) opens the card cleanly.
 */

export type HelpCategory =
  | 'File & Workspace'
  | 'Modeling'
  | 'Sketching'
  | 'Surfacing & Leather'
  | 'Assembly'
  | 'Machinery & Sheet Metal'
  | 'Horology'
  | 'CAM & Toolpaths'
  | 'Inspection & Analysis'
  | 'Setup & Calibration'
  | 'Customization & Config'
  | 'Export & Shop Output'
  | 'Tree & Timeline'
  | 'Viewport & Navigation';

export interface HelpEntry {
  readonly title: string;
  readonly category: HelpCategory;
  readonly summary: string;
  readonly shortcut?: string | undefined;
  readonly tip?: string | undefined;
}

export interface HelpCatalogV1 {
  readonly schemaVersion: 1;
  readonly entries: Readonly<Record<string, HelpEntry>>;
  readonly prefixes: Readonly<Record<string, HelpEntry>>;
}

export interface HoverHelpController {
  isEnabled(): boolean;
  setEnabled(enabled: boolean): void;
  toggle(): boolean;
  hide(): void;
  getCatalog(): HelpCatalogV1 | null;
  dispose(): void;
}

export interface HoverHelpOptions {
  readonly catalog?: HelpCatalogV1 | undefined;
  readonly catalogUrl?: string | undefined;
  readonly storage?: Pick<Storage, 'getItem' | 'setItem'> | undefined;
  readonly fetcher?: typeof fetch | undefined;
  readonly root?: HTMLElement | undefined;
  readonly onEnabledChange?: ((enabled: boolean) => void) | undefined;
  readonly deferFetch?: boolean | undefined;
  readonly coldDelayMs?: number | undefined;
  readonly warmDelayMs?: number | undefined;
  readonly warmWindowMs?: number | undefined;
}

export const HOVER_HELP_STORAGE_KEY = 'sjcad:hover-help-enabled:v1';
export const HOVER_HELP_CATALOG_URL = '/knowledge/hover-help-v1.json';
export const HOVER_HELP_CARD_ID = 'sjcad-hover-help-card';

export const INTERACTIVE_HELP_SELECTOR =
  '[data-help-id], button, select, input:not([type="hidden"]), textarea, a[href], [role="tab"], [role="menuitem"], [role="switch"]';

const hasOwn = Object.prototype.hasOwnProperty;

function lookupCatalogId(id: string, catalog: HelpCatalogV1): HelpEntry | null {
  if (id.length === 0) return null;
  if (hasOwn.call(catalog.entries, id)) {
    return catalog.entries[id] ?? null;
  }
  let bestPrefix = '';
  for (const prefix of Object.keys(catalog.prefixes)) {
    if (
      id.startsWith(prefix) &&
      (prefix.length > bestPrefix.length ||
        (prefix.length === bestPrefix.length && prefix < bestPrefix))
    ) {
      bestPrefix = prefix;
    }
  }
  return bestPrefix.length > 0 ? (catalog.prefixes[bestPrefix] ?? null) : null;
}

/** Find the interactive control associated with an event target element. */
export function findInteractiveHelpTarget(el: Element | null): HTMLElement | null {
  if (el === null) return null;
  const hit = el.closest(INTERACTIVE_HELP_SELECTOR);
  return hit instanceof HTMLElement ? hit : null;
}

/**
 * Resolve a `HelpEntry` for an interactive control using exact precedence:
 * 1. `data-help-id` (exact -> longest prefix)
 * 2. `data-testid` (exact -> longest prefix)
 * 3. Only when the control itself has neither `data-help-id` nor `data-testid`,
 *    check nearest ancestor `[data-help-id], [data-testid]` (handles row-child buttons such as
 *    feature-tree rows, assembly tree labels, ViewCube faces, and dimension popover OK button).
 */
export function resolveHelpEntry(el: Element, catalog: HelpCatalogV1): HelpEntry | null {
  const control = findInteractiveHelpTarget(el) ?? (el instanceof HTMLElement ? el : null);
  if (control === null) return null;
  const helpId = control.getAttribute('data-help-id');
  if (helpId !== null && helpId.length > 0) {
    return lookupCatalogId(helpId, catalog);
  }
  const testId = control.getAttribute('data-testid');
  if (testId !== null && testId.length > 0) {
    return lookupCatalogId(testId, catalog);
  }
  const ancestor = control.parentElement?.closest('[data-help-id], [data-testid]');
  if (ancestor instanceof HTMLElement) {
    const ancestorId =
      ancestor.getAttribute('data-help-id') ?? ancestor.getAttribute('data-testid') ?? '';
    return lookupCatalogId(ancestorId, catalog);
  }
  return null;
}

/** Stash native `title` into `data-native-title` and remove `title` to prevent stacked/stray tooltips. */
export function stashNativeTitle(el: Element | null): void {
  if (!(el instanceof HTMLElement)) return;
  const title = el.getAttribute('title');
  if (title !== null) {
    if (el.dataset['nativeTitle'] === undefined) {
      el.dataset['nativeTitle'] = title;
    }
    el.removeAttribute('title');
  }
}

function isEditableElement(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function readPersistedEnabled(storage: Pick<Storage, 'getItem'> | undefined): boolean {
  try {
    const raw = storage?.getItem(HOVER_HELP_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

function writePersistedEnabled(
  storage: Pick<Storage, 'setItem'> | undefined,
  enabled: boolean,
): void {
  try {
    storage?.setItem(HOVER_HELP_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore restricted/private storage failures cleanly.
  }
}

function isValidCatalog(data: unknown): data is HelpCatalogV1 {
  if (typeof data !== 'object' || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    obj['schemaVersion'] === 1 &&
    typeof obj['entries'] === 'object' &&
    obj['entries'] !== null &&
    typeof obj['prefixes'] === 'object' &&
    obj['prefixes'] !== null
  );
}

export function createHoverHelpController(options: HoverHelpOptions = {}): HoverHelpController {
  const root = options.root ?? document.body;
  const storage =
    options.storage ?? (typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : undefined);
  const fetcher = options.fetcher ?? (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined);
  const catalogUrl = options.catalogUrl ?? HOVER_HELP_CATALOG_URL;
  const coldDelayMs = options.coldDelayMs ?? 220;
  const warmDelayMs = options.warmDelayMs ?? 40;
  const warmWindowMs = options.warmWindowMs ?? 500;

  let enabled = readPersistedEnabled(storage);
  let catalog: HelpCatalogV1 | null = options.catalog ?? null;
  let fetchInFlight: Promise<void> | null = null;
  let disposed = false;
  let lastInputModality: 'pointer' | 'keyboard' = 'pointer';
  let awaitingPointerMove = false;
  let interactX = 0;
  let interactY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let pendingTarget: HTMLElement | null = null;
  let activeTarget: HTMLElement | null = null;
  let lastHiddenAt = 0;

  // Single reused floating card
  const card = document.createElement('div');
  card.id = HOVER_HELP_CARD_ID;
  card.className = 'hover-help-card';
  card.setAttribute('role', 'tooltip');
  card.setAttribute('data-testid', 'hover-help-card');
  card.hidden = true;

  const metaEl = document.createElement('div');
  metaEl.className = 'hover-help-meta';
  const catEl = document.createElement('span');
  catEl.className = 'hover-help-category';
  const shortcutEl = document.createElement('kbd');
  shortcutEl.className = 'hover-help-shortcut';
  shortcutEl.hidden = true;
  metaEl.append(catEl, shortcutEl);

  const titleEl = document.createElement('div');
  titleEl.className = 'hover-help-title';
  const summaryEl = document.createElement('div');
  summaryEl.className = 'hover-help-summary';
  const tipEl = document.createElement('div');
  tipEl.className = 'hover-help-tip';
  tipEl.hidden = true;

  card.append(metaEl, titleEl, summaryEl, tipEl);
  root.append(card);

  const clearTimer = (): void => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    pendingTarget = null;
  };

  const detachAria = (): void => {
    if (activeTarget !== null) {
      if (activeTarget.getAttribute('aria-describedby') === HOVER_HELP_CARD_ID) {
        activeTarget.removeAttribute('aria-describedby');
      }
      activeTarget = null;
    }
  };

  const hide = (): void => {
    clearTimer();
    const wasVisible = !card.hidden;
    card.hidden = true;
    detachAria();
    if (wasVisible) {
      lastHiddenAt = Date.now();
    }
  };

  const positionCard = (target: HTMLElement): void => {
    const margin = 8;
    const gap = 8;
    const vw = Math.max(window.innerWidth || 0, 320);
    const vh = Math.max(window.innerHeight || 0, 240);
    const rect = target.getBoundingClientRect();
    const cardW = Math.min(card.offsetWidth || 280, vw - margin * 2);
    const cardH = card.offsetHeight || 96;

    let top = rect.bottom + gap;
    if (top + cardH > vh - margin) {
      top = rect.top - cardH - gap;
    }
    top = Math.max(margin, Math.min(top, vh - cardH - margin));
    const left = Math.max(margin, Math.min(rect.left, vw - cardW - margin));

    card.style.left = `${String(Math.round(left))}px`;
    card.style.top = `${String(Math.round(top))}px`;
  };

  const showForTarget = (target: HTMLElement): void => {
    if (disposed || !enabled || catalog === null || !target.isConnected) return;
    const entry = resolveHelpEntry(target, catalog);
    if (entry === null) {
      hide();
      return;
    }
    detachAria();
    catEl.textContent = entry.category;
    titleEl.textContent = entry.title;
    summaryEl.textContent = entry.summary;
    if (entry.shortcut !== undefined && entry.shortcut.length > 0) {
      shortcutEl.textContent = entry.shortcut;
      shortcutEl.hidden = false;
    } else {
      shortcutEl.textContent = '';
      shortcutEl.hidden = true;
    }
    if (entry.tip !== undefined && entry.tip.length > 0) {
      tipEl.textContent = entry.tip;
      tipEl.hidden = false;
    } else {
      tipEl.textContent = '';
      tipEl.hidden = true;
    }

    card.hidden = false;
    positionCard(target);
    activeTarget = target;
    if (!target.hasAttribute('aria-describedby')) {
      target.setAttribute('aria-describedby', HOVER_HELP_CARD_ID);
    }
  };

  const ensureCatalog = (): void => {
    if (disposed || catalog !== null || fetchInFlight !== null || fetcher === undefined) return;
    fetchInFlight = fetcher(catalogUrl)
      .then((res) => (res.ok ? (res.json() as Promise<unknown>) : null))
      .then((data) => {
        if (!disposed && isValidCatalog(data)) {
          catalog = data;
          if (enabled && pendingTarget !== null && timerId === null) {
            showForTarget(pendingTarget);
          }
        }
      })
      .catch(() => {
        // Silent retry on next hover/toggle; zero uncaught errors.
      })
      .finally(() => {
        fetchInFlight = null;
      });
  };

  const scheduleShow = (target: HTMLElement, immediate = false): void => {
    if (disposed || !enabled) return;
    if (activeTarget === target && !card.hidden) return;
    if (pendingTarget === target && timerId !== null) return;
    clearTimer();
    pendingTarget = target;
    if (catalog === null) {
      ensureCatalog();
    }
    const warm = lastHiddenAt > 0 && Date.now() - lastHiddenAt <= warmWindowMs;
    const delay = immediate ? 0 : warm ? warmDelayMs : coldDelayMs;
    if (delay <= 0) {
      showForTarget(target);
      return;
    }
    timerId = setTimeout(() => {
      timerId = null;
      const t = pendingTarget;
      if (t !== null) {
        showForTarget(t);
      }
    }, delay);
  };

  const onPointerOver = (event: Event): void => {
    const pe = event as PointerEvent;
    if (typeof pe.clientX === 'number' && typeof pe.clientY === 'number') {
      lastPointerX = pe.clientX;
      lastPointerY = pe.clientY;
    }
    const raw = event.target instanceof Element ? event.target : null;
    const target = findInteractiveHelpTarget(raw);
    if (target === null) return;
    stashNativeTitle(raw);
    stashNativeTitle(target);
    if (!enabled) return;
    if (awaitingPointerMove) {
      const dx = lastPointerX - interactX;
      const dy = lastPointerY - interactY;
      if (dx * dx + dy * dy < 16) return;
      awaitingPointerMove = false;
    }
    scheduleShow(target);
  };

  const onPointerMove = (event: Event): void => {
    const pe = event as PointerEvent;
    if (typeof pe.clientX === 'number' && typeof pe.clientY === 'number') {
      lastPointerX = pe.clientX;
      lastPointerY = pe.clientY;
    }
    if (!awaitingPointerMove) return;
    const dx = lastPointerX - interactX;
    const dy = lastPointerY - interactY;
    if (dx * dx + dy * dy >= 16) {
      awaitingPointerMove = false;
    }
  };

  const onPointerOut = (event: Event): void => {
    const pe = event as PointerEvent;
    const raw = pe.target instanceof Element ? pe.target : null;
    const target = findInteractiveHelpTarget(raw);
    if (target === null) return;
    const next = pe.relatedTarget instanceof Node ? pe.relatedTarget : null;
    if (next !== null && target.contains(next)) return;
    if (target === pendingTarget || target === activeTarget) {
      hide();
    }
  };

  const onFocusIn = (event: Event): void => {
    const raw = event.target instanceof Element ? event.target : null;
    const target = findInteractiveHelpTarget(raw);
    if (target === null) return;
    stashNativeTitle(raw);
    stashNativeTitle(target);
    if (!enabled) return;
    // Critical modality guard: mouse clicks and text entry NEVER flash Hover-Help cards.
    if (lastInputModality !== 'keyboard') return;
    scheduleShow(target, true);
  };

  const onFocusOut = (): void => {
    hide();
  };

  const onPointerDown = (event: Event): void => {
    const pe = event as PointerEvent;
    lastInputModality = 'pointer';
    awaitingPointerMove = true;
    interactX = pe.clientX ?? 0;
    interactY = pe.clientY ?? 0;
    hide();
  };

  const onControlInteraction = (): void => {
    awaitingPointerMove = true;
    interactX = lastPointerX;
    interactY = lastPointerY;
    hide();
  };

  const onScroll = (): void => {
    hide();
  };

  const setEnabled = (next: boolean): void => {
    if (disposed) return;
    enabled = next;
    writePersistedEnabled(storage, next);
    if (!next) {
      hide();
    } else {
      ensureCatalog();
    }
    options.onEnabledChange?.(next);
  };

  const toggle = (): boolean => {
    setEnabled(!enabled);
    return enabled;
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'F1') {
      event.preventDefault();
      toggle();
      return;
    }
    if (
      event.key === '?' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !isEditableElement(document.activeElement) &&
      !isEditableElement(event.target instanceof Element ? event.target : null)
    ) {
      event.preventDefault();
      toggle();
      return;
    }
    if (event.key === 'Escape' && (!card.hidden || timerId !== null)) {
      hide();
      return;
    }
    if (
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      (event.key === 'Tab' ||
        ((event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End') &&
          !isEditableElement(document.activeElement)))
    ) {
      lastInputModality = 'keyboard';
    }
  };

  root.addEventListener('pointerover', onPointerOver);
  root.addEventListener('pointermove', onPointerMove);
  root.addEventListener('pointerout', onPointerOut);
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);
  root.addEventListener('change', onControlInteraction, true);
  root.addEventListener('input', onControlInteraction, true);
  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('scroll', onScroll, true);
  window.addEventListener('blur', onFocusOut);

  // Non-blocking post-ready-frame fetch (+0 ms on P-01); skip fetch entirely when persisted OFF.
  if (enabled && catalog === null) {
    if (options.deferFetch === false) {
      ensureCatalog();
    } else if (typeof queueMicrotask === 'function') {
      queueMicrotask(() => {
        if (!disposed && enabled) ensureCatalog();
      });
    } else {
      setTimeout(() => {
        if (!disposed && enabled) ensureCatalog();
      }, 0);
    }
  }

  return {
    isEnabled: () => enabled,
    setEnabled,
    toggle,
    hide,
    getCatalog: () => catalog,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      hide();
      root.removeEventListener('pointerover', onPointerOver);
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerout', onPointerOut);
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', onFocusOut);
      root.removeEventListener('change', onControlInteraction, true);
      root.removeEventListener('input', onControlInteraction, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('blur', onFocusOut);
      card.remove();
    },
  };
}
