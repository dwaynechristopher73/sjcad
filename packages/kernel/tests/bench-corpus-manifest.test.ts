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
  type LicenseAckRecord,
} from '../src/bench/corpus-manifest.js';
import {
  createOcctWasmKernel,
  getMetricSpec,
  type BRepKernel,
  type MetricResult,
} from '../src/index.js';

interface ReplayEntry {
  readonly corpusId: string;
  readonly metricId: string;
  readonly status: 'measured' | 'skipped';
  readonly skipped?: string;
  readonly result: MetricResult | null;
  readonly leakedHandles: number;
}

interface ReplaySummary {
  readonly cacheDir: string;
  readonly entries: readonly ReplayEntry[];
  readonly results: readonly MetricResult[];
  readonly verifyFailed: boolean;
}

interface ReplayCorporaModule {
  readonly SKIPPED_NOT_CACHED_REASON: string;
  readonly countStepSolidBodies: (stepText: string) => number;
  readonly replayNistMbePmi: (options?: {
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
  }) => Promise<ReplayEntry>;
  readonly replayFusion360Gallery: (options?: {
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
  }) => Promise<ReplayEntry>;
  readonly replayAbcStep1000: (options?: {
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
    readonly maxModels?: number;
  }) => Promise<ReplayEntry>;
  readonly replayVoron24Assembly: (options?: {
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
  }) => Promise<ReplayEntry>;
  readonly replayAllCachedCorpora: (options?: {
    readonly corpus?: string;
    readonly cacheDir?: string;
    readonly kernel?: BRepKernel;
  }) => Promise<ReplaySummary>;
}

interface FetchCorporaModule {
  readonly extractZipArchive: (zipPath: string, targetDir: string) => readonly string[];
  readonly parseFetchArgs: (
    argv: readonly string[],
    defaultCacheDir?: string,
  ) => {
    readonly corpus: string;
    readonly dryRun: boolean;
    readonly acceptLicenses: boolean;
    readonly allowUnpinned: boolean;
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
    },
  ) => Promise<{
    readonly executed: boolean;
    readonly dryRun: boolean;
    readonly licenseAcceptanceMissing: boolean;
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
});
