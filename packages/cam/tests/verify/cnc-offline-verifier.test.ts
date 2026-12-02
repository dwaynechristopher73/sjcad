/**
 * Pure-TS Unit & Adversarial Negative-Control Test Suite for Class 2 CNC Offline Verifier
 * (`VM-CNC-01..06`, `OR-15`, `ADR 025` §3, `A9` §3.1 & `H9-T3`).
 *
 * ZERO OCCT WASM imports — runs purely in Node & StrykerJS worker pools targeting >= 60% kill rate.
 */

import { describe, expect, it } from 'vitest';
import { injectCaxIfValidationProperties, type CaxIfValidationPropertiesInput } from '@sjcad/interchange';
import {
  assembleCamProgram,
  computeToolpathMetrics,
  DEFAULT_WCS_G54,
  type CamMachineKinematicsConfig,
  type CamOperationResult,
  type CamProgram,
  type CamSetupSpec,
  type ToolpathMove,
} from '../../src/ir/cam-ir.js';
import { findStarterShopTool, STARTER_SHOP_TOOL_LIBRARY } from '../../src/library/tool-library.js';
import {
  postProcessCamProgram,
  type PostDialectId,
  type PostProcessOptions,
} from '../../src/posts/index.js';
import { HolderCollisionDetector } from '../../src/sim/tridexel-collision.js';
import { parseEmittedCncStream, verifyCncOfflineArtifact } from '../../src/verify/index.js';

const ALL_7_CNC_DIALECTS: readonly PostDialectId[] = [
  'haas-ngc',
  'linuxcnc-pathpilot',
  'grbl',
  'mach3-4',
  'fanuc',
  'siemens-sinumerik',
  'heidenhain-tnc',
];

function make3AxisPocketProgram(pocketFloorZ = -4): CamProgram {
  const mill = { ...findStarterShopTool('endmill-flat-6mm')!, defaultSpindleRpm: 5000 };
  const setup: CamSetupSpec = {
    id: 'setup-cnc-3ax',
    name: 'Test 6 Pocket Setup',
    stock: {
      kind: 'box',
      boundingBoxMm: { min: [0, 0, -12], max: [50, 50, 0] },
      materialId: 'al-6061-t6',
      sourceTag: 'reference-default',
    },
    wcs: DEFAULT_WCS_G54,
    clearanceZMm: 25,
    retractZMm: 5,
  };
  const moves: readonly ToolpathMove[] = [
    { kind: 'wcs', gCodeOffset: 'G54' },
    {
      kind: 'tool-change',
      toolNumber: mill.toolNumber,
      lengthOffsetRegister: mill.lengthOffsetRegister,
      diameterOffsetRegister: mill.diameterOffsetRegister,
      toolName: mill.name,
    },
    { kind: 'spindle', state: 'cw', rpm: 5000 },
    { kind: 'coolant', mode: 'flood' },
    { kind: 'rapid', target: [15, 15, 25] },
    { kind: 'rapid', target: [15, 15, 5] },
    { kind: 'linear', target: [15, 15, pocketFloorZ], feedMmPerMin: 250, role: 'plunge' },
    { kind: 'linear', target: [35, 15, pocketFloorZ], feedMmPerMin: 800, role: 'cut' },
    { kind: 'linear', target: [35, 35, pocketFloorZ], feedMmPerMin: 800, role: 'cut' },
    { kind: 'linear', target: [15, 35, pocketFloorZ], feedMmPerMin: 800, role: 'cut' },
    { kind: 'linear', target: [15, 15, pocketFloorZ], feedMmPerMin: 800, role: 'cut' },
    { kind: 'rapid', target: [15, 15, 25] },
  ];
  const op: CamOperationResult = {
    operationId: 'op-pocket',
    name: 'Pocket Finish',
    strategy: '2d-pocket',
    axisTier: '2.5-axis',
    tool: mill,
    moves,
    ...computeToolpathMetrics(moves),
    maxEngagementAngleDeg: 40,
    diagnostics: [],
  };
  return assembleCamProgram('CNC_TEST_6', 'CNC Pocket Coupon', setup, [op]);
}

function make5AxisProgram(tiltDeg = 20): CamProgram {
  const ball = STARTER_SHOP_TOOL_LIBRARY.find((t) => t.kind === 'ball-endmill')!;
  const rad = (tiltDeg * Math.PI) / 180;
  const kin: CamMachineKinematicsConfig = {
    topology: '5-axis-ac-trunnion',
    primaryAxis: 'A',
    secondaryAxis: 'C',
    primaryLimitsDeg: [-110, 110],
    secondaryLimitsDeg: [-360, 360],
    pivotToGaugeLengthMm: 0,
    pivotOffsetMm: [0, 0, 0],
    maxRapidMmPerMin: 12000,
    maxAxisStepDeg: 1.0,
    supportsTcpc: true,
    supportsTiltedWorkPlane: true,
    supportsInverseTimeFeed: true,
    supportsArcPlanes: true,
    sourceTag: 'reference-default',
  };
  const setup: CamSetupSpec = {
    id: 'setup-cnc-5ax',
    name: '5-Axis Trunnion Setup',
    stock: {
      kind: 'box',
      boundingBoxMm: { min: [0, 0, -20], max: [60, 60, 0] },
      materialId: 'al-6061-t6',
      sourceTag: 'reference-default',
    },
    wcs: DEFAULT_WCS_G54,
    clearanceZMm: 30,
    retractZMm: 10,
    kinematics: kin,
  };
  const axisTilt: readonly [number, number, number] = [0, Math.sin(rad), Math.cos(rad)];
  const moves: readonly ToolpathMove[] = [
    { kind: 'wcs', gCodeOffset: 'G54' },
    {
      kind: 'tool-change',
      toolNumber: ball.toolNumber,
      lengthOffsetRegister: ball.lengthOffsetRegister,
      diameterOffsetRegister: ball.diameterOffsetRegister,
      toolName: ball.name,
    },
    { kind: 'spindle', state: 'cw', rpm: 10000 },
    { kind: 'coolant', mode: 'mist' },
    { kind: 'rapid', target: [15, 20, 30] },
    { kind: 'rtcp', enabled: true },
    { kind: 'linear', target: [15, 20, -2], feedMmPerMin: 600, role: 'cut', toolAxis: axisTilt },
    { kind: 'linear', target: [45, 20, -2], feedMmPerMin: 600, role: 'cut', toolAxis: axisTilt },
    { kind: 'rtcp', enabled: false },
    { kind: 'rapid', target: [45, 20, 30] },
  ];
  const op: CamOperationResult = {
    operationId: 'op-5ax',
    name: '5-Axis Swarf Pass',
    strategy: '5-axis-swarf',
    axisTier: '5-axis-simultaneous',
    tool: ball,
    moves,
    ...computeToolpathMetrics(moves),
    maxEngagementAngleDeg: 30,
    diagnostics: [],
  };
  return assembleCamProgram('CNC_5AX', '5-Axis Test', setup, [op]);
}

function makeMinimalCanonicalStepAp242(props: CaxIfValidationPropertiesInput): string {
  const baseStep = [
    'ISO-10303-21;',
    'HEADER;',
    "FILE_DESCRIPTION(('SJ Cad Test'),'2;1');",
    "FILE_NAME('test.step','2026-01-01T00:00:00',('SJ Cad'),('SJ Cad'),'SJ Cad','SJ Cad','');",
    "FILE_SCHEMA(('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING_MIM_LF'));",
    'ENDSEC;',
    'DATA;',
    "#1=APPLICATION_CONTEXT('managed model based 3d engineering');",
    "#2=PRODUCT_CONTEXT('',#1,'mechanical');",
    "#3=PRODUCT('Coupon','Coupon','',(#2));",
    "#4=PRODUCT_DEFINITION_FORMATION('','',#3);",
    "#5=PRODUCT_DEFINITION('design','',#4,#6);",
    "#6=PRODUCT_DEFINITION_CONTEXT('part definition',#1,'design');",
    "#7=PRODUCT_DEFINITION_SHAPE('','',#5);",
    "#8=(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.));",
    "#9=(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#10))GLOBAL_UNIT_ASSIGNED_CONTEXT((#8))REPRESENTATION_CONTEXT('Context3D','3D Context'));",
    "#10=UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-06),#8,'distance_accuracy_value','');",
    'ENDSEC;',
    'END-ISO-10303-21;',
    '',
  ].join('\n');
  return injectCaxIfValidationProperties(baseStep, props).stepText;
}

describe('OR-15 Class 2 CNC Offline Verifier (VM-CNC-01..06) & Adversarial Traps', () => {
  it('passes clean 3-axis verification across all 7 CNC controller dialects with Stage B air-cut WARN on uncalibrated and PASS on owner-calibrated', () => {
    const program = make3AxisPocketProgram(-4);
    const targetZ = (): number => -4;

    for (const dialect of ALL_7_CNC_DIALECTS) {
      const opts: PostProcessOptions = { dialect };
      const postOutput = postProcessCamProgram(program, opts);

      // Uncalibrated default -> VM-CNC-06 emits non-blocking WARN with Stage B +50 mm air-cut banner
      const uncalRep = verifyCncOfflineArtifact({
        program,
        postOutput,
        postOptions: opts,
        machineProfileId: 'haas-mini-mill',
        precisionProfile: 'horology',
        targetSurfaceZ: targetZ,
        simulationPitchMm: 1.0,
      });
      expect(uncalRep.checks.find((c) => c.id === 'VM-CNC-01')?.status, dialect).toBe('PASS');
      expect(uncalRep.checks.find((c) => c.id === 'VM-CNC-02')?.status, dialect).toBe('PASS');
      expect(uncalRep.checks.find((c) => c.id === 'VM-CNC-03')?.status, dialect).toBe('PASS');
      expect(uncalRep.checks.find((c) => c.id === 'VM-CNC-04')?.status, dialect).toBe('PASS');
      expect(uncalRep.checks.find((c) => c.id === 'VM-CNC-05')?.status, dialect).toBe('PASS');
      const c6 = uncalRep.checks.find((c) => c.id === 'VM-CNC-06');
      expect(c6?.status, dialect).toBe('WARN');
      expect(c6?.measuredSummary).toContain('+50.00 mm');
      expect(uncalRep.overallStatus).toBe('WARN');
      expect(uncalRep.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-4);

      // Owner-calibrated + Stage B airCutVerified === true -> overall PASS
      const calRep = verifyCncOfflineArtifact({
        program,
        postOutput,
        postOptions: opts,
        machineProfileId: 'haas-mini-mill',
        calibration: {
          cnc: {
            sourceTag: 'owner-calibrated',
            airCutVerified: true,
          },
        },
        targetSurfaceZ: targetZ,
        simulationPitchMm: 1.0,
      });
      expect(calRep.overallStatus, dialect).toBe('PASS');
      expect(calRep.calibrationProvenance).toBe('owner-calibrated');
      expect(calRep.checks.every((c) => c.status === 'PASS')).toBe(true);
    }
  });

  it('TRAP VM-CNC-01: injecting 0.05 mm Z offset into one G01 block in Haas NGC deterministically FAILs', () => {
    const program = make3AxisPocketProgram(-4);
    const opts: PostProcessOptions = { dialect: 'haas-ngc' };
    const post = postProcessCamProgram(program, opts);
    const tamperedCode = post.code.replace('Z-4.000', 'Z-4.050');
    expect(tamperedCode).not.toBe(post.code);

    const report = verifyCncOfflineArtifact({
      program,
      postOutput: { ...post, code: tamperedCode },
      postOptions: opts,
      machineProfileId: 'haas-mini-mill',
    });
    expect(report.overallStatus).toBe('FAIL');
    const c1 = report.checks.find((c) => c.id === 'VM-CNC-01');
    expect(c1?.status).toBe('FAIL');
    expect(c1?.measuredValueMm).toBeGreaterThanOrEqual(0.049);
  });

  it('TRAP VM-CNC-02: lowering Z-cut depth 0.05 mm below pocket floor in emitted G-code deterministically FAILs Z-Map AND Tri-Dexel gouge checks', () => {
    const program = make3AxisPocketProgram(-4);
    const opts: PostProcessOptions = { dialect: 'haas-ngc' };
    const post = postProcessCamProgram(program, opts);
    const gougedCode = post.code.replaceAll('Z-4.000', 'Z-4.050');

    const report = verifyCncOfflineArtifact({
      program,
      postOutput: { ...post, code: gougedCode },
      postOptions: opts,
      machineProfileId: 'haas-mini-mill',
      targetSurfaceZ: () => -4.0,
      simulationPitchMm: 1.0,
    });
    expect(report.overallStatus).toBe('FAIL');
    const c2 = report.checks.find((c) => c.id === 'VM-CNC-02');
    expect(c2?.status).toBe('FAIL');
    expect(c2?.measuredValueMm).toBeGreaterThanOrEqual(0.049);

    // 5-axis Tri-Dexel verification (clean PASS + gouge FAIL)
    const prog5 = make5AxisProgram(20);
    const opts5: PostProcessOptions = { dialect: 'haas-ngc' };
    const post5 = postProcessCamProgram(prog5, opts5);
    const tdPass = verifyCncOfflineArtifact({
      program: prog5,
      postOutput: post5,
      postOptions: opts5,
      targetMetrologySamples: [{ point: [30, 20, -2], normal: [0, 0, 1] }],
      simulationPitchMm: 1.0,
    });
    expect(tdPass.checks.find((c) => c.id === 'VM-CNC-02')?.status).toBe('PASS');

    const tdGouge = verifyCncOfflineArtifact({
      program: prog5,
      postOutput: { ...post5, code: post5.code.replaceAll('Z-2.000', 'Z-3.000') },
      postOptions: opts5,
      targetMetrologySamples: [{ point: [30, 20, -2], normal: [0, 0, 1] }],
      simulationPitchMm: 1.0,
    });
    expect(tdGouge.checks.find((c) => c.id === 'VM-CNC-02')?.status).toBe('FAIL');
  });

  it('TRAP VM-CNC-03: changing safe Z-retract G0 Z25 to rapid crash G0 Z-2 through stock AND fixture keep-out collision deterministically FAIL', () => {
    const program = make3AxisPocketProgram(-4);
    const opts: PostProcessOptions = { dialect: 'haas-ngc' };
    const post = postProcessCamProgram(program, opts);

    // Replace safe retract Z25.000 with rapid crash Z-2.000
    const rapidCrashCode = post.code.replace(/G00\s+X15\.000\s+Y15\.000\s+Z5\.000|Z5\.000/, 'G00 Z-2.000');
    const parsedCrash = parseEmittedCncStream(
      rapidCrashCode,
      program.setup.stock.boundingBoxMm,
      program.setup.clearanceZMm,
      3,
    );
    expect(parsedCrash.rapidCrashCount).toBeGreaterThanOrEqual(1);

    const crashRep = verifyCncOfflineArtifact({
      program,
      postOutput: { ...post, code: rapidCrashCode },
      postOptions: opts,
      machineProfileId: 'haas-mini-mill',
    });
    expect(crashRep.overallStatus).toBe('FAIL');
    expect(crashRep.checks.find((c) => c.id === 'VM-CNC-03')?.status).toBe('FAIL');

    // Fixture clamp keep-out collision detected by HolderCollisionDetector
    const fixtureRep = verifyCncOfflineArtifact({
      program,
      postOutput: post,
      postOptions: opts,
      machineProfileId: 'haas-mini-mill',
      keepOutBoxes: [
        {
          id: 'toe-clamp-1',
          label: 'Toe Clamp',
          boundsMm: { min: [20, 12, -5], max: [30, 20, 10] },
        },
      ],
    });
    expect(fixtureRep.overallStatus).toBe('FAIL');
    expect(fixtureRep.checks.find((c) => c.id === 'VM-CNC-03')?.status).toBe('FAIL');
    expect(fixtureRep.checks.find((c) => c.id === 'VM-CNC-03')?.measuredSummary).toContain('holderCollisions=');
  });

  it('TRAP VM-CNC-04: injecting X500.0 (> 406 mm Haas travel), A135.0 (> +-110 deg), excessive RPM, or excessive feed deterministically FAILs', () => {
    const program = make3AxisPocketProgram(-4);
    const opts: PostProcessOptions = { dialect: 'haas-ngc' };
    const post = postProcessCamProgram(program, opts);

    // Travel overflow X500.0 > 406 mm Haas Mini Mill
    const xOverflow = verifyCncOfflineArtifact({
      program,
      postOutput: { ...post, code: post.code.replace('X35.000', 'X500.000') },
      postOptions: opts,
      machineProfileId: 'haas-mini-mill',
    });
    expect(xOverflow.overallStatus).toBe('FAIL');
    expect(xOverflow.checks.find((c) => c.id === 'VM-CNC-04')?.status).toBe('FAIL');

    // Rotary soft-limit breach A135.0 > +-110 deg on 5-axis trunnion
    const prog5 = make5AxisProgram(20);
    const post5 = postProcessCamProgram(prog5, opts);
    const rotaryBreach = verifyCncOfflineArtifact({
      program: prog5,
      postOutput: { ...post5, code: post5.code.replace(/A-?\d+\.\d+/, 'A135.000') },
      postOptions: opts,
      machineProfileId: 'cnc-5axis-trunnion-ac',
    });
    expect(rotaryBreach.overallStatus).toBe('FAIL');
    expect(rotaryBreach.checks.find((c) => c.id === 'VM-CNC-04')?.status).toBe('FAIL');

    // Spindle RPM > 6000 RPM on Haas Mini Mill
    const rpmBreach = verifyCncOfflineArtifact({
      program,
      postOutput: { ...post, code: post.code.replace('S5000', 'S12000') },
      postOptions: opts,
      machineProfileId: 'haas-mini-mill',
    });
    expect(rpmBreach.checks.find((c) => c.id === 'VM-CNC-04')?.status).toBe('FAIL');

    // Feedrate > 15240 mm/min on Haas Mini Mill
    const feedBreach = verifyCncOfflineArtifact({
      program,
      postOutput: { ...post, code: post.code.replace('F800', 'F20000') },
      postOptions: opts,
      machineProfileId: 'haas-mini-mill',
    });
    expect(feedBreach.checks.find((c) => c.id === 'VM-CNC-04')?.status).toBe('FAIL');
  });

  it('TRAP VM-CNC-05: passes clean STEP AP242 + CAx-IF GVP, and FAILs on corrupted SI_UNIT or +1% perturbed GVP volume', () => {
    const program = make3AxisPocketProgram(-4);
    const opts: PostProcessOptions = { dialect: 'haas-ngc' };
    const post = postProcessCamProgram(program, opts);
    const gvpProps: CaxIfValidationPropertiesInput = {
      volumeMm3: 27184,
      surfaceAreaMm2: 8160,
      centroidMm: [25, 25, 6],
    };
    const validStep = makeMinimalCanonicalStepAp242(gvpProps);

    const cleanStepRep = verifyCncOfflineArtifact({
      program,
      postOutput: post,
      postOptions: opts,
      machineProfileId: 'haas-mini-mill',
      calibration: { cnc: { sourceTag: 'owner-calibrated', airCutVerified: true } },
      stepText: validStep,
      expectedStepSchema: 'AP242',
      expectedStepValidation: gvpProps,
    });
    expect(cleanStepRep.overallStatus).toBe('PASS');
    expect(cleanStepRep.checks.find((c) => c.id === 'VM-CNC-05')?.status).toBe('PASS');

    // TRAP VM-CNC-05a: Corrupt SI_UNIT(.MILLI.,.METRE.) -> FAIL
    const badUnitStep = validStep.replace('SI_UNIT(.MILLI.,.METRE.)', 'SI_UNIT($,.METRE.)');
    const unitTrap = verifyCncOfflineArtifact({
      program,
      postOutput: post,
      postOptions: opts,
      stepText: badUnitStep,
      expectedStepSchema: 'AP242',
      expectedStepValidation: gvpProps,
    });
    expect(unitTrap.overallStatus).toBe('FAIL');
    expect(unitTrap.checks.find((c) => c.id === 'VM-CNC-05')?.status).toBe('FAIL');

    // TRAP VM-CNC-05b: Perturb CAx-IF GVP volume by +1% in STEP text -> FAIL
    const badGvpStep = validStep.replace('27184.', '27455.84');
    const gvpTrap = verifyCncOfflineArtifact({
      program,
      postOutput: post,
      postOptions: opts,
      stepText: badGvpStep,
      expectedStepSchema: 'AP242',
      expectedStepValidation: gvpProps,
    });
    expect(gvpTrap.overallStatus).toBe('FAIL');
    expect(gvpTrap.checks.find((c) => c.id === 'VM-CNC-05')?.status).toBe('FAIL');

    // Missing CAx-IF GVP entities altogether when expectedStepValidation is supplied -> FAIL
    const strippedGvpStep = validStep.replace(/PROPERTY_DEFINITION_REPRESENTATION/g, 'COMMENT_ONLY');
    const missingGvpTrap = verifyCncOfflineArtifact({
      program,
      postOutput: post,
      postOptions: opts,
      stepText: strippedGvpStep,
      expectedStepValidation: gvpProps,
    });
    expect(missingGvpTrap.checks.find((c) => c.id === 'VM-CNC-05')?.status).toBe('FAIL');
  });

  it('enforces Y/Z travel, B/C rotary soft-limits, G20 inch unit scaling, and 4-axis indexed preset routing', () => {
    const program = make3AxisPocketProgram(-4);
    const opts: PostProcessOptions = { dialect: 'haas-ngc' };
    const post = postProcessCamProgram(program, opts);

    // Y and Z travel violations
    const yzTrap = verifyCncOfflineArtifact({
      program,
      postOutput: { ...post, code: post.code.replace('Y35.000', 'Y400.000').replace('Z-4.000', 'Z-450.000') },
      postOptions: opts,
      machineProfileId: 'haas-mini-mill',
    });
    const c4 = yzTrap.checks.find((c) => c.id === 'VM-CNC-04');
    expect(c4?.status).toBe('FAIL');
    expect(c4?.measuredSummary).toContain('Y [');
    expect(c4?.measuredSummary).toContain('Z [');

    // B and C rotary limits via custom preset + G20 inch stream parsing
    const inchParsed = parseEmittedCncStream(
      'G20\nG0 X0 Y0 Z1.0\nG1 X2.0 Y1.0 Z-0.5 B95.0 C400.0 F20\nG53 G0 Z0\n',
      { min: [0, 0, -25], max: [100, 100, 0] },
      25,
      3,
    );
    expect(inchParsed.maxXMm).toBeCloseTo(50.8, 4);
    expect(inchParsed.maxYMm).toBeCloseTo(25.4, 4);
    expect(inchParsed.minZMm).toBeCloseTo(-12.7, 4);
    expect(inchParsed.maxBDeg).toBe(95);
    expect(inchParsed.maxCDeg).toBe(400);
    expect(inchParsed.maxFeedMmPerMin).toBeCloseTo(508, 4);

    const bcTrap = verifyCncOfflineArtifact({
      program,
      postOutput: { ...post, code: `${post.code}\nG1 B120.0 C400.0\n` },
      postOptions: opts,
      machinePreset: {
        id: 'custom-5ax-bc',
        displayName: 'Custom B/C 5-Axis',
        machineClass: 'cnc-5axis',
        sourceTag: 'reference-default',
        envelopeMm: [400, 400, 400],
        rotaryLimitsDeg: { bMin: -90, bMax: 90, cMin: -360, cMax: 360 },
        maxSpindleRpm: 12000,
        maxFeedMmPerMin: 12000,
        notes: 'Test B/C trunnion',
      },
    });
    const bcCheck = bcTrap.checks.find((c) => c.id === 'VM-CNC-04');
    expect(bcCheck?.status).toBe('FAIL');
    expect(bcCheck?.measuredSummary).toContain('B [');
    expect(bcCheck?.measuredSummary).toContain('C [');

    // 4-axis indexed automatic default preset selection
    const op4: CamOperationResult = { ...program.operations[0]!, axisTier: '4-axis-indexed' };
    const prog4 = assembleCamProgram('CNC_4AX', '4-Axis Test', program.setup, [op4]);
    const rep4 = verifyCncOfflineArtifact({
      program: prog4,
      postOutput: post,
      postOptions: opts,
    });
    expect(rep4.machineProfileId).toBe('cnc-4axis-indexed');
    expect(rep4.machineClass).toBe('cnc-4axis');
  });

  it('H9-T3 Defect 1: preserves native G03/G02 I/J/K & Heidenhain CC/C circular arcs — clean R=10 mm boss PASSes VM-CNC-02 and tampered gouging arc FAILs', () => {
    const mill = { ...findStarterShopTool('endmill-flat-6mm')!, defaultSpindleRpm: 5000 };
    const setup: CamSetupSpec = {
      id: 'setup-boss-arc',
      name: 'Circular Boss Setup',
      stock: {
        kind: 'box',
        boundingBoxMm: { min: [0, 0, -10], max: [50, 50, 0] },
        materialId: 'al-6061-t6',
        sourceTag: 'reference-default',
      },
      wcs: DEFAULT_WCS_G54,
      clearanceZMm: 25,
      retractZMm: 5,
    };
    // Cutter radius = 3 mm orbiting R = 10 mm raised circular boss centered at (25, 25) -> path radius = 13 mm
    const moves: readonly ToolpathMove[] = [
      { kind: 'wcs', gCodeOffset: 'G54' },
      {
        kind: 'tool-change',
        toolNumber: mill.toolNumber,
        lengthOffsetRegister: mill.lengthOffsetRegister,
        diameterOffsetRegister: mill.diameterOffsetRegister,
        toolName: mill.name,
      },
      { kind: 'spindle', state: 'cw', rpm: 5000 },
      { kind: 'coolant', mode: 'flood' },
      { kind: 'rapid', target: [38, 25, 25] },
      { kind: 'rapid', target: [38, 25, 5] },
      { kind: 'linear', target: [38, 25, -4], feedMmPerMin: 250, role: 'plunge' },
      // Two 180-deg CCW semicircles orbiting (25, 25) at R = 13 mm (straight chord would slice straight through boss!)
      { kind: 'arc-ccw', plane: 'XY', target: [12, 25, -4], centerOffset: [-13, 0, 0], feedMmPerMin: 800, role: 'cut' },
      { kind: 'arc-ccw', plane: 'XY', target: [38, 25, -4], centerOffset: [13, 0, 0], feedMmPerMin: 800, role: 'cut' },
      { kind: 'rapid', target: [38, 25, 25] },
    ];
    const op: CamOperationResult = {
      operationId: 'op-boss-arc',
      name: 'Boss Contour Arc',
      strategy: '2d-contour',
      axisTier: '2.5-axis',
      tool: mill,
      moves,
      ...computeToolpathMetrics(moves),
      maxEngagementAngleDeg: 35,
      diagnostics: [],
    };
    const bossProg = assembleCamProgram('BOSS_ARC', 'Circular Boss', setup, [op]);
    // Target surface: R=10 mm raised boss at Z=0 inside r <= 9.8 mm, pocket floor Z=-4 outside
    const targetBossZ = (x: number, y: number): number =>
      Math.hypot(x - 25, y - 25) <= 9.8 ? 0 : -4;

    // 1. Clean Haas NGC G03 I/J circular orbit -> VM-CNC-02 PASS (0 gouges, 0.0000 mm gouge depth)
    const haasOpts: PostProcessOptions = { dialect: 'haas-ngc' };
    const haasPost = postProcessCamProgram(bossProg, haasOpts);
    const haasClean = verifyCncOfflineArtifact({
      program: bossProg,
      postOutput: haasPost,
      postOptions: haasOpts,
      machineProfileId: 'haas-mini-mill',
      targetSurfaceZ: targetBossZ,
      simulationPitchMm: 0.5,
    });
    const haasC2 = haasClean.checks.find((c) => c.id === 'VM-CNC-02');
    expect(haasC2?.status).toBe('PASS');
    expect(haasC2?.measuredValueMm).toBe(0);

    // 2. Clean Heidenhain TNC CC/C circular orbit -> VM-CNC-02 PASS
    const hhOpts: PostProcessOptions = { dialect: 'heidenhain-tnc' };
    const hhPost = postProcessCamProgram(bossProg, hhOpts);
    const hhClean = verifyCncOfflineArtifact({
      program: bossProg,
      postOutput: hhPost,
      postOptions: hhOpts,
      machineProfileId: 'haas-mini-mill',
      targetSurfaceZ: targetBossZ,
      simulationPitchMm: 0.5,
    });
    expect(hhClean.checks.find((c) => c.id === 'VM-CNC-02')?.status).toBe('PASS');

    // 3. Adversarial tamper: shrink arc path into the boss (X38 -> X34, X12 -> X16, I-13 -> I-9, I13 -> I9 => R=9 mm < 13 mm!)
    // Cutter edge reaches r = 6 mm, gouging 4.0000 mm deep into the R=10 mm boss -> VM-CNC-02 FAIL!
    const gougingArcCode = haasPost.code
      .replaceAll('X38.000', 'X34.000')
      .replaceAll('X12.000', 'X16.000')
      .replaceAll('I-13.000', 'I-9.000')
      .replaceAll('I13.000', 'I9.000');
    const gougeRep = verifyCncOfflineArtifact({
      program: bossProg,
      postOutput: { ...haasPost, code: gougingArcCode },
      postOptions: haasOpts,
      machineProfileId: 'haas-mini-mill',
      targetSurfaceZ: targetBossZ,
      simulationPitchMm: 0.5,
    });
    const gougeC2 = gougeRep.checks.find((c) => c.id === 'VM-CNC-02');
    expect(gougeC2?.status).toBe('FAIL');
    expect(gougeC2?.measuredValueMm).toBeGreaterThanOrEqual(3.5);
  });

  it('H9-T3 Defect 2: reconstructs 5-axis tilted toolAxis from emitted G-code and catches tilted holder crash clear of vertical [0,0,1]', () => {
    const prog5 = make5AxisProgram(30); // toolAxis = [0, sin(30)=0.5, cos(30)=0.866]
    const tool = prog5.operations[0]!.tool;
    const opts: PostProcessOptions = { dialect: 'haas-ngc' };
    const post5 = postProcessCamProgram(prog5, opts);

    // Side clamp positioned at Y in [44, 60], Z in [30, 55], X in [20, 40]:
    //  - Strictly clear of a vertical [0, 0, 1] holder centered at Y=20 (holder radius <= 18 mm -> max Y=38 < 44)
    //  - Directly struck by the 30-deg tilted holder (centerline at s=55 mm reaches Y = 20 + 27.5 = 47.5 mm, Z = 45.6 mm!)
    const sideClamp = {
      id: 'side-clamp-tilted-only',
      label: 'Side Clamp (Clear Vertical, Hit Tilted)',
      boundsMm: { min: [20, 44, 30] as [number, number, number], max: [40, 60, 55] as [number, number, number] },
    };

    // Proof that a vertical [0, 0, 1] holder has 0 collisions against this clamp
    const verticalDetector = new HolderCollisionDetector({ keepOutBoxes: [sideClamp] });
    const vertCheck = verticalDetector.checkPose([30, 20, -2], [0, 0, 1], tool);
    expect(vertCheck.events).toHaveLength(0);

    // Proof that verifyCncOfflineArtifact reconstructs the tilted toolAxis from emitted G-code and catches the holder crash!
    const tiltedRep = verifyCncOfflineArtifact({
      program: prog5,
      postOutput: post5,
      postOptions: opts,
      machineProfileId: 'cnc-5axis-trunnion-ac',
      keepOutBoxes: [sideClamp],
    });
    expect(tiltedRep.overallStatus).toBe('FAIL');
    const c3 = tiltedRep.checks.find((c) => c.id === 'VM-CNC-03');
    expect(c3?.status).toBe('FAIL');
    expect(c3?.measuredSummary).not.toContain('holderCollisions=0');

    // Also exercise TWP (G68.2/G69, CYCLE800, PLANE SPATIAL), G18/G19, and 4/5-axis non-TCPC topologies in parseEmittedCncStream
    const twpSummary = parseEmittedCncStream(
      [
        'G21 G18',
        'G68.2 X10 Y0 Z0 I0 J30 K0',
        'G0 X0 Y0 Z10',
        'G2 X10 Y0 Z10 I5 K0 F500',
        'G69',
        'G19',
        'CYCLE800(1,"",0,57,0,0,0,30,0,0,0,0,0,0)',
        'TRAORI',
        'G1 X5 Y5 Z0 F500',
        'TRAFOOF',
        'CYCLE800()',
        '10 CYCL DEF 7.0 DATUM SHIFT',
        '11 CYCL DEF 7.1 X+0 Y+0 Z+0',
        '12 PLANE SPATIAL SPA+30 SPB+0 SPC+0 TURN FMAX',
        '13 M128',
        '14 CC X+0 Y+0',
        '15 CP IPA+90 IZ+0 DR+ F500',
        '16 M129',
        '17 PLANE RESET TURN FMAX',
      ].join('\n'),
      { min: [-50, -50, -20], max: [50, 50, 0] },
      25,
      2,
      prog5.setup.kinematics,
    );
    expect(twpSummary.moves.some((m) => m.kind === 'arc-cw' && m.plane === 'XZ')).toBe(true);
    expect(twpSummary.moves.some((m) => m.kind === 'arc-ccw' && m.plane === 'XY')).toBe(true);
    expect(
      twpSummary.moves.some(
        (m) => m.kind === 'linear' && m.toolAxis !== undefined && Math.abs(m.toolAxis[2] - 1) > 0.05,
      ),
    ).toBe(true);
  });
});
