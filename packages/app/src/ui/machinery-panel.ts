/**
 * Hidden-by-default 3-tab Machinery Workbench Panel:
 *  1. `Mates & Clash` — SE(3) 19-mate solver + 3-stage exact B-Rep interference
 *  2. `Sheet Metal` — Live 3D bent solid + 1:1 flat-pattern SVG/DXF + Test 5 K-factor calibration
 *  3. `HLR 2D Drawing` — Analytic orthographic HLR preview + DXF/SVG + Bridgeport DRO package
 *
 * Strictly zero runtime imports from `@sjcad/{interchange,leather,horology,assembly,cam}` or
 * `@sjcad/kernel` root barrel (`P-18` Single-Side Worker Import Guard).
 */

import type { SheetMetalMaterialPresetId } from '@sjcad/kernel';
import { fromCanonicalMm, toCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import type {
  DrawingDisplayUnit,
  DrawingSheetFormatId,
  GdtCharacteristicId,
  GdtMaterialModifier,
  MultiSheetDrawingMode,
  ProjectionAngleConvention,
  StandardViewName,
} from '@sjcad/interchange';
import type { CalibrationSourceTag } from '../persistence/shop-calibration-store.js';
import { createEl } from './dom.js';
import {
  createActionButton,
  createBadge,
  createCatalogSelectField,
  createDataTable,
  createDivRow,
  createDrawerHeader,
  createFieldGroup,
  createHintText,
  createMachCheckLabel,
  createMachFieldLabel,
  createNumberField,
  createPanelSection,
  createStatusBanner,
  createStatusLine,
  createStudioRow,
  createTableRow,
  createTabStrip,
  createTextField,
  formatByteCount,
} from './panel-helpers.js';
import type {
  AssemblyInterferencePayload,
  AssemblyMateSolvePayload,
  AssemblyMateSummaryInput,
  AssemblyPresetId,
  AssemblyScenePayload,
  DrawingSectionAxis,
  HlrPackageExportFormat,
  HlrPackageExportPayload,
  HlrPreviewPayload,
  HlrPreviewRequestParams,
  HlrSourceKind,
  QuickAddMateKind,
  SheetMetalBendRowPayload,
  SheetMetalFlatExportPayload,
  SheetMetalPresetId,
  SheetMetalPreviewPayload,
  SheetMetalPreviewRequestParams,
  TechnicalDrawingRequestParams,
} from '../worker/protocol.js';

export type MachineryTab = 'mates-clash' | 'sheet-metal' | 'hlr';

export const TEST5_REFERENCE_BADGE_TEXT =
  'Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5';
export const TEST5_CALIBRATED_BADGE_TEXT = 'Owner-Calibrated K-Factor (Test 5)';

export interface MachineryPanelCallbacks {
  readonly onClose: () => void;
  readonly onSelectTab: (tab: MachineryTab) => void;
  readonly onLoadAssembly: (presetId: AssemblyPresetId) => void;
  readonly onClearAssembly: () => void;
  readonly onSolveMates: (mates?: readonly AssemblyMateSummaryInput[]) => void;
  readonly onRunInterference: (options: {
    readonly clearanceLimitMm: number;
    readonly seedDemoClash: boolean;
  }) => void;
  readonly onHighlightClashInstance: (pathKey: string | null) => void;
  readonly onBuildSheetMetal: (params: SheetMetalPreviewRequestParams) => void;
  readonly onClearSheetMetal: () => void;
  readonly onExportSheetMetalFlat: (format: 'svg' | 'dxf') => void;
  readonly onGenerateHlr: (params: HlrPreviewRequestParams) => void;
  readonly onExportHlrOrPackage: (
    format: HlrPackageExportFormat,
    params: HlrPreviewRequestParams,
  ) => void;
  readonly onClearPmi3D?: () => void;
  readonly onTogglePmi3DDatums?: (show: boolean) => void;
}

export interface MachineryRuntimeState {
  readonly open: boolean;
  readonly activeTab: MachineryTab;
  readonly busy: boolean;
  readonly error: string | null;
  readonly presetId: AssemblyPresetId;
  readonly assemblyScene: AssemblyScenePayload | null;
  readonly mates: readonly AssemblyMateSummaryInput[];
  readonly mateResult: AssemblyMateSolvePayload | null;
  readonly interferenceResult: AssemblyInterferencePayload | null;
  readonly highlightedPathKey: string | null;
  readonly sheetMetalPreview: SheetMetalPreviewPayload | null;
  readonly lastSheetMetalExport: SheetMetalFlatExportPayload | null;
  readonly hlrPreview: HlrPreviewPayload | null;
  readonly lastHlrExport: HlrPackageExportPayload | null;
  readonly selectedPmiCalloutId?: string | null | undefined;
  readonly displayUnit?: DisplayUnit | undefined;
  readonly calibratedAlloyKFactors?:
    | Readonly<Record<string, { readonly kFactor: number; readonly sourceTag: CalibrationSourceTag }>>
    | undefined;
}

function unitSuffix(u: DisplayUnit): string {
  return u === 'um' ? 'µm' : u;
}

function fmtUnitVal(mm: number, u: DisplayUnit): string {
  const dec = u === 'in' ? 4 : u === 'um' ? 1 : 4;
  return String(Number(fromCanonicalMm(mm, u).toFixed(dec)));
}

function fmtGdtTolVal(mm: number, u: DisplayUnit): string {
  const dec = u === 'in' ? 6 : u === 'um' ? 2 : 4;
  return String(Number(fromCanonicalMm(mm, u).toFixed(dec)));
}

/** Pure parser for optional Test 5 K-factor override input `(0.05, 0.95]` (Node-testable). */
export function parseKFactorOverrideInput(
  raw: string,
): { readonly ok: true; readonly kFactor: number | undefined } | { readonly ok: false; readonly error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return { ok: true, kFactor: undefined };
  const val = Number(trimmed);
  if (!Number.isFinite(val) || val <= 0.05 || val > 0.95) {
    return { ok: false, error: 'K-factor override must be in (0.05, 0.95].' };
  }
  return { ok: true, kFactor: val };
}

/** Pure preset defaults for Sheet Metal tab (Node-testable). */
export function getSheetMetalPresetDefaults(preset: SheetMetalPresetId): {
  readonly thicknessMm: number;
  readonly insideBendRadiusMm: number;
  readonly bendAngleDeg: number;
  readonly flangeLengthMm: number;
} {
  switch (preset) {
    case 'l-bracket':
      return { thicknessMm: 2, insideBendRadiusMm: 2, bendAngleDeg: 90, flangeLengthMm: 45 };
    case 'u-channel':
      return { thicknessMm: 2, insideBendRadiusMm: 2, bendAngleDeg: 90, flangeLengthMm: 40 };
    case 'mg1-hopper':
      return { thicknessMm: 2, insideBendRadiusMm: 2, bendAngleDeg: 65, flangeLengthMm: 70 };
  }
}

/** Return the Test 5 reference-default warning text unless a valid shop-measured K-factor is active. */
export function getSheetMetalMaterialWarning(
  _materialPresetId: SheetMetalMaterialPresetId,
  kFactorOverride?: number | null,
  profileCalibratedKFactor?: number | null,
): string | null {
  if (
    kFactorOverride !== undefined &&
    kFactorOverride !== null &&
    Number.isFinite(kFactorOverride) &&
    kFactorOverride > 0.05 &&
    kFactorOverride <= 0.95
  ) {
    return null;
  }
  if (
    profileCalibratedKFactor !== undefined &&
    profileCalibratedKFactor !== null &&
    Number.isFinite(profileCalibratedKFactor) &&
    profileCalibratedKFactor > 0.05 &&
    profileCalibratedKFactor <= 0.95
  ) {
    return null;
  }
  return TEST5_REFERENCE_BADGE_TEXT;
}

/** Pure formatter for mate solve status readout (Node-testable). */
export function formatMateSolveSummary(res: AssemblyMateSolvePayload): string {
  const lin = res.maxLinearResidualMm.toExponential(2);
  const ang = res.maxAngularResidualRad.toExponential(2);
  const parts = [
    `${res.status.toUpperCase()} (${String(res.iterations)} iters)`,
    `lin ${lin} mm`,
    `ang ${ang} rad`,
    `DOF ${String(res.remainingDof)}`,
  ];
  if (res.redundantMateIds.length > 0) {
    parts.push(`redundant: ${res.redundantMateIds.join(', ')}`);
  }
  if (res.minimalConflictingMateIds.length > 0) {
    parts.push(`IIS conflicts: ${res.minimalConflictingMateIds.join(', ')}`);
  }
  return parts.join(' · ');
}

/** Pure formatter for exact B-Rep interference summary (Node-testable). */
export function formatInterferenceSummary(res: AssemblyInterferencePayload): string {
  const minClr =
    res.minClearanceMm !== null ? `${res.minClearanceMm.toFixed(3)} mm` : 'n/a';
  return (
    `Checked ${String(res.checkedPairs)} / Culled ${String(res.culledPairs)} pairs · ` +
    `${String(res.interferenceCount)} clash · ${String(res.tangentContactCount)} tangent · ` +
    `${String(res.clearanceViolationCount)} clr viol · minClr ${minClr}`
  );
}

/** Pure formatter for a single sheet-metal bend row (Node-testable). */
export function formatSheetMetalBendRow(row: SheetMetalBendRowPayload): string {
  return `${row.bendId}: ${row.direction.toUpperCase()} ${row.angleDeg.toFixed(1)}° · BA ${row.bendAllowanceMm.toFixed(2)} · OSSB ${row.ossbMm.toFixed(2)} · BD ${row.bendDeductionMm.toFixed(2)} mm`;
}

/** Pure validator for HLR view selection (Node-testable). */
export function validateHlrViewSelection(
  views: readonly StandardViewName[],
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (views.length === 0) {
    return {
      ok: false,
      error: 'Select at least one orthographic or isometric view before generating HLR.',
    };
  }
  return { ok: true };
}

/** Pure validator for Dimensioned 2D Technical Drawing Sheet (D-02) draft parameters (Node-testable). */
export function validateTechnicalDrawingDraft(
  draft: TechnicalDrawingRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (draft.scale !== 'auto' && (!Number.isFinite(draft.scale) || draft.scale <= 0)) {
    return { ok: false, error: 'Drawing scale must be Auto or a positive finite ratio.' };
  }
  if (draft.sectionEnabled && !Number.isFinite(draft.sectionOffsetMm)) {
    return { ok: false, error: 'Section A-A plane offset must be a finite length.' };
  }
  if (draft.detailEnabled) {
    if (!Number.isFinite(draft.detailCenterXMm) || !Number.isFinite(draft.detailCenterYMm)) {
      return { ok: false, error: 'Detail B center coordinates must be finite lengths.' };
    }
    if (!Number.isFinite(draft.detailRadiusMm) || draft.detailRadiusMm <= 0) {
      return { ok: false, error: 'Detail B clip radius must be a positive finite length.' };
    }
    if (!Number.isFinite(draft.detailScaleMultiplier) || draft.detailScaleMultiplier <= 0) {
      return { ok: false, error: 'Detail B magnification must be a positive factor.' };
    }
  }
  if (draft.title.trim().length === 0 || draft.partNumber.trim().length === 0) {
    return { ok: false, error: 'Title block Title and Part # must be non-empty.' };
  }
  if (
    draft.gdtEnabled === true &&
    draft.gdtToleranceMm !== undefined &&
    (!Number.isFinite(draft.gdtToleranceMm) || draft.gdtToleranceMm <= 0)
  ) {
    return { ok: false, error: 'GD&T tolerance must be a positive finite length.' };
  }
  if (draft.pmi3d?.enabled === true) {
    const p = draft.pmi3d;
    if (!Number.isFinite(p.lslMm) || !Number.isFinite(p.uslMm) || p.lslMm >= p.uslMm) {
      return { ok: false, error: '3D PMI stack-up LSL must be strictly less than USL.' };
    }
    if (p.fosActualMm !== undefined && (!Number.isFinite(p.fosActualMm) || p.fosActualMm <= 0)) {
      return { ok: false, error: 'Actual feature size must be a positive finite length.' };
    }
  }
  return { ok: true };
}

/** Pure formatter for HLR multi-view or D-02 dimensioned drawing summary (Node-testable). */
export function formatHlrSummary(res: HlrPreviewPayload): string {
  if (res.drawingMeta !== undefined) {
    const m = res.drawingMeta;
    if (m.sheetCount !== undefined && m.sheetCount > 0) {
      return `${m.sheetFormat} (${m.scaleLabel}, ${m.displayUnit}) · Sheet ${String((m.previewSheetIndex ?? 0) + 1)}/${String(m.sheetCount)} · ${String(m.gdtFrameCount ?? 0)} GD&T · ${String(m.droHoleCount ?? 0)} DRO · ${String(m.bomRowCount)} BOM`;
    }
    return `${m.sheetFormat} (${m.scaleLabel}, ${m.displayUnit}) · ${String(m.viewCount)} views · ${String(m.dimensionCount)} dims · ${String(m.sectionHatchLineCount)} hatch · ${String(m.bomRowCount)} BOM`;
  }
  const perView = res.views
    .map((v) => `${v.view.toUpperCase()}(${String(v.visibleEdgeCount)}v/${String(v.hiddenEdgeCount)}h)`)
    .join(' · ');
  return `${res.convention} · ${res.bounds2D.widthMm.toFixed(1)}×${res.bounds2D.heightMm.toFixed(1)} mm · ${perView}`;
}

function mountInlineSvg(container: HTMLElement, svgText: string): void {
  container.replaceChildren();
  const parsed = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const root = parsed.documentElement;
  if (root.tagName.toLowerCase() === 'svg') {
    root.removeAttribute('width');
    root.removeAttribute('height');
    root.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    container.append(document.importNode(root, true));
  }
}

export class MachineryPanel {
  readonly element: HTMLElement;
  readonly #callbacks: MachineryPanelCallbacks;
  readonly #errorEl: HTMLDivElement;
  readonly #tabStrip: ReturnType<typeof createTabStrip<MachineryTab>>;
  readonly #matesPane: HTMLDivElement;
  readonly #sheetMetalPane: HTMLDivElement;
  readonly #hlrPane: HTMLDivElement;

  // Tab 1: Mates & Clash
  readonly #asmPresetSelect: HTMLSelectElement;
  readonly #asmLoadBtn: HTMLButtonElement;
  readonly #asmClearBtn: HTMLButtonElement;
  readonly #mateListEl: HTMLDivElement;
  readonly #quickMateKindSelect: HTMLSelectElement;
  readonly #quickMateValueInput: HTMLInputElement;
  readonly #addMateBtn: HTMLButtonElement;
  readonly #solveMatesBtn: HTMLButtonElement;
  readonly #mateStatusEl: HTMLDivElement;
  readonly #clearanceLabelEl: HTMLSpanElement;
  readonly #clearanceInput: HTMLInputElement;
  readonly #seedClashCheckbox: HTMLInputElement;
  readonly #runInterferenceBtn: HTMLButtonElement;
  readonly #interferenceStatusEl: HTMLDivElement;
  readonly #clashListEl: HTMLDivElement;

  // Tab 2: Sheet Metal
  readonly #smPresetSelect: HTMLSelectElement;
  readonly #smMaterialSelect: HTMLSelectElement;
  readonly #smRefBadgeEl: HTMLDivElement;
  readonly #smThicknessLbl: HTMLLabelElement;
  readonly #smRadiusLbl: HTMLLabelElement;
  readonly #smFlangeLenLbl: HTMLLabelElement;
  readonly #smThicknessInput: HTMLInputElement;
  readonly #smRadiusInput: HTMLInputElement;
  readonly #smAngleInput: HTMLInputElement;
  readonly #smFlangeLenInput: HTMLInputElement;
  readonly #smKFactorInput: HTMLInputElement;
  readonly #smBuildBtn: HTMLButtonElement;
  readonly #smClearBtn: HTMLButtonElement;
  readonly #smStatusEl: HTMLDivElement;
  readonly #smSvgEl: HTMLDivElement;
  readonly #smBendBodyEl: HTMLTableSectionElement;
  readonly #smDfmListEl: HTMLDivElement;
  readonly #smExportSvgBtn: HTMLButtonElement;
  readonly #smExportDxfBtn: HTMLButtonElement;
  readonly #smExportStatusEl: HTMLDivElement;

  // Tab 3: HLR 2D Drawing
  readonly #hlrSourceSelect: HTMLSelectElement;
  readonly #hlrConventionSelect: HTMLSelectElement;
  readonly #hlrViewCheckboxes: Readonly<Record<'front' | 'top' | 'right' | 'iso', HTMLInputElement>>;
  readonly #hlrHiddenCheckbox: HTMLInputElement;
  readonly #hlrGenerateBtn: HTMLButtonElement;
  readonly #hlrStatusEl: HTMLDivElement;
  readonly #hlrSvgEl: HTMLDivElement;
  readonly #hlrExportDxfBtn: HTMLButtonElement;
  readonly #hlrExportSvgBtn: HTMLButtonElement;
  readonly #hlrExportPkgBtn: HTMLButtonElement;
  readonly #hlrExportStatusEl: HTMLDivElement;
  // Tab 3 D-02 Dimensioned Technical Drawing Sheet controls (collapsed <details> by default)
  readonly #d02FormatSelect: HTMLSelectElement;
  readonly #d02ScaleSelect: HTMLSelectElement;
  readonly #d02AutoDimsCb: HTMLInputElement;
  readonly #d02SectionCb: HTMLInputElement;
  readonly #d02SectionAxisSelect: HTMLSelectElement;
  readonly #d02SectionOffsetLbl: HTMLLabelElement;
  readonly #d02SectionOffsetInput: HTMLInputElement;
  readonly #d02DetailCb: HTMLInputElement;
  readonly #d02DetailScaleSelect: HTMLSelectElement;
  readonly #d02DetailCxLbl: HTMLLabelElement;
  readonly #d02DetailCxInput: HTMLInputElement;
  readonly #d02DetailCyLbl: HTMLLabelElement;
  readonly #d02DetailCyInput: HTMLInputElement;
  readonly #d02DetailRadiusLbl: HTMLLabelElement;
  readonly #d02DetailRadiusInput: HTMLInputElement;
  readonly #d02TitleInput: HTMLInputElement;
  readonly #d02PartNumInput: HTMLInputElement;
  readonly #d02RevisionInput: HTMLInputElement;
  readonly #d02GenerateBtn: HTMLButtonElement;
  readonly #d02ExportPdfBtn: HTMLButtonElement;
  readonly #d02ExportSvgBtn: HTMLButtonElement;
  readonly #d02ExportDxfBtn: HTMLButtonElement;
  // Tab 3 D-02 Phase 2 GD&T / Multi-Sheet PDF / DRO Hole Table controls (collapsed sibling <details>)
  readonly #d02GdtEnabledCb: HTMLInputElement;
  readonly #d02DroTableEnabledCb: HTMLInputElement;
  readonly #d02GdtCharSelect: HTMLSelectElement;
  readonly #d02GdtModifierSelect: HTMLSelectElement;
  readonly #d02GdtTolLbl: HTMLLabelElement;
  readonly #d02GdtTolInput: HTMLInputElement;
  readonly #d02SheetModeSelect: HTMLSelectElement;
  readonly #d02PreviewSheetSelect: HTMLSelectElement;
  readonly #d02GdtGenerateBtn: HTMLButtonElement;
  readonly #d02GdtExportPdfBtn: HTMLButtonElement;
  readonly #d02ExportStepPmiBtn: HTMLButtonElement;
  readonly #d02GdtStatusEl: HTMLSpanElement;
  // Tab 3 Option C 3D PMI + H-04 Stack-Up contextual controls ([hidden] unless sheet mode === 'mbd-3d-pmi')
  readonly #pmiControlsEl: HTMLDivElement;
  readonly #pmiGapAxisSelect: HTMLSelectElement;
  readonly #pmiLslLbl: HTMLLabelElement;
  readonly #pmiLslInput: HTMLInputElement;
  readonly #pmiUslLbl: HTMLLabelElement;
  readonly #pmiUslInput: HTMLInputElement;
  readonly #pmiFosActualLbl: HTMLLabelElement;
  readonly #pmiFosActualInput: HTMLInputElement;
  readonly #pmiShowDatumsCb: HTMLInputElement;
  readonly #pmiShowBtn: HTMLButtonElement;
  readonly #pmiClearBtn: HTMLButtonElement;
  readonly #pmiStackStatusEl: HTMLDivElement;
  readonly #pmiContributorsListEl: HTMLDivElement;

  #displayUnit: DisplayUnit = 'mm';
  #clearanceMm = 0;
  #quickMateVal = 15;
  #smThicknessMm = 2;
  #smRadiusMm = 2;
  #smFlangeLenMm = 45;
  #d02SectionOffsetMm = 0;
  #d02DetailCxMm = 0;
  #d02DetailCyMm = 0;
  #d02DetailRadiusMm = 15;
  #d02GdtTolMm = 0.025;
  #pmiLslMm = 39.9;
  #pmiUslMm = 40.1;
  #pmiFosActualMm = 10.01;
  #lastMultiSheetCount = 0;
  #lastPmiStackSig = '';
  #calibratedAlloyKFactors:
    | Readonly<Record<string, { readonly kFactor: number; readonly sourceTag: CalibrationSourceTag }>>
    | undefined;

  #localMates: AssemblyMateSummaryInput[] = [];
  #quickMateSeq = 1;
  #lastMateRenderSig = '';
  #lastClashRenderSig = '';
  #lastSmSvgSig = '';
  #lastHlrSvgSig = '';

  constructor(callbacks: MachineryPanelCallbacks) {
    this.#callbacks = callbacks;

    const header = createDrawerHeader(
      'MACHINERY WORKBENCH',
      'mach-close-btn',
      'Close Machinery Workbench (Esc)',
      () => callbacks.onClose(),
    );

    this.#errorEl = createStatusBanner('mach-error');

    this.#tabStrip = createTabStrip<MachineryTab>(
      [
        { id: 'mates-clash', label: 'Mates & Clash', testId: 'mach-tab-mates-clash' },
        { id: 'sheet-metal', label: 'Sheet Metal', testId: 'mach-tab-sheet-metal' },
        { id: 'hlr', label: 'HLR 2D Drawing', testId: 'mach-tab-hlr' },
      ],
      (tab) => callbacks.onSelectTab(tab),
      'Machinery Workbench Tabs',
    );

    const bindLen = (input: HTMLInputElement, setMm: (mm: number) => void): void => {
      const sync = (): void => {
        const raw = Number(input.value);
        setMm(input.value.trim().length > 0 && Number.isFinite(raw) ? toCanonicalMm(raw, this.#displayUnit) : Number.NaN);
      };
      input.addEventListener('input', sync);
      input.addEventListener('change', sync);
    };

    const makeViewCb = (view: StandardViewName): HTMLInputElement => {
      const cb = createEl('input', { testId: `mach-hlr-view-${view}`, attrs: { type: 'checkbox' } });
      cb.checked = true;
      return cb;
    };
    const sel = <T extends string = string>(
      testId: string,
      ariaLabel: string,
      defaultValue: T,
      onChange?: (value: T) => void,
    ) => createCatalogSelectField<T>({ testId, ariaLabel, defaultValue, onChange });

    // ===== TAB 1: MATES & CLASH =====
    this.#asmPresetSelect = sel<AssemblyPresetId>('mach-asm-preset', 'Machinery Assembly Preset', 'gearbox-subassembly');
    this.#asmLoadBtn = createActionButton('Load Assembly', 'mach-asm-load-btn', () => callbacks.onLoadAssembly(this.#asmPresetSelect.value as AssemblyPresetId), 'studio-btn studio-btn-accent');
    this.#asmClearBtn = createActionButton('Clear', 'mach-asm-clear-btn', () => callbacks.onClearAssembly());

    this.#mateListEl = createFieldGroup('mach-list', 'mach-mate-list');
    this.#quickMateKindSelect = sel<QuickAddMateKind>('mach-quick-mate-kind', 'Quick-Add Mate Kind', 'coincident');
    this.#quickMateValueInput = createNumberField({
      testId: 'mach-quick-mate-value',
      ariaLabel: 'Mate Parameter Value',
      value: 15,
      step: '1',
      className: 'studio-input mach-num-sm',
    });
    const syncQuickVal = (): void => {
      const raw = Number(this.#quickMateValueInput.value);
      const kind = this.#quickMateKindSelect.value as QuickAddMateKind;
      this.#quickMateVal = !Number.isFinite(raw) ? Number.NaN : kind === 'distance' || kind === 'limits' ? toCanonicalMm(raw, this.#displayUnit) : raw;
    };
    this.#quickMateValueInput.addEventListener('input', syncQuickVal);
    this.#quickMateValueInput.addEventListener('change', syncQuickVal);

    this.#addMateBtn = createActionButton('+ Mate', 'mach-add-mate-btn', () => this.#handleAddQuickMate());
    this.#solveMatesBtn = createActionButton(
      'Solve Mates (SE3)',
      'mach-solve-mates-btn',
      () => callbacks.onSolveMates(this.#localMates.length > 0 ? this.#localMates : undefined),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#mateStatusEl = createStatusLine('mach-mate-status', 'Load an assembly and click Solve Mates (SE3).');

    this.#clearanceLabelEl = createBadge('Clearance (mm)', 'studio-hint-text');
    this.#clearanceInput = createNumberField({
      testId: 'mach-clearance-input',
      ariaLabel: 'Clearance Limit',
      value: 0,
      min: '0',
      step: '0.5',
      className: 'studio-input mach-num-sm',
    });
    bindLen(this.#clearanceInput, (mm) => { this.#clearanceMm = mm; });
    this.#seedClashCheckbox = createEl('input', { testId: 'mach-seed-clash-checkbox', attrs: { type: 'checkbox' } });
    this.#runInterferenceBtn = createActionButton(
      'Run Exact B-Rep Clash Check',
      'mach-run-interference-btn',
      () => callbacks.onRunInterference({ clearanceLimitMm: this.#clearanceMm, seedDemoClash: this.#seedClashCheckbox.checked }),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#interferenceStatusEl = createStatusLine('mach-interference-status', 'SAP broad-phase + lazy OCCT distance + exact Common overlap volume.');
    this.#clashListEl = createFieldGroup('mach-list', 'mach-clash-list');

    this.#matesPane = createFieldGroup(
      'mach-pane',
      'mach-mates-clash-pane',
      createPanelSection('ASSEMBLY SESSION', createStudioRow(this.#asmPresetSelect, this.#asmLoadBtn, this.#asmClearBtn)),
      createPanelSection(
        '3D MATES & SE(3) SOLVER',
        this.#mateListEl,
        createStudioRow(this.#quickMateKindSelect, this.#quickMateValueInput, this.#addMateBtn),
        createStudioRow(this.#solveMatesBtn),
        this.#mateStatusEl,
      ),
      createPanelSection(
        'EXACT B-REP INTERFERENCE (A-05)',
        createStudioRow(this.#clearanceLabelEl, this.#clearanceInput, createMachCheckLabel(this.#seedClashCheckbox, 'Seed Clash Demo')),
        createStudioRow(this.#runInterferenceBtn),
        this.#interferenceStatusEl,
        this.#clashListEl,
      ),
    );

    // ===== TAB 2: SHEET METAL =====
    this.#smPresetSelect = sel<SheetMetalPresetId>('mach-sm-preset', 'Sheet Metal Preset', 'l-bracket', (preset) => {
      const d = getSheetMetalPresetDefaults(preset);
      this.#smThicknessMm = d.thicknessMm;
      this.#smRadiusMm = d.insideBendRadiusMm;
      this.#smFlangeLenMm = d.flangeLengthMm;
      this.#smThicknessInput.value = fmtUnitVal(this.#smThicknessMm, this.#displayUnit);
      this.#smRadiusInput.value = fmtUnitVal(this.#smRadiusMm, this.#displayUnit);
      this.#smAngleInput.value = String(d.bendAngleDeg);
      this.#smFlangeLenInput.value = fmtUnitVal(this.#smFlangeLenMm, this.#displayUnit);
    });
    this.#smMaterialSelect = sel<SheetMetalMaterialPresetId>('mach-sm-material', 'Sheet Metal Alloy Preset', 'mild_steel_crs', () =>
      this.#updateMaterialBadge(),
    );
    this.#smRefBadgeEl = createEl('div', {
      className: 'studio-badge-warn',
      text: TEST5_REFERENCE_BADGE_TEXT,
      testId: 'mach-sm-ref-badge',
      dataset: { calibrated: 'false' },
    });

    const makeNumInput = (testId: string, ariaLabel: string, value: number, step: string) =>
      createNumberField({ testId, ariaLabel, value, step, className: 'studio-input mach-num-sm' });
    this.#smThicknessInput = makeNumInput('mach-sm-thickness', 'Thickness', 2, '0.5');
    this.#smRadiusInput = makeNumInput('mach-sm-radius', 'Inside Bend Radius', 2, '0.5');
    this.#smAngleInput = makeNumInput('mach-sm-angle', 'Bend Angle (deg)', 90, '5');
    this.#smFlangeLenInput = makeNumInput('mach-sm-flange-len', 'Flange Length', 45, '5');
    this.#smKFactorInput = createEl('input', {
      className: 'studio-input mach-num-sm',
      testId: 'mach-sm-kfactor-override',
      attrs: { type: 'number', step: '0.01', min: '0.05', max: '0.95', placeholder: 'Auto (preset K)', 'aria-label': 'K-Factor Override (Test 5)' },
    });
    this.#smKFactorInput.addEventListener('input', () => this.#updateMaterialBadge());
    this.#smKFactorInput.addEventListener('change', () => this.#updateMaterialBadge());

    bindLen(this.#smThicknessInput, (mm) => { this.#smThicknessMm = mm; });
    bindLen(this.#smRadiusInput, (mm) => { this.#smRadiusMm = mm; });
    bindLen(this.#smFlangeLenInput, (mm) => { this.#smFlangeLenMm = mm; });

    this.#smThicknessLbl = createMachFieldLabel('Thick (mm)', this.#smThicknessInput);
    this.#smRadiusLbl = createMachFieldLabel('Inside R', this.#smRadiusInput);
    this.#smFlangeLenLbl = createMachFieldLabel('Flange L', this.#smFlangeLenInput);

    this.#smBuildBtn = createActionButton(
      'Build 3D + Flat Pattern',
      'mach-sm-build-btn',
      () => {
        const materialPresetId = this.#smMaterialSelect.value as SheetMetalMaterialPresetId;
        const rawKf = this.#smKFactorInput.value.trim();
        const kFactorOverride = rawKf.length > 0 ? Number(rawKf) : (this.#getCalibratedProfileKFactor(materialPresetId) ?? undefined);
        callbacks.onBuildSheetMetal({
          preset: this.#smPresetSelect.value as SheetMetalPresetId,
          materialPresetId,
          thicknessMm: this.#smThicknessMm,
          insideBendRadiusMm: this.#smRadiusMm,
          bendAngleDeg: Number(this.#smAngleInput.value),
          flangeLengthMm: this.#smFlangeLenMm,
          ...(kFactorOverride !== undefined ? { kFactorOverride } : {}),
        });
      },
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#smClearBtn = createActionButton('Clear 3D', 'mach-sm-clear-btn', () => callbacks.onClearSheetMetal());

    this.#smStatusEl = createStatusLine('mach-sm-status', 'Configure sheet parameters and build 3D solid + 1:1 flat pattern.');
    this.#smSvgEl = createFieldGroup('mach-svg-preview', 'mach-sm-svg-preview');
    this.#smBendBodyEl = createEl('tbody');
    const bendTable = createDataTable(['Bend', 'Dir', 'Deg', 'BA', 'OSSB', 'BD'], this.#smBendBodyEl, 'asm-bom-table', 'mach-sm-bend-table');
    this.#smDfmListEl = createFieldGroup('mach-dfm-list', 'mach-sm-dfm-list');

    this.#smExportSvgBtn = createActionButton('Export Flat SVG', 'mach-sm-export-svg-btn', () => callbacks.onExportSheetMetalFlat('svg'), 'studio-btn studio-btn-accent studio-input-grow');
    this.#smExportDxfBtn = createActionButton('Export Flat DXF', 'mach-sm-export-dxf-btn', () => callbacks.onExportSheetMetalFlat('dxf'), 'studio-btn studio-input-grow');
    this.#smExportStatusEl = createHintText('', 'studio-hint-text', 'mach-sm-export-status');

    this.#sheetMetalPane = createFieldGroup(
      'mach-pane',
      'mach-sheet-metal-pane',
      createPanelSection(
        'SHEET METAL PRESET & ALLOY (U-07)',
        createStudioRow(this.#smPresetSelect, this.#smMaterialSelect),
        this.#smRefBadgeEl,
        createDivRow('mach-param-grid', this.#smThicknessLbl, this.#smRadiusLbl, createMachFieldLabel('Angle (°)', this.#smAngleInput), this.#smFlangeLenLbl),
        createStudioRow(createMachFieldLabel('K-Factor Override', this.#smKFactorInput)),
        createStudioRow(this.#smBuildBtn, this.#smClearBtn),
        this.#smStatusEl,
      ),
      createPanelSection(
        '1:1 FLAT PATTERN & BEND TABLE',
        this.#smSvgEl,
        bendTable,
        this.#smDfmListEl,
        createStudioRow(this.#smExportSvgBtn, this.#smExportDxfBtn),
        this.#smExportStatusEl,
      ),
    );
    this.#sheetMetalPane.hidden = true;

    // ===== TAB 3: HLR 2D DRAWING =====
    this.#hlrSourceSelect = sel<HlrSourceKind>('mach-hlr-source', 'HLR Source Solid', 'active-document');
    this.#hlrConventionSelect = sel<ProjectionAngleConvention>('mach-hlr-convention', 'Projection Angle Convention', 'third-angle');

    this.#hlrViewCheckboxes = {
      front: makeViewCb('front'),
      top: makeViewCb('top'),
      right: makeViewCb('right'),
      iso: makeViewCb('iso'),
    };
    this.#hlrHiddenCheckbox = createEl('input', { testId: 'mach-hlr-hidden-checkbox', attrs: { type: 'checkbox' } });
    this.#hlrHiddenCheckbox.checked = true;

    this.#hlrGenerateBtn = createActionButton('Generate Orthographic HLR', 'mach-hlr-generate-btn', () => callbacks.onGenerateHlr(this.#collectHlrParams()), 'studio-btn studio-btn-accent studio-input-grow');
    this.#hlrStatusEl = createStatusLine('mach-hlr-status', 'Select source and views to generate analytic 1:1 orthographic HLR.');
    this.#hlrSvgEl = createFieldGroup('mach-svg-preview mach-hlr-preview', 'mach-hlr-svg-preview');

    this.#hlrExportDxfBtn = createActionButton('Export HLR DXF', 'mach-hlr-export-dxf-btn', () => callbacks.onExportHlrOrPackage('hlr-dxf', this.#collectHlrParams()), 'studio-btn studio-input-grow');
    this.#hlrExportSvgBtn = createActionButton('Export HLR SVG', 'mach-hlr-export-svg-btn', () => callbacks.onExportHlrOrPackage('hlr-svg', this.#collectHlrParams()), 'studio-btn studio-input-grow');
    this.#hlrExportPkgBtn = createActionButton('Export Bridgeport DRO Setup Package', 'mach-hlr-export-package-btn', () => callbacks.onExportHlrOrPackage('machining-setup-package', this.#collectHlrParams()), 'studio-btn studio-btn-accent studio-input-grow');
    this.#hlrExportStatusEl = createHintText('', 'studio-hint-text', 'mach-hlr-export-status');

    // D-02 Dimensioned Technical Drawing Sheet controls inside collapsed <details>
    this.#d02FormatSelect = sel<DrawingSheetFormatId>('mach-d02-format', 'Drawing Sheet Format', 'ISO-A3');
    this.#d02ScaleSelect = sel<string>('mach-d02-scale', 'Base Sheet Scale', 'auto');
    this.#d02AutoDimsCb = createEl('input', { testId: 'mach-d02-auto-dims', attrs: { type: 'checkbox' } });
    this.#d02AutoDimsCb.checked = true;
    this.#d02SectionCb = createEl('input', { testId: 'mach-d02-section-enabled', attrs: { type: 'checkbox' } });
    this.#d02SectionAxisSelect = sel<DrawingSectionAxis>('mach-d02-section-axis', 'Section A-A Axis', 'Y');
    this.#d02SectionOffsetInput = createNumberField({ testId: 'mach-d02-section-offset', ariaLabel: 'Section A-A Offset', value: 0, step: '1' });
    this.#d02DetailCb = createEl('input', { testId: 'mach-d02-detail-enabled', attrs: { type: 'checkbox' } });
    this.#d02DetailScaleSelect = sel<string>('mach-d02-detail-scale', 'Detail Magnification (× base scale)', '2');
    this.#d02DetailCxInput = createNumberField({ testId: 'mach-d02-detail-cx', ariaLabel: 'Detail Center X', value: 0, step: '1' });
    this.#d02DetailCyInput = createNumberField({ testId: 'mach-d02-detail-cy', ariaLabel: 'Detail Center Y', value: 0, step: '1' });
    this.#d02DetailRadiusInput = createNumberField({ testId: 'mach-d02-detail-radius', ariaLabel: 'Detail Clip Radius', value: 15, min: '0.01', step: '1' });
    bindLen(this.#d02SectionOffsetInput, (mm) => { this.#d02SectionOffsetMm = mm; });
    bindLen(this.#d02DetailCxInput, (mm) => { this.#d02DetailCxMm = mm; });
    bindLen(this.#d02DetailCyInput, (mm) => { this.#d02DetailCyMm = mm; });
    bindLen(this.#d02DetailRadiusInput, (mm) => { this.#d02DetailRadiusMm = mm; });
    this.#d02SectionOffsetLbl = createMachFieldLabel('Offset (mm)', this.#d02SectionOffsetInput);
    this.#d02DetailCxLbl = createMachFieldLabel('Detail X (mm)', this.#d02DetailCxInput);
    this.#d02DetailCyLbl = createMachFieldLabel('Detail Y (mm)', this.#d02DetailCyInput);
    this.#d02DetailRadiusLbl = createMachFieldLabel('Detail R (mm)', this.#d02DetailRadiusInput);

    const tinyNum = (testId: string, ariaLabel: string, value: string, placeholder: string) =>
      createTextField({ testId, ariaLabel, value, placeholder });
    this.#d02TitleInput = tinyNum('mach-d02-title', 'Drawing Title', 'Machined Part', 'Drawing Title');
    this.#d02PartNumInput = tinyNum('mach-d02-part-number', 'Part Number', 'SJ-1001', 'Part #');
    this.#d02RevisionInput = tinyNum('mach-d02-revision', 'Revision', 'A', 'Rev');
    this.#d02GenerateBtn = createActionButton('Generate Drawing Sheet (D-02)', 'mach-d02-generate-btn', () => callbacks.onGenerateHlr(this.#collectHlrParams(true)), 'studio-btn studio-btn-accent studio-input-grow');
    this.#d02ExportPdfBtn = createActionButton('Export Drawing PDF (1:1)', 'mach-d02-export-pdf-btn', () => callbacks.onExportHlrOrPackage('drawing-pdf', this.#collectHlrParams(true)), 'studio-btn studio-btn-accent studio-input-grow');
    this.#d02ExportSvgBtn = createActionButton('Export Drawing SVG', 'mach-d02-export-svg-btn', () => callbacks.onExportHlrOrPackage('drawing-svg', this.#collectHlrParams(true)), 'studio-btn studio-input-grow');
    this.#d02ExportDxfBtn = createActionButton('Export Drawing DXF', 'mach-d02-export-dxf-btn', () => callbacks.onExportHlrOrPackage('drawing-dxf', this.#collectHlrParams(true)), 'studio-btn studio-input-grow');
    this.#d02ExportStepPmiBtn = createActionButton('Export STEP AP242 + PMI (X-04)', 'mach-d02-export-step-pmi-btn', () => callbacks.onExportHlrOrPackage('step-ap242-pmi', this.#collectHlrParams(true, true)), 'studio-btn studio-btn-accent studio-input-grow');

    const mkD02Details = (detailsId: string, summaryId: string, summaryText: string, ...bodyChildren: readonly (Node | string | null | undefined)[]) =>
      createEl(
        'details',
        { className: 'mach-d02-details', testId: detailsId },
        createEl('summary', { className: 'mach-d02-summary', text: summaryText, testId: summaryId }),
        createDivRow('mach-d02-body', ...bodyChildren),
      );
    const d02Details = mkD02Details(
      'mach-d02-details',
      'mach-d02-summary',
      'Dimensioned Technical Drawing Sheet (D-02 — PDF / SVG / DXF)',
      createStudioRow(this.#d02FormatSelect, this.#d02ScaleSelect),
      createDivRow(
        'mach-views-row',
        createMachCheckLabel(this.#d02AutoDimsCb, 'Auto Dimensions'),
        createMachCheckLabel(this.#d02SectionCb, 'Section A-A'),
        createMachCheckLabel(this.#d02DetailCb, 'Detail B'),
      ),
      createStudioRow(createMachFieldLabel('Section Axis', this.#d02SectionAxisSelect), this.#d02SectionOffsetLbl),
      createStudioRow(createMachFieldLabel('Detail Magnification (× base scale)', this.#d02DetailScaleSelect)),
      createStudioRow(this.#d02DetailCxLbl, this.#d02DetailCyLbl, this.#d02DetailRadiusLbl),
      createStudioRow(createMachFieldLabel('Title', this.#d02TitleInput), createMachFieldLabel('Part #', this.#d02PartNumInput), createMachFieldLabel('Rev', this.#d02RevisionInput)),
      createStudioRow(this.#d02GenerateBtn),
      createStudioRow(this.#d02ExportPdfBtn),
      createStudioRow(this.#d02ExportSvgBtn, this.#d02ExportDxfBtn),
      createStudioRow(this.#d02ExportStepPmiBtn),
    );

    // D-02 Phase 2 GD&T / Multi-Sheet PDF / DRO Hole Table controls inside collapsed sibling <details>
    this.#d02GdtEnabledCb = createEl('input', { testId: 'mach-d02-gdt-enabled', attrs: { type: 'checkbox' } });
    this.#d02DroTableEnabledCb = createEl('input', { testId: 'mach-d02-dro-table-enabled', attrs: { type: 'checkbox' } });
    this.#d02GdtCharSelect = sel<GdtCharacteristicId>('mach-d02-gdt-char', 'GD&T Geometric Characteristic', 'position');
    this.#d02GdtModifierSelect = sel<GdtMaterialModifier>('mach-d02-gdt-modifier', 'GD&T Material Condition Modifier', 'MMC');
    this.#d02GdtTolInput = createNumberField({ testId: 'mach-d02-gdt-tol', ariaLabel: 'GD&T Tolerance', value: 0.025, min: '0.0001', step: '0.005' });
    bindLen(this.#d02GdtTolInput, (mm) => { this.#d02GdtTolMm = mm; });
    this.#d02GdtTolLbl = createMachFieldLabel('Tol (mm)', this.#d02GdtTolInput);
    this.#d02SheetModeSelect = sel<string>('mach-d02-sheet-mode', 'Multi-Sheet Layout Mode', 'multi-sheet', () => {
      this.#pmiControlsEl.hidden = this.#d02SheetModeSelect.value !== 'mbd-3d-pmi';
    });
    this.#d02PreviewSheetSelect = sel<string>('mach-d02-preview-sheet', 'Preview Sheet Selector', '0', () => {
      if (this.#lastMultiSheetCount > 0) callbacks.onGenerateHlr(this.#collectHlrParams(true, true));
    });
    this.#d02GdtGenerateBtn = createActionButton('Generate Multi-Sheet Pack', 'mach-d02-gdt-generate-btn', () => callbacks.onGenerateHlr(this.#collectHlrParams(true, true)), 'studio-btn studio-btn-accent studio-input-grow');
    this.#d02GdtExportPdfBtn = createActionButton('Export Multi-Sheet PDF (1:1)', 'mach-d02-gdt-export-pdf-btn', () => callbacks.onExportHlrOrPackage('drawing-pdf', this.#collectHlrParams(true, true)), 'studio-btn studio-btn-accent studio-input-grow');
    this.#d02GdtStatusEl = createBadge('Ready (D-02 Ph. 2)', 'studio-hint-text', 'mach-d02-gdt-status');

    // Contextual Option C 3D PMI + H-04 Stack-Up controls (hidden unless sheet mode === 'mbd-3d-pmi')
    this.#pmiGapAxisSelect = sel<string>('mach-pmi-3d-gap-axis', '3D PMI Stack-Up Loop Axis', 'Z');
    this.#pmiLslInput = createNumberField({ testId: 'mach-pmi-3d-lsl', ariaLabel: 'Stack-Up Lower Spec Limit (LSL)', value: 39.9, step: '0.01' });
    this.#pmiUslInput = createNumberField({ testId: 'mach-pmi-3d-usl', ariaLabel: 'Stack-Up Upper Spec Limit (USL)', value: 40.1, step: '0.01' });
    this.#pmiFosActualInput = createNumberField({ testId: 'mach-pmi-3d-fos-actual', ariaLabel: 'Actual Feature Size for MMC/LMC Bonus', value: 10.01, min: '0.001', step: '0.002' });
    bindLen(this.#pmiLslInput, (mm) => { this.#pmiLslMm = mm; });
    bindLen(this.#pmiUslInput, (mm) => { this.#pmiUslMm = mm; });
    bindLen(this.#pmiFosActualInput, (mm) => { this.#pmiFosActualMm = mm; });
    this.#pmiLslLbl = createMachFieldLabel('LSL (mm)', this.#pmiLslInput);
    this.#pmiUslLbl = createMachFieldLabel('USL (mm)', this.#pmiUslInput);
    this.#pmiFosActualLbl = createMachFieldLabel('Actual Size (mm)', this.#pmiFosActualInput);
    this.#pmiShowDatumsCb = createEl('input', { testId: 'mach-pmi-3d-show-datums-cb', attrs: { type: 'checkbox', checked: 'checked' } });
    this.#pmiShowDatumsCb.addEventListener('change', () => {
      callbacks.onTogglePmi3DDatums?.(this.#pmiShowDatumsCb.checked);
    });
    this.#pmiShowBtn = createActionButton('Show 3D PMI & Evaluate H-04', 'mach-pmi-3d-show-btn', () => callbacks.onGenerateHlr(this.#collectHlrParams(true, true)), 'studio-btn studio-btn-accent studio-input-grow');
    this.#pmiClearBtn = createActionButton('Clear 3D PMI Overlay', 'mach-pmi-3d-clear-btn', () => callbacks.onClearPmi3D?.(), 'studio-btn studio-input-grow');
    this.#pmiStackStatusEl = createStatusLine('mach-pmi-3d-stack-status', 'Click Show 3D PMI & Evaluate H-04 to anchor live 3D callouts & capability.');
    this.#pmiContributorsListEl = createEl('div', { className: 'mach-pmi-3d-contributors', testId: 'mach-pmi-3d-contributors-list' });

    this.#pmiControlsEl = createEl(
      'div',
      { className: 'mach-d02-body mach-pmi-3d-controls', testId: 'mach-pmi-3d-controls' },
      createStudioRow(
        createMachFieldLabel('Loop Axis', this.#pmiGapAxisSelect),
        this.#pmiFosActualLbl,
      ),
      createStudioRow(this.#pmiLslLbl, this.#pmiUslLbl),
      createStudioRow(createMachCheckLabel(this.#pmiShowDatumsCb, 'Show 3D [A][B][C] Datum Flags')),
      createStudioRow(this.#pmiShowBtn, this.#pmiClearBtn),
      this.#pmiStackStatusEl,
      this.#pmiContributorsListEl,
    );
    this.#pmiControlsEl.hidden = true;

    const d02GdtDetails = mkD02Details(
      'mach-d02-gdt-details',
      'mach-d02-gdt-summary',
      'GD&T Feature Control Frames, Multi-Sheet PDF & DRO Hole Table (D-02 Ph. 2)',
      createStudioRow(
        createMachCheckLabel(this.#d02GdtEnabledCb, 'GD&T FCF + Datums [A][B][C]'),
        createMachCheckLabel(this.#d02DroTableEnabledCb, 'DRO Hole Table'),
      ),
      createStudioRow(
        createMachFieldLabel('GD&T Characteristic', this.#d02GdtCharSelect),
        createMachFieldLabel('Modifier', this.#d02GdtModifierSelect),
      ),
      createStudioRow(
        this.#d02GdtTolLbl,
        createMachFieldLabel('Sheet Mode', this.#d02SheetModeSelect),
      ),
      this.#pmiControlsEl,
      createStudioRow(
        createMachFieldLabel('Preview Sheet', this.#d02PreviewSheetSelect),
        this.#d02GdtGenerateBtn,
      ),
      createStudioRow(this.#d02GdtExportPdfBtn, this.#d02GdtStatusEl),
    );

    this.#hlrPane = createFieldGroup(
      'mach-pane',
      'mach-hlr-pane',
      createPanelSection(
        'ANALYTIC ORTHOGRAPHIC HLR (D-01)',
        createStudioRow(this.#hlrSourceSelect),
        createStudioRow(this.#hlrConventionSelect),
        createDivRow(
          'mach-views-row',
          createMachCheckLabel(this.#hlrViewCheckboxes.front, 'Front'),
          createMachCheckLabel(this.#hlrViewCheckboxes.top, 'Top'),
          createMachCheckLabel(this.#hlrViewCheckboxes.right, 'Right'),
          createMachCheckLabel(this.#hlrViewCheckboxes.iso, 'Iso'),
          createMachCheckLabel(this.#hlrHiddenCheckbox, 'Hidden'),
        ),
        createStudioRow(this.#hlrGenerateBtn),
        this.#hlrStatusEl,
      ),
      createPanelSection(
        '1:1 MULTI-VIEW DRAWING & DRO PACKAGE',
        this.#hlrSvgEl,
        createStudioRow(this.#hlrExportDxfBtn, this.#hlrExportSvgBtn),
        createStudioRow(this.#hlrExportPkgBtn),
        this.#hlrExportStatusEl,
      ),
      d02Details,
      d02GdtDetails,
    );
    this.#hlrPane.hidden = true;

    const body = createDivRow('studio-drawer-body', this.#errorEl, this.#matesPane, this.#sheetMetalPane, this.#hlrPane);

    this.element = createEl(
      'section',
      {
        className: 'studio-drawer mach-panel',
        testId: 'machinery-panel',
        attrs: { 'aria-label': 'Machinery Workbench Panel' },
      },
      header,
      this.#tabStrip.container,
      body,
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  #getCalibratedProfileKFactor(materialPresetId: SheetMetalMaterialPresetId): number | null {
    const entry = this.#calibratedAlloyKFactors?.[materialPresetId];
    if (entry === undefined || entry.sourceTag !== 'owner-calibrated') return null;
    return Number.isFinite(entry.kFactor) && entry.kFactor > 0.05 && entry.kFactor <= 0.95 ? entry.kFactor : null;
  }

  #applyDisplayUnit(nextUnit: DisplayUnit): void {
    this.#displayUnit = nextUnit;
    const s = unitSuffix(nextUnit);
    const isMm = nextUnit === 'mm';
    this.#clearanceLabelEl.textContent = `Clearance (${s})`;
    const lblPairs: readonly (readonly [HTMLLabelElement, string])[] = [
      [this.#smThicknessLbl, `Thick (${s})`],
      [this.#smRadiusLbl, isMm ? 'Inside R' : `Inside R (${s})`],
      [this.#smFlangeLenLbl, isMm ? 'Flange L' : `Flange L (${s})`],
      [this.#d02SectionOffsetLbl, `Offset (${s})`],
      [this.#d02DetailCxLbl, `Detail X (${s})`],
      [this.#d02DetailCyLbl, `Detail Y (${s})`],
      [this.#d02DetailRadiusLbl, `Detail R (${s})`],
      [this.#d02GdtTolLbl, `Tol (${s})`],
      [this.#pmiLslLbl, `LSL (${s})`],
      [this.#pmiUslLbl, `USL (${s})`],
      [this.#pmiFosActualLbl, `Actual Size (${s})`],
    ];
    for (const [lbl, txt] of lblPairs) lbl.firstChild!.textContent = txt;

    const numSpecs: readonly (readonly [HTMLInputElement, string, number])[] = [
      [this.#clearanceInput, '0.5', this.#clearanceMm],
      [this.#smThicknessInput, '0.5', this.#smThicknessMm],
      [this.#smRadiusInput, '0.5', this.#smRadiusMm],
      [this.#smFlangeLenInput, '5', this.#smFlangeLenMm],
      [this.#d02SectionOffsetInput, '1', this.#d02SectionOffsetMm],
      [this.#d02DetailCxInput, '1', this.#d02DetailCxMm],
      [this.#d02DetailCyInput, '1', this.#d02DetailCyMm],
      [this.#d02DetailRadiusInput, '1', this.#d02DetailRadiusMm],
    ];
    for (const [inp, mmStep, valMm] of numSpecs) {
      inp.step = isMm ? mmStep : 'any';
      if (Number.isFinite(valMm)) inp.value = fmtUnitVal(valMm, nextUnit);
    }
    for (const [inp, mmStep, valMm] of [
      [this.#d02GdtTolInput, '0.005', this.#d02GdtTolMm],
      [this.#pmiLslInput, '0.01', this.#pmiLslMm],
      [this.#pmiUslInput, '0.01', this.#pmiUslMm],
      [this.#pmiFosActualInput, '0.002', this.#pmiFosActualMm],
    ] as const) {
      inp.step = isMm ? mmStep : 'any';
      if (Number.isFinite(valMm)) inp.value = fmtGdtTolVal(valMm, nextUnit);
    }
    this.#quickMateValueInput.step = isMm ? '1' : 'any';
    const kind = this.#quickMateKindSelect.value as QuickAddMateKind;
    if ((kind === 'distance' || kind === 'limits') && Number.isFinite(this.#quickMateVal)) {
      this.#quickMateValueInput.value = fmtUnitVal(this.#quickMateVal, nextUnit);
    }
  }

  #collectHlrParams(includeDrawingSheet = false, includePhase2 = false): HlrPreviewRequestParams {
    const views: StandardViewName[] = [];
    for (const v of ['front', 'top', 'right', 'iso'] as const) {
      if (this.#hlrViewCheckboxes[v].checked) {
        views.push(v);
      }
    }
    const rawScale = this.#d02ScaleSelect.value;
    const parsedScale: number | 'auto' = rawScale === 'auto' ? 'auto' : Number(rawScale);
    const displayUnit: DrawingDisplayUnit =
      this.#displayUnit === 'um' || this.#displayUnit === 'in' ? this.#displayUnit : 'mm';
    return {
      source: this.#hlrSourceSelect.value as HlrSourceKind,
      convention: this.#hlrConventionSelect.value as ProjectionAngleConvention,
      views,
      includeHiddenLines: this.#hlrHiddenCheckbox.checked,
      ...(includeDrawingSheet
        ? {
            drawingSheet: {
              enabled: true,
              sheetFormat: this.#d02FormatSelect.value as DrawingSheetFormatId,
              scale: parsedScale,
              displayUnit,
              autoDimensions: this.#d02AutoDimsCb.checked,
              sectionEnabled: this.#d02SectionCb.checked,
              sectionAxis: this.#d02SectionAxisSelect.value as DrawingSectionAxis,
              sectionOffsetMm: this.#d02SectionOffsetMm,
              detailEnabled: this.#d02DetailCb.checked,
              detailCenterXMm: this.#d02DetailCxMm,
              detailCenterYMm: this.#d02DetailCyMm,
              detailRadiusMm: this.#d02DetailRadiusMm,
              detailScaleMultiplier: Number(this.#d02DetailScaleSelect.value) || 2,
              title: this.#d02TitleInput.value.trim() || 'Machined Part',
              partNumber: this.#d02PartNumInput.value.trim() || 'SJ-1001',
              revision: this.#d02RevisionInput.value.trim() || 'A',
              ...(includePhase2
                ? (() => {
                    const isMbd = this.#d02SheetModeSelect.value === 'mbd-3d-pmi';
                    return {
                      gdtEnabled: isMbd ? true : this.#d02GdtEnabledCb.checked,
                      gdtCharacteristic: this.#d02GdtCharSelect.value as GdtCharacteristicId,
                      gdtToleranceMm: this.#d02GdtTolMm,
                      gdtModifier: this.#d02GdtModifierSelect.value as GdtMaterialModifier,
                      gdtIncludeDatums: isMbd ? true : this.#d02GdtEnabledCb.checked,
                      droHoleTableEnabled: this.#d02DroTableEnabledCb.checked,
                      multiSheetMode: (isMbd ? 'multi-sheet' : this.#d02SheetModeSelect.value) as MultiSheetDrawingMode,
                      previewSheetIndex: Number(this.#d02PreviewSheetSelect.value) || 0,
                      ...(isMbd
                        ? {
                            pmi3d: {
                              enabled: true as const,
                              gapAxis: this.#pmiGapAxisSelect.value as 'X' | 'Y' | 'Z',
                              lslMm: this.#pmiLslMm,
                              uslMm: this.#pmiUslMm,
                              fosActualMm: this.#pmiFosActualMm,
                              showDatums: this.#pmiShowDatumsCb.checked,
                            },
                          }
                        : {}),
                    };
                  })()
                : {}),
            },
          }
        : {}),
    };
  }

  #updateMaterialBadge(): void {
    const mat = this.#smMaterialSelect.value as SheetMetalMaterialPresetId;
    const parsedOverride = parseKFactorOverrideInput(this.#smKFactorInput.value);
    const explicitK = parsedOverride.ok ? parsedOverride.kFactor : undefined;
    const profileK = this.#getCalibratedProfileKFactor(mat);
    const warn = getSheetMetalMaterialWarning(mat, explicitK, profileK);
    if (warn === null) {
      this.#smRefBadgeEl.className = 'horo-ok-badge';
      this.#smRefBadgeEl.textContent = TEST5_CALIBRATED_BADGE_TEXT;
      this.#smRefBadgeEl.dataset['calibrated'] = 'true';
    } else {
      this.#smRefBadgeEl.className = 'studio-badge-warn';
      this.#smRefBadgeEl.textContent = warn;
      this.#smRefBadgeEl.dataset['calibrated'] = 'false';
    }
    this.#smRefBadgeEl.hidden = false;
  }

  #handleAddQuickMate(): void {
    const kind = this.#quickMateKindSelect.value as QuickAddMateKind;
    const val = this.#quickMateVal;
    const preset = this.#asmPresetSelect.value as AssemblyPresetId;
    const isGearbox = preset === 'gearbox-subassembly';
    const bodyA = isGearbox
      ? kind === 'gear_ratio'
        ? 'sub-input'
        : 'sub-housing'
      : 'rail-front';
    const bodyB = isGearbox ? 'wheel-1' : 'brk-fr';
    const id = `mate-custom-${String(this.#quickMateSeq++)}`;
    const newMate: AssemblyMateSummaryInput = {
      id,
      kind,
      label: `Custom ${kind} (${bodyA} ↔ ${bodyB}${kind === 'distance' ? ` ${String(val)}mm` : ''})`,
      bodyA,
      bodyB,
      suppressed: false,
      ...(kind === 'distance' ? { distanceMm: Number.isFinite(val) ? val : 15 } : {}),
      ...(kind === 'gear_ratio' ? { gearRatio: Number.isFinite(val) && val !== 0 ? val : -0.5 } : {}),
      ...(kind === 'limits'
        ? { limitMin: 0, limitMax: Number.isFinite(val) && val > 0 ? val : 20 }
        : {}),
    };
    this.#localMates = [...this.#localMates, newMate];
    this.#callbacks.onSolveMates(this.#localMates);
  }

  render(st: MachineryRuntimeState, displayUnit?: DisplayUnit): void {
    const nextUnit = displayUnit ?? st.displayUnit ?? 'mm';
    if (nextUnit !== this.#displayUnit) {
      this.#applyDisplayUnit(nextUnit);
    }
    this.#calibratedAlloyKFactors = st.calibratedAlloyKFactors;

    this.element.hidden = !st.open;
    if (!st.open) return;

    this.#tabStrip.setActive(st.activeTab);
    this.#matesPane.hidden = st.activeTab !== 'mates-clash';
    this.#sheetMetalPane.hidden = st.activeTab !== 'sheet-metal';
    this.#hlrPane.hidden = st.activeTab !== 'hlr';
    this.#updateMaterialBadge();

    if (st.error !== null) {
      this.#errorEl.hidden = false;
      this.#errorEl.textContent = st.error;
    } else {
      this.#errorEl.hidden = true;
      this.#errorEl.textContent = '';
    }

    // Tab 1 buttons & state
    const hasAsm = st.assemblyScene !== null;
    this.#asmLoadBtn.disabled = st.busy;
    this.#asmClearBtn.disabled = st.busy || !hasAsm;
    this.#addMateBtn.disabled = st.busy || !hasAsm;
    this.#solveMatesBtn.disabled = st.busy;
    this.#runInterferenceBtn.disabled = st.busy;

    if (st.mates.length > 0 || !hasAsm) {
      this.#localMates = [...st.mates];
    }

    const mateSig = JSON.stringify([this.#localMates, st.busy]);
    if (mateSig !== this.#lastMateRenderSig) {
      this.#lastMateRenderSig = mateSig;
      this.#mateListEl.replaceChildren();
      if (this.#localMates.length === 0) {
        this.#mateListEl.append(
          createHintText(
            hasAsm
              ? 'Click Solve Mates (SE3) to populate default preset mates.'
              : 'No assembly loaded. Load Gearbox or Voron above.',
            'studio-hint-text',
          ),
        );
      } else {
        for (const m of this.#localMates) {
          const supBtn = createEl('button', {
            className: `asm-mini-btn${m.suppressed ? ' warn' : ' active'}`,
            text: m.suppressed ? '⊘' : '✓',
            title: m.suppressed ? 'Unsuppress mate' : 'Suppress mate',
            testId: `mach-mate-sup-${m.id}`,
            attrs: { type: 'button', 'aria-pressed': String(m.suppressed) },
          });
          supBtn.disabled = st.busy;
          supBtn.addEventListener('click', () => {
            this.#localMates = this.#localMates.map((item) =>
              item.id === m.id ? { ...item, suppressed: !item.suppressed } : item,
            );
            this.#callbacks.onSolveMates(this.#localMates);
          });
          this.#mateListEl.append(
            createFieldGroup(
              `mach-list-row${m.suppressed ? ' suppressed' : ''}`,
              `mach-mate-row-${m.id}`,
              createEl('span', { className: 'mach-row-text', text: m.label, title: m.id }),
              supBtn,
            ),
          );
        }
      }
    }

    if (st.mateResult !== null) {
      Object.assign(this.#mateStatusEl.dataset, {
        status: st.mateResult.status,
        maxLinearResidualMm: st.mateResult.maxLinearResidualMm.toExponential(3),
        maxAngularResidualRad: st.mateResult.maxAngularResidualRad.toExponential(3),
        remainingDof: String(st.mateResult.remainingDof),
        conflictCount: String(st.mateResult.minimalConflictingMateIds.length),
      });
      this.#mateStatusEl.textContent = formatMateSolveSummary(st.mateResult);
    } else {
      for (const k of ['status', 'maxLinearResidualMm', 'maxAngularResidualRad', 'remainingDof', 'conflictCount']) {
        delete this.#mateStatusEl.dataset[k];
      }
      this.#mateStatusEl.textContent = 'Load an assembly and click Solve Mates (SE3).';
    }

    if (st.interferenceResult !== null) {
      const ir = st.interferenceResult;
      Object.assign(this.#interferenceStatusEl.dataset, {
        interferenceCount: String(ir.interferenceCount),
        checkedPairs: String(ir.checkedPairs),
        culledPairs: String(ir.culledPairs),
      });
      this.#interferenceStatusEl.textContent = formatInterferenceSummary(ir);
    } else {
      for (const k of ['interferenceCount', 'checkedPairs', 'culledPairs']) {
        delete this.#interferenceStatusEl.dataset[k];
      }
      this.#interferenceStatusEl.textContent =
        'SAP broad-phase + lazy OCCT distance + exact Common overlap volume.';
    }

    const clashSig = JSON.stringify([st.interferenceResult?.pairs ?? null, st.highlightedPathKey]);
    if (clashSig !== this.#lastClashRenderSig) {
      this.#lastClashRenderSig = clashSig;
      this.#clashListEl.replaceChildren();
      const pairs = st.interferenceResult?.pairs ?? [];
      if (st.interferenceResult !== null && pairs.length === 0) {
        this.#clashListEl.append(createHintText('0 clashes / 0 contacts detected.', 'studio-hint-text'));
      } else {
        pairs.forEach((p, idx) => {
          const selected =
            st.highlightedPathKey === p.pathKeyA || st.highlightedPathKey === p.pathKeyB;
          const centroidStr =
            p.overlapCentroidMm !== null
              ? ` @ (${p.overlapCentroidMm[0].toFixed(1)}, ${p.overlapCentroidMm[1].toFixed(1)}, ${p.overlapCentroidMm[2].toFixed(1)})`
              : '';
          const detail =
            p.status === 'interference'
              ? `CLASH ${p.overlapVolumeMm3.toFixed(2)} mm³${centroidStr}`
              : `${p.status} (${p.minDistanceMm.toFixed(3)} mm)`;
          const rowBtn = createEl('button', {
            className: `mach-clash-btn${p.status === 'interference' ? ' clash' : ''}${selected ? ' selected' : ''}`,
            text: `${p.pathKeyA.split('/').pop() ?? p.pathKeyA} ↔ ${p.pathKeyB.split('/').pop() ?? p.pathKeyB}: ${detail}`,
            testId: `mach-clash-row-${String(idx)}`,
            dataset: {
              status: p.status,
              volumeMm3: p.overlapVolumeMm3.toFixed(4),
              selected: String(selected),
            },
            attrs: { type: 'button' },
          });
          rowBtn.addEventListener('click', () => {
            this.#callbacks.onHighlightClashInstance(selected ? null : p.pathKeyB);
          });
          this.#clashListEl.append(rowBtn);
        });
      }
    }

    // Tab 2: Sheet Metal
    this.#smBuildBtn.disabled = st.busy;
    this.#smClearBtn.disabled = st.busy || st.sheetMetalPreview === null;
    this.#smExportSvgBtn.disabled = st.busy || st.sheetMetalPreview === null;
    this.#smExportDxfBtn.disabled = st.busy || st.sheetMetalPreview === null;

    const sm = st.sheetMetalPreview;
    if (sm !== null) {
      this.#smStatusEl.dataset['state'] = 'valid';
      this.#smStatusEl.dataset['bendCount'] = String(sm.bendTable.length);
      this.#smStatusEl.dataset['areaMm2'] = sm.areaMm2.toFixed(1);
      this.#smStatusEl.dataset['materialSource'] = sm.materialSource;
      if (sm.bendTable[0] !== undefined) {
        this.#smStatusEl.dataset['kFactor'] = String(sm.bendTable[0].kFactor);
      }
      this.#smStatusEl.textContent =
        `${sm.partName} · Flat ${sm.totalFlatLengthXMm.toFixed(1)}×${sm.totalFlatWidthYMm.toFixed(1)} mm · ` +
        `Area ${sm.areaMm2.toFixed(0)} mm² · ${String(sm.bendTable.length)} bends · ${String(sm.holeCount)} holes`;

      if (sm.flatPatternSvg !== this.#lastSmSvgSig) {
        this.#lastSmSvgSig = sm.flatPatternSvg;
        mountInlineSvg(this.#smSvgEl, sm.flatPatternSvg);
      }

      this.#smBendBodyEl.replaceChildren();
      for (const b of sm.bendTable) {
        const tr = createTableRow(
          [
            b.bendId,
            b.direction.toUpperCase(),
            `${b.angleDeg.toFixed(1)}°`,
            b.bendAllowanceMm.toFixed(2),
            b.ossbMm.toFixed(2),
            b.bendDeductionMm.toFixed(2),
          ],
          `mach-sm-bend-${b.bendId}`,
        );
        this.#smBendBodyEl.append(tr);
      }

      this.#smDfmListEl.replaceChildren();
      for (const w of sm.dfmWarnings) {
        this.#smDfmListEl.append(createHintText(`[${w.code}] ${w.message}`, 'mach-dfm-item'));
      }
    } else {
      for (const k of ['state', 'bendCount', 'areaMm2', 'materialSource', 'kFactor']) {
        delete this.#smStatusEl.dataset[k];
      }
      this.#smStatusEl.textContent = 'Configure sheet parameters and build 3D solid + 1:1 flat pattern.';
      if (this.#lastSmSvgSig !== '') {
        this.#lastSmSvgSig = '';
        this.#smSvgEl.replaceChildren();
      }
      this.#smBendBodyEl.replaceChildren();
      this.#smDfmListEl.replaceChildren();
    }

    if (st.lastSheetMetalExport !== null) {
      this.#smExportStatusEl.dataset['state'] = 'valid';
      this.#smExportStatusEl.textContent = `Exported ${st.lastSheetMetalExport.filename} (${formatByteCount(st.lastSheetMetalExport.bytes)})`;
    } else {
      delete this.#smExportStatusEl.dataset['state'];
      this.#smExportStatusEl.textContent = '';
    }

    // Tab 3: HLR 2D Drawing
    for (const btn of [
      this.#hlrGenerateBtn,
      this.#hlrExportDxfBtn,
      this.#hlrExportSvgBtn,
      this.#hlrExportPkgBtn,
      this.#d02GenerateBtn,
      this.#d02ExportPdfBtn,
      this.#d02ExportSvgBtn,
      this.#d02ExportDxfBtn,
      this.#d02GdtGenerateBtn,
      this.#d02GdtExportPdfBtn,
      this.#d02ExportStepPmiBtn,
      this.#pmiShowBtn,
      this.#pmiClearBtn,
    ]) {
      btn.disabled = st.busy;
    }

    const hlr = st.hlrPreview;
    if (hlr !== null) {
      this.#hlrStatusEl.dataset['state'] = 'valid';
      this.#hlrStatusEl.dataset['viewCount'] = String(hlr.views.length);
      this.#hlrStatusEl.dataset['visibleEdges'] = String(hlr.totalVisibleEdges);
      this.#hlrStatusEl.dataset['hiddenEdges'] = String(hlr.totalHiddenEdges);
      this.#hlrStatusEl.textContent = formatHlrSummary(hlr);
      if (hlr.svgPreview !== this.#lastHlrSvgSig) {
        this.#lastHlrSvgSig = hlr.svgPreview;
        mountInlineSvg(this.#hlrSvgEl, hlr.svgPreview);
      }
      const dm = hlr.drawingMeta;
      if (dm?.sheetCount !== undefined && dm.sheetCount > 0) {
        this.#lastMultiSheetCount = dm.sheetCount;
        const pIdx = dm.previewSheetIndex ?? 0;
        while (this.#d02PreviewSheetSelect.options.length < dm.sheetCount) {
          const n = this.#d02PreviewSheetSelect.options.length;
          const opt = document.createElement('option');
          opt.value = String(n);
          opt.textContent = `Sheet ${String(n + 1)}`;
          this.#d02PreviewSheetSelect.append(opt);
        }
        this.#d02PreviewSheetSelect.value = String(pIdx);
        this.#d02GdtStatusEl.dataset['sheetCount'] = String(dm.sheetCount);
        this.#d02GdtStatusEl.dataset['previewSheet'] = String(pIdx + 1);
        this.#d02GdtStatusEl.dataset['gdtFrames'] = String(dm.gdtFrameCount ?? 0);
        this.#d02GdtStatusEl.dataset['datumCount'] = String(dm.datumFeatureCount ?? 0);
        this.#d02GdtStatusEl.dataset['droHoles'] = String(dm.droHoleCount ?? 0);
        this.#d02GdtStatusEl.textContent = `Sheet ${String(pIdx + 1)}/${String(dm.sheetCount)} · ${String(dm.gdtFrameCount ?? 0)} GD&T · ${String(dm.datumFeatureCount ?? 0)} Datums · ${String(dm.droHoleCount ?? 0)} DRO`;
      }
      const pmiScene = hlr.pmi3dScene;
      const pmiStack = hlr.pmiStackResult;
      if (pmiScene !== undefined && pmiStack !== undefined) {
        const cap = pmiStack.analysis.capability;
        const wc = pmiStack.analysis.worstCase;
        const rss = pmiStack.analysis.rss;
        const stateStr = pmiStack.passedSpec ? 'pass' : 'fail';
        const cpkStr = cap !== undefined ? cap.cpk.toFixed(2) : 'n/a';
        const cpStr = cap !== undefined ? cap.cp.toFixed(2) : 'n/a';
        this.#pmiStackStatusEl.dataset['state'] = stateStr;
        this.#pmiStackStatusEl.dataset['cpk'] = cpkStr;
        this.#pmiStackStatusEl.dataset['wcMinMm'] = wc.minMm.toFixed(4);
        this.#pmiStackStatusEl.dataset['wcMaxMm'] = wc.maxMm.toFixed(4);
        this.#pmiStackStatusEl.dataset['rssMinMm'] = rss.minMm.toFixed(4);
        this.#pmiStackStatusEl.dataset['rssMaxMm'] = rss.maxMm.toFixed(4);
        this.#pmiStackStatusEl.dataset['calloutCount'] = String(pmiScene.callouts.length);
        this.#pmiStackStatusEl.dataset['datumCount'] = String(pmiScene.datums.length);
        this.#pmiStackStatusEl.textContent = `H-04 ${stateStr.toUpperCase()} · Cp ${cpStr} · Cpk ${cpkStr} · WC [${wc.minMm.toFixed(4)}, ${wc.maxMm.toFixed(4)}] mm · RSS [${rss.minMm.toFixed(4)}, ${rss.maxMm.toFixed(4)}] mm · ${String(pmiScene.callouts.length)} FCF / ${String(pmiScene.datums.length)} Datums`;
        const sig = `${pmiStack.partName}|${String(pmiStack.passedSpec)}|${wc.minMm.toFixed(6)}|${st.selectedPmiCalloutId ?? ''}|${pmiStack.provenance.map((p) => `${p.frameId}:${p.bilateralHalfBandMm.toFixed(6)}`).join(',')}`;
        if (sig !== this.#lastPmiStackSig) {
          this.#lastPmiStackSig = sig;
          this.#pmiContributorsListEl.replaceChildren(
            ...pmiStack.provenance.map((p) => {
              const selected = st.selectedPmiCalloutId === p.frameId;
              return createEl('div', {
                className: `mach-pmi-3d-contrib-row${selected ? ' selected' : ''}`,
                text: `${p.frameId} (${p.characteristic} ${p.modifier}): ±${p.bilateralHalfBandMm.toFixed(4)} mm (bonus ${p.bonusMm.toFixed(4)}) · s=${p.sensitivitySign > 0 ? '+1' : '-1'} · ${p.varianceContributionPct.toFixed(1)}%`,
                attrs: {
                  'data-pmi-contrib-id': p.frameId,
                  'data-selected': selected ? 'true' : 'false',
                },
              });
            }),
          );
        }
      } else {
        this.#clearPmiReadouts();
      }
    } else {
      for (const k of ['state', 'viewCount', 'visibleEdges', 'hiddenEdges']) {
        delete this.#hlrStatusEl.dataset[k];
      }
      this.#hlrStatusEl.textContent = 'Select source and views to generate analytic 1:1 orthographic HLR.';
      if (this.#lastHlrSvgSig !== '') {
        this.#lastHlrSvgSig = '';
        this.#hlrSvgEl.replaceChildren();
      }
      this.#lastMultiSheetCount = 0;
      for (const k of ['sheetCount', 'previewSheet', 'gdtFrames', 'datumCount', 'droHoles']) {
        delete this.#d02GdtStatusEl.dataset[k];
      }
      this.#d02GdtStatusEl.textContent = 'Ready (D-02 Ph. 2)';
      this.#clearPmiReadouts();
    }

    if (st.lastHlrExport !== null) {
      this.#hlrExportStatusEl.dataset['state'] = 'valid';
      this.#hlrExportStatusEl.textContent = `Exported ${st.lastHlrExport.filename} (${formatByteCount(st.lastHlrExport.bytes)}) · ${st.lastHlrExport.summary}`;
    } else {
      delete this.#hlrExportStatusEl.dataset['state'];
      this.#hlrExportStatusEl.textContent = '';
    }
  }

  #clearPmiReadouts(): void {
    for (const k of ['state', 'cpk', 'wcMinMm', 'wcMaxMm', 'rssMinMm', 'rssMaxMm', 'calloutCount', 'datumCount']) {
      delete this.#pmiStackStatusEl.dataset[k];
    }
    this.#pmiStackStatusEl.textContent = 'Click Show 3D PMI & Evaluate H-04 to anchor live 3D callouts & capability.';
    if (this.#lastPmiStackSig !== '') {
      this.#lastPmiStackSig = '';
      this.#pmiContributorsListEl.replaceChildren();
    }
  }
}
