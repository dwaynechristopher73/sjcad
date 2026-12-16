/**
 * Headless Leathercraft Zipper-Channel Window, Feasible Stitch Corridor,
 * Cobra Class 4 Presser-Foot Guard, Curved Zip-Around Corner Teeth-Jam /
 * Inner Woven-Tape Buckling, Slider Parking & 180-deg Neutral-Axis End-Tab
 * Chape Fold Mechanics (`EQ-LEATH-018`).
 * Pure TypeScript (0 OCCT WASM / runtime @sjcad/kernel / DOM / Three.js / storage).
 */

import { ensurePolygonWinding } from '@sjcad/interchange';
import {
  DEFAULT_LEATHER_LAYER_MAPPING,
  type AlignmentNotch,
  type FoldCreaseSegment,
  type LeatherPattern2D,
  type SkivingZone,
} from '../patterns/pattern-schema.js';
import { classifyNonLaserableMaterial } from '../patterns/specialty-construction.js';
import { computePatternCuttingRuleMm } from '../patterns/specialty-cutlist.js';
import { generateStitchLine, type Point2D } from '../stitch-line.js';

export type LeatherClosureErrorCode =
  | 'INVALID_ZIPPER_CHANNEL_PARAMS'
  | 'INVALID_ROLLED_HANDLE_PARAMS'
  | 'INVALID_DRING_ANCHOR_PARAMS'
  | 'INVALID_CLOSURE_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 32 leather hardware-closure & carry-handle validation. */
export class LeatherClosureError extends RangeError {
  readonly code: LeatherClosureErrorCode;
  constructor(code: LeatherClosureErrorCode, message: string) {
    super(message);
    this.name = 'LeatherClosureError';
    this.code = code;
  }
}

export type ClosureSourceTag = 'reference-default' | 'owner-measured';
export type ZipperGaugeClass = 'size-3' | 'size-5' | 'size-8' | 'size-10';
export type ZipperElementKind = 'metal-teeth' | 'nylon-coil' | 'molded-plastic';
export type ZipperTapeEngagementStatus = 'ok' | 'marginal-engagement-warn' | 'tape-tearout-fail';
export type ZipperCornerStatus = 'straight-ok' | 'ok' | 'tape-ripple-warn' | 'inner-tape-collapse-fail' | 'teeth-jam-fail';
export type ZipperSliderParkStatus = 'ok' | 'slider-park-fail';

export interface ZipperGaugeReferenceSpec {
  readonly gauge: ZipperGaugeClass; readonly defaultElementKind: ZipperElementKind;
  readonly teethWidthMm: number; readonly tapeWidthMm: number; readonly chainThicknessMm: number;
  readonly sliderWidthMm: number; readonly sliderLengthMm: number; readonly sliderHeightMm: number;
  readonly toothPitchMm: number; readonly toothCrownLengthMm: number; readonly minToothGapMm: number;
  readonly sourceTag: 'reference-default';
}

export const ZIPPER_GAUGE_REFERENCE_CATALOG: Readonly<Record<ZipperGaugeClass, ZipperGaugeReferenceSpec>> = Object.freeze({
  'size-3': Object.freeze({
    gauge: 'size-3', defaultElementKind: 'nylon-coil', teethWidthMm: 4.2, tapeWidthMm: 26.0, chainThicknessMm: 2.2,
    sliderWidthMm: 8.2, sliderLengthMm: 11.0, sliderHeightMm: 5.0, toothPitchMm: 1.6, toothCrownLengthMm: 1.05,
    minToothGapMm: 0.08, sourceTag: 'reference-default',
  }),
  'size-5': Object.freeze({
    gauge: 'size-5', defaultElementKind: 'metal-teeth', teethWidthMm: 5.8, tapeWidthMm: 30.0, chainThicknessMm: 2.6,
    sliderWidthMm: 10.5, sliderLengthMm: 14.0, sliderHeightMm: 6.2, toothPitchMm: 2.4, toothCrownLengthMm: 1.6,
    minToothGapMm: 0.15, sourceTag: 'reference-default',
  }),
  'size-8': Object.freeze({
    gauge: 'size-8', defaultElementKind: 'metal-teeth', teethWidthMm: 7.6, tapeWidthMm: 34.0, chainThicknessMm: 3.2,
    sliderWidthMm: 13.0, sliderLengthMm: 17.0, sliderHeightMm: 7.5, toothPitchMm: 2.9, toothCrownLengthMm: 1.9,
    minToothGapMm: 0.15, sourceTag: 'reference-default',
  }),
  'size-10': Object.freeze({
    gauge: 'size-10', defaultElementKind: 'metal-teeth', teethWidthMm: 9.0, tapeWidthMm: 38.0, chainThicknessMm: 3.8,
    sliderWidthMm: 15.5, sliderLengthMm: 20.0, sliderHeightMm: 8.8, toothPitchMm: 3.3, toothCrownLengthMm: 2.2,
    minToothGapMm: 0.15, sourceTag: 'reference-default',
  }),
});

export const MIN_ZIPPER_TAPE_ENGAGEMENT_MM = 3.0;
export const WARN_ZIPPER_TAPE_ENGAGEMENT_MM = 4.5;
export const DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM = 3.2;

export interface ZipperChannelCornerInput {
  readonly gauge: ZipperGaugeClass; readonly elementKind?: ZipperElementKind | undefined;
  readonly teethWidthMm?: number | undefined; readonly tapeWidthMm?: number | undefined;
  readonly chainThicknessMm?: number | undefined; readonly sliderWidthMm?: number | undefined;
  readonly sliderLengthMm?: number | undefined; readonly toothPitchMm?: number | undefined;
  readonly toothCrownLengthMm?: number | undefined; readonly minToothGapMm?: number | undefined;
  readonly windowClearancePerSideMm?: number | undefined; readonly stitchMarginFromWindowMm?: number | undefined;
  readonly presserFootHalfWidthMm?: number | undefined; readonly windowOpeningLengthMm?: number | undefined;
  readonly sliderStopClearanceMm?: number | undefined; readonly endTabFaceLengthMm?: number | undefined;
  readonly endTabFoldThicknessMm?: number | undefined; readonly endTabNeutralAxisK?: number | undefined;
  readonly cornerCenterlineRadiusMm?: number | null | undefined; readonly cornerSweepDeg?: number | undefined;
  readonly panelThicknessMm?: number | undefined; readonly stitchPitchMm?: number | undefined;
  readonly materialLabel?: string | undefined;
}

export interface ZipperChannelCornerResult {
  readonly sourceTag: ClosureSourceTag; readonly gauge: ZipperGaugeClass; readonly elementKind: ZipperElementKind;
  readonly windowOpeningHeightMm: number; readonly sliderWindowClearanceMm: number;
  readonly stitchOffsetFromCenterlineMm: number; readonly tapeEngagementPerSideMm: number;
  readonly tapeEngagementStatus: ZipperTapeEngagementStatus; readonly footToTeethClearanceMm: number;
  readonly minFootToTeethClearanceMm: number; readonly presserFootCollision: boolean;
  readonly feasibleStitchOffsetMinMm: number; readonly feasibleStitchOffsetMaxMm: number;
  readonly nominalInterToothGapMm: number; readonly innerCornerToothGapMm: number;
  readonly minTeethHardJamRadiusMm: number; readonly minTeethSafeRadiusMm: number;
  readonly innerTapeCollapseRadiusMm: number; readonly smoothTapeCornerRadiusMm: number;
  readonly innerTapeCompressiveStrainPct: number; readonly innerTapeExcessArcMm: number;
  readonly cornerStatus: ZipperCornerStatus; readonly sliderParkingLengthMm: number;
  readonly usableOpeningLengthMm: number; readonly sliderParkStatus: ZipperSliderParkStatus;
  readonly endTabFoldAllowanceMm: number; readonly endTabBlankLengthMm: number;
  readonly co2LaserSafe: boolean; readonly passed: boolean; readonly warnings: readonly string[];
}

export interface ZipperChannelPatternSetResult {
  readonly evaluation: ZipperChannelCornerResult;
  readonly patterns: readonly [LeatherPattern2D, LeatherPattern2D];
  readonly totalCuttingRuleMm: number;
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

const DEG_TO_RAD = Math.PI / 180;
const VALID_ELEMENT_KINDS = new Set<string>(['metal-teeth', 'nylon-coil', 'molded-plastic']);

function assertPos(v: number, label: string): void {
  if (!Number.isFinite(v) || v <= 0) {
    throw new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', `${label} must be finite > 0; got ${String(v)}.`);
  }
}

function assertNonNeg(v: number, label: string): void {
  if (!Number.isFinite(v) || v < 0) {
    throw new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', `${label} must be finite >= 0; got ${String(v)}.`);
  }
}

function resolveZipperConfig(input: ZipperChannelCornerInput) {
  if (!Object.prototype.hasOwnProperty.call(ZIPPER_GAUGE_REFERENCE_CATALOG, input.gauge)) {
    throw new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', `Unsupported zipper gauge "${String(input.gauge)}".`);
  }
  const spec = ZIPPER_GAUGE_REFERENCE_CATALOG[input.gauge];
  const elementKind = input.elementKind ?? spec.defaultElementKind;
  if (!VALID_ELEMENT_KINDS.has(elementKind)) {
    throw new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', `Unsupported elementKind "${String(elementKind)}".`);
  }
  return {
    elementKind,
    teethWidthMm: input.teethWidthMm ?? spec.teethWidthMm,
    tapeWidthMm: input.tapeWidthMm ?? spec.tapeWidthMm,
    chainThicknessMm: input.chainThicknessMm ?? spec.chainThicknessMm,
    sliderWidthMm: input.sliderWidthMm ?? spec.sliderWidthMm,
    sliderLengthMm: input.sliderLengthMm ?? spec.sliderLengthMm,
    toothPitchMm: input.toothPitchMm ?? spec.toothPitchMm,
    toothCrownLengthMm: input.toothCrownLengthMm ?? spec.toothCrownLengthMm,
    minToothGapMm: input.minToothGapMm ?? spec.minToothGapMm,
    windowClearancePerSideMm: input.windowClearancePerSideMm ?? 2.5,
    stitchMarginFromWindowMm: input.stitchMarginFromWindowMm ?? 3.0,
    presserFootHalfWidthMm: input.presserFootHalfWidthMm ?? DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM,
    windowOpeningLengthMm: input.windowOpeningLengthMm ?? 180.0,
    sliderStopClearanceMm: input.sliderStopClearanceMm ?? 4.0,
    endTabFaceLengthMm: input.endTabFaceLengthMm ?? 15.0,
    endTabFoldThicknessMm: input.endTabFoldThicknessMm ?? 1.2,
    endTabNeutralAxisK: input.endTabNeutralAxisK ?? 0.45,
    cornerCenterlineRadiusMm: input.cornerCenterlineRadiusMm ?? null,
    cornerSweepDeg: input.cornerSweepDeg ?? 90.0,
    panelThicknessMm: input.panelThicknessMm ?? 1.6,
    stitchPitchMm: input.stitchPitchMm ?? 3.629,
    materialLabel: input.materialLabel ?? 'W&C Veg-Tan 4 oz',
  };
}

/** Evaluate recessed zipper window, presser-foot corridor, curved corner jam/buckling & end-tab fold (`EQ-LEATH-018`). */
export function evaluateZipperChannelAndCorners(input: ZipperChannelCornerInput): ZipperChannelCornerResult {
  const cfg = resolveZipperConfig(input);
  assertPos(cfg.teethWidthMm, 'teethWidthMm');
  assertPos(cfg.tapeWidthMm, 'tapeWidthMm');
  if (cfg.tapeWidthMm <= cfg.teethWidthMm) {
    throw new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', 'tapeWidthMm must be > teethWidthMm.');
  }
  assertPos(cfg.chainThicknessMm, 'chainThicknessMm');
  assertPos(cfg.sliderWidthMm, 'sliderWidthMm');
  assertPos(cfg.sliderLengthMm, 'sliderLengthMm');
  assertPos(cfg.toothPitchMm, 'toothPitchMm');
  assertPos(cfg.toothCrownLengthMm, 'toothCrownLengthMm');
  if (cfg.toothCrownLengthMm >= cfg.toothPitchMm) {
    throw new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', 'toothCrownLengthMm must be < toothPitchMm.');
  }
  const nominalInterToothGapMm = cfg.toothPitchMm - cfg.toothCrownLengthMm;
  assertNonNeg(cfg.minToothGapMm, 'minToothGapMm');
  if (cfg.minToothGapMm >= nominalInterToothGapMm) {
    throw new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', 'minToothGapMm must be < nominalInterToothGapMm.');
  }
  assertNonNeg(cfg.windowClearancePerSideMm, 'windowClearancePerSideMm');
  assertPos(cfg.stitchMarginFromWindowMm, 'stitchMarginFromWindowMm');
  assertPos(cfg.presserFootHalfWidthMm, 'presserFootHalfWidthMm');
  assertPos(cfg.windowOpeningLengthMm, 'windowOpeningLengthMm');
  assertNonNeg(cfg.sliderStopClearanceMm, 'sliderStopClearanceMm');
  assertPos(cfg.endTabFaceLengthMm, 'endTabFaceLengthMm');
  assertPos(cfg.endTabFoldThicknessMm, 'endTabFoldThicknessMm');
  if (!Number.isFinite(cfg.endTabNeutralAxisK) || cfg.endTabNeutralAxisK < 0.35 || cfg.endTabNeutralAxisK > 0.55) {
    throw new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', 'endTabNeutralAxisK must be in [0.35, 0.55].');
  }
  if (cfg.cornerCenterlineRadiusMm !== null) {
    if (!Number.isFinite(cfg.cornerCenterlineRadiusMm) || cfg.cornerCenterlineRadiusMm <= cfg.teethWidthMm / 2) {
      throw new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', 'cornerCenterlineRadiusMm must be finite > teethWidthMm / 2.');
    }
  }
  if (!Number.isFinite(cfg.cornerSweepDeg) || cfg.cornerSweepDeg <= 0 || cfg.cornerSweepDeg > 180) {
    throw new LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', 'cornerSweepDeg must be in (0, 180].');
  }
  assertPos(cfg.panelThicknessMm, 'panelThicknessMm');
  assertPos(cfg.stitchPitchMm, 'stitchPitchMm');

  const hasOverride =
    input.teethWidthMm !== undefined || input.tapeWidthMm !== undefined || input.chainThicknessMm !== undefined ||
    input.sliderWidthMm !== undefined || input.sliderLengthMm !== undefined || input.toothPitchMm !== undefined ||
    input.toothCrownLengthMm !== undefined || input.minToothGapMm !== undefined ||
    (input.presserFootHalfWidthMm !== undefined && input.presserFootHalfWidthMm !== DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM);
  const sourceTag: ClosureSourceTag = hasOverride ? 'owner-measured' : 'reference-default';

  const windowOpeningHeightMm = cfg.teethWidthMm + 2 * cfg.windowClearancePerSideMm;
  const sliderWindowClearanceMm = windowOpeningHeightMm - cfg.sliderWidthMm;
  const stitchOffsetFromCenterlineMm = windowOpeningHeightMm / 2 + cfg.stitchMarginFromWindowMm;
  const tapeEngagementPerSideMm = cfg.tapeWidthMm / 2 - stitchOffsetFromCenterlineMm;
  const tapeEngagementStatus: ZipperTapeEngagementStatus =
    tapeEngagementPerSideMm < MIN_ZIPPER_TAPE_ENGAGEMENT_MM
      ? 'tape-tearout-fail'
      : tapeEngagementPerSideMm < WARN_ZIPPER_TAPE_ENGAGEMENT_MM
        ? 'marginal-engagement-warn'
        : 'ok';

  const footToTeethClearanceMm = cfg.windowClearancePerSideMm + cfg.stitchMarginFromWindowMm;
  const minFootToTeethClearanceMm = cfg.presserFootHalfWidthMm + 0.5;
  const presserFootCollision = footToTeethClearanceMm < minFootToTeethClearanceMm;
  const feasibleStitchOffsetMinMm = cfg.teethWidthMm / 2 + cfg.presserFootHalfWidthMm + 0.5;
  const feasibleStitchOffsetMaxMm = cfg.tapeWidthMm / 2 - MIN_ZIPPER_TAPE_ENGAGEMENT_MM;

  const minTeethHardJamRadiusMm = (cfg.toothPitchMm * cfg.teethWidthMm) / (2 * nominalInterToothGapMm);
  const minTeethSafeRadiusMm = (cfg.toothPitchMm * cfg.teethWidthMm) / (2 * (nominalInterToothGapMm - cfg.minToothGapMm));
  const innerTapeCollapseRadiusMm = cfg.tapeWidthMm / 2;
  const smoothTapeCornerRadiusMm = 1.5 * innerTapeCollapseRadiusMm;

  let innerCornerToothGapMm = nominalInterToothGapMm;
  let innerTapeCompressiveStrainPct = 0;
  let innerTapeExcessArcMm = 0;
  let cornerStatus: ZipperCornerStatus = 'straight-ok';
  if (cfg.cornerCenterlineRadiusMm !== null) {
    const rz = cfg.cornerCenterlineRadiusMm;
    innerCornerToothGapMm = nominalInterToothGapMm - (cfg.toothPitchMm * cfg.teethWidthMm) / (2 * rz);
    innerTapeCompressiveStrainPct = -(cfg.tapeWidthMm / (2 * rz)) * 100;
    innerTapeExcessArcMm = cfg.cornerSweepDeg * DEG_TO_RAD * (cfg.tapeWidthMm / 2);
    cornerStatus =
      innerCornerToothGapMm < cfg.minToothGapMm
        ? 'teeth-jam-fail'
        : rz <= innerTapeCollapseRadiusMm
          ? 'inner-tape-collapse-fail'
          : rz < smoothTapeCornerRadiusMm
            ? 'tape-ripple-warn'
            : 'ok';
  }

  const sliderParkingLengthMm = cfg.sliderLengthMm + cfg.sliderStopClearanceMm;
  const usableOpeningLengthMm = cfg.windowOpeningLengthMm - sliderParkingLengthMm;
  const sliderParkStatus: ZipperSliderParkStatus =
    usableOpeningLengthMm < 10.0 || usableOpeningLengthMm < 0.5 * cfg.windowOpeningLengthMm ? 'slider-park-fail' : 'ok';
  const endTabFoldAllowanceMm = Math.PI * (cfg.chainThicknessMm / 2 + cfg.endTabNeutralAxisK * cfg.endTabFoldThicknessMm);
  const endTabBlankLengthMm = 2 * cfg.endTabFaceLengthMm + endTabFoldAllowanceMm;
  const co2LaserSafe = classifyNonLaserableMaterial(cfg.materialLabel) === null;

  const warnings: string[] = [];
  if (sliderWindowClearanceMm < 0) {
    warnings.push(`Advisory slider-window edge rub: clearance ${sliderWindowClearanceMm.toFixed(3)} mm < 0 (h_win=${windowOpeningHeightMm.toFixed(2)} mm vs w_slider=${cfg.sliderWidthMm.toFixed(2)} mm); widen c_win or skive window lip.`);
  }
  if (feasibleStitchOffsetMinMm > feasibleStitchOffsetMaxMm) {
    warnings.push(`Empty feasible stitch corridor: y_min ${feasibleStitchOffsetMinMm.toFixed(2)} mm > y_max ${feasibleStitchOffsetMaxMm.toFixed(2)} mm; use narrower foot or wider tape.`);
  }
  if (tapeEngagementStatus === 'tape-tearout-fail') {
    warnings.push(`Trap L17 tape tear-out fail: engagement ${tapeEngagementPerSideMm.toFixed(3)} mm < ${MIN_ZIPPER_TAPE_ENGAGEMENT_MM.toFixed(1)} mm.`);
  } else if (tapeEngagementStatus === 'marginal-engagement-warn') {
    warnings.push(`Marginal zipper tape engagement: ${tapeEngagementPerSideMm.toFixed(3)} mm < ${WARN_ZIPPER_TAPE_ENGAGEMENT_MM.toFixed(1)} mm.`);
  }
  if (presserFootCollision) {
    warnings.push(`Trap L17 Cobra presser-foot collision: clearance ${footToTeethClearanceMm.toFixed(3)} mm < ${minFootToTeethClearanceMm.toFixed(3)} mm.`);
  }
  if (cornerStatus === 'teeth-jam-fail') {
    warnings.push(`Trap L18 curved teeth-jam fail: g_in ${innerCornerToothGapMm.toFixed(4)} mm < ${cfg.minToothGapMm.toFixed(3)} mm (min safe R=${minTeethSafeRadiusMm.toFixed(2)} mm).`);
  } else if (cornerStatus === 'inner-tape-collapse-fail') {
    warnings.push(`Trap L18 inner woven-tape collapse fail: R_z <= ${innerTapeCollapseRadiusMm.toFixed(2)} mm (eps=${innerTapeCompressiveStrainPct.toFixed(2)}%).`);
  } else if (cornerStatus === 'tape-ripple-warn') {
    warnings.push(`Trap L18 inner tape ripple warning: R_z < smooth ${smoothTapeCornerRadiusMm.toFixed(2)} mm (dL_tape=${innerTapeExcessArcMm.toFixed(2)} mm).`);
  }
  if (sliderParkStatus === 'slider-park-fail') {
    warnings.push(`Trap L19 slider parking fail: usable opening ${usableOpeningLengthMm.toFixed(2)} mm (park ${sliderParkingLengthMm.toFixed(2)} mm).`);
  }
  if (!co2LaserSafe) {
    warnings.push(`DFM-L04 CO2 laser blocked for "${cfg.materialLabel}"; cut via clicker die or drag knife.`);
  }

  const passed =
    tapeEngagementStatus !== 'tape-tearout-fail' &&
    !presserFootCollision &&
    cornerStatus !== 'teeth-jam-fail' &&
    cornerStatus !== 'inner-tape-collapse-fail' &&
    sliderParkStatus === 'ok';

  return {
    sourceTag, gauge: input.gauge, elementKind: cfg.elementKind, windowOpeningHeightMm, sliderWindowClearanceMm,
    stitchOffsetFromCenterlineMm, tapeEngagementPerSideMm, tapeEngagementStatus, footToTeethClearanceMm,
    minFootToTeethClearanceMm, presserFootCollision, feasibleStitchOffsetMinMm, feasibleStitchOffsetMaxMm,
    nominalInterToothGapMm, innerCornerToothGapMm, minTeethHardJamRadiusMm, minTeethSafeRadiusMm,
    innerTapeCollapseRadiusMm, smoothTapeCornerRadiusMm, innerTapeCompressiveStrainPct, innerTapeExcessArcMm,
    cornerStatus, sliderParkingLengthMm, usableOpeningLengthMm, sliderParkStatus, endTabFoldAllowanceMm,
    endTabBlankLengthMm, co2LaserSafe, passed, warnings,
  };
}

/** Render `K-08 3x` byte-identical LF-only zero-timestamp Markdown calculation sheet (`EQ-LEATH-018`). */
export function renderZipperChannelMarkdown(result: ZipperChannelCornerResult): string {
  const lines: string[] = [
    '# Zipper-Channel Window & Curved-Corner Mechanics Sheet (EQ-LEATH-018)', '',
    `- Status: \`${result.passed ? 'PASS' : 'FAIL'}\` | Gauge: \`${result.gauge}\` (\`${result.elementKind}\`) | Source: \`${result.sourceTag}\` | CO2 Laser Safe: \`${String(result.co2LaserSafe)}\``,
    `- Recessed Window: \`h_win = ${result.windowOpeningHeightMm.toFixed(3)} mm\`, \`sliderClr = ${result.sliderWindowClearanceMm.toFixed(3)} mm\`, \`y_stitch = ${result.stitchOffsetFromCenterlineMm.toFixed(3)} mm\` (feasible \`[${result.feasibleStitchOffsetMinMm.toFixed(3)}, ${result.feasibleStitchOffsetMaxMm.toFixed(3)}] mm\`)`,
    `- Tape & Presser Foot: \`e_tape = ${result.tapeEngagementPerSideMm.toFixed(3)} mm\` (\`${result.tapeEngagementStatus}\`), \`c_foot = ${result.footToTeethClearanceMm.toFixed(3)} mm\` vs \`min ${result.minFootToTeethClearanceMm.toFixed(3)} mm\` (collision: \`${String(result.presserFootCollision)}\`)`,
    `- Curved Corner: \`status = ${result.cornerStatus}\`, \`g_0 = ${result.nominalInterToothGapMm.toFixed(4)} mm\`, \`g_in = ${result.innerCornerToothGapMm.toFixed(4)} mm\`, \`R_hard = ${result.minTeethHardJamRadiusMm.toFixed(3)} mm\`, \`R_safe = ${result.minTeethSafeRadiusMm.toFixed(3)} mm\`, \`R_col = ${result.innerTapeCollapseRadiusMm.toFixed(3)} mm\`, \`R_smooth = ${result.smoothTapeCornerRadiusMm.toFixed(3)} mm\`, \`eps_tape = ${result.innerTapeCompressiveStrainPct.toFixed(3)}%\`, \`dL_tape = ${result.innerTapeExcessArcMm.toFixed(3)} mm\``,
    `- Slider Park & End Tab: \`L_park = ${result.sliderParkingLengthMm.toFixed(3)} mm\`, \`L_usable = ${result.usableOpeningLengthMm.toFixed(3)} mm\` (\`${result.sliderParkStatus}\`), \`dL_fold = ${result.endTabFoldAllowanceMm.toFixed(3)} mm\`, \`L_tab_blank = ${result.endTabBlankLengthMm.toFixed(3)} mm\``,
  ];
  if (result.warnings.length > 0) lines.push('', '## Warnings', ...result.warnings.map((w) => `- ${w}`));
  return `${lines.join('\n')}\n`;
}

/** Serialize `K-08 3x` deterministic LF-only zero-timestamp JSON report (`EQ-LEATH-018`). */
export function serializeZipperChannelJson(result: ZipperChannelCornerResult): string {
  return `${JSON.stringify(result, null, 2)}\n`;
}

function rectRing(x0: number, y0: number, w: number, h: number, ccw: boolean): readonly Point2D[] {
  return ensurePolygonWinding([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], ccw);
}

/** Synthesize 2 cut-ready `LeatherPattern2D` patterns (`recessedZipperPanel`, `zipperEndTabChape`) (`EQ-LEATH-018`). */
export function buildZipperChannelPatternSet(input: ZipperChannelCornerInput): ZipperChannelPatternSetResult {
  const evaluation = evaluateZipperChannelAndCorners(input);
  const cfg = resolveZipperConfig(input);

  const endMargin = Math.max(18.0, cfg.endTabFaceLengthMm + 3.0);
  const halfPanelH = Math.max(cfg.tapeWidthMm / 2 + 12.0, evaluation.stitchOffsetFromCenterlineMm + 8.0);
  const panelL = cfg.windowOpeningLengthMm + 2 * endMargin;
  const panelH = 2 * halfPanelH;
  const winY0 = halfPanelH - evaluation.windowOpeningHeightMm / 2;
  const panelOuterCcw = rectRing(0, 0, panelL, panelH, true);
  const windowHoleCw = rectRing(endMargin, winY0, cfg.windowOpeningLengthMm, evaluation.windowOpeningHeightMm, false);

  const stRect = rectRing(
    endMargin - cfg.stitchMarginFromWindowMm,
    halfPanelH - evaluation.stitchOffsetFromCenterlineMm,
    cfg.windowOpeningLengthMm + 2 * cfg.stitchMarginFromWindowMm,
    2 * evaluation.stitchOffsetFromCenterlineMm,
    true,
  );
  const panelStitch = generateStitchLine({
    points: stRect, closed: true, pitch: { kind: 'pricking-iron', pitchMm: cfg.stitchPitchMm },
    holeStyle: 'diamond', distributionMode: 'uniform', edgeMarginMm: 0,
  });
  const panelNotches: readonly AlignmentNotch[] = [
    { id: 'zipper-cl-left', position: [0, halfPanelH], normal: [1, 0], depthMm: 2.0, kind: 'center-v' },
    { id: 'zipper-cl-right', position: [panelL, halfPanelH], normal: [-1, 0], depthMm: 2.0, kind: 'center-v' },
  ];
  const recessedZipperPanel: LeatherPattern2D = {
    id: 'closure-zipper-panel',
    name: `Recessed Zipper Panel (${input.gauge}, Window ${cfg.windowOpeningLengthMm.toFixed(1)}x${evaluation.windowOpeningHeightMm.toFixed(1)} mm)`,
    leatherThicknessMm: cfg.panelThicknessMm, netContour: panelOuterCcw, cutContour: panelOuterCcw,
    cutHoles: [windowHoleCw], grainDirectionRad: 0,
    stitchLines: [{ specId: 'zipper-window-stitch', name: 'Recessed Zipper Channel Stitch', stitchLine: panelStitch }],
    skivingZones: [], hardwareMarkers: [], alignmentNotches: panelNotches, layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: {
      role: 'recessed-zipper-panel', gauge: input.gauge, elementKind: cfg.elementKind,
      materialName: cfg.materialLabel, laserCutSafe: evaluation.co2LaserSafe, sourceTag: evaluation.sourceTag,
    },
  };

  const tabL = evaluation.endTabBlankLengthMm;
  const tabW = evaluation.windowOpeningHeightMm + 2 * cfg.stitchMarginFromWindowMm;
  const tabOuterCcw = rectRing(0, 0, tabL, tabW, true);
  const foldX1 = cfg.endTabFaceLengthMm;
  const foldX2 = foldX1 + evaluation.endTabFoldAllowanceMm;
  const tabCreases: readonly FoldCreaseSegment[] = [
    { id: 'end-tab-fold-start', start: [foldX1, 0], end: [foldX1, tabW], label: 'End-Tab Fold Start' },
    { id: 'end-tab-fold-end', start: [foldX2, 0], end: [foldX2, tabW], label: 'End-Tab Fold End' },
  ];
  const tabSkive: readonly SkivingZone[] = [{
    id: 'end-tab-fold-skive', edgeIds: ['fold-crest'], widthMm: evaluation.endTabFoldAllowanceMm,
    nominalThicknessMm: cfg.panelThicknessMm, targetEdgeThicknessMm: cfg.endTabFoldThicknessMm,
    profile: 'step-lap', side: 'flesh', zonePolygons: [rectRing(foldX1, 0, evaluation.endTabFoldAllowanceMm, tabW, true)],
  }];
  const tabInset = Math.min(2.5, tabW * 0.2, cfg.endTabFaceLengthMm * 0.25);
  const tabStitchRect = rectRing(tabInset, tabInset, cfg.endTabFaceLengthMm - 2 * tabInset, tabW - 2 * tabInset, true);
  const tabStitch = generateStitchLine({
    points: tabStitchRect, closed: true, pitch: { kind: 'pricking-iron', pitchMm: cfg.stitchPitchMm },
    holeStyle: 'diamond', distributionMode: 'uniform', edgeMarginMm: 0,
  });
  const tabNotches: readonly AlignmentNotch[] = [
    { id: 'end-tab-mid-bottom', position: [tabL * 0.5, 0], normal: [0, 1], depthMm: 1.5, kind: 'center-v' },
    { id: 'end-tab-mid-top', position: [tabL * 0.5, tabW], normal: [0, -1], depthMm: 1.5, kind: 'center-v' },
  ];
  const zipperEndTabChape: LeatherPattern2D = {
    id: 'closure-zipper-end-tab',
    name: `Zipper End-Tab Chape (${tabL.toFixed(1)}x${tabW.toFixed(1)} mm)`,
    leatherThicknessMm: cfg.endTabFoldThicknessMm, netContour: tabOuterCcw, cutContour: tabOuterCcw, cutHoles: [],
    grainDirectionRad: 0,
    stitchLines: [{ specId: 'end-tab-box-stitch', name: 'End-Tab Perimeter Stitch', stitchLine: tabStitch }],
    skivingZones: tabSkive, hardwareMarkers: [], alignmentNotches: tabNotches, foldCreases: tabCreases,
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: {
      role: 'zipper-end-tab-chape', gauge: input.gauge, materialName: cfg.materialLabel,
      laserCutSafe: evaluation.co2LaserSafe, sourceTag: evaluation.sourceTag,
    },
  };

  const patterns: readonly [LeatherPattern2D, LeatherPattern2D] = [recessedZipperPanel, zipperEndTabChape];
  const totalCuttingRuleMm = patterns.reduce((sum, p) => sum + computePatternCuttingRuleMm(p), 0);
  return {
    evaluation, patterns, totalCuttingRuleMm,
    calculationSheetMarkdown: renderZipperChannelMarkdown(evaluation),
    reportJson: serializeZipperChannelJson(evaluation),
  };
}
