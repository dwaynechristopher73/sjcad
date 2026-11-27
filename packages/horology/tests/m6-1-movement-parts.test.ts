import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type BRepKernel,
  type PlanarCurve2DSegment,
} from '@sjcad/kernel';
import { HorologyMathError } from '../src/iso-286.js';
import {
  buildMainspringBarrel,
  buildWatchArbor,
  buildWatchPlateOrBridge,
} from '../src/horology-parts/movement-parts.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('M6.1 Horology Movement Blank Generators (barrel, arbor, mainplate/bridge)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it(
    'builds valid mainspring barrel (plain drum & integral watch-gear toothed drum) with exact volume and 0 leaks',
    () => {
      // 1. Plain mainspring barrel drum
      const plain = buildMainspringBarrel(kernel, {
        outerDiameterMm: 12.0,
        wallThicknessMm: 0.6,
        internalHeightMm: 1.8,
        floorThicknessMm: 0.4,
        arborBoreDiameterMm: 2.0,
      });
      try {
        expect(plain.isValid).toBe(true);
        expect(plain.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(plain.internalDiameterMm).toBeCloseTo(10.8, 12);
        expect(plain.totalHeightMm).toBeCloseTo(2.2, 12);
        expect(plain.hasIntegralGearTeeth).toBe(false);

        const rOut = 6.0;
        const rIn = 5.4;
        const rBore = 1.0;
        const expectedVol =
          Math.PI * (rOut * rOut - rBore * rBore) * 0.4 +
          Math.PI * (rOut * rOut - rIn * rIn) * 1.8;
        expect(Math.abs(plain.volumeMm3 - expectedVol)).toBeLessThan(1e-5);
      } finally {
        kernel.releaseShape(plain.shapeId);
      }

      // 2. Mainspring barrel with integral watch gear teeth around lower rim
      const toothed = buildMainspringBarrel(kernel, {
        outerDiameterMm: 11.4,
        wallThicknessMm: 0.5,
        internalHeightMm: 1.6,
        floorThicknessMm: 0.4,
        arborBoreDiameterMm: 1.8,
        gearTeeth: {
          kind: 'watch',
          params: {
            mode: 'ogival',
            role: 'wheel',
            moduleMm: 0.16,
            teeth: 72,
            matingTeeth: 12,
            thicknessMm: 0.45,
          },
        },
      });
      try {
        expect(toothed.isValid).toBe(true);
        expect(toothed.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(toothed.hasIntegralGearTeeth).toBe(true);
        expect(toothed.volumeMm3).toBeGreaterThan(0);
      } finally {
        kernel.releaseShape(toothed.shapeId);
      }

      // Invalid wall/bore errors throw cleanly with 0 leaks
      expect(() =>
        buildMainspringBarrel(kernel, {
          outerDiameterMm: 10,
          wallThicknessMm: 5.5,
          internalHeightMm: 1.5,
          floorThicknessMm: 0.4,
          arborBoreDiameterMm: 1.5,
        }),
      ).toThrow(HorologyMathError);
      expect(() =>
        buildMainspringBarrel(kernel, {
          outerDiameterMm: 10,
          wallThicknessMm: 1.0,
          internalHeightMm: 1.5,
          floorThicknessMm: 0.4,
          arborBoreDiameterMm: 8.5,
        }),
      ).toThrow(HorologyMathError);

      assertZeroLeaks(kernel);
    },
    30_000,
  );

  it(
    'builds valid multi-step coaxial watch arbor (pivots, shoulders, wheel seat, pinion body, square) with exact volume and 0 leaks',
    () => {
      const arbor = buildWatchArbor(kernel, {
        steps: [
          { id: 'lower-pivot', diameterMm: 0.16, lengthMm: 0.35, role: 'pivot' },
          { id: 'lower-shoulder', diameterMm: 0.42, lengthMm: 0.25, role: 'shoulder' },
          { id: 'wheel-seat', diameterMm: 0.5, lengthMm: 0.2, role: 'wheel_seat' },
          { id: 'pinion-body', diameterMm: 0.36, lengthMm: 0.45, role: 'pinion_body' },
          { id: 'upper-pivot', diameterMm: 0.16, lengthMm: 0.35, role: 'pivot' },
          { id: 'setting-square', diameterMm: 0.12, lengthMm: 0.3, role: 'square' },
        ],
      });
      try {
        expect(arbor.isValid).toBe(true);
        expect(arbor.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(arbor.stepCount).toBe(6);
        expect(arbor.totalLengthMm).toBeCloseTo(1.9, 12);
        expect(arbor.maxDiameterMm).toBeCloseTo(0.5, 12);

        const expectedVol =
          Math.PI * 0.08 * 0.08 * 0.35 +
          Math.PI * 0.21 * 0.21 * 0.25 +
          Math.PI * 0.25 * 0.25 * 0.2 +
          Math.PI * 0.18 * 0.18 * 0.45 +
          Math.PI * 0.08 * 0.08 * 0.35 +
          0.12 * 0.12 * 0.3;
        expect(Math.abs(arbor.volumeMm3 - expectedVol)).toBeLessThan(1e-6);

        const bbox = kernel.getBoundingBox(arbor.shapeId);
        expect(bbox.min[2]).toBeCloseTo(0, 6);
        expect(bbox.max[2]).toBeCloseTo(1.9, 6);
      } finally {
        kernel.releaseShape(arbor.shapeId);
      }

      expect(() => buildWatchArbor(kernel, { steps: [] })).toThrow(HorologyMathError);
      assertZeroLeaks(kernel);
    },
    30_000,
  );

  it(
    'builds valid watch mainplate and sculpted bridge with jewel bores/sinks, steady pins & counterbored screw holes and 0 leaks',
    () => {
      // 1. Circular mainplate (Ø26 mm, 1.2 mm thick) with 2 jewel pockets + 2 steady pins + 2 counterbored screw holes
      const mainplate = buildWatchPlateOrBridge(kernel, {
        kind: 'mainplate',
        thicknessMm: 1.2,
        outerLoop: [{ kind: 'circle', center: [0, 0], radius: 13.0, ccw: true }],
        jewelHoles: [
          {
            id: 'center-jewel',
            centerXY: [0, 0],
            boreDiameterMm: 1.49,
            sinkDiameterMm: 2.1,
            sinkDepthMm: 0.35,
          },
          {
            id: 'third-jewel',
            centerXY: [1.75, 0],
            boreDiameterMm: 0.99,
            sinkDiameterMm: 1.4,
            sinkDepthMm: 0.25,
          },
        ],
        steadyPins: [
          { id: 'pin-a', centerXY: [-5.5, 4.0], diameterMm: 0.6, depthMm: 0.8 },
          { id: 'pin-b', centerXY: [6.2, -3.5], diameterMm: 0.6, depthMm: 1.2 },
        ],
        screwHoles: [
          {
            id: 'screw-1',
            centerXY: [-7.5, -2.0],
            boreDiameterMm: 0.85,
            role: 'tapped',
            fastenerLabel: 'S1.0',
          },
          {
            id: 'screw-2',
            centerXY: [7.5, 3.0],
            boreDiameterMm: 1.1,
            role: 'clearance',
            counterboreDiameterMm: 2.0,
            counterboreDepthMm: 0.45,
            fastenerLabel: 'S1.0',
          },
        ],
      });
      try {
        expect(mainplate.isValid).toBe(true);
        expect(mainplate.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(mainplate.kind).toBe('mainplate');
        expect(mainplate.jewelHoleCount).toBe(2);
        expect(mainplate.steadyPinCount).toBe(2);
        expect(mainplate.screwHoleCount).toBe(2);

        const grossVol = Math.PI * 13 * 13 * 1.2;
        const throughVol =
          Math.PI *
          (0.745 ** 2 + 0.495 ** 2 + 0.3 ** 2 + 0.425 ** 2 + 0.55 ** 2) *
          1.2;
        const blindVol =
          Math.PI * (1.05 ** 2 - 0.745 ** 2) * 0.35 +
          Math.PI * (0.7 ** 2 - 0.495 ** 2) * 0.25 +
          Math.PI * 0.3 ** 2 * 0.8 +
          Math.PI * (1.0 ** 2 - 0.55 ** 2) * 0.45;
        expect(Math.abs(mainplate.volumeMm3 - (grossVol - throughVol - blindVol))).toBeLessThan(
          1e-4,
        );
      } finally {
        kernel.releaseShape(mainplate.shapeId);
      }

      // 2. Sculpted train-wheel bridge (rounded rectangular CCW contour)
      const bridgeLoop: readonly PlanarCurve2DSegment[] = [
        { kind: 'line', start: [-4, -2], end: [6, -2] },
        { kind: 'arc', start: [6, -2], mid: [8, 0], end: [6, 2] },
        { kind: 'line', start: [6, 2], end: [-4, 2] },
        { kind: 'arc', start: [-4, 2], mid: [-6, 0], end: [-4, -2] },
      ];
      const bridge = buildWatchPlateOrBridge(kernel, {
        kind: 'bridge',
        thicknessMm: 0.8,
        outerLoop: bridgeLoop,
        jewelHoles: [
          { id: 'bridge-wheel-jewel', centerXY: [0, 0], boreDiameterMm: 0.99 },
          { id: 'bridge-pinion-jewel', centerXY: [1.75, 0], boreDiameterMm: 0.79 },
        ],
        steadyPins: [{ id: 'bridge-pin', centerXY: [-3.5, 0], diameterMm: 0.5, depthMm: 0.8 }],
      });
      try {
        expect(bridge.isValid).toBe(true);
        expect(bridge.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(bridge.volumeMm3).toBeGreaterThan(0);
      } finally {
        kernel.releaseShape(bridge.shapeId);
      }

      // Invalid sink depth >= plate thickness throws HorologyMathError with 0 leaks
      expect(() =>
        buildWatchPlateOrBridge(kernel, {
          kind: 'cock',
          thicknessMm: 0.6,
          outerLoop: [{ kind: 'circle', center: [0, 0], radius: 5.0, ccw: true }],
          jewelHoles: [
            {
              id: 'bad-sink',
              centerXY: [0, 0],
              boreDiameterMm: 1.0,
              sinkDiameterMm: 1.5,
              sinkDepthMm: 0.6,
            },
          ],
        }),
      ).toThrow(HorologyMathError);

      assertZeroLeaks(kernel);
    },
    30_000,
  );
});
