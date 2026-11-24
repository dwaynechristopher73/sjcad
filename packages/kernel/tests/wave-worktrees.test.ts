import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

interface ParsedHelpArgs {
  readonly command: 'help';
  readonly showHelp: true;
}

interface ParsedListOrStatusArgs {
  readonly command: 'list' | 'status';
  readonly showHelp: false;
}

interface ParsedCreateArgs {
  readonly command: 'create';
  readonly showHelp: false;
  readonly waveId: string;
  readonly trackId: string;
  readonly branch: string;
  readonly base: string;
}

interface ParsedRemoveArgs {
  readonly command: 'remove';
  readonly showHelp: false;
  readonly waveId: string;
  readonly trackId: string;
  readonly force: boolean;
}

type ParsedWaveWorktreeArgs =
  | ParsedHelpArgs
  | ParsedListOrStatusArgs
  | ParsedCreateArgs
  | ParsedRemoveArgs;

interface WorktreeEntry {
  readonly path: string;
  readonly head: string | null;
  readonly branch: string | null;
  readonly detached: boolean;
  readonly bare: boolean;
  readonly locked: boolean;
  readonly prunable: boolean;
}

interface WaveWorktreesModule {
  readonly validateSlug: (value: string, label?: string) => string;
  readonly validateGitRef: (ref: string, label?: string) => string;
  readonly resolveWorktreePath: (repoRoot: string, waveId: string, trackId: string) => string;
  readonly buildBranchName: (waveId: string, trackId: string, customBranch?: string) => string;
  readonly parseArgs: (argv: string[]) => ParsedWaveWorktreeArgs;
  readonly parseWorktreeListPorcelain: (output: string) => readonly WorktreeEntry[];
}

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(THIS_DIR, '../../..');
const SCRIPT_PATH = path.join(REPO_ROOT, 'scripts', 'wave-worktrees.mjs');

describe('wave-worktrees CLI and pure helpers', () => {
  let mod: WaveWorktreesModule;
  const tempRoots: string[] = [];

  beforeAll(async () => {
    mod = (await import(pathToFileURL(SCRIPT_PATH).href)) as WaveWorktreesModule;
  });

  afterEach(() => {
    for (const dir of tempRoots.splice(0, tempRoots.length)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('validateSlug accepts safe kebab-case slugs and rejects traversal/invalid slugs', () => {
    expect(mod.validateSlug('wave1')).toBe('wave1');
    expect(mod.validateSlug('m4-interchange')).toBe('m4-interchange');
    expect(mod.validateSlug('track-01-svg')).toBe('track-01-svg');

    const badSlugs = [
      '',
      '../escape',
      '..',
      'a/b',
      'a\\b',
      'Wave1',
      '-leading',
      'trailing-',
      'double--dash',
      'has space',
      'bad_underscore',
      'a'.repeat(65),
    ];
    for (const slug of badSlugs) {
      expect(() => mod.validateSlug(slug)).toThrow();
    }
  });

  it('resolveWorktreePath computes sibling ../sjcad-<wave>-<track> paths safely', () => {
    const repoRoot = path.resolve('/tmp/workspace/sjcad');
    const resolved = mod.resolveWorktreePath(repoRoot, 'wave-2', 'leather');
    expect(resolved).toBe(path.resolve('/tmp/workspace/sjcad-wave-2-leather'));

    expect(() => mod.resolveWorktreePath(repoRoot, '../evil', 'leather')).toThrow();
    expect(() => mod.resolveWorktreePath(repoRoot, 'wave-2', 'a/b')).toThrow();
  });

  it('buildBranchName generates default feat/<wave>-<track> and validates custom refs', () => {
    expect(mod.buildBranchName('w2', 'horology')).toBe('feat/w2-horology');
    expect(mod.buildBranchName('w2', 'horology', 'feat/custom/gear-branch')).toBe(
      'feat/custom/gear-branch',
    );

    const badRefs = [
      '',
      '-starts-with-dash',
      'feat/a..b',
      'feat/space name',
      'feat/bad@{0}',
      'feat/trailing.',
      'feat/name.lock',
      'feat//double',
    ];
    for (const badRef of badRefs) {
      expect(() => mod.buildBranchName('w2', 'horology', badRef)).toThrow();
    }
  });

  it('parseArgs parses list, status, create, remove, help, and rejects malformed invocations', () => {
    expect(mod.parseArgs([])).toEqual({ command: 'help', showHelp: true });
    expect(mod.parseArgs(['--help'])).toEqual({ command: 'help', showHelp: true });
    expect(mod.parseArgs(['list'])).toEqual({ command: 'list', showHelp: false });
    expect(mod.parseArgs(['status'])).toEqual({ command: 'status', showHelp: false });

    expect(mod.parseArgs(['create', 'w2', 'leather'])).toEqual({
      command: 'create',
      showHelp: false,
      waveId: 'w2',
      trackId: 'leather',
      branch: 'feat/w2-leather',
      base: 'main',
    });

    expect(
      mod.parseArgs([
        'create',
        'w2',
        'horology',
        '--branch',
        'feat/w2-gears',
        '--base=origin/main',
      ]),
    ).toEqual({
      command: 'create',
      showHelp: false,
      waveId: 'w2',
      trackId: 'horology',
      branch: 'feat/w2-gears',
      base: 'origin/main',
    });

    expect(mod.parseArgs(['remove', 'w2', 'leather'])).toEqual({
      command: 'remove',
      showHelp: false,
      waveId: 'w2',
      trackId: 'leather',
      force: false,
    });

    expect(mod.parseArgs(['remove', 'w2', 'leather', '--force'])).toEqual({
      command: 'remove',
      showHelp: false,
      waveId: 'w2',
      trackId: 'leather',
      force: true,
    });

    expect(() => mod.parseArgs(['unknown'])).toThrow();
    expect(() => mod.parseArgs(['create', 'only-one'])).toThrow();
    expect(() => mod.parseArgs(['create', 'w2', 'leather', '--force'])).toThrow();
    expect(() => mod.parseArgs(['create', 'w2', 'leather', '--branch'])).toThrow();
    expect(() => mod.parseArgs(['remove', 'w2', 'leather', '--base', 'main'])).toThrow();
    expect(() => mod.parseArgs(['list', 'extra'])).toThrow();
  });

  it('parseWorktreeListPorcelain parses multi-worktree porcelain output', () => {
    const sample = [
      'worktree /repo/sjcad',
      'HEAD 1111111111111111111111111111111111111111',
      'branch refs/heads/main',
      '',
      'worktree /repo/sjcad-w1-cam',
      'HEAD 2222222222222222222222222222222222222222',
      'detached',
      '',
    ].join('\n');

    expect(mod.parseWorktreeListPorcelain(sample)).toEqual([
      {
        path: '/repo/sjcad',
        head: '1111111111111111111111111111111111111111',
        branch: 'main',
        detached: false,
        bare: false,
        locked: false,
        prunable: false,
      },
      {
        path: '/repo/sjcad-w1-cam',
        head: '2222222222222222222222222222222222222222',
        branch: null,
        detached: true,
        bare: false,
        locked: false,
        prunable: false,
      },
    ]);
  });

  it('creates, inspects status of, and safely removes a real git worktree end-to-end', () => {
    const sandbox = mkdtempSync(path.join(os.tmpdir(), 'sjcad-wt-test-'));
    tempRoots.push(sandbox);

    const repoDir = path.join(sandbox, 'sjcad');
    mkdirSync(repoDir);
    execFileSync('git', ['init', '-b', 'main'], { cwd: repoDir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'ci@sjcad.local'], {
      cwd: repoDir,
      stdio: 'ignore',
    });
    execFileSync('git', ['config', 'user.name', 'SJ Cad Test'], {
      cwd: repoDir,
      stdio: 'ignore',
    });
    writeFileSync(path.join(repoDir, 'README.md'), '# test\n', 'utf8');
    execFileSync('git', ['add', 'README.md'], { cwd: repoDir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: repoDir, stdio: 'ignore' });

    const createRes = spawnSync(
      process.execPath,
      [SCRIPT_PATH, 'create', 'wave1', 'leather', '--base', 'main'],
      { cwd: repoDir, encoding: 'utf8' },
    );
    expect(createRes.status, createRes.stderr).toBe(0);

    const expectedWtPath = path.join(sandbox, 'sjcad-wave1-leather');
    expect(existsSync(expectedWtPath)).toBe(true);
    expect(createRes.stdout).toContain(expectedWtPath);
    expect(createRes.stdout).toContain('feat/wave1-leather');

    const listRes = spawnSync(process.execPath, [SCRIPT_PATH, 'list'], {
      cwd: repoDir,
      encoding: 'utf8',
    });
    expect(listRes.status).toBe(0);
    expect(listRes.stdout).toContain('sjcad-wave1-leather');

    // Make the created worktree dirty and verify status + safe remove refusal
    writeFileSync(path.join(expectedWtPath, 'dirty.txt'), 'uncommitted\n', 'utf8');

    const statusRes = spawnSync(process.execPath, [SCRIPT_PATH, 'status'], {
      cwd: repoDir,
      encoding: 'utf8',
    });
    expect(statusRes.status).toBe(0);
    expect(statusRes.stdout).toContain('branch=feat/wave1-leather');
    expect(statusRes.stdout).toContain('state=dirty (1 change)');

    const unsafeRemove = spawnSync(process.execPath, [SCRIPT_PATH, 'remove', 'wave1', 'leather'], {
      cwd: repoDir,
      encoding: 'utf8',
    });
    expect(unsafeRemove.status).toBe(1);
    expect(unsafeRemove.stderr).toContain('dirty');
    expect(existsSync(expectedWtPath)).toBe(true);

    // Clean the file and verify default safe remove succeeds
    rmSync(path.join(expectedWtPath, 'dirty.txt'));
    const cleanRemove = spawnSync(process.execPath, [SCRIPT_PATH, 'remove', 'wave1', 'leather'], {
      cwd: repoDir,
      encoding: 'utf8',
    });
    expect(cleanRemove.status, cleanRemove.stderr).toBe(0);
    expect(existsSync(expectedWtPath)).toBe(false);
  });
});
