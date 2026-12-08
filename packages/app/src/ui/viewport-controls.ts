import type { DisplayMode } from '../viewport/viewport.js';
import { createEl, createIcon, type IconName } from './dom.js';
import { createBadge, createDivRow, createFieldGroup } from './panel-helpers.js';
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
    const mkB = (
      className: string,
      title: string,
      testId: string,
      icon: IconName,
      label: string,
      onClick: () => void,
      active?: string,
    ): HTMLButtonElement => {
      const btn = createEl(
        'button',
        {
          className,
          title,
          testId,
          attrs: { type: 'button' },
          ...(active !== undefined ? { dataset: { active } } : {}),
        },
        createIcon(icon, 14),
        createEl('span', { text: label }),
      );
      btn.addEventListener('click', onClick);
      return btn;
    };

    this.#fitAllBtn = mkB('vp-btn', 'Fit all visible bodies to view', 'viewport-fit-all-btn', 'fit', 'Fit All', () =>
      callbacks.onFitAll(),
    );
    this.#shadedBtn = mkB(
      'vp-btn vp-seg-btn active',
      'Shaded with Edges',
      'viewport-mode-shaded-btn',
      'shaded',
      'Shaded + Edges',
      () => callbacks.onSetDisplayMode('shaded-edges'),
      'true',
    );
    this.#wireframeBtn = mkB(
      'vp-btn vp-seg-btn',
      'Wireframe display',
      'viewport-mode-wireframe-btn',
      'wireframe',
      'Wireframe',
      () => callbacks.onSetDisplayMode('wireframe'),
      'false',
    );

    const modeSegment = createEl(
      'div',
      { className: 'vp-segmented', attrs: { role: 'group', 'aria-label': 'Display mode' } },
      this.#shadedBtn,
      this.#wireframeBtn,
    );

    this.#volumeEl = createBadge('—', 'vp-stat-value', 'viewport-volume-readout');
    this.#meshEl = createBadge('—', 'vp-stat-value', 'viewport-mesh-readout');
    this.#webglEl = createBadge('initializing', 'vp-stat-value', 'webgl-status');

    const mkStat = (label: string, valEl: HTMLSpanElement): HTMLSpanElement =>
      createEl('span', { className: 'vp-stat' }, createBadge(label, 'vp-stat-label'), valEl);

    const stats = createDivRow(
      'vp-stats',
      mkStat('Vol', this.#volumeEl),
      mkStat('Mesh', this.#meshEl),
      mkStat('WebGL', this.#webglEl),
    );

    this.element = createFieldGroup('viewport-controls', 'viewport-controls', this.#fitAllBtn, modeSegment, stats);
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
