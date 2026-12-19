#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

/**
 * Canonical 6 mutation-tested headless packages and 103 CI shards (ADR 036 §2/§4 / H20-T5 — Phase 1 kernel + Phase 2A 5 pure-TS packages).
 */
export const MUTATION_PACKAGES = Object.freeze([
  Object.freeze({
    id: 'kernel',
    packageName: '@sjcad/kernel',
    dir: 'packages/kernel',
    phase: 'phase-1',
    shards: Object.freeze([
      'kernel-solver-dogleg-a',
      'kernel-solver-dogleg-b',
      'kernel-solver-la',
      'kernel-solver-sparse',
      'kernel-constraints',
      'kernel-profile-extract',
      'kernel-topo-naming-a',
      'kernel-topo-naming-b',
      'kernel-sketch3d-datum',
      'kernel-document-a',
      'kernel-document-b',
      'kernel-document-c',
      'kernel-document-d1',
      'kernel-document-d2',
      'kernel-document-e',
      'kernel-document-f',
      'kernel-document-g',
      'kernel-document-h1a',
      'kernel-document-h1b',
      'kernel-document-h2',
      'kernel-document-h3',
      'kernel-document-i',
      'kernel-feature-schema-a1',
      'kernel-feature-schema-a2',
      'kernel-feature-schema-b1',
      'kernel-feature-schema-b2',
      'kernel-persistence-a1',
      'kernel-persistence-a2',
      'kernel-persistence-b',
      'kernel-params',
      'kernel-reorder',
    ]),
  }),
  Object.freeze({
    id: 'interchange',
    packageName: '@sjcad/interchange',
    dir: 'packages/interchange',
    phase: 'phase-2a',
    shards: Object.freeze([
      'interchange-2d-dxf-exp-a',
      'interchange-2d-dxf-exp-b',
      'interchange-2d-dxf-imp',
      'interchange-2d-svg',
      'interchange-2d-clicker-die',
      'interchange-2d-export-ir-a',
      'interchange-2d-export-ir-b',
      'interchange-2d-poly',
      'interchange-2d-knife-a',
      'interchange-2d-knife-b',
      'interchange-2d-knife-c',
      'interchange-2d-hpgl-kerf',
      'interchange-2d-cam-tiled',
      'interchange-2d-drawing-pdf',
      'interchange-2d-drawing-layout',
      'interchange-2d-drawing-gdt',
      'interchange-2d-drawing-multisheet',
      'interchange-3d',
      'interchange-3d-step-pmi',
      'interchange-3d-pmi-annotations',
      'interchange-verify-laser-svg',
      'interchange-verify-laser-dxf',
      'interchange-verify-machines',
      'interchange-verify-3d-mesh',
      'interchange-verify-coupon-comp',
    ]),
  }),
  Object.freeze({
    id: 'leather',
    packageName: '@sjcad/leather',
    dir: 'packages/leather',
    phase: 'phase-2a',
    shards: Object.freeze([
      'leather-patterns-stitch',
      'leather-patterns-schema-seam',
      'leather-patterns-skiving',
      'leather-patterns-templates',
      'leather-nest-geom-nfp',
      'leather-nest-engine-a',
      'leather-nest-engine-b',
      'leather-unroll-analytic-a',
      'leather-unroll-analytic-b',
      'leather-unroll-sparse-ldl',
      'leather-unroll-squish-back-a',
      'leather-unroll-squish-back-b',
      'leather-unroll-squish-b1',
      'leather-unroll-squish-b2',
      'leather-knowledge-core',
      'leather-stitching-catalog',
      'leather-stitching-engines',
      'leather-specialty-patterns',
      'leather-specialty-cutlist',
      'leather-production-grading',
      'leather-production-yield',
      'leather-forming-wet-mold',
      'leather-forming-seam-balance',
      'leather-closures-zipper',
      'leather-closures-handle-anchor',
    ]),
  }),
  Object.freeze({
    id: 'horology',
    packageName: '@sjcad/horology',
    dir: 'packages/horology',
    phase: 'phase-2a',
    shards: Object.freeze([
      'horology-pure',
      'horology-pmi-link',
      'horology-mainspring-barrel',
      'horology-chronometry-escapement',
      'horology-case-oring-gland',
      'horology-automatic-rotor',
      'horology-complications-chronograph',
      'horology-complications-calendar',
    ]),
  }),
  Object.freeze({
    id: 'assembly',
    packageName: '@sjcad/assembly',
    dir: 'packages/assembly',
    phase: 'phase-2a',
    shards: Object.freeze([
      'assembly-schema-se3',
      'assembly-mate-residuals',
      'assembly-mate-solver-a',
      'assembly-mate-solver-b',
      'assembly-mechanisms-kinematics',
      'assembly-mechanisms-joints',
      'assembly-springs-helical',
      'assembly-springs-belleville',
      'assembly-bearings-iso281',
      'assembly-bearings-preload',
    ]),
  }),
  Object.freeze({
    id: 'cam',
    packageName: '@sjcad/cam',
    dir: 'packages/cam',
    phase: 'phase-2a',
    shards: Object.freeze([
      'cam-ir-tools',
      'cam-gcode-core-a',
      'cam-gcode-core-b',
      'cam-backplot-a',
      'cam-backplot-b',
      'cam-kinematics-knife',
      'cam-tridexel-a',
      'cam-tridexel-b',
      'cam-zmap',
      'cam-milling-25d-a',
      'cam-milling-25d-b1',
      'cam-milling-25d-b2',
      'cam-milling-25d-c',
      'cam-milling-25d-d',
      'cam-verify',
      'cam-turning-core-a',
      'cam-turning-core-b',
      'cam-turning-post-backplot',
      'cam-millturn-cy-a',
      'cam-millturn-cy-b',
      'cam-millturn-post-backplot',
      'cam-workholding-setups',
      'cam-probing-pickup-a',
      'cam-probing-pickup-b',
      'cam-highspeed-trochoidal',
      'cam-highspeed-chatter-sld',
      'cam-holemaking-thread-mill',
      'cam-holemaking-drill-tap',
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
 * Convert a StrykerJS glob pattern into a RegExp matching package-relative POSIX file paths.
 *
 * @param {string} pattern
 * @returns {RegExp}
 */
function globToRegExp(pattern) {
  let out = '^';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '*' && pattern[i + 1] === '*') {
      if (pattern[i + 2] === '/') {
        out += '(?:.*/)?';
        i += 2;
      } else {
        out += '.*';
        i += 1;
      }
    } else if (ch === '*') {
      out += '[^/]*';
    } else if (ch === '?') {
      out += '[^/]';
    } else if ('.+^${}()|[]\\'.includes(ch)) {
      out += `\\${ch}`;
    } else {
      out += ch;
    }
  }
  out += '$';
  return new RegExp(out);
}

/**
 * Expand `stryker.config.json::mutate` globs inside `pkgAbsDir` via a zero-dep recursive walker.
 *
 * @param {string} pkgAbsDir
 * @param {readonly string[]} mutatedGlobs
 * @returns {string[]}
 */
export function expandPackageMutateGlobs(pkgAbsDir, mutatedGlobs) {
  if (!existsSync(pkgAbsDir) || mutatedGlobs.length === 0) {
    return [];
  }
  const positiveMatchers = [];
  const negativeMatchers = [];
  for (const raw of mutatedGlobs) {
    const trimmed = String(raw).trim();
    if (trimmed.length === 0) {
      continue;
    }
    if (trimmed.startsWith('!')) {
      const negPat = trimmed.slice(1).replace(/^\.\//, '');
      if (negPat.length > 0) {
        negativeMatchers.push(globToRegExp(negPat));
      }
    } else {
      const posPat = trimmed.replace(/:\d+-\d+$/, '').replace(/^\.\//, '');
      positiveMatchers.push(globToRegExp(posPat));
    }
  }
  if (positiveMatchers.length === 0) {
    return [];
  }

  const skipDirNames = new Set(['node_modules', '.git', 'dist', 'coverage', 'reports', '.stryker-tmp']);
  const results = [];

  /**
   * @param {string} absDir
   * @param {string} relPrefix
   */
  function walk(absDir, relPrefix) {
    for (const entry of readdirSync(absDir, { withFileTypes: true })) {
      const rel = relPrefix.length === 0 ? entry.name : `${relPrefix}/${entry.name}`;
      if (entry.isDirectory()) {
        if (skipDirNames.has(entry.name)) {
          continue;
        }
        walk(path.join(absDir, entry.name), rel);
      } else if (entry.isFile()) {
        if (positiveMatchers.some((re) => re.test(rel)) && !negativeMatchers.some((re) => re.test(rel))) {
          results.push(rel);
        }
      }
    }
  }

  walk(pkgAbsDir, '');
  return results.sort();
}

/**
 * Return true strictly when a TypeScript file contains zero executable runtime statements
 * (pure `type` / `interface` / `import type` declarations) so StrykerJS legitimately emits
 * zero mutants and omits the file from `report.files`. Fail-closed (`false`) on any syntax
 * unsupported by Node's built-in type stripper or I/O error.
 *
 * @param {string} absPath
 * @returns {boolean}
 */
export function isTypeOnlyTsFile(absPath) {
  if ((!absPath.endsWith('.ts') && !absPath.endsWith('.tsx')) || !existsSync(absPath)) {
    return false;
  }
  if (typeof stripTypeScriptTypes !== 'function') {
    return false;
  }
  try {
    const source = readFileSync(absPath, 'utf8');
    const stripped = stripTypeScriptTypes(source, { mode: 'strip' })
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '')
      .replace(/;\s*/g, '')
      .trim();
    return stripped.length === 0;
  } catch {
    return false;
  }
}

/**
 * Normalize a Stryker `report.files` key to a package-relative POSIX path (`src/...`).
 *
 * @param {string} rawKey
 * @param {string} pkgDir
 * @param {string} pkgAbsDir
 * @returns {string}
 */
function normalizeReportFileKey(rawKey, pkgDir, pkgAbsDir) {
  let normalized = String(rawKey);
  if (path.isAbsolute(normalized)) {
    normalized = path.relative(pkgAbsDir, normalized);
  }
  normalized = normalized.replace(/\\/g, '/').replace(/^\.\//, '');
  const pkgPrefix = `${pkgDir.replace(/\\/g, '/').replace(/\/$/, '')}/`;
  if (normalized.startsWith(pkgPrefix)) {
    normalized = normalized.slice(pkgPrefix.length);
  }
  return normalized;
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
 * @param {{
 *   id: string;
 *   dir: string;
 *   packageName: string;
 *   phase: 'phase-1' | 'phase-2a';
 *   thresholdBreak: number;
 *   mutatedGlobs: string[];
 *   expectedShards: readonly string[];
 *   enforceShardCompleteness: boolean;
 *   verifyMutatedFiles: boolean;
 * }} meta
 */
function aggregatePackageShards(shardReports, meta) {
  /** @type {Map<string, string>} */
  const seenMutants = new Map();
  /** @type {string[]} */
  const duplicateMutants = [];
  /** @type {Set<string>} */
  const observedFiles = new Set();
  /** @type {Map<string, number>} */
  const shardIdCounts = new Map();
  const pkgAbsDir = path.join(REPO_ROOT, meta.dir);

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
  /** @type {Map<string, { killed: number; timeout: number; survived: number; noCoverage: number; durationSeconds: number }>} */
  const shardAccum = new Map();

  for (const entry of shardReports) {
    shardIdCounts.set(entry.shardId, (shardIdCounts.get(entry.shardId) ?? 0) + 1);
    let shardBucket = shardAccum.get(entry.shardId);
    if (!shardBucket) {
      shardBucket = {
        killed: 0,
        timeout: 0,
        survived: 0,
        noCoverage: 0,
        durationSeconds: 0,
      };
      shardAccum.set(entry.shardId, shardBucket);
    }
    if (
      typeof entry.durationSeconds === 'number' &&
      Number.isFinite(entry.durationSeconds) &&
      entry.durationSeconds >= 0
    ) {
      durationSeconds += entry.durationSeconds;
      shardBucket.durationSeconds += entry.durationSeconds;
    }
    const files = entry.report?.files;
    if (!files || typeof files !== 'object') {
      throw new Error(
        `Invalid Stryker mutation report for ${meta.packageName} (shard ${entry.shardId}): missing "files" map.`,
      );
    }
    for (const [fileName, fileData] of Object.entries(files)) {
      const normalizedFile = normalizeReportFileKey(fileName, meta.dir, pkgAbsDir);
      observedFiles.add(normalizedFile);
      const mutants = Array.isArray(fileData?.mutants) ? fileData.mutants : [];
      for (const mutant of mutants) {
        const key = buildMutantLocationKey(normalizedFile, mutant);
        if (seenMutants.has(key)) {
          duplicateMutants.push(`${key} (${seenMutants.get(key)} & ${entry.shardId})`);
          continue;
        }
        seenMutants.set(key, entry.shardId);
        const status = mutant?.status;
        if (typeof status === 'string' && status in counts) {
          counts[status] += 1;
          if (status === 'Killed') {
            shardBucket.killed += 1;
          } else if (status === 'Timeout') {
            shardBucket.timeout += 1;
          } else if (status === 'Survived') {
            shardBucket.survived += 1;
          } else if (status === 'NoCoverage') {
            shardBucket.noCoverage += 1;
          }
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

  // Layer A: Reject duplicate shard uploads in any package, and enforce canonical shard IDs when active.
  const duplicateShardIds = [...shardIdCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([id]) => id)
    .sort();
  if (duplicateShardIds.length > 0) {
    failures.push(
      `${meta.packageName}: duplicate shard report(s): ${duplicateShardIds.join(', ')}`,
    );
  }
  if (meta.enforceShardCompleteness) {
    const missingShards = meta.expectedShards.filter((id) => !shardIdCounts.has(id));
    if (missingShards.length > 0) {
      failures.push(
        `${meta.packageName}: missing ${missingShards.length} required shard(s): ${missingShards.join(', ')}`,
      );
    }
  }

  // Layer B: Verify exact stryker.config.json::mutate file coverage in complete-package contexts.
  // Pure TypeScript type-only files (zero runtime JS statements -> zero StrykerJS mutants emitted)
  // are legitimately omitted from Stryker report.files and are verified via Node's built-in type stripper.
  if (meta.verifyMutatedFiles) {
    const expectedFiles = expandPackageMutateGlobs(pkgAbsDir, meta.mutatedGlobs);
    const missingFiles = expectedFiles.filter(
      (f) => !observedFiles.has(f) && !isTypeOnlyTsFile(path.resolve(pkgAbsDir, f)),
    );
    if (missingFiles.length > 0) {
      const preview = missingFiles.slice(0, 8).join(', ');
      const suffix = missingFiles.length > 8 ? ` (+${missingFiles.length - 8} more)` : '';
      failures.push(
        `${meta.packageName}: missing ${missingFiles.length} mutated file(s) from stryker.config.json: ${preview}${suffix}`,
      );
    }
  }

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

  /** @type {Record<string, { killed: number; timeout: number; survived: number; noCoverage: number; scored: number; mutationScore: number; durationSeconds: number }>} */
  const shardStats = {};
  let maxShardDurationSeconds = 0;
  /** @type {string | null} */
  let slowestShardId = null;
  for (const shardId of [...shardAccum.keys()].sort()) {
    const bucket = shardAccum.get(shardId);
    const shardDetected = bucket.killed + bucket.timeout;
    const shardScored = shardDetected + bucket.survived + bucket.noCoverage;
    const shardMutationScore =
      shardScored === 0 ? 0 : Number(((shardDetected / shardScored) * 100).toFixed(2));
    const shardDurationSeconds = Number(bucket.durationSeconds.toFixed(2));
    shardStats[shardId] = {
      killed: bucket.killed,
      timeout: bucket.timeout,
      survived: bucket.survived,
      noCoverage: bucket.noCoverage,
      scored: shardScored,
      mutationScore: shardMutationScore,
      durationSeconds: shardDurationSeconds,
    };
    if (shardDurationSeconds > maxShardDurationSeconds) {
      maxShardDurationSeconds = shardDurationSeconds;
      slowestShardId = shardId;
    }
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
    maxShardDurationSeconds,
    slowestShardId,
    mutatedGlobs: meta.mutatedGlobs,
    shards: shardReports.map((s) => s.shardId).sort(),
    shardStats,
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
 *   requireAllShards?: boolean;
 *   verifyMutatedFiles?: boolean;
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
  const requireAllShards = options.requireAllShards === true;
  const verifyMutatedFilesOption = options.verifyMutatedFiles;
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
      if (requireAllPackages || requireAllShards) {
        failures.push(`Missing required mutation report for ${pkg.packageName}`);
      }
      continue;
    }
    const cfg = readPackageStrykerConfig(pkg);
    const override = thresholdOverrides[pkg.packageName] ?? thresholdOverrides[pkg.id];
    const thresholdBreak =
      typeof override === 'number' && Number.isFinite(override) ? override : cfg.thresholdBreak;

    const isWholePackageSingleReport =
      shardList.length === 1 && shardList[0]?.shardId === pkg.id;
    const enforceShardCompleteness =
      requireAllShards || (requireAllPackages && !isWholePackageSingleReport);
    const isCompletePackageContext =
      requireAllPackages || requireAllShards || isWholePackageSingleReport;
    const shouldVerifyMutatedFiles =
      verifyMutatedFilesOption !== undefined ? verifyMutatedFilesOption === true : isCompletePackageContext;

    const { metrics, failures: pkgFailures } = aggregatePackageShards(shardList, {
      id: pkg.id,
      dir: pkg.dir,
      packageName: pkg.packageName,
      phase: pkg.phase,
      thresholdBreak,
      mutatedGlobs: cfg.mutatedGlobs,
      expectedShards: pkg.shards,
      enforceShardCompleteness,
      verifyMutatedFiles: shouldVerifyMutatedFiles,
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
 * Read optional non-invasive `shard-meta.json` sidecar written by `.github/workflows/mutation.yml`.
 * Returns a validated non-negative integer duration in seconds, or `undefined` when absent/invalid
 * to preserve full backward compatibility with legacy shard artifacts.
 *
 * @param {string} dirPath
 * @returns {number | undefined}
 */
function readSiblingShardDurationSeconds(dirPath) {
  const metaPath = path.join(dirPath, 'shard-meta.json');
  if (!existsSync(metaPath)) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(readFileSync(metaPath, 'utf8'));
    if (
      parsed !== null &&
      typeof parsed === 'object' &&
      typeof parsed.durationSeconds === 'number' &&
      Number.isInteger(parsed.durationSeconds) &&
      parsed.durationSeconds >= 0
    ) {
      return parsed.durationSeconds;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Discover StrykerJS `mutation.json` files from an artifact directory (`--in-dir`) or live
 * workspace `packages/*\/reports/mutation/mutation.json`, opportunistically loading sibling
 * `shard-meta.json` wall-time metadata when present.
 *
 * @param {string | null} inDir
 */
export function discoverReportInputs(inDir) {
  /** @type {Array<{ shardId: string; report: any; durationSeconds?: number }>} */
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
          const durationSeconds = readSiblingShardDurationSeconds(fullPath);
          inputs.push({
            shardId: entry.replace(/^mutation-report-/, ''),
            report: JSON.parse(readFileSync(nestedJson, 'utf8')),
            ...(durationSeconds !== undefined ? { durationSeconds } : {}),
          });
        }
      } else if (
        st.isFile() &&
        entry.endsWith('.json') &&
        !entry.endsWith('-summary.json') &&
        entry !== 'shard-meta.json'
      ) {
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
      const durationSeconds = readSiblingShardDurationSeconds(path.dirname(reportPath));
      inputs.push({
        shardId: pkg.id,
        report: JSON.parse(readFileSync(reportPath, 'utf8')),
        ...(durationSeconds !== undefined ? { durationSeconds } : {}),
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
  let fleetMaxShardDurationSeconds = 0;
  /** @type {string | null} */
  let fleetSlowestShardId = null;

  for (const pkg of MUTATION_PACKAGES) {
    const m = summary.packages[pkg.packageName];
    if (!m) {
      continue;
    }
    if (
      typeof m.maxShardDurationSeconds === 'number' &&
      m.maxShardDurationSeconds > 0 &&
      typeof m.slowestShardId === 'string'
    ) {
      if (
        m.maxShardDurationSeconds > fleetMaxShardDurationSeconds ||
        (m.maxShardDurationSeconds === fleetMaxShardDurationSeconds &&
          fleetSlowestShardId !== null &&
          m.slowestShardId < fleetSlowestShardId)
      ) {
        fleetMaxShardDurationSeconds = m.maxShardDurationSeconds;
        fleetSlowestShardId = m.slowestShardId;
      }
    } else if (m.shardStats && typeof m.shardStats === 'object') {
      for (const shardId of Object.keys(m.shardStats).sort()) {
        const st = m.shardStats[shardId];
        if (st && typeof st.durationSeconds === 'number' && st.durationSeconds > 0) {
          if (
            st.durationSeconds > fleetMaxShardDurationSeconds ||
            (st.durationSeconds === fleetMaxShardDurationSeconds &&
              fleetSlowestShardId !== null &&
              shardId < fleetSlowestShardId)
          ) {
            fleetMaxShardDurationSeconds = st.durationSeconds;
            fleetSlowestShardId = shardId;
          }
        }
      }
    }
  }

  const lines = [
    '## StrykerJS Mutation Testing Summary (`Q-01` — Phase 1 + Phase 2A)',
    '',
    `- **Status:** **${summary.allThresholdsPassed ? 'PASS' : 'FAIL'}**`,
    `- **Commit:** \`${summary.commit}\` (\`${summary.commitFullSha}\`) | **Date:** \`${summary.date}\` | **Host:** \`${summary.hostClass}\` | **Stryker:** \`${summary.strykerVersion}\``,
    `- **Kernel Score:** \`${summary.kernelScore.toFixed(2)}%\` | **Combined Mutant-Weighted Score:** \`${summary.combinedScore.toFixed(2)}%\` | **Total Mutants:** \`${summary.totalMutants}\` | **Runtime Errors:** \`${summary.totalRuntimeErrors}\``,
  ];

  if (fleetSlowestShardId !== null && fleetMaxShardDurationSeconds > 0) {
    const slowestMinutes = (fleetMaxShardDurationSeconds / 60).toFixed(2);
    lines.push(
      `- **Slowest Shard:** \`${fleetSlowestShardId}\` (\`${fleetMaxShardDurationSeconds}s\` / \`${slowestMinutes} min\`)`,
    );
  }

  lines.push(
    '',
    '| Package | Phase | Score | Covered | Floor | Status | Killed | Timeout | Survived | NoCov | CompileErr | RuntimeErr | Duration (s) | Slowest Shard |',
    '| :--- | :---: | ---: | ---: | ---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |',
  );

  for (const pkg of MUTATION_PACKAGES) {
    const m = summary.packages[pkg.packageName];
    if (!m) {
      continue;
    }
    const slowestCell =
      typeof m.slowestShardId === 'string' &&
      typeof m.maxShardDurationSeconds === 'number' &&
      m.maxShardDurationSeconds > 0
        ? `\`${m.slowestShardId}\` (${m.maxShardDurationSeconds}s)`
        : '—';
    lines.push(
      `| \`${m.packageName}\` | ${m.phase} | ${m.mutationScore.toFixed(2)}% | ${m.coveredMutationScore.toFixed(2)}% | >= ${m.thresholdBreak.toFixed(2)}% | ${m.passedThreshold ? 'PASS' : 'FAIL'} | ${m.killed} | ${m.timeout} | ${m.survived} | ${m.noCoverage} | ${m.compileError} | ${m.runtimeError} | ${m.durationSeconds} | ${slowestCell} |`,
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
  let requireAllShards = false;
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
    } else if (arg === '--require-all-shards') {
      requireAllShards = true;
    } else if (arg === '--github-summary') {
      writeGithubSummary = true;
    }
  }

  return {
    inDir,
    outPath,
    markdownOutPath,
    hostClass,
    requireAllPackages,
    requireAllShards,
    writeGithubSummary,
  };
}

function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  const inputs = discoverReportInputs(cli.inDir);
  const summary = summarizeMutationReports(inputs, {
    ...(cli.hostClass !== undefined ? { hostClass: cli.hostClass } : {}),
    requireAllPackages: cli.requireAllPackages,
    requireAllShards: cli.requireAllShards,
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
