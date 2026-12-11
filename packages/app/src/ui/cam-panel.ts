/**
 * Hidden-by-default 3-tab Multi-Axis CAM Workbench Panel.
 * Strictly zero runtime imports from `@sjcad/{interchange,leather,horology,assembly,cam}` or
 * `@sjcad/kernel` root barrel (`P-18` Single-Side Worker Import Guard).
 */

import type {
  CamMaterialPresetId,
  CamWcsOffset,
  MillTurnBackPlotReport,
  MillTurnMachinePresetId,
  PostDialectId,
  TurningBackPlotReport,
  TurningDialectId,
  TurningMachineStyle,
  WorkholdingFixtureKind,
  WorkholdingFlipMode,
  WorkholdingMachineId,
  WorkholdingProbeBackPlotReport,
  WorkholdingProbeCycleKind,
  WorkholdingProbeDialect,
} from '@sjcad/cam';
import { fromCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import { createEl } from './dom.js';
import {
  bindDisplayLengthInput,
  createActionButton,
  createButtonRow,
  createCatalogSelectField,
  createDivRow,
  createDrawerHeader,
  createFieldGroup,
  createHintText,
  createLabeledCheckbox,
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
  CamTurningGenerateParams,
  CamTurningOpPresetId,
  CamUiStrategyId,
  CamWorkholdingGenerateParams,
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
  { value: 'workholding-and-probing', label: 'Multi-Setup Workholding & Probing' },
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

export const CAM_TURNING_REF_BADGE_TEXT =
  'TODO-OWNER (reference-default): No physical lathe configured — verify chuck clearance & dry-run before cutting';

export function validateCamTurningInput(
  t: CamTurningGenerateParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (!Number.isFinite(t.stockOdMm) || t.stockOdMm <= 0 || t.stockOdMm > 500) {
    return { ok: false, error: 'Stock OD must be in (0, 500] mm.' };
  }
  if (!Number.isFinite(t.chuckClearanceZMm) || t.chuckClearanceZMm >= -2) {
    return { ok: false, error: 'Chuck clearance Z must be <= -2 mm.' };
  }
  if (!Number.isFinite(t.threadPitchMm) || t.threadPitchMm <= 0 || t.threadPitchMm > 10) {
    return { ok: false, error: 'Thread pitch must be in (0, 10] mm.' };
  }
  if (!Number.isFinite(t.grooveBladeWidthMm) || t.grooveBladeWidthMm <= 0 || t.grooveBladeWidthMm > 20) {
    return { ok: false, error: 'Blade width must be in (0, 20] mm.' };
  }
  if (!Number.isFinite(t.cssMPerMin) || t.cssMPerMin <= 0 || t.cssMPerMin > 1000) {
    return { ok: false, error: 'CSS must be in (0, 1000] m/min.' };
  }
  if (!Number.isFinite(t.maxRpmG50) || t.maxRpmG50 < 100 || t.maxRpmG50 > 30000) {
    return { ok: false, error: 'Max RPM (G50) must be in [100, 30000].' };
  }
  return { ok: true };
}

export function formatTurningBackPlotSummary(bp: TurningBackPlotReport): string {
  const s = bp.safety;
  const safeCnt = [
    s.hasG18PlaneAndSafeStartup,
    s.hasExplicitUnitAndDiaRadMode,
    s.hasG50SpindleClampBeforeCss,
    s.hasFixedRpmDuringThreading,
    s.hasZeroChuckJawCollisions,
    s.hasCleanProgramEndAndRetract,
  ].filter(Boolean).length;
  return `${bp.passed ? 'H-07 BACK-PLOT PASS' : 'H-07 BACK-PLOT FAIL'} · ${bp.dialect} · tipErr ${bp.maxTipErrorMm.toExponential(2)} mm · gouges ${String(bp.gougeCount)} · safety ${String(safeCnt)}/6`;
}

export function validateCamMillTurnInput(
  t: CamTurningGenerateParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  const base = validateCamTurningInput(t);
  if (!base.ok) return base;
  const mt = t.millTurn;
  if (mt === undefined) {
    return { ok: false, error: 'Mill-turn parameters are required for live-tooling operations.' };
  }
  if (!Number.isFinite(mt.featureSizeMm) || mt.featureSizeMm <= 0 || mt.featureSizeMm > 500) {
    return { ok: false, error: 'Feature size (Flats / BCD / Slot W) must be in (0, 500] mm.' };
  }
  if (!Number.isFinite(mt.liveToolDiameterMm) || mt.liveToolDiameterMm <= 0 || mt.liveToolDiameterMm > 100) {
    return { ok: false, error: 'Live tool diameter must be in (0, 100] mm.' };
  }
  if (!Number.isFinite(mt.cutDepthMm) || mt.cutDepthMm <= 0 || mt.cutDepthMm > 500) {
    return { ok: false, error: 'Cut depth / Z-length must be in (0, 500] mm.' };
  }
  if (!Number.isInteger(mt.featureCount) || mt.featureCount < 1 || mt.featureCount > 64) {
    return { ok: false, error: 'Sides / Holes count must be an integer in [1, 64].' };
  }
  if (
    (t.operation === 'millturn-c-polar-hex' || t.operation === 'millturn-swiss-subspindle-complete') &&
    mt.featureCount !== 2 &&
    mt.featureCount !== 4 &&
    mt.featureCount !== 6 &&
    mt.featureCount !== 8
  ) {
    return { ok: false, error: 'Polar polygon sides must be 2, 4, 6, or 8.' };
  }
  if (!Number.isFinite(mt.liveRpm) || mt.liveRpm < 100 || mt.liveRpm > 30000) {
    return { ok: false, error: 'Live tool RPM must be in [100, 30000].' };
  }
  return { ok: true };
}

export function formatMillTurnBackPlotSummary(bp: MillTurnBackPlotReport): string {
  const s = bp.safety;
  const safeCnt = [
    s.hasSafeMillTurnStartup,
    s.hasMainSpindleStoppedBeforeLiveEngage,
    s.hasFeedPerMinuteForLiveTooling,
    s.hasBalancedPolarModeCancel,
    s.hasCAxisClampDuringDrillingAndYSlot,
    s.hasYAxisWithinMachineEnvelope,
    s.hasSynchronizedSubSpindleTransfer,
    s.hasZeroCollisionsAndCleanEnd,
  ].filter(Boolean).length;
  return `${bp.passed ? 'H-07 MILL-TURN PASS' : 'H-07 MILL-TURN FAIL'} · safety ${String(safeCnt)}/8 · gouges ${String(bp.gougeCount)} · ${bp.dialect} · tipErr ${bp.maxTipErrorMm.toExponential(2)} mm`;
}

export function validateCamWorkholdingInput(
  w: CamWorkholdingGenerateParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (!Number.isFinite(w.jawStepOrParallelHeightMm) || w.jawStepOrParallelHeightMm < 0 || w.jawStepOrParallelHeightMm > 200) {
    return { ok: false, error: 'Jaw step / parallel height must be in [0, 200] mm.' };
  }
  if (!Number.isFinite(w.stylusOrEdgeFinderDiameterMm) || w.stylusOrEdgeFinderDiameterMm <= 0 || w.stylusOrEdgeFinderDiameterMm > 50) {
    return { ok: false, error: 'Stylus / edge-finder diameter must be in (0, 50] mm.' };
  }
  return { ok: true };
}

export function formatWorkholdingProbeSummary(bp: WorkholdingProbeBackPlotReport): string {
  const s = bp.safety;
  const safeCnt = [
    s.hasSafeStartupAndUnitLock,
    s.hasSpindleStoppedForProbe,
    s.hasBalancedProbeOnOff,
    s.hasProtectedPositioning,
    s.hasValidWcsTarget,
    s.hasValidStylusCompensation,
    s.hasSafeRetractAndEnd,
  ].filter(Boolean).length;
  return `${bp.passed ? 'PROBE BACK-PLOT PASS' : 'PROBE BACK-PLOT FAIL'} · ${bp.dialect} · ${bp.wcsOffset} · safety ${String(safeCnt)}/7 · forbidden ${String(bp.forbiddenCncTokenCount)}`;
}

export function validateCamGenerateInput(
  p: CamGenerateRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (p.workholding?.enabled === true) return validateCamWorkholdingInput(p.workholding);
  if (p.turning?.enabled === true) {
    return p.turning.operation.startsWith('millturn-')
      ? validateCamMillTurnInput(p.turning)
      : validateCamTurningInput(p.turning);
  }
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
  readonly #turnOpSel: HTMLSelectElement;
  readonly #turnStyleSel: HTMLSelectElement;
  readonly #turnDiaSel: HTMLSelectElement;
  readonly #turnOdIn: HTMLInputElement;
  readonly #turnChuckIn: HTMLInputElement;
  readonly #turnPitchIn: HTMLInputElement;
  readonly #turnBladeIn: HTMLInputElement;
  readonly #turnCssIn: HTMLInputElement;
  readonly #turnRpmIn: HTMLInputElement;
  readonly #turnOdLbl: HTMLLabelElement;
  readonly #turnChuckLbl: HTMLLabelElement;
  readonly #turnPitchLbl: HTMLLabelElement;
  readonly #turnBladeLbl: HTMLLabelElement;
  readonly #mtControlsEl: HTMLDivElement;
  readonly #mtMachineSel: HTMLSelectElement;
  readonly #mtFeatSizeIn: HTMLInputElement;
  readonly #mtToolDiaIn: HTMLInputElement;
  readonly #mtCutDepthIn: HTMLInputElement;
  readonly #mtCountIn: HTMLInputElement;
  readonly #mtRpmIn: HTMLInputElement;
  readonly #mtSubCb: HTMLInputElement;
  readonly #mtFeatSizeLbl: HTMLLabelElement;
  readonly #mtToolDiaLbl: HTMLLabelElement;
  readonly #mtCutDepthLbl: HTMLLabelElement;
  readonly #turnGenBtn: HTMLButtonElement;
  readonly #turnPostBtn: HTMLButtonElement;
  readonly #turnDlBtn: HTMLButtonElement;
  readonly #turnStatEl: HTMLDivElement;
  readonly #turnPreEl: HTMLPreElement;
  readonly #whControlsEl: HTMLDivElement;
  readonly #whFixtureSel: HTMLSelectElement;
  readonly #whMachineSel: HTMLSelectElement;
  readonly #whFlipSel: HTMLSelectElement;
  readonly #whJawStepIn: HTMLInputElement;
  readonly #whJawStepLbl: HTMLLabelElement;
  readonly #whProbeDiaSel: HTMLSelectElement;
  readonly #whProbeCycleSel: HTMLSelectElement;
  readonly #whProbeTipIn: HTMLInputElement;
  readonly #whProbeTipLbl: HTMLLabelElement;
  readonly #whEmitBtn: HTMLButtonElement;
  readonly #whStatEl: HTMLDivElement;
  readonly #whPreEl: HTMLPreElement;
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
  #turnStockOdMm = 12.0;
  #turnChuckZMm = -48.0;
  #turnThreadPitchMm = 1.0;
  #turnBladeWidthMm = 2.0;
  #mtFeatSizeMm = 8.0;
  #mtToolDiaMm = 2.0;
  #mtCutDepthMm = 5.0;
  #whJawStepMm = 6.35;
  #whProbeTipMm = 6.0;

  constructor(cb: CamPanelCallbacks) {
    const mkF = (t: string, el: HTMLElement): HTMLLabelElement => createLabeledField(t, el);
    const mkB = (cls: string, text: string, testId: string, fn: () => void): HTMLButtonElement =>
      createActionButton(text, testId, fn, cls);
    const sel = <T extends string = string>(testId: string, ariaLabel: string, defaultValue: T) =>
      createCatalogSelectField<T>({ testId, ariaLabel, defaultValue });
    const makeNumInput = (testId: string, ariaLabel: string, value: number, step: string, min: string, max: string) =>
      createNumberField({ testId, ariaLabel, value, step, min, max });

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

    this.#toolSel = sel('cam-tool-select', 'Tool', 'endmill-flat-6mm');
    this.#matSel = sel<CamMaterialPresetId>('cam-material-select', 'Material', 'al-6061-t6');
    this.#stratSel = sel<CamUiStrategyId>('cam-strategy-select', 'Strategy', '2d-contour');
    this.#wcsSel = sel<CamWcsOffset>('cam-wcs-select', 'WCS', 'G54');
    this.#sdIn = makeNumInput('cam-stepdown', 'Stepdown', 2.5, '0.5', '0.1', '50');
    this.#soIn = makeNumInput('cam-stepover', 'Stepover', 2.0, '0.25', '0.05', '50');
    this.#engIn = makeNumInput('cam-engagement', 'Engagement', 45, '1', '5', '175');

    const bindLen = (input: HTMLInputElement, setMm: (mm: number) => void): void =>
      bindDisplayLengthInput(input, () => this.#displayUnit, setMm);
    bindLen(this.#sdIn, (mm) => {
      this.#stepdownMm = mm;
    });
    bindLen(this.#soIn, (mm) => {
      this.#stepoverMm = mm;
    });

    this.#sdLbl = mkF('Stepdown', this.#sdIn);
    this.#soLbl = mkF('Stepover', this.#soIn);

    this.#genBtn = mkB('studio-primary-btn', 'Generate Toolpath', 'cam-generate-btn', () => {
      const strat = this.#stratSel.value as CamUiStrategyId;
      cb.onGenerateToolpath({
        toolId: this.#toolSel.value,
        materialId: this.#matSel.value as CamMaterialPresetId,
        strategy: strat,
        wcsOffset: this.#wcsSel.value as CamWcsOffset,
        stepdownMm: this.#stepdownMm,
        stepoverMm: this.#stepoverMm,
        targetEngagementDeg: Number(this.#engIn.value),
        ...(strat === 'workholding-and-probing'
          ? {
              workholding: {
                enabled: true as const,
                fixtureKind: this.#whFixtureSel.value as WorkholdingFixtureKind,
                machineId: this.#whMachineSel.value as WorkholdingMachineId,
                flipMode: this.#whFlipSel.value as WorkholdingFlipMode,
                jawStepOrParallelHeightMm: this.#whJawStepMm,
                probeDialect: this.#whProbeDiaSel.value as WorkholdingProbeDialect,
                probeCycle: this.#whProbeCycleSel.value as WorkholdingProbeCycleKind,
                stylusOrEdgeFinderDiameterMm: this.#whProbeTipMm,
              },
            }
          : {}),
      });
    });
    this.#clrBtn = mkB('studio-secondary-btn', 'Clear Overlay', 'cam-clear-btn', () => cb.onClearOverlay());
    this.#tpStat = createStatusBanner('cam-toolpath-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });
    this.#metEl = createFieldGroup('studio-hint', 'cam-metrics-readout');
    this.#geomBadgeEl = createStatusBanner('cam-geometry-source-badge', { className: 'studio-badge-warn', hidden: true, dataset: { geometrySource: 'idle' } });
    this.#warningsEl = createFieldGroup('mach-dfm-item', 'cam-warnings');
    this.#warningsEl.hidden = true;

    this.#turnOpSel = sel<CamTurningOpPresetId>('cam-turning-op-select', 'Turning Operation', 'turn-swiss-complete');
    this.#turnStyleSel = sel<TurningMachineStyle>('cam-turning-machine-style', 'Lathe Machine Style', 'conventional-chuck');
    this.#turnDiaSel = sel<TurningDialectId>('cam-turning-dialect-select', 'Lathe Dialect', 'haas-lathe');
    this.#turnOdIn = makeNumInput('cam-turning-stock-od', 'Stock OD', 12, '0.5', '0.5', '500');
    this.#turnChuckIn = makeNumInput('cam-turning-chuck-z', 'Chuck Clearance Z', -48, '1', '-500', '-2');
    this.#turnPitchIn = makeNumInput('cam-turning-thread-pitch', 'Thread Pitch', 1.0, '0.05', '0.1', '10');
    this.#turnBladeIn = makeNumInput('cam-turning-blade-width', 'Groove / Parting Blade Width', 2.0, '0.1', '0.1', '20');
    this.#turnCssIn = makeNumInput('cam-turning-css', 'CSS m/min', 150, '5', '1', '1000');
    this.#turnRpmIn = makeNumInput('cam-turning-max-rpm', 'Max RPM G50', 6000, '100', '100', '30000');
    bindLen(this.#turnOdIn, (mm) => { this.#turnStockOdMm = mm; });
    bindLen(this.#turnChuckIn, (mm) => { this.#turnChuckZMm = mm; });
    bindLen(this.#turnPitchIn, (mm) => { this.#turnThreadPitchMm = mm; });
    bindLen(this.#turnBladeIn, (mm) => { this.#turnBladeWidthMm = mm; });
    this.#turnOdLbl = mkF('Stock OD (mm)', this.#turnOdIn);
    this.#turnChuckLbl = mkF('Chuck Z (mm)', this.#turnChuckIn);
    this.#turnPitchLbl = mkF('Thread Pitch (mm)', this.#turnPitchIn);
    this.#turnBladeLbl = mkF('Blade Width (mm)', this.#turnBladeIn);

    this.#mtMachineSel = sel<MillTurnMachinePresetId>('cam-millturn-machine-select', 'Mill-Turn Machine Preset', 'haas-st10y-millturn');
    this.#mtFeatSizeIn = makeNumInput('cam-millturn-feature-size', 'Flats / BCD / Slot W', 8.0, '0.5', '0.1', '500');
    this.#mtToolDiaIn = makeNumInput('cam-millturn-tool-dia', 'Live Tool Diameter', 2.0, '0.25', '0.1', '100');
    this.#mtCutDepthIn = makeNumInput('cam-millturn-cut-depth', 'Cut Depth / Z-Len', 5.0, '0.5', '0.1', '500');
    this.#mtCountIn = makeNumInput('cam-millturn-count', 'Sides / Holes (N)', 6, '1', '1', '64');
    this.#mtRpmIn = makeNumInput('cam-millturn-live-rpm', 'Live Tool RPM', 3000, '100', '100', '30000');
    const mtSubBox = createLabeledCheckbox('Sync Sub-Spindle Transfer (G199/M213)', 'cam-millturn-subspindle-cb', false);
    this.#mtSubCb = mtSubBox.checkbox;
    bindLen(this.#mtFeatSizeIn, (mm) => { this.#mtFeatSizeMm = mm; });
    bindLen(this.#mtToolDiaIn, (mm) => { this.#mtToolDiaMm = mm; });
    bindLen(this.#mtCutDepthIn, (mm) => { this.#mtCutDepthMm = mm; });
    this.#mtFeatSizeLbl = mkF('Flats / BCD / Slot W (mm)', this.#mtFeatSizeIn);
    this.#mtToolDiaLbl = mkF('Live Tool Ø (mm)', this.#mtToolDiaIn);
    this.#mtCutDepthLbl = mkF('Cut Depth / Z-Len (mm)', this.#mtCutDepthIn);
    this.#mtControlsEl = createFieldGroup(
      'mach-d02-body',
      'cam-millturn-controls',
      mkF('Mill-Turn Machine (OR-08)', this.#mtMachineSel),
      createDivRow('studio-row', this.#mtFeatSizeLbl, this.#mtToolDiaLbl),
      createDivRow('studio-row', this.#mtCutDepthLbl, mkF('Sides / Holes (N)', this.#mtCountIn)),
      mkF('Live Tool RPM', this.#mtRpmIn),
      mtSubBox.row,
    );
    this.#mtControlsEl.hidden = true;
    this.#mtControlsEl.style.display = 'none';
    const syncMillTurnControls = (): void => {
      const op = this.#turnOpSel.value as CamTurningOpPresetId;
      const isMt = op.startsWith('millturn-');
      this.#mtControlsEl.hidden = !isMt;
      this.#mtControlsEl.style.display = isMt ? '' : 'none';
      if (op === 'millturn-swiss-subspindle-complete') this.#mtSubCb.checked = true;
    };
    this.#turnOpSel.addEventListener('change', syncMillTurnControls);
    this.#mtMachineSel.addEventListener('change', () => {
      const m = this.#mtMachineSel.value as MillTurnMachinePresetId;
      this.#turnDiaSel.value = m === 'fanuc-0itf-swiss-sub' ? 'fanuc-lathe' : m === 'linuxcnc-cy-millturn' ? 'linuxcnc-lathe' : 'haas-lathe';
    });

    this.#turnGenBtn = mkB('studio-primary-btn', 'Generate Turning Program (H-07)', 'cam-turning-generate-btn', () => {
      const op = this.#turnOpSel.value as CamTurningOpPresetId;
      const isMt = op.startsWith('millturn-');
      cb.onGenerateToolpath({
        toolId: this.#toolSel.value,
        materialId: this.#matSel.value as CamMaterialPresetId,
        strategy: op,
        wcsOffset: this.#wcsSel.value as CamWcsOffset,
        stepdownMm: this.#stepdownMm,
        stepoverMm: this.#stepoverMm,
        targetEngagementDeg: Number(this.#engIn.value),
        turning: {
          enabled: true,
          operation: op,
          machineStyle: this.#turnStyleSel.value as TurningMachineStyle,
          stockOdMm: this.#turnStockOdMm,
          chuckClearanceZMm: this.#turnChuckZMm,
          threadPitchMm: this.#turnThreadPitchMm,
          grooveBladeWidthMm: this.#turnBladeWidthMm,
          cssMPerMin: Number(this.#turnCssIn.value),
          maxRpmG50: Number(this.#turnRpmIn.value),
          ...(isMt
            ? {
                millTurn: {
                  machinePresetId: this.#mtMachineSel.value as MillTurnMachinePresetId,
                  featureSizeMm: this.#mtFeatSizeMm,
                  liveToolDiameterMm: this.#mtToolDiaMm,
                  cutDepthMm: this.#mtCutDepthMm,
                  featureCount: Number(this.#mtCountIn.value),
                  liveRpm: Number(this.#mtRpmIn.value),
                  includeSubSpindleTransfer: this.#mtSubCb.checked || op === 'millturn-swiss-subspindle-complete',
                },
              }
            : {}),
        },
      });
    });
    this.#turnPostBtn = mkB('studio-secondary-btn', 'Post & Back-Plot Turning NC', 'cam-turning-post-btn', () =>
      cb.onPostProcess({
        dialect: 'haas-ngc',
        turningDialect: this.#turnDiaSel.value as TurningDialectId,
        outputUnits: this.#unitSel.value as 'mm' | 'in',
        programNumber: 1001,
      }),
    );
    this.#turnDlBtn = mkB('studio-secondary-btn', 'Download Turning NC', 'cam-turning-download-btn', () => cb.onDownloadPost());
    this.#turnStatEl = createStatusBanner('cam-turning-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });
    this.#turnPreEl = createEl('pre', { className: 'horo-sheet-pre', testId: 'cam-turning-gcode-preview' });
    this.#turnPreEl.hidden = true;

    const turningDetails = createEl(
      'details',
      { className: 'mach-d02-details', testId: 'cam-turning-details' },
      createEl('summary', { className: 'mach-d02-summary', text: '2-Axis Turning & Swiss-Type Lathe (H-07)', testId: 'cam-turning-summary' }),
      createDivRow(
        'mach-d02-body',
        createHintText(CAM_TURNING_REF_BADGE_TEXT, 'mach-dfm-item', 'cam-turning-reference-badge'),
        createDivRow('studio-row', mkF('Operation', this.#turnOpSel), mkF('Machine Style', this.#turnStyleSel)),
        this.#mtControlsEl,
        mkF('Lathe Dialect', this.#turnDiaSel),
        createDivRow('studio-row', this.#turnOdLbl, this.#turnChuckLbl),
        createDivRow('studio-row', this.#turnPitchLbl, this.#turnBladeLbl),
        createDivRow('studio-row', mkF('CSS (m/min)', this.#turnCssIn), mkF('Max RPM (G50)', this.#turnRpmIn)),
        this.#turnGenBtn,
        createButtonRow('studio-btn-row', this.#turnPostBtn, this.#turnDlBtn),
        this.#turnStatEl,
        this.#turnPreEl,
      ),
    );

    this.#whFixtureSel = sel<WorkholdingFixtureKind>('cam-wh-fixture-kind', 'Workholding Fixture', 'soft-jaws');
    this.#whMachineSel = sel<WorkholdingMachineId>('cam-wh-machine-select', 'Shop Machine Envelope', 'haas-mini-mill');
    this.#whFlipSel = sel<WorkholdingFlipMode>('cam-wh-flip-mode', 'Multi-Setup Flip Mode', 'flip-x-180-g55');
    this.#whJawStepIn = makeNumInput('cam-wh-jaw-step-mm', 'Jaw Step / Parallel Height', 6.35, '0.25', '0', '200');
    this.#whProbeDiaSel = sel<WorkholdingProbeDialect>('cam-wh-probe-dialect', 'Probing / Pickup Dialect', 'haas-renishaw');
    this.#whProbeCycleSel = sel<WorkholdingProbeCycleKind>('cam-wh-probe-cycle', 'Probing / Pickup Cycle', 'bore-boss-center');
    this.#whProbeTipIn = makeNumInput('cam-wh-probe-tip-mm', 'Stylus / Edge-Finder Diameter', 6.0, '0.1', '0.5', '50');
    bindLen(this.#whJawStepIn, (mm) => { this.#whJawStepMm = mm; });
    bindLen(this.#whProbeTipIn, (mm) => { this.#whProbeTipMm = mm; });
    this.#whJawStepLbl = mkF('Jaw Step / Parallel (mm)', this.#whJawStepIn);
    this.#whProbeTipLbl = mkF('Stylus / Edge-Finder Ø (mm)', this.#whProbeTipIn);
    this.#whEmitBtn = mkB('studio-secondary-btn', 'Emit Probe / Pickup Routine', 'cam-wh-emit-probe-btn', () =>
      cb.onPostProcess({
        dialect: 'haas-ngc',
        outputUnits: this.#unitSel.value as 'mm' | 'in',
        programNumber: 9001,
        probingTarget: this.#whProbeDiaSel.value as WorkholdingProbeDialect,
        probingCycle: this.#whProbeCycleSel.value as WorkholdingProbeCycleKind,
        probingStylusDiameterMm: this.#whProbeTipMm,
      }),
    );
    this.#whStatEl = createStatusBanner('cam-wh-status', {
      className: 'studio-result-box',
      hidden: false,
      dataset: { state: 'idle', forbiddenTokens: '0' },
    });
    this.#whPreEl = createEl('pre', { className: 'horo-sheet-pre', testId: 'cam-wh-preview' });
    this.#whPreEl.hidden = true;
    this.#whControlsEl = createFieldGroup(
      'mach-d02-body',
      'cam-workholding-controls',
      createDivRow('studio-row', mkF('Fixture', this.#whFixtureSel), mkF('Machine', this.#whMachineSel)),
      createDivRow('studio-row', mkF('Setup / Flip', this.#whFlipSel), this.#whJawStepLbl),
      createDivRow('studio-row', mkF('Probe / DRO Target', this.#whProbeDiaSel), mkF('Pickup Cycle', this.#whProbeCycleSel)),
      createDivRow('studio-row', this.#whProbeTipLbl, this.#whEmitBtn),
      this.#whStatEl,
      this.#whPreEl,
    );
    this.#whControlsEl.hidden = true;
    this.#whControlsEl.style.display = 'none';
    const syncWorkholdingControls = (): void => {
      const isWh = this.#stratSel.value === 'workholding-and-probing';
      this.#whControlsEl.hidden = !isWh;
      this.#whControlsEl.style.display = isWh ? '' : 'none';
    };
    this.#stratSel.addEventListener('change', syncWorkholdingControls);

    const tpPane = createFieldGroup(
      'studio-pane',
      'cam-toolpaths-pane',
      createHintText('reference-default feeds/speeds (6k–10k rpm shop CNC class — verify before cutting)', 'mach-dfm-item', 'cam-material-badge'),
      mkF('Strategy', this.#stratSel),
      this.#whControlsEl,
      mkF('Tool', this.#toolSel),
      createDivRow('studio-grid-2', mkF('Material', this.#matSel), mkF('WCS', this.#wcsSel)),
      createDivRow('studio-grid-3', this.#sdLbl, this.#soLbl, mkF('Engage °', this.#engIn)),
      createButtonRow('studio-btn-row', this.#genBtn, this.#clrBtn),
      this.#tpStat,
      this.#metEl,
      this.#geomBadgeEl,
      this.#warningsEl,
      turningDetails,
    );

    this.#engSel = sel<CamSimEngineId>('cam-sim-engine-select', 'Sim Engine', 'zmap');
    this.#pitchIn = makeNumInput('cam-sim-pitch', 'Pitch', 0.5, '0.1', '0.01', '10');
    bindLen(this.#pitchIn, (mm) => { this.#pitchMm = mm; });
    this.#pitchLbl = mkF('Pitch (mm)', this.#pitchIn);
    const fixBox = createLabeledCheckbox('Seed Fixture Clamp Keep-Out (C-08)', 'cam-sim-fixture-checkbox', false);
    this.#fixChk = fixBox.checkbox;
    const prevBox = createLabeledCheckbox('3D Stock Preview Mesh', 'cam-sim-preview-checkbox', true, (v) => cb.onToggleStockPreviewVisible(v));
    this.#prevChk = prevBox.checkbox;
    this.#simBtn = mkB('studio-primary-btn', 'Run Stock & Collision Sim', 'cam-run-sim-btn', () =>
      cb.onRunSimulation({
        engine: this.#engSel.value as CamSimEngineId,
        requestedPitchMm: this.#pitchMm,
        seedFixtureCollision: this.#fixChk.checked,
        includeStockPreview: this.#prevChk.checked,
      }),
    );
    this.#ramEl = createStatusBanner('cam-sim-ram-badge', { className: 'horo-ok-badge', hidden: false, dataset: { clamped: 'false', bytes: '0' } });
    this.#simStat = createStatusBanner('cam-sim-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });

    const simPane = createFieldGroup(
      'studio-pane',
      'cam-sim-pane',
      createDivRow('studio-grid-2', mkF('Engine', this.#engSel), this.#pitchLbl),
      fixBox.row,
      prevBox.row,
      this.#simBtn,
      this.#ramEl,
      this.#simStat,
    );

    this.#diaSel = sel<PostDialectId>('cam-dialect-select', 'Dialect', 'haas-ngc');
    this.#unitSel = sel<'mm' | 'in'>('cam-units-select', 'Units', 'mm');
    this.#postBtn = mkB('studio-primary-btn', 'Post-Process & Back-Plot', 'cam-post-btn', () =>
      cb.onPostProcess({ dialect: this.#diaSel.value as PostDialectId, outputUnits: this.#unitSel.value as 'mm' | 'in', programNumber: 1001 }),
    );
    this.#dlBtn = mkB('studio-secondary-btn', 'Download NC', 'cam-download-btn', () => cb.onDownloadPost());
    this.#bpEl = createStatusBanner('cam-backplot-badge', { className: 'horo-ok-badge', hidden: false, dataset: { passed: 'false' } });
    this.#postStat = createStatusBanner('cam-post-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });
    this.#preEl = createEl('pre', { className: 'horo-sheet-pre', testId: 'cam-gcode-preview' });

    const postPane = createFieldGroup(
      'studio-pane',
      'cam-post-pane',
      createHintText('OR-08 reference-default (TODO-OWNER CNC): Haas Mini Mill / Tormach 1100MX class — dry-run at 25% rapid', 'mach-dfm-item', 'cam-or08-badge'),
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
    this.#turnOdLbl.firstElementChild!.textContent = `Stock OD (${s})`;
    this.#turnChuckLbl.firstElementChild!.textContent = `Chuck Z (${s})`;
    this.#turnPitchLbl.firstElementChild!.textContent = `Thread Pitch (${s})`;
    this.#turnBladeLbl.firstElementChild!.textContent = `Blade Width (${s})`;
    this.#mtFeatSizeLbl.firstElementChild!.textContent = `Flats / BCD / Slot W (${s})`;
    this.#mtToolDiaLbl.firstElementChild!.textContent = `Live Tool Ø (${s})`;
    this.#mtCutDepthLbl.firstElementChild!.textContent = `Cut Depth / Z-Len (${s})`;
    this.#whJawStepLbl.firstElementChild!.textContent = `Jaw Step / Parallel (${s})`;
    this.#whProbeTipLbl.firstElementChild!.textContent = `Stylus / Edge-Finder Ø (${s})`;
    const isMm = nextUnit === 'mm';
    for (const [inp, step, mm] of [
      [this.#sdIn, '0.5', this.#stepdownMm],
      [this.#soIn, '0.25', this.#stepoverMm],
      [this.#pitchIn, '0.1', this.#pitchMm],
      [this.#turnOdIn, '0.5', this.#turnStockOdMm],
      [this.#turnChuckIn, '1', this.#turnChuckZMm],
      [this.#turnPitchIn, '0.05', this.#turnThreadPitchMm],
      [this.#turnBladeIn, '0.1', this.#turnBladeWidthMm],
      [this.#mtFeatSizeIn, '0.5', this.#mtFeatSizeMm],
      [this.#mtToolDiaIn, '0.25', this.#mtToolDiaMm],
      [this.#mtCutDepthIn, '0.5', this.#mtCutDepthMm],
      [this.#whJawStepIn, '0.25', this.#whJawStepMm],
      [this.#whProbeTipIn, '0.1', this.#whProbeTipMm],
    ] as const) {
      inp.step = isMm ? step : 'any';
      inp.removeAttribute('min');
      inp.removeAttribute('max');
      if (Number.isFinite(mm)) inp.value = fmtUnitVal(mm, nextUnit);
    }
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
    const hasTurn = state.toolpath?.turningMeta !== undefined;
    const hasWh = state.toolpath?.workholdingMeta !== undefined;
    const hasTurnPost = state.post?.turningBackPlot !== undefined || state.post?.millTurnBackPlot !== undefined;
    this.#genBtn.disabled = state.busy;
    this.#clrBtn.disabled = state.busy || (!hasTp && state.sim === null);
    this.#simBtn.disabled = state.busy || !hasTp || hasTurn || hasWh;
    this.#postBtn.disabled = state.busy || !hasTp || hasTurn || hasWh;
    this.#dlBtn.disabled = state.busy || state.post === null;
    this.#turnGenBtn.disabled = state.busy;
    this.#turnPostBtn.disabled = state.busy || !hasTurn;
    this.#turnDlBtn.disabled = state.busy || !hasTurnPost;
    this.#whEmitBtn.disabled = state.busy;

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

    if (state.post?.millTurnBackPlot !== undefined) {
      const p = state.post;
      const bp = p.millTurnBackPlot!;
      Object.assign(this.#turnStatEl.dataset, {
        state: bp.passed ? 'valid' : 'invalid',
        dialect: bp.dialect,
        passed: String(bp.passed),
        gouges: String(bp.gougeCount),
        millTurn: 'true',
      });
      this.#turnStatEl.textContent = `${formatMillTurnBackPlotSummary(bp)} · ${p.filename} (${String(p.lineCount)} lines)`;
      const lines = p.code.split('\n');
      this.#turnPreEl.hidden = false;
      this.#turnPreEl.textContent =
        lines.length > 36 ? `${lines.slice(0, 36).join('\n')}\n... (${String(lines.length - 36)} more lines)` : p.code;
      this.#turnDlBtn.textContent = `Download ${p.fileExtension}`;
    } else if (state.post?.turningBackPlot !== undefined) {
      const p = state.post;
      const bp = p.turningBackPlot!;
      Object.assign(this.#turnStatEl.dataset, {
        state: bp.passed ? 'valid' : 'invalid',
        dialect: bp.dialect,
        passed: String(bp.passed),
        gouges: String(bp.gougeCount),
      });
      delete this.#turnStatEl.dataset['millTurn'];
      this.#turnStatEl.textContent = `${formatTurningBackPlotSummary(bp)} · ${p.filename} (${String(p.lineCount)} lines)`;
      const lines = p.code.split('\n');
      this.#turnPreEl.hidden = false;
      this.#turnPreEl.textContent =
        lines.length > 36 ? `${lines.slice(0, 36).join('\n')}\n... (${String(lines.length - 36)} more lines)` : p.code;
      this.#turnDlBtn.textContent = `Download ${p.fileExtension}`;
    } else if (state.toolpath?.turningMeta !== undefined) {
      const tm = state.toolpath.turningMeta;
      Object.assign(this.#turnStatEl.dataset, {
        state: 'generated',
        style: tm.machineStyle,
        zones: String(tm.swissZoneCount),
        ops: String(tm.operationCount),
      });
      if (tm.millTurnMode === true) {
        this.#turnStatEl.dataset['millTurn'] = 'true';
        this.#turnStatEl.textContent = `H-07 Mill-Turn ready · ${String(tm.liveOpCount ?? tm.operationCount)} live op(s) · C-indexes ${String(tm.cAxisIndexCount ?? 0)}${tm.hasSubSpindleTransfer ? ' · Sub-Spindle G55' : ''} · ${String(state.toolpath.moveCount)} moves`;
      } else {
        delete this.#turnStatEl.dataset['millTurn'];
        this.#turnStatEl.textContent = `H-07 ready · ${tm.machineStyle} · ${String(tm.operationCount)} ops · ${String(tm.swissZoneCount)} Swiss zone(s) · ${String(state.toolpath.moveCount)} moves`;
      }
      this.#turnPreEl.hidden = true;
      this.#turnPreEl.textContent = '';
      this.#turnDlBtn.textContent = 'Download Turning NC';
    } else {
      this.#turnStatEl.dataset['state'] = 'idle';
      delete this.#turnStatEl.dataset['millTurn'];
      this.#turnStatEl.textContent = 'Expand and click Generate Turning Program (H-07).';
      this.#turnPreEl.hidden = true;
      this.#turnPreEl.textContent = '';
      this.#turnDlBtn.textContent = 'Download Turning NC';
    }

    if (state.post?.probingBackPlot !== undefined) {
      const p = state.post;
      const bp = p.probingBackPlot!;
      Object.assign(this.#whStatEl.dataset, {
        state: bp.passed ? 'valid' : 'invalid',
        dialect: bp.dialect,
        passed: String(bp.passed),
        forbiddenTokens: String(bp.forbiddenCncTokenCount),
        wcs: bp.wcsOffset,
      });
      this.#whStatEl.textContent = `${formatWorkholdingProbeSummary(bp)} · ${p.filename} (${String(p.lineCount)} lines)`;
      const lines = p.code.split('\n');
      this.#whPreEl.hidden = false;
      this.#whPreEl.textContent =
        lines.length > 40 ? `${lines.slice(0, 40).join('\n')}\n... (${String(lines.length - 40)} more lines)` : p.code;
    } else if (state.toolpath?.workholdingMeta !== undefined) {
      const wm = state.toolpath.workholdingMeta;
      Object.assign(this.#whStatEl.dataset, {
        state: wm.passed ? 'valid' : 'invalid',
        passed: String(wm.passed),
        setups: String(wm.setupCount),
        wcs: wm.wcsList.join('/'),
        collisions: String(wm.collisionCount),
        envelope: String(wm.fitsMachineEnvelope),
        forbiddenTokens: '0',
      });
      this.#whStatEl.textContent = `Workholding ${wm.passed ? 'PASS' : 'CHECK'} · ${String(wm.setupCount)} setup(s) (${wm.wcsList.join('/')}) · det(R)=+1 · ${String(wm.totalKeepOutCount)} keep-outs · env ${wm.fitsMachineEnvelope ? 'OK' : 'EXCEEDED'} · ${String(wm.collisionCount)} collisions · grip ${wm.jawGripDepthMm.toFixed(2)} mm · Z_clr ${wm.recommendedClearanceZMm.toFixed(1)} mm`;
      this.#whPreEl.hidden = true;
      this.#whPreEl.textContent = '';
    } else {
      Object.assign(this.#whStatEl.dataset, { state: 'idle', forbiddenTokens: '0' });
      this.#whStatEl.textContent = 'Select fixture/machine and click Generate Toolpath or Emit Probe / Pickup Routine.';
      this.#whPreEl.hidden = true;
      this.#whPreEl.textContent = '';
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
