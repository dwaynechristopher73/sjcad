/**
 * Compact Table-Driven CNC & HPGL Post-Processor Lowering Engine (`M7.3`, `OR-08`, `A4` §4.1).
 *
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm`/Track-A imports).
 * - Mandatory `4dp` (`0.0001 mm`/`in`, `0.0001°`) linear & rotary formatting via `normalizeZero`.
 * - Enforces all 7 Hamilton physical CNC shop-safety hazard gates (`A4` §4.1).
 * - Zero-duplication HPGL/PLT bridge delegating directly to `@sjcad/interchange` `exportToHpgl()`.
 */

import type { Vec2, Vec3 } from '@sjcad/kernel';
import {
  exportToHpgl,
  normalizeZero,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
  type Layer2D,
  type OperationLayer,
} from '@sjcad/interchange';
import {
  computeArcMoveGeometry,
  type CamMachineKinematicsConfig,
  type CamOperationResult,
  type CamProgram,
  type CamRotaryAnglesDeg,
  type ToolpathMove,
} from '../ir/cam-ir.js';
import { CamValidationError, type CamCoolantMode } from '../library/tool-library.js';
import {
  DIALECT_DESCRIPTORS,
  OR08_DEFAULT_OWNER_NOTE,
  OR08_REFERENCE_BANNER,
  type PostProcessOptions,
  type PostProcessOutput,
} from './dialects.js';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const MM_PER_INCH = 25.4;
const G93_MIN = 0.01;
const G93_MAX = 9999.999;

type Mat3 = readonly [number, number, number, number, number, number, number, number, number];
const ID_MAT3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Compute exact UTF-8 byte length without DOM/Node globals (strict headless `ES2023`). */
function utf8ByteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i += 1) {
    const c = str.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff) { bytes += 4; i += 1; }
    else bytes += 3;
  }
  return bytes;
}

/** Format a coordinate or angle to mandatory 4 decimal places without `-0.0000` (`R11` Probe 2B). */
export function format4dp(value: number): string {
  return normalizeZero(Math.round(value * 10_000) / 10_000).toFixed(4);
}
function formatSigned4dp(v: number): string {
  const s = format4dp(v);
  return s.startsWith('-') ? s : `+${s}`;
}
function formatFeed(v: number, decimals = 2): string {
  const sc = 10 ** decimals;
  return normalizeZero(Math.round(v * sc) / sc).toFixed(decimals);
}
function sanitizeComment(text: string, style: 'paren' | 'semicolon'): string {
  const c = text.replace(/[\r\n()]+/g, ' ').replace(/\s+/g, ' ').trim();
  return style === 'paren' ? `(${c})` : `; ${c}`;
}
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const rotX = (r: number): Mat3 => { const c = Math.cos(r), s = Math.sin(r); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const rotY = (r: number): Mat3 => { const c = Math.cos(r), s = Math.sin(r); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const rotZ = (r: number): Mat3 => { const c = Math.cos(r), s = Math.sin(r); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const mulM = (a: Mat3, b: Mat3): Mat3 => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
];
const mulMV = (m: Mat3, v: Vec3): Vec3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];
function norm3(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-12 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 1];
}

function decomposeEulerZYZDeg(x: Vec3, y: Vec3, z: Vec3): readonly [number, number, number] {
  const beta = Math.acos(clamp(z[2], -1, 1));
  const [alpha, gamma] =
    Math.sin(beta) > 1e-9
      ? [Math.atan2(z[1], z[0]), Math.atan2(y[2], -x[2])]
      : z[2] >= 0
        ? [Math.atan2(x[1], x[0]), 0]
        : [Math.atan2(-x[1], -x[0]), 0];
  return [normalizeZero(alpha * RAD2DEG), normalizeZero(beta * RAD2DEG), normalizeZero(gamma * RAD2DEG)];
}

function decomposeEulerXYZDeg(x: Vec3, y: Vec3, z: Vec3): readonly [number, number, number] {
  const ty = Math.asin(clamp(z[0], -1, 1));
  const [tx, tz] =
    Math.abs(Math.cos(ty)) > 1e-9
      ? [Math.atan2(-z[1], z[2]), Math.atan2(-y[0], x[0])]
      : [Math.atan2(y[2], y[1]), 0];
  return [normalizeZero(tx * RAD2DEG), normalizeZero(ty * RAD2DEG), normalizeZero(tz * RAD2DEG)];
}

function unwrapDeg(angleDeg: number, prevDeg?: number): number {
  if (prevDeg === undefined) return normalizeZero(angleDeg);
  let a = angleDeg;
  while (a - prevDeg > 180) a -= 360;
  while (a - prevDeg < -180) a += 360;
  return normalizeZero(a);
}

const inLimits = (v: number, lim?: readonly [number, number]): boolean =>
  lim === undefined || (v >= lim[0] - 1e-6 && v <= lim[1] + 1e-6);

function checkRotaryLimits(r: CamRotaryAnglesDeg, kin: CamMachineKinematicsConfig): void {
  const pAx = kin.primaryAxis ?? (kin.topology === '5-axis-ac-trunnion' || kin.topology === '5-axis-ab-head-head' || kin.topology === '4-axis-a' ? 'A' : kin.topology === '4-axis-c' ? 'C' : 'B');
  const sAx = kin.secondaryAxis ?? (kin.topology === '5-axis-ab-head-head' ? 'B' : kin.topology.startsWith('5-axis') ? 'C' : undefined);
  const get = (ax?: 'A' | 'B' | 'C'): number | undefined => (ax === 'A' ? r.aDeg : ax === 'B' ? r.bDeg : ax === 'C' ? r.cDeg : undefined);
  const pv = get(pAx);
  if (pv !== undefined && !inLimits(pv, kin.primaryLimitsDeg)) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', `Rotary ${pAx}=${pv.toFixed(4)} deg exceeds primaryLimitsDeg.`, 'kinematics.primaryLimitsDeg');
  }
  const sv = get(sAx);
  if (sv !== undefined && !inLimits(sv, kin.secondaryLimitsDeg)) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', `Rotary ${String(sAx)}=${sv.toFixed(4)} deg exceeds secondaryLimitsDeg.`, 'kinematics.secondaryLimitsDeg');
  }
}

/** Compact self-contained IK fallback for raw `toolAxis` IR moves (zero Track A import). */
function solveRotaryFallback(toolAxis: Vec3, kin: CamMachineKinematicsConfig, prev: CamRotaryAnglesDeg): CamRotaryAnglesDeg {
  const [i, j, k] = norm3(toolAxis);
  const pole = Math.hypot(i, j) < 1e-9;
  const pick2 = (p0: number, s0: number, p1: number, s1: number, pk: 'aDeg' | 'bDeg', sk: 'bDeg' | 'cDeg'): CamRotaryAnglesDeg => {
    const pp = pk === 'aDeg' ? (prev.aDeg ?? 0) : (prev.bDeg ?? 0);
    const ps = sk === 'bDeg' ? (prev.bDeg ?? 0) : (prev.cDeg ?? 0);
    let best: [number, number] | null = null;
    let bestCost = Infinity;
    for (const [cp, cs] of [[normalizeZero(p0), unwrapDeg(s0, ps)], [normalizeZero(p1), unwrapDeg(s1, ps)]] as const) {
      if (!inLimits(cp, kin.primaryLimitsDeg) || !inLimits(cs, kin.secondaryLimitsDeg)) continue;
      const cost = Math.abs(cp - pp) + Math.abs(cs - ps);
      if (cost < bestCost) { bestCost = cost; best = [cp, cs]; }
    }
    if (best === null) {
      throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', `Tool axis [${i.toFixed(4)}, ${j.toFixed(4)}, ${k.toFixed(4)}] exceeds rotary limits.`, 'kinematics');
    }
    return { [pk]: best[0], [sk]: best[1] };
  };
  switch (kin.topology) {
    case '3-axis': return {};
    case '4-axis-a': {
      if (Math.abs(i) > 1e-5) throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', '4-axis-a requires toolAxis.x == 0.', 'kinematics');
      const r: CamRotaryAnglesDeg = { aDeg: unwrapDeg(Math.atan2(j, k) * RAD2DEG, prev.aDeg) };
      checkRotaryLimits(r, kin); return r;
    }
    case '4-axis-b': {
      if (Math.abs(j) > 1e-5) throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', '4-axis-b requires toolAxis.y == 0.', 'kinematics');
      const r: CamRotaryAnglesDeg = { bDeg: unwrapDeg(Math.atan2(-i, k) * RAD2DEG, prev.bDeg) };
      checkRotaryLimits(r, kin); return r;
    }
    case '4-axis-c': return { cDeg: prev.cDeg ?? 0 };
    case '5-axis-ac-trunnion': {
      const a0 = Math.acos(clamp(k, -1, 1)) * RAD2DEG;
      const c0 = pole ? (prev.cDeg ?? 0) : Math.atan2(i, j) * RAD2DEG;
      return pick2(a0, c0, -a0, c0 + 180, 'aDeg', 'cDeg');
    }
    case '5-axis-bc-trunnion': {
      const b0 = Math.acos(clamp(k, -1, 1)) * RAD2DEG;
      const c0 = pole ? (prev.cDeg ?? 0) : Math.atan2(j, -i) * RAD2DEG;
      return pick2(b0, c0, -b0, c0 + 180, 'bDeg', 'cDeg');
    }
    case '5-axis-bc-head-table': {
      const b0 = Math.acos(clamp(k, -1, 1)) * RAD2DEG;
      const c0 = pole ? (prev.cDeg ?? 0) : Math.atan2(-j, i) * RAD2DEG;
      return pick2(b0, c0, -b0, c0 + 180, 'bDeg', 'cDeg');
    }
    case '5-axis-ab-head-head': {
      const b0 = Math.asin(clamp(i, -1, 1)) * RAD2DEG;
      const a0 = Math.abs(Math.cos(b0 * DEG2RAD)) < 1e-9 ? (prev.aDeg ?? 0) : Math.atan2(-j, k) * RAD2DEG;
      return pick2(a0, b0, a0 + 180, 180 - b0, 'aDeg', 'bDeg');
    }
  }
}

function wcsToMachineXyz(tipWcs: Vec3, r: CamRotaryAnglesDeg, kin: CamMachineKinematicsConfig): Vec3 {
  if (kin.topology === '3-axis') return tipWcs;
  const a = (r.aDeg ?? 0) * DEG2RAD, b = (r.bDeg ?? 0) * DEG2RAD, c = (r.cDeg ?? 0) * DEG2RAD;
  const o: Vec3 = kin.pivotOffsetMm ?? [0, 0, 0];
  const lp = kin.pivotToGaugeLengthMm ?? 0;
  let rTab: Mat3 = ID_MAT3, rHead: Mat3 = ID_MAT3;
  if (kin.topology === '4-axis-a') rTab = rotX(a);
  else if (kin.topology === '4-axis-b') rTab = rotY(b);
  else if (kin.topology === '4-axis-c') rTab = rotZ(c);
  else if (kin.topology === '5-axis-ac-trunnion') rTab = mulM(rotX(a), rotZ(c));
  else if (kin.topology === '5-axis-bc-trunnion') rTab = mulM(rotY(b), rotZ(c));
  else if (kin.topology === '5-axis-bc-head-table') { rTab = rotZ(c); rHead = rotY(b); }
  else if (kin.topology === '5-axis-ab-head-head') rHead = mulM(rotX(a), rotY(b));
  const rot = mulMV(rTab, [tipWcs[0] - o[0], tipWcs[1] - o[1], tipWcs[2] - o[2]]);
  const hz = mulMV(rHead, [0, 0, 1]);
  return [o[0] + rot[0] - lp * hz[0], o[1] + rot[1] - lp * hz[1], o[2] + rot[2] + lp * (1 - hz[2])];
}

function defaultKinematics(program: CamProgram): CamMachineKinematicsConfig {
  if (program.setup.kinematics !== undefined) return program.setup.kinematics;
  const m = program.operations.some((op) => op.axisTier === '4-axis-indexed' || op.axisTier === '5-axis-simultaneous');
  return {
    topology: m ? '5-axis-ac-trunnion' : '3-axis', primaryAxis: m ? 'A' : undefined, secondaryAxis: m ? 'C' : undefined,
    primaryLimitsDeg: m ? ([-110, 110] as const) : undefined, pivotToGaugeLengthMm: 0, pivotOffsetMm: [0, 0, 0],
    maxRapidMmPerMin: 12_000, maxAxisStepDeg: 1.0, supportsTcpc: m, supportsTiltedWorkPlane: m,
    supportsInverseTimeFeed: m, supportsArcPlanes: true, sourceTag: 'reference-default',
  };
}

function resolveMoveRotary(
  move: Extract<ToolpathMove, { readonly kind: 'rapid' | 'linear' }>,
  kin: CamMachineKinematicsConfig,
  prev: CamRotaryAnglesDeg,
): CamRotaryAnglesDeg | null {
  if (move.aDeg !== undefined || move.bDeg !== undefined || move.cAxisDeg !== undefined) {
    const r: CamRotaryAnglesDeg = { aDeg: move.aDeg ?? prev.aDeg, bDeg: move.bDeg ?? prev.bDeg, cDeg: move.cAxisDeg ?? prev.cDeg };
    checkRotaryLimits(r, kin);
    return r;
  }
  if (move.toolAxis !== undefined && kin.topology !== '3-axis') {
    const ax = norm3(move.toolAxis);
    if (Math.abs(ax[0]) > 1e-7 || Math.abs(ax[1]) > 1e-7 || Math.abs(ax[2] - 1) > 1e-7 || prev.aDeg !== undefined || prev.bDeg !== undefined || prev.cDeg !== undefined) {
      return solveRotaryFallback(ax, kin, prev);
    }
  }
  return null;
}

/** Validate a `CamProgram` against dialect capabilities and rotary travel limits. */
export function validateProgramForDialect(program: CamProgram, options: PostProcessOptions): readonly string[] {
  const desc = DIALECT_DESCRIPTORS[options.dialect];
  const kin = options.kinematics ?? defaultKinematics(program);
  const warnings: string[] = [];

  for (const op of program.operations) {
    if (!desc.supportedAxisTiers.includes(op.axisTier)) {
      throw new CamValidationError('UNSUPPORTED_DIALECT_FEATURE', `Dialect "${desc.dialect}" does not support "${op.axisTier}".`, 'dialect');
    }
    let prevRot: CamRotaryAnglesDeg = {};
    let activeCutZ: number | null = null;
    for (const move of op.moves) {
      if (desc.dialect === 'grbl' || desc.dialect === 'hpgl-plt') {
        if (move.kind === 'workplane' || move.kind === 'rtcp') {
          throw new CamValidationError('UNSUPPORTED_DIALECT_FEATURE', `Dialect "${desc.dialect}" rejects "${move.kind}".`, 'moves');
        }
        if ((move.kind === 'rapid' || move.kind === 'linear') && (move.aDeg !== undefined || move.bDeg !== undefined || (desc.dialect === 'grbl' && move.cAxisDeg !== undefined) || (move.toolAxis !== undefined && Math.abs(norm3(move.toolAxis)[2] - 1) > 1e-6))) {
          throw new CamValidationError('UNSUPPORTED_DIALECT_FEATURE', `Dialect "${desc.dialect}" rejects 4/5-axis motion.`, 'moves');
        }
      }
      if (desc.dialect === 'hpgl-plt') {
        if (move.kind === 'drill-cycle') throw new CamValidationError('UNSUPPORTED_DIALECT_FEATURE', 'HPGL rejects drill-cycle moves.', 'moves');
        if ((move.kind === 'arc-cw' || move.kind === 'arc-ccw') && move.plane !== 'XY') {
          throw new CamValidationError('UNSUPPORTED_DIALECT_FEATURE', `HPGL rejects non-XY arc plane "${move.plane}".`, 'moves');
        }
        if (move.kind === 'linear' && move.role !== 'plunge' && move.role !== 'ramp') {
          if (activeCutZ !== null && Math.abs(move.target[2] - activeCutZ) > 1e-4) {
            throw new CamValidationError('UNSUPPORTED_DIALECT_FEATURE', 'HPGL rejects 3D varying-Z cuts.', 'moves');
          }
          activeCutZ = move.target[2];
        } else if (move.kind === 'rapid') activeCutZ = null;
      }
      if (move.kind === 'workplane' && move.mode === 'activate' && move.rotaryDeg !== undefined) {
        checkRotaryLimits(move.rotaryDeg, kin); prevRot = move.rotaryDeg;
      } else if (move.kind === 'rapid' || move.kind === 'linear') {
        const s = resolveMoveRotary(move, kin, prevRot);
        if (s !== null) prevRot = s;
      }
    }
  }
  if (desc.dialect === 'grbl' && program.operations.some((op) => op.drillCycleCount > 0)) {
    warnings.push('GRBL auto-expanded canned drill cycles into explicit G0/G1 moves.');
  }
  return warnings;
}

/** Zero-duplication HPGL/PLT bridge delegating directly to `@sjcad/interchange` `exportToHpgl()`. */
function postProcessHpgl(program: CamProgram, options: PostProcessOptions, warnings: readonly string[]): PostProcessOutput {
  const desc = DIALECT_DESCRIPTORS['hpgl-plt'];
  const layers: Layer2D[] = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const touch = (p: Vec2): void => {
    if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1];
  };
  for (const op of program.operations) {
    const operation: OperationLayer =
      op.strategy === 'drag-knife' || op.strategy === 'tangential-knife' ? 'knife' : op.strategy === '2d-engrave' ? 'engrave' : 'cut';
    const contours: Contour2D[] = [];
    let curves: Curve2D[] = [];
    let pos: Vec3 = [0, 0, program.setup.clearanceZMm];
    let hasPos = false;
    const flush = (): void => {
      if (curves.length > 0) {
        contours.push({ id: `${op.operationId}-c${String(contours.length + 1)}`, role: 'open', closed: false, nestingDepth: 0, curves });
        curves = [];
      }
    };
    for (const m of op.moves) {
      if (m.kind === 'rapid') { flush(); pos = m.target; hasPos = true; }
      else if (m.kind === 'linear') {
        if (m.role !== 'plunge' && m.role !== 'ramp' && hasPos) {
          const s: Vec2 = [pos[0], pos[1]], e: Vec2 = [m.target[0], m.target[1]];
          if (Math.hypot(e[0] - s[0], e[1] - s[1]) > 1e-9) { touch(s); touch(e); curves.push({ kind: 'line', start: s, end: e }); }
        }
        pos = m.target; hasPos = true;
      } else if (m.kind === 'arc-cw' || m.kind === 'arc-ccw') {
        if (hasPos) {
          const g = computeArcMoveGeometry(pos, m);
          touch([pos[0], pos[1]]); touch([m.target[0], m.target[1]]);
          touch([g.center[0] - g.radiusMm, g.center[1] - g.radiusMm]); touch([g.center[0] + g.radiusMm, g.center[1] + g.radiusMm]);
          curves.push({ kind: 'arc', center: [g.center[0], g.center[1]], radius: g.radiusMm, startAngle: g.startAngleRad, sweepAngle: g.sweepAngleRad });
        }
        pos = m.target; hasPos = true;
      }
    }
    flush();
    if (contours.length > 0) layers.push({ operation, name: op.name, contours });
  }
  const doc: Export2DDocument = {
    name: program.name, precisionProfile: 'leather', units: 'mm',
    bounds: minX <= maxX ? { min: [minX, minY], max: [maxX, maxY] } : { min: [0, 0], max: [0, 0] },
    layers,
  };
  const hpgl = exportToHpgl(doc, { unitsPerMm: 40, chordToleranceMm: 0.01, orderInnerBeforeOuter: false });
  return {
    dialect: desc.dialect, displayName: desc.displayName, fileExtension: desc.defaultExtension,
    code: hpgl.content, lineCount: hpgl.content.split('\n').filter((l) => l.length > 0).length,
    bytes: utf8ByteLength(hpgl.content),
    warnings: [...warnings, ...hpgl.diagnostics.map((d) => d.message)],
    sourceTag: options.sourceTag ?? 'reference-default', or08OwnerNote: OR08_DEFAULT_OWNER_NOTE,
  };
}

interface ActiveWp { readonly originMm: Vec3; readonly rotMat: Mat3; readonly rotaryDeg: CamRotaryAnglesDeg; }
const wpToWcs = (wp: ActiveWp, p: Vec3): Vec3 => { const r = mulMV(wp.rotMat, p); return [wp.originMm[0] + r[0], wp.originMm[1] + r[1], wp.originMm[2] + r[2]]; };

/** Shared deterministic lowering engine across all 8 dialects (`R11` §4.2.1, `A4` §4.1). */
export function runPostProcessor(program: CamProgram, options: PostProcessOptions): PostProcessOutput {
  const warnings = [...validateProgramForDialect(program, options)];
  const desc = DIALECT_DESCRIPTORS[options.dialect];
  if (desc.syntax === 'hpgl') return postProcessHpgl(program, options, warnings);

  const kin = options.kinematics ?? defaultKinematics(program);
  const units = options.outputUnits ?? 'mm';
  const uScale = units === 'in' ? 1 / MM_PER_INCH : 1;
  const includeComments = options.includeComments ?? true;
  const lineNumbers = options.lineNumbers ?? false;
  const progNum = Math.max(1, Math.min(99999, Math.round(options.programNumber ?? 1001)));
  const hsmMode = options.hsmMode ?? 'off';
  const hsmTolMm = options.hsmToleranceMm ?? (hsmMode === 'rough' ? 0.05 : hsmMode === 'finish' ? 0.005 : 0.015);
  const expandDrills = !desc.supportsCannedDrills || options.expandCannedCycles === true;
  const isHH = desc.syntax === 'heidenhain';
  const [mCw, mCcw, mOff, mFlood, mMist, mCoolOff] = desc.mCodes;

  const lines: string[] = [];
  let nSeq = 10, hhBlk = 0;
  const push = (line: string): void => {
    if (isHH) { lines.push(`${String(hhBlk)} ${line}`); hhBlk += 1; }
    else if (lineNumbers && line !== '%' && !line.startsWith('O') && !line.startsWith('(') && !line.startsWith(';')) {
      lines.push(`N${String(nSeq)} ${line}`); nSeq += 10;
    } else lines.push(line);
  };
  const comment = (t: string): void => { if (includeComments) push(sanitizeComment(t, desc.commentStyle)); };
  const fL = (mm: number): string => (isHH ? formatSigned4dp(mm * uScale) : format4dp(mm * uScale));
  const fF = (mmPerMin: number): string => formatFeed(mmPerMin * uScale, 2);
  const fRot = (r: CamRotaryAnglesDeg): string => {
    const fn = isHH ? formatSigned4dp : format4dp;
    const p: string[] = [];
    if (r.aDeg !== undefined) p.push(`A${fn(r.aDeg)}`);
    if (r.bDeg !== undefined) p.push(`B${fn(r.bDeg)}`);
    if (r.cDeg !== undefined) p.push(`C${fn(r.cDeg)}`);
    return p.join(' ');
  };

  let activeWcs = program.setup.wcs.gCodeOffset;
  let activePlane: 'XY' | 'XZ' | 'YZ' = 'XY';
  let feedMode: 'G94' | 'G93' = 'G94';
  let tcpcActive = false, twpActive = false, nativeTwp = false, drillActive = false, spindleOn = false;
  let activeWp: ActiveWp | null = null;
  let activeToolNum = 0, activeLenReg = 0, lastFeed = -1;
  let coolantMode: CamCoolantMode = 'off';
  let curPos: Vec3 = [0, 0, program.setup.clearanceZMm];
  let curRot: CamRotaryAnglesDeg = {};

  const emitRetractZ = (): void => {
    if (options.safeRetractMode === 'clearance-z') {
      push(isHH ? `L Z${fL(program.setup.clearanceZMm)} R0 FMAX` : `G0 Z${fL(program.setup.clearanceZMm)}`);
      curPos = [curPos[0], curPos[1], program.setup.clearanceZMm];
      return;
    }
    const st = options.safeRetractMode === 'g28-z0' ? 'g28-z0' : options.safeRetractMode === 'g53-z0' && !isHH ? 'g53-z0' : desc.defaultRetractStyle;
    if (st === 'g28-z0') { push('G91 G28 Z0.'); push('G90'); }
    else if (st === 'supa-z0') push('SUPA G0 Z0 D0');
    else if (st === 'heidenhain-m91') push('L Z+0 R0 FMAX M91');
    else push('G53 G0 Z0.');
  };
  const restoreG94 = (): void => { if (feedMode === 'G93') { if (!isHH) push('G94'); feedMode = 'G94'; lastFeed = -1; } };
  const restoreXY = (): void => { if (activePlane !== 'XY') { if (!isHH) push('G17'); activePlane = 'XY'; } };
  const cancelDrill = (): void => { if (drillActive) { if (!isHH && desc.supportsCannedDrills) push('G80'); drillActive = false; } };
  const cancelTcpc = (): void => {
    if (!tcpcActive) return;
    restoreG94();
    if (desc.tcpcStyle === 'haas-g234' || desc.tcpcStyle === 'g434') push('G49');
    else if (desc.tcpcStyle === 'siemens-traori') push('TRAFOOF');
    else if (desc.tcpcStyle === 'heidenhain-tcpm') { push('FUNCTION RESET TCPM'); push('M129'); }
    tcpcActive = false;
  };
  const cancelWp = (): void => {
    if (!twpActive) return;
    cancelTcpc(); restoreG94(); restoreXY(); cancelDrill();
    if (nativeTwp) {
      if (desc.twpStyle === 'haas-dwo-g682') { push('G255'); push('G69'); }
      else if (desc.twpStyle === 'fanuc-g682') push('G69');
      else if (desc.twpStyle === 'siemens-cycle800') push('CYCLE800()');
      else if (desc.twpStyle === 'heidenhain-spatial') push('PLANE RESET TURN FMAX');
    }
    twpActive = false; nativeTwp = false; activeWp = null;
  };
  const safeShutdown = (): void => { restoreG94(); restoreXY(); cancelDrill(); cancelTcpc(); cancelWp(); emitRetractZ(); };

  const emitCoolant = (mode: CamCoolantMode): void => {
    if (mode === coolantMode) return;
    push(mode === 'off' ? mCoolOff : mode === 'mist' || mode === 'air' ? mMist : mFlood);
    coolantMode = mode;
  };
  const emitSpindle = (state: 'cw' | 'ccw' | 'off', rpm: number): void => {
    if (state === 'off' || rpm <= 0) { if (spindleOn) push(mOff); spindleOn = false; return; }
    spindleOn = true;
    const mc = state === 'cw' ? mCw : mCcw;
    push(isHH ? mc : `S${String(Math.round(rpm))} ${mc}`);
  };
  const emitToolChange = (op: CamOperationResult, tNum: number, lReg: number, tName: string): void => {
    safeShutdown();
    if (spindleOn) emitSpindle('off', 0);
    if (coolantMode !== 'off') emitCoolant('off');
    activeToolNum = tNum; activeLenReg = lReg;
    if (desc.toolChangeStyle === 'haas-fanuc') { comment(`T${String(tNum)} ${tName}`); push(`T${String(tNum)} M06`); push(activeWcs); push(`G43 H${String(lReg)}`); }
    else if (desc.toolChangeStyle === 'linuxcnc-mach') { comment(`T${String(tNum)} ${tName}`); push(`T${String(tNum)} M6 G43 H${String(lReg)}`); push(activeWcs); }
    else if (desc.toolChangeStyle === 'grbl-msg') { push(`(MSG, Tool T${String(tNum)} ${tName.replace(/[()\r\n]+/g, ' ').trim()})`); push(activeWcs); }
    else if (desc.toolChangeStyle === 'siemens') { comment(`T${String(tNum)} ${tName}`); push(`T="T${String(tNum)}" M6 D1`); push(activeWcs); }
    else push(`TOOL CALL ${String(tNum)} Z S${String(Math.round(op.tool.defaultSpindleRpm || 6000))}`);
    lastFeed = -1;
  };
  const emitLinLine = (pt: Vec3, feedMmPerMin: number): void => {
    if (isHH) push(`L X${fL(pt[0])} Y${fL(pt[1])} Z${fL(pt[2])} R0 F${fF(feedMmPerMin)}`);
    else {
      const fw = Math.abs(feedMmPerMin - lastFeed) > 1e-6 ? ` F${fF(feedMmPerMin)}` : '';
      lastFeed = feedMmPerMin;
      push(`G1 X${fL(pt[0])} Y${fL(pt[1])} Z${fL(pt[2])}${fw}`);
    }
  };

  // --- Header & Startup Modal Block (`A4` §4.1 #1, #7) ---
  const pgmId = program.id.replace(/[^A-Za-z0-9_]/g, '').toUpperCase() || 'SJCAD';
  const unitWord = units === 'in' ? desc.unitInch : desc.unitMetric;
  if (desc.percentWrapper) push('%');
  if (desc.programHeaderStyle === 'o-number') push(`O${String(progNum).padStart(5, '0')} (${program.name.replace(/[()\r\n]+/g, ' ').trim()})`);
  else if (desc.programHeaderStyle === 'begin-pgm') push(`BEGIN PGM ${pgmId} ${unitWord}`);
  comment(OR08_REFERENCE_BANNER);
  comment(`PROGRAM: ${program.name} | DIALECT: ${desc.dialect}`);
  if (!isHH) {
    push([...desc.startupModals, unitWord].join(' '));
    for (const ex of desc.extraStartupLines) push(ex);
    push(activeWcs);
  } else {
    push('CYCL DEF 247 DATUM SETTING ~');
    push(`Q339=${String(Math.max(1, Number(activeWcs.slice(1)) - 53))} ; DATUM NUMBER`);
  }
  if (hsmMode !== 'off' && desc.hsmStyle !== 'none') {
    const pLvl = hsmMode === 'rough' ? 1 : hsmMode === 'finish' ? 3 : 2;
    const tol = format4dp(hsmTolMm * uScale);
    if (desc.hsmStyle === 'haas-g187') push(`G187 P${String(pLvl)} E${tol}`);
    else if (desc.hsmStyle === 'linuxcnc-g64') push(`G64 P${tol} Q${tol}`);
    else if (desc.hsmStyle === 'mach-g64') push('G64');
    else if (desc.hsmStyle === 'fanuc-g051') push('G05.1 Q1');
    else if (desc.hsmStyle === 'siemens-cycle832') push(`CYCLE832(${tol}, 112001)`);
    else { push('CYCL DEF 32.0 TOLERANCE'); push(`CYCL DEF 32.1 T${tol}`); }
  }

  // --- Lower Operations ---
  for (const op of program.operations) {
    comment(`OP: ${op.name} (${op.strategy}, ${op.axisTier})`);
    if (!op.moves.some((m) => m.kind === 'tool-change') && activeToolNum !== op.tool.toolNumber) {
      emitToolChange(op, op.tool.toolNumber, op.tool.lengthOffsetRegister, op.tool.name);
    }
    for (const m of op.moves) {
      if (m.kind !== 'drill-cycle') cancelDrill();
      switch (m.kind) {
        case 'comment': comment(m.text); break;
        case 'wcs':
          activeWcs = m.gCodeOffset;
          if (!isHH) push(activeWcs);
          else { push('CYCL DEF 247 DATUM SETTING ~'); push(`Q339=${String(Math.max(1, Number(activeWcs.slice(1)) - 53))} ; DATUM NUMBER`); }
          break;
        case 'tool-change': emitToolChange(op, m.toolNumber, m.lengthOffsetRegister, m.toolName); break;
        case 'spindle': emitSpindle(m.state, m.rpm); break;
        case 'coolant': emitCoolant(m.mode); break;
        case 'feed-mode':
          if (m.mode === 'inverse-time' && kin.supportsInverseTimeFeed && !isHH) { if (feedMode !== 'G93') { push('G93'); feedMode = 'G93'; } }
          else restoreG94();
          break;
        case 'rtcp':
          if (m.enabled) {
            if (kin.supportsTcpc && desc.tcpcStyle !== 'none' && desc.tcpcStyle !== 'pre-transform' && !tcpcActive) {
              const reg = m.lengthOffsetRegister ?? (activeLenReg || op.tool.lengthOffsetRegister);
              if (desc.tcpcStyle === 'haas-g234') push(`G234 H${String(reg)}`);
              else if (desc.tcpcStyle === 'g434') push(`G43.4 H${String(reg)}`);
              else if (desc.tcpcStyle === 'siemens-traori') push('TRAORI');
              else { push('M128'); push('FUNCTION TCPM F TCP AXIS POS PATHCTRL AXIS'); }
              tcpcActive = true;
            }
          } else cancelTcpc();
          break;
        case 'workplane': {
          if (m.mode === 'cancel') { cancelWp(); break; }
          safeShutdown();
          const rotMat: Mat3 = [m.xAxis[0], m.yAxis[0], m.zAxis[0], m.xAxis[1], m.yAxis[1], m.zAxis[1], m.xAxis[2], m.yAxis[2], m.zAxis[2]];
          const rotDeg = m.rotaryDeg ?? (kin.topology !== '3-axis' ? solveRotaryFallback(m.zAxis, kin, curRot) : {});
          checkRotaryLimits(rotDeg, kin);
          activeWp = { originMm: m.originMm, rotMat, rotaryDeg: rotDeg };
          twpActive = true;
          nativeTwp = kin.supportsTiltedWorkPlane && desc.twpStyle !== 'none' && desc.twpStyle !== 'pre-transform';
          if (nativeTwp) {
            const zyz = m.eulerZYZDeg ?? decomposeEulerZYZDeg(m.xAxis, m.yAxis, m.zAxis);
            const xyz = m.eulerXYZDeg ?? decomposeEulerXYZDeg(m.xAxis, m.yAxis, m.zAxis);
            const ox = fL(m.originMm[0]), oy = fL(m.originMm[1]), oz = fL(m.originMm[2]);
            if (desc.twpStyle === 'haas-dwo-g682') {
              push('G254');
              push(`G68.2 X${ox} Y${oy} Z${oz} I${format4dp(zyz[0])} J${format4dp(zyz[1])} K${format4dp(zyz[2])}`);
              push('G53.1');
            } else if (desc.twpStyle === 'fanuc-g682') {
              push(`G68.2 X${ox} Y${oy} Z${oz} I${format4dp(zyz[0])} J${format4dp(zyz[1])} K${format4dp(zyz[2])}`);
              push('G53.1');
            } else if (desc.twpStyle === 'siemens-cycle800') {
              push(`CYCLE800(1,"",0,57,${ox},${oy},${oz},${format4dp(xyz[0])},${format4dp(xyz[1])},${format4dp(xyz[2])},0,0,0,0,1)`);
            } else {
              push('CYCL DEF 7.0 DATUM SHIFT'); push(`CYCL DEF 7.1 X${ox}`); push(`CYCL DEF 7.2 Y${oy}`); push(`CYCL DEF 7.3 Z${oz}`);
              push(`PLANE SPATIAL SPA${formatSigned4dp(xyz[0])} SPB${formatSigned4dp(xyz[1])} SPC${formatSigned4dp(xyz[2])} TURN FMAX SEQ-`);
            }
          } else {
            const rw = fRot(rotDeg);
            if (rw.length > 0) push(`G0 ${rw}`);
          }
          curRot = { ...curRot, ...rotDeg };
          break;
        }
        case 'rapid': {
          restoreG94();
          const inNativeTwp = activeWp !== null && nativeTwp;
          let out = m.target;
          let rOut = inNativeTwp ? null : resolveMoveRotary(m, kin, curRot);
          if (activeWp !== null && !nativeTwp) {
            const wcs = wpToWcs(activeWp, m.target);
            rOut = rOut ?? activeWp.rotaryDeg;
            out = tcpcActive ? wcs : wcsToMachineXyz(wcs, rOut, kin);
          } else if (!inNativeTwp && rOut !== null && !tcpcActive && kin.topology !== '3-axis') out = wcsToMachineXyz(m.target, rOut, kin);
          const rp = rOut !== null && fRot(rOut).length > 0 ? ` ${fRot(rOut)}` : '';
          push(isHH ? `L X${fL(out[0])} Y${fL(out[1])} Z${fL(out[2])}${rp} R0 FMAX` : `G0 X${fL(out[0])} Y${fL(out[1])} Z${fL(out[2])}${rp}`);
          curPos = m.target;
          if (rOut !== null) curRot = { ...curRot, ...rOut };
          break;
        }
        case 'linear': {
          const inNativeTwp = activeWp !== null && nativeTwp;
          let out = m.target;
          let rOut = inNativeTwp ? null : resolveMoveRotary(m, kin, curRot);
          if (activeWp !== null && !nativeTwp) {
            const wcs = wpToWcs(activeWp, m.target);
            rOut = rOut ?? activeWp.rotaryDeg;
            out = tcpcActive ? wcs : wcsToMachineXyz(wcs, rOut, kin);
          } else if (!inNativeTwp && rOut !== null && !tcpcActive && kin.topology !== '3-axis') out = wcsToMachineXyz(m.target, rOut, kin);
          const maxRotD = inNativeTwp ? 0 : Math.max(
            Math.abs((rOut?.aDeg ?? curRot.aDeg ?? 0) - (curRot.aDeg ?? 0)),
            Math.abs((rOut?.bDeg ?? curRot.bDeg ?? 0) - (curRot.bDeg ?? 0)),
            Math.abs((rOut?.cDeg ?? curRot.cDeg ?? 0) - (curRot.cDeg ?? 0)),
          );
          const dist3d = Math.hypot(m.target[0] - curPos[0], m.target[1] - curPos[1], m.target[2] - curPos[2]);
          const needsG93 = !isHH && !inNativeTwp && kin.supportsInverseTimeFeed && (feedMode === 'G93' || m.inverseTimeFeedPerMin !== undefined || (!tcpcActive && maxRotD > 1e-6 && kin.topology !== '3-axis'));
          if (needsG93 && feedMode !== 'G93') { push('G93'); feedMode = 'G93'; }
          let fw = '';
          if (feedMode === 'G93') {
            const fInv = m.inverseTimeFeedPerMin !== undefined && Number.isFinite(m.inverseTimeFeedPerMin)
              ? m.inverseTimeFeedPerMin
              : 1 / Math.max(Math.max(dist3d / Math.max(1e-3, m.feedMmPerMin), maxRotD / 3600, 1e-4 / Math.max(1e-3, m.feedMmPerMin)), 1e-6);
            fw = ` F${formatFeed(clamp(fInv, G93_MIN, G93_MAX), 3)}`;
          } else {
            if (Math.abs(m.feedMmPerMin - lastFeed) > 1e-6) fw = ` F${fF(m.feedMmPerMin)}`;
            lastFeed = m.feedMmPerMin;
          }
          const rp = rOut !== null && fRot(rOut).length > 0 ? ` ${fRot(rOut)}` : '';
          push(isHH ? `L X${fL(out[0])} Y${fL(out[1])} Z${fL(out[2])}${rp} R0 F${fF(m.feedMmPerMin)}` : `G1 X${fL(out[0])} Y${fL(out[1])} Z${fL(out[2])}${rp}${fw}`);
          curPos = m.target;
          if (rOut !== null) curRot = { ...curRot, ...rOut };
          break;
        }
        case 'arc-cw':
        case 'arc-ccw': {
          restoreG94();
          const g = computeArcMoveGeometry(curPos, m);
          const u1 = m.plane === 'YZ' ? m.target[1] - g.center[1] : m.target[0] - g.center[0];
          const v1 = m.plane === 'XY' ? m.target[1] - g.center[1] : m.target[2] - g.center[2];
          if (Math.abs(g.radiusMm - Math.hypot(u1, v1)) > 1e-4) {
            throw new CamValidationError('INVALID_OPERATION', `Arc radius mismatch |r_start - r_end| > 1e-4 mm.`, 'centerOffset');
          }
          const chord = Math.hypot(m.target[0] - curPos[0], m.target[1] - curPos[1], m.target[2] - curPos[2]);
          const full = Math.abs(Math.abs(g.sweepAngleRad) - 2 * Math.PI) < 1e-4;
          const degen = g.radiusMm < 0.01 || (!full && chord < 1e-3);
          const preWp = activeWp !== null && !nativeTwp;
          if (degen || preWp || (isHH && m.plane !== 'XY')) {
            const segs = degen ? 1 : Math.min(720, Math.max(8, Math.ceil(Math.abs(g.sweepAngleRad) / (2 * Math.acos(Math.max(-1, 1 - 1e-4 / Math.max(g.radiusMm, 0.01)))))));
            for (let s = 1; s <= segs; s += 1) {
              const t = s / segs, ang = g.startAngleRad + g.sweepAngleRad * t;
              const ca = Math.cos(ang) * g.radiusMm, sa = Math.sin(ang) * g.radiusMm;
              let pt: Vec3 =
                m.plane === 'XY' ? [g.center[0] + ca, g.center[1] + sa, curPos[2] + (m.target[2] - curPos[2]) * t]
                : m.plane === 'XZ' ? [g.center[0] + ca, curPos[1] + (m.target[1] - curPos[1]) * t, g.center[2] + sa]
                : [curPos[0] + (m.target[0] - curPos[0]) * t, g.center[1] + ca, g.center[2] + sa];
              if (preWp && activeWp !== null) {
                const wcs = wpToWcs(activeWp, pt);
                pt = tcpcActive ? wcs : wcsToMachineXyz(wcs, activeWp.rotaryDeg, kin);
              }
              emitLinLine(pt, m.feedMmPerMin);
            }
          } else if (isHH) {
            const dr = m.kind === 'arc-cw' ? 'DR-' : 'DR+';
            const dz = m.target[2] - curPos[2];
            push(`CC X${fL(g.center[0])} Y${fL(g.center[1])}`);
            if (Math.abs(dz) > 1e-6) push(`CP IPA${formatSigned4dp(g.sweepAngleRad * RAD2DEG)} IZ${fL(dz)} ${dr} R0 F${fF(m.feedMmPerMin)}`);
            else push(`C X${fL(m.target[0])} Y${fL(m.target[1])} ${dr} R0 F${fF(m.feedMmPerMin)}`);
          } else {
            if (activePlane !== m.plane) { push(m.plane === 'XY' ? 'G17' : m.plane === 'XZ' ? 'G18' : 'G19'); activePlane = m.plane; }
            const ijk = m.plane === 'XY' ? `I${fL(m.centerOffset[0])} J${fL(m.centerOffset[1])}` : m.plane === 'XZ' ? `I${fL(m.centerOffset[0])} K${fL(m.centerOffset[2])}` : `J${fL(m.centerOffset[1])} K${fL(m.centerOffset[2])}`;
            const fw = Math.abs(m.feedMmPerMin - lastFeed) > 1e-6 ? ` F${fF(m.feedMmPerMin)}` : '';
            lastFeed = m.feedMmPerMin;
            push(`${m.kind === 'arc-cw' ? 'G2' : 'G3'} X${fL(m.target[0])} Y${fL(m.target[1])} Z${fL(m.target[2])} ${ijk}${fw}`);
            restoreXY();
          }
          curPos = m.target;
          break;
        }
        case 'drill-cycle': {
          restoreG94(); restoreXY();
          if (expandDrills) {
            const [tx, ty, tz] = m.target, rz = m.retractZMm;
            const peck = (m.cycle === 'peck' || m.cycle === 'chip-break') && (m.peckDepthMm ?? 0) > 0 ? m.peckDepthMm! : 0;
            push(isHH ? `L X${fL(tx)} Y${fL(ty)} R0 FMAX` : `G0 X${fL(tx)} Y${fL(ty)}`);
            push(isHH ? `L Z${fL(rz)} R0 FMAX` : `G0 Z${fL(rz)}`);
            if (peck > 0) {
              let z = rz;
              while (z > tz + 1e-6) {
                z = Math.max(tz, z - peck);
                push(isHH ? `L Z${fL(z)} R0 F${fF(m.feedMmPerMin)}` : `G1 Z${fL(z)} F${fF(m.feedMmPerMin)}`);
                const lift = m.cycle === 'chip-break' ? Math.min(rz, z + Math.min(1, peck * 0.5)) : rz;
                push(isHH ? `L Z${fL(lift)} R0 FMAX` : `G0 Z${fL(lift)}`);
              }
              if (m.cycle === 'chip-break') push(isHH ? `L Z${fL(rz)} R0 FMAX` : `G0 Z${fL(rz)}`);
            } else {
              push(isHH ? `L Z${fL(tz)} R0 F${fF(m.feedMmPerMin)}` : `G1 Z${fL(tz)} F${fF(m.feedMmPerMin)}`);
              if (!isHH && m.dwellSec !== undefined && m.dwellSec > 0) push(`G4 P${formatFeed(m.dwellSec, 3)}`);
              push(isHH ? `L Z${fL(rz)} R0 FMAX` : `G0 Z${fL(rz)}`);
            }
            curPos = [tx, ty, rz]; lastFeed = -1;
          } else {
            const gc = m.cycle === 'peck' ? 'G83' : m.cycle === 'chip-break' ? 'G73' : m.cycle === 'rigid-tap' ? 'G84' : m.cycle === 'bore' ? 'G85' : (m.dwellSec ?? 0) > 0 ? 'G82' : 'G81';
            const q = (gc === 'G83' || gc === 'G73') && m.peckDepthMm !== undefined ? ` Q${fL(m.peckDepthMm)}` : '';
            const p = m.dwellSec !== undefined && m.dwellSec > 0 ? ` P${formatFeed(m.dwellSec, 3)}` : '';
            push(`G98 ${gc} X${fL(m.target[0])} Y${fL(m.target[1])} Z${fL(m.target[2])} R${fL(m.retractZMm)}${q}${p} F${fF(m.feedMmPerMin)}`);
            drillActive = true; curPos = [m.target[0], m.target[1], m.retractZMm]; lastFeed = m.feedMmPerMin;
          }
          break;
        }
      }
    }
  }

  // --- Safe End Sequence (`A4` §4.1 #2, #5, #6) ---
  safeShutdown();
  push(`${mOff} ${mCoolOff}`);
  push(desc.programEnd);
  if (desc.programHeaderStyle === 'begin-pgm') push(`END PGM ${pgmId} ${unitWord}`);
  if (desc.percentWrapper) push('%');

  const code = `${lines.join('\n')}\n`;
  return {
    dialect: desc.dialect, displayName: desc.displayName, fileExtension: desc.defaultExtension,
    code, lineCount: lines.length, bytes: utf8ByteLength(code),
    warnings, sourceTag: options.sourceTag ?? 'reference-default', or08OwnerNote: OR08_DEFAULT_OWNER_NOTE,
  };
}
