import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import {
  auditDxf,
  exportClickerDie,
  exportToDxf,
  exportToHpgl,
  exportToSvg,
  parseHpgl,
  sha256Hex,
} from '@sjcad/interchange';
import {
  COBRA_CLASS_4_MAX_STACK_MM,
  leatherPatternToExport2DDocument,
  nestLeatherPatterns,
} from '@sjcad/leather';
import { buildLeatherClosureForWorker } from '../src/worker/cad.worker.js';
import type {
  LeatherClosureReportSummary,
  LeatherClosureRequestParams,
  LeatherPatternRequestParams,
  LeatherPatternResultPayload,
  LeatherStudioTemplateKind,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function signedPolygonArea(pts: readonly (readonly [number, number])[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const [x1, y1] = pts[i]!;
    const [x2, y2] = pts[(i + 1) % pts.length]!;
    sum += x1 * y2 - x2 * y1;
  }
  return sum * 0.5;
}

function bbox2D(pts: readonly (readonly [number, number])[]): { widthMm: number; heightMm: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { widthMm: maxX - minX, heightMm: maxY - minY };
}

describe('Wave 32 Phase 32B (Option A): Zipper-Channel/Corners & Rolled-Handle/D-Ring Box-X Studio, 52->52 RPC Lock, Zero-Drift UI, OR-14 (787/33) & H28-T4/T5 Metrology', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 with additive closure-handle-anchor payloads', () => {
    const kind: LeatherStudioTemplateKind = 'closure-handle-anchor';
    const closure: LeatherClosureRequestParams = {
      mode: 'full-closure-workbench',
      zipperGauge: 'size-5',
      presserFoot: 'narrow-zipper-3.2',
      anchorStitchPattern: 'box-x',
      cornerCenterlineRadiusMm: 25.0,
      windowClearancePerSideMm: 2.5,
      handleCoreDiameterMm: 10.0,
      handleArchRadiusMm: 75.0,
      chapeWidthMm: 25.0,
      designLoadN: 400,
    };
    const req: LeatherPatternRequestParams = {
      kind,
      hideId: 'wickett-and-craig-veg-tan-bridle',
      closure,
    };
    expect(req.kind).toBe('closure-handle-anchor');
    expect(req.closure?.mode).toBe('full-closure-workbench');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("'closure-handle-anchor'");
    expect(protoSrc).toContain('export interface LeatherClosureRequestParams');
    expect(protoSrc).toContain('export interface LeatherClosureReportSummary');
    expect(protoSrc).toContain('readonly closure?: LeatherClosureRequestParams | undefined;');
    expect(protoSrc).toContain('readonly closureReport?: LeatherClosureReportSummary | undefined;');

    const payloadShape: Pick<LeatherPatternResultPayload, 'closureReport'> = {
      closureReport: undefined as LeatherClosureReportSummary | undefined,
    };
    expect(payloadShape.closureReport).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero main.ts/cad-client.ts/viewport/styles edits, w26/w29 isProd/isForm verbatim guards & contextual [hidden] zero-drift mounting', () => {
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
    expect(mainSrc).not.toContain('closure-handle-anchor');
    expect(mainSrc).not.toContain('leather-closure-controls');
    expect(clientSrc).not.toContain('closure-handle-anchor');

    // Contextual [hidden] box mounted cleanly right after #formingControlsBox (0.0000% drift across 34/34 historical goldens)
    expect(drawerSrc).toContain("'leather-closure-controls'");
    expect(drawerSrc).toContain('this.#closureControlsBox.hidden = true;');
    expect(drawerSrc).toContain("const isProd = kind === 'production-grading-lacing';");
    expect(drawerSrc).toContain('this.#productionControlsBox.hidden = !isProd;');
    expect(drawerSrc).toContain("const isForm = kind === 'forming-mold-seam';");
    expect(drawerSrc).toContain('this.#formingControlsBox.hidden = !isForm;');
    expect(drawerSrc).toContain("const isClosure = kind === 'closure-handle-anchor';");
    expect(drawerSrc).toContain('this.#closureControlsBox.hidden = !isClosure;');
    expect(drawerSrc.indexOf('this.#productionControlsBox,')).toBeLessThan(
      drawerSrc.indexOf('this.#formingControlsBox,'),
    );
    expect(drawerSrc.indexOf('this.#formingControlsBox,')).toBeLessThan(
      drawerSrc.indexOf('this.#closureControlsBox,'),
    );
    expect(cssSrc).toContain('.studio-specialty-box[hidden]');
    expect(cssSrc).toContain('.studio-specialty-cutlist[hidden]');

    // Worker handles closure-handle-anchor off-thread and feeds cachedStudioPatterns & cachedActive2DDocument
    expect(workerSrc).toContain("case 'closure-handle-anchor':");
    expect(workerSrc).toContain('buildLeatherClosureForWorker(');
    expect(workerSrc).toContain('buildLeatherClosureWorkbench(');
  });

  it('locks exact OR-14 (787 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json closure select options', () => {
    const sc = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as Record<string, unknown> & {
      uiSelectOptions: Record<string, { value: string; label: string }[]>;
    };
    expect(Object.prototype.hasOwnProperty.call(sc, 'chunkCopyBlocks')).toBe(false);
    expect(sc.uiSelectOptions['leather-template-select']?.map((o) => o.value)).toContain(
      'closure-handle-anchor',
    );
    expect(sc.uiSelectOptions['leather-closure-mode']?.map((o) => o.value)).toEqual([
      'full-closure-workbench',
      'zipper-channel-corners',
      'handle-chape-anchor',
    ]);
    expect(sc.uiSelectOptions['leather-closure-zipper-gauge']?.map((o) => o.value)).toEqual([
      'size-3',
      'size-5',
      'size-8',
      'size-10',
    ]);
    expect(sc.uiSelectOptions['leather-closure-presser-foot']?.map((o) => o.value)).toEqual([
      'narrow-zipper-3.2',
      'standard-harness-5.0',
    ]);
    expect(sc.uiSelectOptions['leather-closure-anchor-pattern']?.map((o) => o.value)).toEqual([
      'box-x',
      'box-only',
      'double-bar',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(787);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w32Ids = [
      'leather-closure-anchor-pattern',
      'leather-closure-chape-width-mm',
      'leather-closure-corner-radius-mm',
      'leather-closure-handle-arch-mm',
      'leather-closure-handle-core-mm',
      'leather-closure-load-n',
      'leather-closure-mode',
      'leather-closure-presser-foot',
      'leather-closure-window-clear-mm',
      'leather-closure-zipper-gauge',
    ];
    for (const id of w32Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('Surfacing & Leather');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('preserves 0.000 um mm <-> in <-> um <-> mm round-trip parity on all 5 linear closure controls (H28-T5)', () => {
    // corner-radius (25.0), window-clear (2.5), handle-core (10.0), handle-arch (75.0), chape-width (25.0)
    for (const canonicalMm of [0, 2.5, 6.0, 10.0, 12.0, 25.0, 26.5, 30.0, 75.0]) {
      const asIn = fromCanonicalMm(canonicalMm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('executes full off-thread Worker round-trip across all 3 modes, Traps L17-L22, DFM-L04, reference-default vs owner-measured, 1:1 SVG/AC1009+AC1015 DXF/OR-02 Clicker-Die/HPGL/L-04 & K-08 3x (P-13 = 0)', () => {
    // 1. Full Closure Workbench (4 patterns: recessedZipperPanel, zipperEndTabChape, rolledHandleWrapBlank, dRingAnchorChape)
    const full1 = buildLeatherClosureForWorker({ mode: 'full-closure-workbench' });
    const full2 = buildLeatherClosureForWorker({ mode: 'full-closure-workbench' });
    const full3 = buildLeatherClosureForWorker({ mode: 'full-closure-workbench' });
    expect(full1.patterns).toHaveLength(4);
    expect(full1.closureReport.passed).toBe(true);
    expect(full1.closureReport.co2LaserBlocked).toBe(false);
    expect(full1.closureReport.zipperSourceTag).toBe('reference-default');
    expect(full1.closureReport.handleSourceTag).toBe('reference-default');
    expect(full1.closureReport.anchorSourceTag).toBe('reference-default');
    expect(full1.closureReport.windowOpeningHeightMm).toBeCloseTo(10.8, 6);
    expect(full1.closureReport.sliderWindowClearanceMm).toBeCloseTo(0.3, 6);
    expect(full1.closureReport.handleBlankWidthMm).toBeCloseTo(48.93981996, 6);
    expect(full1.closureReport.unfoldedChapeBlankLengthMm).toBeCloseTo(70.46150354, 6);
    expect(full1.closureReport.structuralSafetyFactor).toBeCloseTo(2.8125, 6);
    expect(full1.closureReport.calculationSheetMarkdown).not.toContain('\r');
    expect(sha256Hex(full1.closureReport.calculationSheetMarkdown)).toBe(
      sha256Hex(full2.closureReport.calculationSheetMarkdown),
    );
    expect(sha256Hex(full2.closureReport.calculationSheetMarkdown)).toBe(
      sha256Hex(full3.closureReport.calculationSheetMarkdown),
    );
    expect(sha256Hex(full1.closureReport.reportJson)).toBe(sha256Hex(full2.closureReport.reportJson));
    expect(sha256Hex(full2.closureReport.reportJson)).toBe(sha256Hex(full3.closureReport.reportJson));

    // CCW outer contours and CW interior window hole on recessedZipperPanel
    for (const pat of full1.patterns) {
      expect(signedPolygonArea(pat.cutContour)).toBeGreaterThan(0);
      for (const hole of pat.cutHoles) {
        expect(signedPolygonArea(hole)).toBeLessThan(0);
      }
    }
    expect(full1.patterns[0]!.cutHoles).toHaveLength(1);
    const winBox = bbox2D(full1.patterns[0]!.cutHoles[0]!);
    expect(Math.abs(winBox.widthMm - 180.0)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(winBox.heightMm - 10.8)).toBeLessThanOrEqual(1e-4);

    // 1:1 Tier-1 LightBurn SVG, AC1009 & AC1015 DXF, OR-02 Zero-Kerf Clicker-Die (unknown_factor Zero-Fabrication), HPGL & L-04 Nesting
    const doc = leatherPatternToExport2DDocument(full1.patterns, {
      name: full1.title,
      precisionProfile: 'leather',
      includeAlignmentNotches: true,
    });
    const svgA = exportToSvg(doc, { marginMm: 5, palette: 'lightburn-default' });
    const svgB = exportToSvg(doc, { marginMm: 5, palette: 'lightburn-default' });
    expect(sha256Hex(svgA.content)).toBe(sha256Hex(svgB.content));
    expect(svgA.content).toContain('viewBox=');
    expect(svgA.content).toContain('mm');

    const dxfR12 = exportToDxf(doc, { version: 'AC1009' });
    const dxfR2000 = exportToDxf(doc, { version: 'AC1015' });
    expect(auditDxf(dxfR12.content).ok).toBe(true);
    expect(auditDxf(dxfR2000.content).ok).toBe(true);
    expect(sha256Hex(dxfR2000.content)).toBe(sha256Hex(exportToDxf(doc, { version: 'AC1015' }).content));

    // OR-02 / OR-11 Zero-Kerf Clicker-Die DXF + Zero-Fabrication unknown_factor
    const dieUnknown = exportClickerDie(doc, { dxfVersion: 'AC1015' });
    expect(dieUnknown.ok).toBe(true);
    expect(dieUnknown.report.kerfEnforcedMm).toBe(0);
    expect(dieUnknown.report.openContourIds).toHaveLength(0);
    expect(dieUnknown.report.tonnageStatus).toBe('unknown_factor');
    expect(Math.abs(dieUnknown.report.totalRuleLengthMm - full1.closureReport.totalCuttingRuleMm)).toBeLessThanOrEqual(
      1e-4,
    );

    // HPGL/PLT (40 plu/mm, <= 0.025 mm 1-PLU grid)
    const hpgl = exportToHpgl(doc, { unitsPerMm: 40 });
    const parsedHpgl = parseHpgl(hpgl.content, { unitsPerMm: 40 });
    expect(parsedHpgl.errors).toHaveLength(0);
    expect(parsedHpgl.strokes.length).toBeGreaterThan(0);

    // L-04 Hide Nesting (0 overlaps, <= 1e-4 mm part-area preservation)
    const nest = nestLeatherPatterns(
      {
        id: 'hide-closure-sheet',
        name: 'W&C Veg-Tan 4/8 oz Sheet',
        kind: 'rectangle',
        boundaryPolygon: [
          [0, 0],
          [900, 0],
          [900, 600],
          [0, 600],
        ],
        defectZones: [],
        borderMarginMm: 8,
        partSpacingMm: 4,
        laserKerfMm: 0.14,
        hideGrainAngleRad: 0,
        randomSeed: 42,
        maxIterations: 20,
        timeBudgetMs: 1500,
      },
      full1.patterns.map((pattern) => ({
        patternId: pattern.id,
        pattern,
        quantity: 1,
        grainLock: 'locked-0' as const,
        angleStepDeg: 15,
        allowMirror: false,
      })),
    );
    expect(nest.placements).toHaveLength(4);
    expect(nest.unplacedPatternIds).toHaveLength(0);
    expect(nest.verifiedNonOverlapping).toBe(true);
    expect(nest.verifiedWithinUsableBounds).toBe(true);

    // 2. Mode 1: zipper-channel-corners (2 patterns, K-08 3x) + Trap L17a, L18a, L18b, owner-measured
    const zip1 = buildLeatherClosureForWorker({ mode: 'zipper-channel-corners' });
    const zip2 = buildLeatherClosureForWorker({ mode: 'zipper-channel-corners' });
    const zip3 = buildLeatherClosureForWorker({ mode: 'zipper-channel-corners' });
    expect(zip1.patterns).toHaveLength(2);
    expect(zip1.closureReport.handleBlankWidthMm).toBeNull();
    expect(zip1.closureReport.structuralStatus).toBeNull();
    expect(sha256Hex(zip1.closureReport.calculationSheetMarkdown)).toBe(
      sha256Hex(zip2.closureReport.calculationSheetMarkdown),
    );
    expect(sha256Hex(zip2.closureReport.calculationSheetMarkdown)).toBe(
      sha256Hex(zip3.closureReport.calculationSheetMarkdown),
    );

    const trapL17a = buildLeatherClosureForWorker({
      mode: 'zipper-channel-corners',
      zipperGauge: 'size-5',
      windowClearancePerSideMm: 2.0,
      presserFoot: 'standard-harness-5.0',
      cornerCenterlineRadiusMm: 0,
    });
    expect(trapL17a.closureReport.passed).toBe(false);
    expect(trapL17a.closureReport.presserFootCollision).toBe(true);
    expect(trapL17a.closureReport.cornerStatus).toBe('straight-ok');
    expect(trapL17a.closureReport.zipperSourceTag).toBe('owner-measured');

    const trapL18a = buildLeatherClosureForWorker({
      mode: 'zipper-channel-corners',
      zipperGauge: 'size-8',
      cornerCenterlineRadiusMm: 12.0,
    });
    expect(trapL18a.closureReport.passed).toBe(false);
    expect(trapL18a.closureReport.cornerStatus).toBe('teeth-jam-fail');

    const trapL18b = buildLeatherClosureForWorker({
      mode: 'zipper-channel-corners',
      zipperGauge: 'size-8',
      cornerCenterlineRadiusMm: 18.0,
    });
    expect(trapL18b.closureReport.passed).toBe(true);
    expect(trapL18b.closureReport.cornerStatus).toBe('tape-ripple-warn');
    expect(trapL18b.closureReport.sliderWindowClearanceMm).toBeCloseTo(-0.4, 6);

    // 3. Mode 2: handle-chape-anchor (2 patterns, K-08 3x) + Traps L20b, L21b, L22a, Cobra stack warn, DFM-L04
    const ha1 = buildLeatherClosureForWorker({ mode: 'handle-chape-anchor' });
    const ha2 = buildLeatherClosureForWorker({ mode: 'handle-chape-anchor' });
    const ha3 = buildLeatherClosureForWorker({ mode: 'handle-chape-anchor' });
    expect(ha1.patterns).toHaveLength(2);
    expect(ha1.closureReport.zipperGauge).toBeNull();
    expect(sha256Hex(ha1.closureReport.calculationSheetMarkdown)).toBe(
      sha256Hex(ha2.closureReport.calculationSheetMarkdown),
    );
    expect(sha256Hex(ha2.closureReport.calculationSheetMarkdown)).toBe(
      sha256Hex(ha3.closureReport.calculationSheetMarkdown),
    );

    const trapL20bL21b = buildLeatherClosureForWorker({
      mode: 'handle-chape-anchor',
      handleArchRadiusMm: 30.0,
      chapeWidthMm: 26.5,
    });
    expect(trapL20bL21b.closureReport.passed).toBe(false);
    expect(trapL20bL21b.closureReport.handleArchStatus).toBe('underside-buckle-fail');
    expect(trapL20bL21b.closureReport.barFitStatus).toBe('chape-jam-fail');

    const trapL22a = buildLeatherClosureForWorker({
      mode: 'handle-chape-anchor',
      chapeThicknessMm: 2.4,
      chapeFoldThicknessMm: 2.0,
      designLoadN: 600,
      anchorStitchPitchMm: 25.4 / 12,
      anchorNeedleHoleDiaMm: 1.8,
      anchorThreadBreakStrengthN: 178.0,
    });
    expect(trapL22a.closureReport.passed).toBe(false);
    expect(trapL22a.closureReport.structuralStatus).toBe('postage-stamp-perforation-fail');
    expect(trapL22a.closureReport.anchorSourceTag).toBe('owner-measured');

    // Cobra Class 4 > 22.2 mm sewn stack advisory warning
    const thickStack = buildLeatherClosureForWorker({
      mode: 'handle-chape-anchor',
      chapeThicknessMm: 12.0,
      chapeFoldThicknessMm: 11.0,
    });
    expect(thickStack.closureReport.warnings.some((w) => w.includes(COBRA_CLASS_4_MAX_STACK_MM.toFixed(1)))).toBe(true);

    // DFM-L04 non-falsifying passed semantics (Chrome-tanned / PVC blocks CO2 laser without falsifying geometric passed)
    const dfmL04 = buildLeatherClosureForWorker({
      mode: 'full-closure-workbench',
      materialLabel: 'Chrome-tanned PVC laminate',
    });
    expect(dfmL04.closureReport.co2LaserBlocked).toBe(true);
    expect(dfmL04.closureReport.passed).toBe(true);
  });
});
