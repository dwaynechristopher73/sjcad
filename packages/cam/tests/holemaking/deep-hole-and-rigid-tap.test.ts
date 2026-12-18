import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { auditDxf, exportToDxf, exportToSvg, findForbiddenCncCodeTokens } from '@sjcad/interchange';
import {
  HOLEMAKING_MATERIAL_FACTORS_CATALOG,
  HOLEMAKING_TOOL_MATERIAL_CATALOG,
  HolemakingCamError,
  MACHINE_SPINDLE_DECEL_REV_PER_S2,
  buildHolemakingSchematic2D,
  buildHolemakingWorkbench,
  buildParabolicPeckSchedule,
  computeTapDrillDiameterMm,
  evaluateDeepHolePeckDrilling,
  evaluateRigidTapping,
  renderDeepHoleAndTapMarkdown,
  renderHolemakingWorkbenchMarkdown,
  serializeDeepHoleAndTapJson,
  serializeHolemakingWorkbenchJson,
  type DeepHolePeckInput,
  type RigidTapInput,
} from '../../src/holemaking/index.js';

const sha256 = (s: string): string => createHash('sha256').update(s, 'utf8').digest('hex');

const expectRelClose = (actual: number, expected: number, tol = 1e-6): void => {
  const denom = Math.max(1, Math.abs(expected));
  expect(Math.abs(actual - expected) / denom).toBeLessThanOrEqual(tol);
};

const BASE_C2: DeepHolePeckInput = {
  drillDiameterMm: 8.5,
  holeDepthMm: 25,
  drillOverhangMm: 45,
  feedPerRevMm: 0.15,
  spindleRpm: 3500,
  materialId: 'al-6061-t6',
  machineId: 'haas-mini-mill',
  toolMaterialId: 'carbide-solid',
};

const BASE_C3: RigidTapInput = {
  majorDiameterMm: 10,
  pitchMm: 1.5,
  tapStyle: 'cutting-tap',
  tapChamfer: 'bottoming',
  targetThreadPct: 75,
  threadDepthMm: 15,
  holeDepthMm: 22,
  isBlindHole: true,
  spindleRpm: 600,
  materialId: 'al-6061-t6',
  machineId: 'haas-mini-mill',
  toolMaterialId: 'hss-cobalt-m42',
};

describe('EQ-CAM-017 Deep-Hole Peck-Drilling & Rigid-Tapping Overtravel Mechanics', () => {
  it('exposes frozen zero-init-deref reference catalogs matching R37 §4.2', () => {
    expect(Object.isFrozen(HOLEMAKING_TOOL_MATERIAL_CATALOG)).toBe(true);
    expect(Object.isFrozen(HOLEMAKING_MATERIAL_FACTORS_CATALOG)).toBe(true);
    expect(Object.isFrozen(MACHINE_SPINDLE_DECEL_REV_PER_S2)).toBe(true);
    expect(HOLEMAKING_TOOL_MATERIAL_CATALOG['carbide-solid']).toMatchObject({
      id: 'carbide-solid', elasticModulusMpa: 600000, shearModulusMpa: 240000, allowableShearStressMpa: 850, drillCoreRatio: 0.62, sourceTag: 'reference-default',
    });
    expect(HOLEMAKING_TOOL_MATERIAL_CATALOG['hss-cobalt-m42']).toMatchObject({
      id: 'hss-cobalt-m42', elasticModulusMpa: 215000, shearModulusMpa: 82000, allowableShearStressMpa: 620, drillCoreRatio: 0.6, sourceTag: 'reference-default',
    });
    expect(HOLEMAKING_TOOL_MATERIAL_CATALOG['hss-m2']).toMatchObject({
      id: 'hss-m2', elasticModulusMpa: 210000, shearModulusMpa: 80000, allowableShearStressMpa: 550, drillCoreRatio: 0.6, sourceTag: 'reference-default',
    });
    expect(HOLEMAKING_MATERIAL_FACTORS_CATALOG['al-6061-t6']).toMatchObject({
      id: 'al-6061-t6', defaultPointAngleDeg: 118, thrustChiselFactor: 1.5, cuttingTapTorqueFactor: 0.85, formingTapTorqueFactor: 1.25, sourceTag: 'reference-default',
    });
    expect(HOLEMAKING_MATERIAL_FACTORS_CATALOG['brass-c36000']).toMatchObject({
      id: 'brass-c36000', defaultPointAngleDeg: 118, thrustChiselFactor: 1.4, cuttingTapTorqueFactor: 0.8, formingTapTorqueFactor: 1.15, sourceTag: 'reference-default',
    });
    expect(HOLEMAKING_MATERIAL_FACTORS_CATALOG['stainless-304-316l']).toMatchObject({
      id: 'stainless-304-316l', defaultPointAngleDeg: 135, thrustChiselFactor: 1.65, cuttingTapTorqueFactor: 1.15, formingTapTorqueFactor: 1.6, sourceTag: 'reference-default',
    });
    expect(MACHINE_SPINDLE_DECEL_REV_PER_S2['haas-mini-mill']).toBe(80.0);
    expect(MACHINE_SPINDLE_DECEL_REV_PER_S2['tormach-1100mx']).toBe(35.0);
    expect(MACHINE_SPINDLE_DECEL_REV_PER_S2['bridgeport-series-1']).toBe(20.0);
  });

  it('matches canonical BaseC2 (L/D=2.94 G81) & BaseC2-deep (L/D=7.0 G83 316L) + G73/through-hole/defaults to <= 1e-6', () => {
    const r = evaluateDeepHolePeckDrilling(BASE_C2);
    expect(r.machineId).toBe('haas-mini-mill');
    expect(r.materialId).toBe('al-6061-t6');
    expect(r.toolMaterialId).toBe('carbide-solid');
    expect(r.sourceTag).toBe('reference-default');
    expect(r.pointAngleDeg).toBe(118);
    expectRelClose(r.pointHeightMm, 2.553657631);
    expectRelClose(r.totalDrillDepthMm, 25);
    expectRelClose(r.aspectRatioLd, 2.941176471);
    expectRelClose(r.chipThicknessPerLipMm, 0.075 * Math.sin((59 * Math.PI) / 180));
    expectRelClose(r.specificCuttingForceMpa, 893.677449);
    expectRelClose(r.feedRateMmPerMin, 525);
    expectRelClose(r.drillingTorqueNm, 1.210653669);
    expectRelClose(r.cuttingPowerKw, 0.4437277452);
    expectRelClose(r.axialThrustN, 732.5172266);
    expectRelClose(r.coreDiameterMm, 0.62 * 8.5);
    expectRelClose(r.bucklingSafetyFactor, 308.4781483);
    expectRelClose(r.torsionSafetyFactor, 20.17719256);
    expectRelClose(r.torsionalShearStressMpa, 850 / r.torsionSafetyFactor);
    expectRelClose(r.spindlePowerMargin, 5.6 / r.cuttingPowerKw);
    expectRelClose(r.spindleTorqueMargin, 45.0 / r.drillingTorqueNm);
    expect(r.peckTier).toBe('standard-g81');
    expect(r.peckCount).toBe(1);
    expect(r.peckDepthsMm).toEqual([25]);
    expectRelClose(r.estimatedCycleTimeSec, (25 / 525 + 30 / 4000) * 60);
    expect(r.status).toBe('ok');
    expect(r.passed).toBe(true);
    expect(r.warnings).toHaveLength(0);

    // Omitted overhang defaults to max(holeDepth + 15, 4*D): D=10, L=20 => max(35, 40) = 40; D=5, L=20 => max(35, 20) = 35
    const defDrill = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 10, holeDepthMm: 20, feedPerRevMm: 0.15, spindleRpm: 3000,
      materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    expect(defDrill.toolMaterialId).toBe('carbide-solid');
    const expBuck40 = (Math.PI * Math.PI * 600000 * ((Math.PI * Math.pow(6.2, 4)) / 64)) / Math.pow(0.7 * 40, 2);
    expectRelClose(defDrill.eulerBucklingLoadN, expBuck40);
    const defDrillLong = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 5, holeDepthMm: 20, feedPerRevMm: 0.1, spindleRpm: 3000,
      materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    const expBuck35 = (Math.PI * Math.PI * 600000 * ((Math.PI * Math.pow(3.1, 4)) / 64)) / Math.pow(0.7 * 35, 2);
    expectRelClose(defDrillLong.eulerBucklingLoadN, expBuck35);

    const deep = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 6.0, holeDepthMm: 42, drillOverhangMm: 58, feedPerRevMm: 0.08,
      spindleRpm: 1600, materialId: 'stainless-304-316l', machineId: 'haas-mini-mill', toolMaterialId: 'carbide-solid',
    });
    expect(deep.pointAngleDeg).toBe(135);
    expectRelClose(deep.pointHeightMm, 1.242640687);
    expectRelClose(deep.aspectRatioLd, 7.0);
    expectRelClose(deep.specificCuttingForceMpa, 4192.871185);
    expectRelClose(deep.drillingTorqueNm, 1.509433626);
    expectRelClose(deep.axialThrustN, 1533.988317);
    expectRelClose(deep.bucklingSafetyFactor, 22.01499215);
    expectRelClose(deep.torsionSafetyFactor, 5.691983266);
    expect(deep.peckTier).toBe('deep-peck-g83');
    expect(deep.peckCount).toBe(17);
    expectRelClose(deep.peckDepthsMm[0]!, 6.0);
    expectRelClose(deep.peckDepthsMm[deep.peckCount - 1]!, 42.0);
    const deepRet = deep.peckDepthsMm.reduce((s, z) => s + 2 * z, 0) + 5.0;
    expectRelClose(deep.estimatedCycleTimeSec, (42 / deep.feedRateMmPerMin + deepRet / 4000) * 60);
    expect(deep.status).toBe('ok');
    expect(deep.passed).toBe(true);

    // Through-hole Z travel & chip-break G73 tier (3 < L/D <= 5) + exact G73 decay (1.5D, 0.80, 0.50D) & cycle time
    const thru = evaluateDeepHolePeckDrilling({ ...BASE_C2, holeDepthMm: 34, drillOverhangMm: 55, isThroughHole: true, throughBreakoutMarginMm: 2.0 });
    expect(thru.peckTier).toBe('chip-break-g73');
    expectRelClose(thru.totalDrillDepthMm, 34 + thru.pointHeightMm + 2.0);
    expectRelClose(thru.peckDepthsMm[0]!, 1.5 * 8.5);
    expectRelClose(thru.peckDepthsMm[1]! - thru.peckDepthsMm[0]!, 1.5 * 8.5 * 0.8);
    const g73Ret = (thru.peckCount - 1) * 1.5 + thru.totalDrillDepthMm + 5.0;
    expectRelClose(thru.estimatedCycleTimeSec, (thru.totalDrillDepthMm / thru.feedRateMmPerMin + g73Ret / 4000) * 60);

    // Exact L/D tier boundaries: 3.0, 5.0, 10.0, 12.0
    expect(buildParabolicPeckSchedule(5, 15, 3.0).peckTier).toBe('standard-g81');
    expect(buildParabolicPeckSchedule(5, 25, 5.0).peckTier).toBe('chip-break-g73');
    expect(buildParabolicPeckSchedule(5, 50, 10.0).peckTier).toBe('deep-peck-g83');
    expect(buildParabolicPeckSchedule(5, 60, 12.0, false).peckTier).toBe('gundrill-pilot-required-warn');
    expect(buildParabolicPeckSchedule(5, 65, 13.0, false).peckTier).toBe('extreme-ld-risk-fail');
    expect(buildParabolicPeckSchedule(5, 65, 13.0, true).peckTier).toBe('gundrill-pilot-required-warn');
  });

  it('catches Trap C10a/b/c, TSC pilot warn, torsion fail, marginal warns, Bridgeport DRO warning & overrides', () => {
    const c10a = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 3.0, holeDepthMm: 24, drillOverhangMm: 65, feedPerRevMm: 0.07,
      spindleRpm: 2000, materialId: 'stainless-304-316l', machineId: 'haas-mini-mill',
      toolMaterialId: 'hss-m2', piloted: false,
    });
    expectRelClose(c10a.aspectRatioLd, 8.0);
    expectRelClose(c10a.axialThrustN, 692.9759723);
    expectRelClose(c10a.eulerBucklingLoadN, 63.19638768);
    expectRelClose(c10a.bucklingSafetyFactor, 0.09119564055);
    expectRelClose(c10a.torsionSafetyFactor, 1.847268162);
    expect(c10a.peckCount).toBe(20);
    expect(c10a.status).toBe('drill-buckling-fail');
    expect(c10a.passed).toBe(false);
    expect(c10a.warnings[0]).toContain('drill-buckling-fail');

    const c10b = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 12.0, holeDepthMm: 25, drillOverhangMm: 55, feedPerRevMm: 0.15,
      spindleRpm: 1200, materialId: 'stainless-304-316l', machineId: 'tormach-1100mx', toolMaterialId: 'carbide-solid',
    });
    expectRelClose(c10b.specificCuttingForceMpa, 3605.71349);
    expectRelClose(c10b.drillingTorqueNm, 9.735426423);
    expectRelClose(c10b.cuttingPowerKw, 1.223389765);
    expectRelClose(c10b.axialThrustN, 4946.898667);
    expectRelClose(c10b.bucklingSafetyFactor, 121.4669603);
    expectRelClose(c10b.torsionSafetyFactor, 7.060129116);
    expect(c10b.status).toBe('drill-spindle-overload-fail');
    expect(c10b.passed).toBe(false);

    // Power-only overload (torque <= 8.0 but power > 1.5 kW on Tormach at high RPM)
    const pwrFail = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 10.0, holeDepthMm: 20, drillOverhangMm: 40, feedPerRevMm: 0.12,
      spindleRpm: 4500, materialId: 'stainless-304-316l', machineId: 'tormach-1100mx',
    });
    expect(pwrFail.drillingTorqueNm).toBeLessThanOrEqual(8.0);
    expect(pwrFail.cuttingPowerKw).toBeGreaterThan(1.5);
    expect(pwrFail.status).toBe('drill-spindle-overload-fail');

    // Trap C10c + Reconciliation #2 (>10D exact triplet (1.0D, 0.75, 0.35D) => pecks = 37, q1 = 4.0)
    const c10c = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 4.0, holeDepthMm: 56, drillOverhangMm: 70, feedPerRevMm: 0.05,
      spindleRpm: 2500, materialId: 'al-6061-t6', machineId: 'haas-mini-mill', throughSpindleCoolant: false,
    });
    expectRelClose(c10c.aspectRatioLd, 14.0);
    expect(c10c.peckCount).toBe(37);
    expectRelClose(c10c.peckDepthsMm[0]!, 4.0);
    expectRelClose(c10c.peckDepthsMm[1]! - c10c.peckDepthsMm[0]!, 3.0);
    expectRelClose(c10c.peckDepthsMm[4]! - c10c.peckDepthsMm[3]!, 1.4); // exact 0.35 * D floor!
    expectRelClose(c10c.bucklingSafetyFactor, 30.28429658);
    expect(c10c.peckTier).toBe('extreme-ld-risk-fail');
    expect(c10c.status).toBe('extreme-ld-risk-fail');
    expect(c10c.passed).toBe(false);

    // Same >12D with TSC => gundrill-pilot-required-warn & marginal-drill-warn (passed: true), same 37 pecks
    const withTsc = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 4.0, holeDepthMm: 56, drillOverhangMm: 70, feedPerRevMm: 0.05,
      spindleRpm: 2500, materialId: 'al-6061-t6', machineId: 'haas-mini-mill', throughSpindleCoolant: true,
    });
    expect(withTsc.peckTier).toBe('gundrill-pilot-required-warn');
    expect(withTsc.peckCount).toBe(37);
    expect(withTsc.status).toBe('marginal-drill-warn');
    expect(withTsc.passed).toBe(true);

    // Drill torsion fail & marginal torsion warn (1.5 <= SF_t < 2.2)
    const torFail = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 3.0, holeDepthMm: 6, drillOverhangMm: 15, feedPerRevMm: 0.14,
      spindleRpm: 1200, materialId: 'stainless-304-316l', machineId: 'haas-mini-mill', toolMaterialId: 'hss-m2', piloted: true,
    });
    expect(torFail.status).toBe('drill-torsion-fail');
    expect(torFail.passed).toBe(false);
    const torWarn = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 3.0, holeDepthMm: 6, drillOverhangMm: 15, feedPerRevMm: 0.07,
      spindleRpm: 1200, materialId: 'stainless-304-316l', machineId: 'haas-mini-mill', toolMaterialId: 'hss-m2', piloted: true,
    });
    expect(torWarn.torsionSafetyFactor).toBeGreaterThanOrEqual(1.5);
    expect(torWarn.torsionSafetyFactor).toBeLessThan(2.2);
    expect(torWarn.status).toBe('marginal-drill-warn');

    // Marginal drill warn via buckling (1.5 <= SF_b < 2.2) AND via spindleTorqueMargin < 1.25
    const buckWarn = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 4.0, holeDepthMm: 20, drillOverhangMm: 56, feedPerRevMm: 0.05,
      spindleRpm: 2000, materialId: 'al-6061-t6', machineId: 'haas-mini-mill', toolMaterialId: 'hss-m2', piloted: false,
    });
    expect(buckWarn.bucklingSafetyFactor).toBeGreaterThanOrEqual(1.5);
    expect(buckWarn.bucklingSafetyFactor).toBeLessThan(2.2);
    expect(buckWarn.status).toBe('marginal-drill-warn');
    const trqWarn = evaluateDeepHolePeckDrilling({
      drillDiameterMm: 10.5, holeDepthMm: 20, drillOverhangMm: 45, feedPerRevMm: 0.14,
      spindleRpm: 1000, materialId: 'stainless-304-316l', machineId: 'tormach-1100mx', toolMaterialId: 'carbide-solid',
    });
    expect(trqWarn.spindleTorqueMargin).toBeGreaterThanOrEqual(1.0);
    expect(trqWarn.spindleTorqueMargin).toBeLessThan(1.25);
    expect(trqWarn.status).toBe('marginal-drill-warn');

    // Bridgeport drill DRO warning + owner-calibrated overrides
    const bpDrill = evaluateDeepHolePeckDrilling({ ...BASE_C2, machineId: 'bridgeport-series-1' });
    expect(bpDrill.warnings.some((w) => w.includes('Bridgeport'))).toBe(true);
    const calKc = evaluateDeepHolePeckDrilling({ ...BASE_C2, kc11OverrideMpa: 500 });
    expect(calKc.sourceTag).toBe('owner-calibrated');
    expectRelClose(calKc.drillingTorqueNm, evaluateDeepHolePeckDrilling(BASE_C2).drillingTorqueNm * (500 / 450));
    const calChisel = evaluateDeepHolePeckDrilling({ ...BASE_C2, chiselFactorOverride: 1.8 });
    expect(calChisel.sourceTag).toBe('owner-calibrated');
    expectRelClose(calChisel.axialThrustN, evaluateDeepHolePeckDrilling(BASE_C2).axialThrustN * (1.8 / 1.5));
  });

  it('matches canonical BaseC3, BaseC3-form, Trap C11a/b/c, Trap C12a/b/c & BaseC3-cal + boundaries to <= 1e-6', () => {
    const c3 = evaluateRigidTapping(BASE_C3);
    expect(c3.sourceTag).toBe('reference-default');
    expect(c3.isManualDroOnly).toBe(false);
    expect(c3.rigidTapSupported).toBe(true);
    expect(c3.tapStyle).toBe('cutting-tap');
    expect(c3.tapChamfer).toBe('bottoming');
    expectRelClose(c3.recommendedTapDrillMm, 8.538582131);
    expectRelClose(c3.actualPilotDrillMm, 8.538582131);
    expectRelClose(c3.actualThreadPct, 75);
    expectRelClose(c3.synchronizedFeedMmPerMin, 900);
    expectRelClose(c3.tapTorqueNm, 2.1515625);
    expectRelClose(c3.tapPowerKw, (2 * Math.PI * 600 * 2.1515625) / 60000);
    expectRelClose(c3.tapCoreDiameterMm, 6.030865705);
    expectRelClose(c3.tapShearSafetyFactor, 12.41099459);
    expectRelClose(c3.chamferLengthMm, 3.0);
    expectRelClose(c3.spindleDecelRevPerS2, 80.0);
    expectRelClose(c3.spindleStopTimeSec, 0.125);
    expectRelClose(c3.overtravelRevolutions, 0.625);
    expectRelClose(c3.overtravelDepthMm, 0.9375);
    expectRelClose(c3.chipClearanceReqMm, 2.25);
    expectRelClose(c3.minSafeBlindHoleDepthMm, 21.1875);
    expectRelClose(c3.bottomClearanceMm!, 3.0625);
    expect(c3.status).toBe('ok');
    expect(c3.passed).toBe(true);
    expect(c3.warnings).toHaveLength(0);

    // Default omitted options on forming-tap -> targetThreadPct = 65
    const c3Form = evaluateRigidTapping({
      majorDiameterMm: 10, pitchMm: 1.5, tapStyle: 'forming-tap',
      threadDepthMm: 15, holeDepthMm: 22, spindleRpm: 600, materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    expectRelClose(c3Form.recommendedTapDrillMm, 9.337);
    expectRelClose(c3Form.tapTorqueNm, 2.498624577);
    expectRelClose(c3Form.tapCoreDiameterMm, 7.706106178);
    expectRelClose(c3Form.tapShearSafetyFactor, 22.29592722);
    expectRelClose(c3Form.chipClearanceReqMm, 0.75);
    expect(c3Form.status).toBe('ok');
    expect(c3Form.passed).toBe(true);

    // Trap C11a: wrong 8.5mm cutting drill with forming tap => 147.06% seizure fail
    const c11a = evaluateRigidTapping({ ...BASE_C3, tapStyle: 'forming-tap', targetThreadPct: 65, actualPilotDrillMm: 8.5 });
    expectRelClose(c11a.recommendedTapDrillMm, 9.337);
    expectRelClose(c11a.actualThreadPct, 147.0588235);
    expectRelClose(c11a.tapTorqueNm, 9.610683229);
    expect(c11a.status).toBe('tap-drill-undersize-seizure-fail');
    expect(c11a.passed).toBe(false);
    expect(c11a.warnings[0]).toContain('tap-drill-undersize-seizure-fail');

    // Exact %Thread boundaries: 85% cutting ok, 80% forming ok, 50% ok, 49% oversize fail
    expect(evaluateRigidTapping({ ...BASE_C3, targetThreadPct: 85 }).status).toBe('ok');
    expect(evaluateRigidTapping({ ...BASE_C3, tapStyle: 'forming-tap', targetThreadPct: 80 }).status).toBe('ok');
    expect(evaluateRigidTapping({ ...BASE_C3, targetThreadPct: 50 }).status).toBe('ok');
    const oversize = evaluateRigidTapping({ ...BASE_C3, actualPilotDrillMm: 9.2 });
    expect(oversize.actualThreadPct).toBeLessThan(50);
    expect(oversize.status).toBe('tap-drill-oversize-strip-fail');
    expect(oversize.passed).toBe(false);

    // Trap C11b: Tormach M10 316L cutting 82% => spindle torque overload
    const c11b = evaluateRigidTapping({
      majorDiameterMm: 10, pitchMm: 1.5, tapStyle: 'cutting-tap', tapChamfer: 'bottoming',
      targetThreadPct: 82, threadDepthMm: 15, holeDepthMm: 24, spindleRpm: 300,
      materialId: 'stainless-304-316l', machineId: 'tormach-1100mx', toolMaterialId: 'hss-cobalt-m42',
    });
    expectRelClose(c11b.tapTorqueNm, 14.24018856);
    expectRelClose(c11b.tapShearSafetyFactor, 1.87518799);
    expect(c11b.status).toBe('tap-spindle-overload-fail');
    expect(c11b.passed).toBe(false);

    // Same M10 316L 82% on Haas -> torque ok (14.24 <= 45) but SF_s = 1.875 < 2.0 -> marginal-tap-warn
    const c11bHaas = evaluateRigidTapping({
      majorDiameterMm: 10, pitchMm: 1.5, tapStyle: 'cutting-tap', tapChamfer: 'bottoming',
      targetThreadPct: 82, threadDepthMm: 15, holeDepthMm: 24, spindleRpm: 300,
      materialId: 'stainless-304-316l', machineId: 'haas-mini-mill', toolMaterialId: 'hss-cobalt-m42',
    });
    expect(c11bHaas.status).toBe('marginal-tap-warn');
    expect(c11bHaas.passed).toBe(true);

    // Trap C11c: Haas M6 316L cutting 84% HSS-M2 => tap torsion fail
    const c11c = evaluateRigidTapping({
      majorDiameterMm: 6, pitchMm: 1.0, tapStyle: 'cutting-tap', tapChamfer: 'bottoming',
      targetThreadPct: 84, threadDepthMm: 10, holeDepthMm: 18, spindleRpm: 300,
      materialId: 'stainless-304-316l', machineId: 'haas-mini-mill', toolMaterialId: 'hss-m2',
    });
    expectRelClose(c11c.tapTorqueNm, 3.951413122);
    expectRelClose(c11c.tapShearStressMpa, 453.41968);
    expectRelClose(c11c.tapShearSafetyFactor, 1.213004253);
    expect(c11c.status).toBe('tap-torsion-fail');
    expect(c11c.passed).toBe(false);

    // Trap C12a: Tormach 1200 RPM M8x1.25 blind-hole bottom crash
    const c12a = evaluateRigidTapping({
      majorDiameterMm: 8, pitchMm: 1.25, tapStyle: 'cutting-tap', tapChamfer: 'bottoming',
      threadDepthMm: 15, holeDepthMm: 19.5, spindleRpm: 1200,
      materialId: 'al-6061-t6', machineId: 'tormach-1100mx',
    });
    expectRelClose(c12a.spindleStopTimeSec, 0.5714285714);
    expectRelClose(c12a.overtravelRevolutions, 5.714285714);
    expectRelClose(c12a.overtravelDepthMm, 7.142857143);
    expectRelClose(c12a.bottomClearanceMm!, -5.142857143);
    expect(c12a.status).toBe('blind-bottom-crash-fail');
    expect(c12a.passed).toBe(false);

    // Trap C12b: Tormach 350 RPM rescue
    const c12b = evaluateRigidTapping({
      majorDiameterMm: 8, pitchMm: 1.25, tapStyle: 'cutting-tap', tapChamfer: 'bottoming',
      threadDepthMm: 15, holeDepthMm: 20.5, spindleRpm: 350,
      materialId: 'al-6061-t6', machineId: 'tormach-1100mx',
    });
    expectRelClose(c12b.overtravelRevolutions, 0.4861111111);
    expectRelClose(c12b.overtravelDepthMm, 0.6076388889);
    expectRelClose(c12b.bottomClearanceMm!, 2.392361111);
    expect(c12b.status).toBe('ok');
    expect(c12b.passed).toBe(true);

    // Trap C12c: Bridgeport manual DRO warning (passed: true)
    const c12c = evaluateRigidTapping({
      majorDiameterMm: 10, pitchMm: 1.5, tapStyle: 'cutting-tap', tapChamfer: 'plug',
      threadDepthMm: 15, holeDepthMm: 25, spindleRpm: 250,
      materialId: 'al-6061-t6', machineId: 'bridgeport-series-1',
    });
    expectRelClose(c12c.tapTorqueNm, 2.1515625);
    expectRelClose(c12c.chamferLengthMm, 6.0);
    expectRelClose(c12c.bottomClearanceMm!, 3.348958333);
    expect(c12c.isManualDroOnly).toBe(true);
    expect(c12c.rigidTapSupported).toBe(false);
    expect(c12c.status).toBe('manual-mill-no-rigid-tap-warn');
    expect(c12c.passed).toBe(true);

    // BaseC3-cal: Owner spindle deceleration override = 60 rev/s^2
    const c3Cal = evaluateRigidTapping({
      majorDiameterMm: 8, pitchMm: 1.25, tapStyle: 'cutting-tap', tapChamfer: 'bottoming',
      threadDepthMm: 15, holeDepthMm: 20.5, spindleRpm: 600,
      materialId: 'al-6061-t6', machineId: 'tormach-1100mx', spindleDecelRevPerS2: 60,
    });
    expectRelClose(c3Cal.spindleStopTimeSec, 0.1666666667);
    expectRelClose(c3Cal.overtravelDepthMm, 1.041666667);
    expectRelClose(c3Cal.bottomClearanceMm!, 1.958333333);
    expect(c3Cal.sourceTag).toBe('owner-calibrated');
    expect(c3Cal.status).toBe('ok');
    expect(c3Cal.passed).toBe(true);

    // Through-hole tap, taper chamfer, marginal-tap-warn & tapTorqueFactorOverride
    const thruTap = evaluateRigidTapping({ ...BASE_C3, isBlindHole: false, tapChamfer: 'taper', tapTorqueFactorOverride: 1.7 });
    expect(thruTap.bottomClearanceMm).toBeNull();
    expect(thruTap.chamferLengthMm).toBe(12);
    expectRelClose(thruTap.tapTorqueNm, c3.tapTorqueNm * 2);
    expect(thruTap.sourceTag).toBe('owner-calibrated');
    const marginalTap = evaluateRigidTapping({ ...BASE_C3, holeDepthMm: 19.5 });
    expect(marginalTap.bottomClearanceMm!).toBeGreaterThanOrEqual(0);
    expect(marginalTap.bottomClearanceMm!).toBeLessThan(marginalTap.chipClearanceReqMm);
    expect(marginalTap.status).toBe('marginal-tap-warn');
    expect(marginalTap.passed).toBe(true);
    // Through-hole warning prints 'c_bot=thru'
    const thruBp = evaluateRigidTapping({ ...BASE_C3, isBlindHole: false, machineId: 'bridgeport-series-1' });
    expect(thruBp.warnings[0]).toContain('c_bot=thru');
  });

  it('builds 1:1 holemaking schematics (BaseC3 25.000000 x 27.000000 mm, Trap C12a crash section, Reconciliation #2 shallow-blind clamp)', () => {
    const c3 = evaluateRigidTapping(BASE_C3);
    const doc = buildHolemakingSchematic2D(null, c3, 10);
    expect(doc.name).toBe('cam-holemaking-section-schematic');
    expect(doc.precisionProfile).toBe('machining');
    expect(doc.units).toBe('mm');
    expect(Math.abs(doc.bounds.max[0] - doc.bounds.min[0] - 25.0)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(doc.bounds.max[1] - doc.bounds.min[1] - 27.0)).toBeLessThanOrEqual(1e-4);
    expect(doc.layers[0]!.contours.map((c) => c.id)).toEqual(['holemaking-workpiece-block', 'holemaking-drill-cavity']);
    expect(doc.layers[0]!.contours[1]!.parentContourId).toBe('holemaking-workpiece-block');
    expect(doc.layers[0]!.contours[1]!.curves).toHaveLength(5);
    // Exact tap datum Y lines: -15, -18, -18.9375
    const datums = doc.layers[1]!.contours;
    expect(datums.map((c) => c.id)).toEqual(['tap-full-thread-datum', 'tap-chamfer-datum', 'tap-overtravel-datum']);
    expect(datums[0]!.curves[0]!.kind === 'line' && datums[0]!.curves[0]!.start[1]).toBeCloseTo(-15, 9);
    expect(datums[1]!.curves[0]!.kind === 'line' && datums[1]!.curves[0]!.start[1]).toBeCloseTo(-18, 9);
    expect(datums[2]!.curves[0]!.kind === 'line' && datums[2]!.curves[0]!.start[1]).toBeCloseTo(-18.9375, 9);

    // Omitted majorDiameterMm & through-hole tap schematic
    const thruDoc = buildHolemakingSchematic2D(null, evaluateRigidTapping({ ...BASE_C3, isBlindHole: false }));
    expect(thruDoc.bounds.max[0] - thruDoc.bounds.min[0]).toBeGreaterThanOrEqual(20);

    const svg = exportToSvg(doc, { palette: 'lightburn-default', marginMm: 2.0, strokeWidthMm: 0.08, includeConstruction: true });
    expect(svg.content).toContain('<svg');
    const dxf = exportToDxf(doc, { version: 'AC1015', includeConstruction: true, outputUnits: 'mm' });
    const audit = auditDxf(dxf.content);
    expect(audit.errors).toHaveLength(0);
    expect(audit.insunits).toBe(4);
    expect(audit.measurement).toBe(1);

    // Trap C12a crash section height encloses crash datum (28.517857 mm)
    const c12a = evaluateRigidTapping({
      majorDiameterMm: 8, pitchMm: 1.25, tapStyle: 'cutting-tap', tapChamfer: 'bottoming',
      threadDepthMm: 15, holeDepthMm: 19.5, spindleRpm: 1200, materialId: 'al-6061-t6', machineId: 'tormach-1100mx',
    });
    const crashDoc = buildHolemakingSchematic2D(null, c12a, 8);
    expectRelClose(crashDoc.bounds.max[1] - crashDoc.bounds.min[1], 28.517857143, 1e-4);

    // Drill-only schematic with exact block/cavity & peck datum line coordinates (capped at 6)
    const deepDrill = evaluateDeepHolePeckDrilling({ ...BASE_C2, drillDiameterMm: 6, holeDepthMm: 42, drillOverhangMm: 58, materialId: 'stainless-304-316l' });
    const drillDoc = buildHolemakingSchematic2D(deepDrill, null);
    expect(drillDoc.layers[0]!.name).toBe('holemaking-section-cut');
    expect(drillDoc.layers[1]!.name).toBe('holemaking-section-construction');
    expect(drillDoc.layers[1]!.contours).toHaveLength(6);
    expect(drillDoc.layers[1]!.contours[0]!.id).toBe('drill-peck-1');
    const p1 = drillDoc.layers[1]!.contours[0]!.curves[0]!;
    if (p1.kind === 'line') {
      expect(p1.start[0]).toBeCloseTo(-3.0, 9);
      expect(p1.end[0]).toBeCloseTo(3.0, 9);
      expect(p1.start[1]).toBeCloseTo(-6.0, 9);
      expect(p1.end[1]).toBeCloseTo(-6.0, 9);
    }
    const blkXs = drillDoc.layers[0]!.contours[0]!.curves.flatMap((c) => (c.kind === 'line' ? [c.start[0], c.end[0]] : []));
    expect(Math.min(...blkXs)).toBeCloseTo(-10.0, 9);
    expect(Math.max(...blkXs)).toBeCloseTo(10.0, 9);
    const cavXs = drillDoc.layers[0]!.contours[1]!.curves.flatMap((c) => (c.kind === 'line' ? [c.start[0], c.end[0]] : []));
    expect(Math.min(...cavXs)).toBeCloseTo(-3.0, 9);
    expect(Math.max(...cavXs)).toBeCloseTo(3.0, 9);

    // Reconciliation #2: shallow blind hole (L_hole < h_point) clamps cylindrical wall to 0 so zero vertices above y = 0
    const shallowDrill = evaluateDeepHolePeckDrilling({ ...BASE_C2, drillDiameterMm: 10, holeDepthMm: 1.5, drillOverhangMm: 30 });
    expect(shallowDrill.totalDrillDepthMm).toBeLessThan(shallowDrill.pointHeightMm);
    const shallowDoc = buildHolemakingSchematic2D(shallowDrill, null, 10);
    const cavity = shallowDoc.layers[0]!.contours.find((c) => c.id === 'holemaking-drill-cavity')!;
    expect(cavity.curves).toHaveLength(3);
    for (const curve of cavity.curves) {
      expect(curve.kind).toBe('line');
      if (curve.kind === 'line') {
        expect(curve.start[1]).toBeLessThanOrEqual(0);
        expect(curve.end[1]).toBeLessThanOrEqual(0);
      }
    }
  });

  it('orchestrates all 3 buildHolemakingWorkbench modes with 1:1 SVG/DXF, Bridgeport OR-04 zero forbidden tokens, and K-08 3x SHA-256 determinism', () => {
    const modes = ['thread-mill-only', 'drill-and-tap-only', 'full-holemaking-workbench'] as const;
    for (const mode of modes) {
      const wb1 = buildHolemakingWorkbench({ mode, threadPresetId: 'M10x1.5' });
      const wb2 = buildHolemakingWorkbench({ mode, threadPresetId: 'M10x1.5' });
      const wb3 = buildHolemakingWorkbench({ mode, threadPresetId: 'M10x1.5' });
      expect(wb1.mode).toBe(mode);
      expect(wb1.allPassed).toBe(true);
      expect(wb1.sourceTag).toBe('reference-default');
      expect(wb1.fileExtension).toBe('.nc');
      expect(auditDxf(wb1.schematicDxf).errors).toHaveLength(0);
      expect(wb1.segments.cutSegments.length).toBeGreaterThan(0);
      expect(wb1.segments.rapidSegments.length).toBeGreaterThan(0);
      expect(wb1.segments.boundingBox.max[2]).toBe(5);
      for (const field of ['schematicSvg', 'schematicDxf', 'ncSnippet', 'calculationSheetMarkdown', 'reportJson'] as const) {
        expect(wb1[field]).not.toContain('\r');
        expect(sha256(wb1[field])).toBe(sha256(wb2[field]));
        expect(sha256(wb2[field])).toBe(sha256(wb3[field]));
      }
    }

    // Verify full-holemaking-workbench Haas NC exact lines (Defect #2: G43 H01/H03/H02, M05 before tool changes, strictly 1 O9202 / 1 M30 / 2 %, 0 O9201)
    const fullWb = buildHolemakingWorkbench({ mode: 'full-holemaking-workbench' });
    expect(fullWb.warnings).toHaveLength(0);
    expect(fullWb.filename).toBe('holemaking-haas-ngc.nc');
    const fullLines = fullWb.ncSnippet.split('\n');
    expect(fullLines[0]).toBe('%');
    expect(fullLines[1]).toBe('O9202 (SJ CAD HOLEMAKING WORKBENCH - HAAS NGC)');
    expect(fullLines[3]).toBe('G90 G94 G17 G21 G40 G49 G80');
    expect(fullLines[4]).toBe('T1 M06');
    expect(fullLines[5]).toBe('S3500 M03');
    expect(fullLines[6]).toBe('G54 G00 X0.000 Y0.000');
    expect(fullLines[7]).toBe('G43 H01 Z5.000');
    expect(fullLines[8]).toBe('G81 G98 X0.000 Y0.000 Z-25.000 R2.000 F525.0');
    expect(fullLines[9]).toBe('G80');
    expect(fullLines[10]).toBe('M05');
    expect(fullLines[11]).toBe('T3 M06');
    expect(fullLines[12]).toBe('S600 M03');
    expect(fullLines[13]).toBe('G54 G00 X0.000 Y0.000');
    expect(fullLines[14]).toBe('G43 H03 Z5.000');
    expect(fullLines[15]).toBe('M29 S600');
    expect(fullLines[16]).toBe('G84 G98 X0.000 Y0.000 Z-15.000 R2.000 F900.00');
    expect(fullLines[17]).toBe('G80');
    expect(fullLines[18]).toBe('(--- HELICAL THREAD MILL PASSES ---)');
    expect(fullLines[19]).toBe('M05');
    expect(fullLines[20]).toBe('T2 M06');
    expect(fullLines[21]).toBe('S4500 M03');
    expect(fullLines[22]).toBe('G54 G00 X0.000 Y0.000');
    expect(fullLines[23]).toBe('G43 H02 Z5.000');
    expect(fullWb.ncSnippet).toContain('G03 X2.000 Y0.000 Z-13.500 I-2.000 J0.000 F162.0');
    expect(fullLines.slice(-5)).toEqual(['G00 Z5.000', 'M05', 'G53 G00 Z0.', 'M30', '%']);
    expect(fullLines.filter((l) => l === '%')).toHaveLength(2);
    expect(fullLines.filter((l) => l.startsWith('O9202'))).toHaveLength(1);
    expect(fullWb.ncSnippet).not.toContain('O9201');
    expect(fullLines.filter((l) => l === 'M30')).toHaveLength(1);
    expect(fullWb.schematic2D.name).toBe('cam-holemaking-workbench-schematic');
    const shiftedBlock = fullWb.schematic2D.layers[0]!.contours.find((c) => c.id === 'shifted-holemaking-workpiece-block')!;
    const shiftedCavity = fullWb.schematic2D.layers[0]!.contours.find((c) => c.id === 'shifted-holemaking-drill-cavity')!;
    expect(shiftedBlock.parentContourId).toBeUndefined();
    expect(shiftedCavity.parentContourId).toBe('shifted-holemaking-workpiece-block');
    const sXs = shiftedBlock.curves.flatMap((c) => (c.kind === 'line' ? [c.start[0], c.end[0]] : []));
    expect(Math.min(...sXs)).toBeCloseTo(13.5 + 6.0, 4);
    expect(fullWb.segments.boundingBox.min[0]).toBeCloseTo(-2.0, 6);
    expect(fullWb.segments.boundingBox.min[2]).toBeCloseTo(-25.0, 9);
    expect(fullWb.segments.boundingBox.max[0]).toBe(18);
    expect(fullWb.segments.boundingBox.max[2]).toBe(5);

    // Haas full-holemaking-workbench with external threadMill: zero nested %, O9201, M30, zero duplicate G00 Z5.000, radial boss standoff
    const fullExtWb = buildHolemakingWorkbench({
      mode: 'full-holemaking-workbench',
      threadMill: {
        majorDiameterMm: 10, pitchMm: 1.5, side: 'external', handedness: 'right', cutterDiameterMm: 8.0, neckDiameterMm: 5.5,
        spindleRpm: 4500, targetChipLoadMm: 0.03, materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
      },
    });
    const fullExtLines = fullExtWb.ncSnippet.split('\n');
    expect(fullExtLines.filter((l) => l === '%')).toHaveLength(2);
    expect(fullExtLines.filter((l) => l.startsWith('O9202'))).toHaveLength(1);
    expect(fullExtWb.ncSnippet).not.toContain('O9201');
    expect(fullExtLines.filter((l) => l === 'M30')).toHaveLength(1);
    expect(fullExtLines.slice(-5)).toEqual(['G00 Z5.000', 'M05', 'G53 G00 Z0.', 'M30', '%']);
    expect(fullExtLines[fullExtLines.length - 6]).not.toBe('G00 Z5.000');
    const extTmSection = fullExtWb.ncSnippet.split('(--- HELICAL THREAD MILL PASSES ---)')[1]!;
    expect(extTmSection).not.toContain('X0.000 Y0.000');
    expect(extTmSection).toContain('G43 H02 Z5.000');

    // PathPilot full-holemaking-workbench: 0 %, 0 O9201/O9202, 1 trailing M30, safe Z before every cycle & pass, M05 before tool changes
    const ppFullWb = buildHolemakingWorkbench({
      mode: 'full-holemaking-workbench',
      threadMill: {
        majorDiameterMm: 10, pitchMm: 1.5, side: 'internal', handedness: 'right', cutterDiameterMm: 6.0, neckDiameterMm: 4.0,
        spindleRpm: 4500, targetChipLoadMm: 0.03, materialId: 'al-6061-t6', machineId: 'tormach-1100mx',
      },
      drill: { ...BASE_C2, machineId: 'tormach-1100mx' },
      rigidTap: { ...BASE_C3, machineId: 'tormach-1100mx', spindleRpm: 350 },
    });
    const ppFullLines = ppFullWb.ncSnippet.split('\n');
    expect(ppFullWb.fileExtension).toBe('.ngc');
    expect(ppFullLines.filter((l) => l === '%')).toHaveLength(0);
    expect(ppFullWb.ncSnippet).not.toContain('O9201');
    expect(ppFullWb.ncSnippet).not.toContain('O9202');
    expect(ppFullLines.filter((l) => l === 'M30')).toHaveLength(1);
    expect(ppFullLines[3]).toBe('T1 M06 G43 H01');
    expect(ppFullLines[6]).toBe('G00 Z5.000');
    expect(ppFullLines[9]).toBe('M05');
    expect(ppFullLines[10]).toBe('T3 M06 G43 H03');
    expect(ppFullLines[12]).toBe('G54 G00 X0.000 Y0.000');
    expect(ppFullLines[13]).toBe('G00 Z5.000');
    expect(ppFullLines[16]).toBe('(--- HELICAL THREAD MILL PASSES ---)');
    expect(ppFullLines[17]).toBe('M05');
    expect(ppFullLines[18]).toBe('T2 M06 G43 H02');
    expect(ppFullLines[20]).toBe('G54 G00 X0.000 Y0.000');
    expect(ppFullLines[21]).toBe('G00 Z5.000');
    expect(ppFullLines.slice(-4)).toEqual(['G00 Z5.000', 'M05', 'G53 G0 Z0.', 'M30']);

    // Non-M10x1.5 preset defaults (M12x1.75 & M6x1.0) + isolated owner-calibrated propagation (threadMill / drill / rigidTap)
    const m12Wb = buildHolemakingWorkbench({ mode: 'full-holemaking-workbench', threadPresetId: 'M12x1.75' });
    expectRelClose(m12Wb.drill!.coreDiameterMm, 0.62 * computeTapDrillDiameterMm(12, 1.75, 'cutting-tap', 75));
    expectRelClose(m12Wb.rigidTap!.bottomClearanceMm!, 25 - (18 + 3.5 + m12Wb.rigidTap!.overtravelDepthMm));
    const m6Wb = buildHolemakingWorkbench({ mode: 'full-holemaking-workbench', threadPresetId: 'M6x1.0' });
    expectRelClose(m6Wb.rigidTap!.bottomClearanceMm!, 22 - (9 + 2.0 + m6Wb.rigidTap!.overtravelDepthMm));
    const tmCalWb = buildHolemakingWorkbench({
      mode: 'thread-mill-only',
      threadMill: { majorDiameterMm: 10, pitchMm: 1.5, cutterDiameterMm: 6, spindleRpm: 4500, targetChipLoadMm: 0.03, materialId: 'al-6061-t6', machineId: 'haas-mini-mill', kc11OverrideMpa: 500 },
    });
    expect(tmCalWb.sourceTag).toBe('owner-calibrated');
    expect(tmCalWb.warnings).toHaveLength(0);
    expect(tmCalWb.calculationSheetMarkdown).not.toContain('EQ-CAM-017');
    const drCalWb = buildHolemakingWorkbench({
      mode: 'drill-and-tap-only',
      drill: { ...BASE_C2, kc11OverrideMpa: 500 },
      rigidTap: BASE_C3,
    });
    expect(drCalWb.sourceTag).toBe('owner-calibrated');
    expect(drCalWb.warnings).toHaveLength(0);
    expect(drCalWb.calculationSheetMarkdown).not.toContain('EQ-CAM-016');

    // Bridgeport Series I full workbench => strictly 0 forbidden G/M tokens + exact plain-English sections + warnings aggregated
    const bpWb = buildHolemakingWorkbench({
      mode: 'full-holemaking-workbench',
      drill: { ...BASE_C2, machineId: 'bridgeport-series-1', holeDepthMm: 56, drillDiameterMm: 4, drillOverhangMm: 70, feedPerRevMm: 0.05, spindleRpm: 2500 },
      rigidTap: { ...BASE_C3, machineId: 'bridgeport-series-1', tapChamfer: 'plug', spindleRpm: 250, holeDepthMm: 25 },
      threadMill: {
        majorDiameterMm: 10, pitchMm: 1.5, cutterDiameterMm: 6.0, neckDiameterMm: 4.0,
        spindleRpm: 2500, targetChipLoadMm: 0.03, materialId: 'al-6061-t6', machineId: 'bridgeport-series-1',
      },
    });
    expect(bpWb.isManualDroOnly).toBe(true);
    expect(bpWb.allPassed).toBe(false);
    expect(bpWb.warnings.length).toBeGreaterThanOrEqual(3);
    expect(bpWb.fileExtension).toBe('.md');
    expect(bpWb.filename).toBe('holemaking-bridgeport-dro.md');
    expect(bpWb.forbiddenCncTokenCount).toBe(0);
    expect(findForbiddenCncCodeTokens(bpWb.ncSnippet)).toHaveLength(0);
    expect(bpWb.ncSnippet).toContain('# Bridgeport Series I Manual Holemaking & 3-Wire Inspection DRO Sheet');
    expect(bpWb.ncSnippet).toContain('Manual digital readout only; zero numerical control motion codes emitted.');
    expect(bpWb.ncSnippet).toContain('extreme depth-to-diameter peck warning, depth 56.000 mm, 37 pecks, first peck 4.000 mm, feed 125.00 mm/min.');
    expect(bpWb.ncSnippet).toContain('Manual Hand-Tap Guidance');
    expect(bpWb.ncSnippet).toContain('Helical Thread-Mill / 3-Wire Inspection');

    // Tormach PathPilot .ngc with G73 chip-break & G83 deep peck & inch units & owner-calibrated override
    const tormachWb = buildHolemakingWorkbench({
      mode: 'drill-and-tap-only',
      threadPresetId: 'UNF-3/8-24',
      outputUnits: 'in',
      drill: { ...BASE_C2, holeDepthMm: 34, drillOverhangMm: 55, machineId: 'tormach-1100mx' },
      rigidTap: { ...BASE_C3, machineId: 'tormach-1100mx', spindleRpm: 350, spindleDecelRevPerS2: 60 },
    });
    expect(tormachWb.fileExtension).toBe('.ngc');
    expect(tormachWb.filename).toBe('holemaking-pathpilot.ngc');
    expect(tormachWb.sourceTag).toBe('owner-calibrated');
    const tLines = tormachWb.ncSnippet.split('\n');
    const zSafeIn = (5 / 25.4).toFixed(4);
    expect(tLines[0]).toBe('(SJ CAD HOLEMAKING WORKBENCH - TORMACH PATHPILOT)');
    expect(tLines[2]).toBe('G90 G94 G17 G20 G40 G49 G80');
    expect(tLines[3]).toBe('T1 M06 G43 H01');
    expect(tLines[6]).toBe(`G00 Z${zSafeIn}`);
    expect(tLines[9]).toBe('M05');
    expect(tLines[10]).toBe('T3 M06 G43 H03');
    expect(tLines[12]).toBe('G54 G00 X0.000 Y0.000');
    expect(tLines[13]).toBe(`G00 Z${zSafeIn}`);
    expect(tormachWb.ncSnippet).toContain('G73 G98 X0.000 Y0.000');
    expect(tormachWb.ncSnippet).toContain('Q0.5020');
    expect(tormachWb.ncSnippet).not.toContain('M29');
    expect(tormachWb.ncSnippet).toContain('G84 G98 X0.000 Y0.000');
    expect(tLines.slice(-4)).toEqual([`G00 Z${zSafeIn}`, 'M05', 'G53 G0 Z0.', 'M30']);

    const g83Wb = buildHolemakingWorkbench({
      mode: 'drill-and-tap-only',
      drill: { ...BASE_C2, drillDiameterMm: 6, holeDepthMm: 42, drillOverhangMm: 58 },
      rigidTap: BASE_C3,
    });
    expect(g83Wb.ncSnippet).toContain('G83 G98 X0.000 Y0.000 Z-42.000 R2.000 Q6.000');
    // Verify drill/tap overlay segments cap at 12 pecks + tap plunge/retract with exact -Z coordinates
    expect(g83Wb.segments.cutSegments).toHaveLength((12 + 2) * 6);
    expect(g83Wb.segments.cutSegments[5]).toBeCloseTo(-6.0, 9);
    expect(g83Wb.segments.cutSegments[12 * 6 + 5]).toBeCloseTo(-18.9375, 9);
    expect(g83Wb.segments.boundingBox.min[2]).toBeCloseTo(-42.0, 9);

    // Direct EQ-CAM-017 Markdown/JSON serializers (PASS, FAIL, through-hole, drill-only, tap-only)
    const dr = evaluateDeepHolePeckDrilling(BASE_C2);
    const tp = evaluateRigidTapping(BASE_C3);
    const mdBoth = renderDeepHoleAndTapMarkdown(dr, tp);
    expect(mdBoth.split('\n')).toHaveLength(12);
    expect(mdBoth).toContain('# Deep-Hole Peck-Drilling & Rigid-Tapping Mechanics Sheet (EQ-CAM-017)');
    expect(mdBoth).toContain('## Deep-Hole Twist Drilling (`ok`, PASS)');
    expect(mdBoth).toContain('- **Machine/Material/Tool/Source:** `haas-mini-mill` / `al-6061-t6` / `carbide-solid` / `reference-default`');
    expect(mdBoth).toContain('- **Depth / L/D / Pecks:** 25.0000 mm / 2.941 / 1 (`standard-g81`)');
    expect(mdBoth).toContain('- **Torque / Thrust / SF_b / SF_t:** 1.2107 N*m / 732.517 N / 308.4781 / 20.1772');
    expect(mdBoth).toContain('## Rigid Tapping (`ok`, PASS)');
    expect(mdBoth).toContain('- **Machine/Material/Style/Source:** `haas-mini-mill` / `al-6061-t6` / `cutting-tap` (`bottoming`) / `reference-default`');
    expect(mdBoth).toContain('- **Tap Drill (Rec/Act) / %Thread:** 8.5386 / 8.5386 mm / 75.000%');
    expect(mdBoth).toContain('- **Torque / Shear SF / Overtravel / Clear:** 2.1516 N*m / 12.4110 / 0.9375 mm / 3.0625 mm');
    const mdThru = renderDeepHoleAndTapMarkdown(null, evaluateRigidTapping({ ...BASE_C3, isBlindHole: false }));
    expect(mdThru).toContain('through');
    expect(mdThru).not.toContain('Deep-Hole Twist Drilling');
    expect(JSON.parse(serializeDeepHoleAndTapJson(dr, tp)).drill.peckCount).toBe(1);
    const wbMd = renderHolemakingWorkbenchMarkdown(bpWb);
    expect(wbMd).toContain('# SJ Cad Holemaking, Thread-Milling & Rigid-Tapping Workbench (`full-holemaking-workbench`)');
    expect(wbMd).toContain('- **Machine:** `bridgeport-series-1` | **Material:** `al-6061-t6` | **Source:** `reference-default` | **All Passed:** FAIL');
    expect(wbMd).toContain('EQ-CAM-016');
    expect(wbMd).toContain('EQ-CAM-017');
    expect(JSON.parse(serializeHolemakingWorkbenchJson(bpWb)).forbiddenCncTokenCount).toBe(0);
  });

  it('enforces all drill, rigid-tap, schematic & workbench validation guards with exact HolemakingCamError codes', () => {
    const expectCode = (fn: () => unknown, code: string): void => {
      try {
        fn();
        expect.unreachable('Expected HolemakingCamError');
      } catch (err) {
        expect(err).toBeInstanceOf(HolemakingCamError);
        expect((err as HolemakingCamError).code).toBe(code);
        expect((err as HolemakingCamError).message.length).toBeGreaterThan(5);
      }
    };

    // Inclusive valid boundaries pass
    expect(evaluateDeepHolePeckDrilling({ ...BASE_C2, drillOverhangMm: 25, pointAngleDeg: 90, throughBreakoutMarginMm: 0 }).passed).toBe(true);
    expect(evaluateDeepHolePeckDrilling({ ...BASE_C2, pointAngleDeg: 170 }).passed).toBe(true);
    expect(computeTapDrillDiameterMm(10, 1.5, 'cutting-tap', 40)).toBeGreaterThan(0);
    expect(computeTapDrillDiameterMm(10, 1.5, 'forming-tap', 95)).toBeGreaterThan(0);

    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, drillDiameterMm: 0 }), 'INVALID_DRILL_PARAMS');
    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, holeDepthMm: -5 }), 'INVALID_DRILL_PARAMS');
    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, drillOverhangMm: 24.9 }), 'INVALID_DRILL_PARAMS');
    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, pointAngleDeg: 89.9 }), 'INVALID_DRILL_PARAMS');
    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, pointAngleDeg: 170.1 }), 'INVALID_DRILL_PARAMS');
    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, throughBreakoutMarginMm: -0.01 }), 'INVALID_DRILL_PARAMS');
    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, kc11OverrideMpa: 0 }), 'INVALID_DRILL_PARAMS');
    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, chiselFactorOverride: -1 }), 'INVALID_DRILL_PARAMS');
    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, toolMaterialId: 'bad' as unknown as 'carbide-solid' }), 'INVALID_DRILL_PARAMS');
    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, machineId: 'bad' as unknown as 'haas-mini-mill' }), 'INVALID_DRILL_PARAMS');
    expectCode(() => evaluateDeepHolePeckDrilling({ ...BASE_C2, materialId: 'bad' as unknown as 'al-6061-t6' }), 'INVALID_DRILL_PARAMS');
    expectCode(() => buildParabolicPeckSchedule(0, 10, 2), 'INVALID_DRILL_PARAMS');

    expectCode(() => computeTapDrillDiameterMm(10, 1.5, 'bad' as unknown as 'cutting-tap', 75), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => computeTapDrillDiameterMm(10, 1.5, 'cutting-tap', 39.9), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => computeTapDrillDiameterMm(10, 1.5, 'cutting-tap', 95.1), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => computeTapDrillDiameterMm(1.0, 1.5, 'cutting-tap', 75), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => evaluateRigidTapping({ ...BASE_C3, tapChamfer: 'bad' as unknown as 'bottoming' }), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => evaluateRigidTapping({ ...BASE_C3, actualPilotDrillMm: 10 }), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => evaluateRigidTapping({ ...BASE_C3, actualPilotDrillMm: 0 }), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => evaluateRigidTapping({ ...BASE_C3, actualPilotDrillMm: Number.NaN }), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => evaluateRigidTapping({ ...BASE_C3, spindleDecelRevPerS2: 0 }), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => evaluateRigidTapping({ ...BASE_C3, tapTorqueFactorOverride: -1 }), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => evaluateRigidTapping({ ...BASE_C3, machineId: 'bad' as unknown as 'haas-mini-mill' }), 'INVALID_RIGID_TAP_PARAMS');
    expectCode(() => evaluateRigidTapping({ ...BASE_C3, toolMaterialId: 'bad' as unknown as 'hss-cobalt-m42' }), 'INVALID_RIGID_TAP_PARAMS');

    expectCode(() => buildHolemakingSchematic2D(null, null), 'INVALID_HOLEMAKING_WORKBENCH_PARAMS');
    expectCode(() => buildHolemakingWorkbench({ mode: 'bad' as unknown as 'thread-mill-only' }), 'INVALID_HOLEMAKING_WORKBENCH_PARAMS');
    expectCode(() => buildHolemakingWorkbench({ mode: 'thread-mill-only', threadPresetId: 'bad' as unknown as 'M10x1.5' }), 'INVALID_HOLEMAKING_WORKBENCH_PARAMS');
  });
});
