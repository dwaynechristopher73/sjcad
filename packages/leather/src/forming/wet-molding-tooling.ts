/**
 * Headless Leathercraft Wet-Molding Positive/Negative Tooling Compensation,
 * Cased-Hide Biaxial Wall-Thinning (`MEASUREMENT-KIT.md` Test 4), Cobra Class 4
 * Presser-Foot Guard, `20T`/`40T` Herman Schwabe Platen Force Check, `DFM-L04`
 * CO2 Laser Interlock, 3-Pattern 2D CAM & `K-08 3x` Markdown/JSON (`EQ-LEATH-016`).
 * Pure TypeScript (0 OCCT WASM / runtime @sjcad/kernel / DOM / Three.js / storage).
 */

import { ensurePolygonWinding } from '@sjcad/interchange';
import {
  DEFAULT_LEATHER_LAYER_MAPPING,
  type AlignmentNotch,
  type LeatherPattern2D,
  type PatternStitchLine,
} from '../patterns/pattern-schema.js';
import { classifyNonLaserableMaterial } from '../patterns/specialty-construction.js';
import { computePatternCuttingRuleMm } from '../patterns/specialty-cutlist.js';
import { generateStitchLine, type Point2D } from '../stitch-line.js';

export type LeatherFormingErrorCode =
  | 'INVALID_WET_MOLD_PARAMS'
  | 'INVALID_CORNER_DART_PARAMS'
  | 'INVALID_SEAM_BALANCE_PARAMS'
  | 'INVALID_FORMING_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 29 leather forming, corner-dart & seam-balance validation. */
export class LeatherFormingError extends RangeError {
  readonly code: LeatherFormingErrorCode;
  constructor(code: LeatherFormingErrorCode, message: string) {
    super(message);
    this.name = 'LeatherFormingError';
    this.code = code;
  }
}

export type FormingSourceTag = 'reference-default' | 'owner-measured';
export type WetMoldCavityFitStatus = 'ok' | 'tight-burnish-warn' | 'pinch-shear-fail' | 'loose-wrinkle-warn';
export type WetMoldStretchStatus = 'ok' | 'high-stretch-warn' | 'grain-crack-fail';
export type WetMoldPressForceStatus =
  | 'unmeasured_pressure_todo_owner'
  | 'fits_20t_and_40t'
  | 'requires_40t_only'
  | 'exceeds_40t_press';

export const KN_PER_US_SHORT_TON = 8.896443230521;
export const REFERENCE_WET_STRETCH_WARN_PCT = 18.0;
export const REFERENCE_WET_STRETCH_CRACK_PCT = 25.0;
export const DEFAULT_WET_COMPRESSION_RATIO = 0.15;
export const DEFAULT_WET_SLIDE_CLEARANCE_MM = 0.35;
export const DEFAULT_DRY_SHRINKAGE_FRACTION = 0.02;

export interface WetMoldBuckInput {
  readonly buckLengthMm: number;
  readonly buckWidthMm: number;
  readonly drawDepthMm: number;
  readonly topEdgeRadiusMm: number;
  readonly planCornerRadiusMm: number;
  readonly draftAngleDeg?: number | undefined;
  readonly dryThicknessMm: number;
  readonly wetCompressionRatio?: number | undefined;
  readonly slideClearanceMm?: number | undefined;
  readonly candidateCavityGapMm?: number | undefined;
  readonly baseFilletRadiusMm?: number | undefined;
  readonly neutralAxisFactor?: number | undefined;
  readonly flangeSlipFraction?: number | undefined;
  readonly dryShrinkageFraction?: number | undefined;
  readonly stitchClearanceMm?: number | undefined;
  readonly trimMarginMm?: number | undefined;
  readonly clampingFlangeMm?: number | undefined;
  readonly presserFootHalfWidthMm?: number | undefined;
  readonly stitchPitchMm?: number | undefined;
  readonly measuredWetStretchLimitPct?: number | null | undefined;
  readonly formingPressureMpa?: number | null | undefined;
  readonly materialLabel?: string | undefined;
}

export interface WetMoldToolingResult {
  readonly sourceTag: FormingSourceTag;
  readonly compressedWetThicknessMm: number;
  readonly recommendedCavityGapMm: number;
  readonly evaluatedCavityGapMm: number;
  readonly cavityFitStatus: WetMoldCavityFitStatus;
  readonly wallStraightHeightMm: number;
  readonly draftRunoutPerSideMm: number;
  readonly baseFootprintLengthMm: number;
  readonly baseFootprintWidthMm: number;
  readonly baseCornerRadiusMm: number;
  readonly femaleCavityLengthMm: number;
  readonly femaleCavityWidthMm: number;
  readonly femaleCavityCornerRadiusMm: number;
  readonly sidewallArcLengthMm: number;
  readonly sidewallHorizontalProjMm: number;
  readonly netDrawTakeUpPerSideMm: number;
  readonly characteristicDrawSpanMm: number;
  readonly bendingStrainPct: number;
  readonly drawMembraneStrainPct: number;
  readonly peakMeridionalStretchPct: number;
  readonly cornerCrestBiaxialStretchPct: number;
  readonly predictedMinWallThicknessMm: number;
  readonly wallThinningPct: number;
  readonly flangeHoopStrainPct: number;
  readonly cornerExcessArcMm: number;
  readonly requiresFlangeReliefNotches: boolean;
  readonly reliefNotchAngleDeg: number;
  readonly stretchStatus: WetMoldStretchStatus;
  readonly measuredWithinOwnerLimit: boolean | null;
  readonly minStitchClearanceMm: number;
  readonly presserFootCollision: boolean;
  readonly finishedTrimLengthMm: number;
  readonly finishedTrimWidthMm: number;
  readonly preMoldBlankLengthMm: number;
  readonly preMoldBlankWidthMm: number;
  readonly projectedBaseAreaMm2: number;
  readonly pressForceStatus: WetMoldPressForceStatus;
  readonly requiredForceKn: number | null;
  readonly requiredPressTons: number | null;
  readonly co2LaserSafe: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface WetMoldPatternSetResult {
  readonly tooling: WetMoldToolingResult;
  readonly patterns: readonly [LeatherPattern2D, LeatherPattern2D, LeatherPattern2D];
  readonly totalCuttingRuleMm: number;
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const PRESS_20T_MAX = 20.0;
const PRESS_40T_MAX = 40.0;

function assertPositive(v: number, label: string): void {
  if (!Number.isFinite(v) || v <= 0) {
    throw new LeatherFormingError('INVALID_WET_MOLD_PARAMS', `${label} must be finite > 0; got ${String(v)}.`);
  }
}

function assertNonNegative(v: number, label: string): void {
  if (!Number.isFinite(v) || v < 0) {
    throw new LeatherFormingError('INVALID_WET_MOLD_PARAMS', `${label} must be finite >= 0; got ${String(v)}.`);
  }
}

function assertRange(v: number, min: number, max: number, label: string): void {
  if (!Number.isFinite(v) || v < min || v > max) {
    throw new LeatherFormingError('INVALID_WET_MOLD_PARAMS', `${label} must be in [${String(min)}, ${String(max)}]; got ${String(v)}.`);
  }
}

function resolveDefaults(input: WetMoldBuckInput) {
  return {
    draftAngleDeg: input.draftAngleDeg ?? 8.0,
    wetCompressionRatio: input.wetCompressionRatio ?? DEFAULT_WET_COMPRESSION_RATIO,
    slideClearanceMm: input.slideClearanceMm ?? DEFAULT_WET_SLIDE_CLEARANCE_MM,
    baseFilletRadiusMm: input.baseFilletRadiusMm ?? input.dryThicknessMm,
    neutralAxisFactor: input.neutralAxisFactor ?? 0.45,
    flangeSlipFraction: input.flangeSlipFraction ?? 0.75,
    dryShrinkageFraction: input.dryShrinkageFraction ?? DEFAULT_DRY_SHRINKAGE_FRACTION,
    stitchClearanceMm: input.stitchClearanceMm ?? 5.0,
    trimMarginMm: input.trimMarginMm ?? 4.0,
    clampingFlangeMm: input.clampingFlangeMm ?? 20.0,
    presserFootHalfWidthMm: input.presserFootHalfWidthMm ?? 3.5,
    stitchPitchMm: input.stitchPitchMm ?? 4.233,
    measuredWetStretchLimitPct: input.measuredWetStretchLimitPct ?? null,
    formingPressureMpa: input.formingPressureMpa ?? null,
    materialLabel: input.materialLabel ?? 'W&C Veg-Tan 7 oz',
  };
}

/** Evaluate wet-molding tooling clearance, biaxial wall thinning, presser-foot guard & press check (`EQ-LEATH-016`). */
export function evaluateWetMoldTooling(input: WetMoldBuckInput): WetMoldToolingResult {
  assertPositive(input.buckLengthMm, 'buckLengthMm');
  assertPositive(input.buckWidthMm, 'buckWidthMm');
  assertPositive(input.drawDepthMm, 'drawDepthMm');
  assertNonNegative(input.topEdgeRadiusMm, 'topEdgeRadiusMm');
  if (input.topEdgeRadiusMm >= input.drawDepthMm) {
    throw new LeatherFormingError('INVALID_WET_MOLD_PARAMS', `topEdgeRadiusMm must be < drawDepthMm.`);
  }
  assertNonNegative(input.planCornerRadiusMm, 'planCornerRadiusMm');
  const minPlanDim = Math.min(input.buckLengthMm, input.buckWidthMm);
  if (2 * input.planCornerRadiusMm > minPlanDim) {
    throw new LeatherFormingError('INVALID_WET_MOLD_PARAMS', `2 * planCornerRadiusMm must be <= min(buckLengthMm, buckWidthMm).`);
  }
  assertPositive(input.dryThicknessMm, 'dryThicknessMm');

  const cfg = resolveDefaults(input);
  assertRange(cfg.draftAngleDeg, 0, 25, 'draftAngleDeg');
  assertRange(cfg.wetCompressionRatio, 0, 0.4, 'wetCompressionRatio');
  assertNonNegative(cfg.slideClearanceMm, 'slideClearanceMm');
  if (input.candidateCavityGapMm !== undefined) assertPositive(input.candidateCavityGapMm, 'candidateCavityGapMm');
  assertNonNegative(cfg.baseFilletRadiusMm, 'baseFilletRadiusMm');
  assertRange(cfg.neutralAxisFactor, 0.3, 0.6, 'neutralAxisFactor');
  assertRange(cfg.flangeSlipFraction, 0, 0.95, 'flangeSlipFraction');
  assertRange(cfg.dryShrinkageFraction, 0, 0.15, 'dryShrinkageFraction');
  assertNonNegative(cfg.stitchClearanceMm, 'stitchClearanceMm');
  assertNonNegative(cfg.trimMarginMm, 'trimMarginMm');
  assertNonNegative(cfg.clampingFlangeMm, 'clampingFlangeMm');
  assertPositive(cfg.presserFootHalfWidthMm, 'presserFootHalfWidthMm');
  assertPositive(cfg.stitchPitchMm, 'stitchPitchMm');
  if (cfg.measuredWetStretchLimitPct !== null) assertPositive(cfg.measuredWetStretchLimitPct, 'measuredWetStretchLimitPct');
  if (cfg.formingPressureMpa !== null) assertPositive(cfg.formingPressureMpa, 'formingPressureMpa');

  const t0 = input.dryThicknessMm;
  const compressedWetThicknessMm = t0 * (1 - cfg.wetCompressionRatio);
  const recommendedCavityGapMm = compressedWetThicknessMm + cfg.slideClearanceMm;
  const evaluatedCavityGapMm = input.candidateCavityGapMm ?? recommendedCavityGapMm;
  const cavityFitStatus: WetMoldCavityFitStatus =
    evaluatedCavityGapMm < 0.85 * compressedWetThicknessMm
      ? 'pinch-shear-fail'
      : evaluatedCavityGapMm < compressedWetThicknessMm
        ? 'tight-burnish-warn'
        : evaluatedCavityGapMm > t0 + 1.0
          ? 'loose-wrinkle-warn'
          : 'ok';

  const thetaRad = cfg.draftAngleDeg * DEG_TO_RAD;
  const cosTheta = Math.cos(thetaRad);
  const wallStraightHeightMm = input.drawDepthMm - input.topEdgeRadiusMm * (1 - Math.sin(thetaRad));
  const draftRunoutPerSideMm = wallStraightHeightMm * Math.tan(thetaRad);
  const baseFootprintLengthMm = input.buckLengthMm + 2 * draftRunoutPerSideMm;
  const baseFootprintWidthMm = input.buckWidthMm + 2 * draftRunoutPerSideMm;
  const baseCornerRadiusMm = input.planCornerRadiusMm + draftRunoutPerSideMm;
  const femaleCavityLengthMm = baseFootprintLengthMm + 2 * evaluatedCavityGapMm;
  const femaleCavityWidthMm = baseFootprintWidthMm + 2 * evaluatedCavityGapMm;
  const femaleCavityCornerRadiusMm = baseCornerRadiusMm + evaluatedCavityGapMm;

  const filletSum = input.topEdgeRadiusMm + cfg.baseFilletRadiusMm;
  const sidewallArcLengthMm = filletSum * (Math.PI / 2 - thetaRad) + wallStraightHeightMm / cosTheta;
  const sidewallHorizontalProjMm = filletSum * cosTheta + draftRunoutPerSideMm;
  const netDrawTakeUpPerSideMm = sidewallArcLengthMm - sidewallHorizontalProjMm;
  const characteristicDrawSpanMm = 0.5 * minPlanDim + sidewallArcLengthMm;

  const kWet = cfg.neutralAxisFactor;
  const epsBend = ((1 - kWet) * compressedWetThicknessMm) / (input.topEdgeRadiusMm + kWet * compressedWetThicknessMm);
  const epsDraw = (1 - cfg.flangeSlipFraction) * (netDrawTakeUpPerSideMm / characteristicDrawSpanMm);
  const eps1 = epsBend + epsDraw;
  const eps2Crest =
    ((1 - kWet) * compressedWetThicknessMm) / (input.planCornerRadiusMm + kWet * compressedWetThicknessMm) + 0.5 * epsDraw;

  const bendingStrainPct = epsBend * 100;
  const drawMembraneStrainPct = epsDraw * 100;
  const peakMeridionalStretchPct = eps1 * 100;
  const cornerCrestBiaxialStretchPct = eps2Crest * 100;
  const predictedMinWallThicknessMm = t0 / ((1 + eps1) * (1 + eps2Crest));
  const wallThinningPct = ((t0 - predictedMinWallThicknessMm) / t0) * 100;

  const epsHoop = -netDrawTakeUpPerSideMm / (input.planCornerRadiusMm + sidewallArcLengthMm);
  const flangeHoopStrainPct = epsHoop * 100;
  const cornerExcessArcMm = (Math.PI / 2) * netDrawTakeUpPerSideMm;
  const requiresFlangeReliefNotches = Math.abs(flangeHoopStrainPct) > 15.0;
  const reliefNotchAngleDeg = (Math.PI / 2) * Math.max(0, Math.abs(epsHoop) - 0.15) * RAD_TO_DEG;

  const maxStretchPct = Math.max(peakMeridionalStretchPct, cornerCrestBiaxialStretchPct);
  const stretchStatus: WetMoldStretchStatus =
    maxStretchPct > REFERENCE_WET_STRETCH_CRACK_PCT
      ? 'grain-crack-fail'
      : maxStretchPct > REFERENCE_WET_STRETCH_WARN_PCT
        ? 'high-stretch-warn'
        : 'ok';
  const sourceTag: FormingSourceTag = cfg.measuredWetStretchLimitPct !== null ? 'owner-measured' : 'reference-default';
  const measuredWithinOwnerLimit: boolean | null =
    cfg.measuredWetStretchLimitPct !== null ? maxStretchPct <= cfg.measuredWetStretchLimitPct : null;

  const minStitchClearanceMm = Math.max(t0 + 2.0, cfg.presserFootHalfWidthMm + 0.5);
  const presserFootCollision = cfg.stitchClearanceMm < minStitchClearanceMm;
  const finishedTrimLengthMm = baseFootprintLengthMm + 2 * (cfg.stitchClearanceMm + cfg.trimMarginMm);
  const finishedTrimWidthMm = baseFootprintWidthMm + 2 * (cfg.stitchClearanceMm + cfg.trimMarginMm);
  const blankMargin = 2 * sidewallArcLengthMm + 2 * (cfg.stitchClearanceMm + cfg.trimMarginMm + cfg.clampingFlangeMm);
  const preMoldBlankLengthMm = (input.buckLengthMm + blankMargin) / (1 - cfg.dryShrinkageFraction);
  const preMoldBlankWidthMm = (input.buckWidthMm + blankMargin) / (1 - cfg.dryShrinkageFraction);
  const projectedBaseAreaMm2 =
    baseFootprintLengthMm * baseFootprintWidthMm - (4 - Math.PI) * baseCornerRadiusMm * baseCornerRadiusMm;

  let requiredForceKn: number | null = null;
  let requiredPressTons: number | null = null;
  let pressForceStatus: WetMoldPressForceStatus = 'unmeasured_pressure_todo_owner';
  if (cfg.formingPressureMpa !== null) {
    requiredForceKn = (cfg.formingPressureMpa * projectedBaseAreaMm2) / 1000;
    requiredPressTons = requiredForceKn / KN_PER_US_SHORT_TON;
    pressForceStatus =
      requiredPressTons <= PRESS_20T_MAX
        ? 'fits_20t_and_40t'
        : requiredPressTons <= PRESS_40T_MAX
          ? 'requires_40t_only'
          : 'exceeds_40t_press';
  }
  const co2LaserSafe = classifyNonLaserableMaterial(cfg.materialLabel) === null;

  const warnings: string[] = [];
  if (cavityFitStatus === 'pinch-shear-fail') warnings.push(`Trap L11 pinch-shear fail: gap ${evaluatedCavityGapMm.toFixed(3)} mm < 0.85*t_wet.`);
  else if (cavityFitStatus === 'tight-burnish-warn') warnings.push(`Tight cavity burnish drag: gap ${evaluatedCavityGapMm.toFixed(3)} mm < t_wet.`);
  else if (cavityFitStatus === 'loose-wrinkle-warn') warnings.push(`Trap L11 loose hold-down wrinkle risk: gap ${evaluatedCavityGapMm.toFixed(3)} mm > t_0 + 1.0.`);
  if (stretchStatus === 'grain-crack-fail') warnings.push(`Trap L12 grain-crack fail: stretch ${maxStretchPct.toFixed(2)}% > ${REFERENCE_WET_STRETCH_CRACK_PCT.toFixed(1)}%.`);
  else if (stretchStatus === 'high-stretch-warn') warnings.push(`High cased stretch warning: ${maxStretchPct.toFixed(2)}% > ${REFERENCE_WET_STRETCH_WARN_PCT.toFixed(1)}%.`);
  if (measuredWithinOwnerLimit === false && cfg.measuredWetStretchLimitPct !== null) {
    warnings.push(`Exceeds owner Test 4 limit: ${maxStretchPct.toFixed(2)}% > ${cfg.measuredWetStretchLimitPct.toFixed(2)}%.`);
  }
  if (requiresFlangeReliefNotches) warnings.push(`Flange hoop ${flangeHoopStrainPct.toFixed(2)}% requires ${reliefNotchAngleDeg.toFixed(2)} deg relief notches.`);
  if (presserFootCollision) warnings.push(`Trap L13 presser-foot collision: clearance ${cfg.stitchClearanceMm.toFixed(2)} mm < ${minStitchClearanceMm.toFixed(2)} mm.`);
  if (pressForceStatus === 'requires_40t_only' && requiredPressTons !== null) warnings.push(`Platen force ${requiredPressTons.toFixed(2)} T requires Herman Schwabe 40T press.`);
  else if (pressForceStatus === 'exceeds_40t_press' && requiredPressTons !== null) warnings.push(`Platen force ${requiredPressTons.toFixed(2)} T exceeds 40T press capacity.`);
  if (!co2LaserSafe) warnings.push(`DFM-L04 CO2 laser blocked for "${cfg.materialLabel}".`);

  const passed =
    cavityFitStatus !== 'pinch-shear-fail' &&
    stretchStatus !== 'grain-crack-fail' &&
    (measuredWithinOwnerLimit ?? true) &&
    !presserFootCollision &&
    pressForceStatus !== 'exceeds_40t_press';

  return {
    sourceTag, compressedWetThicknessMm, recommendedCavityGapMm, evaluatedCavityGapMm, cavityFitStatus,
    wallStraightHeightMm, draftRunoutPerSideMm, baseFootprintLengthMm, baseFootprintWidthMm, baseCornerRadiusMm,
    femaleCavityLengthMm, femaleCavityWidthMm, femaleCavityCornerRadiusMm, sidewallArcLengthMm,
    sidewallHorizontalProjMm, netDrawTakeUpPerSideMm, characteristicDrawSpanMm, bendingStrainPct,
    drawMembraneStrainPct, peakMeridionalStretchPct, cornerCrestBiaxialStretchPct, predictedMinWallThicknessMm,
    wallThinningPct, flangeHoopStrainPct, cornerExcessArcMm, requiresFlangeReliefNotches, reliefNotchAngleDeg,
    stretchStatus, measuredWithinOwnerLimit, minStitchClearanceMm, presserFootCollision, finishedTrimLengthMm,
    finishedTrimWidthMm, preMoldBlankLengthMm, preMoldBlankWidthMm, projectedBaseAreaMm2, pressForceStatus,
    requiredForceKn, requiredPressTons, co2LaserSafe, passed, warnings,
  };
}

function roundedRectRing(x0: number, y0: number, w: number, h: number, radiusMm: number, ccw: boolean, segs = 8): readonly Point2D[] {
  const r = Math.min(radiusMm, Math.min(w, h) * 0.5);
  if (r <= 1e-6) return ensurePolygonWinding([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], ccw);
  const corners: readonly (readonly [number, number, number])[] = [
    [x0 + w - r, y0 + r, -Math.PI / 2], [x0 + w - r, y0 + h - r, 0],
    [x0 + r, y0 + h - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI],
  ];
  const raw: Point2D[] = [];
  for (const [cx, cy, a0] of corners) {
    for (let s = 0; s <= segs; s += 1) {
      const a = a0 + (s / segs) * (Math.PI / 2);
      raw.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  const pts = raw.filter((pt, i) => {
    const prev = raw[(i + raw.length - 1) % raw.length]!;
    return Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > 1e-7;
  });
  return ensurePolygonWinding(pts, ccw);
}

function makePattern(
  id: string, name: string, leatherThicknessMm: number, cutContour: readonly Point2D[],
  ext: {
    readonly netContour?: readonly Point2D[]; readonly cutHoles?: readonly (readonly Point2D[])[];
    readonly stitchLines?: readonly PatternStitchLine[]; readonly alignmentNotches?: readonly AlignmentNotch[];
    readonly metadata: Readonly<Record<string, string | number | boolean>>;
  },
): LeatherPattern2D {
  return {
    id, name, leatherThicknessMm, netContour: ext.netContour ?? cutContour, cutContour,
    cutHoles: ext.cutHoles ?? [], grainDirectionRad: 0, stitchLines: ext.stitchLines ?? [],
    skivingZones: [], hardwareMarkers: [], alignmentNotches: ext.alignmentNotches ?? [],
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING, metadata: ext.metadata,
  };
}

/** Render `K-08 3x` byte-identical LF-only zero-timestamp Markdown sheet for `EQ-LEATH-016`. */
export function renderWetMoldCalculationMarkdown(result: WetMoldToolingResult): string {
  const pressLabel =
    result.requiredPressTons !== null && result.requiredForceKn !== null
      ? `${result.pressForceStatus} (${result.requiredForceKn.toFixed(3)} kN / ${result.requiredPressTons.toFixed(4)} tons)`
      : `${result.pressForceStatus} (TODO-OWNER: supply formingPressureMpa)`;
  const test4Label =
    result.measuredWithinOwnerLimit === null
      ? 'UNMEASURED (TODO-OWNER: run Measurement Kit Test 4)'
      : result.measuredWithinOwnerLimit ? 'PASS (within owner Test 4 limit)' : 'FAIL (exceeds owner Test 4 limit)';
  const lines: string[] = [
    '# Wet-Molding Positive/Negative Tooling Calculation Sheet (EQ-LEATH-016)', '',
    `- Status: \`${result.passed ? 'PASS' : 'FAIL'}\` | Source: \`${result.sourceTag}\` | CO2 Laser Safe: \`${String(result.co2LaserSafe)}\``,
    `- Cavity Clearance: \`t_wet = ${result.compressedWetThicknessMm.toFixed(3)} mm\`, \`g_rec = ${result.recommendedCavityGapMm.toFixed(3)} mm\`, \`g_eval = ${result.evaluatedCavityGapMm.toFixed(3)} mm\` (\`${result.cavityFitStatus}\`)`,
    `- Drafted Buck Base: \`${result.baseFootprintLengthMm.toFixed(3)} x ${result.baseFootprintWidthMm.toFixed(3)} mm\` (\`R_c,base = ${result.baseCornerRadiusMm.toFixed(3)} mm\`, \`A_proj = ${result.projectedBaseAreaMm2.toFixed(2)} mm^2\`)`,
    `- Female Clamp Cavity: \`${result.femaleCavityLengthMm.toFixed(3)} x ${result.femaleCavityWidthMm.toFixed(3)} mm\` (\`R_c,cav = ${result.femaleCavityCornerRadiusMm.toFixed(3)} mm\`)`,
    `- Sidewall Draw & Strain: \`s_wall = ${result.sidewallArcLengthMm.toFixed(3)} mm\`, \`peakStretch = ${result.peakMeridionalStretchPct.toFixed(3)}%\`, \`biaxCrest = ${result.cornerCrestBiaxialStretchPct.toFixed(3)}%\` (\`${result.stretchStatus}\`)`,
    `- Wall Thinning (Test 4): \`t_min = ${result.predictedMinWallThicknessMm.toFixed(3)} mm\` (\`${result.wallThinningPct.toFixed(3)}%\`) | Owner Test 4: \`${test4Label}\``,
    `- Flange Hoop Strain: \`${result.flangeHoopStrainPct.toFixed(3)}%\` | Relief Notches: \`${String(result.requiresFlangeReliefNotches)}\` (\`${result.reliefNotchAngleDeg.toFixed(3)} deg\`)`,
    `- Presser-Foot Clearance: \`min = ${result.minStitchClearanceMm.toFixed(3)} mm\` | Collision: \`${String(result.presserFootCollision)}\``,
    `- Pattern Envelopes: \`Finished Trim = ${result.finishedTrimLengthMm.toFixed(3)} x ${result.finishedTrimWidthMm.toFixed(3)} mm\`, \`Pre-Mold Blank = ${result.preMoldBlankLengthMm.toFixed(3)} x ${result.preMoldBlankWidthMm.toFixed(3)} mm\``,
    `- Press Platen Check: \`${pressLabel}\``,
  ];
  if (result.warnings.length > 0) lines.push('', '## Warnings', ...result.warnings.map((w) => `- ${w}`));
  return `${lines.join('\n')}\n`;
}

/** Serialize `K-08 3x` deterministic LF-only zero-timestamp JSON report for `EQ-LEATH-016`. */
export function serializeWetMoldReportJson(result: WetMoldToolingResult): string {
  return `${JSON.stringify(result, null, 2)}\n`;
}

/** Synthesize 3 cut-ready 2D CAM patterns (`preMoldBlank`, `postMoldTrim`, `femaleClampFrame`) (`EQ-LEATH-016`). */
export function buildWetMoldPatternSet(input: WetMoldBuckInput): WetMoldPatternSetResult {
  const tooling = evaluateWetMoldTooling(input);
  const cfg = resolveDefaults(input);

  const blankR = Math.min(tooling.baseCornerRadiusMm + cfg.clampingFlangeMm, Math.min(tooling.preMoldBlankLengthMm, tooling.preMoldBlankWidthMm) * 0.25);
  const blankContour = roundedRectRing(0, 0, tooling.preMoldBlankLengthMm, tooling.preMoldBlankWidthMm, blankR, true);
  const blankNotches: readonly AlignmentNotch[] = [
    { id: 'blank-mid-bottom', position: [tooling.preMoldBlankLengthMm * 0.5, 0], normal: [0, 1], depthMm: 2.0, kind: 'center-v' },
    { id: 'blank-mid-top', position: [tooling.preMoldBlankLengthMm * 0.5, tooling.preMoldBlankWidthMm], normal: [0, -1], depthMm: 2.0, kind: 'center-v' },
    { id: 'blank-mid-left', position: [0, tooling.preMoldBlankWidthMm * 0.5], normal: [1, 0], depthMm: 2.0, kind: 'registration' },
    { id: 'blank-mid-right', position: [tooling.preMoldBlankLengthMm, tooling.preMoldBlankWidthMm * 0.5], normal: [-1, 0], depthMm: 2.0, kind: 'registration' },
  ];
  const preMoldBlank = makePattern(
    'wet-mold-pre-blank', `Pre-Mold Cased Blank (${tooling.preMoldBlankLengthMm.toFixed(1)}x${tooling.preMoldBlankWidthMm.toFixed(1)} mm)`,
    input.dryThicknessMm, blankContour,
    { alignmentNotches: blankNotches, metadata: { role: 'pre-mold-blank', materialName: cfg.materialLabel, laserCutSafe: tooling.co2LaserSafe, sourceTag: tooling.sourceTag } },
  );

  const trimR = Math.min(tooling.baseCornerRadiusMm + cfg.stitchClearanceMm + cfg.trimMarginMm, Math.min(tooling.finishedTrimLengthMm, tooling.finishedTrimWidthMm) * 0.45);
  const trimCutContour = roundedRectRing(0, 0, tooling.finishedTrimLengthMm, tooling.finishedTrimWidthMm, trimR, true);
  const stitchL = tooling.baseFootprintLengthMm + 2 * cfg.stitchClearanceMm;
  const stitchW = tooling.baseFootprintWidthMm + 2 * cfg.stitchClearanceMm;
  const stitchR = Math.min(tooling.baseCornerRadiusMm + cfg.stitchClearanceMm, Math.min(stitchL, stitchW) * 0.45);
  const trimNetContour = roundedRectRing(cfg.trimMarginMm, cfg.trimMarginMm, stitchL, stitchW, stitchR, true);
  const trimStitch = generateStitchLine({
    points: trimNetContour, closed: true, pitch: { kind: 'pricking-iron', pitchMm: cfg.stitchPitchMm },
    holeStyle: 'french-slant', distributionMode: 'uniform', edgeMarginMm: 0,
  });
  const postMoldTrim = makePattern(
    'wet-mold-post-trim', `Post-Mold Trim & Stitch Template (${tooling.finishedTrimLengthMm.toFixed(1)}x${tooling.finishedTrimWidthMm.toFixed(1)} mm)`,
    input.dryThicknessMm, trimCutContour,
    {
      netContour: trimNetContour,
      stitchLines: [{ specId: 'post-mold-perimeter', name: 'Post-Mold Perimeter Stitch', stitchLine: trimStitch }],
      metadata: { role: 'post-mold-trim', materialName: cfg.materialLabel, laserCutSafe: tooling.co2LaserSafe },
    },
  );

  const frameBorder = Math.max(20.0, cfg.clampingFlangeMm);
  const frameOuter = roundedRectRing(0, 0, tooling.femaleCavityLengthMm + 2 * frameBorder, tooling.femaleCavityWidthMm + 2 * frameBorder, 8.0, true);
  const cavityHoleCW = roundedRectRing(
    frameBorder, frameBorder, tooling.femaleCavityLengthMm, tooling.femaleCavityWidthMm, tooling.femaleCavityCornerRadiusMm, false,
  );
  const femaleClampFrame = makePattern(
    'wet-mold-female-frame', `Female Hold-Down Clamp Frame (Cavity ${tooling.femaleCavityLengthMm.toFixed(1)}x${tooling.femaleCavityWidthMm.toFixed(1)} mm)`,
    Math.max(6.0, input.drawDepthMm * 0.5), frameOuter,
    { cutHoles: [cavityHoleCW], metadata: { role: 'female-clamp-frame', cavityGapMm: tooling.evaluatedCavityGapMm, laserCutSafe: true } },
  );

  const patterns: readonly [LeatherPattern2D, LeatherPattern2D, LeatherPattern2D] = [preMoldBlank, postMoldTrim, femaleClampFrame];
  const totalCuttingRuleMm = patterns.reduce((sum, p) => sum + computePatternCuttingRuleMm(p), 0);
  return {
    tooling, patterns, totalCuttingRuleMm,
    calculationSheetMarkdown: renderWetMoldCalculationMarkdown(tooling),
    reportJson: serializeWetMoldReportJson(tooling),
  };
}
