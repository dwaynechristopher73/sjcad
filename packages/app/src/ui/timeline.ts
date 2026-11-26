import type { FeatureId } from '@sjcad/kernel';
import { createEl, createIcon, resolveFeatureIcon } from './dom.js';
import type { WorkbenchState } from './state.js';

export interface TimelineCallbacks {
  readonly onSelectFeature: (featureId: FeatureId) => void;
  readonly onEditFeature: (featureId: FeatureId) => void;
  readonly onSetRollback: (featureId: FeatureId | null) => void;
  readonly onReorderFeature?: (featureId: FeatureId, targetIndex: number) => void;
}

const FEATURE_REORDER_DRAG_PREFIX = 'sjcad-feature-reorder:';

export class ParametricTimelineBar {
  readonly element: HTMLElement;
  readonly #callbacks: TimelineCallbacks;
  readonly #countEl: HTMLSpanElement;
  readonly #trackEl: HTMLDivElement;
  readonly #historyHintEl: HTMLSpanElement;
  #activeDragKind: 'rollback' | 'feature' | null = null;
  #draggedFeatureId: FeatureId | null = null;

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

    const canMutate = state.appStatus === 'ready' && !state.busy && state.sketchMode === 'inactive';
    const rollbackFeatureId = evaluation.state.rollbackFeatureId;

    if (evaluation.features.length === 0) {
      this.#trackEl.append(
        createEl('span', { className: 'timeline-empty', text: 'Empty timeline' }),
      );
    } else {
      const buildRollbackBar = (): HTMLDivElement => {
        const bar = createEl('div', {
          className:
            rollbackFeatureId !== null
              ? 'timeline-rollback-bar timeline-rollback-bar-active'
              : 'timeline-rollback-bar',
          title:
            rollbackFeatureId !== null
              ? 'Rollback bar (drag to move rollback position)'
              : 'End of Part (drag left to roll back history)',
          testId: 'timeline-rollback-bar',
          attrs: {
            draggable: String(canMutate),
            role: 'separator',
            'aria-orientation': 'vertical',
            'aria-label': 'Timeline rollback bar',
          },
          dataset: {
            rollbackFeatureId: rollbackFeatureId ?? 'end',
          },
        });
        bar.addEventListener('dragstart', (event) => {
          if (!canMutate) {
            event.preventDefault();
            return;
          }
          this.#activeDragKind = 'rollback';
          this.#draggedFeatureId = null;
          event.dataTransfer?.setData('text/plain', 'sjcad-rollback-bar');
          if (event.dataTransfer !== null) {
            event.dataTransfer.effectAllowed = 'move';
          }
          bar.classList.add('timeline-rollback-bar-dragging');
        });
        bar.addEventListener('dragend', () => {
          this.#activeDragKind = null;
          bar.classList.remove('timeline-rollback-bar-dragging');
        });
        return bar;
      };

      let placedRollbackBar = false;
      const features = evaluation.features;

      features.forEach((feature, index) => {
        const selected = feature.id === state.selectedFeatureId;
        const isSuppressedVisual = feature.suppressed || feature.suppressedByDependency;
        const isInactive = isSuppressedVisual || feature.rolledBack;

        const chip = createEl(
          'button',
          {
            className: selected ? 'timeline-chip timeline-chip-selected' : 'timeline-chip',
            title: isInactive
              ? `${String(index + 1)}. ${feature.name} (${feature.rolledBack ? 'rolled back' : 'suppressed'})`
              : `${String(index + 1)}. ${feature.name} — click to select, double-click to edit, drag or Alt+Arrow to reorder`,
            testId: `timeline-chip-${feature.id}`,
            attrs: {
              type: 'button',
              role: 'listitem',
              draggable: String(canMutate && this.#callbacks.onReorderFeature !== undefined),
            },
            dataset: {
              selected: String(selected),
              visible: String(feature.visible),
              kind: feature.kind,
              suppressed: String(feature.suppressed),
              suppressedByDep: String(feature.suppressedByDependency),
              rolledBack: String(feature.rolledBack),
            },
          },
          createEl('span', { className: 'timeline-index', text: String(index + 1) }),
          createIcon(resolveFeatureIcon(feature.kind), 14),
          createEl('span', { className: 'timeline-chip-name', text: feature.name }),
        );
        if (!feature.visible) {
          chip.classList.add('timeline-chip-hidden');
        }
        if (isSuppressedVisual) {
          chip.classList.add('timeline-chip-suppressed');
        }
        if (feature.rolledBack) {
          chip.classList.add('timeline-chip-rolled-back');
        }
        chip.addEventListener('click', () => this.#callbacks.onSelectFeature(feature.id));
        chip.addEventListener('dblclick', () => {
          if (canMutate && !isInactive) {
            this.#callbacks.onEditFeature(feature.id);
          }
        });
        chip.addEventListener('keydown', (event: KeyboardEvent) => {
          if (!canMutate || this.#callbacks.onReorderFeature === undefined || !event.altKey) {
            return;
          }
          if (event.key === 'ArrowLeft' && index > 0) {
            event.preventDefault();
            this.#callbacks.onReorderFeature(feature.id, index - 1);
          } else if (event.key === 'ArrowRight' && index < features.length - 1) {
            event.preventDefault();
            this.#callbacks.onReorderFeature(feature.id, index + 1);
          }
        });
        chip.addEventListener('dragstart', (event) => {
          if (!canMutate || this.#callbacks.onReorderFeature === undefined) {
            event.preventDefault();
            return;
          }
          this.#activeDragKind = 'feature';
          this.#draggedFeatureId = feature.id;
          event.dataTransfer?.setData('text/plain', `${FEATURE_REORDER_DRAG_PREFIX}${feature.id}`);
          if (event.dataTransfer !== null) {
            event.dataTransfer.effectAllowed = 'move';
          }
          chip.classList.add('timeline-chip-dragging');
        });
        chip.addEventListener('dragend', () => {
          this.#activeDragKind = null;
          this.#draggedFeatureId = null;
          chip.classList.remove('timeline-chip-dragging');
        });
        chip.addEventListener('dragover', (event) => {
          if (!canMutate || this.#activeDragKind !== 'feature' || this.#draggedFeatureId === feature.id) {
            return;
          }
          event.preventDefault();
          if (event.dataTransfer !== null) {
            event.dataTransfer.dropEffect = 'move';
          }
          chip.classList.add('timeline-chip-dragover');
        });
        chip.addEventListener('dragleave', () => {
          chip.classList.remove('timeline-chip-dragover');
        });
        chip.addEventListener('drop', (event) => {
          chip.classList.remove('timeline-chip-dragover');
          const raw = event.dataTransfer?.getData('text/plain') ?? '';
          const droppedId = raw.startsWith(FEATURE_REORDER_DRAG_PREFIX)
            ? raw.slice(FEATURE_REORDER_DRAG_PREFIX.length)
            : this.#activeDragKind === 'feature'
              ? this.#draggedFeatureId
              : null;
          if (!canMutate || droppedId === null || droppedId === feature.id) {
            return;
          }
          event.preventDefault();
          this.#callbacks.onReorderFeature?.(droppedId, index);
        });
        this.#trackEl.append(chip);

        const targetRollbackId = index === features.length - 1 ? null : feature.id;
        const slot = createEl('button', {
          className: 'timeline-rollback-slot',
          title: `Roll back to after ${feature.name}`,
          testId: `timeline-rollback-target-${feature.id}`,
          attrs: {
            type: 'button',
            'aria-label': `Roll back to after ${feature.name}`,
          },
        });
        slot.disabled = !canMutate;
        slot.addEventListener('click', () => {
          if (canMutate) {
            this.#callbacks.onSetRollback(targetRollbackId);
          }
        });
        slot.addEventListener('dragover', (event) => {
          if (!canMutate || this.#activeDragKind === 'feature') {
            return;
          }
          event.preventDefault();
          if (event.dataTransfer !== null) {
            event.dataTransfer.dropEffect = 'move';
          }
          slot.classList.add('timeline-rollback-slot-dragover');
        });
        slot.addEventListener('dragleave', () => {
          slot.classList.remove('timeline-rollback-slot-dragover');
        });
        slot.addEventListener('drop', (event) => {
          event.preventDefault();
          slot.classList.remove('timeline-rollback-slot-dragover');
          const payload = event.dataTransfer?.getData('text/plain') ?? '';
          if (payload.startsWith(FEATURE_REORDER_DRAG_PREFIX)) {
            return;
          }
          if (canMutate) {
            this.#callbacks.onSetRollback(targetRollbackId);
          }
        });
        this.#trackEl.append(slot);

        if (rollbackFeatureId === feature.id) {
          this.#trackEl.append(buildRollbackBar());
          placedRollbackBar = true;
        }
      });

      if (!placedRollbackBar) {
        this.#trackEl.append(buildRollbackBar());
      }

      const endBtn = createEl(
        'button',
        {
          className:
            rollbackFeatureId !== null
              ? 'timeline-rollback-end timeline-rollback-end-active'
              : 'timeline-rollback-end',
          title:
            rollbackFeatureId !== null
              ? 'Roll forward to End of Part'
              : 'At End of Part',
          testId: 'timeline-rollback-end',
          attrs: { type: 'button', 'aria-label': 'Roll forward to End of Part' },
        },
        createIcon('rollback-end', 13),
        createEl('span', { text: 'End' }),
      );
      endBtn.disabled = rollbackFeatureId === null || !canMutate;
      endBtn.addEventListener('click', () => {
        if (canMutate && rollbackFeatureId !== null) {
          this.#callbacks.onSetRollback(null);
        }
      });
      endBtn.addEventListener('dragover', (event) => {
        if (!canMutate) {
          return;
        }
        event.preventDefault();
        if (event.dataTransfer !== null) {
          event.dataTransfer.dropEffect = 'move';
        }
        endBtn.classList.add('timeline-rollback-slot-dragover');
      });
      endBtn.addEventListener('dragleave', () => {
        endBtn.classList.remove('timeline-rollback-slot-dragover');
      });
      endBtn.addEventListener('drop', (event) => {
        event.preventDefault();
        endBtn.classList.remove('timeline-rollback-slot-dragover');
        if (canMutate) {
          this.#callbacks.onSetRollback(null);
        }
      });
      this.#trackEl.append(endBtn);
    }

    const historyParts: string[] = [];
    if (rollbackFeatureId !== null) historyParts.push('Rolled back');
    if (evaluation.canUndo) historyParts.push('Undo ready');
    if (evaluation.canRedo) historyParts.push('Redo ready');
    this.#historyHintEl.textContent =
      historyParts.length > 0 ? historyParts.join(' · ') : 'At initial state';
  }
}
