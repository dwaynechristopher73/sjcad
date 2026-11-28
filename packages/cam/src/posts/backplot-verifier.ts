/**
 * Independent Forward-Kinematic Back-Plot Verifier (`M7.3`, `C-07`, `A4` §4.1 & §5.3).
 *
 * Self-contained parsers (ISO G-code, Heidenhain Klartext, `@sjcad/interchange` `parseHpgl`)
 * and independent 4-topology FK + Euler Z-Y-Z / X-Y-Z reconstruction (zero Track A imports).
 */

import type { Vec2, Vec3 } from '@sjcad/kernel';
import { parseHpgl } from '@sjcad/interchange';
import {
  computeArcMoveGeometry,
  type CamMachineKinematicsConfig,
  type CamProgram,
  type CamRotaryAnglesDeg,
} from '../ir/cam-ir.js';
import {
  DIALECT_DESCRIPTORS,
  type BackPlotReconstructedPoint,
  type BackPlotVerificationReport,
  type PostProcessOptions,
  type PostProcessOutput,
} from './dialects.js';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const MM_PER_IN = 25.4;

type M3 = readonly [number, number, number, number, number, number, number, number, number];
const ID3: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const rx = (r: number): M3 => { const c = Math.cos(r), s = Math.sin(r); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const ry = (r: number): M3 => { const c = Math.cos(r), s = Math.sin(r); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const rz = (r: number): M3 => { const c = Math.cos(r), s = Math.sin(r); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const mMul = (a: M3, b: M3): M3 => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
];
const mT = (m: M3): M3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const mv = (m: M3, v: Vec3): Vec3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];
const norm3 = (v: Vec3): Vec3 => { const l = Math.hypot(v[0], v[1], v[2]); return l > 1e-12 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 1]; };
const dist3 = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const angDeg = (a: Vec3, b: Vec3): number => {
  const ua = norm3(a), ub = norm3(b);
  return Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1] + ua[2] * ub[2]))) * R2D;
};
function ptSeg3(p: Vec3, a: Vec3, b: Vec3): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz;
  if (l2 < 1e-18) return dist3(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy), p[2] - (a[2] + t * dz));
}

function independentFk(
  machXyz: Vec3,
  rot: CamRotaryAnglesDeg,
  kin: CamMachineKinematicsConfig,
  tcpcActive: boolean,
): { readonly tipWcsMm: Vec3; readonly toolAxisWcs: Vec3 } {
  const a = (rot.aDeg ?? 0) * D2R, b = (rot.bDeg ?? 0) * D2R, c = (rot.cDeg ?? 0) * D2R;
  const o: Vec3 = kin.pivotOffsetMm ?? [0, 0, 0];
  const lp = kin.pivotToGaugeLengthMm ?? 0;
  let rTab: M3 = ID3, rHead: M3 = ID3;
  if (kin.topology === '4-axis-a') rTab = rx(a);
  else if (kin.topology === '4-axis-b') rTab = ry(b);
  else if (kin.topology === '4-axis-c') rTab = rz(c);
  else if (kin.topology === '5-axis-ac-trunnion') rTab = mMul(rx(a), rz(c));
  else if (kin.topology === '5-axis-bc-trunnion') rTab = mMul(ry(b), rz(c));
  else if (kin.topology === '5-axis-bc-head-table') { rTab = rz(c); rHead = ry(b); }
  else if (kin.topology === '5-axis-ab-head-head') rHead = mMul(rx(a), ry(b));
  const rTabInv = mT(rTab);
  const hz = mv(rHead, [0, 0, 1]);
  const toolAxisWcs = norm3(mv(rTabInv, hz));
  if (tcpcActive || kin.topology === '3-axis') return { tipWcsMm: machXyz, toolAxisWcs };
  const u = mv(rTabInv, [machXyz[0] - o[0] + lp * hz[0], machXyz[1] - o[1] + lp * hz[1], machXyz[2] - o[2] - lp * (1 - hz[2])]);
  return { tipWcsMm: [o[0] + u[0], o[1] + u[1], o[2] + u[2]], toolAxisWcs };
}

function resolveKin(program: CamProgram, options: PostProcessOptions): CamMachineKinematicsConfig {
  if (options.kinematics !== undefined) return options.kinematics;
  if (program.setup.kinematics !== undefined) return program.setup.kinematics;
  const m = program.operations.some((op) => op.axisTier === '4-axis-indexed' || op.axisTier === '5-axis-simultaneous');
  return {
    topology: m ? '5-axis-ac-trunnion' : '3-axis', primaryAxis: m ? 'A' : undefined, secondaryAxis: m ? 'C' : undefined,
    primaryLimitsDeg: m ? ([-110, 110] as const) : undefined, pivotToGaugeLengthMm: 0, pivotOffsetMm: [0, 0, 0],
    maxRapidMmPerMin: 12_000, maxAxisStepDeg: 1.0, supportsTcpc: m, supportsTiltedWorkPlane: m,
    supportsInverseTimeFeed: m, supportsArcPlanes: true, sourceTag: 'reference-default',
  };
}

function rotaryInBounds(rot: CamRotaryAnglesDeg, kin: CamMachineKinematicsConfig): boolean {
  const pAx = kin.primaryAxis ?? (kin.topology === '5-axis-ac-trunnion' || kin.topology === '5-axis-ab-head-head' || kin.topology === '4-axis-a' ? 'A' : kin.topology === '4-axis-c' ? 'C' : 'B');
  const sAx = kin.secondaryAxis ?? (kin.topology === '5-axis-ab-head-head' ? 'B' : kin.topology.startsWith('5-axis') ? 'C' : undefined);
  const get = (ax?: 'A' | 'B' | 'C'): number | undefined => (ax === 'A' ? rot.aDeg : ax === 'B' ? rot.bDeg : ax === 'C' ? rot.cDeg : undefined);
  const pv = get(pAx), sv = get(sAx);
  if (pv !== undefined && kin.primaryLimitsDeg !== undefined && (pv < kin.primaryLimitsDeg[0] - 1e-4 || pv > kin.primaryLimitsDeg[1] + 1e-4)) return false;
  if (sv !== undefined && kin.secondaryLimitsDeg !== undefined && (sv < kin.secondaryLimitsDeg[0] - 1e-4 || sv > kin.secondaryLimitsDeg[1] + 1e-4)) return false;
  return true;
}

interface ExpectedTarget {
  readonly kind: 'rapid' | 'linear' | 'arc-cw' | 'arc-ccw' | 'drill';
  readonly startWcsMm: Vec3;
  readonly tipWcsMm: Vec3;
  readonly midWcsMm?: Vec3 | undefined;
  readonly arc?: { readonly c: Vec3; readonly r: number; readonly u: Vec3; readonly v: Vec3; readonly w: Vec3 } | undefined;
  readonly axisWcs: Vec3;
}

function extractExpected(program: CamProgram): ExpectedTarget[] {
  const out: ExpectedTarget[] = [];
  let cur: Vec3 = [0, 0, program.setup.clearanceZMm];
  let wpO: Vec3 | null = null, wpM: M3 | null = null, wpZ: Vec3 = [0, 0, 1];
  const toWcs = (p: Vec3): Vec3 => (wpO !== null && wpM !== null ? (() => { const r = mv(wpM, p); return [wpO[0] + r[0], wpO[1] + r[1], wpO[2] + r[2]]; })() : p);
  const dirWcs = (d: Vec3): Vec3 => (wpM !== null ? norm3(mv(wpM, d)) : d);

  for (const op of program.operations) {
    for (const m of op.moves) {
      if (m.kind === 'workplane') {
        if (m.mode === 'activate') {
          wpO = m.originMm;
          wpM = [m.xAxis[0], m.yAxis[0], m.zAxis[0], m.xAxis[1], m.yAxis[1], m.zAxis[1], m.xAxis[2], m.yAxis[2], m.zAxis[2]];
          wpZ = norm3(m.zAxis);
        } else { wpO = null; wpM = null; wpZ = [0, 0, 1]; }
      } else if (m.kind === 'rapid' || m.kind === 'linear') {
        out.push({ kind: m.kind, startWcsMm: toWcs(cur), tipWcsMm: toWcs(m.target), axisWcs: wpM !== null ? wpZ : m.toolAxis !== undefined ? norm3(m.toolAxis) : wpZ });
        cur = m.target;
      } else if (m.kind === 'arc-cw' || m.kind === 'arc-ccw') {
        const g = computeArcMoveGeometry(cur, m);
        const ma = g.startAngleRad + g.sweepAngleRad * 0.5;
        const ca = Math.cos(ma) * g.radiusMm, sa = Math.sin(ma) * g.radiusMm;
        const mid: Vec3 =
          m.plane === 'XY' ? [g.center[0] + ca, g.center[1] + sa, (cur[2] + m.target[2]) * 0.5]
          : m.plane === 'XZ' ? [g.center[0] + ca, (cur[1] + m.target[1]) * 0.5, g.center[2] + sa]
          : [(cur[0] + m.target[0]) * 0.5, g.center[1] + ca, g.center[2] + sa];
        const [lu, lv, lw]: [Vec3, Vec3, Vec3] =
          m.plane === 'XY' ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
          : m.plane === 'XZ' ? [[1, 0, 0], [0, 0, 1], [0, 1, 0]]
          : [[0, 1, 0], [0, 0, 1], [1, 0, 0]];
        out.push({
          kind: m.kind, startWcsMm: toWcs(cur), tipWcsMm: toWcs(m.target), midWcsMm: toWcs(mid),
          arc: { c: toWcs(g.center), r: g.radiusMm, u: dirWcs(lu), v: dirWcs(lv), w: dirWcs(lw) }, axisWcs: wpZ,
        });
        cur = m.target;
      } else if (m.kind === 'drill-cycle') {
        const rp: Vec3 = [m.target[0], m.target[1], m.retractZMm];
        out.push({ kind: 'drill', startWcsMm: toWcs(rp), tipWcsMm: toWcs(m.target), axisWcs: wpZ });
        cur = rp;
      }
    }
  }
  return out;
}

function verifyHpgl(program: CamProgram, output: PostProcessOutput): BackPlotVerificationReport {
  const parsed = parseHpgl(output.code, { unitsPerMm: 40 });
  const parseErrors = [...parsed.errors];
  const expSegs: [Vec2, Vec2][] = [], expPts: Vec2[] = [];
  for (const op of program.operations) {
    let pos: Vec3 = [0, 0, program.setup.clearanceZMm], hasPos = false;
    for (const m of op.moves) {
      if (m.kind === 'rapid') { pos = m.target; hasPos = true; }
      else if (m.kind === 'linear') {
        if (m.role !== 'plunge' && m.role !== 'ramp' && hasPos) {
          const a: Vec2 = [pos[0], pos[1]], b: Vec2 = [m.target[0], m.target[1]];
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-9) { expSegs.push([a, b]); expPts.push(a, b); }
        }
        pos = m.target; hasPos = true;
      } else if (m.kind === 'arc-cw' || m.kind === 'arc-ccw') {
        if (hasPos) {
          const g = computeArcMoveGeometry(pos, m);
          let prev: Vec2 = [pos[0], pos[1]]; expPts.push(prev);
          for (let s = 1; s <= 64; s += 1) {
            const ang = g.startAngleRad + (g.sweepAngleRad * s) / 64;
            const cur: Vec2 = [g.center[0] + Math.cos(ang) * g.radiusMm, g.center[1] + Math.sin(ang) * g.radiusMm];
            expSegs.push([prev, cur]); if (s === 64) expPts.push(cur); prev = cur;
          }
        }
        pos = m.target; hasPos = true;
      }
    }
  }
  const pSegs: [Vec2, Vec2][] = [], pPts: Vec2[] = [];
  for (const st of parsed.strokes) {
    for (let i = 0; i < st.pointsMm.length; i += 1) {
      const p = st.pointsMm[i]!; pPts.push(p);
      if (i > 0) pSegs.push([st.pointsMm[i - 1]!, p]);
    }
  }
  const ptSeg2 = (p: Vec2, a: Vec2, b: Vec2): number => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    if (l2 < 1e-18) return Math.hypot(p[0] - a[0], p[1] - a[1]);
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  };
  let maxTipErrorMm = 0;
  if (pPts.length === 0 && expPts.length > 0) { parseErrors.push('HPGL stream contains zero strokes.'); maxTipErrorMm = Infinity; }
  else {
    for (const pp of pPts) { let best = Infinity; for (const [a, b] of expSegs) { const d = ptSeg2(pp, a, b); if (d < best) best = d; } if (best > maxTipErrorMm) maxTipErrorMm = best; }
    for (const ep of expPts) { let best = Infinity; for (const [a, b] of pSegs) { const d = ptSeg2(ep, a, b); if (d < best) best = d; } if (best > maxTipErrorMm) maxTipErrorMm = best; }
  }
  const safetyChecks = {
    hasSafeStartupModalBlock: parsed.hasInit && parsed.hasAbsoluteMode,
    hasExplicitUnitLock: parsed.hasInit && parsed.unitsPerMm === 40,
    hasSafeZFirstRetractBeforeToolChange: parsed.hasInit && parsed.endsWithPenPark,
    hasCleanProgramEnd: parsed.endsWithPenPark,
    hasBalancedTcpcAndWorkplaneCancel: true,
    rotaryWithinLimits: true,
  };
  return {
    dialect: 'hpgl-plt',
    passed: parseErrors.length === 0 && pPts.length > 0 && maxTipErrorMm <= 0.025 && Object.values(safetyChecks).every(Boolean),
    parsedMotionCount: pPts.length, maxTipErrorMm, maxAxisErrorDeg: 0, maxArcRadiusErrorMm: 0, safetyChecks, parseErrors,
  };
}

interface ParsedMotion { readonly point: BackPlotReconstructedPoint; readonly arcMidWcsMm?: Vec3 | undefined; }

/** Independently parse emitted ISO/Klartext/HPGL output and verify against `CamProgram` (`C-07`). */
export function backPlotAndVerifyPostOutput(
  program: CamProgram,
  output: PostProcessOutput,
  options: PostProcessOptions,
): BackPlotVerificationReport {
  if (output.dialect === 'hpgl-plt') return verifyHpgl(program, output);
  const desc = DIALECT_DESCRIPTORS[output.dialect];
  const kin = resolveKin(program, options);
  const lines = output.code.split('\n');
  const parseErrors: string[] = [];

  let unitToMm = 1, hasExplicitUnitLock = false, hasSafeZFirstRetractBeforeToolChange = true;
  let hasBalancedTcpcAndWorkplaneCancel = true, rotaryWithinLimits = true;
  let sG90 = false, sG94 = false, sG17 = false, sG40 = false, sG49 = false, sG80 = false, sG911 = false, sDiamof = false;
  let sBegin = false, sCyc247 = false, sEndPgm = false, sM5 = false, sM9 = false, sEnd = false;
  let absMode = true, plane: 'XY' | 'XZ' | 'YZ' = 'XY', feedMode: 'G94' | 'G93' = 'G94';
  let tcpcActive = false, twpActive = false, zSafe = true, anyRot = false, usedNonTcpc = false;
  let twpO: Vec3 = [0, 0, 0], twpR: M3 = ID3;
  let pos: Vec3 = [0, 0, program.setup.clearanceZMm], rot: CamRotaryAnglesDeg = {};
  let hhCC: Vec2 = [0, 0], hhShift: Vec3 = [0, 0, 0], maxArcRadiusErrorMm = 0;
  const motions: ParsedMotion[] = [];

  const toWcs = (xyz: Vec3, r: CamRotaryAnglesDeg): { readonly tipWcsMm: Vec3; readonly toolAxisWcs: Vec3 } => {
    if (twpActive) {
      const p = mv(twpR, xyz);
      return { tipWcsMm: [twpO[0] + p[0], twpO[1] + p[1], twpO[2] + p[2]], toolAxisWcs: norm3(mv(twpR, [0, 0, 1])) };
    }
    if (kin.topology !== '3-axis' && anyRot && !tcpcActive) usedNonTcpc = true;
    return independentFk(xyz, r, kin, tcpcActive);
  };

  for (let i = 0; i < lines.length; i += 1) {
    const ln = i + 1;
    const raw = lines[i]!.trim();
    if (raw.length === 0 || raw === '%') continue;

    if (desc.syntax === 'heidenhain') {
      const st = raw.replace(/^\d+\s+/, '').trim();
      if (st.startsWith(';')) continue;
      if (st.startsWith('BEGIN PGM')) { sBegin = true; if (/\bMM$/.test(st)) { unitToMm = 1; hasExplicitUnitLock = true; } else if (/\bINCH$/.test(st)) { unitToMm = MM_PER_IN; hasExplicitUnitLock = true; } continue; }
      if (st.startsWith('END PGM')) { sEndPgm = true; continue; }
      if (st.startsWith('CYCL DEF 247')) { sCyc247 = true; continue; }
      if (st.startsWith('CYCL DEF 7.0')) { hhShift = [0, 0, 0]; continue; }
      if (st.startsWith('CYCL DEF 7.')) {
        const xm = /X([+-]?\d+(?:\.\d+)?)/.exec(st), ym = /Y([+-]?\d+(?:\.\d+)?)/.exec(st), zm = /Z([+-]?\d+(?:\.\d+)?)/.exec(st);
        hhShift = [xm ? Number(xm[1]) * unitToMm : hhShift[0], ym ? Number(ym[1]) * unitToMm : hhShift[1], zm ? Number(zm[1]) * unitToMm : hhShift[2]];
        continue;
      }
      if (st.startsWith('PLANE SPATIAL')) {
        if (!zSafe) { hasSafeZFirstRetractBeforeToolChange = false; parseErrors.push(`L${String(ln)}: PLANE SPATIAL without Z retract.`); }
        const a = /SPA([+-]?\d+(?:\.\d+)?)/.exec(st), b = /SPB([+-]?\d+(?:\.\d+)?)/.exec(st), c = /SPC([+-]?\d+(?:\.\d+)?)/.exec(st);
        if (!a || !b || !c) { parseErrors.push(`L${String(ln)}: Bad PLANE SPATIAL.`); continue; }
        twpO = hhShift; twpR = mMul(mMul(rx(Number(a[1]) * D2R), ry(Number(b[1]) * D2R)), rz(Number(c[1]) * D2R)); twpActive = true; continue;
      }
      if (st.startsWith('PLANE RESET')) { if (tcpcActive) hasBalancedTcpcAndWorkplaneCancel = false; twpActive = false; twpR = ID3; twpO = [0, 0, 0]; continue; }
      if (st === 'M128' || st.startsWith('FUNCTION TCPM')) { tcpcActive = true; continue; }
      if (st === 'M129' || st.startsWith('FUNCTION RESET TCPM')) { tcpcActive = false; continue; }
      if (st.startsWith('TOOL CALL')) {
        if (!zSafe) { hasSafeZFirstRetractBeforeToolChange = false; parseErrors.push(`L${String(ln)}: TOOL CALL without Z retract.`); }
        if (tcpcActive || twpActive) { hasBalancedTcpcAndWorkplaneCancel = false; parseErrors.push(`L${String(ln)}: TOOL CALL while TCPM/PLANE active.`); }
        continue;
      }
      if (/\bM5\b/.test(st)) sM5 = true;
      if (/\bM9\b/.test(st)) sM9 = true;
      if (/\bM30\b/.test(st)) { if (!zSafe) hasSafeZFirstRetractBeforeToolChange = false; if (tcpcActive || twpActive) hasBalancedTcpcAndWorkplaneCancel = false; sEnd = true; continue; }
      if (st.startsWith('CC ')) {
        const xm = /X([+-]?\d+(?:\.\d+)?)/.exec(st), ym = /Y([+-]?\d+(?:\.\d+)?)/.exec(st);
        if (xm && ym) hhCC = [Number(xm[1]) * unitToMm, Number(ym[1]) * unitToMm];
        continue;
      }
      if (st.startsWith('C ') || st.startsWith('CP ')) {
        const cw = st.includes('DR-');
        let nx = pos[0], ny = pos[1], nz = pos[2];
        const r0 = Math.hypot(pos[0] - hhCC[0], pos[1] - hhCC[1]);
        const a0 = Math.atan2(pos[1] - hhCC[1], pos[0] - hhCC[0]);
        if (st.startsWith('CP ')) {
          const ipa = /IPA([+-]?\d+(?:\.\d+)?)/.exec(st), iz = /IZ([+-]?\d+(?:\.\d+)?)/.exec(st);
          const sw = (ipa ? Number(ipa[1]) : 0) * D2R;
          nx = hhCC[0] + Math.cos(a0 + sw) * r0; ny = hhCC[1] + Math.sin(a0 + sw) * r0; nz = pos[2] + (iz ? Number(iz[1]) * unitToMm : 0);
        } else {
          const xm = /X([+-]?\d+(?:\.\d+)?)/.exec(st), ym = /Y([+-]?\d+(?:\.\d+)?)/.exec(st);
          if (xm) nx = Number(xm[1]) * unitToMm; if (ym) ny = Number(ym[1]) * unitToMm;
        }
        maxArcRadiusErrorMm = Math.max(maxArcRadiusErrorMm, Math.abs(r0 - Math.hypot(nx - hhCC[0], ny - hhCC[1])));
        let sw = Math.atan2(ny - hhCC[1], nx - hhCC[0]) - a0;
        if (cw) { while (sw >= -1e-9) sw -= 2 * Math.PI; } else { while (sw <= 1e-9) sw += 2 * Math.PI; }
        const endL: Vec3 = [nx, ny, nz], midL: Vec3 = [hhCC[0] + Math.cos(a0 + sw * 0.5) * r0, hhCC[1] + Math.sin(a0 + sw * 0.5) * r0, (pos[2] + nz) * 0.5];
        const fkE = toWcs(endL, rot), fkM = toWcs(midL, rot);
        motions.push({ point: { lineNumber: ln, motionKind: cw ? 'arc-cw' : 'arc-ccw', tipWcsMm: fkE.tipWcsMm, toolAxisWcs: fkE.toolAxisWcs, feedMode: 'G94', tcpcActive, workplaneActive: twpActive }, arcMidWcsMm: fkM.tipWcsMm });
        pos = endL; zSafe = false; continue;
      }
      if (st.startsWith('L ')) {
        if (st.includes('M91')) { zSafe = true; continue; }
        const gNum = (ch: string): number | undefined => { const m = new RegExp(`${ch}([+-]?\\d+(?:\\.\\d+)?)`).exec(st); return m ? Number(m[1]) : undefined; };
        const xv = gNum('X'), yv = gNum('Y'), zv = gNum('Z'), av = gNum('A'), bv = gNum('B'), cv = gNum('C');
        if (av !== undefined || bv !== undefined || cv !== undefined) {
          anyRot = true; rot = { aDeg: av ?? rot.aDeg, bDeg: bv ?? rot.bDeg, cDeg: cv ?? rot.cDeg };
          if (!rotaryInBounds(rot, kin)) rotaryWithinLimits = false;
        }
        const rapid = st.includes('FMAX');
        const np: Vec3 = [xv !== undefined ? xv * unitToMm : pos[0], yv !== undefined ? yv * unitToMm : pos[1], zv !== undefined ? zv * unitToMm : pos[2]];
        if (rapid && xv === undefined && yv === undefined && zv !== undefined && np[2] >= program.setup.clearanceZMm - 1e-3) { zSafe = true; pos = np; continue; }
        zSafe = false;
        const fk = toWcs(np, rot);
        motions.push({ point: { lineNumber: ln, motionKind: rapid ? 'rapid' : 'linear', tipWcsMm: fk.tipWcsMm, toolAxisWcs: fk.toolAxisWcs, feedMode: 'G94', tcpcActive, workplaneActive: twpActive } });
        pos = np;
      }
      continue;
    }

    // --- ISO G-code family ---
    if (desc.dialect === 'grbl' && raw.startsWith('(MSG, Tool')) {
      if (!zSafe) { hasSafeZFirstRetractBeforeToolChange = false; parseErrors.push(`L${String(ln)}: GRBL tool prompt without Z retract.`); }
      continue;
    }
    const nc = (desc.commentStyle === 'paren' ? raw.replace(/\([^)]*\)/g, '') : raw).replace(/;.*$/, '').trim();
    if (nc.length === 0 || /^O\d+/.test(nc)) continue;
    if (nc === 'DIAMOF') { sDiamof = true; continue; }
    if (nc.startsWith('CYCLE832(')) continue;
    if (nc === 'TRAORI') { tcpcActive = true; continue; }
    if (nc === 'TRAFOOF') { tcpcActive = false; continue; }
    if (nc === 'CYCLE800()') { if (tcpcActive) hasBalancedTcpcAndWorkplaneCancel = false; twpActive = false; twpR = ID3; twpO = [0, 0, 0]; continue; }
    if (nc.startsWith('CYCLE800(')) {
      if (!zSafe) { hasSafeZFirstRetractBeforeToolChange = false; parseErrors.push(`L${String(ln)}: CYCLE800 without Z retract.`); }
      const args = nc.slice(9, nc.lastIndexOf(')')).split(',').map((s) => s.trim());
      if (args.length >= 10) {
        twpO = [Number(args[4]) * unitToMm, Number(args[5]) * unitToMm, Number(args[6]) * unitToMm];
        twpR = mMul(mMul(rx(Number(args[7]) * D2R), ry(Number(args[8]) * D2R)), rz(Number(args[9]) * D2R));
        twpActive = true;
      } else parseErrors.push(`L${String(ln)}: Bad CYCLE800.`);
      continue;
    }
    if (nc.startsWith('SUPA ')) { zSafe = true; continue; }
    if (/^T="[^"]+"\s+M0?6/.test(nc)) {
      if (!zSafe) { hasSafeZFirstRetractBeforeToolChange = false; parseErrors.push(`L${String(ln)}: Siemens M6 without Z retract.`); }
      if (tcpcActive || twpActive || feedMode === 'G93') { hasBalancedTcpcAndWorkplaneCancel = false; parseErrors.push(`L${String(ln)}: Siemens M6 with active modal.`); }
      continue;
    }

    const gCodes: number[] = [], mCodes: number[] = [], params = new Map<string, number>();
    const re = /([A-Z])([+-]?\d+(?:\.\d+)?|\.\d+)/g;
    let tok: RegExpExecArray | null, wordCount = 0;
    while ((tok = re.exec(nc)) !== null) {
      wordCount += 1;
      const l = tok[1]!, v = Number(tok[2]);
      if (l === 'G') gCodes.push(v); else if (l === 'M') mCodes.push(v); else if (l !== 'N') params.set(l, v);
    }
    if (wordCount === 0) { parseErrors.push(`L${String(ln)}: Unparseable "${nc}".`); continue; }

    if (desc.dialect === 'grbl') {
      if (gCodes.some((g) => g === 40 || g === 43 || g === 49 || g === 80 || g === 68.2 || g === 234 || g === 43.4) || mCodes.includes(6)) {
        parseErrors.push(`L${String(ln)}: Unsupported GRBL modal in "${nc}".`);
      }
    }
    for (const g of gCodes) {
      if (g === 90) { absMode = true; sG90 = true; } else if (g === 91) absMode = false;
      else if (g === 91.1) sG911 = true; else if (g === 94) { feedMode = 'G94'; sG94 = true; } else if (g === 93) feedMode = 'G93';
      else if (g === 17) { plane = 'XY'; sG17 = true; } else if (g === 18) plane = 'XZ'; else if (g === 19) plane = 'YZ';
      else if (g === 40) sG40 = true; else if (g === 49) { tcpcActive = false; sG49 = true; } else if (g === 80) sG80 = true;
      else if (g === 21 || g === 71) { unitToMm = 1; hasExplicitUnitLock = true; }
      else if (g === 20 || g === 70) { unitToMm = MM_PER_IN; hasExplicitUnitLock = true; }
      else if (g === 234 || g === 43.4) tcpcActive = true;
      else if (g === 254 && !zSafe) { hasSafeZFirstRetractBeforeToolChange = false; parseErrors.push(`L${String(ln)}: G254 without Z retract.`); }
      else if (g === 68.2) {
        if (!zSafe) { hasSafeZFirstRetractBeforeToolChange = false; parseErrors.push(`L${String(ln)}: G68.2 without Z retract.`); }
        twpO = [(params.get('X') ?? 0) * unitToMm, (params.get('Y') ?? 0) * unitToMm, (params.get('Z') ?? 0) * unitToMm];
        twpR = mMul(mMul(rz((params.get('I') ?? 0) * D2R), ry((params.get('J') ?? 0) * D2R)), rz((params.get('K') ?? 0) * D2R));
        twpActive = true;
      } else if (g === 69) { if (tcpcActive) hasBalancedTcpcAndWorkplaneCancel = false; twpActive = false; twpR = ID3; twpO = [0, 0, 0]; }
    }
    if (gCodes.includes(53) || gCodes.includes(28)) { if (params.has('Z') && !params.has('X') && !params.has('Y')) zSafe = true; continue; }
    if (gCodes.some((g) => g === 68.2 || g === 53.1 || g === 254 || g === 255 || g === 69 || g === 4 || g === 187 || g === 64 || g === 5.1)) continue;
    if (mCodes.includes(6)) {
      if (!zSafe) { hasSafeZFirstRetractBeforeToolChange = false; parseErrors.push(`L${String(ln)}: M6 without Z retract.`); }
      if (tcpcActive || twpActive || feedMode === 'G93') { hasBalancedTcpcAndWorkplaneCancel = false; parseErrors.push(`L${String(ln)}: M6 with active modal.`); }
      continue;
    }
    if (mCodes.includes(5)) sM5 = true;
    if (mCodes.includes(9)) sM9 = true;
    if (mCodes.includes(30) || mCodes.includes(2)) {
      if (!zSafe) { hasSafeZFirstRetractBeforeToolChange = false; parseErrors.push(`L${String(ln)}: Program end without Z retract.`); }
      if (tcpcActive || twpActive || feedMode === 'G93') { hasBalancedTcpcAndWorkplaneCancel = false; parseErrors.push(`L${String(ln)}: Program end with active modal.`); }
      sEnd = true; continue;
    }
    const mg = gCodes.find((g) => g === 0 || g === 1 || g === 2 || g === 3 || g === 73 || g === 81 || g === 82 || g === 83 || g === 84 || g === 85);
    if (mg === undefined) continue;
    if (!absMode) parseErrors.push(`L${String(ln)}: Motion while G91 active.`);
    if (params.has('A') || params.has('B') || params.has('C')) {
      anyRot = true;
      rot = { aDeg: params.get('A') ?? rot.aDeg, bDeg: params.get('B') ?? rot.bDeg, cDeg: params.get('C') ?? rot.cDeg };
      if (!rotaryInBounds(rot, kin)) rotaryWithinLimits = false;
    }
    if (!params.has('X') && !params.has('Y') && !params.has('Z')) continue;
    if (mg === 1 && feedMode === 'G93') {
      const f = params.get('F');
      if (f === undefined || f < 0.01 - 1e-6 || f > 9999.999 + 1e-6) parseErrors.push(`L${String(ln)}: Invalid/missing G93 F (${String(f)}).`);
    }
    const np: Vec3 = [
      params.has('X') ? params.get('X')! * unitToMm : pos[0],
      params.has('Y') ? params.get('Y')! * unitToMm : pos[1],
      params.has('Z') ? params.get('Z')! * unitToMm : pos[2],
    ];
    if (mg === 0 && !params.has('X') && !params.has('Y') && params.has('Z') && np[2] >= program.setup.clearanceZMm - 1e-3) {
      zSafe = true; pos = np; continue;
    }
    zSafe = false;
    if (mg === 0 || mg === 1) {
      const fk = toWcs(np, rot);
      motions.push({ point: { lineNumber: ln, motionKind: mg === 0 ? 'rapid' : 'linear', tipWcsMm: fk.tipWcsMm, toolAxisWcs: fk.toolAxisWcs, feedMode, tcpcActive, workplaneActive: twpActive } });
      pos = np;
    } else if (mg === 2 || mg === 3) {
      if (params.has('R') && !params.has('I') && !params.has('J') && !params.has('K')) parseErrors.push(`L${String(ln)}: Forbidden R-word arc.`);
      const cx = pos[0] + (params.get('I') ?? 0) * unitToMm, cy = pos[1] + (params.get('J') ?? 0) * unitToMm, cz = pos[2] + (params.get('K') ?? 0) * unitToMm;
      const u0 = plane === 'YZ' ? pos[1] - cy : pos[0] - cx, v0 = plane === 'XY' ? pos[1] - cy : pos[2] - cz;
      const u1 = plane === 'YZ' ? np[1] - cy : np[0] - cx, v1 = plane === 'XY' ? np[1] - cy : np[2] - cz;
      const r0 = Math.hypot(u0, v0), r1 = Math.hypot(u1, v1);
      maxArcRadiusErrorMm = Math.max(maxArcRadiusErrorMm, Math.abs(r0 - r1));
      const a0 = Math.atan2(v0, u0);
      let sw = Math.atan2(v1, u1) - a0;
      if (mg === 2) { while (sw >= -1e-9) sw -= 2 * Math.PI; } else { while (sw <= 1e-9) sw += 2 * Math.PI; }
      const ma = a0 + sw * 0.5;
      const midL: Vec3 =
        plane === 'XY' ? [cx + Math.cos(ma) * r0, cy + Math.sin(ma) * r0, (pos[2] + np[2]) * 0.5]
        : plane === 'XZ' ? [cx + Math.cos(ma) * r0, (pos[1] + np[1]) * 0.5, cz + Math.sin(ma) * r0]
        : [(pos[0] + np[0]) * 0.5, cy + Math.cos(ma) * r0, cz + Math.sin(ma) * r0];
      const fkE = toWcs(np, rot), fkM = toWcs(midL, rot);
      motions.push({ point: { lineNumber: ln, motionKind: mg === 2 ? 'arc-cw' : 'arc-ccw', tipWcsMm: fkE.tipWcsMm, toolAxisWcs: fkE.toolAxisWcs, feedMode, tcpcActive, workplaneActive: twpActive }, arcMidWcsMm: fkM.tipWcsMm });
      pos = np;
    } else {
      const fk = toWcs(np, rot);
      motions.push({ point: { lineNumber: ln, motionKind: 'drill', tipWcsMm: fk.tipWcsMm, toolAxisWcs: fk.toolAxisWcs, feedMode, tcpcActive, workplaneActive: twpActive } });
      pos = [np[0], np[1], params.has('R') ? params.get('R')! * unitToMm : pos[2]];
    }
  }

  const hasSafeStartupModalBlock =
    desc.syntax === 'heidenhain' ? sBegin && sCyc247
    : desc.dialect === 'grbl' ? sG90 && sG94 && sG17
    : desc.dialect === 'mach3-4' ? sG90 && sG94 && sG911 && sG17 && sG40 && sG49 && sG80
    : desc.dialect === 'siemens-sinumerik' ? sG90 && sG94 && sG17 && sG40 && sDiamof
    : sG90 && sG94 && sG17 && sG40 && sG49 && sG80;
  const hasCleanProgramEnd = desc.syntax === 'heidenhain' ? sM5 && sM9 && sEnd && sEndPgm : sM5 && sM9 && sEnd;

  const expected = extractExpected(program);
  let maxTipErrorMm = 0, maxAxisErrorDeg = 0;
  if (motions.length === 0 && expected.length > 0) { parseErrors.push('No motions reconstructed.'); maxTipErrorMm = Infinity; }
  else {
    let cursor = 0;
    for (const exp of expected) {
      let bestT = Infinity, bestA = Infinity, bestJ = cursor;
      for (let j = cursor; j < Math.min(motions.length, cursor + 800); j += 1) {
        const pm = motions[j]!;
        const te = dist3(pm.point.tipWcsMm, exp.tipWcsMm), ae = angDeg(pm.point.toolAxisWcs, exp.axisWcs);
        if (te < bestT) { bestT = te; bestA = ae; bestJ = j; }
        if (te <= 1e-4 && ae <= 1e-3) break;
      }
      if (bestT > maxTipErrorMm) maxTipErrorMm = bestT;
      if (bestA > maxAxisErrorDeg) maxAxisErrorDeg = bestA;
      if (exp.midWcsMm !== undefined && motions[bestJ]?.arcMidWcsMm !== undefined) {
        const me = dist3(motions[bestJ]!.arcMidWcsMm!, exp.midWcsMm);
        if (me > maxTipErrorMm) maxTipErrorMm = me;
      }
      cursor = Math.min(motions.length - 1, bestJ);
    }
    for (const pm of motions) {
      if (pm.point.motionKind === 'rapid') continue;
      let best = Infinity;
      for (const exp of expected) {
        best = Math.min(best, dist3(pm.point.tipWcsMm, exp.tipWcsMm));
        if (exp.kind === 'linear' || exp.kind === 'drill') best = Math.min(best, ptSeg3(pm.point.tipWcsMm, exp.startWcsMm, exp.tipWcsMm));
        else if (exp.arc !== undefined) {
          const d: Vec3 = [pm.point.tipWcsMm[0] - exp.arc.c[0], pm.point.tipWcsMm[1] - exp.arc.c[1], pm.point.tipWcsMm[2] - exp.arc.c[2]];
          const du = d[0] * exp.arc.u[0] + d[1] * exp.arc.u[1] + d[2] * exp.arc.u[2];
          const dv = d[0] * exp.arc.v[0] + d[1] * exp.arc.v[1] + d[2] * exp.arc.v[2];
          const dw = d[0] * exp.arc.w[0] + d[1] * exp.arc.w[1] + d[2] * exp.arc.w[2];
          const sW = (exp.startWcsMm[0] - exp.arc.c[0]) * exp.arc.w[0] + (exp.startWcsMm[1] - exp.arc.c[1]) * exp.arc.w[1] + (exp.startWcsMm[2] - exp.arc.c[2]) * exp.arc.w[2];
          const eW = (exp.tipWcsMm[0] - exp.arc.c[0]) * exp.arc.w[0] + (exp.tipWcsMm[1] - exp.arc.c[1]) * exp.arc.w[1] + (exp.tipWcsMm[2] - exp.arc.c[2]) * exp.arc.w[2];
          const wErr = dw < Math.min(sW, eW) ? Math.min(sW, eW) - dw : dw > Math.max(sW, eW) ? dw - Math.max(sW, eW) : 0;
          best = Math.min(best, Math.hypot(Math.abs(Math.hypot(du, dv) - exp.arc.r), wErr));
        }
        if (best <= 1e-4) break;
      }
      if (best > maxTipErrorMm) maxTipErrorMm = best;
    }
  }

  const safetyChecks = {
    hasSafeStartupModalBlock, hasExplicitUnitLock, hasSafeZFirstRetractBeforeToolChange,
    hasCleanProgramEnd, hasBalancedTcpcAndWorkplaneCancel, rotaryWithinLimits,
  };
  const baseTipLimit = usedNonTcpc ? 1e-3 : 1e-4;
  const tipLimit = unitToMm > 1 ? Math.max(baseTipLimit, 1e-4 * unitToMm) : baseTipLimit;
  const arcLimit = 1e-4 * unitToMm;
  return {
    dialect: output.dialect,
    passed: parseErrors.length === 0 && motions.length > 0 && maxTipErrorMm <= tipLimit && maxAxisErrorDeg <= 1e-3 && maxArcRadiusErrorMm <= arcLimit && Object.values(safetyChecks).every(Boolean),
    parsedMotionCount: motions.length, maxTipErrorMm, maxAxisErrorDeg, maxArcRadiusErrorMm, safetyChecks, parseErrors,
  };
}
