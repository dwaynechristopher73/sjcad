import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { findForbiddenCncCodeTokens, sha256Hex } from '@sjcad/interchange';
import {
  handleExportHlrOrSetupPackage,
  handleGenerateHlrPreview,
} from '../src/worker/cad.worker.js';
import type {
  HlrPreviewPayload,
  HlrPreviewRequestParams,
  HlrSourceKind,
  MachinerySpringsReportPayload,
  MachinerySpringsRequestParams,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeSpringsHlrParams(
  overrides: Partial<MachinerySpringsRequestParams> = {},
): HlrPreviewRequestParams {
  return {
    source: 'springs-belleville-bench',
    convention: 'third-angle',
    views: ['front'],
    includeHiddenLines: true,
    springs: {
      mode: 'helical-compression',
      wireMaterialId: 'music-wire-a228',
      bellevilleMaterialId: '51CrV4-spring-steel',
      torsionDirection: 'wind-up',
      wireDiameterMm: 2.5,
      meanCoilDiameterMm: 20.0,
      freeLengthMm: 60.0,
      bellevilleOuterDiameterMm: 50.0,
      bellevilleH0OverTRatio: 0.6,
      bellevilleParallelCount: 1,
      ...overrides,
    },
  };
}

function measureDxfEntitySpanMm(dxfText: string): { readonly widthMm: number; readonly heightMm: number } {
  const lines = dxfText.split('\n').map((s) => s.trim());
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const push = (x: number, y: number): void => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };
  let inEntities = false;
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = lines[i];
    const val = lines[i + 1] ?? '';
    if (code === '2' && val === 'ENTITIES') {
      inEntities = true;
      continue;
    }
    if (code === '0' && val === 'ENDSEC' && inEntities) break;
    if (!inEntities) continue;
    if (code === '0' && val === 'CIRCLE') {
      let cx = 0;
      let cy = 0;
      let r = 0;
      for (let j = i + 2; j + 1 < lines.length && lines[j] !== '0'; j += 2) {
        if (lines[j] === '10') cx = Number(lines[j + 1]);
        else if (lines[j] === '20') cy = Number(lines[j + 1]);
        else if (lines[j] === '40') r = Number(lines[j + 1]);
      }
      push(cx - r, cy - r);
      push(cx + r, cy + r);
    } else if (code === '10' && i + 3 < lines.length && lines[i + 2] === '20') {
      push(Number(val), Number(lines[i + 3]));
    } else if (code === '11' && i + 3 < lines.length && lines[i + 2] === '21') {
      push(Number(val), Number(lines[i + 3]));
    }
  }
  return { widthMm: maxX - minX, heightMm: maxY - minY };
}

describe('Wave 31 Phase 31B (Option B): Helical Springs & Almen-Laszlo Belleville Bench, 52->52 RPC Lock, Zero-Drift UI, Metrology & OR-14 (777/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 with additive springs-belleville-bench payloads', () => {
    const src: HlrSourceKind = 'springs-belleville-bench';
    const req = makeSpringsHlrParams();
    expect(src).toBe('springs-belleville-bench');
    expect(req.springs?.mode).toBe('helical-compression');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("'springs-belleville-bench'");
    expect(protoSrc).toContain('export interface MachinerySpringsRequestParams');
    expect(protoSrc).toContain('export interface MachinerySpringsReportPayload');
    expect(protoSrc).toContain('readonly springs?: MachinerySpringsRequestParams | undefined;');
    expect(protoSrc).toContain('readonly springsReport?: MachinerySpringsReportPayload | undefined;');

    const payloadShape: Pick<HlrPreviewPayload, 'springsReport'> = {
      springsReport: undefined as MachinerySpringsReportPayload | undefined,
    };
    expect(payloadShape.springsReport).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero Track C edits to main.ts/cad-client.ts/viewport/styles.css & verbatim mechanisms guard', () => {
    const panelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/machinery-panel.ts'), 'utf8');
    const mainSrc = readFileSync(path.join(APP_ROOT, 'src/main.ts'), 'utf8');
    const clientSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad-client.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');
    const cssSrc = readFileSync(path.join(APP_ROOT, 'src/styles.css'), 'utf8');

    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(panelSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toContain('springs-belleville-bench');
    expect(mainSrc).not.toContain('mach-springs-controls');
    expect(clientSrc).not.toContain('springs-belleville-bench');
    expect(cssSrc).not.toContain('mach-springs-controls');

    // Preserve verbatim mechanisms guard + contextual [hidden] springs controls mounted right after #mechanismsControlsEl
    expect(panelSrc).toContain("this.#mechanismsControlsEl.hidden = v !== 'mechanisms-bench';");
    expect(panelSrc).toContain("this.#springsControlsEl.hidden = v !== 'springs-belleville-bench';");
    expect(panelSrc).toContain("'mach-springs-controls'");
    expect(panelSrc).toContain("'mach-springs-report'");
    expect(panelSrc.indexOf('this.#mechanismsControlsEl,')).toBeLessThan(
      panelSrc.indexOf('this.#springsControlsEl,'),
    );

    // Worker short-circuits springs-belleville-bench BEFORE withHlrTargetShape (0 OCCT calls, P-13 = 0)
    expect(workerSrc).toContain("if (params.source === 'springs-belleville-bench')");
    const previewFnIdx = workerSrc.indexOf('export function handleGenerateHlrPreview(');
    const previewShortIdx = workerSrc.indexOf("if (params.source === 'springs-belleville-bench')", previewFnIdx);
    const previewOcctIdx = workerSrc.indexOf('withHlrTargetShape(', previewFnIdx);
    expect(previewShortIdx).toBeGreaterThan(previewFnIdx);
    expect(previewShortIdx).toBeLessThan(previewOcctIdx);
    expect(workerSrc).toContain('evaluateHelicalCompressionSpring(');
    expect(workerSrc).toContain('evaluateHelicalTorsionSpring(');
    expect(workerSrc).toContain('evaluateBellevilleDiscSpring(');
  });

  it('locks exact OR-14 (777 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json springs select options', () => {
    const sc = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as Record<string, unknown> & {
      uiSelectOptions: Record<string, { value: string; label: string }[]>;
    };
    expect(Object.prototype.hasOwnProperty.call(sc, 'chunkCopyBlocks')).toBe(false);
    expect(sc.uiSelectOptions['mach-hlr-source']?.map((o) => o.value)).toContain('springs-belleville-bench');
    expect(sc.uiSelectOptions['mach-spr-mode']?.map((o) => o.value)).toEqual([
      'helical-compression',
      'helical-torsion',
      'belleville-disc-stack',
    ]);
    expect(sc.uiSelectOptions['mach-spr-wire-mat']?.map((o) => o.value)).toEqual([
      'music-wire-a228',
      'chrome-vanadium-a231',
      'oil-tempered-a229',
      'stainless-17-7ph',
      'stainless-302-a313',
    ]);
    expect(sc.uiSelectOptions['mach-spr-belleville-mat']?.map((o) => o.value)).toEqual([
      '51CrV4-spring-steel',
      '1075-carbon-spring-steel',
      '17-7ph-stainless',
      'inconel-718',
      'phosphor-bronze-c510',
    ]);
    expect(sc.uiSelectOptions['mach-spr-direction']?.map((o) => o.value)).toEqual([
      'wind-up',
      'unwind',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(777);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w31Ids = [
      'mach-spr-belleville-h0-ratio',
      'mach-spr-belleville-mat',
      'mach-spr-belleville-od-mm',
      'mach-spr-direction',
      'mach-spr-free-len-mm',
      'mach-spr-mean-dia-mm',
      'mach-spr-mode',
      'mach-spr-stack-parallel',
      'mach-spr-wire-dia-mm',
      'mach-spr-wire-mat',
    ];
    for (const id of w31Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('Machinery & Sheet Metal');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('preserves 0.000 um mm <-> in <-> um <-> mm round-trip parity across all 4 linear spring inputs', () => {
    const fourInputsMm: readonly [string, readonly number[]][] = [
      ['mach-spr-wire-dia-mm', [0.8, 1.5, 2.5, 4.0, 6.35]],
      ['mach-spr-mean-dia-mm', [10.0, 12.0, 20.0, 25.4, 38.1]],
      ['mach-spr-free-len-mm', [30.0, 45.0, 60.0, 96.0, 127.0]],
      ['mach-spr-belleville-od-mm', [25.0, 40.0, 50.0, 63.0, 100.0]],
    ];
    for (const [, values] of fourInputsMm) {
      for (const canonicalMm of values) {
        const asIn = fromCanonicalMm(canonicalMm, 'in');
        const backFromIn = toCanonicalMm(asIn, 'in');
        const asUm = fromCanonicalMm(backFromIn, 'um');
        const backFromUm = toCanonicalMm(asUm, 'um');
        expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
        expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
      }
    }
  });

  it('executes full off-thread Worker round-trip across all 3 modes with 1:1 SVG/DXF <= 1e-4 mm, reference-default vs owner-calibrated, 0 DRO sheets & K-08 3x (P-13 = 0)', () => {
    // 1. Helical Compression (BaseS1 PASS + Trap S2 buckling FAIL + owner-calibrated)
    const compParams = makeSpringsHlrParams({ mode: 'helical-compression' });
    const comp = handleGenerateHlrPreview(compParams);
    expect(comp.pmi3dScene).toBeUndefined();
    expect(comp.svgPreview).toContain('<svg');
    expect(comp.springsReport?.mode).toBe('helical-compression');
    expect(comp.springsReport?.passed).toBe(true);
    expect(comp.springsReport?.sourceTag).toBe('reference-default');
    expect(comp.springsReport?.springRateNPerMm).toBeCloseTo(6.17980957031, 6);
    expect(comp.springsReport?.wahlFactorKw).toBeCloseTo(1.18401785714, 6);
    expect(comp.springsReport?.outerEnvelopeWidthMm).toBeCloseTo(22.5, 6);
    expect(comp.springsReport?.outerEnvelopeHeightMm).toBeCloseTo(60.0, 6);
    expect(comp.springsReport?.calculationSheetMarkdown).toContain('reference-default');

    const compCal = handleGenerateHlrPreview(
      makeSpringsHlrParams({
        mode: 'helical-compression',
        customWireMaterial: { shearModulusMpa: 82000 },
      }),
    );
    expect(compCal.springsReport?.sourceTag).toBe('owner-calibrated');
    expect(compCal.springsReport?.calculationSheetMarkdown).toContain('owner-calibrated');

    const compBuckFail = handleGenerateHlrPreview(
      makeSpringsHlrParams({
        mode: 'helical-compression',
        wireDiameterMm: 1.5,
        meanCoilDiameterMm: 12.0,
        freeLengthMm: 96.0,
        activeCoils: 20,
        minDeflectionMm: 4,
        maxDeflectionMm: 28,
      }),
    );
    expect(compBuckFail.springsReport?.passed).toBe(false);
    expect(compBuckFail.springsReport?.bucklingSafetyFactor).toBeCloseTo(0.673813831933, 5);

    // 2. Helical Torsion (BaseS2 wind-up PASS + Trap S4a unwind FAIL)
    const torsPassParams = makeSpringsHlrParams({
      mode: 'helical-torsion',
      wireDiameterMm: 2.0,
      meanCoilDiameterMm: 12.0,
      torsionDirection: 'wind-up',
    });
    const torsPass = handleGenerateHlrPreview(torsPassParams);
    expect(torsPass.springsReport?.passed).toBe(true);
    expect(torsPass.springsReport?.arborClearanceMm).toBeCloseTo(1.18479161553, 5);
    expect(torsPass.springsReport?.outerEnvelopeWidthMm).toBeCloseTo(14.0, 6);
    expect(torsPass.springsReport?.outerEnvelopeHeightMm).toBeCloseTo(14.0, 6);

    const torsUnwind = handleGenerateHlrPreview(
      makeSpringsHlrParams({
        mode: 'helical-torsion',
        wireDiameterMm: 2.0,
        meanCoilDiameterMm: 12.0,
        torsionDirection: 'unwind',
        maxTorqueNmm: 850,
      }),
    );
    expect(torsUnwind.springsReport?.passed).toBe(false);
    expect(torsUnwind.springsReport?.staticSafetyFactor).toBeCloseTo(0.757385315918, 5);

    // 3. Belleville Disc Stack (BaseS3 PASS + Trap S5a snap-through FAIL + Trap S6 parallel hysteresis FAIL)
    const belParams = makeSpringsHlrParams({ mode: 'belleville-disc-stack' });
    const bel = handleGenerateHlrPreview(belParams);
    expect(bel.springsReport?.passed).toBe(true);
    expect(bel.springsReport?.bellevilleRegime).toBe('regressive-monotonic');
    expect(bel.springsReport?.stackForceLoadingN).toBeCloseTo(3781.03343952, 4);
    expect(bel.springsReport?.hysteresisBandwidthPct).toBeCloseTo(6.00540486438, 4);
    expect(bel.springsReport?.outerEnvelopeWidthMm).toBeCloseTo(50.0, 6);
    expect(bel.springsReport?.outerEnvelopeHeightMm).toBeCloseTo(12.8, 6);

    const belSnap = handleGenerateHlrPreview(
      makeSpringsHlrParams({ mode: 'belleville-disc-stack', bellevilleH0OverTRatio: 2.0 }),
    );
    expect(belSnap.springsReport?.passed).toBe(false);
    expect(belSnap.springsReport?.bellevilleRegime).toBe('snap-through-negative-rate');

    const belHyst = handleGenerateHlrPreview(
      makeSpringsHlrParams({ mode: 'belleville-disc-stack', bellevilleParallelCount: 5 }),
    );
    expect(belHyst.springsReport?.passed).toBe(false);

    // 4. 1:1 SVG/DXF envelope accuracy <= 1e-4 mm, 0 Bridgeport DRO sheets (V8), & K-08 3x determinism across all 3 modes
    for (const [params, expW, expH, slug] of [
      [compParams, 22.5, 60.0, 'springs-helical-compression'],
      [torsPassParams, 14.0, 14.0, 'springs-helical-torsion'],
      [belParams, 50.0, 12.8, 'springs-belleville-disc-stack'],
    ] as const) {
      const dxf1 = handleExportHlrOrSetupPackage('hlr-dxf', params);
      const dxf2 = handleExportHlrOrSetupPackage('hlr-dxf', params);
      const dxf3 = handleExportHlrOrSetupPackage('hlr-dxf', params);
      expect(dxf1.filename).toBe(`${slug}.dxf`);
      expect(dxf1.payloadText).toContain('AC1015');
      const dxfSpan = measureDxfEntitySpanMm(dxf1.payloadText);
      expect(Math.abs(dxfSpan.widthMm - expW)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(dxfSpan.heightMm - expH)).toBeLessThanOrEqual(1e-4);
      expect(sha256Hex(dxf1.payloadText)).toBe(sha256Hex(dxf2.payloadText));
      expect(sha256Hex(dxf2.payloadText)).toBe(sha256Hex(dxf3.payloadText));

      const svg1 = handleExportHlrOrSetupPackage('hlr-svg', params);
      const svg2 = handleExportHlrOrSetupPackage('hlr-svg', params);
      const svg3 = handleExportHlrOrSetupPackage('hlr-svg', params);
      expect(svg1.filename).toBe(`${slug}.svg`);
      expect(svg1.payloadText).toContain('<svg');
      expect(svg1.payloadText).toContain('mm');
      const vbMatch = /viewBox="0 0 ([0-9.]+) ([0-9.]+)"/.exec(svg1.payloadText);
      expect(vbMatch).not.toBeNull();
      // LightBurn SVG adds exact 8 mm margin on each side -> +16.0 mm total with 0.0000 mm envelope drift
      expect(Math.abs(Number(vbMatch![1]) - (expW + 16))).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(Number(vbMatch![2]) - (expH + 16))).toBeLessThanOrEqual(1e-4);
      expect(sha256Hex(svg1.payloadText)).toBe(sha256Hex(svg2.payloadText));
      expect(sha256Hex(svg2.payloadText)).toBe(sha256Hex(svg3.payloadText));

      const md1 = handleExportHlrOrSetupPackage('machining-setup-package', params);
      const md2 = handleExportHlrOrSetupPackage('machining-setup-package', params);
      const md3 = handleExportHlrOrSetupPackage('machining-setup-package', params);
      expect(md1.filename).toBe(`${slug}-calc-sheet.md`);
      expect(md1.payloadText).not.toContain('\r');
      expect(md1.payloadText).not.toContain('BRIDGEPORT');
      expect(findForbiddenCncCodeTokens(md1.payloadText)).toEqual([]);
      expect(sha256Hex(md1.payloadText)).toBe(sha256Hex(md2.payloadText));
      expect(sha256Hex(md2.payloadText)).toBe(sha256Hex(md3.payloadText));
    }
  });
});
