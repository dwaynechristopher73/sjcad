import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { auditDxf } from '../../src/2d/dxf-exporter.js';
import { dist2D, type Curve2D } from '../../src/2d/export-2d-ir.js';
import { PDF_PT_PER_MM, parsePdf14Metrics } from '../../src/2d/pdf-writer.js';
import {
  CENTERMARK_LAYER_NAME,
  GDT_LAYER_NAME,
  HOLE_TABLE_LAYER_NAME,
  type DrawingDroHoleTableSpec,
} from '../../src/2d/technical-drawing-gdt.js';
import { composeTechnicalDrawingSheet, type DrawingViewInput } from '../../src/2d/technical-drawing-layout.js';
import {
  DEFAULT_TILE_OVERLAP_MM,
  TILE_REGISTRATION_CROSSHAIR_SIZE_MM,
  composeMultiSheetTechnicalDrawing,
  computeTileGridLayout,
  type MultiSheetTechnicalDrawingOptions,
} from '../../src/2d/technical-drawing-multisheet.js';
import type { DrawingBomRow, DrawingRevisionRow, TechnicalDrawingOptions } from '../../src/2d/technical-drawing-schema.js';
import {
  BRIDGEPORT_SERIES_I_TRAVEL_MM,
  buildBridgeportDroTable,
  findForbiddenCncCodeTokens,
} from '../../src/3d/setup-sheet.js';

function sha256(bytes: Uint8Array | string): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function decodeAscii(bytes: Uint8Array): string {
  return new TextDecoder('latin1').decode(bytes);
}

function roundVal(n: number): number {
  const r = Number(n.toFixed(4));
  return Object.is(r, -0) ? 0 : r;
}

function makeSyntheticPrimary(widthMm: number, heightMm: number, sheetFormat: 'ISO-A3' | 'ISO-A4' = 'ISO-A3') {
  const topView: DrawingViewInput = {
    id: 'top',
    label: 'TOP',
    kind: 'orthographic',
    rawBoundsModelMm: { min: [0, 0], max: [widthMm, heightMm] },
    visibleCurves: [
      { kind: 'line', start: [0, 0], end: [widthMm, 0] },
      { kind: 'line', start: [widthMm, 0], end: [widthMm, heightMm] },
      { kind: 'line', start: [widthMm, heightMm], end: [0, heightMm] },
      { kind: 'line', start: [0, heightMm], end: [0, 0] },
      { kind: 'circle', center: [widthMm * 0.5, heightMm * 0.5], radius: 3.0 },
    ],
    smoothCurves: [{ kind: 'line', start: [10, 0], end: [10, heightMm] }],
    hiddenCurves: [{ kind: 'line', start: [0, heightMm * 0.5], end: [widthMm, heightMm * 0.5] }],
    centerlines: [{ kind: 'line', start: [widthMm * 0.5 - 5, heightMm * 0.5], end: [widthMm * 0.5 + 5, heightMm * 0.5] }],
    sectionCutLoopsModelMm: [[[0, 0], [20, 0], [20, 20], [0, 20]]],
  };
  const frontView: DrawingViewInput = {
    id: 'front',
    label: 'FRONT',
    kind: 'orthographic',
    rawBoundsModelMm: { min: [0, 0], max: [widthMm, 15] },
    visibleCurves: [
      { kind: 'line', start: [0, 0], end: [widthMm, 0] },
      { kind: 'line', start: [widthMm, 0], end: [widthMm, 15] },
      { kind: 'line', start: [widthMm, 15], end: [0, 15] },
      { kind: 'line', start: [0, 15], end: [0, 0] },
    ],
  };

  const baseOpts: TechnicalDrawingOptions = {
    precisionProfile: 'machining',
    displayUnit: 'mm',
    sheetFormat,
    orientation: 'landscape',
    projectionConvention: 'third-angle',
    scale: 'auto',
    titleBlock: {
      title: 'Bridgeport Fixture Plate',
      partNumber: 'MG3-FIX-01',
      revision: 'B',
      material: '6061-T6',
      author: 'SJ Cad',
    },
    bomRows: [
      { itemNumber: 1, partNumber: 'MG3-FIX-01', description: 'Fixture Plate', material: '6061-T6', quantity: 1, massGrams: 388.8 },
      { itemNumber: 2, partNumber: 'DOWEL-6', description: 'Dowel Pin Ø6 h6', material: 'O1 Steel', quantity: 4, massGrams: 6.4 },
      { itemNumber: 3, partNumber: 'WASHER-6', description: 'Flat Washer', material: 'Steel', quantity: 4 },
    ],
    revisions: [
      { rev: 'A', description: 'Initial release', date: '2026-12-01', author: 'SJ Cad' },
      { rev: 'B', description: 'Added GD&T & DRO table', date: '2026-12-07', author: 'SJ Cad' },
    ],
  };

  const primary = composeTechnicalDrawingSheet({
    options: baseOpts,
    views: [frontView, topView],
    dimensions: [
      {
        id: 'd-w',
        viewId: 'top',
        kind: 'linear-h',
        p1ModelMm: [0, 0],
        p2ModelMm: [widthMm, 0],
        valueCanonical: widthMm,
        side: 'bottom',
      },
    ],
  });
  return { primary, baseOpts };
}

describe('Pure-TS Multi-Sheet Technical Drawing Composer & Tiled 1:1 Pack (EQ-INT-013, K-08, H15-T4)', () => {
  it('composes 2-sheet ISO-A3 (420 x 297 mm) GD&T + Bridgeport DRO pack with exact Sheet 1/2 layout, styles, K-08 3x SHA-256, 0 G-codes & 0 cut leak', () => {
    const { primary, baseOpts } = makeSyntheticPrimary(120, 80, 'ISO-A3');
    const dro = buildBridgeportDroTable(
      [
        { holeId: 'H1', worldPositionMm: [80, 40], diameterMm: 6.0, depthMm: 15, through: true, callout: 'Drill Ø6.0 mm THRU' },
        { holeId: 'H2', worldPositionMm: [60, 60], diameterMm: 6.0, depthMm: 15, through: true, callout: 'Drill Ø6.0 mm THRU' },
        { holeId: 'H3', worldPositionMm: [40, 40], diameterMm: 6.0, depthMm: 15, through: true, callout: 'Drill Ø6.0 mm THRU' },
        { holeId: 'H4', worldPositionMm: [60, 20], diameterMm: 6.0, depthMm: 15, through: true, callout: 'Drill Ø6.0 mm THRU' },
      ],
      [0, 0, 0],
    );

    const droHoleTable: DrawingDroHoleTableSpec = {
      enabled: true,
      datumLabel: 'DATUM A/B ZERO',
      datumOriginMm: dro.datumOriginMm,
      machineClass: dro.machineClass,
      displayUnit: 'mm',
      holes: dro.holes,
      boltCircles: dro.boltCircles,
      travelWarnings: dro.travelWarnings,
      tagViewId: 'top',
    };

    const opts: MultiSheetTechnicalDrawingOptions = {
      ...baseOpts,
      sheetMode: 'auto',
      datums: [
        { id: 'dA', label: 'A', viewId: 'front', anchorModelMm: [60, 0], stemDirection: [0, -1] },
        { id: 'dB', label: 'B', viewId: 'top', anchorModelMm: [60, 0], stemDirection: [0, -1] },
        { id: 'dC', label: 'C', viewId: 'top', anchorModelMm: [0, 40], stemDirection: [-1, 0] },
      ],
      featureControlFrames: [
        { id: 'f-flat', viewId: 'front', characteristic: 'flatness', toleranceMm: 0.01, anchorModelMm: [120, 0] },
        {
          id: 'f-pos',
          viewId: 'top',
          characteristic: 'position',
          toleranceMm: 0.05,
          diameterZone: true,
          modifier: 'MMC',
          datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
          anchorModelMm: [80, 40],
          featureOfSize: { kind: 'internal-hole', nominalMm: 6.0, upperDevMm: 0.012, lowerDevMm: 0, actualMm: 6.006 },
        },
      ],
      droHoleTable,
    };

    const run1 = composeMultiSheetTechnicalDrawing(primary, opts);
    const run2 = composeMultiSheetTechnicalDrawing(primary, opts);
    const run3 = composeMultiSheetTechnicalDrawing(primary, opts);

    // K-08 3x byte-identical SHA-256
    expect(sha256(run1.multiPagePdfBytes)).toBe(sha256(run2.multiPagePdfBytes));
    expect(sha256(run2.multiPagePdfBytes)).toBe(sha256(run3.multiPagePdfBytes));

    expect(run1.sheetCount).toBe(2);
    expect(run1.primary).toBe(primary);
    expect(run1.sheets).toHaveLength(2);
    expect(run1.gdtFrameCount).toBe(2);
    expect(run1.datumFeatureCount).toBe(3);
    expect(run1.droHoleCount).toBe(4);
    expect(run1.boltCircleCount).toBe(1);
    expect(run1.forbiddenCncTokenCount).toBe(0);

    // Independent PDF 1.4 verification (H15-T4 Trap #1) & raw PDF style/metadata assertions
    const pdfMetrics = parsePdf14Metrics(run1.multiPagePdfBytes);
    expect(pdfMetrics.isPdf14).toBe(true);
    expect(pdfMetrics.hasCrLf).toBe(false);
    expect(pdfMetrics.producer).toBe('SJ Cad 1.8.0');
    expect(pdfMetrics.pageCount).toBe(2);
    expect(pdfMetrics.xrefValid, pdfMetrics.xrefErrors.join('; ')).toBe(true);
    expect(pdfMetrics.xrefEntryCount).toBe(10);
    expect(pdfMetrics.pageMediaBoxesMm).toHaveLength(2);
    for (const mb of pdfMetrics.pageMediaBoxesMm) {
      expect(Math.abs(mb.widthMm - 420)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(mb.heightMm - 297)).toBeLessThanOrEqual(1e-9);
    }

    const rawPdf = decodeAscii(run1.multiPagePdfBytes);
    expect(rawPdf).toContain('/Title (MG3-FIX-01 - Bridgeport Fixture Plate)');
    expect(rawPdf).toContain('/Author (SJ Cad)');
    expect(rawPdf).toContain('/Subject (SJ Cad Technical Drawing \\(ISO-A3 landscape, 2 Sheets\\))');
    // Verify distinct layer stroke widths & colors emitted into PDF stream
    expect(rawPdf).toContain(`${(0.35 * PDF_PT_PER_MM).toFixed(4)} w`); // VISIBLE
    expect(rawPdf).toContain(`${(0.18 * PDF_PT_PER_MM).toFixed(4)} w`); // VISIBLE_SMOOTH / HIDDEN / THIN
    expect(rawPdf).toContain(`${(0.13 * PDF_PT_PER_MM).toFixed(4)} w`); // CENTERLINE / HATCH
    expect(rawPdf).toContain('0.3500 0.3500 0.4500 RG'); // HIDDEN
    expect(rawPdf).toContain('0.6500 0.1200 0.1200 RG'); // CENTERLINE / CENTERMARK
    expect(rawPdf).toContain('0.3000 0.3000 0.3000 RG'); // HATCH
    expect(rawPdf).toContain('0.0800 0.2500 0.5500 RG'); // DIMENSION / GDT
    expect(rawPdf).toContain('(SHEET 1/2) Tj');
    expect(rawPdf).toContain('(SHEET 2 OF 2) Tj');

    // Sheet 1 & Sheet 2 metadata, title block, tables & exact geometry assertions
    const sheet1 = run1.sheets[0]!;
    const sheet2 = run1.sheets[1]!;
    expect(sheet1.sheetNumber).toBe(1);
    expect(sheet1.sheetTotal).toBe(2);
    expect(sheet1.sheetTitle).toBe('Primary Orthographic Views & GD&T');
    expect(sheet2.sheetNumber).toBe(2);
    expect(sheet2.sheetTotal).toBe(2);
    expect(sheet2.sheetTitle).toBe('DRO Hole Table & Schedules');
    expect(sheet2.document2D.name).toBe('MG3-FIX-01_Bridgeport Fixture Plate_Sheet_2');
    expect(sheet2.document2D.bounds).toEqual({ min: [0, 0], max: [420, 297] });

    // Sheet 2 exact border [10..410] x [10..287], title block [274..410] x [10..36] & table contents
    const s2Tb = sheet2.document2D.layers.find((l) => l.name === 'TITLEBLOCK')!;
    expect(s2Tb.operation).toBe('construction');
    expect(s2Tb.strokeHexOverride).toBe('#0D0D0D');
    expect(s2Tb.dxfAciOverride).toBe(7);
    const s2Frame = s2Tb.contours.filter((c) => c.id.startsWith('s-frame:'));
    expect(s2Frame).toHaveLength(4);
    const s2Border = s2Tb.contours.filter((c) => c.id.startsWith('s-border:'));
    expect(s2Border).toHaveLength(4);
    const s2BorderBot = s2Border[0]!.curves[0]!;
    expect(s2BorderBot).toEqual({ kind: 'line', start: [10, 10], end: [410, 10] });
    const s2TbBox = s2Tb.contours.filter((c) => c.id.startsWith('s-tb:'));
    expect(s2TbBox[0]!.curves[0]).toEqual({ kind: 'line', start: [274, 10], end: [410, 10] });

    const s2AnnTexts = (sheet2.document2D.annotations ?? []).map((a) => a.text);
    expect(s2AnnTexts).toContain('Bridgeport Fixture Plate — DRO HOLE TABLE & SCHEDULES');
    expect(s2AnnTexts).toContain('PART NO: MG3-FIX-01 | MATERIAL: 6061-T6');
    expect(s2AnnTexts).toContain('DATE: UNRELEASED | BY: SJ Cad');
    expect(s2AnnTexts).toContain('REV: B | SCALE N/A');
    expect(s2AnnTexts).toContain('SHEET 2 OF 2');
    // Assert exact Sheet 2 title block annotation positions, font sizes & divider lines
    const s2AnnByText = new Map((sheet2.document2D.annotations ?? []).map((a) => [a.text, a] as const));
    expect(s2AnnByText.get('Bridgeport Fixture Plate — DRO HOLE TABLE & SCHEDULES')!.position).toEqual([276, 27.5]);
    expect(s2AnnByText.get('PART NO: MG3-FIX-01 | MATERIAL: 6061-T6')!.position).toEqual([276, 16.5]);
    expect(s2AnnByText.get('DATE: UNRELEASED | BY: SJ Cad')!.position).toEqual([276, 12]);
    expect(s2AnnByText.get('REV: B | SCALE N/A')!.position[0]).toBeCloseTo(274 + 136 * 0.62 + 2, 4);
    expect(s2AnnByText.get('SHEET 2 OF 2')!.position[1]).toBeCloseTo(15, 4);
    const s2TbDivH = s2Tb.contours.find((c) => c.id.startsWith('s-tb-h:'))!.curves[0]!;
    expect(s2TbDivH).toEqual({ kind: 'line', start: [274, 23], end: [410, 23] });
    const s2TbDivV = s2Tb.contours.find((c) => c.id.startsWith('s-tb-v:'))!.curves[0]!;
    expect(s2TbDivV.kind).toBe('line');
    if (s2TbDivV.kind === 'line') {
      expect(s2TbDivV.start[0]).toBeCloseTo(274 + 136 * 0.62, 4);
      expect(s2TbDivV.start[1]).toBe(10);
      expect(s2TbDivV.end[1]).toBe(36);
    }

    // Assert ALL Sheet 2 table headers & exact vertical stacking positions (kills cursorY / emitSimpleGridTable mutants!)
    for (const hdr of ['FCF ID', 'CONTROL', 'STATED TOL', 'MMC SIZE', 'VIRTUAL COND', 'MAX BONUS']) {
      expect(s2AnnTexts).toContain(hdr);
    }
    for (const hdr of ['ITEM', 'PART NO', 'DESCRIPTION', 'MATERIAL', 'QTY', 'MASS g']) {
      expect(s2AnnTexts).toContain(hdr);
    }
    for (const hdr of ['REV', 'DESCRIPTION', 'DATE', 'BY']) {
      expect(s2AnnTexts).toContain(hdr);
    }
    expect(s2AnnTexts).toContain('GD&T VIRTUAL CONDITION & MMC/LMC BONUS INSPECTION SUMMARY (EQ-INT-012)');
    expect(s2AnnTexts).toContain('f-pos');
    expect(s2AnnTexts).toContain('POSITION');
    expect(s2AnnTexts).toContain('0.050 MMC');
    expect(s2AnnTexts).toContain('6.000'); // MMC size
    expect(s2AnnTexts).toContain('5.950'); // Virtual condition
    expect(s2AnnTexts).toContain('0.012'); // Max bonus
    expect(s2AnnTexts).toContain('BILL OF MATERIALS (A-07)');
    expect(s2AnnTexts).toContain('TOTAL');
    expect(s2AnnTexts).toContain('9'); // 1 + 4 + 4 qty
    expect(s2AnnTexts).toContain((388.8 + 4 * 6.4).toFixed(2)); // 414.40 g total mass
    expect(s2AnnTexts).toContain('-'); // Washer without massGrams
    expect(s2AnnTexts).toContain('REVISION SCHEDULE');
    expect(s2AnnTexts).toContain('Initial release');

    // Exact Y coordinates of Sheet 2 stacked tables (droCursorY = 281 - (14 + 5*5.4 + 2*4.5 + 8) = 223)
    const gdtTitlePos = s2AnnByText.get('GD&T VIRTUAL CONDITION & MMC/LMC BONUS INSPECTION SUMMARY (EQ-INT-012)')!.position;
    expect(gdtTitlePos[0]).toBe(16);
    expect(gdtTitlePos[1]).toBeCloseTo(223 - 3.5, 4);
    expect(s2AnnByText.get('FCF ID')!.position[0]).toBeCloseTo(17.2, 4);
    expect(s2AnnByText.get('FCF ID')!.position[1]).toBeCloseTo(223 - 6.5 - 5.2 + 1.5, 4);
    expect(s2AnnByText.get('CONTROL')!.position[0]).toBeCloseTo(16 + 388 * 0.16 + 1.2, 4);
    // BOM table follows below GD&T VC table (2 rows * 5.2 = 10.4 -> botY = 206.1, next cursorY = 198.1)
    const bomTitlePos = s2AnnByText.get('BILL OF MATERIALS (A-07)')!.position;
    expect(bomTitlePos[1]).toBeCloseTo(198.1 - 3.5, 4);
    expect(s2AnnByText.get('ITEM')!.position[1]).toBeCloseTo(198.1 - 6.5 - 5.2 + 1.5, 4);
    expect(s2AnnByText.get('PART NO')!.position[0]).toBeCloseTo(16 + 388 * 0.62 * 0.09 + 1.2, 4);
    // Revision table follows below BOM (5 rows * 5.2 = 26 -> botY = 165.6, next cursorY = 159.6)
    const revTitlePos = s2AnnByText.get('REVISION SCHEDULE')!.position;
    expect(revTitlePos[1]).toBeCloseTo(159.6 - 3.5, 4);
    expect(s2AnnByText.get('REV')!.position[1]).toBeCloseTo(159.6 - 6.5 - 5.0 + 1.5, 4);

    // Sheet 2 GD&T & BOM grid contour counts (box=4 + cols + hdr=1 + internal row dividers)
    const s2Gdt = sheet2.document2D.layers.find((l) => l.name === GDT_LAYER_NAME)!;
    expect(s2Gdt.operation).toBe('construction');
    expect(s2Gdt.strokeHexOverride).toBe('#14408C');
    expect(s2Gdt.dxfAciOverride).toBe(5);
    expect(s2Gdt.contours).toHaveLength(4 + 5 + 1 + 0); // 10 contours (1 data row -> 0 internal row dividers)
    const s2Bom = sheet2.document2D.layers.find((l) => l.name === 'BOM')!;
    expect(s2Bom.operation).toBe('construction');
    expect(s2Bom.strokeHexOverride).toBe('#0D0D0D');
    expect(s2Bom.dxfAciOverride).toBe(7);
    expect(s2Bom.contours).toHaveLength(4 + 5 + 1 + 3); // 13 contours (4 rows incl TOTAL -> 3 internal dividers)

    // Verify inferred Sheet 1 view transform places Datum A accurately relative to 'front' VISIBLE min
    const frontVis = primary.document2D.layers
      .find((l) => l.name === 'VISIBLE')!
      .contours.filter((c) => c.metadata?.['view'] === 'front');
    let frontMinX = Number.POSITIVE_INFINITY;
    let frontMinY = Number.POSITIVE_INFINITY;
    for (const c of frontVis) {
      const cv = c.curves[0]!;
      if (cv.kind === 'line') {
        frontMinX = Math.min(frontMinX, cv.start[0], cv.end[0]);
        frontMinY = Math.min(frontMinY, cv.start[1], cv.end[1]);
      }
    }
    const datumAStem = sheet1.document2D.layers
      .find((l) => l.name === GDT_LAYER_NAME)!
      .contours.find((c) => c.id.startsWith('datum-stem-A:'))!.curves[0]!;
    expect(datumAStem.kind).toBe('line');
    if (datumAStem.kind === 'line') {
      expect(datumAStem.start[0]).toBeCloseTo(frontMinX + 60 * primary.resolvedScale, 3);
      expect(datumAStem.start[1]).toBeLessThan(frontMinY);
    }

    expect(sheet1.svg).toContain('SHEET 1/2');
    expect(sheet2.svg).toContain((80 / 25.4).toFixed(4));
    expect(findForbiddenCncCodeTokens(sheet2.svg)).toEqual([]);

    for (const s of run1.sheets) {
      const dxfAudit = auditDxf(s.dxf);
      expect(dxfAudit.ok, dxfAudit.errors.join('; ')).toBe(true);
      expect(dxfAudit.version).toBe('AC1015');
    }

    // H15-T4 Trap #4: STRICT LightBurn CUT / VISIBLE isolation across BOTH sheets
    const sheet1CutLayers = sheet1.document2D.layers.filter((l) => l.operation === 'cut');
    expect(sheet1CutLayers.map((l) => l.name)).toEqual(['VISIBLE']);
    const primaryVisCount = primary.document2D.layers.find((l) => l.name === 'VISIBLE')!.contours.length;
    expect(sheet1CutLayers[0]!.contours.length).toBe(primaryVisCount);
    for (const name of [GDT_LAYER_NAME, CENTERMARK_LAYER_NAME, HOLE_TABLE_LAYER_NAME]) {
      const lyr = sheet1.document2D.layers.find((l) => l.name === name);
      expect(lyr).toBeDefined();
      expect(lyr!.operation).toBe('construction');
    }
    expect(sheet2.document2D.layers.filter((l) => l.operation === 'cut')).toEqual([]);
  });

  it('handles auto/single/multi-sheet mode triggers (>6 BOM, >4 revisions, compact DRO merge & travel warnings)', () => {
    const { primary, baseOpts } = makeSyntheticPrimary(100, 60, 'ISO-A4');

    // Default sheetMode omitted -> 'auto' -> 1 sheet when no DRO, <=6 BOM, <=4 revs
    const auto1 = composeMultiSheetTechnicalDrawing(primary, { ...baseOpts });
    expect(auto1.sheetCount).toBe(1);
    expect(decodeAscii(auto1.multiPagePdfBytes)).toContain('1 Sheet\\)');
    expect(parsePdf14Metrics(auto1.multiPagePdfBytes).pageCount).toBe(1);

    // Auto with 7 BOM rows (>6) triggers 2 sheets
    const sevenBom: DrawingBomRow[] = Array.from({ length: 7 }, (_, i) => ({
      itemNumber: i + 1,
      partNumber: `P-${String(i + 1)}`,
      description: `Part ${String(i + 1)}`,
      material: 'Steel',
      quantity: 1,
    }));
    const autoBom2 = composeMultiSheetTechnicalDrawing(primary, {
      ...baseOpts,
      titleBlock: { ...baseOpts.titleBlock, author: '' },
      bomRows: sevenBom,
    });
    expect(autoBom2.sheetCount).toBe(2);
    expect(autoBom2.sheets[1]!.svg).toContain('DATE: UNRELEASED');
    expect(autoBom2.sheets[1]!.svg).not.toContain('| BY:');

    // Auto with 5 revisions (>4) triggers 2 sheets
    const fiveRevs: DrawingRevisionRow[] = Array.from({ length: 5 }, (_, i) => ({
      rev: String.fromCharCode(65 + i),
      description: `Rev ${String(i + 1)}`,
      date: '2026-12-07',
      author: 'SJ',
    }));
    const autoRev2 = composeMultiSheetTechnicalDrawing(primary, {
      ...baseOpts,
      bomRows: [],
      revisions: fiveRevs,
    });
    expect(autoRev2.sheetCount).toBe(2);

    // Forced 'single' with enabled DRO merges compact DRO contours into existing HOLE_TABLE layer on Sheet 1
    const dro = buildBridgeportDroTable(
      [{ holeId: 'H1', worldPositionMm: [50, 30], diameterMm: 5.0, depthMm: 10, through: false, callout: 'Drill Ø5.0 mm' }],
      [0, 0, 0],
    );
    const singleWithDro = composeMultiSheetTechnicalDrawing(primary, {
      ...baseOpts,
      sheetMode: 'single',
      droHoleTable: {
        enabled: true,
        datumLabel: 'DATUM A/B ZERO',
        datumOriginMm: dro.datumOriginMm,
        machineClass: dro.machineClass,
        displayUnit: 'mm',
        holes: dro.holes,
        boltCircles: dro.boltCircles,
        travelWarnings: dro.travelWarnings,
      },
    });
    expect(singleWithDro.sheetCount).toBe(1);
    expect(singleWithDro.forbiddenCncTokenCount).toBe(0);
    expect(singleWithDro.sheets[0]!.svg).toContain('BRIDGEPORT SERIES I MANUAL DRO');
    const singleRawPdf = decodeAscii(singleWithDro.multiPagePdfBytes);
    expect(singleRawPdf).toContain('BRIDGEPORT SERIES I MANUAL DRO');
    const htLayers = singleWithDro.sheets[0]!.document2D.layers.filter((l) => l.name === HOLE_TABLE_LAYER_NAME);
    expect(htLayers).toHaveLength(1);
    expect(htLayers[0]!.contours.length).toBeGreaterThan(10); // hole tag + compact DRO table merged cleanly
    // Exact compact DRO box position on ISO-A4 (297x210, m=10 -> x0=16, w=min(200, 277*0.55)=152.35, topY=194)
    const compactDroBoxTop = htLayers[0]!.contours.filter((c) => c.id.startsWith('dro-box:'))[2]!.curves[0]!;
    expect(compactDroBoxTop.kind).toBe('line');
    if (compactDroBoxTop.kind === 'line') {
      expect(compactDroBoxTop.end[0]).toBeCloseTo(16, 4);
      expect(compactDroBoxTop.start[0]).toBeCloseTo(16 + 277 * 0.55, 3);
      expect(compactDroBoxTop.start[1]).toBeCloseTo(194 - 11, 4);
    }
    expect(singleWithDro.sheets[0]!.document2D.layers.filter((l) => l.operation === 'cut')).toHaveLength(1);

    // Forced 'multi-sheet' without DRO -> 2 sheets
    const forced2 = composeMultiSheetTechnicalDrawing(primary, { ...baseOpts, sheetMode: 'multi-sheet' });
    expect(forced2.sheetCount).toBe(2);
    expect(parsePdf14Metrics(forced2.multiPagePdfBytes).pageCount).toBe(2);

    // Oversize DRO triggers Bridgeport 762x305x406 travel warning on Sheet 2
    const oversizeDro = buildBridgeportDroTable(
      [
        {
          holeId: 'H1',
          worldPositionMm: [BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm + 40, 20],
          diameterMm: 8.0,
          depthMm: 12,
          through: true,
          callout: 'Drill Ø8.0 mm THRU',
        },
      ],
      [0, 0, 0],
    );
    const warnPack = composeMultiSheetTechnicalDrawing(primary, {
      ...baseOpts,
      sheetMode: 'auto',
      droHoleTable: {
        enabled: true,
        datumLabel: 'DATUM A/B ZERO',
        datumOriginMm: oversizeDro.datumOriginMm,
        machineClass: oversizeDro.machineClass,
        displayUnit: 'in',
        holes: oversizeDro.holes,
        boltCircles: oversizeDro.boltCircles,
        travelWarnings: oversizeDro.travelWarnings,
      },
    });
    expect(warnPack.sheetCount).toBe(2);
    expect(warnPack.sheets[1]!.svg).toContain('TRAVEL WARNING');
    expect(warnPack.forbiddenCncTokenCount).toBe(0);
  });

  it('composes 3-sheet tiled-1to1 ISO-A4 (297 x 210 mm) pack with all Curve2D kinds, exact 5.0 mm crosshairs & sheet-index grid', () => {
    const bsplineCurve: Curve2D = {
      kind: 'bspline',
      degree: 2,
      poles: [[120, 30], [160, 90], [200, 30]],
      knots: [0, 1],
      multiplicities: [3, 3],
      periodic: false,
    };
    const strapView: DrawingViewInput = {
      id: 'top',
      label: 'TOP',
      kind: 'orthographic',
      rawBoundsModelMm: { min: [0, 0], max: [600, 120] },
      visibleCurves: [
        { kind: 'line', start: [0, 0], end: [600, 0] },
        { kind: 'line', start: [600, 0], end: [600, 120] },
        { kind: 'line', start: [600, 120], end: [0, 120] },
        { kind: 'line', start: [0, 120], end: [0, 0] },
        { kind: 'circle', center: [30, 60], radius: 5 },
        { kind: 'arc', center: [300, 60], radius: 10, startAngle: 0, sweepAngle: Math.PI },
        { kind: 'cubic-bezier', p0: [50, 20], p1: [100, 40], p2: [150, 40], p3: [200, 20] },
        bsplineCurve,
        { kind: 'polyline', points: [[400, 20], [450, 60], [500, 20]], closed: false },
      ],
    };
    const leatherOpts: MultiSheetTechnicalDrawingOptions = {
      precisionProfile: 'leather',
      displayUnit: 'mm',
      sheetFormat: 'ISO-A4',
      orientation: 'landscape',
      scale: 'auto',
      sheetMode: 'tiled-1to1',
      tileOverlapMm: DEFAULT_TILE_OVERLAP_MM,
      titleBlock: {
        title: 'Veg-Tan Belt Strap 600mm',
        partNumber: 'LG1-BELT-600',
        revision: 'A',
        material: 'Horween Bridle 9oz',
      },
    };
    const primary = composeTechnicalDrawingSheet({
      options: leatherOpts,
      views: [strapView],
      dimensions: [],
    });

    const pack1 = composeMultiSheetTechnicalDrawing(primary, leatherOpts);
    const pack2 = composeMultiSheetTechnicalDrawing(primary, leatherOpts);
    expect(sha256(pack1.multiPagePdfBytes)).toBe(sha256(pack2.multiPagePdfBytes));

    // Exact tile grid calculation: printable = 277 x 172 mm, overlap = 10 mm -> stepX = 267, stepY = 162 -> 3x1
    expect(computeTileGridLayout(600, 120, 277, 172, 10)).toEqual({
      nx: 3,
      ny: 1,
      stepXMm: 267,
      stepYMm: 162,
      totalTiles: 3,
    });
    expect(computeTileGridLayout(277, 172, 277, 172)).toEqual({
      nx: 1,
      ny: 1,
      stepXMm: 267,
      stepYMm: 162,
      totalTiles: 1,
    });
    expect(computeTileGridLayout(550, 350, 277, 172, 10)).toEqual({
      nx: 3,
      ny: 3,
      stepXMm: 267,
      stepYMm: 162,
      totalTiles: 9,
    });

    expect(pack1.sheetCount).toBe(3);
    expect(pack1.gdtFrameCount).toBe(0);
    expect(pack1.datumFeatureCount).toBe(0);
    expect(pack1.droHoleCount).toBe(0);
    expect(pack1.boltCircleCount).toBe(0);
    expect(pack1.forbiddenCncTokenCount).toBe(0);

    const rawPdf = decodeAscii(pack1.multiPagePdfBytes);
    expect(rawPdf).toContain('/Title (LG1-BELT-600 - Veg-Tan Belt Strap 600mm \\(1:1 Tiled Pack\\))');
    expect(rawPdf).toContain('/Subject (SJ Cad 1:1 Tiled Pattern Pack \\(3 Sheets\\))');

    const metrics = parsePdf14Metrics(pack1.multiPagePdfBytes);
    expect(metrics.pageCount).toBe(3);
    expect(metrics.xrefValid, metrics.xrefErrors.join('; ')).toBe(true);
    expect(metrics.xrefEntryCount).toBe(12);
    expect(metrics.producer).toBe('SJ Cad 1.8.0');
    for (const mb of metrics.pageMediaBoxesMm) {
      expect(Math.abs(mb.widthMm - 297)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(mb.heightMm - 210)).toBeLessThanOrEqual(1e-9);
    }

    // Tile 1 contains the circle (center 30,60 -> sheet [40, 88], exact radius 5.0 mm!) and bspline, NOT tile 3's polyline!
    const tile1Vis = pack1.sheets[0]!.document2D.layers.find((l) => l.name === 'VISIBLE')!;
    const tile1Circle = tile1Vis.contours.find((c) => c.curves[0]?.kind === 'circle')!.curves[0]!;
    expect(tile1Circle.kind).toBe('circle');
    if (tile1Circle.kind === 'circle') {
      expect(roundVal(tile1Circle.center[0])).toBe(40);
      expect(roundVal(tile1Circle.center[1])).toBe(88);
      expect(roundVal(tile1Circle.radius)).toBe(5);
    }
    expect(tile1Vis.contours.some((c) => c.curves[0]?.kind === 'bspline')).toBe(true);
    expect(tile1Vis.contours.some((c) => c.curves[0]?.kind === 'cubic-bezier')).toBe(true);
    expect(tile1Vis.contours.some((c) => c.curves[0]?.kind === 'polyline')).toBe(false); // clipped out of Tile 1!

    // Tile 2 contains the arc (center 300,60 -> sheet [10 + 300 - 267, 28 + 60] = [43, 88], exact radius 10.0 mm!)
    const tile2Vis = pack1.sheets[1]!.document2D.layers.find((l) => l.name === 'VISIBLE')!;
    const tile2Arc = tile2Vis.contours.find((c) => c.curves[0]?.kind === 'arc')!.curves[0]!;
    expect(tile2Arc.kind).toBe('arc');
    if (tile2Arc.kind === 'arc') {
      expect(roundVal(tile2Arc.center[0])).toBe(43);
      expect(roundVal(tile2Arc.center[1])).toBe(88);
      expect(roundVal(tile2Arc.radius)).toBe(10);
    }
    expect(tile2Vis.contours.some((c) => c.curves[0]?.kind === 'polyline')).toBe(true);

    // Verify exact 5.0 mm registration crosshairs, 1.5 mm target rings, labels & sheet-index grid on all 3 tiles
    for (let i = 0; i < pack1.sheets.length; i += 1) {
      const s = pack1.sheets[i]!;
      expect(s.sheetNumber).toBe(i + 1);
      expect(s.sheetTotal).toBe(3);
      expect(s.sheetTitle).toBe(`Tile R1C${String(i + 1)} (1:1)`);
      expect(s.document2D.name).toBe(`LG1-BELT-600_Tile_R1C${String(i + 1)}`);
      expect(s.svg).toContain(`R1C${String(i + 1)}-BL`);
      expect(s.svg).toContain(`R1C${String(i + 1)}-TR`);
      expect(s.svg).toContain(`OVERLAP 10.0 mm`);
      expect(s.svg).toContain(`SHEET ${String(i + 1)} OF 3`);
      expect(s.svg).toContain('SCALE 1:1');

      const cm = s.document2D.layers.find((l) => l.name === CENTERMARK_LAYER_NAME)!;
      expect(cm.operation).toBe('construction');
      const hArms = cm.contours.filter((c) => c.id.startsWith('tile-xh:'));
      const vArms = cm.contours.filter((c) => c.id.startsWith('tile-xv:'));
      const rings = cm.contours.filter((c) => c.id.startsWith('tile-xr:'));
      expect(hArms).toHaveLength(4);
      expect(vArms).toHaveLength(4);
      expect(rings).toHaveLength(4);
      for (const arm of [...hArms, ...vArms]) {
        const cv = arm.curves[0]!;
        expect(cv.kind).toBe('line');
        if (cv.kind === 'line') {
          expect(Math.abs(dist2D(cv.start, cv.end) - TILE_REGISTRATION_CROSSHAIR_SIZE_MM)).toBeLessThanOrEqual(1e-9);
        }
      }
      for (const ring of rings) {
        const cv = ring.curves[0]!;
        expect(cv.kind).toBe('circle');
        if (cv.kind === 'circle') {
          expect(cv.radius).toBe(1.5);
        }
      }
      // Shared tile corner coordinates: BL=(15,33), BR=(282,33), TL=(15,195), TR=(282,195)
      const rBl = rings[0]!.curves[0]!;
      const rTr = rings[3]!.curves[0]!;
      if (rBl.kind === 'circle' && rTr.kind === 'circle') {
        expect(rBl.center).toEqual([15, 33]);
        expect(rTr.center).toEqual([282, 195]);
      }
      // Sheet-index grid has 3 cells * 4 edges = 12 index lines & exact origin X = 297 - 10 - 3*6 - 4 = 265
      const tbLyr = s.document2D.layers.find((l) => l.name === 'TITLEBLOCK')!;
      const idxLines = tbLyr.contours.filter((c) => c.id.startsWith('t-idx:'));
      expect(idxLines).toHaveLength(12);
      expect(idxLines[0]!.curves[0]).toEqual({ kind: 'line', start: [265, 13], end: [271, 13] });
      // Crosshair label R1C{i+1}-BL exact coordinates [15 + 2.5 + 1.0, 33 - 0.8] = [18.5, 32.2]
      const blLabel = (s.document2D.annotations ?? []).find((a) => a.text === `R1C${String(i + 1)}-BL`)!;
      expect(blLabel.position).toEqual([18.5, 32.2]);
      expect(blLabel.heightMm).toBe(1.7);
    }

    // Verify 2x2 tiled pack exercises BOTH X and Y tile clipping, closed polyline flag & active cell highlight
    const panel2x2View: DrawingViewInput = {
      id: 'top',
      label: 'TOP',
      kind: 'orthographic',
      rawBoundsModelMm: { min: [0, 0], max: [400, 260] },
      visibleCurves: [
        { kind: 'polyline', points: [[10, 10], [80, 10], [80, 60], [10, 60]], closed: true },
        { kind: 'polyline', points: [[320, 200], [380, 200], [380, 250]], closed: false },
      ],
    };
    const primary2x2 = composeTechnicalDrawingSheet({
      options: leatherOpts,
      views: [panel2x2View],
      dimensions: [],
    });
    const pack2x2 = composeMultiSheetTechnicalDrawing(primary2x2, leatherOpts);
    expect(pack2x2.sheetCount).toBe(4); // 2x2 grid
    // Bottom-left tile (R1C1) has the closed polyline ONLY; top-right tile (R2C2) has the open polyline ONLY
    const t00Vis = pack2x2.sheets[0]!.document2D.layers.find((l) => l.name === 'VISIBLE')!;
    expect(t00Vis.contours).toHaveLength(1);
    expect(t00Vis.contours[0]!.closed).toBe(true);
    const t11Vis = pack2x2.sheets[3]!.document2D.layers.find((l) => l.name === 'VISIBLE')!;
    expect(t11Vis.contours).toHaveLength(1);
    expect(t11Vis.contours[0]!.closed).toBe(false);
    // Verify active highlight fill polygon shifts across the 4 pages of the 2x2 PDF
    const raw2x2 = decodeAscii(pack2x2.multiPagePdfBytes);
    expect(raw2x2).toContain('0.0800 0.2500 0.5500 rg');
    const fillMatches = raw2x2.match(/h f\n/g) ?? [];
    expect(fillMatches).toHaveLength(4); // exactly 1 highlighted cell per tile!

    // Empty-visible tiled fallback produces 1 sheet cleanly
    const emptyPrimary = composeTechnicalDrawingSheet({
      options: leatherOpts,
      views: [],
      dimensions: [],
    });
    const emptyTiled = composeMultiSheetTechnicalDrawing(emptyPrimary, { ...leatherOpts, tileOverlapMm: undefined });
    expect(emptyTiled.sheetCount).toBe(1);

    // Negative controls
    expect(() =>
      composeMultiSheetTechnicalDrawing(primary, { ...leatherOpts, sheetMode: 'invalid' as never }),
    ).toThrow(/Unsupported multi-sheet/);
    expect(() => computeTileGridLayout(0, 100, 277, 172, 10)).toThrow(RangeError);
    expect(() => computeTileGridLayout(100, 0, 277, 172, 10)).toThrow(RangeError);
    expect(() => computeTileGridLayout(100, 100, 0, 172, 10)).toThrow(RangeError);
    expect(() => computeTileGridLayout(100, 100, 277, 0, 10)).toThrow(RangeError);
    expect(() => computeTileGridLayout(100, 100, 277, 172, -1)).toThrow(RangeError);
    expect(() => computeTileGridLayout(100, 100, 200, 150, 150)).toThrow(/strictly less/);
    expect(() => computeTileGridLayout(100, 100, 150, 200, 150)).toThrow(/strictly less/);
  });

  it('uses analytic circle bounds (<= 1e-9 mm, zero polygonization drift) for circular view transforms and tiled-1to1 circular patterns', () => {
    // Circular Ø40 mm horology dial [0..40] x [0..40] centered at (20, 20) with Ø4.0 mm center bore
    const discView: DrawingViewInput = {
      id: 'top',
      label: 'TOP',
      kind: 'orthographic',
      rawBoundsModelMm: { min: [0, 0], max: [40, 40] },
      visibleCurves: [
        { kind: 'circle', center: [20, 20], radius: 20 },
        { kind: 'circle', center: [20, 20], radius: 2 },
      ],
    };
    const discOpts: MultiSheetTechnicalDrawingOptions = {
      precisionProfile: 'horology',
      displayUnit: 'mm',
      sheetFormat: 'ISO-A4',
      orientation: 'landscape',
      scale: 'auto',
      titleBlock: { title: 'Circular Dial', partNumber: 'HG-DIAL-40', revision: 'A', material: 'Brass' },
      datums: [{ id: 'dA', label: 'A', viewId: 'top', anchorModelMm: [20, 0], stemDirection: [0, -1] }],
      featureControlFrames: [
        {
          id: 'fcf-dial-conc',
          viewId: 'top',
          characteristic: 'concentricity',
          toleranceMm: 0.002,
          diameterZone: true,
          datums: [{ label: 'A' }],
          anchorModelMm: [20, 20],
        },
      ],
      droHoleTable: {
        enabled: true,
        datumLabel: 'DATUM A ZERO',
        datumOriginMm: [0, 0, 0],
        machineClass: 'Bridgeport Series I',
        displayUnit: 'mm',
        holes: buildBridgeportDroTable(
          [{ holeId: 'H1', worldPositionMm: [20, 20], diameterMm: 4.0, depthMm: 2.0, through: true, callout: 'Ream Ø4.0000 mm THRU' }],
          [0, 0, 0],
        ).holes,
        tagViewId: 'top',
      },
    };
    const discPrimary = composeTechnicalDrawingSheet({ options: discOpts, views: [discView], dimensions: [] });
    // Omit explicit viewTransforms so inferViewTransformsFromPrimary runs on pure circular VISIBLE curves!
    const discPack = composeMultiSheetTechnicalDrawing(discPrimary, discOpts);
    const s1 = discPack.sheets[0]!;
    const visBore = s1.document2D.layers
      .find((l) => l.name === 'VISIBLE')!
      .contours.flatMap((c) => c.curves)
      .find(
        (cv): cv is Extract<Curve2D, { readonly kind: 'circle' }> =>
          cv.kind === 'circle' && Math.abs(cv.radius - 2 * discPrimary.resolvedScale) < 1e-6,
      )!;
    expect(visBore).toBeDefined();
    const cmArm = s1.document2D.layers
      .find((l) => l.name === CENTERMARK_LAYER_NAME)!
      .contours.find((c) => c.id.startsWith('hole-cm-H1:'))!.curves[0]!;
    expect(cmArm.kind).toBe('line');
    if (cmArm.kind === 'line') {
      const cmCenter = [0.5 * (cmArm.start[0] + cmArm.end[0]), 0.5 * (cmArm.start[1] + cmArm.end[1])] as const;
      expect(dist2D(cmCenter, visBore.center)).toBeLessThanOrEqual(1e-9);
    }
    const ldr = s1.document2D.layers
      .find((l) => l.name === GDT_LAYER_NAME)!
      .contours.find((c) => c.id.startsWith('fcf-ldr-fcf-dial-conc:'))!.curves[0]!;
    expect(ldr.kind).toBe('line');
    if (ldr.kind === 'line') {
      expect(dist2D(ldr.start, visBore.center)).toBeLessThanOrEqual(1e-9);
    }

    // Tiled-1to1 circular Ø320 mm disc uses exact analytic circle bounds (min=[0,0], max=[320,320] -> 2x2 tiles!)
    const bigDiscView: DrawingViewInput = {
      id: 'top',
      label: 'TOP',
      kind: 'orthographic',
      rawBoundsModelMm: { min: [0, 0], max: [320, 320] },
      visibleCurves: [{ kind: 'circle', center: [160, 160], radius: 160 }],
    };
    const bigDiscPrimary = composeTechnicalDrawingSheet({ options: discOpts, views: [bigDiscView], dimensions: [] });
    const bigDiscPack = composeMultiSheetTechnicalDrawing(bigDiscPrimary, {
      ...discOpts,
      sheetMode: 'tiled-1to1',
      tileOverlapMm: 10,
    });
    expect(bigDiscPack.sheetCount).toBe(4); // 320x320 on 277x172 printable -> 2x2
    // On Tile R1C1, circle min=(0,0) shifts to exact (margin=10, margin+footer=28) -> center=(170, 188) <= 1e-9 mm!
    const tile0Circle = bigDiscPack.sheets[0]!.document2D.layers
      .find((l) => l.name === 'VISIBLE')!
      .contours[0]!.curves[0]!;
    expect(tile0Circle.kind).toBe('circle');
    if (tile0Circle.kind === 'circle') {
      expect(dist2D(tile0Circle.center, [170, 188])).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(tile0Circle.radius - 160)).toBeLessThanOrEqual(1e-9);
    }
  });
});
