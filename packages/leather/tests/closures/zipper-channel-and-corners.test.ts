import { createHash } from 'node:crypto';
import {
  exportClickerDie,
  exportToDxf,
  exportToHpgl,
  exportToSvg,
  parseHpgl,
  signedPolygonArea,
} from '@sjcad/interchange';
import { describe, expect, it } from 'vitest';
import {
  buildZipperChannelPatternSet,
  DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM,
  evaluateZipperChannelAndCorners,
  LeatherClosureError,
  MIN_ZIPPER_TAPE_ENGAGEMENT_MM,
  renderZipperChannelMarkdown,
  serializeZipperChannelJson,
  WARN_ZIPPER_TAPE_ENGAGEMENT_MM,
  ZIPPER_GAUGE_REFERENCE_CATALOG,
  type ZipperChannelCornerInput,
  type ZipperElementKind,
  type ZipperGaugeClass,
} from '../../src/closures/index.js';
import { leatherPatternToExport2DDocument } from '../../src/patterns/pattern-schema.js';
import { computePatternCuttingRuleMm } from '../../src/patterns/specialty-cutlist.js';
import type { Point2D } from '../../src/stitch-line.js';

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function ringBBox(pts: readonly Point2D[]): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

const BASE_L1: ZipperChannelCornerInput = {
  gauge: 'size-5',
  windowClearancePerSideMm: 2.5,
  stitchMarginFromWindowMm: 3.0,
  presserFootHalfWidthMm: 3.2,
  windowOpeningLengthMm: 180.0,
  sliderStopClearanceMm: 4.0,
  endTabFaceLengthMm: 15.0,
  endTabFoldThicknessMm: 1.2,
  endTabNeutralAxisK: 0.45,
  cornerCenterlineRadiusMm: 25.0,
  cornerSweepDeg: 90.0,
};

describe('EQ-LEATH-018 zipper-channel window, curved corners & end-tab fold mechanics', () => {
  it('locks canonical constants, LeatherClosureError metadata, catalog specs & 4/4 sliderWindowClearanceMm defaults', () => {
    expect(MIN_ZIPPER_TAPE_ENGAGEMENT_MM).toBe(3.0);
    expect(WARN_ZIPPER_TAPE_ENGAGEMENT_MM).toBe(4.5);
    expect(DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM).toBe(3.2);

    const err = new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', 'bad zipper');
    expect(err).toBeInstanceOf(RangeError);
    expect(err.name).toBe('LeatherClosureError');
    expect(err.code).toBe('INVALID_ZIPPER_CHANNEL_PARAMS');
    expect(err.message).toBe('bad zipper');

    const expected: readonly (readonly [ZipperGaugeClass, ZipperElementKind, number, number, number, number, number, number, number, number, number, number])[] = [
      ['size-3', 'nylon-coil', 4.2, 26.0, 2.2, 8.2, 11.0, 5.0, 1.6, 1.05, 0.08, 1.0],
      ['size-5', 'metal-teeth', 5.8, 30.0, 2.6, 10.5, 14.0, 6.2, 2.4, 1.6, 0.15, 0.3],
      ['size-8', 'metal-teeth', 7.6, 34.0, 3.2, 13.0, 17.0, 7.5, 2.9, 1.9, 0.15, -0.4],
      ['size-10', 'metal-teeth', 9.0, 38.0, 3.8, 15.5, 20.0, 8.8, 3.3, 2.2, 0.15, -1.5],
    ];
    for (const [g, elem, wt, wtape, tch, ws, ls, hs, pt, lt, gmin, expClr] of expected) {
      const spec = ZIPPER_GAUGE_REFERENCE_CATALOG[g];
      expect(spec.gauge).toBe(g);
      expect(spec.defaultElementKind).toBe(elem);
      expect(spec.teethWidthMm).toBe(wt);
      expect(spec.tapeWidthMm).toBe(wtape);
      expect(spec.chainThicknessMm).toBe(tch);
      expect(spec.sliderWidthMm).toBe(ws);
      expect(spec.sliderLengthMm).toBe(ls);
      expect(spec.sliderHeightMm).toBe(hs);
      expect(spec.toothPitchMm).toBe(pt);
      expect(spec.toothCrownLengthMm).toBe(lt);
      expect(spec.minToothGapMm).toBe(gmin);
      expect(spec.sourceTag).toBe('reference-default');

      const res = evaluateZipperChannelAndCorners({ gauge: g });
      expect(res.sliderWindowClearanceMm).toBeCloseTo(expClr, 6);
      expect(res.sourceTag).toBe('reference-default');
      expect(res.passed).toBe(true);
      if (expClr < 0) {
        expect(res.warnings.some((w) => w.includes('slider-window edge rub'))).toBe(true);
      } else {
        expect(res.warnings.some((w) => w.includes('slider-window edge rub'))).toBe(false);
      }
    }
  });

  it('matches BaseL1 (#5 Metal Dopp Kit + 25 mm Corner PASS) to <= 1e-6', () => {
    const r = evaluateZipperChannelAndCorners(BASE_L1);
    expect(r.sourceTag).toBe('reference-default');
    expect(r.gauge).toBe('size-5');
    expect(r.elementKind).toBe('metal-teeth');
    expect(r.windowOpeningHeightMm).toBeCloseTo(10.8, 6);
    expect(r.sliderWindowClearanceMm).toBeCloseTo(0.3, 6);
    expect(r.stitchOffsetFromCenterlineMm).toBeCloseTo(8.4, 6);
    expect(r.feasibleStitchOffsetMinMm).toBeCloseTo(6.6, 6);
    expect(r.feasibleStitchOffsetMaxMm).toBeCloseTo(12.0, 6);
    expect(r.tapeEngagementPerSideMm).toBeCloseTo(6.6, 6);
    expect(r.tapeEngagementStatus).toBe('ok');
    expect(r.footToTeethClearanceMm).toBeCloseTo(5.5, 6);
    expect(r.minFootToTeethClearanceMm).toBeCloseTo(3.7, 6);
    expect(r.presserFootCollision).toBe(false);
    expect(r.nominalInterToothGapMm).toBeCloseTo(0.8, 6);
    expect(r.innerCornerToothGapMm).toBeCloseTo(0.5216, 6);
    expect(r.minTeethHardJamRadiusMm).toBeCloseTo(8.7, 6);
    expect(r.minTeethSafeRadiusMm).toBeCloseTo(10.70769231, 6);
    expect(r.innerTapeCollapseRadiusMm).toBeCloseTo(15.0, 6);
    expect(r.smoothTapeCornerRadiusMm).toBeCloseTo(22.5, 6);
    expect(r.innerTapeCompressiveStrainPct).toBeCloseTo(-60.0, 6);
    expect(r.innerTapeExcessArcMm).toBeCloseTo(23.5619449, 6);
    expect(r.cornerStatus).toBe('ok');
    expect(r.sliderParkingLengthMm).toBeCloseTo(18.0, 6);
    expect(r.usableOpeningLengthMm).toBeCloseTo(162.0, 6);
    expect(r.sliderParkStatus).toBe('ok');
    expect(r.endTabFoldAllowanceMm).toBeCloseTo(5.780530483, 6);
    expect(r.endTabBlankLengthMm).toBeCloseTo(35.78053048, 6);
    expect(r.co2LaserSafe).toBe(true);
    expect(r.passed).toBe(true);
    expect(r.warnings).toHaveLength(0);
  });

  it('catches Trap L17(a) Cobra standard foot collision and Trap L17(b) over-wide tape tear-out to <= 1e-6', () => {
    const trap17a = evaluateZipperChannelAndCorners({
      ...BASE_L1,
      windowClearancePerSideMm: 2.0,
      stitchMarginFromWindowMm: 3.0,
      presserFootHalfWidthMm: 5.0,
      cornerCenterlineRadiusMm: null,
    });
    expect(trap17a.sourceTag).toBe('owner-measured');
    expect(trap17a.windowOpeningHeightMm).toBeCloseTo(9.8, 6);
    expect(trap17a.sliderWindowClearanceMm).toBeCloseTo(-0.7, 6);
    expect(trap17a.stitchOffsetFromCenterlineMm).toBeCloseTo(7.9, 6);
    expect(trap17a.feasibleStitchOffsetMinMm).toBeCloseTo(8.4, 6);
    expect(trap17a.tapeEngagementPerSideMm).toBeCloseTo(7.1, 6);
    expect(trap17a.tapeEngagementStatus).toBe('ok');
    expect(trap17a.footToTeethClearanceMm).toBeCloseTo(5.0, 6);
    expect(trap17a.minFootToTeethClearanceMm).toBeCloseTo(5.5, 6);
    expect(trap17a.presserFootCollision).toBe(true);
    expect(trap17a.innerCornerToothGapMm).toBeCloseTo(0.8, 6);
    expect(trap17a.innerTapeCompressiveStrainPct).toBe(0);
    expect(trap17a.innerTapeExcessArcMm).toBe(0);
    expect(trap17a.cornerStatus).toBe('straight-ok');
    expect(trap17a.passed).toBe(false);
    expect(trap17a.warnings.some((w) => w.includes('presser-foot collision'))).toBe(true);
    expect(trap17a.warnings.some((w) => w.includes('slider-window edge rub'))).toBe(true);

    const trap17b = evaluateZipperChannelAndCorners({
      ...BASE_L1,
      windowClearancePerSideMm: 6.0,
      stitchMarginFromWindowMm: 4.5,
      presserFootHalfWidthMm: 3.2,
      cornerCenterlineRadiusMm: null,
    });
    expect(trap17b.windowOpeningHeightMm).toBeCloseTo(17.8, 6);
    expect(trap17b.sliderWindowClearanceMm).toBeCloseTo(7.3, 6);
    expect(trap17b.stitchOffsetFromCenterlineMm).toBeCloseTo(13.4, 6);
    expect(trap17b.feasibleStitchOffsetMaxMm).toBeCloseTo(12.0, 6);
    expect(trap17b.tapeEngagementPerSideMm).toBeCloseTo(1.6, 6);
    expect(trap17b.tapeEngagementStatus).toBe('tape-tearout-fail');
    expect(trap17b.footToTeethClearanceMm).toBeCloseTo(10.5, 6);
    expect(trap17b.presserFootCollision).toBe(false);
    expect(trap17b.cornerStatus).toBe('straight-ok');
    expect(trap17b.passed).toBe(false);
    expect(trap17b.warnings.some((w) => w.includes('tape tear-out fail'))).toBe(true);
  });

  it('catches Trap L18(a), Trap L18(a-coil), Trap L18(b) [passed: true] and Trap L19 to <= 1e-6', () => {
    const trap18a = evaluateZipperChannelAndCorners({ gauge: 'size-8', cornerCenterlineRadiusMm: 12.0, cornerSweepDeg: 90.0 });
    expect(trap18a.windowOpeningHeightMm).toBeCloseTo(12.6, 6);
    expect(trap18a.sliderWindowClearanceMm).toBeCloseTo(-0.4, 6);
    expect(trap18a.stitchOffsetFromCenterlineMm).toBeCloseTo(9.3, 6);
    expect(trap18a.tapeEngagementPerSideMm).toBeCloseTo(7.7, 6);
    expect(trap18a.innerCornerToothGapMm).toBeCloseTo(0.08166666667, 6);
    expect(trap18a.minTeethHardJamRadiusMm).toBeCloseTo(11.02, 6);
    expect(trap18a.minTeethSafeRadiusMm).toBeCloseTo(12.96470588, 6);
    expect(trap18a.innerTapeCollapseRadiusMm).toBeCloseTo(17.0, 6);
    expect(trap18a.innerTapeCompressiveStrainPct).toBeCloseTo(-141.6666667, 6);
    expect(trap18a.innerTapeExcessArcMm).toBeCloseTo(26.70353756, 6);
    expect(trap18a.endTabFoldAllowanceMm).toBeCloseTo(6.723008279, 6);
    expect(trap18a.endTabBlankLengthMm).toBeCloseTo(36.72300828, 6);
    expect(trap18a.cornerStatus).toBe('teeth-jam-fail');
    expect(trap18a.passed).toBe(false);
    expect(trap18a.warnings.some((w) => w.includes('teeth-jam fail'))).toBe(true);

    const trap18aCoil = evaluateZipperChannelAndCorners({ gauge: 'size-3', cornerCenterlineRadiusMm: 11.0, cornerSweepDeg: 90.0 });
    expect(trap18aCoil.windowOpeningHeightMm).toBeCloseTo(9.2, 6);
    expect(trap18aCoil.sliderWindowClearanceMm).toBeCloseTo(1.0, 6);
    expect(trap18aCoil.nominalInterToothGapMm).toBeCloseTo(0.55, 6);
    expect(trap18aCoil.innerCornerToothGapMm).toBeCloseTo(0.2445454545, 6);
    expect(trap18aCoil.minTeethSafeRadiusMm).toBeCloseTo(7.14893617, 6);
    expect(trap18aCoil.innerTapeCollapseRadiusMm).toBeCloseTo(13.0, 6);
    expect(trap18aCoil.innerTapeCompressiveStrainPct).toBeCloseTo(-118.1818182, 6);
    expect(trap18aCoil.innerTapeExcessArcMm).toBeCloseTo(20.42035225, 6);
    expect(trap18aCoil.endTabBlankLengthMm).toBeCloseTo(35.15221195, 6);
    expect(trap18aCoil.cornerStatus).toBe('inner-tape-collapse-fail');
    expect(trap18aCoil.passed).toBe(false);
    expect(trap18aCoil.warnings.some((w) => w.includes('inner woven-tape collapse fail'))).toBe(true);

    const trap18b = evaluateZipperChannelAndCorners({ gauge: 'size-8', cornerCenterlineRadiusMm: 18.0, cornerSweepDeg: 90.0 });
    expect(trap18b.windowOpeningHeightMm).toBeCloseTo(12.6, 6);
    expect(trap18b.sliderWindowClearanceMm).toBeCloseTo(-0.4, 6);
    expect(trap18b.innerCornerToothGapMm).toBeCloseTo(0.3877777778, 6);
    expect(trap18b.smoothTapeCornerRadiusMm).toBeCloseTo(25.5, 6);
    expect(trap18b.innerTapeCompressiveStrainPct).toBeCloseTo(-94.44444444, 6);
    expect(trap18b.innerTapeExcessArcMm).toBeCloseTo(26.70353756, 6);
    expect(trap18b.cornerStatus).toBe('tape-ripple-warn');
    expect(trap18b.passed).toBe(true);
    expect(trap18b.warnings.some((w) => w.includes('slider-window edge rub'))).toBe(true);
    expect(trap18b.warnings.some((w) => w.includes('tape ripple warning'))).toBe(true);

    const trap19 = evaluateZipperChannelAndCorners({
      gauge: 'size-8',
      windowOpeningLengthMm: 28.0,
      sliderStopClearanceMm: 4.0,
      endTabFaceLengthMm: 15.0,
      endTabFoldThicknessMm: 1.6,
      endTabNeutralAxisK: 0.45,
      cornerCenterlineRadiusMm: null,
    });
    expect(trap19.sliderWindowClearanceMm).toBeCloseTo(-0.4, 6);
    expect(trap19.sliderParkingLengthMm).toBeCloseTo(21.0, 6);
    expect(trap19.usableOpeningLengthMm).toBeCloseTo(7.0, 6);
    expect(trap19.endTabFoldAllowanceMm).toBeCloseTo(7.288494956, 6);
    expect(trap19.endTabBlankLengthMm).toBeCloseTo(37.28849496, 6);
    expect(trap19.sliderParkStatus).toBe('slider-park-fail');
    expect(trap19.cornerStatus).toBe('straight-ok');
    expect(trap19.passed).toBe(false);
    expect(trap19.warnings.some((w) => w.includes('slider parking fail'))).toBe(true);
  });

  it('enforces exact boundary thresholds, empty stitch corridor warning, owner-measured overrides & DFM-L04 non-falsifying passed', () => {
    // Marginal engagement warning [3.0, 4.5) and exact boundaries 3.0 & 4.5
    const marg = evaluateZipperChannelAndCorners({ gauge: 'size-5', windowClearancePerSideMm: 5.0, stitchMarginFromWindowMm: 3.1 });
    expect(marg.tapeEngagementPerSideMm).toBeCloseTo(4.0, 6);
    expect(marg.tapeEngagementStatus).toBe('marginal-engagement-warn');
    expect(marg.passed).toBe(true);
    expect(marg.warnings.some((w) => w.includes('Marginal zipper tape engagement'))).toBe(true);

    const exactMin = evaluateZipperChannelAndCorners({ gauge: 'size-5', windowClearancePerSideMm: 5.1, stitchMarginFromWindowMm: 4.0 });
    expect(exactMin.tapeEngagementPerSideMm).toBeCloseTo(3.0, 6);
    expect(exactMin.tapeEngagementStatus).toBe('marginal-engagement-warn');
    expect(exactMin.passed).toBe(true);

    const exactWarn = evaluateZipperChannelAndCorners({ gauge: 'size-5', windowClearancePerSideMm: 4.6, stitchMarginFromWindowMm: 3.0 });
    expect(exactWarn.tapeEngagementPerSideMm).toBeCloseTo(4.5, 6);
    expect(exactWarn.tapeEngagementStatus).toBe('ok');

    // Exact foot clearance boundary (c_foot === w_foot + 0.5 -> no collision)
    const exactFoot = evaluateZipperChannelAndCorners({ gauge: 'size-5', windowClearancePerSideMm: 1.7, stitchMarginFromWindowMm: 2.0 });
    expect(exactFoot.footToTeethClearanceMm).toBeCloseTo(3.7, 6);
    expect(exactFoot.presserFootCollision).toBe(false);

    // Exact slider clearance === 0 (no rub warning)
    const exactSlider = evaluateZipperChannelAndCorners({ gauge: 'size-5', sliderWidthMm: 10.8 });
    expect(exactSlider.sliderWindowClearanceMm).toBeCloseTo(0, 6);
    expect(exactSlider.warnings.some((w) => w.includes('slider-window edge rub'))).toBe(false);
    expect(exactSlider.sourceTag).toBe('owner-measured');

    // Empty feasible stitch corridor warning (y_min > y_max)
    const emptyCorr = evaluateZipperChannelAndCorners({ gauge: 'size-3', presserFootHalfWidthMm: 9.0, windowClearancePerSideMm: 5.0, stitchMarginFromWindowMm: 4.5 });
    expect(emptyCorr.feasibleStitchOffsetMinMm).toBeGreaterThan(emptyCorr.feasibleStitchOffsetMaxMm);
    expect(emptyCorr.warnings.some((w) => w.includes('Empty feasible stitch corridor'))).toBe(true);

    // Exact corner thresholds: R_z === R_col -> inner-tape-collapse-fail; R_z === R_smooth -> ok; g_in === g_min -> not jam
    const atCollapse = evaluateZipperChannelAndCorners({ gauge: 'size-3', cornerCenterlineRadiusMm: 13.0 });
    expect(atCollapse.cornerStatus).toBe('inner-tape-collapse-fail');
    const atSmooth = evaluateZipperChannelAndCorners({ gauge: 'size-5', cornerCenterlineRadiusMm: 22.5 });
    expect(atSmooth.cornerStatus).toBe('ok');
    expect(atSmooth.passed).toBe(true);
    const atSafeTeeth = evaluateZipperChannelAndCorners({
      gauge: 'size-5',
      teethWidthMm: 4.0,
      tapeWidthMm: 14.0,
      toothPitchMm: 2.0,
      toothCrownLengthMm: 1.0,
      minToothGapMm: 0.5,
      cornerCenterlineRadiusMm: 8.0,
    });
    expect(atSafeTeeth.innerCornerToothGapMm).toBeCloseTo(0.5, 6);
    expect(atSafeTeeth.cornerStatus).toBe('tape-ripple-warn');

    // Slider park boundary: L_usable === 10.0 & L_usable === 0.5 * L_open -> ok, while L_usable < 0.5 * L_open -> fail
    const halfFail = evaluateZipperChannelAndCorners({ gauge: 'size-5', windowOpeningLengthMm: 35.0, sliderStopClearanceMm: 4.0 });
    expect(halfFail.usableOpeningLengthMm).toBeCloseTo(17.0, 6);
    expect(halfFail.sliderParkStatus).toBe('slider-park-fail');
    const exactHalfOk = evaluateZipperChannelAndCorners({ gauge: 'size-5', windowOpeningLengthMm: 36.0, sliderStopClearanceMm: 4.0 });
    expect(exactHalfOk.usableOpeningLengthMm).toBeCloseTo(18.0, 6);
    expect(exactHalfOk.sliderParkStatus).toBe('ok');
    const exactTenOk = evaluateZipperChannelAndCorners({ gauge: 'size-3', sliderLengthMm: 6.0, sliderStopClearanceMm: 4.0, windowOpeningLengthMm: 20.0 });
    expect(exactTenOk.usableOpeningLengthMm).toBeCloseTo(10.0, 6);
    expect(exactTenOk.sliderParkStatus).toBe('ok');

    // Every single owner-measured catalog override flips sourceTag
    const overrides: readonly ZipperChannelCornerInput[] = [
      { gauge: 'size-5', teethWidthMm: 5.9 },
      { gauge: 'size-5', tapeWidthMm: 31.0 },
      { gauge: 'size-5', chainThicknessMm: 2.8 },
      { gauge: 'size-5', sliderWidthMm: 10.6 },
      { gauge: 'size-5', sliderLengthMm: 14.5 },
      { gauge: 'size-5', toothPitchMm: 2.5 },
      { gauge: 'size-5', toothCrownLengthMm: 1.5 },
      { gauge: 'size-5', minToothGapMm: 0.2 },
      { gauge: 'size-5', presserFootHalfWidthMm: 3.6 },
    ];
    for (const ov of overrides) {
      expect(evaluateZipperChannelAndCorners(ov).sourceTag).toBe('owner-measured');
    }

    // DFM-L04 PVC/chrome-tan blocks CO2 laser WITHOUT falsifying geometric passed
    const pvc = evaluateZipperChannelAndCorners({ ...BASE_L1, materialLabel: 'Marine PVC Coated Hide', elementKind: 'molded-plastic' });
    expect(pvc.elementKind).toBe('molded-plastic');
    expect(pvc.co2LaserSafe).toBe(false);
    expect(pvc.passed).toBe(true);
    expect(pvc.warnings.some((w) => w.includes('DFM-L04 CO2 laser blocked'))).toBe(true);

    // Exact neutral-axis & sweep bounds (0.35, 0.55, 180, windowClearancePerSideMm=0, sliderStopClearanceMm=0, minToothGapMm=0)
    const boundsOk = evaluateZipperChannelAndCorners({
      gauge: 'size-5',
      windowClearancePerSideMm: 0,
      stitchMarginFromWindowMm: 4.0,
      sliderStopClearanceMm: 0,
      endTabNeutralAxisK: 0.35,
      cornerCenterlineRadiusMm: 25.0,
      cornerSweepDeg: 180,
      minToothGapMm: 0,
    });
    expect(boundsOk.passed).toBe(true);
    const kUpper = evaluateZipperChannelAndCorners({ gauge: 'size-5', endTabNeutralAxisK: 0.55 });
    expect(kUpper.passed).toBe(true);
  });

  it('builds CCW outer / CW window LeatherPattern2D set, passes Tier-1 SVG/DXF/Clicker-Die/HPGL & K-08 3x determinism', () => {
    const run1 = buildZipperChannelPatternSet(BASE_L1);
    const run2 = buildZipperChannelPatternSet(BASE_L1);
    const run3 = buildZipperChannelPatternSet(BASE_L1);

    expect(run1.patterns).toHaveLength(2);
    const [panel, tab] = run1.patterns;
    expect(panel.id).toBe('closure-zipper-panel');
    expect(panel.leatherThicknessMm).toBeCloseTo(1.6, 6);
    expect(signedPolygonArea(panel.cutContour)).toBeGreaterThan(0);
    expect(panel.cutHoles).toHaveLength(1);
    const winHole = panel.cutHoles[0]!;
    expect(signedPolygonArea(winHole)).toBeLessThan(0);
    const winBox = ringBBox(winHole);
    expect(winBox.maxX - winBox.minX).toBeCloseTo(180.0, 6);
    expect(winBox.maxY - winBox.minY).toBeCloseTo(10.8, 6);
    const panelBox = ringBBox(panel.cutContour);
    expect(panelBox.maxX - panelBox.minX).toBeCloseTo(216.0, 6);
    expect(panelBox.maxY - panelBox.minY).toBeCloseTo(54.0, 6);
    expect(panel.stitchLines).toHaveLength(1);
    expect(panel.stitchLines[0]!.stitchLine.holes.length).toBeGreaterThan(10);
    expect(panel.alignmentNotches).toHaveLength(2);
    expect(panel.metadata?.['laserCutSafe']).toBe(true);

    expect(tab.id).toBe('closure-zipper-end-tab');
    expect(signedPolygonArea(tab.cutContour)).toBeGreaterThan(0);
    const tabBox = ringBBox(tab.cutContour);
    expect(tabBox.maxX - tabBox.minX).toBeCloseTo(35.78053048, 6);
    expect(tabBox.maxY - tabBox.minY).toBeCloseTo(16.8, 6);
    expect(tab.foldCreases).toHaveLength(2);
    expect(tab.skivingZones).toHaveLength(1);
    expect(tab.skivingZones[0]!.profile).toBe('step-lap');
    expect(tab.skivingZones[0]!.side).toBe('flesh');
    expect(tab.stitchLines).toHaveLength(1);
    expect(tab.alignmentNotches).toHaveLength(2);

    const expectedRule = computePatternCuttingRuleMm(panel) + computePatternCuttingRuleMm(tab);
    expect(run1.totalCuttingRuleMm).toBeCloseTo(expectedRule, 6);
    expect(run1.totalCuttingRuleMm).toBeCloseTo(2 * (216 + 54) + 2 * (180 + 10.8) + 2 * (35.78053048 + 16.8), 5);

    // Tier-1 1:1 physical conversion: SVG, AC1009/AC1015 DXF, OR-02/OR-11 Clicker Die, HPGL
    const doc = leatherPatternToExport2DDocument(run1.patterns, { precisionProfile: 'leather' });
    const svg = exportToSvg(doc, { palette: 'lightburn-default', marginMm: 0 });
    expect(svg.content).toContain('<svg');
    expect(svg.content).toContain('width="216.0000mm"');
    expect(svg.content).toContain('height="54.0000mm"');
    expect(svg.content).toContain('data-operation="cut"');
    expect(svg.content).toContain('data-operation="stitch"');
    expect(svg.content).toContain('data-operation="crease"');
    expect(svg.content).toContain('data-operation="score"');
    const dxfR12 = exportToDxf(doc, { version: 'AC1009' });
    const dxfR2000 = exportToDxf(doc, { version: 'AC1015' });
    expect(dxfR12.content).toContain('AC1009');
    expect(dxfR2000.content).toContain('AC1015');
    const die = exportClickerDie(doc);
    expect(die.ok).toBe(true);
    expect(die.report.kerfEnforcedMm).toBe(0);
    expect(die.report.openContourIds).toHaveLength(0);
    expect(die.report.totalRuleLengthMm).toBeCloseTo(run1.totalCuttingRuleMm, 4);
    expect(die.report.tonnageStatus).toBe('unknown_factor');
    const hpgl = exportToHpgl(doc);
    const parsed = parseHpgl(hpgl.content);
    expect(parsed.strokes.length).toBeGreaterThan(0);

    // K-08 3x byte-identical LF-only zero-timestamp Markdown & JSON
    for (const text of [run1.calculationSheetMarkdown, run1.reportJson]) {
      expect(text).not.toContain('\r');
      expect(text.endsWith('\n')).toBe(true);
      expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
    }
    expect(sha256(run1.calculationSheetMarkdown)).toBe(sha256(run2.calculationSheetMarkdown));
    expect(sha256(run2.calculationSheetMarkdown)).toBe(sha256(run3.calculationSheetMarkdown));
    expect(sha256(run1.reportJson)).toBe(sha256(run2.reportJson));
    expect(sha256(run2.reportJson)).toBe(sha256(run3.reportJson));

    for (const token of [
      '# Zipper-Channel Window & Curved-Corner Mechanics Sheet (EQ-LEATH-018)',
      '- Status: `PASS` | Gauge: `size-5` (`metal-teeth`) | Source: `reference-default` | CO2 Laser Safe: `true`',
      '- Recessed Window: `h_win = 10.800 mm`, `sliderClr = 0.300 mm`, `y_stitch = 8.400 mm`',
      '- Tape & Presser Foot: `e_tape = 6.600 mm` (`ok`), `c_foot = 5.500 mm` vs `min 3.700 mm`',
      '- Curved Corner: `status = ok`, `g_0 = 0.8000 mm`, `g_in = 0.5216 mm`',
      '- Slider Park & End Tab: `L_park = 18.000 mm`, `L_usable = 162.000 mm` (`ok`), `dL_fold = 5.781 mm`, `L_tab_blank = 35.781 mm`',
    ]) {
      expect(run1.calculationSheetMarkdown).toContain(token);
    }
    expect(run1.calculationSheetMarkdown).not.toContain('## Warnings');

    const failMd = renderZipperChannelMarkdown(evaluateZipperChannelAndCorners({ gauge: 'size-8', cornerCenterlineRadiusMm: 12.0 }));
    expect(failMd).toContain('- Status: `FAIL`');
    expect(failMd).toContain('## Warnings');
    expect(JSON.parse(serializeZipperChannelJson(run1.evaluation)).endTabBlankLengthMm).toBeCloseTo(35.78053048, 6);

    // Chrome-tan stamps metadata.laserCutSafe = false without falsifying passed
    const chromeSet = buildZipperChannelPatternSet({ ...BASE_L1, materialLabel: 'Chrome-Tan Calfskin' });
    expect(chromeSet.evaluation.co2LaserSafe).toBe(false);
    expect(chromeSet.evaluation.passed).toBe(true);
    expect(chromeSet.patterns[0].metadata?.['laserCutSafe']).toBe(false);
    expect(chromeSet.patterns[1].metadata?.['laserCutSafe']).toBe(false);
  });

  it('rejects every invalid zipper-channel parameter & singularity with INVALID_ZIPPER_CHANNEL_PARAMS', () => {
    const badCases: readonly (readonly [ZipperChannelCornerInput, string])[] = [
      [{ gauge: 'size-99' as ZipperGaugeClass }, 'Unsupported zipper gauge'],
      [{ gauge: 'toString' as ZipperGaugeClass }, 'Unsupported zipper gauge'],
      [{ gauge: 'size-5', elementKind: 'wire' as ZipperElementKind }, 'Unsupported elementKind'],
      [{ gauge: 'size-5', teethWidthMm: 0 }, 'teethWidthMm'],
      [{ gauge: 'size-5', teethWidthMm: Number.NaN }, 'teethWidthMm'],
      [{ gauge: 'size-5', tapeWidthMm: 0 }, 'tapeWidthMm'],
      [{ gauge: 'size-5', tapeWidthMm: 5.8 }, 'tapeWidthMm must be > teethWidthMm'],
      [{ gauge: 'size-5', chainThicknessMm: 0 }, 'chainThicknessMm'],
      [{ gauge: 'size-5', sliderWidthMm: 0 }, 'sliderWidthMm'],
      [{ gauge: 'size-5', sliderLengthMm: -1 }, 'sliderLengthMm'],
      [{ gauge: 'size-5', toothPitchMm: 0 }, 'toothPitchMm'],
      [{ gauge: 'size-5', toothCrownLengthMm: 0 }, 'toothCrownLengthMm'],
      [{ gauge: 'size-5', toothCrownLengthMm: 2.4 }, 'toothCrownLengthMm must be < toothPitchMm'],
      [{ gauge: 'size-5', minToothGapMm: -0.01 }, 'minToothGapMm'],
      [{ gauge: 'size-5', minToothGapMm: 0.8 }, 'minToothGapMm must be < nominalInterToothGapMm'],
      [{ gauge: 'size-5', windowClearancePerSideMm: -0.1 }, 'windowClearancePerSideMm'],
      [{ gauge: 'size-5', stitchMarginFromWindowMm: 0 }, 'stitchMarginFromWindowMm'],
      [{ gauge: 'size-5', presserFootHalfWidthMm: 0 }, 'presserFootHalfWidthMm'],
      [{ gauge: 'size-5', windowOpeningLengthMm: 0 }, 'windowOpeningLengthMm'],
      [{ gauge: 'size-5', sliderStopClearanceMm: -1 }, 'sliderStopClearanceMm'],
      [{ gauge: 'size-5', endTabFaceLengthMm: 0 }, 'endTabFaceLengthMm'],
      [{ gauge: 'size-5', endTabFoldThicknessMm: 0 }, 'endTabFoldThicknessMm'],
      [{ gauge: 'size-5', endTabNeutralAxisK: 0.34 }, 'endTabNeutralAxisK'],
      [{ gauge: 'size-5', endTabNeutralAxisK: 0.56 }, 'endTabNeutralAxisK'],
      [{ gauge: 'size-5', endTabNeutralAxisK: Number.NaN }, 'endTabNeutralAxisK'],
      [{ gauge: 'size-5', cornerCenterlineRadiusMm: 2.9 }, 'cornerCenterlineRadiusMm'],
      [{ gauge: 'size-5', cornerCenterlineRadiusMm: Number.POSITIVE_INFINITY }, 'cornerCenterlineRadiusMm'],
      [{ gauge: 'size-5', cornerSweepDeg: 0 }, 'cornerSweepDeg'],
      [{ gauge: 'size-5', cornerSweepDeg: 181 }, 'cornerSweepDeg'],
      [{ gauge: 'size-5', cornerSweepDeg: Number.NaN }, 'cornerSweepDeg'],
      [{ gauge: 'size-5', panelThicknessMm: 0 }, 'panelThicknessMm'],
      [{ gauge: 'size-5', stitchPitchMm: 0 }, 'stitchPitchMm'],
    ];
    for (const [c, token] of badCases) {
      let caught: unknown;
      try {
        evaluateZipperChannelAndCorners(c);
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(LeatherClosureError);
      expect((caught as LeatherClosureError).code).toBe('INVALID_ZIPPER_CHANNEL_PARAMS');
      expect((caught as LeatherClosureError).message).toContain(token);
    }
  });
});
