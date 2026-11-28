import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel } from '@sjcad/kernel';
import { HorologyMathError } from '../src/iso-286.js';
import {
  analyzeChronometerDetentEscapement,
  analyzeCoAxialEscapement,
  analyzeSwissLeverEscapement,
  buildChronometerDetentEscapement3D,
  buildCoAxialEscapement3D,
  buildSwissLeverEscapement3D,
  verifySwissLeverBankingLimits,
  verifySwissLeverBankingPinClearance,
} from '../src/kinematics/escapements.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('M6.3 Mechanical Escapement Architectures & 3D B-Rep Builders (Swiss Lever, Co-Axial, Detent)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it(
    'builds valid 3D Swiss lever escapement, verifies exact center distance/draw/limits & 36-step banking clearance + seeded clash (P-13 = 0)',
    () => {
      const analysis = analyzeSwissLeverEscapement();
      expect(analysis.kind).toBe('swiss-lever');
      expect(analysis.teeth).toBe(15);
      expect(analysis.palletSpanAngleDeg).toBeCloseTo(60, 12);
      // Exact tangent-circle center distance: d_ep = R_tip / cos(Phi_span / 2) = 3.20 / cos(30°)
      expect(analysis.centerDistanceEscapeToPalletMm).toBeCloseTo(
        3.2 / Math.cos((30 * Math.PI) / 180),
        12,
      );
      // Exact half-beat partition: theta_impulse_wheel + theta_drop = pi / Z_e = 12°
      expect(analysis.halfBeatEscapeAdvanceDeg).toBeCloseTo(12, 12);
      expect(analysis.escapeImpulseAngleDeg + analysis.dropAngleDeg).toBeCloseTo(
        analysis.halfBeatEscapeAdvanceDeg,
        12,
      );
      // Exact total lift decomposition: 2 * (lock + halfImpulse) = palletLift
      expect(
        2 * (analysis.lockAngleDeg + analysis.palletHalfImpulseAngleDeg),
      ).toBeCloseTo(analysis.totalPalletLiftAngleDeg, 12);
      // Positive draw on both entry & exit stones (> atan(mu))
      expect(analysis.hasPositiveDrawOnBothStones).toBe(true);
      expect(analysis.entryDrawMarginDeg).toBeGreaterThan(0);
      expect(analysis.exitDrawMarginDeg).toBeGreaterThan(0);

      // Angular limits mate clamping [-palletLift/2, +palletLift/2] via solveAssemblyMatesV2
      const limitCheck = verifySwissLeverBankingLimits();
      expect(limitCheck.passed).toBe(true);
      expect(limitCheck.maxLinearResidualMm).toBeLessThanOrEqual(1e-6);
      expect(limitCheck.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);

      // 3D B-Rep build + 36-step direct Common(fuzzy=0) banking-pin sweep (0 overlap clean + positive clash seeded)
      const built = buildSwissLeverEscapement3D(kernel);
      try {
        expect(built.allValid).toBe(true);
        expect(built.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(built.escapeWheel.volumeMm3).toBeGreaterThan(0);
        expect(built.palletFork.volumeMm3).toBeGreaterThan(0);
        expect(built.doubleRoller.volumeMm3).toBeGreaterThan(0);

        // Verify true tangent-circle pallet geometry clears escape wheel at rest (0.000000 mm³ overlap)
        const dEp = built.analysis.centerDistanceEscapeToPalletMm;
        const dPb = built.analysis.centerDistancePalletToBalanceMm;
        const locEsc = kernel.locateShape(built.escapeWheel.shapeId, [
          1, 0, 0, -dEp, 0, 1, 0, 0, 0, 0, 1, 0,
        ]);
        const locRoller = kernel.locateShape(built.doubleRoller.shapeId, [
          1, 0, 0, dPb, 0, 1, 0, 0, 0, 0, 1, 0,
        ]);
        try {
          const escPalletOv = kernel.measureOverlapVolume(locEsc, built.palletFork.shapeId, 1e-9);
          expect(escPalletOv.hasOverlap).toBe(false);
          expect(escPalletOv.volumeMm3).toBe(0);
          const palletRollerOv = kernel.measureOverlapVolume(
            built.palletFork.shapeId,
            locRoller,
            1e-9,
          );
          expect(palletRollerOv.hasOverlap).toBe(false);
          expect(palletRollerOv.volumeMm3).toBe(0);
        } finally {
          kernel.releaseShape(locRoller);
          kernel.releaseShape(locEsc);
        }

        const cleanSweep = verifySwissLeverBankingPinClearance(kernel, built, { steps: 36 });
        expect(cleanSweep.passed).toBe(true);
        expect(cleanSweep.clashStepCount).toBe(0);
        expect(cleanSweep.maxOverlapVolumeMm3).toBe(0);

        // Seeded inward banking-pin intrusion MUST trigger positive volumetric clash detection
        const seededClash = verifySwissLeverBankingPinClearance(kernel, built, {
          steps: 12,
          inwardPinOffsetMm: 0.25,
        });
        expect(seededClash.passed).toBe(false);
        expect(seededClash.clashStepCount).toBeGreaterThan(0);
        expect(seededClash.maxOverlapVolumeMm3).toBeGreaterThan(1e-6);
      } finally {
        built.releaseAll();
      }
      assertZeroLeaks(kernel);
    },
    30_000,
  );

  it(
    'builds valid 3D dual-level Co-Axial escapement and verifies asymmetric direct-radial vs indirect-tangential channels (P-13 = 0)',
    () => {
      const analysis = analyzeCoAxialEscapement();
      expect(analysis.kind).toBe('co-axial');
      expect(analysis.teeth).toBe(8);
      expect(analysis.halfCycleAdvanceDeg).toBeCloseTo(22.5, 12);
      expect(analysis.impulseWheelDeg + analysis.dropAngleDeg).toBeCloseTo(22.5, 12);
      expect(analysis.clockwiseChannel.impulseMode).toBe('direct-radial');
      expect(analysis.counterClockwiseChannel.impulseMode).toBe('indirect-tangential');
      expect(analysis.asymmetricChannelsVerified).toBe(true);
      expect(analysis.hasPositiveDrawOnBothLockStones).toBe(true);

      const built = buildCoAxialEscapement3D(kernel);
      try {
        expect(built.allValid).toBe(true);
        expect(built.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(built.dualLevelEscapeWheel.volumeMm3).toBeGreaterThan(0);
        expect(built.threeStoneLever.volumeMm3).toBeGreaterThan(0);
        expect(built.balanceRoller.volumeMm3).toBeGreaterThan(0);
      } finally {
        built.releaseAll();
      }
      assertZeroLeaks(kernel);
    },
    30_000,
  );

  it(
    'builds valid 3D Chronometer Detent escapement and verifies 24° single-beat unlock + idle passing-spring deflection (P-13 = 0)',
    () => {
      const analysis = analyzeChronometerDetentEscapement();
      expect(analysis.kind).toBe('chronometer-detent');
      expect(analysis.teeth).toBe(15);
      expect(analysis.singleBeatAdvanceDeg).toBeCloseTo(24, 12);
      expect(
        analysis.unlockAngleDeg + analysis.directImpulseAngleDeg + analysis.dropAngleDeg,
      ).toBeCloseTo(24, 12);
      expect(analysis.hasPositiveDetentDraw).toBe(true);
      expect(analysis.activeSwingUnlocked).toBe(true);
      expect(analysis.returnSwingUnlocked).toBe(false);
      expect(analysis.returnSwingImpulseDeg).toBe(0);
      expect(analysis.passingSpringDeflectionDeg).toBeGreaterThan(0);
      expect(analysis.passingSpringThicknessMm).toBeCloseTo(0.03, 12);

      const built = buildChronometerDetentEscapement3D(kernel);
      try {
        expect(built.allValid).toBe(true);
        expect(built.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(built.escapeWheel.volumeMm3).toBeGreaterThan(0);
        expect(built.detentArm.volumeMm3).toBeGreaterThan(0);
        expect(built.impulseRoller.volumeMm3).toBeGreaterThan(0);
        expect(built.dischargingRoller.volumeMm3).toBeGreaterThan(0);
      } finally {
        built.releaseAll();
      }
      assertZeroLeaks(kernel);
    },
    30_000,
  );

  it('rejects negative/zero draw angles across all 3 escapement architectures with HorologyMathError', () => {
    expect(() => analyzeSwissLeverEscapement({ entryDrawAngleDeg: 0 })).toThrowError(
      HorologyMathError,
    );
    expect(() => analyzeSwissLeverEscapement({ exitDrawAngleDeg: -5 })).toThrowError(
      HorologyMathError,
    );
    expect(() => analyzeCoAxialEscapement({ entryDrawAngleDeg: -1 })).toThrowError(
      HorologyMathError,
    );
    expect(() => analyzeChronometerDetentEscapement({ detentDrawAngleDeg: 0 })).toThrowError(
      HorologyMathError,
    );

    // Positive draw angle below atan(mu) (~6.84° for mu = 0.12) must flag hasPositiveDraw === false
    const lowDraw = analyzeSwissLeverEscapement({ entryDrawAngleDeg: 3.0, exitDrawAngleDeg: 3.0 });
    expect(lowDraw.hasPositiveDrawOnBothStones).toBe(false);
    expect(lowDraw.entryDrawMarginDeg).toBeLessThan(0);
  });
});
