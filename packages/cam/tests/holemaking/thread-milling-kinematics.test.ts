import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { auditDxf, exportToDxf, exportToSvg, findForbiddenCncCodeTokens } from '@sjcad/interchange';
import {
  HolemakingCamError,
  THREAD_MILL_STANDARD_CATALOG,
  buildThreadMillOverlaySegments,
  buildThreadMillSchematic2D,
  computeBasicThreadProfile,
  computeConstantAreaThreadMillPasses,
  computeThreeWireMeasurement,
  emitThreadMillNcOrDroSnippet,
  evaluateThreadMillKinematics,
  renderThreadMillMarkdown,
  serializeThreadMillJson,
  type ThreadMillKinematicsInput,
  type ThreadStandardPresetId,
} from '../../src/holemaking/index.js';

const sha256 = (s: string): string => createHash('sha256').update(s, 'utf8').digest('hex');

const expectRelClose = (actual: number, expected: number, tol = 1e-6): void => {
  const denom = Math.max(1, Math.abs(expected));
  expect(Math.abs(actual - expected) / denom).toBeLessThanOrEqual(tol);
};

const BASE_C1: ThreadMillKinematicsInput = {
  majorDiameterMm: 10,
  pitchMm: 1.5,
  profileAngleDeg: 60,
  side: 'internal',
  handedness: 'right',
  cutterDiameterMm: 6.0,
  neckDiameterMm: 4.0,
  fluteCount: 3,
  cutterStyle: 'multi-form',
  threadLengthMm: 15,
  overallStickoutMm: 26,
  radialPasses: 2,
  springPasses: 1,
  numberOfStarts: 1,
  spindleRpm: 4500,
  targetChipLoadMm: 0.03,
  materialId: 'al-6061-t6',
  machineId: 'haas-mini-mill',
  applyCenterlineFeedComp: true,
  pitchDiameterTolMm: 0.15,
};

describe('EQ-CAM-016 Helical Thread-Milling Kinematics, Feed Comp, Deflection & 3-Wire Inspection', () => {
  it('verifies all 7 THREAD_MILL_STANDARD_CATALOG presets & Reconciliation #1 exact UNF-3/8-24 pitch (25.4/24)', () => {
    expect(Object.isFrozen(THREAD_MILL_STANDARD_CATALOG)).toBe(true);
    expect(THREAD_MILL_STANDARD_CATALOG['UNF-3/8-24'].pitchMm).toBe(25.4 / 24);
    expect(THREAD_MILL_STANDARD_CATALOG['UNC-1/4-20'].pitchMm).toBe(25.4 / 20);

    const table41: Record<ThreadStandardPresetId, readonly [number, number, number, number, number, number]> = {
      'M2x0.4-horology': [0.346410162, 1.740192379, 1.566987298, 0.230940108, 1.2, 0.04],
      'M6x1.0': [0.866025404, 5.350480947, 4.917468245, 0.577350269, 4.0, 0.112],
      'M8x1.25': [1.082531755, 7.188101184, 6.646835307, 0.721687837, 5.0, 0.118],
      'M10x1.5': [1.299038106, 9.025721421, 8.376202368, 0.866025404, 6.0, 0.15],
      'M12x1.75': [1.515544457, 10.86334166, 10.10556943, 1.010362971, 8.0, 0.15],
      'UNC-1/4-20': [1.099852263, 5.525110803, 4.975184671, 0.733234842, 4.0, 0.125],
      'UNF-3/8-24': [0.916543552, 8.837592336, 8.37932056, 0.611029035, 6.0, 0.125],
    };

    for (const [id, [H, d2, d1, wBest, dc, tol]] of Object.entries(table41) as [ThreadStandardPresetId, readonly [number, number, number, number, number, number]][]) {
      const spec = THREAD_MILL_STANDARD_CATALOG[id];
      expect(Object.isFrozen(spec)).toBe(true);
      expect(spec.id).toBe(id);
      expect(spec.label.length).toBeGreaterThan(5);
      expect(spec.defaultCutterDiameterMm).toBe(dc);
      expect(spec.defaultPitchTolMm).toBe(tol);
      expect(spec.sourceTag).toBe('reference-default');
      const prof = computeBasicThreadProfile(spec.majorDiameterMm, spec.pitchMm, spec.profileAngleDeg);
      const wire = computeThreeWireMeasurement(prof.basicPitchDiameterMm, spec.pitchMm, spec.profileAngleDeg);
      expectRelClose(prof.fundamentalTriangleHeightMm, H, 1e-6);
      expectRelClose(prof.basicPitchDiameterMm, d2, 1e-6);
      expectRelClose(prof.basicMinorDiameterMm, d1, 1e-6);
      expectRelClose(wire.bestWireDiameterMm, wBest, 1e-6);
      expect(wire.wireInRange).toBe(true);
    }

    // Default profileAngleDeg = 60 and 55-deg Whitworth boundary
    const defProf = computeBasicThreadProfile(10, 1.5);
    expectRelClose(defProf.fundamentalTriangleHeightMm, 1.299038106);
    const w55 = computeBasicThreadProfile(10, 1.5, 55);
    expectRelClose(w55.fundamentalTriangleHeightMm, 1.5 / (2 * Math.tan((27.5 * Math.PI) / 180)));
    const wireMin = computeThreeWireMeasurement(defProf.basicPitchDiameterMm, 1.5, 60, 0.505 * 1.5);
    expect(wireMin.wireInRange).toBe(true);
    const wireMax = computeThreeWireMeasurement(defProf.basicPitchDiameterMm, 1.5, 60, 1.01 * 1.5);
    expect(wireMax.wireInRange).toBe(true);
    const wireTooBig = computeThreeWireMeasurement(defProf.basicPitchDiameterMm, 1.5, 60, 1.011 * 1.5);
    expect(wireTooBig.wireInRange).toBe(false);
  });

  it('matches canonical BaseC1 (internal M10x1.5 Al 6061) & BaseC1-ext (external) + omitted defaults to <= 1e-6', () => {
    const r = evaluateThreadMillKinematics(BASE_C1);
    expect(r.machineId).toBe('haas-mini-mill');
    expect(r.materialId).toBe('al-6061-t6');
    expect(r.sourceTag).toBe('reference-default');
    expect(r.isManualDroOnly).toBe(false);
    expect(r.side).toBe('internal');
    expect(r.handedness).toBe('right');
    expectRelClose(r.fundamentalTriangleHeightMm, 1.299038106);
    expectRelClose(r.basicPitchDiameterMm, 9.025721421);
    expectRelClose(r.basicMinorDiameterMm, 8.376202368);
    expectRelClose(r.externalRootDiameterMm, 8.159696017);
    expectRelClose(r.radialThreadDepthMm, 0.811898816);
    expectRelClose(r.orbitPathDiameterMm, 4.0);
    expectRelClose(r.orbitPathRadiusMm, 2.0);
    expectRelClose(r.entryClearanceMm!, 2.376202368);
    expectRelClose(r.cutterToBoreRatio!, 6.0 / r.basicMinorDiameterMm);
    expectRelClose(r.helixLeadAngleDeg, 6.806972581);
    expectRelClose(r.pitchHelixAngleDeg, Math.atan(1.5 / (Math.PI * r.basicPitchDiameterMm)) * (180 / Math.PI));
    expectRelClose(r.feedCompFactor, 0.4);
    expectRelClose(r.targetPeripheryFeedMmPerMin, 405.0);
    expectRelClose(r.programmedCenterlineFeedMmPerMin, 162.0);
    expectRelClose(r.achievedPeripheryFeedMmPerMin, 405.0);
    expectRelClose(r.achievedEdgeChipLoadMm, 0.03);
    expect(r.feedClampedToMachine).toBe(false);
    expectRelClose(r.surfaceSpeedMPerMin, (Math.PI * 6 * 4500) / 1000);
    expectRelClose(r.constantPassAreaMm2, 0.190288785);
    expectRelClose(r.totalThreadAreaMm2, 0.38057757);
    expect(r.passes).toHaveLength(2);
    expect(r.passes[0]!.passIndex).toBe(1);
    expect(r.passes[1]!.passIndex).toBe(2);
    expectRelClose(r.passes[0]!.deltaRadialDepthMm, 0.5740991585);
    expectRelClose(r.passes[1]!.deltaRadialDepthMm, 0.2377996576);
    expectRelClose(r.passes[0]!.removedAreaMm2, r.passes[1]!.removedAreaMm2, 1e-12);
    expectRelClose(r.passes[0]!.orbitRadiusMm, r.pilotBoreDiameterMm! / 2 + r.passes[0]!.cumulativeRadialDepthMm - 3.0, 1e-12);
    expectRelClose(r.passes[1]!.orbitRadiusMm, r.orbitPathRadiusMm, 1e-12);
    expect(r.springPasses).toBe(1);
    expect(r.activeToothCount).toBe(10);
    expectRelClose(r.specificCuttingForceMpa, 450 * Math.pow(0.03, -0.25));
    expectRelClose(r.cuttingPowerKw, (r.specificCuttingForceMpa * ((10 * r.constantPassAreaMm2 * 405) / 1000)) / 60000);
    expectRelClose(r.peakLateralForceN, 34.15296213);
    expectRelClose(r.tipDeflectionUm, 26.53786933);
    expectRelClose(r.residualDeflectionUm, 26.53786933 * 0.25);
    expectRelClose(r.pitchDiameterErrorUm, 13.26893466);
    expectRelClose(r.threeWire.bestWireDiameterMm, 0.8660254038);
    expectRelClose(r.threeWire.measurementOverWiresMm, 10.32475953);
    expect(r.threeWire.wireInRange).toBe(true);
    expect(r.clearanceStatus).toBe('ok');
    expect(r.feedStatus).toBe('ok');
    expect(r.deflectionStatus).toBe('ok');
    expect(r.passed).toBe(true);
    expect(r.warnings).toHaveLength(0);

    // Omitted defaults test (neckDiameter = 0.65*Dc = 3.9, stickout = max(15+10, 28) = 28)
    const minIn = evaluateThreadMillKinematics({
      majorDiameterMm: 10, pitchMm: 1.5, cutterDiameterMm: 6.0,
      spindleRpm: 4500, targetChipLoadMm: 0.03, materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    expect(minIn.tipDeflectionUm).toBeGreaterThan(r.tipDeflectionUm);
    expect(minIn.passes).toHaveLength(2);
    expect(minIn.springPasses).toBe(1);
    // Large threadLengthMm => stickout = threadLengthMm + 10 > 28
    const longThr = evaluateThreadMillKinematics({
      majorDiameterMm: 10, pitchMm: 1.5, cutterDiameterMm: 6.0, threadLengthMm: 25,
      spindleRpm: 4500, targetChipLoadMm: 0.03, materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    expect(longThr.tipDeflectionUm).toBeGreaterThan(minIn.tipDeflectionUm);

    // BaseC1-ext
    const ext = evaluateThreadMillKinematics({ ...BASE_C1, side: 'external', cutterDiameterMm: 8.0, neckDiameterMm: 5.5 });
    expectRelClose(ext.externalRootDiameterMm, 8.159696017);
    expectRelClose(ext.radialThreadDepthMm, 0.9201519915);
    expectRelClose(ext.orbitPathDiameterMm, 16.15969602);
    expect(ext.pilotBoreDiameterMm).toBeNull();
    expect(ext.entryClearanceMm).toBeNull();
    expect(ext.cutterToBoreRatio).toBeNull();
    expectRelClose(ext.helixLeadAngleDeg, 1.692405778);
    expectRelClose(ext.feedCompFactor, 1.980428681);
    expectRelClose(ext.programmedCenterlineFeedMmPerMin, 802.0736156);
    expectRelClose(ext.achievedPeripheryFeedMmPerMin, 405.0);
    expectRelClose(ext.achievedEdgeChipLoadMm, 0.03);
    expectRelClose(ext.pitchDiameterErrorUm, 3.88869646);
    expectRelClose(ext.passes[0]!.orbitRadiusMm, 5.0 - ext.passes[0]!.cumulativeRadialDepthMm + 4.0, 1e-12);
    expectRelClose(ext.passes[1]!.orbitRadiusMm, ext.orbitPathRadiusMm, 1e-12);
    expect(ext.clearanceStatus).toBe('ok');
    expect(ext.feedStatus).toBe('ok');
    expect(ext.deflectionStatus).toBe('ok');
    expect(ext.passed).toBe(true);
  });

  it('catches Trap C7a/b/c, exact boundary transitions (0.20, 0.80, ratio 0.80, 12 deg, 20 deg) & tight-clearance warn', () => {
    const c7a = evaluateThreadMillKinematics({ ...BASE_C1, cutterDiameterMm: 8.5, neckDiameterMm: 5.5 });
    expectRelClose(c7a.orbitPathDiameterMm, 1.5);
    expectRelClose(c7a.entryClearanceMm!, -0.1237976321);
    expectRelClose(c7a.helixLeadAngleDeg, 17.65678715);
    expectRelClose(c7a.feedCompFactor, 0.15);
    expectRelClose(c7a.programmedCenterlineFeedMmPerMin, 60.75);
    expect(c7a.clearanceStatus).toBe('cutter-entry-collision-fail');
    expect(c7a.passed).toBe(false);
    expect(c7a.warnings[0]).toContain('cutter-entry-collision-fail');

    // Boundary: entryClearanceMm === 0.20 fails; 0.21 does not trigger collision-fail
    const clrEq = evaluateThreadMillKinematics({ ...BASE_C1, pilotBoreDiameterMm: 8.2, cutterDiameterMm: 8.0, neckDiameterMm: 5.0 });
    expect(clrEq.clearanceStatus).toBe('cutter-entry-collision-fail');
    const clrAbove = evaluateThreadMillKinematics({ ...BASE_C1, pilotBoreDiameterMm: 8.21, cutterDiameterMm: 8.0, neckDiameterMm: 5.0 });
    expect(clrAbove.clearanceStatus).not.toBe('cutter-entry-collision-fail');

    const c7b = evaluateThreadMillKinematics({ ...BASE_C1, cutterDiameterMm: 8.2, neckDiameterMm: 5.2, pilotBoreDiameterMm: 8.6 });
    expectRelClose(c7b.orbitPathDiameterMm, 1.8);
    expectRelClose(c7b.entryClearanceMm!, 0.4);
    expectRelClose(c7b.helixLeadAngleDeg, 14.85605128);
    expectRelClose(c7b.feedCompFactor, 0.18);
    expectRelClose(c7b.programmedCenterlineFeedMmPerMin, 72.9);
    expect(c7b.clearanceStatus).toBe('steep-helix-ramp-warn');
    expect(c7b.passed).toBe(true);

    const c7c = evaluateThreadMillKinematics({ ...BASE_C1, numberOfStarts: 2, cutterDiameterMm: 7.5, neckDiameterMm: 4.8, cutterStyle: 'single-form' });
    expectRelClose(c7c.orbitPathDiameterMm, 2.5);
    expectRelClose(c7c.entryClearanceMm!, 0.8762023679);
    expectRelClose(c7c.helixLeadAngleDeg, 20.90545006);
    expectRelClose(c7c.feedCompFactor, 0.25);
    expectRelClose(c7c.programmedCenterlineFeedMmPerMin, 101.25);
    expect(c7c.activeToothCount).toBe(1);
    expect(c7c.clearanceStatus).toBe('steep-helix-ramp-fail');
    expect(c7c.passed).toBe(false);

    // Tight cutter clearance warn via entryClearance < 0.80 AND via Dc/Dbore > 0.80 with entryClearance >= 0.80
    const tightClr = evaluateThreadMillKinematics({ ...BASE_C1, cutterDiameterMm: 7.6, neckDiameterMm: 5.0 });
    expect(tightClr.clearanceStatus).toBe('tight-cutter-clearance-warn');
    expect(tightClr.passed).toBe(true);
    const tightRatio = evaluateThreadMillKinematics({
      ...BASE_C1, majorDiameterMm: 20, pitchMm: 1.5, pilotBoreDiameterMm: 18.0, cutterDiameterMm: 14.5, neckDiameterMm: 10.0,
    });
    expect(tightRatio.entryClearanceMm!).toBeGreaterThanOrEqual(0.8);
    expect(tightRatio.cutterToBoreRatio!).toBeGreaterThan(0.8);
    expect(tightRatio.clearanceStatus).toBe('tight-cutter-clearance-warn');
    const okClear = evaluateThreadMillKinematics({
      ...BASE_C1, majorDiameterMm: 10, pitchMm: 1.5, pilotBoreDiameterMm: 8.4, cutterDiameterMm: 6.72, neckDiameterMm: 4.5,
    });
    expect(okClear.clearanceStatus).toBe('ok');
  });

  it('catches Trap C8a (uncomp internal 3.33x overload), Trap C8b (uncomp external 316L rubbing), and feed-clamped-warn', () => {
    const c8a = evaluateThreadMillKinematics({ ...BASE_C1, cutterDiameterMm: 7.0, neckDiameterMm: 4.5, applyCenterlineFeedComp: false });
    expectRelClose(c8a.orbitPathDiameterMm, 3.0);
    expectRelClose(c8a.feedCompFactor, 0.3);
    expectRelClose(c8a.programmedCenterlineFeedMmPerMin, 405.0);
    expectRelClose(c8a.achievedPeripheryFeedMmPerMin, 1350.0);
    expectRelClose(c8a.achievedEdgeChipLoadMm, 0.1);
    expectRelClose(c8a.peakLateralForceN, 78.19393142);
    expect(c8a.feedStatus).toBe('edge-chip-overload-fail');
    expect(c8a.passed).toBe(false);
    expect(c8a.warnings.some((w) => w.includes('edge-chip-overload-fail'))).toBe(true);

    const c8b = evaluateThreadMillKinematics({
      majorDiameterMm: 10, pitchMm: 1.5, side: 'external', cutterDiameterMm: 10.0, neckDiameterMm: 6.5,
      fluteCount: 3, radialPasses: 3, springPasses: 1, spindleRpm: 2000, targetChipLoadMm: 0.02,
      materialId: 'stainless-304-316l', machineId: 'haas-mini-mill', applyCenterlineFeedComp: false,
    });
    expectRelClose(c8b.orbitPathDiameterMm, 18.15969602);
    expectRelClose(c8b.feedCompFactor, 2.225535851);
    expectRelClose(c8b.programmedCenterlineFeedMmPerMin, 120.0);
    expectRelClose(c8b.achievedPeripheryFeedMmPerMin, 53.91959872);
    expectRelClose(c8b.achievedEdgeChipLoadMm, 0.008986599786);
    expect(c8b.feedStatus).toBe('edge-rubbing-warn');
    expect(c8b.passed).toBe(true);

    // Feed clamped warn on Bridgeport (maxFeed = 500 mm/min) with external speedup
    const clamped = evaluateThreadMillKinematics({
      ...BASE_C1, side: 'external', cutterDiameterMm: 8.0, neckDiameterMm: 5.5,
      machineId: 'bridgeport-series-1', spindleRpm: 3500, targetChipLoadMm: 0.03,
    });
    expect(clamped.feedClampedToMachine).toBe(true);
    expect(clamped.programmedCenterlineFeedMmPerMin).toBe(500);
    expect(clamped.feedStatus).toBe('feed-clamped-warn');
    expect(clamped.isManualDroOnly).toBe(true);
    expect(clamped.warnings.some((w) => w.includes('Bridgeport'))).toBe(true);

    // External steep-helix warning prints 'ext' in clearance warning
    const extSteep = evaluateThreadMillKinematics({ ...BASE_C1, side: 'external', majorDiameterMm: 6, pitchMm: 1.5, cutterDiameterMm: 1.0, neckDiameterMm: 0.8, numberOfStarts: 4 });
    expect(extSteep.warnings.some((w) => w.includes('entryClr=ext'))).toBe(true);
  });

  it('catches Trap C9a/b/c, exact 0.65*tol marginal boundary, and owner-calibrated overrides', () => {
    const c9aInput: ThreadMillKinematicsInput = {
      majorDiameterMm: 10, pitchMm: 1.5, side: 'internal', cutterDiameterMm: 6.0, neckDiameterMm: 3.6,
      fluteCount: 3, cutterStyle: 'multi-form', threadLengthMm: 18, overallStickoutMm: 34,
      radialPasses: 1, springPasses: 0, spindleRpm: 1800, targetChipLoadMm: 0.025,
      materialId: 'stainless-304-316l', machineId: 'haas-mini-mill', pitchDiameterTolMm: 0.15,
    };
    const c9a = evaluateThreadMillKinematics(c9aInput);
    expectRelClose(c9a.constantPassAreaMm2, 0.38057757);
    expect(c9a.activeToothCount).toBe(12);
    expectRelClose(c9a.specificCuttingForceMpa, 4605.194729);
    expectRelClose(c9a.peakLateralForceN, 246.4669764);
    expectRelClose(c9a.tipDeflectionUm, 652.7442902);
    expectRelClose(c9a.pitchDiameterErrorUm, 1305.48858);
    expect(c9a.deflectionStatus).toBe('thread-deflection-fail');
    expect(c9a.passed).toBe(false);

    const c9b = evaluateThreadMillKinematics({ ...c9aInput, radialPasses: 3, springPasses: 1 });
    expectRelClose(c9b.constantPassAreaMm2, 0.12685919);
    expectRelClose(c9b.passes[0]!.deltaRadialDepthMm, 0.46875);
    expectRelClose(c9b.passes[2]!.deltaRadialDepthMm, 0.1489862087);
    expectRelClose(c9b.peakLateralForceN, 109.2480965);
    expectRelClose(c9b.tipDeflectionUm, 289.3331685);
    expectRelClose(c9b.residualDeflectionUm, 72.33329213);
    expectRelClose(c9b.pitchDiameterErrorUm, 144.6665843);
    expect(c9b.deflectionStatus).toBe('marginal-pitch-tol-warn');
    expect(c9b.passed).toBe(true);

    const c9c = evaluateThreadMillKinematics({ ...BASE_C1, wireDiameterMm: 0.6 });
    expectRelClose(c9c.threeWire.minValidWireDiameterMm, 0.7575);
    expectRelClose(c9c.threeWire.maxValidWireDiameterMm, 1.515);
    expect(c9c.threeWire.wireInRange).toBe(false);
    expectRelClose(c9c.threeWire.measurementOverWiresMm, 9.526683315);
    expect(c9c.deflectionStatus).toBe('wire-size-out-of-range-fail');
    expect(c9c.passed).toBe(false);

    // Owner-calibrated overrides flip sourceTag -> 'owner-calibrated'
    const base = evaluateThreadMillKinematics(BASE_C1);
    const calKc = evaluateThreadMillKinematics({ ...BASE_C1, kc11OverrideMpa: 500 });
    expect(calKc.sourceTag).toBe('owner-calibrated');
    expectRelClose(calKc.specificCuttingForceMpa, base.specificCuttingForceMpa * (500 / 450));
    const calE = evaluateThreadMillKinematics({ ...BASE_C1, elasticModulusOverrideMpa: 300000 });
    expect(calE.sourceTag).toBe('owner-calibrated');
    expectRelClose(calE.tipDeflectionUm, base.tipDeflectionUm * 2);
  });

  it('builds 1:1 2D SVG/AC1015 DXF schematics (BaseC1 18.500000 x 10.324760 mm + BaseC1-ext non-overlap) & exact 3D overlays', () => {
    const res = evaluateThreadMillKinematics(BASE_C1);
    const doc = buildThreadMillSchematic2D(BASE_C1, res);
    expect(doc.name).toBe('cam-thread-mill-schematic');
    expect(doc.precisionProfile).toBe('machining');
    expect(doc.units).toBe('mm');
    expect(Math.abs(doc.bounds.max[0] - doc.bounds.min[0] - 18.5)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(doc.bounds.max[1] - doc.bounds.min[1] - 10.32476)).toBeLessThanOrEqual(1e-4);

    // Verify exact cut & construction contours (kills schematic geometry/id mutants)
    const cut = doc.layers[0]!.contours;
    const cons = doc.layers[1]!.contours;
    expect(doc.layers[0]!.name).toBe('thread-mill-cut');
    expect(doc.layers[1]!.name).toBe('thread-mill-construction');
    expect(cut.map((c) => c.id)).toEqual(['thread-major-circle', 'thread-minor-or-root-circle', 'thread-orbit-pass-1', 'thread-orbit-pass-2', 'thread-v-section-3pitch']);
    expect(cut[1]!.parentContourId).toBe('thread-major-circle');
    expect(cut[1]!.closed).toBe(true);
    expect(cut[1]!.curves[0]!.kind === 'circle' && cut[1]!.curves[0]!.radius).toBeCloseTo(res.pilotBoreDiameterMm! / 2, 9);
    expect(cut[2]!.curves[0]!.kind === 'circle' && cut[2]!.curves[0]!.radius).toBeCloseTo(res.passes[0]!.orbitRadiusMm, 9);
    expect(cut[3]!.curves[0]!.kind === 'circle' && cut[3]!.curves[0]!.radius).toBeCloseTo(res.passes[1]!.orbitRadiusMm, 9);
    const vLines = cut[4]!.curves.filter((c) => c.kind === 'line');
    expect(vLines.length).toBe(13);
    const vYs = vLines.flatMap((c) => [c.start[1], c.end[1]]);
    expect(Math.min(...vYs)).toBeCloseTo(-5.0, 9);
    expect(Math.max(...vYs)).toBeCloseTo(5.0, 9);
    expect(vYs.some((y) => Math.abs(y - (5.0 - res.radialThreadDepthMm)) < 1e-9)).toBe(true);

    expect(cons.map((c) => c.id)).toEqual(['thread-pitch-diameter-ref', 'thread-mill-cutter-od', 'three-wire-top-1', 'three-wire-top-2', 'three-wire-bottom-1']);
    const w1 = cons[2]!.curves[0]!;
    const w2 = cons[3]!.curves[0]!;
    const w3 = cons[4]!.curves[0]!;
    const rW = res.threeWire.wireDiameterUsedMm / 2;
    const yW = res.threeWire.measurementOverWiresMm / 2 - rW;
    if (w1.kind === 'circle' && w2.kind === 'circle' && w3.kind === 'circle') {
      expect(w1.center[0]).toBeCloseTo(9.0 + 1.5, 9);
      expect(w1.center[1]).toBeCloseTo(yW, 9);
      expect(w2.center[0]).toBeCloseTo(9.0 + 3.0, 9);
      expect(w3.center[0]).toBeCloseTo(9.0 + 2.25, 9);
      expect(w3.center[1]).toBeCloseTo(-yW, 9);
    }

    const docAuto = buildThreadMillSchematic2D(BASE_C1);
    expect(docAuto.bounds).toEqual(doc.bounds);

    const svg = exportToSvg(doc, { palette: 'lightburn-default', marginMm: 2.0, strokeWidthMm: 0.08, includeConstruction: true });
    expect(svg.content).toContain('<svg');
    expect(svg.content).not.toContain('\r');
    const dxf = exportToDxf(doc, { version: 'AC1015', includeConstruction: true, outputUnits: 'mm' });
    const audit = auditDxf(dxf.content);
    expect(audit.errors).toHaveLength(0);
    expect(audit.insunits).toBe(4);
    expect(audit.measurement).toBe(1);

    // Reconciliation #2: BaseC1-ext non-overlap + external root circle radius
    const extIn: ThreadMillKinematicsInput = { ...BASE_C1, side: 'external', cutterDiameterMm: 8.0, neckDiameterMm: 5.5 };
    const extRes = evaluateThreadMillKinematics(extIn);
    const extDoc = buildThreadMillSchematic2D(extIn, extRes);
    const extInner = extDoc.layers[0]!.contours[1]!.curves[0]!;
    expect(extInner.kind === 'circle' && extInner.radius).toBeCloseTo(extRes.externalRootDiameterMm / 2, 9);
    const vSection = extDoc.layers[0]!.contours.find((c) => c.id === 'thread-v-section-3pitch')!;
    const vXs = vSection.curves.flatMap((c) => (c.kind === 'line' ? [c.start[0], c.end[0]] : []));
    const cutterMaxX = extRes.orbitPathRadiusMm + extIn.cutterDiameterMm / 2;
    expect(Math.min(...vXs)).toBeCloseTo(cutterMaxX + 4.0, 9);
    expect(Math.max(...vXs)).toBeCloseTo(cutterMaxX + 4.0 + 4.5, 9);
    expect(auditDxf(exportToDxf(extDoc, { version: 'AC1015', includeConstruction: true, outputUnits: 'mm' }).content).errors).toHaveLength(0);

    // Exact 3D overlay geometry checks (internal RH bottom-up CCW vs external RH top-down CW vs internal LH vs external LH)
    const ov = buildThreadMillOverlaySegments(BASE_C1, res);
    expect(ov.cutSegments).toHaveLength(2 * 3 * 18 * 6);
    expect(ov.rapidSegments).toHaveLength((2 * 3 + 1) * 6);
    // Pass 1 starts at Z = -15, ends 3 turns up at Z = -10.5
    expect(ov.cutSegments[0]).toBeCloseTo(res.passes[0]!.orbitRadiusMm, 9);
    expect(ov.cutSegments[1]).toBeCloseTo(0, 9);
    expect(ov.cutSegments[2]).toBeCloseTo(-15, 9);
    expect(ov.cutSegments[4]).toBeGreaterThan(0); // CCW (+Y on step 1)
    expect(ov.cutSegments[5]).toBeGreaterThan(-15); // climbing +Z
    expect(ov.boundingBox.min[0]).toBeCloseTo(-res.orbitPathRadiusMm, 6);
    expect(ov.boundingBox.max[0]).toBeCloseTo(res.orbitPathRadiusMm, 6);
    expect(ov.boundingBox.min[1]).toBeCloseTo(-res.orbitPathRadiusMm * Math.sin((80 * Math.PI) / 180), 6);
    expect(ov.boundingBox.max[1]).toBeCloseTo(res.orbitPathRadiusMm * Math.sin((80 * Math.PI) / 180), 6);
    expect(ov.boundingBox.min[2]).toBeCloseTo(-15, 9);
    expect(ov.boundingBox.max[2]).toBeCloseTo(5, 9);

    const ovExt = buildThreadMillOverlaySegments(extIn, extRes);
    expect(ovExt.cutSegments[2]).toBeCloseTo(0, 9); // top-down starts at Z=0
    expect(ovExt.cutSegments[4]).toBeLessThan(0); // CW (-Y on step 1)
    expect(ovExt.cutSegments[5]).toBeLessThan(0); // descending -Z
    // Defect #1 guard: external overlay NEVER plunges/retracts at X0 Y0; uses radial standoff r + 2.0 and safe Z = 5
    expect(ovExt.rapidSegments).toHaveLength((2 * 4 + 1) * 6);
    const extR1 = extRes.passes[0]!.orbitRadiusMm;
    const extR2 = extRes.passes[1]!.orbitRadiusMm;
    expect(ovExt.rapidSegments.slice(0, 6)).toEqual([extR1 + 2.0, 0, 5, extR1 + 2.0, 0, 0]);
    expect(ovExt.rapidSegments.slice(6, 12)).toEqual([extR1 + 2.0, 0, 0, extR1, 0, 0]);
    expect(ovExt.rapidSegments.slice(18, 24)).toEqual([extR1 + 2.0, 0, -4.5, extR1 + 2.0, 0, 5]);
    expect(ovExt.rapidSegments.slice(24, 30)).toEqual([extR1 + 2.0, 0, 5, extR2 + 2.0, 0, 5]);
    for (let i = 0; i < ovExt.rapidSegments.length; i += 3) {
      expect(ovExt.rapidSegments[i]!).toBeGreaterThanOrEqual(extR2 - 1e-9);
    }
    expect(ovExt.boundingBox.max[0]).toBeCloseTo(extR1 + 2.0, 6);
    const ovIntLh = buildThreadMillOverlaySegments({ ...BASE_C1, handedness: 'left' }, evaluateThreadMillKinematics({ ...BASE_C1, handedness: 'left' }));
    expect(ovIntLh.cutSegments[2]).toBeCloseTo(0, 9);
    expect(ovIntLh.cutSegments[5]).toBeLessThan(0);
    const ovExtLh = buildThreadMillOverlaySegments({ ...extIn, handedness: 'left', threadLengthMm: 1.5 }, evaluateThreadMillKinematics({ ...extIn, handedness: 'left', threadLengthMm: 1.5 }));
    expect(ovExtLh.cutSegments[2]).toBeCloseTo(-1.5, 9);
    expect(ovExtLh.cutSegments[5]).toBeGreaterThan(-1.5);
    expect(ovExtLh.cutSegments).toHaveLength(2 * 1 * 18 * 6);
    for (let i = 0; i < ovExtLh.rapidSegments.length; i += 3) {
      expect(ovExtLh.rapidSegments[i]!).toBeGreaterThanOrEqual(extR2 - 1e-9);
    }
  });

  it('emits exact climb G02/G03 helical NC across all 4 combos (with external boss standoff), G20 inch mode, embedded mode, Bridgeport DRO zero forbidden tokens, and K-08 3x determinism', () => {
    const combos: readonly [ThreadMillKinematicsInput['side'], ThreadMillKinematicsInput['handedness'], 'G02' | 'G03', number, number][] = [
      ['internal', 'right', 'G03', -15.0, -13.5],
      ['internal', 'left', 'G02', 0.0, -1.5],
      ['external', 'right', 'G02', 0.0, -1.5],
      ['external', 'left', 'G03', -15.0, -13.5],
    ];
    for (const [side, handedness, expectedArc, expectedZStart, expectedZEnd] of combos) {
      const inp: ThreadMillKinematicsInput = { ...BASE_C1, side, handedness };
      const res = evaluateThreadMillKinematics(inp);
      const nc = emitThreadMillNcOrDroSnippet(inp, res);
      expect(nc.fileExtension).toBe('.nc');
      expect(nc.filename).toBe('thread-mill-haas-ngc.nc');
      expect(nc.forbiddenCncTokenCount).toBeGreaterThan(0);
      const lines = nc.code.split('\n');
      expect(lines[0]).toBe('%');
      expect(lines[1]).toBe('O9201 (SJ CAD HELICAL THREAD MILL - HAAS NGC)');
      expect(lines[3]).toBe('G90 G94 G17 G21 G40 G49 G80');
      expect(lines[4]).toBe('T2 M06');
      expect(lines[5]).toBe('S4500 M03');
      expect(lines[7]).toBe('G43 H02 Z5.000');
      const fStr = res.programmedCenterlineFeedMmPerMin.toFixed(1);
      if (side === 'internal') {
        expect(lines[6]).toBe('G54 G00 X0.000 Y0.000');
        expect(lines[8]).toBe(`G00 Z${expectedZStart.toFixed(3)}`);
        expect(nc.code).toContain(`G01 X0.000 Y0.000 F${fStr}`);
      } else {
        // Defect #1 guard: external RH & LH NEVER move to X0.000 Y0.000; position radially outside boss before/after Z moves
        const r1 = res.passes[0]!.orbitRadiusMm;
        const rFinal = res.orbitPathRadiusMm;
        const xOff1 = (r1 + 2.0).toFixed(3);
        const xOffFinal = (rFinal + 2.0).toFixed(3);
        expect(nc.code).not.toContain('X0.000 Y0.000');
        expect(lines[6]).toBe(`G54 G00 X${xOff1} Y0.000`);
        expect(lines.slice(8, 14)).toEqual([
          `G00 X${xOff1} Y0.000`,
          `G00 Z${expectedZStart.toFixed(3)}`,
          `G01 X${r1.toFixed(3)} Y0.000 F${fStr}`,
          `${expectedArc} X${r1.toFixed(3)} Y0.000 Z${expectedZEnd.toFixed(3)} I-${r1.toFixed(3)} J0.000 F${fStr}`,
          `G01 X${xOff1} Y0.000 F${fStr}`,
          'G00 Z5.000',
        ]);
        expect(lines.slice(14, 20)).toEqual([
          `G00 X${xOffFinal} Y0.000`,
          `G00 Z${expectedZStart.toFixed(3)}`,
          `G01 X${rFinal.toFixed(3)} Y0.000 F${fStr}`,
          `${expectedArc} X${rFinal.toFixed(3)} Y0.000 Z${expectedZEnd.toFixed(3)} I-${rFinal.toFixed(3)} J0.000 F${fStr}`,
          `G01 X${xOffFinal} Y0.000 F${fStr}`,
          'G00 Z5.000',
        ]);
        // No consecutive duplicate G00 Z5.000 before M05
        expect(lines[lines.length - 6]).toBe(`G01 X${xOffFinal} Y0.000 F${fStr}`);
      }
      expect(nc.code).toContain(`G00 Z${expectedZStart.toFixed(3)}`);
      expect(nc.code).toContain(`${expectedArc} X${res.orbitPathRadiusMm.toFixed(3)} Y0.000 Z${expectedZEnd.toFixed(3)} I-${res.orbitPathRadiusMm.toFixed(3)} J0.000 F${fStr}`);
      expect(lines.slice(-5)).toEqual(['G00 Z5.000', 'M05', 'G53 G00 Z0.', 'M30', '%']);
      expect(nc.code).not.toContain('\r');

      // Embedded mode emits strictly inner tool change + passes with zero %, O9201, M30, or G53
      const emb = emitThreadMillNcOrDroSnippet(inp, res, true);
      const embLines = emb.code.split('\n');
      expect(embLines[0]).toBe('M05');
      expect(embLines[1]).toBe('T2 M06');
      expect(embLines[4]).toBe('G43 H02 Z5.000');
      expect(emb.code).not.toContain('%');
      expect(emb.code).not.toContain('O9201');
      expect(emb.code).not.toContain('M30');
      expect(emb.code).not.toContain('G53');
    }

    // PathPilot .ngc & G20 inch mode (internal + external standoff scaling)
    const tormachIn: ThreadMillKinematicsInput = { ...BASE_C1, machineId: 'tormach-1100mx', outputUnits: 'in' };
    const tormachRes = evaluateThreadMillKinematics(tormachIn);
    const tormachNc = emitThreadMillNcOrDroSnippet(tormachIn, tormachRes);
    expect(tormachNc.fileExtension).toBe('.ngc');
    expect(tormachNc.filename).toBe('thread-mill-pathpilot.ngc');
    const tLines = tormachNc.code.split('\n');
    expect(tLines[0]).toBe('(SJ CAD HELICAL THREAD MILL - TORMACH PATHPILOT)');
    expect(tLines[2]).toBe('G90 G94 G17 G20 G40 G49 G80');
    expect(tLines[3]).toBe('T2 M06 G43 H02');
    expect(tLines[5]).toBe('G54 G00 X0.0000 Y0.0000');
    expect(tLines[6]).toBe(`G00 Z${(5 / 25.4).toFixed(4)}`);
    expect(tLines.slice(-4)).toEqual([`G00 Z${(5 / 25.4).toFixed(4)}`, 'M05', 'G53 G0 Z0.', 'M30']);

    const tormachExtIn: ThreadMillKinematicsInput = { ...tormachIn, side: 'external', cutterDiameterMm: 8.0, neckDiameterMm: 5.5 };
    const tormachExtRes = evaluateThreadMillKinematics(tormachExtIn);
    const tormachExtNc = emitThreadMillNcOrDroSnippet(tormachExtIn, tormachExtRes);
    const extStandoffIn = ((tormachExtRes.passes[0]!.orbitRadiusMm + 2.0) / 25.4).toFixed(4);
    expect(tormachExtNc.code).not.toContain('X0.0000 Y0.0000');
    expect(tormachExtNc.code).toContain(`G54 G00 X${extStandoffIn} Y0.0000`);
    expect(tormachExtNc.code).toContain(`G00 X${extStandoffIn} Y0.0000`);
    expect(tormachExtNc.code.split('\n').slice(-4)).toEqual([`G00 Z${(5 / 25.4).toFixed(4)}`, 'M05', 'G53 G0 Z0.', 'M30']);

    // Bridgeport Series I zero forbidden G/M tokens (OR-04) + exact content
    const bpIn: ThreadMillKinematicsInput = { ...BASE_C1, machineId: 'bridgeport-series-1' };
    const bpRes = evaluateThreadMillKinematics(bpIn);
    const bpDro = emitThreadMillNcOrDroSnippet(bpIn, bpRes);
    expect(bpDro.fileExtension).toBe('.md');
    expect(bpDro.filename).toBe('thread-mill-bridgeport-dro.md');
    expect(bpDro.forbiddenCncTokenCount).toBe(0);
    expect(findForbiddenCncCodeTokens(bpDro.code)).toHaveLength(0);
    expect(bpDro.code).toContain('# Bridgeport Series I Manual Knee-Mill Thread Setup & 3-Wire Inspection Sheet');
    expect(bpDro.code).toContain('internal right-hand, major 10.000 mm, pitch 1.5000 mm, depth 15.000 mm');
    expect(bpDro.code).toContain('cutter diameter 6.000 mm, orbit diameter 4.0000 mm, spindle 4500 RPM');
    expect(bpDro.code).toContain('162.00 mm/min (6.378 in/min), periphery 405.00 mm/min');
    expect(bpDro.code).toContain('best wire 0.8660 mm, used wire 0.8660 mm, over-wires 10.3248 mm');
    expect(bpDro.code).toContain('pass 1 depth 0.5741 mm; pass 2 depth 0.8119 mm');

    // K-08 3x SHA-256 byte-identity + exact Markdown structure
    const r = evaluateThreadMillKinematics(BASE_C1);
    const md1 = renderThreadMillMarkdown(r), md2 = renderThreadMillMarkdown(r), md3 = renderThreadMillMarkdown(r);
    const js1 = serializeThreadMillJson(r), js2 = serializeThreadMillJson(r), js3 = serializeThreadMillJson(r);
    expect(sha256(md1)).toBe(sha256(md2));
    expect(sha256(md2)).toBe(sha256(md3));
    expect(sha256(js1)).toBe(sha256(js2));
    expect(sha256(js2)).toBe(sha256(js3));
    expect(md1).not.toContain('\r');
    expect(md1).not.toContain('## Warnings');
    expect(md1.split('\n')).toHaveLength(13);
    expect(md1).toContain('# Helical Thread-Milling Kinematics & 3-Wire Inspection Sheet (EQ-CAM-016)');
    expect(md1).toContain('| Basic H / d2 / d1 | 1.299038 / 9.025721 / 8.376202 | mm |');
    expect(md1).toContain('| Orbit Diameter / Helix Angle | 4.000000 mm / 6.806973 | deg |');
    expect(md1).toContain('| Feed Comp k_feed / Prog / Periph | 0.400000 / 162.0000 / 405.0000 | mm/min |');
    expect(md1).toContain('| Edge Chip Load / Lateral Force | 0.030000 mm / 34.1530 | N |');
    expect(md1).toContain('| Tip Deflection / Pitch-Dia Error | 26.5379 / 13.2689 | um |');
    expect(md1).toContain('| 3-Wire Best / Used / Over-Wires | 0.866025 / 0.866025 / 10.324760 | mm |');
    const failMd = renderThreadMillMarkdown(evaluateThreadMillKinematics({ ...BASE_C1, wireDiameterMm: 0.6 }));
    expect(failMd).toContain('FAIL');
    expect(failMd).toContain('\n\n## Warnings\n- Deflection/3-wire:');
  });

  it('enforces all domain singularity & Reconciliation #1 validation guards with exact HolemakingCamError codes', () => {
    const expectInvalid = (fn: () => unknown): void => {
      try {
        fn();
        expect.unreachable('Expected HolemakingCamError');
      } catch (err) {
        expect(err).toBeInstanceOf(HolemakingCamError);
        expect((err as HolemakingCamError).name).toBe('HolemakingCamError');
        expect((err as HolemakingCamError).code).toBe('INVALID_THREAD_MILL_PARAMS');
        expect((err as HolemakingCamError).message.length).toBeGreaterThan(5);
      }
    };

    // Reconciliation #1 exact boundary: internal overallStickoutMm === threadLengthMm passes; < throws
    expect(evaluateThreadMillKinematics({ ...BASE_C1, side: 'internal', threadLengthMm: 20, overallStickoutMm: 20 }).passed).toBe(true);
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, side: 'internal', threadLengthMm: 20, overallStickoutMm: 19.99 }));
    expect(evaluateThreadMillKinematics({ ...BASE_C1, side: 'external', threadLengthMm: 20, overallStickoutMm: 18 }).passed).toBe(true);

    // Exact inclusive boundaries pass
    expect(evaluateThreadMillKinematics({ ...BASE_C1, profileAngleDeg: 55, fluteCount: 1, neckDiameterMm: 6.0, radialPasses: 1, springPasses: 0, numberOfStarts: 1 }).passed).toBe(true);
    expect(evaluateThreadMillKinematics({ ...BASE_C1, profileAngleDeg: 60, radialPasses: 12, springPasses: 6, numberOfStarts: 4, side: 'external' }).passed).toBe(true);

    // Every singularity guard
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, majorDiameterMm: 0 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, pitchMm: -1 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, profileAngleDeg: 54.9 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, profileAngleDeg: 60.1 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, majorDiameterMm: 2, pitchMm: 2 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, cutterDiameterMm: 0 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, cutterDiameterMm: 10 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, neckDiameterMm: 6.01 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, fluteCount: 0 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, fluteCount: 2.5 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, radialPasses: 0 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, radialPasses: 13 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, springPasses: -1 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, springPasses: 7 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, numberOfStarts: 0 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, numberOfStarts: 5 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, spindleRpm: Number.NaN }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, targetChipLoadMm: 0 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, pilotBoreDiameterMm: 10 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, pilotBoreDiameterMm: 0 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, pilotBoreDiameterMm: Number.NaN }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, pitchDiameterTolMm: 0 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, wireDiameterMm: -0.5 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, kc11OverrideMpa: 0 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, elasticModulusOverrideMpa: -100 }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, side: 'bad' as unknown as 'internal' }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, handedness: 'bad' as unknown as 'right' }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, cutterStyle: 'bad' as unknown as 'multi-form' }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, machineId: 'bad' as unknown as 'haas-mini-mill' }));
    expectInvalid(() => evaluateThreadMillKinematics({ ...BASE_C1, materialId: 'bad' as unknown as 'al-6061-t6' }));
    expectInvalid(() => computeConstantAreaThreadMillPasses(0.8, 2, 60, 'bad' as unknown as 'internal', 10, 8.5, 6));
    expectInvalid(() => computeConstantAreaThreadMillPasses(0.8, 2, 60, 'internal', 10, null, 6));
    expectInvalid(() => computeConstantAreaThreadMillPasses(0.8, 2, 60, 'internal', 10, 0, 6));
    expectInvalid(() => computeConstantAreaThreadMillPasses(0.8, 2, 60, 'internal', 10, 10, 6));
    expectInvalid(() => computeConstantAreaThreadMillPasses(0.8, 2, 60, 'internal', 10, 8.5, 10));
    expectInvalid(() => computeThreeWireMeasurement(0, 1.5));
  });
});
