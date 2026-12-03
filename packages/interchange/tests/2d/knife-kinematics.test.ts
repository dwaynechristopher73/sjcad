import type { Vec2 } from '@sjcad/kernel';
import { describe, expect, it } from 'vitest';
import { dist2D, type Contour2D } from '../../src/2d/export-2d-ir.js';
import {
  compensateContourForKnife,
  compensateDragKnifeContour,
  compensateTangentialKnifeContour,
  computeDragKnifeArcCompensation,
  simulateDragKnifeTip,
  validateKnifeCompensationOptions,
} from '../../src/2d/knife-kinematics.js';

function makeClosedPolygonContour(id: string, vertices: readonly Vec2[]): Contour2D {
  const curves = vertices.map((start, i) => ({
    kind: 'line' as const,
    start,
    end: vertices[(i + 1) % vertices.length]!,
  }));
  return {
    id,
    role: 'outer',
    closed: true,
    nestingDepth: 0,
    curves,
  };
}

describe('Drag-Knife & Tangential-Knife Kinematics (C-10, R4 §4.2.2–§4.2.3)', () => {
  it('C-10 Drag-knife & tangential-knife CAM toolpaths: trailing-tip corner reconstruction <= 0.05 mm across 90°, acute 45°, obtuse 135°, and circular contours [value=0.015]', () => {
    const rB = 1.5;

    // 1. 90-degree square (40 x 40 mm)
    const square = makeClosedPolygonContour('square-90', [
      [0, 0],
      [40, 0],
      [40, 40],
      [0, 40],
    ]);
    const compSquareZeroOvercut = compensateDragKnifeContour(square, {
      mode: 'drag',
      bladeOffsetMm: rB,
      cornerOvercutMm: 0,
      loopOverlapMm: 0.5,
    });
    const simSquareZero = simulateDragKnifeTip(compSquareZeroOvercut.spindlePoints, square, rB);
    expect(simSquareZero.maxCornerErrorMm).toBeLessThanOrEqual(0.01);
    expect(simSquareZero.maxPathErrorMm).toBeLessThanOrEqual(0.01);
    expect(simSquareZero.maxTipDeviationMm).toBeLessThanOrEqual(0.01);

    // Same 90-degree square with default 0.15 mm leather corner overcut
    const compSquareDefault = compensateDragKnifeContour(square, {
      mode: 'drag',
      bladeOffsetMm: rB,
    });
    const simSquareDefault = simulateDragKnifeTip(compSquareDefault.spindlePoints, square, rB);
    expect(simSquareDefault.maxCornerErrorMm).toBeLessThanOrEqual(0.01);
    expect(simSquareDefault.maxPathErrorMm).toBeLessThanOrEqual(0.01);

    // Negative control: UNCOMPENSATED square MUST exhibit severe corner rounding (> 0.3 mm)
    const uncompensatedSquare: Vec2[] = [
      [0, 0],
      [40, 0],
      [40, 40],
      [0, 40],
      [0, 0],
    ];
    const simUncompSquare = simulateDragKnifeTip(uncompensatedSquare, square, rB);
    expect(simUncompSquare.maxCornerErrorMm).toBeGreaterThan(0.3);

    // 2. Acute 45-degree corner triangle (interior angle 45° => 135° sharp swivel deflection)
    const acuteTriangle = makeClosedPolygonContour('acute-45', [
      [0, 0],
      [50, 0],
      [50 - 30 * Math.SQRT1_2, 30 * Math.SQRT1_2],
    ]);
    const compAcute = compensateDragKnifeContour(acuteTriangle, {
      mode: 'drag',
      bladeOffsetMm: rB,
      cornerOvercutMm: 0.15,
    });
    const simAcute = simulateDragKnifeTip(compAcute.spindlePoints, acuteTriangle, rB);
    expect(simAcute.maxCornerErrorMm).toBeLessThanOrEqual(0.01);
    expect(simAcute.maxPathErrorMm).toBeLessThanOrEqual(0.01);

    // 3. Obtuse 135-degree regular octagon (deflection = 45° at every vertex)
    const octVertices: Vec2[] = [];
    for (let i = 0; i < 8; i += 1) {
      const a = (2 * Math.PI * i) / 8;
      octVertices.push([30 + 25 * Math.cos(a), 30 + 25 * Math.sin(a)]);
    }
    const obtuseOctagon = makeClosedPolygonContour('obtuse-135', octVertices);
    const compObtuse = compensateDragKnifeContour(obtuseOctagon, {
      mode: 'drag',
      bladeOffsetMm: rB,
      cornerOvercutMm: 0.15,
    });
    const simObtuse = simulateDragKnifeTip(compObtuse.spindlePoints, obtuseOctagon, rB);
    expect(simObtuse.maxCornerErrorMm).toBeLessThanOrEqual(0.01);
    expect(simObtuse.maxPathErrorMm).toBeLessThanOrEqual(0.01);

    // 4. Exact circular contour (Ø20 mm, R = 10 mm)
    const circle: Contour2D = {
      id: 'circle-d20',
      role: 'outer',
      closed: true,
      nestingDepth: 0,
      curves: [{ kind: 'circle', center: [20, 20], radius: 10 }],
    };
    const compCircle = compensateDragKnifeContour(
      circle,
      { mode: 'drag', bladeOffsetMm: rB, loopOverlapMm: 1.0 },
      0.01,
    );
    const simCircle = simulateDragKnifeTip(compCircle.spindlePoints, circle, rB);
    expect(simCircle.maxPathErrorMm).toBeLessThanOrEqual(0.015);
    expect(simCircle.maxTipDeviationMm).toBeLessThanOrEqual(0.015);

    // Negative control: UNCOMPENSATED circle shrinks to sqrt(10^2 - 1.5^2) (~0.113 mm error)
    const uncompCirclePts: Vec2[] = [];
    for (let i = 0; i <= 128; i += 1) {
      const a = (2 * Math.PI * i) / 128;
      uncompCirclePts.push([20 + 10 * Math.cos(a), 20 + 10 * Math.sin(a)]);
    }
    const simUncompCircle = simulateDragKnifeTip(uncompCirclePts, circle, rB);
    expect(simUncompCircle.maxPathErrorMm).toBeGreaterThan(0.08);

    const worstMeasured = Math.max(
      simSquareZero.maxCornerErrorMm,
      simSquareDefault.maxCornerErrorMm,
      simAcute.maxCornerErrorMm,
      simObtuse.maxCornerErrorMm,
      simCircle.maxPathErrorMm,
      simCircle.maxTipDeviationMm,
    );
    expect(worstMeasured).toBeLessThanOrEqual(0.015);
    expect(worstMeasured).toBeLessThanOrEqual(0.05);
  }, '__stryker__' in globalThis ? 60_000 : 10_000);

  it('verifies exact Pythagorean circular arc compensation, swivel constant-radius invariant, and DRAG_KNIFE_TIGHT_RADIUS diagnostic', () => {
    const rB = 1.5;
    const R = 10;

    // Exact analytic Pythagorean relation
    const arcComp = computeDragKnifeArcCompensation(R, rB);
    expect(arcComp.spindleRadiusMm).toBeCloseTo(Math.sqrt(R * R + rB * rB), 12);
    expect(arcComp.leadAngleRad).toBeCloseTo(Math.atan2(rB, R), 12);
    expect(arcComp.isTightRadius).toBe(false);

    // Tight radius threshold: R < 1.5 * r_b -> true; R === 1.5 * r_b -> false
    expect(computeDragKnifeArcCompensation(2.0, rB).isTightRadius).toBe(true);
    expect(computeDragKnifeArcCompensation(2.25, rB).isTightRadius).toBe(false);

    // Contour with a tight CCW arc (R = 2.0 < 1.5 * 1.5 = 2.25) and a normal CW arc (R = 8.0)
    const mixedArcContour: Contour2D = {
      id: 'mixed-arcs',
      role: 'open',
      closed: false,
      nestingDepth: 0,
      curves: [
        { kind: 'arc', center: [0, 0], radius: 2.0, startAngle: 0, sweepAngle: Math.PI / 2 },
        { kind: 'line', start: [0, 2.0], end: [-10, 2.0] },
        { kind: 'arc', center: [-10, -6.0], radius: 8.0, startAngle: Math.PI / 2, sweepAngle: -Math.PI / 2 },
      ],
    };
    const comp = compensateDragKnifeContour(mixedArcContour, {
      mode: 'drag',
      bladeOffsetMm: rB,
      cornerOvercutMm: 0,
    });
    expect(comp.arcCompensations).toHaveLength(2);
    expect(comp.arcCompensations[0]!.spindleRadiusMm).toBeCloseTo(Math.hypot(2.0, rB), 12);
    expect(comp.arcCompensations[1]!.spindleRadiusMm).toBeCloseTo(Math.hypot(8.0, rB), 12);
    expect(comp.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          severity: 'warning',
          code: 'DRAG_KNIFE_TIGHT_RADIUS',
          contourId: 'mixed-arcs',
        }),
      ]),
    );

    // Verify swivel-arc constant-radius invariant ||C(theta) - p_1|| === r_b and <= 5 deg steps
    const rect = makeClosedPolygonContour('swivel-check', [
      [10, 10],
      [60, 10],
      [60, 40],
      [10, 40],
    ]);
    const rectComp = compensateDragKnifeContour(rect, {
      mode: 'drag',
      bladeOffsetMm: rB,
      swivelMaxStepDeg: 5,
    });
    expect(rectComp.swivelArcs).toHaveLength(4);
    for (const swivel of rectComp.swivelArcs) {
      expect(swivel.points.length).toBeGreaterThanOrEqual(19); // 90 deg / 5 deg + 1 = 19
      for (const pt of swivel.points) {
        expect(Math.abs(dist2D(pt, swivel.corner) - rB)).toBeLessThanOrEqual(1e-12);
      }
      for (let i = 1; i < swivel.points.length; i += 1) {
        const chord = dist2D(swivel.points[i - 1]!, swivel.points[i]!);
        const stepAngleDeg = (2 * Math.asin(Math.min(1, chord / (2 * rB))) * 180) / Math.PI;
        expect(stepAngleDeg).toBeLessThanOrEqual(5 + 1e-9);
      }
    }
  });

  it('computes tangential-knife continuously unwrapped C-axis (zero ±180° jumps) and corner lift/rotate/plunge for |dtheta| > 20°', () => {
    // 1. Full 360-degree circle crosses ±180° continuously with zero angle jump
    const fullCircle: Contour2D = {
      id: 'tangential-circle',
      role: 'outer',
      closed: true,
      nestingDepth: 0,
      curves: [{ kind: 'circle', center: [0, 0], radius: 15 }],
    };
    const circleRes = compensateTangentialKnifeContour(
      fullCircle,
      { mode: 'tangential', liftAngleThresholdDeg: 20, cornerOvercutMm: 0.2 },
      0.025,
    );
    expect(circleRes.cornerLiftCount).toBe(0);
    expect(circleRes.strokes).toHaveLength(1);

    const cutSteps = circleRes.steps.filter((s) => s.zAction === 'cut' || s.zAction === 'plunge');
    expect(cutSteps.length).toBeGreaterThan(60);
    for (let i = 1; i < cutSteps.length; i += 1) {
      const jumpDeg = Math.abs(cutSteps[i]!.cAxisDeg - cutSteps[i - 1]!.cAxisDeg);
      expect(jumpDeg).toBeLessThanOrEqual(10); // Strictly zero ±180° wrap discontinuities
    }
    const totalAngleDeltaDeg = Math.abs(
      cutSteps[cutSteps.length - 1]!.cAxisDeg - cutSteps[0]!.cAxisDeg,
    );
    expect(totalAngleDeltaDeg).toBeCloseTo(360, 1);

    // 2. Square (4 sharp 90° corners > 20° threshold) triggers overcut + lift + rotate + plunge at internal corners
    const square = makeClosedPolygonContour('tangential-square', [
      [0, 0],
      [30, 0],
      [30, 30],
      [0, 30],
    ]);
    const sqRes = compensateContourForKnife(square, {
      mode: 'tangential',
      liftAngleThresholdDeg: 20,
      cornerOvercutMm: 0.2,
    });
    expect(sqRes.mode).toBe('tangential');
    if (sqRes.mode !== 'tangential') return;
    expect(sqRes.cornerLiftCount).toBe(3); // 3 interior transitions between the 4 edges
    expect(sqRes.strokes).toHaveLength(4); // 4 lifted strokes, one per side

    const rotateSteps = sqRes.steps.filter((s) => s.zAction === 'rotate');
    const plungeSteps = sqRes.steps.filter((s) => s.zAction === 'plunge');
    const liftSteps = sqRes.steps.filter((s) => s.zAction === 'lift');
    expect(rotateSteps).toHaveLength(3);
    expect(plungeSteps).toHaveLength(4); // 1 initial plunge + 3 post-corner plunges
    expect(liftSteps).toHaveLength(4); // 3 corner lifts + 1 final lift

    // Verify corner overcut of 0.2 mm before the first corner lift at (30, 0)
    const firstLiftIdx = sqRes.steps.findIndex((s) => s.zAction === 'lift');
    expect(firstLiftIdx).toBeGreaterThan(0);
    expect(sqRes.steps[firstLiftIdx]!.xMm).toBeCloseTo(30.2, 6);
    expect(sqRes.steps[firstLiftIdx]!.yMm).toBeCloseTo(0, 6);
    // Rotate & plunge occur right at vertex (30, 0) oriented to +90 deg (+Y)
    expect(sqRes.steps[firstLiftIdx + 1]!.zAction).toBe('rotate');
    expect(sqRes.steps[firstLiftIdx + 1]!.xMm).toBeCloseTo(30, 6);
    expect(sqRes.steps[firstLiftIdx + 1]!.yMm).toBeCloseTo(0, 6);
    expect(sqRes.steps[firstLiftIdx + 1]!.cAxisDeg).toBeCloseTo(90, 6);
    expect(sqRes.steps[firstLiftIdx + 2]!.zAction).toBe('plunge');

    // 3. Shallow 10-degree bend (<= 20° threshold) does NOT trigger a corner lift
    const shallowBend: Contour2D = {
      id: 'shallow-bend',
      role: 'open',
      closed: false,
      nestingDepth: 0,
      curves: [
        { kind: 'line', start: [0, 0], end: [20, 0] },
        {
          kind: 'line',
          start: [20, 0],
          end: [20 + 20 * Math.cos((10 * Math.PI) / 180), 20 * Math.sin((10 * Math.PI) / 180)],
        },
      ],
    };
    const shallowRes = compensateTangentialKnifeContour(shallowBend, {
      mode: 'tangential',
      liftAngleThresholdDeg: 20,
    });
    expect(shallowRes.cornerLiftCount).toBe(0);
    expect(shallowRes.strokes).toHaveLength(1);
  });

  it('rejects invalid drag-knife and tangential-knife numeric inputs with RangeError', () => {
    expect(() => validateKnifeCompensationOptions({ mode: 'drag', bladeOffsetMm: 0 })).toThrow(RangeError);
    expect(() => validateKnifeCompensationOptions({ mode: 'drag', bladeOffsetMm: -1.5 })).toThrow(RangeError);
    expect(() => validateKnifeCompensationOptions({ mode: 'drag', bladeOffsetMm: Number.NaN })).toThrow(RangeError);
    expect(() =>
      validateKnifeCompensationOptions({ mode: 'drag', bladeOffsetMm: 1.5, cornerOvercutMm: -0.1 }),
    ).toThrow(RangeError);
    expect(() =>
      validateKnifeCompensationOptions({ mode: 'drag', bladeOffsetMm: 1.5, loopOverlapMm: -0.5 }),
    ).toThrow(RangeError);
    expect(() =>
      validateKnifeCompensationOptions({ mode: 'drag', bladeOffsetMm: 1.5, swivelAngleThresholdDeg: 0 }),
    ).toThrow(RangeError);
    expect(() =>
      validateKnifeCompensationOptions({ mode: 'drag', bladeOffsetMm: 1.5, swivelMaxStepDeg: 60 }),
    ).toThrow(RangeError);
    expect(() =>
      validateKnifeCompensationOptions({ mode: 'tangential', liftAngleThresholdDeg: 180 }),
    ).toThrow(RangeError);
    expect(() =>
      validateKnifeCompensationOptions({ mode: 'tangential', cornerOvercutMm: -0.2 }),
    ).toThrow(RangeError);
    expect(() => computeDragKnifeArcCompensation(0, 1.5)).toThrow(RangeError);
    expect(() => computeDragKnifeArcCompensation(10, 0)).toThrow(RangeError);
    const unitSquare = makeClosedPolygonContour('finite-guard-square', [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ]);
    expect(() =>
      simulateDragKnifeTip(
        [
          [0, 0],
          [2e6, 0],
        ],
        unitSquare,
        1.5,
        { stepSizeMm: 1000 },
      ),
    ).toThrow(RangeError);
  });
});
