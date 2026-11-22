import type { FeatureId } from '@sjcad/kernel';
import { createEl, createIcon } from './dom.js';
import type { WorkbenchState } from './state.js';

export interface TimelineCallbacks {
  readonly onSelectFeature: (featureId: FeatureId) => void;
  readonly onEditFeature: (featureId: FeatureId) => void;
}

export class ParametricTimelineBar {
  readonly element: HTMLElement;
  readonly #callbacks: TimelineCallbacks;
  readonly #countEl: HTMLSpanElement;
  readonly #trackEl: HTMLDivElement;
  readonly #historyHintEl: HTMLSpanElement;

  constructor(callbacks: TimelineCallbacks) {
    this.#callbacks = callbacks;

    this.#countEl = createEl('span', {
      className: 'timeline-count',
      text: '0 features',
      testId: 'timeline-count',
    });

    const leftMeta = createEl(
      'div',
      { className: 'timeline-meta' },
      createEl('span', { className: 'timeline-label', text: 'TIMELINE' }),
      this.#countEl,
    );

    this.#trackEl = createEl('div', {
      className: 'timeline-track',
      attrs: { role: 'list', 'aria-label': 'Parametric feature history' },
    });

    this.#historyHintEl = createEl('span', {
      className: 'timeline-history-hint',
      text: 'History synced',
    });

    this.element = createEl(
      'footer',
      { className: 'timeline-bar', testId: 'timeline-bar' },
      leftMeta,
      this.#trackEl,
      this.#historyHintEl,
    );
  }

  render(state: WorkbenchState): void {
    const evaluation = state.evaluation;
    this.#trackEl.replaceChildren();

    if (evaluation === null) {
      this.#countEl.textContent = 'Loading…';
      this.#historyHintEl.textContent = 'Initializing kernel';
      return;
    }

    const total = evaluation.featureCount;
    const visible = evaluation.visibleFeatureCount;
    this.#countEl.textContent = `${String(total)} ${total === 1 ? 'feature' : 'features'} (${String(visible)} visible)`;

    if (evaluation.features.length === 0) {
      this.#trackEl.append(
        createEl('span', { className: 'timeline-empty', text: 'Empty timeline' }),
      );
    } else {
      evaluation.features.forEach((feature, index) => {
        const selected = feature.id === state.selectedFeatureId;
        const chip = createEl(
          'button',
          {
            className: selected ? 'timeline-chip timeline-chip-selected' : 'timeline-chip',
            title: `${String(index + 1)}. ${feature.name} — click to select, double-click to edit`,
            testId: `timeline-chip-${feature.id}`,
            attrs: { type: 'button', role: 'listitem' },
            dataset: {
              selected: String(selected),
              visible: String(feature.visible),
              kind: feature.kind,
            },
          },
          createEl('span', { className: 'timeline-index', text: String(index + 1) }),
          createIcon(feature.kind, 14),
          createEl('span', { className: 'timeline-chip-name', text: feature.name }),
        );
        if (!feature.visible) {
          chip.classList.add('timeline-chip-hidden');
        }
        chip.addEventListener('click', () => this.#callbacks.onSelectFeature(feature.id));
        chip.addEventListener('dblclick', () => {
          if (state.appStatus === 'ready' && !state.busy) {
            this.#callbacks.onEditFeature(feature.id);
          }
        });
        this.#trackEl.append(chip);
      });

      this.#trackEl.append(createEl('span', { className: 'timeline-end-marker', title: 'End of Part' }));
    }

    const historyParts: string[] = [];
    if (evaluation.canUndo) historyParts.push('Undo ready');
    if (evaluation.canRedo) historyParts.push('Redo ready');
    this.#historyHintEl.textContent =
      historyParts.length > 0 ? historyParts.join(' · ') : 'At initial state';
  }
}
