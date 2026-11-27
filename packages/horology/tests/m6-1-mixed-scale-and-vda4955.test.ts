import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  checkShapePdq,
  createOcctWasmKernel,
  PRECISION_PROFILES,
  VDA_4955_DEFAULT_THRESHOLD_MM,
  type BRepKernel,
  type ShapeId,
} from '@sjcad/kernel';
import { HorologyMathError } from '../src/iso-286.js';
import { buildWatchGear3D } from '../src/gears/watch-gear-builder.js';
import { analyzeVda4955SubThresholdFeatures } from '../src/quality/vda4955-report.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('M6.1 Mixed-Scale Precision (K-07) & VDA 4955 Sub-0.020 mm Export Report (H-06)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it(
    'K-07: mixed-scale horology doc (m = 0.05 mm watch gear + planar 2000x1000x2 mm panel) validity, dim accuracy & exact interference [value=1e-9]',
    () => {
      const wheelThicknessMm = 0.2;
      const wheel = buildWatchGear3D(kernel, {
        mode: 'epicycloid',
        role: 'wheel',
        moduleMm: 0.05,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: wheelThicknessMm,
        boreDiameterMm: 0.5,
        spokes: {
          count: 5,
          spokeWidthMm: 0.16,
          hubDiameterMm: 0.8,
          rimWidthMm: 0.24,
        },
        origin: [1000, 500, 2.01], // +0.010 mm clearance above z = 2.0 mm top face of panel
      });

      let panelId: ShapeId | null = null;
      let collidingWheelId: ShapeId | null = null;
      try {
        // Strictly planar 2,000 x 1,000 x 2 mm panel (A2 §3.2 guardrail: 12 tris at horology deflection)
        panelId = kernel.createBox({
          width: 2000,
          depth: 1000,
          height: 2,
          origin: [0, 0, 0],
        });

        expect(wheel.isValid).toBe(true);
        expect(kernel.isValidShape(panelId)).toBe(true);

        const panelTol = kernel.getShapeMaxTolerances(panelId);
        expect(wheel.maxToleranceMm).toBeLessThanOrEqual(PRECISION_PROFILES.horology.brepToleranceMm);
        expect(panelTol.maxToleranceMm).toBeLessThanOrEqual(PRECISION_PROFILES.horology.brepToleranceMm);

        // Verify planar panel tessellation stays ultra-lean (12 tris) under horology deflection
        const panelMesh = kernel.tessellate(panelId, {
          linearDeflection: PRECISION_PROFILES.horology.defaultTessellation.linearDeflectionMm,
          angularDeflection: PRECISION_PROFILES.horology.defaultTessellation.angularDeflectionRad,
        });
        expect(panelMesh.triangleCount).toBe(12);

        // Panel dimensional & volume accuracy
        const panelBox = kernel.getBoundingBox(panelId);
        const dimErrX = Math.abs(panelBox.max[0] - panelBox.min[0] - 2000);
        const dimErrY = Math.abs(panelBox.max[1] - panelBox.min[1] - 1000);
        const dimErrZ = Math.abs(panelBox.max[2] - panelBox.min[2] - 2);
        const panelVol = kernel.getVolume(panelId);
        expect(Math.abs(panelVol - 4_000_000) / 4_000_000).toBeLessThanOrEqual(1e-12);

        // Exact 0.010 mm separation check (0 overlap)
        const sepDist = kernel.getMinimumDistance(wheel.shapeId, panelId);
        const sepErrMm = Math.abs(sepDist - 0.01);
        const sepOverlap = kernel.measureOverlapVolume(wheel.shapeId, panelId, 1e-9);
        expect(sepOverlap.hasOverlap).toBe(false);
        expect(sepOverlap.volumeMm3).toBe(0);

        // Exact 0.050 mm penetration check (translate down by -0.060 mm -> 0.050 mm inside panel)
        collidingWheelId = kernel.locateShape(wheel.shapeId, [
          1, 0, 0, 0,
          0, 1, 0, 0,
          0, 0, 1, -0.06,
        ]);
        const penOverlap = kernel.measureOverlapVolume(collidingWheelId, panelId, 1e-9);
        const expectedPenVolMm3 = wheel.volumeMm3 * (0.05 / wheelThicknessMm);
        const penVolErrMm3 = Math.abs(penOverlap.volumeMm3 - expectedPenVolMm3);
        expect(penOverlap.hasOverlap).toBe(true);
        expect(penVolErrMm3).toBeLessThanOrEqual(1e-5);

        const maxErrMm = Math.max(dimErrX, dimErrY, dimErrZ, sepErrMm);
        expect(maxErrMm).toBeLessThanOrEqual(1e-5);
        expect(maxErrMm).toBeLessThanOrEqual(1e-9);
      } finally {
        if (collidingWheelId !== null) {
          kernel.releaseShape(collidingWheelId);
        }
        if (panelId !== null) {
          kernel.releaseShape(panelId);
        }
        kernel.releaseShape(wheel.shapeId);
      }

      assertZeroLeaks(kernel);
    },
    30_000,
  );

  it(
    'H-06: VDA 4955 sub-0.020 mm export warning report exact counts on m = 0.05 mm wheel/pinion & zero sphere/cone pole false positives [value=100]',
    () => {
      const wheel = buildWatchGear3D(kernel, {
        mode: 'epicycloid',
        role: 'wheel',
        moduleMm: 0.05,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: 0.2,
        boreDiameterMm: 0.5,
        spokes: {
          count: 5,
          spokeWidthMm: 0.16,
          hubDiameterMm: 0.8,
          rimWidthMm: 0.24,
        },
      });
      const pinion = buildWatchGear3D(kernel, {
        mode: 'epicycloid',
        role: 'pinion',
        moduleMm: 0.05,
        teeth: 10,
        matingTeeth: 60,
        thicknessMm: 0.2,
        boreDiameterMm: 0.14,
      });

      let sphereId: ShapeId | null = null;
      let coneId: ShapeId | null = null;
      try {
        // 1. 60T wheel: exact 120 sub-0.020 mm tip edges (60 top + 60 bottom), yet X-13 horology PDQ PASS!
        const wheelReport = analyzeVda4955SubThresholdFeatures(kernel, wheel.shapeId);
        expect(wheelReport.standard).toBe('VDA_4955');
        expect(wheelReport.thresholdMm).toBe(VDA_4955_DEFAULT_THRESHOLD_MM);
        expect(wheelReport.areaThresholdMm2).toBeCloseTo(4e-4, 12);
        expect(wheelReport.hasWarnings).toBe(true);
        expect(wheelReport.subThresholdEdgeCount).toBe(120);
        expect(wheelReport.subThresholdFaceCount).toBe(0);
        expect(wheelReport.minEdgeLengthMm).toBeGreaterThan(0.01);
        expect(wheelReport.minEdgeLengthMm).toBeLessThan(0.02);
        expect(wheelReport.advisoryMessage).toContain('0.001 mm');

        const wheelPdq = checkShapePdq(kernel, wheel.shapeId, 'horology');
        expect(wheelPdq.ok).toBe(true);
        expect(wheelPdq.violationCount).toBe(0);

        // 2. 10T pinion: all tip/flank/root edges > 0.020 mm -> 0 warnings
        const pinionReport = analyzeVda4955SubThresholdFeatures(kernel, pinion.shapeId);
        expect(pinionReport.hasWarnings).toBe(false);
        expect(pinionReport.subThresholdEdgeCount).toBe(0);
        expect(pinionReport.subThresholdFaceCount).toBe(0);
        expect(pinionReport.minEdgeLengthMm).toBeGreaterThan(0.02);

        const pinionPdq = checkShapePdq(kernel, pinion.shapeId, 'horology');
        expect(pinionPdq.ok).toBe(true);

        // 3. Analytical sphere & pointed cone controls: 0 false positives on degenerate UV pole/apex edges
        sphereId = kernel.createSphere({ radius: 5.0 });
        coneId = kernel.createCone({ bottomRadius: 4.0, topRadius: 0, height: 8.0 });

        const sphereReport = analyzeVda4955SubThresholdFeatures(kernel, sphereId);
        expect(sphereReport.hasWarnings).toBe(false);
        expect(sphereReport.subThresholdEdgeCount).toBe(0);
        expect(sphereReport.subThresholdFaceCount).toBe(0);

        const coneReport = analyzeVda4955SubThresholdFeatures(kernel, coneId);
        expect(coneReport.hasWarnings).toBe(false);
        expect(coneReport.subThresholdEdgeCount).toBe(0);
        expect(coneReport.subThresholdFaceCount).toBe(0);

        // Invalid threshold rejected with HorologyMathError
        expect(() => analyzeVda4955SubThresholdFeatures(kernel, wheel.shapeId, 0)).toThrow(
          HorologyMathError,
        );
      } finally {
        if (coneId !== null) {
          kernel.releaseShape(coneId);
        }
        if (sphereId !== null) {
          kernel.releaseShape(sphereId);
        }
        kernel.releaseShape(pinion.shapeId);
        kernel.releaseShape(wheel.shapeId);
      }

      assertZeroLeaks(kernel);
    },
    30_000,
  );
});
