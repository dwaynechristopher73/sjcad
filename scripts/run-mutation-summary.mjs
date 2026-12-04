#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

/**
 * Canonical 6 mutation-tested headless packages (Phase 1 kernel + Phase 2A 5 pure-TS packages).
 */
export const MUTATION_PACKAGES = Object.freeze([
  Object.freeze({
    id: 'kernel',
    packageName: '@sjcad/kernel',
    dir: 'packages/kernel',
    phase: 'phase-1',
    shards: Object.freeze([
      'kernel-solver-dogleg',
      'kernel-solver-la-sparse',
      'kernel-constraints',
      'kernel-profile-topo',
      'kernel-document-a',
      'kernel-document-b',
      'kernel-document-c',
      'kernel-document-d',
      'kernel-feature-schema-a',
      'kernel-feature-schema-b',
      'kernel-persistence',
      'kernel-params-reorder',
    ]),
  }),
  Object.freeze({
    id: 'interchange',
    packageName: '@sjcad/interchange',
    dir: 'packages/interchange',
    phase: 'phase-2a',
    shards: Object.freeze([
      'interchange-2d-dxf-svg',
      'interchange-2d-ir-poly',
      'interchange-2d-knife-hpgl',
      'interchange-2d-cam-tiled',
      'interchange-3d',
      'interchange-verify-2d',
      'interchange-verify-3d-comp',
    ]),
  }),
  Object.freeze({
    id: 'leather',
    packageName: '@sjcad/leather',
    dir: 'packages/leather',
    phase: 'phase-2a',
    shards: Object.freeze([
      'leather-patterns-core',
      'leather-patterns-templates',
      'leather-nest-geom-nfp',
      'leather-nest-engine-a',
      'leather-nest-engine-b',
      'leather-unroll-analytic',
      'leather-unroll-squish-a',
      'leather-unroll-squish-b',
      'leather-knowledge-core',
      'leather-stitching-catalog',
      'leather-stitching-engines',
    ]),
  }),
  Object.freeze({
    id: 'horology',
    packageName: '@sjcad/horology',
    dir: 'packages/horology',
    phase: 'phase-2a',
    shards: Object.freeze(['horology-pure']),
  }),
  Object.freeze({
    id: 'assembly',
    packageName: '@sjcad/assembly',
    dir: 'packages/assembly',
    phase: 'phase-2a',
    shards: Object.freeze(['assembly-schema-se3', 'assembly-mate-solver']),
  }),
  Object.freeze({
    id: 'cam',
    packageName: '@sjcad/cam',
    dir: 'packages/cam',
    phase: 'phase-2a',
    shards: Object.freeze([
      'cam-ir-tools-dialects',
      'cam-backplot',
      'cam-multiaxis-sim',
      'cam-zmap',
      'cam-milling-25d-a',
      'cam-milling-25d-b',
      'cam-verify',
    ]),
  }),
]);

const PACKAGE_BY_ID = new Map(MUTATION_PACKAGES.map((p) => [p.id, p]));
const PACKAGE_BY_NAME = new Map(MUTATION_PACKAGES.map((p) => [p.packageName, p]));
const PACKAGE_BY_SHARD = new Map();
for (const pkg of MUTATION_PACKAGES) {
  for (const shard of pkg.shards) {
    PACKAGE_BY_SHARD.set(shard, pkg);
  }
}

/**
 * Resolve a shard name, package short id, or scoped package name to its canonical package descriptor.
 *
 * @param {string} key
 */
export function resolveMutationPackage(key) {
  const clean = key.replace(/^mutation-report-/, '').replace(/\.json$/, '');
  return (
    PACKAGE_BY_SHARD.get(clean) ??
    PACKAGE_BY_ID.get(clean) ??
    PACKAGE_BY_NAME.get(clean) ??
    null
  );
}

/**
 * Read a package's configured `thresholds.break` and `mutate` globs from `stryker.config.json`.
 *
 * @param {{ dir: string }} pkg
 */
function readPackageStrykerConfig(pkg) {
  const configPath = path.join(REPO_ROOT, pkg.dir, 'stryker.config.json');
  if (!existsSync(configPath)) {
    return { thresholdBreak: 0, mutatedGlobs: [] };
  }
  const parsed = JSON.parse(readFileSync(configPath, 'utf8'));
  const thresholdBreak = Number(parsed?.thresholds?.break ?? 0);
  const mutatedGlobs = Array.isArray(parsed?.mutate) ? parsed.mutate.map(String) : [];
  return {
    thresholdBreak: Number.isFinite(thresholdBreak) ? thresholdBreak : 0,
    mutatedGlobs,
  };
}

/**
 * Resolve git metadata and installed StrykerJS version (best effort).
 */
function resolveEnvironmentMeta() {
  const shortRes = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  const fullRes = spawnSync('git', ['rev-parse', 'HEAD'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  const commit =
    shortRes.status === 0 && shortRes.stdout.trim().length > 0 ? shortRes.stdout.trim() : 'unknown';
  const commitFullSha =
    fullRes.status === 0 && fullRes.stdout.trim().length > 0 ? fullRes.stdout.trim() : 'unknown';

  let strykerVersion = 'unknown';
  const strykerPkgPath = path.join(REPO_ROOT, 'node_modules', '@stryker-mutator', 'core', 'package.json');
  if (existsSync(strykerPkgPath)) {
    try {
      const parsed = JSON.parse(readFileSync(strykerPkgPath, 'utf8'));
      if (typeof parsed?.version === 'string') {
        strykerVersion = parsed.version;
      }
    } catch {
      strykerVersion = 'unknown';
    }
  } else {
    const rootPkgPath = path.join(REPO_ROOT, 'package.json');
    if (existsSync(rootPkgPath)) {
      try {
        const parsed = JSON.parse(readFileSync(rootPkgPath, 'utf8'));
        const ver = parsed?.devDependencies?.['@stryker-mutator/core'];
        if (typeof ver === 'string') {
          strykerVersion = ver.replace(/^[^0-9]*/, '');
        }
      } catch {
        strykerVersion = 'unknown';
      }
    }
  }

  return { commit, commitFullSha, strykerVersion };
}

/**
 * Build a canonical mutant location key for cross-shard disjointness validation.
 * Allows contiguous same-file line-range shards to merge cleanly while rejecting any
 * overlapping or duplicate mutant spans across shards regardless of per-shard sequential IDs.
 *
 * @param {string} fileName
 * @param {any} mutant
 * @returns {string}
 */
export function buildMutantLocationKey(fileName, mutant) {
  const loc = mutant?.location;
  const startLine = loc?.start?.line;
  const startCol = loc?.start?.column;
  const endLine = loc?.end?.line;
  const endCol = loc?.end?.column;
  if (
    typeof startLine === 'number' &&
    typeof startCol === 'number' &&
    typeof endLine === 'number' &&
    typeof endCol === 'number'
  ) {
    const mutatorName = typeof mutant?.mutatorName === 'string' ? mutant.mutatorName : '';
    const replacement = typeof mutant?.replacement === 'string' ? mutant.replacement : '';
    return `${fileName}:${startLine}:${startCol}-${endLine}:${endCol}:${mutatorName}:${replacement}`;
  }
  return `${fileName}#${String(mutant?.id ?? '')}`;
}

/**
 * Compute exact StrykerJS mutant counts from one or more raw Stryker JSON reports for a single package.
 *
 * @param {Array<{ shardId: string; report: any; durationSeconds?: number }>} shardReports
 * @param {{ packageName: string; phase: 'phase-1' | 'phase-2a'; thresholdBreak: number; mutatedGlobs: string[] }} meta
 */
function aggregatePackageShards(shardReports, meta) {
  /** @type {Map<string, string>} */
  const seenMutants = new Map();
  /** @type {string[]} */
  const duplicateMutants = [];
  const counts = {
    Killed: 0,
    Timeout: 0,
    Survived: 0,
    NoCoverage: 0,
    CompileError: 0,
    RuntimeError: 0,
    Ignored: 0,
    Pending: 0,
  };
  let durationSeconds = 0;

  for (const entry of shardReports) {
    if (typeof entry.durationSeconds === 'number' && Number.isFinite(entry.durationSeconds)) {
      durationSeconds += entry.durationSeconds;
    }
    const files = entry.report?.files;
    if (!files || typeof files !== 'object') {
      throw new Error(
        `Invalid Stryker mutation report for ${meta.packageName} (shard ${entry.shardId}): missing "files" map.`,
      );
    }
    for (const [fileName, fileData] of Object.entries(files)) {
      const mutants = Array.isArray(fileData?.mutants) ? fileData.mutants : [];
      for (const mutant of mutants) {
        const key = buildMutantLocationKey(fileName, mutant);
        if (seenMutants.has(key)) {
          duplicateMutants.push(`${key} (${seenMutants.get(key)} & ${entry.shardId})`);
          continue;
        }
        seenMutants.set(key, entry.shardId);
        const status = mutant?.status;
        if (typeof status === 'string' && status in counts) {
          counts[status] += 1;
        }
      }
    }
  }

  const detected = counts.Killed + counts.Timeout;
  const undetected = counts.Survived + counts.NoCoverage;
  const valid = detected + undetected;
  const coveredValid = counts.Killed + counts.Timeout + counts.Survived;
  const totalMutants =
    counts.Killed +
    counts.Timeout +
    counts.Survived +
    counts.NoCoverage +
    counts.CompileError +
    counts.RuntimeError +
    counts.Ignored +
    counts.Pending;

  const mutationScore = valid === 0 ? 0 : Number(((detected / valid) * 100).toFixed(2));
  const coveredMutationScore =
    coveredValid === 0 ? 0 : Number(((detected / coveredValid) * 100).toFixed(2));

  const failures = [];
  if (duplicateMutants.length > 0) {
    const preview = duplicateMutants.slice(0, 5).join(', ');
    const suffix = duplicateMutants.length > 5 ? ` (+${duplicateMutants.length - 5} more)` : '';
    failures.push(
      `${meta.packageName}: ${duplicateMutants.length} duplicate/overlapping mutant(s) across shards (${preview}${suffix})`,
    );
  }
  if (counts.RuntimeError > 0) {
    failures.push(
      `${meta.packageName}: runtimeError=${counts.RuntimeError} (must be 0 — Pillar 2B anti-gaming gate)`,
    );
  }
  if (valid === 0) {
    failures.push(`${meta.packageName}: 0 valid mutants evaluated (cannot compute mutation score)`);
  }
  if (mutationScore < meta.thresholdBreak) {
    failures.push(
      `${meta.packageName}: mutationScore ${mutationScore.toFixed(2)}% < thresholds.break ${meta.thresholdBreak.toFixed(2)}%`,
    );
  }

  const metrics = {
    packageName: meta.packageName,
    phase: meta.phase,
    killed: counts.Killed,
    timeout: counts.Timeout,
    survived: counts.Survived,
    noCoverage: counts.NoCoverage,
    compileError: counts.CompileError,
    runtimeError: counts.RuntimeError,
    ignored: counts.Ignored,
    detected,
    undetected,
    totalMutants,
    mutationScore,
    coveredMutationScore,
    thresholdBreak: meta.thresholdBreak,
    passedThreshold: failures.length === 0,
    durationSeconds: Number(durationSeconds.toFixed(2)),
    mutatedGlobs: meta.mutatedGlobs,
    shards: shardReports.map((s) => s.shardId).sort(),
  };

  return { metrics, failures };
}

/**
 * Aggregate raw StrykerJS shard/package reports into a `MutationSummaryReportV1`.
 *
 * @param {Array<{ shardId: string; packageId?: string; report: any; durationSeconds?: number }>} inputs
 * @param {{
 *   date?: string;
 *   commit?: string;
 *   commitFullSha?: string;
 *   hostClass?: 'desktop' | 'ci';
 *   strykerVersion?: string;
 *   requireAllPackages?: boolean;
 *   thresholdOverrides?: Record<string, number>;
 * }} [options]
 */
export function summarizeMutationReports(inputs, options = {}) {
  const envMeta = resolveEnvironmentMeta();
  const date = options.date ?? new Date().toISOString().slice(0, 10);
  const commit = options.commit ?? envMeta.commit;
  const commitFullSha = options.commitFullSha ?? envMeta.commitFullSha;
  const hostClass = options.hostClass ?? (process.env.GITHUB_ACTIONS === 'true' ? 'ci' : 'desktop');
  const strykerVersion = options.strykerVersion ?? envMeta.strykerVersion;
  const requireAllPackages = options.requireAllPackages === true;
  const thresholdOverrides = options.thresholdOverrides ?? {};

  /** @type {Map<string, Array<{ shardId: string; report: any; durationSeconds?: number }>>} */
  const grouped = new Map();
  const failures = [];

  for (const input of inputs) {
    const pkg = resolveMutationPackage(input.packageId ?? input.shardId);
    if (!pkg) {
      failures.push(`Unrecognized mutation report shard/package identifier: "${input.shardId}"`);
      continue;
    }
    const list = grouped.get(pkg.packageName) ?? [];
    list.push({
      shardId: input.shardId,
      report: input.report,
      ...(input.durationSeconds !== undefined ? { durationSeconds: input.durationSeconds } : {}),
    });
    grouped.set(pkg.packageName, list);
  }

  /** @type {Record<string, ReturnType<typeof aggregatePackageShards>['metrics']>} */
  const packages = {};
  let totalDetected = 0;
  let totalUndetected = 0;
  let totalMutants = 0;
  let totalRuntimeErrors = 0;

  for (const pkg of MUTATION_PACKAGES) {
    const shardList = grouped.get(pkg.packageName);
    if (!shardList || shardList.length === 0) {
      if (requireAllPackages) {
        failures.push(`Missing required mutation report for ${pkg.packageName}`);
      }
      continue;
    }
    const cfg = readPackageStrykerConfig(pkg);
    const override = thresholdOverrides[pkg.packageName] ?? thresholdOverrides[pkg.id];
    const thresholdBreak =
      typeof override === 'number' && Number.isFinite(override) ? override : cfg.thresholdBreak;

    const { metrics, failures: pkgFailures } = aggregatePackageShards(shardList, {
      packageName: pkg.packageName,
      phase: pkg.phase,
      thresholdBreak,
      mutatedGlobs: cfg.mutatedGlobs,
    });
    packages[pkg.packageName] = metrics;
    totalDetected += metrics.detected;
    totalUndetected += metrics.undetected;
    totalMutants += metrics.totalMutants;
    totalRuntimeErrors += metrics.runtimeError;
    failures.push(...pkgFailures);
  }

  if (Object.keys(packages).length === 0) {
    failures.push('No valid mutation reports found to summarize.');
  }

  const kernelScore = packages['@sjcad/kernel']?.mutationScore ?? 0;
  const combinedValid = totalDetected + totalUndetected;
  const combinedScore =
    combinedValid === 0 ? 0 : Number(((totalDetected / combinedValid) * 100).toFixed(2));
  const allThresholdsPassed = failures.length === 0;

  return {
    schemaVersion: '1.0.0',
    date,
    commit,
    commitFullSha,
    hostClass,
    strykerVersion,
    packages,
    kernelScore,
    combinedScore,
    totalMutants,
    totalRuntimeErrors,
    allThresholdsPassed,
    failures,
  };
}

/**
 * Discover StrykerJS `mutation.json` files from an artifact directory (`--in-dir`) or live
 * workspace `packages/*\/reports/mutation/mutation.json`.
 *
 * @param {string | null} inDir
 */
function discoverReportInputs(inDir) {
  /** @type {Array<{ shardId: string; report: any }>} */
  const inputs = [];

  if (inDir !== null) {
    const resolvedDir = path.resolve(inDir);
    if (!existsSync(resolvedDir)) {
      throw new Error(`Mutation artifact directory not found: ${resolvedDir}`);
    }
    for (const entry of readdirSync(resolvedDir).sort()) {
      const fullPath = path.join(resolvedDir, entry);
      const st = statSync(fullPath);
      if (st.isDirectory()) {
        const nestedJson = path.join(fullPath, 'mutation.json');
        if (existsSync(nestedJson)) {
          inputs.push({
            shardId: entry.replace(/^mutation-report-/, ''),
            report: JSON.parse(readFileSync(nestedJson, 'utf8')),
          });
        }
      } else if (st.isFile() && entry.endsWith('.json') && !entry.endsWith('-summary.json')) {
        inputs.push({
          shardId: entry.replace(/^mutation-report-/, '').replace(/\.json$/, ''),
          report: JSON.parse(readFileSync(fullPath, 'utf8')),
        });
      }
    }
    return inputs;
  }

  for (const pkg of MUTATION_PACKAGES) {
    const reportPath = path.join(REPO_ROOT, pkg.dir, 'reports', 'mutation', 'mutation.json');
    if (existsSync(reportPath)) {
      inputs.push({
        shardId: pkg.id,
        report: JSON.parse(readFileSync(reportPath, 'utf8')),
      });
    }
  }
  return inputs;
}

/**
 * Render a Markdown summary table for `MutationSummaryReportV1` (CI `$GITHUB_STEP_SUMMARY` & CLI).
 *
 * @param {ReturnType<typeof summarizeMutationReports>} summary
 * @returns {string}
 */
export function renderMutationSummaryMarkdown(summary) {
  const lines = [
    '## StrykerJS Mutation Testing Summary (`Q-01` — Phase 1 + Phase 2A)',
    '',
    `- **Status:** **${summary.allThresholdsPassed ? 'PASS' : 'FAIL'}**`,
    `- **Commit:** \`${summary.commit}\` (\`${summary.commitFullSha}\`) | **Date:** \`${summary.date}\` | **Host:** \`${summary.hostClass}\` | **Stryker:** \`${summary.strykerVersion}\``,
    `- **Kernel Score:** \`${summary.kernelScore.toFixed(2)}%\` | **Combined Mutant-Weighted Score:** \`${summary.combinedScore.toFixed(2)}%\` | **Total Mutants:** \`${summary.totalMutants}\` | **Runtime Errors:** \`${summary.totalRuntimeErrors}\``,
    '',
    '| Package | Phase | Score | Covered | Floor | Status | Killed | Timeout | Survived | NoCov | CompileErr | RuntimeErr |',
    '| :--- | :---: | ---: | ---: | ---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];

  for (const pkg of MUTATION_PACKAGES) {
    const m = summary.packages[pkg.packageName];
    if (!m) {
      continue;
    }
    lines.push(
      `| \`${m.packageName}\` | ${m.phase} | ${m.mutationScore.toFixed(2)}% | ${m.coveredMutationScore.toFixed(2)}% | >= ${m.thresholdBreak.toFixed(2)}% | ${m.passedThreshold ? 'PASS' : 'FAIL'} | ${m.killed} | ${m.timeout} | ${m.survived} | ${m.noCoverage} | ${m.compileError} | ${m.runtimeError} |`,
    );
  }

  if (summary.failures.length > 0) {
    lines.push('', '### Threshold / Integrity Failures', '');
    for (const f of summary.failures) {
      lines.push(`- ${f}`);
    }
  }

  lines.push('');
  return lines.join('\n');
}

function parseCliArgs(argv) {
  let inDir = null;
  let outPath = null;
  let markdownOutPath = null;
  let hostClass = undefined;
  let requireAllPackages = false;
  let writeGithubSummary = false;

  for (const arg of argv) {
    if (arg.startsWith('--in-dir=')) {
      inDir = arg.slice('--in-dir='.length);
    } else if (arg.startsWith('--out=')) {
      outPath = arg.slice('--out='.length);
    } else if (arg.startsWith('--markdown-out=')) {
      markdownOutPath = arg.slice('--markdown-out='.length);
    } else if (arg.startsWith('--host-class=')) {
      const value = arg.slice('--host-class='.length);
      if (value === 'desktop' || value === 'ci') {
        hostClass = value;
      }
    } else if (arg === '--require-all-packages') {
      requireAllPackages = true;
    } else if (arg === '--github-summary') {
      writeGithubSummary = true;
    }
  }

  return { inDir, outPath, markdownOutPath, hostClass, requireAllPackages, writeGithubSummary };
}

function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  const inputs = discoverReportInputs(cli.inDir);
  const summary = summarizeMutationReports(inputs, {
    ...(cli.hostClass !== undefined ? { hostClass: cli.hostClass } : {}),
    requireAllPackages: cli.requireAllPackages,
  });

  const markdown = renderMutationSummaryMarkdown(summary);

  if (cli.outPath !== null) {
    const absOut = path.resolve(cli.outPath);
    mkdirSync(path.dirname(absOut), { recursive: true });
    writeFileSync(absOut, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  }

  if (cli.markdownOutPath !== null) {
    const absMd = path.resolve(cli.markdownOutPath);
    mkdirSync(path.dirname(absMd), { recursive: true });
    writeFileSync(absMd, markdown, 'utf8');
  }

  if (cli.writeGithubSummary && process.env.GITHUB_STEP_SUMMARY) {
    writeFileSync(process.env.GITHUB_STEP_SUMMARY, markdown, { flag: 'a', encoding: 'utf8' });
  }

  process.stdout.write(markdown);

  if (!summary.allThresholdsPassed) {
    for (const failure of summary.failures) {
      console.error(`[mutation-summary] FAIL: ${failure}`);
    }
    process.exit(1);
  }
}

const isEntrypoint =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  main();
}
