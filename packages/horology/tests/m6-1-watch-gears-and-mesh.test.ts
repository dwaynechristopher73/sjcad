import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  checkShapePdq,
  createOcctWasmKernel,
  type BRepKernel,
  type ShapeId,
} from '@sjcad/kernel';
import { HorologyMathError } from '../src/iso-286.js';
import {
  analyzeWatchGearPairDepthing,
  computeWatchPinionMeshingPhaseRad,
  getWatchGearProfileTable,
  listWatchGearProfileTables,
  NIHS_20_02_CLASSICAL_REFERENCE,
  registerWatchGearProfileTable,
  unregisterWatchGearProfileTable,
  type WatchGearProfileTable,
  type WatchGearToothFactors,
} from '../src/gears/watch-gear-profiles.js';
import {
  buildWatchGear3D,
  verifyWatchGearPairMeshCycle,
} from '../src/gears/watch-gear-builder.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

/** Synthetic test-only injected table exercising runtime NIHSG_20_30 / AFNOR_NF_S80_525 dispatch (zero licensed table values). */
function createSyntheticInjectedTable(
  id: 'NIHSG_20_30' | 'AFNOR_NF_S80_525',
  wheelAddendum: number,
  pinionAddendum: number,
  ogiveRadiusFactor: number,
): WatchGearProfileTable {
  return {
    id,
    label: `Synthetic Test Table (${id})`,
    provenance: 'owner-licensed-table',
    normativeCitation: `Synthetic runtime injection test fixture for ${id} (not a licensed standard extract).`,
    normativelyVerified: true,
    resolveFactors(role, _teeth, _matingTeeth): WatchGearToothFactors {
      if (role === 'wheel') {
        return {
          addendumFactor: wheelAddendum,
          dedendumFactor: pinionAddendum + 0.35,
          toothThicknessPitchRatio: 0.45,
          ogiveRadiusFactor,
        };
      }
      return {
        addendumFactor: pinionAddendum,
        dedendumFactor: wheelAddendum + 0.25,
        toothThicknessPitchRatio: 0.35,
        ogiveRadiusFactor,
        pinionOgiveStyle: 'one_third_ogive',
      };
    },
  };
}

describe('M6.1 Watch Gears & Mesh Cycle (H-02 pluggable tables & H-03 m = 0.05 mm pair)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it(
    'H-02: pluggable WatchGearProfileTable coverage (classical-reference + injected NIHSG_20_30/AFNOR_NF_S80_525, epicycloid & ogival) [value=100]',
    () => {
      // 1. Built-in classical reference provenance & honesty tags
      expect(NIHS_20_02_CLASSICAL_REFERENCE.provenance).toBe('classical-reference');
      expect(NIHS_20_02_CLASSICAL_REFERENCE.normativelyVerified).toBe(false);
      expect(listWatchGearProfileTables().map((t) => t.id)).toContain('NIHS_20_02_CLASSICAL_REFERENCE');

      // 2. Runtime registration for NIHSG_20_30 and AFNOR_NF_S80_525
      const mockNihsg = createSyntheticInjectedTable('NIHSG_20_30', 1.35, 0.68, 2.2);
      const mockAfnor = createSyntheticInjectedTable('AFNOR_NF_S80_525', 1.3, 0.65, 2.0);
      registerWatchGearProfileTable(mockNihsg);
      registerWatchGearProfileTable(mockAfnor);

      try {
        expect(getWatchGearProfileTable('NIHSG_20_30').normativelyVerified).toBe(true);
        expect(getWatchGearProfileTable('AFNOR_NF_S80_525').provenance).toBe('owner-licensed-table');

        // 3. Matrix across Z_p in {6, 8, 10, 12} and Z_w in {30, 60, 80} in both epicycloid & ogival modes
        const pinionCounts = [6, 8, 10, 12];
        const wheelCounts = [30, 60, 80];

        for (const zp of pinionCounts) {
          for (const mode of ['epicycloid', 'ogival'] as const) {
            const pRes = buildWatchGear3D(kernel, {
              profileTableId: 'NIHS_20_02_CLASSICAL_REFERENCE',
              mode,
              role: 'pinion',
              moduleMm: 0.1,
              teeth: zp,
              matingTeeth: 60,
              thicknessMm: 0.3,
              boreDiameterMm: zp <= 6 ? 0.12 : 0.2,
            });
            try {
              expect(pRes.isValid).toBe(true);
              expect(pRes.maxToleranceMm).toBeLessThanOrEqual(1e-4);
              expect(pRes.provenance).toBe('classical-reference');
              expect(pRes.normativelyVerified).toBe(false);
              expect(pRes.volumeMm3).toBeGreaterThan(0);
            } finally {
              kernel.releaseShape(pRes.shapeId);
            }
          }
        }

        for (const zw of wheelCounts) {
          for (const mode of ['epicycloid', 'ogival'] as const) {
            const wRes = buildWatchGear3D(kernel, {
              profileTableId: 'NIHS_20_02_CLASSICAL_REFERENCE',
              mode,
              role: 'wheel',
              moduleMm: 0.1,
              teeth: zw,
              matingTeeth: 10,
              thicknessMm: 0.25,
              boreDiameterMm: 0.5,
            });
            try {
              expect(wRes.isValid).toBe(true);
              expect(wRes.maxToleranceMm).toBeLessThanOrEqual(1e-4);
              expect(wRes.volumeMm3).toBeGreaterThan(0);
            } finally {
              kernel.releaseShape(wRes.shapeId);
            }
          }
        }

        // 4. Verify injected NIHSG_20_30 and AFNOR_NF_S80_525 dispatch in both modes + depthing
        for (const tableId of ['NIHSG_20_30', 'AFNOR_NF_S80_525'] as const) {
          const depthing = analyzeWatchGearPairDepthing({
            profileTableId: tableId,
            moduleMm: 0.08,
            wheelTeeth: 48,
            pinionTeeth: 8,
          });
          expect(depthing.provenance).toBe('owner-licensed-table');
          expect(depthing.normativelyVerified).toBe(true);
          expect(depthing.nominalCenterDistanceMm).toBeCloseTo(0.5 * 0.08 * 56, 12);
          expect(depthing.meshingPinionPhaseRad).toBeCloseTo(Math.PI / 8, 12);
          expect(depthing.radialClearanceWheelTipToPinionRootMm).toBeGreaterThan(0);
          expect(depthing.radialClearancePinionTipToWheelRootMm).toBeGreaterThan(0);

          const gear = buildWatchGear3D(kernel, {
            profileTableId: tableId,
            mode: 'ogival',
            role: 'wheel',
            moduleMm: 0.08,
            teeth: 48,
            matingTeeth: 8,
            thicknessMm: 0.2,
          });
          try {
            expect(gear.isValid).toBe(true);
            expect(gear.profileTableId).toBe(tableId);
            expect(gear.normativelyVerified).toBe(true);
          } finally {
            kernel.releaseShape(gear.shapeId);
          }
        }

        // 5. Pointed-tip guard (< 1e-3 mm tip chord collapses cleanly to shared apex with 0 TINY_EDGE!)
        const pointed = buildWatchGear3D(kernel, {
          profileTableId: 'NIHS_20_02_CLASSICAL_REFERENCE',
          mode: 'ogival',
          role: 'wheel',
          moduleMm: 0.05,
          teeth: 60,
          matingTeeth: 10,
          thicknessMm: 0.2,
          factorOverrides: {
            addendumFactor: 1.9, // forces epicycloid / ogive to meet at sharp apex
          },
        });
        try {
          expect(pointed.isValid).toBe(true);
          expect(pointed.pointedTip).toBe(true);
          expect(pointed.tipLandWidthMm).toBe(0);
          const pdq = checkShapePdq(kernel, pointed.shapeId, 'horology');
          expect(pdq.ok).toBe(true);
          expect(pdq.violations.filter((v) => v.code === 'TINY_EDGE')).toHaveLength(0);
        } finally {
          kernel.releaseShape(pointed.shapeId);
        }

        // 6. Odd vs even meshing phase formula verification
        expect(computeWatchPinionMeshingPhaseRad(10)).toBeCloseTo(Math.PI / 10, 12);
        expect(computeWatchPinionMeshingPhaseRad(7)).toBe(0);
      } finally {
        unregisterWatchGearProfileTable('NIHSG_20_30');
        unregisterWatchGearProfileTable('AFNOR_NF_S80_525');
      }

      // 7. Unknown profileTableId and oversized spoke/bore guards throw HorologyMathError with 0 leaks
      expect(() => getWatchGearProfileTable('CUSTOM_MISSING' as 'CUSTOM_TEST')).toThrow(
        HorologyMathError,
      );
      expect(() =>
        buildWatchGear3D(kernel, {
          profileTableId: 'CUSTOM_MISSING' as 'CUSTOM_TEST',
          mode: 'epicycloid',
          role: 'wheel',
          moduleMm: 0.05,
          teeth: 60,
          matingTeeth: 10,
          thicknessMm: 0.2,
        }),
      ).toThrow(HorologyMathError);
      expect(() =>
        buildWatchGear3D(kernel, {
          mode: 'epicycloid',
          role: 'wheel',
          moduleMm: 0.05,
          teeth: 60,
          matingTeeth: 10,
          thicknessMm: 0.2,
          boreDiameterMm: 0.8,
          spokes: { count: 5, spokeWidthMm: 0.2, hubDiameterMm: 0.7, rimWidthMm: 0.2 },
        }),
      ).toThrow(HorologyMathError);

      assertZeroLeaks(kernel);
    },
    30_000,
  );

  it(
    'H-03: m = 0.05 mm watch gear pair (60T spoked wheel x 10T pinion) 12-step direct Common(fuzzy=0) mesh cycle & seeded clash',
    () => {
      const depthing = analyzeWatchGearPairDepthing({
        moduleMm: 0.05,
        wheelTeeth: 60,
        pinionTeeth: 10,
      });
      expect(depthing.nominalCenterDistanceMm).toBeCloseTo(1.75, 12);
      expect(depthing.radialClearanceWheelTipToPinionRootMm).toBeCloseTo(0.0125, 10);

      for (const mode of ['epicycloid', 'ogival'] as const) {
        const wheel = buildWatchGear3D(kernel, {
          mode,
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
          mode,
          role: 'pinion',
          moduleMm: 0.05,
          teeth: 10,
          matingTeeth: 60,
          thicknessMm: 0.2,
          boreDiameterMm: 0.14,
        });

        try {
          expect(wheel.isValid).toBe(true);
          expect(pinion.isValid).toBe(true);
          expect(wheel.maxToleranceMm).toBeLessThanOrEqual(1e-4);
          expect(pinion.maxToleranceMm).toBeLessThanOrEqual(1e-4);

          // 12-step clean rotational mesh cycle using direct measureOverlapVolume (Common(fuzzy=0))
          const cleanSweep = verifyWatchGearPairMeshCycle(kernel, wheel.shapeId, pinion.shapeId, {
            wheelTeeth: 60,
            pinionTeeth: 10,
            centerDistanceMm: depthing.operatingCenterDistanceMm,
            steps: 12,
            pinionInitialPhaseRad: depthing.meshingPinionPhaseRad,
          });
          expect(cleanSweep.passed).toBe(true);
          expect(cleanSweep.interferenceStepCount).toBe(0);
          expect(cleanSweep.maxOverlapVolumeMm3).toBe(0);

          // Seeded 0.05 mm tighter center-distance clash must be detected with > 1e-4 mm^3 overlap
          const clashSweep = verifyWatchGearPairMeshCycle(kernel, wheel.shapeId, pinion.shapeId, {
            wheelTeeth: 60,
            pinionTeeth: 10,
            centerDistanceMm: depthing.operatingCenterDistanceMm - 0.05,
            steps: 4,
            pinionInitialPhaseRad: depthing.meshingPinionPhaseRad,
          });
          expect(clashSweep.passed).toBe(false);
          expect(clashSweep.interferenceStepCount).toBeGreaterThan(0);
          expect(clashSweep.maxOverlapVolumeMm3).toBeGreaterThan(1e-4);
        } finally {
          kernel.releaseShape(pinion.shapeId);
          kernel.releaseShape(wheel.shapeId);
        }
      }

      assertZeroLeaks(kernel);
    },
    45_000,
  );

  it(
    'H-03: m = 0.05 mm watch gear pair STEP AP242 round-trip volume delta <= 1e-5 mm^3 & K-08 determinism [value=1e-9]',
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

      let reimportedWheel: ShapeId | null = null;
      let reimportedPinion: ShapeId | null = null;
      try {
        const wheelStep1 = kernel.exportStep(wheel.shapeId, { schema: 'AP242' });
        const wheelStep2 = kernel.exportStep(wheel.shapeId, { schema: 'AP242' });
        const pinionStep = kernel.exportStep(pinion.shapeId, { schema: 'AP242' });

        // K-08 deterministic canonical STEP output
        expect(wheelStep1).toBe(wheelStep2);
        expect(wheelStep1).toContain('ISO-10303-21');

        reimportedWheel = kernel.importStep(wheelStep1);
        reimportedPinion = kernel.importStep(pinionStep);

        expect(kernel.isValidShape(reimportedWheel)).toBe(true);
        expect(kernel.isValidShape(reimportedPinion)).toBe(true);

        const wheelVolDelta = Math.abs(kernel.getVolume(reimportedWheel) - wheel.volumeMm3);
        const pinionVolDelta = Math.abs(kernel.getVolume(reimportedPinion) - pinion.volumeMm3);
        const maxVolDeltaMm3 = Math.max(wheelVolDelta, pinionVolDelta);

        expect(maxVolDeltaMm3).toBeLessThanOrEqual(1e-5);
        expect(maxVolDeltaMm3).toBeLessThanOrEqual(1e-9);
      } finally {
        if (reimportedPinion !== null) {
          kernel.releaseShape(reimportedPinion);
        }
        if (reimportedWheel !== null) {
          kernel.releaseShape(reimportedWheel);
        }
        kernel.releaseShape(pinion.shapeId);
        kernel.releaseShape(wheel.shapeId);
      }

      assertZeroLeaks(kernel);
    },
    45_000,
  );
});
