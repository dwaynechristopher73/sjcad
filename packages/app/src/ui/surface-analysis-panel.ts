/**
 * Floating `Surface & Analysis` Inspector Panel (`M4.1` 5 `U-02` Surface Analysis Overlays +
 * NURBS Surface Presets + `M5.1` 500-Part `THREE.InstancedMesh` Viewport Preview Toggle).
 *
 * Hidden by default (`0.0000%` idle drift on `01`–`07` goldens).
 * Strictly zero runtime imports from `@sjcad/kernel` root barrel (`P-18` guard).
 */

import type { FeatureId } from '@sjcad/kernel';
import { createEl } from './dom.js';
import type { WorkbenchState } from './state.js';
import type {
  CurvatureMetricChannel,
  SurfaceAnalysisMode,
} from '../viewport/surface-analysis-overlay.js';
import type {
  NurbsPreviewPreset,
  NurbsPreviewResultPayload,
  SurfaceAnalysisRequestParams,
  SurfaceAnalysisResultPayload,
} from '../worker/protocol.js';

export type SurfaceAnalysisSourceKind = 'active-body' | NurbsPreviewPreset;

export interface SurfaceAnalysisPanelCallbacks {
  readonly onClose: () => void;
  readonly onPreviewNurbs: (preset: NurbsPreviewPreset) => void;
  readonly onRunAnalysis: (params: SurfaceAnalysisRequestParams) => void;
  readonly onClearAnalysis: () => void;
  readonly onToggleInstancedPreview: (enable: boolean) => void;
}

export interface SurfaceAnalysisRuntimeState {
  readonly open: boolean;
  readonly busy: boolean;
  readonly activeSource: SurfaceAnalysisSourceKind;
  readonly activeMode: SurfaceAnalysisMode;
  readonly nurbsPreview: NurbsPreviewResultPayload | null;
  readonly analysisResult: SurfaceAnalysisResultPayload | null;
  readonly error: string | null;
  readonly instancedPreviewActive: boolean;
  readonly instancedSummary: string | null;
}

export class SurfaceAnalysisPanel {
  readonly element: HTMLElement;
  readonly #callbacks: SurfaceAnalysisPanelCallbacks;

  readonly #errorEl: HTMLDivElement;
  readonly #sourceSelect: HTMLSelectElement;
  readonly #previewNurbsBtn: HTMLButtonElement;
  readonly #nurbsStatusEl: HTMLDivElement;

  readonly #modeButtons: Record<SurfaceAnalysisMode, HTMLButtonElement>;
  readonly #zebraOptsRow: HTMLDivElement;
  readonly #zebraStripesInput: HTMLInputElement;
  readonly #zebraAxisSelect: HTMLSelectElement;
  readonly #curvatureOptsRow: HTMLDivElement;
  readonly #curvatureChannelSelect: HTMLSelectElement;
  readonly #combOptsRow: HTMLDivElement;
  readonly #combScaleInput: HTMLInputElement;
  readonly #draftOptsRow: HTMLDivElement;
  readonly #draftMinDegInput: HTMLInputElement;
  readonly #draftPullSelect: HTMLSelectElement;
  readonly #deviationHintEl: HTMLDivElement;

  readonly #runBtn: HTMLButtonElement;
  readonly #clearBtn: HTMLButtonElement;
  readonly #summaryReadout: HTMLDivElement;
  readonly #undercutBadge: HTMLSpanElement;

  readonly #instancedToggleBtn: HTMLButtonElement;
  readonly #instancedStatusEl: HTMLDivElement;

  #selectedMode: SurfaceAnalysisMode = 'draft';
  #selectedFeatureId: FeatureId | null = null;
  #instancedActive = false;

  constructor(callbacks: SurfaceAnalysisPanelCallbacks) {
    this.#callbacks = callbacks;

    const closeBtn = createEl('button', {
      className: 'studio-close-btn',
      text: '×',
      title: 'Close Surface & Analysis Panel (Esc)',
      testId: 'surface-analysis-close-btn',
      attrs: { type: 'button', 'aria-label': 'Close Surface & Analysis Panel' },
    });
    closeBtn.addEventListener('click', () => callbacks.onClose());

    const header = createEl(
      'div',
      { className: 'studio-drawer-header' },
      createEl('span', { className: 'studio-drawer-title', text: 'SURFACE & ANALYSIS (M4.1 / M5.1)' }),
      closeBtn,
    );

    this.#errorEl = createEl('div', {
      className: 'studio-alert',
      testId: 'sa-error',
      attrs: { role: 'alert' },
    });
    this.#errorEl.hidden = true;

    // Section 1: Source & NURBS Preview
    this.#sourceSelect = createEl(
      'select',
      {
        className: 'studio-select studio-input-grow',
        testId: 'sa-source-select',
        attrs: { 'aria-label': 'Analysis surface source' },
      },
      createEl('option', { text: 'Active 3D Solid Body', attrs: { value: 'active-body' } }),
      createEl('option', { text: 'NURBS Gordon NetworkSrf (M4.1)', attrs: { value: 'network' } }),
      createEl('option', { text: 'NURBS Lofted Patch (M4.1)', attrs: { value: 'lofted' } }),
      createEl('option', { text: 'NURBS Ruled Patch (M4.1)', attrs: { value: 'ruled' } }),
    );
    this.#previewNurbsBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Preview Patch',
      testId: 'sa-preview-nurbs-btn',
      attrs: { type: 'button' },
    });
    this.#previewNurbsBtn.addEventListener('click', () => {
      const val = this.#sourceSelect.value;
      const preset: NurbsPreviewPreset =
        val === 'ruled' || val === 'lofted' || val === 'network' ? val : 'network';
      this.#sourceSelect.value = preset;
      callbacks.onPreviewNurbs(preset);
    });
    this.#nurbsStatusEl = createEl('div', {
      className: 'studio-hint-text',
      text: 'Inspect active solid or preview an exact M4.1 NURBS patch.',
      testId: 'sa-nurbs-status',
    });

    // Section 2: 5 U-02 Analysis Modes
    const makeModeBtn = (mode: SurfaceAnalysisMode, label: string): HTMLButtonElement => {
      const btn = createEl('button', {
        className: 'studio-btn sa-mode-btn',
        text: label,
        testId: `sa-mode-${mode}`,
        attrs: { type: 'button' },
      });
      btn.addEventListener('click', () => {
        this.#selectedMode = mode;
        this.#syncModeVisibility();
      });
      return btn;
    };

    this.#modeButtons = {
      zebra: makeModeBtn('zebra', 'Zebra'),
      curvature: makeModeBtn('curvature', 'Curvature'),
      comb: makeModeBtn('comb', '3D Comb'),
      draft: makeModeBtn('draft', 'Draft (OR-03)'),
      deviation: makeModeBtn('deviation', 'Deviation'),
    };

    this.#zebraStripesInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'sa-zebra-stripes',
      attrs: { type: 'number', value: '12', min: '2', max: '48', 'aria-label': 'Zebra stripe count' },
    });
    this.#zebraAxisSelect = createEl(
      'select',
      { className: 'studio-select', testId: 'sa-zebra-axis', attrs: { 'aria-label': 'Zebra stripe axis' } },
      createEl('option', { text: 'Y Axis', attrs: { value: 'Y' } }),
      createEl('option', { text: 'X Axis', attrs: { value: 'X' } }),
      createEl('option', { text: 'Z Axis', attrs: { value: 'Z' } }),
    );
    this.#zebraOptsRow = createEl(
      'div',
      { className: 'studio-row' },
      createEl('span', { className: 'studio-inline-label', text: 'Stripes' }),
      this.#zebraStripesInput,
      this.#zebraAxisSelect,
    );

    this.#curvatureChannelSelect = createEl(
      'select',
      {
        className: 'studio-select studio-input-grow',
        testId: 'sa-curvature-channel',
        attrs: { 'aria-label': 'Curvature channel' },
      },
      createEl('option', { text: 'Gaussian Curvature (K)', attrs: { value: 'gaussian' } }),
      createEl('option', { text: 'Mean Curvature (H)', attrs: { value: 'mean' } }),
      createEl('option', { text: 'Min Principal (kMin)', attrs: { value: 'kMin' } }),
      createEl('option', { text: 'Max Principal (kMax)', attrs: { value: 'kMax' } }),
    );
    this.#curvatureOptsRow = createEl(
      'div',
      { className: 'studio-row' },
      createEl('span', { className: 'studio-inline-label', text: 'Metric' }),
      this.#curvatureChannelSelect,
    );

    this.#combScaleInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'sa-comb-scale',
      attrs: { type: 'number', value: '160', min: '1', max: '500', 'aria-label': 'Curvature comb scale' },
    });
    this.#combOptsRow = createEl(
      'div',
      { className: 'studio-row' },
      createEl('span', { className: 'studio-inline-label', text: 'Quill Scale' }),
      this.#combScaleInput,
    );

    this.#draftMinDegInput = createEl('input', {
      className: 'studio-input studio-input-narrow',
      testId: 'sa-draft-min-deg',
      attrs: { type: 'number', value: '2', step: '0.5', min: '0', max: '44', 'aria-label': 'Minimum draft angle deg' },
    });
    this.#draftPullSelect = createEl(
      'select',
      { className: 'studio-select', testId: 'sa-draft-pull', attrs: { 'aria-label': 'Pull direction' } },
      createEl('option', { text: '+Z Pull', attrs: { value: '+Z' } }),
      createEl('option', { text: '-Z Pull', attrs: { value: '-Z' } }),
      createEl('option', { text: '+Y Pull', attrs: { value: '+Y' } }),
      createEl('option', { text: '+X Pull', attrs: { value: '+X' } }),
    );
    this.#draftOptsRow = createEl(
      'div',
      { className: 'studio-row' },
      createEl('span', { className: 'studio-inline-label', text: 'Min Draft°' }),
      this.#draftMinDegInput,
      this.#draftPullSelect,
    );

    this.#deviationHintEl = createEl('div', {
      className: 'studio-hint-text',
      text: 'Measures signed/unsigned deviation against offset reference surface (min/max/RMS mm).',
    });

    this.#runBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Run Surface Analysis',
      testId: 'sa-run-btn',
      attrs: { type: 'button' },
    });
    this.#runBtn.addEventListener('click', () => this.#triggerAnalysis());

    this.#clearBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Clear',
      testId: 'sa-clear-btn',
      attrs: { type: 'button' },
    });
    this.#clearBtn.addEventListener('click', () => callbacks.onClearAnalysis());

    this.#summaryReadout = createEl('div', {
      className: 'studio-status-line',
      text: 'Select a mode and click Run Surface Analysis.',
      testId: 'sa-summary-readout',
    });
    this.#undercutBadge = createEl('span', {
      className: 'studio-badge',
      text: 'Idle',
      testId: 'sa-undercut-badge',
    });

    // Section 3: M5.1 Instanced Assembly Viewport Preview
    this.#instancedToggleBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: '500-Part Instanced Preview',
      testId: 'sa-instanced-preview-btn',
      attrs: { type: 'button' },
    });
    this.#instancedToggleBtn.addEventListener('click', () => {
      callbacks.onToggleInstancedPreview(!this.#instancedActive);
    });
    this.#instancedStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Renders 500 SE(3) instances across OCCT-tessellated prototypes via THREE.InstancedMesh.',
      testId: 'sa-instanced-status',
    });

    const body = createEl(
      'div',
      { className: 'studio-drawer-body' },
      this.#errorEl,
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'TARGET & NURBS SURFACE PRESETS (M4.1)' }),
        createEl('div', { className: 'studio-row' }, this.#sourceSelect, this.#previewNurbsBtn),
        this.#nurbsStatusEl,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: '5 U-02 SURFACE ANALYSIS TOOLS' }),
        createEl(
          'div',
          { className: 'sa-mode-grid' },
          this.#modeButtons.zebra,
          this.#modeButtons.curvature,
          this.#modeButtons.comb,
          this.#modeButtons.draft,
          this.#modeButtons.deviation,
        ),
        this.#zebraOptsRow,
        this.#curvatureOptsRow,
        this.#combOptsRow,
        this.#draftOptsRow,
        this.#deviationHintEl,
        createEl('div', { className: 'studio-row' }, this.#runBtn, this.#clearBtn),
        createEl(
          'div',
          { className: 'studio-metric-row', testId: 'sa-metrics' },
          createEl('span', { className: 'studio-metric-k', text: 'Status:' }),
          this.#undercutBadge,
        ),
        this.#summaryReadout,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'M5.1 THREE.INSTANCEDMESH VIEWPORT (A-03 / P-10)' }),
        createEl('div', { className: 'studio-row' }, this.#instancedToggleBtn),
        this.#instancedStatusEl,
      ),
    );

    this.element = createEl(
      'section',
      {
        className: 'studio-drawer sa-panel',
        testId: 'surface-analysis-panel',
        attrs: { 'aria-label': 'Surface & Analysis Inspector Panel' },
      },
      header,
      body,
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.#syncModeVisibility();
  }

  #syncModeVisibility(): void {
    for (const mode of ['zebra', 'curvature', 'comb', 'draft', 'deviation'] as const) {
      this.#modeButtons[mode].classList.toggle('active', mode === this.#selectedMode);
    }
    this.#zebraOptsRow.hidden = this.#selectedMode !== 'zebra';
    this.#curvatureOptsRow.hidden = this.#selectedMode !== 'curvature';
    this.#combOptsRow.hidden = this.#selectedMode !== 'comb';
    this.#draftOptsRow.hidden = this.#selectedMode !== 'draft';
    this.#deviationHintEl.hidden = this.#selectedMode !== 'deviation';
  }

  #triggerAnalysis(): void {
    const srcVal = this.#sourceSelect.value;
    const isNurbs = srcVal === 'ruled' || srcVal === 'lofted' || srcVal === 'network';
    const pullMap: Record<string, readonly [number, number, number]> = {
      '+Z': [0, 0, 1],
      '-Z': [0, 0, -1],
      '+Y': [0, 1, 0],
      '+X': [1, 0, 0],
    };
    const zebraAxisMap: Record<string, readonly [number, number, number]> = {
      X: [1, 0, 0],
      Y: [0, 1, 0],
      Z: [0, 0, 1],
    };

    const params: SurfaceAnalysisRequestParams = {
      mode: this.#selectedMode,
      ...(isNurbs
        ? { nurbsPreset: srcVal }
        : this.#selectedFeatureId !== null
          ? { featureId: this.#selectedFeatureId }
          : {}),
      stripeCount: Math.max(2, Number(this.#zebraStripesInput.value) || 12),
      stripeAxis: zebraAxisMap[this.#zebraAxisSelect.value] ?? [0, 1, 0],
      curvatureChannel: this.#curvatureChannelSelect.value as CurvatureMetricChannel,
      combScale: Math.max(1, Number(this.#combScaleInput.value) || 24),
      minDraftAngleDeg: Math.max(0, Number(this.#draftMinDegInput.value) || 2),
      pullDirection: pullMap[this.#draftPullSelect.value] ?? [0, 0, 1],
    };
    this.#callbacks.onRunAnalysis(params);
  }

  render(wb: WorkbenchState, runtime: SurfaceAnalysisRuntimeState): void {
    this.#selectedFeatureId = wb.selectedFeatureId;
    this.#instancedActive = runtime.instancedPreviewActive;
    this.element.hidden = !runtime.open || wb.sketchMode === 'editing';
    if (!runtime.open) {
      return;
    }

    const disabled = wb.busy || runtime.busy || wb.appStatus !== 'ready';
    this.#previewNurbsBtn.disabled = disabled;
    this.#runBtn.disabled = disabled;
    this.#clearBtn.disabled = disabled;
    this.#instancedToggleBtn.disabled = disabled;

    if (runtime.error !== null) {
      this.#errorEl.hidden = false;
      this.#errorEl.textContent = runtime.error;
    } else {
      this.#errorEl.hidden = true;
    }

    if (runtime.nurbsPreview !== null) {
      const np = runtime.nurbsPreview;
      this.#nurbsStatusEl.textContent = `${np.title} · ${String(np.triangleCount)} tris · ${np.notes}`;
    }

    const res = runtime.analysisResult;
    if (res !== null) {
      this.#summaryReadout.textContent = res.summary;
      this.#summaryReadout.dataset['mode'] = res.mode;
      if (res.mode === 'draft' && res.draftStats !== undefined) {
        const ds = res.draftStats;
        this.#undercutBadge.dataset['hasUndercut'] = String(ds.hasUndercut);
        this.#undercutBadge.dataset['undercutCount'] = String(ds.undercutCount);
        this.#undercutBadge.textContent = ds.hasUndercut
          ? `UNDERCUT (${String(ds.undercutFaceCount)} face / ${String(ds.undercutCount)} pts)`
          : `CLEAR (${String(ds.positiveCount)} pos / ${String(ds.neutralCount)} neut)`;
      } else {
        delete this.#undercutBadge.dataset['hasUndercut'];
        delete this.#undercutBadge.dataset['undercutCount'];
        this.#undercutBadge.textContent = `${res.mode.toUpperCase()} READY (${String(res.sampleCount)} samples)`;
      }
    } else {
      this.#undercutBadge.textContent = 'Idle';
      delete this.#undercutBadge.dataset['hasUndercut'];
      delete this.#undercutBadge.dataset['undercutCount'];
    }

    this.#instancedToggleBtn.textContent = runtime.instancedPreviewActive
      ? 'Clear Instanced Preview'
      : '500-Part Instanced Preview';
    this.#instancedStatusEl.dataset['active'] = String(runtime.instancedPreviewActive);
    if (runtime.instancedSummary !== null) {
      this.#instancedStatusEl.textContent = runtime.instancedSummary;
    }
  }
}
