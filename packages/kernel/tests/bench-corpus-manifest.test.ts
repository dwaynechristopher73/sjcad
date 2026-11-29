import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  computeRelativeError,
  CORPUS_IDS,
  CORPUS_MANIFEST,
  DEFAULT_CORPUS_CACHE_DIR,
  getCorpusDescriptor,
  isValidSha256Hex,
  LICENSE_ACK_FILENAME,
  parseStepValidationProperties,
  PENDING_SHA256_PIN,
  validateCorpusCacheEntries,
  type CorpusDescriptor,
  type CorpusReplaySummaryV1,
  type LicenseAckRecord,
} from '../src/bench/corpus-manifest.js';
import {
  createOcctWasmKernel,
  getMetricSpec,
  type BRepKernel,
  type MetricResult,
} from '../src/index.js';

interface ReplayDetail {
  readonly file?: string;
  readonly valid?: boolean;
  readonly pass?: boolean;
  readonly surfaceAreaRelError?: number | null;
  readonly centroidErrorMm?: number | null;
  readonly crashOrTimeout?: boolean;
  readonly error?: string;
}

interface ReplayEntry {
  readonly corpusId: string;
  readonly metricId: string;
  readonly status: 'measured' | 'skipped';
  readonly skipped?: string;
  readonly result: MetricResult | null;
  readonly leakedHandles: number;
  readonly crashes?: number;
  readonly childSpawns?: number;
  readonly recycles?: number;
  readonly details: readonly ReplayDetail[];
}

interface ReplaySummary {
  readonly cacheDir: string;
  readonly entries: readonly ReplayEntry[];
  readonly results: readonly MetricResult[];
  readonly writtenSummaries?: readonly string[];
  readonly verifyFailed: boolean;
}

interface ReplayCorporaModule {
  readonly SKIPPED_NOT_CACHED_REASON: string;
  readonly DEFAULT_CHUNK_SIZE: number;
  readonly DEFAULT_CONCURRENCY: number;
  readonly DEFAULT_MODEL_TIMEOUT_MS: number;
  readonly countStepSolidBodies: (stepText: string) => number;
  readonly replayNistMbePmi: (options?: {
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
  }) => Promise<ReplayEntry>;
  readonly replayFusion360Gallery: (options?: {
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
    readonly forceSubprocess?: boolean;
    readonly chunkSize?: number;
    readonly concurrency?: number;
    readonly modelTimeoutMs?: number;
    readonly workerScriptPath?: string;
  }) => Promise<ReplayEntry>;
  readonly replayAbcStep1000: (options?: {
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
    readonly maxModels?: number;
    readonly forceSubprocess?: boolean;
    readonly chunkSize?: number;
    readonly concurrency?: number;
    readonly modelTimeoutMs?: number;
    readonly workerScriptPath?: string;
  }) => Promise<ReplayEntry>;
  readonly replayVoron24Assembly: (options?: {
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
  }) => Promise<ReplayEntry>;
  readonly replayAllCachedCorpora: (options?: {
    readonly corpus?: string;
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
    readonly writeSummary?: boolean;
    readonly summaryDir?: string;
    readonly hostClass?: 'desktop' | 'ci';
    readonly commit?: string;
  }) => Promise<ReplaySummary>;
}

interface SpawnSyncResultLike {
  readonly status: number | null;
  readonly stdout?: string;
  readonly stderr?: string;
  readonly error?: Error & { code?: string };
}

type SpawnSyncLike = (
  cmd: string,
  args: readonly string[],
  opts?: Record<string, unknown>,
) => SpawnSyncResultLike;

interface FetchCorporaModule {
  readonly LARGE_ZIP_STREAM_THRESHOLD_BYTES: number;
  readonly ALL_CORPORA_MIN_FREE_DISK_BYTES: number;
  readonly assertDiskSpacePreflight: (
    cacheDir: string,
    minBytes?: number,
    getFreeBytesImpl?: (targetPath: string) => number,
  ) => number;
  readonly extractZipArchive: (
    zipPath: string,
    targetDir: string,
    options?: {
      readonly streamThresholdBytes?: number;
      readonly entryFilter?: (entryName: string) => boolean;
      readonly spawnSyncImpl?: SpawnSyncLike;
    },
  ) => readonly string[];
  readonly extract7zArchive: (
    archivePath: string,
    targetDir: string,
    options?: {
      readonly maxFiles?: number;
      readonly extensions?: readonly string[];
      readonly extractorBin?: string;
      readonly spawnSyncImpl?: SpawnSyncLike;
    },
  ) => readonly string[];
  readonly parseFetchArgs: (
    argv: readonly string[],
    defaultCacheDir?: string,
  ) => {
    readonly corpus: string;
    readonly dryRun: boolean;
    readonly acceptLicenses: boolean;
    readonly allowUnpinned: boolean;
    readonly printPins: boolean;
    readonly force: boolean;
    readonly help: boolean;
    readonly cacheDir: string;
  };
  readonly buildFetchPlan: (options: {
    readonly corpus: string;
    readonly dryRun: boolean;
    readonly acceptLicenses: boolean;
    readonly cacheDir: string;
  }) => {
    readonly cacheDir: string;
    readonly dryRun: boolean;
    readonly licenseAcceptanceMissing: boolean;
    readonly corpora: readonly {
      readonly id: string;
      readonly license: string;
      readonly targetDir: string;
      readonly files: readonly {
        readonly filename: string;
        readonly url: string;
        readonly destPath: string;
      }[];
    }[];
  };
  readonly fetchCorpora: (
    options: {
      readonly corpus: string;
      readonly dryRun: boolean;
      readonly acceptLicenses: boolean;
      readonly allowUnpinned: boolean;
      readonly printPins?: boolean;
      readonly force: boolean;
      readonly cacheDir: string;
    },
    io?: {
      readonly stdout?: { write: (chunk: string) => void };
      readonly fetchImpl?: (url: string) => Promise<{
        readonly ok: boolean;
        readonly status: number;
        readonly statusText: string;
        readonly body: null;
        readonly arrayBuffer: () => Promise<ArrayBuffer>;
      }>;
      readonly nowIso?: () => string;
      readonly getFreeDiskBytes?: (targetPath: string) => number;
      readonly skipDiskPreflight?: boolean;
    },
  ) => Promise<{
    readonly executed: boolean;
    readonly dryRun: boolean;
    readonly licenseAcceptanceMissing: boolean;
    readonly pins?: Record<string, Record<string, string>>;
    readonly downloaded: readonly {
      readonly corpusId: string;
      readonly filename: string;
      readonly bytesWritten: number;
      readonly sha256: string;
    }[];
  }>;
}

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const KERNEL_DIR = path.resolve(THIS_DIR, '..');
const FETCH_SCRIPT_PATH = path.join(KERNEL_DIR, 'scripts', 'fetch-corpora.mjs');
const REPLAY_SCRIPT_PATH = path.join(KERNEL_DIR, 'scripts', 'replay-corpora.mjs');

/**
 * Inject synthetic CAx-IF geometric validation property entities (`volume`, `surface area`,
 * `centre of volume`) immediately before `ENDSEC;` of a STEP document.
 */
function injectSyntheticValidationProperties(
  stepText: string,
  props: {
    readonly volume: number;
    readonly surfaceArea: number;
    readonly centroid: readonly [number, number, number];
  },
): string {
  const endDataIdx = stepText.lastIndexOf('ENDSEC;');
  if (endDataIdx === -1) {
    throw new Error('STEP text missing ENDSEC;');
  }
  const block = [
    "#900001 = PROPERTY_DEFINITION('geometric validation property','solid validation',#1);",
    "#900002 = DESCRIPTIVE_REPRESENTATION_ITEM('validation property','CAx-IF GVP synthetic fixture');",
    `#900003 = MEASURE_REPRESENTATION_ITEM('volume',VOLUME_MEASURE(${props.volume}),#10);`,
    `#900004 = MEASURE_REPRESENTATION_ITEM('surface area',AREA_MEASURE(${props.surfaceArea}),#11);`,
    `#900005 = CARTESIAN_POINT('centre of volume',(${props.centroid[0]},${props.centroid[1]},${props.centroid[2]}));`,
    "#900006 = REPRESENTATION('geometric validation property',(#900002,#900003,#900004,#900005),#12);",
    '#900007 = PROPERTY_DEFINITION_REPRESENTATION(#900001,#900006);',
    '',
  ].join('\n');

  return `${stepText.slice(0, endDataIdx)}${block}${stepText.slice(endDataIdx)}`;
}

describe('External benchmark corpus manifest, CAx-IF STEP parser & offline replay hygiene', () => {
  let replayMod: ReplayCorporaModule;
  let fetchMod: FetchCorporaModule;
  let kernel: BRepKernel;
  const tempDirs: string[] = [];

  function createTempDir(prefix: string): string {
    const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  beforeAll(async () => {
    replayMod = (await import(pathToFileURL(REPLAY_SCRIPT_PATH).href)) as ReplayCorporaModule;
    fetchMod = (await import(pathToFileURL(FETCH_SCRIPT_PATH).href)) as FetchCorporaModule;
    kernel = await createOcctWasmKernel();
  });

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir !== undefined) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('defines pinned license-annotated descriptors for all 4 external corpora (incl. GPL-3.0-only voron-2.4)', () => {
    expect(DEFAULT_CORPUS_CACHE_DIR).toBe('.corpus-cache');
    expect(LICENSE_ACK_FILENAME).toBe('.license-ack.json');
    expect(CORPUS_IDS).toEqual([
      'fusion360-gallery',
      'nist-mbe-pmi',
      'abc-step-1000',
      'voron-2.4',
    ]);
    expect(CORPUS_MANIFEST).toHaveLength(4);

    const uniqueIds = new Set(CORPUS_MANIFEST.map((c) => c.id));
    expect(uniqueIds.size).toBe(4);

    for (const descriptor of CORPUS_MANIFEST) {
      expect(getCorpusDescriptor(descriptor.id)).toBe(descriptor);
      expect(descriptor.name.trim().length).toBeGreaterThan(5);
      expect(descriptor.license.trim().length).toBeGreaterThan(5);
      expect(descriptor.licenseUrl).toMatch(/^https:\/\//);
      expect(descriptor.licenseNotice.trim().length).toBeGreaterThan(15);
      expect(descriptor.pinnedRef.trim().length).toBeGreaterThan(5);
      expect(descriptor.cacheSubdir).toBe(descriptor.id);
      expect(descriptor.expectedModelCount).toBeGreaterThan(0);
      expect(descriptor.metricIds.length).toBeGreaterThan(0);

      for (const metricId of descriptor.metricIds) {
        expect(getMetricSpec(metricId), `metric ${metricId} registered`).toBeDefined();
      }

      const urlEntries = Object.entries(descriptor.downloadUrls);
      expect(urlEntries.length).toBeGreaterThan(0);
      for (const [filename, url] of urlEntries) {
        expect(filename).not.toContain('..');
        expect(filename.startsWith('/')).toBe(false);
        expect(url).toMatch(/^https:\/\//);
        expect(descriptor.sha256Checksums[filename]).toBeDefined();
      }
    }

    expect(getCorpusDescriptor('does-not-exist')).toBeUndefined();

    const fusion = getCorpusDescriptor('fusion360-gallery');
    expect(fusion?.metricIds).toEqual(['F-02']);
    expect(fusion?.expectedModelCount).toBe(1725);
    expect(fusion?.redistributionAllowed).toBe(false);
    expect(fusion?.license).toContain('MIT');
    expect(fusion?.license).toContain('CC-BY-NC');

    const nist = getCorpusDescriptor('nist-mbe-pmi');
    expect(nist?.metricIds).toEqual(['X-03']);
    expect(nist?.redistributionAllowed).toBe(true);
    expect(nist?.license).toContain('Public Domain');

    const abc = getCorpusDescriptor('abc-step-1000');
    expect(abc?.metricIds).toEqual(['X-05']);
    expect(abc?.expectedModelCount).toBe(1000);
    expect(abc?.redistributionAllowed).toBe(false);
    expect(abc?.license).toContain('MIT');
    expect(abc?.license).toContain('Onshape');

    const voron = getCorpusDescriptor('voron-2.4');
    expect(voron?.license).toBe('GPL-3.0-only');
    expect(voron?.redistributionAllowed).toBe(false);
    expect(voron?.pinnedRef).toBe('VoronDesign/Voron-2@45128487e8e8e4aa113bb2cbfdf5bf6752d242d3');
    expect(voron?.cacheSubdir).toBe('voron-2.4');
    expect(voron?.metricIds).toEqual(['A-03', 'P-10', 'P-12', 'P-14']);
    expect(voron?.downloadUrls['VORON2.4_Assembly.step.zip']).toBe(
      'https://raw.githubusercontent.com/VoronDesign/Voron-2/45128487e8e8e4aa113bb2cbfdf5bf6752d242d3/CAD/VORON2.4_Assembly.step.zip',
    );
    expect(voron?.sha256Checksums['VORON2.4_Assembly.step.zip']).toBe(PENDING_SHA256_PIN);
  });

  it('validates cache SHA-256 checksums (match, mismatch, missing, unpinned) and license-ack metadata', () => {
    const hashA = createHash('sha256').update('file-a-payload').digest('hex');
    const hashB = createHash('sha256').update('file-b-payload').digest('hex');
    const wrongHash = createHash('sha256').update('tampered-payload').digest('hex');

    expect(isValidSha256Hex(hashA)).toBe(true);
    expect(isValidSha256Hex(hashA.toUpperCase())).toBe(true);
    expect(isValidSha256Hex(hashA.slice(0, 63))).toBe(false);
    expect(isValidSha256Hex(`${hashA}0`)).toBe(false);
    expect(isValidSha256Hex('z'.repeat(64))).toBe(false);

    const pinnedDescriptor: CorpusDescriptor = {
      id: 'nist-mbe-pmi',
      name: 'Synthetic Pinned NIST Fixture',
      description: 'Offline unit test descriptor',
      license: 'US Government Public Domain (17 U.S.C. § 105)',
      licenseUrl: 'https://www.nist.gov/open',
      licenseNotice: 'Public domain notice',
      redistributionAllowed: true,
      pinnedRef: 'nist-test-pin-v1',
      cacheSubdir: 'nist-mbe-pmi',
      expectedModelCount: 2,
      metricIds: ['X-03'],
      downloadUrls: {
        'a.stp': 'https://example.invalid/a.stp',
        'b.stp': 'https://example.invalid/b.stp',
      },
      sha256Checksums: {
        'a.stp': hashA,
        'b.stp': hashB,
      },
    };

    const validAck: LicenseAckRecord = {
      corpusId: 'nist-mbe-pmi',
      license: pinnedDescriptor.license,
      pinnedRef: pinnedDescriptor.pinnedRef,
      accepted: true,
      acceptedAtIso: '2026-11-24T12:00:00.000Z',
    };

    // Exact match (case-insensitive hex) + valid license ack
    const okResult = validateCorpusCacheEntries(
      pinnedDescriptor,
      { 'a.stp': hashA.toUpperCase(), 'b.stp': hashB },
      validAck,
    );
    expect(okResult.ok).toBe(true);
    expect(okResult.licenseAccepted).toBe(true);
    expect(okResult.missingFiles).toEqual([]);
    expect(okResult.mismatchedFiles).toEqual([]);
    expect(okResult.unpinnedFiles).toEqual([]);
    expect(okResult.entries.every((e) => e.status === 'ok')).toBe(true);

    // Mismatch + missing file detection
    const badFilesResult = validateCorpusCacheEntries(
      pinnedDescriptor,
      { 'a.stp': wrongHash },
      validAck,
    );
    expect(badFilesResult.ok).toBe(false);
    expect(badFilesResult.licenseAccepted).toBe(true);
    expect(badFilesResult.mismatchedFiles).toEqual(['a.stp']);
    expect(badFilesResult.missingFiles).toEqual(['b.stp']);

    // Missing or invalid license ack fails even when checksums match
    const missingAck = validateCorpusCacheEntries(
      pinnedDescriptor,
      { 'a.stp': hashA, 'b.stp': hashB },
      null,
    );
    expect(missingAck.ok).toBe(false);
    expect(missingAck.licenseAccepted).toBe(false);
    expect(missingAck.licenseErrors.length).toBeGreaterThan(0);

    const wrongRefAck = validateCorpusCacheEntries(
      pinnedDescriptor,
      { 'a.stp': hashA, 'b.stp': hashB },
      { ...validAck, pinnedRef: 'stale-ref', accepted: false },
    );
    expect(wrongRefAck.ok).toBe(false);
    expect(wrongRefAck.licenseAccepted).toBe(false);
    expect(wrongRefAck.licenseErrors.length).toBeGreaterThanOrEqual(2);

    // Unpinned checksum fails strictly by default, passes only with allowUnpinned: true
    const unpinnedDescriptor: CorpusDescriptor = {
      ...pinnedDescriptor,
      sha256Checksums: { 'a.stp': PENDING_SHA256_PIN, 'b.stp': hashB },
    };
    const strictUnpinned = validateCorpusCacheEntries(
      unpinnedDescriptor,
      { 'a.stp': hashA, 'b.stp': hashB },
      validAck,
    );
    expect(strictUnpinned.ok).toBe(false);
    expect(strictUnpinned.unpinnedFiles).toEqual(['a.stp']);

    const relaxedUnpinned = validateCorpusCacheEntries(
      unpinnedDescriptor,
      { 'a.stp': hashA, 'b.stp': hashB },
      validAck,
      { allowUnpinned: true },
    );
    expect(relaxedUnpinned.ok).toBe(true);
    expect(relaxedUnpinned.unpinnedFiles).toEqual([]);
  });

  it('parses NIST CAx-IF STEP validation properties (volume, area, centroid) and unit scaling', () => {
    const stepMm = [
      'ISO-10303-21;',
      'HEADER;',
      "FILE_SCHEMA(('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING_MIM_LF'));",
      'ENDSEC;',
      'DATA;',
      '#1 = PRODUCT_DEFINITION_SHAPE(\'\',\'\',#2);',
      '#10 = ( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) );',
      '/* Geometry origin must NOT be mistaken for validation centroid */',
      "#20 = CARTESIAN_POINT('',(999.0,888.0,777.0));",
      "#100 = PROPERTY_DEFINITION('geometric validation property','solid GVP',#1);",
      "#101 = DESCRIPTIVE_REPRESENTATION_ITEM('validation property','NIST CTC 01');",
      "#102 = MEASURE_REPRESENTATION_ITEM('volume',\n  VOLUME_MEASURE(1.25E+04),#10);",
      "#103 = MEASURE_REPRESENTATION_ITEM('surface area',AREA_MEASURE(3400.5),#10);",
      "#104 = CARTESIAN_POINT('centre of volume',(12.5,-4.25,8.0));",
      "#105 = REPRESENTATION('geometric validation property',(#101,#102,#103,#104),#10);",
      '#106 = PROPERTY_DEFINITION_REPRESENTATION(#100,#105);',
      'ENDSEC;',
      'END-ISO-10303-21;',
    ].join('\n');

    const parsedMm = parseStepValidationProperties(stepMm);
    expect(parsedMm.lengthUnit).toBe('mm');
    expect(parsedMm.volume).toBeCloseTo(12500, 12);
    expect(parsedMm.surfaceArea).toBeCloseTo(3400.5, 12);
    expect(parsedMm.centroid).toEqual([12.5, -4.25, 8.0]);
    expect(parsedMm.volumeMm3).toBeCloseTo(12500, 12);
    expect(parsedMm.surfaceAreaMm2).toBeCloseTo(3400.5, 12);
    expect(parsedMm.centroidMm).toEqual([12.5, -4.25, 8.0]);
    expect(parsedMm.descriptions).toEqual(['validation property: NIST CTC 01']);
    expect(parsedMm.rawEntityCount).toBeGreaterThanOrEqual(9);

    // Inch-unit STEP AP214 file converts cleanly to canonical mm^3 / mm^2 / mm
    const stepInch = [
      'ISO-10303-21;',
      'DATA;',
      "#10 = ( CONVERSION_BASED_UNIT('INCH',#11) LENGTH_UNIT() NAMED_UNIT(#12) );",
      "#50 = PROPERTY_DEFINITION('geometric validation property','inch part',#1);",
      "#51 = MEASURE_REPRESENTATION_ITEM('volume',VOLUME_MEASURE(2.0),#10);",
      "#52 = MEASURE_REPRESENTATION_ITEM('surface area',AREA_MEASURE(10.0),#10);",
      "#53 = CARTESIAN_POINT('center of volume',(1.0,2.0,3.0));",
      "#54 = REPRESENTATION('geometric validation property',(#51,#52,#53),#10);",
      '#55 = PROPERTY_DEFINITION_REPRESENTATION(#50,#54);',
      'ENDSEC;',
      'END-ISO-10303-21;',
    ].join('\n');

    const parsedIn = parseStepValidationProperties(stepInch);
    expect(parsedIn.lengthUnit).toBe('in');
    expect(parsedIn.volumeMm3).toBeCloseTo(2.0 * 25.4 ** 3, 9);
    expect(parsedIn.surfaceAreaMm2).toBeCloseTo(10.0 * 25.4 ** 2, 9);
    expect(parsedIn.centroidMm?.[0]).toBeCloseTo(25.4, 9);
    expect(parsedIn.centroidMm?.[1]).toBeCloseTo(50.8, 9);
    expect(parsedIn.centroidMm?.[2]).toBeCloseTo(76.2, 9);

    // STEP without validation properties must return nulls and never misread geometry points
    const stepPlain = [
      'ISO-10303-21;',
      'DATA;',
      "#1 = CARTESIAN_POINT('',(10.0,20.0,30.0));",
      "#2 = CARTESIAN_POINT('Origin',(0.0,0.0,0.0));",
      'ENDSEC;',
      'END-ISO-10303-21;',
    ].join('\n');

    const parsedPlain = parseStepValidationProperties(stepPlain);
    expect(parsedPlain.volume).toBeNull();
    expect(parsedPlain.surfaceArea).toBeNull();
    expect(parsedPlain.centroid).toBeNull();
    expect(parsedPlain.volumeMm3).toBeNull();
    expect(parsedPlain.descriptions).toEqual([]);

    expect(computeRelativeError(100.00001, 100)).toBeCloseTo(1e-7, 12);
    expect(computeRelativeError(Number.NaN, 100)).toBe(Number.POSITIVE_INFINITY);
  });

  it('skips uncached external corpora honestly without fabricating any passing metric results', async () => {
    const emptyCacheDir = createTempDir('sjcad-empty-corpus-cache-');
    const summary = await replayMod.replayAllCachedCorpora({
      corpus: 'all',
      cacheDir: emptyCacheDir,
    });

    expect(summary.verifyFailed).toBe(false);
    expect(summary.results).toEqual([]);
    expect(summary.entries).toHaveLength(4);

    for (const entry of summary.entries) {
      expect(entry.status).toBe('skipped');
      expect(entry.result).toBeNull();
      expect(entry.leakedHandles).toBe(0);
      expect(entry.skipped).toBe(replayMod.SKIPPED_NOT_CACHED_REASON);
      expect(entry.skipped).toContain('corpus not cached');
      expect(entry.skipped).toContain('npm run bench:fetch-corpora');
    }

    // Also verify missing (non-existent) cache directory behaves identically
    const missingDir = path.join(emptyCacheDir, 'does-not-exist');
    const missingSummary = await replayMod.replayAllCachedCorpora({
      corpus: 'all',
      cacheDir: missingDir,
    });
    expect(missingSummary.results).toEqual([]);
    expect(missingSummary.verifyFailed).toBe(false);
    expect(missingSummary.entries.every((e) => e.status === 'skipped')).toBe(true);
  });

  it('replays synthetic local cached STEP fixtures end-to-end offline with zero handle leaks', async () => {
    const cacheDir = createTempDir('sjcad-synthetic-corpus-cache-');

    // Generate a real STEP solid completely offline via OCCT WASM (20 x 10 x 5 mm = 1000 mm^3).
    const boxId = kernel.createBox({ width: 20, depth: 10, height: 5 });
    let baseStep = '';
    try {
      baseStep = kernel.exportStep(boxId, { schema: 'AP242' });
    } finally {
      kernel.releaseShape(boxId);
    }

    expect(replayMod.countStepSolidBodies(baseStep)).toBe(1);

    // 1. Synthetic cached NIST MBE PMI fixture (passing exact volume)
    const nistDir = path.join(cacheDir, 'nist-mbe-pmi');
    mkdirSync(nistDir, { recursive: true });
    const nistStepOk = injectSyntheticValidationProperties(baseStep, {
      volume: 1000,
      surfaceArea: 700,
      centroid: [10, 5, 2.5],
    });
    writeFileSync(path.join(nistDir, 'synthetic_box_ap242.stp'), nistStepOk, 'utf8');

    const nistPass = await replayMod.replayNistMbePmi({ cacheDir, kernel });
    expect(nistPass.status).toBe('measured');
    expect(nistPass.leakedHandles).toBe(0);
    expect(nistPass.result?.id).toBe('X-03');
    expect(nistPass.result?.pass).toBe(true);
    expect(nistPass.result?.value).toBeLessThanOrEqual(1e-6);

    // 2. Tampered NIST volume must honestly FAIL (no weakened tolerance!)
    const nistStepBad = injectSyntheticValidationProperties(baseStep, {
      volume: 1005,
      surfaceArea: 700,
      centroid: [10, 5, 2.5],
    });
    writeFileSync(path.join(nistDir, 'synthetic_box_ap242.stp'), nistStepBad, 'utf8');
    const nistFail = await replayMod.replayNistMbePmi({ cacheDir, kernel });
    expect(nistFail.status).toBe('measured');
    expect(nistFail.leakedHandles).toBe(0);
    expect(nistFail.result?.pass).toBe(false);
    expect(nistFail.result?.value).toBeGreaterThan(1e-3);

    // 3. Synthetic cached Fusion 360 Gallery fixture (STEP + JSON replay sequence)
    const fusionDir = path.join(cacheDir, 'fusion360-gallery');
    mkdirSync(fusionDir, { recursive: true });
    writeFileSync(path.join(fusionDir, 'design_001.stp'), baseStep, 'utf8');
    writeFileSync(
      path.join(fusionDir, 'design_001.json'),
      JSON.stringify({
        operations: [
          {
            kind: 'extrude',
            polygon: [
              [0, 0],
              [20, 0],
              [20, 10],
              [0, 10],
            ],
            distance: 5,
            booleanOp: 'newBody',
          },
        ],
      }),
      'utf8',
    );

    const fusionPass = await replayMod.replayFusion360Gallery({ cacheDir, kernel });
    expect(fusionPass.status).toBe('measured');
    expect(fusionPass.leakedHandles).toBe(0);
    expect(fusionPass.result?.id).toBe('F-02');
    expect(fusionPass.result?.pass).toBe(true);
    expect(fusionPass.result?.value).toBe(100);

    // 4. Synthetic cached ABC STEP fixture (import + validity + tessellation + 0 leaks)
    const abcDir = path.join(cacheDir, 'abc-step-1000');
    mkdirSync(abcDir, { recursive: true });
    writeFileSync(path.join(abcDir, 'model_0001.step'), baseStep, 'utf8');

    const abcPass = await replayMod.replayAbcStep1000({ cacheDir, kernel });
    expect(abcPass.status).toBe('measured');
    expect(abcPass.leakedHandles).toBe(0);
    expect(abcPass.result?.id).toBe('X-05');
    expect(abcPass.result?.pass).toBe(true);
    expect(abcPass.result?.value).toBe(100);

    // 5. Synthetic cached Voron 2.4 MG-5 fixture: skipped without license ack, measured with license ack + P-13 = 0
    const voronDir = path.join(cacheDir, 'voron-2.4');
    mkdirSync(voronDir, { recursive: true });
    writeFileSync(path.join(voronDir, 'VORON2.4_Assembly.step'), baseStep, 'utf8');

    const voronNoAck = await replayMod.replayVoron24Assembly({ cacheDir, kernel });
    expect(voronNoAck.status).toBe('skipped');
    expect(voronNoAck.result).toBeNull();
    expect(voronNoAck.leakedHandles).toBe(0);

    const voronDesc = getCorpusDescriptor('voron-2.4')!;
    const voronAck: LicenseAckRecord = {
      corpusId: 'voron-2.4',
      license: voronDesc.license,
      pinnedRef: voronDesc.pinnedRef,
      accepted: true,
      acceptedAtIso: '2026-11-28T18:00:00.000Z',
    };
    writeFileSync(path.join(voronDir, LICENSE_ACK_FILENAME), JSON.stringify(voronAck), 'utf8');

    const voronPass = await replayMod.replayVoron24Assembly({ cacheDir, kernel });
    expect(voronPass.corpusId).toBe('voron-2.4');
    expect(voronPass.status).toBe('measured');
    expect(voronPass.leakedHandles).toBe(0);
    expect(voronPass.result?.id).toBe('P-14');
    expect(voronPass.result?.pass).toBe(true);
    expect(voronPass.result?.notes).toContain('1 solid bodies');

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('enforces license dry-run gate, atomic writes, and SHA-256 verification in fetch-corpora.mjs offline', async () => {
    const cacheDir = createTempDir('sjcad-fetch-dryrun-');
    const parsed = fetchMod.parseFetchArgs(['--corpus=nist-mbe-pmi', `--cache-dir=${cacheDir}`]);
    expect(parsed.corpus).toBe('nist-mbe-pmi');
    expect(parsed.acceptLicenses).toBe(false);
    expect(parsed.dryRun).toBe(false);

    // Without --accept-licenses, fetchCorpora MUST NOT invoke fetchImpl and MUST NOT write files.
    let fetchCalls = 0;
    const chunks: string[] = [];
    const dryOutcome = await fetchMod.fetchCorpora(parsed, {
      stdout: { write: (s) => chunks.push(s) },
      fetchImpl: async () => {
        fetchCalls += 1;
        throw new Error('fetch must not be called without --accept-licenses');
      },
    });

    expect(dryOutcome.executed).toBe(false);
    expect(dryOutcome.dryRun).toBe(true);
    expect(dryOutcome.licenseAcceptanceMissing).toBe(true);
    expect(fetchCalls).toBe(0);
    expect(chunks.join('')).toContain('--accept-licenses');
    expect(chunks.join('')).toContain('US Government Public Domain');
    expect(existsSync(path.join(cacheDir, 'nist-mbe-pmi'))).toBe(false);

    // With --accept-licenses + --allow-unpinned and mocked offline fetchImpl: writes atomically + license-ack
    const mockPayload = new TextEncoder().encode('ISO-10303-21;\nDATA;\nENDSEC;\nEND-ISO-10303-21;\n');
    const expectedSha = createHash('sha256').update(mockPayload).digest('hex');

    const realOutcome = await fetchMod.fetchCorpora(
      {
        corpus: 'abc-step-1000',
        dryRun: false,
        acceptLicenses: true,
        allowUnpinned: true,
        force: false,
        cacheDir,
      },
      {
        stdout: { write: () => {} },
        nowIso: () => '2026-11-24T15:00:00.000Z',
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          statusText: 'OK',
          body: null,
          arrayBuffer: async () => mockPayload.buffer.slice(0),
        }),
      },
    );

    expect(realOutcome.executed).toBe(true);
    expect(realOutcome.downloaded).toHaveLength(1);
    expect(realOutcome.downloaded[0]?.sha256).toBe(expectedSha);

    const ackPath = path.join(cacheDir, 'abc-step-1000', LICENSE_ACK_FILENAME);
    expect(existsSync(ackPath)).toBe(true);
    const ack = JSON.parse(readFileSync(ackPath, 'utf8')) as LicenseAckRecord;
    expect(ack).toEqual({
      corpusId: 'abc-step-1000',
      license: getCorpusDescriptor('abc-step-1000')?.license,
      pinnedRef: getCorpusDescriptor('abc-step-1000')?.pinnedRef,
      accepted: true,
      acceptedAtIso: '2026-11-24T15:00:00.000Z',
    });

    // CLI invocation with --dry-run exits 0 cleanly and prints all 4 corpora
    const cli = spawnSync(process.execPath, [FETCH_SCRIPT_PATH, '--dry-run'], {
      encoding: 'utf8',
    });
    expect(cli.status).toBe(0);
    expect(cli.stdout).toContain('fusion360-gallery');
    expect(cli.stdout).toContain('nist-mbe-pmi');
    expect(cli.stdout).toContain('abc-step-1000');
    expect(cli.stdout).toContain('voron-2.4');
    expect(cli.stdout).toContain('GPL-3.0-only');

    // Zero-dep deflate ZIP extraction test (verifies .step.zip handling offline)
    const zipDir = createTempDir('sjcad-zip-extract-');
    const stepPayload = Buffer.from('ISO-10303-21;\nDATA;\nENDSEC;\nEND-ISO-10303-21;\n', 'utf8');
    const deflated = deflateRawSync(stepPayload);
    const entryNameBuf = Buffer.from('VORON2.4_Assembly.step', 'utf8');
    const localHdr = Buffer.alloc(30);
    localHdr.writeUInt32LE(0x04034b50, 0);
    localHdr.writeUInt16LE(20, 4);
    localHdr.writeUInt16LE(8, 8); // deflate
    localHdr.writeUInt32LE(deflated.length, 18);
    localHdr.writeUInt32LE(stepPayload.length, 22);
    localHdr.writeUInt16LE(entryNameBuf.length, 26);

    const cdOffset = localHdr.length + entryNameBuf.length + deflated.length;
    const cdHdr = Buffer.alloc(46);
    cdHdr.writeUInt32LE(0x02014b50, 0);
    cdHdr.writeUInt16LE(20, 4);
    cdHdr.writeUInt16LE(20, 6);
    cdHdr.writeUInt16LE(8, 10); // deflate
    cdHdr.writeUInt32LE(deflated.length, 20);
    cdHdr.writeUInt32LE(stepPayload.length, 24);
    cdHdr.writeUInt16LE(entryNameBuf.length, 28);
    cdHdr.writeUInt32LE(0, 42);

    const cdSize = cdHdr.length + entryNameBuf.length;
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(1, 8);
    eocd.writeUInt16LE(1, 10);
    eocd.writeUInt32LE(cdSize, 12);
    eocd.writeUInt32LE(cdOffset, 16);

    const zipBytes = Buffer.concat([localHdr, entryNameBuf, deflated, cdHdr, entryNameBuf, eocd]);
    const zipPath = path.join(zipDir, 'VORON2.4_Assembly.step.zip');
    writeFileSync(zipPath, zipBytes);

    const extracted = fetchMod.extractZipArchive(zipPath, zipDir);
    expect(extracted).toHaveLength(1);
    expect(readFileSync(path.join(zipDir, 'VORON2.4_Assembly.step'), 'utf8')).toBe(
      stepPayload.toString('utf8'),
    );
  });

  it('aligns nist-mbe-pmi expectedModelCount and parses COMPLEX_ENTITY GVP + #unitRef + multi-body volumes', async () => {
    const nist = getCorpusDescriptor('nist-mbe-pmi')!;
    expect(nist.expectedModelCount).toBe(Object.keys(nist.downloadUrls).length);
    expect(nist.expectedModelCount).toBe(5);

    // 1. COMPLEX_ENTITY GVP with explicit #unitRef (cubic inches inside a mm STEP file!) + multi-body solid GVP aggregation
    const stepComplex = [
      'ISO-10303-21;',
      'DATA;',
      '#1 = PRODUCT_DEFINITION_SHAPE(\'\',\'\',#2);',
      '#3 = SHAPE_ASPECT(\'solid_a\',\'\',#1,.T.);',
      '#4 = SHAPE_ASPECT(\'solid_b\',\'\',#1,.T.);',
      '#10 = ( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) );',
      '#11 = ( CONVERSION_BASED_UNIT(\'INCH\',#12) LENGTH_UNIT() NAMED_UNIT(#13) );',
      '#14 = DERIVED_UNIT_ELEMENT(#11,3.0);',
      '#15 = DERIVED_UNIT((#14));',
      "#200 = PROPERTY_DEFINITION('geometric validation property','solid 1 GVP',#3);",
      "#201 = ( LENGTH_MEASURE_WITH_UNIT() MEASURE_REPRESENTATION_ITEM() MEASURE_WITH_UNIT(VOLUME_MEASURE(2.0),#15) REPRESENTATION_ITEM('volume') );",
      "#202 = ( MEASURE_REPRESENTATION_ITEM() MEASURE_WITH_UNIT(AREA_MEASURE(10.0),#10) REPRESENTATION_ITEM('surface area') );",
      "#203 = ( DESCRIPTIVE_REPRESENTATION_ITEM('COMPLEX GVP') REPRESENTATION_ITEM('validation property') );",
      "#204 = REPRESENTATION('geometric validation property',(#201,#202,#203),#10);",
      '#205 = PROPERTY_DEFINITION_REPRESENTATION(#200,#204);',
      "#210 = PROPERTY_DEFINITION('geometric validation property','solid 2 GVP',#4);",
      "#211 = ( MEASURE_REPRESENTATION_ITEM() MEASURE_WITH_UNIT(VOLUME_MEASURE(500.0),#10) REPRESENTATION_ITEM('volume') );",
      "#212 = REPRESENTATION('geometric validation property',(#211),#10);",
      '#213 = PROPERTY_DEFINITION_REPRESENTATION(#210,#212);',
      'ENDSEC;',
      'END-ISO-10303-21;',
    ].join('\n');

    const parsed = parseStepValidationProperties(stepComplex);
    expect(parsed.lengthUnit).toBe('mm');
    const solid1VolMm3 = 2.0 * 25.4 ** 3;
    const solid2VolMm3 = 500.0;
    expect(parsed.volumesMm3).toHaveLength(2);
    expect(parsed.primaryVolumeMm3).toBeCloseTo(solid1VolMm3, 6);
    expect(parsed.totalVolumeMm3).toBeCloseTo(solid1VolMm3 + solid2VolMm3, 6);
    expect(parsed.volumeMm3).toBeCloseTo(solid1VolMm3 + solid2VolMm3, 6);
    expect(parsed.surfaceAreaMm2).toBeCloseTo(10.0, 9);
    expect(parsed.descriptions).toContain('validation property: COMPLEX GVP');

    // 2. Verify replayNistMbePmi records surfaceAreaRelError & centroidErrorMm diagnostics + P-13 = 0
    const cacheDir = createTempDir('sjcad-x03-complex-');
    const nistDir = path.join(cacheDir, 'nist-mbe-pmi');
    mkdirSync(nistDir, { recursive: true });
    const boxId = kernel.createBox({ width: 20, depth: 10, height: 5 });
    let boxStep = '';
    try {
      boxStep = kernel.exportStep(boxId, { schema: 'AP242' });
    } finally {
      kernel.releaseShape(boxId);
    }
    const endIdx = boxStep.lastIndexOf('ENDSEC;');
    const complexGvpStep = `${boxStep.slice(0, endIdx)}${[
      "#910001 = PROPERTY_DEFINITION('geometric validation property','complex GVP',#1);",
      "#910002 = ( MEASURE_REPRESENTATION_ITEM() MEASURE_WITH_UNIT(VOLUME_MEASURE(1000.0),#10) REPRESENTATION_ITEM('volume') );",
      "#910003 = ( MEASURE_REPRESENTATION_ITEM() MEASURE_WITH_UNIT(AREA_MEASURE(700.0),#10) REPRESENTATION_ITEM('surface area') );",
      "#910004 = CARTESIAN_POINT('centre of volume',(10.0,5.0,2.5));",
      "#910005 = REPRESENTATION('geometric validation property',(#910002,#910003,#910004),#10);",
      '#910006 = PROPERTY_DEFINITION_REPRESENTATION(#910001,#910005);',
      '',
    ].join('\n')}${boxStep.slice(endIdx)}`;
    writeFileSync(path.join(nistDir, 'nist_complex_ap242.stp'), complexGvpStep, 'utf8');

    const x03Outcome = await replayMod.replayNistMbePmi({ cacheDir, kernel });
    expect(x03Outcome.status).toBe('measured');
    expect(x03Outcome.leakedHandles).toBe(0);
    expect(x03Outcome.result?.pass).toBe(true);
    expect(x03Outcome.result?.value).toBeLessThanOrEqual(1e-6);
    expect(x03Outcome.details[0]?.surfaceAreaRelError).toBeLessThanOrEqual(1e-6);
    expect(x03Outcome.details[0]?.centroidErrorMm).toBeLessThanOrEqual(1e-6);
  });

  it('supports streaming large-ZIP extraction with Zip-Slip guard, selective .7z extraction, --print-pins, and 15 GB disk preflight', async () => {
    expect(fetchMod.LARGE_ZIP_STREAM_THRESHOLD_BYTES).toBe(512 * 1024 * 1024);
    expect(fetchMod.ALL_CORPORA_MIN_FREE_DISK_BYTES).toBe(15 * 1024 * 1024 * 1024);

    // 1. Disk preflight check (< 15 GB throws, >= 15 GB passes)
    const preflightDir = createTempDir('sjcad-disk-preflight-');
    expect(() =>
      fetchMod.assertDiskSpacePreflight(
        preflightDir,
        fetchMod.ALL_CORPORA_MIN_FREE_DISK_BYTES,
        () => 8 * 1024 * 1024 * 1024,
      ),
    ).toThrow(/Insufficient free disk space/);
    expect(
      fetchMod.assertDiskSpacePreflight(
        preflightDir,
        fetchMod.ALL_CORPORA_MIN_FREE_DISK_BYTES,
        () => 20 * 1024 * 1024 * 1024,
      ),
    ).toBe(20 * 1024 * 1024 * 1024);

    // 2. Streaming large-ZIP path (forced via streamThresholdBytes: 1) + Zip-Slip rejection + entryFilter
    const zipDir = createTempDir('sjcad-stream-zip-');
    const dummyZipPath = path.join(zipDir, 'large.zip');
    writeFileSync(dummyZipPath, 'dummy-zip-over-1-byte', 'utf8');

    const extractedFiltered = fetchMod.extractZipArchive(dummyZipPath, zipDir, {
      streamThresholdBytes: 1,
      entryFilter: (name) => name.startsWith('test_001.'),
      spawnSyncImpl: (_cmd, args) => {
        if (args[0] === '-Z1') {
          return { status: 0, stdout: 'train_001.step\ntest_001.step\ntest_001.json\n' };
        }
        return { status: 0, stdout: '' };
      },
    });
    expect(extractedFiltered).toEqual([
      path.join(zipDir, 'test_001.step'),
      path.join(zipDir, 'test_001.json'),
    ]);

    expect(() =>
      fetchMod.extractZipArchive(dummyZipPath, zipDir, {
        streamThresholdBytes: 1,
        spawnSyncImpl: () => ({ status: 0, stdout: '../escape.step\n' }),
      }),
    ).toThrow(/Unsafe corpus filename|Path traversal/);

    // 3. Selective .7z extractor (7z -slt & bsdtar -tf) with deterministic sorting, maxFiles=2, and Zip-Slip guard
    const sevenZDir = createTempDir('sjcad-7z-extract-');
    const archive7z = path.join(sevenZDir, 'abc_0000_step_v00.7z');
    writeFileSync(archive7z, Buffer.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]));

    let capturedListContent = '';
    const extracted7z = fetchMod.extract7zArchive(archive7z, sevenZDir, {
      maxFiles: 2,
      extractorBin: '7z',
      spawnSyncImpl: (_cmd, args) => {
        if (args[0] === 'l') {
          return {
            status: 0,
            stdout: [
              'Path = abc_0000_step_v00.7z',
              'Type = 7z',
              '----------',
              'Path = 00000003/part_c.step',
              'Folder = -',
              '',
              'Path = 00000001/part_a.step',
              'Folder = -',
              '',
              'Path = 00000001/readme.txt',
              'Folder = -',
              '',
              'Path = 00000002/part_b.stp',
              'Folder = -',
              '',
            ].join('\n'),
          };
        }
        const listArg = args.find((a) => a.startsWith('@'));
        if (listArg !== undefined) {
          capturedListContent = readFileSync(listArg.slice(1), 'utf8');
        }
        return { status: 0, stdout: '' };
      },
    });
    expect(extracted7z).toEqual([
      path.join(sevenZDir, '00000001', 'part_a.step'),
      path.join(sevenZDir, '00000002', 'part_b.stp'),
    ]);
    expect(capturedListContent.trim().split('\n')).toEqual([
      '00000001/part_a.step',
      '00000002/part_b.stp',
    ]);

    // Missing .7z binary throws clear actionable error
    expect(() =>
      fetchMod.extract7zArchive(archive7z, sevenZDir, {
        spawnSyncImpl: () => ({
          status: null,
          error: Object.assign(new Error('ENOENT'), { code: 'ENOENT' }),
        }),
      }),
    ).toThrow(/No \.7z extractor found/);

    // 7z Zip-Slip rejection
    expect(() =>
      fetchMod.extract7zArchive(archive7z, sevenZDir, {
        extractorBin: 'bsdtar',
        spawnSyncImpl: () => ({ status: 0, stdout: '../../evil.step\n' }),
      }),
    ).toThrow(/Unsafe corpus filename|Path traversal/);

    // 4. --print-pins outputs verified 64-hex SHA-256 JSON offline (0 network calls)
    const pinCache = createTempDir('sjcad-print-pins-');
    const nistCacheDir = path.join(pinCache, 'nist-mbe-pmi');
    mkdirSync(nistCacheDir, { recursive: true });
    const pinPayload = 'ISO-10303-21;\nDATA;\nENDSEC;\nEND-ISO-10303-21;\n';
    const expectedPinSha = createHash('sha256').update(pinPayload).digest('hex');
    writeFileSync(path.join(nistCacheDir, 'nist_ctc_01_asme1_ap242.stp'), pinPayload, 'utf8');

    const pinArgs = fetchMod.parseFetchArgs([
      '--corpus=nist-mbe-pmi',
      `--cache-dir=${pinCache}`,
      '--print-pins',
    ]);
    expect(pinArgs.printPins).toBe(true);
    const pinOut: string[] = [];
    const pinRes = await fetchMod.fetchCorpora(pinArgs, {
      stdout: { write: (s) => pinOut.push(s) },
      fetchImpl: async () => {
        throw new Error('network must not be called for --print-pins dry inspection');
      },
    });
    expect(pinRes.pins?.['nist-mbe-pmi']?.['nist_ctc_01_asme1_ap242.stp']).toBe(expectedPinSha);
    expect(pinOut.join('')).toContain(expectedPinSha);
  });

  it('isolates chunked subprocess workers (SIGKILL hang, crash recovery, RSS recycle, P-13=0) and writes compact CorpusReplaySummaryV1', async () => {
    expect(replayMod.DEFAULT_CHUNK_SIZE).toBe(50);
    expect(replayMod.DEFAULT_CONCURRENCY).toBe(4);
    expect(replayMod.DEFAULT_MODEL_TIMEOUT_MS).toBe(30_000);

    // 1. Real end-to-end subprocess replay-corpora-worker.mjs execution (2 STEP models across 2 chunks)
    const cacheDir = createTempDir('sjcad-subproc-real-');
    const abcDir = path.join(cacheDir, 'abc-step-1000');
    mkdirSync(abcDir, { recursive: true });

    const boxId = kernel.createBox({ width: 10, depth: 10, height: 10 });
    let boxStep = '';
    try {
      boxStep = kernel.exportStep(boxId, { schema: 'AP242' });
    } finally {
      kernel.releaseShape(boxId);
    }
    writeFileSync(path.join(abcDir, 'm1.step'), boxStep, 'utf8');
    writeFileSync(path.join(abcDir, 'm2.step'), boxStep, 'utf8');

    const realSubproc = await replayMod.replayAbcStep1000({
      cacheDir,
      forceSubprocess: true,
      chunkSize: 1,
      concurrency: 2,
    });
    expect(realSubproc.status).toBe('measured');
    expect(realSubproc.leakedHandles).toBe(0);
    expect(realSubproc.crashes).toBe(0);
    expect(realSubproc.childSpawns).toBe(2);
    expect(realSubproc.result?.pass).toBe(true);
    expect(realSubproc.result?.value).toBe(100);

    // 2. Trap: Hanging model is SIGKILLed by parent, crashing model increments crashes, RSS recycle spawns fresh child without crash, AND remaining models complete!
    const trapDir = createTempDir('sjcad-subproc-traps-');
    const trapAbcDir = path.join(trapDir, 'abc-step-1000');
    mkdirSync(trapAbcDir, { recursive: true });
    writeFileSync(path.join(trapAbcDir, '01_recycle.step'), 'stub', 'utf8');
    writeFileSync(path.join(trapAbcDir, '02_hang.step'), 'stub', 'utf8');
    writeFileSync(path.join(trapAbcDir, '03_crash.step'), 'stub', 'utf8');
    writeFileSync(path.join(trapAbcDir, '04_good.step'), 'stub', 'utf8');

    const mockWorkerPath = path.join(trapDir, 'mock-worker.mjs');
    writeFileSync(
      mockWorkerPath,
      [
        "import path from 'node:path';",
        'const chunks = [];',
        'for await (const c of process.stdin) chunks.push(c);',
        'const job = JSON.parse(Buffer.concat(chunks).toString("utf8"));',
        'for (let i = job.startOffset; i < job.files.length; i += 1) {',
        '  const name = path.basename(job.files[i]);',
        '  process.stdout.write(JSON.stringify({ event: "start", index: i, file: name }) + "\\n");',
        '  if (name === "01_recycle.step") {',
        '    process.stdout.write(JSON.stringify({ event: "done", index: i, file: name, detail: { file: name, valid: true, triangleCount: 12, pass: true }, leakedHandles: 0, rssBytes: 1000 }) + "\\n");',
        '    process.stdout.write(JSON.stringify({ event: "recycle", reason: "RSS_WATERMARK", nextIndex: i + 1, rssBytes: 1000 }) + "\\n");',
        '    process.exit(0);',
        '  }',
        '  if (name === "02_hang.step") {',
        '    setTimeout(() => {}, 60_000);',
        '    await new Promise(() => {});',
        '  }',
        '  if (name === "03_crash.step") {',
        '    process.stderr.write("Simulated WASM abort()\\n");',
        '    process.exit(134);',
        '  }',
        '  process.stdout.write(JSON.stringify({ event: "done", index: i, file: name, detail: { file: name, valid: true, triangleCount: 12, pass: true }, leakedHandles: 0, rssBytes: 1000 }) + "\\n");',
        '}',
        'process.stdout.write(JSON.stringify({ event: "chunk_done", processed: 1, peakRssBytes: 1000 }) + "\\n");',
      ].join('\n'),
      'utf8',
    );

    const trapOutcome = await replayMod.replayAbcStep1000({
      cacheDir: trapDir,
      forceSubprocess: true,
      chunkSize: 10,
      concurrency: 1,
      modelTimeoutMs: 350,
      workerScriptPath: mockWorkerPath,
    });
    expect(trapOutcome.status).toBe('measured');
    expect(trapOutcome.crashes).toBe(2); // 1 SIGKILL timeout + 1 crash exit(134)
    expect(trapOutcome.recycles).toBe(1); // 01_recycle recycled cleanly without counting as a crash!
    expect(trapOutcome.childSpawns).toBe(4); // initial + post-recycle + post-SIGKILL + post-crash
    expect(trapOutcome.result?.pass).toBe(false);
    expect(trapOutcome.result?.passedTestCount).toBe(2); // 01_recycle + 04_good both passed!
    expect(trapOutcome.result?.testCount).toBe(4);
    expect(trapOutcome.details[1]?.crashOrTimeout).toBe(true);
    expect(String(trapOutcome.details[1]?.error)).toContain('MODEL_TIMEOUT');
    expect(trapOutcome.details[2]?.crashOrTimeout).toBe(true);
    expect(String(trapOutcome.details[2]?.error)).toContain('WORKER_EXIT_134');
    expect(trapOutcome.details[3]?.pass).toBe(true);

    // 3. --write-summary emits compact zero-CAD-asset CorpusReplaySummaryV1 for measured corpora, and zero files on empty cache (CLI exit 0, 0 network calls)
    const summaryOutDir = createTempDir('sjcad-summary-out-');
    const measuredAll = await replayMod.replayAllCachedCorpora({
      corpus: 'abc-step-1000',
      cacheDir,
      kernel,
      writeSummary: true,
      summaryDir: summaryOutDir,
      hostClass: 'desktop',
      commit: 'dba0e34',
    });
    expect(measuredAll.writtenSummaries).toHaveLength(1);
    const summaryFile = measuredAll.writtenSummaries![0]!;
    const summaryJson = JSON.parse(readFileSync(summaryFile, 'utf8')) as CorpusReplaySummaryV1;
    expect(summaryJson.schemaVersion).toBe('1.0.0');
    expect(summaryJson.corpusId).toBe('abc-step-1000');
    expect(summaryJson.metricId).toBe('X-05');
    expect(summaryJson.commit).toBe('dba0e34');
    expect(summaryJson.hostClass).toBe('desktop');
    expect(summaryJson.totalModels).toBe(2);
    expect(summaryJson.passedModels).toBe(2);
    expect(summaryJson.crashes).toBe(0);
    expect(summaryJson.leakedHandles).toBe(0);
    expect(summaryJson.result.id).toBe('X-05');

    const emptyCache = createTempDir('sjcad-cli-empty-cache-');
    const emptySummaryDir = createTempDir('sjcad-cli-empty-summary-');
    const cliEmpty = spawnSync(
      process.execPath,
      [
        REPLAY_SCRIPT_PATH,
        `--cache-dir=${emptyCache}`,
        `--write-summary=${emptySummaryDir}`,
        '--json',
      ],
      { encoding: 'utf8' },
    );
    expect(cliEmpty.status).toBe(0);
    const cliParsed = JSON.parse(cliEmpty.stdout) as ReplaySummary;
    expect(cliParsed.entries).toHaveLength(4);
    expect(cliParsed.entries.every((e) => e.status === 'skipped' && e.result === null)).toBe(true);
    expect(cliParsed.writtenSummaries).toEqual([]);
  }, 30_000);
});
