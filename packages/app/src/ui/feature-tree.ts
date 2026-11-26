import type { EvaluatedFeature, FeatureId } from '@sjcad/kernel';
import type { OriginPlaneId } from '../viewport/reference-geometry.js';
import { createEl, createIcon, resolveFeatureIcon } from './dom.js';
import { formatFeatureSummary, type WorkbenchState } from './state.js';

export interface FeatureTreeCallbacks {
  readonly onSelectFeature: (featureId: FeatureId) => void;
  readonly onEditFeature: (featureId: FeatureId) => void;
  readonly onDeleteFeature: (featureId: FeatureId) => void;
  readonly onToggleFeatureVisibility: (featureId: FeatureId) => void;
  readonly onToggleFeatureSuppressed: (featureId: FeatureId) => void;
  readonly onToggleOriginPlane: (plane: OriginPlaneId) => void;
  readonly onPickOriginPlane?: ((plane: OriginPlaneId) => void) | undefined;
  readonly onPickDatumPlane?: ((featureId: FeatureId) => void) | undefined;
}

const ORIGIN_PLANES: readonly {
  readonly id: OriginPlaneId;
  readonly label: string;
  readonly axes: string;
}[] = [
  { id: 'front', label: 'Front Plane', axes: 'XZ' },
  { id: 'top', label: 'Top Plane', axes: 'XY' },
  { id: 'right', label: 'Right Plane', axes: 'YZ' },
];

export class FeatureTreePanel {
  readonly element: HTMLElement;
  readonly #callbacks: FeatureTreeCallbacks;
  readonly #partLabelEl: HTMLSpanElement;
  readonly #bodyCountEl: HTMLSpanElement;
  readonly #originListEl: HTMLUListElement;
  readonly #featureListEl: HTMLUListElement;

  constructor(callbacks: FeatureTreeCallbacks) {
    this.#callbacks = callbacks;

    this.#partLabelEl = createEl('span', { className: 'tree-part-name', text: 'Part1' });
    this.#bodyCountEl = createEl('span', { className: 'tree-count-pill', text: '0' });

    const header = createEl(
      'div',
      { className: 'sidebar-header' },
      createEl(
        'div',
        { className: 'sidebar-title-group' },
        createIcon('part', 15),
        createEl('span', { className: 'sidebar-title', text: 'FeatureManager' }),
      ),
      this.#bodyCountEl,
    );

    const rootRow = createEl(
      'div',
      { className: 'tree-root-row' },
      createIcon('part', 14),
      this.#partLabelEl,
    );

    this.#originListEl = createEl('ul', { className: 'tree-list' });
    const originSection = createEl(
      'section',
      { className: 'tree-section' },
      createEl('h2', { className: 'tree-section-title', text: 'ORIGIN' }),
      this.#originListEl,
    );

    this.#featureListEl = createEl('ul', { className: 'tree-list' });
    const featuresSection = createEl(
      'section',
      { className: 'tree-section tree-section-grow' },
      createEl('h2', { className: 'tree-section-title', text: 'SOLID BODIES / FEATURES' }),
      this.#featureListEl,
    );

    this.element = createEl(
      'div',
      { className: 'feature-tree', testId: 'feature-tree' },
      header,
      rootRow,
      originSection,
      featuresSection,
    );
  }

  #buildFeatureRow(
    feature: EvaluatedFeature,
    selected: boolean,
    disabled: boolean,
    state: WorkbenchState,
  ): HTMLLIElement {
    const isSuppressedVisual = feature.suppressed || feature.suppressedByDependency;
    const isInactive = isSuppressedVisual || feature.rolledBack;
    const isPickableDatumPlane =
      state.sketchMode === 'picking-plane' &&
      feature.kind === 'datumPlane' &&
      !isInactive &&
      feature.frame !== null;

    const row = createEl('li', {
      className: selected ? 'tree-item tree-item-selected' : 'tree-item',
      testId: `tree-feature-${feature.id}`,
      dataset: {
        selected: String(selected),
        visible: String(feature.visible),
        kind: feature.kind,
        suppressed: String(feature.suppressed),
        suppressedByDep: String(feature.suppressedByDependency),
        rolledBack: String(feature.rolledBack),
        ...(isPickableDatumPlane ? { pickable: 'true' } : {}),
      },
    });
    if (isPickableDatumPlane) {
      row.classList.add('tree-datum-pickable');
    }
    if (!feature.visible) {
      row.classList.add('tree-item-hidden');
    }
    if (isSuppressedVisual) {
      row.classList.add('tree-item-suppressed');
    }
    if (feature.rolledBack) {
      row.classList.add('tree-item-rolled-back');
    }

    const mainTitle = isPickableDatumPlane
      ? `Start sketch on ${feature.name}`
      : feature.rolledBack
        ? `${feature.name} (rolled back)`
        : isSuppressedVisual
          ? `${feature.name} (suppressed)`
          : `${feature.name} — double-click to edit`;

    const mainBtn = createEl(
      'button',
      {
        className: 'tree-item-main',
        title: mainTitle,
        attrs: { type: 'button' },
      },
      createIcon(resolveFeatureIcon(feature.kind), 15),
      createEl(
        'span',
        { className: 'tree-item-text' },
        createEl('span', { className: 'tree-item-name', text: feature.name }),
        createEl('span', {
          className: 'tree-item-meta',
          text: isPickableDatumPlane
            ? `Click to sketch on ${feature.name}`
            : formatFeatureSummary(feature, state.displayUnit),
        }),
      ),
    );
    mainBtn.addEventListener('click', () => {
      if (isPickableDatumPlane && this.#callbacks.onPickDatumPlane !== undefined) {
        this.#callbacks.onPickDatumPlane(feature.id);
        return;
      }
      this.#callbacks.onSelectFeature(feature.id);
    });
    mainBtn.addEventListener('dblclick', () => {
      if (!disabled && !isInactive) {
        this.#callbacks.onEditFeature(feature.id);
      }
    });

    const toggleBtn = createEl(
      'button',
      {
        className: feature.visible ? 'tree-action-btn' : 'tree-action-btn tree-action-muted',
        title: feature.visible ? 'Hide body' : 'Show body',
        testId: `tree-feature-toggle-${feature.id}`,
        attrs: {
          type: 'button',
          'aria-label': feature.visible ? `Hide ${feature.name}` : `Show ${feature.name}`,
          'aria-pressed': String(feature.visible),
        },
      },
      createIcon(feature.visible ? 'eye' : 'eye-off', 14),
    );
    toggleBtn.disabled = disabled;
    toggleBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.#callbacks.onToggleFeatureVisibility(feature.id);
    });

    const suppressBtn = createEl(
      'button',
      {
        className: feature.suppressed
          ? 'tree-action-btn tree-action-suppressed'
          : 'tree-action-btn',
        title: feature.suppressed
          ? `Unsuppress ${feature.name}`
          : `Suppress ${feature.name}`,
        testId: `tree-suppress-${feature.id}`,
        attrs: {
          type: 'button',
          'aria-label': feature.suppressed
            ? `Unsuppress ${feature.name}`
            : `Suppress ${feature.name}`,
          'aria-pressed': String(feature.suppressed),
        },
      },
      createIcon('suppress', 14),
    );
    suppressBtn.disabled = disabled || feature.rolledBack;
    suppressBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.#callbacks.onToggleFeatureSuppressed(feature.id);
    });

    const editBtn = createEl(
      'button',
      {
        className: 'tree-action-btn',
        title: isInactive ? `Cannot edit inactive feature ${feature.name}` : `Edit ${feature.name}`,
        testId: `tree-feature-edit-${feature.id}`,
        attrs: { type: 'button', 'aria-label': `Edit ${feature.name}` },
      },
      createIcon('edit', 14),
    );
    editBtn.disabled = disabled || isInactive;
    editBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      if (!isInactive) {
        this.#callbacks.onEditFeature(feature.id);
      }
    });

    const deleteBtn = createEl(
      'button',
      {
        className: 'tree-action-btn tree-action-danger',
        title: `Delete ${feature.name}`,
        testId: `tree-feature-delete-${feature.id}`,
        attrs: { type: 'button', 'aria-label': `Delete ${feature.name}` },
      },
      createIcon('trash', 14),
    );
    deleteBtn.disabled = disabled;
    deleteBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.#callbacks.onDeleteFeature(feature.id);
    });

    const actions = createEl(
      'div',
      { className: 'tree-item-actions' },
      toggleBtn,
      suppressBtn,
      editBtn,
      deleteBtn,
    );

    row.append(mainBtn, actions);
    return row;
  }

  render(state: WorkbenchState): void {
    const evaluation = state.evaluation;
    const disabled = state.appStatus !== 'ready' || state.busy || state.sketchMode === 'editing';
    const pickingPlane = state.sketchMode === 'picking-plane';

    this.#partLabelEl.textContent = evaluation?.state.name ?? 'Part1';
    this.#bodyCountEl.textContent = String(evaluation?.featureCount ?? 0);

    // Render Origin planes
    this.#originListEl.replaceChildren();
    for (const plane of ORIGIN_PLANES) {
      const visible = state.originPlanes[plane.id];
      const item = createEl('li', {
        className: pickingPlane
          ? 'tree-item tree-origin-pickable'
          : visible
            ? 'tree-item tree-origin-visible'
            : 'tree-item',
        testId: `origin-plane-${plane.id}`,
        dataset: { visible: String(visible), pickable: String(pickingPlane) },
      });

      const btn = createEl(
        'button',
        {
          className: 'tree-item-main',
          title: pickingPlane
            ? `Start sketch on ${plane.label} (${plane.axes})`
            : `Toggle ${plane.label} (${plane.axes}) visibility`,
          attrs: { type: 'button', 'aria-pressed': String(visible) },
        },
        createIcon('plane', 14),
        createEl(
          'span',
          { className: 'tree-item-text' },
          createEl('span', { className: 'tree-item-name', text: plane.label }),
          createEl('span', {
            className: 'tree-item-meta',
            text: pickingPlane ? `Click to sketch on ${plane.axes}` : `${plane.axes} Reference Plane`,
          }),
        ),
      );
      btn.addEventListener('click', () => {
        if (pickingPlane && this.#callbacks.onPickOriginPlane !== undefined) {
          this.#callbacks.onPickOriginPlane(plane.id);
          return;
        }
        this.#callbacks.onToggleOriginPlane(plane.id);
      });

      const eyeIcon = createEl(
        'span',
        { className: visible ? 'tree-origin-eye active' : 'tree-origin-eye' },
        createIcon(visible ? 'eye' : 'eye-off', 13),
      );

      item.append(btn, eyeIcon);
      this.#originListEl.append(item);
    }

    // Render Solid Bodies / Features
    this.#featureListEl.replaceChildren();
    if (evaluation === null || evaluation.features.length === 0) {
      this.#featureListEl.append(
        createEl('li', {
          className: 'tree-empty',
          text: 'No solid features yet. Use SOLID → Box, Cylinder, or Sphere.',
        }),
      );
      return;
    }

    for (const feature of evaluation.features) {
      const selected = feature.id === state.selectedFeatureId;
      this.#featureListEl.append(this.#buildFeatureRow(feature, selected, disabled, state));
    }
  }
}
