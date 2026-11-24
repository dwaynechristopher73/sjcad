import {
  METRIC_REGISTRY,
  type HostClass,
  type MetricSpec,
} from './metric-registry.js';
import type { BenchmarkReport, MetricResult } from './report-schema.js';

/** Default CI regression threshold locked in ADR 011 §2 (> 25% median slowdown fails). */
export const DEFAULT_MAX_REGRESSION_RATIO = 0.25;

/** Reason a regression comparison was skipped cleanly without failing CI. */
export type RegressionSkipReason = 'no_baseline' | 'host_class_mismatch';

/** Options for filtering candidate baseline reports when selecting the latest baseline. */
export interface SelectBaselineOptions {
  readonly excludeCommit?: string | undefined;
  readonly excludeGeneratedAtIso?: string | undefined;
}

/** Per-metric comparison outcome between a current run and a prior baseline report. */
export interface MetricRegressionComparison {
  readonly id: MetricSpec['id'];
  readonly comparator: 'lte' | 'gte';
  readonly unit: string;
  readonly baselineValue: number;
  readonly currentValue: number;
  readonly allowedThreshold: number;
  /** Signed relative change `(currentValue - baselineValue) / baselineValue`. */
  readonly deltaRatio: number;
  /** Directional degradation ratio (`> 0` means worse than baseline; `<= 0` means improved or equal). */
  readonly regressionRatio: number;
  readonly regressed: boolean;
}

/** Aggregate result returned by `compareBenchmarkRegression`. */
export interface BenchmarkRegressionReport {
  readonly passed: boolean;
  readonly hostClass: HostClass;
  readonly maxRegressionRatio: number;
  readonly baselineCommit: string | null;
  readonly baselineGeneratedAtIso: string | null;
  readonly skippedReason: RegressionSkipReason | null;
  readonly comparisons: readonly MetricRegressionComparison[];
  readonly regressions: readonly MetricRegressionComparison[];
}

const RATIO_EPSILON = 1e-12;

function isNumericRegressionUnit(unit: string): boolean {
  return (
    unit === 'ms' ||
    unit === 'MB' ||
    unit === 'GB' ||
    unit === 'B' ||
    unit === 'tri/s' ||
    unit === 'fps'
  );
}

function compareIsoTimestamps(a: string, b: string): number {
  const parsedA = Date.parse(a);
  const parsedB = Date.parse(b);
  if (Number.isFinite(parsedA) && Number.isFinite(parsedB) && parsedA !== parsedB) {
    return parsedA - parsedB;
  }
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

/**
 * Select the most recent stored benchmark report matching `hostClass`.
 *
 * Enforces ADR 011 §2 & §4 host-class isolation: `ci` runs compare strictly against
 * prior `ci` baselines, and `desktop` runs compare strictly against `desktop` baselines.
 * Returns `null` when no matching baseline exists so callers can skip regression failure cleanly.
 */
export function selectLatestBaselineReport(
  reports: readonly BenchmarkReport[],
  hostClass: HostClass,
  options?: SelectBaselineOptions,
): BenchmarkReport | null {
  let latest: BenchmarkReport | null = null;

  for (const candidate of reports) {
    if (candidate.host.hostClass !== hostClass) {
      continue;
    }
    if (
      options?.excludeGeneratedAtIso !== undefined &&
      candidate.generatedAtIso === options.excludeGeneratedAtIso
    ) {
      continue;
    }
    if (options?.excludeCommit !== undefined && candidate.commit === options.excludeCommit) {
      continue;
    }
    if (
      latest === null ||
      compareIsoTimestamps(candidate.generatedAtIso, latest.generatedAtIso) >= 0
    ) {
      latest = candidate;
    }
  }

  return latest;
}

/**
 * Pure comparator checking timed/numeric metrics in `currentReport` against `baselineReport`
 * for regressions exceeding `maxRegressionRatio` (default `0.25` = 25% per ADR 011 §2).
 *
 * - For `'lte'` metrics (latency, memory, bundle size): regressed iff `current > baseline * (1 + ratio)`.
 * - For `'gte'` metrics (throughput such as `P-08` `tri/s`, FPS): regressed iff `current < baseline * (1 - ratio)`.
 * - Returns `passed: true` with `skippedReason: 'no_baseline'` when `baselineReport` is null/undefined,
 *   or `'host_class_mismatch'` when host classes differ.
 */
export function compareBenchmarkRegression(
  currentReport: BenchmarkReport,
  baselineReport: BenchmarkReport | null | undefined,
  registry: readonly MetricSpec[] = METRIC_REGISTRY,
  maxRegressionRatio = DEFAULT_MAX_REGRESSION_RATIO,
): BenchmarkRegressionReport {
  if (!Number.isFinite(maxRegressionRatio) || maxRegressionRatio < 0) {
    throw new RangeError(
      `maxRegressionRatio must be a non-negative finite number, received ${String(maxRegressionRatio)}`,
    );
  }

  const hostClass = currentReport.host.hostClass;

  if (baselineReport === null || baselineReport === undefined) {
    return {
      passed: true,
      hostClass,
      maxRegressionRatio,
      baselineCommit: null,
      baselineGeneratedAtIso: null,
      skippedReason: 'no_baseline',
      comparisons: [],
      regressions: [],
    };
  }

  if (baselineReport.host.hostClass !== hostClass) {
    return {
      passed: true,
      hostClass,
      maxRegressionRatio,
      baselineCommit: null,
      baselineGeneratedAtIso: null,
      skippedReason: 'host_class_mismatch',
      comparisons: [],
      regressions: [],
    };
  }

  const specById = new Map<string, MetricSpec>();
  for (const spec of registry) {
    specById.set(spec.id, spec);
  }

  const baselineById = new Map<string, MetricResult>();
  for (const result of baselineReport.results) {
    baselineById.set(result.id, result);
  }

  const comparisons: MetricRegressionComparison[] = [];
  const regressions: MetricRegressionComparison[] = [];

  for (const current of currentReport.results) {
    const spec = specById.get(current.id);
    const baseline = baselineById.get(current.id);
    if (spec === undefined || baseline === undefined) {
      continue;
    }

    if (spec.gate === 'report_only' || spec.comparator === 'eq') {
      continue;
    }

    const currentUnit = current.unit ?? spec.unit;
    const baselineUnit = baseline.unit ?? spec.unit;
    if (currentUnit !== baselineUnit) {
      continue;
    }

    // For deterministic `verify` tests, ignore Vitest execution duration in `ms` when the
    // registered metric itself is a geometric/tolerance/count unit; only regression-check
    // explicit numeric magnitude gates (such as `P-18` bundle size in MB) and all `bench` metrics.
    if (spec.gate === 'verify' && (currentUnit !== spec.unit || !isNumericRegressionUnit(spec.unit))) {
      continue;
    }

    if (
      !Number.isFinite(current.value) ||
      !Number.isFinite(baseline.value) ||
      baseline.value <= 0
    ) {
      continue;
    }

    const deltaRatio = (current.value - baseline.value) / baseline.value;
    let allowedThreshold: number;
    let regressionRatio: number;

    if (spec.comparator === 'lte') {
      allowedThreshold = baseline.value * (1 + maxRegressionRatio);
      regressionRatio = deltaRatio;
    } else {
      allowedThreshold = baseline.value * (1 - maxRegressionRatio);
      regressionRatio = -deltaRatio;
    }

    const regressed = regressionRatio > maxRegressionRatio + RATIO_EPSILON;
    const entry: MetricRegressionComparison = {
      id: spec.id,
      comparator: spec.comparator,
      unit: currentUnit,
      baselineValue: baseline.value,
      currentValue: current.value,
      allowedThreshold,
      deltaRatio,
      regressionRatio,
      regressed,
    };

    comparisons.push(entry);
    if (regressed) {
      regressions.push(entry);
    }
  }

  return {
    passed: regressions.length === 0,
    hostClass,
    maxRegressionRatio,
    baselineCommit: baselineReport.commit,
    baselineGeneratedAtIso: baselineReport.generatedAtIso,
    skippedReason: null,
    comparisons,
    regressions,
  };
}
