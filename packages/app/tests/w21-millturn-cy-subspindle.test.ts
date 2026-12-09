import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  findLiveToolPreset,
  generateMillTurnProgram,
  MILLTURN_DIALECT_ORDER,
  MILLTURN_MACHINE_PRESETS,
  postProcessMillTurnProgram,
  verifyMillTurnBackPlot,
  type MillTurnBackPlotReport,
  type TurningStockSpec,
} from '@sjcad/cam';
import { fromCanonicalMm, toCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import {
  formatMillTurnBackPlotSummary,
  validateCamGenerateInput,
  validateCamMillTurnInput,
} from '../src/ui/cam-panel.js';
import type {
  CamGenerateRequestParams,
  CamMillTurnGenerateParams,
  CamTurningGenerateParams,
  CamTurningOpPresetId,
} from '../src/worker/protocol.js';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeValidMillTurnParams(
  op: CamTurningOpPresetId = 'millturn-c-polar-hex',
  mtOverrides?: Partial<CamMillTurnGenerateParams>,
  baseOverrides?: Partial<CamTurningGenerateParams>,
): CamTurningGenerateParams {
  return {
    enabled: true,
    operation: op,
    machineStyle: 'swiss-guide-bushing',
    stockOdMm: 12,
    chuckClearanceZMm: -48,
    threadPitchMm: 1.0,
    grooveBladeWidthMm: 2.0,
    cssMPerMin: 150,
    maxRpmG50: 6000,
    millTurn: {
      machinePresetId: 'haas-st10y-millturn',
      featureSizeMm: 8.0,
      liveToolDiameterMm: 2.0,
      cutDepthMm: 5.0,
      featureCount: 6,
      liveRpm: 3000,
      includeSubSpindleTransfer: false,
      ...mtOverrides,
    },
    ...baseOverrides,
  };
}

describe('Wave 21 Phase 21B — H-07 Phase 2 Mill-Turn UI/Worker Contracts, 0.000 um Parity, OR-14 695 & 52->52 RPC Lock', () => {
  it('validates all 5 millturn-* presets and rejects invalid mill-turn parameters cleanly', () => {
    const ops: readonly CamTurningOpPresetId[] = [
      'millturn-c-polar-hex',
      'millturn-axial-bolt-circle',
      'millturn-radial-cross-drill',
      'millturn-y-axis-slot',
      'millturn-swiss-subspindle-complete',
    ];
    for (const op of ops) {
      const turning = makeValidMillTurnParams(op);
      expect(validateCamMillTurnInput(turning), op).toEqual({ ok: true });
      const req: CamGenerateRequestParams = {
        toolId: 'endmill-flat-6mm',
        materialId: 'al-6061-t6',
        strategy: op,
        wcsOffset: 'G54',
        stepdownMm: 2.5,
        stepoverMm: 2.0,
        targetEngagementDeg: 45,
        turning,
      };
      expect(validateCamGenerateInput(req), op).toEqual({ ok: true });
    }

    // Negative controls
    expect(validateCamMillTurnInput({ ...makeValidMillTurnParams(), millTurn: undefined }).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-c-polar-hex', { featureSizeMm: 0 })).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-c-polar-hex', { featureSizeMm: 600 })).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-c-polar-hex', { liveToolDiameterMm: 0 })).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-c-polar-hex', { liveToolDiameterMm: 120 })).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-c-polar-hex', { cutDepthMm: -1 })).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-c-polar-hex', { featureCount: 5 })).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-axial-bolt-circle', { featureCount: 0 })).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-axial-bolt-circle', { featureCount: 3.5 })).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-y-axis-slot', { liveRpm: 50 })).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-y-axis-slot', { liveRpm: Number.NaN })).ok).toBe(false);
    expect(validateCamMillTurnInput(makeValidMillTurnParams('millturn-c-polar-hex', {}, { stockOdMm: 0 })).ok).toBe(false);
    expect(
      validateCamGenerateInput({
        toolId: 'endmill-flat-6mm',
        materialId: 'al-6061-t6',
        strategy: 'millturn-c-polar-hex',
        wcsOffset: 'G54',
        stepdownMm: 2.5,
        stepoverMm: 2.0,
        targetEngagementDeg: 45,
        turning: makeValidMillTurnParams('millturn-c-polar-hex', { featureCount: 3 }),
      }).ok,
    ).toBe(false);
  });

  it('enforces exact 0.000 um canonical round-trip parity across mm -> in -> um -> mm on all 3 mill-turn length inputs', () => {
    const millTurnLengthsMm = [0.4, 0.9, 2.0, 5.0, 8.0, 17.0, 25.4];
    const sequence: readonly DisplayUnit[] = ['mm', 'in', 'um', 'mm'];
    for (const canonicalMm of millTurnLengthsMm) {
      let current = canonicalMm;
      for (const u of sequence) {
        const displayed = fromCanonicalMm(current, u);
        current = toCanonicalMm(displayed, u);
      }
      expect(Math.abs(current - canonicalMm) * 1000).toBeLessThanOrEqual(1e-9);
    }
  });

  it('formats H-07 mill-turn 8/8 back-plot summaries cleanly on PASS and FAIL across all 3 dialects', () => {
    const stock: TurningStockSpec = {
      stockOdMm: 25,
      stockLengthMm: 45,
      frontFaceAllowanceMm: 0.5,
      chuckClearanceZMm: -43,
      machineStyle: 'swiss-guide-bushing',
      guideBushingMaxStickoutRatio: 3.0,
      materialId: 'al-6061-t6',
      sourceTag: 'reference-default',
    };
    const program = generateMillTurnProgram({
      id: 'w21-ui-millturn',
      precisionProfile: 'machining',
      machine: MILLTURN_MACHINE_PRESETS['haas-st10y-millturn'],
      stock,
      cPolarPolygons: [
        {
          tool: findLiveToolPreset('live-em-6mm-axial')!,
          spec: { sides: 6, acrossFlatsMm: 17.0, zStartMm: 0, zEndMm: -8, stepdownMm: 4, liveRpm: 3000, feedMmPerMin: 280 },
        },
      ],
      subSpindleTransfer: {
        tool: findLiveToolPreset('live-chamfer-4mm-axial')!,
        spec: {
          partLengthMm: 36,
          partingZBackMm: -36,
          partingBladeWidthMm: 2.0,
          bladeDatumEdge: 'left',
          gripLengthMm: 10.0,
          minTransferClearanceMm: 0.5,
          syncRpm: 1500,
          subWcsOffset: 'G55',
          backWorkKind: 'back-chamfer',
          backWorkDepthMm: 0.5,
        },
      },
    });

    for (const dialect of MILLTURN_DIALECT_ORDER) {
      const out = postProcessMillTurnProgram(program, { dialect, units: 'mm', coordinateMode: 'diameter' });
      const bp = verifyMillTurnBackPlot(out.gcode, program, { dialect, expectedUnits: 'mm', expectedCoordinateMode: 'diameter' });
      expect(bp.passed, `${dialect}: ${bp.failures.join('; ')}`).toBe(true);
      const summary = formatMillTurnBackPlotSummary(bp);
      expect(summary).toContain('H-07 MILL-TURN PASS · safety 8/8 · gouges 0');
      expect(summary).toContain(dialect);
    }

    const failReport: MillTurnBackPlotReport = {
      passed: false,
      dialect: 'fanuc-lathe',
      parsedUnits: 'mm',
      parsedCoordinateMode: 'diameter',
      moveCount: 4,
      polarMoveCount: 2,
      subSpindleMoveCount: 1,
      maxTipErrorMm: 0.12,
      maxCAxisErrorDeg: 0.5,
      maxAcrossFlatsErrorMm: 0.08,
      maxObservedYAbsMm: 60.0,
      minObservedZMm: -50.0,
      gougeCount: 1,
      safety: {
        hasSafeMillTurnStartup: true,
        hasMainSpindleStoppedBeforeLiveEngage: true,
        hasFeedPerMinuteForLiveTooling: true,
        hasBalancedPolarModeCancel: false,
        hasCAxisClampDuringDrillingAndYSlot: true,
        hasYAxisWithinMachineEnvelope: false,
        hasSynchronizedSubSpindleTransfer: true,
        hasZeroCollisionsAndCleanEnd: true,
      },
      failures: ['Unbalanced polar cancel', 'Y-axis exceeded travel'],
    };
    const failText = formatMillTurnBackPlotSummary(failReport);
    expect(failText).toContain('H-07 MILL-TURN FAIL · safety 6/8 · gouges 1');
    expect(failText).toContain('fanuc-lathe');
  });

  it('verifies shop-catalogs-v1.json options, OR-14 hover-help-v1.json 695 entries, and 52->52 unchanged WorkerRequest count', () => {
    const sc = JSON.parse(readFileSync(path.join(APP_DIR, 'public/knowledge/shop-catalogs-v1.json'), 'utf8')) as {
      uiSelectOptions: Record<string, { value: string; label: string }[]>;
    };
    const turnOps = sc.uiSelectOptions['cam-turning-op-select']!.map((o) => o.value);
    expect(turnOps[0]).toBe('turn-swiss-complete');
    for (const op of [
      'millturn-c-polar-hex',
      'millturn-axial-bolt-circle',
      'millturn-radial-cross-drill',
      'millturn-y-axis-slot',
      'millturn-swiss-subspindle-complete',
    ]) {
      expect(turnOps).toContain(op);
    }
    expect(sc.uiSelectOptions['cam-millturn-machine-select']!.map((o) => o.value)).toEqual([
      'haas-st10y-millturn',
      'fanuc-0itf-swiss-sub',
      'linuxcnc-cy-millturn',
    ]);

    const hh = JSON.parse(readFileSync(path.join(APP_DIR, 'public/knowledge/hover-help-v1.json'), 'utf8')) as {
      entries: Record<string, { category: string; title: string; summary: string }>;
    };
    const keys = Object.keys(hh.entries);
    expect(keys.length).toBeGreaterThanOrEqual(695);
    expect(keys).toEqual([...keys].sort());
    for (const tid of [
      'cam-millturn-count',
      'cam-millturn-cut-depth',
      'cam-millturn-feature-size',
      'cam-millturn-live-rpm',
      'cam-millturn-machine-select',
      'cam-millturn-subspindle-cb',
      'cam-millturn-tool-dia',
    ]) {
      expect(hh.entries[tid]?.category).toBe('CAM & Toolpaths');
    }

    // Verify 52 -> 52 unchanged WorkerRequest variants
    const protoSrc = readFileSync(path.join(APP_DIR, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const reqBlock = protoSrc.slice(reqStart, reqEnd);
    const variants = reqBlock.match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
  });
});
