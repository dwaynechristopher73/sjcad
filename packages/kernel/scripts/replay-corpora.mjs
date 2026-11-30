#!/usr/bin/env node

/**
 * SJ Cad Out-of-Git External Corpus Replay Harness (ADR 011 §6, ADR 021 §4, R14 §3)
 *
 * Evaluates locally cached external benchmark corpora in `.corpus-cache/`:
 *   - `X-03` (`nist-mbe-pmi`): Imports cached NIST STEP AP242 models via `OcctWasmBRepKernel.importStep`,
 *     checks `isValidShape`, compares volume against embedded CAx-IF validation properties (`<= 1e-6` rel),
 *     records surface area & centroid diagnostics, and asserts `P-13 = 0` after every model.
 *   - `F-02` (`fusion360-gallery`): Translates real Autodesk Fusion 360 Gallery `r1.0.1`
 *     `{ sequence, entities }` JSON via pure-TS `fusion-gallery-translator.ts` into brand-new OCCT
 *     geometry (`replayedShapeId !== refShapeId`), compares body count and volume against ground-truth
 *     Fusion STEP (`<= 1e-5` rel, `>= 99%` valid, `0` crashes, `0` leaked handles) in `50`-model
 *     subprocess chunks (`30 s` parent SIGKILL, `1.5 GB` RSS recycle, `<= 2.5 GB` hard RSS cap).
 *   - `X-05` (`abc-step-1000`): Imports cached ABC STEP models in `50`-model subprocess chunks
 *     verifying `>= 99%` valid + tessellation, `0` crashes, `<= 2.5 GB` RSS, and `0` leaked handles.
 *   - `MG-5` (`voron-2.4`): Real multi-part Voron 2.4r2 STEP assembly import latency (`P-14 <= 60 s`),
 *     peak RSS (`P-12 <= 2.5 GB`), and `P-13 = 0`.
 *
 * Zero-Fabrication Rule:
 *   When a corpus is not cached locally, it is reported honestly as unmeasured
 *   (`status: 'skipped'`, `result: null`, exit `0`, `0` network calls) and NEVER emits a
 *   `MetricResult` or writes a summary JSON file.
 */

import { spawn, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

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
  DEFAULT_CORPUS_CACHE_DIR,
  LICENSE_ACK_FILENAME,
  computeRelativeError,
  getCorpusDescriptor,
  isValidSha256Hex,
  parseStepValidationProperties,
} = await import('../src/bench/corpus-manifest.ts');
const { getMetricSpec } = await import('../src/bench/metric-registry.ts');
const {
  RSS_HARD_CAP_BYTES,
  RSS_RECYCLE_WATERMARK_BYTES,
  countStepSolidBodies,
  evaluateSingleAbcModel,
  evaluateSingleFusionDesign,
  measureLeakedHandles,
} = await import('./replay-corpora-worker.mjs');

export { countStepSolidBodies };

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const SCRIPT_DIR = path.dirname(SCRIPT_PATH);
const KERNEL_DIR = path.resolve(SCRIPT_DIR, '..');
const REPO_ROOT = path.resolve(KERNEL_DIR, '../..');
const DEFAULT_WORKER_SCRIPT_PATH = path.join(SCRIPT_DIR, 'replay-corpora-worker.mjs');
const DEFAULT_SUMMARY_DIR = path.join(REPO_ROOT, 'docs', 'benchmarks', 'corpora');

export const SKIPPED_NOT_CACHED_REASON = 'corpus not cached — run npm run bench:fetch-corpora';
export const DEFAULT_CHUNK_SIZE = 50;
export const DEFAULT_CONCURRENCY = 4;
export const DEFAULT_MODEL_TIMEOUT_MS = 30_000;
export const EXTENDED_MODEL_TIMEOUT_MS = 60_000;

const STEP_EXTENSIONS = new Set(['.stp', '.step']);
const X03_MAX_VOL_REL_ERROR = 1e-6;
const F02_MIN_PASS_PCT = 99;
const X05_MIN_PASS_PCT = 99;
const X05_DEFAULT_MAX_MODELS = 1000;
const VORON_MAX_IMPORT_MS = 60_000;
const VORON_MAX_RSS_BYTES = RSS_HARD_CAP_BYTES;

function hasValidLicenseAck(corpusDir, descriptor) {
  const ackPath = path.join(corpusDir, LICENSE_ACK_FILENAME);
  if (!existsSync(ackPath)) {
    return false;
  }
  try {
    const parsed = JSON.parse(readFileSync(ackPath, 'utf8'));
    return (
      parsed !== null &&
      typeof parsed === 'object' &&
      parsed.accepted === true &&
      parsed.corpusId === descriptor.id &&
      parsed.license === descriptor.license &&
      parsed.pinnedRef === descriptor.pinnedRef
    );
  } catch {
    return false;
  }
}

function areManifestChecksumsPinned(descriptor) {
  const values = Object.values(descriptor.sha256Checksums);
  return values.length > 0 && values.every((sha) => isValidSha256Hex(sha));
}

/** Recursively collect files with matching lowercase extensions, sorted deterministically. */
function collectFilesByExtensions(rootDir, extensions) {
  if (!existsSync(rootDir)) {
    return [];
  }
  const files = [];
  const walk = (dir) => {
    const entries = readdirSync(dir).sort();
    for (const entry of entries) {
      if (entry.startsWith('.') || entry.endsWith('.tmp')) {
        continue;
      }
      const fullPath = path.join(dir, entry);
      const stats = statSync(fullPath);
      if (stats.isDirectory()) {
        walk(fullPath);
      } else {
        const ext = path.extname(entry).toLowerCase();
        if (extensions.has(ext)) {
          files.push(fullPath);
        }
      }
    }
  };
  walk(rootDir);
  return files;
}

/** Lazily load and initialize the headless OCCT WASM kernel. */
async function initKernel() {
  const { createOcctWasmKernel } = await import('../src/adapter/occt-wasm-kernel.ts');
  return createOcctWasmKernel();
}

function makeSkippedEntry(corpusId, metricId) {
  return {
    corpusId,
    metricId,
    status: 'skipped',
    skipped: SKIPPED_NOT_CACHED_REASON,
    result: null,
    leakedHandles: 0,
    crashes: 0,
    details: [],
  };
}

function euclideanDistance3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function resolveGitShortSha() {
  const res = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  if (res.status === 0 && typeof res.stdout === 'string' && res.stdout.trim().length > 0) {
    return res.stdout.trim();
  }
  return 'unknown';
}

function atomicWriteJson(targetPath, payload) {
  mkdirSync(path.dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    renameSync(tmpPath, targetPath);
  } catch (error) {
    if (existsSync(tmpPath)) {
      rmSync(tmpPath, { force: true });
    }
    throw error;
  }
}

/**
 * Build a compact, zero-CAD-asset `CorpusReplaySummaryV1` (`R14` §3.5) for a measured corpus.
 * Returns `null` if the entry was skipped or produced no `MetricResult`.
 */
export function buildCorpusReplaySummary(entry, context = {}) {
  if (entry.status !== 'measured' || entry.result === null) {
    return null;
  }
  const descriptor = getCorpusDescriptor(entry.corpusId);
  if (descriptor === undefined) {
    throw new RangeError(`Unknown corpusId "${String(entry.corpusId)}" for summary emission.`);
  }
  const cacheDir = path.resolve(context.cacheDir ?? path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR));
  const corpusDir = path.join(cacheDir, descriptor.cacheSubdir);
  const hostClass = context.hostClass === 'ci' ? 'ci' : 'desktop';
  const commit =
    typeof context.commit === 'string' && context.commit.trim().length > 0
      ? context.commit.trim()
      : resolveGitShortSha();
  const generatedAtIso =
    typeof context.generatedAtIso === 'string' && context.generatedAtIso.trim().length > 0
      ? context.generatedAtIso.trim()
      : new Date().toISOString();

  return {
    schemaVersion: '1.0.0',
    corpusId: entry.corpusId,
    metricId: entry.metricId,
    pinnedRef: descriptor.pinnedRef,
    manifestChecksumsPinned: areManifestChecksumsPinned(descriptor),
    licenseAccepted: hasValidLicenseAck(corpusDir, descriptor),
    commit,
    generatedAtIso,
    hostClass,
    totalModels: entry.result.testCount ?? entry.details.length,
    passedModels: entry.result.passedTestCount ?? 0,
    crashes: entry.crashes ?? 0,
    leakedHandles: entry.leakedHandles,
    result: entry.result,
  };
}

/**
 * Run one chunk (`files[0..k-1]`) inside isolated Node child processes, enforcing:
 *   - Parent `SIGKILL` per-model watchdog (`modelTimeoutMs`, default `30 s`)
 *   - Early RSS recycle (`1.5 GB`) and hard RSS cap (`2.5 GB`)
 *   - Crash / abort recovery: increments `crashes += 1` and resumes at `failedIndex + 1`
 */
async function executeSingleChunkInSubprocesses({
  mode,
  corpusDir,
  files,
  modelTimeoutMs,
  rssRecycleBytes,
  rssHardCapBytes,
  workerScriptPath,
  unitScaleToMm,
  coordinateSpace,
  symmetricDistanceMode,
}) {
  const details = new Array(files.length);
  let cursor = 0;
  let crashes = 0;
  let leakedHandles = 0;
  let peakRssBytes = 0;
  let rssCapExceeded = false;
  let childSpawns = 0;
  let recycles = 0;

  while (cursor < files.length) {
    childSpawns += 1;
    const startOffset = cursor;
    const outcome = await new Promise((resolvePromise) => {
      const child = spawn(process.execPath, [workerScriptPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let stdoutBuffer = '';
      let stderrText = '';
      let activeIndex = null;
      let lastCompletedIndex = startOffset - 1;
      let recycledAtNextIndex = null;
      let timedOut = false;
      let timer = null;

      const armWatchdog = () => {
        if (timer !== null) {
          clearTimeout(timer);
        }
        timer = setTimeout(() => {
          timedOut = true;
          try {
            child.kill('SIGKILL');
          } catch {
            // Child already exited
          }
        }, modelTimeoutMs);
      };

      const clearWatchdog = () => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
      };

      const handleLine = (rawLine) => {
        const line = rawLine.trim();
        if (line.length === 0) {
          return;
        }
        let msg;
        try {
          msg = JSON.parse(line);
        } catch {
          return;
        }

        if (msg.event === 'start' && typeof msg.index === 'number') {
          activeIndex = msg.index;
          armWatchdog();
        } else if (msg.event === 'done' && typeof msg.index === 'number') {
          details[msg.index] = msg.detail;
          lastCompletedIndex = Math.max(lastCompletedIndex, msg.index);
          activeIndex = null;
          if (typeof msg.leakedHandles === 'number' && msg.leakedHandles > leakedHandles) {
            leakedHandles = msg.leakedHandles;
          }
          if (msg.crash === true) {
            crashes += 1;
          }
          if (typeof msg.rssBytes === 'number' && msg.rssBytes > peakRssBytes) {
            peakRssBytes = msg.rssBytes;
          }
          if (msg.rssCapExceeded === true) {
            rssCapExceeded = true;
          }
          armWatchdog();
        } else if (msg.event === 'recycle' && typeof msg.nextIndex === 'number') {
          recycledAtNextIndex = msg.nextIndex;
          recycles += 1;
          if (typeof msg.rssBytes === 'number' && msg.rssBytes > peakRssBytes) {
            peakRssBytes = msg.rssBytes;
          }
          if (msg.rssCapExceeded === true) {
            rssCapExceeded = true;
          }
        } else if (msg.event === 'chunk_done') {
          if (typeof msg.peakRssBytes === 'number' && msg.peakRssBytes > peakRssBytes) {
            peakRssBytes = msg.peakRssBytes;
          }
        }
      };

      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk) => {
        stdoutBuffer += chunk;
        let nlIdx = stdoutBuffer.indexOf('\n');
        while (nlIdx !== -1) {
          const line = stdoutBuffer.slice(0, nlIdx);
          stdoutBuffer = stdoutBuffer.slice(nlIdx + 1);
          handleLine(line);
          nlIdx = stdoutBuffer.indexOf('\n');
        }
      });

      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk) => {
        stderrText += chunk;
      });

      child.on('error', (err) => {
        clearWatchdog();
        resolvePromise({
          code: 1,
          signal: null,
          timedOut,
          activeIndex,
          lastCompletedIndex,
          recycledAtNextIndex,
          stderrText: `${stderrText}\n${err.message}`.trim(),
        });
      });

      child.on('close', (code, signal) => {
        clearWatchdog();
        if (stdoutBuffer.trim().length > 0) {
          handleLine(stdoutBuffer);
          stdoutBuffer = '';
        }
        resolvePromise({
          code,
          signal,
          timedOut,
          activeIndex,
          lastCompletedIndex,
          recycledAtNextIndex,
          stderrText: stderrText.trim(),
        });
      });

      // Arm initial watchdog covering worker startup + first model
      armWatchdog();

      const jobPayload = {
        mode,
        corpusDir,
        files,
        startOffset,
        rssRecycleBytes,
        rssHardCapBytes,
        unitScaleToMm,
        coordinateSpace,
        symmetricDistanceMode,
      };
      child.stdin.end(JSON.stringify(jobPayload));
    });

    if (outcome.recycledAtNextIndex !== null && outcome.code === 0 && !outcome.timedOut) {
      cursor = Math.max(outcome.recycledAtNextIndex, outcome.lastCompletedIndex + 1);
      continue;
    }

    if (outcome.code === 0 && outcome.signal === null && !outcome.timedOut) {
      if (outcome.lastCompletedIndex >= files.length - 1) {
        cursor = files.length;
        break;
      }
      // Child exited 0 prematurely without completing all items: advance past next item as crash
      const missingIndex = outcome.lastCompletedIndex + 1;
      const relPath = path.relative(corpusDir, files[missingIndex]).replaceAll('\\', '/');
      crashes += 1;
      details[missingIndex] = {
        file: relPath,
        valid: false,
        replayed: false,
        pass: false,
        crashOrTimeout: true,
        error: 'Worker exited prematurely before completing model',
      };
      cursor = missingIndex + 1;
      continue;
    }

    // Timeout (SIGKILL) or crash/abort inside child: record honest failure & resume at failedIndex + 1
    const failedIndex =
      outcome.activeIndex !== null
        ? outcome.activeIndex
        : Math.min(files.length - 1, Math.max(startOffset, outcome.lastCompletedIndex + 1));
    const relPath = path.relative(corpusDir, files[failedIndex]).replaceAll('\\', '/');
    crashes += 1;
    const reason = outcome.timedOut
      ? `MODEL_TIMEOUT_${Math.round(modelTimeoutMs / 1000)}S`
      : outcome.signal !== null
        ? `WORKER_SIGNAL_${outcome.signal}`
        : `WORKER_EXIT_${String(outcome.code)}${outcome.stderrText ? `: ${outcome.stderrText.slice(0, 240)}` : ''}`;

    details[failedIndex] = {
      file: relPath,
      valid: false,
      replayed: false,
      triangleCount: 0,
      pass: false,
      crashOrTimeout: true,
      error: reason,
    };
    cursor = failedIndex + 1;
  }

  return {
    details,
    crashes,
    leakedHandles,
    peakRssBytes,
    rssCapExceeded,
    childSpawns,
    recycles,
  };
}

/**
 * Orchestrate chunked subprocess replay (`CHUNK_SIZE = 50`, bounded `--concurrency=4`).
 */
export async function runSubprocessChunkedReplay({
  mode,
  corpusDir,
  files,
  chunkSize = DEFAULT_CHUNK_SIZE,
  concurrency = DEFAULT_CONCURRENCY,
  modelTimeoutMs = DEFAULT_MODEL_TIMEOUT_MS,
  rssRecycleBytes = RSS_RECYCLE_WATERMARK_BYTES,
  rssHardCapBytes = RSS_HARD_CAP_BYTES,
  workerScriptPath = DEFAULT_WORKER_SCRIPT_PATH,
  unitScaleToMm = 10,
  coordinateSpace = 'auto',
  symmetricDistanceMode = 'halfLength',
}) {
  const safeChunkSize = Math.max(1, Math.floor(chunkSize));
  const safeConcurrency = Math.max(1, Math.floor(concurrency));

  const chunks = [];
  for (let start = 0; start < files.length; start += safeChunkSize) {
    chunks.push({
      chunkIndex: chunks.length,
      start,
      files: files.slice(start, start + safeChunkSize),
    });
  }

  const chunkResults = new Array(chunks.length);
  let nextChunkPos = 0;

  const workerLoop = async () => {
    while (nextChunkPos < chunks.length) {
      const myPos = nextChunkPos;
      nextChunkPos += 1;
      const chunk = chunks[myPos];
      chunkResults[myPos] = await executeSingleChunkInSubprocesses({
        mode,
        corpusDir,
        files: chunk.files,
        modelTimeoutMs,
        rssRecycleBytes,
        rssHardCapBytes,
        workerScriptPath,
        unitScaleToMm,
        coordinateSpace,
        symmetricDistanceMode,
      });
    }
  };

  const runnerCount = Math.min(safeConcurrency, chunks.length);
  await Promise.all(Array.from({ length: runnerCount }, () => workerLoop()));

  const details = [];
  let crashes = 0;
  let leakedHandles = 0;
  let peakRssBytes = 0;
  let rssCapExceeded = false;
  let childSpawns = 0;
  let recycles = 0;

  for (const res of chunkResults) {
    details.push(...res.details);
    crashes += res.crashes;
    if (res.leakedHandles > leakedHandles) {
      leakedHandles = res.leakedHandles;
    }
    if (res.peakRssBytes > peakRssBytes) {
      peakRssBytes = res.peakRssBytes;
    }
    if (res.rssCapExceeded) {
      rssCapExceeded = true;
    }
    childSpawns += res.childSpawns;
    recycles += res.recycles;
  }

  return {
    details,
    crashes,
    leakedHandles,
    peakRssBytes,
    rssCapExceeded,
    chunkCount: chunks.length,
    childSpawns,
    recycles,
  };
}

/**
 * X-03 Evaluator: NIST MBE PMI CTC/FTC/STC STEP AP242 import & CAx-IF validation comparison.
 * Gates strictly on `valid && volumeRelError <= 1e-6`, records `surfaceAreaRelError` and
 * `centroidErrorMm` diagnostics, and verifies `P-13 = 0` after every model.
 */
export async function replayNistMbePmi(options = {}) {
  const cacheDir = path.resolve(options.cacheDir ?? path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR));
  const descriptor = getCorpusDescriptor('nist-mbe-pmi');
  const corpusDir = path.join(cacheDir, descriptor.cacheSubdir);
  const stepFiles = collectFilesByExtensions(corpusDir, STEP_EXTENSIONS);

  if (stepFiles.length === 0) {
    return makeSkippedEntry('nist-mbe-pmi', 'X-03');
  }

  const ownedKernel = options.kernel === undefined;
  const kernel = options.kernel ?? (await initKernel());
  const details = [];
  let validCount = 0;
  let passedCount = 0;
  let comparedCount = 0;
  let maxVolumeRelError = 0;
  let maxSurfaceAreaRelError = null;
  let maxCentroidErrorMm = null;
  let maxLeakedHandles = 0;
  let hadInvalidOrMissingRef = false;

  try {
    for (const filePath of stepFiles) {
      const relPath = path.relative(corpusDir, filePath).replaceAll('\\', '/');
      const stepText = readFileSync(filePath, 'utf8');
      const validation = parseStepValidationProperties(stepText);

      let shapeId = null;
      let detail;
      try {
        shapeId = kernel.importStep(stepText);
        const valid = kernel.isValidShape(shapeId);
        const measuredVolume = kernel.getVolume(shapeId);
        const measuredSurfaceArea = kernel.getSurfaceArea(shapeId);
        const measuredCentroid = kernel.getCenterOfMass(shapeId);
        if (valid) {
          validCount += 1;
        }

        const expectedVolume = validation.volumeMm3;
        const expectedSurfaceArea = validation.surfaceAreaMm2;
        const expectedCentroid = validation.centroidMm;

        const surfaceAreaRelError =
          expectedSurfaceArea !== null
            ? computeRelativeError(measuredSurfaceArea, expectedSurfaceArea)
            : null;
        if (
          surfaceAreaRelError !== null &&
          Number.isFinite(surfaceAreaRelError) &&
          (maxSurfaceAreaRelError === null || surfaceAreaRelError > maxSurfaceAreaRelError)
        ) {
          maxSurfaceAreaRelError = surfaceAreaRelError;
        }

        const centroidErrorMm =
          expectedCentroid !== null
            ? euclideanDistance3(measuredCentroid, expectedCentroid)
            : null;
        if (
          centroidErrorMm !== null &&
          Number.isFinite(centroidErrorMm) &&
          (maxCentroidErrorMm === null || centroidErrorMm > maxCentroidErrorMm)
        ) {
          maxCentroidErrorMm = centroidErrorMm;
        }

        if (expectedVolume === null) {
          hadInvalidOrMissingRef = true;
          detail = {
            file: relPath,
            valid,
            measuredVolume,
            expectedVolume: null,
            primaryVolumeMm3: validation.primaryVolumeMm3,
            totalVolumeMm3: validation.totalVolumeMm3,
            volumeRelError: null,
            measuredSurfaceArea,
            expectedSurfaceArea,
            surfaceAreaRelError,
            measuredCentroid,
            expectedCentroid,
            centroidErrorMm,
            rawEntityCount: validation.rawEntityCount,
            pass: false,
            error: 'Missing embedded CAx-IF VOLUME_MEASURE validation property',
          };
        } else {
          comparedCount += 1;
          const volumeRelError = computeRelativeError(measuredVolume, expectedVolume);
          if (volumeRelError > maxVolumeRelError) {
            maxVolumeRelError = volumeRelError;
          }
          const modelPass = valid && volumeRelError <= X03_MAX_VOL_REL_ERROR;
          if (modelPass) {
            passedCount += 1;
          } else {
            hadInvalidOrMissingRef = true;
          }

          detail = {
            file: relPath,
            valid,
            measuredVolume,
            expectedVolume,
            primaryVolumeMm3: validation.primaryVolumeMm3,
            totalVolumeMm3: validation.totalVolumeMm3,
            volumeRelError,
            measuredSurfaceArea,
            expectedSurfaceArea,
            surfaceAreaRelError,
            measuredCentroid,
            expectedCentroid,
            centroidErrorMm,
            rawEntityCount: validation.rawEntityCount,
            pass: modelPass,
          };
        }
      } catch (error) {
        hadInvalidOrMissingRef = true;
        detail = {
          file: relPath,
          valid: false,
          measuredVolume: null,
          expectedVolume: validation.volumeMm3,
          primaryVolumeMm3: validation.primaryVolumeMm3,
          totalVolumeMm3: validation.totalVolumeMm3,
          volumeRelError: null,
          surfaceAreaRelError: null,
          centroidErrorMm: null,
          rawEntityCount: validation.rawEntityCount,
          pass: false,
          error: error instanceof Error ? error.message : String(error),
        };
      } finally {
        if (shapeId !== null) {
          kernel.releaseShape(shapeId);
        }
      }

      const modelLeaks = measureLeakedHandles(kernel);
      if (modelLeaks > maxLeakedHandles) {
        maxLeakedHandles = modelLeaks;
      }
      if (modelLeaks > 0) {
        hadInvalidOrMissingRef = true;
        if (detail.pass) {
          passedCount -= 1;
        }
        detail = {
          ...detail,
          pass: false,
          leakedHandles: modelLeaks,
          error: detail.error
            ? `${detail.error}; P-13 leak: ${modelLeaks}`
            : `P-13 handle leak: ${modelLeaks}`,
        };
      }
      details.push(detail);
    }

    const leakedHandles = Math.max(maxLeakedHandles, measureLeakedHandles(kernel));
    const totalCount = stepFiles.length;
    const reportedValue =
      comparedCount > 0 && Number.isFinite(maxVolumeRelError)
        ? Number(maxVolumeRelError.toPrecision(6))
        : 1;
    const pass =
      totalCount > 0 &&
      validCount === totalCount &&
      passedCount === totalCount &&
      !hadInvalidOrMissingRef &&
      reportedValue <= X03_MAX_VOL_REL_ERROR &&
      leakedHandles === 0;

    const areaNote =
      maxSurfaceAreaRelError !== null
        ? `; max area rel ${maxSurfaceAreaRelError.toExponential(2)}`
        : '';
    const centroidNote =
      maxCentroidErrorMm !== null
        ? `; max centroid ${maxCentroidErrorMm.toExponential(2)} mm`
        : '';

    const spec = getMetricSpec('X-03');
    const result = {
      id: 'X-03',
      value: reportedValue,
      pass,
      unit: spec?.unit ?? 'ratio',
      testCount: totalCount,
      passedTestCount: passedCount,
      notes: `${passedCount}/${totalCount} valid NIST STEP models; max vol rel ${reportedValue.toExponential(2)}${areaNote}${centroidNote}; ${leakedHandles} leaked handles`,
    };

    return {
      corpusId: 'nist-mbe-pmi',
      metricId: 'X-03',
      status: 'measured',
      result,
      leakedHandles,
      crashes: 0,
      details,
    };
  } finally {
    if (ownedKernel) {
      kernel.dispose();
    }
  }
}

function selectFusionStepFiles(corpusDir) {
  const allStepFiles = collectFilesByExtensions(corpusDir, STEP_EXTENSIONS);
  const trainTestPath = path.join(corpusDir, 'train_test.json');
  if (!existsSync(trainTestPath) || allStepFiles.length === 0) {
    return allStepFiles;
  }
  try {
    const parsed = JSON.parse(readFileSync(trainTestPath, 'utf8'));
    if (!Array.isArray(parsed?.test) || parsed.test.length === 0) {
      return allStepFiles;
    }
    const testIds = new Set(parsed.test.map((id) => String(id).trim()));
    const filtered = allStepFiles.filter((filePath) => {
      const base = path.basename(filePath, path.extname(filePath));
      return testIds.has(base);
    });
    return filtered.length > 0 ? filtered : allStepFiles;
  } catch {
    return allStepFiles;
  }
}

/**
 * F-02 Evaluator: Real Fusion 360 Gallery test-split replay (`replayedShapeId !== refShapeId`,
 * body count parity, volume rel `<= 1e-5`, `>= 99%` valid, `0` crashes, `0` leaked handles).
 *
 * Uses `50`-model subprocess chunks (`30 s` parent SIGKILL, `1.5 GB` RSS recycle, `<= 2.5 GB` cap)
 * by default; retains fast in-process execution when `options.kernel` is injected in unit tests.
 */
export async function replayFusion360Gallery(options = {}) {
  const cacheDir = path.resolve(options.cacheDir ?? path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR));
  const descriptor = getCorpusDescriptor('fusion360-gallery');
  const corpusDir = path.join(cacheDir, descriptor.cacheSubdir);
  const discoveredStepFiles = selectFusionStepFiles(corpusDir);
  const stepFiles =
    typeof options.maxModels === 'number'
      ? discoveredStepFiles.slice(0, options.maxModels)
      : discoveredStepFiles;

  if (stepFiles.length === 0) {
    return makeSkippedEntry('fusion360-gallery', 'F-02');
  }

  let details = [];
  let crashes = 0;
  let leakedHandles = 0;
  let peakRssBytes = process.memoryUsage().rss;
  let rssCapExceeded = false;
  let childSpawns = 0;
  let recycles = 0;

  if (options.kernel !== undefined && options.forceSubprocess !== true) {
    for (const stepPath of stepFiles) {
      const outcome = evaluateSingleFusionDesign(options.kernel, stepPath, corpusDir, {
        unitScaleToMm: options.unitScaleToMm,
        coordinateSpace: options.coordinateSpace,
        symmetricDistanceMode: options.symmetricDistanceMode,
      });
      details.push(outcome.detail);
      if (outcome.leakedHandles > leakedHandles) {
        leakedHandles = outcome.leakedHandles;
      }
    }
    leakedHandles = Math.max(leakedHandles, measureLeakedHandles(options.kernel));
  } else {
    const chunked = await runSubprocessChunkedReplay({
      mode: 'fusion',
      corpusDir,
      files: stepFiles,
      chunkSize: options.chunkSize ?? DEFAULT_CHUNK_SIZE,
      concurrency: options.concurrency ?? DEFAULT_CONCURRENCY,
      modelTimeoutMs: options.modelTimeoutMs ?? DEFAULT_MODEL_TIMEOUT_MS,
      rssRecycleBytes: options.rssRecycleBytes ?? RSS_RECYCLE_WATERMARK_BYTES,
      rssHardCapBytes: options.rssHardCapBytes ?? RSS_HARD_CAP_BYTES,
      workerScriptPath: options.workerScriptPath ?? DEFAULT_WORKER_SCRIPT_PATH,
      unitScaleToMm: options.unitScaleToMm ?? 10,
      coordinateSpace: options.coordinateSpace ?? 'auto',
      symmetricDistanceMode: options.symmetricDistanceMode ?? 'halfLength',
    });
    details = chunked.details;
    crashes = chunked.crashes;
    leakedHandles = chunked.leakedHandles;
    peakRssBytes = chunked.peakRssBytes;
    rssCapExceeded = chunked.rssCapExceeded;
    childSpawns = chunked.childSpawns;
    recycles = chunked.recycles;
  }

  let passedCount = 0;
  let replayedCount = 0;
  let maxVolumeRelError = 0;
  for (const d of details) {
    if (d?.replayed === true) {
      replayedCount += 1;
    }
    if (typeof d?.volumeRelError === 'number' && Number.isFinite(d.volumeRelError)) {
      if (d.volumeRelError > maxVolumeRelError) {
        maxVolumeRelError = d.volumeRelError;
      }
    }
    if (d?.pass === true && d?.replayed === true) {
      passedCount += 1;
    }
  }

  const totalCount = stepFiles.length;
  const passPct = Number(((passedCount / totalCount) * 100).toFixed(2));
  const pass =
    totalCount > 0 &&
    passPct >= F02_MIN_PASS_PCT &&
    passedCount <= replayedCount &&
    crashes === 0 &&
    !rssCapExceeded &&
    leakedHandles === 0;
  const spec = getMetricSpec('F-02');
  const peakRssGb = Number((peakRssBytes / (1024 ** 3)).toFixed(3));

  const result = {
    id: 'F-02',
    value: passPct,
    pass,
    unit: spec?.unit ?? 'pct',
    testCount: totalCount,
    passedTestCount: passedCount,
    notes: `${passedCount}/${totalCount} Fusion designs replayed & valid (${passPct}%; replayed=${replayedCount}; max vol rel ${maxVolumeRelError.toExponential(2)}; ${crashes} crashes; peakRSS=${peakRssGb}GB; ${leakedHandles} leaked handles)`,
  };

  return {
    corpusId: 'fusion360-gallery',
    metricId: 'F-02',
    status: 'measured',
    result,
    replayedCount,
    crashes,
    leakedHandles,
    peakRssBytes,
    childSpawns,
    recycles,
    details,
  };
}

/**
 * X-05 Evaluator: ABC 1,000-model STEP sample import, validity, tessellation, 0 crashes, 0 leaks.
 *
 * Executes in `50`-model subprocess chunks (`30 s` parent SIGKILL, `1.5 GB` RSS recycle,
 * `<= 2.5 GB` hard RSS cap) by default; retains fast in-process execution when `options.kernel`
 * is injected in unit tests.
 */
export async function replayAbcStep1000(options = {}) {
  const cacheDir = path.resolve(options.cacheDir ?? path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR));
  const maxModels = options.maxModels ?? X05_DEFAULT_MAX_MODELS;
  const descriptor = getCorpusDescriptor('abc-step-1000');
  const corpusDir = path.join(cacheDir, descriptor.cacheSubdir);
  const allStepFiles = collectFilesByExtensions(corpusDir, STEP_EXTENSIONS);
  const stepFiles = allStepFiles.slice(0, maxModels);

  if (stepFiles.length === 0) {
    return makeSkippedEntry('abc-step-1000', 'X-05');
  }

  let details = [];
  let crashes = 0;
  let leakedHandles = 0;
  let peakRssBytes = process.memoryUsage().rss;
  let rssCapExceeded = false;
  let childSpawns = 0;
  let recycles = 0;

  if (options.kernel !== undefined && options.forceSubprocess !== true) {
    for (const filePath of stepFiles) {
      const outcome = evaluateSingleAbcModel(options.kernel, filePath, corpusDir);
      details.push(outcome.detail);
      if (outcome.crash) {
        crashes += 1;
      }
      if (outcome.leakedHandles > leakedHandles) {
        leakedHandles = outcome.leakedHandles;
      }
    }
    leakedHandles = Math.max(leakedHandles, measureLeakedHandles(options.kernel));
  } else {
    const chunked = await runSubprocessChunkedReplay({
      mode: 'abc',
      corpusDir,
      files: stepFiles,
      chunkSize: options.chunkSize ?? DEFAULT_CHUNK_SIZE,
      concurrency: options.concurrency ?? DEFAULT_CONCURRENCY,
      modelTimeoutMs: options.modelTimeoutMs ?? DEFAULT_MODEL_TIMEOUT_MS,
      rssRecycleBytes: options.rssRecycleBytes ?? RSS_RECYCLE_WATERMARK_BYTES,
      rssHardCapBytes: options.rssHardCapBytes ?? RSS_HARD_CAP_BYTES,
      workerScriptPath: options.workerScriptPath ?? DEFAULT_WORKER_SCRIPT_PATH,
    });
    details = chunked.details;
    crashes = chunked.crashes;
    leakedHandles = chunked.leakedHandles;
    peakRssBytes = chunked.peakRssBytes;
    rssCapExceeded = chunked.rssCapExceeded;
    childSpawns = chunked.childSpawns;
    recycles = chunked.recycles;
  }

  const passedCount = details.filter((d) => d?.pass === true).length;
  const healedCount = details.filter((d) => d?.healed === true && d?.pass === true).length;
  const relativeTessCount = details.filter((d) => d?.usedRelativeTessellation === true).length;
  const totalCount = stepFiles.length;
  const passPct = Number(((passedCount / totalCount) * 100).toFixed(2));
  const pass =
    totalCount > 0 &&
    passPct >= X05_MIN_PASS_PCT &&
    crashes === 0 &&
    !rssCapExceeded &&
    leakedHandles === 0;
  const spec = getMetricSpec('X-05');
  const peakRssGb = Number((peakRssBytes / (1024 ** 3)).toFixed(3));

  const result = {
    id: 'X-05',
    value: passPct,
    pass,
    unit: spec?.unit ?? 'pct',
    testCount: totalCount,
    passedTestCount: passedCount,
    notes: `${passedCount}/${totalCount} ABC STEP models valid & tessellated (${passPct}%; healed=${healedCount}; relativeTess=${relativeTessCount}); ${crashes} crashes; peakRSS=${peakRssGb}GB; ${leakedHandles} leaked handles`,
  };

  return {
    corpusId: 'abc-step-1000',
    metricId: 'X-05',
    status: 'measured',
    result,
    crashes,
    leakedHandles,
    peakRssBytes,
    childSpawns,
    recycles,
    details,
  };
}

/**
 * MG-5 Evaluator: Real out-of-git `GPL-3.0-only` Voron 2.4r2 STEP assembly import benchmark.
 * Self-contained inside `packages/kernel` (zero cross-package imports, zero network calls).
 * When `.corpus-cache/voron-2.4/` is absent or lacks a valid `.license-ack.json`, returns
 * honest `status: 'skipped'` (`result: null`, `leakedHandles: 0`).
 */
export async function replayVoron24Assembly(options = {}) {
  const cacheDir = path.resolve(options.cacheDir ?? path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR));
  const descriptor = getCorpusDescriptor('voron-2.4');
  const corpusDir = path.join(cacheDir, descriptor.cacheSubdir);
  const stepFiles = collectFilesByExtensions(corpusDir, STEP_EXTENSIONS);

  if (stepFiles.length === 0 || !hasValidLicenseAck(corpusDir, descriptor)) {
    return makeSkippedEntry('voron-2.4', 'P-14');
  }

  const ownedKernel = options.kernel === undefined;
  const kernel = options.kernel ?? (await initKernel());
  const details = [];
  let totalImportMs = 0;
  let peakRssBytes = process.memoryUsage().rss;
  let allValid = true;
  let oomOrBudgetExceeded = false;
  let totalPartCount = 0;
  let totalTriangles = 0;
  let crashes = 0;

  try {
    for (const filePath of stepFiles) {
      const relPath = path.relative(corpusDir, filePath).replaceAll('\\', '/');
      const stepText = readFileSync(filePath, 'utf8');
      const partCount = countStepSolidBodies(stepText);
      totalPartCount += partCount;

      let shapeId = null;
      const t0 = performance.now();
      try {
        shapeId = kernel.importStep(stepText);
        const importMs = performance.now() - t0;
        totalImportMs += importMs;

        const valid = kernel.isValidShape(shapeId);
        const mesh = kernel.tessellate(shapeId, {
          linearDeflection: 0.1,
          angularDeflection: 0.5,
        });
        const triangleCount = mesh.triangleCount;
        totalTriangles += triangleCount;

        const rssNow = process.memoryUsage().rss;
        if (rssNow > peakRssBytes) {
          peakRssBytes = rssNow;
        }
        const exceedsRss = rssNow > VORON_MAX_RSS_BYTES;
        if (exceedsRss) {
          oomOrBudgetExceeded = true;
        }
        if (!valid || triangleCount === 0 || exceedsRss) {
          allValid = false;
        }

        details.push({
          file: relPath,
          partCount,
          valid,
          importMs: Number(importMs.toFixed(3)),
          triangleCount,
          peakRssBytes: rssNow,
          pass: valid && triangleCount > 0 && importMs <= VORON_MAX_IMPORT_MS && !exceedsRss,
        });
      } catch (error) {
        const importMs = performance.now() - t0;
        totalImportMs += importMs;
        allValid = false;
        const msg = error instanceof Error ? error.message : String(error);
        if (/out of memory|oom|memory access out of bounds|allocation failed|abort/i.test(msg)) {
          oomOrBudgetExceeded = true;
          crashes += 1;
        }
        details.push({
          file: relPath,
          partCount,
          valid: false,
          importMs: Number(importMs.toFixed(3)),
          triangleCount: 0,
          peakRssBytes: process.memoryUsage().rss,
          pass: false,
          error: msg,
        });
      } finally {
        if (shapeId !== null) {
          kernel.releaseShape(shapeId);
        }
      }
    }

    const leakedHandles = measureLeakedHandles(kernel);
    const reportedMs = Number(totalImportMs.toFixed(3));
    const peakRssGb = Number((peakRssBytes / (1024 ** 3)).toFixed(3));
    const pass =
      stepFiles.length > 0 &&
      allValid &&
      !oomOrBudgetExceeded &&
      crashes === 0 &&
      reportedMs <= VORON_MAX_IMPORT_MS &&
      peakRssBytes <= VORON_MAX_RSS_BYTES &&
      leakedHandles === 0;

    const spec = getMetricSpec('P-14');
    const result = {
      id: 'P-14',
      value: reportedMs,
      pass,
      unit: spec?.unit ?? 'ms',
      testCount: stepFiles.length,
      passedTestCount: details.filter((d) => d.pass).length,
      notes: `MG-5 Voron 2.4: ${totalPartCount} solid bodies, ${totalTriangles} tris, import=${reportedMs}ms (<=60000ms), peakRSS=${peakRssGb}GB (<=2.5GB), ${leakedHandles} leaked handles`,
    };

    return {
      corpusId: 'voron-2.4',
      metricId: 'P-14',
      status: 'measured',
      result,
      crashes,
      leakedHandles,
      peakRssBytes,
      details,
    };
  } finally {
    if (ownedKernel) {
      kernel.dispose();
    }
  }
}

/**
 * Run replay evaluators across selected corpora (`all` by default).
 *
 * Guarantees Zero-Fabrication: uncached corpora are recorded strictly as `skipped`
 * and NEVER emit a `MetricResult` or summary JSON file.
 */
export async function replayAllCachedCorpora(options = {}) {
  const cacheDir = path.resolve(options.cacheDir ?? path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR));
  const targetCorpus = options.corpus ?? 'all';
  if (targetCorpus !== 'all' && !CORPUS_IDS.includes(targetCorpus)) {
    throw new RangeError(
      `Unknown corpus "${targetCorpus}". Expected one of: ${CORPUS_IDS.join(', ')}, all.`,
    );
  }

  const runners = [
    { id: 'fusion360-gallery', fn: replayFusion360Gallery },
    { id: 'nist-mbe-pmi', fn: replayNistMbePmi },
    { id: 'abc-step-1000', fn: replayAbcStep1000 },
    { id: 'voron-2.4', fn: replayVoron24Assembly },
  ].filter((runner) => targetCorpus === 'all' || runner.id === targetCorpus);

  const entries = [];
  const results = [];
  const writtenSummaries = [];
  let verifyFailed = false;

  for (const runner of runners) {
    const entry = await runner.fn({
      cacheDir,
      kernel: options.kernel,
      maxModels: options.maxModels,
      chunkSize: options.chunkSize,
      concurrency: options.concurrency,
      modelTimeoutMs: options.modelTimeoutMs,
      rssRecycleBytes: options.rssRecycleBytes,
      rssHardCapBytes: options.rssHardCapBytes,
      workerScriptPath: options.workerScriptPath,
      forceSubprocess: options.forceSubprocess,
      unitScaleToMm: options.unitScaleToMm,
      coordinateSpace: options.coordinateSpace,
      symmetricDistanceMode: options.symmetricDistanceMode,
    });
    entries.push(entry);

    if (entry.status === 'measured' && entry.result !== null) {
      results.push(entry.result);
      const spec = getMetricSpec(entry.result.id);
      if (entry.leakedHandles > 0 || (spec?.gate === 'verify' && !entry.result.pass)) {
        verifyFailed = true;
      }

      if (options.writeSummary === true) {
        const summaryDir = path.resolve(options.summaryDir ?? DEFAULT_SUMMARY_DIR);
        const summaryPayload = buildCorpusReplaySummary(entry, {
          cacheDir,
          hostClass: options.hostClass,
          commit: options.commit,
          generatedAtIso: options.generatedAtIso,
        });
        if (summaryPayload !== null) {
          const outPath = path.join(summaryDir, `${entry.corpusId}-summary.json`);
          atomicWriteJson(outPath, summaryPayload);
          writtenSummaries.push(outPath);
        }
      }
    }
  }

  return {
    cacheDir,
    entries,
    results,
    writtenSummaries,
    verifyFailed,
  };
}

export function parseReplayArgs(argv) {
  let corpus = 'all';
  let cacheDir = path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR);
  let json = false;
  let help = false;
  let writeSummary = false;
  let summaryDir = DEFAULT_SUMMARY_DIR;
  let concurrency = DEFAULT_CONCURRENCY;
  let chunkSize = DEFAULT_CHUNK_SIZE;
  let modelTimeoutMs = DEFAULT_MODEL_TIMEOUT_MS;
  let hostClass = 'desktop';

  for (const arg of argv) {
    if (arg === '--json') {
      json = true;
    } else if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--write-summary') {
      writeSummary = true;
    } else if (arg.startsWith('--write-summary=')) {
      const rawDir = arg.slice('--write-summary='.length).trim();
      if (rawDir.length === 0) {
        throw new RangeError('Invalid --write-summary=<dir> value: path must be non-empty.');
      }
      writeSummary = true;
      summaryDir = path.resolve(REPO_ROOT, rawDir);
    } else if (arg.startsWith('--corpus=')) {
      corpus = arg.slice('--corpus='.length).trim();
    } else if (arg.startsWith('--cache-dir=')) {
      const rawDir = arg.slice('--cache-dir='.length).trim();
      if (rawDir.length === 0) {
        throw new RangeError('Invalid --cache-dir value: path must be non-empty.');
      }
      cacheDir = path.resolve(REPO_ROOT, rawDir);
    } else if (arg.startsWith('--concurrency=')) {
      const val = Number(arg.slice('--concurrency='.length).trim());
      if (!Number.isInteger(val) || val < 1) {
        throw new RangeError(`Invalid --concurrency value: "${arg}"`);
      }
      concurrency = val;
    } else if (arg.startsWith('--chunk-size=')) {
      const val = Number(arg.slice('--chunk-size='.length).trim());
      if (!Number.isInteger(val) || val < 1) {
        throw new RangeError(`Invalid --chunk-size value: "${arg}"`);
      }
      chunkSize = val;
    } else if (arg.startsWith('--model-timeout-ms=')) {
      const val = Number(arg.slice('--model-timeout-ms='.length).trim());
      if (!Number.isFinite(val) || val < 100) {
        throw new RangeError(`Invalid --model-timeout-ms value: "${arg}"`);
      }
      modelTimeoutMs = val;
    } else if (arg.startsWith('--host-class=')) {
      const val = arg.slice('--host-class='.length).trim();
      if (val !== 'desktop' && val !== 'ci') {
        throw new RangeError(`Invalid --host-class value "${val}". Expected "desktop" or "ci".`);
      }
      hostClass = val;
    } else {
      throw new RangeError(`Unknown option "${arg}". Pass --help for usage.`);
    }
  }

  return {
    corpus,
    cacheDir,
    json,
    help,
    writeSummary,
    summaryDir,
    concurrency,
    chunkSize,
    modelTimeoutMs,
    hostClass,
  };
}

const isMainModule =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === SCRIPT_PATH;

if (isMainModule) {
  try {
    const parsed = parseReplayArgs(process.argv.slice(2));
    if (parsed.help) {
      process.stdout.write(
        `Usage: node packages/kernel/scripts/replay-corpora.mjs [--corpus=${CORPUS_IDS.join('|')}|all] [--cache-dir=<path>] [--concurrency=4] [--chunk-size=50] [--model-timeout-ms=30000] [--write-summary[=<dir>]] [--host-class=desktop|ci] [--json]\n`,
      );
      process.exit(0);
    }

    const summary = await replayAllCachedCorpora({
      corpus: parsed.corpus,
      cacheDir: parsed.cacheDir,
      writeSummary: parsed.writeSummary,
      summaryDir: parsed.summaryDir,
      concurrency: parsed.concurrency,
      chunkSize: parsed.chunkSize,
      modelTimeoutMs: parsed.modelTimeoutMs,
      hostClass: parsed.hostClass,
    });

    if (parsed.json) {
      process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    } else {
      for (const entry of summary.entries) {
        if (entry.status === 'skipped') {
          process.stdout.write(
            `[replay-corpora] ${entry.corpusId} (${entry.metricId}): SKIPPED (${entry.skipped})\n`,
          );
        } else if (entry.result !== null) {
          const status = entry.result.pass ? 'PASS' : 'FAIL';
          process.stdout.write(
            `[replay-corpora] ${entry.corpusId} (${entry.metricId}): ${entry.result.value} ${entry.result.unit} [${status}] (${entry.result.notes})\n`,
          );
        }
      }
      for (const outPath of summary.writtenSummaries) {
        process.stdout.write(`[replay-corpora] wrote summary: ${outPath}\n`);
      }
    }

    if (summary.verifyFailed) {
      process.exit(1);
    }
  } catch (error) {
    process.stderr.write(
      `[replay-corpora] ERROR: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  }
}
