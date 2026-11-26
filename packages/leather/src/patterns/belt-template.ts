/**
 * Configurable leather belt feature library & split-and-register tiled export (`OR-09`, `OR-10`, `LG-1`).
 *
 * One parametric engine driving all owner widths (`25.4, 30, 31.75, 35, 38.1, 40 mm`),
 * full US (`26–60 in`) & EU (`70–130 cm`) size runs (`L = F + S + T`, `A = (n - 1) * p`),
 * dual presets (`dress` & `heavy-gun`), 3 sizing hole shapes, 3+custom tip shapes,
 * 3+custom keeper layouts, optional `OR-06` laminated + thin steel core, and `OR-10`
 * laser-bed tiling (`1016 × 610 mm` Trotec Speedy 400 default via `@sjcad/interchange`).
 */

import {
  createClipper2PolygonKernel,
  DEFAULT_LASER_BED_MM,
  ensurePolygonWinding,
  exportTiled2D,
  type Export2DDocument,
  type Polygon2DKernel,
  type TiledExportOptions,
  type TiledExportResult,
} from '@sjcad/interchange';
import {
  generateStitchLine,
  MACHINE_SPI_PRESETS,
  MM_PER_INCH,
  type GeneratedStitchLine,
  type Point2D,
  type StitchPitchSource,
} from '../stitch-line.js';
import {
  buildLaminatedPatternStack,
  type LaminatedCoreLayerInput,
  type LaminatedLeatherLayerInput,
  type LaminatedPatternStackResult,
} from './laminated-layers.js';
import {
  DEFAULT_LEATHER_LAYER_MAPPING,
  LeatherPatternError,
  leatherPatternToExport2DDocument,
  type AlignmentNotch,
  type FoldCreaseSegment,
  type HardwareMarker,
  type LeatherPattern2D,
  type PatternStitchLine,
} from './pattern-schema.js';
import { createHardwareMarkerFromPreset, evaluateSkivingZone } from './skiving-and-hardware.js';

/** Owner stocked belt widths in canonical mm (`OWNER-INPUTS.md` §3.2). */
export const OWNER_BELT_WIDTHS_MM = Object.freeze([
  25.4, // 1.00 in
  30.0,
  31.75, // 1.25 in
  35.0,
  38.1, // 1.50 in
  40.0,
] as const);

export const US_BELT_SIZES_IN = Object.freeze([
  26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60,
] as const);

export const EU_BELT_SIZES_CM = Object.freeze([
  70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130,
] as const);

export type BeltSizeSystem = 'US' | 'EU';
export type BeltStylePreset = 'dress' | 'heavy-gun';
export type BeltHoleShape = 'oval-teardrop' | 'round-3-16' | 'round-5-32';
export type BeltTipShape = 'english-point' | 'round' | 'trapezoid' | 'custom';
export type BeltKeeperLayout =
  | 'fixed-stitched'
  | 'fixed-between-fasteners'
  | 'floating-only'
  | 'custom';

/** Custom tip profile callback: returns ordered boundary points from `[0, -w/2]` around tip to `[0, +w/2]`. */
export type CustomBeltTipProfileFn = (
  widthMm: number,
  tipProfileLengthMm: number,
) => readonly Point2D[];

export interface BeltLaminateOptions {
  readonly face: LaminatedLeatherLayerInput;
  readonly liner: LaminatedLeatherLayerInput;
  readonly core?: LaminatedCoreLayerInput | undefined;
}

export interface BeltPatternSpec {
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  readonly sizeSystem: BeltSizeSystem;
  /** US waist size in inches (`26–60`) or EU size in cm (`70–130`). */
  readonly sizeValue: number;
  /** Belt strap width in mm (e.g. `25.4, 30, 31.75, 35, 38.1, 40`). */
  readonly widthMm: number;
  readonly stylePreset: BeltStylePreset;
  readonly holeShape?: BeltHoleShape | undefined;
  readonly tipShape?: BeltTipShape | undefined;
  readonly customTipProfile?: CustomBeltTipProfileFn | undefined;
  /** Local tip points from `[0, -w/2]` around tip to `[0, +w/2]` when `tipShape === 'custom'`. */
  readonly customTipPoints?: readonly Point2D[] | undefined;
  readonly keeperLayout?: BeltKeeperLayout | undefined;
  /** Custom keeper center distance from buckle fold in mm when `keeperLayout === 'custom'`. */
  readonly customKeeperOffsetMm?: number | undefined;
  /** Override hole count `n` (defaults: `5` dress, `7` heavy-gun). */
  readonly holeCount?: number | undefined;
  /** Override hole pitch `p` in mm (defaults: `25.4` US dress, `25.0` EU dress, `19.05` heavy-gun). */
  readonly holePitchMm?: number | undefined;
  /** Override buckle-fold allowance `F` in mm (defaults: `50.8` US, `50.0` EU). */
  readonly buckleFoldAllowanceMm?: number | undefined;
  /** Override center-hole-to-tip length `T` in mm (defaults: `139.7` US, `150.0` EU). */
  readonly tipLengthMm?: number | undefined;
  /** Override stitch-line edge margin in mm (defaults: `3.25` dress, `4.25` heavy-gun). */
  readonly stitchEdgeMarginMm?: number | undefined;
  /** Override stitch pitch (defaults to machine SPI: `6` dress, `5` heavy-gun). */
  readonly stitchPitch?: StitchPitchSource | undefined;
  /** Nominal leather thickness in mm (default `3.6` dress, `5.5` heavy-gun; overridden by laminate if set). */
  readonly leatherThicknessMm?: number | undefined;
  /** Optional `OR-06` double-layer + spring-steel/stainless core lamination. */
  readonly laminate?: BeltLaminateOptions | undefined;
}

export interface BeltBuildResult {
  readonly primaryPattern: LeatherPattern2D;
  /** Floating or separate keeper strip pattern (emitted for all keeper layouts). */
  readonly keeperPattern: LeatherPattern2D;
  /** All output patterns (primary + keeper, or laminate layers + keeper when laminated). */
  readonly patterns: readonly LeatherPattern2D[];
  readonly laminateStack?: LaminatedPatternStackResult | undefined;
  readonly sizeMmS: number;
  readonly buckleFoldMmF: number;
  readonly tipLengthMmT: number;
  readonly cutLengthMmL: number;
  readonly adjustmentSpanMmA: number;
  readonly holeCount: number;
  readonly holePitchMm: number;
  readonly holePositionsXMm: readonly number[];
  readonly centerHoleXMm: number;
  readonly keeperCenterXMm: number | null;
  readonly stitchLine: GeneratedStitchLine;
}

export interface BeltTiledExportResult {
  readonly belt: BeltBuildResult;
  readonly document: Export2DDocument;
  readonly tiled: TiledExportResult;
}

function resolveHoleDimensions(shape: BeltHoleShape): {
  readonly preset: 'custom-oblong' | 'custom-round';
  readonly primaryDiameterMm: number;
  readonly slotLengthMm?: number | undefined;
} {
  switch (shape) {
    case 'oval-teardrop':
      return { preset: 'custom-oblong', primaryDiameterMm: 3.5, slotLengthMm: 5.0 };
    case 'round-3-16':
      return { preset: 'custom-round', primaryDiameterMm: (3 / 16) * MM_PER_INCH };
    case 'round-5-32':
      return { preset: 'custom-round', primaryDiameterMm: (5 / 32) * MM_PER_INCH };
  }
}

function buildTipPoints(
  tipShape: BeltTipShape,
  widthMm: number,
  tipProfileLen: number,
  customFn?: CustomBeltTipProfileFn,
  customPts?: readonly Point2D[],
): readonly Point2D[] {
  const halfW = widthMm * 0.5;
  if (tipShape === 'custom') {
    const raw = customFn !== undefined ? customFn(widthMm, tipProfileLen) : customPts;
    if (raw === undefined || raw.length < 3) {
      throw new LeatherPatternError(
        'INVALID_TEMPLATE_PARAMS',
        'Custom belt tip requires customTipProfile callback or customTipPoints with >= 3 points.',
      );
    }
    return raw;
  }

  if (tipShape === 'round') {
    const r = halfW;
    const steps = 20;
    const pts: Point2D[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const ang = -Math.PI * 0.5 + (Math.PI * i) / steps;
      pts.push([r * Math.cos(ang), r * Math.sin(ang)]);
    }
    return pts;
  }

  if (tipShape === 'trapezoid') {
    const tipHalfW = halfW * 0.45;
    return [
      [0, -halfW],
      [tipProfileLen, -tipHalfW],
      [tipProfileLen, tipHalfW],
      [0, halfW],
    ];
  }

  // Default `'english-point'`: smooth convex Gothic/English ogive point of length ~0.9*width
  const pts: Point2D[] = [[0, -halfW]];
  const curveSteps = 8;
  // Lower flank from (0, -halfW) to (tipProfileLen, 0) via quadratic Bezier bulge
  const ctrlX = tipProfileLen * 0.55;
  const ctrlY = -halfW * 0.85;
  for (let i = 1; i <= curveSteps; i += 1) {
    const t = i / curveSteps;
    const mt = 1 - t;
    const x = mt * mt * 0 + 2 * mt * t * ctrlX + t * t * tipProfileLen;
    const y = mt * mt * -halfW + 2 * mt * t * ctrlY + t * t * 0;
    pts.push([x, y]);
  }
  // Upper flank from (tipProfileLen, 0) to (0, +halfW)
  for (let i = 1; i <= curveSteps; i += 1) {
    const t = i / curveSteps;
    const mt = 1 - t;
    const x = mt * mt * tipProfileLen + 2 * mt * t * ctrlX + t * t * 0;
    const y = mt * mt * 0 + 2 * mt * t * -ctrlY + t * t * halfW;
    pts.push([x, y]);
  }
  return pts;
}

/**
 * Build a fully parameterized leather belt (`OR-09`, `LG-1`) with optional `OR-06` lamination.
 *
 * Coordinate frame: `+X` runs from buckle tail end (`x = 0`) through buckle fold (`x = F`),
 * center sizing hole (`x = F + S`), to belt tip (`x = L = F + S + T`); `Y` spans `[0, widthMm]`.
 */
export function buildBeltPattern(
  spec: BeltPatternSpec,
  polygonKernel: Polygon2DKernel = createClipper2PolygonKernel(),
): BeltBuildResult {
  if (!Number.isFinite(spec.widthMm) || spec.widthMm < 15 || spec.widthMm > 100) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Belt widthMm (${String(spec.widthMm)}) must be in [15, 100] mm.`,
    );
  }
  if (spec.sizeSystem === 'US') {
    if (!Number.isFinite(spec.sizeValue) || spec.sizeValue < 26 || spec.sizeValue > 60) {
      throw new LeatherPatternError(
        'INVALID_TEMPLATE_PARAMS',
        `US belt sizeValue (${String(spec.sizeValue)} in) must be within [26, 60] in.`,
      );
    }
  } else {
    if (!Number.isFinite(spec.sizeValue) || spec.sizeValue < 70 || spec.sizeValue > 130) {
      throw new LeatherPatternError(
        'INVALID_TEMPLATE_PARAMS',
        `EU belt sizeValue (${String(spec.sizeValue)} cm) must be within [70, 130] cm.`,
      );
    }
  }

  const isDress = spec.stylePreset === 'dress';
  const sizeMmS = spec.sizeSystem === 'US' ? spec.sizeValue * MM_PER_INCH : spec.sizeValue * 10;
  const buckleFoldMmF = spec.buckleFoldAllowanceMm ?? (spec.sizeSystem === 'US' ? 50.8 : 50.0);
  const tipLengthMmT = spec.tipLengthMm ?? (spec.sizeSystem === 'US' ? 139.7 : 150.0);
  const holeCount = spec.holeCount ?? (isDress ? 5 : 7);
  const holePitchMm =
    spec.holePitchMm ??
    (isDress ? (spec.sizeSystem === 'US' ? 25.4 : 25.0) : 19.05);
  const holeShape: BeltHoleShape = spec.holeShape ?? 'oval-teardrop';
  const tipShape: BeltTipShape = spec.tipShape ?? 'english-point';
  const keeperLayout: BeltKeeperLayout = spec.keeperLayout ?? 'fixed-between-fasteners';
  const stitchEdgeMarginMm =
    spec.stitchEdgeMarginMm ??
    (isDress
      ? MACHINE_SPI_PRESETS['dress-belt'].defaultEdgeMarginMm
      : MACHINE_SPI_PRESETS['heavy-belt-holster'].defaultEdgeMarginMm);
  const stitchPitch: StitchPitchSource =
    spec.stitchPitch ??
    ({
      kind: 'machine-spi',
      spi: isDress
        ? MACHINE_SPI_PRESETS['dress-belt'].defaultSpi
        : MACHINE_SPI_PRESETS['heavy-belt-holster'].defaultSpi,
    } as const);

  if (!Number.isInteger(holeCount) || holeCount < 1 || holeCount > 15) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Belt holeCount must be an integer in [1, 15]; received ${String(holeCount)}.`,
    );
  }
  if (!Number.isFinite(holePitchMm) || holePitchMm <= 5) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Belt holePitchMm must be > 5 mm; received ${String(holePitchMm)}.`,
    );
  }
  if (!Number.isFinite(buckleFoldMmF) || buckleFoldMmF < 25) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `buckleFoldAllowanceMm F must be >= 25 mm; received ${String(buckleFoldMmF)}.`,
    );
  }
  if (!Number.isFinite(tipLengthMmT) || tipLengthMmT < 60) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `tipLengthMm T must be >= 60 mm; received ${String(tipLengthMmT)}.`,
    );
  }
  if (
    !Number.isFinite(stitchEdgeMarginMm) ||
    stitchEdgeMarginMm <= 0 ||
    stitchEdgeMarginMm >= spec.widthMm * 0.4
  ) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `stitchEdgeMarginMm (${String(stitchEdgeMarginMm)}) must be in (0, 0.4 * widthMm).`,
    );
  }

  const cutLengthMmL = buckleFoldMmF + sizeMmS + tipLengthMmT;
  const adjustmentSpanMmA = (holeCount - 1) * holePitchMm;
  const centerHoleXMm = buckleFoldMmF + sizeMmS;
  const halfSpan = adjustmentSpanMmA * 0.5;
  const firstHoleX = centerHoleXMm - halfSpan;
  const lastHoleX = centerHoleXMm + halfSpan;
  if (firstHoleX <= buckleFoldMmF + 30 || lastHoleX >= cutLengthMmL - 20) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Hole span [${firstHoleX.toFixed(1)}, ${lastHoleX.toFixed(1)}] mm exceeds safe belt body clearance.`,
    );
  }

  // Construct CCW outer contour with chosen tip shape
  const halfW = spec.widthMm * 0.5;
  const tipProfileLen =
    tipShape === 'round'
      ? halfW
      : tipShape === 'trapezoid'
        ? Math.min(spec.widthMm * 0.7, 30)
        : Math.min(spec.widthMm * 0.9, 36);
  const tipStartX = cutLengthMmL - tipProfileLen;
  const localTipPts = buildTipPoints(
    tipShape,
    spec.widthMm,
    tipProfileLen,
    spec.customTipProfile,
    spec.customTipPoints,
  );
  const tipWorldPts: Point2D[] = localTipPts.map(([lx, ly]) => [tipStartX + lx, halfW + ly]);

  // Assemble CCW perimeter: buckle tail bottom-left -> tipStart bottom -> tip profile -> top-left
  const rawOuter: Point2D[] = [
    [0, 0],
    ...tipWorldPts,
    [0, spec.widthMm],
  ];
  const outerContour = ensurePolygonWinding(rawOuter, true);

  // Build sizing hole markers along centerline y = halfW
  const holeSpec = resolveHoleDimensions(holeShape);
  const hardwareMarkers: HardwareMarker[] = [];
  const holePositionsXMm: number[] = [];
  const cutHoles: (readonly Point2D[])[] = [];

  for (let k = 0; k < holeCount; k += 1) {
    const x = centerHoleXMm + (k - (holeCount - 1) * 0.5) * holePitchMm;
    holePositionsXMm.push(x);
    const marker = createHardwareMarkerFromPreset({
      id: `size-hole-${String(k + 1)}`,
      label: `Sizing Hole ${String(k + 1)}`,
      preset: holeSpec.preset,
      position: [x, halfW],
      primaryDiameterMm: holeSpec.primaryDiameterMm,
      ...(holeSpec.slotLengthMm !== undefined ? { slotLengthMm: holeSpec.slotLengthMm } : {}),
    });
    hardwareMarkers.push(marker);
    if (marker.cutContours !== undefined) {
      cutHoles.push(...marker.cutContours);
    }
  }

  // Buckle prong oblong slot centered at buckle fold x = F
  const buckleSlot = createHardwareMarkerFromPreset({
    id: 'buckle-prong-slot',
    label: 'Buckle Prong Slot',
    preset: 'buckle-prong-slot',
    position: [buckleFoldMmF, halfW],
    primaryDiameterMm: Math.min(5.0, spec.widthMm * 0.14),
    slotLengthMm: Math.min(24.0, buckleFoldMmF * 0.45),
  });
  hardwareMarkers.push(buckleSlot);
  if (buckleSlot.cutContours !== undefined) {
    cutHoles.push(...buckleSlot.cutContours);
  }

  // Keeper layout & buckle-tab fasteners (Chicago screws for heavy-gun, rivets for dress)
  let keeperCenterXMm: number | null = null;
  const fastenerPreset = isDress ? 'rivet-double-cap' : 'chicago-screw';
  if (keeperLayout === 'fixed-stitched') {
    keeperCenterXMm = buckleFoldMmF + 17.5; // 15–20 mm inside fold
  } else if (keeperLayout === 'fixed-between-fasteners') {
    keeperCenterXMm = buckleFoldMmF + 27.5; // 25–30 mm between twin fasteners
    const f1 = createHardwareMarkerFromPreset({
      id: 'buckle-fastener-1',
      label: 'Buckle Fastener 1 (Fold Side)',
      preset: fastenerPreset,
      position: [buckleFoldMmF + 16.0, halfW],
    });
    const f2 = createHardwareMarkerFromPreset({
      id: 'buckle-fastener-2',
      label: 'Buckle Fastener 2 (Body Side)',
      preset: fastenerPreset,
      position: [buckleFoldMmF + 39.0, halfW],
    });
    hardwareMarkers.push(f1, f2);
    if (f1.cutContours !== undefined) cutHoles.push(...f1.cutContours);
    if (f2.cutContours !== undefined) cutHoles.push(...f2.cutContours);
  } else if (keeperLayout === 'floating-only') {
    keeperCenterXMm = null;
    const f1 = createHardwareMarkerFromPreset({
      id: 'buckle-fastener-1',
      label: 'Buckle Fastener 1',
      preset: fastenerPreset,
      position: [buckleFoldMmF + 18.0, halfW],
    });
    const f2 = createHardwareMarkerFromPreset({
      id: 'buckle-fastener-2',
      label: 'Buckle Fastener 2',
      preset: fastenerPreset,
      position: [buckleFoldMmF + 36.0, halfW],
    });
    hardwareMarkers.push(f1, f2);
    if (f1.cutContours !== undefined) cutHoles.push(...f1.cutContours);
    if (f2.cutContours !== undefined) cutHoles.push(...f2.cutContours);
  } else {
    const customOff = spec.customKeeperOffsetMm;
    if (customOff === undefined || !Number.isFinite(customOff) || customOff <= 0) {
      throw new LeatherPatternError(
        'INVALID_TEMPLATE_PARAMS',
        'keeperLayout "custom" requires a positive finite customKeeperOffsetMm.',
      );
    }
    keeperCenterXMm = buckleFoldMmF + customOff;
  }

  // Generate stitch line around the belt perimeter inset by stitchEdgeMarginMm.
  // Use Polygon2DKernel inward offset first so sharp/curved belt tips (e.g. English point on 25.4 mm straps)
  // never produce inverted chord segments before arc-length stitch placement.
  const inwardStitchOffset = polygonKernel.offset([outerContour], -stitchEdgeMarginMm, {
    joinType: 'miter',
    miterLimit: 2.5,
  });
  const stitchCenterlineRing =
    inwardStitchOffset.paths.length > 0
      ? ensurePolygonWinding(inwardStitchOffset.paths[0]!, true)
      : outerContour;
  const stitchLine = generateStitchLine({
    points: stitchCenterlineRing,
    closed: true,
    edgeMarginMm: inwardStitchOffset.paths.length > 0 ? 0 : stitchEdgeMarginMm,
    pitch: stitchPitch,
    holeStyle: 'french-slit',
    distributionMode: 'anchor-corners',
  });

  const nominalThicknessMm =
    spec.leatherThicknessMm ?? (isDress ? 3.6 : 5.5);

  // Skiving zone at the buckle turn-back skive end (x = 0 edge)
  const buckleSkive = evaluateSkivingZone(
    outerContour,
    {
      id: 'buckle-fold-skive',
      edgeIds: ['edge-buckle-end'],
      widthMm: Math.min(buckleFoldMmF * 0.7, 35),
      nominalThicknessMm,
      targetEdgeThicknessMm: nominalThicknessMm * 0.45,
      profile: 'linear-bevel',
      side: 'flesh',
    },
    {
      edgeIds: outerContour.map((_, idx) =>
        idx === outerContour.length - 1 ? 'edge-buckle-end' : `edge-${String(idx)}`,
      ),
      polygonKernel,
    },
  );

  const foldCreases: FoldCreaseSegment[] = [
    {
      id: 'buckle-fold-line',
      start: [buckleFoldMmF, 0],
      end: [buckleFoldMmF, spec.widthMm],
      label: `Buckle Fold Line (F = ${buckleFoldMmF.toFixed(1)} mm)`,
    },
  ];
  const alignmentNotches: AlignmentNotch[] = [
    {
      id: 'center-hole-tick',
      position: [centerHoleXMm, 0],
      normal: [0, 1],
      depthMm: 1.5,
      kind: 'registration',
      arcLengthMm: centerHoleXMm,
      label: `Size ${String(spec.sizeValue)} Center Hole`,
    },
  ];

  const baseId =
    spec.id ?? `belt-${spec.stylePreset}-${spec.sizeSystem.toLowerCase()}-${String(spec.sizeValue)}`;
  const baseName =
    spec.name ??
    `Belt ${spec.stylePreset} ${spec.sizeSystem} ${String(spec.sizeValue)} (${spec.widthMm.toFixed(1)} mm)`;

  const patternStitchLines: readonly PatternStitchLine[] = [
    { specId: 'belt-perimeter-stitch', name: 'Belt Perimeter Stitch', stitchLine },
  ];

  const primaryPattern: LeatherPattern2D = {
    id: baseId,
    name: baseName,
    leatherThicknessMm: nominalThicknessMm,
    netContour: outerContour,
    cutContour: outerContour,
    cutHoles,
    grainDirectionRad: 0,
    stitchLines: patternStitchLines,
    skivingZones: [buckleSkive],
    hardwareMarkers,
    alignmentNotches,
    foldCreases,
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: {
      sizeSystem: spec.sizeSystem,
      sizeValue: spec.sizeValue,
      stylePreset: spec.stylePreset,
      widthMm: spec.widthMm,
      cutLengthMmL,
      adjustmentSpanMmA,
      holeShape,
      tipShape,
      keeperLayout,
    },
  };

  // Build keeper loop pattern: circumference = 2*width + 4*thickness + overlap (12 mm)
  const keeperWidthMm = isDress ? 14.0 : 18.0;
  const keeperLengthMm = 2 * spec.widthMm + 4 * nominalThicknessMm + 12.0;
  const keeperContour: readonly Point2D[] = [
    [0, 0],
    [keeperLengthMm, 0],
    [keeperLengthMm, keeperWidthMm],
    [0, keeperWidthMm],
  ];
  const keeperPattern: LeatherPattern2D = {
    id: `${baseId}-keeper`,
    name: `${baseName} Keeper Loop`,
    leatherThicknessMm: Math.min(nominalThicknessMm, 2.8),
    netContour: keeperContour,
    cutContour: keeperContour,
    cutHoles: [],
    grainDirectionRad: 0,
    stitchLines: [],
    skivingZones: [],
    hardwareMarkers: [],
    alignmentNotches: [],
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: {
      keeperLayout,
      keeperLengthMm,
      keeperWidthMm,
    },
  };

  let laminateStack: LaminatedPatternStackResult | undefined;
  const patterns: LeatherPattern2D[] = [];
  if (spec.laminate !== undefined) {
    laminateStack = buildLaminatedPatternStack(
      {
        baseId,
        baseName,
        netContour: outerContour,
        cutHoles,
        stitchEdgeMarginMm,
        face: spec.laminate.face,
        liner: spec.laminate.liner,
        ...(spec.laminate.core !== undefined ? { core: spec.laminate.core } : {}),
      },
      polygonKernel,
    );
    // Attach stitch line, hardware markers, skiving, and fold crease to the face layer
    for (const layer of laminateStack.layers) {
      if (layer.role === 'face') {
        patterns.push({
          ...layer.pattern,
          stitchLines: patternStitchLines,
          skivingZones: [buckleSkive],
          hardwareMarkers,
          alignmentNotches,
          foldCreases,
        });
      } else {
        patterns.push(layer.pattern);
      }
    }
    patterns.push(keeperPattern);
  } else {
    patterns.push(primaryPattern, keeperPattern);
  }

  return {
    primaryPattern,
    keeperPattern,
    patterns,
    ...(laminateStack !== undefined ? { laminateStack } : {}),
    sizeMmS,
    buckleFoldMmF,
    tipLengthMmT,
    cutLengthMmL,
    adjustmentSpanMmA,
    holeCount,
    holePitchMm,
    holePositionsXMm,
    centerHoleXMm,
    keeperCenterXMm,
    stitchLine,
  };
}

/**
 * Build a belt and execute split-and-register tiled 2D SVG/DXF export over a laser bed (`OR-10`).
 * Defaults to the Trotec Speedy 400 envelope (`1016 × 610 mm`) with overlap registration cross-hairs.
 */
export function buildBeltTiledExport(
  beltSpec: BeltPatternSpec,
  tiledOptions?: TiledExportOptions,
  polygonKernel: Polygon2DKernel = createClipper2PolygonKernel(),
): BeltTiledExportResult {
  const belt = buildBeltPattern(beltSpec, polygonKernel);
  const document = leatherPatternToExport2DDocument([belt.primaryPattern], {
    name: belt.primaryPattern.id,
    precisionProfile: 'leather',
  });
  const tiled = exportTiled2D(
    document,
    {
      bedWidthMm: DEFAULT_LASER_BED_MM.widthMm,
      bedHeightMm: DEFAULT_LASER_BED_MM.heightMm,
      overlapMm: 20,
      includeRegistrationMarks: true,
      ...tiledOptions,
    },
    polygonKernel,
  );
  return { belt, document, tiled };
}
