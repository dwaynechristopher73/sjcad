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
import { toCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import type {
  BellevilleMaterialId,
  BoltLubricationPresetId,
  BoltPropertyClassId,
  RadialCamMotionLaw,
  SpringsBenchMode,
  SpringWireMaterialId,
  TorsionLoadingDirection,
} from '@sjcad/assembly';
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
  applyDataset,
  bindMmFields,
  sel,
  clearDataset,
  createActionButton,
  createBadge,
  createDataTable,
  createDivRow,
  createDrawerHeader,
  createFieldGroup,
  createHintText,
  createMachCheckLabel,
  createMachDetails,
  createMachFieldLabel,
  createPanelSection,
  createStatusBanner,
  createStatusLine,
  createStudioRow,
  createTableRow,
  createTabStrip,
  createTextField,
  displayUnitSuffix,
  formatByteCount,
  formatDisplayLengthValue,
  hiddenEl,
  makeNumInput,
  mountSvgPreview,
  setDisabled,
  setStatusBox,
  syncBannerText,
  syncDisplayLengthFields,
  syncUnitFieldGroup,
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
  MachineryMechanismsMode,
  MachineryMechanismsReportPayload,
  MachinerySpringsReportPayload,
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
  if (res.mechanismsReport !== undefined) {
    return formatMechanismsSummary(res.mechanismsReport);
  }
  if (res.springsReport !== undefined) {
    return formatSpringsSummary(res.springsReport);
  }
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

function formatMechanismsSummary(r: MachineryMechanismsReportPayload): string {
  const tag = r.passed ? 'PASS' : 'WARN';
  if (r.mode === 'four-bar') {
    return `4-Bar (${r.grashofClass ?? 'n/a'}) · μmin ${r.minTransmissionAngleDeg?.toFixed(2) ?? 'n/a'}° · ${tag}`;
  }
  if (r.mode === 'crank-slider') {
    return `Crank-Slider · Stroke ${r.crankSliderStrokeMm?.toFixed(3) ?? 'n/a'} mm · QR ${r.quickReturnRatio?.toFixed(4) ?? 'n/a'} · ${tag}`;
  }
  if (r.mode === 'radial-cam') {
    return `Radial Cam · αmax ${r.camMaxPressureAngleDeg?.toFixed(2) ?? 'n/a'}° · ρmin ${r.camMinConvexRadiusMm?.toFixed(2) ?? 'n/a'} mm${r.camHasUndercut ? ' · UNDERCUT' : ''} · ${tag}`;
  }
  return `Bolt C=${r.boltStiffnessFactorC?.toFixed(3) ?? 'n/a'} · n0=${r.boltSeparationFactorN0?.toFixed(2) ?? 'n/a'} · ${r.boltProofUtilizationPct?.toFixed(1) ?? 'n/a'}% Fp · Le(Al)=${r.boltMinEngagementAlMm?.toFixed(2) ?? 'n/a'} mm · Shaft ${r.shaftTwistDegPerM?.toFixed(2) ?? 'n/a'}°/m · Key ${r.governingKeyMode} ${r.keyCrushingSafetyFactor?.toFixed(2) ?? 'n/a'} (shear ${r.keyShearSafetyFactor?.toFixed(2) ?? 'n/a'}) · ${tag}`;
}

function formatSpringsSummary(r: MachinerySpringsReportPayload): string {
  const tag = r.passed ? 'PASS' : 'FAIL';
  const f2 = (v: number | null): string => v?.toFixed(2) ?? 'n/a';
  return r.mode === 'helical-compression'
    ? `Compression k=${f2(r.springRateNPerMm)} N/mm · Kw=${r.wahlFactorKw?.toFixed(3) ?? 'n/a'} · ns=${r.staticSafetyFactor.toFixed(2)} · nf=${r.fatigueSafetyFactor.toFixed(2)} · ${tag}`
    : r.mode === 'helical-torsion'
      ? `Torsion k=${f2(r.springRateNPerMm)} N·mm/° · ny=${r.staticSafetyFactor.toFixed(2)} · nf=${r.fatigueSafetyFactor.toFixed(2)} · clr=${r.arborClearanceMm !== null ? `${r.arborClearanceMm.toFixed(2)} mm` : 'n/a'} · ${tag}`
      : `Belleville (${r.bellevilleRegime ?? 'n/a'}) · Fload=${r.stackForceLoadingN?.toFixed(1) ?? 'n/a'} N · hyst=${r.hysteresisBandwidthPct?.toFixed(1) ?? 'n/a'}% · nf=${r.fatigueSafetyFactor.toFixed(2)} · ${tag}`;
}

function mountInlineSvg(container: HTMLElement, svgText: string): void {
  mountSvgPreview(container, svgText);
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
  readonly #asmClearBtn: HTMLButtonElement;
  readonly #mateListEl: HTMLDivElement;
  readonly #addMateBtn: HTMLButtonElement;
  readonly #mateStatusEl: HTMLDivElement;
  readonly #interferenceStatusEl: HTMLDivElement;
  readonly #clashListEl: HTMLDivElement;

  // Tab 2: Sheet Metal
  readonly #smMaterialSelect: HTMLSelectElement;
  readonly #smRefBadgeEl: HTMLDivElement;
  readonly #smKFactorInput: HTMLInputElement;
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
  readonly #mechanismsControlsEl: HTMLDivElement;
  readonly #mechanismsReportEl: HTMLDivElement;
  readonly #springsControlsEl: HTMLDivElement;
  readonly #springsReportEl: HTMLDivElement;
  readonly #hlrStatusEl: HTMLDivElement;
  readonly #hlrSvgEl: HTMLDivElement;
  readonly #hlrExportStatusEl: HTMLDivElement;
  readonly #d02PreviewSheetSelect: HTMLSelectElement;
  readonly #d02SheetModeSelect: HTMLSelectElement;
  readonly #d02ExportSvgBtn: HTMLButtonElement;
  readonly #d02ExportDxfBtn: HTMLButtonElement;
  readonly #d02ExportStepPmiBtn: HTMLButtonElement;
  readonly #d02GdtStatusEl: HTMLSpanElement;
  readonly #pmiControlsEl: HTMLDivElement;
  readonly #pmiStackStatusEl: HTMLDivElement;
  readonly #pmiContributorsListEl: HTMLDivElement;
  readonly #busyBtns: readonly HTMLButtonElement[];
  readonly #syncUnit: (u: DisplayUnit) => void;

  #displayUnit: DisplayUnit = 'mm';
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

    const mmVals = {
      clr: 0, qm: 15, smT: 2, smR: 2, smL: 45,
      secOff: 0, detX: 0, detY: 0, detR: 15,
      gdtTol: 0.025, lsl: 39.9, usl: 40.1, fos: 10.01,
      mechShaftDia: 25,
      sprWireDia: 2.5, sprMeanDia: 20, sprFreeLen: 60, sprBelOd: 50,
    };
    const tinyNum = (testId: string, ariaLabel: string, value: number | string, stepOrPh: string, min?: string, full?: boolean) =>
      typeof value === 'string'
        ? createTextField({ testId, ariaLabel, value, placeholder: stepOrPh })
        : makeNumInput(testId, ariaLabel, value, min, undefined, stepOrPh, full ? 'studio-input' : 'studio-input mach-num-sm');

    // ===== TAB 1: MATES & CLASH =====
    const asmPresetSelect = sel<AssemblyPresetId>('mach-asm-preset', 'Machinery Assembly Preset', 'gearbox-subassembly');
    const asmLoadBtn = createActionButton('Load Assembly', 'mach-asm-load-btn', () => callbacks.onLoadAssembly(asmPresetSelect.value as AssemblyPresetId), 'studio-btn studio-btn-accent');
    this.#asmClearBtn = createActionButton('Clear', 'mach-asm-clear-btn', () => callbacks.onClearAssembly());

    this.#mateListEl = createFieldGroup('mach-list', 'mach-mate-list');
    const quickMateKindSelect = sel<QuickAddMateKind>('mach-quick-mate-kind', 'Quick-Add Mate Kind', 'coincident');
    const quickMateValueInput = tinyNum('mach-quick-mate-value', 'Mate Parameter Value', 15, '1');
    const syncQuickVal = (): void => {
      const raw = Number(quickMateValueInput.value);
      const kind = quickMateKindSelect.value as QuickAddMateKind;
      mmVals.qm = !Number.isFinite(raw) ? Number.NaN : kind === 'distance' || kind === 'limits' ? toCanonicalMm(raw, this.#displayUnit) : raw;
    };
    quickMateValueInput.addEventListener('input', syncQuickVal);
    quickMateValueInput.addEventListener('change', syncQuickVal);

    this.#addMateBtn = createActionButton('+ Mate', 'mach-add-mate-btn', () => {
      const kind = quickMateKindSelect.value as QuickAddMateKind;
      const val = mmVals.qm;
      const isGearbox = (asmPresetSelect.value as AssemblyPresetId) === 'gearbox-subassembly';
      const bodyA = isGearbox ? (kind === 'gear_ratio' ? 'sub-input' : 'sub-housing') : 'rail-front';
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
        ...(kind === 'limits' ? { limitMin: 0, limitMax: Number.isFinite(val) && val > 0 ? val : 20 } : {}),
      };
      this.#localMates = [...this.#localMates, newMate];
      this.#callbacks.onSolveMates(this.#localMates);
    });
    const solveMatesBtn = createActionButton(
      'Solve Mates (SE3)',
      'mach-solve-mates-btn',
      () => callbacks.onSolveMates(this.#localMates.length > 0 ? this.#localMates : undefined),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#mateStatusEl = createStatusLine('mach-mate-status', 'Load an assembly and click Solve Mates (SE3).');

    const clearanceLabelEl = createBadge('Clearance (mm)', 'studio-hint-text');
    const clearanceInput = tinyNum('mach-clearance-input', 'Clearance Limit', 0, '0.5', '0');
    const seedClashCheckbox = createEl('input', { testId: 'mach-seed-clash-checkbox', attrs: { type: 'checkbox' } });
    const runInterferenceBtn = createActionButton(
      'Run Exact B-Rep Clash Check',
      'mach-run-interference-btn',
      () => callbacks.onRunInterference({ clearanceLimitMm: mmVals.clr, seedDemoClash: seedClashCheckbox.checked }),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#interferenceStatusEl = createStatusLine('mach-interference-status', 'SAP broad-phase + lazy OCCT distance + exact Common overlap volume.');
    this.#clashListEl = createFieldGroup('mach-list', 'mach-clash-list');

    this.#matesPane = createFieldGroup(
      'mach-pane',
      'mach-mates-clash-pane',
      createPanelSection('ASSEMBLY SESSION', createStudioRow(asmPresetSelect, asmLoadBtn, this.#asmClearBtn)),
      createPanelSection(
        '3D MATES & SE(3) SOLVER',
        this.#mateListEl,
        createStudioRow(quickMateKindSelect, quickMateValueInput, this.#addMateBtn),
        createStudioRow(solveMatesBtn),
        this.#mateStatusEl,
      ),
      createPanelSection(
        'EXACT B-REP INTERFERENCE (A-05)',
        createStudioRow(clearanceLabelEl, clearanceInput, createMachCheckLabel(seedClashCheckbox, 'Seed Clash Demo')),
        createStudioRow(runInterferenceBtn),
        this.#interferenceStatusEl,
        this.#clashListEl,
      ),
    );

    // ===== TAB 2: SHEET METAL =====
    const smThicknessInput = tinyNum('mach-sm-thickness', 'Thickness', 2, '0.5');
    const smRadiusInput = tinyNum('mach-sm-radius', 'Inside Bend Radius', 2, '0.5');
    const smAngleInput = tinyNum('mach-sm-angle', 'Bend Angle (deg)', 90, '5');
    const smFlangeLenInput = tinyNum('mach-sm-flange-len', 'Flange Length', 45, '5');
    const smPresetSelect = sel<SheetMetalPresetId>('mach-sm-preset', 'Sheet Metal Preset', 'l-bracket', undefined, (preset) => {
      const d = getSheetMetalPresetDefaults(preset);
      mmVals.smT = d.thicknessMm;
      mmVals.smR = d.insideBendRadiusMm;
      mmVals.smL = d.flangeLengthMm;
      smThicknessInput.value = formatDisplayLengthValue(mmVals.smT, this.#displayUnit);
      smRadiusInput.value = formatDisplayLengthValue(mmVals.smR, this.#displayUnit);
      smAngleInput.value = String(d.bendAngleDeg);
      smFlangeLenInput.value = formatDisplayLengthValue(mmVals.smL, this.#displayUnit);
    });
    this.#smMaterialSelect = sel<SheetMetalMaterialPresetId>('mach-sm-material', 'Sheet Metal Alloy Preset', 'mild_steel_crs', undefined, () =>
      this.#updateMaterialBadge(),
    );
    this.#smRefBadgeEl = createEl('div', {
      className: 'studio-badge-warn',
      text: TEST5_REFERENCE_BADGE_TEXT,
      testId: 'mach-sm-ref-badge',
      dataset: { calibrated: 'false' },
    });

    this.#smKFactorInput = makeNumInput('mach-sm-kfactor-override', 'K-Factor Override (Test 5)', undefined, '0.05', '0.95', '0.01', 'studio-input mach-num-sm', 'Auto (preset K)');
    this.#smKFactorInput.addEventListener('input', () => this.#updateMaterialBadge());
    this.#smKFactorInput.addEventListener('change', () => this.#updateMaterialBadge());

    const smThicknessLbl = createMachFieldLabel('Thick (mm)', smThicknessInput);
    const smRadiusLbl = createMachFieldLabel('Inside R', smRadiusInput);
    const smFlangeLenLbl = createMachFieldLabel('Flange L', smFlangeLenInput);

    const smBuildBtn = createActionButton(
      'Build 3D + Flat Pattern',
      'mach-sm-build-btn',
      () => {
        const materialPresetId = this.#smMaterialSelect.value as SheetMetalMaterialPresetId;
        const rawKf = this.#smKFactorInput.value.trim();
        const kFactorOverride = rawKf.length > 0 ? Number(rawKf) : (this.#getCalibratedProfileKFactor(materialPresetId) ?? undefined);
        callbacks.onBuildSheetMetal({
          preset: smPresetSelect.value as SheetMetalPresetId,
          materialPresetId,
          thicknessMm: mmVals.smT,
          insideBendRadiusMm: mmVals.smR,
          bendAngleDeg: Number(smAngleInput.value),
          flangeLengthMm: mmVals.smL,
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

    this.#sheetMetalPane = hiddenEl(
      createFieldGroup(
        'mach-pane',
        'mach-sheet-metal-pane',
        createPanelSection(
          'SHEET METAL PRESET & ALLOY (U-07)',
          createStudioRow(smPresetSelect, this.#smMaterialSelect),
          this.#smRefBadgeEl,
          createDivRow('mach-param-grid', smThicknessLbl, smRadiusLbl, createMachFieldLabel('Angle (°)', smAngleInput), smFlangeLenLbl),
          createStudioRow(createMachFieldLabel('K-Factor Override', this.#smKFactorInput)),
          createStudioRow(smBuildBtn, this.#smClearBtn),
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
      ),
    );

    // ===== TAB 3: HLR 2D DRAWING =====
    this.#hlrSourceSelect = sel<HlrSourceKind>('mach-hlr-source', 'HLR Source Solid', 'active-document', undefined, (v) => {
      this.#mechanismsControlsEl.hidden = v !== 'mechanisms-bench';
      this.#springsControlsEl.hidden = v !== 'springs-belleville-bench';
    });
    const mechModeSelect = sel<MachineryMechanismsMode>('mach-mech-mode', 'Mechanisms Analysis Mode', 'four-bar');
    const mechCamLawSelect = sel<RadialCamMotionLaw>('mach-mech-cam-law', 'Radial Disc Cam Motion Law', 'cycloidal');
    const mechRpmInput = tinyNum('mach-mech-crank-rpm', 'Input Crank / Cam Speed (RPM)', 120, '10', '1', true);
    const mechBoltClassSelect = sel<BoltPropertyClassId>('mach-mech-bolt-class', 'ISO Metric Bolt Property Class', '10.9');
    mechBoltClassSelect.value = '10.9';
    const mechBoltLubeSelect = sel<BoltLubricationPresetId>('mach-mech-bolt-lube', 'Bolt Lubrication & Nut Factor K', 'dry-black-oxide');
    const mechBoltLoadInput = tinyNum('mach-mech-bolt-load-n', 'External Bolted-Joint Tensile Load (N)', 20000, '500', '0', true);
    const mechShaftDiaInput = tinyNum('mach-mech-shaft-dia-mm', 'Shaft Outer Diameter', 25, '1', '6', true);
    const mechShaftDiaLbl = createMachFieldLabel('Shaft Ø (mm)', mechShaftDiaInput);
    const mechShaftTorqueInput = tinyNum('mach-mech-shaft-torque-nm', 'Transmitted Shaft Torque (N·m)', 120, '10', '0', true);
    this.#mechanismsReportEl = createStatusLine('mach-mechanisms-report', 'Click Generate Orthographic HLR to evaluate mechanisms & joints.');
    this.#mechanismsControlsEl = hiddenEl(
      createEl(
        'div',
        { className: 'mach-mechanisms-controls', testId: 'mach-mechanisms-controls' },
        createStudioRow(createMachFieldLabel('Mode', mechModeSelect), createMachFieldLabel('Cam Law', mechCamLawSelect)),
        createStudioRow(createMachFieldLabel('Crank RPM', mechRpmInput), createMachFieldLabel('Bolt Class', mechBoltClassSelect)),
        createStudioRow(createMachFieldLabel('Lubrication', mechBoltLubeSelect), createMachFieldLabel('Bolt Load (N)', mechBoltLoadInput)),
        createStudioRow(mechShaftDiaLbl, createMachFieldLabel('Torque (N·m)', mechShaftTorqueInput)),
        this.#mechanismsReportEl,
      ),
    );
    const sprModeSelect = sel<SpringsBenchMode>('mach-spr-mode', 'Springs & Belleville Bench Mode', 'helical-compression');
    const sprWireMatSelect = sel<SpringWireMaterialId>('mach-spr-wire-mat', 'Helical Spring Wire Alloy', 'music-wire-a228');
    const sprBelMatSelect = sel<BellevilleMaterialId>('mach-spr-belleville-mat', 'Belleville Disc Spring Alloy', '51CrV4-spring-steel');
    const sprDirSelect = sel<TorsionLoadingDirection>('mach-spr-direction', 'Torsion Spring Loading Direction', 'wind-up');
    const sprWireDiaInput = tinyNum('mach-spr-wire-dia-mm', 'Spring Wire Diameter', 2.5, '0.1', '0.1', true);
    const sprWireDiaLbl = createMachFieldLabel('Wire Ø (mm)', sprWireDiaInput);
    const sprMeanDiaInput = tinyNum('mach-spr-mean-dia-mm', 'Mean Coil Diameter', 20, '0.5', '1', true);
    const sprMeanDiaLbl = createMachFieldLabel('Mean Ø (mm)', sprMeanDiaInput);
    const sprFreeLenInput = tinyNum('mach-spr-free-len-mm', 'Spring Free Length', 60, '1', '2', true);
    const sprFreeLenLbl = createMachFieldLabel('Free L0 (mm)', sprFreeLenInput);
    const sprBelOdInput = tinyNum('mach-spr-belleville-od-mm', 'Belleville Outer Diameter', 50, '1', '5', true);
    const sprBelOdLbl = createMachFieldLabel('Disc OD (mm)', sprBelOdInput);
    const sprH0RatioInput = tinyNum('mach-spr-belleville-h0-ratio', 'Belleville Cone Ratio h0/t', 0.6, '0.05', '0.05', true);
    const sprStackParInput = tinyNum('mach-spr-stack-parallel', 'Belleville Parallel Discs (np)', 1, '1', '1', true);
    this.#springsReportEl = createStatusLine('mach-springs-report', 'Click Generate Orthographic HLR to evaluate helical & Belleville springs.');
    this.#springsControlsEl = hiddenEl(
      createEl(
        'div',
        { className: 'mach-mechanisms-controls', testId: 'mach-springs-controls' },
        createStudioRow(createMachFieldLabel('Mode', sprModeSelect), createMachFieldLabel('Direction', sprDirSelect)),
        createStudioRow(createMachFieldLabel('Wire Alloy', sprWireMatSelect), createMachFieldLabel('Disc Alloy', sprBelMatSelect)),
        createStudioRow(sprWireDiaLbl, sprMeanDiaLbl),
        createStudioRow(sprFreeLenLbl, sprBelOdLbl),
        createStudioRow(createMachFieldLabel('Cone h0/t', sprH0RatioInput), createMachFieldLabel('Parallel np', sprStackParInput)),
        this.#springsReportEl,
      ),
    );
    const hlrConventionSelect = sel<ProjectionAngleConvention>('mach-hlr-convention', 'Projection Angle Convention', 'third-angle');
    const hlrViews = {
      front: createEl('input', { testId: 'mach-hlr-view-front', attrs: { type: 'checkbox', checked: 'checked' } }),
      top: createEl('input', { testId: 'mach-hlr-view-top', attrs: { type: 'checkbox', checked: 'checked' } }),
      right: createEl('input', { testId: 'mach-hlr-view-right', attrs: { type: 'checkbox', checked: 'checked' } }),
      iso: createEl('input', { testId: 'mach-hlr-view-iso', attrs: { type: 'checkbox', checked: 'checked' } }),
    };
    const hlrHiddenCheckbox = createEl('input', { testId: 'mach-hlr-hidden-checkbox', attrs: { type: 'checkbox', checked: 'checked' } });

    // D-02 Dimensioned Technical Drawing Sheet controls inside collapsed <details>
    const d02FormatSelect = sel<DrawingSheetFormatId>('mach-d02-format', 'Drawing Sheet Format', 'ISO-A3');
    const d02ScaleSelect = sel('mach-d02-scale', 'Base Sheet Scale', 'auto');
    const d02AutoDimsCb = createEl('input', { testId: 'mach-d02-auto-dims', attrs: { type: 'checkbox', checked: 'checked' } });
    const d02SectionCb = createEl('input', { testId: 'mach-d02-section-enabled', attrs: { type: 'checkbox' } });
    const d02SectionAxisSelect = sel<DrawingSectionAxis>('mach-d02-section-axis', 'Section A-A Axis', 'Y');
    const d02SectionOffsetInput = tinyNum('mach-d02-section-offset', 'Section A-A Offset', 0, '1', undefined, true);
    const d02DetailCb = createEl('input', { testId: 'mach-d02-detail-enabled', attrs: { type: 'checkbox' } });
    const d02DetailScaleSelect = sel('mach-d02-detail-scale', 'Detail Magnification (× base scale)', '2');
    const d02DetailCxInput = tinyNum('mach-d02-detail-cx', 'Detail Center X', 0, '1', undefined, true);
    const d02DetailCyInput = tinyNum('mach-d02-detail-cy', 'Detail Center Y', 0, '1', undefined, true);
    const d02DetailRadiusInput = tinyNum('mach-d02-detail-radius', 'Detail Clip Radius', 15, '1', '0.01', true);
    const d02SectionOffsetLbl = createMachFieldLabel('Offset (mm)', d02SectionOffsetInput);
    const d02DetailCxLbl = createMachFieldLabel('Detail X (mm)', d02DetailCxInput);
    const d02DetailCyLbl = createMachFieldLabel('Detail Y (mm)', d02DetailCyInput);
    const d02DetailRadiusLbl = createMachFieldLabel('Detail R (mm)', d02DetailRadiusInput);

    const d02TitleInput = tinyNum('mach-d02-title', 'Drawing Title', 'Machined Part', 'Drawing Title');
    const d02PartNumInput = tinyNum('mach-d02-part-number', 'Part Number', 'SJ-1001', 'Part #');
    const d02RevisionInput = tinyNum('mach-d02-revision', 'Revision', 'A', 'Rev');

    // D-02 Phase 2 GD&T / Multi-Sheet PDF / DRO Hole Table controls inside collapsed sibling <details>
    const d02GdtEnabledCb = createEl('input', { testId: 'mach-d02-gdt-enabled', attrs: { type: 'checkbox' } });
    const d02DroTableEnabledCb = createEl('input', { testId: 'mach-d02-dro-table-enabled', attrs: { type: 'checkbox' } });
    const d02GdtCharSelect = sel<GdtCharacteristicId>('mach-d02-gdt-char', 'GD&T Geometric Characteristic', 'position');
    const d02GdtModifierSelect = sel<GdtMaterialModifier>('mach-d02-gdt-modifier', 'GD&T Material Condition Modifier', 'MMC');
    const d02GdtTolInput = tinyNum('mach-d02-gdt-tol', 'GD&T Tolerance', 0.025, '0.005', '0.0001', true);
    const d02GdtTolLbl = createMachFieldLabel('Tol (mm)', d02GdtTolInput);

    // Contextual Option C 3D PMI + H-04 Stack-Up controls (hidden unless sheet mode === 'mbd-3d-pmi')
    const pmiGapAxisSelect = sel('mach-pmi-3d-gap-axis', '3D PMI Stack-Up Loop Axis', 'Z');
    const pmiLslInput = tinyNum('mach-pmi-3d-lsl', 'Stack-Up Lower Spec Limit (LSL)', 39.9, '0.01', undefined, true);
    const pmiUslInput = tinyNum('mach-pmi-3d-usl', 'Stack-Up Upper Spec Limit (USL)', 40.1, '0.01', undefined, true);
    const pmiFosActualInput = tinyNum('mach-pmi-3d-fos-actual', 'Actual Feature Size for MMC/LMC Bonus', 10.01, '0.002', '0.001', true);
    bindMmFields(mmVals, () => this.#displayUnit, [
      [clearanceInput, 'clr'],
      [smThicknessInput, 'smT'],
      [smRadiusInput, 'smR'],
      [smFlangeLenInput, 'smL'],
      [mechShaftDiaInput, 'mechShaftDia'],
      [sprWireDiaInput, 'sprWireDia'],
      [sprMeanDiaInput, 'sprMeanDia'],
      [sprFreeLenInput, 'sprFreeLen'],
      [sprBelOdInput, 'sprBelOd'],
      [d02SectionOffsetInput, 'secOff'],
      [d02DetailCxInput, 'detX'],
      [d02DetailCyInput, 'detY'],
      [d02DetailRadiusInput, 'detR'],
      [d02GdtTolInput, 'gdtTol'],
      [pmiLslInput, 'lsl'],
      [pmiUslInput, 'usl'],
      [pmiFosActualInput, 'fos'],
    ]);
    const pmiLslLbl = createMachFieldLabel('LSL (mm)', pmiLslInput);
    const pmiUslLbl = createMachFieldLabel('USL (mm)', pmiUslInput);
    const pmiFosActualLbl = createMachFieldLabel('Actual Size (mm)', pmiFosActualInput);
    const pmiShowDatumsCb = createEl('input', { testId: 'mach-pmi-3d-show-datums-cb', attrs: { type: 'checkbox', checked: 'checked' } });
    pmiShowDatumsCb.checked = true;
    pmiShowDatumsCb.addEventListener('change', () => callbacks.onTogglePmi3DDatums?.(pmiShowDatumsCb.checked));

    const collectHlrParams = (includeDrawingSheet = false, includePhase2 = false): HlrPreviewRequestParams => {
      const views = (['front', 'top', 'right', 'iso'] as const).filter((v) => hlrViews[v].checked);
      const rawScale = d02ScaleSelect.value;
      const parsedScale: number | 'auto' = rawScale === 'auto' ? 'auto' : Number(rawScale);
      const displayUnit: DrawingDisplayUnit =
        this.#displayUnit === 'um' || this.#displayUnit === 'in' ? this.#displayUnit : 'mm';
      const isMbd = this.#d02SheetModeSelect.value === 'mbd-3d-pmi';
      const source = this.#hlrSourceSelect.value as HlrSourceKind;
      const isMech = source === 'mechanisms-bench';
      const isSpr = source === 'springs-belleville-bench';
      return {
        source,
        convention: hlrConventionSelect.value as ProjectionAngleConvention,
        views: (isMech || isSpr) && views.length === 0 ? ['front'] : views,
        includeHiddenLines: hlrHiddenCheckbox.checked,
        ...(isMech
          ? {
              mechanisms: {
                mode: mechModeSelect.value as MachineryMechanismsMode,
                camLaw: mechCamLawSelect.value as RadialCamMotionLaw,
                crankRpm: Number(mechRpmInput.value) || 120,
                boltClass: mechBoltClassSelect.value as BoltPropertyClassId,
                boltLubrication: mechBoltLubeSelect.value as BoltLubricationPresetId,
                boltExternalLoadN: Number(mechBoltLoadInput.value) || 0,
                shaftDiameterMm: mmVals.mechShaftDia,
                shaftTorqueNm: Number(mechShaftTorqueInput.value) || 0,
              },
            }
          : {}),
        ...(isSpr
          ? {
              springs: {
                mode: sprModeSelect.value as SpringsBenchMode,
                wireMaterialId: sprWireMatSelect.value as SpringWireMaterialId,
                bellevilleMaterialId: sprBelMatSelect.value as BellevilleMaterialId,
                torsionDirection: sprDirSelect.value as TorsionLoadingDirection,
                wireDiameterMm: mmVals.sprWireDia,
                meanCoilDiameterMm: mmVals.sprMeanDia,
                freeLengthMm: mmVals.sprFreeLen,
                bellevilleOuterDiameterMm: mmVals.sprBelOd,
                bellevilleH0OverTRatio: Number(sprH0RatioInput.value) || 0.6,
                bellevilleParallelCount: Math.max(1, Math.round(Number(sprStackParInput.value) || 1)),
              },
            }
          : {}),
        ...(includeDrawingSheet
          ? {
              drawingSheet: {
                enabled: true,
                sheetFormat: d02FormatSelect.value as DrawingSheetFormatId,
                scale: parsedScale,
                displayUnit,
                autoDimensions: d02AutoDimsCb.checked,
                sectionEnabled: d02SectionCb.checked,
                sectionAxis: d02SectionAxisSelect.value as DrawingSectionAxis,
                sectionOffsetMm: mmVals.secOff,
                detailEnabled: d02DetailCb.checked,
                detailCenterXMm: mmVals.detX,
                detailCenterYMm: mmVals.detY,
                detailRadiusMm: mmVals.detR,
                detailScaleMultiplier: Number(d02DetailScaleSelect.value) || 2,
                title: d02TitleInput.value.trim() || 'Machined Part',
                partNumber: d02PartNumInput.value.trim() || 'SJ-1001',
                revision: d02RevisionInput.value.trim() || 'A',
                ...(includePhase2
                  ? {
                      gdtEnabled: isMbd ? true : d02GdtEnabledCb.checked,
                      gdtCharacteristic: d02GdtCharSelect.value as GdtCharacteristicId,
                      gdtToleranceMm: mmVals.gdtTol,
                      gdtModifier: d02GdtModifierSelect.value as GdtMaterialModifier,
                      gdtIncludeDatums: isMbd ? true : d02GdtEnabledCb.checked,
                      droHoleTableEnabled: d02DroTableEnabledCb.checked,
                      multiSheetMode: (isMbd ? 'multi-sheet' : this.#d02SheetModeSelect.value) as MultiSheetDrawingMode,
                      previewSheetIndex: Number(this.#d02PreviewSheetSelect.value) || 0,
                      ...(isMbd
                        ? {
                            pmi3d: {
                              enabled: true as const,
                              gapAxis: pmiGapAxisSelect.value as 'X' | 'Y' | 'Z',
                              lslMm: mmVals.lsl,
                              uslMm: mmVals.usl,
                              fosActualMm: mmVals.fos,
                              showDatums: pmiShowDatumsCb.checked,
                            },
                          }
                        : {}),
                    }
                  : {}),
              },
            }
          : {}),
      };
    };

    const hlrGenerateBtn = createActionButton('Generate Orthographic HLR', 'mach-hlr-generate-btn', () => callbacks.onGenerateHlr(collectHlrParams()), 'studio-btn studio-btn-accent studio-input-grow');
    this.#hlrStatusEl = createStatusLine('mach-hlr-status', 'Select source and views to generate analytic 1:1 orthographic HLR.');
    this.#hlrSvgEl = createFieldGroup('mach-svg-preview mach-hlr-preview', 'mach-hlr-svg-preview');

    const hlrExportDxfBtn = createActionButton('Export HLR DXF', 'mach-hlr-export-dxf-btn', () => callbacks.onExportHlrOrPackage('hlr-dxf', collectHlrParams()), 'studio-btn studio-input-grow');
    const hlrExportSvgBtn = createActionButton('Export HLR SVG', 'mach-hlr-export-svg-btn', () => callbacks.onExportHlrOrPackage('hlr-svg', collectHlrParams()), 'studio-btn studio-input-grow');
    const hlrExportPkgBtn = createActionButton('Export Bridgeport DRO Setup Package', 'mach-hlr-export-package-btn', () => callbacks.onExportHlrOrPackage('machining-setup-package', collectHlrParams()), 'studio-btn studio-btn-accent studio-input-grow');
    this.#hlrExportStatusEl = createHintText('', 'studio-hint-text', 'mach-hlr-export-status');

    const d02GenerateBtn = createActionButton('Generate Drawing Sheet (D-02)', 'mach-d02-generate-btn', () => callbacks.onGenerateHlr(collectHlrParams(true)), 'studio-btn studio-btn-accent studio-input-grow');
    const d02ExportPdfBtn = createActionButton('Export Drawing PDF (1:1)', 'mach-d02-export-pdf-btn', () => callbacks.onExportHlrOrPackage('drawing-pdf', collectHlrParams(true)), 'studio-btn studio-btn-accent studio-input-grow');
    this.#d02ExportSvgBtn = createActionButton('Export Drawing SVG', 'mach-d02-export-svg-btn', () => callbacks.onExportHlrOrPackage('drawing-svg', collectHlrParams(true)), 'studio-btn studio-input-grow');
    this.#d02ExportDxfBtn = createActionButton('Export Drawing DXF', 'mach-d02-export-dxf-btn', () => callbacks.onExportHlrOrPackage('drawing-dxf', collectHlrParams(true)), 'studio-btn studio-input-grow');
    this.#d02ExportStepPmiBtn = createActionButton('Export STEP AP242 + PMI (X-04)', 'mach-d02-export-step-pmi-btn', () => callbacks.onExportHlrOrPackage('step-ap242-pmi', collectHlrParams(true, true)), 'studio-btn studio-btn-accent studio-input-grow');

    const mkD02Details = createMachDetails;
    const d02Details = mkD02Details(
      'mach-d02-details',
      'mach-d02-summary',
      'Dimensioned Technical Drawing Sheet (D-02 — PDF / SVG / DXF)',
      createStudioRow(d02FormatSelect, d02ScaleSelect),
      createDivRow(
        'mach-views-row',
        createMachCheckLabel(d02AutoDimsCb, 'Auto Dimensions'),
        createMachCheckLabel(d02SectionCb, 'Section A-A'),
        createMachCheckLabel(d02DetailCb, 'Detail B'),
      ),
      createStudioRow(createMachFieldLabel('Section Axis', d02SectionAxisSelect), d02SectionOffsetLbl),
      createStudioRow(createMachFieldLabel('Detail Magnification (× base scale)', d02DetailScaleSelect)),
      createStudioRow(d02DetailCxLbl, d02DetailCyLbl, d02DetailRadiusLbl),
      createStudioRow(createMachFieldLabel('Title', d02TitleInput), createMachFieldLabel('Part #', d02PartNumInput), createMachFieldLabel('Rev', d02RevisionInput)),
      createStudioRow(d02GenerateBtn),
      createStudioRow(d02ExportPdfBtn),
      createStudioRow(this.#d02ExportSvgBtn, this.#d02ExportDxfBtn),
      createStudioRow(this.#d02ExportStepPmiBtn),
    );

    const pmiShowBtn = createActionButton('Show 3D PMI & Evaluate H-04', 'mach-pmi-3d-show-btn', () => callbacks.onGenerateHlr(collectHlrParams(true, true)), 'studio-btn studio-btn-accent studio-input-grow');
    const pmiClearBtn = createActionButton('Clear 3D PMI Overlay', 'mach-pmi-3d-clear-btn', () => callbacks.onClearPmi3D?.(), 'studio-btn studio-input-grow');
    this.#pmiStackStatusEl = createStatusLine('mach-pmi-3d-stack-status', 'Click Show 3D PMI & Evaluate H-04 to anchor live 3D callouts & capability.');
    this.#pmiContributorsListEl = createFieldGroup('mach-pmi-3d-contributors', 'mach-pmi-3d-contributors-list');
    this.#pmiControlsEl = createEl(
      'div',
      { className: 'mach-d02-body mach-pmi-3d-controls', testId: 'mach-pmi-3d-controls' },
      createStudioRow(createMachFieldLabel('Loop Axis', pmiGapAxisSelect), pmiFosActualLbl),
      createStudioRow(pmiLslLbl, pmiUslLbl),
      createStudioRow(createMachCheckLabel(pmiShowDatumsCb, 'Show 3D [A][B][C] Datum Flags')),
      createStudioRow(pmiShowBtn, pmiClearBtn),
      this.#pmiStackStatusEl,
      this.#pmiContributorsListEl,
    );
    this.#pmiControlsEl.hidden = true;

    this.#d02SheetModeSelect = sel('mach-d02-sheet-mode', 'Multi-Sheet Layout Mode', 'multi-sheet', undefined, () => {
      const isMbd = this.#d02SheetModeSelect.value === 'mbd-3d-pmi';
      this.#pmiControlsEl.hidden = !isMbd;
    });
    this.#d02PreviewSheetSelect = sel('mach-d02-preview-sheet', 'Preview Sheet Selector', '0', undefined, () => {
      if (this.#lastMultiSheetCount > 0) callbacks.onGenerateHlr(collectHlrParams(true, true));
    });
    const d02GdtGenerateBtn = createActionButton('Generate Multi-Sheet Pack', 'mach-d02-gdt-generate-btn', () => callbacks.onGenerateHlr(collectHlrParams(true, true)), 'studio-btn studio-btn-accent studio-input-grow');
    const d02GdtExportPdfBtn = createActionButton('Export Multi-Sheet PDF (1:1)', 'mach-d02-gdt-export-pdf-btn', () => callbacks.onExportHlrOrPackage('drawing-pdf', collectHlrParams(true, true)), 'studio-btn studio-btn-accent studio-input-grow');
    this.#d02GdtStatusEl = createBadge('Ready (D-02 Ph. 2)', 'studio-hint-text', 'mach-d02-gdt-status');
    this.#busyBtns = [
      asmLoadBtn, solveMatesBtn, runInterferenceBtn, smBuildBtn,
      hlrGenerateBtn, hlrExportDxfBtn, hlrExportSvgBtn, hlrExportPkgBtn,
      d02GenerateBtn, d02ExportPdfBtn, this.#d02ExportSvgBtn, this.#d02ExportDxfBtn,
      d02GdtGenerateBtn, d02GdtExportPdfBtn, this.#d02ExportStepPmiBtn, pmiShowBtn, pmiClearBtn,
    ];

    const d02GdtDetails = mkD02Details(
      'mach-d02-gdt-details',
      'mach-d02-gdt-summary',
      'GD&T Feature Control Frames, Multi-Sheet PDF & DRO Hole Table (D-02 Ph. 2)',
      createStudioRow(
        createMachCheckLabel(d02GdtEnabledCb, 'GD&T FCF + Datums [A][B][C]'),
        createMachCheckLabel(d02DroTableEnabledCb, 'DRO Hole Table'),
      ),
      createStudioRow(
        createMachFieldLabel('GD&T Characteristic', d02GdtCharSelect),
        createMachFieldLabel('Modifier', d02GdtModifierSelect),
      ),
      createStudioRow(d02GdtTolLbl, createMachFieldLabel('Sheet Mode', this.#d02SheetModeSelect)),
      this.#pmiControlsEl,
      createStudioRow(createMachFieldLabel('Preview Sheet', this.#d02PreviewSheetSelect), d02GdtGenerateBtn),
      createStudioRow(d02GdtExportPdfBtn, this.#d02GdtStatusEl),
    );

    this.#hlrPane = hiddenEl(
      createFieldGroup(
        'mach-pane',
        'mach-hlr-pane',
        createPanelSection(
          'ANALYTIC ORTHOGRAPHIC HLR (D-01)',
          createStudioRow(this.#hlrSourceSelect),
          this.#mechanismsControlsEl,
          this.#springsControlsEl,
          createStudioRow(hlrConventionSelect),
          createDivRow(
            'mach-views-row',
            createMachCheckLabel(hlrViews.front, 'Front'),
            createMachCheckLabel(hlrViews.top, 'Top'),
            createMachCheckLabel(hlrViews.right, 'Right'),
            createMachCheckLabel(hlrViews.iso, 'Iso'),
            createMachCheckLabel(hlrHiddenCheckbox, 'Hidden'),
          ),
          createStudioRow(hlrGenerateBtn),
          this.#hlrStatusEl,
        ),
        createPanelSection(
          '1:1 MULTI-VIEW DRAWING & DRO PACKAGE',
          this.#hlrSvgEl,
          createStudioRow(hlrExportDxfBtn, hlrExportSvgBtn),
          createStudioRow(hlrExportPkgBtn),
          this.#hlrExportStatusEl,
        ),
        d02Details,
        d02GdtDetails,
      ),
    );

    this.#syncUnit = (u: DisplayUnit): void => {
      clearanceLabelEl.textContent = `Clearance (${displayUnitSuffix(u)})`;
      syncDisplayLengthFields(u, [[clearanceInput, '0.5', mmVals.clr]]);
      syncUnitFieldGroup(
        u,
        [
          [smThicknessLbl, 'Thick', smThicknessInput, '0.5', () => mmVals.smT],
          [smRadiusLbl, 'Inside R', smRadiusInput, '0.5', () => mmVals.smR, true],
          [smFlangeLenLbl, 'Flange L', smFlangeLenInput, '5', () => mmVals.smL, true],
          [d02SectionOffsetLbl, 'Offset', d02SectionOffsetInput, '1', () => mmVals.secOff],
          [d02DetailCxLbl, 'Detail X', d02DetailCxInput, '1', () => mmVals.detX],
          [d02DetailCyLbl, 'Detail Y', d02DetailCyInput, '1', () => mmVals.detY],
          [d02DetailRadiusLbl, 'Detail R', d02DetailRadiusInput, '1', () => mmVals.detR],
          [mechShaftDiaLbl, 'Shaft Ø', mechShaftDiaInput, '1', () => mmVals.mechShaftDia],
          [sprWireDiaLbl, 'Wire Ø', sprWireDiaInput, '0.1', () => mmVals.sprWireDia],
          [sprMeanDiaLbl, 'Mean Ø', sprMeanDiaInput, '0.5', () => mmVals.sprMeanDia],
          [sprFreeLenLbl, 'Free L0', sprFreeLenInput, '1', () => mmVals.sprFreeLen],
          [sprBelOdLbl, 'Disc OD', sprBelOdInput, '1', () => mmVals.sprBelOd],
        ],
        { useFirstChild: true },
      );
      syncUnitFieldGroup(
        u,
        [
          [d02GdtTolLbl, 'Tol', d02GdtTolInput, '0.005', () => mmVals.gdtTol],
          [pmiLslLbl, 'LSL', pmiLslInput, '0.01', () => mmVals.lsl],
          [pmiUslLbl, 'USL', pmiUslInput, '0.01', () => mmVals.usl],
          [pmiFosActualLbl, 'Actual Size', pmiFosActualInput, '0.002', () => mmVals.fos],
        ],
        { mode: 'gdt', useFirstChild: true },
      );
      quickMateValueInput.step = u === 'mm' ? '1' : 'any';
      const kind = quickMateKindSelect.value as QuickAddMateKind;
      if ((kind === 'distance' || kind === 'limits') && Number.isFinite(mmVals.qm)) {
        quickMateValueInput.value = formatDisplayLengthValue(mmVals.qm, u);
      }
    };

    const body = createDivRow('studio-drawer-body', this.#errorEl, this.#matesPane, this.#sheetMetalPane, this.#hlrPane);
    this.element = hiddenEl(
      createEl(
        'section',
        {
          className: 'studio-drawer mach-panel',
          testId: 'machinery-panel',
          attrs: { 'aria-label': 'Machinery Workbench Panel' },
        },
        header,
        this.#tabStrip.container,
        body,
      ),
    );
    this.element.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  #getCalibratedProfileKFactor(materialPresetId: SheetMetalMaterialPresetId): number | null {
    const entry = this.#calibratedAlloyKFactors?.[materialPresetId];
    if (entry === undefined || entry.sourceTag !== 'owner-calibrated') return null;
    return Number.isFinite(entry.kFactor) && entry.kFactor > 0.05 && entry.kFactor <= 0.95 ? entry.kFactor : null;
  }

  #updateMaterialBadge(): void {
    const mat = this.#smMaterialSelect.value as SheetMetalMaterialPresetId;
    const parsedOverride = parseKFactorOverrideInput(this.#smKFactorInput.value);
    const explicitK = parsedOverride.ok ? parsedOverride.kFactor : undefined;
    const profileK = this.#getCalibratedProfileKFactor(mat);
    const warn = getSheetMetalMaterialWarning(mat, explicitK, profileK);
    this.#smRefBadgeEl.className = warn === null ? 'horo-ok-badge' : 'studio-badge-warn';
    this.#smRefBadgeEl.textContent = warn ?? TEST5_CALIBRATED_BADGE_TEXT;
    this.#smRefBadgeEl.dataset['calibrated'] = String(warn === null);
    this.#smRefBadgeEl.hidden = false;
  }

  render(st: MachineryRuntimeState, displayUnit?: DisplayUnit): void {
    const nextUnit = displayUnit ?? st.displayUnit ?? 'mm';
    if (nextUnit !== this.#displayUnit) {
      this.#displayUnit = nextUnit;
      this.#syncUnit(nextUnit);
    }
    this.#calibratedAlloyKFactors = st.calibratedAlloyKFactors;

    this.element.hidden = !st.open;
    if (!st.open) return;

    this.#tabStrip.setActive(st.activeTab);
    this.#matesPane.hidden = st.activeTab !== 'mates-clash';
    this.#sheetMetalPane.hidden = st.activeTab !== 'sheet-metal';
    this.#hlrPane.hidden = st.activeTab !== 'hlr';
    this.#updateMaterialBadge();

    syncBannerText(this.#errorEl, st.error);

    // Tab 1 buttons & state
    const hasAsm = st.assemblyScene !== null;
    setDisabled(st.busy, ...this.#busyBtns);
    setDisabled(st.busy || !hasAsm, this.#asmClearBtn, this.#addMateBtn);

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
      clearDataset(this.#mateStatusEl, 'status', 'maxLinearResidualMm', 'maxAngularResidualRad', 'remainingDof', 'conflictCount');
      this.#mateStatusEl.textContent = 'Load an assembly and click Solve Mates (SE3).';
    }

    if (st.interferenceResult !== null) {
      const ir = st.interferenceResult;
      applyDataset(this.#interferenceStatusEl, {
        interferenceCount: String(ir.interferenceCount),
        checkedPairs: String(ir.checkedPairs),
        culledPairs: String(ir.culledPairs),
      });
      this.#interferenceStatusEl.textContent = formatInterferenceSummary(ir);
    } else {
      clearDataset(this.#interferenceStatusEl, 'interferenceCount', 'checkedPairs', 'culledPairs');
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
    setDisabled(st.busy || st.sheetMetalPreview === null, this.#smClearBtn, this.#smExportSvgBtn, this.#smExportDxfBtn);

    const sm = st.sheetMetalPreview;
    if (sm !== null) {
      applyDataset(this.#smStatusEl, {
        state: 'valid',
        bendCount: String(sm.bendTable.length),
        areaMm2: sm.areaMm2.toFixed(1),
        materialSource: sm.materialSource,
        ...(sm.bendTable[0] !== undefined ? { kFactor: String(sm.bendTable[0].kFactor) } : {}),
      });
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
      clearDataset(this.#smStatusEl, 'state', 'bendCount', 'areaMm2', 'materialSource', 'kFactor');
      this.#smStatusEl.textContent = 'Configure sheet parameters and build 3D solid + 1:1 flat pattern.';
      if (this.#lastSmSvgSig !== '') {
        this.#lastSmSvgSig = '';
        this.#smSvgEl.replaceChildren();
      }
      this.#smBendBodyEl.replaceChildren();
      this.#smDfmListEl.replaceChildren();
    }

    if (st.lastSheetMetalExport !== null) {
      setStatusBox(
        this.#smExportStatusEl,
        `Exported ${st.lastSheetMetalExport.filename} (${formatByteCount(st.lastSheetMetalExport.bytes)})`,
        { state: 'valid' },
      );
    } else {
      setStatusBox(this.#smExportStatusEl, '', { state: null });
    }

    // Tab 3: HLR 2D Drawing
    const hlr = st.hlrPreview;
    if (hlr !== null) {
      applyDataset(this.#hlrStatusEl, {
        state: 'valid',
        viewCount: String(hlr.views.length),
        visibleEdges: String(hlr.totalVisibleEdges),
        hiddenEdges: String(hlr.totalHiddenEdges),
      });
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
          this.#d02PreviewSheetSelect.append(createEl('option', { text: `Sheet ${String(n + 1)}`, attrs: { value: String(n) } }));
        }
        this.#d02PreviewSheetSelect.value = String(pIdx);
        applyDataset(this.#d02GdtStatusEl, {
          sheetCount: String(dm.sheetCount),
          previewSheet: String(pIdx + 1),
          gdtFrames: String(dm.gdtFrameCount ?? 0),
          datumCount: String(dm.datumFeatureCount ?? 0),
          droHoles: String(dm.droHoleCount ?? 0),
        });
        this.#d02GdtStatusEl.textContent = `Sheet ${String(pIdx + 1)}/${String(dm.sheetCount)} · ${String(dm.gdtFrameCount ?? 0)} GD&T · ${String(dm.datumFeatureCount ?? 0)} Datums · ${String(dm.droHoleCount ?? 0)} DRO`;
      }
      if (hlr.mechanismsReport !== undefined) {
        const mr = hlr.mechanismsReport;
        applyDataset(this.#mechanismsReportEl, {
          mode: mr.mode,
          passed: String(mr.passed),
          warningCount: String(mr.warnings.length),
        });
        this.#mechanismsReportEl.textContent =
          mr.warnings.length > 0 ? `${formatMechanismsSummary(mr)} · ${mr.warnings[0]}` : formatMechanismsSummary(mr);
      } else {
        clearDataset(this.#mechanismsReportEl, 'mode', 'passed', 'warningCount');
        this.#mechanismsReportEl.textContent = 'Click Generate Orthographic HLR to evaluate mechanisms & joints.';
      }
      if (hlr.springsReport !== undefined) {
        const sr = hlr.springsReport;
        applyDataset(this.#springsReportEl, {
          mode: sr.mode,
          passed: String(sr.passed),
          sourceTag: sr.sourceTag,
          warningCount: String(sr.warnings.length),
        });
        this.#springsReportEl.textContent =
          sr.warnings.length > 0 ? `${formatSpringsSummary(sr)} · ${sr.warnings[0]}` : formatSpringsSummary(sr);
      } else {
        clearDataset(this.#springsReportEl, 'mode', 'passed', 'sourceTag', 'warningCount');
        this.#springsReportEl.textContent = 'Click Generate Orthographic HLR to evaluate helical & Belleville springs.';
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
        applyDataset(this.#pmiStackStatusEl, {
          state: stateStr,
          cpk: cpkStr,
          wcMinMm: wc.minMm.toFixed(4),
          wcMaxMm: wc.maxMm.toFixed(4),
          rssMinMm: rss.minMm.toFixed(4),
          rssMaxMm: rss.maxMm.toFixed(4),
          calloutCount: String(pmiScene.callouts.length),
          datumCount: String(pmiScene.datums.length),
        });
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
      clearDataset(this.#hlrStatusEl, 'state', 'viewCount', 'visibleEdges', 'hiddenEdges');
      this.#hlrStatusEl.textContent = 'Select source and views to generate analytic 1:1 orthographic HLR.';
      if (this.#lastHlrSvgSig !== '') {
        this.#lastHlrSvgSig = '';
        this.#hlrSvgEl.replaceChildren();
      }
      this.#lastMultiSheetCount = 0;
      clearDataset(this.#d02GdtStatusEl, 'sheetCount', 'previewSheet', 'gdtFrames', 'datumCount', 'droHoles');
      this.#d02GdtStatusEl.textContent = 'Ready (D-02 Ph. 2)';
      this.#clearPmiReadouts();
      clearDataset(this.#mechanismsReportEl, 'mode', 'passed', 'warningCount');
      this.#mechanismsReportEl.textContent = 'Click Generate Orthographic HLR to evaluate mechanisms & joints.';
      clearDataset(this.#springsReportEl, 'mode', 'passed', 'sourceTag', 'warningCount');
      this.#springsReportEl.textContent = 'Click Generate Orthographic HLR to evaluate helical & Belleville springs.';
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
    clearDataset(this.#pmiStackStatusEl, 'state', 'cpk', 'wcMinMm', 'wcMaxMm', 'rssMinMm', 'rssMaxMm', 'calloutCount', 'datumCount');
    this.#pmiStackStatusEl.textContent = 'Click Show 3D PMI & Evaluate H-04 to anchor live 3D callouts & capability.';
    if (this.#lastPmiStackSig !== '') {
      this.#lastPmiStackSig = '';
      this.#pmiContributorsListEl.replaceChildren();
    }
  }
}
