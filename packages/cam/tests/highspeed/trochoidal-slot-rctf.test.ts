import { describe, expect, it } from 'vitest';
import { findForbiddenCncCodeTokens } from '@sjcad/interchange';
import { OR08_DEFAULT_OWNER_NOTE } from '../../src/posts/dialects.js';
import {
  DEFAULT_CHIP_CLEAR_LIFT_MM,
  DEFAULT_MAX_RCTF_FACTOR,
  HIGHSPEED_MACHINE_DYNAMICS_PRESETS,
  HIGHSPEED_MATERIAL_KIENZLE_PRESETS,
  HighSpeedCamError,
  computeInternalCornerEngagement,
  computeRadialChipThinningFactor,
  evaluateTrochoidalSlotKinematics,
  generateTrochoidalSlotPlan,
  renderTrochoidalCalculationMarkdown,
  renderTrochoidalSlotSvg,
  serializeTrochoidalReportJson,
  type TrochoidalSlotInput,
} from '../../src/highspeed/index.js';

const expectTol = (actual: number, expected: number, tol = 1e-6): void => {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tol);
};

const BASE_A1: TrochoidalSlotInput = {
  toolDiameterMm: 10,
  fluteCount: 4,
  spindleRpm: 6400,
  slotWidthMm: 16,
  slotLengthMm: 60,
  axialDepthMm: 8.0,
  radialStepoverMm: 1.0,
  targetChipThicknessMm: 0.04,
  materialId: 'al-6061-t6',
  machineId: 'haas-mini-mill',
  applyRctf: true,
  internalCornerRadiusMm: 12.0,
};

const BASE_A2: TrochoidalSlotInput = {
  toolDiameterMm: 10,
  fluteCount: 4,
  spindleRpm: 2165,
  slotWidthMm: 14,
  slotLengthMm: 40,
  axialDepthMm: 10.0,
  radialStepoverMm: 0.8,
  targetChipThicknessMm: 0.024,
  materialId: 'stainless-304-316l',
  machineId: 'haas-mini-mill',
  applyRctf: true,
  internalCornerRadiusMm: null,
};

describe('EQ-CAM-014 — High-Speed Trochoidal Slot Milling, RCTF & Corner Engagement Guard', () => {
  it('locks Hamilton Reconciliation #1a Kienzle material presets & shop machine dynamics presets', () => {
    expect(DEFAULT_MAX_RCTF_FACTOR).toBe(3.5);
    expect(DEFAULT_CHIP_CLEAR_LIFT_MM).toBe(0.25);

    expect(HIGHSPEED_MATERIAL_KIENZLE_PRESETS['al-6061-t6']).toEqual({
      id: 'al-6061-t6', label: 'Aluminum 6061-T6', kc11Mpa: 450, mcExponent: 0.25,
      radialForceRatioKr: 0.3, minChipThicknessMm: 0.01, maxEngagementAngleDeg: 48.0, sourceTag: 'reference-default',
    });
    expect(HIGHSPEED_MATERIAL_KIENZLE_PRESETS['brass-c36000']).toEqual({
      id: 'brass-c36000', label: 'Free-Machining Brass C36000', kc11Mpa: 750, mcExponent: 0.23,
      radialForceRatioKr: 0.3, minChipThicknessMm: 0.01, maxEngagementAngleDeg: 50.0, sourceTag: 'reference-default',
    });
    expect(HIGHSPEED_MATERIAL_KIENZLE_PRESETS['stainless-304-316l']).toEqual({
      id: 'stainless-304-316l', label: 'Stainless Steel 304 / 316L', kc11Mpa: 1900, mcExponent: 0.24,
      radialForceRatioKr: 0.35, minChipThicknessMm: 0.015, maxEngagementAngleDeg: 40.0, sourceTag: 'reference-default',
    });

    const haas = HIGHSPEED_MACHINE_DYNAMICS_PRESETS['haas-mini-mill'];
    expect(haas).toMatchObject({
      id: 'haas-mini-mill', label: 'Haas Mini Mill (NGC Class Default)',
      xTravelMm: 406, yTravelMm: 356, zTravelMm: 381, minSpindleRpm: 500, maxSpindleRpm: 10000,
      spindlePowerKw: 5.6, maxTorqueNm: 45.0, maxFeedMmPerMin: 12700,
      naturalFreqHz: 1200, dampingRatio: 0.035, modalStiffnessNPerM: 1.5e7,
      isManualDroOnly: false, sourceTag: 'reference-default',
    });
    expect(haas.ownerTodoNote).toContain('Haas Mini Mill');

    const tormach = HIGHSPEED_MACHINE_DYNAMICS_PRESETS['tormach-1100mx'];
    expect(tormach).toMatchObject({
      id: 'tormach-1100mx', label: 'Tormach 1100MX (PathPilot Class Default)',
      xTravelMm: 457, yTravelMm: 279, zTravelMm: 413, minSpindleRpm: 250, maxSpindleRpm: 10000,
      spindlePowerKw: 1.5, maxTorqueNm: 8.0, maxFeedMmPerMin: 2794,
      naturalFreqHz: 950, dampingRatio: 0.03, modalStiffnessNPerM: 8.0e6,
      isManualDroOnly: false, sourceTag: 'reference-default',
    });
    expect(tormach.ownerTodoNote).toContain('Tormach 1100MX');

    const bp = HIGHSPEED_MACHINE_DYNAMICS_PRESETS['bridgeport-series-1'];
    expect(bp).toMatchObject({
      id: 'bridgeport-series-1', label: 'Bridgeport Series I Knee Mill (Manual 2/3-Axis DRO)',
      xTravelMm: 762, yTravelMm: 305, zTravelMm: 406, minSpindleRpm: 60, maxSpindleRpm: 4200,
      spindlePowerKw: 1.5, maxTorqueNm: 35.0, maxFeedMmPerMin: 500,
      naturalFreqHz: 650, dampingRatio: 0.045, modalStiffnessNPerM: 6.0e6,
      isManualDroOnly: true, sourceTag: 'reference-default',
    });
    expect(bp.ownerTodoNote).toContain('digital readout only');
  });

  it('matches Baseline A1 (Haas Al 6061-T6 PASS) to <= 1e-6 with exact Haas NGC .nc, 1:1 SVG & 3D segments', () => {
    const plan = generateTrochoidalSlotPlan(BASE_A1);
    const a = plan.analysis;

    expect(a.passed).toBe(true);
    expect(a.chipThinningStatus).toBe('ok');
    expect(a.corner.status).toBe('ok');
    expect(a.corner.recommendedMinToolDiameterMm).toBeNull();
    expect(a.slotStatus).toBe('ok');
    expect(a.isManualDroOnly).toBe(false);
    expect(a.rctfClamped).toBe(false);
    expect(a.feedClampedToMachine).toBe(false);
    expect(a.warnings).toHaveLength(0);

    expectTol(a.radialEngagementRatio, 0.1);
    expectTol(a.engagementAngleDeg, 36.869898);
    expectTol(a.rctfExact, 1.666667);
    expectTol(a.rctfApplied, 1.666667);
    expectTol(a.programmedChipLoadMm, 0.066667);
    expectTol(a.actualChipLoadMm, 0.066667);
    expectTol(a.programmedLinearFeedMmPerMin, 1706.666667);
    expectTol(a.trochoidalLoopCenterFeedMmPerMin, 640.0);
    expectTol(a.achievedMaxChipThicknessMm, 0.04);
    expectTol(a.averageChipThicknessMm, 0.02072);
    expectTol(a.surfaceSpeedMPerMin, (Math.PI * 10 * 6400) / 1000);
    expectTol(a.corner.cornerEngagementAngleDeg, 47.822581);
    expectTol(a.corner.kinematicArcFeedFactor, 0.583333);
    expectTol(a.corner.throttledCornerFeedMmPerMin, 767.546008);
    expectTol(a.loopRadiusMm, 3.0);
    expectTol(a.slotWidthRatio, 1.6);
    expect(a.loopCount).toBe(44);
    expectTol(a.actualStepPitchMm, 1.0);
    expectTol(a.helixEntryRadiusMm, 2.55);
    expectTol(a.totalCutLengthMm, Math.hypot(2 * Math.PI * 2.55 * 4, 8) + 44 * Math.PI * 3);
    expectTol(a.totalReturnLengthMm, 44 * (Math.hypot(1, 6) + 0.5));
    expectTol(a.estimatedCycleTimeSec, 49.005219);
    expectTol(a.mrrInstantaneousCm3PerMin, 13.653333);
    expectTol(a.mrrAverageCycleCm3PerMin, 8.864969);

    // Exact Haas NGC .nc mm lines (Hamilton Reconciliation #3)
    expect(plan.fileExtension).toBe('.nc');
    expect(plan.filename).toBe('trochoidal-slot-haas-ngc.nc');
    const ncLines = plan.ncSnippet.split('\n');
    expect(ncLines[0]).toBe('%');
    expect(ncLines[1]).toBe('O9101 (SJ CAD HIGH-SPEED TROCHOIDAL SLOT - HAAS NGC)');
    expect(ncLines[2]).toBe(`(${OR08_DEFAULT_OWNER_NOTE})`);
    expect(ncLines[3]).toBe('G90 G94 G17 G40 G49 G80');
    expect(ncLines[4]).toBe('G21');
    expect(ncLines[5]).toBe('G187 P1 (ROUGHING HSM SMOOTHING)');
    expect(ncLines[6]).toBe('T1 M06');
    expect(ncLines[7]).toBe('S6400 M03');
    expect(ncLines[8]).toBe('G54 G00 X8.000 Y-3.000');
    expect(ncLines[9]).toBe('G43 H01 Z5.000');
    expect(ncLines[10]).toBe('G01 Z-8.000 F640.0');
    expect(ncLines[11]).toBe('G03 X8.000 Y3.000 I0. J3.000 F640.0');
    expect(ncLines[12]).toBe('G01 Z-7.750 F4266.7');
    expect(ncLines[13]).toBe('G01 X9.000 Y-3.000 F4266.7');
    expect(ncLines[14]).toBe('G01 Z-8.000 F640.0');
    expect(ncLines.filter((l) => l.startsWith('G03 '))).toHaveLength(6);
    expect(ncLines.slice(-5)).toEqual(['G00 Z5.000', 'M05', 'G53 G00 Z0.', 'M30', '%']);
    expect(plan.forbiddenCncTokenCount).toBeGreaterThan(0);

    // Haas inch mode exact scaling (1 in === 25.4 mm) & 4 decimal places
    const haasIn = generateTrochoidalSlotPlan({ ...BASE_A1, outputUnits: 'in' });
    const inLines = haasIn.ncSnippet.split('\n');
    expect(inLines[4]).toBe('G20');
    expect(inLines[8]).toBe('G54 G00 X0.3150 Y-0.1181');
    expect(inLines[9]).toBe('G43 H01 Z0.1969');
    expect(inLines[10]).toBe('G01 Z-0.3150 F25.2');
    expect(inLines[11]).toBe('G03 X0.3150 Y0.1181 I0. J0.1181 F25.2');
    expect(inLines[12]).toBe('G01 Z-0.3051 F168.0');
    expect(inLines[13]).toBe('G01 X0.3543 Y-0.1181 F168.0');
    expect(inLines[14]).toBe('G01 Z-0.3150 F25.2');
    expect(inLines.slice(-5)).toEqual(['G00 Z0.1969', 'M05', 'G53 G00 Z0.', 'M30', '%']);

    // Exact 3D segment counts, helix start/end, loop arc coordinates, lift/return chords & boundingBox
    const { rapidSegments: rs, cutSegments: cs, boundingBox: bb, arcCount } = plan.segments;
    // helixTurns=4 -> 48 cut segs; 44 loops * 12 = 528 cut segs -> total 576 cut segs * 6 = 3456 numbers
    expect(cs).toHaveLength((4 * 12 + 44 * 12) * 6);
    // 1 entry rapid + 44 loopStart rapids + 43*(lift+chord) + 1 final retract = 132 rapid segs * 6 = 792
    expect(rs).toHaveLength((1 + 44 + 43 * 2 + 1) * 6);
    expect(arcCount).toBe(48);
    // First rapid: (8+2.55, 0, 5) -> (8+2.55, 0, 0)
    expectTol(rs[0]!, 10.55); expectTol(rs[1]!, 0); expectTol(rs[2]!, 5);
    expectTol(rs[3]!, 10.55); expectTol(rs[4]!, 0); expectTol(rs[5]!, 0);
    // First helix cut seg (s=1/48, ang = 2pi/12 = 30 deg): x = 8 + 2.55*cos(30), y = 2.55*sin(30), z = -8/48
    expectTol(cs[0]!, 10.55); expectTol(cs[1]!, 0); expectTol(cs[2]!, 0);
    expectTol(cs[3]!, 8 + 2.55 * Math.cos(Math.PI / 6));
    expectTol(cs[4]!, 2.55 * Math.sin(Math.PI / 6));
    expectTol(cs[5]!, -8 / 48);
    // First loop cut seg (index 48*6 = 288): starts at (8, -3, -8), s=1 -> ang = -pi/2 + pi/12
    const l0 = 48 * 6;
    expectTol(cs[l0]!, 8); expectTol(cs[l0 + 1]!, -3); expectTol(cs[l0 + 2]!, -8);
    expectTol(cs[l0 + 3]!, 8 + 3 * Math.cos(-Math.PI / 2 + Math.PI / 12));
    expectTol(cs[l0 + 4]!, 3 * Math.sin(-Math.PI / 2 + Math.PI / 12));
    expectTol(cs[l0 + 5]!, -8);
    // First loop lift + chord rapid (after entry rapid [0..5] and loop0 start rapid [6..11]): [12..23]
    expectTol(rs[12]!, 8); expectTol(rs[13]!, 3); expectTol(rs[14]!, -8);
    expectTol(rs[15]!, 8); expectTol(rs[16]!, 3); expectTol(rs[17]!, -7.75);
    expectTol(rs[18]!, 8); expectTol(rs[19]!, 3); expectTol(rs[20]!, -7.75);
    expectTol(rs[21]!, 9); expectTol(rs[22]!, -3); expectTol(rs[23]!, -7.75);
    // Final retract rapid (last 6 elements): (51, 3, -8) -> (51, 3, 5)
    expectTol(rs[rs.length - 6]!, 51); expectTol(rs[rs.length - 5]!, 3); expectTol(rs[rs.length - 4]!, -8);
    expectTol(rs[rs.length - 3]!, 51); expectTol(rs[rs.length - 2]!, 3); expectTol(rs[rs.length - 1]!, 5);
    // Exact bounding box: minX = 8 - 2.55 = 5.45, maxX = 51 + 3 = 54, minY = -3, maxY = 3, minZ = -8, maxZ = 5
    expectTol(bb.min[0], 5.45); expectTol(bb.max[0], 54.0);
    expectTol(bb.min[1], -3.0); expectTol(bb.max[1], 3.0);
    expectTol(bb.min[2], -8.0); expectTol(bb.max[2], 5.0);
  });

  it('renders exact 1:1 mm SVG geometry & attributes for multi-loop slot', () => {
    const twoLoopInput: TrochoidalSlotInput = {
      ...BASE_A1, slotLengthMm: 18, slotWidthMm: 16, radialStepoverMm: 1.0, internalCornerRadiusMm: null,
    };
    const plan = generateTrochoidalSlotPlan(twoLoopInput);
    expect(plan.analysis.loopCount).toBe(2);
    const expectedSvg = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="18.0000mm" height="16.0000mm" viewBox="0 0 18.0000 16.0000" data-slot-length-mm="18.0000" data-slot-width-mm="16.0000">',
      '  <path d="M 8.0000 0 H 10.0000 A 8.0000 8.0000 0 0 1 10.0000 16.0000 H 8.0000 A 8.0000 8.0000 0 0 1 8.0000 0 Z" fill="none" stroke="#94a3b8" stroke-width="0.192"/>',
      '  <circle cx="8.0000" cy="8.0000" r="2.5500" fill="none" stroke="#22c55e" stroke-width="0.192"/>',
      '  <path d="M 8.0000 11.0000 A 3.0000 3.0000 0 0 0 8.0000 5.0000 M 9.0000 11.0000 A 3.0000 3.0000 0 0 0 9.0000 5.0000" fill="none" stroke="#06b6d4" stroke-width="0.192"/>',
      '  <path d="M 8.0000 5.0000 L 9.0000 11.0000" fill="none" stroke="#f59e0b" stroke-width="0.154" stroke-dasharray="0.576 0.384"/>',
      '</svg>',
    ].join('\n');
    expect(plan.svgPreview).toBe(expectedSvg);

    // Also test stroke clamping at tiny W (min 0.08) and huge W (max 0.4)
    const tinySvg = generateTrochoidalSlotPlan({
      ...BASE_A1, toolDiameterMm: 2, slotWidthMm: 4, slotLengthMm: 6, radialStepoverMm: 0.2, internalCornerRadiusMm: null,
    }).svgPreview;
    expect(tinySvg).toContain('stroke-width="0.080"');
    const wideSvg = generateTrochoidalSlotPlan({
      ...BASE_A1, toolDiameterMm: 20, slotWidthMm: 50, slotLengthMm: 60, radialStepoverMm: 2, internalCornerRadiusMm: null,
    }).svgPreview;
    expect(wideSvg).toContain('stroke-width="0.400"');
  });

  it('matches Baseline A2 (Haas 316L Stainless PASS) to <= 1e-6', () => {
    const a = evaluateTrochoidalSlotKinematics(BASE_A2);
    expect(a.passed).toBe(true);
    expect(a.chipThinningStatus).toBe('ok');
    expect(a.corner.status).toBe('straight-slot');
    expect(a.corner.internalCornerRadiusMm).toBeNull();
    expectTol(a.corner.kinematicArcFeedFactor, 1.0);
    expectTol(a.engagementAngleDeg, 32.85988);
    expectTol(a.rctfExact, 1.843024);
    expectTol(a.programmedChipLoadMm, 0.044233);
    expectTol(a.programmedLinearFeedMmPerMin, 383.054202);
    expectTol(a.trochoidalLoopCenterFeedMmPerMin, 109.444058);
    expectTol(a.achievedMaxChipThicknessMm, 0.024);
    expectTol(a.averageChipThicknessMm, 0.01234);
    expectTol(a.loopRadiusMm, 2.0);
    expect(a.loopCount).toBe(33);
    expectTol(a.estimatedCycleTimeSec, 152.922847);
    expectTol(a.mrrInstantaneousCm3PerMin, 3.064434);
    expectTol(a.mrrAverageCycleCm3PerMin, 2.032154);
  });

  it('enforces Trap C1 (a) rubbing FAIL, (b) servo clamp WARN, and (c) D/2 continuity to <= 1e-6', () => {
    const c1a = evaluateTrochoidalSlotKinematics({ ...BASE_A2, applyRctf: false });
    expectTol(c1a.rctfApplied, 1.0);
    expect(c1a.rctfClamped).toBe(false);
    expectTol(c1a.programmedLinearFeedMmPerMin, 207.84);
    expectTol(c1a.achievedMaxChipThicknessMm, 0.013022);
    expect(c1a.chipThinningStatus).toBe('rubbing-work-hardening-fail');
    expect(c1a.passed).toBe(false);
    expect(c1a.warnings).toContain('Achieved h_max (0.0130 mm) < h_min (0.0150 mm): rubbing risk.');

    // Exact boundary h_max === h_min passes (not rubbing)
    const exactHmin = evaluateTrochoidalSlotKinematics({ ...BASE_A1, targetChipThicknessMm: 0.01, internalCornerRadiusMm: null });
    expect(exactHmin.chipThinningStatus).toBe('ok');
    expect(exactHmin.passed).toBe(true);

    // Trap C1(b): micro-stepover 1% D servo clamp WARN
    const c1b = evaluateTrochoidalSlotKinematics({ ...BASE_A1, radialStepoverMm: 0.1, internalCornerRadiusMm: null });
    expectTol(c1b.engagementAngleDeg, 11.478341);
    expectTol(c1b.rctfExact, 5.025189);
    expectTol(c1b.rctfApplied, 3.5);
    expect(c1b.rctfClamped).toBe(true);
    expectTol(c1b.programmedLinearFeedMmPerMin, 3584.0);
    expectTol(c1b.mrrInstantaneousCm3PerMin, 2.8672);
    expect(c1b.chipThinningStatus).toBe('rctf-or-feed-clamped-warn');
    expect(c1b.passed).toBe(true);
    expect(c1b.warnings.some((w) => w.includes('RCTF exact'))).toBe(true);

    // Exact boundary rctfExact === maxRctfFactor is NOT clamped
    const exactRctf = evaluateTrochoidalSlotKinematics({
      ...BASE_A1, maxRctfFactor: 5 / 3, internalCornerRadiusMm: null,
    });
    expect(exactRctf.rctfClamped).toBe(false);
    expect(exactRctf.chipThinningStatus).toBe('ok');

    // Trap C1(c): exact D/2 continuity boundary & > D/2 check (hMax = actualChipLoadMm)
    const c1c = evaluateTrochoidalSlotKinematics({ ...BASE_A1, radialStepoverMm: 5.0, internalCornerRadiusMm: null });
    expectTol(c1c.engagementAngleDeg, 90.0);
    expectTol(c1c.rctfExact, 1.0);
    expectTol(c1c.rctfApplied, 1.0);
    expectTol(c1c.programmedLinearFeedMmPerMin, 1024.0);
    expectTol(c1c.achievedMaxChipThicknessMm, 0.04);
    expectTol(c1c.mrrInstantaneousCm3PerMin, 40.96);

    const overHalf = evaluateTrochoidalSlotKinematics({ ...BASE_A1, radialStepoverMm: 7.5, internalCornerRadiusMm: null });
    expectTol(overHalf.rctfExact, 1.0);
    expectTol(overHalf.achievedMaxChipThicknessMm, 0.04);

    const full = computeRadialChipThinningFactor(10, 10);
    expectTol(full.engagementAngleDeg, 180.0);
    expectTol(full.rctfExact, 1.0);
  });

  it('enforces Trap C2 (a) corner peel WARN, (b) corner choke FAIL & exact boundary checks to <= 1e-6', () => {
    const c2a = evaluateTrochoidalSlotKinematics({ ...BASE_A1, internalCornerRadiusMm: 7.5 });
    expectTol(c2a.corner.cornerEngagementAngleDeg, 63.896119);
    expectTol(c2a.corner.kinematicArcFeedFactor, 0.333333);
    expectTol(c2a.corner.throttledCornerFeedMmPerMin, 328.265245);
    expect(c2a.corner.status).toBe('corner-peel-required-warn');
    expectTol(c2a.corner.recommendedMinToolDiameterMm ?? 0, 12.0);
    expect(c2a.passed).toBe(true);
    expect(c2a.warnings.some((w) => w.includes('Corner angle'))).toBe(true);

    // Exact maxEngagementAngleDeg equality is 'ok'
    const exactCornerAngle = computeInternalCornerEngagement(10, 1, 7.5, 1000, c2a.corner.cornerEngagementAngleDeg);
    expect(exactCornerAngle.status).toBe('ok');
    expect(exactCornerAngle.recommendedMinToolDiameterMm).toBeNull();

    const c2b = evaluateTrochoidalSlotKinematics({ ...BASE_A1, internalCornerRadiusMm: 5.1 });
    expectTol(c2b.corner.cornerEngagementAngleDeg, 180.0);
    expectTol(c2b.corner.kinematicArcFeedFactor, 0.019608);
    expectTol(c2b.corner.throttledCornerFeedMmPerMin, 6.854534);
    expect(c2b.corner.status).toBe('corner-choke-fail');
    expectTol(c2b.corner.recommendedMinToolDiameterMm ?? 0, 1.6 * 5.1);
    expect(c2b.passed).toBe(false);
    expect(c2b.warnings.some((w) => w.includes('chokes cutter'))).toBe(true);

    // Exact boundary R_c === 1.05 * R_t (5.25 mm) -> corner-choke-fail
    const at105 = computeInternalCornerEngagement(10, 1, 5.25, 1000, 48);
    expect(at105.status).toBe('corner-choke-fail');

    // Degenerate R_c === R_t (rp === 0) and a_e >= R_c -> 180 deg, k_arc = 0
    const rpZero = computeInternalCornerEngagement(10, 1, 5.0, 1000, 48);
    expectTol(rpZero.cornerEngagementAngleDeg, 180.0);
    expectTol(rpZero.kinematicArcFeedFactor, 0);
    const aeGeRc = computeInternalCornerEngagement(10, 6.0, 6.0, 1000, 48);
    expectTol(aeGeRc.cornerEngagementAngleDeg, 180.0);
    expect(aeGeRc.status).toBe('corner-peel-required-warn');
  });

  it('enforces Trap C6(a) Bridgeport Series I OR-04 zero-G-code DRO sheet & Tormach PathPilot .ngc headers', () => {
    const bpPlan = generateTrochoidalSlotPlan({
      toolDiameterMm: 10, fluteCount: 4, spindleRpm: 1800, slotWidthMm: 16, slotLengthMm: 60,
      axialDepthMm: 5.0, radialStepoverMm: 1.0, targetChipThicknessMm: 0.03,
      materialId: 'al-6061-t6', machineId: 'bridgeport-series-1',
    });
    expect(bpPlan.analysis.isManualDroOnly).toBe(true);
    expect(bpPlan.analysis.passed).toBe(true);
    expectTol(bpPlan.analysis.programmedLinearFeedMmPerMin, 360.0);
    expectTol(bpPlan.analysis.mrrInstantaneousCm3PerMin, 1.8);
    expectTol(bpPlan.analysis.mrrAverageCycleCm3PerMin, 1.145627);
    expect(bpPlan.fileExtension).toBe('.md');
    expect(bpPlan.filename).toBe('trochoidal-slot-bridgeport-dro.md');
    expect(bpPlan.forbiddenCncTokenCount).toBe(0);
    expect(findForbiddenCncCodeTokens(bpPlan.ncSnippet)).toHaveLength(0);

    const bpLines = bpPlan.ncSnippet.split('\n');
    expect(bpLines[0]).toBe('# Bridgeport Series I Manual Knee-Mill Digital Readout Slot Sheet');
    expect(bpLines[1]).toBe('');
    expect(bpLines[2]).toBe('- **Machine:** Bridgeport Series I Knee Mill (Manual 2/3-Axis DRO) (travel 762 x 305 x 406 mm)');
    expect(bpLines[3]).toBe('- **Policy:** Manual digital readout only; zero numerical control motion codes emitted.');
    expect(bpLines[4]).toBe('- **Cutter:** 10.000 mm (0.3937 in), 4 flutes');
    expect(bpLines[5]).toBe('- **Spindle / Table Feed:** 1800 RPM | 360.00 mm/min (14.173 in/min)');
    expect(bpLines[6]).toBe('- **Slot:** 60.000 x 16.000 x 5.000 mm (2.3622 x 0.6299 x 0.1969 in)');
    expect(bpLines[7]).toBe('- **Stepover:** 1.000 mm (0.0394 in) | **Passes:** 44');
    expect(bpLines[8]).toBe('');
    expect(bpLines[9]).toBe('| Pass | Center X (mm) | Center X (in) | Sweep Y (mm) | Sweep Y (in) | Depth Z (mm) | Depth Z (in) |');
    expect(bpLines[10]).toBe('| :---: | ---: | ---: | :---: | :---: | ---: | ---: |');
    expect(bpLines[11]).toBe('| 1 | 8.000 | 0.3150 | +/-3.000 | +/-0.1181 | -5.000 | -0.1969 |');
    expect(bpLines[12]).toBe('| 2 | 9.000 | 0.3543 | +/-3.000 | +/-0.1181 | -5.000 | -0.1969 |');
    expect(bpLines[18]).toBe('| 8 | 15.000 | 0.5906 | +/-3.000 | +/-0.1181 | -5.000 | -0.1969 |');
    expect(bpLines[19]).toBe('');
    expect(bpLines[20]).toBe('- Finish every handwheel approach in +X / +Y to eliminate Acme leadscrew backlash.');
    expect(bpLines).toHaveLength(21);

    // Tormach PathPilot .ngc mm and in modes (Hamilton Reconciliation #3)
    const tmMm = generateTrochoidalSlotPlan({ ...BASE_A1, machineId: 'tormach-1100mx', outputUnits: 'mm', slotLengthMm: 18 });
    expect(tmMm.fileExtension).toBe('.ngc');
    expect(tmMm.filename).toBe('trochoidal-slot-pathpilot.ngc');
    const tmLines = tmMm.ncSnippet.split('\n');
    expect(tmLines[0]).toBe('(SJ CAD HIGH-SPEED TROCHOIDAL SLOT - TORMACH PATHPILOT)');
    expect(tmLines[1]).toBe(`(${OR08_DEFAULT_OWNER_NOTE})`);
    expect(tmLines[2]).toBe('G90 G94 G17 G40 G49 G80');
    expect(tmLines[3]).toBe('G21');
    expect(tmLines[4]).toBe('G64 P0.05 (PATH BLENDING)');
    expect(tmLines[5]).toBe('T1 M06 G43 H01');
    expect(tmLines[6]).toBe('S6400 M03');
    expect(tmLines[7]).toBe('G54 G00 X8.000 Y-3.000');
    expect(tmLines[8]).toBe('G00 Z5.000');
    expect(tmLines[9]).toBe('G01 Z-8.000 F640.0');
    expect(tmLines[10]).toBe('G03 X8.000 Y3.000 I0. J3.000 F640.0');
    expect(tmLines[11]).toBe('G01 Z-7.750 F2794.0'); // clamped to Tormach maxFeedMmPerMin=2794
    expect(tmLines[12]).toBe('G01 X9.000 Y-3.000 F2794.0');
    expect(tmLines[13]).toBe('G01 Z-8.000 F640.0');
    expect(tmLines[14]).toBe('G03 X9.000 Y3.000 I0. J3.000 F640.0');
    expect(tmLines.slice(-4)).toEqual(['G00 Z5.000', 'M05', 'G53 G0 Z0.', 'M30']);

    const tmIn = generateTrochoidalSlotPlan({ ...BASE_A1, machineId: 'tormach-1100mx', outputUnits: 'in', slotLengthMm: 18 });
    expect(tmIn.ncSnippet).toContain('\nG20\nG64 P0.002 (PATH BLENDING)\n');
  });

  it('covers brass-c36000, slotStatus boundaries, feed clamping & individual machine envelope warnings', () => {
    const brass = generateTrochoidalSlotPlan({ ...BASE_A1, materialId: 'brass-c36000', internalCornerRadiusMm: 11.5 });
    expect(brass.analysis.materialId).toBe('brass-c36000');
    expect(brass.analysis.passed).toBe(true);
    expect(brass.analysis.corner.status).toBe('ok');

    // Exact slotWidthRatio boundaries: < 1.15 fail, === 1.15 warn, < 1.25 warn, === 1.25 ok
    expect(evaluateTrochoidalSlotKinematics({ ...BASE_A1, slotWidthMm: 11.2, internalCornerRadiusMm: null }).slotStatus).toBe('narrow-slot-choke-fail');
    expect(evaluateTrochoidalSlotKinematics({ ...BASE_A1, slotWidthMm: 11.5, internalCornerRadiusMm: null }).slotStatus).toBe('narrow-slot-warn');
    expect(evaluateTrochoidalSlotKinematics({ ...BASE_A1, slotWidthMm: 12.5, internalCornerRadiusMm: null }).slotStatus).toBe('ok');

    const narrowFail = evaluateTrochoidalSlotKinematics({ ...BASE_A1, slotWidthMm: 11.2, internalCornerRadiusMm: null });
    expect(narrowFail.passed).toBe(false);
    expect(narrowFail.warnings.some((w) => w.includes('chip-choke fail'))).toBe(true);

    // Circular pocket (L === W -> L_eff = 0, loopCount = 1, actualStepPitchMm = 0) & chipClearLiftMm = 0 & fluteCount = 1
    const circular = generateTrochoidalSlotPlan({
      ...BASE_A1, fluteCount: 1, slotLengthMm: 16, chipClearLiftMm: 0, internalCornerRadiusMm: null,
    });
    expect(circular.analysis.loopCount).toBe(1);
    expectTol(circular.analysis.actualStepPitchMm, 0);
    expectTol(circular.analysis.totalReturnLengthMm, Math.hypot(1.0, 6.0));
    expect(circular.analysis.estimatedCycleTimeSec).toBeGreaterThan(0);

    // Exact machine boundary equality (no RPM / travel / feed clamping warnings)
    const atExactBounds = evaluateTrochoidalSlotKinematics({
      ...BASE_A1, spindleRpm: 500, slotLengthMm: 406, slotWidthMm: 356, axialDepthMm: 381, internalCornerRadiusMm: null,
    });
    expect(atExactBounds.warnings).toHaveLength(0);
    const atMaxRpm = evaluateTrochoidalSlotKinematics({
      ...BASE_A1, spindleRpm: 10000, targetChipThicknessMm: 0.01, internalCornerRadiusMm: null,
    });
    expect(atMaxRpm.warnings).toHaveLength(0);

    // Exact rawFeed === maxFeedMmPerMin (500 on Bridgeport) -> feedClampedToMachine = false
    const exactFeed = evaluateTrochoidalSlotKinematics({
      ...BASE_A1, machineId: 'bridgeport-series-1', spindleRpm: 2500, radialStepoverMm: 5.0,
      targetChipThicknessMm: 0.05, internalCornerRadiusMm: null, // 2500*4*0.05 = 500
    });
    expect(exactFeed.feedClampedToMachine).toBe(false);

    // Individual axis travel exceedances (X-only, Y-only, Z-only) & RPM low/high
    expect(evaluateTrochoidalSlotKinematics({ ...BASE_A1, slotLengthMm: 407, internalCornerRadiusMm: null }).warnings.some((w) => w.includes('exceeds'))).toBe(true);
    expect(evaluateTrochoidalSlotKinematics({ ...BASE_A1, slotLengthMm: 360, slotWidthMm: 357, internalCornerRadiusMm: null }).warnings.some((w) => w.includes('exceeds'))).toBe(true);
    expect(evaluateTrochoidalSlotKinematics({ ...BASE_A1, axialDepthMm: 382, internalCornerRadiusMm: null }).warnings.some((w) => w.includes('exceeds'))).toBe(true);
    expect(evaluateTrochoidalSlotKinematics({ ...BASE_A1, spindleRpm: 499, internalCornerRadiusMm: null }).warnings.some((w) => w.includes('Spindle RPM'))).toBe(true);
    expect(evaluateTrochoidalSlotKinematics({ ...BASE_A1, spindleRpm: 10001, internalCornerRadiusMm: null }).warnings.some((w) => w.includes('Spindle RPM'))).toBe(true);

    // Feed clamping warning
    const clampedFeed = evaluateTrochoidalSlotKinematics({
      ...BASE_A1, machineId: 'bridgeport-series-1', spindleRpm: 3000, internalCornerRadiusMm: null,
    });
    expect(clampedFeed.feedClampedToMachine).toBe(true);
    expectTol(clampedFeed.programmedLinearFeedMmPerMin, 500);
    expect(clampedFeed.warnings.some((w) => w.includes('Feed clamped'))).toBe(true);
  });

  it('enforces K-08 3x byte-identical LF-only determinism & exact Markdown/JSON structure', () => {
    const runs = [0, 1, 2].map(() => generateTrochoidalSlotPlan(BASE_A1));
    for (let i = 1; i < 3; i++) {
      expect(runs[i]!.svgPreview).toBe(runs[0]!.svgPreview);
      expect(runs[i]!.ncSnippet).toBe(runs[0]!.ncSnippet);
      expect(runs[i]!.calculationSheetMarkdown).toBe(runs[0]!.calculationSheetMarkdown);
      expect(runs[i]!.reportJson).toBe(runs[0]!.reportJson);
    }
    expect(runs[0]!.svgPreview).not.toContain('\r');
    expect(runs[0]!.ncSnippet).not.toContain('\r');
    expect(runs[0]!.calculationSheetMarkdown).not.toContain('\r');
    expect(runs[0]!.reportJson).not.toContain('\r');
    expect(renderTrochoidalSlotSvg(runs[0]!.analysis, BASE_A1)).toBe(runs[0]!.svgPreview);
    expect(renderTrochoidalCalculationMarkdown(runs[0]!.analysis)).toBe(runs[0]!.calculationSheetMarkdown);
    expect(serializeTrochoidalReportJson(runs[0]!.analysis)).toBe(runs[0]!.reportJson);

    // Exact Markdown lines for 0-warning PASS (no Warnings section)
    const mdLines = runs[0]!.calculationSheetMarkdown.split('\n');
    expect(mdLines).toEqual([
      '# High-Speed Trochoidal Slot & RCTF Calculation Sheet (EQ-CAM-014)',
      '',
      '- **Machine:** `haas-mini-mill` | **Material:** `al-6061-t6` | **Source:** `reference-default`',
      '- **Verdict:** PASS (chip: `ok`, corner: `ok`, slot: `ok`)',
      '',
      '| Parameter | Value | Units |',
      '| :--- | ---: | :--- |',
      '| Engagement Angle | 36.869898 | deg |',
      '| Exact / Applied RCTF | 1.666667 / 1.666667 | - |',
      '| Linear / Loop Feed | 1706.666667 / 640.000000 | mm/min |',
      '| Achieved Max / Avg Chip | 0.040000 / 0.020720 | mm |',
      '| Corner Angle / Feed | 47.822581 deg / 767.546008 | mm/min |',
      '| Loop Radius / Loops | 3.000000 mm / 44 | loops |',
      '| Cycle Time / MRR (inst/avg) | 49.005219 s / 13.653333 / 8.864969 | cm^3/min |',
    ]);

    // Exact Markdown warnings section when FAIL
    const warnMd = renderTrochoidalCalculationMarkdown(
      evaluateTrochoidalSlotKinematics({ ...BASE_A2, applyRctf: false }),
    );
    const warnLines = warnMd.split('\n');
    expect(warnLines[3]).toContain('FAIL');
    expect(warnLines.slice(-3)).toEqual([
      '',
      '## Warnings',
      '- Achieved h_max (0.0130 mm) < h_min (0.0150 mm): rubbing risk.',
    ]);
  });

  it('rejects invalid inputs with typed HighSpeedCamError(INVALID_TROCHOIDAL_PARAMS) & non-empty messages', () => {
    const expectInvalid = (fn: () => unknown, msgFragment: string): void => {
      try {
        fn();
        expect.unreachable('Expected HighSpeedCamError');
      } catch (err) {
        expect(err).toBeInstanceOf(HighSpeedCamError);
        expect(err).toBeInstanceOf(RangeError);
        expect((err as HighSpeedCamError).name).toBe('HighSpeedCamError');
        expect((err as HighSpeedCamError).code).toBe('INVALID_TROCHOIDAL_PARAMS');
        expect((err as HighSpeedCamError).message).toContain(msgFragment);
      }
    };
    expectInvalid(() => computeRadialChipThinningFactor(0, 1), 'toolDiameterMm');
    expectInvalid(() => computeRadialChipThinningFactor(10, 0), 'radialStepoverMm');
    expectInvalid(() => computeRadialChipThinningFactor(10, 10.5), 'exceed');
    expectInvalid(() => computeInternalCornerEngagement(10, 1, -2, 1000, 48), 'internalCornerRadiusMm');
    expectInvalid(() => computeInternalCornerEngagement(10, 1, 12, 0, 48), 'straightFeedMmPerMin');
    expectInvalid(() => computeInternalCornerEngagement(10, 1, 12, 1000, 0), 'maxEngagementAngleDeg');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, fluteCount: 0 }), 'fluteCount');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, fluteCount: 2.5 }), 'fluteCount');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, toolDiameterMm: 0 }), 'toolDiameterMm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, spindleRpm: 0 }), 'spindleRpm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, slotWidthMm: 0 }), 'slotWidthMm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, slotLengthMm: 0 }), 'slotLengthMm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, axialDepthMm: 0 }), 'axialDepthMm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, radialStepoverMm: 0 }), 'radialStepoverMm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, targetChipThicknessMm: 0 }), 'targetChipThicknessMm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, slotWidthMm: 10 }), 'slotWidthMm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, slotLengthMm: 12 }), 'slotLengthMm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, chipClearLiftMm: -0.1 }), 'chipClearLiftMm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, maxRctfFactor: 0 }), 'maxRctfFactor');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, entryHelixPitchMm: 0 }), 'entryHelixPitchMm');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, returnFeedFactor: 0 }), 'returnFeedFactor');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, machineId: 'bad' as TrochoidalSlotInput['machineId'] }), 'Unknown');
    expectInvalid(() => evaluateTrochoidalSlotKinematics({ ...BASE_A1, materialId: 'bad' as TrochoidalSlotInput['materialId'] }), 'Unknown');
  });
});
