import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { auditDxf, findForbiddenCncCodeTokens, sha256Hex } from '@sjcad/interchange';
import { formatHlrSummary } from '../src/ui/machinery-panel.js';
import {
  handleExportHlrOrSetupPackage,
  handleGenerateHlrPreview,
} from '../src/worker/cad.worker.js';
import type {
  HlrPreviewPayload,
  HlrPreviewRequestParams,
  HlrSourceKind,
  MachineryBearingsReportPayload,
  MachineryBearingsRequestParams,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeBearingsHlrParams(
  overrides: Partial<MachineryBearingsRequestParams> = {},
): HlrPreviewRequestParams {
  return {
    source: 'bearing-life-preload-bench',
    convention: 'third-angle',
    views: ['front'],
    includeHiddenLines: true,
    bearings: {
      mode: 'full-bearing-workbench',
      bearingId: '7008-C-15deg',
      lubricantId: 'iso-vg-32',
      arrangement: 'DB',
      housingMaterialId: 'steel-52100-4140',
      radialLoadN: 2200,
      axialLoadN: 800,
      speedRpm: 6000,
      operatingTempC: 65,
      bearingSpanMm: 100,
      shaftInterferenceMm: 0.01,
      housingInterferenceMm: 0,
      initialPreloadN: 450,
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

describe('Wave 35 Phase 35B (Option B): Rolling-Element Bearing ISO 281 L10h & Duplex Preload/Thermal Bench, 52->52 RPCs, Zero-Drift UI, Metrology & OR-14 (818/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 with additive bearing-life-preload-bench payloads', () => {
    const src: HlrSourceKind = 'bearing-life-preload-bench';
    const req = makeBearingsHlrParams();
    expect(src).toBe('bearing-life-preload-bench');
    expect(req.bearings?.mode).toBe('full-bearing-workbench');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("'bearing-life-preload-bench'");
    expect(protoSrc).toContain('export interface MachineryBearingsRequestParams');
    expect(protoSrc).toContain('export interface MachineryBearingsReportPayload');
    expect(protoSrc).toContain('readonly bearings?: MachineryBearingsRequestParams | undefined;');
    expect(protoSrc).toContain('readonly bearingsReport?: MachineryBearingsReportPayload | undefined;');

    const payloadShape: Pick<HlrPreviewPayload, 'bearingsReport'> = {
      bearingsReport: undefined as MachineryBearingsReportPayload | undefined,
    };
    expect(payloadShape.bearingsReport).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero edits to main.ts/cad-client.ts/styles.css/assembly-panel.ts & verbatim mechanisms/springs guards', () => {
    const panelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/machinery-panel.ts'), 'utf8');
    const mainSrc = readFileSync(path.join(APP_ROOT, 'src/main.ts'), 'utf8');
    const clientSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad-client.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');
    const cssSrc = readFileSync(path.join(APP_ROOT, 'src/styles.css'), 'utf8');
    const asmPanelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/assembly-panel.ts'), 'utf8');

    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(panelSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toContain('bearing-life-preload-bench');
    expect(mainSrc).not.toContain('mach-bearings-controls');
    expect(clientSrc).not.toContain('bearing-life-preload-bench');
    expect(cssSrc).not.toContain('mach-bearings-controls');
    expect(asmPanelSrc).not.toContain('bearing-life-preload-bench');
    expect(asmPanelSrc).not.toContain('mach-bearings-controls');

    // Preserve verbatim mechanisms & springs guards + contextual [hidden] bearings controls mounted right after #springsControlsEl
    expect(panelSrc).toContain("this.#mechanismsControlsEl.hidden = v !== 'mechanisms-bench';");
    expect(panelSrc).toContain("this.#springsControlsEl.hidden = v !== 'springs-belleville-bench';");
    expect(panelSrc).toContain("this.#bearingsControlsEl.hidden = v !== 'bearing-life-preload-bench';");
    expect(panelSrc).toContain("'mach-bearings-controls'");
    expect(panelSrc).toContain("'mach-bearings-report'");
    expect(panelSrc.indexOf('function formatBearingsSummary(')).toBeGreaterThan(
      panelSrc.indexOf('function formatSpringsSummary('),
    );
    expect(panelSrc.indexOf('function formatBearingsSummary(')).toBeLessThan(
      panelSrc.indexOf('export class MachineryPanel'),
    );
    expect(panelSrc.indexOf('this.#springsControlsEl,')).toBeLessThan(
      panelSrc.indexOf('this.#bearingsControlsEl,'),
    );

    // Worker short-circuits bearing-life-preload-bench BEFORE withHlrTargetShape (0 OCCT calls, P-13 = 0)
    const previewFnIdx = workerSrc.indexOf('export function handleGenerateHlrPreview(');
    const previewShortIdx = workerSrc.indexOf("if (params.source === 'bearing-life-preload-bench')", previewFnIdx);
    const previewOcctIdx = workerSrc.indexOf('withHlrTargetShape(', previewFnIdx);
    expect(previewShortIdx).toBeGreaterThan(previewFnIdx);
    expect(previewShortIdx).toBeLessThan(previewOcctIdx);

    const exportFnIdx = workerSrc.indexOf('export function handleExportHlrOrSetupPackage(');
    const exportShortIdx = workerSrc.indexOf("if (params.source === 'bearing-life-preload-bench')", exportFnIdx);
    const exportOcctIdx = workerSrc.indexOf('withHlrTargetShape(', exportFnIdx);
    expect(exportShortIdx).toBeGreaterThan(exportFnIdx);
    expect(exportShortIdx).toBeLessThan(exportOcctIdx);
    expect(workerSrc).toContain('buildBearingWorkbench(');
  });

  it('locks exact OR-14 (818 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json bearing select options', () => {
    const sc = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as Record<string, unknown> & {
      uiSelectOptions: Record<string, { value: string; label: string }[]>;
    };
    expect(Object.prototype.hasOwnProperty.call(sc, 'chunkCopyBlocks')).toBe(false);
    expect(sc.uiSelectOptions['mach-hlr-source']?.map((o) => o.value)).toContain('bearing-life-preload-bench');
    expect(sc.uiSelectOptions['mach-brg-mode']?.map((o) => o.value)).toEqual([
      'full-bearing-workbench',
      'bearing-life-iso281',
      'duplex-preload-thermal',
    ]);
    expect(sc.uiSelectOptions['mach-brg-preset']?.map((o) => o.value)).toEqual([
      '7008-C-15deg',
      '7206-B-40deg',
      '30206',
      '6008',
      '6204-2RS',
      'NU206',
    ]);
    expect(sc.uiSelectOptions['mach-brg-lube']?.map((o) => o.value)).toEqual([
      'iso-vg-32',
      'iso-vg-46',
      'iso-vg-68',
      'iso-vg-100',
      'lithium-spindle-grease',
      'lithium-ep2-grease',
    ]);
    expect(sc.uiSelectOptions['mach-brg-arrangement']?.map((o) => o.value)).toEqual(['DB', 'DF', 'DT']);
    expect(sc.uiSelectOptions['mach-brg-housing-mat']?.map((o) => o.value)).toEqual([
      'steel-52100-4140',
      'cast-iron-gg25',
      'aluminum-6061-t6',
      'aluminum-7075-t6',
      'stainless-316l',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys).toHaveLength(818);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w35Ids = [
      'mach-brg-arrangement',
      'mach-brg-axial-load-n',
      'mach-brg-housing-fit-mm',
      'mach-brg-housing-mat',
      'mach-brg-lube',
      'mach-brg-mode',
      'mach-brg-preload-n',
      'mach-brg-preset',
      'mach-brg-radial-load-n',
      'mach-brg-shaft-fit-mm',
      'mach-brg-span-mm',
    ];
    for (const id of w35Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('Machinery & Sheet Metal');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('preserves 0.000 um mm <-> in <-> um <-> mm round-trip parity across all 3 linear bearing inputs', () => {
    const threeInputsMm: readonly [string, readonly number[]][] = [
      ['mach-brg-span-mm', [40.0, 45.0, 100.0, 120.0, 127.0]],
      ['mach-brg-shaft-fit-mm', [0.0, 0.008, 0.01, 0.024, 0.0254]],
      ['mach-brg-housing-fit-mm', [0.0, 0.005, 0.012, 0.015, 0.025]],
    ];
    for (const [, values] of threeInputsMm) {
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

  it('executes full off-thread Worker round-trip across all 3 modes with 1:1 SVG/AC1015 DXF <= 1e-4 mm, auditDxf 0 errors, reference-default vs owner-measured, 0 forbidden CNC tokens & K-08 3x (P-13 = 0)', () => {
    // 1. Mode: bearing-life-iso281 (BaseB1 PASS + exact 15.000000 x 68.000000 mm + owner-measured flip)
    const lifeParams = makeBearingsHlrParams({ mode: 'bearing-life-iso281' });
    const lifePrev = handleGenerateHlrPreview(lifeParams);
    expect(lifePrev.svgPreview).toContain('<svg');
    expect(lifePrev.bearingsReport?.mode).toBe('bearing-life-iso281');
    expect(lifePrev.bearingsReport?.passed).toBe(true);
    expect(lifePrev.bearingsReport?.sourceTag).toBe('reference-default');
    expect(lifePrev.bearingsReport?.basicLifeL10hHours).toBeCloseTo(2347.5749, 3);
    expect(lifePrev.bearingsReport?.modifiedLifeLnmhHours).toBeCloseTo(22558.958, 2);
    expect(lifePrev.bearingsReport?.viscosityRatioKappa).toBeCloseTo(1.640784, 5);
    expect(lifePrev.bearingsReport?.lifeFactorAIso).toBeCloseTo(9.609473, 5);
    expect(lifePrev.bearingsReport?.staticSafetyFactorS0).toBeCloseTo(7.090909, 5);
    expect(lifePrev.bearingsReport?.outerEnvelopeWidthMm).toBeCloseTo(15.0, 6);
    expect(lifePrev.bearingsReport?.outerEnvelopeHeightMm).toBeCloseTo(68.0, 6);
    expect(formatHlrSummary(lifePrev)).toContain('ISO 281 L10h=2347.6 h');
    expect(findForbiddenCncCodeTokens(lifePrev.bearingsReport!.calculationSheetMarkdown)).toEqual([]);

    const lifeDxf = handleExportHlrOrSetupPackage('hlr-dxf', lifeParams);
    expect(lifeDxf.filename).toBe('bearings-bearing-life-iso281.dxf');
    const lifeAudit = auditDxf(lifeDxf.payloadText);
    expect(lifeAudit.ok).toBe(true);
    expect(lifeAudit.insunits).toBe(4);
    expect(lifeAudit.measurement).toBe(1);
    expect(lifeAudit.errors).toEqual([]);
    const lifeSpan = measureDxfEntitySpanMm(lifeDxf.payloadText);
    expect(Math.abs(lifeSpan.widthMm - 15.0)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(lifeSpan.heightMm - 68.0)).toBeLessThanOrEqual(1e-4);

    const lifeSvg = handleExportHlrOrSetupPackage('hlr-svg', lifeParams);
    expect(lifeSvg.payloadText).toContain('viewBox="0 0 31.00000 84.00000"');

    const lifeCal = handleGenerateHlrPreview(
      makeBearingsHlrParams({ mode: 'bearing-life-iso281', measuredViscosityMm2PerS: 24.0 }),
    );
    expect(lifeCal.bearingsReport?.sourceTag).toBe('owner-measured');
    expect(lifeCal.bearingsReport?.modifiedLifeLnmhHours).toBeCloseTo(43397.5589, 2);

    // 2. Mode: duplex-preload-thermal (BaseB2 PASS 115.000000 x 68.000000 mm + Trap B6b 30206 117.250000 x 62.000000 mm + owner-measured)
    const baseB2Params = makeBearingsHlrParams({
      mode: 'duplex-preload-thermal',
      radialLoadN: 900,
      axialLoadN: 600,
    });
    const baseB2Prev = handleGenerateHlrPreview(baseB2Params);
    expect(baseB2Prev.bearingsReport?.mode).toBe('duplex-preload-thermal');
    expect(baseB2Prev.bearingsReport?.passed).toBe(true);
    expect(baseB2Prev.bearingsReport?.sourceTag).toBe('reference-default');
    expect(baseB2Prev.bearingsReport?.effectiveSpreadMm).toBeCloseTo(129.46, 6);
    expect((baseB2Prev.bearingsReport?.operatingRadialClearanceMm ?? 0) * 1000).toBeCloseTo(6.0095, 3);
    expect(baseB2Prev.bearingsReport?.thermalPreloadForceN).toBeCloseTo(576.8689, 3);
    expect(baseB2Prev.bearingsReport?.preloadLiftoffForceN).toBeCloseTo(1631.6317, 3);
    expect(baseB2Prev.bearingsReport?.bearingAAxialLoadN).toBeCloseTo(903.3499, 3);
    expect(baseB2Prev.bearingsReport?.bearingBAxialLoadN).toBeCloseTo(303.3499, 3);
    expect(formatHlrSummary(baseB2Prev)).toContain('Duplex Leff=129.46 mm');
    expect(findForbiddenCncCodeTokens(baseB2Prev.bearingsReport!.calculationSheetMarkdown)).toEqual([]);

    const baseB2Dxf = handleExportHlrOrSetupPackage('hlr-dxf', baseB2Params);
    const baseB2Audit = auditDxf(baseB2Dxf.payloadText);
    expect(baseB2Audit.ok).toBe(true);
    expect(baseB2Audit.insunits).toBe(4);
    expect(baseB2Audit.measurement).toBe(1);
    expect(baseB2Audit.errors).toEqual([]);
    const baseB2Span = measureDxfEntitySpanMm(baseB2Dxf.payloadText);
    expect(Math.abs(baseB2Span.widthMm - 115.0)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(baseB2Span.heightMm - 68.0)).toBeLessThanOrEqual(1e-4);

    const trapB6bParams = makeBearingsHlrParams({
      mode: 'duplex-preload-thermal',
      bearingId: '30206',
      arrangement: 'DB',
      bearingSpanMm: 100,
      shaftInterferenceMm: 0.01,
      housingInterferenceMm: 0,
      initialRadialClearanceMm: 0.025,
      innerRingTempC: 50,
      outerRingTempC: 45,
      shaftTempC: 48,
      housingTempC: 45,
      initialPreloadN: 1400,
      radialLoadN: 2000,
      axialLoadN: 2400,
    });
    const trapB6bPrev = handleGenerateHlrPreview(trapB6bParams);
    expect(trapB6bPrev.bearingsReport?.passed).toBe(true);
    const trapB6bDxf = handleExportHlrOrSetupPackage('hlr-dxf', trapB6bParams);
    const trapB6bAudit = auditDxf(trapB6bDxf.payloadText);
    expect(trapB6bAudit.ok).toBe(true);
    expect(trapB6bAudit.insunits).toBe(4);
    expect(trapB6bAudit.measurement).toBe(1);
    expect(trapB6bAudit.errors).toEqual([]);
    const trapB6bSpan = measureDxfEntitySpanMm(trapB6bDxf.payloadText);
    expect(Math.abs(trapB6bSpan.widthMm - 117.25)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(trapB6bSpan.heightMm - 62.0)).toBeLessThanOrEqual(1e-4);

    const baseB2Cal = handleGenerateHlrPreview(
      makeBearingsHlrParams({
        mode: 'duplex-preload-thermal',
        housingMaterialId: 'cast-iron-gg25',
        radialLoadN: 900,
        axialLoadN: 600,
        customThermalMaterial: { housingAlphaPerK: 11.0e-6 },
      }),
    );
    expect(baseB2Cal.bearingsReport?.sourceTag).toBe('owner-measured');
    expect(findForbiddenCncCodeTokens(baseB2Cal.bearingsReport!.calculationSheetMarkdown)).toEqual([]);

    // 3. Mode: full-bearing-workbench (nominal PASS + DF heavy thrust 2400 N preload-liftoff-fail + K-08 3x SHA-256)
    const fullParams = makeBearingsHlrParams({ mode: 'full-bearing-workbench' });
    const fullPrev = handleGenerateHlrPreview(fullParams);
    expect(fullPrev.bearingsReport?.passed).toBe(true);
    expect(formatHlrSummary(fullPrev)).toContain('Bearings Lnmh=');
    expect(formatHlrSummary(fullPrev)).toContain('PASS');

    const failPrev = handleGenerateHlrPreview(
      makeBearingsHlrParams({ mode: 'full-bearing-workbench', arrangement: 'DF', axialLoadN: 2400 }),
    );
    expect(failPrev.bearingsReport?.passed).toBe(false);
    expect(failPrev.bearingsReport?.warnings.some((w) => w.includes('preload lift-off'))).toBe(true);

    const md1 = handleExportHlrOrSetupPackage('machining-setup-package', fullParams);
    const md2 = handleExportHlrOrSetupPackage('machining-setup-package', fullParams);
    const md3 = handleExportHlrOrSetupPackage('machining-setup-package', fullParams);
    expect(md1.filename).toBe('bearings-full-bearing-workbench-calc-sheet.md');
    expect(md1.payloadText).not.toContain('\r');
    expect(findForbiddenCncCodeTokens(md1.payloadText)).toEqual([]);
    expect(sha256Hex(md1.payloadText)).toBe(sha256Hex(md2.payloadText));
    expect(sha256Hex(md2.payloadText)).toBe(sha256Hex(md3.payloadText));

    const svg1 = handleExportHlrOrSetupPackage('hlr-svg', fullParams);
    const svg2 = handleExportHlrOrSetupPackage('hlr-svg', fullParams);
    const dxf1 = handleExportHlrOrSetupPackage('hlr-dxf', fullParams);
    const dxf2 = handleExportHlrOrSetupPackage('hlr-dxf', fullParams);
    expect(sha256Hex(svg1.payloadText)).toBe(sha256Hex(svg2.payloadText));
    expect(sha256Hex(dxf1.payloadText)).toBe(sha256Hex(dxf2.payloadText));
  });
});
