import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@sjcad/kernel';
import {
  assembleCamProgram,
  computeToolpathMetrics,
  DEFAULT_WCS_G54,
  type CamMachineKinematicsConfig,
  type CamMachineRotaryTopology,
  type CamOperationResult,
  type CamProgram,
  type CamSetupSpec,
  type ToolpathMove,
} from '../src/ir/cam-ir.js';
import { CamValidationError, findStarterShopTool } from '../src/library/tool-library.js';
import {
  backPlotAndVerifyPostOutput,
  POST_DIALECT_ORDER,
  postProcessCamProgram,
  type PostDialectId,
} from '../src/posts/index.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const POSTS_DIR = resolve(THIS_DIR, '../src/posts');

function makeSetup(kin?: CamMachineKinematicsConfig): CamSetupSpec {
  return {
    id: 'setup-all',
    name: 'All Dialects Setup',
    stock: {
      kind: 'box',
      boundingBoxMm: { min: [0, 0, -25], max: [120, 100, 0] },
      materialId: 'al-6061-t6',
      sourceTag: 'reference-default',
    },
    wcs: DEFAULT_WCS_G54,
    clearanceZMm: 20,
    retractZMm: 5,
    kinematics: kin,
  };
}

function makeStandard25DProgram(): CamProgram {
  const mill = findStarterShopTool('endmill-flat-6mm')!;
  const drill = findStarterShopTool('drill-5mm-jobber')!;
  const moves1: readonly ToolpathMove[] = [
    { kind: 'wcs', gCodeOffset: 'G54' },
    { kind: 'tool-change', toolNumber: mill.toolNumber, lengthOffsetRegister: mill.lengthOffsetRegister, diameterOffsetRegister: mill.diameterOffsetRegister, toolName: mill.name },
    { kind: 'spindle', state: 'cw', rpm: 9000 },
    { kind: 'coolant', mode: 'flood' },
    { kind: 'rapid', target: [15, 10, 20] },
    { kind: 'rapid', target: [15, 10, 5] },
    { kind: 'linear', target: [15, 10, -3], feedMmPerMin: 280, role: 'plunge' },
    { kind: 'linear', target: [55, 10, -3], feedMmPerMin: 1100, role: 'cut' },
    { kind: 'arc-ccw', plane: 'XY', target: [65, 20, -3], centerOffset: [0, 10, 0], feedMmPerMin: 1100, role: 'cut' },
    { kind: 'linear', target: [65, 45, -3], feedMmPerMin: 1100, role: 'cut' },
    { kind: 'arc-cw', plane: 'XY', target: [65, 45, -3], centerOffset: [-10, 0, 0], feedMmPerMin: 1100, role: 'cut' },
    { kind: 'rapid', target: [65, 45, 20] },
  ];
  const moves2: readonly ToolpathMove[] = [
    { kind: 'tool-change', toolNumber: drill.toolNumber, lengthOffsetRegister: drill.lengthOffsetRegister, diameterOffsetRegister: drill.diameterOffsetRegister, toolName: drill.name },
    { kind: 'spindle', state: 'cw', rpm: 4500 },
    { kind: 'coolant', mode: 'mist' },
    { kind: 'drill-cycle', cycle: 'peck', target: [30, 30, -10], retractZMm: 3, peckDepthMm: 3.5, feedMmPerMin: 300 },
    { kind: 'drill-cycle', cycle: 'chip-break', target: [45, 30, -8], retractZMm: 3, peckDepthMm: 2.5, feedMmPerMin: 300 },
    { kind: 'rapid', target: [45, 30, 20] },
  ];
  const op1: CamOperationResult = {
    operationId: 'op-25d', name: 'Contour', strategy: '2d-contour', axisTier: '2.5-axis',
    tool: mill, moves: moves1, ...computeToolpathMetrics(moves1), maxEngagementAngleDeg: 38, diagnostics: [],
  };
  const op2: CamOperationResult = {
    operationId: 'op-drill', name: 'Drilling', strategy: 'drill', axisTier: '2.5-axis',
    tool: drill, moves: moves2, ...computeToolpathMetrics(moves2), maxEngagementAngleDeg: 0, diagnostics: [],
  };
  return assembleCamProgram('ALL_25D', 'All-Dialect 2.5D Fixture', makeSetup(), [op1, op2]);
}

function makeHpgl2DKnifeProgram(): CamProgram {
  const knife = findStarterShopTool('drag-knife-0p5mm')!;
  const moves: readonly ToolpathMove[] = [
    { kind: 'rapid', target: [10, 10, 15] },
    { kind: 'linear', target: [10, 10, -1], feedMmPerMin: 400, role: 'plunge' },
    { kind: 'linear', target: [70, 10, -1], feedMmPerMin: 1500, role: 'cut' },
    { kind: 'arc-ccw', plane: 'XY', target: [80, 20, -1], centerOffset: [0, 10, 0], feedMmPerMin: 1500, role: 'cut' },
    { kind: 'linear', target: [80, 45, -1], feedMmPerMin: 1500, role: 'cut' },
    { kind: 'linear', target: [10, 45, -1], feedMmPerMin: 1500, role: 'cut' },
    { kind: 'linear', target: [10, 10, -1], feedMmPerMin: 1500, role: 'cut' },
    { kind: 'rapid', target: [10, 10, 15] },
  ];
  const op: CamOperationResult = {
    operationId: 'op-leather-strap', name: 'Leather Strap Knife', strategy: 'drag-knife', axisTier: '2.5-axis',
    tool: knife, moves, ...computeToolpathMetrics(moves), maxEngagementAngleDeg: 0, diagnostics: [],
  };
  return assembleCamProgram('HPGL_STRAP', 'HPGL Leather Strap', makeSetup(), [op]);
}

function makeFiveAxisProgramForTopology(
  topology: CamMachineRotaryTopology,
  supportsTcpc: boolean,
): { readonly program: CamProgram; readonly kin: CamMachineKinematicsConfig } {
  const ball = findStarterShopTool('endmill-ball-6mm')!;
  const isHeadHead = topology === '5-axis-ab-head-head';
  const kin: CamMachineKinematicsConfig = {
    topology,
    primaryAxis: topology === '5-axis-ac-trunnion' || isHeadHead ? 'A' : 'B',
    secondaryAxis: isHeadHead ? 'B' : 'C',
    primaryLimitsDeg: [-110, 110],
    secondaryLimitsDeg: isHeadHead ? ([-110, 110] as const) : undefined,
    pivotToGaugeLengthMm: 150,
    pivotOffsetMm: [0, 0, -150],
    maxRapidMmPerMin: 12_000,
    maxAxisStepDeg: 1.0,
    supportsTcpc,
    supportsTiltedWorkPlane: true,
    supportsInverseTimeFeed: true,
    supportsArcPlanes: true,
    sourceTag: 'reference-default',
  };
  const moves: ToolpathMove[] = [
    { kind: 'wcs', gCodeOffset: 'G54' },
    { kind: 'tool-change', toolNumber: ball.toolNumber, lengthOffsetRegister: ball.lengthOffsetRegister, diameterOffsetRegister: ball.diameterOffsetRegister, toolName: ball.name },
    { kind: 'spindle', state: 'cw', rpm: 9500 },
    { kind: 'coolant', mode: 'flood' },
  ];
  if (supportsTcpc) moves.push({ kind: 'rtcp', enabled: true, lengthOffsetRegister: ball.lengthOffsetRegister });
  else moves.push({ kind: 'feed-mode', mode: 'inverse-time' });

  for (let i = 0; i <= 8; i += 1) {
    const t = i / 8;
    const pDeg = 8 + 20 * t;
    const sDeg = isHeadHead ? -12 + 24 * t : -30 + 60 * t;
    const pR = (pDeg * Math.PI) / 180;
    const sR = (sDeg * Math.PI) / 180;
    let ax: Vec3;
    if (topology === '5-axis-ac-trunnion') ax = [Math.sin(pR) * Math.sin(sR), Math.sin(pR) * Math.cos(sR), Math.cos(pR)];
    else if (topology === '5-axis-bc-trunnion') ax = [-Math.sin(pR) * Math.cos(sR), Math.sin(pR) * Math.sin(sR), Math.cos(pR)];
    else if (topology === '5-axis-bc-head-table') ax = [Math.sin(pR) * Math.cos(sR), -Math.sin(pR) * Math.sin(sR), Math.cos(pR)];
    else ax = [Math.sin(sR), -Math.sin(pR) * Math.cos(sR), Math.cos(pR) * Math.cos(sR)];

    const target: Vec3 = [25 + 30 * t, 20 + 8 * Math.sin(t * Math.PI), -4 - 2 * t];
    const rotProps =
      topology === '5-axis-ac-trunnion' ? { aDeg: pDeg, cAxisDeg: sDeg }
      : topology === '5-axis-ab-head-head' ? { aDeg: pDeg, bDeg: sDeg }
      : { bDeg: pDeg, cAxisDeg: sDeg };
    if (i === 0) {
      moves.push({ kind: 'rapid', target: [target[0], target[1], 20], toolAxis: ax, ...rotProps });
      moves.push({ kind: 'linear', target, feedMmPerMin: 500, role: 'plunge', toolAxis: ax, ...rotProps });
    } else {
      moves.push({ kind: 'linear', target, feedMmPerMin: 900, role: 'cut', toolAxis: ax, ...rotProps });
    }
  }
  if (supportsTcpc) moves.push({ kind: 'rtcp', enabled: false });
  else moves.push({ kind: 'feed-mode', mode: 'units-per-min' });

  const op: CamOperationResult = {
    operationId: `op-5ax-${topology}`, name: `5-Axis ${topology}`, strategy: '5-axis-swarf', axisTier: '5-axis-simultaneous',
    tool: ball, moves, ...computeToolpathMetrics(moves), maxEngagementAngleDeg: 20, maxAxisStepDeg: 0.8, diagnostics: [],
  };
  return { program: assembleCamProgram('FIVE_AX', `5-Axis ${topology}`, makeSetup(kin), [op]), kin };
}

function makeTilted3Plus2Program(kin: CamMachineKinematicsConfig): CamProgram {
  const mill = findStarterShopTool('endmill-flat-6mm')!;
  const aR = (25 * Math.PI) / 180;
  const moves: readonly ToolpathMove[] = [
    { kind: 'wcs', gCodeOffset: 'G54' },
    { kind: 'tool-change', toolNumber: mill.toolNumber, lengthOffsetRegister: mill.lengthOffsetRegister, diameterOffsetRegister: mill.diameterOffsetRegister, toolName: mill.name },
    { kind: 'spindle', state: 'cw', rpm: 8000 },
    { kind: 'coolant', mode: 'flood' },
    {
      kind: 'workplane', mode: 'activate', originMm: [15, 20, -4],
      xAxis: [1, 0, 0], yAxis: [0, Math.cos(aR), Math.sin(aR)], zAxis: [0, -Math.sin(aR), Math.cos(aR)],
      rotaryDeg: { aDeg: -25, cDeg: 0 },
    },
    { kind: 'rapid', target: [0, 0, 10] },
    { kind: 'linear', target: [0, 0, -2], feedMmPerMin: 300, role: 'plunge' },
    { kind: 'linear', target: [20, 0, -2], feedMmPerMin: 900, role: 'cut' },
    { kind: 'linear', target: [20, 15, -2], feedMmPerMin: 900, role: 'cut' },
    { kind: 'rapid', target: [20, 15, 10] },
    { kind: 'workplane', mode: 'cancel', originMm: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], zAxis: [0, 0, 1] },
  ];
  const op: CamOperationResult = {
    operationId: 'op-twp', name: '3+2 TWP', strategy: '3plus2-positional', axisTier: '5-axis-simultaneous',
    tool: mill, moves, ...computeToolpathMetrics(moves), maxEngagementAngleDeg: 30, diagnostics: [],
  };
  return assembleCamProgram('TWP_ALL', '3+2 Tilted Workplane', makeSetup(kin), [op]);
}

describe('M7.3 All 8 OR-08 Dialects, K-08 Determinism, Independent Back-Plot (C-07) & Failure Traps', { timeout: 15_000 }, () => {
  it('C-07: post-processor golden files and independent forward-kinematic back-plot across all 8 dialects [value=0.0001]', () => {
    const prog25 = makeStandard25DProgram();
    const progHpgl = makeHpgl2DKnifeProgram();
    const cncDialects: readonly PostDialectId[] = [
      'haas-ngc', 'linuxcnc-pathpilot', 'grbl', 'mach3-4', 'fanuc', 'siemens-sinumerik', 'heidenhain-tnc',
    ];

    let max3AxisTipErr = 0;
    for (const dialect of cncDialects) {
      const out1 = postProcessCamProgram(prog25, { dialect, hsmMode: 'medium' });
      const out2 = postProcessCamProgram(prog25, { dialect, hsmMode: 'medium' });
      // K-08 byte-identical determinism + LF-only
      expect(out1.code).toBe(out2.code);
      expect(out1.code).not.toContain('\r');
      expect(out1.code).not.toContain('-0.0000');

      const report = backPlotAndVerifyPostOutput(prog25, out1, { dialect });
      expect(report.parseErrors, `${dialect} parseErrors`).toEqual([]);
      expect(report.passed, `${dialect} 2.5D back-plot`).toBe(true);
      expect(report.maxTipErrorMm, `${dialect} tip err`).toBeLessThanOrEqual(1e-4);
      expect(report.maxArcRadiusErrorMm, `${dialect} arc err`).toBeLessThanOrEqual(1e-4);
      expect(Object.values(report.safetyChecks).every(Boolean), `${dialect} safety`).toBe(true);
      max3AxisTipErr = Math.max(max3AxisTipErr, report.maxTipErrorMm);
    }

    // Dialect #8: HPGL/PLT zero-duplication bridge
    const hpgl1 = postProcessCamProgram(progHpgl, { dialect: 'hpgl-plt' });
    const hpgl2 = postProcessCamProgram(progHpgl, { dialect: 'hpgl-plt' });
    expect(hpgl1.code).toBe(hpgl2.code);
    expect(hpgl1.fileExtension).toBe('.plt');
    expect(hpgl1.code).toContain('IN;\nPA;\n');
    expect(hpgl1.code.trimEnd().endsWith('PU;SP0;')).toBe(true);
    const hpglRep = backPlotAndVerifyPostOutput(progHpgl, hpgl1, { dialect: 'hpgl-plt' });
    expect(hpglRep.parseErrors).toEqual([]);
    expect(hpglRep.passed).toBe(true);
    expect(hpglRep.maxTipErrorMm).toBeLessThanOrEqual(0.025);
    expect(Object.values(hpglRep.safetyChecks).every(Boolean)).toBe(true);

    expect(max3AxisTipErr).toBeLessThanOrEqual(1e-4);
  });

  it('verifies 3+2 tilted workplane and 5-axis simultaneous across all 6 multi-axis dialects and all 4 rotary topologies', () => {
    const multiDialects: readonly PostDialectId[] = [
      'haas-ngc', 'linuxcnc-pathpilot', 'mach3-4', 'fanuc', 'siemens-sinumerik', 'heidenhain-tnc',
    ];
    const topologies: readonly CamMachineRotaryTopology[] = [
      '5-axis-ac-trunnion', '5-axis-bc-trunnion', '5-axis-bc-head-table', '5-axis-ab-head-head',
    ];

    // All 6 multi-axis dialects on 3+2 TWP and 5-axis AC trunnion
    const { program: p5Tcpc, kin: kinTcpc } = makeFiveAxisProgramForTopology('5-axis-ac-trunnion', true);
    const pTwp = makeTilted3Plus2Program(kinTcpc);
    for (const dialect of multiDialects) {
      const outTwp = postProcessCamProgram(pTwp, { dialect, kinematics: kinTcpc });
      const repTwp = backPlotAndVerifyPostOutput(pTwp, outTwp, { dialect, kinematics: kinTcpc });
      expect(repTwp.parseErrors, `${dialect} 3+2 errors`).toEqual([]);
      expect(repTwp.passed, `${dialect} 3+2 pass`).toBe(true);
      expect(repTwp.maxAxisErrorDeg).toBeLessThanOrEqual(1e-3);
      expect(Object.values(repTwp.safetyChecks).every(Boolean)).toBe(true);

      const out5 = postProcessCamProgram(p5Tcpc, { dialect, kinematics: kinTcpc });
      const rep5 = backPlotAndVerifyPostOutput(p5Tcpc, out5, { dialect, kinematics: kinTcpc });
      expect(rep5.parseErrors, `${dialect} 5ax errors`).toEqual([]);
      expect(rep5.passed, `${dialect} 5ax pass`).toBe(true);
      expect(rep5.maxTipErrorMm).toBeLessThanOrEqual(dialect === 'mach3-4' ? 1e-3 : 1e-4);
      expect(rep5.maxAxisErrorDeg).toBeLessThanOrEqual(1e-3);
      expect(Object.values(rep5.safetyChecks).every(Boolean)).toBe(true);
    }

    // All 4 rotary topologies in non-TCPC mode with 150 mm pivot (`R11` Probe 2B <= 1e-3 mm)
    for (const topo of topologies) {
      const { program, kin } = makeFiveAxisProgramForTopology(topo, false);
      const out = postProcessCamProgram(program, { dialect: 'mach3-4', kinematics: kin });
      expect(out.code).toContain('G91.1');
      expect(out.code).toContain('G93');
      const rep = backPlotAndVerifyPostOutput(program, out, { dialect: 'mach3-4', kinematics: kin });
      expect(rep.parseErrors, `${topo} non-TCPC errors`).toEqual([]);
      expect(rep.passed, `${topo} non-TCPC pass`).toBe(true);
      expect(rep.maxTipErrorMm, `${topo} non-TCPC tip`).toBeLessThanOrEqual(1e-3);
      expect(rep.maxAxisErrorDeg, `${topo} non-TCPC axis`).toBeLessThanOrEqual(1e-3);
    }

    // Check Fanuc G91 G28 Z0. + G90, Siemens CYCLE800/TRAORI/SUPA, Heidenhain Klartext keywords
    const fanucOut = postProcessCamProgram(pTwp, { dialect: 'fanuc', kinematics: kinTcpc });
    expect(fanucOut.code).toContain('G91 G28 Z0.\nG90');
    expect(fanucOut.code).toContain('G68.2');
    const siemensOut = postProcessCamProgram(pTwp, { dialect: 'siemens-sinumerik', kinematics: kinTcpc });
    expect(siemensOut.code).toContain('DIAMOF');
    expect(siemensOut.code).toContain('CYCLE800(');
    expect(siemensOut.code).toContain('SUPA G0 Z0 D0');
    const hhOut = postProcessCamProgram(pTwp, { dialect: 'heidenhain-tnc', kinematics: kinTcpc });
    expect(hhOut.code).toContain('BEGIN PGM');
    expect(hhOut.code).toContain('PLANE SPATIAL');
    expect(hhOut.code).toContain('PLANE RESET TURN FMAX');
    expect(hhOut.code).toContain('L Z+0 R0 FMAX M91');
  });

  it('rejects unsupported dialect features on GRBL & HPGL and auto-expands GRBL drills', () => {
    const { program: p5, kin } = makeFiveAxisProgramForTopology('5-axis-ac-trunnion', true);
    const pTwp = makeTilted3Plus2Program(kin);
    const prog25 = makeStandard25DProgram();

    // GRBL rejects 5-axis and workplane
    for (const bad of [p5, pTwp]) {
      try {
        postProcessCamProgram(bad, { dialect: 'grbl', kinematics: kin });
        expect.unreachable('Expected GRBL UNSUPPORTED_DIALECT_FEATURE');
      } catch (err) {
        expect(err).toBeInstanceOf(CamValidationError);
        expect((err as CamValidationError).code).toBe('UNSUPPORTED_DIALECT_FEATURE');
      }
    }

    // GRBL omits G40/G49/G80/G43/M6 and auto-expands drill cycles
    const grblOut = postProcessCamProgram(prog25, { dialect: 'grbl' });
    expect(grblOut.code).not.toMatch(/\b(?:G40|G43|G49|G80|G81|G83|M0?6)\b/);
    expect(grblOut.code).toContain('(MSG, Tool T');
    expect(grblOut.warnings.some((w) => w.includes('auto-expanded'))).toBe(true);

    // HPGL rejects 5-axis, drill-cycle, and 3D varying-Z cuts
    for (const bad of [p5, prog25]) {
      try {
        postProcessCamProgram(bad, { dialect: 'hpgl-plt' });
        expect.unreachable('Expected HPGL UNSUPPORTED_DIALECT_FEATURE');
      } catch (err) {
        expect(err).toBeInstanceOf(CamValidationError);
        expect((err as CamValidationError).code).toBe('UNSUPPORTED_DIALECT_FEATURE');
      }
    }
  });

  it('detects tampered G-code, missing Z retract, unbalanced TCPC, R-word arcs, and tampered HPGL honestly (passed: false)', () => {
    const prog25 = makeStandard25DProgram();
    const valid = postProcessCamProgram(prog25, { dialect: 'haas-ngc' });

    // 1. Tampered X coordinate (+1.5 mm)
    const tamperedCoord = { ...valid, code: valid.code.replace('X55.0000', 'X56.5000') };
    const repCoord = backPlotAndVerifyPostOutput(prog25, tamperedCoord, { dialect: 'haas-ngc' });
    expect(repCoord.passed).toBe(false);
    expect(repCoord.maxTipErrorMm).toBeGreaterThan(1.0);

    // 2. Missing Z-first retract before second tool change
    const lines = valid.code.split('\n');
    const secondM6 = lines.findIndex((l, idx) => idx > 15 && l.includes('M06'));
    const retractBefore = lines.slice(0, secondM6).lastIndexOf('G53 G0 Z0.');
    const noRetractLines = lines.filter((_, idx) => idx !== retractBefore);
    const repRetract = backPlotAndVerifyPostOutput(prog25, { ...valid, code: noRetractLines.join('\n') }, { dialect: 'haas-ngc' });
    expect(repRetract.passed).toBe(false);
    expect(repRetract.safetyChecks.hasSafeZFirstRetractBeforeToolChange).toBe(false);

    // 3. Missing explicit unit lock (strip G21)
    const noUnit = { ...valid, code: valid.code.replace(' G21', '') };
    const repUnit = backPlotAndVerifyPostOutput(prog25, noUnit, { dialect: 'haas-ngc' });
    expect(repUnit.passed).toBe(false);
    expect(repUnit.safetyChecks.hasExplicitUnitLock).toBe(false);

    // 4. Forbidden R-word arc injected
    const rArc = { ...valid, code: valid.code.replace(/I0\.0000 J10\.0000/, 'R10.0000') };
    const repRArc = backPlotAndVerifyPostOutput(prog25, rArc, { dialect: 'haas-ngc' });
    expect(repRArc.passed).toBe(false);
    expect(repRArc.parseErrors.some((e) => e.includes('R-word'))).toBe(true);

    // 5. Unbalanced TCPC (strip G49 before M30)
    const { program: p5, kin } = makeFiveAxisProgramForTopology('5-axis-ac-trunnion', true);
    const out5 = postProcessCamProgram(p5, { dialect: 'haas-ngc', kinematics: kin });
    const l5 = out5.code.split('\n');
    const g49Cancel = l5.lastIndexOf('G49');
    const unbalanced = { ...out5, code: l5.filter((_, idx) => idx !== g49Cancel).join('\n') };
    const repUnbal = backPlotAndVerifyPostOutput(p5, unbalanced, { dialect: 'haas-ngc', kinematics: kin });
    expect(repUnbal.passed).toBe(false);
    expect(repUnbal.safetyChecks.hasBalancedTcpcAndWorkplaneCancel).toBe(false);

    // 6. Tampered HPGL coordinate
    const progHpgl = makeHpgl2DKnifeProgram();
    const validHpgl = postProcessCamProgram(progHpgl, { dialect: 'hpgl-plt' });
    const badHpgl = { ...validHpgl, code: validHpgl.code.replace('2800,400', '3000,400') };
    const repBadHpgl = backPlotAndVerifyPostOutput(progHpgl, badHpgl, { dialect: 'hpgl-plt' });
    expect(repBadHpgl.passed).toBe(false);
    expect(repBadHpgl.maxTipErrorMm).toBeGreaterThan(1.0);
  });

  it('enforces Track B architectural boundaries (<= 1,500 LOC, zero Track A imports, zero duplicated HPGL encoder)', () => {
    const files = readdirSync(POSTS_DIR).filter((f) => f.endsWith('.ts'));
    expect(files.sort()).toEqual(['backplot-verifier.ts', 'dialects.ts', 'gcode-core.ts', 'index.ts']);
    let totalLoc = 0;
    for (const file of files) {
      const content = readFileSync(join(POSTS_DIR, file), 'utf8');
      totalLoc += content.split('\n').length;
      expect(content).not.toMatch(/from\s+['"]\.\.\/(?:kinematics|multiaxis|benchmarks)\//);
      expect(content).not.toMatch(/from\s+['"](?:three|occt-wasm)/);
    }
    expect(totalLoc).toBeLessThanOrEqual(1_500);
    expect(POST_DIALECT_ORDER.length).toBe(8);
  });
});
