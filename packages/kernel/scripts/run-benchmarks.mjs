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

import { execFileSync } from 'node:child_process';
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
} = await import('../src/bench/cross-os-determinism.ts');
const { DEFAULT_CORPUS_CACHE_DIR } = await import('../src/bench/corpus-manifest.ts');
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
const { replayAllCachedCorpora } = await import('./replay-corpora.mjs');

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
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
  'H-01',
  'H-02',
  'H-03',
  'H-04',
  'H-05',
  'H-06',
  'X-03',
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
]);

function parseArgs(argv) {
  let noWrite = false;
  let hostClassOverride = null;
  let checkRegression = false;
  let skipE2e = false;
  let skipBrowserPerf = false;
  let skipCorpora = false;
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
        'Usage: node packages/kernel/scripts/run-benchmarks.mjs [--no-write] [--skip-e2e] [--skip-browser-perf] [--skip-corpora] [--corpus-cache-dir=<path>] [--host-class=desktop|ci] [--check-regression] [--max-regression-ratio=0.25]\n',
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

/**
 * Optionally replay locally cached external corpora (`F-02`, `X-03`, `X-05`) via
 * `replay-corpora.mjs`. Missing `.corpus-cache/` or `--skip-corpora` never fails
 * the benchmark run and NEVER fabricates passing metric results.
 */
async function maybeIngestCachedCorpora(resultsById, { skipCorpora, corpusCacheDir }) {
  if (skipCorpora) {
    return { skippedAll: true, entries: [], verifyFailed: false };
  }

  const replaySummary = await replayAllCachedCorpora({
    corpus: 'all',
    cacheDir: corpusCacheDir,
  });

  for (const result of replaySummary.results) {
    const spec = getMetricSpec(result.id);
    if (spec === undefined) {
      continue;
    }
    resultsById.set(result.id, {
      ...result,
      unit: result.unit ?? spec.unit,
    });
  }

  return {
    skippedAll: false,
    entries: replaySummary.entries,
    verifyFailed: replaySummary.verifyFailed,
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

/**
 * Load all recorded cross-OS Chromium determinism artifacts from `docs/benchmarks/cross-os/`
 * and evaluate `E-02` via `compareCrossOsDeterminismReports`.
 * Emits `E-02` into `resultsById` ONLY when all 3 required OSes (`linux`, `darwin`, `win32`)
 * are recorded; otherwise keeps `E-02` honestly unmeasured (`not yet measured`).
 */
function maybeIngestCrossOsDeterminism(resultsById, currentArtifact) {
  const crossOsDir = path.join(REPO_ROOT, 'docs', 'benchmarks', 'cross-os');
  const artifacts = [];
  if (existsSync(crossOsDir)) {
    const files = readdirSync(crossOsDir)
      .filter((f) => f.startsWith('e02-determinism-') && f.endsWith('.json'))
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (const file of files) {
      try {
        const parsed = JSON.parse(readFileSync(path.join(crossOsDir, file), 'utf8'));
        if (parsed?.schemaVersion === '1.0.0' && typeof parsed?.platform === 'string') {
          artifacts.push(parsed);
        }
      } catch {
        // Ignore unreadable files.
      }
    }
  }
  if (
    currentArtifact !== null &&
    currentArtifact !== undefined &&
    currentArtifact.schemaVersion === '1.0.0'
  ) {
    artifacts.push(currentArtifact);
  }

  if (artifacts.length === 0) {
    return null;
  }

  const comparison = compareCrossOsDeterminismReports(artifacts);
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

    // 6. Optional local-cache external corpus replay (`F-02`, `X-03`, `X-05`; skipped cleanly when uncached)
    const corporaIngest = await maybeIngestCachedCorpora(resultsById, {
      skipCorpora,
      corpusCacheDir,
    });
    if (corporaIngest.verifyFailed) {
      overallExitCode = overallExitCode || 1;
    }

    const commit = getShortCommitSha();
    const generatedAtIso = new Date().toISOString();
    const dateStamp = generatedAtIso.slice(0, 10);
    const baseHost = captureHostFingerprint(hostClassOverride);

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

    const e02Comparison = maybeIngestCrossOsDeterminism(resultsById, browserPerf.e02Artifact);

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

await main();
