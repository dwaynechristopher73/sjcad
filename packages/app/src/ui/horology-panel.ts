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
  BearingHousingHoleZone,
  CaliberChronometryPresetId,
  HairspringCurveKind,
  MainspringAlloyId,
  MicroScrewDesignation,
  WatchToothProfileMode,
} from '@sjcad/horology';
import type { DisplayUnit } from '@sjcad/kernel/precision';
import { createEl } from './dom.js';
import {
  bindDisplayLengthInput,
  createActionButton,
  createBadge,
  createCatalogSelectField,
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
  createTabStrip,
  displayUnitSuffix,
  formatByteCount,
  formatDisplayLengthValue,
  syncDisplayLengthFields,
} from './panel-helpers.js';
import type {
  Hg2HandoffExportPayload,
  Hg2MeshCyclePayload,
  Hg2PairPayload,
  HorologyChronometryPayload,
  HorologyChronometryRequestParams,
  HorologyFitsPayload,
  HorologyFitsRequestParams,
  HorologyPartKind,
  HorologyPartPayload,
  HorologyPartRequestParams,
  HorologyStepExportPayload,
  HorologyVda4955Summary,
} from '../worker/protocol.js';

export type HorologyTab = 'gears' | 'jewels' | 'hg2';
export type HorologyPartSelectKind = HorologyPartKind | 'chronometry-bench';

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
    if (!Number.isFinite(params.moduleMm) || params.moduleMm < 0.05 || params.moduleMm > 10) {
      return { ok: false, error: 'Gear module must be finite and within [0.05, 10.0] mm.' };
    }
    if (!Number.isInteger(params.teeth) || params.teeth < 6 || params.teeth > 240) {
      return { ok: false, error: 'Tooth count must be an integer in [6, 240].' };
    }
    if (
      (params.kind === 'watch-wheel' || params.kind === 'watch-pinion') &&
      (!Number.isInteger(params.matingTeeth) || params.matingTeeth < 6 || params.matingTeeth > 240)
    ) {
      return { ok: false, error: 'Mating tooth count must be an integer in [6, 240].' };
    }
    if (!Number.isFinite(params.thicknessMm) || params.thicknessMm <= 0) {
      return { ok: false, error: 'Thickness must be > 0 mm.' };
    }
  }
  return { ok: true };
}

/** Pure validator for Tab 2 jewel/ISO 286 inputs (Node-testable). */
export function validateHorologyFitsInput(
  params: HorologyFitsRequestParams,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (!Number.isFinite(params.jewelOdMm) || params.jewelOdMm <= 0) {
    return { ok: false, error: 'Jewel OD must be > 0 mm.' };
  }
  if (!Number.isFinite(params.jewelHoleMm) || params.jewelHoleMm <= 0) {
    return { ok: false, error: 'Jewel bore must be > 0 mm.' };
  }
  if (!Number.isFinite(params.pivotDiameterMm) || params.pivotDiameterMm <= 0) {
    return { ok: false, error: 'Pivot diameter must be > 0 mm.' };
  }
  if (params.jewelHoleMm >= params.jewelOdMm) {
    return { ok: false, error: 'Jewel bore must be strictly smaller than jewel OD.' };
  }
  if (params.pivotDiameterMm >= params.jewelHoleMm) {
    return { ok: false, error: 'Pivot diameter must be strictly smaller than jewel bore.' };
  }
  if (!Number.isFinite(params.isoNominalMm) || params.isoNominalMm <= 0 || params.isoNominalMm > 500) {
    return { ok: false, error: 'ISO 286 nominal diameter must be in (0, 500] mm.' };
  }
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
  const checks: readonly [number, number, number, string][] = [
    [p.barrelInternalDiameterMm, 4, 40, 'Barrel internal diameter must be in [4, 40] mm.'],
    [p.poiseErrorUm, 0, 100, 'Balance poise error must be in [0, 100] µm.'],
    [p.beatErrorMs, 0, 50, 'Timegrapher beat error must be in [0, 50] ms.'],
    [p.balanceLiftAngleDeg, 30, 65, 'Balance-roller lift angle must be in [30, 65]°.'],
  ];
  for (const [v, lo, hi, error] of checks) {
    if (!Number.isFinite(v) || v < lo || v > hi) return { ok: false, error };
  }
  return { ok: true };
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

export class HorologyPanel {
  readonly element: HTMLElement;
  readonly #errorEl: HTMLDivElement;
  readonly #tabStrip: ReturnType<typeof createTabStrip<HorologyTab>>;
  readonly #gearsPane: HTMLDivElement;
  readonly #jewelsPane: HTMLDivElement;
  readonly #hg2Pane: HTMLDivElement;

  // Tab 1: Gears & Blanks
  readonly #partKindSelect: HTMLSelectElement;
  readonly #toothModeSelect: HTMLSelectElement;
  readonly #moduleLbl: HTMLLabelElement;
  readonly #thicknessLbl: HTMLLabelElement;
  readonly #moduleInput: HTMLInputElement;
  readonly #teethInput: HTMLInputElement;
  readonly #matingTeethInput: HTMLInputElement;
  readonly #thicknessInput: HTMLInputElement;
  readonly #spokesCheckbox: HTMLInputElement;
  readonly #classicalBadgeEl: HTMLDivElement;
  readonly #buildPartBtn: HTMLButtonElement;
  readonly #clearPreviewBtn: HTMLButtonElement;
  readonly #exportStepBtn: HTMLButtonElement;
  readonly #partStatusEl: HTMLDivElement;
  readonly #vdaReadoutEl: HTMLDivElement;
  readonly #stepExportStatusEl: HTMLDivElement;

  // Tab 1 Contextual Chronometry Bench ([hidden] unless horo-part-kind === 'chronometry-bench')
  readonly #chronoControlsEl: HTMLDivElement;
  readonly #chronoPresetSelect: HTMLSelectElement;
  readonly #chronoAlloySelect: HTMLSelectElement;
  readonly #chronoHairspringSelect: HTMLSelectElement;
  readonly #chronoBarrelIdLbl: HTMLLabelElement;
  readonly #chronoBarrelIdInput: HTMLInputElement;
  readonly #chronoPoiseInput: HTMLInputElement;
  readonly #chronoBeatErrInput: HTMLInputElement;
  readonly #chronoLiftAngleInput: HTMLInputElement;
  readonly #evalChronoBtn: HTMLButtonElement;
  readonly #chronoStatusEl: HTMLDivElement;
  readonly #chronoSheetPreEl: HTMLPreElement;

  // Tab 2: Jewels & Fits
  readonly #jewelOdLbl: HTMLLabelElement;
  readonly #jewelBoreLbl: HTMLLabelElement;
  readonly #jewelPivotLbl: HTMLLabelElement;
  readonly #jewelInterfLbl: HTMLLabelElement;
  readonly #isoNominalLbl: HTMLSpanElement;
  readonly #jewelOdInput: HTMLInputElement;
  readonly #jewelBoreInput: HTMLInputElement;
  readonly #jewelPivotInput: HTMLInputElement;
  readonly #jewelInterfInput: HTMLInputElement;
  readonly #isoNominalInput: HTMLInputElement;
  readonly #isoFitSelect: HTMLSelectElement;
  readonly #housingZoneSelect: HTMLSelectElement;
  readonly #screwSelect: HTMLSelectElement;
  readonly #pinFaultCheckbox: HTMLInputElement;
  readonly #evalFitsBtn: HTMLButtonElement;
  readonly #previewJewelBtn: HTMLButtonElement;
  readonly #previewScrewBtn: HTMLButtonElement;
  readonly #jewelFitStatusEl: HTMLDivElement;
  readonly #isoStatusEl: HTMLDivElement;
  readonly #screwStatusEl: HTMLDivElement;
  readonly #pinStatusEl: HTMLDivElement;

  // Tab 3: HG-2 Pair & H-07 Handoff
  readonly #hg2BuildBtn: HTMLButtonElement;
  readonly #hg2ClearBtn: HTMLButtonElement;
  readonly #hg2MeshBtn: HTMLButtonElement;
  readonly #hg2ExportBtn: HTMLButtonElement;
  readonly #hg2StatusEl: HTMLDivElement;
  readonly #hg2VdaStatusEl: HTMLDivElement;
  readonly #hg2MeshStatusEl: HTMLDivElement;
  readonly #hg2HandoffStatusEl: HTMLDivElement;
  readonly #hg2H07BadgeEl: HTMLDivElement;
  readonly #hg2SheetPreviewEl: HTMLPreElement;

  #displayUnit: DisplayUnit = 'mm';
  #moduleMm = 0.05;
  #thicknessMm = 0.22;
  #chronoBarrelIdMm = 15.0;
  #jewelOdMm = 1.2;
  #jewelBoreMm = 0.16;
  #jewelPivotMm = 0.15;
  #jewelInterfMm = 0.01;
  #isoNominalMm = 8;

  constructor(callbacks: HorologyPanelCallbacks) {
    const header = createDrawerHeader(
      'HOROLOGY WORKBENCH',
      'horo-close-btn',
      'Close Horology Workbench (Esc)',
      () => callbacks.onClose(),
    );

    this.#errorEl = createStatusBanner('horo-error');

    this.#tabStrip = createTabStrip<HorologyTab>(
      [
        { id: 'gears', label: 'Gears & Blanks', testId: 'horo-tab-gears' },
        { id: 'jewels', label: 'Jewels & Fits', testId: 'horo-tab-jewels' },
        { id: 'hg2', label: 'HG-2 & H-07', testId: 'horo-tab-hg2' },
      ],
      (tab) => callbacks.onSelectTab(tab),
      'Horology Workbench Tabs',
    );

    const bindLen = (input: HTMLInputElement, setMm: (mm: number) => void): void =>
      bindDisplayLengthInput(input, () => this.#displayUnit, setMm);

    // ===== TAB 1: GEARS & BLANKS =====
    this.#partKindSelect = createCatalogSelectField<HorologyPartSelectKind>({
      testId: 'horo-part-kind',
      ariaLabel: 'Horology Part Generator',
      catalogKey: 'horo-part-kind',
      defaultValue: 'watch-wheel',
      onChange: (kind) => {
        const isChrono = kind === 'chronometry-bench';
        this.#chronoControlsEl.hidden = !isChrono;
        this.#chronoControlsEl.style.display = isChrono ? '' : 'none';
        if (isChrono) {
          this.#classicalBadgeEl.hidden = true;
          this.#buildPartBtn.disabled = true;
          return;
        }
        const d = getHorologyPartDefaults(kind);
        this.#moduleMm = d.moduleMm;
        this.#thicknessMm = d.thicknessMm;
        this.#moduleInput.value = formatDisplayLengthValue(this.#moduleMm, this.#displayUnit);
        this.#teethInput.value = String(d.teeth);
        this.#matingTeethInput.value = String(d.matingTeeth);
        this.#thicknessInput.value = formatDisplayLengthValue(this.#thicknessMm, this.#displayUnit);
        this.#spokesCheckbox.checked = d.spokesEnabled;
        const isWatchGear = kind === 'watch-wheel' || kind === 'watch-pinion';
        this.#classicalBadgeEl.hidden = !isWatchGear;
        this.#buildPartBtn.disabled = false;
      },
    });
    this.#toothModeSelect = createCatalogSelectField<WatchToothProfileMode>({
      testId: 'horo-tooth-mode',
      ariaLabel: 'Watch Tooth Mode',
      catalogKey: 'horo-tooth-mode',
      defaultValue: 'epicycloid',
    });
    const makeNumInput = (testId: string, ariaLabel: string, value: number, step: string) =>
      createNumberField({ testId, ariaLabel, value, step, className: 'studio-input mach-num-sm' });
    this.#moduleInput = makeNumInput('horo-module', 'Module', 0.05, '0.01');
    this.#teethInput = makeNumInput('horo-teeth', 'Teeth Count', 60, '1');
    this.#matingTeethInput = makeNumInput('horo-mating-teeth', 'Mating Teeth', 10, '1');
    this.#thicknessInput = makeNumInput('horo-thickness', 'Thickness', 0.22, '0.05');
    bindLen(this.#moduleInput, (mm) => { this.#moduleMm = mm; });
    bindLen(this.#thicknessInput, (mm) => { this.#thicknessMm = mm; });

    this.#moduleLbl = createMachFieldLabel('Mod (mm)', this.#moduleInput);
    this.#thicknessLbl = createMachFieldLabel('Thick (mm)', this.#thicknessInput);

    this.#spokesCheckbox = createEl('input', { testId: 'horo-spokes-checkbox', attrs: { type: 'checkbox' } });
    this.#spokesCheckbox.checked = true;

    this.#classicalBadgeEl = createHintText(CLASSICAL_REFERENCE_BADGE_TEXT, 'studio-badge-warn', 'horo-classical-badge');

    this.#buildPartBtn = createActionButton(
      'Build Part',
      'horo-build-part-btn',
      () => {
        if (this.#partKindSelect.value === 'chronometry-bench') return;
        callbacks.onBuildPart({
          kind: this.#partKindSelect.value as HorologyPartKind,
          toothMode: this.#toothModeSelect.value as WatchToothProfileMode,
          moduleMm: this.#moduleMm,
          teeth: Number(this.#teethInput.value),
          matingTeeth: Number(this.#matingTeethInput.value),
          thicknessMm: this.#thicknessMm,
          spokesEnabled: this.#spokesCheckbox.checked,
        });
      },
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#clearPreviewBtn = createActionButton('Clear 3D', 'horo-clear-btn', () => callbacks.onClearPreview());
    this.#exportStepBtn = createActionButton('Export AP242 STEP', 'horo-export-step-btn', () => callbacks.onExportStep(), 'studio-btn studio-input-grow');

    this.#partStatusEl = createStatusLine('horo-part-status', 'Select a generator and click Build Part (horology profile 5e-4 mm).');
    this.#vdaReadoutEl = createStatusLine('horo-vda-readout', 'H-06 VDA 4955 (<0.020 mm): waiting for B-Rep build.');
    this.#stepExportStatusEl = createHintText('', 'studio-hint-text', 'horo-step-export-status');

    // Contextual Chronometry Bench controls ([hidden] by default -> 0.0000% drift on 01..27)
    const applyChronoPreset = (id: CaliberChronometryPresetId): void => {
      const [dbMm, poise, beat, lift] = CHRONO_PRESET_UI_DEFAULTS[id];
      this.#chronoBarrelIdMm = dbMm;
      this.#chronoBarrelIdInput.value = formatDisplayLengthValue(dbMm, this.#displayUnit);
      this.#chronoAlloySelect.value = id === 'pocket-21k6' ? 'elgiloy' : 'nivaflex-45-5';
      this.#chronoHairspringSelect.value = 'phillips-overcoil';
      this.#chronoPoiseInput.value = String(poise);
      this.#chronoBeatErrInput.value = String(beat);
      this.#chronoLiftAngleInput.value = String(lift);
    };
    this.#chronoPresetSelect = createCatalogSelectField<CaliberChronometryPresetId>({
      testId: 'horo-chrono-preset',
      ariaLabel: 'Caliber Chronometry Preset',
      catalogKey: 'horo-chrono-preset',
      defaultValue: 'hg3-18k',
      onChange: applyChronoPreset,
    });
    this.#chronoAlloySelect = createCatalogSelectField<MainspringAlloyId>({
      testId: 'horo-chrono-alloy',
      ariaLabel: 'Mainspring Alloy',
      catalogKey: 'horo-chrono-alloy',
      defaultValue: 'nivaflex-45-5',
    });
    this.#chronoHairspringSelect = createCatalogSelectField<HairspringCurveKind>({
      testId: 'horo-chrono-hairspring',
      ariaLabel: 'Hairspring Terminal Curve',
      catalogKey: 'horo-chrono-hairspring',
      defaultValue: 'phillips-overcoil',
    });
    this.#chronoBarrelIdInput = makeNumInput('horo-chrono-barrel-id', 'Barrel Internal Diameter', 15.0, '0.1');
    this.#chronoPoiseInput = makeNumInput('horo-chrono-poise-um', 'Balance Poise Error (µm)', 0.25, '0.05');
    this.#chronoBeatErrInput = makeNumInput('horo-chrono-beat-error-ms', 'Timegrapher Beat Error (ms)', 0.2, '0.05');
    this.#chronoLiftAngleInput = makeNumInput('horo-chrono-lift-angle-deg', 'Balance Lift Angle (°)', 50, '1');
    bindLen(this.#chronoBarrelIdInput, (mm) => { this.#chronoBarrelIdMm = mm; });
    this.#chronoBarrelIdLbl = createMachFieldLabel('Barrel Ø (mm)', this.#chronoBarrelIdInput);
    this.#evalChronoBtn = createActionButton(
      'Evaluate Chronometry & COSC',
      'horo-eval-chronometry-btn',
      () => callbacks.onEvaluateFits({ ...this.#collectFitsParams(), chronometry: this.#collectChronometryParams() }),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#chronoStatusEl = createStatusLine('horo-chrono-status', 'Select a caliber preset and click Evaluate Chronometry & COSC.');
    this.#chronoSheetPreEl = createEl('pre', { className: 'horo-sheet-pre', text: '', testId: 'horo-chrono-sheet-preview' });
    this.#chronoSheetPreEl.hidden = true;
    this.#chronoControlsEl = createFieldGroup(
      'mach-pane',
      'horo-chronometry-controls',
      createPanelSection(
        'CHRONOMETRY, MAINSPRING & ISO 3159 BENCH',
        createStudioRow(this.#chronoPresetSelect, this.#chronoAlloySelect),
        createStudioRow(this.#chronoHairspringSelect),
        createDivRow(
          'mach-param-grid',
          this.#chronoBarrelIdLbl,
          createMachFieldLabel('Poise (µm)', this.#chronoPoiseInput),
          createMachFieldLabel('Beat (ms)', this.#chronoBeatErrInput),
          createMachFieldLabel('Lift (°)', this.#chronoLiftAngleInput),
        ),
        createStudioRow(this.#evalChronoBtn),
        this.#chronoStatusEl,
        this.#chronoSheetPreEl,
      ),
    );
    this.#chronoControlsEl.hidden = true;
    this.#chronoControlsEl.style.display = 'none';

    this.#gearsPane = createFieldGroup(
      'mach-pane',
      'horo-gears-pane',
      createPanelSection(
        'HOROLOGY GEAR & BLANK GENERATOR',
        createStudioRow(this.#partKindSelect, this.#toothModeSelect),
        this.#classicalBadgeEl,
        createDivRow(
          'mach-param-grid',
          this.#moduleLbl,
          createMachFieldLabel('Teeth Z', this.#teethInput),
          createMachFieldLabel('Mate Z', this.#matingTeethInput),
          this.#thicknessLbl,
        ),
        createStudioRow(createMachCheckLabel(this.#spokesCheckbox, '5 Crossing Spokes'), this.#buildPartBtn, this.#clearPreviewBtn),
        this.#partStatusEl,
      ),
      this.#chronoControlsEl,
      createPanelSection(
        'H-06 VDA 4955 & AP242 STEP EXPORT',
        this.#vdaReadoutEl,
        createStudioRow(this.#exportStepBtn),
        this.#stepExportStatusEl,
      ),
    );

    // ===== TAB 2: JEWELS & FITS =====
    this.#jewelOdInput = makeNumInput('horo-jewel-od', 'Jewel OD', 1.2, '0.05');
    this.#jewelBoreInput = makeNumInput('horo-jewel-bore', 'Jewel Bore', 0.16, '0.01');
    this.#jewelPivotInput = makeNumInput('horo-jewel-pivot', 'Pivot Diameter', 0.15, '0.01');
    this.#jewelInterfInput = makeNumInput('horo-jewel-interference', 'Press-Fit Interference', 0.01, '0.002');
    this.#isoNominalInput = makeNumInput('horo-iso-nominal', 'ISO 286 Nominal Diameter', 8, '1');
    bindLen(this.#jewelOdInput, (mm) => { this.#jewelOdMm = mm; });
    bindLen(this.#jewelBoreInput, (mm) => { this.#jewelBoreMm = mm; });
    bindLen(this.#jewelPivotInput, (mm) => { this.#jewelPivotMm = mm; });
    bindLen(this.#jewelInterfInput, (mm) => { this.#jewelInterfMm = mm; });
    bindLen(this.#isoNominalInput, (mm) => { this.#isoNominalMm = mm; });

    this.#jewelOdLbl = createMachFieldLabel('Jewel OD', this.#jewelOdInput);
    this.#jewelBoreLbl = createMachFieldLabel('Bore (mm)', this.#jewelBoreInput);
    this.#jewelPivotLbl = createMachFieldLabel('Pivot (mm)', this.#jewelPivotInput);
    this.#jewelInterfLbl = createMachFieldLabel('Interf.', this.#jewelInterfInput);
    this.#isoNominalLbl = createBadge('ISO Ø', 'studio-hint-text');

    this.#isoFitSelect = createCatalogSelectField<string>({ testId: 'horo-iso-fit', ariaLabel: 'ISO 286 Hole/Shaft Fit', catalogKey: 'horo-iso-fit', defaultValue: 'H7/g6' });
    // Catalog-backed options preserve ISO housing zones ('JS7'/'K7'/'M7') and micro-screw designations ('S0.8'/'M0.6')
    this.#housingZoneSelect = createCatalogSelectField<BearingHousingHoleZone>({ testId: 'horo-bearing-zone', ariaLabel: 'Bearing Housing Zone', catalogKey: 'horo-bearing-zone', defaultValue: 'JS7' });
    this.#screwSelect = createCatalogSelectField<MicroScrewDesignation>({ testId: 'horo-screw-designation', ariaLabel: 'Micro-Screw Designation', catalogKey: 'horo-screw-designation', defaultValue: 'S0.8' });
    this.#screwSelect.value = 'S0.8';

    this.#pinFaultCheckbox = createEl('input', { testId: 'horo-pin-fault-checkbox', attrs: { type: 'checkbox' } });

    this.#evalFitsBtn = createActionButton('Evaluate Fits & Stack-Up', 'horo-eval-fits-btn', () => callbacks.onEvaluateFits(this.#collectFitsParams()), 'studio-btn studio-btn-accent studio-input-grow');
    this.#previewJewelBtn = createActionButton('3D Jewel', 'horo-preview-jewel-btn', () =>
      callbacks.onBuildPart({
        kind: 'friction-jewel',
        moduleMm: 0.05,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: 0.3,
        jewelOdMm: this.#jewelOdMm,
        jewelHoleMm: this.#jewelBoreMm,
        jewelPivotMm: this.#jewelPivotMm,
        jewelThicknessMm: 0.3,
      }),
    );
    this.#previewScrewBtn = createActionButton('3D Screw', 'horo-preview-screw-btn', () =>
      callbacks.onBuildPart({
        kind: 'micro-screw',
        moduleMm: 0.05,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: 1.8,
        screwDesignation: this.#screwSelect.value as MicroScrewDesignation,
        screwLengthMm: 1.8,
      }),
    );

    this.#jewelFitStatusEl = createStatusLine('horo-jewel-fit-status', 'Click Evaluate Fits & Stack-Up for press-fit, sideshake & endshake H-04.');
    this.#isoStatusEl = createStatusLine('horo-iso-status', 'ISO 286 hole/shaft & bearing housing limits pending evaluation.');
    this.#screwStatusEl = createStatusLine('horo-screw-status', 'S0.3–S2.0 / M0.6–M2.0 nominal envelope pending evaluation.');
    this.#pinStatusEl = createStatusLine('horo-pin-status', '180° asymmetric bridge steady-pin validator pending evaluation.');

    this.#jewelsPane = createFieldGroup(
      'mach-pane',
      'horo-jewels-pane',
      createPanelSection(
        'FRICTION JEWELS, ISO 286 & MICRO-FASTENERS',
        createHintText(HOROLOGY_REFERENCE_DEFAULT_BADGE_TEXT, 'studio-badge-warn', 'horo-ref-default-badge'),
        createDivRow('mach-param-grid', this.#jewelOdLbl, this.#jewelBoreLbl, this.#jewelPivotLbl, this.#jewelInterfLbl),
        createStudioRow(this.#isoNominalLbl, this.#isoNominalInput, this.#isoFitSelect, this.#housingZoneSelect),
        createStudioRow(this.#screwSelect, createMachCheckLabel(this.#pinFaultCheckbox, 'Symmetric Pin Fault')),
        createStudioRow(this.#evalFitsBtn, this.#previewJewelBtn, this.#previewScrewBtn),
      ),
      createPanelSection(
        'H-04 / H-05 FIT & STEADY-PIN DIAGNOSTICS',
        this.#jewelFitStatusEl,
        this.#isoStatusEl,
        this.#screwStatusEl,
        this.#pinStatusEl,
      ),
    );
    this.#jewelsPane.hidden = true;

    // ===== TAB 3: HG-2 PAIR & H-07 HANDOFF =====
    this.#hg2BuildBtn = createActionButton('Build HG-2 Pair (60T × 10T, m = 0.05 mm)', 'horo-hg2-build-btn', () => callbacks.onBuildHg2Pair(), 'studio-btn studio-btn-accent studio-input-grow');
    this.#hg2ClearBtn = createActionButton('Clear', 'horo-hg2-clear-btn', () => callbacks.onClearPreview());
    this.#hg2MeshBtn = createActionButton('Run 12-Step Mesh Check', 'horo-hg2-mesh-btn', () => callbacks.onRunHg2MeshCycle(), 'studio-btn studio-input-grow');
    this.#hg2ExportBtn = createActionButton('Export HG-2 AP242 + H-07 Handoff', 'horo-hg2-export-btn', () => callbacks.onExportHg2Handoff(), 'studio-btn studio-btn-accent studio-input-grow');

    this.#hg2StatusEl = createStatusLine('horo-hg2-status', 'One-click m=0.05 mm spoked 60T wheel + 10T pinion + arbors + ruby jewels + plates.');
    this.#hg2VdaStatusEl = createStatusLine('horo-hg2-vda-status', 'H-06 VDA 4955 (<0.020 mm): build HG-2 pair to inspect.');
    this.#hg2MeshStatusEl = createStatusLine('horo-hg2-mesh-status', '12-step direct Common(fuzzy=0) mesh verification pending.');
    this.#hg2H07BadgeEl = createHintText('H-07 DECLARED-GAP Turning Handoff · Ready', 'horo-ok-badge', 'horo-hg2-h07-badge');
    this.#hg2HandoffStatusEl = createStatusLine('horo-hg2-handoff-status', 'Exports AP242 XCAF STEP + H-07 turning setup sheet (0 G-code tokens).');
    this.#hg2SheetPreviewEl = createEl('pre', { className: 'horo-sheet-pre', text: '', testId: 'horo-hg2-sheet-preview' });
    this.#hg2SheetPreviewEl.hidden = true;

    this.#hg2Pane = createFieldGroup(
      'mach-pane',
      'horo-hg2-pane',
      createPanelSection(
        'HG-2 WATCH GEAR PAIR MICRO-ASSEMBLY',
        createHintText(CLASSICAL_REFERENCE_BADGE_TEXT, 'studio-badge-warn', 'horo-hg2-ref-badge'),
        createStudioRow(this.#hg2BuildBtn, this.#hg2ClearBtn),
        this.#hg2StatusEl,
        this.#hg2VdaStatusEl,
        createStudioRow(this.#hg2MeshBtn),
        this.#hg2MeshStatusEl,
      ),
      createPanelSection(
        'AP242 XCAF STEP & H-07 TURNING HANDOFF',
        createStudioRow(this.#hg2ExportBtn),
        this.#hg2H07BadgeEl,
        this.#hg2HandoffStatusEl,
        this.#hg2SheetPreviewEl,
      ),
    );
    this.#hg2Pane.hidden = true;

    const body = createDivRow('studio-drawer-body', this.#errorEl, this.#gearsPane, this.#jewelsPane, this.#hg2Pane);

    this.element = createEl(
      'section',
      {
        className: 'studio-drawer mach-panel horo-panel',
        testId: 'horology-panel',
        attrs: { 'aria-label': 'Horology Workbench Panel' },
      },
      header,
      this.#tabStrip.container,
      body,
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  #applyDisplayUnit(nextUnit: DisplayUnit): void {
    this.#displayUnit = nextUnit;
    const s = displayUnitSuffix(nextUnit);
    const isMm = nextUnit === 'mm';
    const lbls: readonly [HTMLLabelElement, string][] = [
      [this.#moduleLbl, `Mod (${s})`],
      [this.#thicknessLbl, `Thick (${s})`],
      [this.#chronoBarrelIdLbl, `Barrel Ø (${s})`],
      [this.#jewelOdLbl, isMm ? 'Jewel OD' : `Jewel OD (${s})`],
      [this.#jewelBoreLbl, `Bore (${s})`],
      [this.#jewelPivotLbl, `Pivot (${s})`],
      [this.#jewelInterfLbl, isMm ? 'Interf.' : `Interf. (${s})`],
    ];
    for (const [el, txt] of lbls) el.firstChild!.textContent = txt;
    this.#isoNominalLbl.textContent = isMm ? 'ISO Ø' : `ISO Ø (${s})`;

    syncDisplayLengthFields(nextUnit, [
      [this.#moduleInput, '0.01', this.#moduleMm],
      [this.#thicknessInput, '0.05', this.#thicknessMm],
      [this.#chronoBarrelIdInput, '0.1', this.#chronoBarrelIdMm],
      [this.#jewelOdInput, '0.05', this.#jewelOdMm],
      [this.#jewelBoreInput, '0.01', this.#jewelBoreMm],
      [this.#jewelPivotInput, '0.01', this.#jewelPivotMm],
      [this.#jewelInterfInput, '0.002', this.#jewelInterfMm],
      [this.#isoNominalInput, '1', this.#isoNominalMm],
    ]);
  }

  #collectChronometryParams(): HorologyChronometryRequestParams {
    return {
      enabled: true,
      presetId: this.#chronoPresetSelect.value as CaliberChronometryPresetId,
      alloyId: this.#chronoAlloySelect.value as MainspringAlloyId,
      hairspringCurveKind: this.#chronoHairspringSelect.value as HairspringCurveKind,
      barrelInternalDiameterMm: this.#chronoBarrelIdMm,
      poiseErrorUm: Number(this.#chronoPoiseInput.value),
      beatErrorMs: Number(this.#chronoBeatErrInput.value),
      balanceLiftAngleDeg: Number(this.#chronoLiftAngleInput.value),
    };
  }

  #collectFitsParams(): HorologyFitsRequestParams {
    return {
      jewelOdMm: this.#jewelOdMm,
      jewelHoleMm: this.#jewelBoreMm,
      pivotDiameterMm: this.#jewelPivotMm,
      pressFitInterferenceMm: this.#jewelInterfMm,
      isoNominalMm: this.#isoNominalMm,
      isoFitDesignation: this.#isoFitSelect.value,
      bearingHousingZone: this.#housingZoneSelect.value as BearingHousingHoleZone,
      screwDesignation: this.#screwSelect.value as MicroScrewDesignation,
      symmetricPinFaultDemo: this.#pinFaultCheckbox.checked,
    };
  }

  render(st: HorologyRuntimeState, displayUnit?: DisplayUnit): void {
    const nextUnit = displayUnit ?? st.displayUnit ?? 'mm';
    if (nextUnit !== this.#displayUnit) {
      this.#applyDisplayUnit(nextUnit);
    }

    this.element.hidden = !st.open;
    if (!st.open) return;

    this.#tabStrip.setActive(st.activeTab);
    this.#gearsPane.hidden = st.activeTab !== 'gears';
    this.#jewelsPane.hidden = st.activeTab !== 'jewels';
    this.#hg2Pane.hidden = st.activeTab !== 'hg2';

    if (st.error !== null) {
      this.#errorEl.hidden = false;
      this.#errorEl.textContent = st.error;
    } else {
      this.#errorEl.hidden = true;
      this.#errorEl.textContent = '';
    }

    const isChrono = this.#partKindSelect.value === 'chronometry-bench';
    const hasPreview = st.partPreview !== null || st.hg2Pair !== null;
    this.#buildPartBtn.disabled = st.busy || isChrono;
    this.#evalChronoBtn.disabled = st.busy;
    this.#clearPreviewBtn.disabled = st.busy || !hasPreview;
    this.#exportStepBtn.disabled = st.busy || !hasPreview;
    this.#evalFitsBtn.disabled = st.busy;
    this.#previewJewelBtn.disabled = st.busy;
    this.#previewScrewBtn.disabled = st.busy;
    this.#hg2BuildBtn.disabled = st.busy;
    this.#hg2ClearBtn.disabled = st.busy || !hasPreview;
    this.#hg2MeshBtn.disabled = st.busy || st.hg2Pair === null;
    this.#hg2ExportBtn.disabled = st.busy || st.hg2Pair === null;

    // Tab 1 readouts
    if (st.partPreview !== null) {
      const p = st.partPreview;
      this.#classicalBadgeEl.hidden = isChrono || p.normativelyVerified;
      this.#classicalBadgeEl.textContent =
        p.provenance === 'classical-reference' ? CLASSICAL_REFERENCE_BADGE_TEXT : p.provenanceNote;
      this.#partStatusEl.dataset['state'] = p.isValid ? 'valid' : 'invalid';
      this.#partStatusEl.dataset['deflectionMm'] = String(p.linearDeflectionMm);
      this.#partStatusEl.dataset['provenance'] = p.provenance;
      this.#partStatusEl.textContent =
        `${p.title} · ${String(p.triangleCount)} tris (defl ${p.linearDeflectionMm.toExponential(1)} mm) · maxTol ${p.maxToleranceMm.toExponential(1)} mm` +
        (p.depthingSummary !== null ? ` · ${p.depthingSummary}` : '');
      this.#vdaReadoutEl.dataset['subEdges'] = String(p.vda4955.subThresholdEdgeCount);
      this.#vdaReadoutEl.dataset['subFaces'] = String(p.vda4955.subThresholdFaceCount);
      this.#vdaReadoutEl.dataset['hasWarnings'] = String(p.vda4955.hasWarnings);
      this.#vdaReadoutEl.textContent = formatHorologyVdaSummary(p.vda4955);
    } else {
      this.#partStatusEl.dataset['state'] = 'idle';
      delete this.#vdaReadoutEl.dataset['subEdges'];
    }

    if (st.lastStepExport !== null) {
      this.#stepExportStatusEl.dataset['stepBytes'] = String(st.lastStepExport.bytes);
      this.#stepExportStatusEl.textContent = `Exported ${st.lastStepExport.filename} (${formatByteCount(st.lastStepExport.bytes)}, ${st.lastStepExport.schema})`;
    } else {
      delete this.#stepExportStatusEl.dataset['stepBytes'];
      this.#stepExportStatusEl.textContent = '';
    }

    // Tab 2 readouts
    if (st.fitsResult !== null) {
      const f = st.fitsResult;
      const j = f.jewel;
      const sideCpk = j.sideshakeCpk !== null ? j.sideshakeCpk.toFixed(2) : 'n/a';
      const endCpk = j.endshakeCpk !== null ? j.endshakeCpk.toFixed(2) : 'n/a';
      this.#jewelFitStatusEl.dataset['state'] = j.allWithinSpecRss ? 'pass' : 'warn';
      this.#jewelFitStatusEl.dataset['sourceTag'] = j.sourceTag;
      this.#jewelFitStatusEl.dataset['withinSpecRss'] = String(j.allWithinSpecRss);
      this.#jewelFitStatusEl.dataset['withinSpecWc'] = String(j.allWithinSpecWorstCase);
      this.#jewelFitStatusEl.textContent =
        `[${j.sourceTag}] Ream Ø${j.reamedHoleMm.toFixed(3)} mm (${j.interferenceUm.toFixed(1)} µm press) · ` +
        `Sideshake ${j.sideshakeNominalUm.toFixed(1)} µm WC[${j.sideshakeWcMinUm.toFixed(1)},${j.sideshakeWcMaxUm.toFixed(1)}] RSS[${j.sideshakeRssMinUm.toFixed(1)},${j.sideshakeRssMaxUm.toFixed(1)}] Cpk=${sideCpk} · ` +
        `Endshake ${j.endshakeNominalUm.toFixed(1)} µm Cpk=${endCpk} · 3D Stack ${(f.stack3D.nominalMm * 1e3).toFixed(1)} µm (${j.allWithinSpecRss ? 'PASS' : 'WARN'})`;

      const iso = f.iso286;
      const h = f.bearingHousing;
      this.#isoStatusEl.dataset['fit'] = iso.designation;
      this.#isoStatusEl.dataset['housingZone'] = h.zone;
      this.#isoStatusEl.textContent =
        `ISO 286 Ø${iso.nominalDiameterMm} ${iso.designation} (${iso.classification}): clr [${iso.minClearanceUm.toFixed(1)}, ${iso.maxClearanceUm.toFixed(1)}] µm · ` +
        `Housing ${h.zone}: [${h.lowerDeviationUm >= 0 ? '+' : ''}${h.lowerDeviationUm.toFixed(1)}, ${h.upperDeviationUm >= 0 ? '+' : ''}${h.upperDeviationUm.toFixed(1)}] µm`;

      const s = f.screw;
      this.#screwStatusEl.dataset['designation'] = s.designation;
      this.#screwStatusEl.dataset['sourceTag'] = s.sourceTag;
      this.#screwStatusEl.textContent =
        `${s.designation} [${s.sourceTag}]: Ø${s.majorDiameterMm.toFixed(2)}×P${s.pitchMm.toFixed(3)} · head Ø${s.headDiameterMm.toFixed(2)} · tap Ø${s.tapDrillMm.toFixed(2)} · clr Ø${s.clearanceHoleMm.toFixed(2)} mm`;

      const p = f.steadyPins;
      this.#pinStatusEl.dataset['valid'] = String(p.valid);
      this.#pinStatusEl.dataset['symmetric'] = String(p.is180DegSymmetric);
      this.#pinStatusEl.className = p.valid ? 'studio-status-line' : 'studio-alert';
      this.#pinStatusEl.textContent = p.valid
        ? `Steady Pins (${String(p.pinCount)}): ASYMMETRIC FOOLPROOF PASS · dist ${p.minCenterDistanceMm?.toFixed(2) ?? 'n/a'} mm`
        : `Steady Pins FAIL (180° symmetric=${String(p.is180DegSymmetric)}): ${p.errors.join(' | ')}`;

      if (f.chronometry !== undefined) {
        const c = f.chronometry;
        this.#chronoStatusEl.dataset['state'] = c.allPassed ? 'pass' : 'fail';
        this.#chronoStatusEl.dataset['coscPass'] = String(c.coscAllPassed);
        this.#chronoStatusEl.dataset['beatSeverity'] = c.beatErrorSeverity;
        this.#chronoStatusEl.dataset['vph'] = String(Math.round(c.beatRateVph));
        this.#chronoStatusEl.dataset['reserveHours'] = c.effectivePowerReserveHours.toFixed(2);
        this.#chronoStatusEl.dataset['poiseNullDeg'] = c.poiseNullAmplitudeDeg.toFixed(2);
        this.#chronoStatusEl.className = c.allPassed ? 'studio-status-line' : 'studio-alert';
        this.#chronoStatusEl.textContent = formatChronometrySummary(c);
        this.#chronoSheetPreEl.hidden = false;
        this.#chronoSheetPreEl.textContent = c.timingSheetMarkdown;
      }
    } else {
      delete this.#jewelFitStatusEl.dataset['state'];
      delete this.#chronoStatusEl.dataset['state'];
      this.#chronoSheetPreEl.hidden = true;
    }

    // Tab 3 readouts
    if (st.hg2Pair !== null) {
      const hg2 = st.hg2Pair;
      this.#hg2StatusEl.dataset['state'] = 'valid';
      this.#hg2StatusEl.dataset['instances'] = String(hg2.totalInstances);
      this.#hg2StatusEl.dataset['deflectionMm'] = String(hg2.linearDeflectionMm);
      this.#hg2StatusEl.textContent =
        `${hg2.depthingSummary} · ${String(hg2.totalInstances)} instances (${String(hg2.totalTriangles)} tris, defl ${hg2.linearDeflectionMm.toExponential(1)} mm) · ${hg2.wheelJewelSummary}`;
      this.#hg2VdaStatusEl.dataset['subEdges'] = String(hg2.vda4955.subThresholdEdgeCount);
      this.#hg2VdaStatusEl.dataset['subFaces'] = String(hg2.vda4955.subThresholdFaceCount);
      this.#hg2VdaStatusEl.textContent = formatHorologyVdaSummary(hg2.vda4955);
    } else {
      this.#hg2StatusEl.dataset['state'] = 'idle';
      delete this.#hg2VdaStatusEl.dataset['subEdges'];
    }

    if (st.hg2MeshResult !== null) {
      const m = st.hg2MeshResult;
      this.#hg2MeshStatusEl.dataset['passed'] = String(m.passed);
      this.#hg2MeshStatusEl.dataset['overlapMm3'] = String(m.maxOverlapVolumeMm3);
      this.#hg2MeshStatusEl.dataset['interferenceSteps'] = String(m.interferenceStepCount);
      this.#hg2MeshStatusEl.dataset['steps'] = String(m.steps);
      this.#hg2MeshStatusEl.textContent = formatHg2MeshSummary(m);
    } else {
      delete this.#hg2MeshStatusEl.dataset['passed'];
    }

    if (st.lastHg2Handoff !== null) {
      const h = st.lastHg2Handoff;
      this.#hg2H07BadgeEl.dataset['forbiddenTokens'] = String(h.forbiddenTokenCount);
      this.#hg2H07BadgeEl.textContent = `H-07 DECLARED-GAP Turning Handoff · ${String(h.forbiddenTokenCount)} forbidden G-code tokens`;
      this.#hg2HandoffStatusEl.dataset['state'] = 'valid';
      this.#hg2HandoffStatusEl.dataset['stepBytes'] = String(h.stepBytes);
      this.#hg2HandoffStatusEl.dataset['forbiddenTokens'] = String(h.forbiddenTokenCount);
      this.#hg2HandoffStatusEl.textContent = `${h.summary} · ${h.bundleFilename} (${formatByteCount(h.bundleBytes)})`;
      this.#hg2SheetPreviewEl.hidden = false;
      this.#hg2SheetPreviewEl.textContent = h.setupSheetMarkdown.split('\n').slice(0, 14).join('\n');
    } else {
      delete this.#hg2H07BadgeEl.dataset['forbiddenTokens'];
      delete this.#hg2HandoffStatusEl.dataset['state'];
      this.#hg2SheetPreviewEl.hidden = true;
    }
  }
}
