#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Allow Node's native TypeScript execution to resolve TS modules imported with `.js` specifiers.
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

const { METRIC_REGISTRY, getMetricSpec } = await import('../src/bench/metric-registry.ts');
const { createBenchmarkReport, serializeBenchmarkReport } = await import(
  '../src/bench/report-schema.ts'
);
const { renderScorecardMarkdown } = await import('../src/bench/scorecard.ts');

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const KERNEL_DIR = path.resolve(SCRIPT_DIR, '..');
const REPO_ROOT = path.resolve(KERNEL_DIR, '../..');

const METRIC_ID_START_RE = /^([KSFULAHXCPDE]-\d{2})(?=$|[\s:–—-])/;
const METRIC_ID_GLOBAL_RE = /\b([KSFULAHXCPDE]-\d{2})\b/g;
const EXPLICIT_VALUE_RE = /\[value=([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\]/;

function parseArgs(argv) {
  let noWrite = false;
  let hostClassOverride = null;

  for (const arg of argv) {
    if (arg === '--no-write') {
      noWrite = true;
    } else if (arg.startsWith('--host-class=')) {
      const value = arg.slice('--host-class='.length).trim();
      if (value === 'any' || value === 'desktop' || value === 'ci') {
        hostClassOverride = value;
      } else {
        throw new RangeError(`Invalid --host-class value "${value}". Expected any, desktop, or ci.`);
      }
    } else if (arg === '--help' || arg === '-h') {
      process.stdout.write(
        'Usage: node packages/kernel/scripts/run-benchmarks.mjs [--no-write] [--host-class=desktop|ci]\n',
      );
      process.exit(0);
    }
  }

  return { noWrite, hostClassOverride };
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

function extractRegisteredIds(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }
  const startMatch = METRIC_ID_START_RE.exec(text.trim());
  if (startMatch && getMetricSpec(startMatch[1]) !== undefined) {
    return [startMatch[1]];
  }
  const matches = new Set();
  METRIC_ID_GLOBAL_RE.lastIndex = 0;
  let match = METRIC_ID_GLOBAL_RE.exec(text);
  while (match !== null) {
    const candidate = match[1];
    if (getMetricSpec(candidate) !== undefined) {
      matches.add(candidate);
    }
    match = METRIC_ID_GLOBAL_RE.exec(text);
  }
  return [...matches];
}

function resolveAssertionMetricIds(assertion) {
  const fromTitle = extractRegisteredIds(assertion.title);
  if (fromTitle.length > 0) {
    return fromTitle;
  }

  if (Array.isArray(assertion.ancestorTitles)) {
    for (let i = assertion.ancestorTitles.length - 1; i >= 0; i -= 1) {
      const fromAncestor = extractRegisteredIds(assertion.ancestorTitles[i]);
      if (fromAncestor.length > 0) {
        return fromAncestor;
      }
    }
  }

  return extractRegisteredIds(assertion.fullName);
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

function runVitestSuite(vitestBin, outputPath) {
  let exitCode = 0;
  let failureDetail = '';
  try {
    execFileSync(
      vitestBin,
      ['run', '--reporter=json', `--outputFile=${outputPath}`],
      {
        cwd: KERNEL_DIR,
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
        `Vitest run failed before writing JSON output (exit ${exitCode}): ${failureDetail}`,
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

function aggregateVitestRunResults(vitestJson) {
  const buckets = new Map();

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

  const resultsById = new Map();
  for (const bucket of buckets.values()) {
    const spec = getMetricSpec(bucket.id);
    if (spec === undefined) {
      continue;
    }

    const totalTests = bucket.passed + bucket.failed + bucket.skipped;
    const pass = bucket.passed >= 1 && bucket.failed === 0 && bucket.skipped === 0;

    let value = 0;
    let unit = 'ms';
    if (bucket.explicitValues.length > 0) {
      value = computeMedian(bucket.explicitValues);
      unit = spec.unit;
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
        const ids = extractRegisteredIds(benchmark?.name ?? group?.fullName ?? '');
        if (ids.length === 0) {
          continue;
        }

        const samples = Array.isArray(benchmark?.samples)
          ? benchmark.samples.filter((n) => typeof n === 'number' && Number.isFinite(n))
          : [];
        const medianMs =
          samples.length > 0
            ? computeMedian(samples)
            : typeof benchmark?.median === 'number' && Number.isFinite(benchmark.median)
              ? benchmark.median
              : typeof benchmark?.mean === 'number' && Number.isFinite(benchmark.mean)
                ? benchmark.mean
                : null;

        if (medianMs === null) {
          continue;
        }

        for (const id of ids) {
          const spec = getMetricSpec(id);
          if (spec === undefined) {
            continue;
          }
          const roundedMedian = Number(medianMs.toFixed(3));
          const pass = evaluateAgainstTarget(spec.comparator, roundedMedian, spec.target);
          resultsById.set(id, {
            id,
            value: roundedMedian,
            pass,
            unit: 'ms',
            samples: samples.length > 0 ? samples.map((s) => Number(s.toFixed(3))) : undefined,
          });
        }
      }
    }
  }
}

function main() {
  const { noWrite, hostClassOverride } = parseArgs(process.argv.slice(2));
  const vitestBin = resolveVitestBinary();
  const stamp = `${process.pid}-${Date.now()}`;
  const tmpRunJson = path.join(os.tmpdir(), `sjcad-vitest-run-${stamp}.json`);
  const tmpBenchJson = path.join(os.tmpdir(), `sjcad-vitest-bench-${stamp}.json`);

  let overallExitCode = 0;

  try {
    const runOutcome = runVitestSuite(vitestBin, tmpRunJson);
    if (runOutcome.exitCode !== 0) {
      overallExitCode = runOutcome.exitCode;
      if (runOutcome.failureDetail.length > 0) {
        process.stderr.write(`[sjcad bench] vitest run exited ${runOutcome.exitCode}:\n${runOutcome.failureDetail}\n`);
      }
    }

    const resultsById = aggregateVitestRunResults(runOutcome.json);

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

    const commit = getShortCommitSha();
    const generatedAtIso = new Date().toISOString();
    const dateStamp = generatedAtIso.slice(0, 10);
    const host = captureHostFingerprint(hostClassOverride);

    const report = createBenchmarkReport({
      commit,
      generatedAtIso,
      host,
      results: [...resultsById.values()],
      registry: METRIC_REGISTRY,
    });

    const jsonOutput = serializeBenchmarkReport(report);
    const markdownOutput = renderScorecardMarkdown(report, METRIC_REGISTRY);

    if (!noWrite) {
      const resultsDir = path.join(REPO_ROOT, 'docs', 'benchmarks', 'results');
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
  } finally {
    if (existsSync(tmpRunJson)) {
      rmSync(tmpRunJson, { force: true });
    }
    if (existsSync(tmpBenchJson)) {
      rmSync(tmpBenchJson, { force: true });
    }
  }

  if (overallExitCode !== 0) {
    process.exit(overallExitCode);
  }
}

main();
