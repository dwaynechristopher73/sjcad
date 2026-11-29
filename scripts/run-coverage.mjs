#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

export const HEADLESS_PACKAGES = Object.freeze([
  Object.freeze({ name: '@sjcad/kernel', dir: 'packages/kernel' }),
  Object.freeze({ name: '@sjcad/interchange', dir: 'packages/interchange' }),
  Object.freeze({ name: '@sjcad/leather', dir: 'packages/leather' }),
  Object.freeze({ name: '@sjcad/horology', dir: 'packages/horology' }),
  Object.freeze({ name: '@sjcad/assembly', dir: 'packages/assembly' }),
  Object.freeze({ name: '@sjcad/cam', dir: 'packages/cam' }),
]);

const APP_PACKAGE = { name: '@sjcad/app', dir: 'packages/app' };

export const APP_TIER_A_FILES = Object.freeze([
  'packages/app/src/ui/state.ts',
  'packages/app/src/sketch/sketch-session.ts',
  'packages/app/src/sketch/sketch-snapping.ts',
  'packages/app/src/worker/protocol.ts',
  'packages/app/src/worker/cad-client.ts',
  'packages/app/src/persistence/autosave-store.ts',
  'packages/app/src/viewport/camera-views.ts',
  'packages/app/src/ui/m3-construct-drafts.ts',
  'packages/app/src/ui/m3-dressing-drafts.ts',
]);

export const TYPE_ONLY_APP_TIER_A_FILES = Object.freeze([
  'packages/app/src/worker/protocol.ts',
]);

export const NON_TYPE_ONLY_APP_TIER_A_FILES = Object.freeze(
  APP_TIER_A_FILES.filter((file) => !TYPE_ONLY_APP_TIER_A_FILES.includes(file)),
);

/**
 * Locked post-Wave-10 Q-02 coverage ratchet floors (ADR 021 §2, R14 §1.3, A7 §3.3/§5).
 * Ratchet-upward-only: never lower these floors.
 */
export const COVERAGE_FLOORS = Object.freeze({
  headlessCombined: Object.freeze({
    lines: 87.0,
    branches: 76.0,
    functions: 95.0,
  }),
  packages: Object.freeze({
    '@sjcad/kernel': Object.freeze({ lines: 84.0 }),
    '@sjcad/interchange': Object.freeze({ lines: 90.0 }),
    '@sjcad/leather': Object.freeze({ lines: 89.0 }),
    '@sjcad/horology': Object.freeze({ lines: 89.0 }),
    '@sjcad/assembly': Object.freeze({ lines: 91.0 }),
    '@sjcad/cam': Object.freeze({ lines: 91.0 }),
  }),
  appTierA: Object.freeze({
    lines: 93.0,
    branches: 86.0,
    functions: 88.0,
  }),
});

const METRICS = ['lines', 'statements', 'functions', 'branches'];

/**
 * Resolve current short Git commit SHA (best effort).
 *
 * @returns {string}
 */
function resolveShortGitSha() {
  const res = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  if (res.status === 0 && typeof res.stdout === 'string' && res.stdout.trim().length > 0) {
    return res.stdout.trim();
  }
  return 'unknown';
}

/**
 * Evaluate locked Q-02 coverage floors and 0/0 empty-module/package illusion guards.
 *
 * @param {any} report
 * @param {typeof COVERAGE_FLOORS} [floors]
 * @returns {{ passed: boolean; violations: Array<{ scope: string; metric: string; actual: number; required: number; reason: string }>; thresholds: typeof COVERAGE_FLOORS }}
 */
export function evaluateCoverageFloors(report, floors = COVERAGE_FLOORS) {
  /** @type {Array<{ scope: string; metric: string; actual: number; required: number; reason: string }>} */
  const violations = [];

  const checkMin = (scope, metric, block, required) => {
    const entry = block?.[metric];
    const total = Number(entry?.total ?? 0);
    const pct = Number(entry?.pct ?? 0);
    if (!Number.isFinite(total) || total <= 0) {
      violations.push({
        scope,
        metric,
        actual: total,
        required: 1,
        reason: `0/0 illusion guard: ${scope} has ${metric}.total === ${total} (must be > 0)`,
      });
      return;
    }
    if (!Number.isFinite(pct) || pct < required) {
      violations.push({
        scope,
        metric,
        actual: pct,
        required,
        reason: `${scope} ${metric} ${pct.toFixed(2)}% < floor ${required.toFixed(2)}%`,
      });
    }
  };

  // 1. Combined headless floors + non-zero line count guard
  checkMin('combined-headless', 'lines', report?.total, floors.headlessCombined.lines);
  checkMin('combined-headless', 'branches', report?.total, floors.headlessCombined.branches);
  checkMin('combined-headless', 'functions', report?.total, floors.headlessCombined.functions);

  // 2. Per-package headless line floors + 0/0 guard on all 6 headless packages
  for (const pkg of HEADLESS_PACKAGES) {
    const pkgBlock = report?.packages?.[pkg.name]?.total;
    const pkgFloor = floors.packages[pkg.name];
    if (!pkgBlock) {
      violations.push({
        scope: pkg.name,
        metric: 'lines',
        actual: 0,
        required: pkgFloor.lines,
        reason: `Missing coverage summary for headless package ${pkg.name}`,
      });
      continue;
    }
    checkMin(pkg.name, 'lines', pkgBlock, pkgFloor.lines);
  }

  // 3. @sjcad/app Tier-A subtotal floors + 0/0 guard on all 8 non-type-only Tier-A modules
  const tierATotal = report?.app?.tierATotal;
  if (!tierATotal) {
    violations.push({
      scope: '@sjcad/app (Tier-A)',
      metric: 'lines',
      actual: 0,
      required: floors.appTierA.lines,
      reason: 'Missing @sjcad/app Tier-A subtotal in coverage report',
    });
  } else {
    checkMin('@sjcad/app (Tier-A)', 'lines', tierATotal, floors.appTierA.lines);
    checkMin('@sjcad/app (Tier-A)', 'branches', tierATotal, floors.appTierA.branches);
    checkMin('@sjcad/app (Tier-A)', 'functions', tierATotal, floors.appTierA.functions);
  }

  for (const relPath of NON_TYPE_ONLY_APP_TIER_A_FILES) {
    const modBlock = report?.app?.tierAFiles?.[relPath];
    const lineTotal = Number(modBlock?.lines?.total ?? 0);
    if (!modBlock || !Number.isFinite(lineTotal) || lineTotal <= 0) {
      violations.push({
        scope: relPath,
        metric: 'lines',
        actual: lineTotal,
        required: 1,
        reason: `0/0 illusion guard: non-type-only Tier-A module ${relPath} has lines.total === ${lineTotal} (must be > 0)`,
      });
    }
  }

  return {
    passed: violations.length === 0,
    violations,
    thresholds: floors,
  };
}

/**
 * Compute coverage percentage rounded to two decimal places (Istanbul convention: 0/0 = 100%).
 *
 * @param {number} covered
 * @param {number} total
 * @returns {number}
 */
function computePct(covered, total) {
  if (total === 0) {
    return 100;
  }
  return Number(((covered / total) * 100).toFixed(2));
}

/**
 * Normalize a single Istanbul metric entry to deterministic numeric fields.
 *
 * @param {{ total?: number; covered?: number; skipped?: number; pct?: number } | undefined} entry
 */
function normalizeMetric(entry) {
  const total = Number(entry?.total ?? 0);
  const covered = Number(entry?.covered ?? 0);
  const skipped = Number(entry?.skipped ?? 0);
  return {
    total,
    covered,
    skipped,
    pct: computePct(covered, total),
  };
}

/**
 * Normalize an Istanbul summary block containing lines, statements, functions, and branches.
 *
 * @param {Record<string, { total?: number; covered?: number; skipped?: number; pct?: number }>} rawBlock
 */
function normalizeSummaryBlock(rawBlock) {
  return {
    lines: normalizeMetric(rawBlock?.lines),
    statements: normalizeMetric(rawBlock?.statements),
    functions: normalizeMetric(rawBlock?.functions),
    branches: normalizeMetric(rawBlock?.branches),
  };
}

/**
 * Create an empty metric accumulator.
 */
function createAccum() {
  return {
    lines: { total: 0, covered: 0, skipped: 0 },
    statements: { total: 0, covered: 0, skipped: 0 },
    functions: { total: 0, covered: 0, skipped: 0 },
    branches: { total: 0, covered: 0, skipped: 0 },
  };
}

/**
 * Add a normalized summary block into an accumulator.
 *
 * @param {ReturnType<typeof createAccum>} accum
 * @param {ReturnType<typeof normalizeSummaryBlock>} block
 */
function addToAccum(accum, block) {
  for (const metric of METRICS) {
    accum[metric].total += block[metric].total;
    accum[metric].covered += block[metric].covered;
    accum[metric].skipped += block[metric].skipped;
  }
}

/**
 * Finalize an accumulator into a normalized summary block with percentages.
 *
 * @param {ReturnType<typeof createAccum>} accum
 */
function finalizeAccum(accum) {
  return {
    lines: {
      ...accum.lines,
      pct: computePct(accum.lines.covered, accum.lines.total),
    },
    statements: {
      ...accum.statements,
      pct: computePct(accum.statements.covered, accum.statements.total),
    },
    functions: {
      ...accum.functions,
      pct: computePct(accum.functions.covered, accum.functions.total),
    },
    branches: {
      ...accum.branches,
      pct: computePct(accum.branches.covered, accum.branches.total),
    },
  };
}

/**
 * Format a metric cell for the Markdown summary table.
 *
 * @param {{ covered: number; total: number; pct: number }} metric
 * @returns {string}
 */
function formatCell(metric) {
  return `${metric.pct.toFixed(2)}% (${metric.covered}/${metric.total})`;
}

/**
 * Run Vitest V8 coverage for a single workspace package and return its raw JSON summary.
 *
 * @param {{ name: string; dir: string }} pkg
 */
function runPackageCoverage(pkg) {
  const pkgDir = path.join(REPO_ROOT, pkg.dir);
  const pkgSummaryPath = path.join(pkgDir, 'coverage', 'coverage-summary.json');

  rmSync(pkgSummaryPath, { force: true });

  const localVitestBin = path.join(REPO_ROOT, 'node_modules', 'vitest', 'vitest.mjs');
  const useLocalNode = existsSync(localVitestBin);
  const res = useLocalNode
    ? spawnSync(process.execPath, [localVitestBin, 'run', '--coverage'], {
        cwd: pkgDir,
        stdio: 'inherit',
        env: { ...process.env, SJCAD_COVERAGE: '1' },
      })
    : spawnSync('npx', ['vitest', 'run', '--coverage'], {
        cwd: pkgDir,
        stdio: 'inherit',
        env: { ...process.env, SJCAD_COVERAGE: '1' },
        shell: process.platform === 'win32',
      });

  if (res.error) {
    console.error(`[coverage] Failed to launch vitest for ${pkg.name}: ${res.error.message}`);
    process.exit(1);
  }

  if (res.status !== 0) {
    console.error(`[coverage] Vitest coverage failed for ${pkg.name} (exit code ${res.status ?? 1})`);
    process.exit(res.status ?? 1);
  }

  if (!existsSync(pkgSummaryPath)) {
    console.error(`[coverage] Expected summary file not found: ${pkgSummaryPath}`);
    process.exit(1);
  }

  const rawSummary = JSON.parse(readFileSync(pkgSummaryPath, 'utf8'));
  if (!rawSummary || typeof rawSummary !== 'object' || !rawSummary.total) {
    console.error(`[coverage] Invalid coverage-summary.json structure for ${pkg.name}`);
    process.exit(1);
  }

  return rawSummary;
}

/**
 * Extract sorted repo-relative file coverage map from a raw Istanbul summary object.
 *
 * @param {Record<string, any>} rawSummary
 */
function extractFileBlocks(rawSummary) {
  /** @type {Record<string, ReturnType<typeof normalizeSummaryBlock>>} */
  const files = {};
  const entries = Object.entries(rawSummary)
    .filter(([key]) => key !== 'total')
    .map(([absPath, block]) => {
      const relPath = path.relative(REPO_ROOT, absPath).replaceAll('\\', '/');
      return [relPath, normalizeSummaryBlock(block)];
    })
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  for (const [relPath, block] of entries) {
    files[relPath] = block;
  }
  return files;
}

/**
 * Build the Markdown coverage report table for headless packages and `@sjcad/app` Tier-A + full app.
 *
 * @param {any} report
 * @returns {string}
 */
function renderMarkdown(report) {
  const lines = [
    '## Headless V8 Coverage Summary',
    '',
    '| Package | Statements | Branches | Functions | Lines |',
    '| :--- | ---: | ---: | ---: | ---: |',
  ];

  for (const pkg of HEADLESS_PACKAGES) {
    const pkgTotal = report.packages[pkg.name].total;
    lines.push(
      `| \`${pkg.name}\` | ${formatCell(pkgTotal.statements)} | ${formatCell(pkgTotal.branches)} | ${formatCell(pkgTotal.functions)} | ${formatCell(pkgTotal.lines)} |`,
    );
  }

  lines.push(
    `| **Combined Headless Total** | **${formatCell(report.total.statements)}** | **${formatCell(report.total.branches)}** | **${formatCell(report.total.functions)}** | **${formatCell(report.total.lines)}** |`,
  );

  if (report.app) {
    lines.push(
      '',
      '## `@sjcad/app` Unit Coverage Summary (ADR 013 Tier-A + Full App)',
      '',
      '| Scope / Module | Statements | Branches | Functions | Lines |',
      '| :--- | ---: | ---: | ---: | ---: |',
    );

    for (const relPath of APP_TIER_A_FILES) {
      const block = report.app.tierAFiles[relPath];
      if (!block) {
        continue;
      }
      const shortPath = relPath.replace(/^packages\/app\//, '');
      lines.push(
        `| \`${shortPath}\` | ${formatCell(block.statements)} | ${formatCell(block.branches)} | ${formatCell(block.functions)} | ${formatCell(block.lines)} |`,
      );
    }

    lines.push(
      `| **Tier-A Subtotal (9 Modules)** | **${formatCell(report.app.tierATotal.statements)}** | **${formatCell(report.app.tierATotal.branches)}** | **${formatCell(report.app.tierATotal.functions)}** | **${formatCell(report.app.tierATotal.lines)}** |`,
      `| **Full \`@sjcad/app\` Total (All Modules)** | **${formatCell(report.app.fullTotal.statements)}** | **${formatCell(report.app.fullTotal.branches)}** | **${formatCell(report.app.fullTotal.functions)}** | **${formatCell(report.app.fullTotal.lines)}** |`,
    );
  }

  if (report.floors) {
    const statusLabel = report.floors.passed
      ? 'PASS'
      : `FAIL (${report.floors.violations.length} violation(s))`;
    lines.push(
      '',
      '## Q-02 Floor Enforcement',
      '',
      `- **Status:** **${statusLabel}**`,
      `- **Commit:** \`${report.commit ?? 'unknown'}\` | **Generated:** \`${report.generatedAtIso ?? 'unknown'}\``,
      `- **Combined Headless Floors:** lines \`>= ${COVERAGE_FLOORS.headlessCombined.lines.toFixed(1)}%\` (actual \`${report.total.lines.pct.toFixed(2)}%\`), branches \`>= ${COVERAGE_FLOORS.headlessCombined.branches.toFixed(1)}%\` (actual \`${report.total.branches.pct.toFixed(2)}%\`), functions \`>= ${COVERAGE_FLOORS.headlessCombined.functions.toFixed(1)}%\` (actual \`${report.total.functions.pct.toFixed(2)}%\`)`,
      `- **\`@sjcad/app\` Tier-A Floors:** lines \`>= ${COVERAGE_FLOORS.appTierA.lines.toFixed(1)}%\` (actual \`${report.app?.tierATotal?.lines?.pct?.toFixed(2) ?? 'N/A'}%\`), branches \`>= ${COVERAGE_FLOORS.appTierA.branches.toFixed(1)}%\` (actual \`${report.app?.tierATotal?.branches?.pct?.toFixed(2) ?? 'N/A'}%\`), functions \`>= ${COVERAGE_FLOORS.appTierA.functions.toFixed(1)}%\` (actual \`${report.app?.tierATotal?.functions?.pct?.toFixed(2) ?? 'N/A'}%\`)`,
      `- **\`0/0\` Illusion Guard:** Verified non-zero line totals across all \`${HEADLESS_PACKAGES.length}\` headless packages and \`${NON_TYPE_ONLY_APP_TIER_A_FILES.length}\` non-type-only Tier-A modules.`,
    );
    if (!report.floors.passed) {
      lines.push('', '### Floor Violations', '');
      for (const v of report.floors.violations) {
        lines.push(`- \`${v.scope}\` (${v.metric}): ${v.reason}`);
      }
    }
  }

  return `${lines.join('\n')}\n`;
}

function main() {
  const checkArg = process.argv.slice(2).find((arg) => arg.startsWith('--check-summary='));
  if (checkArg !== undefined) {
    const summaryPath = path.resolve(checkArg.slice('--check-summary='.length));
    if (!existsSync(summaryPath)) {
      console.error(`[coverage] Summary file not found: ${summaryPath}`);
      process.exit(1);
    }
    const parsed = JSON.parse(readFileSync(summaryPath, 'utf8'));
    const result = evaluateCoverageFloors(parsed);
    if (!result.passed) {
      for (const v of result.violations) {
        console.error(`[coverage] Q-02 FLOOR VIOLATION: ${v.reason}`);
      }
      process.exit(1);
    }
    process.stdout.write('[coverage] Q-02 floor check PASS.\n');
    process.exit(0);
  }

  const combinedAccum = createAccum();

  /** @type {Record<string, { path: string; total: ReturnType<typeof normalizeSummaryBlock>; tierATotal?: ReturnType<typeof normalizeSummaryBlock> }>} */
  const packagesSummary = {};

  /** @type {Record<string, ReturnType<typeof normalizeSummaryBlock>>} */
  let kernelFiles = {};

  for (const pkg of HEADLESS_PACKAGES) {
    const rawSummary = runPackageCoverage(pkg);
    const pkgTotal = normalizeSummaryBlock(rawSummary.total);
    packagesSummary[pkg.name] = {
      path: pkg.dir,
      total: pkgTotal,
    };
    addToAccum(combinedAccum, pkgTotal);

    if (pkg.name === '@sjcad/kernel') {
      kernelFiles = extractFileBlocks(rawSummary);
    }
  }

  const combinedTotal = finalizeAccum(combinedAccum);

  // Run @sjcad/app unit coverage and compute both Tier-A (9 modules) and Full App totals.
  const rawAppSummary = runPackageCoverage(APP_PACKAGE);
  const appFullTotal = normalizeSummaryBlock(rawAppSummary.total);
  const appAllFiles = extractFileBlocks(rawAppSummary);
  const tierAAccum = createAccum();
  /** @type {Record<string, ReturnType<typeof normalizeSummaryBlock>>} */
  const appTierAFiles = {};

  for (const relPath of APP_TIER_A_FILES) {
    const block = appAllFiles[relPath];
    if (!block) {
      console.error(`[coverage] Missing Tier-A module in @sjcad/app coverage report: ${relPath}`);
      process.exit(1);
    }
    appTierAFiles[relPath] = block;
    addToAccum(tierAAccum, block);
  }

  const appTierATotal = finalizeAccum(tierAAccum);
  packagesSummary[APP_PACKAGE.name] = {
    path: APP_PACKAGE.dir,
    total: appFullTotal,
    tierATotal: appTierATotal,
  };

  const commit = resolveShortGitSha();
  const generatedAtIso = new Date().toISOString();
  const baseReport = {
    commit,
    generatedAtIso,
    total: combinedTotal,
    packages: packagesSummary,
    kernelFiles,
    app: {
      tierATotal: appTierATotal,
      fullTotal: appFullTotal,
      tierAFiles: appTierAFiles,
      allFiles: appAllFiles,
    },
  };

  const floorCheck = evaluateCoverageFloors(baseReport);
  const report = {
    ...baseReport,
    floors: {
      passed: floorCheck.passed,
      violations: floorCheck.violations,
      commit,
      generatedAtIso,
      thresholds: floorCheck.thresholds,
    },
  };

  const outDir = path.join(REPO_ROOT, 'coverage');
  mkdirSync(outDir, { recursive: true });

  const outJsonPath = path.join(outDir, 'coverage-summary.json');
  const outMdPath = path.join(outDir, 'coverage-summary.md');

  const markdown = renderMarkdown(report);
  writeFileSync(outJsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  writeFileSync(outMdPath, markdown, 'utf8');

  process.stdout.write(`\n${markdown}`);

  if (!report.floors.passed) {
    for (const v of report.floors.violations) {
      console.error(`[coverage] Q-02 FLOOR VIOLATION: ${v.reason}`);
    }
    process.exit(1);
  }
}

const isEntrypoint =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  main();
}
