#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 64;
const DEFAULT_BASE_REF = 'main';
const WORKTREE_DIR_PREFIX = 'sjcad-';

const VALID_COMMANDS = new Set(['list', 'create', 'remove', 'status']);

/**
 * Validate a kebab-case wave or track slug, rejecting path traversal,
 * directory separators, uppercase characters, and empty values.
 *
 * @param {string} value
 * @param {string} [label]
 * @returns {string}
 */
export function validateSlug(value, label = 'slug') {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Invalid ${label}: must be a non-empty kebab-case string.`);
  }
  if (value.length > MAX_SLUG_LENGTH) {
    throw new Error(`Invalid ${label} "${value}": exceeds max length of ${MAX_SLUG_LENGTH}.`);
  }
  if (
    value.includes('..') ||
    value.includes('/') ||
    value.includes('\\') ||
    !SLUG_PATTERN.test(value)
  ) {
    throw new Error(
      `Invalid ${label} "${value}": must be safe lowercase kebab-case matching /^[a-z0-9]+(?:-[a-z0-9]+)*$/.`,
    );
  }
  return value;
}

/**
 * Check whether a string contains any ASCII control character (`0x00`–`0x1F` or `0x7F`).
 *
 * @param {string} value
 * @returns {boolean}
 */
export function hasAsciiControlChar(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Validate a Git branch or ref name against git-check-ref-format safety rules.
 *
 * @param {string} ref
 * @param {string} [label]
 * @returns {string}
 */
export function validateGitRef(ref, label = 'git ref') {
  if (typeof ref !== 'string' || ref.trim().length === 0) {
    throw new Error(`Invalid ${label}: must be a non-empty string.`);
  }
  if (
    ref !== ref.trim() ||
    ref.startsWith('-') ||
    ref.startsWith('/') ||
    ref.endsWith('/') ||
    ref.endsWith('.') ||
    ref.endsWith('.lock') ||
    ref.includes('..') ||
    ref.includes('//') ||
    ref.includes('@{') ||
    ref.includes('\\') ||
    /[\s~^:?*[\]]/.test(ref) ||
    hasAsciiControlChar(ref)
  ) {
    throw new Error(`Invalid ${label} "${ref}": unsafe or malformed Git ref name.`);
  }
  for (const segment of ref.split('/')) {
    if (segment.length === 0 || segment.startsWith('.') || segment.endsWith('.lock')) {
      throw new Error(`Invalid ${label} "${ref}": malformed ref segment "${segment}".`);
    }
  }
  return ref;
}

/**
 * Build the target Git branch name for a wave/track pair, defaulting to
 * `feat/<wave-id>-<track-id>` unless a validated custom branch is supplied.
 *
 * @param {string} waveId
 * @param {string} trackId
 * @param {string} [customBranch]
 * @returns {string}
 */
export function buildBranchName(waveId, trackId, customBranch) {
  const safeWave = validateSlug(waveId, 'wave-id');
  const safeTrack = validateSlug(trackId, 'track-id');
  if (customBranch !== undefined) {
    return validateGitRef(customBranch, 'branch');
  }
  return `feat/${safeWave}-${safeTrack}`;
}

/**
 * Resolve the canonical sibling worktree directory `<parent>/sjcad-<wave-id>-<track-id>`
 * and enforce that it remains a direct sibling of `repoRoot`.
 *
 * @param {string} repoRoot
 * @param {string} waveId
 * @param {string} trackId
 * @returns {string}
 */
export function resolveWorktreePath(repoRoot, waveId, trackId) {
  if (typeof repoRoot !== 'string' || repoRoot.trim().length === 0) {
    throw new Error('repoRoot must be a non-empty path.');
  }
  const safeWave = validateSlug(waveId, 'wave-id');
  const safeTrack = validateSlug(trackId, 'track-id');

  const resolvedRoot = path.resolve(repoRoot);
  const parentDir = path.dirname(resolvedRoot);
  const dirName = `${WORKTREE_DIR_PREFIX}${safeWave}-${safeTrack}`;
  const candidate = path.resolve(parentDir, dirName);

  if (path.dirname(candidate) !== parentDir || path.basename(candidate) !== dirName) {
    throw new Error(`Resolved worktree path "${candidate}" escaped parent directory "${parentDir}".`);
  }
  return candidate;
}

/**
 * Parse CLI arguments for `wave-worktrees.mjs`.
 *
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  if (!Array.isArray(argv) || argv.length === 0) {
    return { command: 'help', showHelp: true };
  }

  const first = argv[0];
  if (first === '--help' || first === '-h' || first === 'help') {
    return { command: 'help', showHelp: true };
  }

  if (!VALID_COMMANDS.has(first)) {
    throw new Error(
      `Unknown command "${first}". Expected one of: list, create, remove, status.`,
    );
  }

  const positionals = [];
  let branch;
  let base = DEFAULT_BASE_REF;
  let baseSpecified = false;
  let force = false;
  let showHelp = false;

  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      showHelp = true;
    } else if (arg === '--force') {
      force = true;
    } else if (arg === '--branch') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        throw new Error('Missing value for --branch');
      }
      branch = next;
      i += 1;
    } else if (arg.startsWith('--branch=')) {
      const val = arg.slice('--branch='.length);
      if (!val) {
        throw new Error('Missing value for --branch');
      }
      branch = val;
    } else if (arg === '--base') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        throw new Error('Missing value for --base');
      }
      base = next;
      baseSpecified = true;
      i += 1;
    } else if (arg.startsWith('--base=')) {
      const val = arg.slice('--base='.length);
      if (!val) {
        throw new Error('Missing value for --base');
      }
      base = val;
      baseSpecified = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      positionals.push(arg);
    }
  }

  if (showHelp) {
    return { command: 'help', showHelp: true };
  }

  if (first === 'list' || first === 'status') {
    if (positionals.length > 0) {
      throw new Error(`Command "${first}" does not accept positional arguments.`);
    }
    if (branch !== undefined || baseSpecified || force) {
      throw new Error(`Command "${first}" does not accept create/remove flags.`);
    }
    return { command: first, showHelp: false };
  }

  if (first === 'create') {
    if (force) {
      throw new Error('Option "--force" is only valid for the "remove" command.');
    }
    if (positionals.length !== 2) {
      throw new Error(
        'Usage: node scripts/wave-worktrees.mjs create <wave-id> <track-id> [--branch <name>] [--base <ref>]',
      );
    }
    const waveId = validateSlug(positionals[0], 'wave-id');
    const trackId = validateSlug(positionals[1], 'track-id');
    const resolvedBranch = buildBranchName(waveId, trackId, branch);
    const resolvedBase = validateGitRef(base, 'base');
    return {
      command: 'create',
      showHelp: false,
      waveId,
      trackId,
      branch: resolvedBranch,
      base: resolvedBase,
    };
  }

  // first === 'remove'
  if (branch !== undefined || baseSpecified) {
    throw new Error('Options "--branch" and "--base" are only valid for the "create" command.');
  }
  if (positionals.length !== 2) {
    throw new Error(
      'Usage: node scripts/wave-worktrees.mjs remove <wave-id> <track-id> [--force]',
    );
  }
  const waveId = validateSlug(positionals[0], 'wave-id');
  const trackId = validateSlug(positionals[1], 'track-id');
  return {
    command: 'remove',
    showHelp: false,
    waveId,
    trackId,
    force,
  };
}

/**
 * Parse `git worktree list --porcelain` output into structured worktree records.
 *
 * @param {string} output
 * @returns {Array<{ path: string; head: string | null; branch: string | null; detached: boolean; bare: boolean; locked: boolean; prunable: boolean }>}
 */
export function parseWorktreeListPorcelain(output) {
  const entries = [];
  const blocks = output
    .replaceAll('\r\n', '\n')
    .split('\n\n')
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  for (const block of blocks) {
    let worktreePath = '';
    let head = null;
    let branch = null;
    let detached = false;
    let bare = false;
    let locked = false;
    let prunable = false;

    for (const line of block.split('\n')) {
      if (line.startsWith('worktree ')) {
        worktreePath = line.slice('worktree '.length).trim();
      } else if (line.startsWith('HEAD ')) {
        head = line.slice('HEAD '.length).trim();
      } else if (line.startsWith('branch ')) {
        const rawRef = line.slice('branch '.length).trim();
        branch = rawRef.startsWith('refs/heads/') ? rawRef.slice('refs/heads/'.length) : rawRef;
      } else if (line === 'detached') {
        detached = true;
      } else if (line === 'bare') {
        bare = true;
      } else if (line === 'locked' || line.startsWith('locked ')) {
        locked = true;
      } else if (line === 'prunable' || line.startsWith('prunable ')) {
        prunable = true;
      }
    }

    if (worktreePath.length > 0) {
      entries.push({ path: worktreePath, head, branch, detached, bare, locked, prunable });
    }
  }

  return entries;
}

function runGit(args, cwd) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const stderr =
      error && typeof error === 'object' && 'stderr' in error && typeof error.stderr === 'string'
        ? error.stderr.trim()
        : '';
    const detail = stderr || (error instanceof Error ? error.message : String(error));
    throw new Error(`git ${args.join(' ')} failed: ${detail}`);
  }
}

function resolveRepoRoot(cwd = process.cwd()) {
  const out = runGit(['rev-parse', '--show-toplevel'], cwd).trim();
  if (!out) {
    throw new Error('Could not determine Git repository root.');
  }
  return out;
}

function canonicalPath(p) {
  try {
    return realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

function getWorktrees(repoRoot) {
  const raw = runGit(['worktree', 'list', '--porcelain'], repoRoot);
  return parseWorktreeListPorcelain(raw);
}

function formatUsage() {
  return [
    'Usage:',
    '  node scripts/wave-worktrees.mjs list',
    '  node scripts/wave-worktrees.mjs status',
    '  node scripts/wave-worktrees.mjs create <wave-id> <track-id> [--branch <name>] [--base <ref>]',
    '  node scripts/wave-worktrees.mjs remove <wave-id> <track-id> [--force]',
    '',
  ].join('\n');
}

function handleList(repoRoot) {
  const worktrees = getWorktrees(repoRoot);
  if (worktrees.length === 0) {
    process.stdout.write('No active Git worktrees found.\n');
    return;
  }
  process.stdout.write(`Active SJ Cad worktrees (${worktrees.length}):\n`);
  for (const wt of worktrees) {
    const refLabel = wt.branch ?? (wt.detached ? 'DETACHED' : wt.bare ? 'BARE' : 'UNKNOWN');
    const shortHead = wt.head ? wt.head.slice(0, 7) : '-------';
    process.stdout.write(`  - ${wt.path}  [${refLabel} @ ${shortHead}]\n`);
  }
}

function handleStatus(repoRoot) {
  const worktrees = getWorktrees(repoRoot);
  if (worktrees.length === 0) {
    process.stdout.write('No active Git worktrees found.\n');
    return;
  }
  process.stdout.write(`SJ Cad worktree status (${worktrees.length}):\n`);
  for (const wt of worktrees) {
    const refLabel = wt.branch ?? (wt.detached ? 'DETACHED' : wt.bare ? 'BARE' : 'UNKNOWN');
    let state = 'missing';
    if (existsSync(wt.path)) {
      if (wt.bare) {
        state = 'bare';
      } else {
        const statusOut = runGit(['status', '--porcelain'], wt.path).trim();
        if (statusOut.length === 0) {
          state = 'clean';
        } else {
          const changeCount = statusOut.split('\n').filter((line) => line.length > 0).length;
          state = `dirty (${changeCount} ${changeCount === 1 ? 'change' : 'changes'})`;
        }
      }
    }
    process.stdout.write(`  - ${wt.path}  branch=${refLabel}  state=${state}\n`);
  }
}

function handleCreate(repoRoot, parsed) {
  const targetPath = resolveWorktreePath(repoRoot, parsed.waveId, parsed.trackId);
  if (existsSync(targetPath)) {
    throw new Error(`Target worktree path already exists: ${targetPath}`);
  }

  // Verify base ref resolves to a valid commit before creating worktree
  runGit(['rev-parse', '--verify', '--quiet', `${parsed.base}^{commit}`], repoRoot);

  runGit(['worktree', 'add', '-b', parsed.branch, targetPath, parsed.base], repoRoot);

  process.stdout.write(
    [
      `Created SJ Cad wave worktree:`,
      `  Directory: ${targetPath}`,
      `  Branch:    ${parsed.branch}`,
      `  Base:      ${parsed.base}`,
      ``,
      `Next steps:`,
      `  1. cd ${targetPath}`,
      `  2. npm ci`,
      `  3. npm run typecheck && npm run test:unit`,
      ``,
    ].join('\n'),
  );
}

function handleRemove(repoRoot, parsed) {
  const targetPath = resolveWorktreePath(repoRoot, parsed.waveId, parsed.trackId);
  const worktrees = getWorktrees(repoRoot);
  const targetCanonical = canonicalPath(targetPath);
  const matched = worktrees.find((wt) => canonicalPath(wt.path) === targetCanonical);

  if (!matched) {
    throw new Error(`No registered Git worktree found at ${targetPath}`);
  }

  if (!parsed.force && existsSync(matched.path)) {
    const dirtyOut = runGit(['status', '--porcelain'], matched.path).trim();
    if (dirtyOut.length > 0) {
      throw new Error(
        `Refusing to remove dirty worktree ${matched.path}. Commit/stash changes or re-run with --force.`,
      );
    }
  }

  const removeArgs = ['worktree', 'remove'];
  if (parsed.force) {
    removeArgs.push('--force');
  }
  removeArgs.push(matched.path);
  runGit(removeArgs, repoRoot);

  process.stdout.write(`Removed SJ Cad worktree: ${matched.path}\n`);
}

function runCli(argv) {
  let parsed;
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`[wave-worktrees] ERROR: ${message}\n`);
    process.exit(1);
  }

  if (parsed.showHelp) {
    process.stdout.write(formatUsage());
    process.exit(0);
  }

  try {
    const repoRoot = resolveRepoRoot();
    switch (parsed.command) {
      case 'list':
        handleList(repoRoot);
        break;
      case 'status':
        handleStatus(repoRoot);
        break;
      case 'create':
        handleCreate(repoRoot, parsed);
        break;
      case 'remove':
        handleRemove(repoRoot, parsed);
        break;
    }
    process.exit(0);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`[wave-worktrees] ERROR: ${message}\n`);
    process.exit(1);
  }
}

function isExecutedDirectly() {
  const entryArg = process.argv[1];
  if (!entryArg) {
    return false;
  }
  const thisFile = fileURLToPath(import.meta.url);
  try {
    return realpathSync(entryArg) === realpathSync(thisFile);
  } catch {
    return path.resolve(entryArg) === path.resolve(thisFile);
  }
}

if (isExecutedDirectly()) {
  runCli(process.argv.slice(2));
}
