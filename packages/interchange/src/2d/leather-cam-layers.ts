/**
 * 8-Layer Multi-Ply Leather CAM Exporter & Hard `DFM-L04` CO2 Laser Safety Interlock
 * (`OR-17`, `ADR 022` §3.3, `R15` §3.3–3.4, `A8` §4–5 `H8-T5`).
 *
 * ZERO-CIRCULAR-DEPENDENCY BOUNDARY:
 * `@sjcad/leather` depends on `@sjcad/interchange`; therefore this module MUST NEVER
 * import `@sjcad/leather`. All ply safety and geometry contracts are pure structural types.
 */

import type { PrecisionProfileId, Vec2 } from '@sjcad/kernel';
import {
  exportClickerDie,
  tonnageFactorTonsPerInchToLbfPerMm,
  type ClickerDieExportResult,
  type ClickerDieOptions,
} from './clicker-die.js';
import { exportToDxf, type DxfExportOptions } from './dxf-exporter.js';
import {
  computeDocumentBounds,
  curveEndPoint,
  curveStartPoint,
  getCurveApproxToleranceMm,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
  type Export2DResult,
  type ExportDiagnostic,
  type Layer2D,
  type OperationLayer,
  type TextAnnotation2D,
} from './export-2d-ir.js';
import { exportToSvg, type SvgExportOptions } from './svg-exporter.js';

export { tonnageFactorTonsPerInchToLbfPerMm };

/** Eight standardized multi-ply leather production CAM layers (`docs/knowledge/leather/08-...md` §12.2). */
export type LeatherCamLayerName =
  | 'cut'
  | 'overcut'
  | 'stitch'
  | 'skive'
  | 'crease'
  | 'core-placement'
  | 'dry-hinge'
  | 'hardware-backer';

export type LeatherCamTargetProcess =
  | 'co2-laser'
  | 'clicker-die'
  | 'knife-plotter'
  | 'cnc-router';

export type LeatherCamExportFormat = 'svg' | 'dxf' | 'clicker-die';

/** Canonical routing metadata for each of the 8 multi-ply leather CAM layers. */
export interface LeatherCamLayerDescriptor {
  readonly layer: LeatherCamLayerName;
  readonly operation: OperationLayer;
  readonly dxfLayerName: string;
  readonly strokeHex: string;
  readonly dxfAci: number;
}

export const LEATHER_CAM_LAYER_MAP: Readonly<Record<LeatherCamLayerName, LeatherCamLayerDescriptor>> =
  Object.freeze({
    cut: Object.freeze({
      layer: 'cut',
      operation: 'cut',
      dxfLayerName: 'CUT',
      strokeHex: '#FF0000',
      dxfAci: 1,
    }),
    overcut: Object.freeze({
      layer: 'overcut',
      operation: 'cut',
      dxfLayerName: 'OVERCUT',
      strokeHex: '#FF00FF',
      dxfAci: 6,
    }),
    stitch: Object.freeze({
      layer: 'stitch',
      operation: 'stitch',
      dxfLayerName: 'STITCH',
      strokeHex: '#0000FF',
      dxfAci: 5,
    }),
    skive: Object.freeze({
      layer: 'skive',
      operation: 'score',
      dxfLayerName: 'SKIVE',
      strokeHex: '#00AA00',
      dxfAci: 3,
    }),
    crease: Object.freeze({
      layer: 'crease',
      operation: 'crease',
      dxfLayerName: 'CREASE',
      strokeHex: '#FF8800',
      dxfAci: 30,
    }),
    'core-placement': Object.freeze({
      layer: 'core-placement',
      operation: 'engrave',
      dxfLayerName: 'CORE_PLACEMENT',
      strokeHex: '#00AAAA',
      dxfAci: 4,
    }),
    'dry-hinge': Object.freeze({
      layer: 'dry-hinge',
      operation: 'construction',
      dxfLayerName: 'DRY_HINGE',
      strokeHex: '#CCCC00',
      dxfAci: 2,
    }),
    'hardware-backer': Object.freeze({
      layer: 'hardware-backer',
      operation: 'cut',
      dxfLayerName: 'HARDWARE_BACKER',
      strokeHex: '#8800CC',
      dxfAci: 200,
    }),
  });

export const ALL_LEATHER_CAM_LAYERS: readonly LeatherCamLayerName[] = Object.freeze([
  'cut',
  'overcut',
  'stitch',
  'skive',
  'crease',
  'core-placement',
  'dry-hinge',
  'hardware-backer',
]);

/** Pure structural ply descriptor (no `@sjcad/leather` import). */
export interface LeatherCamPlyDescriptor {
  readonly plyId: string;
  readonly materialId: string;
  readonly label?: string | undefined;
  /** Must be `true` to permit `'co2-laser'` export; `false` triggers hard `DFM-L04` refusal. */
  readonly laserCutSafe: boolean;
  /** Optional ban rationale surfaced in refusal diagnostics. */
  readonly laserBanReason?: string | undefined;
  /** Tannage class; `'chrome-tan'` attaches mandatory HEPA + activated-carbon advisory on CO2 laser. */
  readonly tannage?: string | undefined;
}

/** Optional measured kerf calibration inputs (`K = (H - P) / 2`, `OR-07`). */
export interface MeasuredKerfCalibrationInput {
  /** Measured cut-out hole width/diameter in mm (`H`). */
  readonly measuredHoleMm: number;
  /** Measured dropped plug width/diameter in mm (`P`). */
  readonly measuredPlugMm: number;
}

export interface LeatherCamLayerContours {
  readonly layer: LeatherCamLayerName;
  readonly contours: readonly Contour2D[];
}

export interface LeatherCamDocumentInput {
  readonly name: string;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  readonly plies: readonly LeatherCamPlyDescriptor[];
  readonly layers: readonly LeatherCamLayerContours[];
  readonly annotations?: readonly TextAnnotation2D[] | undefined;
}

export interface LeatherCamExportOptions {
  readonly targetProcess: LeatherCamTargetProcess;
  readonly format: LeatherCamExportFormat;
  /** Direct kerf width in mm (used for CO2 laser cut compensation and stitch slit contraction). */
  readonly kerfWidthMm?: number | undefined;
  /** Optional measured hole/plug calibration (`K = (H - P) / 2`); overrides `kerfWidthMm` if provided. */
  readonly kerfCalibration?: MeasuredKerfCalibrationInput | undefined;
  readonly svgOptions?: SvgExportOptions | undefined;
  readonly dxfOptions?: DxfExportOptions | undefined;
  readonly clickerDieOptions?: ClickerDieOptions | undefined;
}

export interface LeatherCamSafetyCheckResult {
  readonly allowed: boolean;
  readonly blockedPlyIds: readonly string[];
  readonly blockedMaterialIds: readonly string[];
  readonly advisories: readonly string[];
  readonly reason?: string | undefined;
}

export interface LeatherCamExportResult {
  readonly ok: boolean;
  /** Strictly `null` (`0` bytes emitted) whenever `DFM-L04` refuses export or clicker die fails. */
  readonly payload: string | null;
  readonly mimeType: 'image/svg+xml' | 'application/dxf' | null;
  readonly blockedPlyIds: readonly string[];
  readonly blockedMaterialIds: readonly string[];
  readonly advisories: readonly string[];
  readonly appliedKerfMm: number;
  readonly deduplicatedCutVectorCount: number;
  readonly export2D: Export2DResult | null;
  readonly clickerDieReport: ClickerDieExportResult['report'] | null;
  readonly diagnostics: readonly ExportDiagnostic[];
  readonly document: Export2DDocument | null;
}

/**
 * Exact measured laser kerf formula (`OR-07`, `H8-T5`):
 * `K = (H - P) / 2` where `H` is measured hole opening and `P` is dropped plug width.
 */
export function computeMeasuredKerfMm(measuredHoleMm: number, measuredPlugMm: number): number {
  if (!Number.isFinite(measuredHoleMm) || measuredHoleMm <= 0) {
    throw new RangeError(
      `measuredHoleMm must be a positive finite number, received ${String(measuredHoleMm)}.`,
    );
  }
  if (!Number.isFinite(measuredPlugMm) || measuredPlugMm <= 0) {
    throw new RangeError(
      `measuredPlugMm must be a positive finite number, received ${String(measuredPlugMm)}.`,
    );
  }
  if (measuredHoleMm < measuredPlugMm) {
    throw new RangeError(
      `measuredHoleMm (${measuredHoleMm}) must be >= measuredPlugMm (${measuredPlugMm}).`,
    );
  }
  return (measuredHoleMm - measuredPlugMm) / 2;
}

/**
 * Compute kerf-contracted laser stitch slit length (`slit_laser = max(0.1 mm, slit_nom - kerf)`).
 */
export function computeLaserStitchSlitMm(nominalSlitMm: number, kerfWidthMm: number): number {
  if (!Number.isFinite(nominalSlitMm) || nominalSlitMm <= 0) {
    throw new RangeError(
      `nominalSlitMm must be a positive finite number, received ${String(nominalSlitMm)}.`,
    );
  }
  if (!Number.isFinite(kerfWidthMm) || kerfWidthMm < 0) {
    throw new RangeError(
      `kerfWidthMm must be a non-negative finite number, received ${String(kerfWidthMm)}.`,
    );
  }
  return Math.max(0.1, nominalSlitMm - kerfWidthMm);
}

/**
 * Evaluate `DFM-L04` CO2 laser toxic-fume safety interlock & chrome-tan HEPA/carbon advisory.
 */
export function evaluateLeatherCamSafety(
  targetProcess: LeatherCamTargetProcess,
  plies: readonly LeatherCamPlyDescriptor[],
): LeatherCamSafetyCheckResult {
  const blockedPlyIds: string[] = [];
  const blockedMaterialIds: string[] = [];
  const advisories: string[] = [];

  if (targetProcess === 'co2-laser') {
    for (const ply of plies) {
      if (!ply.laserCutSafe) {
        blockedPlyIds.push(ply.plyId);
        blockedMaterialIds.push(ply.materialId);
      } else if (ply.tannage === 'chrome-tan') {
        advisories.push(
          `MANDATORY SHOP HYGIENE ADVISORY (chrome-tan ply "${ply.label ?? ply.plyId}" / ${ply.materialId}): CO2 laser cutting chrome-tanned leather requires active HEPA + activated-carbon fume extraction to capture thermal chromium char aerosols.`,
        );
      }
    }
  }

  if (blockedPlyIds.length > 0) {
    return {
      allowed: false,
      blockedPlyIds,
      blockedMaterialIds,
      advisories,
      reason: `DFM-L04 HARD CO2 LASER REFUSAL: Toxic/banned ply material(s) [${blockedMaterialIds.join(', ')}] on ply ID(s) [${blockedPlyIds.join(', ')}] cannot be exported for CO2 laser cutting. Route to clicker-die, knife-plotter, or cnc-router.`,
    };
  }

  return {
    allowed: true,
    blockedPlyIds: [],
    blockedMaterialIds: [],
    advisories,
  };
}

function quantizeCoord(v: number): string {
  const rounded = Math.round(v * 1e4) / 1e4;
  return (Object.is(rounded, -0) ? 0 : rounded).toFixed(4);
}

function curveCanonicalKey(curve: Curve2D): string {
  switch (curve.kind) {
    case 'line': {
      const a = `${quantizeCoord(curve.start[0])},${quantizeCoord(curve.start[1])}`;
      const b = `${quantizeCoord(curve.end[0])},${quantizeCoord(curve.end[1])}`;
      return a <= b ? `L:${a}|${b}` : `L:${b}|${a}`;
    }
    case 'circle':
      return `C:${quantizeCoord(curve.center[0])},${quantizeCoord(curve.center[1])}:${quantizeCoord(curve.radius)}`;
    case 'arc': {
      const s = curveStartPoint(curve);
      const e = curveEndPoint(curve);
      const a = `${quantizeCoord(s[0])},${quantizeCoord(s[1])}`;
      const b = `${quantizeCoord(e[0])},${quantizeCoord(e[1])}`;
      const ends = a <= b ? `${a}|${b}` : `${b}|${a}`;
      return `A:${quantizeCoord(curve.center[0])},${quantizeCoord(curve.center[1])}:${quantizeCoord(curve.radius)}:${ends}`;
    }
    case 'polyline': {
      const fwd = curve.points.map((p) => `${quantizeCoord(p[0])},${quantizeCoord(p[1])}`).join(';');
      const rev = [...curve.points]
        .reverse()
        .map((p) => `${quantizeCoord(p[0])},${quantizeCoord(p[1])}`)
        .join(';');
      return `P:${curve.closed ? '1' : '0'}:${fwd <= rev ? fwd : rev}`;
    }
    case 'cubic-bezier':
      return `B:${quantizeCoord(curve.p0[0])},${quantizeCoord(curve.p0[1])}|${quantizeCoord(curve.p1[0])},${quantizeCoord(curve.p1[1])}|${quantizeCoord(curve.p2[0])},${quantizeCoord(curve.p2[1])}|${quantizeCoord(curve.p3[0])},${quantizeCoord(curve.p3[1])}`;
    case 'bspline':
      return `S:${curve.degree}:${curve.poles.map((p) => `${quantizeCoord(p[0])},${quantizeCoord(p[1])}`).join(';')}`;
  }
}

function deduplicateCutContours(
  contours: readonly Contour2D[],
): { readonly contours: readonly Contour2D[]; readonly removedCount: number } {
  const seenCurveKeys = new Set<string>();
  const out: Contour2D[] = [];
  let removedCount = 0;

  for (const contour of contours) {
    const keptCurves: Curve2D[] = [];
    for (const curve of contour.curves) {
      const key = curveCanonicalKey(curve);
      if (seenCurveKeys.has(key)) {
        removedCount += 1;
      } else {
        seenCurveKeys.add(key);
        keptCurves.push(curve);
      }
    }
    if (keptCurves.length > 0) {
      out.push({
        ...contour,
        curves: keptCurves,
      });
    }
  }

  return { contours: out, removedCount };
}

function contractStitchContourForLaserKerf(contour: Contour2D, kerfWidthMm: number): Contour2D {
  if (kerfWidthMm <= 0) return contour;
  const contractedCurves: Curve2D[] = contour.curves.map((curve) => {
    if (curve.kind === 'line') {
      const dx = curve.end[0] - curve.start[0];
      const dy = curve.end[1] - curve.start[1];
      const len = Math.hypot(dx, dy);
      if (len <= 1e-9) return curve;
      const targetLen = computeLaserStitchSlitMm(len, kerfWidthMm);
      const shrinkEachEnd = (len - targetLen) / 2;
      const ux = dx / len;
      const uy = dy / len;
      const start: Vec2 = [curve.start[0] + ux * shrinkEachEnd, curve.start[1] + uy * shrinkEachEnd];
      const end: Vec2 = [curve.end[0] - ux * shrinkEachEnd, curve.end[1] - uy * shrinkEachEnd];
      return { kind: 'line', start, end };
    }
    if (curve.kind === 'circle') {
      const nextRadius = Math.max(0.05, curve.radius - kerfWidthMm / 2);
      return { kind: 'circle', center: curve.center, radius: nextRadius };
    }
    return curve;
  });
  return {
    ...contour,
    curves: contractedCurves,
  };
}

/**
 * Assemble a canonical `Export2DDocument` from 8 standardized multi-ply leather CAM layers,
 * deduplicating overlapping cut vectors (`0` duplicate cut vectors) and contracting laser
 * stitch slits / round lace holes when `targetProcess === 'co2-laser'`.
 */
export function buildLeatherCamExport2DDocument(
  input: LeatherCamDocumentInput,
  options?: {
    readonly targetProcess?: LeatherCamTargetProcess | undefined;
    readonly kerfWidthMm?: number | undefined;
  },
): { readonly document: Export2DDocument; readonly deduplicatedCutVectorCount: number } {
  const precisionProfile: PrecisionProfileId = input.precisionProfile ?? 'leather';
  const targetProcess = options?.targetProcess ?? 'co2-laser';
  const kerfWidthMm = options?.kerfWidthMm ?? 0;

  let deduplicatedCutVectorCount = 0;
  const mappedLayers: Layer2D[] = [];

  for (const entry of input.layers) {
    const desc = LEATHER_CAM_LAYER_MAP[entry.layer];
    let contours = entry.contours;

    if (
      entry.layer === 'cut' ||
      entry.layer === 'overcut' ||
      entry.layer === 'hardware-backer'
    ) {
      const dedup = deduplicateCutContours(contours);
      contours = dedup.contours;
      deduplicatedCutVectorCount += dedup.removedCount;
    } else if (entry.layer === 'stitch' && targetProcess === 'co2-laser' && kerfWidthMm > 0) {
      contours = contours.map((c) => contractStitchContourForLaserKerf(c, kerfWidthMm));
    }

    mappedLayers.push({
      operation: desc.operation,
      name: desc.dxfLayerName,
      contours,
      strokeHexOverride: desc.strokeHex,
      dxfAciOverride: desc.dxfAci,
    });
  }

  const bounds = computeDocumentBounds(mappedLayers, getCurveApproxToleranceMm(precisionProfile));
  const document: Export2DDocument = {
    name: input.name,
    precisionProfile,
    units: 'mm',
    bounds,
    layers: mappedLayers,
    ...(input.annotations !== undefined ? { annotations: input.annotations } : {}),
  };

  return { document, deduplicatedCutVectorCount };
}

/**
 * Multi-machine Leather CAM Exporter (`SVG`, `DXF`, `Clicker-Die DXF`) with hard `DFM-L04`
 * zero-byte CO2 laser toxic-fume interlock and chrome-tan HEPA/carbon extraction advisory.
 */
export function exportLeatherCamDocument(
  input: LeatherCamDocumentInput,
  options: LeatherCamExportOptions,
): LeatherCamExportResult {
  const safety = evaluateLeatherCamSafety(options.targetProcess, input.plies);
  if (!safety.allowed) {
    return {
      ok: false,
      payload: null,
      mimeType: null,
      blockedPlyIds: safety.blockedPlyIds,
      blockedMaterialIds: safety.blockedMaterialIds,
      advisories: safety.advisories,
      appliedKerfMm: 0,
      deduplicatedCutVectorCount: 0,
      export2D: null,
      clickerDieReport: null,
      diagnostics: [],
      document: null,
    };
  }

  let resolvedKerfMm = 0;
  if (options.targetProcess === 'co2-laser') {
    if (options.kerfCalibration !== undefined) {
      resolvedKerfMm = computeMeasuredKerfMm(
        options.kerfCalibration.measuredHoleMm,
        options.kerfCalibration.measuredPlugMm,
      );
    } else if (options.kerfWidthMm !== undefined) {
      if (!Number.isFinite(options.kerfWidthMm) || options.kerfWidthMm < 0) {
        throw new RangeError(
          `kerfWidthMm must be a non-negative finite number, received ${String(options.kerfWidthMm)}.`,
        );
      }
      resolvedKerfMm = options.kerfWidthMm;
    }
  }

  const { document, deduplicatedCutVectorCount } = buildLeatherCamExport2DDocument(input, {
    targetProcess: options.targetProcess,
    kerfWidthMm: resolvedKerfMm,
  });

  if (options.format === 'clicker-die' || options.targetProcess === 'clicker-die') {
    const dieResult = exportClickerDie(document, {
      ...options.clickerDieOptions,
      kerfWidthMm: 0,
    });
    return {
      ok: dieResult.ok,
      payload: dieResult.dxf !== null ? dieResult.dxf.content : null,
      mimeType: dieResult.dxf !== null ? 'application/dxf' : null,
      blockedPlyIds: [],
      blockedMaterialIds: [],
      advisories: safety.advisories,
      appliedKerfMm: 0,
      deduplicatedCutVectorCount,
      export2D: dieResult.dxf,
      clickerDieReport: dieResult.report,
      diagnostics: dieResult.diagnostics,
      document,
    };
  }

  const kerfOption =
    resolvedKerfMm > 0
      ? { kerfWidthMm: resolvedKerfMm, applyToOperations: ['cut'] as const }
      : undefined;

  if (options.format === 'svg') {
    const svgResult = exportToSvg(document, {
      ...options.svgOptions,
      ...(kerfOption !== undefined && options.svgOptions?.kerf === undefined
        ? { kerf: kerfOption }
        : {}),
    });
    return {
      ok: true,
      payload: svgResult.content,
      mimeType: 'image/svg+xml',
      blockedPlyIds: [],
      blockedMaterialIds: [],
      advisories: safety.advisories,
      appliedKerfMm: resolvedKerfMm,
      deduplicatedCutVectorCount,
      export2D: svgResult,
      clickerDieReport: null,
      diagnostics: svgResult.diagnostics,
      document,
    };
  }

  const dxfResult = exportToDxf(document, {
    version: 'AC1015',
    outputUnits: 'mm',
    ...options.dxfOptions,
    ...(kerfOption !== undefined && options.dxfOptions?.kerf === undefined
      ? { kerf: kerfOption }
      : {}),
  });
  return {
    ok: true,
    payload: dxfResult.content,
    mimeType: 'application/dxf',
    blockedPlyIds: [],
    blockedMaterialIds: [],
    advisories: safety.advisories,
    appliedKerfMm: resolvedKerfMm,
    deduplicatedCutVectorCount,
    export2D: dxfResult,
    clickerDieReport: null,
    diagnostics: dxfResult.diagnostics,
    document,
  };
}
