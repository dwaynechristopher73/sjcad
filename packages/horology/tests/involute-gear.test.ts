import { describe, expect, it } from 'vitest';
import {
  analyzeInvoluteGearPair,
  computeInvoluteGearGeometry,
  evaluateInvolutePointAtRadius,
  HorologyMathError,
  inverseInvolute,
  involute,
  sampleInvoluteFlank,
} from '../src/index.js';

describe('@sjcad/horology ISO 53 / DIN 867 involute gear math (H-01–H-03 foundation)', () => {
  it('inverts involute(alpha) = tan(alpha) - alpha via Newton-Raphson to <= 1e-12 rad', () => {
    const testAnglesDeg = [0, 5, 14.5, 20, 25, 30, 40, 55, 70];
    for (const deg of testAnglesDeg) {
      const alpha = (deg * Math.PI) / 180;
      const y = involute(alpha);
      const recovered = inverseInvolute(y);
      expect(Math.abs(recovered - alpha)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('H-01 analytic involute flank sampler achieves <= 1e-5 mm deviation at 50 radii across m = 0.05–10 mm', () => {
    const modules = [0.05, 0.1, 0.25, 1.0, 2.5, 5.0, 10.0];
    for (const m of modules) {
      const gear = computeInvoluteGearGeometry({
        moduleMm: m,
        teeth: 24,
        pressureAngleDeg: 20,
        profileShift: 0.15,
      });

      const samples = sampleInvoluteFlank(gear, 50, { spacing: 'uniform-radius' });
      expect(samples).toHaveLength(50);

      for (const s of samples) {
        const [x, y] = s.point;
        const rMeasured = Math.hypot(x, y);
        // Radial accuracy against requested radius:
        expect(Math.abs(rMeasured - s.radiusMm)).toBeLessThanOrEqual(1e-5);
        expect(Math.abs(rMeasured - s.radiusMm)).toBeLessThanOrEqual(1e-12 * Math.max(1, m));

        // Exact involute polar identity: theta(r) = -(psi_b - inv(alpha(r))) for lower flank.
        const alphaR = Math.acos(Math.min(1, gear.baseRadiusMm / s.radiusMm));
        const expectedPolarAngle = involute(alphaR) - gear.baseHalfToothAngleRad;
        const actualPolarAngle = Math.atan2(y, x);
        const arcErrorMm = s.radiusMm * Math.abs(actualPolarAngle - expectedPolarAngle);
        expect(arcErrorMm).toBeLessThanOrEqual(1e-5);
        expect(arcErrorMm).toBeLessThanOrEqual(1e-11 * Math.max(1, m));

        // Unit tangent norm = 1.
        expect(Math.hypot(s.unitTangent[0], s.unitTangent[1])).toBeCloseTo(1.0, 12);
      }

      // Upper flank mirrors lower flank cleanly across +X.
      const upper = evaluateInvolutePointAtRadius(gear, gear.pitchRadiusMm, 'upper');
      const lower = evaluateInvolutePointAtRadius(gear, gear.pitchRadiusMm, 'lower');
      expect(upper.point[0]).toBeCloseTo(lower.point[0], 12);
      expect(upper.point[1]).toBeCloseTo(-lower.point[1], 12);
    }
  });

  it('analyzes ISO 53 profile-shifted pair (R3 G2: m=1, z1=14 x1=+0.3, z2=36 x2=0, alpha=20°)', () => {
    const pair = analyzeInvoluteGearPair(
      { moduleMm: 1.0, teeth: 14, pressureAngleDeg: 20, profileShift: 0.3 },
      { moduleMm: 1.0, teeth: 36, pressureAngleDeg: 20, profileShift: 0.0 },
    );

    const alpha = (20 * Math.PI) / 180;
    const invAlphaW = Math.tan(alpha) - alpha + (2 * 0.3 * Math.tan(alpha)) / 50;
    const expectedAlphaW = inverseInvolute(invAlphaW);
    const expectedAw = 25 * (Math.cos(alpha) / Math.cos(expectedAlphaW));

    expect(pair.nominalCenterDistanceMm).toBeCloseTo(25.0, 12);
    expect(Math.abs(pair.workingPressureAngleRad - expectedAlphaW)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(pair.operatingCenterDistanceMm - expectedAw)).toBeLessThanOrEqual(1e-11);
    expect(pair.transverseContactRatio).toBeGreaterThan(1.2);
    expect(pair.radialClearanceMm).toBeGreaterThan(0.2);
    expect(pair.gear1.hasUndercut).toBe(false);
    expect(pair.gear2.hasUndercut).toBe(false);
    expect(pair.gearRatio).toBeCloseTo(36 / 14, 12);
  });

  it('flags undercut violation structurally for z < z_min with x = 0 and rejects non-positive modules', () => {
    // At alpha = 20°, z_min = 2 / sin^2(20°) ≈ 17.097 -> z = 12 with x = 0 triggers UNDERCUT_VIOLATION.
    const undercutGear = computeInvoluteGearGeometry({
      moduleMm: 0.5,
      teeth: 12,
      pressureAngleDeg: 20,
      profileShift: 0,
    });
    expect(undercutGear.minTeethNoUndercut).toBeCloseTo(2 / Math.sin((20 * Math.PI) / 180) ** 2, 10);
    expect(undercutGear.hasUndercut).toBe(true);
    expect(undercutGear.diagnostics.some((d) => d.code === 'UNDERCUT_VIOLATION')).toBe(true);

    // Non-positive module or invalid teeth throw structured HorologyMathError instead of NaN.
    expect(() =>
      computeInvoluteGearGeometry({ moduleMm: 0, teeth: 20 }),
    ).toThrow(HorologyMathError);
    expect(() =>
      computeInvoluteGearGeometry({ moduleMm: -0.05, teeth: 20 }),
    ).toThrow(HorologyMathError);
    expect(() =>
      computeInvoluteGearGeometry({ moduleMm: Number.NaN, teeth: 20 }),
    ).toThrow(HorologyMathError);
    expect(() =>
      computeInvoluteGearGeometry({ moduleMm: 1.0, teeth: 3 }),
    ).toThrow(HorologyMathError);
    expect(() => inverseInvolute(-0.1)).toThrow(HorologyMathError);
  });
});
