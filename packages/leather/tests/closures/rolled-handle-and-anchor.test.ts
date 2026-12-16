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
  buildHandleAndAnchorPatternSet,
  buildLeatherClosureWorkbench,
  DEFAULT_ANCHOR_KNOT_EFFICIENCY,
  DEFAULT_ANCHOR_LOAD_SHARE_FACTOR,
  DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA,
  DEFAULT_HANDLE_CORD_FOOT_MM,
  evaluateDRingChapeAnchor,
  evaluateRolledHandleWrap,
  LeatherClosureError,
  renderLeatherClosureWorkbenchMarkdown,
  serializeLeatherClosureWorkbenchJson,
  type AnchorStitchPatternKind,
  type DRingChapeAnchorInput,
  type LeatherClosureWorkbenchMode,
  type RolledHandleWrapInput,
} from '../../src/closures/index.js';
import { COBRA_CLASS_4_MAX_STACK_MM } from '../../src/dfm/leather-dfm.js';
import { leatherPatternToExport2DDocument } from '../../src/patterns/pattern-schema.js';
import { computePatternCuttingRuleMm } from '../../src/patterns/specialty-cutlist.js';
import { MM_PER_INCH, type Point2D } from '../../src/stitch-line.js';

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

const BASE_L2: RolledHandleWrapInput = {
  coreDiameterMm: 10.0,
  wrapThicknessMm: 1.6,
  wrapNeutralAxisK: 0.45,
  flangeStitchMarginMm: 3.5,
  flangeEdgeMarginMm: 3.0,
  cordFootHalfWidthMm: 2.5,
  archCenterlineRadiusMm: 75.0,
  archSweepDeg: 120.0,
};

const BASE_L3: DRingChapeAnchorInput = {
  chapeWidthMm: 25.0,
  chapeThicknessMm: 3.2,
  chapeFoldThicknessMm: 2.4,
  chapeNeutralAxisK: 0.45,
  dRingInnerWidthMm: 25.5,
  dRingBarDiameterMm: 4.5,
  anchorFrontLengthMm: 32.0,
  anchorReturnLengthMm: 28.0,
  designLoadN: 400.0,
  stitchPattern: 'box-x',
  sideStitchMarginMm: 3.5,
  boxHeightMm: 24.0,
  stitchPitchMm: MM_PER_INCH / 6,
  needleHoleDiaMm: 1.4,
  threadBreakStrengthN: 133.0,
};

describe('EQ-LEATH-019 rolled-handle core-wrap, arch-bend & D-ring Box-X chape load-path mechanics', () => {
  it('locks canonical constants and verifies BaseL2, Trap L20(a) & Trap L20(b) to <= 1e-6', () => {
    expect(DEFAULT_HANDLE_CORD_FOOT_MM).toBe(2.5);
    expect(DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA).toBe(10.0);
    expect(DEFAULT_ANCHOR_KNOT_EFFICIENCY).toBe(0.7);
    expect(DEFAULT_ANCHOR_LOAD_SHARE_FACTOR).toBe(0.65);
    expect(COBRA_CLASS_4_MAX_STACK_MM).toBe(22.2);

    const b2 = evaluateRolledHandleWrap(BASE_L2);
    expect(b2.sourceTag).toBe('reference-default');
    expect(b2.coreWrapNeutralArcMm).toBeCloseTo(35.93981996, 6);
    expect(b2.handleBlankWidthMm).toBeCloseTo(48.93981996, 6);
    expect(b2.naiveFlatWidthMm).toBeCloseTo(44.41592654, 6);
    expect(b2.neutralAxisWidthPenaltyMm).toBeCloseTo(4.523893421, 6);
    expect(b2.outerGrainWrapStrainPct).toBeCloseTo(15.38461538, 6);
    expect(b2.grainStatus).toBe('ok');
    expect(b2.minFlangeStitchMarginMm).toBeCloseTo(3.0, 6);
    expect(b2.cordFootCollision).toBe(false);
    expect(b2.finishedOuterDiameterMm).toBeCloseTo(13.2, 6);
    expect(b2.archInnerCompressiveStrainPct).toBeCloseTo(-8.8, 6);
    expect(b2.archOuterInnerDiffMm).toBeCloseTo(27.64601535, 6);
    expect(b2.archBendStatus).toBe('ok');
    expect(b2.co2LaserSafe).toBe(true);
    expect(b2.passed).toBe(true);
    expect(b2.warnings).toHaveLength(0);

    const trap20a = evaluateRolledHandleWrap({ ...BASE_L2, coreDiameterMm: 6.0, wrapThicknessMm: 3.2 });
    expect(trap20a.coreWrapNeutralArcMm).toBeCloseTo(27.89734276, 6);
    expect(trap20a.handleBlankWidthMm).toBeCloseTo(40.89734276, 6);
    expect(trap20a.naiveFlatWidthMm).toBeCloseTo(31.84955592, 6);
    expect(trap20a.neutralAxisWidthPenaltyMm).toBeCloseTo(9.047786842, 6);
    expect(trap20a.outerGrainWrapStrainPct).toBeCloseTo(39.63963964, 6);
    expect(trap20a.grainStatus).toBe('wrap-grain-crack-fail');
    expect(trap20a.finishedOuterDiameterMm).toBeCloseTo(12.4, 6);
    expect(trap20a.archInnerCompressiveStrainPct).toBeCloseTo(-8.266666667, 6);
    expect(trap20a.archOuterInnerDiffMm).toBeCloseTo(25.97049927, 6);
    expect(trap20a.archBendStatus).toBe('ok');
    expect(trap20a.passed).toBe(false);
    expect(trap20a.warnings.some((w) => w.includes('outer-grain wrap crack fail'))).toBe(true);

    const trap20b = evaluateRolledHandleWrap({ ...BASE_L2, archCenterlineRadiusMm: 30.0 });
    expect(trap20b.handleBlankWidthMm).toBeCloseTo(48.93981996, 6);
    expect(trap20b.finishedOuterDiameterMm).toBeCloseTo(13.2, 6);
    expect(trap20b.archInnerCompressiveStrainPct).toBeCloseTo(-22.0, 6);
    expect(trap20b.archOuterInnerDiffMm).toBeCloseTo(27.64601535, 6);
    expect(trap20b.grainStatus).toBe('ok');
    expect(trap20b.archBendStatus).toBe('underside-buckle-fail');
    expect(trap20b.passed).toBe(false);
    expect(trap20b.warnings.some((w) => w.includes('arch underside buckle fail'))).toBe(true);
  });

  it('covers rolled-handle warning tiers, straight guard, cord-foot collision, short-arch warn & boundaries', () => {
    const straight = evaluateRolledHandleWrap({ coreDiameterMm: 10.0, wrapThicknessMm: 1.6, archCenterlineRadiusMm: null });
    expect(straight.archBendStatus).toBe('straight-ok');
    expect(straight.archInnerCompressiveStrainPct).toBe(0);
    expect(straight.archOuterInnerDiffMm).toBe(0);
    expect(straight.passed).toBe(true);

    // High wrap grain strain warn (16% < eps <= 22%), pre-curve warn (10% < |eps| <= 18%), short handle length warn
    const warns = evaluateRolledHandleWrap({
      coreDiameterMm: 8.5,
      wrapThicknessMm: 1.8,
      archCenterlineRadiusMm: 50.0,
      archSweepDeg: 180.0,
      handleLengthMm: 120.0,
      cordFootHalfWidthMm: 3.0,
      flangeStitchMarginMm: 3.5,
    });
    expect(warns.sourceTag).toBe('owner-measured');
    expect(warns.grainStatus).toBe('high-wrap-strain-warn');
    expect(warns.archBendStatus).toBe('pre-curve-recommended-warn');
    expect(warns.cordFootCollision).toBe(false);
    expect(warns.passed).toBe(true);
    expect(warns.warnings.some((w) => w.includes('High handle wrap grain strain'))).toBe(true);
    expect(warns.warnings.some((w) => w.includes('Pre-curve rolled handle'))).toBe(true);
    expect(warns.warnings.some((w) => w.includes('Handle blank length'))).toBe(true);

    // Cord-foot collision fails passed; exact grain/arch boundaries (16%, 22%, 10%, 18%)
    const footFail = evaluateRolledHandleWrap({ ...BASE_L2, flangeStitchMarginMm: 2.9 });
    expect(footFail.cordFootCollision).toBe(true);
    expect(footFail.passed).toBe(false);
    expect(footFail.warnings.some((w) => w.includes('Cord-foot flange collision'))).toBe(true);

    const exact10Arch = evaluateRolledHandleWrap({ ...BASE_L2, archCenterlineRadiusMm: 66.0 });
    expect(exact10Arch.archInnerCompressiveStrainPct).toBeCloseTo(-10.0, 6);
    expect(exact10Arch.archBendStatus).toBe('ok');

    const exact18Arch = evaluateRolledHandleWrap({ ...BASE_L2, archCenterlineRadiusMm: 13.2 / 0.36 });
    expect(exact18Arch.archInnerCompressiveStrainPct).toBeCloseTo(-18.0, 6);
    expect(exact18Arch.archBendStatus).toBe('pre-curve-recommended-warn');
    expect(exact18Arch.passed).toBe(true);

    const pvcHandle = evaluateRolledHandleWrap({ ...BASE_L2, materialLabel: 'Vinyl Marine Strap', wrapNeutralAxisK: 0.35 });
    expect(pvcHandle.co2LaserSafe).toBe(false);
    expect(pvcHandle.passed).toBe(true);
    expect(pvcHandle.warnings.some((w) => w.includes('DFM-L04 CO2 laser blocked'))).toBe(true);
    expect(evaluateRolledHandleWrap({ ...BASE_L2, wrapNeutralAxisK: 0.55 }).passed).toBe(true);
  });

  it('matches BaseL3, Trap L21(a/b), Trap L22(a), Trap L22(b-1) & Trap L22(b-2) to <= 1e-6', () => {
    const b3 = evaluateDRingChapeAnchor(BASE_L3);
    expect(b3.sourceTag).toBe('reference-default');
    expect(b3.barLateralClearanceMm).toBeCloseTo(0.5, 6);
    expect(b3.barFitStatus).toBe('ok');
    expect(b3.barWrapNeutralLengthMm).toBeCloseTo(10.46150354, 6);
    expect(b3.barWrapNaiveLengthMm).toBeCloseTo(7.068583471, 6);
    expect(b3.unfoldedChapeBlankLengthMm).toBeCloseTo(70.46150354, 6);
    expect(b3.barBearingStressMpa).toBeCloseTo(3.555555556, 6);
    expect(b3.bearingCapacityN).toBeCloseTo(1125.0, 6);
    expect(b3.bearingSafetyFactor).toBeCloseTo(2.8125, 6);
    expect(b3.foldCrestTensileStressMpa).toBeCloseTo(3.333333333, 6);
    expect(b3.foldCrestCapacityN).toBeCloseTo(2640.0, 6);
    expect(b3.stitchBoxWidthMm).toBeCloseTo(18.0, 6);
    expect(b3.horizontalSegmentCount).toBe(4);
    expect(b3.topRowHoleCount).toBe(5);
    expect(b3.verticalSegmentCount).toBe(6);
    expect(b3.diagonalSpanMm).toBeCloseTo(30.0, 6);
    expect(b3.diagonalSegmentCount).toBe(7);
    expect(b3.totalActiveStitchSegments).toBe(34);
    expect(b3.threadShearCapacityN).toBeCloseTo(4115.02, 6);
    expect(b3.topRowPerforationRatio).toBeCloseTo(0.28, 6);
    expect(b3.topRowNetLeatherWidthMm).toBeCloseTo(18.0, 6);
    expect(b3.leatherNetTearCapacityN).toBeCloseTo(1267.2, 6);
    expect(b3.governingCapacityN).toBeCloseTo(1125.0, 6);
    expect(b3.governingMode).toBe('d-ring-bearing-governed');
    expect(b3.structuralSafetyFactor).toBeCloseTo(2.8125, 6);
    expect(b3.structuralStatus).toBe('ok');
    expect(b3.co2LaserSafe).toBe(true);
    expect(b3.passed).toBe(true);
    expect(b3.warnings).toHaveLength(0);

    const trap21a = evaluateDRingChapeAnchor({
      ...BASE_L3,
      chapeWidthMm: 16.0,
      dRingInnerWidthMm: 16.5,
      dRingBarDiameterMm: 2.5,
      designLoadN: 600.0,
    });
    expect(trap21a.barWrapNeutralLengthMm).toBeCloseTo(7.319910883, 6);
    expect(trap21a.unfoldedChapeBlankLengthMm).toBeCloseTo(67.31991088, 6);
    expect(trap21a.barBearingStressMpa).toBeCloseTo(15.0, 6);
    expect(trap21a.bearingCapacityN).toBeCloseTo(400.0, 6);
    expect(trap21a.foldCrestCapacityN).toBeCloseTo(1689.6, 6);
    expect(trap21a.horizontalSegmentCount).toBe(2);
    expect(trap21a.topRowHoleCount).toBe(3);
    expect(trap21a.verticalSegmentCount).toBe(6);
    expect(trap21a.diagonalSpanMm).toBeCloseTo(25.63201124, 6);
    expect(trap21a.diagonalSegmentCount).toBe(6);
    expect(trap21a.totalActiveStitchSegments).toBe(28);
    expect(trap21a.threadShearCapacityN).toBeCloseTo(3388.84, 6);
    expect(trap21a.topRowPerforationRatio).toBeCloseTo(0.2625, 6);
    expect(trap21a.topRowNetLeatherWidthMm).toBeCloseTo(11.8, 6);
    expect(trap21a.leatherNetTearCapacityN).toBeCloseTo(830.72, 6);
    expect(trap21a.structuralSafetyFactor).toBeCloseTo(0.6666666667, 6);
    expect(trap21a.barFitStatus).toBe('ok');
    expect(trap21a.governingMode).toBe('d-ring-bearing-governed');
    expect(trap21a.structuralStatus).toBe('structural-overload-fail');
    expect(trap21a.passed).toBe(false);

    const trap21b = evaluateDRingChapeAnchor({ ...BASE_L3, chapeWidthMm: 26.5, dRingInnerWidthMm: 25.0 });
    expect(trap21b.barLateralClearanceMm).toBeCloseTo(-1.5, 6);
    expect(trap21b.bearingCapacityN).toBeCloseTo(1192.5, 6);
    expect(trap21b.stitchBoxWidthMm).toBeCloseTo(19.5, 6);
    expect(trap21b.horizontalSegmentCount).toBe(5);
    expect(trap21b.topRowHoleCount).toBe(6);
    expect(trap21b.totalActiveStitchSegments).toBe(36);
    expect(trap21b.threadShearCapacityN).toBeCloseTo(4357.08, 6);
    expect(trap21b.topRowPerforationRatio).toBeCloseTo(0.3169811321, 6);
    expect(trap21b.topRowNetLeatherWidthMm).toBeCloseTo(18.1, 6);
    expect(trap21b.leatherNetTearCapacityN).toBeCloseTo(1274.24, 6);
    expect(trap21b.structuralSafetyFactor).toBeCloseTo(2.98125, 6);
    expect(trap21b.barFitStatus).toBe('chape-jam-fail');
    expect(trap21b.structuralStatus).toBe('ok');
    expect(trap21b.passed).toBe(false);
    expect(trap21b.warnings.some((w) => w.includes('D-ring bar jam'))).toBe(true);

    const trap22a = evaluateDRingChapeAnchor({
      ...BASE_L3,
      chapeThicknessMm: 2.4,
      chapeFoldThicknessMm: 2.0,
      designLoadN: 600.0,
      stitchPitchMm: MM_PER_INCH / 12,
      needleHoleDiaMm: 1.8,
      threadBreakStrengthN: 178.0,
    });
    expect(trap22a.sourceTag).toBe('owner-measured');
    expect(trap22a.barWrapNeutralLengthMm).toBeCloseTo(9.896016859, 6);
    expect(trap22a.unfoldedChapeBlankLengthMm).toBeCloseTo(69.89601686, 6);
    expect(trap22a.horizontalSegmentCount).toBe(9);
    expect(trap22a.topRowHoleCount).toBe(10);
    expect(trap22a.verticalSegmentCount).toBe(11);
    expect(trap22a.diagonalSegmentCount).toBe(14);
    expect(trap22a.totalActiveStitchSegments).toBe(68);
    expect(trap22a.threadShearCapacityN).toBeCloseTo(11014.64, 6);
    expect(trap22a.topRowPerforationRatio).toBeCloseTo(0.72, 6);
    expect(trap22a.topRowNetLeatherWidthMm).toBeCloseTo(7.0, 6);
    expect(trap22a.leatherNetTearCapacityN).toBeCloseTo(369.6, 6);
    expect(trap22a.structuralSafetyFactor).toBeCloseTo(0.616, 6);
    expect(trap22a.governingMode).toBe('leather-perforation-governed');
    expect(trap22a.structuralStatus).toBe('postage-stamp-perforation-fail');
    expect(trap22a.passed).toBe(false);
    expect(trap22a.warnings.some((w) => w.includes('postage-stamp perforation fail'))).toBe(true);

    const trap22b1 = evaluateDRingChapeAnchor({ ...BASE_L3, chapeFoldThicknessMm: 0.4 });
    expect(trap22b1.barWrapNeutralLengthMm).toBeCloseTo(7.634070148, 6);
    expect(trap22b1.unfoldedChapeBlankLengthMm).toBeCloseTo(67.63407015, 6);
    expect(trap22b1.foldCrestTensileStressMpa).toBeCloseTo(20.0, 6);
    expect(trap22b1.foldCrestCapacityN).toBeCloseTo(440.0, 6);
    expect(trap22b1.structuralSafetyFactor).toBeCloseTo(1.1, 6);
    expect(trap22b1.governingMode).toBe('fold-crest-tensile-governed');
    expect(trap22b1.structuralStatus).toBe('structural-overload-fail');
    expect(trap22b1.passed).toBe(false);

    const trap22b2 = evaluateDRingChapeAnchor({
      ...BASE_L3,
      chapeWidthMm: 16.0,
      dRingInnerWidthMm: 16.5,
      dRingBarDiameterMm: 4.5,
      designLoadN: 400.0,
      stitchPattern: 'double-bar',
      threadBreakStrengthN: 44.0,
    });
    expect(trap22b2.bearingCapacityN).toBeCloseTo(720.0, 6);
    expect(trap22b2.horizontalSegmentCount).toBe(2);
    expect(trap22b2.topRowHoleCount).toBe(3);
    expect(trap22b2.diagonalSegmentCount).toBe(0);
    expect(trap22b2.totalActiveStitchSegments).toBe(4);
    expect(trap22b2.threadShearCapacityN).toBeCloseTo(160.16, 6);
    expect(trap22b2.structuralSafetyFactor).toBeCloseTo(0.4004, 6);
    expect(trap22b2.governingMode).toBe('thread-shear-governed');
    expect(trap22b2.structuralStatus).toBe('structural-overload-fail');
    expect(trap22b2.passed).toBe(false);
  });

  it('enforces Reconciliation #2 guards: box-only, phi_perf<=1 clamp, two-tier boxHeightMm, Cobra >22.2 mm stack & strict-< tie-breaks', () => {
    // box-only stitch count = 2*n_h + 2*n_v
    const boxOnly = evaluateDRingChapeAnchor({ ...BASE_L3, stitchPattern: 'box-only' });
    expect(boxOnly.diagonalSegmentCount).toBe(0);
    expect(boxOnly.totalActiveStitchSegments).toBe(20);
    expect(boxOnly.passed).toBe(true);

    // Chape slop warning (> 3.0) vs exact 3.0 & 0.0 ok
    expect(evaluateDRingChapeAnchor({ ...BASE_L3, dRingInnerWidthMm: 25.0 }).barFitStatus).toBe('ok');
    expect(evaluateDRingChapeAnchor({ ...BASE_L3, dRingInnerWidthMm: 28.0 }).barFitStatus).toBe('ok');
    const slop = evaluateDRingChapeAnchor({ ...BASE_L3, dRingInnerWidthMm: 28.1 });
    expect(slop.barFitStatus).toBe('chape-slop-twist-warn');
    expect(slop.passed).toBe(true);
    expect(slop.warnings.some((w) => w.includes('lateral slop warning'))).toBe(true);

    // Low safety margin warn [1.5, 2.5) and exact boundaries 1.5 & 2.5
    const lowSf = evaluateDRingChapeAnchor({ ...BASE_L3, designLoadN: 500.0 });
    expect(lowSf.structuralSafetyFactor).toBeCloseTo(2.25, 6);
    expect(lowSf.structuralStatus).toBe('low-safety-margin-warn');
    expect(lowSf.passed).toBe(true);
    expect(lowSf.warnings.some((w) => w.includes('Low anchor safety margin'))).toBe(true);
    expect(evaluateDRingChapeAnchor({ ...BASE_L3, designLoadN: 1125 / 1.5 }).structuralStatus).toBe('low-safety-margin-warn');
    expect(evaluateDRingChapeAnchor({ ...BASE_L3, designLoadN: 1125 / 2.5 }).structuralStatus).toBe('ok');

    // topRowPerforationRatio clamp to 1.0 & exact 0.45 fail
    const clamped = evaluateDRingChapeAnchor({ ...BASE_L3, stitchPitchMm: 1.5, needleHoleDiaMm: 3.0 });
    expect(clamped.topRowPerforationRatio).toBe(1.0);
    expect(clamped.topRowNetLeatherWidthMm).toBe(0);
    expect(clamped.leatherNetTearCapacityN).toBe(0);
    expect(clamped.structuralStatus).toBe('postage-stamp-perforation-fail');
    const exactPerf = evaluateDRingChapeAnchor({ ...BASE_L3, needleHoleDiaMm: 2.25 });
    expect(exactPerf.topRowPerforationRatio).toBeCloseTo(0.45, 6);
    expect(exactPerf.structuralStatus).toBe('postage-stamp-perforation-fail');

    // Tier-2 boxHeightMm advisory warning (> min(L_anc, L_ret) - 2.0) vs exact boundary (no warn)
    expect(evaluateDRingChapeAnchor({ ...BASE_L3, boxHeightMm: 26.0 }).warnings).toHaveLength(0);
    const tightBox = evaluateDRingChapeAnchor({ ...BASE_L3, boxHeightMm: 26.5 });
    expect(tightBox.passed).toBe(true);
    expect(tightBox.warnings.some((w) => w.includes('Tight boxHeightMm'))).toBe(true);
    const maxBox = evaluateDRingChapeAnchor({ ...BASE_L3, boxHeightMm: 28.0 });
    expect(maxBox.warnings.some((w) => w.includes('Tight boxHeightMm'))).toBe(true);

    // Cobra Class 4 sewn-stack warning (> 22.2 mm) vs exact 22.2 mm (no warn)
    const exactStack = evaluateDRingChapeAnchor({ ...BASE_L3, chapeThicknessMm: 11.1, chapeFoldThicknessMm: 11.1 });
    expect(exactStack.warnings.some((w) => w.includes('Cobra Class 4 stack warning'))).toBe(false);
    const overStack = evaluateDRingChapeAnchor({ ...BASE_L3, chapeThicknessMm: 12.0, chapeFoldThicknessMm: 11.0 });
    expect(overStack.passed).toBe(true);
    expect(overStack.warnings.some((w) => w.includes('Cobra Class 4 stack warning'))).toBe(true);

    // Deterministic strict-< tie-break order: bearing -> leather -> thread -> fold
    const tieBearLeath = evaluateDRingChapeAnchor({
      ...BASE_L3,
      chapeThicknessMm: 1125 / (18 * 22),
      chapeFoldThicknessMm: 2.0,
    });
    expect(tieBearLeath.bearingCapacityN).toBeCloseTo(tieBearLeath.leatherNetTearCapacityN, 6);
    expect(tieBearLeath.governingMode).toBe('d-ring-bearing-governed');

    const tieLeathThread = evaluateDRingChapeAnchor({
      ...BASE_L3,
      allowableBearingMpa: 50.0,
      stitchPattern: 'double-bar',
      threadBreakStrengthN: 1267.2 / (8 * 2 * 0.7 * 0.65),
    });
    expect(tieLeathThread.leatherNetTearCapacityN).toBeCloseTo(tieLeathThread.threadShearCapacityN, 6);
    expect(tieLeathThread.governingMode).toBe('leather-perforation-governed');

    const tieThreadFold = evaluateDRingChapeAnchor({
      ...BASE_L3,
      allowableBearingMpa: 50.0,
      leatherTensileStrengthMpa: 40.0,
      stitchPattern: 'double-bar',
      chapeFoldThicknessMm: 0.5,
      threadBreakStrengthN: (2 * 25 * 0.5 * 40.0) / (8 * 2 * 0.7 * 0.65),
    });
    expect(tieThreadFold.threadShearCapacityN).toBeCloseTo(tieThreadFold.foldCrestCapacityN, 6);
    expect(tieThreadFold.governingMode).toBe('thread-shear-governed');

    // All strength override keys flip sourceTag -> 'owner-measured'
    for (const ov of [
      { ...BASE_L3, allowableBearingMpa: 12.0 },
      { ...BASE_L3, leatherTensileStrengthMpa: 25.0 },
      { ...BASE_L3, threadBreakStrengthN: 150.0 },
      { ...BASE_L3, knotEfficiency: 0.8 },
      { ...BASE_L3, loadShareFactor: 0.75 },
    ]) {
      expect(evaluateDRingChapeAnchor(ov).sourceTag).toBe('owner-measured');
    }
  });

  it('builds CCW handle & chape patterns across all 3 stitch styles, unified 3-mode workbench, Tier-1 exports & K-08 3x', () => {
    const ha1 = buildHandleAndAnchorPatternSet(BASE_L2, BASE_L3);
    const ha2 = buildHandleAndAnchorPatternSet(BASE_L2, BASE_L3);
    expect(ha1.patterns).toHaveLength(2);
    const [hPat, cPat] = ha1.patterns;
    expect(hPat.id).toBe('closure-rolled-handle-blank');
    expect(signedPolygonArea(hPat.cutContour)).toBeGreaterThan(0);
    const hBox = ringBBox(hPat.cutContour);
    expect(hBox.maxX - hBox.minX).toBeCloseTo(260.0, 6);
    expect(hBox.maxY - hBox.minY).toBeCloseTo(48.93981996, 6);
    expect(hPat.foldCreases).toHaveLength(2);
    expect(hPat.stitchLines).toHaveLength(2);
    expect(hPat.alignmentNotches).toHaveLength(2);

    expect(cPat.id).toBe('closure-dring-anchor-chape');
    expect(signedPolygonArea(cPat.cutContour)).toBeGreaterThan(0);
    const cBox = ringBBox(cPat.cutContour);
    expect(cBox.maxX - cBox.minX).toBeCloseTo(70.46150354, 6);
    expect(cBox.maxY - cBox.minY).toBeCloseTo(25.0, 6);
    expect(cPat.foldCreases).toHaveLength(2);
    expect(cPat.skivingZones).toHaveLength(1);
    expect(cPat.stitchLines).toHaveLength(3); // box perimeter + 2 diagonals
    expect(cPat.alignmentNotches).toHaveLength(2);
    expect(ha1.totalCuttingRuleMm).toBeCloseTo(computePatternCuttingRuleMm(hPat) + computePatternCuttingRuleMm(cPat), 6);
    expect(sha256(ha1.calculationSheetMarkdown)).toBe(sha256(ha2.calculationSheetMarkdown));

    // Unskived chape (chapeFoldThicknessMm === chapeThicknessMm) emits 0 skiving zones; double-bar emits 2 stitch lines; box-only emits 1
    const dbl = buildHandleAndAnchorPatternSet(BASE_L2, { ...BASE_L3, chapeFoldThicknessMm: undefined, stitchPattern: 'double-bar' });
    expect(dbl.patterns[1].skivingZones).toHaveLength(0);
    expect(dbl.patterns[1].stitchLines).toHaveLength(2);
    const bOnly = buildHandleAndAnchorPatternSet(BASE_L2, { ...BASE_L3, stitchPattern: 'box-only' });
    expect(bOnly.patterns[1].stitchLines).toHaveLength(1);

    // Unified workbench across all 3 modes with defaults + K-08 3x determinism
    const modes: readonly (readonly [LeatherClosureWorkbenchMode, number])[] = [
      ['zipper-channel-corners', 2],
      ['handle-chape-anchor', 2],
      ['full-closure-workbench', 4],
    ];
    for (const [mode, expectedCount] of modes) {
      const w1 = buildLeatherClosureWorkbench({ mode });
      const w2 = buildLeatherClosureWorkbench({ mode });
      const w3 = buildLeatherClosureWorkbench({ mode });
      expect(w1.mode).toBe(mode);
      expect(w1.patterns).toHaveLength(expectedCount);
      expect(w1.passed).toBe(true);
      expect(w1.co2LaserBlocked).toBe(false);
      expect(w1.zipper !== null).toBe(mode !== 'handle-chape-anchor');
      expect(w1.handle !== null).toBe(mode !== 'zipper-channel-corners');
      expect(w1.anchor !== null).toBe(mode !== 'zipper-channel-corners');
      for (const txt of [w1.calculationSheetMarkdown, w1.reportJson, renderLeatherClosureWorkbenchMarkdown(w1), serializeLeatherClosureWorkbenchJson(w1)]) {
        expect(txt).not.toContain('\r');
        expect(txt.endsWith('\n')).toBe(true);
        expect(txt).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
      }
      expect(sha256(w1.calculationSheetMarkdown)).toBe(sha256(w2.calculationSheetMarkdown));
      expect(sha256(w2.calculationSheetMarkdown)).toBe(sha256(w3.calculationSheetMarkdown));
      expect(sha256(w1.reportJson)).toBe(sha256(w2.reportJson));
      expect(sha256(w2.reportJson)).toBe(sha256(w3.reportJson));
    }

    // Full 4-pattern workbench Tier-1 SVG / DXF / OR-02 Clicker Die / HPGL parity
    const full = buildLeatherClosureWorkbench({ mode: 'full-closure-workbench' });
    for (const token of [
      '# Rolled-Handle & D-Ring Chape Closure Workbench Sheet (EQ-LEATH-018 / EQ-LEATH-019)',
      '- Mode: `full-closure-workbench` | Status: `PASS` | CO2 Laser Blocked: `false`',
      '- Zipper (`size-5`, `reference-default`):',
      '- Rolled Handle (`reference-default`): `W_blank = 48.940 mm`',
      '- D-Ring Chape (`reference-default`): `dW_bar = 0.500 mm` (`ok`), `L_blank = 70.462 mm`, `N_st = 34`',
    ]) {
      expect(full.calculationSheetMarkdown).toContain(token);
    }
    const doc = leatherPatternToExport2DDocument(full.patterns, { precisionProfile: 'leather' });
    expect(exportToSvg(doc, { palette: 'lightburn-default', marginMm: 0 }).content).toContain('<svg');
    expect(exportToDxf(doc, { version: 'AC1009' }).content).toContain('AC1009');
    expect(exportToDxf(doc, { version: 'AC1015' }).content).toContain('AC1015');
    const die = exportClickerDie(doc);
    expect(die.ok).toBe(true);
    expect(die.report.kerfEnforcedMm).toBe(0);
    expect(die.report.openContourIds).toHaveLength(0);
    expect(die.report.totalRuleLengthMm).toBeCloseTo(full.totalCuttingRuleMm, 4);
    expect(die.report.tonnageStatus).toBe('unknown_factor');
    expect(parseHpgl(exportToHpgl(doc).content).strokes.length).toBeGreaterThan(0);

    // DFM-L04 non-falsifying co2LaserBlocked on workbench
    const pvcWb = buildLeatherClosureWorkbench({
      mode: 'full-closure-workbench',
      anchor: { ...BASE_L3, materialLabel: 'Chrome-Tan Bridle' },
    });
    expect(pvcWb.co2LaserBlocked).toBe(true);
    expect(pvcWb.passed).toBe(true);
    expect(pvcWb.calculationSheetMarkdown).toContain('CO2 Laser Blocked: `true`');
    expect(pvcWb.calculationSheetMarkdown).toContain('## Warnings');

    const failWb = buildLeatherClosureWorkbench({
      mode: 'handle-chape-anchor',
      handle: { ...BASE_L2, archCenterlineRadiusMm: 30.0 },
    });
    expect(failWb.passed).toBe(false);
    expect(failWb.calculationSheetMarkdown).toContain('Status: `FAIL`');
  });

  it('rejects every invalid rolled-handle, D-ring anchor & workbench parameter with exact error codes', () => {
    const badHandle: readonly (readonly [RolledHandleWrapInput, string])[] = [
      [{ ...BASE_L2, coreDiameterMm: 0 }, 'coreDiameterMm'],
      [{ ...BASE_L2, coreDiameterMm: Number.NaN }, 'coreDiameterMm'],
      [{ ...BASE_L2, wrapThicknessMm: 0 }, 'wrapThicknessMm'],
      [{ ...BASE_L2, handleLengthMm: 0 }, 'handleLengthMm'],
      [{ ...BASE_L2, wrapNeutralAxisK: 0.34 }, 'wrapNeutralAxisK'],
      [{ ...BASE_L2, wrapNeutralAxisK: 0.56 }, 'wrapNeutralAxisK'],
      [{ ...BASE_L2, flangeStitchMarginMm: 0 }, 'flangeStitchMarginMm'],
      [{ ...BASE_L2, flangeEdgeMarginMm: 0 }, 'flangeEdgeMarginMm'],
      [{ ...BASE_L2, flangeEdgeMarginMm: -1 }, 'flangeEdgeMarginMm'],
      [{ ...BASE_L2, cordFootHalfWidthMm: 0 }, 'cordFootHalfWidthMm'],
      [{ ...BASE_L2, archCenterlineRadiusMm: 6.6 }, 'archCenterlineRadiusMm'],
      [{ ...BASE_L2, archCenterlineRadiusMm: Number.POSITIVE_INFINITY }, 'archCenterlineRadiusMm'],
      [{ ...BASE_L2, archSweepDeg: 0 }, 'archSweepDeg'],
      [{ ...BASE_L2, archSweepDeg: 181 }, 'archSweepDeg'],
      [{ ...BASE_L2, archSweepDeg: Number.NaN }, 'archSweepDeg'],
      [{ ...BASE_L2, stitchPitchMm: 0 }, 'stitchPitchMm'],
    ];
    for (const [c, token] of badHandle) {
      let caught: unknown;
      try { evaluateRolledHandleWrap(c); } catch (e) { caught = e; }
      expect(caught).toBeInstanceOf(LeatherClosureError);
      expect((caught as LeatherClosureError).code).toBe('INVALID_ROLLED_HANDLE_PARAMS');
      expect((caught as LeatherClosureError).message).toContain(token);
    }

    const badAnchor: readonly (readonly [DRingChapeAnchorInput, string])[] = [
      [{ ...BASE_L3, chapeWidthMm: 0 }, 'chapeWidthMm'],
      [{ ...BASE_L3, chapeThicknessMm: 0 }, 'chapeThicknessMm'],
      [{ ...BASE_L3, chapeFoldThicknessMm: 0 }, 'chapeFoldThicknessMm'],
      [{ ...BASE_L3, chapeFoldThicknessMm: 3.3 }, 'chapeFoldThicknessMm must be <= chapeThicknessMm'],
      [{ ...BASE_L3, chapeNeutralAxisK: 0.34 }, 'chapeNeutralAxisK'],
      [{ ...BASE_L3, chapeNeutralAxisK: 0.56 }, 'chapeNeutralAxisK'],
      [{ ...BASE_L3, dRingInnerWidthMm: 0 }, 'dRingInnerWidthMm'],
      [{ ...BASE_L3, dRingBarDiameterMm: 0 }, 'dRingBarDiameterMm'],
      [{ ...BASE_L3, anchorFrontLengthMm: 0 }, 'anchorFrontLengthMm'],
      [{ ...BASE_L3, anchorReturnLengthMm: 0 }, 'anchorReturnLengthMm'],
      [{ ...BASE_L3, designLoadN: 0 }, 'designLoadN'],
      [{ ...BASE_L3, allowableBearingMpa: 0 }, 'allowableBearingMpa'],
      [{ ...BASE_L3, leatherTensileStrengthMpa: 0 }, 'leatherTensileStrengthMpa'],
      [{ ...BASE_L3, stitchPattern: 'zigzag' as AnchorStitchPatternKind }, 'Unsupported stitchPattern'],
      [{ ...BASE_L3, sideStitchMarginMm: 0 }, 'sideStitchMarginMm'],
      [{ ...BASE_L3, sideStitchMarginMm: 12.5 }, '2 * sideStitchMarginMm'],
      [{ ...BASE_L3, boxHeightMm: 0 }, 'boxHeightMm'],
      [{ ...BASE_L3, boxHeightMm: 28.1 }, 'boxHeightMm must be <= min'],
      [{ ...BASE_L3, stitchPitchMm: 0 }, 'stitchPitchMm'],
      [{ ...BASE_L3, needleHoleDiaMm: 0 }, 'needleHoleDiaMm'],
      [{ ...BASE_L3, threadBreakStrengthN: 0 }, 'threadBreakStrengthN'],
      [{ ...BASE_L3, knotEfficiency: 0 }, 'knotEfficiency'],
      [{ ...BASE_L3, knotEfficiency: 1.01 }, 'knotEfficiency'],
      [{ ...BASE_L3, knotEfficiency: Number.NaN }, 'knotEfficiency'],
      [{ ...BASE_L3, loadShareFactor: 0 }, 'loadShareFactor'],
      [{ ...BASE_L3, loadShareFactor: 1.01 }, 'loadShareFactor'],
      [{ ...BASE_L3, loadShareFactor: Number.NaN }, 'loadShareFactor'],
    ];
    for (const [c, token] of badAnchor) {
      let caught: unknown;
      try { evaluateDRingChapeAnchor(c); } catch (e) { caught = e; }
      expect(caught).toBeInstanceOf(LeatherClosureError);
      expect((caught as LeatherClosureError).code).toBe('INVALID_DRING_ANCHOR_PARAMS');
      expect((caught as LeatherClosureError).message).toContain(token);
    }

    let wbErr: unknown;
    try {
      buildLeatherClosureWorkbench({ mode: 'invalid-mode' as LeatherClosureWorkbenchMode });
    } catch (e) {
      wbErr = e;
    }
    expect(wbErr).toBeInstanceOf(LeatherClosureError);
    expect((wbErr as LeatherClosureError).code).toBe('INVALID_CLOSURE_WORKBENCH_PARAMS');
    expect((wbErr as LeatherClosureError).message).toContain('Unsupported closure workbench mode');
  });
});
