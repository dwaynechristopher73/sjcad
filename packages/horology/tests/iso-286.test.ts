import { describe, expect, it } from 'vitest';
import {
  computeFrictionJewelPressFit,
  DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM,
  evaluateIso286Fit,
  getIso286DiameterStep,
  getIso286StandardToleranceUm,
  getIso286ZoneLimits,
  HorologyMathError,
} from '../src/index.js';

describe('@sjcad/horology ISO 286 limits & fits (H-05)', () => {
  it('H-05 ISO 286 normative H7/g6, H7/f7, and H7/p6 exact table match across 1–500 mm', () => {
    // Representative diameter inside every one of the 13 ISO 286-1 steps [1..500 mm].
    const table: readonly {
      readonly d: number;
      readonly H7: readonly [es: number, ei: number];
      readonly g6: readonly [es: number, ei: number];
      readonly f7: readonly [es: number, ei: number];
      readonly p6: readonly [es: number, ei: number];
    }[] = [
      { d: 2, H7: [10, 0], g6: [-2, -8], f7: [-6, -16], p6: [12, 6] },
      { d: 5, H7: [12, 0], g6: [-4, -12], f7: [-10, -22], p6: [20, 12] },
      { d: 10, H7: [15, 0], g6: [-5, -14], f7: [-13, -28], p6: [24, 15] },
      { d: 16, H7: [18, 0], g6: [-6, -17], f7: [-16, -34], p6: [29, 18] },
      { d: 25, H7: [21, 0], g6: [-7, -20], f7: [-20, -41], p6: [35, 22] },
      { d: 40, H7: [25, 0], g6: [-9, -25], f7: [-25, -50], p6: [42, 26] },
      { d: 60, H7: [30, 0], g6: [-10, -29], f7: [-30, -60], p6: [51, 32] },
      { d: 100, H7: [35, 0], g6: [-12, -34], f7: [-36, -71], p6: [59, 37] },
      { d: 150, H7: [40, 0], g6: [-14, -39], f7: [-43, -83], p6: [68, 43] },
      { d: 200, H7: [46, 0], g6: [-15, -44], f7: [-50, -96], p6: [79, 50] },
      { d: 280, H7: [52, 0], g6: [-17, -49], f7: [-56, -108], p6: [88, 56] },
      { d: 350, H7: [57, 0], g6: [-18, -54], f7: [-62, -119], p6: [98, 62] },
      { d: 500, H7: [63, 0], g6: [-20, -60], f7: [-68, -131], p6: [108, 68] },
    ];

    for (const row of table) {
      const fitG6 = evaluateIso286Fit(row.d, 'H7', 'g6');
      expect([fitG6.hole.upperDeviationUm, fitG6.hole.lowerDeviationUm]).toEqual(row.H7);
      expect([fitG6.shaft.upperDeviationUm, fitG6.shaft.lowerDeviationUm]).toEqual(row.g6);
      expect(fitG6.classification).toBe('clearance');
      expect(fitG6.minClearanceUm).toBe(row.H7[1] - row.g6[0]);
      expect(fitG6.maxClearanceUm).toBe(row.H7[0] - row.g6[1]);
      expect(fitG6.maxInterferenceUm).toBe(0);

      const fitF7 = evaluateIso286Fit(row.d, 'H7', 'f7');
      expect([fitF7.shaft.upperDeviationUm, fitF7.shaft.lowerDeviationUm]).toEqual(row.f7);
      expect(fitF7.classification).toBe('clearance');
      expect(fitF7.minClearanceUm).toBe(row.H7[1] - row.f7[0]);
      expect(fitF7.maxClearanceUm).toBe(row.H7[0] - row.f7[1]);

      const fitP6 = evaluateIso286Fit(row.d, 'H7', 'p6');
      expect([fitP6.shaft.upperDeviationUm, fitP6.shaft.lowerDeviationUm]).toEqual(row.p6);
      // For d <= 3 mm, H7 = +10/0 and p6 = +12/+6 -> transition (+4 to -12 µm);
      // for d > 3 mm, H7/p6 is either transition (6-10: +15/0 vs +24/+15 -> minInt 0, interference) or pure interference.
      if (row.d <= 3) {
        expect(fitP6.classification).toBe('transition');
      } else {
        expect(fitP6.classification).toBe('interference');
        expect(fitP6.maxClearanceUm).toBeLessThanOrEqual(0);
      }
      expect(fitP6.maxInterferenceUm).toBe(row.p6[0] - row.H7[1]);
    }
  });

  it('H-05 covers IT5–IT18 decade scaling and H6/H8/h6/js6/k6/m6/n6/s6 classes across sub-steps', () => {
    // Check geometric mean & i = 0.45*cbrt(D) + 0.001*D at Ø40 (30..50 mm).
    const step = getIso286DiameterStep(40);
    const expectedD = Math.sqrt(30 * 50);
    expect(step.geometricMeanMm).toBeCloseTo(expectedD, 12);
    expect(step.standardToleranceFactorUm).toBeCloseTo(
      0.45 * Math.cbrt(expectedD) + 0.001 * expectedD,
      12,
    );

    // Check decade scaling IT12..IT18 = 10 * IT(grade - 5) at Ø25.
    for (let g = 12; g <= 18; g++) {
      expect(getIso286StandardToleranceUm(25, g)).toBe(
        10 * getIso286StandardToleranceUm(25, g - 5),
      );
    }

    // Check transition & interference classes at Ø50 and Ø100.
    expect(evaluateIso286Fit(50, 'H7', 'h6').classification).toBe('clearance');
    expect(evaluateIso286Fit(50, 'H7', 'js6').classification).toBe('transition');
    expect(evaluateIso286Fit(50, 'H7', 'k6').classification).toBe('transition');
    expect(evaluateIso286Fit(50, 'H7', 'm6').classification).toBe('transition');
    expect(evaluateIso286Fit(50, 'H7', 'n6').classification).toBe('transition');
    expect(evaluateIso286Fit(50, 'H7', 's6').classification).toBe('interference');

    // Check s6 sub-steps above 50 mm: (50,65]=+53 vs (65,80]=+59; (400,450]=+232 vs (450,500]=+252.
    expect(getIso286ZoneLimits(60, 's6').lowerDeviationUm).toBe(53);
    expect(getIso286ZoneLimits(75, 's6').lowerDeviationUm).toBe(59);
    expect(getIso286ZoneLimits(420, 's6').lowerDeviationUm).toBe(232);
    expect(getIso286ZoneLimits(480, 's6').lowerDeviationUm).toBe(252);

    // Check H6 and H8 bounds in mm at Ø10.
    const h6 = getIso286ZoneLimits(10, 'H6');
    const h8 = getIso286ZoneLimits(10, 'H8');
    expect(h6.upperDeviationMm).toBeCloseTo(0.009, 12);
    expect(h8.upperDeviationMm).toBeCloseTo(0.022, 12);

    // Check js6 exact half-micron symmetry for odd IT6 at Ø10 (IT6 = 9 -> ±4.5 µm).
    const js6 = getIso286ZoneLimits(10, 'js6');
    expect(js6.upperDeviationUm).toBe(4.5);
    expect(js6.lowerDeviationUm).toBe(-4.5);
  });

  it('computes default horological friction-jewel press-fit (OD - 0.01 mm) flagged as default rule', () => {
    const fit = computeFrictionJewelPressFit(1.2);
    expect(fit.interferenceMm).toBe(DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM);
    expect(fit.holeDiameterMm).toBeCloseTo(1.19, 12);
    expect(fit.interferenceUm).toBeCloseTo(10, 12);
    expect(fit.isDefaultRule).toBe(true);
    expect(fit.note).toContain('OWNER-INPUTS.md');
  });

  it('throws structured HorologyMathError for out-of-range diameters (<= 0 or > 500 mm) and invalid zones', () => {
    for (const badD of [0, -1, -0.001, 500.001, 1000, Number.NaN, Number.POSITIVE_INFINITY]) {
      try {
        evaluateIso286Fit(badD, 'H7', 'g6');
        expect.unreachable(`expected ISO286_DIAMETER_OUT_OF_RANGE for d=${String(badD)}`);
      } catch (err) {
        expect(err).toBeInstanceOf(HorologyMathError);
        expect((err as HorologyMathError).code).toBe('ISO286_DIAMETER_OUT_OF_RANGE');
      }
    }

    expect(() => getIso286StandardToleranceUm(20, 4)).toThrow(HorologyMathError);
    expect(() => getIso286StandardToleranceUm(20, 19)).toThrow(HorologyMathError);
    expect(() => getIso286ZoneLimits(20, 'Z7')).toThrow(HorologyMathError);
    expect(() => evaluateIso286Fit(20, 'g6', 'H7')).toThrow(HorologyMathError);
    expect(() => computeFrictionJewelPressFit(0)).toThrow(HorologyMathError);
  });
});
