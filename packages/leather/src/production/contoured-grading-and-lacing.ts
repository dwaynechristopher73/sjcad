/**
 * Headless Leathercraft Contoured Frustum Belts, Commercial Graded Size Runs,
 * Hardware Fastener Compression Stackup & Tear-Out Mechanics, and Edge-Lacing /
 * Kerf-Compensated Archimedean Spiral Lace-Disc CAM (`EQ-LEATH-014`).
 * Pure TypeScript (0 OCCT/DOM/Three.js/storage imports), canonical IEEE-754 mm Z-up.
 */

import { ensurePolygonWinding } from '@sjcad/interchange';
import {
  DEFAULT_BELT_LASER_BED_LENGTH_MM, computeBeltBlankLayout, computeContouredBeltArc, type BeltBlankSizeSystem,
} from '../patterns/belt-sizing-engine.js';
import type { BeltTipShape } from '../patterns/belt-template.js';
import { computeHardwareBackerPatch, type HardwareBackerPatchResult } from '../patterns/multi-layer-physics.js';
import {
  DEFAULT_LEATHER_LAYER_MAPPING, type AlignmentNotch, type FoldCreaseSegment, type HardwareMarker,
  type LeatherPattern2D, type PatternStitchLine,
} from '../patterns/pattern-schema.js';
import { createHardwareMarkerFromPreset } from '../patterns/skiving-and-hardware.js';
import { computePatternCuttingRuleMm } from '../patterns/specialty-cutlist.js';
import { generateStitchLine, type GeneratedStitchLine, type Point2D, type StitchHole } from '../stitch-line.js';
import { getLaceSpec, isMetallicLace, type LacingPatternKind } from '../stitching/catalog.js';
import { generateLacingPath, type GeneratedLacingPath } from '../stitching/generators.js';
import { computeSpiralLaceDiscRadius, type SpiralLaceDiscResult } from '../stitching/stitch-lace-dfm.js';

export type LeatherProductionErrorCode =
  | 'INVALID_CONTOURED_BELT_PARAMS' | 'INVALID_FASTENER_STACKUP_PARAMS' | 'INVALID_LACING_DISC_PARAMS'
  | 'INVALID_SIZE_RUN_PARAMS' | 'INVALID_HIDE_YIELD_PARAMS' | 'INVALID_BOM_PARAMS';

/** Structured domain error for leathercraft production engineering validation failures. */
export class LeatherProductionError extends RangeError {
  readonly code: LeatherProductionErrorCode;
  constructor(code: LeatherProductionErrorCode, message: string) {
    super(message);
    this.name = 'LeatherProductionError';
    this.code = code;
  }
}

export type ProductionSourceTag = 'reference-default' | 'owner-measured';
export type LeatherFastenerKind =
  | 'chicago-screw' | 'double-cap-rivet' | 'copper-rivet-burr' | 'line-24-snap' | 'line-20-snap';

export interface LeatherFastenerSpec {
  readonly kind: LeatherFastenerKind; readonly label: string; readonly shankDiameterMm: number;
  readonly minProtrusionMm: number; readonly maxProtrusionMm: number; readonly burrThicknessMm: number;
  readonly maxRatedStackMm: number; readonly minEdgeDistanceRatio: number;
  readonly sourceTag: 'reference-default'; readonly citationNote: string;
}

/** Standard stocked US/imperial Chicago screw & rivet post-length ladders in canonical mm. */
export const STANDARD_CHICAGO_POST_LENGTHS_MM: readonly number[] = Object.freeze([3.175, 4.7625, 6.35, 7.9375, 9.525, 11.1125, 12.7]);
export const STANDARD_RIVET_POST_LENGTHS_MM: readonly number[] = Object.freeze([4.7625, 6.35, 7.9375, 9.525, 11.1125, 12.7, 15.875]);

const mkFastener = (
  kind: LeatherFastenerKind, label: string, shankDiameterMm: number, minProtrusionMm: number,
  maxProtrusionMm: number, burrThicknessMm: number, maxRatedStackMm: number, minEdgeDistanceRatio: number,
  citationNote: string,
): LeatherFastenerSpec => Object.freeze({
  kind, label, shankDiameterMm, minProtrusionMm, maxProtrusionMm, burrThicknessMm,
  maxRatedStackMm, minEdgeDistanceRatio, sourceTag: 'reference-default', citationNote,
});

export const LEATHER_FASTENER_CATALOG: Readonly<Record<LeatherFastenerKind, LeatherFastenerSpec>> = Object.freeze({
  'chicago-screw': mkFastener('chicago-screw', 'Chicago Screw (3/16" Shank, 8-32 Brass/SS)', 4.8, -1.5, -0.3, 0.0, 14.0, 2.0, 'Reference-default commercial leather hardware spec; verify thread depth on stocked SKU (TODO-OWNER).'),
  'double-cap-rivet': mkFastener('double-cap-rivet', 'Double-Cap Tubular Rivet (Medium/Large 9 mm Cap)', 3.2, 1.5, 2.5, 0.0, 12.0, 2.0, 'Reference-default tubular rivet clinch window [1.5, 2.5] mm above compressed stack (TODO-OWNER).'),
  'copper-rivet-burr': mkFastener('copper-rivet-burr', '#9 Copper Rivet & Burr (Heavy Harness / Saddlery)', 4.1, 1.5, 3.0, 1.2, 18.0, 2.25, 'Reference-default #9 copper saddlery rivet (4.1 mm shank, 1.2 mm burr, 1.5-3.0 mm peen dome; TODO-OWNER).'),
  'line-24-snap': mkFastener('line-24-snap', 'Line 24 Heavy-Duty Snap (15 mm Cap, 8-10 oz)', 3.6, 1.5, 2.5, 0.0, 4.8, 2.0, 'Reference-default Line 24 snap post clinch window; skive stacks > 4.8 mm (TODO-OWNER).'),
  'line-20-snap': mkFastener('line-20-snap', 'Line 20 Medium Snap (12.5 mm Cap, 5-7 oz)', 3.2, 1.5, 2.5, 0.0, 3.2, 2.0, 'Reference-default Line 20 snap post clinch window; skive stacks > 3.2 mm (TODO-OWNER).'),
});

export interface ContouredBeltPatternInput {
  readonly sizeSystem: BeltBlankSizeSystem; readonly nominalSize: number; readonly widthMm: number;
  readonly torsoTaperAngleDeg: number; readonly buckleFoldMm?: number | undefined;
  readonly tipLengthMm?: number | undefined; readonly holeCount?: number | undefined;
  readonly holePitchMm?: number | undefined; readonly holeDiameterMm?: number | undefined;
  readonly tipShape?: BeltTipShape | undefined; readonly stitchEdgeMarginMm?: number | undefined;
  readonly stitchPitchMm?: number | undefined; readonly arcSteps?: number | undefined;
}
export interface ContouredBeltPatternResult {
  readonly pattern: LeatherPattern2D; readonly waistDatumMm: number; readonly overallCenterlineLengthMm: number;
  readonly centerlineArcRadiusMm: number; readonly innerEdgeRadiusMm: number; readonly outerEdgeRadiusMm: number;
  readonly sweepAngleRad: number; readonly camberRiseMm: number; readonly chordSpanMm: number;
  readonly aabbHeightMm: number; readonly innerStitchArcLengthMm: number; readonly outerStitchArcLengthMm: number;
  readonly stitchArcDifferentialMm: number; readonly innerStitchHoleCount: number; readonly outerStitchHoleCount: number;
  readonly requiresLaserPassThroughTiling: boolean;
}
export interface FastenerStackupInput {
  readonly fastenerKind: LeatherFastenerKind; readonly layerThicknessesMm: readonly number[];
  readonly compressionRatio?: number | undefined; readonly candidatePostLengthMm?: number | undefined;
  readonly strapWidthMm: number; readonly endDistanceMm: number;
  readonly fastenersAcrossWidth?: number | undefined; readonly totalFastenerCount?: number | undefined;
  readonly designLoadN?: number | undefined; readonly shearTearStrengthMpa?: number | undefined;
  readonly tensileStrengthMpa?: number | undefined; readonly faceThicknessMm?: number | undefined;
}
export interface FastenerStackupResult {
  readonly fastener: LeatherFastenerSpec; readonly rawStackMm: number; readonly compressedStackMm: number;
  readonly effectiveGripBaseMm: number; readonly minValidPostLengthMm: number; readonly maxValidPostLengthMm: number;
  readonly selectedPostLengthMm: number; readonly recommendedStandardPostMm: number | null; readonly protrusionMm: number;
  readonly postFitStatus: 'ok' | 'bottomed-out' | 'insufficient-clinch' | 'post-buckling-bend' | 'exceeds-max-stack';
  readonly edgeDistanceRatio: number; readonly shearTearAreaMm2: number; readonly netTensileAreaMm2: number;
  readonly shearCapacityN: number; readonly netTensileCapacityN: number; readonly governingCapacityN: number;
  readonly safetyFactor: number; readonly backerPatch: HardwareBackerPatchResult | null;
  readonly passed: boolean; readonly warnings: readonly string[];
}
export interface LacingSpiralDiscInput {
  readonly panelWidthMm: number; readonly panelHeightMm: number; readonly cornerRadiusMm?: number | undefined;
  readonly patternKind: LacingPatternKind; readonly laceSpecId?: string | undefined; readonly stackThicknessMm: number;
  readonly maxWorkingStrandMm?: number | undefined; readonly spliceOverlapMm?: number | undefined;
  readonly endTailAllowanceMm?: number | undefined; readonly kerfMm?: number | undefined;
  readonly discCoreRadiusMm?: number | undefined; readonly laceWidthOverrideMm?: number | undefined;
  readonly netLaceLengthOverrideMm?: number | undefined;
}
export interface LacingSpiralDiscResult {
  readonly lacedPanelPattern: LeatherPattern2D; readonly spiralDiscPattern: LeatherPattern2D;
  readonly lacingPath: GeneratedLacingPath; readonly netLaceLengthMm: number;
  readonly workingStrandCount: number; readonly spliceCount: number; readonly grossLaceLengthMm: number;
  readonly effectiveSpiralPitchMm: number; readonly spiralDisc: SpiralLaceDiscResult;
  readonly verifiedSpiralCutLengthMm: number; readonly spiralPoints: readonly Point2D[]; readonly warnings: readonly string[];
}
export interface GradedBeltSizeRunInput {
  readonly sizeSystem: BeltBlankSizeSystem; readonly minSize: number; readonly maxSize: number;
  readonly stepSize?: number | undefined; readonly quantityPerSize?: number | undefined;
  readonly geometryKind: 'straight' | 'contoured'; readonly widthMm: number;
  readonly torsoTaperAngleDeg?: number | undefined; readonly buckleFoldMm?: number | undefined;
  readonly tipLengthMm?: number | undefined; readonly holeCount?: number | undefined;
  readonly holePitchMm?: number | undefined; readonly tipShape?: BeltTipShape | undefined;
  readonly stitchEdgeMarginMm?: number | undefined; readonly stitchPitchMm?: number | undefined;
  readonly fastener?: Omit<FastenerStackupInput, 'strapWidthMm'> | undefined;
}
export interface GradedBeltSizeEntry {
  readonly nominalSize: number; readonly label: string; readonly quantity: number; readonly waistDatumMm: number;
  readonly cutLengthMm: number; readonly aabbHeightMm: number; readonly chordSpanMm: number;
  readonly cuttingRuleMm: number; readonly requiresLaserPassThroughTiling: boolean;
}
export interface GradedBeltSizeRunResult {
  readonly sizeSystem: BeltBlankSizeSystem; readonly geometryKind: 'straight' | 'contoured'; readonly widthMm: number;
  readonly entries: readonly GradedBeltSizeEntry[]; readonly representativePatterns: readonly LeatherPattern2D[];
  readonly totalBeltCount: number; readonly tiledBeltCount: number; readonly fastenerAudit: FastenerStackupResult | null;
  readonly warnings: readonly string[];
}
export type LeatherProductionMode = 'contoured-belt' | 'graded-size-run' | 'lacing-spiral-disc' | 'fastener-stackup';
export interface LeatherProductionWorkbenchInput {
  readonly mode: LeatherProductionMode; readonly contoured?: ContouredBeltPatternInput | undefined;
  readonly gradedRun?: GradedBeltSizeRunInput | undefined; readonly lacingDisc?: LacingSpiralDiscInput | undefined;
  readonly fastener?: FastenerStackupInput | undefined;
}
export interface LeatherProductionWorkbenchResult {
  readonly mode: LeatherProductionMode; readonly title: string; readonly patterns: readonly LeatherPattern2D[];
  readonly contoured?: ContouredBeltPatternResult | undefined; readonly gradedRun?: GradedBeltSizeRunResult | undefined;
  readonly lacingDisc?: LacingSpiralDiscResult | undefined; readonly fastenerAudit?: FastenerStackupResult | undefined;
  readonly warnings: readonly string[];
}

const EPS = 1e-9;
function fail(code: LeatherProductionErrorCode, msg: string): never {
  throw new LeatherProductionError(code, msg);
}
const assertRange = (v: number, min: number, max: number, name: string, code: LeatherProductionErrorCode): void => {
  if (!Number.isFinite(v) || v < min || v > max) fail(code, `${name} must lie in [${min}, ${max}]; got ${String(v)}.`);
};
const assertPos = (v: number, name: string, code: LeatherProductionErrorCode): void => {
  if (!Number.isFinite(v) || v <= 0) fail(code, `${name} must be > 0; got ${String(v)}.`);
};
const assertNonNeg = (v: number, name: string, code: LeatherProductionErrorCode): void => {
  if (!Number.isFinite(v) || v < 0) fail(code, `${name} must be >= 0; got ${String(v)}.`);
};
const assertBeltSize = (sys: BeltBlankSizeSystem, sz: number, label: string, code: LeatherProductionErrorCode): void =>
  assertRange(sz, sys === 'US' ? 26 : 70, sys === 'US' ? 60 : 130, `${sys} ${label}`, code);

function makePattern(
  id: string, name: string, thicknessMm: number, contour: readonly Point2D[],
  ext: {
    readonly cutHoles?: readonly (readonly Point2D[])[]; readonly stitchLines?: readonly PatternStitchLine[];
    readonly hardwareMarkers?: readonly HardwareMarker[]; readonly alignmentNotches?: readonly AlignmentNotch[];
    readonly foldCreases?: readonly FoldCreaseSegment[]; readonly metadata?: Readonly<Record<string, string | number | boolean>>;
  } = {},
): LeatherPattern2D {
  const ccw = ensurePolygonWinding(contour, true);
  return {
    id, name, leatherThicknessMm: thicknessMm, netContour: ccw, cutContour: ccw, cutHoles: ext.cutHoles ?? [],
    grainDirectionRad: 0, stitchLines: ext.stitchLines ?? [], skivingZones: [], hardwareMarkers: ext.hardwareMarkers ?? [],
    alignmentNotches: ext.alignmentNotches ?? [], ...(ext.foldCreases ? { foldCreases: ext.foldCreases } : {}),
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING, ...(ext.metadata ? { metadata: ext.metadata } : {}),
  };
}

function buildLocalTipProfile(tipShape: BeltTipShape, widthMm: number): readonly Point2D[] {
  const halfW = widthMm * 0.5;
  if (tipShape === 'round') {
    return Array.from({ length: 13 }, (_, i): Point2D => {
      const a = Math.PI * 0.5 - (Math.PI * i) / 12;
      return [halfW * Math.cos(a), halfW * Math.sin(a)];
    });
  }
  if (tipShape === 'trapezoid') {
    const tipLen = Math.min(widthMm * 0.7, 30);
    return [[0, halfW], [tipLen, halfW * 0.45], [tipLen, -halfW * 0.45], [0, -halfW]];
  }
  const tipLen = Math.min(widthMm * 0.9, 36), ctrlX = tipLen * 0.55, ctrlY = halfW * 0.85;
  const pts: Point2D[] = [[0, halfW]];
  for (let i = 1; i <= 6; i++) {
    const t = i / 6, mt = 1 - t;
    pts.push([2 * mt * t * ctrlX + t * t * tipLen, mt * mt * halfW + 2 * mt * t * ctrlY]);
  }
  for (let i = 1; i <= 6; i++) {
    const t = i / 6, mt = 1 - t;
    pts.push([mt * mt * tipLen + 2 * mt * t * ctrlX, 2 * mt * t * -ctrlY + t * t * -halfW]);
  }
  return pts;
}

function makeRoundedRectContour(w: number, h: number, r: number): readonly Point2D[] {
  if (r <= 1e-6) return [[0, 0], [w, 0], [w, h], [0, h]];
  const corners: readonly (readonly [number, number, number, number])[] = [
    [w - r, r, -Math.PI / 2, 0], [w - r, h - r, 0, Math.PI / 2], [r, h - r, Math.PI / 2, Math.PI], [r, r, Math.PI, 1.5 * Math.PI],
  ];
  const pts: Point2D[] = [];
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + ((a1 - a0) * i) / 6;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return ensurePolygonWinding(pts, true);
}

const circleCCW = (cx: number, cy: number, radius: number, segs = 64): readonly Point2D[] =>
  ensurePolygonWinding(Array.from({ length: segs }, (_, i): Point2D => {
    const a = (2 * Math.PI * i) / segs;
    return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
  }), true);

/**
 * Synthesize a cut-ready contoured frustum belt `LeatherPattern2D` with concentric-arc
 * geometry, piecewise `phi > pi` AABB guard (Hamilton Reconciliation #1), and independent
 * inner/outer stitch-arc hole generation proving `Delta L_stitch = phi * (W - 2m)` (`Trap L5`).
 */
export function buildContouredBeltPattern(input: ContouredBeltPatternInput): ContouredBeltPatternResult {
  const code: LeatherProductionErrorCode = 'INVALID_CONTOURED_BELT_PARAMS';
  assertBeltSize(input.sizeSystem, input.nominalSize, 'nominalSize', code);
  assertRange(input.widthMm, 15, 140, 'widthMm', code);
  assertRange(input.torsoTaperAngleDeg, 2, 25, 'torsoTaperAngleDeg', code);
  const holeCount = input.holeCount ?? 5;
  if (!Number.isInteger(holeCount) || holeCount < 1 || holeCount > 15) fail(code, `holeCount must be int in [1, 15]; got ${String(holeCount)}.`);
  const stitchEdgeMarginMm = input.stitchEdgeMarginMm ?? 3.5;
  assertPos(stitchEdgeMarginMm, 'stitchEdgeMarginMm', code);
  if (stitchEdgeMarginMm >= input.widthMm * 0.4) fail(code, 'stitchEdgeMarginMm must be < 0.4 * widthMm.');
  const stitchPitchMm = input.stitchPitchMm ?? 3.85;
  assertPos(stitchPitchMm, 'stitchPitchMm', code);
  const holeDiameterMm = input.holeDiameterMm ?? 4.0;
  assertPos(holeDiameterMm, 'holeDiameterMm', code);
  if (holeDiameterMm >= input.widthMm * 0.5) fail(code, 'holeDiameterMm must be < 0.5 * widthMm.');
  const arcSteps = input.arcSteps ?? 48;
  if (!Number.isInteger(arcSteps) || arcSteps < 8) fail(code, `arcSteps must be int >= 8; got ${String(arcSteps)}.`);
  if (input.buckleFoldMm !== undefined) assertRange(input.buckleFoldMm, 25, 250, 'buckleFoldMm', code);
  if (input.tipLengthMm !== undefined) assertRange(input.tipLengthMm, 60, 400, 'tipLengthMm', code);
  if (input.holePitchMm !== undefined) assertRange(input.holePitchMm, 6, 80, 'holePitchMm', code);

  const layout = computeBeltBlankLayout({ sizeSystem: input.sizeSystem, nominalSize: input.nominalSize, preset: 'contoured', widthMm: input.widthMm, buckleFoldMm: input.buckleFoldMm, tipLengthMm: input.tipLengthMm, holeCount, holePitchMm: input.holePitchMm });
  const arc = computeContouredBeltArc({ waistCircumferenceMm: layout.datumLengthMm, overallLengthMm: layout.overallCutLengthMm, widthMm: input.widthMm, torsoTaperAngleDeg: input.torsoTaperAngleDeg });
  if (arc.innerEdgeRadiusMm < 1.5 * input.widthMm) fail(code, `Frustum inner-radius collapse: R_in (${arc.innerEdgeRadiusMm.toFixed(2)} mm) < 1.5 * W.`);

  const phi = arc.sweepAngleRad, halfPhi = phi * 0.5;
  const { innerEdgeRadiusMm: rIn, outerEdgeRadiusMm: rOut, centerlineArcRadiusMm: rC } = arc;
  // Hamilton Reconciliation #1: exact piecewise AABB guard for phi > pi
  const chordSpanMm = phi <= Math.PI ? 2 * rOut * Math.sin(halfPhi) : 2 * rOut;
  const minYRaw = phi <= Math.PI ? rIn * Math.cos(halfPhi) : rOut * Math.cos(halfPhi);
  const aabbHeightMm = phi <= Math.PI ? rOut - rIn * Math.cos(halfPhi) : rOut * (1 - Math.cos(halfPhi));
  const cx = chordSpanMm * 0.5, cy = -minYRaw;
  const polarPt = (r: number, theta: number): Point2D => [cx + r * Math.sin(theta), cy + r * Math.cos(theta)];

  const localTip = buildLocalTipProfile(input.tipShape ?? 'english-point', input.widthMm);
  const tipStartS = Math.max(layout.buckleFoldMm + 10, layout.overallCutLengthMm - localTip.reduce((m, p) => Math.max(m, p[0]), 0));
  const thetaTipStart = -halfPhi + tipStartS / rC;
  const rawOuter: Point2D[] = [];
  for (let i = 0; i <= arcSteps; i++) rawOuter.push(polarPt(rOut, -halfPhi + ((thetaTipStart + halfPhi) * i) / arcSteps));
  for (let i = 1; i < localTip.length - 1; i++) rawOuter.push(polarPt(rC + localTip[i]![1], thetaTipStart + localTip[i]![0] / rC));
  for (let i = arcSteps; i >= 0; i--) rawOuter.push(polarPt(rIn, -halfPhi + ((thetaTipStart + halfPhi) * i) / arcSteps));

  const rStitchIn = rIn + stitchEdgeMarginMm, rStitchOut = rOut - stitchEdgeMarginMm;
  const innerStitchArcLengthMm = phi * rStitchIn, outerStitchArcLengthMm = phi * rStitchOut;
  const stitchArcDifferentialMm = outerStitchArcLengthMm - innerStitchArcLengthMm;
  const mkStitchArc = (radiusMm: number): GeneratedStitchLine => generateStitchLine({
    segments: [{ kind: 'arc', center: [cx, cy], radiusMm, startAngleRad: Math.PI * 0.5 + halfPhi, endAngleRad: Math.PI * 0.5 - halfPhi, ccw: false }],
    closed: false, pitch: { kind: 'pricking-iron', pitchMm: stitchPitchMm }, holeStyle: 'french-slit',
  });
  const innerStitchLine = mkStitchArc(rStitchIn), outerStitchLine = mkStitchArc(rStitchOut);

  const hardwareMarkers: HardwareMarker[] = [], cutHoles: (readonly Point2D[])[] = [];
  const thetaFold = -halfPhi + layout.buckleFoldMm / rC;
  const buckleSlot = createHardwareMarkerFromPreset({ id: 'buckle-prong-slot', label: 'Buckle Prong Slot', preset: 'buckle-prong-slot', position: polarPt(rC, thetaFold), rotationDeg: (-thetaFold * 180) / Math.PI, primaryDiameterMm: Math.min(5.0, input.widthMm * 0.14), slotLengthMm: Math.min(24.0, layout.buckleFoldMm * 0.45) });
  hardwareMarkers.push(buckleSlot);
  if (buckleSlot.cutContours) cutHoles.push(...buckleSlot.cutContours);
  for (let i = 0; i < layout.holePositionsXMm.length; i++) {
    const marker = createHardwareMarkerFromPreset({ id: `size-hole-${String(i + 1)}`, label: `Sizing Hole ${String(i + 1)}`, preset: 'custom-round', position: polarPt(rC, -halfPhi + layout.holePositionsXMm[i]! / rC), primaryDiameterMm: holeDiameterMm });
    hardwareMarkers.push(marker);
    if (marker.cutContours) cutHoles.push(...marker.cutContours);
  }

  const thetaCenter = -halfPhi + layout.centerHoleXMm / rC;
  const requiresLaserPassThroughTiling = layout.overallCutLengthMm > DEFAULT_BELT_LASER_BED_LENGTH_MM || chordSpanMm > DEFAULT_BELT_LASER_BED_LENGTH_MM;
  const pattern = makePattern(
    `contoured-belt-${input.sizeSystem.toLowerCase()}-${String(input.nominalSize)}-${input.torsoTaperAngleDeg.toFixed(0)}deg`,
    `Contoured Belt ${input.sizeSystem} ${String(input.nominalSize)} (${input.torsoTaperAngleDeg.toFixed(1)} deg, ${input.widthMm.toFixed(1)} mm)`,
    layout.effectiveThicknessMm, rawOuter,
    {
      cutHoles, hardwareMarkers,
      stitchLines: [{ specId: 'contoured-inner-stitch', name: 'Contoured Inner Stitch Arc', stitchLine: innerStitchLine }, { specId: 'contoured-outer-stitch', name: 'Contoured Outer Stitch Arc', stitchLine: outerStitchLine }],
      foldCreases: [{ id: 'buckle-fold-radial', start: polarPt(rIn, thetaFold), end: polarPt(rOut, thetaFold), label: `Buckle Fold (${layout.buckleFoldMm.toFixed(1)} mm)` }],
      alignmentNotches: [{ id: 'center-hole-tick', position: polarPt(rIn, thetaCenter), normal: [Math.sin(thetaCenter), Math.cos(thetaCenter)], depthMm: 1.5, kind: 'registration', arcLengthMm: layout.centerHoleXMm }],
      metadata: { sizeSystem: input.sizeSystem, nominalSize: input.nominalSize, torsoTaperAngleDeg: input.torsoTaperAngleDeg, centerlineArcRadiusMm: rC, stitchArcDifferentialMm, requiresLaserPassThroughTiling, laserCutSafe: true },
    },
  );
  return {
    pattern, waistDatumMm: layout.datumLengthMm, overallCenterlineLengthMm: layout.overallCutLengthMm, centerlineArcRadiusMm: rC,
    innerEdgeRadiusMm: rIn, outerEdgeRadiusMm: rOut, sweepAngleRad: phi, camberRiseMm: arc.camberRiseMm, chordSpanMm, aabbHeightMm,
    innerStitchArcLengthMm, outerStitchArcLengthMm, stitchArcDifferentialMm, innerStitchHoleCount: innerStitchLine.holeCount,
    outerStitchHoleCount: outerStitchLine.holeCount, requiresLaserPassThroughTiling,
  };
}

/**
 * Evaluate commercial leather hardware fastener post-length compression stackup,
 * clinch/bottom-out/buckling boundaries, strap-end shear tear-out & net-section tension,
 * and anti-telegraphing backer-patch composition (`Trap L6`).
 */
export function evaluateHardwareFastenerStackup(input: FastenerStackupInput): FastenerStackupResult {
  const code: LeatherProductionErrorCode = 'INVALID_FASTENER_STACKUP_PARAMS';
  if (!Object.prototype.hasOwnProperty.call(LEATHER_FASTENER_CATALOG, input.fastenerKind)) fail(code, `Unknown fastenerKind "${String(input.fastenerKind)}".`);
  if (input.layerThicknessesMm.length === 0) fail(code, 'layerThicknessesMm must be non-empty.');
  let rawStackMm = 0;
  for (let i = 0; i < input.layerThicknessesMm.length; i++) {
    assertPos(input.layerThicknessesMm[i]!, `layerThicknessesMm[${String(i)}]`, code);
    rawStackMm += input.layerThicknessesMm[i]!;
  }
  const compressionRatio = input.compressionRatio ?? 0.1;
  assertRange(compressionRatio, 0.0, 0.4, 'compressionRatio', code);
  assertPos(input.strapWidthMm, 'strapWidthMm', code);
  assertPos(input.endDistanceMm, 'endDistanceMm', code);
  if (input.candidatePostLengthMm !== undefined) assertPos(input.candidatePostLengthMm, 'candidatePostLengthMm', code);
  const fastenersAcrossWidth = input.fastenersAcrossWidth ?? 1;
  if (!Number.isInteger(fastenersAcrossWidth) || fastenersAcrossWidth < 1) fail(code, 'fastenersAcrossWidth must be int >= 1.');
  const totalFastenerCount = input.totalFastenerCount ?? 2;
  if (!Number.isInteger(totalFastenerCount) || totalFastenerCount < 1) fail(code, 'totalFastenerCount must be int >= 1.');
  const designLoadN = input.designLoadN ?? 250.0, shearTearStrengthMpa = input.shearTearStrengthMpa ?? 15.0, tensileStrengthMpa = input.tensileStrengthMpa ?? 22.0;
  assertPos(designLoadN, 'designLoadN', code);
  assertPos(shearTearStrengthMpa, 'shearTearStrengthMpa', code);
  assertPos(tensileStrengthMpa, 'tensileStrengthMpa', code);
  if (input.faceThicknessMm !== undefined) assertPos(input.faceThicknessMm, 'faceThicknessMm', code);

  const fastener = LEATHER_FASTENER_CATALOG[input.fastenerKind];
  const compressedStackMm = rawStackMm * (1 - compressionRatio);
  const effectiveGripBaseMm = compressedStackMm + fastener.burrThicknessMm;
  const minValidPostLengthMm = Math.max(0, effectiveGripBaseMm + fastener.minProtrusionMm);
  const maxValidPostLengthMm = Math.max(0, effectiveGripBaseMm + fastener.maxProtrusionMm);
  const ladder = fastener.kind === 'chicago-screw' ? STANDARD_CHICAGO_POST_LENGTHS_MM : STANDARD_RIVET_POST_LENGTHS_MM;
  const idealPostMm = effectiveGripBaseMm + (fastener.minProtrusionMm + fastener.maxProtrusionMm) * 0.5;
  let recommendedStandardPostMm: number | null = null;
  if (compressedStackMm <= fastener.maxRatedStackMm + EPS) {
    let bestDelta = Infinity;
    for (const c of ladder) {
      const p = c - effectiveGripBaseMm;
      if (p >= fastener.minProtrusionMm - EPS && p <= fastener.maxProtrusionMm + EPS && Math.abs(c - idealPostMm) < bestDelta) {
        bestDelta = Math.abs(c - idealPostMm);
        recommendedStandardPostMm = c;
      }
    }
  }

  const selectedPostLengthMm = input.candidatePostLengthMm ?? recommendedStandardPostMm ?? Math.max(0.5, idealPostMm);
  const protrusionMm = selectedPostLengthMm - effectiveGripBaseMm;
  let postFitStatus: FastenerStackupResult['postFitStatus'] = 'ok';
  if (compressedStackMm > fastener.maxRatedStackMm + EPS) postFitStatus = 'exceeds-max-stack';
  else if (fastener.kind === 'chicago-screw') {
    if (protrusionMm > fastener.maxProtrusionMm + EPS) postFitStatus = 'bottomed-out';
    else if (protrusionMm < fastener.minProtrusionMm - EPS) postFitStatus = 'insufficient-clinch';
  } else if (protrusionMm < fastener.minProtrusionMm - EPS) postFitStatus = 'insufficient-clinch';
  else if (protrusionMm > fastener.maxProtrusionMm + EPS) postFitStatus = 'post-buckling-bend';

  const d = fastener.shankDiameterMm;
  const edgeDistanceRatio = input.endDistanceMm / d;
  const shearTearAreaMm2 = Math.max(0, 2 * (input.endDistanceMm - d * 0.5) * compressedStackMm);
  const netTensileAreaMm2 = Math.max(0, (input.strapWidthMm - fastenersAcrossWidth * d) * compressedStackMm);
  const shearCapacityN = totalFastenerCount * shearTearStrengthMpa * shearTearAreaMm2;
  const netTensileCapacityN = tensileStrengthMpa * netTensileAreaMm2;
  const governingCapacityN = Math.min(shearCapacityN, netTensileCapacityN);
  const safetyFactor = governingCapacityN / designLoadN;

  const needsBacker = (input.faceThicknessMm !== undefined && input.faceThicknessMm < 1.8) ||
    compressedStackMm < 2.2 || edgeDistanceRatio < fastener.minEdgeDistanceRatio - EPS || safetyFactor < 2.0;
  const backerPatch: HardwareBackerPatchResult | null = needsBacker
    ? computeHardwareBackerPatch({
        hardwareType: fastener.kind === 'line-24-snap' || fastener.kind === 'line-20-snap' ? 'magnetic-snap' : 'd-ring-tab',
        washerDiameterMm: Math.max(10.0, d * 2.5), radialMarginMm: 7.0, backerThicknessMm: 1.0,
        bevelEdgeThicknessMm: 0.3, bevelWidthMm: 4.0, material: 'salpa',
      })
    : null;

  const warnings: string[] = [];
  if (postFitStatus !== 'ok') warnings.push(`Fastener post-fit failure (${postFitStatus}): compressed ${compressedStackMm.toFixed(2)} mm, post ${selectedPostLengthMm.toFixed(3)} mm, protrusion ${protrusionMm.toFixed(3)} mm.`);
  if (edgeDistanceRatio < fastener.minEdgeDistanceRatio - EPS) warnings.push(`Strap-end tear-out risk: e_end/d = ${edgeDistanceRatio.toFixed(2)} < ${fastener.minEdgeDistanceRatio.toFixed(2)}.`);
  if (netTensileAreaMm2 <= 0 || safetyFactor < 2.0) warnings.push(`Low structural safety factor (${safetyFactor.toFixed(2)} < 2.00; ${governingCapacityN.toFixed(1)} N vs ${designLoadN.toFixed(1)} N).`);
  if (backerPatch !== null) warnings.push(`Reinforcement recommended: ${backerPatch.material} backer patch OD ${backerPatch.outerDiameterMm.toFixed(1)} mm.`);

  return {
    fastener, rawStackMm, compressedStackMm, effectiveGripBaseMm, minValidPostLengthMm, maxValidPostLengthMm,
    selectedPostLengthMm, recommendedStandardPostMm, protrusionMm, postFitStatus, edgeDistanceRatio,
    shearTearAreaMm2, netTensileAreaMm2, shearCapacityN, netTensileCapacityN, governingCapacityN, safetyFactor, backerPatch,
    passed: postFitStatus === 'ok' && edgeDistanceRatio >= fastener.minEdgeDistanceRatio - EPS && safetyFactor >= 2.0 && netTensileAreaMm2 > 0,
    warnings,
  };
}

/**
 * Generate a cut-ready laced panel `LeatherPattern2D` + 2-yard working-strand splice schedule +
 * kerf-compensated Archimedean spiral lace-disc offcut `LeatherPattern2D` (`Trap L7`).
 */
export function buildLacingAndSpiralDiscPatterns(input: LacingSpiralDiscInput): LacingSpiralDiscResult {
  const code: LeatherProductionErrorCode = 'INVALID_LACING_DISC_PARAMS';
  assertRange(input.panelWidthMm, 20, 2000, 'panelWidthMm', code);
  assertRange(input.panelHeightMm, 20, 2000, 'panelHeightMm', code);
  const cornerRadiusMm = input.cornerRadiusMm ?? 0;
  assertNonNeg(cornerRadiusMm, 'cornerRadiusMm', code);
  if (cornerRadiusMm >= Math.min(input.panelWidthMm, input.panelHeightMm) * 0.5) fail(code, 'cornerRadiusMm exceeds half min panel dimension.');
  assertPos(input.stackThicknessMm, 'stackThicknessMm', code);
  const maxWorkingStrandMm = input.maxWorkingStrandMm ?? 1828.8;
  assertPos(maxWorkingStrandMm, 'maxWorkingStrandMm', code);
  const spliceOverlapMm = input.spliceOverlapMm ?? 60.0;
  assertNonNeg(spliceOverlapMm, 'spliceOverlapMm', code);
  if (spliceOverlapMm >= maxWorkingStrandMm) fail(code, 'spliceOverlapMm must be < maxWorkingStrandMm.');
  const endTailAllowanceMm = input.endTailAllowanceMm ?? 50.0, kerfMm = input.kerfMm ?? 0.14, discCoreRadiusMm = input.discCoreRadiusMm ?? 20.0;
  assertNonNeg(endTailAllowanceMm, 'endTailAllowanceMm', code);
  assertNonNeg(kerfMm, 'kerfMm', code);
  assertNonNeg(discCoreRadiusMm, 'discCoreRadiusMm', code);

  const laceSpecId = input.laceSpecId ?? 'kangaroo-veg-1-8';
  const laceSpec = getLaceSpec(laceSpecId);
  if (laceSpec === undefined) fail(code, `Unknown laceSpecId "${laceSpecId}".`);
  const laceWidthMm = input.laceWidthOverrideMm ?? laceSpec.widthMm;
  assertPos(laceWidthMm, 'laceWidthOverrideMm', code);
  if (input.netLaceLengthOverrideMm !== undefined) assertPos(input.netLaceLengthOverrideMm, 'netLaceLengthOverrideMm', code);

  const panelContour = makeRoundedRectContour(input.panelWidthMm, input.panelHeightMm, cornerRadiusMm);
  const lacingPath = generateLacingPath({ points: panelContour, closed: true, laceSpec, patternKind: input.patternKind, stackThicknessMm: input.stackThicknessMm });
  const netLaceLengthMm = input.netLaceLengthOverrideMm ?? lacingPath.requiredTotalLengthMm;
  const workingStrandCount = Math.max(1, Math.ceil(netLaceLengthMm / (maxWorkingStrandMm - spliceOverlapMm)));
  const spliceCount = workingStrandCount - 1;
  const grossLaceLengthMm = netLaceLengthMm + spliceCount * spliceOverlapMm + 2 * endTailAllowanceMm;
  const effectiveSpiralPitchMm = laceWidthMm + kerfMm;
  const spiralDisc = computeSpiralLaceDiscRadius(grossLaceLengthMm, effectiveSpiralPitchMm, discCoreRadiusMm);

  const spiralA = effectiveSpiralPitchMm / (2 * Math.PI);
  const thetaMax = (spiralDisc.outerRadiusMm - discCoreRadiusMm) / spiralA;
  const totalSteps = Math.max(36, Math.ceil((thetaMax / (2 * Math.PI)) * 36));
  const center = spiralDisc.outerRadiusMm;
  const spiralPoints: Point2D[] = [];
  let verifiedSpiralCutLengthMm = 0;
  for (let i = 0; i <= totalSteps; i++) {
    const theta = (thetaMax * i) / totalSteps, r = discCoreRadiusMm + spiralA * theta;
    const pt: Point2D = [center + r * Math.cos(theta), center + r * Math.sin(theta)];
    if (i > 0) verifiedSpiralCutLengthMm += Math.hypot(pt[0] - spiralPoints[i - 1]![0], pt[1] - spiralPoints[i - 1]![1]);
    spiralPoints.push(pt);
  }

  const stitchHoles: StitchHole[] = lacingPath.holes.map((h) => {
    const half = h.holeSizeMm * 0.5, isRound = h.holeStyle === 'round' || h.holeStyle.startsWith('grommet-eyelet');
    return {
      index: h.index, spanIndex: 0, arcLengthMm: h.index * h.effectivePitchMm, position: h.position, tangent: h.tangent,
      normal: h.inwardNormal, style: isRound ? 'round' : 'french-slit', slantAngleRad: 0, holeSizeMm: h.holeSizeMm,
      isCornerAnchor: h.isExteriorCorner,
      contour2D: isRound ? circleCCW(h.position[0], h.position[1], half, 12)
        : [[h.position[0] - h.tangent[0] * half, h.position[1] - h.tangent[1] * half], [h.position[0] + h.tangent[0] * half, h.position[1] + h.tangent[1] * half]],
    };
  });
  const lacingStitchLine: GeneratedStitchLine = {
    targetPitchMm: lacingPath.nominalPitchMm, edgeMarginMm: lacingPath.edgeMarginMm, closed: true,
    totalLengthMm: lacingPath.totalHoleLineLengthMm, holeCount: stitchHoles.length, cornerAnchorCount: lacingPath.exteriorCornerCount,
    holes: stitchHoles, spanSummaries: [{ spanIndex: 0, startArcLengthMm: 0, endArcLengthMm: lacingPath.totalHoleLineLengthMm, lengthMm: lacingPath.totalHoleLineLengthMm, intervalCount: Math.max(1, stitchHoles.length), effectivePitchMm: lacingPath.nominalPitchMm, pitchDeviationRatio: 0 }],
    maxSpacingErrorMm: 0, maxPitchDeviationPct: 0, centerlineSegments: [], warnings: lacingPath.warnings,
  };
  const laserCutSafe = !isMetallicLace(laceSpec) && laceSpec.material !== 'kangaroo-chrome' && laceSpec.material !== 'pu-microfiber';
  const lacedPanelPattern = makePattern(
    `laced-panel-${input.patternKind}`, `Laced Panel ${input.panelWidthMm.toFixed(0)}x${input.panelHeightMm.toFixed(0)} mm (${input.patternKind})`,
    input.stackThicknessMm, panelContour,
    {
      stitchLines: [{ specId: `lacing-${input.patternKind}`, name: `Edge Lacing (${input.patternKind})`, stitchLine: lacingStitchLine }],
      metadata: { patternKind: input.patternKind, laceSpecId, netLaceLengthMm, workingStrandCount, spliceCount, laserCutSafe: true },
    },
  );
  const spiralCreases: FoldCreaseSegment[] = Array.from({ length: spiralPoints.length - 1 }, (_, i) => ({
    id: `spiral-seg-${String(i)}`, start: spiralPoints[i]!, end: spiralPoints[i + 1]!,
  }));
  const spiralDiscPattern = makePattern(
    `spiral-lace-disc-${laceSpecId}`, `Spiral Lace Disc OD ${spiralDisc.outerDiameterMm.toFixed(1)} mm (${laceSpec.label})`,
    laceSpec.thicknessMm, circleCCW(center, center, spiralDisc.outerRadiusMm, 64),
    {
      cutHoles: discCoreRadiusMm > 1e-6 ? [ensurePolygonWinding(circleCCW(center, center, discCoreRadiusMm, 32), false)] : [],
      foldCreases: spiralCreases,
      metadata: { materialName: laceSpec.label, laceSpecId, grossLaceLengthMm, effectiveSpiralPitchMm, kerfMm, laserCutSafe },
    },
  );
  const warnings: string[] = [...lacingPath.warnings];
  if (spliceCount > 0) warnings.push(`2-Yard Rule (${maxWorkingStrandMm.toFixed(1)} mm max strand): ${String(workingStrandCount)} strands (${String(spliceCount)} splice(s), gross ${grossLaceLengthMm.toFixed(1)} mm).`);
  if (kerfMm > 0) warnings.push(`Kerf-compensated spiral pitch ${effectiveSpiralPitchMm.toFixed(3)} mm -> disc R = ${spiralDisc.outerRadiusMm.toFixed(3)} mm.`);

  return {
    lacedPanelPattern, spiralDiscPattern, lacingPath, netLaceLengthMm, workingStrandCount, spliceCount,
    grossLaceLengthMm, effectiveSpiralPitchMm, spiralDisc, verifiedSpiralCutLengthMm, spiralPoints, warnings,
  };
}

/**
 * Generate a commercial full belt size run (`US 26-60 in` or `EU 70-130 cm`, straight or
 * contoured) tagging cut length, `> 1016 mm` (`OR-10`) laser tiling, fastener stackup,
 * and cutting-rule length.
 */
export function buildGradedBeltSizeRun(input: GradedBeltSizeRunInput): GradedBeltSizeRunResult {
  const code: LeatherProductionErrorCode = 'INVALID_SIZE_RUN_PARAMS';
  assertBeltSize(input.sizeSystem, input.minSize, 'minSize', code);
  assertBeltSize(input.sizeSystem, input.maxSize, 'maxSize', code);
  if (input.minSize > input.maxSize) fail(code, `minSize (${input.minSize}) must be <= maxSize (${input.maxSize}).`);
  const stepSize = input.stepSize ?? (input.sizeSystem === 'US' ? 2 : 5);
  assertPos(stepSize, 'stepSize', code);
  const quantityPerSize = input.quantityPerSize ?? 1;
  if (!Number.isInteger(quantityPerSize) || quantityPerSize < 1) fail(code, 'quantityPerSize must be int >= 1.');
  assertRange(input.widthMm, 15, 100, 'widthMm', code);
  const taperDeg = input.torsoTaperAngleDeg ?? 10.0;
  if (input.geometryKind === 'contoured') assertRange(taperDeg, 2, 25, 'torsoTaperAngleDeg', code);

  const entries: GradedBeltSizeEntry[] = [];
  const allPatterns: LeatherPattern2D[] = [];
  let totalBeltCount = 0, tiledBeltCount = 0;

  for (let s = input.minSize; s <= input.maxSize + EPS; s += stepSize) {
    const nominalSize = Math.round(s * 1e6) / 1e6, label = `${input.sizeSystem} ${String(nominalSize)}`;
    if (input.geometryKind === 'contoured') {
      const b = buildContouredBeltPattern({ sizeSystem: input.sizeSystem, nominalSize, widthMm: input.widthMm, torsoTaperAngleDeg: taperDeg, buckleFoldMm: input.buckleFoldMm, tipLengthMm: input.tipLengthMm, holeCount: input.holeCount, holePitchMm: input.holePitchMm, tipShape: input.tipShape, stitchEdgeMarginMm: input.stitchEdgeMarginMm, stitchPitchMm: input.stitchPitchMm });
      allPatterns.push(b.pattern);
      entries.push({ nominalSize, label, quantity: quantityPerSize, waistDatumMm: b.waistDatumMm, cutLengthMm: b.overallCenterlineLengthMm, aabbHeightMm: b.aabbHeightMm, chordSpanMm: b.chordSpanMm, cuttingRuleMm: computePatternCuttingRuleMm(b.pattern), requiresLaserPassThroughTiling: b.requiresLaserPassThroughTiling });
      if (b.requiresLaserPassThroughTiling) tiledBeltCount += quantityPerSize;
    } else {
      const layout = computeBeltBlankLayout({ sizeSystem: input.sizeSystem, nominalSize, preset: 'dress', widthMm: input.widthMm, buckleFoldMm: input.buckleFoldMm, tipLengthMm: input.tipLengthMm, holeCount: input.holeCount, holePitchMm: input.holePitchMm });
      const halfW = input.widthMm * 0.5, localTip = buildLocalTipProfile(input.tipShape ?? 'english-point', input.widthMm);
      const tipStartX = layout.overallCutLengthMm - localTip.reduce((m, p) => Math.max(m, p[0]), 0);
      const pattern = makePattern(`straight-belt-${input.sizeSystem.toLowerCase()}-${String(nominalSize)}`, `Straight Belt ${label} (${input.widthMm.toFixed(1)} mm)`, layout.effectiveThicknessMm, [[0, 0], [tipStartX, 0], ...localTip.slice().reverse().map(([lx, ly]): Point2D => [tipStartX + lx, halfW + ly]), [0, input.widthMm]], { metadata: { sizeSystem: input.sizeSystem, nominalSize, widthMm: input.widthMm, laserCutSafe: true } });
      allPatterns.push(pattern);
      entries.push({ nominalSize, label, quantity: quantityPerSize, waistDatumMm: layout.datumLengthMm, cutLengthMm: layout.overallCutLengthMm, aabbHeightMm: input.widthMm, chordSpanMm: layout.overallCutLengthMm, cuttingRuleMm: computePatternCuttingRuleMm(pattern), requiresLaserPassThroughTiling: layout.requiresLaserTiling });
      if (layout.requiresLaserTiling) tiledBeltCount += quantityPerSize;
    }
    totalBeltCount += quantityPerSize;
  }

  const representativePatterns: LeatherPattern2D[] = [];
  for (const idx of new Set<number>([0, Math.floor((allPatterns.length - 1) / 2), allPatterns.length - 1])) {
    const p = allPatterns[idx];
    if (p !== undefined) representativePatterns.push(p);
  }
  const fastenerAudit = input.fastener !== undefined ? evaluateHardwareFastenerStackup({ ...input.fastener, strapWidthMm: input.widthMm }) : null;
  const warnings: string[] = [];
  if (tiledBeltCount > 0) warnings.push(`OR-10 Laser Pass-Through Tiling: ${String(tiledBeltCount)}/${String(totalBeltCount)} belts exceed 1016.0 mm.`);
  if (fastenerAudit !== null) warnings.push(...fastenerAudit.warnings);
  return { sizeSystem: input.sizeSystem, geometryKind: input.geometryKind, widthMm: input.widthMm, entries, representativePatterns, totalBeltCount, tiledBeltCount, fastenerAudit, warnings };
}

/** Unified Leathercraft Production Workbench dispatcher (`contoured-belt`, `graded-size-run`, `lacing-spiral-disc`, `fastener-stackup`). */
export function buildLeatherProductionWorkbench(input: LeatherProductionWorkbenchInput): LeatherProductionWorkbenchResult {
  if (input.mode === 'contoured-belt') {
    const contoured = buildContouredBeltPattern(input.contoured ?? { sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10 });
    return {
      mode: input.mode, title: contoured.pattern.name, patterns: [contoured.pattern], contoured,
      warnings: contoured.requiresLaserPassThroughTiling ? ['OR-10: Contoured belt exceeds 1016.0 mm laser bed; enable 2-tile pass-through.'] : [],
    };
  }
  if (input.mode === 'graded-size-run') {
    const gradedRun = buildGradedBeltSizeRun(input.gradedRun ?? { sizeSystem: 'US', minSize: 30, maxSize: 44, geometryKind: 'contoured', widthMm: 38.1, torsoTaperAngleDeg: 10 });
    return {
      mode: input.mode, title: `Graded Belt Run (${gradedRun.sizeSystem}, ${gradedRun.geometryKind}, ${String(gradedRun.totalBeltCount)} pcs)`,
      patterns: gradedRun.representativePatterns, gradedRun,
      ...(gradedRun.fastenerAudit !== null ? { fastenerAudit: gradedRun.fastenerAudit } : {}), warnings: gradedRun.warnings,
    };
  }
  if (input.mode === 'lacing-spiral-disc') {
    const lacingDisc = buildLacingAndSpiralDiscPatterns(input.lacingDisc ?? { panelWidthMm: 220, panelHeightMm: 140, cornerRadiusMm: 10, patternKind: 'lace-mexican-round-1color', stackThicknessMm: 3.6 });
    return { mode: input.mode, title: `Edge-Lacing & Spiral Disc CAM (${lacingDisc.lacingPath.patternKind})`, patterns: [lacingDisc.lacedPanelPattern, lacingDisc.spiralDiscPattern], lacingDisc, warnings: lacingDisc.warnings };
  }
  const fIn: FastenerStackupInput = input.fastener ?? { fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2, 3.2], strapWidthMm: 38.1, endDistanceMm: 12.0 };
  const fastenerAudit = evaluateHardwareFastenerStackup(fIn);
  const holeMarker = createHardwareMarkerFromPreset({ id: 'fastener-station', label: fastenerAudit.fastener.label, preset: 'custom-round', position: [fIn.endDistanceMm, fIn.strapWidthMm * 0.5], primaryDiameterMm: fastenerAudit.fastener.shankDiameterMm });
  const patterns: LeatherPattern2D[] = [makePattern(
    `fastener-coupon-${fastenerAudit.fastener.kind}`, `Fastener Stackup Test Coupon (${fastenerAudit.fastener.label})`,
    fastenerAudit.compressedStackMm, makeRoundedRectContour(Math.max(60, fIn.endDistanceMm * 3), fIn.strapWidthMm, 4),
    { cutHoles: holeMarker.cutContours ?? [], hardwareMarkers: [holeMarker], metadata: { fastenerKind: fastenerAudit.fastener.kind, postFitStatus: fastenerAudit.postFitStatus, laserCutSafe: true } },
  )];
  if (fastenerAudit.backerPatch !== null) {
    const bp = fastenerAudit.backerPatch, r = bp.outerDiameterMm * 0.5;
    patterns.push(makePattern(`fastener-backer-${fastenerAudit.fastener.kind}`, `Hardware Backer Patch (${bp.material}, OD ${bp.outerDiameterMm.toFixed(1)} mm)`, bp.backerThicknessMm, bp.outerContour2D.map(([x, y]): Point2D => [x + r, y + r]), { metadata: { materialName: bp.material, laserCutSafe: true } }));
  }
  return { mode: input.mode, title: `Fastener Stackup Audit (${fastenerAudit.fastener.label})`, patterns, fastenerAudit, warnings: fastenerAudit.warnings };
}
