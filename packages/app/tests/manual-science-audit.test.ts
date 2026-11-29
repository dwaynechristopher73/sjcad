import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ALL_ASSEMBLY_MATE_KINDS_V2,
  DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS,
  expSE3,
  expSO3,
  logSE3,
  logSO3,
} from '@sjcad/assembly';
import {
  DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
  DEFAULT_CNC_ENVELOPE_MM,
  POST_DIALECT_ORDER,
  STARTER_SHOP_TOOL_LIBRARY,
  computeAnalyticEngagementDeg,
  computeMaterialFeedsAndSpeeds,
  cutterTipOffsetZ,
  format4dp,
  solveForwardKinematics,
  solveInverseKinematics,
} from '@sjcad/cam';
import {
  DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM,
  HG3_ENVELOPE_SPECS,
  NIHS_20_02_CLASSICAL_REFERENCE,
  PERPETUAL_CALENDAR_MONTH_COUNT,
  analyzeInvoluteGearPair,
  analyzeSwissLeverEscapement,
  analyzeToleranceStack,
  buildPerpetualCalendarCamProfile,
  computeFrictionJewelPressFit,
  computeInvoluteGearGeometry,
  createHg3GoingTrainSpec,
  evaluateBearingHousingHoleLimits,
  evaluateIso286Fit,
  getIso286DiameterStep,
  inverseInvolute,
  involute,
} from '@sjcad/horology';
import {
  CASTING_SHRINK_PRESETS,
  DEFAULT_CLICKER_PRESSES,
  DEFAULT_HPGL_UNITS_PER_MM,
  DEFAULT_LASER_BED_MM,
  buildBridgeportDroTable,
  computeDragKnifeArcCompensation,
  computeKerfFromCoupon,
  findForbiddenCncCodeTokens,
} from '@sjcad/interchange';
import {
  ISO_METRIC_THREADS,
  PRECISION_PROFILES,
  VDA_4955_DEFAULT_THRESHOLD_MM,
  computeBendParameters,
  computeTwoFlangeFlatLength,
  evaluateNurbsCurve,
  evaluateParameterTable,
  fromCanonicalMm,
  getPdqThresholdMm,
  getPdqToleranceLimitMm,
  toCanonicalMm,
} from '@sjcad/kernel';
import {
  COBRA_CLASS_4_SPI_MAX,
  COBRA_CLASS_4_SPI_MIN,
  DEVELOPABLE_CURVATURE_THRESHOLD,
  LEATHER_OZ_TO_MM,
  SQUISH_ELASTICITY_PRESETS,
  computeStackThicknessBand,
  createConeFrustumInput,
  mmToOz,
  ozToMm,
  pitchMmToSpi,
  spiToPitchMm,
  unrollAnalyticSurface,
} from '@sjcad/leather';
import {
  SHOP_CALIBRATION_SCHEMA_VERSION,
  createDefaultShopCalibrationProfile,
  validateShopCalibrationProfile,
} from '../src/persistence/shop-calibration-store.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const REGISTRY_PATH = path.join(REPO_ROOT, 'docs', 'manual', 'formula-registry.json');
const BUILD_MANUAL_SCRIPT = path.join(REPO_ROOT, 'scripts', 'build-manual.mjs');

interface FormulaEntry {
  readonly id: string;
  readonly title: string;
  readonly chapter: string;
  readonly domain: string;
  readonly provenance: string;
  readonly formula: string;
  readonly units: string;
  readonly toleranceOrBound: string;
  readonly sourceFiles: readonly string[];
  readonly exportedSymbols: readonly string[];
  readonly verificationTests: readonly string[];
  readonly benchmarkIds: readonly string[];
  readonly calibrationTests: readonly string[];
}

interface FormulaRegistry {
  readonly schemaVersion: string;
  readonly platformVersion: string;
  readonly adr: string;
  readonly provenanceValues: readonly string[];
  readonly chapters: ReadonlyArray<{ readonly id: string; readonly file: string; readonly title: string }>;
  readonly formulas: readonly FormulaEntry[];
}

function loadRegistry(): FormulaRegistry {
  return JSON.parse(readFileSync(REGISTRY_PATH, 'utf8')) as FormulaRegistry;
}

describe('SJ Cad Manual & Formula Registry Structural Audit (ADR 021)', () => {
  it('verifies every chapter, ADR, EQ-* ID, source file, exported symbol, and test file exists', () => {
    const registry = loadRegistry();
    expect(registry.schemaVersion).toBe('1.0.0');
    expect(existsSync(path.join(REPO_ROOT, registry.adr))).toBe(true);
    expect(registry.chapters.length).toBeGreaterThanOrEqual(9);
    expect(registry.formulas.length).toBeGreaterThanOrEqual(30);

    const allowedProvenance = new Set(registry.provenanceValues);
    const chapterTexts = new Map<string, string>();
    for (const ch of registry.chapters) {
      const absChapter = path.join(REPO_ROOT, ch.file);
      expect(existsSync(absChapter), `Missing chapter file: ${ch.file}`).toBe(true);
      chapterTexts.set(ch.file, readFileSync(absChapter, 'utf8'));
    }

    const seenIds = new Set<string>();
    const sourceTextCache = new Map<string, string>();

    for (const entry of registry.formulas) {
      expect(entry.id).toMatch(/^EQ-[A-Z]+-\d{3}$/);
      expect(seenIds.has(entry.id), `Duplicate formula ID: ${entry.id}`).toBe(false);
      seenIds.add(entry.id);

      expect(allowedProvenance.has(entry.provenance), `Invalid provenance on ${entry.id}`).toBe(true);
      const chapterContent = chapterTexts.get(entry.chapter);
      expect(chapterContent, `Unknown chapter ${entry.chapter} on ${entry.id}`).toBeDefined();
      expect(
        chapterContent!.includes(entry.id),
        `Formula ${entry.id} is not referenced in its chapter ${entry.chapter}`,
      ).toBe(true);

      expect(entry.sourceFiles.length).toBeGreaterThan(0);
      let combinedSource = '';
      for (const relSource of entry.sourceFiles) {
        const absSource = path.join(REPO_ROOT, relSource);
        expect(existsSync(absSource), `Missing source file ${relSource} for ${entry.id}`).toBe(true);
        let text = sourceTextCache.get(relSource);
        if (text === undefined) {
          text = readFileSync(absSource, 'utf8');
          sourceTextCache.set(relSource, text);
        }
        combinedSource += `\n${text}`;
      }

      for (const sym of entry.exportedSymbols) {
        const declRe = new RegExp(
          `export\\s+(?:declare\\s+)?(?:async\\s+)?(?:const|let|var|function|class|interface|type|enum)\\s+${sym}\\b`,
        );
        const reExportRe = new RegExp(`export\\s*\\{[^}]*\\b${sym}\\b[^}]*\\}`);
        expect(
          declRe.test(combinedSource) || reExportRe.test(combinedSource),
          `Exported symbol "${sym}" for ${entry.id} not found in [${entry.sourceFiles.join(', ')}]`,
        ).toBe(true);
      }

      expect(entry.verificationTests.length).toBeGreaterThan(0);
      for (const relTest of entry.verificationTests) {
        expect(
          existsSync(path.join(REPO_ROOT, relTest)),
          `Missing verification test ${relTest} for ${entry.id}`,
        ).toBe(true);
      }
    }
  });

  it('compiles a byte-deterministic, zero-CDN offline HTML manual containing every chapter and EQ-* ID', () => {
    const registry = loadRegistry();
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'sjcad-manual-audit-'));
    try {
      const outA = path.join(tmpDir, 'manual-a.html');
      const outB = path.join(tmpDir, 'manual-b.html');
      execFileSync(process.execPath, [BUILD_MANUAL_SCRIPT, '--out', outA], { stdio: 'pipe' });
      execFileSync(process.execPath, [BUILD_MANUAL_SCRIPT, '--out', outB], { stdio: 'pipe' });

      const htmlA = readFileSync(outA, 'utf8');
      const htmlB = readFileSync(outB, 'utf8');
      expect(htmlA).toBe(htmlB);
      expect(htmlA).toContain('<!doctype html>');
      expect(htmlA).not.toMatch(/<(?:script|link)\b[^>]+https?:\/\//i);

      for (const ch of registry.chapters) {
        expect(htmlA).toContain(`id="ch-${ch.id}"`);
      }
      for (const entry of registry.formulas) {
        expect(htmlA).toContain(`id="${entry.id}"`);
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Executable Science Audit — Live Quantitative Verification Across All 7 Packages', () => {
  it('EQ-CORE-001..004: verifies exact unit conversions, precision profile hierarchy, parameter DAG, and PDQ floors', () => {
    // EQ-CORE-001: exact 1 in = 25.4 mm, 1 mm = 1000 um
    expect(toCanonicalMm(1, 'in')).toBe(25.4);
    expect(fromCanonicalMm(25.4, 'in')).toBe(1);
    expect(fromCanonicalMm(1.2345, 'um')).toBeCloseTo(1234.5, 12);
    expect(Math.abs(toCanonicalMm(fromCanonicalMm(17.3456789, 'in'), 'in') - 17.3456789)).toBeLessThanOrEqual(
      1e-12,
    );

    // EQ-CORE-002: strict tolerance hierarchy & internalStop = 0.01 * solverTol
    const { horology, machining, leather } = PRECISION_PROFILES;
    expect(horology.brepToleranceMm).toBe(1e-4);
    expect(machining.brepToleranceMm).toBe(1e-3);
    expect(leather.brepToleranceMm).toBe(5e-2);
    for (const p of [horology, machining, leather]) {
      expect(p.solverInternalStopMm).toBeCloseTo(p.solverToleranceMm * 0.01, 15);
    }

    // EQ-CORE-003: dimensional algebra & cycle rejection
    const evalOk = evaluateParameterTable([
      { name: 'waist', expression: '34 in', unit: 'mm' },
      { name: 'fold', expression: '50.8 mm', unit: 'mm' },
      { name: 'tip', expression: '5.5 in', unit: 'mm' },
      { name: 'total', expression: 'fold + waist + tip', unit: 'mm' },
    ]);
    expect(evalOk.values['total']?.value).toBeCloseTo(50.8 + 34 * 25.4 + 5.5 * 25.4, 12);
    expect(() =>
      evaluateParameterTable([
        { name: 'a', expression: 'b + 1 mm', unit: 'mm' },
        { name: 'b', expression: 'a + 1 mm', unit: 'mm' },
      ]),
    ).toThrow(/cyclic/i);

    // EQ-CORE-004: PDQ profile floors
    expect(VDA_4955_DEFAULT_THRESHOLD_MM).toBe(0.02);
    expect(getPdqThresholdMm('horology')).toBe(0.001);
    expect(getPdqThresholdMm('machining')).toBe(0.02);
    expect(getPdqToleranceLimitMm('horology')).toBe(1e-4);
    expect(getPdqToleranceLimitMm('leather')).toBe(0.02);
  });

  it('EQ-SURF-001: verifies rational NURBS circular arc curvature kappa = 1/R', () => {
    const r = 10;
    const w = Math.SQRT1_2;
    const sample = evaluateNurbsCurve(
      {
        degree: 2,
        poles: [
          [r, 0, 0],
          [r, r, 0],
          [0, r, 0],
        ],
        weights: [1, w, 1],
        knots: [0, 1],
        multiplicities: [3, 3],
      },
      0.5,
    );
    expect(Math.hypot(sample.point[0], sample.point[1])).toBeCloseTo(r, 12);
    expect(sample.curvature).toBeCloseTo(1 / r, 12);
    expect(sample.radiusOfCurvature).toBeCloseTo(r, 12);
  });

  it('EQ-LEATH-001..005: verifies developability threshold, analytic cylinder/cone unroll, SPI pitch, oz->mm, and thickness stacks', () => {
    expect(DEVELOPABLE_CURVATURE_THRESHOLD).toBe(1e-3);
    expect(SQUISH_ELASTICITY_PRESETS['leather-vegtan'].interiorStretchWeight).toBe(4.0);

    // Analytic cylinder unroll: exact area = R * deltaU * deltaV, 0 edge error
    const cyl = unrollAnalyticSurface({
      kind: 'cylinder',
      radius: 20,
      frame: {
        origin: [0, 0, 0],
        xAxis: [1, 0, 0],
        yAxis: [0, 1, 0],
        zAxis: [0, 0, 1],
      },
      uMin: 0,
      uMax: Math.PI,
      vMin: 0,
      vMax: 50,
    });
    expect(cyl.strain.area3DMm2).toBeCloseTo(20 * Math.PI * 50, 9);
    expect(cyl.strain.area2DMm2).toBeCloseTo(cyl.strain.area3DMm2, 9);
    expect(cyl.strain.maxBoundaryEdgeErrorMm).toBeLessThanOrEqual(1e-9);

    // Analytic cone frustum slant height & area
    const cone = unrollAnalyticSurface(
      createConeFrustumInput({
        bottomRadiusMm: 30,
        topRadiusMm: 15,
        heightMm: 40,
      }),
    );
    const slant = Math.hypot(40, 15);
    expect(cone.strain.area3DMm2).toBeCloseTo(Math.PI * (30 + 15) * slant, 9);
    expect(cone.strain.area2DMm2).toBeCloseTo(cone.strain.area3DMm2, 9);

    // Stitch SPI & Hide oz->mm
    expect(COBRA_CLASS_4_SPI_MIN).toBe(3);
    expect(COBRA_CLASS_4_SPI_MAX).toBe(22);
    expect(spiToPitchMm(5)).toBeCloseTo(5.08, 12);
    expect(pitchMmToSpi(5.08)).toBeCloseTo(5, 12);
    expect(LEATHER_OZ_TO_MM).toBeCloseTo(25.4 / 64, 15);
    expect(ozToMm(4)).toBeCloseTo(1.5875, 12);
    expect(mmToOz(1.5875)).toBeCloseTo(4, 12);

    const stack = computeStackThicknessBand([
      { label: 'Face', nominalOz: 5, isSplit: true },
      { label: 'Liner', nominalOz: 3, isSplit: true },
    ]);
    expect(stack.nominalMm).toBeCloseTo(ozToMm(8), 12);
    expect(stack.worstCaseHalfBandMm).toBeCloseTo(0.4, 12);
    expect(stack.rssHalfBandMm).toBeCloseTo(Math.hypot(0.2, 0.2), 12);
  });

  it('EQ-ASSY-001..004 & EQ-SM-001 & EQ-MACH-001: verifies SE(3) exp/log, 19 mates, bend math & ISO 68-1 threads', () => {
    expect(ALL_ASSEMBLY_MATE_KINDS_V2.length).toBe(19);
    expect(DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS.horology).toBe(1e-9);
    expect(DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS.machining).toBe(1e-7);

    // SE(3) exp/log exact round-trip including small-angle branch
    const omegaSmall: [number, number, number] = [1e-7, -2e-7, 3e-7];
    const wSmallOut = logSO3(expSO3(omegaSmall));
    for (let i = 0; i < 3; i += 1) {
      expect(wSmallOut[i]).toBeCloseTo(omegaSmall[i]!, 12);
    }
    const twist: [number, number, number, number, number, number] = [0.3, -0.5, 0.7, 12.5, -4.25, 8.0];
    const twistOut = logSE3(expSE3(twist));
    for (let i = 0; i < 6; i += 1) {
      expect(twistOut[i]).toBeCloseTo(twist[i]!, 11);
    }

    // Sheet-metal 90° bend OSSB, BA, BD, L_flat & exact K-factor inversion
    const bend = computeBendParameters({
      thicknessMm: 2.0,
      insideRadiusMm: 2.0,
      bendAngleRad: Math.PI / 2,
      mode: 'k_factor',
      kFactor: 0.4,
    });
    expect(bend.ossbMm).toBeCloseTo(4.0, 12);
    expect(bend.bendAllowanceMm).toBeCloseTo((Math.PI / 2) * (2.0 + 0.4 * 2.0), 12);
    expect(bend.bendDeductionMm).toBeCloseTo(8.0 - bend.bendAllowanceMm, 12);
    expect(computeTwoFlangeFlatLength(50, 50, bend)).toBeCloseTo(100 - bend.bendDeductionMm, 12);
    const inv = computeBendParameters({
      thicknessMm: 2.0,
      insideRadiusMm: 2.0,
      bendAngleRad: Math.PI / 2,
      mode: 'bend_deduction',
      bendDeductionMm: bend.bendDeductionMm,
    });
    expect(inv.kFactor).toBeCloseTo(0.4, 12);

    // ISO 68-1 M6x1 thread triangle H = (sqrt(3)/2)*P, d2 = d - 0.75*H, d1 = d - 1.25*H
    const m6 = ISO_METRIC_THREADS.M6;
    const h = (Math.sqrt(3) / 2) * m6.pitchMm;
    expect(m6.pitchDiameterMm).toBeCloseTo(6 - 0.75 * h, 4);
    expect(m6.minorDiameterMm).toBeCloseTo(6 - 1.25 * h, 4);
  });

  it('EQ-HORO-001..007: verifies ISO 53 involute, ISO 286 fits, friction jewels, tolerance stack, HG-3 18k VPH & perpetual calendar', () => {
    // Involute & inverseInvolute
    const a20 = (20 * Math.PI) / 180;
    expect(inverseInvolute(involute(a20))).toBeCloseTo(a20, 12);
    const g1 = computeInvoluteGearGeometry({ teeth: 18, moduleMm: 1.5, pressureAngleDeg: 20 });
    expect(g1.minTeethNoUndercut).toBeCloseTo(2 / Math.sin(a20) ** 2, 10);
    expect(g1.hasUndercut).toBe(false);
    const pair = analyzeInvoluteGearPair(
      { teeth: 18, moduleMm: 1.5, pressureAngleDeg: 20 },
      { teeth: 42, moduleMm: 1.5, pressureAngleDeg: 20 },
    );
    expect(pair.operatingCenterDistanceMm).toBeCloseTo(45.0, 12);
    expect(pair.transverseContactRatio).toBeGreaterThan(1.4);

    // Watch-gear provenance gate
    expect(NIHS_20_02_CLASSICAL_REFERENCE.normativelyVerified).toBe(false);

    // ISO 286 normative factor & fits
    const step10 = getIso286DiameterStep(10);
    expect(step10.geometricMeanMm).toBeCloseTo(Math.sqrt(6 * 10), 12);
    expect(step10.standardToleranceFactorUm).toBeCloseTo(
      0.45 * Math.cbrt(step10.geometricMeanMm) + 0.001 * step10.geometricMeanMm,
      12,
    );
    const h7g6 = evaluateIso286Fit(10, 'H7', 'g6');
    expect(h7g6.classification).toBe('clearance');
    expect(h7g6.minClearanceUm).toBe(5);
    expect(h7g6.maxClearanceUm).toBe(29);
    const h7p6 = evaluateIso286Fit(12, 'H7', 'p6');
    expect(h7p6.classification).toBe('interference');
    expect(h7p6.minInterferenceUm).toBe(0);
    expect(h7p6.maxInterferenceUm).toBe(29);
    const k7 = evaluateBearingHousingHoleLimits(22, 'K7');
    expect(k7.upperDeviationUm).toBe(6);
    expect(k7.lowerDeviationUm).toBe(-15);

    // Friction jewel press-fit rule
    expect(DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM).toBe(0.01);
    const jewel = computeFrictionJewelPressFit(1.0);
    expect(jewel.holeDiameterMm).toBeCloseTo(0.99, 12);

    // Tolerance stack WC, RSS, Cp, Cpk
    const stack = analyzeToleranceStack({
      contributors: [
        { id: 'c1', label: 'A', nominalMm: 10, upperTolMm: 0.03, lowerTolMm: -0.03, direction: 1 },
        { id: 'c2', label: 'B', nominalMm: 9.8, upperTolMm: 0.04, lowerTolMm: -0.04, direction: -1 },
      ],
      lslMm: 0.1,
      uslMm: 0.3,
    });
    expect(stack.meanMm).toBeCloseTo(0.2, 12);
    expect(stack.worstCase.symmetricHalfBandMm).toBeCloseTo(0.07, 12);
    expect(stack.rss.halfBandMm).toBeCloseTo(0.05, 12);
    expect(stack.capability?.cp).toBeCloseTo(0.2 / (6 * (0.05 / 3)), 9);
    expect(stack.capability?.cpk).toBeCloseTo(stack.capability!.cp, 9);

    // HG-3 going train 18,000 A/h & Swiss lever draw & 48-month perpetual calendar
    expect(HG3_ENVELOPE_SPECS.targetBeatRateVph).toBe(18_000);
    const hg3Spec = createHg3GoingTrainSpec();
    expect(hg3Spec.stages.length).toBe(4);
    const lever = analyzeSwissLeverEscapement({});
    expect(lever.entryDrawMarginDeg).toBeGreaterThan(0);
    expect(lever.exitDrawMarginDeg).toBeGreaterThan(0);
    expect(PERPETUAL_CALENDAR_MONTH_COUNT).toBe(48);
    const cal = buildPerpetualCalendarCamProfile({});
    expect(cal.totalCycleDays).toBe(1461);
  });

  it('EQ-INT-001..005, EQ-CAM-001..006 & EQ-CAL-001: verifies kerf, HPGL, drag-knife, DRO, CAM kinematics & Test 6 safety gate', () => {
    // Interchange
    expect(computeKerfFromCoupon(50.28, 50.0)).toBeCloseTo(0.14, 12);
    expect(DEFAULT_HPGL_UNITS_PER_MM).toBe(40);
    expect(DEFAULT_LASER_BED_MM.widthMm).toBe(1016);
    expect(DEFAULT_CLICKER_PRESSES.map((p) => p.capacityTons)).toEqual([20, 40]);
    expect(CASTING_SHRINK_PRESETS.C83600.scaleFactor).toBe(1.0156);

    const dragArc = computeDragKnifeArcCompensation(10, 0.5);
    expect(dragArc.spindleRadiusMm).toBeCloseTo(Math.hypot(10, 0.5), 12);
    expect(dragArc.leadAngleRad).toBeCloseTo(Math.atan2(0.5, 10), 12);

    const dro = buildBridgeportDroTable(
      [
        {
          holeId: 'H1',
          worldPositionMm: [35.4, 10],
          diameterMm: 6,
          depthMm: 10,
          through: true,
          callout: 'Drill Ø6.0 mm',
        },
      ],
      [10, 10, 0],
    );
    expect(dro.holes[0]!.xMm).toBeCloseTo(25.4, 4);
    expect(dro.holes[0]!.xIn).toBeCloseTo(1.0, 4);
    expect(findForbiddenCncCodeTokens('MANUAL-DRO-ZERO Tap M6x1')).toEqual([]);

    // CAM
    expect(POST_DIALECT_ORDER.length).toBe(8);
    expect(DEFAULT_CNC_ENVELOPE_MM.maxSpindleRpm).toBe(10_000);
    const t2 = STARTER_SHOP_TOOL_LIBRARY.find((t) => t.id === 'endmill-flat-6mm')!;
    const fs = computeMaterialFeedsAndSpeeds(t2, 'al-6061-t6');
    expect(fs.spindleRpm).toBe(10_000); // raw 10610 clamped to 10,000
    expect(fs.feedRateMmPerMin).toBe(Math.round(10_000 * 3 * 0.04));
    expect(computeAnalyticEngagementDeg(3, 3)).toBeCloseTo(90, 12);

    const t6 = STARTER_SHOP_TOOL_LIBRARY.find((t) => t.id === 'endmill-ball-6mm')!;
    expect(cutterTipOffsetZ(0, t6)).toBe(0);
    expect(cutterTipOffsetZ(3, t6)).toBeCloseTo(3, 12);
    expect(format4dp(-0.00001)).toBe('0.0000');

    // 5-axis A/C trunnion FK/IK round-trip
    const targetAxis: [number, number, number] = [0.25, -0.35, Math.sqrt(1 - 0.25 ** 2 - 0.35 ** 2)];
    const ik = solveInverseKinematics(
      [10, 20, 30],
      targetAxis,
      DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
      { aDeg: 0, cDeg: 0 },
      true,
    );
    const fk = solveForwardKinematics(
      ik.machineXyzMm,
      { aDeg: ik.aDeg, bDeg: ik.bDeg, cDeg: ik.cDeg },
      DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
      true,
    );
    for (let i = 0; i < 3; i += 1) {
      expect(fk.toolAxisWcs[i]).toBeCloseTo(targetAxis[i]!, 9);
    }

    // EQ-CAL-001: Test 6 CNC Commissioning Safety Gate
    expect(SHOP_CALIBRATION_SCHEMA_VERSION).toBe('1.0.0');
    const baseProfile = createDefaultShopCalibrationProfile();
    expect(validateShopCalibrationProfile(baseProfile).ok).toBe(true);

    const unsafeCnc = {
      ...baseProfile,
      cnc: { ...baseProfile.cnc, sourceTag: 'owner-calibrated' as const, airCutVerified: false, couponMaxErrorMm: 0.02 },
    };
    expect(validateShopCalibrationProfile(unsafeCnc).ok).toBe(false);

    const badCouponCnc = {
      ...baseProfile,
      cnc: { ...baseProfile.cnc, sourceTag: 'owner-calibrated' as const, airCutVerified: true, couponMaxErrorMm: 0.06 },
    };
    expect(validateShopCalibrationProfile(badCouponCnc).ok).toBe(false);

    const safeCnc = {
      ...baseProfile,
      cnc: { ...baseProfile.cnc, sourceTag: 'owner-calibrated' as const, airCutVerified: true, couponMaxErrorMm: 0.03 },
    };
    expect(validateShopCalibrationProfile(safeCnc).ok).toBe(true);
  });
});
