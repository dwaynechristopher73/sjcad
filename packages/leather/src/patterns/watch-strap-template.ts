/**
 * Multi-style parametric leather watch-strap template builder (`OR-12`, unblocks `LG-5`).
 *
 * Parameterized across both owner styles (`OWNER-INPUTS.md` §3.1a, `REFERENCE-SPECS.md` §3.2):
 *   1. `'dress-standard'` — `115/75 mm`, `20/18` or `20/16` taper, `6–7` holes @ `6.0–7.0 mm`
 *      pitch, `2.0 mm` round or `2 × 3 mm` oval, flat `2.5–3.0 mm` or padded `4.0–4.5 mm`
 *      tapering to `2.2–2.5 mm`, `8–10 spi`.
 *   2. `'heavy-tool'` — `4.0 mm` unpadded / `5.0 mm` padded, `7` holes @ `6.5 mm` pitch,
 *      `22/20` or `20/20` taper.
 *
 * Emits tail piece, buckle piece (with buckle tang slot & lug spring-bar fold/skiving zones
 * for `1.5 mm` spring bars), and fixed/floating keeper strips.
 */

import {
  createClipper2PolygonKernel,
  ensurePolygonWinding,
  type Polygon2DKernel,
} from '@sjcad/interchange';
import {
  generateStitchLine,
  MACHINE_SPI_PRESETS,
  type Point2D,
  type StitchPitchSource,
} from '../stitch-line.js';
import {
  DEFAULT_LEATHER_LAYER_MAPPING,
  LeatherPatternError,
  type FoldCreaseSegment,
  type HardwareMarker,
  type LeatherPattern2D,
  type SkivingZone,
} from './pattern-schema.js';
import { createHardwareMarkerFromPreset, evaluateSkivingZone } from './skiving-and-hardware.js';

export const STANDARD_SPRING_BAR_DIAMETER_MM = 1.5;

export type WatchStrapStyleKind = 'dress-standard' | 'heavy-tool';
export type WatchStrapPaddingMode = 'flat' | 'padded';
export type WatchStrapHoleShape = 'round-2mm' | 'oval-2x3mm';
export type WatchStrapTipShape = 'pointed' | 'round' | 'square';

export interface WatchStrapTemplateSpec {
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  readonly style: WatchStrapStyleKind;
  /** Lug width in mm (common: `16–26 mm`; default `20` dress, `22` heavy-tool). */
  readonly lugWidthMm?: number | undefined;
  /** Buckle width in mm (`<= lugWidthMm`; default `18` dress, `20` heavy-tool). */
  readonly buckleWidthMm?: number | undefined;
  /** Finished long tail piece length excluding lug fold in mm (default `115`). */
  readonly tailLengthMm?: number | undefined;
  /** Finished short buckle piece length excluding folds in mm (default `75`). */
  readonly buckleLengthMm?: number | undefined;
  /** Number of sizing holes on the tail piece (default `6` dress, `7` heavy-tool). */
  readonly holeCount?: number | undefined;
  /** Hole pitch in mm (`6.0–7.0 mm`; default `6.5`). */
  readonly holePitchMm?: number | undefined;
  readonly holeShape?: WatchStrapHoleShape | undefined;
  readonly tipShape?: WatchStrapTipShape | undefined;
  readonly paddingMode?: WatchStrapPaddingMode | undefined;
  /** Lug-end thickness in mm (defaults: dress flat `2.75` / padded `4.25`; heavy flat `4.0` / padded `5.0`). */
  readonly lugThicknessMm?: number | undefined;
  /** Tip-end thickness in mm (defaults: dress flat `2.75` / padded `2.35`; heavy flat `4.0` / padded `3.5`). */
  readonly tipThicknessMm?: number | undefined;
  /** Spring-bar diameter in mm (default `1.5 mm`). */
  readonly springBarDiameterMm?: number | undefined;
  /** Buckle tang slot width in mm (default `2.2` dress, `3.0` heavy-tool). */
  readonly buckleTangSlotWidthMm?: number | undefined;
  /** Buckle tang slot length in mm (default `5.5` dress, `7.0` heavy-tool). */
  readonly buckleTangSlotLengthMm?: number | undefined;
  readonly stitchEdgeMarginMm?: number | undefined;
  readonly stitchPitch?: StitchPitchSource | undefined;
}

export interface WatchStrapBuildResult {
  readonly style: WatchStrapStyleKind;
  readonly tailPattern: LeatherPattern2D;
  readonly bucklePattern: LeatherPattern2D;
  readonly fixedKeeperPattern: LeatherPattern2D;
  readonly floatingKeeperPattern: LeatherPattern2D;
  readonly patterns: readonly LeatherPattern2D[];
  readonly lugWidthMm: number;
  readonly buckleWidthMm: number;
  readonly lugFoldAllowanceMm: number;
  readonly buckleFoldAllowanceMm: number;
  readonly lugThicknessMm: number;
  readonly tipThicknessMm: number;
  readonly holePositionsFromLugFoldMm: readonly number[];
}

function buildStrapTipPoints(
  tipShape: WatchStrapTipShape,
  tipXStart: number,
  tipLen: number,
  halfW: number,
): readonly Point2D[] {
  if (tipShape === 'square') {
    return [
      [tipXStart + tipLen, -halfW],
      [tipXStart + tipLen, halfW],
    ];
  }
  if (tipShape === 'round') {
    const r = Math.min(halfW, tipLen);
    const cx = tipXStart + tipLen - r;
    const pts: Point2D[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i += 1) {
      const ang = -Math.PI * 0.5 + (Math.PI * i) / steps;
      pts.push([cx + r * Math.cos(ang), r * Math.sin(ang)]);
    }
    return pts;
  }
  // `'pointed'` classic watch-strap ogive tip
  const pts: Point2D[] = [];
  const tipApexX = tipXStart + tipLen;
  const shoulderX = tipXStart + tipLen * 0.45;
  pts.push([shoulderX, -halfW * 0.78], [tipApexX, 0], [shoulderX, halfW * 0.78]);
  return pts;
}

/**
 * Build a complete parametric leather watch-strap pattern kit (tail piece, buckle piece,
 * fixed keeper, floating keeper) with spring-bar lug fold skiving, buckle tang slot,
 * and fine-pitch perimeter stitching (`OR-12`, `LG-5`).
 */
export function buildWatchStrapPatterns(
  spec: WatchStrapTemplateSpec,
  polygonKernel: Polygon2DKernel = createClipper2PolygonKernel(),
): WatchStrapBuildResult {
  const isDress = spec.style === 'dress-standard';
  const lugWidthMm = spec.lugWidthMm ?? (isDress ? 20 : 22);
  const buckleWidthMm = spec.buckleWidthMm ?? (isDress ? 18 : 20);
  const tailLengthMm = spec.tailLengthMm ?? 115;
  const buckleLengthMm = spec.buckleLengthMm ?? 75;
  const holeCount = spec.holeCount ?? (isDress ? 6 : 7);
  const holePitchMm = spec.holePitchMm ?? 6.5;
  const holeShape: WatchStrapHoleShape = spec.holeShape ?? (isDress ? 'oval-2x3mm' : 'round-2mm');
  const tipShape: WatchStrapTipShape = spec.tipShape ?? (isDress ? 'pointed' : 'round');
  const paddingMode: WatchStrapPaddingMode = spec.paddingMode ?? 'flat';
  const springBarDiameterMm = spec.springBarDiameterMm ?? STANDARD_SPRING_BAR_DIAMETER_MM;

  const lugThicknessMm =
    spec.lugThicknessMm ??
    (isDress
      ? paddingMode === 'padded'
        ? 4.25
        : 2.75
      : paddingMode === 'padded'
        ? 5.0
        : 4.0);
  const tipThicknessMm =
    spec.tipThicknessMm ??
    (isDress
      ? paddingMode === 'padded'
        ? 2.35
        : 2.75
      : paddingMode === 'padded'
        ? 3.5
        : 4.0);

  const stitchEdgeMarginMm =
    spec.stitchEdgeMarginMm ??
    (isDress ? MACHINE_SPI_PRESETS['watch-strap'].defaultEdgeMarginMm : 3.0);
  const stitchPitch: StitchPitchSource =
    spec.stitchPitch ??
    ({
      kind: 'machine-spi',
      spi: isDress ? MACHINE_SPI_PRESETS['watch-strap'].defaultSpi : 8,
    } as const);

  if (
    !Number.isFinite(lugWidthMm) ||
    lugWidthMm < 12 ||
    lugWidthMm > 32 ||
    !Number.isFinite(buckleWidthMm) ||
    buckleWidthMm < 10 ||
    buckleWidthMm > lugWidthMm
  ) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Invalid watch strap widths: lugWidthMm=${String(lugWidthMm)}, buckleWidthMm=${String(buckleWidthMm)} (must satisfy 10 <= buckle <= lug <= 32).`,
    );
  }
  if (!Number.isFinite(tailLengthMm) || tailLengthMm < 70 || !Number.isFinite(buckleLengthMm) || buckleLengthMm < 45) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Invalid watch strap lengths: tail=${String(tailLengthMm)} mm, buckle=${String(buckleLengthMm)} mm.`,
    );
  }
  if (!Number.isInteger(holeCount) || holeCount < 1 || holeCount > 12) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Watch strap holeCount must be an integer in [1, 12]; received ${String(holeCount)}.`,
    );
  }
  if (!Number.isFinite(holePitchMm) || holePitchMm < 4 || holePitchMm > 12) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Watch strap holePitchMm (${String(holePitchMm)}) must be in [4, 12] mm.`,
    );
  }
  if (!Number.isFinite(springBarDiameterMm) || springBarDiameterMm <= 0) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `springBarDiameterMm must be positive and finite; received ${String(springBarDiameterMm)}.`,
    );
  }
  if (
    !Number.isFinite(stitchEdgeMarginMm) ||
    stitchEdgeMarginMm <= 0 ||
    stitchEdgeMarginMm >= buckleWidthMm * 0.4
  ) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `stitchEdgeMarginMm (${String(stitchEdgeMarginMm)}) exceeds safe margin for buckleWidthMm ${String(buckleWidthMm)}.`,
    );
  }

  // Lug turn-back fold allowance wraps around the spring bar: pi*D_bar/2 + skived overlap tab (9 mm)
  const lugFoldAllowanceMm = Math.PI * (springBarDiameterMm * 0.5 + 0.6) + 9.0;
  const buckleFoldAllowanceMm = Math.PI * (springBarDiameterMm * 0.5 + 0.8) + 10.0;

  const halfLug = lugWidthMm * 0.5;
  const halfBuckle = buckleWidthMm * 0.5;
  const baseId = spec.id ?? `watch-strap-${spec.style}-${String(lugWidthMm)}-${String(buckleWidthMm)}`;
  const baseName =
    spec.name ?? `Watch Strap ${spec.style} ${String(lugWidthMm)}/${String(buckleWidthMm)} mm`;

  // --- 1. Tail Piece (x = 0 lug turn tab -> x = lugFoldAllowanceMm lug fold -> x = lugFold + tailLengthMm tip) ---
  const tailTipLen = Math.min(buckleWidthMm * 0.75, 16);
  const tailTaperEndX = lugFoldAllowanceMm + tailLengthMm - tailTipLen;
  const tipPts = buildStrapTipPoints(tipShape, tailTaperEndX, tailTipLen, halfBuckle);

  const tailContour = ensurePolygonWinding(
    [
      [0, -halfLug],
      [lugFoldAllowanceMm, -halfLug],
      [tailTaperEndX, -halfBuckle],
      ...tipPts,
      [tailTaperEndX, halfBuckle],
      [lugFoldAllowanceMm, halfLug],
      [0, halfLug],
    ],
    true,
  );

  // Sizing holes centered along y = 0, ending ~22 mm before tip
  const tailTipClearanceMm = Math.max(tailTipLen + 8, 22);
  const lastHoleFromFold = tailLengthMm - tailTipClearanceMm;
  const firstHoleFromFold = lastHoleFromFold - (holeCount - 1) * holePitchMm;
  if (firstHoleFromFold < 25) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Watch strap sizing holes (${String(holeCount)} @ ${String(holePitchMm)} mm) do not fit tailLengthMm ${String(tailLengthMm)} mm.`,
    );
  }

  const holePositionsFromLugFoldMm: number[] = [];
  const tailHardware: HardwareMarker[] = [];
  const tailCutHoles: (readonly Point2D[])[] = [];
  for (let i = 0; i < holeCount; i += 1) {
    const fromFold = firstHoleFromFold + i * holePitchMm;
    holePositionsFromLugFoldMm.push(fromFold);
    const x = lugFoldAllowanceMm + fromFold;
    const marker = createHardwareMarkerFromPreset({
      id: `strap-hole-${String(i + 1)}`,
      label: `Sizing Hole ${String(i + 1)}`,
      preset: holeShape === 'oval-2x3mm' ? 'custom-oblong' : 'custom-round',
      position: [x, 0],
      primaryDiameterMm: 2.0,
      ...(holeShape === 'oval-2x3mm' ? { slotLengthMm: 3.0 } : {}),
    });
    tailHardware.push(marker);
    if (marker.cutContours !== undefined) tailCutHoles.push(...marker.cutContours);
  }

  // Tail visible body perimeter stitch (from lug fold line around tip)
  const tailStitchOutline: readonly Point2D[] = [
    [lugFoldAllowanceMm, -halfLug],
    [tailTaperEndX, -halfBuckle],
    ...tipPts,
    [tailTaperEndX, halfBuckle],
    [lugFoldAllowanceMm, halfLug],
  ];
  const tailStitch = generateStitchLine({
    points: tailStitchOutline,
    closed: true,
    edgeMarginMm: stitchEdgeMarginMm,
    pitch: stitchPitch,
    holeStyle: 'french-slit',
    distributionMode: 'anchor-corners',
  });

  const tailLugSkive: SkivingZone = evaluateSkivingZone(
    tailContour,
    {
      id: 'tail-lug-fold-skive',
      edgeIds: ['lug-end'],
      widthMm: lugFoldAllowanceMm + 3.0,
      nominalThicknessMm: lugThicknessMm,
      targetEdgeThicknessMm: 0.4,
      profile: 'feathered-zero',
      side: 'flesh',
    },
    {
      edgeIds: tailContour.map((_, idx) =>
        idx === tailContour.length - 1 ? 'lug-end' : `edge-${String(idx)}`,
      ),
      polygonKernel,
    },
  );

  const tailCreases: FoldCreaseSegment[] = [
    {
      id: 'tail-lug-spring-bar-fold',
      start: [lugFoldAllowanceMm, -halfLug],
      end: [lugFoldAllowanceMm, halfLug],
      label: `Lug Spring-Bar Fold (Ø${springBarDiameterMm.toFixed(1)} mm)`,
    },
  ];

  const tailPattern: LeatherPattern2D = {
    id: `${baseId}-tail`,
    name: `${baseName} Tail Piece (${String(tailLengthMm)} mm)`,
    leatherThicknessMm: lugThicknessMm,
    netContour: tailContour,
    cutContour: tailContour,
    cutHoles: tailCutHoles,
    grainDirectionRad: 0,
    stitchLines: [{ specId: 'tail-perimeter-stitch', name: 'Tail Stitch Line', stitchLine: tailStitch }],
    skivingZones: [tailLugSkive],
    hardwareMarkers: tailHardware,
    alignmentNotches: [],
    foldCreases: tailCreases,
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: {
      style: spec.style,
      piece: 'tail',
      paddingMode,
      lugWidthMm,
      buckleWidthMm,
      lugThicknessMm,
      tipThicknessMm,
      springBarDiameterMm,
    },
  };

  // --- 2. Buckle Piece (lug fold -> tapered body -> buckle fold + tang slot -> buckle turn tab) ---
  const buckleFoldX = lugFoldAllowanceMm + buckleLengthMm;
  const buckleTotalLen = buckleFoldX + buckleFoldAllowanceMm;
  const buckleContour = ensurePolygonWinding(
    [
      [0, -halfLug],
      [lugFoldAllowanceMm, -halfLug],
      [buckleFoldX, -halfBuckle],
      [buckleTotalLen, -halfBuckle],
      [buckleTotalLen, halfBuckle],
      [buckleFoldX, halfBuckle],
      [lugFoldAllowanceMm, halfLug],
      [0, halfLug],
    ],
    true,
  );

  const tangSlotW = spec.buckleTangSlotWidthMm ?? (isDress ? 2.2 : 3.0);
  const tangSlotL = spec.buckleTangSlotLengthMm ?? (isDress ? 5.5 : 7.0);
  const tangSlot = createHardwareMarkerFromPreset({
    id: 'watch-buckle-tang-slot',
    label: 'Watch Buckle Tang Slot',
    preset: 'buckle-prong-slot',
    position: [buckleFoldX, 0],
    primaryDiameterMm: tangSlotW,
    slotLengthMm: tangSlotL,
  });

  const buckleStitchOutline: readonly Point2D[] = [
    [lugFoldAllowanceMm, -halfLug],
    [buckleFoldX, -halfBuckle],
    [buckleFoldX, halfBuckle],
    [lugFoldAllowanceMm, halfLug],
  ];
  const buckleStitch = generateStitchLine({
    points: buckleStitchOutline,
    closed: true,
    edgeMarginMm: stitchEdgeMarginMm,
    pitch: stitchPitch,
    holeStyle: 'french-slit',
    distributionMode: 'anchor-corners',
  });

  const buckleEdgeIds = buckleContour.map((_, idx) => {
    if (idx === buckleContour.length - 1) return 'lug-end';
    if (idx === 3) return 'buckle-end';
    return `edge-${String(idx)}`;
  });

  const buckleLugSkive = evaluateSkivingZone(
    buckleContour,
    {
      id: 'buckle-lug-fold-skive',
      edgeIds: ['lug-end'],
      widthMm: lugFoldAllowanceMm + 3.0,
      nominalThicknessMm: lugThicknessMm,
      targetEdgeThicknessMm: 0.4,
      profile: 'feathered-zero',
      side: 'flesh',
    },
    { edgeIds: buckleEdgeIds, polygonKernel },
  );

  const buckleEndSkive = evaluateSkivingZone(
    buckleContour,
    {
      id: 'buckle-end-fold-skive',
      edgeIds: ['buckle-end'],
      widthMm: buckleFoldAllowanceMm + 2.0,
      nominalThicknessMm: tipThicknessMm,
      targetEdgeThicknessMm: 0.4,
      profile: 'feathered-zero',
      side: 'flesh',
    },
    { edgeIds: buckleEdgeIds, polygonKernel },
  );

  const buckleCreases: FoldCreaseSegment[] = [
    {
      id: 'buckle-lug-spring-bar-fold',
      start: [lugFoldAllowanceMm, -halfLug],
      end: [lugFoldAllowanceMm, halfLug],
      label: `Lug Spring-Bar Fold (Ø${springBarDiameterMm.toFixed(1)} mm)`,
    },
    {
      id: 'buckle-tang-fold',
      start: [buckleFoldX, -halfBuckle],
      end: [buckleFoldX, halfBuckle],
      label: 'Buckle Pin Fold Line',
    },
  ];

  const bucklePattern: LeatherPattern2D = {
    id: `${baseId}-buckle`,
    name: `${baseName} Buckle Piece (${String(buckleLengthMm)} mm)`,
    leatherThicknessMm: lugThicknessMm,
    netContour: buckleContour,
    cutContour: buckleContour,
    cutHoles: tangSlot.cutContours ?? [],
    grainDirectionRad: 0,
    stitchLines: [
      { specId: 'buckle-perimeter-stitch', name: 'Buckle Piece Stitch Line', stitchLine: buckleStitch },
    ],
    skivingZones: [buckleLugSkive, buckleEndSkive],
    hardwareMarkers: [tangSlot],
    alignmentNotches: [],
    foldCreases: buckleCreases,
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: {
      style: spec.style,
      piece: 'buckle',
      paddingMode,
      lugWidthMm,
      buckleWidthMm,
      springBarDiameterMm,
    },
  };

  // --- 3. Fixed & Floating Keepers ---
  const keeperWidth = isDress ? 6.5 : 8.5;
  const keeperLength = 2 * buckleWidthMm + 4 * tipThicknessMm + 8.0;
  const keeperRect: readonly Point2D[] = [
    [0, 0],
    [keeperLength, 0],
    [keeperLength, keeperWidth],
    [0, keeperWidth],
  ];
  const fixedKeeperPattern: LeatherPattern2D = {
    id: `${baseId}-keeper-fixed`,
    name: `${baseName} Fixed Keeper`,
    leatherThicknessMm: Math.min(1.6, tipThicknessMm * 0.6),
    netContour: keeperRect,
    cutContour: keeperRect,
    cutHoles: [],
    grainDirectionRad: 0,
    stitchLines: [],
    skivingZones: [],
    hardwareMarkers: [],
    alignmentNotches: [],
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: { piece: 'fixed-keeper' },
  };
  const floatingKeeperPattern: LeatherPattern2D = {
    id: `${baseId}-keeper-floating`,
    name: `${baseName} Floating Keeper`,
    leatherThicknessMm: Math.min(1.6, tipThicknessMm * 0.6),
    netContour: keeperRect,
    cutContour: keeperRect,
    cutHoles: [],
    grainDirectionRad: 0,
    stitchLines: [],
    skivingZones: [],
    hardwareMarkers: [],
    alignmentNotches: [],
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: { piece: 'floating-keeper' },
  };

  return {
    style: spec.style,
    tailPattern,
    bucklePattern,
    fixedKeeperPattern,
    floatingKeeperPattern,
    patterns: [tailPattern, bucklePattern, fixedKeeperPattern, floatingKeeperPattern],
    lugWidthMm,
    buckleWidthMm,
    lugFoldAllowanceMm,
    buckleFoldAllowanceMm,
    lugThicknessMm,
    tipThicknessMm,
    holePositionsFromLugFoldMm,
  };
}
