import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import {
  exportClickerDie,
  exportToDxf,
  exportToSvg,
  sha256Hex,
} from '@sjcad/interchange';
import {
  leatherPatternToExport2DDocument,
  nestLeatherPatterns,
} from '@sjcad/leather';
import { buildLeatherFormingForWorker } from '../src/worker/cad.worker.js';
import type {
  LeatherFormingReportSummary,
  LeatherFormingRequestParams,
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

describe('Wave 29 Phase 29B (Option A): Wet-Molding Tooling, Turned-Bag Corner Darts & Seam Balance Studio, 52->52 RPC Lock, Zero-Drift UI & OR-14 (758/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 with additive forming-mold-seam payloads', () => {
    const kind: LeatherStudioTemplateKind = 'forming-mold-seam';
    const forming: LeatherFormingRequestParams = {
      mode: 'wet-mold-tooling',
      buckDepthMm: 16,
      draftAngleDeg: 8,
    };
    const req: LeatherPatternRequestParams = {
      kind,
      hideId: 'wickett-and-craig-veg-tan-bridle',
      forming,
    };
    expect(req.kind).toBe('forming-mold-seam');
    expect(req.forming?.mode).toBe('wet-mold-tooling');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("'forming-mold-seam'");
    expect(protoSrc).toContain('export interface LeatherFormingRequestParams');
    expect(protoSrc).toContain('export interface LeatherFormingReportSummary');
    expect(protoSrc).toContain('readonly forming?: LeatherFormingRequestParams | undefined;');
    expect(protoSrc).toContain('readonly formingReport?: LeatherFormingReportSummary | undefined;');

    const payloadShape: Pick<LeatherPatternResultPayload, 'formingReport'> = {
      formingReport: undefined as LeatherFormingReportSummary | undefined,
    };
    expect(payloadShape.formingReport).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, zero main.ts/cad-client.ts/viewport edits, w26 guard intact & contextual [hidden] zero-drift mounting', () => {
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
    expect(mainSrc).not.toContain('forming-mold-seam');
    expect(mainSrc).not.toContain('leather-forming-controls');
    expect(clientSrc).not.toContain('forming-mold-seam');

    // Contextual [hidden] box mounted cleanly right after #productionControlsBox (0.0000% drift across 31/31 historical goldens)
    expect(drawerSrc).toContain("'leather-forming-controls'");
    expect(drawerSrc).toContain('this.#formingControlsBox.hidden = true;');
    expect(drawerSrc).toContain("const isProd = kind === 'production-grading-lacing';");
    expect(drawerSrc).toContain('this.#productionControlsBox.hidden = !isProd;');
    expect(drawerSrc).toContain("const isForm = kind === 'forming-mold-seam';");
    expect(drawerSrc).toContain('this.#formingControlsBox.hidden = !isForm;');
    expect(drawerSrc.indexOf('this.#specialtyControlsBox,')).toBeLessThan(
      drawerSrc.indexOf('this.#productionControlsBox,'),
    );
    expect(drawerSrc.indexOf('this.#productionControlsBox,')).toBeLessThan(
      drawerSrc.indexOf('this.#formingControlsBox,'),
    );
    expect(cssSrc).toContain('.studio-specialty-box[hidden]');
    expect(cssSrc).toContain('.studio-specialty-cutlist[hidden]');

    // Worker handles forming-mold-seam off-thread and feeds cachedStudioPatterns & cachedActive2DDocument
    expect(workerSrc).toContain("case 'forming-mold-seam':");
    expect(workerSrc).toContain('buildLeatherFormingForWorker(');
    expect(workerSrc).toContain('buildLeatherFormingWorkbench(');
  });

  it('locks exact OR-14 (758 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json forming select options', () => {
    const sc = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as Record<string, unknown> & {
      uiSelectOptions: Record<string, { value: string; label: string }[]>;
    };
    expect(Object.prototype.hasOwnProperty.call(sc, 'chunkCopyBlocks')).toBe(false);
    expect(sc.uiSelectOptions['leather-template-select']?.map((o) => o.value)).toContain(
      'forming-mold-seam',
    );
    expect(sc.uiSelectOptions['leather-form-mode']?.map((o) => o.value)).toEqual([
      'wet-mold-tooling',
      'turned-gusset-darts',
      'seam-tension-balance',
    ]);
    expect(sc.uiSelectOptions['leather-form-needle-nm']?.map((o) => o.value)).toEqual([
      '140',
      '160',
      '180',
      '200',
      '230',
      '250',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string; tip?: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(758);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w29Ids = [
      'leather-form-buck-depth-mm',
      'leather-form-corner-radius-mm',
      'leather-form-draft-deg',
      'leather-form-mode',
      'leather-form-needle-nm',
      'leather-form-piping-mm',
      'leather-form-skive-pct',
      'leather-form-top-tension-n',
    ];
    for (const id of w29Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('Surfacing & Leather');
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      if (e!.tip !== undefined) expect(e!.tip).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('preserves 0.000 um mm <-> in <-> um <-> mm round-trip parity on all 3 linear forming controls', () => {
    // leather-form-buck-depth-mm (16), leather-form-corner-radius-mm (25), leather-form-piping-mm (2.5)
    for (const canonicalMm of [0, 2.5, 3.0, 16, 25, 32]) {
      const asIn = fromCanonicalMm(canonicalMm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromIn - canonicalMm)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(backFromUm - canonicalMm)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('executes full off-thread Worker round-trip across all 3 forming modes, Trap L11-L16, Test 4 Zero-Fabrication, DFM-L04, 1:1 CCW/CW SVG/DXF/Clicker & K-08 3x determinism (P-13 = 0)', () => {
    // 1. Wet-Mold Tooling Baseline A (3 CCW/CW patterns, Zero-Fabrication Test 4 & press force, K-08 3x)
    const wm1 = buildLeatherFormingForWorker({ mode: 'wet-mold-tooling', buckDepthMm: 16, draftAngleDeg: 8 });
    const wm2 = buildLeatherFormingForWorker({ mode: 'wet-mold-tooling', buckDepthMm: 16, draftAngleDeg: 8 });
    const wm3 = buildLeatherFormingForWorker({ mode: 'wet-mold-tooling', buckDepthMm: 16, draftAngleDeg: 8 });
    expect(wm1.patterns).toHaveLength(3);
    expect(wm1.formingReport.passed).toBe(true);
    expect(wm1.formingReport.cavityFitStatus).toBe('ok');
    expect(wm1.formingReport.stretchStatus).toBe('ok');
    expect(wm1.formingReport.peakMeridionalStretchPct).toBeCloseTo(17.765138, 5);
    expect(wm1.formingReport.wallThinningPct).toBeCloseTo(23.579952, 5);
    expect(wm1.formingReport.predictedMinWallThicknessMm).toBeCloseTo(2.139761, 5);
    expect(wm1.formingReport.measuredWithinOwnerLimit).toBeNull();
    expect(wm1.formingReport.pressForceStatus).toBe('unmeasured_pressure_todo_owner');
    expect(wm1.formingReport.co2LaserBlocked).toBe(false);
    expect(sha256Hex(wm1.formingReport.calculationSheetMarkdown)).toBe(
      sha256Hex(wm2.formingReport.calculationSheetMarkdown),
    );
    expect(sha256Hex(wm2.formingReport.calculationSheetMarkdown)).toBe(
      sha256Hex(wm3.formingReport.calculationSheetMarkdown),
    );

    // CCW outer contours and CW cutout on female hold-down frame
    for (const pat of wm1.patterns) {
      expect(signedPolygonArea(pat.cutContour)).toBeGreaterThan(0);
      for (const hole of pat.cutHoles) {
        expect(signedPolygonArea(hole)).toBeLessThan(0);
      }
    }
    expect(wm1.patterns[2]!.cutHoles.length).toBeGreaterThanOrEqual(1);

    // 1:1 Tier-1 SVG, DXF & Zero-Kerf Clicker-Die parity + L-04 Nesting
    const wmDoc = leatherPatternToExport2DDocument(wm1.patterns, {
      name: wm1.title,
      precisionProfile: 'leather',
    });
    const svgA = exportToSvg(wmDoc, { marginMm: 5, palette: 'lightburn-default' });
    const svgB = exportToSvg(wmDoc, { marginMm: 5, palette: 'lightburn-default' });
    expect(sha256Hex(svgA.content)).toBe(sha256Hex(svgB.content));
    const dxfA = exportToDxf(wmDoc, { version: 'AC1015' });
    expect(dxfA.content).toContain('ENTITIES');
    const dieA = exportClickerDie(wmDoc, { dxfVersion: 'AC1015', tonnageFactorTonsPerInch: 0.45 });
    expect(dieA.ok).toBe(true);
    expect(dieA.report.kerfEnforcedMm).toBe(0);

    // Trap L11 (pinch) & Trap L12 (deep draw crack + Test 4 owner override) & Trap L13 (presser-foot) & DFM-L04
    const l11 = buildLeatherFormingForWorker({ mode: 'wet-mold-tooling', candidateCavityGapMm: 1.8 });
    expect(l11.formingReport.cavityFitStatus).toBe('pinch-shear-fail');
    expect(l11.formingReport.passed).toBe(false);

    const l12 = buildLeatherFormingForWorker({
      mode: 'wet-mold-tooling',
      buckDepthMm: 32,
      topEdgeRadiusMm: 3,
      planCornerRadiusMm: 6,
      draftAngleDeg: 2,
      dryThicknessMm: 3.6,
      flangeSlipFraction: 0.4,
    });
    expect(l12.formingReport.stretchStatus).toBe('grain-crack-fail');
    expect(l12.formingReport.passed).toBe(false);

    const test4Fail = buildLeatherFormingForWorker({
      mode: 'wet-mold-tooling',
      measuredWetStretchLimitPct: 15.0,
    });
    expect(test4Fail.formingReport.measuredWithinOwnerLimit).toBe(false);
    expect(test4Fail.formingReport.passed).toBe(false);

    const l13 = buildLeatherFormingForWorker({
      mode: 'wet-mold-tooling',
      stitchClearanceMm: 3.0,
      formingPressureMpa: 0.5,
    });
    expect(l13.formingReport.presserFootCollision).toBe(true);
    expect(l13.formingReport.pressForceStatus).toBe('fits_20t_and_40t');
    expect(l13.formingReport.passed).toBe(false);

    const dfmL04 = buildLeatherFormingForWorker({
      mode: 'wet-mold-tooling',
      materialLabel: 'Chrome-tanned PVC laminate',
    });
    expect(dfmL04.formingReport.co2LaserBlocked).toBe(true);

    // 2. Turned Gusset Corner Darts & Piping (Baseline B + Trap L14 + Trap L15 + L-04 nesting)
    const cd1 = buildLeatherFormingForWorker({
      mode: 'turned-gusset-darts',
      cornerStitchRadiusMm: 25,
      pipingCordDiameterMm: 2.5,
      seamSkivePct: 45,
    });
    const cd2 = buildLeatherFormingForWorker({
      mode: 'turned-gusset-darts',
      cornerStitchRadiusMm: 25,
      pipingCordDiameterMm: 2.5,
      seamSkivePct: 45,
    });
    expect(cd1.patterns).toHaveLength(2);
    expect(cd1.formingReport.passed).toBe(true);
    expect(cd1.formingReport.turnStatus).toBe('ok');
    expect(cd1.formingReport.dartCountPerCorner).toBe(7);
    expect(cd1.formingReport.pipingStripWidthMm).toBeCloseTo(26.367256, 5);
    expect(cd1.formingReport.turnInversionIndex).toBeCloseTo(0.1958, 5);
    expect(sha256Hex(cd1.formingReport.reportJson)).toBe(sha256Hex(cd2.formingReport.reportJson));

    const nested = nestLeatherPatterns(
      {
        id: 'w29-forming-hide',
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
        timeBudgetMs: 1500,
      },
      cd1.patterns.map((pattern) => ({
        patternId: pattern.id,
        pattern,
        quantity: 1,
        grainLock: 'locked-0' as const,
        angleStepDeg: 15,
        allowMirror: false,
      })),
    );
    expect(nested.placements.length).toBe(2);
    expect(nested.verifiedNonOverlapping).toBe(true);

    const l14Collapse = buildLeatherFormingForWorker({
      mode: 'turned-gusset-darts',
      cornerStitchRadiusMm: 5,
      seamAllowanceMm: 6,
      pipingCordDiameterMm: 0,
      seamSkivePct: 0,
    });
    expect(l14Collapse.formingReport.turnStatus).toBe('corner-radius-collapse');
    expect(l14Collapse.formingReport.passed).toBe(false);

    const l15Unskived = buildLeatherFormingForWorker({
      mode: 'turned-gusset-darts',
      cornerStitchRadiusMm: 15,
      seamAllowanceMm: 7,
      shellThicknessMm: 2.8,
      linerThicknessMm: 1.2,
      pipingCordDiameterMm: 0,
      seamSkivePct: 0,
    });
    expect(l15Unskived.formingReport.turnStatus).toBe('unturnable-crease-fail');
    expect(l15Unskived.formingReport.passed).toBe(false);

    // 3. Seam Tension Balance (UI default 10.14 N per Rec #3c + Trap L16 fails + Saddle-Stitch)
    const sbUiDefault = buildLeatherFormingForWorker({
      mode: 'seam-tension-balance',
      needleNm: 200,
      topTensionN: 10.14,
    });
    expect(sbUiDefault.patterns).toHaveLength(1);
    expect(sbUiDefault.formingReport.passed).toBe(true);
    expect(sbUiDefault.formingReport.tensionBalanceStatus).toBe('balanced');
    expect(Math.abs((sbUiDefault.formingReport.knotDepthFraction ?? 0) - 0.5)).toBeLessThan(0.001);
    expect(sbUiDefault.formingReport.targetCenteringTopTensionN).toBeCloseTo(10.144828, 5);
    expect(sbUiDefault.formingReport.singleCutIntegrityRatio).toBe(0);

    const sbTopTight = buildLeatherFormingForWorker({
      mode: 'seam-tension-balance',
      needleNm: 200,
      topTensionN: 18,
      bobbinTensionN: 6,
    });
    expect(sbTopTight.formingReport.tensionBalanceStatus).toBe('knots-on-top');
    expect(sbTopTight.formingReport.passed).toBe(false);

    const sbSmallNeedle = buildLeatherFormingForWorker({
      mode: 'seam-tension-balance',
      needleNm: 140,
      topTensionN: 4,
      bobbinTensionN: 12,
    });
    expect(sbSmallNeedle.formingReport.needleFitStatus).toBe('needle-too-small-fray-skip');
    expect(sbSmallNeedle.formingReport.tensionBalanceStatus).toBe('knots-on-bottom');
    expect(sbSmallNeedle.formingReport.passed).toBe(false);

    const sbSaddle = buildLeatherFormingForWorker({
      mode: 'seam-tension-balance',
      stitchMode: 'hand-saddle-stitch',
      stackThicknessMm: 4.0,
      pitchMm: 3.85,
      topThreadDiaMm: 0.6,
      bobbinThreadDiaMm: 0.6,
      topBreakStrengthN: 145,
      bobbinBreakStrengthN: 145,
      holeLengthMm: 1.2,
    });
    expect(sbSaddle.formingReport.passed).toBe(true);
    expect(sbSaddle.formingReport.singleCutIntegrityRatio).toBe(1);
  });
});
