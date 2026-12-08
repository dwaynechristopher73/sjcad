import type {
  BRepKernel,
  PrecisionProfileId,
  RawFaceDescriptor,
  ShapeId,
  Vec3,
  XcafColor3,
  XcafImportedDatum,
  XcafImportedGeomTolerance,
} from '@sjcad/kernel';
import {
  extractCaxIfValidationProperties,
  injectCaxIfValidationProperties,
  verifyCaxIfValidationConsistency,
  type CaxIfConsistencyReport,
  type CaxIfInjectionResult,
} from './cax-if-postprocessor.js';
import {
  auditStepSyntax,
  compareShapeGeometryMetrics,
  measureShapeGeometry,
  type ShapeGeometryMetrics,
  type StepGeometryComparison,
  type StepSyntaxAuditResult,
} from './step-roundtrip.js';
import {
  auditStepAp242SemanticPmiText,
  compareStepAp242PmiRoundTrip,
  normalizeStepAp242PmiPayload,
  STEP_AP242_DEFAULT_PMI_TOL_ERROR_MM,
  type StepAp242PmiPayload,
  type StepAp242PmiRoundTripDiff,
  type StepAp242PmiSyntaxAudit,
  type StepPmiDatumSpec,
  type StepPmiFrameSpec,
} from './step-ap242-pmi.js';

/** Options for exporting a B-Rep solid to STEP AP242 with embedded ISO 10303-242 Semantic PMI (`X-04`). */
export interface StepAp242PmiExportOptions {
  readonly partName?: string | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  readonly color?: XcafColor3 | undefined;
  /** Explicit semantic PMI payload; if omitted, deterministic [A][-Z]/[B][-Y]/[C][-X] & bore PMI is auto-proposed. */
  readonly pmi?: StepAp242PmiPayload | undefined;
  /** Inject & verify `X-02` CAx-IF GVP v4.6 geometric validation properties (default `true`). */
  readonly includeCaxIf?: boolean | undefined;
  /** Run immediate STEP re-import round-trip verification after export (default `false`). */
  readonly verifyRoundTrip?: boolean | undefined;
  /** Maximum permitted tolerance value error in mm during round-trip check (default `1e-6`). */
  readonly maxTolValueErrorMm?: number | undefined;
}

/** Result of full round-trip verification for a STEP AP242 + Semantic PMI file (`X-04`). */
export interface StepAp242PmiRoundTripReport {
  readonly passed: boolean;
  readonly syntaxAudit: StepSyntaxAuditResult;
  readonly pmiAudit: StepAp242PmiSyntaxAudit;
  readonly pmiDiff: StepAp242PmiRoundTripDiff;
  readonly importedDatums: readonly XcafImportedDatum[];
  readonly importedTolerances: readonly XcafImportedGeomTolerance[];
  readonly geometryComparison?: StepGeometryComparison | undefined;
  readonly caxIfConsistency?: CaxIfConsistencyReport | undefined;
}

/** Result of exporting a B-Rep solid to STEP AP242 with semantic PMI and optional CAx-IF GVP (`X-04`). */
export interface StepAp242PmiExportResult {
  readonly stepText: string;
  readonly payload: StepAp242PmiPayload;
  readonly syntaxAudit: StepSyntaxAuditResult;
  readonly pmiAudit: StepAp242PmiSyntaxAudit;
  readonly metrics: ShapeGeometryMetrics;
  readonly caxIfInjection?: CaxIfInjectionResult | undefined;
  readonly caxIfConsistency?: CaxIfConsistencyReport | undefined;
  readonly roundTrip?: StepAp242PmiRoundTripReport | undefined;
}

function findPlanarFaceByNormal(
  faces: readonly RawFaceDescriptor[],
  targetNormal: Vec3,
): RawFaceDescriptor | undefined {
  let best: RawFaceDescriptor | undefined;
  for (const face of faces) {
    if (face.surfaceKind !== 'plane') {
      continue;
    }
    const dot =
      face.normal[0] * targetNormal[0] +
      face.normal[1] * targetNormal[1] +
      face.normal[2] * targetNormal[2];
    if (dot < 0.999) {
      continue;
    }
    if (
      best === undefined ||
      face.area > best.area + 1e-9 ||
      (Math.abs(face.area - best.area) <= 1e-9 && face.faceIndex < best.faceIndex)
    ) {
      best = face;
    }
  }
  return best;
}

function findCylindricalBoreFace(faces: readonly RawFaceDescriptor[]): RawFaceDescriptor | undefined {
  let best: RawFaceDescriptor | undefined;
  for (const face of faces) {
    if (face.surfaceKind !== 'cylinder') {
      continue;
    }
    if (
      best === undefined ||
      face.area < best.area - 1e-9 ||
      (Math.abs(face.area - best.area) <= 1e-9 && face.faceIndex < best.faceIndex)
    ) {
      best = face;
    }
  }
  return best;
}

function getDefaultProfileTolerances(profile: PrecisionProfileId): {
  readonly flatnessMm: number;
  readonly perpendicularityMm: number;
  readonly positionMm: number;
} {
  if (profile === 'horology') {
    return { flatnessMm: 0.001, perpendicularityMm: 0.002, positionMm: 0.005 };
  }
  if (profile === 'leather') {
    return { flatnessMm: 0.05, perpendicularityMm: 0.1, positionMm: 0.15 };
  }
  return { flatnessMm: 0.01, perpendicularityMm: 0.025, positionMm: 0.05 };
}

/**
 * Deterministically propose 3D planar datums `[A]` (`-Z`), `[B]` (`-Y`), `[C]` (`-X`) and
 * cylindrical bore/top-face tolerances directly from B-Rep face descriptors (read-only, `P-13 = 0`).
 */
export function proposeDefaultStepAp242Pmi(
  kernel: BRepKernel,
  shapeId: ShapeId,
  partName: string,
  precisionProfile: PrecisionProfileId = 'machining',
): StepAp242PmiPayload {
  const faces = kernel.getFaceDescriptors(shapeId);
  const faceA = findPlanarFaceByNormal(faces, [0, 0, -1]);
  const faceB = findPlanarFaceByNormal(faces, [0, -1, 0]);
  const faceC = findPlanarFaceByNormal(faces, [-1, 0, 0]);
  const faceRight = findPlanarFaceByNormal(faces, [1, 0, 0]);
  const faceTop = findPlanarFaceByNormal(faces, [0, 0, 1]);
  const faceBore = findCylindricalBoreFace(faces);

  const tols = getDefaultProfileTolerances(precisionProfile);
  const datums: StepPmiDatumSpec[] = [];
  const frames: StepPmiFrameSpec[] = [];

  if (faceA !== undefined) {
    datums.push({
      label: 'A',
      description: 'Primary bottom planar datum (-Z)',
      identification: 'A',
      faceIndex: faceA.faceIndex,
    });
    frames.push({
      id: 'FCF_FLAT_A',
      characteristic: 'flatness',
      toleranceMm: tols.flatnessMm,
      diameterZone: false,
      modifier: 'RFS',
      faceIndex: faceA.faceIndex,
    });
  } else {
    datums.push({
      label: 'A',
      description: 'Primary part datum',
      identification: 'A',
    });
    frames.push({
      id: 'FCF_FLAT_A',
      characteristic: 'flatness',
      toleranceMm: tols.flatnessMm,
      diameterZone: false,
      modifier: 'RFS',
    });
  }

  if (faceB !== undefined) {
    datums.push({
      label: 'B',
      description: 'Secondary front planar datum (-Y)',
      identification: 'B',
      faceIndex: faceB.faceIndex,
    });
    frames.push({
      id: 'FCF_PERP_B',
      characteristic: 'perpendicularity',
      toleranceMm: tols.perpendicularityMm,
      diameterZone: false,
      modifier: 'RFS',
      datums: [{ label: 'A', modifier: 'RFS' }],
      faceIndex: faceB.faceIndex,
    });
  }

  const includeDatumC = faceC !== undefined && (faceBore !== undefined || faceRight !== undefined);
  if (includeDatumC) {
    datums.push({
      label: 'C',
      description: 'Tertiary left planar datum (-X)',
      identification: 'C',
      faceIndex: faceC.faceIndex,
    });
    const cRefs =
      faceB !== undefined
        ? [
            { label: 'A', modifier: 'RFS' as const },
            { label: 'B', modifier: 'RFS' as const },
          ]
        : [{ label: 'A', modifier: 'RFS' as const }];
    frames.push({
      id: 'FCF_PERP_C',
      characteristic: 'perpendicularity',
      toleranceMm: tols.perpendicularityMm,
      diameterZone: false,
      modifier: 'RFS',
      datums: cRefs,
      faceIndex: faceC.faceIndex,
    });
  }

  if (faceBore !== undefined) {
    const datumRefs = datums.map((d) => ({
      label: d.label,
      modifier: 'RFS' as const,
    }));
    frames.push({
      id: 'FCF_POS_BORE',
      characteristic: 'position',
      toleranceMm: tols.positionMm,
      diameterZone: true,
      modifier: 'MMC',
      datums: datumRefs,
      faceIndex: faceBore.faceIndex,
    });
  } else {
    if (faceTop !== undefined) {
      frames.push({
        id: 'FCF_PAR_TOP',
        characteristic: 'parallelism',
        toleranceMm: tols.perpendicularityMm,
        diameterZone: false,
        modifier: 'RFS',
        datums: [{ label: 'A', modifier: 'RFS' }],
        faceIndex: faceTop.faceIndex,
      });
    }
    if (includeDatumC && faceRight !== undefined) {
      frames.push({
        id: 'FCF_PAR_RIGHT',
        characteristic: 'parallelism',
        toleranceMm: tols.perpendicularityMm,
        diameterZone: false,
        modifier: 'RFS',
        datums: [{ label: 'C', modifier: 'RFS' }],
        faceIndex: faceRight.faceIndex,
      });
    }
  }

  return {
    partName,
    precisionProfile,
    datums,
    frames,
  };
}

/**
 * Export a B-Rep solid as canonical ISO 10303-242 STEP with embedded XCAF semantic PMI (`X-04`),
 * optional `X-02` CAx-IF GVP v4.6 geometric validation properties, and independent syntax/PMI audit.
 * Guarantees `P-13 = 0` handle leaks across valid and error paths.
 */
export function exportStepAp242WithSemanticPmi(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options?: StepAp242PmiExportOptions,
): StepAp242PmiExportResult {
  const precisionProfile: PrecisionProfileId = options?.precisionProfile ?? 'machining';
  const partName = (options?.partName ?? options?.pmi?.partName ?? 'SJCadPart').trim();
  const payload: StepAp242PmiPayload =
    options?.pmi ?? proposeDefaultStepAp242Pmi(kernel, shapeId, partName, precisionProfile);
  const bundle = normalizeStepAp242PmiPayload(payload);
  const metrics = measureShapeGeometry(kernel, shapeId);

  const baseStep = kernel.exportXcafStep(
    [
      {
        shapeId,
        name: bundle.partName,
        ...(options?.color !== undefined ? { color: options.color } : {}),
        datums: bundle.datums,
        geomTolerances: bundle.geomTolerances,
      },
    ],
    { schema: 'AP242' },
  );

  let stepText = baseStep;
  let caxIfInjection: CaxIfInjectionResult | undefined;
  let caxIfConsistency: CaxIfConsistencyReport | undefined;

  if (options?.includeCaxIf !== false) {
    const gvpInput = {
      volumeMm3: metrics.volumeMm3,
      surfaceAreaMm2: metrics.surfaceAreaMm2,
      centroidMm: metrics.centroidMm,
      productName: bundle.partName,
    };
    caxIfInjection = injectCaxIfValidationProperties(baseStep, gvpInput);
    stepText = caxIfInjection.stepText;
    const extracted = extractCaxIfValidationProperties(stepText);
    const firstRecord = extracted[0];
    if (firstRecord === undefined) {
      throw new Error('Injected CAx-IF GVP v4.6 properties could not be parsed back from STEP AP242 output');
    }
    caxIfConsistency = verifyCaxIfValidationConsistency(gvpInput, firstRecord, 1e-6);
  }

  const syntaxAudit = auditStepSyntax(stepText, 'AP242');
  const pmiAudit = auditStepAp242SemanticPmiText(stepText, payload);

  const roundTrip =
    options?.verifyRoundTrip === true
      ? verifyStepAp242SemanticPmiRoundTrip(kernel, stepText, payload, {
          expectedMetrics: metrics,
          maxTolValueErrorMm: options.maxTolValueErrorMm,
        })
      : undefined;

  return {
    stepText,
    payload,
    syntaxAudit,
    pmiAudit,
    metrics,
    ...(caxIfInjection !== undefined ? { caxIfInjection } : {}),
    ...(caxIfConsistency !== undefined ? { caxIfConsistency } : {}),
    ...(roundTrip !== undefined ? { roundTrip } : {}),
  };
}

/**
 * Re-import a STEP AP242 + Semantic PMI file through OCCT `importXcafStep`, audit syntax &
 * Part 21 PMI tokens, verify semantic PMI round-trip (`<= maxTolValueErrorMm`), optionally
 * compare B-Rep geometry and CAx-IF GVP (`<= 1e-6`), and release every imported `ShapeId` in
 * `finally` (`P-13 = 0`).
 */
export function verifyStepAp242SemanticPmiRoundTrip(
  kernel: BRepKernel,
  stepText: string,
  expectedPayload: StepAp242PmiPayload,
  options?: {
    readonly expectedMetrics?: ShapeGeometryMetrics | undefined;
    readonly maxTolValueErrorMm?: number | undefined;
    readonly geometryToleranceMm?: number | undefined;
  },
): StepAp242PmiRoundTripReport {
  const maxTolValueErrorMm = options?.maxTolValueErrorMm ?? STEP_AP242_DEFAULT_PMI_TOL_ERROR_MM;
  const geometryToleranceMm = options?.geometryToleranceMm ?? 1e-6;

  const syntaxAudit = auditStepSyntax(stepText, 'AP242');
  const pmiAudit = auditStepAp242SemanticPmiText(stepText, expectedPayload);

  const imported = kernel.importXcafStep(stepText);
  try {
    const importedDatums = imported.datums ?? [];
    const importedTolerances = imported.geomTolerances ?? [];
    const pmiDiff = compareStepAp242PmiRoundTrip(
      expectedPayload,
      importedDatums,
      importedTolerances,
      maxTolValueErrorMm,
    );

    let geometryComparison: StepGeometryComparison | undefined;
    if (options?.expectedMetrics !== undefined && imported.shapeIds.length > 0) {
      const importedMetrics = measureShapeGeometry(kernel, imported.shapeIds[0]!);
      geometryComparison = compareShapeGeometryMetrics(
        options.expectedMetrics,
        importedMetrics,
        geometryToleranceMm,
      );
    }

    let caxIfConsistency: CaxIfConsistencyReport | undefined;
    if (pmiAudit.hasCaxIfValidationProperties && options?.expectedMetrics !== undefined) {
      const extracted = extractCaxIfValidationProperties(stepText);
      const firstRecord = extracted[0];
      if (firstRecord !== undefined) {
        caxIfConsistency = verifyCaxIfValidationConsistency(
          {
            volumeMm3: options.expectedMetrics.volumeMm3,
            surfaceAreaMm2: options.expectedMetrics.surfaceAreaMm2,
            centroidMm: options.expectedMetrics.centroidMm,
          },
          firstRecord,
          geometryToleranceMm,
        );
      }
    }

    const passed =
      syntaxAudit.valid &&
      pmiAudit.valid &&
      pmiDiff.passed &&
      (geometryComparison?.passed ?? true) &&
      (caxIfConsistency?.passed ?? true);

    return {
      passed,
      syntaxAudit,
      pmiAudit,
      pmiDiff,
      importedDatums,
      importedTolerances,
      ...(geometryComparison !== undefined ? { geometryComparison } : {}),
      ...(caxIfConsistency !== undefined ? { caxIfConsistency } : {}),
    };
  } finally {
    for (const shapeId of imported.shapeIds) {
      kernel.releaseShape(shapeId);
    }
  }
}
