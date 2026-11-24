import { describe, expect, it } from 'vitest';
import {
  compareBenchmarkRegression,
  createBenchmarkReport,
  DEFAULT_MAX_REGRESSION_RATIO,
  METRIC_REGISTRY,
  selectLatestBaselineReport,
  type BenchmarkReport,
  type HostClass,
  type HostFingerprint,
  type MetricResult,
} from '../src/index.js';

function makeHost(hostClass: HostClass): HostFingerprint {
  return {
    hostClass,
    os: 'Linux 6.12.0 (linux x64)',
    cpuModel: hostClass === 'ci' ? 'AMD EPYC 7763' : 'AMD Ryzen 9 3950X',
    logicalCores: hostClass === 'ci' ? 4 : 32,
    memoryGb: hostClass === 'ci' ? 16 : 32,
    gpuRenderer: null,
    browser: null,
    nodeVersion: 'v22.22.0',
  };
}

function makeReport(
  hostClass: HostClass,
  commit: string,
  generatedAtIso: string,
  results: readonly MetricResult[],
): BenchmarkReport {
  return createBenchmarkReport({
    commit,
    generatedAtIso,
    host: makeHost(hostClass),
    results,
    registry: METRIC_REGISTRY,
  });
}

describe('Benchmark median regression comparator (ADR 011)', () => {
  it('passes cleanly when no prior baseline exists for the active host class', () => {
    const current = makeReport('ci', 'cur1111', '2026-11-24T10:00:00.000Z', [
      { id: 'P-03', value: 42, pass: true, unit: 'ms', samples: [40, 41, 42, 43, 44] },
      { id: 'P-08', value: 120_000, pass: true, unit: 'tri/s', samples: [118_000, 119_000, 120_000, 121_000, 122_000] },
    ]);

    const desktopOnlyReports = [
      makeReport('desktop', 'desk001', '2026-11-23T10:00:00.000Z', [
        { id: 'P-03', value: 10, pass: true, unit: 'ms' },
      ]),
    ];

    const selected = selectLatestBaselineReport(desktopOnlyReports, 'ci');
    expect(selected).toBeNull();

    const comparison = compareBenchmarkRegression(current, selected, METRIC_REGISTRY);
    expect(comparison.passed).toBe(true);
    expect(comparison.skippedReason).toBe('no_baseline');
    expect(comparison.baselineCommit).toBeNull();
    expect(comparison.comparisons).toEqual([]);
    expect(comparison.regressions).toEqual([]);
    expect(comparison.maxRegressionRatio).toBe(DEFAULT_MAX_REGRESSION_RATIO);
  });

  it('passes when lte and gte deltas stay at or within the 25% regression threshold', () => {
    const baseline = makeReport('ci', 'base001', '2026-11-23T10:00:00.000Z', [
      { id: 'P-02', value: 200, pass: true, unit: 'ms' },
      { id: 'P-03', value: 40, pass: true, unit: 'ms' },
      { id: 'P-08', value: 200_000, pass: true, unit: 'tri/s' },
      { id: 'P-18', value: 4.8, pass: true, unit: 'MB' },
    ]);

    // Exactly +25% on lte latency (200 -> 250, 40 -> 50), exactly -25% on gte throughput (200k -> 150k),
    // and improvement on P-18 (4.8 -> 4.5).
    const current = makeReport('ci', 'cur002', '2026-11-24T10:00:00.000Z', [
      { id: 'P-02', value: 250, pass: true, unit: 'ms' },
      { id: 'P-03', value: 50, pass: true, unit: 'ms' },
      { id: 'P-08', value: 150_000, pass: true, unit: 'tri/s' },
      { id: 'P-18', value: 4.5, pass: true, unit: 'MB' },
    ]);

    const report = compareBenchmarkRegression(current, baseline, METRIC_REGISTRY, 0.25);
    expect(report.passed).toBe(true);
    expect(report.skippedReason).toBeNull();
    expect(report.baselineCommit).toBe('base001');
    expect(report.comparisons).toHaveLength(4);
    expect(report.regressions).toHaveLength(0);
  });

  it('fails when an lte latency/size metric regresses by more than 25%', () => {
    const baseline = makeReport('ci', 'base001', '2026-11-23T10:00:00.000Z', [
      { id: 'P-04', value: 1000, pass: true, unit: 'ms' },
      { id: 'P-05', value: 20, pass: true, unit: 'ms' },
    ]);
    const current = makeReport('ci', 'cur002', '2026-11-24T10:00:00.000Z', [
      { id: 'P-04', value: 1260, pass: true, unit: 'ms' }, // +26% > +25%
      { id: 'P-05', value: 22, pass: true, unit: 'ms' }, // +10% <= +25%
    ]);

    const report = compareBenchmarkRegression(current, baseline, METRIC_REGISTRY, 0.25);
    expect(report.passed).toBe(false);
    expect(report.regressions).toHaveLength(1);
    expect(report.regressions[0]!.id).toBe('P-04');
    expect(report.regressions[0]!.comparator).toBe('lte');
    expect(report.regressions[0]!.allowedThreshold).toBeCloseTo(1250, 9);
    expect(report.regressions[0]!.regressionRatio).toBeCloseTo(0.26, 9);
  });

  it('fails when a gte throughput metric (P-08) drops by more than 25%', () => {
    const baseline = makeReport('ci', 'base001', '2026-11-23T10:00:00.000Z', [
      { id: 'P-08', value: 100_000, pass: true, unit: 'tri/s' },
    ]);
    const current = makeReport('ci', 'cur002', '2026-11-24T10:00:00.000Z', [
      { id: 'P-08', value: 74_000, pass: true, unit: 'tri/s' }, // -26% < -25%
    ]);

    const report = compareBenchmarkRegression(current, baseline, METRIC_REGISTRY, 0.25);
    expect(report.passed).toBe(false);
    expect(report.regressions).toHaveLength(1);
    expect(report.regressions[0]!.id).toBe('P-08');
    expect(report.regressions[0]!.comparator).toBe('gte');
    expect(report.regressions[0]!.allowedThreshold).toBeCloseTo(75_000, 9);
    expect(report.regressions[0]!.deltaRatio).toBeCloseTo(-0.26, 9);
    expect(report.regressions[0]!.regressionRatio).toBeCloseTo(0.26, 9);
  });

  it('isolates baselines strictly by hostClass and selects the latest matching timestamp', () => {
    const ciOlder = makeReport('ci', 'ci-old', '2026-11-20T08:00:00.000Z', [
      { id: 'P-06', value: 800, pass: true, unit: 'ms' },
    ]);
    const ciNewer = makeReport('ci', 'ci-new', '2026-11-23T08:00:00.000Z', [
      { id: 'P-06', value: 500, pass: true, unit: 'ms' },
    ]);
    const desktopNewest = makeReport('desktop', 'desk-new', '2026-11-24T08:00:00.000Z', [
      { id: 'P-06', value: 120, pass: true, unit: 'ms' },
    ]);

    const selectedCi = selectLatestBaselineReport([ciOlder, desktopNewest, ciNewer], 'ci');
    expect(selectedCi?.commit).toBe('ci-new');

    const selectedDesktop = selectLatestBaselineReport([ciOlder, desktopNewest, ciNewer], 'desktop');
    expect(selectedDesktop?.commit).toBe('desk-new');

    // Direct cross-host comparison skips cleanly instead of false-failing.
    const crossHost = compareBenchmarkRegression(ciNewer, desktopNewest, METRIC_REGISTRY);
    expect(crossHost.passed).toBe(true);
    expect(crossHost.skippedReason).toBe('host_class_mismatch');
    expect(crossHost.comparisons).toEqual([]);
  });

  it('ignores Vitest duration noise on geometric verify tests and validates maxRegressionRatio', () => {
    const baseline = makeReport('ci', 'base001', '2026-11-23T10:00:00.000Z', [
      { id: 'K-02', value: 10, pass: true, unit: 'ms' },
      { id: 'P-13', value: 5, pass: true, unit: 'ms' },
      { id: 'P-16', value: 20, pass: true, unit: 'ms' },
    ]);
    const current = makeReport('ci', 'cur002', '2026-11-24T10:00:00.000Z', [
      { id: 'K-02', value: 90, pass: true, unit: 'ms' }, // verify geometric metric wall-clock noise
      { id: 'P-13', value: 50, pass: true, unit: 'ms' }, // eq comparator verify metric
      { id: 'P-16', value: 22, pass: true, unit: 'ms' }, // bench metric within +10%
    ]);

    const report = compareBenchmarkRegression(current, baseline, METRIC_REGISTRY, 0.25);
    expect(report.passed).toBe(true);
    expect(report.comparisons.map((c) => c.id)).toEqual(['P-16']);

    expect(() =>
      compareBenchmarkRegression(current, baseline, METRIC_REGISTRY, -0.1),
    ).toThrow(RangeError);
    expect(() =>
      compareBenchmarkRegression(current, baseline, METRIC_REGISTRY, Number.NaN),
    ).toThrow(RangeError);
  });
});
