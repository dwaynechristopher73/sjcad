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
  applyDataset,
  clearDataset,
  createActionButton,
  createBadge,
  createDivRow,
  createDrawerHeader,
  createFieldGroup,
  createHintText,
  createLabeledCheckbox,
  createLabeledRow,
  createPanelSection,
  createStatusBanner,
  createStatusLine,
  createStudioRow,
  hiddenEl,
  inlineLbl,
  makeNumInput,
  sel,
  setDisabled,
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
  readonly collectParams: () => LeatherDfmEvalRequestParams;
  readonly syncParams: (params: LeatherDfmEvalRequestParams) => void;
  readonly render: (state: LeatherDfmPanelState) => void;

  constructor(callbacks: LeatherDfmPanelCallbacks) {
    const d = DEFAULT_LEATHER_DFM_PARAMS;
    let displayUnit: DisplayUnit = 'mm';
    let beltInputMm = d.beltInputMm;
    let lastSyncedVal = String(d.beltInputMm);
    let knowledgeLoaded = false;
    let knowledgeLoading = false;

    const tinyNum = (
      testId: string,
      ariaLabel: string,
      value: number,
      step: string,
      min: string,
      max: string,
    ): HTMLInputElement => makeNumInput(testId, ariaLabel, value, min, max, step, 'studio-input studio-input-tiny');

    const header = createDrawerHeader(
      'LEATHER DFM & STITCH STUDIO',
      'leather-dfm-close-btn',
      'Close Leather DFM Studio (Esc)',
      () => callbacks.onClose(),
    );
    const errorEl = createStatusBanner('leather-dfm-error');
    const knowledgeStatusEl = createHintText('Knowledge pack: pending lazy load', 'studio-hint-text', 'leather-knowledge-status');

    const faceSelect = sel('leather-dfm-face', 'Face', 'wickett-and-craig-veg-tan-bridle');
    const faceThickInput = tinyNum('leather-dfm-face-mm', 'Face mm', d.faceThicknessMm, '0.1', '0.4', '8');

    const coreSelect = sel('leather-dfm-core', 'Core', 'steel-301-spring');
    const coreThickInput = tinyNum('leather-dfm-core-mm', 'Core mm', d.coreThicknessMm, '0.1', '0', '5');

    const linerSelect = sel('leather-dfm-liner', 'Liner', 'zermatt-haas-calf');
    const linerThickInput = tinyNum('leather-dfm-liner-mm', 'Liner mm', d.linerThicknessMm, '0.1', '0', '5');

    const cutProcessSelect = sel<LeatherCutProcess>('leather-dfm-cut-process', 'Process', 'clicker-die');
    const coreEdgeClearInput = tinyNum('leather-dfm-core-edge-mm', 'L01 mm', d.coreEdgeClearanceMm, '0.1', '0', '15');
    const coreHoleClearInput = tinyNum('leather-dfm-core-hole-mm', 'ST-04 mm', d.coreHoleClearanceMm, '0.1', '0', '15');

    const datumSelect = sel<BeltMeasurementDatum>('leather-dfm-datum', 'Datum', 'D1_buckle_fold_to_center');
    const datumUnitTag = createBadge('mm', 'studio-inline-label', 'leather-dfm-unit');
    const datumValInput = makeNumInput('leather-dfm-datum-val', 'Belt size', d.beltInputMm, '10', '2500000', '0.1', 'studio-input studio-input-narrow');
    const syncBeltInput = (): void => {
      if (datumValInput.value === lastSyncedVal) return;
      const raw = Number(datumValInput.value);
      if (datumValInput.value.trim().length > 0 && Number.isFinite(raw) && raw > 0) {
        beltInputMm = toCanonicalMm(raw, displayUnit);
      }
    };
    datumValInput.addEventListener('input', syncBeltInput);
    datumValInput.addEventListener('change', syncBeltInput);
    const datumReadoutEl = createHintText('Evaluate stack to compute D1–D4 datums.', 'studio-hint-text', 'leather-dfm-datum-readout');

    const threadSelect = sel('leather-dfm-thread', 'Thread', 'ae-poly-138');
    const pitchInput = tinyNum('leather-dfm-pitch', 'Pitch mm', d.stitchPitchMm, '0.05', '2', '10');
    const stitchKindSelect = sel<'hand-saddle' | 'machine-lockstitch'>('leather-dfm-stitch-kind', 'Method', 'machine-lockstitch');
    const laceSelect = sel('leather-dfm-lace', 'Lace', 'none');
    const previewToggle = createLabeledCheckbox(
      '3D Darboux Stitch/Lace Preview',
      'leather-dfm-preview-3d',
      true,
    );
    const preview3DCheck = previewToggle.checkbox;

    const collectParams = (): LeatherDfmEvalRequestParams => ({
      faceId: faceSelect.value,
      faceThicknessMm: Number(faceThickInput.value) || 2.4,
      coreId: coreSelect.value,
      coreThicknessMm: Number(coreThickInput.value) || 0,
      coreEdgeClearanceMm: Number(coreEdgeClearInput.value),
      coreHoleClearanceMm: Number(coreHoleClearInput.value),
      linerId: linerSelect.value,
      linerThicknessMm: Number(linerThickInput.value) || 0,
      cutProcess: cutProcessSelect.value as LeatherCutProcess,
      beltDatum: datumSelect.value as BeltMeasurementDatum,
      beltInputMm,
      beltWidthMm: 38.1,
      threadId: threadSelect.value,
      stitchPitchMm: Number(pitchInput.value) || 3.85,
      stitchKind: stitchKindSelect.value as 'hand-saddle' | 'machine-lockstitch',
      laceId: laceSelect.value,
      lacePattern: 'double-loop',
      tonnageFactorTonsPerInch: 0.45,
      include3DPreview: preview3DCheck.checked,
    });

    const syncDatumInputDisplay = (): void => {
      const dec = displayUnit === 'in' ? 4 : displayUnit === 'um' ? 1 : 2;
      datumUnitTag.textContent = displayUnit === 'um' ? 'µm' : displayUnit;
      lastSyncedVal = String(Number(fromCanonicalMm(beltInputMm, displayUnit).toFixed(dec)));
      datumValInput.value = lastSyncedVal;
    };

    const syncParams = (params: LeatherDfmEvalRequestParams): void => {
      faceSelect.value = params.faceId;
      faceThickInput.value = String(params.faceThicknessMm);
      coreSelect.value = params.coreId;
      coreThickInput.value = String(params.coreThicknessMm);
      linerSelect.value = params.linerId;
      linerThickInput.value = String(params.linerThicknessMm);
      cutProcessSelect.value = params.cutProcess;
      coreEdgeClearInput.value = String(params.coreEdgeClearanceMm);
      coreHoleClearInput.value = String(params.coreHoleClearanceMm);
      datumSelect.value = params.beltDatum;
      beltInputMm = params.beltInputMm;
      syncDatumInputDisplay();
      threadSelect.value = params.threadId;
      pitchInput.value = String(params.stitchPitchMm);
      stitchKindSelect.value = params.stitchKind;
      laceSelect.value = params.laceId;
      preview3DCheck.checked = params.include3DPreview !== false;
    };

    const ensureLazyKnowledgePack = (): void => {
      if (knowledgeLoaded || knowledgeLoading || typeof fetch !== 'function') return;
      knowledgeLoading = true;
      void fetch('/knowledge/leather-knowledge-v1.json')
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${String(res.status)}`);
          return res.json() as Promise<{ readonly schemaVersion?: string }>;
        })
        .then((pack) => {
          knowledgeLoaded = true;
          knowledgeStatusEl.textContent = `Offline knowledge pack v${pack.schemaVersion ?? '1.0.0'} hydrated`;
          knowledgeStatusEl.dataset['hydrated'] = 'true';
        })
        .catch(() => {
          knowledgeStatusEl.textContent = 'Offline knowledge pack unavailable';
        })
        .finally(() => {
          knowledgeLoading = false;
        });
    };

    const evalBtn = createActionButton(
      'Evaluate Stack & DFM',
      'leather-dfm-eval-btn',
      () => callbacks.onEvaluate(collectParams()),
      'studio-btn studio-btn-accent',
    );
    const clear3DBtn = createActionButton(
      'Clear 3D',
      'leather-dfm-clear-3d-btn',
      () => callbacks.onClearPreview(),
      'studio-btn',
    );

    const l04BannerEl = createStatusBanner('leather-dfm-l04-banner');
    const advisoryEl = hiddenEl(createFieldGroup('studio-hint-text', 'leather-dfm-advisory'));
    const summaryEl = createStatusLine('leather-dfm-summary', 'Configure Face / Core / Liner stack and click Evaluate Stack & DFM.');
    const issuesListEl = createFieldGroup('leather-dfm-issues', 'leather-dfm-issues');
    const bomEl = createStatusLine('leather-dfm-bom', 'Cobra Class 4 setup & BOM will appear after evaluation.');

    const triggerCam = (format: LeatherCamExportFormatKind): void => {
      const p = collectParams();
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

    const exportSvgBtn = createActionButton('LightBurn SVG', 'leather-cam-export-svg-btn', () => triggerCam('svg'), 'studio-btn');
    const exportClickerBtn = createActionButton('Clicker DXF', 'leather-cam-export-clicker-btn', () => triggerCam('clicker-die'), 'studio-btn');
    const exportDstBtn = createActionButton('Tajima .DST', 'leather-cam-export-dst-btn', () => triggerCam('dst'), 'studio-btn');
    const exportStatusEl = createStatusLine('leather-cam-export-status', '1:1 CAM export ready.');

    const body = createDivRow(
      'studio-pane',
      errorEl,
      knowledgeStatusEl,
      createPanelSection(
        'MULTI-LAYER STACK (FACE / CORE / LINER)',
        createLabeledRow('Face', faceSelect, faceThickInput),
        createLabeledRow('Core', coreSelect, coreThickInput),
        createLabeledRow('Liner', linerSelect, linerThickInput),
        createLabeledRow('Process', cutProcessSelect),
        createLabeledRow('L01 mm', coreEdgeClearInput, inlineLbl('ST-04 mm'), coreHoleClearInput),
      ),
      createPanelSection(
        'BELT SIZING DATUM (D1–D4)',
        createStudioRow(datumSelect, datumValInput, datumUnitTag),
        datumReadoutEl,
      ),
      createPanelSection(
        'STITCH / LACE & 19-RULE DFM INSPECTOR',
        createLabeledRow('Thread', threadSelect, pitchInput),
        createStudioRow(stitchKindSelect, laceSelect),
        previewToggle.row,
        createStudioRow(evalBtn, clear3DBtn),
        l04BannerEl,
        advisoryEl,
        summaryEl,
        issuesListEl,
      ),
      createPanelSection(
        'COBRA CLASS 4, BOM & MULTI-MACHINE CAM',
        bomEl,
        createStudioRow(exportSvgBtn, exportClickerBtn, exportDstBtn),
        exportStatusEl,
      ),
    );

    const element = createEl(
      'aside',
      {
        className: 'studio-drawer horology-panel leather-dfm-panel',
        testId: 'leather-dfm-panel',
        attrs: { 'aria-label': 'Leather DFM and Stitch Studio' },
      },
      header,
      body,
    );
    element.hidden = true;
    this.element = element;
    this.collectParams = collectParams;
    this.syncParams = syncParams;
    this.render = (state: LeatherDfmPanelState): void => {
      element.hidden = !state.open;
      if (!state.open) return;
      ensureLazyKnowledgePack();

      if (state.displayUnit !== displayUnit) {
        displayUnit = state.displayUnit;
        syncDatumInputDisplay();
      }

      errorEl.hidden = state.error === null;
      errorEl.textContent = state.error ?? '';
      setDisabled(state.busy, evalBtn, exportClickerBtn, exportDstBtn);

      const r = state.result;
      const cutProcess = cutProcessSelect.value as LeatherCutProcess;
      const laserLocked = isCo2LaserExportLocked(cutProcess, r);
      exportSvgBtn.disabled = state.busy || laserLocked;

      if (state.lastExport !== null) {
        exportStatusEl.textContent = state.lastExport.summary;
        applyDataset(exportStatusEl, { ok: String(state.lastExport.ok) });
      }

      const advText = [
        ...new Set(
          [r?.chromeTanAdvisory, ...(state.lastExport?.advisories ?? [])].filter(
            (s): s is string => typeof s === 'string' && s.length > 0,
          ),
        ),
      ].join(' ');
      advisoryEl.hidden = advText.length === 0;
      advisoryEl.textContent = advText;

      if (r === null) return;

      datumReadoutEl.textContent = formatBeltDatumReadout(r.beltDatumMm, displayUnit);
      summaryEl.textContent = `Stack ${r.totalThicknessMm.toFixed(2)} mm · k=${r.effectiveNeutralAxisK.toFixed(3)} · ${r.clickerTonnageTons.toFixed(2)}T (${r.clickerPressRecommendation}) · ${String(r.errorCount)} err / ${String(r.warningCount)} warn`;

      if (r.co2LaserBlocked) {
        l04BannerEl.hidden = false;
        applyDataset(l04BannerEl, { blocked: 'true' });
        l04BannerEl.textContent = `DFM-L04 CO2 LASER BLOCKED (0 B emitted): Toxic/prohibited plies — ${r.co2LaserBlockedPlies.join(', ')}. Switch to Clicker Die or Knife.`;
      } else {
        l04BannerEl.hidden = true;
        clearDataset(l04BannerEl, 'blocked');
      }

      issuesListEl.replaceChildren();
      if (r.dfmIssues.length === 0) {
        issuesListEl.append(createHintText('All 19 Leather & Stitch DFM rules PASS.', 'studio-hint-text'));
      } else {
        for (const iss of r.dfmIssues) {
          const label = getDfmRuleDisplayLabel(iss.ruleId, iss.label);
          issuesListEl.append(
            createFieldGroup(
              `leather-dfm-card leather-dfm-${iss.severity}`,
              `dfm-issue-${iss.ruleId}`,
              createHintText(`[${iss.ruleId}] ${label}`, 'leather-dfm-card-head'),
              createHintText(iss.message, 'leather-dfm-card-msg'),
              iss.remedy.length > 0 ? createHintText(`Fix: ${iss.remedy}`, 'leather-dfm-card-remedy') : null,
            ),
          );
        }
      }

      const cobra = r.cobraClass4Setup;
      const cobraTxt =
        cobra !== null
          ? `Cobra Class 4: Nm ${String(cobra.needleSizeMetric)} (#${String(cobra.needleSizeSinger)}) ${cobra.needlePointCode} · ${cobra.spiRange}`
          : '';
      const laceTxt =
        r.bomSummary.laceId !== null ? ` · Lace ${r.bomSummary.laceLengthM.toFixed(2)} m` : '';
      bomEl.textContent = `Thread ${r.bomSummary.threadLengthM.toFixed(2)} m (${String(r.bomSummary.stitchCount)} st)${laceTxt}${cobraTxt.length > 0 ? ` · ${cobraTxt}` : ''}`;
    };
  }
}
