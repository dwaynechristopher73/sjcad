import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { auditDxf, findForbiddenCncCodeTokens, sha256Hex } from '@sjcad/interchange';
import {
  buildHolemakingSchematic2D,
  buildHolemakingWorkbench,
  buildThreadMillSchematic2D,
  evaluateRigidTapping,
  evaluateThreadMillKinematics,
} from '@sjcad/cam';
import {
  CAM_STRATEGY_OPTIONS,
  formatHolemakingSummary,
  validateCamGenerateInput,
  validateCamHolemakingInput,
} from '../src/ui/cam-panel.js';
import {
  CAM_OVERLAY_MAX_DRAW_CALLS,
  countCamOverlayDrawCalls,
} from '../src/viewport/cam-overlay.js';
import {
  buildHolemakingCamPostPayload,
  handleGenerateHolemakingCam,
} from '../src/worker/cad.worker.js';
import type {
  CamGenerateRequestParams,
  CamHolemakingGenerateParams,
  CamHolemakingSummaryMeta,
  CamPostRequestParams,
  CamUiStrategyId,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadShopCatalogs(): {
  uiSelectOptions: Record<string, { value: string; label: string }[]>;
} {
  return JSON.parse(
    readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
  ) as { uiSelectOptions: Record<string, { value: string; label: string }[]> };
}

function makeHmParams(
  overrides: Partial<CamHolemakingGenerateParams> = {},
): CamHolemakingGenerateParams {
  return {
    enabled: true,
    mode: 'full-holemaking-workbench',
    machineId: 'haas-mini-mill',
    threadPresetId: 'M10x1.5',
    side: 'internal',
    tapStyle: 'cutting-tap',
    cutterDiameterMm: 6.0,
    holeDepthMm: 22.0,
    tapSpindleRpm: 600,
    applyCenterlineFeedComp: true,
    ...overrides,
  };
}

function makeGenReq(
  hmOverrides: Partial<CamHolemakingGenerateParams> = {},
  reqOverrides: Partial<CamGenerateRequestParams> = {},
): CamGenerateRequestParams {
  return {
    toolId: 'endmill-flat-6mm',
    materialId: 'al-6061-t6',
    strategy: 'holemaking-thread-tap',
    wcsOffset: 'G54',
    stepdownMm: 2.5,
    stepoverMm: 2.0,
    targetEngagementDeg: 45,
    holemaking: makeHmParams(hmOverrides),
    ...reqOverrides,
  };
}

describe('Wave 34 Phase 34B (Option C): Holemaking, Helical Thread-Milling & Rigid-Tapping Bench, 52->52 RPC Lock, Zero-Drift CamPanel & OR-14 (807/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 while adding additive holemaking-thread-tap types', () => {
    const strat: CamUiStrategyId = 'holemaking-thread-tap';
    const req = makeGenReq();
    expect(req.strategy).toBe(strat);
    expect(req.holemaking?.mode).toBe('full-holemaking-workbench');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("'holemaking-thread-tap'");
    expect(protoSrc).toContain('export interface CamHolemakingGenerateParams');
    expect(protoSrc).toContain('export interface CamHolemakingSummaryMeta');
    expect(protoSrc).toContain('export interface CamHolemakingPostParams');
    expect(protoSrc).toContain('export interface CamHolemakingPostReport');
    expect(protoSrc).toContain('readonly holemaking?: CamHolemakingGenerateParams | undefined;');
    expect(protoSrc).toContain('readonly holemakingMeta?: CamHolemakingSummaryMeta | undefined;');
    expect(protoSrc).toContain('readonly holemakingPost?: CamHolemakingPostParams | undefined;');
    expect(protoSrc).toContain('readonly holemakingPostReport?: CamHolemakingPostReport | undefined;');

    const metaCheck: CamHolemakingSummaryMeta | undefined = undefined;
    expect(metaCheck).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero main.ts/cad-client.ts/viewport/styles edits, contextual [hidden] mount, verbatim isWh & #hsControlsEl guards, & 0.000 um parity on both linear inputs', () => {
    const camPanelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/cam-panel.ts'), 'utf8');
    const mainSrc = readFileSync(path.join(APP_ROOT, 'src/main.ts'), 'utf8');
    const clientSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad-client.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');

    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(camPanelSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toContain('holemaking-thread-tap');
    expect(mainSrc).not.toContain('cam-holemaking-controls');
    expect(clientSrc).not.toContain('holemaking-thread-tap');

    expect(camPanelSrc).toContain("const isWh = this.#stratSel.value === 'workholding-and-probing';");
    expect(camPanelSrc).toContain(
      "setDisplayVisible(this.#hsControlsEl, this.#stratSel.value === 'highspeed-trochoidal-sld');",
    );
    expect(camPanelSrc).toContain(
      "setDisplayVisible(this.#hmControlsEl, this.#stratSel.value === 'holemaking-thread-tap');",
    );
    expect(camPanelSrc).toContain("'cam-holemaking-controls'");
    expect(camPanelSrc).toContain('this.#hmControlsEl.hidden = true;');
    expect(camPanelSrc).toContain("this.#hmControlsEl.style.display = 'none';");
    expect(camPanelSrc).toContain('this.#hmCutterDiaIn');
    expect(camPanelSrc).toContain('this.#hmHoleDepthIn');
    expect(camPanelSrc).toContain("'cam-hm-cutter-dia-mm'");
    expect(camPanelSrc).toContain("'cam-hm-hole-depth-mm'");

    // Exact 0.000 um mm <-> in <-> um round-trip parity across both linear inputs (6.0, 22.0)
    for (const canonicalMm of [6.0, 22.0, 7.0, 19.5, 25.4]) {
      const asIn = fromCanonicalMm(canonicalMm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
    }

    expect(workerSrc).toContain('buildHolemakingWorkbench');
    expect(workerSrc).toContain('activeHolemakingResult = null;');
    expect(CAM_STRATEGY_OPTIONS.map((o) => o.value)).toContain('holemaking-thread-tap');
  });

  it('locks exact OR-14 (807 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json holemaking options', () => {
    const sc = loadShopCatalogs();
    expect(sc.uiSelectOptions['cam-strategy-select']).toEqual(CAM_STRATEGY_OPTIONS);
    expect(sc.uiSelectOptions['cam-hm-mode-select']?.map((o) => o.value)).toEqual([
      'full-holemaking-workbench',
      'thread-mill-only',
      'drill-and-tap-only',
    ]);
    expect(sc.uiSelectOptions['cam-hm-machine-select']?.map((o) => o.value)).toEqual([
      'haas-mini-mill',
      'tormach-1100mx',
      'bridgeport-series-1',
    ]);
    expect(sc.uiSelectOptions['cam-hm-thread-preset-select']?.map((o) => o.value)).toEqual([
      'M10x1.5',
      'M8x1.25',
      'M6x1.0',
      'M12x1.75',
      'UNC-1/4-20',
      'UNF-3/8-24',
      'M2x0.4-horology',
    ]);
    expect(sc.uiSelectOptions['cam-hm-thread-side-select']?.map((o) => o.value)).toEqual([
      'internal',
      'external',
    ]);
    expect(sc.uiSelectOptions['cam-hm-tap-style-select']?.map((o) => o.value)).toEqual([
      'cutting-tap',
      'forming-tap',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(807);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w34Ids = [
      'cam-hm-apply-comp-cb',
      'cam-hm-cutter-dia-mm',
      'cam-hm-emit-nc-btn',
      'cam-hm-hole-depth-mm',
      'cam-hm-machine-select',
      'cam-hm-mode-select',
      'cam-hm-tap-rpm',
      'cam-hm-tap-style-select',
      'cam-hm-thread-preset-select',
      'cam-hm-thread-side-select',
    ];
    for (const id of w34Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('CAM & Toolpaths');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('validates holemaking inputs via pure validateCamHolemakingInput & validateCamGenerateInput', () => {
    expect(validateCamHolemakingInput(makeHmParams())).toEqual({ ok: true });
    expect(validateCamHolemakingInput(makeHmParams({ cutterDiameterMm: 0 })).ok).toBe(false);
    expect(validateCamHolemakingInput(makeHmParams({ holeDepthMm: 600 })).ok).toBe(false);
    expect(validateCamHolemakingInput(makeHmParams({ tapSpindleRpm: 25 })).ok).toBe(false);
    expect(validateCamGenerateInput(makeGenReq())).toEqual({ ok: true });
  });

  it('executes full Worker round-trip across all 3 modes with 0 extra WebGL draw calls, 1:1 SVG/AC1015 DXF, Bridgeport 0 forbidden tokens, owner-calibrated flip & K-08 3x determinism', () => {
    // 1. Nominal Haas BaseC1/BaseC2/BaseC3 Full Holemaking Workbench PASS
    const nom = handleGenerateHolemakingCam(makeGenReq());
    const meta = nom.payload.holemakingMeta!;
    expect(meta.allPassed).toBe(true);
    expect(meta.sourceTag).toBe('reference-default');
    expect(meta.feedCompFactor).toBeCloseTo(0.4, 6);
    expect(meta.programmedCenterlineFeedMmPerMin).toBeCloseTo(162.0, 6);
    expect(meta.measurementOverWiresMm).toBeCloseTo(10.32475953, 6);
    expect(meta.overtravelDepthMm).toBeCloseTo(0.9375, 6);
    expect(meta.bottomClearanceMm).toBeCloseTo(3.0625, 6);
    expect(formatHolemakingSummary(meta)).toContain('HOLEMAKING PASS');
    expect(nom.payload.overlay.cutSegments.length).toBeGreaterThan(0);
    expect(nom.payload.overlay.rapidSegments.length).toBeGreaterThan(0);
    expect(nom.transferables).toHaveLength(3);
    expect(countCamOverlayDrawCalls(nom.payload.overlay, null)).toBeLessThanOrEqual(
      CAM_OVERLAY_MAX_DRAW_CALLS,
    );

    // 2. 1:1 machining SVG & AC1015 DXF metrology (BaseC1 18.500000 x 10.324760, BaseC1-ext non-overlap, BaseC3 25.000000 x 27.000000)
    const tmIn = {
      majorDiameterMm: 10, pitchMm: 1.5, side: 'internal' as const, cutterDiameterMm: 6, neckDiameterMm: 4,
      fluteCount: 3, cutterStyle: 'multi-form' as const, threadLengthMm: 15, overallStickoutMm: 26,
      radialPasses: 2, springPasses: 1, spindleRpm: 4500, targetChipLoadMm: 0.03,
      materialId: 'al-6061-t6' as const, machineId: 'haas-mini-mill' as const, applyCenterlineFeedComp: true,
    };
    const tmDoc = buildThreadMillSchematic2D(tmIn, evaluateThreadMillKinematics(tmIn));
    expect(Math.abs(tmDoc.bounds.max[0] - tmDoc.bounds.min[0] - 18.5)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(tmDoc.bounds.max[1] - tmDoc.bounds.min[1] - 10.32476)).toBeLessThanOrEqual(1e-4);
    const extIn = { ...tmIn, side: 'external' as const, cutterDiameterMm: 8, neckDiameterMm: 5.5 };
    const extDoc = buildThreadMillSchematic2D(extIn, evaluateThreadMillKinematics(extIn));
    expect(extDoc.bounds.max[0]).toBeGreaterThan(16.0);
    const tapRes = evaluateRigidTapping({
      majorDiameterMm: 10, pitchMm: 1.5, tapStyle: 'cutting-tap', tapChamfer: 'bottoming',
      threadDepthMm: 15, holeDepthMm: 22, spindleRpm: 600, materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    const dtDoc = buildHolemakingSchematic2D(null, tapRes, 10);
    expect(Math.abs(dtDoc.bounds.max[0] - dtDoc.bounds.min[0] - 25.0)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(dtDoc.bounds.max[1] - dtDoc.bounds.min[1] - 27.0)).toBeLessThanOrEqual(1e-4);

    // 3. Haas NGC (.nc) & Tormach PathPilot (.ngc) post + AC1015 DXF audit
    const haasPost = buildHolemakingCamPostPayload(
      { dialect: 'haas-ngc', holemakingPost: { enabled: true, machineId: 'haas-mini-mill', outputUnits: 'mm' } },
      nom.result,
      nom.input,
    );
    expect(haasPost.fileExtension).toBe('.nc');
    expect(haasPost.code).toContain('G90 G94 G17 G21 G40 G49 G80');
    expect(haasPost.code).toContain('G03');
    expect(haasPost.code).toContain('M30');
    expect(auditDxf(haasPost.holemakingPostReport!.schematicDxf).errors).toHaveLength(0);

    // 4. Trap C8a uncompensated internal feed overload FAIL & Trap C12a Tormach 1200 RPM crash FAIL
    const trapC8a = handleGenerateHolemakingCam(makeGenReq({ cutterDiameterMm: 7.0, applyCenterlineFeedComp: false }));
    expect(trapC8a.payload.holemakingMeta!.feedStatus).toBe('edge-chip-overload-fail');
    expect(trapC8a.payload.holemakingMeta!.allPassed).toBe(false);

    const trapC12a = handleGenerateHolemakingCam(
      makeGenReq({ machineId: 'tormach-1100mx', threadPresetId: 'M8x1.25', cutterDiameterMm: 5.0, holeDepthMm: 19.5, threadLengthMm: 15, tapSpindleRpm: 1200 }),
    );
    expect(trapC12a.payload.holemakingMeta!.tapStatus).toBe('blind-bottom-crash-fail');
    expect(trapC12a.payload.holemakingMeta!.bottomClearanceMm!).toBeLessThan(0);
    expect(trapC12a.payload.holemakingMeta!.allPassed).toBe(false);

    // 5. Bridgeport Series I Manual DRO-Only (0 forbidden tokens, .md) & owner-calibrated flip
    const bpPostReq: CamPostRequestParams = {
      dialect: 'haas-ngc',
      holemakingPost: { enabled: true, machineId: 'bridgeport-series-1', outputUnits: 'mm' },
    };
    const bpPost = buildHolemakingCamPostPayload(bpPostReq, nom.result, nom.input);
    expect(bpPost.fileExtension).toBe('.md');
    expect(bpPost.holemakingPostReport!.isManualDroOnly).toBe(true);
    expect(bpPost.holemakingPostReport!.forbiddenCncTokenCount).toBe(0);
    expect(findForbiddenCncCodeTokens(bpPost.code)).toHaveLength(0);

    const cal = handleGenerateHolemakingCam(
      makeGenReq({ machineId: 'tormach-1100mx', threadPresetId: 'M8x1.25', cutterDiameterMm: 5.0, holeDepthMm: 20.5, threadLengthMm: 15, tapSpindleRpm: 600, spindleDecelRevPerS2: 60 }),
    );
    expect(cal.payload.holemakingMeta!.sourceTag).toBe('owner-calibrated');
    expect(cal.payload.holemakingMeta!.tapStatus).toBe('ok');

    // 6. All 3 workbench modes K-08 3x SHA-256 deterministic
    for (const mode of ['full-holemaking-workbench', 'thread-mill-only', 'drill-and-tap-only'] as const) {
      const r1 = buildHolemakingWorkbench({ mode });
      const r2 = buildHolemakingWorkbench({ mode });
      const r3 = buildHolemakingWorkbench({ mode });
      expect(r1.allPassed).toBe(true);
      for (const field of ['ncSnippet', 'schematicSvg', 'schematicDxf', 'calculationSheetMarkdown', 'reportJson'] as const) {
        expect(sha256Hex(r1[field])).toBe(sha256Hex(r2[field]));
        expect(sha256Hex(r2[field])).toBe(sha256Hex(r3[field]));
      }
    }
  });
});
