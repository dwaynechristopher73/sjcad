/**
 * Hidden-by-default 3-tab Horology Workbench Panel (`W7-UI-HOROLOGY`):
 *  1. `Gears & Blanks (M6.1)` — Watch wheel/pinion, involute gears, barrel, arbor, mainplate + H-06 VDA 4955 + AP242 STEP
 *  2. `Jewels & Fits (M6.2)` — Friction-jewel press-fit/sideshake/endshake H-04, ISO 286 + JS7/K7/M7, S/M micro-screws, steady-pin validator
 *  3. `HG-2 Pair & H-07 Handoff` — Lean m=0.05 mm 60T×10T pair + arbors + ruby jewels + plates, 12-step mesh check, AP242 + H-07 DECLARED-GAP handoff
 *
 * Strictly zero runtime imports from `@sjcad/*` (`P-18` Single-Side Worker Import Guard).
 */

import type {
  BearingHousingHoleZone,
  MicroScrewDesignation,
  WatchToothProfileMode,
} from '@sjcad/horology';
import { createEl } from './dom.js';
import {
  createDrawerHeader,
  createNumberField,
  createSelectField,
  createTabStrip,
  formatByteCount,
} from './panel-helpers.js';
import type {
  Hg2HandoffExportPayload,
  Hg2MeshCyclePayload,
  Hg2PairPayload,
  HorologyFitsPayload,
  HorologyFitsRequestParams,
  HorologyPartKind,
  HorologyPartPayload,
  HorologyPartRequestParams,
  HorologyStepExportPayload,
  HorologyVda4955Summary,
} from '../worker/protocol.js';

export type HorologyTab = 'gears' | 'jewels' | 'hg2';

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

const SCREW_OPTIONS: readonly { readonly value: MicroScrewDesignation; readonly label: string }[] = [
  { value: 'S0.3', label: 'S0.3 (Ø0.30)' },
  { value: 'S0.5', label: 'S0.5 (Ø0.50)' },
  { value: 'S0.8', label: 'S0.8 (Ø0.80)' },
  { value: 'S1.0', label: 'S1.0 (Ø1.00)' },
  { value: 'S1.2', label: 'S1.2 (Ø1.20)' },
  { value: 'S1.6', label: 'S1.6 (Ø1.60)' },
  { value: 'S2.0', label: 'S2.0 (Ø2.00)' },
  { value: 'M0.6', label: 'M0.6 (ISO)' },
  { value: 'M1.0', label: 'M1.0 (ISO)' },
  { value: 'M1.4', label: 'M1.4 (ISO)' },
  { value: 'M2.0', label: 'M2.0 (ISO)' },
];

export class HorologyPanel {
  readonly element: HTMLElement;
  readonly #errorEl: HTMLDivElement;
  readonly #tabStrip: ReturnType<typeof createTabStrip<HorologyTab>>;
  readonly #gearsPane: HTMLDivElement;
  readonly #jewelsPane: HTMLDivElement;
  readonly #hg2Pane: HTMLDivElement;

  // Tab 1: Gears & Blanks (M6.1)
  readonly #partKindSelect: HTMLSelectElement;
  readonly #toothModeSelect: HTMLSelectElement;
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

  // Tab 2: Jewels & Fits (M6.2)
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

  constructor(callbacks: HorologyPanelCallbacks) {
    const header = createDrawerHeader(
      'HOROLOGY WORKBENCH (M6.1 / M6.2)',
      'horo-close-btn',
      'Close Horology Workbench (Esc)',
      () => callbacks.onClose(),
    );

    this.#errorEl = createEl('div', {
      className: 'studio-alert',
      testId: 'horo-error',
      attrs: { role: 'alert' },
    });
    this.#errorEl.hidden = true;

    this.#tabStrip = createTabStrip<HorologyTab>(
      [
        { id: 'gears', label: 'Gears & Blanks', testId: 'horo-tab-gears' },
        { id: 'jewels', label: 'Jewels & Fits', testId: 'horo-tab-jewels' },
        { id: 'hg2', label: 'HG-2 & H-07', testId: 'horo-tab-hg2' },
      ],
      (tab) => callbacks.onSelectTab(tab),
      'Horology Workbench Tabs',
    );

    // ===== TAB 1: GEARS & BLANKS (M6.1) =====
    this.#partKindSelect = createSelectField<HorologyPartKind>({
      testId: 'horo-part-kind',
      ariaLabel: 'Horology Part Generator',
      items: [
        { value: 'watch-wheel', label: 'Watch Wheel (M6.1)' },
        { value: 'watch-pinion', label: 'Watch Pinion (M6.1)' },
        { value: 'involute-spur', label: 'Involute Spur Gear' },
        { value: 'involute-helical', label: 'Involute Helical Gear' },
        { value: 'involute-internal', label: 'Involute Internal Ring' },
        { value: 'mainspring-barrel', label: 'Mainspring Barrel' },
        { value: 'stepped-arbor', label: 'Stepped Arbor' },
        { value: 'mainplate-blank', label: 'Mainplate Blank' },
      ],
      onChange: (kind) => {
        const d = getHorologyPartDefaults(kind);
        this.#moduleInput.value = String(d.moduleMm);
        this.#teethInput.value = String(d.teeth);
        this.#matingTeethInput.value = String(d.matingTeeth);
        this.#thicknessInput.value = String(d.thicknessMm);
        this.#spokesCheckbox.checked = d.spokesEnabled;
        const isWatchGear = kind === 'watch-wheel' || kind === 'watch-pinion';
        this.#classicalBadgeEl.hidden = !isWatchGear;
      },
    });
    this.#toothModeSelect = createSelectField<WatchToothProfileMode>({
      testId: 'horo-tooth-mode',
      ariaLabel: 'Watch Tooth Mode',
      items: [
        { value: 'epicycloid', label: 'Epicycloid (BSpline)' },
        { value: 'ogival', label: 'Ogival (Arc)' },
      ],
    });
    this.#moduleInput = createNumberField({
      testId: 'horo-module',
      ariaLabel: 'Module (mm)',
      value: 0.05,
      step: '0.01',
      className: 'studio-input mach-num-sm',
    });
    this.#teethInput = createNumberField({
      testId: 'horo-teeth',
      ariaLabel: 'Teeth Count',
      value: 60,
      step: '1',
      className: 'studio-input mach-num-sm',
    });
    this.#matingTeethInput = createNumberField({
      testId: 'horo-mating-teeth',
      ariaLabel: 'Mating Teeth',
      value: 10,
      step: '1',
      className: 'studio-input mach-num-sm',
    });
    this.#thicknessInput = createNumberField({
      testId: 'horo-thickness',
      ariaLabel: 'Thickness (mm)',
      value: 0.22,
      step: '0.05',
      className: 'studio-input mach-num-sm',
    });
    this.#spokesCheckbox = createEl('input', {
      testId: 'horo-spokes-checkbox',
      attrs: { type: 'checkbox' },
    });
    this.#spokesCheckbox.checked = true;

    this.#classicalBadgeEl = createEl('div', {
      className: 'studio-badge-warn',
      text: CLASSICAL_REFERENCE_BADGE_TEXT,
      testId: 'horo-classical-badge',
    });

    this.#buildPartBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Build Part',
      testId: 'horo-build-part-btn',
      attrs: { type: 'button' },
    });
    this.#buildPartBtn.addEventListener('click', () => {
      callbacks.onBuildPart({
        kind: this.#partKindSelect.value as HorologyPartKind,
        toothMode: this.#toothModeSelect.value as WatchToothProfileMode,
        moduleMm: Number(this.#moduleInput.value),
        teeth: Number(this.#teethInput.value),
        matingTeeth: Number(this.#matingTeethInput.value),
        thicknessMm: Number(this.#thicknessInput.value),
        spokesEnabled: this.#spokesCheckbox.checked,
      });
    });

    this.#clearPreviewBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Clear 3D',
      testId: 'horo-clear-btn',
      attrs: { type: 'button' },
    });
    this.#clearPreviewBtn.addEventListener('click', () => callbacks.onClearPreview());

    this.#exportStepBtn = createEl('button', {
      className: 'studio-btn studio-input-grow',
      text: 'Export AP242 STEP',
      testId: 'horo-export-step-btn',
      attrs: { type: 'button' },
    });
    this.#exportStepBtn.addEventListener('click', () => callbacks.onExportStep());

    this.#partStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Select a generator and click Build Part (horology profile 5e-4 mm).',
      testId: 'horo-part-status',
    });
    this.#vdaReadoutEl = createEl('div', {
      className: 'studio-status-line',
      text: 'H-06 VDA 4955 (<0.020 mm): waiting for B-Rep build.',
      testId: 'horo-vda-readout',
    });
    this.#stepExportStatusEl = createEl('div', {
      className: 'studio-hint-text',
      text: '',
      testId: 'horo-step-export-status',
    });

    this.#gearsPane = createEl(
      'div',
      { className: 'mach-pane', testId: 'horo-gears-pane' },
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'HOROLOGY GEAR & BLANK GENERATOR (M6.1)' }),
        createEl('div', { className: 'studio-row' }, this.#partKindSelect, this.#toothModeSelect),
        this.#classicalBadgeEl,
        createEl(
          'div',
          { className: 'mach-param-grid' },
          createEl('label', { className: 'mach-field-lbl', text: 'Mod (mm)' }, this.#moduleInput),
          createEl('label', { className: 'mach-field-lbl', text: 'Teeth Z' }, this.#teethInput),
          createEl('label', { className: 'mach-field-lbl', text: 'Mate Z' }, this.#matingTeethInput),
          createEl('label', { className: 'mach-field-lbl', text: 'Thick (mm)' }, this.#thicknessInput),
        ),
        createEl(
          'div',
          { className: 'studio-row' },
          createEl('label', { className: 'mach-check-label' }, this.#spokesCheckbox, '5 Crossing Spokes'),
          this.#buildPartBtn,
          this.#clearPreviewBtn,
        ),
        this.#partStatusEl,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'H-06 VDA 4955 & AP242 STEP EXPORT' }),
        this.#vdaReadoutEl,
        createEl('div', { className: 'studio-row' }, this.#exportStepBtn),
        this.#stepExportStatusEl,
      ),
    );

    // ===== TAB 2: JEWELS & FITS (M6.2) =====
    this.#jewelOdInput = createNumberField({
      testId: 'horo-jewel-od',
      ariaLabel: 'Jewel OD (mm)',
      value: 1.2,
      step: '0.05',
      className: 'studio-input mach-num-sm',
    });
    this.#jewelBoreInput = createNumberField({
      testId: 'horo-jewel-bore',
      ariaLabel: 'Jewel Bore (mm)',
      value: 0.16,
      step: '0.01',
      className: 'studio-input mach-num-sm',
    });
    this.#jewelPivotInput = createNumberField({
      testId: 'horo-jewel-pivot',
      ariaLabel: 'Pivot Diameter (mm)',
      value: 0.15,
      step: '0.01',
      className: 'studio-input mach-num-sm',
    });
    this.#jewelInterfInput = createNumberField({
      testId: 'horo-jewel-interference',
      ariaLabel: 'Press-Fit Interference (mm)',
      value: 0.01,
      step: '0.002',
      className: 'studio-input mach-num-sm',
    });

    this.#isoNominalInput = createNumberField({
      testId: 'horo-iso-nominal',
      ariaLabel: 'ISO 286 Nominal Diameter (mm)',
      value: 8,
      step: '1',
      className: 'studio-input mach-num-sm',
    });
    this.#isoFitSelect = createSelectField<string>({
      testId: 'horo-iso-fit',
      ariaLabel: 'ISO 286 Hole/Shaft Fit',
      items: [
        { value: 'H7/g6', label: 'H7/g6 (Sliding)' },
        { value: 'H7/f7', label: 'H7/f7 (Running)' },
        { value: 'H7/p6', label: 'H7/p6 (Press)' },
      ],
    });
    this.#housingZoneSelect = createSelectField<BearingHousingHoleZone>({
      testId: 'horo-bearing-zone',
      ariaLabel: 'Bearing Housing Zone',
      items: [
        { value: 'JS7', label: 'JS7 Housing' },
        { value: 'K7', label: 'K7 Housing' },
        { value: 'M7', label: 'M7 Housing' },
        { value: 'H7', label: 'H7 Housing' },
      ],
    });
    this.#screwSelect = createSelectField<MicroScrewDesignation>({
      testId: 'horo-screw-designation',
      ariaLabel: 'Micro-Screw Designation',
      items: SCREW_OPTIONS,
    });
    this.#screwSelect.value = 'S0.8';

    this.#pinFaultCheckbox = createEl('input', {
      testId: 'horo-pin-fault-checkbox',
      attrs: { type: 'checkbox' },
    });

    this.#evalFitsBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Evaluate Fits & Stack-Up',
      testId: 'horo-eval-fits-btn',
      attrs: { type: 'button' },
    });
    this.#evalFitsBtn.addEventListener('click', () => {
      callbacks.onEvaluateFits(this.#collectFitsParams());
    });

    this.#previewJewelBtn = createEl('button', {
      className: 'studio-btn',
      text: '3D Jewel',
      testId: 'horo-preview-jewel-btn',
      attrs: { type: 'button' },
    });
    this.#previewJewelBtn.addEventListener('click', () => {
      callbacks.onBuildPart({
        kind: 'friction-jewel',
        moduleMm: 0.05,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: 0.3,
        jewelOdMm: Number(this.#jewelOdInput.value),
        jewelHoleMm: Number(this.#jewelBoreInput.value),
        jewelPivotMm: Number(this.#jewelPivotInput.value),
        jewelThicknessMm: 0.3,
      });
    });

    this.#previewScrewBtn = createEl('button', {
      className: 'studio-btn',
      text: '3D Screw',
      testId: 'horo-preview-screw-btn',
      attrs: { type: 'button' },
    });
    this.#previewScrewBtn.addEventListener('click', () => {
      callbacks.onBuildPart({
        kind: 'micro-screw',
        moduleMm: 0.05,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: 1.8,
        screwDesignation: this.#screwSelect.value as MicroScrewDesignation,
        screwLengthMm: 1.8,
      });
    });

    this.#jewelFitStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Click Evaluate Fits & Stack-Up for press-fit, sideshake & endshake H-04.',
      testId: 'horo-jewel-fit-status',
    });
    this.#isoStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'ISO 286 hole/shaft & bearing housing limits pending evaluation.',
      testId: 'horo-iso-status',
    });
    this.#screwStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'S0.3–S2.0 / M0.6–M2.0 nominal envelope pending evaluation.',
      testId: 'horo-screw-status',
    });
    this.#pinStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: '180° asymmetric bridge steady-pin validator pending evaluation.',
      testId: 'horo-pin-status',
    });

    this.#jewelsPane = createEl(
      'div',
      { className: 'mach-pane', testId: 'horo-jewels-pane' },
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'FRICTION JEWELS, ISO 286 & MICRO-FASTENERS (M6.2)' }),
        createEl('div', {
          className: 'studio-badge-warn',
          text: HOROLOGY_REFERENCE_DEFAULT_BADGE_TEXT,
          testId: 'horo-ref-default-badge',
        }),
        createEl(
          'div',
          { className: 'mach-param-grid' },
          createEl('label', { className: 'mach-field-lbl', text: 'Jewel OD' }, this.#jewelOdInput),
          createEl('label', { className: 'mach-field-lbl', text: 'Bore (mm)' }, this.#jewelBoreInput),
          createEl('label', { className: 'mach-field-lbl', text: 'Pivot (mm)' }, this.#jewelPivotInput),
          createEl('label', { className: 'mach-field-lbl', text: 'Interf.' }, this.#jewelInterfInput),
        ),
        createEl(
          'div',
          { className: 'studio-row' },
          createEl('span', { className: 'studio-hint-text', text: 'ISO Ø' }),
          this.#isoNominalInput,
          this.#isoFitSelect,
          this.#housingZoneSelect,
        ),
        createEl(
          'div',
          { className: 'studio-row' },
          this.#screwSelect,
          createEl('label', { className: 'mach-check-label' }, this.#pinFaultCheckbox, 'Symmetric Pin Fault'),
        ),
        createEl(
          'div',
          { className: 'studio-row' },
          this.#evalFitsBtn,
          this.#previewJewelBtn,
          this.#previewScrewBtn,
        ),
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'H-04 / H-05 FIT & STEADY-PIN DIAGNOSTICS' }),
        this.#jewelFitStatusEl,
        this.#isoStatusEl,
        this.#screwStatusEl,
        this.#pinStatusEl,
      ),
    );
    this.#jewelsPane.hidden = true;

    // ===== TAB 3: HG-2 PAIR & H-07 HANDOFF =====
    this.#hg2BuildBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Build HG-2 Pair (60T × 10T, m = 0.05 mm)',
      testId: 'horo-hg2-build-btn',
      attrs: { type: 'button' },
    });
    this.#hg2BuildBtn.addEventListener('click', () => callbacks.onBuildHg2Pair());

    this.#hg2ClearBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Clear',
      testId: 'horo-hg2-clear-btn',
      attrs: { type: 'button' },
    });
    this.#hg2ClearBtn.addEventListener('click', () => callbacks.onClearPreview());

    this.#hg2MeshBtn = createEl('button', {
      className: 'studio-btn studio-input-grow',
      text: 'Run 12-Step Mesh Check',
      testId: 'horo-hg2-mesh-btn',
      attrs: { type: 'button' },
    });
    this.#hg2MeshBtn.addEventListener('click', () => callbacks.onRunHg2MeshCycle());

    this.#hg2ExportBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Export HG-2 AP242 + H-07 Handoff',
      testId: 'horo-hg2-export-btn',
      attrs: { type: 'button' },
    });
    this.#hg2ExportBtn.addEventListener('click', () => callbacks.onExportHg2Handoff());

    this.#hg2StatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'One-click m=0.05 mm spoked 60T wheel + 10T pinion + arbors + ruby jewels + plates.',
      testId: 'horo-hg2-status',
    });
    this.#hg2VdaStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'H-06 VDA 4955 (<0.020 mm): build HG-2 pair to inspect.',
      testId: 'horo-hg2-vda-status',
    });
    this.#hg2MeshStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: '12-step direct Common(fuzzy=0) mesh verification pending.',
      testId: 'horo-hg2-mesh-status',
    });
    this.#hg2H07BadgeEl = createEl('div', {
      className: 'horo-ok-badge',
      text: 'H-07 DECLARED-GAP Turning Handoff · Ready',
      testId: 'horo-hg2-h07-badge',
    });
    this.#hg2HandoffStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Exports AP242 XCAF STEP + H-07 turning setup sheet (0 G-code tokens).',
      testId: 'horo-hg2-handoff-status',
    });
    this.#hg2SheetPreviewEl = createEl('pre', {
      className: 'horo-sheet-pre',
      text: '',
      testId: 'horo-hg2-sheet-preview',
    });
    this.#hg2SheetPreviewEl.hidden = true;

    this.#hg2Pane = createEl(
      'div',
      { className: 'mach-pane', testId: 'horo-hg2-pane' },
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'HG-2 WATCH GEAR PAIR MICRO-ASSEMBLY' }),
        createEl('div', {
          className: 'studio-badge-warn',
          text: CLASSICAL_REFERENCE_BADGE_TEXT,
          testId: 'horo-hg2-ref-badge',
        }),
        createEl('div', { className: 'studio-row' }, this.#hg2BuildBtn, this.#hg2ClearBtn),
        this.#hg2StatusEl,
        this.#hg2VdaStatusEl,
        createEl('div', { className: 'studio-row' }, this.#hg2MeshBtn),
        this.#hg2MeshStatusEl,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'AP242 XCAF STEP & H-07 TURNING HANDOFF' }),
        createEl('div', { className: 'studio-row' }, this.#hg2ExportBtn),
        this.#hg2H07BadgeEl,
        this.#hg2HandoffStatusEl,
        this.#hg2SheetPreviewEl,
      ),
    );
    this.#hg2Pane.hidden = true;

    const body = createEl(
      'div',
      { className: 'studio-drawer-body' },
      this.#errorEl,
      this.#gearsPane,
      this.#jewelsPane,
      this.#hg2Pane,
    );

    this.element = createEl(
      'section',
      {
        className: 'studio-drawer mach-panel horo-panel',
        testId: 'horology-panel',
        attrs: { 'aria-label': 'M6.1 and M6.2 Horology Workbench Panel' },
      },
      header,
      this.#tabStrip.container,
      body,
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  #collectFitsParams(): HorologyFitsRequestParams {
    return {
      jewelOdMm: Number(this.#jewelOdInput.value),
      jewelHoleMm: Number(this.#jewelBoreInput.value),
      pivotDiameterMm: Number(this.#jewelPivotInput.value),
      pressFitInterferenceMm: Number(this.#jewelInterfInput.value),
      isoNominalMm: Number(this.#isoNominalInput.value),
      isoFitDesignation: this.#isoFitSelect.value,
      bearingHousingZone: this.#housingZoneSelect.value as BearingHousingHoleZone,
      screwDesignation: this.#screwSelect.value as MicroScrewDesignation,
      symmetricPinFaultDemo: this.#pinFaultCheckbox.checked,
    };
  }

  render(st: HorologyRuntimeState): void {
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

    const hasPreview = st.partPreview !== null || st.hg2Pair !== null;
    this.#buildPartBtn.disabled = st.busy;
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
      this.#classicalBadgeEl.hidden = p.normativelyVerified;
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
    } else {
      delete this.#jewelFitStatusEl.dataset['state'];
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
