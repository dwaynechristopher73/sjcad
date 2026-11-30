import type { Vec2 } from '@sjcad/kernel';
import { createClipper2PolygonKernel } from './clipper2-polygon-kernel.js';
import { exportToDxf, type DxfExportOptions } from './dxf-exporter.js';
import {
  computeCurvesBounds,
  computeDocumentBounds,
  discretizeContour,
  discretizeCurve,
  dist2D,
  getCurveApproxToleranceMm,
  polygonToContour2D,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
  type Export2DResult,
  type ExportDiagnostic,
  type KerfCompensationOptions,
  type Layer2D,
} from './export-2d-ir.js';
import { applyKerfCompensation } from './kerf-library.js';
import {
  ensurePolygonWinding,
  type Bounds2D,
  type Polygon2DKernel,
} from './polygon-kernel.js';
import { exportToSvg, type SvgExportOptions } from './svg-exporter.js';

/** Reference Trotec Speedy 400 laser bed envelope (REFERENCE-SPECS.md §4.1, OWNER-INPUTS.md §2). */
export const DEFAULT_LASER_BED_MM = Object.freeze({
  widthMm: 1016,
  heightMm: 610,
});

/** Options for split-and-register tiled export when a part exceeds the laser bed (OR-10). */
export interface TiledExportOptions {
  /** Machine bed X travel in mm (default: 1016 mm). */
  readonly bedWidthMm?: number | undefined;
  /** Machine bed Y travel in mm (default: 610 mm). */
  readonly bedHeightMm?: number | undefined;
  /** Shared overlap strip between adjacent tiles for pass-through registration in mm (default: 20 mm). */
  readonly overlapMm?: number | undefined;
  /** Uniform safety margin kept inside each tile's bed envelope in mm (default: 5 mm). */
  readonly tileMarginMm?: number | undefined;
  /** Overall arm length of each cross-hair registration mark in mm (default: 6 mm). */
  readonly registrationMarkSizeMm?: number | undefined;
  /** Emit cross-hair registration marks on the `construction` layer (default: true). */
  readonly includeRegistrationMarks?: boolean | undefined;
  /** Optional kerf applied once to the full sheet prior to tiling (prevents fake seam kerf). */
  readonly kerf?: KerfCompensationOptions | undefined;
  /** Per-tile SVG export options (kerf is handled globally before tiling). */
  readonly svgOptions?: Omit<SvgExportOptions, 'kerf'> | undefined;
  /** Per-tile DXF export options (kerf is handled globally before tiling). */
  readonly dxfOptions?: Omit<DxfExportOptions, 'kerf'> | undefined;
}

export interface ExportTile {
  readonly tileIndex: number;
  readonly row: number;
  readonly col: number;
  readonly totalRows: number;
  readonly totalCols: number;
  /** Tile clipping window in original global CAD mm coordinates. */
  readonly globalWindowMm: Bounds2D;
  /** Global CAD mm coordinates of all registration cross-hairs emitted on this tile. */
  readonly registrationPointsGlobalMm: readonly Vec2[];
  /** Local tile-space mm coordinates (shifted by -globalWindowMm.min) of registration cross-hairs. */
  readonly registrationPointsLocalMm: readonly Vec2[];
  readonly tileDocument: Export2DDocument;
  readonly svg: Export2DResult;
  readonly dxf: Export2DResult;
}

export interface TiledExportResult {
  readonly exceededBed: boolean;
  readonly bedWidthMm: number;
  readonly bedHeightMm: number;
  readonly totalRows: number;
  readonly totalCols: number;
  readonly tiles: readonly ExportTile[];
  readonly diagnostics: readonly ExportDiagnostic[];
}

function boundsOverlap(a: Bounds2D, b: Bounds2D): boolean {
  return (
    a.max[0] >= b.min[0] - 1e-9 &&
    a.min[0] <= b.max[0] + 1e-9 &&
    a.max[1] >= b.min[1] - 1e-9 &&
    a.min[1] <= b.max[1] + 1e-9
  );
}

function boundsContainedIn(inner: Bounds2D, outer: Bounds2D): boolean {
  return (
    inner.min[0] >= outer.min[0] - 1e-9 &&
    inner.max[0] <= outer.max[0] + 1e-9 &&
    inner.min[1] >= outer.min[1] - 1e-9 &&
    inner.max[1] <= outer.max[1] + 1e-9
  );
}

function translatePoint(pt: Vec2, dx: number, dy: number): Vec2 {
  return [pt[0] + dx, pt[1] + dy];
}

function translateCurve(curve: Curve2D, dx: number, dy: number): Curve2D {
  switch (curve.kind) {
    case 'line':
      return {
        kind: 'line',
        start: translatePoint(curve.start, dx, dy),
        end: translatePoint(curve.end, dx, dy),
      };
    case 'arc':
      return {
        ...curve,
        center: translatePoint(curve.center, dx, dy),
      };
    case 'circle':
      return {
        ...curve,
        center: translatePoint(curve.center, dx, dy),
      };
    case 'cubic-bezier':
      return {
        kind: 'cubic-bezier',
        p0: translatePoint(curve.p0, dx, dy),
        p1: translatePoint(curve.p1, dx, dy),
        p2: translatePoint(curve.p2, dx, dy),
        p3: translatePoint(curve.p3, dx, dy),
      };
    case 'bspline':
      return {
        ...curve,
        poles: curve.poles.map((p) => translatePoint(p, dx, dy)),
      };
    case 'polyline':
      return {
        kind: 'polyline',
        points: curve.points.map((p) => translatePoint(p, dx, dy)),
        closed: curve.closed,
      };
  }
}

/** Exact Liang-Barsky segment clipping against an axis-aligned 2D rectangle. */
function clipLineSegmentToBox(a: Vec2, b: Vec2, box: Bounds2D): readonly [Vec2, Vec2] | null {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;

  const p = [-dx, dx, -dy, dy];
  const q = [
    a[0] - box.min[0],
    box.max[0] - a[0],
    a[1] - box.min[1],
    box.max[1] - a[1],
  ];

  for (let i = 0; i < 4; i += 1) {
    const pi = p[i]!;
    const qi = q[i]!;
    if (Math.abs(pi) <= 1e-15) {
      if (qi < -1e-9) return null;
    } else {
      const r = qi / pi;
      if (pi < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  if (t1 < t0) {
    return null;
  }
  const p0: Vec2 = [a[0] + t0 * dx, a[1] + t0 * dy];
  const p1: Vec2 = [a[0] + t1 * dx, a[1] + t1 * dy];
  if (dist2D(p0, p1) <= 1e-9) {
    return null;
  }
  return [p0, p1];
}

function buildRegistrationCrosshairContours(
  markIndex: number,
  center: Vec2,
  sizeMm: number,
): readonly Contour2D[] {
  const half = sizeMm * 0.5;
  const targetRadius = Math.max(0.5, sizeMm * 0.25);
  return [
    {
      id: `reg-mark-${String(markIndex)}-h`,
      role: 'mark',
      closed: false,
      nestingDepth: 0,
      curves: [
        {
          kind: 'line',
          start: [center[0] - half, center[1]],
          end: [center[0] + half, center[1]],
        },
      ],
    },
    {
      id: `reg-mark-${String(markIndex)}-v`,
      role: 'mark',
      closed: false,
      nestingDepth: 0,
      curves: [
        {
          kind: 'line',
          start: [center[0], center[1] - half],
          end: [center[0], center[1] + half],
        },
      ],
    },
    {
      id: `reg-mark-${String(markIndex)}-ring`,
      role: 'mark',
      closed: true,
      nestingDepth: 0,
      curves: [
        {
          kind: 'circle',
          center,
          radius: targetRadius,
        },
      ],
    },
  ];
}

const MAX_AXIS_TILES = 10_000;

function computeAxisWindows(
  minVal: number,
  maxVal: number,
  usableSpan: number,
  overlap: number,
): readonly (readonly [number, number])[] {
  const totalSpan = maxVal - minVal;
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || !Number.isFinite(totalSpan)) {
    throw new RangeError(`Document bounds must be finite, received [${String(minVal)}, ${String(maxVal)}].`);
  }
  if (totalSpan <= usableSpan + 1e-9) {
    return [[minVal, maxVal]];
  }
  const step = usableSpan - overlap;
  const count = 1 + Math.ceil((totalSpan - usableSpan) / step);
  if (!Number.isFinite(count) || count > MAX_AXIS_TILES) {
    throw new RangeError(`Tiled export requires ${String(count)} tiles along one axis (limit ${String(MAX_AXIS_TILES)}).`);
  }
  const windows: (readonly [number, number])[] = [];
  for (let i = 0; i < count; i += 1) {
    const start = minVal + i * step;
    const end = Math.min(maxVal, start + usableSpan);
    windows.push([start, end]);
    if (end >= maxVal - 1e-9) {
      break;
    }
  }
  return windows;
}

/**
 * Deterministically split an `Export2DDocument` into bed-fitting tiles with shared overlap
 * zones and indexed cross-hair registration marks on the `construction` layer (OR-10).
 *
 * Designed for long leathercraft straps (e.g. size 34–60 belts up to 1714.5 mm on a 1016 × 610 mm laser bed).
 */
export function exportTiled2D(
  inputDoc: Export2DDocument,
  options?: TiledExportOptions,
  polygonKernel: Polygon2DKernel = createClipper2PolygonKernel(),
): TiledExportResult {
  const bedWidthMm = options?.bedWidthMm ?? DEFAULT_LASER_BED_MM.widthMm;
  const bedHeightMm = options?.bedHeightMm ?? DEFAULT_LASER_BED_MM.heightMm;
  const overlapMm = options?.overlapMm ?? 20;
  const tileMarginMm = options?.tileMarginMm ?? 5;
  const registrationMarkSizeMm = options?.registrationMarkSizeMm ?? 6;
  const includeRegistrationMarks = options?.includeRegistrationMarks ?? true;

  if (!Number.isFinite(bedWidthMm) || bedWidthMm <= 0 || !Number.isFinite(bedHeightMm) || bedHeightMm <= 0) {
    throw new RangeError(
      `Bed dimensions must be positive finite numbers, received ${String(bedWidthMm)} x ${String(bedHeightMm)}`,
    );
  }
  if (!Number.isFinite(overlapMm) || overlapMm < 0) {
    throw new RangeError(`overlapMm must be non-negative, received ${String(overlapMm)}`);
  }
  if (!Number.isFinite(tileMarginMm) || tileMarginMm < 0) {
    throw new RangeError(`tileMarginMm must be non-negative, received ${String(tileMarginMm)}`);
  }

  const usableWidth = bedWidthMm - 2 * tileMarginMm;
  const usableHeight = bedHeightMm - 2 * tileMarginMm;
  if (usableWidth <= overlapMm || usableHeight <= overlapMm) {
    throw new RangeError(
      `Usable bed size (${String(usableWidth)} x ${String(usableHeight)} mm) must exceed overlapMm (${String(overlapMm)} mm).`,
    );
  }

  const diagnostics: ExportDiagnostic[] = [];
  let workingDoc = inputDoc;
  if (options?.kerf !== undefined && options.kerf.kerfWidthMm > 0) {
    const kerfApplied = applyKerfCompensation(workingDoc, options.kerf, polygonKernel);
    workingDoc = kerfApplied.doc;
    diagnostics.push(...kerfApplied.diagnostics);
  }

  const chordTolMm = getCurveApproxToleranceMm(workingDoc.precisionProfile);
  const fullBounds = computeDocumentBounds(workingDoc.layers, chordTolMm);
  const xWindows = computeAxisWindows(fullBounds.min[0], fullBounds.max[0], usableWidth, overlapMm);
  const yWindows = computeAxisWindows(fullBounds.min[1], fullBounds.max[1], usableHeight, overlapMm);

  const totalCols = xWindows.length;
  const totalRows = yWindows.length;
  const exceededBed = totalCols > 1 || totalRows > 1;

  if (exceededBed) {
    diagnostics.push({
      severity: 'info',
      code: 'TILE_PART_EXCEEDS_BED',
      message: `Document bounds (${(fullBounds.max[0] - fullBounds.min[0]).toFixed(2)} x ${(fullBounds.max[1] - fullBounds.min[1]).toFixed(2)} mm) exceed usable bed (${usableWidth.toFixed(2)} x ${usableHeight.toFixed(2)} mm); split into ${String(totalCols)} x ${String(totalRows)} tiles with ${String(overlapMm)} mm overlap.`,
    });
  }

  const tiles: ExportTile[] = [];
  let tileIndex = 0;

  for (let row = 0; row < totalRows; row += 1) {
    const [wy0, wy1] = yWindows[row]!;
    for (let col = 0; col < totalCols; col += 1) {
      const [wx0, wx1] = xWindows[col]!;
      const globalWindow: Bounds2D = {
        min: [wx0, wy0],
        max: [wx1, wy1],
      };

      const shiftX = -wx0;
      const shiftY = -wy0;
      const tileLayers: Layer2D[] = [];

      for (const layer of workingDoc.layers) {
        const tileContours: Contour2D[] = [];

        for (const contour of layer.contours) {
          const cBounds = computeCurvesBounds(contour.curves, chordTolMm);
          if (cBounds === null || !boundsOverlap(cBounds, globalWindow)) {
            continue;
          }

          // Completely inside tile window => preserve exact analytic primitives
          if (boundsContainedIn(cBounds, globalWindow)) {
            tileContours.push({
              ...contour,
              curves: contour.curves.map((c) => translateCurve(c, shiftX, shiftY)),
            });
            continue;
          }

          if (contour.closed && contour.role !== 'open' && contour.role !== 'mark') {
            const ring = discretizeContour(contour, Math.min(chordTolMm, 0.01));
            if (ring.length < 3) continue;
            const wantCcw = contour.role === 'outer' || (contour.role !== 'hole' && contour.nestingDepth % 2 === 0);
            const clipped = polygonKernel.rectClip(globalWindow, [ensurePolygonWinding(ring, true)]);
            for (let k = 0; k < clipped.length; k += 1) {
              const oriented = ensurePolygonWinding(clipped[k]!, wantCcw);
              const shifted = oriented.map((p) => translatePoint(p, shiftX, shiftY));
              const id = clipped.length === 1 ? `${contour.id}-t${String(tileIndex)}` : `${contour.id}-t${String(tileIndex)}-${String(k)}`;
              tileContours.push(
                polygonToContour2D(id, shifted, contour.role, contour.nestingDepth, contour.parentContourId),
              );
            }
          } else {
            // Open curve/line clipping via Liang-Barsky
            const clippedCurves: Curve2D[] = [];
            for (const curve of contour.curves) {
              const pts = discretizeCurve(curve, chordTolMm);
              for (let i = 1; i < pts.length; i += 1) {
                const seg = clipLineSegmentToBox(pts[i - 1]!, pts[i]!, globalWindow);
                if (seg !== null) {
                  clippedCurves.push({
                    kind: 'line',
                    start: translatePoint(seg[0], shiftX, shiftY),
                    end: translatePoint(seg[1], shiftX, shiftY),
                  });
                }
              }
            }
            if (clippedCurves.length > 0) {
              tileContours.push({
                ...contour,
                id: `${contour.id}-t${String(tileIndex)}`,
                closed: false,
                curves: clippedCurves,
              });
            }
          }
        }

        if (tileContours.length > 0) {
          tileLayers.push({
            ...layer,
            contours: tileContours,
          });
        }
      }

      // Compute deterministic shared registration marks in overlap bands with adjacent tiles
      const regGlobal: Vec2[] = [];
      if (exceededBed && includeRegistrationMarks) {
        const yLow = wy0 + (wy1 - wy0) * 0.25;
        const yHigh = wy0 + (wy1 - wy0) * 0.75;
        const xLow = wx0 + (wx1 - wx0) * 0.25;
        const xHigh = wx0 + (wx1 - wx0) * 0.75;

        // Shared left overlap seam with col - 1
        if (col > 0) {
          const prevX1 = xWindows[col - 1]![1];
          const seamX = 0.5 * (wx0 + prevX1);
          regGlobal.push([seamX, yLow], [seamX, yHigh]);
        }
        // Shared right overlap seam with col + 1
        if (col + 1 < totalCols) {
          const nextX0 = xWindows[col + 1]![0];
          const seamX = 0.5 * (nextX0 + wx1);
          regGlobal.push([seamX, yLow], [seamX, yHigh]);
        }
        // Shared bottom overlap seam with row - 1
        if (row > 0) {
          const prevY1 = yWindows[row - 1]![1];
          const seamY = 0.5 * (wy0 + prevY1);
          regGlobal.push([xLow, seamY], [xHigh, seamY]);
        }
        // Shared top overlap seam with row + 1
        if (row + 1 < totalRows) {
          const nextY0 = yWindows[row + 1]![0];
          const seamY = 0.5 * (nextY0 + wy1);
          regGlobal.push([xLow, seamY], [xHigh, seamY]);
        }
      }

      const regLocal: Vec2[] = regGlobal.map((pt) => translatePoint(pt, shiftX, shiftY));

      if (regLocal.length > 0) {
        const regContours: Contour2D[] = [];
        for (let m = 0; m < regLocal.length; m += 1) {
          regContours.push(
            ...buildRegistrationCrosshairContours(m, regLocal[m]!, registrationMarkSizeMm),
          );
        }
        const existingConstructionIdx = tileLayers.findIndex(
          (l) => l.operation === 'construction',
        );
        if (existingConstructionIdx >= 0) {
          const existing = tileLayers[existingConstructionIdx]!;
          tileLayers[existingConstructionIdx] = {
            ...existing,
            contours: [...existing.contours, ...regContours],
          };
        } else {
          tileLayers.push({
            operation: 'construction',
            name: 'REGISTRATION',
            contours: regContours,
          });
        }
      }

      const tileBounds = computeDocumentBounds(tileLayers, chordTolMm);
      const tileDoc: Export2DDocument = {
        name: `${workingDoc.name}-tile-${String(row)}-${String(col)}`,
        precisionProfile: workingDoc.precisionProfile,
        units: 'mm',
        bounds: tileBounds,
        layers: tileLayers,
        sourceFeatureIds: workingDoc.sourceFeatureIds,
      };

      const svg = exportToSvg(
        tileDoc,
        {
          marginMm: tileMarginMm,
          includeConstruction: true,
          ...options?.svgOptions,
        },
        polygonKernel,
      );

      const dxf = exportToDxf(
        tileDoc,
        {
          version: 'AC1015',
          includeConstruction: true,
          ...options?.dxfOptions,
        },
        polygonKernel,
      );

      tiles.push({
        tileIndex,
        row,
        col,
        totalRows,
        totalCols,
        globalWindowMm: globalWindow,
        registrationPointsGlobalMm: regGlobal,
        registrationPointsLocalMm: regLocal,
        tileDocument: tileDoc,
        svg,
        dxf,
      });

      tileIndex += 1;
    }
  }

  return {
    exceededBed,
    bedWidthMm,
    bedHeightMm,
    totalRows,
    totalCols,
    tiles,
    diagnostics,
  };
}
