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
 * Format a metric cell for the Markdown summary table.
 *
 * @param {{ covered: number; total: number; pct: number }} metric
 * @returns {string}
 */
function formatCell(metric) {
  return `${metric.pct.toFixed(2)}% (${metric.covered}/${metric.total})`;
}

/**
 * Build the Markdown coverage report table for per-package and combined headless totals.
 *
 * @param {{
 *   total: Record<string, { total: number; covered: number; skipped: number; pct: number }>;
 *   packages: Record<string, { path: string; total: Record<string, { total: number; covered: number; skipped: number; pct: number }> }>;
 * }} report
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

  return `${lines.join('\n')}\n`;
}

function main() {
  const combinedAccum = {
    lines: { total: 0, covered: 0, skipped: 0 },
    statements: { total: 0, covered: 0, skipped: 0 },
    functions: { total: 0, covered: 0, skipped: 0 },
    branches: { total: 0, covered: 0, skipped: 0 },
  };

  /** @type {Record<string, { path: string; total: ReturnType<typeof normalizeSummaryBlock> }>} */
  const packagesSummary = {};

  /** @type {Record<string, ReturnType<typeof normalizeSummaryBlock>>} */
  const kernelFiles = {};

  for (const pkg of HEADLESS_PACKAGES) {
    const pkgDir = path.join(REPO_ROOT, pkg.dir);
    const pkgSummaryPath = path.join(pkgDir, 'coverage', 'coverage-summary.json');

    rmSync(pkgSummaryPath, { force: true });

    const res = spawnSync('npx', ['vitest', 'run', '--coverage'], {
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

    const pkgTotal = normalizeSummaryBlock(rawSummary.total);
    packagesSummary[pkg.name] = {
      path: pkg.dir,
      total: pkgTotal,
    };

    for (const metric of METRICS) {
      combinedAccum[metric].total += pkgTotal[metric].total;
      combinedAccum[metric].covered += pkgTotal[metric].covered;
      combinedAccum[metric].skipped += pkgTotal[metric].skipped;
    }

    if (pkg.name === '@sjcad/kernel') {
      const fileEntries = Object.entries(rawSummary)
        .filter(([key]) => key !== 'total')
        .map(([absPath, block]) => {
          const relPath = path.relative(REPO_ROOT, absPath).replaceAll('\\', '/');
          return [relPath, normalizeSummaryBlock(block)];
        })
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

      for (const [relPath, block] of fileEntries) {
        kernelFiles[relPath] = block;
      }
    }
  }

  const combinedTotal = {
    lines: {
      ...combinedAccum.lines,
      pct: computePct(combinedAccum.lines.covered, combinedAccum.lines.total),
    },
    statements: {
      ...combinedAccum.statements,
      pct: computePct(combinedAccum.statements.covered, combinedAccum.statements.total),
    },
    functions: {
      ...combinedAccum.functions,
      pct: computePct(combinedAccum.functions.covered, combinedAccum.functions.total),
    },
    branches: {
      ...combinedAccum.branches,
      pct: computePct(combinedAccum.branches.covered, combinedAccum.branches.total),
    },
  };

  const report = {
    total: combinedTotal,
    packages: packagesSummary,
    kernelFiles,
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
