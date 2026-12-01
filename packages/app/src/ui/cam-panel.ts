/**
 * Hidden-by-default 3-tab Multi-Axis CAM Workbench Panel.
 * Strictly zero runtime imports from `@sjcad/{interchange,leather,horology,assembly,cam}` or
 * `@sjcad/kernel` root barrel (`P-18` Single-Side Worker Import Guard).
 */

import type { CamMaterialPresetId, CamWcsOffset, PostDialectId } from '@sjcad/cam';
import { fromCanonicalMm, toCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import { createEl } from './dom.js';
import {
  createActionButton,
  createButtonRow,
  createCatalogSelectField,
  createDrawerHeader,
  createLabeledField,
  createNumberField,
  createStatusBanner,
  createTabStrip,
  formatByteCount,
  type SelectOptionItem,
} from './panel-helpers.js';
import type {
  CamGenerateRequestParams,
  CamGenerateResultPayload,
  CamPostRequestParams,
  CamPostResultPayload,
  CamSimEngineId,
  CamSimRequestParams,
  CamSimResultPayload,
  CamUiStrategyId,
} from '../worker/protocol.js';

export type CamTab = 'toolpaths' | 'sim' | 'post';

export const CAM_MATERIAL_BADGE_TEXT =
  'reference-default feeds/speeds (6k–10k rpm shop CNC class — verify before cutting)';
export const CAM_OR08_BADGE_TEXT =
  'OR-08 reference-default (TODO-OWNER CNC): Haas Mini Mill / Tormach 1100MX class — dry-run at 25% rapid';

export const CAM_TOOL_OPTIONS: readonly SelectOptionItem[] = Object.freeze([
  { value: 'endmill-flat-6mm', label: 'T2: 6mm 3F Flat' },
  { value: 'endmill-flat-3mm', label: 'T1: 3mm 3F Flat' },
  { value: 'endmill-flat-10mm', label: 'T3: 10mm 4F Flat' },
  { value: 'endmill-ball-6mm', label: 'T6: 6mm 3F Ball' },
  { value: 'endmill-ball-3mm', label: 'T5: 3mm 2F Ball' },
]);

export const CAM_MATERIAL_OPTIONS: readonly SelectOptionItem<CamMaterialPresetId>[] = Object.freeze([
  { value: 'al-6061-t6', label: 'Al 6061-T6 (reference-default)' },
  { value: 'brass-c36000', label: 'Brass C36000 (reference-default)' },
  { value: 'stainless-304-316l', label: '304/316L Stainless (reference-default)' },
]);

export const CAM_STRATEGY_OPTIONS: readonly SelectOptionItem<CamUiStrategyId>[] = Object.freeze([
  { value: '2d-contour', label: '2D Contour (C-03)' },
  { value: '2d-adaptive', label: '2D Adaptive (C-06)' },
  { value: '3d-parallel', label: '3D Parallel (C-02)' },
  { value: '3plus2-positional', label: '3+2 Indexed' },
  { value: '5-axis-swarf', label: '5-Axis Swarf' },
]);

export const CAM_WCS_OPTIONS: readonly SelectOptionItem<CamWcsOffset>[] = Object.freeze(
  (['G54', 'G55', 'G56', 'G57', 'G58', 'G59'] as const).map((v) => ({ value: v, label: v })),
);

/** Strictly ordered per `OWNER-INPUTS.md` §2 & §7 (`OR-08`): Haas NGC #1, LinuxCNC/PathPilot #2. */
export const CAM_DIALECT_OPTIONS: readonly SelectOptionItem<PostDialectId>[] = Object.freeze([
  { value: 'haas-ngc', label: '1. Haas NGC [Owner Default] (.nc)' },
  { value: 'linuxcnc-pathpilot', label: '2. LinuxCNC / PathPilot [Owner Default] (.ngc)' },
  { value: 'grbl', label: '3. GRBL 1.1 3-Axis (.nc)' },
  { value: 'mach3-4', label: '4. Mach3 / Mach4 (.tap)' },
  { value: 'fanuc', label: '5. Fanuc 0i/30i-B (.nc)' },
  { value: 'siemens-sinumerik', label: '6. Siemens Sinumerik (.mpf)' },
  { value: 'heidenhain-tnc', label: '7. Heidenhain TNC (.h)' },
  { value: 'hpgl-plt', label: '8. HPGL / PLT (.plt)' },
]);

export interface CamPanelCallbacks {
  readonly onClose: () => void;
  readonly onSelectTab: (tab: CamTab) => void;
  readonly onGenerateToolpath: (params: CamGenerateRequestParams) => void;
  readonly onRunSimulation: (params: CamSimRequestParams) => void;
  readonly onToggleStockPreviewVisible: (visible: boolean) => void;
  readonly onPostProcess: (params: CamPostRequestParams) => void;
  readonly onDownloadPost: () => void;
  readonly onClearOverlay: () => void;
}

export interface CamRuntimeState {
  readonly open: boolean;
  readonly activeTab: CamTab;
  readonly busy: boolean;
  readonly error: string | null;
  readonly toolpath: CamGenerateResultPayload | null;
  readonly sim: CamSimResultPayload | null;
  readonly showStockPreview: boolean;
  readonly post: CamPostResultPayload | null;
  readonly displayUnit?: DisplayUnit | undefined;
}

function unitSuffix(u: DisplayUnit): string {
  return u === 'um' ? 'µm' : u;
}

function fmtUnitVal(mm: number, u: DisplayUnit): string {
  const dec = u === 'in' ? 4 : u === 'um' ? 1 : 4;
  return String(Number(fromCanonicalMm(mm, u).toFixed(dec)));
}

export function validateCamGenerateInput(
  p: CamGenerateRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (!Number.isFinite(p.stepdownMm) || p.stepdownMm <= 0 || p.stepdownMm > 50) {
    return { ok: false, error: 'Stepdown must be in (0, 50] mm.' };
  }
  if (!Number.isFinite(p.stepoverMm) || p.stepoverMm <= 0 || p.stepoverMm > 50) {
    return { ok: false, error: 'Stepover must be in (0, 50] mm.' };
  }
  if (!Number.isFinite(p.targetEngagementDeg) || p.targetEngagementDeg < 5 || p.targetEngagementDeg > 175) {
    return { ok: false, error: 'Engagement must be in [5, 175] deg.' };
  }
  return { ok: true };
}

export function validateCamSimInput(
  p: CamSimRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (!Number.isFinite(p.requestedPitchMm) || p.requestedPitchMm <= 0 || p.requestedPitchMm > 10) {
    return { ok: false, error: 'Pitch must be in (0, 10] mm.' };
  }
  return { ok: true };
}

export function formatCamToolpathMetrics(r: CamGenerateResultPayload): string {
  return `${String(r.moveCount)} moves · ${String(r.analyticArcCount)} analytic arcs · cut ${r.totalCutLengthMm.toFixed(1)} mm · ${r.estimatedTimeSec.toFixed(1)} s · maxAxisStep ${r.maxAxisStepDeg.toFixed(2)}°`;
}

export function formatCamSimSummary(r: CamSimResultPayload): string {
  return `${r.engine === 'zmap' ? 'Z-Map' : 'Tri-Dexel+BVH'} @ ${r.effectivePitchMm.toFixed(2)} mm · C-05 gouges: ${String(r.gougeCount)} (${r.maxGougeDepthMm.toFixed(4)} mm) · C-08 collisions: ${String(r.collisionCount)}`;
}

export function isCamBackPlotSafe(r: CamPostResultPayload): boolean {
  const s = r.backPlot.safetyChecks;
  return (
    s.hasSafeStartupModalBlock &&
    s.hasExplicitUnitLock &&
    s.hasSafeZFirstRetractBeforeToolChange &&
    s.hasCleanProgramEnd &&
    s.hasBalancedTcpcAndWorkplaneCancel &&
    s.rotaryWithinLimits
  );
}

export function formatCamBackPlotSummary(r: CamPostResultPayload): string {
  const b = r.backPlot;
  const ok = isCamBackPlotSafe(r);
  return `${b.passed && ok ? 'C-07 BACK-PLOT PASS' : 'C-07 BACK-PLOT FAIL'} · tipErr ${b.maxTipErrorMm.toExponential(2)} mm · axisErr ${b.maxAxisErrorDeg.toExponential(2)}° · arcErr ${b.maxArcRadiusErrorMm.toExponential(2)} mm · safety ${ok ? '6/6 OK' : 'CHECK'}`;
}

export class CamPanel {
  readonly element: HTMLElement;
  readonly #errorEl: HTMLDivElement;
  readonly #tabStrip: ReturnType<typeof createTabStrip<CamTab>>;
  readonly #panes: Record<CamTab, HTMLDivElement>;
  readonly #toolSel: HTMLSelectElement;
  readonly #matSel: HTMLSelectElement;
  readonly #stratSel: HTMLSelectElement;
  readonly #wcsSel: HTMLSelectElement;
  readonly #sdIn: HTMLInputElement;
  readonly #soIn: HTMLInputElement;
  readonly #engIn: HTMLInputElement;
  readonly #sdLbl: HTMLLabelElement;
  readonly #soLbl: HTMLLabelElement;
  readonly #genBtn: HTMLButtonElement;
  readonly #clrBtn: HTMLButtonElement;
  readonly #tpStat: HTMLDivElement;
  readonly #metEl: HTMLDivElement;
  readonly #geomBadgeEl: HTMLDivElement;
  readonly #warningsEl: HTMLDivElement;
  readonly #engSel: HTMLSelectElement;
  readonly #pitchIn: HTMLInputElement;
  readonly #pitchLbl: HTMLLabelElement;
  readonly #fixChk: HTMLInputElement;
  readonly #prevChk: HTMLInputElement;
  readonly #simBtn: HTMLButtonElement;
  readonly #ramEl: HTMLDivElement;
  readonly #simStat: HTMLDivElement;
  readonly #diaSel: HTMLSelectElement;
  readonly #unitSel: HTMLSelectElement;
  readonly #postBtn: HTMLButtonElement;
  readonly #dlBtn: HTMLButtonElement;
  readonly #bpEl: HTMLDivElement;
  readonly #postStat: HTMLDivElement;
  readonly #preEl: HTMLPreElement;

  #displayUnit: DisplayUnit = 'mm';
  #stepdownMm = 2.5;
  #stepoverMm = 2.0;
  #pitchMm = 0.5;

  constructor(cb: CamPanelCallbacks) {
    const mkF = (t: string, el: HTMLElement): HTMLLabelElement => createLabeledField(t, el);
    const mkB = (cls: string, text: string, testId: string, fn: () => void): HTMLButtonElement =>
      createActionButton(text, testId, fn, cls);

    this.#errorEl = createStatusBanner('cam-error');
    this.#tabStrip = createTabStrip<CamTab>(
      [
        { id: 'toolpaths', label: 'Setup & Toolpaths', testId: 'cam-tab-toolpaths' },
        { id: 'sim', label: 'Sim & Collision', testId: 'cam-tab-sim' },
        { id: 'post', label: 'Post & Back-Plot', testId: 'cam-tab-post' },
      ],
      (tab) => cb.onSelectTab(tab),
      'CAM Tabs',
    );

    this.#toolSel = createCatalogSelectField({ testId: 'cam-tool-select', ariaLabel: 'Tool', catalogKey: 'cam-tool-select', defaultValue: 'endmill-flat-6mm' });
    this.#matSel = createCatalogSelectField<CamMaterialPresetId>({ testId: 'cam-material-select', ariaLabel: 'Material', catalogKey: 'cam-material-select', defaultValue: 'al-6061-t6' });
    this.#stratSel = createCatalogSelectField<CamUiStrategyId>({ testId: 'cam-strategy-select', ariaLabel: 'Strategy', catalogKey: 'cam-strategy-select', defaultValue: '2d-contour' });
    this.#wcsSel = createCatalogSelectField<CamWcsOffset>({ testId: 'cam-wcs-select', ariaLabel: 'WCS', catalogKey: 'cam-wcs-select', defaultValue: 'G54' });
    this.#sdIn = createNumberField({ testId: 'cam-stepdown', ariaLabel: 'Stepdown', value: 2.5, step: '0.5', min: '0.1', max: '50' });
    this.#soIn = createNumberField({ testId: 'cam-stepover', ariaLabel: 'Stepover', value: 2.0, step: '0.25', min: '0.05', max: '50' });
    this.#engIn = createNumberField({ testId: 'cam-engagement', ariaLabel: 'Engagement', value: 45, step: '1', min: '5', max: '175' });

    const bindLen = (input: HTMLInputElement, setMm: (mm: number) => void): void => {
      const update = (): void => {
        const raw = Number(input.value);
        setMm(input.value.trim().length > 0 && Number.isFinite(raw) ? toCanonicalMm(raw, this.#displayUnit) : Number.NaN);
      };
      input.addEventListener('input', update);
      input.addEventListener('change', update);
    };
    bindLen(this.#sdIn, (mm) => {
      this.#stepdownMm = mm;
    });
    bindLen(this.#soIn, (mm) => {
      this.#stepoverMm = mm;
    });

    this.#sdLbl = mkF('Stepdown', this.#sdIn);
    this.#soLbl = mkF('Stepover', this.#soIn);

    this.#genBtn = mkB('studio-primary-btn', 'Generate Toolpath', 'cam-generate-btn', () =>
      cb.onGenerateToolpath({
        toolId: this.#toolSel.value,
        materialId: this.#matSel.value as CamMaterialPresetId,
        strategy: this.#stratSel.value as CamUiStrategyId,
        wcsOffset: this.#wcsSel.value as CamWcsOffset,
        stepdownMm: this.#stepdownMm,
        stepoverMm: this.#stepoverMm,
        targetEngagementDeg: Number(this.#engIn.value),
      }),
    );
    this.#clrBtn = mkB('studio-secondary-btn', 'Clear Overlay', 'cam-clear-btn', () => cb.onClearOverlay());
    this.#tpStat = createEl('div', { className: 'studio-result-box', testId: 'cam-toolpath-status', dataset: { state: 'idle' } });
    this.#metEl = createEl('div', { className: 'studio-hint', testId: 'cam-metrics-readout' });
    this.#geomBadgeEl = createEl('div', {
      className: 'studio-badge-warn',
      testId: 'cam-geometry-source-badge',
      dataset: { geometrySource: 'idle' },
    });
    this.#geomBadgeEl.hidden = true;
    this.#warningsEl = createEl('div', { className: 'mach-dfm-item', testId: 'cam-warnings' });
    this.#warningsEl.hidden = true;

    const tpPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'cam-toolpaths-pane' },
      createEl('div', { className: 'mach-dfm-item', text: 'reference-default feeds/speeds (6k–10k rpm shop CNC class — verify before cutting)', testId: 'cam-material-badge' }),
      mkF('Strategy', this.#stratSel),
      mkF('Tool', this.#toolSel),
      createEl('div', { className: 'studio-grid-2' }, mkF('Material', this.#matSel), mkF('WCS', this.#wcsSel)),
      createEl('div', { className: 'studio-grid-3' }, this.#sdLbl, this.#soLbl, mkF('Engage °', this.#engIn)),
      createButtonRow('studio-btn-row', this.#genBtn, this.#clrBtn),
      this.#tpStat,
      this.#metEl,
      this.#geomBadgeEl,
      this.#warningsEl,
    );

    this.#engSel = createCatalogSelectField<CamSimEngineId>({
      testId: 'cam-sim-engine-select',
      ariaLabel: 'Sim Engine',
      catalogKey: 'cam-sim-engine-select',
      defaultValue: 'zmap',
    });
    this.#pitchIn = createNumberField({ testId: 'cam-sim-pitch', ariaLabel: 'Pitch', value: 0.5, step: '0.1', min: '0.01', max: '10' });
    bindLen(this.#pitchIn, (mm) => {
      this.#pitchMm = mm;
    });
    this.#pitchLbl = mkF('Pitch (mm)', this.#pitchIn);
    this.#fixChk = createEl('input', { testId: 'cam-sim-fixture-checkbox', attrs: { type: 'checkbox' } });
    this.#prevChk = createEl('input', { testId: 'cam-sim-preview-checkbox', attrs: { type: 'checkbox', checked: 'true' } });
    this.#prevChk.checked = true;
    this.#prevChk.addEventListener('change', () => cb.onToggleStockPreviewVisible(this.#prevChk.checked));
    this.#simBtn = mkB('studio-primary-btn', 'Run Stock & Collision Sim', 'cam-run-sim-btn', () =>
      cb.onRunSimulation({
        engine: this.#engSel.value as CamSimEngineId,
        requestedPitchMm: this.#pitchMm,
        seedFixtureCollision: this.#fixChk.checked,
        includeStockPreview: this.#prevChk.checked,
      }),
    );
    this.#ramEl = createEl('div', { className: 'horo-ok-badge', testId: 'cam-sim-ram-badge', dataset: { clamped: 'false', bytes: '0' } });
    this.#simStat = createEl('div', { className: 'studio-result-box', testId: 'cam-sim-status', dataset: { state: 'idle' } });

    const simPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'cam-sim-pane' },
      createEl('div', { className: 'studio-grid-2' }, mkF('Engine', this.#engSel), this.#pitchLbl),
      createEl('label', { className: 'studio-checkbox-label' }, this.#fixChk, createEl('span', { text: 'Seed Fixture Clamp Keep-Out (C-08)' })),
      createEl('label', { className: 'studio-checkbox-label' }, this.#prevChk, createEl('span', { text: '3D Stock Preview Mesh' })),
      this.#simBtn,
      this.#ramEl,
      this.#simStat,
    );

    this.#diaSel = createCatalogSelectField<PostDialectId>({ testId: 'cam-dialect-select', ariaLabel: 'Dialect', catalogKey: 'cam-dialect-select', defaultValue: 'haas-ngc' });
    this.#unitSel = createCatalogSelectField<'mm' | 'in'>({
      testId: 'cam-units-select',
      ariaLabel: 'Units',
      catalogKey: 'cam-units-select',
      defaultValue: 'mm',
    });
    this.#postBtn = mkB('studio-primary-btn', 'Post-Process & Back-Plot', 'cam-post-btn', () =>
      cb.onPostProcess({ dialect: this.#diaSel.value as PostDialectId, outputUnits: this.#unitSel.value as 'mm' | 'in', programNumber: 1001 }),
    );
    this.#dlBtn = mkB('studio-secondary-btn', 'Download NC', 'cam-download-btn', () => cb.onDownloadPost());
    this.#bpEl = createEl('div', { className: 'horo-ok-badge', testId: 'cam-backplot-badge', dataset: { passed: 'false' } });
    this.#postStat = createEl('div', { className: 'studio-result-box', testId: 'cam-post-status', dataset: { state: 'idle' } });
    this.#preEl = createEl('pre', { className: 'horo-sheet-pre', testId: 'cam-gcode-preview' });

    const postPane = createEl(
      'div',
      { className: 'studio-pane', testId: 'cam-post-pane' },
      createEl('div', { className: 'mach-dfm-item', text: 'OR-08 reference-default (TODO-OWNER CNC): Haas Mini Mill / Tormach 1100MX class — dry-run at 25% rapid', testId: 'cam-or08-badge' }),
      mkF('Dialect (OR-08)', this.#diaSel),
      mkF('Units', this.#unitSel),
      createButtonRow('studio-btn-row', this.#postBtn, this.#dlBtn),
      this.#bpEl,
      this.#postStat,
      this.#preEl,
    );

    this.#panes = { toolpaths: tpPane, sim: simPane, post: postPane };
    this.element = createEl(
      'aside',
      { className: 'studio-drawer', testId: 'cam-panel', attrs: { 'aria-label': 'CAM Workbench' } },
      createDrawerHeader('CAM WORKBENCH', 'cam-close-btn', 'Close CAM Workbench (Esc)', () => cb.onClose()),
      this.#errorEl,
      this.#tabStrip.container,
      tpPane,
      simPane,
      postPane,
    );
    this.element.hidden = true;
  }

  #applyDisplayUnit(nextUnit: DisplayUnit): void {
    this.#displayUnit = nextUnit;
    const s = unitSuffix(nextUnit);
    this.#sdLbl.firstElementChild!.textContent = nextUnit === 'mm' ? 'Stepdown' : `Stepdown (${s})`;
    this.#soLbl.firstElementChild!.textContent = nextUnit === 'mm' ? 'Stepover' : `Stepover (${s})`;
    this.#pitchLbl.firstElementChild!.textContent = `Pitch (${s})`;
    const isMm = nextUnit === 'mm';
    this.#sdIn.step = isMm ? '0.5' : 'any';
    this.#soIn.step = isMm ? '0.25' : 'any';
    this.#pitchIn.step = isMm ? '0.1' : 'any';
    this.#sdIn.removeAttribute('min');
    this.#sdIn.removeAttribute('max');
    this.#soIn.removeAttribute('min');
    this.#soIn.removeAttribute('max');
    this.#pitchIn.removeAttribute('min');
    this.#pitchIn.removeAttribute('max');
    if (Number.isFinite(this.#stepdownMm)) this.#sdIn.value = fmtUnitVal(this.#stepdownMm, nextUnit);
    if (Number.isFinite(this.#stepoverMm)) this.#soIn.value = fmtUnitVal(this.#stepoverMm, nextUnit);
    if (Number.isFinite(this.#pitchMm)) this.#pitchIn.value = fmtUnitVal(this.#pitchMm, nextUnit);
  }

  render(state: CamRuntimeState, displayUnit?: DisplayUnit): void {
    const nextUnit = displayUnit ?? state.displayUnit ?? 'mm';
    if (nextUnit !== this.#displayUnit) {
      this.#applyDisplayUnit(nextUnit);
    }

    this.element.hidden = !state.open;
    if (!state.open) return;

    this.#tabStrip.setActive(state.activeTab);
    this.#panes.toolpaths.hidden = state.activeTab !== 'toolpaths';
    this.#panes.sim.hidden = state.activeTab !== 'sim';
    this.#panes.post.hidden = state.activeTab !== 'post';

    this.#errorEl.hidden = state.error === null || state.error.length === 0;
    this.#errorEl.textContent = state.error ?? '';

    const hasTp = state.toolpath !== null;
    this.#genBtn.disabled = state.busy;
    this.#clrBtn.disabled = state.busy || (!hasTp && state.sim === null);
    this.#simBtn.disabled = state.busy || !hasTp;
    this.#postBtn.disabled = state.busy || !hasTp;
    this.#dlBtn.disabled = state.busy || state.post === null;

    if (state.toolpath !== null) {
      const t = state.toolpath;
      const src = t.geometrySource ?? 'active-document';
      Object.assign(this.#tpStat.dataset, {
        state: 'valid',
        strategy: t.strategy,
        axisTier: t.axisTier,
        arcs: String(t.analyticArcCount),
        moves: String(t.moveCount),
        maxAxisStep: t.maxAxisStepDeg.toFixed(3),
        geometrySource: src,
        ...(t.effectiveStepoverMm !== undefined ? { effectiveStepoverMm: String(t.effectiveStepoverMm) } : {}),
      });
      this.#tpStat.textContent = `${t.strategy} (${t.axisTier}) · ${t.wcsOffset} · ${t.toolName} · S${String(t.spindleRpm)} F${String(Math.round(t.feedRateMmPerMin))}`;
      this.#metEl.textContent = formatCamToolpathMetrics(t);
      const showFallback = src === 'demo-fallback';
      this.#geomBadgeEl.hidden = !showFallback;
      this.#geomBadgeEl.dataset['geometrySource'] = src;
      this.#geomBadgeEl.textContent = showFallback
        ? (t.geometrySourceLabel ?? 'Demo Proxy Geometry — create/select a solid to machine your part')
        : '';
      this.#warningsEl.hidden = t.warnings.length === 0;
      this.#warningsEl.textContent = t.warnings.join(' | ');
    } else {
      this.#tpStat.dataset['state'] = 'idle';
      delete this.#tpStat.dataset['geometrySource'];
      delete this.#tpStat.dataset['effectiveStepoverMm'];
      this.#tpStat.textContent = 'Select strategy and click Generate Toolpath.';
      this.#metEl.textContent = 'Metrics: —';
      this.#geomBadgeEl.hidden = true;
      this.#geomBadgeEl.dataset['geometrySource'] = 'idle';
      this.#geomBadgeEl.textContent = '';
      this.#warningsEl.hidden = true;
      this.#warningsEl.textContent = '';
    }

    if (state.sim !== null) {
      const s = state.sim;
      Object.assign(this.#ramEl.dataset, { clamped: String(s.wasAutoClamped), bytes: String(s.memoryBytes) });
      this.#ramEl.textContent = `RAM: ${formatByteCount(s.memoryBytes)} / 64.00 MB${s.wasAutoClamped ? ' (AUTO-CLAMPED <= 64 MiB)' : ''}`;
      Object.assign(this.#simStat.dataset, {
        state: 'valid',
        engine: s.engine,
        gouges: String(s.gougeCount),
        collisions: String(s.collisionCount),
        hasPreview: String(s.stockPreview !== null && state.showStockPreview),
      });
      this.#simStat.textContent = `${formatCamSimSummary(s)} · ${s.collisionSummary}`;
    } else {
      Object.assign(this.#ramEl.dataset, { clamped: 'false', bytes: '0' });
      this.#ramEl.textContent = 'RAM Cap: <= 64 MiB auto-clamp';
      this.#simStat.dataset['state'] = 'idle';
      this.#simStat.textContent = hasTp ? 'Ready to simulate.' : 'Generate a toolpath first.';
    }

    if (state.post !== null) {
      const p = state.post;
      const safe = isCamBackPlotSafe(p);
      Object.assign(this.#bpEl.dataset, {
        passed: String(p.backPlot.passed && safe),
        dialect: p.dialect,
        tipErr: p.backPlot.maxTipErrorMm.toExponential(2),
        axisErr: p.backPlot.maxAxisErrorDeg.toExponential(2),
        safe: String(safe),
      });
      this.#bpEl.textContent = formatCamBackPlotSummary(p);
      Object.assign(this.#postStat.dataset, {
        state: 'valid',
        dialect: p.dialect,
        ext: p.fileExtension,
        bytes: String(p.bytes),
        lines: String(p.lineCount),
      });
      this.#postStat.textContent = `${p.displayName} · ${p.filename} (${String(p.lineCount)} lines, ${formatByteCount(p.bytes)})`;
      const lines = p.code.split('\n');
      this.#preEl.textContent =
        lines.length > 60 ? `${lines.slice(0, 60).join('\n')}\n... (${String(lines.length - 60)} more lines)` : p.code;
      this.#dlBtn.textContent = `Download ${p.fileExtension}`;
    } else {
      this.#bpEl.dataset['passed'] = 'false';
      this.#bpEl.textContent = 'C-07 Back-Plot: waiting';
      this.#postStat.dataset['state'] = 'idle';
      this.#postStat.textContent = 'No post output yet.';
      this.#preEl.textContent = '(Post-process to preview 4dp G-code / Klartext / HPGL)';
      this.#dlBtn.textContent = 'Download NC';
    }
  }
}
