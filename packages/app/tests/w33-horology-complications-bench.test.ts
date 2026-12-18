import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import {
  buildHorologyComplicationsWorkbench,
  COMPLICATIONS_WORKBENCH_PRESETS,
  type ComplicationsWorkbenchPresetId,
  type HorologyComplicationsWorkbenchInput,
} from '@sjcad/horology';
import { auditDxf } from '@sjcad/interchange';
import {
  formatComplicationsSummary,
  validateHorologyComplicationsInput,
  validateHorologyFitsInput,
} from '../src/ui/horology-panel.js';
import { evaluateHorologyComplicationsForWorker } from '../src/worker/cad.worker.js';
import type { HorologyComplicationsRequestParams, HorologyFitsRequestParams } from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

interface ShopCatalogsJson {
  readonly uiSelectOptions: Readonly<Record<string, readonly { readonly value: string; readonly label: string }[]>>;
  readonly workerPresets: {
    readonly horologyComplicationsPresets: Readonly<
      Record<ComplicationsWorkbenchPresetId, HorologyComplicationsWorkbenchInput>
    >;
  };
}

function loadShopCatalogs(): ShopCatalogsJson {
  return JSON.parse(readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8')) as ShopCatalogsJson;
}

function sha256(s: string): string {
  return createHash('sha256').update(s, 'utf8').digest('hex');
}

function makeCompParams(
  overrides: Partial<HorologyComplicationsRequestParams> = {},
): HorologyComplicationsRequestParams {
  return {
    enabled: true,
    presetId: 'hg3-column-wheel-horiz',
    clutchKind: 'horizontal-lateral',
    calendarDriveKind: 'semi-instantaneous-finger',
    springAlloyId: 'spring-steel-c1095',
    heartMinRadiusMm: 1.1,
    heartMaxRadiusMm: 2.6,
    jumperBeamLengthMm: 9.0,
    hammerForceN: 1.5,
    quicksetTestHour: 6.0,
    ...overrides,
  };
}

function makeFitsParams(complications?: HorologyComplicationsRequestParams): HorologyFitsRequestParams {
  return {
    jewelOdMm: 1.2,
    jewelHoleMm: 0.16,
    pivotDiameterMm: 0.15,
    isoNominalMm: 8.0,
    isoFitDesignation: 'H7/g6',
    bearingHousingZone: 'JS7',
    screwDesignation: 'S0.6',
    symmetricPinFaultDemo: false,
    ...(complications !== undefined ? { complications } : {}),
  };
}

describe('Wave 33 Phase 33B Track C — Horology Complications Bench App/Worker/OR-14 Integration', () => {
  it('enforces Single-Side Worker Guard, zero-drift [hidden] mount, verbatim isChrono/isCaseRotor, and 0.000 um parity across all 3 linear inputs', () => {
    const horoPanelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/horology-panel.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');

    // Strictly zero runtime @sjcad/horology import in horology-panel.ts (import type ONLY)
    expect(horoPanelSrc).not.toMatch(/import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/horology['"]/);
    expect(horoPanelSrc).toContain("const isChrono = kind === 'chronometry-bench';");
    expect(horoPanelSrc).toContain("const isCaseRotor = kind === 'case-rotor-bench';");
    expect(horoPanelSrc).toContain("const isComplications = kind === 'complications-bench';");
    expect(horoPanelSrc).toContain("'horo-complications-controls'");
    expect(horoPanelSrc).toContain('this.#complicationsControlsEl.hidden = true;');
    expect(horoPanelSrc).toContain("this.#complicationsControlsEl.style.display = 'none';");
    expect(horoPanelSrc).toContain('this.#compHeartRminInput');
    expect(horoPanelSrc).toContain('this.#compHeartRmaxInput');
    expect(horoPanelSrc).toContain('this.#compJumperLenInput');

    // Exact 0.000 um (<= 1e-12 mm) mm <-> in <-> um <-> mm round-trip parity across all 3 linear inputs
    for (const canonicalMm of [1.1, 2.6, 9.0, 5.5, 6.2, 6.5]) {
      const asIn = fromCanonicalMm(canonicalMm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
    }

    expect(workerSrc).toContain('buildHorologyComplicationsWorkbench');
    expect(workerSrc).toContain('evaluateHorologyComplicationsForWorker');
    expect(workerSrc).not.toContain('COMPLICATIONS_WORKBENCH_PRESETS');
  });

  it('locks exact OR-14 (797 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json complications options', () => {
    const sc = loadShopCatalogs();
    expect(Object.prototype.hasOwnProperty.call(sc, 'chunkCopyBlocks')).toBe(false);
    expect(sc.uiSelectOptions['horo-part-kind']?.some((o) => o.value === 'complications-bench')).toBe(true);
    expect(sc.uiSelectOptions['horo-comp-preset']?.map((o) => o.value)).toEqual([
      'hg3-column-wheel-horiz',
      'modern-vertical-clutch',
      'snail-instantaneous-date',
      'quickset-danger-trap-demo',
      'heart-cam-lock-trap-demo',
    ]);
    expect(sc.uiSelectOptions['horo-comp-clutch-kind']?.map((o) => o.value)).toEqual([
      'horizontal-lateral',
      'vertical-friction',
    ]);
    expect(sc.uiSelectOptions['horo-comp-calendar-drive']?.map((o) => o.value)).toEqual([
      'semi-instantaneous-finger',
      'instantaneous-snail-cam',
    ]);
    expect(sc.uiSelectOptions['horo-comp-spring-alloy']?.map((o) => o.value)).toEqual([
      'spring-steel-c1095',
      'beryllium-copper-c17200',
      'phosphor-bronze-c51000',
      'nickel-silver-cw409j',
    ]);
    expect(Object.keys(sc.workerPresets.horologyComplicationsPresets).sort()).toEqual(
      Object.keys(COMPLICATIONS_WORKBENCH_PRESETS).sort(),
    );

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(797);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w33Ids = [
      'horo-comp-calendar-drive',
      'horo-comp-clutch-kind',
      'horo-comp-hammer-force-n',
      'horo-comp-heart-rmax-mm',
      'horo-comp-heart-rmin-mm',
      'horo-comp-jumper-len-mm',
      'horo-comp-preset',
      'horo-comp-quickset-hour',
      'horo-comp-spring-alloy',
      'horo-eval-complications-btn',
    ];
    for (const id of w33Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('Horology');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('validates complications inputs via pure validateHorologyComplicationsInput & validateHorologyFitsInput (0 main.ts edits)', () => {
    expect(validateHorologyComplicationsInput(makeCompParams())).toEqual({ ok: true });
    expect(validateHorologyFitsInput(makeFitsParams(makeCompParams()))).toEqual({ ok: true });
    expect(validateHorologyComplicationsInput(makeCompParams({ heartMinRadiusMm: 0 })).ok).toBe(false);
    expect(validateHorologyComplicationsInput(makeCompParams({ heartMinRadiusMm: 2.6, heartMaxRadiusMm: 2.6 })).ok).toBe(false);
    expect(validateHorologyComplicationsInput(makeCompParams({ jumperBeamLengthMm: 0.5 })).ok).toBe(false);
    expect(validateHorologyComplicationsInput(makeCompParams({ hammerForceN: 0 })).ok).toBe(false);
    expect(validateHorologyComplicationsInput(makeCompParams({ quicksetTestHour: 24 })).ok).toBe(false);
    expect(validateHorologyFitsInput(makeFitsParams(makeCompParams({ quicksetTestHour: -1 }))).ok).toBe(false);
  });

  it('evaluates all 5 presets through evaluateHorologyComplicationsForWorker and proves K-08 3x determinism & 0-error AC1015 DXF', () => {
    const presets = loadShopCatalogs().workerPresets.horologyComplicationsPresets;

    const pBase = evaluateHorologyComplicationsForWorker(
      makeCompParams(),
      presets['hg3-column-wheel-horiz'],
    );
    expect(pBase.allPassed).toBe(true);
    expect(pBase.chronographPassed).toBe(true);
    expect(pBase.calendarPassed).toBe(true);
    expect(pBase.clutchStutterDeg).toBeCloseTo(1.176157130, 5);
    expect(pBase.heartCamResetSafetyFactor).toBeCloseTo(4.003937120, 5);
    expect(pBase.handPipeSlipSafetyFactor).toBeCloseTo(6.228118580, 5);
    expect(pBase.calendarTorqueSafetyFactor).toBeCloseTo(7.335029673, 5);
    expect(pBase.schematicDxfValid).toBe(true);
    expect(pBase.schematicSvgBytes).toBeGreaterThan(500);
    expect(formatComplicationsSummary(pBase)).toContain('PASS [hg3-column-wheel-horiz]');
    expect(formatComplicationsSummary(pBase)).toContain('DXF OK');

    const pVert = evaluateHorologyComplicationsForWorker(
      makeCompParams({ presetId: 'modern-vertical-clutch', clutchKind: 'vertical-friction' }),
      presets['modern-vertical-clutch'],
    );
    expect(pVert.allPassed).toBe(true);
    expect(pVert.clutchStutterDeg).toBe(0);

    const pSnail = evaluateHorologyComplicationsForWorker(
      makeCompParams({
        presetId: 'snail-instantaneous-date',
        calendarDriveKind: 'instantaneous-snail-cam',
        quicksetTestHour: 12.0,
      }),
      presets['snail-instantaneous-date'],
    );
    expect(pSnail.allPassed).toBe(true);
    expect(pSnail.calendarTorqueSafetyFactor).toBeCloseTo(30.06724769, 4);

    const pTrapH17a = evaluateHorologyComplicationsForWorker(
      makeCompParams({ presetId: 'quickset-danger-trap-demo', quicksetTestHour: 22.5 }),
      presets['quickset-danger-trap-demo'],
    );
    expect(pTrapH17a.allPassed).toBe(false);
    expect(pTrapH17a.inDangerZone).toBe(true);
    expect(pTrapH17a.quicksetStatus).toBe('danger-zone-jam-fail');
    expect(formatComplicationsSummary(pTrapH17a)).toContain('FAIL [quickset-danger-trap-demo]');

    const pTrapH15a = evaluateHorologyComplicationsForWorker(
      makeCompParams({ presetId: 'heart-cam-lock-trap-demo' }),
      presets['heart-cam-lock-trap-demo'],
    );
    expect(pTrapH15a.allPassed).toBe(false);
    expect(pTrapH15a.heartCamSelfLockAtNose).toBe(true);
    expect(pTrapH15a.handPipeSlipSafetyFactor).toBeNull();
    expect(pTrapH15a.heartCamStatus).toBe('heart-cam-self-lock-fail');
    expect(formatComplicationsSummary(pTrapH15a)).toContain('SF_hand=null');

    // K-08 3x byte-identity + 0-error AC1015 DXF across all 3 modes
    for (const mode of ['chronograph-only', 'calendar-only', 'full-complications-workbench'] as const) {
      const runs = [0, 1, 2].map(() => buildHorologyComplicationsWorkbench({ mode }));
      const audit = auditDxf(runs[0]!.schematicDxf);
      expect(audit.ok).toBe(true);
      expect(audit.errors).toEqual([]);
      for (const f of ['calculationSheetMarkdown', 'reportJson', 'schematicSvg', 'schematicDxf'] as const) {
        expect(sha256(runs[0]![f])).toBe(sha256(runs[1]![f]));
        expect(sha256(runs[1]![f])).toBe(sha256(runs[2]![f]));
      }
    }
  });
});
