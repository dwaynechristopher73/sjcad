/**
 * Hidden-by-default 3-tab Multi-Axis CAM Workbench Panel.
 * Strictly zero runtime imports from `@sjcad/{interchange,leather,horology,assembly,cam}` or
 * `@sjcad/kernel` root barrel (`P-18` Single-Side Worker Import Guard).
 */

import type {
  CamMaterialPresetId,
  CamWcsOffset,
  EndmillSubstrateKind,
  HighSpeedMachineId,
  HighSpeedWorkbenchMode,
  HolemakingWorkbenchMode,
  MillTurnBackPlotReport,
  MillTurnMachinePresetId,
  PostDialectId,
  TapStyleKind,
  ThreadSideKind,
  ThreadStandardPresetId,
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
  bindMmFields,
  countTruthy,
  sel,
  createActionButton,
  createButtonRow,
  createDivRow,
  createDrawerHeader,
  createFieldGroup,
  createHintText,
  createLabeledCheckbox,
  createLabeledField,
  createMachDetails,
  createPreBox,
  createStatusBanner,
  createTabStrip,
  formatByteCount,
  formatTruncatedLines,
  hiddenEl,
  makeNumInput,
  setActivePane,
  setDisabled,
  setDisplayVisible,
  setStatusBox,
  syncBannerText,
  syncUnitFieldGroup,
  validateNumericRanges,
  type SelectOptionItem,
} from './panel-helpers.js';
import type {
  CamGenerateRequestParams,
  CamGenerateResultPayload,
  CamHighSpeedGenerateParams,
  CamHighSpeedSummaryMeta,
  CamHolemakingGenerateParams,
  CamHolemakingSummaryMeta,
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
  { value: 'highspeed-trochoidal-sld', label: 'High-Speed Trochoidal, Deflection & Chatter SLD' },
  { value: 'holemaking-thread-tap', label: 'Holemaking, Thread-Milling & Rigid-Tapping Bench' },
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
  const safeCnt = countTruthy(
    s.hasG18PlaneAndSafeStartup,
    s.hasExplicitUnitAndDiaRadMode,
    s.hasG50SpindleClampBeforeCss,
    s.hasFixedRpmDuringThreading,
    s.hasZeroChuckJawCollisions,
    s.hasCleanProgramEndAndRetract,
  );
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
  const safeCnt = countTruthy(
    s.hasSafeMillTurnStartup,
    s.hasMainSpindleStoppedBeforeLiveEngage,
    s.hasFeedPerMinuteForLiveTooling,
    s.hasBalancedPolarModeCancel,
    s.hasCAxisClampDuringDrillingAndYSlot,
    s.hasYAxisWithinMachineEnvelope,
    s.hasSynchronizedSubSpindleTransfer,
    s.hasZeroCollisionsAndCleanEnd,
  );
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
  const safeCnt = countTruthy(
    s.hasSafeStartupAndUnitLock,
    s.hasSpindleStoppedForProbe,
    s.hasBalancedProbeOnOff,
    s.hasProtectedPositioning,
    s.hasValidWcsTarget,
    s.hasValidStylusCompensation,
    s.hasSafeRetractAndEnd,
  );
  return `${bp.passed ? 'PROBE BACK-PLOT PASS' : 'PROBE BACK-PLOT FAIL'} · ${bp.dialect} · ${bp.wcsOffset} · safety ${String(safeCnt)}/7 · forbidden ${String(bp.forbiddenCncTokenCount)}`;
}

export function validateCamHighSpeedInput(
  h: CamHighSpeedGenerateParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  const base = validateNumericRanges([
    [h.slotWidthMm, 0, 1000, 'Slot width must be in (0, 1000] mm.', 'open-lo'],
    [h.slotLengthMm, 0, 1000, 'Slot length must be in (0, 1000] mm.', 'open-lo'],
    [h.overallStickoutMm, 0, 250, 'Overall stickout must be in (0, 250] mm.', 'open-lo'],
    ...(h.internalCornerRadiusMm !== null
      ? [[h.internalCornerRadiusMm, 0, 500, 'Internal corner radius must be in (0, 500] mm.', 'open-lo'] as const]
      : []),
  ]);
  if (!base.ok) return base;
  if (h.slotLengthMm < h.slotWidthMm) {
    return { ok: false, error: 'Slot length must be >= slot width.' };
  }
  return { ok: true };
}

export function formatHighSpeedSummary(m: CamHighSpeedSummaryMeta): string {
  return `${m.passed ? 'HS CAM PASS' : 'HS CAM FAIL'} · RCTF ${m.rctfApplied.toFixed(3)} · corner ${m.cornerStatus} · defl ${m.tipDeflectionUm.toFixed(2)} µm · chatter ${m.chatterStatus} (sweet ${String(Math.round(m.sweetSpotRpm))} RPM)`;
}

export function validateCamHolemakingInput(
  h: CamHolemakingGenerateParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  return validateNumericRanges([
    [h.cutterDiameterMm, 0, 100, 'Thread-mill cutter diameter must be in (0, 100] mm.', 'open-lo'],
    [h.holeDepthMm, 0, 500, 'Hole depth must be in (0, 500] mm.', 'open-lo'],
    [h.tapSpindleRpm, 50, 20000, 'Tap spindle RPM must be in [50, 20000].'],
  ]);
}

export function formatHolemakingSummary(m: CamHolemakingSummaryMeta): string {
  const cBot = m.bottomClearanceMm === null ? 'thru' : `${m.bottomClearanceMm.toFixed(2)} mm`;
  return `${m.allPassed ? 'HOLEMAKING PASS' : 'HOLEMAKING FAIL'} · ${m.threadPresetId} ${m.side} · kFeed ${m.feedCompFactor.toFixed(3)} (${m.feedStatus}) · 3-wire ${m.measurementOverWiresMm.toFixed(4)} mm · tap ${m.tapStatus} (over ${m.overtravelDepthMm.toFixed(2)} mm, clr ${cBot})`;
}

export function validateCamGenerateInput(
  p: CamGenerateRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (p.holemaking?.enabled === true) return validateCamHolemakingInput(p.holemaking);
  if (p.highSpeed?.enabled === true) return validateCamHighSpeedInput(p.highSpeed);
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
  readonly #whControlsEl: HTMLDivElement;
  readonly #hsControlsEl: HTMLDivElement;
  readonly #hmControlsEl: HTMLDivElement;
  readonly #stratSel: HTMLSelectElement;
  readonly #whJawStepIn: HTMLInputElement;
  readonly #whProbeTipIn: HTMLInputElement;
  readonly #hsSlotWidthIn: HTMLInputElement;
  readonly #hsSlotLengthIn: HTMLInputElement;
  readonly #hsCornerRadiusIn: HTMLInputElement;
  readonly #hsStickoutIn: HTMLInputElement;
  readonly #hmCutterDiaIn: HTMLInputElement;
  readonly #hmHoleDepthIn: HTMLInputElement;
  readonly render: (state: CamRuntimeState, displayUnit?: DisplayUnit) => void;

  constructor(cb: CamPanelCallbacks) {
    let displayUnit: DisplayUnit = 'mm';
    const mkF = (t: string, el: HTMLElement): HTMLLabelElement => createLabeledField(t, el);
    const mkB = (cls: string, text: string, testId: string, fn: () => void): HTMLButtonElement =>
      createActionButton(text, testId, fn, cls);
    const tinyNum = (testId: string, ariaLabel: string, value: number, step: string, min: string, max: string) =>
      makeNumInput(testId, ariaLabel, value, min, max, step, 'studio-input');

    const mmVals = {
      sd: 2.5, so: 2.0, pitch: 0.5, od: 12.0, chuck: -48.0, tPitch: 1.0, blade: 2.0,
      mtFeat: 8.0, mtDia: 2.0, mtDepth: 5.0, whJaw: 6.35, whTip: 6.0,
      hsSlotW: 16.0, hsSlotL: 60.0, hsCornerR: 12.0, hsStickout: 32.0,
      hmCutterDia: 6.0, hmHoleDepth: 22.0,
    };

    const errorEl = createStatusBanner('cam-error');
    const tabStrip = createTabStrip<CamTab>(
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
    const sdLbl = mkF('Stepdown', sdIn);
    const soLbl = mkF('Stepover', soIn);

    const whFixtureSel = sel<WorkholdingFixtureKind>('cam-wh-fixture-kind', 'Workholding Fixture', 'soft-jaws');
    const whMachineSel = sel<WorkholdingMachineId>('cam-wh-machine-select', 'Shop Machine Envelope', 'haas-mini-mill');
    const whFlipSel = sel<WorkholdingFlipMode>('cam-wh-flip-mode', 'Multi-Setup Flip Mode', 'flip-x-180-g55');
    this.#whJawStepIn = tinyNum('cam-wh-jaw-step-mm', 'Jaw Step / Parallel Height', 6.35, '0.25', '0', '200');
    const whProbeDiaSel = sel<WorkholdingProbeDialect>('cam-wh-probe-dialect', 'Probing / Pickup Dialect', 'haas-renishaw');
    const whProbeCycleSel = sel<WorkholdingProbeCycleKind>('cam-wh-probe-cycle', 'Probing / Pickup Cycle', 'bore-boss-center');
    this.#whProbeTipIn = tinyNum('cam-wh-probe-tip-mm', 'Stylus / Edge-Finder Diameter', 6.0, '0.1', '0.5', '50');
    const whJawStepLbl = mkF('Jaw Step / Parallel (mm)', this.#whJawStepIn);
    const whProbeTipLbl = mkF('Stylus / Edge-Finder Ø (mm)', this.#whProbeTipIn);

    const hsModeSel = sel<HighSpeedWorkbenchMode>('cam-hs-mode-select', 'High-Speed Analysis Mode', 'full-highspeed-workbench');
    const hsMachineSel = sel<HighSpeedMachineId>('cam-hs-machine-select', 'High-Speed Machine Preset', 'haas-mini-mill');
    const hsSubSel = sel<EndmillSubstrateKind>('cam-hs-substrate-select', 'Endmill Substrate', 'carbide');
    this.#hsSlotWidthIn = tinyNum('cam-hs-slot-width-mm', 'Slot Width', 16.0, '0.5', '1', '1000');
    this.#hsSlotLengthIn = tinyNum('cam-hs-slot-length-mm', 'Slot Length', 60.0, '1', '1', '1000');
    this.#hsCornerRadiusIn = tinyNum('cam-hs-corner-radius-mm', 'Internal Corner Radius', 12.0, '0.5', '0', '500');
    this.#hsStickoutIn = tinyNum('cam-hs-stickout-mm', 'Tool Stickout', 32.0, '1', '4', '250');
    const hsSlotWLbl = mkF('Slot Width (mm)', this.#hsSlotWidthIn);
    const hsSlotLLbl = mkF('Slot Length (mm)', this.#hsSlotLengthIn);
    const hsCornerRLbl = mkF('Corner Radius (mm)', this.#hsCornerRadiusIn);
    const hsStickoutLbl = mkF('Tool Stickout (mm)', this.#hsStickoutIn);
    const hsApplyRctfBox = createLabeledCheckbox('Apply Radial Chip-Thinning (RCTF)', 'cam-hs-apply-rctf-cb', true);

    const hmModeSel = sel<HolemakingWorkbenchMode>('cam-hm-mode-select', 'Holemaking Analysis Mode', 'full-holemaking-workbench');
    const hmMachineSel = sel<HighSpeedMachineId>('cam-hm-machine-select', 'Holemaking Machine Preset', 'haas-mini-mill');
    const hmPresetSel = sel<ThreadStandardPresetId>('cam-hm-thread-preset-select', 'Thread Standard Preset', 'M10x1.5');
    const hmSideSel = sel<ThreadSideKind>('cam-hm-thread-side-select', 'Thread Side', 'internal');
    const hmTapStyleSel = sel<TapStyleKind>('cam-hm-tap-style-select', 'Tap Style', 'cutting-tap');
    this.#hmCutterDiaIn = tinyNum('cam-hm-cutter-dia-mm', 'Thread-Mill Cutter Diameter', 6.0, '0.25', '0.5', '100');
    this.#hmHoleDepthIn = tinyNum('cam-hm-hole-depth-mm', 'Hole Depth', 22.0, '0.5', '1', '500');
    const hmTapRpmIn = tinyNum('cam-hm-tap-rpm', 'Tap Spindle RPM', 600, '50', '50', '20000');
    const hmCutterDiaLbl = mkF('Thread-Mill Ø (mm)', this.#hmCutterDiaIn);
    const hmHoleDepthLbl = mkF('Hole Depth (mm)', this.#hmHoleDepthIn);
    const hmApplyCompBox = createLabeledCheckbox('Centerline Feed Compensation', 'cam-hm-apply-comp-cb', true);

    const diaSel = sel<PostDialectId>('cam-dialect-select', 'Dialect', 'haas-ngc');
    const unitSel = sel<'mm' | 'in'>('cam-units-select', 'Units', 'mm');
    const buildHsParams = (): CamHighSpeedGenerateParams => ({
      enabled: true as const,
      mode: hsModeSel.value as HighSpeedWorkbenchMode,
      machineId: hsMachineSel.value as HighSpeedMachineId,
      substrate: hsSubSel.value as EndmillSubstrateKind,
      slotWidthMm: mmVals.hsSlotW,
      slotLengthMm: mmVals.hsSlotL,
      internalCornerRadiusMm: mmVals.hsCornerR > 0 ? mmVals.hsCornerR : null,
      overallStickoutMm: mmVals.hsStickout,
      applyRctf: hsApplyRctfBox.checkbox.checked,
      outputUnits: unitSel.value as 'mm' | 'in',
    });
    const buildHmParams = (): CamHolemakingGenerateParams => ({
      enabled: true as const,
      mode: hmModeSel.value as HolemakingWorkbenchMode,
      machineId: hmMachineSel.value as HighSpeedMachineId,
      threadPresetId: hmPresetSel.value as ThreadStandardPresetId,
      side: hmSideSel.value as ThreadSideKind,
      tapStyle: hmTapStyleSel.value as TapStyleKind,
      cutterDiameterMm: mmVals.hmCutterDia,
      holeDepthMm: mmVals.hmHoleDepth,
      tapSpindleRpm: Number(hmTapRpmIn.value),
      applyCenterlineFeedComp: hmApplyCompBox.checkbox.checked,
      outputUnits: unitSel.value as 'mm' | 'in',
    });

    const baseCamReq = (strategy: CamUiStrategyId) => ({
      toolId: toolSel.value,
      materialId: matSel.value as CamMaterialPresetId,
      strategy,
      wcsOffset: wcsSel.value as CamWcsOffset,
      stepdownMm: mmVals.sd,
      stepoverMm: mmVals.so,
      targetEngagementDeg: Number(engIn.value),
    });

    const genBtn = mkB('studio-primary-btn', 'Generate Toolpath', 'cam-generate-btn', () => {
      const strat = this.#stratSel.value as CamUiStrategyId;
      cb.onGenerateToolpath({
        ...baseCamReq(strat),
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
          : strat === 'highspeed-trochoidal-sld'
            ? { highSpeed: buildHsParams() }
            : strat === 'holemaking-thread-tap'
              ? { holemaking: buildHmParams() }
              : {}),
      });
    });
    const clrBtn = mkB('studio-secondary-btn', 'Clear Overlay', 'cam-clear-btn', () => cb.onClearOverlay());
    const tpStat = createStatusBanner('cam-toolpath-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });
    const metEl = createFieldGroup('studio-hint', 'cam-metrics-readout');
    const geomBadgeEl = createStatusBanner('cam-geometry-source-badge', { className: 'studio-badge-warn', hidden: true, dataset: { geometrySource: 'idle' } });
    const warningsEl = hiddenEl(createFieldGroup('mach-dfm-item', 'cam-warnings'));

    const turnOpSel = sel<CamTurningOpPresetId>('cam-turning-op-select', 'Turning Operation', 'turn-swiss-complete');
    const turnStyleSel = sel<TurningMachineStyle>('cam-turning-machine-style', 'Lathe Machine Style', 'conventional-chuck');
    const turnDiaSel = sel<TurningDialectId>('cam-turning-dialect-select', 'Lathe Dialect', 'haas-lathe');
    const turnOdIn = tinyNum('cam-turning-stock-od', 'Stock OD', 12, '0.5', '0.5', '500');
    const turnChuckIn = tinyNum('cam-turning-chuck-z', 'Chuck Clearance Z', -48, '1', '-500', '-2');
    const turnPitchIn = tinyNum('cam-turning-thread-pitch', 'Thread Pitch', 1.0, '0.05', '0.1', '10');
    const turnBladeIn = tinyNum('cam-turning-blade-width', 'Groove / Parting Blade Width', 2.0, '0.1', '0.1', '20');
    const turnCssIn = tinyNum('cam-turning-css', 'CSS m/min', 150, '5', '1', '1000');
    const turnRpmIn = tinyNum('cam-turning-max-rpm', 'Max RPM G50', 6000, '100', '100', '30000');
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

    const turnGenBtn = mkB('studio-primary-btn', 'Generate Turning Program (H-07)', 'cam-turning-generate-btn', () => {
      const op = turnOpSel.value as CamTurningOpPresetId;
      const isMt = op.startsWith('millturn-');
      cb.onGenerateToolpath({
        ...baseCamReq(op),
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
    const turnPostBtn = mkB('studio-secondary-btn', 'Post & Back-Plot Turning NC', 'cam-turning-post-btn', () =>
      cb.onPostProcess({
        dialect: 'haas-ngc',
        turningDialect: turnDiaSel.value as TurningDialectId,
        outputUnits: unitSel.value as 'mm' | 'in',
        programNumber: 1001,
      }),
    );
    const turnDlBtn = mkB('studio-secondary-btn', 'Download Turning NC', 'cam-turning-download-btn', () => cb.onDownloadPost());
    const turnStatEl = createStatusBanner('cam-turning-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });
    const turnPreEl = createPreBox('cam-turning-gcode-preview', 'horo-sheet-pre');

    const turningDetails = createMachDetails(
      'cam-turning-details',
      'cam-turning-summary',
      '2-Axis Turning & Swiss-Type Lathe (H-07)',
      createHintText(CAM_TURNING_REF_BADGE_TEXT, 'mach-dfm-item', 'cam-turning-reference-badge'),
      createDivRow('studio-row', mkF('Operation', turnOpSel), mkF('Machine Style', turnStyleSel)),
      mtControlsEl,
      mkF('Lathe Dialect', turnDiaSel),
      createDivRow('studio-row', turnOdLbl, turnChuckLbl),
      createDivRow('studio-row', turnPitchLbl, turnBladeLbl),
      createDivRow('studio-row', mkF('CSS (m/min)', turnCssIn), mkF('Max RPM (G50)', turnRpmIn)),
      turnGenBtn,
      createButtonRow('studio-btn-row', turnPostBtn, turnDlBtn),
      turnStatEl,
      turnPreEl,
    );

    const whEmitBtn = mkB('studio-secondary-btn', 'Emit Probe / Pickup Routine', 'cam-wh-emit-probe-btn', () =>
      cb.onPostProcess({
        dialect: 'haas-ngc',
        outputUnits: unitSel.value as 'mm' | 'in',
        programNumber: 9001,
        probingTarget: whProbeDiaSel.value as WorkholdingProbeDialect,
        probingCycle: whProbeCycleSel.value as WorkholdingProbeCycleKind,
        probingStylusDiameterMm: mmVals.whTip,
      }),
    );
    const whStatEl = createStatusBanner('cam-wh-status', {
      className: 'studio-result-box',
      hidden: false,
      dataset: { state: 'idle', forbiddenTokens: '0' },
    });
    const whPreEl = createPreBox('cam-wh-preview', 'horo-sheet-pre');
    this.#whControlsEl = createFieldGroup(
      'mach-d02-body',
      'cam-workholding-controls',
      createDivRow('studio-row', mkF('Fixture', whFixtureSel), mkF('Machine', whMachineSel)),
      createDivRow('studio-row', mkF('Setup / Flip', whFlipSel), whJawStepLbl),
      createDivRow('studio-row', mkF('Probe / DRO Target', whProbeDiaSel), mkF('Pickup Cycle', whProbeCycleSel)),
      createDivRow('studio-row', whProbeTipLbl, whEmitBtn),
      whStatEl,
      whPreEl,
    );
    this.#whControlsEl.hidden = true;
    this.#whControlsEl.style.display = 'none';

    const hsEmitBtn = mkB('studio-secondary-btn', 'Emit High-Speed NC / DRO Sheet', 'cam-hs-emit-nc-btn', () =>
      cb.onPostProcess({
        dialect: 'haas-ngc',
        outputUnits: unitSel.value as 'mm' | 'in',
        programNumber: 9101,
        highSpeedPost: {
          enabled: true,
          machineId: hsMachineSel.value as HighSpeedMachineId,
          mode: hsModeSel.value as HighSpeedWorkbenchMode,
          outputUnits: unitSel.value as 'mm' | 'in',
          generateSnapshot: { ...baseCamReq('highspeed-trochoidal-sld'), highSpeed: buildHsParams() },
        },
      }),
    );
    const hsStatEl = createStatusBanner('cam-hs-status', {
      className: 'studio-result-box',
      hidden: false,
      dataset: { state: 'idle', forbiddenTokens: '0', frfCalibrated: 'false' },
    });
    const hsPreEl = createPreBox('cam-hs-preview', 'horo-sheet-pre');
    this.#hsControlsEl = createFieldGroup(
      'mach-d02-body',
      'cam-highspeed-controls',
      mkF('Analysis Mode', hsModeSel),
      createDivRow('studio-row', mkF('Machine (FRF)', hsMachineSel), mkF('Substrate', hsSubSel)),
      createDivRow('studio-row', hsSlotWLbl, hsSlotLLbl),
      createDivRow('studio-row', hsCornerRLbl, hsStickoutLbl),
      hsApplyRctfBox.row,
      hsEmitBtn,
      hsStatEl,
      hsPreEl,
    );
    this.#hsControlsEl.hidden = true;
    this.#hsControlsEl.style.display = 'none';

    const hmEmitBtn = mkB('studio-secondary-btn', 'Emit Thread/Tap NC or DRO Sheet', 'cam-hm-emit-nc-btn', () =>
      cb.onPostProcess({
        dialect: 'haas-ngc',
        outputUnits: unitSel.value as 'mm' | 'in',
        programNumber: 9202,
        holemakingPost: {
          enabled: true,
          machineId: hmMachineSel.value as HighSpeedMachineId,
          mode: hmModeSel.value as HolemakingWorkbenchMode,
          outputUnits: unitSel.value as 'mm' | 'in',
          generateSnapshot: { ...baseCamReq('holemaking-thread-tap'), holemaking: buildHmParams() },
        },
      }),
    );
    const hmStatEl = createStatusBanner('cam-hm-status', {
      className: 'studio-result-box',
      hidden: false,
      dataset: { state: 'idle', forbiddenTokens: '0' },
    });
    const hmPreEl = createPreBox('cam-hm-preview', 'horo-sheet-pre');
    this.#hmControlsEl = createFieldGroup(
      'mach-d02-body',
      'cam-holemaking-controls',
      createDivRow('studio-row', mkF('Analysis Mode', hmModeSel), mkF('Machine', hmMachineSel)),
      createDivRow('studio-row', mkF('Thread Preset', hmPresetSel), mkF('Thread Side', hmSideSel)),
      createDivRow('studio-row', mkF('Tap Style', hmTapStyleSel), mkF('Tap RPM', hmTapRpmIn)),
      createDivRow('studio-row', hmCutterDiaLbl, hmHoleDepthLbl),
      hmApplyCompBox.row,
      hmEmitBtn,
      hmStatEl,
      hmPreEl,
    );
    this.#hmControlsEl.hidden = true;
    this.#hmControlsEl.style.display = 'none';
    this.#stratSel.addEventListener('change', () => {
      const isWh = this.#stratSel.value === 'workholding-and-probing';
      setDisplayVisible(this.#whControlsEl, isWh);
      setDisplayVisible(this.#hsControlsEl, this.#stratSel.value === 'highspeed-trochoidal-sld');
      setDisplayVisible(this.#hmControlsEl, this.#stratSel.value === 'holemaking-thread-tap');
    });

    const tpPane = createFieldGroup(
      'studio-pane',
      'cam-toolpaths-pane',
      createHintText('reference-default feeds/speeds (6k–10k rpm shop CNC class — verify before cutting)', 'mach-dfm-item', 'cam-material-badge'),
      mkF('Strategy', this.#stratSel),
      this.#whControlsEl,
      this.#hsControlsEl,
      this.#hmControlsEl,
      mkF('Tool', toolSel),
      createDivRow('studio-grid-2', mkF('Material', matSel), mkF('WCS', wcsSel)),
      createDivRow('studio-grid-3', sdLbl, soLbl, mkF('Engage °', engIn)),
      createButtonRow('studio-btn-row', genBtn, clrBtn),
      tpStat,
      metEl,
      geomBadgeEl,
      warningsEl,
      turningDetails,
    );

    const engSel = sel<CamSimEngineId>('cam-sim-engine-select', 'Sim Engine', 'zmap');
    const pitchIn = tinyNum('cam-sim-pitch', 'Pitch', 0.5, '0.1', '0.01', '10');
    bindMmFields(mmVals, () => displayUnit, [
      [sdIn, 'sd'],
      [soIn, 'so'],
      [this.#whJawStepIn, 'whJaw'],
      [this.#whProbeTipIn, 'whTip'],
      [this.#hsSlotWidthIn, 'hsSlotW'],
      [this.#hsSlotLengthIn, 'hsSlotL'],
      [this.#hsCornerRadiusIn, 'hsCornerR'],
      [this.#hsStickoutIn, 'hsStickout'],
      [this.#hmCutterDiaIn, 'hmCutterDia'],
      [this.#hmHoleDepthIn, 'hmHoleDepth'],
      [turnOdIn, 'od'],
      [turnChuckIn, 'chuck'],
      [turnPitchIn, 'tPitch'],
      [turnBladeIn, 'blade'],
      [mtFeatSizeIn, 'mtFeat'],
      [mtToolDiaIn, 'mtDia'],
      [mtCutDepthIn, 'mtDepth'],
      [pitchIn, 'pitch'],
    ]);
    const pitchLbl = mkF('Pitch (mm)', pitchIn);
    const fixBox = createLabeledCheckbox('Seed Fixture Clamp Keep-Out (C-08)', 'cam-sim-fixture-checkbox', false);
    const prevBox = createLabeledCheckbox('3D Stock Preview Mesh', 'cam-sim-preview-checkbox', true, (v) => cb.onToggleStockPreviewVisible(v));
    const simBtn = mkB('studio-primary-btn', 'Run Stock & Collision Sim', 'cam-run-sim-btn', () =>
      cb.onRunSimulation({
        engine: engSel.value as CamSimEngineId,
        requestedPitchMm: mmVals.pitch,
        seedFixtureCollision: fixBox.checkbox.checked,
        includeStockPreview: prevBox.checkbox.checked,
      }),
    );
    const ramEl = createStatusBanner('cam-sim-ram-badge', { className: 'horo-ok-badge', hidden: false, dataset: { clamped: 'false', bytes: '0' } });
    const simStat = createStatusBanner('cam-sim-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });

    const simPane = createFieldGroup(
      'studio-pane',
      'cam-sim-pane',
      createDivRow('studio-grid-2', mkF('Engine', engSel), pitchLbl),
      fixBox.row,
      prevBox.row,
      simBtn,
      ramEl,
      simStat,
    );

    const postBtn = mkB('studio-primary-btn', 'Post-Process & Back-Plot', 'cam-post-btn', () =>
      cb.onPostProcess({ dialect: diaSel.value as PostDialectId, outputUnits: unitSel.value as 'mm' | 'in', programNumber: 1001 }),
    );
    const dlBtn = mkB('studio-secondary-btn', 'Download NC', 'cam-download-btn', () => cb.onDownloadPost());
    const bpEl = createStatusBanner('cam-backplot-badge', { className: 'horo-ok-badge', hidden: false, dataset: { passed: 'false' } });
    const postStat = createStatusBanner('cam-post-status', { className: 'studio-result-box', hidden: false, dataset: { state: 'idle' } });
    const preEl = createPreBox('cam-gcode-preview', 'horo-sheet-pre', false);

    const postPane = createFieldGroup(
      'studio-pane',
      'cam-post-pane',
      createHintText('OR-08 reference-default (TODO-OWNER CNC): Haas Mini Mill / Tormach 1100MX class — dry-run at 25% rapid', 'mach-dfm-item', 'cam-or08-badge'),
      mkF('Dialect (OR-08)', diaSel),
      mkF('Units', unitSel),
      createButtonRow('studio-btn-row', postBtn, dlBtn),
      bpEl,
      postStat,
      preEl,
    );

    const syncUnit = (u: DisplayUnit): void =>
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
          [hsSlotWLbl, 'Slot Width', this.#hsSlotWidthIn, '0.5', () => mmVals.hsSlotW],
          [hsSlotLLbl, 'Slot Length', this.#hsSlotLengthIn, '1', () => mmVals.hsSlotL],
          [hsCornerRLbl, 'Corner Radius', this.#hsCornerRadiusIn, '0.5', () => mmVals.hsCornerR],
          [hsStickoutLbl, 'Tool Stickout', this.#hsStickoutIn, '1', () => mmVals.hsStickout],
          [hmCutterDiaLbl, 'Thread-Mill Ø', this.#hmCutterDiaIn, '0.25', () => mmVals.hmCutterDia],
          [hmHoleDepthLbl, 'Hole Depth', this.#hmHoleDepthIn, '0.5', () => mmVals.hmHoleDepth],
        ],
        { clearBounds: true },
      );

    const element = hiddenEl(
      createEl(
        'aside',
        { className: 'studio-drawer', testId: 'cam-panel', attrs: { 'aria-label': 'CAM Workbench' } },
        createDrawerHeader('CAM WORKBENCH', 'cam-close-btn', 'Close CAM Workbench (Esc)', () => cb.onClose()),
        errorEl,
        tabStrip.container,
        tpPane,
        simPane,
        postPane,
      ),
    );
    this.element = element;
    this.render = (state: CamRuntimeState, nextDisplayUnit?: DisplayUnit): void => {
      const nextUnit = nextDisplayUnit ?? state.displayUnit ?? 'mm';
      if (nextUnit !== displayUnit) {
        displayUnit = nextUnit;
        syncUnit(nextUnit);
      }

      element.hidden = !state.open;
      if (!state.open) return;

      tabStrip.setActive(state.activeTab);
      setActivePane(state.activeTab, { toolpaths: tpPane, sim: simPane, post: postPane });

      syncBannerText(errorEl, state.error);

      const hasTp = state.toolpath !== null;
      const hasTurn = state.toolpath?.turningMeta !== undefined;
      const hasWh = state.toolpath?.workholdingMeta !== undefined;
      const hasHs = state.toolpath?.highSpeedMeta !== undefined;
      const hasHm = state.toolpath?.holemakingMeta !== undefined;
      const hasTurnPost = state.post?.turningBackPlot !== undefined || state.post?.millTurnBackPlot !== undefined;
      setDisabled(state.busy, genBtn, turnGenBtn, whEmitBtn, hsEmitBtn, hmEmitBtn);
      clrBtn.disabled = state.busy || (!hasTp && state.sim === null);
      setDisabled(state.busy || !hasTp || hasTurn || hasWh || hasHs || hasHm, simBtn, postBtn);
      dlBtn.disabled = state.busy || state.post === null;
      turnPostBtn.disabled = state.busy || !hasTurn;
      turnDlBtn.disabled = state.busy || !hasTurnPost;

      if (state.toolpath !== null) {
        const t = state.toolpath;
        const src = t.geometrySource ?? 'active-document';
        setStatusBox(
          tpStat,
          `${t.strategy} (${t.axisTier}) · ${t.wcsOffset} · ${t.toolName} · S${String(t.spindleRpm)} F${String(Math.round(t.feedRateMmPerMin))}`,
          {
            state: 'valid',
            strategy: t.strategy,
            axisTier: t.axisTier,
            arcs: String(t.analyticArcCount),
            moves: String(t.moveCount),
            maxAxisStep: t.maxAxisStepDeg.toFixed(3),
            geometrySource: src,
            ...(t.effectiveStepoverMm !== undefined ? { effectiveStepoverMm: String(t.effectiveStepoverMm) } : {}),
          },
        );
        metEl.textContent = formatCamToolpathMetrics(t);
        const showFallback = src === 'demo-fallback';
        geomBadgeEl.hidden = !showFallback;
        setStatusBox(
          geomBadgeEl,
          showFallback ? (t.geometrySourceLabel ?? 'Demo Proxy Geometry — create/select a solid to machine your part') : '',
          { geometrySource: src },
        );
        warningsEl.hidden = t.warnings.length === 0;
        warningsEl.textContent = t.warnings.join(' | ');
      } else {
        setStatusBox(tpStat, 'Select strategy and click Generate Toolpath.', { state: 'idle', geometrySource: null, effectiveStepoverMm: null });
        metEl.textContent = 'Metrics: —';
        geomBadgeEl.dataset['geometrySource'] = 'idle';
        syncBannerText(geomBadgeEl, null);
        syncBannerText(warningsEl, null);
      }

      if (state.sim !== null) {
        const s = state.sim;
        setStatusBox(
          ramEl,
          `RAM: ${formatByteCount(s.memoryBytes)} / 64.00 MB${s.wasAutoClamped ? ' (AUTO-CLAMPED <= 64 MiB)' : ''}`,
          { clamped: String(s.wasAutoClamped), bytes: String(s.memoryBytes) },
        );
        setStatusBox(simStat, `${formatCamSimSummary(s)} · ${s.collisionSummary}`, {
          state: 'valid',
          engine: s.engine,
          gouges: String(s.gougeCount),
          collisions: String(s.collisionCount),
          hasPreview: String(s.stockPreview !== null && state.showStockPreview),
        });
      } else {
        setStatusBox(ramEl, 'RAM Cap: <= 64 MiB auto-clamp', { clamped: 'false', bytes: '0' });
        setStatusBox(simStat, hasTp ? 'Ready to simulate.' : 'Generate a toolpath first.', { state: 'idle' });
      }

      if (state.post?.millTurnBackPlot !== undefined || state.post?.turningBackPlot !== undefined) {
        const p = state.post;
        const isMt = p.millTurnBackPlot !== undefined;
        const bp = isMt ? p.millTurnBackPlot! : p.turningBackPlot!;
        setStatusBox(
          turnStatEl,
          `${isMt ? formatMillTurnBackPlotSummary(p.millTurnBackPlot!) : formatTurningBackPlotSummary(p.turningBackPlot!)} · ${p.filename} (${String(p.lineCount)} lines)`,
          {
            state: bp.passed ? 'valid' : 'invalid',
            dialect: bp.dialect,
            passed: String(bp.passed),
            gouges: String(bp.gougeCount),
            millTurn: isMt ? 'true' : null,
          },
        );
        syncBannerText(turnPreEl, formatTruncatedLines(p.code, 36));
        turnDlBtn.textContent = `Download ${p.fileExtension}`;
      } else if (state.toolpath?.turningMeta !== undefined) {
        const tm = state.toolpath.turningMeta;
        const isMt = tm.millTurnMode === true;
        setStatusBox(
          turnStatEl,
          isMt
            ? `H-07 Mill-Turn ready · ${String(tm.liveOpCount ?? tm.operationCount)} live op(s) · C-indexes ${String(tm.cAxisIndexCount ?? 0)}${tm.hasSubSpindleTransfer ? ' · Sub-Spindle G55' : ''} · ${String(state.toolpath.moveCount)} moves`
            : `H-07 ready · ${tm.machineStyle} · ${String(tm.operationCount)} ops · ${String(tm.swissZoneCount)} Swiss zone(s) · ${String(state.toolpath.moveCount)} moves`,
          {
            state: 'generated',
            style: tm.machineStyle,
            zones: String(tm.swissZoneCount),
            ops: String(tm.operationCount),
            millTurn: isMt ? 'true' : null,
          },
        );
        syncBannerText(turnPreEl, null);
        turnDlBtn.textContent = 'Download Turning NC';
      } else {
        setStatusBox(turnStatEl, 'Expand and click Generate Turning Program (H-07).', { state: 'idle', millTurn: null });
        syncBannerText(turnPreEl, null);
        turnDlBtn.textContent = 'Download Turning NC';
      }

      if (state.post?.probingBackPlot !== undefined) {
        const p = state.post;
        const bp = p.probingBackPlot!;
        setStatusBox(whStatEl, `${formatWorkholdingProbeSummary(bp)} · ${p.filename} (${String(p.lineCount)} lines)`, {
          state: bp.passed ? 'valid' : 'invalid',
          dialect: bp.dialect,
          passed: String(bp.passed),
          forbiddenTokens: String(bp.forbiddenCncTokenCount),
          wcs: bp.wcsOffset,
        });
        syncBannerText(whPreEl, formatTruncatedLines(p.code, 40));
      } else if (state.toolpath?.workholdingMeta !== undefined) {
        const wm = state.toolpath.workholdingMeta;
        setStatusBox(
          whStatEl,
          `Workholding ${wm.passed ? 'PASS' : 'CHECK'} · ${String(wm.setupCount)} setup(s) (${wm.wcsList.join('/')}) · det(R)=+1 · ${String(wm.totalKeepOutCount)} keep-outs · env ${wm.fitsMachineEnvelope ? 'OK' : 'EXCEEDED'} · ${String(wm.collisionCount)} collisions · grip ${wm.jawGripDepthMm.toFixed(2)} mm · Z_clr ${wm.recommendedClearanceZMm.toFixed(1)} mm`,
          {
            state: wm.passed ? 'valid' : 'invalid',
            passed: String(wm.passed),
            setups: String(wm.setupCount),
            wcs: wm.wcsList.join('/'),
            collisions: String(wm.collisionCount),
            envelope: String(wm.fitsMachineEnvelope),
            forbiddenTokens: '0',
          },
        );
        syncBannerText(whPreEl, null);
      } else {
        setStatusBox(whStatEl, 'Select fixture/machine and click Generate Toolpath or Emit Probe / Pickup Routine.', {
          state: 'idle',
          forbiddenTokens: '0',
        });
        syncBannerText(whPreEl, null);
      }

      const hsPost = state.post?.highSpeedPostReport;
      const hsMeta = state.toolpath?.highSpeedMeta;
      if (hsPost !== undefined || hsMeta !== undefined) {
        const src = hsPost ?? hsMeta!;
        const txt = hsPost !== undefined
          ? `${hsPost.passed ? 'HS POST PASS' : 'HS POST FAIL'} · ${hsPost.machineId} · ${state.post!.filename} (${String(state.post!.lineCount)} lines) · forbidden ${String(hsPost.forbiddenCncTokenCount)} · sweet ${String(Math.round(hsPost.sweetSpotRpm))} RPM`
          : formatHighSpeedSummary(hsMeta!);
        const deflUm = hsPost !== undefined ? hsPost.deflectionUm : hsMeta!.tipDeflectionUm;
        setStatusBox(hsStatEl, txt, {
          state: src.passed ? 'valid' : 'invalid',
          passed: String(src.passed),
          rctf: src.rctfApplied.toFixed(3),
          cornerStatus: src.cornerStatus,
          deflectionUm: deflUm.toFixed(2),
          chatterStatus: src.chatterStatus,
          sweetRpm: String(Math.round(src.sweetSpotRpm)),
          forbiddenTokens: String(src.forbiddenCncTokenCount),
          frfCalibrated: String(src.frfCalibrated),
        });
        syncBannerText(hsPreEl, formatTruncatedLines(hsPost !== undefined ? state.post!.code : hsMeta!.calculationSheetMarkdown, 42));
      } else {
        setStatusBox(hsStatEl, 'Select mode/machine and click Generate Toolpath or Emit High-Speed NC / DRO Sheet.', {
          state: 'idle', passed: null, rctf: null, cornerStatus: null, deflectionUm: null,
          chatterStatus: null, sweetRpm: null, forbiddenTokens: '0', frfCalibrated: 'false',
        });
        syncBannerText(hsPreEl, null);
      }

      const hmPost = state.post?.holemakingPostReport;
      const hmMeta = state.toolpath?.holemakingMeta;
      if (hmPost !== undefined || hmMeta !== undefined) {
        const src = hmPost ?? hmMeta!;
        const txt = hmPost !== undefined
          ? `${hmPost.allPassed ? 'HOLEMAKING POST PASS' : 'HOLEMAKING POST FAIL'} · ${hmPost.machineId} · ${state.post!.filename} (${String(state.post!.lineCount)} lines) · forbidden ${String(hmPost.forbiddenCncTokenCount)} · 3-wire ${hmPost.measurementOverWiresMm.toFixed(4)} mm`
          : formatHolemakingSummary(hmMeta!);
        setStatusBox(hmStatEl, txt, {
          state: src.allPassed ? 'valid' : 'invalid',
          passed: String(src.allPassed),
          feedComp: src.feedCompFactor.toFixed(3),
          feedStatus: src.feedStatus,
          tapStatus: src.tapStatus,
          overtravelMm: src.overtravelDepthMm.toFixed(3),
          mowMm: src.measurementOverWiresMm.toFixed(4),
          forbiddenTokens: String(src.forbiddenCncTokenCount),
          sourceTag: src.sourceTag,
        });
        syncBannerText(hmPreEl, formatTruncatedLines(hmPost !== undefined ? state.post!.code : hmMeta!.calculationSheetMarkdown, 42));
      } else {
        setStatusBox(hmStatEl, 'Select mode/machine/preset and click Generate Toolpath or Emit Thread/Tap NC or DRO Sheet.', {
          state: 'idle', passed: null, feedComp: null, feedStatus: null, tapStatus: null,
          overtravelMm: null, mowMm: null, forbiddenTokens: '0', sourceTag: null,
        });
        syncBannerText(hmPreEl, null);
      }

      if (state.post !== null) {
        const p = state.post;
        const safe = isCamBackPlotSafe(p);
        setStatusBox(bpEl, formatCamBackPlotSummary(p), {
          passed: String(p.backPlot.passed && safe),
          dialect: p.dialect,
          tipErr: p.backPlot.maxTipErrorMm.toExponential(2),
          axisErr: p.backPlot.maxAxisErrorDeg.toExponential(2),
          safe: String(safe),
        });
        setStatusBox(
          postStat,
          `${p.displayName} · ${p.filename} (${String(p.lineCount)} lines, ${formatByteCount(p.bytes)})`,
          { state: 'valid', dialect: p.dialect, ext: p.fileExtension, bytes: String(p.bytes), lines: String(p.lineCount) },
        );
        preEl.textContent = formatTruncatedLines(p.code, 60);
        dlBtn.textContent = `Download ${p.fileExtension}`;
      } else {
        setStatusBox(bpEl, 'C-07 Back-Plot: waiting', { passed: 'false' });
        setStatusBox(postStat, 'No post output yet.', { state: 'idle' });
        preEl.textContent = '(Post-process to preview 4dp G-code / Klartext / HPGL)';
        dlBtn.textContent = 'Download NC';
      }
    };
  }
}
