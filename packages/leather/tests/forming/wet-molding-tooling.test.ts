import { createHash } from 'node:crypto';
import { signedPolygonArea } from '@sjcad/interchange';
import { describe, expect, it } from 'vitest';
import {
  buildWetMoldPatternSet,
  DEFAULT_DRY_SHRINKAGE_FRACTION,
  DEFAULT_WET_COMPRESSION_RATIO,
  DEFAULT_WET_SLIDE_CLEARANCE_MM,
  evaluateWetMoldTooling,
  KN_PER_US_SHORT_TON,
  LeatherFormingError,
  REFERENCE_WET_STRETCH_CRACK_PCT,
  REFERENCE_WET_STRETCH_WARN_PCT,
  renderWetMoldCalculationMarkdown,
  serializeWetMoldReportJson,
  type WetMoldBuckInput,
} from '../../src/forming/index.js';
import { leatherPatternToExport2DDocument } from '../../src/patterns/pattern-schema.js';
import type { Point2D } from '../../src/stitch-line.js';

const BASELINE_A: WetMoldBuckInput = {
  buckLengthMm: 120,
  buckWidthMm: 50,
  drawDepthMm: 16,
  topEdgeRadiusMm: 10,
  planCornerRadiusMm: 15,
  draftAngleDeg: 8,
  dryThicknessMm: 2.8,
  wetCompressionRatio: 0.15,
  slideClearanceMm: 0.35,
  flangeSlipFraction: 0.75,
  dryShrinkageFraction: 0.02,
  stitchClearanceMm: 5.0,
  trimMarginMm: 4.0,
  clampingFlangeMm: 20.0,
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

function roundedRectArea(w: number, h: number, r: number): number {
  const rc = Math.min(r, Math.min(w, h) * 0.5);
  return w * h - (4 - Math.PI) * rc * rc;
}

describe('EQ-LEATH-016 wet-molding positive/negative tooling compensation', () => {
  it('locks canonical physical constants and LeatherFormingError metadata', () => {
    expect(KN_PER_US_SHORT_TON).toBe(8.896443230521);
    expect(REFERENCE_WET_STRETCH_WARN_PCT).toBe(18.0);
    expect(REFERENCE_WET_STRETCH_CRACK_PCT).toBe(25.0);
    expect(DEFAULT_WET_COMPRESSION_RATIO).toBe(0.15);
    expect(DEFAULT_WET_SLIDE_CLEARANCE_MM).toBe(0.35);
    expect(DEFAULT_DRY_SHRINKAGE_FRACTION).toBe(0.02);

    const err = new LeatherFormingError('INVALID_WET_MOLD_PARAMS', 'bad buck');
    expect(err).toBeInstanceOf(RangeError);
    expect(err.name).toBe('LeatherFormingError');
    expect(err.code).toBe('INVALID_WET_MOLD_PARAMS');
    expect(err.message).toBe('bad buck');
  });

  it('matches Baseline A (LG-4 holster buck PASS) and Reconciliation #1a/#1b/#1c to <= 1e-6', () => {
    const r = evaluateWetMoldTooling(BASELINE_A);

    expect(r.sourceTag).toBe('reference-default');
    expect(r.compressedWetThicknessMm).toBeCloseTo(2.38, 6);
    expect(r.recommendedCavityGapMm).toBeCloseTo(2.73, 6);
    expect(r.evaluatedCavityGapMm).toBeCloseTo(2.73, 6);
    expect(r.cavityFitStatus).toBe('ok');

    expect(r.wallStraightHeightMm).toBeCloseTo(7.391731, 6);
    expect(r.draftRunoutPerSideMm).toBeCloseTo(1.03884, 6);
    expect(r.baseFootprintLengthMm).toBeCloseTo(122.07768, 6);
    expect(r.baseFootprintWidthMm).toBeCloseTo(52.07768, 6);
    expect(r.baseCornerRadiusMm).toBeCloseTo(16.03884, 6);
    expect(r.femaleCavityLengthMm).toBeCloseTo(127.53768, 6);
    expect(r.femaleCavityWidthMm).toBeCloseTo(57.53768, 6);
    expect(r.femaleCavityCornerRadiusMm).toBeCloseTo(18.76884, 6);

    expect(r.sidewallArcLengthMm).toBeCloseTo(25.78335, 6);
    expect(r.sidewallHorizontalProjMm).toBeCloseTo(13.714271, 6);
    expect(r.netDrawTakeUpPerSideMm).toBeCloseTo(12.069078, 6);
    expect(r.characteristicDrawSpanMm).toBeCloseTo(50.78335, 6);

    expect(r.bendingStrainPct).toBeCloseTo(11.823683, 6);
    expect(r.drawMembraneStrainPct).toBeCloseTo(5.941454, 6);
    expect(r.peakMeridionalStretchPct).toBeCloseTo(17.765138, 6);
    expect(r.cornerCrestBiaxialStretchPct).toBeCloseTo(11.115833, 6);
    expect(r.predictedMinWallThicknessMm).toBeCloseTo(2.139761, 6);
    expect(r.wallThinningPct).toBeCloseTo(23.579952, 6);

    expect(r.flangeHoopStrainPct).toBeCloseTo(-29.593151, 6);
    expect(r.cornerExcessArcMm).toBeCloseTo(18.958064, 6);
    expect(r.requiresFlangeReliefNotches).toBe(true);
    expect(r.reliefNotchAngleDeg).toBeCloseTo(13.133836, 6);
    expect(r.stretchStatus).toBe('ok');
    expect(r.measuredWithinOwnerLimit).toBeNull();

    expect(r.minStitchClearanceMm).toBeCloseTo(4.8, 6);
    expect(r.presserFootCollision).toBe(false);
    // Reconciliation #1a: anchored strictly to drafted L_base / W_base (NOT top L_b / W_b)
    expect(r.finishedTrimLengthMm).toBeCloseTo(140.07768, 6);
    expect(r.finishedTrimWidthMm).toBeCloseTo(70.07768, 6);
    expect(r.preMoldBlankLengthMm).toBeCloseTo(234.251734, 6);
    expect(r.preMoldBlankWidthMm).toBeCloseTo(162.823162, 6);
    expect(r.projectedBaseAreaMm2).toBeCloseTo(6136.701896, 6);

    expect(r.pressForceStatus).toBe('unmeasured_pressure_todo_owner');
    expect(r.requiredForceKn).toBeNull();
    expect(r.requiredPressTons).toBeNull();
    expect(r.co2LaserSafe).toBe(true);
    expect(r.passed).toBe(true);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain('relief notches');
  });

  it('catches Trap L11 cavity pinch-shear fail, tight-burnish warn, ok boundaries, and loose-wrinkle warn', () => {
    const pinch = evaluateWetMoldTooling({ ...BASELINE_A, candidateCavityGapMm: 1.8 });
    expect(pinch.evaluatedCavityGapMm).toBeCloseTo(1.8, 6);
    expect(pinch.femaleCavityLengthMm).toBeCloseTo(125.67768, 6);
    expect(pinch.femaleCavityWidthMm).toBeCloseTo(55.67768, 6);
    expect(pinch.cavityFitStatus).toBe('pinch-shear-fail');
    expect(pinch.passed).toBe(false);
    expect(pinch.warnings.some((w) => w.includes('Trap L11 pinch-shear fail'))).toBe(true);

    const tightAtMin = evaluateWetMoldTooling({ ...BASELINE_A, candidateCavityGapMm: 0.85 * 2.38 });
    expect(tightAtMin.cavityFitStatus).toBe('tight-burnish-warn');
    expect(tightAtMin.passed).toBe(true);
    expect(tightAtMin.warnings.some((w) => w.includes('Tight cavity burnish drag'))).toBe(true);

    const okLower = evaluateWetMoldTooling({ ...BASELINE_A, candidateCavityGapMm: 2.38 });
    expect(okLower.cavityFitStatus).toBe('ok');
    expect(okLower.passed).toBe(true);

    const okUpper = evaluateWetMoldTooling({ ...BASELINE_A, candidateCavityGapMm: 3.8 });
    expect(okUpper.cavityFitStatus).toBe('ok');
    expect(okUpper.passed).toBe(true);

    const loose = evaluateWetMoldTooling({ ...BASELINE_A, candidateCavityGapMm: 4.5 });
    expect(loose.femaleCavityLengthMm).toBeCloseTo(131.07768, 6);
    expect(loose.cavityFitStatus).toBe('loose-wrinkle-warn');
    expect(loose.passed).toBe(true);
    expect(loose.warnings.some((w) => w.includes('Trap L11 loose hold-down wrinkle risk'))).toBe(true);
  });

  it('catches Trap L12 deep-draw grain crack, exact stretch/hoop boundaries, zero-notch regime, and Test 4 owner override', () => {
    const crack = evaluateWetMoldTooling({
      buckLengthMm: 120,
      buckWidthMm: 50,
      drawDepthMm: 32,
      topEdgeRadiusMm: 3,
      planCornerRadiusMm: 6,
      draftAngleDeg: 2,
      dryThicknessMm: 3.6,
      flangeSlipFraction: 0.4,
    });
    expect(crack.compressedWetThicknessMm).toBeCloseTo(3.06, 6);
    expect(crack.sidewallArcLengthMm).toBeCloseTo(39.259311, 6);
    expect(crack.sidewallHorizontalProjMm).toBeCloseTo(7.612338, 6);
    expect(crack.bendingStrainPct).toBeCloseTo(38.450994, 6);
    expect(crack.drawMembraneStrainPct).toBeCloseTo(29.549311, 6);
    expect(crack.peakMeridionalStretchPct).toBeCloseTo(68.000305, 6);
    expect(crack.cornerCrestBiaxialStretchPct).toBeCloseTo(37.588808, 6);
    expect(crack.predictedMinWallThicknessMm).toBeCloseTo(1.557433, 6);
    expect(crack.wallThinningPct).toBeCloseTo(56.737977, 6);
    expect(crack.flangeHoopStrainPct).toBeCloseTo(-69.923674, 6);
    expect(crack.reliefNotchAngleDeg).toBeCloseTo(49.431307, 6);
    expect(crack.requiresFlangeReliefNotches).toBe(true);
    expect(crack.stretchStatus).toBe('grain-crack-fail');
    expect(crack.presserFootCollision).toBe(true);
    expect(crack.passed).toBe(false);
    expect(crack.warnings.some((w) => w.includes('Trap L12 grain-crack fail'))).toBe(true);

    // High-stretch-warn (between 18% and 25%) & exact boundaries at 18.0% and 25.0%
    const highWarn = evaluateWetMoldTooling({ ...BASELINE_A, flangeSlipFraction: 0.5 });
    expect(highWarn.peakMeridionalStretchPct).toBeGreaterThan(18.0);
    expect(highWarn.peakMeridionalStretchPct).toBeLessThanOrEqual(25.0);
    expect(highWarn.stretchStatus).toBe('high-stretch-warn');
    expect(highWarn.passed).toBe(true);
    expect(highWarn.warnings.some((w) => w.includes('High cased stretch warning'))).toBe(true);

    // Exact 18.0% boundary -> 'ok' (<= 18.0) and exact 25.0% boundary -> 'high-stretch-warn' (<= 25.0)
    const baseA = evaluateWetMoldTooling(BASELINE_A);
    const slipAt18 = 1 - ((0.18 - baseA.bendingStrainPct / 100) * baseA.characteristicDrawSpanMm) / baseA.netDrawTakeUpPerSideMm;
    const at18 = evaluateWetMoldTooling({ ...BASELINE_A, flangeSlipFraction: slipAt18 });
    expect(at18.peakMeridionalStretchPct).toBeCloseTo(18.0, 9);
    expect(at18.stretchStatus).toBe('ok');

    const slipAt25 = 1 - ((0.25 - baseA.bendingStrainPct / 100) * baseA.characteristicDrawSpanMm) / baseA.netDrawTakeUpPerSideMm;
    const at25 = evaluateWetMoldTooling({ ...BASELINE_A, flangeSlipFraction: slipAt25 });
    expect(at25.peakMeridionalStretchPct).toBeCloseTo(25.0, 9);
    expect(at25.stretchStatus).toBe('high-stretch-warn');
    expect(at25.passed).toBe(true);

    // Shallow draw where |epsHoop| <= 15% and stretch <= 18% -> zero warnings & no flange relief notches
    const shallow = evaluateWetMoldTooling({
      buckLengthMm: 120,
      buckWidthMm: 80,
      drawDepthMm: 8,
      topEdgeRadiusMm: 6,
      planCornerRadiusMm: 28,
      draftAngleDeg: 10,
      dryThicknessMm: 1.6,
    });
    expect(Math.abs(shallow.flangeHoopStrainPct)).toBeLessThanOrEqual(15.0);
    expect(shallow.requiresFlangeReliefNotches).toBe(false);
    expect(shallow.reliefNotchAngleDeg).toBe(0);
    expect(shallow.warnings).toHaveLength(0);
    expect(renderWetMoldCalculationMarkdown(shallow)).not.toContain('## Warnings');

    // Exact |epsHoop| === 15.0% boundary -> requiresFlangeReliefNotches === false
    const rcExact15 = baseA.netDrawTakeUpPerSideMm / 0.15 - baseA.sidewallArcLengthMm;
    const at15Hoop = evaluateWetMoldTooling({
      ...BASELINE_A,
      buckLengthMm: 200,
      buckWidthMm: 200,
      planCornerRadiusMm: rcExact15,
    });
    expect(Math.abs(at15Hoop.flangeHoopStrainPct)).toBeCloseTo(15.0, 9);
    expect(at15Hoop.requiresFlangeReliefNotches).toBe(false);

    // Reconciliation #1b: owner-measured Test 4 limit fail, exact equality pass, and max-axis corner-crest check
    const ownerFail = evaluateWetMoldTooling({ ...BASELINE_A, measuredWetStretchLimitPct: 15.0 });
    expect(ownerFail.sourceTag).toBe('owner-measured');
    expect(ownerFail.measuredWithinOwnerLimit).toBe(false);
    expect(ownerFail.passed).toBe(false);
    expect(ownerFail.warnings.some((w) => w.includes('Test 4 limit'))).toBe(true);

    const ownerExact = evaluateWetMoldTooling({ ...BASELINE_A, measuredWetStretchLimitPct: baseA.peakMeridionalStretchPct });
    expect(ownerExact.sourceTag).toBe('owner-measured');
    expect(ownerExact.measuredWithinOwnerLimit).toBe(true);
    expect(ownerExact.passed).toBe(true);

    const crestDominated = evaluateWetMoldTooling({
      ...BASELINE_A,
      topEdgeRadiusMm: 14,
      planCornerRadiusMm: 2,
      dryThicknessMm: 2.0,
      measuredWetStretchLimitPct: 20.0,
    });
    expect(crestDominated.cornerCrestBiaxialStretchPct).toBeGreaterThan(crestDominated.peakMeridionalStretchPct);
    expect(crestDominated.measuredWithinOwnerLimit).toBe(false);
    expect(crestDominated.passed).toBe(false);

    // Valid range upper bounds: draftAngleDeg = 25, 2 * planCornerRadiusMm === minPlanDim
    const atMaxBounds = evaluateWetMoldTooling({
      ...BASELINE_A,
      draftAngleDeg: 25,
      planCornerRadiusMm: 25,
      wetCompressionRatio: 0.4,
      neutralAxisFactor: 0.6,
      flangeSlipFraction: 0.95,
      dryShrinkageFraction: 0.15,
    });
    expect(atMaxBounds.baseFootprintWidthMm).toBeGreaterThan(50);
  });

  it('catches Trap L13 presser-foot collision, exact 20T/40T/>40T press boundaries, and DFM-L04 laser interlock', () => {
    const footFail = evaluateWetMoldTooling({
      ...BASELINE_A,
      stitchClearanceMm: 3.0,
      formingPressureMpa: 0.5,
    });
    expect(footFail.minStitchClearanceMm).toBeCloseTo(4.8, 6);
    expect(footFail.presserFootCollision).toBe(true);
    expect(footFail.passed).toBe(false);
    expect(footFail.finishedTrimLengthMm).toBeCloseTo(136.07768, 6);
    expect(footFail.finishedTrimWidthMm).toBeCloseTo(66.07768, 6);
    expect(footFail.preMoldBlankLengthMm).toBeCloseTo(230.170101, 6);
    expect(footFail.preMoldBlankWidthMm).toBeCloseTo(158.74153, 6);
    expect(footFail.requiredForceKn).toBeCloseTo(3.068351, 6);
    expect(footFail.requiredPressTons).toBeCloseTo(0.344896, 6);
    expect(footFail.pressForceStatus).toBe('fits_20t_and_40t');
    expect(footFail.warnings.some((w) => w.includes('Trap L13 presser-foot collision'))).toBe(true);

    // Presser-foot half-width governing (w_foot + 0.5 > t_0 + 2.0)
    const wideFoot = evaluateWetMoldTooling({
      ...BASELINE_A,
      dryThicknessMm: 1.6,
      presserFootHalfWidthMm: 5.0,
      stitchClearanceMm: 5.5,
    });
    expect(wideFoot.minStitchClearanceMm).toBeCloseTo(5.5, 6);
    expect(wideFoot.presserFootCollision).toBe(false);

    // Exact 20.0T and 40.0T press thresholds (Reconciliation #1c)
    const baseA = evaluateWetMoldTooling(BASELINE_A);
    const mpaFor20T = (20.0 * KN_PER_US_SHORT_TON * 1000) / baseA.projectedBaseAreaMm2;
    const at20T = evaluateWetMoldTooling({ ...BASELINE_A, formingPressureMpa: mpaFor20T });
    expect(at20T.requiredPressTons).toBeCloseTo(20.0, 9);
    expect(at20T.pressForceStatus).toBe('fits_20t_and_40t');
    expect(at20T.passed).toBe(true);

    const mpaFor40T = (40.0 * KN_PER_US_SHORT_TON * 1000) / baseA.projectedBaseAreaMm2;
    const at40T = evaluateWetMoldTooling({ ...BASELINE_A, formingPressureMpa: mpaFor40T });
    expect(at40T.requiredPressTons).toBeCloseTo(40.0, 9);
    expect(at40T.pressForceStatus).toBe('requires_40t_only');
    expect(at40T.passed).toBe(true);
    expect(at40T.warnings.some((w) => w.includes('Herman Schwabe 40T'))).toBe(true);

    const pressExceeds = evaluateWetMoldTooling({ ...BASELINE_A, formingPressureMpa: mpaFor40T * 1.1 });
    expect(pressExceeds.requiredPressTons).toBeGreaterThan(40.0);
    expect(pressExceeds.pressForceStatus).toBe('exceeds_40t_press');
    expect(pressExceeds.passed).toBe(false);
    expect(pressExceeds.warnings.some((w) => w.includes('exceeds 40T'))).toBe(true);

    // DFM-L04 CO2 laser safety interlock
    const chromeTan = evaluateWetMoldTooling({ ...BASELINE_A, materialLabel: 'Chrome-Tan Calfskin 5 oz' });
    expect(chromeTan.co2LaserSafe).toBe(false);
    expect(chromeTan.warnings.some((w) => w.includes('DFM-L04'))).toBe(true);
  });

  it('builds 3 valid CCW/CW LeatherPattern2D CAM outputs with exact areas/metadata/notches and K-08 3x determinism', () => {
    const run1 = buildWetMoldPatternSet(BASELINE_A);
    const run2 = buildWetMoldPatternSet(BASELINE_A);
    const run3 = buildWetMoldPatternSet(BASELINE_A);

    expect(run1.patterns).toHaveLength(3);
    const [blank, trim, frame] = run1.patterns;
    const t = run1.tooling;
    expect(blank.id).toBe('wet-mold-pre-blank');
    expect(blank.name).toBe(`Pre-Mold Cased Blank (${t.preMoldBlankLengthMm.toFixed(1)}x${t.preMoldBlankWidthMm.toFixed(1)} mm)`);
    expect(blank.metadata).toEqual({
      role: 'pre-mold-blank',
      materialName: 'W&C Veg-Tan 7 oz',
      laserCutSafe: true,
      sourceTag: 'reference-default',
    });

    expect(trim.id).toBe('wet-mold-post-trim');
    expect(trim.name).toBe(`Post-Mold Trim & Stitch Template (${t.finishedTrimLengthMm.toFixed(1)}x${t.finishedTrimWidthMm.toFixed(1)} mm)`);
    expect(trim.metadata).toEqual({
      role: 'post-mold-trim',
      materialName: 'W&C Veg-Tan 7 oz',
      laserCutSafe: true,
    });

    expect(frame.id).toBe('wet-mold-female-frame');
    expect(frame.name).toBe(`Female Hold-Down Clamp Frame (Cavity ${t.femaleCavityLengthMm.toFixed(1)}x${t.femaleCavityWidthMm.toFixed(1)} mm)`);
    expect(frame.leatherThicknessMm).toBeCloseTo(8.0, 6); // max(6.0, 16 * 0.5)
    expect(frame.metadata).toEqual({
      role: 'female-clamp-frame',
      cavityGapMm: t.evaluatedCavityGapMm,
      laserCutSafe: true,
    });

    for (const p of run1.patterns) {
      assertCleanClosedRing(p.cutContour);
      expect(signedPolygonArea(p.cutContour)).toBeGreaterThan(0);
    }

    // Pre-mold blank exact bbox, area & alignment notches
    const blankBox = ringBBox(blank.cutContour);
    expect(blankBox.maxX - blankBox.minX).toBeCloseTo(t.preMoldBlankLengthMm, 5);
    expect(blankBox.maxY - blankBox.minY).toBeCloseTo(t.preMoldBlankWidthMm, 5);
    const expectedBlankR = Math.min(t.baseCornerRadiusMm + 20.0, Math.min(t.preMoldBlankLengthMm, t.preMoldBlankWidthMm) * 0.25);
    expect(signedPolygonArea(blank.cutContour)).toBeCloseTo(
      roundedRectArea(t.preMoldBlankLengthMm, t.preMoldBlankWidthMm, expectedBlankR),
      -2,
    );
    expect(blank.cutContour).toHaveLength(36);
    expect(blank.alignmentNotches).toEqual([
      { id: 'blank-mid-bottom', position: [t.preMoldBlankLengthMm * 0.5, 0], normal: [0, 1], depthMm: 2.0, kind: 'center-v' },
      { id: 'blank-mid-top', position: [t.preMoldBlankLengthMm * 0.5, t.preMoldBlankWidthMm], normal: [0, -1], depthMm: 2.0, kind: 'center-v' },
      { id: 'blank-mid-left', position: [0, t.preMoldBlankWidthMm * 0.5], normal: [1, 0], depthMm: 2.0, kind: 'registration' },
      { id: 'blank-mid-right', position: [t.preMoldBlankLengthMm, t.preMoldBlankWidthMm * 0.5], normal: [-1, 0], depthMm: 2.0, kind: 'registration' },
    ]);

    // Post-mold trim cut & net contour bbox, area, and stitch line
    const trimBox = ringBBox(trim.cutContour);
    expect(trimBox.maxX - trimBox.minX).toBeCloseTo(t.finishedTrimLengthMm, 5);
    expect(trimBox.maxY - trimBox.minY).toBeCloseTo(t.finishedTrimWidthMm, 5);
    const expectedTrimR = Math.min(t.baseCornerRadiusMm + 9.0, Math.min(t.finishedTrimLengthMm, t.finishedTrimWidthMm) * 0.45);
    expect(signedPolygonArea(trim.cutContour)).toBeCloseTo(
      roundedRectArea(t.finishedTrimLengthMm, t.finishedTrimWidthMm, expectedTrimR),
      -2,
    );
    const trimNetBox = ringBBox(trim.netContour);
    const expectedStitchL = t.baseFootprintLengthMm + 10.0;
    const expectedStitchW = t.baseFootprintWidthMm + 10.0;
    expect(trimNetBox.minX).toBeCloseTo(4.0, 5);
    expect(trimNetBox.minY).toBeCloseTo(4.0, 5);
    expect(trimNetBox.maxX - trimNetBox.minX).toBeCloseTo(expectedStitchL, 5);
    expect(trimNetBox.maxY - trimNetBox.minY).toBeCloseTo(expectedStitchW, 5);
    expect(signedPolygonArea(trim.netContour)).toBeGreaterThan(0);
    expect(trim.stitchLines).toHaveLength(1);
    expect(trim.stitchLines[0]!.specId).toBe('post-mold-perimeter');
    expect(trim.stitchLines[0]!.name).toBe('Post-Mold Perimeter Stitch');
    expect(trim.stitchLines[0]!.stitchLine.closed).toBe(true);
    expect(trim.stitchLines[0]!.stitchLine.holeCount).toBeGreaterThan(50);

    // Female clamp frame outer bbox (border = 20) & CW cavity hole bbox/area
    const frameOuterBox = ringBBox(frame.cutContour);
    expect(frameOuterBox.maxX - frameOuterBox.minX).toBeCloseTo(t.femaleCavityLengthMm + 40.0, 5);
    expect(frameOuterBox.maxY - frameOuterBox.minY).toBeCloseTo(t.femaleCavityWidthMm + 40.0, 5);
    expect(frame.cutHoles).toHaveLength(1);
    const cavityHole = frame.cutHoles[0]!;
    assertCleanClosedRing(cavityHole);
    expect(signedPolygonArea(cavityHole)).toBeLessThan(0);
    const cavBox = ringBBox(cavityHole);
    expect(cavBox.minX).toBeCloseTo(20.0, 5);
    expect(cavBox.minY).toBeCloseTo(20.0, 5);
    expect(cavBox.maxX - cavBox.minX).toBeCloseTo(t.femaleCavityLengthMm, 5);
    expect(cavBox.maxY - cavBox.minY).toBeCloseTo(t.femaleCavityWidthMm, 5);

    // Large flange (> 20 mm) expands frame border and shallow draw (< 12 mm) clamps frame thickness to 6 mm
    const wideFlangeSet = buildWetMoldPatternSet({ ...BASELINE_A, clampingFlangeMm: 30.0, drawDepthMm: 10.0, topEdgeRadiusMm: 6.0 });
    const wideFrame = wideFlangeSet.patterns[2];
    const wideOuterBox = ringBBox(wideFrame.cutContour);
    expect(wideOuterBox.maxX - wideOuterBox.minX).toBeCloseTo(wideFlangeSet.tooling.femaleCavityLengthMm + 60.0, 5);
    expect(wideFrame.leatherThicknessMm).toBeCloseTo(6.0, 6);

    // Sharp corner geometry (r = 0) & stadium geometry (2 * r === min(w, h))
    const sharpSet = buildWetMoldPatternSet({
      ...BASELINE_A,
      planCornerRadiusMm: 0,
      topEdgeRadiusMm: 0,
      draftAngleDeg: 0,
      clampingFlangeMm: 0,
      stitchClearanceMm: 5.0,
      trimMarginMm: 0,
    });
    expect(sharpSet.patterns[0].cutContour).toHaveLength(4);
    expect(signedPolygonArea(sharpSet.patterns[0].cutContour)).toBeGreaterThan(0);

    const stadiumSet = buildWetMoldPatternSet({
      ...BASELINE_A,
      buckLengthMm: 80,
      buckWidthMm: 50,
      planCornerRadiusMm: 25,
      draftAngleDeg: 0,
      clampingFlangeMm: 30,
    });
    assertCleanClosedRing(stadiumSet.patterns[2].cutHoles[0]!);

    expect(run1.totalCuttingRuleMm).toBeGreaterThan(1500);
    const doc = leatherPatternToExport2DDocument(run1.patterns);
    expect(doc.layers.some((l) => l.operation === 'cut')).toBe(true);
    expect(doc.layers.some((l) => l.operation === 'stitch')).toBe(true);

    // K-08 3x byte-identical LF-only zero-timestamp determinism & complete Markdown field coverage
    for (const text of [run1.calculationSheetMarkdown, run1.reportJson]) {
      expect(text).not.toContain('\r');
      expect(text.endsWith('\n')).toBe(true);
      expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
    }
    expect(sha256(run1.calculationSheetMarkdown)).toBe(sha256(run2.calculationSheetMarkdown));
    expect(sha256(run2.calculationSheetMarkdown)).toBe(sha256(run3.calculationSheetMarkdown));
    expect(sha256(run1.reportJson)).toBe(sha256(run2.reportJson));
    expect(sha256(run2.reportJson)).toBe(sha256(run3.reportJson));

    const mdBase = run1.calculationSheetMarkdown;
    for (const token of [
      '# Wet-Molding Positive/Negative Tooling Calculation Sheet (EQ-LEATH-016)',
      '- Status: `PASS` | Source: `reference-default` | CO2 Laser Safe: `true`',
      '- Cavity Clearance: `t_wet = 2.380 mm`, `g_rec = 2.730 mm`, `g_eval = 2.730 mm` (`ok`)',
      '- Drafted Buck Base:',
      '- Female Clamp Cavity:',
      '- Sidewall Draw & Strain:',
      'UNMEASURED (TODO-OWNER: run Measurement Kit Test 4)',
      '- Flange Hoop Strain:',
      '- Presser-Foot Clearance:',
      '- Pattern Envelopes:',
      'unmeasured_pressure_todo_owner (TODO-OWNER: supply formingPressureMpa)',
      '## Warnings',
    ]) {
      expect(mdBase).toContain(token);
    }

    const mdOwnerPass = renderWetMoldCalculationMarkdown(
      evaluateWetMoldTooling({ ...BASELINE_A, measuredWetStretchLimitPct: 20, formingPressureMpa: 0.5 }),
    );
    expect(mdOwnerPass).toContain('PASS (within owner Test 4 limit)');
    expect(mdOwnerPass).toContain('fits_20t_and_40t (3.068 kN / 0.3449 tons)');
    const mdOwnerFail = renderWetMoldCalculationMarkdown(
      evaluateWetMoldTooling({ ...BASELINE_A, measuredWetStretchLimitPct: 12 }),
    );
    expect(mdOwnerFail).toContain('- Status: `FAIL`');
    expect(mdOwnerFail).toContain('FAIL (exceeds owner Test 4 limit)');
    expect(JSON.parse(serializeWetMoldReportJson(t)).femaleCavityLengthMm).toBeCloseTo(127.53768, 6);
  });

  it('rejects every invalid wet-molding parameter with specific error code and message', () => {
    const badCases: readonly (readonly [WetMoldBuckInput, string])[] = [
      [{ ...BASELINE_A, buckLengthMm: 0 }, 'buckLengthMm'],
      [{ ...BASELINE_A, buckWidthMm: -10 }, 'buckWidthMm'],
      [{ ...BASELINE_A, drawDepthMm: Number.NaN }, 'drawDepthMm'],
      [{ ...BASELINE_A, topEdgeRadiusMm: -1 }, 'topEdgeRadiusMm'],
      [{ ...BASELINE_A, topEdgeRadiusMm: 16 }, 'topEdgeRadiusMm must be < drawDepthMm'],
      [{ ...BASELINE_A, planCornerRadiusMm: -0.1 }, 'planCornerRadiusMm'],
      [{ ...BASELINE_A, planCornerRadiusMm: 26 }, '2 * planCornerRadiusMm'],
      [{ ...BASELINE_A, dryThicknessMm: 0 }, 'dryThicknessMm'],
      [{ ...BASELINE_A, draftAngleDeg: -1 }, 'draftAngleDeg'],
      [{ ...BASELINE_A, draftAngleDeg: 26 }, 'draftAngleDeg'],
      [{ ...BASELINE_A, wetCompressionRatio: -0.01 }, 'wetCompressionRatio'],
      [{ ...BASELINE_A, wetCompressionRatio: 0.45 }, 'wetCompressionRatio'],
      [{ ...BASELINE_A, slideClearanceMm: -0.1 }, 'slideClearanceMm'],
      [{ ...BASELINE_A, candidateCavityGapMm: 0 }, 'candidateCavityGapMm'],
      [{ ...BASELINE_A, baseFilletRadiusMm: -1 }, 'baseFilletRadiusMm'],
      [{ ...BASELINE_A, neutralAxisFactor: 0.25 }, 'neutralAxisFactor'],
      [{ ...BASELINE_A, neutralAxisFactor: 0.65 }, 'neutralAxisFactor'],
      [{ ...BASELINE_A, flangeSlipFraction: -0.1 }, 'flangeSlipFraction'],
      [{ ...BASELINE_A, flangeSlipFraction: 0.99 }, 'flangeSlipFraction'],
      [{ ...BASELINE_A, dryShrinkageFraction: -0.01 }, 'dryShrinkageFraction'],
      [{ ...BASELINE_A, dryShrinkageFraction: 0.2 }, 'dryShrinkageFraction'],
      [{ ...BASELINE_A, stitchClearanceMm: -1 }, 'stitchClearanceMm'],
      [{ ...BASELINE_A, trimMarginMm: -1 }, 'trimMarginMm'],
      [{ ...BASELINE_A, clampingFlangeMm: -1 }, 'clampingFlangeMm'],
      [{ ...BASELINE_A, presserFootHalfWidthMm: 0 }, 'presserFootHalfWidthMm'],
      [{ ...BASELINE_A, stitchPitchMm: 0 }, 'stitchPitchMm'],
      [{ ...BASELINE_A, measuredWetStretchLimitPct: 0 }, 'measuredWetStretchLimitPct'],
      [{ ...BASELINE_A, formingPressureMpa: -0.5 }, 'formingPressureMpa'],
    ];
    for (const [c, msgToken] of badCases) {
      let caught: unknown;
      try {
        evaluateWetMoldTooling(c);
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(LeatherFormingError);
      expect((caught as LeatherFormingError).code).toBe('INVALID_WET_MOLD_PARAMS');
      expect((caught as LeatherFormingError).message).toContain(msgToken);
    }
  });
});
