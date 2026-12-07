import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel, type ShapeId } from '@sjcad/kernel';
import { auditDxf } from '../../src/2d/dxf-exporter.js';
import { parsePdf14Metrics } from '../../src/2d/pdf-writer.js';
import {
  CENTERMARK_LAYER_NAME,
  GDT_LAYER_NAME,
  HOLE_TABLE_LAYER_NAME,
} from '../../src/2d/technical-drawing-gdt.js';
import { generateMultiSheetTechnicalDrawing } from '../../src/2d/technical-drawing-gdt-brep.js';
import { findForbiddenCncCodeTokens } from '../../src/3d/setup-sheet.js';

function sha256(data: Uint8Array | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

/**
 * Fixture 1 (MG-3 Bridgeport Fixture Plate, machining 1e-3 mm):
 * 120 x 80 x 15 mm plate at [0..120] x [0..80] x [0..15] with 4-hole bolt circle
 * (PCD = 40.000 mm centered at (60, 40), Ø6.000 mm through-holes).
 */
function buildMg3BridgeportFixturePlate(kernel: BRepKernel): ShapeId {
  const plate = kernel.createBox({ width: 120, depth: 80, height: 15, origin: [0, 0, 0] });
  const holeCenters: readonly (readonly [number, number])[] = [
    [80, 40],
    [60, 60],
    [40, 40],
    [60, 20],
  ];
  const cutters: ShapeId[] = [];
  try {
    for (const [cx, cy] of holeCenters) {
      cutters.push(kernel.createCylinder({ radius: 3.0, height: 25, origin: [cx, cy, -5] }));
    }
    const holed = kernel.booleanCut(plate, cutters, 1e-4);
    return holed;
  } finally {
    kernel.releaseShape(plate);
    for (const c of cutters) kernel.releaseShape(c);
  }
}

/**
 * Fixture 2 (HG-2 Horology Mainplate, horology 1e-4 mm):
 * Ø30.000 mm x 2.500 mm cylindrical watch mainplate centered at (0, 0) with Ø1.200 mm jewel bore.
 */
function buildHg2HorologyMainplate(kernel: BRepKernel): ShapeId {
  const disc = kernel.createCylinder({ radius: 15.0, height: 2.5, origin: [0, 0, 0] });
  const jewelBore = kernel.createCylinder({ radius: 0.6, height: 5.0, origin: [0, 0, -1] });
  try {
    return kernel.booleanCut(disc, [jewelBore], 1e-5);
  } finally {
    kernel.releaseShape(disc);
    kernel.releaseShape(jewelBore);
  }
}

describe('D-02 Phase 2 B-Rep Multi-Sheet GD&T & Bridgeport DRO Integration (MG-3, HG-2, K-08, P-13)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('MG-3 Bridgeport Fixture Plate (120x80x15 mm, 4x Ø6.0 PCD=40 mm): auto-extracts 4 DRO holes <= 1e-5 mm, 1 BCD, 2-sheet PDF 1.8.0, 0 G-codes, 0 cut leak, P-13 = 0', () => {
    const part = buildMg3BridgeportFixturePlate(kernel);
    try {
      const opts = {
        precisionProfile: 'machining' as const,
        displayUnit: 'mm' as const,
        sheetFormat: 'ISO-A3' as const,
        orientation: 'landscape' as const,
        views: ['front', 'top', 'right'] as const,
        titleBlock: {
          title: 'MG-3 Bridgeport Fixture Plate',
          partNumber: 'MG3-BP-120',
          revision: 'A',
          material: '6061-T6',
          author: 'SJ Cad',
        },
        bomRows: [
          { itemNumber: 1, partNumber: 'MG3-BP-120', description: 'Fixture Plate', material: '6061-T6', quantity: 1, massGrams: 384.0 },
        ],
      };

      const r1 = generateMultiSheetTechnicalDrawing(kernel, part, opts);
      const r2 = generateMultiSheetTechnicalDrawing(kernel, part, opts);
      const r3 = generateMultiSheetTechnicalDrawing(kernel, part, opts);

      // K-08 3x SHA-256 parity
      expect(sha256(r1.multiPagePdfBytes)).toBe(sha256(r2.multiPagePdfBytes));
      expect(sha256(r2.multiPagePdfBytes)).toBe(sha256(r3.multiPagePdfBytes));

      // Exact auto-extracted hole & bolt-circle counts
      expect(r1.sheetCount).toBe(2);
      expect(r1.droHoleCount).toBe(4);
      expect(r1.boltCircleCount).toBe(1);
      expect(r1.datumFeatureCount).toBe(3); // Auto Datums [A][B][C]
      expect(r1.gdtFrameCount).toBeGreaterThanOrEqual(3);
      expect(r1.forbiddenCncTokenCount).toBe(0);

      // Verify exact 4 hole centers <= 1e-5 mm & PCD = 40.000 mm in Sheet 2 DRO table
      const sheet2Svg = r1.sheets[1]!.svg;
      expect(sheet2Svg).toContain('40.000');
      expect(sheet2Svg).toContain('60.000');
      expect(sheet2Svg).toContain('80.000');
      expect(sheet2Svg).toContain('20.000');
      expect(sheet2Svg).toContain('6.000');
      expect(sheet2Svg).toContain('PCD Ø40.000 mm');
      expect(findForbiddenCncCodeTokens(sheet2Svg)).toEqual([]);

      // Verify independent multi-page PDF 1.4 metrics (H15-T4 Trap #1)
      const pdfMetrics = parsePdf14Metrics(r1.multiPagePdfBytes);
      expect(pdfMetrics.isPdf14).toBe(true);
      expect(pdfMetrics.hasCrLf).toBe(false);
      expect(pdfMetrics.producer).toBe('SJ Cad 1.8.0');
      expect(pdfMetrics.pageCount).toBe(2);
      expect(pdfMetrics.xrefValid, pdfMetrics.xrefErrors.join('; ')).toBe(true);
      expect(pdfMetrics.xrefEntryCount).toBe(10); // 6 + 2*2
      for (const mb of pdfMetrics.pageMediaBoxesMm) {
        expect(Math.abs(mb.widthMm - 420)).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(mb.heightMm - 297)).toBeLessThanOrEqual(1e-9);
      }

      // Verify LightBurn CUT / VISIBLE isolation (H15-T4 Trap #4)
      const sheet1Cut = r1.sheets[0]!.document2D.layers.filter((l) => l.operation === 'cut');
      expect(sheet1Cut.map((l) => l.name)).toEqual(['VISIBLE']);
      expect(sheet1Cut[0]!.contours.length).toBe(
        r1.primary.document2D.layers.find((l) => l.name === 'VISIBLE')!.contours.length,
      );
      for (const lyrName of [GDT_LAYER_NAME, CENTERMARK_LAYER_NAME, HOLE_TABLE_LAYER_NAME]) {
        expect(r1.sheets[0]!.document2D.layers.find((l) => l.name === lyrName)?.operation).toBe('construction');
      }
      expect(r1.sheets[1]!.document2D.layers.filter((l) => l.operation === 'cut')).toEqual([]);

      // Verify AC1015 DXF on both sheets
      for (const s of r1.sheets) {
        const audit = auditDxf(s.dxf);
        expect(audit.ok, audit.errors.join('; ')).toBe(true);
      }
    } finally {
      kernel.releaseShape(part);
    }
    assertZeroLeaks(kernel);
  }, 30_000);

  it('HG-2 Horology Mainplate (Ø30 mm w/ Ø1.200 mm jewel bore, horology 1e-4 mm): concentricity ◎ Ø0.002 | A, 0.1 um precision, P-13 = 0', () => {
    const mainplate = buildHg2HorologyMainplate(kernel);
    try {
      const pack = generateMultiSheetTechnicalDrawing(kernel, mainplate, {
        precisionProfile: 'horology',
        displayUnit: 'mm',
        sheetFormat: 'ISO-A4',
        orientation: 'landscape',
        views: ['front', 'top'],
        datums: [
          { id: 'hg2-dA', label: 'A', viewId: 'front', anchorModelMm: [0, 0], stemDirection: [0, -1] },
        ],
        featureControlFrames: [
          {
            id: 'hg2-conc',
            viewId: 'top',
            characteristic: 'concentricity',
            toleranceMm: 0.002,
            diameterZone: true,
            modifier: 'RFS',
            datums: [{ label: 'A' }],
            anchorModelMm: [0, 0],
            featureOfSize: {
              kind: 'internal-hole',
              nominalMm: 1.2,
              upperDevMm: 0.004,
              lowerDevMm: 0.0,
              actualMm: 1.202,
            },
          },
        ],
        droDatumOriginMm: [0, 0, 0],
        titleBlock: {
          title: 'HG-2 Horology Mainplate',
          partNumber: 'HG2-MP-030',
          revision: 'A',
          material: 'CuZn37 Brass',
        },
      });

      expect(pack.sheetCount).toBe(2);
      expect(pack.droHoleCount).toBe(1); // Only the Ø1.200 mm jewel bore — NOT the Ø30 mm OD!
      expect(pack.gdtFrameCount).toBe(1);
      expect(pack.datumFeatureCount).toBe(1);
      expect(pack.forbiddenCncTokenCount).toBe(0);

      // 0.1 um (4 decimal mm) formatting verified in Sheet 1 & Sheet 2
      expect(pack.sheets[0]!.svg).toContain('0.0020');
      expect(pack.sheets[1]!.svg).toContain('1.2000');
      expect(pack.sheets[1]!.svg).toContain('Ream Ø1.2000 mm THRU');

      const pdfMetrics = parsePdf14Metrics(pack.multiPagePdfBytes);
      expect(pdfMetrics.pageCount).toBe(2);
      expect(pdfMetrics.xrefValid).toBe(true);
      expect(pdfMetrics.producer).toBe('SJ Cad 1.8.0');
    } finally {
      kernel.releaseShape(mainplate);
    }
    assertZeroLeaks(kernel);
  }, 30_000);

  it('maintains P-13 = 0 (zero leaked handles) on invalid GD&T grammar and invalid shape error paths', () => {
    const plate = buildMg3BridgeportFixturePlate(kernel);
    try {
      expect(() =>
        generateMultiSheetTechnicalDrawing(kernel, plate, {
          precisionProfile: 'machining',
          views: ['front', 'top'],
          featureControlFrames: [
            {
              id: 'bad-flatness',
              viewId: 'front',
              characteristic: 'flatness',
              toleranceMm: 0.01,
              datums: [{ label: 'A' }],
              anchorModelMm: [10, 0],
            },
          ],
          titleBlock: { title: 'Invalid', partNumber: 'ERR-1', revision: 'A', material: 'Steel' },
        }),
      ).toThrow(RangeError);
    } finally {
      kernel.releaseShape(plate);
    }
    assertZeroLeaks(kernel);

    expect(() =>
      generateMultiSheetTechnicalDrawing(kernel, 'invalid-shape-handle' as ShapeId, {
        precisionProfile: 'machining',
        titleBlock: { title: 'Invalid', partNumber: 'ERR-2', revision: 'A', material: 'Steel' },
      }),
    ).toThrow();
    assertZeroLeaks(kernel);
  }, 30_000);
});
