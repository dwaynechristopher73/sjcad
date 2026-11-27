/**
 * Hidden-by-default 3-tab Machinery Workbench Panel (`W6-UI`):
 *  1. `Mates & Clash (M5.2)` — SE(3) 19-mate solver + 3-stage exact B-Rep interference
 *  2. `Sheet Metal (M5.3)` — Live 3D bent solid + 1:1 flat-pattern SVG/DXF + Test 5 badge
 *  3. `HLR 2D Drawing (M5.3)` — Analytic orthographic HLR preview + DXF/SVG + Bridgeport DRO package
 *
 * Strictly zero runtime imports from `@sjcad/*` (`P-18` Single-Side Worker Import Guard).
 * `assembly-panel.ts` remains 100% untouched (`0.0000%` golden drift on `01`–`09`).
 */

import type { SheetMetalMaterialPresetId } from '@sjcad/kernel';
import type { ProjectionAngleConvention, StandardViewName } from '@sjcad/interchange';
import { createEl } from './dom.js';
import {
  createDrawerHeader,
  createNumberField,
  createSelectField,
  createTabStrip,
  formatByteCount,
} from './panel-helpers.js';
import type {
  AssemblyInterferencePayload,
  AssemblyMateSolvePayload,
  AssemblyMateSummaryInput,
  AssemblyPresetId,
  AssemblyScenePayload,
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
} from '../worker/protocol.js';

export type MachineryTab = 'mates-clash' | 'sheet-metal' | 'hlr';

export const TEST5_REFERENCE_BADGE_TEXT =
  'Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5';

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

/** Return the Test 5 reference-default warning text unless a shop-measured K-factor override is active. */
export function getSheetMetalMaterialWarning(
  _materialPresetId: SheetMetalMaterialPresetId,
  kFactorOverride?: number | null,
): string | null {
  if (kFactorOverride !== undefined && kFactorOverride !== null && Number.isFinite(kFactorOverride)) {
    return null;
  }
  return TEST5_REFERENCE_BADGE_TEXT;
}

/** Pure formatter for M5.2 mate solve status readout (Node-testable). */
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

/** Pure formatter for M5.2 exact B-Rep interference summary (Node-testable). */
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

/** Pure formatter for HLR multi-view summary (Node-testable). */
export function formatHlrSummary(res: HlrPreviewPayload): string {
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
  readonly #clearanceInput: HTMLInputElement;
  readonly #seedClashCheckbox: HTMLInputElement;
  readonly #runInterferenceBtn: HTMLButtonElement;
  readonly #interferenceStatusEl: HTMLDivElement;
  readonly #clashListEl: HTMLDivElement;

  // Tab 2: Sheet Metal
  readonly #smPresetSelect: HTMLSelectElement;
  readonly #smMaterialSelect: HTMLSelectElement;
  readonly #smRefBadgeEl: HTMLDivElement;
  readonly #smThicknessInput: HTMLInputElement;
  readonly #smRadiusInput: HTMLInputElement;
  readonly #smAngleInput: HTMLInputElement;
  readonly #smFlangeLenInput: HTMLInputElement;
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

  #localMates: AssemblyMateSummaryInput[] = [];
  #quickMateSeq = 1;
  #lastMateRenderSig = '';
  #lastClashRenderSig = '';
  #lastSmSvgSig = '';
  #lastHlrSvgSig = '';

  constructor(callbacks: MachineryPanelCallbacks) {
    this.#callbacks = callbacks;

    const header = createDrawerHeader(
      'MACHINERY WORKBENCH (M5.2 / M5.3)',
      'mach-close-btn',
      'Close Machinery Workbench (Esc)',
      () => callbacks.onClose(),
    );

    this.#errorEl = createEl('div', {
      className: 'studio-alert',
      testId: 'mach-error',
      attrs: { role: 'alert' },
    });
    this.#errorEl.hidden = true;

    this.#tabStrip = createTabStrip<MachineryTab>(
      [
        { id: 'mates-clash', label: 'Mates & Clash', testId: 'mach-tab-mates-clash' },
        { id: 'sheet-metal', label: 'Sheet Metal', testId: 'mach-tab-sheet-metal' },
        { id: 'hlr', label: 'HLR 2D Drawing', testId: 'mach-tab-hlr' },
      ],
      (tab) => callbacks.onSelectTab(tab),
      'Machinery Workbench Tabs',
    );

    // ===== TAB 1: MATES & CLASH (M5.2) =====
    this.#asmPresetSelect = createSelectField<AssemblyPresetId>({
      testId: 'mach-asm-preset',
      ariaLabel: 'Machinery Assembly Preset',
      items: [
        { value: 'gearbox-subassembly', label: 'Gearbox Subassembly' },
        { value: 'voron-3level-mini', label: 'Voron 3-Level Subassembly' },
      ],
    });
    this.#asmLoadBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Load Assembly',
      testId: 'mach-asm-load-btn',
      attrs: { type: 'button' },
    });
    this.#asmLoadBtn.addEventListener('click', () => {
      callbacks.onLoadAssembly(this.#asmPresetSelect.value as AssemblyPresetId);
    });
    this.#asmClearBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Clear',
      testId: 'mach-asm-clear-btn',
      attrs: { type: 'button' },
    });
    this.#asmClearBtn.addEventListener('click', () => callbacks.onClearAssembly());

    this.#mateListEl = createEl('div', { className: 'mach-list', testId: 'mach-mate-list' });
    this.#quickMateKindSelect = createSelectField<QuickAddMateKind>({
      testId: 'mach-quick-mate-kind',
      ariaLabel: 'Quick-Add Mate Kind',
      items: [
        { value: 'coincident', label: 'Coincident' },
        { value: 'concentric', label: 'Concentric' },
        { value: 'distance', label: 'Distance (mm)' },
        { value: 'revolute', label: 'Revolute' },
        { value: 'gear_ratio', label: 'Gear Ratio' },
        { value: 'limits', label: 'Limits (mm)' },
      ],
    });
    this.#quickMateValueInput = createNumberField({
      testId: 'mach-quick-mate-value',
      ariaLabel: 'Mate Parameter Value',
      value: 15,
      step: '1',
      className: 'studio-input mach-num-sm',
    });
    this.#addMateBtn = createEl('button', {
      className: 'studio-btn',
      text: '+ Mate',
      testId: 'mach-add-mate-btn',
      attrs: { type: 'button' },
    });
    this.#addMateBtn.addEventListener('click', () => this.#handleAddQuickMate());

    this.#solveMatesBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Solve Mates (SE3)',
      testId: 'mach-solve-mates-btn',
      attrs: { type: 'button' },
    });
    this.#solveMatesBtn.addEventListener('click', () => {
      callbacks.onSolveMates(this.#localMates.length > 0 ? this.#localMates : undefined);
    });

    this.#mateStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Load an assembly and click Solve Mates (SE3).',
      testId: 'mach-mate-status',
    });

    this.#clearanceInput = createNumberField({
      testId: 'mach-clearance-input',
      ariaLabel: 'Clearance Limit (mm)',
      value: 0,
      min: '0',
      step: '0.5',
      className: 'studio-input mach-num-sm',
    });
    this.#seedClashCheckbox = createEl('input', {
      testId: 'mach-seed-clash-checkbox',
      attrs: { type: 'checkbox' },
    });
    this.#runInterferenceBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Run Exact B-Rep Clash Check',
      testId: 'mach-run-interference-btn',
      attrs: { type: 'button' },
    });
    this.#runInterferenceBtn.addEventListener('click', () => {
      callbacks.onRunInterference({
        clearanceLimitMm: Number(this.#clearanceInput.value),
        seedDemoClash: this.#seedClashCheckbox.checked,
      });
    });

    this.#interferenceStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'SAP broad-phase + lazy OCCT distance + exact Common overlap volume.',
      testId: 'mach-interference-status',
    });
    this.#clashListEl = createEl('div', { className: 'mach-list', testId: 'mach-clash-list' });

    this.#matesPane = createEl(
      'div',
      { className: 'mach-pane', testId: 'mach-mates-clash-pane' },
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'ASSEMBLY SESSION' }),
        createEl(
          'div',
          { className: 'studio-row' },
          this.#asmPresetSelect,
          this.#asmLoadBtn,
          this.#asmClearBtn,
        ),
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: '3D MATES & SE(3) SOLVER (M5.2)' }),
        this.#mateListEl,
        createEl(
          'div',
          { className: 'studio-row' },
          this.#quickMateKindSelect,
          this.#quickMateValueInput,
          this.#addMateBtn,
        ),
        createEl('div', { className: 'studio-row' }, this.#solveMatesBtn),
        this.#mateStatusEl,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'EXACT B-REP INTERFERENCE (A-05)' }),
        createEl(
          'div',
          { className: 'studio-row' },
          createEl('span', { className: 'studio-hint-text', text: 'Clearance (mm)' }),
          this.#clearanceInput,
          createEl(
            'label',
            { className: 'mach-check-label' },
            this.#seedClashCheckbox,
            'Seed Clash Demo',
          ),
        ),
        createEl('div', { className: 'studio-row' }, this.#runInterferenceBtn),
        this.#interferenceStatusEl,
        this.#clashListEl,
      ),
    );

    // ===== TAB 2: SHEET METAL (M5.3) =====
    this.#smPresetSelect = createSelectField<SheetMetalPresetId>({
      testId: 'mach-sm-preset',
      ariaLabel: 'Sheet Metal Preset',
      items: [
        { value: 'l-bracket', label: 'L-Bracket 90°' },
        { value: 'u-channel', label: 'U-Channel' },
        { value: 'mg1-hopper', label: 'MG-1 4-Wall Hopper' },
      ],
      onChange: (preset) => {
        const d = getSheetMetalPresetDefaults(preset);
        this.#smThicknessInput.value = String(d.thicknessMm);
        this.#smRadiusInput.value = String(d.insideBendRadiusMm);
        this.#smAngleInput.value = String(d.bendAngleDeg);
        this.#smFlangeLenInput.value = String(d.flangeLengthMm);
      },
    });
    this.#smMaterialSelect = createSelectField<SheetMetalMaterialPresetId>({
      testId: 'mach-sm-material',
      ariaLabel: 'Sheet Metal Alloy Preset',
      items: [
        { value: 'mild_steel_crs', label: 'Mild Steel (CRS)' },
        { value: 'stainless_304', label: '304 Stainless' },
        { value: 'aluminum_5052_h32', label: '5052-H32 Aluminum' },
        { value: 'aluminum_6061_t6', label: '6061-T6 Aluminum' },
      ],
      onChange: (mat) => this.#updateMaterialBadge(mat),
    });
    this.#smRefBadgeEl = createEl('div', {
      className: 'studio-badge-warn',
      text: TEST5_REFERENCE_BADGE_TEXT,
      testId: 'mach-sm-ref-badge',
    });

    this.#smThicknessInput = createNumberField({
      testId: 'mach-sm-thickness',
      ariaLabel: 'Thickness (mm)',
      value: 2,
      step: '0.5',
      className: 'studio-input mach-num-sm',
    });
    this.#smRadiusInput = createNumberField({
      testId: 'mach-sm-radius',
      ariaLabel: 'Inside Bend Radius (mm)',
      value: 2,
      step: '0.5',
      className: 'studio-input mach-num-sm',
    });
    this.#smAngleInput = createNumberField({
      testId: 'mach-sm-angle',
      ariaLabel: 'Bend Angle (deg)',
      value: 90,
      step: '5',
      className: 'studio-input mach-num-sm',
    });
    this.#smFlangeLenInput = createNumberField({
      testId: 'mach-sm-flange-len',
      ariaLabel: 'Flange Length (mm)',
      value: 45,
      step: '5',
      className: 'studio-input mach-num-sm',
    });

    this.#smBuildBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Build 3D + Flat Pattern',
      testId: 'mach-sm-build-btn',
      attrs: { type: 'button' },
    });
    this.#smBuildBtn.addEventListener('click', () => {
      callbacks.onBuildSheetMetal({
        preset: this.#smPresetSelect.value as SheetMetalPresetId,
        materialPresetId: this.#smMaterialSelect.value as SheetMetalMaterialPresetId,
        thicknessMm: Number(this.#smThicknessInput.value),
        insideBendRadiusMm: Number(this.#smRadiusInput.value),
        bendAngleDeg: Number(this.#smAngleInput.value),
        flangeLengthMm: Number(this.#smFlangeLenInput.value),
      });
    });
    this.#smClearBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Clear 3D',
      testId: 'mach-sm-clear-btn',
      attrs: { type: 'button' },
    });
    this.#smClearBtn.addEventListener('click', () => callbacks.onClearSheetMetal());

    this.#smStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Configure sheet parameters and build 3D solid + 1:1 flat pattern.',
      testId: 'mach-sm-status',
    });
    this.#smSvgEl = createEl('div', {
      className: 'mach-svg-preview',
      testId: 'mach-sm-svg-preview',
    });

    this.#smBendBodyEl = createEl('tbody');
    const bendTable = createEl(
      'table',
      { className: 'asm-bom-table', testId: 'mach-sm-bend-table' },
      createEl(
        'thead',
        {},
        createEl(
          'tr',
          {},
          createEl('th', { text: 'Bend' }),
          createEl('th', { text: 'Dir' }),
          createEl('th', { text: 'Deg' }),
          createEl('th', { text: 'BA' }),
          createEl('th', { text: 'OSSB' }),
          createEl('th', { text: 'BD' }),
        ),
      ),
      this.#smBendBodyEl,
    );
    this.#smDfmListEl = createEl('div', { className: 'mach-dfm-list', testId: 'mach-sm-dfm-list' });

    this.#smExportSvgBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Export Flat SVG',
      testId: 'mach-sm-export-svg-btn',
      attrs: { type: 'button' },
    });
    this.#smExportSvgBtn.addEventListener('click', () => callbacks.onExportSheetMetalFlat('svg'));
    this.#smExportDxfBtn = createEl('button', {
      className: 'studio-btn studio-input-grow',
      text: 'Export Flat DXF',
      testId: 'mach-sm-export-dxf-btn',
      attrs: { type: 'button' },
    });
    this.#smExportDxfBtn.addEventListener('click', () => callbacks.onExportSheetMetalFlat('dxf'));
    this.#smExportStatusEl = createEl('div', {
      className: 'studio-hint-text',
      text: '',
      testId: 'mach-sm-export-status',
    });

    this.#sheetMetalPane = createEl(
      'div',
      { className: 'mach-pane', testId: 'mach-sheet-metal-pane' },
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'SHEET METAL PRESET & ALLOY (U-07)' }),
        createEl('div', { className: 'studio-row' }, this.#smPresetSelect, this.#smMaterialSelect),
        this.#smRefBadgeEl,
        createEl(
          'div',
          { className: 'mach-param-grid' },
          createEl('label', { className: 'mach-field-lbl', text: 'Thick (mm)' }, this.#smThicknessInput),
          createEl('label', { className: 'mach-field-lbl', text: 'Inside R' }, this.#smRadiusInput),
          createEl('label', { className: 'mach-field-lbl', text: 'Angle (°)' }, this.#smAngleInput),
          createEl('label', { className: 'mach-field-lbl', text: 'Flange L' }, this.#smFlangeLenInput),
        ),
        createEl('div', { className: 'studio-row' }, this.#smBuildBtn, this.#smClearBtn),
        this.#smStatusEl,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: '1:1 FLAT PATTERN & BEND TABLE' }),
        this.#smSvgEl,
        bendTable,
        this.#smDfmListEl,
        createEl('div', { className: 'studio-row' }, this.#smExportSvgBtn, this.#smExportDxfBtn),
        this.#smExportStatusEl,
      ),
    );
    this.#sheetMetalPane.hidden = true;

    // ===== TAB 3: HLR 2D DRAWING (M5.3) =====
    this.#hlrSourceSelect = createSelectField<HlrSourceKind>({
      testId: 'mach-hlr-source',
      ariaLabel: 'HLR Source Solid',
      items: [
        { value: 'active-document', label: 'Active Document Solid' },
        { value: 'active-sheet-metal', label: 'Active Sheet Metal Part' },
      ],
    });
    this.#hlrConventionSelect = createSelectField<ProjectionAngleConvention>({
      testId: 'mach-hlr-convention',
      ariaLabel: 'Projection Angle Convention',
      items: [
        { value: 'third-angle', label: 'Third-Angle (ASME Y14.5)' },
        { value: 'first-angle', label: 'First-Angle (ISO 128-30)' },
      ],
    });

    const makeViewCb = (v: 'front' | 'top' | 'right' | 'iso'): HTMLInputElement => {
      const cb = createEl('input', {
        testId: `mach-hlr-view-${v}`,
        attrs: { type: 'checkbox' },
      });
      cb.checked = true;
      return cb;
    };
    this.#hlrViewCheckboxes = {
      front: makeViewCb('front'),
      top: makeViewCb('top'),
      right: makeViewCb('right'),
      iso: makeViewCb('iso'),
    };
    this.#hlrHiddenCheckbox = createEl('input', {
      testId: 'mach-hlr-hidden-checkbox',
      attrs: { type: 'checkbox' },
    });
    this.#hlrHiddenCheckbox.checked = true;

    this.#hlrGenerateBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Generate Orthographic HLR',
      testId: 'mach-hlr-generate-btn',
      attrs: { type: 'button' },
    });
    this.#hlrGenerateBtn.addEventListener('click', () => {
      callbacks.onGenerateHlr(this.#collectHlrParams());
    });

    this.#hlrStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Select source and views to generate analytic 1:1 orthographic HLR.',
      testId: 'mach-hlr-status',
    });
    this.#hlrSvgEl = createEl('div', {
      className: 'mach-svg-preview mach-hlr-preview',
      testId: 'mach-hlr-svg-preview',
    });

    this.#hlrExportDxfBtn = createEl('button', {
      className: 'studio-btn studio-input-grow',
      text: 'Export HLR DXF',
      testId: 'mach-hlr-export-dxf-btn',
      attrs: { type: 'button' },
    });
    this.#hlrExportDxfBtn.addEventListener('click', () => {
      callbacks.onExportHlrOrPackage('hlr-dxf', this.#collectHlrParams());
    });
    this.#hlrExportSvgBtn = createEl('button', {
      className: 'studio-btn studio-input-grow',
      text: 'Export HLR SVG',
      testId: 'mach-hlr-export-svg-btn',
      attrs: { type: 'button' },
    });
    this.#hlrExportSvgBtn.addEventListener('click', () => {
      callbacks.onExportHlrOrPackage('hlr-svg', this.#collectHlrParams());
    });
    this.#hlrExportPkgBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Export Bridgeport DRO Setup Package',
      testId: 'mach-hlr-export-package-btn',
      attrs: { type: 'button' },
    });
    this.#hlrExportPkgBtn.addEventListener('click', () => {
      callbacks.onExportHlrOrPackage('machining-setup-package', this.#collectHlrParams());
    });
    this.#hlrExportStatusEl = createEl('div', {
      className: 'studio-hint-text',
      text: '',
      testId: 'mach-hlr-export-status',
    });

    this.#hlrPane = createEl(
      'div',
      { className: 'mach-pane', testId: 'mach-hlr-pane' },
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'ANALYTIC ORTHOGRAPHIC HLR (D-01)' }),
        createEl('div', { className: 'studio-row' }, this.#hlrSourceSelect),
        createEl('div', { className: 'studio-row' }, this.#hlrConventionSelect),
        createEl(
          'div',
          { className: 'mach-views-row' },
          createEl('label', { className: 'mach-check-label' }, this.#hlrViewCheckboxes.front, 'Front'),
          createEl('label', { className: 'mach-check-label' }, this.#hlrViewCheckboxes.top, 'Top'),
          createEl('label', { className: 'mach-check-label' }, this.#hlrViewCheckboxes.right, 'Right'),
          createEl('label', { className: 'mach-check-label' }, this.#hlrViewCheckboxes.iso, 'Iso'),
          createEl('label', { className: 'mach-check-label' }, this.#hlrHiddenCheckbox, 'Hidden'),
        ),
        createEl('div', { className: 'studio-row' }, this.#hlrGenerateBtn),
        this.#hlrStatusEl,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: '1:1 MULTI-VIEW DRAWING & DRO PACKAGE' }),
        this.#hlrSvgEl,
        createEl('div', { className: 'studio-row' }, this.#hlrExportDxfBtn, this.#hlrExportSvgBtn),
        createEl('div', { className: 'studio-row' }, this.#hlrExportPkgBtn),
        this.#hlrExportStatusEl,
      ),
    );
    this.#hlrPane.hidden = true;

    const body = createEl(
      'div',
      { className: 'studio-drawer-body' },
      this.#errorEl,
      this.#matesPane,
      this.#sheetMetalPane,
      this.#hlrPane,
    );

    this.element = createEl(
      'section',
      {
        className: 'studio-drawer mach-panel',
        testId: 'machinery-panel',
        attrs: { 'aria-label': 'M5.2 and M5.3 Machinery Workbench Panel' },
      },
      header,
      this.#tabStrip.container,
      body,
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  #collectHlrParams(): HlrPreviewRequestParams {
    const views: StandardViewName[] = [];
    for (const v of ['front', 'top', 'right', 'iso'] as const) {
      if (this.#hlrViewCheckboxes[v].checked) {
        views.push(v);
      }
    }
    return {
      source: this.#hlrSourceSelect.value as HlrSourceKind,
      convention: this.#hlrConventionSelect.value as ProjectionAngleConvention,
      views,
      includeHiddenLines: this.#hlrHiddenCheckbox.checked,
    };
  }

  #updateMaterialBadge(materialPresetId: SheetMetalMaterialPresetId): void {
    const warn = getSheetMetalMaterialWarning(materialPresetId);
    this.#smRefBadgeEl.hidden = warn === null;
    this.#smRefBadgeEl.textContent = warn ?? '';
  }

  #handleAddQuickMate(): void {
    const kind = this.#quickMateKindSelect.value as QuickAddMateKind;
    const val = Number(this.#quickMateValueInput.value);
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

  render(st: MachineryRuntimeState): void {
    this.element.hidden = !st.open;
    if (!st.open) return;

    this.#tabStrip.setActive(st.activeTab);
    this.#matesPane.hidden = st.activeTab !== 'mates-clash';
    this.#sheetMetalPane.hidden = st.activeTab !== 'sheet-metal';
    this.#hlrPane.hidden = st.activeTab !== 'hlr';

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
          createEl('div', {
            className: 'studio-hint-text',
            text: hasAsm
              ? 'Click Solve Mates (SE3) to populate default preset mates.'
              : 'No assembly loaded. Load Gearbox or Voron above.',
          }),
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
            createEl(
              'div',
              {
                className: `mach-list-row${m.suppressed ? ' suppressed' : ''}`,
                testId: `mach-mate-row-${m.id}`,
              },
              createEl('span', { className: 'mach-row-text', text: m.label, title: m.id }),
              supBtn,
            ),
          );
        }
      }
    }

    if (st.mateResult !== null) {
      this.#mateStatusEl.dataset['status'] = st.mateResult.status;
      this.#mateStatusEl.dataset['maxLinearResidualMm'] =
        st.mateResult.maxLinearResidualMm.toExponential(3);
      this.#mateStatusEl.dataset['maxAngularResidualRad'] =
        st.mateResult.maxAngularResidualRad.toExponential(3);
      this.#mateStatusEl.dataset['remainingDof'] = String(st.mateResult.remainingDof);
      this.#mateStatusEl.dataset['conflictCount'] = String(
        st.mateResult.minimalConflictingMateIds.length,
      );
      this.#mateStatusEl.textContent = formatMateSolveSummary(st.mateResult);
    } else {
      delete this.#mateStatusEl.dataset['status'];
      delete this.#mateStatusEl.dataset['maxLinearResidualMm'];
      delete this.#mateStatusEl.dataset['maxAngularResidualRad'];
      delete this.#mateStatusEl.dataset['remainingDof'];
      delete this.#mateStatusEl.dataset['conflictCount'];
      this.#mateStatusEl.textContent = 'Load an assembly and click Solve Mates (SE3).';
    }

    if (st.interferenceResult !== null) {
      const ir = st.interferenceResult;
      this.#interferenceStatusEl.dataset['interferenceCount'] = String(ir.interferenceCount);
      this.#interferenceStatusEl.dataset['checkedPairs'] = String(ir.checkedPairs);
      this.#interferenceStatusEl.dataset['culledPairs'] = String(ir.culledPairs);
      this.#interferenceStatusEl.textContent = formatInterferenceSummary(ir);
    } else {
      delete this.#interferenceStatusEl.dataset['interferenceCount'];
      delete this.#interferenceStatusEl.dataset['checkedPairs'];
      delete this.#interferenceStatusEl.dataset['culledPairs'];
      this.#interferenceStatusEl.textContent =
        'SAP broad-phase + lazy OCCT distance + exact Common overlap volume.';
    }

    const clashSig = JSON.stringify([st.interferenceResult?.pairs ?? null, st.highlightedPathKey]);
    if (clashSig !== this.#lastClashRenderSig) {
      this.#lastClashRenderSig = clashSig;
      this.#clashListEl.replaceChildren();
      const pairs = st.interferenceResult?.pairs ?? [];
      if (st.interferenceResult !== null && pairs.length === 0) {
        this.#clashListEl.append(
          createEl('div', {
            className: 'studio-hint-text',
            text: '0 clashes / 0 contacts detected.',
          }),
        );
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
      this.#smStatusEl.textContent =
        `${sm.partName} · Flat ${sm.totalFlatLengthXMm.toFixed(1)}×${sm.totalFlatWidthYMm.toFixed(1)} mm · ` +
        `Area ${sm.areaMm2.toFixed(0)} mm² · ${String(sm.bendTable.length)} bends · ${String(sm.holeCount)} holes`;

      if (sm.flatPatternSvg !== this.#lastSmSvgSig) {
        this.#lastSmSvgSig = sm.flatPatternSvg;
        mountInlineSvg(this.#smSvgEl, sm.flatPatternSvg);
      }

      this.#smBendBodyEl.replaceChildren();
      for (const b of sm.bendTable) {
        this.#smBendBodyEl.append(
          createEl(
            'tr',
            { testId: `mach-sm-bend-${b.bendId}` },
            createEl('td', { text: b.bendId }),
            createEl('td', { text: b.direction.toUpperCase() }),
            createEl('td', { text: `${b.angleDeg.toFixed(1)}°` }),
            createEl('td', { text: b.bendAllowanceMm.toFixed(2) }),
            createEl('td', { text: b.ossbMm.toFixed(2) }),
            createEl('td', { text: b.bendDeductionMm.toFixed(2) }),
          ),
        );
      }

      this.#smDfmListEl.replaceChildren();
      for (const w of sm.dfmWarnings) {
        this.#smDfmListEl.append(
          createEl('div', {
            className: 'mach-dfm-item',
            text: `[${w.code}] ${w.message}`,
          }),
        );
      }
    } else {
      delete this.#smStatusEl.dataset['state'];
      delete this.#smStatusEl.dataset['bendCount'];
      delete this.#smStatusEl.dataset['areaMm2'];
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
    this.#hlrGenerateBtn.disabled = st.busy;
    this.#hlrExportDxfBtn.disabled = st.busy;
    this.#hlrExportSvgBtn.disabled = st.busy;
    this.#hlrExportPkgBtn.disabled = st.busy;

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
    } else {
      delete this.#hlrStatusEl.dataset['state'];
      delete this.#hlrStatusEl.dataset['viewCount'];
      delete this.#hlrStatusEl.dataset['visibleEdges'];
      delete this.#hlrStatusEl.dataset['hiddenEdges'];
      this.#hlrStatusEl.textContent =
        'Select source and views to generate analytic 1:1 orthographic HLR.';
      if (this.#lastHlrSvgSig !== '') {
        this.#lastHlrSvgSig = '';
        this.#hlrSvgEl.replaceChildren();
      }
    }

    if (st.lastHlrExport !== null) {
      this.#hlrExportStatusEl.dataset['state'] = 'valid';
      this.#hlrExportStatusEl.textContent = `Exported ${st.lastHlrExport.filename} (${formatByteCount(st.lastHlrExport.bytes)}) · ${st.lastHlrExport.summary}`;
    } else {
      delete this.#hlrExportStatusEl.dataset['state'];
      this.#hlrExportStatusEl.textContent = '';
    }
  }
}
