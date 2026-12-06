import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CamValidationError } from '../../src/library/tool-library.js';
import {
  findTurningToolPreset,
  type TurningProfile2D,
  type TurningProgram,
} from '../../src/turning/turning-schema.js';
import { generateTurningProgram } from '../../src/turning/turning-2axis.js';
import {
  postProcessTurningProgram,
  TURNING_DIALECT_DESCRIPTORS,
  TURNING_DIALECT_ORDER,
} from '../../src/turning/turning-post.js';
import { verifyTurningBackPlot } from '../../src/turning/turning-backplot.js';

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function makeFullMachiningProgram(): TurningProgram {
  const profile: TurningProfile2D = {
    odSegments: [
      { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: 8, z1Mm: 0 },
      // Convex front corner fillet R2.0 (G03)
      {
        kind: 'arc',
        r0Mm: 8,
        z0Mm: 0,
        r1Mm: 10,
        z1Mm: -2,
        centerRMm: 8,
        centerZMm: -2,
        radiusMm: 2,
        cwInXZ: false,
      },
      { kind: 'line', r0Mm: 10, z0Mm: -2, r1Mm: 10, z1Mm: -13 },
      // Concave R2.0 shoulder fillet (G02)
      {
        kind: 'arc',
        r0Mm: 10,
        z0Mm: -13,
        r1Mm: 12,
        z1Mm: -15,
        centerRMm: 12,
        centerZMm: -13,
        radiusMm: 2,
        cwInXZ: true,
      },
      { kind: 'line', r0Mm: 12, z0Mm: -15, r1Mm: 15, z1Mm: -15 },
      { kind: 'line', r0Mm: 15, z0Mm: -15, r1Mm: 15, z1Mm: -30 },
    ],
    idSegments: [{ kind: 'line', r0Mm: 6, z0Mm: 0, r1Mm: 6, z1Mm: -30 }],
    zFrontMm: 0,
    zBackMm: -30,
    maxOdMm: 30,
    minIdMm: 12,
  };
  return generateTurningProgram({
    id: 'W18-SHAFT-POST',
    precisionProfile: 'machining',
    stock: {
      stockOdMm: 34,
      stockIdMm: 10,
      stockLengthMm: 60,
      frontFaceAllowanceMm: 0.5,
      chuckClearanceZMm: -40,
      machineStyle: 'conventional-chuck',
      materialId: 'al-6061-t6',
      sourceTag: 'reference-default',
    },
    profile,
    odTool: findTurningToolPreset('turn-od-cnmg-r04')!,
    idTool: findTurningToolPreset('turn-id-bore-8mm')!,
    grooveTool: findTurningToolPreset('turn-groove-2mm')!,
    threadTool: findTurningToolPreset('turn-thread-60deg')!,
    partingTool: findTurningToolPreset('turn-parting-2mm')!,
    includeIdBore: true,
    grooves: [{ zFrontMm: -10, zBackMm: -12.5, bottomRadiusMm: 8.5, topRadiusMm: 10 }],
    threads: [{ designation: 'M20x1.5', majorDiameterMm: 20, pitchMm: 1.5, zStartMm: -2.0, zEndMm: -9.5 }],
    parting: { zPartBackMm: -30, outerRadiusMm: 15, innerRadiusMm: 6, bladeDatumEdge: 'left' },
  });
}

function makeHorologySwissProgram(): TurningProgram {
  const profile: TurningProfile2D = {
    odSegments: [
      { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: 0.4, z1Mm: 0 },
      { kind: 'line', r0Mm: 0.4, z0Mm: 0, r1Mm: 0.4, z1Mm: -3.85 },
      {
        kind: 'arc',
        r0Mm: 0.4,
        z0Mm: -3.85,
        r1Mm: 0.55,
        z1Mm: -4.0,
        centerRMm: 0.55,
        centerZMm: -3.85,
        radiusMm: 0.15,
        cwInXZ: true,
      },
      { kind: 'line', r0Mm: 0.55, z0Mm: -4.0, r1Mm: 0.8, z1Mm: -4.0 },
      { kind: 'line', r0Mm: 0.8, z0Mm: -4.0, r1Mm: 0.8, z1Mm: -8.0 },
      { kind: 'line', r0Mm: 0.8, z0Mm: -8.0, r1Mm: 1.2, z1Mm: -8.0 },
      { kind: 'line', r0Mm: 1.2, z0Mm: -8.0, r1Mm: 1.2, z1Mm: -12.0 },
    ],
    idSegments: [],
    zFrontMm: 0,
    zBackMm: -12.0,
    maxOdMm: 2.4,
    minIdMm: 0,
  };
  return generateTurningProgram({
    id: 'W18-SWISS-ARBOR',
    precisionProfile: 'horology',
    stock: {
      stockOdMm: 2.5,
      stockLengthMm: 40,
      frontFaceAllowanceMm: 0.1,
      chuckClearanceZMm: -18,
      machineStyle: 'swiss-guide-bushing',
      guideBushingMaxStickoutRatio: 2.5,
      materialId: 'brass-c36000',
      sourceTag: 'reference-default',
    },
    profile,
    odTool: findTurningToolPreset('turn-od-horology-r005')!,
    grooveTool: findTurningToolPreset('turn-groove-horology-02mm')!,
    threadTool: findTurningToolPreset('turn-thread-60deg')!,
    partingTool: findTurningToolPreset('turn-parting-horology-05mm')!,
    grooves: [{ zFrontMm: -6.0, zBackMm: -6.3, bottomRadiusMm: 0.65, topRadiusMm: 0.8 }],
    threads: [
      {
        designation: 'S0.9x0.225',
        majorDiameterMm: 0.9,
        pitchMm: 0.225,
        zStartMm: -0.4,
        zEndMm: -3.2,
        threadDepthMm: 0.135,
      },
    ],
    parting: { zPartBackMm: -12.0, outerRadiusMm: 1.2, bladeDatumEdge: 'left' },
  });
}

describe('H-07 3-Dialect Lathe Post-Processor & Independent Back-Plot (Pure-TS, K-08)', () => {
  it('posts haas-lathe, fanuc-lathe, and linuxcnc-lathe deterministically (K-08 3x SHA-256) in mm and in (25.4 exact) with exact dialect syntax', () => {
    const prog = makeFullMachiningProgram();
    for (const dialect of TURNING_DIALECT_ORDER) {
      const desc = TURNING_DIALECT_DESCRIPTORS[dialect];
      expect(desc.sourceTag).toBe('reference-default');
      expect(desc.label.length).toBeGreaterThan(5);

      const out1 = postProcessTurningProgram(prog, { dialect, units: 'mm', coordinateMode: 'diameter', programNumber: 42 });
      const out2 = postProcessTurningProgram(prog, { dialect, units: 'mm', coordinateMode: 'diameter', programNumber: 42 });
      const out3 = postProcessTurningProgram(prog, { dialect, units: 'mm', coordinateMode: 'diameter', programNumber: 42 });
      expect(sha256(out1.gcode)).toBe(sha256(out2.gcode));
      expect(sha256(out2.gcode)).toBe(sha256(out3.gcode));
      expect(out1.gcode.includes('\r')).toBe(false);
      expect(out1.gcode.endsWith('\n')).toBe(true);
      expect(out1.byteLength).toBe(Buffer.byteLength(out1.gcode, 'utf8'));
      expect(out1.lineCount).toBe(out1.gcode.trimEnd().split('\n').length);
      expect(out1.units).toBe('mm');
      expect(out1.coordinateMode).toBe('diameter');
      expect(out1.sourceTag).toBe('reference-default');
      expect(out1.gcode).toContain('OR-08 SAFETY: DRY-RUN REQUIRED');
      expect(out1.gcode).toContain('SOURCE-TAG: reference-default');
      expect(out1.gcode).toContain('M08');
      expect(out1.gcode).toContain('M09');
      expect(out1.gcode).toContain('M05');
      expect(out1.gcode).toContain('M30');
      expect(out1.gcode).toContain('G02 ');
      expect(out1.gcode).toContain('G03 ');

      if (dialect === 'haas-lathe') {
        expect(out1.fileExtension).toBe('.nc');
        expect(out1.gcode.startsWith('%\nO0042\n')).toBe(true);
        expect(out1.gcode).toContain('G18 G21 G40 G80 G99');
        expect(out1.gcode).toContain('T0101 ');
        expect(out1.gcode).toContain('G50 S4500\nG96 S150.0 M03');
        expect(out1.gcode).toContain('G53 G00 X0.0000 Z0.0000');
        expect(out1.gcode).toContain('G32 ');
        expect(out1.gcode.endsWith('M30\n%\n')).toBe(true);
      } else if (dialect === 'fanuc-lathe') {
        expect(out1.fileExtension).toBe('.nc');
        expect(out1.gcode.startsWith('%\nO0042\n')).toBe(true);
        expect(out1.gcode).toContain('G18 G21 G40 G80 G99');
        expect(out1.gcode).toContain('G28 U0.0000 W0.0000');
        expect(out1.gcode).toContain('G32 ');
        expect(out1.gcode.endsWith('M30\n%\n')).toBe(true);
      } else {
        expect(out1.fileExtension).toBe('.ngc');
        expect(out1.gcode.startsWith('(')).toBe(true);
        expect(out1.gcode).toContain('G7 G18 G21 G40 G80 G90 G95');
        expect(out1.gcode).toContain('T01 M06 G43');
        expect(out1.gcode).toContain('G96 D4500 S150.0 M03');
        expect(out1.gcode).toContain('G33 ');
        expect(out1.gcode).toContain('G53 G00 X0.0000 Z0.0000');
        expect(out1.gcode.endsWith('M30\n')).toBe(true);
      }

      const bpMm = verifyTurningBackPlot(out1.gcode, prog, {
        dialect,
        expectedUnits: 'mm',
        expectedCoordinateMode: 'diameter',
      });
      expect(bpMm.passed, `${dialect} mm failures: ${bpMm.failures.join('; ')}`).toBe(true);
      expect(bpMm.parsedUnits).toBe('mm');
      expect(bpMm.parsedCoordinateMode).toBe('diameter');
      expect(bpMm.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bpMm.maxArcRadiusErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bpMm.gougeCount).toBe(0);
      expect(bpMm.maxGougeMm).toBe(0);
      expect(bpMm.partingLengthValid).toBe(true);
      expect(bpMm.partingLengthErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bpMm.arcCount).toBeGreaterThanOrEqual(2);
      expect(bpMm.threadBlockCount).toBeGreaterThanOrEqual(6);
      expect(bpMm.threadPitchErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bpMm.threadRootErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bpMm.minObservedZMm).toBeCloseTo(-32.0, 4);
      expect(Object.values(bpMm.safety).every(Boolean)).toBe(true);

      // Exact inch (25.4) parity + radius mode (G8) + line numbers + canned G76 threading
      const outIn = postProcessTurningProgram(prog, {
        dialect,
        units: 'in',
        coordinateMode: 'radius',
        lineNumbers: true,
        emitCannedThreadCycle: true,
      });
      expect(outIn.gcode).toContain('G20');
      expect(outIn.gcode).toContain('N10 ');
      expect(outIn.gcode).toContain('N20 ');
      // 150 m/min * 3.28084 = 492.1 SFM
      expect(outIn.gcode).toContain('S492.1 M03');
      if (dialect === 'haas-lathe') {
        expect(outIn.gcode).toMatch(/G76 X\d+\.\d{6} Z-0\.374016 K\d+\.\d{6} D\d+\.\d{6} A60 F0\.059055/);
      } else if (dialect === 'fanuc-lathe') {
        // Fanuc G20 inch mode: P020060 (exact 2 spring passes), R0.0008 (0.02 mm / 25.4), P/Q in 0.0001 in increments!
        expect(outIn.gcode).toMatch(/G76 P020060 Q\d+ R0\.0008/);
        expect(outIn.gcode).toMatch(/G76 X\d+\.\d{6} Z-0\.374016 P362 Q\d+ F0\.059055/);
      } else {
        expect(outIn.gcode).toContain('G8 G18 G20 G40 G80 G90 G95');
        expect(outIn.gcode).toMatch(/G76 P0\.059055 Z-0\.374016 I-\d+\.\d{6} J\d+\.\d{6} R2\.0 K\d+\.\d{6} H2/);
      }
      const bpIn = verifyTurningBackPlot(outIn.gcode, prog, {
        dialect,
        expectedUnits: 'in',
        expectedCoordinateMode: 'radius',
      });
      expect(bpIn.passed, `${dialect} in/radius/G76 failures: ${bpIn.failures.join('; ')}`).toBe(true);
      expect(bpIn.parsedUnits).toBe('in');
      expect(bpIn.parsedCoordinateMode).toBe('radius');
      expect(bpIn.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bpIn.threadRootErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bpIn.maxArcRadiusErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bpIn.gougeCount).toBe(0);

      // Canned G76 in mm across ALL 3 dialects (zero backplot bypasses!)
      const outMmG76 = postProcessTurningProgram(prog, {
        dialect,
        units: 'mm',
        coordinateMode: 'diameter',
        emitCannedThreadCycle: true,
      });
      if (dialect === 'fanuc-lathe') {
        expect(outMmG76.gcode).toMatch(/G76 P020060 Q\d+ R0\.0200/);
        expect(outMmG76.gcode).toMatch(/G76 X\d+\.\d{4} Z-9\.5000 P920 Q\d+ F1\.5000/);
      } else if (dialect === 'linuxcnc-lathe') {
        // Drive line clearR=11.0 (X22.0000), majorR=10.0 => I = -1.0000, K = 0.9202 => 11.0 - 1.0 - 0.9202 = 9.0798 === minorR!
        expect(outMmG76.gcode).toContain('G00 X22.0000 Z1.7500\nG76 P1.5000 Z-9.5000 I-1.0000 ');
        expect(outMmG76.gcode).toMatch(/H2\n/);
      }
      const bpMmG76 = verifyTurningBackPlot(outMmG76.gcode, prog, {
        dialect,
        expectedUnits: 'mm',
        expectedCoordinateMode: 'diameter',
      });
      expect(bpMmG76.passed, `${dialect} mm/G76 failures: ${bpMmG76.failures.join('; ')}`).toBe(true);
      expect(bpMmG76.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bpMmG76.threadRootErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bpMmG76.gougeCount).toBe(0);
    }

    // Horology Swiss arbor passes <= 1e-4 mm across all 3 dialects
    const swiss = makeHorologySwissProgram();
    expect(swiss.swissZoneCount).toBeGreaterThanOrEqual(2);
    for (const dialect of TURNING_DIALECT_ORDER) {
      const posted = postProcessTurningProgram(swiss, { dialect, units: 'mm', coordinateMode: 'diameter' });
      const bp = verifyTurningBackPlot(posted.gcode, swiss, {
        dialect,
        expectedUnits: 'mm',
        expectedCoordinateMode: 'diameter',
      });
      expect(bp.passed, `Swiss ${dialect} failures: ${bp.failures.join('; ')}`).toBe(true);
      expect(bp.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bp.gougeCount).toBe(0);
      expect(bp.partingLengthValid).toBe(true);
    }
  });

  it('exercises mist coolant, spindle-off, UTF-8 comments, missing tool-change warning, and invalid post inputs', () => {
    const base = makeFullMachiningProgram();
    const customProg: TurningProgram = {
      ...base,
      id: 'UTF8-Ø20-µm-🔧',
      operations: [
        {
          ...base.operations[0]!,
          moves: [
            { kind: 'comment', text: 'Mist (coolant) Ø20 µm — 🔧' },
            { kind: 'spindle-css', surfaceSpeedMPerMin: 100, maxRpmClamp: 3000 },
            { kind: 'coolant', coolant: 'mist' },
            { kind: 'rapid', rMm: 18, zMm: 2 },
            { kind: 'linear', rMm: 0, zMm: 0, feedMmPerRev: 0.1 },
            { kind: 'spindle-off' },
          ],
        },
      ],
    };
    const posted = postProcessTurningProgram(customProg, { dialect: 'haas-lathe' });
    expect(posted.gcode).toContain('M07');
    expect(posted.gcode).toContain('M05');
    expect(posted.byteLength).toBe(Buffer.byteLength(posted.gcode, 'utf8'));
    expect(posted.warnings.some((w) => w.includes('tool-change'))).toBe(true);

    // Reject unsupported dialect, invalid programNumber, invalid CSS/RPM moves
    expect(() => postProcessTurningProgram(base, { dialect: 'unknown-lathe' as 'haas-lathe' })).toThrow(CamValidationError);
    expect(() => postProcessTurningProgram(base, { dialect: 'haas-lathe', programNumber: 0 })).toThrow(CamValidationError);
    expect(() => postProcessTurningProgram(base, { dialect: 'haas-lathe', programNumber: 10000 })).toThrow(CamValidationError);
    const badCssProg: TurningProgram = {
      ...base,
      operations: [
        { ...base.operations[0]!, moves: [{ kind: 'spindle-css', surfaceSpeedMPerMin: 0, maxRpmClamp: 0 }] },
      ],
    };
    expect(() => postProcessTurningProgram(badCssProg, { dialect: 'haas-lathe' })).toThrow(CamValidationError);
    const badRpmProg: TurningProgram = {
      ...base,
      operations: [{ ...base.operations[0]!, moves: [{ kind: 'spindle-rpm', rpm: 0 }] }],
    };
    expect(() => postProcessTurningProgram(badRpmProg, { dialect: 'haas-lathe' })).toThrow(CamValidationError);
  });
});

describe('H14-T4A Adversarial Negative-Control Traps (ALL 7 Lathe Safety & Metrology Traps MUST FAIL Loudly)', () => {
  it('Trap 1: Radius-mode (X = R) injection into a diameter-mode program FAILS back-plot loudly', () => {
    const prog = makeFullMachiningProgram();
    const radiusPost = postProcessTurningProgram(prog, {
      dialect: 'haas-lathe',
      units: 'mm',
      coordinateMode: 'radius',
    });
    const report = verifyTurningBackPlot(radiusPost.gcode, prog, {
      dialect: 'haas-lathe',
      expectedUnits: 'mm',
      expectedCoordinateMode: 'diameter',
    });
    expect(report.passed).toBe(false);
    expect(report.maxTipErrorMm).toBeGreaterThan(5.0);
    expect(report.gougeCount).toBeGreaterThan(0);
    expect(report.failures.some((f) => f.includes('Max FK tip error'))).toBe(true);
  });

  it('Trap 2: Missing or out-of-range G50 S<max> before G96 (Haas/Fanuc) and missing/over-limit D<max> on G96 (LinuxCNC) FAIL', () => {
    const prog = makeFullMachiningProgram();

    const haasPost = postProcessTurningProgram(prog, { dialect: 'haas-lathe' });
    const haasNoG50 = haasPost.gcode
      .split('\n')
      .filter((line) => !line.startsWith('G50 '))
      .join('\n');
    const haasReport = verifyTurningBackPlot(haasNoG50, prog, { dialect: 'haas-lathe' });
    expect(haasReport.passed).toBe(false);
    expect(haasReport.safety.hasG50SpindleClampBeforeCss).toBe(false);

    // G50 S exceeds maxAllowedRpm
    const haasOverClamp = verifyTurningBackPlot(haasPost.gcode, prog, {
      dialect: 'haas-lathe',
      maxAllowedRpm: 2000,
    });
    expect(haasOverClamp.passed).toBe(false);
    expect(haasOverClamp.safety.hasG50SpindleClampBeforeCss).toBe(false);

    // LinuxCNC: missing D clamp and over-limit D clamp
    const linuxPost = postProcessTurningProgram(prog, { dialect: 'linuxcnc-lathe' });
    const linuxNoD = linuxPost.gcode.replace(/G96 D\d+\s+/g, 'G96 ');
    const linuxReport = verifyTurningBackPlot(linuxNoD, prog, { dialect: 'linuxcnc-lathe' });
    expect(linuxReport.passed).toBe(false);
    expect(linuxReport.safety.hasG50SpindleClampBeforeCss).toBe(false);

    const linuxOverD = verifyTurningBackPlot(linuxPost.gcode, prog, {
      dialect: 'linuxcnc-lathe',
      maxAllowedRpm: 2000,
    });
    expect(linuxOverD.passed).toBe(false);
    expect(linuxOverD.safety.hasG50SpindleClampBeforeCss).toBe(false);
  });

  it('Trap 3: Injecting G96 CSS into threading (G32/G33/G76) and wrong/missing thread pitch FAIL back-plot', () => {
    const prog = makeFullMachiningProgram();
    for (const dialect of TURNING_DIALECT_ORDER) {
      const posted = postProcessTurningProgram(prog, { dialect });
      const badThread = posted.gcode.replace(/G97 S\d+ M03/g, 'G96 S120.0 M03');
      const report = verifyTurningBackPlot(badThread, prog, { dialect });
      expect(report.passed).toBe(false);
      expect(report.safety.hasFixedRpmDuringThreading).toBe(false);
    }

    const postedG76 = postProcessTurningProgram(prog, { dialect: 'haas-lathe', emitCannedThreadCycle: true });
    const badG76 = postedG76.gcode.replace(/G97 S\d+ M03/g, 'G96 S120.0 M03');
    const g76Report = verifyTurningBackPlot(badG76, prog, { dialect: 'haas-lathe' });
    expect(g76Report.passed).toBe(false);
    expect(g76Report.safety.hasFixedRpmDuringThreading).toBe(false);

    // Tamper thread pitch F1.5000 -> F1.7500
    const haasPost = postProcessTurningProgram(prog, { dialect: 'haas-lathe' });
    const badPitch = haasPost.gcode.replace('F1.5000', 'F1.7500');
    const pitchReport = verifyTurningBackPlot(badPitch, prog, { dialect: 'haas-lathe' });
    expect(pitchReport.passed).toBe(false);
    expect(pitchReport.threadPitchErrorMm).toBeCloseTo(0.25, 4);

    // Strip pitch word from G32
    const noPitch = haasPost.gcode.replace(' F1.5000', '');
    const noPitchReport = verifyTurningBackPlot(noPitch, prog, { dialect: 'haas-lathe' });
    expect(noPitchReport.passed).toBe(false);
    expect(noPitchReport.threadPitchErrorMm).toBeGreaterThanOrEqual(1.0);
  });

  it('Trap 4: Tampering OD finish X inward by 0.05 mm AND ID bore outward by 0.05 mm detect gougeCount >= 1 and FAIL', () => {
    const prog = makeFullMachiningProgram();
    const posted = postProcessTurningProgram(prog, { dialect: 'haas-lathe' });

    // OD cylinder finish tamper inward by 0.05 mm diameter (0.025 mm radial)
    const tamperedOd = posted.gcode.replace('G01 X20.0000 Z-13.4000', 'G01 X19.9500 Z-13.4000');
    expect(tamperedOd).not.toBe(posted.gcode);
    const odReport = verifyTurningBackPlot(tamperedOd, prog, { dialect: 'haas-lathe' });
    expect(odReport.passed).toBe(false);
    expect(odReport.gougeCount).toBeGreaterThanOrEqual(1);
    expect(odReport.maxGougeMm).toBeGreaterThanOrEqual(0.02);

    // ID bore finish tamper outward by 0.10 mm diameter (X12.0000 -> X12.1000 gouges bore wall!)
    const tamperedId = posted.gcode.replace('G01 X12.0000 Z-30.2000', 'G01 X12.1000 Z-30.2000');
    expect(tamperedId).not.toBe(posted.gcode);
    const idReport = verifyTurningBackPlot(tamperedId, prog, { dialect: 'haas-lathe' });
    expect(idReport.passed).toBe(false);
    expect(idReport.gougeCount).toBeGreaterThanOrEqual(1);
    expect(idReport.maxGougeMm).toBeGreaterThanOrEqual(0.04);
  });

  it('Trap 5: Uncompensated parting bladeWidthMm (left chuck-side edge default) and missing parting moves FAIL (while right edge datum passes)', () => {
    const prog = makeFullMachiningProgram();
    const posted = postProcessTurningProgram(prog, { dialect: 'haas-lathe' });
    // Default 'left' datum cuts at Z-32.0000 (zBack=-30 - bladeW=2); tamper parting Z to -30.0000 (uncompensated -> part cut short!)
    const uncompensated = posted.gcode.replaceAll('Z-32.0000', 'Z-30.0000');
    expect(uncompensated).not.toBe(posted.gcode);
    const report = verifyTurningBackPlot(uncompensated, prog, {
      dialect: 'haas-lathe',
      partingBladeDatumEdge: 'left',
    });
    expect(report.passed).toBe(false);
    expect(report.partingLengthValid).toBe(false);
    expect(report.partingLengthErrorMm).toBeCloseTo(2.0, 4);

    // With 'right' (part-side edge zeroed) check against unshifted Z-30.0000 code, parting length error is 0
    const rightReport = verifyTurningBackPlot(uncompensated, prog, {
      dialect: 'haas-lathe',
      partingBladeDatumEdge: 'right',
    });
    expect(rightReport.partingLengthValid).toBe(true);
    expect(rightReport.partingLengthErrorMm).toBeLessThanOrEqual(1e-4);

    // Drop parting plunge moves -> missing parting plunge failure + motion count mismatch
    const partIdx = posted.gcode.indexOf('T0505');
    const truncated = `${posted.gcode.slice(0, partIdx)}M05\nG53 G00 X0.0000 Z0.0000\nM30\n%\n`;
    const truncReport = verifyTurningBackPlot(truncated, prog, { dialect: 'haas-lathe' });
    expect(truncReport.passed).toBe(false);
    expect(truncReport.partingLengthValid).toBe(false);
    expect(truncReport.failures.some((f) => f.includes('Motion count mismatch'))).toBe(true);
  });

  it('Trap 6: Wrong G18 I/K arc sign, missing I/K, and G02/G03 flip FAIL back-plot', () => {
    const prog = makeFullMachiningProgram();
    const posted = postProcessTurningProgram(prog, { dialect: 'haas-lathe' });

    const flippedI = posted.gcode.replace(/(G02 [^\n]*?I)([+-]?\d+\.\d+)/, (_m, pfx: string, val: string) => {
      return `${pfx}${(-Number(val)).toFixed(4)}`;
    });
    expect(flippedI).not.toBe(posted.gcode);
    const reportI = verifyTurningBackPlot(flippedI, prog, { dialect: 'haas-lathe' });
    expect(reportI.passed).toBe(false);
    expect(reportI.maxArcRadiusErrorMm).toBeGreaterThan(0.5);

    const flippedDir = posted.gcode.replace('G02 ', 'G03 ');
    const reportDir = verifyTurningBackPlot(flippedDir, prog, { dialect: 'haas-lathe' });
    expect(reportDir.passed).toBe(false);
    expect(reportDir.maxArcRadiusErrorMm).toBeGreaterThan(0.5);

    // Strip I/K from G02 arc
    const missingIK = posted.gcode.replace(/(G02 X[\d.-]+ Z[\d.-]+) I[\d.-]+ K[\d.-]+/, '$1');
    expect(missingIK).not.toBe(posted.gcode);
    const reportNoIK = verifyTurningBackPlot(missingIK, prog, { dialect: 'haas-lathe' });
    expect(reportNoIK.passed).toBe(false);
    expect(reportNoIK.maxArcRadiusErrorMm).toBeGreaterThan(100);
  });

  it('Trap 7: Chuck/collet jaw overtravel (Z < chuckClearanceZMm) and missing safety blocks FAIL (while semicolon comments & M02 parse cleanly)', () => {
    const prog = makeFullMachiningProgram();
    const posted = postProcessTurningProgram(prog, { dialect: 'haas-lathe' });

    const chuckCrash = posted.gcode.replace('Z-32.0000', 'Z-45.0000');
    const crashReport = verifyTurningBackPlot(chuckCrash, prog, { dialect: 'haas-lathe' });
    expect(crashReport.passed).toBe(false);
    expect(crashReport.safety.hasZeroChuckJawCollisions).toBe(false);
    expect(crashReport.minObservedZMm).toBeLessThan(-40);

    const noG18 = posted.gcode.replace('G18 ', '');
    const noG18Report = verifyTurningBackPlot(noG18, prog, { dialect: 'haas-lathe' });
    expect(noG18Report.passed).toBe(false);
    expect(noG18Report.safety.hasG18PlaneAndSafeStartup).toBe(false);

    const noM30 = posted.gcode.replace('M30\n', '');
    const noM30Report = verifyTurningBackPlot(noM30, prog, { dialect: 'haas-lathe' });
    expect(noM30Report.passed).toBe(false);
    expect(noM30Report.safety.hasCleanProgramEndAndRetract).toBe(false);

    const linuxPost = postProcessTurningProgram(prog, { dialect: 'linuxcnc-lathe' });
    const linuxNoG7 = linuxPost.gcode.replace('\nG7 G18', '\nG18');
    expect(linuxNoG7).not.toBe(linuxPost.gcode);
    const linuxNoG7Report = verifyTurningBackPlot(linuxNoG7, prog, { dialect: 'linuxcnc-lathe' });
    expect(linuxNoG7Report.passed).toBe(false);
    expect(linuxNoG7Report.safety.hasExplicitUnitAndDiaRadMode).toBe(false);

    // Semicolon comments & M02 program end parse cleanly
    const semiAndM02 = `; leading comment\n${posted.gcode.replace('M30\n', 'M02 ; end\n')}`;
    const okReport = verifyTurningBackPlot(semiAndM02, prog, { dialect: 'haas-lathe' });
    expect(okReport.passed).toBe(true);
    expect(okReport.safety.hasCleanProgramEndAndRetract).toBe(true);
  });

  it('verifies deep OD/ID line, taper, convex-arc, concave-arc, and zero-nose-radius gouge penetration depths in back-plot', () => {
    // Profile with taper + convex arc + concave arc + ID bore
    const profile: TurningProfile2D = {
      odSegments: [
        { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: 8, z1Mm: 0 },
        {
          kind: 'arc',
          r0Mm: 8,
          z0Mm: 0,
          r1Mm: 10,
          z1Mm: -2,
          centerRMm: 8,
          centerZMm: -2,
          radiusMm: 2,
          cwInXZ: false,
        },
        { kind: 'line', r0Mm: 10, z0Mm: -2, r1Mm: 11, z1Mm: -8 },
        {
          kind: 'arc',
          r0Mm: 11,
          z0Mm: -8,
          r1Mm: 13,
          z1Mm: -10,
          centerRMm: 13,
          centerZMm: -8,
          radiusMm: 2,
          cwInXZ: true,
        },
        { kind: 'line', r0Mm: 13, z0Mm: -10, r1Mm: 15, z1Mm: -10 },
        { kind: 'line', r0Mm: 15, z0Mm: -10, r1Mm: 15, z1Mm: -20 },
      ],
      idSegments: [{ kind: 'line', r0Mm: 6, z0Mm: 0, r1Mm: 6, z1Mm: -20 }],
      zFrontMm: 0,
      zBackMm: -20,
      maxOdMm: 30,
      minIdMm: 12,
    };
    const stock = {
      stockOdMm: 34,
      stockIdMm: 10,
      stockLengthMm: 50,
      frontFaceAllowanceMm: 0.2,
      chuckClearanceZMm: -30,
      machineStyle: 'conventional-chuck' as const,
      materialId: 'al-6061-t6' as const,
      sourceTag: 'reference-default' as const,
    };

    // 1. Sharp-tip (noseRadiusMm = 0) finish program: passes cleanly, then deep gouge on OD taper & ID bore detected accurately
    const sharpOd = { ...findTurningToolPreset('turn-od-cnmg-r04')!, noseRadiusMm: 0 };
    const sharpId = { ...findTurningToolPreset('turn-id-bore-8mm')!, noseRadiusMm: 0 };
    const sharpProg = generateTurningProgram({
      id: 'SHARP-GOUGE',
      precisionProfile: 'machining',
      stock,
      profile,
      odTool: sharpOd,
      idTool: sharpId,
      includeFacing: false,
      includeOdRough: false,
      includeOdFinish: true,
      includeIdBore: true,
    });
    const sharpPost = postProcessTurningProgram(sharpProg, { dialect: 'haas-lathe' });
    const cleanBp = verifyTurningBackPlot(sharpPost.gcode, sharpProg, { dialect: 'haas-lathe' });
    expect(cleanBp.passed, cleanBp.failures.join('; ')).toBe(true);
    expect(cleanBp.gougeCount).toBe(0);

    // Tamper OD taper end X22.0000 Z-8.0000 -> X21.0000 Z-8.0000 (0.5 mm radial gouge into taper!)
    const odTaperGouge = sharpPost.gcode.replace('G01 X22.0000 Z-8.0000', 'G01 X21.0000 Z-8.0000');
    expect(odTaperGouge).not.toBe(sharpPost.gcode);
    const odTaperBp = verifyTurningBackPlot(odTaperGouge, sharpProg, { dialect: 'haas-lathe' });
    expect(odTaperBp.passed).toBe(false);
    expect(odTaperBp.gougeCount).toBeGreaterThanOrEqual(1);
    expect(odTaperBp.maxGougeMm).toBeGreaterThan(0.4);

    // Tamper ID finish X12.0000 Z-20.0000 -> X13.0000 Z-20.0000 (0.5 mm radial gouge into bore wall!)
    const idSharpGouge = sharpPost.gcode.replace('G01 X12.0000 Z-20.0000', 'G01 X13.0000 Z-20.0000');
    expect(idSharpGouge).not.toBe(sharpPost.gcode);
    const idSharpBp = verifyTurningBackPlot(idSharpGouge, sharpProg, { dialect: 'haas-lathe' });
    expect(idSharpBp.passed).toBe(false);
    expect(idSharpBp.gougeCount).toBeGreaterThanOrEqual(1);
    expect(idSharpBp.maxGougeMm).toBeCloseTo((11 / 12) * 0.5, 4);

    // 2. TNR (noseRadiusMm = 0.4) G1-tangent convex & concave arc gouge + G03 sign flip
    const tangentArcProfile: TurningProfile2D = {
      odSegments: [
        { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: 8, z1Mm: 0 },
        {
          kind: 'arc',
          r0Mm: 8,
          z0Mm: 0,
          r1Mm: 10,
          z1Mm: -2,
          centerRMm: 8,
          centerZMm: -2,
          radiusMm: 2,
          cwInXZ: false,
        },
        { kind: 'line', r0Mm: 10, z0Mm: -2, r1Mm: 10, z1Mm: -8 },
        {
          kind: 'arc',
          r0Mm: 10,
          z0Mm: -8,
          r1Mm: 12,
          z1Mm: -10,
          centerRMm: 12,
          centerZMm: -8,
          radiusMm: 2,
          cwInXZ: true,
        },
        { kind: 'line', r0Mm: 12, z0Mm: -10, r1Mm: 15, z1Mm: -10 },
        { kind: 'line', r0Mm: 15, z0Mm: -10, r1Mm: 15, z1Mm: -20 },
      ],
      idSegments: [],
      zFrontMm: 0,
      zBackMm: -20,
      maxOdMm: 30,
      minIdMm: 0,
    };
    const tnrProg = generateTurningProgram({
      id: 'TNR-ARC-GOUGE',
      precisionProfile: 'machining',
      stock,
      profile: tangentArcProfile,
      odTool: findTurningToolPreset('turn-od-cnmg-r04')!,
      includeFacing: false,
      includeOdRough: false,
      includeOdFinish: true,
    });
    const tnrPost = postProcessTurningProgram(tnrProg, { dialect: 'haas-lathe' });
    const tnrCleanBp = verifyTurningBackPlot(tnrPost.gcode, tnrProg, { dialect: 'haas-lathe' });
    expect(tnrCleanBp.passed, tnrCleanBp.failures.join('; ')).toBe(true);

    // Flip K sign on G03 convex arc -> caught by arc closure + midpoint + gouge verifier!
    const flipG03K = tnrPost.gcode.replace(/(G03 [^\n]*?K)([+-]?\d+\.\d+)/, (_m, pfx: string, val: string) => {
      return `${pfx}${(-Number(val)).toFixed(4)}`;
    });
    expect(flipG03K).not.toBe(tnrPost.gcode);
    const flipG03Bp = verifyTurningBackPlot(flipG03K, tnrProg, { dialect: 'haas-lathe' });
    expect(flipG03Bp.passed).toBe(false);
    expect(flipG03Bp.maxArcRadiusErrorMm).toBeGreaterThan(0.5);

    // Deep OD cylinder gouge (nose center strictly inside solid: X30.0000 -> X28.0000 = 1.0 mm radial gouge at end!)
    const deepGouge = tnrPost.gcode.replace('G01 X30.0000 Z-20.4000', 'G01 X28.0000 Z-20.4000');
    expect(deepGouge).not.toBe(tnrPost.gcode);
    const deepBp = verifyTurningBackPlot(deepGouge, tnrProg, { dialect: 'haas-lathe' });
    expect(deepBp.passed).toBe(false);
    expect(deepBp.gougeCount).toBeGreaterThanOrEqual(1);
    expect(deepBp.maxGougeMm).toBeCloseTo(11 / 12, 4);

    // Sharp-tip gouge right into convex arc (Z=-1) & concave arc (Z=-9) + zero G50/G96 clamp & thread root tamper
    const sharpArcGouge = sharpPost.gcode.replace('G03 X20.0000 Z-2.0000 I0.0000 K-2.0000', 'G01 X18.0000 Z-2.0000');
    expect(sharpArcGouge).not.toBe(sharpPost.gcode);
    const sharpArcBp = verifyTurningBackPlot(sharpArcGouge, sharpProg, { dialect: 'haas-lathe' });
    expect(sharpArcBp.passed).toBe(false);
    expect(sharpArcBp.gougeCount).toBeGreaterThanOrEqual(1);

    const sharpConcaveGouge = sharpPost.gcode.replace('G02 X26.0000 Z-10.0000 I2.0000 K0.0000', 'G01 X22.0000 Z-10.0000');
    expect(sharpConcaveGouge).not.toBe(sharpPost.gcode);
    const sharpConcaveBp = verifyTurningBackPlot(sharpConcaveGouge, sharpProg, { dialect: 'haas-lathe' });
    expect(sharpConcaveBp.passed).toBe(false);
    expect(sharpConcaveBp.gougeCount).toBeGreaterThanOrEqual(1);

    // G50 S0 and G96 D0 clamps fail loudly
    const g50Zero = tnrPost.gcode.replace('G50 S4500', 'G50 S0');
    expect(verifyTurningBackPlot(g50Zero, tnrProg, { dialect: 'haas-lathe' }).safety.hasG50SpindleClampBeforeCss).toBe(false);
    const linuxTnr = postProcessTurningProgram(tnrProg, { dialect: 'linuxcnc-lathe' });
    const g96Zero = linuxTnr.gcode.replace('G96 D4500', 'G96 D0');
    expect(verifyTurningBackPlot(g96Zero, tnrProg, { dialect: 'linuxcnc-lathe' }).safety.hasG50SpindleClampBeforeCss).toBe(false);

    // Thread root diameter tamper on G32 fails threadRootErrorMm check
    const full = makeFullMachiningProgram();
    const fullPost = postProcessTurningProgram(full, { dialect: 'haas-lathe' });
    const badRoot = fullPost.gcode.replace(/(G32 X)(\d+\.\d+)/, (_m, pfx: string, val: string) => {
      return `${pfx}${(Number(val) - 0.5).toFixed(4)}`;
    });
    const badRootBp = verifyTurningBackPlot(badRoot, full, { dialect: 'haas-lathe' });
    expect(badRootBp.passed).toBe(false);
    expect(badRootBp.threadRootErrorMm).toBeCloseTo(0.25, 3);
  });

  it('C1 & C3 Regressions: catches corrupted Fanuc inch G76 P, corrupted LinuxCNC G76 I/K/H & pre-G76 OD crash, and verifies 0-gouge stepped ID bore', () => {
    const prog = makeFullMachiningProgram();

    // C1-a: Corrupted Fanuc G20 inch P depth (e.g., 2.54x unscaled mm integer P920 instead of 0.0001 in P362) FAILS!
    const fanucIn = postProcessTurningProgram(prog, {
      dialect: 'fanuc-lathe',
      units: 'in',
      coordinateMode: 'diameter',
      emitCannedThreadCycle: true,
    });
    const fanucBadInchP = fanucIn.gcode.replace('P362 ', 'P920 ');
    expect(fanucBadInchP).not.toBe(fanucIn.gcode);
    const fanucBadBp = verifyTurningBackPlot(fanucBadInchP, prog, {
      dialect: 'fanuc-lathe',
      expectedUnits: 'in',
      expectedCoordinateMode: 'diameter',
    });
    expect(fanucBadBp.passed).toBe(false);
    expect(fanucBadBp.failures.some((f) => f.includes('G76 thread depth'))).toBe(true);

    // C1-b: Corrupted LinuxCNC G76 I peak offset (e.g. -0.9202 instead of -1.0000) FAILS root parity!
    const linuxMm = postProcessTurningProgram(prog, {
      dialect: 'linuxcnc-lathe',
      units: 'mm',
      coordinateMode: 'diameter',
      emitCannedThreadCycle: true,
    });
    const linuxBadI = linuxMm.gcode.replace('I-1.0000 ', 'I-2.0000 ');
    expect(linuxBadI).not.toBe(linuxMm.gcode);
    const linuxBadIBp = verifyTurningBackPlot(linuxBadI, prog, {
      dialect: 'linuxcnc-lathe',
      expectedUnits: 'mm',
      expectedCoordinateMode: 'diameter',
    });
    expect(linuxBadIBp.passed).toBe(false);
    expect(linuxBadIBp.threadRootErrorMm).toBeCloseTo(1.0, 3);

    // C1-c: Corrupted LinuxCNC G76 spring pass count (H3 vs H2) FAILS!
    const linuxBadH = linuxMm.gcode.replace(' H2\n', ' H3\n');
    expect(linuxBadH).not.toBe(linuxMm.gcode);
    const linuxBadHBp = verifyTurningBackPlot(linuxBadH, prog, {
      dialect: 'linuxcnc-lathe',
      expectedUnits: 'mm',
      expectedCoordinateMode: 'diameter',
    });
    expect(linuxBadHBp.passed).toBe(false);
    expect(linuxBadHBp.failures.some((f) => f.includes('G76 spring pass count'))).toBe(true);

    // C1-d: Pre-G76 rapid inside thread majorRadiusMm (X19.5 < majorDia 20.0) FAILS!
    const linuxCrashDrive = linuxMm.gcode.replace('G00 X22.0000 Z1.7500\nG76', 'G00 X19.5000 Z1.7500\nG76');
    expect(linuxCrashDrive).not.toBe(linuxMm.gcode);
    const linuxCrashBp = verifyTurningBackPlot(linuxCrashDrive, prog, {
      dialect: 'linuxcnc-lathe',
      expectedUnits: 'mm',
      expectedCoordinateMode: 'diameter',
    });
    expect(linuxCrashBp.passed).toBe(false);
    expect(linuxCrashBp.failures.some((f) => f.includes('Pre-G76 drive-line radius'))).toBe(true);

    // C3: Monotone stepped ID bore (Ø16 -> Ø12 from Ø10 pilot) passes rough + finish across ALL 3 dialects with 0 gouges!
    const steppedBoreProfile: TurningProfile2D = {
      odSegments: [
        { kind: 'line', r0Mm: 15, z0Mm: 0, r1Mm: 15, z1Mm: -25 },
      ],
      idSegments: [
        { kind: 'line', r0Mm: 8, z0Mm: 0, r1Mm: 8, z1Mm: -12 },
        { kind: 'line', r0Mm: 8, z0Mm: -12, r1Mm: 6, z1Mm: -12 },
        { kind: 'line', r0Mm: 6, z0Mm: -12, r1Mm: 6, z1Mm: -25 },
      ],
      zFrontMm: 0,
      zBackMm: -25,
      maxOdMm: 30,
      minIdMm: 12,
    };
    const steppedBoreProg = generateTurningProgram({
      id: 'C3-STEPPED-ID-BORE',
      precisionProfile: 'machining',
      stock: {
        stockOdMm: 34,
        stockIdMm: 10,
        stockLengthMm: 50,
        frontFaceAllowanceMm: 0.2,
        chuckClearanceZMm: -35,
        machineStyle: 'conventional-chuck',
        materialId: 'al-6061-t6',
        sourceTag: 'reference-default',
      },
      profile: steppedBoreProfile,
      odTool: findTurningToolPreset('turn-od-cnmg-r04')!,
      idTool: findTurningToolPreset('turn-id-bore-8mm')!,
      includeFacing: false,
      includeOdRough: false,
      includeOdFinish: false,
      includeIdBore: true,
    });
    for (const dialect of TURNING_DIALECT_ORDER) {
      const posted = postProcessTurningProgram(steppedBoreProg, { dialect, units: 'mm', coordinateMode: 'diameter' });
      const bp = verifyTurningBackPlot(posted.gcode, steppedBoreProg, {
        dialect,
        expectedUnits: 'mm',
        expectedCoordinateMode: 'diameter',
      });
      expect(bp.passed, `C3 stepped ID bore ${dialect}: ${bp.failures.join('; ')}`).toBe(true);
      expect(bp.gougeCount).toBe(0);
      expect(bp.maxGougeMm).toBe(0);
      expect(bp.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
    }
  });
});
