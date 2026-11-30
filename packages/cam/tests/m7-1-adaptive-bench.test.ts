import { describe, expect, it } from 'vitest';
import type { Polygon2D } from '@sjcad/interchange';
import {
  computeAnalyticEngagementDeg,
  createZMapSimulator,
  findStarterShopTool,
  generate2DAdaptiveToolpath,
  measureToolpathMaxEngagementDeg,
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

describe('M7.1 & Wave 8 Full-Scale 50x36 mm Adaptive Clearing & Z-Map Volumetric Benchmarks', () => {
  it('C-06: adaptive clearing max tool engagement overshoot on test pocket <= 2 deg [value=1.5]', () => {
    const tool = findStarterShopTool('endmill-flat-6mm')!;
    const pocketPoly = makeRectPoly(0, 0, 50, 36, true);

    // Test 1: Aluminum/Brass 45 deg engagement target
    const alAdaptive = generate2DAdaptiveToolpath({
      operationId: 'adaptive-al-45',
      tool,
      outerBoundary: pocketPoly,
      topZMm: 0,
      bottomZMm: -6,
      stepdownMm: 6,
      targetEngagementDeg: 45,
      clearanceZMm: 15,
      retractZMm: 5,
    });
    expect(alAdaptive.trochoidReturnCount).toBeGreaterThan(0);
    expect(alAdaptive.clearedAreaFraction).toBeGreaterThan(0.85);
    expect(alAdaptive.engagementOvershootDeg).toBeLessThanOrEqual(1.5);
    expect(alAdaptive.maxEngagementAngleDeg).toBeLessThanOrEqual(45 + 2.0);

    // Independent re-audit via exported simulator
    const independentAudit = measureToolpathMaxEngagementDeg(
      alAdaptive.moves,
      tool.diameterMm * 0.5,
      pocketPoly,
    );
    expect(independentAudit.maxEngagementDeg).toBeLessThanOrEqual(45 + 2.0);

    // Test 2: Stainless 304/316L 36 deg engagement target (critical work-hardening protection)
    const ssAdaptive = generate2DAdaptiveToolpath({
      operationId: 'adaptive-ss-36',
      tool,
      outerBoundary: pocketPoly,
      topZMm: 0,
      bottomZMm: -4,
      stepdownMm: 4,
      targetEngagementDeg: 36,
      clearanceZMm: 15,
      retractZMm: 5,
    });
    expect(ssAdaptive.engagementOvershootDeg).toBeLessThanOrEqual(1.5);
    expect(ssAdaptive.maxEngagementAngleDeg).toBeLessThanOrEqual(36 + 2.0);

    // Test 3: Adaptive pocket WITH central island (50x36 mm pocket, 10x12 mm island) -> 0 Z-Map gouges + C-06 PASS
    const islandPoly = makeRectPoly(20, 12, 30, 24, false);
    const islandAdaptive = generate2DAdaptiveToolpath({
      operationId: 'adaptive-island-45',
      tool,
      outerBoundary: pocketPoly,
      islands: [islandPoly],
      topZMm: 0,
      bottomZMm: -5,
      stepdownMm: 5,
      targetEngagementDeg: 45,
      clearanceZMm: 15,
      retractZMm: 5,
    });
    expect(islandAdaptive.maxEngagementAngleDeg).toBeLessThanOrEqual(45 + 2.0);
    const islandSim = createZMapSimulator({
      stockBoundsMm: { min: [-2, -2, -6], max: [52, 38, 0] },
      requestedPitchMm: 0.25,
    });
    islandSim.simulateOperation(islandAdaptive);
    const islandGouge = islandSim.verifyGouges((x, y) => {
      const inOuter = x >= -1e-4 && x <= 50 + 1e-4 && y >= -1e-4 && y <= 36 + 1e-4;
      const inIsl = x > 20 + 1e-4 && x < 30 - 1e-4 && y > 12 + 1e-4 && y < 24 - 1e-4;
      return inOuter && !inIsl ? -5 : 0;
    }, 0.015);
    expect(islandGouge.gougeCount).toBe(0);

    // Analytic formula cross-check
    expect(computeAnalyticEngagementDeg(3 * (1 - Math.cos(Math.PI / 4)), 3)).toBeCloseTo(45, 9);
  }, 30_000);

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
  }, 30_000);
});
