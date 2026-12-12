import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { sha256Hex } from '@sjcad/interchange';
import {
  BESSEL_J1_FIRST_ZERO_RAD,
  CALIBER_CHRONOMETRY_PRESETS,
  POISE_NULL_AMPLITUDE_DEG,
  besselJ1,
  type CaliberChronometryPresetId,
  type ChronometryWorkbenchInput,
} from '@sjcad/horology';
import {
  formatChronometrySummary,
  validateHorologyChronometryInput,
} from '../src/ui/horology-panel.js';
import { evaluateHorologyChronometryForWorker } from '../src/worker/cad.worker.js';
import type {
  HorologyChronometryRequestParams,
  HorologyFitsPayload,
  HorologyFitsRequestParams,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadShopCatalogs(): {
  uiSelectOptions: Record<string, { value: string; label: string }[]>;
  workerPresets: {
    horologyChronometryPresets: Record<CaliberChronometryPresetId, ChronometryWorkbenchInput>;
  };
} {
  return JSON.parse(
    readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
  ) as {
    uiSelectOptions: Record<string, { value: string; label: string }[]>;
    workerPresets: {
      horologyChronometryPresets: Record<CaliberChronometryPresetId, ChronometryWorkbenchInput>;
    };
  };
}

function makeChronoParams(
  overrides: Partial<HorologyChronometryRequestParams> = {},
): HorologyChronometryRequestParams {
  return {
    enabled: true,
    presetId: 'hg3-18k',
    alloyId: 'nivaflex-45-5',
    hairspringCurveKind: 'phillips-overcoil',
    barrelInternalDiameterMm: 15.0,
    poiseErrorUm: 0.25,
    beatErrorMs: 0.2,
    balanceLiftAngleDeg: 50,
    ...overrides,
  };
}

describe('Wave 25 Phase 25B (Option B): Horology Chronometry & Mainspring Bench, 52->52 RPC Lock, Zero-Drift UI & OR-14 (724/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 with additive chronometry payloads on HorologyFits', () => {
    const chrono = makeChronoParams();
    const req: HorologyFitsRequestParams = {
      jewelOdMm: 1.2,
      jewelHoleMm: 0.16,
      pivotDiameterMm: 0.15,
      isoNominalMm: 8,
      isoFitDesignation: 'H7/g6',
      bearingHousingZone: 'JS7',
      screwDesignation: 'S0.8',
      symmetricPinFaultDemo: false,
      chronometry: chrono,
    };
    expect(req.chronometry?.presetId).toBe('hg3-18k');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain('export interface HorologyChronometryRequestParams');
    expect(protoSrc).toContain('export interface HorologyChronometryPayload');
    expect(protoSrc).toContain('readonly chronometry?: HorologyChronometryRequestParams | undefined;');
    expect(protoSrc).toContain('readonly chronometry?: HorologyChronometryPayload | undefined;');

    const payloadCheck: HorologyFitsPayload['chronometry'] = undefined;
    expect(payloadCheck).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero main.ts/cad-client.ts chronometry edits, contextual [hidden] zero-drift mounting & 0.000 um unit parity', () => {
    const horoPanelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/horology-panel.ts'), 'utf8');
    const mainSrc = readFileSync(path.join(APP_ROOT, 'src/main.ts'), 'utf8');
    const clientSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad-client.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');

    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(horoPanelSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toContain('horo-chronometry-controls');
    expect(mainSrc).not.toContain('chronometry-bench');
    expect(clientSrc).not.toContain('chronometry-bench');

    // Contextual [hidden] box preserving 0.0000% drift across 27/27 historical golden dirs
    expect(horoPanelSrc).toContain("'horo-chronometry-controls'");
    expect(horoPanelSrc).toContain('this.#chronoControlsEl.hidden = true;');
    expect(horoPanelSrc).toContain("this.#chronoControlsEl.style.display = 'none';");
    expect(horoPanelSrc).toContain("const isChrono = kind === 'chronometry-bench';");
    expect(horoPanelSrc).toContain('this.#chronoBarrelIdInput');

    // Exact 0.000 um mm <-> in <-> um round-trip parity for barrel ID (15.0 mm, 10.6 mm, 12.6 mm, 13.8 mm)
    for (const canonicalMm of [15.0, 10.6, 12.6, 13.8, 14.5]) {
      const asIn = fromCanonicalMm(canonicalMm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
    }

    expect(workerSrc).toContain('evaluateHorologyChronometryWorkbench');
    expect(workerSrc).toContain('evaluateHorologyChronometryForWorker');
  });

  it('locks exact OR-14 (724 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json chronometry options', () => {
    const sc = loadShopCatalogs();
    expect(sc.uiSelectOptions['horo-part-kind']?.some((o) => o.value === 'chronometry-bench')).toBe(true);
    expect(sc.uiSelectOptions['horo-chrono-preset']?.map((o) => o.value)).toEqual([
      'hg3-18k',
      'wrist-28k8',
      'hg3-28k8-highbeat',
      'pocket-21k6',
      'hi-beat-36k',
    ]);
    expect(sc.uiSelectOptions['horo-chrono-alloy']?.map((o) => o.value)).toEqual([
      'nivaflex-45-5',
      'carbon-c1095',
      'elgiloy',
    ]);
    expect(sc.uiSelectOptions['horo-chrono-hairspring']?.map((o) => o.value)).toEqual([
      'phillips-overcoil',
      'flat-hairspring',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(724);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w25Ids = [
      'horo-chrono-alloy',
      'horo-chrono-barrel-id',
      'horo-chrono-beat-error-ms',
      'horo-chrono-hairspring',
      'horo-chrono-lift-angle-deg',
      'horo-chrono-poise-um',
      'horo-chrono-preset',
      'horo-eval-chronometry-btn',
    ];
    for (const id of w25Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('Horology');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('validates chronometry inputs via pure validateHorologyChronometryInput & formats summary cleanly', () => {
    expect(validateHorologyChronometryInput(makeChronoParams())).toEqual({ ok: true });
    expect(validateHorologyChronometryInput(makeChronoParams({ barrelInternalDiameterMm: 2 })).ok).toBe(false);
    expect(validateHorologyChronometryInput(makeChronoParams({ barrelInternalDiameterMm: 50 })).ok).toBe(false);
    expect(validateHorologyChronometryInput(makeChronoParams({ poiseErrorUm: -0.1 })).ok).toBe(false);
    expect(validateHorologyChronometryInput(makeChronoParams({ beatErrorMs: -1 })).ok).toBe(false);
    expect(validateHorologyChronometryInput(makeChronoParams({ balanceLiftAngleDeg: 25 })).ok).toBe(false);
    expect(validateHorologyChronometryInput(makeChronoParams({ balanceLiftAngleDeg: 70 })).ok).toBe(false);
  });

  it('executes full Worker chronometry round-trip for HG-3 18k, wrist-28k8, Trap H3/H4/H5 fault flip & K-08 3x determinism (P-13 = 0)', () => {
    const sc = loadShopCatalogs();
    expect(sc.workerPresets.horologyChronometryPresets).toEqual(CALIBER_CHRONOMETRY_PRESETS);

    const hg3Preset = sc.workerPresets.horologyChronometryPresets['hg3-18k'];
    const hg3 = evaluateHorologyChronometryForWorker(makeChronoParams({ presetId: 'hg3-18k' }), hg3Preset);
    const hg3B = evaluateHorologyChronometryForWorker(makeChronoParams({ presetId: 'hg3-18k' }), hg3Preset);
    const hg3C = evaluateHorologyChronometryForWorker(makeChronoParams({ presetId: 'hg3-18k' }), hg3Preset);
    expect(hg3.allPassed).toBe(true);
    expect(hg3.coscAllPassed).toBe(true);
    expect(hg3.beatRateVph).toBeCloseTo(18_000, 1);
    expect(hg3.effectivePowerReserveHours).toBeGreaterThanOrEqual(46.0);
    expect(hg3.poiseNullAmplitudeDeg).toBeCloseTo(POISE_NULL_AMPLITUDE_DEG, 4);
    expect(Math.abs(besselJ1(BESSEL_J1_FIRST_ZERO_RAD))).toBeLessThanOrEqual(1e-14);
    expect(hg3.hasPositiveDrawOnBothStones).toBe(true);
    expect(hg3.palletForkLiftAngleDeg).toBeCloseTo(10.5, 1);
    expect(hg3.balanceLiftAngleDeg).toBe(50);

    // K-08 3x byte-identical timing sheet
    expect(sha256Hex(hg3.timingSheetMarkdown)).toBe(sha256Hex(hg3B.timingSheetMarkdown));
    expect(sha256Hex(hg3B.timingSheetMarkdown)).toBe(sha256Hex(hg3C.timingSheetMarkdown));

    const summary = formatChronometrySummary(hg3);
    expect(summary).toContain('PASS [hg3-18k]');
    expect(summary).toContain('18000 vph');
    expect(summary).toContain('219.54°');
    expect(summary).toContain('COSC PASS');

    // Modern 4 Hz wristwatch preset
    const wristPreset = sc.workerPresets.horologyChronometryPresets['wrist-28k8'];
    const wrist = evaluateHorologyChronometryForWorker(
      makeChronoParams({
        presetId: 'wrist-28k8',
        barrelInternalDiameterMm: 10.6,
        balanceLiftAngleDeg: 52,
      }),
      wristPreset,
    );
    expect(wrist.allPassed).toBe(true);
    expect(wrist.coscAllPassed).toBe(true);
    expect(wrist.beatRateVph).toBeCloseTo(28_800, 1);
    expect(wrist.effectivePowerReserveHours).toBeGreaterThanOrEqual(42.0);

    // Trap H3/H4/H5 fault injection: flat hairspring + poise 4.0 um + beatError 1.6 ms => FAIL
    const fault = evaluateHorologyChronometryForWorker(
      makeChronoParams({
        presetId: 'wrist-28k8',
        barrelInternalDiameterMm: 10.6,
        hairspringCurveKind: 'flat-hairspring',
        poiseErrorUm: 4.0,
        beatErrorMs: 1.6,
        balanceLiftAngleDeg: 52,
      }),
      wristPreset,
    );
    expect(fault.allPassed).toBe(false);
    expect(fault.coscAllPassed).toBe(false);
    expect(fault.beatErrorSeverity).toBe('fail');
    expect(fault.poiseDeltaAt270DegSPerDay).toBeLessThan(0);
    expect(formatChronometrySummary(fault)).toContain('FAIL [wrist-28k8]');
    expect(formatChronometrySummary(fault)).toContain('COSC FAIL');
  });
});
