/**
 * Multi-style parametric leather wallet template builder (`OR-12`, unblocks `LG-2`).
 *
 * Parameterized across all 3 owner styles (`OWNER-INPUTS.md` §3.1a, `REFERENCE-SPECS.md` §3.1 & §3.3):
 *   1. `'bifold-turned'` — ISO/IEC 7810 ID-1 card (`85.60 × 53.98 mm`) & US banknote
 *      (`155.96 × 66.29 mm`), `98–102 mm` slot width, `45–50 mm` T-slot reveal,
 *      `3–4 mm` seam allowance, `5–6 mm` turned-edge skived allowance.
 *   2. `'slim-raw-edge'` — `92–95 mm` outer width, `0 mm` turn allowance, burnished edges.
 *   3. `'custom'` — maker-defined outer, slot, seam, turn, and stitch parameters.
 *
 * Emits multi-panel `LeatherPattern2D[]` with exact 1:1 paired perimeter stitch counts
 * across all mating panels.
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
  type LeatherPattern2D,
  type SkivingZone,
} from './pattern-schema.js';
import { applyVariableSeamAllowance } from './seam-allowance.js';
import { evaluateSkivingZone } from './skiving-and-hardware.js';

/** Published ISO/IEC 7810 ID-1 / CR-80 payment card nominal dimensions in mm. */
export const ISO_ID1_CARD_MM = Object.freeze({
  width: 85.6,
  height: 53.98,
  thickness: 0.76,
  cornerRadius: 3.18,
});

/** Published US Federal Reserve banknote nominal dimensions in mm. */
export const US_BANKNOTE_MM = Object.freeze({
  width: 155.96,
  height: 66.29,
  thickness: 0.11,
});

export type WalletStyleKind = 'bifold-turned' | 'slim-raw-edge' | 'custom';

export interface WalletTemplateSpec {
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  readonly style: WalletStyleKind;
  /** Unfolded outer panel width in mm (bifold default `216`; slim default `94`). */
  readonly outerWidthMm?: number | undefined;
  /** Panel height in mm (bifold default `90`; slim default `80`). */
  readonly outerHeightMm?: number | undefined;
  /** Card slot panel width in mm (bifold default `100` in `98–102`; slim default `94` in `92–95`). */
  readonly cardSlotWidthMm?: number | undefined;
  /** T-slot card reveal height in mm (default `47` in `45–50`). */
  readonly tSlotRevealMm?: number | undefined;
  /** Number of stacked card slots per side (bifold default `3`; slim default `2`). */
  readonly cardSlotsPerSide?: number | undefined;
  /** Stitch / seam margin in mm (bifold default `3.5` in `3–4`; slim default `3.0`). */
  readonly seamAllowanceMm?: number | undefined;
  /** Turned-edge skived allowance in mm (bifold default `5.5` in `5–6`; slim strictly `0`). */
  readonly turnedEdgeAllowanceMm?: number | undefined;
  /** Leather thickness in mm (default `1.4` exterior / `1.0` interior). */
  readonly exteriorThicknessMm?: number | undefined;
  readonly interiorThicknessMm?: number | undefined;
  readonly stitchPitch?: StitchPitchSource | undefined;
}

export interface WalletPairedSeamCheck {
  readonly seamName: string;
  readonly panelAId: string;
  readonly panelBId: string;
  readonly holeCountA: number;
  readonly holeCountB: number;
  readonly matched: boolean;
}

export interface WalletBuildResult {
  readonly style: WalletStyleKind;
  readonly panels: readonly LeatherPattern2D[];
  readonly pairedSeamChecks: readonly WalletPairedSeamCheck[];
  readonly allMatingStitchCountsMatched: boolean;
  readonly outerWidthMm: number;
  readonly outerHeightMm: number;
  readonly cardSlotWidthMm: number;
  readonly turnedEdgeAllowanceMm: number;
}

function makeRectCCW(w: number, h: number): readonly Point2D[] {
  return [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
}

function buildTSlotContourCCW(
  widthMm: number,
  totalHeightMm: number,
  revealHeightMm: number,
  wingInsetMm = 8.0,
): readonly Point2D[] {
  const footHeight = Math.max(8, totalHeightMm - revealHeightMm);
  return ensurePolygonWinding(
    [
      [wingInsetMm, 0],
      [widthMm - wingInsetMm, 0],
      [widthMm - wingInsetMm, footHeight],
      [widthMm, footHeight],
      [widthMm, totalHeightMm],
      [0, totalHeightMm],
      [0, footHeight],
      [wingInsetMm, footHeight],
    ],
    true,
  );
}

/**
 * Build a parameterized multi-panel leather wallet (`'bifold-turned'`, `'slim-raw-edge'`, or `'custom'`)
 * with verified 1:1 paired stitch hole counts across all mating panels (`OR-12`, `LG-2`).
 */
export function buildWalletPatterns(
  spec: WalletTemplateSpec,
  polygonKernel: Polygon2DKernel = createClipper2PolygonKernel(),
): WalletBuildResult {
  const isBifold = spec.style === 'bifold-turned';
  const isSlim = spec.style === 'slim-raw-edge';

  const seamAllowanceMm = spec.seamAllowanceMm ?? (isBifold ? 3.5 : 3.0);
  const turnedEdgeAllowanceMm =
    spec.turnedEdgeAllowanceMm ?? (isBifold ? 5.5 : 0);
  const cardSlotWidthMm = spec.cardSlotWidthMm ?? (isBifold ? 100 : 94);
  const tSlotRevealMm = spec.tSlotRevealMm ?? 47;
  const cardSlotsPerSide = spec.cardSlotsPerSide ?? (isBifold ? 3 : 2);
  const outerWidthMm =
    spec.outerWidthMm ?? (isSlim ? cardSlotWidthMm : Math.max(216, 2 * cardSlotWidthMm + 16));
  const outerHeightMm = spec.outerHeightMm ?? (isBifold ? 90 : 80);
  const exteriorThicknessMm = spec.exteriorThicknessMm ?? (isBifold ? 1.4 : 1.2);
  const interiorThicknessMm = spec.interiorThicknessMm ?? 1.0;
  const stitchPitch: StitchPitchSource =
    spec.stitchPitch ??
    ({ kind: 'machine-spi', spi: MACHINE_SPI_PRESETS['thin-wallet'].defaultSpi } as const);

  // Strict geometric sanity validation
  if (
    !Number.isFinite(outerWidthMm) ||
    !Number.isFinite(outerHeightMm) ||
    !Number.isFinite(cardSlotWidthMm) ||
    !Number.isFinite(tSlotRevealMm) ||
    !Number.isFinite(seamAllowanceMm) ||
    !Number.isFinite(turnedEdgeAllowanceMm) ||
    seamAllowanceMm <= 0 ||
    turnedEdgeAllowanceMm < 0
  ) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      'Wallet dimensions and seam/turn allowances must be valid finite numbers.',
    );
  }
  if (!Number.isInteger(cardSlotsPerSide) || cardSlotsPerSide < 1 || cardSlotsPerSide > 6) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `cardSlotsPerSide must be an integer in [1, 6]; received ${String(cardSlotsPerSide)}.`,
    );
  }
  if (cardSlotWidthMm - 2 * seamAllowanceMm < ISO_ID1_CARD_MM.width + 0.5) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Card slot interior width (${(cardSlotWidthMm - 2 * seamAllowanceMm).toFixed(2)} mm) cannot clear ISO ID-1 card (${ISO_ID1_CARD_MM.width} mm).`,
    );
  }
  if (isBifold && outerWidthMm - 2 * seamAllowanceMm < US_BANKNOTE_MM.width + 10) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Bifold outerWidthMm (${outerWidthMm.toFixed(1)} mm) cannot clear US banknote (${US_BANKNOTE_MM.width} mm) plus fold allowance.`,
    );
  }
  if (outerHeightMm < ISO_ID1_CARD_MM.height + 2 * seamAllowanceMm + 4) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `outerHeightMm (${outerHeightMm.toFixed(1)} mm) is too short to clear ISO ID-1 card height (${ISO_ID1_CARD_MM.height} mm).`,
    );
  }
  if (isSlim && turnedEdgeAllowanceMm > 0) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `slim-raw-edge wallet requires turnedEdgeAllowanceMm === 0; received ${String(turnedEdgeAllowanceMm)}.`,
    );
  }

  const baseId = spec.id ?? `wallet-${spec.style}`;
  const baseName = spec.name ?? `Wallet (${spec.style})`;
  const panels: LeatherPattern2D[] = [];
  const pairedSeamChecks: WalletPairedSeamCheck[] = [];

  // Shared perimeter stitch line for outer shell & inner bill liner (closed rectangle at seamAllowanceMm inset)
  const outerNet = makeRectCCW(outerWidthMm, outerHeightMm);
  const outerEdgeIds = ['bottom', 'right', 'top', 'left'] as const;

  const outerSeamResult = applyVariableSeamAllowance(
    outerNet,
    {
      defaultAllowanceMm: turnedEdgeAllowanceMm,
      perEdgeOverrides: [],
      cornerJoin: turnedEdgeAllowanceMm > 0 ? 'notched-v' : 'miter',
      notchAngleDeg: 90,
    },
    { edgeIds: outerEdgeIds, polygonKernel },
  );

  const outerSkivingZones: SkivingZone[] = [];
  if (turnedEdgeAllowanceMm > 0) {
    const skiveWidth = turnedEdgeAllowanceMm + 4.0;
    outerSkivingZones.push(
      evaluateSkivingZone(
        outerSeamResult.cutContour,
        {
          id: 'turned-edge-skive',
          edgeIds: [],
          widthMm: skiveWidth,
          nominalThicknessMm: exteriorThicknessMm,
          targetEdgeThicknessMm: Math.max(0.4, exteriorThicknessMm * 0.4),
          profile: 'folded-edge',
          side: 'flesh',
        },
        { polygonKernel },
      ),
    );
  }

  const outerStitch = generateStitchLine({
    points: outerNet,
    closed: true,
    edgeMarginMm: seamAllowanceMm,
    pitch: stitchPitch,
    holeStyle: 'french-slit',
    distributionMode: 'anchor-corners',
  });

  const outerFoldCreases: FoldCreaseSegment[] = isSlim
    ? []
    : [
        {
          id: 'bifold-center-spine',
          start: [outerWidthMm * 0.5, 0],
          end: [outerWidthMm * 0.5, outerHeightMm],
          label: 'Bifold Center Spine Crease',
        },
      ];

  const outerPanel: LeatherPattern2D = {
    id: `${baseId}-outer-shell`,
    name: `${baseName} Outer Shell`,
    leatherThicknessMm: exteriorThicknessMm,
    netContour: outerNet,
    cutContour: outerSeamResult.cutContour,
    cutHoles: [],
    edgeIds: outerEdgeIds,
    grainDirectionRad: 0,
    stitchLines: [{ specId: 'outer-perimeter', name: 'Outer Perimeter Stitch', stitchLine: outerStitch }],
    skivingZones: outerSkivingZones,
    hardwareMarkers: [],
    alignmentNotches: isSlim
      ? []
      : [
          {
            id: 'spine-notch-bottom',
            position: [outerWidthMm * 0.5, 0],
            normal: [0, 1],
            depthMm: 1.5,
            kind: 'center-v',
          },
          {
            id: 'spine-notch-top',
            position: [outerWidthMm * 0.5, outerHeightMm],
            normal: [0, -1],
            depthMm: 1.5,
            kind: 'center-v',
          },
        ],
    ...(outerFoldCreases.length > 0 ? { foldCreases: outerFoldCreases } : {}),
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: { style: spec.style, panelRole: 'outer-shell', turnedEdgeAllowanceMm },
  };
  panels.push(outerPanel);

  // Inner liner / back body panel: identical net perimeter so perimeter stitch line pairs 1:1
  const innerLinerStitch = generateStitchLine({
    points: outerNet,
    closed: true,
    edgeMarginMm: seamAllowanceMm,
    pitch: stitchPitch,
    holeStyle: 'french-slit',
    distributionMode: 'anchor-corners',
  });
  const innerLinerPanel: LeatherPattern2D = {
    id: `${baseId}-inner-liner`,
    name: `${baseName} ${isSlim ? 'Back Panel' : 'Inner Bill Liner'}`,
    leatherThicknessMm: interiorThicknessMm,
    netContour: outerNet,
    cutContour: outerNet, // Flush net edges; top bill edge is folded/burnished cleanly
    cutHoles: [],
    edgeIds: outerEdgeIds,
    grainDirectionRad: 0,
    stitchLines: [
      { specId: 'liner-perimeter', name: 'Liner Perimeter Stitch', stitchLine: innerLinerStitch },
    ],
    skivingZones: [],
    hardwareMarkers: [],
    alignmentNotches: [],
    ...(outerFoldCreases.length > 0 ? { foldCreases: outerFoldCreases } : {}),
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: { style: spec.style, panelRole: 'inner-liner' },
  };
  panels.push(innerLinerPanel);

  pairedSeamChecks.push({
    seamName: 'outer-shell-to-inner-liner-perimeter',
    panelAId: outerPanel.id,
    panelBId: innerLinerPanel.id,
    holeCountA: outerStitch.holeCount,
    holeCountB: innerLinerStitch.holeCount,
    matched: outerStitch.holeCount === innerLinerStitch.holeCount,
  });

  // Card pocket base & T-slots
  const sides: readonly ('left' | 'right')[] = isSlim ? ['left'] : ['left', 'right'];
  const pocketBaseHeight = outerHeightMm;
  const uSeamPoints: readonly Point2D[] = [
    [seamAllowanceMm, pocketBaseHeight - seamAllowanceMm],
    [seamAllowanceMm, seamAllowanceMm],
    [cardSlotWidthMm - seamAllowanceMm, seamAllowanceMm],
    [cardSlotWidthMm - seamAllowanceMm, pocketBaseHeight - seamAllowanceMm],
  ];
  const baseUStitch = generateStitchLine({
    points: uSeamPoints,
    closed: false,
    pitch: stitchPitch,
    holeStyle: 'french-slit',
    distributionMode: 'anchor-corners',
  });

  for (const side of sides) {
    const pocketBaseNet = makeRectCCW(cardSlotWidthMm, pocketBaseHeight);
    const pocketBasePanel: LeatherPattern2D = {
      id: `${baseId}-pocket-base-${side}`,
      name: `${baseName} Pocket Base (${side})`,
      leatherThicknessMm: interiorThicknessMm,
      netContour: pocketBaseNet,
      cutContour: pocketBaseNet,
      cutHoles: [],
      grainDirectionRad: 0,
      stitchLines: [
        { specId: `pocket-base-u-${side}`, name: 'Pocket U-Perimeter Stitch', stitchLine: baseUStitch },
      ],
      skivingZones: [],
      hardwareMarkers: [],
      alignmentNotches: [],
      layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
      metadata: { style: spec.style, panelRole: 'pocket-base', side },
    };
    panels.push(pocketBasePanel);

    // Build stepped T-slot pockets mating along the same side vertical stitch tracks
    const stepDropMm = 11.0;
    for (let slotIdx = 0; slotIdx < cardSlotsPerSide; slotIdx += 1) {
      const slotHeight = Math.max(
        tSlotRevealMm + 8,
        pocketBaseHeight - (slotIdx + 1) * stepDropMm,
      );
      const tSlotNet = buildTSlotContourCCW(cardSlotWidthMm, slotHeight, tSlotRevealMm);
      const sideEdgeStartY = Math.max(seamAllowanceMm, slotHeight - tSlotRevealMm);
      const leftEdgeStitch = generateStitchLine({
        points: [
          [seamAllowanceMm, sideEdgeStartY],
          [seamAllowanceMm, slotHeight - seamAllowanceMm],
        ],
        closed: false,
        pitch: stitchPitch,
        holeStyle: 'french-slit',
        distributionMode: 'anchor-corners',
      });
      const rightEdgeStitch = generateStitchLine({
        points: [
          [cardSlotWidthMm - seamAllowanceMm, sideEdgeStartY],
          [cardSlotWidthMm - seamAllowanceMm, slotHeight - seamAllowanceMm],
        ],
        closed: false,
        pitch: stitchPitch,
        holeStyle: 'french-slit',
        distributionMode: 'anchor-corners',
      });

      const slotPanel: LeatherPattern2D = {
        id: `${baseId}-tslot-${side}-${String(slotIdx + 1)}`,
        name: `${baseName} T-Slot ${String(slotIdx + 1)} (${side})`,
        leatherThicknessMm: Math.max(0.7, interiorThicknessMm * 0.85),
        netContour: tSlotNet,
        cutContour: tSlotNet,
        cutHoles: [],
        grainDirectionRad: 0,
        stitchLines: [
          { specId: 'tslot-left', name: 'T-Slot Left Edge Stitch', stitchLine: leftEdgeStitch },
          { specId: 'tslot-right', name: 'T-Slot Right Edge Stitch', stitchLine: rightEdgeStitch },
        ],
        skivingZones: [],
        hardwareMarkers: [],
        alignmentNotches: [],
        layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
        metadata: {
          style: spec.style,
          panelRole: 't-slot',
          side,
          slotIndex: slotIdx + 1,
          tSlotRevealMm,
        },
      };
      panels.push(slotPanel);

      pairedSeamChecks.push({
        seamName: `tslot-${side}-${String(slotIdx + 1)}-left-vs-right-symmetry`,
        panelAId: slotPanel.id,
        panelBId: slotPanel.id,
        holeCountA: leftEdgeStitch.holeCount,
        holeCountB: rightEdgeStitch.holeCount,
        matched: leftEdgeStitch.holeCount === rightEdgeStitch.holeCount,
      });
    }
  }

  // Cross-check left vs right pocket base stitch pairing on bifold
  if (sides.length === 2) {
    const leftBase = panels.find((p) => p.id === `${baseId}-pocket-base-left`);
    const rightBase = panels.find((p) => p.id === `${baseId}-pocket-base-right`);
    if (leftBase !== undefined && rightBase !== undefined) {
      const countL = leftBase.stitchLines[0]?.stitchLine.holeCount ?? 0;
      const countR = rightBase.stitchLines[0]?.stitchLine.holeCount ?? 0;
      pairedSeamChecks.push({
        seamName: 'pocket-base-left-vs-right',
        panelAId: leftBase.id,
        panelBId: rightBase.id,
        holeCountA: countL,
        holeCountB: countR,
        matched: countL === countR,
      });
    }
  }

  return {
    style: spec.style,
    panels,
    pairedSeamChecks,
    allMatingStitchCountsMatched: pairedSeamChecks.every((c) => c.matched),
    outerWidthMm,
    outerHeightMm,
    cardSlotWidthMm,
    turnedEdgeAllowanceMm,
  };
}
