import type {
  BoundingBox,
  BRepKernel,
  ShapeId,
  StepSchema,
  Vec3,
} from '@sjcad/kernel';
import {
  extractCaxIfValidationProperties,
  injectCaxIfValidationProperties,
  verifyCaxIfValidationConsistency,
  type CaxIfConsistencyReport,
  type CaxIfInjectionResult,
} from './cax-if-postprocessor.js';
import {
  isIdentityCompensationScale,
  resolveMaterialCompensationConfig,
  type MaterialCompensationConfig,
  type ResolvedMaterialCompensation,
} from './material-compensation.js';

/** Re-exported XCAF STEP types derived cleanly from the `@sjcad/kernel` `BRepKernel` port. */
export type XcafExportNodeSpec = Parameters<BRepKernel['exportXcafStep']>[0][number];
export type XcafStepExportConfig = NonNullable<Parameters<BRepKernel['exportXcafStep']>[1]>;
export type XcafStepImportResult = ReturnType<BRepKernel['importXcafStep']>;
export type XcafStepImportedNode = XcafStepImportResult['roots'][number];

/** Syntax and header conformance audit report for an ISO-10303-21 STEP file (`X-01`). */
export interface StepSyntaxAuditResult {
  readonly valid: boolean;
  readonly detectedSchema: StepSchema | 'UNKNOWN';
  readonly entityCount: number;
  readonly maxEntityId: number;
  readonly hasMillimeterLengthUnit: boolean;
  readonly hasProductDefinition: boolean;
  readonly errors: readonly string[];
}

/** Geometric property snapshot for round-trip and editable body import validation (`X-09`, `X-11`). */
export interface ShapeGeometryMetrics {
  readonly valid: boolean;
  readonly volumeMm3: number;
  readonly surfaceAreaMm2: number;
  readonly centroidMm: Vec3;
  readonly bounds: BoundingBox;
  readonly faceCount: number;
  readonly edgeCount: number;
}

/** Options for STEP AP242 export with CAx-IF GVP v4.6 geometric validation properties. */
export interface StepCaxIfExportOptions {
  readonly schema?: StepSchema | undefined;
  readonly bodyName?: string | undefined;
  readonly color?: readonly [number, number, number] | undefined;
  readonly compensation?: MaterialCompensationConfig | undefined;
}

/** Result of exporting a shape to STEP with injected CAx-IF GVP v4.6 properties. */
export interface StepCaxIfExportResult {
  readonly stepText: string;
  readonly injection: CaxIfInjectionResult;
  readonly consistency: CaxIfConsistencyReport;
  readonly metrics: ShapeGeometryMetrics;
  readonly compensation?: ResolvedMaterialCompensation | undefined;
}

/** Result of two-pass STEP export -> import -> export -> import idempotence verification (`X-09`). */
export interface StepIdempotenceReport {
  readonly passed: boolean;
  readonly schema: StepSchema;
  readonly pass1StepBytes: number;
  readonly pass2StepBytes: number;
  readonly pass3StepBytes: number;
  readonly secondPassByteIdentical: boolean;
  readonly maxVolumeRelError: number;
  readonly maxAreaRelError: number;
  readonly maxCentroidErrorMm: number;
  readonly maxBoundsErrorMm: number;
}

/** Result of importing a STEP document as an editable B-Rep body (`X-11`). */
export interface EditableStepImportResult {
  readonly shapeId: ShapeId;
  readonly metrics: ShapeGeometryMetrics;
}

/** Geometric diff between a reference solid and an imported STEP body. */
export interface StepGeometryComparison {
  readonly passed: boolean;
  readonly toleranceMm: number;
  readonly volumeRelError: number;
  readonly surfaceAreaRelError: number;
  readonly centroidErrorMm: number;
  readonly boundsMaxErrorMm: number;
}

/** Detect the declared STEP application protocol from the FILE_SCHEMA header line. */
function detectStepSchema(headerSection: string): StepSchema | 'UNKNOWN' {
  if (/AP242_MANAGED_MODEL_BASED_3D_ENGINEERING/i.test(headerSection)) {
    return 'AP242';
  }
  if (/AUTOMOTIVE_DESIGN/i.test(headerSection)) {
    return 'AP214';
  }
  if (/CONFIG_CONTROL_DESIGN/i.test(headerSection)) {
    return 'AP203';
  }
  return 'UNKNOWN';
}

/**
 * Perform a strict ISO-10303-21 Part 21 syntax, header, schema, unit, and entity-ID audit
 * on an exported STEP string (ADR 011 `X-01`).
 */
export function auditStepSyntax(
  stepText: string,
  expectedSchema?: StepSchema,
): StepSyntaxAuditResult {
  const errors: string[] = [];
  if (typeof stepText !== 'string' || stepText.trim().length === 0) {
    return {
      valid: false,
      detectedSchema: 'UNKNOWN',
      entityCount: 0,
      maxEntityId: 0,
      hasMillimeterLengthUnit: false,
      hasProductDefinition: false,
      errors: ['STEP text is empty'],
    };
  }

  const text = stepText.replace(/\r\n/g, '\n');
  const isoStart = text.indexOf('ISO-10303-21;');
  const isoEnd = text.lastIndexOf('END-ISO-10303-21;');
  if (isoStart < 0) errors.push('Missing ISO-10303-21; header marker');
  if (isoEnd < 0) errors.push('Missing END-ISO-10303-21; trailer marker');
  if (isoStart >= 0 && isoEnd >= 0 && isoEnd <= isoStart) {
    errors.push('END-ISO-10303-21; appears before ISO-10303-21;');
  }

  const headerIdx = text.indexOf('HEADER;');
  const headerEndIdx = headerIdx >= 0 ? text.indexOf('ENDSEC;', headerIdx) : -1;
  if (headerIdx < 0 || headerEndIdx < 0) {
    errors.push('Missing HEADER; ... ENDSEC; section');
  }

  const headerSection =
    headerIdx >= 0 && headerEndIdx > headerIdx ? text.slice(headerIdx, headerEndIdx) : '';
  if (!/FILE_DESCRIPTION\s*\(/.test(headerSection)) errors.push('Missing FILE_DESCRIPTION in HEADER');
  if (!/FILE_NAME\s*\(/.test(headerSection)) errors.push('Missing FILE_NAME in HEADER');
  if (!/FILE_SCHEMA\s*\(/.test(headerSection)) errors.push('Missing FILE_SCHEMA in HEADER');

  const detectedSchema = detectStepSchema(headerSection);
  if (expectedSchema !== undefined && detectedSchema !== expectedSchema) {
    errors.push(`Expected schema ${expectedSchema}, detected ${detectedSchema}`);
  }

  const dataSearchStart = headerEndIdx >= 0 ? headerEndIdx + 'ENDSEC;'.length : 0;
  const dataMatch = /\bDATA\s*;/.exec(text.slice(dataSearchStart));
  let entityCount = 0;
  let maxEntityId = 0;
  let hasMillimeterLengthUnit = false;
  let hasProductDefinition = false;

  if (dataMatch === null) {
    errors.push('Missing DATA; section');
  } else {
    const dataStart = dataSearchStart + dataMatch.index + dataMatch[0].length;
    const dataEndMatch = /\bENDSEC\s*;/.exec(text.slice(dataStart));
    if (dataEndMatch === null) {
      errors.push('Missing DATA section ENDSEC;');
    } else {
      const dataBody = text.slice(dataStart, dataStart + dataEndMatch.index);
      hasMillimeterLengthUnit = /LENGTH_UNIT\s*\(\s*\)[\s\S]{0,80}SI_UNIT\s*\(\s*\.MILLI\.\s*,\s*\.METRE\.\s*\)/.test(
        dataBody,
      );
      hasProductDefinition = /\bPRODUCT_DEFINITION\s*\(/.test(dataBody);

      if (!hasMillimeterLengthUnit) {
        errors.push('Missing millimeter LENGTH_UNIT / SI_UNIT(.MILLI.,.METRE.) declaration');
      }
      if (!hasProductDefinition) {
        errors.push('Missing PRODUCT_DEFINITION entity in DATA section');
      }

      const seenIds = new Set<number>();
      let inString = false;
      let parenDepth = 0;
      let stmtStart = 0;

      for (let i = 0; i < dataBody.length; i += 1) {
        const ch = dataBody[i]!;
        const next = dataBody[i + 1];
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
          parenDepth += 1;
        } else if (ch === ')') {
          parenDepth -= 1;
          if (parenDepth < 0) {
            errors.push('Unbalanced closing parenthesis in DATA section');
            break;
          }
        } else if (ch === ';' && parenDepth === 0) {
          const stmt = dataBody.slice(stmtStart, i).trim();
          stmtStart = i + 1;
          if (stmt.length === 0) continue;
          const idMatch = /^#(\d+)\s*=/.exec(stmt);
          if (idMatch === null) {
            errors.push(`Invalid entity statement: "${stmt.slice(0, 60)}"`);
          } else {
            const id = Number.parseInt(idMatch[1]!, 10);
            if (seenIds.has(id)) {
              errors.push(`Duplicate entity ID #${String(id)}`);
            } else {
              seenIds.add(id);
            }
            entityCount += 1;
            if (id > maxEntityId) maxEntityId = id;
          }
        }
      }
      if (inString) errors.push('Unterminated string literal in DATA section');
      if (parenDepth !== 0) errors.push('Unbalanced parentheses in DATA section');
      if (entityCount === 0) errors.push('DATA section contains zero entities');
    }
  }

  return {
    valid: errors.length === 0,
    detectedSchema,
    entityCount,
    maxEntityId,
    hasMillimeterLengthUnit,
    hasProductDefinition,
    errors,
  };
}

/** Query exact read-only mass/bounds/topology metrics for a kernel ShapeId (leaks zero handles). */
export function measureShapeGeometry(
  kernel: BRepKernel,
  shapeId: ShapeId,
): ShapeGeometryMetrics {
  const valid = kernel.isValidShape(shapeId);
  const volumeMm3 = kernel.getVolume(shapeId);
  const surfaceAreaMm2 = kernel.getSurfaceArea(shapeId);
  const centroidMm = kernel.getCenterOfMass(shapeId);
  const bounds = kernel.getBoundingBox(shapeId);
  const faces = kernel.getFaceDescriptors(shapeId);
  const edges = kernel.getEdgeDescriptors(shapeId);

  return {
    valid,
    volumeMm3,
    surfaceAreaMm2,
    centroidMm,
    bounds,
    faceCount: faces.length,
    edgeCount: edges.length,
  };
}

/** Compare two ShapeGeometryMetrics snapshots against a linear/relative tolerance (`<= 1e-6`). */
export function compareShapeGeometryMetrics(
  expected: ShapeGeometryMetrics,
  actual: ShapeGeometryMetrics,
  toleranceMm = 1e-6,
): StepGeometryComparison {
  const volumeRelError =
    Math.abs(actual.volumeMm3 - expected.volumeMm3) /
    Math.max(Math.abs(expected.volumeMm3), 1e-12);
  const surfaceAreaRelError =
    Math.abs(actual.surfaceAreaMm2 - expected.surfaceAreaMm2) /
    Math.max(Math.abs(expected.surfaceAreaMm2), 1e-12);

  const centroidErrorMm = Math.hypot(
    actual.centroidMm[0] - expected.centroidMm[0],
    actual.centroidMm[1] - expected.centroidMm[1],
    actual.centroidMm[2] - expected.centroidMm[2],
  );

  let boundsMaxErrorMm = 0;
  for (let axis = 0; axis < 3; axis += 1) {
    const minErr = Math.abs(actual.bounds.min[axis]! - expected.bounds.min[axis]!);
    const maxErr = Math.abs(actual.bounds.max[axis]! - expected.bounds.max[axis]!);
    if (minErr > boundsMaxErrorMm) boundsMaxErrorMm = minErr;
    if (maxErr > boundsMaxErrorMm) boundsMaxErrorMm = maxErr;
  }

  const passed =
    actual.valid &&
    volumeRelError <= toleranceMm &&
    surfaceAreaRelError <= toleranceMm &&
    centroidErrorMm <= toleranceMm &&
    boundsMaxErrorMm <= toleranceMm;

  return {
    passed,
    toleranceMm,
    volumeRelError,
    surfaceAreaRelError,
    centroidErrorMm,
    boundsMaxErrorMm,
  };
}

/**
 * Export a kernel shape as STEP AP242 (optionally with XCAF name/color) and automatically
 * inject & verify CAx-IF GVP v4.6 geometric validation properties (`X-02`).
 */
export function exportStepWithCaxIf(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options?: StepCaxIfExportOptions,
): StepCaxIfExportResult {
  const schema: StepSchema = options?.schema ?? 'AP242';
  const compensation =
    options?.compensation !== undefined
      ? resolveMaterialCompensationConfig(options.compensation)
      : undefined;

  let tempScaledId: ShapeId | null = null;
  let exportShapeId: ShapeId = shapeId;

  try {
    if (
      compensation !== undefined &&
      compensation.enabled &&
      !isIdentityCompensationScale(compensation.scale)
    ) {
      const center: Vec3 =
        compensation.anchor === 'centroid' ? kernel.getCenterOfMass(shapeId) : [0, 0, 0];
      const scaled = kernel.scaleShapeAnisotropic(shapeId, center, compensation.scale);
      tempScaledId = scaled.shapeId;
      exportShapeId = tempScaledId;
    }

    const metrics = measureShapeGeometry(kernel, exportShapeId);

    const baseStep =
      options?.bodyName !== undefined
        ? kernel.exportXcafStep(
            [
              {
                shapeId: exportShapeId,
                name: options.bodyName,
                ...(options.color !== undefined ? { color: options.color } : {}),
              },
            ],
            { schema },
          )
        : kernel.exportStep(exportShapeId, { schema });

    const inputProps = {
      volumeMm3: metrics.volumeMm3,
      surfaceAreaMm2: metrics.surfaceAreaMm2,
      centroidMm: metrics.centroidMm,
      ...(options?.bodyName !== undefined ? { productName: options.bodyName } : {}),
    };

    const injection = injectCaxIfValidationProperties(baseStep, inputProps);
    const extracted = extractCaxIfValidationProperties(injection.stepText);
    const firstRecord = extracted[0];
    if (firstRecord === undefined) {
      throw new Error('Injected CAx-IF GVP v4.6 properties could not be parsed back from STEP output');
    }
    const consistency = verifyCaxIfValidationConsistency(inputProps, firstRecord, 1e-6);

    return {
      stepText: injection.stepText,
      injection,
      consistency,
      metrics,
      ...(compensation !== undefined ? { compensation } : {}),
    };
  } finally {
    if (tempScaledId !== null) {
      kernel.releaseShape(tempScaledId);
    }
  }
}

/**
 * Execute a full STEP export -> import -> export -> import -> export idempotence check (`X-09`),
 * releasing all intermediate imported shapes in `finally` blocks so zero WASM handles leak (`P-13`).
 */
export function verifyStepRoundTripIdempotence(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options?: { readonly schema?: StepSchema | undefined; readonly toleranceMm?: number | undefined },
): StepIdempotenceReport {
  const schema: StepSchema = options?.schema ?? 'AP242';
  const toleranceMm = options?.toleranceMm ?? 1e-6;
  const originalMetrics = measureShapeGeometry(kernel, shapeId);

  const stepPass1 = kernel.exportStep(shapeId, { schema });
  let imported1: ShapeId | null = null;
  let imported2: ShapeId | null = null;

  try {
    imported1 = kernel.importStep(stepPass1);
    const metrics1 = measureShapeGeometry(kernel, imported1);
    const cmp1 = compareShapeGeometryMetrics(originalMetrics, metrics1, toleranceMm);

    const stepPass2 = kernel.exportStep(imported1, { schema });

    imported2 = kernel.importStep(stepPass2);
    const metrics2 = measureShapeGeometry(kernel, imported2);
    const cmp2 = compareShapeGeometryMetrics(originalMetrics, metrics2, toleranceMm);

    const stepPass3 = kernel.exportStep(imported2, { schema });

    const secondPassByteIdentical = stepPass2 === stepPass3;
    const maxVolumeRelError = Math.max(cmp1.volumeRelError, cmp2.volumeRelError);
    const maxAreaRelError = Math.max(cmp1.surfaceAreaRelError, cmp2.surfaceAreaRelError);
    const maxCentroidErrorMm = Math.max(cmp1.centroidErrorMm, cmp2.centroidErrorMm);
    const maxBoundsErrorMm = Math.max(cmp1.boundsMaxErrorMm, cmp2.boundsMaxErrorMm);

    const passed = cmp1.passed && cmp2.passed && secondPassByteIdentical;

    return {
      passed,
      schema,
      pass1StepBytes: stepPass1.length,
      pass2StepBytes: stepPass2.length,
      pass3StepBytes: stepPass3.length,
      secondPassByteIdentical,
      maxVolumeRelError,
      maxAreaRelError,
      maxCentroidErrorMm,
      maxBoundsErrorMm,
    };
  } finally {
    if (imported2 !== null) {
      kernel.releaseShape(imported2);
    }
    if (imported1 !== null) {
      kernel.releaseShape(imported1);
    }
  }
}

/**
 * Import a STEP document as an editable B-Rep solid body (`X-11`) and return its caller-owned
 * `ShapeId` together with exact geometry metrics. Releases the handle automatically if invalid.
 */
export function importEditableStepBody(
  kernel: BRepKernel,
  stepText: string,
): EditableStepImportResult {
  const shapeId = kernel.importStep(stepText);
  try {
    const metrics = measureShapeGeometry(kernel, shapeId);
    if (!metrics.valid) {
      throw new Error('Imported STEP body failed BRepCheck_Analyzer validity check');
    }
    return { shapeId, metrics };
  } catch (error) {
    kernel.releaseShape(shapeId);
    throw error;
  }
}
