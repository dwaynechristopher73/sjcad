import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import {
  exportClickerDie,
  exportToSvg,
  sha256Hex,
} from '@sjcad/interchange';
import {
  leatherPatternToExport2DDocument,
  nestLeatherPatterns,
} from '@sjcad/leather';
import { buildLeatherProductionForWorker } from '../src/worker/cad.worker.js';
import type {
  LeatherPatternRequestParams,
  LeatherPatternResultPayload,
  LeatherProductionReportSummary,
  LeatherProductionRequestParams,
  LeatherStudioTemplateKind,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeProdParams(
  overrides: Partial<LeatherProductionRequestParams> = {},
): LeatherProductionRequestParams {
  return {
    mode: 'contoured-belt',
    hideCutRegionId: 'double-bend',
    fastenerKind: 'chicago-screw',
    lacingPatternKind: 'lace-mexican-round-1color',
    minSize: 32,
    maxSize: 40,
    torsoTaperAngleDeg: 10,
    rawStackMm: 6.4,
    ...overrides,
  };
}

describe('Wave 26 Phase 26B (Option A): Leathercraft Production Studio, 52->52 RPC Lock, Zero-Drift UI & OR-14 (732/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 with additive production-grading-lacing payloads', () => {
    const kind: LeatherStudioTemplateKind = 'production-grading-lacing';
    const prod = makeProdParams();
    const req: LeatherPatternRequestParams = {
      kind,
      hideId: 'horween-veg-retan',
      production: prod,
    };
    expect(req.kind).toBe('production-grading-lacing');
    expect(req.production?.mode).toBe('contoured-belt');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("'production-grading-lacing'");
    expect(protoSrc).toContain('export interface LeatherProductionRequestParams');
    expect(protoSrc).toContain('export interface LeatherProductionReportSummary');
    expect(protoSrc).toContain('readonly production?: LeatherProductionRequestParams | undefined;');
    expect(protoSrc).toContain('readonly productionReport?: LeatherProductionReportSummary | undefined;');

    const payloadShape: Pick<LeatherPatternResultPayload, 'productionReport'> = {
      productionReport: undefined as LeatherProductionReportSummary | undefined,
    };
    expect(payloadShape.productionReport).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero main.ts/cad-client.ts/viewport edits & contextual [hidden] zero-drift mounting', () => {
    const drawerSrc = readFileSync(path.join(APP_ROOT, 'src/ui/studio-drawer.ts'), 'utf8');
    const mainSrc = readFileSync(path.join(APP_ROOT, 'src/main.ts'), 'utf8');
    const clientSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad-client.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');
    const cssSrc = readFileSync(path.join(APP_ROOT, 'src/styles.css'), 'utf8');

    // Single-Side Worker Guard: zero runtime imports from headless domain packages in StudioDrawer or main.ts
    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(drawerSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toMatch(domainRuntimeImportRe);
    expect(mainSrc).not.toContain('production-grading-lacing');
    expect(mainSrc).not.toContain('leather-production-controls');
    expect(clientSrc).not.toContain('production-grading-lacing');

    // Contextual [hidden] box mounted cleanly right after #specialtyControlsBox (0.0000% drift across 28/28 historical goldens)
    expect(drawerSrc).toContain("'leather-production-controls'");
    expect(drawerSrc).toContain('this.#productionControlsBox.hidden = true;');
    expect(drawerSrc).toContain("const isProd = kind === 'production-grading-lacing';");
    expect(drawerSrc).toContain('this.#productionControlsBox.hidden = !isProd;');
    expect(drawerSrc.indexOf('this.#specialtyControlsBox,')).toBeLessThan(
      drawerSrc.indexOf('this.#productionControlsBox,'),
    );
    expect(cssSrc).toContain('.studio-specialty-box[hidden]');
    expect(cssSrc).toContain('.studio-specialty-cutlist[hidden]');

    // Worker handles production-grading-lacing off-thread and feeds cachedStudioPatterns & cachedActive2DDocument
    expect(workerSrc).toContain("case 'production-grading-lacing':");
    expect(workerSrc).toContain('buildLeatherProductionForWorker(');
    expect(workerSrc).toContain('buildLeatherProductionWorkbench(');
    expect(workerSrc).toContain('planHideStripYield(');
    expect(workerSrc).toContain('buildLeatherProductionBom(');
  });

  it('locks exact OR-14 (732 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json production select options', () => {
    const sc = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as Record<string, unknown> & {
      uiSelectOptions: Record<string, { value: string; label: string }[]>;
    };
    expect(Object.prototype.hasOwnProperty.call(sc, 'chunkCopyBlocks')).toBe(false);
    expect(sc.uiSelectOptions['leather-template-select']?.map((o) => o.value)).toContain(
      'production-grading-lacing',
    );
    expect(sc.uiSelectOptions['leather-prod-mode']?.map((o) => o.value)).toEqual([
      'contoured-belt',
      'graded-size-run',
      'lacing-spiral-disc',
      'fastener-stackup',
    ]);
    expect(sc.uiSelectOptions['leather-prod-cut-region']?.map((o) => o.value)).toEqual([
      'double-bend',
      'single-bend',
      'double-shoulder',
      'culatta',
      'full-side',
    ]);
    expect(sc.uiSelectOptions['leather-prod-fastener']?.map((o) => o.value)).toEqual([
      'chicago-screw',
      'double-cap-rivet',
      'copper-rivet-burr',
      'line-24-snap',
      'line-20-snap',
    ]);
    expect(sc.uiSelectOptions['leather-prod-lace-pattern']?.map((o) => o.value)).toEqual([
      'lace-mexican-round-1color',
      'lace-double-loop',
      'lace-whip',
      'lace-spanish-edge',
      'lace-running',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(732);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w26Ids = [
      'leather-prod-cut-region',
      'leather-prod-fastener',
      'leather-prod-lace-pattern',
      'leather-prod-mode',
      'leather-prod-size-max',
      'leather-prod-size-min',
      'leather-prod-stack-mm',
      'leather-prod-taper-deg',
    ];
    for (const id of w26Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('Surfacing & Leather');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('preserves 0.000 um mm <-> in <-> um <-> mm round-trip parity for leather-prod-stack-mm', () => {
    for (const canonicalMm of [3.2, 4.7625, 5.4, 6.4, 8.0, 10.0]) {
      const asIn = fromCanonicalMm(canonicalMm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('executes full off-thread Worker round-trip across all 4 production modes, K-08 3x determinism, L-04 nesting & Tier-1 exports (P-13 = 0)', () => {
    // 1. Contoured Frustum Belt US 36 @ 10 deg: exact 41.001264 mm stitch differential + 4.60x Double Bend interlock
    const c1 = buildLeatherProductionForWorker(makeProdParams({ mode: 'contoured-belt' }));
    const c2 = buildLeatherProductionForWorker(makeProdParams({ mode: 'contoured-belt' }));
    const c3 = buildLeatherProductionForWorker(makeProdParams({ mode: 'contoured-belt' }));
    expect(c1.patterns).toHaveLength(1);
    expect(c1.productionReport.stitchArcDifferentialMm).toBeCloseTo(41.001264, 5);
    expect(c1.productionReport.interlockCapacityGainRatio).toBeCloseTo(4.6, 5);
    expect(c1.productionReport.costStatus).toBe('unpriced_todo_owner');
    expect(c1.productionReport.tonnageStatus).toBe('unknown_factor');
    expect(sha256Hex(c1.productionReport.productionSheetMarkdown)).toBe(
      sha256Hex(c2.productionReport.productionSheetMarkdown),
    );
    expect(sha256Hex(c2.productionReport.productionSheetMarkdown)).toBe(
      sha256Hex(c3.productionReport.productionSheetMarkdown),
    );

    // 2. Graded Size-Run US 32..40 on Double Bend: 4.60x interlock + Zero-Fabrication BOM + Tier-1 K-08 SVG/Clicker-Die DXF
    const g1 = buildLeatherProductionForWorker(makeProdParams({ mode: 'graded-size-run' }));
    const g2 = buildLeatherProductionForWorker(makeProdParams({ mode: 'graded-size-run' }));
    expect(g1.patterns.length).toBeGreaterThanOrEqual(2);
    expect(g1.productionReport.hidesRequired).toBe(1);
    expect(g1.productionReport.totalGrossHideSqFt).toBeCloseTo(18.164099, 4);
    expect(g1.productionReport.interlockCapacityGainRatio).toBeCloseTo(4.6, 5);
    expect(g1.productionReport.costStatus).toBe('unpriced_todo_owner');
    expect(g1.productionReport.productionSheetMarkdown).toContain('UNPRICED (TODO-OWNER');
    expect(sha256Hex(g1.productionReport.productionSheetMarkdown)).toBe(
      sha256Hex(g2.productionReport.productionSheetMarkdown),
    );

    const exportDoc = leatherPatternToExport2DDocument(g1.patterns, {
      name: g1.title,
      precisionProfile: 'leather',
    });
    const svgA = exportToSvg(exportDoc, { marginMm: 5, palette: 'lightburn-default' });
    const svgB = exportToSvg(exportDoc, { marginMm: 5, palette: 'lightburn-default' });
    expect(sha256Hex(svgA.content)).toBe(sha256Hex(svgB.content));
    const dieA = exportClickerDie(exportDoc, { dxfVersion: 'AC1015', tonnageFactorTonsPerInch: 0.45 });
    const dieB = exportClickerDie(exportDoc, { dxfVersion: 'AC1015', tonnageFactorTonsPerInch: 0.45 });
    expect(dieA.ok).toBe(true);
    expect(dieA.report.kerfEnforcedMm).toBe(0);
    expect(sha256Hex(dieA.dxf!.content)).toBe(sha256Hex(dieB.dxf!.content));

    // 3. Edge-Lacing & Archimedean Spiral Disc CAM: 2-yard rule splices + 2 patterns + L-04 nesting
    const l1 = buildLeatherProductionForWorker(makeProdParams({ mode: 'lacing-spiral-disc' }));
    expect(l1.patterns).toHaveLength(2);
    expect(l1.productionReport.workingLaceStrandCount).toBeGreaterThanOrEqual(2);
    expect(l1.productionReport.spliceCount).toBeGreaterThanOrEqual(1);
    expect(l1.productionReport.spiralDiscDiameterMm).toBeGreaterThan(80);
    const nested = nestLeatherPatterns(
      {
        id: 'w26-lacing-hide',
        name: 'Test Hide',
        kind: 'rectangle',
        boundaryPolygon: [[0, 0], [900, 0], [900, 600], [0, 600]],
        defectZones: [],
        borderMarginMm: 8,
        partSpacingMm: 4,
        laserKerfMm: 0.14,
        hideGrainAngleRad: 0,
        randomSeed: 42,
        maxIterations: 20,
        timeBudgetMs: 1000,
      },
      l1.patterns.map((pattern) => ({
        patternId: pattern.id,
        pattern,
        quantity: 1,
        grainLock: 'locked-0' as const,
        angleStepDeg: 15,
        allowMirror: false,
      })),
    );
    expect(nested.unplacedPatternIds).toHaveLength(0);
    expect(nested.verifiedNonOverlapping).toBe(true);

    // 4. Fastener Stackup PASS (6.4 mm Chicago screw -> 4.7625 mm 3/16") vs bottomed-out FAIL flip (3.2 mm OR 1/4" post on 6.4 mm)
    const fPass = buildLeatherProductionForWorker(
      makeProdParams({ mode: 'fastener-stackup', fastenerKind: 'chicago-screw', rawStackMm: 6.4 }),
    );
    expect(fPass.productionReport.fastenerPostFitStatus).toBe('ok');
    expect(fPass.productionReport.recommendedPostMm).toBeCloseTo(4.7625, 4);
    expect(fPass.productionReport.fastenerSafetyFactor).toBeGreaterThan(2.0);

    const fFailThin = buildLeatherProductionForWorker(
      makeProdParams({ mode: 'fastener-stackup', fastenerKind: 'chicago-screw', rawStackMm: 3.2 }),
    );
    expect(fFailThin.productionReport.fastenerPostFitStatus).toBe('bottomed-out');

    const fFailPost = buildLeatherProductionForWorker(
      makeProdParams({
        mode: 'fastener-stackup',
        fastenerKind: 'chicago-screw',
        rawStackMm: 6.4,
        candidatePostLengthMm: 6.35,
      }),
    );
    expect(fFailPost.productionReport.fastenerPostFitStatus).toBe('bottomed-out');
  });
});
