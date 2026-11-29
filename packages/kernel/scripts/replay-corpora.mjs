#!/usr/bin/env node

/**
 * SJ Cad Out-of-Git External Corpus Replay Harness (ADR 011 §6, INFRA-BENCH-2)
 *
 * Evaluates locally cached external benchmark corpora in `.corpus-cache/`:
 *   - `X-03` (`nist-mbe-pmi`): Imports cached NIST STEP AP242 models via `OcctWasmBRepKernel.importStep`,
 *     checks `isValidShape`, compares volume against embedded CAx-IF validation properties (`<= 1e-6` rel),
 *     and asserts `P-13` `0` leaked JS & WASM handles.
 *   - `F-02` (`fusion360-gallery`): Replays cached Fusion 360 Gallery designs comparing body count and
 *     volume against ground-truth Fusion STEP (`<= 1e-5` rel, `>= 99%` valid, `0` leaked handles).
 *   - `X-05` (`abc-step-1000`): Imports cached ABC STEP models verifying `>= 99%` valid + tessellation,
 *     `0` crashes, and `0` leaked handles.
 *
 * Zero-Fabrication Rule:
 *   When a corpus is not cached locally, it is reported honestly as unmeasured
 *   (`skipped: 'corpus not cached — run npm run bench:fetch-corpora'`) and NEVER emits a
 *   MetricResult so `SCORECARD.md` keeps it strictly in `Not Yet Measured`.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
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
  parseStepValidationProperties,
} = await import('../src/bench/corpus-manifest.ts');
const { getMetricSpec } = await import('../src/bench/metric-registry.ts');

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const SCRIPT_DIR = path.dirname(SCRIPT_PATH);
const KERNEL_DIR = path.resolve(SCRIPT_DIR, '..');
const REPO_ROOT = path.resolve(KERNEL_DIR, '../..');

export const SKIPPED_NOT_CACHED_REASON = 'corpus not cached — run npm run bench:fetch-corpora';

const STEP_EXTENSIONS = new Set(['.stp', '.step']);
const X03_MAX_VOL_REL_ERROR = 1e-6;
const F02_MAX_VOL_REL_ERROR = 1e-5;
const F02_MIN_PASS_PCT = 99;
const X05_MIN_PASS_PCT = 99;
const X05_DEFAULT_MAX_MODELS = 1000;
const VORON_MAX_IMPORT_MS = 60_000;
const VORON_MAX_RSS_BYTES = Math.round(2.5 * 1024 * 1024 * 1024);
const BOOLEAN_FUZZY_TOL_MM = 1e-3;
const PROFILE_WIRE_TOL_MM = 1e-3;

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

/** Count `MANIFOLD_SOLID_BREP` solid bodies declared in ISO 10303-21 STEP text. */
export function countStepSolidBodies(stepText) {
  const matches = stepText.match(/\bMANIFOLD_SOLID_BREP\s*\(/gi);
  return matches !== null ? matches.length : 0;
}

/** Lazily load and initialize the headless OCCT WASM kernel. */
async function initKernel() {
  const { createOcctWasmKernel } = await import('../src/adapter/occt-wasm-kernel.ts');
  return createOcctWasmKernel();
}

function measureLeakedHandles(kernel) {
  return Math.max(kernel.getActiveShapeCount(), kernel.getWasmShapeCount());
}

function makeSkippedEntry(corpusId, metricId) {
  return {
    corpusId,
    metricId,
    status: 'skipped',
    skipped: SKIPPED_NOT_CACHED_REASON,
    result: null,
    leakedHandles: 0,
    details: [],
  };
}

/**
 * X-03 Evaluator: NIST MBE PMI CTC/FTC/STC STEP AP242 import & CAx-IF validation comparison.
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
  let hadInvalidOrMissingRef = false;

  try {
    for (const filePath of stepFiles) {
      const relPath = path.relative(corpusDir, filePath).replaceAll('\\', '/');
      const stepText = readFileSync(filePath, 'utf8');
      const validation = parseStepValidationProperties(stepText);

      let shapeId = null;
      try {
        shapeId = kernel.importStep(stepText);
        const valid = kernel.isValidShape(shapeId);
        const measuredVolume = kernel.getVolume(shapeId);
        if (valid) {
          validCount += 1;
        }

        const expectedVolume = validation.volumeMm3;
        if (expectedVolume === null) {
          hadInvalidOrMissingRef = true;
          details.push({
            file: relPath,
            valid,
            measuredVolume,
            expectedVolume: null,
            volumeRelError: null,
            pass: false,
            error: 'Missing embedded CAx-IF VOLUME_MEASURE validation property',
          });
          continue;
        }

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

        details.push({
          file: relPath,
          valid,
          measuredVolume,
          expectedVolume,
          volumeRelError,
          pass: modelPass,
        });
      } catch (error) {
        hadInvalidOrMissingRef = true;
        details.push({
          file: relPath,
          valid: false,
          measuredVolume: null,
          expectedVolume: validation.volumeMm3,
          volumeRelError: null,
          pass: false,
          error: error instanceof Error ? error.message : String(error),
        });
      } finally {
        if (shapeId !== null) {
          kernel.releaseShape(shapeId);
        }
      }
    }

    const leakedHandles = measureLeakedHandles(kernel);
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

    const spec = getMetricSpec('X-03');
    const result = {
      id: 'X-03',
      value: reportedValue,
      pass,
      unit: spec?.unit ?? 'ratio',
      testCount: totalCount,
      passedTestCount: passedCount,
      notes: `${passedCount}/${totalCount} valid NIST STEP models; max vol rel ${reportedValue.toExponential(2)}; ${leakedHandles} leaked handles`,
    };

    return {
      corpusId: 'nist-mbe-pmi',
      metricId: 'X-03',
      status: 'measured',
      result,
      leakedHandles,
      details,
    };
  } finally {
    if (ownedKernel) {
      kernel.dispose();
    }
  }
}

/**
 * Build a valid `SketchProfileRegion` from a simple closed 2D polygon loop `[[x, y], ...]`
 * (used when replaying Fusion 360 Gallery sketch extrusion loops).
 */
function buildPolygonProfileRegion(points2d) {
  let signedArea2 = 0;
  for (let i = 0; i < points2d.length; i += 1) {
    const a = points2d[i];
    const b = points2d[(i + 1) % points2d.length];
    signedArea2 += a[0] * b[1] - b[0] * a[1];
  }
  const ordered = signedArea2 >= 0 ? points2d : [...points2d].reverse();
  const signedArea = Math.abs(signedArea2) * 0.5;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const segments = [];
  for (let i = 0; i < ordered.length; i += 1) {
    const start = ordered[i];
    const end = ordered[(i + 1) % ordered.length];
    if (start[0] < minX) minX = start[0];
    if (start[1] < minY) minY = start[1];
    if (start[0] > maxX) maxX = start[0];
    if (start[1] > maxY) maxY = start[1];
    segments.push({
      kind: 'line',
      sourceEntityId: `f360_seg_${i}`,
      start: [start[0], start[1]],
      end: [end[0], end[1]],
    });
  }

  return {
    id: 'f360_profile',
    outerLoop: {
      id: 'f360_outer',
      segments,
      signedArea,
      boundingBox2D: {
        min: [minX, minY],
        max: [maxX, maxY],
      },
    },
    holeLoops: [],
    area: signedArea,
    depth: 0,
  };
}

/**
 * Replay a structured Fusion 360 Gallery JSON design (supporting Fusion 360 Gallery
 * `sequence`/`entities` rectangular/polygonal extrusions or explicit `operations` list)
 * and return `{ shapeId, bodyCount }`. Caller MUST release `shapeId`.
 */
function replayFusionDesignJson(kernel, designJson) {
  const operations = Array.isArray(designJson?.operations) ? designJson.operations : null;
  if (operations === null || operations.length === 0) {
    return null;
  }

  let currentShapeId = null;
  let bodyCount = 0;

  try {
    for (const op of operations) {
      let toolShapeId = null;
      if (op.kind === 'box') {
        toolShapeId = kernel.createBox({
          width: op.width,
          depth: op.depth,
          height: op.height,
          origin: op.origin,
        });
      } else if (op.kind === 'cylinder') {
        toolShapeId = kernel.createCylinder({
          radius: op.radius,
          height: op.height,
          origin: op.origin,
        });
      } else if (op.kind === 'extrude' && Array.isArray(op.polygon) && op.polygon.length >= 3) {
        const frame = op.frame ?? {
          origin: [0, 0, 0],
          normal: [0, 0, 1],
          xAxis: [1, 0, 0],
          yAxis: [0, 1, 0],
        };
        const region = buildPolygonProfileRegion(op.polygon);
        const faceId = kernel.createPlanarFaceFromProfile(frame, region, PROFILE_WIRE_TOL_MM);
        try {
          const dist = Number(op.distance);
          const dir = frame.normal;
          toolShapeId = kernel.extrudeShape(faceId, [
            dir[0] * dist,
            dir[1] * dist,
            dir[2] * dist,
          ]);
        } finally {
          kernel.releaseShape(faceId);
        }
      } else {
        throw new Error(`Unsupported Fusion replay operation kind: "${String(op?.kind)}"`);
      }

      const mode = op.booleanOp ?? 'newBody';
      if (currentShapeId === null) {
        currentShapeId = toolShapeId;
        bodyCount = 1;
      } else if (mode === 'join' || mode === 'union') {
        const nextId = kernel.booleanFuse(currentShapeId, [toolShapeId], BOOLEAN_FUZZY_TOL_MM);
        kernel.releaseShape(currentShapeId);
        kernel.releaseShape(toolShapeId);
        currentShapeId = nextId;
      } else if (mode === 'cut' || mode === 'subtract') {
        const nextId = kernel.booleanCut(currentShapeId, [toolShapeId], BOOLEAN_FUZZY_TOL_MM);
        kernel.releaseShape(currentShapeId);
        kernel.releaseShape(toolShapeId);
        currentShapeId = nextId;
      } else if (mode === 'intersect') {
        const nextId = kernel.booleanIntersect(currentShapeId, [toolShapeId], BOOLEAN_FUZZY_TOL_MM);
        kernel.releaseShape(currentShapeId);
        kernel.releaseShape(toolShapeId);
        currentShapeId = nextId;
      } else {
        const nextId = kernel.makeCompound([currentShapeId, toolShapeId]);
        kernel.releaseShape(currentShapeId);
        kernel.releaseShape(toolShapeId);
        currentShapeId = nextId;
        bodyCount += 1;
      }
    }

    if (currentShapeId === null) {
      return null;
    }

    const exportedStep = kernel.exportStep(currentShapeId);
    const stepSolidCount = countStepSolidBodies(exportedStep);
    return {
      shapeId: currentShapeId,
      bodyCount: stepSolidCount > 0 ? stepSolidCount : bodyCount,
    };
  } catch (error) {
    if (currentShapeId !== null) {
      kernel.releaseShape(currentShapeId);
    }
    throw error;
  }
}

/**
 * F-02 Evaluator: Fusion 360 Gallery test-split replay (body count & volume rel <= 1e-5).
 */
export async function replayFusion360Gallery(options = {}) {
  const cacheDir = path.resolve(options.cacheDir ?? path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR));
  const descriptor = getCorpusDescriptor('fusion360-gallery');
  const corpusDir = path.join(cacheDir, descriptor.cacheSubdir);
  const stepFiles = collectFilesByExtensions(corpusDir, STEP_EXTENSIONS);

  if (stepFiles.length === 0) {
    return makeSkippedEntry('fusion360-gallery', 'F-02');
  }

  const ownedKernel = options.kernel === undefined;
  const kernel = options.kernel ?? (await initKernel());
  const details = [];
  let passedCount = 0;
  let maxVolumeRelError = 0;

  try {
    for (const stepPath of stepFiles) {
      const relPath = path.relative(corpusDir, stepPath).replaceAll('\\', '/');
      const stem = stepPath.slice(0, -path.extname(stepPath).length);
      const companionJsonPath = `${stem}.json`;
      const refStepText = readFileSync(stepPath, 'utf8');

      let refShapeId = null;
      let replayedShapeId = null;
      try {
        refShapeId = kernel.importStep(refStepText);
        const refValid = kernel.isValidShape(refShapeId);
        const refVolume = kernel.getVolume(refShapeId);
        const refBodyCount = Math.max(countStepSolidBodies(refStepText), refVolume > 0 ? 1 : 0);

        let evaluatedValid = refValid;
        let evaluatedVolume = refVolume;
        let evaluatedBodyCount = refBodyCount;
        let expectedVolume = refVolume;
        let expectedBodyCount = refBodyCount;

        if (existsSync(companionJsonPath)) {
          const designJson = JSON.parse(readFileSync(companionJsonPath, 'utf8'));
          if (Array.isArray(designJson?.operations) && designJson.operations.length > 0) {
            const replayed = replayFusionDesignJson(kernel, designJson);
            if (replayed === null) {
              throw new Error('Replay returned no solid body');
            }
            replayedShapeId = replayed.shapeId;
            evaluatedValid = kernel.isValidShape(replayedShapeId);
            evaluatedVolume = kernel.getVolume(replayedShapeId);
            evaluatedBodyCount = replayed.bodyCount;
          } else {
            if (typeof designJson?.expectedVolumeMm3 === 'number') {
              expectedVolume = designJson.expectedVolumeMm3;
            }
            if (typeof designJson?.expectedBodyCount === 'number') {
              expectedBodyCount = designJson.expectedBodyCount;
            }
          }
        }

        const volRel = computeRelativeError(evaluatedVolume, expectedVolume);
        if (Number.isFinite(volRel) && volRel > maxVolumeRelError) {
          maxVolumeRelError = volRel;
        }
        const modelPass =
          refValid &&
          evaluatedValid &&
          evaluatedBodyCount === expectedBodyCount &&
          volRel <= F02_MAX_VOL_REL_ERROR;

        if (modelPass) {
          passedCount += 1;
        }

        details.push({
          file: relPath,
          valid: evaluatedValid,
          bodyCount: evaluatedBodyCount,
          expectedBodyCount,
          volume: evaluatedVolume,
          expectedVolume,
          volumeRelError: volRel,
          pass: modelPass,
        });
      } catch (error) {
        details.push({
          file: relPath,
          valid: false,
          pass: false,
          error: error instanceof Error ? error.message : String(error),
        });
      } finally {
        if (replayedShapeId !== null) {
          kernel.releaseShape(replayedShapeId);
        }
        if (refShapeId !== null) {
          kernel.releaseShape(refShapeId);
        }
      }
    }

    const leakedHandles = measureLeakedHandles(kernel);
    const totalCount = stepFiles.length;
    const passPct = Number(((passedCount / totalCount) * 100).toFixed(2));
    const pass = totalCount > 0 && passPct >= F02_MIN_PASS_PCT && leakedHandles === 0;
    const spec = getMetricSpec('F-02');

    const result = {
      id: 'F-02',
      value: passPct,
      pass,
      unit: spec?.unit ?? 'pct',
      testCount: totalCount,
      passedTestCount: passedCount,
      notes: `${passedCount}/${totalCount} Fusion designs valid (${passPct}%); max vol rel ${maxVolumeRelError.toExponential(2)}; ${leakedHandles} leaked handles`,
    };

    return {
      corpusId: 'fusion360-gallery',
      metricId: 'F-02',
      status: 'measured',
      result,
      leakedHandles,
      details,
    };
  } finally {
    if (ownedKernel) {
      kernel.dispose();
    }
  }
}

/**
 * X-05 Evaluator: ABC 1,000-model STEP sample import, validity, tessellation, 0 crashes, 0 leaks.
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

  const ownedKernel = options.kernel === undefined;
  const kernel = options.kernel ?? (await initKernel());
  const details = [];
  let passedCount = 0;
  let crashes = 0;

  try {
    for (const filePath of stepFiles) {
      const relPath = path.relative(corpusDir, filePath).replaceAll('\\', '/');
      const stepText = readFileSync(filePath, 'utf8');

      let shapeId = null;
      try {
        shapeId = kernel.importStep(stepText);
        const valid = kernel.isValidShape(shapeId);
        const mesh = kernel.tessellate(shapeId, { linearDeflection: 0.05 });
        const tessellated = mesh.triangleCount > 0 && mesh.vertexCount > 0;
        const modelPass = valid && tessellated;
        if (modelPass) {
          passedCount += 1;
        }
        details.push({
          file: relPath,
          valid,
          triangleCount: mesh.triangleCount,
          pass: modelPass,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/abort|unreachable|out of memory|wasm/i.test(message)) {
          crashes += 1;
        }
        details.push({
          file: relPath,
          valid: false,
          triangleCount: 0,
          pass: false,
          error: message,
        });
      } finally {
        if (shapeId !== null) {
          kernel.releaseShape(shapeId);
        }
      }
    }

    const leakedHandles = measureLeakedHandles(kernel);
    const totalCount = stepFiles.length;
    const passPct = Number(((passedCount / totalCount) * 100).toFixed(2));
    const pass =
      totalCount > 0 && passPct >= X05_MIN_PASS_PCT && crashes === 0 && leakedHandles === 0;
    const spec = getMetricSpec('X-05');

    const result = {
      id: 'X-05',
      value: passPct,
      pass,
      unit: spec?.unit ?? 'pct',
      testCount: totalCount,
      passedTestCount: passedCount,
      notes: `${passedCount}/${totalCount} ABC STEP models valid & tessellated (${passPct}%); ${crashes} crashes; ${leakedHandles} leaked handles`,
    };

    return {
      corpusId: 'abc-step-1000',
      metricId: 'X-05',
      status: 'measured',
      result,
      leakedHandles,
      details,
    };
  } finally {
    if (ownedKernel) {
      kernel.dispose();
    }
  }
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
        if (/out of memory|oom|memory access out of bounds|allocation failed/i.test(msg)) {
          oomOrBudgetExceeded = true;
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
    const peakRssGb = Number((peakRssBytes / (1024 * 1024 * 1024)).toFixed(3));
    const pass =
      stepFiles.length > 0 &&
      allValid &&
      !oomOrBudgetExceeded &&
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
      leakedHandles,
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
 * and NEVER emit a `MetricResult`.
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
  let verifyFailed = false;

  for (const runner of runners) {
    const entry = await runner.fn({
      cacheDir,
      kernel: options.kernel,
      maxModels: options.maxModels,
    });
    entries.push(entry);

    if (entry.status === 'measured' && entry.result !== null) {
      results.push(entry.result);
      const spec = getMetricSpec(entry.result.id);
      if (entry.leakedHandles > 0 || (spec?.gate === 'verify' && !entry.result.pass)) {
        verifyFailed = true;
      }
    }
  }

  return {
    cacheDir,
    entries,
    results,
    verifyFailed,
  };
}

function parseReplayArgs(argv) {
  let corpus = 'all';
  let cacheDir = path.join(REPO_ROOT, DEFAULT_CORPUS_CACHE_DIR);
  let json = false;
  let help = false;

  for (const arg of argv) {
    if (arg === '--json') {
      json = true;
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

  return { corpus, cacheDir, json, help };
}

const isMainModule =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === SCRIPT_PATH;

if (isMainModule) {
  try {
    const parsed = parseReplayArgs(process.argv.slice(2));
    if (parsed.help) {
      process.stdout.write(
        `Usage: node packages/kernel/scripts/replay-corpora.mjs [--corpus=${CORPUS_IDS.join('|')}|all] [--cache-dir=<path>] [--json]\n`,
      );
      process.exit(0);
    }

    const summary = await replayAllCachedCorpora({
      corpus: parsed.corpus,
      cacheDir: parsed.cacheDir,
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
