/**
 * Headless Leathercraft Rolled-Handle Core-Wrap, Arch-Bend Buckling,
 * D-Ring / Cast Hardware Folded Chape Wrap, Bar Bearing Crush, Box-X /
 * Box-Only / Double-Bar Stitch-Shear vs Top-Row "Postage-Stamp" Perforation
 * Tear-Out & Unified Leather Closure Workbench (`EQ-LEATH-019`).
 * Pure TypeScript (0 OCCT WASM / runtime @sjcad/kernel / DOM / Three.js / storage).
 */

import { ensurePolygonWinding } from '@sjcad/interchange';
import { COBRA_CLASS_4_MAX_STACK_MM } from '../dfm/leather-dfm.js';
import { DEFAULT_LEATHER_LAYER_MAPPING, type AlignmentNotch, type FoldCreaseSegment, type LeatherPattern2D, type PatternStitchLine, type SkivingZone } from '../patterns/pattern-schema.js';
import { classifyNonLaserableMaterial } from '../patterns/specialty-construction.js';
import { computePatternCuttingRuleMm } from '../patterns/specialty-cutlist.js';
import { generateStitchLine, MM_PER_INCH, type Point2D } from '../stitch-line.js';
import { buildZipperChannelPatternSet, LeatherClosureError, renderZipperChannelMarkdown, type ClosureSourceTag, type LeatherClosureErrorCode, type ZipperChannelCornerInput, type ZipperChannelCornerResult } from './zipper-channel-and-corners.js';

export type LeatherClosureWorkbenchMode = 'zipper-channel-corners' | 'handle-chape-anchor' | 'full-closure-workbench';
export type HandleWrapGrainStatus = 'ok' | 'high-wrap-strain-warn' | 'wrap-grain-crack-fail';
export type HandleArchBendStatus = 'straight-ok' | 'ok' | 'pre-curve-recommended-warn' | 'underside-buckle-fail';
export type ChapeBarFitStatus = 'ok' | 'chape-slop-twist-warn' | 'chape-jam-fail';
export type AnchorStitchPatternKind = 'box-x' | 'box-only' | 'double-bar';
export type AnchorGoverningMode =
  | 'd-ring-bearing-governed' | 'leather-perforation-governed'
  | 'thread-shear-governed' | 'fold-crest-tensile-governed';
export type AnchorStructuralStatus =
  | 'ok' | 'low-safety-margin-warn' | 'structural-overload-fail' | 'postage-stamp-perforation-fail';

export const DEFAULT_HANDLE_CORD_FOOT_MM = 2.5;
export const DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA = 10.0;
export const DEFAULT_ANCHOR_KNOT_EFFICIENCY = 0.7;
export const DEFAULT_ANCHOR_LOAD_SHARE_FACTOR = 0.65;

export interface RolledHandleWrapInput {
  readonly coreDiameterMm: number; readonly wrapThicknessMm: number; readonly handleLengthMm?: number | undefined;
  readonly wrapNeutralAxisK?: number | undefined; readonly flangeStitchMarginMm?: number | undefined;
  readonly flangeEdgeMarginMm?: number | undefined; readonly cordFootHalfWidthMm?: number | undefined;
  readonly archCenterlineRadiusMm?: number | null | undefined; readonly archSweepDeg?: number | undefined;
  readonly stitchPitchMm?: number | undefined; readonly materialLabel?: string | undefined;
}

export interface RolledHandleWrapResult {
  readonly sourceTag: ClosureSourceTag; readonly coreWrapNeutralArcMm: number; readonly handleBlankWidthMm: number;
  readonly naiveFlatWidthMm: number; readonly neutralAxisWidthPenaltyMm: number; readonly outerGrainWrapStrainPct: number;
  readonly grainStatus: HandleWrapGrainStatus; readonly minFlangeStitchMarginMm: number; readonly cordFootCollision: boolean;
  readonly finishedOuterDiameterMm: number; readonly archInnerCompressiveStrainPct: number;
  readonly archOuterInnerDiffMm: number; readonly archBendStatus: HandleArchBendStatus;
  readonly co2LaserSafe: boolean; readonly passed: boolean; readonly warnings: readonly string[];
}

export interface DRingChapeAnchorInput {
  readonly chapeWidthMm: number; readonly chapeThicknessMm: number; readonly chapeFoldThicknessMm?: number | undefined;
  readonly chapeNeutralAxisK?: number | undefined; readonly dRingInnerWidthMm: number; readonly dRingBarDiameterMm: number;
  readonly anchorFrontLengthMm?: number | undefined; readonly anchorReturnLengthMm?: number | undefined;
  readonly designLoadN: number; readonly allowableBearingMpa?: number | undefined;
  readonly leatherTensileStrengthMpa?: number | undefined; readonly stitchPattern?: AnchorStitchPatternKind | undefined;
  readonly sideStitchMarginMm?: number | undefined; readonly boxHeightMm?: number | undefined;
  readonly stitchPitchMm?: number | undefined; readonly needleHoleDiaMm?: number | undefined;
  readonly threadBreakStrengthN?: number | undefined; readonly knotEfficiency?: number | undefined;
  readonly loadShareFactor?: number | undefined; readonly materialLabel?: string | undefined;
}

export interface DRingChapeAnchorResult {
  readonly sourceTag: ClosureSourceTag; readonly barLateralClearanceMm: number; readonly barFitStatus: ChapeBarFitStatus;
  readonly barWrapNeutralLengthMm: number; readonly barWrapNaiveLengthMm: number; readonly unfoldedChapeBlankLengthMm: number;
  readonly barBearingStressMpa: number; readonly bearingCapacityN: number; readonly bearingSafetyFactor: number;
  readonly foldCrestTensileStressMpa: number; readonly foldCrestCapacityN: number; readonly stitchBoxWidthMm: number;
  readonly horizontalSegmentCount: number; readonly topRowHoleCount: number; readonly verticalSegmentCount: number;
  readonly diagonalSpanMm: number; readonly diagonalSegmentCount: number; readonly totalActiveStitchSegments: number;
  readonly threadShearCapacityN: number; readonly topRowPerforationRatio: number; readonly topRowNetLeatherWidthMm: number;
  readonly leatherNetTearCapacityN: number; readonly governingCapacityN: number; readonly governingMode: AnchorGoverningMode;
  readonly structuralSafetyFactor: number; readonly structuralStatus: AnchorStructuralStatus;
  readonly co2LaserSafe: boolean; readonly passed: boolean; readonly warnings: readonly string[];
}

export interface HandleAndAnchorPatternSetResult {
  readonly handle: RolledHandleWrapResult; readonly anchor: DRingChapeAnchorResult;
  readonly patterns: readonly [LeatherPattern2D, LeatherPattern2D];
  readonly totalCuttingRuleMm: number; readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

export interface LeatherClosureWorkbenchInput {
  readonly mode: LeatherClosureWorkbenchMode; readonly zipper?: ZipperChannelCornerInput | undefined;
  readonly handle?: RolledHandleWrapInput | undefined; readonly anchor?: DRingChapeAnchorInput | undefined;
}

export interface LeatherClosureWorkbenchResult {
  readonly mode: LeatherClosureWorkbenchMode; readonly zipper: ZipperChannelCornerResult | null;
  readonly handle: RolledHandleWrapResult | null; readonly anchor: DRingChapeAnchorResult | null;
  readonly patterns: readonly LeatherPattern2D[]; readonly totalCuttingRuleMm: number;
  readonly co2LaserBlocked: boolean; readonly passed: boolean; readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

const DEG_TO_RAD = Math.PI / 180;
const DEFAULT_LEATHER_TENSILE_MPA = 22.0;
const DEFAULT_THREAD_BREAK_N = 133.0;
const VALID_PATTERNS = new Set<string>(['box-x', 'box-only', 'double-bar']);

function assertPos(v: number, label: string, code: LeatherClosureErrorCode): void {
  if (!Number.isFinite(v) || v <= 0) throw new LeatherClosureError(code, `${label} must be finite > 0; got ${String(v)}.`);
}

function assertRange(v: number, min: number, max: number, label: string, code: LeatherClosureErrorCode): void {
  if (!Number.isFinite(v) || v < min || v > max) {
    throw new LeatherClosureError(code, `${label} must be in [${String(min)}, ${String(max)}]; got ${String(v)}.`);
  }
}

function resolveHandleDefaults(input: RolledHandleWrapInput) {
  return {
    handleLengthMm: input.handleLengthMm ?? 260.0, wrapNeutralAxisK: input.wrapNeutralAxisK ?? 0.45,
    flangeStitchMarginMm: input.flangeStitchMarginMm ?? 3.5, flangeEdgeMarginMm: input.flangeEdgeMarginMm ?? 3.0,
    cordFootHalfWidthMm: input.cordFootHalfWidthMm ?? DEFAULT_HANDLE_CORD_FOOT_MM,
    archCenterlineRadiusMm: input.archCenterlineRadiusMm ?? null, archSweepDeg: input.archSweepDeg ?? 120.0,
    stitchPitchMm: input.stitchPitchMm ?? 3.629, materialLabel: input.materialLabel ?? 'W&C Veg-Tan 4 oz',
  };
}

/** Evaluate rolled leather handle core-wrap blank, grain strain & arch-bend buckling (`EQ-LEATH-019`). */
export function evaluateRolledHandleWrap(input: RolledHandleWrapInput): RolledHandleWrapResult {
  const code: LeatherClosureErrorCode = 'INVALID_ROLLED_HANDLE_PARAMS';
  assertPos(input.coreDiameterMm, 'coreDiameterMm', code);
  assertPos(input.wrapThicknessMm, 'wrapThicknessMm', code);
  const cfg = resolveHandleDefaults(input);
  assertPos(cfg.handleLengthMm, 'handleLengthMm', code);
  assertRange(cfg.wrapNeutralAxisK, 0.35, 0.55, 'wrapNeutralAxisK', code);
  assertPos(cfg.flangeStitchMarginMm, 'flangeStitchMarginMm', code);
  assertPos(cfg.flangeEdgeMarginMm, 'flangeEdgeMarginMm', code);
  assertPos(cfg.cordFootHalfWidthMm, 'cordFootHalfWidthMm', code);
  const finishedOuterDiameterMm = input.coreDiameterMm + 2 * input.wrapThicknessMm;
  if (cfg.archCenterlineRadiusMm !== null) {
    if (!Number.isFinite(cfg.archCenterlineRadiusMm) || cfg.archCenterlineRadiusMm <= finishedOuterDiameterMm / 2) {
      throw new LeatherClosureError(code, 'archCenterlineRadiusMm must be finite > finishedOuterDiameterMm / 2.');
    }
  }
  if (!Number.isFinite(cfg.archSweepDeg) || cfg.archSweepDeg <= 0 || cfg.archSweepDeg > 180) {
    throw new LeatherClosureError(code, 'archSweepDeg must be in (0, 180].');
  }
  assertPos(cfg.stitchPitchMm, 'stitchPitchMm', code);

  const sourceTag: ClosureSourceTag =
    input.cordFootHalfWidthMm !== undefined && input.cordFootHalfWidthMm !== DEFAULT_HANDLE_CORD_FOOT_MM
      ? 'owner-measured'
      : 'reference-default';
  const coreWrapNeutralArcMm = Math.PI * (input.coreDiameterMm + 2 * cfg.wrapNeutralAxisK * input.wrapThicknessMm);
  const flangeTotal = 2 * (cfg.flangeStitchMarginMm + cfg.flangeEdgeMarginMm);
  const handleBlankWidthMm = coreWrapNeutralArcMm + flangeTotal;
  const naiveFlatWidthMm = Math.PI * input.coreDiameterMm + flangeTotal;
  const neutralAxisWidthPenaltyMm = handleBlankWidthMm - naiveFlatWidthMm;
  const outerGrainWrapStrainPct =
    (((1 - cfg.wrapNeutralAxisK) * input.wrapThicknessMm) / (input.coreDiameterMm / 2 + cfg.wrapNeutralAxisK * input.wrapThicknessMm)) * 100;
  const grainStatus: HandleWrapGrainStatus =
    outerGrainWrapStrainPct > 22.0 ? 'wrap-grain-crack-fail' : outerGrainWrapStrainPct > 16.0 ? 'high-wrap-strain-warn' : 'ok';
  const minFlangeStitchMarginMm = cfg.cordFootHalfWidthMm + 0.5;
  const cordFootCollision = cfg.flangeStitchMarginMm < minFlangeStitchMarginMm;

  let archInnerCompressiveStrainPct = 0;
  let archOuterInnerDiffMm = 0;
  let archBendStatus: HandleArchBendStatus = 'straight-ok';
  let archArcLengthMm = 0;
  if (cfg.archCenterlineRadiusMm !== null) {
    archInnerCompressiveStrainPct = -(finishedOuterDiameterMm / (2 * cfg.archCenterlineRadiusMm)) * 100;
    archOuterInnerDiffMm = cfg.archSweepDeg * DEG_TO_RAD * finishedOuterDiameterMm;
    archArcLengthMm = cfg.archCenterlineRadiusMm * cfg.archSweepDeg * DEG_TO_RAD;
    const absArch = Math.abs(archInnerCompressiveStrainPct);
    archBendStatus = absArch > 18.0 ? 'underside-buckle-fail' : absArch > 10.0 ? 'pre-curve-recommended-warn' : 'ok';
  }

  const co2LaserSafe = classifyNonLaserableMaterial(cfg.materialLabel) === null;
  const warnings: string[] = [];
  if (grainStatus === 'wrap-grain-crack-fail') warnings.push(`Trap L20 outer-grain wrap crack fail: strain ${outerGrainWrapStrainPct.toFixed(2)}% > 22.0%.`);
  else if (grainStatus === 'high-wrap-strain-warn') warnings.push(`High handle wrap grain strain warning: ${outerGrainWrapStrainPct.toFixed(2)}% > 16.0%.`);
  if (cordFootCollision) warnings.push(`Cord-foot flange collision: m_s ${cfg.flangeStitchMarginMm.toFixed(2)} mm < ${minFlangeStitchMarginMm.toFixed(2)} mm.`);
  if (archBendStatus === 'underside-buckle-fail') warnings.push(`Trap L20 handle arch underside buckle fail: ${archInnerCompressiveStrainPct.toFixed(2)}% (exceeds -18.0%).`);
  else if (archBendStatus === 'pre-curve-recommended-warn') warnings.push(`Pre-curve rolled handle on arch form: underside strain ${archInnerCompressiveStrainPct.toFixed(2)}%.`);
  if (cfg.archCenterlineRadiusMm !== null && cfg.handleLengthMm < archArcLengthMm) {
    warnings.push(`Handle blank length ${cfg.handleLengthMm.toFixed(2)} mm < arch arc ${archArcLengthMm.toFixed(2)} mm.`);
  }
  if (!co2LaserSafe) warnings.push(`DFM-L04 CO2 laser blocked for "${cfg.materialLabel}"; cut via clicker die or drag knife.`);

  const passed = grainStatus !== 'wrap-grain-crack-fail' && !cordFootCollision && archBendStatus !== 'underside-buckle-fail';
  return {
    sourceTag, coreWrapNeutralArcMm, handleBlankWidthMm, naiveFlatWidthMm, neutralAxisWidthPenaltyMm,
    outerGrainWrapStrainPct, grainStatus, minFlangeStitchMarginMm, cordFootCollision, finishedOuterDiameterMm,
    archInnerCompressiveStrainPct, archOuterInnerDiffMm, archBendStatus, co2LaserSafe, passed, warnings,
  };
}

function resolveAnchorDefaults(input: DRingChapeAnchorInput) {
  return {
    chapeFoldThicknessMm: input.chapeFoldThicknessMm ?? input.chapeThicknessMm, chapeNeutralAxisK: input.chapeNeutralAxisK ?? 0.45,
    anchorFrontLengthMm: input.anchorFrontLengthMm ?? 32.0, anchorReturnLengthMm: input.anchorReturnLengthMm ?? 28.0,
    allowableBearingMpa: input.allowableBearingMpa ?? DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA,
    leatherTensileStrengthMpa: input.leatherTensileStrengthMpa ?? DEFAULT_LEATHER_TENSILE_MPA,
    stitchPattern: input.stitchPattern ?? ('box-x' as AnchorStitchPatternKind),
    sideStitchMarginMm: input.sideStitchMarginMm ?? 3.5, boxHeightMm: input.boxHeightMm ?? 24.0,
    stitchPitchMm: input.stitchPitchMm ?? MM_PER_INCH / 6, needleHoleDiaMm: input.needleHoleDiaMm ?? 1.4,
    threadBreakStrengthN: input.threadBreakStrengthN ?? DEFAULT_THREAD_BREAK_N,
    knotEfficiency: input.knotEfficiency ?? DEFAULT_ANCHOR_KNOT_EFFICIENCY,
    loadShareFactor: input.loadShareFactor ?? DEFAULT_ANCHOR_LOAD_SHARE_FACTOR,
    materialLabel: input.materialLabel ?? 'W&C Veg-Tan 8 oz',
  };
}

/** Evaluate D-ring / cast hardware folded chape fit, bar bearing & Box-X load path vs perforation (`EQ-LEATH-019`). */
export function evaluateDRingChapeAnchor(input: DRingChapeAnchorInput): DRingChapeAnchorResult {
  const code: LeatherClosureErrorCode = 'INVALID_DRING_ANCHOR_PARAMS';
  assertPos(input.chapeWidthMm, 'chapeWidthMm', code);
  assertPos(input.chapeThicknessMm, 'chapeThicknessMm', code);
  assertPos(input.dRingInnerWidthMm, 'dRingInnerWidthMm', code);
  assertPos(input.dRingBarDiameterMm, 'dRingBarDiameterMm', code);
  assertPos(input.designLoadN, 'designLoadN', code);
  const cfg = resolveAnchorDefaults(input);
  assertPos(cfg.chapeFoldThicknessMm, 'chapeFoldThicknessMm', code);
  if (cfg.chapeFoldThicknessMm > input.chapeThicknessMm) {
    throw new LeatherClosureError(code, 'chapeFoldThicknessMm must be <= chapeThicknessMm.');
  }
  assertRange(cfg.chapeNeutralAxisK, 0.35, 0.55, 'chapeNeutralAxisK', code);
  assertPos(cfg.anchorFrontLengthMm, 'anchorFrontLengthMm', code);
  assertPos(cfg.anchorReturnLengthMm, 'anchorReturnLengthMm', code);
  assertPos(cfg.allowableBearingMpa, 'allowableBearingMpa', code);
  assertPos(cfg.leatherTensileStrengthMpa, 'leatherTensileStrengthMpa', code);
  if (!VALID_PATTERNS.has(cfg.stitchPattern)) throw new LeatherClosureError(code, `Unsupported stitchPattern "${String(cfg.stitchPattern)}".`);
  assertPos(cfg.sideStitchMarginMm, 'sideStitchMarginMm', code);
  if (2 * cfg.sideStitchMarginMm >= input.chapeWidthMm) throw new LeatherClosureError(code, '2 * sideStitchMarginMm must be < chapeWidthMm.');
  const minAnchorLen = Math.min(cfg.anchorFrontLengthMm, cfg.anchorReturnLengthMm);
  assertPos(cfg.boxHeightMm, 'boxHeightMm', code);
  if (cfg.boxHeightMm > minAnchorLen) {
    throw new LeatherClosureError(code, 'boxHeightMm must be <= min(anchorFrontLengthMm, anchorReturnLengthMm).');
  }
  assertPos(cfg.stitchPitchMm, 'stitchPitchMm', code);
  assertPos(cfg.needleHoleDiaMm, 'needleHoleDiaMm', code);
  assertPos(cfg.threadBreakStrengthN, 'threadBreakStrengthN', code);
  if (!Number.isFinite(cfg.knotEfficiency) || cfg.knotEfficiency <= 0 || cfg.knotEfficiency > 1) {
    throw new LeatherClosureError(code, 'knotEfficiency must be in (0, 1].');
  }
  if (!Number.isFinite(cfg.loadShareFactor) || cfg.loadShareFactor <= 0 || cfg.loadShareFactor > 1) {
    throw new LeatherClosureError(code, 'loadShareFactor must be in (0, 1].');
  }

  const hasStrengthOverride =
    (input.allowableBearingMpa !== undefined && input.allowableBearingMpa !== DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA) ||
    (input.leatherTensileStrengthMpa !== undefined && input.leatherTensileStrengthMpa !== DEFAULT_LEATHER_TENSILE_MPA) ||
    (input.threadBreakStrengthN !== undefined && input.threadBreakStrengthN !== DEFAULT_THREAD_BREAK_N) ||
    (input.knotEfficiency !== undefined && input.knotEfficiency !== DEFAULT_ANCHOR_KNOT_EFFICIENCY) ||
    (input.loadShareFactor !== undefined && input.loadShareFactor !== DEFAULT_ANCHOR_LOAD_SHARE_FACTOR);
  const sourceTag: ClosureSourceTag = hasStrengthOverride ? 'owner-measured' : 'reference-default';

  const barLateralClearanceMm = input.dRingInnerWidthMm - input.chapeWidthMm;
  const barFitStatus: ChapeBarFitStatus =
    barLateralClearanceMm < 0 ? 'chape-jam-fail' : barLateralClearanceMm > 3.0 ? 'chape-slop-twist-warn' : 'ok';
  const barWrapNaiveLengthMm = Math.PI * (input.dRingBarDiameterMm / 2);
  const barWrapNeutralLengthMm = Math.PI * (input.dRingBarDiameterMm / 2 + cfg.chapeNeutralAxisK * cfg.chapeFoldThicknessMm);
  const unfoldedChapeBlankLengthMm = cfg.anchorFrontLengthMm + cfg.anchorReturnLengthMm + barWrapNeutralLengthMm;

  const barBearingStressMpa = input.designLoadN / (input.chapeWidthMm * input.dRingBarDiameterMm);
  const bearingCapacityN = input.chapeWidthMm * input.dRingBarDiameterMm * cfg.allowableBearingMpa;
  const bearingSafetyFactor = bearingCapacityN / input.designLoadN;
  const foldCrestTensileStressMpa = input.designLoadN / (2 * input.chapeWidthMm * cfg.chapeFoldThicknessMm);
  const foldCrestCapacityN = 2 * input.chapeWidthMm * cfg.chapeFoldThicknessMm * cfg.leatherTensileStrengthMpa;

  const stitchBoxWidthMm = input.chapeWidthMm - 2 * cfg.sideStitchMarginMm;
  const horizontalSegmentCount = Math.max(1, Math.round(stitchBoxWidthMm / cfg.stitchPitchMm));
  const topRowHoleCount = horizontalSegmentCount + 1;
  const verticalSegmentCount = Math.max(1, Math.round(cfg.boxHeightMm / cfg.stitchPitchMm));
  const diagonalSpanMm = Math.hypot(stitchBoxWidthMm, cfg.boxHeightMm);
  const diagonalSegmentCount = cfg.stitchPattern === 'box-x' ? Math.max(1, Math.round(diagonalSpanMm / cfg.stitchPitchMm)) : 0;
  const totalActiveStitchSegments =
    cfg.stitchPattern === 'double-bar'
      ? 2 * horizontalSegmentCount
      : cfg.stitchPattern === 'box-only'
        ? 2 * horizontalSegmentCount + 2 * verticalSegmentCount
        : 2 * horizontalSegmentCount + 2 * verticalSegmentCount + 2 * diagonalSegmentCount;

  const threadShearCapacityN = totalActiveStitchSegments * 2 * cfg.knotEfficiency * cfg.loadShareFactor * cfg.threadBreakStrengthN;
  const topRowPerforationRatio = Math.min(1.0, (topRowHoleCount * cfg.needleHoleDiaMm) / input.chapeWidthMm);
  const topRowNetLeatherWidthMm = Math.max(0, input.chapeWidthMm - topRowHoleCount * cfg.needleHoleDiaMm);
  const leatherNetTearCapacityN = topRowNetLeatherWidthMm * input.chapeThicknessMm * cfg.leatherTensileStrengthMpa;

  let governingCapacityN = bearingCapacityN;
  let governingMode: AnchorGoverningMode = 'd-ring-bearing-governed';
  if (leatherNetTearCapacityN < governingCapacityN) { governingCapacityN = leatherNetTearCapacityN; governingMode = 'leather-perforation-governed'; }
  if (threadShearCapacityN < governingCapacityN) { governingCapacityN = threadShearCapacityN; governingMode = 'thread-shear-governed'; }
  if (foldCrestCapacityN < governingCapacityN) { governingCapacityN = foldCrestCapacityN; governingMode = 'fold-crest-tensile-governed'; }

  const structuralSafetyFactor = governingCapacityN / input.designLoadN;
  const structuralStatus: AnchorStructuralStatus =
    topRowPerforationRatio >= 0.45
      ? 'postage-stamp-perforation-fail'
      : structuralSafetyFactor < 1.5
        ? 'structural-overload-fail'
        : structuralSafetyFactor < 2.5
          ? 'low-safety-margin-warn'
          : 'ok';

  const co2LaserSafe = classifyNonLaserableMaterial(cfg.materialLabel) === null;
  const warnings: string[] = [];
  if (barFitStatus === 'chape-jam-fail') warnings.push(`Trap L21 D-ring bar jam: clearance ${barLateralClearanceMm.toFixed(2)} mm < 0.`);
  else if (barFitStatus === 'chape-slop-twist-warn') warnings.push(`D-ring lateral slop warning: clearance ${barLateralClearanceMm.toFixed(2)} mm > 3.0 mm.`);
  if (structuralStatus === 'postage-stamp-perforation-fail') warnings.push(`Trap L22 postage-stamp perforation fail: phi_perf=${(topRowPerforationRatio * 100).toFixed(1)}% >= 45.0%.`);
  else if (structuralStatus === 'structural-overload-fail') warnings.push(`Trap L21/L22 structural overload fail (${governingMode}): SF=${structuralSafetyFactor.toFixed(4)} < 1.50.`);
  else if (structuralStatus === 'low-safety-margin-warn') warnings.push(`Low anchor safety margin (${governingMode}): SF=${structuralSafetyFactor.toFixed(4)} < 2.50.`);
  if (cfg.boxHeightMm > minAnchorLen - 2.0) {
    warnings.push(`Tight boxHeightMm ${cfg.boxHeightMm.toFixed(2)} mm leaves < 2.0 mm tail clearance on min anchor ${minAnchorLen.toFixed(2)} mm.`);
  }
  const sewnStackMm = input.chapeThicknessMm + cfg.chapeFoldThicknessMm;
  if (sewnStackMm > COBRA_CLASS_4_MAX_STACK_MM) {
    warnings.push(`Cobra Class 4 stack warning: ${sewnStackMm.toFixed(2)} mm > ${COBRA_CLASS_4_MAX_STACK_MM.toFixed(1)} mm max sewn stack.`);
  }
  if (!co2LaserSafe) warnings.push(`DFM-L04 CO2 laser blocked for "${cfg.materialLabel}"; cut via clicker die or drag knife.`);

  const passed = barFitStatus !== 'chape-jam-fail' && structuralStatus !== 'postage-stamp-perforation-fail' && structuralStatus !== 'structural-overload-fail';
  return {
    sourceTag, barLateralClearanceMm, barFitStatus, barWrapNeutralLengthMm, barWrapNaiveLengthMm,
    unfoldedChapeBlankLengthMm, barBearingStressMpa, bearingCapacityN, bearingSafetyFactor,
    foldCrestTensileStressMpa, foldCrestCapacityN, stitchBoxWidthMm, horizontalSegmentCount, topRowHoleCount,
    verticalSegmentCount, diagonalSpanMm, diagonalSegmentCount, totalActiveStitchSegments, threadShearCapacityN,
    topRowPerforationRatio, topRowNetLeatherWidthMm, leatherNetTearCapacityN, governingCapacityN, governingMode,
    structuralSafetyFactor, structuralStatus, co2LaserSafe, passed, warnings,
  };
}

function rectRing(x0: number, y0: number, w: number, h: number): readonly Point2D[] {
  return ensurePolygonWinding([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], true);
}

type WorkbenchCore = Omit<LeatherClosureWorkbenchResult, 'calculationSheetMarkdown' | 'reportJson'>;

function renderCoreMarkdown(result: WorkbenchCore): string {
  if (result.mode === 'zipper-channel-corners' && result.zipper !== null) return renderZipperChannelMarkdown(result.zipper);
  const lines: string[] = [
    '# Rolled-Handle & D-Ring Chape Closure Workbench Sheet (EQ-LEATH-018 / EQ-LEATH-019)', '',
    `- Mode: \`${result.mode}\` | Status: \`${result.passed ? 'PASS' : 'FAIL'}\` | CO2 Laser Blocked: \`${String(result.co2LaserBlocked)}\` | Total Rule: \`${result.totalCuttingRuleMm.toFixed(2)} mm\``,
  ];
  if (result.zipper !== null) {
    const z = result.zipper;
    lines.push(`- Zipper (\`${z.gauge}\`, \`${z.sourceTag}\`): \`h_win = ${z.windowOpeningHeightMm.toFixed(3)} mm\`, \`sliderClr = ${z.sliderWindowClearanceMm.toFixed(3)} mm\`, \`e_tape = ${z.tapeEngagementPerSideMm.toFixed(3)} mm\` (\`${z.tapeEngagementStatus}\`), \`corner = ${z.cornerStatus}\`, \`L_tab = ${z.endTabBlankLengthMm.toFixed(3)} mm\``);
  }
  if (result.handle !== null) {
    const h = result.handle;
    lines.push(`- Rolled Handle (\`${h.sourceTag}\`): \`W_blank = ${h.handleBlankWidthMm.toFixed(3)} mm\` (\`dW_na = +${h.neutralAxisWidthPenaltyMm.toFixed(3)} mm\`), \`eps_grain = ${h.outerGrainWrapStrainPct.toFixed(3)}%\` (\`${h.grainStatus}\`), \`D_out = ${h.finishedOuterDiameterMm.toFixed(3)} mm\`, \`eps_arch = ${h.archInnerCompressiveStrainPct.toFixed(3)}%\` (\`${h.archBendStatus}\`)`);
  }
  if (result.anchor !== null) {
    const a = result.anchor;
    lines.push(`- D-Ring Chape (\`${a.sourceTag}\`): \`dW_bar = ${a.barLateralClearanceMm.toFixed(3)} mm\` (\`${a.barFitStatus}\`), \`L_blank = ${a.unfoldedChapeBlankLengthMm.toFixed(3)} mm\`, \`N_st = ${String(a.totalActiveStitchSegments)}\`, \`phi_perf = ${(a.topRowPerforationRatio * 100).toFixed(2)}%\`, \`F_gov = ${a.governingCapacityN.toFixed(2)} N\` (\`${a.governingMode}\`), \`SF = ${a.structuralSafetyFactor.toFixed(4)}\` (\`${a.structuralStatus}\`)`);
  }
  if (result.warnings.length > 0) lines.push('', '## Warnings', ...result.warnings.map((w) => `- ${w}`));
  return `${lines.join('\n')}\n`;
}

function serializeCoreJson(result: WorkbenchCore): string {
  return `${JSON.stringify({
    mode: result.mode, patternIds: result.patterns.map((p) => p.id), zipper: result.zipper, handle: result.handle,
    anchor: result.anchor, totalCuttingRuleMm: result.totalCuttingRuleMm, co2LaserBlocked: result.co2LaserBlocked,
    passed: result.passed, warnings: result.warnings,
  }, null, 2)}\n`;
}

/** Render `K-08 3x` byte-identical LF-only zero-timestamp Markdown sheet for all 3 closure workbench modes. */
export function renderLeatherClosureWorkbenchMarkdown(result: LeatherClosureWorkbenchResult): string {
  return renderCoreMarkdown(result);
}

/** Serialize `K-08 3x` deterministic LF-only zero-timestamp JSON report for the closure workbench. */
export function serializeLeatherClosureWorkbenchJson(result: LeatherClosureWorkbenchResult): string {
  return serializeCoreJson(result);
}

function makeStitch(id: string, name: string, pts: readonly Point2D[], pitchMm: number, closed = false): PatternStitchLine {
  return {
    specId: id, name,
    stitchLine: generateStitchLine({
      points: pts, closed, pitch: { kind: 'pricking-iron', pitchMm },
      holeStyle: 'diamond', distributionMode: 'uniform', edgeMarginMm: 0,
    }),
  };
}

/** Synthesize 2 cut-ready `LeatherPattern2D` patterns (`rolledHandleWrapBlank`, `dRingAnchorChape`) (`EQ-LEATH-019`). */
export function buildHandleAndAnchorPatternSet(
  handleInput: RolledHandleWrapInput,
  anchorInput: DRingChapeAnchorInput,
): HandleAndAnchorPatternSetResult {
  const handle = evaluateRolledHandleWrap(handleInput);
  const anchor = evaluateDRingChapeAnchor(anchorInput);
  const hCfg = resolveHandleDefaults(handleInput);
  const aCfg = resolveAnchorDefaults(anchorInput);

  const hLen = hCfg.handleLengthMm;
  const hW = handle.handleBlankWidthMm;
  const hOuter = rectRing(0, 0, hLen, hW);
  const creaseInset = hCfg.flangeEdgeMarginMm + hCfg.flangeStitchMarginMm;
  const hCreases: readonly FoldCreaseSegment[] = [
    { id: 'handle-flange-bottom', start: [0, creaseInset], end: [hLen, creaseInset], label: 'Core Wrap Bottom Crease' },
    { id: 'handle-flange-top', start: [0, hW - creaseInset], end: [hLen, hW - creaseInset], label: 'Core Wrap Top Crease' },
  ];
  const stEndX0 = Math.min(hCfg.flangeEdgeMarginMm, hLen * 0.25);
  const hNotches: readonly AlignmentNotch[] = [
    { id: 'handle-mid-bottom', position: [hLen * 0.5, 0], normal: [0, 1], depthMm: 2.0, kind: 'center-v' },
    { id: 'handle-mid-top', position: [hLen * 0.5, hW], normal: [0, -1], depthMm: 2.0, kind: 'center-v' },
  ];
  const rolledHandleWrapBlank: LeatherPattern2D = {
    id: 'closure-rolled-handle-blank', name: `Rolled Handle Wrap Blank (${hLen.toFixed(1)}x${hW.toFixed(2)} mm)`,
    leatherThicknessMm: handleInput.wrapThicknessMm, netContour: hOuter, cutContour: hOuter, cutHoles: [], grainDirectionRad: 0,
    stitchLines: [
      makeStitch('handle-flange-stitch-bot', 'Handle Bottom Flange Stitch', [[stEndX0, hCfg.flangeEdgeMarginMm], [hLen - stEndX0, hCfg.flangeEdgeMarginMm]], hCfg.stitchPitchMm),
      makeStitch('handle-flange-stitch-top', 'Handle Top Flange Stitch', [[stEndX0, hW - hCfg.flangeEdgeMarginMm], [hLen - stEndX0, hW - hCfg.flangeEdgeMarginMm]], hCfg.stitchPitchMm),
    ],
    skivingZones: [], hardwareMarkers: [], alignmentNotches: hNotches, foldCreases: hCreases,
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: { role: 'rolled-handle-wrap-blank', coreDiameterMm: handleInput.coreDiameterMm, materialName: hCfg.materialLabel, laserCutSafe: handle.co2LaserSafe, sourceTag: handle.sourceTag },
  };

  const cLen = anchor.unfoldedChapeBlankLengthMm;
  const cW = anchorInput.chapeWidthMm;
  const cOuter = rectRing(0, 0, cLen, cW);
  const foldX1 = aCfg.anchorFrontLengthMm;
  const foldX2 = foldX1 + anchor.barWrapNeutralLengthMm;
  const cCreases: readonly FoldCreaseSegment[] = [
    { id: 'chape-bar-fold-start', start: [foldX1, 0], end: [foldX1, cW], label: 'D-Ring Fold Start' },
    { id: 'chape-bar-fold-end', start: [foldX2, 0], end: [foldX2, cW], label: 'D-Ring Fold End' },
  ];
  const cSkives: readonly SkivingZone[] = aCfg.chapeFoldThicknessMm < anchorInput.chapeThicknessMm
    ? [{
        id: 'chape-fold-crest-skive', edgeIds: ['bar-fold-crest'], widthMm: anchor.barWrapNeutralLengthMm,
        nominalThicknessMm: anchorInput.chapeThicknessMm, targetEdgeThicknessMm: aCfg.chapeFoldThicknessMm,
        profile: 'step-lap', side: 'flesh', zonePolygons: [rectRing(foldX1, 0, anchor.barWrapNeutralLengthMm, cW)],
      }]
    : [];
  const xBot = (aCfg.anchorFrontLengthMm - aCfg.boxHeightMm) * 0.5;
  const xTop = xBot + aCfg.boxHeightMm;
  const y0 = aCfg.sideStitchMarginMm;
  const y1 = cW - aCfg.sideStitchMarginMm;
  const cStitchLines: PatternStitchLine[] = [];
  if (aCfg.stitchPattern === 'double-bar') {
    cStitchLines.push(
      makeStitch('chape-bar-bottom', 'Anchor Bottom Bar Stitch', [[xBot, y0], [xBot, y1]], aCfg.stitchPitchMm),
      makeStitch('chape-bar-top', 'Anchor Top Bar Stitch', [[xTop, y0], [xTop, y1]], aCfg.stitchPitchMm),
    );
  } else {
    cStitchLines.push(makeStitch('chape-box-perimeter', 'Anchor Box Perimeter Stitch', rectRing(xBot, y0, aCfg.boxHeightMm, y1 - y0), aCfg.stitchPitchMm, true));
    if (aCfg.stitchPattern === 'box-x') {
      cStitchLines.push(
        makeStitch('chape-diag-a', 'Box-X Diagonal A', [[xBot, y0], [xTop, y1]], aCfg.stitchPitchMm),
        makeStitch('chape-diag-b', 'Box-X Diagonal B', [[xBot, y1], [xTop, y0]], aCfg.stitchPitchMm),
      );
    }
  }
  const foldMidX = foldX1 + anchor.barWrapNeutralLengthMm * 0.5;
  const cNotches: readonly AlignmentNotch[] = [
    { id: 'chape-fold-mid-bot', position: [foldMidX, 0], normal: [0, 1], depthMm: 1.5, kind: 'center-v' },
    { id: 'chape-fold-mid-top', position: [foldMidX, cW], normal: [0, -1], depthMm: 1.5, kind: 'center-v' },
  ];
  const dRingAnchorChape: LeatherPattern2D = {
    id: 'closure-dring-anchor-chape', name: `D-Ring Anchor Chape (${cLen.toFixed(1)}x${cW.toFixed(1)} mm, ${aCfg.stitchPattern})`,
    leatherThicknessMm: anchorInput.chapeThicknessMm, netContour: cOuter, cutContour: cOuter, cutHoles: [], grainDirectionRad: 0,
    stitchLines: cStitchLines, skivingZones: cSkives, hardwareMarkers: [], alignmentNotches: cNotches, foldCreases: cCreases,
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: { role: 'dring-anchor-chape', stitchPattern: aCfg.stitchPattern, governingMode: anchor.governingMode, materialName: aCfg.materialLabel, laserCutSafe: anchor.co2LaserSafe, sourceTag: anchor.sourceTag },
  };

  const patterns: readonly [LeatherPattern2D, LeatherPattern2D] = [rolledHandleWrapBlank, dRingAnchorChape];
  const totalCuttingRuleMm = patterns.reduce((sum, p) => sum + computePatternCuttingRuleMm(p), 0);
  const core: WorkbenchCore = {
    mode: 'handle-chape-anchor', zipper: null, handle, anchor, patterns, totalCuttingRuleMm,
    co2LaserBlocked: !handle.co2LaserSafe || !anchor.co2LaserSafe,
    passed: handle.passed && anchor.passed, warnings: [...handle.warnings, ...anchor.warnings],
  };
  return {
    handle, anchor, patterns, totalCuttingRuleMm,
    calculationSheetMarkdown: renderCoreMarkdown(core), reportJson: serializeCoreJson(core),
  };
}

const DEFAULT_ZIPPER_INPUT: ZipperChannelCornerInput = { gauge: 'size-5', cornerCenterlineRadiusMm: 25.0 };
const DEFAULT_HANDLE_INPUT: RolledHandleWrapInput = { coreDiameterMm: 10.0, wrapThicknessMm: 1.6, archCenterlineRadiusMm: 75.0 };
const DEFAULT_ANCHOR_INPUT: DRingChapeAnchorInput = {
  chapeWidthMm: 25.0, chapeThicknessMm: 3.2, chapeFoldThicknessMm: 2.4, dRingInnerWidthMm: 25.5, dRingBarDiameterMm: 4.5, designLoadN: 400.0,
};

/** Unified Leathercraft Hardware-Closure & Carry-Handle Workbench dispatcher (all 3 modes). */
export function buildLeatherClosureWorkbench(input: LeatherClosureWorkbenchInput): LeatherClosureWorkbenchResult {
  if (input.mode !== 'zipper-channel-corners' && input.mode !== 'handle-chape-anchor' && input.mode !== 'full-closure-workbench') {
    throw new LeatherClosureError('INVALID_CLOSURE_WORKBENCH_PARAMS', `Unsupported closure workbench mode "${String(input.mode)}".`);
  }
  const zipSet = input.mode === 'zipper-channel-corners' || input.mode === 'full-closure-workbench'
    ? buildZipperChannelPatternSet(input.zipper ?? DEFAULT_ZIPPER_INPUT) : null;
  const haSet = input.mode === 'handle-chape-anchor' || input.mode === 'full-closure-workbench'
    ? buildHandleAndAnchorPatternSet(input.handle ?? DEFAULT_HANDLE_INPUT, input.anchor ?? DEFAULT_ANCHOR_INPUT) : null;
  const patterns: readonly LeatherPattern2D[] = [...(zipSet !== null ? zipSet.patterns : []), ...(haSet !== null ? haSet.patterns : [])];
  const zipper = zipSet?.evaluation ?? null;
  const handle = haSet?.handle ?? null;
  const anchor = haSet?.anchor ?? null;
  const core: WorkbenchCore = {
    mode: input.mode, zipper, handle, anchor, patterns,
    totalCuttingRuleMm: (zipSet?.totalCuttingRuleMm ?? 0) + (haSet?.totalCuttingRuleMm ?? 0),
    co2LaserBlocked: !(zipper?.co2LaserSafe ?? true) || !(handle?.co2LaserSafe ?? true) || !(anchor?.co2LaserSafe ?? true),
    passed: (zipper?.passed ?? true) && (handle?.passed ?? true) && (anchor?.passed ?? true),
    warnings: [...(zipper?.warnings ?? []), ...(handle?.warnings ?? []), ...(anchor?.warnings ?? [])],
  };
  return { ...core, calculationSheetMarkdown: renderCoreMarkdown(core), reportJson: serializeCoreJson(core) };
}
