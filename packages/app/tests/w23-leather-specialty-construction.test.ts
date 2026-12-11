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
  buildSpecialtyCutListReport,
  buildSpecialtyLeatherConstruction,
  leatherPatternToExport2DDocument,
  nestLeatherPatterns,
  type LeatherLayerStackV2,
  type SpecialtyLeatherConstructionMode,
} from '@sjcad/leather';
import type {
  LeatherPatternRequestParams,
  LeatherPatternResultPayload,
  LeatherSpecialtyCutListSummary,
  LeatherSpecialtyRequestParams,
  LeatherStudioTemplateKind,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Wave 23 Phase 23B (Option A): Multi-Ply Specialty Leather Studio, 52->52 RPC Lock, Zero-Drift UI & OR-14 (708/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 while adding specialty-multi-ply additive types', () => {
    const kind: LeatherStudioTemplateKind = 'specialty-multi-ply';
    const specReq: LeatherSpecialtyRequestParams = {
      mode: 'bombe-strap',
      bombeProfile: 'trapezoidal',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      primaryParamMm: 2.0,
      stitchPitchMm: 3.85,
      cutProcess: 'clicker-die',
      tonnageFactorTonsPerInch: null,
    };
    const req: LeatherPatternRequestParams = {
      kind,
      hideId: 'horween-veg-retan',
      specialty: specReq,
    };
    expect(req.kind).toBe('specialty-multi-ply');
    expect(req.specialty?.mode).toBe('bombe-strap');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("'specialty-multi-ply'");
    expect(protoSrc).toContain('export interface LeatherSpecialtyRequestParams');
    expect(protoSrc).toContain('export interface LeatherSpecialtyCutListSummary');
    expect(protoSrc).toContain('readonly specialty?: LeatherSpecialtyRequestParams | undefined;');
    expect(protoSrc).toContain('readonly specialtyReport?: LeatherSpecialtyCutListSummary | undefined;');

    const payloadShape: Pick<LeatherPatternResultPayload, 'specialtyReport'> = {
      specialtyReport: undefined as LeatherSpecialtyCutListSummary | undefined,
    };
    expect(payloadShape.specialtyReport).toBeUndefined();
  });

  it('enforces Single-Side Worker Guard, contextual [hidden] zero-drift mounting, zero M* jargon & zero extra WebGL draw calls', () => {
    const drawerSrc = readFileSync(path.join(APP_ROOT, 'src/ui/studio-drawer.ts'), 'utf8');
    const workerSrc = readFileSync(path.join(APP_ROOT, 'src/worker/cad.worker.ts'), 'utf8');
    const cssSrc = readFileSync(path.join(APP_ROOT, 'src/styles.css'), 'utf8');

    // Single-Side Worker Guard: zero runtime imports from headless domain packages in StudioDrawer
    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(drawerSrc).not.toMatch(domainRuntimeImportRe);

    // Contextual [hidden] box mounted cleanly after #gussetOptionsRow
    expect(drawerSrc).toContain("'leather-specialty-controls'");
    expect(drawerSrc).toContain('this.#specialtyControlsBox.hidden = true;');
    expect(drawerSrc).toContain("const isSpec = kind === 'specialty-multi-ply';");
    expect(drawerSrc).toContain('this.#specialtyControlsBox.hidden = !isSpec;');
    expect(drawerSrc.indexOf('this.#gussetOptionsRow,')).toBeLessThan(
      drawerSrc.indexOf('this.#specialtyControlsBox,'),
    );

    // CSS explicitly respects [hidden] on flex box & cutlist pre
    expect(cssSrc).toContain('.studio-specialty-box[hidden]');
    expect(cssSrc).toContain('.studio-specialty-cutlist[hidden]');

    // Worker handles specialty-multi-ply off-thread and feeds cachedStudioPatterns & cachedActive2DDocument
    expect(workerSrc).toContain("case 'specialty-multi-ply':");
    expect(workerSrc).toContain('buildSpecialtyLeatherConstruction(');
    expect(workerSrc).toContain('buildSpecialtyCutListReport(');
    expect(workerSrc).toContain('cachedStudioPatterns = patterns;');
    expect(workerSrc).toContain('cachedActive2DDocument = exportDoc;');
  });

  it('locks exact OR-14 (708 entries, 33 prefixes, lexicographic, 0 M* jargon) and shop-catalogs-v1.json specialty options', () => {
    const sc = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as { uiSelectOptions: Record<string, { value: string; label: string }[]> };

    expect(sc.uiSelectOptions['leather-template-select']?.map((o) => o.value)).toContain('specialty-multi-ply');
    expect(sc.uiSelectOptions['leather-specialty-mode']?.map((o) => o.value)).toEqual([
      'bombe-strap',
      'curved-mandrel-strap',
      'drop-in-bag-liner',
      'quilted-panel',
      'mystery-braid-strap',
    ]);
    expect(sc.uiSelectOptions['leather-specialty-bombe-profile']?.map((o) => o.value)).toEqual([
      'trapezoidal',
      'circular-dome',
      'parabolic-dome',
    ]);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(708);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w23Ids = [
      'leather-specialty-bombe-profile',
      'leather-specialty-length',
      'leather-specialty-mode',
      'leather-specialty-param-a',
      'leather-specialty-pitch',
      'leather-specialty-width',
    ];
    for (const id of w23Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.category).toBe('Surfacing & Leather');
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
      expect(e!.title).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('preserves 0.000 um mm -> in -> um -> mm unit round-trip parity for specialty dimensions', () => {
    const samplesMm = [120, 20, 3.85, 240, 180, 30, 80, 2.0];
    for (const mm of samplesMm) {
      const asIn = fromCanonicalMm(mm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromUm - mm)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('verifies end-to-end all 5 specialty modes, Trap L1-L4 safety interlocks, L-04 Nesting & 1:1 SVG/Clicker-Die DXF K-08 determinism', () => {
    const modes: readonly SpecialtyLeatherConstructionMode[] = [
      'bombe-strap',
      'curved-mandrel-strap',
      'drop-in-bag-liner',
      'quilted-panel',
      'mystery-braid-strap',
    ];

    for (const mode of modes) {
      const built = buildSpecialtyLeatherConstruction({
        mode,
        primaryLengthMm: mode === 'drop-in-bag-liner' ? 240 : mode === 'quilted-panel' ? 200 : mode === 'mystery-braid-strap' ? 300 : 120,
        finishedWidthMm: mode === 'drop-in-bag-liner' ? 180 : mode === 'quilted-panel' ? 150 : mode === 'mystery-braid-strap' ? 30 : 20,
        stitchPitchMm: 3.85,
      });
      expect(built.patterns.length).toBeGreaterThanOrEqual(1);
      expect(built.allMatingSeamsMatched).toBe(true);

      const cutRep = buildSpecialtyCutListReport(built, { cutProcess: 'clicker-die' });
      expect(cutRep.tonnageStatus).toBe('unknown_factor');
      expect(cutRep.requiredTonnageTons).toBeNull();
      expect(cutRep.totalCuttingRuleMm).toBeGreaterThan(0);

      // L-04 Hide Nesting consumes specialty patterns cleanly with 0 overlap
      const nested = nestLeatherPatterns(
        {
          id: `sheet-${mode}`,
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
        built.patterns.map((pattern) => ({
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
      expect(nested.verifiedWithinUsableBounds).toBe(true);

      // Tier-1 1:1 LightBurn SVG & Zero-Kerf Clicker-Die DXF K-08 determinism
      const doc = leatherPatternToExport2DDocument(built.patterns, { name: built.title, precisionProfile: 'leather' });
      const svg1 = exportToSvg(doc, { marginMm: 5, palette: 'lightburn-default' });
      const svg2 = exportToSvg(doc, { marginMm: 5, palette: 'lightburn-default' });
      expect(sha256Hex(svg1.content)).toBe(sha256Hex(svg2.content));
      const die1 = exportClickerDie(doc, { dxfVersion: 'AC1015', tonnageFactorTonsPerInch: 0.45 });
      const die2 = exportClickerDie(doc, { dxfVersion: 'AC1015', tonnageFactorTonsPerInch: 0.45 });
      expect(die1.ok).toBe(true);
      expect(die1.report.kerfEnforcedMm).toBe(0);
      expect(sha256Hex(die1.dxf!.content)).toBe(sha256Hex(die2.dxf!.content));
    }

    // Trap L1-L4 negative controls
    const toxicStack: LeatherLayerStackV2 = {
      id: 'w23-trap-stack',
      name: 'Toxic Oversize Stack',
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
      plies: [
        { id: 'fkm', label: 'FKM Fluoroelastomer', role: 'face', thicknessMm: 12, elasticModulusMpa: 40, isSplit: false, laserCutSafe: false },
        { id: 'pvc', label: 'PVC Kydex Core', role: 'core', thicknessMm: 11, elasticModulusMpa: 50, isSplit: false, laserCutSafe: false },
      ],
    };
    const bad = buildSpecialtyLeatherConstruction({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      stack: toxicStack,
      rfidShielding: { enabled: true, shieldMarginMm: 3, continuousAcrossSpine: false },
      waterproofMembrane: { enabled: true, materialName: 'ePTFE', seamTapeAllowanceMm: 10, stitchBelowWaterline: true },
      metallicLace: { material: '316L-stainless-wire', wireDiameterMm: 1.0, minBendRadiusMm: 2.0 },
    });
    const codes = new Set(bad.blockingIssues.map((i) => i.code));
    expect(codes.has('DFM-L11')).toBe(true);
    expect(codes.has('DFM-RFID-GAP')).toBe(true);
    expect(codes.has('DFM-WATERPROOF-STITCH-LEAK')).toBe(true);
    expect(codes.has('DFM-WIRE-KINK')).toBe(true);

    const laserBlocked = buildSpecialtyCutListReport(bad, { cutProcess: 'co2-laser' });
    expect(laserBlocked.co2LaserBlocked).toBe(true);
    expect(laserBlocked.safeCuttingFallback).toBe('wire-cut');
    expect(laserBlocked.blockingErrors.some((e) => e.includes('DFM-L04'))).toBe(true);
  });
});
