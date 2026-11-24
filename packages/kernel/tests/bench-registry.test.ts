import { describe, expect, it } from 'vitest';
import {
  buildHostFingerprint,
  computeBenchmarkSummary,
  createBenchmarkReport,
  getMetricSpec,
  getMetricsByGroup,
  getMetricsByMilestone,
  getRegistryCounts,
  METRIC_REGISTRY,
  renderScorecardMarkdown,
  serializeBenchmarkReport,
  type HostFingerprint,
  type MetricResult,
} from '../src/index.js';

const SAMPLE_HOST: HostFingerprint = {
  hostClass: 'desktop',
  os: 'Linux 6.12.0 (linux x64)',
  cpuModel: 'AMD Ryzen 9 7950X',
  logicalCores: 32,
  memoryGb: 64,
  gpuRenderer: null,
  browser: null,
  nodeVersion: 'v22.22.0',
};

describe('Competitive benchmark metric registry & scorecard contract (ADR 011)', () => {
  it('contains exactly 107 unique metrics matching ADR 011 tier, gate, and group counts', () => {
    expect(METRIC_REGISTRY).toHaveLength(107);

    const uniqueIds = new Set(METRIC_REGISTRY.map((spec) => spec.id));
    expect(uniqueIds.size).toBe(107);

    const counts = getRegistryCounts();
    expect(counts.total).toBe(107);
    expect(counts.mustMatch).toBe(75);
    expect(counts.beat).toBe(24);
    expect(counts.declaredGap).toBe(8);
    expect(counts.byGate).toEqual({
      verify: 71,
      bench: 24,
      report_only: 12,
    });
    expect(counts.byGroup).toEqual({
      K: 11,
      S: 8,
      F: 10,
      U: 7,
      L: 5,
      A: 9,
      H: 7,
      X: 14,
      C: 11,
      P: 18,
      D: 2,
      E: 5,
    });
  });

  it('requires a non-empty gapReason on every DECLARED_GAP and preserves [B]/[C] evidence tags', () => {
    const declaredGaps = METRIC_REGISTRY.filter((spec) => spec.tier === 'DECLARED_GAP');
    expect(declaredGaps).toHaveLength(8);
    expect(declaredGaps.map((spec) => spec.id)).toEqual([
      'S-06',
      'A-04',
      'A-09',
      'H-07',
      'X-04',
      'X-12',
      'C-11',
      'D-02',
    ]);

    for (const gap of declaredGaps) {
      expect(typeof gap.gapReason).toBe('string');
      expect(gap.gapReason?.trim().length).toBeGreaterThan(10);
    }

    for (const spec of METRIC_REGISTRY) {
      expect(spec.title.trim().length).toBeGreaterThan(0);
      expect(spec.targetSummary.trim().length).toBeGreaterThan(0);
      expect(Number.isFinite(spec.target)).toBe(true);
      if (spec.source === 'B' || spec.source === 'C') {
        expect(spec.competitorBaseline).toContain('Unverified — needs spike');
        expect(spec.competitorBaseline).toMatch(/\[(?:A\/)?[BC](?:\/[BC])?\]/);
      } else {
        expect(spec.competitorBaseline).toContain('[A]');
      }
    }
  });

  it('provides accurate registry lookups by ID, group, and milestone', () => {
    expect(getMetricSpec('K-01')?.milestone).toBe('INFRA-BENCH-1a');
    expect(getMetricSpec('K-08')?.tier).toBe('BEAT');
    expect(getMetricSpec('NOPE-99')).toBeUndefined();

    expect(getMetricsByGroup('K')).toHaveLength(11);
    expect(getMetricsByGroup('P')).toHaveLength(18);
    expect(getMetricsByGroup('D')).toHaveLength(2);
    expect(getMetricsByGroup('E')).toHaveLength(5);

    const ib1aMetrics = getMetricsByMilestone('INFRA-BENCH-1a').map((spec) => spec.id);
    expect(ib1aMetrics).toEqual([
      'K-01',
      'K-02',
      'K-03',
      'K-04',
      'K-05',
      'K-06',
      'K-08',
      'K-09',
      'K-10',
      'K-11',
      'P-13',
    ]);
    expect(getMetricsByMilestone('')).toEqual([]);
  });

  it('validates HostFingerprint and rejects unregistered, duplicate, or non-finite results', () => {
    const normalized = buildHostFingerprint({
      ...SAMPLE_HOST,
      memoryGb: 63.996,
      os: '  Linux 6.12.0  ',
    });
    expect(normalized.os).toBe('Linux 6.12.0');
    expect(normalized.memoryGb).toBe(64);

    expect(() =>
      buildHostFingerprint({
        ...SAMPLE_HOST,
        logicalCores: 0,
      }),
    ).toThrow(RangeError);

    expect(() =>
      computeBenchmarkSummary(METRIC_REGISTRY, [
        { id: 'K-99', value: 0, pass: true },
      ]),
    ).toThrow(RangeError);

    expect(() =>
      computeBenchmarkSummary(METRIC_REGISTRY, [
        { id: 'K-01', value: 0, pass: true },
        { id: 'K-01', value: 0, pass: true },
      ]),
    ).toThrow(RangeError);

    expect(() =>
      computeBenchmarkSummary(METRIC_REGISTRY, [
        { id: 'K-01', value: Number.NaN, pass: false },
      ]),
    ).toThrow(RangeError);
  });

  it('marks unmeasured metrics as not yet measured and never inflates Parity or Lead scores', () => {
    const emptyReport = createBenchmarkReport({
      commit: 'abc1234',
      generatedAtIso: '2026-11-23T19:00:00.000Z',
      host: SAMPLE_HOST,
      results: [],
    });

    expect(emptyReport.schemaVersion).toBe('1.0.0');
    expect(emptyReport.summary.parityPassed).toBe(0);
    expect(emptyReport.summary.parityFailed).toBe(0);
    expect(emptyReport.summary.parityUnmeasured).toBe(75);
    expect(emptyReport.summary.parityTotal).toBe(75);
    expect(emptyReport.summary.leadPassed).toBe(0);
    expect(emptyReport.summary.leadFailed).toBe(0);
    expect(emptyReport.summary.leadUnmeasured).toBe(24);
    expect(emptyReport.summary.leadTotal).toBe(24);
    expect(emptyReport.summary.declaredGaps).toHaveLength(8);
    expect(emptyReport.summary.measuredCount).toBe(0);
    expect(emptyReport.summary.notYetMeasured).toHaveLength(107);

    const emptyMd = renderScorecardMarkdown(emptyReport, METRIC_REGISTRY);
    expect(emptyMd).toContain('| **Parity Score (`MUST-MATCH`)** | **0** | 0 | 75 | **75** |');
    expect(emptyMd).toContain('| **Lead Score (`BEAT`)** | **0** | 0 | 24 | **24** |');
    expect(emptyMd).toContain('## Not Yet Measured (107)');
    expect(emptyMd).toContain('| `K-01` |');
    expect(emptyMd).toContain('| not yet measured |');

    const partialResults: MetricResult[] = [
      { id: 'K-08', value: 12.5, pass: true, unit: 'ms', testCount: 1, passedTestCount: 1 },
      { id: 'K-01', value: 20.1, pass: true, unit: 'ms', testCount: 1, passedTestCount: 1 },
      { id: 'K-02', value: 15.0, pass: false, unit: 'ms', testCount: 1, passedTestCount: 0 },
    ];
    const partialReport = createBenchmarkReport({
      commit: 'abc1234',
      generatedAtIso: '2026-11-23T19:00:00.000Z',
      host: SAMPLE_HOST,
      results: partialResults,
    });

    // Results are canonically ordered by METRIC_REGISTRY order (K-01, K-02, K-08).
    expect(partialReport.results.map((r) => r.id)).toEqual(['K-01', 'K-02', 'K-08']);
    expect(partialReport.summary.parityPassed).toBe(1);
    expect(partialReport.summary.parityFailed).toBe(1);
    expect(partialReport.summary.parityUnmeasured).toBe(73);
    expect(partialReport.summary.leadPassed).toBe(1);
    expect(partialReport.summary.leadUnmeasured).toBe(23);
    expect(partialReport.summary.notYetMeasured).toHaveLength(104);
    expect(partialReport.summary.notYetMeasured).not.toContain('K-01');
    expect(partialReport.summary.notYetMeasured).not.toContain('K-02');
    expect(partialReport.summary.notYetMeasured).not.toContain('K-08');

    const partialMd = renderScorecardMarkdown(partialReport, METRIC_REGISTRY);
    expect(partialMd).toContain('| **Parity Score (`MUST-MATCH`)** | **1** | 1 | 73 | **75** |');
    expect(partialMd).toContain('| **Lead Score (`BEAT`)** | **1** | 0 | 23 | **24** |');
    expect(partialMd).toContain('## Measured Metrics (3)');
    expect(partialMd).toContain('## Declared Gaps (8)');
    expect(partialMd).toContain('## Not Yet Measured (104)');
    expect(partialMd).toContain('**PASS**');
    expect(partialMd).toContain('**FAIL**');

    // Deterministic JSON serialization
    expect(serializeBenchmarkReport(partialReport)).toBe(serializeBenchmarkReport(partialReport));
  });
});
