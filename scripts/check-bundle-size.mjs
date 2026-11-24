#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants as zlibConstants } from 'node:zlib';

export const BROTLI_QUALITY = 11;
export const DEFAULT_JS_LIMIT_BYTES = 500_000;
export const DEFAULT_WASM_LIMIT_BYTES = 5_000_000;

export const DEFAULT_BUNDLE_LIMITS = Object.freeze({
  jsLimitBytes: DEFAULT_JS_LIMIT_BYTES,
  wasmLimitBytes: DEFAULT_WASM_LIMIT_BYTES,
});

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const DEFAULT_ASSETS_DIR = path.join(REPO_ROOT, 'packages', 'app', 'dist', 'assets');

/**
 * Compress a buffer using Node's built-in Brotli encoder at static quality 11.
 *
 * @param {Buffer | Uint8Array} data
 * @returns {Buffer}
 */
export function brotliCompressMax(data) {
  return brotliCompressSync(data, {
    params: {
      [zlibConstants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY,
    },
  });
}

/**
 * Recursively collect all files beneath a root directory in deterministic
 * lexicographic POSIX-path order.
 *
 * @param {string} rootDir
 * @param {string} [currentDir]
 * @returns {Array<{ fullPath: string; relPath: string }>}
 */
function collectFilesSorted(rootDir, currentDir = rootDir) {
  const entries = readdirSync(currentDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const collected = [];

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collected.push(...collectFilesSorted(rootDir, fullPath));
    } else if (entry.isFile()) {
      const relPath = path.relative(rootDir, fullPath).replaceAll('\\', '/');
      collected.push({ fullPath, relPath });
    }
  }

  collected.sort((a, b) => (a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0));
  return collected;
}

/**
 * Measure static Brotli q=11 compressed sizes of App JS (`*.js`) and Kernel WASM
 * (`*.wasm`) assets in `assetsDir` against ADR 011 `P-18` download-size limits.
 *
 * @param {string} assetsDir
 * @param {{ jsLimitBytes?: number; wasmLimitBytes?: number }} [limits]
 */
export function measureBundleAssets(assetsDir, limits = DEFAULT_BUNDLE_LIMITS) {
  if (typeof assetsDir !== 'string' || assetsDir.trim().length === 0) {
    throw new Error('Bundle assets directory path must be a non-empty string.');
  }

  const resolvedDir = path.resolve(assetsDir);
  if (!existsSync(resolvedDir)) {
    throw new Error(`Bundle assets directory not found: ${resolvedDir}`);
  }

  const dirStat = statSync(resolvedDir);
  if (!dirStat.isDirectory()) {
    throw new Error(`Bundle assets path is not a directory: ${resolvedDir}`);
  }

  const jsLimitBytes = limits?.jsLimitBytes ?? DEFAULT_JS_LIMIT_BYTES;
  const wasmLimitBytes = limits?.wasmLimitBytes ?? DEFAULT_WASM_LIMIT_BYTES;

  if (!Number.isFinite(jsLimitBytes) || jsLimitBytes <= 0) {
    throw new RangeError(`jsLimitBytes must be a positive finite number, got ${jsLimitBytes}`);
  }
  if (!Number.isFinite(wasmLimitBytes) || wasmLimitBytes <= 0) {
    throw new RangeError(`wasmLimitBytes must be a positive finite number, got ${wasmLimitBytes}`);
  }

  const allFiles = collectFilesSorted(resolvedDir);
  const files = [];
  let jsBrotliBytes = 0;
  let wasmBrotliBytes = 0;

  for (const { fullPath, relPath } of allFiles) {
    let kind = null;
    if (relPath.endsWith('.js')) {
      kind = 'js';
    } else if (relPath.endsWith('.wasm')) {
      kind = 'wasm';
    } else {
      continue;
    }

    const rawBuffer = readFileSync(fullPath);
    const rawBytes = rawBuffer.byteLength;
    const brotliBytes = rawBytes === 0 ? 0 : brotliCompressMax(rawBuffer).byteLength;

    files.push({
      file: relPath,
      kind,
      rawBytes,
      brotliBytes,
    });

    if (kind === 'js') {
      jsBrotliBytes += brotliBytes;
    } else {
      wasmBrotliBytes += brotliBytes;
    }
  }

  const totalBrotliBytes = jsBrotliBytes + wasmBrotliBytes;
  const errors = [];

  if (jsBrotliBytes === 0) {
    errors.push(`App JS Brotli total is 0 bytes (no non-empty *.js assets found in ${resolvedDir})`);
  } else if (jsBrotliBytes > jsLimitBytes) {
    errors.push(
      `App JS Brotli q=${BROTLI_QUALITY} size (${jsBrotliBytes} B) exceeds limit (${jsLimitBytes} B)`,
    );
  }

  if (wasmBrotliBytes === 0) {
    errors.push(
      `Kernel WASM Brotli total is 0 bytes (no non-empty *.wasm assets found in ${resolvedDir})`,
    );
  } else if (wasmBrotliBytes > wasmLimitBytes) {
    errors.push(
      `Kernel WASM Brotli q=${BROTLI_QUALITY} size (${wasmBrotliBytes} B) exceeds limit (${wasmLimitBytes} B)`,
    );
  }

  const pass = errors.length === 0;

  return {
    metricId: 'P-18',
    pass,
    jsBrotliBytes,
    jsLimitBytes,
    wasmBrotliBytes,
    wasmLimitBytes,
    totalBrotliBytes,
    files,
    errors,
  };
}

/**
 * Format decimal MB string (1 MB = 1,000,000 bytes, per ADR 011 P-18).
 *
 * @param {number} bytes
 * @returns {string}
 */
function formatMb(bytes) {
  return `${(bytes / 1_000_000).toFixed(3)} MB`;
}

/**
 * Parse CLI arguments for `check-bundle-size.mjs`.
 *
 * @param {string[]} argv
 */
function parseCliArgs(argv) {
  let assetsDir = DEFAULT_ASSETS_DIR;
  let jsonOutput = false;
  let showHelp = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') {
      jsonOutput = true;
    } else if (arg === '--help' || arg === '-h') {
      showHelp = true;
    } else if (arg.startsWith('--assets-dir=')) {
      assetsDir = arg.slice('--assets-dir='.length);
    } else if (arg === '--assets-dir') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        throw new Error('Missing value for --assets-dir');
      }
      assetsDir = next;
      i += 1;
    } else {
      throw new Error(`Unknown CLI option: ${arg}`);
    }
  }

  return { assetsDir, jsonOutput, showHelp };
}

function runCli(argv) {
  let parsed;
  try {
    parsed = parseCliArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`[check-bundle-size] ERROR: ${message}\n`);
    process.exit(1);
  }

  if (parsed.showHelp) {
    process.stdout.write(
      'Usage: node scripts/check-bundle-size.mjs [--assets-dir=<path>] [--json]\n',
    );
    process.exit(0);
  }

  let result;
  try {
    result = measureBundleAssets(parsed.assetsDir);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`[check-bundle-size] ERROR: ${message}\n`);
    process.exit(1);
  }

  if (parsed.jsonOutput) {
    process.stdout.write(`${JSON.stringify(result)}\n`);
    if (!result.pass) {
      for (const err of result.errors) {
        process.stderr.write(`[check-bundle-size] FAIL: ${err}\n`);
      }
      process.exit(1);
    }
    process.exit(0);
  }

  process.stdout.write(
    `[P-18] Static Brotli q=${BROTLI_QUALITY} bundle size check (${path.resolve(parsed.assetsDir)}):\n`,
  );
  for (const entry of result.files) {
    process.stdout.write(
      `  [${entry.kind.toUpperCase().padEnd(4)}] ${entry.file}: raw=${entry.rawBytes} B, brotli=${entry.brotliBytes} B (${formatMb(entry.brotliBytes)})\n`,
    );
  }
  process.stdout.write(
    `  App JS total:      ${result.jsBrotliBytes} B (${formatMb(result.jsBrotliBytes)}) / limit ${result.jsLimitBytes} B (${formatMb(result.jsLimitBytes)})\n` +
      `  Kernel WASM total: ${result.wasmBrotliBytes} B (${formatMb(result.wasmBrotliBytes)}) / limit ${result.wasmLimitBytes} B (${formatMb(result.wasmLimitBytes)})\n` +
      `  Combined total:    ${result.totalBrotliBytes} B (${formatMb(result.totalBrotliBytes)})\n`,
  );

  if (!result.pass) {
    for (const err of result.errors) {
      process.stderr.write(`[P-18] FAIL: ${err}\n`);
    }
    process.exit(1);
  }

  process.stdout.write('[P-18] PASS: App JS and Kernel WASM Brotli q=11 totals within budget.\n');
  process.exit(0);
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
