#!/usr/bin/env node

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

/**
 * Exact 12 disjoint workspace ESLint groups (ADR 028 §3.4, ADR 034 Reconciliation #3, ADR 035
 * Reconciliation #3, ADR 036 Reconciliation #3, ADR 038 Reconciliation #3, ADR 045 & ADR 047 —
 * splitting `kernel-and-scripts` into `kernel-src-and-scripts` + `kernel-tests`, `app-suites` into
 * `app-unit-tests` + `app-e2e-handson-perf`, `domain-interchange-leather` into
 * `domain-interchange` + `domain-leather`, `domain-horology-asm-cam` into
 * `domain-horology` + `domain-assembly` + `domain-cam`, `app-src` into `app-src-ui` +
 * `app-src-core`, and `app-src-core` into `app-src-core` (27 files, `tsconfig.json`) +
 * `app-src-worker` (`cad.worker.ts`, `tsconfig.worker.json`) while preserving all 12
 * `typeAwareBlock` configs and `--max-warnings=0` enforcement across the entire repository).
 */
export const LINT_GROUPS = Object.freeze([
  Object.freeze({
    id: 'kernel-src-and-scripts',
    args: Object.freeze([
      'packages/kernel/src',
      'packages/kernel/scripts',
      'scripts',
      'eslint.config.mjs',
      '--max-warnings=0',
    ]),
  }),
  Object.freeze({
    id: 'kernel-tests',
    args: Object.freeze(['packages/kernel/tests', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'domain-interchange',
    args: Object.freeze(['packages/interchange', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'domain-leather',
    args: Object.freeze(['packages/leather', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'domain-horology',
    args: Object.freeze(['packages/horology', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'domain-assembly',
    args: Object.freeze(['packages/assembly', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'domain-cam',
    args: Object.freeze(['packages/cam', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'app-src-ui',
    args: Object.freeze(['packages/app/src/ui', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'app-src-core',
    args: Object.freeze([
      'packages/app/src/main.ts',
      'packages/app/src/perf-telemetry.ts',
      'packages/app/src/persistence',
      'packages/app/src/pwa',
      'packages/app/src/sketch',
      'packages/app/src/viewport',
      'packages/app/src/worker/cad-client.ts',
      'packages/app/src/worker/horology-deflection.ts',
      'packages/app/src/worker/protocol.ts',
      'packages/app/pwa-sw-plugin.ts',
      'packages/app/occt-wasm-vite-plugin.ts',
      'packages/app/three-browser-vite-plugin.ts',
      '--max-warnings=0',
    ]),
  }),
  Object.freeze({
    id: 'app-src-worker',
    args: Object.freeze(['packages/app/src/worker/cad.worker.ts', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'app-unit-tests',
    args: Object.freeze(['packages/app/tests', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'app-e2e-handson-perf',
    args: Object.freeze([
      'packages/app/e2e',
      'packages/app/handson',
      'packages/app/perf',
      'packages/app/vite.perf.config.ts',
      '--max-warnings=0',
    ]),
  }),
]);

/**
 * Execute one ESLint group as a child process and buffer its output for deterministic reporting.
 *
 * @param {{ readonly id: string; readonly args: readonly string[] }} group
 * @param {string} eslintBin
 * @param {readonly string[]} extraArgs
 * @returns {Promise<{ id: string; code: number; stdout: string; stderr: string; durationMs: number }>}
 */
function runGroup(group, eslintBin, extraArgs) {
  return new Promise((resolve) => {
    const start = performance.now();
    const args = [...group.args, ...extraArgs];
    const child = spawn(process.execPath, [eslintBin, ...args], {
      cwd: REPO_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });

    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr?.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('error', (err) => {
      resolve({
        id: group.id,
        code: 1,
        stdout,
        stderr: `${stderr}\n[lint] Failed to launch eslint for ${group.id}: ${err.message}\n`,
        durationMs: performance.now() - start,
      });
    });
    child.on('close', (code) => {
      resolve({
        id: group.id,
        code: code ?? 1,
        stdout,
        stderr,
        durationMs: performance.now() - start,
      });
    });
  });
}

/**
 * Run all 12 disjoint ESLint groups in parallel (capped at <= 12 desktop workers and 4 on 2-vCPU CI).
 *
 * @param {readonly string[]} [extraArgs]
 */
export async function runParallelLint(extraArgs = []) {
  const eslintBin = path.join(REPO_ROOT, 'node_modules', 'eslint', 'bin', 'eslint.js');
  if (!existsSync(eslintBin)) {
    throw new Error(`ESLint binary not found at ${eslintBin}. Run npm ci first.`);
  }
  const maxConcurrency = Math.min(LINT_GROUPS.length, Math.max(4, Math.min(12, availableParallelism())));
  const results = new Array(LINT_GROUPS.length);
  let nextIdx = 0;
  const worker = async () => {
    while (nextIdx < LINT_GROUPS.length) {
      const idx = nextIdx++;
      results[idx] = await runGroup(LINT_GROUPS[idx], eslintBin, extraArgs);
    }
  };
  await Promise.all(Array.from({ length: maxConcurrency }, () => worker()));
  let exitCode = 0;
  for (const res of results) {
    if (res.stdout.length > 0) {
      process.stdout.write(res.stdout);
    }
    if (res.stderr.length > 0) {
      process.stderr.write(res.stderr);
    }
    if (res.code !== 0) {
      exitCode = res.code;
    }
  }
  return { exitCode, results };
}

const isEntrypoint =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const extraArgs = process.argv.slice(2);
  runParallelLint(extraArgs)
    .then(({ exitCode }) => {
      process.exit(exitCode);
    })
    .catch((err) => {
      console.error('[lint] FATAL:', err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
