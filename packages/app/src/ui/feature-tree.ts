import type { EvaluatedFeature, FeatureId } from '@sjcad/kernel';
import type { OriginPlaneId } from '../viewport/reference-geometry.js';
import { createEl, createIcon, resolveFeatureIcon, type IconName } from './dom.js';
import { createBadge, createDivRow, createFieldGroup } from './panel-helpers.js';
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

function createTreeText(name: string, meta: string): HTMLSpanElement {
  return createEl(
    'span',
    { className: 'tree-item-text' },
    createBadge(name, 'tree-item-name'),
    createBadge(meta, 'tree-item-meta'),
  );
}

export class FeatureTreePanel {
  readonly element: HTMLElement;
  readonly #callbacks: FeatureTreeCallbacks;
  readonly #partLabelEl: HTMLSpanElement;
  readonly #bodyCountEl: HTMLSpanElement;
  readonly #originListEl: HTMLUListElement;
  readonly #featureListEl: HTMLUListElement;

  constructor(callbacks: FeatureTreeCallbacks) {
    this.#callbacks = callbacks;

    this.#partLabelEl = createBadge('Part1', 'tree-part-name');
    this.#bodyCountEl = createBadge('0', 'tree-count-pill');

    const header = createDivRow(
      'sidebar-header',
      createDivRow('sidebar-title-group', createIcon('part', 15), createBadge('FeatureManager', 'sidebar-title')),
      this.#bodyCountEl,
    );
    const rootRow = createDivRow('tree-root-row', createIcon('part', 14), this.#partLabelEl);

    const makeSection = (title: string, cls: string, list: HTMLUListElement) =>
      createEl('section', { className: cls }, createEl('h2', { className: 'tree-section-title', text: title }), list);

    this.#originListEl = createEl('ul', { className: 'tree-list' });
    this.#featureListEl = createEl('ul', { className: 'tree-list' });

    this.element = createFieldGroup(
      'feature-tree',
      'feature-tree',
      header,
      rootRow,
      makeSection('ORIGIN', 'tree-section', this.#originListEl),
      makeSection('SOLID BODIES / FEATURES', 'tree-section tree-section-grow', this.#featureListEl),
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
      className: [
        'tree-item',
        selected && 'tree-item-selected',
        isPickableDatumPlane && 'tree-datum-pickable',
        !feature.visible && 'tree-item-hidden',
        isSuppressedVisual && 'tree-item-suppressed',
        feature.rolledBack && 'tree-item-rolled-back',
      ]
        .filter(Boolean)
        .join(' '),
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

    const mainTitle = isPickableDatumPlane
      ? `Start sketch on ${feature.name}`
      : feature.rolledBack
        ? `${feature.name} (rolled back)`
        : isSuppressedVisual
          ? `${feature.name} (suppressed)`
          : `${feature.name} — double-click to edit`;

    const mainBtn = createEl(
      'button',
      { className: 'tree-item-main', title: mainTitle, attrs: { type: 'button' } },
      createIcon(resolveFeatureIcon(feature.kind), 15),
      createTreeText(
        feature.name,
        isPickableDatumPlane
          ? `Click to sketch on ${feature.name}`
          : formatFeatureSummary(feature, state.displayUnit),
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
      if (!disabled && !isInactive) this.#callbacks.onEditFeature(feature.id);
    });

    const mkB = (
      className: string,
      title: string,
      testId: string,
      ariaLabel: string,
      icon: IconName,
      isDisabled: boolean,
      onClick: () => void,
      pressed?: boolean,
    ): HTMLButtonElement => {
      const btn = createEl(
        'button',
        {
          className,
          title,
          testId,
          attrs: {
            type: 'button',
            'aria-label': ariaLabel,
            ...(pressed !== undefined ? { 'aria-pressed': String(pressed) } : {}),
          },
        },
        createIcon(icon, 14),
      );
      btn.disabled = isDisabled;
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        onClick();
      });
      return btn;
    };

    const suppressLabel = feature.suppressed
      ? `Unsuppress ${feature.name}`
      : `Suppress ${feature.name}`;
    const actions = createDivRow(
      'tree-item-actions',
      mkB(
        feature.visible ? 'tree-action-btn' : 'tree-action-btn tree-action-muted',
        feature.visible ? 'Hide body' : 'Show body',
        `tree-feature-toggle-${feature.id}`,
        feature.visible ? `Hide ${feature.name}` : `Show ${feature.name}`,
        feature.visible ? 'eye' : 'eye-off',
        disabled,
        () => this.#callbacks.onToggleFeatureVisibility(feature.id),
        feature.visible,
      ),
      mkB(
        feature.suppressed ? 'tree-action-btn tree-action-suppressed' : 'tree-action-btn',
        suppressLabel,
        `tree-suppress-${feature.id}`,
        suppressLabel,
        'suppress',
        disabled || feature.rolledBack,
        () => this.#callbacks.onToggleFeatureSuppressed(feature.id),
        feature.suppressed,
      ),
      mkB(
        'tree-action-btn',
        isInactive ? `Cannot edit inactive feature ${feature.name}` : `Edit ${feature.name}`,
        `tree-feature-edit-${feature.id}`,
        `Edit ${feature.name}`,
        'edit',
        disabled || isInactive,
        () => {
          if (!isInactive) this.#callbacks.onEditFeature(feature.id);
        },
      ),
      mkB(
        'tree-action-btn tree-action-danger',
        `Delete ${feature.name}`,
        `tree-feature-delete-${feature.id}`,
        `Delete ${feature.name}`,
        'trash',
        disabled,
        () => this.#callbacks.onDeleteFeature(feature.id),
      ),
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
        createTreeText(
          plane.label,
          pickingPlane ? `Click to sketch on ${plane.axes}` : `${plane.axes} Reference Plane`,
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
