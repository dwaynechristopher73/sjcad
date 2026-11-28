import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type BRepKernel,
  type ShapeId,
  type TessellatedMesh,
  type Vec3,
} from '@sjcad/kernel';
import type { Polygon2D } from '@sjcad/interchange';
import {
  CamValidationError,
  findStarterShopTool,
  type CamToolDefinition,
} from '../src/library/tool-library.js';
import type { CamStrategyKind, ToolpathMove } from '../src/ir/cam-ir.js';
import {
  generate2DAdaptiveToolpath,
  generate2DContourToolpath,
  generate2DPocketToolpath,
  generateDrillCycleToolpath,
  generateHelicalThreadMillToolpath,
} from '../src/toolpaths/milling-25d.js';
import { generateKnifeCamOperation } from '../src/toolpaths/knife-cam-adapter.js';
import {
  buildWavyFreeformMesh,
  createHybridSurfaceModelFromBRep,
  createHybridSurfaceModelFromMesh,
  generate3DParallelToolpath,
  generate3DPencilToolpath,
  generate3DRestToolpath,
  generate3DScallopToolpath,
  generate3DWaterlineToolpath,
  runC09ParallelFinishBenchmark,
} from '../src/toolpaths/drop-cutter-3axis.js';
import {
  createZMapSimulator,
  resolveZMapGridDimensions,
  ZMAP_DEFAULT_MAX_CELLS,
  ZMAP_HARD_MAX_CELLS,
} from '../src/sim/zmap-simulator.js';

let kernel: BRepKernel;
const trackedShapes: ShapeId[] = [];

function track(id: ShapeId): ShapeId {
  trackedShapes.push(id);
  return id;
}

function makeHeightfieldMesh(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  nx: number,
  ny: number,
  heightFn: (x: number, y: number) => number,
): TessellatedMesh {
  const positions = new Float32Array(nx * ny * 3);
  const normals = new Float32Array(nx * ny * 3);
  const indices = new Uint32Array((nx - 1) * (ny - 1) * 2 * 3);
  const dx = (xMax - xMin) / (nx - 1);
  const dy = (yMax - yMin) / (ny - 1);

  for (let iy = 0; iy < ny; iy += 1) {
    const y = yMin + iy * dy;
    for (let ix = 0; ix < nx; ix += 1) {
      const x = xMin + ix * dx;
      const z = heightFn(x, y);
      const off = (iy * nx + ix) * 3;
      positions[off] = x;
      positions[off + 1] = y;
      positions[off + 2] = z;
      normals[off] = 0;
      normals[off + 1] = 0;
      normals[off + 2] = 1;
    }
  }

  let ptr = 0;
  for (let iy = 0; iy < ny - 1; iy += 1) {
    const row0 = iy * nx;
    const row1 = (iy + 1) * nx;
    for (let ix = 0; ix < nx - 1; ix += 1) {
      const a = row0 + ix;
      const b = row0 + ix + 1;
      const c = row1 + ix;
      const d = row1 + ix + 1;
      indices[ptr] = a;
      indices[ptr + 1] = b;
      indices[ptr + 2] = d;
      indices[ptr + 3] = a;
      indices[ptr + 4] = d;
      indices[ptr + 5] = c;
      ptr += 6;
    }
  }

  return {
    positions,
    normals,
    indices,
    vertexCount: nx * ny,
    triangleCount: (nx - 1) * (ny - 1) * 2,
  };
}

function makeRect(x0: number, y0: number, x1: number, y1: number, ccw = true): Polygon2D {
  const pts: Polygon2D = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  return ccw ? pts : [...pts].reverse();
}

beforeAll(async () => {
  kernel = await createOcctWasmKernel();
}, 30_000);

afterEach(() => {
  while (trackedShapes.length > 0) {
    const id = trackedShapes.pop()!;
    kernel.releaseShape(id);
  }
  expect(kernel.getActiveShapeCount()).toBe(0);
});

afterAll(() => {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
  kernel.dispose();
});

describe('M7.1 Hybrid 3-Axis Drop-Cutter, Z-Map Simulator & C-01/C-02/C-05/C-09 Gates', () => {
  it('C-02: hybrid drop-cutter deviation <= 1e-3 mm on OCCT sphere, torus, and freeform B-Spline across flat/ball/bull-nose cutters [value=1e-4]', () => {
    const flat6 = findStarterShopTool('endmill-flat-6mm')!;
    const ball6 = findStarterShopTool('endmill-ball-6mm')!;
    const bull6 = findStarterShopTool('endmill-bullnose-6mm-r05')!;

    // 1. OCCT Sphere (R = 25 mm, center at [0, 0, 0])
    const sphereId = track(kernel.createSphere({ radius: 25 }));
    const sphereModel = createHybridSurfaceModelFromBRep(kernel, sphereId, {
      linearDeflectionMm: 0.05,
    });
    expect(sphereModel.analyticFaceCount).toBe(1);

    let maxSphereErr = 0;
    const cutters: readonly CamToolDefinition[] = [flat6, ball6, bull6];
    for (const tool of cutters) {
      const r = tool.diameterMm * 0.5;
      const r2 = tool.kind === 'ball-endmill' ? r : tool.kind === 'bull-nose' ? tool.cornerRadiusMm : 0;
      const r1 = r - r2;
      for (const [x, y] of [
        [0, 0],
        [5, 0],
        [10, 10],
        [18, 6],
        [-12, 14],
      ] as const) {
        const res = sphereModel.dropCutterAt(x, y, tool);
        expect(res.hit).toBe(true);
        const d = Math.hypot(x, y);
        const effD = Math.max(0, d - r1);
        const exactZ = Math.sqrt((25 + r2) ** 2 - effD ** 2) - r2;
        maxSphereErr = Math.max(maxSphereErr, Math.abs(res.tipZMm - exactZ));
      }
    }
    expect(maxSphereErr).toBeLessThanOrEqual(1e-12);

    // 2. OCCT Torus (R_major = 20 mm, r_minor = 6 mm, Z-aligned at [0, 0, 0])
    const torusId = track(kernel.createTorus({ majorRadius: 20, minorRadius: 6 }));
    const torusModel = createHybridSurfaceModelFromBRep(kernel, torusId, {
      linearDeflectionMm: 0.05,
    });
    expect(torusModel.analyticFaceCount).toBe(1);

    let maxTorusErr = 0;
    for (const tool of cutters) {
      const r = tool.diameterMm * 0.5;
      const r2 = tool.kind === 'ball-endmill' ? r : tool.kind === 'bull-nose' ? tool.cornerRadiusMm : 0;
      const r1 = r - r2;
      for (const [x, y] of [
        [20, 0],
        [17, 0],
        [23, 0],
        [14.1421356, 14.1421356],
      ] as const) {
        const res = torusModel.dropCutterAt(x, y, tool);
        expect(res.hit).toBe(true);
        const d = Math.hypot(x, y);
        const delta = d + r1 < 20 ? 20 - (d + r1) : d - r1 > 20 ? d - r1 - 20 : 0;
        const exactZ = Math.sqrt((6 + r2) ** 2 - delta ** 2) - r2;
        maxTorusErr = Math.max(maxTorusErr, Math.abs(res.tipZMm - exactZ));
      }
    }
    expect(maxTorusErr).toBeLessThanOrEqual(1e-12);

    // 3. OCCT Freeform B-Spline Surface (4x4 control net with smooth parabolic/cubic dome)
    const poles: Vec3[][] = [];
    for (let i = 0; i < 4; i += 1) {
      const row: Vec3[] = [];
      const x = -15 + i * 10;
      for (let j = 0; j < 4; j += 1) {
        const y = -15 + j * 10;
        const z = 8 - 0.015 * (x * x + y * y) + 0.002 * x * y;
        row.push([x, y, z]);
      }
      poles.push(row);
    }
    const bsplineId = track(kernel.createBSplineSurfaceShape(poles));
    const bsplineModel = createHybridSurfaceModelFromBRep(kernel, bsplineId, {
      linearDeflectionMm: 0.02,
    });
    expect(bsplineModel.freeformFaceCount).toBe(1);

    // Verify ALL 3 cutters (ball6, flat6, bull6) against exact OCCT B-Rep surface within <= 1e-4 mm (<< 1e-3 mm C-02!)
    let maxFreeformBallErr = 0;
    let maxFreeformFlatErr = 0;
    let maxFreeformBullErr = 0;
    const ballR = ball6.diameterMm * 0.5;
    const probePoints: readonly (readonly [number, number])[] = [
      [0, 0],
      [4, 2],
      [-5, 3],
      [6, -4],
      [-3, -6],
    ];

    // Exact vertical B-Rep surface height helper on face 0 for independent ground-truth disk optimization
    const exactBRepZAt = (qx: number, qy: number, refineSteps = 2): number => {
      let z = 8 - 0.015 * (qx * qx + qy * qy);
      for (let k = 0; k < refineSteps; k += 1) {
        const p = kernel.projectPointOnFace(bsplineId, [qx, qy, z], 0);
        const uv = kernel.getFaceUvFromPoint(bsplineId, p, 0);
        const n = kernel.getFaceSurfaceNormal(bsplineId, uv[0], uv[1], 0);
        const len = Math.hypot(n[0], n[1], n[2]);
        let nx = n[0] / len;
        let ny = n[1] / len;
        let nz = n[2] / len;
        if (nz < 0) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        z = p[2] - (nx * (qx - p[0]) + ny * (qy - p[1])) / nz;
      }
      return z;
    };

    const referenceCutterTipZ = (cx: number, cy: number, tool: CamToolDefinition): number => {
      const r = tool.diameterMm * 0.5;
      const r2 = tool.kind === 'bull-nose' ? tool.cornerRadiusMm : 0;
      const r1 = r - r2;
      let best = exactBRepZAt(cx, cy, 2);
      // Fast coarse polar grid (6x24 = 144 samples, 1-step projection) + exact 2-step local refinement
      const radialSteps = 6;
      const angSteps = 24;
      let bestR = 0;
      let bestAng = 0;
      for (let ir = 1; ir <= radialSteps; ir += 1) {
        const rad = (r * ir) / radialSteps;
        const offZ =
          r2 > 0 && rad > r1
            ? r2 - Math.sqrt(Math.max(0, r2 * r2 - (rad - r1) * (rad - r1)))
            : 0;
        for (let ia = 0; ia < angSteps; ia += 1) {
          const ang = (2 * Math.PI * ia) / angSteps;
          const val = exactBRepZAt(cx + rad * Math.cos(ang), cy + rad * Math.sin(ang), 1) - offZ;
          if (val > best) {
            best = val;
            bestR = rad;
            bestAng = ang;
          }
        }
      }
      // Fine local search around winning polar point with exact 2-step vertical projection
      let dr = r / radialSteps;
      let da = (2 * Math.PI) / angSteps;
      for (let iter = 0; iter < 8; iter += 1) {
        for (const sr of [-1, 0, 1]) {
          const rad = Math.max(0, Math.min(r, bestR + sr * dr));
          const offZ =
            r2 > 0 && rad > r1
              ? r2 - Math.sqrt(Math.max(0, r2 * r2 - (rad - r1) * (rad - r1)))
              : 0;
          for (const sa of [-1, 0, 1]) {
            const ang = bestAng + sa * da;
            const val = exactBRepZAt(cx + rad * Math.cos(ang), cy + rad * Math.sin(ang), 2) - offZ;
            if (val > best) {
              best = val;
              bestR = rad;
              bestAng = ang;
            }
          }
        }
        dr *= 0.5;
        da *= 0.5;
      }
      return best;
    };

    for (const [x, y] of probePoints) {
      // Ball endmill exact distance check
      const ballSample = bsplineModel.dropCutterAt(x, y, ball6, 0, true);
      expect(ballSample.hit).toBe(true);
      const center: Vec3 = [x, y, ballSample.tipZMm + ballR];
      const closest = kernel.projectPointOnFace(bsplineId, center, 0);
      const actualDist = Math.hypot(
        center[0] - closest[0],
        center[1] - closest[1],
        center[2] - closest[2],
      );
      maxFreeformBallErr = Math.max(maxFreeformBallErr, Math.abs(actualDist - ballR));

      // Flat endmill exact B-Rep footprint check
      const flatSample = bsplineModel.dropCutterAt(x, y, flat6, 0, true);
      expect(flatSample.hit).toBe(true);
      const flatRef = referenceCutterTipZ(x, y, flat6);
      maxFreeformFlatErr = Math.max(maxFreeformFlatErr, Math.abs(flatSample.tipZMm - flatRef));

      // Bull-nose endmill exact B-Rep footprint check
      const bullSample = bsplineModel.dropCutterAt(x, y, bull6, 0, true);
      expect(bullSample.hit).toBe(true);
      const bullRef = referenceCutterTipZ(x, y, bull6);
      maxFreeformBullErr = Math.max(maxFreeformBullErr, Math.abs(bullSample.tipZMm - bullRef));
    }

    expect(maxFreeformBallErr).toBeLessThanOrEqual(1e-4);
    expect(maxFreeformFlatErr).toBeLessThanOrEqual(1e-4);
    expect(maxFreeformBullErr).toBeLessThanOrEqual(1e-4);
    expect(
      Math.max(maxSphereErr, maxTorusErr, maxFreeformBallErr, maxFreeformFlatErr, maxFreeformBullErr),
    ).toBeLessThanOrEqual(1e-3);
  }, 30_000);

  it('exercises all five 3-axis strategies: parallel, waterline, constant-scallop, G-10 pencil, and G-10 rest', () => {
    const ball6 = findStarterShopTool('endmill-ball-6mm')!;
    const ball3 = findStarterShopTool('endmill-ball-3mm')!;
    const flat10 = findStarterShopTool('endmill-flat-10mm')!;

    // Sphere dome for waterline & scallop
    const domeMesh = makeHeightfieldMesh(-20, 20, -20, 20, 31, 31, (x, y) => {
      const r2 = x * x + y * y;
      return r2 < 18 * 18 ? Math.sqrt(18 * 18 - r2) : 0;
    });
    const domeSurface = createHybridSurfaceModelFromMesh(domeMesh);

    const parallelOp = generate3DParallelToolpath(domeSurface, {
      operationId: 'par-dome',
      tool: ball6,
      stepoverMm: 2.0,
      toleranceMm: 0.01,
      clearanceZMm: 25,
      retractZMm: 20,
    });
    expect(parallelOp.strategy).toBe('3d-parallel');
    expect(parallelOp.linearMoveCount).toBeGreaterThan(40);

    const waterlineOp = generate3DWaterlineToolpath(domeSurface, {
      operationId: 'wl-dome',
      tool: ball6,
      topZMm: 16,
      bottomZMm: 2,
      stepdownMm: 3.5,
      gridStepMm: 1.5,
      clearanceZMm: 25,
      retractZMm: 20,
    });
    expect(waterlineOp.strategy).toBe('3d-waterline');
    expect(waterlineOp.linearMoveCount).toBeGreaterThan(20);

    const scallopOp = generate3DScallopToolpath(domeSurface, {
      operationId: 'sc-dome',
      tool: ball6,
      targetScallopHeightMm: 0.05,
      toleranceMm: 0.01,
      clearanceZMm: 25,
      retractZMm: 20,
    });
    expect(scallopOp.strategy).toBe('3d-scallop');
    expect(scallopOp.minUsedStepoverMm).toBeLessThan(scallopOp.maxUsedStepoverMm);
    expect(scallopOp.maxEstimatedScallopMm).toBeLessThanOrEqual(0.05 * 1.05);

    // Concave V-valley mesh for G-10 Pencil & G-10 Rest Machining
    const valleyMesh = makeHeightfieldMesh(-20, 20, -20, 20, 41, 41, (x, _y) => Math.abs(x) * 0.6);
    const valleySurface = createHybridSurfaceModelFromMesh(valleyMesh);

    const pencilOp = generate3DPencilToolpath(valleySurface, {
      operationId: 'pencil-valley',
      tool: ball3,
      gridStepMm: 1.0,
      clearanceZMm: 20,
      retractZMm: 15,
    });
    expect(pencilOp.strategy).toBe('3d-pencil');
    expect(pencilOp.valleyPointCount).toBeGreaterThan(10);
    expect(pencilOp.traceCount).toBeGreaterThanOrEqual(1);

    // G-10 Rest machining: rough valley with large Ø10 flat endmill -> simulate Z-Map -> rest finish with Ø3 ball
    const roughOp = generate3DParallelToolpath(valleySurface, {
      operationId: 'rough-valley-10mm',
      tool: flat10,
      stepoverMm: 2.0,
      toleranceMm: 0.02,
      clearanceZMm: 20,
      retractZMm: 15,
    });
    const zmap = createZMapSimulator({
      stockBoundsMm: { min: [-20, -20, 0], max: [20, 20, 14] },
      requestedPitchMm: 0.25,
    });
    zmap.simulateOperation(roughOp);
    const priorStock = zmap.exportSnapshot();

    const restOp = generate3DRestToolpath(valleySurface, {
      operationId: 'rest-valley-3mm',
      tool: ball3,
      priorStock,
      restThresholdMm: 0.3,
      stepoverMm: 1.5,
      sampleStepMm: 1.0,
      clearanceZMm: 20,
      retractZMm: 15,
    });
    expect(restOp.strategy).toBe('3d-rest');
    expect(restOp.restSpanCount).toBeGreaterThan(0);
    expect(restOp.skippedSampleFraction).toBeGreaterThan(0.3);
  }, 30_000);

  it('C-05: Z-Map gouge simulator reports 0 gouges across 10 distinct test parts and catches 100% of seeded >= 0.02 mm gouges [value=0]', () => {
    const flat6 = findStarterShopTool('endmill-flat-6mm')!;
    const ball6 = findStarterShopTool('endmill-ball-6mm')!;
    const bull6 = findStarterShopTool('endmill-bullnose-6mm-r05')!;
    const gougeTol = 0.015; // 15 um tolerance on CI-safe Z-Map grid

    let totalCleanGouges = 0;
    const testedParts: string[] = [];

    // Part 1: Flat Pocket (2.5D)
    {
      const op = generate2DPocketToolpath({
        operationId: 'p1-flat-pocket',
        tool: flat6,
        outerBoundary: makeRect(5, 5, 35, 25, true),
        topZMm: 10,
        bottomZMm: 5,
        stepdownMm: 5,
        stepoverMm: 2.5,
        clearanceZMm: 18,
        retractZMm: 12,
      });
      const sim = createZMapSimulator({
        stockBoundsMm: { min: [0, 0, 0], max: [40, 30, 10] },
        requestedPitchMm: 0.25,
      });
      sim.simulateOperation(op);
      const rep = sim.verifyGouges(
        (x, y) => (x >= 5 - 1e-6 && x <= 35 + 1e-6 && y >= 5 - 1e-6 && y <= 25 + 1e-6 ? 5 : 10),
        gougeTol,
      );
      expect(rep.gougeCount, `1-flat-pocket maxGouge=${rep.maxGougeDepthMm.toFixed(4)}`).toBe(0);
      totalCleanGouges += rep.gougeCount;
      testedParts.push('1-flat-pocket');
    }

    // Part 2: Multi-Island Pocket (2.5D)
    {
      const op = generate2DPocketToolpath({
        operationId: 'p2-island-pocket',
        tool: flat6,
        outerBoundary: makeRect(4, 4, 46, 36, true),
        islands: [makeRect(18, 12, 32, 28, false)],
        topZMm: 10,
        bottomZMm: 6,
        stepdownMm: 4,
        stepoverMm: 2.5,
        clearanceZMm: 18,
        retractZMm: 12,
      });
      const sim = createZMapSimulator({
        stockBoundsMm: { min: [0, 0, 0], max: [50, 40, 10] },
        requestedPitchMm: 0.25,
      });
      sim.simulateOperation(op);
      const rep = sim.verifyGouges(
        (x, y) => {
          const inOuter = x >= 4 - 1e-6 && x <= 46 + 1e-6 && y >= 4 - 1e-6 && y <= 36 + 1e-6;
          const inIsl = x > 18 + 1e-4 && x < 32 - 1e-4 && y > 12 + 1e-4 && y < 28 - 1e-4;
          return inOuter && !inIsl ? 6 : 10;
        },
        gougeTol,
      );
      expect(rep.gougeCount, `2-island-pocket maxGouge=${rep.maxGougeDepthMm.toFixed(4)}`).toBe(0);
      totalCleanGouges += rep.gougeCount;
      testedParts.push('2-island-pocket');
    }

    // Helper for 3D parts 3..10
    const verify3DPart = (
      partName: string,
      tool: CamToolDefinition,
      bounds: { min: Vec3; max: Vec3 },
      heightFn: (x: number, y: number) => number,
      pitchMm = 0.35,
    ): void => {
      const mesh = makeHeightfieldMesh(
        bounds.min[0],
        bounds.max[0],
        bounds.min[1],
        bounds.max[1],
        29,
        29,
        heightFn,
      );
      const surface = createHybridSurfaceModelFromMesh(mesh);
      const op = generate3DParallelToolpath(surface, {
        operationId: `op-${partName}`,
        tool,
        stepoverMm: 2.0,
        toleranceMm: 0.005,
        baseSampleStepMm: 1.0,
        clearanceZMm: bounds.max[2] + 8,
        retractZMm: bounds.max[2] + 3,
      });
      const sim = createZMapSimulator({
        stockBoundsMm: {
          min: [bounds.min[0], bounds.min[1], bounds.min[2] - 2],
          max: [bounds.max[0], bounds.max[1], bounds.max[2] + 2],
        },
        requestedPitchMm: pitchMm,
      });
      sim.simulateOperation(op);
      const rep = sim.verifyGouges((x, y) => surface.evaluateSurfaceZ(x, y), gougeTol);
      expect(rep.gougeCount, `${partName} maxGouge=${rep.maxGougeDepthMm.toFixed(4)}`).toBe(0);
      totalCleanGouges += rep.gougeCount;
      testedParts.push(partName);
    };

    // Part 3: Angled Ramp
    verify3DPart('3-angled-ramp', ball6, { min: [0, 0, 0], max: [30, 30, 10] }, (x) => 2 + 0.25 * x);
    // Part 4: Cylindrical Boss
    verify3DPart('4-cylindrical-boss', flat6, { min: [-15, -15, 0], max: [15, 15, 10] }, (x, y) =>
      Math.hypot(x, y) <= 8 ? 8 : 2,
    );
    // Part 5: Hemisphere Dome
    verify3DPart('5-hemisphere-dome', ball6, { min: [-15, -15, 0], max: [15, 15, 14] }, (x, y) => {
      const r2 = x * x + y * y;
      return r2 < 12 * 12 ? Math.sqrt(12 * 12 - r2) : 0;
    });
    // Part 6: Torus Crown
    verify3DPart('6-torus-crown', ball6, { min: [-20, -20, 0], max: [20, 20, 10] }, (x, y) => {
      const d = Math.abs(Math.hypot(x, y) - 11);
      return d < 4.5 ? Math.sqrt(4.5 * 4.5 - d * d) + 2 : 2;
    });
    // Part 7: Concave Fillet Valley
    verify3DPart('7-fillet-valley', bull6, { min: [-15, -15, 0], max: [15, 15, 12] }, (x) => 2 + 0.04 * x * x);
    // Part 8: Tapered Frustum
    verify3DPart('8-tapered-frustum', ball6, { min: [-15, -15, 0], max: [15, 15, 12] }, (x, y) =>
      Math.max(1, Math.min(9, 13 - 0.8 * Math.hypot(x, y))),
    );
    // Part 9: Stepped Housing
    verify3DPart('9-stepped-housing', bull6, { min: [0, 0, 0], max: [30, 30, 12] }, (x, y) =>
      x > 10 && x < 20 && y > 10 && y < 20 ? 9 : x > 5 && x < 25 ? 5 : 2,
    );
    // Part 10: Horology Mainplate Blank (Ø36.6 mm stepped circular recess)
    verify3DPart('10-horology-mainplate', flat6, { min: [-18, -18, 0], max: [18, 18, 5] }, (x, y) => {
      const r = Math.hypot(x, y);
      if (r <= 14 && r >= 6) return 2.5;
      if (r <= 18) return 4.5;
      return 1.0;
    });

    expect(testedParts.length).toBe(10);
    expect(totalCleanGouges).toBe(0);

    // Seeded gouge detection: 100% catch rate across 5 distinct >= 0.02 mm seeded gouges
    const seededDepths = [0.02, 0.05, 0.15, 0.5, 1.25];
    let caughtCount = 0;
    for (const depth of seededDepths) {
      const sim = createZMapSimulator({
        stockBoundsMm: { min: [0, 0, 0], max: [20, 20, 10] },
        requestedPitchMm: 0.25,
      });
      const gougingMoves: ToolpathMove[] = [
        { kind: 'rapid', target: [10, 10, 15] },
        { kind: 'linear', target: [10, 10, 5 - depth], feedMmPerMin: 300, role: 'plunge' },
        { kind: 'linear', target: [14, 10, 5 - depth], feedMmPerMin: 600, role: 'cut' },
      ];
      sim.simulateMoves(gougingMoves, flat6);
      const report = sim.verifyGouges(() => 5.0, 0.01, { moves: gougingMoves, tool: flat6 });
      if (report.gougeCount > 0 && report.maxGougeDepthMm >= depth - 1e-4) {
        caughtCount += 1;
        expect(report.violations[0]!.moveIndex).toBeGreaterThanOrEqual(1);
      }
    }
    expect(caughtCount).toBe(seededDepths.length);
  }, 30_000);

  it('enforces Z-Map memory caps (<= 16M auto / <= 25M hard) and builds <= 256x256 preview mesh', () => {
    // 1. Oversized 400x300 @ 0.05 mm (48M raw cells) auto-clamps cleanly to <= 16M cells (<= 64 MiB)
    const clampedDims = resolveZMapGridDimensions({
      stockBoundsMm: { min: [0, 0, 0], max: [400, 300, 25] },
      requestedPitchMm: 0.05,
    });
    expect(clampedDims.wasAutoClamped).toBe(true);
    expect(clampedDims.cellCount).toBeLessThanOrEqual(ZMAP_DEFAULT_MAX_CELLS);
    expect(clampedDims.memoryBytes).toBeLessThanOrEqual(64 * 1024 * 1024);

    // 2. Explicit opt-in allows > 16M up to <= 25M cells (<= 100 MiB)
    const optInDims = resolveZMapGridDimensions({
      stockBoundsMm: { min: [0, 0, 0], max: [100, 100, 20] },
      requestedPitchMm: 0.022, // ~4546x4546 = 20.66M cells
      allowExtendedMemory: true,
      disableAutoClamp: true,
    });
    expect(optInDims.wasAutoClamped).toBe(false);
    expect(optInDims.cellCount).toBeGreaterThan(ZMAP_DEFAULT_MAX_CELLS);
    expect(optInDims.cellCount).toBeLessThanOrEqual(ZMAP_HARD_MAX_CELLS);
    expect(optInDims.memoryBytes).toBeLessThanOrEqual(100 * 1024 * 1024);

    // 3. Explicit request > 25M cells throws structured CamValidationError('ZMAP_MEMORY_LIMIT_EXCEEDED')
    expect(() =>
      resolveZMapGridDimensions({
        stockBoundsMm: { min: [0, 0, 0], max: [400, 300, 25] },
        requestedPitchMm: 0.05,
        allowExtendedMemory: true,
        disableAutoClamp: true,
      }),
    ).toThrow(CamValidationError);
    try {
      createZMapSimulator({
        stockBoundsMm: { min: [0, 0, 0], max: [100, 100, 10] },
        requestedPitchMm: 0.1,
        maxCells: 30_000_000,
      });
      expect.unreachable('Expected ZMAP_MEMORY_LIMIT_EXCEEDED');
    } catch (err) {
      expect(err).toBeInstanceOf(CamValidationError);
      expect((err as CamValidationError).code).toBe('ZMAP_MEMORY_LIMIT_EXCEEDED');
    }

    // 4. Downsampled preview mesh stays strictly <= 256x256
    const sim = createZMapSimulator({
      stockBoundsMm: { min: [0, 0, 0], max: [80, 60, 10] },
      requestedPitchMm: 0.2, // 401x301 grid
    });
    const preview = sim.buildPreviewMesh(512); // requests 512, clamped to <= 256!
    expect(preview.gridX).toBeLessThanOrEqual(256);
    expect(preview.gridY).toBeLessThanOrEqual(256);
    expect(preview.triangleCount).toBe((preview.gridX - 1) * (preview.gridY - 1) * 2);
  });

  it('C-09: 3-axis parallel finish 100 x 100 mm @ 0.1 mm stepover completes <= 10,000 ms [value=5000]', () => {
    const bench = runC09ParallelFinishBenchmark({
      gridRes: 71, // 9,800 triangles (CI-safe <= 10K tris per A3 §3.2)
      stepoverMm: 0.1,
      toleranceMm: 0.005,
      baseSampleStepMm: 0.5,
    });
    expect(bench.passCount).toBe(1001);
    expect(bench.triangleCount).toBe(9800);
    expect(bench.linearMoveCount).toBeGreaterThan(2000);
    // Wall-clock timing is enforced on all normal test/verify runs; skip only under Stryker AST or V8 coverage instrumentation overhead.
    const vitestCoverageEnabled =
      (
        globalThis as {
          __vitest_worker__?: { config?: { coverage?: { enabled?: boolean } } };
        }
      ).__vitest_worker__?.config?.coverage?.enabled === true;
    const isInstrumented =
      '__stryker__' in globalThis || '__stryker2__' in globalThis || vitestCoverageEnabled;
    if (!isInstrumented) {
      expect(bench.computeMs).toBeLessThanOrEqual(10_000);
    }
  }, 60_000);

  it('C-01: 100% of 2.5D & 3-axis MUST-MATCH CAM strategies (incl. G-10 rest, pencil, thread-mill, knife) operational [value=100]', () => {
    const flat6 = findStarterShopTool('endmill-flat-6mm')!;
    const ball6 = findStarterShopTool('endmill-ball-6mm')!;
    const chamfer6 = findStarterShopTool('chamfer-6mm-90deg')!;
    const drill5 = findStarterShopTool('drill-5mm-jobber')!;
    const tapM6 = findStarterShopTool('tap-m6x1')!;
    const bore10 = findStarterShopTool('boring-bar-10mm')!;
    const tm = findStarterShopTool('thread-mill-m6-4p5mm')!;
    const dragK = findStarterShopTool('drag-knife-0p5mm')!;
    const tangK = findStarterShopTool('tangential-knife-c-axis')!;

    const surface = createHybridSurfaceModelFromMesh(buildWavyFreeformMesh(30, 30, 15, 2.0));
    const sim = createZMapSimulator({
      stockBoundsMm: { min: [0, 0, 0], max: [30, 30, 6] },
      requestedPitchMm: 0.5,
    });
    const rect = makeRect(0, 0, 30, 20, true);
    const openContour = {
      id: 'c-open',
      role: 'open' as const,
      closed: false,
      nestingDepth: 0,
      curves: [{ kind: 'line' as const, start: [2, 2] as const, end: [20, 2] as const }],
    };

    const produced: CamStrategyKind[] = [
      generate2DContourToolpath({ operationId: 's1', mode: '2d-contour', tool: flat6, polygon: rect, topZMm: 0, bottomZMm: -2, stepdownMm: 2, clearanceZMm: 10, retractZMm: 3 }).strategy,
      generate2DContourToolpath({ operationId: 's2', mode: '2d-face', tool: flat6, polygon: rect, topZMm: 1, bottomZMm: 0, stepdownMm: 1, clearanceZMm: 10, retractZMm: 3 }).strategy,
      generate2DPocketToolpath({ operationId: 's3', tool: flat6, outerBoundary: rect, topZMm: 0, bottomZMm: -2, stepdownMm: 2, stepoverMm: 2.5, clearanceZMm: 10, retractZMm: 3 }).strategy,
      generate2DAdaptiveToolpath({ operationId: 's4', tool: flat6, outerBoundary: rect, topZMm: 0, bottomZMm: -2, stepdownMm: 2, targetEngagementDeg: 45, clearanceZMm: 10, retractZMm: 3 }).strategy,
      generate2DContourToolpath({ operationId: 's5', mode: '2d-slot', tool: flat6, contour: openContour, topZMm: 0, bottomZMm: -2, stepdownMm: 2, clearanceZMm: 10, retractZMm: 3 }).strategy,
      generate2DContourToolpath({ operationId: 's6', mode: '2d-chamfer', tool: chamfer6, polygon: rect, topZMm: 0, bottomZMm: -0.5, stepdownMm: 0.5, clearanceZMm: 10, retractZMm: 3 }).strategy,
      generate2DContourToolpath({ operationId: 's7', mode: '2d-engrave', tool: chamfer6, contour: openContour, topZMm: 0, bottomZMm: -0.2, stepdownMm: 0.2, clearanceZMm: 10, retractZMm: 3 }).strategy,
      generateDrillCycleToolpath({ operationId: 's8', tool: drill5, cycle: 'peck', peckDepthMm: 2, holes: [{ xMm: 10, yMm: 10, topZMm: 0, bottomZMm: -6 }], clearanceZMm: 10, retractZMm: 3 }).strategy,
      generateDrillCycleToolpath({ operationId: 's9', tool: tapM6, cycle: 'rigid-tap', pitchMm: 1, holes: [{ xMm: 10, yMm: 10, topZMm: 0, bottomZMm: -6 }], clearanceZMm: 10, retractZMm: 3 }).strategy,
      generateDrillCycleToolpath({ operationId: 's10', tool: bore10, cycle: 'bore', holes: [{ xMm: 10, yMm: 10, topZMm: 0, bottomZMm: -6 }], clearanceZMm: 10, retractZMm: 3 }).strategy,
      generateHelicalThreadMillToolpath({ operationId: 's11', tool: tm, centerXY: [10, 10], majorDiameterMm: 6, pitchMm: 1, topZMm: 0, bottomZMm: -4, clearanceZMm: 10, retractZMm: 3 }).strategy,
      generateKnifeCamOperation({ operationId: 's12', tool: dragK, contours: [openContour], knifeOptions: { mode: 'drag', bladeOffsetMm: 0.5 }, cutZMm: -1, retractZMm: 2, clearanceZMm: 8 }).strategy,
      generateKnifeCamOperation({ operationId: 's13', tool: tangK, contours: [openContour], knifeOptions: { mode: 'tangential' }, cutZMm: -1, retractZMm: 2, clearanceZMm: 8 }).strategy,
      generate3DParallelToolpath(surface, { operationId: 's14', tool: ball6, stepoverMm: 3, toleranceMm: 0.02, clearanceZMm: 12, retractZMm: 8 }).strategy,
      generate3DWaterlineToolpath(surface, { operationId: 's15', tool: ball6, topZMm: 3, bottomZMm: 1, stepdownMm: 1, clearanceZMm: 12, retractZMm: 8 }).strategy,
      generate3DScallopToolpath(surface, { operationId: 's16', tool: ball6, targetScallopHeightMm: 0.1, toleranceMm: 0.02, clearanceZMm: 12, retractZMm: 8 }).strategy,
      generate3DPencilToolpath(surface, { operationId: 's17', tool: ball6, gridStepMm: 2, clearanceZMm: 12, retractZMm: 8 }).strategy,
      generate3DRestToolpath(surface, { operationId: 's18', tool: ball6, priorStock: sim.exportSnapshot(), restThresholdMm: 0.2, stepoverMm: 3, clearanceZMm: 12, retractZMm: 8 }).strategy,
    ];

    const requiredM71Strategies: readonly CamStrategyKind[] = [
      '2d-contour',
      '2d-face',
      '2d-pocket',
      '2d-adaptive',
      '2d-slot',
      '2d-chamfer',
      '2d-engrave',
      'drill',
      'tap',
      'bore',
      'thread-mill',
      'drag-knife',
      'tangential-knife',
      '3d-parallel',
      '3d-waterline',
      '3d-scallop',
      '3d-pencil',
      '3d-rest',
    ];
    const covered = requiredM71Strategies.filter((s) => produced.includes(s)).length;
    const coveragePct = (covered / requiredM71Strategies.length) * 100;
    expect(coveragePct).toBe(100);
  }, 30_000);
});
