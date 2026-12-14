import { createHash } from 'node:crypto';
import { signedPolygonArea } from '@sjcad/interchange';
import { describe, expect, it } from 'vitest';
import {
  buildDartedBagPanelAndPiping,
  buildLeatherFormingWorkbench,
  evaluateGussetCornerDart,
  evaluateSeamTensionBalance,
  LeatherFormingError,
  renderLeatherFormingMarkdown,
  serializeLeatherFormingJson,
  type GussetCornerDartInput,
  type LeatherFormingWorkbenchMode,
  type SeamTensionBalanceInput,
} from '../../src/forming/index.js';
import { leatherPatternToExport2DDocument } from '../../src/patterns/pattern-schema.js';
import { MM_PER_INCH, type Point2D } from '../../src/stitch-line.js';

const BASELINE_B: GussetCornerDartInput = {
  panelWidthMm: 220,
  panelHeightMm: 140,
  cornerStitchRadiusMm: 25,
  seamAllowanceMm: 8,
  shellThicknessMm: 1.6,
  linerThicknessMm: 0.8,
  pipingCordDiameterMm: 2.5,
  pipingWrapThicknessMm: 0.8,
  seamSkiveReduction: 0.45,
  temper: 'firm-vegtan',
};

const COBRA_CLASS_4_PASS: SeamTensionBalanceInput = {
  stitchMode: 'machine-lockstitch-301',
  stackThicknessMm: 6.4,
  seamLengthMm: 100,
  pitchMm: MM_PER_INCH / 6,
  topThreadDiaMm: 0.59,
  bobbinThreadDiaMm: 0.5,
  topBreakStrengthN: 178,
  bobbinBreakStrengthN: 133,
  needleNm: 200,
  holeLengthMm: 1.4,
  topTensionN: 10.144828,
  bobbinTensionN: 10.0,
  holeDragCoeff: 0.35,
  leatherShearStrengthMpa: 15.0,
};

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

function assertCleanClosedRing(pts: readonly Point2D[]): void {
  expect(pts.length).toBeGreaterThanOrEqual(4);
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeGreaterThan(1e-6);
  }
}

describe('EQ-LEATH-017 gusset corner-dart relief, piping mechanics & seam tension balance', () => {
  it('matches Baseline B (LG-3 piped turned dopp kit PASS) and Reconciliation #2a/#2b/#2c to <= 1e-6', () => {
    const r = evaluateGussetCornerDart(BASELINE_B);

    expect(r.rawSeamBulkMm).toBeCloseTo(8.9, 6);
    expect(r.effectiveSkivedSeamBulkMm).toBeCloseTo(4.895, 6);
    expect(r.hasPiping).toBe(true);
    expect(r.minPipingSeamAllowanceMm).toBeCloseTo(5.05, 6);
    expect(r.pipingStripWidthMm).toBeCloseTo(26.367256, 6);
    expect(r.pipingPinchFail).toBe(false);
    expect(r.radiusCollapse).toBe(false);
    expect(r.cornerExcessArcMm).toBeCloseTo(25.132741, 6);
    expect(r.cornerHoopCompressionRatio).toBeCloseTo(0.64, 6);
    expect(r.dartDepthMm).toBeCloseTo(6.5, 6);
    expect(r.dartCountPerCorner).toBe(7);
    expect(r.dartMouthWidthMm).toBeCloseTo(3.590392, 6);
    expect(r.dartAngularStepDeg).toBeCloseTo(12.857143, 6);
    expect(r.turnInversionIndex).toBeCloseTo(0.1958, 6);
    expect(r.turnStatus).toBe('ok');
    expect(r.requiredSkiveFractionForOk).toBeCloseTo(1 - (0.25 * 25) / 8.9, 6);
    expect(r.co2LaserSafe).toBe(true);
    expect(r.passed).toBe(true);
    expect(r.warnings).toHaveLength(0);

    // Exact upper boundaries: cornerSweepDeg = 180, seamSkiveReduction = 0.70, seamAllowanceMm === minPipingSeamAllowanceMm
    const exactPipingBound = evaluateGussetCornerDart({
      ...BASELINE_B,
      cornerSweepDeg: 180,
      seamSkiveReduction: 0.7,
      seamAllowanceMm: 5.05,
    });
    expect(exactPipingBound.pipingPinchFail).toBe(false);
    expect(exactPipingBound.passed).toBe(true);
  });

  it('catches Trap L14(a) piping cord pinch and Trap L14(b) corner-radius collapse priority (Reconciliation #2b)', () => {
    const pinchFail = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 6,
      seamAllowanceMm: 4.5,
      shellThicknessMm: 1.6,
      linerThicknessMm: 0.8,
      pipingCordDiameterMm: 3.0,
      pipingWrapThicknessMm: 1.0,
      seamSkiveReduction: 0,
      temper: 'firm-vegtan',
    });
    expect(pinchFail.minPipingSeamAllowanceMm).toBeCloseTo(5.5, 6);
    expect(pinchFail.pipingStripWidthMm).toBeCloseTo(21.566371, 6);
    expect(pinchFail.pipingPinchFail).toBe(true);
    expect(pinchFail.passed).toBe(false);
    expect(pinchFail.warnings.some((w) => w.includes('Trap L14 piping cord pinch'))).toBe(true);

    // Trap L14(b): R_s = 5 <= m = 6 AND lambdaTurn = 0.96 > 0.38 -> radiusCollapse wins turnStatus
    const collapse = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 5,
      seamAllowanceMm: 6,
      shellThicknessMm: 1.6,
      linerThicknessMm: 0.8,
      seamSkiveReduction: 0,
      temper: 'firm-vegtan',
    });
    expect(collapse.hasPiping).toBe(false);
    expect(collapse.minPipingSeamAllowanceMm).toBe(0);
    expect(collapse.pipingStripWidthMm).toBe(0);
    expect(collapse.pipingPinchFail).toBe(false);
    expect(collapse.cornerExcessArcMm).toBeCloseTo(17.27876, 6);
    expect(collapse.cornerHoopCompressionRatio).toBeCloseTo(2.2, 6);
    expect(collapse.turnInversionIndex).toBeCloseTo(0.96, 6);
    expect(collapse.radiusCollapse).toBe(true);
    expect(collapse.turnStatus).toBe('corner-radius-collapse');
    expect(collapse.passed).toBe(false);
    expect(collapse.warnings.some((w) => w.includes('Trap L14 corner-radius collapse'))).toBe(true);

    // Exact R_s === m boundary also triggers radiusCollapse
    const eqBoundary = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 6,
      seamAllowanceMm: 6,
      shellThicknessMm: 1.2,
    });
    expect(eqBoundary.radiusCollapse).toBe(true);
    expect(eqBoundary.turnStatus).toBe('corner-radius-collapse');
    expect(eqBoundary.cornerExcessArcMm).toBeCloseTo(2 * (Math.PI / 2) * 6, 6);
  });

  it('catches Trap L15 un-skived fail vs 55%-skive recovery, exact warn boundary, supple-chrome temper & DFM-L04', () => {
    const unskived = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 15,
      seamAllowanceMm: 7,
      shellThicknessMm: 2.8,
      linerThicknessMm: 1.2,
      seamSkiveReduction: 0,
      temper: 'firm-vegtan',
    });
    expect(unskived.rawSeamBulkMm).toBeCloseTo(8.0, 6);
    expect(unskived.turnInversionIndex).toBeCloseTo(0.533333, 6);
    expect(unskived.requiredSkiveFractionForOk).toBeCloseTo(0.53125, 6);
    expect(unskived.cornerExcessArcMm).toBeCloseTo(21.991149, 6);
    expect(unskived.dartCountPerCorner).toBe(6);
    expect(unskived.dartMouthWidthMm).toBeCloseTo(3.665191, 6);
    expect(unskived.dartAngularStepDeg).toBeCloseTo(15.0, 6);
    expect(unskived.turnStatus).toBe('unturnable-crease-fail');
    expect(unskived.passed).toBe(false);
    expect(unskived.warnings.some((w) => w.includes('Trap L15 unturnable') && w.includes('53.1%'))).toBe(true);

    const skived = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 15,
      seamAllowanceMm: 7,
      shellThicknessMm: 2.8,
      linerThicknessMm: 1.2,
      seamSkiveReduction: 0.55,
      temper: 'firm-vegtan',
    });
    expect(skived.effectiveSkivedSeamBulkMm).toBeCloseTo(3.6, 6);
    expect(skived.turnInversionIndex).toBeCloseTo(0.24, 6);
    expect(skived.turnStatus).toBe('ok');
    expect(skived.passed).toBe(true);

    // Exact warnMax boundary (0.38) stays 'skive-required-warn'
    const atWarnMax = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 10,
      seamAllowanceMm: 5,
      shellThicknessMm: 1.9,
      temper: 'firm-vegtan',
    });
    expect(atWarnMax.turnInversionIndex).toBeCloseTo(0.38, 9);
    expect(atWarnMax.turnStatus).toBe('skive-required-warn');
    expect(atWarnMax.passed).toBe(true);
    expect(atWarnMax.warnings.some((w) => w.includes('Edge skiving recommended') && w.includes('34.2%'))).toBe(true);

    // Supple-chrome thresholds: ok <= 0.40, warn (0.40, 0.55], fail > 0.55 + DFM-L04 laser block
    const suppleOk = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 20,
      seamAllowanceMm: 7,
      shellThicknessMm: 2.8,
      linerThicknessMm: 1.2,
      temper: 'supple-chrome',
      materialLabel: 'Chrome-Tan Calfskin',
    });
    expect(suppleOk.turnInversionIndex).toBeCloseTo(0.4, 6);
    expect(suppleOk.turnStatus).toBe('ok');
    expect(suppleOk.co2LaserSafe).toBe(false);
    expect(suppleOk.warnings.some((w) => w.includes('DFM-L04'))).toBe(true);

    const suppleWarn = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 15,
      seamAllowanceMm: 7,
      shellThicknessMm: 2.8,
      linerThicknessMm: 1.2,
      temper: 'supple-chrome',
    });
    expect(suppleWarn.turnInversionIndex).toBeCloseTo(0.533333, 6);
    expect(suppleWarn.turnStatus).toBe('skive-required-warn');

    const suppleFail = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 14,
      seamAllowanceMm: 7,
      shellThicknessMm: 2.8,
      linerThicknessMm: 1.2,
      temper: 'supple-chrome',
    });
    expect(suppleFail.turnInversionIndex).toBeGreaterThan(0.55);
    expect(suppleFail.turnStatus).toBe('unturnable-crease-fail');
    expect(suppleFail.passed).toBe(false);
  });

  it('builds geometrically exact CCW darted bag panel + piping bias strip and handles unpiped / zero-dart cases', () => {
    const piped = buildDartedBagPanelAndPiping(BASELINE_B);
    expect(piped.patterns).toHaveLength(2);
    const [panel, strip] = piped.patterns;
    const a = piped.analysis;

    expect(panel!.id).toBe('turned-bag-darted-panel');
    expect(panel!.name).toBe('Dart-Relieved Bag Panel (220x140 mm, 7 darts/corner)');
    expect(panel!.metadata).toEqual({
      role: 'darted-bag-panel',
      dartCountPerCorner: 7,
      materialName: 'W&C Veg-Tan 4 oz',
      laserCutSafe: true,
    });
    assertCleanClosedRing(panel!.cutContour);
    assertCleanClosedRing(panel!.netContour);
    expect(signedPolygonArea(panel!.cutContour)).toBeGreaterThan(0);
    expect(signedPolygonArea(panel!.netContour)).toBeGreaterThan(0);

    // Exact panel outer bbox & vertex count (4 corners * (2 endpoints + 3*7 dart pts) = 92)
    const panelBox = ringBBox(panel!.cutContour);
    expect(panelBox.minX).toBeCloseTo(0, 6);
    expect(panelBox.maxX).toBeCloseTo(220, 6);
    expect(panelBox.minY).toBeCloseTo(0, 6);
    expect(panelBox.maxY).toBeCloseTo(140, 6);
    expect(panel!.cutContour).toHaveLength(4 * (2 + 3 * a.dartCountPerCorner));

    // Verify exact V-dart tip & mouth geometry at bottom-right corner center (187, 33)
    const rOut = 25 + 8;
    const rTip = rOut - a.dartDepthMm;
    const cx0 = 220 - rOut;
    const cy0 = rOut;
    const step = Math.PI / 2 / a.dartCountPerCorner;
    const halfDa = Math.min(step * 0.45, (a.dartMouthWidthMm * 0.5) / rOut);
    expect(panel!.cutContour[0]![0]).toBeCloseTo(cx0, 6);
    expect(panel!.cutContour[0]![1]).toBeCloseTo(0, 6);
    const aMid0 = -Math.PI / 2 + 0.5 * step;
    expect(panel!.cutContour[1]![0]).toBeCloseTo(cx0 + rOut * Math.cos(aMid0 - halfDa), 6);
    expect(panel!.cutContour[1]![1]).toBeCloseTo(cy0 + rOut * Math.sin(aMid0 - halfDa), 6);
    expect(panel!.cutContour[2]![0]).toBeCloseTo(cx0 + rTip * Math.cos(aMid0), 6);
    expect(panel!.cutContour[2]![1]).toBeCloseTo(cy0 + rTip * Math.sin(aMid0), 6);
    expect(panel!.cutContour[3]![0]).toBeCloseTo(cx0 + rOut * Math.cos(aMid0 + halfDa), 6);
    expect(panel!.cutContour[3]![1]).toBeCloseTo(cy0 + rOut * Math.sin(aMid0 + halfDa), 6);
    expect(panel!.cutContour[22]![0]).toBeCloseTo(220, 6);
    expect(panel!.cutContour[22]![1]).toBeCloseTo(cy0, 6);
    // Darted area must be strictly smaller than smooth outer area due to V-notches
    const smoothOuterArea = 220 * 140 - (4 - Math.PI) * rOut * rOut;
    expect(signedPolygonArea(panel!.cutContour)).toBeLessThan(smoothOuterArea - 50);

    // Exact netContour bbox ([8, 212] x [8, 132]), area & stitch line
    const netBox = ringBBox(panel!.netContour);
    expect(netBox.minX).toBeCloseTo(8, 6);
    expect(netBox.maxX).toBeCloseTo(212, 6);
    expect(netBox.minY).toBeCloseTo(8, 6);
    expect(netBox.maxY).toBeCloseTo(132, 6);
    expect(signedPolygonArea(panel!.netContour)).toBeCloseTo(204 * 124 - (4 - Math.PI) * 25 * 25, -2);
    expect(panel!.netContour).toHaveLength(36);
    expect(panel!.stitchLines[0]!.specId).toBe('bag-panel-perimeter');
    expect(panel!.stitchLines[0]!.name).toBe('Turned Seam Stitch Line');
    expect(panel!.stitchLines[0]!.stitchLine.closed).toBe(true);
    expect(panel!.stitchLines[0]!.stitchLine.holeCount).toBeGreaterThan(100);

    // Exact piping bias strip dimensions, fold crease, grain angle, name & metadata
    const expectedStripLen = 2 * (220 - 2 * rOut + (140 - 2 * rOut)) + 2 * Math.PI * 25 + 20.0;
    const stripBox = ringBBox(strip!.cutContour);
    expect(strip!.id).toBe('turned-bag-piping-strip');
    expect(strip!.name).toBe(`Piping Bias Strip (${expectedStripLen.toFixed(1)}x${a.pipingStripWidthMm.toFixed(2)} mm)`);
    expect(strip!.grainDirectionRad).toBeCloseTo(Math.PI / 4, 9);
    expect(stripBox.maxX - stripBox.minX).toBeCloseTo(expectedStripLen, 5);
    expect(stripBox.maxY - stripBox.minY).toBeCloseTo(a.pipingStripWidthMm, 5);
    expect(strip!.foldCreases).toEqual([
      {
        id: 'piping-center-fold',
        start: [0, a.pipingStripWidthMm * 0.5],
        end: [expectedStripLen, a.pipingStripWidthMm * 0.5],
        label: 'Cord Wrap Centerline',
      },
    ]);
    expect(strip!.metadata).toEqual({
      role: 'piping-bias-strip',
      pipingCordDiameterMm: 2.5,
      pipingStripWidthMm: a.pipingStripWidthMm,
      materialName: 'W&C Veg-Tan 4 oz',
      laserCutSafe: true,
    });
    expect(piped.totalCuttingRuleMm).toBeGreaterThan(1500);

    const doc = leatherPatternToExport2DDocument(piped.patterns);
    expect(doc.layers.some((l) => l.operation === 'cut')).toBe(true);
    expect(doc.layers.some((l) => l.operation === 'crease')).toBe(true);

    // Zero-dart smooth corner fallback (dartDepth = 0 -> 4 * 5 = 20 vertices)
    const unpiped = buildDartedBagPanelAndPiping({
      cornerStitchRadiusMm: 15,
      seamAllowanceMm: 7,
      shellThicknessMm: 2.8,
      linerThicknessMm: 1.2,
      seamSkiveReduction: 0.55,
      dartStopClearanceMm: 7.0,
    });
    expect(unpiped.patterns).toHaveLength(1);
    expect(unpiped.analysis.dartDepthMm).toBe(0);
    const smoothRing = unpiped.patterns[0]!.cutContour;
    assertCleanClosedRing(smoothRing);
    expect(smoothRing).toHaveLength(20);
    expect(signedPolygonArea(smoothRing)).toBeCloseTo(220 * 140 - (4 - Math.PI) * 22 * 22, -2);

    // Wide-mouth clamp check (halfDa capped at step * 0.45 when dartMouthMm / (2*rOut) > step*0.45)
    const wideMouth = buildDartedBagPanelAndPiping({
      ...BASELINE_B,
      cornerSweepDeg: 180,
      maxDartMouthMm: 60,
    });
    assertCleanClosedRing(wideMouth.patterns[0]!.cutContour);
  });

  it('matches Trap L16 Cobra Class 4 lockstitch PASS/FAIL(a)/FAIL(b)/boundaries + Hand Saddle & hand-pull-imbalance (Reconciliation #3)', () => {
    const pass = evaluateSeamTensionBalance(COBRA_CLASS_4_PASS);
    expect(pass.needleBladeDiameterMm).toBeCloseTo(2.0, 6);
    expect(pass.needleClearanceRatio).toBeCloseTo(3.389831, 6);
    expect(pass.needleFitStatus).toBe('ok');
    expect(pass.holeFillFactor).toBeCloseTo(0.149525, 6);
    expect(pass.targetCenteringTopTensionN).toBeCloseTo(10.144828, 6);
    expect(pass.knotDepthFraction).toBeCloseTo(0.5, 6);
    expect(pass.knotDepthMm).toBeCloseTo(3.2, 6);
    expect(pass.tensionBalanceStatus).toBe('balanced');
    expect(pass.stitchCount).toBe(23);
    expect(pass.threadSeamCapacityN).toBeCloseTo(3976.7, 6);
    expect(pass.leatherNetSeamCapacityN).toBeCloseTo(6425.19685, 6);
    expect(pass.governingCapacityN).toBeCloseTo(3976.7, 6);
    expect(pass.governingFailureMode).toBe('thread-governed');
    expect(pass.singleCutIntegrityRatio).toBe(0.0);
    expect(pass.passed).toBe(true);
    expect(pass.warnings).toHaveLength(0);

    // Trap L16 FAIL (a): Top tension too tight -> knots-on-top
    const failTop = evaluateSeamTensionBalance({ ...COBRA_CLASS_4_PASS, topTensionN: 18, bobbinTensionN: 6 });
    expect(failTop.knotDepthFraction).toBeCloseTo(0.252706, 6);
    expect(failTop.knotDepthMm).toBeCloseTo(1.617317, 6);
    expect(failTop.tensionBalanceStatus).toBe('knots-on-top');
    expect(failTop.passed).toBe(false);
    expect(failTop.warnings.some((w) => w.includes('knots-on-top'))).toBe(true);

    // Trap L16 FAIL (b): Small needle Nm 140 + loose top -> needle-too-small-fray-skip + knots-on-bottom
    const failSmallLoose = evaluateSeamTensionBalance({
      ...COBRA_CLASS_4_PASS,
      needleNm: 140,
      topTensionN: 4,
      bobbinTensionN: 12,
    });
    expect(failSmallLoose.needleClearanceRatio).toBeCloseTo(2.372881, 6);
    expect(failSmallLoose.needleFitStatus).toBe('needle-too-small-fray-skip');
    expect(failSmallLoose.knotDepthFraction).toBeCloseTo(0.753695, 6);
    expect(failSmallLoose.knotDepthMm).toBeCloseTo(4.823645, 6);
    expect(failSmallLoose.tensionBalanceStatus).toBe('knots-on-bottom');
    expect(failSmallLoose.passed).toBe(false);
    expect(failSmallLoose.warnings.some((w) => w.includes('Trap L16 needle clearance needle-too-small-fray-skip'))).toBe(true);

    // Exact boundaries: rho_clr = 2.6 & 4.2 ('ok'), z* = 0.35 & 0.65 ('balanced'), holeDragCoeff = 2.0
    const clrMin = evaluateSeamTensionBalance({ ...COBRA_CLASS_4_PASS, topThreadDiaMm: 0.5, needleNm: 130, holeDragCoeff: 2.0 });
    expect(clrMin.needleClearanceRatio).toBeCloseTo(2.6, 9);
    expect(clrMin.needleFitStatus).toBe('ok');

    const clrMax = evaluateSeamTensionBalance({ ...COBRA_CLASS_4_PASS, topThreadDiaMm: 0.5, needleNm: 210 });
    expect(clrMax.needleClearanceRatio).toBeCloseTo(4.2, 9);
    expect(clrMax.needleFitStatus).toBe('ok');

    const zAt35 = evaluateSeamTensionBalance({
      ...COBRA_CLASS_4_PASS,
      bobbinThreadDiaMm: 0.59,
      topTensionN: 13,
      bobbinTensionN: 7,
    });
    expect(zAt35.knotDepthFraction).toBeCloseTo(0.35, 9);
    expect(zAt35.tensionBalanceStatus).toBe('balanced');

    const zAt65 = evaluateSeamTensionBalance({
      ...COBRA_CLASS_4_PASS,
      bobbinThreadDiaMm: 0.59,
      topTensionN: 7,
      bobbinTensionN: 13,
    });
    expect(zAt65.knotDepthFraction).toBeCloseTo(0.65, 9);
    expect(zAt65.tensionBalanceStatus).toBe('balanced');

    // Machine needle too large (> 4.2) & exact 50% perforation boundary & >= 100% zero leather capacity
    const failLargeNeedle = evaluateSeamTensionBalance({ ...COBRA_CLASS_4_PASS, needleNm: 260 });
    expect(failLargeNeedle.needleFitStatus).toBe('needle-too-large-gaping-hole');
    expect(failLargeNeedle.passed).toBe(false);

    const failPerfAt50 = evaluateSeamTensionBalance({ ...COBRA_CLASS_4_PASS, holeLengthMm: 2.0, pitchMm: 4.0 });
    expect(failPerfAt50.perforationRatio).toBeCloseTo(0.5, 9);
    expect(failPerfAt50.passed).toBe(false);
    expect(failPerfAt50.warnings.some((w) => w.includes('Excessive perforation') && w.includes('50.0%'))).toBe(true);

    const zeroLeather = evaluateSeamTensionBalance({ ...COBRA_CLASS_4_PASS, holeLengthMm: 5.0, pitchMm: 4.0 });
    expect(zeroLeather.leatherNetSeamCapacityN).toBe(0);
    expect(zeroLeather.governingCapacityN).toBe(0);
    expect(zeroLeather.passed).toBe(false);

    // Hand Saddle Stitch (0.60 mm Tiger, 145 N, d_hole = 1.20 mm, p = 3.85 mm, T = 4.0 mm)
    const saddle = evaluateSeamTensionBalance({
      stitchMode: 'hand-saddle-stitch',
      stackThicknessMm: 4.0,
      seamLengthMm: 100,
      pitchMm: 3.85,
      topThreadDiaMm: 0.6,
      topBreakStrengthN: 145,
      holeLengthMm: 1.2,
      needleNm: 100,
    });
    expect(saddle.needleFitStatus).toBe('ok');
    expect(saddle.stitchCount).toBe(25);
    expect(saddle.threadSeamCapacityN).toBeCloseTo(5800.0, 6);
    expect(saddle.leatherNetSeamCapacityN).toBeCloseTo(4129.87013, 6);
    expect(saddle.governingCapacityN).toBeCloseTo(4129.87013, 6);
    expect(saddle.governingFailureMode).toBe('leather-perforation-governed');
    expect(saddle.singleCutIntegrityRatio).toBe(1.0);
    expect(saddle.tensionBalanceStatus).toBe('balanced');
    expect(saddle.passed).toBe(true);

    // Hand saddle just inside |z* - 0.5| <= 0.15 boundary stays 'balanced'
    const saddleAtEdge = evaluateSeamTensionBalance({
      stitchMode: 'hand-saddle-stitch',
      stackThicknessMm: 4.0,
      pitchMm: 3.85,
      topThreadDiaMm: 0.6,
      topBreakStrengthN: 145,
      holeLengthMm: 1.2,
      topTensionN: 12.99,
      bobbinTensionN: 7,
    });
    expect(saddleAtEdge.knotDepthFraction).toBeGreaterThan(0.35);
    expect(saddleAtEdge.tensionBalanceStatus).toBe('balanced');

    // Reconciliation #3b: Hand Saddle 'hand-pull-imbalance'
    const saddleImbalance = evaluateSeamTensionBalance({
      stitchMode: 'hand-saddle-stitch',
      stackThicknessMm: 4.0,
      pitchMm: 3.85,
      topThreadDiaMm: 0.6,
      topBreakStrengthN: 145,
      holeLengthMm: 1.2,
      topTensionN: 18,
      bobbinTensionN: 6,
    });
    expect(saddleImbalance.tensionBalanceStatus).toBe('hand-pull-imbalance');
    expect(saddleImbalance.passed).toBe(false);
    expect(saddleImbalance.warnings.some((w) => w.includes('hand-pull-imbalance'))).toBe(true);
  });

  it('dispatches all 3 workbench modes with exact titles/markdown/JSON/coupon geometry and K-08 3x determinism', () => {
    const modes: readonly { mode: LeatherFormingWorkbenchMode; expectedPatterns: number; titlePrefix: string }[] = [
      { mode: 'wet-mold-tooling', expectedPatterns: 3, titlePrefix: 'Wet-Mold Tooling & Blank Set (120x50x16 mm)' },
      { mode: 'turned-gusset-darts', expectedPatterns: 2, titlePrefix: 'Turned-Bag Corner Darts & Piping (R_s=25.0 mm, 7 darts/corner)' },
      { mode: 'seam-tension-balance', expectedPatterns: 1, titlePrefix: 'Seam Tension Balance & Capacity (machine-lockstitch-301)' },
    ];

    for (const { mode, expectedPatterns, titlePrefix } of modes) {
      const r1 = buildLeatherFormingWorkbench({ mode });
      const r2 = buildLeatherFormingWorkbench({ mode });
      const r3 = buildLeatherFormingWorkbench({ mode });

      expect(r1.mode).toBe(mode);
      expect(r1.title).toBe(titlePrefix);
      expect(r1.patterns).toHaveLength(expectedPatterns);
      expect(r1.passed).toBe(true);
      expect(r1.co2LaserBlocked).toBe(false);
      expect(r1.totalCuttingRuleMm).toBeGreaterThan(200);

      for (const text of [r1.calculationSheetMarkdown, r1.reportJson]) {
        expect(text).not.toContain('\r');
        expect(text.endsWith('\n')).toBe(true);
        expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
      }
      expect(sha256(r1.calculationSheetMarkdown)).toBe(sha256(r2.calculationSheetMarkdown));
      expect(sha256(r2.calculationSheetMarkdown)).toBe(sha256(r3.calculationSheetMarkdown));
      expect(sha256(r1.reportJson)).toBe(sha256(r2.reportJson));
      expect(sha256(r2.reportJson)).toBe(sha256(r3.reportJson));
      expect(renderLeatherFormingMarkdown(r1)).toBe(r1.calculationSheetMarkdown);
      expect(serializeLeatherFormingJson(r1)).toBe(r1.reportJson);
      const parsed = JSON.parse(r1.reportJson) as { mode: string; patternIds: string[] };
      expect(parsed.mode).toBe(mode);
      expect(parsed.patternIds).toEqual(r1.patterns.map((p) => p.id));
    }

    // Verify Turned-Bag Markdown lines (zero warnings on PASS)
    const dartPass = buildLeatherFormingWorkbench({ mode: 'turned-gusset-darts' });
    for (const token of [
      '# Turned-Bag Corner-Dart & Piping Mechanics Sheet (EQ-LEATH-017)',
      '- Status: `PASS` | Turn Status: `ok` | CO2 Laser Safe: `true`',
      '- Seam Bulk:',
      'skiveReq = 29.78%',
      '- Corner Relief:',
      '- Piping:',
    ]) {
      expect(dartPass.calculationSheetMarkdown).toContain(token);
    }
    expect(dartPass.calculationSheetMarkdown).not.toContain('## Warnings');

    // Verify Seam-Balance Markdown lines + exact coupon geometry, stitch endpoints, metadata, & 6 SPI default
    const seamPass = buildLeatherFormingWorkbench({ mode: 'seam-tension-balance' });
    expect(seamPass.seamBalance!.stitchCount).toBe(23);
    for (const token of [
      '# Seam Tension Balance & Capacity Sheet (EQ-LEATH-017)',
      '- Status: `PASS` | Mode: `machine-lockstitch-301` | Single-Cut Integrity: `0.00`',
      '- Needle Fit:',
      '- Knot Equilibrium:',
      '- Seam Capacity:',
      'perforation = 33.07%',
    ]) {
      expect(seamPass.calculationSheetMarkdown).toContain(token);
    }
    expect(seamPass.calculationSheetMarkdown).not.toContain('## Warnings');
    const coupon = seamPass.patterns[0]!;
    expect(coupon.id).toBe('seam-tension-coupon-machine-lockstitch-301');
    expect(coupon.name).toBe('Seam Tension Test Coupon (machine-lockstitch-301, z*=0.500)');
    expect(coupon.metadata).toEqual({ role: 'seam-tension-coupon', stitchMode: 'machine-lockstitch-301', laserCutSafe: true });
    const cBox = ringBBox(coupon.cutContour);
    expect(cBox.maxX - cBox.minX).toBeCloseTo(120, 6);
    expect(cBox.maxY - cBox.minY).toBeCloseTo(40, 6); // max(40, 6.4*6=38.4)
    expect(signedPolygonArea(coupon.cutContour)).toBeGreaterThan(0);
    const cStitch = coupon.stitchLines[0]!;
    expect(cStitch.specId).toBe('seam-tension-line');
    expect(cStitch.name).toBe('Evaluated Seam Line');
    expect(cStitch.stitchLine.closed).toBe(false);
    expect(cStitch.stitchLine.holes[0]!.style).toBe('diamond');
    expect(cStitch.stitchLine.holes[0]!.position[0]).toBeCloseTo(10, 6);
    expect(cStitch.stitchLine.holes[0]!.position[1]).toBeCloseTo(20, 6);
    const lastHole = cStitch.stitchLine.holes[cStitch.stitchLine.holes.length - 1]!;
    expect(lastHole.position[0]).toBeCloseTo(110, 6);

    // Thick stack (10 mm -> couponWid = 60 mm > 40 mm) & hand-saddle french-slant + warnings
    const failSeam = buildLeatherFormingWorkbench({
      mode: 'seam-tension-balance',
      seamBalance: { stitchMode: 'hand-saddle-stitch', stackThicknessMm: 10, topTensionN: 18, bobbinTensionN: 6 },
    });
    expect(failSeam.passed).toBe(false);
    expect(failSeam.calculationSheetMarkdown).toContain('- Status: `FAIL`');
    expect(failSeam.calculationSheetMarkdown).toContain('## Warnings');
    expect(ringBBox(failSeam.patterns[0]!.cutContour).maxY).toBeCloseTo(60, 6);
    expect(failSeam.patterns[0]!.stitchLines[0]!.stitchLine.holes[0]!.style).toBe('french-slant');

    // Warnings & laser-block propagation on dart mode
    const blockedDart = buildLeatherFormingWorkbench({
      mode: 'turned-gusset-darts',
      cornerDart: { cornerStitchRadiusMm: 5, seamAllowanceMm: 6, materialLabel: 'Chrome-Tan Goat' },
    });
    expect(blockedDart.co2LaserBlocked).toBe(true);
    expect(blockedDart.passed).toBe(false);
    expect(blockedDart.calculationSheetMarkdown).toContain('- Status: `FAIL`');
    expect(blockedDart.calculationSheetMarkdown).toContain('## Warnings');
  });

  it('rejects every invalid corner-dart, seam-balance, and workbench parameter with specific error code and message', () => {
    const badDarts: readonly (readonly [GussetCornerDartInput, string])[] = [
      [{ ...BASELINE_B, cornerStitchRadiusMm: 0 }, 'cornerStitchRadiusMm'],
      [{ ...BASELINE_B, seamAllowanceMm: -1 }, 'seamAllowanceMm'],
      [{ ...BASELINE_B, shellThicknessMm: 0 }, 'shellThicknessMm'],
      [{ ...BASELINE_B, cornerSweepDeg: 0 }, 'cornerSweepDeg'],
      [{ ...BASELINE_B, cornerSweepDeg: 181 }, 'cornerSweepDeg'],
      [{ ...BASELINE_B, linerThicknessMm: -0.5 }, 'linerThicknessMm'],
      [{ ...BASELINE_B, pipingCordDiameterMm: -1 }, 'pipingCordDiameterMm'],
      [{ ...BASELINE_B, pipingWrapThicknessMm: -0.2 }, 'pipingWrapThicknessMm'],
      [{ ...BASELINE_B, pipingCordDiameterMm: 2.5, pipingWrapThicknessMm: 0 }, 'pipingWrapThicknessMm must be > 0'],
      [{ ...BASELINE_B, seamSkiveReduction: -0.1 }, 'seamSkiveReduction'],
      [{ ...BASELINE_B, seamSkiveReduction: 0.75 }, 'seamSkiveReduction'],
      [{ ...BASELINE_B, maxDartMouthMm: 0 }, 'maxDartMouthMm'],
      [{ ...BASELINE_B, dartStopClearanceMm: -0.1 }, 'dartStopClearanceMm'],
      [{ ...BASELINE_B, stitchPitchMm: 0 }, 'stitchPitchMm'],
      [{ ...BASELINE_B, panelWidthMm: 66 }, 'panelWidthMm'],
      [{ ...BASELINE_B, panelHeightMm: 66 }, 'panelHeightMm'],
    ];
    for (const [c, msgToken] of badDarts) {
      let caught: unknown;
      try {
        evaluateGussetCornerDart(c);
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(LeatherFormingError);
      expect((caught as LeatherFormingError).code).toBe('INVALID_CORNER_DART_PARAMS');
      expect((caught as LeatherFormingError).message).toContain(msgToken);
    }

    const badSeams: readonly (readonly [SeamTensionBalanceInput, string])[] = [
      [{ ...COBRA_CLASS_4_PASS, stitchMode: 'chain-stitch' as unknown as SeamTensionBalanceInput['stitchMode'] }, 'Unsupported stitchMode'],
      [{ ...COBRA_CLASS_4_PASS, stackThicknessMm: 0 }, 'stackThicknessMm'],
      [{ ...COBRA_CLASS_4_PASS, seamLengthMm: -10 }, 'seamLengthMm'],
      [{ ...COBRA_CLASS_4_PASS, pitchMm: 0 }, 'pitchMm'],
      [{ ...COBRA_CLASS_4_PASS, topThreadDiaMm: 0 }, 'topThreadDiaMm'],
      [{ ...COBRA_CLASS_4_PASS, bobbinThreadDiaMm: -0.1 }, 'bobbinThreadDiaMm'],
      [{ ...COBRA_CLASS_4_PASS, topBreakStrengthN: 0 }, 'topBreakStrengthN'],
      [{ ...COBRA_CLASS_4_PASS, bobbinBreakStrengthN: 0 }, 'bobbinBreakStrengthN'],
      [{ ...COBRA_CLASS_4_PASS, needleNm: 0 }, 'needleNm'],
      [{ ...COBRA_CLASS_4_PASS, holeLengthMm: 0 }, 'holeLengthMm'],
      [{ ...COBRA_CLASS_4_PASS, topTensionN: 0 }, 'topTensionN'],
      [{ ...COBRA_CLASS_4_PASS, bobbinTensionN: 0 }, 'bobbinTensionN'],
      [{ ...COBRA_CLASS_4_PASS, holeDragCoeff: -0.1 }, 'holeDragCoeff'],
      [{ ...COBRA_CLASS_4_PASS, holeDragCoeff: 2.5 }, 'holeDragCoeff'],
      [{ ...COBRA_CLASS_4_PASS, leatherShearStrengthMpa: 0 }, 'leatherShearStrengthMpa'],
    ];
    for (const [c, msgToken] of badSeams) {
      let caught: unknown;
      try {
        evaluateSeamTensionBalance(c);
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(LeatherFormingError);
      expect((caught as LeatherFormingError).code).toBe('INVALID_SEAM_BALANCE_PARAMS');
      expect((caught as LeatherFormingError).message).toContain(msgToken);
    }

    let wbErr: unknown;
    try {
      buildLeatherFormingWorkbench({ mode: 'invalid-mode' as unknown as LeatherFormingWorkbenchMode });
    } catch (e) {
      wbErr = e;
    }
    expect(wbErr).toBeInstanceOf(LeatherFormingError);
    expect((wbErr as LeatherFormingError).code).toBe('INVALID_FORMING_WORKBENCH_PARAMS');
    expect((wbErr as LeatherFormingError).message).toContain('Unsupported leather forming workbench mode');
  });
});
