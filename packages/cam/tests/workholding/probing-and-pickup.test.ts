import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { findForbiddenCncCodeTokens } from '@sjcad/interchange';
import type { Vec2 } from '@sjcad/kernel';
import type { CamWcsOffset } from '../../src/ir/cam-ir.js';
import { CamValidationError } from '../../src/library/tool-library.js';
import {
  buildMultiSetupWorkholdingPlan,
  computeStylusCompensatedCoordMm,
  emitBridgeportEdgeFinderDroSheet,
  emitHaasRenishawProbeRoutine,
  emitLinuxCncG38ProbeRoutine,
  generateWorkholdingProbeRoutine,
  solveThreePointCircleCenter,
  verifyProbeRoutineBackPlot,
  wcsOffsetToRegisterIndex,
  type WorkholdingProbeCycleKind,
  type WorkholdingProbeRequest,
} from '../../src/workholding/index.js';

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

const ALL_CYCLES: readonly WorkholdingProbeCycleKind[] = [
  'single-surface-z', 'corner-xy-pickup', 'web-pocket-center', 'bore-boss-center', 'three-point-bore',
];
const ALL_WCS: readonly CamWcsOffset[] = ['G54', 'G55', 'G56', 'G57', 'G58', 'G59'];

function makeBaseReq(overrides: Partial<WorkholdingProbeRequest> = {}): WorkholdingProbeRequest {
  return {
    dialect: 'haas-renishaw',
    cycle: 'bore-boss-center',
    wcsOffset: 'G54',
    outputUnits: 'mm',
    programNumber: 9010,
    probeToolNumber: 25,
    stylusOrEdgeFinderDiameterMm: 6.0,
    targetOriginMm: [0, 0, 25],
    featureSizeMm: 24.0,
    probeDepthZMm: -5.0,
    clearanceZMm: 50.0,
    featurePolarity: 'internal',
    ...overrides,
  };
}

function expectCamErr(fn: () => unknown, code: string, field?: string): void {
  let caught: unknown;
  try {
    fn();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(CamValidationError);
  const err = caught as CamValidationError;
  expect(err.code).toBe(code);
  expect(err.message.length).toBeGreaterThan(5);
  if (field !== undefined) expect(err.field).toBe(field);
}

describe('EQ-CAM-013: 3-Dialect CNC Probing & Bridgeport Edge-Finder Pickup Cycles (Trap W1 / W4 / W5)', () => {
  it('Trap W1: enforces G54..G59 -> 1..6 bijection, ±R_tip sign law (<= 1e-12 mm), and 2-point midpoint cancellation', () => {
    ALL_WCS.forEach((wcs, i) => expect(wcsOffsetToRegisterIndex(wcs)).toBe(i + 1));
    expectCamErr(() => wcsOffsetToRegisterIndex('G99' as CamWcsOffset), 'INVALID_WCS_FRAME', 'wcsOffset');

    expect(Math.abs(computeStylusCompensatedCoordMm(0, 1, 6.0) - -3.0)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(computeStylusCompensatedCoordMm(100, -1, 6.0) - 103.0)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(computeStylusCompensatedCoordMm(0, 1, 5.08) - -2.54)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(computeStylusCompensatedCoordMm(0, -1, 10.0) - 5.0)).toBeLessThanOrEqual(1e-12);
    expect(Object.is(computeStylusCompensatedCoordMm(3.0, 1, 6.0), 0)).toBe(true);

    // 2-point midpoint cancellation & internal (+2*R_tip) / external (-2*R_tip) width law
    const rTip = 3.0;
    expect(Math.abs(0.5 * ((40 - rTip) + (10 + rTip)) - 25.0)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(Math.abs((40 - rTip) - (10 + rTip)) + 2 * rTip - 30.0)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(0.5 * ((40 + rTip) + (10 - rTip)) - 25.0)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(Math.abs((40 + rTip) - (10 - rTip)) - 2 * rTip - 30.0)).toBeLessThanOrEqual(1e-12);

    expectCamErr(() => computeStylusCompensatedCoordMm(Number.NaN, 1, 6.0), 'INVALID_OPERATION', 'targetOriginMm');
    expectCamErr(() => computeStylusCompensatedCoordMm(0, 1, 0), 'INVALID_TOOL_GEOMETRY', 'stylusOrEdgeFinderDiameterMm');
    expectCamErr(() => computeStylusCompensatedCoordMm(0, 1, -2), 'INVALID_TOOL_GEOMETRY', 'stylusOrEdgeFinderDiameterMm');
    expectCamErr(() => computeStylusCompensatedCoordMm(0, 0 as 1, 6.0), 'INVALID_OPERATION', 'approachSign');
  });

  it('Trap W1: solves exact analytic 3-point bore & boss circumcenter (<= 1e-9 mm) and rejects collinear/invalid inputs', () => {
    const dStylus = 6.0;
    const rTip = dStylus / 2;
    const borePts = [15, 130, 255].map((deg): Vec2 => [
      35.25 + (12.0 - rTip) * Math.cos((deg * Math.PI) / 180),
      -18.5 + (12.0 - rTip) * Math.sin((deg * Math.PI) / 180),
    ]);
    const boreSol = solveThreePointCircleCenter(borePts[0]!, borePts[1]!, borePts[2]!, dStylus, 'internal');
    expect(Math.abs(boreSol.centerMm[0] - 35.25)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(boreSol.centerMm[1] - -18.5)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(boreSol.circumradiusMm - 9.0)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(boreSol.compensatedDiameterMm - 24.0)).toBeLessThanOrEqual(1e-9);
    expect(boreSol.maxResidualMm).toBeLessThanOrEqual(1e-12);

    const bossPts = [5, 118, 243].map((deg): Vec2 => [
      -12.5 + (15.0 + rTip) * Math.cos((deg * Math.PI) / 180),
      44.25 + (15.0 + rTip) * Math.sin((deg * Math.PI) / 180),
    ]);
    const bossSol = solveThreePointCircleCenter(bossPts[0]!, bossPts[1]!, bossPts[2]!, dStylus, 'external');
    expect(Math.abs(bossSol.centerMm[0] - -12.5)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(bossSol.centerMm[1] - 44.25)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(bossSol.circumradiusMm - 18.0)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(bossSol.compensatedDiameterMm - 30.0)).toBeLessThanOrEqual(1e-9);

    expectCamErr(() => solveThreePointCircleCenter([0, 0], [10, 10], [20, 20], 6.0, 'internal'), 'INVALID_OPERATION', 'threePointAnglesDeg');
    expectCamErr(() => solveThreePointCircleCenter([Number.NaN, 0], [10, 0], [0, 10], 6.0, 'internal'), 'INVALID_OPERATION', 'threePointAnglesDeg');
    expectCamErr(() => solveThreePointCircleCenter([0, 0], [10, 0], [0, 10], 0, 'internal'), 'INVALID_TOOL_GEOMETRY', 'stylusOrEdgeFinderDiameterMm');
    expectCamErr(() => solveThreePointCircleCenter([1, 0], [0, 1], [-1, 0], 4.0, 'external'), 'INVALID_TOOL_GEOMETRY', 'stylusOrEdgeFinderDiameterMm');
  });

  it('Trap W1 & W4: emits Haas NGC Renishaw Inspection Plus across all 5 cycles/units/polarities and catches every tamper trap', () => {
    for (const cycle of ALL_CYCLES) {
      for (const outputUnits of ['mm', 'in'] as const) {
        for (const featurePolarity of ['internal', 'external'] as const) {
          const wcsOffset = ALL_WCS[ALL_CYCLES.indexOf(cycle)]!;
          const req = makeBaseReq({
            dialect: 'haas-renishaw', cycle, wcsOffset, outputUnits, featurePolarity,
            targetOriginMm: [12.5, -8.25, 25.0],
          });
          const out = generateWorkholdingProbeRoutine(req);
          expect(out.schemaVersion).toBe('1.0.0');
          expect(out.dialect).toBe('haas-renishaw');
          expect(out.displayName).toBe('Haas NGC Renishaw WIPS');
          expect(out.fileExtension).toBe('.nc');
          expect(out.filename).toBe(`haas-probe-${cycle}-${wcsOffset.toLowerCase()}.nc`);
          expect(out.sourceTag).toBe('reference-default');
          expect(out.or08OwnerNote).toContain('OR-08 reference-default');
          expect(out.warnings).toEqual([]);
          expect(out.code).not.toContain('\r');
          expect(out.bytes).toBe(Buffer.byteLength(out.code, 'utf8'));
          expect(out.lineCount).toBe(out.code.trimEnd().split('\n').length);
          expect(out.backPlot.passed).toBe(true);
          expect(out.backPlot.failures).toEqual([]);
          expect(out.backPlot.maxCompensationErrorMm).toBeLessThanOrEqual(1e-3);
          expect(out.backPlot.forbiddenCncTokenCount).toBe(0);
          expect(Object.values(out.backPlot.safety).every(Boolean)).toBe(true);
        }
      }
    }

    // Exact G-code lines across Haas cycles
    const zOut = emitHaasRenishawProbeRoutine(makeBaseReq({ cycle: 'single-surface-z', wcsOffset: 'G54', targetOriginMm: [0, 0, 25] }));
    expect(zOut.code).toContain('O09010\n');
    expect(zOut.code).toContain('G65 P9810 Z31.0000 F1500.0\nG65 P9811 Z25.0000 S1.\n');

    const cornerReq = makeBaseReq({ cycle: 'corner-xy-pickup', wcsOffset: 'G59', targetOriginMm: [10.0, 20.0, 25.0], approachSignX: 1, approachSignY: -1 });
    const cornerOut = emitHaasRenishawProbeRoutine(cornerReq);
    expect(cornerOut.code).toContain(
      'G65 P9810 X4.0000 Y14.0000 F1500.0\nG65 P9810 Z20.0000 F1500.0\nG65 P9811 X10.0000 S6.\nG65 P9810 Z50.0000 F1500.0\n' +
      'G65 P9810 X16.0000 Y26.0000 F1500.0\nG65 P9810 Z20.0000 F1500.0\nG65 P9811 Y20.0000 S6.\nG65 P9810 Z50.0000 F1500.0\n' +
      'G65 P9810 X15.0000 Y15.0000 F1500.0\nG65 P9811 Z25.0000 S6.\n',
    );

    const webExt = emitHaasRenishawProbeRoutine(makeBaseReq({ cycle: 'web-pocket-center', featurePolarity: 'external', wcsOffset: 'G56', featureSizeMm: 30 }));
    expect(webExt.code).toContain('G65 P9810 X0.0000 Y0.0000 F1500.0\nG65 P9812 X30.0000 Z20.0000 S3.\nG65 P9812 Y30.0000 Z20.0000 S3.\n');

    const boreInt = emitHaasRenishawProbeRoutine(makeBaseReq({ cycle: 'bore-boss-center', featurePolarity: 'internal', wcsOffset: 'G55', featureSizeMm: 24 }));
    expect(boreInt.code).toContain('G65 P9810 Z20.0000 F1500.0\nG65 P9814 D24.0000 S2.\n');

    const threePtExt = emitHaasRenishawProbeRoutine(makeBaseReq({ cycle: 'three-point-bore', featurePolarity: 'external', wcsOffset: 'G57', featureSizeMm: 32, threePointAnglesDeg: [10, 125, 245] }));
    expect(threePtExt.code).toContain('G65 P9810 X0.0000 Y0.0000 F1500.0\nG65 P9823 D32.0000 Z20.0000 A10.00 B125.00 C245.00 S4.\n');

    // Exhaustive Haas tamper traps (every safety flag + failure message)
    for (const modal of ['G90', 'G94', 'G17', 'G40', 'G49', 'G80', 'G21']) {
      const t = verifyProbeRoutineBackPlot(cornerOut.code.replace(modal, ''), cornerReq);
      expect(t.passed).toBe(false);
      expect(t.safety.hasSafeStartupAndUnitLock).toBe(false);
      expect(t.failures.some((f) => f.includes('startup modal'))).toBe(true);
    }
    const tWrongUnit = verifyProbeRoutineBackPlot(cornerOut.code.replace('G21', 'G21 G20'), cornerReq);
    expect(tWrongUnit.safety.hasSafeStartupAndUnitLock).toBe(false);

    const tM03 = verifyProbeRoutineBackPlot(cornerOut.code.replace('M05', 'M03 S1000'), cornerReq);
    expect(tM03.passed).toBe(false);
    expect(tM03.safety.hasSpindleStoppedForProbe).toBe(false);
    expect(tM03.failures.some((f) => f.includes('Spindle-ON'))).toBe(true);
    expect(verifyProbeRoutineBackPlot(cornerOut.code.replace('M05', 'M04 S500'), cornerReq).safety.hasSpindleStoppedForProbe).toBe(false);

    const tM05Late = verifyProbeRoutineBackPlot(cornerOut.code.replace('M05\n', '').replace('G65 P9832\n', 'G65 P9832\nM05\n'), cornerReq);
    expect(tM05Late.safety.hasSpindleStoppedForProbe).toBe(false);
    expect(tM05Late.failures.some((f) => f.includes('M05 must precede'))).toBe(true);

    const tNoOff = verifyProbeRoutineBackPlot(cornerOut.code.replace('G65 P9833\n', ''), cornerReq);
    expect(tNoOff.safety.hasBalancedProbeOnOff).toBe(false);
    expect(tNoOff.safety.hasSafeRetractAndEnd).toBe(false);
    expect(tNoOff.failures.some((f) => f.includes('Unbalanced'))).toBe(true);
    expect(tNoOff.failures.some((f) => f.includes('G53 G00 Z0.'))).toBe(true);

    const tNoProbeMeas = verifyProbeRoutineBackPlot(boreInt.code.replace('G65 P9814 D24.0000 S2.\n', ''), makeBaseReq({ wcsOffset: 'G55' }));
    expect(tNoProbeMeas.safety.hasBalancedProbeOnOff).toBe(false);
    expect(tNoProbeMeas.safety.hasValidWcsTarget).toBe(false);

    const tCallWhenOff = verifyProbeRoutineBackPlot(cornerOut.code.replace('G65 P9832\n', 'G65 P9810 Z40.0000 F1000.0\nG65 P9832\n'), cornerReq);
    expect(tCallWhenOff.passed).toBe(false);
    expect(tCallWhenOff.failures.some((f) => f.includes('while probe is OFF'))).toBe(true);

    const tMeasWhenOff = verifyProbeRoutineBackPlot(boreInt.code.replace('G65 P9833\n', 'G65 P9833\nG65 P9814 D24.0000 S2.\n'), makeBaseReq({ wcsOffset: 'G55' }));
    expect(tMeasWhenOff.passed).toBe(false);
    expect(tMeasWhenOff.failures.some((f) => f.includes('P9814 called while probe is OFF'))).toBe(true);

    const tNoP9810 = verifyProbeRoutineBackPlot(boreInt.code.replace(/G65 P9810[^\n]*\n/g, ''), makeBaseReq({ wcsOffset: 'G55' }));
    expect(tNoP9810.safety.hasProtectedPositioning).toBe(false);
    expect(tNoP9810.failures.some((f) => f.includes('Missing G65 P9810'))).toBe(true);

    const tRapidCrash = verifyProbeRoutineBackPlot(cornerOut.code.replace('G65 P9810 Z20.0000 F1500.0', 'G00 Z20.0000'), cornerReq);
    expect(tRapidCrash.safety.hasProtectedPositioning).toBe(false);
    expect(tRapidCrash.failures.some((f) => f.includes('Unprotected G00 rapid'))).toBe(true);

    const tBadFeed = verifyProbeRoutineBackPlot(cornerOut.code.replace('F1500.0', 'F9999.0'), cornerReq);
    expect(tBadFeed.safety.hasProtectedPositioning).toBe(false);
    expect(tBadFeed.failures.some((f) => f.includes('missing bounded F'))).toBe(true);
    expect(verifyProbeRoutineBackPlot(cornerOut.code.replace('F1500.0', 'F0.0'), cornerReq).safety.hasProtectedPositioning).toBe(false);
    expect(verifyProbeRoutineBackPlot(cornerOut.code.replace(' F1500.0', ''), cornerReq).safety.hasProtectedPositioning).toBe(false);

    const tWrongWcs = verifyProbeRoutineBackPlot(cornerOut.code.replace('S6.', 'S2.'), cornerReq);
    expect(tWrongWcs.safety.hasValidWcsTarget).toBe(false);
    expect(tWrongWcs.failures.some((f) => f.includes('Expected S6, got S2'))).toBe(true);

    const tDoubleCompX = verifyProbeRoutineBackPlot(cornerOut.code.replace('G65 P9811 X10.0000 S6.', 'G65 P9811 X7.0000 S6.'), cornerReq);
    expect(tDoubleCompX.safety.hasValidStylusCompensation).toBe(false);
    expect(tDoubleCompX.maxCompensationErrorMm).toBeCloseTo(3.0, 4);
    expect(tDoubleCompX.failures.some((f) => f.includes('double-compensation'))).toBe(true);

    const tDoubleCompD = verifyProbeRoutineBackPlot(boreInt.code.replace('D24.0000', 'D18.0000'), makeBaseReq({ wcsOffset: 'G55' }));
    expect(tDoubleCompD.safety.hasValidStylusCompensation).toBe(false);
    expect(tDoubleCompD.maxCompensationErrorMm).toBeCloseTo(6.0, 4);

    const tDoubleCompW = verifyProbeRoutineBackPlot(webExt.code.replace('X30.0000', 'X24.0000'), makeBaseReq({ cycle: 'web-pocket-center', featurePolarity: 'external', wcsOffset: 'G56', featureSizeMm: 30 }));
    expect(tDoubleCompW.safety.hasValidStylusCompensation).toBe(false);

    const tNoM30 = verifyProbeRoutineBackPlot(cornerOut.code.replace('M30\n', ''), cornerReq);
    expect(tNoM30.safety.hasSafeRetractAndEnd).toBe(false);
    expect(verifyProbeRoutineBackPlot(cornerOut.code.replace('G53 G00 Z0.\n', ''), cornerReq).safety.hasSafeRetractAndEnd).toBe(false);
  });

  it('Trap W1 & W4: emits PathPilot/LinuxCNC G38.2 + G10 L20 P1..P6 across all cycles and catches every tamper trap', () => {
    for (const cycle of ALL_CYCLES) {
      for (const outputUnits of ['mm', 'in'] as const) {
        for (const featurePolarity of ['internal', 'external'] as const) {
          const req = makeBaseReq({
            dialect: 'linuxcnc-g38', cycle, wcsOffset: 'G55', outputUnits, featurePolarity,
            targetOriginMm: [15.0, -5.0, 25.0],
          });
          const out = generateWorkholdingProbeRoutine(req);
          expect(out.displayName).toBe('PathPilot / LinuxCNC G38.2');
          expect(out.fileExtension).toBe('.ngc');
          expect(out.filename).toBe(`linuxcnc-probe-${cycle}-g55.ngc`);
          expect(out.sourceTag).toBe('reference-default');
          expect(out.or08OwnerNote).toContain('G38.2');
          expect(out.bytes).toBe(Buffer.byteLength(out.code, 'utf8'));
          expect(out.backPlot.passed).toBe(true);
          expect(out.backPlot.expectedWcsIndex).toBe(2);
          expect(out.backPlot.parsedProbeCallCount).toBeGreaterThanOrEqual(2);
          expect(Object.values(out.backPlot.safety).every(Boolean)).toBe(true);
        }
      }
    }

    // Exact signed ±R_tip G10 L20 values for +X/+Y and -X/-Y approaches, plus single-surface-z, bore, web-ext, 3-pt
    const posReq = makeBaseReq({ dialect: 'linuxcnc-g38', cycle: 'corner-xy-pickup', wcsOffset: 'G55', targetOriginMm: [0, 0, 25], approachSignX: 1, approachSignY: 1 });
    const posOut = emitLinuxCncG38ProbeRoutine(posReq);
    expect(posOut.code).toContain('#<r_tip> = 3.0000\n');
    expect(posOut.code).toContain('G00 X-9.0000 Y5.0000\nG01 Z20.0000 F250.0\nG38.2 X6.0000 F250.0\nG91 G01 X-1.5000 F250.0\nG90 G38.2 X6.0000 F30.0\nG10 L20 P2 X-3.0000\nG01 Z50.0000 F250.0\n');
    expect(posOut.code).toContain('G00 X5.0000 Y-9.0000\nG01 Z20.0000 F250.0\nG38.2 Y6.0000 F250.0\nG91 G01 Y-1.5000 F250.0\nG90 G38.2 Y6.0000 F30.0\nG10 L20 P2 Y-3.0000\nG01 Z50.0000 F250.0\n');

    const negReq = makeBaseReq({ dialect: 'linuxcnc-g38', cycle: 'corner-xy-pickup', wcsOffset: 'G56', targetOriginMm: [100, 60, 25], approachSignX: -1, approachSignY: -1 });
    const negOut = emitLinuxCncG38ProbeRoutine(negReq);
    expect(negOut.code).toContain('G00 X109.0000 Y55.0000\nG01 Z20.0000 F250.0\nG38.2 X94.0000 F250.0\nG91 G01 X1.5000 F250.0\nG90 G38.2 X94.0000 F30.0\nG10 L20 P3 X103.0000\n');
    expect(negOut.code).toContain('G00 X95.0000 Y69.0000\nG01 Z20.0000 F250.0\nG38.2 Y54.0000 F250.0\nG91 G01 Y1.5000 F250.0\nG90 G38.2 Y54.0000 F30.0\nG10 L20 P3 Y63.0000\n');

    const boreInt = emitLinuxCncG38ProbeRoutine(makeBaseReq({ dialect: 'linuxcnc-g38', cycle: 'bore-boss-center', wcsOffset: 'G54', featurePolarity: 'internal' }));
    expect(boreInt.code).toContain('#<w_x> = [ABS[#<x_pos> - #<x_neg>] + [2.0 * #<r_tip>]]');
    expect(boreInt.code).toContain('#<w_y> = [ABS[#<y_pos> - #<y_neg>] + [2.0 * #<r_tip>]]');
    expect(boreInt.backPlot.parsedProbeCallCount).toBe(8);

    const webExtReq = makeBaseReq({ dialect: 'linuxcnc-g38', cycle: 'web-pocket-center', wcsOffset: 'G54', featurePolarity: 'external' });
    const webExt = emitLinuxCncG38ProbeRoutine(webExtReq);
    expect(webExt.code).toContain(
      'G00 X21.0000 Y0.0000\nG01 Z20.0000 F250.0\nG38.2 X0.0000 F250.0\nG91 G01 X1.5000 F250.0\nG90 G38.2 X0.0000 F30.0\n' +
      '#<x_pos> = #5061\nG91 G01 X1.5000 F250.0\nG90 G01 Z50.0000 F250.0\nG00 X-21.0000 Y0.0000\n',
    );
    expect(webExt.code).toContain('#<w_x> = [ABS[#<x_pos> - #<x_neg>] - [2.0 * #<r_tip>]]');
    expect(webExt.backPlot.parsedProbeCallCount).toBe(4);
    expect(webExt.backPlot.passed).toBe(true);

    // Defect #2 positive test: external bore-boss-center probes BOTH X and Y outside-in with clearance-Z hops & G10 L20 X+Y
    const bossExtReq = makeBaseReq({ dialect: 'linuxcnc-g38', cycle: 'bore-boss-center', wcsOffset: 'G54', featurePolarity: 'external' });
    const bossExt = emitLinuxCncG38ProbeRoutine(bossExtReq);
    expect(bossExt.code).toContain('G00 X21.0000 Y0.0000\nG01 Z20.0000 F250.0\nG38.2 X0.0000 F250.0\n');
    expect(bossExt.code).toContain('G90 G01 Z50.0000 F250.0\nG00 X-21.0000 Y0.0000\nG01 Z20.0000 F250.0\n');
    expect(bossExt.code).toContain('#<w_x> = [ABS[#<x_pos> - #<x_neg>] - [2.0 * #<r_tip>]]\nG91 G01 X-1.5000 F250.0\nG90 G01 Z50.0000 F250.0\nG00 X#<x_mid> Y0.0000\nG10 L20 P1 X0.0000\n');
    expect(bossExt.code).toContain('G00 X0.0000 Y21.0000\nG01 Z20.0000 F250.0\nG38.2 Y0.0000 F250.0\nG91 G01 Y1.5000 F250.0\nG90 G38.2 Y0.0000 F30.0\n');
    expect(bossExt.code).toContain('G90 G01 Z50.0000 F250.0\nG00 X0.0000 Y-21.0000\nG01 Z20.0000 F250.0\n');
    expect(bossExt.code).toContain('#<w_y> = [ABS[#<y_pos> - #<y_neg>] - [2.0 * #<r_tip>]]\nG91 G01 Y-1.5000 F250.0\nG90 G01 Z50.0000 F250.0\nG00 X0.0000 Y#<y_mid>\nG10 L20 P1 Y0.0000\n');
    expect(bossExt.backPlot.parsedProbeCallCount).toBe(8);
    expect(bossExt.backPlot.passed).toBe(true);
    expect(Object.values(bossExt.backPlot.safety).every(Boolean)).toBe(true);

    const threePtInt = emitLinuxCncG38ProbeRoutine(makeBaseReq({ dialect: 'linuxcnc-g38', cycle: 'three-point-bore', wcsOffset: 'G54', featurePolarity: 'internal', threePointAnglesDeg: [0, 90, 180] }));
    expect(threePtInt.code).toContain('G38.2 X18.0000 Y0.0000 F250.0\nG91 G01 X-1.5000 Y0.0000 F250.0\nG90 G38.2 X18.0000 Y0.0000 F30.0\n#<x1> = #5061\n#<y1> = #5062\n');
    expect(threePtInt.code).toContain('G38.2 X0.0000 Y18.0000 F250.0\nG91 G01 X0.0000 Y-1.5000 F250.0\nG90 G38.2 X0.0000 Y18.0000 F30.0\n#<x2> = #5061\n#<y2> = #5062\n');
    expect(threePtInt.code).toContain('#<d_comp> = [2.0 * [#<rc> + #<r_tip>]]');
    expect(threePtInt.backPlot.parsedProbeCallCount).toBe(6);

    // Defect #1 positive test: external three-point-bore outside-in at rOuter = 0.5*24 + 6 + 3 = 21 mm, clearance-Z hops, G00 X#<xc> Y#<yc> at clearanceZMm
    const threePtExtReq = makeBaseReq({ dialect: 'linuxcnc-g38', cycle: 'three-point-bore', wcsOffset: 'G54', featurePolarity: 'external', threePointAnglesDeg: [0, 90, 180] });
    const threePtExt = emitLinuxCncG38ProbeRoutine(threePtExtReq);
    expect(threePtExt.code).toContain(
      'G00 Z50.0000\nG00 X0.0000 Y0.0000\n#<r_tip> = 3.0000\n' +
      'G00 X21.0000 Y0.0000\nG01 Z20.0000 F250.0\nG38.2 X0.0000 Y0.0000 F250.0\nG91 G01 X1.5000 Y0.0000 F250.0\nG90 G38.2 X0.0000 Y0.0000 F30.0\n#<x1> = #5061\n#<y1> = #5062\nG91 G01 X1.5000 Y0.0000 F250.0\nG90 G01 Z50.0000 F250.0\n' +
      'G00 X0.0000 Y21.0000\nG01 Z20.0000 F250.0\nG38.2 X0.0000 Y0.0000 F250.0\nG91 G01 X0.0000 Y1.5000 F250.0\nG90 G38.2 X0.0000 Y0.0000 F30.0\n#<x2> = #5061\n#<y2> = #5062\nG91 G01 X0.0000 Y1.5000 F250.0\nG90 G01 Z50.0000 F250.0\n' +
      'G00 X-21.0000 Y0.0000\nG01 Z20.0000 F250.0\nG38.2 X0.0000 Y0.0000 F250.0\nG91 G01 X-1.5000 Y0.0000 F250.0\nG90 G38.2 X0.0000 Y0.0000 F30.0\n#<x3> = #5061\n#<y3> = #5062\nG91 G01 X-1.5000 Y0.0000 F250.0\nG90 G01 Z50.0000 F250.0\n',
    );
    expect(threePtExt.code).toContain('#<d_comp> = [2.0 * [#<rc> - #<r_tip>]]\nG00 X#<xc> Y#<yc>\nG10 L20 P1 X0.0000 Y0.0000\nG53 G00 Z0.0000\nM30\n');
    expect(threePtExt.backPlot.passed).toBe(true);
    expect(threePtExt.backPlot.failures).toEqual([]);
    expect(threePtExt.backPlot.parsedProbeCallCount).toBe(6);
    expect(Object.values(threePtExt.backPlot.safety).every(Boolean)).toBe(true);
    const extHashes = [0, 1, 2].map(() => sha256(emitLinuxCncG38ProbeRoutine(threePtExtReq).code));
    expect(extHashes[0]).toBe(extHashes[1]);
    expect(extHashes[1]).toBe(extHashes[2]);

    // Defect #1 & #2 adversarial negative-control back-plot tests
    const tBossCenterPlunge = verifyProbeRoutineBackPlot(threePtExt.code.replace('#<r_tip> = 3.0000\n', '#<r_tip> = 3.0000\nG01 Z20.0000 F250.0\n'), threePtExtReq);
    expect(tBossCenterPlunge.passed).toBe(false);
    expect(tBossCenterPlunge.safety.hasProtectedPositioning).toBe(false);
    expect(tBossCenterPlunge.failures.some((f) => f.includes('Z plunge inside boss/web envelope'))).toBe(true);

    const tBossLatAtProbeZ = verifyProbeRoutineBackPlot(
      threePtExt.code.replace('G90 G01 Z50.0000 F250.0\n#<det>', 'G90\n#<det>').replace('G00 X#<xc> Y#<yc>', 'G01 X#<xc> Y#<yc> F250.0'),
      threePtExtReq,
    );
    expect(tBossLatAtProbeZ.passed).toBe(false);
    expect(tBossLatAtProbeZ.safety.hasProtectedPositioning).toBe(false);
    expect(tBossLatAtProbeZ.failures.some((f) => f.includes('lateral move below clearance Z'))).toBe(true);

    const tBossInwardBackoff = verifyProbeRoutineBackPlot(threePtExt.code.replace('G91 G01 X1.5000 Y0.0000 F250.0', 'G91 G01 X-1.5000 Y0.0000 F250.0'), threePtExtReq);
    expect(tBossInwardBackoff.passed).toBe(false);
    expect(tBossInwardBackoff.safety.hasProtectedPositioning).toBe(false);

    const tBossPlungeAfterVarCenter = verifyProbeRoutineBackPlot(threePtExt.code.replace('G00 X#<xc> Y#<yc>\n', 'G00 X#<xc> Y#<yc>\nG01 Z20.0000 F250.0\n'), threePtExtReq);
    expect(tBossPlungeAfterVarCenter.passed).toBe(false);
    expect(tBossPlungeAfterVarCenter.safety.hasProtectedPositioning).toBe(false);

    const tWebPlungeInside = verifyProbeRoutineBackPlot(webExt.code.replace('G00 X21.0000 Y0.0000\n', 'G00 X5.0000 Y0.0000\n'), webExtReq);
    expect(tWebPlungeInside.passed).toBe(false);
    expect(tWebPlungeInside.safety.hasProtectedPositioning).toBe(false);
    expect(tWebPlungeInside.failures.some((f) => f.includes('Z plunge inside boss/web envelope'))).toBe(true);

    const tBossMissingY = verifyProbeRoutineBackPlot(bossExt.code.replace('G10 L20 P1 Y0.0000\n', ''), bossExtReq);
    expect(tBossMissingY.passed).toBe(false);
    expect(tBossMissingY.safety.hasValidWcsTarget).toBe(false);
    expect(tBossMissingY.failures.some((f) => f.includes('must set both X and Y'))).toBe(true);

    const zReq = makeBaseReq({ dialect: 'linuxcnc-g38', cycle: 'single-surface-z', wcsOffset: 'G54', targetOriginMm: [0, 0, 25] });
    const zOut = emitLinuxCncG38ProbeRoutine(zReq);
    expect(zOut.code).toContain('G10 L20 P1 Z25.0000\n');

    // Exhaustive LinuxCNC tamper traps + exact failures checks
    const lM3 = verifyProbeRoutineBackPlot(posOut.code.replace('M5', 'M3 S800'), posReq);
    expect(lM3.safety.hasSpindleStoppedForProbe).toBe(false);
    expect(lM3.failures.some((f) => f.includes('M5 must precede'))).toBe(true);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('M5', 'M4 S800'), posReq).safety.hasSpindleStoppedForProbe).toBe(false);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('M5\n', ''), posReq).safety.hasSpindleStoppedForProbe).toBe(false);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('M5\n', '').replace('G38.2 X', 'G38.2 X').concat('M5\n'), posReq).safety.hasSpindleStoppedForProbe).toBe(false);

    const lG383 = verifyProbeRoutineBackPlot(posOut.code.replace('G38.2 X', 'G38.3 X'), posReq);
    expect(lG383.safety.hasBalancedProbeOnOff).toBe(false);
    expect(lG383.failures.some((f) => f.includes('Silent G38.3'))).toBe(true);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('T25 M6 G43 H25\n', ''), posReq).safety.hasBalancedProbeOnOff).toBe(false);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('G43 H25', ''), posReq).safety.hasBalancedProbeOnOff).toBe(false);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('M6 ', ''), posReq).safety.hasBalancedProbeOnOff).toBe(false);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('T25 ', ''), posReq).safety.hasBalancedProbeOnOff).toBe(false);
    expect(verifyProbeRoutineBackPlot(zOut.code.replace('G90 G38.2 Z19.0000 F30.0\n', ''), zReq).safety.hasBalancedProbeOnOff).toBe(false);

    const lP0 = verifyProbeRoutineBackPlot(posOut.code.replace('G10 L20 P2 X-3.0000', 'G10 L20 P0 X-3.0000'), posReq);
    expect(lP0.safety.hasValidWcsTarget).toBe(false);
    expect(lP0.failures.some((f) => f.includes('expected P2, got P0'))).toBe(true);
    const lNoG10 = verifyProbeRoutineBackPlot(posOut.code.replace(/G10 L20[^\n]*\n/g, ''), posReq);
    expect(lNoG10.safety.hasValidWcsTarget).toBe(false);
    expect(lNoG10.failures.some((f) => f.includes('Missing valid G10 L20 P2'))).toBe(true);

    const tInvSign = verifyProbeRoutineBackPlot(posOut.code.replace('G10 L20 P2 X-3.0000', 'G10 L20 P2 X3.0000'), posReq);
    expect(tInvSign.safety.hasValidStylusCompensation).toBe(false);
    expect(tInvSign.maxCompensationErrorMm).toBeCloseTo(6.0, 4);
    expect(tInvSign.failures.some((f) => f.includes('±R_tip compensation mismatch'))).toBe(true);
    expect(verifyProbeRoutineBackPlot(zOut.code.replace('Z25.0000', 'Z22.0000'), zReq).safety.hasValidStylusCompensation).toBe(false);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('#<r_tip> = 3.0000', '#<r_tip> = 2.0000'), posReq).safety.hasValidStylusCompensation).toBe(false);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('#<r_tip> = 3.0000\n', ''), posReq).safety.hasValidStylusCompensation).toBe(false);

    expect(verifyProbeRoutineBackPlot(posOut.code.replace('G01 Z20.0000 F250.0', 'G00 Z20.0000'), posReq).safety.hasProtectedPositioning).toBe(false);
    const lBadF = verifyProbeRoutineBackPlot(posOut.code.replace('G38.2 X6.0000 F250.0', 'G38.2 X6.0000 F900.0'), posReq);
    expect(lBadF.safety.hasProtectedPositioning).toBe(false);
    expect(lBadF.failures.some((f) => f.includes('G38.2 missing bounded F'))).toBe(true);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('G38.2 X6.0000 F250.0', 'G38.2 X6.0000 F0.0'), posReq).safety.hasProtectedPositioning).toBe(false);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('G38.2 X6.0000 F250.0', 'G38.2 X6.0000'), posReq).safety.hasProtectedPositioning).toBe(false);

    const lNoHome = verifyProbeRoutineBackPlot(posOut.code.replace('G53 G00 Z0.0000\n', ''), posReq);
    expect(lNoHome.safety.hasSafeRetractAndEnd).toBe(false);
    expect(lNoHome.failures.some((f) => f.includes('Missing G53 G00 Z0'))).toBe(true);
    expect(verifyProbeRoutineBackPlot(posOut.code.replace('M30\n', ''), posReq).safety.hasSafeRetractAndEnd).toBe(false);
    expect(verifyProbeRoutineBackPlot(`; comment M03\n${posOut.code}`, posReq).passed).toBe(true);
  });

  it('Trap W5 (OR-04): emits Bridgeport Series I 0.200 in & Ø10 mm edge-finder DRO cards with 0 G/M tokens, exact UTF-8 bytes & tamper proofs', () => {
    const plan = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'kurt-d688-vise', machineId: 'bridgeport-series-1', flipMode: 'flip-x-180-g55',
      stockBoundsMm: { min: [0, 0, 0], max: [100, 60, 25] }, op10TopFacingAllowanceMm: 1.0,
    });

    const reqImperial = makeBaseReq({
      dialect: 'bridgeport-edge-finder-dro', cycle: 'corner-xy-pickup', wcsOffset: 'G54',
      stylusOrEdgeFinderDiameterMm: 5.08, targetOriginMm: [0, 0, 25], edgeFinderRpm: 800,
      workholdingPlan: plan, transferFeaturesMm: [{ id: 'BORE-A', label: 'Datum Bore A', pointOp10Mm: [22, 18, 24] }],
    });
    const bp0200 = generateWorkholdingProbeRoutine(reqImperial);
    expect(bp0200.displayName).toBe('Bridgeport Series I Manual Edge-Finder DRO');
    expect(bp0200.fileExtension).toBe('.md');
    expect(bp0200.filename).toBe('bridgeport-dro-pickup-corner-xy-pickup-slot1.md');
    expect(bp0200.sourceTag).toBe('owner-calibrated');
    expect(bp0200.or08OwnerNote).toContain('OR-04 manual Bridgeport Series I DRO');
    expect(bp0200.bytes).toBe(Buffer.byteLength(bp0200.code, 'utf8')); // proves 2-byte (±, ×) & 3-byte (–) UTF-8 byte count!
    expect(findForbiddenCncCodeTokens(bp0200.code)).toEqual([]);
    expect(bp0200.backPlot.forbiddenCncTokenCount).toBe(0);
    expect(bp0200.backPlot.passed).toBe(true);
    expect(bp0200.backPlot.maxCompensationErrorMm).toBe(0);
    expect(bp0200.warnings).toEqual([]);
    expect(bp0200.bridgeportSteps).toHaveLength(3);
    expect(bp0200.bridgeportSteps![0]).toMatchObject({
      stepNumber: 1, axis: 'X', approachDirection: '+X', nominalDatumMm: 0, halfTipOffsetMm: 2.54, droPresetValueMm: -2.54, droPresetValueIn: -0.1,
    });
    expect(bp0200.bridgeportSteps![0]!.instruction).toContain('Approach X edge from -X (traveling +X) at 800 RPM');
    expect(bp0200.bridgeportSteps![0]!.instruction).toContain('traverse +2.5400 mm (+0.10000 in) in +X');
    expect(bp0200.bridgeportSteps![2]).toMatchObject({ stepNumber: 3, axis: 'Z', approachDirection: '-Z', nominalDatumMm: 25, halfTipOffsetMm: 0 });
    expect(bp0200.code).toContain('±2.5400 mm (±0.10000 in)');
    expect(bp0200.code).toContain('Op10 to Op20 Flip-Datum Coordinate Transfer (Op20 Flip (X-180°))');
    expect(bp0200.code).toContain('| BORE-A (Datum Bore A) | 22.000, 18.000, 24.000 | 22.0000 | 42.0000 | 0.0000 | 0.86614 | 1.65354 |');

    // Ø10.000 mm metric edge finder, -X/-Y approach, 1200 RPM (in-band -> 0 warnings), default flip features
    const bp10 = emitBridgeportEdgeFinderDroSheet(makeBaseReq({
      dialect: 'bridgeport-edge-finder-dro', cycle: 'web-pocket-center', wcsOffset: 'G55',
      stylusOrEdgeFinderDiameterMm: 10.0, targetOriginMm: [100, 60, 25], approachSignX: -1, approachSignY: -1,
      edgeFinderRpm: 1200, workholdingPlan: plan,
    }));
    expect(findForbiddenCncCodeTokens(bp10.code)).toEqual([]);
    expect(bp10.warnings).toEqual([]);
    expect(bp10.bridgeportSteps![0]).toMatchObject({ approachDirection: '-X', halfTipOffsetMm: -5, droPresetValueMm: 105 });
    expect(bp10.bridgeportSteps![0]!.instruction).toContain('Approach X edge from +X (traveling -X)');
    expect(bp10.bridgeportSteps![0]!.instruction).toContain('traverse -5.0000 mm (-0.19685 in) in -X');
    expect(bp10.code).toContain('±5.0000 mm (±0.19685 in)');
    expect(bp10.code).toContain('STOCK-CENTER (Stock Centerline)');

    // Out-of-band RPM warnings (700 < 800, 1350 > 1200) & travel overflow warnings
    expect(emitBridgeportEdgeFinderDroSheet(makeBaseReq({ dialect: 'bridgeport-edge-finder-dro', edgeFinderRpm: 700 })).warnings[0]).toContain('800–1,200 RPM');
    expect(emitBridgeportEdgeFinderDroSheet(makeBaseReq({ dialect: 'bridgeport-edge-finder-dro', edgeFinderRpm: 1350 })).warnings[0]).toContain('800–1,200 RPM');
    const bpWide = emitBridgeportEdgeFinderDroSheet(makeBaseReq({
      dialect: 'bridgeport-edge-finder-dro', stylusOrEdgeFinderDiameterMm: 5.08,
      targetOriginMm: [800, 350, 420], clearanceZMm: 450, featureSizeMm: 800,
    }));
    expect(findForbiddenCncCodeTokens(bpWide.code)).toEqual([]);
    expect(bpWide.warnings).toHaveLength(4);

    // Reject RPM <= 0 or > 1500
    expectCamErr(() => emitBridgeportEdgeFinderDroSheet(makeBaseReq({ dialect: 'bridgeport-edge-finder-dro', edgeFinderRpm: 0 })), 'INVALID_STEP_PARAMETER', 'edgeFinderRpm');
    expectCamErr(() => emitBridgeportEdgeFinderDroSheet(makeBaseReq({ dialect: 'bridgeport-edge-finder-dro', edgeFinderRpm: 1501 })), 'INVALID_STEP_PARAMETER', 'edgeFinderRpm');
    expectCamErr(() => emitBridgeportEdgeFinderDroSheet(makeBaseReq({ dialect: 'bridgeport-edge-finder-dro', edgeFinderRpm: Number.NaN })), 'INVALID_STEP_PARAMETER', 'edgeFinderRpm');

    // Adversarial Bridgeport back-plot tamper traps
    const tG54 = verifyProbeRoutineBackPlot(`${bp0200.code}\nG54 M03 S1000\n`, reqImperial);
    expect(tG54.passed).toBe(false);
    expect(tG54.forbiddenCncTokenCount).toBeGreaterThanOrEqual(2);
    expect(tG54.failures.some((f) => f.includes('OR-04 violation'))).toBe(true);
    expect(tG54.safety.hasSpindleStoppedForProbe).toBe(false);
    expect(tG54.safety.hasValidWcsTarget).toBe(false);
    expect(tG54.safety.hasSafeRetractAndEnd).toBe(false);

    const tHighRpm = verifyProbeRoutineBackPlot(bp0200.code.replace(/800 RPM/g, '1800 RPM'), reqImperial);
    expect(tHighRpm.passed).toBe(false);
    expect(tHighRpm.failures.some((f) => f.includes('wiggler RPM'))).toBe(true);
    expect(tHighRpm.safety.hasSafeStartupAndUnitLock).toBe(false);
    expect(tHighRpm.safety.hasSpindleStoppedForProbe).toBe(false);
    expect(verifyProbeRoutineBackPlot(bp0200.code.replace(/800 RPM/g, '0 RPM'), reqImperial).safety.hasSafeStartupAndUnitLock).toBe(false);
    expect(verifyProbeRoutineBackPlot(bp0200.code.replace(/RPM/g, 'speed'), reqImperial).safety.hasSafeStartupAndUnitLock).toBe(false);

    const tNoBacklash = verifyProbeRoutineBackPlot(bp0200.code.replace(/backlash/gi, 'play'), reqImperial);
    expect(tNoBacklash.safety.hasSafeStartupAndUnitLock).toBe(false);

    const tBadShift = verifyProbeRoutineBackPlot(bp0200.code.replace(/2\.5400/g, '5.0800'), reqImperial);
    expect(tBadShift.safety.hasValidStylusCompensation).toBe(false);
    expect(tBadShift.failures.some((f) => f.includes('Half-tip shift'))).toBe(true);
    expect(tBadShift.maxCompensationErrorMm).toBeCloseTo(2.54, 6);
    expect(verifyProbeRoutineBackPlot(bp0200.code.replace(/0\.10000/g, '0.20000'), reqImperial).safety.hasValidStylusCompensation).toBe(false);

    const tNoLift = verifyProbeRoutineBackPlot(bp0200.code.replace(/lift quill Z clear/gi, 'jog'), reqImperial);
    expect(tNoLift.safety.hasProtectedPositioning).toBe(false);
    expect(tNoLift.safety.hasBalancedProbeOnOff).toBe(false);
    expect(tNoLift.failures.some((f) => f.includes('Z-lift clear'))).toBe(true);

    const tWrongSlot = verifyProbeRoutineBackPlot(bp0200.code.replace('Setup Datum #1', 'Setup Datum #4'), reqImperial);
    expect(tWrongSlot.safety.hasValidWcsTarget).toBe(false);
    expect(tWrongSlot.failures.some((f) => f.includes('Missing Setup Datum #1'))).toBe(true);

    const tNoRetract = verifyProbeRoutineBackPlot(bp0200.code.replace(/retract quill/gi, 'hold'), reqImperial);
    expect(tNoRetract.safety.hasSafeRetractAndEnd).toBe(false);
    expect(tNoRetract.failures.some((f) => f.includes('safe quill retract'))).toBe(true);
    expect(verifyProbeRoutineBackPlot(bp0200.code.replace('Final Bench Verification', 'Done'), reqImperial).safety.hasSafeRetractAndEnd).toBe(false);
  });

  it('rejects oversize stylus, invalid feeds/depths/collinear 3-pt angles, and proves K-08 3x SHA-256 across all 3 dialects', () => {
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ cycle: 'bore-boss-center', stylusOrEdgeFinderDiameterMm: 24.0, featureSizeMm: 24.0, featurePolarity: 'internal' })), 'INVALID_TOOL_GEOMETRY', 'stylusOrEdgeFinderDiameterMm');
    expectCamErr(() => emitLinuxCncG38ProbeRoutine(makeBaseReq({ dialect: 'linuxcnc-g38', cycle: 'web-pocket-center', stylusOrEdgeFinderDiameterMm: 10.0, featureSizeMm: 8.0, featurePolarity: 'internal' })), 'INVALID_TOOL_GEOMETRY', 'stylusOrEdgeFinderDiameterMm');
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ cycle: 'three-point-bore', stylusOrEdgeFinderDiameterMm: 24.0, featureSizeMm: 24.0, featurePolarity: 'internal' })), 'INVALID_TOOL_GEOMETRY', 'stylusOrEdgeFinderDiameterMm');
    // External boss permits stylus >= featureSizeMm (probes outside!)
    expect(emitHaasRenishawProbeRoutine(makeBaseReq({ cycle: 'bore-boss-center', stylusOrEdgeFinderDiameterMm: 6.0, featureSizeMm: 5.0, featurePolarity: 'external' })).backPlot.passed).toBe(true);
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ cycle: 'three-point-bore', threePointAnglesDeg: [0, 180, 360] })), 'INVALID_OPERATION', 'threePointAnglesDeg');
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ stylusOrEdgeFinderDiameterMm: 0 })), 'INVALID_TOOL_GEOMETRY', 'stylusOrEdgeFinderDiameterMm');
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ targetOriginMm: [Number.NaN, 0, 25] })), 'INVALID_WCS_FRAME', 'targetOriginMm');
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ featureSizeMm: 0 })), 'INVALID_STEP_PARAMETER', 'featureSizeMm');
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ probeDepthZMm: 2.0 })), 'INVALID_STEP_PARAMETER', 'probeDepthZMm');
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ clearanceZMm: 25.0 })), 'INVALID_STEP_PARAMETER', 'clearanceZMm');
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ probeToolNumber: 0 })), 'INVALID_TOOL_GEOMETRY', 'probeToolNumber');
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ probeToolNumber: 1.5 })), 'INVALID_TOOL_GEOMETRY', 'probeToolNumber');
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ programNumber: 0 })), 'INVALID_OPERATION', 'programNumber');
    expectCamErr(() => emitHaasRenishawProbeRoutine(makeBaseReq({ programNumber: 100000 })), 'INVALID_OPERATION', 'programNumber');
    expectCamErr(() => emitLinuxCncG38ProbeRoutine(makeBaseReq({ dialect: 'linuxcnc-g38', protectedFeedMmPerMin: 600, maxProbeFeedMmPerMin: 500 })), 'INVALID_STEP_PARAMETER', 'protectedFeedMmPerMin');
    expectCamErr(() => emitLinuxCncG38ProbeRoutine(makeBaseReq({ dialect: 'linuxcnc-g38', protectedFeedMmPerMin: 0 })), 'INVALID_STEP_PARAMETER', 'protectedFeedMmPerMin');
    expectCamErr(() => emitLinuxCncG38ProbeRoutine(makeBaseReq({ dialect: 'linuxcnc-g38', protectedFeedMmPerMin: 100, fineProbeFeedMmPerMin: 150 })), 'INVALID_STEP_PARAMETER', 'fineProbeFeedMmPerMin');
    expectCamErr(() => emitLinuxCncG38ProbeRoutine(makeBaseReq({ dialect: 'linuxcnc-g38', fineProbeFeedMmPerMin: 0 })), 'INVALID_STEP_PARAMETER', 'fineProbeFeedMmPerMin');
    expectCamErr(() => emitLinuxCncG38ProbeRoutine(makeBaseReq({ dialect: 'linuxcnc-g38', maxProbeFeedMmPerMin: 0 })), 'INVALID_STEP_PARAMETER', 'maxProbeFeedMmPerMin');

    for (const dialect of ['haas-renishaw', 'linuxcnc-g38', 'bridgeport-edge-finder-dro'] as const) {
      const req = makeBaseReq({
        dialect, cycle: 'three-point-bore', wcsOffset: 'G55',
        stylusOrEdgeFinderDiameterMm: dialect === 'bridgeport-edge-finder-dro' ? 5.08 : 6.0,
      });
      const hashes = [0, 1, 2].map(() => sha256(generateWorkholdingProbeRoutine(req).code));
      expect(hashes[0]).toBe(hashes[1]);
      expect(hashes[1]).toBe(hashes[2]);
    }
  });
});
