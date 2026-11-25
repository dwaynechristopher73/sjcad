import type { Vec3 } from '@sjcad/kernel';

/** Error codes thrown by the STEP AP242 CAx-IF GVP post-processor and parser. */
export type CaxIfPostProcessErrorCode =
  | 'MALFORMED_STEP'
  | 'MISSING_DATA_SECTION'
  | 'MISSING_PRODUCT_DEFINITION'
  | 'MISSING_GEOMETRIC_CONTEXT'
  | 'INVALID_VALIDATION_PROPERTIES'
  | 'DUPLICATE_ENTITY_ID';

/** Typed error thrown when STEP input is malformed or cannot safely accept CAx-IF entities. */
export class CaxIfPostProcessError extends Error {
  readonly code: CaxIfPostProcessErrorCode;

  constructor(code: CaxIfPostProcessErrorCode, message: string) {
    super(message);
    this.name = 'CaxIfPostProcessError';
    this.code = code;
  }
}

/** Geometric validation properties to inject into a canonical STEP AP242 document (in mm). */
export interface CaxIfValidationPropertiesInput {
  /** Exact solid volume in mm^3 (must be finite and > 0). */
  readonly volumeMm3: number;
  /** Exact solid surface area in mm^2 (must be finite and > 0). */
  readonly surfaceAreaMm2: number;
  /** Exact solid centroid [x, y, z] in mm. */
  readonly centroidMm: Vec3;
  /** Optional product name to target when a STEP file contains multiple PRODUCT definitions. */
  readonly productName?: string | undefined;
}

/** Extracted CAx-IF GVP v4.6 validation properties parsed from a STEP AP242 document. */
export interface ExtractedCaxIfValidationProperties {
  readonly productName: string | null;
  readonly productDefinitionShapeId: number;
  readonly propertyDefinitionId: number;
  readonly propertyDefinitionRepresentationId: number;
  readonly representationId: number;
  readonly volumeMm3: number;
  readonly surfaceAreaMm2: number;
  readonly centroidMm: Vec3;
}

/** Result of injecting CAx-IF GVP v4.6 entities into a STEP document. */
export interface CaxIfInjectionResult {
  readonly stepText: string;
  readonly firstInjectedEntityId: number;
  readonly lastInjectedEntityId: number;
  readonly injectedEntityCount: number;
  readonly records: readonly ExtractedCaxIfValidationProperties[];
}

/** Self-consistency comparison report between expected and parsed CAx-IF validation properties. */
export interface CaxIfConsistencyReport {
  readonly passed: boolean;
  readonly maxRelativeError: number;
  readonly volumeRelativeError: number;
  readonly surfaceAreaRelativeError: number;
  readonly centroidMaxError: number;
}

interface ParsedStepEntity {
  readonly id: number;
  readonly body: string;
}

interface ParsedStepDataSection {
  readonly normalizedText: string;
  readonly dataStartIndex: number;
  readonly dataEndIndex: number;
  readonly entities: ReadonlyMap<number, ParsedStepEntity>;
  readonly maxEntityId: number;
}

const STEP_ENTITY_PREFIX_RE = /^#(\d+)\s*=\s*([\s\S]+)$/;

/** Format a finite number as a valid ISO-10303-21 STEP REAL literal (always includes '.'). */
function formatStepReal(value: number): string {
  const clean = Object.is(value, -0) || Math.abs(value) === 0 ? 0 : value;
  const raw = clean.toPrecision(15);
  if (raw.includes('e') || raw.includes('E')) {
    const [mantissaPart, expPart] = raw.toUpperCase().split('E');
    const trimmedMantissa = (mantissaPart ?? '0').replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '.');
    const normalizedMantissa = trimmedMantissa.includes('.') ? trimmedMantissa : `${trimmedMantissa}.`;
    const expNum = Number.parseInt(expPart ?? '0', 10);
    const expSign = expNum >= 0 ? '+' : '-';
    const expDigits = String(Math.abs(expNum)).padStart(2, '0');
    return `${normalizedMantissa}E${expSign}${expDigits}`;
  }
  const trimmed = raw.includes('.') ? raw.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '.') : `${raw}.`;
  return trimmed === '-0.' ? '0.' : trimmed;
}

/** Validate geometric validation property inputs before mutating STEP text. */
function validatePropertiesInput(input: CaxIfValidationPropertiesInput): void {
  if (!Number.isFinite(input.volumeMm3) || input.volumeMm3 <= 0) {
    throw new CaxIfPostProcessError(
      'INVALID_VALIDATION_PROPERTIES',
      `CAx-IF volumeMm3 must be a positive finite number, received ${String(input.volumeMm3)}`,
    );
  }
  if (!Number.isFinite(input.surfaceAreaMm2) || input.surfaceAreaMm2 <= 0) {
    throw new CaxIfPostProcessError(
      'INVALID_VALIDATION_PROPERTIES',
      `CAx-IF surfaceAreaMm2 must be a positive finite number, received ${String(input.surfaceAreaMm2)}`,
    );
  }
  const [cx, cy, cz] = input.centroidMm;
  if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cz)) {
    throw new CaxIfPostProcessError(
      'INVALID_VALIDATION_PROPERTIES',
      `CAx-IF centroidMm must contain finite coordinates, received [${String(cx)}, ${String(cy)}, ${String(cz)}]`,
    );
  }
}

/** Split the STEP DATA section into semicolon-terminated statements respecting strings and comments. */
function splitStepStatements(dataBody: string): string[] {
  const statements: string[] = [];
  let currentStart = 0;
  let inString = false;
  let inComment = false;
  let parenDepth = 0;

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
          i += 1; // Escaped single quote inside STEP string literal
        } else {
          inString = false;
        }
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      inComment = true;
      i += 1;
      continue;
    }

    if (ch === "'") {
      inString = true;
      continue;
    }

    if (ch === '(') {
      parenDepth += 1;
    } else if (ch === ')') {
      parenDepth -= 1;
      if (parenDepth < 0) {
        throw new CaxIfPostProcessError(
          'MALFORMED_STEP',
          'Malformed STEP DATA section: unbalanced closing parenthesis',
        );
      }
    } else if (ch === ';' && parenDepth === 0) {
      const stmt = dataBody.slice(currentStart, i).trim();
      if (stmt.length > 0) {
        statements.push(stmt);
      }
      currentStart = i + 1;
    }
  }

  if (inString) {
    throw new CaxIfPostProcessError(
      'MALFORMED_STEP',
      'Malformed STEP DATA section: unterminated string literal',
    );
  }
  if (inComment) {
    throw new CaxIfPostProcessError(
      'MALFORMED_STEP',
      'Malformed STEP DATA section: unterminated comment block',
    );
  }
  if (parenDepth !== 0) {
    throw new CaxIfPostProcessError(
      'MALFORMED_STEP',
      'Malformed STEP DATA section: unbalanced parentheses',
    );
  }

  const trailing = dataBody.slice(currentStart).trim();
  if (trailing.length > 0) {
    throw new CaxIfPostProcessError(
      'MALFORMED_STEP',
      `Malformed STEP DATA section: trailing statement without semicolon ("${trailing.slice(0, 60)}")`,
    );
  }

  return statements;
}

/** Parse and validate the STEP ISO-10303-21 envelope and DATA entity table. */
function parseStepDataSection(stepText: string): ParsedStepDataSection {
  if (typeof stepText !== 'string' || stepText.trim().length === 0) {
    throw new CaxIfPostProcessError('MALFORMED_STEP', 'STEP text must be a non-empty string');
  }

  const normalizedText = stepText.replace(/\r\n/g, '\n');

  const isoStart = normalizedText.indexOf('ISO-10303-21;');
  const isoEnd = normalizedText.lastIndexOf('END-ISO-10303-21;');
  if (isoStart < 0 || isoEnd < 0 || isoEnd <= isoStart) {
    throw new CaxIfPostProcessError(
      'MALFORMED_STEP',
      'STEP text is missing required ISO-10303-21; / END-ISO-10303-21; envelope',
    );
  }

  const headerIdx = normalizedText.indexOf('HEADER;', isoStart);
  const headerEndIdx = headerIdx >= 0 ? normalizedText.indexOf('ENDSEC;', headerIdx) : -1;
  if (headerIdx < 0 || headerEndIdx < 0 || headerEndIdx > isoEnd) {
    throw new CaxIfPostProcessError(
      'MALFORMED_STEP',
      'STEP text is missing a valid HEADER; ... ENDSEC; section',
    );
  }

  const dataMatch = /\bDATA\s*;/.exec(normalizedText.slice(headerEndIdx + 'ENDSEC;'.length, isoEnd));
  if (dataMatch === null) {
    throw new CaxIfPostProcessError(
      'MISSING_DATA_SECTION',
      'STEP text is missing a DATA; section after HEADER',
    );
  }

  const dataTokenStart = headerEndIdx + 'ENDSEC;'.length + dataMatch.index;
  const dataStartIndex = dataTokenStart + dataMatch[0].length;
  const dataEndMatch = /\bENDSEC\s*;/.exec(normalizedText.slice(dataStartIndex, isoEnd));
  if (dataEndMatch === null) {
    throw new CaxIfPostProcessError(
      'MISSING_DATA_SECTION',
      'STEP DATA section is missing its terminating ENDSEC;',
    );
  }

  const dataEndIndex = dataStartIndex + dataEndMatch.index;
  const dataBody = normalizedText.slice(dataStartIndex, dataEndIndex);
  const statements = splitStepStatements(dataBody);

  if (statements.length === 0) {
    throw new CaxIfPostProcessError(
      'MISSING_DATA_SECTION',
      'STEP DATA section contains zero entity definitions',
    );
  }

  const entities = new Map<number, ParsedStepEntity>();
  let maxEntityId = 0;

  for (const stmt of statements) {
    const match = STEP_ENTITY_PREFIX_RE.exec(stmt);
    if (match === null) {
      throw new CaxIfPostProcessError(
        'MALFORMED_STEP',
        `Malformed STEP entity statement: "${stmt.slice(0, 80)}"`,
      );
    }
    const id = Number.parseInt(match[1]!, 10);
    const body = match[2]!.trim();
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new CaxIfPostProcessError(
        'MALFORMED_STEP',
        `Invalid STEP entity ID #${match[1]!}`,
      );
    }
    if (entities.has(id)) {
      throw new CaxIfPostProcessError(
        'DUPLICATE_ENTITY_ID',
        `Duplicate STEP entity ID #${String(id)} detected in DATA section`,
      );
    }
    entities.set(id, { id, body });
    if (id > maxEntityId) {
      maxEntityId = id;
    }
  }

  return {
    normalizedText,
    dataStartIndex,
    dataEndIndex,
    entities,
    maxEntityId,
  };
}

/** Split top-level comma-separated arguments inside a STEP parameter tuple. */
function splitTopLevelArgs(argList: string): string[] {
  const args: string[] = [];
  let start = 0;
  let inString = false;
  let depth = 0;

  for (let i = 0; i < argList.length; i += 1) {
    const ch = argList[i]!;
    const next = argList[i + 1];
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
    if (ch === "'") {
      inString = true;
    } else if (ch === '(') {
      depth += 1;
    } else if (ch === ')') {
      depth -= 1;
    } else if (ch === ',' && depth === 0) {
      args.push(argList.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = argList.slice(start).trim();
  if (tail.length > 0 || args.length > 0) {
    args.push(tail);
  }
  return args;
}

function unquoteStepString(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < 2 || !trimmed.startsWith("'") || !trimmed.endsWith("'")) {
    return null;
  }
  return trimmed.slice(1, -1).replaceAll("''", "'");
}

function parseEntityRef(raw: string): number | null {
  const match = /^#(\d+)$/.exec(raw.trim());
  if (match === null) {
    return null;
  }
  return Number.parseInt(match[1]!, 10);
}

function parseSimpleEntity(body: string): { readonly typeName: string; readonly args: string[] } | null {
  const match = /^([A-Z0-9_]+)\s*\(([\s\S]*)\)$/.exec(body.trim());
  if (match === null) {
    return null;
  }
  return {
    typeName: match[1]!,
    args: splitTopLevelArgs(match[2]!),
  };
}

/** Resolve the PRODUCT name associated with a PRODUCT_DEFINITION_SHAPE or PRODUCT_DEFINITION entity. */
function resolveProductNameForPds(
  entities: ReadonlyMap<number, ParsedStepEntity>,
  pdsId: number,
): string | null {
  const pds = entities.get(pdsId);
  if (pds === undefined) {
    return null;
  }
  const parsedPds = parseSimpleEntity(pds.body);
  if (parsedPds === null) {
    return null;
  }

  let pdId: number | null = null;
  if (parsedPds.typeName === 'PRODUCT_DEFINITION_SHAPE') {
    pdId = parseEntityRef(parsedPds.args[2] ?? '');
  } else if (parsedPds.typeName === 'PRODUCT_DEFINITION') {
    pdId = pdsId;
  }
  if (pdId === null) {
    return null;
  }

  const pd = entities.get(pdId);
  if (pd === undefined) {
    return null;
  }
  const parsedPd = parseSimpleEntity(pd.body);
  if (parsedPd === null || parsedPd.typeName !== 'PRODUCT_DEFINITION') {
    return null;
  }

  const formationId = parseEntityRef(parsedPd.args[2] ?? '');
  if (formationId === null) {
    return null;
  }
  const formation = entities.get(formationId);
  if (formation === undefined) {
    return null;
  }
  const parsedFormation = parseSimpleEntity(formation.body);
  if (parsedFormation === null) {
    return null;
  }

  const productId = parseEntityRef(parsedFormation.args[2] ?? '');
  if (productId === null) {
    return null;
  }
  const product = entities.get(productId);
  if (product === undefined) {
    return null;
  }
  const parsedProduct = parseSimpleEntity(product.body);
  if (parsedProduct === null || parsedProduct.typeName !== 'PRODUCT') {
    return null;
  }
  return unquoteStepString(parsedProduct.args[1] ?? '') ?? unquoteStepString(parsedProduct.args[0] ?? '');
}

/** Locate all candidate PRODUCT_DEFINITION_SHAPE entities and their resolved product names. */
function findProductDefinitionShapes(
  entities: ReadonlyMap<number, ParsedStepEntity>,
): Array<{ readonly pdsId: number; readonly productName: string | null }> {
  const results: Array<{ readonly pdsId: number; readonly productName: string | null }> = [];
  for (const entity of entities.values()) {
    const parsed = parseSimpleEntity(entity.body);
    if (parsed !== null && parsed.typeName === 'PRODUCT_DEFINITION_SHAPE') {
      results.push({
        pdsId: entity.id,
        productName: resolveProductNameForPds(entities, entity.id),
      });
    }
  }
  return results;
}

/** Locate the 3D GEOMETRIC_REPRESENTATION_CONTEXT and LENGTH_UNIT entity IDs. */
function findGeometricContextAndLengthUnit(
  entities: ReadonlyMap<number, ParsedStepEntity>,
): { readonly geometricContextId: number; readonly lengthUnitId: number } {
  let geometricContextId: number | null = null;
  let lengthUnitId: number | null = null;

  for (const entity of entities.values()) {
    if (
      geometricContextId === null &&
      /GEOMETRIC_REPRESENTATION_CONTEXT\s*\(\s*3\s*\)/.test(entity.body)
    ) {
      geometricContextId = entity.id;
    }
    if (lengthUnitId === null && /\bLENGTH_UNIT\s*\(\s*\)/.test(entity.body)) {
      lengthUnitId = entity.id;
    }
  }

  if (geometricContextId === null || lengthUnitId === null) {
    throw new CaxIfPostProcessError(
      'MISSING_GEOMETRIC_CONTEXT',
      `STEP DATA section is missing required 3D geometric context (${String(geometricContextId)}) or LENGTH_UNIT (${String(lengthUnitId)})`,
    );
  }

  return { geometricContextId, lengthUnitId };
}

/** Detect the millimeter scale multiplier encoded by a LENGTH_UNIT entity (mm -> 1, m -> 1000). */
function resolveLengthUnitScaleToMm(
  entities: ReadonlyMap<number, ParsedStepEntity>,
  unitId: number,
): number {
  const unitEntity = entities.get(unitId);
  if (unitEntity === undefined) {
    return 1;
  }
  const body = unitEntity.body;
  if (/SI_UNIT\s*\(\s*\.MILLI\.\s*,\s*\.METRE\.\s*\)/.test(body)) {
    return 1;
  }
  if (/SI_UNIT\s*\(\s*\$\s*,\s*\.METRE\.\s*\)/.test(body)) {
    return 1000;
  }
  if (/SI_UNIT\s*\(\s*\.MICRO\.\s*,\s*\.METRE\.\s*\)/.test(body)) {
    return 1e-3;
  }
  return 1;
}

/** Resolve scale multiplier to mm^exponent for a DERIVED_UNIT or NAMED_UNIT entity. */
function resolveDerivedUnitScaleToMm(
  entities: ReadonlyMap<number, ParsedStepEntity>,
  unitId: number,
  expectedExponent: number,
): number {
  const unitEntity = entities.get(unitId);
  if (unitEntity === undefined) {
    return 1;
  }
  const parsed = parseSimpleEntity(unitEntity.body);
  if (parsed !== null && parsed.typeName === 'DERIVED_UNIT') {
    const listArg = (parsed.args[0] ?? '').trim();
    const elemMatch = /#(\d+)/.exec(listArg);
    if (elemMatch !== null) {
      const elemId = Number.parseInt(elemMatch[1]!, 10);
      const elem = entities.get(elemId);
      const parsedElem = elem !== undefined ? parseSimpleEntity(elem.body) : null;
      if (parsedElem !== null && parsedElem.typeName === 'DERIVED_UNIT_ELEMENT') {
        const baseUnitId = parseEntityRef(parsedElem.args[0] ?? '');
        const exponent = Number.parseFloat(parsedElem.args[1] ?? String(expectedExponent));
        if (baseUnitId !== null && Number.isFinite(exponent)) {
          const linearScale = resolveLengthUnitScaleToMm(entities, baseUnitId);
          return linearScale ** exponent;
        }
      }
    }
  }
  return resolveLengthUnitScaleToMm(entities, unitId) ** expectedExponent;
}

/**
 * Inject valid ISO-10303-21 / CAx-IF GVP v4.6 geometric validation property entities
 * (`PROPERTY_DEFINITION`, `PROPERTY_DEFINITION_REPRESENTATION`, `REPRESENTATION`,
 * `MEASURE_REPRESENTATION_ITEM`, `CARTESIAN_POINT`) into a canonical STEP AP242 string.
 *
 * Existing entities are preserved verbatim; new entity IDs are allocated monotonically
 * starting at `maxExistingEntityId + 1`.
 */
export function injectCaxIfValidationProperties(
  stepText: string,
  properties: CaxIfValidationPropertiesInput | readonly CaxIfValidationPropertiesInput[],
): CaxIfInjectionResult {
  const propList = Array.isArray(properties) ? properties : [properties];
  if (propList.length === 0) {
    throw new CaxIfPostProcessError(
      'INVALID_VALIDATION_PROPERTIES',
      'At least one CAx-IF validation property record is required',
    );
  }
  for (const prop of propList) {
    validatePropertiesInput(prop);
  }

  const parsed = parseStepDataSection(stepText);
  const pdsList = findProductDefinitionShapes(parsed.entities);
  if (pdsList.length === 0) {
    throw new CaxIfPostProcessError(
      'MISSING_PRODUCT_DEFINITION',
      'STEP DATA section contains no PRODUCT_DEFINITION_SHAPE to attach CAx-IF validation properties',
    );
  }

  const { geometricContextId, lengthUnitId } = findGeometricContextAndLengthUnit(parsed.entities);

  let nextId = parsed.maxEntityId + 1;
  const firstInjectedEntityId = nextId;
  const lines: string[] = [];

  // Allocate shared derived volume (mm^3) and surface area (mm^2) units referencing the file's LENGTH_UNIT.
  const volumeUnitElementId = nextId++;
  const volumeUnitId = nextId++;
  const areaUnitElementId = nextId++;
  const areaUnitId = nextId++;

  lines.push(`#${String(volumeUnitElementId)} = DERIVED_UNIT_ELEMENT(#${String(lengthUnitId)},3.);`);
  lines.push(`#${String(volumeUnitId)} = DERIVED_UNIT((#${String(volumeUnitElementId)}));`);
  lines.push(`#${String(areaUnitElementId)} = DERIVED_UNIT_ELEMENT(#${String(lengthUnitId)},2.);`);
  lines.push(`#${String(areaUnitId)} = DERIVED_UNIT((#${String(areaUnitElementId)}));`);

  const records: ExtractedCaxIfValidationProperties[] = [];

  for (let i = 0; i < propList.length; i += 1) {
    const prop = propList[i]!;
    let target = pdsList[i] ?? pdsList[0]!;
    if (prop.productName !== undefined) {
      const matched = pdsList.find((candidate) => candidate.productName === prop.productName);
      if (matched === undefined) {
        throw new CaxIfPostProcessError(
          'MISSING_PRODUCT_DEFINITION',
          `No PRODUCT_DEFINITION_SHAPE found matching productName "${prop.productName}"`,
        );
      }
      target = matched;
    }

    const volumeItemId = nextId++;
    const areaItemId = nextId++;
    const centroidItemId = nextId++;
    const representationId = nextId++;
    const propertyDefinitionId = nextId++;
    const propertyDefinitionRepresentationId = nextId++;

    const [cx, cy, cz] = prop.centroidMm;

    lines.push(
      `#${String(volumeItemId)} = MEASURE_REPRESENTATION_ITEM('volume',VOLUME_MEASURE(${formatStepReal(prop.volumeMm3)}),#${String(volumeUnitId)});`,
    );
    lines.push(
      `#${String(areaItemId)} = MEASURE_REPRESENTATION_ITEM('surface area',AREA_MEASURE(${formatStepReal(prop.surfaceAreaMm2)}),#${String(areaUnitId)});`,
    );
    lines.push(
      `#${String(centroidItemId)} = CARTESIAN_POINT('centroid',(${formatStepReal(cx)},${formatStepReal(cy)},${formatStepReal(cz)}));`,
    );
    lines.push(
      `#${String(representationId)} = REPRESENTATION('geometric validation property',(#${String(volumeItemId)},#${String(areaItemId)},#${String(centroidItemId)}),#${String(geometricContextId)});`,
    );
    lines.push(
      `#${String(propertyDefinitionId)} = PROPERTY_DEFINITION('geometric validation property','CAx-IF GVP v4.6',#${String(target.pdsId)});`,
    );
    lines.push(
      `#${String(propertyDefinitionRepresentationId)} = PROPERTY_DEFINITION_REPRESENTATION(#${String(propertyDefinitionId)},#${String(representationId)});`,
    );

    records.push({
      productName: target.productName,
      productDefinitionShapeId: target.pdsId,
      propertyDefinitionId,
      propertyDefinitionRepresentationId,
      representationId,
      volumeMm3: prop.volumeMm3,
      surfaceAreaMm2: prop.surfaceAreaMm2,
      centroidMm: [cx, cy, cz],
    });
  }

  const lastInjectedEntityId = nextId - 1;
  const prefix = parsed.normalizedText.slice(0, parsed.dataEndIndex);
  const suffix = parsed.normalizedText.slice(parsed.dataEndIndex);
  const separator = prefix.endsWith('\n') ? '' : '\n';
  const injectedBlock = `${separator}${lines.join('\n')}\n`;

  return {
    stepText: `${prefix}${injectedBlock}${suffix}`,
    firstInjectedEntityId,
    lastInjectedEntityId,
    injectedEntityCount: lastInjectedEntityId - firstInjectedEntityId + 1,
    records,
  };
}

/**
 * Parse all CAx-IF GVP v4.6 geometric validation property blocks from a STEP AP242 document.
 * Throws `CaxIfPostProcessError` if the STEP syntax is malformed.
 */
export function extractCaxIfValidationProperties(
  stepText: string,
): readonly ExtractedCaxIfValidationProperties[] {
  const parsed = parseStepDataSection(stepText);
  const results: ExtractedCaxIfValidationProperties[] = [];

  for (const entity of parsed.entities.values()) {
    const pdr = parseSimpleEntity(entity.body);
    if (pdr === null || pdr.typeName !== 'PROPERTY_DEFINITION_REPRESENTATION') {
      continue;
    }

    const propDefId = parseEntityRef(pdr.args[0] ?? '');
    const repId = parseEntityRef(pdr.args[1] ?? '');
    if (propDefId === null || repId === null) {
      continue;
    }

    const propDefEntity = parsed.entities.get(propDefId);
    const repEntity = parsed.entities.get(repId);
    if (propDefEntity === undefined || repEntity === undefined) {
      continue;
    }

    const propDef = parseSimpleEntity(propDefEntity.body);
    const rep = parseSimpleEntity(repEntity.body);
    if (
      propDef === null ||
      propDef.typeName !== 'PROPERTY_DEFINITION' ||
      rep === null ||
      rep.typeName !== 'REPRESENTATION'
    ) {
      continue;
    }

    const propName = (unquoteStepString(propDef.args[0] ?? '') ?? '').toLowerCase();
    const repName = (unquoteStepString(rep.args[0] ?? '') ?? '').toLowerCase();
    const isGvp =
      propName.includes('geometric validation property') ||
      propName.includes('geometric_validation_property') ||
      repName.includes('geometric validation property') ||
      repName.includes('geometric_validation_property');
    if (!isGvp) {
      continue;
    }

    const pdsId = parseEntityRef(propDef.args[2] ?? '');
    if (pdsId === null) {
      continue;
    }

    const itemsRaw = (rep.args[1] ?? '').trim();
    const itemRefs = Array.from(itemsRaw.matchAll(/#(\d+)/g), (m) => Number.parseInt(m[1]!, 10));

    let volumeMm3: number | null = null;
    let surfaceAreaMm2: number | null = null;
    let centroidMm: Vec3 | null = null;

    for (const itemId of itemRefs) {
      const itemEntity = parsed.entities.get(itemId);
      if (itemEntity === undefined) {
        continue;
      }
      const item = parseSimpleEntity(itemEntity.body);
      if (item === null) {
        continue;
      }

      if (item.typeName === 'MEASURE_REPRESENTATION_ITEM') {
        const itemLabel = (unquoteStepString(item.args[0] ?? '') ?? '').toLowerCase();
        const measureExpr = (item.args[1] ?? '').trim();
        const unitId = parseEntityRef(item.args[2] ?? '');

        const volMatch = /^VOLUME_MEASURE\s*\(\s*([^)]+)\s*\)$/.exec(measureExpr);
        if (volMatch !== null || itemLabel.includes('volume')) {
          const numericStr = volMatch !== null ? volMatch[1]! : measureExpr;
          const rawVal = Number.parseFloat(numericStr);
          if (Number.isFinite(rawVal)) {
            const scale =
              unitId !== null ? resolveDerivedUnitScaleToMm(parsed.entities, unitId, 3) : 1;
            volumeMm3 = rawVal * scale;
          }
        }

        const areaMatch = /^AREA_MEASURE\s*\(\s*([^)]+)\s*\)$/.exec(measureExpr);
        if (areaMatch !== null || itemLabel.includes('area')) {
          const numericStr = areaMatch !== null ? areaMatch[1]! : measureExpr;
          const rawVal = Number.parseFloat(numericStr);
          if (Number.isFinite(rawVal)) {
            const scale =
              unitId !== null ? resolveDerivedUnitScaleToMm(parsed.entities, unitId, 2) : 1;
            surfaceAreaMm2 = rawVal * scale;
          }
        }
      } else if (item.typeName === 'CARTESIAN_POINT') {
        const label = (unquoteStepString(item.args[0] ?? '') ?? '').toLowerCase();
        if (label.includes('centroid') || label.includes('centre') || label.includes('center')) {
          const coordsRaw = (item.args[1] ?? '').trim();
          const inner = coordsRaw.startsWith('(') && coordsRaw.endsWith(')')
            ? coordsRaw.slice(1, -1)
            : coordsRaw;
          const parts = splitTopLevelArgs(inner).map((s) => Number.parseFloat(s));
          if (
            parts.length === 3 &&
            Number.isFinite(parts[0]) &&
            Number.isFinite(parts[1]) &&
            Number.isFinite(parts[2])
          ) {
            centroidMm = [parts[0]!, parts[1]!, parts[2]!];
          }
        }
      }
    }

    if (volumeMm3 !== null && surfaceAreaMm2 !== null && centroidMm !== null) {
      results.push({
        productName: resolveProductNameForPds(parsed.entities, pdsId),
        productDefinitionShapeId: pdsId,
        propertyDefinitionId: propDefId,
        propertyDefinitionRepresentationId: entity.id,
        representationId: repId,
        volumeMm3,
        surfaceAreaMm2,
        centroidMm,
      });
    }
  }

  return results;
}

/**
 * Compare expected vs extracted CAx-IF geometric validation properties against a strict
 * relative error ceiling (ADR 011 `X-02` default `<= 1e-6`).
 */
export function verifyCaxIfValidationConsistency(
  expected: CaxIfValidationPropertiesInput,
  extracted: ExtractedCaxIfValidationProperties,
  maxRelativeError = 1e-6,
): CaxIfConsistencyReport {
  validatePropertiesInput(expected);
  const volumeRelativeError =
    Math.abs(extracted.volumeMm3 - expected.volumeMm3) / Math.max(Math.abs(expected.volumeMm3), 1e-12);
  const surfaceAreaRelativeError =
    Math.abs(extracted.surfaceAreaMm2 - expected.surfaceAreaMm2) /
    Math.max(Math.abs(expected.surfaceAreaMm2), 1e-12);

  let centroidMaxError = 0;
  for (let axis = 0; axis < 3; axis += 1) {
    const expCoord = expected.centroidMm[axis]!;
    const gotCoord = extracted.centroidMm[axis]!;
    const denom = Math.max(Math.abs(expCoord), 1);
    const err = Math.abs(gotCoord - expCoord) / denom;
    if (err > centroidMaxError) {
      centroidMaxError = err;
    }
  }

  const passed =
    volumeRelativeError <= maxRelativeError &&
    surfaceAreaRelativeError <= maxRelativeError &&
    centroidMaxError <= maxRelativeError;

  return {
    passed,
    maxRelativeError,
    volumeRelativeError,
    surfaceAreaRelativeError,
    centroidMaxError,
  };
}
