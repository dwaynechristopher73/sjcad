import type { DisplayMode } from '../viewport/viewport.js';
import { createEl, createIcon } from './dom.js';
import { formatVolume, type WorkbenchState } from './state.js';

export interface ViewportControlsCallbacks {
  readonly onFitAll: () => void;
  readonly onSetDisplayMode: (mode: DisplayMode) => void;
}

export class ViewportControlsBar {
  readonly element: HTMLElement;
  readonly #fitAllBtn: HTMLButtonElement;
  readonly #shadedBtn: HTMLButtonElement;
  readonly #wireframeBtn: HTMLButtonElement;
  readonly #volumeEl: HTMLSpanElement;
  readonly #meshEl: HTMLSpanElement;
  readonly #webglEl: HTMLSpanElement;

  constructor(callbacks: ViewportControlsCallbacks) {
    this.#fitAllBtn = createEl(
      'button',
      {
        className: 'vp-btn',
        title: 'Fit all visible bodies to view',
        testId: 'viewport-fit-all-btn',
        attrs: { type: 'button' },
      },
      createIcon('fit', 14),
      createEl('span', { text: 'Fit All' }),
    );
    this.#fitAllBtn.addEventListener('click', () => callbacks.onFitAll());

    this.#shadedBtn = createEl(
      'button',
      {
        className: 'vp-btn vp-seg-btn active',
        title: 'Shaded with Edges',
        testId: 'viewport-mode-shaded-btn',
        attrs: { type: 'button' },
        dataset: { active: 'true' },
      },
      createIcon('shaded', 14),
      createEl('span', { text: 'Shaded + Edges' }),
    );
    this.#shadedBtn.addEventListener('click', () => callbacks.onSetDisplayMode('shaded-edges'));

    this.#wireframeBtn = createEl(
      'button',
      {
        className: 'vp-btn vp-seg-btn',
        title: 'Wireframe display',
        testId: 'viewport-mode-wireframe-btn',
        attrs: { type: 'button' },
        dataset: { active: 'false' },
      },
      createIcon('wireframe', 14),
      createEl('span', { text: 'Wireframe' }),
    );
    this.#wireframeBtn.addEventListener('click', () => callbacks.onSetDisplayMode('wireframe'));

    const modeSegment = createEl(
      'div',
      { className: 'vp-segmented', attrs: { role: 'group', 'aria-label': 'Display mode' } },
      this.#shadedBtn,
      this.#wireframeBtn,
    );

    this.#volumeEl = createEl('span', {
      className: 'vp-stat-value',
      text: '—',
      testId: 'viewport-volume-readout',
    });
    this.#meshEl = createEl('span', {
      className: 'vp-stat-value',
      text: '—',
      testId: 'viewport-mesh-readout',
    });
    this.#webglEl = createEl('span', {
      className: 'vp-stat-value',
      text: 'initializing',
      testId: 'webgl-status',
    });

    const stats = createEl(
      'div',
      { className: 'vp-stats' },
      createEl(
        'span',
        { className: 'vp-stat' },
        createEl('span', { className: 'vp-stat-label', text: 'Vol' }),
        this.#volumeEl,
      ),
      createEl(
        'span',
        { className: 'vp-stat' },
        createEl('span', { className: 'vp-stat-label', text: 'Mesh' }),
        this.#meshEl,
      ),
      createEl(
        'span',
        { className: 'vp-stat' },
        createEl('span', { className: 'vp-stat-label', text: 'WebGL' }),
        this.#webglEl,
      ),
    );

    this.element = createEl(
      'div',
      { className: 'viewport-controls', testId: 'viewport-controls' },
      this.#fitAllBtn,
      modeSegment,
      stats,
    );
  }

  render(state: WorkbenchState): void {
    const shaded = state.displayMode === 'shaded-edges';
    this.#shadedBtn.classList.toggle('active', shaded);
    this.#shadedBtn.dataset['active'] = String(shaded);
    this.#wireframeBtn.classList.toggle('active', !shaded);
    this.#wireframeBtn.dataset['active'] = String(!shaded);

    if (state.evaluation === null) {
      this.#volumeEl.textContent = '—';
      this.#meshEl.textContent = '—';
    } else {
      this.#volumeEl.textContent = formatVolume(
        state.evaluation.totalVisibleVolume,
        state.displayUnit,
      );
      this.#meshEl.textContent = `${String(state.evaluation.totalTriangleCount)} tris / ${String(state.evaluation.totalVertexCount)} verts`;
    }

    this.#webglEl.textContent = state.webglStatus.ok
      ? `OK (${String(state.webglStatus.errorCode)})`
      : `ERROR (${String(state.webglStatus.errorCode)})`;
  }
}
