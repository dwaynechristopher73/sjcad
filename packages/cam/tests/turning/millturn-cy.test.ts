import { describe, expect, it } from 'vitest';
import { CamValidationError } from '../../src/library/tool-library.js';
import type { TurningStockSpec } from '../../src/turning/turning-schema.js';
import {
  findLiveToolPreset,
  LIVE_TOOL_PRESETS,
  MILLTURN_MACHINE_PRESETS,
  validateLiveTool,
  validateMillTurnMachine,
  validateMillTurnProgram,
  type LiveToolSpec,
  type MillTurnMachineCapabilities,
} from '../../src/turning/millturn-schema.js';
import {
  computePolarInterpolationPoint,
  computePolarMinSafeRadiusMm,
  computePolygonAcrossFlatsVertices,
  computeSwissSubSpindleTransferKinematics,
  generateAxialBoltCircleOp,
  generateCPolarPolygonOp,
  generateMillTurnProgram,
  generateRadialCrossDrillOp,
  generateSwissSubSpindleTransferOp,
  generateYAxisSlotOp,
  mapMainZToSubSpindleZ,
} from '../../src/turning/millturn-cy.js';

const INDUSTRIAL_STOCK: TurningStockSpec = {
  stockOdMm: 25.0,
  stockLengthMm: 80.0,
  frontFaceAllowanceMm: 0.2,
  chuckClearanceZMm: -55.0,
  machineStyle: 'conventional-chuck',
  materialId: 'al-6061-t6',
  sourceTag: 'reference-default',
};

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

function expectCamError(fn: () => unknown, code: string, field?: string): void {
  let caught: unknown;
  try {
    fn();
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeInstanceOf(CamValidationError);
  const camErr = caught as CamValidationError;
  expect(camErr.code).toBe(code);
  expect(camErr.message.length).toBeGreaterThan(3);
  if (field !== undefined) {
    expect(camErr.field).toBe(field);
  }
}

describe('H-07 Phase 2 Mill-Turn Schema, Presets & Validators (OR-08)', () => {
  it('tags all built-in machine & live tool presets as frozen reference-default with exact fields', () => {
    expect(Object.isFrozen(MILLTURN_MACHINE_PRESETS)).toBe(true);
    expect(Object.isFrozen(LIVE_TOOL_PRESETS)).toBe(true);

    const haas = MILLTURN_MACHINE_PRESETS['haas-st10y-millturn'];
    expect(haas.id).toBe('haas-st10y-millturn');
    expect(haas.name).toContain('Haas');
    expect(haas.dialect).toBe('haas-lathe');
    expect(haas.hasYAxis).toBe(true);
    expect(haas.yTravelHalfMm).toBe(50.8);
    expect(haas.hasSubSpindle).toBe(true);
    expect(haas.polarInterpolationMode).toBe('G112');

    const fanuc = MILLTURN_MACHINE_PRESETS['fanuc-0itf-swiss-sub'];
    expect(fanuc.id).toBe('fanuc-0itf-swiss-sub');
    expect(fanuc.name).toContain('Fanuc');
    expect(fanuc.dialect).toBe('fanuc-lathe');
    expect(fanuc.hasYAxis).toBe(true);
    expect(fanuc.yTravelHalfMm).toBe(25.0);
    expect(fanuc.hasSubSpindle).toBe(true);
    expect(fanuc.polarInterpolationMode).toBe('G12.1');

    const linux = MILLTURN_MACHINE_PRESETS['linuxcnc-cy-millturn'];
    expect(linux.id).toBe('linuxcnc-cy-millturn');
    expect(linux.name).toContain('LinuxCNC');
    expect(linux.dialect).toBe('linuxcnc-lathe');
    expect(linux.hasYAxis).toBe(true);
    expect(linux.yTravelHalfMm).toBe(40.0);
    expect(linux.hasSubSpindle).toBe(true);
    expect(linux.polarInterpolationMode).toBe('interpolated-xc');

    for (const preset of Object.values(MILLTURN_MACHINE_PRESETS)) {
      expect(preset.sourceTag).toBe('reference-default');
      expect(preset.hasCAxis).toBe(true);
      expect(preset.defaultCoordinateMode).toBe('diameter');
      expect(Object.isFrozen(preset)).toBe(true);
      validateMillTurnMachine(preset);
    }
    expect(LIVE_TOOL_PRESETS.length).toBe(7);
    for (const tool of LIVE_TOOL_PRESETS) {
      expect(tool.sourceTag).toBe('reference-default');
      expect(tool.name.length).toBeGreaterThan(5);
      expect(tool.id.length).toBeGreaterThan(5);
      expect(Object.isFrozen(tool)).toBe(true);
      validateLiveTool(tool);
      expect(findLiveToolPreset(tool.id)).toBe(tool);
    }
    expect(findLiveToolPreset('nonexistent-tool')).toBeUndefined();
  });

  it('validates live tool, machine capabilities & program invariants with exact boundaries & error codes', () => {
    const baseTool = findLiveToolPreset('live-em-6mm-axial')!;
    const haas = MILLTURN_MACHINE_PRESETS['haas-st10y-millturn'];

    // Valid inclusive boundaries
    validateLiveTool({ ...baseTool, toolNumber: 1, offsetRegister: 1, flutes: 1, minRpm: 6000, maxRpm: 6000 }, haas);
    validateLiveTool({ ...baseTool, toolNumber: 99, offsetRegister: 99 }, haas);

    expectCamError(() => validateLiveTool({ ...baseTool, toolNumber: 0 }), 'INVALID_TOOL_GEOMETRY', 'toolNumber');
    expectCamError(() => validateLiveTool({ ...baseTool, toolNumber: 100 }), 'INVALID_TOOL_GEOMETRY', 'toolNumber');
    expectCamError(() => validateLiveTool({ ...baseTool, toolNumber: 1.5 }), 'INVALID_TOOL_GEOMETRY', 'toolNumber');
    expectCamError(() => validateLiveTool({ ...baseTool, offsetRegister: 0 }), 'INVALID_TOOL_GEOMETRY', 'offsetRegister');
    expectCamError(() => validateLiveTool({ ...baseTool, offsetRegister: 100 }), 'INVALID_TOOL_GEOMETRY', 'offsetRegister');
    expectCamError(() => validateLiveTool({ ...baseTool, offsetRegister: 2.5 }), 'INVALID_TOOL_GEOMETRY', 'offsetRegister');
    expectCamError(() => validateLiveTool({ ...baseTool, diameterMm: 0 }), 'INVALID_TOOL_GEOMETRY', 'diameterMm');
    expectCamError(() => validateLiveTool({ ...baseTool, diameterMm: Number.NaN }), 'INVALID_TOOL_GEOMETRY', 'diameterMm');
    expectCamError(() => validateLiveTool({ ...baseTool, flutes: 0 }), 'INVALID_TOOL_GEOMETRY', 'flutes');
    expectCamError(() => validateLiveTool({ ...baseTool, flutes: 1.5 }), 'INVALID_TOOL_GEOMETRY', 'flutes');
    expectCamError(() => validateLiveTool({ ...baseTool, minRpm: 0 }), 'INVALID_TOOL_GEOMETRY', 'minRpm');
    expectCamError(() => validateLiveTool({ ...baseTool, maxRpm: -100 }), 'INVALID_TOOL_GEOMETRY', 'maxRpm');
    expectCamError(() => validateLiveTool({ ...baseTool, minRpm: 7000, maxRpm: 6000 }), 'INVALID_TOOL_GEOMETRY', 'minRpm');
    expectCamError(() => validateLiveTool({ ...baseTool, minRpm: 7000, maxRpm: 8000 }, haas), 'KINEMATICS_LIMIT_EXCEEDED', 'minRpm');

    expectCamError(() => validateMillTurnMachine({ ...haas, maxMainSpindleRpm: 0 }), 'KINEMATICS_LIMIT_EXCEEDED', 'maxMainSpindleRpm');
    expectCamError(() => validateMillTurnMachine({ ...haas, maxLiveToolRpm: 0 }), 'KINEMATICS_LIMIT_EXCEEDED', 'maxLiveToolRpm');
    expectCamError(() => validateMillTurnMachine({ ...haas, maxCAxisDegPerMin: 0 }), 'KINEMATICS_LIMIT_EXCEEDED', 'maxCAxisDegPerMin');
    expectCamError(() => validateMillTurnMachine({ ...haas, cAxisIndexResolutionDeg: 0 }), 'KINEMATICS_LIMIT_EXCEEDED', 'cAxisIndexResolutionDeg');
    expectCamError(() => validateMillTurnMachine({ ...haas, hasYAxis: true, yTravelHalfMm: 0 }), 'KINEMATICS_LIMIT_EXCEEDED', 'yTravelHalfMm');
    expectCamError(() => validateMillTurnMachine({ ...haas, hasYAxis: false, yTravelHalfMm: -1 }), 'KINEMATICS_LIMIT_EXCEEDED', 'yTravelHalfMm');
    expectCamError(() => validateMillTurnMachine({ ...haas, hasYAxis: false, yTravelHalfMm: Number.NaN }), 'KINEMATICS_LIMIT_EXCEEDED', 'yTravelHalfMm');
    expectCamError(() => validateMillTurnMachine({ ...haas, hasSubSpindle: true, maxSubSpindleRpm: 0 }), 'KINEMATICS_LIMIT_EXCEEDED', 'maxSubSpindleRpm');

    const noSub: MillTurnMachineCapabilities = { ...haas, hasSubSpindle: false, maxSubSpindleRpm: 0, hasYAxis: false, yTravelHalfMm: 0 };
    expect(() => validateMillTurnMachine(noSub)).not.toThrow();

    const validProg = generateMillTurnProgram({
      id: 'VAL-TEST',
      precisionProfile: 'machining',
      machine: 'haas-st10y-millturn',
      stock: INDUSTRIAL_STOCK,
      cPolarPolygons: [{
        tool: baseTool,
        spec: { sides: 6, acrossFlatsMm: 17, zStartMm: 0, zEndMm: -8, stepdownMm: 4, liveRpm: 3000, feedMmPerMin: 300 },
      }],
    });
    expect(() => validateMillTurnProgram(validProg)).not.toThrow();
    expectCamError(() => validateMillTurnProgram({ ...validProg, operations: [] }), 'INVALID_OPERATION', 'operations');
    expectCamError(
      () => validateMillTurnProgram({ ...validProg, operations: [{ ...validProg.operations[0]!, moves: [] }] }),
      'INVALID_OPERATION',
      'moves',
    );
  });
});

describe('H-07 Phase 2 EQ-CAM-010 Polar Math, Unwinding & Analytic Across-Flats', () => {
  it('unwinds C-axis continuously across +/-180 deg, wraps -180 to +180, and handles origin', () => {
    const p1 = computePolarInterpolationPoint(-10 * Math.cos(10 * Math.PI / 180), 10 * Math.sin(10 * Math.PI / 180));
    expect(p1.rMm).toBeCloseTo(10, 12);
    expect(p1.cDeg).toBeCloseTo(170, 9);
    expect(p1.continuousCDeg).toBeCloseTo(170, 9);
    expect(p1.deltaCDeg).toBe(0);

    // Cross +180 -> -170 (+20 deg CCW)
    const p2 = computePolarInterpolationPoint(-10 * Math.cos(10 * Math.PI / 180), -10 * Math.sin(10 * Math.PI / 180), p1.continuousCDeg);
    expect(p2.rMm).toBeCloseTo(10, 12);
    expect(p2.cDeg).toBeCloseTo(-170, 9);
    expect(p2.deltaCDeg).toBeCloseTo(20, 9);
    expect(p2.continuousCDeg).toBeCloseTo(190, 9);

    // Cross back -170 -> +170 (-20 deg CW)
    const p3 = computePolarInterpolationPoint(-10 * Math.cos(10 * Math.PI / 180), 10 * Math.sin(10 * Math.PI / 180), -170);
    expect(p3.deltaCDeg).toBeCloseTo(-20, 9);
    expect(p3.continuousCDeg).toBeCloseTo(-190, 9);

    // Exact 180 deg delta wraps to +180 (never -180)
    const pOpposite = computePolarInterpolationPoint(-5, 0, 0);
    expect(pOpposite.cDeg).toBe(180);
    expect(pOpposite.deltaCDeg).toBe(180);
    expect(pOpposite.continuousCDeg).toBe(180);

    const pNeg180 = computePolarInterpolationPoint(-5, -1e-16, 0);
    expect(pNeg180.cDeg).toBe(180);
    expect(pNeg180.deltaCDeg).toBe(180);

    // Large prevCDeg unwinding (> 360 and < -360)
    const pMulti = computePolarInterpolationPoint(0, 5, 440);
    expect(pMulti.deltaCDeg).toBeCloseTo(10, 9);
    expect(pMulti.continuousCDeg).toBeCloseTo(450, 9);

    // Origin singularity keeps previous angle cleanly
    const pOrigin0 = computePolarInterpolationPoint(0, 0);
    expect(Object.is(pOrigin0.cDeg, 0)).toBe(true);
    expect(pOrigin0.rMm).toBe(0);
    const pOriginPrev = computePolarInterpolationPoint(0, 0, 405);
    expect(pOriginPrev.cDeg).toBeCloseTo(45, 9);
    expect(pOriginPrev.deltaCDeg).toBe(0);
    expect(pOriginPrev.continuousCDeg).toBeCloseTo(405, 9);
    const pOriginNegZero = computePolarInterpolationPoint(5, -1e-15);
    expect(Object.is(pOriginNegZero.cDeg, 0)).toBe(true);

    expectCamError(() => computePolarInterpolationPoint(Number.NaN, 1), 'INVALID_OPERATION', 'polarXcMm');
    expectCamError(() => computePolarInterpolationPoint(1, Number.NaN), 'INVALID_OPERATION', 'polarXcMm');
    expectCamError(() => computePolarInterpolationPoint(1, 1, Number.POSITIVE_INFINITY), 'INVALID_OPERATION', 'prevCDeg');
  });

  it('computes exact C-axis pole-speed minimum safe radius R_min = max(0.05, F / omega_Cmax)', () => {
    expect(computePolarMinSafeRadiusMm(10, 36_000)).toBe(0.05);
    const rCalc = computePolarMinSafeRadiusMm(600, 18_000);
    expect(rCalc).toBeCloseTo(600 / (18_000 * Math.PI / 180), 12);
    expect(rCalc).toBeGreaterThan(1.9);

    expectCamError(() => computePolarMinSafeRadiusMm(0, 18_000), 'INVALID_OPERATION', 'feedMmPerMin');
    expectCamError(() => computePolarMinSafeRadiusMm(-5, 18_000), 'INVALID_OPERATION', 'feedMmPerMin');
    expectCamError(() => computePolarMinSafeRadiusMm(100, 0), 'KINEMATICS_LIMIT_EXCEEDED', 'maxCAxisDegPerMin');
    expectCamError(() => computePolarMinSafeRadiusMm(100, Number.NaN), 'KINEMATICS_LIMIT_EXCEEDED', 'maxCAxisDegPerMin');
  });

  it('computes analytic across-flats polygon vertices for N in {2, 4, 6, 8} to <= 1e-12 mm', () => {
    for (const sides of [2, 4, 6, 8] as const) {
      const af = 10.0;
      const toolR = 2.0;
      const startDeg = 15;
      const verts = computePolygonAcrossFlatsVertices(sides, af, toolR, startDeg, 12.5);
      expect(verts.length).toBe(sides === 2 ? 4 : sides);

      const rot = (startDeg * Math.PI) / 180;
      if (sides === 2) {
        const midTop = [(verts[0]![0] + verts[1]![0]) / 2, (verts[0]![1] + verts[1]![1]) / 2] as const;
        const midBot = [(verts[2]![0] + verts[3]![0]) / 2, (verts[2]![1] + verts[3]![1]) / 2] as const;
        const nTop = [-Math.sin(rot), Math.cos(rot)] as const;
        expect(Math.abs(midTop[0] * nTop[0] + midTop[1] * nTop[1] - toolR - af / 2)).toBeLessThanOrEqual(1e-12);
        expect(Math.abs(-(midBot[0] * nTop[0] + midBot[1] * nTop[1]) - toolR - af / 2)).toBeLessThanOrEqual(1e-12);
        // Stock clearance radius >= 12.5 + 2.0 + 1.0 = 15.5
        expect(Math.hypot(verts[0]![0], verts[0]![1])).toBeGreaterThan(15.5);
      } else {
        for (let k = 0; k < sides; k += 1) {
          const v0 = verts[k]!;
          const v1 = verts[(k + 1) % sides]!;
          const midX = (v0[0] + v1[0]) / 2;
          const midY = (v0[1] + v1[1]) / 2;
          const phi = rot + (2 * Math.PI * (k + 1)) / sides;
          const proj = midX * Math.cos(phi) + midY * Math.sin(phi) - toolR;
          expect(Math.abs(proj - af / 2)).toBeLessThanOrEqual(1e-12);
        }
      }
    }

    // Default stockRadiusMm fallback for sides = 2 (halfChord = aOff * 1.6)
    const vertsDefault = computePolygonAcrossFlatsVertices(2, 8.0, 1.5);
    expect(vertsDefault.length).toBe(4);
    expect(vertsDefault[0]![0]).toBeCloseTo(5.5 * 1.6, 12);
    expect(vertsDefault[0]![1]).toBeCloseTo(5.5, 12);
    expect(vertsDefault[2]![0]).toBeCloseTo(-5.5 * 1.6, 12);
    expect(vertsDefault[2]![1]).toBeCloseTo(-5.5, 12);

    // Zero toolRadius is valid
    const zeroR = computePolygonAcrossFlatsVertices(4, 10, 0);
    expect(Math.abs((zeroR[0]![1] + zeroR[1]![1]) / 2)).toBeCloseTo(5, 12);

    // Negative controls
    expectCamError(() => computePolygonAcrossFlatsVertices(5 as 4, 10, 2), 'INVALID_OPERATION', 'sides');
    expectCamError(() => computePolygonAcrossFlatsVertices(6, 0, 2), 'INVALID_OPERATION', 'acrossFlatsMm');
    expectCamError(() => computePolygonAcrossFlatsVertices(6, 10, -1), 'INVALID_TOOL_GEOMETRY', 'toolRadiusMm');
    expectCamError(() => computePolygonAcrossFlatsVertices(6, 10, 2, Number.NaN), 'INVALID_OPERATION', 'startAngleDeg');
  });
});

describe('H-07 Phase 2 Operation Generators & Negative Controls', () => {
  it('generates C-polar polygons across native G112/G12.1 and LinuxCNC X-C with exact stepdowns & pole guard', () => {
    const haas = MILLTURN_MACHINE_PRESETS['haas-st10y-millturn'];
    const linux = MILLTURN_MACHINE_PRESETS['linuxcnc-cy-millturn'];
    const em6 = findLiveToolPreset('live-em-6mm-axial')!;
    const emRadial = findLiveToolPreset('live-em-4mm-radial')!;

    // 2 Z-levels: -5.0 and -10.0; verify exact step levels, feeds, time, diagnostics
    const hexOp = generateCPolarPolygonOp(
      haas,
      INDUSTRIAL_STOCK,
      em6,
      { sides: 6, acrossFlatsMm: 17.0, zStartMm: 0, zEndMm: -10.0, stepdownMm: 5.0, cornerRadiusMm: 0, liveRpm: 6000, feedMmPerMin: 280 },
      'machining',
    );
    expect(hexOp.operationId).toBe('op-cpolar-6flat');
    expect(hexOp.name).toContain('17.000');
    expect(hexOp.kind).toBe('millturn-c-polar-polygon');
    expect(hexOp.cAxisIndexCount).toBe(1);
    expect(hexOp.maxYExcursionMm).toBe(0);
    expect(hexOp.estimatedTimeSec).toBeGreaterThan(10);
    expect(hexOp.diagnostics.some((d) => d.includes('mode=G112'))).toBe(true);
    expect(hexOp.acrossFlatsMeta).toEqual({
      sides: 6, acrossFlatsMm: 17.0, toolRadiusMm: 3.0, startAngleDeg: 0, zStartMm: 0, zEndMm: -10.0,
    });
    expect(hexOp.minPolarRadiusMm).toBeCloseTo(17 / 2 + 3, 9);

    const z5Moves = hexOp.moves.filter((m) => m.kind === 'linear' && m.zMm === -5.0);
    const z10Moves = hexOp.moves.filter((m) => m.kind === 'linear' && m.zMm === -10.0);
    expect(z5Moves.length).toBe(7); // plunge + 6 sides
    expect(z10Moves.length).toBe(7);
    expect(z5Moves[0]!.feedRate).toBe(140); // plungeFeed = 0.5 * 280
    expect(z5Moves[1]!.feedRate).toBe(280);

    const polarOnIdx = hexOp.moves.findIndex((m) => m.kind === 'polar-mode' && m.enabled === true);
    const polarOffIdx = hexOp.moves.findIndex((m) => m.kind === 'polar-mode' && m.enabled === false);
    const m05Idx = hexOp.moves.findIndex((m) => m.kind === 'main-spindle-stop');
    const cOnIdx = hexOp.moves.findIndex((m) => m.kind === 'c-axis-mode' && m.enabled === true);
    expect(m05Idx).toBeGreaterThan(-1);
    expect(m05Idx).toBeLessThan(cOnIdx);
    expect(polarOnIdx).toBeGreaterThan(cOnIdx);
    expect(polarOffIdx).toBeGreaterThan(polarOnIdx);
    for (let i = polarOnIdx + 1; i < polarOffIdx; i += 1) {
      expect(hexOp.moves[i]!.kind).not.toBe('rapid');
    }

    // RPM boundary: tool.maxRpm (8000) > machine.maxLiveToolRpm (6000) -> 6000 allowed, 6001 rejected!
    const microEm = findLiveToolPreset('live-em-04mm-horology-axial')!;
    expect(() =>
      generateCPolarPolygonOp(haas, HOROLOGY_STOCK, microEm, { sides: 4, acrossFlatsMm: 0.9, zStartMm: 0, zEndMm: -1, stepdownMm: 1, liveRpm: 1000, feedMmPerMin: 20 }, 'horology'),
    ).not.toThrow();
    expectCamError(
      () => generateCPolarPolygonOp(haas, HOROLOGY_STOCK, microEm, { sides: 4, acrossFlatsMm: 0.9, zStartMm: 0, zEndMm: -1, stepdownMm: 1, liveRpm: 6001, feedMmPerMin: 20 }, 'horology'),
      'KINEMATICS_LIMIT_EXCEEDED',
      'liveRpm',
    );
    expectCamError(
      () => generateCPolarPolygonOp(haas, HOROLOGY_STOCK, microEm, { sides: 4, acrossFlatsMm: 0.9, zStartMm: 0, zEndMm: -1, stepdownMm: 1, liveRpm: 999, feedMmPerMin: 20 }, 'horology'),
      'KINEMATICS_LIMIT_EXCEEDED',
      'liveRpm',
    );

    // LinuxCNC chord-subdivided X-C satisfies delta_chord <= 1e-3 mm
    const linuxHex = generateCPolarPolygonOp(
      linux,
      INDUSTRIAL_STOCK,
      em6,
      { sides: 6, acrossFlatsMm: 17.0, zStartMm: 0, zEndMm: -5.0, stepdownMm: 5.0, liveRpm: 3000, feedMmPerMin: 240 },
      'machining',
    );
    expect(linuxHex.moves.some((m) => m.kind === 'polar-mode')).toBe(false);
    const cutMoves = linuxHex.moves.filter((m) => m.kind === 'linear' && m.zMm === -5.0);
    expect(cutMoves.length).toBeGreaterThan(20);
    for (let i = 1; i < cutMoves.length; i += 1) {
      const a = cutMoves[i - 1]!;
      const b = cutMoves[i]!;
      const rMax = Math.max(a.rMm!, b.rMm!);
      const dCRad = (Math.abs(b.cDeg! - a.cDeg!) * Math.PI) / 180;
      expect(rMax * (1 - Math.cos(dCRad / 2))).toBeLessThanOrEqual(1e-3 + 1e-7);
    }

    // Negative controls
    expectCamError(() => generateCPolarPolygonOp(haas, INDUSTRIAL_STOCK, emRadial, { sides: 6, acrossFlatsMm: 17, zStartMm: 0, zEndMm: -5, stepdownMm: 5, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_TOOL_GEOMETRY', 'tool');
    expectCamError(() => generateCPolarPolygonOp(haas, INDUSTRIAL_STOCK, findLiveToolPreset('live-drill-3mm-axial')!, { sides: 6, acrossFlatsMm: 17, zStartMm: 0, zEndMm: -5, stepdownMm: 5, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_TOOL_GEOMETRY', 'tool');
    expectCamError(() => generateCPolarPolygonOp(haas, INDUSTRIAL_STOCK, em6, { sides: 6, acrossFlatsMm: 25.0, zStartMm: 0, zEndMm: -5, stepdownMm: 5, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'acrossFlatsMm');
    expectCamError(() => generateCPolarPolygonOp(haas, INDUSTRIAL_STOCK, em6, { sides: 6, acrossFlatsMm: 0, zStartMm: 0, zEndMm: -5, stepdownMm: 5, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'acrossFlatsMm');
    expectCamError(() => generateCPolarPolygonOp(haas, INDUSTRIAL_STOCK, em6, { sides: 6, acrossFlatsMm: 17, zStartMm: -5, zEndMm: 0, stepdownMm: 5, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'zEndMm');
    expectCamError(() => generateCPolarPolygonOp(haas, INDUSTRIAL_STOCK, em6, { sides: 6, acrossFlatsMm: 17, zStartMm: 0, zEndMm: -60, stepdownMm: 5, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'KINEMATICS_LIMIT_EXCEEDED', 'zEndMm');
    expectCamError(() => generateCPolarPolygonOp(haas, INDUSTRIAL_STOCK, em6, { sides: 6, acrossFlatsMm: 17, zStartMm: 0, zEndMm: -5, stepdownMm: 5, cornerRadiusMm: -0.1, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'cornerRadiusMm');
    expectCamError(() => generateCPolarPolygonOp(haas, INDUSTRIAL_STOCK, em6, { sides: 6, acrossFlatsMm: 17, zStartMm: 0, zEndMm: -5, stepdownMm: 0, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'stepdownMm');
    expectCamError(() => generateCPolarPolygonOp(haas, INDUSTRIAL_STOCK, em6, { sides: 6, acrossFlatsMm: 17, zStartMm: 0, zEndMm: -5, stepdownMm: 5, liveRpm: 0, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'liveRpm');
    expectCamError(() => generateCPolarPolygonOp(haas, INDUSTRIAL_STOCK, em6, { sides: 6, acrossFlatsMm: 17, zStartMm: 0, zEndMm: -5, stepdownMm: 5, liveRpm: 3000, feedMmPerMin: 0 }, 'machining'), 'INVALID_OPERATION', 'feedMmPerMin');
    expectCamError(() => generateCPolarPolygonOp(haas, HOROLOGY_STOCK, microEm, { sides: 4, acrossFlatsMm: 0.9, zStartMm: 0, zEndMm: -2, stepdownMm: 1, liveRpm: 4000, feedMmPerMin: 500 }, 'horology'), 'KINEMATICS_LIMIT_EXCEEDED', 'acrossFlatsMm');
  });

  it('generates axial bolt-circle & radial cross-drill ops with exact angles, pecks & guards', () => {
    const haas = MILLTURN_MACHINE_PRESETS['haas-st10y-millturn'];
    const axialDrill = findLiveToolPreset('live-drill-3mm-axial')!;
    const radialDrill = findLiveToolPreset('live-drill-25mm-radial')!;

    // 4 holes at 45, 135, 225, 315; 3 pecks (-4, -8, -12); peckDepth=4.0 <= 2.5*3=7.5
    const bcd = generateAxialBoltCircleOp(
      haas,
      INDUSTRIAL_STOCK,
      axialDrill,
      { holeCount: 4, boltCircleDiameterMm: 16.0, startAngleDeg: -315, zStartMm: 0, depthMm: 12.0, peckDepthMm: 4.0, retractClearanceMm: 2.0, liveRpm: 2400, plungeFeedMmPerMin: 120 },
      'machining',
    );
    expect(bcd.operationId).toBe('op-axial-bcd-4h');
    expect(bcd.name).toContain('4x');
    expect(bcd.cAxisIndexCount).toBe(4);
    expect(bcd.minPolarRadiusMm).toBeNull();
    expect(bcd.estimatedTimeSec).toBeGreaterThan(20);
    expect(bcd.diagnostics).toContain('pecksPerHole=3');
    const bcdRapids = bcd.moves.filter((m) => m.kind === 'rapid' && m.zMm === 2.0);
    const uniqueAngles = [...new Set(bcdRapids.map((m) => m.cDeg))];
    expect(uniqueAngles).toEqual([45, 135, 225, 315]);
    const bcdPlunges = bcd.moves.filter((m) => m.kind === 'linear');
    expect(bcdPlunges.map((m) => m.zMm).slice(0, 3)).toEqual([-4, -8, -12]);
    expect(bcdPlunges[0]!.rMm).toBe(8.0);
    expect(bcdPlunges[0]!.feedRate).toBe(120);
    expect(bcd.moves.filter((m) => m.kind === 'c-axis-clamp' && m.clamped === true).length).toBe(4);

    // Inclusive boundary peckDepth === 2.5 * tool.diameterMm (7.5 mm)
    expect(() =>
      generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 1, boltCircleDiameterMm: 16, startAngleDeg: 360, zStartMm: 0, depthMm: 7.5, peckDepthMm: 7.5, retractClearanceMm: 1, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'),
    ).not.toThrow();

    const radial = generateRadialCrossDrillOp(
      haas,
      INDUSTRIAL_STOCK,
      radialDrill,
      { anglesDeg: [-90, 450], zCenterMm: -20.0, depthFromOdMm: 12.5, peckDepthMm: 5.0, retractClearanceMm: 2.0, liveRpm: 2600, plungeFeedMmPerMin: 100 },
      'machining',
    );
    expect(radial.operationId).toBe('op-radial-drill-2h');
    expect(radial.name).toContain('2x');
    expect(radial.cAxisIndexCount).toBe(2);
    expect(radial.estimatedTimeSec).toBeGreaterThan(10);
    expect(radial.diagnostics).toContain('targetRadiusMm=0.0000');
    const radAngles = [...new Set(radial.moves.filter((m) => m.kind === 'rapid').map((m) => m.cDeg))];
    expect(radAngles).toEqual([270, 90]);
    const radPlunges = radial.moves.filter((m) => m.kind === 'linear');
    expect(radPlunges.length).toBe(6);
    expect(radPlunges[2]!.rMm).toBe(0);
    expect(radPlunges[0]!.zMm).toBe(-20.0);
    expect(radial.moves.filter((m) => m.kind === 'c-axis-clamp' && m.clamped === true).length).toBe(2);

    const radialThru = generateRadialCrossDrillOp(
      haas,
      INDUSTRIAL_STOCK,
      radialDrill,
      { anglesDeg: [90], zCenterMm: -15.0, depthFromOdMm: 25.0, throughHole: true, peckDepthMm: 5.0, retractClearanceMm: 2.0, liveRpm: 2600, plungeFeedMmPerMin: 100 },
      'machining',
    );
    expect(radialThru.moves.some((m) => m.kind === 'linear' && m.rMm === -12.5)).toBe(true);

    // Negative controls
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, radialDrill, { holeCount: 4, boltCircleDiameterMm: 16, startAngleDeg: 0, zStartMm: 0, depthMm: 10, peckDepthMm: 3, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_TOOL_GEOMETRY', 'tool');
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 0, boltCircleDiameterMm: 16, startAngleDeg: 0, zStartMm: 0, depthMm: 10, peckDepthMm: 3, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'holeCount');
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 1.5, boltCircleDiameterMm: 16, startAngleDeg: 0, zStartMm: 0, depthMm: 10, peckDepthMm: 3, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'holeCount');
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 4, boltCircleDiameterMm: 0, startAngleDeg: 0, zStartMm: 0, depthMm: 10, peckDepthMm: 3, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'boltCircleDiameterMm');
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 4, boltCircleDiameterMm: 22.1, startAngleDeg: 0, zStartMm: 0, depthMm: 10, peckDepthMm: 3, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'boltCircleDiameterMm');
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 4, boltCircleDiameterMm: 16, startAngleDeg: 0, zStartMm: 0, depthMm: 60, peckDepthMm: 3, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'KINEMATICS_LIMIT_EXCEEDED', 'depthMm');
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 4, boltCircleDiameterMm: 16, startAngleDeg: 0, zStartMm: 0, depthMm: 10, peckDepthMm: 7.6, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'peckDepthMm');
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 4, boltCircleDiameterMm: 16, startAngleDeg: 0, zStartMm: 0, depthMm: 10, peckDepthMm: 0, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'peckDepthMm');
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 4, boltCircleDiameterMm: 16, startAngleDeg: 0, zStartMm: 0, depthMm: 10, peckDepthMm: 3, retractClearanceMm: 0, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'retractClearanceMm');
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 4, boltCircleDiameterMm: 16, startAngleDeg: Number.NaN, zStartMm: 0, depthMm: 10, peckDepthMm: 3, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'depthMm');
    expectCamError(() => generateAxialBoltCircleOp(haas, INDUSTRIAL_STOCK, axialDrill, { holeCount: 4, boltCircleDiameterMm: 16, startAngleDeg: 0, zStartMm: 0, depthMm: 0, peckDepthMm: 3, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'depthMm');

    expectCamError(() => generateRadialCrossDrillOp(haas, INDUSTRIAL_STOCK, axialDrill, { anglesDeg: [0], zCenterMm: -10, depthFromOdMm: 8, peckDepthMm: 4, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_TOOL_GEOMETRY', 'tool');
    expectCamError(() => generateRadialCrossDrillOp(haas, INDUSTRIAL_STOCK, radialDrill, { anglesDeg: [], zCenterMm: -10, depthFromOdMm: 8, peckDepthMm: 4, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'anglesDeg');
    expectCamError(() => generateRadialCrossDrillOp(haas, INDUSTRIAL_STOCK, radialDrill, { anglesDeg: [Number.NaN], zCenterMm: -10, depthFromOdMm: 8, peckDepthMm: 4, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'anglesDeg');
    expectCamError(() => generateRadialCrossDrillOp(haas, INDUSTRIAL_STOCK, radialDrill, { anglesDeg: [0], zCenterMm: -55, depthFromOdMm: 8, peckDepthMm: 4, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'KINEMATICS_LIMIT_EXCEEDED', 'zCenterMm');
    expectCamError(() => generateRadialCrossDrillOp(haas, INDUSTRIAL_STOCK, radialDrill, { anglesDeg: [0], zCenterMm: -10, depthFromOdMm: 0, peckDepthMm: 4, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'depthFromOdMm');
    expectCamError(() => generateRadialCrossDrillOp(haas, INDUSTRIAL_STOCK, radialDrill, { anglesDeg: [0], zCenterMm: -10, depthFromOdMm: 15, peckDepthMm: 4, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'depthFromOdMm');
    expectCamError(() => generateRadialCrossDrillOp(haas, INDUSTRIAL_STOCK, radialDrill, { anglesDeg: [0], zCenterMm: -10, depthFromOdMm: 8, peckDepthMm: 7, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'peckDepthMm');
    expectCamError(() => generateRadialCrossDrillOp(haas, INDUSTRIAL_STOCK, radialDrill, { anglesDeg: [0], zCenterMm: -10, depthFromOdMm: 8, peckDepthMm: 0, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'peckDepthMm');
    expectCamError(() => generateRadialCrossDrillOp(haas, INDUSTRIAL_STOCK, radialDrill, { anglesDeg: [0], zCenterMm: -10, depthFromOdMm: 8, peckDepthMm: 4, retractClearanceMm: 0, liveRpm: 2000, plungeFeedMmPerMin: 100 }, 'machining'), 'INVALID_OPERATION', 'retractClearanceMm');
  });

  it('generates Y-axis G19/G17 slots with exact Y passes & enforces KINEMATICS_LIMIT_EXCEEDED', () => {
    const haas = MILLTURN_MACHINE_PRESETS['haas-st10y-millturn'];
    const emRadial = findLiveToolPreset('live-em-4mm-radial')!;
    const emAxial = findLiveToolPreset('live-em-6mm-axial')!;

    // Wide radial-yz slot (G19): tool=4, width=6 -> yOffsets = [3.5, 2.5, 4.5]
    const g19Wide = generateYAxisSlotOp(
      haas,
      INDUSTRIAL_STOCK,
      emRadial,
      { planeMode: 'radial-yz', cAngleDeg: 0, yCenterMm: 3.5, slotWidthMm: 6.0, zStartMm: -5, zEndMm: -25, floorRadiusOrZMm: 9.5, stepdownMm: 1.5, liveRpm: 3000, feedMmPerMin: 200 },
      'machining',
    );
    expect(g19Wide.operationId).toBe('op-yaxis-slot-radial-yz');
    expect(g19Wide.name).toContain('radial-yz');
    expect(g19Wide.maxYExcursionMm).toBeCloseTo(4.5, 9);
    expect(g19Wide.estimatedTimeSec).toBeGreaterThan(20);
    expect(g19Wide.diagnostics).toContain('plane=G19');
    const g19Ys = [...new Set(g19Wide.moves.filter((m) => m.kind === 'linear').map((m) => m.yMm))];
    expect(g19Ys).toEqual([3.5, 2.5, 4.5]);
    expect(g19Wide.moves.some((m) => m.kind === 'plane-select' && m.plane === 'G19')).toBe(true);
    expect(g19Wide.moves.some((m) => m.kind === 'plane-select' && m.plane === 'G18')).toBe(true);

    // Exact-width face-xy slot (G17, 1 Y pass, exact boundary |Y| + W/2 === 50.8)
    const g17Slot = generateYAxisSlotOp(
      haas,
      INDUSTRIAL_STOCK,
      emAxial,
      { planeMode: 'face-xy', cAngleDeg: 90, yCenterMm: -47.8, slotWidthMm: 6.0, zStartMm: 0, zEndMm: -3, floorRadiusOrZMm: -3.0, stepdownMm: 1.5, liveRpm: 2800, feedMmPerMin: 180 },
      'machining',
    );
    expect(g17Slot.operationId).toBe('op-yaxis-slot-face-xy');
    expect(g17Slot.maxYExcursionMm).toBeCloseTo(47.8, 9);
    expect(g17Slot.diagnostics).toContain('plane=G17');
    expect(g17Slot.moves.filter((m) => m.kind === 'linear' && m.zMm === -1.5).length).toBe(2);
    expect(g17Slot.moves.filter((m) => m.kind === 'linear' && m.zMm === -3.0).length).toBe(2);
    expect(g17Slot.moves.some((m) => m.kind === 'plane-select' && m.plane === 'G17')).toBe(true);
    expect(g17Slot.moves.some((m) => m.kind === 'plane-select' && m.plane === 'G18')).toBe(true);

    // Negative controls
    const noYMachine: MillTurnMachineCapabilities = { ...haas, hasYAxis: false, yTravelHalfMm: 0 };
    expectCamError(() => generateYAxisSlotOp(noYMachine, INDUSTRIAL_STOCK, emRadial, { planeMode: 'radial-yz', cAngleDeg: 0, yCenterMm: 0, slotWidthMm: 4, zStartMm: -5, zEndMm: -15, floorRadiusOrZMm: 10, stepdownMm: 2, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'KINEMATICS_LIMIT_EXCEEDED', 'hasYAxis');
    expectCamError(() => generateYAxisSlotOp(haas, INDUSTRIAL_STOCK, emRadial, { planeMode: 'radial-yz', cAngleDeg: 0, yCenterMm: 49.0, slotWidthMm: 4.0, zStartMm: -5, zEndMm: -15, floorRadiusOrZMm: 10, stepdownMm: 2, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'KINEMATICS_LIMIT_EXCEEDED', 'yCenterMm');
    expectCamError(() => generateYAxisSlotOp(haas, INDUSTRIAL_STOCK, emRadial, { planeMode: 'radial-yz', cAngleDeg: 0, yCenterMm: Number.NaN, slotWidthMm: 4.0, zStartMm: -5, zEndMm: -15, floorRadiusOrZMm: 10, stepdownMm: 2, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'yCenterMm');
    expectCamError(() => generateYAxisSlotOp(haas, INDUSTRIAL_STOCK, emRadial, { planeMode: 'radial-yz', cAngleDeg: 0, yCenterMm: 0, slotWidthMm: 3.0, zStartMm: -5, zEndMm: -15, floorRadiusOrZMm: 10, stepdownMm: 2, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'slotWidthMm');
    expectCamError(() => generateYAxisSlotOp(haas, INDUSTRIAL_STOCK, emAxial, { planeMode: 'radial-yz', cAngleDeg: 0, yCenterMm: 0, slotWidthMm: 6.0, zStartMm: -5, zEndMm: -15, floorRadiusOrZMm: 10, stepdownMm: 2, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_TOOL_GEOMETRY', 'tool');
    expectCamError(() => generateYAxisSlotOp(haas, INDUSTRIAL_STOCK, emRadial, { planeMode: 'radial-yz', cAngleDeg: 0, yCenterMm: 0, slotWidthMm: 4.0, zStartMm: -15, zEndMm: -5, floorRadiusOrZMm: 10, stepdownMm: 2, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'zEndMm');
    expectCamError(() => generateYAxisSlotOp(haas, INDUSTRIAL_STOCK, emRadial, { planeMode: 'radial-yz', cAngleDeg: 0, yCenterMm: 0, slotWidthMm: 4.0, zStartMm: -5, zEndMm: -60, floorRadiusOrZMm: 10, stepdownMm: 2, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'KINEMATICS_LIMIT_EXCEEDED', 'zEndMm');
    expectCamError(() => generateYAxisSlotOp(haas, INDUSTRIAL_STOCK, emRadial, { planeMode: 'radial-yz', cAngleDeg: 0, yCenterMm: 0, slotWidthMm: 4.0, zStartMm: -5, zEndMm: -15, floorRadiusOrZMm: 13.0, stepdownMm: 2, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'floorRadiusOrZMm');
    expectCamError(() => generateYAxisSlotOp(haas, INDUSTRIAL_STOCK, emRadial, { planeMode: 'radial-yz', cAngleDeg: 0, yCenterMm: 0, slotWidthMm: 4.0, zStartMm: -5, zEndMm: -15, floorRadiusOrZMm: -0.1, stepdownMm: 2, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'floorRadiusOrZMm');
    expectCamError(() => generateYAxisSlotOp(haas, INDUSTRIAL_STOCK, emAxial, { planeMode: 'face-xy', cAngleDeg: 0, yCenterMm: 0, slotWidthMm: 6.0, zStartMm: -3, zEndMm: 0, floorRadiusOrZMm: 0, stepdownMm: 1, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'INVALID_OPERATION', 'floorRadiusOrZMm');
    expectCamError(() => generateYAxisSlotOp(haas, INDUSTRIAL_STOCK, emAxial, { planeMode: 'face-xy', cAngleDeg: 0, yCenterMm: 0, slotWidthMm: 6.0, zStartMm: 0, zEndMm: -60, floorRadiusOrZMm: -60, stepdownMm: 1, liveRpm: 3000, feedMmPerMin: 200 }, 'machining'), 'KINEMATICS_LIMIT_EXCEEDED', 'floorRadiusOrZMm');
  });

  it('computes exact Swiss sub-spindle transfer Z_sub = L_part - Z_main and rejects collisions', () => {
    const fanuc = MILLTURN_MACHINE_PRESETS['fanuc-0itf-swiss-sub'];
    const saw = findLiveToolPreset('live-saw-03mm-horology-radial')!;
    const chamferTool = findLiveToolPreset('live-chamfer-4mm-axial')!;

    expect(mapMainZToSubSpindleZ(0, 12.0)).toBeCloseTo(12.0, 12);
    expect(mapMainZToSubSpindleZ(12.0, 12.0)).toBe(0);
    expect(mapMainZToSubSpindleZ(11.7, 12.0)).toBeCloseTo(0.3, 12);
    expectCamError(() => mapMainZToSubSpindleZ(1, 0), 'INVALID_OPERATION', 'partLengthMm');
    expectCamError(() => mapMainZToSubSpindleZ(Number.NaN, 12), 'INVALID_OPERATION', 'partLengthMm');

    const kinLeft = computeSwissSubSpindleTransferKinematics(
      fanuc,
      HOROLOGY_STOCK,
      { partLengthMm: 12.0, partingZBackMm: -12.0, partingBladeWidthMm: 0.5, bladeDatumEdge: 'left', gripLengthMm: 0.8, syncRpm: 10_000, subWcsOffset: 'G55', backWorkKind: 'back-screw-slot', backWorkDepthMm: 0.3 },
      'horology',
    );
    expect(kinLeft.gripZMm).toBeCloseTo(-0.8, 9);
    expect(kinLeft.partingCutZMm).toBeCloseTo(-12.5, 9);
    expect(kinLeft.transferClearanceMm).toBeCloseTo(11.7, 9);
    expect(kinLeft.backFaceDatumZMm).toBe(0);
    expect(kinLeft.syncRpm).toBe(10_000);

    const kinRight = computeSwissSubSpindleTransferKinematics(
      fanuc,
      HOROLOGY_STOCK,
      { partLengthMm: 12.0, partingZBackMm: -12.0, partingBladeWidthMm: 0.5, bladeDatumEdge: 'right', gripLengthMm: 11.5, minTransferClearanceMm: 0.5, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-center-drill', backWorkDepthMm: 0.5 },
      'horology',
    );
    expect(kinRight.partingCutZMm).toBeCloseTo(-12.0, 9);
    expect(kinRight.transferClearanceMm).toBeCloseTo(0.5, 9);

    for (const kind of ['back-screw-slot', 'back-center-drill', 'back-chamfer'] as const) {
      const op = generateSwissSubSpindleTransferOp(
        fanuc,
        HOROLOGY_STOCK,
        saw,
        {
          partLengthMm: 12.0, partingZBackMm: -12.0, partingBladeWidthMm: 0.5,
          gripLengthMm: 2.0, syncRpm: 3000, phaseOffsetDeg: 90, subWcsOffset: 'G55',
          backWorkKind: kind, backWorkDepthMm: 0.3, backWorkTool: chamferTool, backWorkRpm: 3500, backWorkFeedMmPerMin: 40,
        },
        'horology',
      );
      expect(op.operationId).toBe(`op-subspindle-${kind}`);
      expect(op.name).toContain(kind);
      expect(op.estimatedTimeSec).toBeCloseTo(12.0 + (0.3 / 40) * 60, 3);
      expect(op.subSpindleMeta?.subWcsOffset).toBe('G55');
      expect(op.subSpindleMeta?.partLengthMm).toBe(12.0);
      expect(op.diagnostics.some((d) => d.includes('gripZMm=-2.0000'))).toBe(true);
      expect(op.moves.some((m) => m.kind === 'spindle-sync' && m.enabled === true && m.rpm === 3000)).toBe(true);
      expect(op.moves.some((m) => m.kind === 'parting-cutoff' && m.feedRate === 0.02)).toBe(true);
      expect(op.moves.some((m) => m.kind === 'sub-wcs' && m.wcs === 'G55')).toBe(true);
      expect(op.moves.some((m) => m.kind === 'linear' && m.zMm === -0.3)).toBe(true);
    }

    // Machining defaults (backClearZ = 2.0, partingFeed = 0.05, default backFeed = 120, default backRpm = 2500)
    const machSub = generateSwissSubSpindleTransferOp(
      MILLTURN_MACHINE_PRESETS['haas-st10y-millturn'],
      INDUSTRIAL_STOCK,
      chamferTool,
      { partLengthMm: 30, partingZBackMm: -30, partingBladeWidthMm: 2, gripLengthMm: 6, syncRpm: 1500, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.5 },
      'machining',
    );
    expect(machSub.moves.some((m) => m.kind === 'parting-cutoff' && m.feedRate === 0.05)).toBe(true);
    expect(machSub.moves.some((m) => m.kind === 'live-spindle-on' && m.rpm === 2500)).toBe(true);
    expect(machSub.moves.some((m) => m.kind === 'linear' && m.feedRate === 120)).toBe(true);

    // Negative controls
    const noSub: MillTurnMachineCapabilities = { ...fanuc, hasSubSpindle: false, maxSubSpindleRpm: 0 };
    expectCamError(() => computeSwissSubSpindleTransferKinematics(noSub, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: -12, partingBladeWidthMm: 0.5, gripLengthMm: 2, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.3 }, 'horology'), 'KINEMATICS_LIMIT_EXCEEDED', 'hasSubSpindle');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: -12, partingBladeWidthMm: 0.5, gripLengthMm: 0.5, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.3 }, 'horology'), 'INVALID_OPERATION', 'gripLengthMm');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, INDUSTRIAL_STOCK, { partLengthMm: 20, partingZBackMm: -20, partingBladeWidthMm: 2, gripLengthMm: 1.0, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.5 }, 'machining'), 'INVALID_OPERATION', 'gripLengthMm');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: -12, partingBladeWidthMm: 0.5, gripLengthMm: 2, syncRpm: 15_000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.3 }, 'horology'), 'KINEMATICS_LIMIT_EXCEEDED', 'syncRpm');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: -12, partingBladeWidthMm: 0.5, gripLengthMm: 2, syncRpm: 0, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.3 }, 'horology'), 'KINEMATICS_LIMIT_EXCEEDED', 'syncRpm');
    // Asymmetric main vs sub spindle max RPM cap
    const asymMachine: MillTurnMachineCapabilities = { ...fanuc, maxMainSpindleRpm: 6000, maxSubSpindleRpm: 4000 };
    expectCamError(() => computeSwissSubSpindleTransferKinematics(asymMachine, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: -12, partingBladeWidthMm: 0.5, gripLengthMm: 2, syncRpm: 4500, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.3 }, 'horology'), 'KINEMATICS_LIMIT_EXCEEDED', 'syncRpm');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: -16.0, partingBladeWidthMm: 0.5, gripLengthMm: 2, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.3 }, 'horology'), 'KINEMATICS_LIMIT_EXCEEDED', 'partingZBackMm');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: -12, partingBladeWidthMm: 0.5, bladeDatumEdge: 'right', gripLengthMm: 11.8, minTransferClearanceMm: 0.5, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.3 }, 'horology'), 'KINEMATICS_LIMIT_EXCEEDED', 'gripLengthMm');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, HOROLOGY_STOCK, { partLengthMm: 0, partingZBackMm: -12, partingBladeWidthMm: 0.5, gripLengthMm: 2, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.3 }, 'horology'), 'INVALID_OPERATION', 'partLengthMm');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: Number.NaN, partingBladeWidthMm: 0.5, gripLengthMm: 2, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.3 }, 'horology'), 'INVALID_OPERATION', 'partLengthMm');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: -12, partingBladeWidthMm: 0, gripLengthMm: 2, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0.3 }, 'horology'), 'INVALID_OPERATION', 'partLengthMm');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: -12, partingBladeWidthMm: 0.5, gripLengthMm: 2, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 12 }, 'horology'), 'INVALID_OPERATION', 'backWorkDepthMm');
    expectCamError(() => computeSwissSubSpindleTransferKinematics(fanuc, HOROLOGY_STOCK, { partLengthMm: 12, partingZBackMm: -12, partingBladeWidthMm: 0.5, gripLengthMm: 2, syncRpm: 3000, subWcsOffset: 'G55', backWorkKind: 'back-chamfer', backWorkDepthMm: 0 }, 'horology'), 'INVALID_OPERATION', 'backWorkDepthMm');
  });

  it('assembles multi-op MillTurnProgram and rejects unknown presets or empty op lists', () => {
    const customMachine: MillTurnMachineCapabilities = { ...MILLTURN_MACHINE_PRESETS['haas-st10y-millturn'], sourceTag: 'owner-calibrated' };
    const prog = generateMillTurnProgram({
      id: 'OWNER-CAL',
      precisionProfile: 'machining',
      wcsOffset: 'G54',
      machine: customMachine,
      stock: INDUSTRIAL_STOCK,
      cPolarPolygons: [{ tool: findLiveToolPreset('live-em-6mm-axial')!, spec: { sides: 2, acrossFlatsMm: 18, zStartMm: 0, zEndMm: -6, stepdownMm: 6, liveRpm: 3000, feedMmPerMin: 250 } }],
    });
    expect(prog.id).toBe('OWNER-CAL');
    expect(prog.wcsOffset).toBe('G54');
    expect(prog.warnings).toEqual([]);
    expect(prog.hasSubSpindleTransfer).toBe(false);
    expect(prog.totalEstimatedTimeSec).toBeCloseTo(prog.operations[0]!.estimatedTimeSec, 3);

    expectCamError(
      () => generateMillTurnProgram({ id: 'BAD-M', precisionProfile: 'machining', machine: 'unknown-preset' as 'haas-st10y-millturn', stock: INDUSTRIAL_STOCK }),
      'UNSUPPORTED_DIALECT_FEATURE',
      'machine',
    );
    expectCamError(
      () => generateMillTurnProgram({ id: 'EMPTY', precisionProfile: 'machining', machine: 'haas-st10y-millturn', stock: INDUSTRIAL_STOCK }),
      'INVALID_OPERATION',
      'operations',
    );
    const refTool: LiveToolSpec = findLiveToolPreset('live-drill-3mm-axial')!;
    const refProg = generateMillTurnProgram({
      id: 'REF-WARN',
      precisionProfile: 'machining',
      machine: 'haas-st10y-millturn',
      stock: INDUSTRIAL_STOCK,
      axialBoltCircles: [{ tool: refTool, spec: { holeCount: 3, boltCircleDiameterMm: 14, startAngleDeg: 0, zStartMm: 0, depthMm: 6, peckDepthMm: 3, retractClearanceMm: 2, liveRpm: 2000, plungeFeedMmPerMin: 100 } }],
    });
    expect(refProg.warnings.length).toBe(1);
    expect(refProg.warnings[0]).toContain('OR-08');
  });
});
