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

describe('Competitive benchmark metric registry & scorecard contract (ADR 011 / ADR 013)', () => {
  it('contains exactly 112 unique metrics matching ADR 011 / ADR 013 tier, gate, and group counts', () => {
    expect(METRIC_REGISTRY).toHaveLength(112);

    const uniqueIds = new Set(METRIC_REGISTRY.map((spec) => spec.id));
    expect(uniqueIds.size).toBe(112);

    const counts = getRegistryCounts();
    expect(counts.total).toBe(112);
    expect(counts.mustMatch).toBe(83);
    expect(counts.beat).toBe(25);
    expect(counts.declaredGap).toBe(4);
    expect(counts.byGate).toEqual({
      verify: 77,
      bench: 26,
      report_only: 9,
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
      Q: 5,
    });
  });

  it('requires a non-empty gapReason on every DECLARED_GAP and preserves [B]/[C] evidence tags', () => {
    const declaredGaps = METRIC_REGISTRY.filter((spec) => spec.tier === 'DECLARED_GAP');
    expect(declaredGaps).toHaveLength(4);
    expect(declaredGaps.map((spec) => spec.id)).toEqual([
      'A-04',
      'A-09',
      'X-12',
      'C-11',
    ]);

    expect(getMetricSpec('S-06')).toMatchObject({
      tier: 'MUST_MATCH',
      gate: 'bench',
      hostClass: 'desktop',
      target: 50,
      milestone: 'Wave 10',
    });
    expect(getMetricSpec('S-06')?.gapReason).toBeUndefined();

    expect(getMetricSpec('D-02')).toMatchObject({
      tier: 'MUST_MATCH',
      gate: 'verify',
      hostClass: 'any',
      unit: 'mm',
      comparator: 'lte',
      target: 1e-4,
      milestone: 'Wave 17',
    });
    expect(getMetricSpec('D-02')?.gapReason).toBeUndefined();

    expect(getMetricSpec('H-07')).toMatchObject({
      tier: 'MUST_MATCH',
      gate: 'verify',
      hostClass: 'any',
      unit: 'mm',
      comparator: 'lte',
      target: 1e-4,
      milestone: 'Wave 18',
    });
    expect(getMetricSpec('H-07')?.gapReason).toBeUndefined();

    expect(getMetricSpec('X-04')).toMatchObject({
      tier: 'MUST_MATCH',
      gate: 'verify',
      hostClass: 'any',
      unit: 'mm',
      comparator: 'lte',
      target: 1e-6,
      milestone: 'Wave 20',
    });
    expect(getMetricSpec('X-04')?.gapReason).toBeUndefined();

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

    const groupQ = getMetricsByGroup('Q');
    expect(groupQ).toHaveLength(5);
    expect(groupQ.map((spec) => spec.id)).toEqual(['Q-01', 'Q-02', 'Q-03', 'Q-04', 'Q-05']);

    expect(getMetricSpec('Q-01')).toMatchObject({
      tier: 'MUST_MATCH',
      gate: 'bench',
      hostClass: 'any',
      target: 58,
      milestone: 'HARDEN-1',
    });
    expect(getMetricSpec('Q-02')).toMatchObject({
      tier: 'MUST_MATCH',
      gate: 'verify',
      hostClass: 'any',
      target: 87,
      milestone: 'HARDEN-1 / HARDEN-2',
    });
    expect(getMetricSpec('Q-03')).toMatchObject({
      tier: 'BEAT',
      gate: 'verify',
      hostClass: 'any',
      milestone: 'HARDEN-3',
    });
    expect(getMetricSpec('Q-04')).toMatchObject({
      tier: 'MUST_MATCH',
      gate: 'verify',
      hostClass: 'any',
      target: 0,
      targetSummary: '0 errors, 0 warnings, 0 baseline overrides; < 15 s runtime',
      milestone: 'HARDEN-4',
    });
    expect(getMetricSpec('Q-05')).toMatchObject({
      tier: 'MUST_MATCH',
      gate: 'bench',
      hostClass: 'desktop',
      milestone: 'HANDSON-1a / HANDSON-1b',
    });

    expect(getMetricsByMilestone('HARDEN-1').map((spec) => spec.id)).toEqual(['Q-01', 'Q-02']);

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
    expect(emptyReport.summary.parityUnmeasured).toBe(83);
    expect(emptyReport.summary.parityTotal).toBe(83);
    expect(emptyReport.summary.leadPassed).toBe(0);
    expect(emptyReport.summary.leadFailed).toBe(0);
    expect(emptyReport.summary.leadUnmeasured).toBe(25);
    expect(emptyReport.summary.leadTotal).toBe(25);
    expect(emptyReport.summary.declaredGaps).toHaveLength(4);
    expect(emptyReport.summary.measuredCount).toBe(0);
    expect(emptyReport.summary.notYetMeasured).toHaveLength(112);

    const emptyMd = renderScorecardMarkdown(emptyReport, METRIC_REGISTRY);
    expect(emptyMd).toContain('| **Parity Score (`MUST-MATCH`)** | **0** | 0 | 83 | **83** |');
    expect(emptyMd).toContain('| **Lead Score (`BEAT`)** | **0** | 0 | 25 | **25** |');
    expect(emptyMd).toContain('## Not Yet Measured (112)');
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
    expect(partialReport.summary.parityUnmeasured).toBe(81);
    expect(partialReport.summary.leadPassed).toBe(1);
    expect(partialReport.summary.leadUnmeasured).toBe(24);
    expect(partialReport.summary.notYetMeasured).toHaveLength(109);
    expect(partialReport.summary.notYetMeasured).not.toContain('K-01');
    expect(partialReport.summary.notYetMeasured).not.toContain('K-02');
    expect(partialReport.summary.notYetMeasured).not.toContain('K-08');

    const partialMd = renderScorecardMarkdown(partialReport, METRIC_REGISTRY);
    expect(partialMd).toContain('| **Parity Score (`MUST-MATCH`)** | **1** | 1 | 81 | **83** |');
    expect(partialMd).toContain('| **Lead Score (`BEAT`)** | **1** | 0 | 24 | **25** |');
    expect(partialMd).toContain('## Measured Metrics (3)');
    expect(partialMd).toContain('## Declared Gaps (4)');
    expect(partialMd).toContain('## Not Yet Measured (109)');
    expect(partialMd).toContain('**PASS**');
    expect(partialMd).toContain('**FAIL**');

    // Deterministic JSON serialization
    expect(serializeBenchmarkReport(partialReport)).toBe(serializeBenchmarkReport(partialReport));
  });
});
