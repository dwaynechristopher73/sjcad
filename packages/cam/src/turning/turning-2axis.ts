/**
 * Headless 2-Axis Turning & Swiss-Type Lathe Kinematics Engine (`H-07` / `G-09`, `EQ-CAM-008`).
 *
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm` imports).
 * Implements:
 * - Constant Surface Speed (`G96`) with mandatory `G50` spindle RPM clamp (`computeCssSpindleRpm`)
 * - ISO 1832 Tool Nose Radius Compensation (`TNR`, virtual-tip quadrants `Q in {1..8}`) + analytic fillet checks (`computeTnrOffset`, `computeTnrFilletRadius`)
 * - ISO 68-1 / NIHS 06-10 / UTS 60-degree constant-chip-area multi-pass threading (`computeConstantChipAreaThreadPasses`)
 * - Monotone OD/ID roughing (`turn-od-rough`, `turn-id-rough`), facing (`turn-face`), analytic arc-preserving finish (`turn-od-finish`, `turn-id-finish`),
 *   grooving (`turn-od-groove`), blade-width-compensated parting (`turn-parting`), fixed-RPM threading (`turn-od-thread`),
 *   and Swiss sliding-headstock guide-bushing Z-zone sequencing (`computeSwissZones`, `generateTurningProgram`).
 */

import type { PrecisionProfileId } from '@sjcad/kernel';
import type { CamWcsOffset } from '../ir/cam-ir.js';
import { CamValidationError, type CamCoolantMode } from '../library/tool-library.js';
import {
  validateTurningProfile,
  validateTurningStock,
  validateTurningThreadSpec,
  validateTurningTool,
  type TurningGrooveSpec,
  type TurningMove,
  type TurningOperationKind,
  type TurningOperationResult,
  type TurningPartingSpec,
  type TurningProfile2D,
  type TurningProfileSegment,
  type TurningProgram,
  type TurningStockSpec,
  type TurningThreadSpec,
  type TurningTipQuadrant,
  type TurningToolSpec,
} from './turning-schema.js';

/** ISO 68-1 external thread practical radial cut depth factor: `(17/24) * (sqrt(3)/2) = 0.6134347...`. */
export const ISO_68_1_EXTERNAL_THREAD_DEPTH_FACTOR = (17 / 24) * (Math.sqrt(3) / 2);

const DEG2RAD = Math.PI / 180;
const EPS = 1e-9;

/** ISO 1832 virtual-tip shift `(sR, sZ)` from nose center to programmed tip (`Tip = Center + s * r_n`). */
const QUADRANT_TIP_SHIFT: Readonly<Record<TurningTipQuadrant, readonly [number, number]>> = {
  1: [1, 1],
  2: [1, -1],
  3: [-1, -1],
  4: [-1, 1],
  5: [0, 1],
  6: [1, 0],
  7: [0, -1],
  8: [-1, 0],
};

/** Return ISO 1832 virtual-tip shift `(sR, sZ)` for quadrant `Q in {1..8}`. */
export function getTurningQuadrantShift(tipQuadrant: TurningTipQuadrant): readonly [number, number] {
  const shift = QUADRANT_TIP_SHIFT[tipQuadrant];
  if (shift === undefined) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', `Invalid tipQuadrant ${String(tipQuadrant)}`, 'tipQuadrant');
  }
  return shift;
}

/**
 * Compute Constant Surface Speed (`G96`) spindle RPM clamped by mandatory `G50` `maxRpmClamp`:
 * `N(D) = min(maxRpmClamp, 1000 * Vc / (pi * D))` (`EQ-CAM-008`).
 */
export function computeCssSpindleRpm(
  vcMPerMin: number,
  diameterMm: number,
  maxRpmClamp: number,
): number {
  if (!Number.isFinite(vcMPerMin) || vcMPerMin <= 0) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', 'vcMPerMin must be > 0', 'vcMPerMin');
  }
  if (!Number.isFinite(diameterMm) || diameterMm <= 0) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', 'diameterMm must be > 0', 'diameterMm');
  }
  if (!Number.isFinite(maxRpmClamp) || maxRpmClamp <= 0) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', 'maxRpmClamp must be > 0', 'maxRpmClamp');
  }
  const uncapped = (1000 * vcMPerMin) / (Math.PI * diameterMm);
  return Math.min(maxRpmClamp, uncapped);
}

/**
 * Compute ISO 1832 Tool Nose Radius Compensation (`TNR`) virtual-tip offset `(dRMm, dZMm)`
 * for outward part surface normal angle `outwardNormalRad` (`0` = +R OD cylinder, `pi/2` = +Z front face).
 * For `Q = 3` (standard OD right-hand): `dR = r_n * (cos(alpha) - 1)`, `dZ = r_n * (sin(alpha) - 1)`.
 */
export function computeTnrOffset(
  noseRadiusMm: number,
  tipQuadrant: TurningTipQuadrant,
  outwardNormalRad: number,
): { readonly dRMm: number; readonly dZMm: number } {
  if (!Number.isFinite(noseRadiusMm) || noseRadiusMm < 0) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'noseRadiusMm must be >= 0', 'noseRadiusMm');
  }
  if (!Number.isFinite(outwardNormalRad)) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'outwardNormalRad must be finite', 'outwardNormalRad');
  }
  const [sR, sZ] = getTurningQuadrantShift(tipQuadrant);
  const dRMm = noseRadiusMm * (Math.cos(outwardNormalRad) + sR);
  const dZMm = noseRadiusMm * (Math.sin(outwardNormalRad) + sZ);
  return {
    dRMm: dRMm === 0 ? 0 : dRMm,
    dZMm: dZMm === 0 ? 0 : dZMm,
  };
}

/**
 * Compute analytic TNR-compensated fillet arc radius `R_f +/- r_n`.
 * Throws `CamValidationError('INVALID_TOOL_GEOMETRY')` whenever a concave shoulder fillet `R_f < r_n - 1e-6`.
 */
export function computeTnrFilletRadius(
  filletRadiusMm: number,
  noseRadiusMm: number,
  isConcave: boolean,
): number {
  if (!Number.isFinite(filletRadiusMm) || filletRadiusMm <= 0) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'filletRadiusMm must be > 0', 'filletRadiusMm');
  }
  if (!Number.isFinite(noseRadiusMm) || noseRadiusMm < 0) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'noseRadiusMm must be >= 0', 'noseRadiusMm');
  }
  if (isConcave) {
    if (filletRadiusMm < noseRadiusMm - 1e-6) {
      throw new CamValidationError(
        'INVALID_TOOL_GEOMETRY',
        `Concave fillet radius (${filletRadiusMm.toFixed(4)} mm) is smaller than tool nose radius (${noseRadiusMm.toFixed(4)} mm)`,
        'noseRadiusMm',
      );
    }
    return Math.max(0, filletRadiusMm - noseRadiusMm);
  }
  return filletRadiusMm + noseRadiusMm;
}

/** Single synchronized threading pass produced by `computeConstantChipAreaThreadPasses`. */
export interface TurningThreadPass {
  readonly passIndex: number;
  readonly isSpringPass: boolean;
  readonly cumulativeDepthMm: number;
  readonly incrementalDepthMm: number;
  readonly cutRadiusMm: number;
  readonly axialShiftZMm: number;
  readonly chipAreaMm2: number;
}

/**
 * Compute ISO 68-1 / NIHS 06-10 / UTS 60-degree constant-chip-area threading schedule (`EQ-CAM-008`):
 * `d_k = h_ext * sqrt(k / N)`, modified flank axial shift `dz_k = d_k * tan(infeedAngleDeg)`,
 * plus `>= 2` zero-infeed spring passes at `d = h_ext`.
 */
export function computeConstantChipAreaThreadPasses(
  spec: TurningThreadSpec,
): readonly TurningThreadPass[] {
  validateTurningThreadSpec(spec);
  const totalDepthMm = spec.threadDepthMm ?? ISO_68_1_EXTERNAL_THREAD_DEPTH_FACTOR * spec.pitchMm;
  const maxFirstPassDepth = Math.min(0.25 * spec.pitchMm, 0.25);
  const passCount =
    spec.passCount ?? Math.max(4, Math.ceil((totalDepthMm / Math.max(maxFirstPassDepth, 0.02)) ** 2));
  const springPassCount = spec.springPassCount ?? 2;
  const infeedAngleDeg = spec.infeedAngleDeg ?? 29.5;
  const tanBeta = Math.tan(infeedAngleDeg * DEG2RAD);
  const tan30 = Math.tan(30 * DEG2RAD);
  const majorRadiusMm = spec.majorDiameterMm / 2;

  const passes: TurningThreadPass[] = [];
  let prevDepth = 0;
  for (let k = 1; k <= passCount; k += 1) {
    const depth = totalDepthMm * Math.sqrt(k / passCount);
    const inc = depth - prevDepth;
    const chipAreaMm2 = (depth * depth - prevDepth * prevDepth) * tan30;
    passes.push({
      passIndex: k,
      isSpringPass: false,
      cumulativeDepthMm: depth,
      incrementalDepthMm: inc,
      cutRadiusMm: majorRadiusMm - depth,
      axialShiftZMm: depth * tanBeta,
      chipAreaMm2,
    });
    prevDepth = depth;
  }
  for (let s = 1; s <= springPassCount; s += 1) {
    passes.push({
      passIndex: passCount + s,
      isSpringPass: true,
      cumulativeDepthMm: totalDepthMm,
      incrementalDepthMm: 0,
      cutRadiusMm: majorRadiusMm - totalDepthMm,
      axialShiftZMm: totalDepthMm * tanBeta,
      chipAreaMm2: 0,
    });
  }
  return passes;
}

/** Sequential axial Z-zone used in Swiss-type guide-bushing machining (`L_zone <= 3 * D_stock`). */
export interface SwissMachiningZone {
  readonly zoneIndex: number;
  readonly zFrontMm: number;
  readonly zBackMm: number;
  readonly lengthMm: number;
}

/** Partition `[zBackMm, zFrontMm]` front-to-back into Swiss guide-bushing Z-zones `<= ratio * stockOdMm`. */
export function computeSwissZones(
  zFrontMm: number,
  zBackMm: number,
  stockOdMm: number,
  maxStickoutRatio = 3.0,
): readonly SwissMachiningZone[] {
  if (!Number.isFinite(zFrontMm) || !Number.isFinite(zBackMm) || zFrontMm <= zBackMm) {
    throw new CamValidationError('INVALID_SURFACE', 'zFrontMm must be > zBackMm', 'zBackMm');
  }
  if (!Number.isFinite(stockOdMm) || stockOdMm <= 0) {
    throw new CamValidationError('INVALID_STOCK', 'stockOdMm must be > 0', 'stockOdMm');
  }
  if (!Number.isFinite(maxStickoutRatio) || maxStickoutRatio <= 0) {
    throw new CamValidationError('INVALID_STOCK', 'maxStickoutRatio must be > 0', 'guideBushingMaxStickoutRatio');
  }
  const totalLen = zFrontMm - zBackMm;
  const maxZoneLen = maxStickoutRatio * stockOdMm;
  const count = Math.max(1, Math.ceil((totalLen - EPS) / maxZoneLen));
  const zones: SwissMachiningZone[] = [];
  for (let i = 0; i < count; i += 1) {
    const zf = zFrontMm - (totalLen * i) / count;
    const zb = i === count - 1 ? zBackMm : zFrontMm - (totalLen * (i + 1)) / count;
    zones.push({ zoneIndex: i, zFrontMm: zf, zBackMm: zb, lengthMm: zf - zb });
  }
  return zones;
}

/** Check whether angle `theta` lies on the directed arc sweep from `a0` to `a1` in `(Z, R)` plane. */
function isAngleOnArcSweep(theta: number, a0: number, a1: number, cwInXZ: boolean): boolean {
  const twoPi = 2 * Math.PI;
  const norm = (a: number): number => ((a % twoPi) + twoPi) % twoPi;
  const s0 = norm(a0);
  const s1 = norm(a1);
  const st = norm(theta);
  const span = norm(cwInXZ ? s0 - s1 : s1 - s0);
  const delta = norm(cwInXZ ? s0 - st : st - s0);
  return delta <= span + 1e-6 || twoPi - delta <= 1e-6;
}

/** Evaluate exact profile radius `R(zMm)` on a single `TurningProfileSegment` (returns `[]` if outside Z span). */
export function evaluateSegmentRadiiAtZ(seg: TurningProfileSegment, zMm: number): number[] {
  if (seg.kind === 'line') {
    const zMin = Math.min(seg.z0Mm, seg.z1Mm);
    const zMax = Math.max(seg.z0Mm, seg.z1Mm);
    if (zMm < zMin - 1e-7 || zMm > zMax + 1e-7) return [];
    const dz = seg.z1Mm - seg.z0Mm;
    if (Math.abs(dz) <= 1e-9) return [seg.r0Mm, seg.r1Mm];
    const t = Math.max(0, Math.min(1, (zMm - seg.z0Mm) / dz));
    return [seg.r0Mm + t * (seg.r1Mm - seg.r0Mm)];
  }
  const dz = zMm - seg.centerZMm;
  const disc = seg.radiusMm * seg.radiusMm - dz * dz;
  if (disc < -1e-7) return [];
  const dr = Math.sqrt(Math.max(0, disc));
  const a0 = Math.atan2(seg.r0Mm - seg.centerRMm, seg.z0Mm - seg.centerZMm);
  const a1 = Math.atan2(seg.r1Mm - seg.centerRMm, seg.z1Mm - seg.centerZMm);
  const out: number[] = [];
  for (const rCand of dr > 1e-9 ? [seg.centerRMm - dr, seg.centerRMm + dr] : [seg.centerRMm]) {
    if (rCand < -1e-7) continue;
    const ang = Math.atan2(rCand - seg.centerRMm, dz);
    if (isAngleOnArcSweep(ang, a0, a1, seg.cwInXZ)) {
      out.push(Math.max(0, rCand));
    }
  }
  return out;
}

/** Evaluate exact outer (`'od'`) or inner (`'id'`) profile radius at axial coordinate `zMm`. */
export function evaluateTurningProfileRadiusAtZ(
  segments: readonly TurningProfileSegment[],
  zMm: number,
  mode: 'od' | 'id',
): number | null {
  let best: number | null = null;
  for (const seg of segments) {
    for (const r of evaluateSegmentRadiiAtZ(seg, zMm)) {
      if (best === null || (mode === 'od' ? r > best : r < best)) {
        best = r;
      }
    }
  }
  return best;
}

/** Clip profile segments to an axial Z window `[zWindowBack, zWindowFront]` (front-to-back). */
function clipSegmentsToZWindow(
  segments: readonly TurningProfileSegment[],
  zWindowFront: number,
  zWindowBack: number,
): TurningProfileSegment[] {
  const out: TurningProfileSegment[] = [];
  for (const seg of segments) {
    const segZMax = Math.max(seg.z0Mm, seg.z1Mm);
    const segZMin = Math.min(seg.z0Mm, seg.z1Mm);
    if (segZMin > zWindowFront + 1e-7 || segZMax < zWindowBack - 1e-7) continue;
    if (seg.kind === 'line') {
      const dz = seg.z1Mm - seg.z0Mm;
      if (Math.abs(dz) <= 1e-9) {
        if (seg.z0Mm <= zWindowFront + 1e-7 && seg.z0Mm >= zWindowBack - 1e-7) {
          out.push(seg);
        }
        continue;
      }
      const z0 = Math.max(zWindowBack, Math.min(zWindowFront, seg.z0Mm));
      const z1 = Math.max(zWindowBack, Math.min(zWindowFront, seg.z1Mm));
      if (Math.abs(z1 - z0) <= 1e-9) continue;
      const t0 = (z0 - seg.z0Mm) / dz;
      const t1 = (z1 - seg.z0Mm) / dz;
      out.push({
        kind: 'line',
        r0Mm: seg.r0Mm + t0 * (seg.r1Mm - seg.r0Mm),
        z0Mm: z0,
        r1Mm: seg.r0Mm + t1 * (seg.r1Mm - seg.r0Mm),
        z1Mm: z1,
      });
    } else if (segZMax <= zWindowFront + 1e-6 && segZMin >= zWindowBack - 1e-6) {
      out.push(seg);
    } else {
      // Sub-segment an arc spanning a Swiss zone boundary using exact circle intersection at window Z
      const z0 = Math.max(zWindowBack, Math.min(zWindowFront, seg.z0Mm));
      const z1 = Math.max(zWindowBack, Math.min(zWindowFront, seg.z1Mm));
      const r0s = evaluateSegmentRadiiAtZ(seg, z0);
      const r1s = evaluateSegmentRadiiAtZ(seg, z1);
      if (r0s.length > 0 && r1s.length > 0 && Math.hypot(r1s[0]! - r0s[0]!, z1 - z0) > 1e-7) {
        out.push({
          kind: 'arc',
          r0Mm: r0s[0]!,
          z0Mm: z0,
          r1Mm: r1s[0]!,
          z1Mm: z1,
          centerRMm: seg.centerRMm,
          centerZMm: seg.centerZMm,
          radiusMm: seg.radiusMm,
          cwInXZ: seg.cwInXZ,
        });
      }
    }
  }
  return out;
}

/**
 * Filter non-monotone OD undercut pockets (e.g. grooves) into a safe monotone front-to-back envelope
 * where radius never decreases as Z moves toward the chuck (`R(z)` non-decreasing as `z` decreases).
 */
function buildMonotoneTurningSegments(
  segments: readonly TurningProfileSegment[],
  mode: 'od' | 'id',
): { readonly segments: readonly TurningProfileSegment[]; readonly undercutGuarded: boolean } {
  let undercutGuarded = false;
  let runningR = mode === 'od' ? 0 : Infinity;
  const out: TurningProfileSegment[] = [];

  for (const seg of segments) {
    if (mode === 'od') {
      if (seg.r0Mm < runningR - 1e-6 || seg.r1Mm < runningR - 1e-6) {
        undercutGuarded = true;
        // Bridge across the undercut/groove at runningR without plunging inward
        const rStart = Math.max(seg.r0Mm, runningR);
        const rEnd = Math.max(seg.r1Mm, runningR);
        if (Math.hypot(rEnd - rStart, seg.z1Mm - seg.z0Mm) > 1e-7) {
          out.push({ kind: 'line', r0Mm: rStart, z0Mm: seg.z0Mm, r1Mm: rEnd, z1Mm: seg.z1Mm });
        }
        runningR = Math.max(runningR, seg.r0Mm, seg.r1Mm);
        continue;
      }
      runningR = Math.max(runningR, seg.r0Mm, seg.r1Mm);
      out.push(seg);
    } else {
      if (seg.r0Mm > runningR + 1e-6 || seg.r1Mm > runningR + 1e-6) {
        undercutGuarded = true;
        const rStart = Math.min(seg.r0Mm, runningR);
        const rEnd = Math.min(seg.r1Mm, runningR);
        if (Math.hypot(rEnd - rStart, seg.z1Mm - seg.z0Mm) > 1e-7) {
          out.push({ kind: 'line', r0Mm: rStart, z0Mm: seg.z0Mm, r1Mm: rEnd, z1Mm: seg.z1Mm });
        }
        runningR = Math.min(runningR, seg.r0Mm, seg.r1Mm);
        continue;
      }
      runningR = Math.min(runningR, seg.r0Mm, seg.r1Mm);
      out.push(seg);
    }
  }
  return { segments: out, undercutGuarded };
}

/** Compute outward normal angle `alpha` (0 = +R, pi/2 = +Z) for a front-to-back line segment. */
function computeLineOutwardNormalRad(
  r0: number,
  z0: number,
  r1: number,
  z1: number,
  mode: 'od' | 'id',
): number {
  // Direction vector along front-to-back cut: (dR, dZ).
  // For OD (solid on -R / -Z side, cut goes toward -Z / +R), rotating (dR, dZ) by -90 deg in (R, Z) gives (+dZ, -dR)?
  // Check cylinder (dR=0, dZ=-1): outward normal must be (+1, 0) = (-dZ, +dR)!
  // Check front face (dR=+1, dZ=0): outward normal must be (0, +1) = (-dZ, +dR)!
  // Check 45° front chamfer (dR=+1, dZ=-1): (-dZ, +dR) = (+1, +1) -> alpha = +pi/4!
  // For ID (solid on +R side, cut goes toward -Z / -R), outward normal points into bore (-R, +Z) = (+dZ, -dR)!
  const dr = r1 - r0;
  const dz = z1 - z0;
  const nR = mode === 'od' ? -dz : dz;
  const nZ = mode === 'od' ? dr : -dr;
  return Math.atan2(nZ, nR);
}

/** Estimate total machining time in seconds from generated turning moves. */
function estimateMovesTimeSec(moves: readonly TurningMove[], fallbackRpm: number): number {
  let curR = 0;
  let curZ = 0;
  let activeVc: number | null = null;
  let activeClamp = fallbackRpm;
  let activeRpm = fallbackRpm;
  let totalSec = 0;

  for (const m of moves) {
    if (m.kind === 'spindle-css' && m.surfaceSpeedMPerMin !== undefined && m.maxRpmClamp !== undefined) {
      activeVc = m.surfaceSpeedMPerMin;
      activeClamp = m.maxRpmClamp;
    } else if (m.kind === 'spindle-rpm' && m.rpm !== undefined) {
      activeVc = null;
      activeRpm = m.rpm;
    } else if (m.rMm !== undefined || m.zMm !== undefined) {
      const nextR = m.rMm ?? curR;
      const nextZ = m.zMm ?? curZ;
      const dist = Math.hypot(nextR - curR, nextZ - curZ);
      if (m.kind === 'rapid') {
        totalSec += dist / 150; // ~9000 mm/min rapid
      } else {
        const avgD = Math.max(0.2, curR + nextR);
        const rpm = activeVc !== null ? computeCssSpindleRpm(activeVc, avgD, activeClamp) : activeRpm;
        const feedRev = m.pitchMm ?? m.feedMmPerRev ?? 0.08;
        const feedMmPerSec = Math.max(0.05, (rpm * feedRev) / 60);
        totalSec += dist / feedMmPerSec;
      }
      curR = nextR;
      curZ = nextZ;
    }
  }
  return Math.round(totalSec * 1000) / 1000;
}

/** Input parameters for generating a single 2-axis turning operation (`generateTurningOperation`). */
export interface TurningOperationRequest {
  readonly operationId: string;
  readonly name: string;
  readonly kind: TurningOperationKind;
  readonly tool: TurningToolSpec;
  readonly stock: TurningStockSpec;
  readonly profile: TurningProfile2D;
  readonly surfaceSpeedMPerMin?: number | undefined;
  readonly maxRpmClamp?: number | undefined;
  readonly fixedRpm?: number | undefined;
  readonly feedMmPerRev?: number | undefined;
  readonly depthOfCutMm?: number | undefined;
  readonly finishAllowanceRMm?: number | undefined;
  readonly finishAllowanceZMm?: number | undefined;
  readonly retractMm?: number | undefined;
  readonly coolant?: CamCoolantMode | undefined;
  readonly groove?: TurningGrooveSpec | undefined;
  readonly thread?: TurningThreadSpec | undefined;
  readonly parting?: TurningPartingSpec | undefined;
  readonly zWindowFrontMm?: number | undefined;
  readonly zWindowBackMm?: number | undefined;
  readonly swissZoneIndex?: number | undefined;
}

function assertPositiveParam(name: string, val: number): void {
  if (!Number.isFinite(val) || val <= 0) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', `${name} must be > 0`, name);
  }
}

function assertChuckSafe(zMm: number, stock: TurningStockSpec, context: string): void {
  if (zMm < stock.chuckClearanceZMm - 1e-6) {
    throw new CamValidationError(
      'KINEMATICS_LIMIT_EXCEEDED',
      `${context} Z (${zMm.toFixed(4)} mm) violates chuckClearanceZMm (${stock.chuckClearanceZMm.toFixed(4)} mm)`,
      'chuckClearanceZMm',
    );
  }
}

/** Generate analytic TNR-compensated finish contour moves along monotone OD or ID segments. */
function buildTnrFinishContour(
  segments: readonly TurningProfileSegment[],
  tool: TurningToolSpec,
  mode: 'od' | 'id',
  feedMmPerRev: number,
  stock: TurningStockSpec,
): TurningMove[] {
  const rNose = tool.noseRadiusMm;
  const [sR, sZ] = getTurningQuadrantShift(tool.tipQuadrant);
  interface OffsetSeg {
    readonly kind: 'line' | 'arc';
    r0: number;
    z0: number;
    r1: number;
    z1: number;
    cR?: number;
    cZ?: number;
    rad?: number;
    cwInXZ?: boolean;
    readonly origR0: number;
    readonly origZ0: number;
    readonly origR1: number;
    readonly origZ1: number;
  }

  const offsetSegs: OffsetSeg[] = [];
  for (const seg of segments) {
    if (seg.kind === 'line') {
      if (Math.hypot(seg.r1Mm - seg.r0Mm, seg.z1Mm - seg.z0Mm) <= EPS) continue;
      const alpha = computeLineOutwardNormalRad(seg.r0Mm, seg.z0Mm, seg.r1Mm, seg.z1Mm, mode);
      const { dRMm, dZMm } = computeTnrOffset(rNose, tool.tipQuadrant, alpha);
      offsetSegs.push({
        kind: 'line',
        r0: seg.r0Mm + dRMm,
        z0: seg.z0Mm + dZMm,
        r1: seg.r1Mm + dRMm,
        z1: seg.z1Mm + dZMm,
        origR0: seg.r0Mm,
        origZ0: seg.z0Mm,
        origR1: seg.r1Mm,
        origZ1: seg.z1Mm,
      });
    } else {
      // Determine whether the arc is concave (center on air side) or convex (center on solid side).
      // For OD: if arc is CW (`G02`, center toward +R/+Z air side), it's a concave shoulder fillet;
      // if arc is CCW (`G03`, center toward -R/-Z solid side), it's a convex corner fillet.
      // For ID: opposite!
      const isConcave = mode === 'od' ? seg.cwInXZ : !seg.cwInXZ;
      const newRadius = computeTnrFilletRadius(seg.radiusMm, rNose, isConcave);
      // Center of virtual-tip arc = center of nose-center arc shifted by (sR * rNose, sZ * rNose)
      const cR = seg.centerRMm + sR * rNose;
      const cZ = seg.centerZMm + sZ * rNose;
      if (newRadius <= 1e-6) {
        // Concave fillet with R_f === r_n collapses to exact tangent point (cR, cZ)
        offsetSegs.push({
          kind: 'line',
          r0: cR,
          z0: cZ,
          r1: cR,
          z1: cZ,
          origR0: seg.r0Mm,
          origZ0: seg.z0Mm,
          origR1: seg.r1Mm,
          origZ1: seg.z1Mm,
        });
        continue;
      }
      const scale = newRadius / seg.radiusMm;
      offsetSegs.push({
        kind: 'arc',
        r0: cR + (seg.r0Mm - seg.centerRMm) * scale,
        z0: cZ + (seg.z0Mm - seg.centerZMm) * scale,
        r1: cR + (seg.r1Mm - seg.centerRMm) * scale,
        z1: cZ + (seg.z1Mm - seg.centerZMm) * scale,
        cR,
        cZ,
        rad: newRadius,
        cwInXZ: seg.cwInXZ,
        origR0: seg.r0Mm,
        origZ0: seg.z0Mm,
        origR1: seg.r1Mm,
        origZ1: seg.z1Mm,
      });
    }
  }

  // Trim consecutive line-line concave intersections so nose circle never gouges sharp shoulders
  for (let i = 0; i < offsetSegs.length - 1; i += 1) {
    const a = offsetSegs[i]!;
    const b = offsetSegs[i + 1]!;
    if (a.kind !== 'line' || b.kind !== 'line') continue;
    const daR = a.r1 - a.r0;
    const daZ = a.z1 - a.z0;
    const dbR = b.r1 - b.r0;
    const dbZ = b.z1 - b.z0;
    const denom = daR * dbZ - daZ * dbR;
    if (Math.abs(denom) <= 1e-9) continue;
    // Check turn direction in (Z, R): for OD, concave turn bends toward +R/+Z (cross > 0 in (R, Z) => daR*dbZ - daZ*dbR < 0)
    // Compute exact line-line intersection of offset lines:
    const t = ((b.r0 - a.r0) * dbZ - (b.z0 - a.z0) * dbR) / denom;
    const u = ((b.r0 - a.r0) * daZ - (b.z0 - a.z0) * daR) / denom;
    // Concave corner has intersection lying BEFORE end of A (t <= 1 + eps) AND AFTER start of B (u >= -eps)
    if (t >= -1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) {
      const ixR = a.r0 + t * daR;
      const ixZ = a.z0 + t * daZ;
      a.r1 = ixR;
      a.z1 = ixZ;
      b.r0 = ixR;
      b.z0 = ixZ;
    }
  }

  const moves: TurningMove[] = [];
  for (let i = 0; i < offsetSegs.length; i += 1) {
    const seg = offsetSegs[i]!;
    const r0Clamped = Math.max(0, seg.r0);
    const r1Clamped = Math.max(0, seg.r1);
    assertChuckSafe(seg.z0, stock, 'Finish contour start');
    assertChuckSafe(seg.z1, stock, 'Finish contour end');

    if (i === 0) {
      moves.push({ kind: 'linear', rMm: r0Clamped, zMm: seg.z0, feedMmPerRev, role: 'approach' });
    } else {
      const prev = offsetSegs[i - 1]!;
      const gap = Math.hypot(r0Clamped - Math.max(0, prev.r1), seg.z0 - prev.z1);
      if (gap > 1e-6) {
        if (rNose > 1e-6 && Math.hypot(seg.origR0 - prev.origR1, seg.origZ0 - prev.origZ1) <= 1e-4) {
          // Convex sharp corner: roll nose arc centered at (origCorner + s*rNose) with radius rNose
          const cR = seg.origR0 + sR * rNose;
          const cZ = seg.origZ0 + sZ * rNose;
          const prevR = Math.max(0, prev.r1);
          const cwRoll = mode === 'id';
          moves.push({
            kind: cwRoll ? 'arc-cw' : 'arc-ccw',
            rMm: r0Clamped,
            zMm: seg.z0,
            centerOffsetRMm: cR - prevR,
            centerOffsetZMm: cZ - prev.z1,
            feedMmPerRev,
            role: 'finish',
          });
        } else {
          moves.push({ kind: 'linear', rMm: r0Clamped, zMm: seg.z0, feedMmPerRev, role: 'finish' });
        }
      }
    }

    if (seg.kind === 'line') {
      if (Math.hypot(r1Clamped - r0Clamped, seg.z1 - seg.z0) > 1e-7) {
        moves.push({ kind: 'linear', rMm: r1Clamped, zMm: seg.z1, feedMmPerRev, role: 'finish' });
      }
    } else if (seg.cR !== undefined && seg.cZ !== undefined) {
      moves.push({
        kind: seg.cwInXZ ? 'arc-cw' : 'arc-ccw',
        rMm: r1Clamped,
        zMm: seg.z1,
        centerOffsetRMm: seg.cR - r0Clamped,
        centerOffsetZMm: seg.cZ - seg.z0,
        feedMmPerRev,
        role: 'finish',
      });
    }
  }
  return moves;
}

/** Generate a single headless 2-axis turning operation IR (`EQ-CAM-008`). */
export function generateTurningOperation(req: TurningOperationRequest): TurningOperationResult {
  validateTurningTool(req.tool);
  validateTurningProfile(req.profile);
  validateTurningStock(req.stock, req.profile);

  const vc = req.surfaceSpeedMPerMin ?? 120;
  const maxRpm = req.maxRpmClamp ?? 4500;
  const feed = req.feedMmPerRev ?? (req.kind.includes('finish') ? 0.05 : 0.12);
  const doc = req.depthOfCutMm ?? Math.min(req.tool.maxCutDepthMm, 1.0);
  const uR = req.finishAllowanceRMm ?? 0.2;
  const uZ = req.finishAllowanceZMm ?? 0.1;
  const retract = req.retractMm ?? Math.min(1.0, Math.max(0.15, req.stock.stockOdMm * 0.08));
  const coolant: CamCoolantMode = req.coolant ?? 'flood';

  assertPositiveParam('surfaceSpeedMPerMin', vc);
  assertPositiveParam('maxRpmClamp', maxRpm);
  assertPositiveParam('feedMmPerRev', feed);
  assertPositiveParam('depthOfCutMm', doc);
  if (!Number.isFinite(uR) || uR < 0) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', 'finishAllowanceRMm must be >= 0', 'finishAllowanceRMm');
  }
  if (!Number.isFinite(uZ) || uZ < 0) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', 'finishAllowanceZMm must be >= 0', 'finishAllowanceZMm');
  }

  const stockR = req.stock.stockOdMm / 2;
  const stockIdR = (req.stock.stockIdMm ?? 0) / 2;
  const safeClearR = stockR + Math.max(1.0, retract);
  const safeFrontZ = req.profile.zFrontMm + req.stock.frontFaceAllowanceMm + Math.max(1.0, retract);
  const zWinFront = req.zWindowFrontMm ?? req.profile.zFrontMm;
  const zWinBack = req.zWindowBackMm ?? req.profile.zBackMm;
  const diagnostics: string[] = [];

  const moves: TurningMove[] = [
    { kind: 'comment', text: `OP ${req.operationId}: ${req.name} (${req.kind})` },
    {
      kind: 'tool-change',
      toolNumber: req.tool.toolNumber,
      offsetRegister: req.tool.offsetRegister,
      text: req.tool.name,
    },
  ];

  if (req.kind === 'turn-od-thread') {
    if (req.thread === undefined) {
      throw new CamValidationError('INVALID_OPERATION', 'thread spec is required for turn-od-thread', 'thread');
    }
    const threadSpec = req.thread;
    validateTurningThreadSpec(threadSpec);
    assertChuckSafe(threadSpec.zEndMm, req.stock, 'Thread zEndMm');
    const passes = computeConstantChipAreaThreadPasses(threadSpec);
    const totalDepthMm = threadSpec.threadDepthMm ?? ISO_68_1_EXTERNAL_THREAD_DEPTH_FACTOR * threadSpec.pitchMm;
    const majorRadiusMm = threadSpec.majorDiameterMm / 2;
    const springPassCount = threadSpec.springPassCount ?? 2;
    const threadRpm =
      req.fixedRpm ??
      Math.round(computeCssSpindleRpm(Math.min(vc, 60), threadSpec.majorDiameterMm, Math.min(maxRpm, 1800)));
    assertPositiveParam('fixedRpm', threadRpm);
    const leadIn = threadSpec.leadInMm ?? 2.5 * threadSpec.pitchMm;
    const clearR = majorRadiusMm + Math.max(0.5, retract);

    // MANDATORY: fixed RPM G97 ONLY during threading (NEVER G96!)
    moves.push({ kind: 'spindle-rpm', rpm: threadRpm });
    moves.push({ kind: 'coolant', coolant });
    moves.push({ kind: 'rapid', rMm: clearR, zMm: threadSpec.zStartMm + leadIn, role: 'approach' });

    for (const p of passes) {
      const zStartPass = threadSpec.zStartMm + leadIn - p.axialShiftZMm;
      moves.push({ kind: 'rapid', rMm: p.cutRadiusMm, zMm: zStartPass, role: 'approach' });
      moves.push({
        kind: 'thread-pass',
        rMm: p.cutRadiusMm,
        zMm: threadSpec.zEndMm,
        pitchMm: threadSpec.pitchMm,
        rpm: threadRpm,
        role: 'thread',
      });
      moves.push({ kind: 'rapid', rMm: clearR, zMm: threadSpec.zEndMm, role: 'retract' });
      moves.push({ kind: 'rapid', rMm: clearR, zMm: threadSpec.zStartMm + leadIn, role: 'retract' });
    }
    moves.push({ kind: 'coolant', coolant: 'off' });
    return {
      operationId: req.operationId,
      name: req.name,
      kind: req.kind,
      tool: req.tool,
      moves,
      estimatedTimeSec: estimateMovesTimeSec(moves, threadRpm),
      swissZoneIndex: req.swissZoneIndex,
      threadCycleMeta: {
        majorRadiusMm,
        minorRadiusMm: majorRadiusMm - totalDepthMm,
        totalDepthMm,
        firstCutDepthMm: passes[0]!.incrementalDepthMm,
        springPassCount,
        pitchMm: threadSpec.pitchMm,
        zStartMm: threadSpec.zStartMm,
        zEndMm: threadSpec.zEndMm,
        clearanceRadiusMm: clearR,
      },
      diagnostics,
    };
  }

  // Non-threading operations use CSS G96 with mandatory G50 clamp
  moves.push({ kind: 'spindle-css', surfaceSpeedMPerMin: vc, maxRpmClamp: maxRpm });
  moves.push({ kind: 'coolant', coolant });

  if (req.kind === 'turn-face') {
    const allowance = req.stock.frontFaceAllowanceMm;
    const zStart = req.profile.zFrontMm + allowance;
    const passCount = allowance > 1e-6 ? Math.max(1, Math.ceil((allowance - 1e-9) / doc)) : 1;
    const endR = Math.max(0, stockIdR);
    moves.push({ kind: 'rapid', rMm: safeClearR, zMm: safeFrontZ, role: 'approach' });
    for (let i = 1; i <= passCount; i += 1) {
      const zPass = i === passCount ? req.profile.zFrontMm : zStart - (allowance * i) / passCount;
      assertChuckSafe(zPass, req.stock, 'Face pass');
      moves.push({ kind: 'rapid', rMm: safeClearR, zMm: zPass, role: 'approach' });
      moves.push({ kind: 'linear', rMm: endR, zMm: zPass, feedMmPerRev: feed, role: 'rough' });
      moves.push({ kind: 'rapid', rMm: endR, zMm: zPass + retract, role: 'retract' });
      moves.push({ kind: 'rapid', rMm: safeClearR, zMm: zPass + retract, role: 'retract' });
    }
  } else if (req.kind === 'turn-od-rough') {
    const clipped = clipSegmentsToZWindow(req.profile.odSegments, zWinFront, zWinBack);
    const { segments: mono, undercutGuarded } = buildMonotoneTurningSegments(clipped, 'od');
    if (undercutGuarded) {
      diagnostics.push('Non-monotone OD undercut pocket guarded during roughing; finish/groove handles pocket.');
    }
    const axialSegs = mono.filter((s) => Math.abs(s.z1Mm - s.z0Mm) > 1e-6);
    const radiusSource = axialSegs.length > 0 ? axialSegs : mono;
    const minProfileR = radiusSource.reduce((acc, s) => Math.min(acc, s.r0Mm, s.r1Mm), stockR);
    const targetMinR = Math.min(stockR, minProfileR + uR);
    const radialRemove = Math.max(0, stockR - targetMinR);
    const passCount = radialRemove > 1e-6 ? Math.max(1, Math.ceil((radialRemove - 1e-9) / doc)) : 1;
    const zLead = zWinFront + retract;

    moves.push({ kind: 'rapid', rMm: safeClearR, zMm: Math.max(safeFrontZ, zLead), role: 'approach' });
    for (let i = 1; i <= passCount; i += 1) {
      const rPass = Math.max(targetMinR, stockR - (radialRemove * i) / passCount);
      // Scan front-to-back to locate the deepest Z where monotone profile radius + uR <= rPass
      const sampleCount = 64;
      let zStop = zWinFront;
      let runningMonoR = 0;
      for (let s = 0; s <= sampleCount; s += 1) {
        const zSample = zWinFront - ((zWinFront - zWinBack) * s) / sampleCount;
        const rHere = evaluateTurningProfileRadiusAtZ(mono, zSample, 'od');
        if (rHere !== null) runningMonoR = Math.max(runningMonoR, rHere);
        if (runningMonoR + uR <= rPass + 1e-6) {
          zStop = zSample;
        } else {
          break;
        }
      }
      // Preserve axial finish allowance uZ ahead of shoulder
      const zCutEnd = zStop > zWinBack + 1e-6 ? Math.min(zWinFront, zStop + uZ) : zWinBack;
      if (zWinFront - zCutEnd <= 1e-6) continue;
      assertChuckSafe(zCutEnd, req.stock, 'OD rough pass');
      moves.push({ kind: 'rapid', rMm: rPass, zMm: zLead, role: 'approach' });
      moves.push({ kind: 'linear', rMm: rPass, zMm: zCutEnd, feedMmPerRev: feed, role: 'rough' });
      // 45-degree chip-break retract
      moves.push({
        kind: 'linear',
        rMm: Math.min(safeClearR, rPass + retract),
        zMm: Math.min(zLead, zCutEnd + retract),
        feedMmPerRev: feed,
        role: 'retract',
      });
      moves.push({ kind: 'rapid', rMm: safeClearR, zMm: zLead, role: 'retract' });
    }
  } else if (req.kind === 'turn-od-finish') {
    const clipped = clipSegmentsToZWindow(req.profile.odSegments, zWinFront, zWinBack);
    const { segments: mono, undercutGuarded } = buildMonotoneTurningSegments(clipped, 'od');
    if (undercutGuarded) {
      diagnostics.push('Non-monotone OD undercut bridged during OD finish contour.');
    }
    const contour = buildTnrFinishContour(mono, req.tool, 'od', feed, req.stock);
    const first = contour[0];
    if (first !== undefined) {
      moves.push({ kind: 'rapid', rMm: safeClearR, zMm: Math.max(safeFrontZ, (first.zMm ?? zWinFront) + retract), role: 'approach' });
      moves.push({ kind: 'rapid', rMm: (first.rMm ?? 0) + retract, zMm: (first.zMm ?? zWinFront) + retract, role: 'approach' });
      moves.push(...contour);
      const last = contour[contour.length - 1]!;
      moves.push({ kind: 'rapid', rMm: safeClearR, zMm: last.zMm ?? zWinBack, role: 'retract' });
    }
  } else if (req.kind === 'turn-id-rough' || req.kind === 'turn-id-finish') {
    if (req.profile.idSegments.length === 0) {
      throw new CamValidationError('INVALID_OPERATION', 'profile.idSegments is empty for ID boring operation', 'idSegments');
    }
    if (stockIdR <= 0) {
      throw new CamValidationError('INVALID_STOCK', 'stockIdMm > 0 pilot bore is required for ID boring operations', 'stockIdMm');
    }
    const minBoreD = req.tool.minBoreDiameterMm ?? 0;
    if (req.stock.stockIdMm !== undefined && req.stock.stockIdMm + 1e-6 < minBoreD) {
      throw new CamValidationError(
        'INVALID_TOOL_GEOMETRY',
        `Pilot bore diameter (${String(req.stock.stockIdMm)} mm) is smaller than boring bar minBoreDiameterMm (${String(minBoreD)} mm)`,
        'minBoreDiameterMm',
      );
    }
    const clipped = clipSegmentsToZWindow(req.profile.idSegments, zWinFront, zWinBack);
    const { segments: mono } = buildMonotoneTurningSegments(clipped, 'id');
    const safeIdR = Math.max(0.1, stockIdR - Math.min(0.5, stockIdR * 0.2));
    moves.push({ kind: 'rapid', rMm: safeIdR, zMm: safeFrontZ, role: 'approach' });

    if (req.kind === 'turn-id-rough') {
      const axialSegs = mono.filter((s) => Math.abs(s.z1Mm - s.z0Mm) > 1e-6);
      const radiusSource = axialSegs.length > 0 ? axialSegs : mono;
      const maxProfileR = radiusSource.reduce((acc, s) => Math.max(acc, s.r0Mm, s.r1Mm), stockIdR);
      const targetMaxR = Math.max(stockIdR, maxProfileR - uR);
      const radialRemove = Math.max(0, targetMaxR - stockIdR);
      const passCount = radialRemove > 1e-6 ? Math.max(1, Math.ceil((radialRemove - 1e-9) / doc)) : 1;
      const zLead = zWinFront + retract;
      const zLimitBack = Math.max(zWinBack, req.profile.zBackMm);
      for (let i = 1; i <= passCount; i += 1) {
        const rPass = Math.min(targetMaxR, stockIdR + (radialRemove * i) / passCount);
        // Front-to-back monotone ID profile Z-scan preserving radial uR & axial uZ ahead of internal steps
        const sampleCount = 64;
        let zStop = zWinFront;
        let runningMonoR = Infinity;
        for (let s = 0; s <= sampleCount; s += 1) {
          const zSample = zWinFront - ((zWinFront - zLimitBack) * s) / sampleCount;
          const rHere = evaluateTurningProfileRadiusAtZ(mono, zSample, 'id');
          if (rHere !== null) runningMonoR = Math.min(runningMonoR, rHere);
          if (runningMonoR - uR >= rPass - 1e-6) {
            zStop = zSample;
          } else {
            break;
          }
        }
        const zCutEnd = zStop > zLimitBack + 1e-6 ? Math.min(zWinFront, zStop + uZ) : zLimitBack;
        if (zWinFront - zCutEnd <= 1e-6) continue;
        assertChuckSafe(zCutEnd, req.stock, 'ID rough pass');
        moves.push({ kind: 'rapid', rMm: rPass, zMm: zLead, role: 'approach' });
        moves.push({ kind: 'linear', rMm: rPass, zMm: zCutEnd, feedMmPerRev: feed, role: 'rough' });
        moves.push({ kind: 'linear', rMm: safeIdR, zMm: zCutEnd, feedMmPerRev: feed, role: 'retract' });
        moves.push({ kind: 'rapid', rMm: safeIdR, zMm: safeFrontZ, role: 'retract' });
      }
    } else {
      const contour = buildTnrFinishContour(mono, req.tool, 'id', feed, req.stock);
      moves.push(...contour);
      const last = contour[contour.length - 1];
      moves.push({ kind: 'linear', rMm: safeIdR, zMm: last?.zMm ?? zWinBack, feedMmPerRev: feed, role: 'retract' });
      moves.push({ kind: 'rapid', rMm: safeIdR, zMm: safeFrontZ, role: 'retract' });
    }
  } else if (req.kind === 'turn-od-groove') {
    if (req.groove === undefined) {
      throw new CamValidationError('INVALID_OPERATION', 'groove spec is required for turn-od-groove', 'groove');
    }
    const bladeW = req.tool.bladeWidthMm ?? 0;
    if (bladeW <= 0) {
      throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'bladeWidthMm > 0 required for groove tool', 'bladeWidthMm');
    }
    const g = req.groove;
    const grooveWidth = g.zFrontMm - g.zBackMm;
    if (grooveWidth < bladeW - 1e-6) {
      throw new CamValidationError(
        'INVALID_TOOL_GEOMETRY',
        `Groove width (${grooveWidth.toFixed(4)} mm) is narrower than bladeWidthMm (${bladeW.toFixed(4)} mm)`,
        'bladeWidthMm',
      );
    }
    if (g.bottomRadiusMm < 0 || g.topRadiusMm <= g.bottomRadiusMm) {
      throw new CamValidationError('INVALID_OPERATION', 'groove requires 0 <= bottomRadiusMm < topRadiusMm', 'groove');
    }
    assertChuckSafe(g.zBackMm, req.stock, 'Groove zBackMm');
    const peck = g.peckDepthMm ?? Math.min(doc, Math.max(0.05, (g.topRadiusMm - g.bottomRadiusMm) / 2));
    assertPositiveParam('peckDepthMm', peck);
    const clearR = g.topRadiusMm + retract;
    // Step Z positions across [g.zBackMm, g.zFrontMm - bladeW]
    const span = Math.max(0, grooveWidth - bladeW);
    const stepCount = span > 1e-6 ? Math.max(1, Math.ceil(span / (bladeW * 0.85))) : 0;
    const zPositions: number[] = [];
    for (let s = 0; s <= stepCount; s += 1) {
      zPositions.push(stepCount === 0 ? g.zBackMm : g.zFrontMm - bladeW - (span * s) / stepCount);
    }

    moves.push({ kind: 'rapid', rMm: clearR, zMm: zPositions[0]!, role: 'approach' });
    for (const zPos of zPositions) {
      moves.push({ kind: 'rapid', rMm: clearR, zMm: zPos, role: 'approach' });
      let curDepthR = g.topRadiusMm;
      while (curDepthR > g.bottomRadiusMm + 1e-7) {
        const nextR = Math.max(g.bottomRadiusMm, curDepthR - peck);
        moves.push({ kind: 'linear', rMm: nextR, zMm: zPos, feedMmPerRev: feed, role: 'groove' });
        if (nextR > g.bottomRadiusMm + 1e-7) {
          moves.push({ kind: 'rapid', rMm: Math.min(clearR, nextR + retract * 0.5), zMm: zPos, role: 'retract' });
        }
        curDepthR = nextR;
      }
      moves.push({ kind: 'rapid', rMm: clearR, zMm: zPos, role: 'retract' });
    }
    if (g.chamferMm !== undefined && g.chamferMm > 0) {
      const ch = Math.min(g.chamferMm, g.topRadiusMm - g.bottomRadiusMm);
      moves.push({ kind: 'rapid', rMm: g.topRadiusMm + 0.2, zMm: g.zFrontMm - bladeW + ch, role: 'approach' });
      moves.push({ kind: 'linear', rMm: g.topRadiusMm - ch, zMm: g.zFrontMm - bladeW, feedMmPerRev: feed, role: 'chamfer' });
      moves.push({ kind: 'rapid', rMm: clearR, zMm: g.zFrontMm - bladeW, role: 'retract' });
    }
  } else if (req.kind === 'turn-parting') {
    if (req.parting === undefined) {
      throw new CamValidationError('INVALID_OPERATION', 'parting spec is required for turn-parting', 'parting');
    }
    const bladeW = req.tool.bladeWidthMm ?? 0;
    if (bladeW <= 0) {
      throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'bladeWidthMm > 0 required for parting tool', 'bladeWidthMm');
    }
    const p = req.parting;
    const innerR = p.innerRadiusMm ?? 0;
    if (p.outerRadiusMm <= innerR || innerR < 0) {
      throw new CamValidationError('INVALID_OPERATION', 'parting requires 0 <= innerRadiusMm < outerRadiusMm', 'parting');
    }
    // EXPLICIT bladeWidthMm cutoff Z-datum compensation (consistent with turn-od-groove):
    // - 'left' (default): chuck-side (-Z) edge zeroed at Z0 -> cut at zPartBackMm - bladeW
    //   so the part-side (+Z) edge cleanly separates the finished part at exact zPartBackMm!
    // - 'right': part-side (+Z) edge zeroed at Z0 -> cut unshifted at zPartBackMm.
    const datumEdge = p.bladeDatumEdge ?? 'left';
    const zCut = datumEdge === 'right' ? p.zPartBackMm : p.zPartBackMm - bladeW;
    assertChuckSafe(zCut, req.stock, 'Parting cutoff Z (after bladeWidthMm compensation)');
    const peck = p.peckDepthMm ?? Math.min(doc, Math.max(0.1, (p.outerRadiusMm - innerR) / 3));
    assertPositiveParam('peckDepthMm', peck);
    const clearR = p.outerRadiusMm + retract;

    moves.push({
      kind: 'comment',
      text: `PARTING BLADE COMP: datum=${datumEdge} bladeWidthMm=${bladeW.toFixed(4)} zPartBack=${p.zPartBackMm.toFixed(4)} zCut=${zCut.toFixed(4)}`,
    });
    moves.push({ kind: 'rapid', rMm: clearR, zMm: zCut, role: 'approach' });
    if (p.chamferMm !== undefined && p.chamferMm > 0) {
      const ch = Math.min(p.chamferMm, p.outerRadiusMm - innerR);
      moves.push({ kind: 'rapid', rMm: p.outerRadiusMm + 0.1, zMm: zCut + ch, role: 'approach' });
      moves.push({ kind: 'linear', rMm: p.outerRadiusMm - ch, zMm: zCut, feedMmPerRev: feed, role: 'chamfer' });
      moves.push({ kind: 'rapid', rMm: clearR, zMm: zCut, role: 'retract' });
    }
    let curR = p.outerRadiusMm;
    while (curR > innerR + 1e-7) {
      const nextR = Math.max(innerR, curR - peck);
      moves.push({ kind: 'linear', rMm: nextR, zMm: zCut, feedMmPerRev: feed, role: 'parting' });
      if (nextR > innerR + 1e-7) {
        moves.push({ kind: 'rapid', rMm: Math.min(clearR, nextR + retract * 0.5), zMm: zCut, role: 'retract' });
      }
      curR = nextR;
    }
    moves.push({ kind: 'rapid', rMm: clearR, zMm: zCut, role: 'retract' });
  }

  moves.push({ kind: 'coolant', coolant: 'off' });

  return {
    operationId: req.operationId,
    name: req.name,
    kind: req.kind,
    tool: req.tool,
    moves,
    estimatedTimeSec: estimateMovesTimeSec(moves, maxRpm),
    swissZoneIndex: req.swissZoneIndex,
    diagnostics,
  };
}

/** High-level program generation request supporting conventional chuck and Swiss guide-bushing workflows. */
export interface TurningProgramRequest {
  readonly id: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly wcsOffset?: CamWcsOffset | undefined;
  readonly stock: TurningStockSpec;
  readonly profile: TurningProfile2D;
  readonly odTool: TurningToolSpec;
  readonly idTool?: TurningToolSpec | undefined;
  readonly grooveTool?: TurningToolSpec | undefined;
  readonly threadTool?: TurningToolSpec | undefined;
  readonly partingTool?: TurningToolSpec | undefined;
  readonly grooves?: readonly TurningGrooveSpec[] | undefined;
  readonly threads?: readonly TurningThreadSpec[] | undefined;
  readonly parting?: TurningPartingSpec | undefined;
  readonly includeFacing?: boolean | undefined;
  readonly includeOdRough?: boolean | undefined;
  readonly includeOdFinish?: boolean | undefined;
  readonly includeIdBore?: boolean | undefined;
  readonly surfaceSpeedMPerMin?: number | undefined;
  readonly maxRpmClamp?: number | undefined;
  readonly roughFeedMmPerRev?: number | undefined;
  readonly finishFeedMmPerRev?: number | undefined;
  readonly depthOfCutMm?: number | undefined;
  readonly finishAllowanceRMm?: number | undefined;
  readonly finishAllowanceZMm?: number | undefined;
  readonly coolant?: CamCoolantMode | undefined;
}

/**
 * Generate a complete multi-operation `TurningProgram` IR (`EQ-CAM-008`).
 * In `swiss-guide-bushing` mode, automatically partitions `[zBackMm, zFrontMm]` into sequential Z-zones
 * `L_zone <= guideBushingMaxStickoutRatio * stockOdMm` (default `3.0 * D`), sequencing rough -> finish -> groove -> thread
 * per zone front-to-back before final parting-off.
 */
export function generateTurningProgram(req: TurningProgramRequest): TurningProgram {
  validateTurningProfile(req.profile);
  validateTurningStock(req.stock, req.profile);
  validateTurningTool(req.odTool);

  const wcsOffset: CamWcsOffset = req.wcsOffset ?? 'G54';
  const vc = req.surfaceSpeedMPerMin ?? (req.precisionProfile === 'horology' ? 90 : 150);
  const maxRpm = req.maxRpmClamp ?? (req.precisionProfile === 'horology' ? 8000 : 4500);
  const roughFeed = req.roughFeedMmPerRev ?? (req.precisionProfile === 'horology' ? 0.04 : 0.15);
  const finishFeed = req.finishFeedMmPerRev ?? (req.precisionProfile === 'horology' ? 0.02 : 0.06);
  const doc = req.depthOfCutMm ?? Math.min(req.odTool.maxCutDepthMm, req.precisionProfile === 'horology' ? 0.2 : 1.0);
  const uR = req.finishAllowanceRMm ?? (req.precisionProfile === 'horology' ? 0.05 : 0.25);
  const uZ = req.finishAllowanceZMm ?? (req.precisionProfile === 'horology' ? 0.02 : 0.1);
  const coolant: CamCoolantMode = req.coolant ?? 'flood';

  const zones: readonly SwissMachiningZone[] =
    req.stock.machineStyle === 'swiss-guide-bushing'
      ? computeSwissZones(
          req.profile.zFrontMm,
          req.profile.zBackMm,
          req.stock.stockOdMm,
          req.stock.guideBushingMaxStickoutRatio ?? 3.0,
        )
      : [
          {
            zoneIndex: 0,
            zFrontMm: req.profile.zFrontMm,
            zBackMm: req.profile.zBackMm,
            lengthMm: req.profile.zFrontMm - req.profile.zBackMm,
          },
        ];

  const operations: TurningOperationResult[] = [];
  const warnings: string[] = [];
  if (req.stock.sourceTag === 'reference-default') {
    warnings.push(
      'OR-08 REFERENCE-DEFAULT PRESET: Verify chuck/collet clearance, spindle RPM clamp (G50), and tool offsets in dry-run before cutting.',
    );
  }

  let opSeq = 1;
  const nextId = (tag: string): string => `turn-op-${String(opSeq++).padStart(2, '0')}-${tag}`;

  if (req.includeFacing !== false) {
    operations.push(
      generateTurningOperation({
        operationId: nextId('face'),
        name: 'Face Front Datum',
        kind: 'turn-face',
        tool: req.odTool,
        stock: req.stock,
        profile: req.profile,
        surfaceSpeedMPerMin: vc,
        maxRpmClamp: maxRpm,
        feedMmPerRev: roughFeed,
        depthOfCutMm: doc,
        coolant,
        swissZoneIndex: req.stock.machineStyle === 'swiss-guide-bushing' ? 0 : undefined,
      }),
    );
  }

  const emittedGrooves = new Set<number>();
  const emittedThreads = new Set<number>();

  for (const zone of zones) {
    const zTag = zones.length > 1 ? ` (Swiss Zone ${String(zone.zoneIndex + 1)}/${String(zones.length)})` : '';
    const swissIdx = req.stock.machineStyle === 'swiss-guide-bushing' ? zone.zoneIndex : undefined;

    if (req.includeOdRough !== false) {
      operations.push(
        generateTurningOperation({
          operationId: nextId('od-rough'),
          name: `OD Rough${zTag}`,
          kind: 'turn-od-rough',
          tool: req.odTool,
          stock: req.stock,
          profile: req.profile,
          surfaceSpeedMPerMin: vc,
          maxRpmClamp: maxRpm,
          feedMmPerRev: roughFeed,
          depthOfCutMm: doc,
          finishAllowanceRMm: uR,
          finishAllowanceZMm: uZ,
          coolant,
          zWindowFrontMm: zone.zFrontMm,
          zWindowBackMm: zone.zBackMm,
          swissZoneIndex: swissIdx,
        }),
      );
    }

    if (req.includeOdFinish !== false) {
      operations.push(
        generateTurningOperation({
          operationId: nextId('od-finish'),
          name: `OD Finish${zTag}`,
          kind: 'turn-od-finish',
          tool: req.odTool,
          stock: req.stock,
          profile: req.profile,
          surfaceSpeedMPerMin: vc * 1.15,
          maxRpmClamp: maxRpm,
          feedMmPerRev: finishFeed,
          depthOfCutMm: doc,
          coolant,
          zWindowFrontMm: zone.zFrontMm,
          zWindowBackMm: zone.zBackMm,
          swissZoneIndex: swissIdx,
        }),
      );
    }

    if (req.grooves !== undefined && req.grooveTool !== undefined) {
      for (let gi = 0; gi < req.grooves.length; gi += 1) {
        if (emittedGrooves.has(gi)) continue;
        const g = req.grooves[gi]!;
        const midZ = (g.zFrontMm + g.zBackMm) / 2;
        if ((midZ <= zone.zFrontMm + 1e-6 && midZ >= zone.zBackMm - 1e-6) || zone.zoneIndex === zones.length - 1) {
          emittedGrooves.add(gi);
          operations.push(
            generateTurningOperation({
              operationId: nextId('od-groove'),
              name: `OD Groove ${String(gi + 1)}${zTag}`,
              kind: 'turn-od-groove',
              tool: req.grooveTool,
              stock: req.stock,
              profile: req.profile,
              surfaceSpeedMPerMin: vc * 0.7,
              maxRpmClamp: maxRpm,
              feedMmPerRev: finishFeed,
              depthOfCutMm: doc,
              coolant,
              groove: g,
              swissZoneIndex: swissIdx,
            }),
          );
        }
      }
    }

    if (req.threads !== undefined && req.threadTool !== undefined) {
      for (let ti = 0; ti < req.threads.length; ti += 1) {
        if (emittedThreads.has(ti)) continue;
        const th = req.threads[ti]!;
        const midZ = (th.zStartMm + th.zEndMm) / 2;
        if ((midZ <= zone.zFrontMm + 1e-6 && midZ >= zone.zBackMm - 1e-6) || zone.zoneIndex === zones.length - 1) {
          emittedThreads.add(ti);
          operations.push(
            generateTurningOperation({
              operationId: nextId('od-thread'),
              name: `OD Thread ${th.designation}${zTag}`,
              kind: 'turn-od-thread',
              tool: req.threadTool,
              stock: req.stock,
              profile: req.profile,
              surfaceSpeedMPerMin: vc * 0.5,
              maxRpmClamp: maxRpm,
              coolant,
              thread: th,
              swissZoneIndex: swissIdx,
            }),
          );
        }
      }
    }
  }

  if (req.includeIdBore && req.idTool !== undefined && req.profile.idSegments.length > 0) {
    operations.push(
      generateTurningOperation({
        operationId: nextId('id-rough'),
        name: 'ID Bore Rough',
        kind: 'turn-id-rough',
        tool: req.idTool,
        stock: req.stock,
        profile: req.profile,
        surfaceSpeedMPerMin: vc * 0.8,
        maxRpmClamp: maxRpm,
        feedMmPerRev: roughFeed * 0.8,
        depthOfCutMm: Math.min(doc, req.idTool.maxCutDepthMm),
        finishAllowanceRMm: uR,
        finishAllowanceZMm: uZ,
        coolant,
      }),
    );
    operations.push(
      generateTurningOperation({
        operationId: nextId('id-finish'),
        name: 'ID Bore Finish',
        kind: 'turn-id-finish',
        tool: req.idTool,
        stock: req.stock,
        profile: req.profile,
        surfaceSpeedMPerMin: vc * 0.9,
        maxRpmClamp: maxRpm,
        feedMmPerRev: finishFeed,
        depthOfCutMm: Math.min(doc, req.idTool.maxCutDepthMm),
        coolant,
      }),
    );
  }

  if (req.parting !== undefined && req.partingTool !== undefined) {
    operations.push(
      generateTurningOperation({
        operationId: nextId('parting'),
        name: 'Parting Cutoff',
        kind: 'turn-parting',
        tool: req.partingTool,
        stock: req.stock,
        profile: req.profile,
        surfaceSpeedMPerMin: vc * 0.65,
        maxRpmClamp: maxRpm,
        feedMmPerRev: finishFeed,
        depthOfCutMm: Math.min(doc, req.partingTool.maxCutDepthMm),
        coolant,
        parting: req.parting,
        swissZoneIndex: req.stock.machineStyle === 'swiss-guide-bushing' ? zones.length - 1 : undefined,
      }),
    );
  }

  for (const op of operations) {
    warnings.push(...op.diagnostics);
  }
  const totalEstimatedTimeSec =
    Math.round(operations.reduce((sum, op) => sum + op.estimatedTimeSec, 0) * 1000) / 1000;

  return {
    id: req.id,
    precisionProfile: req.precisionProfile,
    wcsOffset,
    stock: req.stock,
    profile: req.profile,
    operations,
    totalEstimatedTimeSec,
    swissZoneCount: zones.length,
    warnings,
  };
}
