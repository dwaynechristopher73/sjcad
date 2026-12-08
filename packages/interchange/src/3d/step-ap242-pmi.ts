import type {
  PrecisionProfileId,
  XcafDatumReferenceSpec,
  XcafDatumSpec,
  XcafGeomToleranceKind,
  XcafGeomToleranceModifier,
  XcafGeomToleranceSpec,
  XcafImportedDatum,
  XcafImportedGeomTolerance,
} from '@sjcad/kernel';
import {
  GDT_VALID_DATUM_LETTER_RE,
  validateGdtDatumLetter,
  validateGdtFeatureControlFrame,
  type GdtCharacteristicId,
  type GdtDatumFeatureSpec,
  type GdtDatumRef,
  type GdtFeatureControlFrameSpec,
  type GdtMaterialModifier,
} from '../2d/technical-drawing-gdt.js';

/** Semantic 3D datum attachment linking Wave 19's datum letter to a B-Rep face or part body (`X-04`). */
export interface StepPmiDatumSpec {
  readonly label: string;
  readonly description?: string | undefined;
  readonly identification?: string | undefined;
  /** Optional 0-based canonical B-Rep faceIndex; omits to attach to the part root. */
  readonly faceIndex?: number | undefined;
}

/** Semantic 3D Feature Control Frame bridging Wave 19 `GdtFeatureControlFrameSpec` to ISO 10303-242 (`X-04`). */
export interface StepPmiFrameSpec {
  readonly id: string;
  readonly characteristic: GdtCharacteristicId;
  readonly toleranceMm: number;
  readonly diameterZone?: boolean | undefined;
  readonly modifier?: GdtMaterialModifier | undefined;
  readonly datums?: readonly GdtDatumRef[] | undefined;
  /** Optional 0-based canonical B-Rep faceIndex; omits to attach to the part root. */
  readonly faceIndex?: number | undefined;
}

/** Canonical pure-TS STEP AP242 semantic PMI payload (`EQ-INT-014`). */
export interface StepAp242PmiPayload {
  readonly partName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly datums: readonly StepPmiDatumSpec[];
  readonly frames: readonly StepPmiFrameSpec[];
}

/** Deterministically sorted, kernel-ready XCAF PMI bundle for `BRepKernel.exportXcafStep`. */
export interface NormalizedXcafPmiBundle {
  readonly partName: string;
  readonly datums: readonly XcafDatumSpec[];
  readonly geomTolerances: readonly XcafGeomToleranceSpec[];
}

/** Independent pure-TS ISO 10303-21 Part 21 semantic PMI entity audit report (`X-04`). */
export interface StepAp242PmiSyntaxAudit {
  readonly valid: boolean;
  readonly isAp242Schema: boolean;
  readonly datumEntityCount: number;
  readonly datumLetters: readonly string[];
  readonly toleranceEntityCount: number;
  readonly detectedToleranceKeywords: readonly string[];
  readonly hasMmcModifierEntity: boolean;
  readonly hasLmcModifierEntity: boolean;
  readonly hasDiameterZoneEntity: boolean;
  readonly hasCaxIfValidationProperties: boolean;
  readonly hasWallClockTimestamp: boolean;
  readonly errors: readonly string[];
}

/** Round-trip comparison report between expected semantic PMI and imported XCAF DimTol entities (`X-04`). */
export interface StepAp242PmiRoundTripDiff {
  readonly passed: boolean;
  readonly maxToleranceValueErrorMm: number;
  readonly expectedFrameCount: number;
  readonly importedFrameCount: number;
  readonly missingDatums: readonly string[];
  readonly mismatches: readonly string[];
}

/** Default `ADR 011` `X-04` semantic PMI round-trip tolerance error ceiling in canonical mm. */
export const STEP_AP242_DEFAULT_PMI_TOL_ERROR_MM = 1e-6;

/** Bidirectional exact mapping between all 7 Wave 19 `GdtCharacteristicId`s and OCCT `XcafGeomToleranceKind`. */
export const GDT_TO_XCAF_TOLERANCE_KIND: Readonly<
  Record<GdtCharacteristicId, XcafGeomToleranceKind>
> = Object.freeze({
  flatness: 'flatness',
  perpendicularity: 'perpendicularity',
  parallelism: 'parallelism',
  concentricity: 'concentricity',
  position: 'position',
  'circular-runout': 'circularRunout',
  'total-runout': 'totalRunout',
});

/** Reverse mapping from OCCT `XcafGeomToleranceKind` back to Wave 19 `GdtCharacteristicId`. */
export const XCAF_TO_GDT_CHARACTERISTIC: Readonly<
  Partial<Record<XcafGeomToleranceKind, GdtCharacteristicId>>
> = Object.freeze({
  flatness: 'flatness',
  perpendicularity: 'perpendicularity',
  parallelism: 'parallelism',
  concentricity: 'concentricity',
  position: 'position',
  circularRunout: 'circular-runout',
  totalRunout: 'total-runout',
});

/** Normative ISO 10303-242 Part 21 geometric tolerance entity keyword per Wave 19 GD&T characteristic (`EQ-INT-014`). */
export const STEP_AP242_TOLERANCE_ENTITY_KEYWORDS: Readonly<Record<GdtCharacteristicId, string>> =
  Object.freeze({
    flatness: 'FLATNESS_TOLERANCE',
    perpendicularity: 'PERPENDICULARITY_TOLERANCE',
    parallelism: 'PARALLELISM_TOLERANCE',
    concentricity: 'CONCENTRICITY_TOLERANCE',
    position: 'POSITION_TOLERANCE',
    'circular-runout': 'CIRCULAR_RUNOUT_TOLERANCE',
    'total-runout': 'TOTAL_RUNOUT_TOLERANCE',
  });

const VALID_PRECISION_PROFILES: readonly PrecisionProfileId[] = Object.freeze([
  'horology',
  'machining',
  'leather',
]);

const ALL_TOLERANCE_KEYWORDS: readonly string[] = Object.freeze(
  Object.values(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS),
);

function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function assertValidFaceIndex(ownerLabel: string, faceIndex: number | undefined): void {
  if (faceIndex !== undefined && (!Number.isInteger(faceIndex) || faceIndex < 0)) {
    throw new RangeError(
      `${ownerLabel} faceIndex must be a non-negative integer, received ${String(faceIndex)}.`,
    );
  }
}

function assertValidPrecisionProfile(profile: PrecisionProfileId): void {
  if (!VALID_PRECISION_PROFILES.includes(profile)) {
    throw new RangeError(
      `Unsupported precision profile "${String(profile)}" (expected horology | machining | leather).`,
    );
  }
}

/**
 * Convert Wave 19 2D Technical Drawing GD&T datums and Feature Control Frames into a
 * validated, deterministic ISO 10303-242 semantic PMI payload (`EQ-INT-014`).
 */
export function convertDrawingGdtToStepPmi(
  partName: string,
  precisionProfile: PrecisionProfileId,
  datums: readonly GdtDatumFeatureSpec[],
  frames: readonly GdtFeatureControlFrameSpec[],
  faceMap?: {
    readonly datumFaceIndexByLabel?: Readonly<Record<string, number>> | undefined;
    readonly frameFaceIndexById?: Readonly<Record<string, number>> | undefined;
  },
): StepAp242PmiPayload {
  const trimmedName = typeof partName === 'string' ? partName.trim() : '';
  if (trimmedName.length === 0) {
    throw new RangeError('STEP AP242 PMI partName must be a non-empty string.');
  }
  assertValidPrecisionProfile(precisionProfile);

  const datumMap = new Map<string, StepPmiDatumSpec>();
  for (const d of datums) {
    validateGdtDatumLetter(d.label);
    if (!datumMap.has(d.label)) {
      const mappedFace = faceMap?.datumFaceIndexByLabel?.[d.label];
      assertValidFaceIndex(`PMI datum(${d.label})`, mappedFace);
      datumMap.set(d.label, {
        label: d.label,
        description: `Datum ${d.label}`,
        identification: d.label,
        ...(mappedFace !== undefined ? { faceIndex: mappedFace } : {}),
      });
    }
  }

  const pmiDatums = [...datumMap.values()].sort((a, b) => compareCodeUnits(a.label, b.label));

  const pmiFrames: StepPmiFrameSpec[] = frames
    .map((f) => {
      const mappedFace = faceMap?.frameFaceIndexById?.[f.id];
      assertValidFaceIndex(`PMI frame(${f.id})`, mappedFace);
      return {
        id: f.id,
        characteristic: f.characteristic,
        toleranceMm: f.toleranceMm,
        ...(f.diameterZone !== undefined ? { diameterZone: f.diameterZone } : {}),
        ...(f.modifier !== undefined ? { modifier: f.modifier } : {}),
        ...(f.datums !== undefined ? { datums: f.datums.map((dr) => ({ ...dr })) } : {}),
        ...(mappedFace !== undefined ? { faceIndex: mappedFace } : {}),
      };
    })
    .sort((a, b) => compareCodeUnits(a.id, b.id));

  const payload: StepAp242PmiPayload = {
    partName: trimmedName,
    precisionProfile,
    datums: pmiDatums,
    frames: pmiFrames,
  };
  normalizeStepAp242PmiPayload(payload);
  return payload;
}

/**
 * Strictly validate an ISO 1101 / ISO 10303-242 semantic PMI payload (reusing Wave 19's
 * `validateGdtDatumLetter` & `validateGdtFeatureControlFrame`) and sort datums/frames
 * lexicographically for `K-08` input-order-invariant STEP entity IDs.
 */
export function normalizeStepAp242PmiPayload(
  payload: StepAp242PmiPayload,
): NormalizedXcafPmiBundle {
  const partName = typeof payload.partName === 'string' ? payload.partName.trim() : '';
  if (partName.length === 0) {
    throw new RangeError('STEP AP242 PMI payload requires a non-empty partName.');
  }
  assertValidPrecisionProfile(payload.precisionProfile);

  const definedDatumLabels = new Set<string>();
  const validatedDatums: StepPmiDatumSpec[] = [];
  for (const datum of payload.datums) {
    validateGdtDatumLetter(datum.label);
    if (definedDatumLabels.has(datum.label)) {
      throw new RangeError(`Duplicate STEP AP242 PMI datum label "${datum.label}".`);
    }
    assertValidFaceIndex(`PMI datum(${datum.label})`, datum.faceIndex);
    definedDatumLabels.add(datum.label);
    validatedDatums.push(datum);
  }

  const seenFrameIds = new Set<string>();
  const validatedFrames: StepPmiFrameSpec[] = [];
  for (const frame of payload.frames) {
    const trimmedId = typeof frame.id === 'string' ? frame.id.trim() : '';
    if (trimmedId.length === 0) {
      throw new RangeError('STEP AP242 PMI frame id must be non-empty.');
    }
    if (seenFrameIds.has(trimmedId)) {
      throw new RangeError(`Duplicate STEP AP242 PMI frame id "${trimmedId}".`);
    }
    assertValidFaceIndex(`PMI frame(${trimmedId})`, frame.faceIndex);
    validateGdtFeatureControlFrame(
      {
        id: trimmedId,
        viewId: 'pmi-3d',
        characteristic: frame.characteristic,
        toleranceMm: frame.toleranceMm,
        diameterZone: frame.diameterZone,
        modifier: frame.modifier,
        datums: frame.datums,
        anchorModelMm: [0, 0],
      },
      definedDatumLabels,
    );
    seenFrameIds.add(trimmedId);
    validatedFrames.push({ ...frame, id: trimmedId });
  }

  validatedDatums.sort((a, b) => compareCodeUnits(a.label, b.label));
  validatedFrames.sort((a, b) => compareCodeUnits(a.id, b.id));

  const xcafDatums: XcafDatumSpec[] = validatedDatums.map((d) => ({
    name: d.label,
    description: d.description ?? '',
    identification: d.identification ?? d.label,
    ...(d.faceIndex !== undefined ? { faceIndex: d.faceIndex } : {}),
  }));

  const xcafTolerances: XcafGeomToleranceSpec[] = validatedFrames.map((f) => {
    const datumRefs: XcafDatumReferenceSpec[] = (f.datums ?? []).map((dr) => ({
      name: dr.label,
      modifier: dr.modifier ?? 'RFS',
    }));
    const diameterZone = f.characteristic === 'concentricity' ? true : f.diameterZone === true;
    return {
      kind: GDT_TO_XCAF_TOLERANCE_KIND[f.characteristic],
      valueMm: f.toleranceMm,
      name: f.id,
      diameterZone,
      modifier: f.modifier ?? 'RFS',
      datumNames: datumRefs.map((dr) => dr.name),
      datumRefs,
      ...(f.faceIndex !== undefined ? { faceIndex: f.faceIndex } : {}),
    };
  });

  return {
    partName,
    datums: xcafDatums,
    geomTolerances: xcafTolerances,
  };
}

/**
 * Split a Part 21 DATA section into complete semicolon-terminated statements while respecting
 * `'...'` string literals (with `''` escapes) and `/* ... *\/` comments.
 * Handles multi-line OCCT V8.0.2 complex entities cleanly (Stage 0B Quirk #6).
 */
function splitPart21Statements(dataBody: string): string[] {
  const statements: string[] = [];
  let inString = false;
  let inComment = false;
  let start = 0;

  for (let i = 0; i < dataBody.length; i += 1) {
    const ch = dataBody[i]!;
    const next = dataBody[i + 1];
    if (inComment) {
      if (ch === '*' && next === '/') {
        inComment = false;
        i += 1;
      }
      continue;
    }
    if (inString) {
      if (ch === "'") {
        if (next === "'") {
          i += 1;
        } else {
          inString = false;
        }
      }
      continue;
    }
    if (ch === '/' && next === '*') {
      inComment = true;
      i += 1;
    } else if (ch === "'") {
      inString = true;
    } else if (ch === ';') {
      const stmt = dataBody.slice(start, i).trim();
      start = i + 1;
      if (stmt.length > 0) {
        statements.push(stmt);
      }
    }
  }
  return statements;
}

/**
 * Extract the datum identifier from a Part 21 `DATUM(...)` entity body.
 * Accounts for OCCT V8.0.2 Quirk #1 (`DATUM('','',#pds,.F.,'A')`: 5th argument = Identification).
 */
function extractDatumLetterFromStatement(body: string): string | null {
  const match = /\bDATUM\s*\(([^)]*)\)/.exec(body);
  if (match === null) {
    return null;
  }
  const argList = match[1]!;
  const args: string[] = [];
  let inString = false;
  let start = 0;
  for (let i = 0; i < argList.length; i += 1) {
    const ch = argList[i]!;
    if (inString) {
      if (ch === "'") {
        if (argList[i + 1] === "'") {
          i += 1;
        } else {
          inString = false;
        }
      }
      continue;
    }
    if (ch === "'") {
      inString = true;
    } else if (ch === ',') {
      args.push(argList.slice(start, i).trim());
      start = i + 1;
    }
  }
  args.push(argList.slice(start).trim());

  const unquote = (raw: string | undefined): string => {
    if (raw === undefined || raw.length < 2 || !raw.startsWith("'") || !raw.endsWith("'")) {
      return '';
    }
    return raw.slice(1, -1).replace(/''/g, "'").trim();
  };

  const identification = unquote(args[4]);
  if (GDT_VALID_DATUM_LETTER_RE.test(identification)) {
    return identification;
  }
  const fallbackName = unquote(args[0]);
  return GDT_VALID_DATUM_LETTER_RE.test(fallbackName) ? fallbackName : null;
}

/**
 * Independent pure-TS ISO 10303-21 Part 21 semantic PMI entity auditor (`X-04`, `EQ-INT-014`).
 * Verifies AP242 schema, deduplicated `DATUM` entities, all 7 tolerance entity keywords,
 * `MAXIMUM_MATERIAL_REQUIREMENT` / `LEAST_MATERIAL_REQUIREMENT` modifiers, cylindrical `Ø`
 * `TOLERANCE_ZONE_FORM`, `X-02` CAx-IF GVP coexistence, duplicate `#entity` absence, and
 * canonicalized `K-08` timestamps.
 */
export function auditStepAp242SemanticPmiText(
  stepText: string,
  expected?: StepAp242PmiPayload,
): StepAp242PmiSyntaxAudit {
  const errors: string[] = [];
  if (typeof stepText !== 'string' || stepText.trim().length === 0) {
    return {
      valid: false,
      isAp242Schema: false,
      datumEntityCount: 0,
      datumLetters: [],
      toleranceEntityCount: 0,
      detectedToleranceKeywords: [],
      hasMmcModifierEntity: false,
      hasLmcModifierEntity: false,
      hasDiameterZoneEntity: false,
      hasCaxIfValidationProperties: false,
      hasWallClockTimestamp: false,
      errors: ['STEP document is empty'],
    };
  }

  const text = stepText.replace(/\r\n/g, '\n');
  const headerStart = text.indexOf('HEADER;');
  const headerEnd = headerStart >= 0 ? text.indexOf('ENDSEC;', headerStart) : -1;
  const headerSection =
    headerStart >= 0 && headerEnd > headerStart ? text.slice(headerStart, headerEnd) : '';

  const isAp242Schema = /AP242_MANAGED_MODEL_BASED_3D_ENGINEERING/i.test(headerSection);
  if (!isAp242Schema) {
    errors.push('Missing AP242_MANAGED_MODEL_BASED_3D_ENGINEERING schema in HEADER');
  }

  const tsMatch =
    /FILE_NAME\s*\([^;]*?'(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)'/.exec(
      headerSection,
    );
  const hasWallClockTimestamp = tsMatch !== null && tsMatch[1] !== '1970-01-01T00:00:00';
  if (hasWallClockTimestamp) {
    errors.push(`Uncanonicalized wall-clock timestamp in FILE_NAME: ${String(tsMatch?.[1])}`);
  }

  const dataSearchStart = headerEnd >= 0 ? headerEnd + 'ENDSEC;'.length : 0;
  const dataMatch = /\bDATA\s*;/.exec(text.slice(dataSearchStart));
  let datumEntityCount = 0;
  const datumLetterSet = new Set<string>();
  let toleranceEntityCount = 0;
  const detectedKeywordsSet = new Set<string>();
  let hasMmcModifierEntity = false;
  let hasLmcModifierEntity = false;
  let hasDiameterZoneEntity = false;
  let hasCaxIfValidationProperties = false;

  if (dataMatch === null) {
    errors.push('Missing DATA; section');
  } else {
    const dataStart = dataSearchStart + dataMatch.index + dataMatch[0].length;
    const dataEndMatch = /\bENDSEC\s*;/.exec(text.slice(dataStart));
    if (dataEndMatch === null) {
      errors.push('Missing DATA section ENDSEC;');
    } else {
      const dataBody = text.slice(dataStart, dataStart + dataEndMatch.index);
      const statements = splitPart21Statements(dataBody);
      const seenEntityIds = new Set<number>();

      for (const stmt of statements) {
        const idMatch = /^#(\d+)\s*=\s*([\s\S]+)$/.exec(stmt);
        if (idMatch === null) {
          continue;
        }
        const entityId = Number.parseInt(idMatch[1]!, 10);
        if (seenEntityIds.has(entityId)) {
          errors.push(`Duplicate STEP entity ID #${String(entityId)}`);
        } else {
          seenEntityIds.add(entityId);
        }
        const body = idMatch[2]!;

        if (/\bDATUM\s*\(/.test(body)) {
          datumEntityCount += 1;
          const letter = extractDatumLetterFromStatement(body);
          if (letter !== null) {
            datumLetterSet.add(letter);
          }
        }

        for (const kw of ALL_TOLERANCE_KEYWORDS) {
          if (new RegExp(`\\b${kw}\\s*\\(`).test(body)) {
            toleranceEntityCount += 1;
            detectedKeywordsSet.add(kw);
          }
        }

        if (/\.MAXIMUM_MATERIAL_REQUIREMENT\./.test(body)) {
          hasMmcModifierEntity = true;
        }
        if (/\.LEAST_MATERIAL_REQUIREMENT\./.test(body)) {
          hasLmcModifierEntity = true;
        }
        if (/TOLERANCE_ZONE_FORM\s*\(\s*'(?:cylindrical or circular|spherical)'\s*\)/i.test(body)) {
          hasDiameterZoneEntity = true;
        }
        if (/PROPERTY_DEFINITION\s*\(\s*'geometric validation property'/i.test(body)) {
          hasCaxIfValidationProperties = true;
        }
      }
    }
  }

  const datumLetters = [...datumLetterSet].sort(compareCodeUnits);
  const detectedToleranceKeywords = [...detectedKeywordsSet].sort(compareCodeUnits);

  if (expected !== undefined) {
    const bundle = normalizeStepAp242PmiPayload(expected);
    for (const expDatum of bundle.datums) {
      if (!datumLetterSet.has(expDatum.name)) {
        errors.push(`Missing expected STEP DATUM entity '${expDatum.name}'`);
      }
    }
    if (toleranceEntityCount < bundle.geomTolerances.length) {
      errors.push(
        `Expected at least ${String(bundle.geomTolerances.length)} geometric tolerance entities, found ${String(toleranceEntityCount)}`,
      );
    }
    let expectsMmc = false;
    let expectsLmc = false;
    let expectsDiameterZone = false;
    for (const frame of expected.frames) {
      const kw = STEP_AP242_TOLERANCE_ENTITY_KEYWORDS[frame.characteristic];
      if (!detectedKeywordsSet.has(kw)) {
        errors.push(`Missing expected STEP PMI entity keyword ${kw}`);
      }
      if (frame.modifier === 'MMC' || (frame.datums ?? []).some((dr) => dr.modifier === 'MMC')) {
        expectsMmc = true;
      }
      if (frame.modifier === 'LMC' || (frame.datums ?? []).some((dr) => dr.modifier === 'LMC')) {
        expectsLmc = true;
      }
      if (frame.diameterZone === true || frame.characteristic === 'concentricity') {
        expectsDiameterZone = true;
      }
    }
    if (expectsMmc && !hasMmcModifierEntity) {
      errors.push('Missing expected .MAXIMUM_MATERIAL_REQUIREMENT. modifier entity');
    }
    if (expectsLmc && !hasLmcModifierEntity) {
      errors.push('Missing expected .LEAST_MATERIAL_REQUIREMENT. modifier entity');
    }
    if (expectsDiameterZone && !hasDiameterZoneEntity) {
      errors.push("Missing expected cylindrical Ø TOLERANCE_ZONE_FORM('cylindrical or circular') entity");
    }
  }

  return {
    valid: errors.length === 0,
    isAp242Schema,
    datumEntityCount,
    datumLetters,
    toleranceEntityCount,
    detectedToleranceKeywords,
    hasMmcModifierEntity,
    hasLmcModifierEntity,
    hasDiameterZoneEntity,
    hasCaxIfValidationProperties,
    hasWallClockTimestamp,
    errors,
  };
}

function resolveImportedDatumRefs(
  tol: XcafImportedGeomTolerance,
): readonly XcafDatumReferenceSpec[] {
  if (tol.datumRefs !== undefined) {
    return tol.datumRefs.map((dr) => ({
      name: dr.name.trim(),
      modifier: dr.modifier ?? 'RFS',
    }));
  }
  return tol.datumNames.map((name) => ({
    name: name.trim(),
    modifier: 'RFS' as const,
  }));
}

function datumRefsEqual(
  expected: readonly XcafDatumReferenceSpec[],
  actual: readonly XcafDatumReferenceSpec[],
): boolean {
  if (expected.length !== actual.length) {
    return false;
  }
  for (let i = 0; i < expected.length; i += 1) {
    const exp = expected[i]!;
    const act = actual[i]!;
    if (exp.name !== act.name) {
      return false;
    }
    const expMod: XcafGeomToleranceModifier = exp.modifier ?? 'RFS';
    const actMod: XcafGeomToleranceModifier = act.modifier ?? 'RFS';
    if (expMod !== actMod) {
      return false;
    }
  }
  return true;
}

function formatDatumRefs(refs: readonly XcafDatumReferenceSpec[]): string {
  return `[${refs.map((r) => `${r.name}:${r.modifier ?? 'RFS'}`).join(',')}]`;
}

/**
 * Compare expected semantic PMI against imported XCAF datums and geometric tolerances (`X-04`).
 * Matches FCFs by semantic signature `(kind, diameterZone, modifier, ordered datumRefs)` rather
 * than `name` (OCCT V8.0.2 Quirk #2: `STEPCAFControl_Writer` writes empty tolerance names) and
 * enforces `|t_imported - t_expected| <= maxTolValueErrorMm` (default `1e-6 mm`).
 */
export function compareStepAp242PmiRoundTrip(
  expected: StepAp242PmiPayload,
  importedDatums: readonly XcafImportedDatum[],
  importedTolerances: readonly XcafImportedGeomTolerance[],
  maxTolValueErrorMm = STEP_AP242_DEFAULT_PMI_TOL_ERROR_MM,
): StepAp242PmiRoundTripDiff {
  if (!Number.isFinite(maxTolValueErrorMm) || maxTolValueErrorMm < 0) {
    throw new RangeError(
      `maxTolValueErrorMm must be a non-negative finite number, received ${String(maxTolValueErrorMm)}.`,
    );
  }

  const bundle = normalizeStepAp242PmiPayload(expected);
  const importedDatumNames = new Set(importedDatums.map((d) => d.name.trim()));
  const missingDatums: string[] = [];
  const mismatches: string[] = [];

  for (const expDatum of bundle.datums) {
    if (!importedDatumNames.has(expDatum.name)) {
      missingDatums.push(expDatum.name);
      mismatches.push(`Missing imported datum '${expDatum.name}'`);
    }
  }

  if (importedTolerances.length !== bundle.geomTolerances.length) {
    mismatches.push(
      `Imported tolerance count (${String(importedTolerances.length)}) does not match expected (${String(bundle.geomTolerances.length)})`,
    );
  }

  const usedIndices = new Set<number>();
  let maxToleranceValueErrorMm = 0;

  for (const expTol of bundle.geomTolerances) {
    const expRefs = expTol.datumRefs ?? [];
    const expZone = expTol.diameterZone === true;
    const expMod: XcafGeomToleranceModifier = expTol.modifier ?? 'RFS';

    let bestIndex = -1;
    let bestErr = Number.POSITIVE_INFINITY;

    for (let i = 0; i < importedTolerances.length; i += 1) {
      if (usedIndices.has(i)) {
        continue;
      }
      const imp = importedTolerances[i]!;
      if (imp.kind !== expTol.kind) {
        continue;
      }
      const impZone = imp.diameterZone === true;
      const impMod: XcafGeomToleranceModifier = imp.modifier ?? 'RFS';
      const impRefs = resolveImportedDatumRefs(imp);
      if (impZone !== expZone || impMod !== expMod || !datumRefsEqual(expRefs, impRefs)) {
        continue;
      }
      const err = Math.abs(imp.valueMm - expTol.valueMm);
      if (err < bestErr) {
        bestErr = err;
        bestIndex = i;
      }
    }

    if (bestIndex < 0) {
      mismatches.push(
        `No imported tolerance matches expected frame "${expTol.name ?? expTol.kind}" (kind=${expTol.kind}, Ø=${String(expZone)}, mod=${expMod}, datums=${formatDatumRefs(expRefs)}, value=${String(expTol.valueMm)} mm)`,
      );
      continue;
    }

    usedIndices.add(bestIndex);
    if (bestErr > maxToleranceValueErrorMm) {
      maxToleranceValueErrorMm = bestErr;
    }
    if (bestErr > maxTolValueErrorMm) {
      const imp = importedTolerances[bestIndex]!;
      mismatches.push(
        `Tolerance "${expTol.name ?? expTol.kind}" value drift ${String(bestErr)} mm exceeds limit ${String(maxTolValueErrorMm)} mm (expected ${String(expTol.valueMm)}, imported ${String(imp.valueMm)})`,
      );
    }
  }

  return {
    passed: missingDatums.length === 0 && mismatches.length === 0,
    maxToleranceValueErrorMm,
    expectedFrameCount: bundle.geomTolerances.length,
    importedFrameCount: importedTolerances.length,
    missingDatums,
    mismatches,
  };
}
