import { describe, expect, it } from 'vitest';
import { CamValidationError, type CamValidationErrorCode } from '../../src/library/tool-library.js';
import {
  findTurningToolPreset,
  getTurningToleranceMm,
  TURNING_MACHINE_PRESETS,
  TURNING_TOOL_PRESETS,
  validateTurningProfile,
  validateTurningProfileSegment,
  validateTurningProgram,
  validateTurningStock,
  validateTurningThreadSpec,
  validateTurningTool,
  type TurningProfile2D,
  type TurningStockSpec,
  type TurningThreadSpec,
  type TurningTipQuadrant,
  type TurningToolSpec,
} from '../../src/turning/turning-schema.js';
import {
  computeConstantChipAreaThreadPasses,
  computeCssSpindleRpm,
  computeSwissZones,
  computeTnrFilletRadius,
  computeTnrOffset,
  evaluateSegmentRadiiAtZ,
  evaluateTurningProfileRadiusAtZ,
  generateTurningOperation,
  generateTurningProgram,
  getTurningQuadrantShift,
  ISO_68_1_EXTERNAL_THREAD_DEPTH_FACTOR,
} from '../../src/turning/turning-2axis.js';

function expectCamError(
  fn: () => unknown,
  code: CamValidationErrorCode,
  field?: string,
): void {
  let caught: unknown;
  try {
    fn();
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeInstanceOf(CamValidationError);
  const err = caught as CamValidationError;
  expect(err.code).toBe(code);
  expect(err.message.length).toBeGreaterThan(3);
  if (field !== undefined) {
    expect(err.field).toBe(field);
  }
}

function makeSteppedShaftProfile(): TurningProfile2D {
  return {
    odSegments: [
      { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: 9, z1Mm: 0 },
      { kind: 'line', r0Mm: 9, z0Mm: 0, r1Mm: 10, z1Mm: -1 },
      { kind: 'line', r0Mm: 10, z0Mm: -1, r1Mm: 10, z1Mm: -13 },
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
}

function makeMachiningStock(overrides?: Partial<TurningStockSpec>): TurningStockSpec {
  return {
    stockOdMm: 34,
    stockIdMm: 10,
    stockLengthMm: 60,
    frontFaceAllowanceMm: 0.5,
    chuckClearanceZMm: -40,
    machineStyle: 'conventional-chuck',
    materialId: 'al-6061-t6',
    sourceTag: 'reference-default',
    ...overrides,
  };
}

describe('H-07 Turning Schema, Presets & Validators (Pure-TS)', () => {
  it('tags all shipped lathe machine and tool presets with sourceTag reference-default (OR-08)', () => {
    const machines = Object.values(TURNING_MACHINE_PRESETS);
    expect(machines.length).toBe(3);
    for (const m of machines) {
      expect(m.sourceTag).toBe('reference-default');
      expect(m.maxSpindleRpm).toBeGreaterThanOrEqual(3500);
      expect(m.name.length).toBeGreaterThan(5);
      expect(m.defaultCoordinateMode).toBe('diameter');
    }
    expect(TURNING_MACHINE_PRESETS['haas-st10-lathe'].dialect).toBe('haas-lathe');
    expect(TURNING_MACHINE_PRESETS['haas-st10-lathe'].maxSpindleRpm).toBe(6000);
    expect(TURNING_MACHINE_PRESETS['fanuc-0itf-swiss'].machineStyle).toBe('swiss-guide-bushing');
    expect(TURNING_MACHINE_PRESETS['fanuc-0itf-swiss'].guideBushingMaxStickoutRatio).toBe(3.0);
    expect(TURNING_MACHINE_PRESETS['linuxcnc-15l-lathe'].dialect).toBe('linuxcnc-lathe');
    expect(TURNING_MACHINE_PRESETS['linuxcnc-15l-lathe'].maxSpindleRpm).toBe(3500);

    expect(TURNING_TOOL_PRESETS.length).toBe(8);
    for (const tool of TURNING_TOOL_PRESETS) {
      expect(tool.sourceTag).toBe('reference-default');
      expect(() => validateTurningTool(tool)).not.toThrow();
    }
    expect(findTurningToolPreset('turn-od-cnmg-r04')?.toolNumber).toBe(1);
    expect(findTurningToolPreset('turn-od-cnmg-r04')?.noseRadiusMm).toBe(0.4);
    expect(findTurningToolPreset('turn-id-bore-8mm')?.tipQuadrant).toBe(2);
    expect(findTurningToolPreset('turn-parting-2mm')?.bladeWidthMm).toBe(2.0);
    expect(findTurningToolPreset('nonexistent-tool')).toBeUndefined();
  });

  it('returns exact NORTH-STAR precision profile tolerances', () => {
    expect(getTurningToleranceMm('horology')).toBe(1e-4);
    expect(getTurningToleranceMm('machining')).toBe(1e-3);
    expect(getTurningToleranceMm('leather')).toBe(5e-2);
  });

  it('validates boundary values and rejects invalid tool, profile, stock, thread, and program inputs with exact codes and fields', () => {
    const baseTool = findTurningToolPreset('turn-od-cnmg-r04')!;
    // Boundary-valid checks
    expect(() =>
      validateTurningTool({
        ...baseTool,
        toolNumber: 1,
        offsetRegister: 99,
        noseRadiusMm: 0,
        tipQuadrant: 1,
        leadAngleDeg: 179.5,
      }),
    ).not.toThrow();
    expect(() =>
      validateTurningTool({
        ...baseTool,
        toolNumber: 99,
        offsetRegister: 1,
        tipQuadrant: 8,
        bladeWidthMm: 1.5,
        minBoreDiameterMm: 4.0,
      }),
    ).not.toThrow();

    // Tool rejections
    expectCamError(() => validateTurningTool({ ...baseTool, toolNumber: 0 }), 'INVALID_TOOL_GEOMETRY', 'toolNumber');
    expectCamError(() => validateTurningTool({ ...baseTool, toolNumber: 100 }), 'INVALID_TOOL_GEOMETRY', 'toolNumber');
    expectCamError(() => validateTurningTool({ ...baseTool, toolNumber: 1.5 }), 'INVALID_TOOL_GEOMETRY', 'toolNumber');
    expectCamError(() => validateTurningTool({ ...baseTool, offsetRegister: 0 }), 'INVALID_TOOL_GEOMETRY', 'offsetRegister');
    expectCamError(() => validateTurningTool({ ...baseTool, offsetRegister: 100 }), 'INVALID_TOOL_GEOMETRY', 'offsetRegister');
    expectCamError(() => validateTurningTool({ ...baseTool, noseRadiusMm: -0.01 }), 'INVALID_TOOL_GEOMETRY', 'noseRadiusMm');
    expectCamError(() => validateTurningTool({ ...baseTool, noseRadiusMm: Number.NaN }), 'INVALID_TOOL_GEOMETRY', 'noseRadiusMm');
    expectCamError(() => validateTurningTool({ ...baseTool, tipQuadrant: 0 as TurningTipQuadrant }), 'INVALID_TOOL_GEOMETRY', 'tipQuadrant');
    expectCamError(() => validateTurningTool({ ...baseTool, tipQuadrant: 9 as TurningTipQuadrant }), 'INVALID_TOOL_GEOMETRY', 'tipQuadrant');
    expectCamError(() => validateTurningTool({ ...baseTool, leadAngleDeg: 0 }), 'INVALID_TOOL_GEOMETRY', 'leadAngleDeg');
    expectCamError(() => validateTurningTool({ ...baseTool, leadAngleDeg: 180 }), 'INVALID_TOOL_GEOMETRY', 'leadAngleDeg');
    expectCamError(() => validateTurningTool({ ...baseTool, maxCutDepthMm: 0 }), 'INVALID_TOOL_GEOMETRY', 'maxCutDepthMm');
    expectCamError(() => validateTurningTool({ ...baseTool, kind: 'parting', bladeWidthMm: undefined }), 'INVALID_TOOL_GEOMETRY', 'bladeWidthMm');
    expectCamError(() => validateTurningTool({ ...baseTool, kind: 'groove', bladeWidthMm: -1 }), 'INVALID_TOOL_GEOMETRY', 'bladeWidthMm');
    expectCamError(() => validateTurningTool({ ...baseTool, bladeWidthMm: 0 }), 'INVALID_TOOL_GEOMETRY', 'bladeWidthMm');
    expectCamError(() => validateTurningTool({ ...baseTool, minBoreDiameterMm: 0 }), 'INVALID_TOOL_GEOMETRY', 'minBoreDiameterMm');

    // Profile rejections
    const prof = makeSteppedShaftProfile();
    expect(() => validateTurningProfile(prof)).not.toThrow();
    expectCamError(() => validateTurningProfile({ ...prof, odSegments: [] }), 'INVALID_SURFACE', 'odSegments');
    expectCamError(() => validateTurningProfile({ ...prof, zFrontMm: -30 }), 'INVALID_SURFACE', 'zBackMm');
    expectCamError(() => validateTurningProfile({ ...prof, zFrontMm: -35 }), 'INVALID_SURFACE', 'zBackMm');
    expectCamError(() => validateTurningProfile({ ...prof, maxOdMm: 0 }), 'INVALID_SURFACE', 'maxOdMm');
    expectCamError(() => validateTurningProfile({ ...prof, minIdMm: -1 }), 'INVALID_SURFACE', 'profile.minIdMm');
    expectCamError(() => validateTurningProfile({ ...prof, minIdMm: 30 }), 'INVALID_SURFACE', 'minIdMm');
    expectCamError(
      () => validateTurningProfile({ ...prof, idSegments: [{ kind: 'line', r0Mm: -1, z0Mm: 0, r1Mm: 6, z1Mm: -5 }] }),
      'INVALID_SURFACE',
      'idSegments[0].r0Mm',
    );
    expectCamError(
      () => validateTurningProfileSegment({ kind: 'line', r0Mm: -1, z0Mm: 0, r1Mm: 5, z1Mm: -5 }, 'badLine'),
      'INVALID_SURFACE',
      'badLine.r0Mm',
    );
    expectCamError(
      () => validateTurningProfileSegment({ kind: 'line', r0Mm: 1, z0Mm: Number.POSITIVE_INFINITY, r1Mm: 5, z1Mm: -5 }, 'infLine'),
      'INVALID_SURFACE',
      'infLine.z0Mm',
    );
    expectCamError(
      () =>
        validateTurningProfileSegment(
          { kind: 'arc', r0Mm: 10, z0Mm: -10, r1Mm: 12, z1Mm: -12, centerRMm: 12, centerZMm: -10, radiusMm: 0, cwInXZ: true },
          'zeroArc',
        ),
      'INVALID_SURFACE',
      'zeroArc.radiusMm',
    );
    expectCamError(
      () =>
        validateTurningProfileSegment(
          { kind: 'arc', r0Mm: 10, z0Mm: -10, r1Mm: 15, z1Mm: -12, centerRMm: 12, centerZMm: -10, radiusMm: 2, cwInXZ: true },
          'badArc',
        ),
      'INVALID_SURFACE',
      'badArc',
    );

    // Stock rejections + boundaries
    const stock = makeMachiningStock();
    expect(() => validateTurningStock({ ...stock, stockIdMm: 0, frontFaceAllowanceMm: 0 }, prof)).not.toThrow();
    expect(() => validateTurningStock({ ...stock, stockOdMm: 30, chuckClearanceZMm: -30 }, prof)).not.toThrow();
    expectCamError(() => validateTurningStock({ ...stock, stockOdMm: 0 }), 'INVALID_STOCK', 'stockOdMm');
    expectCamError(() => validateTurningStock({ ...stock, stockLengthMm: 0 }), 'INVALID_STOCK', 'stockLengthMm');
    expectCamError(() => validateTurningStock({ ...stock, frontFaceAllowanceMm: -0.1 }), 'INVALID_STOCK', 'frontFaceAllowanceMm');
    expectCamError(() => validateTurningStock({ ...stock, stockIdMm: -1 }), 'INVALID_STOCK', 'stockIdMm');
    expectCamError(() => validateTurningStock({ ...stock, stockIdMm: 34 }), 'INVALID_STOCK', 'stockIdMm');
    expectCamError(() => validateTurningStock({ ...stock, guideBushingMaxStickoutRatio: 0 }), 'INVALID_STOCK', 'guideBushingMaxStickoutRatio');
    expectCamError(() => validateTurningStock({ ...stock, stockOdMm: 29.9 }, prof), 'INVALID_STOCK', 'stockOdMm');
    expectCamError(() => validateTurningStock({ ...stock, chuckClearanceZMm: -29.9 }, prof), 'INVALID_STOCK', 'chuckClearanceZMm');

    // Thread spec rejections + boundaries
    const th: TurningThreadSpec = { designation: 'M6x1.0', majorDiameterMm: 6, pitchMm: 1.0, zStartMm: -1, zEndMm: -10 };
    expect(() => validateTurningThreadSpec({ ...th, passCount: 1, springPassCount: 2, infeedAngleDeg: 0, leadInMm: 1 })).not.toThrow();
    expect(() => validateTurningThreadSpec({ ...th, infeedAngleDeg: 30 })).not.toThrow();
    expectCamError(() => validateTurningThreadSpec({ ...th, pitchMm: 0 }), 'INVALID_OPERATION', 'pitchMm');
    expectCamError(() => validateTurningThreadSpec({ ...th, majorDiameterMm: 0 }), 'INVALID_OPERATION', 'majorDiameterMm');
    expectCamError(() => validateTurningThreadSpec({ ...th, zStartMm: -10 }), 'INVALID_OPERATION', 'zEndMm');
    expectCamError(() => validateTurningThreadSpec({ ...th, threadDepthMm: 3.0 }), 'INVALID_OPERATION', 'threadDepthMm');
    expectCamError(() => validateTurningThreadSpec({ ...th, passCount: 0 }), 'INVALID_OPERATION', 'passCount');
    expectCamError(() => validateTurningThreadSpec({ ...th, springPassCount: 1 }), 'INVALID_OPERATION', 'springPassCount');
    expectCamError(() => validateTurningThreadSpec({ ...th, infeedAngleDeg: -1 }), 'INVALID_OPERATION', 'infeedAngleDeg');
    expectCamError(() => validateTurningThreadSpec({ ...th, infeedAngleDeg: 30.1 }), 'INVALID_OPERATION', 'infeedAngleDeg');
    expectCamError(() => validateTurningThreadSpec({ ...th, leadInMm: 0 }), 'INVALID_OPERATION', 'leadInMm');

    // Program rejections (empty operations, empty moves, invalid tool inside operation)
    expectCamError(
      () =>
        validateTurningProgram({
          id: 'empty',
          precisionProfile: 'machining',
          wcsOffset: 'G54',
          stock,
          profile: prof,
          operations: [],
          totalEstimatedTimeSec: 0,
          swissZoneCount: 1,
          warnings: [],
        }),
      'INVALID_OPERATION',
      'operations',
    );
    expectCamError(
      () =>
        validateTurningProgram({
          id: 'empty-moves',
          precisionProfile: 'machining',
          wcsOffset: 'G54',
          stock,
          profile: prof,
          operations: [
            {
              operationId: 'op1',
              name: 'Empty',
              kind: 'turn-face',
              tool: baseTool,
              moves: [],
              estimatedTimeSec: 0,
              diagnostics: [],
            },
          ],
          totalEstimatedTimeSec: 0,
          swissZoneCount: 1,
          warnings: [],
        }),
      'INVALID_OPERATION',
      'moves',
    );
    expectCamError(
      () =>
        validateTurningProgram({
          id: 'bad-op-tool',
          precisionProfile: 'machining',
          wcsOffset: 'G54',
          stock,
          profile: prof,
          operations: [
            {
              operationId: 'op1',
              name: 'BadTool',
              kind: 'turn-face',
              tool: { ...baseTool, toolNumber: 0 },
              moves: [{ kind: 'comment', text: 'x' }],
              estimatedTimeSec: 1,
              diagnostics: [],
            },
          ],
          totalEstimatedTimeSec: 1,
          swissZoneCount: 1,
          warnings: [],
        }),
      'INVALID_TOOL_GEOMETRY',
      'toolNumber',
    );
    expectCamError(
      () =>
        validateTurningProgram({
          id: 'bad-prog-profile',
          precisionProfile: 'machining',
          wcsOffset: 'G54',
          stock,
          profile: { ...prof, odSegments: [] },
          operations: [
            {
              operationId: 'op1',
              name: 'Ok',
              kind: 'turn-face',
              tool: baseTool,
              moves: [{ kind: 'comment', text: 'x' }],
              estimatedTimeSec: 1,
              diagnostics: [],
            },
          ],
          totalEstimatedTimeSec: 1,
          swissZoneCount: 1,
          warnings: [],
        }),
      'INVALID_SURFACE',
      'odSegments',
    );
    expectCamError(
      () =>
        validateTurningProgram({
          id: 'bad-prog-stock',
          precisionProfile: 'machining',
          wcsOffset: 'G54',
          stock: { ...stock, stockOdMm: 20 },
          profile: prof,
          operations: [
            {
              operationId: 'op1',
              name: 'Ok',
              kind: 'turn-face',
              tool: baseTool,
              moves: [{ kind: 'comment', text: 'x' }],
              estimatedTimeSec: 1,
              diagnostics: [],
            },
          ],
          totalEstimatedTimeSec: 1,
          swissZoneCount: 1,
          warnings: [],
        }),
      'INVALID_STOCK',
      'stockOdMm',
    );
  });
});

describe('H-07 2-Axis Turning Kinematics & EQ-CAM-008 Math (Pure-TS)', () => {
  it('enforces exact CSS G96/G50 RPM clamping at D = 20, 2, 0.2 mm to <= 1e-12', () => {
    const vc = 100;
    const nMax = 6000;
    expect(Math.abs(computeCssSpindleRpm(vc, 20, nMax) - 1591.5494309189535)).toBeLessThanOrEqual(1e-11);
    expect(computeCssSpindleRpm(vc, 2, nMax)).toBe(6000);
    expect(computeCssSpindleRpm(vc, 0.2, nMax)).toBe(6000);
    expect(computeCssSpindleRpm(100, 100, 6000)).toBeCloseTo(318.3098861838, 9);

    expectCamError(() => computeCssSpindleRpm(0, 10, 4000), 'INVALID_STEP_PARAMETER', 'vcMPerMin');
    expectCamError(() => computeCssSpindleRpm(100, 0, 4000), 'INVALID_STEP_PARAMETER', 'diameterMm');
    expectCamError(() => computeCssSpindleRpm(100, 10, 0), 'INVALID_STEP_PARAMETER', 'maxRpmClamp');
  });

  it('computes exact ISO 1832 TNR offset across all 8 quadrants and 45-deg chamfer (<= 1e-12 mm) plus concave Rf < rn trap', () => {
    const rn = 0.4;
    const cyl = computeTnrOffset(rn, 3, 0);
    expect(Math.abs(cyl.dRMm)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(cyl.dZMm - -0.4)).toBeLessThanOrEqual(1e-12);

    const face = computeTnrOffset(rn, 3, Math.PI / 2);
    expect(Math.abs(face.dRMm - -0.4)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(face.dZMm)).toBeLessThanOrEqual(1e-12);

    const chamfer = computeTnrOffset(rn, 3, Math.PI / 4);
    expect(Math.abs(chamfer.dRMm - -0.117157287525381)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(chamfer.dZMm - -0.117157287525381)).toBeLessThanOrEqual(1e-12);

    // Verify all 8 ISO 1832 quadrants exact sign pairs
    expect(getTurningQuadrantShift(1)).toEqual([1, 1]);
    expect(getTurningQuadrantShift(2)).toEqual([1, -1]);
    expect(getTurningQuadrantShift(3)).toEqual([-1, -1]);
    expect(getTurningQuadrantShift(4)).toEqual([-1, 1]);
    expect(getTurningQuadrantShift(5)).toEqual([0, 1]);
    expect(getTurningQuadrantShift(6)).toEqual([1, 0]);
    expect(getTurningQuadrantShift(7)).toEqual([0, -1]);
    expect(getTurningQuadrantShift(8)).toEqual([-1, 0]);

    const idCyl = computeTnrOffset(rn, 2, Math.PI);
    expect(Math.abs(idCyl.dRMm)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(idCyl.dZMm - -0.4)).toBeLessThanOrEqual(1e-12);
    expect(computeTnrOffset(0, 3, Math.PI / 4)).toEqual({ dRMm: 0, dZMm: 0 });

    expectCamError(() => computeTnrOffset(-0.1, 3, 0), 'INVALID_TOOL_GEOMETRY', 'noseRadiusMm');
    expectCamError(() => computeTnrOffset(0.2, 3, Number.NaN), 'INVALID_TOOL_GEOMETRY', 'outwardNormalRad');
    expectCamError(() => getTurningQuadrantShift(0 as TurningTipQuadrant), 'INVALID_TOOL_GEOMETRY', 'tipQuadrant');

    // Analytic fillet radius adjustment + concave under-radius rejection
    expect(Math.abs(computeTnrFilletRadius(2.0, 0.4, false) - 2.4)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(computeTnrFilletRadius(2.0, 0.4, true) - 1.6)).toBeLessThanOrEqual(1e-12);
    expect(computeTnrFilletRadius(0.4, 0.4, true)).toBe(0);
    expect(computeTnrFilletRadius(0.4, 0, true)).toBe(0.4);
    expectCamError(() => computeTnrFilletRadius(0.35, 0.4, true), 'INVALID_TOOL_GEOMETRY', 'noseRadiusMm');
    expectCamError(() => computeTnrFilletRadius(0, 0.4, false), 'INVALID_TOOL_GEOMETRY', 'filletRadiusMm');
    expectCamError(() => computeTnrFilletRadius(1.0, -0.1, false), 'INVALID_TOOL_GEOMETRY', 'noseRadiusMm');
  });

  it('computes constant-chip-area 60-deg threading passes for M6x1.0 and NIHS S0.9x0.225 (variance <= 1e-12 mm^2)', () => {
    // Pin exact literal ISO 68-1 factor (kills arithmetic mutations on the constant itself!)
    expect(Math.abs(ISO_68_1_EXTERNAL_THREAD_DEPTH_FACTOR - 0.6134346610139773)).toBeLessThanOrEqual(1e-12);

    const m6: TurningThreadSpec = {
      designation: 'M6x1.0',
      majorDiameterMm: 6.0,
      pitchMm: 1.0,
      zStartMm: -1.0,
      zEndMm: -12.0,
      passCount: 6,
      springPassCount: 2,
    };
    const m6Passes = computeConstantChipAreaThreadPasses(m6);
    expect(m6Passes.length).toBe(8);
    const roughM6 = m6Passes.filter((p) => !p.isSpringPass);
    const springM6 = m6Passes.filter((p) => p.isSpringPass);
    expect(roughM6.length).toBe(6);
    expect(springM6.length).toBe(2);

    const hExt = 0.6134346610139773;
    const expectedArea = (hExt * hExt * Math.tan(Math.PI / 6)) / 6;
    let prevD = 0;
    for (let i = 0; i < roughM6.length; i += 1) {
      const p = roughM6[i]!;
      expect(p.passIndex).toBe(i + 1);
      const expectedD = hExt * Math.sqrt((i + 1) / 6);
      expect(Math.abs(p.cumulativeDepthMm - expectedD)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(p.incrementalDepthMm - (expectedD - prevD))).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(p.cutRadiusMm - (3.0 - expectedD))).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(p.chipAreaMm2 - expectedArea)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(p.axialShiftZMm - expectedD * Math.tan((29.5 * Math.PI) / 180))).toBeLessThanOrEqual(1e-12);
      prevD = expectedD;
    }
    expect(springM6[0]!.passIndex).toBe(7);
    expect(springM6[1]!.passIndex).toBe(8);
    expect(Math.abs(springM6[0]!.cumulativeDepthMm - hExt)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(springM6[0]!.cutRadiusMm - (3.0 - hExt))).toBeLessThanOrEqual(1e-12);
    expect(springM6[0]!.incrementalDepthMm).toBe(0);
    expect(springM6[0]!.chipAreaMm2).toBe(0);

    // NIHS 06-10 miniature watch screw S0.9 x 0.225 mm (auto passCount)
    const nihs: TurningThreadSpec = {
      designation: 'S0.9x0.225 (NIHS 06-10)',
      majorDiameterMm: 0.9,
      pitchMm: 0.225,
      zStartMm: -0.5,
      zEndMm: -3.5,
      threadDepthMm: 0.135,
    };
    const nihsPasses = computeConstantChipAreaThreadPasses(nihs);
    const roughNihs = nihsPasses.filter((p) => !p.isSpringPass);
    expect(roughNihs.length).toBe(6); // ceil((0.135 / 0.05625)^2) = ceil(5.76) = 6
    expect(nihsPasses.filter((p) => p.isSpringPass).length).toBe(2);
    const areas = roughNihs.map((p) => p.chipAreaMm2);
    expect(Math.max(...areas) - Math.min(...areas)).toBeLessThanOrEqual(1e-12);
  });

  it('partitions slender Swiss arbors (L/D = 8.75) into sequential Z-zones <= 3*D and evaluates OD/ID lines & convex/concave arcs', () => {
    const zones = computeSwissZones(0, -14.0, 1.6, 3.0);
    expect(zones.length).toBe(3);
    expect(zones[0]).toEqual({ zoneIndex: 0, zFrontMm: 0, zBackMm: -14 / 3, lengthMm: 14 / 3 });
    expect(zones[1]!.zoneIndex).toBe(1);
    expect(zones[2]!.zBackMm).toBe(-14.0);
    for (const z of zones) {
      expect(z.lengthMm).toBeCloseTo(14 / 3, 9);
      expect(z.lengthMm).toBeLessThanOrEqual(3.0 * 1.6 + 1e-9);
    }
    expect(computeSwissZones(0, -4.0, 2.0).length).toBe(1);

    expectCamError(() => computeSwissZones(-5, 0, 2), 'INVALID_SURFACE', 'zBackMm');
    expectCamError(() => computeSwissZones(0, -5, 0), 'INVALID_STOCK', 'stockOdMm');
    expectCamError(() => computeSwissZones(0, -5, 2, 0), 'INVALID_STOCK', 'guideBushingMaxStickoutRatio');

    const prof = makeSteppedShaftProfile();
    expect(evaluateTurningProfileRadiusAtZ(prof.odSegments, 0, 'od')).toBeCloseTo(9, 9);
    expect(evaluateTurningProfileRadiusAtZ(prof.odSegments, -0.5, 'od')).toBeCloseTo(9.5, 9);
    expect(evaluateTurningProfileRadiusAtZ(prof.odSegments, -14.0, 'od')).toBeCloseTo(12 - Math.sqrt(3), 6);
    expect(evaluateTurningProfileRadiusAtZ(prof.odSegments, -15.0, 'od')).toBeCloseTo(15, 9);
    expect(evaluateTurningProfileRadiusAtZ(prof.odSegments, -50, 'od')).toBeNull();
    expect(evaluateTurningProfileRadiusAtZ(prof.idSegments, -10, 'id')).toBeCloseTo(6, 9);
    expect(evaluateSegmentRadiiAtZ(prof.odSegments[3]!, -100)).toEqual([]);

    // Convex OD arc evaluation (cwInXZ: false, center at (8, -2), radius 2, from (8, 0) to (10, -2))
    const convexArc = {
      kind: 'arc' as const,
      r0Mm: 8,
      z0Mm: 0,
      r1Mm: 10,
      z1Mm: -2,
      centerRMm: 8,
      centerZMm: -2,
      radiusMm: 2,
      cwInXZ: false,
    };
    expect(evaluateSegmentRadiiAtZ(convexArc, -1)[0]).toBeCloseTo(8 + Math.sqrt(3), 6);
    expect(evaluateSegmentRadiiAtZ(convexArc, -2)[0]).toBeCloseTo(10, 6);
  });

  it('verifies exact TNR finish contour geometry (45-deg chamfer, convex roll, concave trim, concave & convex fillets, Rf===rn collapse)', () => {
    const odTool = findTurningToolPreset('turn-od-cnmg-r04')!; // r_n = 0.4, Q = 3
    const stock = makeMachiningStock();

    // 1. Sharp 90° concave shoulder + 45° chamfer + concave fillet
    const prof = makeSteppedShaftProfile();
    const fin = generateTurningOperation({
      operationId: 'fin-exact',
      name: 'Exact TNR Finish',
      kind: 'turn-od-finish',
      tool: odTool,
      stock,
      profile: prof,
      feedMmPerRev: 0.05,
    });
    const arcs = fin.moves.filter((m) => m.kind === 'arc-cw' || m.kind === 'arc-ccw');
    // Convex nose-roll arcs at front chamfer corners (G03) + concave R2.0 fillet adjusted to R1.6 (G02)
    const concaveArc = arcs.find((m) => m.kind === 'arc-cw')!;
    expect(concaveArc).toBeDefined();
    expect(Math.hypot(concaveArc.centerOffsetRMm!, concaveArc.centerOffsetZMm!)).toBeCloseTo(1.6, 6);
    // Endpoint of concave fillet on shoulder face: R = 12 - 0.4 = 11.6, Z = -15.0
    expect(concaveArc.rMm).toBeCloseTo(11.6, 6);
    expect(concaveArc.zMm).toBeCloseTo(-15.0, 6);
    // Final cylinder end: R = 15, Z = -30 - 0.4 = -30.4
    const lastLinear = [...fin.moves].reverse().find((m) => m.kind === 'linear')!;
    expect(lastLinear.rMm).toBeCloseTo(15.0, 6);
    expect(lastLinear.zMm).toBeCloseTo(-30.4, 6);

    // 2. Convex corner fillet (G03, R_f = 2.0 -> R_f + r_n = 2.4) + sharp concave 90° shoulder trim + Rf === rn collapse
    const comboProfile: TurningProfile2D = {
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
        { kind: 'line', r0Mm: 10, z0Mm: -2, r1Mm: 10, z1Mm: -10 },
        { kind: 'line', r0Mm: 10, z0Mm: -10, r1Mm: 13, z1Mm: -10 },
        { kind: 'line', r0Mm: 13, z0Mm: -10, r1Mm: 13, z1Mm: -15.6 },
        {
          kind: 'arc',
          r0Mm: 13,
          z0Mm: -15.6,
          r1Mm: 13.4,
          z1Mm: -16.0,
          centerRMm: 13.4,
          centerZMm: -15.6,
          radiusMm: 0.4,
          cwInXZ: true,
        },
        { kind: 'line', r0Mm: 13.4, z0Mm: -16.0, r1Mm: 15, z1Mm: -16.0 },
        { kind: 'line', r0Mm: 15, z0Mm: -16.0, r1Mm: 15, z1Mm: -25 },
      ],
      idSegments: [],
      zFrontMm: 0,
      zBackMm: -25,
      maxOdMm: 30,
      minIdMm: 0,
    };
    const comboFin = generateTurningOperation({
      operationId: 'fin-combo',
      name: 'Combo Finish',
      kind: 'turn-od-finish',
      tool: odTool,
      stock: makeMachiningStock({ stockIdMm: 0 }),
      profile: comboProfile,
    });
    const convexFinArc = comboFin.moves.find((m) => m.kind === 'arc-ccw')!;
    expect(convexFinArc).toBeDefined();
    expect(Math.hypot(convexFinArc.centerOffsetRMm!, convexFinArc.centerOffsetZMm!)).toBeCloseTo(2.4, 6);
    // Sharp concave shoulder (10, -10) trimmed exactly to virtual tip (10, -10)
    expect(
      comboFin.moves.some(
        (m) => m.kind === 'linear' && Math.abs((m.rMm ?? -1) - 10) < 1e-6 && Math.abs((m.zMm ?? 0) - -10) < 1e-6,
      ),
    ).toBe(true);
  });

  it('generates all 8 turning operations including undercut guards (OD & ID), bladeWidthMm parting comp, Swiss zone arc clipping, and error traps', () => {
    const prof = makeSteppedShaftProfile();
    const stock = makeMachiningStock();
    const odTool = findTurningToolPreset('turn-od-cnmg-r04')!;
    const idTool = findTurningToolPreset('turn-id-bore-8mm')!;
    const grooveTool = findTurningToolPreset('turn-groove-2mm')!;
    const threadTool = findTurningToolPreset('turn-thread-60deg')!;
    const partingTool = findTurningToolPreset('turn-parting-2mm')!;

    const prog = generateTurningProgram({
      id: 'SHAFT-TEST',
      precisionProfile: 'machining',
      wcsOffset: 'G55',
      stock,
      profile: prof,
      odTool,
      idTool,
      grooveTool,
      threadTool,
      partingTool,
      includeIdBore: true,
      coolant: 'mist',
      grooves: [{ zFrontMm: -10, zBackMm: -13, bottomRadiusMm: 8.5, topRadiusMm: 10, chamferMm: 0.2 }],
      threads: [{ designation: 'M20x1.5', majorDiameterMm: 20, pitchMm: 1.5, zStartMm: -1.5, zEndMm: -9.5 }],
      parting: { zPartBackMm: -30, outerRadiusMm: 15, innerRadiusMm: 6, chamferMm: 0.3, bladeDatumEdge: 'left' },
    });
    expect(prog.wcsOffset).toBe('G55');
    expect(prog.swissZoneCount).toBe(1);
    expect(prog.operations.map((o) => o.kind)).toEqual([
      'turn-face',
      'turn-od-rough',
      'turn-od-finish',
      'turn-od-groove',
      'turn-od-thread',
      'turn-id-rough',
      'turn-id-finish',
      'turn-parting',
    ]);
    expect(prog.warnings.some((w) => w.includes('REFERENCE-DEFAULT'))).toBe(true);
    expect(prog.totalEstimatedTimeSec).toBeGreaterThan(1);
    const sumSec = prog.operations.reduce((s, o) => s + o.estimatedTimeSec, 0);
    expect(Math.abs(prog.totalEstimatedTimeSec - sumSec)).toBeLessThanOrEqual(0.01);

    // Facing passes reach zFront = 0 and end at stockIdR = 5
    const faceOp = prog.operations.find((o) => o.kind === 'turn-face')!;
    expect(faceOp.moves.some((m) => m.kind === 'coolant' && m.coolant === 'mist')).toBe(true);
    const faceCuts = faceOp.moves.filter((m) => m.kind === 'linear' && m.role === 'rough');
    expect(faceCuts.length).toBe(1);
    expect(faceCuts[0]!.zMm).toBeCloseTo(0, 6);
    expect(faceCuts[0]!.rMm).toBeCloseTo(5, 6);

    // Roughing uses monotone Z cuts with 45° retract
    const roughOp = prog.operations.find((o) => o.kind === 'turn-od-rough')!;
    const roughCuts = roughOp.moves.filter((m) => m.kind === 'linear' && m.role === 'rough');
    expect(roughCuts.length).toBeGreaterThanOrEqual(4);
    expect(roughOp.moves.some((m) => m.kind === 'linear' && m.role === 'retract')).toBe(true);

    // Threading uses G97 ONLY and populates exact threadCycleMeta (C1)
    const threadOp = prog.operations.find((o) => o.kind === 'turn-od-thread')!;
    expect(threadOp.moves.some((m) => m.kind === 'spindle-rpm')).toBe(true);
    expect(threadOp.moves.some((m) => m.kind === 'spindle-css')).toBe(false);
    expect(threadOp.moves.filter((m) => m.kind === 'thread-pass').length).toBeGreaterThanOrEqual(6);
    expect(threadOp.threadCycleMeta).toBeDefined();
    expect(threadOp.threadCycleMeta!.majorRadiusMm).toBeCloseTo(10.0, 9);
    expect(threadOp.threadCycleMeta!.springPassCount).toBe(2);
    expect(threadOp.threadCycleMeta!.clearanceRadiusMm).toBeGreaterThan(10.0);

    // Groove multi-step + chamfer
    const grooveOp = prog.operations.find((o) => o.kind === 'turn-od-groove')!;
    expect(grooveOp.moves.some((m) => m.role === 'chamfer')).toBe(true);
    expect(grooveOp.moves.filter((m) => m.role === 'groove').length).toBeGreaterThanOrEqual(4);

    // Parting bladeWidthMm compensation (C2: 'left' chuck-side edge default -> -32, 'right' part-side edge -> -30)
    const partOp = prog.operations.find((o) => o.kind === 'turn-parting')!;
    expect(partOp.moves.some((m) => m.role === 'chamfer')).toBe(true);
    for (const pm of partOp.moves.filter((m) => m.role === 'parting')) {
      expect(pm.zMm).toBeCloseTo(-32.0, 9);
    }
    const rightPart = generateTurningOperation({
      operationId: 'part-right',
      name: 'Part Right',
      kind: 'turn-parting',
      tool: partingTool,
      stock,
      profile: prof,
      parting: { zPartBackMm: -30, outerRadiusMm: 15, innerRadiusMm: 6, bladeDatumEdge: 'right' },
    });
    expect(rightPart.moves.find((m) => m.role === 'parting')?.zMm).toBeCloseTo(-30.0, 9);

    // OD & ID non-monotone undercut guards
    const undercutProfile: TurningProfile2D = {
      odSegments: [
        { kind: 'line', r0Mm: 10, z0Mm: 0, r1Mm: 10, z1Mm: -5 },
        { kind: 'line', r0Mm: 10, z0Mm: -5, r1Mm: 8, z1Mm: -5 },
        { kind: 'line', r0Mm: 8, z0Mm: -5, r1Mm: 8, z1Mm: -8 },
        { kind: 'line', r0Mm: 8, z0Mm: -8, r1Mm: 10, z1Mm: -8 },
        { kind: 'line', r0Mm: 10, z0Mm: -8, r1Mm: 10, z1Mm: -15 },
      ],
      idSegments: [
        { kind: 'line', r0Mm: 6, z0Mm: 0, r1Mm: 6, z1Mm: -5 },
        { kind: 'line', r0Mm: 6, z0Mm: -5, r1Mm: 7.5, z1Mm: -5 },
        { kind: 'line', r0Mm: 7.5, z0Mm: -5, r1Mm: 7.5, z1Mm: -8 },
        { kind: 'line', r0Mm: 7.5, z0Mm: -8, r1Mm: 6, z1Mm: -8 },
        { kind: 'line', r0Mm: 6, z0Mm: -8, r1Mm: 6, z1Mm: -15 },
      ],
      zFrontMm: 0,
      zBackMm: -15,
      maxOdMm: 20,
      minIdMm: 12,
    };
    const ucStock = makeMachiningStock({ stockOdMm: 24, stockIdMm: 10, chuckClearanceZMm: -25 });
    const ucOdRough = generateTurningOperation({
      operationId: 'uc-od-rough',
      name: 'UC OD Rough',
      kind: 'turn-od-rough',
      tool: odTool,
      stock: ucStock,
      profile: undercutProfile,
    });
    expect(ucOdRough.diagnostics.length).toBe(1);
    const ucOdFin = generateTurningOperation({
      operationId: 'uc-od-fin',
      name: 'UC OD Fin',
      kind: 'turn-od-finish',
      tool: odTool,
      stock: ucStock,
      profile: undercutProfile,
    });
    expect(ucOdFin.diagnostics.length).toBe(1);
    const ucIdRough = generateTurningOperation({
      operationId: 'uc-id-rough',
      name: 'UC ID Rough',
      kind: 'turn-id-rough',
      tool: idTool,
      stock: ucStock,
      profile: undercutProfile,
    });
    expect(ucIdRough.moves.some((m) => m.role === 'rough')).toBe(true);

    // Swiss multi-zone clipping across an arc + optional include flags false
    const horologyOdTool = findTurningToolPreset('turn-od-horology-r005')!;
    const horologyPartTool = findTurningToolPreset('turn-parting-horology-05mm')!;
    const arcSpanProfile: TurningProfile2D = {
      odSegments: [
        { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: 0.4, z1Mm: 0 },
        { kind: 'line', r0Mm: 0.4, z0Mm: 0, r1Mm: 0.4, z1Mm: -4.4 },
        {
          kind: 'arc',
          r0Mm: 0.4,
          z0Mm: -4.4,
          r1Mm: 0.8,
          z1Mm: -4.8,
          centerRMm: 0.8,
          centerZMm: -4.4,
          radiusMm: 0.4,
          cwInXZ: true,
        },
        { kind: 'line', r0Mm: 0.8, z0Mm: -4.8, r1Mm: 0.8, z1Mm: -14 },
      ],
      idSegments: [],
      zFrontMm: 0,
      zBackMm: -14,
      maxOdMm: 1.6,
      minIdMm: 0,
    };
    const swissProg = generateTurningProgram({
      id: 'SWISS-ARBOR',
      precisionProfile: 'horology',
      stock: {
        stockOdMm: 1.6,
        stockLengthMm: 40,
        frontFaceAllowanceMm: 0.2,
        chuckClearanceZMm: -20,
        machineStyle: 'swiss-guide-bushing',
        guideBushingMaxStickoutRatio: 3.0,
        materialId: 'brass-c36000',
        sourceTag: 'owner-calibrated',
      },
      profile: arcSpanProfile,
      odTool: horologyOdTool,
      partingTool: horologyPartTool,
      parting: { zPartBackMm: -14, outerRadiusMm: 0.8, bladeDatumEdge: 'left' },
    });
    expect(swissProg.swissZoneCount).toBe(3);
    expect(swissProg.warnings.some((w) => w.includes('REFERENCE-DEFAULT'))).toBe(false);
    expect(swissProg.operations.filter((o) => o.kind === 'turn-od-finish').length).toBe(3);
    expect(swissProg.operations[swissProg.operations.length - 1]!.swissZoneIndex).toBe(2);

    // Optional includeFacing/includeOdRough/includeOdFinish = false
    const finOnly = generateTurningProgram({
      id: 'FIN-ONLY',
      precisionProfile: 'machining',
      stock,
      profile: prof,
      odTool,
      includeFacing: false,
      includeOdRough: false,
      includeOdFinish: true,
    });
    expect(finOnly.operations.map((o) => o.kind)).toEqual(['turn-od-finish']);

    // Operation-level parameter & safety error rejections
    const oversizedTool: TurningToolSpec = { ...odTool, noseRadiusMm: 2.5 };
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'bad-fillet',
          name: 'Bad Fillet',
          kind: 'turn-od-finish',
          tool: oversizedTool,
          stock,
          profile: prof,
        }),
      'INVALID_TOOL_GEOMETRY',
      'noseRadiusMm',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'bad-vc',
          name: 'Bad Vc',
          kind: 'turn-face',
          tool: odTool,
          stock,
          profile: prof,
          surfaceSpeedMPerMin: 0,
        }),
      'INVALID_STEP_PARAMETER',
      'surfaceSpeedMPerMin',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'bad-ur',
          name: 'Bad uR',
          kind: 'turn-od-rough',
          tool: odTool,
          stock,
          profile: prof,
          finishAllowanceRMm: -0.1,
        }),
      'INVALID_STEP_PARAMETER',
      'finishAllowanceRMm',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'bad-uz',
          name: 'Bad uZ',
          kind: 'turn-od-rough',
          tool: odTool,
          stock,
          profile: prof,
          finishAllowanceZMm: -0.1,
        }),
      'INVALID_STEP_PARAMETER',
      'finishAllowanceZMm',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'no-thread',
          name: 'No Thread',
          kind: 'turn-od-thread',
          tool: threadTool,
          stock,
          profile: prof,
        }),
      'INVALID_OPERATION',
      'thread',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'no-groove',
          name: 'No Groove',
          kind: 'turn-od-groove',
          tool: grooveTool,
          stock,
          profile: prof,
        }),
      'INVALID_OPERATION',
      'groove',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'narrow-groove',
          name: 'Narrow Groove',
          kind: 'turn-od-groove',
          tool: grooveTool,
          stock,
          profile: prof,
          groove: { zFrontMm: -10, zBackMm: -11, bottomRadiusMm: 8, topRadiusMm: 10 },
        }),
      'INVALID_TOOL_GEOMETRY',
      'bladeWidthMm',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'bad-groove-r',
          name: 'Bad Groove R',
          kind: 'turn-od-groove',
          tool: grooveTool,
          stock,
          profile: prof,
          groove: { zFrontMm: -10, zBackMm: -13, bottomRadiusMm: 10, topRadiusMm: 9 },
        }),
      'INVALID_OPERATION',
      'groove',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'no-id-segs',
          name: 'No ID Segs',
          kind: 'turn-id-rough',
          tool: idTool,
          stock,
          profile: { ...prof, idSegments: [] },
        }),
      'INVALID_OPERATION',
      'idSegments',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'no-pilot',
          name: 'No Pilot',
          kind: 'turn-id-rough',
          tool: idTool,
          stock: makeMachiningStock({ stockIdMm: 0 }),
          profile: prof,
        }),
      'INVALID_STOCK',
      'stockIdMm',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'small-pilot',
          name: 'Small Pilot',
          kind: 'turn-id-rough',
          tool: idTool,
          stock: makeMachiningStock({ stockIdMm: 6 }),
          profile: prof,
        }),
      'INVALID_TOOL_GEOMETRY',
      'minBoreDiameterMm',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'no-parting',
          name: 'No Parting',
          kind: 'turn-parting',
          tool: partingTool,
          stock,
          profile: prof,
        }),
      'INVALID_OPERATION',
      'parting',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'bad-part-r',
          name: 'Bad Part R',
          kind: 'turn-parting',
          tool: partingTool,
          stock,
          profile: prof,
          parting: { zPartBackMm: -30, outerRadiusMm: 5, innerRadiusMm: 6 },
        }),
      'INVALID_OPERATION',
      'parting',
    );
    expectCamError(
      () =>
        generateTurningOperation({
          operationId: 'chuck-crash-part',
          name: 'Chuck Crash Part',
          kind: 'turn-parting',
          tool: partingTool,
          stock: makeMachiningStock({ chuckClearanceZMm: -31 }),
          profile: prof,
          parting: { zPartBackMm: -30, outerRadiusMm: 15, bladeDatumEdge: 'left' },
        }),
      'KINEMATICS_LIMIT_EXCEEDED',
      'chuckClearanceZMm',
    );
  });

  it('pins exact facing, roughing, grooving, parting, ID boring, and cycle-time coordinates for EQ-CAM-008', () => {
    const odTool = findTurningToolPreset('turn-od-cnmg-r04')!;
    const idTool = findTurningToolPreset('turn-id-bore-8mm')!;
    const grooveTool = findTurningToolPreset('turn-groove-2mm')!;
    const partingTool = findTurningToolPreset('turn-parting-2mm')!;

    const simpleProf: TurningProfile2D = {
      odSegments: [
        { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: 10, z1Mm: 0 },
        { kind: 'line', r0Mm: 10, z0Mm: 0, r1Mm: 10, z1Mm: -10 },
        { kind: 'line', r0Mm: 10, z0Mm: -10, r1Mm: 14, z1Mm: -10 },
        { kind: 'line', r0Mm: 14, z0Mm: -10, r1Mm: 14, z1Mm: -20 },
      ],
      idSegments: [{ kind: 'line', r0Mm: 7, z0Mm: 0, r1Mm: 7, z1Mm: -20 }],
      zFrontMm: 0,
      zBackMm: -20,
      maxOdMm: 28,
      minIdMm: 14,
    };
    const stock = makeMachiningStock({
      stockOdMm: 30,
      stockIdMm: 10,
      frontFaceAllowanceMm: 1.0,
      chuckClearanceZMm: -30,
    });

    // Exact 2-pass facing (allowance = 1.0, doc = 0.5 -> Z=0.5, Z=0.0)
    const face = generateTurningOperation({
      operationId: 'face-2p',
      name: 'Face 2P',
      kind: 'turn-face',
      tool: odTool,
      stock,
      profile: simpleProf,
      surfaceSpeedMPerMin: 120,
      maxRpmClamp: 3000,
      feedMmPerRev: 0.1,
      depthOfCutMm: 0.5,
      retractMm: 0.5,
    });
    const faceCuts = face.moves.filter((m) => m.role === 'rough');
    expect(faceCuts.length).toBe(2);
    expect(faceCuts[0]!.zMm).toBeCloseTo(0.5, 6);
    expect(faceCuts[1]!.zMm).toBeCloseTo(0.0, 6);
    expect(faceCuts[0]!.rMm).toBeCloseTo(5.0, 6);
    expect(faceCuts[0]!.feedMmPerRev).toBeCloseTo(0.1, 6);
    expect(face.estimatedTimeSec).toBeGreaterThan(2.0);
    expect(face.estimatedTimeSec).toBeLessThan(15.0);

    // Exact OD roughing pass coordinates: stockR=15 -> targetMinR=10.2 (radialRemove=4.8, doc=1.2 -> 4 passes at R=13.8, 12.6, 11.4, 10.2)
    const rough = generateTurningOperation({
      operationId: 'rough-4p',
      name: 'Rough 4P',
      kind: 'turn-od-rough',
      tool: odTool,
      stock,
      profile: simpleProf,
      surfaceSpeedMPerMin: 120,
      maxRpmClamp: 3000,
      feedMmPerRev: 0.2,
      depthOfCutMm: 1.2,
      finishAllowanceRMm: 0.2,
      finishAllowanceZMm: 0.1,
      retractMm: 0.5,
    });
    const roughCuts = rough.moves.filter((m) => m.kind === 'linear' && m.role === 'rough');
    expect(roughCuts.length).toBe(4);
    expect(roughCuts.map((m) => Number(m.rMm!.toFixed(3)))).toEqual([13.8, 12.6, 11.4, 10.2]);
    // All 4 passes stop ahead of the R=14 shoulder at Z=-10 + uZ (-9.9)
    for (const c of roughCuts) {
      expect(c.zMm!).toBeGreaterThan(-10.0);
      expect(c.zMm!).toBeLessThan(-9.5);
    }
    const roughRetracts = rough.moves.filter((m) => m.kind === 'linear' && m.role === 'retract');
    expect(roughRetracts.length).toBe(4);
    expect(roughRetracts[0]!.rMm).toBeCloseTo(14.3, 4);

    // Exact ID roughing (stockIdR=5 -> targetMaxR=6.8, doc=0.9 -> 2 passes at R=5.9, 6.8)
    const idRough = generateTurningOperation({
      operationId: 'id-rough-2p',
      name: 'ID Rough 2P',
      kind: 'turn-id-rough',
      tool: idTool,
      stock,
      profile: simpleProf,
      depthOfCutMm: 0.9,
      finishAllowanceRMm: 0.2,
    });
    const idCuts = idRough.moves.filter((m) => m.kind === 'linear' && m.role === 'rough');
    expect(idCuts.length).toBe(2);
    expect(idCuts[0]!.rMm).toBeCloseTo(5.9, 6);
    expect(idCuts[1]!.rMm).toBeCloseTo(6.8, 6);
    expect(idCuts[1]!.zMm).toBeCloseTo(-20.0, 6);

    // Exact groove stepping: width=4.0, bladeW=2.0 -> span=2.0, stepCount=2 -> Z positions [-12, -13, -14]
    const groove = generateTurningOperation({
      operationId: 'groove-exact',
      name: 'Groove Exact',
      kind: 'turn-od-groove',
      tool: grooveTool,
      stock,
      profile: simpleProf,
      groove: { zFrontMm: -10, zBackMm: -14, bottomRadiusMm: 8, topRadiusMm: 10, peckDepthMm: 1.0, chamferMm: 0.3 },
    });
    const grooveZs = [...new Set(groove.moves.filter((m) => m.role === 'groove').map((m) => Number(m.zMm!.toFixed(3))))];
    expect(grooveZs).toEqual([-12, -13, -14]);
    const grooveRs = groove.moves.filter((m) => m.role === 'groove').map((m) => Number(m.rMm!.toFixed(3)));
    expect(grooveRs).toEqual([9, 8, 9, 8, 9, 8]);
    // Exactly 1 intermediate peck retract + 1 final retract per Z step (3 * 2 = 6 retract rapids)
    expect(groove.moves.filter((m) => m.kind === 'rapid' && m.role === 'retract').length).toBe(7);

    // Exact parting peck steps: outerR=14 -> innerR=7, peck=3.5 -> 2 plunges at R=10.5, 7.0 at Z=-22
    const parting = generateTurningOperation({
      operationId: 'part-exact',
      name: 'Part Exact',
      kind: 'turn-parting',
      tool: partingTool,
      stock,
      profile: simpleProf,
      parting: { zPartBackMm: -20, outerRadiusMm: 14, innerRadiusMm: 7, peckDepthMm: 3.5, chamferMm: 0.25 },
    });
    const partPlunges = parting.moves.filter((m) => m.role === 'parting');
    expect(partPlunges.map((m) => Number(m.rMm!.toFixed(3)))).toEqual([10.5, 7]);
    expect(partPlunges.every((m) => Math.abs(m.zMm! - -22) < 1e-9)).toBe(true);
    expect(parting.moves.filter((m) => m.kind === 'rapid' && m.role === 'retract').length).toBe(3);
    const chamferMove = parting.moves.find((m) => m.role === 'chamfer')!;
    expect(chamferMove.rMm).toBeCloseTo(13.75, 6);
    expect(chamferMove.zMm).toBeCloseTo(-22.0, 6);

    // Swiss multi-zone assignment of grooves & threads across zones 0, 1, 2
    const horologyOd = findTurningToolPreset('turn-od-horology-r005')!;
    const horologyGroove = findTurningToolPreset('turn-groove-horology-02mm')!;
    const horologyThread = findTurningToolPreset('turn-thread-60deg')!;
    const swissMulti = generateTurningProgram({
      id: 'SWISS-ZONES-ASSIGN',
      precisionProfile: 'horology',
      stock: {
        stockOdMm: 1.6,
        stockLengthMm: 40,
        frontFaceAllowanceMm: 0.1,
        chuckClearanceZMm: -20,
        machineStyle: 'swiss-guide-bushing',
        guideBushingMaxStickoutRatio: 3.0,
        materialId: 'brass-c36000',
        sourceTag: 'reference-default',
      },
      profile: {
        odSegments: [
          { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: 0.8, z1Mm: 0 },
          { kind: 'line', r0Mm: 0.8, z0Mm: 0, r1Mm: 0.8, z1Mm: -14 },
        ],
        idSegments: [],
        zFrontMm: 0,
        zBackMm: -14,
        maxOdMm: 1.6,
        minIdMm: 0,
      },
      odTool: horologyOd,
      grooveTool: horologyGroove,
      threadTool: horologyThread,
      grooves: [
        { zFrontMm: -2.0, zBackMm: -2.3, bottomRadiusMm: 0.6, topRadiusMm: 0.8 },
        { zFrontMm: -7.0, zBackMm: -7.3, bottomRadiusMm: 0.6, topRadiusMm: 0.8 },
        { zFrontMm: -11.0, zBackMm: -11.3, bottomRadiusMm: 0.6, topRadiusMm: 0.8 },
      ],
      threads: [
        { designation: 'S0.9x0.225-A', majorDiameterMm: 0.9, pitchMm: 0.225, zStartMm: -0.5, zEndMm: -3.5, threadDepthMm: 0.135 },
        { designation: 'S0.9x0.225-B', majorDiameterMm: 0.9, pitchMm: 0.225, zStartMm: -5.5, zEndMm: -8.5, threadDepthMm: 0.135 },
      ],
    });
    const grooveOps = swissMulti.operations.filter((o) => o.kind === 'turn-od-groove');
    expect(grooveOps.map((o) => o.swissZoneIndex)).toEqual([0, 1, 2]);
    expect(grooveOps[0]!.name).toContain('(Swiss Zone 1/3)');
    expect(grooveOps[2]!.name).toContain('(Swiss Zone 3/3)');
    const threadOps = swissMulti.operations.filter((o) => o.kind === 'turn-od-thread');
    expect(threadOps.map((o) => o.swissZoneIndex)).toEqual([0, 1]);

    // Defect C3 regression: Monotone stepped ID bore (Ø16 -> Ø12 from Ø10 pilot) stops ahead of internal step (0 gouge!)
    const steppedIdProfile: TurningProfile2D = {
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
    const steppedIdRough = generateTurningOperation({
      operationId: 'stepped-id-rough',
      name: 'Stepped ID Bore Rough',
      kind: 'turn-id-rough',
      tool: idTool,
      stock: makeMachiningStock({ stockOdMm: 34, stockIdMm: 10, chuckClearanceZMm: -35 }),
      profile: steppedIdProfile,
      depthOfCutMm: 0.7,
      finishAllowanceRMm: 0.2,
      finishAllowanceZMm: 0.1,
    });
    const steppedIdCuts = steppedIdRough.moves.filter((m) => m.kind === 'linear' && m.role === 'rough');
    expect(steppedIdCuts.length).toBe(4); // stockIdR=5 -> targetMaxR=7.8, doc=0.7 -> [5.7, 6.4, 7.1, 7.8]
    expect(steppedIdCuts[0]!.rMm).toBeCloseTo(5.7, 6);
    expect(steppedIdCuts[0]!.zMm).toBeCloseTo(-25.0, 6); // clears Ø12 (R=6 - uR=0.2 = 5.8 >= 5.7) all the way through
    for (const c of steppedIdCuts.slice(1)) {
      expect(c.rMm!).toBeGreaterThan(5.8);
      // MUST stop ahead of Z=-12 internal shoulder preserving uZ=0.1 -> zCutEnd >= -11.9!
      expect(c.zMm!).toBeGreaterThan(-12.0);
      expect(c.zMm!).toBeLessThan(-11.4);
    }
  });
});
