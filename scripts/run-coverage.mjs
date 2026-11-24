#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

const HEADLESS_PACKAGES = [
  { name: '@sjcad/kernel', dir: 'packages/kernel' },
  { name: '@sjcad/interchange', dir: 'packages/interchange' },
  { name: '@sjcad/leather', dir: 'packages/leather' },
  { name: '@sjcad/horology', dir: 'packages/horology' },
  { name: '@sjcad/assembly', dir: 'packages/assembly' },
  { name: '@sjcad/cam', dir: 'packages/cam' },
];

const APP_PACKAGE = { name: '@sjcad/app', dir: 'packages/app' };

const APP_TIER_A_FILES = [
  'packages/app/src/ui/state.ts',
  'packages/app/src/sketch/sketch-session.ts',
  'packages/app/src/sketch/sketch-snapping.ts',
  'packages/app/src/worker/protocol.ts',
  'packages/app/src/worker/cad-client.ts',
  'packages/app/src/persistence/autosave-store.ts',
  'packages/app/src/viewport/camera-views.ts',
  'packages/app/src/ui/m3-construct-drafts.ts',
  'packages/app/src/ui/m3-dressing-drafts.ts',
];

const METRICS = ['lines', 'statements', 'functions', 'branches'];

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

  return `${lines.join('\n')}\n`;
}

function main() {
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

  const report = {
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

  const outDir = path.join(REPO_ROOT, 'coverage');
  mkdirSync(outDir, { recursive: true });

  const outJsonPath = path.join(outDir, 'coverage-summary.json');
  const outMdPath = path.join(outDir, 'coverage-summary.md');

  const markdown = renderMarkdown(report);
  writeFileSync(outJsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  writeFileSync(outMdPath, markdown, 'utf8');

  process.stdout.write(`\n${markdown}`);
}

main();
