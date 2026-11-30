import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  getCorpusDescriptor,
  type CorpusDescriptor,
  type CorpusReplaySummaryV1,
} from '../src/bench/corpus-manifest.js';
import {
  compareCrossOsDeterminismReports,
  renderCrossOsDeterminismMarkdown,
  selectLatestCrossOsCommitArtifacts,
  type CrossOsDeterminismArtifact,
  type CrossOsDeterminismComparison,
  type CrossOsDeterminismSummaryV1,
} from '../src/bench/cross-os-determinism.js';
import {
  computeAnalyticalLoopSignedArea,
  isFusionGalleryDesignJson,
  translateFusionGalleryDesign,
} from '../src/bench/fusion-gallery-translator.js';
import type { MetricResult } from '../src/bench/report-schema.js';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const KERNEL_DIR = path.resolve(TEST_DIR, '..');
const REPO_ROOT = path.resolve(KERNEL_DIR, '..', '..');

interface RunBenchmarksModule {
  parseArgs(argv: readonly string[]): {
    readonly skipCoverage: boolean;
    readonly allowStaleMutation: boolean;
    readonly useCachedCorporaSummary: boolean;
    readonly skipCorpora: boolean;
    readonly noWrite: boolean;
  };
  validateMutationSummary(
    summary: unknown,
    options?: Record<string, unknown>,
  ): { readonly valid: boolean; readonly reason?: string; readonly staleOverrideUsed?: boolean };
  maybeIngestMutationMetric(
    resultsById: Map<string, MetricResult>,
    options?: Record<string, unknown>,
  ): { readonly ingested: boolean; readonly reason?: string; readonly source?: string };
  validateCoverageSummary(
    report: unknown,
    expectedCommit: string,
  ): {
    readonly valid: boolean;
    readonly stale: boolean;
    readonly passed: boolean;
    readonly reason: string;
  };
  maybeIngestCoverageMetric(
    resultsById: Map<string, MetricResult>,
    options?: Record<string, unknown>,
  ): {
    readonly ingested: boolean;
    readonly skipped: boolean;
    readonly reused?: boolean;
    readonly verifyFailed: boolean;
  };
  scanForbiddenEslintDisables(repoRoot?: string): readonly {
    readonly file: string;
    readonly line: number;
    readonly comment: string;
  }[];
  maybeIngestLintMetric(
    resultsById: Map<string, MetricResult>,
    options?: Record<string, unknown>,
  ): Promise<{
    readonly ingested: boolean;
    readonly verifyFailed: boolean;
    readonly durationMs: number;
    readonly baselineExists: boolean;
    readonly forbiddenDisables: readonly { readonly file: string; readonly line: number }[];
  }>;
  validateHandsOnSummary(
    summary: unknown,
    options?: Record<string, unknown>,
  ): { readonly valid: boolean; readonly reason?: string };
  maybeIngestHandsOnMetric(
    resultsById: Map<string, MetricResult>,
    options?: Record<string, unknown>,
  ): { readonly ingested: boolean; readonly status: string; readonly reason?: string };
  maybeIngestCrossOsDeterminism(
    resultsById: Map<string, MetricResult>,
    currentArtifact: CrossOsDeterminismArtifact | null,
    options?: Record<string, unknown>,
  ): CrossOsDeterminismComparison | null;
  validateCorpusReplaySummary(
    summary: unknown,
    descriptor: CorpusDescriptor,
    options?: Record<string, unknown>,
  ): { readonly valid: boolean; readonly reason?: string };
  maybeIngestCachedCorpora(
    resultsById: Map<string, MetricResult>,
    options?: Record<string, unknown>,
  ): Promise<{
    readonly skippedAll: boolean;
    readonly entries: readonly {
      readonly corpusId: string;
      readonly metricId: string;
      readonly status: string;
      readonly skipped?: string;
    }[];
    readonly verifyFailed: boolean;
  }>;
}

let benchMod: RunBenchmarksModule;
const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeHex64(ch: string): string {
  return ch.repeat(64);
}

function makeValidMutationSummary(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: '1.0.0',
    date: '2026-11-29',
    commit: '0eeeae4',
    commitFullSha: '0eeeae444ad0052038c838894a189ddca1dec196',
    hostClass: 'desktop',
    strykerVersion: '10.1.1',
    packages: {
      '@sjcad/kernel': {
        packageName: '@sjcad/kernel',
        phase: 'phase-1',
        killed: 8100,
        timeout: 400,
        survived: 5000,
        noCoverage: 600,
        compileError: 4500,
        runtimeError: 0,
        ignored: 0,
        detected: 8500,
        undetected: 5600,
        totalMutants: 18600,
        mutationScore: 60.28,
        coveredMutationScore: 62.96,
        thresholdBreak: 58,
        passedThreshold: true,
        durationSeconds: 1200,
        mutatedGlobs: ['src/sketch/solver/**/*.ts', 'src/document/**/*.ts'],
        shards: ['kernel-document', 'kernel-solver-topo'],
      },
      '@sjcad/horology': {
        packageName: '@sjcad/horology',
        phase: 'phase-2a',
        killed: 900,
        timeout: 20,
        survived: 280,
        noCoverage: 20,
        compileError: 300,
        runtimeError: 0,
        ignored: 0,
        detected: 920,
        undetected: 300,
        totalMutants: 1520,
        mutationScore: 75.41,
        coveredMutationScore: 76.67,
        thresholdBreak: 70,
        passedThreshold: true,
        durationSeconds: 180,
        mutatedGlobs: ['src/involute-gear.ts'],
        shards: ['horology-pure'],
      },
    },
    kernelScore: 60.28,
    combinedScore: 61.49,
    totalMutants: 20120,
    totalRuntimeErrors: 0,
    allThresholdsPassed: true,
    failures: [],
    ...overrides,
  };
}

function makeMetricBlock(total: number, pct: number) {
  const covered = Math.round((total * pct) / 100);
  return { total, covered, skipped: 0, pct };
}

function makeSummaryBlock(linesPct: number, branchesPct: number, funcsPct: number, total = 1000) {
  return {
    lines: makeMetricBlock(total, linesPct),
    statements: makeMetricBlock(total, linesPct),
    functions: makeMetricBlock(Math.max(10, Math.round(total / 10)), funcsPct),
    branches: makeMetricBlock(Math.max(10, Math.round(total / 2)), branchesPct),
  };
}

function makeValidCoverageReport(commit = '0eeeae4', overrides: Record<string, unknown> = {}) {
  const tierAFiles: Record<string, ReturnType<typeof makeSummaryBlock>> = {
    'packages/app/src/ui/state.ts': makeSummaryBlock(95, 90, 95, 200),
    'packages/app/src/sketch/sketch-session.ts': makeSummaryBlock(94, 88, 92, 200),
    'packages/app/src/sketch/sketch-snapping.ts': makeSummaryBlock(96, 90, 95, 200),
    'packages/app/src/worker/protocol.ts': makeSummaryBlock(100, 100, 100, 0),
    'packages/app/src/worker/cad-client.ts': makeSummaryBlock(95, 88, 90, 200),
    'packages/app/src/persistence/autosave-store.ts': makeSummaryBlock(96, 90, 95, 200),
    'packages/app/src/viewport/camera-views.ts': makeSummaryBlock(98, 92, 96, 200),
    'packages/app/src/ui/m3-construct-drafts.ts': makeSummaryBlock(100, 95, 100, 200),
    'packages/app/src/ui/m3-dressing-drafts.ts': makeSummaryBlock(95, 89, 92, 200),
  };
  return {
    commit,
    generatedAtIso: '2026-11-29T07:00:00.000Z',
    total: makeSummaryBlock(87.8, 76.5, 95.4, 20000),
    packages: {
      '@sjcad/kernel': { path: 'packages/kernel', total: makeSummaryBlock(84.5, 75, 95, 10000) },
      '@sjcad/interchange': {
        path: 'packages/interchange',
        total: makeSummaryBlock(90.9, 80, 96, 2500),
      },
      '@sjcad/leather': { path: 'packages/leather', total: makeSummaryBlock(89.7, 79, 95, 2500) },
      '@sjcad/horology': { path: 'packages/horology', total: makeSummaryBlock(89.5, 78, 95, 2000) },
      '@sjcad/assembly': { path: 'packages/assembly', total: makeSummaryBlock(91.4, 81, 96, 1500) },
      '@sjcad/cam': { path: 'packages/cam', total: makeSummaryBlock(91.9, 82, 96, 1500) },
    },
    app: {
      tierATotal: makeSummaryBlock(94.2, 87.1, 89.5, 1600),
      fullTotal: makeSummaryBlock(30.5, 25.0, 32.0, 8000),
      tierAFiles,
      allFiles: tierAFiles,
    },
    floors: {
      passed: true,
      violations: [],
      commit,
      generatedAtIso: '2026-11-29T07:00:00.000Z',
    },
    ...overrides,
  };
}

function makeValidHandsOnSummary(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: '1.0.0',
    generatedAtIso: '2026-11-29T07:00:00.000Z',
    commit: '0eeeae4',
    hostClass: 'desktop',
    status: 'PASS',
    mode: 'normal',
    threshold: 0.15,
    maxDiffPixelRatio: 0.005,
    slowMoMs: 0,
    scriptsDiscovered: 14,
    scriptsExecuted: 14,
    zeroHookGuardPassed: true,
    zeroHookViolations: 0,
    totalSteps: 64,
    passCount: 64,
    provedFailCount: 0,
    newCount: 0,
    failCount: 0,
    consoleErrorCount: 0,
    pageErrorCount: 0,
    webglErrorCount: 0,
    maxObservedDiffRatio: 0,
    proveFailureProof: {
      commit: '0eeeae4',
      verifiedAtIso: '2026-11-29T06:55:00.000Z',
      scriptIds: ['14-w10-configurations-golden'],
      provedFailCount: 3,
      totalSteps: 3,
    },
    runs: [],
    ...overrides,
  };
}

function makeCrossOsArtifact(
  platform: 'linux' | 'darwin' | 'win32',
  overrides: Partial<CrossOsDeterminismArtifact> = {},
): CrossOsDeterminismArtifact {
  const osMap: Record<'linux' | 'darwin' | 'win32', string> = {
    linux: 'Linux 6.8.0 (linux x64)',
    darwin: 'Darwin 24.1.0 (darwin arm64)',
    win32: 'Windows_NT 10.0.22631 (win32 x64)',
  };
  return {
    schemaVersion: '1.1.0',
    platform,
    os: osMap[platform],
    browser: 'Chromium 136.0',
    nodeVersion: 'v22.15.0',
    commit: '0eeeae4',
    generatedAtIso: '2026-11-29T07:00:00.000Z',
    fixtureId: 'default-box-20x30x40-machining-v1',
    stepAp214Sha256: makeHex64('a'),
    stepAp242Sha256: makeHex64('b'),
    stepAp214Bytes: 12345,
    stepAp242Bytes: 13456,
    svgSha256: makeHex64('c'),
    svgBytes: 2345,
    dxfSha256: makeHex64('d'),
    dxfBytes: 3456,
    chromiumRunsIdentical: true,
    matchesNodeKernel: true,
    ...overrides,
  };
}

function makeValidCorpusSummary(
  corpusId: 'nist-mbe-pmi' | 'abc-step-1000' | 'fusion360-gallery',
  overrides: Partial<CorpusReplaySummaryV1> = {},
): CorpusReplaySummaryV1 {
  const descriptor = getCorpusDescriptor(corpusId)!;
  if (corpusId === 'nist-mbe-pmi') {
    return {
      schemaVersion: '1.0.0',
      corpusId,
      metricId: 'X-03',
      pinnedRef: descriptor.pinnedRef,
      manifestChecksumsPinned: true,
      licenseAccepted: true,
      commit: '0eeeae4',
      generatedAtIso: '2026-11-29T07:00:00.000Z',
      hostClass: 'desktop',
      totalModels: descriptor.expectedModelCount,
      passedModels: descriptor.expectedModelCount,
      crashes: 0,
      leakedHandles: 0,
      result: {
        id: 'X-03',
        value: 2.5e-7,
        pass: true,
        unit: 'ratio',
        testCount: descriptor.expectedModelCount,
        passedTestCount: descriptor.expectedModelCount,
        notes: '5/5 valid NIST STEP models; max vol rel 2.50e-7; 0 leaked handles',
      },
      ...overrides,
    };
  }
  if (corpusId === 'abc-step-1000') {
    return {
      schemaVersion: '1.0.0',
      corpusId,
      metricId: 'X-05',
      pinnedRef: descriptor.pinnedRef,
      manifestChecksumsPinned: true,
      licenseAccepted: true,
      commit: '0eeeae4',
      generatedAtIso: '2026-11-29T07:00:00.000Z',
      hostClass: 'desktop',
      totalModels: 1000,
      passedModels: 996,
      crashes: 0,
      leakedHandles: 0,
      result: {
        id: 'X-05',
        value: 99.6,
        pass: true,
        unit: 'pct',
        testCount: 1000,
        passedTestCount: 996,
        notes: '996/1000 ABC STEP models valid & tessellated (99.6%); 0 crashes; peakRSS=1.12GB; 0 leaked handles',
      },
      ...overrides,
    };
  }
  return {
    schemaVersion: '1.0.0',
    corpusId,
    metricId: 'F-02',
    pinnedRef: descriptor.pinnedRef,
    manifestChecksumsPinned: true,
    licenseAccepted: true,
    commit: '0eeeae4',
    generatedAtIso: '2026-11-29T07:00:00.000Z',
    hostClass: 'desktop',
    totalModels: 1725,
    passedModels: 1715,
    crashes: 0,
    leakedHandles: 0,
    result: {
      id: 'F-02',
      value: 99.42,
      pass: true,
      unit: 'pct',
      testCount: 1725,
      passedTestCount: 1715,
      notes:
        '1715/1725 Fusion designs replayed & valid (99.42%; replayed=1725; max vol rel 4.10e-6; 0 crashes; peakRSS=1.35GB; 0 leaked handles)',
    },
    ...overrides,
  };
}

beforeAll(async () => {
  const scriptUrl = pathToFileURL(path.join(KERNEL_DIR, 'scripts', 'run-benchmarks.mjs')).href;
  benchMod = (await import(scriptUrl)) as RunBenchmarksModule;
});

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Wave 11 Pillar 2B Anti-Gaming Benchmark Ingestion (ADR 021)', () => {
  describe('Q-01 StrykerJS mutation ingestion', () => {
    it('ingests a valid fresh MutationSummaryReportV1 with per-package notes', () => {
      const tmpDir = makeTempDir('sjcad-w11-q01-');
      const mutDir = path.join(tmpDir, 'docs', 'benchmarks', 'mutation');
      mkdirSync(mutDir, { recursive: true });
      writeFileSync(
        path.join(mutDir, '2026-11-29-0eeeae4-summary.json'),
        JSON.stringify(makeValidMutationSummary()),
        'utf8',
      );

      const resultsById = new Map<string, MetricResult>();
      const outcome = benchMod.maybeIngestMutationMetric(resultsById, {
        repoRoot: tmpDir,
        mutationDir: mutDir,
        isCommitAncestor: () => true,
        getChangedFiles: () => [],
      });

      expect(outcome.ingested).toBe(true);
      const q01 = resultsById.get('Q-01');
      expect(q01).toBeDefined();
      expect(q01?.value).toBe(60.28);
      expect(q01?.pass).toBe(true);
      expect(q01?.notes).toContain('@sjcad/kernel=60.28%');
      expect(q01?.notes).toContain('combined=61.49%');
      expect(q01?.notes).toContain('@sjcad/horology=75.41%');
    });

    it('rejects runtimeError > 0, Phase 1 totalMutants < 11_000, non-ancestor commit, and stale diff', () => {
      const baseOpts = {
        isCommitAncestor: () => true,
        getChangedFiles: () => [],
      };

      // 1. runtimeError > 0
      const withRuntimeErr = makeValidMutationSummary({ totalRuntimeErrors: 2 });
      expect(benchMod.validateMutationSummary(withRuntimeErr, baseOpts).valid).toBe(false);

      // 2. Phase 1 totalMutants < 11_000 (anti-gaming 1-tiny-file run)
      const tinyRun = makeValidMutationSummary();
      (tinyRun['packages'] as Record<string, Record<string, unknown>>)['@sjcad/kernel']!['totalMutants'] =
        500;
      expect(benchMod.validateMutationSummary(tinyRun, baseOpts).valid).toBe(false);

      // 3. Non-ancestor commit
      expect(
        benchMod.validateMutationSummary(makeValidMutationSummary(), {
          isCommitAncestor: () => false,
          getChangedFiles: () => [],
        }).valid,
      ).toBe(false);

      // 4. Stale diff on mutated globs (rejected by default, allowed ONLY with --allow-stale-mutation)
      const staleOpts = {
        isCommitAncestor: () => true,
        getChangedFiles: () => ['packages/kernel/src/document/document-session.ts'],
      };
      expect(benchMod.validateMutationSummary(makeValidMutationSummary(), staleOpts).valid).toBe(
        false,
      );
      const allowedStale = benchMod.validateMutationSummary(makeValidMutationSummary(), {
        ...staleOpts,
        allowStaleMutation: true,
      });
      expect(allowedStale.valid).toBe(true);
      expect(allowedStale.staleOverrideUsed).toBe(true);

      // 5. allThresholdsPassed === false
      expect(
        benchMod.validateMutationSummary(
          makeValidMutationSummary({ allThresholdsPassed: false }),
          baseOpts,
        ).valid,
      ).toBe(false);
    });

    it('stays honestly unmeasured when no valid summary exists', () => {
      const tmpDir = makeTempDir('sjcad-w11-q01-empty-');
      const resultsById = new Map<string, MetricResult>();
      const outcome = benchMod.maybeIngestMutationMetric(resultsById, {
        repoRoot: tmpDir,
        mutationDir: path.join(tmpDir, 'docs', 'benchmarks', 'mutation'),
      });
      expect(outcome.ingested).toBe(false);
      expect(resultsById.has('Q-01')).toBe(false);
    });
  });

  describe('Q-02 V8 coverage ingestion', () => {
    it('reuses same-commit valid coverage-summary.json and honors --skip-coverage', () => {
      const tmpDir = makeTempDir('sjcad-w11-q02-');
      const covPath = path.join(tmpDir, 'coverage', 'coverage-summary.json');
      mkdirSync(path.dirname(covPath), { recursive: true });
      writeFileSync(covPath, JSON.stringify(makeValidCoverageReport('0eeeae4')), 'utf8');

      // --skip-coverage
      const skippedMap = new Map<string, MetricResult>();
      const skipOutcome = benchMod.maybeIngestCoverageMetric(skippedMap, {
        skipCoverage: true,
        coverageSummaryPath: covPath,
      });
      expect(skipOutcome.skipped).toBe(true);
      expect(skippedMap.has('Q-02')).toBe(false);

      // Same-commit reuse
      let freshRunCount = 0;
      const resultsById = new Map<string, MetricResult>();
      const outcome = benchMod.maybeIngestCoverageMetric(resultsById, {
        repoRoot: tmpDir,
        coverageSummaryPath: covPath,
        currentCommit: '0eeeae4',
        runCoverage: () => {
          freshRunCount += 1;
        },
      });
      expect(freshRunCount).toBe(0);
      expect(outcome.reused).toBe(true);
      expect(outcome.verifyFailed).toBe(false);
      expect(resultsById.get('Q-02')?.value).toBe(87.8);
      expect(resultsById.get('Q-02')?.pass).toBe(true);
    });

    it('rejects stale commit JSON (triggers fresh run) and fails on 0/0 illusion or floor breach', () => {
      const tmpDir = makeTempDir('sjcad-w11-q02-stale-');
      const covPath = path.join(tmpDir, 'coverage', 'coverage-summary.json');
      mkdirSync(path.dirname(covPath), { recursive: true });
      writeFileSync(covPath, JSON.stringify(makeValidCoverageReport('old1234')), 'utf8');

      // Stale commit triggers fresh run
      let freshTriggered = false;
      const resultsById = new Map<string, MetricResult>();
      const outcome = benchMod.maybeIngestCoverageMetric(resultsById, {
        repoRoot: tmpDir,
        coverageSummaryPath: covPath,
        currentCommit: '0eeeae4',
        runCoverage: () => {
          freshTriggered = true;
          writeFileSync(covPath, JSON.stringify(makeValidCoverageReport('0eeeae4')), 'utf8');
        },
      });
      expect(freshTriggered).toBe(true);
      expect(outcome.reused).toBe(false);
      expect(outcome.verifyFailed).toBe(false);

      // 0/0 illusion on a headless package fails even if report.floors.passed was tampered to true!
      const zeroTotalReport = makeValidCoverageReport('0eeeae4');
      zeroTotalReport.packages['@sjcad/cam'].total = makeSummaryBlock(100, 100, 100, 0);
      writeFileSync(covPath, JSON.stringify(zeroTotalReport), 'utf8');

      const failMap = new Map<string, MetricResult>();
      const failOutcome = benchMod.maybeIngestCoverageMetric(failMap, {
        repoRoot: tmpDir,
        coverageSummaryPath: covPath,
        currentCommit: '0eeeae4',
      });
      expect(failOutcome.verifyFailed).toBe(true);
      expect(failMap.get('Q-02')?.pass).toBe(false);

      // 0/0 illusion on a non-type-only @sjcad/app Tier-A module MUST also fail
      const zeroTierAReport = makeValidCoverageReport('0eeeae4');
      zeroTierAReport.app.tierAFiles['packages/app/src/ui/m3-construct-drafts.ts'] = makeSummaryBlock(
        100,
        100,
        100,
        0,
      );
      expect(benchMod.validateCoverageSummary(zeroTierAReport, '0eeeae4').passed).toBe(false);

      // Below-floor combined headless lines (< 87%) MUST fail
      const lowLinesReport = makeValidCoverageReport('0eeeae4', {
        total: makeSummaryBlock(85.0, 76.5, 95.4, 20000),
      });
      expect(benchMod.validateCoverageSummary(lowLinesReport, '0eeeae4').passed).toBe(false);
    });
  });

  describe('Q-04 live ESLint ingestion & anti-gaming guards', () => {
    it('passes cleanly on valid workspace and rejects recreated eslint.baseline.mjs or forbidden eslint-disable', async () => {
      // Real workspace check: 0 forbidden disables
      expect(benchMod.scanForbiddenEslintDisables(REPO_ROOT)).toEqual([]);

      // Clean synthetic workspace
      const cleanRoot = makeTempDir('sjcad-w11-q04-clean-');
      mkdirSync(path.join(cleanRoot, 'packages', 'kernel', 'src'), { recursive: true });
      writeFileSync(
        path.join(cleanRoot, 'packages', 'kernel', 'src', 'ok.ts'),
        '// eslint-disable-next-line @typescript-eslint/no-explicit-any\nexport const x: any = 1;\n',
        'utf8',
      );
      const cleanMap = new Map<string, MetricResult>();
      const cleanOutcome = await benchMod.maybeIngestLintMetric(cleanMap, {
        repoRoot: cleanRoot,
        runLint: async () => ({
          exitCode: 0,
          totalErrors: 0,
          totalWarnings: 0,
          totalFiles: 120,
          parseError: null,
        }),
      });
      expect(cleanOutcome.verifyFailed).toBe(false);
      expect(cleanMap.get('Q-04')?.pass).toBe(true);
      expect(cleanMap.get('Q-04')?.value).toBe(0);
      expect(cleanMap.get('Q-04')?.notes).toMatch(/\d+ ms/);

      // 1. Recreated eslint.baseline.mjs MUST fail Q-04
      writeFileSync(path.join(cleanRoot, 'eslint.baseline.mjs'), 'export default [];\n', 'utf8');
      const baselineMap = new Map<string, MetricResult>();
      const baselineOutcome = await benchMod.maybeIngestLintMetric(baselineMap, {
        repoRoot: cleanRoot,
        runLint: async () => ({
          exitCode: 0,
          totalErrors: 0,
          totalWarnings: 0,
          totalFiles: 120,
          parseError: null,
        }),
      });
      expect(baselineOutcome.baselineExists).toBe(true);
      expect(baselineOutcome.verifyFailed).toBe(true);
      expect(baselineMap.get('Q-04')?.pass).toBe(false);
      expect(baselineMap.get('Q-04')?.value).toBeGreaterThanOrEqual(1);

      // 2. Forbidden eslint-disable targeting no-fallthrough / no-floating-promises / no-misused-promises / blanket disable MUST fail Q-04
      const disableRoot = makeTempDir('sjcad-w11-q04-disable-');
      mkdirSync(path.join(disableRoot, 'packages', 'app', 'src'), { recursive: true });
      writeFileSync(
        path.join(disableRoot, 'packages', 'app', 'src', 'bad.ts'),
        [
          '// eslint-disable-next-line @typescript-eslint/no-floating-promises',
          'void Promise.resolve();',
          '// eslint-disable-next-line no-fallthrough',
          '/* eslint-disable @typescript-eslint/no-misused-promises */',
          '/* eslint-disable */',
        ].join('\n'),
        'utf8',
      );
      const disableMap = new Map<string, MetricResult>();
      const disableOutcome = await benchMod.maybeIngestLintMetric(disableMap, {
        repoRoot: disableRoot,
        runLint: async () => ({
          exitCode: 0,
          totalErrors: 0,
          totalWarnings: 0,
          totalFiles: 1,
          parseError: null,
        }),
      });
      expect(disableOutcome.forbiddenDisables).toHaveLength(4);
      expect(disableOutcome.verifyFailed).toBe(true);
      expect(disableMap.get('Q-04')?.pass).toBe(false);

      // 3. Non-zero ESLint warning or error MUST fail Q-04
      const warnRoot = makeTempDir('sjcad-w11-q04-warn-');
      const warnMap = new Map<string, MetricResult>();
      const warnOutcome = await benchMod.maybeIngestLintMetric(warnMap, {
        repoRoot: warnRoot,
        runLint: async () => ({
          exitCode: 1,
          totalErrors: 0,
          totalWarnings: 2,
          totalFiles: 10,
          parseError: null,
        }),
      });
      expect(warnOutcome.verifyFailed).toBe(true);
      expect(warnMap.get('Q-04')?.pass).toBe(false);
      expect(warnMap.get('Q-04')?.value).toBe(2);
    });
  });

  describe('Q-05 Layer 2 hands-on visual verification ingestion', () => {
    it('skips honestly as BLOCKED on CI or without DISPLAY/WAYLAND_DISPLAY', () => {
      const tmpDir = makeTempDir('sjcad-w11-q05-ci-');
      const summaryPath = path.join(tmpDir, 'latest-results.json');
      writeFileSync(summaryPath, JSON.stringify(makeValidHandsOnSummary()), 'utf8');

      const ciMap = new Map<string, MetricResult>();
      const ciOut = benchMod.maybeIngestHandsOnMetric(ciMap, {
        hostClass: 'ci',
        env: { DISPLAY: ':0' },
        candidatePaths: [summaryPath],
      });
      expect(ciOut.ingested).toBe(false);
      expect(ciOut.status).toBe('BLOCKED');
      expect(ciMap.has('Q-05')).toBe(false);

      const noDisplayMap = new Map<string, MetricResult>();
      const noDisplayOut = benchMod.maybeIngestHandsOnMetric(noDisplayMap, {
        hostClass: 'desktop',
        env: {},
        candidatePaths: [summaryPath],
      });
      expect(noDisplayOut.ingested).toBe(false);
      expect(noDisplayOut.status).toBe('BLOCKED');
      expect(noDisplayMap.has('Q-05')).toBe(false);
    });

    it('ingests valid desktop HandsOnSummaryV1 and rejects partial runs, weakened tolerances, missing PROVED_FAIL, or stale diff', () => {
      const tmpDir = makeTempDir('sjcad-w11-q05-desktop-');
      const summaryPath = path.join(tmpDir, 'latest-results.json');
      writeFileSync(summaryPath, JSON.stringify(makeValidHandsOnSummary()), 'utf8');

      const okMap = new Map<string, MetricResult>();
      const okOut = benchMod.maybeIngestHandsOnMetric(okMap, {
        hostClass: 'desktop',
        env: { DISPLAY: ':0' },
        candidatePaths: [summaryPath],
        minScriptsDiscovered: 14,
        isCommitAncestor: () => true,
        getChangedFiles: () => [],
      });
      expect(okOut.ingested).toBe(true);
      expect(okMap.get('Q-05')?.value).toBe(100);
      expect(okMap.get('Q-05')?.pass).toBe(true);

      const validOpts = {
        minScriptsDiscovered: 14,
        proveFailurePaths: [],
        isCommitAncestor: () => true,
        getChangedFiles: () => [],
      };

      // Weakened threshold
      expect(
        benchMod.validateHandsOnSummary(makeValidHandsOnSummary({ threshold: 0.25 }), validOpts)
          .valid,
      ).toBe(false);
      // Weakened maxDiffPixelRatio
      expect(
        benchMod.validateHandsOnSummary(
          makeValidHandsOnSummary({ maxDiffPixelRatio: 0.01 }),
          validOpts,
        ).valid,
      ).toBe(false);
      // Partial scripts (--script=14 filter)
      expect(
        benchMod.validateHandsOnSummary(
          makeValidHandsOnSummary({ scriptsExecuted: 1, scriptsDiscovered: 14 }),
          validOpts,
        ).valid,
      ).toBe(false);
      // Missing PROVED_FAIL proof
      expect(
        benchMod.validateHandsOnSummary(
          makeValidHandsOnSummary({ proveFailureProof: undefined }),
          validOpts,
        ).valid,
      ).toBe(false);
      // Stale app/handson diff
      expect(
        benchMod.validateHandsOnSummary(makeValidHandsOnSummary(), {
          ...validOpts,
          getChangedFiles: () => ['packages/app/src/main.ts'],
        }).valid,
      ).toBe(false);
      // Zero-hook violation / NEW step / console error
      expect(
        benchMod.validateHandsOnSummary(
          makeValidHandsOnSummary({ zeroHookGuardPassed: false, zeroHookViolations: 1 }),
          validOpts,
        ).valid,
      ).toBe(false);
      expect(
        benchMod.validateHandsOnSummary(
          makeValidHandsOnSummary({ newCount: 1, passCount: 63 }),
          validOpts,
        ).valid,
      ).toBe(false);
      expect(
        benchMod.validateHandsOnSummary(
          makeValidHandsOnSummary({ consoleErrorCount: 1 }),
          validOpts,
        ).valid,
      ).toBe(false);
    });
  });

  describe('E-02 3-OS cross-platform determinism ingestion', () => {
    it('prevents alphabetical SHA overwrite and ingests valid commit-stamped 3-OS summary', () => {
      const tmpDir = makeTempDir('sjcad-w11-e02-');
      // Older commit with alphabetically LATER SHA ("e3f1e0b") and mismatching hash
      const oldSummary: CrossOsDeterminismSummaryV1 = {
        schemaVersion: '1.0.0',
        commit: 'e3f1e0b',
        generatedAtIso: '2026-11-26T00:00:00.000Z',
        fixtureId: 'default-box-20x30x40-machining-v1',
        artifacts: [
          makeCrossOsArtifact('linux', {
            commit: 'e3f1e0b',
            generatedAtIso: '2026-11-26T00:00:00.000Z',
          }),
          makeCrossOsArtifact('darwin', {
            commit: 'e3f1e0b',
            generatedAtIso: '2026-11-26T00:00:00.000Z',
            svgSha256: makeHex64('f'),
          }),
          makeCrossOsArtifact('win32', {
            commit: 'e3f1e0b',
            generatedAtIso: '2026-11-26T00:00:00.000Z',
          }),
        ],
        comparison: {
          complete: true,
          verifiedPlatforms: ['linux', 'darwin', 'win32'],
          missingPlatforms: [],
          allHashesMatch: false,
          pass: false,
          notes: 'old mismatch',
        },
      };
      // Newer commit with alphabetically EARLIER SHA ("36110ef") and all 3 OSes matching
      const newSummary: CrossOsDeterminismSummaryV1 = {
        schemaVersion: '1.0.0',
        commit: '36110ef',
        generatedAtIso: '2026-11-29T07:00:00.000Z',
        fixtureId: 'default-box-20x30x40-machining-v1',
        artifacts: [
          makeCrossOsArtifact('linux', { commit: '36110ef' }),
          makeCrossOsArtifact('darwin', { commit: '36110ef' }),
          makeCrossOsArtifact('win32', { commit: '36110ef' }),
        ],
        comparison: {
          complete: true,
          verifiedPlatforms: ['linux', 'darwin', 'win32'],
          missingPlatforms: [],
          allHashesMatch: true,
          pass: true,
          notes: 'new match',
        },
      };
      writeFileSync(path.join(tmpDir, 'e02-summary-e3f1e0b.json'), JSON.stringify(oldSummary));
      writeFileSync(path.join(tmpDir, 'e02-summary-36110ef.json'), JSON.stringify(newSummary));

      const resultsById = new Map<string, MetricResult>();
      const cmp = benchMod.maybeIngestCrossOsDeterminism(resultsById, null, {
        crossOsDir: tmpDir,
        preferredCommit: '36110ef',
      });
      expect(cmp?.complete).toBe(true);
      expect(cmp?.pass).toBe(true);
      expect(resultsById.get('E-02')?.value).toBe(100);
      expect(resultsById.get('E-02')?.pass).toBe(true);
      expect(resultsById.get('E-02')?.notes).toContain('36110ef');
    });

    it('rejects mixed-commit artifacts and stays honestly unmeasured when incomplete', () => {
      const tmpDir = makeTempDir('sjcad-w11-e02-mixed-');
      writeFileSync(
        path.join(tmpDir, 'e02-determinism-linux-aaa1111.json'),
        JSON.stringify(makeCrossOsArtifact('linux', { commit: 'aaa1111' })),
      );
      writeFileSync(
        path.join(tmpDir, 'e02-determinism-darwin-bbb2222.json'),
        JSON.stringify(makeCrossOsArtifact('darwin', { commit: 'bbb2222' })),
      );
      writeFileSync(
        path.join(tmpDir, 'e02-determinism-win32-ccc3333.json'),
        JSON.stringify(makeCrossOsArtifact('win32', { commit: 'ccc3333' })),
      );

      const resultsById = new Map<string, MetricResult>();
      const cmp = benchMod.maybeIngestCrossOsDeterminism(resultsById, null, {
        crossOsDir: tmpDir,
      });
      expect(cmp?.complete).toBe(false);
      expect(resultsById.has('E-02')).toBe(false);
    });
  });

  describe('X-03, X-05, F-02 out-of-git corpora ingestion', () => {
    it('stays honestly unmeasured with zero network calls when uncached and no summaries exist', async () => {
      const tmpDir = makeTempDir('sjcad-w11-corpora-empty-');
      const resultsById = new Map<string, MetricResult>();
      const outcome = await benchMod.maybeIngestCachedCorpora(resultsById, {
        corpusCacheDir: path.join(tmpDir, '.corpus-cache'),
        corporaSummaryDir: path.join(tmpDir, 'docs', 'benchmarks', 'corpora'),
      });
      expect(outcome.verifyFailed).toBe(false);
      expect(resultsById.size).toBe(0);
      expect(outcome.entries.every((e) => e.status === 'skipped')).toBe(true);
    });

    it('ingests verified commit-fresh committed summaries for X-03, X-05, and F-02', async () => {
      const tmpDir = makeTempDir('sjcad-w11-corpora-ok-');
      const summaryDir = path.join(tmpDir, 'docs', 'benchmarks', 'corpora');
      mkdirSync(summaryDir, { recursive: true });
      writeFileSync(
        path.join(summaryDir, 'nist-mbe-pmi-summary.json'),
        JSON.stringify(makeValidCorpusSummary('nist-mbe-pmi')),
      );
      writeFileSync(
        path.join(summaryDir, 'abc-step-1000-summary.json'),
        JSON.stringify(makeValidCorpusSummary('abc-step-1000')),
      );
      writeFileSync(
        path.join(summaryDir, 'fusion360-gallery-summary.json'),
        JSON.stringify(makeValidCorpusSummary('fusion360-gallery')),
      );

      const resultsById = new Map<string, MetricResult>();
      const outcome = await benchMod.maybeIngestCachedCorpora(resultsById, {
        corpusCacheDir: path.join(tmpDir, '.corpus-cache'),
        corporaSummaryDir: summaryDir,
        isCommitAncestor: () => true,
        getChangedFiles: () => [],
      });
      expect(outcome.verifyFailed).toBe(false);
      expect(resultsById.get('X-03')?.pass).toBe(true);
      expect(resultsById.get('X-05')?.pass).toBe(true);
      expect(resultsById.get('F-02')?.pass).toBe(true);
    });

    it('rejects unpinned, unlicensed, subset, crashing, self-compared, and stale corpus summaries', () => {
      const cleanGit = { isCommitAncestor: () => true, getChangedFiles: () => [] };
      const x03Desc = getCorpusDescriptor('nist-mbe-pmi')!;
      const x05Desc = getCorpusDescriptor('abc-step-1000')!;
      const f02Desc = getCorpusDescriptor('fusion360-gallery')!;

      // Unpinned checksums
      expect(
        benchMod.validateCorpusReplaySummary(
          makeValidCorpusSummary('nist-mbe-pmi', { manifestChecksumsPinned: false }),
          x03Desc,
          cleanGit,
        ).valid,
      ).toBe(false);

      // License not accepted
      expect(
        benchMod.validateCorpusReplaySummary(
          makeValidCorpusSummary('abc-step-1000', { licenseAccepted: false }),
          x05Desc,
          cleanGit,
        ).valid,
      ).toBe(false);

      // X-05 subset (< 1000 models) and crash > 0
      expect(
        benchMod.validateCorpusReplaySummary(
          makeValidCorpusSummary('abc-step-1000', { totalModels: 50, passedModels: 50 }),
          x05Desc,
          cleanGit,
        ).valid,
      ).toBe(false);
      expect(
        benchMod.validateCorpusReplaySummary(
          makeValidCorpusSummary('abc-step-1000', { crashes: 1 }),
          x05Desc,
          cleanGit,
        ).valid,
      ).toBe(false);
      // ADR 021 §7: honestly failing X-05 summary with crashes > 0 ingests as valid empirical FAIL
      const honestFailX05 = makeValidCorpusSummary('abc-step-1000', {
        passedModels: 966,
        crashes: 8,
      });
      expect(
        benchMod.validateCorpusReplaySummary(
          {
            ...honestFailX05,
            result: {
              ...honestFailX05.result,
              value: 96.6,
              pass: false,
              passedTestCount: 966,
            },
          },
          x05Desc,
          cleanGit,
        ).valid,
      ).toBe(true);

      // F-02 subset (< 1725) and self-comparison loophole (replayed < passedModels)
      expect(
        benchMod.validateCorpusReplaySummary(
          makeValidCorpusSummary('fusion360-gallery', { totalModels: 100, passedModels: 100 }),
          f02Desc,
          cleanGit,
        ).valid,
      ).toBe(false);
      const loopholeF02 = makeValidCorpusSummary('fusion360-gallery');
      const loopholeWithBadReplay = {
        ...loopholeF02,
        result: {
          ...loopholeF02.result,
          notes: '1715/1725 Fusion designs replayed & valid (99.42%; replayed=100; 0 crashes)',
        },
      };
      expect(benchMod.validateCorpusReplaySummary(loopholeWithBadReplay, f02Desc, cleanGit).valid).toBe(
        false,
      );

      // Stale kernel/adapter diff invalidates committed summary
      expect(
        benchMod.validateCorpusReplaySummary(makeValidCorpusSummary('nist-mbe-pmi'), x03Desc, {
          isCommitAncestor: () => true,
          getChangedFiles: () => ['packages/kernel/src/adapter/occt-wasm-kernel.ts'],
        }).valid,
      ).toBe(false);

      // P-13 leak and tampered pass=true on failing value rejected
      expect(
        benchMod.validateCorpusReplaySummary(
          makeValidCorpusSummary('nist-mbe-pmi', { leakedHandles: 1 }),
          x03Desc,
          cleanGit,
        ).valid,
      ).toBe(false);
      const tamperedX05 = makeValidCorpusSummary('abc-step-1000');
      expect(
        benchMod.validateCorpusReplaySummary(
          {
            ...tamperedX05,
            result: { ...tamperedX05.result, value: 95.0, pass: true },
          },
          x05Desc,
          cleanGit,
        ).valid,
      ).toBe(false);
    });

    it('reuses exact-HEAD summary with --use-cached-corpora-summary when local cache is populated', async () => {
      const tmpDir = makeTempDir('sjcad-w11-corpora-cached-');
      const cacheDir = path.join(tmpDir, '.corpus-cache');
      const summaryDir = path.join(tmpDir, 'docs', 'benchmarks', 'corpora');
      mkdirSync(path.join(cacheDir, 'nist-mbe-pmi'), { recursive: true });
      mkdirSync(summaryDir, { recursive: true });
      writeFileSync(path.join(cacheDir, 'nist-mbe-pmi', 'sample.stp'), 'ISO-10303-21;\nEND-ISO-10303-21;\n');
      writeFileSync(
        path.join(summaryDir, 'nist-mbe-pmi-summary.json'),
        JSON.stringify(makeValidCorpusSummary('nist-mbe-pmi', { commit: '0eeeae4' })),
      );

      let replayCalls = 0;
      const resultsById = new Map<string, MetricResult>();
      const outcome = await benchMod.maybeIngestCachedCorpora(resultsById, {
        corpusCacheDir: cacheDir,
        corporaSummaryDir: summaryDir,
        useCachedCorporaSummary: true,
        currentCommit: '0eeeae4',
        isCommitAncestor: () => true,
        getChangedFiles: () => [],
        replayFn: async () => {
          replayCalls += 1;
          return { entries: [], results: [], verifyFailed: false };
        },
      });
      expect(replayCalls).toBe(0);
      expect(outcome.verifyFailed).toBe(false);
      expect(resultsById.get('X-03')?.pass).toBe(true);
    });
  });

  describe('CLI flag parsing & subprocess help', () => {
    it(
      'parses Wave 11 flags and emits help cleanly without running main on import',
      () => {
        const parsed = benchMod.parseArgs([
          '--no-write',
          '--skip-coverage',
          '--allow-stale-mutation',
          '--use-cached-corpora-summary',
        ]);
        expect(parsed.noWrite).toBe(true);
        expect(parsed.skipCoverage).toBe(true);
        expect(parsed.allowStaleMutation).toBe(true);
        expect(parsed.useCachedCorporaSummary).toBe(true);

        const res = spawnSync(
          process.execPath,
          [path.join(KERNEL_DIR, 'scripts', 'run-benchmarks.mjs'), '--help'],
          { cwd: REPO_ROOT, encoding: 'utf8' },
        );
        expect(res.status).toBe(0);
        expect(res.stdout).toContain('--skip-coverage');
        expect(res.stdout).toContain('--allow-stale-mutation');
        expect(res.stdout).toContain('--use-cached-corpora-summary');
      },
      30_000,
    );
  });

  describe('Wave 11 bench modules edge-case coverage (fusion-gallery-translator & cross-os-determinism)', () => {
    it('covers Fusion 360 Gallery translator geometry modes, rational NURBS, ellipses, arcs, and honest rejection paths', () => {
      expect(isFusionGalleryDesignJson(null)).toBe(false);
      expect(isFusionGalleryDesignJson({ sequence: [], entities: [] })).toBe(false);
      expect(translateFusionGalleryDesign({}, { unitScaleToMm: 0 }).ok).toBe(false);
      expect(translateFusionGalleryDesign('bad').ok).toBe(false);
      expect(translateFusionGalleryDesign({ sequence: [], entities: {} }).ok).toBe(false);

      // Complex valid design: inclined world-space plane, left-handed transform, Ellipse3D,
      // EllipticalArc3D (start/end points), rational NurbsCurve3D (omitted outer knots + uniform knots),
      // Arc3D fallback + full-circle Arc3D + CW outer loop reversal + ThroughAll + TwoSides + Symmetric WholeLength
      const ellipseAndNurbsDesign = {
        sequence: [
          { index: 0, type: 'Sketch', entity: 'sk1' },
          { index: 1, type: 'ExtrudeFeature', entity: 'ext1' },
          { index: 2, type: 'ExtrudeFeature', entity: 'ext2' },
          { index: 3, type: 'ExtrudeFeature', entity: 'ext3' },
        ],
        entities: {
          sk1: {
            type: 'Sketch',
            transform: {
              origin: { x: 0, y: 0, z: 2 },
              x_axis: { x: 1, y: 0, z: 0 },
              y_axis: { x: 0, y: 1, z: 0 },
              z_axis: { x: 0, y: 0, z: -1 }, // left-handed -> handednessSign = -1
            },
            profiles: {
              pEllipse: {
                loops: [
                  {
                    is_outer: true,
                    profile_curves: [
                      {
                        type: 'Ellipse3D',
                        center_point: { x: 0, y: 0, z: 2 },
                        major_radius: 2,
                        minor_radius: 1,
                        major_axis: { x: 1, y: 0, z: 0 },
                        normal: { x: 0, y: 0, z: -1 },
                      },
                    ],
                  },
                  {
                    is_outer: false,
                    profile_curves: [
                      {
                        type: 'Arc3D',
                        center_point: { x: 0, y: 0, z: 2 },
                        radius: 0.3,
                        start_point: { x: 0.3, y: 0, z: 2 },
                        end_point: { x: 0.3, y: 0, z: 2 },
                        start_angle: 0,
                        end_angle: 2 * Math.PI,
                      },
                    ],
                  },
                ],
              },
              pNurbs: {
                loops: [
                  {
                    is_outer: true,
                    profile_curves: [
                      // Reversed CW loop with rational NURBS (n+p-1 knots) + uniform NURBS + EllipticalArc3D + fallback Arc3D
                      {
                        type: 'Line3D',
                        start_point: { x: 0, y: 1, z: 2 },
                        end_point: { x: 0, y: 0, z: 2 },
                      },
                      {
                        type: 'NurbsCurve3D',
                        degree: 2,
                        control_points: [
                          { x: 0, y: 0, z: 2 },
                          { x: 1, y: -0.2, z: 2 },
                          { x: 2, y: 0, z: 2 },
                        ],
                        knots: [0, 0, 1, 1], // n + p - 1 = 4
                        weights: [1, 0.8, 1],
                        start_point: { x: 0, y: 0, z: 2 },
                        end_point: { x: 2, y: 0, z: 2 },
                      },
                      {
                        type: 'Arc3D',
                        center_point: { x: 2, y: 0.5, z: 2 },
                        radius: 0.5,
                        start_point: { x: 2, y: 0, z: 2 },
                        end_point: { x: 2, y: 1, z: 2 },
                        normal: { x: 0, y: 0, z: 1 },
                      },
                      {
                        type: 'NurbsCurve3D',
                        degree: 2,
                        control_points: [
                          { x: 2, y: 1, z: 2 },
                          { x: 1, y: 1.2, z: 2 },
                          { x: 0, y: 1, z: 2 },
                        ],
                      },
                    ],
                  },
                ],
              },
              pEllArc: {
                loops: [
                  {
                    is_outer: true,
                    profile_curves: [
                      {
                        type: 'EllipticalArc3D',
                        center_point: { x: 0, y: 0, z: 2 },
                        major_radius: 1,
                        minor_radius: 0.5,
                        major_axis: { x: 1, y: 0, z: 0 },
                        start_point: { x: 1, y: 0, z: 2 },
                        end_point: { x: -1, y: 0, z: 2 },
                      },
                      {
                        type: 'Line3D',
                        start_point: { x: -1, y: 0, z: 2 },
                        end_point: { x: 1, y: 0, z: 2 },
                      },
                    ],
                  },
                ],
              },
            },
          },
          ext1: {
            type: 'ExtrudeFeature',
            operation: 'NewComponentFeatureOperation',
            extent_type: 'TwoSidesFeatureExtentType',
            start_extent: { type: 'OffsetStartDefinition', offset: { value: 0.5 } },
            extent_one: { type: 'DistanceExtentDefinition', distance: 1.0, taper_angle: 0.02 },
            extent_two: { type: 'ThroughAllExtentDefinition' },
            profiles: [{ sketch: 'sk1', profile: 'pEllipse' }],
          },
          ext2: {
            type: 'ExtrudeFeature',
            operation: 'IntersectFeatureOperation',
            extent_type: 'SymmetricFeatureExtentType',
            symmetric_measurement: 'WholeLength',
            extent_one: { type: 'DistanceExtentDefinition', distance: { value: 2.0 } },
            profiles: [{ sketch: 'sk1', profile: 'pNurbs' }],
          },
          ext3: {
            type: 'ExtrudeFeature',
            operation: 'JoinFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: { value: 1.0 } },
            profiles: [{ sketch: 'sk1', profile: 'pEllArc' }],
          },
        },
      };

      const okRes = translateFusionGalleryDesign(ellipseAndNurbsDesign);
      expect(okRes.ok).toBe(true);
      expect(okRes.ops).toHaveLength(3);
      expect(okRes.ops[0]?.distanceOneMm).toBe(-10); // handednessSign = -1
      expect(okRes.ops[0]?.startOffsetMm).toBe(-5);
      expect(okRes.ops[1]?.symmetricWholeLength).toBe(true);

      // Analytical signed area on circle hole + multi-segment loop
      expect(
        computeAnalyticalLoopSignedArea([
          { kind: 'circle', sourceEntityId: 'c', center: [0, 0], radius: 2, ccw: false },
        ]),
      ).toBeCloseTo(-4 * Math.PI, 8);

      // Exhaustive dishonest/malformed input rejection checks (every branch records unsupportedReasons)
      const malformedDesign = {
        sequence: [
          { type: 'ExtrudeFeature', entity: 'missing' },
          { type: 'FilletFeature', entity: 'fil1' },
          { type: 'ExtrudeFeature', entity: 'badOp' },
          { type: 'ExtrudeFeature', entity: 'badExtType' },
          { type: 'ExtrudeFeature', entity: 'badStartOff' },
          { type: 'ExtrudeFeature', entity: 'badStartType' },
          { type: 'ExtrudeFeature', entity: 'badExtOne' },
          { type: 'ExtrudeFeature', entity: 'badExtTwo' },
          { type: 'ExtrudeFeature', entity: 'noProfiles' },
          { type: 'ExtrudeFeature', entity: 'missingSketch' },
          { type: 'ExtrudeFeature', entity: 'badTransform' },
          { type: 'ExtrudeFeature', entity: 'missingProf' },
          { type: 'ExtrudeFeature', entity: 'emptyLoops' },
          { type: 'ExtrudeFeature', entity: 'badCurves' },
          { type: 'ExtrudeFeature', entity: 'badCurves2' },
          { type: 'ExtrudeFeature', entity: 'badCurves3' },
          { type: 'ExtrudeFeature', entity: 'badCurves4' },
          { type: 'ExtrudeFeature', entity: 'badCurves5' },
          { type: 'ExtrudeFeature', entity: 'openLoop' },
          { type: 'ExtrudeFeature', entity: 'mixedCircle' },
          { type: 'ExtrudeFeature', entity: 'zeroOuter' },
          { type: 'ExtrudeFeature', entity: 'negNetArea' },
        ],
        entities: {
          fil1: { type: 'FilletFeature' },
          badOp: { type: 'ExtrudeFeature', operation: 'UnknownOp', extent_type: 'OneSideFeatureExtentType' },
          badExtType: { type: 'ExtrudeFeature', operation: 'NewBodyFeatureOperation', extent_type: 'BadExt' },
          badStartOff: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            start_extent: { type: 'OffsetStartDefinition' },
          },
          badStartType: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            start_extent: { type: 'FromEntityStartDefinition' },
          },
          badExtOne: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'ToEntityExtentDefinition' },
          },
          badExtTwo: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'TwoSidesFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
          },
          noProfiles: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [],
          },
          missingSketch: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'nope', profile: 'p' }],
          },
          skDeg: {
            type: 'Sketch',
            transform: { x_axis: { x: 0, y: 0, z: 0 }, y_axis: { x: 0, y: 1, z: 0 } },
            profiles: {},
          },
          badTransform: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skDeg', profile: 'p' }],
          },
          skBase: {
            type: 'Sketch',
            profiles: {
              empty: { loops: [] },
              badLine: { loops: [{ is_outer: true, profile_curves: [{ type: 'Line3D' }] }] },
              badCircle: { loops: [{ is_outer: true, profile_curves: [{ type: 'Circle3D', center_point: { x: 0, y: 0, z: 0 }, radius: -1 }] }] },
              badArc: { loops: [{ is_outer: true, profile_curves: [{ type: 'Arc3D' }] }] },
              badEllipse: { loops: [{ is_outer: true, profile_curves: [{ type: 'Ellipse3D', center_point: { x: 0, y: 0, z: 0 }, major_radius: 0, minor_radius: 1 }] }] },
              badNurbs: { loops: [{ is_outer: true, profile_curves: [{ type: 'NurbsCurve3D', control_points: [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }], knots: [0, 1] }] }] },
              open: {
                loops: [
                  {
                    is_outer: true,
                    profile_curves: [
                      { type: 'Line3D', start_point: { x: 0, y: 0, z: 0 }, end_point: { x: 1, y: 0, z: 0 } },
                      { type: 'Line3D', start_point: { x: 5, y: 5, z: 0 }, end_point: { x: 6, y: 5, z: 0 } },
                    ],
                  },
                ],
              },
              mixed: {
                loops: [
                  {
                    is_outer: true,
                    profile_curves: [
                      { type: 'Circle3D', center_point: { x: 0, y: 0, z: 0 }, radius: 1 },
                      { type: 'Line3D', start_point: { x: 0, y: 0, z: 0 }, end_point: { x: 1, y: 0, z: 0 } },
                    ],
                  },
                ],
              },
              onlyHole: {
                loops: [
                  {
                    is_outer: false,
                    profile_curves: [{ type: 'Circle3D', center_point: { x: 0, y: 0, z: 0 }, radius: 1 }],
                  },
                ],
              },
              hugeHole: {
                loops: [
                  {
                    is_outer: true,
                    profile_curves: [{ type: 'Circle3D', center_point: { x: 0, y: 0, z: 0 }, radius: 1 }],
                  },
                  {
                    is_outer: false,
                    profile_curves: [{ type: 'Circle3D', center_point: { x: 0, y: 0, z: 0 }, radius: 2 }],
                  },
                ],
              },
            },
          },
          missingProf: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'doesNotExist' }],
          },
          emptyLoops: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'empty' }],
          },
          badCurves: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'badLine' }],
          },
          badCurves2: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'badCircle' }],
          },
          badCurves3: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'badArc' }],
          },
          badCurves4: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'badEllipse' }],
          },
          badCurves5: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'badNurbs' }],
          },
          openLoop: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'open' }],
          },
          mixedCircle: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'mixed' }],
          },
          zeroOuter: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'onlyHole' }],
          },
          negNetArea: {
            type: 'ExtrudeFeature',
            operation: 'NewBodyFeatureOperation',
            extent_type: 'OneSideFeatureExtentType',
            extent_one: { type: 'DistanceExtentDefinition', distance: 1 },
            profiles: [{ sketch: 'skBase', profile: 'hugeHole' }],
          },
        },
      };

      const badRes = translateFusionGalleryDesign(malformedDesign);
      expect(badRes.ok).toBe(false);
      expect(badRes.ops).toHaveLength(0);
      expect(badRes.unsupportedReasons.length).toBeGreaterThanOrEqual(20);
    });

    it('covers cross-os-determinism error branches, tiebreakers, and Markdown rendering', () => {
      expect(selectLatestCrossOsCommitArtifacts([])).toEqual([]);
      expect(compareCrossOsDeterminismReports([]).complete).toBe(false);

      const badArtifacts: CrossOsDeterminismArtifact[] = [
        makeCrossOsArtifact('linux', {
          commit: 'unknown',
          os: '',
          stepAp214Sha256: 'bad',
          svgSha256: 'bad',
          stepAp214Bytes: 0,
          chromiumRunsIdentical: false,
          matchesNodeKernel: false,
        }),
        makeCrossOsArtifact('darwin', {
          commit: 'bbb2222',
          os: 'Linux spoof',
          fixtureId: 'other-fixture',
          stepAp214Bytes: 99999,
        }),
        makeCrossOsArtifact('win32', {
          commit: 'ccc3333',
          os: 'Linux spoof',
          svgSha256: makeHex64('f'),
        }),
      ];

      const cmp = compareCrossOsDeterminismReports(badArtifacts, {
        requireSameCommit: true,
        requireSvgDxf: true,
      });
      expect(cmp.complete).toBe(true);
      expect(cmp.pass).toBe(false);
      expect(cmp.notes).toContain('FAILED');

      const md = renderCrossOsDeterminismMarkdown({
        schemaVersion: '1.0.0',
        commit: '0eeeae4',
        generatedAtIso: '2026-11-29T07:00:00.000Z',
        fixtureId: 'default-box-20x30x40-machining-v1',
        artifacts: badArtifacts,
        comparison: cmp,
      });
      expect(md).toContain('SJ Cad E-02 Cross-OS Determinism Summary — FAIL');
      expect(md).toContain('| `linux` |');
    });
  });
});
