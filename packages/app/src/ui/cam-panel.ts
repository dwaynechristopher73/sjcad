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
import type { DisplayUnit } from '@sjcad/kernel/precision';
import { createEl } from './dom.js';
import {
  applyDataset,
  bindDisplayLengthInput,
  sel,
  createActionButton,
  createButtonRow,
  createDivRow,
  createDrawerHeader,
  createFieldGroup,
  createHintText,
  createLabeledCheckbox,
  createLabeledField,
  createPreBox,
  createStatusBanner,
  createTabStrip,
  formatByteCount,
  formatTruncatedLines,
  hiddenEl,
  makeNumInput,
  setDisplayVisible,
  syncBannerText,
  syncUnitFieldGroup,
  validateNumericRanges,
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

export const CAM_TURNING_REF_BADGE_TEXT =
  'TODO-OWNER (reference-default): No physical lathe configured — verify chuck clearance & dry-run before cutting';

export function validateCamTurningInput(
  t: CamTurningGenerateParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  return validateNumericRanges([
    [t.stockOdMm, 0, 500, 'Stock OD must be in (0, 500] mm.', 'open-lo'],
    [t.chuckClearanceZMm, -Infinity, -2, 'Chuck clearance Z must be <= -2 mm.', 'open-hi'],
    [t.threadPitchMm, 0, 10, 'Thread pitch must be in (0, 10] mm.', 'open-lo'],
    [t.grooveBladeWidthMm, 0, 20, 'Blade width must be in (0, 20] mm.', 'open-lo'],
    [t.cssMPerMin, 0, 1000, 'CSS must be in (0, 1000] m/min.', 'open-lo'],
    [t.maxRpmG50, 100, 30000, 'Max RPM (G50) must be in [100, 30000].'],
  ]);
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
  const r1 = validateNumericRanges([
    [mt.featureSizeMm, 0, 500, 'Feature size (Flats / BCD / Slot W) must be in (0, 500] mm.', 'open-lo'],
    [mt.liveToolDiameterMm, 0, 100, 'Live tool diameter must be in (0, 100] mm.', 'open-lo'],
    [mt.cutDepthMm, 0, 500, 'Cut depth / Z-length must be in (0, 500] mm.', 'open-lo'],
    [mt.featureCount, 1, 64, 'Sides / Holes count must be an integer in [1, 64].', 'int'],
  ]);
  if (!r1.ok) return r1;
  if (
    (t.operation === 'millturn-c-polar-hex' || t.operation === 'millturn-swiss-subspindle-complete') &&
    mt.featureCount !== 2 &&
    mt.featureCount !== 4 &&
    mt.featureCount !== 6 &&
    mt.featureCount !== 8
  ) {
    return { ok: false, error: 'Polar polygon sides must be 2, 4, 6, or 8.' };
  }
  return validateNumericRanges([[mt.liveRpm, 100, 30000, 'Live tool RPM must be in [100, 30000].']]);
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
  return validateNumericRanges([
    [w.jawStepOrParallelHeightMm, 0, 200, 'Jaw step / parallel height must be in [0, 200] mm.'],
    [w.stylusOrEdgeFinderDiameterMm, 0, 50, 'Stylus / edge-finder diameter must be in (0, 50] mm.', 'open-lo'],
  ]);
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
  return validateNumericRanges([
    [p.stepdownMm, 0, 50, 'Stepdown must be in (0, 50] mm.', 'open-lo'],
    [p.stepoverMm, 0, 50, 'Stepover must be in (0, 50] mm.', 'open-lo'],
    [p.targetEngagementDeg, 5, 175, 'Engagement must be in [5, 175] deg.'],
  ]);
}

export function validateCamSimInput(
  p: CamSimRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  return validateNumericRanges([[p.requestedPitchMm, 0, 10, 'Pitch must be in (0, 10] mm.', 'open-lo']]);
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
  readonly #genBtn: HTMLButtonElement;
  readonly #clrBtn: HTMLButtonElement;
  readonly #tpStat: HTMLDivElement;
  readonly #metEl: HTMLDivElement;
  readonly #geomBadgeEl: HTMLDivElement;
  readonly #warningsEl: HTMLDivElement;
  readonly #turnGenBtn: HTMLButtonElement;
  readonly #turnPostBtn: HTMLButtonElement;
  readonly #turnDlBtn: HTMLButtonElement;
  readonly #turnStatEl: HTMLDivElement;
  readonly #turnPreEl: HTMLPreElement;
  readonly #whEmitBtn: HTMLButtonElement;
  readonly #whStatEl: HTMLDivElement;
  readonly #whPreEl: HTMLPreElement;
  readonly #whControlsEl: HTMLDivElement;
  readonly #stratSel: HTMLSelectElement;
  readonly #whJawStepIn: HTMLInputElement;
  readonly #whProbeTipIn: HTMLInputElement;
  readonly #simBtn: HTMLButtonElement;
  readonly #ramEl: HTMLDivElement;
  readonly #simStat: HTMLDivElement;
  readonly #postBtn: HTMLButtonElement;
  readonly #dlBtn: HTMLButtonElement;
  readonly #bpEl: HTMLDivElement;
  readonly #postStat: HTMLDivElement;
  readonly #preEl: HTMLPreElement;
  readonly #syncUnit: (u: DisplayUnit) => void;

  #displayUnit: DisplayUnit = 'mm';

  constructor(cb: CamPanelCallbacks) {
    const mkF = (t: string, el: HTMLElement): HTMLLabelElement => createLabeledField(t, el);
    const mkB = (cls: string, text: string, testId: string, fn: () => void): HTMLButtonElement =>
      createActionButton(text, testId, fn, cls);
    const tinyNum = (testId: string, ariaLabel: string, value: number, step: string, min: string, max: string) =>
      makeNumInput(testId, ariaLabel, value, min, max, step, 'studio-input');

    const mmVals = {
      sd: 2.5, so: 2.0, pitch: 0.5, od: 12.0, chuck: -48.0, tPitch: 1.0, blade: 2.0,
      mtFeat: 8.0, mtDia: 2.0, mtDepth: 5.0, whJaw: 6.35, whTip: 6.0,
    };
    const bindMm = (input: HTMLInputElement, key: keyof typeof mmVals): void =>
      bindDisplayLengthInput(input, () => this.#displayUnit, (mm) => { mmVals[key] = mm; });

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

    const toolSel = sel('cam-tool-select', 'Tool', 'endmill-flat-6mm');
    const matSel = sel<CamMaterialPresetId>('cam-material-select', 'Material', 'al-6061-t6');
    this.#stratSel = sel<CamUiStrategyId>('cam-strategy-select', 'Strategy', '2d-contour');
    const wcsSel = sel<CamWcsOffset>('cam-wcs-select', 'WCS', 'G54');
    const sdIn = tinyNum('cam-stepdown', 'Stepdown', 2.5, '0.5', '0.1', '50');
    const soIn = tinyNum('cam-stepover', 'Stepover', 2.0, '0.25', '0.05', '50');
    const engIn = tinyNum('cam-engagement', 'Engagement', 45, '1', '5', '175');
    bindMm(sdIn, 'sd');
    bindMm(soIn, 'so');
    const sdLbl = mkF('Stepdown', sdIn);
    const soLbl = mkF('Stepover', soIn);

    const whFixtureSel = sel<WorkholdingFixtureKind>('cam-wh-fixture-kind', 'Workholding Fixture', 'soft-jaws');
    const whMachineSel = sel<WorkholdingMachineId>('cam-wh-machine-select', 'Shop Machine Envelope', 'haas-mini-mill');
    const whFlipSel = sel<WorkholdingFlipMode>('cam-wh-flip-mode', 'Multi-Setup Flip Mode', 'flip-x-180-g55');
    this.#whJawStepIn = tinyNum('cam-wh-jaw-step-mm', 'Jaw Step / Parallel Height', 6.35, '0.25', '0', '200');
    const whProbeDiaSel = sel<WorkholdingProbeDialect>('cam-wh-probe-dialect', 'Probing / Pickup Dialect', 'haas-renishaw');
    const whProbeCycleSel = sel<WorkholdingProbeCycleKind>('cam-wh-probe-cycle', 'Probing / Pickup Cycle', 'bore-boss-center');
    this.#whProbeTipIn = tinyNum('cam-wh-probe-tip-mm', 'Stylus / Edge-Finder Diameter', 6.0, '0.1', '0.5', '50');
    bindMm(this.#whJawStepIn, 'whJaw');
    bindMm(this.#whProbeTipIn, 'whTip');
    const whJawStepLbl = mkF('Jaw Step / Parallel (mm)', this.#whJawStepIn);
    const whProbeTipLbl = mkF('Stylus / Edge-Finder Ø (mm)', this.#whProbeTipIn);

    const diaSel = sel<PostDialectId>('cam-dialect-select', 'Dialect', 'haas-ngc');
    const unitSel = sel<'mm' | 'in'>('cam-units-select', 'Units', 'mm');

    this.#genBtn = mkB('studio-primary-btn', 'Generate Toolpath', 'cam-generate-btn', () => {
      const strat = this.#stratSel.value as CamUiStrategyId;
      cb.onGenerateToolpath({
        toolId: toolSel.value,
        materialId: matSel.value as CamMaterialPresetId,
        strategy: strat,
        wcsOffset: wcsSel.value as CamWcsOffset,
        stepdownMm: mmVals.sd,
        stepoverMm: mmVals.so,
        targetEngagementDeg: Number(engIn.value),
        ...(strat === 'workholding-and-probing'
          ? {
              workholding: {
                enabled: true as const,
                fixtureKind: whFixtureSel.value as WorkholdingFixtureKind,
                machineId: whMachineSel.value as WorkholdingMachineId,
                flipMode: whFlipSel.value as WorkholdingFlipMode,
                jawStepOrParallelHeightMm: mmVals.whJaw,
                probeDialect: whProbeDiaSel.value as WorkholdingProbeDialect,
                probeCycle: whProbeCycleSel.value as WorkholdingProbeCycleKind,
                stylusOrEdgeFinderDiameterMm: mmVals.whTip,
              },
            }
          : {}),
      });
    });
    this.#clrBtn = mkB('studio-secondary-btn', 'Clear Overlay', 'cam-clear-btn', () => cb.onClearOverlay());
    this.#tpStat = createStatusBanner('cam-toolpath-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });
    this.#metEl = createFieldGroup('studio-hint', 'cam-metrics-readout');
    this.#geomBadgeEl = createStatusBanner('cam-geometry-source-badge', { className: 'studio-badge-warn', hidden: true, dataset: { geometrySource: 'idle' } });
    this.#warningsEl = hiddenEl(createFieldGroup('mach-dfm-item', 'cam-warnings'));

    const turnOpSel = sel<CamTurningOpPresetId>('cam-turning-op-select', 'Turning Operation', 'turn-swiss-complete');
    const turnStyleSel = sel<TurningMachineStyle>('cam-turning-machine-style', 'Lathe Machine Style', 'conventional-chuck');
    const turnDiaSel = sel<TurningDialectId>('cam-turning-dialect-select', 'Lathe Dialect', 'haas-lathe');
    const turnOdIn = tinyNum('cam-turning-stock-od', 'Stock OD', 12, '0.5', '0.5', '500');
    const turnChuckIn = tinyNum('cam-turning-chuck-z', 'Chuck Clearance Z', -48, '1', '-500', '-2');
    const turnPitchIn = tinyNum('cam-turning-thread-pitch', 'Thread Pitch', 1.0, '0.05', '0.1', '10');
    const turnBladeIn = tinyNum('cam-turning-blade-width', 'Groove / Parting Blade Width', 2.0, '0.1', '0.1', '20');
    const turnCssIn = tinyNum('cam-turning-css', 'CSS m/min', 150, '5', '1', '1000');
    const turnRpmIn = tinyNum('cam-turning-max-rpm', 'Max RPM G50', 6000, '100', '100', '30000');
    bindMm(turnOdIn, 'od');
    bindMm(turnChuckIn, 'chuck');
    bindMm(turnPitchIn, 'tPitch');
    bindMm(turnBladeIn, 'blade');
    const turnOdLbl = mkF('Stock OD (mm)', turnOdIn);
    const turnChuckLbl = mkF('Chuck Z (mm)', turnChuckIn);
    const turnPitchLbl = mkF('Thread Pitch (mm)', turnPitchIn);
    const turnBladeLbl = mkF('Blade Width (mm)', turnBladeIn);

    const mtMachineSel = sel<MillTurnMachinePresetId>('cam-millturn-machine-select', 'Mill-Turn Machine Preset', 'haas-st10y-millturn');
    const mtFeatSizeIn = tinyNum('cam-millturn-feature-size', 'Flats / BCD / Slot W', 8.0, '0.5', '0.1', '500');
    const mtToolDiaIn = tinyNum('cam-millturn-tool-dia', 'Live Tool Diameter', 2.0, '0.25', '0.1', '100');
    const mtCutDepthIn = tinyNum('cam-millturn-cut-depth', 'Cut Depth / Z-Len', 5.0, '0.5', '0.1', '500');
    const mtCountIn = tinyNum('cam-millturn-count', 'Sides / Holes (N)', 6, '1', '1', '64');
    const mtRpmIn = tinyNum('cam-millturn-live-rpm', 'Live Tool RPM', 3000, '100', '100', '30000');
    const mtSubBox = createLabeledCheckbox('Sync Sub-Spindle Transfer (G199/M213)', 'cam-millturn-subspindle-cb', false);
    bindMm(mtFeatSizeIn, 'mtFeat');
    bindMm(mtToolDiaIn, 'mtDia');
    bindMm(mtCutDepthIn, 'mtDepth');
    const mtFeatSizeLbl = mkF('Flats / BCD / Slot W (mm)', mtFeatSizeIn);
    const mtToolDiaLbl = mkF('Live Tool Ø (mm)', mtToolDiaIn);
    const mtCutDepthLbl = mkF('Cut Depth / Z-Len (mm)', mtCutDepthIn);
    const mtControlsEl = createFieldGroup(
      'mach-d02-body',
      'cam-millturn-controls',
      mkF('Mill-Turn Machine (OR-08)', mtMachineSel),
      createDivRow('studio-row', mtFeatSizeLbl, mtToolDiaLbl),
      createDivRow('studio-row', mtCutDepthLbl, mkF('Sides / Holes (N)', mtCountIn)),
      mkF('Live Tool RPM', mtRpmIn),
      mtSubBox.row,
    );
    setDisplayVisible(mtControlsEl, false);
    turnOpSel.addEventListener('change', () => {
      const op = turnOpSel.value as CamTurningOpPresetId;
      setDisplayVisible(mtControlsEl, op.startsWith('millturn-'));
      if (op === 'millturn-swiss-subspindle-complete') mtSubBox.checkbox.checked = true;
    });
    mtMachineSel.addEventListener('change', () => {
      const m = mtMachineSel.value as MillTurnMachinePresetId;
      turnDiaSel.value = m === 'fanuc-0itf-swiss-sub' ? 'fanuc-lathe' : m === 'linuxcnc-cy-millturn' ? 'linuxcnc-lathe' : 'haas-lathe';
    });

    this.#turnGenBtn = mkB('studio-primary-btn', 'Generate Turning Program (H-07)', 'cam-turning-generate-btn', () => {
      const op = turnOpSel.value as CamTurningOpPresetId;
      const isMt = op.startsWith('millturn-');
      cb.onGenerateToolpath({
        toolId: toolSel.value,
        materialId: matSel.value as CamMaterialPresetId,
        strategy: op,
        wcsOffset: wcsSel.value as CamWcsOffset,
        stepdownMm: mmVals.sd,
        stepoverMm: mmVals.so,
        targetEngagementDeg: Number(engIn.value),
        turning: {
          enabled: true,
          operation: op,
          machineStyle: turnStyleSel.value as TurningMachineStyle,
          stockOdMm: mmVals.od,
          chuckClearanceZMm: mmVals.chuck,
          threadPitchMm: mmVals.tPitch,
          grooveBladeWidthMm: mmVals.blade,
          cssMPerMin: Number(turnCssIn.value),
          maxRpmG50: Number(turnRpmIn.value),
          ...(isMt
            ? {
                millTurn: {
                  machinePresetId: mtMachineSel.value as MillTurnMachinePresetId,
                  featureSizeMm: mmVals.mtFeat,
                  liveToolDiameterMm: mmVals.mtDia,
                  cutDepthMm: mmVals.mtDepth,
                  featureCount: Number(mtCountIn.value),
                  liveRpm: Number(mtRpmIn.value),
                  includeSubSpindleTransfer: mtSubBox.checkbox.checked || op === 'millturn-swiss-subspindle-complete',
                },
              }
            : {}),
        },
      });
    });
    this.#turnPostBtn = mkB('studio-secondary-btn', 'Post & Back-Plot Turning NC', 'cam-turning-post-btn', () =>
      cb.onPostProcess({
        dialect: 'haas-ngc',
        turningDialect: turnDiaSel.value as TurningDialectId,
        outputUnits: unitSel.value as 'mm' | 'in',
        programNumber: 1001,
      }),
    );
    this.#turnDlBtn = mkB('studio-secondary-btn', 'Download Turning NC', 'cam-turning-download-btn', () => cb.onDownloadPost());
    this.#turnStatEl = createStatusBanner('cam-turning-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });
    this.#turnPreEl = createPreBox('cam-turning-gcode-preview', 'horo-sheet-pre');

    const turningDetails = createEl(
      'details',
      { className: 'mach-d02-details', testId: 'cam-turning-details' },
      createEl('summary', { className: 'mach-d02-summary', text: '2-Axis Turning & Swiss-Type Lathe (H-07)', testId: 'cam-turning-summary' }),
      createDivRow(
        'mach-d02-body',
        createHintText(CAM_TURNING_REF_BADGE_TEXT, 'mach-dfm-item', 'cam-turning-reference-badge'),
        createDivRow('studio-row', mkF('Operation', turnOpSel), mkF('Machine Style', turnStyleSel)),
        mtControlsEl,
        mkF('Lathe Dialect', turnDiaSel),
        createDivRow('studio-row', turnOdLbl, turnChuckLbl),
        createDivRow('studio-row', turnPitchLbl, turnBladeLbl),
        createDivRow('studio-row', mkF('CSS (m/min)', turnCssIn), mkF('Max RPM (G50)', turnRpmIn)),
        this.#turnGenBtn,
        createButtonRow('studio-btn-row', this.#turnPostBtn, this.#turnDlBtn),
        this.#turnStatEl,
        this.#turnPreEl,
      ),
    );

    this.#whEmitBtn = mkB('studio-secondary-btn', 'Emit Probe / Pickup Routine', 'cam-wh-emit-probe-btn', () =>
      cb.onPostProcess({
        dialect: 'haas-ngc',
        outputUnits: unitSel.value as 'mm' | 'in',
        programNumber: 9001,
        probingTarget: whProbeDiaSel.value as WorkholdingProbeDialect,
        probingCycle: whProbeCycleSel.value as WorkholdingProbeCycleKind,
        probingStylusDiameterMm: mmVals.whTip,
      }),
    );
    this.#whStatEl = createStatusBanner('cam-wh-status', {
      className: 'studio-result-box',
      hidden: false,
      dataset: { state: 'idle', forbiddenTokens: '0' },
    });
    this.#whPreEl = createPreBox('cam-wh-preview', 'horo-sheet-pre');
    this.#whControlsEl = createFieldGroup(
      'mach-d02-body',
      'cam-workholding-controls',
      createDivRow('studio-row', mkF('Fixture', whFixtureSel), mkF('Machine', whMachineSel)),
      createDivRow('studio-row', mkF('Setup / Flip', whFlipSel), whJawStepLbl),
      createDivRow('studio-row', mkF('Probe / DRO Target', whProbeDiaSel), mkF('Pickup Cycle', whProbeCycleSel)),
      createDivRow('studio-row', whProbeTipLbl, this.#whEmitBtn),
      this.#whStatEl,
      this.#whPreEl,
    );
    this.#whControlsEl.hidden = true;
    this.#whControlsEl.style.display = 'none';
    this.#stratSel.addEventListener('change', () => {
      const isWh = this.#stratSel.value === 'workholding-and-probing';
      setDisplayVisible(this.#whControlsEl, isWh);
    });

    const tpPane = createFieldGroup(
      'studio-pane',
      'cam-toolpaths-pane',
      createHintText('reference-default feeds/speeds (6k–10k rpm shop CNC class — verify before cutting)', 'mach-dfm-item', 'cam-material-badge'),
      mkF('Strategy', this.#stratSel),
      this.#whControlsEl,
      mkF('Tool', toolSel),
      createDivRow('studio-grid-2', mkF('Material', matSel), mkF('WCS', wcsSel)),
      createDivRow('studio-grid-3', sdLbl, soLbl, mkF('Engage °', engIn)),
      createButtonRow('studio-btn-row', this.#genBtn, this.#clrBtn),
      this.#tpStat,
      this.#metEl,
      this.#geomBadgeEl,
      this.#warningsEl,
      turningDetails,
    );

    const engSel = sel<CamSimEngineId>('cam-sim-engine-select', 'Sim Engine', 'zmap');
    const pitchIn = tinyNum('cam-sim-pitch', 'Pitch', 0.5, '0.1', '0.01', '10');
    bindMm(pitchIn, 'pitch');
    const pitchLbl = mkF('Pitch (mm)', pitchIn);
    const fixBox = createLabeledCheckbox('Seed Fixture Clamp Keep-Out (C-08)', 'cam-sim-fixture-checkbox', false);
    const prevBox = createLabeledCheckbox('3D Stock Preview Mesh', 'cam-sim-preview-checkbox', true, (v) => cb.onToggleStockPreviewVisible(v));
    this.#simBtn = mkB('studio-primary-btn', 'Run Stock & Collision Sim', 'cam-run-sim-btn', () =>
      cb.onRunSimulation({
        engine: engSel.value as CamSimEngineId,
        requestedPitchMm: mmVals.pitch,
        seedFixtureCollision: fixBox.checkbox.checked,
        includeStockPreview: prevBox.checkbox.checked,
      }),
    );
    this.#ramEl = createStatusBanner('cam-sim-ram-badge', { className: 'horo-ok-badge', hidden: false, dataset: { clamped: 'false', bytes: '0' } });
    this.#simStat = createStatusBanner('cam-sim-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });

    const simPane = createFieldGroup(
      'studio-pane',
      'cam-sim-pane',
      createDivRow('studio-grid-2', mkF('Engine', engSel), pitchLbl),
      fixBox.row,
      prevBox.row,
      this.#simBtn,
      this.#ramEl,
      this.#simStat,
    );

    this.#postBtn = mkB('studio-primary-btn', 'Post-Process & Back-Plot', 'cam-post-btn', () =>
      cb.onPostProcess({ dialect: diaSel.value as PostDialectId, outputUnits: unitSel.value as 'mm' | 'in', programNumber: 1001 }),
    );
    this.#dlBtn = mkB('studio-secondary-btn', 'Download NC', 'cam-download-btn', () => cb.onDownloadPost());
    this.#bpEl = createStatusBanner('cam-backplot-badge', { className: 'horo-ok-badge', hidden: false, dataset: { passed: 'false' } });
    this.#postStat = createStatusBanner('cam-post-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });
    this.#preEl = createPreBox('cam-gcode-preview', 'horo-sheet-pre', false);

    const postPane = createFieldGroup(
      'studio-pane',
      'cam-post-pane',
      createHintText('OR-08 reference-default (TODO-OWNER CNC): Haas Mini Mill / Tormach 1100MX class — dry-run at 25% rapid', 'mach-dfm-item', 'cam-or08-badge'),
      mkF('Dialect (OR-08)', diaSel),
      mkF('Units', unitSel),
      createButtonRow('studio-btn-row', this.#postBtn, this.#dlBtn),
      this.#bpEl,
      this.#postStat,
      this.#preEl,
    );

    this.#syncUnit = (u: DisplayUnit): void =>
      syncUnitFieldGroup(
        u,
        [
          [sdLbl, 'Stepdown', sdIn, '0.5', () => mmVals.sd, true],
          [soLbl, 'Stepover', soIn, '0.25', () => mmVals.so, true],
          [pitchLbl, 'Pitch', pitchIn, '0.1', () => mmVals.pitch],
          [turnOdLbl, 'Stock OD', turnOdIn, '0.5', () => mmVals.od],
          [turnChuckLbl, 'Chuck Z', turnChuckIn, '1', () => mmVals.chuck],
          [turnPitchLbl, 'Thread Pitch', turnPitchIn, '0.05', () => mmVals.tPitch],
          [turnBladeLbl, 'Blade Width', turnBladeIn, '0.1', () => mmVals.blade],
          [mtFeatSizeLbl, 'Flats / BCD / Slot W', mtFeatSizeIn, '0.5', () => mmVals.mtFeat],
          [mtToolDiaLbl, 'Live Tool Ø', mtToolDiaIn, '0.25', () => mmVals.mtDia],
          [mtCutDepthLbl, 'Cut Depth / Z-Len', mtCutDepthIn, '0.5', () => mmVals.mtDepth],
          [whJawStepLbl, 'Jaw Step / Parallel', this.#whJawStepIn, '0.25', () => mmVals.whJaw],
          [whProbeTipLbl, 'Stylus / Edge-Finder Ø', this.#whProbeTipIn, '0.1', () => mmVals.whTip],
        ],
        { clearBounds: true },
      );

    this.#panes = { toolpaths: tpPane, sim: simPane, post: postPane };
    this.element = hiddenEl(
      createEl(
        'aside',
        { className: 'studio-drawer', testId: 'cam-panel', attrs: { 'aria-label': 'CAM Workbench' } },
        createDrawerHeader('CAM WORKBENCH', 'cam-close-btn', 'Close CAM Workbench (Esc)', () => cb.onClose()),
        this.#errorEl,
        this.#tabStrip.container,
        tpPane,
        simPane,
        postPane,
      ),
    );
  }

  render(state: CamRuntimeState, displayUnit?: DisplayUnit): void {
    const nextUnit = displayUnit ?? state.displayUnit ?? 'mm';
    if (nextUnit !== this.#displayUnit) {
      this.#displayUnit = nextUnit;
      this.#syncUnit(nextUnit);
    }

    this.element.hidden = !state.open;
    if (!state.open) return;

    this.#tabStrip.setActive(state.activeTab);
    this.#panes.toolpaths.hidden = state.activeTab !== 'toolpaths';
    this.#panes.sim.hidden = state.activeTab !== 'sim';
    this.#panes.post.hidden = state.activeTab !== 'post';

    syncBannerText(this.#errorEl, state.error);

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
      applyDataset(this.#tpStat, { state: 'idle', geometrySource: null, effectiveStepoverMm: null });
      this.#tpStat.textContent = 'Select strategy and click Generate Toolpath.';
      this.#metEl.textContent = 'Metrics: —';
      this.#geomBadgeEl.dataset['geometrySource'] = 'idle';
      syncBannerText(this.#geomBadgeEl, null);
      syncBannerText(this.#warningsEl, null);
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
      syncBannerText(this.#turnPreEl, formatTruncatedLines(p.code, 36));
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
      syncBannerText(this.#turnPreEl, formatTruncatedLines(p.code, 36));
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
      syncBannerText(this.#turnPreEl, null);
      this.#turnDlBtn.textContent = 'Download Turning NC';
    } else {
      this.#turnStatEl.dataset['state'] = 'idle';
      delete this.#turnStatEl.dataset['millTurn'];
      this.#turnStatEl.textContent = 'Expand and click Generate Turning Program (H-07).';
      syncBannerText(this.#turnPreEl, null);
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
      syncBannerText(this.#whPreEl, formatTruncatedLines(p.code, 40));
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
      syncBannerText(this.#whPreEl, null);
    } else {
      Object.assign(this.#whStatEl.dataset, { state: 'idle', forbiddenTokens: '0' });
      this.#whStatEl.textContent = 'Select fixture/machine and click Generate Toolpath or Emit Probe / Pickup Routine.';
      syncBannerText(this.#whPreEl, null);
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
      this.#preEl.textContent = formatTruncatedLines(p.code, 60);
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
