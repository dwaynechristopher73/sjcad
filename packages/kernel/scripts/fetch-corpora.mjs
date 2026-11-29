#!/usr/bin/env node

/**
 * SJ Cad Out-of-Git Pinned Benchmark Corpus Downloader (ADR 011 §6)
 *
 * Downloads pinned external benchmark datasets (`nist-mbe-pmi`, `fusion360-gallery`,
 * `abc-step-1000`) into `.corpus-cache/<corpusId>/` (gitignored) with:
 *   - Explicit `--accept-licenses` gate (prints license terms & dry-run plan when omitted)
 *   - Node `crypto` SHA-256 verification before committing files
 *   - Atomic writes (`*.tmp` -> rename) so interrupted/corrupt downloads never poison cache
 *   - Per-corpus `.license-ack.json` metadata marker
 *
 * Usage:
 *   node packages/kernel/scripts/fetch-corpora.mjs --dry-run
 *   node packages/kernel/scripts/fetch-corpora.mjs --corpus=nist-mbe-pmi --accept-licenses
 *   node packages/kernel/scripts/fetch-corpora.mjs --corpus=all --accept-licenses --cache-dir=.corpus-cache
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateRawSync } from 'node:zlib';

// Allow Node's native TypeScript execution to resolve TS modules imported with `.js` specifiers.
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

const {
  CORPUS_IDS,
  CORPUS_MANIFEST,
  DEFAULT_CORPUS_CACHE_DIR,
  LICENSE_ACK_FILENAME,
  PENDING_SHA256_PIN,
  getCorpusDescriptor,
  isValidSha256Hex,
} = await import('../src/bench/corpus-manifest.ts');

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const SCRIPT_DIR = path.dirname(SCRIPT_PATH);
const KERNEL_DIR = path.resolve(SCRIPT_DIR, '..');
const REPO_ROOT = path.resolve(KERNEL_DIR, '../..');

const USAGE_TEXT = [
  'Usage: node packages/kernel/scripts/fetch-corpora.mjs [options]',
  '',
  'Options:',
  `  --corpus=${CORPUS_IDS.join('|')}|all   Corpus to fetch (default: all)`,
  '  --dry-run                         Print license terms and download plan without network/disk writes',
  '  --accept-licenses                 Explicitly accept upstream corpus licenses (required to download)',
  `  --cache-dir=<path>                Override local cache directory (default: ${DEFAULT_CORPUS_CACHE_DIR})`,
  '  --allow-unpinned                  Permit finalizing files whose manifest checksum is PENDING_ONLINE_PIN',
  '  --print-pins                      Print verified 64-hex SHA-256 JSON pins for cached/downloaded files',
  '  --force                           Re-download files even if already present and verified in cache',
  '  --help, -h                        Show this help message',
  '',
].join('\n');

/** Threshold above which `extractZipArchive` bypasses `readFileSync` to avoid V8 `ERR_FS_FILE_TOO_LARGE` (> 2 GiB). */
export const LARGE_ZIP_STREAM_THRESHOLD_BYTES = 512 * 1024 * 1024;

/** Minimum free disk space required when fetching `--corpus=all` (`A7` §4.1: `>= 15 GB`). */
export const ALL_CORPORA_MIN_FREE_DISK_BYTES = 15 * 1024 * 1024 * 1024;

const SEVEN_ZIP_MAGIC = Buffer.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]);
const STEP_EXTENSIONS_7Z = new Set(['.step', '.stp']);

/**
 * Parse CLI arguments for fetch-corpora.mjs.
 */
export function parseFetchArgs(argv, defaultCacheDir = path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR)) {
  let corpus = 'all';
  let dryRun = false;
  let acceptLicenses = false;
  let allowUnpinned = false;
  let printPins = false;
  let force = false;
  let help = false;
  let cacheDir = defaultCacheDir;

  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--accept-licenses') {
      acceptLicenses = true;
    } else if (arg === '--allow-unpinned') {
      allowUnpinned = true;
    } else if (arg === '--print-pins') {
      printPins = true;
    } else if (arg === '--force') {
      force = true;
    } else if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg.startsWith('--corpus=')) {
      corpus = arg.slice('--corpus='.length).trim();
    } else if (arg.startsWith('--cache-dir=')) {
      const rawDir = arg.slice('--cache-dir='.length).trim();
      if (rawDir.length === 0) {
        throw new RangeError('Invalid --cache-dir value: path must be non-empty.');
      }
      cacheDir = path.resolve(REPO_ROOT, rawDir);
    } else {
      throw new RangeError(`Unknown option "${arg}". Pass --help for usage.`);
    }
  }

  if (corpus !== 'all' && getCorpusDescriptor(corpus) === undefined) {
    throw new RangeError(
      `Unknown corpus "${corpus}". Expected one of: ${CORPUS_IDS.join(', ')}, all.`,
    );
  }

  return {
    corpus,
    dryRun,
    acceptLicenses,
    allowUnpinned,
    printPins,
    force,
    help,
    cacheDir,
  };
}

/**
 * Resolve the list of CorpusDescriptor entries selected by `--corpus`.
 */
export function selectCorpora(corpusArg) {
  if (corpusArg === 'all') {
    return [...CORPUS_MANIFEST];
  }
  const descriptor = getCorpusDescriptor(corpusArg);
  if (descriptor === undefined) {
    throw new RangeError(
      `Unknown corpus "${corpusArg}". Expected one of: ${CORPUS_IDS.join(', ')}, all.`,
    );
  }
  return [descriptor];
}

/**
 * Resolve a safe destination file path strictly within `baseDir`.
 */
function resolveSafeCachePath(baseDir, relativeFilename) {
  if (
    typeof relativeFilename !== 'string' ||
    relativeFilename.length === 0 ||
    path.isAbsolute(relativeFilename) ||
    relativeFilename.includes('..')
  ) {
    throw new RangeError(`Unsafe corpus filename "${String(relativeFilename)}".`);
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, relativeFilename);
  if (!resolvedTarget.startsWith(`${resolvedBase}${path.sep}`)) {
    throw new RangeError(`Path traversal rejected for corpus filename "${relativeFilename}".`);
  }
  return resolvedTarget;
}

/**
 * Compute lowercase hex SHA-256 digest of a file on disk using Node `crypto`.
 */
export async function computeFileSha256(filePath) {
  return new Promise((resolvePromise, rejectPromise) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', rejectPromise);
    stream.on('end', () => resolvePromise(hash.digest('hex')));
  });
}

/**
 * Atomically write UTF-8 text via `<target>.<pid>.<ts>.tmp` followed by rename.
 */
export function atomicWriteTextFile(targetPath, content) {
  const dir = path.dirname(targetPath);
  mkdirSync(dir, { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(tmpPath, content, 'utf8');
    renameSync(tmpPath, targetPath);
  } catch (error) {
    if (existsSync(tmpPath)) {
      rmSync(tmpPath, { force: true });
    }
    throw error;
  }
}

/**
 * Build a deterministic dry-run download plan without performing any network or disk writes.
 */
export function buildFetchPlan(options) {
  const descriptors = selectCorpora(options.corpus);
  const resolvedCacheDir = path.resolve(options.cacheDir);

  return {
    cacheDir: resolvedCacheDir,
    dryRun: options.dryRun || !options.acceptLicenses,
    licenseAcceptanceMissing: !options.acceptLicenses,
    corpora: descriptors.map((descriptor) => {
      const targetDir = path.join(resolvedCacheDir, descriptor.cacheSubdir);
      const files = Object.entries(descriptor.downloadUrls).map(([filename, url]) => {
        const destPath = resolveSafeCachePath(targetDir, filename);
        const expectedSha256 = descriptor.sha256Checksums[filename] ?? PENDING_SHA256_PIN;
        return {
          filename,
          url,
          destPath,
          expectedSha256,
          alreadyCached: existsSync(destPath),
        };
      });
      return {
        id: descriptor.id,
        name: descriptor.name,
        pinnedRef: descriptor.pinnedRef,
        license: descriptor.license,
        licenseUrl: descriptor.licenseUrl,
        licenseNotice: descriptor.licenseNotice,
        redistributionAllowed: descriptor.redistributionAllowed,
        metricIds: [...descriptor.metricIds],
        targetDir,
        licenseAckPath: path.join(targetDir, LICENSE_ACK_FILENAME),
        files,
      };
    }),
  };
}

/**
 * Format a human-readable license & dry-run plan report.
 */
export function formatFetchPlan(plan) {
  const lines = [];
  lines.push('[fetch-corpora] SJ Cad Out-of-Git Benchmark Corpus Plan (ADR 011 §6)');
  lines.push(`  Cache root: ${plan.cacheDir}`);
  lines.push(
    `  Mode:       ${plan.licenseAcceptanceMissing ? 'DRY-RUN (license acceptance required — pass --accept-licenses to download)' : 'DRY-RUN (--dry-run)'}`,
  );
  lines.push('');

  for (const corpus of plan.corpora) {
    lines.push(`Corpus: ${corpus.id} — ${corpus.name}`);
    lines.push(`  Metrics:        ${corpus.metricIds.join(', ')}`);
    lines.push(`  Pinned ref:     ${corpus.pinnedRef}`);
    lines.push(`  License:        ${corpus.license}`);
    lines.push(`  License URL:    ${corpus.licenseUrl}`);
    lines.push(`  Git commit OK?: ${corpus.redistributionAllowed ? 'Public domain (kept out-of-git per ADR 011 §6)' : 'NO — redistribution prohibited, never commit to Git'}`);
    lines.push(`  Notice:         ${corpus.licenseNotice}`);
    lines.push(`  Target dir:     ${corpus.targetDir}`);
    lines.push(`  Files (${corpus.files.length}):`);
    for (const file of corpus.files) {
      const cacheTag = file.alreadyCached ? 'cached' : 'not cached';
      const pinTag = isValidSha256Hex(file.expectedSha256)
        ? `sha256=${file.expectedSha256.slice(0, 12)}...`
        : `sha256=${file.expectedSha256}`;
      lines.push(`    - ${file.filename} [${cacheTag}; ${pinTag}]`);
      lines.push(`      ${file.url}`);
    }
    lines.push('');
  }

  if (plan.licenseAcceptanceMissing) {
    lines.push(
      '[fetch-corpora] No files were downloaded. Review the license terms above and re-run with --accept-licenses to populate .corpus-cache/.',
    );
  } else {
    lines.push('[fetch-corpora] Dry-run complete. No network requests or filesystem writes performed.');
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Download a single URL to a temporary file, compute SHA-256, verify digest, and atomically rename.
 */
async function downloadVerifiedFile({
  url,
  destPath,
  expectedSha256,
  allowUnpinned,
  fetchImpl,
  stdout,
}) {
  const destDir = path.dirname(destPath);
  mkdirSync(destDir, { recursive: true });
  const tmpPath = `${destPath}.${process.pid}.${Date.now()}.tmp`;

  try {
    const response = await fetchImpl(url, { redirect: 'follow' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText} fetching ${url}`);
    }

    const hash = createHash('sha256');
    let bytesWritten = 0;

    if (response.body !== null && typeof response.body.getReader === 'function') {
      const nodeReadable = Readable.fromWeb(response.body);
      const out = createWriteStream(tmpPath);
      await new Promise((resolvePromise, rejectPromise) => {
        nodeReadable.on('data', (chunk) => {
          hash.update(chunk);
          bytesWritten += chunk.length;
        });
        nodeReadable.on('error', rejectPromise);
        out.on('error', rejectPromise);
        out.on('finish', resolvePromise);
        nodeReadable.pipe(out);
      });
    } else {
      const buffer = Buffer.from(await response.arrayBuffer());
      hash.update(buffer);
      bytesWritten = buffer.length;
      writeFileSync(tmpPath, buffer);
    }

    const observedSha256 = hash.digest('hex');

    if (expectedSha256 === PENDING_SHA256_PIN || !isValidSha256Hex(expectedSha256)) {
      if (!allowUnpinned) {
        throw new Error(
          `Checksum for "${path.basename(destPath)}" is unpinned (${expectedSha256}). ` +
            `Observed SHA-256: ${observedSha256}. Pin this digest in packages/kernel/src/bench/corpus-manifest.ts or pass --allow-unpinned to accept.`,
        );
      }
      stdout.write(
        `  [warn] unpinned checksum accepted (--allow-unpinned): ${path.basename(destPath)} sha256=${observedSha256}\n`,
      );
    } else if (observedSha256 !== expectedSha256.toLowerCase()) {
      throw new Error(
        `SHA-256 mismatch for "${path.basename(destPath)}": expected ${expectedSha256.toLowerCase()}, observed ${observedSha256}`,
      );
    }

    renameSync(tmpPath, destPath);
    return { bytesWritten, sha256: observedSha256 };
  } catch (error) {
    if (existsSync(tmpPath)) {
      rmSync(tmpPath, { force: true });
    }
    throw error;
  }
}

function has7zMagic(filePath) {
  try {
    const fd = openSync(filePath, 'r');
    try {
      const header = Buffer.alloc(6);
      const bytesRead = readSync(fd, header, 0, 6, 0);
      return bytesRead === 6 && header.equals(SEVEN_ZIP_MAGIC);
    } finally {
      closeSync(fd);
    }
  } catch {
    return false;
  }
}

/**
 * Determine available free disk bytes at the nearest existing ancestor of `targetPath`.
 */
export function getAvailableDiskBytes(targetPath) {
  let probe = path.resolve(targetPath);
  while (!existsSync(probe)) {
    const parent = path.dirname(probe);
    if (parent === probe) {
      break;
    }
    probe = parent;
  }
  const stats = statfsSync(probe);
  return Number(stats.bavail) * Number(stats.bsize);
}

/**
 * Enforce `>= 15 GB` free disk preflight when fetching `--corpus=all` (`A7` §4.1).
 */
export function assertDiskSpacePreflight(
  cacheDir,
  minBytes = ALL_CORPORA_MIN_FREE_DISK_BYTES,
  getFreeBytesImpl = getAvailableDiskBytes,
) {
  const freeBytes = getFreeBytesImpl(cacheDir);
  if (!Number.isFinite(freeBytes) || freeBytes < minBytes) {
    const freeGb = (freeBytes / (1024 ** 3)).toFixed(2);
    const reqGb = (minBytes / (1024 ** 3)).toFixed(1);
    throw new Error(
      `Insufficient free disk space in "${path.resolve(cacheDir)}": ${freeGb} GiB available, ` +
        `but --corpus=all requires at least ${reqGb} GiB free.`,
    );
  }
  return freeBytes;
}

/**
 * Build an entry filter restricting `fusion360-gallery` `r1.0.1.zip` extraction strictly to
 * test-split design IDs listed in `train_test.json["test"]` (saving disk space per A7 §4.1).
 */
export function buildFusionTestSplitFilter(trainTestJsonPath) {
  if (!existsSync(trainTestJsonPath)) {
    return null;
  }
  try {
    const parsed = JSON.parse(readFileSync(trainTestJsonPath, 'utf8'));
    if (!Array.isArray(parsed?.test) || parsed.test.length === 0) {
      return null;
    }
    const allowedIds = new Set(parsed.test.map((id) => String(id).trim()).filter((id) => id.length > 0));
    if (allowedIds.size === 0) {
      return null;
    }
    return (entryName) => {
      const ext = path.extname(entryName).toLowerCase();
      if (ext !== '.json' && ext !== '.step' && ext !== '.stp') {
        return false;
      }
      const base = path.basename(entryName, ext);
      return allowedIds.has(base);
    };
  } catch {
    return null;
  }
}

/**
 * Extract a ZIP archive via streaming system `unzip` (no full-file V8 `Buffer`, safe for `> 2 GiB`
 * archives like `r1.0.1.zip`), with strict Zip-Slip path containment and optional `entryFilter`.
 */
function extractZipViaSystemUnzip(zipPath, targetDir, options = {}) {
  const spawnSyncImpl = options.spawnSyncImpl ?? spawnSync;
  const entryFilter = typeof options.entryFilter === 'function' ? options.entryFilter : null;

  const listRes = spawnSyncImpl('unzip', ['-Z1', zipPath], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  if (listRes.status !== 0) {
    throw new Error(
      `Failed to list ZIP "${path.basename(zipPath)}" via unzip -Z1: ${listRes.stderr || listRes.error?.message || `exit ${String(listRes.status)}`}`,
    );
  }

  const allEntries = String(listRes.stdout ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.endsWith('/'));

  const selectedEntries = [];
  const extractedPaths = [];
  for (const entryName of allEntries) {
    if (entryFilter !== null && !entryFilter(entryName)) {
      continue;
    }
    const safeDestPath = resolveSafeCachePath(targetDir, entryName);
    selectedEntries.push(entryName);
    extractedPaths.push(safeDestPath);
  }

  if (selectedEntries.length === 0) {
    return [];
  }

  mkdirSync(targetDir, { recursive: true });

  if (entryFilter === null) {
    const extractRes = spawnSyncImpl('unzip', ['-o', '-q', zipPath, '-d', targetDir], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    if (extractRes.status !== 0) {
      throw new Error(
        `Failed to extract ZIP "${path.basename(zipPath)}" via unzip: ${extractRes.stderr || extractRes.error?.message || `exit ${String(extractRes.status)}`}`,
      );
    }
    return extractedPaths;
  }

  // Extract filtered entries in bounded argv chunks to stay well under OS ARG_MAX.
  const ARGV_CHUNK_SIZE = 200;
  for (let i = 0; i < selectedEntries.length; i += ARGV_CHUNK_SIZE) {
    const chunk = selectedEntries.slice(i, i + ARGV_CHUNK_SIZE);
    const extractRes = spawnSyncImpl('unzip', ['-o', '-q', zipPath, ...chunk, '-d', targetDir], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    if (extractRes.status !== 0) {
      throw new Error(
        `Failed to extract filtered entries from ZIP "${path.basename(zipPath)}" via unzip: ${extractRes.stderr || extractRes.error?.message || `exit ${String(extractRes.status)}`}`,
      );
    }
  }

  return extractedPaths;
}

/**
 * Zero-dependency ZIP archive extractor supporting stored (method 0) and deflate (method 8)
 * entries via Node built-in `zlib.inflateRawSync`, bypassing `readFileSync` automatically
 * when `stat.size > 512 MiB` (preventing V8 `ERR_FS_FILE_TOO_LARGE` on `> 2 GiB` ZIPs) via
 * streaming system `unzip`. Enforces strict Zip-Slip path containment inside `targetDir`.
 */
export function extractZipArchive(zipPath, targetDir, options = {}) {
  const streamThreshold = options.streamThresholdBytes ?? LARGE_ZIP_STREAM_THRESHOLD_BYTES;
  const entryFilter = typeof options.entryFilter === 'function' ? options.entryFilter : null;
  const stats = statSync(zipPath);

  if (stats.size > streamThreshold) {
    return extractZipViaSystemUnzip(zipPath, targetDir, options);
  }

  const buf = readFileSync(zipPath);
  const extracted = [];

  // Locate End of Central Directory (EOCD) signature 0x06054b50 from end of archive.
  const minEocdOffset = Math.max(0, buf.length - 65557);
  let eocdOffset = -1;
  for (let off = buf.length - 22; off >= minEocdOffset; off -= 1) {
    if (buf.readUInt32LE(off) === 0x06054b50) {
      eocdOffset = off;
      break;
    }
  }

  if (eocdOffset === -1) {
    return extractZipViaSystemUnzip(zipPath, targetDir, options);
  }

  const entryCount = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  if (entryCount === 0xffff || cdOffset === 0xffffffff) {
    // ZIP64 archive -> delegate to streaming system unzip
    return extractZipViaSystemUnzip(zipPath, targetDir, options);
  }

  let cursor = cdOffset;
  for (let idx = 0; idx < entryCount; idx += 1) {
    if (cursor + 46 > buf.length || buf.readUInt32LE(cursor) !== 0x02014b50) {
      return extractZipViaSystemUnzip(zipPath, targetDir, options);
    }
    const method = buf.readUInt16LE(cursor + 10);
    const compressedSize = buf.readUInt32LE(cursor + 20);
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const localHeaderOffset = buf.readUInt32LE(cursor + 42);
    const entryName = buf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    cursor += 46 + nameLen + extraLen + commentLen;

    if (entryName.endsWith('/')) {
      continue;
    }
    if (entryFilter !== null && !entryFilter(entryName)) {
      continue;
    }

    const safeDestPath = resolveSafeCachePath(targetDir, entryName);
    if (
      localHeaderOffset + 30 > buf.length ||
      buf.readUInt32LE(localHeaderOffset) !== 0x04034b50
    ) {
      return extractZipViaSystemUnzip(zipPath, targetDir, options);
    }
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buf.length) {
      return extractZipViaSystemUnzip(zipPath, targetDir, options);
    }
    const rawSlice = buf.subarray(dataStart, dataEnd);

    let payload;
    if (method === 0) {
      payload = rawSlice;
    } else if (method === 8) {
      payload = inflateRawSync(rawSlice);
    } else {
      return extractZipViaSystemUnzip(zipPath, targetDir, options);
    }

    mkdirSync(path.dirname(safeDestPath), { recursive: true });
    const tmpPath = `${safeDestPath}.${process.pid}.${Date.now()}.tmp`;
    try {
      writeFileSync(tmpPath, payload);
      renameSync(tmpPath, safeDestPath);
    } catch (error) {
      if (existsSync(tmpPath)) {
        rmSync(tmpPath, { force: true });
      }
      throw error;
    }
    extracted.push(safeDestPath);
  }

  return extracted;
}

const PYTHON_LIBARCHIVE_PROBE_SCRIPT = [
  'import ctypes, sys',
  'for name in ("libarchive.so.13", "libarchive.so", "libarchive.dylib"):',
  '    try:',
  '        lib = ctypes.CDLL(name)',
  '        lib.archive_read_new.restype = ctypes.c_void_p',
  '        lib.archive_read_support_format_7zip.argtypes = [ctypes.c_void_p]',
  '        lib.archive_read_support_format_7zip.restype = ctypes.c_int',
  '        lib.archive_read_free.argtypes = [ctypes.c_void_p]',
  '        a = lib.archive_read_new()',
  '        rc = lib.archive_read_support_format_7zip(a)',
  '        lib.archive_read_free(a)',
  '        if rc == 0:',
  '            sys.exit(0)',
  '    except OSError:',
  '        pass',
  'sys.exit(1)',
].join('\n');

const PYTHON_LIBARCHIVE_LIST_SCRIPT = [
  'import ctypes, sys',
  'archive_path = sys.argv[1].encode("utf-8")',
  'lib = None',
  'for name in ("libarchive.so.13", "libarchive.so", "libarchive.dylib"):',
  '    try:',
  '        lib = ctypes.CDLL(name); break',
  '    except OSError:',
  '        pass',
  'if lib is None:',
  '    sys.exit(1)',
  'lib.archive_read_new.restype = ctypes.c_void_p',
  'lib.archive_read_support_format_7zip.argtypes = [ctypes.c_void_p]',
  'lib.archive_read_support_filter_all.argtypes = [ctypes.c_void_p]',
  'lib.archive_read_open_filename.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_size_t]',
  'lib.archive_read_next_header.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_void_p)]',
  'lib.archive_entry_pathname.argtypes = [ctypes.c_void_p]',
  'lib.archive_entry_pathname.restype = ctypes.c_char_p',
  'lib.archive_entry_filetype.argtypes = [ctypes.c_void_p]',
  'lib.archive_entry_filetype.restype = ctypes.c_uint',
  'lib.archive_read_data_skip.argtypes = [ctypes.c_void_p]',
  'lib.archive_read_free.argtypes = [ctypes.c_void_p]',
  'a = lib.archive_read_new()',
  'lib.archive_read_support_format_7zip(a)',
  'lib.archive_read_support_filter_all(a)',
  'if lib.archive_read_open_filename(a, archive_path, 65536) != 0:',
  '    lib.archive_read_free(a); sys.exit(2)',
  'entry = ctypes.c_void_p()',
  'while lib.archive_read_next_header(a, ctypes.byref(entry)) == 0:',
  '    ft = lib.archive_entry_filetype(entry) & 0o170000',
  '    if ft == 0o100000:',
  '        p = lib.archive_entry_pathname(entry)',
  '        if p:',
  '            sys.stdout.write(p.decode("utf-8", errors="surrogateescape") + "\\n")',
  '    lib.archive_read_data_skip(a)',
  'lib.archive_read_free(a)',
].join('\n');

const PYTHON_LIBARCHIVE_EXTRACT_SCRIPT = [
  'import ctypes, os, sys',
  'archive_path = sys.argv[1].encode("utf-8")',
  'target_dir = os.path.abspath(sys.argv[2])',
  'list_file = sys.argv[3]',
  'with open(list_file, "r", encoding="utf-8") as fh:',
  '    wanted = set(line.strip() for line in fh if line.strip())',
  'lib = None',
  'for name in ("libarchive.so.13", "libarchive.so", "libarchive.dylib"):',
  '    try:',
  '        lib = ctypes.CDLL(name); break',
  '    except OSError:',
  '        pass',
  'if lib is None:',
  '    sys.exit(1)',
  'lib.archive_read_new.restype = ctypes.c_void_p',
  'lib.archive_read_support_format_7zip.argtypes = [ctypes.c_void_p]',
  'lib.archive_read_support_filter_all.argtypes = [ctypes.c_void_p]',
  'lib.archive_read_open_filename.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_size_t]',
  'lib.archive_read_next_header.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_void_p)]',
  'lib.archive_entry_pathname.argtypes = [ctypes.c_void_p]',
  'lib.archive_entry_pathname.restype = ctypes.c_char_p',
  'lib.archive_read_data.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_size_t]',
  'lib.archive_read_data.restype = ctypes.c_ssize_t',
  'lib.archive_read_data_skip.argtypes = [ctypes.c_void_p]',
  'lib.archive_read_free.argtypes = [ctypes.c_void_p]',
  'a = lib.archive_read_new()',
  'lib.archive_read_support_format_7zip(a)',
  'lib.archive_read_support_filter_all(a)',
  'if lib.archive_read_open_filename(a, archive_path, 65536) != 0:',
  '    lib.archive_read_free(a); sys.exit(2)',
  'buf = ctypes.create_string_buffer(65536)',
  'entry = ctypes.c_void_p()',
  'extracted = 0',
  'while extracted < len(wanted) and lib.archive_read_next_header(a, ctypes.byref(entry)) == 0:',
  '    p = lib.archive_entry_pathname(entry)',
  '    name = p.decode("utf-8", errors="surrogateescape") if p else ""',
  '    if name not in wanted:',
  '        lib.archive_read_data_skip(a)',
  '        continue',
  '    dest = os.path.abspath(os.path.join(target_dir, name))',
  '    if not (dest == target_dir or dest.startswith(target_dir + os.sep)):',
  '        lib.archive_read_free(a); sys.exit(3)',
  '    os.makedirs(os.path.dirname(dest), exist_ok=True)',
  '    with open(dest, "wb") as out:',
  '        while True:',
  '            n = lib.archive_read_data(a, buf, 65536)',
  '            if n < 0:',
  '                lib.archive_read_free(a); sys.exit(4)',
  '            if n == 0:',
  '                break',
  '            out.write(buf.raw[:n])',
  '    extracted += 1',
  'lib.archive_read_free(a)',
].join('\n');

/**
 * Probe available `.7z` extraction binary (`7z`, `7za`, `bsdtar`, or `python3` + `libarchive`).
 */
export function probe7zExtractorBinary(spawnSyncImpl = spawnSync) {
  for (const bin of ['7z', '7za', 'bsdtar']) {
    const res = spawnSyncImpl(bin, ['--help'], { encoding: 'utf8' });
    if (res.error === undefined && res.status !== null) {
      return bin;
    }
  }
  const pyRes = spawnSyncImpl('python3', ['-c', PYTHON_LIBARCHIVE_PROBE_SCRIPT], {
    encoding: 'utf8',
  });
  if (pyRes.error === undefined && pyRes.status === 0) {
    return 'python3-libarchive';
  }
  return null;
}

/**
 * Parse `7z l -slt` stdout into file entry paths (excluding directories and archive header).
 */
function parse7zSltEntries(stdoutText) {
  const entries = [];
  const sepIdx = stdoutText.indexOf('----------');
  const body = sepIdx !== -1 ? stdoutText.slice(sepIdx + 10) : stdoutText;
  const blocks = body.split(/\r?\n\r?\n/);

  for (const block of blocks) {
    let entryPath = null;
    let isFolder = false;
    for (const rawLine of block.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (line.startsWith('Path = ')) {
        entryPath = line.slice('Path = '.length).trim();
      } else if (line === 'Folder = +') {
        isFolder = true;
      } else if (line.startsWith('Attributes = ') && line.slice('Attributes = '.length).startsWith('D')) {
        isFolder = true;
      }
    }
    if (entryPath !== null && entryPath.length > 0 && !isFolder && !entryPath.endsWith('/')) {
      entries.push(entryPath);
    }
  }
  return entries;
}

/**
 * Selective `.7z` extractor (`7z` / `7za` / `bsdtar`) for `abc-step-1000` (`R14` §3.3, `A7` §4.1).
 * Deterministically sorts `.step`/`.stp` archive entries, validates every entry against Zip-Slip
 * containment inside `targetDir`, and extracts strictly the first `maxFiles` entries (default `1000`).
 */
export function extract7zArchive(archivePath, targetDir, options = {}) {
  const spawnSyncImpl = options.spawnSyncImpl ?? spawnSync;
  const maxFiles = options.maxFiles ?? 1000;
  const allowedExts = options.extensions
    ? new Set(options.extensions.map((e) => e.toLowerCase()))
    : STEP_EXTENSIONS_7Z;

  const bin = options.extractorBin ?? probe7zExtractorBinary(spawnSyncImpl);
  if (bin === null) {
    throw new Error(
      `No .7z extractor found (probed: 7z, 7za, bsdtar) while extracting "${path.basename(archivePath)}". ` +
        'Install p7zip-full (Linux), p7zip (macOS), or libarchive/bsdtar and retry.',
    );
  }

  let rawEntries;
  if (bin === 'python3-libarchive') {
    const listRes = spawnSyncImpl('python3', ['-c', PYTHON_LIBARCHIVE_LIST_SCRIPT, archivePath], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
    if (listRes.status !== 0) {
      throw new Error(
        `Failed to list .7z archive "${path.basename(archivePath)}" via python3-libarchive: ${listRes.stderr || listRes.error?.message || `exit ${String(listRes.status)}`}`,
      );
    }
    rawEntries = String(listRes.stdout ?? '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.endsWith('/'));
  } else if (bin === 'bsdtar') {
    const listRes = spawnSyncImpl(bin, ['-tf', archivePath], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
    if (listRes.status !== 0) {
      throw new Error(
        `Failed to list .7z archive "${path.basename(archivePath)}" via bsdtar: ${listRes.stderr || listRes.error?.message || `exit ${String(listRes.status)}`}`,
      );
    }
    rawEntries = String(listRes.stdout ?? '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.endsWith('/'));
  } else {
    const listRes = spawnSyncImpl(bin, ['l', '-slt', archivePath], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
    if (listRes.status !== 0) {
      throw new Error(
        `Failed to list .7z archive "${path.basename(archivePath)}" via ${bin}: ${listRes.stderr || listRes.error?.message || `exit ${String(listRes.status)}`}`,
      );
    }
    rawEntries = parse7zSltEntries(String(listRes.stdout ?? ''));
  }

  const matchingSorted = rawEntries
    .filter((entry) => allowedExts.has(path.extname(entry).toLowerCase()))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, maxFiles);

  if (matchingSorted.length === 0) {
    return [];
  }

  const extractedPaths = [];
  for (const entryName of matchingSorted) {
    const normalized = entryName.replaceAll('\\', '/');
    const safeDestPath = resolveSafeCachePath(targetDir, normalized);
    extractedPaths.push(safeDestPath);
  }

  mkdirSync(targetDir, { recursive: true });
  const listFilePath = path.join(
    targetDir,
    `.extract-7z-list.${process.pid}.${Date.now()}.tmp`,
  );

  try {
    writeFileSync(listFilePath, `${matchingSorted.join('\n')}\n`, 'utf8');
    const extractCmd = bin === 'python3-libarchive' ? 'python3' : bin;
    const args =
      bin === 'python3-libarchive'
        ? ['-c', PYTHON_LIBARCHIVE_EXTRACT_SCRIPT, archivePath, targetDir, listFilePath]
        : bin === 'bsdtar'
          ? ['-xf', archivePath, '-C', targetDir, '-T', listFilePath]
          : ['x', '-y', `-o${targetDir}`, archivePath, `@${listFilePath}`];
    const extractRes = spawnSyncImpl(extractCmd, args, {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    if (extractRes.status !== 0) {
      throw new Error(
        `Failed to extract .7z archive "${path.basename(archivePath)}" via ${bin}: ${extractRes.stderr || extractRes.error?.message || `exit ${String(extractRes.status)}`}`,
      );
    }
  } finally {
    if (existsSync(listFilePath)) {
      rmSync(listFilePath, { force: true });
    }
  }

  return extractedPaths;
}

/**
 * Scan cached corpus files and return verified 64-hex SHA-256 pins grouped by corpus ID.
 */
export async function collectVerifiedPins(plan) {
  const pins = {};
  for (const corpus of plan.corpora) {
    const corpusPins = {};
    for (const file of corpus.files) {
      if (existsSync(file.destPath)) {
        const sha256 = await computeFileSha256(file.destPath);
        if (isValidSha256Hex(sha256)) {
          corpusPins[file.filename] = sha256;
        }
      }
    }
    if (Object.keys(corpusPins).length > 0) {
      pins[corpus.id] = corpusPins;
    }
  }
  return pins;
}

/**
 * Execute the corpus fetcher (dry-run by default when `--accept-licenses` is omitted).
 */
export async function fetchCorpora(
  options,
  io = {
    stdout: process.stdout,
    stderr: process.stderr,
    fetchImpl: globalThis.fetch,
    nowIso: () => new Date().toISOString(),
  },
) {
  const stdout = io.stdout ?? process.stdout;
  const fetchImpl = io.fetchImpl ?? globalThis.fetch;
  const nowIso = io.nowIso ?? (() => new Date().toISOString());

  const plan = buildFetchPlan(options);

  // Standalone `--print-pins` without `--accept-licenses`: inspect existing cache without network calls.
  if (options.printPins && (options.dryRun || !options.acceptLicenses)) {
    const pins = await collectVerifiedPins(plan);
    stdout.write(`${JSON.stringify(pins, null, 2)}\n`);
    return {
      executed: false,
      dryRun: true,
      licenseAcceptanceMissing: !options.acceptLicenses,
      plan,
      downloaded: [],
      skippedExisting: [],
      pins,
    };
  }

  if (options.dryRun || !options.acceptLicenses) {
    stdout.write(formatFetchPlan(plan));
    return {
      executed: false,
      dryRun: true,
      licenseAcceptanceMissing: !options.acceptLicenses,
      plan,
      downloaded: [],
      skippedExisting: [],
    };
  }

  if (typeof fetchImpl !== 'function') {
    throw new Error('Global fetch() API is unavailable in this Node runtime.');
  }

  if (options.corpus === 'all' && io.skipDiskPreflight !== true) {
    assertDiskSpacePreflight(
      plan.cacheDir,
      ALL_CORPORA_MIN_FREE_DISK_BYTES,
      io.getFreeDiskBytes ?? getAvailableDiskBytes,
    );
  }

  const downloaded = [];
  const skippedExisting = [];

  for (const corpus of plan.corpora) {
    stdout.write(
      `[fetch-corpora] Downloading corpus "${corpus.id}" (${corpus.pinnedRef}) -> ${corpus.targetDir}\n`,
    );
    stdout.write(`  License accepted: ${corpus.license}\n`);
    mkdirSync(corpus.targetDir, { recursive: true });

    for (const file of corpus.files) {
      if (!options.force && existsSync(file.destPath)) {
        const existingSha256 = await computeFileSha256(file.destPath);
        const matchesPin =
          isValidSha256Hex(file.expectedSha256) &&
          existingSha256 === file.expectedSha256.toLowerCase();
        const unpinnedOk =
          (file.expectedSha256 === PENDING_SHA256_PIN || !isValidSha256Hex(file.expectedSha256)) &&
          options.allowUnpinned;

        if (matchesPin || unpinnedOk) {
          stdout.write(`  [cached] ${file.filename} (sha256=${existingSha256.slice(0, 12)}...)\n`);
          skippedExisting.push({ corpusId: corpus.id, filename: file.filename, sha256: existingSha256 });
          continue;
        }
      }

      stdout.write(`  [downloading] ${file.filename} <- ${file.url}\n`);
      const { bytesWritten, sha256 } = await downloadVerifiedFile({
        url: file.url,
        destPath: file.destPath,
        expectedSha256: file.expectedSha256,
        allowUnpinned: options.allowUnpinned,
        fetchImpl,
        stdout,
      });
      stdout.write(
        `  [verified] ${file.filename} (${bytesWritten} bytes, sha256=${sha256.slice(0, 12)}...)\n`,
      );
      downloaded.push({ corpusId: corpus.id, filename: file.filename, bytesWritten, sha256 });
    }

    const licenseAck = {
      corpusId: corpus.id,
      license: corpus.license,
      pinnedRef: corpus.pinnedRef,
      accepted: true,
      acceptedAtIso: nowIso(),
    };
    atomicWriteTextFile(corpus.licenseAckPath, `${JSON.stringify(licenseAck, null, 2)}\n`);
    stdout.write(`  [license-ack] wrote ${corpus.licenseAckPath}\n`);

    const descriptor = getCorpusDescriptor(corpus.id);
    for (const file of corpus.files) {
      const lowerName = file.filename.toLowerCase();
      if (lowerName.endsWith('.zip') && existsSync(file.destPath)) {
        let entryFilter = null;
        if (corpus.id === 'fusion360-gallery') {
          let trainTestPath = path.join(corpus.targetDir, 'train_test.json');
          if (!existsSync(trainTestPath)) {
            const metaExtracted = extractZipArchive(file.destPath, corpus.targetDir, {
              entryFilter: (name) => path.basename(name).toLowerCase() === 'train_test.json',
              spawnSyncImpl: io.spawnSyncImpl,
            });
            if (metaExtracted.length > 0 && existsSync(metaExtracted[0])) {
              trainTestPath = metaExtracted[0];
            }
          }
          entryFilter = buildFusionTestSplitFilter(trainTestPath);
        } else if (corpus.id === 'nist-mbe-pmi') {
          // Official NIST MBE PMI archive files that embed valid non-zero CAx-IF VOLUME_MEASURE GVPs
          // (covering CTC + FTC, AP242 + AP203, mm + inch units; other archive members omit GVPs,
          // write VOLUME_MEASURE(0.0), or carry NIST-documented exporter syntax quirks per README.txt).
          const NIST_VALID_GVP_MEMBERS = new Set([
            'nist-pmi-step-files/nist_ctc_01_asme1_ap242-e1.stp',
            'nist-pmi-step-files/nist_ctc_03_asme1_ap242-e2.stp',
            'nist-pmi-step-files/nist_ftc_06_asme1_ap242-e2.stp',
            'nist-pmi-step-files/ap203 with pmi/nist_ctc_05_asme1_ap203.stp',
            'nist-pmi-step-files/ap203 geometry only/nist_ftc_09_asme1_rd.stp',
          ]);
          entryFilter = (name) => NIST_VALID_GVP_MEMBERS.has(name.replaceAll('\\', '/').toLowerCase());
        }
        const extractedFiles = extractZipArchive(file.destPath, corpus.targetDir, {
          entryFilter: entryFilter ?? undefined,
          spawnSyncImpl: io.spawnSyncImpl,
        });
        stdout.write(
          `  [extracted] ${file.filename} -> ${extractedFiles.length} file(s) in ${corpus.targetDir}\n`,
        );
      } else if (lowerName.endsWith('.7z') && existsSync(file.destPath) && has7zMagic(file.destPath)) {
        const modelsDir =
          corpus.id === 'abc-step-1000' ? path.join(corpus.targetDir, 'models') : corpus.targetDir;
        const extractedFiles = extract7zArchive(file.destPath, modelsDir, {
          maxFiles: descriptor?.expectedModelCount ?? 1000,
          spawnSyncImpl: io.spawnSyncImpl,
        });
        stdout.write(
          `  [extracted] ${file.filename} -> ${extractedFiles.length} file(s) in ${modelsDir}\n`,
        );
      }
    }
  }

  let pins;
  if (options.printPins) {
    pins = await collectVerifiedPins(plan);
    stdout.write(`\n[fetch-corpora] Verified SHA-256 pins:\n${JSON.stringify(pins, null, 2)}\n`);
  }

  return {
    executed: true,
    dryRun: false,
    licenseAcceptanceMissing: false,
    plan,
    downloaded,
    skippedExisting,
    ...(pins !== undefined ? { pins } : {}),
  };
}

const isMainModule =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === SCRIPT_PATH;

if (isMainModule) {
  try {
    const parsed = parseFetchArgs(process.argv.slice(2));
    if (parsed.help) {
      process.stdout.write(USAGE_TEXT);
      process.exit(0);
    }
    await fetchCorpora(parsed);
  } catch (error) {
    process.stderr.write(
      `[fetch-corpora] ERROR: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  }
}
