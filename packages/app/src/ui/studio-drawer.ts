import type {
  DocumentConfigurationRow,
  FeatureId,
  ParameterUnit,
} from '@sjcad/kernel';
import type { DisplayUnit } from '@sjcad/kernel/precision';
import type {
  AnchorStitchPatternKind,
  BeltSizeSystem,
  BeltStylePreset,
  BombeProfileKind,
  GrainLockMode,
  GussetConstructionKind,
  HideCutRegionId,
  LacingPatternKind,
  LeatherClosureWorkbenchMode,
  LeatherFastenerKind,
  LeatherFormingWorkbenchMode,
  LeatherProductionMode,
  SpecialtyLeatherConstructionMode,
  SquishElasticityPreset,
  WalletStyleKind,
  WatchStrapStyleKind,
  ZipperGaugeClass,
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
  LeatherClosurePresserFootPreset,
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
  bindDisplayLengthInput,
  sel,
  createActionButton,
  createBadge,
  createButtonRow,
  createDataTable,
  createDetailsSection,
  createDivRow,
  createDrawerHeader,
  createEmptyTableRow,
  createFieldGroup,
  createHintText,
  createLabeledCheckbox,
  createLabeledRow,
  createPanelSection,
  createPreBox,
  createSelectField,
  createStatusBanner,
  createStatusLine,
  createStudioRow,
  createTextField,
  formatByteCount,
  hiddenEl,
  inlineLbl,
  makeNumInput,
  mountSvgPreview,
  populateSelectOptions,
  renderMetricsPre,
  setDisabled,
  setHidden,
  setStatusBox,
  syncBannerText,
  syncSpanUnitFields,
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

const SPECIALTY_DEFAULTS: Readonly<Record<SpecialtyLeatherConstructionMode, readonly [number, number, number, string]>> = {
  'bombe-strap': [120, 20, 2, 'Crown'],
  'curved-mandrel-strap': [115, 20, 30, 'Radius'],
  'drop-in-bag-liner': [240, 180, 80, 'Gusset'],
  'quilted-panel': [200, 150, 3, 'Foam'],
  'mystery-braid-strap': [300, 30, 3, 'Strands'],
};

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
  mountSvgPreview(container, svgText, { emptyLabel, highContrast: true, svgClass: 'studio-preview-svg' });
}

export class StudioDrawer {
  readonly element: HTMLElement;
  readonly #callbacks: StudioDrawerCallbacks;
  readonly #tabButtons: Record<StudioDrawerTab, HTMLButtonElement>;
  readonly #panes: Record<StudioDrawerTab, HTMLDivElement>;

  // Tab 1: Parameters & Timeline Reorder
  readonly #paramsAlertEl: HTMLDivElement;
  readonly #paramSaveBtn: HTMLButtonElement;
  readonly #paramTableBody: HTMLTableSectionElement;
  readonly #bindingFeatureSelect: HTMLSelectElement;
  readonly #bindingFieldSelect: HTMLSelectElement;
  readonly #bindingApplyBtn: HTMLButtonElement;
  readonly #bindingListEl: HTMLDivElement;
  readonly #reorderFeatureSelect: HTMLSelectElement;
  readonly #reorderRangeLabel: HTMLSpanElement;
  readonly #reorderEarlierBtn: HTMLButtonElement;
  readonly #reorderLaterBtn: HTMLButtonElement;
  readonly #reorderMoveToBtn: HTMLButtonElement;
  readonly #configActiveSelect: HTMLSelectElement;
  readonly #configSaveBtn: HTMLButtonElement;
  readonly #configImportCsvBtn: HTMLButtonElement;
  readonly #configExportCsvBtn: HTMLButtonElement;
  readonly #configBeltPresetBtn: HTMLButtonElement;
  readonly #configTableBody: HTMLTableSectionElement;

  // Tab 2: Unroll / Squish
  readonly #unrollHideSelect: HTMLSelectElement;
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
  readonly #beltStyleSelect: HTMLSelectElement;
  readonly #beltColorSelect: HTMLSelectElement;
  readonly #beltBuckleSelect: HTMLSelectElement;
  readonly #walletOptionsRow: HTMLDivElement;
  readonly #strapOptionsRow: HTMLDivElement;
  readonly #gussetOptionsRow: HTMLDivElement;
  readonly #specialtyControlsBox: HTMLDivElement;
  readonly #specialtyModeSelect: HTMLSelectElement;
  readonly #specialtyBombeProfileRow: HTMLDivElement;
  readonly #specialtyLenLbl: HTMLSpanElement;
  readonly #specialtyLengthInput: HTMLInputElement;
  readonly #specialtyWidthLbl: HTMLSpanElement;
  readonly #specialtyWidthInput: HTMLInputElement;
  readonly #specialtyParamALbl: HTMLSpanElement;
  readonly #specialtyParamAInput: HTMLInputElement;
  readonly #specialtyPitchLbl: HTMLSpanElement;
  readonly #specialtyPitchInput: HTMLInputElement;
  readonly #specialtyMetricsEl: HTMLDivElement;
  readonly #specialtyCutListPre: HTMLPreElement;
  #specialtyLengthMm = 120;
  #specialtyWidthMm = 20;
  #specialtyParamAVal = 2;
  #specialtyPitchMm = 3.85;
  readonly #productionControlsBox: HTMLDivElement;
  readonly #prodStackLbl: HTMLSpanElement;
  readonly #prodStackInput: HTMLInputElement;
  readonly #prodMetricsEl: HTMLDivElement;
  readonly #prodSheetPre: HTMLPreElement;
  #prodRawStackMm = 6.4;
  readonly #formingControlsBox: HTMLDivElement;
  readonly #formBuckDepthLbl: HTMLSpanElement;
  readonly #formBuckDepthInput: HTMLInputElement;
  readonly #formCornerRadiusLbl: HTMLSpanElement;
  readonly #formCornerRadiusInput: HTMLInputElement;
  readonly #formPipingLbl: HTMLSpanElement;
  readonly #formPipingInput: HTMLInputElement;
  readonly #formMetricsEl: HTMLDivElement;
  readonly #formSheetPre: HTMLPreElement;
  #formBuckDepthMm = 16;
  #formCornerRadiusMm = 25;
  #formPipingMm = 2.5;
  readonly #closureControlsBox: HTMLDivElement;
  readonly #closureCornerRadiusLbl: HTMLSpanElement;
  readonly #closureCornerRadiusInput: HTMLInputElement;
  readonly #closureWinClearLbl: HTMLSpanElement;
  readonly #closureWinClearInput: HTMLInputElement;
  readonly #closureHandleCoreLbl: HTMLSpanElement;
  readonly #closureHandleCoreInput: HTMLInputElement;
  readonly #closureHandleArchLbl: HTMLSpanElement;
  readonly #closureHandleArchInput: HTMLInputElement;
  readonly #closureChapeWidthLbl: HTMLSpanElement;
  readonly #closureChapeWidthInput: HTMLInputElement;
  readonly #closureMetricsEl: HTMLDivElement;
  readonly #closureSheetPre: HTMLPreElement;
  #closureCornerRadiusMm = 25;
  #closureWinClearMm = 2.5;
  #closureHandleCoreMm = 10;
  #closureHandleArchMm = 75;
  #closureChapeWidthMm = 25;
  readonly #leatherBuildBtn: HTMLButtonElement;
  readonly #leatherErrorEl: HTMLDivElement;
  readonly #leatherPatternSummary: HTMLDivElement;
  readonly #nestingRunBtn: HTMLButtonElement;
  readonly #nestingUtilVal: HTMLSpanElement;
  readonly #nestingGrainErrVal: HTMLSpanElement;
  readonly #nestingPlacedVal: HTMLSpanElement;
  readonly #nestingVerifyBadge: HTMLSpanElement;
  readonly #leatherSvgPreview: HTMLDivElement;

  // Tab 4: Tier-1 Production Export
  readonly #tier1SourceLabel: HTMLSpanElement;
  readonly #tier1ErrorEl: HTMLDivElement;
  readonly #tier1KerfSelect: HTMLSelectElement;
  readonly #tier1SvgStatus: HTMLDivElement;
  readonly #tier1DxfStatus: HTMLDivElement;
  readonly #tier1ClickerStatus: HTMLDivElement;
  readonly #tier1ClickerPresses: HTMLDivElement;
  readonly #tier1TiledStatus: HTMLDivElement;
  readonly #tier13dStatus: HTMLDivElement;
  readonly #compMaterialSel: HTMLSelectElement;
  readonly #compSuggestionBanner: HTMLDivElement;
  readonly #doubleCompBanner: HTMLDivElement;
  readonly #doubleCompOverrideChk: HTMLInputElement;
  readonly #doubleCompOverrideRow: HTMLLabelElement;
  readonly #shrinkSelect: HTMLSelectElement;
  #lastDisplayUnit: DisplayUnit = 'mm';
  // M4.4 Below-the-Fold HPGL/PLT & Multi-Die Batch
  readonly #tier1HpglStatus: HTMLDivElement;
  readonly #tier1BatchStatus: HTMLDivElement;
  readonly #tier1BatchPresses: HTMLDivElement;
  readonly #exportActionBtns: readonly HTMLButtonElement[];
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

    const metricVal = (testId: string) => createBadge('—', 'studio-metric-val', testId);
    const metricCell = (label: string, valEl: HTMLElement) =>
      createDivRow('studio-metric-cell', createBadge(label, 'studio-metric-k'), valEl);
    const tinyNum = (
      testId: string,
      opts: Omit<Parameters<typeof createTextField>[0], 'testId'>,
    ) => createTextField({ testId, ...opts });
    const makeActionBtn = (
      baseLabel: string,
      testId: string,
      title: string,
      panel: HTMLElement,
      scrollBlock: ScrollLogicalPosition,
    ): HTMLButtonElement => {
      const btn = createEl('button', {
        className: 'studio-inline-toggle',
        text: `${baseLabel} ▸`,
        title,
        testId,
        attrs: { type: 'button', 'aria-expanded': 'false' },
      });
      btn.addEventListener('click', () => {
        const nextOpen = panel.hidden;
        panel.hidden = !nextOpen;
        btn.setAttribute('aria-expanded', String(nextOpen));
        btn.textContent = `${baseLabel} ${nextOpen ? '▾' : '▸'}`;
        if (nextOpen) panel.scrollIntoView({ block: scrollBlock, behavior: 'instant' });
      });
      return btn;
    };

    // ==================== PANE 1: PARAMETERS & TIMELINE REORDER ====================
    this.#paramsAlertEl = createStatusBanner('studio-params-alert');

    const paramNameInput = tinyNum('param-name-input', {
      className: 'studio-input',
      placeholder: 'Name (e.g. W)',
      ariaLabel: 'Parameter name',
    });
    const paramExprInput = tinyNum('param-expr-input', {
      placeholder: 'Expr (e.g. 35 mm)',
      ariaLabel: 'Parameter expression',
    });
    const paramUnitSelect = createSelectField({
      className: 'studio-select',
      testId: 'param-unit-select',
      ariaLabel: 'Parameter unit',
      items: SUPPORTED_PARAMETER_UNITS.map((u) => ({ value: u, label: u })),
    });
    paramUnitSelect.value = 'mm';

    this.#paramSaveBtn = createActionButton(
      'Save',
      'param-save-btn',
      () => {
        const check = validateParameterDraftInput(paramNameInput.value, paramExprInput.value);
        if (!check.ok) {
          this.#showLocalParamError('INVALID_INPUT', check.error);
          return;
        }
        this.#callbacks.onSetParameter(
          check.name,
          check.expression,
          paramUnitSelect.value as ParameterUnit,
        );
      },
      'studio-btn studio-btn-accent',
    );

    this.#paramTableBody = createEl('tbody');
    const paramTable = createDataTable(['Name', 'Expression', 'Evaluated', ''], this.#paramTableBody, 'studio-table', 'param-table');

    this.#bindingFeatureSelect = sel('binding-feature-select', 'Target feature for parameter binding', null, 'studio-select', () => {
      this.#lastBindingFieldKey = '';
      if (this.#lastWorkbenchState !== null) this.#syncBindingFieldOptions(this.#lastWorkbenchState);
    });
    this.#bindingFieldSelect = sel('binding-field-select', 'Target field for parameter binding', null, 'studio-select');
    const bindingExprInput = tinyNum('binding-expr-input', {
      placeholder: 'Expression (e.g. W)',
      ariaLabel: 'Binding expression',
    });
    this.#bindingApplyBtn = createActionButton(
      'Bind',
      'binding-apply-btn',
      () => {
        const featureId = this.#bindingFeatureSelect.value;
        const targetPath = this.#bindingFieldSelect.value;
        const expression = bindingExprInput.value.trim();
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
    this.#bindingListEl = createFieldGroup('studio-binding-list', 'binding-list');

    this.#reorderFeatureSelect = sel('reorder-feature-select', 'Feature to reorder in timeline', null, undefined, () => {
      if (this.#lastWorkbenchState !== null) this.#renderReorderSection(this.#lastWorkbenchState);
    });
    this.#reorderRangeLabel = createBadge('Valid range: —', 'studio-hint-text', 'reorder-range-label');
    const stepReorder = (delta: -1 | 1): void => {
      const featureId = this.#reorderFeatureSelect.value;
      const evaluation = this.#lastWorkbenchState?.evaluation ?? null;
      const summary = computeReorderRangeSummary(evaluation, featureId, this.#lastStudioState?.reorderRangesByFeature);
      if (summary === null || evaluation === null) return;
      const nextIdx = summary.currentIndex + delta;
      if (nextIdx >= 0 && nextIdx < evaluation.state.features.length) {
        this.#callbacks.onReorderFeature(featureId, nextIdx);
      }
    };
    this.#reorderEarlierBtn = createActionButton('← Move Earlier', 'reorder-move-earlier-btn', () => stepReorder(-1));
    this.#reorderLaterBtn = createActionButton('Move Later →', 'reorder-move-later-btn', () => stepReorder(1));
    const reorderTargetInput = makeNumInput('reorder-target-index-input', 'Target timeline index', 0, '0', undefined, '1');
    this.#reorderMoveToBtn = createActionButton('Move To #', 'reorder-move-to-btn', () => {
      const featureId = this.#reorderFeatureSelect.value;
      const targetIndex = Number.parseInt(reorderTargetInput.value, 10);
      if (featureId.length > 0 && Number.isInteger(targetIndex)) {
        this.#callbacks.onReorderFeature(featureId, targetIndex);
      }
    });

    this.#configActiveSelect = createSelectField({
      testId: 'config-active-select',
      ariaLabel: 'Active configuration',
      items: [{ value: '', label: 'Base Document (No Overrides)' }],
      onChange: (val) => callbacks.onSetActiveConfiguration?.(val.length > 0 ? val : null),
    });
    const configIdInput = tinyNum('config-id-input', {
      className: 'studio-input studio-input-narrow',
      placeholder: 'ID (e.g. us-36)',
      ariaLabel: 'Configuration ID',
    });
    const configOverridesInput = tinyNum('config-overrides-input', {
      placeholder: 'Overrides (e.g. W=40 mm; H=50 mm)',
      ariaLabel: 'Configuration parameter overrides',
    });
    this.#configSaveBtn = createActionButton(
      'Save',
      'config-save-btn',
      () => {
        const id = configIdInput.value.trim();
        if (id.length === 0) {
          this.#showLocalParamError('INVALID_NAME', 'Enter a configuration ID (e.g. us-36).');
          return;
        }
        const parsed = parseConfigurationOverridesInput(configOverridesInput.value);
        if (!parsed.ok) {
          this.#showLocalParamError('INVALID_SYNTAX', parsed.error);
          return;
        }
        callbacks.onUpsertConfiguration?.({ id, name: id, parameterOverrides: parsed.overrides });
      },
      'studio-btn studio-btn-accent',
    );
    const configCsvFileInput = createEl('input', {
      testId: 'config-csv-file-input',
      attrs: { type: 'file', accept: '.csv,text/csv', hidden: 'true' },
    });
    configCsvFileInput.addEventListener('change', () => {
      const file = configCsvFileInput.files?.[0];
      configCsvFileInput.value = '';
      if (file !== undefined) void file.text().then((txt) => callbacks.onImportConfigurationCsv?.(txt));
    });
    this.#configImportCsvBtn = createActionButton('Import CSV', 'config-import-csv-btn', () => configCsvFileInput.click());
    this.#configExportCsvBtn = createActionButton('Export CSV', 'config-export-csv-btn', () => callbacks.onExportConfigurationCsv?.());
    this.#configBeltPresetBtn = createActionButton(
      'Belt Family (31)',
      'config-belt-preset-btn',
      () => callbacks.onLoadBeltFamilyPreset?.(),
      'studio-btn studio-btn-accent',
      'Load 31-size US (26–60 in) + EU (70–130 cm) belt design table',
    );
    this.#configTableBody = createEl('tbody');
    const configTable = createDivRow(
      'studio-config-table-wrap',
      createDataTable(['ID', 'Overrides', ''], this.#configTableBody, 'studio-table', 'config-table'),
    );

    const configSection = createDetailsSection(
      'CONFIGURATIONS & DESIGN TABLE',
      'studio-section',
      'studio-section-title',
      'config-section',
      true,
      createLabeledRow('Active', this.#configActiveSelect),
      createStudioRow(configIdInput, configOverridesInput, this.#configSaveBtn),
      createStudioRow(this.#configImportCsvBtn, this.#configExportCsvBtn, this.#configBeltPresetBtn, configCsvFileInput),
      configTable,
    );

    const paramsPane = createFieldGroup(
      'studio-pane',
      'studio-pane-params',
      this.#paramsAlertEl,
      createPanelSection(
        'USER PARAMETERS & EQUATIONS',
        createStudioRow(paramNameInput, paramExprInput, paramUnitSelect, this.#paramSaveBtn),
        paramTable,
      ),
      createPanelSection(
        'FEATURE PARAMETER BINDINGS',
        createStudioRow(this.#bindingFeatureSelect, this.#bindingFieldSelect),
        createStudioRow(bindingExprInput, this.#bindingApplyBtn),
        this.#bindingListEl,
      ),
      configSection,
      createPanelSection(
        'TIMELINE REORDER (DEPENDENCY-SAFE)',
        createStudioRow(this.#reorderFeatureSelect),
        this.#reorderRangeLabel,
        createStudioRow(this.#reorderEarlierBtn, this.#reorderLaterBtn),
        createLabeledRow('Target index:', reorderTargetInput, this.#reorderMoveToBtn),
      ),
    );

    // ==================== PANE 2: UNROLL / SQUISH ====================
    const unrollSurfaceSelect = sel('unroll-surface-select', '3D Surface Preset', 'dome');
    const unrollPresetSelect = sel('unroll-preset-select', 'Squish Elasticity Preset', 'leather-vegtan');
    this.#unrollHideSelect = sel('unroll-hide-select', 'Hide material profile for strain check', null);
    const unrollStretchOverrideInput = makeNumInput(
      'unroll-stretch-override-input',
      'Optional measured stretch limit percent',
      undefined,
      '0',
      '100',
      '0.5',
      undefined,
      'Auto (%)',
    );
    this.#unrollChannelSelect = sel<StrainHeatmapChannel>(
      'unroll-channel-select',
      'Heatmap strain channel',
      'areal',
      'studio-select',
      (ch) => callbacks.onChangeHeatmapChannel(ch),
    );

    this.#unrollRunBtn = createActionButton(
      'Run Unroll / Squish',
      'unroll-run-btn',
      () => {
        const rawOverride = unrollStretchOverrideInput.value.trim();
        const parsedOverride = rawOverride.length > 0 ? Number(rawOverride) : null;
        callbacks.onRunUnrollSquish({
          surfacePreset: unrollSurfaceSelect.value as UnrollSurfacePreset,
          elasticityPreset: unrollPresetSelect.value as SquishElasticityPreset,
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

    this.#unrollAlgoBadge = metricVal('unroll-algo-badge');
    this.#unrollEdgeErrVal = metricVal('unroll-edge-err-val');
    this.#unrollStrainVal = metricVal('unroll-strain-val');
    this.#unrollHideBadge = createBadge('Not run', 'studio-badge', 'unroll-hide-badge');
    this.#unrollSquishBackVal = metricVal('unroll-squishback-val');
    this.#unrollLegendMin = createEl('span', { text: '-0.0%' });
    this.#unrollLegendMax = createEl('span', { text: '+0.0%' });
    this.#unrollSvgPreview = createFieldGroup(
      'studio-svg-box',
      'unroll-svg-preview',
      createHintText('Run Unroll / Squish to preview 2D flat pattern', 'studio-preview-empty'),
    );

    const unrollPane = createFieldGroup(
      'studio-pane',
      'studio-pane-unroll',
      this.#unrollErrorEl,
      createPanelSection(
        '3D SURFACE FLATTENING & STRAIN',
        createLabeledRow('Surface', unrollSurfaceSelect),
        createLabeledRow('Preset', unrollPresetSelect),
        createLabeledRow('Hide', this.#unrollHideSelect),
        createLabeledRow('Limit %', unrollStretchOverrideInput, this.#unrollChannelSelect),
        createStudioRow(this.#unrollRunBtn, this.#unrollClearBtn),
      ),
      createEl(
        'section',
        { className: 'studio-section', testId: 'unroll-metrics' },
        createDivRow(
          'studio-metric-grid',
          metricCell('Algorithm', this.#unrollAlgoBadge),
          metricCell('Max Edge Err', this.#unrollEdgeErrVal),
          metricCell('Max Areal / Stretch', this.#unrollStrainVal),
          metricCell('Hide Preset (OR-13)', this.#unrollHideBadge),
        ),
        createDivRow('studio-metric-row', createBadge('SquishBack:', 'studio-metric-k'), this.#unrollSquishBackVal),
        createFieldGroup('studio-legend', 'unroll-legend', this.#unrollLegendMin, createDivRow('studio-legend-bar'), this.#unrollLegendMax),
      ),
      this.#unrollSvgPreview,
    );

    // ==================== PANE 3: LEATHERCRAFT & HIDE NESTING ====================
    this.#leatherTemplateSelect = sel('leather-template-select', 'Leathercraft Product Template', 'belt');
    this.#leatherHideSelect = sel('leather-hide-select', 'Owner Hide Library Profile', null, undefined, () => {
      this.#renderHideMeta(this.#lastStudioState?.metadata ?? null);
    });
    this.#leatherHideMeta = createHintText('Loading owner hide library…', 'studio-hint-text', 'leather-hide-meta');

    const beltSystemSelect = sel('leather-belt-system', 'Belt size system', 'US', 'studio-select');
    const beltSizeInput = makeNumInput('leather-belt-size', 'Belt waist size', 38, '26', '130');
    const beltWidthSelect = sel('leather-belt-width', 'Belt width mm', '38.1', 'studio-select');
    this.#beltStyleSelect = sel('leather-belt-style', 'Belt style preset', 'dress', 'studio-select');
    this.#beltOptionsRow = createStudioRow(beltSystemSelect, beltSizeInput, beltWidthSelect, this.#beltStyleSelect);
    this.#beltColorSelect = sel('leather-belt-color', 'Belt leather tannery color', 'horween-english-tan-dublin');
    this.#beltBuckleSelect = sel('leather-belt-buckle', 'Belt buckle style and finish', 'heel-bar:natural-brass', 'studio-select');
    this.#beltFinishRow = createStudioRow(this.#beltColorSelect, this.#beltBuckleSelect);

    const walletStyleSelect = sel('leather-wallet-style', 'Wallet style', 'bifold-turned');
    this.#walletOptionsRow = createLabeledRow('Style', walletStyleSelect);

    const strapStyleSelect = sel('leather-strap-style', 'Watch strap style', 'dress-standard');
    this.#strapOptionsRow = createLabeledRow('Style', strapStyleSelect);

    const gussetKindSelect = sel('leather-gusset-kind', 'Gusset construction kind', 'exterior-flush');
    const gussetDepthInput = makeNumInput('leather-gusset-depth', 'Gusset depth mm', 110, '25', '260');
    this.#gussetOptionsRow = createStudioRow(gussetKindSelect, inlineLbl('Depth'), gussetDepthInput);

    this.#specialtyModeSelect = sel('leather-specialty-mode', 'Specialty multi-ply construction mode', 'bombe-strap');
    const specialtyBombeProfileSelect = sel('leather-specialty-bombe-profile', 'Raised bombe crown profile', 'trapezoidal');
    this.#specialtyBombeProfileRow = createLabeledRow('Profile', specialtyBombeProfileSelect);
    this.#specialtyLenLbl = inlineLbl('Len (mm)');
    this.#specialtyWidthLbl = inlineLbl('W (mm)');
    this.#specialtyParamALbl = inlineLbl('Crown (mm)');
    this.#specialtyPitchLbl = inlineLbl('Pitch (mm)');
    this.#specialtyLengthInput = makeNumInput('leather-specialty-length', 'Specialty primary length', 120, '0.001', undefined, 'any');
    this.#specialtyWidthInput = makeNumInput('leather-specialty-width', 'Specialty finished width', 20, '0.001', undefined, 'any');
    this.#specialtyParamAInput = makeNumInput('leather-specialty-param-a', 'Specialty mode parameter', 2, '0.001', undefined, 'any');
    this.#specialtyPitchInput = makeNumInput('leather-specialty-pitch', 'Specialty stitch pitch', 3.85, '0.001', undefined, 'any');
    this.#specialtyMetricsEl = hiddenEl(createHintText('', 'studio-hint-text', 'leather-specialty-metrics'));
    this.#specialtyCutListPre = createPreBox('leather-specialty-cutlist-pre');
    this.#specialtyControlsBox = createFieldGroup(
      'studio-specialty-box',
      'leather-specialty-controls',
      createLabeledRow('Mode', this.#specialtyModeSelect),
      this.#specialtyBombeProfileRow,
      createStudioRow(this.#specialtyLenLbl, this.#specialtyLengthInput, this.#specialtyWidthLbl, this.#specialtyWidthInput),
      createStudioRow(this.#specialtyParamALbl, this.#specialtyParamAInput, this.#specialtyPitchLbl, this.#specialtyPitchInput),
      this.#specialtyMetricsEl,
      this.#specialtyCutListPre,
    );
    this.#specialtyControlsBox.hidden = true;

    const bindSpecialtyLen = (input: HTMLInputElement, setMm: (mm: number) => void, isRawCount?: () => boolean): void =>
      bindDisplayLengthInput(input, () => this.#lastDisplayUnit, setMm, { positiveOnly: true, isRawCount });
    bindSpecialtyLen(this.#specialtyLengthInput, (v) => { this.#specialtyLengthMm = v; });
    bindSpecialtyLen(this.#specialtyWidthInput, (v) => { this.#specialtyWidthMm = v; });
    bindSpecialtyLen(
      this.#specialtyParamAInput,
      (v) => { this.#specialtyParamAVal = v; },
      () => this.#specialtyModeSelect.value === 'mystery-braid-strap',
    );
    bindSpecialtyLen(this.#specialtyPitchInput, (v) => { this.#specialtyPitchMm = v; });

    this.#specialtyModeSelect.addEventListener('change', () => {
      const [lenMm, widthMm, paramA] =
        SPECIALTY_DEFAULTS[this.#specialtyModeSelect.value as SpecialtyLeatherConstructionMode] ??
        SPECIALTY_DEFAULTS['bombe-strap'];
      this.#specialtyLengthMm = lenMm;
      this.#specialtyWidthMm = widthMm;
      this.#specialtyParamAVal = paramA;
      this.#specialtyPitchMm = 3.85;
      this.#syncSpecialtyInputsForUnit(this.#lastDisplayUnit);
    });

    const prodModeSelect = sel('leather-prod-mode', 'Leather production mode', 'contoured-belt');
    const prodCutRegionSelect = sel('leather-prod-cut-region', 'Tannery hide cut region', 'double-bend');
    const prodFastenerSelect = sel('leather-prod-fastener', 'Hardware fastener kind', 'chicago-screw');
    const prodLacePatternSelect = sel('leather-prod-lace-pattern', 'Edge lacing pattern', 'lace-mexican-round-1color');
    const prodSizeMinInput = makeNumInput('leather-prod-size-min', 'Minimum graded belt size', 32, '26', '130', '1');
    const prodSizeMaxInput = makeNumInput('leather-prod-size-max', 'Maximum graded belt size', 40, '26', '130', '1');
    const prodTaperDegInput = makeNumInput('leather-prod-taper-deg', 'Torso taper angle degrees', 10, '2', '25', '0.5');
    this.#prodStackLbl = inlineLbl('Stack (mm)');
    this.#prodStackInput = makeNumInput('leather-prod-stack-mm', 'Fastener raw leather stack thickness', 6.4, '0.001', undefined, 'any');
    bindSpecialtyLen(this.#prodStackInput, (v) => { this.#prodRawStackMm = v; });
    this.#prodMetricsEl = hiddenEl(createHintText('', 'studio-hint-text', 'leather-production-metrics'));
    this.#prodSheetPre = createPreBox('leather-production-sheet-pre');
    this.#productionControlsBox = createFieldGroup(
      'studio-specialty-box',
      'leather-production-controls',
      createLabeledRow('Mode', prodModeSelect),
      createLabeledRow('Hide Cut', prodCutRegionSelect),
      createLabeledRow('Fastener', prodFastenerSelect),
      createLabeledRow('Lacing', prodLacePatternSelect),
      createStudioRow(inlineLbl('Min'), prodSizeMinInput, inlineLbl('Max'), prodSizeMaxInput),
      createStudioRow(inlineLbl('Taper°'), prodTaperDegInput, this.#prodStackLbl, this.#prodStackInput),
      this.#prodMetricsEl,
      this.#prodSheetPre,
    );
    this.#productionControlsBox.hidden = true;

    const formModeSelect = sel('leather-form-mode', 'Leather forming and seam mode', 'wet-mold-tooling');
    const formNeedleSelect = sel('leather-form-needle-nm', 'Cobra Class 4 needle metric size Nm', '200');
    formNeedleSelect.value = '200';
    this.#formBuckDepthLbl = inlineLbl('Depth (mm)');
    this.#formBuckDepthInput = makeNumInput('leather-form-buck-depth-mm', 'Wet-mold buck draw depth', 16, '0.001', undefined, 'any');
    const formDraftInput = makeNumInput('leather-form-draft-deg', 'Buck sidewall draft angle degrees', 8, '0', '25', '0.5');
    this.#formCornerRadiusLbl = inlineLbl('Corner R (mm)');
    this.#formCornerRadiusInput = makeNumInput('leather-form-corner-radius-mm', 'Turned gusset corner stitch radius', 25, '0.001', undefined, 'any');
    this.#formPipingLbl = inlineLbl('Piping (mm)');
    this.#formPipingInput = makeNumInput('leather-form-piping-mm', 'Piping cord diameter', 2.5, '0', undefined, 'any');
    const formSkivePctInput = makeNumInput('leather-form-skive-pct', 'Turned seam skive reduction percent', 45, '0', '80', '1');
    const formTopTensionInput = makeNumInput('leather-form-top-tension-n', 'Upper thread tension in Newtons', 10.14, '0.5', '50', '0.01');
    bindSpecialtyLen(this.#formBuckDepthInput, (v) => { this.#formBuckDepthMm = v; });
    bindSpecialtyLen(this.#formCornerRadiusInput, (v) => { this.#formCornerRadiusMm = v; });
    bindDisplayLengthInput(this.#formPipingInput, () => this.#lastDisplayUnit, (v) => {
      if (Number.isFinite(v) && v >= 0) this.#formPipingMm = v;
    });
    this.#formMetricsEl = hiddenEl(createHintText('', 'studio-hint-text', 'leather-forming-metrics'));
    this.#formSheetPre = createPreBox('leather-forming-sheet-pre');
    this.#formingControlsBox = createFieldGroup(
      'studio-specialty-box',
      'leather-forming-controls',
      createLabeledRow('Mode', formModeSelect),
      createLabeledRow('Needle', formNeedleSelect),
      createStudioRow(this.#formBuckDepthLbl, this.#formBuckDepthInput, inlineLbl('Draft°'), formDraftInput),
      createStudioRow(this.#formCornerRadiusLbl, this.#formCornerRadiusInput, this.#formPipingLbl, this.#formPipingInput),
      createStudioRow(inlineLbl('Skive%'), formSkivePctInput, inlineLbl('Top N'), formTopTensionInput),
      this.#formMetricsEl,
      this.#formSheetPre,
    );
    this.#formingControlsBox.hidden = true;

    const closureModeSelect = sel('leather-closure-mode', 'Leather closure workbench mode', 'full-closure-workbench');
    const closureGaugeSelect = sel('leather-closure-zipper-gauge', 'Zipper gauge class', 'size-5');
    closureGaugeSelect.value = 'size-5';
    const closureFootSelect = sel('leather-closure-presser-foot', 'Cobra Class 4 presser foot preset', 'narrow-zipper-3.2');
    const closureAnchorPatternSelect = sel('leather-closure-anchor-pattern', 'D-ring anchor stitch pattern', 'box-x');
    this.#closureCornerRadiusLbl = inlineLbl('Corner R (mm)');
    this.#closureCornerRadiusInput = makeNumInput('leather-closure-corner-radius-mm', 'Zip-around corner centerline radius', 25, '0', undefined, 'any');
    this.#closureWinClearLbl = inlineLbl('Win Clr (mm)');
    this.#closureWinClearInput = makeNumInput('leather-closure-window-clear-mm', 'Recessed zipper window clearance per side', 2.5, '0', undefined, 'any');
    this.#closureHandleCoreLbl = inlineLbl('Core Ø (mm)');
    this.#closureHandleCoreInput = makeNumInput('leather-closure-handle-core-mm', 'Rolled handle cord core diameter', 10, '0.001', undefined, 'any');
    this.#closureHandleArchLbl = inlineLbl('Arch R (mm)');
    this.#closureHandleArchInput = makeNumInput('leather-closure-handle-arch-mm', 'Rolled handle arch bend centerline radius', 75, '0', undefined, 'any');
    this.#closureChapeWidthLbl = inlineLbl('Chape W (mm)');
    this.#closureChapeWidthInput = makeNumInput('leather-closure-chape-width-mm', 'D-ring folded chape strap width', 25, '0.001', undefined, 'any');
    const closureLoadInput = makeNumInput('leather-closure-load-n', 'D-ring anchor design load Newtons', 400, '1', '5000', '10');
    const bindNonNegLen = (input: HTMLInputElement, setMm: (mm: number) => void): void =>
      bindDisplayLengthInput(input, () => this.#lastDisplayUnit, (v) => {
        if (Number.isFinite(v) && v >= 0) setMm(v);
      });
    bindNonNegLen(this.#closureCornerRadiusInput, (v) => { this.#closureCornerRadiusMm = v; });
    bindNonNegLen(this.#closureWinClearInput, (v) => { this.#closureWinClearMm = v; });
    bindSpecialtyLen(this.#closureHandleCoreInput, (v) => { this.#closureHandleCoreMm = v; });
    bindNonNegLen(this.#closureHandleArchInput, (v) => { this.#closureHandleArchMm = v; });
    bindSpecialtyLen(this.#closureChapeWidthInput, (v) => { this.#closureChapeWidthMm = v; });
    this.#closureMetricsEl = hiddenEl(createHintText('', 'studio-hint-text', 'leather-closure-metrics'));
    this.#closureSheetPre = createPreBox('leather-closure-sheet-pre');
    this.#closureControlsBox = createFieldGroup(
      'studio-specialty-box',
      'leather-closure-controls',
      createLabeledRow('Mode', closureModeSelect),
      createLabeledRow('Zipper', closureGaugeSelect),
      createLabeledRow('Foot', closureFootSelect),
      createLabeledRow('Anchor', closureAnchorPatternSelect),
      createStudioRow(this.#closureCornerRadiusLbl, this.#closureCornerRadiusInput, this.#closureWinClearLbl, this.#closureWinClearInput),
      createStudioRow(this.#closureHandleCoreLbl, this.#closureHandleCoreInput, this.#closureHandleArchLbl, this.#closureHandleArchInput),
      createStudioRow(this.#closureChapeWidthLbl, this.#closureChapeWidthInput, inlineLbl('Load (N)'), closureLoadInput),
      this.#closureMetricsEl,
      this.#closureSheetPre,
    );
    this.#closureControlsBox.hidden = true;

    this.#leatherTemplateSelect.value = 'wallet';
    this.#syncTemplateVisibility('wallet');
    this.#leatherTemplateSelect.addEventListener('change', () =>
      this.#syncTemplateVisibility(this.#leatherTemplateSelect.value as LeatherStudioTemplateKind),
    );

    this.#leatherBuildBtn = createActionButton(
      'Build Pattern',
      'leather-build-btn',
      () => {
        const [bStyle, bFinish] = this.#beltBuckleSelect.value.split(':') as [
          'heel-bar' | 'center-bar' | 'roller',
          string,
        ];
        const kind = this.#leatherTemplateSelect.value as LeatherStudioTemplateKind;
        callbacks.onBuildLeatherPattern({
          kind,
          hideId: this.#leatherHideSelect.value,
          beltSizeSystem: beltSystemSelect.value as BeltSizeSystem,
          beltSizeValue: Number(beltSizeInput.value) || 38,
          beltWidthMm: Number(beltWidthSelect.value) || 38.1,
          beltStyle: this.#beltStyleSelect.value as BeltStylePreset,
          leatherColorId: this.#beltColorSelect.value,
          buckleStyle: bStyle,
          hardwareFinishId: bFinish,
          walletStyle: walletStyleSelect.value as WalletStyleKind,
          watchStrapStyle: strapStyleSelect.value as WatchStrapStyleKind,
          gussetKind: gussetKindSelect.value as GussetConstructionKind,
          gussetDepthMm: Number(gussetDepthInput.value) || 110,
          ...(kind === 'specialty-multi-ply'
            ? {
                specialty: {
                  mode: this.#specialtyModeSelect.value as SpecialtyLeatherConstructionMode,
                  bombeProfile: specialtyBombeProfileSelect.value as BombeProfileKind,
                  primaryLengthMm: this.#specialtyLengthMm,
                  finishedWidthMm: this.#specialtyWidthMm,
                  primaryParamMm: this.#specialtyParamAVal,
                  stitchPitchMm: this.#specialtyPitchMm,
                },
              }
            : {}),
          ...(kind === 'production-grading-lacing'
            ? {
                production: {
                  mode: prodModeSelect.value as LeatherProductionMode,
                  hideCutRegionId: prodCutRegionSelect.value as HideCutRegionId,
                  fastenerKind: prodFastenerSelect.value as LeatherFastenerKind,
                  lacingPatternKind: prodLacePatternSelect.value as LacingPatternKind,
                  minSize: Number(prodSizeMinInput.value) || 32,
                  maxSize: Number(prodSizeMaxInput.value) || 40,
                  torsoTaperAngleDeg: Number(prodTaperDegInput.value) || 10,
                  rawStackMm: this.#prodRawStackMm,
                },
              }
            : {}),
          ...(kind === 'forming-mold-seam'
            ? {
                forming: {
                  mode: formModeSelect.value as LeatherFormingWorkbenchMode,
                  buckDepthMm: this.#formBuckDepthMm,
                  draftAngleDeg: Number.isFinite(Number(formDraftInput.value)) ? Number(formDraftInput.value) : 8,
                  cornerStitchRadiusMm: this.#formCornerRadiusMm,
                  pipingCordDiameterMm: this.#formPipingMm,
                  seamSkivePct: Number.isFinite(Number(formSkivePctInput.value)) ? Number(formSkivePctInput.value) : 45,
                  needleNm: Number(formNeedleSelect.value) || 200,
                  topTensionN: Number(formTopTensionInput.value) || 10.14,
                },
              }
            : {}),
          ...(kind === 'closure-handle-anchor'
            ? {
                closure: {
                  mode: closureModeSelect.value as LeatherClosureWorkbenchMode,
                  zipperGauge: closureGaugeSelect.value as ZipperGaugeClass,
                  presserFoot: closureFootSelect.value as LeatherClosurePresserFootPreset,
                  anchorStitchPattern: closureAnchorPatternSelect.value as AnchorStitchPatternKind,
                  cornerCenterlineRadiusMm: this.#closureCornerRadiusMm > 0 ? this.#closureCornerRadiusMm : null,
                  windowClearancePerSideMm: this.#closureWinClearMm,
                  handleCoreDiameterMm: this.#closureHandleCoreMm,
                  handleArchRadiusMm: this.#closureHandleArchMm > 0 ? this.#closureHandleArchMm : null,
                  chapeWidthMm: this.#closureChapeWidthMm,
                  designLoadN: Number(closureLoadInput.value) || 400,
                },
              }
            : {}),
        });
      },
      'studio-btn studio-btn-accent',
    );

    this.#leatherErrorEl = createStatusBanner('leather-error', { role: undefined });
    this.#leatherPatternSummary = createStatusLine('leather-pattern-summary', 'Select a template and click Build Pattern.');

    const nestingSheetWInput = makeNumInput('nesting-sheet-width', 'Hide sheet width mm', 560, '250', '2400');
    const nestingSheetHInput = makeNumInput('nesting-sheet-height', 'Hide sheet height mm', 360, '200', '1500');
    const nestingGrainLockSelect = sel('nesting-grain-lock', 'Grain lock mode', 'locked-0');
    const scarsBox = createLabeledCheckbox('Scars', 'nesting-include-scars', true, undefined, 'studio-check-label');
    scarsBox.checkbox.setAttribute('aria-label', 'Include scar exclusion zones');
    const nestingQtyInput = makeNumInput('nesting-qty-input', 'Nesting quantity multiplier', 1, '1', '4', undefined, 'studio-input studio-input-tiny');
    this.#nestingRunBtn = createActionButton(
      'Run Hide Nesting (L-04)',
      'nesting-run-btn',
      () =>
        callbacks.onRunLeatherNesting({
          hideId: this.#leatherHideSelect.value,
          sheetWidthMm: Number(nestingSheetWInput.value) || 560,
          sheetHeightMm: Number(nestingSheetHInput.value) || 360,
          includeScars: scarsBox.checkbox.checked,
          grainLock: nestingGrainLockSelect.value as GrainLockMode,
          quantityMultiplier: Number(nestingQtyInput.value) || 1,
          partSpacingMm: 4,
          randomSeed: 42,
        }),
      'studio-btn studio-btn-accent',
    );

    this.#nestingUtilVal = metricVal('nesting-utilization-val');
    this.#nestingGrainErrVal = metricVal('nesting-grain-err-val');
    this.#nestingPlacedVal = metricVal('nesting-placed-val');
    this.#nestingVerifyBadge = createBadge('Idle', 'studio-badge', 'nesting-verify-badge');
    this.#leatherSvgPreview = createFieldGroup(
      'studio-svg-box',
      'leather-svg-preview',
      createHintText('Build a pattern or run L-04 Hide Nesting to preview', 'studio-preview-empty'),
    );

    const openDfmBtn = createActionButton(
      'Leather Stack, DFM & Stitch Studio',
      'open-leather-dfm-btn',
      () => callbacks.onOpenLeatherDfm?.(),
      'studio-btn studio-btn-accent',
    );

    const leatherPane = createFieldGroup(
      'studio-pane',
      'studio-pane-leather',
      this.#leatherErrorEl,
      createPanelSection(
        'LEATHERCRAFT TEMPLATES & HIDE LIBRARY',
        createStudioRow(this.#leatherTemplateSelect, this.#leatherBuildBtn),
        this.#beltOptionsRow,
        this.#beltFinishRow,
        this.#walletOptionsRow,
        this.#strapOptionsRow,
        this.#gussetOptionsRow,
        this.#specialtyControlsBox,
        this.#productionControlsBox,
        this.#formingControlsBox,
        this.#closureControlsBox,
        createLabeledRow('Hide', this.#leatherHideSelect),
        this.#leatherHideMeta,
        this.#leatherPatternSummary,
      ),
      createPanelSection(
        'DETERMINISTIC HIDE NESTING (L-04, SCARS & GRAIN LOCK)',
        createLabeledRow('Hide mm', nestingSheetWInput, inlineLbl('×'), nestingSheetHInput, inlineLbl('Qty'), nestingQtyInput),
        createStudioRow(nestingGrainLockSelect, scarsBox.row),
        createStudioRow(this.#nestingRunBtn),
        createFieldGroup(
          'studio-metric-grid',
          'nesting-metrics',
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
    this.#tier1SourceLabel = createBadge(
      'Active 2D Source: Default Bifold Wallet (or latest Studio pattern)',
      'studio-hint-text',
      'tier1-source-label',
    );
    this.#tier1ErrorEl = createStatusBanner('tier1-error', { role: undefined });

    const tier1SvgPaletteSelect = sel('tier1-svg-palette', 'Laser SVG Palette', 'lightburn-default');
    this.#tier1KerfSelect = sel('tier1-kerf-preset', 'Laser Kerf Preset', null);
    const tier1ExportSvgBtn = createActionButton(
      'Export Laser SVG',
      'tier1-export-svg-btn',
      () =>
        callbacks.onExportTier12D({
          format: 'svg',
          svgPalette: tier1SvgPaletteSelect.value as LaserPalettePreset,
          kerfPresetId: this.#tier1KerfSelect.value,
        }),
      'studio-btn studio-btn-accent',
    );
    this.#tier1SvgStatus = createStatusLine('tier1-svg-status', 'Ready for 1:1 true-scale SVG export.');

    const tier1DxfVersionSelect = sel('tier1-dxf-version', 'DXF Version', 'AC1015');
    const tier1ExportDxfBtn = createActionButton(
      'Export & Audit DXF',
      'tier1-export-dxf-btn',
      () =>
        callbacks.onExportTier12D({
          format: 'dxf',
          dxfVersion: tier1DxfVersionSelect.value as DxfVersion,
          kerfPresetId: this.#tier1KerfSelect.value,
        }),
      'studio-btn studio-btn-accent',
    );
    this.#tier1DxfStatus = createStatusLine('tier1-dxf-status', 'Ready for DXF export + auditDxf check.');

    const tier1ClickerTonnageInput = tinyNum('tier1-clicker-tonnage-input', {
      value: '',
      placeholder: 'tons/in (blank = unknown_factor)',
      ariaLabel: 'Optional die-maker tonnage factor in tons per inch',
    });
    const tier1ExportClickerBtn = createActionButton(
      'Export Clicker-Die',
      'tier1-export-clicker-btn',
      () => {
        const parsed = parseOptionalTonnageFactorInput(tier1ClickerTonnageInput.value);
        if (!parsed.ok) {
          syncBannerText(this.#tier1ErrorEl, parsed.error);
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
    this.#tier1ClickerStatus = createStatusLine(
      'tier1-clicker-status',
      'Zero-kerf (0.00 mm) steel-rule die DXF. Blank factor emits honest unknown_factor.',
    );
    this.#tier1ClickerPresses = createFieldGroup('studio-press-list', 'tier1-clicker-presses');

    const tier1ExportTiledBtn = createActionButton('Export Tiled Belt (1016×610)', 'tier1-export-tiled-btn', () =>
      callbacks.onExportTier12D({
        format: 'tiled-belt',
        svgPalette: tier1SvgPaletteSelect.value as LaserPalettePreset,
      }),
    );
    this.#tier1TiledStatus = createStatusLine('tier1-tiled-status', 'Trotec Speedy 400 class bed (1016 × 610 mm).');

    const tier1ExportStlBtn = createActionButton('STL', 'tier1-export-stl-btn', () => dispatch3D('stl'));
    const tier1Export3mfBtn = createActionButton('3MF', 'tier1-export-3mf-btn', () => dispatch3D('3mf'));
    const tier1ExportSetupMdBtn = createActionButton('Setup MD', 'tier1-export-setup-md-btn', () => dispatch3D('setup-sheet-md'));
    const tier1ExportSetupJsonBtn = createActionButton('Setup JSON', 'tier1-export-setup-json-btn', () => dispatch3D('setup-sheet-json'));

    this.#tier13dStatus = createStatusLine(
      'tier1-3d-status',
      'Export watertight STL / 3MF or Companion Setup Sheet for active 3D solid.',
    );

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
    this.#compSuggestionBanner = hiddenEl(createFieldGroup('studio-badge-warn', 'tier1-comp-suggestion-banner'));
    this.#doubleCompBanner = hiddenEl(createFieldGroup('studio-badge-warn', 'tier1-double-comp-banner'));
    const dblOverride = createLabeledCheckbox(
      'Override 1:1 Lock (allow stacked S² export)',
      'tier1-double-comp-override',
      false,
      (checked) => setDisabled(!checked, this.#compMaterialSel, this.#shrinkSelect),
      'mach-check-label',
    );
    this.#doubleCompOverrideChk = dblOverride.checkbox;
    this.#doubleCompOverrideRow = hiddenEl(dblOverride.row);
    const shrinkWarningBadge = hiddenEl(createHintText(REFERENCE_DEFAULT_SHRINK_WARNING, 'studio-badge studio-badge-warn', 'tier1-shrink-warning'));

    const shrinkLCadInput = makeNumInput('tier1-shrink-lcad', 'CAD test bar length mm', 50, undefined, undefined, 'any', undefined, 'L_cad mm');
    const shrinkLMetalInput = makeNumInput('tier1-shrink-lmetal', 'Cast metal bar length mm', 49.23, undefined, undefined, 'any', undefined, 'L_metal mm');
    const shrinkCustomReadout = hiddenEl(createBadge('S_total = 1.01564×', 'studio-hint-text', 'tier1-shrink-custom-readout'));
    const shrinkCustomRow = hiddenEl(
      createFieldGroup(
        'studio-row',
        'tier1-shrink-custom-row',
        inlineLbl('L_cad'),
        shrinkLCadInput,
        inlineLbl('L_met'),
        shrinkLMetalInput,
      ),
    );

    const resinChordSelect = createSelectField({
      testId: 'tier1-resin-chord',
      ariaLabel: 'Resin DLP Chord Tolerance',
      items: UI_RESIN_CHORD_PRESETS.map((p) => ({ value: p.id, label: p.label })),
    });
    const machineModeSelect = sel('tier1-machine-mode', 'Setup Sheet Machine Mode', 'cnc-mill');

    const syncShopReadinessUi = (): void => {
      const choice = shrinkSelect.value as ShrinkPresetChoice;
      shrinkWarningBadge.hidden = !isReferenceDefaultShrinkPreset(choice);
      const isCustom = choice === 'custom';
      setHidden(!isCustom, shrinkCustomRow, shrinkCustomReadout);
      if (isCustom) {
        const res = computeReciprocalShrinkFactor(shrinkLCadInput.value, shrinkLMetalInput.value);
        shrinkCustomReadout.textContent = res.ok
          ? `Shop-Measured S_total = ${res.sTotal.toFixed(5)}× (${res.lCadMm} / ${res.lMetalMm} mm)`
          : res.error;
      }
      this.#syncCompSuggestionBanner();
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
          syncBannerText(this.#tier1ErrorEl, res.error);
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

    const shopReadinessPanel = hiddenEl(
      createFieldGroup(
        'studio-shop-panel',
        'tier1-shop-panel',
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
      ),
    );

    const shopToggleBtn = makeActionBtn(
      'Shrink / DRO',
      'tier1-shop-toggle-btn',
      'Reveal OR-03 Casting Shrink / Resin Chord & OR-04 Bridgeport DRO options',
      shopReadinessPanel,
      'nearest',
    );

    // M4.4 Below-the-Fold: HPGL/PLT Plotter Export + Multi-Die Batch Validation
    const tier1HpglKnifeModeSelect = sel('tier1-hpgl-knife-mode', 'HPGL knife compensation mode', 'drag');
    const tier1HpglBladeOffsetInput = makeNumInput('tier1-hpgl-blade-offset', 'Drag-knife blade offset in mm', 0.5, '0.05', '10', '0.1');
    const tier1ExportHpglBtn = createActionButton(
      'Export HPGL / PLT',
      'tier1-export-hpgl-btn',
      () => {
        const bladeOffset = Number(tier1HpglBladeOffsetInput.value);
        callbacks.onExportTier12D({
          format: 'hpgl',
          hpglKnifeMode: tier1HpglKnifeModeSelect.value as HpglKnifeMode,
          ...(Number.isFinite(bladeOffset) && bladeOffset > 0 ? { hpglBladeOffsetMm: bladeOffset } : {}),
        });
      },
      'studio-btn studio-btn-accent',
    );
    this.#tier1HpglStatus = createStatusLine(
      'tier1-hpgl-status',
      '40 plu/mm (1016 plu/in) HPGL/PLT with drag-knife / tangential kinematics.',
    );

    const tier1BatchBedWInput = makeNumInput('tier1-batch-bed-w', 'Optional press bed width mm', undefined, '1', undefined, undefined, undefined, 'W (mm)');
    const tier1BatchBedHInput = makeNumInput('tier1-batch-bed-h', 'Optional press bed height mm', undefined, '1', undefined, undefined, undefined, 'H (mm)');
    const tier1BatchTonnageInput = tinyNum('tier1-batch-tonnage-input', {
      value: '',
      placeholder: 'tons/in (blank = unknown_factor)',
      ariaLabel: 'Optional multi-die tonnage factor tons per inch',
    });
    const tier1BatchValidateBtn = createActionButton(
      'Validate Die Batch',
      'tier1-batch-validate-btn',
      () => {
        const parsed = parseOptionalTonnageFactorInput(tier1BatchTonnageInput.value);
        if (!parsed.ok) {
          syncBannerText(this.#tier1ErrorEl, parsed.error);
          return;
        }
        this.#tier1ErrorEl.hidden = true;
        const bw = Number(tier1BatchBedWInput.value);
        const bh = Number(tier1BatchBedHInput.value);
        callbacks.onValidateClickerDieBatch?.({
          tonnageFactorTonsPerInch: parsed.value,
          ...(Number.isFinite(bw) && bw > 0 && Number.isFinite(bh) && bh > 0
            ? { pressBedWidthMm: bw, pressBedHeightMm: bh }
            : {}),
        });
      },
    );
    this.#tier1BatchStatus = createStatusLine(
      'tier1-batch-status',
      'Multi-die press envelope (0°/90°) & 20T / Herman Schwabe 40T check (Zero-Fabrication).',
    );
    this.#tier1BatchPresses = createFieldGroup('studio-press-list', 'tier1-batch-presses');
    this.#exportActionBtns = [
      tier1ExportSvgBtn,
      tier1ExportDxfBtn,
      tier1ExportClickerBtn,
      tier1ExportTiledBtn,
      tier1ExportStlBtn,
      tier1Export3mfBtn,
      tier1ExportSetupMdBtn,
      tier1ExportSetupJsonBtn,
      tier1ExportHpglBtn,
      tier1BatchValidateBtn,
    ];

    const m44Panel = hiddenEl(
      createFieldGroup(
        'studio-m44-panel',
        'tier1-m44-panel',
        createEl(
          'section',
          { className: 'studio-section', testId: 'tier1-hpgl-section' },
          createHintText('HPGL / PLT PLOTTER & KNIFE KINEMATICS', 'studio-section-title'),
          createStudioRow(tier1HpglKnifeModeSelect),
          createLabeledRow('Offset mm', tier1HpglBladeOffsetInput, tier1ExportHpglBtn),
          this.#tier1HpglStatus,
        ),
        createEl(
          'section',
          { className: 'studio-section', testId: 'tier1-batch-section' },
          createHintText('MULTI-DIE BATCH PRESS VALIDATION (OR-02 / OR-11)', 'studio-section-title'),
          createLabeledRow('Bed mm', tier1BatchBedWInput, inlineLbl('×'), tier1BatchBedHInput),
          createStudioRow(tier1BatchTonnageInput, tier1BatchValidateBtn),
          this.#tier1BatchStatus,
          this.#tier1BatchPresses,
        ),
      ),
    );

    const m44ToggleBtn = makeActionBtn(
      'HPGL / Batch',
      'tier1-m44-toggle-btn',
      'Reveal HPGL/PLT Plotter & Multi-Die Batch Validation',
      m44Panel,
      'start',
    );

    const batchExportFormatSelect = sel<BatchExportFormat>('batch-export-format-select', 'Batch export format', 'svg-tiled-belt');
    this.#batchExportRunBtn = createActionButton(
      'Batch Export',
      'batch-export-run-btn',
      () => callbacks.onBatchExportConfigurations?.(batchExportFormatSelect.value as BatchExportFormat),
      'studio-btn studio-btn-accent',
    );
    this.#batchExportStatus = createStatusBanner('batch-export-status', {
      className: 'studio-status-line',
      text: 'Export all configurations to Shop Folder or deterministic .zip.',
      hidden: false,
    });

    const exportPane = createFieldGroup(
      'studio-pane',
      'studio-pane-export2d',
      this.#tier1SourceLabel,
      this.#tier1ErrorEl,
      createPanelSection(
        'BATCH EXPORT CONFIGURATIONS',
        createButtonRow('studio-row', batchExportFormatSelect, this.#batchExportRunBtn),
        this.#batchExportStatus,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createDivRow(
          'studio-section-title studio-section-title-row',
          createEl('span', { text: '1:1 LASER SVG & KERF PRESET' }),
          createEl('span', { className: 'studio-inline-toggle-group' }, shopToggleBtn, m44ToggleBtn),
        ),
        createStudioRow(tier1SvgPaletteSelect),
        createStudioRow(this.#tier1KerfSelect, tier1ExportSvgBtn),
        this.#tier1SvgStatus,
      ),
      createPanelSection(
        'PRODUCTION DXF (AC1015 / AC1009)',
        createStudioRow(tier1DxfVersionSelect, tier1ExportDxfBtn),
        this.#tier1DxfStatus,
      ),
      createPanelSection(
        'CLICKER-DIE ZERO-KERF DXF (OR-02 / OR-11)',
        createStudioRow(tier1ClickerTonnageInput, tier1ExportClickerBtn),
        this.#tier1ClickerStatus,
        this.#tier1ClickerPresses,
      ),
      createPanelSection(
        'TILED BELT & 3D INTERCHANGE (STL / 3MF / SETUP)',
        createStudioRow(tier1ExportTiledBtn),
        this.#tier1TiledStatus,
        createStudioRow(tier1ExportStlBtn, tier1Export3mfBtn, tier1ExportSetupMdBtn, tier1ExportSetupJsonBtn),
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

    const body = createDivRow('studio-drawer-body', paramsPane, unrollPane, leatherPane, exportPane);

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
  }

  #lastWorkbenchState: WorkbenchState | null = null;
  #lastStudioState: StudioDrawerRuntimeState | null = null;

  #syncCompSuggestionBanner(): void {
    const matPreset = UI_MOLD_COMP_QUICK_PRESETS.find((p) => p.id === this.#compMaterialSel.value);
    syncBannerText(
      this.#compSuggestionBanner,
      matPreset === undefined || matPreset.behavior === 'stable'
        ? null
        : `${matPreset.behavior === 'shrinkage' ? 'Scale UP (Shrinkage)' : 'Scale DOWN (Expansion)'}: ${matPreset.deltaPct} → ${matPreset.scale[0].toFixed(4)}× (50 mm → ${formatCompensatedDimensionParity(50, matPreset.scale[0], this.#lastDisplayUnit)})`,
    );
  }

  #renderPressChecks(
    container: HTMLElement,
    pressChecks: readonly {
      readonly pressName: string;
      readonly capacityTons: number;
      readonly fits: boolean;
      readonly marginTons: number;
      readonly bedStatus?: string | undefined;
      readonly requires90DegRotation?: boolean | null | undefined;
    }[],
    metadata: StudioMetadataPayload | null,
    includeBed: boolean,
  ): void {
    container.replaceChildren();
    if (pressChecks.length > 0) {
      for (const pc of pressChecks) {
        const text = includeBed
          ? `${pc.pressName} (${String(pc.capacityTons)}T): ${pc.fits ? 'FITS' : 'EXCEEDS'} (${pc.marginTons.toFixed(2)}T) · Bed: ${pc.bedStatus ?? ''}${pc.requires90DegRotation === true ? ' [90° rot]' : ''}`
          : `${pc.pressName} (${String(pc.capacityTons)}T): ${pc.fits ? 'FITS' : 'EXCEEDS'} (margin ${pc.marginTons.toFixed(2)}T)`;
        container.append(createHintText(text, pc.fits ? 'studio-press-row studio-press-ok' : 'studio-press-row studio-press-over'));
      }
    } else {
      for (const press of metadata?.clickerPresses ?? []) {
        container.append(createHintText(`${press.name} (${String(press.capacityTons)}T): awaiting measured tons/in factor`, 'studio-press-row'));
      }
    }
  }

  #showLocalParamError(code: string, message: string): void {
    this.#paramsAlertEl.hidden = false;
    setStatusBox(this.#paramsAlertEl, `${code}: ${message}`, { errorCode: code });
  }

  #syncMetadataOptions(metadata: StudioMetadataPayload | null): void {
    if (metadata === null) return;
    const key = `${metadata.hides.map((h) => h.id).join(',')}|${metadata.kerfPresets.map((k) => k.id).join(',')}`;
    if (key === this.#lastMetadataKey) return;
    this.#lastMetadataKey = key;

    const hideOpts = metadata.hides.map((h) => ({ value: h.id, label: `${h.tanneryDisplayName} — ${h.name}` }));
    populateSelectOptions(this.#unrollHideSelect, hideOpts, this.#unrollHideSelect.value, true);
    populateSelectOptions(this.#leatherHideSelect, hideOpts, this.#leatherHideSelect.value, true);
    populateSelectOptions(
      this.#tier1KerfSelect,
      metadata.kerfPresets.map((p) => ({ value: p.id, label: `${p.material} (${p.kerfWidthMm.toFixed(2)} mm)` })),
      this.#tier1KerfSelect.value,
      true,
    );
    this.#renderHideMeta(metadata);
  }

  #renderHideMeta(metadata: StudioMetadataPayload | null): void {
    const hide = metadata?.hides.find((h) => h.id === this.#leatherHideSelect.value);
    this.#leatherHideMeta.textContent =
      hide === undefined
        ? 'Select a stocked owner hide profile.'
        : `${hide.tanneryDisplayName} · ${hide.tannage} · ${hide.grain} · ${String(hide.typicalWeightRangeOz[0])}–${String(hide.typicalWeightRangeOz[1])} oz · Stretch: ${hide.measurementStatus}`;
  }

  #syncFeatureSelectors(wb: WorkbenchState): void {
    const features = wb.evaluation?.features ?? [];
    const key = features.map((f) => `${f.id}:${f.name}:${f.kind}`).join('|');
    if (key !== this.#lastFeatureOptionKey) {
      this.#lastFeatureOptionKey = key;
      const opts = features.map((f) => ({ value: f.id, label: `${f.name} (${f.kind})` }));
      populateSelectOptions(this.#bindingFeatureSelect, opts, this.#bindingFeatureSelect.value, true);
      populateSelectOptions(
        this.#reorderFeatureSelect,
        opts,
        wb.selectedFeatureId !== null && features.some((f) => f.id === wb.selectedFeatureId)
          ? wb.selectedFeatureId
          : this.#reorderFeatureSelect.value,
        true,
      );
      this.#lastBindingFieldKey = '';
    }
    this.#syncBindingFieldOptions(wb);
  }

  #syncBindingFieldOptions(wb: WorkbenchState): void {
    const featureId = this.#bindingFeatureSelect.value;
    const feature = wb.evaluation?.features.find((f) => f.id === featureId);
    const fields = feature !== undefined ? listBindableFieldsForFeature(feature) : [];
    const key = `${featureId}|${fields.map((f) => f.targetPath).join(',')}`;
    if (key === this.#lastBindingFieldKey) return;
    this.#lastBindingFieldKey = key;
    const opts =
      fields.length === 0
        ? [{ value: '', label: 'No bindable fields' }]
        : fields.map((f) => ({ value: f.targetPath, label: `${f.label} (${f.targetPath})` }));
    populateSelectOptions(this.#bindingFieldSelect, opts, this.#bindingFieldSelect.value, true);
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
      setDisabled(true, this.#reorderEarlierBtn, this.#reorderLaterBtn, this.#reorderMoveToBtn);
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

    if (!studio.open) return;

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
      this.#showLocalParamError(alertToShow.code, alertToShow.message);
    } else {
      this.#paramsAlertEl.hidden = true;
      delete this.#paramsAlertEl.dataset['errorCode'];
    }

    const visibleRows = rows.filter((r) => !r.name.startsWith('_sj_'));
    this.#paramSaveBtn.disabled = disableActions;
    this.#paramTableBody.replaceChildren();
    if (visibleRows.length === 0) {
      this.#paramTableBody.append(createEmptyTableRow('4', 'No user parameters yet. Add e.g. W = 35 mm.'));
    } else {
      for (const row of visibleRows) {
        const delBtn = createActionButton(
          '×',
          `param-delete-${row.name}`,
          () => this.#callbacks.onDeleteParameter(row.name),
          'studio-mini-btn studio-mini-btn-danger',
          `Delete parameter ${row.name}`,
        );
        delBtn.setAttribute('aria-label', `Delete parameter ${row.name}`);
        delBtn.disabled = disableActions;
        this.#paramTableBody.append(
          createEl(
            'tr',
            { testId: `param-row-${row.name}` },
            createEl('td', { className: 'studio-mono', text: row.name }),
            createEl('td', { className: 'studio-mono', text: row.expression }),
            createEl('td', { className: 'studio-mono', text: row.formattedCanonical, testId: `param-val-${row.name}` }),
            createEl('td', {}, delBtn),
          ),
        );
      }
    }

    this.#bindingApplyBtn.disabled = disableActions || this.#bindingFieldSelect.value.length === 0;
    const bindings = wb.evaluation?.state.parameterBindings ?? [];
    this.#bindingListEl.replaceChildren();
    if (bindings.length === 0) {
      this.#bindingListEl.append(createHintText('No active feature bindings.', 'studio-hint-text'));
    } else {
      const nameById = new Map((wb.evaluation?.features ?? []).map((f) => [f.id, f.name]));
      for (const b of bindings) {
        const clearBtn = createActionButton(
          'Unbind',
          `binding-clear-${b.featureId}-${b.targetPath}`,
          () => this.#callbacks.onClearBinding(b.featureId, b.targetPath),
          'studio-mini-btn',
        );
        clearBtn.disabled = disableActions;
        this.#bindingListEl.append(
          createFieldGroup(
            'studio-binding-chip',
            `binding-row-${b.featureId}-${b.targetPath}`,
            createBadge(`${nameById.get(b.featureId) ?? b.featureId}.${b.targetPath} = ${b.expression}`, 'studio-mono'),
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
    setDisabled(disableActions, this.#configSaveBtn, this.#configImportCsvBtn, this.#configBeltPresetBtn);
    this.#configExportCsvBtn.disabled = disableActions || configRows.length === 0;

    this.#configTableBody.replaceChildren();
    if (configRows.length === 0) {
      this.#configTableBody.append(createEmptyTableRow('3', 'No configurations yet. Add a row or click Belt Family (31).'));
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
            { testId: `config-row-${row.id}`, dataset: { active: String(isActive) } },
            createEl('td', { className: 'studio-mono', text: isActive ? `● ${row.id}` : row.id }),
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
    syncBannerText(this.#unrollErrorEl, studio.unrollError);
    const ur = studio.unrollResult;
    if (ur !== null) {
      this.#unrollAlgoBadge.textContent = `${ur.algorithmUsed} (${ur.developabilityClass})`;
      this.#unrollEdgeErrVal.textContent = `${ur.maxBoundaryEdgeErrorMm.toFixed(4)} mm`;
      this.#unrollStrainVal.textContent = `${ur.maxArealStrainPct.toFixed(2)}% / ${ur.maxLinearStretchPct.toFixed(2)}%`;
      const hv = ur.hideValidation;
      this.#unrollHideBadge.textContent =
        hv.withinLimits === null ? 'Unmeasured (Zero-Fab)' : hv.withinLimits ? 'Within Limits' : 'Exceeds Limit';
      this.#unrollHideBadge.dataset['withinLimits'] = hv.withinLimits === null ? 'unmeasured' : String(hv.withinLimits);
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
    setDisabled(disableActions, this.#leatherBuildBtn, this.#nestingRunBtn);
    syncBannerText(this.#leatherErrorEl, studio.leatherError);
    if (studio.leatherPattern !== null) {
      const lp = studio.leatherPattern;
      const tiledSuffix =
        lp.tiledInfo !== null
          ? ` · Tiled (${String(lp.tiledInfo.bedWidthMm)}×${String(lp.tiledInfo.bedHeightMm)}): ${String(lp.tiledInfo.tileCount)} tiles`
          : '';
      this.#leatherPatternSummary.textContent = `${lp.title} · ${String(lp.patternCount)} parts · ${String(lp.stitchHoleCount)} stitch holes · ${lp.boundsWidthMm.toFixed(1)}×${lp.boundsHeightMm.toFixed(1)} mm${tiledSuffix}`;
    }
    const sr = studio.leatherPattern?.specialtyReport;
    const isSpecActive = sr !== undefined && this.#leatherTemplateSelect.value === 'specialty-multi-ply';
    renderMetricsPre(
      this.#specialtyMetricsEl,
      this.#specialtyCutListPre,
      isSpecActive,
      isSpecActive
        ? {
            mode: sr.mode,
            plyCount: String(sr.plyCount),
            deltaWMm: sr.maxWidthDeltaMm.toFixed(3),
            deltaLMm: sr.maxLengthDeltaMm.toFixed(3),
            matingParity: String(sr.allMatingSeamsMatched),
            totalRuleMm: sr.totalCuttingRuleMm.toFixed(2),
            tonnageStatus: sr.tonnageStatus,
            co2LaserBlocked: String(sr.co2LaserBlocked),
          }
        : undefined,
      isSpecActive
        ? `${String(sr.plyCount)} plies · ΔW ${sr.maxWidthDeltaMm.toFixed(2)} mm · ΔL ${sr.maxLengthDeltaMm.toFixed(2)} mm · Parity ${sr.allMatingSeamsMatched ? '1:1' : 'CHECK'} · Rule ${sr.totalCuttingRuleMm.toFixed(1)} mm (${sr.totalCuttingRuleIn.toFixed(2)} in) · Tonnage ${sr.tonnageStatus} · Cobra Nm ${String(sr.recommendedCobraNeedleNm)}`
        : undefined,
      sr?.cutListMarkdown,
    );
    const pr = studio.leatherPattern?.productionReport;
    const isProdActive = pr !== undefined && this.#leatherTemplateSelect.value === 'production-grading-lacing';
    renderMetricsPre(
      this.#prodMetricsEl,
      this.#prodSheetPre,
      isProdActive,
      isProdActive
        ? {
            mode: pr.mode,
            hideCutRegion: pr.hideCutRegionId,
            hidesRequired: String(pr.hidesRequired),
            grossSqFt: pr.totalGrossHideSqFt.toFixed(4),
            netYieldPct: pr.netYieldPct.toFixed(2),
            interlockGain: pr.interlockCapacityGainRatio.toFixed(2),
            costStatus: pr.costStatus,
            tonnageStatus: pr.tonnageStatus,
            stitchDiffMm: pr.stitchArcDifferentialMm?.toFixed(3) ?? null,
            postFitStatus: pr.fastenerPostFitStatus,
            recommendedPostMm: pr.recommendedPostMm?.toFixed(4) ?? null,
            strandCount: pr.workingLaceStrandCount !== null ? String(pr.workingLaceStrandCount) : null,
            spliceCount: pr.spliceCount !== null ? String(pr.spliceCount) : null,
            spiralDiscOdMm: pr.spiralDiscDiameterMm?.toFixed(2) ?? null,
          }
        : undefined,
      isProdActive
        ? [
            `${pr.mode} · ${String(pr.patternCount)} parts`,
            pr.stitchArcDifferentialMm !== null ? `ΔStitch ${pr.stitchArcDifferentialMm.toFixed(1)} mm` : null,
            pr.mode === 'contoured-belt' || pr.mode === 'graded-size-run'
              ? `Interlock ${pr.interlockCapacityGainRatio.toFixed(2)}× · ${pr.totalGrossHideSqFt.toFixed(2)} ft² (${String(pr.hidesRequired)} hide)`
              : null,
            pr.fastenerPostFitStatus !== null
              ? `Post ${pr.fastenerPostFitStatus === 'ok' ? 'PASS' : 'FAIL'} (${pr.fastenerPostFitStatus})${pr.recommendedPostMm !== null ? ` · Rec ${pr.recommendedPostMm.toFixed(3)} mm` : ''}`
              : null,
            pr.workingLaceStrandCount !== null
              ? `${String(pr.workingLaceStrandCount)} strands (${String(pr.spliceCount ?? 0)} splice) · Disc OD ${(pr.spiralDiscDiameterMm ?? 0).toFixed(1)} mm`
              : null,
            `Rule ${pr.totalCuttingRuleMm.toFixed(1)} mm · Tonnage ${pr.tonnageStatus} · Cost ${pr.costStatus}`,
          ]
            .filter(Boolean)
            .join(' · ')
        : undefined,
      pr?.productionSheetMarkdown,
    );
    const fr = studio.leatherPattern?.formingReport;
    const isFormActive = fr !== undefined && this.#leatherTemplateSelect.value === 'forming-mold-seam';
    renderMetricsPre(
      this.#formMetricsEl,
      this.#formSheetPre,
      isFormActive,
      isFormActive
        ? {
            mode: fr.mode,
            passed: String(fr.passed),
            cavityStatus: fr.cavityFitStatus,
            stretchPct: fr.peakMeridionalStretchPct?.toFixed(2) ?? null,
            thinningPct: fr.wallThinningPct?.toFixed(2) ?? null,
            turnStatus: fr.turnStatus,
            dartCount: fr.dartCountPerCorner !== null ? String(fr.dartCountPerCorner) : null,
            knotDepth: fr.knotDepthFraction?.toFixed(4) ?? null,
            tensionStatus: fr.tensionBalanceStatus,
          }
        : undefined,
      isFormActive
        ? [
            `${fr.mode} · ${String(fr.patternCount)} parts · ${fr.passed ? 'PASS' : 'FAIL'}`,
            fr.cavityFitStatus !== null
              ? `Cavity ${fr.cavityFitStatus} · Stretch ${(fr.peakMeridionalStretchPct ?? 0).toFixed(1)}% · Thin ${(fr.wallThinningPct ?? 0).toFixed(1)}%`
              : null,
            fr.turnStatus !== null
              ? `Turn ${fr.turnStatus} · ${String(fr.dartCountPerCorner ?? 0)} darts · Pipe ${(fr.pipingStripWidthMm ?? 0).toFixed(1)} mm`
              : null,
            fr.tensionBalanceStatus !== null
              ? `z* ${(fr.knotDepthFraction ?? 0).toFixed(3)} (${fr.tensionBalanceStatus}) · Needle ${fr.needleFitStatus ?? 'ok'}`
              : null,
            `Rule ${fr.totalCuttingRuleMm.toFixed(1)} mm`,
          ]
            .filter(Boolean)
            .join(' · ')
        : undefined,
      fr?.calculationSheetMarkdown,
    );
    const cr = studio.leatherPattern?.closureReport;
    const isClosureActive = cr !== undefined && this.#leatherTemplateSelect.value === 'closure-handle-anchor';
    renderMetricsPre(
      this.#closureMetricsEl,
      this.#closureSheetPre,
      isClosureActive,
      isClosureActive
        ? {
            mode: cr.mode,
            passed: String(cr.passed),
            co2Blocked: String(cr.co2LaserBlocked),
            zipperGauge: cr.zipperGauge,
            tapeStatus: cr.tapeEngagementStatus,
            footCollision: cr.presserFootCollision !== null ? String(cr.presserFootCollision) : null,
            cornerStatus: cr.cornerStatus,
            handleGrain: cr.handleGrainStatus,
            handleArch: cr.handleArchStatus,
            barFit: cr.barFitStatus,
            anchorStatus: cr.structuralStatus,
            anchorSf: cr.structuralSafetyFactor?.toFixed(3) ?? null,
          }
        : undefined,
      isClosureActive
        ? [
            `${cr.mode} · ${String(cr.patternCount)} parts · ${cr.passed ? 'PASS' : 'FAIL'}`,
            cr.zipperGauge !== null
              ? `Zip ${cr.zipperGauge} · Win ${(cr.windowOpeningHeightMm ?? 0).toFixed(1)} mm · Corner ${cr.cornerStatus ?? 'ok'}${cr.presserFootCollision ? ' · Foot HIT' : ''}`
              : null,
            cr.handleBlankWidthMm !== null
              ? `Handle ${cr.handleBlankWidthMm.toFixed(1)} mm · Arch ${cr.handleArchStatus ?? 'ok'}`
              : null,
            cr.structuralStatus !== null
              ? `Chape ${cr.barFitStatus ?? 'ok'} · SF ${(cr.structuralSafetyFactor ?? 0).toFixed(2)} (${cr.structuralStatus})`
              : null,
            `Rule ${cr.totalCuttingRuleMm.toFixed(1)} mm`,
          ]
            .filter(Boolean)
            .join(' · ')
        : undefined,
      cr?.calculationSheetMarkdown,
    );
    if (studio.leatherNesting !== null) {
      const ln = studio.leatherNesting;
      this.#nestingUtilVal.textContent = `${ln.utilizationPct.toFixed(1)}% / ${ln.bboxUtilizationPct.toFixed(1)}%`;
      this.#nestingPlacedVal.textContent = `${String(ln.placedCount)} placed (${String(ln.unplacedCount)} unplaced, ${String(ln.scarZoneCount)} scars)`;
      this.#nestingGrainErrVal.textContent = `${ln.maxGrainErrorDeg.toFixed(3)}°`;
      const ok = ln.verifiedNonOverlapping && ln.verifiedWithinUsableBounds;
      setStatusBox(this.#nestingVerifyBadge, ok ? 'PASS (0 overlap)' : 'CHECK', { valid: String(ok) });
    }
    const desiredLeatherSvg = studio.leatherNesting?.svgPreview ?? studio.leatherPattern?.svgPreview ?? '';
    if (desiredLeatherSvg !== this.#lastLeatherSvg && desiredLeatherSvg.length > 0) {
      this.#lastLeatherSvg = desiredLeatherSvg;
      mountSafeSvgPreview(this.#leatherSvgPreview, desiredLeatherSvg, 'No SVG preview');
      this.#leatherSvgPreview.scrollIntoView({ block: 'end' });
    }

    // 4. Tier-1 Export Pane
    this.#tier1SourceLabel.textContent =
      studio.leatherNesting !== null
        ? `Active 2D Source: Nested Hide (${studio.leatherNesting.hideName})`
        : studio.leatherPattern !== null
          ? `Active 2D Source: ${studio.leatherPattern.title}`
          : studio.unrollResult !== null
            ? `Active 2D Source: Unroll ${studio.unrollResult.surfacePreset}`
            : 'Active 2D Source: Default Bifold Wallet (LG-2)';
    syncBannerText(this.#tier1ErrorEl, studio.exportError);
    setDisabled(disableActions, ...this.#exportActionBtns);
    this.#batchExportRunBtn.disabled = disableActions || configRows.length === 0;
    if (studio.lastBatchConfigExport != null) {
      const bc = studio.lastBatchConfigExport;
      setStatusBox(this.#batchExportStatus, bc.message, { state: bc.state, deliveryMode: bc.deliveryMode });
    }

    if (studio.lastSvgExport !== null) {
      const s = studio.lastSvgExport;
      setStatusBox(this.#tier1SvgStatus, `SVG PASS: ${s.filename} (${String(s.bytes)} B, ${String(s.contourCount)} contours)`, { state: 'valid' });
    }
    if (studio.lastDxfExport !== null) {
      const audit = studio.lastDxfExport.dxfAudit;
      const totalEnts = audit !== undefined ? Object.values(audit.entityCounts).reduce((a, b) => a + b, 0) : 0;
      const auditTxt =
        audit !== undefined
          ? `auditDxf ${audit.ok ? 'PASS' : 'FAIL'} (${String(audit.errors.length)} err, ${String(totalEnts)} entities, $INSUNITS=${String(audit.insunits ?? 'n/a')})`
          : 'exported';
      setStatusBox(this.#tier1DxfStatus, `DXF ${audit?.version ?? ''}: ${auditTxt}`, { state: audit?.ok ? 'valid' : 'error' });
    }
    if (studio.lastClickerExport?.clickerDieReport !== undefined) {
      const r = studio.lastClickerExport.clickerDieReport;
      const tonnageMsg =
        r.tonnageStatus === 'unknown_factor'
          ? 'Tonnage: unknown_factor (Zero-Fabrication — enter die-maker tons/in to check presses)'
          : `Required: ${r.requiredTons?.toFixed(2) ?? '?'} tons (${r.tonnageStatus})`;
      setStatusBox(
        this.#tier1ClickerStatus,
        `Kerf: ${r.kerfEnforcedMm.toFixed(2)} mm · Rule: ${r.totalRuleLengthMm.toFixed(1)} mm (${r.totalRuleLengthIn.toFixed(2)} in) · ${String(r.closedContourCount)} closed · ${tonnageMsg}`,
        { tonnageStatus: r.tonnageStatus, state: r.openContourIds.length === 0 ? 'valid' : 'error' },
      );
      this.#renderPressChecks(this.#tier1ClickerPresses, r.pressChecks, studio.metadata, false);
    }
    if (studio.lastTiledExport?.tiledSummary !== undefined) {
      const t = studio.lastTiledExport.tiledSummary;
      setStatusBox(
        this.#tier1TiledStatus,
        `Tiled PASS: ${String(t.tileCount)} tiles on ${String(t.bedWidthMm)}×${String(t.bedHeightMm)} mm bed (${String(t.registrationMarkCount)} reg. marks)`,
        { state: 'valid' },
      );
    }
    if (studio.last3DExport !== null) {
      const e3 = studio.last3DExport;
      const warnSuffix = e3.warnings !== undefined && e3.warnings.length > 0 ? ` · Note: ${e3.warnings.join('; ')}` : '';
      setStatusBox(
        this.#tier13dStatus,
        `3D PASS: ${e3.filename} — ${e3.summary} (${String(e3.bytes)} B)${warnSuffix}`,
        {
          state: 'valid',
          machineMode: e3.machineMode,
          droHoleCount: e3.droHoleCount !== undefined ? String(e3.droHoleCount) : undefined,
        },
      );
    }
    if (this.#lastDisplayUnit !== wb.displayUnit) {
      this.#lastDisplayUnit = wb.displayUnit;
      this.#syncSpecialtyInputsForUnit(wb.displayUnit);
      this.#syncProductionInputsForUnit(wb.displayUnit);
      this.#syncFormingInputsForUnit(wb.displayUnit);
      this.#syncClosureInputsForUnit(wb.displayUnit);
    }
    const activeMoldComp = wb.evaluation?.features.find(
      (f) =>
        f.mesh !== null &&
        f.visible &&
        !f.suppressed &&
        !f.suppressedByDependency &&
        !f.rolledBack &&
        f.activeMoldCompensation !== undefined,
    )?.activeMoldCompensation;
    setHidden(activeMoldComp === undefined, this.#doubleCompBanner, this.#doubleCompOverrideRow);
    if (activeMoldComp !== undefined) {
      this.#doubleCompBanner.textContent = `Double-Compensation Guard: Mode B "${activeMoldComp.featureName}" (${activeMoldComp.materialId} ${activeMoldComp.scale[0].toFixed(4)}×) active — export locked to 1.0000× to prevent S² scaling.`;
    } else {
      this.#doubleCompOverrideChk.checked = false;
    }
    setDisabled(activeMoldComp !== undefined && !this.#doubleCompOverrideChk.checked, this.#compMaterialSel, this.#shrinkSelect);
    if (this.#compMaterialSel.value !== 'none') this.#syncCompSuggestionBanner();
    if (studio.lastHpglExport != null) {
      const h = studio.lastHpglExport;
      const hs = h.hpglSummary;
      const warnSuffix = hs !== undefined && hs.warningCodes.length > 0 ? ` · Warnings: ${hs.warningCodes.join(', ')}` : '';
      setStatusBox(
        this.#tier1HpglStatus,
        `HPGL PASS (${String(hs?.unitsPerMm ?? 40)} plu/mm): ${h.filename} (${String(h.bytes)} B, ${String(hs?.penCount ?? 0)} pens, ${String(hs?.strokeCount ?? 0)} strokes, ${String(hs?.backPlotErrors ?? 0)} err)${warnSuffix}`,
        { state: hs !== undefined && hs.backPlotErrors === 0 ? 'valid' : 'error', warningCodes: hs?.warningCodes.join(',') ?? '' },
      );
    }
    if (studio.lastBatchReport != null) {
      const r = studio.lastBatchReport.report;
      const tonText =
        r.tonnageStatus === 'unknown_factor'
          ? 'Tonnage: unknown_factor (Zero-Fabrication)'
          : `Required: ${r.requiredTons?.toFixed(2) ?? '?'}T (${r.tonnageStatus})`;
      setStatusBox(
        this.#tier1BatchStatus,
        `Batch (${String(r.documentCount)} dies, ${String(r.closedContourCount)} closed): Rule ${r.totalRuleLengthMm.toFixed(1)} mm (${r.totalRuleLengthIn.toFixed(2)} in) · Bed: ${r.bedStatus} · ${tonText}`,
        { tonnageStatus: r.tonnageStatus, bedStatus: r.bedStatus, state: r.ok ? 'valid' : 'error' },
      );
      this.#renderPressChecks(this.#tier1BatchPresses, r.pressChecks, studio.metadata, true);
    }
  }

  #syncSpecialtyInputsForUnit(unit: DisplayUnit): void {
    const mode = this.#specialtyModeSelect.value as SpecialtyLeatherConstructionMode;
    const isBraid = mode === 'mystery-braid-strap';
    const paramBase = (SPECIALTY_DEFAULTS[mode] ?? SPECIALTY_DEFAULTS['bombe-strap'])[3];
    this.#specialtyBombeProfileRow.hidden = mode !== 'bombe-strap';
    syncSpanUnitFields(unit, [
      [this.#specialtyLenLbl, 'Len', this.#specialtyLengthInput, this.#specialtyLengthMm],
      [this.#specialtyWidthLbl, 'W', this.#specialtyWidthInput, this.#specialtyWidthMm],
      [this.#specialtyPitchLbl, 'Pitch', this.#specialtyPitchInput, this.#specialtyPitchMm],
      [this.#specialtyParamALbl, paramBase, this.#specialtyParamAInput, this.#specialtyParamAVal, isBraid],
    ]);
  }

  #syncProductionInputsForUnit(unit: DisplayUnit): void {
    syncSpanUnitFields(unit, [[this.#prodStackLbl, 'Stack', this.#prodStackInput, this.#prodRawStackMm]]);
  }

  #syncFormingInputsForUnit(unit: DisplayUnit): void {
    syncSpanUnitFields(unit, [
      [this.#formBuckDepthLbl, 'Depth', this.#formBuckDepthInput, this.#formBuckDepthMm],
      [this.#formCornerRadiusLbl, 'Corner R', this.#formCornerRadiusInput, this.#formCornerRadiusMm],
      [this.#formPipingLbl, 'Piping', this.#formPipingInput, this.#formPipingMm],
    ]);
  }

  #syncClosureInputsForUnit(unit: DisplayUnit): void {
    syncSpanUnitFields(unit, [
      [this.#closureCornerRadiusLbl, 'Corner R', this.#closureCornerRadiusInput, this.#closureCornerRadiusMm],
      [this.#closureWinClearLbl, 'Win Clr', this.#closureWinClearInput, this.#closureWinClearMm],
      [this.#closureHandleCoreLbl, 'Core Ø', this.#closureHandleCoreInput, this.#closureHandleCoreMm],
      [this.#closureHandleArchLbl, 'Arch R', this.#closureHandleArchInput, this.#closureHandleArchMm],
      [this.#closureChapeWidthLbl, 'Chape W', this.#closureChapeWidthInput, this.#closureChapeWidthMm],
    ]);
  }

  #syncTemplateVisibility(kind: LeatherStudioTemplateKind): void {
    setHidden(kind !== 'belt', this.#beltOptionsRow, this.#beltFinishRow);
    this.#walletOptionsRow.hidden = kind !== 'wallet';
    this.#strapOptionsRow.hidden = kind !== 'watch-strap';
    this.#gussetOptionsRow.hidden = kind !== 'gusset';
    const isSpec = kind === 'specialty-multi-ply';
    this.#specialtyControlsBox.hidden = !isSpec;
    if (isSpec) this.#syncSpecialtyInputsForUnit(this.#lastDisplayUnit);
    else setHidden(true, this.#specialtyMetricsEl, this.#specialtyCutListPre);
    const isProd = kind === 'production-grading-lacing';
    this.#productionControlsBox.hidden = !isProd;
    if (isProd) this.#syncProductionInputsForUnit(this.#lastDisplayUnit);
    else setHidden(true, this.#prodMetricsEl, this.#prodSheetPre);
    const isForm = kind === 'forming-mold-seam';
    this.#formingControlsBox.hidden = !isForm;
    if (isForm) this.#syncFormingInputsForUnit(this.#lastDisplayUnit);
    else setHidden(true, this.#formMetricsEl, this.#formSheetPre);
    const isClosure = kind === 'closure-handle-anchor';
    this.#closureControlsBox.hidden = !isClosure;
    if (isClosure) this.#syncClosureInputsForUnit(this.#lastDisplayUnit);
    else setHidden(true, this.#closureMetricsEl, this.#closureSheetPre);
  }

  syncBeltControls(params: LeatherPatternRequestParams): void {
    this.#leatherTemplateSelect.value = params.kind;
    this.#syncTemplateVisibility(params.kind);
    if (params.beltStyle !== undefined) this.#beltStyleSelect.value = params.beltStyle;
    if (params.leatherColorId !== undefined) this.#beltColorSelect.value = params.leatherColorId;
    if (params.buckleStyle !== undefined && params.hardwareFinishId !== undefined) {
      this.#beltBuckleSelect.value = `${params.buckleStyle}:${params.hardwareFinishId}`;
    }
  }
}
