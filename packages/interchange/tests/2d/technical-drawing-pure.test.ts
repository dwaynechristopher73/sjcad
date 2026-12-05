import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '@sjcad/kernel';
import { auditDxf } from '../../src/2d/dxf-exporter.js';
import { dist2D, type Curve2D, type Export2DDocument } from '../../src/2d/export-2d-ir.js';
import { parsePdf14Metrics } from '../../src/2d/pdf-writer.js';
import type { Polygon2D } from '../../src/2d/polygon-kernel.js';
import {
  clipCurvesToDetailCircle,
  composeTechnicalDrawingSheet,
  generateSectionHatchLines,
  packDimensionLanes,
  resolveAutoDrawingScale,
  type DrawingViewInput,
} from '../../src/2d/technical-drawing-layout.js';
import {
  DEFAULT_DRAWING_DATE_ISO,
  DRAWING_MM_PER_INCH,
  ISO_5455_SCALES,
  formatDrawingDimensionValue,
  formatDrawingScaleLabel,
  getDrawingDisplayDecimals,
  normalizeTitleBlock,
  resolveDrawingSheetDimensions,
  validateTechnicalDrawingOptions,
  type DrawingBomRow,
  type DrawingDimensionSpec,
  type TechnicalDrawingOptions,
} from '../../src/2d/technical-drawing-schema.js';

function sha256(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

function pointInPolygonEvenOdd(pt: Vec2, loops: readonly Polygon2D[]): boolean {
  let inside = false;
  for (const loop of loops) {
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
      const xi = loop[i]![0];
      const yi = loop[i]![1];
      const xj = loop[j]![0];
      const yj = loop[j]![1];
      const crosses = (yi > pt[1]) !== (yj > pt[1]);
      if (crosses) {
        const xInt = xi + ((pt[1] - yi) * (xj - xi)) / (yj - yi);
        if (pt[0] < xInt) inside = !inside;
      }
    }
  }
  return inside;
}

function viewBoundsInDoc(doc: Export2DDocument, viewId: string): { minX: number; minY: number; maxX: number; maxY: number } {
  const vis = doc.layers.find((l) => l.name === 'VISIBLE')!;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const c of vis.contours) {
    if (c.metadata?.['view'] !== viewId) continue;
    const cv = c.curves[0]!;
    if (cv.kind === 'line') {
      minX = Math.min(minX, cv.start[0], cv.end[0]);
      minY = Math.min(minY, cv.start[1], cv.end[1]);
      maxX = Math.max(maxX, cv.start[0], cv.end[0]);
      maxY = Math.max(maxY, cv.start[1], cv.end[1]);
    } else if (cv.kind === 'circle') {
      minX = Math.min(minX, cv.center[0] - cv.radius);
      minY = Math.min(minY, cv.center[1] - cv.radius);
      maxX = Math.max(maxX, cv.center[0] + cv.radius);
      maxY = Math.max(maxY, cv.center[1] + cv.radius);
    }
  }
  return { minX, minY, maxX, maxY };
}

describe('Pure-TS Technical Drawing Schema, Layout, Hatching, Detail Clipping & Lane Packing (EQ-INT-010)', () => {
  it('resolves ISO-A4/A3 and ANSI-A/B sheet formats in landscape & portrait with strict validation', () => {
    expect(resolveDrawingSheetDimensions()).toEqual({
      format: 'ISO-A3',
      orientation: 'landscape',
      widthMm: 420,
      heightMm: 297,
      marginMm: 10,
    });
    expect(resolveDrawingSheetDimensions('ISO-A4', 'landscape')).toEqual({
      format: 'ISO-A4',
      orientation: 'landscape',
      widthMm: 297,
      heightMm: 210,
      marginMm: 10,
    });
    expect(resolveDrawingSheetDimensions('ISO-A4', 'portrait')).toEqual({
      format: 'ISO-A4',
      orientation: 'portrait',
      widthMm: 210,
      heightMm: 297,
      marginMm: 10,
    });
    expect(resolveDrawingSheetDimensions('ANSI-A', 'landscape')).toEqual({
      format: 'ANSI-A',
      orientation: 'landscape',
      widthMm: 279.4,
      heightMm: 215.9,
      marginMm: 10,
    });
    expect(resolveDrawingSheetDimensions('ANSI-B', 'portrait', 12)).toEqual({
      format: 'ANSI-B',
      orientation: 'portrait',
      widthMm: 279.4,
      heightMm: 431.8,
      marginMm: 12,
    });

    expect(() => resolveDrawingSheetDimensions('ISO-A4', 'landscape', 0)).toThrow(/marginMm/);
    expect(() => resolveDrawingSheetDimensions('ISO-A4', 'landscape', 105)).toThrow(/marginMm/);
    expect(() => resolveDrawingSheetDimensions('ISO-A4', 'landscape', Number.NaN)).toThrow(/marginMm/);
    expect(() => resolveDrawingSheetDimensions('BAD' as never, 'landscape')).toThrow(/Unsupported drawing sheet/);
    expect(() => resolveDrawingSheetDimensions('ISO-A4', 'diagonal' as never)).toThrow(/Unsupported sheet orientation/);
  });

  it('formats ISO 5455 scale labels and mm/um/in dimensions honoring horology 0.1 um & ISO 286 H7 parity', () => {
    expect(ISO_5455_SCALES).toEqual([10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01]);
    expect(formatDrawingScaleLabel(10)).toBe('10:1');
    expect(formatDrawingScaleLabel(2)).toBe('2:1');
    expect(formatDrawingScaleLabel(1)).toBe('1:1');
    expect(formatDrawingScaleLabel(0.5)).toBe('1:2');
    expect(formatDrawingScaleLabel(0.05)).toBe('1:20');
    expect(formatDrawingScaleLabel(1.5)).toBe('1.5:1');
    expect(formatDrawingScaleLabel(0.4)).toBe('1:2.5');
    expect(() => formatDrawingScaleLabel(0)).toThrow(/positive finite/);
    expect(() => formatDrawingScaleLabel(-2)).toThrow(/positive finite/);
    expect(() => formatDrawingScaleLabel(Number.NaN)).toThrow(/positive finite/);

    expect(getDrawingDisplayDecimals('horology', 'mm')).toBe(4);
    expect(getDrawingDisplayDecimals('machining', 'mm')).toBe(3);
    expect(getDrawingDisplayDecimals('leather', 'mm')).toBe(2);
    expect(getDrawingDisplayDecimals('horology', 'um')).toBe(1);
    expect(getDrawingDisplayDecimals('machining', 'um')).toBe(0);
    expect(getDrawingDisplayDecimals('leather', 'um')).toBe(0);
    expect(getDrawingDisplayDecimals('horology', 'in')).toBe(5);
    expect(getDrawingDisplayDecimals('machining', 'in')).toBe(4);
    expect(getDrawingDisplayDecimals('leather', 'in')).toBe(3);

    expect(formatDrawingDimensionValue(20.0001, 'diameter', 'horology', 'mm', undefined, ' H7 ')).toBe('Ø20.0001 H7');
    expect(formatDrawingDimensionValue(20.0001, 'diameter', 'horology', 'mm', undefined, '   ')).toBe('Ø20.0001');
    expect(formatDrawingDimensionValue(20.0001, 'diameter', 'horology', 'um', undefined, 'H7')).toBe('Ø20000.1 µm H7');
    expect(formatDrawingDimensionValue(DRAWING_MM_PER_INCH, 'linear-h', 'machining', 'in')).toBe('1.0000"');
    expect(formatDrawingDimensionValue(5, 'radius', 'leather', 'mm')).toBe('R5.00');
    expect(formatDrawingDimensionValue(Math.PI / 4, 'angular', 'machining', 'mm')).toBe('45.00°');
    expect(formatDrawingDimensionValue(10, 'diameter', 'machining', 'mm', '2x Ø')).toBe('2x Ø10.000');
    expect(() => formatDrawingDimensionValue(Number.NaN, 'linear-h', 'machining', 'mm')).toThrow(/must be finite/);

    const tbDefault = normalizeTitleBlock({
      title: ' Mainplate ',
      partNumber: ' HG-101 ',
      revision: '',
      material: '',
    });
    expect(tbDefault).toEqual({
      title: 'Mainplate',
      partNumber: 'HG-101',
      revision: 'A',
      material: 'UNSPECIFIED',
      author: '',
      dateIso: DEFAULT_DRAWING_DATE_ISO,
      sheetNumber: 1,
      sheetTotal: 1,
      notes: [],
    });

    const tbExplicit = normalizeTitleBlock({
      title: 'Bridge',
      partNumber: 'HG-102',
      revision: 'C',
      material: 'Brass',
      author: ' Watchmaker ',
      dateIso: ' 2026-12-05 ',
      sheetNumber: 2,
      sheetTotal: 3,
      notes: ['Deburr all edges'],
    });
    expect(tbExplicit.author).toBe('Watchmaker');
    expect(tbExplicit.dateIso).toBe('2026-12-05');
    expect(tbExplicit.sheetNumber).toBe(2);
    expect(tbExplicit.sheetTotal).toBe(3);
    expect(tbExplicit.notes).toEqual(['Deburr all edges']);

    expect(() => normalizeTitleBlock({ title: '  ', partNumber: 'P1', revision: 'A', material: 'Steel' })).toThrow(/title/);
    expect(() => normalizeTitleBlock({ title: 'T', partNumber: '', revision: 'A', material: 'Steel' })).toThrow(/partNumber/);
    expect(() =>
      normalizeTitleBlock({ title: 'T', partNumber: 'P1', revision: 'A', material: 'Steel', sheetNumber: 0, sheetTotal: 1 }),
    ).toThrow(/Invalid sheet numbering/);
    expect(() =>
      normalizeTitleBlock({ title: 'T', partNumber: 'P1', revision: 'A', material: 'Steel', sheetNumber: 1.5, sheetTotal: 2 }),
    ).toThrow(/Invalid sheet numbering/);
    expect(() =>
      normalizeTitleBlock({ title: 'T', partNumber: 'P1', revision: 'A', material: 'Steel', sheetNumber: 3, sheetTotal: 2 }),
    ).toThrow(/Invalid sheet numbering/);
  });

  it('validates boundary values and rejects all invalid TechnicalDrawingOptions with descriptive RangeErrors', () => {
    const validBase: TechnicalDrawingOptions = {
      precisionProfile: 'machining',
      scale: 1,
      displayUnit: 'mm',
      sectionView: {
        label: 'A',
        parentView: 'top',
        planeOriginMm: [0, 0, 0],
        planeNormal: [0, 1, 0],
        hatchSpacingMm: 3,
        hatchAngleDeg: 45,
      },
      detailView: {
        label: 'B',
        parentView: 'front',
        centerModelMm: [10, 10],
        radiusModelMm: 5,
        scaleMultiplier: 2,
      },
      userDimensions: [
        { id: 'd0', viewId: 'front', kind: 'linear-h', p1ModelMm: [0, 0], p2ModelMm: [10, 0], centerModelMm: [5, 0], valueCanonical: 0 },
      ],
      bomRows: [{ itemNumber: 1, partNumber: 'P1', description: 'D', material: 'M', quantity: 1, massGrams: 0 }],
      titleBlock: { title: 'Block', partNumber: 'M-1', revision: 'A', material: '6061-T6' },
    };
    expect(() => validateTechnicalDrawingOptions(validBase)).not.toThrow();

    expect(() => validateTechnicalDrawingOptions({ ...validBase, scale: 0 })).toThrow(/scale/);
    expect(() => validateTechnicalDrawingOptions({ ...validBase, scale: Number.NaN })).toThrow(/scale/);
    expect(() => validateTechnicalDrawingOptions({ ...validBase, displayUnit: 'cm' as never })).toThrow(/displayUnit/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        sectionView: { label: '', parentView: 'top', planeOriginMm: [0, 0, 0], planeNormal: [0, 1, 0] },
      }),
    ).toThrow(/sectionView\.label/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        sectionView: { label: 'A', parentView: 'top', planeOriginMm: [Number.NaN, 0, 0], planeNormal: [0, 1, 0] },
      }),
    ).toThrow(/planeOriginMm/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        sectionView: { label: 'A', parentView: 'top', planeOriginMm: [0, 0, 0], planeNormal: [0, Number.POSITIVE_INFINITY, 0] },
      }),
    ).toThrow(/planeNormal/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        sectionView: { label: 'A', parentView: 'top', planeOriginMm: [0, 0, 0], planeNormal: [0, 0, 0] },
      }),
    ).toThrow(/non-zero/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        sectionView: { label: 'A', parentView: 'top', planeOriginMm: [0, 0, 0], planeNormal: [0, 1, 0], hatchSpacingMm: 0 },
      }),
    ).toThrow(/hatchSpacingMm/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        sectionView: { label: 'A', parentView: 'top', planeOriginMm: [0, 0, 0], planeNormal: [0, 1, 0], hatchAngleDeg: Number.NaN },
      }),
    ).toThrow(/hatchAngleDeg/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        detailView: { label: '', parentView: 'top', centerModelMm: [10, 10], radiusModelMm: 5 },
      }),
    ).toThrow(/detailView\.label/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        detailView: { label: 'B', parentView: 'top', centerModelMm: [Number.NaN, 10], radiusModelMm: 5 },
      }),
    ).toThrow(/centerModelMm/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        detailView: { label: 'B', parentView: 'top', centerModelMm: [10, 10], radiusModelMm: 0 },
      }),
    ).toThrow(/radiusModelMm/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        detailView: { label: 'B', parentView: 'top', centerModelMm: [10, 10], radiusModelMm: 5, scaleMultiplier: 0 },
      }),
    ).toThrow(/scaleMultiplier/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        userDimensions: [{ id: '', viewId: 'front', kind: 'linear-h', p1ModelMm: [0, 0], valueCanonical: 5 }],
      }),
    ).toThrow(/id and viewId/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        userDimensions: [{ id: 'd1', viewId: '', kind: 'linear-h', p1ModelMm: [0, 0], valueCanonical: 5 }],
      }),
    ).toThrow(/id and viewId/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        userDimensions: [{ id: 'd1', viewId: 'front', kind: 'linear-h', p1ModelMm: [0, Number.NaN], valueCanonical: 5 }],
      }),
    ).toThrow(/p1ModelMm/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        userDimensions: [{ id: 'd1', viewId: 'front', kind: 'linear-h', p1ModelMm: [0, 0], p2ModelMm: [Number.NaN, 0], valueCanonical: 5 }],
      }),
    ).toThrow(/p2ModelMm/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        userDimensions: [{ id: 'd1', viewId: 'front', kind: 'diameter', p1ModelMm: [0, 0], centerModelMm: [0, Number.NaN], valueCanonical: 5 }],
      }),
    ).toThrow(/centerModelMm/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        userDimensions: [{ id: 'd1', viewId: 'front', kind: 'linear-h', p1ModelMm: [0, 0], valueCanonical: -1 }],
      }),
    ).toThrow(/valueCanonical/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        userDimensions: [{ id: 'd1', viewId: 'front', kind: 'linear-h', p1ModelMm: [0, 0], valueCanonical: Number.POSITIVE_INFINITY }],
      }),
    ).toThrow(/valueCanonical/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        bomRows: [{ itemNumber: 0, partNumber: 'P1', description: 'D', material: 'M', quantity: 1 }],
      }),
    ).toThrow(/itemNumber/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        bomRows: [{ itemNumber: 1, partNumber: 'P1', description: 'D', material: 'M', quantity: 0 }],
      }),
    ).toThrow(/quantity/);
    expect(() =>
      validateTechnicalDrawingOptions({
        ...validBase,
        bomRows: [{ itemNumber: 1, partNumber: 'P1', description: 'D', material: 'M', quantity: 1, massGrams: -0.1 }],
      }),
    ).toThrow(/massGrams/);
  });

  it('selects exact ISO 5455 auto-scales across watch-scale to machinery-scale parts', () => {
    expect(resolveAutoDrawingScale(300, 200, 15, 10)).toBe(10);
    expect(resolveAutoDrawingScale(300, 200, 50, 30)).toBe(5);
    expect(resolveAutoDrawingScale(300, 200, 100, 60)).toBe(2);
    expect(resolveAutoDrawingScale(300, 200, 200, 120)).toBe(1);
    expect(resolveAutoDrawingScale(300, 200, 400, 250)).toBe(0.5);
    expect(resolveAutoDrawingScale(300, 200, 50000, 40000)).toBe(0.01);
    expect(resolveAutoDrawingScale(100, 100, 100, 100, 1.0)).toBe(1);

    expect(() => resolveAutoDrawingScale(0, 200, 100, 100)).toThrow(/positive finite/);
    expect(() => resolveAutoDrawingScale(300, 0, 100, 100)).toThrow(/positive finite/);
    expect(() => resolveAutoDrawingScale(300, 200, 0, 100)).toThrow(/positive finite/);
    expect(() => resolveAutoDrawingScale(300, 200, 100, 0)).toThrow(/positive finite/);
    expect(() => resolveAutoDrawingScale(300, 200, 100, 100, 0)).toThrow(/positive finite/);
    expect(() => resolveAutoDrawingScale(300, 200, 100, 100, 1.2)).toThrow(/positive finite/);
  });

  it('generates 45-degree ISO 128-50 scanline section hatching with 0 bleed outside concave + hole polygon', () => {
    const outerConcave: Polygon2D = [
      [0, 0],
      [80, 0],
      [80, 30],
      [40, 30],
      [40, 60],
      [0, 60],
    ];
    const innerHole: Polygon2D = [
      [10, 10],
      [10, 25],
      [25, 25],
      [25, 10],
    ];
    const loops = [outerConcave, innerHole];

    const segs = generateSectionHatchLines(loops, 3.0, 45);
    expect(segs.length).toBeGreaterThan(25);

    // Also test 0 deg horizontal hatching on a simple 10x10 square with spacing 2 -> exact 5 lines of length 10!
    const sqHatch = generateSectionHatchLines([[[0, 0], [10, 0], [10, 10], [0, 10]]], 2, 0);
    expect(sqHatch.length).toBe(5);
    for (let i = 0; i < 5; i += 1) {
      expect(sqHatch[i]![0][0]).toBeCloseTo(0, 9);
      expect(sqHatch[i]![1][0]).toBeCloseTo(10, 9);
      expect(sqHatch[i]![0][1]).toBeCloseTo(1 + i * 2, 9);
      expect(sqHatch[i]![1][1]).toBeCloseTo(1 + i * 2, 9);
    }

    for (const [p0, p1] of segs) {
      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      expect(Math.abs(Math.abs(dy) - Math.abs(dx))).toBeLessThanOrEqual(1e-9);
      const mid: Vec2 = [0.5 * (p0[0] + p1[0]), 0.5 * (p0[1] + p1[1])];
      const len = Math.hypot(dx, dy);
      const eps = Math.min(1e-4, len * 0.1);
      const q0: Vec2 = [p0[0] + (dx / len) * eps, p0[1] + (dy / len) * eps];
      const q1: Vec2 = [p1[0] - (dx / len) * eps, p1[1] - (dy / len) * eps];
      expect(pointInPolygonEvenOdd(mid, loops)).toBe(true);
      expect(pointInPolygonEvenOdd(q0, loops)).toBe(true);
      expect(pointInPolygonEvenOdd(q1, loops)).toBe(true);

      for (const sample of [p0, mid, p1]) {
        expect(sample[0] > 40 + 1e-4 && sample[1] > 30 + 1e-4).toBe(false);
        expect(
          sample[0] > 10 + 1e-4 &&
            sample[0] < 25 - 1e-4 &&
            sample[1] > 10 + 1e-4 &&
            sample[1] < 25 - 1e-4,
        ).toBe(false);
      }
    }

    expect(generateSectionHatchLines([], 3.0, 45)).toEqual([]);
    expect(generateSectionHatchLines([[[0, 0], [1, 1]]], 3.0, 45)).toEqual([]);
    expect(() => generateSectionHatchLines(loops, 0, 45)).toThrow(/spacingMm/);
    expect(() => generateSectionHatchLines(loops, 3.0, Number.NaN)).toThrow(/angleDeg/);
  });

  it('clips lines, arcs, circles, and splines analytically to detail circle <= 1e-12 mm', () => {
    const centerModel: Vec2 = [10, 10];
    const clipR = 10;
    const detailCenterSheet: Vec2 = [100, 100];
    const scale = 2;

    const inputCurves: readonly Curve2D[] = [
      { kind: 'line', start: [-5, 10], end: [30, 10] },
      { kind: 'line', start: [0, 25], end: [20, 25] },
      { kind: 'line', start: [10, 10], end: [10, 10] }, // zero-length degenerate skipped
      { kind: 'circle', center: [10, 10], radius: 3 },
      { kind: 'circle', center: [20, 10], radius: 6 },
      { kind: 'circle', center: [10, 10], radius: 25 }, // encloses clip circle -> excluded
      { kind: 'arc', center: [10, 10], radius: 4, startAngle: 0, sweepAngle: Math.PI / 2 }, // fully inside
      { kind: 'arc', center: [10, 20], radius: 8, startAngle: 0, sweepAngle: -Math.PI }, // partial CW
      { kind: 'circle', center: [50, 50], radius: 5 },
      {
        kind: 'bspline',
        degree: 2,
        poles: [
          [0, 12],
          [10, 14],
          [25, 12],
        ],
        knots: [0, 1],
        multiplicities: [3, 3],
        periodic: false,
      },
    ];

    const clipped = clipCurvesToDetailCircle(inputCurves, centerModel, clipR, detailCenterSheet, scale, 1e-3);
    const hLine = clipped[0]!;
    expect(hLine.kind).toBe('line');
    if (hLine.kind === 'line') {
      expect(Math.abs(dist2D(hLine.start, detailCenterSheet) - clipR * scale)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(dist2D(hLine.end, detailCenterSheet) - clipR * scale)).toBeLessThanOrEqual(1e-12);
      expect(hLine.start[0]).toBeCloseTo(80, 12);
      expect(hLine.end[0]).toBeCloseTo(120, 12);
    }

    const innerCirc = clipped.find((c): c is Extract<Curve2D, { readonly kind: 'circle' }> => c.kind === 'circle');
    expect(innerCirc).toBeDefined();
    expect(innerCirc!.center).toEqual([100, 100]);
    expect(innerCirc!.radius).toBeCloseTo(6, 12);

    const clippedArcs = clipped.filter((c): c is Extract<Curve2D, { readonly kind: 'arc' }> => c.kind === 'arc');
    expect(clippedArcs.length).toBe(3); // partial circle + fully-inside arc + partial CW arc
    // Fully inside arc radius 4 * 2 = 8, sweep pi/2
    const fullInsideArc = clippedArcs.find((a) => Math.abs(a.radius - 8) < 1e-9)!;
    expect(fullInsideArc.sweepAngle).toBeCloseTo(Math.PI / 2, 12);

    for (const arc of clippedArcs) {
      const a0 = arc.startAngle;
      const a1 = arc.startAngle + arc.sweepAngle;
      const p0: Vec2 = [arc.center[0] + arc.radius * Math.cos(a0), arc.center[1] + arc.radius * Math.sin(a0)];
      const p1: Vec2 = [arc.center[0] + arc.radius * Math.cos(a1), arc.center[1] + arc.radius * Math.sin(a1)];
      expect(dist2D(p0, detailCenterSheet)).toBeLessThanOrEqual(clipR * scale + 1e-11);
      expect(dist2D(p1, detailCenterSheet)).toBeLessThanOrEqual(clipR * scale + 1e-11);
    }

    expect(() => clipCurvesToDetailCircle([], [Number.NaN, 0], 5, [100, 100], 2)).toThrow(/positive finite/);
    expect(() => clipCurvesToDetailCircle([], [0, 0], 0, [100, 100], 2)).toThrow(/positive finite/);
    expect(() => clipCurvesToDetailCircle([], [0, 0], 5, [100, 100], 0)).toThrow(/positive finite/);
    expect(() => clipCurvesToDetailCircle([], [0, 0], 5, [100, 100], 2, 0)).toThrow(/positive finite/);
  });

  it('packs overlapping dimension lanes innermost-to-outermost with 0 interval collisions', () => {
    const packed = packDimensionLanes([
      { id: 'overall', viewId: 'front', side: 'bottom', spanStartMm: 0, spanEndMm: 100, label: '100.000' },
      { id: 'step-2', viewId: 'front', side: 'bottom', spanStartMm: 60, spanEndMm: 100, label: '40.000' },
      { id: 'step-1', viewId: 'front', side: 'bottom', spanStartMm: 0, spanEndMm: 30, label: '30.000' },
      { id: 'height', viewId: 'front', side: 'left', spanStartMm: 0, spanEndMm: 40, label: '40.000' },
    ]);

    const byId = new Map(packed.map((p) => [p.id, p] as const));
    expect(byId.get('step-1')!.laneIndex).toBe(0);
    expect(byId.get('step-2')!.laneIndex).toBe(0);
    expect(byId.get('overall')!.laneIndex).toBe(1);
    expect(byId.get('overall')!.offsetMm).toBeCloseTo(15.0, 9);
    expect(byId.get('height')!.laneIndex).toBe(0);
    expect(byId.get('height')!.offsetMm).toBeCloseTo(8.0, 9);

    for (let i = 0; i < packed.length; i += 1) {
      for (let j = i + 1; j < packed.length; j += 1) {
        const a = packed[i]!;
        const b = packed[j]!;
        if (a.viewId === b.viewId && a.side === b.side && a.laneIndex === b.laneIndex) {
          expect(a.occupiedStartMm < b.occupiedEndMm - 1e-6 && a.occupiedEndMm > b.occupiedStartMm + 1e-6).toBe(false);
        }
      }
    }

    expect(() => packDimensionLanes([], 0, 7)).toThrow(/positive finite/);
    expect(() => packDimensionLanes([], 8, 0)).toThrow(/positive finite/);
    expect(() => packDimensionLanes([], 8, 7, -1)).toThrow(/positive finite/);
    expect(() => packDimensionLanes([], 8, 7, 2, 0)).toThrow(/positive finite/);
  });

  it('verifies exact third-angle vs first-angle view layout, ISO 128-30 symbol orientation, calibration bar, and smooth/hidden layers', () => {
    const rectCurves = (w: number, h: number): Curve2D[] => [
      { kind: 'line', start: [0, 0], end: [w, 0] },
      { kind: 'line', start: [w, 0], end: [w, h] },
      { kind: 'line', start: [w, h], end: [0, h] },
      { kind: 'line', start: [0, h], end: [0, 0] },
    ];
    const views: readonly DrawingViewInput[] = [
      {
        id: 'front',
        label: 'FRONT',
        kind: 'orthographic',
        rawBoundsModelMm: { min: [0, 0], max: [40, 20] },
        visibleCurves: rectCurves(40, 20),
        smoothCurves: [{ kind: 'cubic-bezier', p0: [2, 2], p1: [10, 15], p2: [30, 15], p3: [38, 2] }],
      },
      { id: 'top', label: 'TOP', kind: 'orthographic', rawBoundsModelMm: { min: [0, 0], max: [40, 30] }, visibleCurves: rectCurves(40, 30) },
      { id: 'bottom', label: 'BOTTOM', kind: 'orthographic', rawBoundsModelMm: { min: [0, 0], max: [40, 30] }, visibleCurves: rectCurves(40, 30) },
      { id: 'right', label: 'RIGHT', kind: 'orthographic', rawBoundsModelMm: { min: [0, 0], max: [30, 20] }, visibleCurves: rectCurves(30, 20) },
      { id: 'left', label: 'LEFT', kind: 'orthographic', rawBoundsModelMm: { min: [0, 0], max: [30, 20] }, visibleCurves: rectCurves(30, 20) },
      { id: 'iso', label: 'ISO', kind: 'iso', rawBoundsModelMm: { min: [0, 0], max: [35, 35] }, visibleCurves: rectCurves(35, 35) },
    ];

    const third = composeTechnicalDrawingSheet({
      options: {
        precisionProfile: 'machining',
        sheetFormat: 'ISO-A4',
        orientation: 'portrait', // width 210 < 290 -> 20.00 mm calibration bar!
        projectionConvention: 'third-angle',
        scale: 0.5,
        titleBlock: { title: 'Housing', partNumber: 'H-1', revision: 'A', material: 'Al' },
      },
      views,
      dimensions: [
        { id: 'top-h', viewId: 'front', kind: 'linear-h', p1ModelMm: [0, 20], p2ModelMm: [40, 20], valueCanonical: 40, side: 'top' },
        { id: 'right-v', viewId: 'front', kind: 'linear-v', p1ModelMm: [40, 0], p2ModelMm: [40, 20], valueCanonical: 20, side: 'right' },
      ],
    });

    expect(third.resolvedScale).toBe(0.5);
    expect(third.scaleLabel).toBe('1:2');
    expect(third.svg).toContain('20.00 mm 1:1 PRINT CHECK');
    expect(third.svg).toContain('3RD ANGLE');
    expect(third.document2D.layers.some((l) => l.name === 'VISIBLE_SMOOTH' && l.operation === 'score')).toBe(true);

    // Third-angle spatial positions: top ABOVE front, bottom BELOW front, right RIGHT of front, left LEFT of front
    const f3 = viewBoundsInDoc(third.document2D, 'front');
    const t3 = viewBoundsInDoc(third.document2D, 'top');
    const b3 = viewBoundsInDoc(third.document2D, 'bottom');
    const r3 = viewBoundsInDoc(third.document2D, 'right');
    const l3 = viewBoundsInDoc(third.document2D, 'left');
    expect(f3.maxX - f3.minX).toBeCloseTo(20, 6); // 40 * 0.5
    expect(f3.maxY - f3.minY).toBeCloseTo(10, 6); // 20 * 0.5
    expect(t3.minY).toBeGreaterThan(f3.maxY);
    expect(b3.maxY).toBeLessThan(f3.minY);
    expect(r3.minX).toBeGreaterThan(f3.maxX);
    expect(l3.maxX).toBeLessThan(f3.minX);

    // ISO 128-30 symbol: in third-angle, concentric circles lie to the RIGHT of the truncated cone
    const tbLayer3 = third.document2D.layers.find((l) => l.name === 'TITLEBLOCK')!;
    const circles3 = tbLayer3.contours.filter((c) => c.id.startsWith('iso128-c-'));
    const cone3 = tbLayer3.contours.filter((c) => c.id.startsWith('iso128-') && !c.id.startsWith('iso128-c') && !c.id.startsWith('iso128-cl'));
    expect(circles3.length).toBe(2);
    const circX3 = (circles3[0]!.curves[0] as Extract<Curve2D, { readonly kind: 'circle' }>).center[0];
    const coneX3 = (cone3[0]!.curves[0] as Extract<Curve2D, { readonly kind: 'line' }>).start[0];
    expect(circX3).toBeGreaterThan(coneX3);

    // First-angle flips top BELOW front, bottom ABOVE front, right LEFT of front, left RIGHT of front, and ISO 128-30 cone RIGHT of circles!
    const first = composeTechnicalDrawingSheet({
      options: {
        precisionProfile: 'machining',
        sheetFormat: 'ISO-A3',
        orientation: 'landscape',
        projectionConvention: 'first-angle',
        scale: 0.5,
        titleBlock: { title: 'Housing', partNumber: 'H-1', revision: 'A', material: 'Al' },
      },
      views,
      dimensions: [],
    });
    expect(first.svg).toContain('50.00 mm 1:1 PRINT CHECK');
    expect(first.svg).toContain('1ST ANGLE');
    const f1 = viewBoundsInDoc(first.document2D, 'front');
    const t1 = viewBoundsInDoc(first.document2D, 'top');
    const b1 = viewBoundsInDoc(first.document2D, 'bottom');
    const r1 = viewBoundsInDoc(first.document2D, 'right');
    const l1 = viewBoundsInDoc(first.document2D, 'left');
    expect(t1.maxY).toBeLessThan(f1.minY);
    expect(b1.minY).toBeGreaterThan(f1.maxY);
    expect(r1.maxX).toBeLessThan(f1.minX);
    expect(l1.minX).toBeGreaterThan(f1.maxX);

    const tbLayer1 = first.document2D.layers.find((l) => l.name === 'TITLEBLOCK')!;
    const circles1 = tbLayer1.contours.filter((c) => c.id.startsWith('iso128-c-'));
    const cone1 = tbLayer1.contours.filter((c) => c.id.startsWith('iso128-') && !c.id.startsWith('iso128-c') && !c.id.startsWith('iso128-cl'));
    const circX1 = (circles1[0]!.curves[0] as Extract<Curve2D, { readonly kind: 'circle' }>).center[0];
    const coneX1 = (cone1[0]!.curves[0] as Extract<Curve2D, { readonly kind: 'line' }>).start[0];
    expect(circX1).toBeLessThan(coneX1);

    // Verify ISO view occupies exact upper-right quadrant aligned with right.minX and top.minY in third-angle!
    const iso3 = viewBoundsInDoc(third.document2D, 'iso');
    expect(iso3.minX).toBeCloseTo(r3.minX, 6);
    expect(iso3.minY).toBeCloseTo(t3.minY, 6);

    // Verify exact title-block geometry, view label position, and linear-h/linear-v top/right dimension coordinates
    const anns3 = third.document2D.annotations ?? [];
    const findAnn = (txt: string) => anns3.find((a) => a.text === txt);
    expect(findAnn('Housing')).toBeDefined();
    expect(findAnn('PART NO: H-1')).toBeDefined();
    expect(findAnn('MATERIAL: Al')).toBeDefined();
    expect(findAnn('DATE: UNRELEASED')).toBeDefined();
    expect(findAnn('PROFILE: MACHINING | UNIT: MM')).toBeDefined();
    expect(findAnn('REV: A')).toBeDefined();
    expect(findAnn('SHEET 1/1')).toBeDefined();
    expect(findAnn('SCALE 1:2')).toBeDefined();
    const frontLbl = findAnn('FRONT')!;
    expect(frontLbl.position[0]).toBeCloseTo(0.5 * (f3.minX + f3.maxX), 6);
    expect(frontLbl.position[1]).toBeCloseTo(f3.minY - 4.2, 6);

    const topDimText = findAnn('40.000')!;
    expect(topDimText.position[0]).toBeCloseTo(0.5 * (f3.minX + f3.maxX), 6);
    expect(topDimText.position[1]).toBeCloseTo(f3.maxY + 8.0 + 1.1, 6);
    const rightDimText = findAnn('20.000')!;
    expect(rightDimText.position[0]).toBeCloseTo(f3.maxX + 8.0 - 1.1, 6);
    expect(rightDimText.position[1]).toBeCloseTo(0.5 * (f3.minY + f3.maxY), 6);
    expect(rightDimText.rotationRad).toBeCloseTo(Math.PI / 2, 9);
  });

  it('verifies exact dimension coordinates, arrowheads, leader shelves, BOM mass-less totals, and non-front view packing', () => {
    // Narrow equal-span dimensions must expand by label width and order deterministically by occLo then id
    const narrowPacked = packDimensionLanes([
      { id: 'b', viewId: 'front', side: 'bottom', spanStartMm: 10, spanEndMm: 11, label: '1.0000 H7' },
      { id: 'a', viewId: 'front', side: 'bottom', spanStartMm: 10, spanEndMm: 11, label: '1.0000 H7' },
      { id: 'c', viewId: 'front', side: 'bottom', spanStartMm: 50, spanEndMm: 51, label: '1.0000' },
    ]);
    const narrowMap = new Map(narrowPacked.map((p) => [p.id, p] as const));
    expect(narrowMap.get('a')!.laneIndex).toBe(0);
    expect(narrowMap.get('b')!.laneIndex).toBe(1);
    expect(narrowMap.get('c')!.laneIndex).toBe(0);
    expect(narrowMap.get('a')!.occupiedEndMm - narrowMap.get('a')!.occupiedStartMm).toBeGreaterThan(14);

    // Single-view 1:1 sheet testing bottom/left/aligned/leader-left/leader-zero dims & BOM without massGrams
    const rect: Curve2D[] = [
      { kind: 'line', start: [0, 0], end: [40, 0] },
      { kind: 'line', start: [40, 0], end: [40, 20] },
      { kind: 'line', start: [40, 20], end: [0, 20] },
      { kind: 'line', start: [0, 20], end: [0, 0] },
    ];
    const sheet1 = composeTechnicalDrawingSheet({
      options: {
        precisionProfile: 'machining',
        sheetFormat: 'ISO-A4',
        orientation: 'landscape',
        scale: 1,
        titleBlock: { title: 'Plate', partNumber: 'P-1', revision: 'A', material: 'Steel' },
        bomRows: [
          { itemNumber: 1, partNumber: 'P-1', description: 'Plate', material: 'Steel', quantity: 2 },
        ],
      },
      views: [
        { id: 'top', label: 'TOP', kind: 'orthographic', rawBoundsModelMm: { min: [0, 0], max: [40, 20] }, visibleCurves: rect },
        { id: 'right', label: 'RIGHT', kind: 'orthographic', rawBoundsModelMm: { min: [0, 0], max: [20, 20] }, visibleCurves: rect },
      ],
      dimensions: [
        { id: 'h-bot', viewId: 'top', kind: 'linear-h', p1ModelMm: [0, 0], p2ModelMm: [40, 0], valueCanonical: 40, side: 'bottom' },
        { id: 'v-left', viewId: 'top', kind: 'linear-v', p1ModelMm: [0, 0], p2ModelMm: [0, 20], valueCanonical: 20, side: 'left' },
        { id: 'alg', viewId: 'top', kind: 'aligned', p1ModelMm: [0, 0], p2ModelMm: [40, 20], valueCanonical: Math.hypot(40, 20), side: 'top' },
        // Leader pointing LEFT (ux < 0) + leader with degenerate center === p1 fallback
        { id: 'ldr-left', viewId: 'top', kind: 'radius', p1ModelMm: [5, 10], centerModelMm: [15, 10], valueCanonical: 10, side: 'left' },
        { id: 'ldr-zero', viewId: 'top', kind: 'diameter', p1ModelMm: [20, 10], centerModelMm: [20, 10], valueCanonical: 6, side: 'top' },
        // Dimension targeting missing viewId is cleanly ignored
        { id: 'orphan', viewId: 'missing-view', kind: 'linear-h', p1ModelMm: [0, 0], p2ModelMm: [10, 0], valueCanonical: 10 },
      ],
    });

    expect(sheet1.dimensionCount).toBe(5);
    const topB = viewBoundsInDoc(sheet1.document2D, 'top');
    const rightB = viewBoundsInDoc(sheet1.document2D, 'right');
    expect(rightB.minY).toBeGreaterThan(topB.maxY);

    const anns = sheet1.document2D.annotations ?? [];
    const hBotAnn = anns.find((a) => a.text === '40.000')!;
    expect(hBotAnn.position[1]).toBeCloseTo(topB.minY - 8.0 + 1.1, 6);
    const vLeftAnn = anns.find((a) => a.text === '20.000')!;
    // ldr-left occupies lane 0 (8.0 mm) on left side, so v-left packs cleanly into lane 1 (15.0 mm)!
    expect(vLeftAnn.position[0]).toBeCloseTo(topB.minX - 15.0 - 1.1, 6);
    const algAnn = anns.find((a) => a.text === Math.hypot(40, 20).toFixed(3))!;
    expect(algAnn.rotationRad).toBeCloseTo(Math.atan2(20, 40), 6);

    // BOM without massGrams renders '-' in total mass cell & exact BOM headers/grid lines
    expect(anns.some((a) => a.text === 'ITEM')).toBe(true);
    expect(anns.some((a) => a.text === 'MASS g')).toBe(true);
    expect(anns.some((a) => a.text === '-')).toBe(true);
    const bomLayer = sheet1.document2D.layers.find((l) => l.name === 'BOM')!;
    expect(bomLayer.contours.filter((c) => c.id.startsWith('bom-col-')).length).toBe(5);
    expect(bomLayer.contours.filter((c) => c.id.startsWith('bom-row-')).length).toBe(1);

    // Check left-pointing leader line goes left of p1, and PDF contains filled arrowheads (h f)
    const dimLayer = sheet1.document2D.layers.find((l) => l.name === 'DIMENSION')!;
    const ldrLines = dimLayer.contours.filter((c) => c.id.startsWith('dim-ldr-')).map((c) => c.curves[0] as Extract<Curve2D, { readonly kind: 'line' }>);
    expect(ldrLines.some((l) => l.end[0] < l.start[0])).toBe(true);
    const pdfStr = new TextDecoder('latin1').decode(sheet1.pdfBytes);
    expect((pdfStr.match(/h f\n/g) ?? []).length).toBe(8); // 2+2+2 + 1+1 arrowheads
  });

  it('NEGATIVE CONTROL TRAP: Detail B (2:1) & Detail C (5:1) display TRUE 1:1 model dimensions (never S-multiplied!), isolate non-cut layers off CUT/VISIBLE, and emit exact BOM totals + K-08 parity', () => {
    const frontCurves: readonly Curve2D[] = [
      { kind: 'line', start: [0, 0], end: [100, 0] },
      { kind: 'line', start: [100, 0], end: [100, 40] },
      { kind: 'line', start: [100, 40], end: [0, 40] },
      { kind: 'line', start: [0, 40], end: [0, 0] },
      { kind: 'arc', center: [95, 35], radius: 5, startAngle: 0, sweepAngle: Math.PI / 2 },
    ];
    const topCurves: readonly Curve2D[] = [
      { kind: 'line', start: [0, 0], end: [100, 0] },
      { kind: 'line', start: [100, 0], end: [100, 60] },
      { kind: 'line', start: [100, 60], end: [0, 60] },
      { kind: 'line', start: [0, 60], end: [0, 0] },
      { kind: 'circle', center: [50, 30], radius: 10 },
    ];

    const views: readonly DrawingViewInput[] = [
      {
        id: 'front',
        label: 'FRONT',
        kind: 'orthographic',
        rawBoundsModelMm: { min: [0, 0], max: [100, 40] },
        visibleCurves: frontCurves,
        hiddenCurves: [{ kind: 'line', start: [40, 0], end: [40, 40] }],
      },
      {
        id: 'top',
        label: 'TOP',
        kind: 'orthographic',
        rawBoundsModelMm: { min: [0, 0], max: [100, 60] },
        visibleCurves: topCurves,
        centerlines: [{ kind: 'line', start: [38, 30], end: [62, 30] }],
      },
      {
        id: 'right',
        label: 'RIGHT',
        kind: 'orthographic',
        rawBoundsModelMm: { min: [0, 0], max: [60, 40] },
        visibleCurves: [
          { kind: 'line', start: [0, 0], end: [60, 0] },
          { kind: 'line', start: [60, 0], end: [60, 40] },
          { kind: 'line', start: [60, 40], end: [0, 40] },
          { kind: 'line', start: [0, 40], end: [0, 0] },
        ],
      },
      {
        id: 'section-A',
        label: 'SECTION A-A',
        kind: 'section',
        rawBoundsModelMm: { min: [0, 0], max: [100, 40] },
        visibleCurves: frontCurves,
        sectionCutLoopsModelMm: [
          [[0, 0], [40, 0], [40, 40], [0, 40]],
          [[60, 0], [100, 0], [100, 40], [60, 40]],
        ],
        parentViewId: 'top',
        sectionCalloutModel: { start: [-5, 30], end: [105, 30], label: 'A' },
      },
      {
        id: 'detail-B',
        label: 'DETAIL B (2:1)',
        kind: 'detail',
        rawBoundsModelMm: { min: [85, 25], max: [105, 45] },
        visibleCurves: frontCurves,
        scaleMultiplier: 2,
        parentViewId: 'front',
        detailCalloutModel: { center: [95, 35], radius: 10 },
      },
      {
        id: 'detail-C',
        label: 'DETAIL C (5:1)',
        kind: 'detail',
        rawBoundsModelMm: { min: [90, 30], max: [100, 40] },
        visibleCurves: frontCurves,
        scaleMultiplier: 5,
        parentViewId: 'front',
        detailCalloutModel: { center: [95, 35], radius: 5 },
      },
    ];

    const dimensions: readonly DrawingDimensionSpec[] = [
      { id: 'd-w', viewId: 'front', kind: 'linear-h', p1ModelMm: [0, 0], p2ModelMm: [100, 0], valueCanonical: 100, side: 'bottom' },
      { id: 'd-h', viewId: 'front', kind: 'linear-v', p1ModelMm: [0, 0], p2ModelMm: [0, 40], valueCanonical: 40, side: 'left' },
      { id: 'd-alg', viewId: 'front', kind: 'aligned', p1ModelMm: [0, 0], p2ModelMm: [100, 40], valueCanonical: Math.hypot(100, 40), side: 'top' },
      { id: 'd-ang', viewId: 'front', kind: 'angular', p1ModelMm: [10, 10], centerModelMm: [0, 0], valueCanonical: Math.PI / 2, side: 'right' },
      { id: 'd-dia', viewId: 'top', kind: 'diameter', p1ModelMm: [60, 30], centerModelMm: [50, 30], valueCanonical: 20, toleranceText: 'H7', side: 'top' },
      { id: 'd-det-b', viewId: 'detail-B', kind: 'radius', p1ModelMm: [100, 35], centerModelMm: [95, 35], valueCanonical: 5.0, side: 'top' },
      { id: 'd-det-c', viewId: 'detail-C', kind: 'linear-h', p1ModelMm: [90, 35], p2ModelMm: [95, 35], valueCanonical: 12.345, side: 'bottom' },
    ];

    const bomRows: readonly DrawingBomRow[] = [
      { itemNumber: 1, partNumber: 'MG-100', description: 'Machined Block', material: '6061-T6', quantity: 2, massGrams: 540.25 },
      { itemNumber: 2, partNumber: 'ISO-4762-M6', description: 'Socket Screw', material: '316 SS', quantity: 4, massGrams: 6.5 },
      { itemNumber: 3, partNumber: 'LOCTITE-243', description: 'Threadlocker', material: 'Polymer', quantity: 1 },
    ];

    const options: TechnicalDrawingOptions = {
      precisionProfile: 'machining',
      displayUnit: 'mm',
      sheetFormat: 'ISO-A3',
      orientation: 'landscape',
      projectionConvention: 'first-angle',
      scale: 'auto',
      titleBlock: {
        title: 'Fixture Assembly',
        partNumber: 'ASM-042',
        revision: 'B',
        material: '6061-T6',
        author: 'SJ Cad',
      },
      revisions: [{ rev: 'B', description: 'Added Section A-A', date: '2026-12-05', author: 'SJ' }],
      bomRows,
    };

    const run1 = composeTechnicalDrawingSheet({ options, views, dimensions });
    const run2 = composeTechnicalDrawingSheet({ options, views, dimensions });
    const run3 = composeTechnicalDrawingSheet({ options, views, dimensions });

    expect(sha256(run1.svg)).toBe(sha256(run2.svg));
    expect(sha256(run2.svg)).toBe(sha256(run3.svg));
    expect(sha256(run1.dxf)).toBe(sha256(run2.dxf));
    expect(sha256(run2.dxf)).toBe(sha256(run3.dxf));
    expect(sha256(run1.pdfBytes)).toBe(sha256(run2.pdfBytes));
    expect(sha256(run2.pdfBytes)).toBe(sha256(run3.pdfBytes));

    expect(run1.viewCount).toBe(6);
    expect(run1.dimensionCount).toBe(7);
    expect(run1.sectionHatchLineCount).toBeGreaterThan(10);
    expect(run1.bomRowCount).toBe(3);

    // Detail B (2:1) & Detail C (5:1) negative-control trap: TRUE 1:1 model dims, NEVER S-scaled!
    expect(run1.svg).toContain('R5.000');
    expect(run1.svg).not.toContain('R10.000');
    expect(run1.svg).toContain('12.345');
    expect(run1.svg).not.toContain('61.725');
    expect(run1.svg).toContain('Ø20.000 H7');
    expect(run1.svg).toContain('90.00°');
    expect(run1.svg).toContain('BY: SJ Cad');
    expect(run1.svg).toContain('REV: B');
    expect(run1.svg).toContain('Added Section A-A');

    // Verify Detail B magnified boundary ring radius equals 10 * resolvedScale * 2!
    const dimLayer = run1.document2D.layers.find((l) => l.name === 'DIMENSION')!;
    const detailBRing = dimLayer.contours.find((c) => c.id.startsWith('detail-ring:detail-B:'))!;
    expect(detailBRing).toBeDefined();
    expect((detailBRing.curves[0] as Extract<Curve2D, { readonly kind: 'circle' }>).radius).toBeCloseTo(
      10 * run1.resolvedScale * 2,
      6,
    );
    expect(dimLayer.contours.some((c) => c.id.startsWith('callout-detail:detail-B:'))).toBe(true);
    expect(dimLayer.contours.some((c) => c.id.startsWith('sec-cut:section-A'))).toBe(true);

    // A-07 BOM row totals: qty = 2 + 4 + 1 = 7; mass = 2*540.25 + 4*6.5 = 1106.50 g
    expect(run1.svg).toContain('TOTAL');
    expect(run1.svg).toContain('>7<');
    expect(run1.svg).toContain('1106.50');

    // Non-cut layer isolation: ONLY 'VISIBLE' has operation === 'cut'; all annotation layers are 'construction'!
    const cutLayers = run1.document2D.layers.filter((l) => l.operation === 'cut');
    expect(cutLayers.map((l) => l.name)).toEqual(['VISIBLE']);
    const nonCutLayerNames = run1.document2D.layers
      .filter((l) => l.operation === 'construction')
      .map((l) => l.name);
    expect(nonCutLayerNames).toEqual(
      expect.arrayContaining(['HIDDEN', 'CENTERLINE', 'HATCH', 'DIMENSION', 'TITLEBLOCK', 'BOM']),
    );
    expect(run1.svg).toContain('width="420.00000mm" height="297.00000mm" viewBox="0 0 420.00000 297.00000"');

    const dxfAudit = auditDxf(run1.dxf);
    expect(dxfAudit.ok, dxfAudit.errors.join('; ')).toBe(true);
    expect(dxfAudit.version).toBe('AC1015');
    expect(dxfAudit.insunits).toBe(4);
    expect(run1.dxf).toContain('\nDIMENSION\n');
    expect(run1.dxf).toContain('\nHATCH\n');
    expect(run1.dxf).toContain('\nTITLEBLOCK\n');
    expect(run1.dxf).toContain('\nBOM\n');

    const pdfMetrics = parsePdf14Metrics(run1.pdfBytes);
    expect(pdfMetrics.isPdf14).toBe(true);
    expect(pdfMetrics.xrefValid).toBe(true);
    expect(Math.abs(pdfMetrics.widthMm - 420)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(pdfMetrics.heightMm - 297)).toBeLessThanOrEqual(1e-9);
  });
});
