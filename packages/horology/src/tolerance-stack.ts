/**
 * Deterministic 1D Linear Tolerance Stack-Up Analyzer (`H-04`).
 *
 * Computes exact closed-form Worst-Case bounds, pure RSS & Modified RSS
 * (default Bender shift factor `k = 1.5`), variance contribution percentages,
 * and Process Capability indices (`Cp`, `Cpu`, `Cpl`, `Cpk`) against
 * caller-supplied `LSL`/`USL` limits to `< 1e-9` accuracy.
 */

import { HorologyMathError } from './iso-286.js';

export type ToleranceDistribution = 'normal' | 'uniform';

/** Single signed contributor in a 1D linear tolerance stack-up chain. */
export interface ToleranceContributor {
  readonly id: string;
  readonly label?: string;
  readonly nominalMm: number;
  /** Signed upper deviation from nominal in mm (must be `>= lowerTolMm`). */
  readonly upperTolMm: number;
  /** Signed lower deviation from nominal in mm (must be `<= upperTolMm`). */
  readonly lowerTolMm: number;
  /** Loop sign (`+1` increases gap, `-1` closes gap). */
  readonly direction: 1 | -1;
  /** Optional linear sensitivity multiplier (defaults to `1.0`; total sensitivity = `direction * sensitivityMagnitude`). */
  readonly sensitivityMagnitude?: number;
  /** Statistical distribution assumption (default `'normal'`). */
  readonly distribution?: ToleranceDistribution;
  /**
   * Process sigma level spanned by the half-tolerance band for `'normal'` contributors
   * (default `3.0` -> `halfBand = 3 * sigma`). Ignored for `'uniform'` where `sigma = halfBand / sqrt(3)`.
   */
  readonly processSigma?: number;
}

export interface ToleranceStackInput {
  readonly contributors: readonly ToleranceContributor[];
  /** Modified RSS inflation factor (default `1.5` Bender factor; `1.0` = pure RSS). */
  readonly kFactor?: number;
  /** Process sigma multiplier for assembly RSS half-band (default `3.0`). */
  readonly assemblySigmaLevel?: number;
  /** Optional Lower Specification Limit (LSL) in mm for capability evaluation. */
  readonly lslMm?: number;
  /** Optional Upper Specification Limit (USL) in mm for capability evaluation. */
  readonly uslMm?: number;
}

export interface ProcessCapabilityMetrics {
  readonly lslMm: number;
  readonly uslMm: number;
  readonly cp: number;
  readonly cpu: number;
  readonly cpl: number;
  readonly cpk: number;
  readonly withinSpecWorstCase: boolean;
  readonly withinSpecRss: boolean;
  readonly withinSpecModifiedRss: boolean;
}

export interface ToleranceStackAnalysis {
  /** Sum of signed nominal values (`sum(s_i * nominal_i)`). */
  readonly nominalMm: number;
  /** Mean gap including asymmetric tolerance midpoint shifts (`sum(s_i * mean_i)`). */
  readonly meanMm: number;
  readonly worstCase: {
    readonly minMm: number;
    readonly maxMm: number;
    readonly symmetricHalfBandMm: number;
    /** Asymmetric upper deviation relative to nominal (`maxMm - nominalMm`). */
    readonly plusFromNominalMm: number;
    /** Asymmetric lower deviation relative to nominal (`minMm - nominalMm`). */
    readonly minusFromNominalMm: number;
  };
  readonly rss: {
    readonly sigmaMm: number;
    readonly assemblySigmaLevel: number;
    readonly halfBandMm: number;
    readonly minMm: number;
    readonly maxMm: number;
  };
  readonly modifiedRss: {
    readonly kFactor: number;
    readonly halfBandMm: number;
    readonly minMm: number;
    readonly maxMm: number;
  };
  /** Percentage of total variance contributed by each contributor ID (sums to 100 when sigma > 0). */
  readonly varianceContributionsPct: Readonly<Record<string, number>>;
  readonly capability?: ProcessCapabilityMetrics;
}

const SQRT_3 = Math.sqrt(3);

/**
 * Evaluate a deterministic 1D linear tolerance stack-up (`H-04`).
 * Validates all numeric inputs and throws `HorologyMathError` instead of producing `NaN`.
 */
export function analyzeToleranceStack(input: ToleranceStackInput): ToleranceStackAnalysis {
  const { contributors } = input;
  if (contributors.length === 0) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      'Tolerance stack-up requires at least one contributor.',
    );
  }

  const kFactor = input.kFactor ?? 1.5;
  if (!Number.isFinite(kFactor) || kFactor <= 0) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `Modified RSS kFactor must be finite and > 0; received ${String(kFactor)}.`,
    );
  }

  const assemblySigmaLevel = input.assemblySigmaLevel ?? 3.0;
  if (!Number.isFinite(assemblySigmaLevel) || assemblySigmaLevel <= 0) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `assemblySigmaLevel must be finite and > 0; received ${String(assemblySigmaLevel)}.`,
    );
  }

  const seenIds = new Set<string>();
  let nominalMm = 0;
  let meanMm = 0;
  let wcHalfBandMm = 0;
  let totalVarianceMm2 = 0;
  const variances: { readonly id: string; readonly varianceMm2: number }[] = [];

  for (let i = 0; i < contributors.length; i++) {
    const c = contributors[i]!;
    if (!c.id || c.id.trim().length === 0) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `Contributor[${i}] must have a non-empty id.`,
      );
    }
    if (seenIds.has(c.id)) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `Duplicate contributor id "${c.id}" in tolerance stack.`,
      );
    }
    seenIds.add(c.id);

    if (
      !Number.isFinite(c.nominalMm) ||
      !Number.isFinite(c.upperTolMm) ||
      !Number.isFinite(c.lowerTolMm)
    ) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `Contributor "${c.id}" contains non-finite nominal or tolerance values.`,
      );
    }
    if (c.upperTolMm < c.lowerTolMm) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `Contributor "${c.id}" has upperTolMm (${c.upperTolMm}) < lowerTolMm (${c.lowerTolMm}).`,
      );
    }
    if (c.direction !== 1 && c.direction !== -1) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `Contributor "${c.id}" direction must be +1 or -1.`,
      );
    }

    const mag = c.sensitivityMagnitude ?? 1.0;
    if (!Number.isFinite(mag) || mag < 0) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `Contributor "${c.id}" sensitivityMagnitude must be finite and >= 0.`,
      );
    }

    const signedSensitivity = c.direction * mag;
    const midpointShift = 0.5 * (c.upperTolMm + c.lowerTolMm);
    const halfBand = 0.5 * (c.upperTolMm - c.lowerTolMm);
    const dist = c.distribution ?? 'normal';

    let sigmaI: number;
    if (dist === 'uniform') {
      sigmaI = halfBand / SQRT_3;
    } else {
      const pSigma = c.processSigma ?? 3.0;
      if (!Number.isFinite(pSigma) || pSigma <= 0) {
        throw new HorologyMathError(
          'INVALID_TOLERANCE_STACK',
          `Contributor "${c.id}" processSigma must be finite and > 0.`,
        );
      }
      sigmaI = halfBand / pSigma;
    }

    nominalMm += signedSensitivity * c.nominalMm;
    meanMm += signedSensitivity * (c.nominalMm + midpointShift);
    wcHalfBandMm += Math.abs(signedSensitivity) * halfBand;

    const varI = signedSensitivity * sigmaI * (signedSensitivity * sigmaI);
    totalVarianceMm2 += varI;
    variances.push({ id: c.id, varianceMm2: varI });
  }

  const wcMinMm = meanMm - wcHalfBandMm;
  const wcMaxMm = meanMm + wcHalfBandMm;
  const sigmaMm = Math.sqrt(totalVarianceMm2);
  const rssHalfBandMm = assemblySigmaLevel * sigmaMm;
  const rssMinMm = meanMm - rssHalfBandMm;
  const rssMaxMm = meanMm + rssHalfBandMm;
  const modRssHalfBandMm = kFactor * rssHalfBandMm;
  const modRssMinMm = meanMm - modRssHalfBandMm;
  const modRssMaxMm = meanMm + modRssHalfBandMm;

  const varianceContributionsPct: Record<string, number> = {};
  for (const entry of variances) {
    varianceContributionsPct[entry.id] =
      totalVarianceMm2 > 0 ? (100 * entry.varianceMm2) / totalVarianceMm2 : 0;
  }

  let capability: ProcessCapabilityMetrics | undefined;
  const hasLsl = input.lslMm !== undefined;
  const hasUsl = input.uslMm !== undefined;
  if (hasLsl !== hasUsl) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      'Both lslMm and uslMm must be provided together to compute Cp/Cpk capability.',
    );
  }
  if (hasLsl && hasUsl) {
    const lslMm = input.lslMm!;
    const uslMm = input.uslMm!;
    if (!Number.isFinite(lslMm) || !Number.isFinite(uslMm) || uslMm <= lslMm) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `Specification limits must satisfy finite lslMm < uslMm; received [${String(lslMm)}, ${String(uslMm)}].`,
      );
    }
    const threeSigma = 3 * sigmaMm;
    const cp = sigmaMm > 0 ? (uslMm - lslMm) / (6 * sigmaMm) : Number.POSITIVE_INFINITY;
    const cpu =
      sigmaMm > 0
        ? (uslMm - meanMm) / threeSigma
        : meanMm <= uslMm
          ? Number.POSITIVE_INFINITY
          : Number.NEGATIVE_INFINITY;
    const cpl =
      sigmaMm > 0
        ? (meanMm - lslMm) / threeSigma
        : meanMm >= lslMm
          ? Number.POSITIVE_INFINITY
          : Number.NEGATIVE_INFINITY;
    const cpk = Math.min(cpu, cpl);

    capability = {
      lslMm,
      uslMm,
      cp,
      cpu,
      cpl,
      cpk,
      withinSpecWorstCase: wcMinMm >= lslMm && wcMaxMm <= uslMm,
      withinSpecRss: rssMinMm >= lslMm && rssMaxMm <= uslMm,
      withinSpecModifiedRss: modRssMinMm >= lslMm && modRssMaxMm <= uslMm,
    };
  }

  return capability !== undefined
    ? {
        nominalMm,
        meanMm,
        worstCase: {
          minMm: wcMinMm,
          maxMm: wcMaxMm,
          symmetricHalfBandMm: wcHalfBandMm,
          plusFromNominalMm: wcMaxMm - nominalMm,
          minusFromNominalMm: wcMinMm - nominalMm,
        },
        rss: {
          sigmaMm,
          assemblySigmaLevel,
          halfBandMm: rssHalfBandMm,
          minMm: rssMinMm,
          maxMm: rssMaxMm,
        },
        modifiedRss: {
          kFactor,
          halfBandMm: modRssHalfBandMm,
          minMm: modRssMinMm,
          maxMm: modRssMaxMm,
        },
        varianceContributionsPct,
        capability,
      }
    : {
        nominalMm,
        meanMm,
        worstCase: {
          minMm: wcMinMm,
          maxMm: wcMaxMm,
          symmetricHalfBandMm: wcHalfBandMm,
          plusFromNominalMm: wcMaxMm - nominalMm,
          minusFromNominalMm: wcMinMm - nominalMm,
        },
        rss: {
          sigmaMm,
          assemblySigmaLevel,
          halfBandMm: rssHalfBandMm,
          minMm: rssMinMm,
          maxMm: rssMaxMm,
        },
        modifiedRss: {
          kFactor,
          halfBandMm: modRssHalfBandMm,
          minMm: modRssMinMm,
          maxMm: modRssMaxMm,
        },
        varianceContributionsPct,
      };
}
