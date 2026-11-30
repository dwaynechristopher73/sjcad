import { getPrecisionProfile } from '@sjcad/kernel';
import { exportToDxf, type DxfVersion } from './dxf-exporter.js';
import {
  computeContourLength,
  computeDocumentBounds,
  getCurveApproxToleranceMm,
  isContourClosed,
  type Contour2D,
  type Export2DDocument,
  type Export2DResult,
  type ExportDiagnostic,
  type Layer2D,
} from './export-2d-ir.js';
import type { Bounds2D } from './polygon-kernel.js';

const MM_PER_INCH = 25.4;
const LBF_PER_SHORT_TON = 2000;

/**
 * Exact canonical clicker press tonnage unit bridge (`ADR 022` §3.4 / `H8-T5`):
 * converts a die-maker tonnage factor in short tons per linear inch (`tons/in`)
 * into shear load per linear millimeter (`lbf/mm`) for 1:1 parity (`<= 1e-9 tons`)
 * with `validateLeatherStackDFM` (`DFM-L12`):
 *
 * `shearFactorLbfPerMm = (tonnageFactorTonsPerInch * 2000) / 25.4`
 */
export function tonnageFactorTonsPerInchToLbfPerMm(tonnageFactorTonsPerInch: number): number {
  if (!Number.isFinite(tonnageFactorTonsPerInch) || tonnageFactorTonsPerInch <= 0) {
    throw new RangeError(
      `tonnageFactorTonsPerInch must be a positive finite number, received ${String(tonnageFactorTonsPerInch)}.`,
    );
  }
  return (tonnageFactorTonsPerInch * LBF_PER_SHORT_TON) / MM_PER_INCH;
}

/** Shop clicker press capacity and optional bed-envelope descriptor (OWNER-INPUTS.md §2). */
export interface ClickerPressSpec {
  readonly name: string;
  readonly capacityTons: number;
  /** Optional usable press bed width in mm (omitted / `TODO-OWNER` on defaults; never fabricated). */
  readonly bedWidthMm?: number | undefined;
  /** Optional usable press bed height/depth in mm (omitted / `TODO-OWNER` on defaults; never fabricated). */
  readonly bedHeightMm?: number | undefined;
}

/**
 * Owner's shop clicker presses documented in OWNER-INPUTS.md §2 (20-ton + Herman Schwabe 40-ton).
 * Bed dimensions remain strictly omitted (`undefined`) per Zero-Fabrication until supplied by owner.
 */
export const DEFAULT_CLICKER_PRESSES: readonly ClickerPressSpec[] = Object.freeze([
  Object.freeze({ name: 'Shop 20-Ton Clicker Press', capacityTons: 20 }),
  Object.freeze({ name: 'Herman Schwabe 40-Ton Clicker Press', capacityTons: 40 }),
]);

/** Options for Clicker-Die zero-kerf DXF export & rule-length reporting (OR-02, OR-11). */
export interface ClickerDieOptions {
  /** Die-maker DXF version ('AC1009' R12 or 'AC1015' R2000+; default: 'AC1009'). */
  readonly dxfVersion?: DxfVersion | undefined;
  /**
   * Optional caller-requested kerf; clicker dies strictly enforce 0.00 mm kerf and emit
   * CLICKER_DIE_KERF_FORCED_ZERO if a non-zero value is passed.
   */
  readonly kerfWidthMm?: number | undefined;
  /** Closure tolerance in mm for verifying 0 open endpoints (defaults to profile loopWeldToleranceMm). */
  readonly closureToleranceMm?: number | undefined;
  /** Chord tolerance in mm when lowering splines for R12 die-maker DXF. */
  readonly chordToleranceMm?: number | undefined;
  /**
   * Die-maker tonnage factor in tons per linear inch of cutting rule (e.g. leather/material dependent).
   * When omitted, SJ Cad reports `tonnageStatus: 'unknown_factor'` and never fabricates a tonnage estimate.
   */
  readonly tonnageFactorTonsPerInch?: number | undefined;
  /** Clicker press fleet to evaluate against when `tonnageFactorTonsPerInch` or bed dimensions are supplied. */
  readonly presses?: readonly ClickerPressSpec[] | undefined;
}

export type ClickerDieBedStatus = 'unknown_bed' | 'fits_bed' | 'exceeds_bed';

export interface ClickerDiePressCheck {
  readonly pressName: string;
  readonly capacityTons: number;
  readonly fits: boolean;
  readonly marginTons: number;
  readonly bedStatus: ClickerDieBedStatus;
  readonly fitsBed: boolean | null;
  readonly requires90DegRotation: boolean | null;
}

export type ClickerDieTonnageStatus = 'unknown_factor' | 'within_capacity' | 'exceeds_capacity';

export interface ClickerDieContourRuleLength {
  readonly contourId: string;
  readonly lengthMm: number;
  readonly lengthIn: number;
}

/** Deterministic Clicker-Die engineering report (OR-02, OR-11). */
export interface ClickerDieReport {
  readonly kerfEnforcedMm: 0;
  readonly closedContourCount: number;
  readonly openContourIds: readonly string[];
  readonly totalRuleLengthMm: number;
  readonly totalRuleLengthIn: number;
  readonly perContourRuleLengths: readonly ClickerDieContourRuleLength[];
  readonly dieBoundsMm: Bounds2D;
  readonly bedStatus: ClickerDieBedStatus;
  readonly tonnageStatus: ClickerDieTonnageStatus;
  readonly tonnageFactorTonsPerInch: number | null;
  readonly requiredTons: number | null;
  readonly pressChecks: readonly ClickerDiePressCheck[];
}

export interface ClickerDieExportResult {
  readonly ok: boolean;
  readonly dxf: Export2DResult | null;
  readonly report: ClickerDieReport;
  readonly diagnostics: readonly ExportDiagnostic[];
}

/** Per-document validation summary inside a multi-die clicker batch report. */
export interface ClickerDieBatchItemReport {
  readonly documentName: string;
  readonly ok: boolean;
  readonly closedContourCount: number;
  readonly openContourIds: readonly string[];
  readonly totalRuleLengthMm: number;
  readonly totalRuleLengthIn: number;
  readonly dieBoundsMm: Bounds2D;
  readonly bedStatus: ClickerDieBedStatus;
  readonly diagnostics: readonly ExportDiagnostic[];
}

/** Options for multi-die batch press-tonnage & envelope validation (OR-02, OR-11). */
export interface ClickerDieBatchOptions {
  /** Closure tolerance override in mm (defaults per-document to precision profile loopWeldToleranceMm). */
  readonly closureToleranceMm?: number | undefined;
  /** Chord tolerance override in mm (defaults per-document to precision profile approximation tolerance). */
  readonly chordToleranceMm?: number | undefined;
  /**
   * Die-maker tonnage factor in tons per linear inch of cutting rule.
   * Omitting this strictly returns `tonnageStatus: 'unknown_factor'` and `pressChecks: []`.
   */
  readonly tonnageFactorTonsPerInch?: number | undefined;
  /** Press fleet to evaluate against (defaults to `DEFAULT_CLICKER_PRESSES`). */
  readonly presses?: readonly ClickerPressSpec[] | undefined;
}

/** Aggregated multi-die batch press-tonnage & bed-envelope validation report (OR-02, OR-11). */
export interface ClickerDieBatchReport {
  readonly ok: boolean;
  readonly documentCount: number;
  readonly closedContourCount: number;
  readonly openContourIds: readonly string[];
  readonly totalRuleLengthMm: number;
  readonly totalRuleLengthIn: number;
  readonly aggregateBoundsMm: Bounds2D;
  readonly bedStatus: ClickerDieBedStatus;
  readonly tonnageStatus: ClickerDieTonnageStatus;
  readonly tonnageFactorTonsPerInch: number | null;
  readonly requiredTons: number | null;
  readonly pressChecks: readonly ClickerDiePressCheck[];
  readonly items: readonly ClickerDieBatchItemReport[];
  readonly diagnostics: readonly ExportDiagnostic[];
}

interface PressBedEvaluation {
  readonly bedStatus: ClickerDieBedStatus;
  readonly fitsBed: boolean | null;
  readonly requires90DegRotation: boolean | null;
}

function validatePressSpecs(presses: readonly ClickerPressSpec[]): void {
  for (const press of presses) {
    if (!Number.isFinite(press.capacityTons) || press.capacityTons <= 0) {
      throw new RangeError(
        `ClickerPressSpec "${press.name}" capacityTons must be a positive finite number, received ${String(press.capacityTons)}.`,
      );
    }
    if (
      press.bedWidthMm !== undefined &&
      (!Number.isFinite(press.bedWidthMm) || press.bedWidthMm <= 0)
    ) {
      throw new RangeError(
        `ClickerPressSpec "${press.name}" bedWidthMm must be a positive finite number when provided, received ${String(press.bedWidthMm)}.`,
      );
    }
    if (
      press.bedHeightMm !== undefined &&
      (!Number.isFinite(press.bedHeightMm) || press.bedHeightMm <= 0)
    ) {
      throw new RangeError(
        `ClickerPressSpec "${press.name}" bedHeightMm must be a positive finite number when provided, received ${String(press.bedHeightMm)}.`,
      );
    }
  }
}

function evaluateDieAgainstPressBed(
  dieBoundsMm: Bounds2D,
  press: ClickerPressSpec,
): PressBedEvaluation {
  if (press.bedWidthMm === undefined || press.bedHeightMm === undefined) {
    return {
      bedStatus: 'unknown_bed',
      fitsBed: null,
      requires90DegRotation: null,
    };
  }
  const dieWidthMm = Math.max(0, dieBoundsMm.max[0] - dieBoundsMm.min[0]);
  const dieHeightMm = Math.max(0, dieBoundsMm.max[1] - dieBoundsMm.min[1]);
  const tol = 1e-9;

  const fits0 = dieWidthMm <= press.bedWidthMm + tol && dieHeightMm <= press.bedHeightMm + tol;
  if (fits0) {
    return {
      bedStatus: 'fits_bed',
      fitsBed: true,
      requires90DegRotation: false,
    };
  }

  const fits90 = dieHeightMm <= press.bedWidthMm + tol && dieWidthMm <= press.bedHeightMm + tol;
  if (fits90) {
    return {
      bedStatus: 'fits_bed',
      fitsBed: true,
      requires90DegRotation: true,
    };
  }

  return {
    bedStatus: 'exceeds_bed',
    fitsBed: false,
    requires90DegRotation: null,
  };
}

function summarizeFleetBedStatus(
  dieBoundsMm: Bounds2D,
  presses: readonly ClickerPressSpec[],
): ClickerDieBedStatus {
  let hasKnownBed = false;
  let anyFits = false;

  for (const press of presses) {
    const evalResult = evaluateDieAgainstPressBed(dieBoundsMm, press);
    if (evalResult.bedStatus !== 'unknown_bed') {
      hasKnownBed = true;
      if (evalResult.bedStatus === 'fits_bed') {
        anyFits = true;
      }
    }
  }

  if (!hasKnownBed) {
    return 'unknown_bed';
  }
  return anyFits ? 'fits_bed' : 'exceeds_bed';
}

function evaluateTonnageAndPresses(
  totalRuleLengthIn: number,
  dieBoundsMm: Bounds2D,
  presses: readonly ClickerPressSpec[],
  tonnageFactorTonsPerInch: number | undefined,
): {
  readonly bedStatus: ClickerDieBedStatus;
  readonly tonnageStatus: ClickerDieTonnageStatus;
  readonly tonnageFactorTonsPerInch: number | null;
  readonly requiredTons: number | null;
  readonly pressChecks: readonly ClickerDiePressCheck[];
} {
  const bedStatus = summarizeFleetBedStatus(dieBoundsMm, presses);

  if (tonnageFactorTonsPerInch === undefined) {
    return {
      bedStatus,
      tonnageStatus: 'unknown_factor',
      tonnageFactorTonsPerInch: null,
      requiredTons: null,
      pressChecks: [],
    };
  }

  const requiredTons = totalRuleLengthIn * tonnageFactorTonsPerInch;
  const pressChecks: ClickerDiePressCheck[] = presses.map((press) => {
    const marginTons = press.capacityTons - requiredTons;
    const bedEval = evaluateDieAgainstPressBed(dieBoundsMm, press);
    return {
      pressName: press.name,
      capacityTons: press.capacityTons,
      fits: marginTons >= 0,
      marginTons,
      bedStatus: bedEval.bedStatus,
      fitsBed: bedEval.fitsBed,
      requires90DegRotation: bedEval.requires90DegRotation,
    };
  });

  const anyFits = pressChecks.length === 0 ? true : pressChecks.some((p) => p.fits);
  return {
    bedStatus,
    tonnageStatus: anyFits ? 'within_capacity' : 'exceeds_capacity',
    tonnageFactorTonsPerInch,
    requiredTons,
    pressChecks,
  };
}

/**
 * Validate and export a steel-rule Clicker-Die 1:1 DXF with strictly 0.00 mm kerf,
 * mandatory closed-contour verification (0 open endpoints), exact cutting-rule length
 * reporting (mm & in), and honest tonnage/bed-envelope checking (OR-02, OR-11).
 */
export function exportClickerDie(
  inputDoc: Export2DDocument,
  options?: ClickerDieOptions,
): ClickerDieExportResult {
  const version: DxfVersion = options?.dxfVersion ?? 'AC1009';
  const profile = getPrecisionProfile(inputDoc.precisionProfile);
  const closureTolMm = options?.closureToleranceMm ?? profile.loopWeldToleranceMm;
  const chordTolMm = options?.chordToleranceMm ?? getCurveApproxToleranceMm(inputDoc.precisionProfile);
  const presses = options?.presses ?? DEFAULT_CLICKER_PRESSES;

  validatePressSpecs(presses);

  const diagnostics: ExportDiagnostic[] = [];

  if (options?.kerfWidthMm !== undefined && options.kerfWidthMm !== 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'CLICKER_DIE_KERF_FORCED_ZERO',
      message: `Clicker-Die export enforces 0.00 mm kerf; ignored requested kerfWidthMm=${String(options.kerfWidthMm)}.`,
    });
  }

  if (
    options?.tonnageFactorTonsPerInch !== undefined &&
    (!Number.isFinite(options.tonnageFactorTonsPerInch) || options.tonnageFactorTonsPerInch <= 0)
  ) {
    throw new RangeError(
      `tonnageFactorTonsPerInch must be a positive finite number when provided, received ${String(options.tonnageFactorTonsPerInch)}`,
    );
  }

  // Extract cutting layers ('cut' and 'knife') for steel-rule die fabrication
  const cuttingLayers: Layer2D[] = inputDoc.layers.filter(
    (layer) => layer.operation === 'cut' || layer.operation === 'knife',
  );
  const cuttingContours: Contour2D[] = cuttingLayers.flatMap((layer) => layer.contours);

  const openContourIds: string[] = [];
  const perContourRuleLengths: ClickerDieContourRuleLength[] = [];
  let totalRuleLengthMm = 0;

  if (cuttingContours.length === 0) {
    diagnostics.push({
      severity: 'error',
      code: 'OPEN_CUT_CONTOUR',
      message: 'Clicker-Die export requires at least one closed cutting contour on a cut or knife layer.',
    });
  }

  for (const contour of cuttingContours) {
    const lengthMm = computeContourLength(contour, chordTolMm);
    perContourRuleLengths.push({
      contourId: contour.id,
      lengthMm,
      lengthIn: lengthMm / MM_PER_INCH,
    });
    totalRuleLengthMm += lengthMm;

    if (!isContourClosed(contour, closureTolMm)) {
      openContourIds.push(contour.id);
      diagnostics.push({
        severity: 'error',
        code: 'OPEN_CUT_CONTOUR',
        contourId: contour.id,
        message: `Clicker-Die contour "${contour.id}" is open (endpoint gap exceeds ${String(closureTolMm)} mm or closed=false). Steel-rule dies require 100% closed contours.`,
      });
    }
  }

  const totalRuleLengthIn = totalRuleLengthMm / MM_PER_INCH;
  const dieBoundsMm = computeDocumentBounds(cuttingLayers, chordTolMm);

  const pressEval = evaluateTonnageAndPresses(
    totalRuleLengthIn,
    dieBoundsMm,
    presses,
    options?.tonnageFactorTonsPerInch,
  );

  const report: ClickerDieReport = {
    kerfEnforcedMm: 0,
    closedContourCount: cuttingContours.length - openContourIds.length,
    openContourIds,
    totalRuleLengthMm,
    totalRuleLengthIn,
    perContourRuleLengths,
    dieBoundsMm,
    bedStatus: pressEval.bedStatus,
    tonnageStatus: pressEval.tonnageStatus,
    tonnageFactorTonsPerInch: pressEval.tonnageFactorTonsPerInch,
    requiredTons: pressEval.requiredTons,
    pressChecks: pressEval.pressChecks,
  };

  if (cuttingContours.length === 0 || openContourIds.length > 0) {
    return {
      ok: false,
      dxf: null,
      report,
      diagnostics,
    };
  }

  const dieDoc: Export2DDocument = {
    name: inputDoc.name,
    precisionProfile: inputDoc.precisionProfile,
    units: 'mm',
    bounds: dieBoundsMm,
    layers: cuttingLayers,
    sourceFeatureIds: inputDoc.sourceFeatureIds,
  };

  const dxf = exportToDxf(dieDoc, {
    version,
    splineMode: version === 'AC1009' ? 'biarc' : 'native',
    chordToleranceMm: chordTolMm,
    preferLwPolyline: version === 'AC1015',
    orderInnerBeforeOuter: true,
    includeConstruction: false,
    outputUnits: 'mm',
  });

  diagnostics.push(...dxf.diagnostics);

  return {
    ok: true,
    dxf,
    report,
    diagnostics,
  };
}

/**
 * Validate a multi-die batch of `Export2DDocument`s, aggregating cutting-rule lengths (`mm`/`in`),
 * bounding envelopes, open-contour diagnostics, optional press bed envelope checks (`0°` / `90°`),
 * and honest press-tonnage checks against `DEFAULT_CLICKER_PRESSES` (20-ton + Herman Schwabe 40-ton)
 * or caller-provided presses (OR-02, OR-11).
 */
export function validateClickerDieBatch(
  documents: readonly Export2DDocument[],
  options?: ClickerDieBatchOptions,
): ClickerDieBatchReport {
  const presses = options?.presses ?? DEFAULT_CLICKER_PRESSES;
  validatePressSpecs(presses);

  if (
    options?.tonnageFactorTonsPerInch !== undefined &&
    (!Number.isFinite(options.tonnageFactorTonsPerInch) || options.tonnageFactorTonsPerInch <= 0)
  ) {
    throw new RangeError(
      `tonnageFactorTonsPerInch must be a positive finite number when provided, received ${String(options.tonnageFactorTonsPerInch)}`,
    );
  }

  const items: ClickerDieBatchItemReport[] = [];
  const allOpenContourIds: string[] = [];
  const allDiagnostics: ExportDiagnostic[] = [];

  let totalClosedContours = 0;
  let totalRuleLengthMm = 0;
  let aggMinX = Number.POSITIVE_INFINITY;
  let aggMinY = Number.POSITIVE_INFINITY;
  let aggMaxX = Number.NEGATIVE_INFINITY;
  let aggMaxY = Number.NEGATIVE_INFINITY;
  let hasAnyBounds = false;

  if (documents.length === 0) {
    allDiagnostics.push({
      severity: 'error',
      code: 'OPEN_CUT_CONTOUR',
      message: 'Clicker-Die batch validation requires at least one document with closed cutting contours.',
    });
  }

  for (const doc of documents) {
    const profile = getPrecisionProfile(doc.precisionProfile);
    const closureTolMm = options?.closureToleranceMm ?? profile.loopWeldToleranceMm;
    const chordTolMm = options?.chordToleranceMm ?? getCurveApproxToleranceMm(doc.precisionProfile);

    const cuttingLayers: Layer2D[] = doc.layers.filter(
      (layer) => layer.operation === 'cut' || layer.operation === 'knife',
    );
    const cuttingContours: Contour2D[] = cuttingLayers.flatMap((layer) => layer.contours);

    const docDiagnostics: ExportDiagnostic[] = [];
    const docOpenIds: string[] = [];
    let docRuleLengthMm = 0;

    if (cuttingContours.length === 0) {
      docDiagnostics.push({
        severity: 'error',
        code: 'OPEN_CUT_CONTOUR',
        message: `Clicker-Die batch document "${doc.name}" has no cutting contours on a cut or knife layer.`,
      });
    }

    for (const contour of cuttingContours) {
      docRuleLengthMm += computeContourLength(contour, chordTolMm);
      if (!isContourClosed(contour, closureTolMm)) {
        docOpenIds.push(contour.id);
        allOpenContourIds.push(contour.id);
        docDiagnostics.push({
          severity: 'error',
          code: 'OPEN_CUT_CONTOUR',
          contourId: contour.id,
          message: `Clicker-Die batch contour "${contour.id}" in "${doc.name}" is open (endpoint gap exceeds ${String(closureTolMm)} mm or closed=false).`,
        });
      }
    }

    const docBounds = computeDocumentBounds(cuttingLayers, chordTolMm);
    const docBedStatus = summarizeFleetBedStatus(docBounds, presses);
    const docClosedCount = cuttingContours.length - docOpenIds.length;
    const docOk = cuttingContours.length > 0 && docOpenIds.length === 0;

    if (cuttingContours.length > 0) {
      if (docBounds.min[0] < aggMinX) aggMinX = docBounds.min[0];
      if (docBounds.min[1] < aggMinY) aggMinY = docBounds.min[1];
      if (docBounds.max[0] > aggMaxX) aggMaxX = docBounds.max[0];
      if (docBounds.max[1] > aggMaxY) aggMaxY = docBounds.max[1];
      hasAnyBounds = true;
    }

    totalClosedContours += docClosedCount;
    totalRuleLengthMm += docRuleLengthMm;
    allDiagnostics.push(...docDiagnostics);

    items.push({
      documentName: doc.name,
      ok: docOk,
      closedContourCount: docClosedCount,
      openContourIds: docOpenIds,
      totalRuleLengthMm: docRuleLengthMm,
      totalRuleLengthIn: docRuleLengthMm / MM_PER_INCH,
      dieBoundsMm: docBounds,
      bedStatus: docBedStatus,
      diagnostics: docDiagnostics,
    });
  }

  const totalRuleLengthIn = totalRuleLengthMm / MM_PER_INCH;
  const aggregateBoundsMm: Bounds2D = hasAnyBounds
    ? { min: [aggMinX, aggMinY], max: [aggMaxX, aggMaxY] }
    : { min: [0, 0], max: [0, 0] };

  const pressEval = evaluateTonnageAndPresses(
    totalRuleLengthIn,
    aggregateBoundsMm,
    presses,
    options?.tonnageFactorTonsPerInch,
  );

  const ok = documents.length > 0 && items.every((item) => item.ok);

  return {
    ok,
    documentCount: documents.length,
    closedContourCount: totalClosedContours,
    openContourIds: allOpenContourIds,
    totalRuleLengthMm,
    totalRuleLengthIn,
    aggregateBoundsMm,
    bedStatus: pressEval.bedStatus,
    tonnageStatus: pressEval.tonnageStatus,
    tonnageFactorTonsPerInch: pressEval.tonnageFactorTonsPerInch,
    requiredTons: pressEval.requiredTons,
    pressChecks: pressEval.pressChecks,
    items,
    diagnostics: allDiagnostics,
  };
}
