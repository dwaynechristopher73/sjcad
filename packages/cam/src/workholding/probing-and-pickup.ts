/**
 * Headless 3-Dialect CNC Probing & Bridgeport Series I Edge-Finder Pickup Engine (`EQ-CAM-013`).
 * Pure TypeScript (0 DOM/Three.js/OCCT imports), canonical IEEE-754 mm (`Trap W1`, `Trap W4`, `Trap W5`).
 */

import { BRIDGEPORT_SERIES_I_TRAVEL_MM, findForbiddenCncCodeTokens } from '@sjcad/interchange';
import type { Vec2, Vec3 } from '@sjcad/kernel';
import type { CamWcsOffset } from '../ir/cam-ir.js';
import { CamValidationError, type CamSourceTag } from '../library/tool-library.js';
import { applySe3Point, type MultiSetupWorkholdingPlan } from './multi-setup-workholding.js';

export type WorkholdingProbeDialect = 'haas-renishaw' | 'linuxcnc-g38' | 'bridgeport-edge-finder-dro';
export type WorkholdingProbeCycleKind = 'single-surface-z' | 'corner-xy-pickup' | 'web-pocket-center' | 'bore-boss-center' | 'three-point-bore';

export interface WorkholdingProbeRequest {
  readonly dialect: WorkholdingProbeDialect; readonly cycle: WorkholdingProbeCycleKind; readonly wcsOffset: CamWcsOffset;
  readonly outputUnits?: 'mm' | 'in' | undefined; readonly programNumber?: number | undefined; readonly probeToolNumber?: number | undefined;
  readonly stylusOrEdgeFinderDiameterMm: number; readonly targetOriginMm: Vec3; readonly featureSizeMm: number;
  readonly probeDepthZMm: number; readonly clearanceZMm: number;
  readonly protectedFeedMmPerMin?: number | undefined; readonly fineProbeFeedMmPerMin?: number | undefined; readonly maxProbeFeedMmPerMin?: number | undefined;
  readonly featurePolarity?: 'internal' | 'external' | undefined; readonly threePointAnglesDeg?: readonly [number, number, number] | undefined;
  readonly approachSignX?: 1 | -1 | undefined; readonly approachSignY?: 1 | -1 | undefined; readonly edgeFinderRpm?: number | undefined;
  readonly workholdingPlan?: MultiSetupWorkholdingPlan | undefined;
  readonly transferFeaturesMm?: readonly { readonly id: string; readonly label: string; readonly pointOp10Mm: Vec3 }[] | undefined;
}

export interface ThreePointBoreSolution {
  readonly centerMm: Vec2; readonly circumradiusMm: number; readonly compensatedDiameterMm: number; readonly maxResidualMm: number;
}

export interface BridgeportEdgeFinderStep {
  readonly stepNumber: number; readonly axis: 'X' | 'Y' | 'Z'; readonly approachDirection: '+X' | '-X' | '+Y' | '-Y' | '-Z';
  readonly nominalDatumMm: number; readonly halfTipOffsetMm: number; readonly droPresetValueMm: number; readonly droPresetValueIn: number;
  readonly instruction: string;
}

export interface WorkholdingProbeBackPlotReport {
  readonly dialect: WorkholdingProbeDialect; readonly passed: boolean; readonly wcsOffset: CamWcsOffset;
  readonly expectedWcsIndex: number; readonly parsedProbeCallCount: number; readonly maxCompensationErrorMm: number; readonly forbiddenCncTokenCount: number;
  readonly safety: {
    readonly hasSafeStartupAndUnitLock: boolean; readonly hasSpindleStoppedForProbe: boolean; readonly hasBalancedProbeOnOff: boolean;
    readonly hasProtectedPositioning: boolean; readonly hasValidWcsTarget: boolean; readonly hasValidStylusCompensation: boolean; readonly hasSafeRetractAndEnd: boolean;
  };
  readonly failures: readonly string[];
}

export interface WorkholdingProbeOutput {
  readonly schemaVersion: '1.0.0'; readonly dialect: WorkholdingProbeDialect; readonly cycle: WorkholdingProbeCycleKind; readonly wcsOffset: CamWcsOffset;
  readonly displayName: string; readonly fileExtension: '.nc' | '.ngc' | '.md'; readonly filename: string;
  readonly code: string; readonly lineCount: number; readonly bytes: number;
  readonly sourceTag: CamSourceTag; readonly or08OwnerNote: string; readonly backPlot: WorkholdingProbeBackPlotReport;
  readonly bridgeportSteps?: readonly BridgeportEdgeFinderStep[] | undefined; readonly warnings: readonly string[];
}

const MM_PER_INCH = 25.4;
const WCS_TO_INDEX: Readonly<Record<CamWcsOffset, 1 | 2 | 3 | 4 | 5 | 6>> = Object.freeze({ G54: 1, G55: 2, G56: 3, G57: 4, G58: 5, G59: 6 });

const nz = (v: number): number => (v === 0 ? 0 : v);
const fmt = (val: number, decimals: number): string => {
  const f = 10 ** decimals, r = Math.round(val * f) / f;
  return (r === 0 ? 0 : r).toFixed(decimals);
};

function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) { const c = text.charCodeAt(i); bytes += c < 0x80 ? 1 : c < 0x800 ? 2 : 3; }
  return bytes;
}

const fail = (code: 'INVALID_TOOL_GEOMETRY' | 'INVALID_STEP_PARAMETER' | 'INVALID_WCS_FRAME' | 'INVALID_OPERATION', msg: string, field: string): never => {
  throw new CamValidationError(code, msg, field);
};

/** Exact bijection `G54..G59 -> 1..6` (`EQ-CAM-013`). */
export function wcsOffsetToRegisterIndex(wcs: CamWcsOffset): 1 | 2 | 3 | 4 | 5 | 6 {
  const idx = WCS_TO_INDEX[wcs];
  if (idx === undefined) fail('INVALID_WCS_FRAME', `Unsupported WCS "${String(wcs)}".`, 'wcsOffset');
  return idx;
}

/** Exact signed stylus / edge-finder compensation: `x_center = x_nom - s * (D_tip / 2)` (`Trap W1`). */
export function computeStylusCompensatedCoordMm(nominalSurfaceMm: number, approachSign: 1 | -1, stylusDiameterMm: number): number {
  if (!Number.isFinite(nominalSurfaceMm)) fail('INVALID_OPERATION', 'nominalSurfaceMm must be finite.', 'targetOriginMm');
  if (!Number.isFinite(stylusDiameterMm) || stylusDiameterMm <= 0) fail('INVALID_TOOL_GEOMETRY', 'stylusDiameterMm must be > 0.', 'stylusOrEdgeFinderDiameterMm');
  if (approachSign !== 1 && approachSign !== -1) fail('INVALID_OPERATION', 'approachSign must be +1 or -1.', 'approachSign');
  return nz(nominalSurfaceMm - approachSign * (0.5 * stylusDiameterMm));
}

/** Exact analytic 3-point bore/boss circumcenter & compensated diameter (`Trap W1`, `EQ-CAM-013`). */
export function solveThreePointCircleCenter(
  p1: Vec2, p2: Vec2, p3: Vec2, stylusDiameterMm: number, polarity: 'internal' | 'external',
): ThreePointBoreSolution {
  if (![p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]].every(Number.isFinite)) fail('INVALID_OPERATION', '3-point coordinates must be finite.', 'threePointAnglesDeg');
  if (!Number.isFinite(stylusDiameterMm) || stylusDiameterMm <= 0) fail('INVALID_TOOL_GEOMETRY', 'stylusDiameterMm must be > 0.', 'stylusOrEdgeFinderDiameterMm');
  const [x1, y1] = p1, [x2, y2] = p2, [x3, y3] = p3;
  const det = 2 * (x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2));
  if (!Number.isFinite(det) || Math.abs(det) <= 1e-9) fail('INVALID_OPERATION', 'Three probe points are collinear or degenerate.', 'threePointAnglesDeg');
  const s1 = x1 * x1 + y1 * y1, s2 = x2 * x2 + y2 * y2, s3 = x3 * x3 + y3 * y3;
  const xc = (s1 * (y2 - y3) + s2 * (y3 - y1) + s3 * (y1 - y2)) / det;
  const yc = (s1 * (x3 - x2) + s2 * (x1 - x3) + s3 * (x2 - x1)) / det;
  const r1 = Math.hypot(x1 - xc, y1 - yc), r2 = Math.hypot(x2 - xc, y2 - yc), r3 = Math.hypot(x3 - xc, y3 - yc);
  const rc = (r1 + r2 + r3) / 3;
  const maxResidualMm = Math.max(Math.abs(r1 - rc), Math.abs(r2 - rc), Math.abs(r3 - rc));
  const compensatedDiameterMm = polarity === 'internal' ? 2 * (rc + 0.5 * stylusDiameterMm) : 2 * (rc - 0.5 * stylusDiameterMm);
  if (compensatedDiameterMm <= 0) fail('INVALID_TOOL_GEOMETRY', 'Stylus diameter exceeds external boss diameter.', 'stylusOrEdgeFinderDiameterMm');
  return { centerMm: [nz(xc), nz(yc)], circumradiusMm: nz(rc), compensatedDiameterMm: nz(compensatedDiameterMm), maxResidualMm: nz(maxResidualMm) };
}

function validateProbeRequest(req: WorkholdingProbeRequest) {
  const wcsIndex = wcsOffsetToRegisterIndex(req.wcsOffset);
  if (!Number.isFinite(req.stylusOrEdgeFinderDiameterMm) || req.stylusOrEdgeFinderDiameterMm <= 0) fail('INVALID_TOOL_GEOMETRY', 'Stylus/edge-finder diameter must be > 0.', 'stylusOrEdgeFinderDiameterMm');
  if (!req.targetOriginMm.every(Number.isFinite)) fail('INVALID_WCS_FRAME', 'targetOriginMm must be finite.', 'targetOriginMm');
  if (!Number.isFinite(req.featureSizeMm) || req.featureSizeMm <= 0) fail('INVALID_STEP_PARAMETER', 'featureSizeMm must be > 0.', 'featureSizeMm');
  if (!Number.isFinite(req.probeDepthZMm) || req.probeDepthZMm > 0) fail('INVALID_STEP_PARAMETER', 'probeDepthZMm must be <= 0.', 'probeDepthZMm');
  if (!Number.isFinite(req.clearanceZMm) || req.clearanceZMm <= req.targetOriginMm[2]) fail('INVALID_STEP_PARAMETER', 'clearanceZMm must be > targetOriginMm[2].', 'clearanceZMm');
  const polarity: 'internal' | 'external' = req.featurePolarity ?? 'internal';
  const isInternal = polarity === 'internal' && (req.cycle === 'web-pocket-center' || req.cycle === 'bore-boss-center' || req.cycle === 'three-point-bore');
  if (isInternal && req.stylusOrEdgeFinderDiameterMm >= req.featureSizeMm) fail('INVALID_TOOL_GEOMETRY', 'Stylus diameter must be < internal feature size.', 'stylusOrEdgeFinderDiameterMm');
  const probeTool = req.probeToolNumber ?? 25;
  if (!Number.isInteger(probeTool) || probeTool < 1) fail('INVALID_TOOL_GEOMETRY', 'probeToolNumber must be >= 1.', 'probeToolNumber');
  const programNumber = req.programNumber ?? 9001;
  if (!Number.isInteger(programNumber) || programNumber < 1 || programNumber > 99999) fail('INVALID_OPERATION', 'programNumber out of range.', 'programNumber');
  const maxFeedMm = req.maxProbeFeedMmPerMin ?? (req.dialect === 'haas-renishaw' ? 2000 : 500);
  const fastFeedMm = req.protectedFeedMmPerMin ?? (req.dialect === 'haas-renishaw' ? 1500 : 250);
  const fineFeedMm = req.fineProbeFeedMmPerMin ?? 30;
  if (!Number.isFinite(maxFeedMm) || maxFeedMm <= 0) fail('INVALID_STEP_PARAMETER', 'maxProbeFeedMmPerMin must be > 0.', 'maxProbeFeedMmPerMin');
  if (!Number.isFinite(fastFeedMm) || fastFeedMm <= 0 || fastFeedMm > maxFeedMm) fail('INVALID_STEP_PARAMETER', `protectedFeedMmPerMin out of (0, ${String(maxFeedMm)}].`, 'protectedFeedMmPerMin');
  if (!Number.isFinite(fineFeedMm) || fineFeedMm <= 0 || fineFeedMm > fastFeedMm) fail('INVALID_STEP_PARAMETER', `fineProbeFeedMmPerMin out of (0, ${String(fastFeedMm)}].`, 'fineProbeFeedMmPerMin');
  const anglesDeg: readonly [number, number, number] = req.threePointAnglesDeg ?? [0, 120, 240];
  if (req.cycle === 'three-point-bore') {
    const rC = 0.5 * (polarity === 'internal' ? req.featureSizeMm - req.stylusOrEdgeFinderDiameterMm : req.featureSizeMm + req.stylusOrEdgeFinderDiameterMm);
    const pts = anglesDeg.map((a): Vec2 => [req.targetOriginMm[0] + rC * Math.cos((a * Math.PI) / 180), req.targetOriginMm[1] + rC * Math.sin((a * Math.PI) / 180)]);
    solveThreePointCircleCenter(pts[0]!, pts[1]!, pts[2]!, req.stylusOrEdgeFinderDiameterMm, polarity);
  }
  const units = req.outputUnits ?? 'mm';
  return {
    units, scale: units === 'in' ? 1 / MM_PER_INCH : 1, wcsIndex, polarity, probeTool, programNumber,
    fastFeedMm, fineFeedMm, maxFeedMm, anglesDeg, signX: req.approachSignX ?? 1, signY: req.approachSignY ?? 1,
  };
}

function mkOutput(
  req: WorkholdingProbeRequest, displayName: string, fileExtension: '.nc' | '.ngc' | '.md', filename: string,
  lines: readonly string[], sourceTag: CamSourceTag, or08OwnerNote: string, warnings: readonly string[],
  bridgeportSteps?: readonly BridgeportEdgeFinderStep[],
): WorkholdingProbeOutput {
  const code = `${lines.join('\n')}\n`;
  return {
    schemaVersion: '1.0.0', dialect: req.dialect, cycle: req.cycle, wcsOffset: req.wcsOffset,
    displayName, fileExtension, filename, code, lineCount: lines.length, bytes: utf8ByteLength(code),
    sourceTag, or08OwnerNote, backPlot: verifyProbeRoutineBackPlot(code, req),
    ...(bridgeportSteps !== undefined ? { bridgeportSteps } : {}), warnings,
  };
}

/** Emit a deterministic Haas NGC Renishaw Inspection Plus (`G65 P9832..P9833`) probe routine (`Trap W1`, `Trap W4`). */
export function emitHaasRenishawProbeRoutine(req: WorkholdingProbeRequest): WorkholdingProbeOutput {
  const haasReq: WorkholdingProbeRequest = { ...req, dialect: 'haas-renishaw' };
  const v = validateProbeRequest(haasReq);
  const u = (mm: number): string => fmt(mm * v.scale, v.units === 'in' ? 5 : 4);
  const fStr = fmt(v.fastFeedMm * v.scale, 1);
  const [tx, ty, tz] = haasReq.targetOriginMm;
  const probeZ = tz + haasReq.probeDepthZMm, standoff = Math.max(5.0, haasReq.stylusOrEdgeFinderDiameterMm);
  const lines: string[] = [
    '%', `O${String(v.programNumber).padStart(5, '0')}`,
    `(SJ CAD HAAS NGC RENISHAW WIPS - ${haasReq.cycle.toUpperCase()} - ${haasReq.wcsOffset} S${String(v.wcsIndex)})`,
    '(OR-08 REFERENCE-DEFAULT: CONTROLLER APPLIES CALIBRATED EFFECTIVE STYLUS RADIUS)',
    `G90 G94 G17 G40 G49 G80 ${v.units === 'in' ? 'G20' : 'G21'}`, 'M05', `T${String(v.probeTool)} M06`,
    `G00 ${haasReq.wcsOffset} X${u(tx)} Y${u(ty)}`, `G43 H${String(v.probeTool)} Z${u(haasReq.clearanceZMm)}`, 'G65 P9832',
  ];
  if (haasReq.cycle === 'single-surface-z') {
    lines.push(`G65 P9810 Z${u(Math.min(haasReq.clearanceZMm, tz + standoff))} F${fStr}`, `G65 P9811 Z${u(tz)} S${String(v.wcsIndex)}.`);
  } else if (haasReq.cycle === 'corner-xy-pickup') {
    const off = Math.min(10, 0.25 * haasReq.featureSizeMm);
    lines.push(
      `G65 P9810 X${u(tx - v.signX * standoff)} Y${u(ty + v.signY * off)} F${fStr}`, `G65 P9810 Z${u(probeZ)} F${fStr}`,
      `G65 P9811 X${u(tx)} S${String(v.wcsIndex)}.`, `G65 P9810 Z${u(haasReq.clearanceZMm)} F${fStr}`,
      `G65 P9810 X${u(tx + v.signX * off)} Y${u(ty - v.signY * standoff)} F${fStr}`, `G65 P9810 Z${u(probeZ)} F${fStr}`,
      `G65 P9811 Y${u(ty)} S${String(v.wcsIndex)}.`, `G65 P9810 Z${u(haasReq.clearanceZMm)} F${fStr}`,
      `G65 P9810 X${u(tx + v.signX * 5)} Y${u(ty + v.signY * 5)} F${fStr}`, `G65 P9811 Z${u(tz)} S${String(v.wcsIndex)}.`,
    );
  } else {
    const zArg = v.polarity === 'internal' ? '' : ` Z${u(probeZ)}`;
    lines.push(v.polarity === 'internal' ? `G65 P9810 Z${u(probeZ)} F${fStr}` : `G65 P9810 X${u(tx)} Y${u(ty)} F${fStr}`);
    if (haasReq.cycle === 'web-pocket-center') {
      lines.push(`G65 P9812 X${u(haasReq.featureSizeMm)}${zArg} S${String(v.wcsIndex)}.`, `G65 P9812 Y${u(haasReq.featureSizeMm)}${zArg} S${String(v.wcsIndex)}.`);
    } else if (haasReq.cycle === 'bore-boss-center') {
      lines.push(`G65 P9814 D${u(haasReq.featureSizeMm)}${zArg} S${String(v.wcsIndex)}.`);
    } else {
      const [a1, a2, a3] = v.anglesDeg;
      lines.push(`G65 P9823 D${u(haasReq.featureSizeMm)}${zArg} A${fmt(a1, 2)} B${fmt(a2, 2)} C${fmt(a3, 2)} S${String(v.wcsIndex)}.`);
    }
  }
  lines.push(`G65 P9810 Z${u(haasReq.clearanceZMm)} F${fStr}`, 'G65 P9833', 'G53 G00 Z0.', 'M30', '%');
  return mkOutput(haasReq, 'Haas NGC Renishaw WIPS', '.nc', `haas-probe-${haasReq.cycle}-${haasReq.wcsOffset.toLowerCase()}.nc`, lines, 'reference-default',
    'OR-08 reference-default: Haas NGC Renishaw Inspection Plus applies calibrated stylus radius internally; verify calibration.', []);
}

/** Emit a deterministic PathPilot / LinuxCNC two-stage `G38.2` + `G10 L20 P1..P6` routine (`Trap W1`, `Trap W4`). */
export function emitLinuxCncG38ProbeRoutine(req: WorkholdingProbeRequest): WorkholdingProbeOutput {
  const lcReq: WorkholdingProbeRequest = { ...req, dialect: 'linuxcnc-g38' };
  const v = validateProbeRequest(lcReq);
  const u = (mm: number): string => fmt(mm * v.scale, v.units === 'in' ? 5 : 4);
  const fFast = fmt(v.fastFeedMm * v.scale, 1), fFine = fmt(v.fineFeedMm * v.scale, 1);
  const [tx, ty, tz] = lcReq.targetOriginMm;
  const rTipMm = 0.5 * lcReq.stylusOrEdgeFinderDiameterMm, probeZ = tz + lcReq.probeDepthZMm;
  const backoffMm = Math.min(2.0, 0.5 * rTipMm), standoffMm = Math.max(5.0, lcReq.stylusOrEdgeFinderDiameterMm);
  const blk = (...words: readonly string[]): string => words.join(' ');
  const lines: string[] = [
    `(SJ CAD PATHPILOT / LINUXCNC G38.2 PROBE - ${lcReq.cycle.toUpperCase()} - ${lcReq.wcsOffset} P${String(v.wcsIndex)})`,
    `(OR-08 REFERENCE-DEFAULT: STYLUS D=${fmt(lcReq.stylusOrEdgeFinderDiameterMm, 4)} MM, R_TIP=${fmt(rTipMm, 4)} MM)`,
    `G90 G94 G17 G40 G49 G80 ${v.units === 'in' ? 'G20' : 'G21'}`, 'M5', `T${String(v.probeTool)} M6 G43 H${String(v.probeTool)}`,
    blk('G00', `Z${u(lcReq.clearanceZMm)}`), blk('G00', `X${u(tx)}`, `Y${u(ty)}`), `#<r_tip> = ${u(rTipMm)}`,
  ];
  const twoStage = (axis: 'X' | 'Y' | 'Z', targetMm: number, backDeltaMm: number): void => {
    lines.push(blk('G38.2', `${axis}${u(targetMm)}`, `F${fFast}`), blk('G91', 'G01', `${axis}${u(backDeltaMm)}`, `F${fFast}`), blk('G90', 'G38.2', `${axis}${u(targetMm)}`, `F${fFine}`));
  };
  const twoPtAxis = (axis: 'X' | 'Y', nomMm: number, travel: number, reg: '#5061' | '#5062', wSign: '+' | '-', pfx: string): void => {
    twoStage(axis, nomMm + travel, -backoffMm);
    lines.push(`#<${pfx}_pos> = ${reg}`, blk('G01', `${axis}${u(nomMm)}`, `F${fFast}`));
    twoStage(axis, nomMm - travel, backoffMm);
    lines.push(
      `#<${pfx}_neg> = ${reg}`, `#<${pfx}_mid> = [[#<${pfx}_pos> + #<${pfx}_neg>] / 2.0]`,
      `#<w_${pfx}> = [ABS[#<${pfx}_pos> - #<${pfx}_neg>] ${wSign} [2.0 * #<r_tip>]]`,
      blk('G01', `${axis}#<${pfx}_mid>`, `F${fFast}`), `G10 L20 P${String(v.wcsIndex)} ${axis}${u(nomMm)}`,
    );
  };

  const extTwoPtAxis = (axis: 'X' | 'Y', nomMm: number, otherMm: number, outer: number, reg: '#5061' | '#5062', pfx: 'x' | 'y'): void => {
    const xy = (a: string, b: string): readonly string[] => (axis === 'X' ? [`X${a}`, `Y${b}`] : [`X${b}`, `Y${a}`]);
    lines.push(blk('G00', ...xy(u(nomMm + outer), u(otherMm))), blk('G01', `Z${u(probeZ)}`, `F${fFast}`));
    twoStage(axis, nomMm, backoffMm);
    lines.push(
      `#<${pfx}_pos> = ${reg}`, blk('G91', 'G01', `${axis}${u(backoffMm)}`, `F${fFast}`),
      blk('G90', 'G01', `Z${u(lcReq.clearanceZMm)}`, `F${fFast}`),
      blk('G00', ...xy(u(nomMm - outer), u(otherMm))), blk('G01', `Z${u(probeZ)}`, `F${fFast}`),
    );
    twoStage(axis, nomMm, -backoffMm);
    lines.push(
      `#<${pfx}_neg> = ${reg}`, `#<${pfx}_mid> = [[#<${pfx}_pos> + #<${pfx}_neg>] / 2.0]`,
      `#<w_${pfx}> = [ABS[#<${pfx}_pos> - #<${pfx}_neg>] - [2.0 * #<r_tip>]]`,
      blk('G91', 'G01', `${axis}${u(-backoffMm)}`, `F${fFast}`), blk('G90', 'G01', `Z${u(lcReq.clearanceZMm)}`, `F${fFast}`),
      blk('G00', ...xy(`#<${pfx}_mid>`, u(otherMm))), `G10 L20 P${String(v.wcsIndex)} ${axis}${u(nomMm)}`,
    );
  };

  if (lcReq.cycle === 'single-surface-z') {
    lines.push(blk('G01', `Z${u(Math.min(lcReq.clearanceZMm, tz + standoffMm))}`, `F${fFast}`));
    twoStage('Z', tz - standoffMm, backoffMm);
    lines.push(`G10 L20 P${String(v.wcsIndex)} Z${u(tz)}`, blk('G01', `Z${u(lcReq.clearanceZMm)}`, `F${fFast}`));
  } else if (lcReq.cycle === 'corner-xy-pickup') {
    const compX = computeStylusCompensatedCoordMm(tx, v.signX, lcReq.stylusOrEdgeFinderDiameterMm);
    const compY = computeStylusCompensatedCoordMm(ty, v.signY, lcReq.stylusOrEdgeFinderDiameterMm);
    lines.push(blk('G00', `X${u(tx - v.signX * (standoffMm + rTipMm))}`, `Y${u(ty + v.signY * 5)}`), blk('G01', `Z${u(probeZ)}`, `F${fFast}`));
    twoStage('X', tx + v.signX * standoffMm, -v.signX * backoffMm);
    lines.push(`G10 L20 P${String(v.wcsIndex)} X${u(compX)}`, blk('G01', `Z${u(lcReq.clearanceZMm)}`, `F${fFast}`));
    lines.push(blk('G00', `X${u(tx + v.signX * 5)}`, `Y${u(ty - v.signY * (standoffMm + rTipMm))}`), blk('G01', `Z${u(probeZ)}`, `F${fFast}`));
    twoStage('Y', ty + v.signY * standoffMm, -v.signY * backoffMm);
    lines.push(`G10 L20 P${String(v.wcsIndex)} Y${u(compY)}`, blk('G01', `Z${u(lcReq.clearanceZMm)}`, `F${fFast}`));
  } else if (lcReq.cycle === 'web-pocket-center' || lcReq.cycle === 'bore-boss-center') {
    const halfF = 0.5 * lcReq.featureSizeMm, travel = halfF + standoffMm;
    if (v.polarity === 'internal') {
      lines.push(blk('G01', `Z${u(probeZ)}`, `F${fFast}`));
      twoPtAxis('X', tx, travel, '#5061', '+', 'x');
      if (lcReq.cycle === 'bore-boss-center') twoPtAxis('Y', ty, travel, '#5062', '+', 'y');
      lines.push(blk('G01', `Z${u(lcReq.clearanceZMm)}`, `F${fFast}`));
    } else {
      const outer = halfF + standoffMm + rTipMm;
      extTwoPtAxis('X', tx, ty, outer, '#5061', 'x');
      if (lcReq.cycle === 'bore-boss-center') extTwoPtAxis('Y', ty, tx, outer, '#5062', 'y');
    }
  } else {
    const isExt = v.polarity === 'external', rProbe = 0.5 * lcReq.featureSizeMm + standoffMm + (isExt ? rTipMm : 0);
    if (!isExt) lines.push(blk('G01', `Z${u(probeZ)}`, `F${fFast}`));
    for (let i = 0; i < 3; i += 1) {
      const rad = (v.anglesDeg[i]! * Math.PI) / 180, dx = Math.cos(rad), dy = Math.sin(rad);
      const px = tx + rProbe * dx, py = ty + rProbe * dy;
      if (isExt) {
        lines.push(
          blk('G00', `X${u(px)}`, `Y${u(py)}`), blk('G01', `Z${u(probeZ)}`, `F${fFast}`),
          blk('G38.2', `X${u(tx)}`, `Y${u(ty)}`, `F${fFast}`),
          blk('G91', 'G01', `X${u(backoffMm * dx)}`, `Y${u(backoffMm * dy)}`, `F${fFast}`),
          blk('G90', 'G38.2', `X${u(tx)}`, `Y${u(ty)}`, `F${fFine}`), `#<x${String(i + 1)}> = #5061`, `#<y${String(i + 1)}> = #5062`,
          blk('G91', 'G01', `X${u(backoffMm * dx)}`, `Y${u(backoffMm * dy)}`, `F${fFast}`), blk('G90', 'G01', `Z${u(lcReq.clearanceZMm)}`, `F${fFast}`),
        );
      } else {
        lines.push(
          blk('G01', `X${u(tx)}`, `Y${u(ty)}`, `F${fFast}`), blk('G38.2', `X${u(px)}`, `Y${u(py)}`, `F${fFast}`),
          blk('G91', 'G01', `X${u(-backoffMm * dx)}`, `Y${u(-backoffMm * dy)}`, `F${fFast}`), blk('G90', 'G38.2', `X${u(px)}`, `Y${u(py)}`, `F${fFine}`),
          `#<x${String(i + 1)}> = #5061`, `#<y${String(i + 1)}> = #5062`,
        );
      }
    }
    lines.push(
      '#<det> = [2.0 * [#<x1> * [#<y2> - #<y3>] + #<x2> * [#<y3> - #<y1>] + #<x3> * [#<y1> - #<y2>]]]',
      '#<s1> = [#<x1> * #<x1> + #<y1> * #<y1>]', '#<s2> = [#<x2> * #<x2> + #<y2> * #<y2>]', '#<s3> = [#<x3> * #<x3> + #<y3> * #<y3>]',
      '#<xc> = [[#<s1> * [#<y2> - #<y3>] + #<s2> * [#<y3> - #<y1>] + #<s3> * [#<y1> - #<y2>]] / #<det>]',
      '#<yc> = [[#<s1> * [#<x3> - #<x2>] + #<s2> * [#<x1> - #<x3>] + #<s3> * [#<x2> - #<x1>]] / #<det>]',
      '#<rc> = [SQRT[[#<x1> - #<xc>] * [#<x1> - #<xc>] + [#<y1> - #<yc>] * [#<y1> - #<yc>]]]',
      `#<d_comp> = [2.0 * [#<rc> ${isExt ? '-' : '+'} #<r_tip>]]`,
      ...(isExt
        ? [blk('G00', 'X#<xc>', 'Y#<yc>'), `G10 L20 P${String(v.wcsIndex)} X${u(tx)} Y${u(ty)}`]
        : [blk('G01', 'X#<xc>', 'Y#<yc>', `F${fFast}`), `G10 L20 P${String(v.wcsIndex)} X${u(tx)} Y${u(ty)}`, blk('G01', `Z${u(lcReq.clearanceZMm)}`, `F${fFast}`)]),
    );
  }
  lines.push('G53 G00 Z0.0000', 'M30');
  return mkOutput(lcReq, 'PathPilot / LinuxCNC G38.2', '.ngc', `linuxcnc-probe-${lcReq.cycle}-${lcReq.wcsOffset.toLowerCase()}.ngc`, lines, 'reference-default',
    'OR-08 reference-default: PathPilot / LinuxCNC G38.2 touch-off with explicit ±R_tip compensation and G10 L20 P1..P6.', []);
}

/** Emit a deterministic Bridgeport Series I edge-finder & flip-datum DRO Markdown card (`Trap W5`, `OR-04`: 0 G/M tokens). */
export function emitBridgeportEdgeFinderDroSheet(req: WorkholdingProbeRequest): WorkholdingProbeOutput {
  const bpReq: WorkholdingProbeRequest = { ...req, dialect: 'bridgeport-edge-finder-dro' };
  const v = validateProbeRequest(bpReq);
  const rpm = bpReq.edgeFinderRpm ?? 1000;
  if (!Number.isFinite(rpm) || rpm <= 0 || rpm > 1500) fail('INVALID_STEP_PARAMETER', `Wiggler speed (${String(rpm)} RPM) must be in (0, 1500] RPM.`, 'edgeFinderRpm');
  const warnings: string[] = [];
  if (rpm < 800 || rpm > 1200) warnings.push(`Spindle speed ${String(rpm)} RPM is outside optimal 800–1,200 RPM wiggler band.`);
  const dEfMm = bpReq.stylusOrEdgeFinderDiameterMm, rTipMm = 0.5 * dEfMm, rTipIn = rTipMm / MM_PER_INCH;
  const [tx, ty, tz] = bpReq.targetOriginMm;
  const checkTravel = (axis: 'X' | 'Y' | 'Z', span: number, lim: number): void => {
    if (Math.abs(span) > lim) warnings.push(`Target ${axis} (${Math.abs(span).toFixed(1)} mm) exceeds Bridgeport ${axis}-travel (${String(lim)} mm).`);
  };
  checkTravel('X', tx, BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm);
  checkTravel('Y', ty, BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm);
  checkTravel('Z', tz, BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm);
  if (bpReq.featureSizeMm > BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm) warnings.push(`Feature size (${bpReq.featureSizeMm.toFixed(1)} mm) exceeds Bridgeport X-travel.`);

  const mkAxisStep = (stepNumber: number, axis: 'X' | 'Y', nom: number, sign: 1 | -1): BridgeportEdgeFinderStep => {
    const presetMm = computeStylusCompensatedCoordMm(nom, sign, dEfMm);
    const dir = sign === 1 ? (`+${axis}` as const) : (`-${axis}` as const), sgn = sign === 1 ? '+' : '-';
    return {
      stepNumber, axis, approachDirection: dir, nominalDatumMm: nom, halfTipOffsetMm: nz(sign * rTipMm),
      droPresetValueMm: presetMm, droPresetValueIn: nz(presetMm / MM_PER_INCH),
      instruction: `Approach ${axis} edge from ${sign === 1 ? `-${axis}` : `+${axis}`} (traveling ${dir}) at ${String(Math.round(rpm))} RPM until wiggler kicks over (DRO ${axis} = ${fmt(presetMm, 4)} mm / ${fmt(presetMm / MM_PER_INCH, 5)} in), lift quill Z clear (+${fmt(bpReq.clearanceZMm - tz, 2)} mm), traverse ${sgn}${fmt(rTipMm, 4)} mm (${sgn}${fmt(rTipIn, 5)} in) in ${dir}, and zero DRO ${axis} = ${fmt(nom, 4)} mm.`,
    };
  };
  const steps: BridgeportEdgeFinderStep[] = [
    mkAxisStep(1, 'X', tx, v.signX), mkAxisStep(2, 'Y', ty, v.signY),
    {
      stepNumber: 3, axis: 'Z', approachDirection: '-Z', nominalDatumMm: tz, halfTipOffsetMm: 0,
      droPresetValueMm: tz, droPresetValueIn: nz(tz / MM_PER_INCH),
      instruction: `Stop spindle, install reference cutter/zero-setter in R8 collet, touch top face traveling -Z, set DRO Z = ${fmt(tz, 4)} mm (${fmt(tz / MM_PER_INCH, 5)} in), and retract quill to Z = ${fmt(bpReq.clearanceZMm, 4)} mm.`,
    },
  ];
  const lines: string[] = [
    '# Bridgeport Series I Manual Edge-Finder Pickup & DRO Datum Card', '',
    `- **Machine:** Bridgeport Series I Knee Mill (2/3-Axis DRO, Travel ${String(BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm)} × ${String(BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm)} × ${String(BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm)} mm)`,
    `- **Work Datum Slot:** Setup Datum #${String(v.wcsIndex)} | **Pickup Cycle:** ${bpReq.cycle}`,
    `- **Edge Finder Tip Diameter:** ${fmt(dEfMm, 4)} mm (${fmt(dEfMm / MM_PER_INCH, 5)} in) -> **Half-Tip Shift:** ±${fmt(rTipMm, 4)} mm (±${fmt(rTipIn, 5)} in)`,
    `- **Mechanical Wiggler Speed:** ${String(Math.round(rpm))} RPM (recommended 800–1,200 RPM; hard ceiling 1,500 RPM)`,
    `- **Safe Quill Clearance Plane:** Z = ${fmt(bpReq.clearanceZMm, 4)} mm (${fmt(bpReq.clearanceZMm / MM_PER_INCH, 5)} in)`,
    '- **Acme Leadscrew Backlash Rule:** Finish every handwheel approach traveling +X and +Y (overshoot >= 2.0 mm / 0.080 in if reversing).', '',
    '| Step | Axis | Travel | Kick-Over DRO (mm) | Kick-Over DRO (in) | Half-Tip Shift (mm) | Half-Tip Shift (in) | Target Datum (mm) |',
    '| :---: | :---: | :---: | ---: | ---: | ---: | ---: | ---: |',
    ...steps.map((s) => `| ${String(s.stepNumber)} | ${s.axis} | ${s.approachDirection} | ${fmt(s.droPresetValueMm, 4)} | ${fmt(s.droPresetValueIn, 5)} | ${fmt(s.halfTipOffsetMm, 4)} | ${fmt(s.halfTipOffsetMm / MM_PER_INCH, 5)} | ${fmt(s.nominalDatumMm, 4)} |`),
    '', '### Bench Instructions', ...steps.map((s) => `${String(s.stepNumber)}. ${s.instruction}`),
  ];
  if (bpReq.workholdingPlan !== undefined && bpReq.workholdingPlan.setups.length >= 2) {
    const op10 = bpReq.workholdingPlan.setups[0]!, op20 = bpReq.workholdingPlan.setups[1]!, b10 = op10.transformedStockBoundsMm;
    const features = bpReq.transferFeaturesMm !== undefined && bpReq.transferFeaturesMm.length > 0 ? bpReq.transferFeaturesMm : [
      { id: 'DATUM-ORIGIN', label: 'Primary Datum Origin', pointOp10Mm: bpReq.targetOriginMm },
      { id: 'STOCK-CENTER', label: 'Stock Centerline', pointOp10Mm: [0.5 * (b10.min[0] + b10.max[0]), 0.5 * (b10.min[1] + b10.max[1]), b10.max[2]] as Vec3 },
    ];
    lines.push('', `## Op10 to Op20 Flip-Datum Coordinate Transfer (${op20.label})`, '',
      '| Feature | Op10 X/Y/Z (mm) | Op20 X (mm) | Op20 Y (mm) | Op20 Z (mm) | Op20 X (in) | Op20 Y (in) |',
      '| :--- | :--- | ---: | ---: | ---: | ---: | ---: |');
    for (const f of features) {
      const p2 = applySe3Point(op20.op10ToSetupTransform, f.pointOp10Mm);
      lines.push(`| ${f.id} (${f.label}) | ${fmt(f.pointOp10Mm[0], 3)}, ${fmt(f.pointOp10Mm[1], 3)}, ${fmt(f.pointOp10Mm[2], 3)} | ${fmt(p2[0], 4)} | ${fmt(p2[1], 4)} | ${fmt(p2[2], 4)} | ${fmt(p2[0] / MM_PER_INCH, 5)} | ${fmt(p2[1] / MM_PER_INCH, 5)} |`);
    }
  }
  lines.push('', '### Final Bench Verification', '- Confirm DRO zero against datum edge, retract quill to safe clearance plane, and lock knee.');
  return mkOutput(bpReq, 'Bridgeport Series I Manual Edge-Finder DRO', '.md', `bridgeport-dro-pickup-${bpReq.cycle}-slot${String(v.wcsIndex)}.md`, lines, 'owner-calibrated',
    'OR-04 manual Bridgeport Series I DRO card (owner-calibrated travel 762×305×406 mm); zero CNC motion codes emitted.', warnings, steps);
}

const stripCncComments = (line: string): string => line.replace(/\([^)]*\)/g, ' ').replace(/;.*$/, '').trim().toUpperCase();
const parseWord = (line: string, letter: string): number | undefined => {
  const m = new RegExp(`\\b${letter}([+-]?\\d+(?:\\.\\d*)?)\\b`).exec(line);
  return m === null ? undefined : Number(m[1]);
};

function verifyBridgeportDroBackPlot(
  code: string, req: WorkholdingProbeRequest, expectedWcsIndex: number,
): WorkholdingProbeBackPlotReport {
  const failures: string[] = [];
  const forbidden = findForbiddenCncCodeTokens(code);
  const rTipMm = 0.5 * req.stylusOrEdgeFinderDiameterMm, rTipIn = rTipMm / MM_PER_INCH;
  const rpmMatch = /\b(\d+)\s*RPM\b/i.exec(code);
  const rpm = rpmMatch === null ? NaN : Number(rpmMatch[1]);
  const hasValidRpm = Number.isFinite(rpm) && rpm > 0 && rpm <= 1500;
  const hasBacklash = /backlash/i.test(code), hasLiftClear = /lift quill z clear/i.test(code);
  const hasShiftMm = code.includes(fmt(rTipMm, 4)), hasShiftIn = code.includes(fmt(rTipIn, 5));
  const hasSlot = code.includes(`Setup Datum #${String(expectedWcsIndex)}`);
  const hasRetractEnd = /retract quill/i.test(code) && /Final Bench Verification/i.test(code);
  if (forbidden.length > 0) failures.push(`OR-04 violation: forbidden CNC tokens (${forbidden.join(', ')}).`);
  if (!hasValidRpm || !hasBacklash) failures.push('Missing valid wiggler RPM (<= 1500) or backlash guidance.');
  if (!hasShiftMm || !hasShiftIn) failures.push('Half-tip shift (mm/in) missing or mismatched.');
  if (!hasLiftClear) failures.push('Missing mandatory Z-lift clear before half-tip traverse.');
  if (!hasSlot) failures.push(`Missing Setup Datum #${String(expectedWcsIndex)}.`);
  if (!hasRetractEnd) failures.push('Missing safe quill retract and final verification.');
  const safety = {
    hasSafeStartupAndUnitLock: hasValidRpm && hasBacklash,
    hasSpindleStoppedForProbe: forbidden.length === 0 && hasValidRpm,
    hasBalancedProbeOnOff: hasLiftClear, hasProtectedPositioning: hasLiftClear,
    hasValidWcsTarget: hasSlot && forbidden.length === 0,
    hasValidStylusCompensation: hasShiftMm && hasShiftIn,
    hasSafeRetractAndEnd: hasRetractEnd && forbidden.length === 0,
  };
  return {
    dialect: req.dialect, passed: Object.values(safety).every(Boolean) && failures.length === 0,
    wcsOffset: req.wcsOffset, expectedWcsIndex, parsedProbeCallCount: 3,
    maxCompensationErrorMm: hasShiftMm && hasShiftIn ? 0 : rTipMm,
    forbiddenCncTokenCount: forbidden.length, safety, failures,
  };
}

function hasUnprotectedRapidBelowClearance(
  cleanLines: readonly string[], resetRe: RegExp, clearanceZMm: number, toMm: number, failures: string[],
): boolean {
  let modalRapid = false, bad = false;
  for (const l of cleanLines) {
    if (/\bG0?0\b/.test(l)) modalRapid = true;
    else if (resetRe.test(l)) modalRapid = false;
    if (modalRapid && !/\bG53\b/.test(l)) {
      const zVal = parseWord(l, 'Z');
      if (zVal !== undefined && zVal * toMm < clearanceZMm - 1e-4) {
        bad = true;
        failures.push(`Unprotected G00 rapid to Z=${zVal.toFixed(4)} below clearance Z.`);
      }
    }
  }
  return bad;
}

function checkExternalBossClearance(
  cleanLines: readonly string[], req: WorkholdingProbeRequest, toMm: number, zTol: number, failures: string[],
): boolean {
  const [tx, ty, tz] = req.targetOriginMm;
  const rSafe = 0.5 * req.featureSizeMm + 0.5 * req.stylusOrEdgeFinderDiameterMm - 1e-3;
  let isAbs = true, curX = tx, curY = ty, curZ = req.clearanceZMm, bad = false;
  for (const l of cleanLines) {
    if (/\bG90\b/.test(l)) isAbs = true;
    if (/\bG91\b/.test(l)) isAbs = false;
    if (/^#</.test(l) || /\bG10\b|\bG53\b/.test(l)) continue;
    const xN = parseWord(l, 'X'), yN = parseWord(l, 'Y'), zN = parseWord(l, 'Z');
    const vX = /\bX#</.test(l), vY = /\bY#</.test(l), isProbe = /\bG38\.2\b/.test(l);
    const hasLat = xN !== undefined || yN !== undefined || vX || vY;
    const nX = xN !== undefined ? (isAbs ? xN * toMm : curX + xN * toMm) : (vX ? tx : curX);
    const nY = yN !== undefined ? (isAbs ? yN * toMm : curY + yN * toMm) : (vY ? ty : curY);
    const nZ = zN !== undefined ? (isAbs ? zN * toMm : curZ + zN * toMm) : curZ;
    if (hasLat && !isProbe && (curZ < req.clearanceZMm - zTol || nZ < req.clearanceZMm - zTol)) {
      const outBack = !isAbs && !/\bG0?0\b/.test(l) && !vX && !vY && (curX - tx) * ((xN ?? 0) * toMm) + (curY - ty) * ((yN ?? 0) * toMm) > 0;
      if (!outBack) { bad = true; failures.push('External cycle lateral move below clearance Z.'); }
    }
    if (zN !== undefined && nZ < tz - zTol) {
      const inEnv = req.cycle === 'web-pocket-center' ? Math.abs(nX - tx) < rSafe && Math.abs(nY - ty) < rSafe : Math.hypot(nX - tx, nY - ty) < rSafe;
      if (inEnv) { bad = true; failures.push('External cycle Z plunge inside boss/web envelope.'); }
    }
    if (!isProbe) { curX = nX; curY = nY; }
    curZ = nZ;
  }
  return bad;
}

/** Independent 7/7 safety interlock back-plot verifier across all 3 dialects (`Trap W1`, `Trap W4`, `Trap W5`). */
export function verifyProbeRoutineBackPlot(code: string, req: WorkholdingProbeRequest): WorkholdingProbeBackPlotReport {
  const expectedWcsIndex = wcsOffsetToRegisterIndex(req.wcsOffset);
  if (req.dialect === 'bridgeport-edge-finder-dro') return verifyBridgeportDroBackPlot(code, req, expectedWcsIndex);

  const failures: string[] = [];
  const units = req.outputUnits ?? 'mm', toMm = units === 'in' ? MM_PER_INCH : 1;
  const expectedUnit = units === 'in' ? 'G20' : 'G21', forbiddenUnit = units === 'in' ? 'G21' : 'G20';
  const maxFeedMm = req.maxProbeFeedMmPerMin ?? (req.dialect === 'haas-renishaw' ? 2000 : 500);
  const cleanLines = code.split('\n').map(stripCncComments).filter((l) => l.length > 0);
  const joined = cleanLines.join('\n');
  const hasStartupModals =
    /\bG90\b/.test(joined) && /\bG94\b/.test(joined) && /\bG17\b/.test(joined) &&
    /\bG40\b/.test(joined) && /\bG49\b/.test(joined) && /\bG80\b/.test(joined) &&
    new RegExp(`\\b${expectedUnit}\\b`).test(joined) && !new RegExp(`\\b${forbiddenUnit}\\b`).test(joined);
  if (!hasStartupModals) failures.push(`Missing safe startup modal header or ${expectedUnit} unit lock.`);
  const hasForbiddenSpindle = /\bM0?[34]\b/.test(joined);
  const firstM05Idx = cleanLines.findIndex((l) => /\bM0?5\b/.test(l));
  if (hasForbiddenSpindle) failures.push('Spindle-ON (M03/M04) is strictly forbidden during probing.');

  let parsedProbeCallCount = 0, maxCompErrMm = 0, hasSpindleStoppedForProbe = false;
  let hasBalancedProbeOnOff = false, hasProtectedPositioning = true, hasValidWcsTarget = false;
  let hasValidStylusCompensation = true, hasSafeRetractAndEnd = false;

  if (req.dialect === 'haas-renishaw') {
    if (hasUnprotectedRapidBelowClearance(cleanLines, /\bG0?1\b|\bG65\b/, req.clearanceZMm, toMm, failures)) hasProtectedPositioning = false;
    let p9832 = 0, p9833 = 0, p9810 = 0, first9832 = -1, last9833 = -1, wcsCalls = 0, probeActive = false, wcsAllValid = true;
    const [tx, ty, tz] = req.targetOriginMm;
    for (let i = 0; i < cleanLines.length; i += 1) {
      const l = cleanLines[i]!;
      if (!/\bG65\b/.test(l)) continue;
      const pCode = parseWord(l, 'P');
      if (pCode === 9832) { p9832 += 1; if (first9832 < 0) first9832 = i; probeActive = true; }
      else if (pCode === 9833) { p9833 += 1; last9833 = i; probeActive = false; }
      else if (pCode === 9810) {
        p9810 += 1;
        if (!probeActive) failures.push('G65 P9810 called while probe is OFF.');
        const fVal = parseWord(l, 'F');
        if (fVal === undefined || fVal <= 0 || fVal * toMm > maxFeedMm + 1e-3) { hasProtectedPositioning = false; failures.push('G65 P9810 missing bounded F.'); }
      } else if (pCode === 9811 || pCode === 9812 || pCode === 9814 || pCode === 9823) {
        parsedProbeCallCount += 1; wcsCalls += 1;
        if (!probeActive) failures.push(`G65 P${String(pCode)} called while probe is OFF.`);
        const sVal = parseWord(l, 'S');
        if (sVal !== expectedWcsIndex) { wcsAllValid = false; failures.push(`Expected S${String(expectedWcsIndex)}, got S${String(sVal)}.`); }
        const xV = parseWord(l, 'X'), yV = parseWord(l, 'Y'), zV = parseWord(l, 'Z'), dV = parseWord(l, 'D');
        if (pCode === 9811) {
          if (xV !== undefined) maxCompErrMm = Math.max(maxCompErrMm, Math.abs(xV * toMm - tx));
          if (yV !== undefined) maxCompErrMm = Math.max(maxCompErrMm, Math.abs(yV * toMm - ty));
          if (zV !== undefined) maxCompErrMm = Math.max(maxCompErrMm, Math.abs(zV * toMm - tz));
        } else if (pCode === 9812) {
          if (xV !== undefined) maxCompErrMm = Math.max(maxCompErrMm, Math.abs(xV * toMm - req.featureSizeMm));
          if (yV !== undefined) maxCompErrMm = Math.max(maxCompErrMm, Math.abs(yV * toMm - req.featureSizeMm));
        } else if (dV !== undefined) maxCompErrMm = Math.max(maxCompErrMm, Math.abs(dV * toMm - req.featureSizeMm));
      }
    }
    if (p9810 === 0) { hasProtectedPositioning = false; failures.push('Missing G65 P9810 protected move.'); }
    hasSpindleStoppedForProbe = !hasForbiddenSpindle && firstM05Idx >= 0 && first9832 > firstM05Idx;
    if (!hasSpindleStoppedForProbe) failures.push('M05 must precede G65 P9832.');
    hasBalancedProbeOnOff = p9832 >= 1 && p9832 === p9833 && !probeActive && parsedProbeCallCount >= 1;
    if (!hasBalancedProbeOnOff) failures.push('Unbalanced G65 P9832 / G65 P9833 pair.');
    hasValidWcsTarget = wcsCalls >= 1 && wcsAllValid;
    hasValidStylusCompensation = maxCompErrMm <= 2e-3;
    if (!hasValidStylusCompensation) failures.push(`Haas double-compensation/target error (${maxCompErrMm.toFixed(4)} mm).`);
    const homeIdx = cleanLines.findIndex((l, idx) => idx > last9833 && /\bG53\b/.test(l) && /\bZ0(?:\.0*)?\b/.test(l));
    const m30Idx = cleanLines.findIndex((l, idx) => idx > last9833 && /\bM30\b/.test(l));
    hasSafeRetractAndEnd = last9833 >= 0 && homeIdx > last9833 && m30Idx > homeIdx;
    if (!hasSafeRetractAndEnd) failures.push('Missing G53 G00 Z0. and M30 after G65 P9833.');
  } else {
    if (hasUnprotectedRapidBelowClearance(cleanLines, /\bG0?1\b|\bG38\.2\b/, req.clearanceZMm, toMm, failures)) hasProtectedPositioning = false;
    const isExtCycle = req.featurePolarity === 'external' && (req.cycle === 'three-point-bore' || req.cycle === 'bore-boss-center' || req.cycle === 'web-pocket-center');
    if (isExtCycle && checkExternalBossClearance(cleanLines, req, toMm, units === 'in' ? 2e-4 : 1e-6, failures)) hasProtectedPositioning = false;
    const firstG38Idx = cleanLines.findIndex((l) => /\bG38\.2\b/.test(l)), hasSilentG383 = /\bG38\.3\b/.test(joined);
    if (hasSilentG383) failures.push('Silent G38.3 is forbidden; use G38.2.');
    const toolIdx = cleanLines.findIndex((l) => /\bT\d+\b/.test(l) && /\bM0?6\b/.test(l) && /\bG43\b/.test(l) && /\bH\d+\b/.test(l));
    let g10Count = 0, g10AllValid = true, g10X = false, g10Y = false;
    const expX = computeStylusCompensatedCoordMm(req.targetOriginMm[0], req.approachSignX ?? 1, req.stylusOrEdgeFinderDiameterMm);
    const expY = computeStylusCompensatedCoordMm(req.targetOriginMm[1], req.approachSignY ?? 1, req.stylusOrEdgeFinderDiameterMm);
    for (const l of cleanLines) {
      if (/\bG38\.2\b/.test(l)) {
        parsedProbeCallCount += 1;
        const fVal = parseWord(l, 'F');
        if (fVal === undefined || fVal <= 0 || fVal * toMm > maxFeedMm + 1e-3) { hasProtectedPositioning = false; failures.push('G38.2 missing bounded F.'); }
      }
      if (/\bG10\b/.test(l) && /\bL20\b/.test(l)) {
        g10Count += 1;
        const pVal = parseWord(l, 'P');
        if (pVal !== expectedWcsIndex) { g10AllValid = false; failures.push(`G10 L20 expected P${String(expectedWcsIndex)}, got P${String(pVal)}.`); }
        if (/\bX/.test(l)) g10X = true;
        if (/\bY/.test(l)) g10Y = true;
        if (req.cycle === 'corner-xy-pickup') {
          const xV = parseWord(l, 'X'), yV = parseWord(l, 'Y');
          if (xV !== undefined) maxCompErrMm = Math.max(maxCompErrMm, Math.abs(xV * toMm - expX));
          if (yV !== undefined) maxCompErrMm = Math.max(maxCompErrMm, Math.abs(yV * toMm - expY));
        } else if (req.cycle === 'single-surface-z') {
          const zV = parseWord(l, 'Z');
          if (zV !== undefined) maxCompErrMm = Math.max(maxCompErrMm, Math.abs(zV * toMm - req.targetOriginMm[2]));
        }
      }
    }
    if (req.cycle === 'bore-boss-center' && (!g10X || !g10Y)) { g10AllValid = false; failures.push('bore-boss-center G10 L20 must set both X and Y.'); }
    const rTipMatch = /#<R_TIP>\s*=\s*([+-]?\d+(?:\.\d*)?)/.exec(joined);
    const parsedRTipMm = rTipMatch === null ? NaN : Number(rTipMatch[1]) * toMm;
    const expRTip = 0.5 * req.stylusOrEdgeFinderDiameterMm;
    maxCompErrMm = Number.isFinite(parsedRTipMm) ? Math.max(maxCompErrMm, Math.abs(parsedRTipMm - expRTip)) : Math.max(maxCompErrMm, expRTip);
    hasSpindleStoppedForProbe = !hasForbiddenSpindle && firstM05Idx >= 0 && firstG38Idx > firstM05Idx;
    if (!hasSpindleStoppedForProbe) failures.push('M5 must precede G38.2.');
    hasBalancedProbeOnOff = !hasSilentG383 && toolIdx >= 0 && firstG38Idx > toolIdx && parsedProbeCallCount >= 2;
    if (!hasBalancedProbeOnOff) failures.push('Missing T/M6/G43 H-offset before two-stage G38.2 or forbidden G38.3.');
    hasValidWcsTarget = g10Count >= 1 && g10AllValid;
    if (!hasValidWcsTarget) failures.push(`Missing valid G10 L20 P${String(expectedWcsIndex)}.`);
    hasValidStylusCompensation = Number.isFinite(parsedRTipMm) && maxCompErrMm <= 2e-3;
    if (!hasValidStylusCompensation) failures.push(`Stylus ±R_tip compensation mismatch (err=${maxCompErrMm.toFixed(4)} mm).`);
    const homeIdx = cleanLines.findIndex((l) => /\bG53\b/.test(l) && /\bZ0(?:\.0*)?\b/.test(l));
    const m30Idx = cleanLines.findIndex((l) => /\bM30\b/.test(l));
    hasSafeRetractAndEnd = homeIdx > firstG38Idx && m30Idx > homeIdx;
    if (!hasSafeRetractAndEnd) failures.push('Missing G53 G00 Z0 and M30 program end.');
  }

  const safety = {
    hasSafeStartupAndUnitLock: hasStartupModals, hasSpindleStoppedForProbe, hasBalancedProbeOnOff,
    hasProtectedPositioning, hasValidWcsTarget, hasValidStylusCompensation, hasSafeRetractAndEnd,
  };
  return {
    dialect: req.dialect, passed: Object.values(safety).every(Boolean) && failures.length === 0,
    wcsOffset: req.wcsOffset, expectedWcsIndex, parsedProbeCallCount,
    maxCompensationErrorMm: nz(maxCompErrMm), forbiddenCncTokenCount: 0, safety, failures,
  };
}

/** Unified validated dispatcher for all 3 probing / edge-finder pickup dialects (`EQ-CAM-013`). */
export function generateWorkholdingProbeRoutine(req: WorkholdingProbeRequest): WorkholdingProbeOutput {
  if (req.dialect === 'haas-renishaw') return emitHaasRenishawProbeRoutine(req);
  if (req.dialect === 'linuxcnc-g38') return emitLinuxCncG38ProbeRoutine(req);
  return emitBridgeportEdgeFinderDroSheet(req);
}
