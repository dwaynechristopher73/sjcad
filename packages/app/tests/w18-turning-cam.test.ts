import { describe, expect, it } from 'vitest';
import {
  findTurningToolPreset,
  generateTurningProgram,
  postProcessTurningProgram,
  TURNING_DIALECT_ORDER,
  verifyTurningBackPlot,
  type TurningBackPlotReport,
  type TurningProfile2D,
  type TurningStockSpec,
} from '@sjcad/cam';
import { fromCanonicalMm, toCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import {
  CAM_DIALECT_OPTIONS,
  CAM_STRATEGY_OPTIONS,
  CAM_TURNING_REF_BADGE_TEXT,
  formatTurningBackPlotSummary,
  validateCamGenerateInput,
  validateCamTurningInput,
} from '../src/ui/cam-panel.js';
import type {
  CamGenerateRequestParams,
  CamPostRequestParams,
  CamTurningGenerateParams,
} from '../src/worker/protocol.js';

function makeValidTurningParams(overrides?: Partial<CamTurningGenerateParams>): CamTurningGenerateParams {
  return {
    enabled: true,
    operation: 'turn-swiss-complete',
    machineStyle: 'swiss-guide-bushing',
    stockOdMm: 12,
    chuckClearanceZMm: -48,
    threadPitchMm: 1.0,
    grooveBladeWidthMm: 2.0,
    cssMPerMin: 150,
    maxRpmG50: 6000,
    ...overrides,
  };
}

describe('Wave 18 Phase 18B — H-07 Turning UI Contracts, Unit Parity & 52->52 RPC Compatibility', () => {
  it('preserves existing milling CAM_STRATEGY_OPTIONS (8) and CAM_DIALECT_OPTIONS (8) intact', () => {
    expect(CAM_STRATEGY_OPTIONS.map((s) => s.value)).toEqual([
      '2d-contour',
      '2d-adaptive',
      '3d-parallel',
      '3plus2-positional',
      '5-axis-swarf',
      'workholding-and-probing',
      'highspeed-trochoidal-sld',
      'holemaking-thread-tap',
    ]);
    expect(CAM_DIALECT_OPTIONS.map((d) => d.value)).toEqual([
      'haas-ngc',
      'linuxcnc-pathpilot',
      'grbl',
      'mach3-4',
      'fanuc',
      'siemens-sinumerik',
      'heidenhain-tnc',
      'hpgl-plt',
    ]);
    expect(CAM_TURNING_REF_BADGE_TEXT).toContain('reference-default');
    expect(CAM_TURNING_REF_BADGE_TEXT).toContain('TODO-OWNER');
  });

  it('validates H-07 turning parameters and delegates cleanly from validateCamGenerateInput', () => {
    const validTurning = makeValidTurningParams();
    expect(validateCamTurningInput(validTurning)).toEqual({ ok: true });

    const req: CamGenerateRequestParams = {
      toolId: 'endmill-flat-6mm',
      materialId: 'al-6061-t6',
      strategy: 'turn-swiss-complete',
      wcsOffset: 'G54',
      stepdownMm: 2.5,
      stepoverMm: 2.0,
      targetEngagementDeg: 45,
      turning: validTurning,
    };
    expect(validateCamGenerateInput(req)).toEqual({ ok: true });

    expect(validateCamTurningInput(makeValidTurningParams({ stockOdMm: 0 })).ok).toBe(false);
    expect(validateCamTurningInput(makeValidTurningParams({ stockOdMm: 600 })).ok).toBe(false);
    expect(validateCamTurningInput(makeValidTurningParams({ chuckClearanceZMm: 0 })).ok).toBe(false);
    expect(validateCamTurningInput(makeValidTurningParams({ chuckClearanceZMm: -1 })).ok).toBe(false);
    expect(validateCamTurningInput(makeValidTurningParams({ threadPitchMm: 0 })).ok).toBe(false);
    expect(validateCamTurningInput(makeValidTurningParams({ grooveBladeWidthMm: -0.5 })).ok).toBe(false);
    expect(validateCamTurningInput(makeValidTurningParams({ cssMPerMin: 0 })).ok).toBe(false);
    expect(validateCamTurningInput(makeValidTurningParams({ maxRpmG50: 50 })).ok).toBe(false);
    expect(validateCamTurningInput(makeValidTurningParams({ maxRpmG50: Number.NaN })).ok).toBe(false);
    expect(
      validateCamGenerateInput({
        ...req,
        turning: makeValidTurningParams({ chuckClearanceZMm: 5 }),
      }).ok,
    ).toBe(false);
  });

  it('enforces exact 0.000 um canonical round-trip parity across mm -> in -> um -> mm on all turning lengths', () => {
    const turningLengthsMm = [12.0, -48.0, 0.225, 0.5, 1.0, 2.0, 25.4];
    const sequence: readonly DisplayUnit[] = ['mm', 'in', 'um', 'mm'];
    for (const canonicalMm of turningLengthsMm) {
      let current = canonicalMm;
      for (const u of sequence) {
        const displayed = fromCanonicalMm(current, u);
        current = toCanonicalMm(displayed, u);
      }
      expect(Math.abs(current - canonicalMm) * 1000).toBeLessThanOrEqual(1e-9);
    }
  });

  it('formats H-07 turning back-plot summaries and accepts optional turningDialect on CamPostRequestParams (52->52 RPC)', () => {
    const postParams: CamPostRequestParams = {
      dialect: 'haas-ngc',
      turningDialect: 'linuxcnc-lathe',
      outputUnits: 'mm',
      programNumber: 1001,
    };
    expect(postParams.turningDialect).toBe('linuxcnc-lathe');

    const profile: TurningProfile2D = {
      odSegments: [
        { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: 3.1, z1Mm: 0 },
        { kind: 'line', r0Mm: 3.1, z0Mm: 0, r1Mm: 3.5, z1Mm: -0.4 },
        { kind: 'line', r0Mm: 3.5, z0Mm: -0.4, r1Mm: 3.5, z1Mm: -16.8 },
        { kind: 'line', r0Mm: 3.5, z0Mm: -16.8, r1Mm: 5.0, z1Mm: -16.8 },
        { kind: 'line', r0Mm: 5.0, z0Mm: -16.8, r1Mm: 5.0, z1Mm: -40.0 },
      ],
      idSegments: [],
      zFrontMm: 0,
      zBackMm: -40.0,
      maxOdMm: 10.0,
      minIdMm: 0,
    };
    const stock: TurningStockSpec = {
      stockOdMm: 12,
      stockLengthMm: 60,
      frontFaceAllowanceMm: 0.5,
      chuckClearanceZMm: -48,
      machineStyle: 'swiss-guide-bushing',
      guideBushingMaxStickoutRatio: 3.0,
      materialId: 'al-6061-t6',
      sourceTag: 'reference-default',
    };
    const program = generateTurningProgram({
      id: 'h07-turn-swiss-complete',
      precisionProfile: 'machining',
      wcsOffset: 'G54',
      profile,
      stock,
      odTool: findTurningToolPreset('turn-od-cnmg-r04')!,
      grooveTool: findTurningToolPreset('turn-groove-2mm')!,
      threadTool: findTurningToolPreset('turn-thread-60deg')!,
      partingTool: findTurningToolPreset('turn-parting-2mm')!,
      grooves: [{ zFrontMm: -22.0, zBackMm: -24.5, bottomRadiusMm: 3.8, topRadiusMm: 5.0 }],
      threads: [{ designation: 'M7.0x1.000', majorDiameterMm: 7.0, pitchMm: 1.0, zStartMm: -0.6, zEndMm: -14.0 }],
      parting: { zPartBackMm: -40.0, outerRadiusMm: 5.0, bladeDatumEdge: 'left' },
    });
    expect(program.swissZoneCount).toBeGreaterThanOrEqual(2);

    for (const dialect of TURNING_DIALECT_ORDER) {
      const out = postProcessTurningProgram(program, { dialect, units: 'mm', coordinateMode: 'diameter' });
      const bp: TurningBackPlotReport = verifyTurningBackPlot(out.gcode, program, {
        dialect,
        expectedUnits: 'mm',
        expectedCoordinateMode: 'diameter',
        partingBladeDatumEdge: 'left',
      });
      expect(bp.passed, `${dialect}: ${bp.failures.join('; ')}`).toBe(true);
      expect(bp.gougeCount).toBe(0);
      const summary = formatTurningBackPlotSummary(bp);
      expect(summary).toContain('H-07 BACK-PLOT PASS');
      expect(summary).toContain('safety 6/6');
      expect(summary).toContain(dialect);
    }

    const failReport: TurningBackPlotReport = {
      passed: false,
      dialect: 'haas-lathe',
      parsedUnits: 'mm',
      parsedCoordinateMode: 'diameter',
      moveCount: 1,
      arcCount: 0,
      threadBlockCount: 0,
      maxTipErrorMm: 0.25,
      maxArcRadiusErrorMm: 0,
      gougeCount: 1,
      maxGougeMm: 0.05,
      threadPitchErrorMm: 0,
      threadRootErrorMm: 0,
      partingLengthErrorMm: 0,
      partingLengthValid: true,
      minObservedZMm: -50,
      safety: {
        hasG18PlaneAndSafeStartup: true,
        hasExplicitUnitAndDiaRadMode: true,
        hasG50SpindleClampBeforeCss: false,
        hasFixedRpmDuringThreading: true,
        hasZeroChuckJawCollisions: false,
        hasCleanProgramEndAndRetract: true,
      },
      failures: ['Chuck collision'],
    };
    expect(formatTurningBackPlotSummary(failReport)).toContain('H-07 BACK-PLOT FAIL');
    expect(formatTurningBackPlotSummary(failReport)).toContain('safety 4/6');
  });
});
