/**
 * Compact Shop Calibration Profile Panel (`MEASUREMENT-KIT.md` Tests 1–6, `A5` §4).
 *
 * Strictly zero runtime imports from `@sjcad/{interchange,leather,horology,assembly,cam}` or
 * `@sjcad/kernel` root barrel (`P-18` Single-Side Worker Import Guard). Ready for Phase 9B Track C
 * mounting in `main.ts`.
 */

import { fromCanonicalMm, toCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import { createEl } from './dom.js';
import {
  createActionButton,
  createButtonRow,
  createCatalogSelectField,
  createDrawerHeader,
  createLabeledCheckbox,
  createNumberField,
  createPanelSection,
  createSelectField,
  createStatusBanner,
} from './panel-helpers.js';
import { UI_MOLD_COMP_QUICK_PRESETS } from './m34c-drafts.js';
import {
  getShopCalibrationDomainStatuses,
  validateShopCalibrationProfile,
  type CalibrationCncDialect,
  type CalibrationSourceTag,
  type MaterialCompensationCalibrationEntry,
  type ShopCalibrationProfileV1,
} from '../persistence/shop-calibration-store.js';

export interface CalibrationPanelCallbacks {
  readonly onClose: () => void;
  readonly onSaveProfile: (profile: ShopCalibrationProfileV1) => void;
  readonly onExportProfile: (profile: ShopCalibrationProfileV1) => void;
  readonly onImportProfileJson: (json: string) => void;
  readonly onResetProfile: () => void;
}

export interface CalibrationPanelState {
  readonly open: boolean;
  readonly profile: ShopCalibrationProfileV1;
  readonly error: string | null;
  readonly statusMessage: string | null;
  readonly displayUnit?: DisplayUnit | undefined;
}

function unitTag(u: DisplayUnit): string {
  return u === 'um' ? 'µm' : u;
}

function fmtInputLen(mm: number, u: DisplayUnit): string {
  const d = u === 'in' ? 4 : u === 'um' ? 1 : 4;
  return String(Number(fromCanonicalMm(mm, u).toFixed(d)));
}

function applyDomainBadge(el: HTMLDivElement, label: string, tag: CalibrationSourceTag): void {
  const cal = tag === 'owner-calibrated';
  el.className = cal ? 'horo-ok-badge' : 'studio-badge-warn';
  el.dataset['sourceTag'] = tag;
  el.textContent = `${label}: ${cal ? 'owner-calibrated' : 'reference-default'}`;
}

export class CalibrationPanel {
  readonly element: HTMLElement;
  readonly #callbacks: CalibrationPanelCallbacks;
  readonly #errorEl: HTMLDivElement;
  readonly #statusEl: HTMLDivElement;
  readonly #badges: Readonly<Record<'laser' | 'casting' | 'leather' | 'sheetMetal' | 'cnc' | 'horology', HTMLDivElement>>;

  // Test 1 — Laser
  readonly #laserKerfIn: HTMLInputElement;
  readonly #laserKerfLbl: HTMLLabelElement;
  readonly #laserCalChk: HTMLInputElement;

  // Test 2 — Casting
  readonly #castAlloySel: HTMLSelectElement;
  readonly #castScaleIn: HTMLInputElement;
  readonly #castCalChk: HTMLInputElement;

  // Tests 3 & 4 — Leather
  readonly #leatherAlongIn: HTMLInputElement;
  readonly #leatherAcrossIn: HTMLInputElement;
  readonly #leatherWetIn: HTMLInputElement;
  readonly #leatherCalChk: HTMLInputElement;

  // Test 5 — Sheet Metal
  readonly #smAlloySel: HTMLSelectElement;
  readonly #smKFactorIn: HTMLInputElement;
  readonly #smCalChk: HTMLInputElement;

  // Test 6 — CNC
  readonly #cncDialectSel: HTMLSelectElement;
  readonly #cncAirCutChk: HTMLInputElement;
  readonly #cncErrIn: HTMLInputElement;
  readonly #cncErrLbl: HTMLLabelElement;
  readonly #cncCalChk: HTMLInputElement;

  // Horology
  readonly #horoInterfIn: HTMLInputElement;
  readonly #horoInterfLbl: HTMLLabelElement;
  readonly #horoVerifiedChk: HTMLInputElement;

  // OR-16 Material Compensation Override
  readonly #matIdSel: HTMLSelectElement;
  readonly #matScaleIn: HTMLInputElement;
  readonly #matCalChk: HTMLInputElement;

  readonly #importInput: HTMLInputElement;

  #displayUnit: DisplayUnit = 'mm';
  #profile: ShopCalibrationProfileV1 | null = null;
  #laserKerfMm = 0.14;
  #cncErrMm = 0.025;
  #horoInterfMm = 0.01;
  #lastProfileSig = '';

  constructor(callbacks: CalibrationPanelCallbacks) {
    this.#callbacks = callbacks;

    this.#errorEl = createStatusBanner('cal-error');
    this.#statusEl = createEl('div', { className: 'studio-status-line', text: 'Configure shop measurements from MEASUREMENT-KIT Tests 1–6.', testId: 'cal-status' });

    const mkBadge = (testId: string): HTMLDivElement =>
      createEl('div', { className: 'studio-badge-warn', testId, dataset: { sourceTag: 'reference-default' } });

    this.#badges = {
      laser: mkBadge('cal-badge-laser'),
      casting: mkBadge('cal-badge-casting'),
      leather: mkBadge('cal-badge-leather'),
      sheetMetal: mkBadge('cal-badge-sheet-metal'),
      cnc: mkBadge('cal-badge-cnc'),
      horology: mkBadge('cal-badge-horology'),
    };

    // Test 1 — Laser
    this.#laserKerfIn = createNumberField({ testId: 'cal-laser-kerf', ariaLabel: 'Laser Kerf', value: 0.14, step: 'any', className: 'studio-input mach-num-sm' });
    this.#laserKerfIn.addEventListener('input', () => {
      const n = Number(this.#laserKerfIn.value);
      this.#laserKerfMm = Number.isFinite(n) ? toCanonicalMm(n, this.#displayUnit) : Number.NaN;
    });
    this.#laserKerfLbl = createEl('label', { className: 'mach-field-lbl', text: 'Kerf (mm)' }, this.#laserKerfIn);
    const laserCal = createLabeledCheckbox('Measured (Test 1)', 'cal-laser-calibrated', false, undefined, 'mach-check-label');
    this.#laserCalChk = laserCal.checkbox;

    // Test 2 — Casting
    this.#castAlloySel = createCatalogSelectField({ testId: 'cal-casting-alloy', ariaLabel: 'Casting Alloy', catalogKey: 'cal-casting-alloy', defaultValue: 'C83600' });
    this.#castScaleIn = createNumberField({ testId: 'cal-casting-stotal', ariaLabel: 'Casting Scale Factor', value: 1.0156, step: '0.0005', className: 'studio-input mach-num-sm' });
    const castCal = createLabeledCheckbox('Measured (Test 2)', 'cal-casting-calibrated', false, undefined, 'mach-check-label');
    this.#castCalChk = castCal.checkbox;

    // Tests 3 & 4 — Leather
    this.#leatherAlongIn = createNumberField({ testId: 'cal-leather-along', ariaLabel: 'Along Stretch %', value: 2.0, step: '0.5', className: 'studio-input mach-num-sm' });
    this.#leatherAcrossIn = createNumberField({ testId: 'cal-leather-across', ariaLabel: 'Across Stretch %', value: 4.5, step: '0.5', className: 'studio-input mach-num-sm' });
    this.#leatherWetIn = createNumberField({ testId: 'cal-leather-wetmold', ariaLabel: 'Wet-Mold Limit %', value: 18.0, step: '1', className: 'studio-input mach-num-sm' });
    const leatherCal = createLabeledCheckbox('Measured (Tests 3–4)', 'cal-leather-calibrated', false, undefined, 'mach-check-label');
    this.#leatherCalChk = leatherCal.checkbox;

    // Test 5 — Sheet Metal
    this.#smAlloySel = createCatalogSelectField({
      testId: 'cal-sm-alloy',
      ariaLabel: 'Sheet Metal Alloy',
      catalogKey: 'cal-sm-alloy',
      defaultValue: 'mild_steel_crs',
      onChange: (alloy) => this.#syncSheetMetalAlloy(alloy),
    });
    this.#smKFactorIn = createNumberField({ testId: 'cal-sm-kfactor', ariaLabel: 'Empirical K-Factor', value: 0.4, step: '0.01', min: '0.05', max: '0.95', className: 'studio-input mach-num-sm' });
    const smCal = createLabeledCheckbox('Measured (Test 5)', 'cal-sm-calibrated', false, undefined, 'mach-check-label');
    this.#smCalChk = smCal.checkbox;

    // Test 6 — CNC
    this.#cncDialectSel = createCatalogSelectField<CalibrationCncDialect>({ testId: 'cal-cnc-dialect', ariaLabel: 'Preferred CNC Dialect', catalogKey: 'cal-cnc-dialect', defaultValue: 'haas-ngc' });
    const airCut = createLabeledCheckbox('Stage B Air-Cut PASS', 'cal-cnc-aircut', false, undefined, 'mach-check-label');
    this.#cncAirCutChk = airCut.checkbox;
    this.#cncErrIn = createNumberField({ testId: 'cal-cnc-coupon-err', ariaLabel: 'Stage C Max Coupon Error', value: 0.025, step: 'any', className: 'studio-input mach-num-sm' });
    this.#cncErrIn.addEventListener('input', () => {
      const n = Number(this.#cncErrIn.value);
      this.#cncErrMm = Number.isFinite(n) ? toCanonicalMm(n, this.#displayUnit) : Number.NaN;
    });
    this.#cncErrLbl = createEl('label', { className: 'mach-field-lbl', text: 'Max Err (mm)' }, this.#cncErrIn);
    const cncCal = createLabeledCheckbox('Owner-Calibrated (Test 6)', 'cal-cnc-calibrated', false, undefined, 'mach-check-label');
    this.#cncCalChk = cncCal.checkbox;

    // Horology
    this.#horoInterfIn = createNumberField({ testId: 'cal-horo-interference', ariaLabel: 'Jewel Press-Fit Interference', value: 0.01, step: 'any', className: 'studio-input mach-num-sm' });
    this.#horoInterfIn.addEventListener('input', () => {
      const n = Number(this.#horoInterfIn.value);
      this.#horoInterfMm = Number.isFinite(n) ? toCanonicalMm(n, this.#displayUnit) : Number.NaN;
    });
    this.#horoInterfLbl = createEl('label', { className: 'mach-field-lbl', text: 'Jewel Press (mm)' }, this.#horoInterfIn);
    const horoVer = createLabeledCheckbox('Normatively Verified', 'cal-horo-verified', false, undefined, 'mach-check-label');
    this.#horoVerifiedChk = horoVer.checkbox;

    // OR-16 Material Compensation Override
    this.#matIdSel = createSelectField({
      testId: 'cal-mat-id',
      ariaLabel: 'Material Compensation Override Target',
      items: UI_MOLD_COMP_QUICK_PRESETS.filter((p) => p.id !== 'none').map((p) => ({
        value: p.id,
        label: p.label,
      })),
    });
    this.#matScaleIn = createNumberField({
      testId: 'cal-mat-scale',
      ariaLabel: 'Material Compensation Scale Factor',
      value: 1.0156,
      step: '0.0005',
      min: '0.5',
      max: '2.0',
      className: 'studio-input mach-num-sm',
    });
    const matCal = createLabeledCheckbox(
      'Owner-Calibrated (OR-16)',
      'cal-mat-calibrated',
      false,
      undefined,
      'mach-check-label',
    );
    this.#matCalChk = matCal.checkbox;
    this.#matIdSel.addEventListener('change', () => {
      const ov = this.#profile?.materials?.compensationOverrides[this.#matIdSel.value];
      if (ov !== undefined) {
        this.#matScaleIn.value = String(Array.isArray(ov.scale) ? ov.scale[0] : ov.scale);
        this.#matCalChk.checked = ov.sourceTag === 'owner-calibrated';
      } else {
        const preset = UI_MOLD_COMP_QUICK_PRESETS.find((p) => p.id === this.#matIdSel.value);
        if (preset !== undefined) this.#matScaleIn.value = String(Number(preset.scale[0].toFixed(6)));
        this.#matCalChk.checked = false;
      }
    });

    this.#importInput = createEl('input', { testId: 'cal-import-input', attrs: { type: 'file', accept: '.json,application/json' } });
    this.#importInput.hidden = true;
    this.#importInput.addEventListener('change', () => {
      const file = this.#importInput.files?.[0];
      if (file === undefined) return;
      void file.text().then((txt) => {
        this.#callbacks.onImportProfileJson(txt);
        this.#importInput.value = '';
      });
    });

    const saveBtn = createActionButton('Save Profile', 'cal-save-btn', () => this.#handleSave(), 'studio-btn studio-btn-accent studio-input-grow');
    const exportBtn = createActionButton('Export JSON', 'cal-export-btn', () => this.#handleExport(), 'studio-btn');
    const importBtn = createActionButton('Import JSON', 'cal-import-btn', () => this.#importInput.click(), 'studio-btn');
    const resetBtn = createActionButton('Reset Defaults', 'cal-reset-btn', () => callbacks.onResetProfile(), 'studio-btn');

    const body = createEl(
      'div',
      { className: 'studio-drawer-body' },
      this.#errorEl,
      this.#statusEl,
      createPanelSection(
        'TEST 1 — LASER KERF',
        this.#badges.laser,
        createEl('div', { className: 'studio-row' }, this.#laserKerfLbl, laserCal.row),
      ),
      createPanelSection(
        'TEST 2 — CASTING SCALE FACTOR',
        this.#badges.casting,
        createEl('div', { className: 'studio-row' }, this.#castAlloySel, this.#castScaleIn),
        castCal.row,
      ),
      createPanelSection(
        'TESTS 3 & 4 — LEATHER STRETCH & WET-MOLD',
        this.#badges.leather,
        createEl(
          'div',
          { className: 'mach-param-grid' },
          createEl('label', { className: 'mach-field-lbl', text: 'Along 0° %' }, this.#leatherAlongIn),
          createEl('label', { className: 'mach-field-lbl', text: 'Across 90° %' }, this.#leatherAcrossIn),
          createEl('label', { className: 'mach-field-lbl', text: 'Wet Limit %' }, this.#leatherWetIn),
        ),
        leatherCal.row,
      ),
      createPanelSection(
        'TEST 5 — SHEET-METAL K-FACTOR',
        this.#badges.sheetMetal,
        createEl('div', { className: 'studio-row' }, this.#smAlloySel, this.#smKFactorIn),
        smCal.row,
      ),
      createPanelSection(
        'TEST 6 — CNC COMMISSIONING (OR-08)',
        this.#badges.cnc,
        createEl('div', { className: 'studio-row' }, this.#cncDialectSel),
        createEl('div', { className: 'studio-row' }, airCut.row, this.#cncErrLbl),
        cncCal.row,
      ),
      createPanelSection(
        'HOROLOGY STANDARDS PROVENANCE',
        this.#badges.horology,
        createEl('div', { className: 'studio-row' }, this.#horoInterfLbl, horoVer.row),
      ),
      createPanelSection(
        'MATERIAL COMPENSATION OVERRIDE (OR-16)',
        createEl('div', { className: 'studio-row' }, this.#matIdSel, this.#matScaleIn),
        matCal.row,
      ),
      createButtonRow('studio-row', saveBtn, exportBtn),
      createButtonRow('studio-row', importBtn, resetBtn, this.#importInput),
    );

    this.element = createEl(
      'aside',
      { className: 'studio-drawer mach-panel', testId: 'calibration-panel', attrs: { 'aria-label': 'Shop Calibration Profile' } },
      createDrawerHeader('SHOP CALIBRATION PROFILE', 'cal-close-btn', 'Close Shop Calibration (Esc)', () => callbacks.onClose()),
      body,
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  #syncSheetMetalAlloy(alloy: string): void {
    const entry = this.#profile?.sheetMetal?.alloyKFactors[alloy];
    if (entry !== undefined) {
      this.#smKFactorIn.value = String(entry.kFactor);
      this.#smCalChk.checked = entry.sourceTag === 'owner-calibrated';
    }
  }

  #applyUnitLabels(u: DisplayUnit): void {
    const t = unitTag(u);
    this.#laserKerfLbl.firstChild!.textContent = `Kerf (${t})`;
    this.#cncErrLbl.firstChild!.textContent = `Max Err (${t})`;
    this.#horoInterfLbl.firstChild!.textContent = `Jewel Press (${t})`;
  }

  #refreshLengthInputs(u: DisplayUnit): void {
    if (Number.isFinite(this.#laserKerfMm)) this.#laserKerfIn.value = fmtInputLen(this.#laserKerfMm, u);
    if (Number.isFinite(this.#cncErrMm)) this.#cncErrIn.value = fmtInputLen(this.#cncErrMm, u);
    if (Number.isFinite(this.#horoInterfMm)) this.#horoInterfIn.value = fmtInputLen(this.#horoInterfMm, u);
  }

  #collectProfile(): ShopCalibrationProfileV1 {
    const base = this.#profile;
    const nowIso = new Date().toISOString();
    const smAlloy = this.#smAlloySel.value;
    const castAlloy = this.#castAlloySel.value;
    const laserTag: CalibrationSourceTag = this.#laserCalChk.checked ? 'owner-calibrated' : 'reference-default';
    const castTag: CalibrationSourceTag = this.#castCalChk.checked ? 'owner-calibrated' : 'reference-default';
    const leatherTag: CalibrationSourceTag = this.#leatherCalChk.checked ? 'owner-calibrated' : 'reference-default';
    const smTag: CalibrationSourceTag = this.#smCalChk.checked ? 'owner-calibrated' : 'reference-default';
    const cncTag: CalibrationSourceTag = this.#cncCalChk.checked ? 'owner-calibrated' : 'reference-default';
    const prevKerf = base?.laser?.kerfEntries[0];

    return {
      schemaVersion: '1.0.0',
      updatedAtIso: nowIso,
      ...(base?.ownerShopLabel !== undefined ? { ownerShopLabel: base.ownerShopLabel } : {}),
      laser: {
        ...(base?.laser?.machineModel !== undefined ? { machineModel: base.laser.machineModel } : {}),
        bedWidthMm: base?.laser?.bedWidthMm ?? 1016,
        bedDepthMm: base?.laser?.bedDepthMm ?? 610,
        kerfEntries: [
          {
            id: prevKerf?.id ?? 'shop-laser-primary',
            materialLabel: prevKerf?.materialLabel ?? 'Primary Shop Material',
            thicknessMm: prevKerf?.thicknessMm ?? 2.0,
            kerfMm: this.#laserKerfMm,
            sourceTag: laserTag,
          },
          ...(base?.laser?.kerfEntries.slice(1) ?? []),
        ],
      },
      casting: {
        ...(base?.casting?.resinPrinterModel !== undefined ? { resinPrinterModel: base.casting.resinPrinterModel } : {}),
        xyPixelUm: base?.casting?.xyPixelUm ?? 22,
        alloyScaleFactors: {
          ...(base?.casting?.alloyScaleFactors ?? {}),
          [castAlloy]: { sTotal: Number(this.#castScaleIn.value), sourceTag: castTag },
        },
      },
      leather: {
        hideOverrides: {
          ...(base?.leather?.hideOverrides ?? {}),
          primary: {
            stretchAlongPct: Number(this.#leatherAlongIn.value),
            stretchAcrossPct: Number(this.#leatherAcrossIn.value),
            wetMoldSafeLimitPct: Number(this.#leatherWetIn.value),
            sourceTag: leatherTag,
          },
        },
      },
      sheetMetal: {
        ...(base?.sheetMetal?.pressBrakeLabel !== undefined ? { pressBrakeLabel: base.sheetMetal.pressBrakeLabel } : {}),
        alloyKFactors: {
          ...(base?.sheetMetal?.alloyKFactors ?? {}),
          [smAlloy]: { kFactor: Number(this.#smKFactorIn.value), sourceTag: smTag },
        },
      },
      cnc: {
        ...(base?.cnc?.machineModel !== undefined ? { machineModel: base.cnc.machineModel } : {}),
        preferredDialect: this.#cncDialectSel.value as CalibrationCncDialect,
        airCutVerified: this.#cncAirCutChk.checked,
        couponMaxErrorMm: this.#cncErrMm,
        sourceTag: cncTag,
      },
      horology: {
        gearStandardId: base?.horology?.gearStandardId ?? 'NIHS-20-02',
        normativelyVerified: this.#horoVerifiedChk.checked,
        jewelPressFitInterferenceMm: this.#horoInterfMm,
      },
      materials: {
        compensationOverrides: {
          ...(base?.materials?.compensationOverrides ?? {}),
          [this.#matIdSel.value]: (() => {
            const s = Number(this.#matScaleIn.value);
            const entry: MaterialCompensationCalibrationEntry = {
              scale: s,
              behavior: s > 1.0005 ? 'shrinkage' : s < 0.9995 ? 'expansion' : 'stable',
              sourceTag: this.#matCalChk.checked ? 'owner-calibrated' : 'reference-default',
            };
            return entry;
          })(),
        },
      },
    };
  }

  #handleSave(): void {
    const candidate = this.#collectProfile();
    const checked = validateShopCalibrationProfile(candidate);
    if (!checked.ok) {
      this.#errorEl.hidden = false;
      this.#errorEl.textContent = checked.errors.join(' ');
      return;
    }
    this.#errorEl.hidden = true;
    this.#errorEl.textContent = '';
    this.#callbacks.onSaveProfile(checked.profile);
  }

  #handleExport(): void {
    const candidate = this.#collectProfile();
    const checked = validateShopCalibrationProfile(candidate);
    if (!checked.ok) {
      this.#errorEl.hidden = false;
      this.#errorEl.textContent = checked.errors.join(' ');
      return;
    }
    this.#callbacks.onExportProfile(checked.profile);
  }

  render(state: CalibrationPanelState, displayUnit?: DisplayUnit): void {
    const nextUnit = displayUnit ?? state.displayUnit ?? 'mm';
    const unitChanged = nextUnit !== this.#displayUnit;
    this.#displayUnit = nextUnit;
    this.#profile = state.profile;

    this.element.hidden = !state.open;
    if (!state.open) {
      if (unitChanged) {
        this.#applyUnitLabels(nextUnit);
        this.#refreshLengthInputs(nextUnit);
      }
      return;
    }

    this.#errorEl.hidden = state.error === null || state.error.length === 0;
    this.#errorEl.textContent = state.error ?? '';
    if (state.statusMessage !== null) {
      this.#statusEl.textContent = state.statusMessage;
    }

    const statuses = getShopCalibrationDomainStatuses(state.profile);
    applyDomainBadge(this.#badges.laser, 'Test 1 Laser', statuses.laser);
    applyDomainBadge(this.#badges.casting, 'Test 2 Casting', statuses.casting);
    applyDomainBadge(this.#badges.leather, 'Tests 3–4 Leather', statuses.leather);
    applyDomainBadge(this.#badges.sheetMetal, 'Test 5 Sheet Metal', statuses.sheetMetal);
    applyDomainBadge(this.#badges.cnc, 'Test 6 CNC', statuses.cnc);
    applyDomainBadge(this.#badges.horology, 'Horology', statuses.horology);

    const sig = JSON.stringify(state.profile);
    if (sig !== this.#lastProfileSig) {
      this.#lastProfileSig = sig;
      const firstKerf = state.profile.laser?.kerfEntries[0];
      if (firstKerf !== undefined) {
        this.#laserKerfMm = firstKerf.kerfMm;
        this.#laserCalChk.checked = firstKerf.sourceTag === 'owner-calibrated';
      }
      const castEntry = state.profile.casting?.alloyScaleFactors[this.#castAlloySel.value];
      if (castEntry !== undefined) {
        this.#castScaleIn.value = String(castEntry.sTotal);
        this.#castCalChk.checked = castEntry.sourceTag === 'owner-calibrated';
      }
      const hideEntry = state.profile.leather?.hideOverrides['primary'];
      if (hideEntry !== undefined) {
        this.#leatherAlongIn.value = String(hideEntry.stretchAlongPct);
        this.#leatherAcrossIn.value = String(hideEntry.stretchAcrossPct);
        this.#leatherWetIn.value = String(hideEntry.wetMoldSafeLimitPct);
        this.#leatherCalChk.checked = hideEntry.sourceTag === 'owner-calibrated';
      }
      this.#syncSheetMetalAlloy(this.#smAlloySel.value);
      if (state.profile.cnc !== undefined) {
        if (state.profile.cnc.preferredDialect !== undefined) {
          this.#cncDialectSel.value = state.profile.cnc.preferredDialect;
        }
        this.#cncAirCutChk.checked = state.profile.cnc.airCutVerified === true;
        this.#cncErrMm = state.profile.cnc.couponMaxErrorMm ?? 0.025;
        this.#cncCalChk.checked = state.profile.cnc.sourceTag === 'owner-calibrated';
      }
      if (state.profile.horology !== undefined) {
        this.#horoInterfMm = state.profile.horology.jewelPressFitInterferenceMm ?? 0.01;
        this.#horoVerifiedChk.checked = state.profile.horology.normativelyVerified;
      }
      const matOv = state.profile.materials?.compensationOverrides[this.#matIdSel.value];
      if (matOv !== undefined) {
        this.#matScaleIn.value = String(Array.isArray(matOv.scale) ? matOv.scale[0] : matOv.scale);
        this.#matCalChk.checked = matOv.sourceTag === 'owner-calibrated';
      }
      this.#applyUnitLabels(nextUnit);
      this.#refreshLengthInputs(nextUnit);
    } else if (unitChanged) {
      this.#applyUnitLabels(nextUnit);
      this.#refreshLengthInputs(nextUnit);
    }
  }
}
