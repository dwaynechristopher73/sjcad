import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Contour2D, Polygon2D } from '@sjcad/interchange';
import {
  CamValidationError,
  checkStockFitsMachineEnvelope,
  computeMaterialFeedsAndSpeeds,
  DEFAULT_CNC_ENVELOPE_MM,
  DEFAULT_MATERIAL_PRESETS,
  findStarterShopTool,
  STARTER_SHOP_TOOL_LIBRARY,
  validateCamToolDefinition,
  type CamToolDefinition,
} from '../src/library/tool-library.js';
import {
  assembleCamProgram,
  computeArcMoveGeometry,
  DEFAULT_WCS_G54,
  validateCamSetupSpec,
  validateCamWcsFrame,
  type CamSetupSpec,
  type CamStockDefinition,
  type CamWcsFrame,
} from '../src/ir/cam-ir.js';
import {
  computeAnalyticEngagementDeg,
  generate2DAdaptiveToolpath,
  generate2DContourToolpath,
  generate2DPocketToolpath,
  generateDrillCycleToolpath,
  generateHelicalThreadMillToolpath,
  measureToolpathMaxEngagementDeg,
} from '../src/toolpaths/milling-25d.js';
import {
  generateKnifeCamOperation,
  generateKnifeCamProgram,
} from '../src/toolpaths/knife-cam-adapter.js';
import { createZMapSimulator } from '../src/sim/zmap-simulator.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const CAM_SRC_DIR = resolve(THIS_DIR, '../src');

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collectTsFiles(full));
    } else if (entry.endsWith('.ts')) {
      out.push(full);
    }
  }
  return out;
}

function makeRectPoly(x0: number, y0: number, x1: number, y1: number, ccw = true): Polygon2D {
  const pts: Polygon2D = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  return ccw ? pts : [...pts].reverse();
}

function makeRoundedRectContour(
  id: string,
  width: number,
  height: number,
  cornerRadius: number,
): Contour2D {
  const r = cornerRadius;
  const w = width;
  const h = height;
  return {
    id,
    role: 'outer',
    closed: true,
    nestingDepth: 0,
    curves: [
      { kind: 'line', start: [r, 0], end: [w - r, 0] },
      { kind: 'arc', center: [w - r, r], radius: r, startAngle: -Math.PI / 2, sweepAngle: Math.PI / 2 },
      { kind: 'line', start: [w, r], end: [w, h - r] },
      { kind: 'arc', center: [w - r, h - r], radius: r, startAngle: 0, sweepAngle: Math.PI / 2 },
      { kind: 'line', start: [w - r, h], end: [r, h] },
      { kind: 'arc', center: [r, h - r], radius: r, startAngle: Math.PI / 2, sweepAngle: Math.PI / 2 },
      { kind: 'line', start: [0, h - r], end: [0, r] },
      { kind: 'arc', center: [r, r], radius: r, startAngle: Math.PI, sweepAngle: Math.PI / 2 },
    ],
  };
}

function makeDefaultSetup(): CamSetupSpec {
  const stock: CamStockDefinition = {
    kind: 'box',
    boundingBoxMm: { min: [0, 0, -20], max: [100, 80, 0] },
    materialId: 'al-6061-t6',
    sourceTag: 'reference-default',
  };
  return {
    id: 'setup-1',
    name: 'M7.1 Test Setup',
    stock,
    wcs: DEFAULT_WCS_G54,
    clearanceZMm: 15,
    retractZMm: 5,
    keepOutBoxes: [
      {
        id: 'vise-fixed-jaw',
        label: '6 in Kurt Vise Fixed Jaw',
        boundsMm: { min: [-20, 80, -35], max: [120, 105, 5] },
      },
    ],
    machineEnvelope: DEFAULT_CNC_ENVELOPE_MM,
  };
}

describe('M7.1 Tool Library, Stock/WCS IR & OR-08 Non-Lock-In', () => {
  it('validates starter shop library, Haas/Tormach 406x279x254 envelope, and alloy presets all tagged reference-default', () => {
    expect(DEFAULT_CNC_ENVELOPE_MM.xTravelMm).toBe(406);
    expect(DEFAULT_CNC_ENVELOPE_MM.yTravelMm).toBe(279);
    expect(DEFAULT_CNC_ENVELOPE_MM.zTravelMm).toBe(254);
    expect(DEFAULT_CNC_ENVELOPE_MM.sourceTag).toBe('reference-default');

    expect(STARTER_SHOP_TOOL_LIBRARY.length).toBeGreaterThanOrEqual(15);
    for (const tool of STARTER_SHOP_TOOL_LIBRARY) {
      expect(() => validateCamToolDefinition(tool)).not.toThrow();
      expect(tool.sourceTag).toBe('reference-default');
    }

    for (const preset of Object.values(DEFAULT_MATERIAL_PRESETS)) {
      expect(preset.sourceTag).toBe('reference-default');
    }

    const endmill6 = findStarterShopTool('endmill-flat-6mm')!;
    const alParams = computeMaterialFeedsAndSpeeds(endmill6, 'al-6061-t6');
    const ssParams = computeMaterialFeedsAndSpeeds(endmill6, 'stainless-304-316l');
    const brassParams = computeMaterialFeedsAndSpeeds(endmill6, 'brass-c36000');

    expect(alParams.spindleRpm).toBeLessThanOrEqual(10_000);
    expect(ssParams.spindleRpm).toBeLessThan(alParams.spindleRpm);
    expect(ssParams.coolant).toBe('flood');
    expect(ssParams.targetEngagementAngleDeg).toBeLessThanOrEqual(40);
    expect(brassParams.sourceTag).toBe('reference-default');

    const fitOk = checkStockFitsMachineEnvelope({ min: [0, 0, -25], max: [200, 150, 0] });
    expect(fitOk.fits).toBe(true);
    const fitOver = checkStockFitsMachineEnvelope({ min: [0, 0, -25], max: [500, 300, 0] });
    expect(fitOver.fits).toBe(false);
    expect(fitOver.exceededAxes).toEqual(['X', 'Y']);
  });

  it('throws structured CamValidationError on invalid tools, WCS frames, stock, and collapsed offsets', () => {
    const base = findStarterShopTool('endmill-flat-6mm')!;
    const badDia: CamToolDefinition = { ...base, diameterMm: 0 };
    expect(() => validateCamToolDefinition(badDia)).toThrow(CamValidationError);

    const badCorner: CamToolDefinition = { ...base, kind: 'bull-nose', cornerRadiusMm: 3.5 };
    expect(() => validateCamToolDefinition(badCorner)).toThrow(CamValidationError);

    const badFlute: CamToolDefinition = { ...base, fluteLengthMm: -1 };
    expect(() => validateCamToolDefinition(badFlute)).toThrow(CamValidationError);

    // Non-orthonormal WCS
    const nonOrthoWcs: CamWcsFrame = {
      gCodeOffset: 'G54',
      originMm: [0, 0, 0],
      xAxis: [1, 0, 0],
      yAxis: [0.5, 0.8660254, 0],
      zAxis: [0, 0, 1],
    };
    expect(() => validateCamWcsFrame(nonOrthoWcs)).toThrow(CamValidationError);

    // Left-handed WCS
    const leftHandedWcs: CamWcsFrame = {
      gCodeOffset: 'G55',
      originMm: [0, 0, 0],
      xAxis: [1, 0, 0],
      yAxis: [0, 1, 0],
      zAxis: [0, 0, -1],
    };
    expect(() => validateCamWcsFrame(leftHandedWcs)).toThrow(CamValidationError);

    // Negative stepdown
    expect(() =>
      generate2DContourToolpath({
        operationId: 'bad-step',
        tool: base,
        polygon: makeRectPoly(0, 0, 20, 20),
        topZMm: 0,
        bottomZMm: -5,
        stepdownMm: -1,
        clearanceZMm: 10,
        retractZMm: 2,
      }),
    ).toThrow(CamValidationError);

    // Tool wider than pocket -> EMPTY_OFFSET_COLLAPSE
    const tool12 = findStarterShopTool('endmill-flat-12mm')!;
    try {
      generate2DPocketToolpath({
        operationId: 'narrow-pocket',
        tool: tool12,
        outerBoundary: makeRectPoly(0, 0, 10, 40),
        topZMm: 0,
        bottomZMm: -5,
        stepdownMm: 2.5,
        stepoverMm: 4,
        clearanceZMm: 10,
        retractZMm: 2,
      });
      expect.unreachable('Expected EMPTY_OFFSET_COLLAPSE');
    } catch (err) {
      expect(err).toBeInstanceOf(CamValidationError);
      expect((err as CamValidationError).code).toBe('EMPTY_OFFSET_COLLAPSE');
    }
  });

  it('enforces OR-08 non-lock-in: zero G-code text strings or post-processor emitters in non-post CAM modules', () => {
    const allModules = collectTsFiles(CAM_SRC_DIR).filter((p) => !p.endsWith('src/index.ts'));
    const m71ModuleSuffixes = [
      'src/ir/cam-ir.ts',
      'src/library/tool-library.ts',
      'src/sim/zmap-simulator.ts',
      'src/toolpaths/drop-cutter-3axis.ts',
      'src/toolpaths/knife-cam-adapter.ts',
      'src/toolpaths/milling-25d.ts',
    ];
    const m71Modules = allModules.filter((p) =>
      m71ModuleSuffixes.some((suffix) => p.replaceAll('\\', '/').endsWith(suffix)),
    );
    expect(m71Modules.length).toBe(6);

    // Check no formatted G-code command strings or post-processor dialect writers exist in M7.1/M7.2 (non-post) code
    const nonPostModules = allModules.filter(
      (p) => !p.replaceAll('\\', '/').includes('/src/posts/'),
    );
    const forbiddenGcodeLine = /['"`]\s*(?:G0?0|G0?1|G0?2|G0?3|G81|G83|G84|M0?3|M0?5|M0?8|M30)\s+[XYZFS]/;
    for (const filePath of nonPostModules) {
      const content = readFileSync(filePath, 'utf8');
      expect(forbiddenGcodeLine.test(content), `Forbidden G-code text in ${filePath}`).toBe(false);
    }

    const setup = makeDefaultSetup();
    validateCamSetupSpec(setup);
    const tool = findStarterShopTool('endmill-flat-6mm')!;
    const circleOp = generate2DContourToolpath({
      operationId: 'op-boss',
      tool,
      contour: {
        id: 'boss-1',
        role: 'outer',
        closed: true,
        nestingDepth: 0,
        curves: [{ kind: 'circle', center: [50, 40], radius: 15 }],
      },
      side: 'outside',
      topZMm: 0,
      bottomZMm: -4,
      stepdownMm: 2,
      clearanceZMm: 15,
      retractZMm: 5,
    });
    const program = assembleCamProgram('prog-1', 'M7.1 OR-08 Program', setup, [circleOp]);
    const serialized = JSON.stringify(program);
    expect(/\b(?:G00|G01|G02|G03|G81|G83|M03|M05|M30)\b/.test(serialized)).toBe(false);
    expect(program.analyticArcCount).toBeGreaterThan(0);
    expect(program.estimatedTimeSec).toBeGreaterThan(0);
  });
});

describe('M7.1 2.5D Milling & Knife CAM Bridge', () => {
  it('C-03: true circular arcs preserved as native arc-cw/arc-ccw IR moves on circular bosses, bores, and rounded contours [value=100]', () => {
    const tool = findStarterShopTool('endmill-flat-6mm')!;
    const rTool = tool.diameterMm * 0.5;

    // 1. Circular boss (outside offset -> R' = 20 + 3 = 23 mm)
    const bossOp = generate2DContourToolpath({
      operationId: 'boss-circle',
      tool,
      contour: {
        id: 'boss-circle',
        role: 'outer',
        closed: true,
        nestingDepth: 0,
        curves: [{ kind: 'circle', center: [30, 25], radius: 20 }],
      },
      side: 'outside',
      topZMm: 0,
      bottomZMm: -3,
      stepdownMm: 3,
      clearanceZMm: 12,
      retractZMm: 4,
    });
    const bossCutArcs = bossOp.moves.filter(
      (m) => (m.kind === 'arc-cw' || m.kind === 'arc-ccw') && m.role === 'cut',
    );
    const bossCutLines = bossOp.moves.filter((m) => m.kind === 'linear' && m.role === 'cut');
    expect(bossCutArcs.length).toBe(1);
    expect(bossCutLines.length).toBe(0);
    expect(bossCutArcs[0]!.kind).toBe('arc-cw'); // climb outside
    const bossCutIdx = bossOp.moves.indexOf(bossCutArcs[0]!);
    const bossPrevMove = bossOp.moves[bossCutIdx - 1]!;
    expect(bossPrevMove.kind === 'arc-cw' || bossPrevMove.kind === 'arc-ccw' || bossPrevMove.kind === 'linear').toBe(true);
    const bossStart = (bossPrevMove as { target: readonly [number, number, number] }).target;
    const bossGeom = computeArcMoveGeometry(
      bossStart,
      bossCutArcs[0] as Extract<(typeof bossOp.moves)[number], { kind: 'arc-cw' | 'arc-ccw' }>,
    );
    expect(bossGeom.radiusMm).toBeCloseTo(20 + rTool, 9);
    expect(bossGeom.center[0]).toBeCloseTo(30, 9);
    expect(bossGeom.center[1]).toBeCloseTo(25, 9);

    // 2. Circular bore (inside offset -> R' = 12 - 3 = 9 mm)
    const boreOp = generate2DContourToolpath({
      operationId: 'bore-circle',
      tool,
      contour: {
        id: 'bore-circle',
        role: 'hole',
        closed: true,
        nestingDepth: 1,
        curves: [{ kind: 'circle', center: [30, 25], radius: 12 }],
      },
      side: 'inside',
      topZMm: 0,
      bottomZMm: -5,
      stepdownMm: 5,
      clearanceZMm: 12,
      retractZMm: 4,
    });
    const boreCutArcs = boreOp.moves.filter(
      (m) => (m.kind === 'arc-cw' || m.kind === 'arc-ccw') && m.role === 'cut',
    );
    expect(boreCutArcs.length).toBe(1);
    expect(boreCutArcs[0]!.kind).toBe('arc-ccw'); // climb inside
    const boreIdx = boreOp.moves.indexOf(boreCutArcs[0]!);
    const boreStart = (boreOp.moves[boreIdx - 1] as { target: readonly [number, number, number] }).target;
    const boreGeom = computeArcMoveGeometry(
      boreStart,
      boreCutArcs[0] as Extract<(typeof boreOp.moves)[number], { kind: 'arc-cw' | 'arc-ccw' }>,
    );
    expect(boreGeom.radiusMm).toBeCloseTo(12 - rTool, 9);

    // 3. Rounded rectangle (4 lines + 4 analytic 90-deg corner arcs -> all 4 arcs preserved!)
    const roundedOp = generate2DContourToolpath({
      operationId: 'rounded-rect',
      tool,
      contour: makeRoundedRectContour('rr-1', 60, 40, 8),
      side: 'outside',
      topZMm: 0,
      bottomZMm: -4,
      stepdownMm: 4,
      clearanceZMm: 12,
      retractZMm: 4,
    });
    const rrCutArcs = roundedOp.moves.filter(
      (m) => (m.kind === 'arc-cw' || m.kind === 'arc-ccw') && m.role === 'cut',
    );
    const rrCutLines = roundedOp.moves.filter((m) => m.kind === 'linear' && m.role === 'cut');
    expect(rrCutArcs.length).toBe(4);
    expect(rrCutLines.length).toBe(4);

    // Total analytic arcs preserved across all 3 circular/arc contours: 6/6 = 100%
    const expectedAnalyticArcs = 1 + 1 + 4;
    const emittedAnalyticArcs = bossCutArcs.length + boreCutArcs.length + rrCutArcs.length;
    const preservedPct = (emittedAnalyticArcs / expectedAnalyticArcs) * 100;
    expect(preservedPct).toBe(100);

    // Z-Map gouge check across all 3 C-03 contours proving lead-in/out arcs stay on air side (0 gouges!)
    const bossSim = createZMapSimulator({
      stockBoundsMm: { min: [-5, -10, -5], max: [65, 60, 0] },
      requestedPitchMm: 0.25,
    });
    bossSim.simulateOperation(bossOp);
    const bossGouge = bossSim.verifyGouges(
      (x, y) => (Math.hypot(x - 30, y - 25) < 20 - 1e-4 ? 0 : -3),
      0.015,
    );
    expect(bossGouge.gougeCount).toBe(0);

    const boreSim = createZMapSimulator({
      stockBoundsMm: { min: [0, 0, -6], max: [60, 50, 0] },
      requestedPitchMm: 0.25,
    });
    boreSim.simulateOperation(boreOp);
    const boreGouge = boreSim.verifyGouges(
      (x, y) => (Math.hypot(x - 30, y - 25) > 12 + 1e-4 ? 0 : -5),
      0.015,
    );
    expect(boreGouge.gougeCount).toBe(0);

    const rrSim = createZMapSimulator({
      stockBoundsMm: { min: [-10, -10, -5], max: [70, 50, 0] },
      requestedPitchMm: 0.25,
    });
    rrSim.simulateOperation(roundedOp);
    const rrGouge = rrSim.verifyGouges((x, y) => {
      // Signed distance to 60x40 rounded rectangle (R=8)
      const qx = Math.abs(x - 30) - (30 - 8);
      const qy = Math.abs(y - 20) - (20 - 8);
      const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 8;
      return sd < -1e-4 ? 0 : -4;
    }, 0.015);
    expect(rrGouge.gougeCount).toBe(0);
  });

  it('generates multi-island 2.5D pocket via Clipper2PolygonKernel with zero island intrusion', () => {
    const tool = findStarterShopTool('endmill-flat-6mm')!;
    const outer = makeRectPoly(0, 0, 100, 80, true);
    const island1 = makeRectPoly(22, 22, 42, 58, false);
    const island2 = makeRectPoly(62, 24, 80, 56, false);

    const pocket = generate2DPocketToolpath({
      operationId: 'pocket-2-islands',
      tool,
      outerBoundary: outer,
      islands: [island1, island2],
      topZMm: 0,
      bottomZMm: -6,
      stepdownMm: 3,
      stepoverMm: 2.4,
      clearanceZMm: 15,
      retractZMm: 5,
    });

    expect(pocket.levelCount).toBeGreaterThanOrEqual(4);
    expect(pocket.ringCount).toBeGreaterThanOrEqual(8);
    expect(pocket.analyticArcCount).toBeGreaterThan(0); // helical ramp entries

    // Verify no cutting point intrudes closer than toolRadius - 1e-3 mm to outer walls or islands
    // (exact Euclidean distance to island rectangles accounts for round corner roll-arounds)
    const distToRect = (px: number, py: number, x0: number, y0: number, x1: number, y1: number): number => {
      const dx = Math.max(x0 - px, 0, px - x1);
      const dy = Math.max(y0 - py, 0, py - y1);
      return Math.hypot(dx, dy);
    };
    const r = tool.diameterMm * 0.5;
    for (const m of pocket.moves) {
      if (m.kind !== 'linear' || m.role !== 'cut') continue;
      const [x, y] = m.target;
      expect(x).toBeGreaterThanOrEqual(r - 1e-3);
      expect(x).toBeLessThanOrEqual(100 - r + 1e-3);
      expect(y).toBeGreaterThanOrEqual(r - 1e-3);
      expect(y).toBeLessThanOrEqual(80 - r + 1e-3);
      expect(distToRect(x, y, 22, 22, 42, 58)).toBeGreaterThanOrEqual(r - 2e-3);
      expect(distToRect(x, y, 62, 24, 80, 56)).toBeGreaterThanOrEqual(r - 2e-3);
    }
  }, '__stryker__' in globalThis ? 120_000 : 30_000);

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
  }, '__stryker__' in globalThis ? 120_000 : 30_000);

  it('generates face, slot, chamfer, engrave, drill/peck/tap/bore cycles, and G-10 helical thread milling', () => {
    const flat6 = findStarterShopTool('endmill-flat-6mm')!;
    const chamfer6 = findStarterShopTool('chamfer-6mm-90deg')!;
    const drill5 = findStarterShopTool('drill-5mm-jobber')!;
    const tapM6 = findStarterShopTool('tap-m6x1')!;
    const bore10 = findStarterShopTool('boring-bar-10mm')!;
    const threadMill = findStarterShopTool('thread-mill-m6-4p5mm')!;

    const faceOp = generate2DContourToolpath({
      operationId: 'face-1',
      mode: '2d-face',
      tool: flat6,
      polygon: makeRectPoly(0, 0, 60, 40),
      topZMm: 1,
      bottomZMm: 0,
      stepdownMm: 1,
      stepoverMm: 4,
      clearanceZMm: 15,
      retractZMm: 5,
    });
    expect(faceOp.strategy).toBe('2d-face');
    expect(faceOp.linearMoveCount).toBeGreaterThan(5);
    expect(faceOp.analyticArcCount).toBeGreaterThan(0);

    const slotOp = generate2DContourToolpath({
      operationId: 'slot-1',
      mode: '2d-slot',
      tool: flat6,
      contour: {
        id: 'slot-line',
        role: 'open',
        closed: false,
        nestingDepth: 0,
        curves: [{ kind: 'line', start: [10, 20], end: [50, 20] }],
      },
      topZMm: 0,
      bottomZMm: -4,
      stepdownMm: 2,
      clearanceZMm: 15,
      retractZMm: 5,
    });
    expect(slotOp.strategy).toBe('2d-slot');

    const chamferOp = generate2DContourToolpath({
      operationId: 'chamfer-1',
      mode: '2d-chamfer',
      tool: chamfer6,
      contour: makeRoundedRectContour('rr-ch', 40, 30, 5),
      side: 'outside',
      topZMm: 0,
      bottomZMm: -0.5,
      stepdownMm: 0.5,
      chamferWidthMm: 0.5,
      clearanceZMm: 15,
      retractZMm: 5,
    });
    expect(chamferOp.strategy).toBe('2d-chamfer');
    expect(chamferOp.analyticArcCount).toBeGreaterThanOrEqual(4);

    const engraveOp = generate2DContourToolpath({
      operationId: 'engrave-1',
      mode: '2d-engrave',
      tool: chamfer6,
      contour: {
        id: 'eng-arc',
        role: 'mark',
        closed: false,
        nestingDepth: 0,
        curves: [{ kind: 'arc', center: [20, 20], radius: 10, startAngle: 0, sweepAngle: Math.PI }],
      },
      topZMm: 0,
      bottomZMm: -0.15,
      stepdownMm: 0.15,
      clearanceZMm: 15,
      retractZMm: 5,
    });
    expect(engraveOp.strategy).toBe('2d-engrave');
    expect(engraveOp.analyticArcCount).toBe(1);

    // Drilling / tapping / boring cycles
    const holes = [
      { xMm: 10, yMm: 10, topZMm: 0, bottomZMm: -12 },
      { xMm: 50, yMm: 10, topZMm: 0, bottomZMm: -12 },
      { xMm: 50, yMm: 30, topZMm: 0, bottomZMm: -12 },
    ];
    for (const cycle of ['spot', 'standard', 'peck', 'chip-break'] as const) {
      const drillOp = generateDrillCycleToolpath({
        operationId: `drill-${cycle}`,
        tool: drill5,
        cycle,
        holes,
        peckDepthMm: 3,
        clearanceZMm: 15,
        retractZMm: 3,
      });
      expect(drillOp.drillCycleCount).toBe(3);
    }
    const tapOp = generateDrillCycleToolpath({
      operationId: 'tap-m6',
      tool: tapM6,
      cycle: 'rigid-tap',
      holes,
      pitchMm: 1.0,
      spindleRpm: 400,
      clearanceZMm: 15,
      retractZMm: 3,
    });
    expect(tapOp.strategy).toBe('tap');
    const tapMove = tapOp.moves.find((m) => m.kind === 'drill-cycle');
    expect(tapMove?.kind === 'drill-cycle' && tapMove.feedMmPerMin).toBe(400);

    const boreOp = generateDrillCycleToolpath({
      operationId: 'bore-1',
      tool: bore10,
      cycle: 'bore',
      holes: [{ xMm: 25, yMm: 25, topZMm: 0, bottomZMm: -15 }],
      dwellSec: 0.5,
      clearanceZMm: 15,
      retractZMm: 3,
    });
    expect(boreOp.strategy).toBe('bore');

    // G-10 Helical Thread Milling (M6 x 1.0 internal, 6 mm deep -> 6 helical turns with ΔZ = 1.0 mm)
    const tmOp = generateHelicalThreadMillToolpath({
      operationId: 'thread-mill-m6',
      tool: threadMill,
      centerXY: [30, 20],
      majorDiameterMm: 6.0,
      pitchMm: 1.0,
      topZMm: 0,
      bottomZMm: -6,
      internal: true,
      handedness: 'right',
      clearanceZMm: 15,
      retractZMm: 3,
    });
    expect(tmOp.strategy).toBe('thread-mill');
    const helicalMoves = tmOp.moves.filter(
      (m) => (m.kind === 'arc-ccw' || m.kind === 'arc-cw') && m.role === 'thread-mill',
    );
    expect(helicalMoves.length).toBe(6);
    for (let i = 1; i < helicalMoves.length; i += 1) {
      const dz =
        (helicalMoves[i] as { target: readonly [number, number, number] }).target[2] -
        (helicalMoves[i - 1] as { target: readonly [number, number, number] }).target[2];
      expect(dz).toBeCloseTo(1.0, 9);
    }
  });

  it('C-10: drag-knife & tangential-knife CAM bridge via knife-kinematics.ts <= 0.05 mm [value=0.02]', () => {
    const dragTool = findStarterShopTool('drag-knife-0p5mm')!;
    const tangTool = findStarterShopTool('tangential-knife-c-axis')!;

    const squareWithArc: Contour2D = makeRoundedRectContour('leather-panel', 60, 40, 8);
    const sharpRect: Contour2D = {
      id: 'sharp-strap',
      role: 'outer',
      closed: true,
      nestingDepth: 0,
      curves: [
        { kind: 'line', start: [0, 0], end: [80, 0] },
        { kind: 'line', start: [80, 0], end: [80, 30] },
        { kind: 'line', start: [80, 30], end: [0, 30] },
        { kind: 'line', start: [0, 30], end: [0, 0] },
      ],
    };

    const dragRes = generateKnifeCamProgram('prog-drag', 'Drag Knife Panel', makeDefaultSetup(), {
      operationId: 'drag-1',
      tool: dragTool,
      contours: [sharpRect, squareWithArc],
      knifeOptions: { mode: 'drag', bladeOffsetMm: 0.5 },
      cutZMm: -2.0,
      retractZMm: 3.0,
      clearanceZMm: 10.0,
    });
    expect(dragRes.operation.strategy).toBe('drag-knife');
    expect(dragRes.operation.maxCornerErrorMm).toBeLessThanOrEqual(0.02);
    expect(dragRes.operation.maxPathErrorMm).toBeLessThanOrEqual(0.05);
    expect(dragRes.program.operations.length).toBe(1);

    const tangRes = generateKnifeCamOperation({
      operationId: 'tang-1',
      tool: tangTool,
      contours: [sharpRect],
      knifeOptions: { mode: 'tangential', liftAngleThresholdDeg: 20, cornerOvercutMm: 0.2 },
      cutZMm: -2.5,
      retractZMm: 3.0,
      clearanceZMm: 10.0,
    });
    expect(tangRes.strategy).toBe('tangential-knife');
    expect(tangRes.totalCornerLifts).toBeGreaterThanOrEqual(3);
    expect(tangRes.moves.some((m) => m.kind === 'linear' && m.cAxisDeg !== undefined)).toBe(true);
  }, 30_000);
});
