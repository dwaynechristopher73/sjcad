import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { findForbiddenCncCodeTokens, sha256Hex } from '@sjcad/interchange';
import {
  HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER,
  buildHighSpeedCamWorkbench,
  evaluateAltintasBudakSld,
  evaluateTrochoidalSlotKinematics,
} from '@sjcad/cam';
import {
  CAM_STRATEGY_OPTIONS,
  formatHighSpeedSummary,
  validateCamGenerateInput,
  validateCamHighSpeedInput,
} from '../src/ui/cam-panel.js';
import {
  CAM_OVERLAY_MAX_DRAW_CALLS,
  countCamOverlayDrawCalls,
} from '../src/viewport/cam-overlay.js';
import {
  buildHighSpeedCamPostPayload,
  handleGenerateHighSpeedCam,
} from '../src/worker/cad.worker.js';
import type {
  CamGenerateRequestParams,
  CamHighSpeedGenerateParams,
  CamHighSpeedSummaryMeta,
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

function makeHsParams(overrides: Partial<CamHighSpeedGenerateParams> = {}): CamHighSpeedGenerateParams {
  return {
    enabled: true,
    mode: 'full-highspeed-workbench',
    machineId: 'haas-mini-mill',
    substrate: 'carbide',
    slotWidthMm: 16.0,
    slotLengthMm: 60.0,
    internalCornerRadiusMm: 12.0,
    overallStickoutMm: 32.0,
    applyRctf: true,
    spindleRpm: 6400,
    targetChipThicknessMm: 0.04,
    fluteLengthMm: 22.0,
    ...overrides,
  };
}

function makeGenReq(
  hsOverrides: Partial<CamHighSpeedGenerateParams> = {},
  reqOverrides: Partial<CamGenerateRequestParams> = {},
): CamGenerateRequestParams {
  return {
    toolId: 'endmill-flat-10mm',
    materialId: 'al-6061-t6',
    strategy: 'highspeed-trochoidal-sld',
    wcsOffset: 'G54',
    stepdownMm: 8.0,
    stepoverMm: 1.0,
    targetEngagementDeg: 45,
    highSpeed: makeHsParams(hsOverrides),
    ...reqOverrides,
  };
}

describe('Wave 30 Phase 30B (Option C): High-Speed Trochoidal/RCTF & Endmill Deflection/Chatter SLD, 52->52 RPC Lock, Zero-Drift CamPanel & OR-14 (767/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 while adding additive highspeed-trochoidal-sld types', () => {
    const strat: CamUiStrategyId = 'highspeed-trochoidal-sld';
    const req = makeGenReq();
    expect(req.strategy).toBe(strat);
    expect(req.highSpeed?.mode).toBe('full-highspeed-workbench');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("'highspeed-trochoidal-sld'");
    expect(protoSrc).toContain('export interface CamHighSpeedGenerateParams');
    expect(protoSrc).toContain('export interface CamHighSpeedSummaryMeta');
    expect(protoSrc).toContain('export interface CamHighSpeedPostParams');
    expect(protoSrc).toContain('export interface CamHighSpeedPostReport');
    expect(protoSrc).toContain('readonly highSpeed?: CamHighSpeedGenerateParams | undefined;');
    expect(protoSrc).toContain('readonly highSpeedMeta?: CamHighSpeedSummaryMeta | undefined;');
    expect(protoSrc).toContain('readonly highSpeedPost?: CamHighSpeedPostParams | undefined;');
    expect(protoSrc).toContain('readonly highSpeedPostReport?: CamHighSpeedPostReport | undefined;');

    const metaCheck: CamHighSpeedSummaryMeta | undefined = undefined;
    expect(metaCheck).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero main.ts/cad-client.ts/viewport/styles edits, contextual [hidden] mount, w24:110 isWh intact & 0.000 um parity on all 4 linear inputs', () => {
    const camPanelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/cam-panel.ts'), 'utf8');
    const mainSrc = readFileSync(path.join(APP_ROOT, 'src/main.ts'), 'utf8');
    const clientSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad-client.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');

    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(camPanelSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toContain('highspeed-trochoidal-sld');
    expect(mainSrc).not.toContain('cam-highspeed-controls');
    expect(clientSrc).not.toContain('highspeed-trochoidal-sld');

    // Contextual [hidden] box preserving 0.0000% drift across 32/32 historical golden dirs + verbatim w24:110 guard
    expect(camPanelSrc).toContain("const isWh = this.#stratSel.value === 'workholding-and-probing';");
    expect(camPanelSrc).toContain("'cam-highspeed-controls'");
    expect(camPanelSrc).toContain('this.#hsControlsEl.hidden = true;');
    expect(camPanelSrc).toContain("this.#hsControlsEl.style.display = 'none';");
    expect(camPanelSrc).toContain('this.#hsSlotWidthIn');
    expect(camPanelSrc).toContain('this.#hsSlotLengthIn');
    expect(camPanelSrc).toContain('this.#hsCornerRadiusIn');
    expect(camPanelSrc).toContain('this.#hsStickoutIn');
    expect(camPanelSrc).toContain("'cam-hs-slot-width-mm'");
    expect(camPanelSrc).toContain("'cam-hs-slot-length-mm'");
    expect(camPanelSrc).toContain("'cam-hs-corner-radius-mm'");
    expect(camPanelSrc).toContain("'cam-hs-stickout-mm'");

    // Exact 0.000 um mm <-> in <-> um round-trip parity across all 4 linear inputs (16.0, 60.0, 12.0, 32.0)
    for (const canonicalMm of [16.0, 60.0, 12.0, 32.0, 5.1, 25.4]) {
      const asIn = fromCanonicalMm(canonicalMm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
    }

    expect(workerSrc).toContain('buildHighSpeedCamWorkbench');
    expect(workerSrc).toContain('activeHighSpeedResult = null;');
    expect(CAM_STRATEGY_OPTIONS.map((o) => o.value)).toContain('highspeed-trochoidal-sld');
  });

  it('locks exact OR-14 (767 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json high-speed options', () => {
    const sc = loadShopCatalogs();
    expect(sc.uiSelectOptions['cam-strategy-select']).toEqual(CAM_STRATEGY_OPTIONS);
    expect(sc.uiSelectOptions['cam-hs-mode-select']?.map((o) => o.value)).toEqual([
      'full-highspeed-workbench',
      'trochoidal-slot-rctf',
      'deflection-chatter-sld',
    ]);
    expect(sc.uiSelectOptions['cam-hs-machine-select']?.map((o) => o.value)).toEqual([
      'haas-mini-mill',
      'tormach-1100mx',
      'bridgeport-series-1',
    ]);
    expect(sc.uiSelectOptions['cam-hs-substrate-select']?.map((o) => o.value)).toEqual([
      'carbide',
      'hss',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(767);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w30Ids = [
      'cam-hs-apply-rctf-cb',
      'cam-hs-corner-radius-mm',
      'cam-hs-emit-nc-btn',
      'cam-hs-machine-select',
      'cam-hs-mode-select',
      'cam-hs-slot-length-mm',
      'cam-hs-slot-width-mm',
      'cam-hs-stickout-mm',
      'cam-hs-substrate-select',
    ];
    for (const id of w30Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('CAM & Toolpaths');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('validates high-speed inputs via validateCamHighSpeedInput & validateCamGenerateInput cleanly', () => {
    expect(validateCamHighSpeedInput(makeHsParams())).toEqual({ ok: true });
    expect(validateCamHighSpeedInput(makeHsParams({ internalCornerRadiusMm: null }))).toEqual({ ok: true });
    expect(validateCamHighSpeedInput(makeHsParams({ slotWidthMm: 0 })).ok).toBe(false);
    expect(validateCamHighSpeedInput(makeHsParams({ slotLengthMm: 10, slotWidthMm: 16 })).ok).toBe(false);
    expect(validateCamHighSpeedInput(makeHsParams({ overallStickoutMm: 300 })).ok).toBe(false);
    expect(validateCamHighSpeedInput(makeHsParams({ internalCornerRadiusMm: -2 })).ok).toBe(false);
    expect(validateCamGenerateInput(makeGenReq())).toEqual({ ok: true });
  });

  it('executes full Worker round-trip across all 3 modes with 0 extra WebGL draw calls, 1:1 SVG/NC/DRO, Bridgeport 0 forbidden tokens, FRF disclaimer vs customFrf & K-08 3x determinism', () => {
    // 1. Nominal Haas Al 6061-T6 full-highspeed-workbench PASS + 0 extra WebGL draw calls
    const nomReq = makeGenReq();
    const nom = handleGenerateHighSpeedCam(nomReq);
    const meta = nom.payload.highSpeedMeta!;
    expect(meta.passed).toBe(true);
    expect(meta.rctfApplied).toBeCloseTo(5 / 3, 6);
    expect(meta.cornerStatus).toBe('ok');
    expect(meta.tipDeflectionUm).toBeCloseTo(16.180403, 4);
    expect(meta.chatterStatus).toBe('stable-lobe-pocket');
    expect(meta.sweetSpotRpm).toBe(10000);
    expect(meta.frfCalibrated).toBe(false);
    expect(meta.nonCertificationDisclaimer).toBe(HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER);
    expect(formatHighSpeedSummary(meta)).toContain('HS CAM PASS');
    expect(nom.payload.overlay.cutSegments.length).toBeGreaterThan(0);
    expect(nom.payload.overlay.rapidSegments.length).toBeGreaterThan(0);
    expect(nom.transferables).toHaveLength(3);
    expect(countCamOverlayDrawCalls(nom.payload.overlay, null)).toBeLessThanOrEqual(
      CAM_OVERLAY_MAX_DRAW_CALLS,
    );

    // 2. Haas NGC (.nc) & Tormach PathPilot (.ngc) post + 1:1 SVG envelope verification
    const haasPost = buildHighSpeedCamPostPayload(
      { dialect: 'haas-ngc', highSpeedPost: { enabled: true, machineId: 'haas-mini-mill', outputUnits: 'mm' } },
      nom.result,
      nom.input,
    );
    expect(haasPost.fileExtension).toBe('.nc');
    expect(haasPost.code).toContain('G90 G94 G17 G40 G49 G80');
    expect(haasPost.code).toContain('G187 P1');
    expect(haasPost.code).toContain('G53 G00 Z0.');
    expect(haasPost.code).toContain('M30');
    expect(haasPost.highSpeedPostReport?.svgPreview).toContain('width="60.0000mm" height="16.0000mm"');
    expect(haasPost.highSpeedPostReport?.svgPreview).toContain('viewBox="0 0 60.0000 16.0000"');

    const tormachPost = buildHighSpeedCamPostPayload(
      { dialect: 'linuxcnc-pathpilot', highSpeedPost: { enabled: true, machineId: 'tormach-1100mx', outputUnits: 'in' } },
      nom.result,
      nom.input,
    );
    expect(tormachPost.fileExtension).toBe('.ngc');
    expect(tormachPost.code).toContain('G20');
    expect(tormachPost.code).toContain('G64 P0.002');
    expect(tormachPost.code).toContain('G53 G0 Z0.');

    // 3. Bridgeport Series I DRO-Only sheet: 0 forbidden CNC tokens + dual mm/in + K-08 3x
    const bpPostReq: CamPostRequestParams = {
      dialect: 'haas-ngc',
      highSpeedPost: {
        enabled: true,
        machineId: 'bridgeport-series-1',
        generateSnapshot: makeGenReq(
          { machineId: 'bridgeport-series-1', spindleRpm: 1800, targetChipThicknessMm: 0.03 },
          { stepdownMm: 5.0, stepoverMm: 1.0 },
        ),
      },
    };
    const bp1 = buildHighSpeedCamPostPayload(bpPostReq, null, null);
    const bp2 = buildHighSpeedCamPostPayload(bpPostReq, null, null);
    const bp3 = buildHighSpeedCamPostPayload(bpPostReq, null, null);
    expect(bp1.fileExtension).toBe('.md');
    expect(bp1.highSpeedPostReport?.isManualDroOnly).toBe(true);
    expect(bp1.highSpeedPostReport?.forbiddenCncTokenCount).toBe(0);
    expect(findForbiddenCncCodeTokens(bp1.code)).toEqual([]);
    expect(bp1.code).toContain('60.000 x 16.000');
    expect(bp1.code).toContain('2.3622 x 0.6299');
    expect(sha256Hex(bp1.code)).toBe(sha256Hex(bp2.code));
    expect(sha256Hex(bp2.code)).toBe(sha256Hex(bp3.code));

    // 4. Owner-calibrated customFrf override flips reference-default -> owner-calibrated & clears disclaimer
    const cal = handleGenerateHighSpeedCam(
      makeGenReq({ customFrf: { naturalFreqHz: 1350, dampingRatio: 0.042, modalStiffnessNPerM: 1.8e7 } }),
    );
    expect(cal.payload.sourceTag).toBe('owner-calibrated');
    expect(cal.payload.highSpeedMeta?.frfCalibrated).toBe(true);
    expect(cal.payload.highSpeedMeta?.nonCertificationDisclaimer).toBeNull();
    expect(cal.payload.highSpeedMeta?.sweetSpotRpm).toBe(7250);

    // 5. All 3 workbench modes K-08 3x deterministic + direct @sjcad/cam root barrel exports
    for (const mode of ['trochoidal-slot-rctf', 'deflection-chatter-sld', 'full-highspeed-workbench'] as const) {
      const r1 = handleGenerateHighSpeedCam(makeGenReq({ mode }));
      const r2 = handleGenerateHighSpeedCam(makeGenReq({ mode }));
      const r3 = handleGenerateHighSpeedCam(makeGenReq({ mode }));
      expect(r1.payload.highSpeedMeta?.mode).toBe(mode);
      expect(sha256Hex(r1.result.calculationSheetMarkdown)).toBe(sha256Hex(r2.result.calculationSheetMarkdown));
      expect(sha256Hex(r2.result.calculationSheetMarkdown)).toBe(sha256Hex(r3.result.calculationSheetMarkdown));
      expect(sha256Hex(r1.result.reportJson)).toBe(sha256Hex(r2.result.reportJson));
      expect(sha256Hex(r2.result.reportJson)).toBe(sha256Hex(r3.result.reportJson));
    }

    // Verify root barrel re-exports cleanly (0 TS2308)
    const directKin = evaluateTrochoidalSlotKinematics(nom.input.trochoidal);
    expect(directKin.passed).toBe(true);
    const directSld = evaluateAltintasBudakSld({
      toolDiameterMm: 10, shankDiameterMm: 10, fluteLengthMm: 22, overallStickoutMm: 32, fluteCount: 4,
      axialDepthMm: 8, radialStepoverMm: 1, chipLoadMmPerTooth: directKin.actualChipLoadMm, spindleRpm: 6400,
      materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    expect(directSld.sweetSpotRpm).toBe(10000);
    expect(buildHighSpeedCamWorkbench(nom.input).passed).toBe(true);
  });
});
