import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CAM_DIALECT_OPTIONS,
  CAM_MATERIAL_BADGE_TEXT,
  CAM_OR08_BADGE_TEXT,
  CAM_STRATEGY_OPTIONS,
  CAM_TOOL_OPTIONS,
  CAM_WCS_OPTIONS,
  formatCamBackPlotSummary,
  formatCamSimSummary,
  formatCamToolpathMetrics,
  validateCamGenerateInput,
  validateCamSimInput,
} from '../src/ui/cam-panel.js';
import {
  CAM_OVERLAY_MAX_DRAW_CALLS,
  CamOverlayController,
  countCamOverlayDrawCalls,
} from '../src/viewport/cam-overlay.js';
import type {
  CamGenerateResultPayload,
  CamPostResultPayload,
  CamSimResultPayload,
  CamStockPreviewPayload,
  CamToolpathOverlayPayload,
} from '../src/worker/protocol.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const APP_SRC_DIR = resolve(__dirname, '..', 'src');

describe('W8-UI-CAM: CamPanel Pure Helpers & OR-08 Dialect Ordering', () => {
  it('orders all 8 post-processor dialects strictly per OR-08 (Haas NGC #1, LinuxCNC/PathPilot #2)', () => {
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
    expect(CAM_OR08_BADGE_TEXT).toContain('OR-08');
    expect(CAM_OR08_BADGE_TEXT).toContain('reference-default');
    expect(CAM_OR08_BADGE_TEXT).toContain('TODO-OWNER');
    expect(CAM_MATERIAL_BADGE_TEXT).toContain('reference-default');
    expect(CAM_TOOL_OPTIONS.length).toBeGreaterThanOrEqual(4);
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
    expect(CAM_WCS_OPTIONS.map((w) => w.value)).toEqual(['G54', 'G55', 'G56', 'G57', 'G58', 'G59']);
  });

  it('validates toolpath & simulation numeric inputs cleanly without throwing', () => {
    expect(
      validateCamGenerateInput({
        toolId: 'endmill-flat-6mm',
        materialId: 'al-6061-t6',
        strategy: '2d-contour',
        wcsOffset: 'G54',
        stepdownMm: 2.5,
        stepoverMm: 2.0,
        targetEngagementDeg: 45,
      }).ok,
    ).toBe(true);
    expect(
      validateCamGenerateInput({
        toolId: 'endmill-flat-6mm',
        materialId: 'al-6061-t6',
        strategy: '2d-contour',
        wcsOffset: 'G54',
        stepdownMm: -1,
        stepoverMm: 2.0,
        targetEngagementDeg: 45,
      }).ok,
    ).toBe(false);
    expect(
      validateCamGenerateInput({
        toolId: 'endmill-flat-6mm',
        materialId: 'al-6061-t6',
        strategy: '2d-contour',
        wcsOffset: 'G54',
        stepdownMm: 2.5,
        stepoverMm: Number.NaN,
        targetEngagementDeg: 45,
      }).ok,
    ).toBe(false);
    expect(
      validateCamGenerateInput({
        toolId: 'endmill-flat-6mm',
        materialId: 'al-6061-t6',
        strategy: '2d-adaptive',
        wcsOffset: 'G54',
        stepdownMm: 2.5,
        stepoverMm: 2.0,
        targetEngagementDeg: 185,
      }).ok,
    ).toBe(false);

    expect(
      validateCamSimInput({
        engine: 'zmap',
        requestedPitchMm: 0.5,
        seedFixtureCollision: false,
        includeStockPreview: true,
      }).ok,
    ).toBe(true);
    expect(
      validateCamSimInput({
        engine: 'tridexel',
        requestedPitchMm: 0,
        seedFixtureCollision: true,
        includeStockPreview: true,
      }).ok,
    ).toBe(false);
  });

  it('formats live metrics, simulation gouge/collision, and C-07 back-plot summaries accurately', () => {
    const tp: CamGenerateResultPayload = {
      programId: 'cam-2d-contour',
      strategy: '2d-contour',
      axisTier: '2.5-axis',
      toolId: 'endmill-flat-6mm',
      toolName: '6.0 mm 3F Flat Carbide Endmill',
      materialId: 'al-6061-t6',
      materialName: 'Aluminum 6061-T6',
      wcsOffset: 'G54',
      spindleRpm: 9500,
      feedRateMmPerMin: 1140,
      moveCount: 42,
      linearMoveCount: 28,
      analyticArcCount: 8,
      totalCutLengthMm: 148.5,
      rapidLengthMm: 35.0,
      estimatedTimeSec: 8.4,
      maxEngagementAngleDeg: 44.2,
      maxAxisStepDeg: 0,
      sourceTag: 'reference-default',
      warnings: [],
      overlay: {
        rapidSegments: new Float32Array([0, 0, 10, 10, 0, 10]),
        cutSegments: new Float32Array([10, 0, 0, 20, 0, 0]),
        axisTickSegments: new Float32Array(0),
        boundingBox: { min: [0, 0, 0], max: [20, 10, 10] },
      },
    };
    expect(formatCamToolpathMetrics(tp)).toContain('42 moves');
    expect(formatCamToolpathMetrics(tp)).toContain('8 analytic arcs');

    const sim: CamSimResultPayload = {
      engine: 'tridexel',
      effectivePitchMm: 0.5,
      memoryBytes: 1_377_000,
      wasAutoClamped: false,
      gougeCount: 0,
      maxGougeDepthMm: 0,
      collisionCount: 2,
      maxPenetrationMm: 3.1,
      checkedSampleCount: 120,
      collisionSummary: '2 fixture hits',
      collisionPoints: new Float32Array([10, 5, 2]),
      stockPreview: null,
    };
    expect(formatCamSimSummary(sim)).toContain('Tri-Dexel+BVH');
    expect(formatCamSimSummary(sim)).toContain('C-05 gouges: 0');
    expect(formatCamSimSummary(sim)).toContain('C-08 collisions: 2');

    const post: CamPostResultPayload = {
      dialect: 'haas-ngc',
      displayName: 'Haas NGC (Owner Class Default)',
      fileExtension: '.nc',
      filename: 'sjcad-cam-haas-ngc.nc',
      code: '%\nO01001\nG90 G94 G17 G40 G49 G80 G21\nM30\n%\n',
      lineCount: 5,
      bytes: 46,
      sourceTag: 'reference-default',
      or08OwnerNote: 'TODO-OWNER',
      warnings: [],
      backPlot: {
        dialect: 'haas-ngc',
        passed: true,
        parsedMotionCount: 18,
        maxTipErrorMm: 1.2e-5,
        maxAxisErrorDeg: 0,
        maxArcRadiusErrorMm: 1.0e-5,
        safetyChecks: {
          hasSafeStartupModalBlock: true,
          hasExplicitUnitLock: true,
          hasSafeZFirstRetractBeforeToolChange: true,
          hasCleanProgramEnd: true,
          hasBalancedTcpcAndWorkplaneCancel: true,
          rotaryWithinLimits: true,
        },
        parseErrors: [],
      },
    };
    expect(formatCamBackPlotSummary(post)).toContain('C-07 BACK-PLOT PASS');
    expect(formatCamBackPlotSummary(post)).toContain('6/6 OK');
  });
});

describe('W8-UI-CAM: CamOverlayController <= 5 Draw Calls & Monolith Bans (P-18)', () => {
  it('enforces <= 5 WebGL draw calls across rapids, cuts, 5-axis quills, collisions, and stock preview', () => {
    const toolpath: CamToolpathOverlayPayload = {
      rapidSegments: new Float32Array([0, 0, 20, 10, 0, 20]),
      cutSegments: new Float32Array([10, 0, 0, 20, 0, 0, 20, 0, 0, 20, 10, 0]),
      axisTickSegments: new Float32Array([10, 0, 0, 10, 2, 8]),
      collisionPoints: new Float32Array([15, 0, 0]),
      boundingBox: { min: [0, 0, 0], max: [20, 10, 20] },
    };
    const stock: CamStockPreviewPayload = {
      positions: new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0]),
      normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
      indices: new Uint32Array([0, 1, 2]),
      triangleCount: 1,
      memoryBytes: 64,
    };
    expect(countCamOverlayDrawCalls(toolpath, stock)).toBe(5);
    expect(countCamOverlayDrawCalls(toolpath, stock)).toBeLessThanOrEqual(
      CAM_OVERLAY_MAX_DRAW_CALLS,
    );

    const ctrl = new CamOverlayController();
    ctrl.setToolpathOverlay(toolpath);
    ctrl.setStockPreview(stock);
    expect(ctrl.getDrawCallCount()).toBe(5);
    expect(ctrl.getBounds()).toEqual(toolpath.boundingBox);

    ctrl.setCollisionPoints(new Float32Array([12, 3, 1, 14, 4, 2]));
    expect(ctrl.getDrawCallCount()).toBe(5);

    ctrl.clearAll();
    expect(ctrl.getDrawCallCount()).toBe(0);
    expect(ctrl.getBounds()).toBeNull();
    ctrl.dispose();
  });

  it('contains zero references to banned benchmark monoliths in cad.worker.ts (A4 §2.2)', () => {
    const workerSource = readFileSync(resolve(APP_SRC_DIR, 'worker/cad.worker.ts'), 'utf8');
    expect(workerSource).not.toContain('buildWavyFreeformMesh');
    expect(workerSource).not.toContain('runC09ParallelFinishBenchmark');
    expect(workerSource).not.toContain('multiaxis-benchmarks');
    expect(workerSource).not.toContain('buildNas979CompositeFrustum');
    expect(workerSource).not.toContain('buildIso10791SPiece');
  });

  it('promotes open-cam-panel-btn to first-class CAM ribbon tab with zero off-screen overflow CSS', () => {
    const css = readFileSync(resolve(APP_SRC_DIR, 'styles.css'), 'utf8');
    const ribbonSource = readFileSync(resolve(APP_SRC_DIR, 'ui/ribbon.ts'), 'utf8');
    expect(ribbonSource).toContain("tab: 'cam'");
    expect(ribbonSource).toContain('open-cam-panel-btn');
    expect(css).not.toContain('.ribbon-group-cam-overflow');
    expect(css).not.toContain('left: 1120px;');
    expect(css).not.toContain('left: 1320px;');
  });
});
