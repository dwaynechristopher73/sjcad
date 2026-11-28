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
  MicroScrewDesignation,
  WatchToothProfileMode,
} from '@sjcad/horology';
import { fromCanonicalMm, toCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import { createEl } from './dom.js';
import {
  createActionButton,
  createDrawerHeader,
  createNumberField,
  createPanelSection,
  createSelectField,
  createStatusBanner,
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
  readonly displayUnit?: DisplayUnit | undefined;
}

function unitSuffix(u: DisplayUnit): string {
  return u === 'um' ? 'µm' : u;
}

function fmtUnitVal(mm: number, u: DisplayUnit): string {
  const dec = u === 'in' ? 4 : u === 'um' ? 1 : 4;
  return String(Number(fromCanonicalMm(mm, u).toFixed(dec)));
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

    const bindLen = (input: HTMLInputElement, setMm: (mm: number) => void): void => {
      const sync = (): void => {
        const raw = Number(input.value);
        setMm(input.value.trim().length > 0 && Number.isFinite(raw) ? toCanonicalMm(raw, this.#displayUnit) : Number.NaN);
      };
      input.addEventListener('input', sync);
      input.addEventListener('change', sync);
    };

    // ===== TAB 1: GEARS & BLANKS =====
    this.#partKindSelect = createSelectField<HorologyPartKind>({
      testId: 'horo-part-kind',
      ariaLabel: 'Horology Part Generator',
      items: [
        { value: 'watch-wheel', label: 'Watch Wheel' },
        { value: 'watch-pinion', label: 'Watch Pinion' },
        { value: 'involute-spur', label: 'Involute Spur Gear' },
        { value: 'involute-helical', label: 'Involute Helical Gear' },
        { value: 'involute-internal', label: 'Involute Internal Ring' },
        { value: 'mainspring-barrel', label: 'Mainspring Barrel' },
        { value: 'stepped-arbor', label: 'Stepped Arbor' },
        { value: 'mainplate-blank', label: 'Mainplate Blank' },
      ],
      onChange: (kind) => {
        const d = getHorologyPartDefaults(kind);
        this.#moduleMm = d.moduleMm;
        this.#thicknessMm = d.thicknessMm;
        this.#moduleInput.value = fmtUnitVal(this.#moduleMm, this.#displayUnit);
        this.#teethInput.value = String(d.teeth);
        this.#matingTeethInput.value = String(d.matingTeeth);
        this.#thicknessInput.value = fmtUnitVal(this.#thicknessMm, this.#displayUnit);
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
      ariaLabel: 'Module',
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
      ariaLabel: 'Thickness',
      value: 0.22,
      step: '0.05',
      className: 'studio-input mach-num-sm',
    });
    bindLen(this.#moduleInput, (mm) => {
      this.#moduleMm = mm;
    });
    bindLen(this.#thicknessInput, (mm) => {
      this.#thicknessMm = mm;
    });

    this.#moduleLbl = createEl('label', { className: 'mach-field-lbl', text: 'Mod (mm)' }, this.#moduleInput);
    this.#thicknessLbl = createEl('label', { className: 'mach-field-lbl', text: 'Thick (mm)' }, this.#thicknessInput);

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

    this.#buildPartBtn = createActionButton(
      'Build Part',
      'horo-build-part-btn',
      () =>
        callbacks.onBuildPart({
          kind: this.#partKindSelect.value as HorologyPartKind,
          toothMode: this.#toothModeSelect.value as WatchToothProfileMode,
          moduleMm: this.#moduleMm,
          teeth: Number(this.#teethInput.value),
          matingTeeth: Number(this.#matingTeethInput.value),
          thicknessMm: this.#thicknessMm,
          spokesEnabled: this.#spokesCheckbox.checked,
        }),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#clearPreviewBtn = createActionButton('Clear 3D', 'horo-clear-btn', () => callbacks.onClearPreview());
    this.#exportStepBtn = createActionButton(
      'Export AP242 STEP',
      'horo-export-step-btn',
      () => callbacks.onExportStep(),
      'studio-btn studio-input-grow',
    );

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
    this.#stepExportStatusEl = createEl('div', { className: 'studio-hint-text', text: '', testId: 'horo-step-export-status' });

    this.#gearsPane = createEl(
      'div',
      { className: 'mach-pane', testId: 'horo-gears-pane' },
      createPanelSection(
        'HOROLOGY GEAR & BLANK GENERATOR',
        createEl('div', { className: 'studio-row' }, this.#partKindSelect, this.#toothModeSelect),
        this.#classicalBadgeEl,
        createEl(
          'div',
          { className: 'mach-param-grid' },
          this.#moduleLbl,
          createEl('label', { className: 'mach-field-lbl', text: 'Teeth Z' }, this.#teethInput),
          createEl('label', { className: 'mach-field-lbl', text: 'Mate Z' }, this.#matingTeethInput),
          this.#thicknessLbl,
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
      createPanelSection(
        'H-06 VDA 4955 & AP242 STEP EXPORT',
        this.#vdaReadoutEl,
        createEl('div', { className: 'studio-row' }, this.#exportStepBtn),
        this.#stepExportStatusEl,
      ),
    );

    // ===== TAB 2: JEWELS & FITS =====
    this.#jewelOdInput = createNumberField({
      testId: 'horo-jewel-od',
      ariaLabel: 'Jewel OD',
      value: 1.2,
      step: '0.05',
      className: 'studio-input mach-num-sm',
    });
    this.#jewelBoreInput = createNumberField({
      testId: 'horo-jewel-bore',
      ariaLabel: 'Jewel Bore',
      value: 0.16,
      step: '0.01',
      className: 'studio-input mach-num-sm',
    });
    this.#jewelPivotInput = createNumberField({
      testId: 'horo-jewel-pivot',
      ariaLabel: 'Pivot Diameter',
      value: 0.15,
      step: '0.01',
      className: 'studio-input mach-num-sm',
    });
    this.#jewelInterfInput = createNumberField({
      testId: 'horo-jewel-interference',
      ariaLabel: 'Press-Fit Interference',
      value: 0.01,
      step: '0.002',
      className: 'studio-input mach-num-sm',
    });
    this.#isoNominalInput = createNumberField({
      testId: 'horo-iso-nominal',
      ariaLabel: 'ISO 286 Nominal Diameter',
      value: 8,
      step: '1',
      className: 'studio-input mach-num-sm',
    });
    bindLen(this.#jewelOdInput, (mm) => {
      this.#jewelOdMm = mm;
    });
    bindLen(this.#jewelBoreInput, (mm) => {
      this.#jewelBoreMm = mm;
    });
    bindLen(this.#jewelPivotInput, (mm) => {
      this.#jewelPivotMm = mm;
    });
    bindLen(this.#jewelInterfInput, (mm) => {
      this.#jewelInterfMm = mm;
    });
    bindLen(this.#isoNominalInput, (mm) => {
      this.#isoNominalMm = mm;
    });

    this.#jewelOdLbl = createEl('label', { className: 'mach-field-lbl', text: 'Jewel OD' }, this.#jewelOdInput);
    this.#jewelBoreLbl = createEl('label', { className: 'mach-field-lbl', text: 'Bore (mm)' }, this.#jewelBoreInput);
    this.#jewelPivotLbl = createEl('label', { className: 'mach-field-lbl', text: 'Pivot (mm)' }, this.#jewelPivotInput);
    this.#jewelInterfLbl = createEl('label', { className: 'mach-field-lbl', text: 'Interf.' }, this.#jewelInterfInput);
    this.#isoNominalLbl = createEl('span', { className: 'studio-hint-text', text: 'ISO Ø' });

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

    this.#evalFitsBtn = createActionButton(
      'Evaluate Fits & Stack-Up',
      'horo-eval-fits-btn',
      () => callbacks.onEvaluateFits(this.#collectFitsParams()),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#previewJewelBtn = createActionButton('3D Jewel', 'horo-preview-jewel-btn', () => {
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
      });
    });
    this.#previewScrewBtn = createActionButton('3D Screw', 'horo-preview-screw-btn', () => {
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
      createPanelSection(
        'FRICTION JEWELS, ISO 286 & MICRO-FASTENERS',
        createEl('div', { className: 'studio-badge-warn', text: HOROLOGY_REFERENCE_DEFAULT_BADGE_TEXT, testId: 'horo-ref-default-badge' }),
        createEl(
          'div',
          { className: 'mach-param-grid' },
          this.#jewelOdLbl,
          this.#jewelBoreLbl,
          this.#jewelPivotLbl,
          this.#jewelInterfLbl,
        ),
        createEl('div', { className: 'studio-row' }, this.#isoNominalLbl, this.#isoNominalInput, this.#isoFitSelect, this.#housingZoneSelect),
        createEl('div', { className: 'studio-row' }, this.#screwSelect, createEl('label', { className: 'mach-check-label' }, this.#pinFaultCheckbox, 'Symmetric Pin Fault')),
        createEl('div', { className: 'studio-row' }, this.#evalFitsBtn, this.#previewJewelBtn, this.#previewScrewBtn),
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
    this.#hg2BuildBtn = createActionButton(
      'Build HG-2 Pair (60T × 10T, m = 0.05 mm)',
      'horo-hg2-build-btn',
      () => callbacks.onBuildHg2Pair(),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#hg2ClearBtn = createActionButton('Clear', 'horo-hg2-clear-btn', () => callbacks.onClearPreview());
    this.#hg2MeshBtn = createActionButton(
      'Run 12-Step Mesh Check',
      'horo-hg2-mesh-btn',
      () => callbacks.onRunHg2MeshCycle(),
      'studio-btn studio-input-grow',
    );
    this.#hg2ExportBtn = createActionButton(
      'Export HG-2 AP242 + H-07 Handoff',
      'horo-hg2-export-btn',
      () => callbacks.onExportHg2Handoff(),
      'studio-btn studio-btn-accent studio-input-grow',
    );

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
    this.#hg2SheetPreviewEl = createEl('pre', { className: 'horo-sheet-pre', text: '', testId: 'horo-hg2-sheet-preview' });
    this.#hg2SheetPreviewEl.hidden = true;

    this.#hg2Pane = createEl(
      'div',
      { className: 'mach-pane', testId: 'horo-hg2-pane' },
      createPanelSection(
        'HG-2 WATCH GEAR PAIR MICRO-ASSEMBLY',
        createEl('div', { className: 'studio-badge-warn', text: CLASSICAL_REFERENCE_BADGE_TEXT, testId: 'horo-hg2-ref-badge' }),
        createEl('div', { className: 'studio-row' }, this.#hg2BuildBtn, this.#hg2ClearBtn),
        this.#hg2StatusEl,
        this.#hg2VdaStatusEl,
        createEl('div', { className: 'studio-row' }, this.#hg2MeshBtn),
        this.#hg2MeshStatusEl,
      ),
      createPanelSection(
        'AP242 XCAF STEP & H-07 TURNING HANDOFF',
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
    const s = unitSuffix(nextUnit);
    const isMm = nextUnit === 'mm';
    this.#moduleLbl.firstChild!.textContent = `Mod (${s})`;
    this.#thicknessLbl.firstChild!.textContent = `Thick (${s})`;
    this.#jewelOdLbl.firstChild!.textContent = isMm ? 'Jewel OD' : `Jewel OD (${s})`;
    this.#jewelBoreLbl.firstChild!.textContent = `Bore (${s})`;
    this.#jewelPivotLbl.firstChild!.textContent = `Pivot (${s})`;
    this.#jewelInterfLbl.firstChild!.textContent = isMm ? 'Interf.' : `Interf. (${s})`;
    this.#isoNominalLbl.textContent = isMm ? 'ISO Ø' : `ISO Ø (${s})`;

    const stepOrAny = (mmStep: string): string => (isMm ? mmStep : 'any');
    this.#moduleInput.step = stepOrAny('0.01');
    this.#thicknessInput.step = stepOrAny('0.05');
    this.#jewelOdInput.step = stepOrAny('0.05');
    this.#jewelBoreInput.step = stepOrAny('0.01');
    this.#jewelPivotInput.step = stepOrAny('0.01');
    this.#jewelInterfInput.step = stepOrAny('0.002');
    this.#isoNominalInput.step = stepOrAny('1');

    if (Number.isFinite(this.#moduleMm)) this.#moduleInput.value = fmtUnitVal(this.#moduleMm, nextUnit);
    if (Number.isFinite(this.#thicknessMm)) this.#thicknessInput.value = fmtUnitVal(this.#thicknessMm, nextUnit);
    if (Number.isFinite(this.#jewelOdMm)) this.#jewelOdInput.value = fmtUnitVal(this.#jewelOdMm, nextUnit);
    if (Number.isFinite(this.#jewelBoreMm)) this.#jewelBoreInput.value = fmtUnitVal(this.#jewelBoreMm, nextUnit);
    if (Number.isFinite(this.#jewelPivotMm)) this.#jewelPivotInput.value = fmtUnitVal(this.#jewelPivotMm, nextUnit);
    if (Number.isFinite(this.#jewelInterfMm)) this.#jewelInterfInput.value = fmtUnitVal(this.#jewelInterfMm, nextUnit);
    if (Number.isFinite(this.#isoNominalMm)) this.#isoNominalInput.value = fmtUnitVal(this.#isoNominalMm, nextUnit);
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
