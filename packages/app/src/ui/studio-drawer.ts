import type {
  DisplayUnit,
  DocumentConfigurationRow,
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
  BatchExportFormat,
  CastingShrinkPresetId,
  DxfVersion,
  LaserPalettePreset,
  ResinPrinterPresetId,
} from '@sjcad/interchange';
import type {
  BatchExportResultPayload,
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
  createActionButton,
  createButtonRow,
  createDrawerHeader,
  createLabeledCheckbox,
  createLabeledRow,
  createNumberField,
  createPanelSection,
  createSelectField,
  createStatusBanner,
  formatByteCount,
  populateSelectOptions,
  createCatalogSelectField,
  createStudioRow,
} from './panel-helpers.js';
import {
  formatCompensatedDimensionParity,
  UI_MOLD_COMP_QUICK_PRESETS,
} from './m34c-drafts.js';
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

export interface StudioBatchConfigStatus {
  readonly state: 'valid' | 'error';
  readonly message: string;
  readonly deliveryMode?: 'shop-folder' | 'zip' | undefined;
  readonly filename?: string | undefined;
  readonly artifactCount?: number | undefined;
}

export interface BatchExportDeliveryFileIo {
  getShopOutputFolderName(): string | null;
  writeExportArtifact(
    filename: string,
    payload: string | Uint8Array,
    mimeType: string,
  ): Promise<{ readonly method: string; readonly filename: string }>;
}

/** Parse semicolon/comma-separated `param=expr` configuration overrides (pure, Node-testable). */
export function parseConfigurationOverridesInput(
  raw: string,
): { readonly ok: true; readonly overrides: Record<string, string> } | { readonly ok: false; readonly error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return { ok: true, overrides: {} };
  const overrides: Record<string, string> = {};
  for (const part of trimmed.split(/[;,]/)) {
    const item = part.trim();
    if (item.length === 0) continue;
    const eqIdx = item.indexOf('=');
    if (eqIdx <= 0 || eqIdx === item.length - 1) {
      return {
        ok: false,
        error: `Invalid override "${item}". Use "paramName=expression" separated by ";".`,
      };
    }
    const key = item.slice(0, eqIdx).trim();
    const expr = item.slice(eqIdx + 1).trim();
    if (key.length === 0 || expr.length === 0) {
      return { ok: false, error: `Invalid override "${item}".` };
    }
    overrides[key] = expr;
  }
  return { ok: true, overrides };
}

/** Route batch export payload through FSA Shop Output Folder (sequential writes) or deterministic ZIP download. */
export async function deliverBatchExportResult(
  fileIo: BatchExportDeliveryFileIo,
  result: BatchExportResultPayload,
): Promise<{ readonly mode: 'shop-folder' | 'zip'; readonly summary: string; readonly writtenCount: number }> {
  const folderName = fileIo.getShopOutputFolderName();
  if (folderName !== null && result.artifacts !== undefined && result.artifacts.length > 0) {
    let writtenCount = 0;
    for (const art of result.artifacts) {
      const flatName = art.filename.replaceAll('/', '-');
      await fileIo.writeExportArtifact(flatName, new Uint8Array(art.bytes), art.mimeType);
      writtenCount += 1;
    }
    return {
      mode: 'shop-folder',
      writtenCount,
      summary: `Batch PASS (${String(result.manifest.configurationCount)} configs, ${String(writtenCount)} files -> Shop Folder "${folderName}")`,
    };
  }

  if (result.zipBytes === null) {
    throw new Error('Batch export did not return a ZIP archive payload.');
  }
  const zipArr = new Uint8Array(result.zipBytes);
  await fileIo.writeExportArtifact(result.zipFilename, zipArr, 'application/zip');
  return {
    mode: 'zip',
    writtenCount: 1,
    summary: `Batch PASS: ${result.zipFilename} (${String(result.manifest.configurationCount)} configs, ${String(result.manifest.artifactCount)} files, ${formatByteCount(zipArr.byteLength)})`,
  };
}

export interface StudioDrawerCallbacks {
  readonly onClose: () => void;
  readonly onSelectTab: (tab: StudioDrawerTab) => void;
  readonly onSetParameter: (name: string, expression: string, unit: ParameterUnit) => void;
  readonly onDeleteParameter: (name: string) => void;
  readonly onSetBinding: (featureId: FeatureId, targetPath: string, expression: string) => void;
  readonly onClearBinding: (featureId: FeatureId, targetPath: string) => void;
  readonly onReorderFeature: (featureId: FeatureId, targetIndex: number) => void;
  readonly onSetActiveConfiguration?: (configurationId: string | null) => void;
  readonly onUpsertConfiguration?: (row: DocumentConfigurationRow) => void;
  readonly onDeleteConfiguration?: (configurationId: string) => void;
  readonly onImportConfigurationCsv?: (csvText: string) => void;
  readonly onExportConfigurationCsv?: () => void;
  readonly onLoadBeltFamilyPreset?: () => void;
  readonly onBatchExportConfigurations?: (format: BatchExportFormat) => void;
  readonly onRunUnrollSquish: (params: UnrollSquishRequestParams) => void;
  readonly onChangeHeatmapChannel: (channel: StrainHeatmapChannel) => void;
  readonly onClearHeatmap: () => void;
  readonly onBuildLeatherPattern: (params: LeatherPatternRequestParams) => void;
  readonly onRunLeatherNesting: (params: LeatherNestingRequestParams) => void;
  readonly onOpenLeatherDfm?: (() => void) | undefined;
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
  readonly lastBatchConfigExport?: StudioBatchConfigStatus | null | undefined;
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
  readonly #configActiveSelect: HTMLSelectElement;
  readonly #configIdInput: HTMLInputElement;
  readonly #configOverridesInput: HTMLInputElement;
  readonly #configSaveBtn: HTMLButtonElement;
  readonly #configImportCsvBtn: HTMLButtonElement;
  readonly #configCsvFileInput: HTMLInputElement;
  readonly #configExportCsvBtn: HTMLButtonElement;
  readonly #configBeltPresetBtn: HTMLButtonElement;
  readonly #configTableBody: HTMLTableSectionElement;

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
  readonly #beltFinishRow: HTMLDivElement;
  readonly #beltSystemSelect: HTMLSelectElement;
  readonly #beltSizeInput: HTMLInputElement;
  readonly #beltWidthSelect: HTMLSelectElement;
  readonly #beltStyleSelect: HTMLSelectElement;
  readonly #beltColorSelect: HTMLSelectElement;
  readonly #beltBuckleSelect: HTMLSelectElement;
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
  readonly #compMaterialSel: HTMLSelectElement;
  readonly #compSuggestionBanner: HTMLDivElement;
  readonly #doubleCompBanner: HTMLDivElement;
  readonly #doubleCompOverrideChk: HTMLInputElement;
  readonly #doubleCompOverrideRow: HTMLLabelElement;
  readonly #shrinkSelect: HTMLSelectElement;
  #lastDisplayUnit: DisplayUnit = 'mm';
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
  readonly #batchExportFormatSelect: HTMLSelectElement;
  readonly #batchExportRunBtn: HTMLButtonElement;
  readonly #batchExportStatus: HTMLDivElement;

  #lastFeatureOptionKey = '';
  #lastBindingFieldKey = '';
  #lastMetadataKey = '';
  #lastUnrollSvg = '';
  #lastLeatherSvg = '';

  constructor(callbacks: StudioDrawerCallbacks) {
    this.#callbacks = callbacks;

    const header = createDrawerHeader(
      'SJ CAD STUDIO',
      'studio-drawer-close-btn',
      'Close Studio Drawer (Esc)',
      () => callbacks.onClose(),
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
    this.#paramsAlertEl = createStatusBanner('studio-params-alert');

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
    this.#paramUnitSelect = createSelectField({
      className: 'studio-select',
      testId: 'param-unit-select',
      ariaLabel: 'Parameter unit',
      items: SUPPORTED_PARAMETER_UNITS.map((u) => ({ value: u, label: u })),
    });
    this.#paramUnitSelect.value = 'mm';

    this.#paramSaveBtn = createActionButton(
      'Save',
      'param-save-btn',
      () => {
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
      },
      'studio-btn studio-btn-accent',
    );

    this.#paramTableBody = createEl('tbody');
    const paramTable = createEl(
      'table',
      { className: 'studio-table', testId: 'param-table' },
      createEl(
        'thead',
        {},
        createEl('tr', {}, ...['Name', 'Expression', 'Evaluated', ''].map((t) => createEl('th', { text: t }))),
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
    this.#bindingApplyBtn = createActionButton(
      'Bind',
      'binding-apply-btn',
      () => {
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
      },
      'studio-btn studio-btn-accent',
    );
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
    this.#reorderTargetInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'reorder-target-index-input',
      ariaLabel: 'Target timeline index',
      value: 0,
      min: '0',
      step: '1',
    });
    this.#reorderMoveToBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Move To #',
      testId: 'reorder-move-to-btn',
      attrs: { type: 'button' },
    });

    this.#configActiveSelect = createSelectField({
      testId: 'config-active-select',
      ariaLabel: 'Active configuration',
      items: [{ value: '', label: 'Base Document (No Overrides)' }],
      onChange: (val) => callbacks.onSetActiveConfiguration?.(val.length > 0 ? val : null),
    });
    this.#configIdInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'config-id-input',
      attrs: { type: 'text', placeholder: 'ID (e.g. us-36)', 'aria-label': 'Configuration ID' },
    });
    this.#configOverridesInput = createEl('input', {
      className: 'studio-input studio-input-grow',
      testId: 'config-overrides-input',
      attrs: {
        type: 'text',
        placeholder: 'Overrides (e.g. W=40 mm; H=50 mm)',
        'aria-label': 'Configuration parameter overrides',
      },
    });
    this.#configSaveBtn = createActionButton(
      'Save',
      'config-save-btn',
      () => {
        const id = this.#configIdInput.value.trim();
        if (id.length === 0) {
          this.#showLocalParamError('INVALID_NAME', 'Enter a configuration ID (e.g. us-36).');
          return;
        }
        const parsed = parseConfigurationOverridesInput(this.#configOverridesInput.value);
        if (!parsed.ok) {
          this.#showLocalParamError('INVALID_SYNTAX', parsed.error);
          return;
        }
        callbacks.onUpsertConfiguration?.({
          id,
          name: id,
          parameterOverrides: parsed.overrides,
        });
      },
      'studio-btn studio-btn-accent',
    );
    this.#configCsvFileInput = createEl('input', {
      testId: 'config-csv-file-input',
      attrs: { type: 'file', accept: '.csv,text/csv', hidden: 'true' },
    });
    this.#configCsvFileInput.addEventListener('change', () => {
      const file = this.#configCsvFileInput.files?.[0];
      this.#configCsvFileInput.value = '';
      if (file === undefined) return;
      void file.text().then((txt) => callbacks.onImportConfigurationCsv?.(txt));
    });
    this.#configImportCsvBtn = createActionButton('Import CSV', 'config-import-csv-btn', () => {
      this.#configCsvFileInput.click();
    });
    this.#configExportCsvBtn = createActionButton('Export CSV', 'config-export-csv-btn', () => {
      callbacks.onExportConfigurationCsv?.();
    });
    this.#configBeltPresetBtn = createActionButton(
      'Belt Family (31)',
      'config-belt-preset-btn',
      () => callbacks.onLoadBeltFamilyPreset?.(),
      'studio-btn studio-btn-accent',
      'Load 31-size US (26–60 in) + EU (70–130 cm) belt design table',
    );
    this.#configTableBody = createEl('tbody');
    const configTable = createEl(
      'div',
      { className: 'studio-config-table-wrap' },
      createEl(
        'table',
        { className: 'studio-table', testId: 'config-table' },
        createEl(
          'thead',
          {},
          createEl('tr', {}, ...['ID', 'Overrides', ''].map((t) => createEl('th', { text: t }))),
        ),
        this.#configTableBody,
      ),
    );

    const configSection = createEl(
      'details',
      { className: 'studio-section', testId: 'config-section', attrs: { open: 'true' } },
      createEl('summary', { className: 'studio-section-title', text: 'CONFIGURATIONS & DESIGN TABLE' }),
      createLabeledRow('Active', this.#configActiveSelect),
      createButtonRow('studio-row', this.#configIdInput, this.#configOverridesInput, this.#configSaveBtn),
      createButtonRow(
        'studio-row',
        this.#configImportCsvBtn,
        this.#configExportCsvBtn,
        this.#configBeltPresetBtn,
        this.#configCsvFileInput,
      ),
      configTable,
    );

    const paramsPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'studio-pane-params' },
      this.#paramsAlertEl,
      createPanelSection(
        'USER PARAMETERS & EQUATIONS',
        createStudioRow( this.#paramNameInput, this.#paramExprInput, this.#paramUnitSelect, this.#paramSaveBtn),
        paramTable,
      ),
      createPanelSection(
        'FEATURE PARAMETER BINDINGS',
        createStudioRow( this.#bindingFeatureSelect, this.#bindingFieldSelect),
        createStudioRow( this.#bindingExprInput, this.#bindingApplyBtn),
        this.#bindingListEl,
      ),
      configSection,
      createPanelSection(
        'TIMELINE REORDER (DEPENDENCY-SAFE)',
        createStudioRow( this.#reorderFeatureSelect),
        this.#reorderRangeLabel,
        createStudioRow( this.#reorderEarlierBtn, this.#reorderLaterBtn),
        createLabeledRow('Target index:', this.#reorderTargetInput, this.#reorderMoveToBtn),
      ),
    );

    // ==================== PANE 2: UNROLL / SQUISH ====================
    this.#unrollSurfaceSelect = createCatalogSelectField({
      testId: 'unroll-surface-select',
      ariaLabel: '3D Surface Preset',
      catalogKey: 'unroll-surface-select',
      defaultValue: 'dome',
    });
    this.#unrollPresetSelect = createCatalogSelectField({
      testId: 'unroll-preset-select',
      ariaLabel: 'Squish Elasticity Preset',
      catalogKey: 'unroll-preset-select',
      defaultValue: 'leather-vegtan',
    });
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
    this.#unrollChannelSelect = createCatalogSelectField<StrainHeatmapChannel>({
      className: 'studio-select',
      testId: 'unroll-channel-select',
      ariaLabel: 'Heatmap strain channel',
      catalogKey: 'unroll-channel-select',
      defaultValue: 'areal',
      onChange: (ch) => callbacks.onChangeHeatmapChannel(ch),
    });

    this.#unrollRunBtn = createActionButton(
      'Run Unroll / Squish',
      'unroll-run-btn',
      () => {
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
      },
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#unrollClearBtn = createActionButton('Clear 3D', 'unroll-clear-btn', () => callbacks.onClearHeatmap());
    this.#unrollErrorEl = createStatusBanner('unroll-error', { role: undefined });

    const metricCell = (label: string, valEl: HTMLElement): HTMLDivElement =>
      createEl('div', { className: 'studio-metric-cell' }, createEl('span', { className: 'studio-metric-k', text: label }), valEl);

    this.#unrollAlgoBadge = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'unroll-algo-badge' });
    this.#unrollEdgeErrVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'unroll-edge-err-val' });
    this.#unrollStrainVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'unroll-strain-val' });
    this.#unrollHideBadge = createEl('span', { className: 'studio-badge', text: 'Not run', testId: 'unroll-hide-badge' });
    this.#unrollSquishBackVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'unroll-squishback-val' });
    this.#unrollLegendMin = createEl('span', { text: '-0.0%' });
    this.#unrollLegendMax = createEl('span', { text: '+0.0%' });
    this.#unrollSvgPreview = createEl(
      'div',
      { className: 'studio-svg-box', testId: 'unroll-svg-preview' },
      createEl('div', { className: 'studio-preview-empty', text: 'Run Unroll / Squish to preview 2D flat pattern' }),
    );

    const unrollPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'studio-pane-unroll' },
      this.#unrollErrorEl,
      createPanelSection(
        '3D SURFACE FLATTENING & STRAIN',
        createLabeledRow('Surface', this.#unrollSurfaceSelect),
        createLabeledRow('Preset', this.#unrollPresetSelect),
        createLabeledRow('Hide', this.#unrollHideSelect),
        createLabeledRow('Limit %', this.#unrollStretchOverrideInput, this.#unrollChannelSelect),
        createStudioRow( this.#unrollRunBtn, this.#unrollClearBtn),
      ),
      createEl(
        'section',
        { className: 'studio-section', testId: 'unroll-metrics' },
        createEl(
          'div',
          { className: 'studio-metric-grid' },
          metricCell('Algorithm', this.#unrollAlgoBadge),
          metricCell('Max Edge Err', this.#unrollEdgeErrVal),
          metricCell('Max Areal / Stretch', this.#unrollStrainVal),
          metricCell('Hide Preset (OR-13)', this.#unrollHideBadge),
        ),
        createEl('div', { className: 'studio-metric-row' }, createEl('span', { className: 'studio-metric-k', text: 'SquishBack:' }), this.#unrollSquishBackVal),
        createEl('div', { className: 'studio-legend', testId: 'unroll-legend' }, this.#unrollLegendMin, createEl('div', { className: 'studio-legend-bar' }), this.#unrollLegendMax),
      ),
      this.#unrollSvgPreview,
    );

    // ==================== PANE 3: LEATHERCRAFT & HIDE NESTING ====================
    this.#leatherTemplateSelect = createCatalogSelectField({
      testId: 'leather-template-select',
      ariaLabel: 'Leathercraft Product Template',
      catalogKey: 'leather-template-select',
      defaultValue: 'belt',
    });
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

    this.#beltSystemSelect = createCatalogSelectField({
      className: 'studio-select',
      testId: 'leather-belt-system',
      ariaLabel: 'Belt size system',
      catalogKey: 'leather-belt-system',
      defaultValue: 'US',
    });
    this.#beltSizeInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'leather-belt-size',
      ariaLabel: 'Belt waist size',
      value: 38,
      min: '26',
      max: '130',
    });
    this.#beltWidthSelect = createCatalogSelectField({
      className: 'studio-select',
      testId: 'leather-belt-width',
      ariaLabel: 'Belt width mm',
      catalogKey: 'leather-belt-width',
      defaultValue: '38.1',
    });
    this.#beltStyleSelect = createCatalogSelectField({
      className: 'studio-select',
      testId: 'leather-belt-style',
      ariaLabel: 'Belt style preset',
      catalogKey: 'leather-belt-style',
      defaultValue: 'dress',
    });
    this.#beltOptionsRow = createStudioRow( this.#beltSystemSelect, this.#beltSizeInput, this.#beltWidthSelect, this.#beltStyleSelect);
    this.#beltColorSelect = createCatalogSelectField({
      className: 'studio-select studio-input-grow',
      testId: 'leather-belt-color',
      ariaLabel: 'Belt leather tannery color',
      catalogKey: 'leather-belt-color',
      defaultValue: 'horween-english-tan-dublin',
    });
    this.#beltBuckleSelect = createCatalogSelectField({
      className: 'studio-select',
      testId: 'leather-belt-buckle',
      ariaLabel: 'Belt buckle style and finish',
      catalogKey: 'leather-belt-buckle',
      defaultValue: 'heel-bar:natural-brass',
    });
    this.#beltFinishRow = createStudioRow(this.#beltColorSelect, this.#beltBuckleSelect);

    this.#walletStyleSelect = createCatalogSelectField({
      testId: 'leather-wallet-style',
      ariaLabel: 'Wallet style',
      catalogKey: 'leather-wallet-style',
      defaultValue: 'bifold-turned',
    });
    this.#walletOptionsRow = createLabeledRow('Style', this.#walletStyleSelect);

    this.#strapStyleSelect = createCatalogSelectField({
      testId: 'leather-strap-style',
      ariaLabel: 'Watch strap style',
      catalogKey: 'leather-strap-style',
      defaultValue: 'dress-standard',
    });
    this.#strapOptionsRow = createLabeledRow('Style', this.#strapStyleSelect);

    this.#gussetKindSelect = createCatalogSelectField({
      testId: 'leather-gusset-kind',
      ariaLabel: 'Gusset construction kind',
      catalogKey: 'leather-gusset-kind',
      defaultValue: 'exterior-flush',
    });
    this.#gussetDepthInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'leather-gusset-depth',
      ariaLabel: 'Gusset depth mm',
      value: 110,
      min: '25',
      max: '260',
    });
    this.#gussetOptionsRow = createStudioRow( this.#gussetKindSelect, createEl('span', { className: 'studio-inline-label', text: 'Depth' }), this.#gussetDepthInput);

    const syncTemplateOptionVisibility = (): void => {
      const kind = this.#leatherTemplateSelect.value as LeatherStudioTemplateKind;
      this.#beltOptionsRow.hidden = kind !== 'belt';
      this.#beltFinishRow.hidden = kind !== 'belt';
      this.#walletOptionsRow.hidden = kind !== 'wallet';
      this.#strapOptionsRow.hidden = kind !== 'watch-strap';
      this.#gussetOptionsRow.hidden = kind !== 'gusset';
    };
    this.#leatherTemplateSelect.value = 'wallet';
    syncTemplateOptionVisibility();
    this.#leatherTemplateSelect.addEventListener('change', syncTemplateOptionVisibility);

    this.#leatherBuildBtn = createActionButton(
      'Build Pattern',
      'leather-build-btn',
      () => {
        const [bStyle, bFinish] = this.#beltBuckleSelect.value.split(':') as [
          'heel-bar' | 'center-bar' | 'roller',
          string,
        ];
        callbacks.onBuildLeatherPattern({
          kind: this.#leatherTemplateSelect.value as LeatherStudioTemplateKind,
          hideId: this.#leatherHideSelect.value,
          beltSizeSystem: this.#beltSystemSelect.value as BeltSizeSystem,
          beltSizeValue: Number(this.#beltSizeInput.value) || 38,
          beltWidthMm: Number(this.#beltWidthSelect.value) || 38.1,
          beltStyle: this.#beltStyleSelect.value as BeltStylePreset,
          leatherColorId: this.#beltColorSelect.value,
          buckleStyle: bStyle,
          hardwareFinishId: bFinish,
          walletStyle: this.#walletStyleSelect.value as WalletStyleKind,
          watchStrapStyle: this.#strapStyleSelect.value as WatchStrapStyleKind,
          gussetKind: this.#gussetKindSelect.value as GussetConstructionKind,
          gussetDepthMm: Number(this.#gussetDepthInput.value) || 110,
        });
      },
      'studio-btn studio-btn-accent',
    );

    this.#leatherErrorEl = createStatusBanner('leather-error', { role: undefined });
    this.#leatherPatternSummary = createEl('div', {
      className: 'studio-status-line',
      text: 'Select a template and click Build Pattern.',
      testId: 'leather-pattern-summary',
    });

    this.#nestingSheetWInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'nesting-sheet-width',
      ariaLabel: 'Hide sheet width mm',
      value: 560,
      min: '250',
      max: '2400',
    });
    this.#nestingSheetHInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'nesting-sheet-height',
      ariaLabel: 'Hide sheet height mm',
      value: 360,
      min: '200',
      max: '1500',
    });
    this.#nestingGrainLockSelect = createCatalogSelectField({
      testId: 'nesting-grain-lock',
      ariaLabel: 'Grain lock mode',
      catalogKey: 'nesting-grain-lock',
      defaultValue: 'locked-0',
    });
    this.#nestingIncludeScarsCheckbox = createEl('input', {
      testId: 'nesting-include-scars',
      attrs: { type: 'checkbox', checked: 'checked', 'aria-label': 'Include scar exclusion zones' },
    });
    this.#nestingQtyInput = createNumberField({
      className: 'studio-input studio-input-tiny',
      testId: 'nesting-qty-input',
      ariaLabel: 'Nesting quantity multiplier',
      value: 1,
      min: '1',
      max: '4',
    });
    this.#nestingRunBtn = createActionButton(
      'Run Hide Nesting (L-04)',
      'nesting-run-btn',
      () =>
        callbacks.onRunLeatherNesting({
          hideId: this.#leatherHideSelect.value,
          sheetWidthMm: Number(this.#nestingSheetWInput.value) || 560,
          sheetHeightMm: Number(this.#nestingSheetHInput.value) || 360,
          includeScars: this.#nestingIncludeScarsCheckbox.checked,
          grainLock: this.#nestingGrainLockSelect.value as GrainLockMode,
          quantityMultiplier: Number(this.#nestingQtyInput.value) || 1,
          partSpacingMm: 4,
          randomSeed: 42,
        }),
      'studio-btn studio-btn-accent',
    );

    this.#nestingUtilVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'nesting-utilization-val' });
    this.#nestingGrainErrVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'nesting-grain-err-val' });
    this.#nestingPlacedVal = createEl('span', { className: 'studio-metric-val', text: '—', testId: 'nesting-placed-val' });
    this.#nestingVerifyBadge = createEl('span', { className: 'studio-badge', text: 'Idle', testId: 'nesting-verify-badge' });
    this.#leatherSvgPreview = createEl(
      'div',
      { className: 'studio-svg-box', testId: 'leather-svg-preview' },
      createEl('div', { className: 'studio-preview-empty', text: 'Build a pattern or run L-04 Hide Nesting to preview' }),
    );

    const openDfmBtn = createActionButton(
      'Leather Stack, DFM & Stitch Studio',
      'open-leather-dfm-btn',
      () => callbacks.onOpenLeatherDfm?.(),
      'studio-btn studio-btn-accent',
    );

    const leatherPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'studio-pane-leather' },
      this.#leatherErrorEl,
      createPanelSection(
        'LEATHERCRAFT TEMPLATES & HIDE LIBRARY',
        createStudioRow( this.#leatherTemplateSelect, this.#leatherBuildBtn),
        this.#beltOptionsRow,
        this.#beltFinishRow,
        this.#walletOptionsRow,
        this.#strapOptionsRow,
        this.#gussetOptionsRow,
        createLabeledRow('Hide', this.#leatherHideSelect),
        this.#leatherHideMeta,
        this.#leatherPatternSummary,
      ),
      createPanelSection(
        'DETERMINISTIC HIDE NESTING (L-04, SCARS & GRAIN LOCK)',
        createLabeledRow('Hide mm', this.#nestingSheetWInput, createEl('span', { className: 'studio-inline-label', text: '×' }), this.#nestingSheetHInput, createEl('span', { className: 'studio-inline-label', text: 'Qty' }), this.#nestingQtyInput),
        createStudioRow( this.#nestingGrainLockSelect, createEl('label', { className: 'studio-check-label' }, this.#nestingIncludeScarsCheckbox, createEl('span', { text: 'Scars' }))),
        createStudioRow( this.#nestingRunBtn),
        createEl(
          'div',
          { className: 'studio-metric-grid', testId: 'nesting-metrics' },
          metricCell('Hide / BBox Util.', this.#nestingUtilVal),
          metricCell('Placed Parts', this.#nestingPlacedVal),
          metricCell('Max Grain Err', this.#nestingGrainErrVal),
          metricCell('Clipper2 Audit', this.#nestingVerifyBadge),
        ),
      ),
      this.#leatherSvgPreview,
      createStudioRow(openDfmBtn),
    );

    // ==================== PANE 4: TIER-1 PRODUCTION EXPORT ====================
    this.#tier1SourceLabel = createEl('span', {
      className: 'studio-hint-text',
      text: 'Active 2D Source: Default Bifold Wallet (or latest Studio pattern)',
      testId: 'tier1-source-label',
    });
    this.#tier1ErrorEl = createStatusBanner('tier1-error', { role: undefined });

    this.#tier1SvgPaletteSelect = createCatalogSelectField({
      testId: 'tier1-svg-palette',
      ariaLabel: 'Laser SVG Palette',
      catalogKey: 'tier1-svg-palette',
      defaultValue: 'lightburn-default',
    });
    this.#tier1KerfSelect = createEl('select', {
      className: 'studio-select studio-input-grow',
      testId: 'tier1-kerf-preset',
      attrs: { 'aria-label': 'Laser Kerf Preset' },
    });
    this.#tier1ExportSvgBtn = createActionButton(
      'Export Laser SVG',
      'tier1-export-svg-btn',
      () =>
        callbacks.onExportTier12D({
          format: 'svg',
          svgPalette: this.#tier1SvgPaletteSelect.value as LaserPalettePreset,
          kerfPresetId: this.#tier1KerfSelect.value,
        }),
      'studio-btn studio-btn-accent',
    );
    this.#tier1SvgStatus = createEl('div', { className: 'studio-status-line', text: 'Ready for 1:1 true-scale SVG export.', testId: 'tier1-svg-status' });

    this.#tier1DxfVersionSelect = createCatalogSelectField({
      testId: 'tier1-dxf-version',
      ariaLabel: 'DXF Version',
      catalogKey: 'tier1-dxf-version',
      defaultValue: 'AC1015',
    });
    this.#tier1ExportDxfBtn = createActionButton(
      'Export & Audit DXF',
      'tier1-export-dxf-btn',
      () =>
        callbacks.onExportTier12D({
          format: 'dxf',
          dxfVersion: this.#tier1DxfVersionSelect.value as DxfVersion,
          kerfPresetId: this.#tier1KerfSelect.value,
        }),
      'studio-btn studio-btn-accent',
    );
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
    this.#tier1ExportClickerBtn = createActionButton(
      'Export Clicker-Die',
      'tier1-export-clicker-btn',
      () => {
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
      },
      'studio-btn studio-btn-accent',
    );
    this.#tier1ClickerStatus = createEl('div', {
      className: 'studio-status-line',
      text: 'Zero-kerf (0.00 mm) steel-rule die DXF. Blank factor emits honest unknown_factor.',
      testId: 'tier1-clicker-status',
    });
    this.#tier1ClickerPresses = createEl('div', { className: 'studio-press-list', testId: 'tier1-clicker-presses' });

    this.#tier1ExportTiledBtn = createActionButton('Export Tiled Belt (1016×610)', 'tier1-export-tiled-btn', () =>
      callbacks.onExportTier12D({
        format: 'tiled-belt',
        svgPalette: this.#tier1SvgPaletteSelect.value as LaserPalettePreset,
      }),
    );
    this.#tier1TiledStatus = createEl('div', { className: 'studio-status-line', text: 'Trotec Speedy 400 class bed (1016 × 610 mm).', testId: 'tier1-tiled-status' });

    this.#tier1ExportStlBtn = createActionButton('STL', 'tier1-export-stl-btn', () => dispatch3D('stl'));
    this.#tier1Export3mfBtn = createActionButton('3MF', 'tier1-export-3mf-btn', () => dispatch3D('3mf'));
    this.#tier1ExportSetupMdBtn = createActionButton('Setup MD', 'tier1-export-setup-md-btn', () => dispatch3D('setup-sheet-md'));
    this.#tier1ExportSetupJsonBtn = createActionButton('Setup JSON', 'tier1-export-setup-json-btn', () => dispatch3D('setup-sheet-json'));

    this.#tier13dStatus = createEl('div', {
      className: 'studio-status-line',
      text: 'Export watertight STL / 3MF or Companion Setup Sheet for active 3D solid.',
      testId: 'tier1-3d-status',
    });

    // OR-03 Casting Shrink / OR-16 Bidirectional Material Advisor & Double-Compensation Guard
    const shrinkSelect = createSelectField({
      testId: 'tier1-shrink-preset',
      ariaLabel: 'Casting Shrink Alloy Preset',
      items: [
        ...UI_CASTING_SHRINK_PRESETS.map((p) => ({ value: p.id, label: p.label })),
        { value: 'custom', label: 'Custom Test Bar (L_cad / L_metal)' },
      ],
    });
    this.#shrinkSelect = shrinkSelect;
    this.#compMaterialSel = createSelectField({
      testId: 'tier1-comp-material',
      ariaLabel: 'OR-16 Bidirectional Material Compensation Preset',
      items: [
        { value: 'none', label: 'Nominal 1:1 Stable (0.00% → 1.0000×)' },
        ...UI_MOLD_COMP_QUICK_PRESETS.filter((p) => p.id !== 'none').map((p) => ({
          value: p.id,
          label: p.label,
        })),
      ],
    });
    this.#compSuggestionBanner = createEl('div', {
      className: 'studio-badge-warn',
      testId: 'tier1-comp-suggestion-banner',
    });
    this.#compSuggestionBanner.hidden = true;
    this.#doubleCompBanner = createEl('div', {
      className: 'studio-badge-warn',
      testId: 'tier1-double-comp-banner',
    });
    this.#doubleCompBanner.hidden = true;
    const dblOverride = createLabeledCheckbox(
      'Override 1:1 Lock (allow stacked S² export)',
      'tier1-double-comp-override',
      false,
      undefined,
      'mach-check-label',
    );
    this.#doubleCompOverrideChk = dblOverride.checkbox;
    this.#doubleCompOverrideRow = dblOverride.row;
    this.#doubleCompOverrideRow.hidden = true;
    this.#doubleCompOverrideChk.addEventListener('change', () => {
      const locked = !this.#doubleCompOverrideChk.checked;
      this.#compMaterialSel.disabled = locked;
      this.#shrinkSelect.disabled = locked;
    });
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

    const resinChordSelect = createSelectField({
      testId: 'tier1-resin-chord',
      ariaLabel: 'Resin DLP Chord Tolerance',
      items: UI_RESIN_CHORD_PRESETS.map((p) => ({ value: p.id, label: p.label })),
    });
    const machineModeSelect = createCatalogSelectField({
      testId: 'tier1-machine-mode',
      ariaLabel: 'Setup Sheet Machine Mode',
      catalogKey: 'tier1-machine-mode',
      defaultValue: 'cnc-mill',
    });

    const syncShopReadinessUi = (): void => {
      const choice = shrinkSelect.value as ShrinkPresetChoice;
      shrinkWarningBadge.hidden = !isReferenceDefaultShrinkPreset(choice);
      const isCustom = choice === 'custom';
      shrinkCustomRow.hidden = !isCustom;
      shrinkCustomReadout.hidden = !isCustom;
      if (isCustom) {
        const res = computeReciprocalShrinkFactor(shrinkLCadInput.value, shrinkLMetalInput.value);
        shrinkCustomReadout.textContent = res.ok
          ? `Shop-Measured S_total = ${res.sTotal.toFixed(5)}× (${res.lCadMm} / ${res.lMetalMm} mm)`
          : res.error;
      }
      const matPreset = UI_MOLD_COMP_QUICK_PRESETS.find((p) => p.id === this.#compMaterialSel.value);
      if (matPreset === undefined || matPreset.behavior === 'stable') {
        this.#compSuggestionBanner.hidden = true;
        this.#compSuggestionBanner.textContent = '';
      } else {
        const dir =
          matPreset.behavior === 'shrinkage'
            ? 'Scale UP (Shrinkage)'
            : 'Scale DOWN (Expansion)';
        this.#compSuggestionBanner.hidden = false;
        this.#compSuggestionBanner.textContent = `${dir}: ${matPreset.deltaPct} → ${matPreset.scale[0].toFixed(4)}× (50 mm → ${formatCompensatedDimensionParity(50, matPreset.scale[0], this.#lastDisplayUnit)})`;
      }
    };
    shrinkSelect.addEventListener('change', syncShopReadinessUi);
    this.#compMaterialSel.addEventListener('change', syncShopReadinessUi);
    shrinkLCadInput.addEventListener('input', syncShopReadinessUi);
    shrinkLMetalInput.addEventListener('input', syncShopReadinessUi);

    const build3DRequest = (format: Tier1Export3DRequestParams['format']): Tier1Export3DRequestParams | null => {
      const choice = shrinkSelect.value as ShrinkPresetChoice;
      const matChoice = this.#compMaterialSel.value;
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
      } else if (matChoice !== 'none') {
        shrinkFields = { materialId: matChoice };
      } else if (choice !== 'none') {
        shrinkFields = { shrinkPresetId: choice as CastingShrinkPresetId };
      }
      this.#tier1ErrorEl.hidden = true;
      return {
        format,
        ...shrinkFields,
        ...(resinId !== '' ? { resinChordPresetId: resinId } : {}),
        ...(this.#doubleCompOverrideChk.checked ? { allowDoubleCompensationOverride: true } : {}),
        machineMode,
      };
    };

    const dispatch3D = (format: Tier1Export3DRequestParams['format']): void => {
      const req = build3DRequest(format);
      if (req !== null) callbacks.onExportTier13D(req);
    };

    const shopReadinessPanel = createEl(
      'div',
      { className: 'studio-shop-panel', testId: 'tier1-shop-panel' },
      this.#doubleCompBanner,
      this.#doubleCompOverrideRow,
      createLabeledRow('Material', this.#compMaterialSel),
      this.#compSuggestionBanner,
      createLabeledRow('Shrink', shrinkSelect),
      shrinkWarningBadge,
      shrinkCustomRow,
      shrinkCustomReadout,
      createLabeledRow('Resin', resinChordSelect),
      createLabeledRow('Machine', machineModeSelect),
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
    this.#tier1HpglKnifeModeSelect = createCatalogSelectField({
      testId: 'tier1-hpgl-knife-mode',
      ariaLabel: 'HPGL knife compensation mode',
      catalogKey: 'tier1-hpgl-knife-mode',
      defaultValue: 'drag',
    });
    this.#tier1HpglBladeOffsetInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'tier1-hpgl-blade-offset',
      ariaLabel: 'Drag-knife blade offset in mm',
      value: 0.5,
      step: '0.1',
      min: '0.05',
      max: '10',
    });
    this.#tier1ExportHpglBtn = createActionButton(
      'Export HPGL / PLT',
      'tier1-export-hpgl-btn',
      () => {
        const bladeOffset = Number(this.#tier1HpglBladeOffsetInput.value);
        callbacks.onExportTier12D({
          format: 'hpgl',
          hpglKnifeMode: this.#tier1HpglKnifeModeSelect.value as HpglKnifeMode,
          ...(Number.isFinite(bladeOffset) && bladeOffset > 0 ? { hpglBladeOffsetMm: bladeOffset } : {}),
        });
      },
      'studio-btn studio-btn-accent',
    );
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
    this.#tier1BatchValidateBtn = createActionButton(
      'Validate Die Batch',
      'tier1-batch-validate-btn',
      () => {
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
        createEl('div', { className: 'studio-section-title', text: 'HPGL / PLT PLOTTER & KNIFE KINEMATICS' }),
        createStudioRow( this.#tier1HpglKnifeModeSelect),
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
        createStudioRow( this.#tier1BatchTonnageInput, this.#tier1BatchValidateBtn),
        this.#tier1BatchStatus,
        this.#tier1BatchPresses,
      ),
    );
    m44Panel.hidden = true;

    const m44ToggleBtn = createEl('button', {
      className: 'studio-inline-toggle',
      text: 'HPGL / Batch ▸',
      title: 'Reveal HPGL/PLT Plotter & Multi-Die Batch Validation',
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

    this.#batchExportFormatSelect = createCatalogSelectField<BatchExportFormat>({
      testId: 'batch-export-format-select',
      ariaLabel: 'Batch export format',
      catalogKey: 'batch-export-format-select',
      defaultValue: 'svg-tiled-belt',
    });
    this.#batchExportRunBtn = createActionButton(
      'Batch Export',
      'batch-export-run-btn',
      () =>
        callbacks.onBatchExportConfigurations?.(
          this.#batchExportFormatSelect.value as BatchExportFormat,
        ),
      'studio-btn studio-btn-accent',
    );
    this.#batchExportStatus = createStatusBanner('batch-export-status', {
      className: 'studio-status-line',
      text: 'Export all configurations to Shop Folder or deterministic .zip.',
      hidden: false,
    });

    const exportPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'studio-pane-export2d' },
      this.#tier1SourceLabel,
      this.#tier1ErrorEl,
      createPanelSection(
        'BATCH EXPORT CONFIGURATIONS',
        createButtonRow('studio-row', this.#batchExportFormatSelect, this.#batchExportRunBtn),
        this.#batchExportStatus,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl(
          'div',
          { className: 'studio-section-title studio-section-title-row' },
          createEl('span', { text: '1:1 LASER SVG & KERF PRESET' }),
          createEl('span', { className: 'studio-inline-toggle-group' }, shopToggleBtn, m44ToggleBtn),
        ),
        createStudioRow( this.#tier1SvgPaletteSelect),
        createStudioRow( this.#tier1KerfSelect, this.#tier1ExportSvgBtn),
        this.#tier1SvgStatus,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'PRODUCTION DXF (AC1015 / AC1009)' }),
        createStudioRow( this.#tier1DxfVersionSelect, this.#tier1ExportDxfBtn),
        this.#tier1DxfStatus,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'CLICKER-DIE ZERO-KERF DXF (OR-02 / OR-11)' }),
        createStudioRow( this.#tier1ClickerTonnageInput, this.#tier1ExportClickerBtn),
        this.#tier1ClickerStatus,
        this.#tier1ClickerPresses,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'TILED BELT & 3D INTERCHANGE (STL / 3MF / SETUP)' }),
        createStudioRow( this.#tier1ExportTiledBtn),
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
        attrs: { 'aria-label': 'Studio Workbench Drawer' },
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

    const visibleRows = rows.filter((r) => !r.name.startsWith('_sj_'));
    this.#paramSaveBtn.disabled = disableActions;
    this.#paramTableBody.replaceChildren();
    if (visibleRows.length === 0) {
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
      for (const row of visibleRows) {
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

    // Configurations & Design Table
    const configTable = wb.evaluation?.state.configurations;
    const configRows = configTable?.rows ?? [];
    const activeConfigId = configTable?.activeConfigurationId ?? '';
    populateSelectOptions(
      this.#configActiveSelect,
      [
        { value: '', label: 'Base Document (No Overrides)' },
        ...configRows.map((r) => ({ value: r.id, label: `${r.id} — ${r.name}` })),
      ],
      activeConfigId ?? '',
    );
    this.#configActiveSelect.disabled = disableActions || configRows.length === 0;
    this.#configSaveBtn.disabled = disableActions;
    this.#configImportCsvBtn.disabled = disableActions;
    this.#configExportCsvBtn.disabled = disableActions || configRows.length === 0;
    this.#configBeltPresetBtn.disabled = disableActions;

    this.#configTableBody.replaceChildren();
    if (configRows.length === 0) {
      this.#configTableBody.append(
        createEl(
          'tr',
          {},
          createEl('td', {
            className: 'studio-table-empty',
            text: 'No configurations yet. Add a row or click Belt Family (31).',
            attrs: { colspan: '3' },
          }),
        ),
      );
    } else {
      for (const row of configRows) {
        const isActive = row.id === activeConfigId;
        const overrideTxt =
          Object.entries(row.parameterOverrides)
            .map(([k, v]) => `${k}=${v}`)
            .join('; ') || '—';
        const delBtn = createActionButton(
          '×',
          `config-delete-${row.id}`,
          () => this.#callbacks.onDeleteConfiguration?.(row.id),
          'studio-mini-btn studio-mini-btn-danger',
          `Delete configuration ${row.id}`,
        );
        delBtn.disabled = disableActions;
        this.#configTableBody.append(
          createEl(
            'tr',
            {
              testId: `config-row-${row.id}`,
              dataset: { active: String(isActive) },
            },
            createEl('td', {
              className: 'studio-mono',
              text: isActive ? `● ${row.id}` : row.id,
            }),
            createEl('td', { className: 'studio-mono', text: overrideTxt }),
            createEl('td', {}, delBtn),
          ),
        );
      }
    }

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
    this.#batchExportRunBtn.disabled = disableActions || configRows.length === 0;
    if (studio.lastBatchConfigExport !== undefined && studio.lastBatchConfigExport !== null) {
      const bc = studio.lastBatchConfigExport;
      this.#batchExportStatus.textContent = bc.message;
      this.#batchExportStatus.dataset['state'] = bc.state;
      if (bc.deliveryMode !== undefined) {
        this.#batchExportStatus.dataset['deliveryMode'] = bc.deliveryMode;
      }
    }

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
    this.#lastDisplayUnit = wb.displayUnit;
    const activeMoldComp = wb.evaluation?.features.find(
      (f) =>
        f.mesh !== null &&
        f.visible &&
        !f.suppressed &&
        !f.suppressedByDependency &&
        !f.rolledBack &&
        f.activeMoldCompensation !== undefined,
    )?.activeMoldCompensation;
    if (activeMoldComp !== undefined) {
      this.#doubleCompBanner.hidden = false;
      this.#doubleCompOverrideRow.hidden = false;
      this.#doubleCompBanner.textContent = `Double-Compensation Guard: Mode B "${activeMoldComp.featureName}" (${activeMoldComp.materialId} ${activeMoldComp.scale[0].toFixed(4)}×) active — export locked to 1.0000× to prevent S² scaling.`;
      const locked = !this.#doubleCompOverrideChk.checked;
      this.#compMaterialSel.disabled = locked;
      this.#shrinkSelect.disabled = locked;
    } else {
      this.#doubleCompBanner.hidden = true;
      this.#doubleCompOverrideRow.hidden = true;
      this.#doubleCompOverrideChk.checked = false;
      this.#compMaterialSel.disabled = false;
      this.#shrinkSelect.disabled = false;
    }
    const curMatPreset = UI_MOLD_COMP_QUICK_PRESETS.find((p) => p.id === this.#compMaterialSel.value);
    if (curMatPreset !== undefined && curMatPreset.behavior !== 'stable') {
      const dir =
        curMatPreset.behavior === 'shrinkage'
          ? 'Scale UP (Shrinkage)'
          : 'Scale DOWN (Expansion)';
      this.#compSuggestionBanner.hidden = false;
      this.#compSuggestionBanner.textContent = `${dir}: ${curMatPreset.deltaPct} → ${curMatPreset.scale[0].toFixed(4)}× (50 mm → ${formatCompensatedDimensionParity(50, curMatPreset.scale[0], this.#lastDisplayUnit)})`;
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

  syncBeltControls(params: LeatherPatternRequestParams): void {
    this.#leatherTemplateSelect.value = params.kind;
    this.#beltOptionsRow.hidden = params.kind !== 'belt';
    this.#beltFinishRow.hidden = params.kind !== 'belt';
    this.#walletOptionsRow.hidden = params.kind !== 'wallet';
    this.#strapOptionsRow.hidden = params.kind !== 'watch-strap';
    this.#gussetOptionsRow.hidden = params.kind !== 'gusset';
    if (params.beltStyle !== undefined) this.#beltStyleSelect.value = params.beltStyle;
    if (params.leatherColorId !== undefined) this.#beltColorSelect.value = params.leatherColorId;
    if (params.buckleStyle !== undefined && params.hardwareFinishId !== undefined) {
      this.#beltBuckleSelect.value = `${params.buckleStyle}:${params.hardwareFinishId}`;
    }
  }
}
