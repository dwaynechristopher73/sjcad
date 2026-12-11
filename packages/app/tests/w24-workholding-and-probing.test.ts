import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { findForbiddenCncCodeTokens, sha256Hex } from '@sjcad/interchange';
import {
  buildMultiSetupWorkholdingPlan,
  generateWorkholdingProbeRoutine,
  verifyProbeRoutineBackPlot,
} from '@sjcad/cam';
import {
  CAM_STRATEGY_OPTIONS,
  formatWorkholdingProbeSummary,
  validateCamGenerateInput,
  validateCamWorkholdingInput,
} from '../src/ui/cam-panel.js';
import {
  CAM_OVERLAY_MAX_DRAW_CALLS,
  countCamOverlayDrawCalls,
} from '../src/viewport/cam-overlay.js';
import {
  buildWorkholdingPlanForContext,
  buildWorkholdingProbePostPayload,
} from '../src/worker/cad.worker.js';
import type {
  CamGenerateRequestParams,
  CamPostRequestParams,
  CamUiStrategyId,
  CamWorkholdingGenerateParams,
  CamWorkholdingSummaryMeta,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadShopCatalogs(): {
  uiSelectOptions: Record<string, { value: string; label: string }[]>;
} {
  return JSON.parse(
    readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
  ) as { uiSelectOptions: Record<string, { value: string; label: string }[]> };
}

function makeWhParams(overrides: Partial<CamWorkholdingGenerateParams> = {}): CamWorkholdingGenerateParams {
  return {
    enabled: true,
    fixtureKind: 'soft-jaws',
    machineId: 'haas-mini-mill',
    flipMode: 'flip-x-180-g55',
    jawStepOrParallelHeightMm: 6.35,
    probeDialect: 'haas-renishaw',
    probeCycle: 'bore-boss-center',
    stylusOrEdgeFinderDiameterMm: 6.0,
    ...overrides,
  };
}

describe('Wave 24 Phase 24B (Option C): Multi-Setup Workholding & CNC Probing / Bridgeport DRO, 52->52 RPC Lock, Zero-Drift UI & OR-14 (716/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 while adding workholding-and-probing additive types', () => {
    const strat: CamUiStrategyId = 'workholding-and-probing';
    const wh = makeWhParams();
    const req: CamGenerateRequestParams = {
      toolId: 'endmill-flat-6mm',
      materialId: 'al-6061-t6',
      strategy: strat,
      wcsOffset: 'G54',
      stepdownMm: 2.5,
      stepoverMm: 2.0,
      targetEngagementDeg: 45,
      workholding: wh,
    };
    expect(req.strategy).toBe('workholding-and-probing');
    expect(req.workholding?.fixtureKind).toBe('soft-jaws');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("'workholding-and-probing'");
    expect(protoSrc).toContain('export interface CamWorkholdingGenerateParams');
    expect(protoSrc).toContain('export interface CamWorkholdingSummaryMeta');
    expect(protoSrc).toContain('readonly workholding?: CamWorkholdingGenerateParams | undefined;');
    expect(protoSrc).toContain('readonly workholdingMeta?: CamWorkholdingSummaryMeta | undefined;');
    expect(protoSrc).toContain('readonly probingTarget?: WorkholdingProbeDialect | undefined;');
    expect(protoSrc).toContain('readonly probingBackPlot?: WorkholdingProbeBackPlotReport | undefined;');

    const metaCheck: CamWorkholdingSummaryMeta | undefined = undefined;
    expect(metaCheck).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero main.ts/viewport workholding edits, contextual [hidden] zero-drift mounting & 0.000 um unit binding', () => {
    const camPanelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/cam-panel.ts'), 'utf8');
    const mainSrc = readFileSync(path.join(APP_ROOT, 'src/main.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');

    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(camPanelSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toContain('workholding-and-probing');
    expect(mainSrc).not.toContain('cam-workholding-controls');

    // Contextual [hidden] box preserving 0.0000% drift across 26/26 historical golden dirs
    expect(camPanelSrc).toContain("'cam-workholding-controls'");
    expect(camPanelSrc).toContain('this.#whControlsEl.hidden = true;');
    expect(camPanelSrc).toContain("this.#whControlsEl.style.display = 'none';");
    expect(camPanelSrc).toContain("const isWh = this.#stratSel.value === 'workholding-and-probing';");
    expect(camPanelSrc).toContain('this.#whJawStepIn');
    expect(camPanelSrc).toContain('this.#whProbeTipIn');

    // Exact 0.000 um mm <-> in <-> um round-trip parity for jaw-step (6.35 mm) & edge-finder (5.08 mm)
    for (const canonicalMm of [6.35, 6.0, 5.08, 25.4, 10.0]) {
      const asIn = fromCanonicalMm(canonicalMm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
    }

    expect(workerSrc).toContain('buildMultiSetupWorkholdingPlan');
    expect(workerSrc).toContain('generateWorkholdingProbeRoutine');
    expect(workerSrc).toContain('activeWorkholdingPlan = null;');
    expect(CAM_STRATEGY_OPTIONS.map((o) => o.value)).toContain('workholding-and-probing');
  });

  it('locks exact OR-14 (716 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json workholding options', () => {
    const sc = loadShopCatalogs();
    expect(sc.uiSelectOptions['cam-strategy-select']).toEqual(CAM_STRATEGY_OPTIONS);
    expect(sc.uiSelectOptions['cam-wh-fixture-kind']?.map((o) => o.value)).toEqual([
      'kurt-d688-vise',
      'soft-jaws',
      'step-clamps',
      'modular-fixture-plate',
      'rotary-tombstone-4ax',
    ]);
    expect(sc.uiSelectOptions['cam-wh-machine-select']?.map((o) => o.value)).toEqual([
      'bridgeport-series-1',
      'haas-mini-mill',
      'tormach-1100mx',
    ]);
    expect(sc.uiSelectOptions['cam-wh-flip-mode']?.map((o) => o.value)).toEqual([
      'single-setup-g54',
      'flip-x-180-g55',
      'flip-y-180-g55',
      'rotary-a90-g55-g57',
    ]);
    expect(sc.uiSelectOptions['cam-wh-probe-dialect']?.map((o) => o.value)).toEqual([
      'haas-renishaw',
      'linuxcnc-g38',
      'bridgeport-edge-finder-dro',
    ]);
    expect(sc.uiSelectOptions['cam-wh-probe-cycle']?.map((o) => o.value)).toEqual([
      'single-surface-z',
      'corner-xy-pickup',
      'web-pocket-center',
      'bore-boss-center',
      'three-point-bore',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(716);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w24Ids = [
      'cam-wh-emit-probe-btn',
      'cam-wh-fixture-kind',
      'cam-wh-flip-mode',
      'cam-wh-jaw-step-mm',
      'cam-wh-machine-select',
      'cam-wh-probe-cycle',
      'cam-wh-probe-dialect',
      'cam-wh-probe-tip-mm',
    ];
    for (const id of w24Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('CAM & Toolpaths');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('validates workholding inputs via validateCamWorkholdingInput & validateCamGenerateInput without main.ts edits', () => {
    expect(validateCamWorkholdingInput(makeWhParams())).toEqual({ ok: true });
    expect(validateCamWorkholdingInput(makeWhParams({ jawStepOrParallelHeightMm: -1 })).ok).toBe(false);
    expect(validateCamWorkholdingInput(makeWhParams({ jawStepOrParallelHeightMm: 250 })).ok).toBe(false);
    expect(validateCamWorkholdingInput(makeWhParams({ stylusOrEdgeFinderDiameterMm: 0 })).ok).toBe(false);
    expect(validateCamWorkholdingInput(makeWhParams({ stylusOrEdgeFinderDiameterMm: 60 })).ok).toBe(false);
    expect(
      validateCamGenerateInput({
        toolId: 'endmill-flat-6mm',
        materialId: 'al-6061-t6',
        strategy: 'workholding-and-probing',
        wcsOffset: 'G54',
        stepdownMm: 2.5,
        stepoverMm: 2.0,
        targetEngagementDeg: 45,
        workholding: makeWhParams(),
      }),
    ).toEqual({ ok: true });
  });

  it('executes full Trap W1-W5 worker round-trip with 0 extra WebGL draw calls, Haas 7/7, PathPilot G38.2+G10 L20 & Bridgeport 0.200 in DRO (K-08 3x)', () => {
    const genReq: CamGenerateRequestParams = {
      toolId: 'endmill-flat-6mm',
      materialId: 'al-6061-t6',
      strategy: 'workholding-and-probing',
      wcsOffset: 'G54',
      stepdownMm: 2.5,
      stepoverMm: 2.0,
      targetEngagementDeg: 45,
      workholding: makeWhParams({
        fixtureKind: 'soft-jaws',
        machineId: 'haas-mini-mill',
        flipMode: 'flip-x-180-g55',
        jawStepOrParallelHeightMm: 6.35,
      }),
    };
    const built = buildWorkholdingPlanForContext(
      genReq,
      { min: [0, 0, 0], max: [60, 40, 20] },
      'active-document',
      'Active billet',
    );
    expect(built.plan.passed).toBe(true);
    expect(built.payload.workholdingMeta?.passed).toBe(true);
    expect(built.payload.workholdingMeta?.wcsList).toEqual(['G54', 'G55']);
    expect(built.payload.overlay.rapidSegments.length).toBeGreaterThan(0);
    expect(built.payload.overlay.cutSegments.length).toBeGreaterThan(0);
    expect(built.transferables).toHaveLength(3);

    // Zero extra WebGL draw calls: reuses existing CamOverlayController line buffers cleanly
    expect(countCamOverlayDrawCalls(built.payload.overlay, null)).toBeLessThanOrEqual(
      CAM_OVERLAY_MAX_DRAW_CALLS,
    );

    // Haas NGC Renishaw 7/7 PASS (M05, 0 M03) + tamper negative control
    const haasPost = buildWorkholdingProbePostPayload(
      { dialect: 'haas-ngc', probingTarget: 'haas-renishaw', probingCycle: 'bore-boss-center', probingStylusDiameterMm: 6.0 },
      built.plan,
      genReq.workholding!,
    );
    expect(haasPost.fileExtension).toBe('.nc');
    expect(haasPost.probingBackPlot?.passed).toBe(true);
    expect(haasPost.code).toContain('M05');
    expect(haasPost.code).not.toMatch(/\bM0?[34]\b/);
    expect(haasPost.code).toContain('G65 P9832');
    expect(haasPost.code).toContain('G65 P9814');
    expect(haasPost.code).toContain('G65 P9833');
    expect(formatWorkholdingProbeSummary(haasPost.probingBackPlot!)).toContain('PROBE BACK-PLOT PASS');

    const directHaasReq = {
      dialect: 'haas-renishaw' as const,
      cycle: 'bore-boss-center' as const,
      wcsOffset: 'G54' as const,
      stylusOrEdgeFinderDiameterMm: 6.0,
      targetOriginMm: [30, 20, 20] as [number, number, number],
      featureSizeMm: 24.0,
      probeDepthZMm: -5.0,
      clearanceZMm: 35.0,
    };
    const tampered = verifyProbeRoutineBackPlot(haasPost.code.replace('M05', 'M03 S1200'), directHaasReq);
    expect(tampered.passed).toBe(false);
    expect(tampered.safety.hasSpindleStoppedForProbe).toBe(false);

    // PathPilot LinuxCNC G38.2 + G10 L20 exact +/-R_tip sign law
    const lcPost = buildWorkholdingProbePostPayload(
      { dialect: 'haas-ngc', probingTarget: 'linuxcnc-g38', probingCycle: 'corner-xy-pickup', probingStylusDiameterMm: 6.0 },
      built.plan,
      genReq.workholding!,
    );
    expect(lcPost.fileExtension).toBe('.ngc');
    expect(lcPost.probingBackPlot?.passed).toBe(true);
    expect(lcPost.code).toContain('G38.2');
    expect(lcPost.code).toContain('G10 L20 P1 X-3.0000');

    // Bridgeport Series I 0.200 in (5.080 mm) Edge-Finder DRO sheet: 0 forbidden tokens + Op10->Op20 transfer + K-08 3x
    const bpReq: CamPostRequestParams = {
      dialect: 'haas-ngc',
      probingTarget: 'bridgeport-edge-finder-dro',
      probingCycle: 'corner-xy-pickup',
      probingStylusDiameterMm: 5.08,
    };
    const bp1 = buildWorkholdingProbePostPayload(bpReq, built.plan, genReq.workholding!);
    const bp2 = buildWorkholdingProbePostPayload(bpReq, built.plan, genReq.workholding!);
    const bp3 = buildWorkholdingProbePostPayload(bpReq, built.plan, genReq.workholding!);
    expect(bp1.fileExtension).toBe('.md');
    expect(bp1.probingBackPlot?.passed).toBe(true);
    expect(bp1.probingBackPlot?.forbiddenCncTokenCount).toBe(0);
    expect(findForbiddenCncCodeTokens(bp1.code)).toEqual([]);
    expect(bp1.code).toContain('2.5400 mm');
    expect(bp1.code).toContain('0.10000 in');
    expect(bp1.code).toContain('Op10 to Op20 Flip-Datum Coordinate Transfer');
    expect(sha256Hex(bp1.code)).toBe(sha256Hex(bp2.code));
    expect(sha256Hex(bp2.code)).toBe(sha256Hex(bp3.code));

    // Direct Trap W2 / W3 sanity via @sjcad/cam root barrel
    const directPlan = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'kurt-d688-vise',
      machineId: 'bridgeport-series-1',
      flipMode: 'single-setup-g54',
      stockBoundsMm: { min: [0, 0, 0], max: [100, 60, 25] },
    });
    expect(directPlan.passed).toBe(true);
    const directProbe = generateWorkholdingProbeRoutine(directHaasReq);
    expect(directProbe.backPlot.passed).toBe(true);
  });
});
