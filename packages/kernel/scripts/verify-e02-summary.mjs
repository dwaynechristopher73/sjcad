#!/usr/bin/env node

/**
 * SJ Cad E-02 3-OS Cross-Platform Determinism Verifier (ADR 011 / ADR 021 §3).
 *
 * Reads all per-OS schema `1.1.0` determinism JSON artifacts under `--in-dir`,
 * runs `compareCrossOsDeterminismReports(artifacts, { requireSameCommit: true, requireSvgDxf: true })`,
 * writes a `CrossOsDeterminismSummaryV1` JSON to `--out`, prints (and optionally writes via
 * `--markdown-out`) a GitHub-Flavored Markdown SHA-256 comparison table, and exits `1` on
 * any mismatch, missing OS, commit divergence, invalid kernel label, or internal check failure.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const THIS_FILE = fileURLToPath(import.meta.url);
const THIS_DIR = path.dirname(THIS_FILE);
const KERNEL_DIR = path.resolve(THIS_DIR, '..');

// Allow native Node TS execution to resolve `.js` relative specifiers inside `packages/kernel/src/**`.
const TS_HOOK_KEY = Symbol.for('sjcad.tsJsResolveHookRegistered');
if (typeof registerHooks === 'function' && !globalThis[TS_HOOK_KEY]) {
  globalThis[TS_HOOK_KEY] = true;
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
}

function collectJsonFilesRecursive(dirPath) {
  const results = [];
  if (!existsSync(dirPath)) {
    return results;
  }
  const entries = readdirSync(dirPath).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const name of entries) {
    const fullPath = path.join(dirPath, name);
    const st = statSync(fullPath);
    if (st.isDirectory()) {
      results.push(...collectJsonFilesRecursive(fullPath));
    } else if (st.isFile() && name.endsWith('.json')) {
      results.push(fullPath);
    }
  }
  return results;
}

function isDeterminismArtifactObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    (value.schemaVersion === '1.0.0' || value.schemaVersion === '1.1.0') &&
    (value.platform === 'linux' || value.platform === 'darwin' || value.platform === 'win32') &&
    typeof value.stepAp214Sha256 === 'string' &&
    typeof value.stepAp242Sha256 === 'string'
  );
}

function parseCliArgs(argv) {
  let inDir = null;
  let outPath = null;
  let markdownOutPath = null;
  let expectedCommit = null;
  let selectLatest = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? '';
    if (arg === '--select-latest') {
      selectLatest = true;
    } else if (arg.startsWith('--in-dir=')) {
      inDir = arg.slice('--in-dir='.length).trim() || null;
    } else if (arg === '--in-dir' && i + 1 < argv.length) {
      i += 1;
      inDir = (argv[i] ?? '').trim() || null;
    } else if (arg.startsWith('--out=')) {
      outPath = arg.slice('--out='.length).trim() || null;
    } else if (arg === '--out' && i + 1 < argv.length) {
      i += 1;
      outPath = (argv[i] ?? '').trim() || null;
    } else if (arg.startsWith('--markdown-out=')) {
      markdownOutPath = arg.slice('--markdown-out='.length).trim() || null;
    } else if (arg === '--markdown-out' && i + 1 < argv.length) {
      i += 1;
      markdownOutPath = (argv[i] ?? '').trim() || null;
    } else if (arg.startsWith('--expected-commit=')) {
      expectedCommit = arg.slice('--expected-commit='.length).trim() || null;
    } else if (arg === '--expected-commit' && i + 1 < argv.length) {
      i += 1;
      expectedCommit = (argv[i] ?? '').trim() || null;
    } else if (arg === '--help' || arg === '-h') {
      process.stdout.write(
        'Usage: node packages/kernel/scripts/verify-e02-summary.mjs --in-dir=<dir> --out=<path> [--markdown-out=<path>] [--expected-commit=<sha>] [--select-latest]\n',
      );
      process.exit(0);
    }
  }

  return { inDir, outPath, markdownOutPath, expectedCommit, selectLatest };
}

export async function verifyCrossOsSummaryDirectory(options) {
  const crossOsModUrl = pathToFileURL(
    path.join(KERNEL_DIR, 'src', 'bench', 'cross-os-determinism.ts'),
  ).href;
  const {
    compareCrossOsDeterminismReports,
    renderCrossOsDeterminismMarkdown,
    REQUIRED_DETERMINISM_PLATFORMS,
    selectLatestCrossOsCommitArtifacts,
  } = await import(crossOsModUrl);

  const resolvedInDir = path.resolve(process.cwd(), options.inDir);
  const files = collectJsonFilesRecursive(resolvedInDir);
  const rawArtifacts = [];

  for (const filePath of files) {
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
      if (isDeterminismArtifactObject(parsed)) {
        rawArtifacts.push(parsed);
      }
    } catch {
      // Ignore non-artifact or unreadable JSON files.
    }
  }

  const artifactsToCompare = options.selectLatest
    ? selectLatestCrossOsCommitArtifacts(
        rawArtifacts,
        options.expectedCommit ? { preferredCommit: options.expectedCommit } : undefined,
      )
    : rawArtifacts;

  const comparison = compareCrossOsDeterminismReports(artifactsToCompare, {
    requireSameCommit: true,
    requireSvgDxf: true,
    ...(options.expectedCommit ? { expectedCommit: options.expectedCommit } : {}),
  });

  // Order artifacts canonically by platform (linux, darwin, win32) for deterministic summary JSON.
  const orderedArtifacts = [];
  for (const platform of REQUIRED_DETERMINISM_PLATFORMS) {
    const match = artifactsToCompare.find((a) => a.platform === platform);
    if (match !== undefined) {
      orderedArtifacts.push(match);
    }
  }

  const resolvedCommit =
    options.expectedCommit ??
    orderedArtifacts[0]?.commit ??
    rawArtifacts[0]?.commit ??
    'unknown';
  const resolvedFixtureId =
    orderedArtifacts[0]?.fixtureId ??
    rawArtifacts[0]?.fixtureId ??
    'default-box-20x30x40-machining-v1';

  const summary = {
    schemaVersion: '1.0.0',
    commit: resolvedCommit,
    generatedAtIso: new Date().toISOString(),
    fixtureId: resolvedFixtureId,
    artifacts: orderedArtifacts,
    comparison,
  };

  const markdown = renderCrossOsDeterminismMarkdown(summary);

  if (options.outPath) {
    const resolvedOut = path.resolve(process.cwd(), options.outPath);
    mkdirSync(path.dirname(resolvedOut), { recursive: true });
    writeFileSync(resolvedOut, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  }

  if (options.markdownOutPath) {
    const resolvedMdOut = path.resolve(process.cwd(), options.markdownOutPath);
    mkdirSync(path.dirname(resolvedMdOut), { recursive: true });
    writeFileSync(resolvedMdOut, markdown, 'utf8');
  }

  return { summary, markdown, scannedFiles: files.length, loadedArtifacts: rawArtifacts.length };
}

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  if (!cli.inDir) {
    process.stderr.write('[sjcad verify-e02] Error: --in-dir=<dir> is required.\n');
    process.exitCode = 1;
    return;
  }

  const { summary, markdown } = await verifyCrossOsSummaryDirectory(cli);
  process.stdout.write(markdown);

  if (!summary.comparison.pass) {
    process.stderr.write(`[sjcad verify-e02] FAIL: ${summary.comparison.notes}\n`);
    process.exitCode = 1;
  }
}

const invokedPath = process.argv[1] !== undefined ? path.resolve(process.argv[1]) : '';
if (invokedPath === path.resolve(THIS_FILE)) {
  await main();
}
