import type {
  FeatureId,
  ParameterUnit,
} from '@sjcad/kernel';
import type {
  BeltSizeSystem,
  BeltStylePreset,
  GrainLockMode,
  GussetConstructionKind,
  SquishElasticityPreset,
  WalletStyleKind,
  WatchStrapStyleKind,
} from '@sjcad/leather';
import type {
  CastingShrinkPresetId,
  DxfVersion,
  LaserPalettePreset,
  ResinPrinterPresetId,
} from '@sjcad/interchange';
import type {
  ClickerDieBatchRequestParams,
  ClickerDieBatchResultPayload,
  HpglKnifeMode,
  LeatherNestingRequestParams,
  LeatherNestingResultPayload,
  LeatherPatternRequestParams,
  LeatherPatternResultPayload,
  StudioMetadataPayload,
  Tier1Export2DRequestParams,
  Tier1Export2DResultPayload,
  Tier1Export3DRequestParams,
  Tier1Export3DResultPayload,
  UnrollSquishRequestParams,
  UnrollSquishResultPayload,
  UnrollSurfacePreset,
  LeatherStudioTemplateKind,
  WorkerEvaluatedParameterRow,
} from '../worker/protocol.js';
import type { StrainHeatmapChannel } from '../viewport/strain-heatmap.js';
import { createEl } from './dom.js';
import {
  computeReciprocalShrinkFactor,
  isReferenceDefaultShrinkPreset,
  REFERENCE_DEFAULT_SHRINK_WARNING,
  UI_CASTING_SHRINK_PRESETS,
  UI_RESIN_CHORD_PRESETS,
  type Export3DMachineMode,
  type ShrinkPresetChoice,
} from './shop-readiness.js';
import type { WorkbenchState } from './state.js';
import {
  buildParameterRows,
  computeReorderRangeSummary,
  listBindableFieldsForFeature,
  parseOptionalTonnageFactorInput,
  SUPPORTED_PARAMETER_UNITS,
  validateParameterDraftInput,
  type StudioDrawerTab,
} from './studio-state.js';

export interface StudioDrawerCallbacks {
  readonly onClose: () => void;
  readonly onSelectTab: (tab: StudioDrawerTab) => void;
  readonly onSetParameter: (name: string, expression: string, unit: ParameterUnit) => void;
  readonly onDeleteParameter: (name: string) => void;
  readonly onSetBinding: (featureId: FeatureId, targetPath: string, expression: string) => void;
  readonly onClearBinding: (featureId: FeatureId, targetPath: string) => void;
  readonly onReorderFeature: (featureId: FeatureId, targetIndex: number) => void;
  readonly onRunUnrollSquish: (params: UnrollSquishRequestParams) => void;
  readonly onChangeHeatmapChannel: (channel: StrainHeatmapChannel) => void;
  readonly onClearHeatmap: () => void;
  readonly onBuildLeatherPattern: (params: LeatherPatternRequestParams) => void;
  readonly onRunLeatherNesting: (params: LeatherNestingRequestParams) => void;
  readonly onExportTier12D: (params: Tier1Export2DRequestParams) => void;
  readonly onExportTier13D: (params: Tier1Export3DRequestParams) => void;
  readonly onValidateClickerDieBatch?: (params: ClickerDieBatchRequestParams) => void;
}

export interface StudioDrawerRuntimeState {
  readonly open: boolean;
  readonly activeTab: StudioDrawerTab;
  readonly busy: boolean;
  readonly metadata: StudioMetadataPayload | null;
  readonly paramsAlert: { readonly code: string; readonly message: string } | null;
  readonly evaluatedParameters?: readonly WorkerEvaluatedParameterRow[] | undefined;
  readonly parameterTableError?: string | null | undefined;
  readonly reorderRangesByFeature?:
    | Readonly<Record<FeatureId, readonly [number, number]>>
    | undefined;
  readonly unrollResult: UnrollSquishResultPayload | null;
  readonly heatmapChannel: StrainHeatmapChannel;
  readonly unrollError: string | null;
  readonly leatherPattern: LeatherPatternResultPayload | null;
  readonly leatherNesting: LeatherNestingResultPayload | null;
  readonly leatherError: string | null;
  readonly lastSvgExport: Tier1Export2DResultPayload | null;
  readonly lastDxfExport: Tier1Export2DResultPayload | null;
  readonly lastClickerExport: Tier1Export2DResultPayload | null;
  readonly lastTiledExport: Tier1Export2DResultPayload | null;
  readonly lastHpglExport?: Tier1Export2DResultPayload | null | undefined;
  readonly lastBatchReport?: ClickerDieBatchResultPayload | null | undefined;
  readonly last3DExport: Tier1Export3DResultPayload | null;
  readonly exportError: string | null;
}

function mountSafeSvgPreview(container: HTMLElement, svgText: string, emptyLabel: string): void {
  container.replaceChildren();
  if (svgText.trim().length === 0) {
    container.append(createEl('div', { className: 'studio-preview-empty', text: emptyLabel }));
    return;
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const root = doc.documentElement;
    if (root === null || root.nodeName.toLowerCase() !== 'svg') {
      container.append(createEl('div', { className: 'studio-preview-empty', text: 'SVG preview unavailable' }));
      return;
    }
    const imported = document.importNode(root, true) as unknown as SVGSVGElement;
    imported.removeAttribute('width');
    imported.removeAttribute('height');
    imported.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    imported.classList.add('studio-preview-svg');
    // Ensure high contrast strokes on dark canvas for black LightBurn cut lines (set on <g> or primitives)
    const paths = imported.querySelectorAll('g, path, line, polyline, polygon, circle, ellipse, rect');
    for (const el of paths) {
      const stroke = el.getAttribute('stroke');
      if (stroke === '#000000' || stroke === 'black') {
        el.setAttribute('stroke', '#7dd3fc');
      } else if (stroke === '#0000FF') {
        el.setAttribute('stroke', '#60a5fa');
      }
    }
    container.append(imported);
  } catch {
    container.append(createEl('div', { className: 'studio-preview-empty', text: 'SVG preview parse failed' }));
  }
}

export class StudioDrawer {
  readonly element: HTMLElement;
  readonly #callbacks: StudioDrawerCallbacks;
  readonly #tabButtons: Record<StudioDrawerTab, HTMLButtonElement>;
  readonly #panes: Record<StudioDrawerTab, HTMLDivElement>;

  // Tab 1: Parameters & Timeline Reorder
  readonly #paramsAlertEl: HTMLDivElement;
  readonly #paramNameInput: HTMLInputElement;
  readonly #paramExprInput: HTMLInputElement;
  readonly #paramUnitSelect: HTMLSelectElement;
  readonly #paramSaveBtn: HTMLButtonElement;
  readonly #paramTableBody: HTMLTableSectionElement;
  readonly #bindingFeatureSelect: HTMLSelectElement;
  readonly #bindingFieldSelect: HTMLSelectElement;
  readonly #bindingExprInput: HTMLInputElement;
  readonly #bindingApplyBtn: HTMLButtonElement;
  readonly #bindingListEl: HTMLDivElement;
  readonly #reorderFeatureSelect: HTMLSelectElement;
  readonly #reorderRangeLabel: HTMLSpanElement;
  readonly #reorderEarlierBtn: HTMLButtonElement;
  readonly #reorderLaterBtn: HTMLButtonElement;
  readonly #reorderTargetInput: HTMLInputElement;
  readonly #reorderMoveToBtn: HTMLButtonElement;

  // Tab 2: Unroll / Squish
  readonly #unrollSurfaceSelect: HTMLSelectElement;
  readonly #unrollPresetSelect: HTMLSelectElement;
  readonly #unrollHideSelect: HTMLSelectElement;
  readonly #unrollStretchOverrideInput: HTMLInputElement;
  readonly #unrollChannelSelect: HTMLSelectElement;
  readonly #unrollRunBtn: HTMLButtonElement;
  readonly #unrollClearBtn: HTMLButtonElement;
  readonly #unrollErrorEl: HTMLDivElement;
  readonly #unrollAlgoBadge: HTMLSpanElement;
  readonly #unrollEdgeErrVal: HTMLSpanElement;
  readonly #unrollStrainVal: HTMLSpanElement;
  readonly #unrollHideBadge: HTMLSpanElement;
  readonly #unrollSquishBackVal: HTMLSpanElement;
  readonly #unrollLegendMin: HTMLSpanElement;
  readonly #unrollLegendMax: HTMLSpanElement;
  readonly #unrollSvgPreview: HTMLDivElement;

  // Tab 3: Leathercraft & Hide Nesting
  readonly #leatherTemplateSelect: HTMLSelectElement;
  readonly #leatherHideSelect: HTMLSelectElement;
  readonly #leatherHideMeta: HTMLDivElement;
  readonly #beltOptionsRow: HTMLDivElement;
  readonly #beltSystemSelect: HTMLSelectElement;
  readonly #beltSizeInput: HTMLInputElement;
  readonly #beltWidthSelect: HTMLSelectElement;
  readonly #beltStyleSelect: HTMLSelectElement;
  readonly #walletOptionsRow: HTMLDivElement;
  readonly #walletStyleSelect: HTMLSelectElement;
  readonly #strapOptionsRow: HTMLDivElement;
  readonly #strapStyleSelect: HTMLSelectElement;
  readonly #gussetOptionsRow: HTMLDivElement;
  readonly #gussetKindSelect: HTMLSelectElement;
  readonly #gussetDepthInput: HTMLInputElement;
  readonly #leatherBuildBtn: HTMLButtonElement;
  readonly #leatherErrorEl: HTMLDivElement;
  readonly #leatherPatternSummary: HTMLDivElement;
  readonly #nestingSheetWInput: HTMLInputElement;
  readonly #nestingSheetHInput: HTMLInputElement;
  readonly #nestingGrainLockSelect: HTMLSelectElement;
  readonly #nestingIncludeScarsCheckbox: HTMLInputElement;
  readonly #nestingQtyInput: HTMLInputElement;
  readonly #nestingRunBtn: HTMLButtonElement;
  readonly #nestingUtilVal: HTMLSpanElement;
  readonly #nestingGrainErrVal: HTMLSpanElement;
  readonly #nestingPlacedVal: HTMLSpanElement;
  readonly #nestingVerifyBadge: HTMLSpanElement;
  readonly #leatherSvgPreview: HTMLDivElement;

  // Tab 4: Tier-1 Production Export
  readonly #tier1SourceLabel: HTMLSpanElement;
  readonly #tier1ErrorEl: HTMLDivElement;
  readonly #tier1SvgPaletteSelect: HTMLSelectElement;
  readonly #tier1KerfSelect: HTMLSelectElement;
  readonly #tier1ExportSvgBtn: HTMLButtonElement;
  readonly #tier1SvgStatus: HTMLDivElement;
  readonly #tier1DxfVersionSelect: HTMLSelectElement;
  readonly #tier1ExportDxfBtn: HTMLButtonElement;
  readonly #tier1DxfStatus: HTMLDivElement;
  readonly #tier1ClickerTonnageInput: HTMLInputElement;
  readonly #tier1ExportClickerBtn: HTMLButtonElement;
  readonly #tier1ClickerStatus: HTMLDivElement;
  readonly #tier1ClickerPresses: HTMLDivElement;
  readonly #tier1ExportTiledBtn: HTMLButtonElement;
  readonly #tier1TiledStatus: HTMLDivElement;
  readonly #tier1ExportStlBtn: HTMLButtonElement;
  readonly #tier1Export3mfBtn: HTMLButtonElement;
  readonly #tier1ExportSetupMdBtn: HTMLButtonElement;
  readonly #tier1ExportSetupJsonBtn: HTMLButtonElement;
  readonly #tier13dStatus: HTMLDivElement;
  // M4.4 Below-the-Fold HPGL/PLT & Multi-Die Batch
  readonly #tier1HpglKnifeModeSelect: HTMLSelectElement;
  readonly #tier1HpglBladeOffsetInput: HTMLInputElement;
  readonly #tier1ExportHpglBtn: HTMLButtonElement;
  readonly #tier1HpglStatus: HTMLDivElement;
  readonly #tier1BatchBedWInput: HTMLInputElement;
  readonly #tier1BatchBedHInput: HTMLInputElement;
  readonly #tier1BatchTonnageInput: HTMLInputElement;
  readonly #tier1BatchValidateBtn: HTMLButtonElement;
  readonly #tier1BatchStatus: HTMLDivElement;
  readonly #tier1BatchPresses: HTMLDivElement;

  #lastFeatureOptionKey = '';
  #lastBindingFieldKey = '';
  #lastMetadataKey = '';
  #lastUnrollSvg = '';
  #lastLeatherSvg = '';

  constructor(callbacks: StudioDrawerCallbacks) {
    this.#callbacks = callbacks;

    const closeBtn = createEl('button', {
      className: 'studio-close-btn',
      text: '×',
      title: 'Close Studio Drawer (Esc)',
      testId: 'studio-drawer-close-btn',
      attrs: { type: 'button', 'aria-label': 'Close Studio Drawer' },
    });
    closeBtn.addEventListener('click', () => callbacks.onClose());

    const header = createEl(
      'div',
      { className: 'studio-drawer-header' },
      createEl('span', { className: 'studio-drawer-title', text: 'SJ CAD STUDIO (M4)' }),
      closeBtn,
    );

    const makeTabBtn = (tab: StudioDrawerTab, label: string): HTMLButtonElement => {
      const btn = createEl('button', {
        className: 'studio-tab-btn',
        text: label,
        testId: `studio-tab-${tab}`,
        attrs: { type: 'button', role: 'tab' },
      });
      btn.addEventListener('click', () => callbacks.onSelectTab(tab));
      return btn;
    };

    this.#tabButtons = {
      params: makeTabBtn('params', 'Params (fx)'),
      unroll: makeTabBtn('unroll', 'Unroll'),
      leather: makeTabBtn('leather', 'Leather'),
      export2d: makeTabBtn('export2d', 'Tier-1 Export'),
    };

    const tabStrip = createEl(
      'div',
      { className: 'studio-tab-strip', attrs: { role: 'tablist' } },
      this.#tabButtons.params,
      this.#tabButtons.unroll,
      this.#tabButtons.leather,
      this.#tabButtons.export2d,
    );

    // ==================== PANE 1: PARAMETERS & TIMELINE REORDER ====================
    this.#paramsAlertEl = createEl('div', {
      className: 'studio-alert',
      testId: 'studio-params-alert',
      attrs: { role: 'alert' },
    });
    this.#paramsAlertEl.hidden = true;

    this.#paramNameInput = createEl('input', {
      className: 'studio-input',
      testId: 'param-name-input',
      attrs: { type: 'text', placeholder: 'Name (e.g. W)', 'aria-label': 'Parameter name' },
    });
    this.#paramExprInput = createEl('input', {
      className: 'studio-input studio-input-grow',
      testId: 'param-expr-input',
      attrs: { type: 'text', placeholder: 'Expr (e.g. 35 mm)', 'aria-label': 'Parameter expression' },
    });
    this.#paramUnitSelect = createEl(
      'select',
      {
        className: 'studio-select',
        testId: 'param-unit-select',
        attrs: { 'aria-label': 'Parameter unit' },
      },
      ...SUPPORTED_PARAMETER_UNITS.map((u) =>
        createEl('option', { text: u, attrs: { value: u } }),
      ),
    );
    this.#paramUnitSelect.value = 'mm';

    this.#paramSaveBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Save',
      testId: 'param-save-btn',
      attrs: { type: 'button' },
    });
    this.#paramSaveBtn.addEventListener('click', () => {
      const check = validateParameterDraftInput(
        this.#paramNameInput.value,
        this.#paramExprInput.value,
      );
      if (!check.ok) {
        this.#showLocalParamError('INVALID_INPUT', check.error);
        return;
      }
      this.#callbacks.onSetParameter(
        check.name,
        check.expression,
        this.#paramUnitSelect.value as ParameterUnit,
      );
    });

    this.#paramTableBody = createEl('tbody');
    const paramTable = createEl(
      'table',
      { className: 'studio-table', testId: 'param-table' },
      createEl(
        'thead',
        {},
        createEl(
          'tr',
          {},
          createEl('th', { text: 'Name' }),
          createEl('th', { text: 'Expression' }),
          createEl('th', { text: 'Evaluated' }),
          createEl('th', { text: '' }),
        ),
      ),
      this.#paramTableBody,
    );

    this.#bindingFeatureSelect = createEl('select', {
      className: 'studio-select',
      testId: 'binding-feature-select',
      attrs: { 'aria-label': 'Target feature for parameter binding' },
    });
    this.#bindingFieldSelect = createEl('select', {
      className: 'studio-select',
      testId: 'binding-field-select',
      attrs: { 'aria-label': 'Target field for parameter binding' },
    });
    this.#bindingExprInput = createEl('input', {
      className: 'studio-input studio-input-grow',
      testId: 'binding-expr-input',
      attrs: { type: 'text', placeholder: 'Expression (e.g. W)', 'aria-label': 'Binding expression' },
    });
    this.#bindingApplyBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Bind',
      testId: 'binding-apply-btn',
      attrs: { type: 'button' },
    });
    this.#bindingApplyBtn.addEventListener('click', () => {
      const featureId = this.#bindingFeatureSelect.value;
      const targetPath = this.#bindingFieldSelect.value;
      const expression = this.#bindingExprInput.value.trim();
      if (featureId.length === 0 || targetPath.length === 0 || expression.length === 0) {
        this.#showLocalParamError(
          'INVALID_BINDING',
          'Select a feature, target field, and enter an expression to bind.',
        );
        return;
      }
      this.#callbacks.onSetBinding(featureId, targetPath, expression);
    });
    this.#bindingListEl = createEl('div', { className: 'studio-binding-list', testId: 'binding-list' });

    this.#reorderFeatureSelect = createEl('select', {
      className: 'studio-select studio-input-grow',
      testId: 'reorder-feature-select',
      attrs: { 'aria-label': 'Feature to reorder in timeline' },
    });
    this.#reorderRangeLabel = createEl('span', {
      className: 'studio-hint-text',
      text: 'Valid range: —',
      testId: 'reorder-range-label',
    });
    this.#reorderEarlierBtn = createEl('button', {
      className: 'studio-btn',
      text: '← Move Earlier',
      testId: 'reorder-move-earlier-btn',
      attrs: { type: 'button' },
    });
    this.#reorderLaterBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Move Later →',
      testId: 'reorder-move-later-btn',
      attrs: { type: 'button' },
    });
    this.#reorderTargetInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'reorder-target-index-input',
      attrs: { type: 'number', min: '0', step: '1', value: '0', 'aria-label': 'Target timeline index' },
    });
    this.#reorderMoveToBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Move To #',
      testId: 'reorder-move-to-btn',
      attrs: { type: 'button' },
    });

    const paramsPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'studio-pane-params' },
      this.#paramsAlertEl,
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'USER PARAMETERS & EQUATIONS (M3.4b)' }),
        createEl(
          'div',
          { className: 'studio-row' },
          this.#paramNameInput,
          this.#paramExprInput,
          this.#paramUnitSelect,
          this.#paramSaveBtn,
        ),
        paramTable,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'FEATURE PARAMETER BINDINGS' }),
        createEl(
          'div',
          { className: 'studio-row' },
          this.#bindingFeatureSelect,
          this.#bindingFieldSelect,
        ),
        createEl(
          'div',
          { className: 'studio-row' },
          this.#bindingExprInput,
          this.#bindingApplyBtn,
        ),
        this.#bindingListEl,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'TIMELINE REORDER (DEPENDENCY-SAFE)' }),
        createEl('div', { className: 'studio-row' }, this.#reorderFeatureSelect),
        this.#reorderRangeLabel,
        createEl(
          'div',
          { className: 'studio-row' },
          this.#reorderEarlierBtn,
          this.#reorderLaterBtn,
        ),
        createEl(
          'div',
          { className: 'studio-row' },
          createEl('span', { className: 'studio-inline-label', text: 'Target index:' }),
          this.#reorderTargetInput,
          this.#reorderMoveToBtn,
        ),
      ),
    );

    // ==================== PANE 2: UNROLL / SQUISH ====================
    this.#unrollSurfaceSelect = createEl(
      'select',
      { className: 'studio-select studio-input-grow', testId: 'unroll-surface-select', attrs: { 'aria-label': '3D Surface Preset' } },
      createEl('option', { text: 'Doubly-Curved Dome (Squish)', attrs: { value: 'dome' } }),
      createEl('option', { text: 'Hyperbolic Saddle (Squish)', attrs: { value: 'saddle' } }),
      createEl('option', { text: 'Cone Frustum (Exact Analytic)', attrs: { value: 'cone-frustum' } }),
      createEl('option', { text: 'Ruled Loft (Developable Hinge)', attrs: { value: 'ruled-loft' } }),
    );
    this.#unrollPresetSelect = createEl(
      'select',
      { className: 'studio-select studio-input-grow', testId: 'unroll-preset-select', attrs: { 'aria-label': 'Squish Elasticity Preset' } },
      createEl('option', { text: 'leather-vegtan (ADR 006)', attrs: { value: 'leather-vegtan' } }),
      createEl('option', { text: 'leather-chrome (ADR 006)', attrs: { value: 'leather-chrome' } }),
      createEl('option', { text: 'rigid (Isotropic)', attrs: { value: 'rigid' } }),
      createEl('option', { text: 'stretch-only', attrs: { value: 'stretch-only' } }),
      createEl('option', { text: 'compress-only', attrs: { value: 'compress-only' } }),
    );
    this.#unrollHideSelect = createEl('select', {
      className: 'studio-select studio-input-grow',
      testId: 'unroll-hide-select',
      attrs: { 'aria-label': 'Hide material profile for strain check' },
    });
    this.#unrollStretchOverrideInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'unroll-stretch-override-input',
      attrs: {
        type: 'number',
        step: '0.5',
        min: '0',
        max: '100',
        placeholder: 'Auto (%)',
        'aria-label': 'Optional measured stretch limit percent',
      },
    });
    this.#unrollChannelSelect = createEl(
      'select',
      { className: 'studio-select', testId: 'unroll-channel-select', attrs: { 'aria-label': 'Heatmap strain channel' } },
      createEl('option', { text: 'Areal Strain', attrs: { value: 'areal' } }),
      createEl('option', { text: 'Max Stretch', attrs: { value: 'maxStretch' } }),
      createEl('option', { text: 'Min Stretch', attrs: { value: 'minStretch' } }),
    );
    this.#unrollChannelSelect.addEventListener('change', () => {
      callbacks.onChangeHeatmapChannel(this.#unrollChannelSelect.value as StrainHeatmapChannel);
    });

    this.#unrollRunBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Run Unroll / Squish',
      testId: 'unroll-run-btn',
      attrs: { type: 'button' },
    });
    this.#unrollRunBtn.addEventListener('click', () => {
      const rawOverride = this.#unrollStretchOverrideInput.value.trim();
      const parsedOverride = rawOverride.length > 0 ? Number(rawOverride) : null;
      callbacks.onRunUnrollSquish({
        surfacePreset: this.#unrollSurfaceSelect.value as UnrollSurfacePreset,
        elasticityPreset: this.#unrollPresetSelect.value as SquishElasticityPreset,
        hideId: this.#unrollHideSelect.value,
        ...(parsedOverride !== null && Number.isFinite(parsedOverride) && parsedOverride >= 0
          ? { measuredStretchOverridePct: parsedOverride }
          : {}),
      });
    });

    this.#unrollClearBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Clear 3D',
      testId: 'unroll-clear-btn',
      attrs: { type: 'button' },
    });
    this.#unrollClearBtn.addEventListener('click', () => callbacks.onClearHeatmap());

    this.#unrollErrorEl = createEl('div', { className: 'studio-alert', testId: 'unroll-error' });
    this.#unrollErrorEl.hidden = true;

    this.#unrollAlgoBadge = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'unroll-algo-badge' });
    this.#unrollEdgeErrVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'unroll-edge-err-val' });
    this.#unrollStrainVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'unroll-strain-val' });
    this.#unrollHideBadge = createEl('span', { className: 'studio-badge', text: 'Not run', testId: 'unroll-hide-badge' });
    this.#unrollSquishBackVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'unroll-squishback-val' });
    this.#unrollLegendMin = createEl('span', { text: '-0.0%' });
    this.#unrollLegendMax = createEl('span', { text: '+0.0%' });
    this.#unrollSvgPreview = createEl('div', { className: 'studio-svg-box', testId: 'unroll-svg-preview' });
    this.#unrollSvgPreview.append(
      createEl('div', { className: 'studio-preview-empty', text: 'Run Unroll / Squish to preview 2D flat pattern' }),
    );

    const unrollPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'studio-pane-unroll' },
      this.#unrollErrorEl,
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: '3D SURFACE FLATTENING & STRAIN (M4.2)' }),
        createEl('div', { className: 'studio-row' }, createEl('span', { className: 'studio-inline-label', text: 'Surface' }), this.#unrollSurfaceSelect),
        createEl('div', { className: 'studio-row' }, createEl('span', { className: 'studio-inline-label', text: 'Preset' }), this.#unrollPresetSelect),
        createEl('div', { className: 'studio-row' }, createEl('span', { className: 'studio-inline-label', text: 'Hide' }), this.#unrollHideSelect),
        createEl(
          'div',
          { className: 'studio-row' },
          createEl('span', { className: 'studio-inline-label', text: 'Limit %' }),
          this.#unrollStretchOverrideInput,
          this.#unrollChannelSelect,
        ),
        createEl('div', { className: 'studio-row' }, this.#unrollRunBtn, this.#unrollClearBtn),
      ),
      createEl(
        'section',
        { className: 'studio-section', testId: 'unroll-metrics' },
        createEl('div', { className: 'studio-metric-grid' },
          createEl('div', { className: 'studio-metric-cell' }, createEl('span', { className: 'studio-metric-k', text: 'Algorithm' }), this.#unrollAlgoBadge),
          createEl('div', { className: 'studio-metric-cell' }, createEl('span', { className: 'studio-metric-k', text: 'Max Edge Err' }), this.#unrollEdgeErrVal),
          createEl('div', { className: 'studio-metric-cell' }, createEl('span', { className: 'studio-metric-k', text: 'Max Areal / Stretch' }), this.#unrollStrainVal),
          createEl('div', { className: 'studio-metric-cell' }, createEl('span', { className: 'studio-metric-k', text: 'Hide Preset (OR-13)' }), this.#unrollHideBadge),
        ),
        createEl('div', { className: 'studio-metric-row' }, createEl('span', { className: 'studio-metric-k', text: 'SquishBack:' }), this.#unrollSquishBackVal),
        createEl(
          'div',
          { className: 'studio-legend', testId: 'unroll-legend' },
          this.#unrollLegendMin,
          createEl('div', { className: 'studio-legend-bar' }),
          this.#unrollLegendMax,
        ),
      ),
      this.#unrollSvgPreview,
    );

    // ==================== PANE 3: LEATHERCRAFT & HIDE NESTING ====================
    this.#leatherTemplateSelect = createEl(
      'select',
      { className: 'studio-select studio-input-grow', testId: 'leather-template-select', attrs: { 'aria-label': 'Leathercraft Product Template' } },
      createEl('option', { text: 'LG-1 Parametric Belt (US/EU + Tiled)', attrs: { value: 'belt' } }),
      createEl('option', { text: 'LG-2 Parametric Wallet (Multi-Panel)', attrs: { value: 'wallet' } }),
      createEl('option', { text: 'LG-5 Watch Strap (Tapered + Keepers)', attrs: { value: 'watch-strap' } }),
      createEl('option', { text: 'LG-3 Neutral-Axis Gusset', attrs: { value: 'gusset' } }),
    );
    this.#leatherHideSelect = createEl('select', {
      className: 'studio-select studio-input-grow',
      testId: 'leather-hide-select',
      attrs: { 'aria-label': 'Owner Hide Library Profile' },
    });
    this.#leatherHideMeta = createEl('div', {
      className: 'studio-hint-text',
      text: 'Loading owner hide library…',
      testId: 'leather-hide-meta',
    });

    this.#beltSystemSelect = createEl(
      'select',
      { className: 'studio-select', testId: 'leather-belt-system', attrs: { 'aria-label': 'Belt size system' } },
      createEl('option', { text: 'US (in)', attrs: { value: 'US' } }),
      createEl('option', { text: 'EU (cm)', attrs: { value: 'EU' } }),
    );
    this.#beltSizeInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'leather-belt-size',
      attrs: { type: 'number', value: '38', min: '26', max: '130', 'aria-label': 'Belt waist size' },
    });
    this.#beltWidthSelect = createEl(
      'select',
      { className: 'studio-select', testId: 'leather-belt-width', attrs: { 'aria-label': 'Belt width mm' } },
      createEl('option', { text: '38.1 mm (1.5")', attrs: { value: '38.1' } }),
      createEl('option', { text: '35.0 mm', attrs: { value: '35' } }),
      createEl('option', { text: '31.75 mm (1.25")', attrs: { value: '31.75' } }),
      createEl('option', { text: '40.0 mm', attrs: { value: '40' } }),
    );
    this.#beltStyleSelect = createEl(
      'select',
      { className: 'studio-select', testId: 'leather-belt-style', attrs: { 'aria-label': 'Belt style preset' } },
      createEl('option', { text: 'Dress', attrs: { value: 'dress' } }),
      createEl('option', { text: 'Heavy Gun', attrs: { value: 'heavy-gun' } }),
    );
    this.#beltOptionsRow = createEl(
      'div',
      { className: 'studio-row' },
      this.#beltSystemSelect,
      this.#beltSizeInput,
      this.#beltWidthSelect,
      this.#beltStyleSelect,
    );

    this.#walletStyleSelect = createEl(
      'select',
      { className: 'studio-select studio-input-grow', testId: 'leather-wallet-style', attrs: { 'aria-label': 'Wallet style' } },
      createEl('option', { text: 'Bifold Turned-Edge (Skived)', attrs: { value: 'bifold-turned' } }),
      createEl('option', { text: 'Slim Raw-Edge (Burnished)', attrs: { value: 'slim-raw-edge' } }),
    );
    this.#walletOptionsRow = createEl(
      'div',
      { className: 'studio-row' },
      createEl('span', { className: 'studio-inline-label', text: 'Style' }),
      this.#walletStyleSelect,
    );

    this.#strapStyleSelect = createEl(
      'select',
      { className: 'studio-select studio-input-grow', testId: 'leather-strap-style', attrs: { 'aria-label': 'Watch strap style' } },
      createEl('option', { text: 'Dress Standard (20/18)', attrs: { value: 'dress-standard' } }),
      createEl('option', { text: 'Heavy Tool (22/20)', attrs: { value: 'heavy-tool' } }),
    );
    this.#strapOptionsRow = createEl(
      'div',
      { className: 'studio-row' },
      createEl('span', { className: 'studio-inline-label', text: 'Style' }),
      this.#strapStyleSelect,
    );

    this.#gussetKindSelect = createEl(
      'select',
      { className: 'studio-select studio-input-grow', testId: 'leather-gusset-kind', attrs: { 'aria-label': 'Gusset construction kind' } },
      createEl('option', { text: 'Exterior Flush', attrs: { value: 'exterior-flush' } }),
      createEl('option', { text: 'Turned Interior', attrs: { value: 'turned-interior' } }),
      createEl('option', { text: 'Accordion', attrs: { value: 'accordion' } }),
    );
    this.#gussetDepthInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'leather-gusset-depth',
      attrs: { type: 'number', value: '110', min: '25', max: '260', 'aria-label': 'Gusset depth mm' },
    });
    this.#gussetOptionsRow = createEl(
      'div',
      { className: 'studio-row' },
      this.#gussetKindSelect,
      createEl('span', { className: 'studio-inline-label', text: 'Depth' }),
      this.#gussetDepthInput,
    );

    const syncTemplateOptionVisibility = (): void => {
      const kind = this.#leatherTemplateSelect.value as LeatherStudioTemplateKind;
      this.#beltOptionsRow.hidden = kind !== 'belt';
      this.#walletOptionsRow.hidden = kind !== 'wallet';
      this.#strapOptionsRow.hidden = kind !== 'watch-strap';
      this.#gussetOptionsRow.hidden = kind !== 'gusset';
    };
    this.#leatherTemplateSelect.value = 'wallet';
    syncTemplateOptionVisibility();
    this.#leatherTemplateSelect.addEventListener('change', syncTemplateOptionVisibility);

    this.#leatherBuildBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Build Pattern',
      testId: 'leather-build-btn',
      attrs: { type: 'button' },
    });
    this.#leatherBuildBtn.addEventListener('click', () => {
      const kind = this.#leatherTemplateSelect.value as LeatherStudioTemplateKind;
      callbacks.onBuildLeatherPattern({
        kind,
        hideId: this.#leatherHideSelect.value,
        beltSizeSystem: this.#beltSystemSelect.value as BeltSizeSystem,
        beltSizeValue: Number(this.#beltSizeInput.value) || 38,
        beltWidthMm: Number(this.#beltWidthSelect.value) || 38.1,
        beltStyle: this.#beltStyleSelect.value as BeltStylePreset,
        walletStyle: this.#walletStyleSelect.value as WalletStyleKind,
        watchStrapStyle: this.#strapStyleSelect.value as WatchStrapStyleKind,
        gussetKind: this.#gussetKindSelect.value as GussetConstructionKind,
        gussetDepthMm: Number(this.#gussetDepthInput.value) || 110,
      });
    });

    this.#leatherErrorEl = createEl('div', { className: 'studio-alert', testId: 'leather-error' });
    this.#leatherErrorEl.hidden = true;
    this.#leatherPatternSummary = createEl('div', {
      className: 'studio-status-line',
      text: 'Select a template and click Build Pattern.',
      testId: 'leather-pattern-summary',
    });

    this.#nestingSheetWInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'nesting-sheet-width',
      attrs: { type: 'number', value: '560', min: '250', max: '2400', 'aria-label': 'Hide sheet width mm' },
    });
    this.#nestingSheetHInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'nesting-sheet-height',
      attrs: { type: 'number', value: '360', min: '200', max: '1500', 'aria-label': 'Hide sheet height mm' },
    });
    this.#nestingGrainLockSelect = createEl(
      'select',
      { className: 'studio-select studio-input-grow', testId: 'nesting-grain-lock', attrs: { 'aria-label': 'Grain lock mode' } },
      createEl('option', { text: 'Locked 0° (Strict Grain)', attrs: { value: 'locked-0' } }),
      createEl('option', { text: 'Bidirectional 0° / 180°', attrs: { value: 'bidirectional-0-180' } }),
      createEl('option', { text: 'Orthogonal 90°', attrs: { value: 'orthogonal-90' } }),
      createEl('option', { text: 'Free Step (15°)', attrs: { value: 'free-step' } }),
    );
    this.#nestingIncludeScarsCheckbox = createEl('input', {
      testId: 'nesting-include-scars',
      attrs: { type: 'checkbox', checked: 'checked', 'aria-label': 'Include scar exclusion zones' },
    });
    this.#nestingQtyInput = createEl('input', {
      className: 'studio-input studio-input-tiny',
      testId: 'nesting-qty-input',
      attrs: { type: 'number', value: '1', min: '1', max: '4', 'aria-label': 'Nesting quantity multiplier' },
    });
    this.#nestingRunBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Run Hide Nesting (L-04)',
      testId: 'nesting-run-btn',
      attrs: { type: 'button' },
    });
    this.#nestingRunBtn.addEventListener('click', () => {
      callbacks.onRunLeatherNesting({
        hideId: this.#leatherHideSelect.value,
        sheetWidthMm: Number(this.#nestingSheetWInput.value) || 560,
        sheetHeightMm: Number(this.#nestingSheetHInput.value) || 360,
        includeScars: this.#nestingIncludeScarsCheckbox.checked,
        grainLock: this.#nestingGrainLockSelect.value as GrainLockMode,
        quantityMultiplier: Number(this.#nestingQtyInput.value) || 1,
        partSpacingMm: 4,
        randomSeed: 42,
      });
    });

    this.#nestingUtilVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'nesting-utilization-val' });
    this.#nestingGrainErrVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'nesting-grain-err-val' });
    this.#nestingPlacedVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'nesting-placed-val' });
    this.#nestingVerifyBadge = createEl('span', { className: 'studio-badge', text: 'Idle', testId: 'nesting-verify-badge' });
    this.#leatherSvgPreview = createEl('div', { className: 'studio-svg-box', testId: 'leather-svg-preview' });
    this.#leatherSvgPreview.append(
      createEl('div', { className: 'studio-preview-empty', text: 'Build a pattern or run L-04 Hide Nesting to preview' }),
    );

    const leatherPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'studio-pane-leather' },
      this.#leatherErrorEl,
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'LEATHERCRAFT TEMPLATES & HIDE LIBRARY (M4.3)' }),
        createEl('div', { className: 'studio-row' }, this.#leatherTemplateSelect, this.#leatherBuildBtn),
        this.#beltOptionsRow,
        this.#walletOptionsRow,
        this.#strapOptionsRow,
        this.#gussetOptionsRow,
        createEl('div', { className: 'studio-row' }, createEl('span', { className: 'studio-inline-label', text: 'Hide' }), this.#leatherHideSelect),
        this.#leatherHideMeta,
        this.#leatherPatternSummary,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'DETERMINISTIC HIDE NESTING (L-04, SCARS & GRAIN LOCK)' }),
        createEl(
          'div',
          { className: 'studio-row' },
          createEl('span', { className: 'studio-inline-label', text: 'Hide mm' }),
          this.#nestingSheetWInput,
          createEl('span', { className: 'studio-inline-label', text: '×' }),
          this.#nestingSheetHInput,
          createEl('span', { className: 'studio-inline-label', text: 'Qty' }),
          this.#nestingQtyInput,
        ),
        createEl(
          'div',
          { className: 'studio-row' },
          this.#nestingGrainLockSelect,
          createEl(
            'label',
            { className: 'studio-check-label' },
            this.#nestingIncludeScarsCheckbox,
            createEl('span', { text: 'Scars' }),
          ),
        ),
        createEl('div', { className: 'studio-row' }, this.#nestingRunBtn),
        createEl(
          'div',
          { className: 'studio-metric-grid', testId: 'nesting-metrics' },
          createEl('div', { className: 'studio-metric-cell' }, createEl('span', { className: 'studio-metric-k', text: 'Hide / BBox Util.' }), this.#nestingUtilVal),
          createEl('div', { className: 'studio-metric-cell' }, createEl('span', { className: 'studio-metric-k', text: 'Placed Parts' }), this.#nestingPlacedVal),
          createEl('div', { className: 'studio-metric-cell' }, createEl('span', { className: 'studio-metric-k', text: 'Max Grain Err' }), this.#nestingGrainErrVal),
          createEl('div', { className: 'studio-metric-cell' }, createEl('span', { className: 'studio-metric-k', text: 'Clipper2 Audit' }), this.#nestingVerifyBadge),
        ),
      ),
      this.#leatherSvgPreview,
    );

    // ==================== PANE 4: TIER-1 PRODUCTION EXPORT ====================
    this.#tier1SourceLabel = createEl('span', {
      className: 'studio-hint-text',
      text: 'Active 2D Source: Default Bifold Wallet (or latest Studio pattern)',
      testId: 'tier1-source-label',
    });
    this.#tier1ErrorEl = createEl('div', { className: 'studio-alert', testId: 'tier1-error' });
    this.#tier1ErrorEl.hidden = true;

    this.#tier1SvgPaletteSelect = createEl(
      'select',
      { className: 'studio-select studio-input-grow', testId: 'tier1-svg-palette', attrs: { 'aria-label': 'Laser SVG Palette' } },
      createEl('option', { text: 'LightBurn (C00-C06, T1)', attrs: { value: 'lightburn-default' } }),
      createEl('option', { text: 'Trotec / Epilog (Red Hairline)', attrs: { value: 'trotec-epilog' } }),
      createEl('option', { text: 'RDWorks Default', attrs: { value: 'rdworks-default' } }),
    );
    this.#tier1KerfSelect = createEl('select', {
      className: 'studio-select studio-input-grow',
      testId: 'tier1-kerf-preset',
      attrs: { 'aria-label': 'Laser Kerf Preset' },
    });
    this.#tier1ExportSvgBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Export Laser SVG',
      testId: 'tier1-export-svg-btn',
      attrs: { type: 'button' },
    });
    this.#tier1ExportSvgBtn.addEventListener('click', () => {
      callbacks.onExportTier12D({
        format: 'svg',
        svgPalette: this.#tier1SvgPaletteSelect.value as LaserPalettePreset,
        kerfPresetId: this.#tier1KerfSelect.value,
      });
    });
    this.#tier1SvgStatus = createEl('div', { className: 'studio-status-line', text: 'Ready for 1:1 true-scale SVG export.', testId: 'tier1-svg-status' });

    this.#tier1DxfVersionSelect = createEl(
      'select',
      { className: 'studio-select studio-input-grow', testId: 'tier1-dxf-version', attrs: { 'aria-label': 'DXF Version' } },
      createEl('option', { text: 'AC1015 (R2000+ Production)', attrs: { value: 'AC1015' } }),
      createEl('option', { text: 'AC1009 (R12 Compatibility)', attrs: { value: 'AC1009' } }),
    );
    this.#tier1ExportDxfBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Export & Audit DXF',
      testId: 'tier1-export-dxf-btn',
      attrs: { type: 'button' },
    });
    this.#tier1ExportDxfBtn.addEventListener('click', () => {
      callbacks.onExportTier12D({
        format: 'dxf',
        dxfVersion: this.#tier1DxfVersionSelect.value as DxfVersion,
        kerfPresetId: this.#tier1KerfSelect.value,
      });
    });
    this.#tier1DxfStatus = createEl('div', { className: 'studio-status-line', text: 'Ready for DXF export + auditDxf check.', testId: 'tier1-dxf-status' });

    this.#tier1ClickerTonnageInput = createEl('input', {
      className: 'studio-input studio-input-grow',
      testId: 'tier1-clicker-tonnage-input',
      attrs: {
        type: 'text',
        value: '',
        placeholder: 'tons/in (blank = unknown_factor)',
        'aria-label': 'Optional die-maker tonnage factor in tons per inch',
      },
    });
    this.#tier1ExportClickerBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Export Clicker-Die',
      testId: 'tier1-export-clicker-btn',
      attrs: { type: 'button' },
    });
    this.#tier1ExportClickerBtn.addEventListener('click', () => {
      const parsed = parseOptionalTonnageFactorInput(this.#tier1ClickerTonnageInput.value);
      if (!parsed.ok) {
        this.#tier1ErrorEl.textContent = parsed.error;
        this.#tier1ErrorEl.hidden = false;
        return;
      }
      this.#tier1ErrorEl.hidden = true;
      callbacks.onExportTier12D({
        format: 'clicker-die',
        dxfVersion: 'AC1009',
        tonnageFactorTonsPerInch: parsed.value,
      });
    });
    this.#tier1ClickerStatus = createEl('div', {
      className: 'studio-status-line',
      text: 'Zero-kerf (0.00 mm) steel-rule die DXF. Blank factor emits honest unknown_factor.',
      testId: 'tier1-clicker-status',
    });
    this.#tier1ClickerPresses = createEl('div', {
      className: 'studio-press-list',
      testId: 'tier1-clicker-presses',
    });

    this.#tier1ExportTiledBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Export Tiled Belt (1016×610)',
      testId: 'tier1-export-tiled-btn',
      attrs: { type: 'button' },
    });
    this.#tier1ExportTiledBtn.addEventListener('click', () => {
      callbacks.onExportTier12D({
        format: 'tiled-belt',
        svgPalette: this.#tier1SvgPaletteSelect.value as LaserPalettePreset,
      });
    });
    this.#tier1TiledStatus = createEl('div', { className: 'studio-status-line', text: 'Trotec Speedy 400 class bed (1016 × 610 mm).', testId: 'tier1-tiled-status' });

    this.#tier1ExportStlBtn = createEl('button', {
      className: 'studio-btn',
      text: 'STL',
      testId: 'tier1-export-stl-btn',
      attrs: { type: 'button' },
    });
    this.#tier1Export3mfBtn = createEl('button', {
      className: 'studio-btn',
      text: '3MF',
      testId: 'tier1-export-3mf-btn',
      attrs: { type: 'button' },
    });
    this.#tier1ExportSetupMdBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Setup MD',
      testId: 'tier1-export-setup-md-btn',
      attrs: { type: 'button' },
    });
    this.#tier1ExportSetupJsonBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Setup JSON',
      testId: 'tier1-export-setup-json-btn',
      attrs: { type: 'button' },
    });

    this.#tier13dStatus = createEl('div', {
      className: 'studio-status-line',
      text: 'Export watertight STL / 3MF or Companion Setup Sheet for active 3D solid.',
      testId: 'tier1-3d-status',
    });

    // OR-03 Casting Shrink / Resin Chord & OR-04 Bridgeport DRO Controls (hidden by default right after #tier13dStatus)
    const shrinkSelect = createEl(
      'select',
      {
        className: 'studio-select studio-input-grow',
        testId: 'tier1-shrink-preset',
        attrs: { 'aria-label': 'Casting Shrink Alloy Preset' },
      },
      ...UI_CASTING_SHRINK_PRESETS.map((p) =>
        createEl('option', { text: p.label, attrs: { value: p.id } }),
      ),
      createEl('option', { text: 'Custom Test Bar (L_cad / L_metal)', attrs: { value: 'custom' } }),
    );
    const shrinkWarningBadge = createEl('div', {
      className: 'studio-badge studio-badge-warn',
      text: REFERENCE_DEFAULT_SHRINK_WARNING,
      testId: 'tier1-shrink-warning',
    });
    shrinkWarningBadge.hidden = true;

    const shrinkLCadInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'tier1-shrink-lcad',
      attrs: { type: 'number', step: 'any', value: '50', placeholder: 'L_cad mm', 'aria-label': 'CAD test bar length mm' },
    });
    const shrinkLMetalInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'tier1-shrink-lmetal',
      attrs: { type: 'number', step: 'any', value: '49.23', placeholder: 'L_metal mm', 'aria-label': 'Cast metal bar length mm' },
    });
    const shrinkCustomReadout = createEl('span', {
      className: 'studio-hint-text',
      text: 'S_total = 1.01564×',
      testId: 'tier1-shrink-custom-readout',
    });
    const shrinkCustomRow = createEl(
      'div',
      { className: 'studio-row', testId: 'tier1-shrink-custom-row' },
      createEl('span', { className: 'studio-inline-label', text: 'L_cad' }),
      shrinkLCadInput,
      createEl('span', { className: 'studio-inline-label', text: 'L_met' }),
      shrinkLMetalInput,
    );
    shrinkCustomRow.hidden = true;
    shrinkCustomReadout.hidden = true;

    const resinChordSelect = createEl(
      'select',
      {
        className: 'studio-select studio-input-grow',
        testId: 'tier1-resin-chord',
        attrs: { 'aria-label': 'Resin DLP Chord Tolerance' },
      },
      ...UI_RESIN_CHORD_PRESETS.map((p) =>
        createEl('option', { text: p.label, attrs: { value: p.id } }),
      ),
    );
    const machineModeSelect = createEl(
      'select',
      {
        className: 'studio-select studio-input-grow',
        testId: 'tier1-machine-mode',
        attrs: { 'aria-label': 'Setup Sheet Machine Mode' },
      },
      createEl('option', { text: 'CNC Mill (G54)', attrs: { value: 'cnc-mill' } }),
      createEl('option', { text: 'Manual Knee Mill (Bridgeport DRO)', attrs: { value: 'manual-knee-mill-dro' } }),
      createEl('option', { text: 'Casting Pattern (OR-03)', attrs: { value: 'casting-pattern' } }),
    );

    const syncShopReadinessUi = (): void => {
      const choice = shrinkSelect.value as ShrinkPresetChoice;
      const isRef = isReferenceDefaultShrinkPreset(choice);
      shrinkWarningBadge.hidden = !isRef;
      const isCustom = choice === 'custom';
      shrinkCustomRow.hidden = !isCustom;
      shrinkCustomReadout.hidden = !isCustom;
      if (isCustom) {
        const res = computeReciprocalShrinkFactor(shrinkLCadInput.value, shrinkLMetalInput.value);
        shrinkCustomReadout.textContent = res.ok
          ? `Shop-Measured S_total = ${res.sTotal.toFixed(5)}× (${res.lCadMm} / ${res.lMetalMm} mm)`
          : res.error;
      }
    };
    shrinkSelect.addEventListener('change', syncShopReadinessUi);
    shrinkLCadInput.addEventListener('input', syncShopReadinessUi);
    shrinkLMetalInput.addEventListener('input', syncShopReadinessUi);

    const build3DRequest = (format: Tier1Export3DRequestParams['format']): Tier1Export3DRequestParams | null => {
      const choice = shrinkSelect.value as ShrinkPresetChoice;
      const resinId = resinChordSelect.value as '' | ResinPrinterPresetId;
      const machineMode = machineModeSelect.value as Export3DMachineMode;
      let shrinkFields: Partial<Tier1Export3DRequestParams> = {};
      if (choice === 'custom') {
        const res = computeReciprocalShrinkFactor(shrinkLCadInput.value, shrinkLMetalInput.value);
        if (!res.ok) {
          this.#tier1ErrorEl.textContent = res.error;
          this.#tier1ErrorEl.hidden = false;
          return null;
        }
        shrinkFields = { customShrinkLCadMm: res.lCadMm, customShrinkLMetalMm: res.lMetalMm };
      } else if (choice !== 'none') {
        shrinkFields = { shrinkPresetId: choice as CastingShrinkPresetId };
      }
      this.#tier1ErrorEl.hidden = true;
      return {
        format,
        ...shrinkFields,
        ...(resinId !== '' ? { resinChordPresetId: resinId } : {}),
        machineMode,
      };
    };

    const dispatch3D = (format: Tier1Export3DRequestParams['format']): void => {
      const req = build3DRequest(format);
      if (req !== null) callbacks.onExportTier13D(req);
    };
    this.#tier1ExportStlBtn.addEventListener('click', () => dispatch3D('stl'));
    this.#tier1Export3mfBtn.addEventListener('click', () => dispatch3D('3mf'));
    this.#tier1ExportSetupMdBtn.addEventListener('click', () => dispatch3D('setup-sheet-md'));
    this.#tier1ExportSetupJsonBtn.addEventListener('click', () => dispatch3D('setup-sheet-json'));

    const shopReadinessPanel = createEl(
      'div',
      { className: 'studio-shop-panel', testId: 'tier1-shop-panel' },
      createEl('div', { className: 'studio-row' }, createEl('span', { className: 'studio-inline-label', text: 'Shrink' }), shrinkSelect),
      shrinkWarningBadge,
      shrinkCustomRow,
      shrinkCustomReadout,
      createEl('div', { className: 'studio-row' }, createEl('span', { className: 'studio-inline-label', text: 'Resin' }), resinChordSelect),
      createEl('div', { className: 'studio-row' }, createEl('span', { className: 'studio-inline-label', text: 'Machine' }), machineModeSelect),
    );
    shopReadinessPanel.hidden = true;

    const shopToggleBtn = createEl('button', {
      className: 'studio-inline-toggle',
      text: 'Shrink / DRO ▸',
      title: 'Reveal OR-03 Casting Shrink / Resin Chord & OR-04 Bridgeport DRO options',
      testId: 'tier1-shop-toggle-btn',
      attrs: { type: 'button', 'aria-expanded': 'false' },
    });
    shopToggleBtn.addEventListener('click', () => {
      const nextOpen = shopReadinessPanel.hidden;
      shopReadinessPanel.hidden = !nextOpen;
      shopToggleBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      shopToggleBtn.textContent = nextOpen ? 'Shrink / DRO ▾' : 'Shrink / DRO ▸';
      if (nextOpen) {
        shopReadinessPanel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    });

    // M4.4 Below-the-Fold: HPGL/PLT Plotter Export + Multi-Die Batch Validation
    this.#tier1HpglKnifeModeSelect = createEl(
      'select',
      {
        className: 'studio-select studio-input-grow',
        testId: 'tier1-hpgl-knife-mode',
        attrs: { 'aria-label': 'HPGL knife compensation mode' },
      },
      createEl('option', { text: 'Drag-Knife Compensation', attrs: { value: 'drag' } }),
      createEl('option', { text: 'Tangential-Knife Mode', attrs: { value: 'tangential' } }),
      createEl('option', { text: 'Raw Pen / No Knife Offset', attrs: { value: 'none' } }),
    );
    this.#tier1HpglBladeOffsetInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'tier1-hpgl-blade-offset',
      attrs: {
        type: 'number',
        step: '0.1',
        min: '0.05',
        max: '10',
        value: '0.5',
        'aria-label': 'Drag-knife blade offset in mm',
      },
    });
    this.#tier1ExportHpglBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Export HPGL / PLT',
      testId: 'tier1-export-hpgl-btn',
      attrs: { type: 'button' },
    });
    this.#tier1ExportHpglBtn.addEventListener('click', () => {
      const bladeOffset = Number(this.#tier1HpglBladeOffsetInput.value);
      callbacks.onExportTier12D({
        format: 'hpgl',
        hpglKnifeMode: this.#tier1HpglKnifeModeSelect.value as HpglKnifeMode,
        ...(Number.isFinite(bladeOffset) && bladeOffset > 0 ? { hpglBladeOffsetMm: bladeOffset } : {}),
      });
    });
    this.#tier1HpglStatus = createEl('div', {
      className: 'studio-status-line',
      text: '40 plu/mm (1016 plu/in) HPGL/PLT with drag-knife / tangential kinematics.',
      testId: 'tier1-hpgl-status',
    });

    this.#tier1BatchBedWInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'tier1-batch-bed-w',
      attrs: { type: 'number', placeholder: 'W (mm)', min: '1', 'aria-label': 'Optional press bed width mm' },
    });
    this.#tier1BatchBedHInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'tier1-batch-bed-h',
      attrs: { type: 'number', placeholder: 'H (mm)', min: '1', 'aria-label': 'Optional press bed height mm' },
    });
    this.#tier1BatchTonnageInput = createEl('input', {
      className: 'studio-input studio-input-grow',
      testId: 'tier1-batch-tonnage-input',
      attrs: {
        type: 'text',
        value: '',
        placeholder: 'tons/in (blank = unknown_factor)',
        'aria-label': 'Optional multi-die tonnage factor tons per inch',
      },
    });
    this.#tier1BatchValidateBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Validate Die Batch',
      testId: 'tier1-batch-validate-btn',
      attrs: { type: 'button' },
    });
    this.#tier1BatchValidateBtn.addEventListener('click', () => {
      const parsed = parseOptionalTonnageFactorInput(this.#tier1BatchTonnageInput.value);
      if (!parsed.ok) {
        this.#tier1ErrorEl.textContent = parsed.error;
        this.#tier1ErrorEl.hidden = false;
        return;
      }
      this.#tier1ErrorEl.hidden = true;
      const bw = Number(this.#tier1BatchBedWInput.value);
      const bh = Number(this.#tier1BatchBedHInput.value);
      callbacks.onValidateClickerDieBatch?.({
        tonnageFactorTonsPerInch: parsed.value,
        ...(Number.isFinite(bw) && bw > 0 && Number.isFinite(bh) && bh > 0
          ? { pressBedWidthMm: bw, pressBedHeightMm: bh }
          : {}),
      });
    });
    this.#tier1BatchStatus = createEl('div', {
      className: 'studio-status-line',
      text: 'Multi-die press envelope (0°/90°) & 20T / Herman Schwabe 40T check (Zero-Fabrication).',
      testId: 'tier1-batch-status',
    });
    this.#tier1BatchPresses = createEl('div', {
      className: 'studio-press-list',
      testId: 'tier1-batch-presses',
    });

    const m44Panel = createEl(
      'div',
      { className: 'studio-m44-panel', testId: 'tier1-m44-panel' },
      createEl(
        'section',
        { className: 'studio-section', testId: 'tier1-hpgl-section' },
        createEl('div', { className: 'studio-section-title', text: 'HPGL / PLT PLOTTER & KNIFE KINEMATICS (M4.4)' }),
        createEl('div', { className: 'studio-row' }, this.#tier1HpglKnifeModeSelect),
        createEl(
          'div',
          { className: 'studio-row' },
          createEl('span', { className: 'studio-inline-label', text: 'Offset mm' }),
          this.#tier1HpglBladeOffsetInput,
          this.#tier1ExportHpglBtn,
        ),
        this.#tier1HpglStatus,
      ),
      createEl(
        'section',
        { className: 'studio-section', testId: 'tier1-batch-section' },
        createEl('div', { className: 'studio-section-title', text: 'MULTI-DIE BATCH PRESS VALIDATION (OR-02 / OR-11)' }),
        createEl(
          'div',
          { className: 'studio-row' },
          createEl('span', { className: 'studio-inline-label', text: 'Bed mm' }),
          this.#tier1BatchBedWInput,
          createEl('span', { className: 'studio-inline-label', text: '×' }),
          this.#tier1BatchBedHInput,
        ),
        createEl('div', { className: 'studio-row' }, this.#tier1BatchTonnageInput, this.#tier1BatchValidateBtn),
        this.#tier1BatchStatus,
        this.#tier1BatchPresses,
      ),
    );
    m44Panel.hidden = true;

    const m44ToggleBtn = createEl('button', {
      className: 'studio-inline-toggle',
      text: 'HPGL / Batch ▸',
      title: 'Reveal M4.4 HPGL/PLT Plotter & Multi-Die Batch Validation',
      testId: 'tier1-m44-toggle-btn',
      attrs: { type: 'button', 'aria-expanded': 'false' },
    });
    m44ToggleBtn.addEventListener('click', () => {
      const nextOpen = m44Panel.hidden;
      m44Panel.hidden = !nextOpen;
      m44ToggleBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      m44ToggleBtn.textContent = nextOpen ? 'HPGL / Batch ▾' : 'HPGL / Batch ▸';
      if (nextOpen) {
        m44Panel.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });

    const exportPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'studio-pane-export2d' },
      this.#tier1SourceLabel,
      this.#tier1ErrorEl,
      createEl(
        'section',
        { className: 'studio-section' },
        createEl(
          'div',
          { className: 'studio-section-title studio-section-title-row' },
          createEl('span', { text: '1:1 LASER SVG & KERF PRESET' }),
          createEl('span', { className: 'studio-inline-toggle-group' }, shopToggleBtn, m44ToggleBtn),
        ),
        createEl('div', { className: 'studio-row' }, this.#tier1SvgPaletteSelect),
        createEl('div', { className: 'studio-row' }, this.#tier1KerfSelect, this.#tier1ExportSvgBtn),
        this.#tier1SvgStatus,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'PRODUCTION DXF (AC1015 / AC1009)' }),
        createEl('div', { className: 'studio-row' }, this.#tier1DxfVersionSelect, this.#tier1ExportDxfBtn),
        this.#tier1DxfStatus,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'CLICKER-DIE ZERO-KERF DXF (OR-02 / OR-11)' }),
        createEl('div', { className: 'studio-row' }, this.#tier1ClickerTonnageInput, this.#tier1ExportClickerBtn),
        this.#tier1ClickerStatus,
        this.#tier1ClickerPresses,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'TILED BELT & 3D INTERCHANGE (STL / 3MF / SETUP)' }),
        createEl('div', { className: 'studio-row' }, this.#tier1ExportTiledBtn),
        this.#tier1TiledStatus,
        createEl(
          'div',
          { className: 'studio-row' },
          this.#tier1ExportStlBtn,
          this.#tier1Export3mfBtn,
          this.#tier1ExportSetupMdBtn,
          this.#tier1ExportSetupJsonBtn,
        ),
        this.#tier13dStatus,
        shopReadinessPanel,
      ),
      m44Panel,
    );

    this.#panes = {
      params: paramsPane,
      unroll: unrollPane,
      leather: leatherPane,
      export2d: exportPane,
    };

    const body = createEl(
      'div',
      { className: 'studio-drawer-body' },
      paramsPane,
      unrollPane,
      leatherPane,
      exportPane,
    );

    this.element = createEl(
      'section',
      {
        className: 'studio-drawer',
        testId: 'studio-drawer',
        attrs: { 'aria-label': 'M4 Studio Workbench Drawer' },
      },
      header,
      tabStrip,
      body,
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', (e) => e.stopPropagation());

    // Bind dynamic feature-field syncing and reorder buttons
    this.#bindingFeatureSelect.addEventListener('change', () => {
      this.#lastBindingFieldKey = '';
      if (this.#lastWorkbenchState !== null) {
        this.#syncBindingFieldOptions(this.#lastWorkbenchState);
      }
    });
    this.#reorderFeatureSelect.addEventListener('change', () => {
      if (this.#lastWorkbenchState !== null) {
        this.#renderReorderSection(this.#lastWorkbenchState);
      }
    });
    this.#reorderEarlierBtn.addEventListener('click', () => {
      const featureId = this.#reorderFeatureSelect.value;
      const evaluation = this.#lastWorkbenchState?.evaluation ?? null;
      const summary = computeReorderRangeSummary(
        evaluation,
        featureId,
        this.#lastStudioState?.reorderRangesByFeature,
      );
      if (summary !== null && summary.currentIndex > 0) {
        this.#callbacks.onReorderFeature(featureId, summary.currentIndex - 1);
      }
    });
    this.#reorderLaterBtn.addEventListener('click', () => {
      const featureId = this.#reorderFeatureSelect.value;
      const evaluation = this.#lastWorkbenchState?.evaluation ?? null;
      const summary = computeReorderRangeSummary(
        evaluation,
        featureId,
        this.#lastStudioState?.reorderRangesByFeature,
      );
      if (
        summary !== null &&
        evaluation !== null &&
        summary.currentIndex < evaluation.state.features.length - 1
      ) {
        this.#callbacks.onReorderFeature(featureId, summary.currentIndex + 1);
      }
    });
    this.#reorderMoveToBtn.addEventListener('click', () => {
      const featureId = this.#reorderFeatureSelect.value;
      const targetIndex = Number.parseInt(this.#reorderTargetInput.value, 10);
      if (featureId.length > 0 && Number.isInteger(targetIndex)) {
        this.#callbacks.onReorderFeature(featureId, targetIndex);
      }
    });
    this.#leatherHideSelect.addEventListener('change', () => {
      this.#renderHideMeta(this.#lastStudioState?.metadata ?? null);
    });
  }

  #lastWorkbenchState: WorkbenchState | null = null;
  #lastStudioState: StudioDrawerRuntimeState | null = null;

  #showLocalParamError(code: string, message: string): void {
    this.#paramsAlertEl.hidden = false;
    this.#paramsAlertEl.dataset['errorCode'] = code;
    this.#paramsAlertEl.textContent = `${code}: ${message}`;
  }

  #syncMetadataOptions(metadata: StudioMetadataPayload | null): void {
    if (metadata === null) {
      return;
    }
    const key = `${metadata.hides.map((h) => h.id).join(',')}|${metadata.kerfPresets.map((k) => k.id).join(',')}`;
    if (key === this.#lastMetadataKey) {
      return;
    }
    this.#lastMetadataKey = key;

    const populateHides = (select: HTMLSelectElement): void => {
      const prev = select.value;
      select.replaceChildren();
      for (const hide of metadata.hides) {
        select.append(
          createEl('option', {
            text: `${hide.tanneryDisplayName} — ${hide.name}`,
            attrs: { value: hide.id },
          }),
        );
      }
      if (metadata.hides.some((h) => h.id === prev)) {
        select.value = prev;
      } else if (metadata.hides[0] !== undefined) {
        select.value = metadata.hides[0].id;
      }
    };
    populateHides(this.#unrollHideSelect);
    populateHides(this.#leatherHideSelect);

    this.#tier1KerfSelect.replaceChildren();
    for (const preset of metadata.kerfPresets) {
      this.#tier1KerfSelect.append(
        createEl('option', {
          text: `${preset.material} (${preset.kerfWidthMm.toFixed(2)} mm)`,
          attrs: { value: preset.id },
        }),
      );
    }
    this.#renderHideMeta(metadata);
  }

  #renderHideMeta(metadata: StudioMetadataPayload | null): void {
    const hide = metadata?.hides.find((h) => h.id === this.#leatherHideSelect.value);
    if (hide === undefined) {
      this.#leatherHideMeta.textContent = 'Select a stocked owner hide profile.';
      return;
    }
    this.#leatherHideMeta.textContent =
      `${hide.tanneryDisplayName} · ${hide.tannage} · ${hide.grain} · ${String(hide.typicalWeightRangeOz[0])}–${String(hide.typicalWeightRangeOz[1])} oz · Stretch: ${hide.measurementStatus}`;
  }

  #syncFeatureSelectors(wb: WorkbenchState): void {
    const features = wb.evaluation?.features ?? [];
    const key = features.map((f) => `${f.id}:${f.name}:${f.kind}`).join('|');
    if (key !== this.#lastFeatureOptionKey) {
      this.#lastFeatureOptionKey = key;
      const syncSelect = (sel: HTMLSelectElement, preferSelected: boolean): void => {
        const prev = sel.value;
        sel.replaceChildren();
        for (const f of features) {
          sel.append(createEl('option', { text: `${f.name} (${f.kind})`, attrs: { value: f.id } }));
        }
        if (preferSelected && wb.selectedFeatureId !== null && features.some((f) => f.id === wb.selectedFeatureId)) {
          sel.value = wb.selectedFeatureId;
        } else if (features.some((f) => f.id === prev)) {
          sel.value = prev;
        } else if (features[0] !== undefined) {
          sel.value = features[0].id;
        }
      };
      syncSelect(this.#bindingFeatureSelect, false);
      syncSelect(this.#reorderFeatureSelect, true);
      this.#lastBindingFieldKey = '';
    }
    this.#syncBindingFieldOptions(wb);
  }

  #syncBindingFieldOptions(wb: WorkbenchState): void {
    const featureId = this.#bindingFeatureSelect.value;
    const feature = wb.evaluation?.features.find((f) => f.id === featureId);
    const fields = feature !== undefined ? listBindableFieldsForFeature(feature) : [];
    const key = `${featureId}|${fields.map((f) => f.targetPath).join(',')}`;
    if (key === this.#lastBindingFieldKey) {
      return;
    }
    this.#lastBindingFieldKey = key;
    const prev = this.#bindingFieldSelect.value;
    this.#bindingFieldSelect.replaceChildren();
    if (fields.length === 0) {
      this.#bindingFieldSelect.append(createEl('option', { text: 'No bindable fields', attrs: { value: '' } }));
    } else {
      for (const f of fields) {
        this.#bindingFieldSelect.append(
          createEl('option', { text: `${f.label} (${f.targetPath})`, attrs: { value: f.targetPath } }),
        );
      }
      if (fields.some((f) => f.targetPath === prev)) {
        this.#bindingFieldSelect.value = prev;
      }
    }
  }

  #renderReorderSection(wb: WorkbenchState): void {
    const featureId = this.#reorderFeatureSelect.value || wb.selectedFeatureId;
    const summary = computeReorderRangeSummary(
      wb.evaluation,
      featureId,
      this.#lastStudioState?.reorderRangesByFeature,
    );
    if (summary === null) {
      this.#reorderRangeLabel.textContent = 'Valid range: —';
      this.#reorderEarlierBtn.disabled = true;
      this.#reorderLaterBtn.disabled = true;
      this.#reorderMoveToBtn.disabled = true;
      return;
    }
    const disabled = wb.busy || wb.appStatus !== 'ready';
    this.#reorderRangeLabel.textContent = `Index ${String(summary.currentIndex)} · Valid range [${String(summary.minTargetIndex)}, ${String(summary.maxTargetIndex)}]`;
    this.#reorderEarlierBtn.disabled = disabled || !summary.canMoveEarlier;
    this.#reorderLaterBtn.disabled = disabled || !summary.canMoveLater;
    this.#reorderMoveToBtn.disabled = disabled;
  }

  render(wb: WorkbenchState, studio: StudioDrawerRuntimeState): void {
    this.#lastWorkbenchState = wb;
    this.#lastStudioState = studio;

    this.element.hidden = !studio.open || wb.sketchMode === 'editing';
    this.element.dataset['activeTab'] = studio.activeTab;

    for (const tab of ['params', 'unroll', 'leather', 'export2d'] as const) {
      const active = studio.activeTab === tab;
      this.#tabButtons[tab].classList.toggle('active', active);
      this.#tabButtons[tab].setAttribute('aria-selected', String(active));
      this.#panes[tab].hidden = !active;
    }

    if (!studio.open) {
      return;
    }

    this.#syncMetadataOptions(studio.metadata);
    this.#syncFeatureSelectors(wb);

    const disableActions = wb.busy || studio.busy || wb.appStatus !== 'ready';

    // 1. Parameters & Reorder Pane
    const { rows, tableError } = buildParameterRows(
      wb.evaluation,
      studio.evaluatedParameters,
      studio.parameterTableError,
    );
    const alertToShow =
      studio.paramsAlert ??
      (tableError !== null ? { code: 'PARAMETER_ERROR', message: tableError } : null);
    if (alertToShow !== null) {
      this.#paramsAlertEl.hidden = false;
      this.#paramsAlertEl.dataset['errorCode'] = alertToShow.code;
      this.#paramsAlertEl.textContent = `${alertToShow.code}: ${alertToShow.message}`;
    } else {
      this.#paramsAlertEl.hidden = true;
      delete this.#paramsAlertEl.dataset['errorCode'];
    }

    this.#paramSaveBtn.disabled = disableActions;
    this.#paramTableBody.replaceChildren();
    if (rows.length === 0) {
      this.#paramTableBody.append(
        createEl(
          'tr',
          {},
          createEl('td', {
            className: 'studio-table-empty',
            text: 'No user parameters yet. Add e.g. W = 35 mm.',
            attrs: { colspan: '4' },
          }),
        ),
      );
    } else {
      for (const row of rows) {
        const delBtn = createEl('button', {
          className: 'studio-mini-btn studio-mini-btn-danger',
          text: '×',
          title: `Delete parameter ${row.name}`,
          testId: `param-delete-${row.name}`,
          attrs: { type: 'button', 'aria-label': `Delete parameter ${row.name}` },
        });
        delBtn.disabled = disableActions;
        delBtn.addEventListener('click', () => this.#callbacks.onDeleteParameter(row.name));
        this.#paramTableBody.append(
          createEl(
            'tr',
            { testId: `param-row-${row.name}` },
            createEl('td', { className: 'studio-mono', text: row.name }),
            createEl('td', { className: 'studio-mono', text: row.expression }),
            createEl('td', {
              className: 'studio-mono',
              text: row.formattedCanonical,
              testId: `param-val-${row.name}`,
            }),
            createEl('td', {}, delBtn),
          ),
        );
      }
    }

    this.#bindingApplyBtn.disabled = disableActions || this.#bindingFieldSelect.value.length === 0;
    const bindings = wb.evaluation?.state.parameterBindings ?? [];
    this.#bindingListEl.replaceChildren();
    if (bindings.length === 0) {
      this.#bindingListEl.append(
        createEl('div', { className: 'studio-hint-text', text: 'No active feature bindings.' }),
      );
    } else {
      const nameById = new Map((wb.evaluation?.features ?? []).map((f) => [f.id, f.name]));
      for (const b of bindings) {
        const clearBtn = createEl('button', {
          className: 'studio-mini-btn',
          text: 'Unbind',
          testId: `binding-clear-${b.featureId}-${b.targetPath}`,
          attrs: { type: 'button' },
        });
        clearBtn.disabled = disableActions;
        clearBtn.addEventListener('click', () =>
          this.#callbacks.onClearBinding(b.featureId, b.targetPath),
        );
        this.#bindingListEl.append(
          createEl(
            'div',
            {
              className: 'studio-binding-chip',
              testId: `binding-row-${b.featureId}-${b.targetPath}`,
            },
            createEl('span', {
              className: 'studio-mono',
              text: `${nameById.get(b.featureId) ?? b.featureId}.${b.targetPath} = ${b.expression}`,
            }),
            clearBtn,
          ),
        );
      }
    }
    this.#renderReorderSection(wb);

    // 2. Unroll / Squish Pane
    this.#unrollRunBtn.disabled = disableActions;
    this.#unrollClearBtn.disabled = disableActions || studio.unrollResult === null;
    if (this.#unrollChannelSelect.value !== studio.heatmapChannel) {
      this.#unrollChannelSelect.value = studio.heatmapChannel;
    }
    if (studio.unrollError !== null) {
      this.#unrollErrorEl.hidden = false;
      this.#unrollErrorEl.textContent = studio.unrollError;
    } else {
      this.#unrollErrorEl.hidden = true;
    }
    const ur = studio.unrollResult;
    if (ur !== null) {
      this.#unrollAlgoBadge.textContent = `${ur.algorithmUsed} (${ur.developabilityClass})`;
      this.#unrollEdgeErrVal.textContent = `${ur.maxBoundaryEdgeErrorMm.toFixed(4)} mm`;
      this.#unrollStrainVal.textContent = `${ur.maxArealStrainPct.toFixed(2)}% / ${ur.maxLinearStretchPct.toFixed(2)}%`;
      const hv = ur.hideValidation;
      if (hv.withinLimits === null) {
        this.#unrollHideBadge.textContent = 'Unmeasured (Zero-Fab)';
        this.#unrollHideBadge.dataset['withinLimits'] = 'unmeasured';
      } else if (hv.withinLimits) {
        this.#unrollHideBadge.textContent = 'Within Limits';
        this.#unrollHideBadge.dataset['withinLimits'] = 'true';
      } else {
        this.#unrollHideBadge.textContent = 'Exceeds Limit';
        this.#unrollHideBadge.dataset['withinLimits'] = 'false';
      }
      this.#unrollSquishBackVal.textContent =
        `Err ${ur.squishBack.maxRoundTripErrorMm.toFixed(4)} mm · Inside: ${String(ur.squishBack.allInsideDomain)} · MaxBnd: ${ur.squishBack.maxBoundaryDistanceMm.toFixed(4)} mm (${String(ur.squishBack.sampleCount)} pts)`;
      const maxPct = Math.max(ur.maxArealStrainPct, ur.maxLinearStretchPct, 0.1);
      this.#unrollLegendMin.textContent = `-${maxPct.toFixed(1)}%`;
      this.#unrollLegendMax.textContent = `+${maxPct.toFixed(1)}%`;
      if (ur.svgPreview !== this.#lastUnrollSvg) {
        this.#lastUnrollSvg = ur.svgPreview;
        mountSafeSvgPreview(this.#unrollSvgPreview, ur.svgPreview, 'No SVG preview');
        this.#unrollSvgPreview.scrollIntoView({ block: 'end' });
      }
    }

    // 3. Leathercraft & Nesting Pane
    this.#leatherBuildBtn.disabled = disableActions;
    this.#nestingRunBtn.disabled = disableActions;
    if (studio.leatherError !== null) {
      this.#leatherErrorEl.hidden = false;
      this.#leatherErrorEl.textContent = studio.leatherError;
    } else {
      this.#leatherErrorEl.hidden = true;
    }
    if (studio.leatherPattern !== null) {
      const lp = studio.leatherPattern;
      const tiledSuffix =
        lp.tiledInfo !== null
          ? ` · Tiled (${String(lp.tiledInfo.bedWidthMm)}×${String(lp.tiledInfo.bedHeightMm)}): ${String(lp.tiledInfo.tileCount)} tiles`
          : '';
      this.#leatherPatternSummary.textContent = `${lp.title} · ${String(lp.patternCount)} parts · ${String(lp.stitchHoleCount)} stitch holes · ${lp.boundsWidthMm.toFixed(1)}×${lp.boundsHeightMm.toFixed(1)} mm${tiledSuffix}`;
    }
    if (studio.leatherNesting !== null) {
      const ln = studio.leatherNesting;
      this.#nestingUtilVal.textContent = `${ln.utilizationPct.toFixed(1)}% / ${ln.bboxUtilizationPct.toFixed(1)}%`;
      this.#nestingPlacedVal.textContent = `${String(ln.placedCount)} placed (${String(ln.unplacedCount)} unplaced, ${String(ln.scarZoneCount)} scars)`;
      this.#nestingGrainErrVal.textContent = `${ln.maxGrainErrorDeg.toFixed(3)}°`;
      const ok = ln.verifiedNonOverlapping && ln.verifiedWithinUsableBounds;
      this.#nestingVerifyBadge.textContent = ok ? 'PASS (0 overlap)' : 'CHECK';
      this.#nestingVerifyBadge.dataset['valid'] = String(ok);
    }
    const desiredLeatherSvg = studio.leatherNesting?.svgPreview ?? studio.leatherPattern?.svgPreview ?? '';
    if (desiredLeatherSvg !== this.#lastLeatherSvg && desiredLeatherSvg.length > 0) {
      this.#lastLeatherSvg = desiredLeatherSvg;
      mountSafeSvgPreview(this.#leatherSvgPreview, desiredLeatherSvg, 'No SVG preview');
      this.#leatherSvgPreview.scrollIntoView({ block: 'end' });
    }

    // 4. Tier-1 Export Pane
    const sourceText =
      studio.leatherNesting !== null
        ? `Active 2D Source: Nested Hide (${studio.leatherNesting.hideName})`
        : studio.leatherPattern !== null
          ? `Active 2D Source: ${studio.leatherPattern.title}`
          : studio.unrollResult !== null
            ? `Active 2D Source: Unroll ${studio.unrollResult.surfacePreset}`
            : 'Active 2D Source: Default Bifold Wallet (LG-2)';
    this.#tier1SourceLabel.textContent = sourceText;
    if (studio.exportError !== null) {
      this.#tier1ErrorEl.hidden = false;
      this.#tier1ErrorEl.textContent = studio.exportError;
    } else {
      this.#tier1ErrorEl.hidden = true;
    }

    this.#tier1ExportSvgBtn.disabled = disableActions;
    this.#tier1ExportDxfBtn.disabled = disableActions;
    this.#tier1ExportClickerBtn.disabled = disableActions;
    this.#tier1ExportTiledBtn.disabled = disableActions;
    this.#tier1ExportStlBtn.disabled = disableActions;
    this.#tier1Export3mfBtn.disabled = disableActions;
    this.#tier1ExportSetupMdBtn.disabled = disableActions;
    this.#tier1ExportSetupJsonBtn.disabled = disableActions;
    this.#tier1ExportHpglBtn.disabled = disableActions;
    this.#tier1BatchValidateBtn.disabled = disableActions;

    if (studio.lastSvgExport !== null) {
      const s = studio.lastSvgExport;
      this.#tier1SvgStatus.textContent = `SVG PASS: ${s.filename} (${String(s.bytes)} B, ${String(s.contourCount)} contours)`;
      this.#tier1SvgStatus.dataset['state'] = 'valid';
    }
    if (studio.lastDxfExport !== null) {
      const d = studio.lastDxfExport;
      const audit = d.dxfAudit;
      const totalEnts =
        audit !== undefined
          ? Object.values(audit.entityCounts).reduce((a, b) => a + b, 0)
          : 0;
      const auditTxt =
        audit !== undefined
          ? `auditDxf ${audit.ok ? 'PASS' : 'FAIL'} (${String(audit.errors.length)} err, ${String(totalEnts)} entities, $INSUNITS=${String(audit.insunits ?? 'n/a')})`
          : 'exported';
      this.#tier1DxfStatus.textContent = `DXF ${audit?.version ?? ''}: ${auditTxt}`;
      this.#tier1DxfStatus.dataset['state'] = audit?.ok ? 'valid' : 'error';
    }
    if (studio.lastClickerExport?.clickerDieReport !== undefined) {
      const r = studio.lastClickerExport.clickerDieReport;
      this.#tier1ClickerStatus.dataset['tonnageStatus'] = r.tonnageStatus;
      this.#tier1ClickerStatus.dataset['state'] = r.openContourIds.length === 0 ? 'valid' : 'error';
      const tonnageMsg =
        r.tonnageStatus === 'unknown_factor'
          ? 'Tonnage: unknown_factor (Zero-Fabrication — enter die-maker tons/in to check presses)'
          : `Required: ${r.requiredTons?.toFixed(2) ?? '?'} tons (${r.tonnageStatus})`;
      this.#tier1ClickerStatus.textContent = `Kerf: ${r.kerfEnforcedMm.toFixed(2)} mm · Rule: ${r.totalRuleLengthMm.toFixed(1)} mm (${r.totalRuleLengthIn.toFixed(2)} in) · ${String(r.closedContourCount)} closed · ${tonnageMsg}`;

      this.#tier1ClickerPresses.replaceChildren();
      if (r.pressChecks.length > 0) {
        for (const pc of r.pressChecks) {
          this.#tier1ClickerPresses.append(
            createEl('div', {
              className: pc.fits ? 'studio-press-row studio-press-ok' : 'studio-press-row studio-press-over',
              text: `${pc.pressName} (${String(pc.capacityTons)}T): ${pc.fits ? 'FITS' : 'EXCEEDS'} (margin ${pc.marginTons.toFixed(2)}T)`,
            }),
          );
        }
      } else if (studio.metadata !== null) {
        for (const press of studio.metadata.clickerPresses) {
          this.#tier1ClickerPresses.append(
            createEl('div', {
              className: 'studio-press-row',
              text: `${press.name} (${String(press.capacityTons)}T): awaiting measured tons/in factor`,
            }),
          );
        }
      }
    }
    if (studio.lastTiledExport?.tiledSummary !== undefined) {
      const t = studio.lastTiledExport.tiledSummary;
      this.#tier1TiledStatus.textContent = `Tiled PASS: ${String(t.tileCount)} tiles on ${String(t.bedWidthMm)}×${String(t.bedHeightMm)} mm bed (${String(t.registrationMarkCount)} reg. marks)`;
      this.#tier1TiledStatus.dataset['state'] = 'valid';
    }
    if (studio.last3DExport !== null) {
      const e3 = studio.last3DExport;
      const warnSuffix =
        e3.warnings !== undefined && e3.warnings.length > 0 ? ` · Note: ${e3.warnings.join('; ')}` : '';
      this.#tier13dStatus.textContent = `3D PASS: ${e3.filename} — ${e3.summary} (${String(e3.bytes)} B)${warnSuffix}`;
      this.#tier13dStatus.dataset['state'] = 'valid';
      if (e3.machineMode !== undefined) {
        this.#tier13dStatus.dataset['machineMode'] = e3.machineMode;
      }
      if (e3.droHoleCount !== undefined) {
        this.#tier13dStatus.dataset['droHoleCount'] = String(e3.droHoleCount);
      }
    }
    if (studio.lastHpglExport !== undefined && studio.lastHpglExport !== null) {
      const h = studio.lastHpglExport;
      const hs = h.hpglSummary;
      const warnSuffix =
        hs !== undefined && hs.warningCodes.length > 0
          ? ` · Warnings: ${hs.warningCodes.join(', ')}`
          : '';
      this.#tier1HpglStatus.textContent = `HPGL PASS (${String(hs?.unitsPerMm ?? 40)} plu/mm): ${h.filename} (${String(h.bytes)} B, ${String(hs?.penCount ?? 0)} pens, ${String(hs?.strokeCount ?? 0)} strokes, ${String(hs?.backPlotErrors ?? 0)} err)${warnSuffix}`;
      this.#tier1HpglStatus.dataset['state'] =
        hs !== undefined && hs.backPlotErrors === 0 ? 'valid' : 'error';
      this.#tier1HpglStatus.dataset['warningCodes'] = hs?.warningCodes.join(',') ?? '';
    }
    if (studio.lastBatchReport !== undefined && studio.lastBatchReport !== null) {
      const r = studio.lastBatchReport.report;
      this.#tier1BatchStatus.dataset['tonnageStatus'] = r.tonnageStatus;
      this.#tier1BatchStatus.dataset['bedStatus'] = r.bedStatus;
      this.#tier1BatchStatus.dataset['state'] = r.ok ? 'valid' : 'error';
      const tonText =
        r.tonnageStatus === 'unknown_factor'
          ? 'Tonnage: unknown_factor (Zero-Fabrication)'
          : `Required: ${r.requiredTons?.toFixed(2) ?? '?'}T (${r.tonnageStatus})`;
      this.#tier1BatchStatus.textContent = `Batch (${String(r.documentCount)} dies, ${String(r.closedContourCount)} closed): Rule ${r.totalRuleLengthMm.toFixed(1)} mm (${r.totalRuleLengthIn.toFixed(2)} in) · Bed: ${r.bedStatus} · ${tonText}`;

      this.#tier1BatchPresses.replaceChildren();
      if (r.pressChecks.length > 0) {
        for (const pc of r.pressChecks) {
          const rotTag = pc.requires90DegRotation === true ? ' [90° rot]' : '';
          this.#tier1BatchPresses.append(
            createEl('div', {
              className: pc.fits ? 'studio-press-row studio-press-ok' : 'studio-press-row studio-press-over',
              text: `${pc.pressName} (${String(pc.capacityTons)}T): ${pc.fits ? 'FITS' : 'EXCEEDS'} (${pc.marginTons.toFixed(2)}T) · Bed: ${pc.bedStatus}${rotTag}`,
            }),
          );
        }
      } else {
        for (const press of studio.metadata?.clickerPresses ?? []) {
          this.#tier1BatchPresses.append(
            createEl('div', {
              className: 'studio-press-row',
              text: `${press.name} (${String(press.capacityTons)}T): awaiting measured tons/in factor`,
            }),
          );
        }
      }
    }
  }
}
