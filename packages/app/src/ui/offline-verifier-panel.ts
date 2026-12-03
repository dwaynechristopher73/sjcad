/**
 * Offline Virtual Machine Accuracy & Preflight Verifier Panel (`OR-15`, `ADR 025` §3).
 *
 * Strictly zero runtime imports from `@sjcad/{interchange,leather,horology,assembly,cam}` or
 * `@sjcad/kernel` root barrel (`P-18` Single-Side Worker Import Guard).
 */

import { fromCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import type {
  CalibrationCouponId,
  OfflineArtifactFormat,
  ShopCalibrationOverlayInput,
  VirtualMachinePresetV1,
} from '@sjcad/interchange';
import {
  getShopCalibrationDomainStatuses,
  type ShopCalibrationProfileV1,
} from '../persistence/shop-calibration-store.js';
import type {
  GenerateCalibrationCouponResultPayload,
  VerifyMachineArtifactResultPayload,
} from '../worker/protocol.js';
import { createEl } from './dom.js';
import {
  createActionButton,
  createButtonRow,
  createCatalogSelectField,
  createDrawerHeader,
  createPanelSection,
  createStatusBanner,
  populateSelectOptions,
} from './panel-helpers.js';

export interface OfflineVerifierCallbacks {
  readonly onClose: () => void;
  readonly onRunVerify: (machinePresetId: string, format: OfflineArtifactFormat) => void;
  readonly onDownloadCertificate: (kind: 'json' | 'md' | 'html') => void;
  readonly onDownloadOverlaySvg: () => void;
  readonly onGenerateCoupon: (couponId: CalibrationCouponId) => void;
}

export interface OfflineVerifierPanelState {
  readonly open: boolean;
  readonly busy: boolean;
  readonly error: string | null;
  readonly presets: readonly VirtualMachinePresetV1[];
  readonly selectedPresetId: string;
  readonly selectedFormat: OfflineArtifactFormat;
  readonly result: VerifyMachineArtifactResultPayload | null;
  readonly lastCoupon: GenerateCalibrationCouponResultPayload | null;
  readonly displayUnit?: DisplayUnit | undefined;
}

export function defaultFormatForMachinePreset(presetId: string): OfflineArtifactFormat {
  if (presetId.includes('trotec') || presetId.includes('co2')) return 'svg';
  if (presetId.includes('haas') || presetId.includes('tormach') || presetId.includes('cnc-')) return 'gcode';
  if (presetId.includes('clicker') || presetId.includes('schwabe')) return 'dxf';
  if (presetId.includes('plotter')) return 'hpgl';
  if (presetId.includes('bridgeport')) return 'dro-sheet';
  if (presetId.includes('tajima')) return 'dst';
  return 'stl';
}

export function filterOwnerCalibratedOverlay(
  profile: ShopCalibrationProfileV1,
): ShopCalibrationOverlayInput {
  const st = getShopCalibrationDomainStatuses(profile);
  return {
    ...(st.laser === 'owner-calibrated' && profile.laser !== undefined ? { laser: profile.laser } : {}),
    ...(st.casting === 'owner-calibrated' && profile.casting !== undefined ? { casting: profile.casting } : {}),
    ...(st.cnc === 'owner-calibrated' && profile.cnc !== undefined ? { cnc: profile.cnc } : {}),
  };
}

export function formatVerifierLengthParity(mm: number, unit: DisplayUnit): string {
  if (!Number.isFinite(mm)) return '∞';
  const val = fromCanonicalMm(mm, unit);
  if (unit === 'um') return `${val.toFixed(1)} µm`;
  if (unit === 'in') return `${val.toFixed(4)} in`;
  return `${val.toFixed(4)} mm`;
}

export class OfflineVerifierPanel {
  readonly element: HTMLElement;
  readonly #callbacks: OfflineVerifierCallbacks;
  readonly #errorEl: HTMLDivElement;
  readonly #presetSel: HTMLSelectElement;
  readonly #formatSel: HTMLSelectElement;
  readonly #runBtn: HTMLButtonElement;
  readonly #provenanceEl: HTMLDivElement;
  readonly #airCutEl: HTMLDivElement;
  readonly #verdictEl: HTMLDivElement;
  readonly #maxErrEl: HTMLDivElement;
  readonly #dimListEl: HTMLDivElement;
  readonly #checkListEl: HTMLDivElement;
  readonly #jsonBtn: HTMLButtonElement;
  readonly #mdBtn: HTMLButtonElement;
  readonly #htmlBtn: HTMLButtonElement;
  readonly #overlayBtn: HTMLButtonElement;
  readonly #couponStatusEl: HTMLDivElement;
  #populatedPresets = false;

  constructor(callbacks: OfflineVerifierCallbacks) {
    this.#callbacks = callbacks;
    this.#errorEl = createStatusBanner('vm-error');
    this.#presetSel = createCatalogSelectField({
      testId: 'vm-preset-select',
      ariaLabel: 'Virtual Machine Preset',
      catalogKey: 'vm-preset-select',
      defaultValue: 'elegoo-saturn-4-ultra',
    });
    this.#formatSel = createCatalogSelectField({
      testId: 'vm-format-select',
      ariaLabel: 'Artifact Format to Verify',
      catalogKey: 'vm-format-select',
      defaultValue: 'stl',
    });
    this.#presetSel.addEventListener('change', () => {
      this.#formatSel.value = defaultFormatForMachinePreset(this.#presetSel.value);
    });
    this.#runBtn = createActionButton(
      'Run Offline Verification',
      'vm-run-verify-btn',
      () =>
        this.#callbacks.onRunVerify(
          this.#presetSel.value,
          this.#formatSel.value as OfflineArtifactFormat,
        ),
      'studio-btn studio-btn-primary',
    );
    this.#provenanceEl = createEl('div', {
      className: 'studio-badge-warn',
      text: 'Calibration: virtual-reference-default',
      testId: 'vm-provenance-badge',
    });
    this.#airCutEl = createEl('div', {
      className: 'studio-badge-warn',
      testId: 'vm-aircut-banner',
    });
    this.#airCutEl.hidden = true;
    this.#verdictEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Select a virtual machine and click Run Offline Verification.',
      testId: 'vm-verdict-badge',
    });
    this.#maxErrEl = createEl('div', {
      className: 'studio-hint-text',
      text: 'Max Dim Error: —',
      testId: 'vm-max-error',
    });
    this.#dimListEl = createEl('div', { className: 'vm-list', testId: 'vm-dim-list' });
    this.#checkListEl = createEl('div', { className: 'vm-list', testId: 'vm-check-list' });

    this.#jsonBtn = createActionButton('Cert JSON', 'vm-export-json-btn', () =>
      this.#callbacks.onDownloadCertificate('json'),
    );
    this.#mdBtn = createActionButton('Cert MD', 'vm-export-md-btn', () =>
      this.#callbacks.onDownloadCertificate('md'),
    );
    this.#htmlBtn = createActionButton('Cert HTML', 'vm-export-html-btn', () =>
      this.#callbacks.onDownloadCertificate('html'),
    );
    this.#overlayBtn = createActionButton('1:1 Overlay SVG', 'vm-export-overlay-btn', () =>
      this.#callbacks.onDownloadOverlaySvg(),
    );
    this.#couponStatusEl = createEl('div', {
      className: 'studio-hint-text',
      text: 'Download physical Measurement Kit coupons to calibrate real shop hardware.',
      testId: 'vm-coupon-status',
    });

    const body = createEl(
      'div',
      { className: 'studio-body' },
      this.#errorEl,
      createPanelSection(
        'VIRTUAL MACHINE & ARTIFACT',
        createEl('div', { className: 'studio-row' }, this.#presetSel),
        createEl('div', { className: 'studio-row' }, this.#formatSel),
        createButtonRow('studio-row', this.#runBtn),
        this.#provenanceEl,
        this.#airCutEl,
      ),
      createPanelSection(
        'ACCURACY VERDICT & CHECKS',
        this.#verdictEl,
        this.#maxErrEl,
        this.#dimListEl,
        this.#checkListEl,
        createButtonRow('studio-row', this.#jsonBtn, this.#mdBtn, this.#htmlBtn),
        createButtonRow('studio-row', this.#overlayBtn),
      ),
      createPanelSection(
        '1-CLICK CALIBRATION COUPONS',
        createButtonRow(
          'studio-row',
          createActionButton('Laser Test 1', 'vm-coupon-laser-btn', () =>
            this.#callbacks.onGenerateCoupon('laser-kerf-test-1'),
          ),
          createActionButton('Mold Bar Test 2', 'vm-coupon-mold-btn', () =>
            this.#callbacks.onGenerateCoupon('mold-cast-bar-test-2'),
          ),
        ),
        createButtonRow(
          'studio-row',
          createActionButton('3DP XYZ Cube', 'vm-coupon-cube-btn', () =>
            this.#callbacks.onGenerateCoupon('printer-xyz-cube-3dp'),
          ),
          createActionButton('CNC Test 6', 'vm-coupon-cnc-btn', () =>
            this.#callbacks.onGenerateCoupon('cnc-pocket-boss-test-6'),
          ),
        ),
        this.#couponStatusEl,
      ),
    );

    this.element = createEl(
      'aside',
      {
        className: 'studio-drawer mach-panel',
        testId: 'offline-verifier-panel',
        attrs: { 'aria-label': 'Offline Virtual Machine Verifier' },
      },
      createDrawerHeader(
        'OFFLINE MACHINE VERIFIER',
        'vm-close-btn',
        'Close Offline Machine Verifier (Esc)',
        () => this.#callbacks.onClose(),
      ),
      body,
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  render(state: OfflineVerifierPanelState): void {
    this.element.hidden = !state.open;
    if (!state.open) return;

    const unit: DisplayUnit = state.displayUnit ?? 'mm';
    if (!this.#populatedPresets && state.presets.length > 0) {
      populateSelectOptions(
        this.#presetSel,
        state.presets.map((p) => ({ value: p.id, label: p.displayName })),
        this.#presetSel.value || state.selectedPresetId,
      );
      this.#populatedPresets = true;
    }

    this.#runBtn.disabled = state.busy;
    this.#errorEl.hidden = state.error === null || state.error.length === 0;
    this.#errorEl.textContent = state.error ?? '';

    const res = state.result;
    const hasRes = res !== null;
    this.#jsonBtn.disabled = !hasRes;
    this.#mdBtn.disabled = !hasRes;
    this.#htmlBtn.disabled = !hasRes;
    this.#overlayBtn.disabled = !hasRes || res.overlaySvg === null;

    if (state.lastCoupon !== null) {
      this.#couponStatusEl.textContent = `Downloaded ${state.lastCoupon.filename} (${state.lastCoupon.nominalSummary})`;
    }

    if (res === null) {
      this.#verdictEl.className = 'studio-status-line';
      this.#verdictEl.textContent = state.busy
        ? 'Running offline verification…'
        : 'Select a virtual machine and click Run Offline Verification.';
      return;
    }

    const r = res.report;
    const cal = r.calibrationProvenance === 'owner-calibrated';
    this.#provenanceEl.className = cal ? 'horo-ok-badge' : 'studio-badge-warn';
    this.#provenanceEl.textContent = `Provenance: ${r.calibrationProvenance} · SHA-256 ${r.artifactSha256.slice(0, 12)}…`;

    if (res.stageBAirCutBanner !== null) {
      this.#airCutEl.hidden = false;
      this.#airCutEl.textContent = res.stageBAirCutBanner;
    } else {
      this.#airCutEl.hidden = true;
      this.#airCutEl.textContent = '';
    }

    this.#verdictEl.className =
      r.overallStatus === 'PASS'
        ? 'horo-ok-badge'
        : r.overallStatus === 'WARN'
          ? 'studio-badge-warn'
          : 'studio-error-banner';
    this.#verdictEl.textContent = `${r.overallStatus} — ${r.machineDisplayName} (${r.artifactFormat.toUpperCase()})`;
    this.#maxErrEl.textContent = `Max Dim Error: ${formatVerifierLengthParity(r.maxDimensionalErrorMm, unit)} (${res.durationMs.toFixed(1)} ms)`;

    this.#dimListEl.replaceChildren(
      ...r.dimensions.map((d) =>
        createEl('div', {
          className: 'vm-row',
          testId: `vm-dim-${d.axis.toLowerCase()}`,
          text: `${d.axis}: exp ${d.axis === 'Volume' ? `${d.expectedOutputValue.toFixed(2)} mm³` : formatVerifierLengthParity(d.expectedOutputValue, unit)} · err ${d.axis === 'Volume' ? `${d.absoluteError.toFixed(3)} mm³` : formatVerifierLengthParity(d.absoluteError, unit)} [${d.passed ? 'OK' : 'FAIL'}]`,
        }),
      ),
    );
    this.#checkListEl.replaceChildren(
      ...r.checks.map((c) =>
        createEl('div', {
          className: 'vm-row',
          testId: `vm-check-${c.id.toLowerCase()}`,
          text: `[${c.status}] ${c.id}: ${c.measuredSummary}`,
        }),
      ),
    );
  }
}
