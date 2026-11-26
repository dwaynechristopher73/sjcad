import { describe, expect, it } from 'vitest';
import type { Contour2D, Export2DDocument } from '../../src/2d/export-2d-ir.js';
import {
  DEFAULT_HPGL_TOOL_SLOTS,
  DEFAULT_HPGL_UNITS_PER_MM,
  exportToHpgl,
  parseHpgl,
} from '../../src/2d/hpgl-exporter.js';
import { simulateDragKnifeTip } from '../../src/2d/knife-kinematics.js';

function makeRectContour(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  role: 'outer' | 'hole' = 'outer',
  nestingDepth = 0,
  parentContourId?: string,
): Contour2D {
  return {
    id,
    role,
    closed: true,
    nestingDepth,
    parentContourId,
    curves: [
      { kind: 'line', start: [x, y], end: [x + w, y] },
      { kind: 'line', start: [x + w, y], end: [x + w, y + h] },
      { kind: 'line', start: [x + w, y + h], end: [x, y + h] },
      { kind: 'line', start: [x, y + h], end: [x, y] },
    ],
  };
}

describe('HPGL / PLT Plotter Exporter & Back-Plotter (X-14, K-08)', () => {
  it('X-14 HPGL/PLT 40 plu/mm scaling & drag-knife tip path reconstruction <= 0.05 mm via serialized back-plot [value=0.03]', () => {
    const rB = 1.5;

    const square: Contour2D = makeRectContour('sq-40', 10, 10, 40, 40);
    const squareDoc: Export2DDocument = {
      name: 'hpgl-drag-square',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [10, 10], max: [50, 50] },
      layers: [{ operation: 'cut', name: 'CUT', contours: [square] }],
    };

    const sqExport = exportToHpgl(squareDoc, {
      unitsPerMm: DEFAULT_HPGL_UNITS_PER_MM,
      knifeCompensation: {
        mode: 'drag',
        bladeOffsetMm: rB,
        cornerOvercutMm: 0.15,
        loopOverlapMm: 0.5,
      },
    });
    expect(sqExport.mimeType).toBe('application/vnd.hp-hpgl');
    expect(sqExport.diagnostics).toEqual([]);

    // Back-plot strictly from the serialized HPGL string
    const sqParsed = parseHpgl(sqExport.content, { unitsPerMm: 40 });
    expect(sqParsed.errors).toEqual([]);
    expect(sqParsed.hasInit).toBe(true);
    expect(sqParsed.hasAbsoluteMode).toBe(true);
    expect(sqParsed.endsWithPenPark).toBe(true);
    expect(sqParsed.penNumbersUsed).toEqual([4]);
    expect(sqParsed.strokesByPen[4]).toHaveLength(1);

    const sqSim = simulateDragKnifeTip(sqParsed.strokesByPen[4]![0]!.pointsMm, square, rB);
    expect(sqSim.maxCornerErrorMm).toBeLessThanOrEqual(0.03);
    expect(sqSim.maxPathErrorMm).toBeLessThanOrEqual(0.03);

    // Circle Ø20 mm (R = 10 mm) exported to HPGL with drag-knife compensation & back-plotted
    const circle: Contour2D = {
      id: 'circle-d20',
      role: 'outer',
      closed: true,
      nestingDepth: 0,
      curves: [{ kind: 'circle', center: [30, 30], radius: 10 }],
    };
    const circleDoc: Export2DDocument = {
      name: 'hpgl-drag-circle',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [20, 20], max: [40, 40] },
      layers: [{ operation: 'knife', name: 'KNIFE', contours: [circle] }],
    };
    const circleExport = exportToHpgl(circleDoc, {
      unitsPerMm: 40,
      chordToleranceMm: 0.01,
      knifeCompensation: { mode: 'drag', bladeOffsetMm: rB, loopOverlapMm: 0.5 },
    });
    const circleParsed = parseHpgl(circleExport.content, { unitsPerMm: 40 });
    expect(circleParsed.errors).toEqual([]);
    expect(circleParsed.strokesByPen[4]).toHaveLength(1);

    // Confirm spindle circle radius in HPGL back-plot matches sqrt(10^2 + 1.5^2) ≈ 10.11187 mm
    const expectedSpindleR = Math.hypot(10, rB);
    for (const pt of circleParsed.strokesByPen[4]![0]!.pointsMm) {
      const rMeasured = Math.hypot(pt[0] - 30, pt[1] - 30);
      expect(Math.abs(rMeasured - expectedSpindleR)).toBeLessThanOrEqual(0.02);
    }

    const circleSim = simulateDragKnifeTip(circleParsed.strokesByPen[4]![0]!.pointsMm, circle, rB);
    expect(circleSim.maxPathErrorMm).toBeLessThanOrEqual(0.03);
    expect(circleSim.maxTipDeviationMm).toBeLessThanOrEqual(0.03);

    const worstErrMm = Math.max(sqSim.maxCornerErrorMm, sqSim.maxPathErrorMm, circleSim.maxPathErrorMm);
    expect(worstErrMm).toBeLessThanOrEqual(0.03);
    expect(worstErrMm).toBeLessThanOrEqual(0.05);
  });

  it('verifies exact 40 plu/mm scaling, <= 0.0125 mm quantization, IN/PA/SP/VS/FS/PU/PD/SP0 grammar, tool slots, hpglPenOverride, and inner-before-outer order', () => {
    expect(DEFAULT_HPGL_UNITS_PER_MM).toBe(40);
    expect(DEFAULT_HPGL_TOOL_SLOTS.pen.penNumber).toBe(1);
    expect(DEFAULT_HPGL_TOOL_SLOTS.crease.penNumber).toBe(2);
    expect(DEFAULT_HPGL_TOOL_SLOTS.stitch.penNumber).toBe(3);
    expect(DEFAULT_HPGL_TOOL_SLOTS.knife.penNumber).toBe(4);
    expect(DEFAULT_HPGL_TOOL_SLOTS.cut.penNumber).toBe(4);

    const doc: Export2DDocument = {
      name: 'leather-multi-channel',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [100, 100] },
      layers: [
        // Intentionally out-of-order layers to verify LAYER_CUT_PRIORITY sorting
        {
          operation: 'cut',
          name: 'CUT',
          contours: [
            // Outer before hole to verify inner-holes-before-outer sorting
            makeRectContour('outer-100', 0, 0, 100, 100, 'outer', 0),
            makeRectContour('inner-hole', 40, 40, 20, 20, 'hole', 1, 'outer-100'),
          ],
        },
        {
          operation: 'pen',
          name: 'PEN',
          contours: [
            {
              id: 'pen-frac',
              role: 'mark',
              closed: false,
              nestingDepth: 0,
              curves: [{ kind: 'line', start: [12.3456, 23.4567], end: [45.6789, 56.7891] }],
            },
          ],
        },
        {
          operation: 'crease',
          name: 'CREASE',
          contours: [
            {
              id: 'fold-line',
              role: 'open',
              closed: false,
              nestingDepth: 0,
              curves: [{ kind: 'line', start: [0, 50], end: [100, 50] }],
            },
          ],
        },
        {
          operation: 'stitch',
          name: 'STITCH',
          hpglPenOverride: 7,
          contours: [
            {
              id: 'stitch-slit',
              role: 'open',
              closed: false,
              nestingDepth: 0,
              curves: [{ kind: 'line', start: [5, 5], end: [95, 5] }],
            },
          ],
        },
        {
          operation: 'construction',
          name: 'CONSTRUCTION',
          contours: [
            {
              id: 'hidden-ref',
              role: 'mark',
              closed: false,
              nestingDepth: 0,
              curves: [{ kind: 'line', start: [0, 0], end: [10, 10] }],
            },
          ],
        },
      ],
    };

    const res = exportToHpgl(doc, {
      toolSlotMap: {
        pen: { penNumber: 1, velocityCmPerSec: 30, forceGrams: 40 },
        cut: { penNumber: 4, velocityCmPerSec: 15, forceGrams: 120 },
      },
    });

    // Grammar checks
    expect(res.content.startsWith('IN;\nPA;\n')).toBe(true);
    expect(res.content.trimEnd().endsWith('PU;SP0;')).toBe(true);
    expect(res.content).toContain('SP1;VS30;FS40;');
    expect(res.content).toContain('SP2;');
    expect(res.content).toContain('SP7;'); // hpglPenOverride honored on stitch
    expect(res.content).toContain('SP4;VS15;FS120;');
    expect(res.content).not.toContain('\r'); // Strictly LF line endings

    // Exact 100.0 mm -> 4000 plu coordinate check (no Y-flip: +Y up preserved)
    expect(res.content).toContain('4000,4000');

    const parsed = parseHpgl(res.content);
    expect(parsed.errors).toEqual([]);
    expect(parsed.hasInit).toBe(true);
    expect(parsed.hasAbsoluteMode).toBe(true);
    expect(parsed.endsWithPenPark).toBe(true);
    // Construction excluded by default -> pens used are 1 (pen), 2 (crease), 4 (cut), 7 (stitch override)
    expect(parsed.penNumbersUsed).toEqual([1, 2, 4, 7]);

    // Quantization error on fractional coordinates <= 0.0125 mm per axis
    const penStroke = parsed.strokesByPen[1]![0]!;
    expect(Math.abs(penStroke.pointsMm[0]![0] - 12.3456)).toBeLessThanOrEqual(0.0125 + 1e-12);
    expect(Math.abs(penStroke.pointsMm[0]![1] - 23.4567)).toBeLessThanOrEqual(0.0125 + 1e-12);
    expect(Math.abs(penStroke.pointsMm[1]![0] - 45.6789)).toBeLessThanOrEqual(0.0125 + 1e-12);
    expect(Math.abs(penStroke.pointsMm[1]![1] - 56.7891)).toBeLessThanOrEqual(0.0125 + 1e-12);

    // Cut priority order: crease (SP2) before pen (SP1) before stitch (SP7) before cut (SP4)
    const idxCrease = res.content.indexOf('SP2;');
    const idxPen = res.content.indexOf('SP1;');
    const idxStitch = res.content.indexOf('SP7;');
    const idxCut = res.content.indexOf('SP4;');
    expect(idxCrease).toBeLessThan(idxPen);
    expect(idxPen).toBeLessThan(idxStitch);
    expect(idxStitch).toBeLessThan(idxCut);

    // Inner-holes-before-outer ordering on cut layer (SP4): hole (40..60 mm) precedes outer (0..100 mm)
    const cutStrokes = parsed.strokesByPen[4]!;
    expect(cutStrokes).toHaveLength(2);
    const firstMaxX = Math.max(...cutStrokes[0]!.pointsMm.map((p) => p[0]));
    const secondMaxX = Math.max(...cutStrokes[1]!.pointsMm.map((p) => p[0]));
    expect(firstMaxX).toBeCloseTo(60, 4);
    expect(secondMaxX).toBeCloseTo(100, 4);

    // Origin offset shift round-trips back via parseHpgl
    const shifted = exportToHpgl(doc, { originOffsetMm: [10, 20] });
    const shiftedParsed = parseHpgl(shifted.content, { originOffsetMm: [10, 20] });
    const shiftedOuter = shiftedParsed.strokesByPen[4]![1]!;
    expect(Math.max(...shiftedOuter.pointsMm.map((p) => p[0]))).toBeCloseTo(100, 4);
    expect(Math.max(...shiftedOuter.pointsMm.map((p) => p[1]))).toBeCloseTo(100, 4);
  });

  it('propagates DRAG_KNIFE_TIGHT_RADIUS diagnostics, supports tangential knife mode, validates pen slots, and guarantees K-08 byte determinism', () => {
    const tightArcDoc: Export2DDocument = {
      name: 'tight-arc-hpgl',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [20, 20] },
      layers: [
        {
          operation: 'cut',
          name: 'CUT',
          contours: [
            {
              id: 'small-hole',
              role: 'hole',
              closed: true,
              nestingDepth: 1,
              curves: [{ kind: 'circle', center: [10, 10], radius: 2.0 }],
            },
          ],
        },
      ],
    };

    const dragRes = exportToHpgl(tightArcDoc, {
      knifeCompensation: { mode: 'drag', bladeOffsetMm: 1.5 },
    });
    expect(dragRes.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          severity: 'warning',
          code: 'DRAG_KNIFE_TIGHT_RADIUS',
          contourId: 'small-hole',
        }),
      ]),
    );

    // K-08: 3 consecutive runs emit 100% byte-identical output
    const run1 = exportToHpgl(tightArcDoc, {
      knifeCompensation: { mode: 'drag', bladeOffsetMm: 1.5 },
    }).content;
    const run2 = exportToHpgl(tightArcDoc, {
      knifeCompensation: { mode: 'drag', bladeOffsetMm: 1.5 },
    }).content;
    const run3 = exportToHpgl(tightArcDoc, {
      knifeCompensation: { mode: 'drag', bladeOffsetMm: 1.5 },
    }).content;
    expect(run2).toBe(run1);
    expect(run3).toBe(run1);

    // Tangential knife splits square into 4 separate PU/PD strokes
    const sqDoc: Export2DDocument = {
      name: 'tangential-hpgl-sq',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [30, 30] },
      layers: [{ operation: 'cut', name: 'CUT', contours: [makeRectContour('sq', 0, 0, 30, 30)] }],
    };
    const tanRes = exportToHpgl(sqDoc, {
      knifeCompensation: { mode: 'tangential', liftAngleThresholdDeg: 20, cornerOvercutMm: 0.2 },
    });
    const tanParsed = parseHpgl(tanRes.content);
    expect(tanParsed.errors).toEqual([]);
    expect(tanParsed.strokesByPen[4]).toHaveLength(4);

    // Invalid hpglPenOverride (outside 1..8) throws RangeError
    const badPenDoc: Export2DDocument = {
      name: 'bad-pen',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [10, 10] },
      layers: [
        {
          operation: 'cut',
          name: 'CUT',
          hpglPenOverride: 9,
          contours: [makeRectContour('sq', 0, 0, 10, 10)],
        },
      ],
    };
    expect(() => exportToHpgl(badPenDoc)).toThrow(RangeError);
    expect(() => exportToHpgl(sqDoc, { unitsPerMm: 0 })).toThrow(RangeError);
  });
});
