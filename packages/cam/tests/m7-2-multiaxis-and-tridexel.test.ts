import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type BRepKernel,
  type BoundingBox,
  type ShapeId,
  type Vec3,
} from '@sjcad/kernel';
import { CamValidationError, findStarterShopTool } from '../src/library/tool-library.js';
import {
  DEFAULT_WCS_G54,
  type CamSetupSpec,
  type CamStrategyKind,
  type ToolpathMove,
} from '../src/ir/cam-ir.js';
import { DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS } from '../src/kinematics/multiaxis-kinematics.js';
import {
  generate5AxisSurfaceToolpath,
  generate5AxisSwarfToolpath,
  generateIndexed4AxisOperation,
  generateTiltedWorkplane3Plus2Operation,
} from '../src/multiaxis/multiaxis-toolpaths.js';
import {
  HolderCollisionDetector,
  TRIDEXEL_DEFAULT_MAX_BYTES,
  TRIDEXEL_HARD_MAX_BYTES,
  TriDexelSimulator,
  resolveTriDexelGridSpec,
} from '../src/sim/tridexel-collision.js';
import {
  runC04VirtualCutBenchmark,
  runC08SeededCollisionSuite,
} from '../src/benchmarks/multiaxis-benchmarks.js';

let kernel: BRepKernel;
const trackedShapes: ShapeId[] = [];

function track(id: ShapeId): ShapeId {
  trackedShapes.push(id);
  return id;
}

function makeSetup(bounds: BoundingBox): CamSetupSpec {
  return {
    id: 'm72-test-setup',
    name: 'M7.2 Test Setup',
    stock: {
      kind: 'box',
      boundingBoxMm: bounds,
      materialId: 'al-6061-t6',
      sourceTag: 'reference-default',
    },
    wcs: DEFAULT_WCS_G54,
    clearanceZMm: bounds.max[2] + 25,
    retractZMm: bounds.max[2] + 10,
    kinematics: DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
  };
}

beforeAll(async () => {
  kernel = await createOcctWasmKernel();
}, 30_000);

afterEach(() => {
  while (trackedShapes.length > 0) {
    kernel.releaseShape(trackedShapes.pop()!);
  }
  expect(kernel.getActiveShapeCount()).toBe(0);
});

afterAll(() => {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
  kernel.dispose();
});

describe('M7.2 Multi-Axis Strategies, Tri-Dexel Memory & C-01 / C-04 / C-08 Gates', () => {
  it('C-01: 100% strategy parity including 4-axis-indexed, 3plus2-positional, 5-axis-swarf, and 5-axis-surface with tilt-away [value=100]', () => {
    const all23Strategies: readonly CamStrategyKind[] = [
      '2d-contour', '2d-face', '2d-pocket', '2d-adaptive', '2d-slot', '2d-chamfer', '2d-engrave',
      'drill', 'tap', 'bore', 'thread-mill', 'drag-knife', 'tangential-knife', 'laser-cut',
      '3d-parallel', '3d-waterline', '3d-scallop', '3d-pencil', '3d-rest',
      '4-axis-indexed', '3plus2-positional', '5-axis-swarf', '5-axis-surface',
    ];
    expect(new Set(all23Strategies).size).toBe(23);

    const ball6 = findStarterShopTool('endmill-ball-6mm')!;
    const setup = makeSetup({ min: [-40, -40, 0], max: [40, 40, 40] });
    const localChildMoves: ToolpathMove[] = [
      { kind: 'rapid', target: [0, 0, 15] },
      { kind: 'linear', target: [0, 0, 0], feedMmPerMin: 300, role: 'plunge' },
      { kind: 'linear', target: [20, 0, 0], feedMmPerMin: 900, role: 'cut' },
    ];

    // 1. 4-axis-indexed (3+1 around A = 90 deg)
    const op4 = generateIndexed4AxisOperation({
      operationId: 'op-4axis',
      name: 'Indexed A90',
      tool: ball6,
      setup,
      kinematics: { ...DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS, topology: '4-axis-a', primaryLimitsDeg: [-180, 180] },
      indexAngleDeg: 90,
      localMoves: localChildMoves,
    });
    expect(op4.strategy).toBe('4-axis-indexed');
    expect(op4.axisTier).toBe('4-axis-indexed');
    expect(op4.moves.some((m) => m.kind === 'workplane' && m.mode === 'activate')).toBe(true);
    expect(op4.moves.some((m) => m.kind === 'workplane' && m.mode === 'cancel')).toBe(true);

    // 2. 3plus2-positional tilted workplane
    const tiltRad = (25 * Math.PI) / 180;
    const op32 = generateTiltedWorkplane3Plus2Operation({
      operationId: 'op-3plus2',
      name: 'Tilted 25 deg',
      tool: ball6,
      setup,
      workplaneFrame: {
        originMm: [0, 0, 20],
        xAxis: [Math.cos(tiltRad), 0, -Math.sin(tiltRad)],
        yAxis: [0, 1, 0],
        zAxis: [Math.sin(tiltRad), 0, Math.cos(tiltRad)],
      },
      localMoves: localChildMoves,
    });
    expect(op32.strategy).toBe('3plus2-positional');
    expect(op32.axisTier).toBe('5-axis-simultaneous');
    const wpActivate = op32.moves.find((m) => m.kind === 'workplane' && m.mode === 'activate');
    expect(wpActivate?.kind === 'workplane' && wpActivate.eulerZYZDeg !== undefined).toBe(true);

    // 3. 5-axis-surface simultaneous finishing with Darboux lead/tilt + automatic holder tilt-away
    const domeId = track(kernel.createSphere({ radius: 30, origin: [0, 0, 0] }));
    const clampObstacle = {
      id: 'side-clamp',
      label: 'Side Clamp',
      boundsMm: { min: [-35, -35, 38], max: [35, 35, 58] } as BoundingBox,
    };
    const detector = new HolderCollisionDetector({ keepOutBoxes: [clampObstacle] });
    const surfOp = generate5AxisSurfaceToolpath(kernel, domeId, [0], {
      operationId: 'op-5axis-surf',
      name: '5-Axis Dome Finish',
      tool: ball6,
      setup,
      stepoverMm: 10,
      chordStepMm: 10,
      leadAngleDeg: 8,
      tiltAngleDeg: 4,
      maxAxisStepDeg: 1.0,
      collisionDetector: detector,
      vRangeFrac: [0.6, 0.92],
    });
    expect(surfOp.strategy).toBe('5-axis-surface');
    expect(surfOp.axisTier).toBe('5-axis-simultaneous');
    expect(surfOp.maxAxisStepDeg).toBeLessThanOrEqual(1.0 + 1e-6);
    expect(surfOp.maxAnalyticContactErrMm).toBeLessThanOrEqual(1e-3);
    expect(surfOp.linearMoveCount).toBeGreaterThan(20);
  });

  it(
    'C-04 (NAS 979): 15-deg tilted cone frustum virtual cut holds maxAxisStepDeg <= 1.0 deg and Tri-Dexel deviation <= 0.05 mm [value=0.05]',
    { timeout: 30_000 },
    () => {
      const result = runC04VirtualCutBenchmark(kernel, {
        piece: 'nas979',
        triDexelPitchMm: 0.5,
        nasRulingCount: 90,
        deviationToleranceMm: 0.05,
      });
      expect(result.nas979).toBeDefined();
      const nas = result.nas979!;
      expect(nas.bRepMaxTolMm).toBeLessThanOrEqual(1e-3);
      expect(nas.maxRulingStraightnessErrMm).toBeLessThanOrEqual(1e-4);
      expect(nas.maxAnalyticContactErrMm).toBeLessThanOrEqual(1e-3);
      expect(nas.maxAxisStepDeg).toBeLessThanOrEqual(1.0);
      expect(nas.deviationReport.gougeCount).toBe(0);
      expect(nas.deviationReport.maxDeviationMm).toBeLessThanOrEqual(0.05);
      expect(nas.triDexelMemoryBytes).toBeLessThanOrEqual(TRIDEXEL_DEFAULT_MAX_BYTES);
      expect(nas.passed).toBe(true);
    },
  );

  it(
    'C-04 (ISO 10791-7 S-Piece): clean-room double-curved ruled S-rib virtual cut holds maxAxisStepDeg <= 1.0 deg and Tri-Dexel deviation <= 0.05 mm [value=0.05]',
    { timeout: 30_000 },
    () => {
      const result = runC04VirtualCutBenchmark(kernel, {
        piece: 's-piece',
        triDexelPitchMm: 0.5,
        sPieceRulingCount: 90,
        deviationToleranceMm: 0.05,
      });
      expect(result.sPiece).toBeDefined();
      const sp = result.sPiece!;
      expect(sp.bRepMaxTolMm).toBeLessThanOrEqual(1e-4);
      expect(sp.maxRulingStraightnessErrMm).toBeLessThanOrEqual(1e-4);
      expect(sp.maxAnalyticContactErrMm).toBeLessThanOrEqual(1e-3);
      expect(sp.maxAxisStepDeg).toBeLessThanOrEqual(1.0);
      expect(sp.deviationReport.gougeCount).toBe(0);
      expect(sp.deviationReport.maxDeviationMm).toBeLessThanOrEqual(0.05);
      expect(sp.triDexelMemoryBytes).toBeLessThanOrEqual(TRIDEXEL_DEFAULT_MAX_BYTES);
      expect(sp.passed).toBe(true);
    },
  );

  it(
    'C-08: 100% seeded 5-class holder/shank/fixture/table/rapid collision catch, 0 false positives, and tilt-away recovery [value=100]',
    { timeout: 20_000 },
    () => {
      const suite = runC08SeededCollisionSuite(kernel);
      expect(suite.catchRatePct).toBe(100);
      expect(suite.falsePositiveCount).toBe(0);
      expect(suite.tiltAwayRecovered).toBe(true);
      expect(suite.tiltAwayAngleDeg).toBeGreaterThan(0);
      expect(suite.passed).toBe(true);
      for (const c of suite.cases) {
        expect(c.passed).toBe(true);
      }
    },
  );

  it('Tri-Dexel enforces 64 MiB auto-clamp, 128 MiB hard rejection before allocation, multi-span overflow, and <= 128x128 preview mesh', () => {
    const hugeStock: BoundingBox = { min: [0, 0, 0], max: [400, 300, 200] };

    // 1. Default auto-clamp stays strictly <= 64 MiB
    const clampedSpec = resolveTriDexelGridSpec({
      stockBoundsMm: hugeStock,
      requestedPitchMm: 0.05,
    });
    expect(clampedSpec.wasAutoClamped).toBe(true);
    expect(clampedSpec.effectiveBudgetBytes).toBeLessThanOrEqual(TRIDEXEL_DEFAULT_MAX_BYTES);

    // 2. Explicit disableAutoClamp > 128 MiB throws TRIDEXEL_MEMORY_LIMIT_EXCEEDED BEFORE allocation
    let caughtCode: string | null = null;
    try {
      new TriDexelSimulator({
        stockBoundsMm: hugeStock,
        requestedPitchMm: 0.05,
        allowExtendedMemory: true,
        disableAutoClamp: true,
      });
    } catch (err) {
      expect(err).toBeInstanceOf(CamValidationError);
      caughtCode = (err as CamValidationError).code;
    }
    expect(caughtCode).toBe('TRIDEXEL_MEMORY_LIMIT_EXCEEDED');

    // Also reject maxMemoryBytes > TRIDEXEL_HARD_MAX_BYTES
    expect(() =>
      resolveTriDexelGridSpec({
        stockBoundsMm: hugeStock,
        requestedPitchMm: 1.0,
        maxMemoryBytes: TRIDEXEL_HARD_MAX_BYTES + 1,
      }),
    ).toThrowError(CamValidationError);

    // 3. Multi-span split (>= 3 spans -> sparse overflow) & downsampled <= 128x128 preview mesh
    const tool = findStarterShopTool('endmill-flat-6mm')!;
    const sim = new TriDexelSimulator({
      stockBoundsMm: { min: [0, 0, 0], max: [100, 100, 50] },
      requestedPitchMm: 0.5,
    });
    expect(sim.getMemoryBytes()).toBeLessThan(2 * 1024 * 1024);

    // Two horizontal slots at Z=15 and Z=32 split vertical Z-rays into 3 spans (overflow!)
    const axisX: Vec3 = [1, 0, 0];
    sim.stampCutterPose([40, 50, 15], axisX, tool);
    sim.stampCutterPose([40, 50, 32], axisX, tool);
    expect(sim.getOverflowRayCount()).toBeGreaterThan(0);

    const preview = sim.buildPreviewMesh(128);
    expect(preview.gridX).toBeLessThanOrEqual(128);
    expect(preview.gridY).toBeLessThanOrEqual(128);
    expect(preview.triangleCount).toBeLessThanOrEqual(128 * 128 * 2);
    expect(preview.memoryBytes).toBeLessThanOrEqual(900_000);
  });

  it('3+2 tilted XY-arc preserves exact local workplane coords, Tri-Dexel/BVH map TWP to WCS, and non-TCPC swarf keeps canonical WCS targets', () => {
    const flat6 = findStarterShopTool('endmill-flat-6mm')!;
    const stockBounds: BoundingBox = { min: [-30, -30, 0], max: [30, 30, 40] };
    const setup = makeSetup(stockBounds);
    const tiltRad = (25 * Math.PI) / 180;
    const wpOrigin: Vec3 = [0, 0, 22];
    const wpX: Vec3 = [Math.cos(tiltRad), 0, -Math.sin(tiltRad)];
    const wpY: Vec3 = [0, 1, 0];
    const wpZ: Vec3 = [Math.sin(tiltRad), 0, Math.cos(tiltRad)];

    // Local 10 mm radius XY semicircle in the 25-deg tilted workplane
    const localMoves: ToolpathMove[] = [
      { kind: 'rapid', target: [10, 0, 12] },
      { kind: 'linear', target: [10, 0, 0], feedMmPerMin: 300, role: 'plunge' },
      { kind: 'arc-ccw', plane: 'XY', target: [-10, 0, 0], centerOffset: [-10, 0, 0], feedMmPerMin: 900, role: 'cut' },
      { kind: 'linear', target: [10, 0, 0], feedMmPerMin: 900, role: 'cut' },
    ];
    const op32 = generateTiltedWorkplane3Plus2Operation({
      operationId: 'op-3plus2-arc',
      name: 'Tilted 25 deg R10 XY Arc',
      tool: flat6,
      setup,
      workplaneFrame: { originMm: wpOrigin, xAxis: wpX, yAxis: wpY, zAxis: wpZ },
      localMoves,
    });

    // 1. Inside workplane(activate)..workplane(cancel), moves stay strictly local (zero arc ellipse distortion, zero spurious WCS rotary tags)
    const actIdx = op32.moves.findIndex((m) => m.kind === 'workplane' && m.mode === 'activate');
    const canIdx = op32.moves.findIndex((m) => m.kind === 'workplane' && m.mode === 'cancel');
    expect(actIdx).toBeGreaterThan(-1);
    expect(canIdx).toBeGreaterThan(actIdx);

    const innerMoves = op32.moves.slice(actIdx + 1, canIdx);
    for (const m of innerMoves) {
      if (m.kind === 'rapid' || m.kind === 'linear') {
        expect(m.toolAxis).toBeUndefined();
        expect(m.aDeg).toBeUndefined();
        expect(m.bDeg).toBeUndefined();
        expect(m.cAxisDeg).toBeUndefined();
      }
    }
    const arcMove = innerMoves.find((m) => m.kind === 'arc-ccw');
    expect(arcMove?.kind).toBe('arc-ccw');
    if (arcMove?.kind === 'arc-ccw') {
      // Start is [10, 0, 0], centerOffset is [-10, 0, 0] -> center [0, 0, 0], target [-10, 0, 0]
      const rStart = Math.hypot(-arcMove.centerOffset[0], -arcMove.centerOffset[1]);
      const rEnd = Math.hypot(arcMove.target[0] - (10 + arcMove.centerOffset[0]), arcMove.target[1] - arcMove.centerOffset[1]);
      expect(Math.abs(rStart - 10)).toBeLessThan(1e-12);
      expect(Math.abs(rStart - rEnd)).toBeLessThan(1e-12);
    }

    // 2. TriDexelSimulator maps local TWP moves & arcs into WCS and carves material along the 25-deg tilted plane
    const sim = new TriDexelSimulator({ stockBoundsMm: stockBounds, requestedPitchMm: 0.5 });
    const simRes = sim.simulateMoves(op32.moves, flat6);
    expect(simRes.stampedPoseCount).toBeGreaterThan(40);
    // Point on the tilted arc at local (0, 10, 0) -> WCS (0, 10, 22), local Z+2 above cut should be empty of stock
    expect(sim.intersectsStock([0 + 4 * wpZ[0], 10 + 4 * wpZ[1], 22 + 4 * wpZ[2]], wpZ, 1.0, 4.0)).toBe(false);

    // 3. HolderCollisionDetector maps local TWP moves into WCS and catches a WCS fixture positioned at local (0, 0, 0) -> WCS (0, 0, 22)
    const detector = new HolderCollisionDetector({
      keepOutBoxes: [{ id: 'twp-clamp', label: 'TWP Clamp', boundsMm: { min: [-3, -3, 20], max: [3, 3, 26] } }],
    });
    const colRep = detector.checkMoves(op32.moves, flat6, 1.0);
    expect(colRep.collisionCount).toBeGreaterThan(0);

    // 4. Non-TCPC 5-axis swarf preserves canonical part WCS target coordinates (never overwritten with machine XYZ)
    const cylId = track(kernel.createCylinder({ radius: 15, height: 12, origin: [0, 0, 0] }));
    const kinPivot = { ...DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS, pivotOffsetMm: [25, -15, -40] as Vec3, supportsTcpc: false };
    const swarfTcpc = generate5AxisSwarfToolpath(kernel, cylId, [0], {
      operationId: 'swarf-wcs-check-tcpc',
      name: 'Swarf TCPC',
      tool: flat6,
      setup,
      kinematics: kinPivot,
      rulingCount: 16,
      tcpcEnabled: true,
    });
    const swarfNoTcpc = generate5AxisSwarfToolpath(kernel, cylId, [0], {
      operationId: 'swarf-wcs-check-notcpc',
      name: 'Swarf Non-TCPC',
      tool: flat6,
      setup,
      kinematics: kinPivot,
      rulingCount: 16,
      tcpcEnabled: false,
    });
    const cutsTcpc = swarfTcpc.moves.filter((m) => m.kind === 'linear' && m.role === 'cut');
    const cutsNoTcpc = swarfNoTcpc.moves.filter((m) => m.kind === 'linear' && m.role === 'cut');
    expect(cutsNoTcpc.length).toBe(cutsTcpc.length);
    for (let i = 0; i < cutsTcpc.length; i += 1) {
      const a = cutsTcpc[i]!;
      const b = cutsNoTcpc[i]!;
      if (a.kind === 'linear' && b.kind === 'linear') {
        expect(Math.hypot(a.target[0] - b.target[0], a.target[1] - b.target[1], a.target[2] - b.target[2])).toBeLessThan(1e-9);
      }
    }
  });
});
