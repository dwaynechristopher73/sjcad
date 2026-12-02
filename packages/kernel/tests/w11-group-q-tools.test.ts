import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

interface RunMutationSummaryModule {
  readonly MUTATION_PACKAGES: readonly {
    readonly id: string;
    readonly packageName: string;
    readonly dir: string;
    readonly phase: 'phase-1' | 'phase-2a';
    readonly shards: readonly string[];
  }[];
  summarizeMutationReports(
    inputs: readonly { readonly shardId: string; readonly packageId?: string; readonly report: unknown; readonly durationSeconds?: number }[],
    options?: {
      readonly commit?: string;
      readonly commitFullSha?: string;
      readonly hostClass?: 'desktop' | 'ci';
      readonly requireAllPackages?: boolean;
      readonly thresholdOverrides?: Readonly<Record<string, number>>;
    },
  ): {
    readonly schemaVersion: '1.0.0';
    readonly commit: string;
    readonly commitFullSha: string;
    readonly hostClass: 'desktop' | 'ci';
    readonly packages: Readonly<
      Record<
        string,
        {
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
        }
      >
    >;
    readonly kernelScore: number;
    readonly combinedScore: number;
    readonly totalMutants: number;
    readonly totalRuntimeErrors: number;
    readonly allThresholdsPassed: boolean;
    readonly failures: readonly string[];
  };
}

interface WaveWorktreesModule {
  hasAsciiControlChar(value: string): boolean;
  validateGitRef(ref: string, label?: string): string;
}

interface RunLintModule {
  readonly LINT_GROUPS: readonly { readonly id: string; readonly args: readonly string[] }[];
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

function makeStrykerReport(fileMutants: Readonly<Record<string, readonly string[]>>) {
  const files: Record<string, { mutants: { id: string; status: string }[] }> = {};
  for (const [fileName, statuses] of Object.entries(fileMutants)) {
    files[fileName] = {
      mutants: statuses.map((status, idx) => ({ id: `${fileName}:${String(idx)}`, status })),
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

describe('Wave 11 Group Q tooling invariants (Q-01, Q-02, Q-04, Q-05)', () => {
  let runCoverageMod: RunCoverageModule;
  let runMutationMod: RunMutationSummaryModule;
  let waveWorktreesMod: WaveWorktreesModule;
  let runLintMod: RunLintModule;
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
      expect(runLintMod.LINT_GROUPS).toHaveLength(4);
      for (const group of runLintMod.LINT_GROUPS) {
        expect(group.args).toContain('--max-warnings=0');
      }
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

  describe('Q-01: Phase 2A StrykerJS configs, 19-shard matrix & run-mutation-summary.mjs', () => {
    it('configures all 5 Phase 2A packages with 79 existing pure-TS modules and 19-shard mutation.yml excluded from PR verify', () => {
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
      expect(totalPureModules).toBe(79);

      const mutationYml = readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'mutation.yml'), 'utf8');
      const expectedShards = [
        'kernel-solver-topo',
        'kernel-document',
        'kernel-document-schema',
        'interchange-2d',
        'interchange-3d',
        'interchange-verify-2d',
        'interchange-verify-3d-comp',
        'leather-patterns',
        'leather-unroll-nest',
        'leather-unroll',
        'leather-knowledge-core',
        'leather-stitching-catalog',
        'leather-stitching-engines',
        'horology-pure',
        'assembly-pure',
        'cam-pure',
        'cam-zmap',
        'cam-milling-25d',
        'cam-verify',
      ];
      expect(expectedShards).toHaveLength(19);
      for (const shard of expectedShards) {
        expect(mutationYml).toContain(`shard: ${shard}`);
      }
      const totalConfiguredShards = runMutationMod.MUTATION_PACKAGES.reduce(
        (acc, pkg) => acc + pkg.shards.length,
        0,
      );
      expect(totalConfiguredShards).toBe(19);
      expect(mutationYml).toContain('summarize:');
      expect(mutationYml).toContain('scripts/run-mutation-summary.mjs');

      const ciYml = readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
      expect(ciYml).not.toContain('stryker');
      expect(ciYml).not.toContain('test:mutation');
      const rootPkg = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>;
      };
      expect(rootPkg.scripts['verify']).not.toContain('mutation');
    });

    it('merges multi-shard reports into MutationSummaryReportV1 and rejects runtimeError > 0 or floor breach', () => {
      const passing = runMutationMod.summarizeMutationReports(
        [
          {
            shardId: 'kernel-solver-topo',
            report: makeStrykerReport({
              'src/sketch/solver/dogleg-solver.ts': ['Killed', 'Killed', 'Timeout', 'Survived'],
            }),
          },
          {
            shardId: 'kernel-document',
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

      // Kernel combined score below 58% MUST fail
      const lowKernel = runMutationMod.summarizeMutationReports(
        [
          {
            shardId: 'kernel-solver-topo',
            report: makeStrykerReport({
              'src/sketch/solver/dogleg-solver.ts': ['Killed', 'Survived', 'Survived'],
            }),
          },
          {
            shardId: 'kernel-document',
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
