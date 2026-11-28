import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@sjcad/kernel';
import {
  assembleCamProgram,
  computeToolpathMetrics,
  DEFAULT_WCS_G54,
  type CamMachineKinematicsConfig,
  type CamOperationResult,
  type CamProgram,
  type CamSetupSpec,
  type ToolpathMove,
} from '../src/ir/cam-ir.js';
import {
  CamValidationError,
  findStarterShopTool,
} from '../src/library/tool-library.js';
import {
  backPlotAndVerifyPostOutput,
  format4dp,
  getPostProcessor,
  OR08_REFERENCE_BANNER,
  POST_DIALECT_ORDER,
  postProcessCamProgram,
} from '../src/posts/index.js';

function makeSetup(kinematics?: CamMachineKinematicsConfig): CamSetupSpec {
  return {
    id: 'setup-or08',
    name: 'OR-08 CNC Shop Setup',
    stock: {
      kind: 'box',
      boundingBoxMm: { min: [0, 0, -25], max: [120, 100, 0] },
      materialId: 'al-6061-t6',
      sourceTag: 'reference-default',
    },
    wcs: DEFAULT_WCS_G54,
    clearanceZMm: 20,
    retractZMm: 5,
    kinematics,
  };
}

function make25DProgram(): CamProgram {
  const mill = findStarterShopTool('endmill-flat-6mm')!;
  const drill = findStarterShopTool('drill-5mm-jobber')!;

  const contourMoves: readonly ToolpathMove[] = [
    { kind: 'wcs', gCodeOffset: 'G54' },
    {
      kind: 'tool-change',
      toolNumber: mill.toolNumber,
      lengthOffsetRegister: mill.lengthOffsetRegister,
      diameterOffsetRegister: mill.diameterOffsetRegister,
      toolName: mill.name,
    },
    { kind: 'spindle', state: 'cw', rpm: 9500 },
    { kind: 'coolant', mode: 'flood' },
    { kind: 'rapid', target: [10, 10, 20] },
    { kind: 'rapid', target: [10, 10, 5] },
    { kind: 'linear', target: [10, 10, -4], feedMmPerMin: 300, role: 'plunge' },
    { kind: 'linear', target: [50, 10, -4], feedMmPerMin: 1140, role: 'cut' },
    // 90 deg CCW arc of radius 10 mm centered at (50, 20) -> ends at (60, 20)
    { kind: 'arc-ccw', plane: 'XY', target: [60, 20, -4], centerOffset: [0, 10, 0], feedMmPerMin: 1140, role: 'cut' },
    { kind: 'linear', target: [60, 40, -4], feedMmPerMin: 1140, role: 'cut' },
    // Full 360 deg CW circle at (60, 40), center at (50, 40), R=10 mm
    { kind: 'arc-cw', plane: 'XY', target: [60, 40, -4], centerOffset: [-10, 0, 0], feedMmPerMin: 1140, role: 'cut' },
    // XZ vertical lead-out arc (plane switch G18 -> G17 restore)
    { kind: 'arc-ccw', plane: 'XZ', target: [65, 40, 1], centerOffset: [0, 0, 5], feedMmPerMin: 800, role: 'lead-out' },
    { kind: 'rapid', target: [65, 40, 20] },
  ];

  const drillMoves: readonly ToolpathMove[] = [
    {
      kind: 'tool-change',
      toolNumber: drill.toolNumber,
      lengthOffsetRegister: drill.lengthOffsetRegister,
      diameterOffsetRegister: drill.diameterOffsetRegister,
      toolName: drill.name,
    },
    { kind: 'spindle', state: 'cw', rpm: 4500 },
    { kind: 'coolant', mode: 'flood' },
    { kind: 'drill-cycle', cycle: 'peck', target: [25, 25, -12], retractZMm: 3, peckDepthMm: 4, feedMmPerMin: 320 },
    { kind: 'drill-cycle', cycle: 'standard', target: [45, 25, -10], retractZMm: 3, dwellSec: 0.25, feedMmPerMin: 320 },
    { kind: 'rapid', target: [45, 25, 20] },
  ];

  const op1: CamOperationResult = {
    operationId: 'op-contour',
    name: '2D Contour with Arcs',
    strategy: '2d-contour',
    axisTier: '2.5-axis',
    tool: mill,
    moves: contourMoves,
    ...computeToolpathMetrics(contourMoves),
    maxEngagementAngleDeg: 40,
    diagnostics: [],
  };
  const op2: CamOperationResult = {
    operationId: 'op-drill',
    name: 'Peck & Spot Drilling',
    strategy: 'drill',
    axisTier: '2.5-axis',
    tool: drill,
    moves: drillMoves,
    ...computeToolpathMetrics(drillMoves),
    maxEngagementAngleDeg: 0,
    diagnostics: [],
  };
  return assembleCamProgram('OR08_25D', 'OR-08 2.5D Boss & Holes', makeSetup(), [op1, op2]);
}

function make3Plus2Program(kin: CamMachineKinematicsConfig): CamProgram {
  const mill = findStarterShopTool('endmill-flat-6mm')!;
  const aRad = (30 * Math.PI) / 180;
  // Tilted about X by +30 deg: x=[1,0,0], y=[0,cos30,sin30], z=[0,-sin30,cos30]
  //Wait: check AC trunnion FK for A=-30, C=0: [sin(-30)sin0, sin(-30)cos0, cos(-30)] = [0, -0.5, 0.8660254]
  const xAxis: Vec3 = [1, 0, 0];
  const yAxis: Vec3 = [0, Math.cos(aRad), Math.sin(aRad)];
  const zAxis: Vec3 = [0, -Math.sin(aRad), Math.cos(aRad)];

  const moves: readonly ToolpathMove[] = [
    { kind: 'wcs', gCodeOffset: 'G54' },
    {
      kind: 'tool-change',
      toolNumber: mill.toolNumber,
      lengthOffsetRegister: mill.lengthOffsetRegister,
      diameterOffsetRegister: mill.diameterOffsetRegister,
      toolName: mill.name,
    },
    { kind: 'spindle', state: 'cw', rpm: 8000 },
    { kind: 'coolant', mode: 'mist' },
    {
      kind: 'workplane',
      mode: 'activate',
      originMm: [20, 15, -5],
      xAxis,
      yAxis,
      zAxis,
      rotaryDeg: { aDeg: -30, cDeg: 0 },
    },
    { kind: 'rapid', target: [0, 0, 10] },
    { kind: 'linear', target: [0, 0, -2], feedMmPerMin: 250, role: 'plunge' },
    { kind: 'linear', target: [25, 0, -2], feedMmPerMin: 900, role: 'cut' },
    { kind: 'arc-ccw', plane: 'XY', target: [30, 5, -2], centerOffset: [0, 5, 0], feedMmPerMin: 900, role: 'cut' },
    { kind: 'linear', target: [30, 20, -2], feedMmPerMin: 900, role: 'cut' },
    { kind: 'rapid', target: [30, 20, 10] },
    { kind: 'workplane', mode: 'cancel', originMm: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], zAxis: [0, 0, 1] },
  ];

  const op: CamOperationResult = {
    operationId: 'op-3plus2',
    name: '3+2 Tilted Face',
    strategy: '3plus2-positional',
    axisTier: '5-axis-simultaneous',
    tool: mill,
    moves,
    ...computeToolpathMetrics(moves),
    maxEngagementAngleDeg: 35,
    diagnostics: [],
  };
  return assembleCamProgram('OR08_3P2', 'OR-08 3+2 Indexed Face', makeSetup(kin), [op]);
}

function make5AxisProgram(kin: CamMachineKinematicsConfig, useTcpc: boolean): CamProgram {
  const ball = findStarterShopTool('endmill-ball-6mm')!;
  const moves: ToolpathMove[] = [
    { kind: 'wcs', gCodeOffset: 'G54' },
    {
      kind: 'tool-change',
      toolNumber: ball.toolNumber,
      lengthOffsetRegister: ball.lengthOffsetRegister,
      diameterOffsetRegister: ball.diameterOffsetRegister,
      toolName: ball.name,
    },
    { kind: 'spindle', state: 'cw', rpm: 9500 },
    { kind: 'coolant', mode: 'flood' },
  ];
  if (useTcpc) {
    moves.push({ kind: 'rtcp', enabled: true, lengthOffsetRegister: ball.lengthOffsetRegister });
  } else {
    moves.push({ kind: 'feed-mode', mode: 'inverse-time' });
  }
  const steps = 12;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const aDeg = 10 + 25 * t;
    const cDeg = -45 + 90 * t;
    const aR = (aDeg * Math.PI) / 180;
    const cR = (cDeg * Math.PI) / 180;
    const toolAxis: Vec3 = [Math.sin(aR) * Math.sin(cR), Math.sin(aR) * Math.cos(cR), Math.cos(aR)];
    const target: Vec3 = [20 + 40 * t, 15 + 10 * Math.sin(t * Math.PI), -5 - 3 * t];
    if (i === 0) {
      moves.push({ kind: 'rapid', target: [target[0], target[1], 20], toolAxis, aDeg, cAxisDeg: cDeg });
      moves.push({ kind: 'linear', target, feedMmPerMin: 600, role: 'plunge', toolAxis, aDeg, cAxisDeg: cDeg });
    } else {
      moves.push({ kind: 'linear', target, feedMmPerMin: 800, role: 'cut', toolAxis, aDeg, cAxisDeg: cDeg });
    }
  }
  if (useTcpc) moves.push({ kind: 'rtcp', enabled: false });
  else moves.push({ kind: 'feed-mode', mode: 'units-per-min' });

  const op: CamOperationResult = {
    operationId: 'op-5ax',
    name: '5-Axis Simultaneous Pass',
    strategy: '5-axis-surface',
    axisTier: '5-axis-simultaneous',
    tool: ball,
    moves,
    ...computeToolpathMetrics(moves),
    maxEngagementAngleDeg: 25,
    maxAxisStepDeg: 0.9,
    diagnostics: [],
  };
  return assembleCamProgram('OR08_5AX', 'OR-08 5-Axis Simultaneous', makeSetup(kin), [op]);
}

describe('M7.3 OR-08 Priority #1 Haas NGC, Priority #2 LinuxCNC/PathPilot & 7 CNC Safety Gates', { timeout: 15_000 }, () => {
  it('locks OR-08 priority ordering (Haas #1, LinuxCNC/PathPilot #2) and reference-default provenance', () => {
    expect(POST_DIALECT_ORDER).toEqual([
      'haas-ngc',
      'linuxcnc-pathpilot',
      'grbl',
      'mach3-4',
      'fanuc',
      'siemens-sinumerik',
      'heidenhain-tnc',
      'hpgl-plt',
    ]);
    expect(getPostProcessor('haas-ngc').defaultExtension).toBe('.nc');
    expect(getPostProcessor('linuxcnc-pathpilot').defaultExtension).toBe('.ngc');
    expect(format4dp(-0.00001)).toBe('0.0000');
    expect(format4dp(-0)).toBe('0.0000');
  });

  it('posts and back-plots Priority #1 Haas NGC (mm & in, 2.5D arcs/drills, 3+2 G254/G68.2, 5-axis G234 TCPC & G93 non-TCPC)', () => {
    const prog25 = make25DProgram();
    for (const outputUnits of ['mm', 'in'] as const) {
      const out = postProcessCamProgram(prog25, {
        dialect: 'haas-ngc',
        outputUnits,
        hsmMode: 'finish',
        hsmToleranceMm: 0.005,
      });
      expect(out.fileExtension).toBe('.nc');
      expect(out.sourceTag).toBe('reference-default');
      expect(out.or08OwnerNote).toContain('TODO-OWNER');
      expect(out.code).toContain(OR08_REFERENCE_BANNER);
      expect(out.code).toContain(outputUnits === 'mm' ? 'G21' : 'G20');
      expect(out.code).toContain('G187 P3');
      expect(out.code).toContain('G18');
      expect(out.code).not.toContain('-0.0000');
      expect(out.code).not.toContain('\r');

      const report = backPlotAndVerifyPostOutput(prog25, out, { dialect: 'haas-ngc', outputUnits });
      const unitTol = outputUnits === 'mm' ? 1e-4 : 1e-4 * 25.4;
      expect(report.parseErrors).toEqual([]);
      expect(report.passed).toBe(true);
      expect(report.maxTipErrorMm).toBeLessThanOrEqual(unitTol);
      expect(report.maxArcRadiusErrorMm).toBeLessThanOrEqual(unitTol);
      expect(Object.values(report.safetyChecks).every(Boolean)).toBe(true);
    }

    const kinTcpc: CamMachineKinematicsConfig = {
      topology: '5-axis-ac-trunnion',
      primaryAxis: 'A',
      secondaryAxis: 'C',
      primaryLimitsDeg: [-110, 110],
      pivotToGaugeLengthMm: 150,
      pivotOffsetMm: [0, 0, -150],
      maxRapidMmPerMin: 12_000,
      maxAxisStepDeg: 1.0,
      supportsTcpc: true,
      supportsTiltedWorkPlane: true,
      supportsInverseTimeFeed: true,
      supportsArcPlanes: true,
      sourceTag: 'reference-default',
    };
    const p32 = make3Plus2Program(kinTcpc);
    const out32 = postProcessCamProgram(p32, { dialect: 'haas-ngc', kinematics: kinTcpc });
    expect(out32.code).toContain('G254');
    expect(out32.code).toContain('G68.2');
    expect(out32.code).toContain('G255');
    expect(out32.code).toContain('G69');
    const rep32 = backPlotAndVerifyPostOutput(p32, out32, { dialect: 'haas-ngc', kinematics: kinTcpc });
    expect(rep32.passed).toBe(true);
    expect(rep32.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
    expect(rep32.maxAxisErrorDeg).toBeLessThanOrEqual(1e-3);

    const p5Tcpc = make5AxisProgram(kinTcpc, true);
    const out5Tcpc = postProcessCamProgram(p5Tcpc, { dialect: 'haas-ngc', kinematics: kinTcpc });
    expect(out5Tcpc.code).toContain('G234');
    const rep5Tcpc = backPlotAndVerifyPostOutput(p5Tcpc, out5Tcpc, { dialect: 'haas-ngc', kinematics: kinTcpc });
    expect(rep5Tcpc.passed).toBe(true);
    expect(rep5Tcpc.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
    expect(rep5Tcpc.maxAxisErrorDeg).toBeLessThanOrEqual(1e-3);

    const kinNonTcpc: CamMachineKinematicsConfig = { ...kinTcpc, supportsTcpc: false };
    const p5NonTcpc = make5AxisProgram(kinNonTcpc, false);
    const out5NonTcpc = postProcessCamProgram(p5NonTcpc, { dialect: 'haas-ngc', kinematics: kinNonTcpc });
    expect(out5NonTcpc.code).toContain('G93');
    expect(out5NonTcpc.code).toContain('G94');
    const rep5NonTcpc = backPlotAndVerifyPostOutput(p5NonTcpc, out5NonTcpc, { dialect: 'haas-ngc', kinematics: kinNonTcpc });
    expect(rep5NonTcpc.passed).toBe(true);
    expect(rep5NonTcpc.maxTipErrorMm).toBeLessThanOrEqual(1e-3);
    expect(rep5NonTcpc.maxAxisErrorDeg).toBeLessThanOrEqual(1e-3);
  });

  it('posts and back-plots Priority #2 LinuxCNC / PathPilot (mm & in, G64, 3+2 pre-transform, 5-axis G43.4 & non-TCPC G93)', () => {
    const prog25 = make25DProgram();
    for (const outputUnits of ['mm', 'in'] as const) {
      const out = postProcessCamProgram(prog25, {
        dialect: 'linuxcnc-pathpilot',
        outputUnits,
        hsmMode: 'medium',
        hsmToleranceMm: 0.01,
      });
      expect(out.fileExtension).toBe('.ngc');
      expect(out.code).toContain('G64 P');
      const rep = backPlotAndVerifyPostOutput(prog25, out, { dialect: 'linuxcnc-pathpilot', outputUnits });
      const unitTol = outputUnits === 'mm' ? 1e-4 : 1e-4 * 25.4;
      expect(rep.passed).toBe(true);
      expect(rep.maxTipErrorMm).toBeLessThanOrEqual(unitTol);
      expect(rep.maxArcRadiusErrorMm).toBeLessThanOrEqual(unitTol);
    }

    const kin: CamMachineKinematicsConfig = {
      topology: '5-axis-ac-trunnion',
      primaryAxis: 'A',
      secondaryAxis: 'C',
      primaryLimitsDeg: [-110, 110],
      pivotToGaugeLengthMm: 150,
      pivotOffsetMm: [0, 0, -150],
      maxRapidMmPerMin: 10_000,
      maxAxisStepDeg: 1.0,
      supportsTcpc: true,
      supportsTiltedWorkPlane: false,
      supportsInverseTimeFeed: true,
      supportsArcPlanes: true,
      sourceTag: 'reference-default',
    };
    const p32 = make3Plus2Program(kin);
    const out32 = postProcessCamProgram(p32, { dialect: 'linuxcnc-pathpilot', kinematics: kin });
    const rep32 = backPlotAndVerifyPostOutput(p32, out32, { dialect: 'linuxcnc-pathpilot', kinematics: kin });
    expect(rep32.passed).toBe(true);
    expect(rep32.maxTipErrorMm).toBeLessThanOrEqual(1e-3);

    const p5 = make5AxisProgram(kin, true);
    const out5 = postProcessCamProgram(p5, { dialect: 'linuxcnc-pathpilot', kinematics: kin });
    expect(out5.code).toContain('G43.4');
    const rep5 = backPlotAndVerifyPostOutput(p5, out5, { dialect: 'linuxcnc-pathpilot', kinematics: kin });
    expect(rep5.passed).toBe(true);
    expect(rep5.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
    expect(rep5.maxAxisErrorDeg).toBeLessThanOrEqual(1e-3);
  });

  it('enforces all 7 Hamilton CNC shop-safety hazard gates (degenerate arcs, G93 clamp, auto-cancel TCPC/TWP, rotary limits)', () => {
    const mill = findStarterShopTool('endmill-flat-6mm')!;

    // Hazard #3: Degenerate tiny arc auto-linearized; mismatched arc radius throws
    const badArcMoves: readonly ToolpathMove[] = [
      { kind: 'rapid', target: [10, 10, 0] },
      { kind: 'arc-ccw', plane: 'XY', target: [20, 10, 0], centerOffset: [4, 2, 0], feedMmPerMin: 600, role: 'cut' },
    ];
    const badArcProg = assembleCamProgram('BAD_ARC', 'Bad Arc', makeSetup(), [{
      operationId: 'op-bad-arc', name: 'Bad Arc', strategy: '2d-contour', axisTier: '2.5-axis',
      tool: mill, moves: badArcMoves, ...computeToolpathMetrics(badArcMoves), maxEngagementAngleDeg: 0, diagnostics: [],
    }]);
    expect(() => postProcessCamProgram(badArcProg, { dialect: 'haas-ngc' })).toThrow(CamValidationError);

    const tinyArcMoves: readonly ToolpathMove[] = [
      { kind: 'rapid', target: [10, 10, 0] },
      { kind: 'arc-ccw', plane: 'XY', target: [10.005, 10.005, 0], centerOffset: [0.005, 0, 0], feedMmPerMin: 600, role: 'cut' },
    ];
    const tinyArcProg = assembleCamProgram('TINY_ARC', 'Tiny Arc', makeSetup(), [{
      operationId: 'op-tiny', name: 'Tiny Arc', strategy: '2d-contour', axisTier: '2.5-axis',
      tool: mill, moves: tinyArcMoves, ...computeToolpathMetrics(tinyArcMoves), maxEngagementAngleDeg: 0, diagnostics: [],
    }]);
    const tinyOut = postProcessCamProgram(tinyArcProg, { dialect: 'haas-ngc' });
    expect(tinyOut.code).not.toMatch(/\bG[23]\b/);

    // Hazard #4: Out-of-range rotary travel limit throws KINEMATICS_LIMIT_EXCEEDED
    const kin: CamMachineKinematicsConfig = {
      topology: '5-axis-ac-trunnion', primaryAxis: 'A', secondaryAxis: 'C', primaryLimitsDeg: [-110, 110],
      maxRapidMmPerMin: 10_000, maxAxisStepDeg: 1.0, supportsTcpc: true, supportsTiltedWorkPlane: true,
      supportsInverseTimeFeed: true, supportsArcPlanes: true, sourceTag: 'reference-default',
    };
    const overMoves: readonly ToolpathMove[] = [
      { kind: 'rapid', target: [10, 10, 20], aDeg: 125, cAxisDeg: 0 },
    ];
    const overProg = assembleCamProgram('OVER_ROT', 'Over Rotary', makeSetup(kin), [{
      operationId: 'op-over', name: 'Over Rotary', strategy: '5-axis-surface', axisTier: '5-axis-simultaneous',
      tool: mill, moves: overMoves, ...computeToolpathMetrics(overMoves), maxEngagementAngleDeg: 0, diagnostics: [],
    }]);
    try {
      postProcessCamProgram(overProg, { dialect: 'haas-ngc', kinematics: kin });
      expect.unreachable('Expected KINEMATICS_LIMIT_EXCEEDED');
    } catch (err) {
      expect(err).toBeInstanceOf(CamValidationError);
      expect((err as CamValidationError).code).toBe('KINEMATICS_LIMIT_EXCEEDED');
    }

    // Hazard #5 & #6: Uncancelled TCPC + micro-segment G93 clamping [0.01, 9999.999] + G94 restore
    const unclosedMoves: readonly ToolpathMove[] = [
      { kind: 'rtcp', enabled: true, lengthOffsetRegister: 2 },
      { kind: 'feed-mode', mode: 'inverse-time' },
      { kind: 'linear', target: [10, 10, 0], feedMmPerMin: 1000, role: 'cut', aDeg: 5, cAxisDeg: 10, inverseTimeFeedPerMin: 500_000 },
      { kind: 'linear', target: [10, 10, 0], feedMmPerMin: 1000, role: 'cut', aDeg: 5.5, cAxisDeg: 10, inverseTimeFeedPerMin: 0.0001 },
    ];
    const unclosedProg = assembleCamProgram('G93_CLAMP', 'G93 Clamp & Auto-Cancel', makeSetup(kin), [{
      operationId: 'op-g93', name: 'G93 Clamp', strategy: '5-axis-surface', axisTier: '5-axis-simultaneous',
      tool: mill, moves: unclosedMoves, ...computeToolpathMetrics(unclosedMoves), maxEngagementAngleDeg: 0, diagnostics: [],
    }]);
    const g93Out = postProcessCamProgram(unclosedProg, { dialect: 'haas-ngc', kinematics: kin });
    expect(g93Out.code).toContain('F9999.999');
    expect(g93Out.code).toContain('F0.010');
    const g93Lines = g93Out.code.split('\n');
    const g49Idx = g93Lines.findIndex((l, i) => i > 5 && l.trim() === 'G49');
    const m30Idx = g93Lines.findIndex((l) => l.trim() === 'M30');
    expect(g49Idx).toBeGreaterThan(0);
    expect(g49Idx).toBeLessThan(m30Idx);
    const repG93 = backPlotAndVerifyPostOutput(unclosedProg, g93Out, { dialect: 'haas-ngc', kinematics: kin });
    expect(repG93.safetyChecks.hasBalancedTcpcAndWorkplaneCancel).toBe(true);
    expect(repG93.safetyChecks.hasSafeZFirstRetractBeforeToolChange).toBe(true);
  });

  it('keeps local tilted-workplane moves in local coordinates without A/B/C or G93 even when IR moves carry toolAxis/rotary tags (Hamilton Brief H4 regression)', () => {
    const mill = findStarterShopTool('endmill-flat-6mm')!;
    const aRad = (30 * Math.PI) / 180;
    const xAxis: Vec3 = [1, 0, 0];
    const yAxis: Vec3 = [0, Math.cos(aRad), Math.sin(aRad)];
    const zAxis: Vec3 = [0, -Math.sin(aRad), Math.cos(aRad)];
    const kin: CamMachineKinematicsConfig = {
      topology: '5-axis-ac-trunnion',
      primaryAxis: 'A',
      secondaryAxis: 'C',
      primaryLimitsDeg: [-110, 110],
      pivotToGaugeLengthMm: 150,
      pivotOffsetMm: [0, 0, -150],
      maxRapidMmPerMin: 12_000,
      maxAxisStepDeg: 1.0,
      supportsTcpc: false,
      supportsTiltedWorkPlane: true,
      supportsInverseTimeFeed: true,
      supportsArcPlanes: true,
      sourceTag: 'reference-default',
    };
    const moves: readonly ToolpathMove[] = [
      { kind: 'wcs', gCodeOffset: 'G54' },
      { kind: 'tool-change', toolNumber: mill.toolNumber, lengthOffsetRegister: mill.lengthOffsetRegister, diameterOffsetRegister: mill.diameterOffsetRegister, toolName: mill.name },
      { kind: 'spindle', state: 'cw', rpm: 8000 },
      { kind: 'coolant', mode: 'flood' },
      { kind: 'workplane', mode: 'activate', originMm: [20, 15, -5], xAxis, yAxis, zAxis, rotaryDeg: { aDeg: -30, cDeg: 0 } },
      { kind: 'rapid', target: [0, 0, 10], toolAxis: zAxis, aDeg: -30, cAxisDeg: 0 },
      { kind: 'linear', target: [0, 0, -2], feedMmPerMin: 250, role: 'plunge', toolAxis: zAxis, aDeg: -30, cAxisDeg: 0 },
      { kind: 'linear', target: [25, 0, -2], feedMmPerMin: 900, role: 'cut', toolAxis: [0, 0, 1], aDeg: -30, cAxisDeg: 0 },
      { kind: 'arc-ccw', plane: 'XY', target: [30, 5, -2], centerOffset: [0, 5, 0], feedMmPerMin: 900, role: 'cut' },
      { kind: 'rapid', target: [30, 5, 10], toolAxis: zAxis, aDeg: -30, cAxisDeg: 0 },
      { kind: 'workplane', mode: 'cancel', originMm: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], zAxis: [0, 0, 1] },
    ];
    const prog = assembleCamProgram('TWP_TAGGED', 'Tilted Workplane Tagged Moves', makeSetup(kin), [{
      operationId: 'op-twp-tagged', name: '3+2 Tagged', strategy: '3plus2-positional', axisTier: '5-axis-simultaneous',
      tool: mill, moves, ...computeToolpathMetrics(moves), maxEngagementAngleDeg: 30, diagnostics: [],
    }]);

    for (const dialect of ['haas-ngc', 'fanuc', 'siemens-sinumerik', 'heidenhain-tnc'] as const) {
      const out = postProcessCamProgram(prog, { dialect, kinematics: kin });
      const rep = backPlotAndVerifyPostOutput(prog, out, { dialect, kinematics: kin });
      expect(rep.parseErrors, `${dialect} parseErrors`).toEqual([]);
      expect(rep.passed, `${dialect} pass`).toBe(true);
      expect(rep.maxTipErrorMm, `${dialect} tip err`).toBeLessThanOrEqual(1e-4);
      expect(rep.maxAxisErrorDeg, `${dialect} axis err`).toBeLessThanOrEqual(1e-3);
      expect(rep.maxArcRadiusErrorMm, `${dialect} arc err`).toBeLessThanOrEqual(1e-4);
      expect(Object.values(rep.safetyChecks).every(Boolean), `${dialect} safety`).toBe(true);

      // Extract motion lines strictly inside the TWP bracket and verify zero spurious A/B/C or G93
      const lines = out.code.split('\n');
      const startIdx = lines.findIndex((l) => /G68\.2|CYCLE800\(1|PLANE SPATIAL/.test(l));
      const endIdx = lines.findIndex((l, i) => i > startIdx && /G69|CYCLE800\(\)|PLANE RESET/.test(l));
      expect(startIdx).toBeGreaterThan(-1);
      expect(endIdx).toBeGreaterThan(startIdx);
      const inside = lines.slice(startIdx + 1, endIdx).join('\n');
      expect(inside, `${dialect} no A/B/C inside TWP`).not.toMatch(/\b[ABC][+-]?\d/);
      expect(inside, `${dialect} no G93 inside TWP`).not.toContain('G93');
    }
  });
});
