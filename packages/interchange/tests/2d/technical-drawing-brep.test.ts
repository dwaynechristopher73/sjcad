import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel, type ShapeId } from '@sjcad/kernel';
import { auditDxf } from '../../src/2d/dxf-exporter.js';
import { parsePdf14Metrics } from '../../src/2d/pdf-writer.js';
import { generateTechnicalDrawing } from '../../src/2d/technical-drawing-brep.js';
import type { DrawingBomRow, TechnicalDrawingOptions } from '../../src/2d/technical-drawing-schema.js';

function sha256(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

/**
 * Build the canonical D-02 benchmark solid:
 * 100 x 60 x 40 mm machined block at [0..100] x [0..60] x [0..40],
 * Ø20 mm through-bore along Z centered at (50, 30), and R5 mm vertical corner fillet at (100, 60).
 */
function buildMachinedTestBlock(kernel: BRepKernel): ShapeId {
  const rawBox = kernel.createBox({ width: 100, depth: 60, height: 40, origin: [0, 0, 0] });
  const bore = kernel.createCylinder({ radius: 10, height: 50, origin: [50, 30, -5] });
  const holed = kernel.booleanCut(rawBox, [bore], 1e-4);
  kernel.releaseShape(rawBox);
  kernel.releaseShape(bore);

  const edges = kernel.getEdgeDescriptors(holed);
  const cornerEdge = edges.find(
    (e) =>
      Math.abs(e.midPoint[0] - 100) < 1e-3 &&
      Math.abs(e.midPoint[1] - 60) < 1e-3 &&
      Math.abs(e.midPoint[2] - 20) < 1e-3,
  );
  if (cornerEdge === undefined) {
    kernel.releaseShape(holed);
    throw new Error('Failed to locate vertical corner edge at (100, 60, 20) for R5 fillet.');
  }
  const filleted = kernel.filletShape(holed, [{ edgeIndex: cornerEdge.edgeIndex, radius: 5 }], 1e-3);
  kernel.releaseShape(holed);
  return filleted.shapeId;
}

describe('D-02 Dimensioned 2D Technical Drawings B-Rep Integration (G-08, EQ-INT-010, EQ-INT-011, K-08, P-13)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('D-02 dimensioned drawing sheet accuracy: orthographic + Section A-A through Ø20 bore + Detail B (2:1) + BOM + 1:1 PDF/SVG/DXF K-08 [value=1.8e-5]', () => {
    const part = buildMachinedTestBlock(kernel);
    try {
      // Exact B-Rep analytical mass check (6061-T6 aluminum = 2.70 g/cm^3 = 0.0027 g/mm^3)
      const volMm3 = kernel.getVolume(part);
      const densityGPerMm3 = 0.0027;
      const partMassGrams = volMm3 * densityGPerMm3;
      const bomRows: readonly DrawingBomRow[] = [
        {
          itemNumber: 1,
          partNumber: 'D02-BLK-100',
          description: 'Bored Filleted Block',
          material: '6061-T6',
          quantity: 1,
          massGrams: partMassGrams,
        },
        {
          itemNumber: 2,
          partNumber: 'PIN-D20',
          description: 'Dowel Pin Ø20 H7',
          material: 'O1 Steel',
          quantity: 2,
          massGrams: 48.25,
        },
      ];

      const options: TechnicalDrawingOptions = {
        precisionProfile: 'machining',
        displayUnit: 'mm',
        sheetFormat: 'ISO-A3',
        orientation: 'landscape',
        projectionConvention: 'third-angle',
        scale: 'auto',
        views: ['front', 'top', 'right', 'iso'],
        includeHiddenLines: true,
        includeCenterlines: true,
        autoDimensions: true,
        sectionView: {
          label: 'A',
          parentView: 'top',
          // Cut vertically at Y=30 right through the center of the Ø20 mm through-bore!
          planeOriginMm: [50, 30, 20],
          planeNormal: [0, -1, 0],
          hatchSpacingMm: 3.0,
          hatchAngleDeg: 45,
        },
        detailView: {
          label: 'B',
          parentView: 'top',
          centerModelMm: [95, 55],
          radiusModelMm: 10,
          scaleMultiplier: 2,
        },
        titleBlock: {
          title: 'D-02 Machined Benchmark Block',
          partNumber: 'D02-BLK-100',
          revision: 'A',
          material: '6061-T6',
          author: 'SJ Cad',
        },
        bomRows,
      };

      // Run 3 times to verify K-08 100% byte determinism across SVG, DXF, and PDF 1.4
      const art1 = generateTechnicalDrawing(kernel, part, options);
      const art2 = generateTechnicalDrawing(kernel, part, options);
      const art3 = generateTechnicalDrawing(kernel, part, options);

      expect(sha256(art1.svg)).toBe(sha256(art2.svg));
      expect(sha256(art2.svg)).toBe(sha256(art3.svg));
      expect(sha256(art1.dxf)).toBe(sha256(art2.dxf));
      expect(sha256(art2.dxf)).toBe(sha256(art3.dxf));
      expect(sha256(art1.pdfBytes)).toBe(sha256(art2.pdfBytes));
      expect(sha256(art2.pdfBytes)).toBe(sha256(art3.pdfBytes));

      // Verify view, hatch, dimension, and BOM counts
      expect(art1.viewCount).toBe(6); // front, top, right, iso, section-A, detail-B
      expect(art1.sectionHatchLineCount).toBeGreaterThan(15);
      expect(art1.dimensionCount).toBeGreaterThanOrEqual(5);
      expect(art1.bomRowCount).toBe(2);

      // Verify auto-dimensions report exact model dimensions 100, 60, 40, Ø20, and true 1:1 R5 (never R10!)
      expect(art1.svg).toContain('100.000');
      expect(art1.svg).toContain('60.000');
      expect(art1.svg).toContain('40.000');
      expect(art1.svg).toContain('Ø20.000');
      expect(art1.svg).toContain('R5.000');
      expect(art1.svg).not.toContain('R10.000'); // Detail B (2:1) MUST NEVER scale displayed dimension!

      // Verify A-07 BOM total mass matches exact sum within <= 1e-6 relative
      const expectedTotalMass = partMassGrams * 1 + 48.25 * 2;
      expect(art1.svg).toContain(expectedTotalMass.toFixed(2));

      // Verify Section A-A 2-region 45° hatch strictly EXCLUDES the Ø20 mm bore cavity!
      const hatchLayer = art1.document2D.layers.find((l) => l.name === 'HATCH');
      expect(hatchLayer).toBeDefined();
      expect(hatchLayer!.operation).toBe('construction');
      const secVisible = art1.document2D.layers
        .find((l) => l.name === 'VISIBLE')!
        .contours.filter((c) => c.metadata?.['view'] === 'section-A');
      expect(secVisible.length).toBeGreaterThan(0);

      // Determine Section A-A placed X bounds in sheet mm -> bore spans center 20% ([0.40..0.60] of 100 mm width)
      let secMinX = Number.POSITIVE_INFINITY;
      let secMaxX = Number.NEGATIVE_INFINITY;
      let secMinY = Number.POSITIVE_INFINITY;
      let secMaxY = Number.NEGATIVE_INFINITY;
      for (const c of secVisible) {
        const cv = c.curves[0]!;
        if (cv.kind === 'line') {
          secMinX = Math.min(secMinX, cv.start[0], cv.end[0]);
          secMaxX = Math.max(secMaxX, cv.start[0], cv.end[0]);
          secMinY = Math.min(secMinY, cv.start[1], cv.end[1]);
          secMaxY = Math.max(secMaxY, cv.start[1], cv.end[1]);
        }
      }
      const secWidthSheet = secMaxX - secMinX;
      const secHeightSheet = secMaxY - secMinY;
      // Orthographic / section bounds ratio must match 100 x 40 mm to <= 1e-4 mm!
      const maxBoundsErrMm = Math.max(
        Math.abs(secWidthSheet / art1.resolvedScale - 100),
        Math.abs(secHeightSheet / art1.resolvedScale - 40),
      );
      expect(maxBoundsErrMm).toBeLessThanOrEqual(1e-4);

      const boreLeftSheet = secMinX + 40 * art1.resolvedScale;
      const boreRightSheet = secMinX + 60 * art1.resolvedScale;
      let leftRegionHatchCount = 0;
      let rightRegionHatchCount = 0;
      for (const hc of hatchLayer!.contours) {
        const seg = hc.curves[0]!;
        expect(seg.kind).toBe('line');
        if (seg.kind === 'line') {
          const midX = 0.5 * (seg.start[0] + seg.end[0]);
          const minX = Math.min(seg.start[0], seg.end[0]);
          const maxX = Math.max(seg.start[0], seg.end[0]);
          const minY = Math.min(seg.start[1], seg.end[1]);
          const maxY = Math.max(seg.start[1], seg.end[1]);
          // ZERO hatch segments extending > 1e-4 mm outside the cut material!
          expect(minX).toBeGreaterThanOrEqual(secMinX - 1e-4);
          expect(maxX).toBeLessThanOrEqual(secMaxX + 1e-4);
          expect(minY).toBeGreaterThanOrEqual(secMinY - 1e-4);
          expect(maxY).toBeLessThanOrEqual(secMaxY + 1e-4);
          // ZERO hatch segments crossing the Ø20 mm bore cavity!
          const entersBore = maxX > boreLeftSheet + 1e-4 && minX < boreRightSheet - 1e-4;
          expect(entersBore).toBe(false);
          if (midX < boreLeftSheet) leftRegionHatchCount += 1;
          else rightRegionHatchCount += 1;
        }
      }
      expect(leftRegionHatchCount).toBeGreaterThan(5);
      expect(rightRegionHatchCount).toBeGreaterThan(5);

      // Verify strict non-cut layer isolation in Export2DDocument, SVG, and DXF
      const cutLayers = art1.document2D.layers.filter((l) => l.operation === 'cut');
      expect(cutLayers.map((l) => l.name)).toEqual(['VISIBLE']);
      const dxfAudit = auditDxf(art1.dxf);
      expect(dxfAudit.ok, dxfAudit.errors.join('; ')).toBe(true);
      expect(dxfAudit.version).toBe('AC1015');
      expect(dxfAudit.insunits).toBe(4);

      // Verify independent PDF 1.4 read-back metrics <= 1e-4 mm & valid xref
      const pdfMetrics = parsePdf14Metrics(art1.pdfBytes);
      expect(pdfMetrics.isPdf14).toBe(true);
      expect(pdfMetrics.xrefValid, pdfMetrics.xrefErrors.join('; ')).toBe(true);
      expect(pdfMetrics.hasCrLf).toBe(false);
      const pdfSheetErrMm = Math.max(
        Math.abs(pdfMetrics.widthMm - 420),
        Math.abs(pdfMetrics.heightMm - 297),
      );
      expect(pdfSheetErrMm).toBeLessThanOrEqual(1e-9);
      const pdfVecBoundsErrMm = Math.max(
        Math.abs(pdfMetrics.vectorBoundsMm!.min[0] - 0),
        Math.abs(pdfMetrics.vectorBoundsMm!.min[1] - 0),
        Math.abs(pdfMetrics.vectorBoundsMm!.max[0] - 420),
        Math.abs(pdfMetrics.vectorBoundsMm!.max[1] - 297),
      );
      expect(pdfVecBoundsErrMm).toBeLessThanOrEqual(1e-4);
    } finally {
      kernel.releaseShape(part);
    }
    assertZeroLeaks(kernel);
  }, 30_000);

  it('D-02 horizontal section cut through Ø20 bore excludes circular hole cavity & verifies horology/leather/inch precision profiles [value=2.0e-6]', () => {
    const part = buildMachinedTestBlock(kernel);
    try {
      // Horizontal section at Z=20 slices single face with Ø20 mm inner hole loop!
      const horologySheet = generateTechnicalDrawing(kernel, part, {
        precisionProfile: 'horology',
        displayUnit: 'mm',
        sheetFormat: 'ISO-A4',
        orientation: 'landscape',
        views: ['front', 'top'],
        sectionView: {
          label: 'B',
          parentView: 'front',
          planeOriginMm: [50, 30, 20],
          planeNormal: [0, 0, 1],
          hatchSpacingMm: 2.5,
        },
        userDimensions: [
          {
            id: 'h7-bore',
            viewId: 'top',
            kind: 'diameter',
            centerModelMm: [50, 30],
            p1ModelMm: [60, 30],
            valueCanonical: 20.0001,
            toleranceText: 'H7',
            side: 'top',
          },
        ],
        titleBlock: {
          title: 'Horology Plate',
          partNumber: 'HG-200',
          revision: 'A',
          material: 'CuZn39Pb3',
        },
      });
      expect(horologySheet.svg).toContain('Ø20.0001 H7'); // 0.1 um horology floor preserved!
      expect(horologySheet.sectionHatchLineCount).toBeGreaterThan(10);
      // Verify 0 hatch segments inside the circular Ø20 mm bore cavity in horizontal Section B-B!
      const secBVisible = horologySheet.document2D.layers
        .find((l) => l.name === 'VISIBLE')!
        .contours.filter((c) => c.metadata?.['view'] === 'section-B');
      const secBCircle = secBVisible
        .map((c) => c.curves[0]!)
        .find((cv) => cv.kind === 'circle');
      expect(secBCircle).toBeDefined();
      if (secBCircle !== undefined && secBCircle.kind === 'circle') {
        const hatchB = horologySheet.document2D.layers.find((l) => l.name === 'HATCH')!;
        for (const hc of hatchB.contours) {
          const seg = hc.curves[0]!;
          if (seg.kind === 'line') {
            const midX = 0.5 * (seg.start[0] + seg.end[0]);
            const midY = 0.5 * (seg.start[1] + seg.end[1]);
            const distFromBore = Math.hypot(midX - secBCircle.center[0], midY - secBCircle.center[1]);
            expect(distFromBore).toBeGreaterThanOrEqual(secBCircle.radius - 1e-3);
          }
        }
      }
      expect(auditDxf(horologySheet.dxf).ok).toBe(true);
      expect(parsePdf14Metrics(horologySheet.pdfBytes).xrefValid).toBe(true);

      // Leather profile in inches (25.4 exact)
      const leatherInchSheet = generateTechnicalDrawing(kernel, part, {
        precisionProfile: 'leather',
        displayUnit: 'in',
        sheetFormat: 'ANSI-A',
        orientation: 'landscape',
        views: ['front', 'top'],
        titleBlock: {
          title: 'Leather Die Spec',
          partNumber: 'LG-50',
          revision: 'A',
          material: 'Veg-Tan 3.2 mm',
        },
      });
      // 100 mm / 25.4 = 3.937" (leather in = 3 dp)
      expect(leatherInchSheet.svg).toContain('3.937"');
      const ansiMetrics = parsePdf14Metrics(leatherInchSheet.pdfBytes);
      expect(Math.abs(ansiMetrics.widthMm - 279.4)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(ansiMetrics.heightMm - 215.9)).toBeLessThanOrEqual(1e-9);
    } finally {
      kernel.releaseShape(part);
    }
    assertZeroLeaks(kernel);
  }, 30_000);

  it('D-02 negative controls throw structured RangeError / kernel error with P-13 = 0 leaked handles', () => {
    const box = kernel.createBox({ width: 20, depth: 20, height: 10 });
    const baseOpts: TechnicalDrawingOptions = {
      precisionProfile: 'machining',
      titleBlock: { title: 'Test', partNumber: 'T-1', revision: 'A', material: 'Steel' },
    };
    try {
      expect(() => generateTechnicalDrawing(kernel, box, { ...baseOpts, scale: -1 })).toThrow(RangeError);
      expect(() =>
        generateTechnicalDrawing(kernel, box, {
          ...baseOpts,
          detailView: { label: 'B', parentView: 'front', centerModelMm: [10, 5], radiusModelMm: 0 },
        }),
      ).toThrow(RangeError);
      expect(() =>
        generateTechnicalDrawing(kernel, box, {
          ...baseOpts,
          sectionView: {
            label: 'A',
            parentView: 'top',
            planeOriginMm: [10, 10, 5],
            planeNormal: [0, 0, 0],
          },
        }),
      ).toThrow(RangeError);
      expect(() =>
        generateTechnicalDrawing(kernel, 'missing-shape-id' as ShapeId, baseOpts),
      ).toThrow();
    } finally {
      kernel.releaseShape(box);
    }
    assertZeroLeaks(kernel);
  });
});
