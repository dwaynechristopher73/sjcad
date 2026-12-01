import type { Vec2 } from '@sjcad/kernel';
import {
  isIdentityCompensationScale,
  resolveMaterialCompensationConfig,
  type MaterialCompensationConfig,
} from '../3d/material-compensation.js';
import { createClipper2PolygonKernel } from './clipper2-polygon-kernel.js';
import {
  LAYER_CUT_PRIORITY,
  computeContourLength,
  computeDocumentBounds,
  curveEndPoint,
  curveStartPoint,
  discretizeCurve,
  dist2D,
  formatFixedNumber,
  getCurveApproxToleranceMm,
  getDefaultExportDigits,
  normalizeContourWinding,
  scaleExport2DDocument,
  sortContoursInnerBeforeOuter,
  type Contour2D,
  type Export2DDocument,
  type Export2DResult,
  type ExportDiagnostic,
  type KerfCompensationOptions,
  type LaserPalettePreset,
  type Layer2D,
  type OperationLayer,
} from './export-2d-ir.js';
import { applyKerfCompensation } from './kerf-library.js';
import type { Polygon2DKernel } from './polygon-kernel.js';

/** Verified ADR 008 / R4 §4.1.1 LightBurn layer hex palette (C00–C06, T1). */
export const LIGHTBURN_PALETTE: Readonly<Record<OperationLayer, string>> = Object.freeze({
  cut: '#000000',          // C00 Black
  score: '#0000FF',        // C01 Blue
  engrave: '#FF0000',      // C02 Red
  stitch: '#00E000',       // C03 Green
  crease: '#D0D000',       // C04 Yellow
  knife: '#FF8000',        // C05 Orange
  pen: '#00E0E0',          // C06 Cyan
  construction: '#F36926', // T1 Tool Layer 1 (non-output)
});

/** Trotec / Epilog driver palette preset (red hairline cut, black engrave). */
export const TROTEC_EPILOG_PALETTE: Readonly<Record<OperationLayer, string>> = Object.freeze({
  cut: '#FF0000',
  score: '#0000FF',
  engrave: '#000000',
  stitch: '#00E000',
  crease: '#D0D000',
  knife: '#FF8000',
  pen: '#00E0E0',
  construction: '#F36926',
});

/** RDWorks default palette preset (matching LightBurn channel hex mapping). */
export const RDWORKS_PALETTE: Readonly<Record<OperationLayer, string>> = LIGHTBURN_PALETTE;

/** Resolve exact stroke hex for a semantic operation layer and palette preset. */
export function getPaletteHex(
  operation: OperationLayer,
  preset: LaserPalettePreset = 'lightburn-default',
): string {
  switch (preset) {
    case 'lightburn-default':
      return LIGHTBURN_PALETTE[operation];
    case 'trotec-epilog':
      return TROTEC_EPILOG_PALETTE[operation];
    case 'rdworks-default':
      return RDWORKS_PALETTE[operation];
  }
}

/** Options for 1:1 true-scale production SVG export (ADR 008 §1, X-07). */
export interface SvgExportOptions {
  readonly palette?: LaserPalettePreset | undefined;
  /** Uniform white-space margin around geometry in mm (default: 5.0). */
  readonly marginMm?: number | undefined;
  /** Hairline stroke width in mm (default: 0.05; Trotec preset defaults to 0.01). */
  readonly strokeWidthMm?: number | undefined;
  /** Decimal digits for mm coordinates (defaults from precisionProfile). */
  readonly precisionDigits?: number | undefined;
  /** Maximum chord error in mm when lowering B-splines (defaults from precisionProfile). */
  readonly curveToleranceMm?: number | undefined;
  readonly kerf?: KerfCompensationOptions | undefined;
  /** Optional Mode A OR-16 material compensation applied in 2D [sx, sy] prior to kerf offset. */
  readonly compensation?: MaterialCompensationConfig | undefined;
  /** Emit inner holes before enclosing outer contours (default: true). */
  readonly orderInnerBeforeOuter?: boolean | undefined;
  /** Include non-output construction layer (default: true -> LightBurn T1 #F36926). */
  readonly includeConstruction?: boolean | undefined;
}

function escapeXmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeXmlText(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function sanitizeSvgId(value: string): string {
  const cleaned = value.trim().replace(/[^A-Za-z0-9_.-]+/g, '-');
  return cleaned.length > 0 ? cleaned : 'item';
}

interface SvgCoordFrame {
  readonly minX: number;
  readonly maxY: number;
  readonly marginMm: number;
  readonly digits: number;
}

function toSvgPoint(pt: Vec2, frame: SvgCoordFrame): readonly [number, number] {
  return [pt[0] - frame.minX + frame.marginMm, frame.maxY - pt[1] + frame.marginMm];
}

function fmtPt(pt: Vec2, frame: SvgCoordFrame): string {
  const [sx, sy] = toSvgPoint(pt, frame);
  return `${formatFixedNumber(sx, frame.digits)} ${formatFixedNumber(sy, frame.digits)}`;
}

function serializeContourToSvgElement(
  contour: Contour2D,
  frame: SvgCoordFrame,
  curveTolMm: number,
  diagnostics: ExportDiagnostic[],
): string | null {
  if (contour.curves.length === 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'DEGENERATE_CURVE_SKIPPED',
      contourId: contour.id,
      message: `Skipped empty contour "${contour.id}".`,
    });
    return null;
  }

  const idAttr = escapeXmlAttr(sanitizeSvgId(contour.id));
  const roleAttr = escapeXmlAttr(contour.role);

  // Pure analytic full circle -> native <circle> element
  if (contour.curves.length === 1 && contour.curves[0]!.kind === 'circle') {
    const circle = contour.curves[0]!;
    if (circle.radius <= 1e-9) {
      diagnostics.push({
        severity: 'warning',
        code: 'DEGENERATE_CURVE_SKIPPED',
        contourId: contour.id,
        message: `Skipped zero-radius circle contour "${contour.id}".`,
      });
      return null;
    }
    const [cx, cy] = toSvgPoint(circle.center, frame);
    const cxStr = formatFixedNumber(cx, frame.digits);
    const cyStr = formatFixedNumber(cy, frame.digits);
    const rStr = formatFixedNumber(circle.radius, frame.digits);
    return `    <circle id="${idAttr}" data-role="${roleAttr}" cx="${cxStr}" cy="${cyStr}" r="${rStr}"/>`;
  }

  const commands: string[] = [];
  let cursorCad: Vec2 | null = null;
  let pathStartCad: Vec2 | null = null;

  const ensureStart = (pt: Vec2): void => {
    if (cursorCad === null || dist2D(cursorCad, pt) > 1e-5) {
      commands.push(`M ${fmtPt(pt, frame)}`);
      if (pathStartCad === null) {
        pathStartCad = pt;
      }
    }
  };

  for (const curve of contour.curves) {
    switch (curve.kind) {
      case 'line': {
        if (dist2D(curve.start, curve.end) <= 1e-12) {
          continue;
        }
        ensureStart(curve.start);
        commands.push(`L ${fmtPt(curve.end, frame)}`);
        cursorCad = curve.end;
        break;
      }
      case 'arc': {
        if (curve.radius <= 1e-9 || Math.abs(curve.sweepAngle) <= 1e-12) {
          continue;
        }
        const startPt = curveStartPoint(curve);
        const endPt = curveEndPoint(curve);
        ensureStart(startPt);

        // CAD +Y-up -> SVG +Y-down reflects the plane, inverting sweep-flag:
        // CAD CCW (sweepAngle > 0) => SVG sweep-flag = 0; CAD CW (< 0) => sweep-flag = 1.
        const sweepFlag = curve.sweepAngle > 0 ? 0 : 1;
        const rStr = formatFixedNumber(curve.radius, frame.digits);

        // Full-circle arc must be split into two 180-deg A commands (never zero-chord A).
        if (Math.abs(Math.abs(curve.sweepAngle) - 2 * Math.PI) <= 1e-7) {
          const midAngle = curve.startAngle + curve.sweepAngle * 0.5;
          const midPt: Vec2 = [
            curve.center[0] + curve.radius * Math.cos(midAngle),
            curve.center[1] + curve.radius * Math.sin(midAngle),
          ];
          commands.push(`A ${rStr} ${rStr} 0 0 ${String(sweepFlag)} ${fmtPt(midPt, frame)}`);
          commands.push(`A ${rStr} ${rStr} 0 0 ${String(sweepFlag)} ${fmtPt(startPt, frame)}`);
          cursorCad = startPt;
        } else {
          const largeArcFlag = Math.abs(curve.sweepAngle) > Math.PI ? 1 : 0;
          commands.push(
            `A ${rStr} ${rStr} 0 ${String(largeArcFlag)} ${String(sweepFlag)} ${fmtPt(endPt, frame)}`,
          );
          cursorCad = endPt;
        }
        break;
      }
      case 'circle': {
        if (curve.radius <= 1e-9) {
          continue;
        }
        const p0: Vec2 = [curve.center[0] + curve.radius, curve.center[1]];
        const p1: Vec2 = [curve.center[0] - curve.radius, curve.center[1]];
        const rStr = formatFixedNumber(curve.radius, frame.digits);
        ensureStart(p0);
        commands.push(`A ${rStr} ${rStr} 0 0 0 ${fmtPt(p1, frame)}`);
        commands.push(`A ${rStr} ${rStr} 0 0 0 ${fmtPt(p0, frame)}`);
        cursorCad = p0;
        break;
      }
      case 'cubic-bezier': {
        ensureStart(curve.p0);
        commands.push(
          `C ${fmtPt(curve.p1, frame)} ${fmtPt(curve.p2, frame)} ${fmtPt(curve.p3, frame)}`,
        );
        cursorCad = curve.p3;
        break;
      }
      case 'bspline': {
        const pts = discretizeCurve(curve, curveTolMm);
        if (pts.length < 2) {
          continue;
        }
        ensureStart(pts[0]!);
        for (let i = 1; i < pts.length; i += 1) {
          commands.push(`L ${fmtPt(pts[i]!, frame)}`);
        }
        cursorCad = pts[pts.length - 1]!;
        break;
      }
      case 'polyline': {
        if (curve.points.length < 2) {
          continue;
        }
        ensureStart(curve.points[0]!);
        for (let i = 1; i < curve.points.length; i += 1) {
          commands.push(`L ${fmtPt(curve.points[i]!, frame)}`);
        }
        cursorCad = curve.points[curve.points.length - 1]!;
        if (curve.closed && dist2D(cursorCad, curve.points[0]!) > 1e-9) {
          commands.push(`L ${fmtPt(curve.points[0]!, frame)}`);
          cursorCad = curve.points[0]!;
        }
        break;
      }
    }
  }

  if (commands.length === 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'DEGENERATE_CURVE_SKIPPED',
      contourId: contour.id,
      message: `Contour "${contour.id}" had only degenerate zero-length curves.`,
    });
    return null;
  }

  if (contour.closed) {
    commands.push('Z');
  }

  const dAttr = commands.join(' ');
  return `    <path id="${idAttr}" data-role="${roleAttr}" d="${dAttr}"/>`;
}

/**
 * Serialize an `Export2DDocument` to a deterministic, timestamp-free 1:1 true-scale SVG
 * calibrated for LightBurn / RDWorks / Inkscape (ADR 008 §1, X-07, K-08).
 *
 * Guarantees:
 * - Explicit `width="<W>mm" height="<H>mm" viewBox="0 0 <W> <H>"`
 * - Baked CAD `+Y`-up to SVG `+Y`-down coordinates with zero `<g transform>` wrappers
 * - Inverted SVG arc `sweep-flag`
 * - Closed `Z` paths, normalized CCW outer / CW hole winding, and inner-holes-before-outer ordering
 */
export function exportToSvg(
  inputDoc: Export2DDocument,
  options?: SvgExportOptions,
  polygonKernel: Polygon2DKernel = createClipper2PolygonKernel(),
): Export2DResult {
  const palette = options?.palette ?? 'lightburn-default';
  const marginMm = options?.marginMm ?? 5.0;
  const strokeWidthMm =
    options?.strokeWidthMm ?? (palette === 'trotec-epilog' ? 0.01 : 0.05);
  const digits = options?.precisionDigits ?? getDefaultExportDigits(inputDoc.precisionProfile);
  const curveTolMm =
    options?.curveToleranceMm ?? getCurveApproxToleranceMm(inputDoc.precisionProfile);
  const orderInnerBeforeOuter = options?.orderInnerBeforeOuter ?? true;
  const includeConstruction = options?.includeConstruction ?? true;

  if (!Number.isFinite(marginMm) || marginMm < 0) {
    throw new RangeError(`marginMm must be a non-negative finite number, received ${String(marginMm)}`);
  }
  if (!Number.isFinite(strokeWidthMm) || strokeWidthMm <= 0) {
    throw new RangeError(
      `strokeWidthMm must be a positive finite number, received ${String(strokeWidthMm)}`,
    );
  }

  const diagnostics: ExportDiagnostic[] = [];
  let workingDoc = inputDoc;
  const compensation =
    options?.compensation !== undefined
      ? resolveMaterialCompensationConfig(options.compensation)
      : undefined;
  if (
    compensation !== undefined &&
    compensation.enabled &&
    !isIdentityCompensationScale(compensation.scale)
  ) {
    workingDoc = scaleExport2DDocument(
      workingDoc,
      compensation.scale[0],
      compensation.scale[1],
      compensation.anchor,
    );
  }
  if (options?.kerf !== undefined && options.kerf.kerfWidthMm > 0) {
    const kerfApplied = applyKerfCompensation(workingDoc, options.kerf, polygonKernel);
    workingDoc = kerfApplied.doc;
    diagnostics.push(...kerfApplied.diagnostics);
  }

  const filteredLayers: Layer2D[] = workingDoc.layers
    .filter((layer) => includeConstruction || layer.operation !== 'construction')
    .sort((a, b) => {
      const prioDiff = LAYER_CUT_PRIORITY[a.operation] - LAYER_CUT_PRIORITY[b.operation];
      if (prioDiff !== 0) return prioDiff;
      return a.name.localeCompare(b.name);
    });

  const bounds = computeDocumentBounds(filteredLayers, curveTolMm);
  const widthMm = Math.max(0, bounds.max[0] - bounds.min[0]) + 2 * marginMm;
  const heightMm = Math.max(0, bounds.max[1] - bounds.min[1]) + 2 * marginMm;
  const frame: SvgCoordFrame = {
    minX: bounds.min[0],
    maxY: bounds.max[1],
    marginMm,
    digits,
  };

  const wStr = formatFixedNumber(widthMm, digits);
  const hStr = formatFixedNumber(heightMm, digits);
  const swStr = formatFixedNumber(strokeWidthMm, Math.min(digits, 4));

  const compAttr =
    compensation !== undefined
      ? ` data-sjcad-compensation="${escapeXmlAttr(
          `${compensation.materialId}:${compensation.scale[0].toFixed(6)},${compensation.scale[1].toFixed(6)}:${compensation.provenance}${compensation.doubleCompensationBlocked ? ':blocked' : ''}`,
        )}"`
      : '';
  const lines: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${wStr}mm" height="${hStr}mm" viewBox="0 0 ${wStr} ${hStr}"${compAttr}>`,
  ];

  let contourCount = 0;
  let closedContourCount = 0;
  let totalPathLengthMm = 0;

  for (const layer of filteredLayers) {
    const strokeHex = layer.strokeHexOverride ?? getPaletteHex(layer.operation, palette);
    const normalizedContours = layer.contours.map((c) => normalizeContourWinding(c, curveTolMm));
    const orderedContours = orderInnerBeforeOuter
      ? sortContoursInnerBeforeOuter(normalizedContours)
      : normalizedContours;

    const groupId = escapeXmlAttr(
      `layer-${layer.operation}-${sanitizeSvgId(layer.name)}`,
    );
    const elements: string[] = [];
    for (const contour of orderedContours) {
      const el = serializeContourToSvgElement(contour, frame, curveTolMm, diagnostics);
      if (el !== null) {
        elements.push(el);
        contourCount += 1;
        if (contour.closed) {
          closedContourCount += 1;
        }
        totalPathLengthMm += computeContourLength(contour, curveTolMm);
      }
    }

    if (elements.length > 0) {
      lines.push(
        `  <g id="${groupId}" data-operation="${escapeXmlAttr(layer.operation)}" data-layer-name="${escapeXmlAttr(layer.name)}" stroke="${escapeXmlAttr(strokeHex)}" stroke-width="${swStr}" fill="none" stroke-linecap="round" stroke-linejoin="round">`,
      );
      lines.push(...elements);
      lines.push(`  </g>`);
    }
  }

  // Optional baked text annotations
  const annotations = (workingDoc.annotations ?? []).filter(
    (ann) => includeConstruction || ann.operation !== 'construction',
  );
  if (annotations.length > 0) {
    const grouped = new Map<OperationLayer, typeof annotations>();
    for (const ann of annotations) {
      const list = grouped.get(ann.operation);
      if (list !== undefined) {
        list.push(ann);
      } else {
        grouped.set(ann.operation, [ann]);
      }
    }
    const sortedOps = Array.from(grouped.keys()).sort(
      (a, b) => LAYER_CUT_PRIORITY[a] - LAYER_CUT_PRIORITY[b],
    );
    for (const op of sortedOps) {
      const color = getPaletteHex(op, palette);
      lines.push(
        `  <g id="annotations-${escapeXmlAttr(op)}" data-operation="${escapeXmlAttr(op)}" fill="${escapeXmlAttr(color)}" stroke="none">`,
      );
      for (const ann of grouped.get(op)!) {
        const [tx, ty] = toSvgPoint(ann.position, frame);
        const xStr = formatFixedNumber(tx, digits);
        const yStr = formatFixedNumber(ty, digits);
        const fsStr = formatFixedNumber(ann.heightMm, Math.min(digits, 4));
        lines.push(
          `    <text x="${xStr}" y="${yStr}" font-family="sans-serif" font-size="${fsStr}">${escapeXmlText(ann.text)}</text>`,
        );
      }
      lines.push(`  </g>`);
    }
  }

  lines.push(`</svg>`);

  return {
    content: `${lines.join('\n')}\n`,
    mimeType: 'image/svg+xml',
    diagnostics,
    stats: {
      contourCount,
      closedContourCount,
      totalPathLengthMm,
      boundingBoxMm: bounds,
    },
    ...(compensation !== undefined ? { compensation } : {}),
  };
}
