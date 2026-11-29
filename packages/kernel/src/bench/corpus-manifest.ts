import type { MetricSpec } from './metric-registry.js';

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
export type StepLengthUnit = 'mm' | 'm' | 'in' | 'unknown';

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
  /** Volume converted to canonical SJ Cad cubic millimeters (`mm^3`). */
  readonly volumeMm3: number | null;
  /** Surface area converted to canonical SJ Cad square millimeters (`mm^2`). */
  readonly surfaceAreaMm2: number | null;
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
    expectedModelCount: 15,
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

const CORPUS_BY_ID = new Map<string, CorpusDescriptor>(
  CORPUS_MANIFEST.map((descriptor) => [descriptor.id, descriptor]),
);

/** Look up a pinned corpus descriptor by canonical CorpusId. */
export function getCorpusDescriptor(id: string): CorpusDescriptor | undefined {
  return CORPUS_BY_ID.get(id);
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
    case 'm':
      return 1000;
    case 'in':
      return 25.4;
  }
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

/**
 * Parse NIST / CAx-IF geometric validation properties (`volume`, `surfaceArea`, `centroid`)
 * from ISO 10303-21 STEP AP214/AP242 text without any DOM, Node, or OCCT dependencies.
 *
 * Recognizes standard CAx-IF GVP structures (`PROPERTY_DEFINITION`,
 * `PROPERTY_DEFINITION_REPRESENTATION`, `REPRESENTATION`,
 * `DESCRIPTIVE_REPRESENTATION_ITEM`, `MEASURE_REPRESENTATION_ITEM`,
 * `VALUE_REPRESENTATION_ITEM`, `VOLUME_MEASURE`, `AREA_MEASURE`, and `CARTESIAN_POINT`).
 */
export function parseStepValidationProperties(stepText: string): StepValidationProperties {
  const entities = parseStepEntities(stepText);
  const lengthUnit = detectStepLengthUnit(entities);

  // 1. Collect entity IDs referenced by validation-property PROPERTY_DEFINITION / REPRESENTATION chains.
  const validationPropDefIds = new Set<number>();
  for (const entity of entities.values()) {
    if (entity.type !== 'PROPERTY_DEFINITION') {
      continue;
    }
    const args = splitTopLevelStepArgs(entity.argsRaw);
    const name = unquoteStepString(args[0]);
    const desc = unquoteStepString(args[1]);
    if (VALIDATION_PROP_LABEL_RE.test(name) || VALIDATION_PROP_LABEL_RE.test(desc)) {
      validationPropDefIds.add(entity.id);
    }
  }

  const validationRepIds = new Set<number>();
  for (const entity of entities.values()) {
    if (entity.type !== 'PROPERTY_DEFINITION_REPRESENTATION') {
      continue;
    }
    const args = splitTopLevelStepArgs(entity.argsRaw);
    const propDefRef = parseStepEntityRef(args[0]);
    const repRef = parseStepEntityRef(args[1]);
    if (repRef !== null && (propDefRef === null || validationPropDefIds.has(propDefRef))) {
      validationRepIds.add(repRef);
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
    if (VALIDATION_PROP_LABEL_RE.test(repName)) {
      validationRepIds.add(entity.id);
    }
  }

  const validationItemIds = new Set<number>();
  for (const repId of validationRepIds) {
    const rep = entities.get(repId);
    if (rep === undefined) {
      continue;
    }
    const args = splitTopLevelStepArgs(rep.argsRaw);
    const itemRefs = parseStepRefList(args[1]);
    for (const ref of itemRefs) {
      validationItemIds.add(ref);
    }
  }

  let volume: number | null = null;
  let surfaceArea: number | null = null;
  let volumeCentroid: readonly [number, number, number] | null = null;
  let surfaceCentroid: readonly [number, number, number] | null = null;
  let fallbackRepCentroid: readonly [number, number, number] | null = null;
  const descriptions: string[] = [];

  const inspectItem = (entity: ParsedStepEntity, inValidationRep: boolean): void => {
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
      if (measure.measureType === 'VOLUME_MEASURE' || /\bvolume\b/i.test(name)) {
        if (volume === null || inValidationRep) {
          volume = measure.value;
        }
      } else if (measure.measureType === 'AREA_MEASURE' || /\barea\b/i.test(name)) {
        if (surfaceArea === null || inValidationRep) {
          surfaceArea = measure.value;
        }
      }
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
  for (const itemId of validationItemIds) {
    const entity = entities.get(itemId);
    if (entity !== undefined) {
      inspectItem(entity, true);
    }
  }

  // Second pass: catch direct validation items in partial/standalone STEP files.
  for (const entity of entities.values()) {
    if (validationItemIds.has(entity.id)) {
      continue;
    }
    if (
      entity.type === 'MEASURE_REPRESENTATION_ITEM' ||
      entity.type === 'VALUE_REPRESENTATION_ITEM' ||
      entity.type === 'DESCRIPTIVE_REPRESENTATION_ITEM' ||
      entity.type === 'CARTESIAN_POINT'
    ) {
      inspectItem(entity, false);
    }
  }

  const centroid = volumeCentroid ?? surfaceCentroid ?? fallbackRepCentroid;
  const scale = getLengthScaleToMm(lengthUnit);

  return {
    volume,
    surfaceArea,
    centroid,
    lengthUnit,
    volumeMm3: volume !== null ? volume * scale * scale * scale : null,
    surfaceAreaMm2: surfaceArea !== null ? surfaceArea * scale * scale : null,
    centroidMm:
      centroid !== null
        ? [centroid[0] * scale, centroid[1] * scale, centroid[2] * scale]
        : null,
    descriptions,
    rawEntityCount: entities.size,
  };
}
