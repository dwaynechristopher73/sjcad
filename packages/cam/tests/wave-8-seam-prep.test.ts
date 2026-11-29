import { describe, expect, it } from 'vitest';
import type { Polygon2D } from '@sjcad/interchange';
import {
  assembleCamProgram,
  CamValidationError,
  computeToolpathMetrics,
  createZMapSimulator,
  DEFAULT_WCS_G54,
  findStarterShopTool,
  generate2DAdaptiveToolpath,
  measureToolpathMaxEngagementDeg,
  type CamAxisTier,
  type CamMachineKinematicsConfig,
  type CamOperationResult,
  type CamSetupSpec,
  type CamValidationErrorCode,
  type ToolpathMove,
} from '../src/index.js';

function makeRectPoly(x0: number, y0: number, x1: number, y1: number, ccw = true): Polygon2D {
  const pts: Polygon2D = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  return ccw ? pts : [...pts].reverse();
}

describe('Pre-Wave 8 Seam Prep — Additive Multi-Axis CamProgram IR & INBOX #23', () => {
  it('instantiates all 4 new Wave 8 CamValidationErrorCode values cleanly', () => {
    const codes: readonly CamValidationErrorCode[] = [
      'UNSUPPORTED_DIALECT_FEATURE',
      'KINEMATICS_LIMIT_EXCEEDED',
      'TRIDEXEL_MEMORY_LIMIT_EXCEEDED',
      'POST_BACKPLOT_MISMATCH',
    ];
    for (const code of codes) {
      const err = new CamValidationError(code, `Test error for ${code}`, 'testField');
      expect(err).toBeInstanceOf(Error);
      expect(err).toBeInstanceOf(CamValidationError);
      expect(err.code).toBe(code);
      expect(err.field).toBe('testField');
      expect(err.name).toBe('CamValidationError');
    }
  });

  it('supports additive multi-axis CamProgram IR moves in computeToolpathMetrics, assembleCamProgram, and ZMapSimulator', () => {
    const tool = findStarterShopTool('endmill-flat-6mm')!;
    const kinematics: CamMachineKinematicsConfig = {
      topology: '5-axis-ac-trunnion',
      primaryAxis: 'A',
      secondaryAxis: 'C',
      primaryLimitsDeg: [-110, 110],
      pivotToGaugeLengthMm: 150,
      pivotOffsetMm: [0, 0, 0],
      maxRapidMmPerMin: 12_000,
      maxAxisStepDeg: 1.0,
      supportsTcpc: true,
      supportsTiltedWorkPlane: true,
      supportsInverseTimeFeed: true,
      supportsArcPlanes: true,
      sourceTag: 'reference-default',
    };

    const setup: CamSetupSpec = {
      id: 'setup-5ax-seam',
      name: 'Pre-Wave 8 5-Axis Seam Setup',
      stock: {
        kind: 'box',
        boundingBoxMm: { min: [0, 0, -20], max: [60, 60, 0] },
        materialId: 'al-6061-t6',
        sourceTag: 'reference-default',
      },
      wcs: DEFAULT_WCS_G54,
      clearanceZMm: 20,
      retractZMm: 5,
      kinematics,
    };

    const moves: readonly ToolpathMove[] = [
      { kind: 'wcs', gCodeOffset: 'G54' },
      {
        kind: 'workplane',
        mode: 'activate',
        originMm: [10, 10, 0],
        xAxis: [1, 0, 0],
        yAxis: [0, 1, 0],
        zAxis: [0, 0, 1],
        eulerZYZDeg: [0, 15, 0],
        eulerXYZDeg: [15, 0, 0],
        rotaryDeg: { aDeg: 15, cDeg: 0 },
      },
      { kind: 'rtcp', enabled: true, lengthOffsetRegister: 1 },
      { kind: 'feed-mode', mode: 'inverse-time' },
      {
        kind: 'rapid',
        target: [15, 15, 20],
        toolAxis: [0, 0, 1],
        aDeg: 0,
        bDeg: 0,
        cAxisDeg: 0,
      },
      {
        kind: 'rapid',
        target: [15, 15, 2],
        toolAxis: [0, 0, 1],
        aDeg: 0,
        cAxisDeg: 0,
      },
      {
        kind: 'linear',
        target: [15, 15, -4],
        feedMmPerMin: 600,
        role: 'plunge',
        toolAxis: [0, 0, 1],
        aDeg: 0,
        bDeg: 0,
        cAxisDeg: 0,
        inverseTimeFeedPerMin: 100,
      },
      {
        kind: 'linear',
        target: [45, 15, -4],
        feedMmPerMin: 1200,
        role: 'cut',
        toolAxis: [0, 0, 1],
        aDeg: 0,
        bDeg: 0,
        cAxisDeg: 45,
        inverseTimeFeedPerMin: 40,
      },
      { kind: 'feed-mode', mode: 'units-per-min' },
      { kind: 'rtcp', enabled: false },
      {
        kind: 'workplane',
        mode: 'cancel',
        originMm: [0, 0, 0],
        xAxis: [1, 0, 0],
        yAxis: [0, 1, 0],
        zAxis: [0, 0, 1],
      },
      { kind: 'rapid', target: [45, 15, 20] },
    ];

    const metrics = computeToolpathMetrics(moves);
    expect(metrics.linearMoveCount).toBe(2);
    expect(metrics.analyticArcCount).toBe(0);
    expect(metrics.drillCycleCount).toBe(0);
    // 6 mm plunge + 30 mm cut = 36 mm
    expect(metrics.totalCutLengthMm).toBeCloseTo(36, 9);
    // 18 mm rapid down + 24 mm rapid up = 42 mm (first rapid sets initial pos)
    expect(metrics.rapidLengthMm).toBeCloseTo(42, 9);
    expect(metrics.estimatedTimeSec).toBeGreaterThan(0);

    // Verify non-motion directives ('workplane', 'rtcp', 'feed-mode') do not alter metrics or position
    const motionOnlyMoves = moves.filter(
      (m) => m.kind !== 'workplane' && m.kind !== 'rtcp' && m.kind !== 'feed-mode',
    );
    const motionOnlyMetrics = computeToolpathMetrics(motionOnlyMoves);
    expect(motionOnlyMetrics).toEqual(metrics);

    const axisTier: CamAxisTier = '5-axis-simultaneous';
    const op: CamOperationResult = {
      operationId: 'op-5ax-seam',
      name: '5-Axis Seam Operation',
      strategy: '5-axis-swarf',
      axisTier,
      tool,
      moves,
      ...metrics,
      maxEngagementAngleDeg: 35,
      maxAxisStepDeg: 0.4,
      diagnostics: [],
    };
    const program = assembleCamProgram('prog-5ax-seam', '5-Axis Seam Program', setup, [op]);
    expect(program.setup.kinematics?.topology).toBe('5-axis-ac-trunnion');
    expect(program.operations[0]!.axisTier).toBe('5-axis-simultaneous');
    expect(program.operations[0]!.maxAxisStepDeg).toBe(0.4);
    expect(program.totalCutLengthMm).toBeCloseTo(36, 9);

    // ZMapSimulator.simulateMoves handles workplane/rtcp/feed-mode without throwing or mutating position
    const simWithDirectives = createZMapSimulator({
      stockBoundsMm: { min: [0, 0, -20], max: [60, 60, 0] },
      requestedPitchMm: 0.5,
    });
    const simMotionOnly = createZMapSimulator({
      stockBoundsMm: { min: [0, 0, -20], max: [60, 60, 0] },
      requestedPitchMm: 0.5,
    });
    expect(() => simWithDirectives.simulateMoves(moves, tool)).not.toThrow();
    simMotionOnly.simulateMoves(motionOnlyMoves, tool);
    expect(simWithDirectives.sampleHeight(30, 15)).toBeCloseTo(-4, 4);
    expect(simWithDirectives.sampleHeight(30, 15)).toBeCloseTo(
      simMotionOnly.sampleHeight(30, 15),
      9,
    );
    expect(simWithDirectives.sampleHeight(5, 5)).toBeCloseTo(0, 6);
  });

  it('INBOX @hamilton #23: multi-region adaptive helical entries clear >= 85% (> 90% target) behind blocking island with 0 Z-Map gouges and C-06 <= target + 2 deg', () => {
    const tool = findStarterShopTool('endmill-flat-6mm')!;
    const pocketPoly = makeRectPoly(0, 0, 50, 36, true);
    const islandPoly = makeRectPoly(20, 12, 30, 24, false);
    const clearanceZMm = 15;
    const retractZMm = 5;

    const op = generate2DAdaptiveToolpath({
      operationId: 'adaptive-blocking-island-inbox-23',
      tool,
      outerBoundary: pocketPoly,
      islands: [islandPoly],
      topZMm: 0,
      bottomZMm: -5,
      stepdownMm: 5,
      targetEngagementDeg: 45,
      clearanceZMm,
      retractZMm,
    });

    // Verify multiple distinct helical ramp entries (both lobes seeded)
    const helixBottomMoves = op.moves.filter(
      (m) => (m.kind === 'arc-ccw' || m.kind === 'arc-cw') && m.role === 'helix-ramp' && Math.abs(m.target[2] - -5) < 1e-3,
    );
    expect(helixBottomMoves.length).toBeGreaterThanOrEqual(2);

    // Verify safe clearanceZMm inter-lobe rapid transition exists between helical entries
    const firstHelixIdx = op.moves.findIndex(
      (m) => (m.kind === 'arc-ccw' || m.kind === 'arc-cw') && m.role === 'helix-ramp',
    );
    const lastHelixIdx = op.moves.findLastIndex(
      (m) => (m.kind === 'arc-ccw' || m.kind === 'arc-cw') && m.role === 'helix-ramp',
    );
    const interLobeClearanceRapids = op.moves
      .slice(firstHelixIdx, lastHelixIdx)
      .filter((m) => m.kind === 'rapid' && Math.abs(m.target[2] - clearanceZMm) < 1e-6);
    expect(interLobeClearanceRapids.length).toBeGreaterThanOrEqual(2);

    // Engagement C-06 <= target + 2.0 deg
    expect(op.maxEngagementAngleDeg).toBeLessThanOrEqual(45 + 2.0);
    expect(op.engagementOvershootDeg).toBeLessThanOrEqual(2.0);

    // Independent bitmap clearance audit >= 85% (target > 90%)
    const independent = measureToolpathMaxEngagementDeg(
      op.moves,
      tool.diameterMm * 0.5,
      pocketPoly,
      [islandPoly],
      -5,
    );
    expect(independent.maxEngagementDeg).toBeLessThanOrEqual(45 + 2.0);
    expect(op.clearedAreaFraction).toBeGreaterThanOrEqual(0.85);
    expect(independent.clearedFraction).toBeGreaterThanOrEqual(0.85);

    // Z-Map volumetric clearance & 0 gouges (C-05)
    const sim = createZMapSimulator({
      stockBoundsMm: { min: [-2, -2, -6], max: [52, 38, 0] },
      requestedPitchMm: 0.25,
    });
    sim.simulateOperation(op);
    const gouge = sim.verifyGouges((x, y) => {
      const inOuter = x >= -1e-4 && x <= 50 + 1e-4 && y >= -1e-4 && y <= 36 + 1e-4;
      const inIsl = x > 20 + 1e-4 && x < 30 - 1e-4 && y > 12 + 1e-4 && y < 24 - 1e-4;
      return inOuter && !inIsl ? -5 : 0;
    }, 0.015);
    expect(gouge.gougeCount).toBe(0);

    // Measure Z-Map area clearance directly on machinable pocket interior (excluding 3 mm corner fillets around walls/island)
    let pocketCells = 0;
    let clearedCells = 0;
    for (let x = 0.25; x <= 49.75; x += 0.5) {
      for (let y = 0.25; y <= 35.75; y += 0.5) {
        const inIsl = x >= 20 && x <= 30 && y >= 12 && y <= 24;
        if (inIsl) continue;
        pocketCells += 1;
        if (sim.sampleHeight(x, y) <= -4.9) {
          clearedCells += 1;
        }
      }
    }
    const zmapClearedFraction = clearedCells / pocketCells;
    expect(zmapClearedFraction).toBeGreaterThanOrEqual(0.85);
  }, '__stryker__' in globalThis ? 180_000 : 30_000);

  it('rejects pocket narrower than cutter with structured EMPTY_OFFSET_COLLAPSE', () => {
    const tool12 = findStarterShopTool('endmill-flat-12mm')!;
    try {
      generate2DAdaptiveToolpath({
        operationId: 'adaptive-too-narrow',
        tool: tool12,
        outerBoundary: makeRectPoly(0, 0, 10, 40, true),
        topZMm: 0,
        bottomZMm: -4,
        stepdownMm: 4,
        targetEngagementDeg: 45,
        clearanceZMm: 15,
        retractZMm: 5,
      });
      expect.unreachable('Expected EMPTY_OFFSET_COLLAPSE');
    } catch (err) {
      expect(err).toBeInstanceOf(CamValidationError);
      expect((err as CamValidationError).code).toBe('EMPTY_OFFSET_COLLAPSE');
    }
  });
});
