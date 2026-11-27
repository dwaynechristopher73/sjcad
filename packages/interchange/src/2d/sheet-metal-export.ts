import type { PrecisionProfileId, Vec2 } from '@sjcad/kernel';
import { exportToDxf, type DxfExportOptions } from './dxf-exporter.js';
import {
  computeDocumentBounds,
  getCurveApproxToleranceMm,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
  type Export2DResult,
  type Layer2D,
  type TextAnnotation2D,
} from './export-2d-ir.js';
import { signedPolygonArea } from './polygon-kernel.js';
import { exportToSvg, type SvgExportOptions } from './svg-exporter.js';

/** Structural bend-line contract satisfied by `@sjcad/kernel`'s `FlatPatternBendLine`. */
export interface SheetMetalFlatPatternBendLineInput {
  readonly bendId: string;
  readonly start: Vec2;
  readonly end: Vec2;
  readonly direction: 'up' | 'down';
  readonly bendAngleRad: number;
  readonly insideRadiusMm: number;
  readonly kFactor: number;
  readonly bendAllowanceMm: number;
  readonly bendDeductionMm: number;
  readonly ossbMm: number;
  readonly tangentLineA: readonly [Vec2, Vec2];
  readonly tangentLineB: readonly [Vec2, Vec2];
}

/** Structural hole-contour contract satisfied by `@sjcad/kernel`'s `FlatPatternHoleContour`. */
export type SheetMetalFlatPatternHoleInput =
  | { readonly kind: 'circle'; readonly id: string; readonly center: Vec2; readonly radiusMm: number }
  | { readonly kind: 'polygon'; readonly id: string; readonly vertices: readonly Vec2[] };

/**
 * Structural flat-pattern contract satisfied directly by `@sjcad/kernel`'s `SheetMetalFlatPattern`
 * with zero root-barrel coupling during parallel waves (ADR 012 / Wave 5 Track B).
 */
export interface SheetMetalFlatPatternInput {
  readonly partId: string;
  readonly partName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly thicknessMm: number;
  readonly outerContour: readonly Vec2[];
  readonly holeContours: readonly SheetMetalFlatPatternHoleInput[];
  readonly bendLines: readonly SheetMetalFlatPatternBendLineInput[];
  readonly totalFlatLengthXMm: number;
  readonly totalFlatWidthYMm: number;
  readonly flatAreaMm2: number;
}

/** Options controlling 2D manufacturing sheet conversion of a sheet-metal flat pattern. */
export interface SheetMetalExport2DOptions {
  /** Include bend tangent zone lines (`T1`, `T2`) on `'construction'` layer (default `true`). */
  readonly includeBendTangentLines?: boolean | undefined;
  /** Include bend callout text annotations (`UP 90.0° R2.0`) on `'construction'` layer (default `true`). */
  readonly includeBendCallouts?: boolean | undefined;
  /** Annotation text height in mm (default `3.0`). */
  readonly calloutTextHeightMm?: number | undefined;
}

function polygonToCurves(vertices: readonly Vec2[], expectCcw: boolean): Curve2D[] {
  const pts = [...vertices];
  const area = signedPolygonArea(pts);
  if ((expectCcw && area < 0) || (!expectCcw && area > 0)) {
    pts.reverse();
  }
  const curves: Curve2D[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const start = pts[i]!;
    const end = pts[(i + 1) % pts.length]!;
    if (Math.hypot(end[0] - start[0], end[1] - start[1]) > 1e-9) {
      curves.push({ kind: 'line', start, end });
    }
  }
  return curves;
}

/**
 * Convert a sheet-metal 2D flat pattern into a canonical `Export2DDocument` with semantic layers:
 * - `'cut'`: closed CCW outer contour + CW hole/cutout contours (inner-before-outer ready)
 * - `'crease'`: open bend centerlines tagged with bend angle, direction, inside radius, K-factor, BA/BD
 * - `'construction'`: bend tangent zone lines (`T1`, `T2`) + `UP/DOWN <deg>° R<r>` bend callouts
 */
export function sheetMetalFlatPatternToExport2D(
  flatPattern: SheetMetalFlatPatternInput,
  options?: SheetMetalExport2DOptions,
): Export2DDocument {
  if (flatPattern.outerContour.length < 3) {
    throw new RangeError('Sheet-metal flat pattern requires an outerContour with at least 3 vertices');
  }

  const includeTangents = options?.includeBendTangentLines ?? true;
  const includeCallouts = options?.includeBendCallouts ?? true;
  const calloutHeightMm = options?.calloutTextHeightMm ?? 3.0;

  const outerId = `${flatPattern.partId}:outer`;
  const cutContours: Contour2D[] = [
    {
      id: outerId,
      role: 'outer',
      closed: true,
      nestingDepth: 0,
      curves: polygonToCurves(flatPattern.outerContour, true),
      metadata: {
        partId: flatPattern.partId,
        thicknessMm: flatPattern.thicknessMm,
      },
    },
  ];

  for (const hole of flatPattern.holeContours) {
    if (hole.kind === 'circle') {
      cutContours.push({
        id: `${flatPattern.partId}:hole:${hole.id}`,
        role: 'hole',
        closed: true,
        nestingDepth: 1,
        parentContourId: outerId,
        curves: [{ kind: 'circle', center: hole.center, radius: hole.radiusMm }],
      });
    } else if (hole.vertices.length >= 3) {
      cutContours.push({
        id: `${flatPattern.partId}:hole:${hole.id}`,
        role: 'hole',
        closed: true,
        nestingDepth: 1,
        parentContourId: outerId,
        curves: polygonToCurves(hole.vertices, false),
      });
    }
  }

  const creaseContours: Contour2D[] = [];
  const constructionContours: Contour2D[] = [];
  const annotations: TextAnnotation2D[] = [];

  for (const bend of flatPattern.bendLines) {
    const angleDeg = Number(((bend.bendAngleRad * 180) / Math.PI).toFixed(3));
    creaseContours.push({
      id: `${flatPattern.partId}:bend:${bend.bendId}`,
      role: 'open',
      closed: false,
      nestingDepth: 0,
      curves: [{ kind: 'line', start: bend.start, end: bend.end }],
      metadata: {
        bendId: bend.bendId,
        direction: bend.direction,
        angleDeg,
        insideRadiusMm: bend.insideRadiusMm,
        kFactor: Number(bend.kFactor.toFixed(6)),
        bendAllowanceMm: Number(bend.bendAllowanceMm.toFixed(6)),
        bendDeductionMm: Number(bend.bendDeductionMm.toFixed(6)),
        ossbMm: Number(bend.ossbMm.toFixed(6)),
      },
    });

    if (includeTangents) {
      constructionContours.push(
        {
          id: `${flatPattern.partId}:bend:${bend.bendId}:t1`,
          role: 'open',
          closed: false,
          nestingDepth: 0,
          curves: [{ kind: 'line', start: bend.tangentLineA[0], end: bend.tangentLineA[1] }],
        },
        {
          id: `${flatPattern.partId}:bend:${bend.bendId}:t2`,
          role: 'open',
          closed: false,
          nestingDepth: 0,
          curves: [{ kind: 'line', start: bend.tangentLineB[0], end: bend.tangentLineB[1] }],
        },
      );
    }

    if (includeCallouts) {
      const midX = 0.5 * (bend.start[0] + bend.end[0]);
      const midY = 0.5 * (bend.start[1] + bend.end[1]);
      const dirLabel = bend.direction === 'up' ? 'UP' : 'DOWN';
      const angleStr = ((bend.bendAngleRad * 180) / Math.PI).toFixed(1);
      const rStr = bend.insideRadiusMm.toFixed(1);
      annotations.push({
        text: `${dirLabel} ${angleStr}° R${rStr}`,
        position: [midX, midY],
        heightMm: calloutHeightMm,
        rotationRad: Math.atan2(bend.end[1] - bend.start[1], bend.end[0] - bend.start[0]),
        operation: 'construction',
      });
    }
  }

  const layers: Layer2D[] = [
    { operation: 'cut', name: 'CUT', contours: cutContours },
  ];
  if (creaseContours.length > 0) {
    layers.push({ operation: 'crease', name: 'BEND_LINES', contours: creaseContours });
  }
  if (constructionContours.length > 0) {
    layers.push({
      operation: 'construction',
      name: 'BEND_TANGENTS',
      contours: constructionContours,
    });
  }

  const bounds = computeDocumentBounds(
    layers,
    getCurveApproxToleranceMm(flatPattern.precisionProfile),
  );

  return {
    name: `${flatPattern.partName} Flat Pattern`,
    precisionProfile: flatPattern.precisionProfile,
    units: 'mm',
    bounds,
    layers,
    ...(annotations.length > 0 ? { annotations } : {}),
  };
}

/** Export a sheet-metal flat pattern directly to deterministic 1:1 mm DXF (`AC1015` default, `K-08`). */
export function exportSheetMetalFlatPatternDxf(
  flatPattern: SheetMetalFlatPatternInput,
  dxfOptions?: DxfExportOptions,
  export2DOptions?: SheetMetalExport2DOptions,
): Export2DResult {
  const doc = sheetMetalFlatPatternToExport2D(flatPattern, export2DOptions);
  return exportToDxf(doc, {
    version: 'AC1015',
    splineMode: 'native',
    outputUnits: 'mm',
    ...dxfOptions,
  });
}

/** Export a sheet-metal flat pattern directly to deterministic 1:1 mm SVG (`K-08`). */
export function exportSheetMetalFlatPatternSvg(
  flatPattern: SheetMetalFlatPatternInput,
  svgOptions?: SvgExportOptions,
  export2DOptions?: SheetMetalExport2DOptions,
): Export2DResult {
  const doc = sheetMetalFlatPatternToExport2D(flatPattern, export2DOptions);
  return exportToSvg(doc, svgOptions);
}
