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
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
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
  '  --force                           Re-download files even if already present and verified in cache',
  '  --help, -h                        Show this help message',
  '',
].join('\n');

/**
 * Parse CLI arguments for fetch-corpora.mjs.
 */
export function parseFetchArgs(argv, defaultCacheDir = path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR)) {
  let corpus = 'all';
  let dryRun = false;
  let acceptLicenses = false;
  let allowUnpinned = false;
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

/**
 * Zero-dependency ZIP archive extractor supporting stored (method 0) and deflate (method 8)
 * entries via Node built-in `zlib.inflateRawSync`, with `unzip -o` fallback for unsupported
 * ZIP variants. Enforces strict Zip-Slip path containment inside `targetDir`.
 */
export function extractZipArchive(zipPath, targetDir) {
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

  const runUnzipFallback = () => {
    const res = spawnSync('unzip', ['-o', '-q', zipPath, '-d', targetDir], { encoding: 'utf8' });
    if (res.status !== 0) {
      throw new Error(
        `Failed to extract ZIP "${path.basename(zipPath)}" via unzip fallback: ${res.stderr || res.error?.message || `exit ${String(res.status)}`}`,
      );
    }
    return extracted;
  };

  if (eocdOffset === -1) {
    return runUnzipFallback();
  }

  const entryCount = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  if (entryCount === 0xffff || cdOffset === 0xffffffff) {
    // ZIP64 archive -> delegate to system unzip fallback
    return runUnzipFallback();
  }

  let cursor = cdOffset;
  for (let idx = 0; idx < entryCount; idx += 1) {
    if (cursor + 46 > buf.length || buf.readUInt32LE(cursor) !== 0x02014b50) {
      return runUnzipFallback();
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

    const safeDestPath = resolveSafeCachePath(targetDir, entryName);
    if (
      localHeaderOffset + 30 > buf.length ||
      buf.readUInt32LE(localHeaderOffset) !== 0x04034b50
    ) {
      return runUnzipFallback();
    }
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buf.length) {
      return runUnzipFallback();
    }
    const rawSlice = buf.subarray(dataStart, dataEnd);

    let payload;
    if (method === 0) {
      payload = rawSlice;
    } else if (method === 8) {
      payload = inflateRawSync(rawSlice);
    } else {
      return runUnzipFallback();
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

    for (const file of corpus.files) {
      if (file.filename.toLowerCase().endsWith('.zip') && existsSync(file.destPath)) {
        const extractedFiles = extractZipArchive(file.destPath, corpus.targetDir);
        stdout.write(
          `  [extracted] ${file.filename} -> ${extractedFiles.length} file(s) in ${corpus.targetDir}\n`,
        );
      }
    }
  }

  return {
    executed: true,
    dryRun: false,
    licenseAcceptanceMissing: false,
    plan,
    downloaded,
    skippedExisting,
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
