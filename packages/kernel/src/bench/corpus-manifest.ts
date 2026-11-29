import type { MetricSpec } from './metric-registry.js';
import type { MetricResult } from './report-schema.js';

/** Canonical identifiers for external out-of-git benchmark corpora (ADR 011 §6, ADR 020 §4). */
export const CORPUS_IDS = [
  'fusion360-gallery',
  'nist-mbe-pmi',
  'abc-step-1000',
  'voron-2.4',
] as const;

/** Union of supported external benchmark corpus identifiers. */
export type CorpusId = (typeof CORPUS_IDS)[number];

/** Default repository-relative ignored cache directory for downloaded corpora. */
export const DEFAULT_CORPUS_CACHE_DIR = '.corpus-cache';

/** License acknowledgment marker written inside each cached corpus subdirectory. */
export const LICENSE_ACK_FILENAME = '.license-ack.json';

/**
 * Sentinel value indicating an upstream file checksum has not yet been pinned
 * from an online fetch. Never substitute a fabricated SHA-256 hex digest.
 */
export const PENDING_SHA256_PIN = 'PENDING_ONLINE_PIN';

const SHA256_HEX_RE = /^[0-9a-fA-F]{64}$/;

/** Pinned, license-annotated descriptor for an out-of-git benchmark corpus. */
export interface CorpusDescriptor {
  readonly id: CorpusId;
  readonly name: string;
  readonly description: string;
  readonly license: string;
  readonly licenseUrl: string;
  readonly licenseNotice: string;
  readonly redistributionAllowed: boolean;
  readonly pinnedRef: string;
  readonly cacheSubdir: string;
  readonly expectedModelCount: number;
  readonly sha256Checksums: Readonly<Record<string, string>>;
  readonly metricIds: readonly MetricSpec['id'][];
  readonly downloadUrls: Readonly<Record<string, string>>;
}

/** Recorded user license acknowledgment stored inside a local corpus cache directory. */
export interface LicenseAckRecord {
  readonly corpusId: CorpusId;
  readonly license: string;
  readonly pinnedRef: string;
  readonly accepted: boolean;
  readonly acceptedAtIso: string;
}

/** Validation outcome for a single pinned file in a local corpus cache. */
export interface CorpusFileValidationEntry {
  readonly filename: string;
  readonly expectedSha256: string;
  readonly observedSha256: string | null;
  readonly status: 'ok' | 'mismatch' | 'missing' | 'unpinned';
}

/** Aggregate cache integrity and license-hygiene validation result for a corpus. */
export interface CorpusCacheValidationResult {
  readonly corpusId: CorpusId;
  readonly ok: boolean;
  readonly licenseAccepted: boolean;
  readonly licenseErrors: readonly string[];
  readonly entries: readonly CorpusFileValidationEntry[];
  readonly missingFiles: readonly string[];
  readonly mismatchedFiles: readonly string[];
  readonly unpinnedFiles: readonly string[];
}

/** Options controlling corpus cache validation behavior. */
export interface ValidateCorpusCacheOptions {
  /**
   * When true, files whose manifest checksum is `PENDING_SHA256_PIN` are accepted
   * as long as the local file exists and has a valid 64-hex observed SHA-256.
   * Defaults to `false` (strict pinned-checksum enforcement).
   */
  readonly allowUnpinned?: boolean | undefined;
}

/** Length unit detected from ISO 10303-21 STEP unit declarations. */
export type StepLengthUnit = 'mm' | 'cm' | 'm' | 'in' | 'unknown';

/** Compact zero-CAD-asset aggregate summary emitted by `replay-corpora.mjs --write-summary`. */
export interface CorpusReplaySummaryV1 {
  readonly schemaVersion: '1.0.0';
  readonly corpusId: CorpusId;
  readonly metricId: 'F-02' | 'X-03' | 'X-05' | 'P-14';
  readonly pinnedRef: string;
  readonly manifestChecksumsPinned: boolean;
  readonly licenseAccepted: boolean;
  readonly commit: string;
  readonly generatedAtIso: string;
  readonly hostClass: 'desktop' | 'ci';
  readonly totalModels: number;
  readonly passedModels: number;
  readonly crashes: number;
  readonly leakedHandles: number;
  readonly result: MetricResult;
}

/** Parsed CAx-IF geometric validation properties extracted from STEP AP214/AP242 text. */
export interface StepValidationProperties {
  /** Raw volume value in the STEP file's native length unit cubed. */
  readonly volume: number | null;
  /** Raw surface area value in the STEP file's native length unit squared. */
  readonly surfaceArea: number | null;
  /** Raw centroid coordinates in the STEP file's native length unit. */
  readonly centroid: readonly [number, number, number] | null;
  /** Detected length unit from STEP `SI_UNIT` / `CONVERSION_BASED_UNIT` entities. */
  readonly lengthUnit: StepLengthUnit;
  /** Effective volume converted to canonical SJ Cad cubic millimeters (`mm^3`). */
  readonly volumeMm3: number | null;
  /** Primary (part-level or first solid) GVP volume in canonical `mm^3`. */
  readonly primaryVolumeMm3: number | null;
  /** Aggregated total GVP volume across all solid bodies in canonical `mm^3`. */
  readonly totalVolumeMm3: number | null;
  /** All distinct GVP volume entries parsed from the STEP file in canonical `mm^3`. */
  readonly volumesMm3: readonly number[];
  /** Effective surface area converted to canonical SJ Cad square millimeters (`mm^2`). */
  readonly surfaceAreaMm2: number | null;
  /** All distinct GVP surface area entries parsed from the STEP file in canonical `mm^2`. */
  readonly surfaceAreasMm2: readonly number[];
  /** Centroid converted to canonical SJ Cad millimeters (`mm`). */
  readonly centroidMm: readonly [number, number, number] | null;
  /** Descriptive validation-property strings found in `DESCRIPTIVE_REPRESENTATION_ITEM`. */
  readonly descriptions: readonly string[];
  /** Total STEP `#id` entity instances scanned from the `DATA` section. */
  readonly rawEntityCount: number;
}

/**
 * Canonical pinned corpus manifest (ADR 011 §6).
 * External corpora are NEVER committed to Git and must be fetched into `.corpus-cache/`
 * only after explicit user license acceptance (`--accept-licenses`).
 */
export const CORPUS_MANIFEST: readonly CorpusDescriptor[] = [
  {
    id: 'fusion360-gallery',
    name: 'Fusion 360 Gallery Reconstruction Dataset (Test Split)',
    description:
      'Autodesk Research Fusion 360 Gallery Reconstruction dataset test split (1,725 parametric CAD designs with ground-truth STEP solids for F-02 replay validation).',
    license: 'MIT (code/metadata) / CC-BY-NC-4.0 (CAD dataset — non-commercial research/evaluation)',
    licenseUrl:
      'https://github.com/AutodeskAILab/Fusion360GalleryDataset/blob/master/LICENSE.md',
    licenseNotice:
      'Autodesk Fusion 360 Gallery Dataset is licensed under MIT (code) and CC-BY-NC-4.0 (dataset). Redistribution in Git is prohibited; download into local ignored .corpus-cache/ only for local evaluation.',
    redistributionAllowed: false,
    pinnedRef: 'AutodeskAILab/Fusion360GalleryDataset@r1.0.1-test-1725',
    cacheSubdir: 'fusion360-gallery',
    expectedModelCount: 1725,
    metricIds: ['F-02'],
    downloadUrls: {
      'train_test.json':
        'https://fusion-360-gallery-dataset.s3-us-west-2.amazonaws.com/reconstruction/r1.0.1/train_test.json',
      'r1.0.1.zip':
        'https://fusion-360-gallery-dataset.s3-us-west-2.amazonaws.com/reconstruction/r1.0.1/r1.0.1.zip',
    },
    sha256Checksums: {
      'train_test.json': PENDING_SHA256_PIN,
      'r1.0.1.zip': PENDING_SHA256_PIN,
    },
  },
  {
    id: 'nist-mbe-pmi',
    name: 'NIST MBE PMI Validation & Conformance Test Cases (CTC/FTC/STC)',
    description:
      'NIST Model-Based Enterprise (MBE) STEP AP242 Complex, Fundamental, and Simple Test Cases (CTC/FTC/STC) with embedded CAx-IF geometric validation properties for X-03.',
    license: 'US Government Public Domain (17 U.S.C. § 105)',
    licenseUrl:
      'https://www.nist.gov/open/copyright-fair-use-and-licensing-statements-srd-data-software-and-technical-series-publications',
    licenseNotice:
      'NIST MBE PMI CAD test cases are US Government public-domain works (17 U.S.C. § 105), provided without warranty. Stored out-of-git in .corpus-cache/ per ADR 011 §6.',
    redistributionAllowed: true,
    pinnedRef: 'nist-mbe-pmi-ap242-ctc-ftc-stc-v1',
    cacheSubdir: 'nist-mbe-pmi',
    expectedModelCount: 5,
    metricIds: ['X-03'],
    downloadUrls: {
      'nist_ctc_01_asme1_ap242.stp':
        'https://raw.githubusercontent.com/usnistgov/SFA/master/test_files/nist_ctc_01_asme1_ap242.stp',
      'nist_ctc_02_asme1_ap242.stp':
        'https://raw.githubusercontent.com/usnistgov/SFA/master/test_files/nist_ctc_02_asme1_ap242.stp',
      'nist_ctc_03_asme1_ap242.stp':
        'https://raw.githubusercontent.com/usnistgov/SFA/master/test_files/nist_ctc_03_asme1_ap242.stp',
      'nist_ftc_06_asme1_ap242.stp':
        'https://raw.githubusercontent.com/usnistgov/SFA/master/test_files/nist_ftc_06_asme1_ap242.stp',
      'nist_stc_06_asme1_ap242.stp':
        'https://raw.githubusercontent.com/usnistgov/SFA/master/test_files/nist_stc_06_asme1_ap242.stp',
    },
    sha256Checksums: {
      'nist_ctc_01_asme1_ap242.stp': PENDING_SHA256_PIN,
      'nist_ctc_02_asme1_ap242.stp': PENDING_SHA256_PIN,
      'nist_ctc_03_asme1_ap242.stp': PENDING_SHA256_PIN,
      'nist_ftc_06_asme1_ap242.stp': PENDING_SHA256_PIN,
      'nist_stc_06_asme1_ap242.stp': PENDING_SHA256_PIN,
    },
  },
  {
    id: 'abc-step-1000',
    name: 'ABC Dataset Pinned 1,000-Model STEP Subset',
    description:
      'Pinned 1,000-model STEP subset from chunk 0000 of the ABC (A Big CAD Model) Dataset for X-05 import validity, tessellation, and zero-leak stress testing.',
    license: 'MIT (dataset tooling/metadata) / Onshape Public Terms of Use (CAD models)',
    licenseUrl: 'https://deep-geometry.github.io/abc-dataset/',
    licenseNotice:
      'ABC Dataset CAD models originate from Onshape Public documents and are subject to Onshape Terms of Use alongside the MIT dataset license. Redistribution in Git is prohibited; download into local ignored .corpus-cache/ only.',
    redistributionAllowed: false,
    pinnedRef: 'abc-dataset-v00-step-chunk0000-first1000',
    cacheSubdir: 'abc-step-1000',
    expectedModelCount: 1000,
    metricIds: ['X-05'],
    downloadUrls: {
      'abc_0000_step_v00.7z':
        'https://archive.nyu.edu/bitstream/2451/43778/2/abc_0000_step_v00.7z',
    },
    sha256Checksums: {
      'abc_0000_step_v00.7z': PENDING_SHA256_PIN,
    },
  },
  {
    id: 'voron-2.4',
    name: 'Voron 2.4r2 Real Multi-Part 3D Printer Assembly (MG-5)',
    description:
      'Pinned VoronDesign Voron 2.4r2 STEP assembly archive for MG-5 real large-assembly import latency (P-14), peak memory (P-12), viewport FPS (A-03 / P-10), and zero-leak (P-13) benchmarking.',
    license: 'GPL-3.0-only',
    licenseUrl: 'https://github.com/VoronDesign/Voron-2/blob/V2.4r2/LICENSE',
    licenseNotice:
      'Voron 2.4 CAD files are licensed under GPL-3.0-only. Redistribution in Git is strictly prohibited; download into local ignored .corpus-cache/voron-2.4/ only after explicit --accept-licenses.',
    redistributionAllowed: false,
    pinnedRef: 'VoronDesign/Voron-2@45128487e8e8e4aa113bb2cbfdf5bf6752d242d3',
    cacheSubdir: 'voron-2.4',
    expectedModelCount: 1,
    metricIds: ['A-03', 'P-10', 'P-12', 'P-14'],
    downloadUrls: {
      'VORON2.4_Assembly.step.zip':
        'https://raw.githubusercontent.com/VoronDesign/Voron-2/45128487e8e8e4aa113bb2cbfdf5bf6752d242d3/CAD/VORON2.4_Assembly.step.zip',
    },
    sha256Checksums: {
      'VORON2.4_Assembly.step.zip': PENDING_SHA256_PIN,
    },
  },
] as const;

let cachedCorpusById: ReadonlyMap<string, CorpusDescriptor> | null = null;

function getCorpusByIdMap(): ReadonlyMap<string, CorpusDescriptor> {
  if (cachedCorpusById === null) {
    cachedCorpusById = new Map<string, CorpusDescriptor>(
      CORPUS_MANIFEST.map((descriptor) => [descriptor.id, descriptor]),
    );
  }
  return cachedCorpusById;
}

/** Look up a pinned corpus descriptor by canonical CorpusId. */
export function getCorpusDescriptor(id: string): CorpusDescriptor | undefined {
  return getCorpusByIdMap().get(id);
}

/** Check whether a string is a valid 64-character hexadecimal SHA-256 digest. */
export function isValidSha256Hex(value: string): boolean {
  return SHA256_HEX_RE.test(value);
}

/** Compute relative error `|measured - expected| / max(|expected|, 1e-30)`. */
export function computeRelativeError(measured: number, expected: number): number {
  if (!Number.isFinite(measured) || !Number.isFinite(expected)) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.abs(measured - expected) / Math.max(Math.abs(expected), 1e-30);
}

/**
 * Validate local cache integrity for a corpus using precomputed SHA-256 digests
 * and the recorded `.license-ack.json` metadata.
 *
 * Pure headless helper: accepts caller-computed SHA-256 digests so `packages/kernel/src`
 * stays 100% free of Node/DOM/filesystem imports.
 */
export function validateCorpusCacheEntries(
  descriptor: CorpusDescriptor,
  observedChecksums: Readonly<Record<string, string | null | undefined>>,
  licenseAck: LicenseAckRecord | null | undefined,
  options?: ValidateCorpusCacheOptions,
): CorpusCacheValidationResult {
  const allowUnpinned = options?.allowUnpinned === true;
  const licenseErrors: string[] = [];

  if (licenseAck === null || licenseAck === undefined) {
    licenseErrors.push(
      `Missing ${LICENSE_ACK_FILENAME} license acknowledgment for corpus "${descriptor.id}".`,
    );
  } else {
    if (licenseAck.corpusId !== descriptor.id) {
      licenseErrors.push(
        `License acknowledgment corpusId "${licenseAck.corpusId}" does not match "${descriptor.id}".`,
      );
    }
    if (!licenseAck.accepted) {
      licenseErrors.push(`License acknowledgment for "${descriptor.id}" is not accepted.`);
    }
    if (licenseAck.pinnedRef !== descriptor.pinnedRef) {
      licenseErrors.push(
        `License acknowledgment pinnedRef "${licenseAck.pinnedRef}" does not match expected "${descriptor.pinnedRef}".`,
      );
    }
    if (licenseAck.license !== descriptor.license) {
      licenseErrors.push(
        `License acknowledgment license "${licenseAck.license}" does not match expected "${descriptor.license}".`,
      );
    }
    if (licenseAck.acceptedAtIso.trim().length === 0) {
      licenseErrors.push(`License acknowledgment acceptedAtIso must be a non-empty ISO timestamp.`);
    }
  }

  const licenseAccepted = licenseErrors.length === 0;
  const entries: CorpusFileValidationEntry[] = [];
  const missingFiles: string[] = [];
  const mismatchedFiles: string[] = [];
  const unpinnedFiles: string[] = [];

  for (const [filename, expectedSha256] of Object.entries(descriptor.sha256Checksums)) {
    const rawObserved = observedChecksums[filename];
    const observedSha256 =
      typeof rawObserved === 'string' && rawObserved.trim().length > 0
        ? rawObserved.trim().toLowerCase()
        : null;

    if (observedSha256 === null) {
      entries.push({ filename, expectedSha256, observedSha256: null, status: 'missing' });
      missingFiles.push(filename);
      continue;
    }

    if (expectedSha256 === PENDING_SHA256_PIN || !isValidSha256Hex(expectedSha256)) {
      if (allowUnpinned && isValidSha256Hex(observedSha256)) {
        entries.push({ filename, expectedSha256, observedSha256, status: 'ok' });
      } else {
        entries.push({ filename, expectedSha256, observedSha256, status: 'unpinned' });
        unpinnedFiles.push(filename);
      }
      continue;
    }

    if (isValidSha256Hex(observedSha256) && observedSha256 === expectedSha256.toLowerCase()) {
      entries.push({ filename, expectedSha256, observedSha256, status: 'ok' });
    } else {
      entries.push({ filename, expectedSha256, observedSha256, status: 'mismatch' });
      mismatchedFiles.push(filename);
    }
  }

  const ok =
    licenseAccepted &&
    missingFiles.length === 0 &&
    mismatchedFiles.length === 0 &&
    unpinnedFiles.length === 0;

  return {
    corpusId: descriptor.id,
    ok,
    licenseAccepted,
    licenseErrors,
    entries,
    missingFiles,
    mismatchedFiles,
    unpinnedFiles,
  };
}

// ---------------------------------------------------------------------------
// ISO 10303-21 STEP CAx-IF Geometric Validation Property Parser (Pure TS)
// ---------------------------------------------------------------------------

interface ParsedStepEntity {
  readonly id: number;
  readonly type: string;
  readonly argsRaw: string;
  readonly raw: string;
}

/** Strip STEP Part 21 block comments while preserving single-quoted strings. */
function stripStepComments(text: string): string {
  let out = '';
  let inString = false;
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    const next = i + 1 < text.length ? text[i + 1] : '';
    if (!inString && ch === '/' && next === '*') {
      const endIdx = text.indexOf('*/', i + 2);
      if (endIdx === -1) {
        break;
      }
      i = endIdx + 2;
      continue;
    }
    if (ch === "'") {
      out += ch;
      if (inString && next === "'") {
        // Escaped apostrophe inside STEP string literal
        out += next;
        i += 2;
        continue;
      }
      inString = !inString;
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/** Split a STEP statement list by top-level `;` respecting single-quoted strings. */
function splitStepStatements(dataSection: string): string[] {
  const statements: string[] = [];
  let start = 0;
  let inString = false;
  for (let i = 0; i < dataSection.length; i += 1) {
    const ch = dataSection[i]!;
    if (ch === "'") {
      if (inString && i + 1 < dataSection.length && dataSection[i + 1] === "'") {
        i += 1;
        continue;
      }
      inString = !inString;
    } else if (!inString && ch === ';') {
      const stmt = dataSection.slice(start, i).trim();
      if (stmt.length > 0) {
        statements.push(stmt);
      }
      start = i + 1;
    }
  }
  return statements;
}

/** Split top-level comma-separated STEP arguments respecting parentheses and single-quoted strings. */
function splitTopLevelStepArgs(argsRaw: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inString = false;
  let start = 0;
  for (let i = 0; i < argsRaw.length; i += 1) {
    const ch = argsRaw[i]!;
    if (ch === "'") {
      if (inString && i + 1 < argsRaw.length && argsRaw[i + 1] === "'") {
        i += 1;
        continue;
      }
      inString = !inString;
    } else if (!inString) {
      if (ch === '(') {
        depth += 1;
      } else if (ch === ')') {
        depth -= 1;
      } else if (ch === ',' && depth === 0) {
        args.push(argsRaw.slice(start, i).trim());
        start = i + 1;
      }
    }
  }
  const tail = argsRaw.slice(start).trim();
  if (tail.length > 0) {
    args.push(tail);
  }
  return args;
}

function unquoteStepString(token: string | undefined): string {
  if (token === undefined) {
    return '';
  }
  const trimmed = token.trim();
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replaceAll("''", "'");
  }
  return trimmed;
}

function parseStepEntityRef(token: string | undefined): number | null {
  if (token === undefined) {
    return null;
  }
  const match = /^#(\d+)$/.exec(token.trim());
  return match !== null ? Number(match[1]) : null;
}

function parseStepRefList(token: string | undefined): number[] {
  if (token === undefined) {
    return [];
  }
  const refs: number[] = [];
  const re = /#(\d+)/g;
  let match: RegExpExecArray | null = re.exec(token);
  while (match !== null) {
    refs.push(Number(match[1]));
    match = re.exec(token);
  }
  return refs;
}

function parseStepNumber(token: string | undefined): number | null {
  if (token === undefined) {
    return null;
  }
  const trimmed = token.trim();
  if (trimmed.length === 0 || trimmed === '$' || trimmed === '*') {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function parseStepEntities(stepText: string): Map<number, ParsedStepEntity> {
  const cleaned = stripStepComments(stepText);
  const dataMatch = /\bDATA\s*;([\s\S]*?)\bENDSEC\s*;/i.exec(cleaned);
  const body = dataMatch !== null ? dataMatch[1]! : cleaned;
  const statements = splitStepStatements(body);
  const entities = new Map<number, ParsedStepEntity>();

  for (const stmt of statements) {
    const compact = stmt.replace(/\s+/g, ' ').trim();
    const headerMatch = /^#(\d+)\s*=\s*([A-Z0-9_]+)\s*\(([\s\S]*)\)$/i.exec(compact);
    if (headerMatch !== null) {
      const id = Number(headerMatch[1]);
      const type = headerMatch[2]!.toUpperCase();
      const argsRaw = headerMatch[3]!.trim();
      entities.set(id, { id, type, argsRaw, raw: compact });
      continue;
    }

    // Complex entity instance: #10 = ( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI., .METRE.) )
    const complexMatch = /^#(\d+)\s*=\s*\(([\s\S]*)\)$/.exec(compact);
    if (complexMatch !== null) {
      const id = Number(complexMatch[1]);
      entities.set(id, { id, type: 'COMPLEX_ENTITY', argsRaw: complexMatch[2]!.trim(), raw: compact });
    }
  }

  return entities;
}

function detectStepLengthUnit(entities: ReadonlyMap<number, ParsedStepEntity>): StepLengthUnit {
  for (const entity of entities.values()) {
    const upper = entity.raw.toUpperCase();
    if (!upper.includes('LENGTH_UNIT')) {
      continue;
    }
    if (upper.includes('CONVERSION_BASED_UNIT') && upper.includes("'INCH'")) {
      return 'in';
    }
    if (upper.includes('SI_UNIT') && upper.includes('.METRE.')) {
      if (upper.includes('.MILLI.')) {
        return 'mm';
      }
      if (upper.includes('.CENTI.')) {
        return 'cm';
      }
      if (/\bSI_UNIT\s*\(\s*\$\s*,\s*\.METRE\.\s*\)/.test(upper)) {
        return 'm';
      }
    }
  }

  // Fallback for standalone unit lines without complex LENGTH_UNIT wrapper
  for (const entity of entities.values()) {
    const upper = entity.raw.toUpperCase();
    if (upper.includes('CONVERSION_BASED_UNIT') && upper.includes("'INCH'")) {
      return 'in';
    }
    if (entity.type === 'SI_UNIT' && upper.includes('.METRE.')) {
      if (upper.includes('.MILLI.')) {
        return 'mm';
      }
      if (upper.includes('.CENTI.')) {
        return 'cm';
      }
      if (/\(\s*\$\s*,\s*\.METRE\.\s*\)/.test(upper)) {
        return 'm';
      }
    }
  }

  return 'unknown';
}

function getLengthScaleToMm(unit: StepLengthUnit): number {
  switch (unit) {
    case 'mm':
    case 'unknown':
      return 1;
    case 'cm':
      return 10;
    case 'm':
      return 1000;
    case 'in':
      return 25.4;
  }
}

interface ComplexEntityPart {
  readonly type: string;
  readonly argsRaw: string;
}

/**
 * Parse sub-instances inside a STEP Part 21 complex entity body:
 * `( MEASURE_REPRESENTATION_ITEM() MEASURE_WITH_UNIT(VOLUME_MEASURE(12500), #10) REPRESENTATION_ITEM('volume') )`
 */
function parseComplexEntityParts(argsRaw: string): ComplexEntityPart[] {
  const parts: ComplexEntityPart[] = [];
  let i = 0;
  const len = argsRaw.length;
  while (i < len) {
    while (i < len && /\s/.test(argsRaw[i]!)) {
      i += 1;
    }
    if (i >= len) {
      break;
    }
    const nameStart = i;
    while (i < len && /[A-Za-z0-9_]/.test(argsRaw[i]!)) {
      i += 1;
    }
    const type = argsRaw.slice(nameStart, i).toUpperCase();
    while (i < len && /\s/.test(argsRaw[i]!)) {
      i += 1;
    }
    if (type.length === 0 || i >= len || argsRaw[i] !== '(') {
      i += 1;
      continue;
    }
    const argsStart = i + 1;
    let depth = 1;
    let inString = false;
    i += 1;
    while (i < len && depth > 0) {
      const ch = argsRaw[i]!;
      if (ch === "'") {
        if (inString && i + 1 < len && argsRaw[i + 1] === "'") {
          i += 2;
          continue;
        }
        inString = !inString;
      } else if (!inString) {
        if (ch === '(') {
          depth += 1;
        } else if (ch === ')') {
          depth -= 1;
        }
      }
      i += 1;
    }
    const subArgsRaw = argsRaw.slice(argsStart, Math.max(argsStart, i - 1)).trim();
    parts.push({ type, argsRaw: subArgsRaw });
  }
  return parts;
}

/**
 * Resolve an explicit STEP `#unitRef` entity to a linear length scale factor into millimeters.
 * Supports `SI_UNIT`, `CONVERSION_BASED_UNIT`, `DERIVED_UNIT`/`DERIVED_UNIT_ELEMENT`,
 * and complex unit combinations (`LENGTH_UNIT`, `AREA_UNIT`, `VOLUME_UNIT`).
 */
function resolveUnitLengthScaleToMm(
  unitRef: number | null,
  entities: ReadonlyMap<number, ParsedStepEntity>,
  defaultUnit: StepLengthUnit,
  depth = 0,
): number {
  if (unitRef === null || depth > 6) {
    return getLengthScaleToMm(defaultUnit);
  }
  const unitEntity = entities.get(unitRef);
  if (unitEntity === undefined) {
    return getLengthScaleToMm(defaultUnit);
  }

  const upper = unitEntity.raw.toUpperCase();

  if (upper.includes('CONVERSION_BASED_UNIT')) {
    if (
      upper.includes("'INCH'") ||
      upper.includes("'INCHES'") ||
      upper.includes("'CUBIC INCH'") ||
      upper.includes("'CUBIC_INCH'") ||
      upper.includes("'SQUARE INCH'") ||
      upper.includes("'SQUARE_INCH'") ||
      upper.includes("'IN'")
    ) {
      return 25.4;
    }
    if (upper.includes("'FOOT'") || upper.includes("'FEET'") || upper.includes("'FT'")) {
      return 304.8;
    }
    if (upper.includes("'MILLIMETRE'") || upper.includes("'MILLIMETER'") || upper.includes("'MM'")) {
      return 1;
    }
    if (upper.includes("'CENTIMETRE'") || upper.includes("'CENTIMETER'") || upper.includes("'CM'")) {
      return 10;
    }
    if (upper.includes("'METRE'") || upper.includes("'METER'")) {
      return 1000;
    }
    // Check explicit conversion factor MEASURE_WITH_UNIT reference inside CONVERSION_BASED_UNIT(name, #factor)
    const convParts =
      unitEntity.type === 'COMPLEX_ENTITY'
        ? parseComplexEntityParts(unitEntity.argsRaw)
        : [{ type: unitEntity.type, argsRaw: unitEntity.argsRaw }];
    for (const part of convParts) {
      if (part.type === 'CONVERSION_BASED_UNIT') {
        const cArgs = splitTopLevelStepArgs(part.argsRaw);
        const factorRef = parseStepEntityRef(cArgs[1]);
        if (factorRef !== null) {
          const factorEntity = entities.get(factorRef);
          if (factorEntity !== undefined) {
            const factorParts =
              factorEntity.type === 'COMPLEX_ENTITY'
                ? parseComplexEntityParts(factorEntity.argsRaw)
                : [{ type: factorEntity.type, argsRaw: factorEntity.argsRaw }];
            for (const fp of factorParts) {
              if (fp.type === 'MEASURE_WITH_UNIT' || fp.type === 'LENGTH_MEASURE_WITH_UNIT') {
                const fArgs = splitTopLevelStepArgs(fp.argsRaw);
                const typed = parseTypedMeasureValue(fArgs[0]);
                const baseRef = parseStepEntityRef(fArgs[1]);
                if (typed !== null && typed.value > 0) {
                  const baseScale = resolveUnitLengthScaleToMm(
                    baseRef,
                    entities,
                    defaultUnit,
                    depth + 1,
                  );
                  return typed.value * baseScale;
                }
              }
            }
          }
        }
      }
    }
  }

  if (upper.includes('SI_UNIT') && upper.includes('.METRE.')) {
    if (upper.includes('.MILLI.')) {
      return 1;
    }
    if (upper.includes('.CENTI.')) {
      return 10;
    }
    if (upper.includes('.DECI.')) {
      return 100;
    }
    if (upper.includes('.MICRO.')) {
      return 0.001;
    }
    if (/\bSI_UNIT\s*\(\s*\$\s*,\s*\.METRE\.\s*\)/.test(upper)) {
      return 1000;
    }
  }

  if (unitEntity.type === 'DERIVED_UNIT' || upper.includes('DERIVED_UNIT(')) {
    const elemRefs = parseStepRefList(unitEntity.argsRaw);
    for (const elemRef of elemRefs) {
      const elem = entities.get(elemRef);
      if (elem !== undefined && elem.type === 'DERIVED_UNIT_ELEMENT') {
        const eArgs = splitTopLevelStepArgs(elem.argsRaw);
        const baseUnitRef = parseStepEntityRef(eArgs[0]);
        if (baseUnitRef !== null) {
          return resolveUnitLengthScaleToMm(baseUnitRef, entities, defaultUnit, depth + 1);
        }
      }
    }
  }

  return getLengthScaleToMm(defaultUnit);
}

function parseCartesianPointCoords(argsRaw: string): {
  readonly label: string;
  readonly coords: readonly [number, number, number];
} | null {
  const args = splitTopLevelStepArgs(argsRaw);
  if (args.length < 2) {
    return null;
  }
  const label = unquoteStepString(args[0]);
  const tupleRaw = args[1]!.trim();
  if (!tupleRaw.startsWith('(') || !tupleRaw.endsWith(')')) {
    return null;
  }
  const parts = splitTopLevelStepArgs(tupleRaw.slice(1, -1));
  if (parts.length < 3) {
    return null;
  }
  const x = parseStepNumber(parts[0]);
  const y = parseStepNumber(parts[1]);
  const z = parseStepNumber(parts[2]);
  if (x === null || y === null || z === null) {
    return null;
  }
  return { label, coords: [x, y, z] };
}

function parseTypedMeasureValue(
  expr: string | undefined,
): { readonly measureType: string; readonly value: number } | null {
  if (expr === undefined) {
    return null;
  }
  const match = /^([A-Z0-9_]+)\s*\(\s*([^)]+)\s*\)$/i.exec(expr.trim());
  if (match === null) {
    return null;
  }
  const value = parseStepNumber(match[2]);
  if (value === null) {
    return null;
  }
  return { measureType: match[1]!.toUpperCase(), value };
}

const VALIDATION_PROP_LABEL_RE =
  /geometric\s+validation\s+propert|validation\s+propert|volume|surface\s+area|wetted\s+area|cent(?:re|er)\s+of\s+(?:volume|mass|gravity|surface|area)|centroid/i;

const VOLUME_CENTROID_LABEL_RE =
  /cent(?:re|er)\s+of\s+(?:volume|mass|gravity)|\bcentroid\b/i;

const SURFACE_CENTROID_LABEL_RE = /cent(?:re|er)\s+of\s+(?:surface|area)/i;

type GvpScopeKind = 'part' | 'solid' | 'unknown';

/**
 * Parse NIST / CAx-IF geometric validation properties (`volume`, `surfaceArea`, `centroid`)
 * from ISO 10303-21 STEP AP214/AP242 text without any DOM, Node, or OCCT dependencies.
 *
 * Recognizes standard CAx-IF GVP structures (`PROPERTY_DEFINITION`,
 * `PROPERTY_DEFINITION_REPRESENTATION`, `REPRESENTATION`,
 * `DESCRIPTIVE_REPRESENTATION_ITEM`, `MEASURE_REPRESENTATION_ITEM`,
 * `VALUE_REPRESENTATION_ITEM`, `COMPLEX_ENTITY` GVP items with `MEASURE_WITH_UNIT`,
 * explicit `#unitRef` scaling, multi-body GVP aggregation, `VOLUME_MEASURE`,
 * `AREA_MEASURE`, and `CARTESIAN_POINT`).
 */
export function parseStepValidationProperties(stepText: string): StepValidationProperties {
  const entities = parseStepEntities(stepText);
  const lengthUnit = detectStepLengthUnit(entities);

  // 1. Collect entity IDs referenced by validation-property PROPERTY_DEFINITION / REPRESENTATION chains.
  const validationPropDefScopes = new Map<number, GvpScopeKind>();
  for (const entity of entities.values()) {
    if (entity.type !== 'PROPERTY_DEFINITION') {
      continue;
    }
    const args = splitTopLevelStepArgs(entity.argsRaw);
    const name = unquoteStepString(args[0]);
    const desc = unquoteStepString(args[1]);
    if (VALIDATION_PROP_LABEL_RE.test(name) || VALIDATION_PROP_LABEL_RE.test(desc)) {
      const targetRef = parseStepEntityRef(args[2]);
      const targetEntity = targetRef !== null ? entities.get(targetRef) : undefined;
      let scope: GvpScopeKind = 'unknown';
      if (targetEntity !== undefined) {
        if (targetEntity.type === 'PRODUCT_DEFINITION_SHAPE') {
          scope = 'part';
        } else if (
          targetEntity.type === 'SHAPE_ASPECT' ||
          targetEntity.type === 'MANIFOLD_SOLID_BREP' ||
          targetEntity.type === 'BREP_WITH_VOIDS' ||
          targetEntity.type === 'FACETED_BREP'
        ) {
          scope = 'solid';
        }
      }
      validationPropDefScopes.set(entity.id, scope);
    }
  }

  const validationRepScopes = new Map<number, GvpScopeKind>();
  for (const entity of entities.values()) {
    if (entity.type !== 'PROPERTY_DEFINITION_REPRESENTATION') {
      continue;
    }
    const args = splitTopLevelStepArgs(entity.argsRaw);
    const propDefRef = parseStepEntityRef(args[0]);
    const repRef = parseStepEntityRef(args[1]);
    if (repRef !== null && (propDefRef === null || validationPropDefScopes.has(propDefRef))) {
      const scope =
        propDefRef !== null ? (validationPropDefScopes.get(propDefRef) ?? 'unknown') : 'unknown';
      validationRepScopes.set(repRef, scope);
    }
  }

  // Also include REPRESENTATION entities explicitly named for validation properties.
  for (const entity of entities.values()) {
    if (
      entity.type !== 'REPRESENTATION' &&
      entity.type !== 'SHAPE_REPRESENTATION' &&
      entity.type !== 'REPRESENTATION_WITH_PARAMETERS'
    ) {
      continue;
    }
    const args = splitTopLevelStepArgs(entity.argsRaw);
    const repName = unquoteStepString(args[0]);
    if (VALIDATION_PROP_LABEL_RE.test(repName) && !validationRepScopes.has(entity.id)) {
      validationRepScopes.set(entity.id, 'unknown');
    }
  }

  const validationItemScopes = new Map<number, GvpScopeKind>();
  for (const [repId, scope] of validationRepScopes.entries()) {
    const rep = entities.get(repId);
    if (rep === undefined) {
      continue;
    }
    const args = splitTopLevelStepArgs(rep.argsRaw);
    const itemRefs = parseStepRefList(args[1]);
    for (const ref of itemRefs) {
      const existing = validationItemScopes.get(ref);
      if (existing === undefined || (existing === 'unknown' && scope !== 'unknown')) {
        validationItemScopes.set(ref, scope);
      }
    }
  }

  let firstVolumeRaw: number | null = null;
  let firstSurfaceAreaRaw: number | null = null;
  const partVolumesMm3: number[] = [];
  const solidVolumesMm3: number[] = [];
  const allVolumesMm3: number[] = [];
  const partAreasMm2: number[] = [];
  const solidAreasMm2: number[] = [];
  const allAreasMm2: number[] = [];

  let volumeCentroid: readonly [number, number, number] | null = null;
  let surfaceCentroid: readonly [number, number, number] | null = null;
  let fallbackRepCentroid: readonly [number, number, number] | null = null;
  const descriptions: string[] = [];

  const recordMeasure = (
    name: string,
    measure: { readonly measureType: string; readonly value: number },
    unitRef: number | null,
    scope: GvpScopeKind,
  ): void => {
    const itemScale = resolveUnitLengthScaleToMm(unitRef, entities, lengthUnit);
    if (measure.measureType === 'VOLUME_MEASURE' || /\bvolume\b/i.test(name)) {
      const volMm3 = measure.value * itemScale * itemScale * itemScale;
      if (firstVolumeRaw === null) {
        firstVolumeRaw = measure.value;
      }
      allVolumesMm3.push(volMm3);
      if (scope === 'part') {
        partVolumesMm3.push(volMm3);
      } else if (scope === 'solid') {
        solidVolumesMm3.push(volMm3);
      }
    } else if (measure.measureType === 'AREA_MEASURE' || /\barea\b/i.test(name)) {
      const areaMm2 = measure.value * itemScale * itemScale;
      if (firstSurfaceAreaRaw === null) {
        firstSurfaceAreaRaw = measure.value;
      }
      allAreasMm2.push(areaMm2);
      if (scope === 'part') {
        partAreasMm2.push(areaMm2);
      } else if (scope === 'solid') {
        solidAreasMm2.push(areaMm2);
      }
    }
  };

  const inspectComplexEntity = (
    entity: ParsedStepEntity,
    inValidationRep: boolean,
    scope: GvpScopeKind,
  ): void => {
    const parts = parseComplexEntityParts(entity.argsRaw);
    if (parts.length === 0) {
      return;
    }
    let hasMeasureItem = false;
    let hasDescriptiveItem = false;
    let label = '';
    let descText = '';
    let parsedMeasure: { readonly measureType: string; readonly value: number } | null = null;
    let unitRef: number | null = null;

    for (const part of parts) {
      if (part.type === 'REPRESENTATION_ITEM') {
        const args = splitTopLevelStepArgs(part.argsRaw);
        const itemLabel = unquoteStepString(args[0]);
        if (itemLabel.length > 0) {
          label = itemLabel;
        }
      } else if (part.type === 'DESCRIPTIVE_REPRESENTATION_ITEM') {
        hasDescriptiveItem = true;
        const args = splitTopLevelStepArgs(part.argsRaw);
        if (args.length >= 2) {
          const n = unquoteStepString(args[0]);
          const d = unquoteStepString(args[1]);
          if (n.length > 0 && label.length === 0) label = n;
          if (d.length > 0) descText = d;
        } else if (args.length === 1) {
          const d = unquoteStepString(args[0]);
          if (d.length > 0) descText = d;
        }
      } else if (
        part.type === 'MEASURE_REPRESENTATION_ITEM' ||
        part.type === 'VALUE_REPRESENTATION_ITEM' ||
        part.type === 'MEASURE_WITH_UNIT' ||
        part.type === 'VOLUME_MEASURE_WITH_UNIT' ||
        part.type === 'AREA_MEASURE_WITH_UNIT' ||
        part.type === 'LENGTH_MEASURE_WITH_UNIT'
      ) {
        hasMeasureItem = true;
        const args = splitTopLevelStepArgs(part.argsRaw);
        for (const arg of args) {
          if (parsedMeasure === null) {
            const candidate = parseTypedMeasureValue(arg);
            if (candidate !== null) {
              parsedMeasure = candidate;
              continue;
            }
          }
          if (unitRef === null) {
            const refCandidate = parseStepEntityRef(arg);
            if (refCandidate !== null) {
              unitRef = refCandidate;
              continue;
            }
          }
          if (label.length === 0 && arg.startsWith("'") && arg.endsWith("'")) {
            label = unquoteStepString(arg);
          }
        }
      }
    }

    if (hasDescriptiveItem && (inValidationRep || VALIDATION_PROP_LABEL_RE.test(entity.argsRaw))) {
      const entry =
        descText.length > 0 && descText !== label
          ? label.length > 0
            ? `${label}: ${descText}`
            : descText
          : label || descText;
      if (entry.length > 0 && !descriptions.includes(entry)) {
        descriptions.push(entry);
      }
    }

    if (hasMeasureItem && parsedMeasure !== null) {
      const isVolumeOrArea =
        parsedMeasure.measureType === 'VOLUME_MEASURE' ||
        parsedMeasure.measureType === 'AREA_MEASURE' ||
        /\b(?:volume|area)\b/i.test(label);
      if (isVolumeOrArea && (inValidationRep || VALIDATION_PROP_LABEL_RE.test(label) || parsedMeasure.measureType === 'VOLUME_MEASURE' || parsedMeasure.measureType === 'AREA_MEASURE')) {
        recordMeasure(label, parsedMeasure, unitRef, scope);
      }
    }
  };

  const inspectItem = (
    entity: ParsedStepEntity,
    inValidationRep: boolean,
    scope: GvpScopeKind,
  ): void => {
    if (entity.type === 'COMPLEX_ENTITY') {
      inspectComplexEntity(entity, inValidationRep, scope);
      return;
    }

    if (entity.type === 'DESCRIPTIVE_REPRESENTATION_ITEM') {
      if (!inValidationRep && !VALIDATION_PROP_LABEL_RE.test(entity.argsRaw)) {
        return;
      }
      const args = splitTopLevelStepArgs(entity.argsRaw);
      const name = unquoteStepString(args[0]);
      const desc = unquoteStepString(args[1]);
      const entry = desc.length > 0 && desc !== name ? `${name}: ${desc}` : name || desc;
      if (entry.length > 0 && !descriptions.includes(entry)) {
        descriptions.push(entry);
      }
      return;
    }

    if (
      entity.type === 'MEASURE_REPRESENTATION_ITEM' ||
      entity.type === 'VALUE_REPRESENTATION_ITEM'
    ) {
      const args = splitTopLevelStepArgs(entity.argsRaw);
      const name = unquoteStepString(args[0]);
      const measure = parseTypedMeasureValue(args[1]);
      if (measure === null) {
        return;
      }
      const unitRef = parseStepEntityRef(args[2]);
      recordMeasure(name, measure, unitRef, scope);
      return;
    }

    if (entity.type === 'CARTESIAN_POINT') {
      const parsed = parseCartesianPointCoords(entity.argsRaw);
      if (parsed === null) {
        return;
      }
      if (VOLUME_CENTROID_LABEL_RE.test(parsed.label)) {
        if (volumeCentroid === null || inValidationRep) {
          volumeCentroid = parsed.coords;
        }
      } else if (SURFACE_CENTROID_LABEL_RE.test(parsed.label)) {
        if (surfaceCentroid === null || inValidationRep) {
          surfaceCentroid = parsed.coords;
        }
      } else if (inValidationRep && fallbackRepCentroid === null) {
        fallbackRepCentroid = parsed.coords;
      }
    }
  };

  // First inspect entities linked from validation representations (highest authority).
  for (const [itemId, scope] of validationItemScopes.entries()) {
    const entity = entities.get(itemId);
    if (entity !== undefined) {
      inspectItem(entity, true, scope);
    }
  }

  // Second pass: catch direct validation items in partial/standalone STEP files.
  const hasValidationVolumes = allVolumesMm3.length > 0;
  const hasValidationAreas = allAreasMm2.length > 0;
  for (const entity of entities.values()) {
    if (validationItemScopes.has(entity.id)) {
      continue;
    }
    if (
      entity.type === 'MEASURE_REPRESENTATION_ITEM' ||
      entity.type === 'VALUE_REPRESENTATION_ITEM' ||
      entity.type === 'COMPLEX_ENTITY'
    ) {
      if (hasValidationVolumes && hasValidationAreas) {
        continue;
      }
      const upper = entity.raw.toUpperCase();
      const mentionsVol = upper.includes('VOLUME_MEASURE');
      const mentionsArea = upper.includes('AREA_MEASURE');
      if (
        (mentionsVol && !hasValidationVolumes) ||
        (mentionsArea && !hasValidationAreas)
      ) {
        inspectItem(entity, false, 'unknown');
      }
      continue;
    }
    if (entity.type === 'DESCRIPTIVE_REPRESENTATION_ITEM' || entity.type === 'CARTESIAN_POINT') {
      inspectItem(entity, false, 'unknown');
    }
  }

  const sumNumbers = (values: readonly number[]): number =>
    values.reduce((acc, v) => acc + v, 0);

  const primaryVolumeMm3 =
    partVolumesMm3.length > 0
      ? partVolumesMm3[0]!
      : allVolumesMm3.length > 0
        ? allVolumesMm3[0]!
        : null;

  const totalVolumeMm3 =
    solidVolumesMm3.length > 0
      ? sumNumbers(solidVolumesMm3)
      : allVolumesMm3.length > 0
        ? sumNumbers(allVolumesMm3)
        : null;

  const effectiveVolumeMm3 =
    partVolumesMm3.length > 0 ? sumNumbers(partVolumesMm3) : totalVolumeMm3;

  const effectiveSurfaceAreaMm2 =
    partAreasMm2.length > 0
      ? sumNumbers(partAreasMm2)
      : solidAreasMm2.length > 0
        ? sumNumbers(solidAreasMm2)
        : allAreasMm2.length > 0
          ? sumNumbers(allAreasMm2)
          : null;

  const centroid = volumeCentroid ?? surfaceCentroid ?? fallbackRepCentroid;
  const scale = getLengthScaleToMm(lengthUnit);
  const volFactor = scale * scale * scale;
  const areaFactor = scale * scale;

  const volume =
    effectiveVolumeMm3 !== null
      ? allVolumesMm3.length === 1 && firstVolumeRaw !== null
        ? firstVolumeRaw
        : effectiveVolumeMm3 / volFactor
      : null;

  const surfaceArea =
    effectiveSurfaceAreaMm2 !== null
      ? allAreasMm2.length === 1 && firstSurfaceAreaRaw !== null
        ? firstSurfaceAreaRaw
        : effectiveSurfaceAreaMm2 / areaFactor
      : null;

  return {
    volume,
    surfaceArea,
    centroid,
    lengthUnit,
    volumeMm3: effectiveVolumeMm3,
    primaryVolumeMm3,
    totalVolumeMm3,
    volumesMm3: allVolumesMm3,
    surfaceAreaMm2: effectiveSurfaceAreaMm2,
    surfaceAreasMm2: allAreasMm2,
    centroidMm:
      centroid !== null
        ? [centroid[0] * scale, centroid[1] * scale, centroid[2] * scale]
        : null,
    descriptions,
    rawEntityCount: entities.size,
  };
}
