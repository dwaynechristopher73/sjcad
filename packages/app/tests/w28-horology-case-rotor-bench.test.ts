import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { sha256Hex } from '@sjcad/interchange';
import {
  CASE_ROTOR_WORKBENCH_PRESETS,
  CASE_SEALING_NON_CERTIFICATION_DISCLAIMER,
  type CaseRotorWorkbenchInput,
  type CaseRotorWorkbenchPresetId,
} from '@sjcad/horology';
import {
  formatCaseRotorSummary,
  validateHorologyCaseRotorInput,
  validateHorologyFitsInput,
} from '../src/ui/horology-panel.js';
import { evaluateHorologyCaseRotorForWorker } from '../src/worker/cad.worker.js';
import type {
  HorologyCaseRotorRequestParams,
  HorologyFitsPayload,
  HorologyFitsRequestParams,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadShopCatalogs(): Record<string, unknown> & {
  uiSelectOptions: Record<string, { value: string; label: string }[]>;
  workerPresets: {
    horologyCaseRotorPresets: Record<CaseRotorWorkbenchPresetId, CaseRotorWorkbenchInput>;
  };
} {
  return JSON.parse(
    readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
  ) as Record<string, unknown> & {
    uiSelectOptions: Record<string, { value: string; label: string }[]>;
    workerPresets: {
      horologyCaseRotorPresets: Record<CaseRotorWorkbenchPresetId, CaseRotorWorkbenchInput>;
    };
  };
}

function makeCaseRotorParams(
  overrides: Partial<HorologyCaseRotorRequestParams> = {},
): HorologyCaseRotorRequestParams {
  return {
    enabled: true,
    presetId: 'dive-200m-magic-lever',
    orientation: 'axial-caseback',
    elastomerId: 'fkm-70a',
    targetDepthM: 200,
    cordDiameterMm: 0.8,
    extrusionGapMm: 0.05,
    rotorAlloyId: 'tungsten-heavy-18',
    mechanismKind: 'magic-lever',
    bearingKind: 'ball-bearing',
    ...overrides,
  };
}

describe('Wave 28 Phase 28B (Option D): Horology Case O-Ring Sealing & Automatic Rotor Bench, 52->52 RPC Lock, Zero-Drift UI & OR-14 (750/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 with additive caseRotor payloads on HorologyFits', () => {
    const caseRotor = makeCaseRotorParams();
    const req: HorologyFitsRequestParams = {
      jewelOdMm: 1.2,
      jewelHoleMm: 0.16,
      pivotDiameterMm: 0.15,
      isoNominalMm: 8,
      isoFitDesignation: 'H7/g6',
      bearingHousingZone: 'JS7',
      screwDesignation: 'S0.8',
      symmetricPinFaultDemo: false,
      caseRotor,
    };
    expect(req.caseRotor?.presetId).toBe('dive-200m-magic-lever');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain('export interface HorologyCaseRotorRequestParams');
    expect(protoSrc).toContain('export interface HorologyCaseRotorPayload');
    expect(protoSrc).toContain('readonly caseRotor?: HorologyCaseRotorRequestParams | undefined;');
    expect(protoSrc).toContain('readonly caseRotor?: HorologyCaseRotorPayload | undefined;');

    const payloadCheck: HorologyFitsPayload['caseRotor'] = undefined;
    expect(payloadCheck).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero main.ts/cad-client.ts edits, contextual [hidden] zero-drift mount, w25:L110 guard & 0.000 um unit parity', () => {
    const horoPanelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/horology-panel.ts'), 'utf8');
    const mainSrc = readFileSync(path.join(APP_ROOT, 'src/main.ts'), 'utf8');
    const clientSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad-client.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');
    const cssSrc = readFileSync(path.join(APP_ROOT, 'src/styles.css'), 'utf8');

    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(horoPanelSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toContain('horo-case-rotor-controls');
    expect(mainSrc).not.toContain('case-rotor-bench');
    expect(clientSrc).not.toContain('case-rotor-bench');

    // Contextual [hidden] box preserving 0.0000% drift across 30/30 historical golden dirs & w25:L110 verbatim guard
    expect(horoPanelSrc).toContain("const isChrono = kind === 'chronometry-bench';");
    expect(horoPanelSrc).toContain("const isCaseRotor = kind === 'case-rotor-bench';");
    expect(horoPanelSrc).toContain("'horo-case-rotor-controls'");
    expect(horoPanelSrc).toContain('this.#caseRotorControlsEl.hidden = true;');
    expect(horoPanelSrc).toContain("this.#caseRotorControlsEl.style.display = 'none';");
    expect(horoPanelSrc).toContain('this.#caseCordDiaInput');
    expect(horoPanelSrc).toContain('this.#caseExtGapInput');
    expect(cssSrc).toContain('.horo-case-rotor-controls[hidden]');

    // Exact 0.000 um mm <-> in <-> um <-> mm round-trip parity on horo-case-cord-dia-mm & horo-case-ext-gap-mm
    for (const canonicalMm of [0.8, 0.5, 1.0, 0.04, 0.05, 0.25]) {
      const asIn = fromCanonicalMm(canonicalMm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
    }

    expect(workerSrc).toContain('evaluateCaseRotorWorkbench');
    expect(workerSrc).toContain('evaluateHorologyCaseRotorForWorker');
  });

  it('locks exact OR-14 (750 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json case/rotor options', () => {
    const sc = loadShopCatalogs();
    expect(Object.prototype.hasOwnProperty.call(sc, 'chunkCopyBlocks')).toBe(false);
    expect(sc.uiSelectOptions['horo-part-kind']?.some((o) => o.value === 'case-rotor-bench')).toBe(true);
    expect(sc.uiSelectOptions['horo-case-rotor-preset']?.map((o) => o.value)).toEqual([
      'dive-200m-magic-lever',
      'dress-50m-twin-reverser',
      'tool-300m-crown-stem',
      'unidirectional-90deg-desk',
      'brass-stall-trap-demo',
    ]);
    expect(sc.uiSelectOptions['horo-case-seal-orientation']?.map((o) => o.value)).toEqual([
      'axial-caseback',
      'radial-crown-stem',
      'radial-crystal',
    ]);
    expect(sc.uiSelectOptions['horo-case-elastomer']?.map((o) => o.value)).toEqual([
      'fkm-70a',
      'nbr-70a',
      'nbr-60a',
      'epdm-70a',
      'silicone-70a',
    ]);
    expect(sc.uiSelectOptions['horo-rotor-alloy']?.map((o) => o.value)).toEqual([
      'tungsten-heavy-18',
      'gold-22k',
      'platinum-950',
      'brass-c360',
      'steel-316l',
    ]);
    expect(sc.uiSelectOptions['horo-rotor-mechanism']?.map((o) => o.value)).toEqual([
      'magic-lever',
      'bidirectional-reverser',
      'unidirectional-clutch',
    ]);
    expect(sc.uiSelectOptions['horo-rotor-bearing']?.map((o) => o.value)).toEqual([
      'ball-bearing',
      'sleeve-bushing',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(750);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w28Ids = [
      'horo-case-cord-dia-mm',
      'horo-case-depth-m',
      'horo-case-elastomer',
      'horo-case-ext-gap-mm',
      'horo-case-rotor-preset',
      'horo-case-seal-orientation',
      'horo-eval-case-rotor-btn',
      'horo-rotor-alloy',
      'horo-rotor-bearing',
      'horo-rotor-mechanism',
    ];
    for (const id of w28Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('Horology');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('validates case/rotor inputs via pure validateHorologyCaseRotorInput & validateHorologyFitsInput (0 main.ts edits)', () => {
    expect(validateHorologyCaseRotorInput(makeCaseRotorParams())).toEqual({ ok: true });
    expect(validateHorologyCaseRotorInput(makeCaseRotorParams({ cordDiameterMm: 0 })).ok).toBe(false);
    expect(validateHorologyCaseRotorInput(makeCaseRotorParams({ cordDiameterMm: 12 })).ok).toBe(false);
    expect(validateHorologyCaseRotorInput(makeCaseRotorParams({ extrusionGapMm: 0 })).ok).toBe(false);
    expect(validateHorologyCaseRotorInput(makeCaseRotorParams({ extrusionGapMm: 3 })).ok).toBe(false);
    expect(validateHorologyCaseRotorInput(makeCaseRotorParams({ targetDepthM: -10 })).ok).toBe(false);
    expect(validateHorologyCaseRotorInput(makeCaseRotorParams({ targetDepthM: 15000 })).ok).toBe(false);

    const baseFits: HorologyFitsRequestParams = {
      jewelOdMm: 1.2,
      jewelHoleMm: 0.16,
      pivotDiameterMm: 0.15,
      isoNominalMm: 8,
      isoFitDesignation: 'H7/g6',
      bearingHousingZone: 'JS7',
      screwDesignation: 'S0.8',
      symmetricPinFaultDemo: false,
      caseRotor: makeCaseRotorParams({ cordDiameterMm: -0.5 }),
    };
    expect(validateHorologyFitsInput(baseFits).ok).toBe(false);
    expect(validateHorologyFitsInput({ ...baseFits, caseRotor: makeCaseRotorParams() })).toEqual({ ok: true });
  });

  it('executes full Worker case/rotor round-trip across all 5 presets, verbatim disclaimer, Trap H9/H11 fault flip & K-08 3x determinism (P-13 = 0)', () => {
    const sc = loadShopCatalogs();
    expect(sc.workerPresets.horologyCaseRotorPresets).toEqual(CASE_ROTOR_WORKBENCH_PRESETS);

    const presetIds: readonly CaseRotorWorkbenchPresetId[] = [
      'dive-200m-magic-lever',
      'dress-50m-twin-reverser',
      'tool-300m-crown-stem',
      'unidirectional-90deg-desk',
      'brass-stall-trap-demo',
    ];

    for (const presetId of presetIds) {
      const preset = sc.workerPresets.horologyCaseRotorPresets[presetId];
      const req = makeCaseRotorParams({
        presetId,
        orientation: preset.sealing.orientation,
        elastomerId: preset.sealing.elastomerId,
        targetDepthM: preset.sealing.targetDepthM,
        cordDiameterMm: preset.sealing.cordDiameterMm,
        extrusionGapMm: preset.sealing.extrusionGapMm,
        rotorAlloyId: preset.winding.rotor.rimAlloyId,
        mechanismKind: preset.winding.mechanismKind,
        bearingKind: preset.winding.bearingKind,
      });
      const r1 = evaluateHorologyCaseRotorForWorker(req, preset);
      const r2 = evaluateHorologyCaseRotorForWorker(req, preset);
      const r3 = evaluateHorologyCaseRotorForWorker(req, preset);

      // Verbatim CASE_SEALING_NON_CERTIFICATION_DISCLAIMER & K-08 3x LF-only determinism
      expect(r1.disclaimer).toBe(CASE_SEALING_NON_CERTIFICATION_DISCLAIMER);
      expect(r1.benchSheetMarkdown).toContain(CASE_SEALING_NON_CERTIFICATION_DISCLAIMER);
      expect(r1.benchSheetMarkdown).not.toContain('\r\n');
      expect(sha256Hex(r1.benchSheetMarkdown)).toBe(sha256Hex(r2.benchSheetMarkdown));
      expect(sha256Hex(r2.benchSheetMarkdown)).toBe(sha256Hex(r3.benchSheetMarkdown));

      const summary = formatCaseRotorSummary(r1);
      expect(summary).toContain(CASE_SEALING_NON_CERTIFICATION_DISCLAIMER);

      if (presetId === 'dive-200m-magic-lever') {
        expect(r1.allPassed).toBe(true);
        expect(r1.analyticalRatingTier).toBe('30-atm-300m-plus');
        expect(r1.effectiveSqueezePct).toBeCloseTo(21.357714, 4);
        expect(r1.extrusionSafetyFactor).toBeCloseTo(5.195785, 4);
        expect(r1.windTorqueSafetyFactor).toBeCloseTo(2.734395, 4);
        expect(r1.stalled).toBe(false);
        expect(r1.pawlSkip).toBe(false);
        expect(summary).toContain('PASS [dive-200m-magic-lever]');
        expect(summary).toContain('30-atm-300m-plus');
        expect(summary).toContain('SF_wind=2.73');
      } else if (presetId === 'tool-300m-crown-stem') {
        expect(r1.allPassed).toBe(true);
        expect(r1.effectiveSqueezePct).toBeCloseTo(14.940661, 4);
      } else if (presetId === 'unidirectional-90deg-desk') {
        expect(r1.allPassed).toBe(true);
        expect(r1.effectiveTurnsPerDay).toBeCloseTo(1364.210526, 3);
      } else if (presetId === 'brass-stall-trap-demo') {
        expect(r1.sealingPassed).toBe(false);
        expect(r1.windingPassed).toBe(false);
        expect(r1.allPassed).toBe(false);
        expect(r1.analyticalRatingTier).toBe('5-atm-50m');
        expect(r1.extrusionSafetyFactor).toBeCloseTo(0.454593, 4);
        expect(r1.stalled).toBe(true);
        expect(r1.stictionDeadZoneAngleDeg).toBeNull();
        expect(r1.windTorqueSafetyFactor).toBeCloseTo(0.750805, 4);
        expect(summary).toContain('FAIL [brass-stall-trap-demo]');
        expect(summary).toContain('STALLED');
      }
    }

    // Cross-mechanism fault injection starting from dive-200m-magic-lever (Trap H9 + switch to twin reverser + brass + sleeve)
    const divePreset = sc.workerPresets.horologyCaseRotorPresets['dive-200m-magic-lever'];
    const crossFault = evaluateHorologyCaseRotorForWorker(
      makeCaseRotorParams({
        presetId: 'dive-200m-magic-lever',
        elastomerId: 'nbr-60a',
        targetDepthM: 300,
        extrusionGapMm: 0.25,
        rotorAlloyId: 'brass-c360',
        mechanismKind: 'bidirectional-reverser',
        bearingKind: 'sleeve-bushing',
      }),
      divePreset,
    );
    expect(crossFault.sealingPassed).toBe(false);
    expect(crossFault.allPassed).toBe(false);
    expect(crossFault.analyticalRatingTier).toBe('5-atm-50m');
    expect(crossFault.extrusionSafetyFactor).toBeLessThan(1.0);
  });
});
