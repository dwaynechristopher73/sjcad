import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel } from '../src/index.js';
import {
  buildDeepGrooveBearing,
  buildIsoFastener,
  buildStructuralProfile,
  ISO_DEEP_GROOVE_BEARINGS,
  ISO_FASTENER_ENVELOPES,
  type IsoFastenerDesignation,
} from '../src/machinery/index.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('M5.3 Standard Industrial Machinery Library (Fasteners, ISO 15 Bearings, Structural Profiles)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('builds all 4 ISO fastener kinds (4017, 4762, 4032, 7089) across M3–M24 with <= 1e-5 relative volume accuracy and 0 leaks', () => {
    const designations: readonly IsoFastenerDesignation[] = [
      'M3',
      'M5',
      'M6',
      'M8',
      'M10',
      'M12',
      'M16',
      'M20',
      'M24',
    ];

    for (const des of designations) {
      const env = ISO_FASTENER_ENVELOPES[des];
      const boltLen = des === 'M3' ? 12 : des === 'M24' ? 60 : 25;

      // 1. ISO 4017 Hex Bolt
      const bolt = buildIsoFastener(kernel, {
        kind: 'iso4017_hex_bolt',
        designation: des,
        lengthMm: boltLen,
      });
      try {
        expect(kernel.isValidShape(bolt.shapeId), `4017 ${des}`).toBe(true);
        const vol = kernel.getVolume(bolt.shapeId);
        const relErr = Math.abs(vol - bolt.analyticalCosmeticVolumeMm3) / bolt.analyticalCosmeticVolumeMm3;
        expect(relErr, `4017 ${des} vol`).toBeLessThanOrEqual(1e-5);

        const bb = kernel.getBoundingBox(bolt.shapeId);
        expect(bb.max[2]).toBeCloseTo(env.hexBoltHeadHeightMm, 4);
        expect(bb.min[2]).toBeCloseTo(-boltLen, 4);
        expect(bb.max[1] - bb.min[1]).toBeCloseTo(env.hexAcrossFlatsMm, 4);
      } finally {
        kernel.releaseShape(bolt.shapeId);
      }

      // 2. ISO 4762 SHCS
      const shcs = buildIsoFastener(kernel, {
        kind: 'iso4762_shcs',
        designation: des,
        lengthMm: boltLen,
      });
      try {
        expect(kernel.isValidShape(shcs.shapeId), `4762 ${des}`).toBe(true);
        const vol = kernel.getVolume(shcs.shapeId);
        const relErr = Math.abs(vol - shcs.analyticalCosmeticVolumeMm3) / shcs.analyticalCosmeticVolumeMm3;
        expect(relErr, `4762 ${des} vol`).toBeLessThanOrEqual(1e-5);

        const bb = kernel.getBoundingBox(shcs.shapeId);
        expect(bb.max[2]).toBeCloseTo(env.shcsHeadHeightMm, 4);
        expect(bb.max[0] - bb.min[0]).toBeCloseTo(env.shcsHeadDiameterMm, 4);
      } finally {
        kernel.releaseShape(shcs.shapeId);
      }

      // 3. ISO 4032 Hex Nut
      const nut = buildIsoFastener(kernel, {
        kind: 'iso4032_hex_nut',
        designation: des,
      });
      try {
        expect(kernel.isValidShape(nut.shapeId), `4032 ${des}`).toBe(true);
        const vol = kernel.getVolume(nut.shapeId);
        const relErr = Math.abs(vol - nut.analyticalCosmeticVolumeMm3) / nut.analyticalCosmeticVolumeMm3;
        expect(relErr, `4032 ${des} vol`).toBeLessThanOrEqual(1e-5);

        const bb = kernel.getBoundingBox(nut.shapeId);
        expect(bb.max[2] - bb.min[2]).toBeCloseTo(env.hexNutHeightMm, 4);
      } finally {
        kernel.releaseShape(nut.shapeId);
      }

      // 4. ISO 7089 Plain Washer
      const washer = buildIsoFastener(kernel, {
        kind: 'iso7089_washer',
        designation: des,
      });
      try {
        expect(kernel.isValidShape(washer.shapeId), `7089 ${des}`).toBe(true);
        const vol = kernel.getVolume(washer.shapeId);
        const relErr = Math.abs(vol - washer.analyticalCosmeticVolumeMm3) / washer.analyticalCosmeticVolumeMm3;
        expect(relErr, `7089 ${des} vol`).toBeLessThanOrEqual(1e-5);

        const bb = kernel.getBoundingBox(washer.shapeId);
        expect(bb.max[0] - bb.min[0]).toBeCloseTo(env.washerOdMm, 4);
        expect(bb.max[2] - bb.min[2]).toBeCloseTo(env.washerThicknessMm, 4);
      } finally {
        kernel.releaseShape(washer.shapeId);
      }
    }

    assertZeroLeaks(kernel);
  }, 30_000);

  it('builds modeled 3D helical threads on ISO 4017 bolt and ISO 4032 nut cleanly with 0 leaks', () => {
    const modeledBolt = buildIsoFastener(kernel, {
      kind: 'iso4017_hex_bolt',
      designation: 'M8',
      lengthMm: 16,
      threadLengthMm: 12,
      threadMode: 'modeled',
    });
    const modeledNut = buildIsoFastener(kernel, {
      kind: 'iso4032_hex_nut',
      designation: 'M8',
      threadMode: 'modeled',
    });
    try {
      expect(kernel.isValidShape(modeledBolt.shapeId)).toBe(true);
      expect(kernel.getVolume(modeledBolt.shapeId)).toBeLessThan(
        modeledBolt.analyticalCosmeticVolumeMm3,
      );
      expect(kernel.isValidShape(modeledNut.shapeId)).toBe(true);
      expect(kernel.getVolume(modeledNut.shapeId)).toBeLessThan(
        modeledNut.analyticalCosmeticVolumeMm3,
      );
    } finally {
      kernel.releaseShape(modeledNut.shapeId);
      kernel.releaseShape(modeledBolt.shapeId);
    }

    assertZeroLeaks(kernel);
  }, 30_000);

  it('builds ISO 15 deep-groove ball bearings (608, 6001, 6204, 6305 + with_balls) matching exact envelope & volume <= 1e-5 rel with 0 leaks', () => {
    const designations = ['608', '6001', '6204', '6305'] as const;

    for (const des of designations) {
      const entry = ISO_DEEP_GROOVE_BEARINGS[des]!;
      const bearing = buildDeepGrooveBearing(kernel, { designation: des });
      try {
        expect(kernel.isValidShape(bearing.shapeId), `bearing ${des}`).toBe(true);
        const vol = kernel.getVolume(bearing.shapeId);
        const relErr = Math.abs(vol - bearing.analyticalVolumeMm3) / bearing.analyticalVolumeMm3;
        expect(relErr, `bearing ${des} vol`).toBeLessThanOrEqual(1e-5);

        const bb = kernel.getBoundingBox(bearing.shapeId);
        expect(bb.max[0] - bb.min[0]).toBeCloseTo(entry.outerDiameterMm, 4);
        expect(bb.max[1] - bb.min[1]).toBeCloseTo(entry.outerDiameterMm, 4);
        expect(bb.max[2] - bb.min[2]).toBeCloseTo(entry.widthMm, 4);
      } finally {
        kernel.releaseShape(bearing.shapeId);
      }
    }

    // Detailed compound bearing with rolling balls
    const detailed = buildDeepGrooveBearing(kernel, {
      designation: '6204',
      detailLevel: 'with_balls',
    });
    try {
      expect(kernel.isValidShape(detailed.shapeId)).toBe(true);
      const vol = kernel.getVolume(detailed.shapeId);
      const relErr = Math.abs(vol - detailed.analyticalVolumeMm3) / detailed.analyticalVolumeMm3;
      expect(relErr).toBeLessThanOrEqual(1e-5);
    } finally {
      kernel.releaseShape(detailed.shapeId);
    }

    assertZeroLeaks(kernel);
  });

  it('builds all 4 structural profiles (l_angle, c_channel, rect_tube, 2020/2040/4040 t_slot) matching exact bbox & volume <= 1e-5 rel with 0 leaks', () => {
    const cases = [
      {
        label: 'l_angle_filleted',
        spec: { kind: 'l_angle' as const, legAMm: 40, legBMm: 40, thicknessMm: 4, rootFilletMm: 3, lengthMm: 200 },
        expectX: 40,
        expectY: 40,
        expectZ: 200,
      },
      {
        label: 'c_channel',
        spec: { kind: 'c_channel' as const, webHeightMm: 60, flangeWidthMm: 30, webThicknessMm: 5, flangeThicknessMm: 6, lengthMm: 150 },
        expectX: 30,
        expectY: 60,
        expectZ: 150,
      },
      {
        label: 'rect_tube_rounded',
        spec: { kind: 'rect_tube' as const, widthMm: 50, heightMm: 30, wallThicknessMm: 3, outerCornerRadiusMm: 5, lengthMm: 180 },
        expectX: 50,
        expectY: 30,
        expectZ: 180,
      },
      {
        label: 't_slot_2020',
        spec: { kind: 't_slot' as const, series: '2020' as const, lengthMm: 300 },
        expectX: 20,
        expectY: 20,
        expectZ: 300,
      },
      {
        label: 't_slot_2040',
        spec: { kind: 't_slot' as const, series: '2040' as const, lengthMm: 250 },
        expectX: 20,
        expectY: 40,
        expectZ: 250,
      },
      {
        label: 't_slot_4040',
        spec: { kind: 't_slot' as const, series: '4040' as const, lengthMm: 400 },
        expectX: 40,
        expectY: 40,
        expectZ: 400,
      },
    ];

    for (const c of cases) {
      const built = buildStructuralProfile(kernel, c.spec);
      try {
        expect(kernel.isValidShape(built.shapeId), c.label).toBe(true);
        const vol = kernel.getVolume(built.shapeId);
        const relErr = Math.abs(vol - built.analyticalVolumeMm3) / built.analyticalVolumeMm3;
        expect(relErr, `${c.label} volume`).toBeLessThanOrEqual(1e-5);

        const bb = kernel.getBoundingBox(built.shapeId);
        expect(bb.max[0] - bb.min[0], `${c.label} X`).toBeCloseTo(c.expectX, 4);
        expect(bb.max[1] - bb.min[1], `${c.label} Y`).toBeCloseTo(c.expectY, 4);
        expect(bb.max[2] - bb.min[2], `${c.label} Z`).toBeCloseTo(c.expectZ, 4);
      } finally {
        kernel.releaseShape(built.shapeId);
      }
    }

    assertZeroLeaks(kernel);
  });
});
