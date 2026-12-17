/**
 * Hidden-by-default 3-tab Horology Workbench Panel:
 *  1. `Gears & Blanks` — Watch wheel/pinion, involute gears, barrel, arbor, mainplate + H-06 VDA 4955 + AP242 STEP
 *  2. `Jewels & Fits` — Friction-jewel press-fit/sideshake/endshake H-04, ISO 286 + JS7/K7/M7, S/M micro-screws, steady-pin validator
 *  3. `HG-2 & H-07` — Lean m=0.05 mm 60T×10T pair + arbors + ruby jewels + plates, 12-step mesh check, AP242 + H-07 DECLARED-GAP handoff
 *
 * Strictly zero runtime imports from `@sjcad/{interchange,leather,horology,assembly,cam}` or
 * `@sjcad/kernel` root barrel (`P-18` Single-Side Worker Import Guard).
 */

import type {
  AutomaticWindingMechanismKind,
  BearingHousingHoleZone,
  CalendarDriveKind,
  CalendarSpringAlloyId,
  CaliberChronometryPresetId,
  CaseRotorWorkbenchPresetId,
  ChronographClutchKind,
  ComplicationsWorkbenchPresetId,
  ElastomerCompoundId,
  HairspringCurveKind,
  MainspringAlloyId,
  MicroScrewDesignation,
  ORingGlandOrientation,
  RotorAlloyId,
  RotorBearingKind,
  WatchToothProfileMode,
} from '@sjcad/horology';
import type { DisplayUnit } from '@sjcad/kernel/precision';
import { createEl } from './dom.js';
import {
  bindMmFields,
  sel,
  createActionButton,
  createBadge,
  createDivRow,
  createDrawerHeader,
  createFieldGroup,
  createHintText,
  createMachCheckLabel,
  createMachFieldLabel,
  createPanelSection,
  createPreBox,
  createStatusBanner,
  createStatusLine,
  createStudioRow,
  createTabStrip,
  displayUnitSuffix,
  formatByteCount,
  formatDisplayLengthValue,
  hiddenEl,
  makeNumInput,
  mountWorkbenchDrawer,
  setActivePane,
  setDisabled,
  setDisplayVisible,
  setStatusBox,
  syncBannerText,
  syncBenchReportBox,
  syncDisplayLengthFields,
  syncUnitFieldGroup,
  validateNumericRanges,
} from './panel-helpers.js';
import type {
  Hg2HandoffExportPayload,
  Hg2MeshCyclePayload,
  Hg2PairPayload,
  HorologyCaseRotorPayload,
  HorologyCaseRotorRequestParams,
  HorologyChronometryPayload,
  HorologyChronometryRequestParams,
  HorologyComplicationsPayload,
  HorologyComplicationsRequestParams,
  HorologyFitsPayload,
  HorologyFitsRequestParams,
  HorologyPartKind,
  HorologyPartPayload,
  HorologyPartRequestParams,
  HorologyStepExportPayload,
  HorologyVda4955Summary,
} from '../worker/protocol.js';

export type HorologyTab = 'gears' | 'jewels' | 'hg2';
export type HorologyPartSelectKind =
  | HorologyPartKind
  | 'chronometry-bench'
  | 'case-rotor-bench'
  | 'complications-bench';

export const CLASSICAL_REFERENCE_BADGE_TEXT =
  'Classical Reference — normativelyVerified: false (OWNER-INPUTS §4)';

export const HOROLOGY_REFERENCE_DEFAULT_BADGE_TEXT =
  'reference-default: 0.010 mm jewel press-fit, sideshake/endshake & S-series envelopes pending NIHS 04-04 / 06-10';

export interface HorologyPanelCallbacks {
  readonly onClose: () => void;
  readonly onSelectTab: (tab: HorologyTab) => void;
  readonly onBuildPart: (params: HorologyPartRequestParams) => void;
  readonly onClearPreview: () => void;
  readonly onExportStep: () => void;
  readonly onEvaluateFits: (params: HorologyFitsRequestParams) => void;
  readonly onBuildHg2Pair: () => void;
  readonly onRunHg2MeshCycle: () => void;
  readonly onExportHg2Handoff: () => void;
}

export interface HorologyRuntimeState {
  readonly open: boolean;
  readonly activeTab: HorologyTab;
  readonly busy: boolean;
  readonly error: string | null;
  readonly partPreview: HorologyPartPayload | null;
  readonly lastStepExport: HorologyStepExportPayload | null;
  readonly fitsResult: HorologyFitsPayload | null;
  readonly hg2Pair: Hg2PairPayload | null;
  readonly hg2MeshResult: Hg2MeshCyclePayload | null;
  readonly lastHg2Handoff: Hg2HandoffExportPayload | null;
  readonly displayUnit?: DisplayUnit | undefined;
}

/** Pure preset defaults for Horology Tab 1 generators (Node-testable). */
export function getHorologyPartDefaults(kind: HorologyPartKind): {
  readonly moduleMm: number;
  readonly teeth: number;
  readonly matingTeeth: number;
  readonly thicknessMm: number;
  readonly spokesEnabled: boolean;
} {
  switch (kind) {
    case 'watch-wheel':
      return { moduleMm: 0.05, teeth: 60, matingTeeth: 10, thicknessMm: 0.22, spokesEnabled: true };
    case 'watch-pinion':
      return { moduleMm: 0.05, teeth: 10, matingTeeth: 60, thicknessMm: 0.34, spokesEnabled: false };
    case 'involute-spur':
    case 'involute-helical':
      return { moduleMm: 0.5, teeth: 24, matingTeeth: 12, thicknessMm: 2.0, spokesEnabled: false };
    case 'involute-internal':
      return { moduleMm: 0.5, teeth: 36, matingTeeth: 12, thicknessMm: 2.0, spokesEnabled: false };
    case 'mainspring-barrel':
      return { moduleMm: 11.5, teeth: 60, matingTeeth: 10, thicknessMm: 1.6, spokesEnabled: false };
    case 'stepped-arbor':
      return { moduleMm: 0.05, teeth: 60, matingTeeth: 10, thicknessMm: 2.35, spokesEnabled: false };
    case 'mainplate-blank':
      return { moduleMm: 0.05, teeth: 60, matingTeeth: 10, thicknessMm: 1.2, spokesEnabled: false };
    case 'friction-jewel':
    case 'micro-screw':
      return { moduleMm: 0.05, teeth: 60, matingTeeth: 10, thicknessMm: 0.3, spokesEnabled: false };
    case 'watch-case':
    case 'hg3-movement':
    case 'watch-complete':
      return { moduleMm: 0.05, teeth: 80, matingTeeth: 12, thicknessMm: 4.5, spokesEnabled: true };
  }
}

/** Pure validator for Tab 1 horology part inputs (Node-testable). */
export function validateHorologyPartInput(
  params: HorologyPartRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (
    params.kind === 'watch-wheel' ||
    params.kind === 'watch-pinion' ||
    params.kind === 'involute-spur' ||
    params.kind === 'involute-helical' ||
    params.kind === 'involute-internal'
  ) {
    const isWatch = params.kind === 'watch-wheel' || params.kind === 'watch-pinion';
    return validateNumericRanges([
      [params.moduleMm, 0.05, 10, 'Gear module must be finite and within [0.05, 10.0] mm.'],
      [params.teeth, 6, 240, 'Tooth count must be an integer in [6, 240].', 'int'],
      ...(isWatch
        ? [[params.matingTeeth, 6, 240, 'Mating tooth count must be an integer in [6, 240].', 'int'] as const]
        : []),
      [params.thicknessMm, 0, Infinity, 'Thickness must be > 0 mm.', 'open-lo'],
    ]);
  }
  return { ok: true };
}

/** Pure validator for Tab 2 jewel/ISO 286 inputs (Node-testable). */
export function validateHorologyFitsInput(
  params: HorologyFitsRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  const base = validateNumericRanges([
    [params.jewelOdMm, 0, Infinity, 'Jewel OD must be > 0 mm.', 'open-lo'],
    [params.jewelHoleMm, 0, Infinity, 'Jewel bore must be > 0 mm.', 'open-lo'],
    [params.pivotDiameterMm, 0, Infinity, 'Pivot diameter must be > 0 mm.', 'open-lo'],
  ]);
  if (!base.ok) return base;
  if (params.jewelHoleMm >= params.jewelOdMm) {
    return { ok: false, error: 'Jewel bore must be strictly smaller than jewel OD.' };
  }
  if (params.pivotDiameterMm >= params.jewelHoleMm) {
    return { ok: false, error: 'Pivot diameter must be strictly smaller than jewel bore.' };
  }
  const iso = validateNumericRanges([
    [params.isoNominalMm, 0, 500, 'ISO 286 nominal diameter must be in (0, 500] mm.', 'open-lo'],
  ]);
  if (!iso.ok) return iso;
  if (params.caseRotor?.enabled) return validateHorologyCaseRotorInput(params.caseRotor);
  if (params.complications?.enabled) return validateHorologyComplicationsInput(params.complications);
  return { ok: true };
}

/** Pure formatter for H-06 VDA 4955 sub-0.020 mm feature summary (Node-testable). */
export function formatHorologyVdaSummary(vda: HorologyVda4955Summary): string {
  const minEdge = vda.minEdgeLengthMm !== null ? ` · minEdge ${vda.minEdgeLengthMm.toFixed(5)} mm` : '';
  return `H-06 VDA 4955 (<${vda.thresholdMm.toFixed(3)} mm): ${String(vda.subThresholdEdgeCount)} edges, ${String(vda.subThresholdFaceCount)} faces${minEdge}`;
}

/** Pure formatter for HG-2 12-step Common(fuzzy=0) mesh cycle summary (Node-testable). */
export function formatHg2MeshSummary(res: Hg2MeshCyclePayload): string {
  const verdict = res.passed ? 'PASS' : 'CLASH';
  return `${verdict}: ${String(res.steps)}-step Common(fuzzy=0) · ${String(res.interferenceStepCount)} clashes · maxOverlap ${res.maxOverlapVolumeMm3.toExponential(2)} mm³ · a_w=${res.centerDistanceMm.toFixed(4)} mm`;
}

const CHRONO_PRESET_UI_DEFAULTS: Readonly<
  Record<CaliberChronometryPresetId, readonly [number, number, number, number]>
> = {
  'hg3-18k': [15.0, 0.25, 0.2, 50],
  'wrist-28k8': [10.6, 0.25, 0.2, 52],
  'hg3-28k8-highbeat': [15.0, 0.25, 0.2, 52],
  'pocket-21k6': [12.6, 0.2, 0.25, 51],
  'hi-beat-36k': [13.8, 0.2, 0.15, 52],
};

/** Pure validator for Horology Chronometry Bench inputs (Node-testable, zero @sjcad/horology runtime import). */
export function validateHorologyChronometryInput(
  p: HorologyChronometryRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  return validateNumericRanges([
    [p.barrelInternalDiameterMm, 4, 40, 'Barrel internal diameter must be in [4, 40] mm.'],
    [p.poiseErrorUm, 0, 100, 'Balance poise error must be in [0, 100] µm.'],
    [p.beatErrorMs, 0, 50, 'Timegrapher beat error must be in [0, 50] ms.'],
    [p.balanceLiftAngleDeg, 30, 65, 'Balance-roller lift angle must be in [30, 65]°.'],
  ]);
}

/** Pure formatter for Horology Chronometry Bench readout (Node-testable). */
export function formatChronometrySummary(c: HorologyChronometryPayload): string {
  const verdict = c.allPassed ? 'PASS' : 'FAIL';
  return (
    `${verdict} [${c.presetId}] · ${String(Math.round(c.beatRateVph))} vph (${c.frequencyHz.toFixed(2)} Hz) · ` +
    `Reserve ${c.effectivePowerReserveHours.toFixed(1)} h (${c.usableTurns.toFixed(2)}t, M=${c.torquePlateauNmm.toFixed(2)} N·mm, SF=${c.fatigueSafetyFactor.toFixed(2)}) · ` +
    `Poise null ${c.poiseNullAmplitudeDeg.toFixed(2)}° (Δ@270° ${c.poiseDeltaAt270DegSPerDay.toFixed(2)} s/d) · ` +
    `Beat ${c.beatErrorMs.toFixed(2)} ms (${c.beatErrorSeverity}) · Lift ${c.balanceLiftAngleDeg.toFixed(1)}°/${c.palletForkLiftAngleDeg.toFixed(1)}° · ` +
    `COSC ${c.coscAllPassed ? 'PASS' : 'FAIL'} (mean ${c.coscMeanDailyRateSPerDay.toFixed(2)}, spread ${c.coscMaxSpreadSPerDay.toFixed(2)} s/d)`
  );
}

const CASE_ROTOR_PRESET_UI_DEFAULTS: Readonly<
  Record<
    CaseRotorWorkbenchPresetId,
    readonly [
      ORingGlandOrientation,
      ElastomerCompoundId,
      number,
      number,
      number,
      RotorAlloyId,
      AutomaticWindingMechanismKind,
      RotorBearingKind,
    ]
  >
> = {
  'dive-200m-magic-lever': ['axial-caseback', 'fkm-70a', 200, 0.8, 0.05, 'tungsten-heavy-18', 'magic-lever', 'ball-bearing'],
  'dress-50m-twin-reverser': ['axial-caseback', 'fkm-70a', 50, 0.8, 0.05, 'tungsten-heavy-18', 'bidirectional-reverser', 'ball-bearing'],
  'tool-300m-crown-stem': ['radial-crown-stem', 'fkm-70a', 300, 0.5, 0.04, 'tungsten-heavy-18', 'magic-lever', 'ball-bearing'],
  'unidirectional-90deg-desk': ['axial-caseback', 'fkm-70a', 100, 0.8, 0.05, 'tungsten-heavy-18', 'unidirectional-clutch', 'ball-bearing'],
  'brass-stall-trap-demo': ['axial-caseback', 'nbr-60a', 300, 0.8, 0.25, 'brass-c360', 'bidirectional-reverser', 'sleeve-bushing'],
};

/** Pure validator for Horology Case O-Ring & Automatic Rotor inputs (Node-testable, zero @sjcad/horology runtime import). */
export function validateHorologyCaseRotorInput(
  p: HorologyCaseRotorRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  return validateNumericRanges([
    [p.cordDiameterMm, 0, 10, 'O-ring cord diameter must be in (0, 10] mm.', 'open-lo'],
    [p.extrusionGapMm, 0, 2, 'Extrusion gap must be in (0, 2] mm.', 'open-lo'],
    [p.targetDepthM, 0, 12000, 'Target depth must be in [0, 12000] m.'],
  ]);
}

/** Pure formatter for Horology Case O-Ring & Automatic Rotor readout (Node-testable). */
export function formatCaseRotorSummary(c: HorologyCaseRotorPayload): string {
  const sfExt = Number.isFinite(c.extrusionSafetyFactor) ? c.extrusionSafetyFactor.toFixed(2) : 'Inf';
  const tpd = Number.isFinite(c.effectiveTurnsPerDay) ? c.effectiveTurnsPerDay.toFixed(0) : 'Inf';
  const phi = c.stalled ? 'STALLED' : `phi=${c.stictionDeadZoneAngleDeg?.toFixed(1) ?? 'n/a'}°`;
  return (
    `${c.allPassed ? 'PASS' : 'FAIL'} [${c.presetId}] · Seal ${c.sealingPassed ? 'PASS' : 'FAIL'} ` +
    `(${c.analyticalRatingTier}, sq=${c.effectiveSqueezePct.toFixed(1)}% / cold ${c.coldEffectiveSqueezePct.toFixed(1)}%, ` +
    `fill=${c.hotGlandFillPct.toFixed(1)}%, SF_ext=${sfExt}) · ` +
    `Rotor ${c.windingPassed ? 'PASS' : 'FAIL'} (m=${c.rotorTotalMassG.toFixed(2)} g, SF_wind=${c.windTorqueSafetyFactor.toFixed(2)}, ` +
    `${phi}${c.pawlSkip ? ', PAWL SKIP' : ''}, TPD=${tpd}, SF_shock=${c.bearingShockSafetyFactor.toFixed(2)}) · ${c.disclaimer}`
  );
}

const COMPLICATIONS_PRESET_UI_DEFAULTS: Readonly<
  Record<
    ComplicationsWorkbenchPresetId,
    readonly [ChronographClutchKind, CalendarDriveKind, CalendarSpringAlloyId, number, number, number, number, number]
  >
> = {
  'hg3-column-wheel-horiz': ['horizontal-lateral', 'semi-instantaneous-finger', 'spring-steel-c1095', 1.1, 2.6, 9.0, 1.5, 6.0],
  'modern-vertical-clutch': ['vertical-friction', 'semi-instantaneous-finger', 'spring-steel-c1095', 1.1, 2.6, 9.0, 1.5, 6.0],
  'snail-instantaneous-date': ['horizontal-lateral', 'instantaneous-snail-cam', 'spring-steel-c1095', 1.1, 2.6, 9.0, 1.5, 12.0],
  'quickset-danger-trap-demo': ['horizontal-lateral', 'semi-instantaneous-finger', 'spring-steel-c1095', 1.1, 2.6, 9.0, 1.5, 22.5],
  'heart-cam-lock-trap-demo': ['horizontal-lateral', 'semi-instantaneous-finger', 'spring-steel-c1095', 1.1, 2.6, 9.0, 1.5, 6.0],
};

/** Pure validator for Horology Complications Bench inputs (Node-testable, zero @sjcad/horology runtime import). */
export function validateHorologyComplicationsInput(
  p: HorologyComplicationsRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  const ranges = validateNumericRanges([
    [p.heartMinRadiusMm, 0, 20, 'Heart-cam r_min must be in (0, 20] mm.', 'open-lo'],
    [p.heartMaxRadiusMm, 0, 25, 'Heart-cam r_max must be in (0, 25] mm.', 'open-lo'],
    [p.jumperBeamLengthMm, 1, 30, 'Jumper beam length must be in [1, 30] mm.'],
    [p.hammerForceN, 0, 50, 'Reset hammer force must be in (0, 50] N.', 'open-lo'],
    [p.quicksetTestHour, 0, 24, 'Quickset test hour must be in [0, 24).', 'open-hi'],
  ]);
  if (!ranges.ok) return ranges;
  if (p.heartMaxRadiusMm <= p.heartMinRadiusMm) {
    return { ok: false, error: 'Heart-cam r_max must be strictly greater than r_min.' };
  }
  return { ok: true };
}

/** Pure formatter for Horology Complications Bench readout (Node-testable). */
export function formatComplicationsSummary(c: HorologyComplicationsPayload): string {
  const sfHand = c.handPipeSlipSafetyFactor !== null ? c.handPipeSlipSafetyFactor.toFixed(2) : 'null';
  return (
    `${c.allPassed ? 'PASS' : 'FAIL'} [${c.presetId}] · Chrono ${c.chronographPassed ? 'PASS' : 'FAIL'} ` +
    `(cw=${c.columnWheelStatus}, cl=${c.clutchStatus} ${c.clutchStutterDeg.toFixed(2)}°, ` +
    `hc=${c.heartCamStatus} SF_rst=${c.heartCamResetSafetyFactor.toFixed(2)} SF_hand=${sfHand}) · ` +
    `Calendar ${c.calendarPassed ? 'PASS' : 'FAIL'} (j=${c.jumperStatus} SF_y=${c.jumperYieldSafetyFactor.toFixed(2)} ` +
    `SF_f=${c.jumperFatigueSafetyFactor.toFixed(2)}, qs=${c.quicksetStatus} ` +
    `DZ=[${c.dangerZoneStartHour.toFixed(2)}h,${c.dangerZoneEndHour.toFixed(2)}h], ` +
    `trq=${c.torqueBudgetStatus} SF=${c.calendarTorqueSafetyFactor.toFixed(2)}) · DXF ${c.schematicDxfValid ? 'OK' : 'ERR'}`
  );
}

export class HorologyPanel {
  readonly element: HTMLElement;
  readonly #chronoControlsEl: HTMLDivElement;
  readonly #chronoBarrelIdInput: HTMLInputElement;
  readonly #caseRotorControlsEl: HTMLDivElement;
  readonly #caseCordDiaInput: HTMLInputElement;
  readonly #caseExtGapInput: HTMLInputElement;
  readonly #complicationsControlsEl: HTMLDivElement;
  readonly #compHeartRminInput: HTMLInputElement;
  readonly #compHeartRmaxInput: HTMLInputElement;
  readonly #compJumperLenInput: HTMLInputElement;
  readonly render: (st: HorologyRuntimeState, displayUnit?: DisplayUnit) => void;

  constructor(callbacks: HorologyPanelCallbacks) {
    let displayUnit: DisplayUnit = 'mm';
    const header = createDrawerHeader(
      'HOROLOGY WORKBENCH',
      'horo-close-btn',
      'Close Horology Workbench (Esc)',
      () => callbacks.onClose(),
    );

    const errorEl = createStatusBanner('horo-error');

    const tabStrip = createTabStrip<HorologyTab>(
      [
        { id: 'gears', label: 'Gears & Blanks', testId: 'horo-tab-gears' },
        { id: 'jewels', label: 'Jewels & Fits', testId: 'horo-tab-jewels' },
        { id: 'hg2', label: 'HG-2 & H-07', testId: 'horo-tab-hg2' },
      ],
      (tab) => callbacks.onSelectTab(tab),
      'Horology Workbench Tabs',
    );

    const mmVals = {
      mod: 0.05, thick: 0.22, barrelId: 15.0, caseCord: 0.8, caseExtGap: 0.05,
      compHeartRmin: 1.1, compHeartRmax: 2.6, compJumperLen: 9.0,
      jOd: 1.2, jBore: 0.16, jPivot: 0.15, jInterf: 0.01, isoNom: 8,
    };
    const tinyNum = (testId: string, ariaLabel: string, value: number, step: string) =>
      makeNumInput(testId, ariaLabel, value, undefined, undefined, step, 'studio-input mach-num-sm');

    // ===== TAB 1: GEARS & BLANKS =====
    const moduleInput = tinyNum('horo-module', 'Module', 0.05, '0.01');
    const teethInput = tinyNum('horo-teeth', 'Teeth Count', 60, '1');
    const matingTeethInput = tinyNum('horo-mating-teeth', 'Mating Teeth', 10, '1');
    const thicknessInput = tinyNum('horo-thickness', 'Thickness', 0.22, '0.05');
    const moduleLbl = createMachFieldLabel('Mod (mm)', moduleInput);
    const thicknessLbl = createMachFieldLabel('Thick (mm)', thicknessInput);
    const spokesCheckbox = createEl('input', { testId: 'horo-spokes-checkbox', attrs: { type: 'checkbox', checked: 'checked' } });
    spokesCheckbox.checked = true;
    const toothModeSelect = sel<WatchToothProfileMode>('horo-tooth-mode', 'Watch Tooth Mode', 'epicycloid');
    const classicalBadgeEl = createHintText(CLASSICAL_REFERENCE_BADGE_TEXT, 'studio-badge-warn', 'horo-classical-badge');

    // Tab 2 inputs needed by chronometry callback
    const jewelOdInput = tinyNum('horo-jewel-od', 'Jewel OD', 1.2, '0.05');
    const jewelBoreInput = tinyNum('horo-jewel-bore', 'Jewel Bore', 0.16, '0.01');
    const jewelPivotInput = tinyNum('horo-jewel-pivot', 'Pivot Diameter', 0.15, '0.01');
    const jewelInterfInput = tinyNum('horo-jewel-interference', 'Press-Fit Interference', 0.01, '0.002');
    const isoNominalInput = tinyNum('horo-iso-nominal', 'ISO 286 Nominal Diameter', 8, '1');
    const jewelOdLbl = createMachFieldLabel('Jewel OD', jewelOdInput);
    const jewelBoreLbl = createMachFieldLabel('Bore (mm)', jewelBoreInput);
    const jewelPivotLbl = createMachFieldLabel('Pivot (mm)', jewelPivotInput);
    const jewelInterfLbl = createMachFieldLabel('Interf.', jewelInterfInput);
    const isoNominalLbl = createBadge('ISO Ø', 'studio-hint-text');
    // Catalog-backed options preserve ISO housing zones ('JS7'/'K7'/'M7') and micro-screw designations ('S0.8'/'M0.6')
    const isoFitSelect = sel('horo-iso-fit', 'ISO 286 Hole/Shaft Fit', 'H7/g6');
    const housingZoneSelect = sel<BearingHousingHoleZone>('horo-bearing-zone', 'Bearing Housing Zone', 'JS7');
    const screwSelect = sel<MicroScrewDesignation>('horo-screw-designation', 'Micro-Screw Designation', 'S0.8');
    screwSelect.value = 'S0.8';
    const pinFaultCheckbox = createEl('input', { testId: 'horo-pin-fault-checkbox', attrs: { type: 'checkbox' } });
    const collectFitsParams = (): HorologyFitsRequestParams => ({
      jewelOdMm: mmVals.jOd,
      jewelHoleMm: mmVals.jBore,
      pivotDiameterMm: mmVals.jPivot,
      pressFitInterferenceMm: mmVals.jInterf,
      isoNominalMm: mmVals.isoNom,
      isoFitDesignation: isoFitSelect.value,
      bearingHousingZone: housingZoneSelect.value as BearingHousingHoleZone,
      screwDesignation: screwSelect.value as MicroScrewDesignation,
      symmetricPinFaultDemo: pinFaultCheckbox.checked,
    });

    // Contextual Chronometry Bench controls ([hidden] by default -> 0.0000% drift on 01..27)
    const chronoAlloySelect = sel<MainspringAlloyId>('horo-chrono-alloy', 'Mainspring Alloy', 'nivaflex-45-5');
    const chronoHairspringSelect = sel<HairspringCurveKind>('horo-chrono-hairspring', 'Hairspring Terminal Curve', 'phillips-overcoil');
    this.#chronoBarrelIdInput = tinyNum('horo-chrono-barrel-id', 'Barrel Internal Diameter', 15.0, '0.1');
    const chronoPoiseInput = tinyNum('horo-chrono-poise-um', 'Balance Poise Error (µm)', 0.25, '0.05');
    const chronoBeatErrInput = tinyNum('horo-chrono-beat-error-ms', 'Timegrapher Beat Error (ms)', 0.2, '0.05');
    const chronoLiftAngleInput = tinyNum('horo-chrono-lift-angle-deg', 'Balance Lift Angle (°)', 50, '1');
    const chronoBarrelIdLbl = createMachFieldLabel('Barrel Ø (mm)', this.#chronoBarrelIdInput);
    const chronoPresetSelect = sel<CaliberChronometryPresetId>(
      'horo-chrono-preset',
      'Caliber Chronometry Preset',
      'hg3-18k',
      undefined,
      (id) => {
        const [dbMm, poise, beat, lift] = CHRONO_PRESET_UI_DEFAULTS[id];
        mmVals.barrelId = dbMm;
        this.#chronoBarrelIdInput.value = formatDisplayLengthValue(dbMm, displayUnit);
        chronoAlloySelect.value = id === 'pocket-21k6' ? 'elgiloy' : 'nivaflex-45-5';
        chronoHairspringSelect.value = 'phillips-overcoil';
        chronoPoiseInput.value = String(poise);
        chronoBeatErrInput.value = String(beat);
        chronoLiftAngleInput.value = String(lift);
      },
    );
    const evalChronoBtn = createActionButton(
      'Evaluate Chronometry & COSC',
      'horo-eval-chronometry-btn',
      () =>
        callbacks.onEvaluateFits({
          ...collectFitsParams(),
          chronometry: {
            enabled: true,
            presetId: chronoPresetSelect.value as CaliberChronometryPresetId,
            alloyId: chronoAlloySelect.value as MainspringAlloyId,
            hairspringCurveKind: chronoHairspringSelect.value as HairspringCurveKind,
            barrelInternalDiameterMm: mmVals.barrelId,
            poiseErrorUm: Number(chronoPoiseInput.value),
            beatErrorMs: Number(chronoBeatErrInput.value),
            balanceLiftAngleDeg: Number(chronoLiftAngleInput.value),
          },
        }),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    const chronoStatusEl = createStatusLine('horo-chrono-status', 'Select a caliber preset and click Evaluate Chronometry & COSC.');
    const chronoSheetPreEl = createPreBox('horo-chrono-sheet-preview', 'horo-sheet-pre');
    this.#chronoControlsEl = createFieldGroup(
      'mach-pane',
      'horo-chronometry-controls',
      createPanelSection(
        'CHRONOMETRY, MAINSPRING & ISO 3159 BENCH',
        createStudioRow(chronoPresetSelect, chronoAlloySelect),
        createStudioRow(chronoHairspringSelect),
        createDivRow(
          'mach-param-grid',
          chronoBarrelIdLbl,
          createMachFieldLabel('Poise (µm)', chronoPoiseInput),
          createMachFieldLabel('Beat (ms)', chronoBeatErrInput),
          createMachFieldLabel('Lift (°)', chronoLiftAngleInput),
        ),
        createStudioRow(evalChronoBtn),
        chronoStatusEl,
        chronoSheetPreEl,
      ),
    );
    this.#chronoControlsEl.hidden = true;
    this.#chronoControlsEl.style.display = 'none';

    // Contextual Case O-Ring Sealing & Automatic Rotor Bench controls ([hidden] by default -> 0.0000% drift on 01..30)
    const caseOrientSelect = sel<ORingGlandOrientation>('horo-case-seal-orientation', 'O-Ring Gland Orientation', 'axial-caseback');
    const caseElastSelect = sel<ElastomerCompoundId>('horo-case-elastomer', 'O-Ring Elastomer Compound', 'fkm-70a');
    const caseDepthInput = tinyNum('horo-case-depth-m', 'Target Water-Resistance Depth (m)', 200, '10');
    this.#caseCordDiaInput = tinyNum('horo-case-cord-dia-mm', 'O-Ring Cord Diameter', 0.8, '0.05');
    this.#caseExtGapInput = tinyNum('horo-case-ext-gap-mm', 'Extrusion Clearance Gap', 0.05, '0.01');
    this.#compHeartRminInput = tinyNum('horo-comp-heart-rmin-mm', 'Heart-Cam Minimum Radius', 1.1, '0.05');
    this.#compHeartRmaxInput = tinyNum('horo-comp-heart-rmax-mm', 'Heart-Cam Maximum Radius', 2.6, '0.05');
    this.#compJumperLenInput = tinyNum('horo-comp-jumper-len-mm', 'Calendar Jumper Spring Length', 9.0, '0.1');
    bindMmFields(mmVals, () => displayUnit, [
      [moduleInput, 'mod'],
      [thicknessInput, 'thick'],
      [jewelOdInput, 'jOd'],
      [jewelBoreInput, 'jBore'],
      [jewelPivotInput, 'jPivot'],
      [jewelInterfInput, 'jInterf'],
      [isoNominalInput, 'isoNom'],
      [this.#chronoBarrelIdInput, 'barrelId'],
      [this.#caseCordDiaInput, 'caseCord'],
      [this.#caseExtGapInput, 'caseExtGap'],
      [this.#compHeartRminInput, 'compHeartRmin'],
      [this.#compHeartRmaxInput, 'compHeartRmax'],
      [this.#compJumperLenInput, 'compJumperLen'],
    ]);
    const caseCordDiaLbl = createMachFieldLabel('Cord Ø (mm)', this.#caseCordDiaInput);
    const caseExtGapLbl = createMachFieldLabel('Ext Gap (mm)', this.#caseExtGapInput);
    const rotorAlloySelect = sel<RotorAlloyId>('horo-rotor-alloy', 'Rotor Rim Alloy', 'tungsten-heavy-18');
    const rotorMechSelect = sel<AutomaticWindingMechanismKind>('horo-rotor-mechanism', 'Automatic Winding Mechanism', 'magic-lever');
    const rotorBrgSelect = sel<RotorBearingKind>('horo-rotor-bearing', 'Rotor Pivot Bearing', 'ball-bearing');
    const caseRotorPresetSelect = sel<CaseRotorWorkbenchPresetId>(
      'horo-case-rotor-preset',
      'Case Sealing & Automatic Rotor Preset',
      'dive-200m-magic-lever',
      undefined,
      (id) => {
        const [orient, elast, depthM, cordMm, gapMm, alloy, mech, brg] = CASE_ROTOR_PRESET_UI_DEFAULTS[id];
        caseOrientSelect.value = orient;
        caseElastSelect.value = elast;
        caseDepthInput.value = String(depthM);
        mmVals.caseCord = cordMm;
        mmVals.caseExtGap = gapMm;
        this.#caseCordDiaInput.value = formatDisplayLengthValue(cordMm, displayUnit);
        this.#caseExtGapInput.value = formatDisplayLengthValue(gapMm, displayUnit);
        rotorAlloySelect.value = alloy;
        rotorMechSelect.value = mech;
        rotorBrgSelect.value = brg;
      },
    );
    const evalCaseRotorBtn = createActionButton(
      'Evaluate Case Sealing & Rotor',
      'horo-eval-case-rotor-btn',
      () =>
        callbacks.onEvaluateFits({
          ...collectFitsParams(),
          caseRotor: {
            enabled: true,
            presetId: caseRotorPresetSelect.value as CaseRotorWorkbenchPresetId,
            orientation: caseOrientSelect.value as ORingGlandOrientation,
            elastomerId: caseElastSelect.value as ElastomerCompoundId,
            targetDepthM: Number(caseDepthInput.value),
            cordDiameterMm: mmVals.caseCord,
            extrusionGapMm: mmVals.caseExtGap,
            rotorAlloyId: rotorAlloySelect.value as RotorAlloyId,
            mechanismKind: rotorMechSelect.value as AutomaticWindingMechanismKind,
            bearingKind: rotorBrgSelect.value as RotorBearingKind,
          },
        }),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    const caseRotorStatusEl = createStatusLine('horo-case-rotor-status', 'Select a case/rotor preset and click Evaluate Case Sealing & Rotor.');
    const caseRotorSheetPreEl = createPreBox('horo-case-rotor-sheet-preview', 'horo-sheet-pre');
    this.#caseRotorControlsEl = createFieldGroup(
      'mach-pane horo-case-rotor-controls',
      'horo-case-rotor-controls',
      createPanelSection(
        'CASE O-RING SEALING & AUTOMATIC ROTOR BENCH',
        createStudioRow(caseRotorPresetSelect, caseOrientSelect),
        createStudioRow(caseElastSelect, rotorAlloySelect),
        createStudioRow(rotorMechSelect, rotorBrgSelect),
        createDivRow(
          'mach-param-grid',
          createMachFieldLabel('Depth (m)', caseDepthInput),
          caseCordDiaLbl,
          caseExtGapLbl,
        ),
        createStudioRow(evalCaseRotorBtn),
        caseRotorStatusEl,
        caseRotorSheetPreEl,
      ),
    );
    this.#caseRotorControlsEl.hidden = true;
    this.#caseRotorControlsEl.style.display = 'none';

    // Contextual Chronograph & Calendar Complications Bench controls ([hidden] by default -> 0.0000% drift on 01..35)
    const compClutchSelect = sel<ChronographClutchKind>('horo-comp-clutch-kind', 'Chronograph Clutch Kind', 'horizontal-lateral');
    const compDriveSelect = sel<CalendarDriveKind>('horo-comp-calendar-drive', 'Calendar Drive Kind', 'semi-instantaneous-finger');
    const compAlloySelect = sel<CalendarSpringAlloyId>('horo-comp-spring-alloy', 'Calendar Jumper Spring Alloy', 'spring-steel-c1095');
    const compHammerInput = tinyNum('horo-comp-hammer-force-n', 'Reset Hammer Force (N)', 1.5, '0.1');
    const compQuicksetInput = tinyNum('horo-comp-quickset-hour', 'Quickset Test Hour', 6.0, '0.5');
    const compHeartRminLbl = createMachFieldLabel('Heart r_min (mm)', this.#compHeartRminInput);
    const compHeartRmaxLbl = createMachFieldLabel('Heart r_max (mm)', this.#compHeartRmaxInput);
    const compJumperLenLbl = createMachFieldLabel('Jumper L (mm)', this.#compJumperLenInput);
    const compPresetSelect = sel<ComplicationsWorkbenchPresetId>(
      'horo-comp-preset',
      'Chronograph & Calendar Preset',
      'hg3-column-wheel-horiz',
      undefined,
      (id) => {
        const [cl, dr, al, rMin, rMax, jLen, fH, qHr] = COMPLICATIONS_PRESET_UI_DEFAULTS[id];
        compClutchSelect.value = cl;
        compDriveSelect.value = dr;
        compAlloySelect.value = al;
        mmVals.compHeartRmin = rMin;
        mmVals.compHeartRmax = rMax;
        mmVals.compJumperLen = jLen;
        this.#compHeartRminInput.value = formatDisplayLengthValue(rMin, displayUnit);
        this.#compHeartRmaxInput.value = formatDisplayLengthValue(rMax, displayUnit);
        this.#compJumperLenInput.value = formatDisplayLengthValue(jLen, displayUnit);
        compHammerInput.value = String(fH);
        compQuicksetInput.value = String(qHr);
      },
    );
    const evalComplicationsBtn = createActionButton(
      'Evaluate Chronograph & Calendar',
      'horo-eval-complications-btn',
      () =>
        callbacks.onEvaluateFits({
          ...collectFitsParams(),
          complications: {
            enabled: true,
            presetId: compPresetSelect.value as ComplicationsWorkbenchPresetId,
            clutchKind: compClutchSelect.value as ChronographClutchKind,
            calendarDriveKind: compDriveSelect.value as CalendarDriveKind,
            springAlloyId: compAlloySelect.value as CalendarSpringAlloyId,
            heartMinRadiusMm: mmVals.compHeartRmin,
            heartMaxRadiusMm: mmVals.compHeartRmax,
            jumperBeamLengthMm: mmVals.compJumperLen,
            hammerForceN: Number(compHammerInput.value),
            quicksetTestHour: Number(compQuicksetInput.value),
          },
        }),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    const compStatusEl = createStatusLine('horo-comp-status', 'Select a complications preset and click Evaluate Chronograph & Calendar.');
    const compSheetPreEl = createPreBox('horo-comp-sheet-preview', 'horo-sheet-pre');
    this.#complicationsControlsEl = createFieldGroup(
      'mach-pane horo-complications-controls',
      'horo-complications-controls',
      createPanelSection(
        'CHRONOGRAPH & CALENDAR COMPLICATIONS BENCH',
        createStudioRow(compPresetSelect, compClutchSelect),
        createStudioRow(compDriveSelect, compAlloySelect),
        createDivRow(
          'mach-param-grid',
          compHeartRminLbl,
          compHeartRmaxLbl,
          compJumperLenLbl,
          createMachFieldLabel('Hammer F (N)', compHammerInput),
          createMachFieldLabel('Quickset Hr', compQuicksetInput),
        ),
        createStudioRow(evalComplicationsBtn),
        compStatusEl,
        compSheetPreEl,
      ),
    );
    this.#complicationsControlsEl.hidden = true;
    this.#complicationsControlsEl.style.display = 'none';

    const buildPartBtn = createActionButton(
      'Build Part',
      'horo-build-part-btn',
      () => {
        if (
          partKindSelect.value === 'chronometry-bench' ||
          partKindSelect.value === 'case-rotor-bench' ||
          partKindSelect.value === 'complications-bench'
        ) return;
        callbacks.onBuildPart({
          kind: partKindSelect.value as HorologyPartKind,
          toothMode: toothModeSelect.value as WatchToothProfileMode,
          moduleMm: mmVals.mod,
          teeth: Number(teethInput.value),
          matingTeeth: Number(matingTeethInput.value),
          thicknessMm: mmVals.thick,
          spokesEnabled: spokesCheckbox.checked,
        });
      },
      'studio-btn studio-btn-accent studio-input-grow',
    );

    const partKindSelect = sel<HorologyPartSelectKind>(
      'horo-part-kind',
      'Horology Part Generator',
      'watch-wheel',
      undefined,
      (kind) => {
        const isChrono = kind === 'chronometry-bench';
        const isCaseRotor = kind === 'case-rotor-bench';
        const isComplications = kind === 'complications-bench';
        setDisplayVisible(this.#chronoControlsEl, isChrono);
        setDisplayVisible(this.#caseRotorControlsEl, isCaseRotor);
        setDisplayVisible(this.#complicationsControlsEl, isComplications);
        if (isChrono || isCaseRotor || isComplications) {
          classicalBadgeEl.hidden = true;
          buildPartBtn.disabled = true;
          return;
        }
        const d = getHorologyPartDefaults(kind);
        mmVals.mod = d.moduleMm;
        mmVals.thick = d.thicknessMm;
        moduleInput.value = formatDisplayLengthValue(mmVals.mod, displayUnit);
        teethInput.value = String(d.teeth);
        matingTeethInput.value = String(d.matingTeeth);
        thicknessInput.value = formatDisplayLengthValue(mmVals.thick, displayUnit);
        spokesCheckbox.checked = d.spokesEnabled;
        classicalBadgeEl.hidden = kind !== 'watch-wheel' && kind !== 'watch-pinion';
        buildPartBtn.disabled = false;
      },
    );
    const clearPreviewBtn = createActionButton('Clear 3D', 'horo-clear-btn', () => callbacks.onClearPreview());
    const exportStepBtn = createActionButton('Export AP242 STEP', 'horo-export-step-btn', () => callbacks.onExportStep(), 'studio-btn studio-input-grow');
    const partStatusEl = createStatusLine('horo-part-status', 'Select a generator and click Build Part (horology profile 5e-4 mm).');
    const vdaReadoutEl = createStatusLine('horo-vda-readout', 'H-06 VDA 4955 (<0.020 mm): waiting for B-Rep build.');
    const stepExportStatusEl = createHintText('', 'studio-hint-text', 'horo-step-export-status');

    const gearsPane = createFieldGroup(
      'mach-pane',
      'horo-gears-pane',
      createPanelSection(
        'HOROLOGY GEAR & BLANK GENERATOR',
        createStudioRow(partKindSelect, toothModeSelect),
        classicalBadgeEl,
        createDivRow(
          'mach-param-grid',
          moduleLbl,
          createMachFieldLabel('Teeth Z', teethInput),
          createMachFieldLabel('Mate Z', matingTeethInput),
          thicknessLbl,
        ),
        createStudioRow(createMachCheckLabel(spokesCheckbox, '5 Crossing Spokes'), buildPartBtn, clearPreviewBtn),
        partStatusEl,
      ),
      this.#chronoControlsEl,
      this.#caseRotorControlsEl,
      this.#complicationsControlsEl,
      createPanelSection(
        'H-06 VDA 4955 & AP242 STEP EXPORT',
        vdaReadoutEl,
        createStudioRow(exportStepBtn),
        stepExportStatusEl,
      ),
    );

    const evalFitsBtn = createActionButton('Evaluate Fits & Stack-Up', 'horo-eval-fits-btn', () => callbacks.onEvaluateFits(collectFitsParams()), 'studio-btn studio-btn-accent studio-input-grow');
    const previewJewelBtn = createActionButton('3D Jewel', 'horo-preview-jewel-btn', () =>
      callbacks.onBuildPart({
        kind: 'friction-jewel',
        moduleMm: 0.05,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: 0.3,
        jewelOdMm: mmVals.jOd,
        jewelHoleMm: mmVals.jBore,
        jewelPivotMm: mmVals.jPivot,
        jewelThicknessMm: 0.3,
      }),
    );
    const previewScrewBtn = createActionButton('3D Screw', 'horo-preview-screw-btn', () =>
      callbacks.onBuildPart({
        kind: 'micro-screw',
        moduleMm: 0.05,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: 1.8,
        screwDesignation: screwSelect.value as MicroScrewDesignation,
        screwLengthMm: 1.8,
      }),
    );

    const jewelFitStatusEl = createStatusLine('horo-jewel-fit-status', 'Click Evaluate Fits & Stack-Up for press-fit, sideshake & endshake H-04.');
    const isoStatusEl = createStatusLine('horo-iso-status', 'ISO 286 hole/shaft & bearing housing limits pending evaluation.');
    const screwStatusEl = createStatusLine('horo-screw-status', 'S0.3–S2.0 / M0.6–M2.0 nominal envelope pending evaluation.');
    const pinStatusEl = createStatusLine('horo-pin-status', '180° asymmetric bridge steady-pin validator pending evaluation.');

    const jewelsPane = hiddenEl(
      createFieldGroup(
        'mach-pane',
        'horo-jewels-pane',
        createPanelSection(
          'FRICTION JEWELS, ISO 286 & MICRO-FASTENERS',
          createHintText(HOROLOGY_REFERENCE_DEFAULT_BADGE_TEXT, 'studio-badge-warn', 'horo-ref-default-badge'),
          createDivRow('mach-param-grid', jewelOdLbl, jewelBoreLbl, jewelPivotLbl, jewelInterfLbl),
          createStudioRow(isoNominalLbl, isoNominalInput, isoFitSelect, housingZoneSelect),
          createStudioRow(screwSelect, createMachCheckLabel(pinFaultCheckbox, 'Symmetric Pin Fault')),
          createStudioRow(evalFitsBtn, previewJewelBtn, previewScrewBtn),
        ),
        createPanelSection(
          'H-04 / H-05 FIT & STEADY-PIN DIAGNOSTICS',
          jewelFitStatusEl,
          isoStatusEl,
          screwStatusEl,
          pinStatusEl,
        ),
      ),
    );

    // ===== TAB 3: HG-2 PAIR & H-07 HANDOFF =====
    const hg2BuildBtn = createActionButton('Build HG-2 Pair (60T × 10T, m = 0.05 mm)', 'horo-hg2-build-btn', () => callbacks.onBuildHg2Pair(), 'studio-btn studio-btn-accent studio-input-grow');
    const hg2ClearBtn = createActionButton('Clear', 'horo-hg2-clear-btn', () => callbacks.onClearPreview());
    const hg2MeshBtn = createActionButton('Run 12-Step Mesh Check', 'horo-hg2-mesh-btn', () => callbacks.onRunHg2MeshCycle(), 'studio-btn studio-input-grow');
    const hg2ExportBtn = createActionButton('Export HG-2 AP242 + H-07 Handoff', 'horo-hg2-export-btn', () => callbacks.onExportHg2Handoff(), 'studio-btn studio-btn-accent studio-input-grow');
    const busyBtns = [evalChronoBtn, evalCaseRotorBtn, evalComplicationsBtn, evalFitsBtn, previewJewelBtn, previewScrewBtn, hg2BuildBtn];

    const hg2StatusEl = createStatusLine('horo-hg2-status', 'One-click m=0.05 mm spoked 60T wheel + 10T pinion + arbors + ruby jewels + plates.');
    const hg2VdaStatusEl = createStatusLine('horo-hg2-vda-status', 'H-06 VDA 4955 (<0.020 mm): build HG-2 pair to inspect.');
    const hg2MeshStatusEl = createStatusLine('horo-hg2-mesh-status', '12-step direct Common(fuzzy=0) mesh verification pending.');
    const hg2H07BadgeEl = createHintText('H-07 DECLARED-GAP Turning Handoff · Ready', 'horo-ok-badge', 'horo-hg2-h07-badge');
    const hg2HandoffStatusEl = createStatusLine('horo-hg2-handoff-status', 'Exports AP242 XCAF STEP + H-07 turning setup sheet (0 G-code tokens).');
    const hg2SheetPreviewEl = createPreBox('horo-hg2-sheet-preview', 'horo-sheet-pre');

    const hg2Pane = hiddenEl(
      createFieldGroup(
        'mach-pane',
        'horo-hg2-pane',
        createPanelSection(
          'HG-2 WATCH GEAR PAIR MICRO-ASSEMBLY',
          createHintText(CLASSICAL_REFERENCE_BADGE_TEXT, 'studio-badge-warn', 'horo-hg2-ref-badge'),
          createStudioRow(hg2BuildBtn, hg2ClearBtn),
          hg2StatusEl,
          hg2VdaStatusEl,
          createStudioRow(hg2MeshBtn),
          hg2MeshStatusEl,
        ),
        createPanelSection(
          'AP242 XCAF STEP & H-07 TURNING HANDOFF',
          createStudioRow(hg2ExportBtn),
          hg2H07BadgeEl,
          hg2HandoffStatusEl,
          hg2SheetPreviewEl,
        ),
      ),
    );

    const syncUnit = (u: DisplayUnit): void => {
      const s = displayUnitSuffix(u);
      isoNominalLbl.textContent = u === 'mm' ? 'ISO Ø' : `ISO Ø (${s})`;
      syncUnitFieldGroup(
        u,
        [
          [moduleLbl, 'Mod', moduleInput, '0.01', () => mmVals.mod],
          [thicknessLbl, 'Thick', thicknessInput, '0.05', () => mmVals.thick],
          [chronoBarrelIdLbl, 'Barrel Ø', this.#chronoBarrelIdInput, '0.1', () => mmVals.barrelId],
          [caseCordDiaLbl, 'Cord Ø', this.#caseCordDiaInput, '0.05', () => mmVals.caseCord],
          [caseExtGapLbl, 'Ext Gap', this.#caseExtGapInput, '0.01', () => mmVals.caseExtGap],
          [compHeartRminLbl, 'Heart r_min', this.#compHeartRminInput, '0.05', () => mmVals.compHeartRmin],
          [compHeartRmaxLbl, 'Heart r_max', this.#compHeartRmaxInput, '0.05', () => mmVals.compHeartRmax],
          [compJumperLenLbl, 'Jumper L', this.#compJumperLenInput, '0.1', () => mmVals.compJumperLen],
          [jewelOdLbl, 'Jewel OD', jewelOdInput, '0.05', () => mmVals.jOd, true],
          [jewelBoreLbl, 'Bore', jewelBoreInput, '0.01', () => mmVals.jBore],
          [jewelPivotLbl, 'Pivot', jewelPivotInput, '0.01', () => mmVals.jPivot],
          [jewelInterfLbl, 'Interf.', jewelInterfInput, '0.002', () => mmVals.jInterf, true],
        ],
        { useFirstChild: true },
      );
      syncDisplayLengthFields(u, [[isoNominalInput, '1', mmVals.isoNom]]);
    };

    const body = createDivRow('studio-drawer-body', errorEl, gearsPane, jewelsPane, hg2Pane);
    const element = mountWorkbenchDrawer(
      'studio-drawer mach-panel horo-panel',
      'horology-panel',
      'Horology Workbench Panel',
      header,
      tabStrip.container,
      body,
    );
    this.element = element;
    this.render = (st: HorologyRuntimeState, nextDisplayUnit?: DisplayUnit): void => {
      const nextUnit = nextDisplayUnit ?? st.displayUnit ?? 'mm';
      if (nextUnit !== displayUnit) {
        displayUnit = nextUnit;
        syncUnit(nextUnit);
      }

      element.hidden = !st.open;
      if (!st.open) return;

      tabStrip.setActive(st.activeTab);
      setActivePane(st.activeTab, { gears: gearsPane, jewels: jewelsPane, hg2: hg2Pane });

      syncBannerText(errorEl, st.error);

      const isChrono = partKindSelect.value === 'chronometry-bench';
      const isCaseRotor = partKindSelect.value === 'case-rotor-bench';
      const isComplications = partKindSelect.value === 'complications-bench';
      const hasPreview = st.partPreview !== null || st.hg2Pair !== null;
      buildPartBtn.disabled = st.busy || isChrono || isCaseRotor || isComplications;
      setDisabled(st.busy, ...busyBtns);
      setDisabled(st.busy || !hasPreview, clearPreviewBtn, exportStepBtn, hg2ClearBtn);
      setDisabled(st.busy || st.hg2Pair === null, hg2MeshBtn, hg2ExportBtn);

      // Tab 1 readouts
      if (st.partPreview !== null) {
        const p = st.partPreview;
        classicalBadgeEl.hidden = isChrono || isCaseRotor || isComplications || p.normativelyVerified;
        classicalBadgeEl.textContent =
          p.provenance === 'classical-reference' ? CLASSICAL_REFERENCE_BADGE_TEXT : p.provenanceNote;
        setStatusBox(
          partStatusEl,
          `${p.title} · ${String(p.triangleCount)} tris (defl ${p.linearDeflectionMm.toExponential(1)} mm) · maxTol ${p.maxToleranceMm.toExponential(1)} mm` +
            (p.depthingSummary !== null ? ` · ${p.depthingSummary}` : ''),
          { state: p.isValid ? 'valid' : 'invalid', deflectionMm: String(p.linearDeflectionMm), provenance: p.provenance },
        );
        setStatusBox(vdaReadoutEl, formatHorologyVdaSummary(p.vda4955), {
          subEdges: String(p.vda4955.subThresholdEdgeCount),
          subFaces: String(p.vda4955.subThresholdFaceCount),
          hasWarnings: String(p.vda4955.hasWarnings),
        });
      } else {
        partStatusEl.dataset['state'] = 'idle';
        delete vdaReadoutEl.dataset['subEdges'];
      }

      if (st.lastStepExport !== null) {
        setStatusBox(
          stepExportStatusEl,
          `Exported ${st.lastStepExport.filename} (${formatByteCount(st.lastStepExport.bytes)}, ${st.lastStepExport.schema})`,
          { stepBytes: String(st.lastStepExport.bytes) },
        );
      } else {
        setStatusBox(stepExportStatusEl, '', { stepBytes: null });
      }

      // Tab 2 readouts
      if (st.fitsResult !== null) {
        const f = st.fitsResult;
        const j = f.jewel;
        const sideCpk = j.sideshakeCpk !== null ? j.sideshakeCpk.toFixed(2) : 'n/a';
        const endCpk = j.endshakeCpk !== null ? j.endshakeCpk.toFixed(2) : 'n/a';
        setStatusBox(
          jewelFitStatusEl,
          `[${j.sourceTag}] Ream Ø${j.reamedHoleMm.toFixed(3)} mm (${j.interferenceUm.toFixed(1)} µm press) · ` +
            `Sideshake ${j.sideshakeNominalUm.toFixed(1)} µm WC[${j.sideshakeWcMinUm.toFixed(1)},${j.sideshakeWcMaxUm.toFixed(1)}] RSS[${j.sideshakeRssMinUm.toFixed(1)},${j.sideshakeRssMaxUm.toFixed(1)}] Cpk=${sideCpk} · ` +
            `Endshake ${j.endshakeNominalUm.toFixed(1)} µm Cpk=${endCpk} · 3D Stack ${(f.stack3D.nominalMm * 1e3).toFixed(1)} µm (${j.allWithinSpecRss ? 'PASS' : 'WARN'})`,
          {
            state: j.allWithinSpecRss ? 'pass' : 'warn',
            sourceTag: j.sourceTag,
            withinSpecRss: String(j.allWithinSpecRss),
            withinSpecWc: String(j.allWithinSpecWorstCase),
          },
        );

        const iso = f.iso286;
        const h = f.bearingHousing;
        setStatusBox(
          isoStatusEl,
          `ISO 286 Ø${iso.nominalDiameterMm} ${iso.designation} (${iso.classification}): clr [${iso.minClearanceUm.toFixed(1)}, ${iso.maxClearanceUm.toFixed(1)}] µm · ` +
            `Housing ${h.zone}: [${h.lowerDeviationUm >= 0 ? '+' : ''}${h.lowerDeviationUm.toFixed(1)}, ${h.upperDeviationUm >= 0 ? '+' : ''}${h.upperDeviationUm.toFixed(1)}] µm`,
          { fit: iso.designation, housingZone: h.zone },
        );

        const s = f.screw;
        setStatusBox(
          screwStatusEl,
          `${s.designation} [${s.sourceTag}]: Ø${s.majorDiameterMm.toFixed(2)}×P${s.pitchMm.toFixed(3)} · head Ø${s.headDiameterMm.toFixed(2)} · tap Ø${s.tapDrillMm.toFixed(2)} · clr Ø${s.clearanceHoleMm.toFixed(2)} mm`,
          { designation: s.designation, sourceTag: s.sourceTag },
        );

        const p = f.steadyPins;
        setStatusBox(
          pinStatusEl,
          p.valid
            ? `Steady Pins (${String(p.pinCount)}): ASYMMETRIC FOOLPROOF PASS · dist ${p.minCenterDistanceMm?.toFixed(2) ?? 'n/a'} mm`
            : `Steady Pins FAIL (180° symmetric=${String(p.is180DegSymmetric)}): ${p.errors.join(' | ')}`,
          { valid: String(p.valid), symmetric: String(p.is180DegSymmetric) },
          p.valid ? 'studio-status-line' : 'studio-alert',
        );

        if (f.chronometry !== undefined) {
          const c = f.chronometry;
          syncBenchReportBox(
            chronoStatusEl,
            chronoSheetPreEl,
            c.allPassed,
            formatChronometrySummary(c),
            {
              state: c.allPassed ? 'pass' : 'fail',
              coscPass: String(c.coscAllPassed),
              beatSeverity: c.beatErrorSeverity,
              vph: String(Math.round(c.beatRateVph)),
              reserveHours: c.effectivePowerReserveHours.toFixed(2),
              poiseNullDeg: c.poiseNullAmplitudeDeg.toFixed(2),
            },
            c.timingSheetMarkdown,
          );
        }
        if (f.caseRotor !== undefined) {
          const cr = f.caseRotor;
          syncBenchReportBox(
            caseRotorStatusEl,
            caseRotorSheetPreEl,
            cr.allPassed,
            formatCaseRotorSummary(cr),
            {
              state: cr.allPassed ? 'pass' : 'fail',
              sealingPass: String(cr.sealingPassed),
              windingPass: String(cr.windingPassed),
              ratingTier: cr.analyticalRatingTier,
              stalled: String(cr.stalled),
              pawlSkip: String(cr.pawlSkip),
            },
            cr.benchSheetMarkdown,
          );
        }
        if (f.complications !== undefined) {
          const cp = f.complications;
          syncBenchReportBox(
            compStatusEl,
            compSheetPreEl,
            cp.allPassed,
            formatComplicationsSummary(cp),
            {
              state: cp.allPassed ? 'pass' : 'fail',
              chronoPass: String(cp.chronographPassed),
              calPass: String(cp.calendarPassed),
              inDangerZone: String(cp.inDangerZone),
              selfLock: String(cp.heartCamSelfLockAtNose),
              clutchKind: cp.clutchKind,
              driveKind: cp.calendarDriveKind,
            },
            cp.benchSheetMarkdown,
          );
        }
      } else {
        delete jewelFitStatusEl.dataset['state'];
        delete chronoStatusEl.dataset['state'];
        chronoSheetPreEl.hidden = true;
        delete caseRotorStatusEl.dataset['state'];
        caseRotorSheetPreEl.hidden = true;
        delete compStatusEl.dataset['state'];
        compSheetPreEl.hidden = true;
      }

      // Tab 3 readouts
      if (st.hg2Pair !== null) {
        const hg2 = st.hg2Pair;
        setStatusBox(
          hg2StatusEl,
          `${hg2.depthingSummary} · ${String(hg2.totalInstances)} instances (${String(hg2.totalTriangles)} tris, defl ${hg2.linearDeflectionMm.toExponential(1)} mm) · ${hg2.wheelJewelSummary}`,
          { state: 'valid', instances: String(hg2.totalInstances), deflectionMm: String(hg2.linearDeflectionMm) },
        );
        setStatusBox(hg2VdaStatusEl, formatHorologyVdaSummary(hg2.vda4955), {
          subEdges: String(hg2.vda4955.subThresholdEdgeCount),
          subFaces: String(hg2.vda4955.subThresholdFaceCount),
        });
      } else {
        hg2StatusEl.dataset['state'] = 'idle';
        delete hg2VdaStatusEl.dataset['subEdges'];
      }

      if (st.hg2MeshResult !== null) {
        const m = st.hg2MeshResult;
        setStatusBox(hg2MeshStatusEl, formatHg2MeshSummary(m), {
          passed: String(m.passed),
          overlapMm3: String(m.maxOverlapVolumeMm3),
          interferenceSteps: String(m.interferenceStepCount),
          steps: String(m.steps),
        });
      } else {
        delete hg2MeshStatusEl.dataset['passed'];
      }

      if (st.lastHg2Handoff !== null) {
        const h = st.lastHg2Handoff;
        setStatusBox(
          hg2H07BadgeEl,
          `H-07 DECLARED-GAP Turning Handoff · ${String(h.forbiddenTokenCount)} forbidden G-code tokens`,
          { forbiddenTokens: String(h.forbiddenTokenCount) },
        );
        setStatusBox(
          hg2HandoffStatusEl,
          `${h.summary} · ${h.bundleFilename} (${formatByteCount(h.bundleBytes)})`,
          { state: 'valid', stepBytes: String(h.stepBytes), forbiddenTokens: String(h.forbiddenTokenCount) },
        );
        syncBannerText(hg2SheetPreviewEl, h.setupSheetMarkdown.split('\n').slice(0, 14).join('\n'));
      } else {
        delete hg2H07BadgeEl.dataset['forbiddenTokens'];
        delete hg2HandoffStatusEl.dataset['state'];
        hg2SheetPreviewEl.hidden = true;
      }
    };
  }
}
