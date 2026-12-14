/**
 * Headless Leathercraft Turned-Bag (`Pique Retourne`) Corner-Dart Relief,
 * Piped-Seam Bias Strip & Cord-Pinch Mechanics, Turn-Inversion Stiffness /
 * Skiving Solver, Cobra Class 4 `ISO 4915-301` Lockstitch vs Hand Saddle-Stitch
 * Tension Balance & Unified Leather Forming Workbench (`EQ-LEATH-017`).
 * Pure TypeScript (0 OCCT WASM / runtime @sjcad/kernel / DOM / Three.js / storage).
 */

import { ensurePolygonWinding } from '@sjcad/interchange';
import {
  DEFAULT_LEATHER_LAYER_MAPPING,
  type FoldCreaseSegment,
  type LeatherPattern2D,
} from '../patterns/pattern-schema.js';
import { classifyNonLaserableMaterial } from '../patterns/specialty-construction.js';
import { computePatternCuttingRuleMm } from '../patterns/specialty-cutlist.js';
import { generateStitchLine, MM_PER_INCH, type Point2D } from '../stitch-line.js';
import {
  buildWetMoldPatternSet,
  LeatherFormingError,
  renderWetMoldCalculationMarkdown,
  type LeatherFormingErrorCode,
  type WetMoldBuckInput,
  type WetMoldToolingResult,
} from './wet-molding-tooling.js';

export type LeatherFormingWorkbenchMode = 'wet-mold-tooling' | 'turned-gusset-darts' | 'seam-tension-balance';
export type TurnedBagTemper = 'firm-vegtan' | 'supple-chrome';
export type TurnedCornerStatus = 'ok' | 'skive-required-warn' | 'unturnable-crease-fail' | 'corner-radius-collapse';
export type SeamStitchMode = 'machine-lockstitch-301' | 'hand-saddle-stitch';
export type NeedleFitStatus = 'ok' | 'needle-too-small-fray-skip' | 'needle-too-large-gaping-hole';
export type SeamTensionBalanceStatus = 'balanced' | 'knots-on-top' | 'knots-on-bottom' | 'hand-pull-imbalance';
export type SeamGoverningFailureMode = 'thread-governed' | 'leather-perforation-governed';

export interface GussetCornerDartInput {
  readonly panelWidthMm?: number | undefined; readonly panelHeightMm?: number | undefined;
  readonly cornerStitchRadiusMm: number; readonly cornerSweepDeg?: number | undefined;
  readonly seamAllowanceMm: number; readonly shellThicknessMm: number;
  readonly linerThicknessMm?: number | undefined; readonly pipingCordDiameterMm?: number | undefined;
  readonly pipingWrapThicknessMm?: number | undefined; readonly seamSkiveReduction?: number | undefined;
  readonly temper?: TurnedBagTemper | undefined; readonly maxDartMouthMm?: number | undefined;
  readonly dartStopClearanceMm?: number | undefined; readonly stitchPitchMm?: number | undefined;
  readonly materialLabel?: string | undefined;
}

export interface GussetCornerDartResult {
  readonly rawSeamBulkMm: number; readonly effectiveSkivedSeamBulkMm: number;
  readonly hasPiping: boolean; readonly minPipingSeamAllowanceMm: number;
  readonly pipingStripWidthMm: number; readonly pipingPinchFail: boolean;
  readonly radiusCollapse: boolean; readonly cornerExcessArcMm: number;
  readonly cornerHoopCompressionRatio: number; readonly dartDepthMm: number;
  readonly dartCountPerCorner: number; readonly dartMouthWidthMm: number;
  readonly dartAngularStepDeg: number; readonly turnInversionIndex: number;
  readonly turnStatus: TurnedCornerStatus; readonly requiredSkiveFractionForOk: number;
  readonly co2LaserSafe: boolean; readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface GussetCornerDartPatternResult {
  readonly analysis: GussetCornerDartResult;
  readonly patterns: readonly LeatherPattern2D[];
  readonly totalCuttingRuleMm: number;
}

export interface SeamTensionBalanceInput {
  readonly stitchMode: SeamStitchMode; readonly stackThicknessMm: number;
  readonly seamLengthMm?: number | undefined; readonly pitchMm: number;
  readonly topThreadDiaMm: number; readonly bobbinThreadDiaMm?: number | undefined;
  readonly topBreakStrengthN: number; readonly bobbinBreakStrengthN?: number | undefined;
  readonly needleNm?: number | undefined; readonly holeLengthMm?: number | undefined;
  readonly topTensionN?: number | undefined; readonly bobbinTensionN?: number | undefined;
  readonly holeDragCoeff?: number | undefined; readonly leatherShearStrengthMpa?: number | undefined;
}

export interface SeamTensionBalanceResult {
  readonly stitchMode: SeamStitchMode; readonly needleBladeDiameterMm: number;
  readonly needleClearanceRatio: number; readonly needleFitStatus: NeedleFitStatus;
  readonly holeFillFactor: number; readonly effectiveTopTensionN: number;
  readonly effectiveBobbinTensionN: number; readonly knotDepthFraction: number;
  readonly knotDepthMm: number; readonly targetCenteringTopTensionN: number;
  readonly tensionBalanceStatus: SeamTensionBalanceStatus; readonly stitchCount: number;
  readonly perforationRatio: number; readonly threadSeamCapacityN: number;
  readonly leatherNetSeamCapacityN: number; readonly governingCapacityN: number;
  readonly governingFailureMode: SeamGoverningFailureMode; readonly singleCutIntegrityRatio: number;
  readonly passed: boolean; readonly warnings: readonly string[];
}

export interface LeatherFormingWorkbenchInput {
  readonly mode: LeatherFormingWorkbenchMode;
  readonly wetMold?: Partial<WetMoldBuckInput> | undefined;
  readonly cornerDart?: Partial<GussetCornerDartInput> | undefined;
  readonly seamBalance?: Partial<SeamTensionBalanceInput> | undefined;
}

export interface LeatherFormingWorkbenchResult {
  readonly mode: LeatherFormingWorkbenchMode; readonly title: string;
  readonly patterns: readonly LeatherPattern2D[]; readonly wetMold: WetMoldToolingResult | null;
  readonly cornerDart: GussetCornerDartResult | null; readonly seamBalance: SeamTensionBalanceResult | null;
  readonly totalCuttingRuleMm: number; readonly co2LaserBlocked: boolean;
  readonly passed: boolean; readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

const DEG_TO_RAD = Math.PI / 180;

function assertPos(v: number, label: string, code: LeatherFormingErrorCode): void {
  if (!Number.isFinite(v) || v <= 0) throw new LeatherFormingError(code, `${label} must be finite > 0; got ${String(v)}.`);
}

function assertNonNeg(v: number, label: string, code: LeatherFormingErrorCode): void {
  if (!Number.isFinite(v) || v < 0) throw new LeatherFormingError(code, `${label} must be finite >= 0; got ${String(v)}.`);
}

function assertRange(v: number, min: number, max: number, label: string, code: LeatherFormingErrorCode): void {
  if (!Number.isFinite(v) || v < min || v > max) {
    throw new LeatherFormingError(code, `${label} must be in [${String(min)}, ${String(max)}]; got ${String(v)}.`);
  }
}

function resolveCornerDartDefaults(input: GussetCornerDartInput) {
  return {
    panelWidthMm: input.panelWidthMm ?? 220.0,
    panelHeightMm: input.panelHeightMm ?? 140.0,
    cornerSweepDeg: input.cornerSweepDeg ?? 90.0,
    linerThicknessMm: input.linerThicknessMm ?? 0.0,
    pipingCordDiameterMm: input.pipingCordDiameterMm ?? 0.0,
    pipingWrapThicknessMm: input.pipingWrapThicknessMm ?? 0.0,
    seamSkiveReduction: input.seamSkiveReduction ?? 0.0,
    temper: input.temper ?? ('firm-vegtan' as TurnedBagTemper),
    maxDartMouthMm: input.maxDartMouthMm ?? 4.0,
    dartStopClearanceMm: input.dartStopClearanceMm ?? 1.5,
    stitchPitchMm: input.stitchPitchMm ?? 3.85,
    materialLabel: input.materialLabel ?? 'W&C Veg-Tan 4 oz',
  };
}

/** Evaluate turned-bag corner V-darts, piping cord-pinch & turn-inversion skiving (`Trap L14`–`L15`, `EQ-LEATH-017`). */
export function evaluateGussetCornerDart(input: GussetCornerDartInput): GussetCornerDartResult {
  const code: LeatherFormingErrorCode = 'INVALID_CORNER_DART_PARAMS';
  assertPos(input.cornerStitchRadiusMm, 'cornerStitchRadiusMm', code);
  assertPos(input.seamAllowanceMm, 'seamAllowanceMm', code);
  assertPos(input.shellThicknessMm, 'shellThicknessMm', code);
  const cfg = resolveCornerDartDefaults(input);
  if (!Number.isFinite(cfg.cornerSweepDeg) || cfg.cornerSweepDeg <= 0 || cfg.cornerSweepDeg > 180) {
    throw new LeatherFormingError(code, `cornerSweepDeg must be in (0, 180]; got ${String(cfg.cornerSweepDeg)}.`);
  }
  assertNonNeg(cfg.linerThicknessMm, 'linerThicknessMm', code);
  assertNonNeg(cfg.pipingCordDiameterMm, 'pipingCordDiameterMm', code);
  assertNonNeg(cfg.pipingWrapThicknessMm, 'pipingWrapThicknessMm', code);
  if (cfg.pipingCordDiameterMm > 0 && cfg.pipingWrapThicknessMm <= 0) {
    throw new LeatherFormingError(code, 'pipingWrapThicknessMm must be > 0 when pipingCordDiameterMm > 0.');
  }
  assertRange(cfg.seamSkiveReduction, 0, 0.7, 'seamSkiveReduction', code);
  assertPos(cfg.maxDartMouthMm, 'maxDartMouthMm', code);
  assertNonNeg(cfg.dartStopClearanceMm, 'dartStopClearanceMm', code);
  assertPos(cfg.stitchPitchMm, 'stitchPitchMm', code);
  const minSpan = 2 * (input.cornerStitchRadiusMm + input.seamAllowanceMm);
  if (!Number.isFinite(cfg.panelWidthMm) || cfg.panelWidthMm <= minSpan) {
    throw new LeatherFormingError(code, `panelWidthMm must be > 2*(R_s + m) (${minSpan.toFixed(3)}).`);
  }
  if (!Number.isFinite(cfg.panelHeightMm) || cfg.panelHeightMm <= minSpan) {
    throw new LeatherFormingError(code, `panelHeightMm must be > 2*(R_s + m) (${minSpan.toFixed(3)}).`);
  }

  const hasPiping = cfg.pipingCordDiameterMm > 0;
  const rawSeamBulkMm =
    2 * (input.shellThicknessMm + cfg.linerThicknessMm) +
    (hasPiping ? 2 * cfg.pipingWrapThicknessMm + cfg.pipingCordDiameterMm : 0);
  const effectiveSkivedSeamBulkMm = rawSeamBulkMm * (1 - cfg.seamSkiveReduction);
  const minPipingSeamAllowanceMm = hasPiping ? cfg.pipingCordDiameterMm / 2 + cfg.pipingWrapThicknessMm + 3.0 : 0;
  const pipingStripWidthMm = hasPiping ? Math.PI * (cfg.pipingCordDiameterMm + cfg.pipingWrapThicknessMm) + 2 * input.seamAllowanceMm : 0;
  const pipingPinchFail = hasPiping && input.seamAllowanceMm < minPipingSeamAllowanceMm;

  const thetaRad = cfg.cornerSweepDeg * DEG_TO_RAD;
  const radiusCollapse = input.cornerStitchRadiusMm <= input.seamAllowanceMm;
  const cornerExcessArcMm =
    input.cornerStitchRadiusMm >= input.seamAllowanceMm
      ? 2 * thetaRad * input.seamAllowanceMm
      : thetaRad * (input.cornerStitchRadiusMm + input.seamAllowanceMm);
  const cornerHoopCompressionRatio = cornerExcessArcMm / (thetaRad * input.cornerStitchRadiusMm);
  const dartDepthMm = Math.max(0, input.seamAllowanceMm - cfg.dartStopClearanceMm);
  const dartCountPerCorner = Math.max(1, Math.ceil(cornerExcessArcMm / cfg.maxDartMouthMm));
  const dartMouthWidthMm = cornerExcessArcMm / dartCountPerCorner;
  const dartAngularStepDeg = cfg.cornerSweepDeg / dartCountPerCorner;

  const turnInversionIndex = effectiveSkivedSeamBulkMm / input.cornerStitchRadiusMm;
  const okMax = cfg.temper === 'firm-vegtan' ? 0.25 : 0.4;
  const warnMax = cfg.temper === 'firm-vegtan' ? 0.38 : 0.55;
  const requiredSkiveFractionForOk = Math.max(0, 1 - (okMax * input.cornerStitchRadiusMm) / rawSeamBulkMm);
  const turnStatus: TurnedCornerStatus = radiusCollapse
    ? 'corner-radius-collapse'
    : turnInversionIndex > warnMax
      ? 'unturnable-crease-fail'
      : turnInversionIndex > okMax
        ? 'skive-required-warn'
        : 'ok';

  const co2LaserSafe = classifyNonLaserableMaterial(cfg.materialLabel) === null;
  const passed = !radiusCollapse && !pipingPinchFail && turnStatus !== 'unturnable-crease-fail';
  const warnings: string[] = [];
  if (radiusCollapse) warnings.push(`Trap L14 corner-radius collapse: R_s ${input.cornerStitchRadiusMm.toFixed(2)} mm <= m ${input.seamAllowanceMm.toFixed(2)} mm.`);
  if (pipingPinchFail) warnings.push(`Trap L14 piping cord pinch: m ${input.seamAllowanceMm.toFixed(2)} mm < ${minPipingSeamAllowanceMm.toFixed(2)} mm.`);
  if (turnStatus === 'unturnable-crease-fail') {
    warnings.push(`Trap L15 unturnable seam crease: Lambda=${turnInversionIndex.toFixed(4)} > ${warnMax.toFixed(2)}; skive >= ${(requiredSkiveFractionForOk * 100).toFixed(1)}%.`);
  } else if (turnStatus === 'skive-required-warn') {
    warnings.push(`Edge skiving recommended: Lambda=${turnInversionIndex.toFixed(4)} > ${okMax.toFixed(2)}; target >= ${(requiredSkiveFractionForOk * 100).toFixed(1)}%.`);
  }
  if (!co2LaserSafe) warnings.push(`DFM-L04 CO2 laser blocked for "${cfg.materialLabel}".`);

  return {
    rawSeamBulkMm, effectiveSkivedSeamBulkMm, hasPiping, minPipingSeamAllowanceMm, pipingStripWidthMm,
    pipingPinchFail, radiusCollapse, cornerExcessArcMm, cornerHoopCompressionRatio, dartDepthMm,
    dartCountPerCorner, dartMouthWidthMm, dartAngularStepDeg, turnInversionIndex, turnStatus,
    requiredSkiveFractionForOk, co2LaserSafe, passed, warnings,
  };
}

function buildRoundedContourCCW(x0: number, y0: number, w: number, h: number, r: number, segs = 8): readonly Point2D[] {
  const corners: readonly (readonly [number, number, number])[] = [
    [x0 + w - r, y0 + r, -Math.PI / 2], [x0 + w - r, y0 + h - r, 0],
    [x0 + r, y0 + h - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI],
  ];
  const pts: Point2D[] = [];
  for (const [cx, cy, a0] of corners) {
    for (let s = 0; s <= segs; s += 1) {
      const a = a0 + (s / segs) * (Math.PI / 2);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return ensurePolygonWinding(pts, true);
}

function buildDartedPanelContourCCW(
  w: number, h: number, rOut: number, dartCount: number, dartMouthMm: number, dartDepthMm: number,
): readonly Point2D[] {
  const corners: readonly (readonly [number, number, number])[] = [
    [w - rOut, rOut, -Math.PI / 2], [w - rOut, h - rOut, 0],
    [rOut, h - rOut, Math.PI / 2], [rOut, rOut, Math.PI],
  ];
  const pts: Point2D[] = [];
  const step = Math.PI / 2 / dartCount;
  const halfDa = Math.min(step * 0.45, (dartMouthMm * 0.5) / rOut);
  const rTip = rOut - dartDepthMm;

  for (const [cx, cy, a0] of corners) {
    pts.push([cx + rOut * Math.cos(a0), cy + rOut * Math.sin(a0)]);
    if (dartDepthMm > 1e-6) {
      for (let k = 0; k < dartCount; k += 1) {
        const aMid = a0 + (k + 0.5) * step;
        pts.push([cx + rOut * Math.cos(aMid - halfDa), cy + rOut * Math.sin(aMid - halfDa)]);
        pts.push([cx + rTip * Math.cos(aMid), cy + rTip * Math.sin(aMid)]);
        pts.push([cx + rOut * Math.cos(aMid + halfDa), cy + rOut * Math.sin(aMid + halfDa)]);
      }
    } else {
      for (let s = 1; s < 4; s += 1) {
        const a = a0 + (s / 4) * (Math.PI / 2);
        pts.push([cx + rOut * Math.cos(a), cy + rOut * Math.sin(a)]);
      }
    }
    pts.push([cx + rOut * Math.cos(a0 + Math.PI / 2), cy + rOut * Math.sin(a0 + Math.PI / 2)]);
  }
  return ensurePolygonWinding(pts, true);
}

/** Synthesize cut-ready V-darted curved bag panel + optional wrapped piping bias strip (`EQ-LEATH-017`). */
export function buildDartedBagPanelAndPiping(input: GussetCornerDartInput): GussetCornerDartPatternResult {
  const analysis = evaluateGussetCornerDart(input);
  const cfg = resolveCornerDartDefaults(input);
  const rOut = input.cornerStitchRadiusMm + input.seamAllowanceMm;
  const cutContour = buildDartedPanelContourCCW(
    cfg.panelWidthMm, cfg.panelHeightMm, rOut, analysis.dartCountPerCorner, analysis.dartMouthWidthMm, analysis.dartDepthMm,
  );
  const netContour = buildRoundedContourCCW(
    input.seamAllowanceMm, input.seamAllowanceMm,
    cfg.panelWidthMm - 2 * input.seamAllowanceMm, cfg.panelHeightMm - 2 * input.seamAllowanceMm,
    input.cornerStitchRadiusMm,
  );
  const stitchLine = generateStitchLine({
    points: netContour, closed: true, pitch: { kind: 'pricking-iron', pitchMm: cfg.stitchPitchMm },
    holeStyle: 'french-slant', distributionMode: 'uniform', edgeMarginMm: 0,
  });

  const patterns: LeatherPattern2D[] = [{
    id: 'turned-bag-darted-panel',
    name: `Dart-Relieved Bag Panel (${cfg.panelWidthMm.toFixed(0)}x${cfg.panelHeightMm.toFixed(0)} mm, ${String(analysis.dartCountPerCorner)} darts/corner)`,
    leatherThicknessMm: input.shellThicknessMm, netContour, cutContour, cutHoles: [], grainDirectionRad: 0,
    stitchLines: [{ specId: 'bag-panel-perimeter', name: 'Turned Seam Stitch Line', stitchLine }],
    skivingZones: [], hardwareMarkers: [], alignmentNotches: [], layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: { role: 'darted-bag-panel', dartCountPerCorner: analysis.dartCountPerCorner, materialName: cfg.materialLabel, laserCutSafe: analysis.co2LaserSafe },
  }];

  if (analysis.hasPiping) {
    const stitchPerimeter = 2 * (cfg.panelWidthMm - 2 * rOut + (cfg.panelHeightMm - 2 * rOut)) + 2 * Math.PI * input.cornerStitchRadiusMm;
    const stripLen = stitchPerimeter + 20.0;
    const stripW = analysis.pipingStripWidthMm;
    const stripContour = ensurePolygonWinding([[0, 0], [stripLen, 0], [stripLen, stripW], [0, stripW]], true);
    const foldCreases: readonly FoldCreaseSegment[] = [
      { id: 'piping-center-fold', start: [0, stripW * 0.5], end: [stripLen, stripW * 0.5], label: 'Cord Wrap Centerline' },
    ];
    patterns.push({
      id: 'turned-bag-piping-strip',
      name: `Piping Bias Strip (${stripLen.toFixed(1)}x${stripW.toFixed(2)} mm)`,
      leatherThicknessMm: cfg.pipingWrapThicknessMm, netContour: stripContour, cutContour: stripContour,
      cutHoles: [], grainDirectionRad: Math.PI / 4, stitchLines: [], skivingZones: [], hardwareMarkers: [],
      alignmentNotches: [], foldCreases, layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
      metadata: { role: 'piping-bias-strip', pipingCordDiameterMm: cfg.pipingCordDiameterMm, pipingStripWidthMm: stripW, materialName: cfg.materialLabel, laserCutSafe: analysis.co2LaserSafe },
    });
  }

  return { analysis, patterns, totalCuttingRuleMm: patterns.reduce((sum, p) => sum + computePatternCuttingRuleMm(p), 0) };
}

/** Evaluate Cobra Class 4 lockstitch vs hand saddle-stitch tension equilibrium & capacity (`Trap L16`, `EQ-LEATH-017`). */
export function evaluateSeamTensionBalance(input: SeamTensionBalanceInput): SeamTensionBalanceResult {
  const code: LeatherFormingErrorCode = 'INVALID_SEAM_BALANCE_PARAMS';
  if (input.stitchMode !== 'machine-lockstitch-301' && input.stitchMode !== 'hand-saddle-stitch') {
    throw new LeatherFormingError(code, `Unsupported stitchMode "${String(input.stitchMode)}".`);
  }
  assertPos(input.stackThicknessMm, 'stackThicknessMm', code);
  const seamLengthMm = input.seamLengthMm ?? 100.0;
  assertPos(seamLengthMm, 'seamLengthMm', code);
  assertPos(input.pitchMm, 'pitchMm', code);
  assertPos(input.topThreadDiaMm, 'topThreadDiaMm', code);
  const bobbinThreadDiaMm = input.bobbinThreadDiaMm ?? input.topThreadDiaMm;
  assertPos(bobbinThreadDiaMm, 'bobbinThreadDiaMm', code);
  assertPos(input.topBreakStrengthN, 'topBreakStrengthN', code);
  const bobbinBreakStrengthN = input.bobbinBreakStrengthN ?? input.topBreakStrengthN;
  assertPos(bobbinBreakStrengthN, 'bobbinBreakStrengthN', code);
  const needleNm = input.needleNm ?? 200;
  assertPos(needleNm, 'needleNm', code);
  const holeLengthMm = input.holeLengthMm ?? 1.4;
  assertPos(holeLengthMm, 'holeLengthMm', code);
  const topTensionN = input.topTensionN ?? 10.0;
  assertPos(topTensionN, 'topTensionN', code);
  const bobbinTensionN = input.bobbinTensionN ?? 10.0;
  assertPos(bobbinTensionN, 'bobbinTensionN', code);
  const holeDragCoeff = input.holeDragCoeff ?? 0.35;
  assertRange(holeDragCoeff, 0, 2.0, 'holeDragCoeff', code);
  const leatherShearStrengthMpa = input.leatherShearStrengthMpa ?? 15.0;
  assertPos(leatherShearStrengthMpa, 'leatherShearStrengthMpa', code);

  const needleBladeDiameterMm = needleNm / 100;
  const needleClearanceRatio = needleBladeDiameterMm / input.topThreadDiaMm;
  const isSaddle = input.stitchMode === 'hand-saddle-stitch';
  const needleFitStatus: NeedleFitStatus = isSaddle
    ? 'ok'
    : needleClearanceRatio < 2.6
      ? 'needle-too-small-fray-skip'
      : needleClearanceRatio > 4.2
        ? 'needle-too-large-gaping-hole'
        : 'ok';

  const holeFillFactor =
    (input.topThreadDiaMm * input.topThreadDiaMm + bobbinThreadDiaMm * bobbinThreadDiaMm) /
    (needleBladeDiameterMm * needleBladeDiameterMm);
  const topDrag = 1 + holeDragCoeff * (input.topThreadDiaMm / needleBladeDiameterMm);
  const bobDrag = 1 + holeDragCoeff * (bobbinThreadDiaMm / needleBladeDiameterMm);
  const effectiveTopTensionN = topTensionN / topDrag;
  const effectiveBobbinTensionN = bobbinTensionN / bobDrag;
  const knotDepthFraction = effectiveBobbinTensionN / (effectiveTopTensionN + effectiveBobbinTensionN);
  const knotDepthMm = knotDepthFraction * input.stackThicknessMm;
  const targetCenteringTopTensionN = bobbinTensionN * (topDrag / bobDrag);

  const tensionBalanceStatus: SeamTensionBalanceStatus = isSaddle
    ? Math.abs(knotDepthFraction - 0.5) > 0.15 ? 'hand-pull-imbalance' : 'balanced'
    : knotDepthFraction < 0.35 ? 'knots-on-top' : knotDepthFraction > 0.65 ? 'knots-on-bottom' : 'balanced';

  const stitchCount = Math.max(1, Math.floor(seamLengthMm / input.pitchMm));
  const perforationRatio = holeLengthMm / input.pitchMm;
  const etaKnot = isSaddle ? 0.8 : 0.65;
  const threadSeamCapacityN = 2 * stitchCount * etaKnot * Math.min(input.topBreakStrengthN, bobbinBreakStrengthN);
  const leatherNetSeamCapacityN = seamLengthMm * Math.max(0, 1 - perforationRatio) * input.stackThicknessMm * leatherShearStrengthMpa;
  const governingCapacityN = Math.min(threadSeamCapacityN, leatherNetSeamCapacityN);
  const governingFailureMode: SeamGoverningFailureMode =
    leatherNetSeamCapacityN < threadSeamCapacityN ? 'leather-perforation-governed' : 'thread-governed';
  const singleCutIntegrityRatio = isSaddle ? 1.0 : 0.0;
  const passed = needleFitStatus === 'ok' && tensionBalanceStatus === 'balanced' && perforationRatio < 0.5 && governingCapacityN > 0;

  const warnings: string[] = [];
  if (needleFitStatus !== 'ok') warnings.push(`Trap L16 needle clearance ${needleFitStatus}: rho_clr = ${needleClearanceRatio.toFixed(3)}.`);
  if (tensionBalanceStatus !== 'balanced') {
    warnings.push(`Trap L16 tension imbalance (${tensionBalanceStatus}): z* = ${knotDepthFraction.toFixed(4)}; target F_top = ${targetCenteringTopTensionN.toFixed(3)} N.`);
  }
  if (perforationRatio >= 0.5) warnings.push(`Excessive perforation: d_hole/p = ${(perforationRatio * 100).toFixed(1)}% >= 50.0%.`);

  return {
    stitchMode: input.stitchMode, needleBladeDiameterMm, needleClearanceRatio, needleFitStatus, holeFillFactor,
    effectiveTopTensionN, effectiveBobbinTensionN, knotDepthFraction, knotDepthMm, targetCenteringTopTensionN,
    tensionBalanceStatus, stitchCount, perforationRatio, threadSeamCapacityN, leatherNetSeamCapacityN,
    governingCapacityN, governingFailureMode, singleCutIntegrityRatio, passed, warnings,
  };
}

type WorkbenchCore = Omit<LeatherFormingWorkbenchResult, 'calculationSheetMarkdown' | 'reportJson'>;

function renderCoreMarkdown(result: WorkbenchCore): string {
  if (result.wetMold !== null) return renderWetMoldCalculationMarkdown(result.wetMold);
  if (result.cornerDart !== null) {
    const c = result.cornerDart;
    const lines: string[] = [
      '# Turned-Bag Corner-Dart & Piping Mechanics Sheet (EQ-LEATH-017)', '',
      `- Status: \`${c.passed ? 'PASS' : 'FAIL'}\` | Turn Status: \`${c.turnStatus}\` | CO2 Laser Safe: \`${String(c.co2LaserSafe)}\``,
      `- Seam Bulk: \`raw = ${c.rawSeamBulkMm.toFixed(3)} mm\`, \`effective = ${c.effectiveSkivedSeamBulkMm.toFixed(3)} mm\` | Turn Index: \`Lambda = ${c.turnInversionIndex.toFixed(4)}\` (\`skiveReq = ${(c.requiredSkiveFractionForOk * 100).toFixed(2)}%\`)`,
      `- Corner Relief: \`excessArc = ${c.cornerExcessArcMm.toFixed(3)} mm\`, \`hoopRatio = ${c.cornerHoopCompressionRatio.toFixed(4)}\`, \`darts/corner = ${String(c.dartCountPerCorner)}\`, \`mouth = ${c.dartMouthWidthMm.toFixed(3)} mm\`, \`depth = ${c.dartDepthMm.toFixed(3)} mm\`, \`step = ${c.dartAngularStepDeg.toFixed(3)} deg\``,
      `- Piping: \`enabled = ${String(c.hasPiping)}\`, \`minSeamM = ${c.minPipingSeamAllowanceMm.toFixed(3)} mm\`, \`stripW = ${c.pipingStripWidthMm.toFixed(3)} mm\`, \`pinchFail = ${String(c.pipingPinchFail)}\``,
    ];
    if (c.warnings.length > 0) lines.push('', '## Warnings', ...c.warnings.map((w) => `- ${w}`));
    return `${lines.join('\n')}\n`;
  }
  const s = result.seamBalance!;
  const lines: string[] = [
    '# Seam Tension Balance & Capacity Sheet (EQ-LEATH-017)', '',
    `- Status: \`${s.passed ? 'PASS' : 'FAIL'}\` | Mode: \`${s.stitchMode}\` | Single-Cut Integrity: \`${s.singleCutIntegrityRatio.toFixed(2)}\``,
    `- Needle Fit: \`d_ndl = ${s.needleBladeDiameterMm.toFixed(2)} mm\`, \`rho_clr = ${s.needleClearanceRatio.toFixed(3)}\` (\`${s.needleFitStatus}\`), \`phi_fill = ${s.holeFillFactor.toFixed(4)}\``,
    `- Knot Equilibrium: \`z* = ${s.knotDepthFraction.toFixed(6)}\` (\`${s.knotDepthMm.toFixed(3)} mm\`), \`targetTopTension = ${s.targetCenteringTopTensionN.toFixed(6)} N\` (\`${s.tensionBalanceStatus}\`)`,
    `- Seam Capacity: \`stitches = ${String(s.stitchCount)}\`, \`perforation = ${(s.perforationRatio * 100).toFixed(2)}%\`, \`threadCap = ${s.threadSeamCapacityN.toFixed(2)} N\`, \`leatherCap = ${s.leatherNetSeamCapacityN.toFixed(2)} N\`, \`governing = ${s.governingCapacityN.toFixed(2)} N\` (\`${s.governingFailureMode}\`)`,
  ];
  if (s.warnings.length > 0) lines.push('', '## Warnings', ...s.warnings.map((w) => `- ${w}`));
  return `${lines.join('\n')}\n`;
}

function serializeCoreJson(result: WorkbenchCore): string {
  return `${JSON.stringify({
    mode: result.mode, title: result.title, patternIds: result.patterns.map((p) => p.id),
    wetMold: result.wetMold, cornerDart: result.cornerDart, seamBalance: result.seamBalance,
    totalCuttingRuleMm: result.totalCuttingRuleMm, co2LaserBlocked: result.co2LaserBlocked,
    passed: result.passed, warnings: result.warnings,
  }, null, 2)}\n`;
}

function finalizeWorkbench(core: WorkbenchCore, md?: string): LeatherFormingWorkbenchResult {
  return { ...core, calculationSheetMarkdown: md ?? renderCoreMarkdown(core), reportJson: serializeCoreJson(core) };
}

/** Render `K-08 3x` byte-identical LF-only zero-timestamp Markdown sheet for all 3 workbench modes. */
export function renderLeatherFormingMarkdown(result: LeatherFormingWorkbenchResult): string {
  return renderCoreMarkdown(result);
}

/** Serialize `K-08 3x` deterministic LF-only zero-timestamp JSON report for the forming workbench. */
export function serializeLeatherFormingJson(result: LeatherFormingWorkbenchResult): string {
  return serializeCoreJson(result);
}

/** Unified Leathercraft Forming & Seam Mechanics workbench dispatcher (all 3 modes). */
export function buildLeatherFormingWorkbench(input: LeatherFormingWorkbenchInput): LeatherFormingWorkbenchResult {
  if (input.mode === 'wet-mold-tooling') {
    const merged: WetMoldBuckInput = {
      buckLengthMm: 120, buckWidthMm: 50, drawDepthMm: 16, topEdgeRadiusMm: 10, planCornerRadiusMm: 15,
      draftAngleDeg: 8, dryThicknessMm: 2.8, ...input.wetMold,
    };
    const set = buildWetMoldPatternSet(merged);
    return finalizeWorkbench({
      mode: input.mode,
      title: `Wet-Mold Tooling & Blank Set (${merged.buckLengthMm.toFixed(0)}x${merged.buckWidthMm.toFixed(0)}x${merged.drawDepthMm.toFixed(0)} mm)`,
      patterns: set.patterns, wetMold: set.tooling, cornerDart: null, seamBalance: null,
      totalCuttingRuleMm: set.totalCuttingRuleMm, co2LaserBlocked: !set.tooling.co2LaserSafe,
      passed: set.tooling.passed, warnings: set.tooling.warnings,
    }, set.calculationSheetMarkdown);
  }

  if (input.mode === 'turned-gusset-darts') {
    const merged: GussetCornerDartInput = {
      panelWidthMm: 220, panelHeightMm: 140, cornerStitchRadiusMm: 25, seamAllowanceMm: 8, shellThicknessMm: 1.6,
      linerThicknessMm: 0.8, pipingCordDiameterMm: 2.5, pipingWrapThicknessMm: 0.8, seamSkiveReduction: 0.45,
      temper: 'firm-vegtan', ...input.cornerDart,
    };
    const res = buildDartedBagPanelAndPiping(merged);
    return finalizeWorkbench({
      mode: input.mode,
      title: `Turned-Bag Corner Darts & Piping (R_s=${merged.cornerStitchRadiusMm.toFixed(1)} mm, ${String(res.analysis.dartCountPerCorner)} darts/corner)`,
      patterns: res.patterns, wetMold: null, cornerDart: res.analysis, seamBalance: null,
      totalCuttingRuleMm: res.totalCuttingRuleMm, co2LaserBlocked: !res.analysis.co2LaserSafe,
      passed: res.analysis.passed, warnings: res.analysis.warnings,
    });
  }

  if (input.mode === 'seam-tension-balance') {
    const merged: SeamTensionBalanceInput = {
      stitchMode: 'machine-lockstitch-301', stackThicknessMm: 6.4, seamLengthMm: 100, pitchMm: MM_PER_INCH / 6,
      topThreadDiaMm: 0.59, bobbinThreadDiaMm: 0.5, topBreakStrengthN: 178, bobbinBreakStrengthN: 133,
      needleNm: 200, holeLengthMm: 1.4, topTensionN: 10.144828, bobbinTensionN: 10.0, holeDragCoeff: 0.35,
      leatherShearStrengthMpa: 15.0, ...input.seamBalance,
    };
    const seamBalance = evaluateSeamTensionBalance(merged);
    const couponLen = (merged.seamLengthMm ?? 100) + 20.0;
    const couponWid = Math.max(40.0, merged.stackThicknessMm * 6.0);
    const couponContour = ensurePolygonWinding([[0, 0], [couponLen, 0], [couponLen, couponWid], [0, couponWid]], true);
    const stitchLine = generateStitchLine({
      points: [[10.0, couponWid * 0.5], [couponLen - 10.0, couponWid * 0.5]], closed: false,
      pitch: { kind: 'pricking-iron', pitchMm: merged.pitchMm },
      holeStyle: merged.stitchMode === 'hand-saddle-stitch' ? 'french-slant' : 'diamond',
      distributionMode: 'uniform', edgeMarginMm: 0,
    });
    const coupon: LeatherPattern2D = {
      id: `seam-tension-coupon-${merged.stitchMode}`,
      name: `Seam Tension Test Coupon (${merged.stitchMode}, z*=${seamBalance.knotDepthFraction.toFixed(3)})`,
      leatherThicknessMm: merged.stackThicknessMm, netContour: couponContour, cutContour: couponContour,
      cutHoles: [], grainDirectionRad: 0,
      stitchLines: [{ specId: 'seam-tension-line', name: 'Evaluated Seam Line', stitchLine }],
      skivingZones: [], hardwareMarkers: [], alignmentNotches: [], layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
      metadata: { role: 'seam-tension-coupon', stitchMode: merged.stitchMode, laserCutSafe: true },
    };
    return finalizeWorkbench({
      mode: input.mode, title: `Seam Tension Balance & Capacity (${merged.stitchMode})`,
      patterns: [coupon], wetMold: null, cornerDart: null, seamBalance,
      totalCuttingRuleMm: computePatternCuttingRuleMm(coupon), co2LaserBlocked: false,
      passed: seamBalance.passed, warnings: seamBalance.warnings,
    });
  }

  throw new LeatherFormingError('INVALID_FORMING_WORKBENCH_PARAMS', `Unsupported leather forming workbench mode "${String(input.mode)}".`);
}
