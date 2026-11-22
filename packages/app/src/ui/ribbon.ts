import type { PrimitiveKind, StepSchema } from '@sjcad/kernel';
import { createEl, createIcon } from './dom.js';
import type { RibbonTab, StepExportScope, WorkbenchState } from './state.js';

export interface RibbonCallbacks {
  readonly onSelectTab: (tab: RibbonTab) => void;
  readonly onStartCreate: (kind: PrimitiveKind) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onExportStep: () => void;
  readonly onQuickExportStep: () => void;
  readonly onChangeExportSchema: (schema: StepSchema) => void;
  readonly onChangeExportScope: (scope: StepExportScope) => void;
}

export class RibbonBar {
  readonly element: HTMLElement;
  readonly #docTitleEl: HTMLSpanElement;
  readonly #statusBadgeEl: HTMLSpanElement;
  readonly #quickUndoBtn: HTMLButtonElement;
  readonly #quickRedoBtn: HTMLButtonElement;
  readonly #quickExportBtn: HTMLButtonElement;
  readonly #tabButtons: Record<RibbonTab, HTMLButtonElement>;
  readonly #solidPanel: HTMLDivElement;
  readonly #inspectPanel: HTMLDivElement;
  readonly #exportPanel: HTMLDivElement;

  readonly #createBoxBtn: HTMLButtonElement;
  readonly #createCylinderBtn: HTMLButtonElement;
  readonly #createSphereBtn: HTMLButtonElement;
  readonly #ribbonUndoBtn: HTMLButtonElement;
  readonly #ribbonRedoBtn: HTMLButtonElement;

  readonly #inspectTotalVolume: HTMLSpanElement;
  readonly #inspectSelectedVolume: HTMLSpanElement;
  readonly #inspectBoundingBox: HTMLSpanElement;
  readonly #inspectMeshStats: HTMLSpanElement;
  readonly #inspectFeatureCount: HTMLSpanElement;

  readonly #exportSchemaSelect: HTMLSelectElement;
  readonly #exportScopeSelect: HTMLSelectElement;
  readonly #exportStepBtn: HTMLButtonElement;
  readonly #stepStatusEl: HTMLSpanElement;

  constructor(callbacks: RibbonCallbacks) {
    this.element = createEl('header', { className: 'workbench-header' });

    // 1. Quick-Access Title Bar
    const brandGroup = createEl(
      'div',
      { className: 'header-brand' },
      createIcon('part', 18),
      createEl('span', { className: 'brand-name', text: 'SJ Cad' }),
      createEl('span', { className: 'brand-divider', text: '/' }),
    );
    this.#docTitleEl = createEl('span', { className: 'doc-title', text: 'Part1' });
    brandGroup.append(this.#docTitleEl);

    this.#quickUndoBtn = createEl(
      'button',
      {
        className: 'icon-btn',
        title: 'Undo (Ctrl+Z)',
        testId: 'quick-undo-btn',
        attrs: { type: 'button', 'aria-label': 'Undo' },
      },
      createIcon('undo', 15),
    );
    this.#quickUndoBtn.addEventListener('click', () => callbacks.onUndo());

    this.#quickRedoBtn = createEl(
      'button',
      {
        className: 'icon-btn',
        title: 'Redo (Ctrl+Y)',
        testId: 'quick-redo-btn',
        attrs: { type: 'button', 'aria-label': 'Redo' },
      },
      createIcon('redo', 15),
    );
    this.#quickRedoBtn.addEventListener('click', () => callbacks.onRedo());

    this.#quickExportBtn = createEl(
      'button',
      {
        className: 'quick-export-btn',
        title: 'Export ISO-10303-21 STEP',
        testId: 'quick-export-step-btn',
        attrs: { type: 'button' },
      },
      createIcon('export', 14),
      createEl('span', { text: 'Export STEP' }),
    );
    this.#quickExportBtn.addEventListener('click', () => callbacks.onQuickExportStep());

    this.#statusBadgeEl = createEl('span', {
      className: 'status-badge',
      text: 'loading',
      testId: 'status-badge',
      dataset: { status: 'loading' },
    });

    const quickTools = createEl(
      'div',
      { className: 'header-quick-tools' },
      this.#quickUndoBtn,
      this.#quickRedoBtn,
      createEl('span', { className: 'toolbar-sep' }),
      this.#quickExportBtn,
      this.#statusBadgeEl,
    );

    const topBar = createEl('div', { className: 'header-top-bar' }, brandGroup, quickTools);

    // 2. Fusion 360 Tab Strip
    const makeTab = (tab: RibbonTab, label: string, testId: string): HTMLButtonElement => {
      const btn = createEl('button', {
        className: 'ribbon-tab',
        text: label,
        testId,
        attrs: { type: 'button', role: 'tab' },
      });
      btn.addEventListener('click', () => callbacks.onSelectTab(tab));
      return btn;
    };

    const solidTab = makeTab('solid', 'SOLID', 'ribbon-tab-solid');
    const sketchTab = createEl(
      'button',
      {
        className: 'ribbon-tab ribbon-tab-disabled',
        title: '2D Parametric Sketcher — scheduled for Milestone 2',
        testId: 'ribbon-tab-sketch',
        attrs: { type: 'button', role: 'tab', disabled: 'true', 'aria-disabled': 'true' },
      },
      createEl('span', { text: 'SKETCH' }),
      createEl('span', { className: 'tab-pill', text: 'M2' }),
    );
    const inspectTab = makeTab('inspect', 'INSPECT', 'ribbon-tab-inspect');
    const exportTab = makeTab('export', 'EXPORT', 'ribbon-tab-export');

    this.#tabButtons = {
      solid: solidTab,
      inspect: inspectTab,
      export: exportTab,
    };

    const tabBar = createEl(
      'nav',
      { className: 'ribbon-tabs', attrs: { role: 'tablist', 'aria-label': 'Workbench tabs' } },
      solidTab,
      sketchTab,
      inspectTab,
      exportTab,
    );

    // 3. SOLID Ribbon Panel
    const makeRibbonBtn = (
      icon: 'box' | 'cylinder' | 'sphere' | 'undo' | 'redo' | 'export',
      label: string,
      testId: string,
      onClick: () => void,
      accent = false,
    ): HTMLButtonElement => {
      const btn = createEl(
        'button',
        {
          className: accent ? 'ribbon-action ribbon-action-accent' : 'ribbon-action',
          testId,
          attrs: { type: 'button' },
        },
        createIcon(icon, 18),
        createEl('span', { className: 'ribbon-action-label', text: label }),
      );
      btn.addEventListener('click', onClick);
      return btn;
    };

    this.#createBoxBtn = makeRibbonBtn('box', 'Box', 'create-box-btn', () =>
      callbacks.onStartCreate('box'),
    );
    this.#createCylinderBtn = makeRibbonBtn('cylinder', 'Cylinder', 'create-cylinder-btn', () =>
      callbacks.onStartCreate('cylinder'),
    );
    this.#createSphereBtn = makeRibbonBtn('sphere', 'Sphere', 'create-sphere-btn', () =>
      callbacks.onStartCreate('sphere'),
    );
    this.#ribbonUndoBtn = makeRibbonBtn('undo', 'Undo', 'ribbon-undo-btn', () =>
      callbacks.onUndo(),
    );
    this.#ribbonRedoBtn = makeRibbonBtn('redo', 'Redo', 'ribbon-redo-btn', () =>
      callbacks.onRedo(),
    );

    const createGroup = createEl(
      'div',
      { className: 'ribbon-group' },
      createEl(
        'div',
        { className: 'ribbon-group-actions' },
        this.#createBoxBtn,
        this.#createCylinderBtn,
        this.#createSphereBtn,
      ),
      createEl('div', { className: 'ribbon-group-title', text: 'CREATE PRIMITIVE' }),
    );

    const historyGroup = createEl(
      'div',
      { className: 'ribbon-group' },
      createEl(
        'div',
        { className: 'ribbon-group-actions' },
        this.#ribbonUndoBtn,
        this.#ribbonRedoBtn,
      ),
      createEl('div', { className: 'ribbon-group-title', text: 'HISTORY' }),
    );

    this.#solidPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-solid' },
      createGroup,
      historyGroup,
    );

    // 4. INSPECT Ribbon Panel
    const makeMetric = (label: string, testId: string): { box: HTMLElement; value: HTMLSpanElement } => {
      const value = createEl('span', { className: 'metric-value', text: '—', testId });
      const box = createEl(
        'div',
        { className: 'inspect-metric' },
        createEl('span', { className: 'metric-label', text: label }),
        value,
      );
      return { box, value };
    };

    const totalVol = makeMetric('Visible Volume', 'inspect-total-volume');
    const selectedVol = makeMetric('Selected Volume', 'inspect-selected-volume');
    const bboxMetric = makeMetric('Bounding Box (mm)', 'inspect-bounding-box');
    const meshMetric = makeMetric('Tessellation', 'inspect-mesh-stats');
    const featMetric = makeMetric('Features', 'inspect-feature-count');

    this.#inspectTotalVolume = totalVol.value;
    this.#inspectSelectedVolume = selectedVol.value;
    this.#inspectBoundingBox = bboxMetric.value;
    this.#inspectMeshStats = meshMetric.value;
    this.#inspectFeatureCount = featMetric.value;

    this.#inspectPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-inspect' },
      createEl(
        'div',
        { className: 'ribbon-group ribbon-group-wide' },
        createEl(
          'div',
          { className: 'inspect-strip' },
          totalVol.box,
          selectedVol.box,
          bboxMetric.box,
          meshMetric.box,
          featMetric.box,
        ),
        createEl('div', { className: 'ribbon-group-title', text: 'MASS & B-REP PROPERTIES' }),
      ),
    );

    // 5. EXPORT Ribbon Panel
    this.#exportSchemaSelect = createEl(
      'select',
      { className: 'cad-select', testId: 'export-schema-select', attrs: { 'aria-label': 'STEP Schema' } },
      createEl('option', { text: 'AP214 (Automotive)', attrs: { value: 'AP214' } }),
      createEl('option', { text: 'AP242 (Managed Model)', attrs: { value: 'AP242' } }),
      createEl('option', { text: 'AP203 (Config Control)', attrs: { value: 'AP203' } }),
    );
    this.#exportSchemaSelect.addEventListener('change', () => {
      callbacks.onChangeExportSchema(this.#exportSchemaSelect.value as StepSchema);
    });

    this.#exportScopeSelect = createEl(
      'select',
      { className: 'cad-select', testId: 'export-scope-select', attrs: { 'aria-label': 'Export Scope' } },
      createEl('option', { text: 'All Visible Solids', attrs: { value: 'visible' } }),
      createEl('option', { text: 'Selected Solid Only', attrs: { value: 'selected' } }),
    );
    this.#exportScopeSelect.addEventListener('change', () => {
      callbacks.onChangeExportScope(this.#exportScopeSelect.value as StepExportScope);
    });

    this.#exportStepBtn = makeRibbonBtn(
      'export',
      'Export STEP',
      'export-step-btn',
      () => callbacks.onExportStep(),
      true,
    );

    this.#stepStatusEl = createEl('span', {
      className: 'step-status-pill',
      text: 'Ready to export ISO-10303-21 STEP',
      testId: 'step-status',
    });

    this.#exportPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-export' },
      createEl(
        'div',
        { className: 'ribbon-group' },
        createEl(
          'div',
          { className: 'export-controls-row' },
          createEl(
            'label',
            { className: 'inline-field' },
            createEl('span', { className: 'inline-field-label', text: 'Schema' }),
            this.#exportSchemaSelect,
          ),
          createEl(
            'label',
            { className: 'inline-field' },
            createEl('span', { className: 'inline-field-label', text: 'Scope' }),
            this.#exportScopeSelect,
          ),
          this.#exportStepBtn,
          this.#stepStatusEl,
        ),
        createEl('div', { className: 'ribbon-group-title', text: 'EXACT B-REP INTERCHANGE (ISO-10303-21)' }),
      ),
    );

    const ribbonDeck = createEl(
      'div',
      { className: 'ribbon-deck' },
      this.#solidPanel,
      this.#inspectPanel,
      this.#exportPanel,
    );

    this.element.append(topBar, tabBar, ribbonDeck);
  }

  render(state: WorkbenchState): void {
    const evaluation = state.evaluation;
    this.#docTitleEl.textContent = evaluation?.state.name ?? 'Part1';

    this.#statusBadgeEl.dataset['status'] = state.appStatus;
    this.#statusBadgeEl.textContent = state.appStatus;

    const ready = state.appStatus === 'ready' && !state.busy;
    const canUndo = ready && (evaluation?.canUndo ?? false);
    const canRedo = ready && (evaluation?.canRedo ?? false);

    this.#quickUndoBtn.disabled = !canUndo;
    this.#quickRedoBtn.disabled = !canRedo;
    this.#ribbonUndoBtn.disabled = !canUndo;
    this.#ribbonRedoBtn.disabled = !canRedo;

    this.#createBoxBtn.disabled = !ready;
    this.#createCylinderBtn.disabled = !ready;
    this.#createSphereBtn.disabled = !ready;

    const exporting = state.stepStatus.state === 'exporting';
    this.#quickExportBtn.disabled = !ready || exporting;
    this.#exportStepBtn.disabled = !ready || exporting;

    for (const tab of ['solid', 'inspect', 'export'] as const) {
      const btn = this.#tabButtons[tab];
      const active = state.activeTab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    }

    this.#solidPanel.hidden = state.activeTab !== 'solid';
    this.#inspectPanel.hidden = state.activeTab !== 'inspect';
    this.#exportPanel.hidden = state.activeTab !== 'export';

    // Update INSPECT telemetry
    if (evaluation === null) {
      this.#inspectTotalVolume.textContent = '—';
      this.#inspectSelectedVolume.textContent = '—';
      this.#inspectBoundingBox.textContent = '—';
      this.#inspectMeshStats.textContent = '—';
      this.#inspectFeatureCount.textContent = '—';
    } else {
      this.#inspectTotalVolume.textContent = `${evaluation.totalVisibleVolume.toFixed(2)} mm³`;
      const selected = evaluation.features.find((f) => f.id === state.selectedFeatureId);
      this.#inspectSelectedVolume.textContent =
        selected !== undefined ? `${selected.volume.toFixed(2)} mm³ (${selected.name})` : 'None';
      if (evaluation.boundingBox === null) {
        this.#inspectBoundingBox.textContent = 'Empty';
      } else {
        const dx = evaluation.boundingBox.max[0] - evaluation.boundingBox.min[0];
        const dy = evaluation.boundingBox.max[1] - evaluation.boundingBox.min[1];
        const dz = evaluation.boundingBox.max[2] - evaluation.boundingBox.min[2];
        this.#inspectBoundingBox.textContent = `${dx.toFixed(1)} × ${dy.toFixed(1)} × ${dz.toFixed(1)}`;
      }
      this.#inspectMeshStats.textContent = `${String(evaluation.totalTriangleCount)} tris / ${String(evaluation.totalVertexCount)} verts`;
      this.#inspectFeatureCount.textContent = `${String(evaluation.visibleFeatureCount)} / ${String(evaluation.featureCount)} visible`;
    }

    // Update EXPORT controls & status
    if (this.#exportSchemaSelect.value !== state.exportSchema) {
      this.#exportSchemaSelect.value = state.exportSchema;
    }
    if (this.#exportScopeSelect.value !== state.exportScope) {
      this.#exportScopeSelect.value = state.exportScope;
    }

    this.#stepStatusEl.textContent = state.stepStatus.message;
    this.#stepStatusEl.dataset['state'] = state.stepStatus.state;
    if (state.stepStatus.state === 'valid') {
      this.#stepStatusEl.dataset['stepValid'] = 'true';
      if (state.stepStatus.bytes !== null) {
        this.#stepStatusEl.dataset['stepBytes'] = String(state.stepStatus.bytes);
      }
    } else if (state.stepStatus.state === 'error') {
      this.#stepStatusEl.dataset['stepValid'] = 'false';
      delete this.#stepStatusEl.dataset['stepBytes'];
    } else {
      delete this.#stepStatusEl.dataset['stepValid'];
      delete this.#stepStatusEl.dataset['stepBytes'];
    }
  }
}
