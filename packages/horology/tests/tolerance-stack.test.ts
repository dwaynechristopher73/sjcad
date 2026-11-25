import { describe, expect, it } from 'vitest';
import { analyzeToleranceStack, HorologyMathError } from '../src/index.js';

describe('@sjcad/horology tolerance stack-up analyzer (H-04)', () => {
  it('H-04 5-contributor watch arbor endshake stack matches closed-form WC, RSS, Modified RSS, Cp/Cpk <= 1e-9', () => {
    // Watch arbor axial endshake chain:
    // G = +mainplateSeatDepth + bridgeStandHeight - arborShoulderLength - lowerJewelOffset - upperJewelOffset
    const contributors = [
      { id: 'plate-depth', nominalMm: 2.0, upperTolMm: 0.006, lowerTolMm: -0.004, direction: 1 as const },
      { id: 'bridge-stand', nominalMm: 1.5, upperTolMm: 0.005, lowerTolMm: -0.005, direction: 1 as const },
      { id: 'arbor-length', nominalMm: 3.0, upperTolMm: 0.004, lowerTolMm: -0.006, direction: -1 as const },
      { id: 'lower-jewel', nominalMm: 0.24, upperTolMm: 0.003, lowerTolMm: -0.003, direction: -1 as const },
      { id: 'upper-jewel', nominalMm: 0.24, upperTolMm: 0.003, lowerTolMm: -0.003, direction: -1 as const },
    ];

    const lslMm = 0.005;
    const uslMm = 0.04;
    const result = analyzeToleranceStack({
      contributors,
      kFactor: 1.5,
      lslMm,
      uslMm,
    });

    // Closed-form analytical reference:
    // nominal = 2.0 + 1.5 - 3.0 - 0.24 - 0.24 = 0.020 mm
    // midpoint shifts: +0.001, 0, -(-0.001)=+0.001, 0, 0 -> mean = 0.022 mm
    const expectedNominal = 0.02;
    const expectedMean = 0.022;
    // half-bands: 0.005, 0.005, 0.005, 0.003, 0.003 -> WC half-band = 0.021 mm
    const expectedWcHalf = 0.021;
    // sigma_i = halfBand_i / 3 -> sigma_G = sqrt(3*(0.005/3)^2 + 2*(0.003/3)^2)
    const expectedSigma = Math.sqrt(3 * (0.005 / 3) ** 2 + 2 * (0.003 / 3) ** 2);
    const expectedRssHalf = 3 * expectedSigma;
    const expectedModRssHalf = 1.5 * expectedRssHalf;
    const expectedCp = (uslMm - lslMm) / (6 * expectedSigma);
    const expectedCpu = (uslMm - expectedMean) / (3 * expectedSigma);
    const expectedCpl = (expectedMean - lslMm) / (3 * expectedSigma);
    const expectedCpk = Math.min(expectedCpu, expectedCpl);

    expect(Math.abs(result.nominalMm - expectedNominal)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(result.meanMm - expectedMean)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(result.worstCase.symmetricHalfBandMm - expectedWcHalf)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(result.worstCase.minMm - (expectedMean - expectedWcHalf))).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(result.worstCase.maxMm - (expectedMean + expectedWcHalf))).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(result.rss.sigmaMm - expectedSigma)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(result.rss.halfBandMm - expectedRssHalf)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(result.modifiedRss.halfBandMm - expectedModRssHalf)).toBeLessThanOrEqual(1e-9);

    expect(result.capability).toBeDefined();
    expect(Math.abs(result.capability!.cp - expectedCp)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(result.capability!.cpu - expectedCpu)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(result.capability!.cpl - expectedCpl)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(result.capability!.cpk - expectedCpk)).toBeLessThanOrEqual(1e-9);
    expect(result.capability!.withinSpecWorstCase).toBe(false);
    expect(result.capability!.withinSpecRss).toBe(true);

    // Variance contributions sum to exactly 100%.
    const pctSum = Object.values(result.varianceContributionsPct).reduce((a, b) => a + b, 0);
    expect(Math.abs(pctSum - 100)).toBeLessThanOrEqual(1e-9);
  });

  it('H-04 handles uniform distributions, custom processSigma, and zero-tolerance stacks without NaN', () => {
    const res = analyzeToleranceStack({
      contributors: [
        {
          id: 'u1',
          nominalMm: 10,
          upperTolMm: 0.03,
          lowerTolMm: -0.03,
          direction: 1,
          distribution: 'uniform',
        },
        {
          id: 'n1',
          nominalMm: 9.9,
          upperTolMm: 0.02,
          lowerTolMm: -0.02,
          direction: -1,
          processSigma: 4.0,
        },
      ],
      lslMm: 0.01,
      uslMm: 0.2,
    });

    const expectedSigma = Math.hypot(0.03 / Math.sqrt(3), 0.02 / 4.0);
    expect(Math.abs(res.rss.sigmaMm - expectedSigma)).toBeLessThanOrEqual(1e-9);
    expect(res.capability!.cp).toBeGreaterThan(0);

    // Exact zero-tolerance stack should not produce NaN.
    const zeroTol = analyzeToleranceStack({
      contributors: [
        { id: 'exact', nominalMm: 1.0, upperTolMm: 0, lowerTolMm: 0, direction: 1 },
      ],
      lslMm: 0.5,
      uslMm: 1.5,
    });
    expect(Number.isNaN(zeroTol.capability!.cp)).toBe(false);
    expect(zeroTol.capability!.cp).toBe(Number.POSITIVE_INFINITY);
    expect(zeroTol.varianceContributionsPct['exact']).toBe(0);
  });

  it('rejects empty stacks, inverted tolerances, duplicate IDs, and invalid LSL/USL', () => {
    expect(() => analyzeToleranceStack({ contributors: [] })).toThrow(HorologyMathError);
    expect(() =>
      analyzeToleranceStack({
        contributors: [
          { id: 'bad', nominalMm: 1, upperTolMm: -0.01, lowerTolMm: 0.01, direction: 1 },
        ],
      }),
    ).toThrow(HorologyMathError);
    expect(() =>
      analyzeToleranceStack({
        contributors: [
          { id: 'dup', nominalMm: 1, upperTolMm: 0.01, lowerTolMm: -0.01, direction: 1 },
          { id: 'dup', nominalMm: 1, upperTolMm: 0.01, lowerTolMm: -0.01, direction: -1 },
        ],
      }),
    ).toThrow(HorologyMathError);
    expect(() =>
      analyzeToleranceStack({
        contributors: [
          { id: 'a', nominalMm: 1, upperTolMm: 0.01, lowerTolMm: -0.01, direction: 1 },
        ],
        lslMm: 1.5,
        uslMm: 0.5,
      }),
    ).toThrow(HorologyMathError);
  });
});
