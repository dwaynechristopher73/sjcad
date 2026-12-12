import type {
  DocumentConfigurationRow,
  FeatureId,
  ParameterUnit,
} from '@sjcad/kernel';
import type { DisplayUnit } from '@sjcad/kernel/precision';
import type {
  BeltSizeSystem,
  BeltStylePreset,
  BombeProfileKind,
  GrainLockMode,
  GussetConstructionKind,
  HideCutRegionId,
  LacingPatternKind,
  LeatherFastenerKind,
  LeatherProductionMode,
  SpecialtyLeatherConstructionMode,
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
  bindDisplayLengthInput,
  createActionButton,
  createBadge,
  createButtonRow,
  createCatalogSelectField,
  createDataTable,
  createDetailsSection,
  createDivRow,
  createDrawerHeader,
  createEmptySelect,
  createFieldGroup,
  createHintText,
  createLabeledCheckbox,
  createLabeledRow,
  createNumberField,
  createPanelSection,
  createSelectField,
  createStatusBanner,
  createStatusLine,
  createStudioRow,
  createTextField,
  displayUnitSuffix,
  formatByteCount,
  formatDisplayLengthValue,
  populateSelectOptions,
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
  container.replaceChildren();
  const showEmpty = (msg: string) => container.append(createHintText(msg, 'studio-preview-empty'));
  if (svgText.trim().length === 0) {
    showEmpty(emptyLabel);
    return;
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const root = doc.documentElement;
    if (root === null || root.nodeName.toLowerCase() !== 'svg') {
      showEmpty('SVG preview unavailable');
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
    showEmpty('SVG preview parse failed');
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
  readonly #specialtyControlsBox: HTMLDivElement;
  readonly #specialtyModeSelect: HTMLSelectElement;
  readonly #specialtyBombeProfileRow: HTMLDivElement;
  readonly #specialtyBombeProfileSelect: HTMLSelectElement;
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
  readonly #prodModeSelect: HTMLSelectElement;
  readonly #prodCutRegionSelect: HTMLSelectElement;
  readonly #prodFastenerSelect: HTMLSelectElement;
  readonly #prodLacePatternSelect: HTMLSelectElement;
  readonly #prodSizeMinInput: HTMLInputElement;
  readonly #prodSizeMaxInput: HTMLInputElement;
  readonly #prodTaperDegInput: HTMLInputElement;
  readonly #prodStackLbl: HTMLSpanElement;
  readonly #prodStackInput: HTMLInputElement;
  readonly #prodMetricsEl: HTMLDivElement;
  readonly #prodSheetPre: HTMLPreElement;
  #prodRawStackMm = 6.4;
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

    const makeNumInput = (
      testId: string,
      ariaLabel: string,
      value: number,
      min?: string,
      max?: string,
      step?: string,
    ) => createNumberField({ className: 'studio-input studio-input-narrow', testId, ariaLabel, value, min, max, step });
    const inlineLbl = (text: string) => createBadge(text, 'studio-inline-label');
    const metricVal = (testId: string) => createBadge('—', 'studio-metric-val', testId);
    const metricCell = (label: string, valEl: HTMLElement) =>
      createDivRow('studio-metric-cell', createBadge(label, 'studio-metric-k'), valEl);
    const sel = createEmptySelect;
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

    this.#paramNameInput = tinyNum('param-name-input', {
      className: 'studio-input',
      placeholder: 'Name (e.g. W)',
      ariaLabel: 'Parameter name',
    });
    this.#paramExprInput = tinyNum('param-expr-input', {
      placeholder: 'Expr (e.g. 35 mm)',
      ariaLabel: 'Parameter expression',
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
    const paramTable = createDataTable(['Name', 'Expression', 'Evaluated', ''], this.#paramTableBody, 'studio-table', 'param-table');

    this.#bindingFeatureSelect = sel('binding-feature-select', 'Target feature for parameter binding', 'studio-select', () => {
      this.#lastBindingFieldKey = '';
      if (this.#lastWorkbenchState !== null) this.#syncBindingFieldOptions(this.#lastWorkbenchState);
    });
    this.#bindingFieldSelect = sel('binding-field-select', 'Target field for parameter binding', 'studio-select');
    this.#bindingExprInput = tinyNum('binding-expr-input', {
      placeholder: 'Expression (e.g. W)',
      ariaLabel: 'Binding expression',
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
    this.#bindingListEl = createFieldGroup('studio-binding-list', 'binding-list');

    this.#reorderFeatureSelect = sel('reorder-feature-select', 'Feature to reorder in timeline', undefined, () => {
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
    this.#reorderTargetInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'reorder-target-index-input',
      ariaLabel: 'Target timeline index',
      value: 0,
      min: '0',
      step: '1',
    });
    this.#reorderMoveToBtn = createActionButton('Move To #', 'reorder-move-to-btn', () => {
      const featureId = this.#reorderFeatureSelect.value;
      const targetIndex = Number.parseInt(this.#reorderTargetInput.value, 10);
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
    this.#configIdInput = tinyNum('config-id-input', {
      className: 'studio-input studio-input-narrow',
      placeholder: 'ID (e.g. us-36)',
      ariaLabel: 'Configuration ID',
    });
    this.#configOverridesInput = tinyNum('config-overrides-input', {
      placeholder: 'Overrides (e.g. W=40 mm; H=50 mm)',
      ariaLabel: 'Configuration parameter overrides',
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
        callbacks.onUpsertConfiguration?.({ id, name: id, parameterOverrides: parsed.overrides });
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
      if (file !== undefined) void file.text().then((txt) => callbacks.onImportConfigurationCsv?.(txt));
    });
    this.#configImportCsvBtn = createActionButton('Import CSV', 'config-import-csv-btn', () => this.#configCsvFileInput.click());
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
      createStudioRow(this.#configIdInput, this.#configOverridesInput, this.#configSaveBtn),
      createStudioRow(this.#configImportCsvBtn, this.#configExportCsvBtn, this.#configBeltPresetBtn, this.#configCsvFileInput),
      configTable,
    );

    const paramsPane = createFieldGroup(
      'studio-pane',
      'studio-pane-params',
      this.#paramsAlertEl,
      createPanelSection(
        'USER PARAMETERS & EQUATIONS',
        createStudioRow(this.#paramNameInput, this.#paramExprInput, this.#paramUnitSelect, this.#paramSaveBtn),
        paramTable,
      ),
      createPanelSection(
        'FEATURE PARAMETER BINDINGS',
        createStudioRow(this.#bindingFeatureSelect, this.#bindingFieldSelect),
        createStudioRow(this.#bindingExprInput, this.#bindingApplyBtn),
        this.#bindingListEl,
      ),
      configSection,
      createPanelSection(
        'TIMELINE REORDER (DEPENDENCY-SAFE)',
        createStudioRow(this.#reorderFeatureSelect),
        this.#reorderRangeLabel,
        createStudioRow(this.#reorderEarlierBtn, this.#reorderLaterBtn),
        createLabeledRow('Target index:', this.#reorderTargetInput, this.#reorderMoveToBtn),
      ),
    );

    // ==================== PANE 2: UNROLL / SQUISH ====================
    this.#unrollSurfaceSelect = createCatalogSelectField({ testId: 'unroll-surface-select', ariaLabel: '3D Surface Preset', defaultValue: 'dome' });
    this.#unrollPresetSelect = createCatalogSelectField({ testId: 'unroll-preset-select', ariaLabel: 'Squish Elasticity Preset', defaultValue: 'leather-vegtan' });
    this.#unrollHideSelect = sel('unroll-hide-select', 'Hide material profile for strain check');
    this.#unrollStretchOverrideInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'unroll-stretch-override-input',
      step: '0.5',
      min: '0',
      max: '100',
      placeholder: 'Auto (%)',
      ariaLabel: 'Optional measured stretch limit percent',
    });
    this.#unrollChannelSelect = createCatalogSelectField<StrainHeatmapChannel>({
      testId: 'unroll-channel-select',
      ariaLabel: 'Heatmap strain channel',
      defaultValue: 'areal',
      className: 'studio-select',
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
        createLabeledRow('Surface', this.#unrollSurfaceSelect),
        createLabeledRow('Preset', this.#unrollPresetSelect),
        createLabeledRow('Hide', this.#unrollHideSelect),
        createLabeledRow('Limit %', this.#unrollStretchOverrideInput, this.#unrollChannelSelect),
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
    this.#leatherTemplateSelect = createCatalogSelectField({ testId: 'leather-template-select', ariaLabel: 'Leathercraft Product Template', defaultValue: 'belt' });
    this.#leatherHideSelect = sel('leather-hide-select', 'Owner Hide Library Profile', undefined, () => {
      this.#renderHideMeta(this.#lastStudioState?.metadata ?? null);
    });
    this.#leatherHideMeta = createHintText('Loading owner hide library…', 'studio-hint-text', 'leather-hide-meta');

    this.#beltSystemSelect = createCatalogSelectField({ testId: 'leather-belt-system', ariaLabel: 'Belt size system', defaultValue: 'US', className: 'studio-select' });
    this.#beltSizeInput = makeNumInput('leather-belt-size', 'Belt waist size', 38, '26', '130');
    this.#beltWidthSelect = createCatalogSelectField({ testId: 'leather-belt-width', ariaLabel: 'Belt width mm', defaultValue: '38.1', className: 'studio-select' });
    this.#beltStyleSelect = createCatalogSelectField({ testId: 'leather-belt-style', ariaLabel: 'Belt style preset', defaultValue: 'dress', className: 'studio-select' });
    this.#beltOptionsRow = createStudioRow(this.#beltSystemSelect, this.#beltSizeInput, this.#beltWidthSelect, this.#beltStyleSelect);
    this.#beltColorSelect = createCatalogSelectField({ testId: 'leather-belt-color', ariaLabel: 'Belt leather tannery color', defaultValue: 'horween-english-tan-dublin', className: 'studio-select studio-input-grow' });
    this.#beltBuckleSelect = createCatalogSelectField({ testId: 'leather-belt-buckle', ariaLabel: 'Belt buckle style and finish', defaultValue: 'heel-bar:natural-brass', className: 'studio-select' });
    this.#beltFinishRow = createStudioRow(this.#beltColorSelect, this.#beltBuckleSelect);

    this.#walletStyleSelect = createCatalogSelectField({ testId: 'leather-wallet-style', ariaLabel: 'Wallet style', defaultValue: 'bifold-turned' });
    this.#walletOptionsRow = createLabeledRow('Style', this.#walletStyleSelect);

    this.#strapStyleSelect = createCatalogSelectField({ testId: 'leather-strap-style', ariaLabel: 'Watch strap style', defaultValue: 'dress-standard' });
    this.#strapOptionsRow = createLabeledRow('Style', this.#strapStyleSelect);

    this.#gussetKindSelect = createCatalogSelectField({ testId: 'leather-gusset-kind', ariaLabel: 'Gusset construction kind', defaultValue: 'exterior-flush' });
    this.#gussetDepthInput = makeNumInput('leather-gusset-depth', 'Gusset depth mm', 110, '25', '260');
    this.#gussetOptionsRow = createStudioRow(this.#gussetKindSelect, inlineLbl('Depth'), this.#gussetDepthInput);

    this.#specialtyModeSelect = createCatalogSelectField({
      testId: 'leather-specialty-mode',
      ariaLabel: 'Specialty multi-ply construction mode',
      defaultValue: 'bombe-strap',
      className: 'studio-select studio-input-grow',
    });
    this.#specialtyBombeProfileSelect = createCatalogSelectField({
      testId: 'leather-specialty-bombe-profile',
      ariaLabel: 'Raised bombe crown profile',
      defaultValue: 'trapezoidal',
      className: 'studio-select studio-input-grow',
    });
    this.#specialtyBombeProfileRow = createLabeledRow('Profile', this.#specialtyBombeProfileSelect);
    this.#specialtyLenLbl = inlineLbl('Len (mm)');
    this.#specialtyWidthLbl = inlineLbl('W (mm)');
    this.#specialtyParamALbl = inlineLbl('Crown (mm)');
    this.#specialtyPitchLbl = inlineLbl('Pitch (mm)');
    this.#specialtyLengthInput = makeNumInput('leather-specialty-length', 'Specialty primary length', 120, '0.001', undefined, 'any');
    this.#specialtyWidthInput = makeNumInput('leather-specialty-width', 'Specialty finished width', 20, '0.001', undefined, 'any');
    this.#specialtyParamAInput = makeNumInput('leather-specialty-param-a', 'Specialty mode parameter', 2, '0.001', undefined, 'any');
    this.#specialtyPitchInput = makeNumInput('leather-specialty-pitch', 'Specialty stitch pitch', 3.85, '0.001', undefined, 'any');
    this.#specialtyMetricsEl = createHintText('', 'studio-hint-text', 'leather-specialty-metrics');
    this.#specialtyMetricsEl.hidden = true;
    this.#specialtyCutListPre = createEl('pre', {
      className: 'studio-specialty-cutlist',
      testId: 'leather-specialty-cutlist-pre',
    });
    this.#specialtyCutListPre.hidden = true;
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

    this.#prodModeSelect = createCatalogSelectField({
      testId: 'leather-prod-mode',
      ariaLabel: 'Leather production mode',
      defaultValue: 'contoured-belt',
      className: 'studio-select studio-input-grow',
    });
    this.#prodCutRegionSelect = createCatalogSelectField({
      testId: 'leather-prod-cut-region',
      ariaLabel: 'Tannery hide cut region',
      defaultValue: 'double-bend',
      className: 'studio-select studio-input-grow',
    });
    this.#prodFastenerSelect = createCatalogSelectField({
      testId: 'leather-prod-fastener',
      ariaLabel: 'Hardware fastener kind',
      defaultValue: 'chicago-screw',
      className: 'studio-select studio-input-grow',
    });
    this.#prodLacePatternSelect = createCatalogSelectField({
      testId: 'leather-prod-lace-pattern',
      ariaLabel: 'Edge lacing pattern',
      defaultValue: 'lace-mexican-round-1color',
      className: 'studio-select studio-input-grow',
    });
    this.#prodSizeMinInput = makeNumInput('leather-prod-size-min', 'Minimum graded belt size', 32, '26', '130', '1');
    this.#prodSizeMaxInput = makeNumInput('leather-prod-size-max', 'Maximum graded belt size', 40, '26', '130', '1');
    this.#prodTaperDegInput = makeNumInput('leather-prod-taper-deg', 'Torso taper angle degrees', 10, '2', '25', '0.5');
    this.#prodStackLbl = inlineLbl('Stack (mm)');
    this.#prodStackInput = makeNumInput('leather-prod-stack-mm', 'Fastener raw leather stack thickness', 6.4, '0.001', undefined, 'any');
    bindDisplayLengthInput(
      this.#prodStackInput,
      () => this.#lastDisplayUnit,
      (v) => { this.#prodRawStackMm = v; },
      { positiveOnly: true },
    );
    this.#prodMetricsEl = createHintText('', 'studio-hint-text', 'leather-production-metrics');
    this.#prodMetricsEl.hidden = true;
    this.#prodSheetPre = createEl('pre', {
      className: 'studio-specialty-cutlist',
      testId: 'leather-production-sheet-pre',
    });
    this.#prodSheetPre.hidden = true;
    this.#productionControlsBox = createFieldGroup(
      'studio-specialty-box',
      'leather-production-controls',
      createLabeledRow('Mode', this.#prodModeSelect),
      createLabeledRow('Hide Cut', this.#prodCutRegionSelect),
      createLabeledRow('Fastener', this.#prodFastenerSelect),
      createLabeledRow('Lacing', this.#prodLacePatternSelect),
      createStudioRow(inlineLbl('Min'), this.#prodSizeMinInput, inlineLbl('Max'), this.#prodSizeMaxInput),
      createStudioRow(inlineLbl('Taper°'), this.#prodTaperDegInput, this.#prodStackLbl, this.#prodStackInput),
      this.#prodMetricsEl,
      this.#prodSheetPre,
    );
    this.#productionControlsBox.hidden = true;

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
          ...(kind === 'specialty-multi-ply'
            ? {
                specialty: {
                  mode: this.#specialtyModeSelect.value as SpecialtyLeatherConstructionMode,
                  bombeProfile: this.#specialtyBombeProfileSelect.value as BombeProfileKind,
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
                  mode: this.#prodModeSelect.value as LeatherProductionMode,
                  hideCutRegionId: this.#prodCutRegionSelect.value as HideCutRegionId,
                  fastenerKind: this.#prodFastenerSelect.value as LeatherFastenerKind,
                  lacingPatternKind: this.#prodLacePatternSelect.value as LacingPatternKind,
                  minSize: Number(this.#prodSizeMinInput.value) || 32,
                  maxSize: Number(this.#prodSizeMaxInput.value) || 40,
                  torsoTaperAngleDeg: Number(this.#prodTaperDegInput.value) || 10,
                  rawStackMm: this.#prodRawStackMm,
                },
              }
            : {}),
        });
      },
      'studio-btn studio-btn-accent',
    );

    this.#leatherErrorEl = createStatusBanner('leather-error', { role: undefined });
    this.#leatherPatternSummary = createStatusLine('leather-pattern-summary', 'Select a template and click Build Pattern.');

    this.#nestingSheetWInput = makeNumInput('nesting-sheet-width', 'Hide sheet width mm', 560, '250', '2400');
    this.#nestingSheetHInput = makeNumInput('nesting-sheet-height', 'Hide sheet height mm', 360, '200', '1500');
    this.#nestingGrainLockSelect = createCatalogSelectField({ testId: 'nesting-grain-lock', ariaLabel: 'Grain lock mode', defaultValue: 'locked-0' });
    const scarsBox = createLabeledCheckbox('Scars', 'nesting-include-scars', true, undefined, 'studio-check-label');
    this.#nestingIncludeScarsCheckbox = scarsBox.checkbox;
    this.#nestingIncludeScarsCheckbox.setAttribute('aria-label', 'Include scar exclusion zones');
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
        createLabeledRow('Hide', this.#leatherHideSelect),
        this.#leatherHideMeta,
        this.#leatherPatternSummary,
      ),
      createPanelSection(
        'DETERMINISTIC HIDE NESTING (L-04, SCARS & GRAIN LOCK)',
        createLabeledRow('Hide mm', this.#nestingSheetWInput, inlineLbl('×'), this.#nestingSheetHInput, inlineLbl('Qty'), this.#nestingQtyInput),
        createStudioRow(this.#nestingGrainLockSelect, scarsBox.row),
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

    this.#tier1SvgPaletteSelect = createCatalogSelectField({ testId: 'tier1-svg-palette', ariaLabel: 'Laser SVG Palette', defaultValue: 'lightburn-default' });
    this.#tier1KerfSelect = sel('tier1-kerf-preset', 'Laser Kerf Preset');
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
    this.#tier1SvgStatus = createStatusLine('tier1-svg-status', 'Ready for 1:1 true-scale SVG export.');

    this.#tier1DxfVersionSelect = createCatalogSelectField({ testId: 'tier1-dxf-version', ariaLabel: 'DXF Version', defaultValue: 'AC1015' });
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
    this.#tier1DxfStatus = createStatusLine('tier1-dxf-status', 'Ready for DXF export + auditDxf check.');

    this.#tier1ClickerTonnageInput = tinyNum('tier1-clicker-tonnage-input', {
      value: '',
      placeholder: 'tons/in (blank = unknown_factor)',
      ariaLabel: 'Optional die-maker tonnage factor in tons per inch',
    });
    this.#tier1ExportClickerBtn = createActionButton(
      'Export Clicker-Die',
      'tier1-export-clicker-btn',
      () => {
        const parsed = parseOptionalTonnageFactorInput(this.#tier1ClickerTonnageInput.value);
        if (!parsed.ok) {
          this.#setError(this.#tier1ErrorEl, parsed.error);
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

    this.#tier1ExportTiledBtn = createActionButton('Export Tiled Belt (1016×610)', 'tier1-export-tiled-btn', () =>
      callbacks.onExportTier12D({
        format: 'tiled-belt',
        svgPalette: this.#tier1SvgPaletteSelect.value as LaserPalettePreset,
      }),
    );
    this.#tier1TiledStatus = createStatusLine('tier1-tiled-status', 'Trotec Speedy 400 class bed (1016 × 610 mm).');

    this.#tier1ExportStlBtn = createActionButton('STL', 'tier1-export-stl-btn', () => dispatch3D('stl'));
    this.#tier1Export3mfBtn = createActionButton('3MF', 'tier1-export-3mf-btn', () => dispatch3D('3mf'));
    this.#tier1ExportSetupMdBtn = createActionButton('Setup MD', 'tier1-export-setup-md-btn', () => dispatch3D('setup-sheet-md'));
    this.#tier1ExportSetupJsonBtn = createActionButton('Setup JSON', 'tier1-export-setup-json-btn', () => dispatch3D('setup-sheet-json'));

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
    this.#compSuggestionBanner = createFieldGroup('studio-badge-warn', 'tier1-comp-suggestion-banner');
    this.#compSuggestionBanner.hidden = true;
    this.#doubleCompBanner = createFieldGroup('studio-badge-warn', 'tier1-double-comp-banner');
    this.#doubleCompBanner.hidden = true;
    const dblOverride = createLabeledCheckbox(
      'Override 1:1 Lock (allow stacked S² export)',
      'tier1-double-comp-override',
      false,
      (checked) => {
        this.#compMaterialSel.disabled = !checked;
        this.#shrinkSelect.disabled = !checked;
      },
      'mach-check-label',
    );
    this.#doubleCompOverrideChk = dblOverride.checkbox;
    this.#doubleCompOverrideRow = dblOverride.row;
    this.#doubleCompOverrideRow.hidden = true;
    const shrinkWarningBadge = createHintText(REFERENCE_DEFAULT_SHRINK_WARNING, 'studio-badge studio-badge-warn', 'tier1-shrink-warning');
    shrinkWarningBadge.hidden = true;

    const shrinkLCadInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'tier1-shrink-lcad',
      step: 'any',
      value: 50,
      placeholder: 'L_cad mm',
      ariaLabel: 'CAD test bar length mm',
    });
    const shrinkLMetalInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'tier1-shrink-lmetal',
      step: 'any',
      value: 49.23,
      placeholder: 'L_metal mm',
      ariaLabel: 'Cast metal bar length mm',
    });
    const shrinkCustomReadout = createBadge('S_total = 1.01564×', 'studio-hint-text', 'tier1-shrink-custom-readout');
    const shrinkCustomRow = createFieldGroup(
      'studio-row',
      'tier1-shrink-custom-row',
      inlineLbl('L_cad'),
      shrinkLCadInput,
      inlineLbl('L_met'),
      shrinkLMetalInput,
    );
    shrinkCustomRow.hidden = true;
    shrinkCustomReadout.hidden = true;

    const resinChordSelect = createSelectField({
      testId: 'tier1-resin-chord',
      ariaLabel: 'Resin DLP Chord Tolerance',
      items: UI_RESIN_CHORD_PRESETS.map((p) => ({ value: p.id, label: p.label })),
    });
    const machineModeSelect = createCatalogSelectField({ testId: 'tier1-machine-mode', ariaLabel: 'Setup Sheet Machine Mode', defaultValue: 'cnc-mill' });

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
          this.#setError(this.#tier1ErrorEl, res.error);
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

    const shopReadinessPanel = createFieldGroup(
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
    );
    shopReadinessPanel.hidden = true;

    const shopToggleBtn = makeActionBtn(
      'Shrink / DRO',
      'tier1-shop-toggle-btn',
      'Reveal OR-03 Casting Shrink / Resin Chord & OR-04 Bridgeport DRO options',
      shopReadinessPanel,
      'nearest',
    );

    // M4.4 Below-the-Fold: HPGL/PLT Plotter Export + Multi-Die Batch Validation
    this.#tier1HpglKnifeModeSelect = createCatalogSelectField({ testId: 'tier1-hpgl-knife-mode', ariaLabel: 'HPGL knife compensation mode', defaultValue: 'drag' });
    this.#tier1HpglBladeOffsetInput = makeNumInput('tier1-hpgl-blade-offset', 'Drag-knife blade offset in mm', 0.5, '0.05', '10', '0.1');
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
    this.#tier1HpglStatus = createStatusLine(
      'tier1-hpgl-status',
      '40 plu/mm (1016 plu/in) HPGL/PLT with drag-knife / tangential kinematics.',
    );

    this.#tier1BatchBedWInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'tier1-batch-bed-w',
      placeholder: 'W (mm)',
      min: '1',
      ariaLabel: 'Optional press bed width mm',
    });
    this.#tier1BatchBedHInput = createNumberField({
      className: 'studio-input studio-input-narrow',
      testId: 'tier1-batch-bed-h',
      placeholder: 'H (mm)',
      min: '1',
      ariaLabel: 'Optional press bed height mm',
    });
    this.#tier1BatchTonnageInput = tinyNum('tier1-batch-tonnage-input', {
      value: '',
      placeholder: 'tons/in (blank = unknown_factor)',
      ariaLabel: 'Optional multi-die tonnage factor tons per inch',
    });
    this.#tier1BatchValidateBtn = createActionButton(
      'Validate Die Batch',
      'tier1-batch-validate-btn',
      () => {
        const parsed = parseOptionalTonnageFactorInput(this.#tier1BatchTonnageInput.value);
        if (!parsed.ok) {
          this.#setError(this.#tier1ErrorEl, parsed.error);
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
      },
    );
    this.#tier1BatchStatus = createStatusLine(
      'tier1-batch-status',
      'Multi-die press envelope (0°/90°) & 20T / Herman Schwabe 40T check (Zero-Fabrication).',
    );
    this.#tier1BatchPresses = createFieldGroup('studio-press-list', 'tier1-batch-presses');

    const m44Panel = createFieldGroup(
      'studio-m44-panel',
      'tier1-m44-panel',
      createEl(
        'section',
        { className: 'studio-section', testId: 'tier1-hpgl-section' },
        createHintText('HPGL / PLT PLOTTER & KNIFE KINEMATICS', 'studio-section-title'),
        createStudioRow(this.#tier1HpglKnifeModeSelect),
        createLabeledRow('Offset mm', this.#tier1HpglBladeOffsetInput, this.#tier1ExportHpglBtn),
        this.#tier1HpglStatus,
      ),
      createEl(
        'section',
        { className: 'studio-section', testId: 'tier1-batch-section' },
        createHintText('MULTI-DIE BATCH PRESS VALIDATION (OR-02 / OR-11)', 'studio-section-title'),
        createLabeledRow('Bed mm', this.#tier1BatchBedWInput, inlineLbl('×'), this.#tier1BatchBedHInput),
        createStudioRow(this.#tier1BatchTonnageInput, this.#tier1BatchValidateBtn),
        this.#tier1BatchStatus,
        this.#tier1BatchPresses,
      ),
    );
    m44Panel.hidden = true;

    const m44ToggleBtn = makeActionBtn(
      'HPGL / Batch',
      'tier1-m44-toggle-btn',
      'Reveal HPGL/PLT Plotter & Multi-Die Batch Validation',
      m44Panel,
      'start',
    );

    this.#batchExportFormatSelect = createCatalogSelectField<BatchExportFormat>({ testId: 'batch-export-format-select', ariaLabel: 'Batch export format', defaultValue: 'svg-tiled-belt' });
    this.#batchExportRunBtn = createActionButton(
      'Batch Export',
      'batch-export-run-btn',
      () => callbacks.onBatchExportConfigurations?.(this.#batchExportFormatSelect.value as BatchExportFormat),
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
        createButtonRow('studio-row', this.#batchExportFormatSelect, this.#batchExportRunBtn),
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
        createStudioRow(this.#tier1SvgPaletteSelect),
        createStudioRow(this.#tier1KerfSelect, this.#tier1ExportSvgBtn),
        this.#tier1SvgStatus,
      ),
      createPanelSection(
        'PRODUCTION DXF (AC1015 / AC1009)',
        createStudioRow(this.#tier1DxfVersionSelect, this.#tier1ExportDxfBtn),
        this.#tier1DxfStatus,
      ),
      createPanelSection(
        'CLICKER-DIE ZERO-KERF DXF (OR-02 / OR-11)',
        createStudioRow(this.#tier1ClickerTonnageInput, this.#tier1ExportClickerBtn),
        this.#tier1ClickerStatus,
        this.#tier1ClickerPresses,
      ),
      createPanelSection(
        'TILED BELT & 3D INTERCHANGE (STL / 3MF / SETUP)',
        createStudioRow(this.#tier1ExportTiledBtn),
        this.#tier1TiledStatus,
        createStudioRow(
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

  #setError(el: HTMLElement, msg: string | null): void {
    el.hidden = msg === null;
    if (msg !== null) el.textContent = msg;
  }

  #syncCompSuggestionBanner(): void {
    const matPreset = UI_MOLD_COMP_QUICK_PRESETS.find((p) => p.id === this.#compMaterialSel.value);
    if (matPreset === undefined || matPreset.behavior === 'stable') {
      this.#compSuggestionBanner.hidden = true;
      this.#compSuggestionBanner.textContent = '';
    } else {
      const dir = matPreset.behavior === 'shrinkage' ? 'Scale UP (Shrinkage)' : 'Scale DOWN (Expansion)';
      this.#compSuggestionBanner.hidden = false;
      this.#compSuggestionBanner.textContent = `${dir}: ${matPreset.deltaPct} → ${matPreset.scale[0].toFixed(4)}× (50 mm → ${formatCompensatedDimensionParity(50, matPreset.scale[0], this.#lastDisplayUnit)})`;
    }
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
    this.#paramsAlertEl.dataset['errorCode'] = code;
    this.#paramsAlertEl.textContent = `${code}: ${message}`;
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

    const emptyRow = (colspan: string, text: string) =>
      createEl('tr', {}, createEl('td', { className: 'studio-table-empty', text, attrs: { colspan } }));

    const visibleRows = rows.filter((r) => !r.name.startsWith('_sj_'));
    this.#paramSaveBtn.disabled = disableActions;
    this.#paramTableBody.replaceChildren();
    if (visibleRows.length === 0) {
      this.#paramTableBody.append(emptyRow('4', 'No user parameters yet. Add e.g. W = 35 mm.'));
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
    this.#configSaveBtn.disabled = disableActions;
    this.#configImportCsvBtn.disabled = disableActions;
    this.#configExportCsvBtn.disabled = disableActions || configRows.length === 0;
    this.#configBeltPresetBtn.disabled = disableActions;

    this.#configTableBody.replaceChildren();
    if (configRows.length === 0) {
      this.#configTableBody.append(emptyRow('3', 'No configurations yet. Add a row or click Belt Family (31).'));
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
    this.#setError(this.#unrollErrorEl, studio.unrollError);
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
    this.#leatherBuildBtn.disabled = disableActions;
    this.#nestingRunBtn.disabled = disableActions;
    this.#setError(this.#leatherErrorEl, studio.leatherError);
    if (studio.leatherPattern !== null) {
      const lp = studio.leatherPattern;
      const tiledSuffix =
        lp.tiledInfo !== null
          ? ` · Tiled (${String(lp.tiledInfo.bedWidthMm)}×${String(lp.tiledInfo.bedHeightMm)}): ${String(lp.tiledInfo.tileCount)} tiles`
          : '';
      this.#leatherPatternSummary.textContent = `${lp.title} · ${String(lp.patternCount)} parts · ${String(lp.stitchHoleCount)} stitch holes · ${lp.boundsWidthMm.toFixed(1)}×${lp.boundsHeightMm.toFixed(1)} mm${tiledSuffix}`;
    }
    const sr = studio.leatherPattern?.specialtyReport;
    if (sr !== undefined && this.#leatherTemplateSelect.value === 'specialty-multi-ply') {
      this.#specialtyMetricsEl.hidden = false;
      Object.assign(this.#specialtyMetricsEl.dataset, {
        mode: sr.mode,
        plyCount: String(sr.plyCount),
        deltaWMm: sr.maxWidthDeltaMm.toFixed(3),
        deltaLMm: sr.maxLengthDeltaMm.toFixed(3),
        matingParity: String(sr.allMatingSeamsMatched),
        totalRuleMm: sr.totalCuttingRuleMm.toFixed(2),
        tonnageStatus: sr.tonnageStatus,
        co2LaserBlocked: String(sr.co2LaserBlocked),
      });
      this.#specialtyMetricsEl.textContent =
        `${String(sr.plyCount)} plies · ΔW ${sr.maxWidthDeltaMm.toFixed(2)} mm · ΔL ${sr.maxLengthDeltaMm.toFixed(2)} mm · Parity ${sr.allMatingSeamsMatched ? '1:1' : 'CHECK'} · Rule ${sr.totalCuttingRuleMm.toFixed(1)} mm (${sr.totalCuttingRuleIn.toFixed(2)} in) · Tonnage ${sr.tonnageStatus} · Cobra Nm ${String(sr.recommendedCobraNeedleNm)}`;
      this.#specialtyCutListPre.hidden = sr.cutListMarkdown.length === 0;
      this.#specialtyCutListPre.textContent = sr.cutListMarkdown;
    } else {
      this.#specialtyMetricsEl.hidden = this.#specialtyCutListPre.hidden = true;
    }
    const pr = studio.leatherPattern?.productionReport;
    if (pr !== undefined && this.#leatherTemplateSelect.value === 'production-grading-lacing') {
      this.#prodMetricsEl.hidden = false;
      const ds = this.#prodMetricsEl.dataset;
      Object.assign(ds, {
        mode: pr.mode,
        hideCutRegion: pr.hideCutRegionId,
        hidesRequired: String(pr.hidesRequired),
        grossSqFt: pr.totalGrossHideSqFt.toFixed(4),
        netYieldPct: pr.netYieldPct.toFixed(2),
        interlockGain: pr.interlockCapacityGainRatio.toFixed(2),
        costStatus: pr.costStatus,
        tonnageStatus: pr.tonnageStatus,
      });
      const optDs: readonly (readonly [string, string | null])[] = [
        ['stitchDiffMm', pr.stitchArcDifferentialMm?.toFixed(3) ?? null],
        ['postFitStatus', pr.fastenerPostFitStatus],
        ['recommendedPostMm', pr.recommendedPostMm?.toFixed(4) ?? null],
        ['strandCount', pr.workingLaceStrandCount !== null ? String(pr.workingLaceStrandCount) : null],
        ['spliceCount', pr.spliceCount !== null ? String(pr.spliceCount) : null],
        ['spiralDiscOdMm', pr.spiralDiscDiameterMm?.toFixed(2) ?? null],
      ];
      for (const [k, v] of optDs) {
        if (v !== null) ds[k] = v;
        else delete ds[k];
      }
      const segs = [`${pr.mode} · ${String(pr.patternCount)} parts`];
      if (pr.stitchArcDifferentialMm !== null) segs.push(`ΔStitch ${pr.stitchArcDifferentialMm.toFixed(1)} mm`);
      if (pr.mode === 'contoured-belt' || pr.mode === 'graded-size-run') {
        segs.push(`Interlock ${pr.interlockCapacityGainRatio.toFixed(2)}× · ${pr.totalGrossHideSqFt.toFixed(2)} ft² (${String(pr.hidesRequired)} hide)`);
      }
      if (pr.fastenerPostFitStatus !== null) {
        segs.push(`Post ${pr.fastenerPostFitStatus === 'ok' ? 'PASS' : 'FAIL'} (${pr.fastenerPostFitStatus})${pr.recommendedPostMm !== null ? ` · Rec ${pr.recommendedPostMm.toFixed(3)} mm` : ''}`);
      }
      if (pr.workingLaceStrandCount !== null) {
        segs.push(`${String(pr.workingLaceStrandCount)} strands (${String(pr.spliceCount ?? 0)} splice) · Disc OD ${(pr.spiralDiscDiameterMm ?? 0).toFixed(1)} mm`);
      }
      segs.push(`Rule ${pr.totalCuttingRuleMm.toFixed(1)} mm · Tonnage ${pr.tonnageStatus} · Cost ${pr.costStatus}`);
      this.#prodMetricsEl.textContent = segs.join(' · ');
      this.#prodSheetPre.hidden = pr.productionSheetMarkdown.length === 0;
      this.#prodSheetPre.textContent = pr.productionSheetMarkdown;
    } else {
      this.#prodMetricsEl.hidden = this.#prodSheetPre.hidden = true;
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
    this.#tier1SourceLabel.textContent =
      studio.leatherNesting !== null
        ? `Active 2D Source: Nested Hide (${studio.leatherNesting.hideName})`
        : studio.leatherPattern !== null
          ? `Active 2D Source: ${studio.leatherPattern.title}`
          : studio.unrollResult !== null
            ? `Active 2D Source: Unroll ${studio.unrollResult.surfacePreset}`
            : 'Active 2D Source: Default Bifold Wallet (LG-2)';
    this.#setError(this.#tier1ErrorEl, studio.exportError);

    for (const btn of [
      this.#tier1ExportSvgBtn,
      this.#tier1ExportDxfBtn,
      this.#tier1ExportClickerBtn,
      this.#tier1ExportTiledBtn,
      this.#tier1ExportStlBtn,
      this.#tier1Export3mfBtn,
      this.#tier1ExportSetupMdBtn,
      this.#tier1ExportSetupJsonBtn,
      this.#tier1ExportHpglBtn,
      this.#tier1BatchValidateBtn,
    ]) {
      btn.disabled = disableActions;
    }
    this.#batchExportRunBtn.disabled = disableActions || configRows.length === 0;
    if (studio.lastBatchConfigExport != null) {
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
      const audit = studio.lastDxfExport.dxfAudit;
      const totalEnts = audit !== undefined ? Object.values(audit.entityCounts).reduce((a, b) => a + b, 0) : 0;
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
      this.#renderPressChecks(this.#tier1ClickerPresses, r.pressChecks, studio.metadata, false);
    }
    if (studio.lastTiledExport?.tiledSummary !== undefined) {
      const t = studio.lastTiledExport.tiledSummary;
      this.#tier1TiledStatus.textContent = `Tiled PASS: ${String(t.tileCount)} tiles on ${String(t.bedWidthMm)}×${String(t.bedHeightMm)} mm bed (${String(t.registrationMarkCount)} reg. marks)`;
      this.#tier1TiledStatus.dataset['state'] = 'valid';
    }
    if (studio.last3DExport !== null) {
      const e3 = studio.last3DExport;
      const warnSuffix = e3.warnings !== undefined && e3.warnings.length > 0 ? ` · Note: ${e3.warnings.join('; ')}` : '';
      this.#tier13dStatus.textContent = `3D PASS: ${e3.filename} — ${e3.summary} (${String(e3.bytes)} B)${warnSuffix}`;
      this.#tier13dStatus.dataset['state'] = 'valid';
      if (e3.machineMode !== undefined) this.#tier13dStatus.dataset['machineMode'] = e3.machineMode;
      if (e3.droHoleCount !== undefined) this.#tier13dStatus.dataset['droHoleCount'] = String(e3.droHoleCount);
    }
    if (this.#lastDisplayUnit !== wb.displayUnit) {
      this.#lastDisplayUnit = wb.displayUnit;
      this.#syncSpecialtyInputsForUnit(wb.displayUnit);
      this.#syncProductionInputsForUnit(wb.displayUnit);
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
    if (this.#compMaterialSel.value !== 'none') this.#syncCompSuggestionBanner();
    if (studio.lastHpglExport != null) {
      const h = studio.lastHpglExport;
      const hs = h.hpglSummary;
      const warnSuffix = hs !== undefined && hs.warningCodes.length > 0 ? ` · Warnings: ${hs.warningCodes.join(', ')}` : '';
      this.#tier1HpglStatus.textContent = `HPGL PASS (${String(hs?.unitsPerMm ?? 40)} plu/mm): ${h.filename} (${String(h.bytes)} B, ${String(hs?.penCount ?? 0)} pens, ${String(hs?.strokeCount ?? 0)} strokes, ${String(hs?.backPlotErrors ?? 0)} err)${warnSuffix}`;
      this.#tier1HpglStatus.dataset['state'] = hs !== undefined && hs.backPlotErrors === 0 ? 'valid' : 'error';
      this.#tier1HpglStatus.dataset['warningCodes'] = hs?.warningCodes.join(',') ?? '';
    }
    if (studio.lastBatchReport != null) {
      const r = studio.lastBatchReport.report;
      this.#tier1BatchStatus.dataset['tonnageStatus'] = r.tonnageStatus;
      this.#tier1BatchStatus.dataset['bedStatus'] = r.bedStatus;
      this.#tier1BatchStatus.dataset['state'] = r.ok ? 'valid' : 'error';
      const tonText =
        r.tonnageStatus === 'unknown_factor'
          ? 'Tonnage: unknown_factor (Zero-Fabrication)'
          : `Required: ${r.requiredTons?.toFixed(2) ?? '?'}T (${r.tonnageStatus})`;
      this.#tier1BatchStatus.textContent = `Batch (${String(r.documentCount)} dies, ${String(r.closedContourCount)} closed): Rule ${r.totalRuleLengthMm.toFixed(1)} mm (${r.totalRuleLengthIn.toFixed(2)} in) · Bed: ${r.bedStatus} · ${tonText}`;
      this.#renderPressChecks(this.#tier1BatchPresses, r.pressChecks, studio.metadata, true);
    }
  }

  #syncSpecialtyInputsForUnit(unit: DisplayUnit): void {
    const uSuffix = displayUnitSuffix(unit);
    const fmt = (mm: number): string => formatDisplayLengthValue(mm, unit, 'specialty');
    const mode = this.#specialtyModeSelect.value as SpecialtyLeatherConstructionMode;
    const isBraid = mode === 'mystery-braid-strap';
    const paramBase = (SPECIALTY_DEFAULTS[mode] ?? SPECIALTY_DEFAULTS['bombe-strap'])[3];
    this.#specialtyBombeProfileRow.hidden = mode !== 'bombe-strap';
    this.#specialtyLenLbl.textContent = `Len (${uSuffix})`;
    this.#specialtyWidthLbl.textContent = `W (${uSuffix})`;
    this.#specialtyPitchLbl.textContent = `Pitch (${uSuffix})`;
    this.#specialtyParamALbl.textContent = isBraid ? paramBase : `${paramBase} (${uSuffix})`;
    this.#specialtyLengthInput.value = fmt(this.#specialtyLengthMm);
    this.#specialtyWidthInput.value = fmt(this.#specialtyWidthMm);
    this.#specialtyParamAInput.value = isBraid
      ? String(Math.round(this.#specialtyParamAVal))
      : fmt(this.#specialtyParamAVal);
    this.#specialtyPitchInput.value = fmt(this.#specialtyPitchMm);
  }

  #syncProductionInputsForUnit(unit: DisplayUnit): void {
    this.#prodStackLbl.textContent = `Stack (${displayUnitSuffix(unit)})`;
    this.#prodStackInput.value = formatDisplayLengthValue(this.#prodRawStackMm, unit, 'specialty');
  }

  #syncTemplateVisibility(kind: LeatherStudioTemplateKind): void {
    this.#beltOptionsRow.hidden = kind !== 'belt';
    this.#beltFinishRow.hidden = kind !== 'belt';
    this.#walletOptionsRow.hidden = kind !== 'wallet';
    this.#strapOptionsRow.hidden = kind !== 'watch-strap';
    this.#gussetOptionsRow.hidden = kind !== 'gusset';
    const isSpec = kind === 'specialty-multi-ply';
    this.#specialtyControlsBox.hidden = !isSpec;
    if (isSpec) {
      this.#syncSpecialtyInputsForUnit(this.#lastDisplayUnit);
    } else {
      this.#specialtyMetricsEl.hidden = true;
      this.#specialtyCutListPre.hidden = true;
    }
    const isProd = kind === 'production-grading-lacing';
    this.#productionControlsBox.hidden = !isProd;
    if (isProd) {
      this.#syncProductionInputsForUnit(this.#lastDisplayUnit);
    } else {
      this.#prodMetricsEl.hidden = true;
      this.#prodSheetPre.hidden = true;
    }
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
