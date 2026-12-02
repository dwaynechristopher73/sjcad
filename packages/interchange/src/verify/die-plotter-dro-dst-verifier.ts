/**
 * Class 4 Offline Virtual Machine Verifiers — Clicker Die (`VM-DIE-01`),
 * Drag-Knife / Pen Plotter (`VM-PLT-01`), Bridgeport Series I Manual DRO (`VM-DRO-01`),
 * and Tajima `.DST` Machine Stitching (`VM-DST-01`) (`OR-15`, `ADR 025` §3, `R16` §3.3, `A9` §4.4, `H9-T2`).
 *
 * Pure headless TypeScript — independently re-parses raw emitted DXF, HPGL, DRO text, and `.dst` bytes.
 */

import type { PrecisionProfileId, Vec2 } from '@sjcad/kernel';
import { tonnageFactorTonsPerInchToLbfPerMm } from '../2d/clicker-die.js';
import {
  discretizeContour,
  getCurveApproxToleranceMm,
  type Contour2D,
} from '../2d/export-2d-ir.js';
import { DEFAULT_HPGL_UNITS_PER_MM, parseHpgl } from '../2d/hpgl-exporter.js';
import { simulateDragKnifeTip } from '../2d/knife-kinematics.js';
import { parseTajimaDst } from '../2d/tajima-dst-exporter.js';
import {
  BRIDGEPORT_SERIES_I_TRAVEL_MM,
  findForbiddenCncCodeTokens,
  renderSetupSheetMarkdown,
  type DroHoleInput,
  type ManufacturingSetupSheet,
} from '../3d/setup-sheet.js';
import { sha256Hex } from './certificate.js';
import { parseDxfCutGeometry } from './laser-2d-verifier.js';
import {
  computeOverallStatus,
  type OfflineAccuracyCheck,
  type OfflineAccuracyReportV1,
  type OfflineDimensionComparison,
  type ShopCalibrationOverlayInput,
  type VirtualMachinePresetV1,
} from './offline-verifier-types.js';
import {
  mergeCalibrationIntoPreset,
  requireVirtualMachinePreset,
} from './virtual-machine-catalog.js';

const DIE_DIM_TOL_MM = 1e-3;
const DIE_MIN_BEND_RADIUS_MM = 1.5;
const PLOTTER_TIP_TOL_MM = 0.03;
const PLOTTER_SWIVEL_TOL_MM = 0.015;
const DRO_HOLE_TOL_MM = 1e-4;
const DST_DRIFT_TOL_MM = 0.1;

function pointToSegDist2D(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (l2 <= 1e-18) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

// ============================================================================
// 1. VM-DIE-01: Steel-Rule Clicker Die Verifier (20T / 40T Herman Schwabe)
// ============================================================================

export interface VerifyClickerDieInput {
  readonly dxfText: string;
  readonly nominalBoundsMm: {
    readonly widthMm: number;
    readonly heightMm: number;
  };
  /** Optional die-maker shear factor in short tons per linear inch of rule. */
  readonly tonnageFactorTonsPerInch?: number | undefined;
  readonly machineProfileId?: string | undefined;
  readonly machinePreset?: VirtualMachinePresetV1 | undefined;
  readonly calibration?: ShopCalibrationOverlayInput | null | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
}

export interface ClickerDieVerificationResult {
  readonly report: OfflineAccuracyReportV1;
  readonly totalRuleLengthMm: number;
  readonly totalRuleLengthIn: number;
  readonly requiredTons: number | null;
  readonly minBendRadiusMm: number | null;
}

/**
 * Independently re-parse clicker-die DXF enforcing `0.000 mm` kerf, `0` open contours,
 * minimum steel-rule bend radius (`WARN` `< 1.5 mm`), and exact press tonnage via
 * `tonnageFactorTonsPerInchToLbfPerMm()` (`<= 1e-9 tons` parity vs `20T`/`40T` presses).
 */
export function verifyClickerDieArtifact(
  input: VerifyClickerDieInput,
): ClickerDieVerificationResult {
  const basePreset =
    input.machinePreset ?? requireVirtualMachinePreset(input.machineProfileId ?? 'herman-schwabe-40t');
  const preset = mergeCalibrationIntoPreset(basePreset, input.calibration);
  const precisionProfile: PrecisionProfileId = input.precisionProfile ?? 'leather';
  const artifactSha256 = sha256Hex(input.dxfText);

  const parsed = parseDxfCutGeometry(input.dxfText);
  const cutLoops = parsed.loops.filter((l) => l.operation === 'cut');
  const openCount = cutLoops.filter((l) => !l.closed).length;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const loop of cutLoops) {
    for (const [x, y] of loop.points) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const recW = Number.isFinite(minX) ? maxX - minX : 0;
  const recH = Number.isFinite(minY) ? maxY - minY : 0;
  const errX = Math.abs(recW - input.nominalBoundsMm.widthMm);
  const errY = Math.abs(recH - input.nominalBoundsMm.heightMm);
  const maxDimErr = Math.max(errX, errY);

  const totalRuleLengthMm = parsed.totalCutLengthMm;
  const totalRuleLengthIn = totalRuleLengthMm / 25.4;
  let requiredTons: number | null = null;
  if (input.tonnageFactorTonsPerInch !== undefined) {
    const lbfPerMm = tonnageFactorTonsPerInchToLbfPerMm(input.tonnageFactorTonsPerInch);
    requiredTons = (totalRuleLengthMm * lbfPerMm) / 2000;
  }

  const capacityTons = preset.pressCapacityTons ?? 40;
  const tonnageExceeded = requiredTons !== null && requiredTons > capacityTons + 1e-9;

  const bedX = preset.envelopeMm[0];
  const bedY = preset.envelopeMm[1];
  const bedKnown = bedX > 0 && bedY > 0;
  const fitsBed =
    !bedKnown ||
    (recW <= bedX + 1e-6 && recH <= bedY + 1e-6) ||
    (recH <= bedX + 1e-6 && recW <= bedY + 1e-6);

  const bendWarn =
    parsed.minBendRadiusMm !== null && parsed.minBendRadiusMm < DIE_MIN_BEND_RADIUS_MM - 1e-6;

  const dimensions: OfflineDimensionComparison[] = [
    {
      axis: 'X',
      nominalCadValue: input.nominalBoundsMm.widthMm,
      expectedOutputValue: input.nominalBoundsMm.widthMm,
      reconstructedOutputValue: recW,
      absoluteError: errX,
      tolerance: DIE_DIM_TOL_MM,
      passed: errX <= DIE_DIM_TOL_MM,
    },
    {
      axis: 'Y',
      nominalCadValue: input.nominalBoundsMm.heightMm,
      expectedOutputValue: input.nominalBoundsMm.heightMm,
      reconstructedOutputValue: recH,
      absoluteError: errY,
      tolerance: DIE_DIM_TOL_MM,
      passed: errY <= DIE_DIM_TOL_MM,
    },
  ];

  const hardFail =
    parsed.auditErrors.length > 0 ||
    cutLoops.length === 0 ||
    openCount > 0 ||
    maxDimErr > DIE_DIM_TOL_MM ||
    tonnageExceeded ||
    !fitsBed;

  const status: 'PASS' | 'WARN' | 'FAIL' = hardFail ? 'FAIL' : bendWarn ? 'WARN' : 'PASS';
  const details: string[] = [
    `Zero-kerf dims ${recW.toFixed(4)} x ${recH.toFixed(4)} mm (err ${maxDimErr.toFixed(6)} mm)`,
    `openContours=${String(openCount)}`,
    `ruleLength=${totalRuleLengthMm.toFixed(2)} mm (${totalRuleLengthIn.toFixed(2)} in)`,
  ];
  if (requiredTons !== null) {
    details.push(`tonnage=${requiredTons.toFixed(3)} T / ${String(capacityTons)} T`);
  }
  if (parsed.minBendRadiusMm !== null) {
    details.push(`minBendR=${parsed.minBendRadiusMm.toFixed(3)} mm`);
  }
  if (!fitsBed) {
    details.push(`exceeds press bed ${String(bedX)} x ${String(bedY)} mm`);
  }

  const checks: OfflineAccuracyCheck[] = [
    {
      id: 'VM-DIE-01',
      label: 'Clicker Die Zero-Kerf, Closure, Bend Radius & Press Tonnage',
      status,
      measuredValueMm: maxDimErr,
      toleranceMm: DIE_DIM_TOL_MM,
      measuredSummary: details.join('; '),
      remediation: hardFail
        ? tonnageExceeded
          ? `Required ${requiredTons!.toFixed(2)} tons exceeds ${String(capacityTons)}-ton press capacity — split into multi-hit dies.`
          : maxDimErr > DIE_DIM_TOL_MM
            ? 'Clicker-die DXF must use strictly 0.000 mm kerf compensation (disable laser kerf offset).'
            : 'Close all die cutting-rule contours and ensure DXF fits press bed envelope.'
        : bendWarn
          ? `Steel-rule bend radius (${parsed.minBendRadiusMm!.toFixed(2)} mm) is below 1.50 mm — confirm with die maker.`
          : undefined,
    },
  ];

  return {
    report: {
      schemaVersion: '1.0.0',
      machineClass: preset.machineClass,
      machineProfileId: preset.id,
      machineDisplayName: preset.displayName,
      calibrationProvenance:
        preset.sourceTag === 'owner-calibrated' ? 'owner-calibrated' : 'virtual-reference-default',
      precisionProfile,
      artifactFormat: 'dxf',
      overallStatus: computeOverallStatus(checks),
      maxDimensionalErrorMm: maxDimErr,
      dimensions,
      checks,
      artifactSha256,
    },
    totalRuleLengthMm,
    totalRuleLengthIn,
    requiredTons,
    minBendRadiusMm: parsed.minBendRadiusMm,
  };
}

// ============================================================================
// 2. VM-PLT-01: HPGL / Drag-Knife Plotter Verifier
// ============================================================================

export interface VerifyKnifePlotterInput {
  readonly hpglText: string;
  readonly targetContours: readonly Contour2D[];
  /** Drag-knife blade offset in mm (`0` for tangential / pen plotter direct stroke check). */
  readonly bladeOffsetMm?: number | undefined;
  /** HPGL plotter units per mm (default: 40 plu/mm). */
  readonly unitsPerMm?: number | undefined;
  readonly machineProfileId?: string | undefined;
  readonly machinePreset?: VirtualMachinePresetV1 | undefined;
  readonly calibration?: ShopCalibrationOverlayInput | null | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
}

/**
 * Independently re-parse HPGL/PLT via `parseHpgl()` + `simulateDragKnifeTip()`
 * verifying blade-tip accuracy `<= 0.03 mm`, swivel/corner accuracy `<= 0.015 mm`
 * (for compensated drag-knife paths), valid HPGL framing, and flatbed envelope fit.
 */
export function verifyKnifePlotterArtifact(
  input: VerifyKnifePlotterInput,
): OfflineAccuracyReportV1 {
  const basePreset =
    input.machinePreset ?? requireVirtualMachinePreset(input.machineProfileId ?? 'drag-knife-plotter-1200');
  const preset = mergeCalibrationIntoPreset(basePreset, input.calibration);
  const precisionProfile: PrecisionProfileId = input.precisionProfile ?? 'leather';
  const unitsPerMm = input.unitsPerMm ?? DEFAULT_HPGL_UNITS_PER_MM;
  const bladeOffsetMm = input.bladeOffsetMm ?? 0;
  const artifactSha256 = sha256Hex(input.hpglText);

  const parsed = parseHpgl(input.hpglText, { unitsPerMm });
  const grammarOk =
    parsed.errors.length === 0 &&
    parsed.hasInit &&
    parsed.hasAbsoluteMode &&
    parsed.endsWithPenPark &&
    parsed.strokes.length > 0;

  let maxTipErrorMm = 0;
  let maxSwivelErrorMm = 0;

  const allStrokePts = parsed.strokes.flatMap((s) => s.pointsMm);
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const [x, y] of allStrokePts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const recW = Number.isFinite(minX) ? maxX - minX : 0;
  const recH = Number.isFinite(minY) ? maxY - minY : 0;

  const curveTol = getCurveApproxToleranceMm(precisionProfile);
  if (parsed.strokes.length === 0 || input.targetContours.length === 0) {
    maxTipErrorMm = Number.POSITIVE_INFINITY;
  } else if (bladeOffsetMm > 0) {
    const count = Math.min(parsed.strokes.length, input.targetContours.length);
    for (let i = 0; i < count; i += 1) {
      const sim = simulateDragKnifeTip(
        parsed.strokes[i]!.pointsMm,
        input.targetContours[i]!,
        bladeOffsetMm,
      );
      if (sim.maxPathErrorMm > maxTipErrorMm) maxTipErrorMm = sim.maxPathErrorMm;
      if (sim.maxCornerErrorMm > maxSwivelErrorMm) maxSwivelErrorMm = sim.maxCornerErrorMm;
    }
  } else {
    // Direct pen / tangential stroke-to-contour Hausdorff distance
    const targetSegs: [Vec2, Vec2][] = [];
    const targetPts: Vec2[] = [];
    for (const contour of input.targetContours) {
      const pts = discretizeContour(contour, curveTol);
      for (let i = 0; i < pts.length; i += 1) {
        targetPts.push(pts[i]!);
        if (i + 1 < pts.length) targetSegs.push([pts[i]!, pts[i + 1]!]);
      }
      if (contour.closed && pts.length >= 2) {
        targetSegs.push([pts[pts.length - 1]!, pts[0]!]);
      }
    }
    const strokeSegs: [Vec2, Vec2][] = [];
    for (const s of parsed.strokes) {
      for (let i = 0; i + 1 < s.pointsMm.length; i += 1) {
        strokeSegs.push([s.pointsMm[i]!, s.pointsMm[i + 1]!]);
      }
    }
    for (const p of allStrokePts) {
      let best = Number.POSITIVE_INFINITY;
      for (const [a, b] of targetSegs) {
        const d = pointToSegDist2D(p, a, b);
        if (d < best) best = d;
      }
      if (best > maxTipErrorMm) maxTipErrorMm = best;
    }
    for (const tp of targetPts) {
      let best = Number.POSITIVE_INFINITY;
      for (const [a, b] of strokeSegs) {
        const d = pointToSegDist2D(tp, a, b);
        if (d < best) best = d;
      }
      if (best > maxTipErrorMm) maxTipErrorMm = best;
    }
  }

  const bedX = preset.envelopeMm[0];
  const bedY = preset.envelopeMm[1];
  const fitsBed =
    bedX <= 0 ||
    bedY <= 0 ||
    (recW <= bedX + 1e-6 && recH <= bedY + 1e-6) ||
    (recH <= bedX + 1e-6 && recW <= bedY + 1e-6);

  const tipPass = maxTipErrorMm <= PLOTTER_TIP_TOL_MM;
  const swivelPass = bladeOffsetMm <= 0 || maxSwivelErrorMm <= PLOTTER_SWIVEL_TOL_MM;
  const passed = grammarOk && tipPass && swivelPass && fitsBed;

  const targetAllPts = input.targetContours.flatMap((c) => discretizeContour(c, curveTol));
  let nomMinX = Number.POSITIVE_INFINITY;
  let nomMinY = Number.POSITIVE_INFINITY;
  let nomMaxX = Number.NEGATIVE_INFINITY;
  let nomMaxY = Number.NEGATIVE_INFINITY;
  for (const [x, y] of targetAllPts) {
    if (x < nomMinX) nomMinX = x;
    if (y < nomMinY) nomMinY = y;
    if (x > nomMaxX) nomMaxX = x;
    if (y > nomMaxY) nomMaxY = y;
  }
  const nomW = Number.isFinite(nomMinX) ? nomMaxX - nomMinX : 0;
  const nomH = Number.isFinite(nomMinY) ? nomMaxY - nomMinY : 0;

  const dimensions: OfflineDimensionComparison[] = [
    {
      axis: 'X',
      nominalCadValue: nomW,
      expectedOutputValue: nomW,
      reconstructedOutputValue: recW,
      absoluteError: Math.abs(recW - nomW),
      tolerance: PLOTTER_TIP_TOL_MM + 2 * bladeOffsetMm,
      passed: tipPass,
    },
    {
      axis: 'Y',
      nominalCadValue: nomH,
      expectedOutputValue: nomH,
      reconstructedOutputValue: recH,
      absoluteError: Math.abs(recH - nomH),
      tolerance: PLOTTER_TIP_TOL_MM + 2 * bladeOffsetMm,
      passed: tipPass,
    },
  ];

  const checks: OfflineAccuracyCheck[] = [
    {
      id: 'VM-PLT-01',
      label: 'HPGL Grammar, Drag-Knife Tip/Swivel Accuracy & Bed Fit',
      status: passed ? 'PASS' : 'FAIL',
      measuredValueMm: maxTipErrorMm,
      toleranceMm: PLOTTER_TIP_TOL_MM,
      measuredSummary: `strokes=${String(parsed.strokes.length)}, grammarOk=${String(grammarOk)}, maxTipErr=${maxTipErrorMm.toFixed(4)} mm (<= 0.030 mm), maxSwivelErr=${maxSwivelErrorMm.toFixed(4)} mm (<= 0.015 mm), fitsBed=${String(fitsBed)}.`,
      remediation: passed
        ? undefined
        : 'Re-export HPGL at 40 plu/mm with verified drag-knife corner overcut & swivel arc compensation.',
    },
  ];

  return {
    schemaVersion: '1.0.0',
    machineClass: preset.machineClass,
    machineProfileId: preset.id,
    machineDisplayName: preset.displayName,
    calibrationProvenance:
      preset.sourceTag === 'owner-calibrated' ? 'owner-calibrated' : 'virtual-reference-default',
    precisionProfile,
    artifactFormat: 'hpgl',
    overallStatus: computeOverallStatus(checks),
    maxDimensionalErrorMm: maxTipErrorMm,
    dimensions,
    checks,
    artifactSha256,
  };
}

// ============================================================================
// 3. VM-DRO-01: Bridgeport Series I Manual Knee-Mill DRO Sheet Verifier
// ============================================================================

export interface VerifyManualDroInput {
  readonly setupSheet: ManufacturingSetupSheet;
  readonly nominalHoles: readonly DroHoleInput[];
  /** Optional rendered Markdown or HTML DRO sheet text to audit for stray G/M tokens. */
  readonly renderedText?: string | undefined;
  readonly machineProfileId?: string | undefined;
  readonly machinePreset?: VirtualMachinePresetV1 | undefined;
  readonly calibration?: ShopCalibrationOverlayInput | null | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
}

/**
 * Audit a Bridgeport Series I manual knee-mill DRO setup sheet & rendered Markdown/HTML:
 *  - Cross-checks every hole `(X, Y, diameter, depth)` against source B-Rep holes (`<= 1e-4 mm`),
 *  - Enforces Bridgeport Series I travel (`762 × 305 × 406 mm`),
 *  - Enforces strict **`0` stray G/M-code tokens** outside valid metric thread callouts (`OR-04`).
 */
export function verifyManualDroArtifact(
  input: VerifyManualDroInput,
): OfflineAccuracyReportV1 {
  const basePreset =
    input.machinePreset ?? requireVirtualMachinePreset(input.machineProfileId ?? 'bridgeport-series-i-dro');
  const preset = mergeCalibrationIntoPreset(basePreset, input.calibration);
  const precisionProfile: PrecisionProfileId = input.precisionProfile ?? 'machining';
  const renderedText = input.renderedText ?? renderSetupSheetMarkdown(input.setupSheet);
  const artifactSha256 = sha256Hex(renderedText);

  const droSection = input.setupSheet.manualDroSection;
  const travelX = preset.envelopeMm[0] || BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm;
  const travelY = preset.envelopeMm[1] || BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm;
  const travelZ = preset.envelopeMm[2] || BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm;

  const forbiddenTokens = findForbiddenCncCodeTokens(renderedText);

  let maxHoleErrMm = 0;
  let missingHoles = 0;
  let travelViolation = false;

  const droHoles = droSection?.holes ?? [];
  const origin = droSection?.datumOriginMm ?? [0, 0, 0];
  const byId = new Map(droHoles.map((h) => [h.holeId, h] as const));

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxDepth = 0;

  for (const nom of input.nominalHoles) {
    const found = byId.get(nom.holeId);
    if (found === undefined) {
      missingHoles += 1;
      maxHoleErrMm = Number.POSITIVE_INFINITY;
      continue;
    }
    const expX = nom.worldPositionMm[0] - origin[0];
    const expY = nom.worldPositionMm[1] - origin[1];
    const posErr = Math.max(Math.abs(found.xMm - expX), Math.abs(found.yMm - expY));
    const diaErr = Math.abs(found.diameterMm - nom.diameterMm);
    const depErr = Math.abs(found.depthMm - nom.depthMm);
    const err = Math.max(posErr, diaErr, depErr);
    if (err > maxHoleErrMm) maxHoleErrMm = err;

    if (found.xMm < minX) minX = found.xMm;
    if (found.xMm > maxX) maxX = found.xMm;
    if (found.yMm < minY) minY = found.yMm;
    if (found.yMm > maxY) maxY = found.yMm;
    if (found.depthMm > maxDepth) maxDepth = found.depthMm;
  }

  const spanX = Number.isFinite(minX) ? maxX - minX : 0;
  const spanY = Number.isFinite(minY) ? maxY - minY : 0;
  const stockX = input.setupSheet.rawStock.widthMm;
  const stockY = input.setupSheet.rawStock.depthMm;
  const stockZ = input.setupSheet.rawStock.heightMm;

  if (
    spanX > travelX + 1e-6 ||
    spanY > travelY + 1e-6 ||
    maxDepth > travelZ + 1e-6 ||
    stockX > travelX + 1e-6 ||
    stockY > travelY + 1e-6 ||
    stockZ > travelZ + 1e-6
  ) {
    travelViolation = true;
  }

  const passed =
    droSection !== null &&
    missingHoles === 0 &&
    maxHoleErrMm <= DRO_HOLE_TOL_MM &&
    !travelViolation &&
    forbiddenTokens.length === 0;

  const dimensions: OfflineDimensionComparison[] = [
    {
      axis: 'X',
      nominalCadValue: stockX,
      expectedOutputValue: stockX,
      reconstructedOutputValue: stockX,
      absoluteError: maxHoleErrMm,
      tolerance: DRO_HOLE_TOL_MM,
      passed: maxHoleErrMm <= DRO_HOLE_TOL_MM,
    },
    {
      axis: 'Y',
      nominalCadValue: stockY,
      expectedOutputValue: stockY,
      reconstructedOutputValue: stockY,
      absoluteError: maxHoleErrMm,
      tolerance: DRO_HOLE_TOL_MM,
      passed: maxHoleErrMm <= DRO_HOLE_TOL_MM,
    },
  ];

  const checks: OfflineAccuracyCheck[] = [
    {
      id: 'VM-DRO-01',
      label: 'Bridgeport Series I DRO Parity, Travel & Zero-G/M-Code Audit',
      status: passed ? 'PASS' : 'FAIL',
      measuredValueMm: maxHoleErrMm,
      toleranceMm: DRO_HOLE_TOL_MM,
      measuredSummary: passed
        ? `${String(droHoles.length)} DRO hole(s) verified <= ${DRO_HOLE_TOL_MM} mm, fits ${travelX}x${travelY}x${travelZ} mm travel, 0 forbidden CNC tokens.`
        : `DRO audit failed: hasDro=${String(droSection !== null)}, missingHoles=${String(missingHoles)}, maxHoleErr=${maxHoleErrMm.toFixed(6)} mm, travelViolation=${String(travelViolation)}, forbiddenTokens=[${forbiddenTokens.join(', ')}].`,
      remediation: passed
        ? undefined
        : forbiddenTokens.length > 0
          ? `Strip stray CNC G/M-code tokens [${forbiddenTokens.join(', ')}] from manual Bridgeport DRO sheet (OR-04).`
          : 'Re-sync DRO hole coordinates with B-Rep model and verify Bridgeport Series I 762x305x406 mm travel.',
    },
  ];

  return {
    schemaVersion: '1.0.0',
    machineClass: preset.machineClass,
    machineProfileId: preset.id,
    machineDisplayName: preset.displayName,
    calibrationProvenance:
      preset.sourceTag === 'owner-calibrated' ? 'owner-calibrated' : 'virtual-reference-default',
    precisionProfile,
    artifactFormat: 'dro-sheet',
    overallStatus: computeOverallStatus(checks),
    maxDimensionalErrorMm: maxHoleErrMm,
    dimensions,
    checks,
    artifactSha256,
  };
}

// ============================================================================
// 4. VM-DST-01: Tajima .DST Binary Machine Stitching Verifier
// ============================================================================

export interface VerifyTajimaDstInput {
  readonly dstBytes: Uint8Array;
  readonly nominalStitchPointsMm: readonly Vec2[];
  readonly machineProfileId?: string | undefined;
  readonly machinePreset?: VirtualMachinePresetV1 | undefined;
  readonly calibration?: ShopCalibrationOverlayInput | null | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
}

/**
 * Independently re-parse emitted Tajima `.dst` bytes via `parseTajimaDst()` verifying
 * exact `512`-byte ASCII header (`0x1A`), `0x00 0x00 0xF3` EOF marker, every step `<= ±12.1 mm`,
 * hoop envelope fit, and reconstructed stitch deviation `<= 0.10 mm` per stitch & cumulative.
 */
export function verifyTajimaDstArtifact(
  input: VerifyTajimaDstInput,
): OfflineAccuracyReportV1 {
  const basePreset =
    input.machinePreset ?? requireVirtualMachinePreset(input.machineProfileId ?? 'tajima-dst-industrial');
  const preset = mergeCalibrationIntoPreset(basePreset, input.calibration);
  const precisionProfile: PrecisionProfileId = input.precisionProfile ?? 'leather';
  const artifactSha256 = sha256Hex(input.dstBytes);

  let parsed: ReturnType<typeof parseTajimaDst> | null = null;
  let parseError: string | null = null;
  try {
    parsed = parseTajimaDst(input.dstBytes);
  } catch (err: unknown) {
    parseError = err instanceof Error ? err.message : String(err);
  }

  if (parsed === null) {
    const failCheck: OfflineAccuracyCheck = {
      id: 'VM-DST-01',
      label: 'Tajima .DST Header, EOF, Step Bounds & Stitch Drift Audit',
      status: 'FAIL',
      measuredSummary: `Failed to parse Tajima .dst bytes: ${parseError ?? 'invalid binary structure'}.`,
      remediation: 'Re-export a valid 512-byte header + 3-byte ternary record Tajima .dst file terminating in 0x00 0x00 0xF3.',
    };
    return {
      schemaVersion: '1.0.0',
      machineClass: preset.machineClass,
      machineProfileId: preset.id,
      machineDisplayName: preset.displayName,
      calibrationProvenance:
        preset.sourceTag === 'owner-calibrated' ? 'owner-calibrated' : 'virtual-reference-default',
      precisionProfile,
      artifactFormat: 'dst',
      overallStatus: 'FAIL',
      maxDimensionalErrorMm: Number.POSITIVE_INFINITY,
      dimensions: [],
      checks: [failCheck],
      artifactSha256,
    };
  }

  const headerValid = parsed.header.hasEofHeaderMarker && parsed.header.label.length > 0;
  const eofValid = parsed.hasValidEof;
  const stepBoundsValid = parsed.records.every(
    (r) => Math.abs(r.dxUnits) <= 121 && Math.abs(r.dyUnits) <= 121,
  );

  // Align reconstructed needle drops against nominal stitch points (allowing origin offset)
  const drops = parsed.needleDropsMm;
  const nominal = input.nominalStitchPointsMm;
  let maxStitchDriftMm = 0;
  let countMismatch = drops.length !== nominal.length;

  if (drops.length > 0 && nominal.length > 0) {
    const compareCount = Math.min(drops.length, nominal.length);
    // Tajima exports shift origin to first stitch or keep absolute; compare both direct and first-drop-anchored
    let directMax = 0;
    let anchoredMax = 0;
    const ox = drops[0]![0] - nominal[0]![0];
    const oy = drops[0]![1] - nominal[0]![1];
    for (let i = 0; i < compareCount; i += 1) {
      const d = drops[i]!;
      const n = nominal[i]!;
      const directErr = Math.hypot(d[0] - n[0], d[1] - n[1]);
      const anchErr = Math.hypot(d[0] - ox - n[0], d[1] - oy - n[1]);
      if (directErr > directMax) directMax = directErr;
      if (anchErr > anchoredMax) anchoredMax = anchErr;
    }
    maxStitchDriftMm = Math.min(directMax, anchoredMax);
  } else if (nominal.length > 0) {
    maxStitchDriftMm = Number.POSITIVE_INFINITY;
    countMismatch = true;
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const [x, y] of drops) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const recW = Number.isFinite(minX) ? maxX - minX : 0;
  const recH = Number.isFinite(minY) ? maxY - minY : 0;
  const hoopX = preset.envelopeMm[0];
  const hoopY = preset.envelopeMm[1];
  const fitsHoop =
    hoopX <= 0 ||
    hoopY <= 0 ||
    (recW <= hoopX + 1e-6 && recH <= hoopY + 1e-6) ||
    (recH <= hoopX + 1e-6 && recW <= hoopY + 1e-6);

  const passed =
    headerValid &&
    eofValid &&
    stepBoundsValid &&
    !countMismatch &&
    maxStitchDriftMm <= DST_DRIFT_TOL_MM &&
    fitsHoop;

  let nomMinX = Number.POSITIVE_INFINITY;
  let nomMaxX = Number.NEGATIVE_INFINITY;
  let nomMinY = Number.POSITIVE_INFINITY;
  let nomMaxY = Number.NEGATIVE_INFINITY;
  for (const [x, y] of nominal) {
    if (x < nomMinX) nomMinX = x;
    if (x > nomMaxX) nomMaxX = x;
    if (y < nomMinY) nomMinY = y;
    if (y > nomMaxY) nomMaxY = y;
  }
  const nomW = Number.isFinite(nomMinX) ? nomMaxX - nomMinX : 0;
  const nomH = Number.isFinite(nomMinY) ? nomMaxY - nomMinY : 0;

  const dimensions: OfflineDimensionComparison[] = [
    {
      axis: 'X',
      nominalCadValue: nomW,
      expectedOutputValue: nomW,
      reconstructedOutputValue: recW,
      absoluteError: Math.abs(recW - nomW),
      tolerance: DST_DRIFT_TOL_MM,
      passed: Math.abs(recW - nomW) <= DST_DRIFT_TOL_MM,
    },
    {
      axis: 'Y',
      nominalCadValue: nomH,
      expectedOutputValue: nomH,
      reconstructedOutputValue: recH,
      absoluteError: Math.abs(recH - nomH),
      tolerance: DST_DRIFT_TOL_MM,
      passed: Math.abs(recH - nomH) <= DST_DRIFT_TOL_MM,
    },
  ];

  const checks: OfflineAccuracyCheck[] = [
    {
      id: 'VM-DST-01',
      label: 'Tajima .DST Header, EOF, Step Bounds & Stitch Drift Audit',
      status: passed ? 'PASS' : 'FAIL',
      measuredValueMm: maxStitchDriftMm,
      toleranceMm: DST_DRIFT_TOL_MM,
      measuredSummary: `stitches=${String(drops.length)}/${String(nominal.length)}, headerOk=${String(headerValid)}, eofOk=${String(eofValid)}, stepBoundsOk=${String(stepBoundsValid)}, maxDrift=${maxStitchDriftMm.toFixed(4)} mm (<= 0.100 mm), fitsHoop=${String(fitsHoop)}.`,
      remediation: passed
        ? undefined
        : !eofValid
          ? 'Tajima .dst is missing mandatory 0x00 0x00 0xF3 EOF terminator record.'
          : 'Re-export Tajima .dst with error-diffused 0.1 mm balanced-ternary encoding within hoop bounds.',
    },
  ];

  return {
    schemaVersion: '1.0.0',
    machineClass: preset.machineClass,
    machineProfileId: preset.id,
    machineDisplayName: preset.displayName,
    calibrationProvenance:
      preset.sourceTag === 'owner-calibrated' ? 'owner-calibrated' : 'virtual-reference-default',
    precisionProfile,
    artifactFormat: 'dst',
    overallStatus: computeOverallStatus(checks),
    maxDimensionalErrorMm: maxStitchDriftMm,
    dimensions,
    checks,
    artifactSha256,
  };
}
