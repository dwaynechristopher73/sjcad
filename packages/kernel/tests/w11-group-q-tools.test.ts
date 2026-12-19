import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '..', '..', '..');

interface CoverageMetric {
  readonly total: number;
  readonly covered: number;
  readonly skipped: number;
  readonly pct: number;
}

interface CoverageBlock {
  readonly lines: CoverageMetric;
  readonly statements: CoverageMetric;
  readonly functions: CoverageMetric;
  readonly branches: CoverageMetric;
}

interface CoverageFloorViolation {
  readonly scope: string;
  readonly metric: string;
  readonly actual: number;
  readonly required: number;
  readonly reason: string;
}

interface RunCoverageModule {
  readonly HEADLESS_PACKAGES: readonly { readonly name: string; readonly dir: string }[];
  readonly APP_TIER_A_FILES: readonly string[];
  readonly NON_TYPE_ONLY_APP_TIER_A_FILES: readonly string[];
  readonly COVERAGE_FLOORS: {
    readonly headlessCombined: { readonly lines: number; readonly branches: number; readonly functions: number };
    readonly packages: Readonly<Record<string, { readonly lines: number }>>;
    readonly appTierA: { readonly lines: number; readonly branches: number; readonly functions: number };
  };
  evaluateCoverageFloors(report: unknown): {
    readonly passed: boolean;
    readonly violations: readonly CoverageFloorViolation[];
  };
}

interface ShardStatsEntry {
  readonly killed: number;
  readonly timeout: number;
  readonly survived: number;
  readonly noCoverage: number;
  readonly scored: number;
  readonly mutationScore: number;
  readonly durationSeconds: number;
}

interface MutationPackageMetrics {
  readonly packageName: string;
  readonly phase: 'phase-1' | 'phase-2a';
  readonly killed: number;
  readonly timeout: number;
  readonly survived: number;
  readonly noCoverage: number;
  readonly compileError: number;
  readonly runtimeError: number;
  readonly ignored: number;
  readonly detected: number;
  readonly undetected: number;
  readonly totalMutants: number;
  readonly mutationScore: number;
  readonly coveredMutationScore: number;
  readonly thresholdBreak: number;
  readonly passedThreshold: boolean;
  readonly durationSeconds: number;
  readonly maxShardDurationSeconds: number;
  readonly slowestShardId: string | null;
  readonly shardStats: Readonly<Record<string, ShardStatsEntry>>;
}

interface MutationSummaryReport {
  readonly schemaVersion: '1.0.0';
  readonly commit: string;
  readonly commitFullSha: string;
  readonly hostClass: 'desktop' | 'ci';
  readonly packages: Readonly<Record<string, MutationPackageMetrics>>;
  readonly kernelScore: number;
  readonly combinedScore: number;
  readonly totalMutants: number;
  readonly totalRuntimeErrors: number;
  readonly allThresholdsPassed: boolean;
  readonly failures: readonly string[];
}

interface RunMutationSummaryModule {
  readonly MUTATION_PACKAGES: readonly {
    readonly id: string;
    readonly packageName: string;
    readonly dir: string;
    readonly phase: 'phase-1' | 'phase-2a';
    readonly shards: readonly string[];
  }[];
  expandPackageMutateGlobs(pkgAbsDir: string, mutatedGlobs: readonly string[]): string[];
  discoverReportInputs(
    inDir: string | null,
  ): { readonly shardId: string; readonly report: unknown; readonly durationSeconds?: number }[];
  summarizeMutationReports(
    inputs: readonly { readonly shardId: string; readonly packageId?: string; readonly report: unknown; readonly durationSeconds?: number }[],
    options?: {
      readonly commit?: string;
      readonly commitFullSha?: string;
      readonly hostClass?: 'desktop' | 'ci';
      readonly requireAllPackages?: boolean;
      readonly requireAllShards?: boolean;
      readonly verifyMutatedFiles?: boolean;
      readonly thresholdOverrides?: Readonly<Record<string, number>>;
    },
  ): MutationSummaryReport;
  renderMutationSummaryMarkdown(summary: MutationSummaryReport): string;
}

interface WaveWorktreesModule {
  hasAsciiControlChar(value: string): boolean;
  validateGitRef(ref: string, label?: string): string;
}

interface RunLintModule {
  readonly LINT_GROUPS: readonly { readonly id: string; readonly args: readonly string[] }[];
}

interface ResolveMutationRangesModule {
  resolveShardMutatePattern(pkgDir: string, pattern: string): string;
  resolveShardMutatePatterns(pkgDir: string, patterns: readonly string[]): string[];
}

function makeMetric(total: number, pct: number): CoverageMetric {
  const covered = total === 0 ? 0 : Math.round((total * pct) / 100);
  return { total, covered, skipped: 0, pct };
}

function makeBlock(linesPct: number, branchesPct: number, funcsPct: number, total = 1000): CoverageBlock {
  return {
    lines: makeMetric(total, linesPct),
    statements: makeMetric(total, linesPct),
    functions: makeMetric(Math.max(1, Math.round(total / 10)), funcsPct),
    branches: makeMetric(Math.max(1, Math.round(total / 2)), branchesPct),
  };
}

function buildPassingCoverageSummary(mod: RunCoverageModule) {
  const packages: Record<string, { path: string; total: CoverageBlock }> = {
    '@sjcad/kernel': { path: 'packages/kernel', total: makeBlock(84.5, 76.5, 95.5, 10_000) },
    '@sjcad/interchange': { path: 'packages/interchange', total: makeBlock(90.8, 80.0, 96.0, 4_000) },
    '@sjcad/leather': { path: 'packages/leather', total: makeBlock(89.6, 78.0, 96.0, 5_000) },
    '@sjcad/horology': { path: 'packages/horology', total: makeBlock(89.5, 78.0, 96.0, 3_000) },
    '@sjcad/assembly': { path: 'packages/assembly', total: makeBlock(91.3, 81.0, 96.0, 3_000) },
    '@sjcad/cam': { path: 'packages/cam', total: makeBlock(91.9, 82.0, 96.0, 3_500) },
  };
  const tierAFiles: Record<string, CoverageBlock> = {};
  for (const rel of mod.APP_TIER_A_FILES) {
    if (rel === 'packages/app/src/worker/protocol.ts') {
      tierAFiles[rel] = {
        lines: { total: 0, covered: 0, skipped: 0, pct: 100 },
        statements: { total: 0, covered: 0, skipped: 0, pct: 100 },
        functions: { total: 0, covered: 0, skipped: 0, pct: 100 },
        branches: { total: 0, covered: 0, skipped: 0, pct: 100 },
      };
    } else {
      tierAFiles[rel] = makeBlock(95.0, 88.0, 92.0, 400);
    }
  }
  return {
    commit: 'testsha',
    generatedAtIso: '2026-11-29T00:00:00.000Z',
    total: makeBlock(87.63, 76.1, 95.21, 28_500),
    packages,
    app: {
      tierATotal: makeBlock(93.75, 86.05, 88.1, 3_200),
      fullTotal: makeBlock(28.5, 24.0, 30.0, 20_000),
      tierAFiles,
    },
  };
}

interface SyntheticMutant {
  readonly id: string;
  readonly status: string;
  readonly mutatorName?: string;
  readonly replacement?: string;
  readonly location?: {
    readonly start: { readonly line: number; readonly column: number };
    readonly end: { readonly line: number; readonly column: number };
  };
}

function makeStrykerReport(fileMutants: Readonly<Record<string, readonly (string | SyntheticMutant)[]>>) {
  const files: Record<string, { mutants: SyntheticMutant[] }> = {};
  for (const [fileName, entries] of Object.entries(fileMutants)) {
    files[fileName] = {
      mutants: entries.map((entry, idx) =>
        typeof entry === 'string' ? { id: `${fileName}:${String(idx)}`, status: entry } : entry,
      ),
    };
  }
  return { schemaVersion: '1', files };
}

function listTsFilesRecursive(dir: string): string[] {
  if (!existsSync(dir)) {
    return [];
  }
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listTsFilesRecursive(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      out.push(full);
    }
  }
  return out;
}

function globToRegExp(pattern: string): RegExp {
  let out = '^';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i]!;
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

function expandRepoGlobs(rootDir: string, patterns: readonly string[], ignorePatterns: readonly string[] = []): string[] {
  const matchers = patterns.map(globToRegExp);
  const ignorers = ignorePatterns.map(globToRegExp);
  const skipDirNames = new Set(['node_modules', '.git', 'dist', 'coverage', 'playwright-report', 'test-results', '.corpus-cache', '.stryker-tmp', 'handson-artifacts', 'perf-dist']);
  const results: string[] = [];

  function walk(absDir: string, relPrefix: string): void {
    for (const entry of readdirSync(absDir, { withFileTypes: true })) {
      const rel = relPrefix.length === 0 ? entry.name : `${relPrefix}/${entry.name}`;
      if (entry.isDirectory()) {
        if (skipDirNames.has(entry.name) || ignorers.some((re) => re.test(`${rel}/`))) {
          continue;
        }
        walk(path.join(absDir, entry.name), rel);
      } else if (entry.isFile()) {
        if (ignorers.some((re) => re.test(rel))) {
          continue;
        }
        if (matchers.some((re) => re.test(rel))) {
          results.push(rel);
        }
      }
    }
  }

  walk(rootDir, '');
  return results.sort();
}

interface ParsedMutationShard {
  readonly shard: string;
  readonly pkg: string;
  readonly multiShard: boolean;
  readonly mutate: string;
  readonly vitestConfig: string;
}

function parseMutationWorkflowShards(yml: string): ParsedMutationShard[] {
  const shards: ParsedMutationShard[] = [];
  const blockRe =
    /-\s+shard:\s*([a-z0-9-]+)\s*\n\s+pkg:\s*([a-z0-9-]+)\s*\n\s+workspace:\s*'[^']+'\s*\n\s+multi_shard:\s*(true|false)\s*\n\s+mutate:\s*'([^']*)'(?:\s*\n\s+vitest_config:\s*'([^']*)')?/g;
  for (const match of yml.matchAll(blockRe)) {
    shards.push({
      shard: match[1]!,
      pkg: match[2]!,
      multiShard: match[3] === 'true',
      mutate: match[4]!,
      vitestConfig: match[5] ?? '',
    });
  }
  return shards;
}

describe('Wave 11 Group Q tooling invariants (Q-01, Q-02, Q-04, Q-05)', () => {
  let runCoverageMod: RunCoverageModule;
  let runMutationMod: RunMutationSummaryModule;
  let waveWorktreesMod: WaveWorktreesModule;
  let runLintMod: RunLintModule;
  let resolveRangesMod: ResolveMutationRangesModule;
  const tempDirs: string[] = [];

  function makeTempDir(prefix: string): string {
    const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  beforeAll(async () => {
    runCoverageMod = (await import(
      pathToFileURL(path.join(REPO_ROOT, 'scripts', 'run-coverage.mjs')).href
    )) as RunCoverageModule;
    runMutationMod = (await import(
      pathToFileURL(path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs')).href
    )) as RunMutationSummaryModule;
    waveWorktreesMod = (await import(
      pathToFileURL(path.join(REPO_ROOT, 'scripts', 'wave-worktrees.mjs')).href
    )) as WaveWorktreesModule;
    runLintMod = (await import(
      pathToFileURL(path.join(REPO_ROOT, 'scripts', 'run-lint.mjs')).href
    )) as RunLintModule;
    resolveRangesMod = (await import(
      pathToFileURL(path.join(REPO_ROOT, 'scripts', 'resolve-mutation-ranges.mjs')).href
    )) as ResolveMutationRangesModule;
  });

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir !== undefined) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  describe('Q-04: Zero-baseline ESLint & control-char validation', () => {
    it('deletes eslint.baseline.mjs and removes all references from eslint.config.mjs and package.json', () => {
      expect(existsSync(path.join(REPO_ROOT, 'eslint.baseline.mjs'))).toBe(false);
      const eslintConfig = readFileSync(path.join(REPO_ROOT, 'eslint.config.mjs'), 'utf8');
      expect(eslintConfig).not.toContain('eslint.baseline.mjs');
      expect(eslintConfig).not.toContain('eslintBaselineOverrides');
      const rootPkg = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>;
      };
      expect(rootPkg.scripts['lint']).not.toContain('eslint.baseline.mjs');
      expect(runLintMod.LINT_GROUPS).toHaveLength(12);
      for (const group of runLintMod.LINT_GROUPS) {
        expect(group.args).toContain('--max-warnings=0');
      }
      const runLintSrc = readFileSync(path.join(REPO_ROOT, 'scripts', 'run-lint.mjs'), 'utf8');
      expect(runLintSrc).toContain(
        'Math.min(LINT_GROUPS.length, Math.max(4, Math.min(12, availableParallelism())))',
      );
    });

    it('proves the 12 LINT_GROUPS visit the exact same file set as eslint.config.mjs (0 omitted, 0 duplicated)', async () => {
      const eslintConfigMod = (await import(
        pathToFileURL(path.join(REPO_ROOT, 'eslint.config.mjs')).href
      )) as {
        default: readonly {
          readonly name?: string;
          readonly ignores?: readonly string[];
          readonly files?: readonly string[];
        }[];
      };
      const blocks = eslintConfigMod.default;
      const ignoreBlock = blocks.find((b) => b.name === 'sjcad/ignores');
      const ignorePatterns = ignoreBlock?.ignores ?? [];
      const lintedPatterns: string[] = [];
      for (const block of blocks) {
        if (block.name === 'sjcad/typescript-base' || block.name === 'sjcad/mjs-scripts') {
          for (const pat of block.files ?? []) {
            lintedPatterns.push(pat);
          }
        }
      }
      expect(lintedPatterns.length).toBeGreaterThan(0);

      const expectedFiles = new Set(expandRepoGlobs(REPO_ROOT, lintedPatterns, ignorePatterns));
      expect(expectedFiles.size).toBeGreaterThanOrEqual(489);

      const seen = new Map<string, string>();
      const duplicates: string[] = [];
      for (const group of runLintMod.LINT_GROUPS) {
        const targets = group.args.filter((a) => !a.startsWith('--'));
        expect(targets.length).toBeGreaterThan(0);
        const groupFiles = new Set<string>();
        for (const target of targets) {
          const absTarget = path.join(REPO_ROOT, target);
          expect(existsSync(absTarget), `Missing lint target "${target}" in group "${group.id}"`).toBe(true);
          const normTarget = target.replace(/\\/g, '/');
          if (statSync(absTarget).isFile()) {
            if (expectedFiles.has(normTarget)) {
              groupFiles.add(normTarget);
            }
          } else {
            const prefix = `${normTarget.replace(/\/$/, '')}/`;
            for (const f of expectedFiles) {
              if (f.startsWith(prefix)) {
                groupFiles.add(f);
              }
            }
          }
        }
        expect(groupFiles.size, `Empty lint group "${group.id}"`).toBeGreaterThan(0);
        for (const f of groupFiles) {
          if (seen.has(f)) {
            duplicates.push(`${f} (${seen.get(f)!} & ${group.id})`);
          } else {
            seen.set(f, group.id);
          }
        }
      }

      const omitted = [...expectedFiles].filter((f) => !seen.has(f));
      expect(duplicates).toEqual([]);
      expect(omitted).toEqual([]);
      expect(seen.size).toBe(expectedFiles.size);
    });

    it('contains zero eslint-disable overrides for no-fallthrough/no-floating-promises/no-misused-promises in packages/*/src/**', () => {
      const packagesDir = path.join(REPO_ROOT, 'packages');
      const forbiddenDisable = /eslint-disable[^\n]*(no-fallthrough|no-floating-promises|no-misused-promises)/;
      const offenders: string[] = [];
      for (const pkg of readdirSync(packagesDir)) {
        const srcDir = path.join(packagesDir, pkg, 'src');
        for (const file of listTsFilesRecursive(srcDir)) {
          const content = readFileSync(file, 'utf8');
          if (forbiddenDisable.test(content)) {
            offenders.push(path.relative(REPO_ROOT, file));
          }
        }
      }
      expect(offenders).toEqual([]);
    });

    it('rejects ASCII control characters in wave-worktrees.mjs without control-regex', () => {
      expect(waveWorktreesMod.hasAsciiControlChar('feat/wave-11-track-a')).toBe(false);
      expect(waveWorktreesMod.hasAsciiControlChar('v1.0.0')).toBe(false);
      expect(waveWorktreesMod.hasAsciiControlChar('bad\x00ref')).toBe(true);
      expect(waveWorktreesMod.hasAsciiControlChar('bad\x09ref')).toBe(true);
      expect(waveWorktreesMod.hasAsciiControlChar('bad\x1bref')).toBe(true);
      expect(waveWorktreesMod.hasAsciiControlChar('bad\x1fref')).toBe(true);
      expect(waveWorktreesMod.hasAsciiControlChar('bad\x7fref')).toBe(true);

      expect(waveWorktreesMod.validateGitRef('feat/wave-11-track-a')).toBe('feat/wave-11-track-a');
      expect(() => waveWorktreesMod.validateGitRef('feat/bad\x00name')).toThrow(/unsafe or malformed/);
      expect(() => waveWorktreesMod.validateGitRef('feat/bad\x7fname')).toThrow(/unsafe or malformed/);
      expect(() => waveWorktreesMod.validateGitRef('feat/bad\x1fname')).toThrow(/unsafe or malformed/);
    });
  });

  describe('Q-02: V8 coverage floor enforcement & 0/0 illusion guard', () => {
    it('passes on a valid post-Wave-10 summary and bumps ci.yml coverage timeout to 15 min', () => {
      const summary = buildPassingCoverageSummary(runCoverageMod);
      const res = runCoverageMod.evaluateCoverageFloors(summary);
      expect(res.passed).toBe(true);
      expect(res.violations).toEqual([]);

      const ciYml = readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
      expect(ciYml).toMatch(/coverage:\s*\n\s*name:\s*Headless V8 Coverage\s*\n\s*runs-on:\s*ubuntu-latest\s*\n\s*timeout-minutes:\s*15/);
    });

    it('rejects coverage floor violations and exits non-zero from run-coverage.mjs CLI', () => {
      const summary = buildPassingCoverageSummary(runCoverageMod);
      summary.packages['@sjcad/kernel'] = {
        path: 'packages/kernel',
        total: makeBlock(83.99, 76.5, 95.5, 10_000),
      };
      const evalRes = runCoverageMod.evaluateCoverageFloors(summary);
      expect(evalRes.passed).toBe(false);
      expect(evalRes.violations.some((v) => v.scope === '@sjcad/kernel' && v.metric === 'lines')).toBe(true);

      const dir = makeTempDir('sjcad-cov-floor-');
      const summaryPath = path.join(dir, 'summary.json');
      writeFileSync(summaryPath, JSON.stringify(summary), 'utf8');
      const cli = spawnSync(
        process.execPath,
        [path.join(REPO_ROOT, 'scripts', 'run-coverage.mjs'), `--check-summary=${summaryPath}`],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(cli.status).toBe(1);
      expect(cli.stderr).toContain('Q-02 FLOOR VIOLATION');
    });

    it('rejects 0/0 = 100% empty-package and empty non-type-only Tier-A module illusions with exit code 1', () => {
      const emptyPkgSummary = buildPassingCoverageSummary(runCoverageMod);
      emptyPkgSummary.packages['@sjcad/cam'] = {
        path: 'packages/cam',
        total: {
          lines: { total: 0, covered: 0, skipped: 0, pct: 100 },
          statements: { total: 0, covered: 0, skipped: 0, pct: 100 },
          functions: { total: 0, covered: 0, skipped: 0, pct: 100 },
          branches: { total: 0, covered: 0, skipped: 0, pct: 100 },
        },
      };
      const pkgEval = runCoverageMod.evaluateCoverageFloors(emptyPkgSummary);
      expect(pkgEval.passed).toBe(false);
      expect(pkgEval.violations.some((v) => v.scope === '@sjcad/cam' && v.reason.includes('0/0'))).toBe(true);

      const dir = makeTempDir('sjcad-cov-zero-');
      const summaryPath = path.join(dir, 'empty-pkg.json');
      writeFileSync(summaryPath, JSON.stringify(emptyPkgSummary), 'utf8');
      const cli = spawnSync(
        process.execPath,
        [path.join(REPO_ROOT, 'scripts', 'run-coverage.mjs'), `--check-summary=${summaryPath}`],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(cli.status).toBe(1);

      const emptyTierASummary = buildPassingCoverageSummary(runCoverageMod);
      emptyTierASummary.app.tierAFiles['packages/app/src/ui/m3-construct-drafts.ts'] = {
        lines: { total: 0, covered: 0, skipped: 0, pct: 100 },
        statements: { total: 0, covered: 0, skipped: 0, pct: 100 },
        functions: { total: 0, covered: 0, skipped: 0, pct: 100 },
        branches: { total: 0, covered: 0, skipped: 0, pct: 100 },
      };
      const tierAEval = runCoverageMod.evaluateCoverageFloors(emptyTierASummary);
      expect(tierAEval.passed).toBe(false);
      expect(
        tierAEval.violations.some(
          (v) => v.scope === 'packages/app/src/ui/m3-construct-drafts.ts' && v.reason.includes('0/0'),
        ),
      ).toBe(true);
    });
  });

  describe('Q-01: Phase 1 + 2A StrykerJS configs, 127-shard matrix, 6/6 timeout tuning & strict run-mutation-summary.mjs', () => {
    it('configures all 6 packages with timeoutMS=5000, timeoutFactor=2, 6/6 vitest testTimeout >= 15000, vitest.stryker-pure.config.ts, 127-shard --concurrency 2 mutation.yml, and contiguous blank-line range partitions', () => {
      const allSixDirs = ['kernel', 'interchange', 'leather', 'horology', 'assembly', 'cam'] as const;
      const lockedFloors: Readonly<Record<(typeof allSixDirs)[number], number>> = {
        kernel: 60,
        interchange: 50,
        leather: 48,
        horology: 70,
        assembly: 67,
        cam: 51,
      };
      for (const dir of allSixDirs) {
        const pkgDir = path.join(REPO_ROOT, 'packages', dir);
        const vitestStrykerPath = path.join(pkgDir, 'vitest.stryker.config.ts');
        expect(existsSync(vitestStrykerPath), `Missing ${vitestStrykerPath}`).toBe(true);
        const cfgSrc = readFileSync(vitestStrykerPath, 'utf8');
        const timeoutMatch = /testTimeout\s*:\s*([0-9_]+)/.exec(cfgSrc);
        expect(timeoutMatch, `Missing testTimeout in packages/${dir}/vitest.stryker.config.ts`).not.toBeNull();
        const timeoutMs = Number(timeoutMatch![1]!.replace(/_/g, ''));
        expect(timeoutMs, `packages/${dir}/vitest.stryker.config.ts testTimeout must be >= 15000`).toBeGreaterThanOrEqual(
          15000,
        );

        const strykerPath = path.join(pkgDir, 'stryker.config.json');
        expect(existsSync(strykerPath), `Missing ${strykerPath}`).toBe(true);
        const strykerCfg = JSON.parse(readFileSync(strykerPath, 'utf8')) as {
          timeoutMS?: number;
          timeoutFactor?: number;
          dryRunTimeoutMinutes?: number;
          thresholds: { break: number };
        };
        expect(strykerCfg.timeoutMS, `packages/${dir}/stryker.config.json timeoutMS`).toBe(5000);
        expect(strykerCfg.timeoutFactor, `packages/${dir}/stryker.config.json timeoutFactor`).toBe(2);
        expect(strykerCfg.thresholds.break, `packages/${dir}/stryker.config.json thresholds.break`).toBe(
          lockedFloors[dir],
        );
        if (dir === 'kernel' || dir === 'cam') {
          expect(
            strykerCfg.dryRunTimeoutMinutes,
            `packages/${dir}/stryker.config.json dryRunTimeoutMinutes`,
          ).toBe(15);
        }
      }

      // Verify canonical pure-TS kernel Vitest config (`ADR 028` §3.1)
      const kernelDir = path.join(REPO_ROOT, 'packages', 'kernel');
      const pureVitestPath = path.join(kernelDir, 'vitest.stryker-pure.config.ts');
      expect(existsSync(pureVitestPath), 'Missing packages/kernel/vitest.stryker-pure.config.ts').toBe(true);
      const pureCfgSrc = readFileSync(pureVitestPath, 'utf8');
      const pureTimeoutMatch = /testTimeout\s*:\s*([0-9_]+)/.exec(pureCfgSrc);
      expect(pureTimeoutMatch).not.toBeNull();
      expect(Number(pureTimeoutMatch![1]!.replace(/_/g, ''))).toBeGreaterThanOrEqual(15000);
      const kernelTsconfigTest = JSON.parse(
        readFileSync(path.join(kernelDir, 'tsconfig.test.json'), 'utf8'),
      ) as { include: string[] };
      expect(kernelTsconfigTest.include).toContain('vitest.stryker-pure.config.ts');
      const includedPureSuites = [...pureCfgSrc.matchAll(/'(tests\/[^']+\.test\.ts)'/g)].map((m) => m[1]!);
      expect(includedPureSuites).toHaveLength(15);
      for (const relSuite of includedPureSuites) {
        const absSuite = path.join(kernelDir, relSuite);
        expect(existsSync(absSuite), `Missing pure-TS suite ${relSuite}`).toBe(true);
        const suiteSrc = readFileSync(absSuite, 'utf8');
        expect(suiteSrc, `Pure-TS suite ${relSuite} must have 0 OCCT-WASM imports`).not.toMatch(
          /occt-wasm|createOcctWasmKernel|OcctWasmBRepKernel/,
        );
      }

      const phase2aDirs = ['interchange', 'leather', 'horology', 'assembly', 'cam'] as const;
      let totalPureModules = 0;
      for (const dir of phase2aDirs) {
        const pkgDir = path.join(REPO_ROOT, 'packages', dir);
        const strykerPath = path.join(pkgDir, 'stryker.config.json');
        const vitestStrykerPath = path.join(pkgDir, 'vitest.stryker.config.ts');
        const tsconfigTestPath = path.join(pkgDir, 'tsconfig.test.json');
        const pkgJsonPath = path.join(pkgDir, 'package.json');

        expect(existsSync(strykerPath)).toBe(true);
        expect(existsSync(vitestStrykerPath)).toBe(true);

        const strykerCfg = JSON.parse(readFileSync(strykerPath, 'utf8')) as {
          mutate: string[];
          thresholds: { break: number };
        };
        expect(strykerCfg.mutate.length).toBeGreaterThan(0);
        for (const rel of strykerCfg.mutate) {
          expect(existsSync(path.join(pkgDir, rel))).toBe(true);
        }
        totalPureModules += strykerCfg.mutate.length;

        const tsconfigTest = JSON.parse(readFileSync(tsconfigTestPath, 'utf8')) as { include: string[] };
        expect(tsconfigTest.include).toContain('vitest.stryker.config.ts');

        const pkgJson = JSON.parse(readFileSync(pkgJsonPath, 'utf8')) as {
          scripts: Record<string, string>;
        };
        expect(pkgJson.scripts['test:mutation']).toBe('stryker run');
      }
      expect(totalPureModules).toBe(122);

      const mutationYml = readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'mutation.yml'), 'utf8');
      expect(mutationYml).toContain('stryker.shard.tmp.json --concurrency 2');
      expect(mutationYml).toContain('npm run test:mutation --workspace="$WORKSPACE_NAME" -- --concurrency 2');
      expect(mutationYml).toContain('--require-all-packages --require-all-shards');
      expect(mutationYml).toContain('VITEST_CONFIG');
      expect(mutationYml).toContain('START_TS=$(date +%s)');
      expect(mutationYml).toContain('END_TS=$(date +%s)');
      expect(mutationYml).toContain('DURATION_SEC=$((END_TS - START_TS))');
      expect(mutationYml).toContain('packages/${{ matrix.pkg }}/reports/mutation/shard-meta.json');

      const expectedShards = [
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
        'horology-pure',
        'horology-pmi-link',
        'horology-mainspring-barrel',
        'horology-chronometry-escapement',
        'horology-case-oring-gland',
        'horology-automatic-rotor',
        'horology-complications-chronograph',
        'horology-complications-calendar',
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
      ];
      expect(expectedShards).toHaveLength(127);
      expect(mutationYml).toContain(`(${expectedShards.length}-Shard Phase 1 + 2A)`);
      expect(mutationYml).toContain(`all ${expectedShards.length} parallel shards`);
      expect(mutationYml).toContain(`Merge ${expectedShards.length} Shards & Enforce Package Thresholds`);
      for (const shard of expectedShards) {
        expect(mutationYml).toContain(`shard: ${shard}`);
      }
      const totalConfiguredShards = runMutationMod.MUTATION_PACKAGES.reduce(
        (acc, pkg) => acc + pkg.shards.length,
        0,
      );
      expect(totalConfiguredShards).toBe(127);
      expect(mutationYml).toContain('summarize:');
      expect(mutationYml).toContain('scripts/run-mutation-summary.mjs');

      // Programmatic partition check: every package's mutation.yml shard union === stryker.config.json::mutate
      // (0 missing, 0 duplicate full-files, and exact contiguous blank-line [1..L1],[L1+1..L2],..,[Lk+1..999999] partitions for split files)
      const parsedShards = parseMutationWorkflowShards(mutationYml);
      expect(parsedShards).toHaveLength(127);
      expect(parsedShards.map((s) => s.shard)).toEqual(expectedShards);
      const summaryShards = runMutationMod.MUTATION_PACKAGES.flatMap((p) => p.shards);
      expect(summaryShards).toEqual(expectedShards);

      const pureConfigShards = parsedShards
        .filter((s) => s.vitestConfig === 'vitest.stryker-pure.config.ts')
        .map((s) => s.shard);
      expect(pureConfigShards).toEqual([
        'kernel-solver-dogleg-a',
        'kernel-solver-dogleg-b',
        'kernel-solver-la',
        'kernel-solver-sparse',
        'kernel-constraints',
        'kernel-profile-extract',
      ]);

      const horologyShard = parsedShards.find((s) => s.shard === 'horology-pure');
      expect(horologyShard).toEqual({
        shard: 'horology-pure',
        pkg: 'horology',
        multiShard: true,
        mutate: 'src/involute-gear.ts,src/iso-286.ts,src/tolerance-stack.ts,src/gears/watch-gear-profiles.ts',
        vitestConfig: '',
      });
      const horologyPmiLinkShard = parsedShards.find((s) => s.shard === 'horology-pmi-link');
      expect(horologyPmiLinkShard).toEqual({
        shard: 'horology-pmi-link',
        pkg: 'horology',
        multiShard: true,
        mutate: 'src/pmi-tolerance-link.ts',
        vitestConfig: '',
      });
      const horologyMainspringShard = parsedShards.find((s) => s.shard === 'horology-mainspring-barrel');
      expect(horologyMainspringShard).toEqual({
        shard: 'horology-mainspring-barrel',
        pkg: 'horology',
        multiShard: true,
        mutate: 'src/chronometry/mainspring-barrel.ts',
        vitestConfig: '',
      });
      const horologyChronoShard = parsedShards.find((s) => s.shard === 'horology-chronometry-escapement');
      expect(horologyChronoShard).toEqual({
        shard: 'horology-chronometry-escapement',
        pkg: 'horology',
        multiShard: true,
        mutate: 'src/chronometry/balance-escapement-chronometry.ts',
        vitestConfig: '',
      });
      const horologyCaseOringShard = parsedShards.find((s) => s.shard === 'horology-case-oring-gland');
      expect(horologyCaseOringShard).toEqual({
        shard: 'horology-case-oring-gland',
        pkg: 'horology',
        multiShard: true,
        mutate: 'src/sealing/case-oring-gland.ts',
        vitestConfig: '',
      });
      const horologyRotorShard = parsedShards.find((s) => s.shard === 'horology-automatic-rotor');
      expect(horologyRotorShard).toEqual({
        shard: 'horology-automatic-rotor',
        pkg: 'horology',
        multiShard: true,
        mutate: 'src/winding/automatic-rotor-and-magic-lever.ts',
        vitestConfig: '',
      });

      const lineRangeRe = /^(.+):(\d+)-(\d+)$/;
      const EOF_SENTINEL = 999999;
      let totalMutatedFiles = 0;
      let splitFileCount = 0;
      for (const dir of allSixDirs) {
        const pkgDir = path.join(REPO_ROOT, 'packages', dir);
        const strykerCfg = JSON.parse(readFileSync(path.join(pkgDir, 'stryker.config.json'), 'utf8')) as {
          mutate: string[];
        };
        const expectedPkgFiles = new Set(expandRepoGlobs(pkgDir, strykerCfg.mutate));
        const pkgShards = parsedShards.filter((s) => s.pkg === dir);
        expect(pkgShards.length, `No shards in mutation.yml for ${dir}`).toBeGreaterThan(0);

        const fullFileOwner = new Map<string, string>();
        const rangedIntervals = new Map<string, { start: number; end: number; shard: string }[]>();
        const duplicates: string[] = [];

        for (const shard of pkgShards) {
          const rawPatterns =
            !shard.multiShard && shard.mutate.trim().length === 0
              ? strykerCfg.mutate
              : shard.mutate
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
          expect(rawPatterns.length, `Shard ${shard.shard} has no mutate patterns`).toBeGreaterThan(0);
          const patterns = resolveRangesMod.resolveShardMutatePatterns(pkgDir, rawPatterns);

          for (const pattern of patterns) {
            const rangeMatch = lineRangeRe.exec(pattern);
            if (rangeMatch !== null) {
              const filePat = rangeMatch[1]!;
              const start = Number(rangeMatch[2]!);
              const end = Number(rangeMatch[3]!);
              expect(start, `Invalid range start in ${shard.shard}: ${pattern}`).toBeGreaterThanOrEqual(1);
              expect(end, `Invalid range end in ${shard.shard}: ${pattern}`).toBeGreaterThanOrEqual(start);
              const matched = expandRepoGlobs(pkgDir, [filePat]);
              expect(matched, `Line-range pattern ${pattern} in ${shard.shard} must match 1 file`).toHaveLength(1);
              const f = matched[0]!;
              const list = rangedIntervals.get(f) ?? [];
              list.push({ start, end, shard: shard.shard });
              rangedIntervals.set(f, list);
            } else {
              const shardFiles = expandRepoGlobs(pkgDir, [pattern]);
              expect(shardFiles.length, `Pattern ${pattern} in ${shard.shard} matched 0 files`).toBeGreaterThan(0);
              for (const f of shardFiles) {
                if (fullFileOwner.has(f)) {
                  duplicates.push(`${dir}/${f} (${fullFileOwner.get(f)!} & ${shard.shard})`);
                } else {
                  fullFileOwner.set(f, shard.shard);
                }
              }
            }
          }
        }

        // Verify no file is both full-file and line-range sharded
        for (const f of rangedIntervals.keys()) {
          if (fullFileOwner.has(f)) {
            duplicates.push(`${dir}/${f} (full:${fullFileOwner.get(f)!} & ranged)`);
          }
        }

        // Verify exact contiguous blank-line method/top-level boundary partitions for every split file
        for (const [f, intervals] of rangedIntervals.entries()) {
          splitFileCount += 1;
          const sorted = [...intervals].sort((a, b) => a.start - b.start);
          expect(sorted.length, `Split file ${dir}/${f} must have >= 2 shards`).toBeGreaterThanOrEqual(2);
          expect(sorted[0]!.start, `Split file ${dir}/${f} must start at line 1`).toBe(1);
          expect(
            sorted[sorted.length - 1]!.end,
            `Split file ${dir}/${f} final shard must use ${EOF_SENTINEL} EOF sentinel`,
          ).toBe(EOF_SENTINEL);

          const fileLines = readFileSync(path.join(pkgDir, f), 'utf8').split(/\r?\n/);
          const fileLineCount = fileLines.length;
          for (let i = 0; i < sorted.length - 1; i += 1) {
            const cur = sorted[i]!;
            const next = sorted[i + 1]!;
            expect(
              next.start,
              `Gap or overlap in ${dir}/${f} between ${cur.shard} (..${cur.end}) and ${next.shard} (${next.start}..)`,
            ).toBe(cur.end + 1);
            expect(
              cur.end,
              `Split boundary L=${cur.end} in ${dir}/${f} must be < fileLineCount (${fileLineCount})`,
            ).toBeLessThan(fileLineCount);

            // Split line Li must be a blank line strictly outside multi-line block interiors
            const splitLine = fileLines[cur.end - 1] ?? '';
            expect(
              splitLine.trim(),
              `Split boundary ${dir}/${f}:${cur.end} (${cur.shard}) must be a blank line`,
            ).toBe('');

            // Previous non-blank line closes a top-level or class-member block (indent 0 or 2 spaces, ends with "}")
            let prevIdx = cur.end - 2;
            while (prevIdx >= 0 && (fileLines[prevIdx] ?? '').trim() === '') {
              prevIdx -= 1;
            }
            const prevLine = prevIdx >= 0 ? (fileLines[prevIdx] ?? '') : '';
            expect(
              prevLine,
              `Line before split ${dir}/${f}:${cur.end} must close a top-level/class-member declaration`,
            ).toMatch(/^ {0,2}\}$/);

            // Next non-blank line starts at top-level or class-member indentation (0 or 2 spaces)
            let nextIdx = cur.end;
            while (nextIdx < fileLines.length && (fileLines[nextIdx] ?? '').trim() === '') {
              nextIdx += 1;
            }
            const nextLine = nextIdx < fileLines.length ? (fileLines[nextIdx] ?? '') : '';
            expect(
              nextLine,
              `Line after split ${dir}/${f}:${cur.end} must begin a top-level/class-member declaration or docblock`,
            ).toMatch(
              /^ {0,2}(\/\*\*|export |function |async |private |public |protected |static |readonly |#|class |interface |type |const )|^ {2}[A-Za-z_$][A-Za-z0-9_$]*\s*(?:<[^>]*>)?\s*\(/,
            );
          }
        }

        const coveredFiles = new Set<string>([...fullFileOwner.keys(), ...rangedIntervals.keys()]);
        const missing = [...expectedPkgFiles].filter((f) => !coveredFiles.has(f));
        const extra = [...coveredFiles].filter((f) => !expectedPkgFiles.has(f));
        expect(duplicates, `Duplicate shard files in ${dir}`).toEqual([]);
        expect(missing, `Missing stryker.config.json files in ${dir}`).toEqual([]);
        expect(extra, `Extra shard files not in stryker.config.json in ${dir}`).toEqual([]);
        totalMutatedFiles += expectedPkgFiles.size;
      }
      expect(totalMutatedFiles).toBe(139);
      expect(splitFileCount).toBe(20);

      const ciYml = readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
      expect(ciYml).not.toContain('stryker');
      expect(ciYml).not.toContain('test:mutation');
      const rootPkg = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>;
      };
      expect(rootPkg.scripts['verify']).not.toContain('mutation');
      expect(mutationYml).toContain('resolve-mutation-ranges.mjs');
    });

    it('resolves symbolic @<symbol> mutation ranges across all 20 split files and rejects unknown or duplicate anchors', () => {
      const kernelDir = path.join(REPO_ROOT, 'packages', 'kernel');
      const interchangeDir = path.join(REPO_ROOT, 'packages', 'interchange');
      const leatherDir = path.join(REPO_ROOT, 'packages', 'leather');
      const assemblyDir = path.join(REPO_ROOT, 'packages', 'assembly');
      const camDir = path.join(REPO_ROOT, 'packages', 'cam');

      // Plain paths and numeric ranges pass through unchanged
      expect(resolveRangesMod.resolveShardMutatePattern(kernelDir, 'src/topology/topology-naming.ts')).toBe(
        'src/topology/topology-naming.ts',
      );
      expect(resolveRangesMod.resolveShardMutatePattern(kernelDir, 'src/document/feature-schema.ts:1-2600')).toBe(
        'src/document/feature-schema.ts:1-2600',
      );

      // JSDoc walk-back on exported function (`nester.ts:@nestLeatherPatterns`) preserves exact contiguous split
      const nestA = resolveRangesMod.resolveShardMutatePattern(leatherDir, 'src/nesting/nester.ts:1-@nestLeatherPatterns');
      const nestB = resolveRangesMod.resolveShardMutatePattern(leatherDir, 'src/nesting/nester.ts:@nestLeatherPatterns-999999');
      const nestAMatch = /^src\/nesting\/nester\.ts:1-(\d+)$/.exec(nestA);
      const nestBMatch = /^src\/nesting\/nester\.ts:(\d+)-999999$/.exec(nestB);
      expect(nestAMatch).not.toBeNull();
      expect(nestBMatch).not.toBeNull();
      expect(Number(nestBMatch![1])).toBe(Number(nestAMatch![1]) + 1);

      // All 20 split files resolve contiguously with 999999 EOF sentinels
      const doglegSplit = resolveRangesMod.resolveShardMutatePatterns(kernelDir, [
        'src/sketch/solver/dogleg-solver.ts:1-@analyzeConvergedFullRank',
        'src/sketch/solver/dogleg-solver.ts:@analyzeConvergedFullRank-999999',
      ]);
      expect(doglegSplit).toHaveLength(2);
      expect(doglegSplit[1]).toMatch(/-999999$/);

      const topoSplit = resolveRangesMod.resolveShardMutatePatterns(kernelDir, [
        'src/topology/topology-naming.ts:1-@buildPathSweepTopologyTags',
        'src/topology/topology-naming.ts:@buildPathSweepTopologyTags-999999',
      ]);
      expect(topoSplit).toHaveLength(2);
      expect(topoSplit[1]).toMatch(/-999999$/);

      const docSplit = resolveRangesMod.resolveShardMutatePatterns(kernelDir, [
        'src/document/document-session.ts:1-@#assertActive',
        'src/document/document-session.ts:@#assertActive-@#buildChamferShape',
        'src/document/document-session.ts:@#buildChamferShape-@#syncCache',
        'src/document/document-session.ts:@#syncCache-@#syncPrimaryFeature',
        'src/document/document-session.ts:@#syncPrimaryFeature-@#syncSingleFeature',
        'src/document/document-session.ts:@#syncSingleFeature-@#releaseAllCachedShapes',
        'src/document/document-session.ts:@#releaseAllCachedShapes-@evaluate',
        'src/document/document-session.ts:@evaluate-@#executeAddFeatureCommand',
        'src/document/document-session.ts:@#executeAddFeatureCommand-@#executeFeatureCommand',
        'src/document/document-session.ts:@#executeFeatureCommand-@#executeParameterCommand',
        'src/document/document-session.ts:@#executeParameterCommand-@#executeConfigurationCommand',
        'src/document/document-session.ts:@#executeConfigurationCommand-@undo',
        'src/document/document-session.ts:@undo-999999',
      ]);
      expect(docSplit).toHaveLength(13);
      expect(docSplit[12]).toMatch(/-999999$/);

      const featureSchemaSplit = resolveRangesMod.resolveShardMutatePatterns(kernelDir, [
        'src/document/feature-schema.ts:1-@normalizeBooleanParams',
        'src/document/feature-schema.ts:@normalizeBooleanParams-@normalizeHoleParams',
        'src/document/feature-schema.ts:@normalizeHoleParams-@cloneFeatureNode',
        'src/document/feature-schema.ts:@cloneFeatureNode-999999',
      ]);
      expect(featureSchemaSplit).toHaveLength(4);
      expect(featureSchemaSplit[3]).toMatch(/-999999$/);

      const persistenceSplit = resolveRangesMod.resolveShardMutatePatterns(kernelDir, [
        'src/document/document-persistence.ts:1-@assertAdvancedFeatureParamsRuntimeShape',
        'src/document/document-persistence.ts:@assertAdvancedFeatureParamsRuntimeShape-@validateAndNormalizeFeatureNode',
        'src/document/document-persistence.ts:@validateAndNormalizeFeatureNode-999999',
      ]);
      expect(persistenceSplit).toHaveLength(3);
      expect(persistenceSplit[2]).toMatch(/-999999$/);

      const dxfSplit = resolveRangesMod.resolveShardMutatePatterns(interchangeDir, [
        'src/2d/dxf-exporter.ts:1-@exportToDxf',
        'src/2d/dxf-exporter.ts:@exportToDxf-999999',
      ]);
      expect(dxfSplit).toHaveLength(2);
      expect(dxfSplit[1]).toMatch(/-999999$/);

      const exportIrSplit = resolveRangesMod.resolveShardMutatePatterns(interchangeDir, [
        'src/2d/export-2d-ir.ts:1-@sortContoursInnerBeforeOuter',
        'src/2d/export-2d-ir.ts:@sortContoursInnerBeforeOuter-999999',
      ]);
      expect(exportIrSplit).toHaveLength(2);
      expect(exportIrSplit[1]).toMatch(/-999999$/);

      const knifeSplit = resolveRangesMod.resolveShardMutatePatterns(interchangeDir, [
        'src/2d/knife-kinematics.ts:1-@compensateDragKnifeContour',
        'src/2d/knife-kinematics.ts:@compensateDragKnifeContour-@simulateDragKnifeTip',
        'src/2d/knife-kinematics.ts:@simulateDragKnifeTip-999999',
      ]);
      expect(knifeSplit).toHaveLength(3);
      expect(knifeSplit[2]).toMatch(/-999999$/);

      const laserSplit = resolveRangesMod.resolveShardMutatePatterns(interchangeDir, [
        'src/verify/laser-2d-verifier.ts:1-@parseDxfCutGeometry',
        'src/verify/laser-2d-verifier.ts:@parseDxfCutGeometry-999999',
      ]);
      expect(laserSplit).toHaveLength(2);
      const laserSvgMatch = /^src\/verify\/laser-2d-verifier\.ts:1-(\d+)$/.exec(laserSplit[0]!);
      const laserDxfMatch = /^src\/verify\/laser-2d-verifier\.ts:(\d+)-999999$/.exec(laserSplit[1]!);
      expect(laserSvgMatch).not.toBeNull();
      expect(laserDxfMatch).not.toBeNull();
      expect(Number(laserDxfMatch![1])).toBe(Number(laserSvgMatch![1]) + 1);

      const squishBackSplit = resolveRangesMod.resolveShardMutatePatterns(leatherDir, [
        'src/unroll/squish-back.ts:1-@squishBackPoint',
        'src/unroll/squish-back.ts:@squishBackPoint-999999',
      ]);
      expect(squishBackSplit).toHaveLength(2);
      expect(squishBackSplit[1]).toMatch(/-999999$/);

      const squishSplit = resolveRangesMod.resolveShardMutatePatterns(leatherDir, [
        'src/unroll/squish-solver.ts:1-@computeTargetSigma',
        'src/unroll/squish-solver.ts:@computeTargetSigma-999999',
      ]);
      expect(squishSplit).toHaveLength(2);
      expect(squishSplit[1]).toMatch(/-999999$/);

      const mateSolverSplit = resolveRangesMod.resolveShardMutatePatterns(assemblyDir, [
        'src/mate-solver.ts:1-@solveSparseLDLT',
        'src/mate-solver.ts:@solveSparseLDLT-999999',
      ]);
      expect(mateSolverSplit).toHaveLength(2);
      expect(mateSolverSplit[1]).toMatch(/-999999$/);

      const gcodeSplit = resolveRangesMod.resolveShardMutatePatterns(camDir, [
        'src/posts/gcode-core.ts:1-@ActiveWp',
        'src/posts/gcode-core.ts:@ActiveWp-999999',
      ]);
      expect(gcodeSplit).toHaveLength(2);
      expect(gcodeSplit[1]).toMatch(/-999999$/);

      const backplotSplit = resolveRangesMod.resolveShardMutatePatterns(camDir, [
        'src/posts/backplot-verifier.ts:1-@ParsedMotion',
        'src/posts/backplot-verifier.ts:@ParsedMotion-999999',
      ]);
      expect(backplotSplit).toHaveLength(2);
      expect(backplotSplit[1]).toMatch(/-999999$/);

      const tridexelSplit = resolveRangesMod.resolveShardMutatePatterns(camDir, [
        'src/sim/tridexel-collision.ts:1-@buildPreviewMesh',
        'src/sim/tridexel-collision.ts:@buildPreviewMesh-999999',
      ]);
      expect(tridexelSplit).toHaveLength(2);
      expect(tridexelSplit[1]).toMatch(/-999999$/);

      const camSplit = resolveRangesMod.resolveShardMutatePatterns(camDir, [
        'src/toolpaths/milling-25d.ts:1-@pointInPolygonRayCast',
        'src/toolpaths/milling-25d.ts:@pointInPolygonRayCast-@measureInstantEngagementDeg',
        'src/toolpaths/milling-25d.ts:@measureInstantEngagementDeg-@generate2DAdaptiveToolpath',
        'src/toolpaths/milling-25d.ts:@generate2DAdaptiveToolpath-@DrillCycleOperationOptions',
        'src/toolpaths/milling-25d.ts:@DrillCycleOperationOptions-999999',
      ]);
      expect(camSplit).toHaveLength(5);
      expect(camSplit[4]).toMatch(/-999999$/);

      const turningSplit = resolveRangesMod.resolveShardMutatePatterns(camDir, [
        'src/turning/turning-2axis.ts:1-@buildTnrFinishContour',
        'src/turning/turning-2axis.ts:@buildTnrFinishContour-999999',
      ]);
      expect(turningSplit).toHaveLength(2);
      const turningAMatch = /^src\/turning\/turning-2axis\.ts:1-(\d+)$/.exec(turningSplit[0]!);
      const turningBMatch = /^src\/turning\/turning-2axis\.ts:(\d+)-999999$/.exec(turningSplit[1]!);
      expect(turningAMatch).not.toBeNull();
      expect(turningBMatch).not.toBeNull();
      expect(Number(turningBMatch![1])).toBe(Number(turningAMatch![1]) + 1);

      const millturnCySplit = resolveRangesMod.resolveShardMutatePatterns(camDir, [
        'src/turning/millturn-cy.ts:1-@generateAxialBoltCircleOp',
        'src/turning/millturn-cy.ts:@generateAxialBoltCircleOp-999999',
      ]);
      expect(millturnCySplit).toEqual([
        'src/turning/millturn-cy.ts:1-320',
        'src/turning/millturn-cy.ts:321-999999',
      ]);

      const probingSplit = resolveRangesMod.resolveShardMutatePatterns(camDir, [
        'src/workholding/probing-and-pickup.ts:1-@emitBridgeportEdgeFinderDroSheet',
        'src/workholding/probing-and-pickup.ts:@emitBridgeportEdgeFinderDroSheet-999999',
      ]);
      expect(probingSplit).toEqual([
        'src/workholding/probing-and-pickup.ts:1-310',
        'src/workholding/probing-and-pickup.ts:311-999999',
      ]);

      // Synthetic fixtures proving unknown, duplicate, and bad-boundary anchors throw loudly
      const tmpPkg = makeTempDir('sjcad-resolve-ranges-');
      writeFileSync(
        path.join(tmpPkg, 'sample.ts'),
        [
          'export function alpha(): number {',
          '  return 1;',
          '}',
          '',
          '/** Attached docblock for beta. */',
          'export function beta(): number {',
          '  return 2;',
          '}',
          '',
          'class Box {',
          '  #first(): void {',
          '    return;',
          '  }',
          '',
          '  #second(): void {',
          '    return;',
          '  }',
          '}',
          '',
          'function dup(): void {',
          '  return;',
          '}',
          '',
          'function dup(): void {',
          '  return;',
          '}',
          'function noBlankBefore(): void {',
          '  return;',
          '}',
          '',
        ].join('\n'),
        'utf8',
      );

      expect(resolveRangesMod.resolveShardMutatePattern(tmpPkg, 'sample.ts:1-@beta')).toBe('sample.ts:1-4');
      expect(resolveRangesMod.resolveShardMutatePattern(tmpPkg, 'sample.ts:@beta-@#second')).toBe('sample.ts:5-14');
      expect(resolveRangesMod.resolveShardMutatePattern(tmpPkg, 'sample.ts:@#second-999999')).toBe('sample.ts:15-999999');

      expect(() => resolveRangesMod.resolveShardMutatePattern(tmpPkg, 'sample.ts:1-@doesNotExist')).toThrow(
        /Unknown mutation-range anchor/,
      );
      expect(() => resolveRangesMod.resolveShardMutatePattern(tmpPkg, 'sample.ts:1-@dup')).toThrow(
        /Ambiguous mutation-range anchor/,
      );
      expect(() => resolveRangesMod.resolveShardMutatePattern(tmpPkg, 'sample.ts:1-@noBlankBefore')).toThrow(
        /Expected blank line/,
      );
    });

    it('merges multi-shard reports into MutationSummaryReportV1, permits disjoint same-file line-range shards, and rejects overlapping mutant keys, runtimeError > 0, or floor breach', () => {
      const passing = runMutationMod.summarizeMutationReports(
        [
          {
            shardId: 'kernel-solver-dogleg-a',
            report: makeStrykerReport({
              'src/sketch/solver/dogleg-solver.ts': ['Killed', 'Killed', 'Timeout', 'Survived'],
            }),
          },
          {
            shardId: 'kernel-document-a',
            report: makeStrykerReport({
              'src/document/document-session.ts': ['Killed', 'Killed', 'Survived', 'CompileError'],
            }),
          },
          {
            shardId: 'horology-pure',
            report: makeStrykerReport({
              'src/iso-286.ts': ['Killed', 'Killed', 'Killed', 'Survived'],
            }),
          },
        ],
        { commit: 'abc1234', commitFullSha: 'a'.repeat(40), hostClass: 'ci' },
      );

      expect(passing.schemaVersion).toBe('1.0.0');
      expect(passing.allThresholdsPassed).toBe(true);
      expect(passing.totalRuntimeErrors).toBe(0);
      // kernel: 5 detected (4 Killed + 1 Timeout) / 7 valid (5 detected + 2 Survived) = 71.43%
      expect(passing.kernelScore).toBe(71.43);
      expect(passing.packages['@sjcad/kernel']?.passedThreshold).toBe(true);
      expect(passing.packages['@sjcad/horology']?.mutationScore).toBe(75);

      // Disjoint same-file line-range shards for src/document/document-session.ts MUST pass & sum accurately
      const disjointSameFile = runMutationMod.summarizeMutationReports(
        [
          {
            shardId: 'kernel-document-a',
            report: makeStrykerReport({
              'src/document/document-session.ts': [
                {
                  id: '1',
                  status: 'Killed',
                  mutatorName: 'ArithmeticOperator',
                  replacement: '-',
                  location: { start: { line: 120, column: 10 }, end: { line: 120, column: 15 } },
                },
                {
                  id: '2',
                  status: 'Timeout',
                  mutatorName: 'ConditionalExpression',
                  replacement: 'true',
                  location: { start: { line: 450, column: 8 }, end: { line: 450, column: 24 } },
                },
                {
                  id: '3',
                  status: 'Survived',
                  mutatorName: 'BooleanLiteral',
                  replacement: 'false',
                  location: { start: { line: 1990, column: 12 }, end: { line: 1990, column: 16 } },
                },
              ],
            }),
          },
          {
            shardId: 'kernel-document-b',
            report: makeStrykerReport({
              'src/document/document-session.ts': [
                {
                  id: '1',
                  status: 'Killed',
                  mutatorName: 'ArithmeticOperator',
                  replacement: '-',
                  location: { start: { line: 2010, column: 10 }, end: { line: 2010, column: 15 } },
                },
                {
                  id: '2',
                  status: 'Killed',
                  mutatorName: 'EqualityOperator',
                  replacement: '!==',
                  location: { start: { line: 2500, column: 14 }, end: { line: 2500, column: 17 } },
                },
              ],
            }),
          },
        ],
        { commit: 'abc1234', commitFullSha: 'a'.repeat(40), hostClass: 'ci' },
      );
      expect(disjointSameFile.allThresholdsPassed).toBe(true);
      expect(disjointSameFile.failures).toEqual([]);
      // 4 detected (3 Killed + 1 Timeout) / 5 valid = 80%
      expect(disjointSameFile.kernelScore).toBe(80);
      expect(disjointSameFile.packages['@sjcad/kernel']?.totalMutants).toBe(5);
      expect(disjointSameFile.packages['@sjcad/kernel']?.passedThreshold).toBe(true);

      // Overlapping/duplicate mutant location key across two shards on the same file MUST FAIL
      // even when Stryker assigns different per-shard sequential IDs ('1' vs '99')
      const overlapDir = makeTempDir('sjcad-mut-overlap-');
      const shardADir = path.join(overlapDir, 'mutation-report-kernel-document-a');
      const shardBDir = path.join(overlapDir, 'mutation-report-kernel-document-b');
      mkdirSync(shardADir, { recursive: true });
      mkdirSync(shardBDir, { recursive: true });
      const reportA = makeStrykerReport({
        'src/document/document-session.ts': [
          {
            id: '1',
            status: 'Killed',
            mutatorName: 'ArithmeticOperator',
            replacement: '-',
            location: { start: { line: 1995, column: 10 }, end: { line: 1995, column: 15 } },
          },
          {
            id: '2',
            status: 'Killed',
            mutatorName: 'BooleanLiteral',
            replacement: 'false',
            location: { start: { line: 2005, column: 6 }, end: { line: 2005, column: 10 } },
          },
        ],
      });
      const reportB = makeStrykerReport({
        'src/document/document-session.ts': [
          {
            id: '99',
            status: 'Killed',
            mutatorName: 'BooleanLiteral',
            replacement: 'false',
            location: { start: { line: 2005, column: 6 }, end: { line: 2005, column: 10 } },
          },
          {
            id: '100',
            status: 'Killed',
            mutatorName: 'EqualityOperator',
            replacement: '!==',
            location: { start: { line: 2100, column: 12 }, end: { line: 2100, column: 15 } },
          },
        ],
      });

      const overlapInMemory = runMutationMod.summarizeMutationReports(
        [
          { shardId: 'kernel-document-a', report: reportA },
          { shardId: 'kernel-document-b', report: reportB },
        ],
        { commit: 'abc1234', commitFullSha: 'a'.repeat(40), hostClass: 'ci' },
      );
      expect(overlapInMemory.allThresholdsPassed).toBe(false);
      expect(overlapInMemory.packages['@sjcad/kernel']?.passedThreshold).toBe(false);
      expect(
        overlapInMemory.failures.some(
          (f) => f.includes('duplicate/overlapping mutant') && f.includes('src/document/document-session.ts:2005:6-2005:10'),
        ),
      ).toBe(true);

      writeFileSync(path.join(shardADir, 'mutation.json'), JSON.stringify(reportA), 'utf8');
      writeFileSync(path.join(shardBDir, 'mutation.json'), JSON.stringify(reportB), 'utf8');
      const overlapOutPath = path.join(overlapDir, 'summary.json');
      const overlapCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${overlapDir}`,
          `--out=${overlapOutPath}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(overlapCli.status).toBe(1);
      const overlapEmitted = JSON.parse(readFileSync(overlapOutPath, 'utf8')) as {
        allThresholdsPassed: boolean;
        failures: string[];
      };
      expect(overlapEmitted.allThresholdsPassed).toBe(false);
      expect(overlapEmitted.failures.some((f) => f.includes('duplicate/overlapping mutant'))).toBe(true);

      // RuntimeError > 0 MUST fail even with high mutation score!
      const dir = makeTempDir('sjcad-mut-err-');
      const shardDir = path.join(dir, 'mutation-report-horology-pure');
      mkdirSync(shardDir, { recursive: true });
      writeFileSync(
        path.join(shardDir, 'mutation.json'),
        JSON.stringify(
          makeStrykerReport({
            'src/iso-286.ts': ['Killed', 'Killed', 'Killed', 'Killed', 'RuntimeError'],
          }),
        ),
        'utf8',
      );
      const outPath = path.join(dir, 'summary.json');
      const cli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${dir}`,
          `--out=${outPath}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(cli.status).toBe(1);
      const emitted = JSON.parse(readFileSync(outPath, 'utf8')) as {
        allThresholdsPassed: boolean;
        totalRuntimeErrors: number;
        failures: string[];
      };
      expect(emitted.allThresholdsPassed).toBe(false);
      expect(emitted.totalRuntimeErrors).toBe(1);
      expect(emitted.failures.some((f) => f.includes('runtimeError=1'))).toBe(true);

      // Kernel combined score below 60% MUST fail (both unit & CLI exit code 1)
      const lowKernel = runMutationMod.summarizeMutationReports(
        [
          {
            shardId: 'kernel-solver-dogleg-a',
            report: makeStrykerReport({
              'src/sketch/solver/dogleg-solver.ts': ['Killed', 'Survived', 'Survived'],
            }),
          },
          {
            shardId: 'kernel-document-a',
            report: makeStrykerReport({
              'src/document/document-session.ts': ['Killed', 'Survived'],
            }),
          },
        ],
        { commit: 'abc1234', commitFullSha: 'a'.repeat(40), hostClass: 'ci' },
      );
      expect(lowKernel.kernelScore).toBe(40);
      expect(lowKernel.allThresholdsPassed).toBe(false);
      expect(lowKernel.packages['@sjcad/kernel']?.passedThreshold).toBe(false);

      // Verify upward ratchet boundary: 59% (above prior 58% floor, below locked 60% floor) fails CLI with exit code 1
      const lowKernelDir = makeTempDir('sjcad-mut-low-kernel-');
      const lowKernelShardDir = path.join(lowKernelDir, 'mutation-report-kernel-solver-dogleg-a');
      mkdirSync(lowKernelShardDir, { recursive: true });
      writeFileSync(
        path.join(lowKernelShardDir, 'mutation.json'),
        JSON.stringify(
          makeStrykerReport({
            'src/sketch/solver/dogleg-solver.ts': [
              ...Array.from({ length: 59 }, () => 'Killed' as const),
              ...Array.from({ length: 41 }, () => 'Survived' as const),
            ],
          }),
        ),
        'utf8',
      );
      const lowKernelCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${lowKernelDir}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(lowKernelCli.status).toBe(1);
      expect(lowKernelCli.stderr).toContain('thresholds.break 60.00%');

      // Verify upward ratchet boundaries: @sjcad/cam 50% (< 51%, Wave 35 ADR 047), @sjcad/interchange 49% (< 50%, Wave 23 ADR 035), @sjcad/horology 69% (< 70%, Wave 34 ADR 046), @sjcad/leather 47% (< 48%, Wave 33 ADR 045), and @sjcad/assembly 66% (< 67%, Wave 32 ADR 044) fail CLI with exit code 1
      const lowCamDir = makeTempDir('sjcad-mut-low-cam-');
      const lowCamShardDir = path.join(lowCamDir, 'mutation-report-cam-turning-core-a');
      mkdirSync(lowCamShardDir, { recursive: true });
      writeFileSync(
        path.join(lowCamShardDir, 'mutation.json'),
        JSON.stringify(
          makeStrykerReport({
            'src/turning/turning-2axis.ts': [
              ...Array.from({ length: 50 }, () => 'Killed' as const),
              ...Array.from({ length: 50 }, () => 'Survived' as const),
            ],
          }),
        ),
        'utf8',
      );
      const lowCamCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${lowCamDir}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(lowCamCli.status).toBe(1);
      expect(lowCamCli.stderr).toContain('thresholds.break 51.00%');

      const lowInterchangeDir = makeTempDir('sjcad-mut-low-interchange-');
      const lowInterchangeShardDir = path.join(lowInterchangeDir, 'mutation-report-interchange-2d-svg');
      mkdirSync(lowInterchangeShardDir, { recursive: true });
      writeFileSync(
        path.join(lowInterchangeShardDir, 'mutation.json'),
        JSON.stringify(
          makeStrykerReport({
            'src/2d/svg-exporter.ts': [
              ...Array.from({ length: 49 }, () => 'Killed' as const),
              ...Array.from({ length: 51 }, () => 'Survived' as const),
            ],
          }),
        ),
        'utf8',
      );
      const lowInterchangeCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${lowInterchangeDir}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(lowInterchangeCli.status).toBe(1);
      expect(lowInterchangeCli.stderr).toContain('thresholds.break 50.00%');

      const lowHorologyDir = makeTempDir('sjcad-mut-low-horology-');
      const lowHorologyShardDir = path.join(lowHorologyDir, 'mutation-report-horology-pure');
      mkdirSync(lowHorologyShardDir, { recursive: true });
      writeFileSync(
        path.join(lowHorologyShardDir, 'mutation.json'),
        JSON.stringify(
          makeStrykerReport({
            'src/involute-gear.ts': [
              ...Array.from({ length: 69 }, () => 'Killed' as const),
              ...Array.from({ length: 31 }, () => 'Survived' as const),
            ],
          }),
        ),
        'utf8',
      );
      const lowHorologyCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${lowHorologyDir}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(lowHorologyCli.status).toBe(1);
      expect(lowHorologyCli.stderr).toContain('thresholds.break 70.00%');

      const lowLeatherDir = makeTempDir('sjcad-mut-low-leather-');
      const lowLeatherShardDir = path.join(lowLeatherDir, 'mutation-report-leather-patterns-stitch');
      mkdirSync(lowLeatherShardDir, { recursive: true });
      writeFileSync(
        path.join(lowLeatherShardDir, 'mutation.json'),
        JSON.stringify(
          makeStrykerReport({
            'src/stitch-line.ts': [
              ...Array.from({ length: 47 }, () => 'Killed' as const),
              ...Array.from({ length: 53 }, () => 'Survived' as const),
            ],
          }),
        ),
        'utf8',
      );
      const lowLeatherCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${lowLeatherDir}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(lowLeatherCli.status).toBe(1);
      expect(lowLeatherCli.stderr).toContain('thresholds.break 48.00%');

      const lowAssemblyDir = makeTempDir('sjcad-mut-low-assembly-');
      const lowAssemblyShardDir = path.join(lowAssemblyDir, 'mutation-report-assembly-schema-se3');
      mkdirSync(lowAssemblyShardDir, { recursive: true });
      writeFileSync(
        path.join(lowAssemblyShardDir, 'mutation.json'),
        JSON.stringify(
          makeStrykerReport({
            'src/se3.ts': [
              ...Array.from({ length: 66 }, () => 'Killed' as const),
              ...Array.from({ length: 34 }, () => 'Survived' as const),
            ],
          }),
        ),
        'utf8',
      );
      const lowAssemblyCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${lowAssemblyDir}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(lowAssemblyCli.status).toBe(1);
      expect(lowAssemblyCli.stderr).toContain('thresholds.break 67.00%');
    });

    it('ingests sibling shard-meta.json wall-time durations into deterministic key-sorted shardStats and slowest-shard Markdown while preserving backward compatibility when shard-meta.json is absent', () => {
      // Unit test: intentionally pass unsorted shards with non-zero durationSeconds
      const timedSummary = runMutationMod.summarizeMutationReports(
        [
          {
            shardId: 'assembly-schema-se3',
            durationSeconds: 185,
            report: makeStrykerReport({
              'src/se3.ts': ['Killed', 'Killed', 'Killed', 'Timeout', 'Survived'],
            }),
          },
          {
            shardId: 'assembly-mate-residuals',
            durationSeconds: 420,
            report: makeStrykerReport({
              'src/mate-residuals.ts': ['Killed', 'Killed', 'Killed', 'NoCoverage'],
            }),
          },
          {
            shardId: 'leather-patterns-stitch',
            durationSeconds: 612,
            report: makeStrykerReport({
              'src/stitch-line.ts': ['Killed', 'Killed', 'Killed', 'Survived', 'Survived'],
            }),
          },
        ],
        { commit: 'abc1234', commitFullSha: 'a'.repeat(40), hostClass: 'ci' },
      );

      expect(timedSummary.allThresholdsPassed).toBe(true);
      const asmMetrics = timedSummary.packages['@sjcad/assembly'];
      expect(asmMetrics).toBeDefined();
      expect(asmMetrics?.durationSeconds).toBe(605);
      expect(asmMetrics?.maxShardDurationSeconds).toBe(420);
      expect(asmMetrics?.slowestShardId).toBe('assembly-mate-residuals');
      expect(Object.keys(asmMetrics?.shardStats ?? {})).toEqual([
        'assembly-mate-residuals',
        'assembly-schema-se3',
      ]);
      expect(asmMetrics?.shardStats['assembly-mate-residuals']).toEqual({
        killed: 3,
        timeout: 0,
        survived: 0,
        noCoverage: 1,
        scored: 4,
        mutationScore: 75,
        durationSeconds: 420,
      });
      expect(asmMetrics?.shardStats['assembly-schema-se3']).toEqual({
        killed: 3,
        timeout: 1,
        survived: 1,
        noCoverage: 0,
        scored: 5,
        mutationScore: 80,
        durationSeconds: 185,
      });

      const timedMd = runMutationMod.renderMutationSummaryMarkdown(timedSummary);
      expect(timedMd).toContain('**Slowest Shard:** `leather-patterns-stitch` (`612s` / `10.20 min`)');
      expect(timedMd).toContain('`assembly-mate-residuals` (420s)');

      // CLI test with sibling shard-meta.json files (including graceful fallback on invalid sidecar)
      const timedDir = makeTempDir('sjcad-mut-shard-meta-');
      const se3Dir = path.join(timedDir, 'mutation-report-assembly-schema-se3');
      const resDir = path.join(timedDir, 'mutation-report-assembly-mate-residuals');
      const stitchDir = path.join(timedDir, 'mutation-report-leather-patterns-stitch');
      const invalidMetaDir = path.join(timedDir, 'mutation-report-horology-pure');
      mkdirSync(se3Dir, { recursive: true });
      mkdirSync(resDir, { recursive: true });
      mkdirSync(stitchDir, { recursive: true });
      mkdirSync(invalidMetaDir, { recursive: true });

      writeFileSync(
        path.join(se3Dir, 'mutation.json'),
        JSON.stringify(makeStrykerReport({ 'src/se3.ts': ['Killed', 'Killed', 'Killed', 'Timeout', 'Survived'] })),
        'utf8',
      );
      writeFileSync(
        path.join(se3Dir, 'shard-meta.json'),
        JSON.stringify({ shardId: 'assembly-schema-se3', durationSeconds: 185 }),
        'utf8',
      );

      writeFileSync(
        path.join(resDir, 'mutation.json'),
        JSON.stringify(makeStrykerReport({ 'src/mate-residuals.ts': ['Killed', 'Killed', 'Killed', 'NoCoverage'] })),
        'utf8',
      );
      writeFileSync(
        path.join(resDir, 'shard-meta.json'),
        JSON.stringify({ shardId: 'assembly-mate-residuals', durationSeconds: 420 }),
        'utf8',
      );

      writeFileSync(
        path.join(stitchDir, 'mutation.json'),
        JSON.stringify(makeStrykerReport({ 'src/stitch-line.ts': ['Killed', 'Killed', 'Killed', 'Survived', 'Survived'] })),
        'utf8',
      );
      writeFileSync(
        path.join(stitchDir, 'shard-meta.json'),
        JSON.stringify({ shardId: 'leather-patterns-stitch', durationSeconds: 612 }),
        'utf8',
      );

      writeFileSync(
        path.join(invalidMetaDir, 'mutation.json'),
        JSON.stringify(makeStrykerReport({ 'src/iso-286.ts': ['Killed', 'Killed', 'Killed', 'Survived'] })),
        'utf8',
      );
      writeFileSync(
        path.join(invalidMetaDir, 'shard-meta.json'),
        JSON.stringify({ shardId: 'horology-pure', durationSeconds: -5 }),
        'utf8',
      );

      const discoveredTimed = runMutationMod.discoverReportInputs(timedDir);
      const discoveredByShard = new Map(discoveredTimed.map((item) => [item.shardId, item.durationSeconds]));
      expect(discoveredByShard.get('assembly-schema-se3')).toBe(185);
      expect(discoveredByShard.get('assembly-mate-residuals')).toBe(420);
      expect(discoveredByShard.get('leather-patterns-stitch')).toBe(612);
      expect(discoveredByShard.get('horology-pure')).toBeUndefined();

      const timedOutJson = path.join(timedDir, 'summary.json');
      const timedOutMd = path.join(timedDir, 'summary.md');
      const timedCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${timedDir}`,
          `--out=${timedOutJson}`,
          `--markdown-out=${timedOutMd}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(timedCli.status).toBe(0);
      const emittedTimed = JSON.parse(readFileSync(timedOutJson, 'utf8')) as MutationSummaryReport;
      expect(emittedTimed.allThresholdsPassed).toBe(true);
      expect(emittedTimed.packages['@sjcad/assembly']?.durationSeconds).toBe(605);
      expect(emittedTimed.packages['@sjcad/assembly']?.maxShardDurationSeconds).toBe(420);
      expect(emittedTimed.packages['@sjcad/assembly']?.slowestShardId).toBe('assembly-mate-residuals');
      expect(Object.keys(emittedTimed.packages['@sjcad/assembly']?.shardStats ?? {})).toEqual([
        'assembly-mate-residuals',
        'assembly-schema-se3',
      ]);
      expect(emittedTimed.packages['@sjcad/leather']?.durationSeconds).toBe(612);
      expect(emittedTimed.packages['@sjcad/horology']?.durationSeconds).toBe(0);
      expect(emittedTimed.packages['@sjcad/horology']?.slowestShardId).toBeNull();
      const emittedMdText = readFileSync(timedOutMd, 'utf8');
      expect(emittedMdText).toContain('**Slowest Shard:** `leather-patterns-stitch` (`612s` / `10.20 min`)');
      expect(emittedMdText).toContain('`assembly-mate-residuals` (420s)');

      // Backward compatibility test: shard-meta.json completely absent
      const legacyDir = makeTempDir('sjcad-mut-legacy-nometa-');
      const legacyShardDir = path.join(legacyDir, 'mutation-report-assembly-schema-se3');
      mkdirSync(legacyShardDir, { recursive: true });
      writeFileSync(
        path.join(legacyShardDir, 'mutation.json'),
        JSON.stringify(makeStrykerReport({ 'src/se3.ts': ['Killed', 'Killed', 'Killed', 'Survived'] })),
        'utf8',
      );
      const discoveredLegacy = runMutationMod.discoverReportInputs(legacyDir);
      expect(discoveredLegacy).toHaveLength(1);
      expect(discoveredLegacy[0]?.durationSeconds).toBeUndefined();

      const legacyOutJson = path.join(legacyDir, 'summary.json');
      const legacyOutMd = path.join(legacyDir, 'summary.md');
      const legacyCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${legacyDir}`,
          `--out=${legacyOutJson}`,
          `--markdown-out=${legacyOutMd}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(legacyCli.status).toBe(0);
      const emittedLegacy = JSON.parse(readFileSync(legacyOutJson, 'utf8')) as MutationSummaryReport;
      expect(emittedLegacy.packages['@sjcad/assembly']?.durationSeconds).toBe(0);
      expect(emittedLegacy.packages['@sjcad/assembly']?.maxShardDurationSeconds).toBe(0);
      expect(emittedLegacy.packages['@sjcad/assembly']?.slowestShardId).toBeNull();
      expect(emittedLegacy.packages['@sjcad/assembly']?.shardStats['assembly-schema-se3']).toEqual({
        killed: 3,
        timeout: 0,
        survived: 1,
        noCoverage: 0,
        scored: 4,
        mutationScore: 75,
        durationSeconds: 0,
      });
      const legacyMdText = readFileSync(legacyOutMd, 'utf8');
      expect(legacyMdText).not.toContain('**Slowest Shard:**');
      expect(legacyMdText).toContain('| 0 | — |');
    });

    it('enforces two-layer completeness guard (Layer A exact canonical shards + duplicate rejection; Layer B exact stryker.config.json::mutate files) with zero false positives on single-shard dispatch and desktop runs', () => {
      const mutationYml = readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'mutation.yml'), 'utf8');
      const parsedShards = parseMutationWorkflowShards(mutationYml);
      expect(parsedShards).toHaveLength(127);

      /**
       * Build a complete synthetic 127-shard report map covering all 139 configured stryker.config.json
       * files with non-overlapping line-numbered mutants so Layer A and Layer B both pass when intact.
       */
      function buildComplete127ShardInputs(): { shardId: string; report: ReturnType<typeof makeStrykerReport> }[] {
        const inputs: { shardId: string; report: ReturnType<typeof makeStrykerReport> }[] = [];
        let uniqueLine = 10;
        for (const shard of parsedShards) {
          const pkgDir = path.join(REPO_ROOT, 'packages', shard.pkg);
          const strykerCfg = JSON.parse(readFileSync(path.join(pkgDir, 'stryker.config.json'), 'utf8')) as {
            mutate: string[];
          };
          const rawPatterns =
            !shard.multiShard && shard.mutate.trim().length === 0
              ? strykerCfg.mutate
              : shard.mutate
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
          const resolved = resolveRangesMod.resolveShardMutatePatterns(pkgDir, rawPatterns);
          const fileMutants: Record<string, SyntheticMutant[]> = {};
          for (const pat of resolved) {
            const stripped = pat.replace(/:\d+-\d+$/, '');
            const matchedFiles = expandRepoGlobs(pkgDir, [stripped]);
            for (const f of matchedFiles) {
              uniqueLine += 1;
              fileMutants[f] = [
                {
                  id: `${shard.shard}:${f}:1`,
                  status: 'Killed',
                  mutatorName: 'ArithmeticOperator',
                  replacement: '-',
                  location: { start: { line: uniqueLine, column: 1 }, end: { line: uniqueLine, column: 2 } },
                },
                {
                  id: `${shard.shard}:${f}:2`,
                  status: 'Killed',
                  mutatorName: 'BooleanLiteral',
                  replacement: 'false',
                  location: { start: { line: uniqueLine, column: 3 }, end: { line: uniqueLine, column: 4 } },
                },
              ];
            }
          }
          inputs.push({ shardId: shard.shard, report: makeStrykerReport(fileMutants) });
        }
        return inputs;
      }

      function writeShardDir(
        dir: string,
        inputs: readonly { shardId: string; report: ReturnType<typeof makeStrykerReport> }[],
      ): void {
        for (const item of inputs) {
          const shardDir = path.join(dir, `mutation-report-${item.shardId}`);
          mkdirSync(shardDir, { recursive: true });
          writeFileSync(path.join(shardDir, 'mutation.json'), JSON.stringify(item.report), 'utf8');
        }
      }

      const fullInputs = buildComplete127ShardInputs();
      expect(fullInputs).toHaveLength(127);

      // Baseline positive control: complete 127/127 shards + 139/139 files passes unit & CLI with --require-all-packages --require-all-shards
      const completeUnit = runMutationMod.summarizeMutationReports(fullInputs, {
        commit: 'abc1234',
        commitFullSha: 'a'.repeat(40),
        hostClass: 'ci',
        requireAllPackages: true,
        requireAllShards: true,
      });
      expect(completeUnit.allThresholdsPassed).toBe(true);
      expect(completeUnit.failures).toEqual([]);

      // Positive control (Wave 16 Stage Close): pure TypeScript type-only files (`0` runtime JS ->
      // `0` mutants emitted by real StrykerJS) omitted from `report.files` pass Layer B cleanly.
      const withoutTypeOnlyInputs = fullInputs.map((entry) => {
        if (entry.shardId !== 'kernel-solver-la' && entry.shardId !== 'leather-nest-geom-nfp') {
          return entry;
        }
        const prunedFiles = Object.fromEntries(
          Object.entries(entry.report.files).filter(
            ([rel]) => rel !== 'src/sketch/solver/sketch-solver.ts' && rel !== 'src/nesting/nesting-schema.ts',
          ),
        );
        return {
          shardId: entry.shardId,
          report: { ...entry.report, files: prunedFiles },
        };
      });
      const withoutTypeOnlyUnit = runMutationMod.summarizeMutationReports(withoutTypeOnlyInputs, {
        commit: 'abc1234',
        commitFullSha: 'a'.repeat(40),
        hostClass: 'ci',
        requireAllPackages: true,
        requireAllShards: true,
      });
      expect(withoutTypeOnlyUnit.allThresholdsPassed).toBe(true);
      expect(withoutTypeOnlyUnit.failures).toEqual([]);

      const completeDir = makeTempDir('sjcad-mut-complete-95-');
      writeShardDir(completeDir, fullInputs);
      const completeOut = path.join(completeDir, 'summary.json');
      const completeCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${completeDir}`,
          `--out=${completeOut}`,
          '--host-class=ci',
          '--require-all-packages',
          '--require-all-shards',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(completeCli.status).toBe(0);

      // Negative control #1 (A12 §3.3): dropping 1 full-file shard (`kernel-solver-la`) fails unit & CLI exit 1
      const missingFullShardInputs = fullInputs.filter((x) => x.shardId !== 'kernel-solver-la');
      const missingFullUnit = runMutationMod.summarizeMutationReports(missingFullShardInputs, {
        commit: 'abc1234',
        commitFullSha: 'a'.repeat(40),
        hostClass: 'ci',
        requireAllPackages: true,
        requireAllShards: true,
      });
      expect(missingFullUnit.allThresholdsPassed).toBe(false);
      expect(missingFullUnit.packages['@sjcad/kernel']?.passedThreshold).toBe(false);
      expect(
        missingFullUnit.failures.some(
          (f) => f.includes('@sjcad/kernel') && f.includes('missing 1 required shard(s): kernel-solver-la'),
        ),
      ).toBe(true);

      const missingFullDir = makeTempDir('sjcad-mut-miss-shard-');
      writeShardDir(missingFullDir, missingFullShardInputs);
      const missingFullCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${missingFullDir}`,
          '--host-class=ci',
          '--require-all-packages',
          '--require-all-shards',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(missingFullCli.status).toBe(1);
      expect(missingFullCli.stderr).toContain('kernel-solver-la');

      // Negative control #2 (A12 §3.3): dropping 1 line-range shard (`cam-milling-25d-b1` while keeping a/b2/c/d!)
      // MUST fail unit & CLI exit 1 even though `src/toolpaths/milling-25d.ts` IS present in report.files!
      const missingHalfInputs = fullInputs.filter((x) => x.shardId !== 'cam-milling-25d-b1');
      const missingHalfUnit = runMutationMod.summarizeMutationReports(missingHalfInputs, {
        commit: 'abc1234',
        commitFullSha: 'a'.repeat(40),
        hostClass: 'ci',
        requireAllPackages: true,
        requireAllShards: true,
      });
      expect(missingHalfUnit.allThresholdsPassed).toBe(false);
      expect(missingHalfUnit.packages['@sjcad/cam']?.passedThreshold).toBe(false);
      expect(
        missingHalfUnit.failures.some(
          (f) => f.includes('@sjcad/cam') && f.includes('missing 1 required shard(s): cam-milling-25d-b1'),
        ),
      ).toBe(true);

      const missingHalfDir = makeTempDir('sjcad-mut-miss-half-');
      writeShardDir(missingHalfDir, missingHalfInputs);
      const missingHalfCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${missingHalfDir}`,
          '--host-class=ci',
          '--require-all-packages',
          '--require-all-shards',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(missingHalfCli.status).toBe(1);
      expect(missingHalfCli.stderr).toContain('cam-milling-25d-b1');

      // Negative control #2b (Wave 20 Track A): dropping the newly split `interchange-2d-drawing-multisheet` shard
      // MUST fail both Layer A (missing required shard) and Layer B (missing `src/2d/technical-drawing-multisheet.ts`) with CLI exit 1.
      const missingMultisheetInputs = fullInputs.filter((x) => x.shardId !== 'interchange-2d-drawing-multisheet');
      const missingMultisheetUnit = runMutationMod.summarizeMutationReports(missingMultisheetInputs, {
        commit: 'abc1234',
        commitFullSha: 'a'.repeat(40),
        hostClass: 'ci',
        requireAllPackages: true,
        requireAllShards: true,
      });
      expect(missingMultisheetUnit.allThresholdsPassed).toBe(false);
      expect(missingMultisheetUnit.packages['@sjcad/interchange']?.passedThreshold).toBe(false);
      expect(
        missingMultisheetUnit.failures.some(
          (f) =>
            f.includes('@sjcad/interchange') &&
            f.includes('missing 1 required shard(s): interchange-2d-drawing-multisheet'),
        ),
      ).toBe(true);
      expect(
        missingMultisheetUnit.failures.some(
          (f) =>
            f.includes('@sjcad/interchange') &&
            f.includes('src/2d/technical-drawing-multisheet.ts'),
        ),
      ).toBe(true);

      const missingMultisheetDir = makeTempDir('sjcad-mut-miss-multisheet-');
      writeShardDir(missingMultisheetDir, missingMultisheetInputs);
      const missingMultisheetCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${missingMultisheetDir}`,
          '--host-class=ci',
          '--require-all-packages',
          '--require-all-shards',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(missingMultisheetCli.status).toBe(1);
      expect(missingMultisheetCli.stderr).toContain('interchange-2d-drawing-multisheet');
      expect(missingMultisheetCli.stderr).toContain('src/2d/technical-drawing-multisheet.ts');

      // Duplicate shard ID rejection (Layer A)
      const duplicateShardUnit = runMutationMod.summarizeMutationReports(
        [
          {
            shardId: 'horology-pure',
            report: makeStrykerReport({ 'src/iso-286.ts': ['Killed', 'Killed'] }),
          },
          {
            shardId: 'horology-pure',
            report: makeStrykerReport({ 'src/tolerance-stack.ts': ['Killed', 'Killed'] }),
          },
        ],
        { commit: 'abc1234', commitFullSha: 'a'.repeat(40), hostClass: 'ci' },
      );
      expect(duplicateShardUnit.allThresholdsPassed).toBe(false);
      expect(
        duplicateShardUnit.failures.some(
          (f) => f.includes('@sjcad/horology') && f.includes('duplicate shard report(s): horology-pure'),
        ),
      ).toBe(true);

      // Negative control #3 (A12 §3.3): omitting 1 `stryker.config.json` mutated file from a full-package report fails unit & CLI exit 1
      const horologyAbsDir = path.join(REPO_ROOT, 'packages', 'horology');
      const horologyCfg = JSON.parse(readFileSync(path.join(horologyAbsDir, 'stryker.config.json'), 'utf8')) as {
        mutate: string[];
      };
      const horologyExpectedFiles = runMutationMod.expandPackageMutateGlobs(horologyAbsDir, horologyCfg.mutate);
      expect(horologyExpectedFiles).toHaveLength(11);

      const omittedFile = horologyExpectedFiles[0]!;
      const partialHorologyFiles: Record<string, string[]> = {};
      for (const f of horologyExpectedFiles.slice(1)) {
        partialHorologyFiles[f] = ['Killed', 'Killed', 'Killed'];
      }
      const missingFileUnit = runMutationMod.summarizeMutationReports(
        [{ shardId: 'horology', report: makeStrykerReport(partialHorologyFiles) }],
        {
          commit: 'abc1234',
          commitFullSha: 'a'.repeat(40),
          hostClass: 'desktop',
          verifyMutatedFiles: true,
        },
      );
      expect(missingFileUnit.allThresholdsPassed).toBe(false);
      expect(missingFileUnit.packages['@sjcad/horology']?.passedThreshold).toBe(false);
      expect(
        missingFileUnit.failures.some(
          (f) => f.includes('@sjcad/horology') && f.includes('missing 1 mutated file(s)') && f.includes(omittedFile),
        ),
      ).toBe(true);

      const missingFileDir = makeTempDir('sjcad-mut-miss-file-');
      writeFileSync(
        path.join(missingFileDir, 'mutation-report-horology.json'),
        JSON.stringify(makeStrykerReport(partialHorologyFiles)),
        'utf8',
      );
      const missingFileCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${missingFileDir}`,
          '--host-class=desktop',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(missingFileCli.status).toBe(1);
      expect(missingFileCli.stderr).toContain(omittedFile);

      // Positive control #4 (A12 §3.3): single-shard workflow_dispatch AND complete full-package desktop run BOTH exit 0 (zero false positives)
      const singleShardDir = makeTempDir('sjcad-mut-single-shard-');
      const singleShardInput = fullInputs.find((x) => x.shardId === 'kernel-solver-la')!;
      writeShardDir(singleShardDir, [singleShardInput]);
      const singleShardCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${singleShardDir}`,
          '--host-class=ci',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(singleShardCli.status).toBe(0);

      const allHorologyFiles: Record<string, string[]> = {};
      for (const f of horologyExpectedFiles) {
        allHorologyFiles[f] = ['Killed', 'Killed', 'Killed'];
      }
      const desktopHorologyUnit = runMutationMod.summarizeMutationReports(
        [{ shardId: 'horology', report: makeStrykerReport(allHorologyFiles) }],
        { commit: 'abc1234', commitFullSha: 'a'.repeat(40), hostClass: 'desktop' },
      );
      expect(desktopHorologyUnit.allThresholdsPassed).toBe(true);
      expect(desktopHorologyUnit.failures).toEqual([]);

      const desktopHorologyDir = makeTempDir('sjcad-mut-desktop-horology-');
      writeFileSync(
        path.join(desktopHorologyDir, 'mutation-report-horology.json'),
        JSON.stringify(makeStrykerReport(allHorologyFiles)),
        'utf8',
      );
      const desktopHorologyCli = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'run-mutation-summary.mjs'),
          `--in-dir=${desktopHorologyDir}`,
          '--host-class=desktop',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
      expect(desktopHorologyCli.status).toBe(0);
    });
  });

  describe('Q-05: HandsOnSummaryV1 schema & honest headless BLOCKED exit 0', () => {
    it('preserves immutable PIXEL_THRESHOLD=0.15 and MAX_DIFF_PIXEL_RATIO=0.005 and emits honest BLOCKED JSON with exit 0 when no display is present', () => {
      const harnessPath = path.join(REPO_ROOT, 'packages', 'app', 'handson', 'harness.ts');
      const harnessSrc = readFileSync(harnessPath, 'utf8');
      expect(harnessSrc).toContain('export const PIXEL_THRESHOLD = 0.15;');
      expect(harnessSrc).toContain('export const MAX_DIFF_PIXEL_RATIO = 0.005;');

      const dir = makeTempDir('sjcad-handson-blocked-');
      const jsonOut = path.join(dir, 'blocked-summary.json');
      const reportOut = path.join(dir, 'blocked-report.md');

      const headlessEnv = { ...process.env };
      delete headlessEnv['DISPLAY'];
      delete headlessEnv['WAYLAND_DISPLAY'];

      const res = spawnSync(
        process.execPath,
        [harnessPath, `--json-out=${jsonOut}`, `--report-out=${reportOut}`],
        {
          cwd: REPO_ROOT,
          env: headlessEnv,
          encoding: 'utf8',
        },
      );

      expect(res.status).toBe(0);
      expect(existsSync(jsonOut)).toBe(true);
      const summary = JSON.parse(readFileSync(jsonOut, 'utf8')) as {
        schemaVersion: string;
        commit: string;
        hostClass: string;
        status: string;
        reason?: string;
        mode: string;
        threshold: number;
        maxDiffPixelRatio: number;
        scriptsDiscovered: number;
        scriptsExecuted: number;
        zeroHookGuardPassed: boolean;
        zeroHookViolations: number;
        totalSteps: number;
        passCount: number;
        provedFailCount: number;
        newCount: number;
        failCount: number;
        consoleErrorCount: number;
        pageErrorCount: number;
        webglErrorCount: number;
        maxObservedDiffRatio: number;
        runs: unknown[];
      };

      expect(summary.schemaVersion).toBe('1.0.0');
      expect(summary.commit.length).toBeGreaterThan(0);
      expect(summary.hostClass).toBe('ci');
      expect(summary.status).toBe('BLOCKED');
      expect(summary.reason).toContain('no desktop display');
      expect(summary.mode).toBe('blocked');
      expect(summary.threshold).toBe(0.15);
      expect(summary.maxDiffPixelRatio).toBe(0.005);
      expect(summary.scriptsDiscovered).toBeGreaterThanOrEqual(14);
      expect(summary.scriptsExecuted).toBe(0);
      expect(summary.zeroHookGuardPassed).toBe(true);
      expect(summary.zeroHookViolations).toBe(0);
      expect(summary.totalSteps).toBe(0);
      expect(summary.passCount).toBe(0);
      expect(summary.failCount).toBe(0);
      expect(summary.consoleErrorCount).toBe(0);
      expect(summary.pageErrorCount).toBe(0);
      expect(summary.webglErrorCount).toBe(0);
      expect(summary.maxObservedDiffRatio).toBe(0);
      expect(summary.runs).toEqual([]);
    });
  });
});
