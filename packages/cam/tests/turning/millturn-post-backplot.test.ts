import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CamValidationError } from '../../src/library/tool-library.js';
import type { TurningDialectId, TurningStockSpec } from '../../src/turning/turning-schema.js';
import {
  findLiveToolPreset,
  MILLTURN_MACHINE_PRESETS,
  type MillTurnMachinePresetId,
  type MillTurnProgram,
} from '../../src/turning/millturn-schema.js';
import { generateMillTurnProgram } from '../../src/turning/millturn-cy.js';
import {
  MILLTURN_DIALECT_DESCRIPTORS,
  MILLTURN_DIALECT_ORDER,
  postProcessMillTurnProgram,
} from '../../src/turning/millturn-post.js';
import { verifyMillTurnBackPlot } from '../../src/turning/millturn-backplot.js';

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

const HOROLOGY_STOCK: TurningStockSpec = {
  stockOdMm: 2.0,
  stockLengthMm: 40.0,
  frontFaceAllowanceMm: 0.05,
  chuckClearanceZMm: -16.0,
  machineStyle: 'swiss-guide-bushing',
  guideBushingMaxStickoutRatio: 2.5,
  materialId: 'brass-c36000',
  sourceTag: 'reference-default',
};

const INDUSTRIAL_STOCK: TurningStockSpec = {
  stockOdMm: 25.0,
  stockLengthMm: 80.0,
  frontFaceAllowanceMm: 0.2,
  chuckClearanceZMm: -55.0,
  machineStyle: 'conventional-chuck',
  materialId: 'al-6061-t6',
  sourceTag: 'reference-default',
};

function makeHorologyWindingStem(machineId: MillTurnMachinePresetId = 'fanuc-0itf-swiss-sub'): MillTurnProgram {
  return generateMillTurnProgram({
    id: 'W21-HOROLOGY-STEM',
    precisionProfile: 'horology',
    machine: machineId,
    stock: HOROLOGY_STOCK,
    cPolarPolygons: [
      {
        tool: findLiveToolPreset('live-em-04mm-horology-axial')!,
        spec: { sides: 4, acrossFlatsMm: 0.9, zStartMm: 0, zEndMm: -2.5, stepdownMm: 1.25, liveRpm: 6000, feedMmPerMin: 60 },
      },
    ],
    subSpindleTransfer: {
      tool: findLiveToolPreset('live-saw-03mm-horology-radial')!,
      spec: {
        partLengthMm: 12.0, partingZBackMm: -12.0, partingBladeWidthMm: 0.5, bladeDatumEdge: 'left',
        gripLengthMm: 2.0, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-screw-slot', backWorkDepthMm: 0.3,
      },
    },
  });
}

function makeIndustrialFlangedCoupling(machineId: MillTurnMachinePresetId): MillTurnProgram {
  return generateMillTurnProgram({
    id: 'W21-FLANGED-COUPLING',
    precisionProfile: 'machining',
    machine: machineId,
    stock: INDUSTRIAL_STOCK,
    cPolarPolygons: [
      { tool: findLiveToolPreset('live-em-6mm-axial')!, spec: { sides: 6, acrossFlatsMm: 17.0, zStartMm: 0, zEndMm: -10.0, stepdownMm: 5.0, liveRpm: 3200, feedMmPerMin: 280 } },
    ],
    axialBoltCircles: [
      { tool: findLiveToolPreset('live-drill-3mm-axial')!, spec: { holeCount: 4, boltCircleDiameterMm: 16.0, startAngleDeg: 45, zStartMm: 0, depthMm: 10.0, peckDepthMm: 5.0, retractClearanceMm: 2.0, liveRpm: 2500, plungeFeedMmPerMin: 120 } },
    ],
    radialCrossDrills: [
      { tool: findLiveToolPreset('live-drill-25mm-radial')!, spec: { anglesDeg: [0, 180], zCenterMm: -22.0, depthFromOdMm: 12.5, peckDepthMm: 5.0, retractClearanceMm: 2.0, liveRpm: 2800, plungeFeedMmPerMin: 100 } },
    ],
    yAxisSlots: [
      { tool: findLiveToolPreset('live-em-4mm-radial')!, spec: { planeMode: 'radial-yz', cAngleDeg: 90, yCenterMm: 3.5, slotWidthMm: 4.0, zStartMm: -12.0, zEndMm: -32.0, floorRadiusOrZMm: 9.5, stepdownMm: 1.5, liveRpm: 3000, feedMmPerMin: 180 } },
    ],
    subSpindleTransfer: {
      tool: findLiveToolPreset('live-chamfer-4mm-axial')!,
      spec: { partLengthMm: 45.0, partingZBackMm: -45.0, partingBladeWidthMm: 2.0, bladeDatumEdge: 'left', gripLengthMm: 8.0, syncRpm: 1500, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.5 },
    },
  });
}

const DIALECT_TO_MACHINE: Readonly<Record<TurningDialectId, MillTurnMachinePresetId>> = {
  'haas-lathe': 'haas-st10y-millturn',
  'fanuc-lathe': 'fanuc-0itf-swiss-sub',
  'linuxcnc-lathe': 'linuxcnc-cy-millturn',
};

describe('H-07 Phase 2 Post-Processor & Independent 4-Axis+Sub FK Back-Plot (EQ-CAM-011)', () => {
  it('verifies horology watch winding stem (<= 1e-4 mm, <= 1e-3 deg, 8/8 safety) on fanuc-lathe & haas-lathe', () => {
    for (const [dialect, machineId] of [['fanuc-lathe', 'fanuc-0itf-swiss-sub'], ['haas-lathe', 'haas-st10y-millturn']] as const) {
      const prog = makeHorologyWindingStem(machineId);
      for (const units of ['mm', 'in'] as const) {
        const post = postProcessMillTurnProgram(prog, { dialect, units, programNumber: 1 });
        expect(post.dialect).toBe(dialect);
        expect(post.units).toBe(units);
        expect(post.coordinateMode).toBe('diameter');
        expect(post.sourceTag).toBe('reference-default');
        expect(post.warnings).toEqual(prog.warnings);
        expect(post.byteLength).toBe(Buffer.byteLength(post.gcode, 'utf8'));
        expect(post.lineCount).toBe(post.gcode.trimEnd().split('\n').length);
        expect(post.gcode).not.toContain('\r');
        expect(post.gcode.startsWith('%\nO0001\n')).toBe(true);
        expect(post.gcode.endsWith('M09\nM05\n' + MILLTURN_DIALECT_DESCRIPTORS[dialect].homeRetractLine + '\nM30\n%\n')).toBe(true);
        expect(post.gcode).toContain('OR-08 SAFETY');
        expect(post.gcode).toContain('M08\n');
        expect(post.gcode).toContain('G55\n');
        // Exact feed scaling check (60 mm/min -> 2.362205 in/min in G20)
        if (units === 'mm') expect(post.gcode).toContain('F60.0000');
        else expect(post.gcode).toContain(`F${(60 / 25.4).toFixed(6)}`);

        if (dialect === 'fanuc-lathe') {
          expect(post.gcode).toContain('G12.1\n');
          expect(post.gcode).toContain('G13.1\n');
          expect(post.gcode).toContain('M28\n');
          expect(post.gcode).toContain('M29\n');
          expect(post.gcode).toContain('M213 S3000\n');
          expect(post.gcode).toContain('M214\n');
        } else {
          expect(post.gcode).toContain('G112\n');
          expect(post.gcode).toContain('G113\n');
          expect(post.gcode).toContain('M154\n');
          expect(post.gcode).toContain('M155\n');
          expect(post.gcode).toContain('G199 R3000\n');
          expect(post.gcode).toContain('G198\n');
        }

        const report = verifyMillTurnBackPlot(post.gcode, prog, { dialect, expectedUnits: units, expectedCoordinateMode: 'diameter' });
        expect(report.failures).toEqual([]);
        expect(report.passed).toBe(true);
        expect(report.dialect).toBe(dialect);
        expect(report.parsedUnits).toBe(units);
        expect(report.parsedCoordinateMode).toBe('diameter');
        expect(report.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
        expect(report.maxCAxisErrorDeg).toBeLessThanOrEqual(1e-3);
        expect(report.maxAcrossFlatsErrorMm).toBeLessThanOrEqual(1e-4);
        expect(report.gougeCount).toBe(0);
        expect(report.moveCount).toBeGreaterThan(20);
        expect(report.polarMoveCount).toBeGreaterThan(10);
        expect(report.subSpindleMoveCount).toBe(3);
        expect(Object.values(report.safety).every(Boolean)).toBe(true);
      }
    }
  });

  it('verifies industrial flanged coupling across all 3 dialects in G21 & G20 + line numbers + radius + CCW', () => {
    expect(MILLTURN_DIALECT_ORDER).toEqual(['haas-lathe', 'fanuc-lathe', 'linuxcnc-lathe']);
    for (const dialect of MILLTURN_DIALECT_ORDER) {
      const desc = MILLTURN_DIALECT_DESCRIPTORS[dialect];
      expect(desc.sourceTag).toBe('reference-default');
      const prog = makeIndustrialFlangedCoupling(DIALECT_TO_MACHINE[dialect]);
      for (const units of ['mm', 'in'] as const) {
        const post = postProcessMillTurnProgram(prog, { dialect, units, lineNumbers: units === 'in', programNumber: 9999 });
        expect(post.fileExtension).toBe(dialect === 'linuxcnc-lathe' ? '.ngc' : '.nc');
        expect(post.byteLength).toBe(Buffer.byteLength(post.gcode, 'utf8'));
        expect(post.lineCount).toBe(post.gcode.trimEnd().split('\n').length);
        if (units === 'in') {
          expect(post.gcode).toContain('N10 ');
          expect(post.gcode).toContain('N20 ');
          expect(post.gcode).toContain('G20');
        } else {
          expect(post.gcode).not.toContain('N10 ');
          expect(post.gcode).toContain('G21');
        }
        if (dialect === 'linuxcnc-lathe') {
          expect(post.gcode.startsWith('(')).toBe(true);
          expect(post.gcode).toContain('G7 G18');
          expect(post.gcode).toContain('G94\n');
          expect(post.gcode).toContain('G95\n');
          expect(post.gcode).toContain('M3 $1 S3200\n');
          expect(post.gcode).toContain('M5 $1\n');
          expect(post.gcode).toContain('M19 R0\n');
          expect(post.gcode).toContain('T11 M06 G43\n');
          expect(post.gcode).not.toContain('G112');
        }

        const report = verifyMillTurnBackPlot(post.gcode, prog, { dialect, expectedUnits: units, expectedCoordinateMode: 'diameter' });
        expect(report.failures).toEqual([]);
        expect(report.passed).toBe(true);
        expect(report.maxTipErrorMm).toBeLessThanOrEqual(1e-3);
        expect(report.maxCAxisErrorDeg).toBeLessThanOrEqual(1e-3);
        expect(report.maxAcrossFlatsErrorMm).toBeLessThanOrEqual(1e-3);
        expect(report.maxObservedYAbsMm).toBeCloseTo(3.5, 4);
        expect(report.minObservedZMm).toBeCloseTo(-47.0, 3);
        expect(report.gougeCount).toBe(0);
        expect(Object.values(report.safety).every(Boolean)).toBe(true);
      }
    }

    // Radius mode (G8) + CCW live tool + phase offset Q45.000 + G17 face slot + mist coolant + UTF-8 multibyte comment
    const ccwTool = { ...findLiveToolPreset('live-em-6mm-axial')!, spindleDirection: 'ccw' as const, name: 'Axial Ø6 (CCW) — test' };
    const radProg = generateMillTurnProgram({
      id: 'RADIUS-CCW',
      precisionProfile: 'machining',
      machine: 'linuxcnc-cy-millturn',
      stock: INDUSTRIAL_STOCK,
      cPolarPolygons: [{ tool: ccwTool, spec: { sides: 2, acrossFlatsMm: 18, zStartMm: 0, zEndMm: -4, stepdownMm: 4, liveRpm: 2500, feedMmPerMin: 200 } }],
      yAxisSlots: [{ tool: ccwTool, spec: { planeMode: 'face-xy', cAngleDeg: 0, yCenterMm: 2.0, slotWidthMm: 6.0, zStartMm: 0, zEndMm: -2, floorRadiusOrZMm: -2, stepdownMm: 2, liveRpm: 2500, feedMmPerMin: 180 } }],
      subSpindleTransfer: {
        tool: findLiveToolPreset('live-chamfer-4mm-axial')!,
        spec: { partLengthMm: 20, partingZBackMm: -20, partingBladeWidthMm: 2, gripLengthMm: 4, syncRpm: 1200, phaseOffsetDeg: 45, subWcsOffset: 'G56', backWorkKind: 'back-center-drill', backWorkDepthMm: 1.0 },
      },
    });
    // Swap one coolant move to mist to verify M07 lowering
    const mistProg: MillTurnProgram = {
      ...radProg,
      operations: [
        { ...radProg.operations[0]!, moves: radProg.operations[0]!.moves.map((m) => (m.kind === 'coolant' && m.coolant === 'flood' ? { ...m, coolant: 'mist' as const } : m)) },
        ...radProg.operations.slice(1),
      ],
    };
    for (const dialect of MILLTURN_DIALECT_ORDER) {
      const post = postProcessMillTurnProgram(mistProg, { dialect, coordinateMode: 'radius' });
      expect(post.byteLength).toBe(Buffer.byteLength(post.gcode, 'utf8'));
      expect(post.gcode).toContain('M07\n');
      expect(post.gcode).toContain('G56\n');
      if (dialect === 'haas-lathe') {
        expect(post.gcode).toContain('M134 P2500\n');
        expect(post.gcode).toContain('G199 R1200 Q45.000\n');
      } else if (dialect === 'fanuc-lathe') {
        expect(post.gcode).toContain('M14 S2500\n');
      } else {
        expect(post.gcode).toContain('G8 G18');
        expect(post.gcode).toContain('M4 $1 S2500\n');
      }
      const rep = verifyMillTurnBackPlot(post.gcode, mistProg, { dialect, expectedCoordinateMode: 'radius' });
      expect(rep.failures).toEqual([]);
      expect(rep.passed).toBe(true);
    }
  });

  it('proves K-08 3x SHA-256 byte determinism, LF-only, zero timestamps & post validation errors', () => {
    for (const dialect of MILLTURN_DIALECT_ORDER) {
      const prog = makeIndustrialFlangedCoupling(DIALECT_TO_MACHINE[dialect]);
      const g1 = postProcessMillTurnProgram(prog, { dialect }).gcode;
      const g2 = postProcessMillTurnProgram(prog, { dialect }).gcode;
      const g3 = postProcessMillTurnProgram(prog, { dialect }).gcode;
      expect(sha256(g1)).toBe(sha256(g2));
      expect(sha256(g2)).toBe(sha256(g3));
      expect(g1).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
    }

    const prog = makeHorologyWindingStem('haas-st10y-millturn');
    expect(() => postProcessMillTurnProgram(prog, { dialect: 'grbl' as TurningDialectId })).toThrow(CamValidationError);
    expect(() => postProcessMillTurnProgram(prog, { dialect: 'haas-lathe', programNumber: 0 })).toThrow(CamValidationError);
    expect(() => postProcessMillTurnProgram(prog, { dialect: 'haas-lathe', programNumber: 10000 })).toThrow(CamValidationError);
    expect(() => postProcessMillTurnProgram(prog, { dialect: 'haas-lathe', programNumber: 1.5 })).toThrow(CamValidationError);
    const badLive = { ...prog, operations: [{ ...prog.operations[0]!, moves: [{ kind: 'live-spindle-on' as const, rpm: 0 }] }] };
    expect(() => postProcessMillTurnProgram(badLive, { dialect: 'haas-lathe' })).toThrow(CamValidationError);
    const badSync = { ...prog, operations: [{ ...prog.operations[0]!, moves: [{ kind: 'spindle-sync' as const, enabled: true, rpm: 0 }] }] };
    expect(() => postProcessMillTurnProgram(badSync, { dialect: 'haas-lathe' })).toThrow(CamValidationError);
  });

  it('catches ALL 8/8 adversarial back-plot tamper traps + Trap B1-B4 on exact safety flags & tolerances', () => {
    const haasProg = makeIndustrialFlangedCoupling('haas-st10y-millturn');
    const haasGcode = postProcessMillTurnProgram(haasProg, { dialect: 'haas-lathe' }).gcode;
    expect(verifyMillTurnBackPlot(haasGcode, haasProg, { dialect: 'haas-lathe' }).passed).toBe(true);

    // Trap 1: Strip M05 before M154 (Haas) & M28 (Fanuc)
    const r1 = verifyMillTurnBackPlot(haasGcode.replace('M05\nM154', 'M154'), haasProg, { dialect: 'haas-lathe' });
    expect(r1.passed).toBe(false);
    expect(r1.safety.hasMainSpindleStoppedBeforeLiveEngage).toBe(false);

    const fanucProg = makeHorologyWindingStem('fanuc-0itf-swiss-sub');
    const fanucGcode = postProcessMillTurnProgram(fanucProg, { dialect: 'fanuc-lathe' }).gcode;
    const r1Fanuc = verifyMillTurnBackPlot(fanucGcode.replace('M05\nM28', 'M28'), fanucProg, { dialect: 'fanuc-lathe' });
    expect(r1Fanuc.passed).toBe(false);
    expect(r1Fanuc.safety.hasMainSpindleStoppedBeforeLiveEngage).toBe(false);

    // Trap 2: Inject G99 during live drilling (Haas)
    const trap2 = haasGcode.replace('G98\nM15\nG00 X16.0000', 'G99\nM15\nG00 X16.0000');
    expect(trap2).not.toBe(haasGcode);
    const r2 = verifyMillTurnBackPlot(trap2, haasProg, { dialect: 'haas-lathe' });
    expect(r2.passed).toBe(false);
    expect(r2.safety.hasFeedPerMinuteForLiveTooling).toBe(false);

    // Trap 3: Strip G113 polar cancel (Haas) & G13.1 (Fanuc) — Trap B1!
    const r3Haas = verifyMillTurnBackPlot(haasGcode.replace('G113\n', ''), haasProg, { dialect: 'haas-lathe' });
    expect(r3Haas.passed).toBe(false);
    expect(r3Haas.safety.hasBalancedPolarModeCancel).toBe(false);

    const r3Fanuc = verifyMillTurnBackPlot(fanucGcode.replace('G13.1\n', ''), fanucProg, { dialect: 'fanuc-lathe' });
    expect(r3Fanuc.passed).toBe(false);
    expect(r3Fanuc.safety.hasBalancedPolarModeCancel).toBe(false);

    // Trap 4: Strip C-clamp M14 during drilling (Haas) & M68 (Fanuc) — Trap B2!
    const r4Haas = verifyMillTurnBackPlot(haasGcode.replace('\nM14\n', '\n'), haasProg, { dialect: 'haas-lathe' });
    expect(r4Haas.passed).toBe(false);
    expect(r4Haas.safety.hasCAxisClampDuringDrillingAndYSlot).toBe(false);

    const r4Fanuc = verifyMillTurnBackPlot(fanucGcode.replace('\nM68\n', '\n'), fanucProg, { dialect: 'fanuc-lathe' });
    expect(r4Fanuc.passed).toBe(false);
    expect(r4Fanuc.safety.hasCAxisClampDuringDrillingAndYSlot).toBe(false);

    // Trap 5: Push Y past yTravelHalfMm + 0.1 mm (50.9 mm > 50.8 mm)
    const r5 = verifyMillTurnBackPlot(haasGcode.replace('Y3.5000', 'Y50.9000'), haasProg, { dialect: 'haas-lathe' });
    expect(r5.passed).toBe(false);
    expect(r5.safety.hasYAxisWithinMachineEnvelope).toBe(false);
    expect(r5.maxObservedYAbsMm).toBeCloseTo(50.9, 3);

    // Trap 6: Strip G199 / M213 before sub-spindle parting + collet collision — Trap B3!
    const r6Haas = verifyMillTurnBackPlot(haasGcode.replace(/G199[^\n]*\n/, ''), haasProg, { dialect: 'haas-lathe' });
    expect(r6Haas.passed).toBe(false);
    expect(r6Haas.safety.hasSynchronizedSubSpindleTransfer).toBe(false);

    const r6Fanuc = verifyMillTurnBackPlot(fanucGcode.replace(/M213[^\n]*\n/, ''), fanucProg, { dialect: 'fanuc-lathe' });
    expect(r6Fanuc.passed).toBe(false);
    expect(r6Fanuc.safety.hasSynchronizedSubSpindleTransfer).toBe(false);

    const r6Collet = verifyMillTurnBackPlot(haasGcode.replace('B-8.0000', 'B-46.9000'), haasProg, { dialect: 'haas-lathe' });
    expect(r6Collet.passed).toBe(false);
    expect(r6Collet.safety.hasSynchronizedSubSpindleTransfer).toBe(false);

    // Trap 7: Inject Z < chuckClearanceZMm (-58.0 < -55.0)
    const r7 = verifyMillTurnBackPlot(haasGcode.replace('Z-10.0000', 'Z-58.0000'), haasProg, { dialect: 'haas-lathe' });
    expect(r7.passed).toBe(false);
    expect(r7.safety.hasZeroCollisionsAndCleanEnd).toBe(false);
    expect(r7.minObservedZMm).toBeCloseTo(-58.0, 3);

    // Trap 8a: Perturb polar hex flat outward by +0.015 mm
    const lines = haasGcode.split('\n');
    const polarIdx = lines.findIndex((l) => l === 'G112');
    const perturbedOut = [...lines];
    for (let i = polarIdx + 3; i <= polarIdx + 5; i += 1) {
      perturbedOut[i] = perturbedOut[i]!.replace(/C([+-]?\d+\.\d+)/, (_m, v: string) => `C${(Number(v) + 0.015).toFixed(4)}`);
    }
    const r8Out = verifyMillTurnBackPlot(perturbedOut.join('\n'), haasProg, { dialect: 'haas-lathe' });
    expect(r8Out.passed).toBe(false);
    expect(r8Out.maxTipErrorMm).toBeGreaterThanOrEqual(0.014);
    expect(r8Out.maxAcrossFlatsErrorMm).toBeGreaterThanOrEqual(0.014);

    // Trap 8b: Perturb polar hex flat INWARD (gouge!)
    const perturbedIn = [...lines];
    for (let i = polarIdx + 3; i <= polarIdx + 5; i += 1) {
      perturbedIn[i] = perturbedIn[i]!.replace(/X([+-]?\d+\.\d+)/, (_m, v: string) => `X${(Number(v) * 0.99).toFixed(4)}`);
      perturbedIn[i] = perturbedIn[i]!.replace(/C([+-]?\d+\.\d+)/, (_m, v: string) => `C${(Number(v) * 0.99).toFixed(4)}`);
    }
    const r8In = verifyMillTurnBackPlot(perturbedIn.join('\n'), haasProg, { dialect: 'haas-lathe' });
    expect(r8In.passed).toBe(false);
    expect(r8In.gougeCount).toBeGreaterThan(0);
  });

  it('catches all secondary modal, startup, shutdown, sync & C-axis error traps across dialects', () => {
    const haasProg = makeIndustrialFlangedCoupling('haas-st10y-millturn');
    const haasGcode = postProcessMillTurnProgram(haasProg, { dialect: 'haas-lathe' }).gcode;
    const linuxProg = makeIndustrialFlangedCoupling('linuxcnc-cy-millturn');
    const linuxGcode = postProcessMillTurnProgram(linuxProg, { dialect: 'linuxcnc-lathe' }).gcode;

    // Missing G7/G8 on LinuxCNC fails startup
    const noG7 = verifyMillTurnBackPlot(linuxGcode.replace('G7 ', ''), linuxProg, { dialect: 'linuxcnc-lathe' });
    expect(noG7.passed).toBe(false);
    expect(noG7.safety.hasSafeMillTurnStartup).toBe(false);

    // Expected units mismatch fails startup
    const wrongUnit = verifyMillTurnBackPlot(haasGcode, haasProg, { dialect: 'haas-lathe', expectedUnits: 'in' });
    expect(wrongUnit.passed).toBe(false);
    expect(wrongUnit.safety.hasSafeMillTurnStartup).toBe(false);

    // Semicolon comments & M02 end supported cleanly
    const semiAndM02 = verifyMillTurnBackPlot(
      haasGcode.replace('M30\n', '; end comment\nM02\n'),
      haasProg,
      { dialect: 'haas-lathe' },
    );
    expect(semiAndM02.passed).toBe(true);

    // Missing M30 fails clean end
    const noM30 = verifyMillTurnBackPlot(linuxGcode.replace('M30\n', ''), linuxProg, { dialect: 'linuxcnc-lathe' });
    expect(noM30.passed).toBe(false);
    expect(noM30.safety.hasZeroCollisionsAndCleanEnd).toBe(false);

    // Strip M05 before M19 on LinuxCNC
    const noM05Linux = verifyMillTurnBackPlot(linuxGcode.replace('M05\nM19 R0', 'M19 R0'), linuxProg, { dialect: 'linuxcnc-lathe' });
    expect(noM05Linux.passed).toBe(false);
    expect(noM05Linux.safety.hasMainSpindleStoppedBeforeLiveEngage).toBe(false);

    // Strip M64 P1 sync on LinuxCNC
    const noSyncLinux = verifyMillTurnBackPlot(linuxGcode.replace('M64 P1\n', ''), linuxProg, { dialect: 'linuxcnc-lathe' });
    expect(noSyncLinux.passed).toBe(false);
    expect(noSyncLinux.safety.hasSynchronizedSubSpindleTransfer).toBe(false);

    // Inject G95 during live drilling on LinuxCNC
    const g95Linux = verifyMillTurnBackPlot(linuxGcode.replace('G94\nM65 P0\nG00 X16.0000', 'G95\nM65 P0\nG00 X16.0000'), linuxProg, { dialect: 'linuxcnc-lathe' });
    expect(g95Linux.passed).toBe(false);
    expect(g95Linux.safety.hasFeedPerMinuteForLiveTooling).toBe(false);

    // Strip G18 restore before tool change after G19 Y-slot
    const noG18Restore = verifyMillTurnBackPlot(linuxGcode.replace('G18\nM5 $1', 'M5 $1'), linuxProg, { dialect: 'linuxcnc-lathe' });
    expect(noG18Restore.passed).toBe(false);
    expect(noG18Restore.safety.hasYAxisWithinMachineEnvelope).toBe(false);

    // Strip M65 P0 unclamp so C-axis indexes while brake clamped
    const brakeTampered = linuxGcode.replace('\nM65 P0\nM65 P0\nG00 X16.0000 Z2.0000 C135.0000', '\nG00 X16.0000 Z2.0000 C135.0000');
    expect(brakeTampered).not.toBe(linuxGcode);
    const brakeOnIndex = verifyMillTurnBackPlot(brakeTampered, linuxProg, { dialect: 'linuxcnc-lathe' });
    expect(brakeOnIndex.passed).toBe(false);
    expect(brakeOnIndex.safety.hasCAxisClampDuringDrillingAndYSlot).toBe(false);

    // G55 selected while G199 sync still active (strip G198)
    const syncStillOn = verifyMillTurnBackPlot(haasGcode.replace('G198\n', ''), haasProg, { dialect: 'haas-lathe' });
    expect(syncStillOn.passed).toBe(false);
    expect(syncStillOn.safety.hasSynchronizedSubSpindleTransfer).toBe(false);

    // Live spindle left running across tool change (strip first M135)
    const liveAcrossTc = verifyMillTurnBackPlot(haasGcode.replace('M135\n', ''), haasProg, { dialect: 'haas-lathe' });
    expect(liveAcrossTc.passed).toBe(false);
    expect(liveAcrossTc.safety.hasMainSpindleStoppedBeforeLiveEngage).toBe(false);

    // Main M03 started while live spindle is running
    const mainWhileLive = verifyMillTurnBackPlot(haasGcode.replace('M133 P3200\n', 'M133 P3200\nM03 S1000\n'), haasProg, { dialect: 'haas-lathe' });
    expect(mainWhileLive.passed).toBe(false);
    expect(mainWhileLive.safety.hasMainSpindleStoppedBeforeLiveEngage).toBe(false);

    // Polar mode left open through M30 & EOF
    const polarEof = verifyMillTurnBackPlot(haasGcode.replace('M30\n', 'G112\nM30\n'), haasProg, { dialect: 'haas-lathe' });
    expect(polarEof.passed).toBe(false);
    expect(polarEof.safety.hasBalancedPolarModeCancel).toBe(false);

    // C-axis error > 1e-3 deg caught
    const cErrRep = verifyMillTurnBackPlot(haasGcode.replace('C45.0000', 'C45.0500'), haasProg, { dialect: 'haas-lathe' });
    expect(cErrRep.passed).toBe(false);
    expect(cErrRep.maxCAxisErrorDeg).toBeCloseTo(0.05, 4);

    // Motion count mismatch caught
    const extraMove = verifyMillTurnBackPlot(haasGcode.replace('M30\n', 'G00 Z5.0000\nM30\n'), haasProg, { dialect: 'haas-lathe' });
    expect(extraMove.passed).toBe(false);
    expect(extraMove.failures.some((f) => f.includes('Motion count mismatch'))).toBe(true);

    // No-Y machine rejects non-zero Y
    const noYProg: MillTurnProgram = {
      ...linuxProg,
      machine: { ...MILLTURN_MACHINE_PRESETS['linuxcnc-cy-millturn'], hasYAxis: false, yTravelHalfMm: 0 },
    };
    const noYRep = verifyMillTurnBackPlot(linuxGcode, noYProg, { dialect: 'linuxcnc-lathe' });
    expect(noYRep.passed).toBe(false);
    expect(noYRep.safety.hasYAxisWithinMachineEnvelope).toBe(false);

    // Empty G-code fails startup, motion count, across-flats, and clean end
    const emptyRep = verifyMillTurnBackPlot('', haasProg, { dialect: 'haas-lathe' });
    expect(emptyRep.passed).toBe(false);
    expect(emptyRep.minObservedZMm).toBe(0);
    expect(emptyRep.gougeCount).toBeGreaterThan(0);
  });
});
