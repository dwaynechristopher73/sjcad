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

/** Shop clicker press capacity descriptor (OWNER-INPUTS.md §2). */
export interface ClickerPressSpec {
  readonly name: string;
  readonly capacityTons: number;
}

/** Owner's shop clicker presses documented in OWNER-INPUTS.md §2 (20-ton + Herman Schwabe 40-ton). */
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
  /** Clicker press fleet to evaluate against when `tonnageFactorTonsPerInch` is supplied. */
  readonly presses?: readonly ClickerPressSpec[] | undefined;
}

export interface ClickerDiePressCheck {
  readonly pressName: string;
  readonly capacityTons: number;
  readonly fits: boolean;
  readonly marginTons: number;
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

/**
 * Validate and export a steel-rule Clicker-Die 1:1 DXF with strictly 0.00 mm kerf,
 * mandatory closed-contour verification (0 open endpoints), exact cutting-rule length
 * reporting (mm & in), and honest tonnage checking (OR-02, OR-11).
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

  let tonnageStatus: ClickerDieTonnageStatus = 'unknown_factor';
  let requiredTons: number | null = null;
  let tonnageFactorTonsPerInch: number | null = null;
  let pressChecks: ClickerDiePressCheck[] = [];

  if (options?.tonnageFactorTonsPerInch !== undefined) {
    tonnageFactorTonsPerInch = options.tonnageFactorTonsPerInch;
    requiredTons = totalRuleLengthIn * tonnageFactorTonsPerInch;
    pressChecks = presses.map((press) => {
      const marginTons = press.capacityTons - requiredTons!;
      return {
        pressName: press.name,
        capacityTons: press.capacityTons,
        fits: marginTons >= 0,
        marginTons,
      };
    });
    const anyFits = pressChecks.length === 0 ? true : pressChecks.some((p) => p.fits);
    tonnageStatus = anyFits ? 'within_capacity' : 'exceeds_capacity';
  }

  const report: ClickerDieReport = {
    kerfEnforcedMm: 0,
    closedContourCount: cuttingContours.length - openContourIds.length,
    openContourIds,
    totalRuleLengthMm,
    totalRuleLengthIn,
    perContourRuleLengths,
    dieBoundsMm,
    tonnageStatus,
    tonnageFactorTonsPerInch,
    requiredTons,
    pressChecks,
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
