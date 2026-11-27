import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type BRepKernel,
  type PlanarCurve2DSegment,
  type SketchPlaneFrame,
  type Vec2,
} from '../src/index.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

function makePlaneAtZ(z: number): SketchPlaneFrame {
  return {
    origin: [0, 0, z],
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };
}

/**
 * Build a synthetic closed 2D micro-scale gear-tooth loop (`m = 0.05 mm`) exercising
 * all 3 open-loop segment kinds (`interpolated` Chebyshev-sampled involute flanks,
 * `arc` tip & root lands, and `line` radial flank connectors when root < base).
 */
function buildMicroInvoluteGearLoop(
  moduleMm: number,
  teeth: number,
  phaseRad = 0,
  flankSamples = 25,
): readonly PlanarCurve2DSegment[] {
  const alpha = (20 * Math.PI) / 180;
  const rp = 0.5 * moduleMm * teeth;
  const rb = rp * Math.cos(alpha);
  const ra = rp + moduleMm;
  const rf = rp - 1.25 * moduleMm;
  const invAlpha = Math.tan(alpha) - alpha;
  const halfPitchToothAngle = Math.PI / (2 * teeth);
  const baseToothHalfAngle = halfPitchToothAngle + invAlpha;
  const pitchStep = (2 * Math.PI) / teeth;

  const rStart = Math.max(rb, rf);
  const rollStart = rStart > rb ? Math.sqrt((rStart / rb) ** 2 - 1) : 0;
  const rollEnd = Math.sqrt((ra / rb) ** 2 - 1);

  const evalFlank = (centerAngle: number, side: 1 | -1, roll: number): Vec2 => {
    const r = rb * Math.sqrt(1 + roll * roll);
    const phi = roll - Math.atan(roll);
    const theta = centerAngle + side * (baseToothHalfAngle - phi);
    return [r * Math.cos(theta), r * Math.sin(theta)];
  };

  const polar = (r: number, theta: number): Vec2 => [r * Math.cos(theta), r * Math.sin(theta)];

  const segments: PlanarCurve2DSegment[] = [];
  for (let i = 0; i < teeth; i++) {
    const c = phaseRad + i * pitchStep;
    const nextC = phaseRad + ((i + 1) % teeth) * pitchStep;

    // Right flank (bottom -> tip, CCW order: side = -1 rises from root to tip)
    const rightFlank: Vec2[] = [];
    for (let k = 0; k < flankSamples; k++) {
      const cheb = 0.5 * (1 - Math.cos((Math.PI * k) / (flankSamples - 1)));
      const roll = rollStart + cheb * (rollEnd - rollStart);
      rightFlank.push(evalFlank(c, -1, roll));
    }

    // Left flank (tip -> bottom, CCW order: side = +1 descends from tip to root)
    const leftFlank: Vec2[] = [];
    for (let k = 0; k < flankSamples; k++) {
      const cheb = 0.5 * (1 - Math.cos((Math.PI * k) / (flankSamples - 1)));
      const roll = rollEnd - cheb * (rollEnd - rollStart);
      leftFlank.push(evalFlank(c, 1, roll));
    }

    const rRootStartAngle = Math.atan2(rightFlank[0]![1], rightFlank[0]![0]);
    const rTipStartAngle = Math.atan2(rightFlank[rightFlank.length - 1]![1], rightFlank[rightFlank.length - 1]![0]);
    const lTipEndAngle = Math.atan2(leftFlank[0]![1], leftFlank[0]![0]);
    const lRootEndAngle = Math.atan2(leftFlank[leftFlank.length - 1]![1], leftFlank[leftFlank.length - 1]![0]);

    const rootRightPt = polar(rf, rRootStartAngle);
    const rootLeftPt = polar(rf, lRootEndAngle);

    if (rf < rb - 1e-9) {
      segments.push({ kind: 'line', start: rootRightPt, end: rightFlank[0]! });
    }
    segments.push({ kind: 'interpolated', points: rightFlank });

    // Tip arc (CCW from right flank tip to left flank tip)
    let tipSweep = lTipEndAngle - rTipStartAngle;
    while (tipSweep <= 0) tipSweep += 2 * Math.PI;
    const tipMid = polar(ra, rTipStartAngle + 0.5 * tipSweep);
    segments.push({
      kind: 'arc',
      start: rightFlank[rightFlank.length - 1]!,
      mid: tipMid,
      end: leftFlank[0]!,
    });

    segments.push({ kind: 'interpolated', points: leftFlank });
    if (rf < rb - 1e-9) {
      segments.push({ kind: 'line', start: leftFlank[leftFlank.length - 1]!, end: rootLeftPt });
    }

    // Root arc connecting this tooth's left root to next tooth's right root
    const nextRightStart = evalFlank(nextC, -1, rollStart);
    const nextRootStartAngle = Math.atan2(nextRightStart[1], nextRightStart[0]);
    const nextRootPt = rf < rb - 1e-9 ? polar(rf, nextRootStartAngle) : nextRightStart;
    let rootSweep = nextRootStartAngle - lRootEndAngle;
    while (rootSweep <= 0) rootSweep += 2 * Math.PI;
    const rootMid = polar(rf < rb - 1e-9 ? rf : rStart, lRootEndAngle + 0.5 * rootSweep);
    segments.push({
      kind: 'arc',
      start: rf < rb - 1e-9 ? rootLeftPt : leftFlank[leftFlank.length - 1]!,
      mid: rootMid,
      end: nextRootPt,
    });
  }
  return segments;
}

describe('Pre-Wave 6 Seam Prep: BRepKernel 2D curve-loop port methods', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('builds a valid m = 0.05 mm watch-gear planar face with CW bore hole, extrudes it cleanly, and leaks 0 handles', () => {
    const moduleMm = 0.05;
    const teeth = 24;
    const thicknessMm = 0.2;
    const boreRadiusMm = 0.18;
    const frame = makePlaneAtZ(0);

    const outerLoop = buildMicroInvoluteGearLoop(moduleMm, teeth, 0, 25);
    const boreHole: readonly PlanarCurve2DSegment[] = [
      { kind: 'circle', center: [0, 0], radius: boreRadiusMm, ccw: false },
    ];

    const faceId = kernel.createPlanarFaceFromCurveLoops(frame, outerLoop, [boreHole], 1e-5);
    // Exactly 1 handle retained in kernel + WASM arena (all 120+ edges & raw/healed wires freed)
    expect(kernel.getActiveShapeCount()).toBe(1);
    expect(kernel.getWasmShapeCount()).toBe(1);
    expect(kernel.isValidShape(faceId)).toBe(true);

    const area = Math.abs(kernel.getSurfaceArea(faceId));
    const rp = 0.5 * moduleMm * teeth; // 0.60 mm
    const expectedNominalArea = Math.PI * (rp * rp - boreRadiusMm * boreRadiusMm);
    expect(area).toBeGreaterThan(expectedNominalArea * 0.85);
    expect(area).toBeLessThan(expectedNominalArea * 1.15);

    const solidId = kernel.extrudeShape(faceId, [0, 0, thicknessMm]);
    kernel.releaseShape(faceId);

    expect(kernel.isValidShape(solidId)).toBe(true);
    const tol = kernel.getShapeMaxTolerances(solidId);
    expect(tol.maxToleranceMm).toBeLessThanOrEqual(1e-4);

    const volume = kernel.getVolume(solidId);
    expect(volume).toBeCloseTo(area * thicknessMm, 6);

    const bbox = kernel.getBoundingBox(solidId);
    expect(bbox.min[2]).toBeCloseTo(0, 6);
    expect(bbox.max[2]).toBeCloseTo(thicknessMm, 6);
    expect(bbox.max[0]).toBeCloseTo(rp + moduleMm, 3);

    kernel.releaseShape(solidId);
    assertZeroLeaks(kernel);
  }, 30_000);

  it('builds twisted closed wires via createClosedWireFromCurves2D and lofts a valid m = 0.05 mm helical gear solid with 0 leaks', () => {
    const moduleMm = 0.05;
    const teeth = 16;
    const faceWidthMm = 0.25;
    const totalTwistRad = 0.12;
    const sectionCount = 5;

    const wireIds = [];
    for (let s = 0; s < sectionCount; s++) {
      const frac = s / (sectionCount - 1);
      const z = frac * faceWidthMm;
      const phase = frac * totalTwistRad;
      const loop = buildMicroInvoluteGearLoop(moduleMm, teeth, phase, 25);
      const wireId = kernel.createClosedWireFromCurves2D(makePlaneAtZ(z), loop, 1e-5);
      expect(kernel.isValidShape(wireId)).toBe(true);
      wireIds.push(wireId);
    }

    expect(kernel.getActiveShapeCount()).toBe(sectionCount);
    expect(kernel.getWasmShapeCount()).toBe(sectionCount);

    const helicalSolidId = kernel.loftWiresShape(wireIds, { isSolid: true, ruled: false });
    for (const wireId of wireIds) {
      kernel.releaseShape(wireId);
    }

    expect(kernel.isValidShape(helicalSolidId)).toBe(true);
    const tol = kernel.getShapeMaxTolerances(helicalSolidId);
    expect(tol.maxToleranceMm).toBeLessThanOrEqual(1e-4);

    const vol = kernel.getVolume(helicalSolidId);
    expect(vol).toBeGreaterThan(0);

    // Cross-check Cavalieri's principle against straight extrusion of section 0
    const baseFaceId = kernel.createPlanarFaceFromCurveLoops(
      makePlaneAtZ(0),
      buildMicroInvoluteGearLoop(moduleMm, teeth, 0, 25),
      [],
      1e-5,
    );
    const straightVol = Math.abs(kernel.getSurfaceArea(baseFaceId)) * faceWidthMm;
    kernel.releaseShape(baseFaceId);
    expect(Math.abs(vol - straightVol) / straightVol).toBeLessThan(1e-3);

    kernel.releaseShape(helicalSolidId);
    assertZeroLeaks(kernel);
  }, 30_000);

  it('supports periodic interpolated closed curves and releases all intermediates on validation failure (P-13 = 0)', () => {
    const frame = makePlaneAtZ(0);
    const ringPts: Vec2[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (2 * Math.PI * i) / 8;
      const r = 2 + 0.25 * Math.cos(3 * a);
      ringPts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    const faceId = kernel.createPlanarFaceFromCurveLoops(
      frame,
      [{ kind: 'interpolated', points: ringPts, periodic: true }],
      [[{ kind: 'circle', center: [0, 0], radius: 0.5, ccw: false }]],
      1e-5,
    );
    expect(kernel.isValidShape(faceId)).toBe(true);
    expect(Math.abs(kernel.getSurfaceArea(faceId))).toBeGreaterThan(10);
    kernel.releaseShape(faceId);
    assertZeroLeaks(kernel);

    // Error paths must throw cleanly and leave 0 leaked handles in the arena
    expect(() => kernel.createClosedWireFromCurves2D(frame, [], 1e-5)).toThrow(RangeError);
    expect(() =>
      kernel.createPlanarFaceFromCurveLoops(
        frame,
        [{ kind: 'line', start: [0, 0], end: [0, 0] }],
        [],
        1e-5,
      ),
    ).toThrow(RangeError);
    expect(() =>
      kernel.createClosedWireFromCurves2D(
        frame,
        [{ kind: 'interpolated', points: [[0, 0]] }],
        1e-5,
      ),
    ).toThrow(RangeError);
    expect(() =>
      kernel.createPlanarFaceFromCurveLoops(
        frame,
        [
          { kind: 'line', start: [0, 0], end: [1, 0] },
          { kind: 'line', start: [1, 0], end: [2, 0] },
        ],
        [],
        1e-5,
      ),
    ).toThrow();
    assertZeroLeaks(kernel);
  });
});
