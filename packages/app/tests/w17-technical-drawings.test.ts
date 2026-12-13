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

function makeValidDraft(
  overrides: Partial<TechnicalDrawingRequestParams> = {},
): TechnicalDrawingRequestParams {
  return {
    enabled: true,
    sheetFormat: 'ISO-A3',
    scale: 'auto',
    displayUnit: 'mm',
    autoDimensions: true,
    sectionEnabled: true,
    sectionAxis: 'Y',
    sectionOffsetMm: 0,
    detailEnabled: true,
    detailCenterXMm: 0,
    detailCenterYMm: 0,
    detailRadiusMm: 15,
    detailScaleMultiplier: 2,
    title: 'Machined Block',
    partNumber: 'SJ-1001',
    revision: 'A',
    ...overrides,
  };
}

describe('Wave 17 D-02 Technical Drawings UI Contract, Unit Parity & Catalog Sync', () => {
  it('validates D-02 draft parameters and rejects non-finite or non-positive scales/radii/titles', () => {
    expect(validateTechnicalDrawingDraft(makeValidDraft())).toEqual({ ok: true });
    expect(validateTechnicalDrawingDraft(makeValidDraft({ scale: 2 }))).toEqual({ ok: true });

    const badScale = validateTechnicalDrawingDraft(makeValidDraft({ scale: 0 }));
    expect(badScale.ok).toBe(false);

    const badOffset = validateTechnicalDrawingDraft(
      makeValidDraft({ sectionEnabled: true, sectionOffsetMm: Number.NaN }),
    );
    expect(badOffset.ok).toBe(false);

    const badRadius = validateTechnicalDrawingDraft(
      makeValidDraft({ detailEnabled: true, detailRadiusMm: 0 }),
    );
    expect(badRadius.ok).toBe(false);

    const badCenter = validateTechnicalDrawingDraft(
      makeValidDraft({ detailEnabled: true, detailCenterXMm: Number.POSITIVE_INFINITY }),
    );
    expect(badCenter.ok).toBe(false);

    const badMag = validateTechnicalDrawingDraft(
      makeValidDraft({ detailEnabled: true, detailScaleMultiplier: -2 }),
    );
    expect(badMag.ok).toBe(false);

    const badTitle = validateTechnicalDrawingDraft(makeValidDraft({ title: '   ' }));
    expect(badTitle.ok).toBe(false);

    const badPart = validateTechnicalDrawingDraft(makeValidDraft({ partNumber: '' }));
    expect(badPart.ok).toBe(false);
  });

  it('formats D-02 drawingMeta summaries distinctly from legacy D-01 HLR summaries', () => {
    const legacy: HlrPreviewPayload = {
      title: 'Part 1',
      source: 'active-document',
      convention: 'third-angle',
      includeHiddenLines: true,
      svgPreview: '<svg/>',
      views: [{ view: 'front', visibleEdgeCount: 12, hiddenEdgeCount: 4, deduplicatedHiddenCount: 1 }],
      bounds2D: { widthMm: 100, heightMm: 60 },
      totalVisibleEdges: 12,
      totalHiddenEdges: 4,
    };
    expect(formatHlrSummary(legacy)).toContain('third-angle');
    expect(formatHlrSummary(legacy)).toContain('FRONT(12v/4h)');

    const d02: HlrPreviewPayload = {
      ...legacy,
      source: 'active-assembly',
      drawingMeta: {
        sheetFormat: 'ISO-A3',
        scaleLabel: '1:1',
        displayUnit: 'mm',
        viewCount: 6,
        dimensionCount: 7,
        sectionHatchLineCount: 24,
        bomRowCount: 4,
      },
    };
    const text = formatHlrSummary(d02);
    expect(text).toContain('ISO-A3 (1:1, mm)');
    expect(text).toContain('6 views');
    expect(text).toContain('7 dims');
    expect(text).toContain('24 hatch');
    expect(text).toContain('4 BOM');
  });

  it('preserves 0.000 um round-trip parity across mm -> in -> um -> mm on D-02 length inputs', () => {
    const canonicalLengthsMm = [0, 15, 25.4, 12.3456, -7.5];
    for (const mm of canonicalLengthsMm) {
      const asIn = fromCanonicalMm(mm, 'in');
      const backFromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(backFromIn, 'um');
      const backFromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(backFromUm - mm)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('registers all D-02 uiSelectOptions in shop-catalogs-v1.json and 18 controls in hover-help-v1.json', () => {
    const pack = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as {
      uiSelectOptions: Record<string, readonly { value: string; label: string }[]>;
    };
    expect(pack.uiSelectOptions['mach-hlr-source']?.map((o) => o.value)).toEqual(
      expect.arrayContaining(['active-document', 'active-sheet-metal', 'active-assembly']),
    );
    expect(pack.uiSelectOptions['mach-d02-format']?.map((o) => o.value)).toEqual([
      'ISO-A3',
      'ISO-A4',
      'ANSI-A',
      'ANSI-B',
    ]);
    expect(pack.uiSelectOptions['mach-d02-scale']?.map((o) => o.value)).toEqual([
      'auto',
      '1',
      '2',
      '5',
      '0.5',
      '0.2',
    ]);
    expect(pack.uiSelectOptions['mach-d02-section-axis']?.map((o) => o.value)).toEqual([
      'X',
      'Y',
      'Z',
    ]);
    expect(pack.uiSelectOptions['mach-d02-detail-scale']?.map((o) => o.value)).toEqual([
      '2',
      '5',
      '10',
    ]);

    const help = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as { entries: Record<string, { title: string; category: string; summary: string }> };
    const requiredKeys = [
      'mach-d02-auto-dims',
      'mach-d02-detail-cx',
      'mach-d02-detail-cy',
      'mach-d02-detail-enabled',
      'mach-d02-detail-radius',
      'mach-d02-detail-scale',
      'mach-d02-export-dxf-btn',
      'mach-d02-export-pdf-btn',
      'mach-d02-export-svg-btn',
      'mach-d02-format',
      'mach-d02-generate-btn',
      'mach-d02-part-number',
      'mach-d02-revision',
      'mach-d02-scale',
      'mach-d02-section-axis',
      'mach-d02-section-enabled',
      'mach-d02-section-offset',
      'mach-d02-title',
    ];
    for (const key of requiredKeys) {
      expect(help.entries[key], `Missing hover-help entry ${key}`).toBeDefined();
    }
    expect(help.entries['mach-d02-detail-scale']?.title).toContain('× Base Scale');
  });
});
