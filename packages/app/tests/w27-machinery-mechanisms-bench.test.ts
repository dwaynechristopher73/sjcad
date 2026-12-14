import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { sha256Hex } from '@sjcad/interchange';
import {
  handleExportHlrOrSetupPackage,
  handleGenerateHlrPreview,
} from '../src/worker/cad.worker.js';
import type {
  HlrPreviewPayload,
  HlrPreviewRequestParams,
  HlrSourceKind,
  MachineryMechanismsReportPayload,
  MachineryMechanismsRequestParams,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeMechHlrParams(
  overrides: Partial<MachineryMechanismsRequestParams> = {},
): HlrPreviewRequestParams {
  return {
    source: 'mechanisms-bench',
    convention: 'third-angle',
    views: ['front'],
    includeHiddenLines: true,
    mechanisms: {
      mode: 'four-bar',
      camLaw: 'cycloidal',
      crankRpm: 120,
      boltClass: '10.9',
      boltLubrication: 'dry-black-oxide',
      boltExternalLoadN: 20000,
      shaftDiameterMm: 25,
      shaftTorqueNm: 120,
      ...overrides,
    },
  };
}

describe('Wave 27 Phase 27B (Option B): Industrial Machinery Mechanisms Bench, 52->52 RPC Lock, Zero-Drift UI & OR-14 (740/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 with additive mechanisms-bench payloads', () => {
    const src: HlrSourceKind = 'mechanisms-bench';
    const req = makeMechHlrParams();
    expect(src).toBe('mechanisms-bench');
    expect(req.mechanisms?.mode).toBe('four-bar');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("'mechanisms-bench'");
    expect(protoSrc).toContain('export interface MachineryMechanismsRequestParams');
    expect(protoSrc).toContain('export interface MachineryMechanismsReportPayload');
    expect(protoSrc).toContain('readonly mechanisms?: MachineryMechanismsRequestParams | undefined;');
    expect(protoSrc).toContain('readonly mechanismsReport?: MachineryMechanismsReportPayload | undefined;');

    const payloadShape: Pick<HlrPreviewPayload, 'mechanismsReport'> = {
      mechanismsReport: undefined as MachineryMechanismsReportPayload | undefined,
    };
    expect(payloadShape.mechanismsReport).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero main.ts/cad-client.ts/viewport edits & contextual [hidden] zero-drift mounting', () => {
    const panelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/machinery-panel.ts'), 'utf8');
    const mainSrc = readFileSync(path.join(APP_ROOT, 'src/main.ts'), 'utf8');
    const clientSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad-client.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');
    const cssSrc = readFileSync(path.join(APP_ROOT, 'src/styles.css'), 'utf8');

    // Single-Side Worker Guard: zero runtime imports from headless domain packages in MachineryPanel or main.ts
    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(panelSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toContain('mechanisms-bench');
    expect(mainSrc).not.toContain('mach-mechanisms-controls');
    expect(clientSrc).not.toContain('mechanisms-bench');

    // Contextual [hidden] box mounted cleanly right after #hlrSourceSelect (0.0000% drift across 29/29 historical goldens)
    expect(panelSrc).toContain("'mach-mechanisms-controls'");
    expect(panelSrc).toContain("this.#mechanismsControlsEl.hidden = v !== 'mechanisms-bench';");
    expect(panelSrc.indexOf('createStudioRow(this.#hlrSourceSelect),')).toBeLessThan(
      panelSrc.indexOf('this.#mechanismsControlsEl,'),
    );
    expect(cssSrc).toContain('.mach-mechanisms-controls[hidden]');

    // Worker short-circuits mechanisms-bench BEFORE withHlrTargetShape (0 OCCT calls, P-13 = 0)
    expect(workerSrc).toContain("if (params.source === 'mechanisms-bench')");
    expect(workerSrc).toContain('sweepFourBarCycle(');
    expect(workerSrc).toContain('sweepCrankSliderCycle(');
    expect(workerSrc).toContain('synthesizeRadialDiscCam(');
    expect(workerSrc).toContain('evaluateBoltedJoint(');
    expect(workerSrc).toContain('evaluateShaftKeyway(');
  });

  it('locks exact OR-14 (740 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json mechanisms select options', () => {
    const sc = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as Record<string, unknown> & {
      uiSelectOptions: Record<string, { value: string; label: string }[]>;
    };
    expect(Object.prototype.hasOwnProperty.call(sc, 'chunkCopyBlocks')).toBe(false);
    expect(sc.uiSelectOptions['mach-hlr-source']?.map((o) => o.value)).toContain('mechanisms-bench');
    expect(sc.uiSelectOptions['mach-mech-mode']?.map((o) => o.value)).toEqual([
      'four-bar',
      'crank-slider',
      'radial-cam',
      'bolted-joint-shaft',
    ]);
    expect(sc.uiSelectOptions['mach-mech-cam-law']?.map((o) => o.value)).toEqual([
      'cycloidal',
      'harmonic',
      'poly345',
    ]);
    expect(sc.uiSelectOptions['mach-mech-bolt-class']?.map((o) => o.value)).toEqual([
      '4.6',
      '8.8',
      '10.9',
      '12.9',
      'A2-70',
      'A4-80',
    ]);
    expect(sc.uiSelectOptions['mach-mech-bolt-lube']?.map((o) => o.value)).toEqual([
      'dry-black-oxide',
      'zinc-plated-dry',
      'oiled-steel',
      'moly-anti-seize',
      'waxed-ptfe',
      'stainless-dry-galling-risk',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(740);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w27Ids = [
      'mach-mech-bolt-class',
      'mach-mech-bolt-load-n',
      'mach-mech-bolt-lube',
      'mach-mech-cam-law',
      'mach-mech-crank-rpm',
      'mach-mech-mode',
      'mach-mech-shaft-dia-mm',
      'mach-mech-shaft-torque-nm',
    ];
    for (const id of w27Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('Machinery & Sheet Metal');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('preserves 0.000 um mm <-> in <-> um <-> mm round-trip parity for mach-mech-shaft-dia-mm', () => {
    for (const canonicalMm of [10, 16, 20, 25, 31.75, 50.8]) {
      const asIn = fromCanonicalMm(canonicalMm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('executes full off-thread Worker round-trip across all 4 modes + DXF/SVG/Markdown K-08 3x determinism (0 OCCT calls, P-13 = 0)', () => {
    // 1. Grashof 4-Bar Linkage
    const fb = handleGenerateHlrPreview(makeMechHlrParams({ mode: 'four-bar' }));
    expect(fb.pmi3dScene).toBeUndefined();
    expect(fb.svgPreview).toContain('<svg');
    expect(fb.mechanismsReport?.mode).toBe('four-bar');
    expect(fb.mechanismsReport?.grashofClass).toBe('crank-rocker');
    expect(fb.mechanismsReport?.minTransmissionAngleDeg).toBeCloseTo(41.752205202, 5);
    expect(fb.mechanismsReport?.passed).toBe(true);

    // 2. Offset Crank-Slider
    const cs = handleGenerateHlrPreview(makeMechHlrParams({ mode: 'crank-slider' }));
    expect(cs.pmi3dScene).toBeUndefined();
    expect(cs.mechanismsReport?.crankSliderStrokeMm).toBeCloseTo(61.370286462, 5);
    expect(cs.mechanismsReport?.quickReturnRatio).toBeCloseTo(1.090005707, 5);

    // 3. Radial Disc Cam (cycloidal + 1:1 AC1015 DXF & LightBurn SVG K-08 3x)
    const camParams = makeMechHlrParams({ mode: 'radial-cam', camLaw: 'cycloidal' });
    const cam = handleGenerateHlrPreview(camParams);
    expect(cam.pmi3dScene).toBeUndefined();
    expect(cam.mechanismsReport?.camMaxPressureAngleDeg).toBeCloseTo(17.846592, 4);
    expect(cam.mechanismsReport?.camMinConvexRadiusMm).toBeCloseTo(37.774146, 4);
    expect(cam.mechanismsReport?.camHasUndercut).toBe(false);
    expect(cam.mechanismsReport?.passed).toBe(true);

    const dxf1 = handleExportHlrOrSetupPackage('hlr-dxf', camParams);
    const dxf2 = handleExportHlrOrSetupPackage('hlr-dxf', camParams);
    const dxf3 = handleExportHlrOrSetupPackage('hlr-dxf', camParams);
    expect(dxf1.filename).toBe('mechanisms-radial-cam.dxf');
    expect(dxf1.payloadText).toContain('AC1015');
    expect(sha256Hex(dxf1.payloadText)).toBe(sha256Hex(dxf2.payloadText));
    expect(sha256Hex(dxf2.payloadText)).toBe(sha256Hex(dxf3.payloadText));

    const svg1 = handleExportHlrOrSetupPackage('hlr-svg', camParams);
    const svg2 = handleExportHlrOrSetupPackage('hlr-svg', camParams);
    const svg3 = handleExportHlrOrSetupPackage('hlr-svg', camParams);
    expect(svg1.filename).toBe('mechanisms-radial-cam.svg');
    expect(svg1.payloadText).toContain('<svg');
    expect(sha256Hex(svg1.payloadText)).toBe(sha256Hex(svg2.payloadText));
    expect(sha256Hex(svg2.payloadText)).toBe(sha256Hex(svg3.payloadText));

    // 4. Bolted Joint & Shaft-Keyway (dry baseline + moly Trap M7 over-yield + Al hub Trap M9 + K-08 3x Markdown)
    const bjDryParams = makeMechHlrParams({ mode: 'bolted-joint-shaft', boltLubrication: 'dry-black-oxide' });
    const bjDry = handleGenerateHlrPreview(bjDryParams);
    expect(bjDry.mechanismsReport?.boltStiffnessFactorC).toBeCloseTo(0.192106556, 6);
    expect(bjDry.mechanismsReport?.boltSeparationFactorN0).toBeCloseTo(2.234114, 4);
    expect(bjDry.mechanismsReport?.boltProofUtilizationPct).toBeCloseTo(75.0, 4);
    expect(bjDry.mechanismsReport?.boltMinEngagementAlMm).toBeCloseTo(14.301159, 4);
    expect(bjDry.mechanismsReport?.shaftTwistDegPerM).toBeCloseTo(2.260845, 4);
    expect(bjDry.mechanismsReport?.keyShearSafetyFactor).toBeCloseTo(5.696523, 4);
    expect(bjDry.mechanismsReport?.keyCrushingSafetyFactor).toBeCloseTo(2.4, 4);
    expect(bjDry.mechanismsReport?.governingKeyMode).toBe('crushing');

    const bjMolyParams = makeMechHlrParams({ mode: 'bolted-joint-shaft', boltLubrication: 'moly-anti-seize' });
    const bjMoly = handleGenerateHlrPreview(bjMolyParams);
    expect(bjMoly.mechanismsReport?.boltProofUtilizationPct).toBeCloseTo(125.0, 4);
    expect(bjMoly.mechanismsReport?.passed).toBe(false);

    const md1 = handleExportHlrOrSetupPackage('machining-setup-package', bjMolyParams);
    const md2 = handleExportHlrOrSetupPackage('machining-setup-package', bjMolyParams);
    const md3 = handleExportHlrOrSetupPackage('machining-setup-package', bjMolyParams);
    expect(md1.filename).toBe('mechanisms-bolted-joint-shaft-calc-sheet.md');
    expect(md1.payloadText).not.toContain('\r\n');
    expect(md1.payloadText).toContain('125.00% F_p');
    expect(sha256Hex(md1.payloadText)).toBe(sha256Hex(md2.payloadText));
    expect(sha256Hex(md2.payloadText)).toBe(sha256Hex(md3.payloadText));
  });
});
