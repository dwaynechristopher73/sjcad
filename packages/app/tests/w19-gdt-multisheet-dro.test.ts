import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import {
  formatHlrSummary,
  validateTechnicalDrawingDraft,
} from '../src/ui/machinery-panel.js';
import type {
  HlrPreviewPayload,
  TechnicalDrawingRequestParams,
} from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makePhase2Draft(
  overrides: Partial<TechnicalDrawingRequestParams> = {},
): TechnicalDrawingRequestParams {
  return {
    enabled: true,
    sheetFormat: 'ISO-A3',
    scale: 'auto',
    displayUnit: 'mm',
    autoDimensions: true,
    sectionEnabled: false,
    sectionAxis: 'Y',
    sectionOffsetMm: 0,
    detailEnabled: false,
    detailCenterXMm: 0,
    detailCenterYMm: 0,
    detailRadiusMm: 15,
    detailScaleMultiplier: 2,
    title: 'Fixture Plate',
    partNumber: 'SJ-1901',
    revision: 'A',
    gdtEnabled: true,
    gdtCharacteristic: 'position',
    gdtToleranceMm: 0.025,
    gdtModifier: 'MMC',
    gdtIncludeDatums: true,
    droHoleTableEnabled: true,
    multiSheetMode: 'multi-sheet',
    previewSheetIndex: 0,
    ...overrides,
  };
}

describe('Wave 19 D-02 Phase 2 GD&T, Multi-Sheet PDF & Bridgeport DRO UI Contract', () => {
  it('validates Phase 2 GD&T tolerance parameters and rejects non-positive or non-finite values', () => {
    expect(validateTechnicalDrawingDraft(makePhase2Draft())).toEqual({ ok: true });
    expect(validateTechnicalDrawingDraft(makePhase2Draft({ gdtToleranceMm: 0.0001 }))).toEqual({
      ok: true,
    });
    expect(validateTechnicalDrawingDraft(makePhase2Draft({ gdtEnabled: false, gdtToleranceMm: 0 }))).toEqual({
      ok: true,
    });

    const zeroTol = validateTechnicalDrawingDraft(makePhase2Draft({ gdtToleranceMm: 0 }));
    expect(zeroTol.ok).toBe(false);

    const negTol = validateTechnicalDrawingDraft(makePhase2Draft({ gdtToleranceMm: -0.01 }));
    expect(negTol.ok).toBe(false);

    const nanTol = validateTechnicalDrawingDraft(makePhase2Draft({ gdtToleranceMm: Number.NaN }));
    expect(nanTol.ok).toBe(false);
  });

  it('formats Phase 2 multi-sheet drawingMeta summary with Sheet X/N, GD&T, DRO & BOM counts while preserving Phase 1', () => {
    const base: HlrPreviewPayload = {
      title: 'Fixture Plate',
      source: 'active-document',
      convention: 'third-angle',
      includeHiddenLines: true,
      svgPreview: '<svg/>',
      views: [{ view: 'front', visibleEdgeCount: 10, hiddenEdgeCount: 2, deduplicatedHiddenCount: 0 }],
      bounds2D: { widthMm: 420, heightMm: 297 },
      totalVisibleEdges: 10,
      totalHiddenEdges: 2,
      drawingMeta: {
        sheetFormat: 'ISO-A3',
        scaleLabel: '1:1',
        displayUnit: 'mm',
        viewCount: 4,
        dimensionCount: 8,
        sectionHatchLineCount: 0,
        bomRowCount: 3,
        sheetCount: 2,
        previewSheetIndex: 1,
        gdtFrameCount: 2,
        datumFeatureCount: 3,
        droHoleCount: 4,
      },
    };
    const summary = formatHlrSummary(base);
    expect(summary).toContain('ISO-A3 (1:1, mm)');
    expect(summary).toContain('Sheet 2/2');
    expect(summary).toContain('2 GD&T');
    expect(summary).toContain('4 DRO');
    expect(summary).toContain('3 BOM');
  });

  it('preserves 0.000 um round-trip parity across mm -> in -> um -> mm on horology/machining GD&T tolerances', () => {
    const tolerancesMm = [0.0001, 0.001, 0.002, 0.01, 0.025, 0.05, 0.2];
    for (const mm of tolerancesMm) {
      const asIn = fromCanonicalMm(mm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromUm - mm)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('keeps WorkerRequest RPC count locked at 52 -> 52 with zero new RPC pairs', () => {
    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const unionMatch = /export type WorkerRequest =([\s\S]*?)\n\nexport /.exec(protoSrc);
    expect(unionMatch).not.toBeNull();
    const variants = [...unionMatch![1]!.matchAll(/type:\s*'([A-Z0-9_]+)'/g)].map((m) => m[1]!);
    expect(variants).toHaveLength(52);
  });

  it('registers all 4 Phase 2 uiSelectOptions and all 9 interactive hover-help entries cleanly', () => {
    const pack = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as {
      uiSelectOptions: Record<string, readonly { value: string; label: string }[]>;
    };
    expect(pack.uiSelectOptions['mach-d02-gdt-char']?.map((o) => o.value)).toEqual([
      'position',
      'flatness',
      'perpendicularity',
      'parallelism',
      'concentricity',
      'circular-runout',
      'total-runout',
    ]);
    expect(pack.uiSelectOptions['mach-d02-gdt-modifier']?.map((o) => o.value)).toEqual([
      'MMC',
      'RFS',
      'LMC',
    ]);
    expect(pack.uiSelectOptions['mach-d02-sheet-mode']?.map((o) => o.value)).toEqual([
      'multi-sheet',
      'auto',
      'single',
      'tiled-1to1',
      'mbd-3d-pmi',
    ]);
    expect(pack.uiSelectOptions['mach-d02-preview-sheet']?.map((o) => o.value)).toEqual(['0', '1']);

    const help = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as { entries: Record<string, { title: string; category: string; summary: string }> };
    const requiredKeys = [
      'mach-d02-dro-table-enabled',
      'mach-d02-gdt-char',
      'mach-d02-gdt-enabled',
      'mach-d02-gdt-export-pdf-btn',
      'mach-d02-gdt-generate-btn',
      'mach-d02-gdt-modifier',
      'mach-d02-gdt-tol',
      'mach-d02-preview-sheet',
      'mach-d02-sheet-mode',
    ];
    for (const key of requiredKeys) {
      expect(help.entries[key], `Missing hover-help entry ${key}`).toBeDefined();
    }
  });
});
