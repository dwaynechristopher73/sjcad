import {
  evaluateParameterTable,
  normalizeUserParameterSpec,
  validateParameterName,
} from './parameter-evaluator.js';
import {
  ParameterError,
  type ParameterTableEvaluation,
  type UserParameterSpec,
} from './parameter-types.js';

/** Valid slug ID pattern for configuration rows (`G-11` #1 / `OR-05`). */
export const CONFIGURATION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

/** Standard US belt waist sizes in inches (`26–60 in`, 18 sizes). */
export const BELT_FAMILY_US_SIZES_IN = Object.freeze([
  26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60,
] as const);

/** Standard EU belt waist sizes in centimeters (`70–130 cm`, 13 sizes). */
export const BELT_FAMILY_EU_SIZES_CM = Object.freeze([
  70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130,
] as const);

/** Single named configuration row in a DocumentConfigurationTable (`G-11` #1, `OR-05`). */
export interface DocumentConfigurationRow {
  /** Stable slug ID (e.g., `'us-36'`, `'eu-95'`, `'default'`); regex `/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/`. */
  readonly id: string;
  /** Human-readable display label (e.g., `'US 36 in — 38.1 mm Heavy'`). */
  readonly name: string;
  /** Optional parameter expression overrides keyed by existing `UserParameterSpec.name`. */
  readonly parameterOverrides: Readonly<Record<string, string>>;
  /** Optional feature IDs explicitly suppressed in this configuration (unioned with base `feature.suppressed`). */
  readonly suppressedFeatureIds?: readonly string[] | undefined;
  /** Optional deterministic filename suffix / SKU note (zero timestamps). */
  readonly description?: string | undefined;
}

/** Optional serializable design table stored on `DocumentState` (`schemaVersion = 1`). */
export interface DocumentConfigurationTable {
  /** Active configuration row ID (`null` = base document parameter table with no overrides). */
  readonly activeConfigurationId: string | null;
  /** Ordered, unique-ID configuration rows (canonical order preserved on serialization). */
  readonly rows: readonly DocumentConfigurationRow[];
}

/** Options for the built-in 31-size US/EU belt family configuration generator (`OR-05` / `LG-1`). */
export interface BeltSizeFamilyConfigOptions {
  /** Included size systems (defaults to `['US', 'EU']` -> 18 US + 13 EU = 31 rows). */
  readonly systems?: readonly ('US' | 'EU')[] | undefined;
  /** Parameter name receiving the waist-size expression (defaults to `'waistSize'`). */
  readonly waistSizeParameterName?: string | undefined;
  /** Optional parameter name receiving the belt width expression. */
  readonly beltWidthParameterName?: string | undefined;
  /** Belt width in mm when `beltWidthParameterName` is set (defaults to `38.1`). */
  readonly beltWidthMm?: number | undefined;
  /** Optional parameter name receiving buckle-fold allowance `F` (`50.8 mm` US / `50 mm` EU). */
  readonly buckleFoldParameterName?: string | undefined;
  /** Optional parameter name receiving center-hole-to-tip length `T` (`139.7 mm` US / `150 mm` EU). */
  readonly tipLengthParameterName?: string | undefined;
  /** Optional style suffix included in row names (e.g., `'Dress'` or `'Heavy'`). */
  readonly styleLabel?: string | undefined;
  /** Initial active configuration ID (defaults to `'us-36'` if present, else first row ID or `null`). */
  readonly activeConfigurationId?: string | null | undefined;
}

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validate a configuration row ID against `CONFIGURATION_ID_PATTERN`. */
export function validateConfigurationId(id: string): string {
  if (typeof id !== 'string') {
    throw new ParameterError('INVALID_NAME', 'Configuration id must be a string');
  }
  const trimmed = id.trim();
  if (!CONFIGURATION_ID_PATTERN.test(trimmed)) {
    throw new ParameterError(
      'INVALID_NAME',
      `Invalid configuration id "${id}": must match ${CONFIGURATION_ID_PATTERN.source}`,
    );
  }
  return trimmed;
}

/** Validate and deep-clone a single configuration row in canonical deterministic form. */
export function normalizeConfigurationRow(row: DocumentConfigurationRow): DocumentConfigurationRow {
  const id = validateConfigurationId(row.id);
  if (typeof row.name !== 'string' || row.name.trim().length === 0) {
    throw new ParameterError(
      'INVALID_SYNTAX',
      `Configuration "${id}" requires a non-empty display name`,
    );
  }
  const name = row.name.trim();

  if (!isPlainObject(row.parameterOverrides)) {
    throw new ParameterError(
      'INVALID_SYNTAX',
      `Configuration "${id}" parameterOverrides must be an object`,
    );
  }
  const overrideKeys = Object.keys(row.parameterOverrides).sort(compareAscii);
  const normalizedOverrides: Record<string, string> = {};
  for (const key of overrideKeys) {
    validateParameterName(key);
    const expr = row.parameterOverrides[key];
    if (typeof expr !== 'string' || expr.trim().length === 0) {
      throw new ParameterError(
        'INVALID_SYNTAX',
        `Configuration "${id}" override for parameter "${key}" must be a non-empty string`,
        { parameterName: key },
      );
    }
    normalizedOverrides[key] = expr.trim();
  }

  let suppressedFeatureIds: readonly string[] | undefined;
  if (row.suppressedFeatureIds !== undefined) {
    if (!Array.isArray(row.suppressedFeatureIds)) {
      throw new ParameterError(
        'INVALID_SYNTAX',
        `Configuration "${id}" suppressedFeatureIds must be an array of strings`,
      );
    }
    const deduped = new Set<string>();
    for (const rawFeatId of row.suppressedFeatureIds) {
      if (typeof rawFeatId !== 'string' || rawFeatId.trim().length === 0) {
        throw new ParameterError(
          'INVALID_SYNTAX',
          `Configuration "${id}" suppressedFeatureIds entries must be non-empty strings`,
        );
      }
      deduped.add(rawFeatId.trim());
    }
    if (deduped.size > 0) {
      suppressedFeatureIds = [...deduped].sort(compareAscii);
    }
  }

  let description: string | undefined;
  if (row.description !== undefined) {
    if (typeof row.description !== 'string') {
      throw new ParameterError(
        'INVALID_SYNTAX',
        `Configuration "${id}" description must be a string when provided`,
      );
    }
    const trimmedDesc = row.description.trim();
    if (trimmedDesc.length > 0) {
      description = trimmedDesc;
    }
  }

  return {
    id,
    name,
    parameterOverrides: normalizedOverrides,
    ...(suppressedFeatureIds !== undefined ? { suppressedFeatureIds } : {}),
    ...(description !== undefined ? { description } : {}),
  };
}

/**
 * Validate and deep-clone a `DocumentConfigurationTable`.
 * Returns `undefined` when `table` is undefined or has zero rows and `activeConfigurationId === null`
 * so `DocumentState` omits the key identically to empty `parameters`.
 */
export function cloneConfigurationTable(
  table: DocumentConfigurationTable | undefined,
): DocumentConfigurationTable | undefined {
  if (table === undefined) {
    return undefined;
  }
  const seen = new Set<string>();
  const rows: DocumentConfigurationRow[] = [];
  for (const rawRow of table.rows) {
    const normalized = normalizeConfigurationRow(rawRow);
    if (seen.has(normalized.id)) {
      throw new ParameterError(
        'DUPLICATE_CONFIGURATION',
        `Duplicate configuration id "${normalized.id}"`,
      );
    }
    seen.add(normalized.id);
    rows.push(normalized);
  }

  let activeConfigurationId: string | null;
  if (table.activeConfigurationId === null) {
    activeConfigurationId = null;
  } else {
    const activeId = validateConfigurationId(table.activeConfigurationId);
    if (!seen.has(activeId)) {
      throw new ParameterError(
        'UNKNOWN_CONFIGURATION',
        `Active configuration id "${activeId}" does not match any row`,
      );
    }
    activeConfigurationId = activeId;
  }

  if (rows.length === 0 && activeConfigurationId === null) {
    return undefined;
  }

  return {
    activeConfigurationId,
    rows,
  };
}

/** Return the currently active configuration row, or `null` when using base document parameters. */
export function getActiveConfigurationRow(
  table: DocumentConfigurationTable | undefined,
): DocumentConfigurationRow | null {
  if (table === undefined || table.activeConfigurationId === null) {
    return null;
  }
  return table.rows.find((row) => row.id === table.activeConfigurationId) ?? null;
}

/**
 * Merge a configuration row's `parameterOverrides` expressions on top of the document's base
 * `UserParameterSpec` list, preserving declared units and comments so derived equations
 * re-evaluate automatically through `evaluateParameterTable()`.
 */
export function resolveEffectiveParameters(
  baseParameters: readonly UserParameterSpec[] | undefined,
  row: DocumentConfigurationRow | null | undefined,
): readonly UserParameterSpec[] {
  const normalizedBase = (baseParameters ?? []).map(normalizeUserParameterSpec);
  if (row === null || row === undefined) {
    return normalizedBase;
  }

  const baseNames = new Set<string>(normalizedBase.map((p) => p.name));
  const overrides = row.parameterOverrides;
  for (const key of Object.keys(overrides)) {
    if (!baseNames.has(key)) {
      throw new ParameterError(
        'UNKNOWN_PARAMETER',
        `Configuration "${row.id}" overrides unknown parameter "${key}"`,
        { parameterName: key },
      );
    }
  }

  return normalizedBase.map((param) => {
    if (!Object.prototype.hasOwnProperty.call(overrides, param.name)) {
      return param;
    }
    const expr = overrides[param.name]!;
    return normalizeUserParameterSpec({
      ...param,
      expression: expr,
    });
  });
}

/** Alias for `resolveEffectiveParameters` matching R13 §2.2 persistence contract. */
export const resolveConfigurationParameters = resolveEffectiveParameters;

/** Validate a single configuration row against base document parameters and return its evaluation. */
export function validateConfigurationRow(
  row: DocumentConfigurationRow,
  baseParameters: readonly UserParameterSpec[] | undefined,
): ParameterTableEvaluation {
  const normalized = normalizeConfigurationRow(row);
  const effective = resolveEffectiveParameters(baseParameters, normalized);
  return effective.length > 0
    ? evaluateParameterTable(effective)
    : { values: {}, evaluationOrder: [] };
}

function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Serialize a `DocumentConfigurationTable` into a deterministic RFC 4180 LF-only CSV string (`K-08`).
 * Canonical header: `id,name,<sortedParams>,@suppress,description` (zero wall-clock timestamps).
 */
export function exportConfigurationsToCsv(
  table: DocumentConfigurationTable | undefined,
  parameters: readonly UserParameterSpec[] | undefined,
): string {
  const paramNames = (parameters ?? []).map((p) => p.name).sort(compareAscii);
  const header = ['id', 'name', ...paramNames, '@suppress', 'description'];
  const lines: string[] = [header.map(escapeCsvField).join(',')];

  for (const row of table?.rows ?? []) {
    const cells: string[] = [
      row.id,
      row.name,
      ...paramNames.map((name) => row.parameterOverrides[name] ?? ''),
      (row.suppressedFeatureIds ?? []).join(';'),
      row.description ?? '',
    ];
    lines.push(cells.map(escapeCsvField).join(','));
  }

  return `${lines.join('\n')}\n`;
}

function parseRfc4180CsvRows(csvText: string): string[][] {
  if (typeof csvText !== 'string') {
    throw new ParameterError('INVALID_CONFIGURATION_CSV', 'CSV input must be a string');
  }
  const text = csvText.startsWith('\uFEFF') ? csvText.slice(1) : csvText;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldJustClosedQuote = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          fieldJustClosedQuote = true;
          i += 1;
        }
      } else {
        field += ch;
        i += 1;
      }
      continue;
    }

    if (fieldJustClosedQuote) {
      if (ch === ',') {
        row.push(field);
        field = '';
        fieldJustClosedQuote = false;
        i += 1;
        continue;
      }
      if (ch === '\r' || ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        fieldJustClosedQuote = false;
        if (ch === '\r' && text[i + 1] === '\n') {
          i += 2;
        } else {
          i += 1;
        }
        continue;
      }
      throw new ParameterError(
        'INVALID_CONFIGURATION_CSV',
        `Unexpected character "${ch}" after closing quote at offset ${String(i)}`,
        { position: i },
      );
    }

    if (ch === '"') {
      if (field.length > 0) {
        throw new ParameterError(
          'INVALID_CONFIGURATION_CSV',
          `Unexpected quote inside unquoted field at offset ${String(i)}`,
          { position: i },
        );
      }
      inQuotes = true;
      i += 1;
    } else if (ch === ',') {
      row.push(field);
      field = '';
      i += 1;
    } else if (ch === '\r' || ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      if (ch === '\r' && text[i + 1] === '\n') {
        i += 2;
      } else {
        i += 1;
      }
    } else {
      field += ch;
      i += 1;
    }
  }

  if (inQuotes) {
    throw new ParameterError('INVALID_CONFIGURATION_CSV', 'Unterminated quoted CSV field');
  }

  if (field.length > 0 || row.length > 0 || fieldJustClosedQuote) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => !(r.length === 1 && r[0]!.trim().length === 0));
}

/**
 * Parse and validate an RFC 4180 configuration CSV table against `parameters`.
 * Rejects unknown column headers, duplicate IDs, malformed CSV, or cyclic/invalid override
 * expressions with `ParameterError('INVALID_CONFIGURATION_CSV', ...)`.
 */
export function parseConfigurationsFromCsv(
  csvText: string,
  parameters: readonly UserParameterSpec[] | undefined,
): readonly DocumentConfigurationRow[] {
  const rawRows = parseRfc4180CsvRows(csvText);
  if (rawRows.length === 0) {
    throw new ParameterError('INVALID_CONFIGURATION_CSV', 'Configuration CSV is empty');
  }

  const header = rawRows[0]!.map((col) => col.trim());
  const validParamNames = new Set<string>((parameters ?? []).map((p) => p.name));
  const seenCols = new Set<string>();
  for (const col of header) {
    if (col.length === 0) {
      throw new ParameterError('INVALID_CONFIGURATION_CSV', 'CSV header contains an empty column');
    }
    if (seenCols.has(col)) {
      throw new ParameterError(
        'INVALID_CONFIGURATION_CSV',
        `CSV header contains duplicate column "${col}"`,
      );
    }
    seenCols.add(col);
    if (
      col !== 'id' &&
      col !== 'name' &&
      col !== '@suppress' &&
      col !== 'description' &&
      !validParamNames.has(col)
    ) {
      throw new ParameterError(
        'INVALID_CONFIGURATION_CSV',
        `CSV header references unknown parameter column "${col}"`,
        { parameterName: col },
      );
    }
  }

  const idIdx = header.indexOf('id');
  const nameIdx = header.indexOf('name');
  if (idIdx === -1 || nameIdx === -1) {
    throw new ParameterError(
      'INVALID_CONFIGURATION_CSV',
      'CSV header must include both "id" and "name" columns',
    );
  }

  const suppressIdx = header.indexOf('@suppress');
  const descIdx = header.indexOf('description');
  const paramCols: { readonly name: string; readonly index: number }[] = [];
  for (let c = 0; c < header.length; c++) {
    const col = header[c]!;
    if (col !== 'id' && col !== 'name' && col !== '@suppress' && col !== 'description') {
      paramCols.push({ name: col, index: c });
    }
  }

  const seenIds = new Set<string>();
  const parsed: DocumentConfigurationRow[] = [];

  for (let r = 1; r < rawRows.length; r++) {
    const cells = rawRows[r]!;
    if (cells.length !== header.length) {
      throw new ParameterError(
        'INVALID_CONFIGURATION_CSV',
        `CSV row ${String(r + 1)} has ${String(cells.length)} columns, expected ${String(header.length)}`,
      );
    }

    const rawId = cells[idIdx]!.trim();
    const rawName = cells[nameIdx]!.trim();
    const parameterOverrides: Record<string, string> = {};
    for (const col of paramCols) {
      const val = cells[col.index]!.trim();
      if (val.length > 0) {
        parameterOverrides[col.name] = val;
      }
    }

    let suppressedFeatureIds: string[] | undefined;
    if (suppressIdx >= 0) {
      const rawSuppress = cells[suppressIdx]!.trim();
      if (rawSuppress.length > 0) {
        suppressedFeatureIds = rawSuppress
          .split(';')
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
      }
    }

    const rawDesc = descIdx >= 0 ? cells[descIdx]!.trim() : '';

    let normalized: DocumentConfigurationRow;
    try {
      normalized = normalizeConfigurationRow({
        id: rawId,
        name: rawName,
        parameterOverrides,
        ...(suppressedFeatureIds !== undefined && suppressedFeatureIds.length > 0
          ? { suppressedFeatureIds }
          : {}),
        ...(rawDesc.length > 0 ? { description: rawDesc } : {}),
      });
      validateConfigurationRow(normalized, parameters);
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new ParameterError(
        'INVALID_CONFIGURATION_CSV',
        `CSV row ${String(r + 1)} ("${rawId}") failed validation: ${detail}`,
        { cause: error },
      );
    }

    if (seenIds.has(normalized.id)) {
      throw new ParameterError(
        'INVALID_CONFIGURATION_CSV',
        `CSV contains duplicate configuration id "${normalized.id}" at row ${String(r + 1)}`,
      );
    }
    seenIds.add(normalized.id);
    parsed.push(normalized);
  }

  return parsed;
}

/**
 * Headless factory generating the exact 31-size US (`26–60 in`, 18 rows) + EU (`70–130 cm`, 13 rows)
 * belt family configuration table (`OWNER-INPUTS.md` §3.2 / `OR-05` / `LG-1`).
 */
export function generateBeltSizeFamilyConfigurations(
  options?: BeltSizeFamilyConfigOptions,
): DocumentConfigurationTable {
  const systems = options?.systems ?? (['US', 'EU'] as const);
  const waistParam = options?.waistSizeParameterName ?? 'waistSize';
  const widthParam = options?.beltWidthParameterName;
  const widthMm = options?.beltWidthMm ?? 38.1;
  const foldParam = options?.buckleFoldParameterName;
  const tipParam = options?.tipLengthParameterName;
  const styleLabel = options?.styleLabel?.trim();
  const suffix =
    styleLabel !== undefined && styleLabel.length > 0 ? ` — ${String(widthMm)} mm ${styleLabel}` : '';

  const rows: DocumentConfigurationRow[] = [];

  if (systems.includes('US')) {
    for (const sizeIn of BELT_FAMILY_US_SIZES_IN) {
      const overrides: Record<string, string> = {
        [waistParam]: `${String(sizeIn)} in`,
      };
      if (widthParam !== undefined) {
        overrides[widthParam] = `${String(widthMm)} mm`;
      }
      if (foldParam !== undefined) {
        overrides[foldParam] = '50.8 mm';
      }
      if (tipParam !== undefined) {
        overrides[tipParam] = '139.7 mm';
      }
      rows.push(
        normalizeConfigurationRow({
          id: `us-${String(sizeIn)}`,
          name: `US ${String(sizeIn)} in${suffix}`,
          parameterOverrides: overrides,
          description: `US ${String(sizeIn)} in belt size`,
        }),
      );
    }
  }

  if (systems.includes('EU')) {
    for (const sizeCm of BELT_FAMILY_EU_SIZES_CM) {
      const overrides: Record<string, string> = {
        [waistParam]: `${String(sizeCm)} cm`,
      };
      if (widthParam !== undefined) {
        overrides[widthParam] = `${String(widthMm)} mm`;
      }
      if (foldParam !== undefined) {
        overrides[foldParam] = '50 mm';
      }
      if (tipParam !== undefined) {
        overrides[tipParam] = '150 mm';
      }
      rows.push(
        normalizeConfigurationRow({
          id: `eu-${String(sizeCm)}`,
          name: `EU ${String(sizeCm)} cm${suffix}`,
          parameterOverrides: overrides,
          description: `EU ${String(sizeCm)} cm belt size`,
        }),
      );
    }
  }

  let activeConfigurationId: string | null;
  if (options?.activeConfigurationId !== undefined) {
    activeConfigurationId = options.activeConfigurationId;
  } else if (rows.some((r) => r.id === 'us-36')) {
    activeConfigurationId = 'us-36';
  } else {
    activeConfigurationId = rows[0]?.id ?? null;
  }

  return {
    activeConfigurationId,
    rows,
  };
}
