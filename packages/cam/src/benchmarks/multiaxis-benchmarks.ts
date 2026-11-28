/**
 * Isolated Clean-Room Multi-Axis Benchmark Fixtures & Suites (`M7.2`, `C-04`, `C-08`).
 *
 * STRICT `P-18` ISOLATION RULE (`ADR 018` §2, `A4` §2.2):
 * - NEVER import this module into `packages/cam/src/index.ts`, any runtime `M7.2` module, or `cad.worker.ts`!
 * - Consumed strictly by unit tests (`packages/cam/tests/m7-2-*.test.ts`) and desktop `run-benchmarks.mjs`.
 * - Zero licensed ISO 10791-7:2020 text, tables, or drawings (`OWNER-INPUTS.md` §4): uses clean-room
 *   parametric B-Rep construction strictly over existing `BRepKernel` methods (`0` WASM rebuilds, `P-13 = 0`).
 */

import type { BRepKernel, BoundingBox, ShapeId, Vec3 } from '@sjcad/kernel';
import { findStarterShopTool, type CamToolDefinition } from '../library/tool-library.js';
import { DEFAULT_WCS_G54, type CamFixtureKeepOutBox, type CamSetupSpec, type ToolpathMove } from '../ir/cam-ir.js';
import { DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS } from '../kinematics/multiaxis-kinematics.js';
import { generate5AxisSwarfToolpath } from '../multiaxis/multiaxis-toolpaths.js';
import {
  HolderCollisionDetector,
  TriDexelSimulator,
  type SurfaceMetrologySample,
  type VirtualCutDeviationReport,
} from '../sim/tridexel-collision.js';

const DEG_TO_RAD = Math.PI / 180;

/** Result of building a clean-room multi-axis benchmark B-Rep solid. */
export interface BenchmarkSolidBuildResult {
  readonly shapeId: ShapeId;
  readonly targetFaceIndices: readonly number[];
  readonly maxToleranceMm: number;
  readonly faceCount: number;
}

/**
 * Build the NAS 979 composite cone frustum test piece strictly via existing `BRepKernel` methods:
 * Square `140×140×15 mm` base + `45°`-rotated `92×92×10 mm` diamond boss + `Ø84×8 mm` circular boss
 * + `15°`-tilted `15°`-half-angle cone frustum (`R_bot=36 mm, H=30 mm`).
 * Caller owns `result.shapeId` and must call `kernel.releaseShape(result.shapeId)`.
 */
export function buildNas979CompositeFrustum(kernel: BRepKernel): BenchmarkSolidBuildResult {
  const temps: ShapeId[] = [];
  const releaseAll = (): void => {
    while (temps.length > 0) {
      kernel.releaseShape(temps.pop()!);
    }
  };

  try {
    const baseId = kernel.createBox({ width: 140, depth: 140, height: 15, origin: [-70, -70, 0] });
    temps.push(baseId);

    const rawDiamond = kernel.createBox({ width: 92, depth: 92, height: 10, origin: [-46, -46, 15] });
    temps.push(rawDiamond);
    const diamondId = kernel.rotateShape(rawDiamond, [0, 0, 15], [0, 0, 1], Math.PI / 4);
    temps.push(diamondId);

    const cylId = kernel.createCylinder({ radius: 42, height: 8, origin: [0, 0, 25] });
    temps.push(cylId);

    // 15 deg half-angle frustum seated into the top of the circular boss (z = 33..63 mm)
    const halfAngleRad = 15 * DEG_TO_RAD;
    const coneHeight = 30;
    const seatDepth = 6;
    const bottomRadius = 36 + seatDepth * Math.tan(halfAngleRad);
    const topRadius = 36 - coneHeight * Math.tan(halfAngleRad);
    const rawCone = kernel.createCone({
      bottomRadius,
      topRadius,
      height: coneHeight + seatDepth,
      origin: [0, 0, 33 - seatDepth],
    });
    temps.push(rawCone);
    const tiltedCone = kernel.rotateShape(rawCone, [0, 0, 33], [0, 1, 0], 15 * DEG_TO_RAD);
    temps.push(tiltedCone);

    const fused = kernel.booleanFuse(baseId, [diamondId, cylId, tiltedCone], 1e-4);
    releaseAll();

    const descs = kernel.getFaceDescriptors(fused);
    const coneFaces: number[] = [];
    for (let i = 0; i < descs.length; i += 1) {
      const surf = kernel.getFaceSurfaceData(fused, i);
      if (surf.kind === 'cone') {
        coneFaces.push(i);
      }
    }
    const tols = kernel.getShapeMaxTolerances(fused);
    return {
      shapeId: fused,
      targetFaceIndices: coneFaces,
      maxToleranceMm: tols.maxToleranceMm,
      faceCount: descs.length,
    };
  } catch (err) {
    releaseAll();
    throw err;
  }
}

/**
 * Build a clean-room parametric double-curved ruled thin-wall S-rib (`160 mm` length, `24 mm` S-amplitude,
 * `30 mm` height, `4.0 mm` wall thickness, continuous twist `-12° -> +15° -> -12°`) via existing
 * `createInterpolatedCurveShape` + `createWireFromEdgesShape` + `loftWiresShape({ isSolid: true, ruled: true })`.
 * Zero licensed ISO 10791-7 standard text or coordinate tables.
 * Caller owns `result.shapeId` and must call `kernel.releaseShape(result.shapeId)`.
 */
export function buildIso10791SPiece(kernel: BRepKernel): BenchmarkSolidBuildResult {
  const temps: ShapeId[] = [];
  const releaseAll = (): void => {
    while (temps.length > 0) {
      kernel.releaseShape(temps.pop()!);
    }
  };

  try {
    const lengthMm = 160;
    const ampMm = 24;
    const heightMm = 30;
    const halfWallMm = 2.0;
    const nPts = 25;

    const botFront: Vec3[] = [];
    const botBack: Vec3[] = [];
    const topFront: Vec3[] = [];
    const topBack: Vec3[] = [];

    for (let i = 0; i < nPts; i += 1) {
      const t = i / (nPts - 1);
      const x = -0.5 * lengthMm + t * lengthMm;
      const phase = Math.PI * (2 * t - 1);
      const y = ampMm * Math.sin(phase);
      const dyDx = (ampMm * 2 * Math.PI * Math.cos(phase)) / lengthMm;
      const tLen = Math.hypot(1, dyDx);
      // In-plane unit normal pointing +Y side
      const nx = -dyDx / tLen;
      const ny = 1 / tLen;

      // Continuous wall twist oscillating -12 deg -> +15 deg -> -12 deg
      const tiltDeg = -12 + 27 * Math.sin(Math.PI * t);
      const lateralShift = heightMm * Math.tan(tiltDeg * DEG_TO_RAD);

      botFront.push([x + halfWallMm * nx, y + halfWallMm * ny, 0]);
      botBack.push([x - halfWallMm * nx, y - halfWallMm * ny, 0]);
      topFront.push([x + (lateralShift + halfWallMm) * nx, y + (lateralShift + halfWallMm) * ny, heightMm]);
      topBack.push([x + (lateralShift - halfWallMm) * nx, y + (lateralShift - halfWallMm) * ny, heightMm]);
    }

    const buildClosedContourWire = (front: readonly Vec3[], back: readonly Vec3[]): ShapeId => {
      // Strictly CCW winding viewed from +Z so lofted solid normals point outward
      const eBack = kernel.createInterpolatedCurveShape(back);
      temps.push(eBack);
      const eEnd1 = kernel.createInterpolatedCurveShape([back[back.length - 1]!, front[front.length - 1]!]);
      temps.push(eEnd1);
      const eFront = kernel.createInterpolatedCurveShape([...front].reverse());
      temps.push(eFront);
      const eEnd0 = kernel.createInterpolatedCurveShape([front[0]!, back[0]!]);
      temps.push(eEnd0);
      const wire = kernel.createWireFromEdgesShape([eBack, eEnd1, eFront, eEnd0]);
      temps.push(wire);
      return wire;
    };

    const wBot = buildClosedContourWire(botFront, botBack);
    const wTop = buildClosedContourWire(topFront, topBack);
    const solidId = kernel.loftWiresShape([wBot, wTop], { isSolid: true, ruled: true });
    releaseAll();

    const descs = kernel.getFaceDescriptors(solidId);
    const ruledFlanks: number[] = [];
    for (let i = 0; i < descs.length; i += 1) {
      const surf = kernel.getFaceSurfaceData(solidId, i);
      if (surf.kind === 'bspline' && descs[i]!.area > 200) {
        ruledFlanks.push(i);
      }
    }
    const tols = kernel.getShapeMaxTolerances(solidId);
    return {
      shapeId: solidId,
      targetFaceIndices: ruledFlanks,
      maxToleranceMm: tols.maxToleranceMm,
      faceCount: descs.length,
    };
  } catch (err) {
    releaseAll();
    throw err;
  }
}

/** Options controlling `runC04VirtualCutBenchmark` (defaults to high-res desktop `0.25 mm`; CI passes `0.50 mm`). */
export interface C04VirtualCutOptions {
  readonly piece?: 'both' | 'nas979' | 's-piece' | undefined;
  readonly triDexelPitchMm?: number | undefined;
  readonly nasRulingCount?: number | undefined;
  readonly sPieceRulingCount?: number | undefined;
  readonly deviationToleranceMm?: number | undefined;
}

/** Metrology summary for one virtual cut test piece (`NAS 979` or `ISO 10791-7 S-piece`). */
export interface C04PieceVirtualCutResult {
  readonly piece: 'nas979' | 's-piece';
  readonly bRepMaxTolMm: number;
  readonly faceCount: number;
  readonly moveCount: number;
  readonly maxAxisStepDeg: number;
  readonly maxRulingStraightnessErrMm: number;
  readonly maxAnalyticContactErrMm: number;
  readonly triDexelMemoryBytes: number;
  readonly triDexelPitchMm: number;
  readonly deviationReport: VirtualCutDeviationReport;
  readonly passed: boolean;
}

/** Combined `C-04` virtual cut benchmark result. */
export interface C04VirtualCutBenchmarkResult {
  readonly nas979?: C04PieceVirtualCutResult | undefined;
  readonly sPiece?: C04PieceVirtualCutResult | undefined;
  readonly maxAxisStepDeg: number;
  readonly maxTriDexelDeviationMm: number;
  readonly passed: boolean;
}

function sampleRuledFaceMetrology(
  kernel: BRepKernel,
  shapeId: ShapeId,
  faceIndices: readonly number[],
  samplesPerFace: number,
): SurfaceMetrologySample[] {
  const samples: SurfaceMetrologySample[] = [];
  for (const fi of faceIndices) {
    const uv = kernel.getFaceUvBounds(shapeId, fi);
    const vMid = 0.5 * (uv.vMin + uv.vMax);
    for (let i = 1; i < samplesPerFace; i += 1) {
      const frac = i / samplesPerFace;
      const u = uv.uMin + frac * (uv.uMax - uv.uMin);
      for (const vf of [0.35, 0.5, 0.65]) {
        const v = uv.vMin + vf * (uv.vMax - uv.vMin);
        const point = kernel.getFacePointOnSurface(shapeId, u, v, fi);
        const normal = kernel.getFaceSurfaceNormal(shapeId, u, vMid, fi);
        samples.push({ point, normal });
      }
    }
  }
  return samples;
}

function makeBenchmarkSetup(id: string, stockBoundsMm: BoundingBox): CamSetupSpec {
  return {
    id,
    name: id,
    stock: {
      kind: 'box',
      boundingBoxMm: stockBoundsMm,
      materialId: 'al-6061-t6',
      sourceTag: 'reference-default',
    },
    wcs: DEFAULT_WCS_G54,
    clearanceZMm: stockBoundsMm.max[2] + 25,
    retractZMm: stockBoundsMm.max[2] + 10,
    kinematics: DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
  };
}

function runPieceVirtualCut(
  kernel: BRepKernel,
  piece: 'nas979' | 's-piece',
  triDexelPitchMm: number,
  rulingCount: number,
  toleranceMm: number,
): C04PieceVirtualCutResult {
  const build = piece === 'nas979' ? buildNas979CompositeFrustum(kernel) : buildIso10791SPiece(kernel);
  try {
    const bbox = kernel.getBoundingBox(build.shapeId);
    const pad = piece === 'nas979' ? 8 : 6;
    const stockBounds: BoundingBox =
      piece === 'nas979'
        ? { min: [bbox.min[0] - pad, bbox.min[1] - pad, 30], max: [bbox.max[0] + pad, bbox.max[1] + pad, bbox.max[2] + 4] }
        : { min: [bbox.min[0] - pad, bbox.min[1] - pad, bbox.min[2]], max: [bbox.max[0] + pad, bbox.max[1] + pad, bbox.max[2]] };

    const baseTool = findStarterShopTool('endmill-flat-10mm')!;
    const swarfTool: CamToolDefinition = {
      ...baseTool,
      fluteLengthMm: 40,
      overallStickoutMm: 52,
    };
    const setup = makeBenchmarkSetup(`c04-${piece}`, stockBounds);
    const op = generate5AxisSwarfToolpath(kernel, build.shapeId, build.targetFaceIndices, {
      operationId: `swarf-${piece}`,
      name: `Swarf ${piece}`,
      tool: swarfTool,
      setup,
      rulingCount,
      bottomOverhangMm: 1.0,
      maxAxisStepDeg: 1.0,
    });

    const sim = new TriDexelSimulator({ stockBoundsMm: stockBounds, requestedPitchMm: triDexelPitchMm });
    sim.simulateMoves(op.moves, swarfTool);

    const samples = sampleRuledFaceMetrology(kernel, build.shapeId, build.targetFaceIndices, 24);
    const devReport = sim.measureSurfaceDeviation(samples, op.maxAxisStepDeg ?? 0, toleranceMm);

    const passed =
      build.maxToleranceMm <= 1e-3 &&
      op.maxAnalyticContactErrMm <= 1e-3 &&
      (op.maxAxisStepDeg ?? 99) <= 1.0 &&
      devReport.passedTolerance;

    return {
      piece,
      bRepMaxTolMm: build.maxToleranceMm,
      faceCount: build.faceCount,
      moveCount: op.moves.length,
      maxAxisStepDeg: op.maxAxisStepDeg ?? 0,
      maxRulingStraightnessErrMm: op.maxRulingStraightnessErrMm,
      maxAnalyticContactErrMm: op.maxAnalyticContactErrMm,
      triDexelMemoryBytes: sim.getMemoryBytes(),
      triDexelPitchMm: sim.spec.pitchMm,
      deviationReport: devReport,
      passed,
    };
  } finally {
    kernel.releaseShape(build.shapeId);
  }
}

/**
 * Execute the `C-04` virtual cut metrology benchmark across NAS 979 composite cone frustum and/or
 * clean-room ISO 10791-7 Annex A S-piece (`P-13 = 0`).
 */
export function runC04VirtualCutBenchmark(
  kernel: BRepKernel,
  options?: C04VirtualCutOptions,
): C04VirtualCutBenchmarkResult {
  const piece = options?.piece ?? 'both';
  const pitch = options?.triDexelPitchMm ?? 0.25;
  const nasRulings = options?.nasRulingCount ?? 360;
  const sRulings = options?.sPieceRulingCount ?? 360;
  const tol = options?.deviationToleranceMm ?? 0.05;

  const nas979 =
    piece === 'both' || piece === 'nas979'
      ? runPieceVirtualCut(kernel, 'nas979', pitch, nasRulings, tol)
      : undefined;
  const sPiece =
    piece === 'both' || piece === 's-piece'
      ? runPieceVirtualCut(kernel, 's-piece', pitch, sRulings, tol)
      : undefined;

  const results = [nas979, sPiece].filter((r): r is C04PieceVirtualCutResult => r !== undefined);
  const maxAxisStepDeg = Math.max(...results.map((r) => r.maxAxisStepDeg));
  const maxTriDexelDeviationMm = Math.max(...results.map((r) => r.deviationReport.maxDeviationMm));
  const passed = results.every((r) => r.passed);

  return {
    ...(nas979 !== undefined ? { nas979 } : {}),
    ...(sPiece !== undefined ? { sPiece } : {}),
    maxAxisStepDeg,
    maxTriDexelDeviationMm,
    passed,
  };
}

/** Outcome for one seeded collision scenario in the `C-08` verification suite. */
export interface C08SeededCaseResult {
  readonly id: string;
  readonly expectedCollision: boolean;
  readonly detected: boolean;
  readonly collisionCount: number;
  readonly maxPenetrationMm: number;
  readonly passed: boolean;
}

/** Complete `C-08` 5-class seeded collision + safe pass + tilt-away recovery suite result. */
export interface C08SeededCollisionSuiteResult {
  readonly cases: readonly C08SeededCaseResult[];
  readonly catchRatePct: number;
  readonly falsePositiveCount: number;
  readonly tiltAwayRecovered: boolean;
  readonly tiltAwayAngleDeg: number;
  readonly passed: boolean;
}

/**
 * Execute the `C-08` 5-class seeded collision suite (rapid flute strike, shank graze, ER20 stepped
 * holder strike, fixture keep-out strike, table crash) + clean safe pass + tilt-away recovery (`P-13 = 0`).
 */
export function runC08SeededCollisionSuite(kernel: BRepKernel): C08SeededCollisionSuiteResult {
  const wallId = kernel.createBox({ width: 10, depth: 60, height: 60, origin: [10, -30, 0] });
  try {
    const partMesh = kernel.tessellate(wallId, { linearDeflection: 0.25 });
    const tool = findStarterShopTool('endmill-ball-6mm')!; // R=3, flute=18, stickout=28, ER20 holder Ø34@28..50, Ø46@50..80
    const fixture: CamFixtureKeepOutBox = {
      id: 'vise-jaw-front',
      label: 'Front Vise Jaw',
      boundsMm: { min: [-40, 22, 0], max: [40, 38, 30] },
    };
    const stockBounds: BoundingBox = { min: [-20, -20, 0], max: [20, 20, 20] };
    const triDexel = new TriDexelSimulator({ stockBoundsMm: stockBounds, requestedPitchMm: 0.5 });

    const detector = new HolderCollisionDetector({
      partMesh,
      keepOutBoxes: [fixture],
      tableZMm: 0,
      triDexel,
    });

    const cases: C08SeededCaseResult[] = [];
    const evalCase = (
      id: string,
      moves: readonly ToolpathMove[],
      expectedCollision: boolean,
      expectedKind?: 'part' | 'fixture' | 'table' | 'stock-rapid',
      expectedComponent?: 'flute-noncutting' | 'shank' | 'holder',
    ): void => {
      const rep = detector.checkMoves(moves, tool, 1.0);
      const detected = expectedCollision
        ? rep.events.some(
            (e) =>
              (expectedKind === undefined || e.obstacleKind === expectedKind) &&
              (expectedComponent === undefined || e.component === expectedComponent),
          )
        : rep.collisionCount > 0;
      cases.push({
        id,
        expectedCollision,
        detected,
        collisionCount: rep.collisionCount,
        maxPenetrationMm: rep.maxPenetrationMm,
        passed: detected === expectedCollision,
      });
    };

    // 1. Rapid flute strike into uncut Tri-Dexel stock
    evalCase(
      'rapid-flute-stock',
      [
        { kind: 'rapid', target: [-15, 0, 10], toolAxis: [0, 0, 1] },
        { kind: 'rapid', target: [5, 0, 10], toolAxis: [0, 0, 1] },
      ],
      true,
      'stock-rapid',
      'flute-noncutting',
    );

    // 2. Non-cutting shank graze against vertical part wall at X=10 (flute ends at s=18, shank s=18..28, R=3)
    const shankTiltAxis: Vec3 = [Math.sin(25 * DEG_TO_RAD), 0, Math.cos(25 * DEG_TO_RAD)];
    evalCase(
      'shank-part-graze',
      [{ kind: 'linear', target: [-2, 0, 5], feedMmPerMin: 800, role: 'cut', toolAxis: shankTiltAxis }],
      true,
      'part',
      'shank',
    );

    // 3. Stepped ER20 holder strike against tall part wall at X=10 (holder Ø34 -> R=17 at s=28..50)
    evalCase(
      'er20-holder-part-strike',
      [{ kind: 'linear', target: [0, 0, 10], feedMmPerMin: 800, role: 'cut', toolAxis: [0, 0, 1] }],
      true,
      'part',
      'holder',
    );

    // 4. Fixture keep-out box strike (vise jaw at Y=22..38, Z=0..30)
    evalCase(
      'fixture-keepout-strike',
      [{ kind: 'linear', target: [-20, 25, 15], feedMmPerMin: 800, role: 'cut', toolAxis: [0, 0, 1] }],
      true,
      'fixture',
    );

    // 5. Machine table crash (Z <= 0)
    evalCase(
      'table-crash',
      [{ kind: 'linear', target: [-20, -10, -2], feedMmPerMin: 800, role: 'cut', toolAxis: [0, 0, 1] }],
      true,
      'table',
    );

    // 6. Clean safe pass (well clear of wall, vise, table, and no rapid into stock)
    evalCase(
      'clean-safe-pass',
      [
        { kind: 'rapid', target: [-30, -10, 45], toolAxis: [0, 0, 1] },
        { kind: 'linear', target: [-30, -10, 20], feedMmPerMin: 800, role: 'cut', toolAxis: [0, 0, 1] },
        { kind: 'linear', target: [-25, -10, 20], feedMmPerMin: 800, role: 'cut', toolAxis: [0, 0, 1] },
      ],
      false,
    );

    // 7. Automatic tilt-away collision recovery (holder collides vertically at X=0, Z=10 vs wall at X=10..20)
    const tiltRecovery = detector.computeTiltAwayAxis([0, 0, 10], [0, 0, 1], [0, 0, 1], tool, {
      maxTiltDeg: 45,
      tiltStepDeg: 3,
      minNormalDot: 0.5,
    });

    const seededPositives = cases.filter((c) => c.expectedCollision);
    const caughtPositives = seededPositives.filter((c) => c.detected);
    const falsePositiveCount = cases.filter((c) => !c.expectedCollision && c.detected).length;
    const catchRatePct = seededPositives.length > 0 ? (caughtPositives.length / seededPositives.length) * 100 : 0;

    return {
      cases,
      catchRatePct,
      falsePositiveCount,
      tiltAwayRecovered: tiltRecovery.collisionFree && tiltRecovery.tiltedDeg > 0,
      tiltAwayAngleDeg: tiltRecovery.tiltedDeg,
      passed:
        catchRatePct === 100 &&
        falsePositiveCount === 0 &&
        tiltRecovery.collisionFree &&
        tiltRecovery.tiltedDeg > 0,
    };
  } finally {
    kernel.releaseShape(wallId);
  }
}
