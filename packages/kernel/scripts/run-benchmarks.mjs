#!/usr/bin/env node

/**
 * SJ Cad Competitive Benchmark & Scorecard Runner (ADR 011)
 *
 * Executes:
 *   1. Vitest deterministic unit/verification suites across all headless domain packages
 *      (`packages/kernel`, `packages/interchange`, `packages/leather`, `packages/horology`,
 *      `packages/assembly`, `packages/cam`), including `INFRA-BENCH-2` robustness & PDQ suites
 *      and Wave 1 domain/interchange/sketch ADR 011 suites
 *   2. Timed performance benchmark suite (`tests/bench-perf.ts`: S-05, S-06, P-02 Node, P-03..P-08, P-16)
 *      plus any optional Vitest `.bench.ts` files
 *   3. Optional `P-18` Brotli q=11 bundle-size ingestion (`scripts/check-bundle-size.mjs --json`)
 *      when both the script and `packages/app/dist/assets/` are present
 *   4. Optional Playwright E2E ingestion (`E-03`, `E-05`) when built `packages/app/dist/assets/` exists
 *   5. Optional local-cache external corpus replay (`scripts/replay-corpora.mjs` for `F-02`, `X-03`,
 *      `X-05` when `.corpus-cache/` is populated; skipped cleanly without fabricating passes when uncached)
 *   6. Host-class-isolated `> 25%` median regression check (`src/bench/regression.ts`)
 *
 * Exit code policy (ADR 011 §2):
 *   - Writes the JSON report & `docs/benchmarks/SCORECARD.md` (unless `--no-write`) even when
 *     provisional `[C]` timed `bench` metrics honestly record `pass: false` against desktop budgets.
 *   - Exits non-zero ONLY when:
 *     (a) a deterministic `verify` gate fails (Vitest suite failure or `P-18` over-budget),
 *     (b) a timed benchmark throws (e.g. `P-13` handle leak or invalid geometry), or
 *     (c) CI regression checking (`hostClass === 'ci'` or `--check-regression`) detects a
 *         `> 25%` median regression against the latest prior stored baseline for the same `hostClass`.
 */

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Allow Node's native TypeScript execution to resolve TS modules imported with `.js` specifiers.
const TS_HOOK_KEY = Symbol.for('sjcad.tsJsResolveHookRegistered');
if (typeof registerHooks === 'function' && !globalThis[TS_HOOK_KEY]) {
  globalThis[TS_HOOK_KEY] = true;
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (
        (specifier.startsWith('./') || specifier.startsWith('../')) &&
        specifier.endsWith('.js') &&
        typeof context.parentURL === 'string' &&
        context.parentURL.startsWith('file://')
      ) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const tsCandidate = path.resolve(parentDir, `${specifier.slice(0, -3)}.ts`);
        if (existsSync(tsCandidate)) {
          return {
            url: pathToFileURL(tsCandidate).href,
            shortCircuit: true,
          };
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

const {
  compareCrossOsDeterminismReports,
  selectLatestCrossOsCommitArtifacts,
} = await import('../src/bench/cross-os-determinism.ts');
const {
  CORPUS_IDS,
  DEFAULT_CORPUS_CACHE_DIR,
  getCorpusDescriptor,
} = await import('../src/bench/corpus-manifest.ts');
const { METRIC_REGISTRY, getMetricSpec } = await import('../src/bench/metric-registry.ts');
const { createBenchmarkReport, serializeBenchmarkReport } = await import(
  '../src/bench/report-schema.ts'
);
const {
  compareBenchmarkRegression,
  DEFAULT_MAX_REGRESSION_RATIO,
  selectLatestBaselineReport,
} = await import('../src/bench/regression.ts');
const { renderScorecardMarkdown } = await import('../src/bench/scorecard.ts');
const { buildCorpusReplaySummary, replayAllCachedCorpora } = await import('./replay-corpora.mjs');
const { evaluateCoverageFloors } = await import('../../../scripts/run-coverage.mjs');
const { MUTATION_PACKAGES, summarizeMutationReports } = await import(
  '../../../scripts/run-mutation-summary.mjs'
);
const { LINT_GROUPS } = await import('../../../scripts/run-lint.mjs');

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const SCRIPT_DIR = path.dirname(SCRIPT_PATH);
const KERNEL_DIR = path.resolve(SCRIPT_DIR, '..');
const REPO_ROOT = path.resolve(KERNEL_DIR, '../..');

/** Headless workspace packages whose Vitest suites emit ADR 011 metric results. */
const HEADLESS_VITEST_PACKAGES = [
  { name: '@sjcad/kernel', relDir: 'packages/kernel' },
  { name: '@sjcad/interchange', relDir: 'packages/interchange' },
  { name: '@sjcad/leather', relDir: 'packages/leather' },
  { name: '@sjcad/horology', relDir: 'packages/horology' },
  { name: '@sjcad/assembly', relDir: 'packages/assembly' },
  { name: '@sjcad/cam', relDir: 'packages/cam' },
];

const METRIC_ID_START_RE = /^([KSFULAHXCPDEQ]-\d{2})(?=$|[\s:–—-])/;
const EXPLICIT_VALUE_RE = /\[value=([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\]/;

/** Deterministic INFRA-BENCH-2 robustness & PDQ Vitest verify suites tracked explicitly. */
const DETERMINISTIC_INFRA_BENCH_2_SUITES = [
  { file: 'tests/bench-group-s-robustness.test.ts', metricIds: ['S-07'] },
  { file: 'tests/bench-group-f-robustness.test.ts', metricIds: ['F-03', 'F-04', 'F-05'] },
  { file: 'tests/bench-group-x-pdq.test.ts', metricIds: ['X-13'] },
];

const HIGHLIGHTED_SUMMARY_METRICS = new Set([
  'K-07',
  'S-07',
  'F-02',
  'F-03',
  'F-04',
  'F-05',
  'U-07',
  'D-01',
  'D-02',
  'H-01',
  'H-02',
  'H-03',
  'H-04',
  'H-05',
  'H-06',
  'H-07',
  'X-03',
  'X-04',
  'X-05',
  'X-13',
  'A-01',
  'A-02',
  'A-03',
  'A-04',
  'A-05',
  'A-06',
  'A-07',
  'A-08',
  'C-01',
  'C-02',
  'C-03',
  'C-04',
  'C-05',
  'C-06',
  'C-07',
  'C-08',
  'C-09',
  'C-10',
  'P-12',
  'P-14',
  'P-15',
  'P-18',
  'E-01',
  'E-02',
  'E-03',
  'E-04',
  'E-05',
  'Q-01',
  'Q-02',
  'Q-04',
  'Q-05',
]);

export function parseArgs(argv) {
  let noWrite = false;
  let hostClassOverride = null;
  let checkRegression = false;
  let skipE2e = false;
  let skipBrowserPerf = false;
  let skipCorpora = false;
  let skipCoverage = false;
  let allowStaleMutation = false;
  let useCachedCorporaSummary = false;
  let corpusCacheDir = path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR);
  let maxRegressionRatio = DEFAULT_MAX_REGRESSION_RATIO;

  for (const arg of argv) {
    if (arg === '--no-write') {
      noWrite = true;
    } else if (arg === '--check-regression') {
      checkRegression = true;
    } else if (arg === '--skip-e2e') {
      skipE2e = true;
    } else if (arg === '--skip-browser-perf') {
      skipBrowserPerf = true;
    } else if (arg === '--skip-corpora') {
      skipCorpora = true;
    } else if (arg === '--skip-coverage') {
      skipCoverage = true;
    } else if (arg === '--allow-stale-mutation') {
      allowStaleMutation = true;
    } else if (arg === '--use-cached-corpora-summary') {
      useCachedCorporaSummary = true;
    } else if (arg.startsWith('--corpus-cache-dir=')) {
      const rawDir = arg.slice('--corpus-cache-dir='.length).trim();
      if (rawDir.length === 0) {
        throw new RangeError('Invalid --corpus-cache-dir value: path must be non-empty.');
      }
      corpusCacheDir = path.resolve(REPO_ROOT, rawDir);
    } else if (arg.startsWith('--max-regression-ratio=')) {
      const parsed = Number(arg.slice('--max-regression-ratio='.length).trim());
      if (!Number.isFinite(parsed) || parsed < 0) {
        throw new RangeError(
          `Invalid --max-regression-ratio value "${arg}". Expected a non-negative finite number.`,
        );
      }
      maxRegressionRatio = parsed;
    } else if (arg.startsWith('--host-class=')) {
      const value = arg.slice('--host-class='.length).trim();
      if (value === 'any' || value === 'desktop' || value === 'ci') {
        hostClassOverride = value;
      } else {
        throw new RangeError(`Invalid --host-class value "${value}". Expected any, desktop, or ci.`);
      }
    } else if (arg === '--help' || arg === '-h') {
      process.stdout.write(
        'Usage: node packages/kernel/scripts/run-benchmarks.mjs [--no-write] [--skip-e2e] [--skip-browser-perf] [--skip-corpora] [--skip-coverage] [--allow-stale-mutation] [--use-cached-corpora-summary] [--corpus-cache-dir=<path>] [--host-class=desktop|ci] [--check-regression] [--max-regression-ratio=0.25]\n',
      );
      process.exit(0);
    }
  }

  return {
    noWrite,
    hostClassOverride,
    checkRegression,
    skipE2e,
    skipBrowserPerf,
    skipCorpora,
    skipCoverage,
    allowStaleMutation,
    useCachedCorporaSummary,
    corpusCacheDir,
    maxRegressionRatio,
  };
}

function resolveVitestBinary() {
  const candidates = [
    path.join(KERNEL_DIR, 'node_modules', '.bin', 'vitest'),
    path.join(REPO_ROOT, 'node_modules', '.bin', 'vitest'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return 'vitest';
}

function collectBenchFiles(dir) {
  if (!existsSync(dir)) {
    return [];
  }
  const files = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      files.push(...collectBenchFiles(fullPath));
    } else if (entry.endsWith('.bench.ts') || entry.endsWith('.bench.mts')) {
      files.push(fullPath);
    }
  }
  return files;
}

function computeMedian(values) {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function evaluateAgainstTarget(comparator, value, target) {
  switch (comparator) {
    case 'lte':
      return value <= target;
    case 'gte':
      return value >= target;
    case 'eq':
      return value === target;
    default:
      return false;
  }
}

function extractLeadingRegisteredId(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }
  const startMatch = METRIC_ID_START_RE.exec(text.trim());
  if (startMatch && getMetricSpec(startMatch[1]) !== undefined) {
    return [startMatch[1]];
  }
  return [];
}

function resolveAssertionMetricIds(assertion) {
  const fromTitle = extractLeadingRegisteredId(assertion.title);
  if (fromTitle.length > 0) {
    return fromTitle;
  }

  if (Array.isArray(assertion.ancestorTitles)) {
    for (let i = assertion.ancestorTitles.length - 1; i >= 0; i -= 1) {
      const fromAncestor = extractLeadingRegisteredId(assertion.ancestorTitles[i]);
      if (fromAncestor.length > 0) {
        return fromAncestor;
      }
    }
  }

  return [];
}

function captureHostFingerprint(hostClassOverride) {
  const hostClass = hostClassOverride ?? (process.env.CI ? 'ci' : 'desktop');
  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model?.trim() || 'unknown';
  const logicalCores = Math.max(1, cpus.length);
  const memoryGb = Number((os.totalmem() / 1024 ** 3).toFixed(2));

  return {
    hostClass,
    os: `${os.type()} ${os.release()} (${os.platform()} ${os.arch()})`,
    cpuModel,
    logicalCores,
    memoryGb,
    gpuRenderer: null,
    browser: null,
    nodeVersion: process.version,
  };
}

function getShortCommitSha() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'unknown';
  }
}

function runVitestSuite(vitestBin, packageDir, outputPath) {
  let exitCode = 0;
  let failureDetail = '';
  try {
    execFileSync(
      vitestBin,
      ['run', '--reporter=json', `--outputFile=${outputPath}`],
      {
        cwd: packageDir,
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
  } catch (error) {
    exitCode = typeof error?.status === 'number' ? error.status : 1;
    const stderr = typeof error?.stderr === 'string' ? error.stderr.trim() : '';
    const stdout = typeof error?.stdout === 'string' ? error.stdout.trim() : '';
    failureDetail =
      stderr || stdout || (error instanceof Error ? error.message : String(error));
    if (!existsSync(outputPath)) {
      throw new Error(
        `Vitest run failed in "${packageDir}" before writing JSON output (exit ${exitCode}): ${failureDetail}`,
      );
    }
  }

  const raw = readFileSync(outputPath, 'utf8');
  return { exitCode, failureDetail, json: JSON.parse(raw) };
}

function runVitestBenchSuite(vitestBin, outputPath) {
  let exitCode = 0;
  let failureDetail = '';
  try {
    execFileSync(
      vitestBin,
      ['bench', '--run', '--outputJson', outputPath],
      {
        cwd: KERNEL_DIR,
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
  } catch (error) {
    exitCode = typeof error?.status === 'number' ? error.status : 1;
    failureDetail =
      (typeof error?.stderr === 'string' && error.stderr.trim()) ||
      (error instanceof Error ? error.message : String(error));
    if (!existsSync(outputPath)) {
      throw new Error(
        `Vitest bench failed before writing JSON output (exit ${exitCode}): ${failureDetail}`,
      );
    }
  }

  const raw = readFileSync(outputPath, 'utf8');
  return { exitCode, failureDetail, json: JSON.parse(raw) };
}

function aggregateVitestRunResults(vitestJsons) {
  const buckets = new Map();
  const reports = Array.isArray(vitestJsons) ? vitestJsons : [vitestJsons];

  for (const vitestJson of reports) {
    const suites = Array.isArray(vitestJson?.testResults) ? vitestJson.testResults : [];
    for (const suite of suites) {
      const assertions = Array.isArray(suite?.assertionResults) ? suite.assertionResults : [];
      for (const assertion of assertions) {
        const metricIds = resolveAssertionMetricIds(assertion);
        if (metricIds.length === 0) {
          continue;
        }

        const explicitMatch =
          EXPLICIT_VALUE_RE.exec(assertion.title ?? '') ??
          EXPLICIT_VALUE_RE.exec(assertion.fullName ?? '');
        const explicitValue =
          explicitMatch !== null && Number.isFinite(Number(explicitMatch[1]))
            ? Number(explicitMatch[1])
            : null;

        const durationMs =
          typeof assertion.duration === 'number' && Number.isFinite(assertion.duration)
            ? assertion.duration
            : null;

        for (const id of metricIds) {
          let bucket = buckets.get(id);
          if (bucket === undefined) {
            bucket = {
              id,
              passed: 0,
              failed: 0,
              skipped: 0,
              durationsMs: [],
              explicitValues: [],
            };
            buckets.set(id, bucket);
          }

          if (assertion.status === 'passed') {
            bucket.passed += 1;
          } else if (assertion.status === 'failed') {
            bucket.failed += 1;
          } else {
            bucket.skipped += 1;
          }

          if (durationMs !== null) {
            bucket.durationsMs.push(durationMs);
          }
          if (explicitValue !== null) {
            bucket.explicitValues.push(explicitValue);
          }
        }
      }
    }
  }

  const resultsById = new Map();
  for (const bucket of buckets.values()) {
    const spec = getMetricSpec(bucket.id);
    if (spec === undefined) {
      continue;
    }

    const totalTests = bucket.passed + bucket.failed + bucket.skipped;
    const testsPass = bucket.passed >= 1 && bucket.failed === 0 && bucket.skipped === 0;

    let value = 0;
    let unit = 'ms';
    let pass = testsPass;
    if (bucket.explicitValues.length > 0) {
      value = computeMedian(bucket.explicitValues);
      unit = spec.unit;
      pass = testsPass && evaluateAgainstTarget(spec.comparator, value, spec.target);
    } else if (bucket.durationsMs.length > 0) {
      value = Number(computeMedian(bucket.durationsMs).toFixed(3));
      unit = 'ms';
    }

    resultsById.set(bucket.id, {
      id: bucket.id,
      value,
      pass,
      unit,
      testCount: totalTests,
      passedTestCount: bucket.passed,
    });
  }

  return resultsById;
}

function mergeVitestBenchResults(resultsById, benchJson) {
  const files = Array.isArray(benchJson?.files) ? benchJson.files : [];
  for (const file of files) {
    const groups = Array.isArray(file?.groups) ? file.groups : [];
    for (const group of groups) {
      const benchmarks = Array.isArray(group?.benchmarks) ? group.benchmarks : [];
      for (const benchmark of benchmarks) {
        let ids = extractLeadingRegisteredId(benchmark?.name ?? '');
        if (ids.length === 0 && typeof group?.fullName === 'string') {
          const segments = group.fullName.split(' > ');
          for (let i = segments.length - 1; i >= 0; i -= 1) {
            ids = extractLeadingRegisteredId(segments[i]);
            if (ids.length > 0) {
              break;
            }
          }
        }
        if (ids.length === 0) {
          continue;
        }

        const samples = Array.isArray(benchmark?.samples)
          ? benchmark.samples.filter((n) => typeof n === 'number' && Number.isFinite(n))
          : [];
        const medianVal =
          samples.length > 0
            ? computeMedian(samples)
            : typeof benchmark?.median === 'number' && Number.isFinite(benchmark.median)
              ? benchmark.median
              : typeof benchmark?.mean === 'number' && Number.isFinite(benchmark.mean)
                ? benchmark.mean
                : null;

        if (medianVal === null) {
          continue;
        }

        for (const id of ids) {
          const spec = getMetricSpec(id);
          if (spec === undefined) {
            continue;
          }
          const roundedMedian = Number(medianVal.toFixed(3));
          const pass = evaluateAgainstTarget(spec.comparator, roundedMedian, spec.target);
          resultsById.set(id, {
            id,
            value: roundedMedian,
            pass,
            unit: spec.unit,
            samples: samples.length > 0 ? samples.map((s) => Number(s.toFixed(3))) : undefined,
          });
        }
      }
    }
  }
}

/**
 * Optionally ingest real measured `P-18` Brotli q=11 bundle sizes from
 * `scripts/check-bundle-size.mjs --json` whenever both the script and the built
 * `packages/app/dist/assets/` directory exist. Never fabricates data if unbuilt.
 */
function maybeIngestBundleSizeMetric(resultsById) {
  const bundleScriptPath = path.join(REPO_ROOT, 'scripts', 'check-bundle-size.mjs');
  const distAssetsDir = path.join(REPO_ROOT, 'packages', 'app', 'dist', 'assets');
  if (!existsSync(bundleScriptPath) || !existsSync(distAssetsDir)) {
    return { ingested: false, verifyFailed: false };
  }

  const spec = getMetricSpec('P-18');
  if (spec === undefined) {
    return { ingested: false, verifyFailed: false };
  }

  let stdout = '';
  try {
    stdout = execFileSync(process.execPath, [bundleScriptPath, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (error) {
    // `check-bundle-size.mjs --json` exits 1 when over budget while still emitting valid JSON.
    const candidateStdout = typeof error?.stdout === 'string' ? error.stdout.trim() : '';
    if (candidateStdout.startsWith('{')) {
      stdout = candidateStdout;
    } else {
      const stderr = typeof error?.stderr === 'string' ? error.stderr.trim() : '';
      process.stderr.write(
        `[sjcad bench] warning: failed to ingest P-18 from check-bundle-size.mjs: ${stderr || (error instanceof Error ? error.message : String(error))}\n`,
      );
      return { ingested: false, verifyFailed: false };
    }
  }

  if (stdout.length === 0) {
    return { ingested: false, verifyFailed: false };
  }

  const parsed = JSON.parse(stdout);
  if (
    parsed?.metricId !== 'P-18' ||
    typeof parsed?.totalBrotliBytes !== 'number' ||
    !Number.isFinite(parsed.totalBrotliBytes)
  ) {
    return { ingested: false, verifyFailed: false };
  }

  const totalMb = Number((parsed.totalBrotliBytes / 1_000_000).toFixed(3));
  const jsMb =
    typeof parsed.jsBrotliBytes === 'number'
      ? (parsed.jsBrotliBytes / 1_000_000).toFixed(3)
      : '?';
  const wasmMb =
    typeof parsed.wasmBrotliBytes === 'number'
      ? (parsed.wasmBrotliBytes / 1_000_000).toFixed(3)
      : '?';
  const jsLimitMb =
    typeof parsed.jsLimitBytes === 'number'
      ? (parsed.jsLimitBytes / 1_000_000).toFixed(1)
      : '0.5';
  const wasmLimitMb =
    typeof parsed.wasmLimitBytes === 'number'
      ? (parsed.wasmLimitBytes / 1_000_000).toFixed(1)
      : '5.0';

  const pass = Boolean(parsed.pass) && evaluateAgainstTarget(spec.comparator, totalMb, spec.target);
  resultsById.set('P-18', {
    id: 'P-18',
    value: totalMb,
    pass,
    unit: spec.unit,
    notes: `JS ${jsMb} MB (<=${jsLimitMb} MB); WASM ${wasmMb} MB (<=${wasmLimitMb} MB)`,
  });

  return { ingested: true, verifyFailed: !pass };
}

function resolvePlaywrightCommand() {
  const appDir = path.join(REPO_ROOT, 'packages', 'app');
  const candidates = [
    path.join(appDir, 'node_modules', '.bin', 'playwright'),
    path.join(REPO_ROOT, 'node_modules', '.bin', 'playwright'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return { bin: candidate, prefixArgs: [] };
    }
  }
  return { bin: 'npx', prefixArgs: ['playwright'] };
}

function collectPlaywrightSuiteResults(suites, ancestors, stats) {
  if (!Array.isArray(suites)) {
    return;
  }
  for (const suite of suites) {
    const nextAncestors =
      typeof suite?.title === 'string' && suite.title.trim().length > 0
        ? [...ancestors, suite.title.trim()]
        : ancestors;

    const specs = Array.isArray(suite?.specs) ? suite.specs : [];
    for (const spec of specs) {
      const title = typeof spec?.title === 'string' ? spec.title : '';
      let ids = extractLeadingRegisteredId(title);
      if (ids.length === 0) {
        for (let i = nextAncestors.length - 1; i >= 0; i -= 1) {
          ids = extractLeadingRegisteredId(nextAncestors[i]);
          if (ids.length > 0) {
            break;
          }
        }
      }
      const isE01 = ids.includes('E-01');
      const isE03 = ids.includes('E-03');

      const tests = Array.isArray(spec?.tests) ? spec.tests : [];
      for (const test of tests) {
        const status = test?.status;
        if (status === 'expected') {
          stats.totalPassed += 1;
          if (isE01) stats.e01Passed += 1;
          if (isE03) stats.e03Passed += 1;
        } else if (status === 'skipped') {
          stats.totalSkipped += 1;
          if (isE01) stats.e01Skipped += 1;
          if (isE03) stats.e03Skipped += 1;
        } else {
          stats.totalFailed += 1;
          if (isE01) stats.e01Failed += 1;
          if (isE03) stats.e03Failed += 1;
        }
      }
    }

    collectPlaywrightSuiteResults(suite?.suites, nextAncestors, stats);
  }
}

/**
 * Optionally execute Playwright E2E tests and ingest real `E-03` & `E-05` verification
 * metrics whenever `packages/app/dist/assets/` exists and `--skip-e2e` is not passed.
 */
function maybeIngestPlaywrightMetrics(resultsById, tmpPwJson, skipE2e) {
  const appDir = path.join(REPO_ROOT, 'packages', 'app');
  const distAssetsDir = path.join(appDir, 'dist', 'assets');
  if (skipE2e || !existsSync(distAssetsDir)) {
    return { ingested: false, verifyFailed: false, exitCode: 0 };
  }

  const { bin, prefixArgs } = resolvePlaywrightCommand();
  let exitCode = 0;
  let rawStdout = '';
  let failureDetail = '';

  try {
    rawStdout = execFileSync(bin, [...prefixArgs, 'test', '--reporter=json'], {
      cwd: appDir,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PLAYWRIGHT_JSON_OUTPUT_NAME: tmpPwJson,
      },
    });
  } catch (error) {
    exitCode = typeof error?.status === 'number' ? error.status : 1;
    rawStdout = typeof error?.stdout === 'string' ? error.stdout : '';
    const stderr = typeof error?.stderr === 'string' ? error.stderr.trim() : '';
    failureDetail =
      stderr || rawStdout.trim() || (error instanceof Error ? error.message : String(error));
  }

  let pwJson = null;
  if (existsSync(tmpPwJson)) {
    try {
      pwJson = JSON.parse(readFileSync(tmpPwJson, 'utf8'));
    } catch {
      pwJson = null;
    }
  } else if (rawStdout.trim().startsWith('{')) {
    try {
      pwJson = JSON.parse(rawStdout.trim());
    } catch {
      pwJson = null;
    }
  }

  if (pwJson === null) {
    process.stderr.write(
      `[sjcad bench] playwright E2E failed before producing JSON output (exit ${exitCode}): ${failureDetail}\n`,
    );
    resultsById.set('E-05', {
      id: 'E-05',
      value: 1,
      pass: false,
      unit: 'count',
      testCount: 0,
      passedTestCount: 0,
    });
    return { ingested: true, verifyFailed: true, exitCode: exitCode || 1 };
  }

  const stats = {
    totalPassed: 0,
    totalFailed: 0,
    totalSkipped: 0,
    e01Passed: 0,
    e01Failed: 0,
    e01Skipped: 0,
    e03Passed: 0,
    e03Failed: 0,
    e03Skipped: 0,
  };
  collectPlaywrightSuiteResults(pwJson.suites, [], stats);

  const e01Total = stats.e01Passed + stats.e01Failed + stats.e01Skipped;
  let e01VerifyFailed = false;
  if (e01Total > 0) {
    const e01Failures = stats.e01Failed + stats.e01Skipped;
    const e01Pass = stats.e01Passed >= 1 && e01Failures === 0;
    resultsById.set('E-01', {
      id: 'E-01',
      value: e01Pass ? 100 : 0,
      pass: e01Pass,
      unit: 'pct',
      testCount: e01Total,
      passedTestCount: stats.e01Passed,
    });
    if (!e01Pass) {
      e01VerifyFailed = true;
    }
  }

  const e03Total = stats.e03Passed + stats.e03Failed + stats.e03Skipped;
  let e03VerifyFailed = false;
  if (e03Total > 0) {
    const e03Failures = stats.e03Failed + stats.e03Skipped;
    const e03Pass = stats.e03Passed >= 1 && e03Failures === 0;
    resultsById.set('E-03', {
      id: 'E-03',
      value: e03Pass ? 0 : e03Failures,
      pass: e03Pass,
      unit: 'count',
      testCount: e03Total,
      passedTestCount: stats.e03Passed,
    });
    if (!e03Pass) {
      e03VerifyFailed = true;
    }
  }

  const totalTests = stats.totalPassed + stats.totalFailed + stats.totalSkipped;
  const failedOrSkippedCount =
    stats.totalFailed + stats.totalSkipped > 0
      ? stats.totalFailed + stats.totalSkipped
      : exitCode !== 0
        ? 1
        : 0;
  const e05Pass = stats.totalPassed >= 1 && failedOrSkippedCount === 0 && exitCode === 0;
  resultsById.set('E-05', {
    id: 'E-05',
    value: failedOrSkippedCount,
    pass: e05Pass,
    unit: 'count',
    testCount: totalTests,
    passedTestCount: stats.totalPassed,
  });

  const verifyFailed = exitCode !== 0 || !e05Pass || e01VerifyFailed || e03VerifyFailed;
  if (verifyFailed && failureDetail.length > 0) {
    process.stderr.write(`[sjcad bench] playwright E2E exited ${exitCode}:\n${failureDetail}\n`);
  }

  return { ingested: true, verifyFailed, exitCode };
}

function loadStoredReports(resultsDir) {
  if (!existsSync(resultsDir)) {
    return [];
  }
  const reports = [];
  for (const entry of readdirSync(resultsDir)) {
    if (!entry.endsWith('.json')) {
      continue;
    }
    const fullPath = path.join(resultsDir, entry);
    try {
      const parsed = JSON.parse(readFileSync(fullPath, 'utf8'));
      if (
        parsed?.schemaVersion === '1.0.0' &&
        typeof parsed?.host?.hostClass === 'string' &&
        Array.isArray(parsed?.results)
      ) {
        reports.push(parsed);
      }
    } catch {
      // Ignore unreadable/non-report JSON files in results directory.
    }
  }
  return reports;
}

/**
 * Verify that any present deterministic `INFRA-BENCH-2` robustness/PDQ test suites
 * (`S-07`, `F-03`, `F-04`, `F-05`, `X-13`) produced metric results during Vitest execution.
 */
function auditDeterministicBench2Suites(resultsById) {
  const missingFromPresentSuites = [];
  for (const suite of DETERMINISTIC_INFRA_BENCH_2_SUITES) {
    const fullPath = path.join(KERNEL_DIR, suite.file);
    if (!existsSync(fullPath)) {
      continue;
    }
    for (const metricId of suite.metricIds) {
      if (!resultsById.has(metricId)) {
        missingFromPresentSuites.push({ file: suite.file, metricId });
      }
    }
  }
  for (const missing of missingFromPresentSuites) {
    process.stderr.write(
      `[sjcad bench] warning: deterministic suite "${missing.file}" exists but did not emit metric "${missing.metricId}"\n`,
    );
  }
}

const STEP_EXTENSIONS = new Set(['.stp', '.step']);
const SOURCE_CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.js', '.mjs']);
const MIN_PHASE1_KERNEL_MUTANTS = 11_000;
const MIN_PHASE1_KERNEL_SCORE = 58;
const HANDSON_IMMUTABLE_THRESHOLD = 0.15;
const HANDSON_IMMUTABLE_MAX_DIFF_RATIO = 0.005;
const HANDSON_MIN_SCRIPTS = 14;
const HANDSON_MIN_STEPS = 64;
const HANDSON_DIRTY_PATHS = ['packages/app/src', 'packages/app/handson'];
const CORPORA_DIRTY_PATHS = [
  'packages/kernel/src/adapter/',
  'packages/kernel/src/sketch/',
  'packages/kernel/src/bench/',
];
const FORBIDDEN_ESLINT_RULE_RE =
  /\b(?:@typescript-eslint\/)?(no-fallthrough|no-floating-promises|no-misused-promises)\b/;
const BLANKET_ESLINT_DISABLE_RE = /\beslint-disable(?:-next-line|-line)?\s*(?:--.*)?$/;
const MUTATION_PKG_BY_NAME = new Map(MUTATION_PACKAGES.map((pkg) => [pkg.packageName, pkg]));

function isValidCommitRef(commit) {
  return typeof commit === 'string' && /^[0-9a-f]{7,40}$/i.test(commit.trim());
}

export function isCommitAncestorOfHead(commit, options = {}) {
  if (typeof options.isCommitAncestor === 'function') {
    return Boolean(options.isCommitAncestor(commit));
  }
  if (!isValidCommitRef(commit)) {
    return false;
  }
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const res = spawnSync('git', ['merge-base', '--is-ancestor', commit.trim(), 'HEAD'], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return res.status === 0;
}

export function getChangedFilesSinceCommit(commit, pathspecs, options = {}) {
  if (typeof options.getChangedFiles === 'function') {
    const result = options.getChangedFiles(commit, pathspecs);
    return Array.isArray(result) ? result.map(String).filter((line) => line.length > 0) : [];
  }
  if (!isValidCommitRef(commit)) {
    return ['<invalid-commit>'];
  }
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const args = ['diff', '--name-only', `${commit.trim()}..HEAD`];
  if (Array.isArray(pathspecs) && pathspecs.length > 0) {
    args.push('--', ...pathspecs);
  }
  const res = spawnSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (res.status !== 0) {
    return ['<git-diff-error>'];
  }
  return String(res.stdout ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function getHeadCommitTimestampMs(repoRoot = REPO_ROOT) {
  const res = spawnSync('git', ['show', '-s', '--format=%ct', 'HEAD'], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (res.status !== 0) {
    return null;
  }
  const sec = Number.parseInt(String(res.stdout ?? '').trim(), 10);
  return Number.isFinite(sec) ? sec * 1000 : null;
}

function buildMutationDiffPathspecs(summary, repoRoot = REPO_ROOT) {
  const pathspecs = [];
  const packagesObj = summary?.packages && typeof summary.packages === 'object' ? summary.packages : {};
  for (const [pkgName, pkgMetrics] of Object.entries(packagesObj)) {
    const meta = MUTATION_PKG_BY_NAME.get(pkgName);
    const pkgDir = meta?.dir ?? null;
    if (pkgDir === null) {
      pathspecs.push('packages');
      continue;
    }

    let globs = Array.isArray(pkgMetrics?.mutatedGlobs) ? pkgMetrics.mutatedGlobs.map(String) : [];
    if (globs.length === 0) {
      const cfgPath = path.join(repoRoot, pkgDir, 'stryker.config.json');
      if (existsSync(cfgPath)) {
        try {
          const parsed = JSON.parse(readFileSync(cfgPath, 'utf8'));
          if (Array.isArray(parsed?.mutate)) {
            globs = parsed.mutate.map(String);
          }
        } catch {
          globs = [];
        }
      }
    }

    const positiveGlobs = globs.filter((g) => g.trim().length > 0 && !g.trim().startsWith('!'));
    const excludeGlobs = globs.filter((g) => g.trim().startsWith('!') && g.trim().length > 1);
    if (positiveGlobs.length === 0) {
      pathspecs.push(`${pkgDir}/src`);
    } else {
      for (const glob of positiveGlobs) {
        pathspecs.push(`:(glob)${pkgDir}/${glob.trim()}`);
      }
      for (const glob of excludeGlobs) {
        pathspecs.push(`:(exclude,glob)${pkgDir}/${glob.trim().slice(1)}`);
      }
    }
  }
  return pathspecs.length > 0 ? pathspecs : ['packages/kernel/src'];
}

/**
 * Validate a `MutationSummaryReportV1` against all ADR 021 / Pillar 2B anti-gaming controls (`Q-01`).
 */
export function validateMutationSummary(summary, options = {}) {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const allowStaleMutation = options.allowStaleMutation === true;

  if (!summary || typeof summary !== 'object') {
    return { valid: false, reason: 'mutation summary is missing or not an object' };
  }
  if (summary.schemaVersion !== '1.0.0') {
    return {
      valid: false,
      reason: `unsupported mutation summary schemaVersion "${String(summary.schemaVersion)}"`,
    };
  }
  if (!summary.packages || typeof summary.packages !== 'object') {
    return { valid: false, reason: 'mutation summary missing "packages" map' };
  }

  const kernelPkg = summary.packages['@sjcad/kernel'];
  if (!kernelPkg || typeof kernelPkg !== 'object') {
    return { valid: false, reason: 'mutation summary missing Phase 1 "@sjcad/kernel" package metrics' };
  }

  const totalRuntimeErrors = Number(summary.totalRuntimeErrors ?? 0);
  if (!Number.isFinite(totalRuntimeErrors) || totalRuntimeErrors !== 0) {
    return {
      valid: false,
      reason: `mutation summary has totalRuntimeErrors=${String(summary.totalRuntimeErrors)} (must be 0)`,
    };
  }

  const perPackageParts = [];
  for (const [pkgName, metrics] of Object.entries(summary.packages)) {
    if (!metrics || typeof metrics !== 'object') {
      return { valid: false, reason: `invalid metrics block for ${pkgName}` };
    }
    const pkgRuntimeErr = Number(metrics.runtimeError ?? 0);
    if (!Number.isFinite(pkgRuntimeErr) || pkgRuntimeErr !== 0) {
      return {
        valid: false,
        reason: `${pkgName} has runtimeError=${String(metrics.runtimeError)} (must be 0)`,
      };
    }
    const score = Number(metrics.mutationScore);
    const thresholdBreak = Number(metrics.thresholdBreak);
    if (!Number.isFinite(score) || !Number.isFinite(thresholdBreak)) {
      return { valid: false, reason: `${pkgName} has non-finite mutationScore or thresholdBreak` };
    }
    if (metrics.passedThreshold !== true || score < thresholdBreak) {
      return {
        valid: false,
        reason: `${pkgName} failed mutation threshold (${score.toFixed(2)}% < ${thresholdBreak.toFixed(2)}%)`,
      };
    }
    perPackageParts.push(`${pkgName}=${score.toFixed(2)}%`);
  }

  const kernelTotalMutants = Number(kernelPkg.totalMutants ?? 0);
  if (!Number.isFinite(kernelTotalMutants) || kernelTotalMutants < MIN_PHASE1_KERNEL_MUTANTS) {
    return {
      valid: false,
      reason: `Phase 1 @sjcad/kernel totalMutants=${String(kernelTotalMutants)} < ${MIN_PHASE1_KERNEL_MUTANTS} anti-gaming floor`,
    };
  }

  if (summary.allThresholdsPassed !== true) {
    return { valid: false, reason: 'mutation summary allThresholdsPassed is not true' };
  }

  const combinedScore = Number(summary.combinedScore);
  const kernelScore = Number(summary.kernelScore ?? kernelPkg.mutationScore);
  if (
    !Number.isFinite(combinedScore) ||
    combinedScore < 0 ||
    combinedScore > 100 ||
    !Number.isFinite(kernelScore) ||
    kernelScore < MIN_PHASE1_KERNEL_SCORE
  ) {
    return {
      valid: false,
      reason: `invalid or below-floor mutation score (combined=${String(summary.combinedScore)}, kernel=${String(summary.kernelScore)})`,
    };
  }

  const commitRef =
    typeof summary.commitFullSha === 'string' && isValidCommitRef(summary.commitFullSha)
      ? summary.commitFullSha.trim()
      : typeof summary.commit === 'string'
        ? summary.commit.trim()
        : '';
  if (!isValidCommitRef(commitRef)) {
    return { valid: false, reason: `invalid mutation summary commit "${String(summary.commit)}"` };
  }

  if (!isCommitAncestorOfHead(commitRef, options)) {
    return {
      valid: false,
      reason: `mutation summary commit "${commitRef}" is not an ancestor of HEAD`,
    };
  }

  const diffPathspecs = buildMutationDiffPathspecs(summary, repoRoot);
  const changedFiles = getChangedFilesSinceCommit(commitRef, diffPathspecs, options);
  if (changedFiles.length > 0 && !allowStaleMutation) {
    return {
      valid: false,
      reason: `stale mutation snapshot (${summary.commit}): ${changedFiles.length} mutated file(s) changed since commit (${changedFiles.slice(0, 3).join(', ')})`,
    };
  }

  return {
    valid: true,
    staleOverrideUsed: changedFiles.length > 0 && allowStaleMutation,
    commit: String(summary.commit),
    combinedScore: Number(combinedScore.toFixed(2)),
    kernelScore: Number(kernelScore.toFixed(2)),
    kernelTotalMutants,
    perPackageSummary: perPackageParts.join(', '),
  };
}

/**
 * Ingest `Q-01` StrykerJS mutation score without ever executing Stryker synchronously.
 * Reads fresh local `packages/*\/reports/mutation/mutation.json` first, then newest valid
 * `docs/benchmarks/mutation/*-summary.json`. Stays honestly unmeasured when no valid fresh
 * snapshot exists.
 */
export function maybeIngestMutationMetric(resultsById, options = {}) {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const mutationDir = options.mutationDir ?? path.join(repoRoot, 'docs', 'benchmarks', 'mutation');
  const spec = getMetricSpec('Q-01');
  if (spec === undefined) {
    return { ingested: false, reason: 'Q-01 metric spec missing' };
  }

  const candidates = [];

  // 1. Fresh local Stryker reports in packages/*/reports/mutation/mutation.json (only if newer than HEAD commit)
  const kernelLocalPath = path.join(repoRoot, 'packages', 'kernel', 'reports', 'mutation', 'mutation.json');
  if (existsSync(kernelLocalPath)) {
    const headTsMs = options.headCommitTimestampMs ?? getHeadCommitTimestampMs(repoRoot);
    const kernelMtimeMs = statSync(kernelLocalPath).mtimeMs;
    if (headTsMs !== null && kernelMtimeMs >= headTsMs) {
      const localInputs = [];
      for (const pkg of MUTATION_PACKAGES) {
        const pkgReportPath = path.join(repoRoot, pkg.dir, 'reports', 'mutation', 'mutation.json');
        if (existsSync(pkgReportPath) && statSync(pkgReportPath).mtimeMs >= headTsMs) {
          try {
            localInputs.push({
              shardId: pkg.id,
              report: JSON.parse(readFileSync(pkgReportPath, 'utf8')),
            });
          } catch {
            // Ignore unreadable local report.
          }
        }
      }
      if (localInputs.length > 0) {
        try {
          const localSummary = summarizeMutationReports(localInputs, {
            commit: options.currentCommit ?? getShortCommitSha(),
            hostClass: options.hostClass ?? 'desktop',
          });
          candidates.push({ source: 'local-reports', summary: localSummary });
        } catch {
          // Ignore malformed local report and fall back to committed summaries.
        }
      }
    }
  }

  // 2. Committed summaries in docs/benchmarks/mutation/*-summary.json sorted newest-first
  if (existsSync(mutationDir)) {
    const summaryFiles = readdirSync(mutationDir)
      .filter((name) => name.endsWith('-summary.json'))
      .map((name) => {
        const fullPath = path.join(mutationDir, name);
        let parsed = null;
        try {
          parsed = JSON.parse(readFileSync(fullPath, 'utf8'));
        } catch {
          parsed = null;
        }
        const dateKey =
          typeof parsed?.generatedAtIso === 'string'
            ? parsed.generatedAtIso
            : typeof parsed?.date === 'string'
              ? parsed.date
              : '';
        return { name, fullPath, parsed, dateKey };
      })
      .filter((item) => item.parsed !== null)
      .sort((a, b) => {
        if (a.dateKey !== b.dateKey) {
          return a.dateKey < b.dateKey ? 1 : -1;
        }
        return a.name < b.name ? 1 : a.name > b.name ? -1 : 0;
      });

    for (const item of summaryFiles) {
      candidates.push({ source: item.name, summary: item.parsed });
    }
  }

  if (candidates.length === 0) {
    return {
      ingested: false,
      reason: 'no fresh local Stryker report or committed docs/benchmarks/mutation/*-summary.json found',
    };
  }

  const rejectionReasons = [];
  for (const candidate of candidates) {
    const validation = validateMutationSummary(candidate.summary, options);
    if (!validation.valid) {
      rejectionReasons.push(`${candidate.source}: ${validation.reason}`);
      continue;
    }

    const pass =
      candidate.summary.allThresholdsPassed === true &&
      evaluateAgainstTarget(spec.comparator, validation.kernelScore, spec.target);
    const staleTag = validation.staleOverrideUsed ? ' [stale-override]' : '';
    resultsById.set('Q-01', {
      id: 'Q-01',
      value: validation.kernelScore,
      pass,
      unit: spec.unit,
      notes: `kernel=${validation.kernelScore.toFixed(2)}% (${validation.kernelTotalMutants} mutants), combined=${validation.combinedScore.toFixed(2)}%; pkgs: ${validation.perPackageSummary}; commit=${validation.commit}; runtimeErrors=0${staleTag}`,
    });

    return {
      ingested: true,
      source: candidate.source,
      pass,
      value: validation.kernelScore,
    };
  }

  return {
    ingested: false,
    reason: rejectionReasons.join(' | '),
  };
}

/**
 * Validate a `coverage/coverage-summary.json` report against commit freshness,
 * structure, `0/0` illusion guards, and locked Q-02 floors (`scripts/run-coverage.mjs`).
 */
export function validateCoverageSummary(report, expectedCommit) {
  if (!report || typeof report !== 'object') {
    return { valid: false, stale: false, passed: false, reason: 'coverage summary is missing or invalid' };
  }
  const commit = typeof report.commit === 'string' ? report.commit.trim() : '';
  if (commit.length === 0 || commit === 'unknown') {
    return { valid: false, stale: true, passed: false, reason: 'coverage summary missing valid commit SHA' };
  }
  if (
    typeof expectedCommit === 'string' &&
    expectedCommit.trim().length > 0 &&
    expectedCommit !== 'unknown' &&
    commit !== expectedCommit.trim()
  ) {
    return {
      valid: false,
      stale: true,
      passed: false,
      reason: `stale coverage summary (commit=${commit} !== HEAD=${expectedCommit.trim()})`,
    };
  }
  if (!report.total || typeof report.total !== 'object') {
    return { valid: false, stale: false, passed: false, reason: 'coverage summary missing "total" block' };
  }
  if (!report.app || typeof report.app !== 'object' || !report.app.tierATotal) {
    return {
      valid: false,
      stale: false,
      passed: false,
      reason: 'coverage summary missing "app.tierATotal" block',
    };
  }
  if (!report.floors || typeof report.floors !== 'object') {
    return { valid: false, stale: false, passed: false, reason: 'coverage summary missing "floors" block' };
  }

  const linesPct = Number(report.total?.lines?.pct);
  if (!Number.isFinite(linesPct)) {
    return { valid: false, stale: false, passed: false, reason: 'coverage summary total.lines.pct is not finite' };
  }

  const floorCheck = evaluateCoverageFloors(report);
  const passed = Boolean(report.floors.passed) && floorCheck.passed;
  const reason = passed
    ? 'ok'
    : floorCheck.violations.length > 0
      ? floorCheck.violations.map((v) => v.reason).join('; ')
      : 'report.floors.passed is false';

  return {
    valid: true,
    stale: false,
    passed,
    floorCheck,
    linesPct: Number(linesPct.toFixed(2)),
    reason,
  };
}

/**
 * Ingest `Q-02` V8 line/branch/function coverage. Reuses `coverage/coverage-summary.json` ONLY
 * when `commit === HEAD` and `total` + `app.tierATotal` + `floors` are valid; otherwise runs
 * `scripts/run-coverage.mjs` fresh. Fails `verifyFailed` whenever floors or target fail.
 */
export function maybeIngestCoverageMetric(resultsById, options = {}) {
  if (options.skipCoverage === true) {
    return { ingested: false, skipped: true, verifyFailed: false };
  }

  const spec = getMetricSpec('Q-02');
  if (spec === undefined) {
    return { ingested: false, skipped: true, verifyFailed: false };
  }

  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const currentCommit = options.currentCommit ?? getShortCommitSha();
  const summaryPath =
    options.coverageSummaryPath ?? path.join(repoRoot, 'coverage', 'coverage-summary.json');

  const tryReadReport = () => {
    if (!existsSync(summaryPath)) {
      return null;
    }
    try {
      return JSON.parse(readFileSync(summaryPath, 'utf8'));
    } catch {
      return null;
    }
  };

  let report = tryReadReport();
  let validation = validateCoverageSummary(report, currentCommit);
  let reused = false;

  if (validation.valid && !validation.stale) {
    reused = true;
  } else {
    if (typeof options.runCoverage === 'function') {
      options.runCoverage();
    } else {
      const coverageScript = path.join(repoRoot, 'scripts', 'run-coverage.mjs');
      if (!existsSync(coverageScript)) {
        resultsById.set('Q-02', {
          id: 'Q-02',
          value: 0,
          pass: false,
          unit: spec.unit,
          notes: 'scripts/run-coverage.mjs not found',
        });
        return { ingested: true, skipped: false, reused: false, verifyFailed: true };
      }
      spawnSync(process.execPath, [coverageScript], {
        cwd: repoRoot,
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    }
    report = tryReadReport();
    validation = validateCoverageSummary(report, currentCommit);
  }

  if (!validation.valid || report === null) {
    resultsById.set('Q-02', {
      id: 'Q-02',
      value: 0,
      pass: false,
      unit: spec.unit,
      notes: `coverage summary invalid after fresh run: ${validation.reason}`,
    });
    return { ingested: true, skipped: false, reused, verifyFailed: true, reason: validation.reason };
  }

  const value = validation.linesPct;
  const pass =
    validation.passed &&
    Boolean(report.floors?.passed) &&
    evaluateAgainstTarget(spec.comparator, value, spec.target);

  const total = report.total;
  const tierA = report.app.tierATotal;
  const baseNotes =
    `headless lines=${Number(total.lines.pct).toFixed(2)}% (>=87%), branches=${Number(total.branches.pct).toFixed(2)}% (>=76%), funcs=${Number(total.functions.pct).toFixed(2)}% (>=95%); ` +
    `app Tier-A lines=${Number(tierA.lines.pct).toFixed(2)}% (>=93%), branches=${Number(tierA.branches.pct).toFixed(2)}% (>=86%), funcs=${Number(tierA.functions.pct).toFixed(2)}% (>=88%); commit=${report.commit}`;
  const notes = pass ? baseNotes : `${baseNotes}; VIOLATIONS: ${validation.reason}`;

  resultsById.set('Q-02', {
    id: 'Q-02',
    value,
    pass,
    unit: spec.unit,
    notes,
  });

  return {
    ingested: true,
    skipped: false,
    reused,
    verifyFailed: !pass,
    value,
    violations: validation.floorCheck.violations,
  };
}

/**
 * Scan all `packages/*\/src/**` source files for forbidden `eslint-disable` comments
 * targeting `no-fallthrough`, `no-floating-promises`, `no-misused-promises`, or rule-less
 * blanket disables (ADR 021 / Pillar 2B `Q-04` anti-gaming guard).
 */
export function scanForbiddenEslintDisables(repoRoot = REPO_ROOT) {
  const packagesDir = path.join(repoRoot, 'packages');
  const violations = [];
  if (!existsSync(packagesDir)) {
    return violations;
  }

  const walkSource = (dir) => {
    for (const entry of readdirSync(dir).sort()) {
      const fullPath = path.join(dir, entry);
      const st = statSync(fullPath);
      if (st.isDirectory()) {
        walkSource(fullPath);
        continue;
      }
      if (!SOURCE_CODE_EXTENSIONS.has(path.extname(entry).toLowerCase())) {
        continue;
      }
      const content = readFileSync(fullPath, 'utf8');
      const relPath = path.relative(repoRoot, fullPath).replaceAll('\\', '/');
      const commentRe = /\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g;
      let match;
      while ((match = commentRe.exec(content)) !== null) {
        const rawComment = match[0];
        if (!rawComment.includes('eslint-disable')) {
          continue;
        }
        const stripped = rawComment
          .replace(/^\/\//, '')
          .replace(/^\/\*/, '')
          .replace(/\*\/$/, '')
          .trim();
        const isForbiddenRule = FORBIDDEN_ESLINT_RULE_RE.test(stripped);
        const isBlanketDisable = BLANKET_ESLINT_DISABLE_RE.test(stripped);
        if (isForbiddenRule || isBlanketDisable) {
          const line = content.slice(0, match.index).split(/\r?\n/).length;
          violations.push({
            file: relPath,
            line,
            comment: stripped.slice(0, 140),
          });
        }
      }
    }
  };

  for (const pkgEntry of readdirSync(packagesDir).sort()) {
    const srcDir = path.join(packagesDir, pkgEntry, 'src');
    if (existsSync(srcDir) && statSync(srcDir).isDirectory()) {
      walkSource(srcDir);
    }
  }

  return violations;
}

function runEslintGroupsJson(repoRoot = REPO_ROOT) {
  const eslintBin = path.join(repoRoot, 'node_modules', 'eslint', 'bin', 'eslint.js');
  if (!existsSync(eslintBin)) {
    return Promise.resolve({
      exitCode: 1,
      totalErrors: 1,
      totalWarnings: 0,
      totalFiles: 0,
      parseError: `ESLint binary not found at ${eslintBin}`,
    });
  }

  const runOneGroup = (group) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [eslintBin, ...group.args, '--format=json'], {
        cwd: repoRoot,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: process.env,
      });
      let stdout = '';
      let stderr = '';
      child.stdout?.on('data', (chunk) => {
        stdout += String(chunk);
      });
      child.stderr?.on('data', (chunk) => {
        stderr += String(chunk);
      });
      child.on('error', (err) => {
        resolve({ id: group.id, code: 1, stdout, stderr: `${stderr}\n${err.message}`.trim() });
      });
      child.on('close', (code) => {
        resolve({ id: group.id, code: code ?? 1, stdout, stderr });
      });
    });

  return Promise.all(LINT_GROUPS.map((group) => runOneGroup(group))).then((groupResults) => {
    let exitCode = 0;
    let totalErrors = 0;
    let totalWarnings = 0;
    let totalFiles = 0;
    const parseErrors = [];

    for (const res of groupResults) {
      if (res.code !== 0) {
        exitCode = exitCode || res.code;
      }
      const trimmed = res.stdout.trim();
      if (trimmed.length === 0) {
        if (res.code !== 0) {
          parseErrors.push(`${res.id}: ${res.stderr.trim() || `exit ${res.code}`}`);
        }
        continue;
      }
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          totalFiles += parsed.length;
          for (const fileEntry of parsed) {
            totalErrors += Number(fileEntry?.errorCount ?? 0);
            totalWarnings += Number(fileEntry?.warningCount ?? 0);
          }
        } else {
          parseErrors.push(`${res.id}: unexpected non-array ESLint JSON output`);
        }
      } catch (err) {
        parseErrors.push(
          `${res.id}: failed to parse ESLint JSON (${err instanceof Error ? err.message : String(err)})`,
        );
      }
    }

    return {
      exitCode,
      totalErrors,
      totalWarnings,
      totalFiles,
      parseError: parseErrors.length > 0 ? parseErrors.join('; ') : null,
    };
  });
}

/**
 * Execute workspace ESLint live (never cached) for `Q-04`, asserting zero `eslint.baseline.mjs`,
 * `0` errors / `0` warnings, zero forbidden `eslint-disable` comments in `packages/*\/src/**`,
 * and recording exact wall-clock `durationMs`.
 */
export async function maybeIngestLintMetric(resultsById, options = {}) {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const spec = getMetricSpec('Q-04');
  if (spec === undefined) {
    return { ingested: false, verifyFailed: false };
  }

  const baselineExists = existsSync(path.join(repoRoot, 'eslint.baseline.mjs'));
  const forbiddenDisables = scanForbiddenEslintDisables(repoRoot);

  const startMs = performance.now();
  const lintOutcome =
    typeof options.runLint === 'function'
      ? await options.runLint(repoRoot)
      : await runEslintGroupsJson(repoRoot);
  const durationMs = Number((performance.now() - startMs).toFixed(1));

  const exitCode = Number(lintOutcome?.exitCode ?? 1);
  const totalErrors = Number(lintOutcome?.totalErrors ?? 0);
  const totalWarnings = Number(lintOutcome?.totalWarnings ?? 0);
  const totalFiles = Number(lintOutcome?.totalFiles ?? 0);
  const parseError = lintOutcome?.parseError ?? null;

  const extraExitFailure =
    (exitCode !== 0 || parseError !== null) && totalErrors === 0 && totalWarnings === 0 ? 1 : 0;
  const violationCount =
    totalErrors +
    totalWarnings +
    (baselineExists ? 1 : 0) +
    forbiddenDisables.length +
    extraExitFailure;

  const pass =
    exitCode === 0 &&
    parseError === null &&
    totalErrors === 0 &&
    totalWarnings === 0 &&
    !baselineExists &&
    forbiddenDisables.length === 0 &&
    evaluateAgainstTarget(spec.comparator, violationCount, spec.target);

  const issues = [];
  if (baselineExists) {
    issues.push('eslint.baseline.mjs exists (forbidden)');
  }
  if (forbiddenDisables.length > 0) {
    issues.push(
      `forbidden eslint-disable in ${forbiddenDisables
        .slice(0, 3)
        .map((v) => `${v.file}:${v.line}`)
        .join(', ')}`,
    );
  }
  if (parseError !== null) {
    issues.push(parseError);
  }

  const issueSuffix = issues.length > 0 ? `; FAIL: ${issues.join('; ')}` : '';
  const notes = `${totalErrors} errors, ${totalWarnings} warnings, ${baselineExists ? 1 : 0} baseline overrides, ${forbiddenDisables.length} forbidden disables across ${totalFiles} files in ${(durationMs / 1000).toFixed(2)} s (${Math.round(durationMs)} ms)${issueSuffix}`;

  resultsById.set('Q-04', {
    id: 'Q-04',
    value: violationCount,
    pass,
    unit: spec.unit,
    notes,
  });

  return {
    ingested: true,
    verifyFailed: !pass,
    durationMs,
    totalErrors,
    totalWarnings,
    totalFiles,
    baselineExists,
    forbiddenDisables,
  };
}

function hasDesktopDisplay(env = process.env) {
  const display = typeof env?.DISPLAY === 'string' ? env.DISPLAY.trim() : '';
  const wayland = typeof env?.WAYLAND_DISPLAY === 'string' ? env.WAYLAND_DISPLAY.trim() : '';
  return display.length > 0 || wayland.length > 0;
}

function countLiveHandsOnScripts(repoRoot = REPO_ROOT) {
  const scriptsDir = path.join(repoRoot, 'packages', 'app', 'handson', 'scripts');
  if (!existsSync(scriptsDir)) {
    return 0;
  }
  return readdirSync(scriptsDir).filter((name) => name.endsWith('.handson.ts')).length;
}

function hasValidProveFailureProof(summary, proveFailurePaths = []) {
  const embedded = summary?.proveFailureProof;
  if (
    embedded &&
    typeof embedded === 'object' &&
    typeof embedded.commit === 'string' &&
    embedded.commit.trim().length > 0 &&
    embedded.commit.trim() !== 'unknown' &&
    Array.isArray(embedded.scriptIds) &&
    embedded.scriptIds.length > 0 &&
    typeof embedded.totalSteps === 'number' &&
    embedded.totalSteps > 0 &&
    embedded.provedFailCount === embedded.totalSteps
  ) {
    return true;
  }

  for (const pfPath of proveFailurePaths) {
    if (!existsSync(pfPath)) {
      continue;
    }
    try {
      const parsed = JSON.parse(readFileSync(pfPath, 'utf8'));
      if (
        parsed?.schemaVersion === '1.0.0' &&
        parsed?.status === 'PROVED_FAIL' &&
        parsed?.mode === 'prove-failure' &&
        typeof parsed?.commit === 'string' &&
        parsed.commit.trim() === String(summary?.commit ?? '').trim() &&
        typeof parsed?.totalSteps === 'number' &&
        parsed.totalSteps > 0 &&
        parsed.provedFailCount === parsed.totalSteps &&
        parsed.failCount === 0
      ) {
        return true;
      }
    } catch {
      // Ignore unreadable prove-failure file.
    }
  }

  return false;
}

/**
 * Validate a `HandsOnSummaryV1` JSON payload against every ADR 021 / Pillar 2B control (`Q-05`).
 */
export function validateHandsOnSummary(summary, options = {}) {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const minScriptsDiscovered = Math.max(
    HANDSON_MIN_SCRIPTS,
    typeof options.minScriptsDiscovered === 'number'
      ? options.minScriptsDiscovered
      : countLiveHandsOnScripts(repoRoot),
  );

  if (!summary || typeof summary !== 'object') {
    return { valid: false, reason: 'hands-on summary missing or invalid' };
  }
  if (summary.schemaVersion !== '1.0.0') {
    return {
      valid: false,
      reason: `unsupported hands-on schemaVersion "${String(summary.schemaVersion)}"`,
    };
  }
  if (summary.mode !== 'normal') {
    return { valid: false, reason: `hands-on mode is "${String(summary.mode)}" (must be "normal")` };
  }
  if (summary.status !== 'PASS') {
    return { valid: false, reason: `hands-on status is "${String(summary.status)}" (must be "PASS")` };
  }
  if (summary.threshold !== HANDSON_IMMUTABLE_THRESHOLD) {
    return {
      valid: false,
      reason: `hands-on threshold=${String(summary.threshold)} !== immutable ${HANDSON_IMMUTABLE_THRESHOLD}`,
    };
  }
  if (summary.maxDiffPixelRatio !== HANDSON_IMMUTABLE_MAX_DIFF_RATIO) {
    return {
      valid: false,
      reason: `hands-on maxDiffPixelRatio=${String(summary.maxDiffPixelRatio)} !== immutable ${HANDSON_IMMUTABLE_MAX_DIFF_RATIO}`,
    };
  }
  if (summary.zeroHookGuardPassed !== true || summary.zeroHookViolations !== 0) {
    return {
      valid: false,
      reason: `zero-hook guard failed (passed=${String(summary.zeroHookGuardPassed)}, violations=${String(summary.zeroHookViolations)})`,
    };
  }
  if (
    typeof summary.scriptsDiscovered !== 'number' ||
    summary.scriptsDiscovered < minScriptsDiscovered ||
    summary.scriptsExecuted !== summary.scriptsDiscovered
  ) {
    return {
      valid: false,
      reason: `incomplete script execution (${String(summary.scriptsExecuted)}/${String(summary.scriptsDiscovered)}; require all >= ${minScriptsDiscovered})`,
    };
  }
  if (typeof summary.totalSteps !== 'number' || summary.totalSteps < HANDSON_MIN_STEPS) {
    return {
      valid: false,
      reason: `insufficient totalSteps=${String(summary.totalSteps)} (require >= ${HANDSON_MIN_STEPS})`,
    };
  }
  if (
    summary.passCount !== summary.totalSteps ||
    summary.failCount !== 0 ||
    summary.newCount !== 0
  ) {
    return {
      valid: false,
      reason: `step counts not 100% PASS (pass=${String(summary.passCount)}/${String(summary.totalSteps)}, fail=${String(summary.failCount)}, new=${String(summary.newCount)})`,
    };
  }
  if (
    summary.consoleErrorCount !== 0 ||
    summary.pageErrorCount !== 0 ||
    summary.webglErrorCount !== 0
  ) {
    return {
      valid: false,
      reason: `browser runtime errors present (console=${String(summary.consoleErrorCount)}, page=${String(summary.pageErrorCount)}, webgl=${String(summary.webglErrorCount)})`,
    };
  }
  if (
    typeof summary.maxObservedDiffRatio !== 'number' ||
    !Number.isFinite(summary.maxObservedDiffRatio) ||
    summary.maxObservedDiffRatio > HANDSON_IMMUTABLE_MAX_DIFF_RATIO
  ) {
    return {
      valid: false,
      reason: `maxObservedDiffRatio=${String(summary.maxObservedDiffRatio)} exceeds ${HANDSON_IMMUTABLE_MAX_DIFF_RATIO}`,
    };
  }

  const proveFailurePaths = options.proveFailurePaths ?? [
    path.join(repoRoot, 'packages', 'app', 'handson-artifacts', 'latest-prove-failure.json'),
  ];
  if (!hasValidProveFailureProof(summary, proveFailurePaths)) {
    return { valid: false, reason: 'missing verified PROVED_FAIL negative-control proof' };
  }

  const commitRef = typeof summary.commit === 'string' ? summary.commit.trim() : '';
  if (!isValidCommitRef(commitRef)) {
    return { valid: false, reason: `invalid hands-on report commit "${String(summary.commit)}"` };
  }
  if (!isCommitAncestorOfHead(commitRef, options)) {
    return { valid: false, reason: `hands-on commit "${commitRef}" is not an ancestor of HEAD` };
  }

  const changedFiles = getChangedFilesSinceCommit(commitRef, HANDSON_DIRTY_PATHS, options);
  if (changedFiles.length > 0) {
    return {
      valid: false,
      reason: `stale hands-on report (${commitRef}): ${changedFiles.length} app/handson file(s) changed (${changedFiles.slice(0, 3).join(', ')})`,
    };
  }

  return { valid: true, commit: commitRef };
}

/**
 * Ingest `Q-05` Layer 2 hands-on visual verification summary.
 * On `hostClass === 'ci'` or without `DISPLAY`/`WAYLAND_DISPLAY`, skips honestly (`BLOCKED`)
 * without writing a `MetricResult`.
 */
export function maybeIngestHandsOnMetric(resultsById, options = {}) {
  const hostClass = options.hostClass ?? (process.env.CI ? 'ci' : 'desktop');
  const env = options.env ?? process.env;
  if (hostClass === 'ci' || !hasDesktopDisplay(env)) {
    return {
      ingested: false,
      status: 'BLOCKED',
      reason: 'ci host: no desktop display',
    };
  }

  const spec = getMetricSpec('Q-05');
  if (spec === undefined) {
    return { ingested: false, status: 'SKIPPED', reason: 'Q-05 metric spec missing' };
  }

  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const candidatePaths = options.candidatePaths ?? [
    path.join(repoRoot, 'packages', 'app', 'handson-artifacts', 'latest-results.json'),
    path.join(repoRoot, 'docs', 'handson', 'reports', 'latest-handson-summary.json'),
  ];

  const rejections = [];
  for (const candidatePath of candidatePaths) {
    if (!existsSync(candidatePath)) {
      continue;
    }
    let parsed;
    try {
      parsed = JSON.parse(readFileSync(candidatePath, 'utf8'));
    } catch {
      rejections.push(`${path.basename(candidatePath)}: unreadable JSON`);
      continue;
    }

    const validation = validateHandsOnSummary(parsed, {
      ...options,
      proveFailurePaths: options.proveFailurePaths ?? [
        path.join(path.dirname(candidatePath), 'latest-prove-failure.json'),
        path.join(repoRoot, 'packages', 'app', 'handson-artifacts', 'latest-prove-failure.json'),
      ],
    });
    if (!validation.valid) {
      rejections.push(`${path.basename(candidatePath)}: ${validation.reason}`);
      continue;
    }

    const value = Number(((parsed.passCount / parsed.totalSteps) * 100).toFixed(2));
    const pass = evaluateAgainstTarget(spec.comparator, value, spec.target);
    resultsById.set('Q-05', {
      id: 'Q-05',
      value,
      pass,
      unit: spec.unit,
      testCount: parsed.totalSteps,
      passedTestCount: parsed.passCount,
      notes: `${parsed.scriptsExecuted}/${parsed.scriptsDiscovered} scripts, ${parsed.passCount}/${parsed.totalSteps} PASS, 0 window.__ hooks, maxDiff=${(parsed.maxObservedDiffRatio * 100).toFixed(4)}% <= 0.5%, 0 errors, PROVED_FAIL verified (commit=${validation.commit})`,
    });

    return {
      ingested: true,
      status: 'PASS',
      source: candidatePath,
      value,
    };
  }

  return {
    ingested: false,
    status: 'SKIPPED',
    reason:
      rejections.length > 0
        ? rejections.join(' | ')
        : 'no committed or local HandsOnSummaryV1 report found',
  };
}

function hasCachedStepFiles(dir) {
  if (!existsSync(dir)) {
    return false;
  }
  const entries = readdirSync(dir);
  for (const entry of entries) {
    if (entry.startsWith('.') || entry.endsWith('.tmp')) {
      continue;
    }
    const fullPath = path.join(dir, entry);
    const st = statSync(fullPath);
    if (st.isDirectory()) {
      if (hasCachedStepFiles(fullPath)) {
        return true;
      }
    } else if (STEP_EXTENSIONS.has(path.extname(entry).toLowerCase())) {
      return true;
    }
  }
  return false;
}

function expectedMetricIdForCorpus(corpusId) {
  switch (corpusId) {
    case 'nist-mbe-pmi':
      return 'X-03';
    case 'abc-step-1000':
      return 'X-05';
    case 'fusion360-gallery':
      return 'F-02';
    case 'voron-2.4':
      return 'P-14';
    default:
      return null;
  }
}

function extractFusionReplayedCount(summary) {
  if (typeof summary?.replayedCount === 'number' && Number.isInteger(summary.replayedCount)) {
    return summary.replayedCount;
  }
  if (typeof summary?.replayedModels === 'number' && Number.isInteger(summary.replayedModels)) {
    return summary.replayedModels;
  }
  const notes = typeof summary?.result?.notes === 'string' ? summary.result.notes : '';
  const match = /\breplayed=(\d+)\b/.exec(notes);
  if (match !== null) {
    const parsed = Number.parseInt(match[1], 10);
    return Number.isInteger(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Validate a `CorpusReplaySummaryV1` (either live or committed under `docs/benchmarks/corpora/`)
 * against all ADR 021 / Pillar 2B anti-gaming controls (`X-03`, `X-05`, `F-02`, `P-14`).
 */
export function validateCorpusReplaySummary(summary, descriptor, options = {}) {
  if (!summary || typeof summary !== 'object' || !descriptor) {
    return { valid: false, reason: 'corpus summary or descriptor is missing' };
  }
  if (summary.schemaVersion !== '1.0.0') {
    return {
      valid: false,
      reason: `unsupported corpus summary schemaVersion "${String(summary.schemaVersion)}"`,
    };
  }
  const expectedMetricId = expectedMetricIdForCorpus(descriptor.id);
  if (summary.corpusId !== descriptor.id || summary.metricId !== expectedMetricId) {
    return {
      valid: false,
      reason: `corpus/metric mismatch (${String(summary.corpusId)}/${String(summary.metricId)} !== ${descriptor.id}/${String(expectedMetricId)})`,
    };
  }
  if (summary.pinnedRef !== descriptor.pinnedRef) {
    return {
      valid: false,
      reason: `pinnedRef mismatch (${String(summary.pinnedRef)} !== ${descriptor.pinnedRef})`,
    };
  }
  if (summary.manifestChecksumsPinned !== true) {
    return { valid: false, reason: 'manifest checksums are not pinned (PENDING_ONLINE_PIN rejected)' };
  }
  if (summary.licenseAccepted !== true) {
    return { valid: false, reason: 'corpus license acknowledgment (.license-ack.json) missing or false' };
  }
  if (summary.leakedHandles !== 0) {
    return {
      valid: false,
      reason: `P-13 handle leak recorded (leakedHandles=${String(summary.leakedHandles)})`,
    };
  }

  const totalModels = Number(summary.totalModels);
  const passedModels = Number(summary.passedModels);
  const crashes = Number(summary.crashes);
  if (
    !Number.isInteger(totalModels) ||
    totalModels <= 0 ||
    !Number.isInteger(passedModels) ||
    passedModels < 0 ||
    passedModels > totalModels ||
    !Number.isInteger(crashes) ||
    crashes < 0
  ) {
    return { valid: false, reason: 'invalid totalModels/passedModels/crashes counts in summary' };
  }

  if (expectedMetricId === 'X-03') {
    if (totalModels !== descriptor.expectedModelCount) {
      return {
        valid: false,
        reason: `X-03 subset rejected: totalModels=${totalModels} !== expectedModelCount=${descriptor.expectedModelCount}`,
      };
    }
    if (crashes !== 0) {
      return { valid: false, reason: `X-03 crashes=${crashes} (must be 0)` };
    }
  } else if (expectedMetricId === 'X-05') {
    if (totalModels !== 1000) {
      return { valid: false, reason: `X-05 subset rejected: totalModels=${totalModels} !== 1000` };
    }
    // ADR 021 §7 Owner-Approved Disposition: reject any pass=true claim when crashes > 0,
    // while admitting honestly failing (pass=false) summaries so SCORECARD.md records empirical FAIL.
    if (crashes !== 0 && summary.result?.pass !== false) {
      return { valid: false, reason: `X-05 crashes=${crashes} (must be 0 for PASS)` };
    }
  } else if (expectedMetricId === 'F-02') {
    if (totalModels !== 1725) {
      return { valid: false, reason: `F-02 subset rejected: totalModels=${totalModels} !== 1725` };
    }
    if (crashes !== 0) {
      return { valid: false, reason: `F-02 crashes=${crashes} (must be 0)` };
    }
    const replayedCount = extractFusionReplayedCount(summary);
    if (replayedCount === null || replayedCount < passedModels || passedModels === 0) {
      return {
        valid: false,
        reason: `F-02 genuine replay proof failed (replayed=${String(replayedCount)}, passed=${passedModels})`,
      };
    }
  } else if (expectedMetricId === 'P-14') {
    if (totalModels < descriptor.expectedModelCount || crashes !== 0) {
      return {
        valid: false,
        reason: `MG-5 Voron summary invalid (totalModels=${totalModels}, crashes=${crashes})`,
      };
    }
  }

  const result = summary.result;
  if (
    !result ||
    typeof result !== 'object' ||
    result.id !== expectedMetricId ||
    typeof result.value !== 'number' ||
    !Number.isFinite(result.value) ||
    typeof result.pass !== 'boolean'
  ) {
    return { valid: false, reason: 'corpus summary contains invalid MetricResult payload' };
  }

  const spec = getMetricSpec(expectedMetricId);
  if (spec !== undefined) {
    const targetPass = evaluateAgainstTarget(spec.comparator, result.value, spec.target);
    if (result.pass && !targetPass) {
      return {
        valid: false,
        reason: `tampered pass=true on ${expectedMetricId} value=${result.value} (target ${spec.comparator} ${spec.target})`,
      };
    }
    if (expectedMetricId === 'X-03' && result.pass && passedModels !== totalModels) {
      return {
        valid: false,
        reason: `tampered X-03 pass=true with passedModels=${passedModels} !== totalModels=${totalModels}`,
      };
    }
  }

  if (options.skipGitCheck !== true) {
    const commitRef = typeof summary.commit === 'string' ? summary.commit.trim() : '';
    if (!isValidCommitRef(commitRef)) {
      return { valid: false, reason: `invalid corpus summary commit "${String(summary.commit)}"` };
    }
    if (!isCommitAncestorOfHead(commitRef, options)) {
      return { valid: false, reason: `corpus summary commit "${commitRef}" is not an ancestor of HEAD` };
    }
    const changedFiles = getChangedFilesSinceCommit(commitRef, CORPORA_DIRTY_PATHS, options);
    if (changedFiles.length > 0) {
      return {
        valid: false,
        reason: `stale corpus summary (${commitRef}): kernel/adapter/sketch/bench modified (${changedFiles.slice(0, 3).join(', ')})`,
      };
    }
  }

  return { valid: true };
}

/**
 * Optionally replay locally cached external corpora (`F-02`, `X-03`, `X-05`, `P-14`) or ingest
 * verified commit-fresh summaries from `docs/benchmarks/corpora/<id>-summary.json`.
 * Makes strictly `0` network calls and NEVER fabricates passing metric results when uncached.
 */
export async function maybeIngestCachedCorpora(
  resultsById,
  {
    skipCorpora = false,
    corpusCacheDir = path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR),
    corporaSummaryDir = path.join(REPO_ROOT, 'docs', 'benchmarks', 'corpora'),
    useCachedCorporaSummary = false,
    currentCommit = getShortCommitSha(),
    hostClass = 'desktop',
    repoRoot = REPO_ROOT,
    replayFn = replayAllCachedCorpora,
    isCommitAncestor,
    getChangedFiles,
  } = {},
) {
  if (skipCorpora) {
    return { skippedAll: true, entries: [], verifyFailed: false };
  }

  const entries = [];
  let verifyFailed = false;
  const gitOpts = { repoRoot, isCommitAncestor, getChangedFiles };

  const tryLoadCommittedSummary = (corpusId, descriptor, requireExactHeadCommit) => {
    const summaryPath = path.join(corporaSummaryDir, `${corpusId}-summary.json`);
    if (!existsSync(summaryPath)) {
      return { found: false, valid: false, reason: 'corpus not cached — run npm run bench:fetch-corpora' };
    }
    let parsed;
    try {
      parsed = JSON.parse(readFileSync(summaryPath, 'utf8'));
    } catch {
      return { found: true, valid: false, reason: `unreadable ${corpusId}-summary.json` };
    }
    if (
      requireExactHeadCommit &&
      String(parsed?.commit ?? '').trim() !== String(currentCommit ?? '').trim()
    ) {
      return {
        found: true,
        valid: false,
        reason: `cached summary commit (${String(parsed?.commit)}) !== HEAD (${currentCommit})`,
      };
    }
    const validation = validateCorpusReplaySummary(parsed, descriptor, gitOpts);
    if (!validation.valid) {
      return { found: true, valid: false, reason: validation.reason };
    }
    return { found: true, valid: true, summary: parsed };
  };

  for (const corpusId of CORPUS_IDS) {
    const descriptor = getCorpusDescriptor(corpusId);
    const metricId = expectedMetricIdForCorpus(corpusId);
    if (descriptor === undefined || metricId === null) {
      continue;
    }

    const corpusDir = path.join(corpusCacheDir, descriptor.cacheSubdir);
    const locallyCached = hasCachedStepFiles(corpusDir);

    if (locallyCached) {
      if (useCachedCorporaSummary) {
        const cached = tryLoadCommittedSummary(corpusId, descriptor, true);
        if (cached.valid) {
          const spec = getMetricSpec(metricId);
          resultsById.set(metricId, {
            ...cached.summary.result,
            unit: cached.summary.result.unit ?? spec?.unit,
          });
          if (spec?.gate === 'verify' && !cached.summary.result.pass) {
            verifyFailed = true;
          }
          entries.push({
            corpusId,
            metricId,
            status: 'measured',
            source: 'cached-summary',
            result: cached.summary.result,
          });
          continue;
        }
      }

      const replaySummary = await replayFn({
        corpus: corpusId,
        cacheDir: corpusCacheDir,
      });
      const entry = replaySummary.entries[0];
      if (!entry || entry.status !== 'measured' || entry.result === null) {
        entries.push({
          corpusId,
          metricId,
          status: 'skipped',
          skipped: entry?.skipped ?? 'corpus not cached — run npm run bench:fetch-corpora',
          result: null,
        });
        continue;
      }

      const builtSummary = buildCorpusReplaySummary(entry, {
        cacheDir: corpusCacheDir,
        hostClass,
        commit: currentCommit,
      });
      const summaryToValidate =
        builtSummary !== null && typeof entry.replayedCount === 'number'
          ? { ...builtSummary, replayedCount: entry.replayedCount }
          : builtSummary;

      const validation = validateCorpusReplaySummary(summaryToValidate, descriptor, {
        skipGitCheck: true,
      });

      if (entry.leakedHandles > 0) {
        verifyFailed = true;
      }

      if (!validation.valid) {
        entries.push({
          corpusId,
          metricId,
          status: 'skipped',
          skipped: `live replay rejected by anti-gaming gate: ${validation.reason}`,
          result: null,
        });
        continue;
      }

      const spec = getMetricSpec(metricId);
      resultsById.set(metricId, {
        ...entry.result,
        unit: entry.result.unit ?? spec?.unit,
      });
      if (spec?.gate === 'verify' && !entry.result.pass) {
        verifyFailed = true;
      }
      entries.push(entry);
      continue;
    }

    // Uncached locally: try verified commit-fresh summary in docs/benchmarks/corpora/<id>-summary.json
    const committed = tryLoadCommittedSummary(corpusId, descriptor, false);
    if (committed.valid) {
      const spec = getMetricSpec(metricId);
      resultsById.set(metricId, {
        ...committed.summary.result,
        unit: committed.summary.result.unit ?? spec?.unit,
      });
      if (spec?.gate === 'verify' && !committed.summary.result.pass) {
        verifyFailed = true;
      }
      entries.push({
        corpusId,
        metricId,
        status: 'measured',
        source: 'committed-summary',
        result: committed.summary.result,
      });
    } else {
      entries.push({
        corpusId,
        metricId,
        status: 'skipped',
        skipped: committed.reason,
        result: null,
      });
    }
  }

  return {
    skippedAll: false,
    entries,
    verifyFailed,
  };
}

/**
 * Optionally execute desktop Chromium viewport & Web Worker perf benchmarks
 * (`packages/app/perf/run-browser-perf.ts`) whenever `packages/app/dist/assets/`
 * exists and `--skip-browser-perf` is not set. Populates `host.gpuRenderer` and
 * `host.browser`, ingests `P-01`, `P-02` (combined Worker + Node), `P-11`, `P-17`,
 * and hardware-GPU-only `P-09`, `P-10`, `A-03`.
 */
function maybeIngestBrowserPerfMetrics(
  resultsById,
  { skipBrowserPerf, hostClass, noWrite, tmpBrowserPerfJson },
) {
  const perfScriptPath = path.join(REPO_ROOT, 'packages', 'app', 'perf', 'run-browser-perf.ts');
  const distAssetsDir = path.join(REPO_ROOT, 'packages', 'app', 'dist', 'assets');
  if (skipBrowserPerf || !existsSync(perfScriptPath) || !existsSync(distAssetsDir)) {
    return {
      ingested: false,
      gpuRenderer: null,
      browser: null,
      skipped: [],
      e02Artifact: null,
      failed: false,
    };
  }

  const args = [
    perfScriptPath,
    '--json',
    `--host-class=${hostClass}`,
    `--out=${tmpBrowserPerfJson}`,
  ];
  if (noWrite) {
    args.push('--no-write');
  }

  let stdout = '';
  try {
    stdout = execFileSync(process.execPath, args, {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (error) {
    const stderr = typeof error?.stderr === 'string' ? error.stderr.trim() : '';
    const detail = stderr || (error instanceof Error ? error.message : String(error));
    process.stderr.write(`[sjcad bench] browser perf runner failed: ${detail}\n`);
    return {
      ingested: false,
      gpuRenderer: null,
      browser: null,
      skipped: [],
      e02Artifact: null,
      failed: true,
    };
  }

  let parsed = null;
  if (existsSync(tmpBrowserPerfJson)) {
    parsed = JSON.parse(readFileSync(tmpBrowserPerfJson, 'utf8'));
  } else {
    const jsonStart = stdout.indexOf('{');
    if (jsonStart >= 0) {
      parsed = JSON.parse(stdout.slice(jsonStart));
    }
  }
  if (parsed === null) {
    process.stderr.write('[sjcad bench] browser perf runner did not emit JSON output\n');
    return {
      ingested: false,
      gpuRenderer: null,
      browser: null,
      skipped: [],
      e02Artifact: null,
      failed: true,
    };
  }
  const gpuRenderer =
    typeof parsed?.host?.gpuRenderer === 'string' && parsed.host.gpuRenderer.trim().length > 0
      ? parsed.host.gpuRenderer.trim()
      : null;
  const browser =
    typeof parsed?.host?.browser === 'string' && parsed.host.browser.trim().length > 0
      ? parsed.host.browser.trim()
      : null;

  const incomingResults = Array.isArray(parsed?.results) ? parsed.results : [];
  for (const result of incomingResults) {
    const spec = getMetricSpec(result?.id);
    if (spec === undefined || typeof result?.value !== 'number' || !Number.isFinite(result.value)) {
      continue;
    }

    if (result.id === 'P-02') {
      const existingNode = resultsById.get('P-02');
      const nodeMed = existingNode !== undefined ? existingNode.value : null;
      const workerMed = result.value;
      const workerPass = evaluateAgainstTarget(spec.comparator, workerMed, spec.target);
      const nodePass =
        nodeMed === null ? true : evaluateAgainstTarget(spec.comparator, nodeMed, spec.target);
      const combinedNotes = [
        result.notes ? String(result.notes) : `Browser Worker med=${workerMed} ms`,
        nodeMed !== null ? `Node cold med=${nodeMed} ms` : null,
      ]
        .filter((part) => part !== null && part.length > 0)
        .join('; ');
      resultsById.set('P-02', {
        id: 'P-02',
        value: workerMed,
        pass: workerPass && nodePass,
        unit: result.unit ?? spec.unit,
        ...(Array.isArray(result.samples) ? { samples: result.samples } : {}),
        notes: combinedNotes,
      });
      continue;
    }

    const pass =
      typeof result.pass === 'boolean'
        ? result.pass
        : evaluateAgainstTarget(spec.comparator, result.value, spec.target);
    resultsById.set(result.id, {
      id: result.id,
      value: result.value,
      pass,
      unit: result.unit ?? spec.unit,
      ...(Array.isArray(result.samples) ? { samples: result.samples } : {}),
      ...(typeof result.notes === 'string' && result.notes.length > 0
        ? { notes: result.notes }
        : {}),
    });
  }

  return {
    ingested: true,
    gpuRenderer,
    browser,
    skipped: Array.isArray(parsed?.skipped) ? parsed.skipped : [],
    e02Artifact: parsed?.e02Artifact ?? null,
    failed: false,
  };
}

function isCrossOsArtifactLike(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    (value.schemaVersion === '1.0.0' || value.schemaVersion === '1.1.0') &&
    (value.platform === 'linux' || value.platform === 'darwin' || value.platform === 'win32') &&
    typeof value.stepAp214Sha256 === 'string' &&
    typeof value.stepAp242Sha256 === 'string'
  );
}

/**
 * Load cross-OS Chromium determinism artifacts from `docs/benchmarks/cross-os/` (both
 * commit-stamped `e02-summary-<commit>.json` and individual `e02-determinism-*.json`),
 * select the newest single-commit bucket via `selectLatestCrossOsCommitArtifacts`
 * (eliminating alphabetical SHA overwrites), and evaluate strictly via
 * `compareCrossOsDeterminismReports(selected, { requireSameCommit: true, requireSvgDxf: true })`.
 *
 * Emits `E-02` into `resultsById` ONLY when all 3 required OSes (`linux`, `darwin`, `win32`)
 * exist at the same commit; otherwise stays honestly unmeasured (`not yet measured`).
 */
export function maybeIngestCrossOsDeterminism(resultsById, currentArtifact, options = {}) {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const crossOsDir = options.crossOsDir ?? path.join(repoRoot, 'docs', 'benchmarks', 'cross-os');
  const preferredCommit = options.preferredCommit;
  const artifacts = [];

  if (existsSync(crossOsDir)) {
    const entries = readdirSync(crossOsDir).filter((f) => f.endsWith('.json'));

    // 1. Load artifacts from commit-stamped e02-summary-<commit>.json files
    for (const file of entries) {
      if (!file.startsWith('e02-summary-')) {
        continue;
      }
      try {
        const parsed = JSON.parse(readFileSync(path.join(crossOsDir, file), 'utf8'));
        if (parsed?.schemaVersion === '1.0.0' && Array.isArray(parsed?.artifacts)) {
          for (const item of parsed.artifacts) {
            if (isCrossOsArtifactLike(item)) {
              artifacts.push(item);
            }
          }
        }
      } catch {
        // Ignore unreadable summary files.
      }
    }

    // 2. Load individual e02-determinism-*.json artifacts (schema 1.0.0 or 1.1.0)
    for (const file of entries) {
      if (!file.startsWith('e02-determinism-')) {
        continue;
      }
      try {
        const parsed = JSON.parse(readFileSync(path.join(crossOsDir, file), 'utf8'));
        if (isCrossOsArtifactLike(parsed)) {
          artifacts.push(parsed);
        }
      } catch {
        // Ignore unreadable artifact files.
      }
    }
  }

  if (isCrossOsArtifactLike(currentArtifact)) {
    artifacts.push(currentArtifact);
  }

  if (artifacts.length === 0) {
    return null;
  }

  const selected = selectLatestCrossOsCommitArtifacts(
    artifacts,
    typeof preferredCommit === 'string' && preferredCommit.trim().length > 0
      ? { preferredCommit: preferredCommit.trim() }
      : undefined,
  );

  if (selected.length === 0) {
    return null;
  }

  const comparison = compareCrossOsDeterminismReports(selected, {
    requireSameCommit: true,
    requireSvgDxf: true,
  });
  if (comparison.complete) {
    resultsById.set('E-02', {
      id: 'E-02',
      value: comparison.pass ? 100 : 0,
      pass: comparison.pass,
      unit: 'pct',
      notes: comparison.notes,
    });
  }
  return comparison;
}

async function main() {
  const {
    noWrite,
    hostClassOverride,
    checkRegression,
    skipE2e,
    skipBrowserPerf,
    skipCorpora,
    skipCoverage,
    allowStaleMutation,
    useCachedCorporaSummary,
    corpusCacheDir,
    maxRegressionRatio,
  } = parseArgs(process.argv.slice(2));
  const vitestBin = resolveVitestBinary();
  const stamp = `${process.pid}-${Date.now()}`;
  const tmpRunJsonPaths = [];
  const tmpBenchJson = path.join(os.tmpdir(), `sjcad-vitest-bench-${stamp}.json`);
  const tmpPwJson = path.join(os.tmpdir(), `sjcad-playwright-${stamp}.json`);
  const tmpBrowserPerfJson = path.join(os.tmpdir(), `sjcad-browser-perf-${stamp}.json`);
  const resultsDir = path.join(REPO_ROOT, 'docs', 'benchmarks', 'results');

  let overallExitCode = 0;

  try {
    // Load prior baselines BEFORE writing the current run's report.
    const priorReports = loadStoredReports(resultsDir);
    const commit = getShortCommitSha();
    const baseHost = captureHostFingerprint(hostClassOverride);

    // 1. Deterministic Vitest suites across all headless domain packages (`verify` gates)
    const vitestJsons = [];
    for (const pkg of HEADLESS_VITEST_PACKAGES) {
      const pkgDir = path.join(REPO_ROOT, pkg.relDir);
      if (!existsSync(path.join(pkgDir, 'tests'))) {
        continue;
      }
      const slug = pkg.relDir.replaceAll('/', '-');
      const tmpPkgJson = path.join(os.tmpdir(), `sjcad-vitest-run-${slug}-${stamp}.json`);
      tmpRunJsonPaths.push(tmpPkgJson);

      const runOutcome = runVitestSuite(vitestBin, pkgDir, tmpPkgJson);
      if (runOutcome.exitCode !== 0) {
        overallExitCode = overallExitCode || runOutcome.exitCode;
        if (runOutcome.failureDetail.length > 0) {
          process.stderr.write(
            `[sjcad bench] vitest run in ${pkg.name} exited ${runOutcome.exitCode}:\n${runOutcome.failureDetail}\n`,
          );
        }
      }
      vitestJsons.push(runOutcome.json);
    }

    const resultsById = aggregateVitestRunResults(vitestJsons);
    // Dedicated Wave 11 ingestion gates must never be accidentally scraped from Vitest describe/it titles.
    for (const dedicatedId of ['Q-01', 'Q-02', 'Q-04', 'Q-05', 'E-02', 'X-03', 'X-05', 'F-02']) {
      resultsById.delete(dedicatedId);
    }
    auditDeterministicBench2Suites(resultsById);

    // 2. Timed performance benchmark module (`tests/bench-perf.ts`)
    const perfModulePath = path.join(KERNEL_DIR, 'tests', 'bench-perf.ts');
    if (existsSync(perfModulePath)) {
      const perfMod = await import(pathToFileURL(perfModulePath).href);
      if (typeof perfMod.runTimedPerfBenchmarks === 'function') {
        const perfResults = await perfMod.runTimedPerfBenchmarks();
        for (const result of perfResults) {
          const spec = getMetricSpec(result.id);
          if (spec === undefined) {
            continue;
          }
          const unit = result.unit ?? spec.unit;
          const pass =
            typeof result.pass === 'boolean'
              ? result.pass
              : evaluateAgainstTarget(spec.comparator, result.value, spec.target);
          resultsById.set(result.id, {
            ...result,
            unit,
            pass,
          });
        }
      }
    }

    // 2b. Dynamic M5.1 assembly benchmark module (`packages/assembly/src/assembly-benchmark.ts`: P-12, P-14, A-04)
    const assemblyBenchPath = path.join(
      REPO_ROOT,
      'packages',
      'assembly',
      'src',
      'assembly-benchmark.ts',
    );
    if (existsSync(assemblyBenchPath)) {
      const asmBenchMod = await import(pathToFileURL(assemblyBenchPath).href);
      if (typeof asmBenchMod.runM51AssemblyBenchmarks === 'function') {
        const asmResults = await asmBenchMod.runM51AssemblyBenchmarks();
        for (const result of asmResults) {
          const spec = getMetricSpec(result.id);
          if (spec === undefined) {
            continue;
          }
          const unit = result.unit ?? spec.unit;
          const pass =
            typeof result.pass === 'boolean'
              ? result.pass
              : evaluateAgainstTarget(spec.comparator, result.value, spec.target);
          resultsById.set(result.id, {
            ...result,
            unit,
            pass,
          });
        }
      }
    }

    // 2c. Dynamic M5.2 interference benchmark module (`packages/assembly/src/interference-benchmark.ts`: P-15)
    const interferenceBenchPath = path.join(
      REPO_ROOT,
      'packages',
      'assembly',
      'src',
      'interference-benchmark.ts',
    );
    if (existsSync(interferenceBenchPath)) {
      const clashBenchMod = await import(pathToFileURL(interferenceBenchPath).href);
      if (typeof clashBenchMod.runM52InterferenceBenchmarks === 'function') {
        const clashResults = await clashBenchMod.runM52InterferenceBenchmarks();
        for (const result of clashResults) {
          const spec = getMetricSpec(result.id);
          if (spec === undefined) {
            continue;
          }
          const unit = result.unit ?? spec.unit;
          const pass =
            typeof result.pass === 'boolean'
              ? result.pass
              : evaluateAgainstTarget(spec.comparator, result.value, spec.target);
          resultsById.set(result.id, {
            ...result,
            unit,
            pass,
          });
        }
      }
    }

    // 2d. Dynamic Wave 7 desktop benchmarks (`C-09` 100x100 @ 0.1 mm 51,200 tris & `HG-3` 4x36 full sweep)
    const camDropCutterPath = path.join(
      REPO_ROOT,
      'packages',
      'cam',
      'src',
      'toolpaths',
      'drop-cutter-3axis.ts',
    );
    if (existsSync(camDropCutterPath)) {
      const camDropMod = await import(pathToFileURL(camDropCutterPath).href);
      if (typeof camDropMod.runC09ParallelFinishBenchmark === 'function') {
        const currentHostClass = captureHostFingerprint(hostClassOverride).hostClass;
        const c09GridRes = currentHostClass === 'desktop' ? 161 : 71;
        const c09Spec = getMetricSpec('C-09');
        // 1 warm-up + 5 measured runs (ADR 011 median discipline)
        camDropMod.runC09ParallelFinishBenchmark({ gridRes: c09GridRes });
        const c09Samples = [];
        let lastC09 = null;
        for (let runIdx = 0; runIdx < 5; runIdx += 1) {
          lastC09 = camDropMod.runC09ParallelFinishBenchmark({ gridRes: c09GridRes });
          c09Samples.push(lastC09.computeMs);
        }
        const c09MedianMs = Number(computeMedian(c09Samples).toFixed(3));
        if (c09Spec !== undefined && lastC09 !== null) {
          resultsById.set('C-09', {
            id: 'C-09',
            value: c09MedianMs,
            unit: c09Spec.unit,
            pass: evaluateAgainstTarget(c09Spec.comparator, c09MedianMs, c09Spec.target),
            notes: `100x100 @ 0.1 mm (${lastC09.triangleCount} tris, ${lastC09.passCount} passes, BVH ${lastC09.bvhBuildMs.toFixed(1)} ms, 1 warm-up + 5 runs median)`,
          });
        }
      }
    }

    const hg3MovementPath = path.join(
      REPO_ROOT,
      'packages',
      'horology',
      'src',
      'kinematics',
      'hg3-movement.ts',
    );
    if (
      existsSync(hg3MovementPath) &&
      captureHostFingerprint(hostClassOverride).hostClass === 'desktop'
    ) {
      const calPath = path.join(
        REPO_ROOT,
        'packages',
        'horology',
        'src',
        'kinematics',
        'perpetual-calendar.ts',
      );
      const [{ createOcctWasmKernel }, hg3Mod, calMod] = await Promise.all([
        import('../src/adapter/occt-wasm-kernel.ts'),
        import(pathToFileURL(hg3MovementPath).href),
        import(pathToFileURL(calPath).href),
      ]);
      if (
        typeof createOcctWasmKernel === 'function' &&
        typeof hg3Mod.buildHg3MovementAssembly === 'function'
      ) {
        const hg3Kernel = await createOcctWasmKernel();
        try {
          const hg3 = hg3Mod.buildHg3MovementAssembly(hg3Kernel, {
            kinematicSteps: 36,
            includeStepExport: false,
            primaryStagesMode: 'epicycloid',
          });
          try {
            const sweep36 = hg3.verifyStageMeshes({ stepsPerStage: 36 });
            const calReport =
              typeof calMod.simulatePerpetualCalendarKinematics === 'function'
                ? calMod.simulatePerpetualCalendarKinematics()
                : null;
            if (
              !sweep36.passed ||
              sweep36.totalInterferenceSteps > 0 ||
              typeof hg3.staticInterference.interferenceCount !== 'number' ||
              hg3.staticInterference.interferenceCount > 0
            ) {
              throw new Error(
                `HG-3 4x36 desktop sweep detected interference (static=${String(hg3.staticInterference.interferenceCount)}, interferenceSteps=${sweep36.totalInterferenceSteps}, maxOverlap=${sweep36.maxOverlapVolumeMm3} mm^3)`,
              );
            }
            if (calReport !== null && (!calReport.passedA08 || calReport.maxLiftErrorMm > 1e-6)) {
              throw new Error(
                `48-month perpetual calendar lift exceeded 1e-6 mm (${calReport.maxLiftErrorMm} mm)`,
              );
            }
            const a08Spec = getMetricSpec('A-08');
            if (a08Spec !== undefined) {
              const ratioErr = hg3.goingTrainKinematics.maxRatioRelativeError;
              const calNote =
                calReport !== null
                  ? `; 48-mo calendar maxLiftErr=${calReport.maxLiftErrorMm.toExponential(2)} mm (<=1e-6 mm)`
                  : '';
              resultsById.set('A-08', {
                id: 'A-08',
                value: Number(ratioErr.toPrecision(4)),
                unit: a08Spec.unit,
                pass:
                  evaluateAgainstTarget(a08Spec.comparator, ratioErr, a08Spec.target) &&
                  (calReport === null || calReport.passedA08),
                notes: `4-stage 4,000:1 going train ratioErr=${ratioErr.toExponential(2)} (<=1e-9)${calNote}; HG-3 4x36 all-epicycloid Common(fuzzy=0): ${sweep36.totalInterferenceSteps}/${sweep36.totalStepsChecked} overlap`,
              });
            }
          } finally {
            hg3.releaseAll();
          }
          if (hg3Kernel.getActiveShapeCount() !== 0 || hg3Kernel.getWasmShapeCount() !== 0) {
            throw new Error(
              `HG-3 desktop sweep leaked WASM handles (active=${hg3Kernel.getActiveShapeCount()}, wasm=${hg3Kernel.getWasmShapeCount()})`,
            );
          }
        } finally {
          hg3Kernel.dispose();
        }
      }
    }

    // 2e. Dynamic Wave 8 desktop high-res 5-axis benchmarks (`C-04` 0.25 mm / 360 rulings NAS 979 & S-piece + `C-08` 5-class BVH collision)
    const camMultiaxisBenchPath = path.join(
      REPO_ROOT,
      'packages',
      'cam',
      'src',
      'benchmarks',
      'multiaxis-benchmarks.ts',
    );
    if (
      existsSync(camMultiaxisBenchPath) &&
      captureHostFingerprint(hostClassOverride).hostClass === 'desktop'
    ) {
      const [{ createOcctWasmKernel }, multiaxisBenchMod] = await Promise.all([
        import('../src/adapter/occt-wasm-kernel.ts'),
        import(pathToFileURL(camMultiaxisBenchPath).href),
      ]);
      if (
        typeof createOcctWasmKernel === 'function' &&
        typeof multiaxisBenchMod.runC04VirtualCutBenchmark === 'function' &&
        typeof multiaxisBenchMod.runC08SeededCollisionSuite === 'function'
      ) {
        const m72Kernel = await createOcctWasmKernel();
        try {
          const c04 = multiaxisBenchMod.runC04VirtualCutBenchmark(m72Kernel, {
            piece: 'both',
            triDexelPitchMm: 0.25,
            nasRulingCount: 360,
            sPieceRulingCount: 360,
            deviationToleranceMm: 0.05,
          });
          const c08 = multiaxisBenchMod.runC08SeededCollisionSuite(m72Kernel);
          if (m72Kernel.getActiveShapeCount() !== 0 || m72Kernel.getWasmShapeCount() !== 0) {
            throw new Error(
              `Wave 8 desktop M7.2 benchmark leaked WASM handles (active=${m72Kernel.getActiveShapeCount()}, wasm=${m72Kernel.getWasmShapeCount()})`,
            );
          }

          const c04Spec = getMetricSpec('C-04');
          if (c04Spec !== undefined && c04.nas979 !== undefined && c04.sPiece !== undefined) {
            const c04StepDeg = Number(c04.maxAxisStepDeg.toFixed(4));
            resultsById.set('C-04', {
              id: 'C-04',
              value: c04StepDeg,
              unit: c04Spec.unit,
              pass:
                c04.passed &&
                evaluateAgainstTarget(c04Spec.comparator, c04StepDeg, c04Spec.target),
              notes:
                `desktop 0.25 mm Tri-Dexel / 360 rulings: ` +
                `NAS 979 step=${c04.nas979.maxAxisStepDeg.toFixed(4)} deg, dev=${c04.nas979.deviationReport.maxDeviationMm.toFixed(4)} mm, gouges=${c04.nas979.deviationReport.gougeCount}, ram=${(c04.nas979.triDexelMemoryBytes / (1024 * 1024)).toFixed(2)} MiB; ` +
                `S-piece step=${c04.sPiece.maxAxisStepDeg.toFixed(4)} deg, dev=${c04.sPiece.deviationReport.maxDeviationMm.toFixed(4)} mm, gouges=${c04.sPiece.deviationReport.gougeCount}, ram=${(c04.sPiece.triDexelMemoryBytes / (1024 * 1024)).toFixed(2)} MiB`,
            });
          }

          const c08Spec = getMetricSpec('C-08');
          if (c08Spec !== undefined) {
            resultsById.set('C-08', {
              id: 'C-08',
              value: c08.catchRatePct,
              unit: c08Spec.unit,
              pass:
                c08.passed &&
                evaluateAgainstTarget(c08Spec.comparator, c08.catchRatePct, c08Spec.target),
              notes: `5/5 seeded collision classes caught (${c08.catchRatePct}%), falsePositives=${c08.falsePositiveCount}, tiltAway=${c08.tiltAwayAngleDeg.toFixed(1)} deg (G-code Vericut sub-facet DECLARED-GAP)`,
            });
          }
        } finally {
          m72Kernel.dispose();
        }
      }
    }

    // 3. Optional Vitest `.bench.ts` suites
    const benchFiles = [
      ...collectBenchFiles(path.join(KERNEL_DIR, 'tests')),
      ...collectBenchFiles(path.join(KERNEL_DIR, 'src')),
    ];
    if (benchFiles.length > 0) {
      const benchOutcome = runVitestBenchSuite(vitestBin, tmpBenchJson);
      if (benchOutcome.exitCode !== 0) {
        overallExitCode = benchOutcome.exitCode;
        if (benchOutcome.failureDetail.length > 0) {
          process.stderr.write(
            `[sjcad bench] vitest bench exited ${benchOutcome.exitCode}:\n${benchOutcome.failureDetail}\n`,
          );
        }
      }
      mergeVitestBenchResults(resultsById, benchOutcome.json);
    }

    // 4. Optional `P-18` Brotli q=11 bundle size ingestion when built dist/assets exists
    const bundleIngest = maybeIngestBundleSizeMetric(resultsById);
    if (bundleIngest.verifyFailed) {
      overallExitCode = overallExitCode || 1;
    }

    // 5. Optional Playwright E2E ingestion (`E-03`, `E-05`) when built dist/assets exists
    const pwIngest = maybeIngestPlaywrightMetrics(resultsById, tmpPwJson, skipE2e);
    if (pwIngest.verifyFailed || pwIngest.exitCode !== 0) {
      overallExitCode = overallExitCode || pwIngest.exitCode || 1;
    }

    // 6. Optional local-cache external corpus replay or verified commit-fresh summaries (`F-02`, `X-03`, `X-05`, `P-14`)
    const corporaIngest = await maybeIngestCachedCorpora(resultsById, {
      skipCorpora,
      corpusCacheDir,
      useCachedCorporaSummary,
      currentCommit: commit,
      hostClass: baseHost.hostClass,
    });
    if (corporaIngest.verifyFailed) {
      overallExitCode = overallExitCode || 1;
    }

    const generatedAtIso = new Date().toISOString();
    const dateStamp = generatedAtIso.slice(0, 10);

    // 7. Optional desktop Chromium viewport & Worker perf ingestion (P-01, P-02, P-09, P-10, A-03, P-11, P-17, E-02)
    const browserPerf = maybeIngestBrowserPerfMetrics(resultsById, {
      skipBrowserPerf,
      hostClass: baseHost.hostClass,
      noWrite,
      tmpBrowserPerfJson,
    });
    if (browserPerf.failed) {
      overallExitCode = overallExitCode || 1;
    }

    const e02Comparison = maybeIngestCrossOsDeterminism(resultsById, browserPerf.e02Artifact, {
      preferredCommit: commit,
    });

    // 7b. Group Q Quality Gates (`Q-01` mutation, `Q-02` V8 coverage, `Q-04` live ESLint, `Q-05` Layer 2 hands-on)
    const mutationIngest = maybeIngestMutationMetric(resultsById, {
      currentCommit: commit,
      hostClass: baseHost.hostClass,
      allowStaleMutation,
    });

    const coverageIngest = maybeIngestCoverageMetric(resultsById, {
      skipCoverage,
      currentCommit: commit,
    });
    if (coverageIngest.verifyFailed) {
      overallExitCode = overallExitCode || 1;
    }

    const lintIngest = await maybeIngestLintMetric(resultsById);
    if (lintIngest.verifyFailed) {
      overallExitCode = overallExitCode || 1;
    }

    const handsOnIngest = maybeIngestHandsOnMetric(resultsById, {
      hostClass: baseHost.hostClass,
    });

    const host = {
      ...baseHost,
      gpuRenderer: browserPerf.gpuRenderer,
      browser: browserPerf.browser,
    };

    const report = createBenchmarkReport({
      commit,
      generatedAtIso,
      host,
      results: [...resultsById.values()],
      registry: METRIC_REGISTRY,
    });

    // 8. Host-class-isolated median regression check (> 25% slowdown fails on CI / --check-regression)
    const enforceRegression = host.hostClass === 'ci' || checkRegression;
    const baseline = selectLatestBaselineReport(priorReports, host.hostClass, {
      excludeGeneratedAtIso: generatedAtIso,
    });
    const regression = compareBenchmarkRegression(
      report,
      baseline,
      METRIC_REGISTRY,
      maxRegressionRatio,
    );

    const jsonOutput = serializeBenchmarkReport(report);
    const markdownOutput = renderScorecardMarkdown(report, METRIC_REGISTRY);

    if (!noWrite) {
      mkdirSync(resultsDir, { recursive: true });
      const reportPath = path.join(resultsDir, `${dateStamp}-${commit}-${host.hostClass}.json`);
      const scorecardPath = path.join(REPO_ROOT, 'docs', 'benchmarks', 'SCORECARD.md');
      writeFileSync(reportPath, jsonOutput, 'utf8');
      writeFileSync(scorecardPath, markdownOutput, 'utf8');
      process.stdout.write(
        `[sjcad bench] commit=${commit} host=${host.hostClass} measured=${report.summary.measuredCount}/${report.summary.totalMetrics} parity=${report.summary.parityPassed}/${report.summary.parityTotal} lead=${report.summary.leadPassed}/${report.summary.leadTotal}\n` +
          `  report:    ${path.relative(REPO_ROOT, reportPath)}\n` +
          `  scorecard: ${path.relative(REPO_ROOT, scorecardPath)}\n`,
      );
    } else {
      process.stdout.write(
        `[sjcad bench --no-write] commit=${commit} host=${host.hostClass} measured=${report.summary.measuredCount}/${report.summary.totalMetrics} parity=${report.summary.parityPassed}/${report.summary.parityTotal} lead=${report.summary.leadPassed}/${report.summary.leadTotal}\n`,
      );
    }

    for (const r of report.results) {
      const spec = getMetricSpec(r.id);
      if (spec?.gate === 'bench' || HIGHLIGHTED_SUMMARY_METRICS.has(r.id)) {
        const status = r.pass ? 'PASS' : 'FAIL';
        const noteSuffix = r.notes ? ` (${r.notes})` : '';
        process.stdout.write(
          `  ${r.id}: ${r.value} ${r.unit ?? spec?.unit ?? ''} [${status}]${noteSuffix}\n`,
        );
      }
    }

    for (const skippedEntry of browserPerf.skipped) {
      if (skippedEntry && typeof skippedEntry.id === 'string') {
        process.stdout.write(
          `  ${skippedEntry.id}: skipped (${String(skippedEntry.reason ?? 'N/A')})\n`,
        );
      }
    }

    if (e02Comparison !== null && !e02Comparison.complete) {
      process.stdout.write(`[sjcad bench] E-02 cross-OS determinism: ${e02Comparison.notes}\n`);
    }

    if (!mutationIngest.ingested) {
      process.stdout.write(`[sjcad bench] Q-01 mutation: skipped (${mutationIngest.reason})\n`);
    }

    if (coverageIngest.skipped) {
      process.stdout.write('[sjcad bench] Q-02 coverage: skipped (--skip-coverage)\n');
    }

    if (!handsOnIngest.ingested) {
      process.stdout.write(
        `[sjcad bench] Q-05 hands-on visual: ${handsOnIngest.status} (${handsOnIngest.reason})\n`,
      );
    }

    if (corporaIngest.skippedAll) {
      process.stdout.write('[sjcad bench] corpora: skipped (--skip-corpora)\n');
    } else {
      for (const entry of corporaIngest.entries) {
        if (entry.status === 'skipped') {
          process.stdout.write(
            `[sjcad bench] corpus ${entry.corpusId} (${entry.metricId}): skipped (${entry.skipped})\n`,
          );
        }
      }
    }

    if (regression.skippedReason !== null) {
      process.stdout.write(
        `[sjcad bench] regression (${host.hostClass}): skipped (${regression.skippedReason})\n`,
      );
    } else if (regression.passed) {
      process.stdout.write(
        `[sjcad bench] regression (${host.hostClass}): PASS (${regression.comparisons.length} metrics vs baseline ${regression.baselineCommit}, threshold <= +${(maxRegressionRatio * 100).toFixed(0)}%)\n`,
      );
    } else {
      const summaryLines = regression.regressions.map(
        (r) =>
          `  - ${r.id} (${r.comparator}, ${r.unit}): baseline=${r.baselineValue} -> current=${r.currentValue} (degradation +${(r.regressionRatio * 100).toFixed(1)}% > +${(maxRegressionRatio * 100).toFixed(0)}%)`,
      );
      const message =
        `[sjcad bench] regression (${host.hostClass}): FAIL (${regression.regressions.length}/${regression.comparisons.length} regressed vs baseline ${regression.baselineCommit}):\n` +
        `${summaryLines.join('\n')}\n`;
      if (enforceRegression) {
        process.stderr.write(message);
        overallExitCode = overallExitCode || 1;
      } else {
        process.stdout.write(message);
      }
    }
  } finally {
    for (const tmpRunJson of tmpRunJsonPaths) {
      if (existsSync(tmpRunJson)) {
        rmSync(tmpRunJson, { force: true });
      }
    }
    if (existsSync(tmpBenchJson)) {
      rmSync(tmpBenchJson, { force: true });
    }
    if (existsSync(tmpPwJson)) {
      rmSync(tmpPwJson, { force: true });
    }
    if (existsSync(tmpBrowserPerfJson)) {
      rmSync(tmpBrowserPerfJson, { force: true });
    }
  }

  if (overallExitCode !== 0) {
    process.exit(overallExitCode);
  }
}

const isMainModule =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === SCRIPT_PATH;

if (isMainModule) {
  await main();
}
