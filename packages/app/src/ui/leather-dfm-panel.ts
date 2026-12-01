/**
 * Lean Shop UI for Multi-Layer Leather Physics, Belt Datums (`D1`–`D4`), Unified 19-Rule DFM
 * (`DFM-L01..L12` + `DFM-ST-01..07`), Stitch/Lace BOM, Cobra Class 4 Setup & Multi-Machine CAM
 * (`W12-APP-INTEGRATION`, `H8-T5`, `H8-T6`).
 *
 * Strictly uses `panel-helpers.ts` + `@sjcad/kernel/precision` + lazy offline
 * `fetch('/knowledge/leather-knowledge-v1.json')` on open — zero runtime imports from
 * `@sjcad/{interchange,leather,horology,assembly,cam}`.
 */

import type { BeltMeasurementDatum, LeatherCutProcess } from '@sjcad/leather';
import { fromCanonicalMm, toCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import { createEl } from './dom.js';
import {
  createActionButton,
  createDrawerHeader,
  createLabeledCheckbox,
  createLabeledRow,
  createNumberField,
  createPanelSection,
  createSelectField,
  createStatusBanner,
  createStudioRow,
} from './panel-helpers.js';
import type {
  LeatherCamExportFormatKind,
  LeatherCamExportRequestParams,
  LeatherCamExportResultPayload,
  LeatherDfmEvalRequestParams,
  LeatherDfmEvalResultPayload,
} from '../worker/protocol.js';

export const DFM_L01_UI_LABEL = 'Steel-Core Nominal Centerline Clearance (>= 2.0 mm)';
export const DFM_ST04_UI_LABEL = 'Steel-Core 2D Hole-Edge Envelope (>= 3.0 mm)';

/** Pure Node-testable label resolver guaranteeing distinct unambiguous `DFM-L01` vs `DFM-ST-04` copy. */
export function getDfmRuleDisplayLabel(ruleId: string, fallback = ruleId): string {
  if (ruleId === 'DFM-L01') return DFM_L01_UI_LABEL;
  if (ruleId === 'DFM-ST-04') return DFM_ST04_UI_LABEL;
  return fallback;
}

/** Pure Node-testable exact unit converter (`mm`/`µm`/`in` via canonical `25.4`, zero rounding drift). */
export function convertLengthBetweenUnits(value: number, from: DisplayUnit, to: DisplayUnit): number {
  const mm = toCanonicalMm(value, from);
  return fromCanonicalMm(mm, to);
}

/** Pure Node-testable formatter for Belt Datum `D1`–`D4` readouts in the active display unit. */
export function formatBeltDatumReadout(
  beltDatumMm: LeatherDfmEvalResultPayload['beltDatumMm'],
  unit: DisplayUnit,
): string {
  const suffix = unit === 'um' ? 'µm' : unit;
  const dec = unit === 'in' ? 4 : unit === 'um' ? 1 : 2;
  const f = (mm: number): string => `${fromCanonicalMm(mm, unit).toFixed(dec)} ${suffix}`;
  const tile = beltDatumMm.needsPassThroughTiling ? ' · >1016mm Pass-Through Tile' : '';
  return `D1 ${f(beltDatumMm.d1Mm)} | D2 ${f(beltDatumMm.d2Mm)} | D3/Cut ${f(beltDatumMm.d3Mm)} | D4 ${f(beltDatumMm.d4Mm)}${tile}`;
}

/** Pure Node-testable interlock check: `true` iff `DFM-L04` must lock CO2 laser export. */
export function isCo2LaserExportLocked(
  cutProcess: LeatherCutProcess,
  result: LeatherDfmEvalResultPayload | null,
): boolean {
  return cutProcess === 'co2-laser' && (result?.co2LaserBlocked === true);
}

export interface LeatherDfmPanelCallbacks {
  readonly onClose: () => void;
  readonly onEvaluate: (params: LeatherDfmEvalRequestParams) => void;
  readonly onExportCam: (params: LeatherCamExportRequestParams) => void;
  readonly onClearPreview: () => void;
}

export interface LeatherDfmPanelState {
  readonly open: boolean;
  readonly busy: boolean;
  readonly error: string | null;
  readonly result: LeatherDfmEvalResultPayload | null;
  readonly lastExport: LeatherCamExportResultPayload | null;
  readonly displayUnit: DisplayUnit;
}

export const DEFAULT_LEATHER_DFM_PARAMS: LeatherDfmEvalRequestParams = {
  faceId: 'wickett-and-craig-veg-tan-bridle',
  faceThicknessMm: 2.4,
  coreId: 'steel-301-spring',
  coreThicknessMm: 0.8,
  coreEdgeClearanceMm: 3.5,
  coreHoleClearanceMm: 3.5,
  linerId: 'zermatt-haas-calf',
  linerThicknessMm: 1.2,
  cutProcess: 'clicker-die',
  beltDatum: 'D1_buckle_fold_to_center',
  beltInputMm: 965.2,
  beltWidthMm: 38.1,
  threadId: 'ae-poly-138',
  stitchPitchMm: 3.85,
  stitchKind: 'machine-lockstitch',
  laceId: 'none',
  lacePattern: 'double-loop',
  tonnageFactorTonsPerInch: 0.45,
  include3DPreview: true,
};

export class LeatherDfmPanel {
  readonly element: HTMLElement;
  readonly #errorEl: HTMLDivElement;
  readonly #knowledgeStatusEl: HTMLDivElement;
  readonly #faceSelect: HTMLSelectElement;
  readonly #faceThickInput: HTMLInputElement;
  readonly #coreSelect: HTMLSelectElement;
  readonly #coreThickInput: HTMLInputElement;
  readonly #linerSelect: HTMLSelectElement;
  readonly #linerThickInput: HTMLInputElement;
  readonly #cutProcessSelect: HTMLSelectElement;
  readonly #coreEdgeClearInput: HTMLInputElement;
  readonly #coreHoleClearInput: HTMLInputElement;
  readonly #datumSelect: HTMLSelectElement;
  readonly #datumValInput: HTMLInputElement;
  readonly #datumUnitTag: HTMLSpanElement;
  readonly #datumReadoutEl: HTMLDivElement;
  readonly #threadSelect: HTMLSelectElement;
  readonly #pitchInput: HTMLInputElement;
  readonly #stitchKindSelect: HTMLSelectElement;
  readonly #laceSelect: HTMLSelectElement;
  readonly #preview3DCheck: HTMLInputElement;
  readonly #evalBtn: HTMLButtonElement;
  readonly #clear3DBtn: HTMLButtonElement;
  readonly #l04BannerEl: HTMLDivElement;
  readonly #advisoryEl: HTMLDivElement;
  readonly #summaryEl: HTMLDivElement;
  readonly #issuesListEl: HTMLDivElement;
  readonly #bomEl: HTMLDivElement;
  readonly #exportSvgBtn: HTMLButtonElement;
  readonly #exportClickerBtn: HTMLButtonElement;
  readonly #exportDstBtn: HTMLButtonElement;
  readonly #exportStatusEl: HTMLDivElement;

  #displayUnit: DisplayUnit = 'mm';
  #beltInputMm = DEFAULT_LEATHER_DFM_PARAMS.beltInputMm;
  #lastSyncedVal = String(DEFAULT_LEATHER_DFM_PARAMS.beltInputMm);
  #knowledgeLoaded = false;
  #knowledgeLoading = false;

  constructor(callbacks: LeatherDfmPanelCallbacks) {
    const d = DEFAULT_LEATHER_DFM_PARAMS;
    const tinyNum = (
      testId: string,
      ariaLabel: string,
      value: number,
      step: string,
      min: string,
      max: string,
    ): HTMLInputElement =>
      createNumberField({ testId, ariaLabel, value, step, min, max, className: 'studio-input studio-input-tiny' });
    const sel = <T extends string = string>(
      testId: string,
      ariaLabel: string,
      pairs: readonly (readonly [T, string])[],
    ): HTMLSelectElement =>
      createSelectField<T>({ testId, ariaLabel, items: pairs.map(([value, label]) => ({ value, label })) });

    const header = createDrawerHeader(
      'LEATHER DFM & STITCH STUDIO',
      'leather-dfm-close-btn',
      'Close Leather DFM Studio (Esc)',
      () => callbacks.onClose(),
    );
    this.#errorEl = createStatusBanner('leather-dfm-error');
    this.#knowledgeStatusEl = createEl('div', {
      className: 'studio-hint-text',
      text: 'Knowledge pack: pending lazy load',
      testId: 'leather-knowledge-status',
    });

    this.#faceSelect = sel('leather-dfm-face', 'Face', [
      ['wickett-and-craig-veg-tan-bridle', 'W&C Veg-Tan Bridle'],
      ['horween-veg-retan-full-grain', 'Horween CXL / Veg-Retan'],
      ['shell-cordovan-fg', 'Shell Cordovan'],
      ['box-calf-chrome-fg', 'Box Calf (Chrome-Tan)'],
    ]);
    this.#faceThickInput = tinyNum('leather-dfm-face-mm', 'Face mm', d.faceThicknessMm, '0.1', '0.4', '8');

    this.#coreSelect = sel('leather-dfm-core', 'Core', [
      ['steel-301-spring', '301 Spring Steel Core'],
      ['kydex-thermoplastic', 'Kydex / PVC Core (No Laser)'],
      ['velodon-reinforcement', 'Velodon Anti-Stretch'],
      ['salpa-bonded-leather', 'Salpa Leatherboard'],
      ['poron-xrd-foam', 'Poron XRD Foam (No Laser)'],
      ['none', 'None (2-Ply Stack)'],
    ]);
    this.#coreThickInput = tinyNum('leather-dfm-core-mm', 'Core mm', d.coreThicknessMm, '0.1', '0', '5');

    this.#linerSelect = sel('leather-dfm-liner', 'Liner', [
      ['zermatt-haas-calf', 'Haas Zermatt Calf'],
      ['buttero-veg-tan-fg', 'Buttero Veg-Tan Calf'],
      ['box-calf-chrome-fg', 'Chrome-Tan Box Calf'],
      ['fkm-fluoroelastomer', 'FKM Elastomer (No Laser)'],
      ['gore-tex-eptfe', 'Gore-Tex ePTFE (No Laser)'],
      ['none', 'None (Unlined)'],
    ]);
    this.#linerThickInput = tinyNum('leather-dfm-liner-mm', 'Liner mm', d.linerThicknessMm, '0.1', '0', '5');

    this.#cutProcessSelect = sel<LeatherCutProcess>('leather-dfm-cut-process', 'Process', [
      ['clicker-die', 'Clicker Press Die (20T/40T)'],
      ['co2-laser', 'CO2 Laser (LightBurn)'],
      ['knife-shear', 'Drag / Hand Knife'],
    ]);
    this.#coreEdgeClearInput = tinyNum('leather-dfm-core-edge-mm', 'L01 mm', d.coreEdgeClearanceMm, '0.1', '0', '15');
    this.#coreHoleClearInput = tinyNum('leather-dfm-core-hole-mm', 'ST-04 mm', d.coreHoleClearanceMm, '0.1', '0', '15');

    this.#datumSelect = sel<BeltMeasurementDatum>('leather-dfm-datum', 'Datum', [
      ['D1_buckle_fold_to_center', 'D1: Fold -> Center Hole'],
      ['D2_buckle_tip_to_center', 'D2: Buckle Tip -> Center'],
      ['D3_end_to_end_overall', 'D3: End-to-End Cut'],
      ['D4_pant_waist_over_clothing', 'D4: Pant Waist'],
    ]);
    this.#datumUnitTag = createEl('span', { className: 'studio-inline-label', text: 'mm', testId: 'leather-dfm-unit' });
    this.#datumValInput = createNumberField({
      testId: 'leather-dfm-datum-val',
      ariaLabel: 'Belt size',
      value: d.beltInputMm,
      step: '0.1',
      min: '10',
      max: '2500000',
      className: 'studio-input studio-input-narrow',
    });
    const syncBeltInput = (): void => {
      if (this.#datumValInput.value === this.#lastSyncedVal) return;
      const raw = Number(this.#datumValInput.value);
      if (this.#datumValInput.value.trim().length > 0 && Number.isFinite(raw) && raw > 0) {
        this.#beltInputMm = toCanonicalMm(raw, this.#displayUnit);
      }
    };
    this.#datumValInput.addEventListener('input', syncBeltInput);
    this.#datumValInput.addEventListener('change', syncBeltInput);
    this.#datumReadoutEl = createEl('div', {
      className: 'studio-hint-text',
      text: 'Evaluate stack to compute D1–D4 datums.',
      testId: 'leather-dfm-datum-readout',
    });

    this.#threadSelect = sel('leather-dfm-thread', 'Thread', [
      ['ae-poly-138', '#138 Bonded Poly (Cobra 4)'],
      ['ae-nylon-207', '#207 Bonded Nylon (Heavy)'],
      ['ae-nylon-277', '#277 Bonded Nylon (Gun Belt)'],
      ['ritza-25-0.8', 'Ritza 25 Tiger 0.8mm'],
      ['fac-632', 'Fil Au Chinois 632 (S-Twist)'],
    ]);
    this.#pitchInput = tinyNum('leather-dfm-pitch', 'Pitch mm', d.stitchPitchMm, '0.05', '2', '10');
    this.#stitchKindSelect = sel<'hand-saddle' | 'machine-lockstitch'>('leather-dfm-stitch-kind', 'Method', [
      ['machine-lockstitch', 'Machine Lockstitch'],
      ['hand-saddle', 'Hand Saddle Stitch'],
    ]);
    this.#laceSelect = sel('leather-dfm-lace', 'Lace', [
      ['none', 'No Edge Lacing'],
      ['kangaroo-veg-1-8', 'Kangaroo Veg 1/8"'],
      ['weaver-ss316l-3-16-cantle', '316L Stainless Braid 3/16"'],
    ]);
    const previewToggle = createLabeledCheckbox(
      '3D Darboux Stitch/Lace Preview',
      'leather-dfm-preview-3d',
      true,
    );
    this.#preview3DCheck = previewToggle.checkbox;

    this.#evalBtn = createActionButton(
      'Evaluate Stack & DFM',
      'leather-dfm-eval-btn',
      () => callbacks.onEvaluate(this.collectParams()),
      'studio-btn studio-btn-accent',
    );
    this.#clear3DBtn = createActionButton(
      'Clear 3D',
      'leather-dfm-clear-3d-btn',
      () => callbacks.onClearPreview(),
      'studio-btn',
    );

    this.#l04BannerEl = createStatusBanner('leather-dfm-l04-banner');
    this.#advisoryEl = createEl('div', {
      className: 'studio-hint-text',
      testId: 'leather-dfm-advisory',
    });
    this.#advisoryEl.hidden = true;
    this.#summaryEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Configure Face / Core / Liner stack and click Evaluate Stack & DFM.',
      testId: 'leather-dfm-summary',
    });
    this.#issuesListEl = createEl('div', {
      className: 'leather-dfm-issues',
      testId: 'leather-dfm-issues',
    });
    this.#bomEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Cobra Class 4 setup & BOM will appear after evaluation.',
      testId: 'leather-dfm-bom',
    });

    const triggerCam = (format: LeatherCamExportFormatKind): void => {
      const p = this.collectParams();
      const targetProcess =
        format === 'clicker-die'
          ? 'clicker-die'
          : format === 'dst'
            ? 'industrial-sewing'
            : p.cutProcess === 'co2-laser'
              ? 'co2-laser'
              : 'drag-knife';
      callbacks.onExportCam({ ...p, format, targetProcess });
    };

    this.#exportSvgBtn = createActionButton('LightBurn SVG', 'leather-cam-export-svg-btn', () => triggerCam('svg'), 'studio-btn');
    this.#exportClickerBtn = createActionButton('Clicker DXF', 'leather-cam-export-clicker-btn', () => triggerCam('clicker-die'), 'studio-btn');
    this.#exportDstBtn = createActionButton('Tajima .DST', 'leather-cam-export-dst-btn', () => triggerCam('dst'), 'studio-btn');
    this.#exportStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: '1:1 CAM export ready.',
      testId: 'leather-cam-export-status',
    });

    const body = createEl(
      'div',
      { className: 'studio-pane' },
      this.#errorEl,
      this.#knowledgeStatusEl,
      createPanelSection(
        'MULTI-LAYER STACK (FACE / CORE / LINER)',
        createLabeledRow('Face', this.#faceSelect, this.#faceThickInput),
        createLabeledRow('Core', this.#coreSelect, this.#coreThickInput),
        createLabeledRow('Liner', this.#linerSelect, this.#linerThickInput),
        createLabeledRow('Process', this.#cutProcessSelect),
        createLabeledRow('L01 mm', this.#coreEdgeClearInput, createEl('span', { className: 'studio-inline-label', text: 'ST-04 mm' }), this.#coreHoleClearInput),
      ),
      createPanelSection(
        'BELT SIZING DATUM (D1–D4)',
        createStudioRow(this.#datumSelect, this.#datumValInput, this.#datumUnitTag),
        this.#datumReadoutEl,
      ),
      createPanelSection(
        'STITCH / LACE & 19-RULE DFM INSPECTOR',
        createLabeledRow('Thread', this.#threadSelect, this.#pitchInput),
        createStudioRow(this.#stitchKindSelect, this.#laceSelect),
        previewToggle.row,
        createStudioRow(this.#evalBtn, this.#clear3DBtn),
        this.#l04BannerEl,
        this.#advisoryEl,
        this.#summaryEl,
        this.#issuesListEl,
      ),
      createPanelSection(
        'COBRA CLASS 4, BOM & MULTI-MACHINE CAM',
        this.#bomEl,
        createStudioRow(this.#exportSvgBtn, this.#exportClickerBtn, this.#exportDstBtn),
        this.#exportStatusEl,
      ),
    );

    this.element = createEl(
      'aside',
      {
        className: 'studio-drawer horology-panel leather-dfm-panel',
        testId: 'leather-dfm-panel',
        attrs: { 'aria-label': 'Leather DFM and Stitch Studio' },
      },
      header,
      body,
    );
    this.element.hidden = true;
  }

  collectParams(): LeatherDfmEvalRequestParams {
    return {
      faceId: this.#faceSelect.value,
      faceThicknessMm: Number(this.#faceThickInput.value) || 2.4,
      coreId: this.#coreSelect.value,
      coreThicknessMm: Number(this.#coreThickInput.value) || 0,
      coreEdgeClearanceMm: Number(this.#coreEdgeClearInput.value),
      coreHoleClearanceMm: Number(this.#coreHoleClearInput.value),
      linerId: this.#linerSelect.value,
      linerThicknessMm: Number(this.#linerThickInput.value) || 0,
      cutProcess: this.#cutProcessSelect.value as LeatherCutProcess,
      beltDatum: this.#datumSelect.value as BeltMeasurementDatum,
      beltInputMm: this.#beltInputMm,
      beltWidthMm: 38.1,
      threadId: this.#threadSelect.value,
      stitchPitchMm: Number(this.#pitchInput.value) || 3.85,
      stitchKind: this.#stitchKindSelect.value as 'hand-saddle' | 'machine-lockstitch',
      laceId: this.#laceSelect.value,
      lacePattern: 'double-loop',
      tonnageFactorTonsPerInch: 0.45,
      include3DPreview: this.#preview3DCheck.checked,
    };
  }

  syncParams(params: LeatherDfmEvalRequestParams): void {
    this.#faceSelect.value = params.faceId;
    this.#faceThickInput.value = String(params.faceThicknessMm);
    this.#coreSelect.value = params.coreId;
    this.#coreThickInput.value = String(params.coreThicknessMm);
    this.#linerSelect.value = params.linerId;
    this.#linerThickInput.value = String(params.linerThicknessMm);
    this.#cutProcessSelect.value = params.cutProcess;
    this.#coreEdgeClearInput.value = String(params.coreEdgeClearanceMm);
    this.#coreHoleClearInput.value = String(params.coreHoleClearanceMm);
    this.#datumSelect.value = params.beltDatum;
    this.#beltInputMm = params.beltInputMm;
    this.#syncDatumInputDisplay();
    this.#threadSelect.value = params.threadId;
    this.#pitchInput.value = String(params.stitchPitchMm);
    this.#stitchKindSelect.value = params.stitchKind;
    this.#laceSelect.value = params.laceId;
    this.#preview3DCheck.checked = params.include3DPreview !== false;
  }

  #syncDatumInputDisplay(): void {
    const dec = this.#displayUnit === 'in' ? 4 : this.#displayUnit === 'um' ? 1 : 2;
    this.#datumUnitTag.textContent = this.#displayUnit === 'um' ? 'µm' : this.#displayUnit;
    this.#lastSyncedVal = String(Number(fromCanonicalMm(this.#beltInputMm, this.#displayUnit).toFixed(dec)));
    this.#datumValInput.value = this.#lastSyncedVal;
  }

  #ensureLazyKnowledgePack(): void {
    if (this.#knowledgeLoaded || this.#knowledgeLoading || typeof fetch !== 'function') return;
    this.#knowledgeLoading = true;
    void fetch('/knowledge/leather-knowledge-v1.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${String(res.status)}`);
        return res.json() as Promise<{ readonly schemaVersion?: string }>;
      })
      .then((pack) => {
        this.#knowledgeLoaded = true;
        this.#knowledgeStatusEl.textContent = `Offline knowledge pack v${pack.schemaVersion ?? '1.0.0'} hydrated`;
        this.#knowledgeStatusEl.dataset['hydrated'] = 'true';
      })
      .catch(() => {
        this.#knowledgeStatusEl.textContent = 'Offline knowledge pack unavailable';
      })
      .finally(() => {
        this.#knowledgeLoading = false;
      });
  }

  render(state: LeatherDfmPanelState): void {
    this.element.hidden = !state.open;
    if (!state.open) return;
    this.#ensureLazyKnowledgePack();

    if (state.displayUnit !== this.#displayUnit) {
      this.#displayUnit = state.displayUnit;
      this.#syncDatumInputDisplay();
    }

    this.#errorEl.hidden = state.error === null;
    this.#errorEl.textContent = state.error ?? '';
    this.#evalBtn.disabled = state.busy;
    this.#exportClickerBtn.disabled = state.busy;
    this.#exportDstBtn.disabled = state.busy;

    const r = state.result;
    const cutProcess = this.#cutProcessSelect.value as LeatherCutProcess;
    const laserLocked = isCo2LaserExportLocked(cutProcess, r);
    this.#exportSvgBtn.disabled = state.busy || laserLocked;

    if (state.lastExport !== null) {
      this.#exportStatusEl.textContent = state.lastExport.summary;
      this.#exportStatusEl.dataset['ok'] = String(state.lastExport.ok);
    }

    const advText = [
      ...new Set(
        [r?.chromeTanAdvisory, ...(state.lastExport?.advisories ?? [])].filter(
          (s): s is string => typeof s === 'string' && s.length > 0,
        ),
      ),
    ].join(' ');
    this.#advisoryEl.hidden = advText.length === 0;
    this.#advisoryEl.textContent = advText;

    if (r === null) return;

    this.#datumReadoutEl.textContent = formatBeltDatumReadout(r.beltDatumMm, this.#displayUnit);
    this.#summaryEl.textContent = `Stack ${r.totalThicknessMm.toFixed(2)} mm · k=${r.effectiveNeutralAxisK.toFixed(3)} · ${r.clickerTonnageTons.toFixed(2)}T (${r.clickerPressRecommendation}) · ${String(r.errorCount)} err / ${String(r.warningCount)} warn`;

    if (r.co2LaserBlocked) {
      this.#l04BannerEl.hidden = false;
      this.#l04BannerEl.dataset['blocked'] = 'true';
      this.#l04BannerEl.textContent = `DFM-L04 CO2 LASER BLOCKED (0 B emitted): Toxic/prohibited plies — ${r.co2LaserBlockedPlies.join(', ')}. Switch to Clicker Die or Knife.`;
    } else {
      this.#l04BannerEl.hidden = true;
      delete this.#l04BannerEl.dataset['blocked'];
    }

    this.#issuesListEl.replaceChildren();
    if (r.dfmIssues.length === 0) {
      this.#issuesListEl.append(
        createEl('div', { className: 'studio-hint-text', text: 'All 19 Leather & Stitch DFM rules PASS.' }),
      );
    } else {
      for (const iss of r.dfmIssues) {
        const label = getDfmRuleDisplayLabel(iss.ruleId, iss.label);
        const card = createEl(
          'div',
          {
            className: `leather-dfm-card leather-dfm-${iss.severity}`,
            testId: `dfm-issue-${iss.ruleId}`,
          },
          createEl('div', { className: 'leather-dfm-card-head', text: `[${iss.ruleId}] ${label}` }),
          createEl('div', { className: 'leather-dfm-card-msg', text: iss.message }),
          iss.remedy.length > 0
            ? createEl('div', { className: 'leather-dfm-card-remedy', text: `Fix: ${iss.remedy}` })
            : null,
        );
        this.#issuesListEl.append(card);
      }
    }

    const cobra = r.cobraClass4Setup;
    const cobraTxt =
      cobra !== null
        ? `Cobra Class 4: Nm ${String(cobra.needleSizeMetric)} (#${String(cobra.needleSizeSinger)}) ${cobra.needlePointCode} · ${cobra.spiRange}`
        : '';
    const laceTxt =
      r.bomSummary.laceId !== null ? ` · Lace ${r.bomSummary.laceLengthM.toFixed(2)} m` : '';
    this.#bomEl.textContent = `Thread ${r.bomSummary.threadLengthM.toFixed(2)} m (${String(r.bomSummary.stitchCount)} st)${laceTxt}${cobraTxt.length > 0 ? ` · ${cobraTxt}` : ''}`;
  }
}
