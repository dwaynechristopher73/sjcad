/**
 * Mating-seam integer parity solver & 3D Darboux-frame procedural thread and
 * interwoven edge-lacing spline geometry (`W12-STITCHING-LACING-AND-STITCH-DFM`).
 *
 * Implements Volume 5 §4 (Mating-Seam Integer Parity & Reverse-Slant Mirroring)
 * and Volume 5 §5 (3D Darboux-Frame Thread Béziers, Over/Under Edge-Lacing
 * Ribbons & Discrete Frenet Curvature Stainless-Steel Kink Detection).
 */

import { LeatherMathError, type Point2D } from '../stitch-line.js';
import type { LaceSpec, LacingPatternKind, ThreadSpec } from './catalog.js';
import type { Vec3 } from './generators.js';

const EPS = 1e-12;

// ---------------------------------------------------------------------------
// 1. Mating-Seam Integer Parity Solver (`solveMatingSeamParity`)
// ---------------------------------------------------------------------------

export interface MatingSeamParitySpec {
  /** Ordered polyline vertices along Panel A's offset stitch line in mm. */
  readonly panelAPath: readonly Point2D[];
  /** Ordered polyline vertices along Panel B's offset stitch line in mm. */
  readonly panelBPath: readonly Point2D[];
  /** Target stitch pitch in mm. */
  readonly targetPitchMm: number;
  /** Hole slant angle on Panel A in degrees (default `42` for French iron). */
  readonly panelASlantDeg?: number;
  /**
   * When `true` (default), automatically mirrors Panel B's slant angle
   * (`theta_B = -theta_A`, signaling a Reverse French Iron for face-up punching).
   */
  readonly reverseSlantMirrorB?: boolean;
  /** Maximum fractional length mismatch before issuing an ease/gathering warning (default `0.015` = 1.5%). */
  readonly maxEaseStrainRatio?: number;
}

export interface MatingSeamHole {
  readonly index: number;
  /** Normalized arc-length fraction `u_k = k / N_shared` in `[0, 1]`. */
  readonly fraction: number;
  readonly arcLengthMm: number;
  readonly position: Point2D;
  readonly tangent: Point2D;
  readonly normal: Point2D;
  readonly slantAngleDeg: number;
}

export interface MatingAlignmentNotch {
  readonly fraction: 0.25 | 0.5 | 0.75;
  readonly arcLengthMm: number;
  readonly position: Point2D;
  readonly tangent: Point2D;
  readonly normal: Point2D;
}

export interface MatingSeamParityResult {
  readonly lengthAMm: number;
  readonly lengthBMm: number;
  readonly lengthDeltaMm: number;
  /** `|L_A - L_B| / max(L_A, L_B)`. */
  readonly easeStrainRatio: number;
  readonly easeWarningTriggered: boolean;
  readonly easeWarning?: string;
  /** Shared integer interval count `N_shared = max(1, round((L_A + L_B) / (2 * p_target)))`. */
  readonly sharedIntervalCount: number;
  /** Exact hole count emitted on BOTH Panel A and Panel B (`N_shared + 1`). */
  readonly sharedHoleCount: number;
  readonly effectivePitchAMm: number;
  readonly effectivePitchBMm: number;
  readonly panelASlantDeg: number;
  readonly panelBSlantDeg: number;
  readonly requiresReverseFrenchIron: boolean;
  readonly panelAHoles: readonly MatingSeamHole[];
  readonly panelBHoles: readonly MatingSeamHole[];
  readonly alignmentNotchesA: readonly MatingAlignmentNotch[];
  readonly alignmentNotchesB: readonly MatingAlignmentNotch[];
}

interface CompiledPolyline {
  readonly points: readonly Point2D[];
  readonly cumLengths: readonly number[];
  readonly totalLengthMm: number;
}

function compilePolyline(points: readonly Point2D[], label: string): CompiledPolyline {
  if (points.length < 2) {
    throw new LeatherMathError('INVALID_PATH', `${label} requires at least 2 points; got ${points.length}.`);
  }
  const cumLengths: number[] = [0];
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i]!;
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      throw new LeatherMathError('INVALID_PATH', `${label}[${i}] contains non-finite coordinates.`);
    }
    if (i > 0) {
      const prev = points[i - 1]!;
      total += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      cumLengths.push(total);
    }
  }
  if (total <= 1e-9) {
    throw new LeatherMathError('INVALID_PATH', `${label} has zero total arc length.`);
  }
  return { points, cumLengths, totalLengthMm: total };
}

function samplePolylineAtArcLength(
  poly: CompiledPolyline,
  rawS: number,
): { readonly position: Point2D; readonly tangent: Point2D; readonly normal: Point2D } {
  const s = Math.min(poly.totalLengthMm, Math.max(0, rawS));
  const segCount = poly.points.length - 1;
  let lo = 0;
  let hi = segCount - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (s <= (poly.cumLengths[mid + 1] ?? poly.totalLengthMm) + EPS) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  const a = poly.points[lo]!;
  const b = poly.points[lo + 1]!;
  const s0 = poly.cumLengths[lo]!;
  const s1 = poly.cumLengths[lo + 1]!;
  const segLen = s1 - s0;
  const t = segLen > EPS ? Math.min(1, Math.max(0, (s - s0) / segLen)) : 0;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const invLen = segLen > EPS ? 1 / segLen : 0;
  const tx = dx * invLen;
  const ty = dy * invLen;
  return {
    position: [a[0] + t * dx, a[1] + t * dy],
    tangent: [tx, ty],
    normal: [-ty, tx],
  };
}

/**
 * Solve exact integer hole parity across two mating stitch edges (e.g. bag body
 * and gusset, watch-strap upper and liner, or 90° box-stitch miter edges),
 * emitting `N_shared + 1` holes on BOTH panels, quarter-span alignment notches,
 * and automatic Reverse-Slant mirroring (`theta_B = -theta_A`).
 */
export function solveMatingSeamParity(spec: MatingSeamParitySpec): MatingSeamParityResult {
  if (!Number.isFinite(spec.targetPitchMm) || spec.targetPitchMm <= 0) {
    throw new LeatherMathError(
      'INVALID_PITCH',
      `targetPitchMm must be finite and > 0; got ${String(spec.targetPitchMm)}.`,
    );
  }

  const polyA = compilePolyline(spec.panelAPath, 'panelAPath');
  const polyB = compilePolyline(spec.panelBPath, 'panelBPath');

  const lengthAMm = polyA.totalLengthMm;
  const lengthBMm = polyB.totalLengthMm;
  const lengthDeltaMm = Math.abs(lengthAMm - lengthBMm);
  const easeStrainRatio = lengthDeltaMm / Math.max(lengthAMm, lengthBMm);
  const maxEase = spec.maxEaseStrainRatio ?? 0.015;
  const easeWarningTriggered = easeStrainRatio > maxEase;
  const easeWarning = easeWarningTriggered
    ? `Mating seam length mismatch ${(easeStrainRatio * 100).toFixed(2)}% (${lengthDeltaMm.toFixed(2)} mm) exceeds ${(maxEase * 100).toFixed(1)}% ease threshold; verify intentional gathering or geometry error.`
    : undefined;

  const sharedIntervalCount = Math.max(
    1,
    Math.round((lengthAMm + lengthBMm) / (2 * spec.targetPitchMm)),
  );
  const sharedHoleCount = sharedIntervalCount + 1;

  const panelASlantDeg = spec.panelASlantDeg ?? 42;
  const reverseMirror = spec.reverseSlantMirrorB ?? true;
  const panelBSlantDeg = reverseMirror ? -panelASlantDeg : panelASlantDeg;
  const requiresReverseFrenchIron = reverseMirror && Math.abs(panelASlantDeg) > 1e-6;

  const panelAHoles: MatingSeamHole[] = [];
  const panelBHoles: MatingSeamHole[] = [];

  for (let k = 0; k <= sharedIntervalCount; k++) {
    const fraction = k / sharedIntervalCount;
    const sA = fraction * lengthAMm;
    const sB = fraction * lengthBMm;
    const sampleA = samplePolylineAtArcLength(polyA, sA);
    const sampleB = samplePolylineAtArcLength(polyB, sB);

    panelAHoles.push({
      index: k,
      fraction,
      arcLengthMm: sA,
      position: sampleA.position,
      tangent: sampleA.tangent,
      normal: sampleA.normal,
      slantAngleDeg: panelASlantDeg,
    });
    panelBHoles.push({
      index: k,
      fraction,
      arcLengthMm: sB,
      position: sampleB.position,
      tangent: sampleB.tangent,
      normal: sampleB.normal,
      slantAngleDeg: panelBSlantDeg,
    });
  }

  const notchFractions: readonly (0.25 | 0.5 | 0.75)[] = [0.25, 0.5, 0.75];
  const alignmentNotchesA: MatingAlignmentNotch[] = notchFractions.map((fraction) => {
    const arcLengthMm = fraction * lengthAMm;
    const s = samplePolylineAtArcLength(polyA, arcLengthMm);
    return { fraction, arcLengthMm, position: s.position, tangent: s.tangent, normal: s.normal };
  });
  const alignmentNotchesB: MatingAlignmentNotch[] = notchFractions.map((fraction) => {
    const arcLengthMm = fraction * lengthBMm;
    const s = samplePolylineAtArcLength(polyB, arcLengthMm);
    return { fraction, arcLengthMm, position: s.position, tangent: s.tangent, normal: s.normal };
  });

  return {
    lengthAMm,
    lengthBMm,
    lengthDeltaMm,
    easeStrainRatio,
    easeWarningTriggered,
    ...(easeWarning !== undefined ? { easeWarning } : {}),
    sharedIntervalCount,
    sharedHoleCount,
    effectivePitchAMm: lengthAMm / sharedIntervalCount,
    effectivePitchBMm: lengthBMm / sharedIntervalCount,
    panelASlantDeg,
    panelBSlantDeg,
    requiresReverseFrenchIron,
    panelAHoles,
    panelBHoles,
    alignmentNotchesA,
    alignmentNotchesB,
  };
}

// ---------------------------------------------------------------------------
// 2. Pure 3D Vector Math Helpers (Zero External Dependencies)
// ---------------------------------------------------------------------------

function vAdd(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function vSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vScale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function vCross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vLen(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function vNorm(v: Vec3): Vec3 {
  const l = vLen(v);
  return l > EPS ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 1];
}

function evalQuadBezier3D(a: Vec3, m: Vec3, c: Vec3, t: number): Vec3 {
  const u = 1 - t;
  const u2 = u * u;
  const twoUT = 2 * u * t;
  const t2 = t * t;
  return [
    u2 * a[0] + twoUT * m[0] + t2 * c[0],
    u2 * a[1] + twoUT * m[1] + t2 * c[1],
    u2 * a[2] + twoUT * m[2] + t2 * c[2],
  ];
}

// ---------------------------------------------------------------------------
// 3. 3D Darboux-Frame Procedural Thread Sweeping (`generate3DStitchCurves`)
// ---------------------------------------------------------------------------

export interface DarbouxHoleFrame {
  /** Mid-plane 3D hole position in mm. */
  readonly position: Vec3;
  /** Unit seam tangent `T_i`. */
  readonly tangent: Vec3;
  /** Unit surface front normal `N_i`. */
  readonly normal: Vec3;
  /** Optional unit surface binormal `B_i = N_i x T_i` (computed if omitted). */
  readonly binormal?: Vec3;
}

export type Stitch3DProfileKind =
  | 'hand-saddle-cast'
  | 'hand-saddle-uncast'
  | 'machine-lr'
  | 'machine-ll'
  | 'machine-s'
  | 'machine-pcl';

export interface Generate3DStitchCurvesInput {
  readonly holes: readonly DarbouxHoleFrame[];
  readonly thread: ThreadSpec;
  readonly slitLengthMm: number;
  /** Nominal hole slant angle in degrees (default `42`). */
  readonly slantAngleDeg?: number;
  readonly profile: Stitch3DProfileKind;
  readonly stackThicknessMm: number;
  /** Optional recessed stitch-groove depth in mm (default `0`). */
  readonly grooveDepthMm?: number;
  readonly closed?: boolean;
  /** Number of sampled points per quadratic Bézier stitch arc (default `8`). */
  readonly samplesPerStitch?: number;
}

export interface Stitch3DQuadraticArc {
  readonly stitchIndex: number;
  readonly face: 'front' | 'back';
  readonly startA: Vec3;
  readonly controlM: Vec3;
  readonly endC: Vec3;
  readonly slantAngleDeg: number;
  readonly crownHeightMm: number;
  readonly crossSectionWidthMm: number;
  readonly crossSectionHeightMm: number;
  readonly arcLengthMm: number;
  readonly samples: readonly Vec3[];
}

export interface Generated3DStitchCurves {
  readonly profile: Stitch3DProfileKind;
  readonly stitchCount: number;
  readonly frontSlantDeg: number;
  readonly backSlantDeg: number;
  readonly crownHeightMm: number;
  readonly frontArcs: readonly Stitch3DQuadraticArc[];
  readonly backArcs: readonly Stitch3DQuadraticArc[];
  readonly totalSurfaceThreadLengthMm: number;
}

/**
 * Generate 3D quadratic Bézier thread arcs `(A_i, M_i, C_i)` in each hole's
 * local Darboux frame `(T_i, B_i, N_i)` differentiating cast vs. uncast saddle
 * stitches and `LR` / `LL` / `S` / `PCL` machine needle profiles (Volume 5 §5.1).
 */
export function generate3DStitchCurves(
  input: Generate3DStitchCurvesInput,
): Generated3DStitchCurves {
  if (input.holes.length < 2) {
    throw new LeatherMathError('INVALID_PATH', 'generate3DStitchCurves requires at least 2 holes.');
  }
  if (!Number.isFinite(input.stackThicknessMm) || input.stackThicknessMm <= 0) {
    throw new LeatherMathError('INVALID_HOLE_PARAMS', 'stackThicknessMm must be finite and > 0.');
  }
  if (!Number.isFinite(input.slitLengthMm) || input.slitLengthMm <= 0) {
    throw new LeatherMathError('INVALID_HOLE_PARAMS', 'slitLengthMm must be finite and > 0.');
  }

  const nominalSlant = input.slantAngleDeg ?? 42;
  const groove = input.grooveDepthMm ?? 0;
  const d = input.thread.diameterRelaxedMm;
  const wCross = d;
  const hCross = d / Math.max(1, input.thread.aspectRatioWH);

  let frontSlantDeg: number;
  let backSlantDeg: number;
  let crownMult: number;

  switch (input.profile) {
    case 'hand-saddle-cast':
      frontSlantDeg = nominalSlant;
      backSlantDeg = nominalSlant;
      crownMult = 0.65;
      break;
    case 'hand-saddle-uncast':
      frontSlantDeg = nominalSlant;
      backSlantDeg = 5;
      crownMult = 0.65;
      break;
    case 'machine-lr':
      frontSlantDeg = 35;
      backSlantDeg = 0;
      crownMult = 0.65;
      break;
    case 'machine-ll':
      frontSlantDeg = 0;
      backSlantDeg = 0;
      crownMult = 0.45;
      break;
    case 'machine-s':
      frontSlantDeg = 0;
      backSlantDeg = 0;
      crownMult = 0.5;
      break;
    case 'machine-pcl':
      frontSlantDeg = 0;
      backSlantDeg = 0;
      crownMult = 0.95;
      break;
  }

  const crownHeightMm = Math.max(0.05 * d, crownMult * d - groove);
  const halfT = input.stackThicknessMm * 0.5;
  const halfSlit = input.slitLengthMm * 0.5;
  const closed = input.closed ?? false;
  const stitchCount = closed ? input.holes.length : input.holes.length - 1;
  const samplesPerStitch = Math.max(3, Math.round(input.samplesPerStitch ?? 8));

  const frontArcs: Stitch3DQuadraticArc[] = [];
  const backArcs: Stitch3DQuadraticArc[] = [];
  let totalSurfaceThreadLengthMm = 0;

  const buildArc = (
    idx: number,
    h0: DarbouxHoleFrame,
    h1: DarbouxHoleFrame,
    face: 'front' | 'back',
    slantDeg: number,
  ): Stitch3DQuadraticArc => {
    const faceSign = face === 'front' ? 1 : -1;
    const t0 = vNorm(h0.tangent);
    const n0 = vNorm(h0.normal);
    const b0 = h0.binormal ? vNorm(h0.binormal) : vNorm(vCross(n0, t0));

    const t1 = vNorm(h1.tangent);
    const n1 = vNorm(h1.normal);
    const b1 = h1.binormal ? vNorm(h1.binormal) : vNorm(vCross(n1, t1));

    const p0 = vAdd(h0.position, vScale(n0, faceSign * halfT));
    const p1 = vAdd(h1.position, vScale(n1, faceSign * halfT));

    const theta = (slantDeg * Math.PI) / 180;
    const cT = Math.cos(theta);
    const sT = Math.sin(theta);

    const off0 = vScale(vAdd(vScale(t0, cT), vScale(b0, sT)), halfSlit);
    const off1 = vScale(vAdd(vScale(t1, cT), vScale(b1, sT)), halfSlit);

    const startA = vSub(p0, off0);
    const endC = vAdd(p1, off1);
    const midBase = vScale(vAdd(startA, endC), 0.5);
    const avgN = vNorm(vAdd(n0, n1));
    const controlM = vAdd(midBase, vScale(avgN, faceSign * crownHeightMm));

    const samples: Vec3[] = [];
    let arcLen = 0;
    for (let s = 0; s <= samplesPerStitch; s++) {
      const pt = evalQuadBezier3D(startA, controlM, endC, s / samplesPerStitch);
      if (s > 0) {
        arcLen += vLen(vSub(pt, samples[s - 1]!));
      }
      samples.push(pt);
    }

    return {
      stitchIndex: idx,
      face,
      startA,
      controlM,
      endC,
      slantAngleDeg: slantDeg,
      crownHeightMm,
      crossSectionWidthMm: wCross,
      crossSectionHeightMm: hCross,
      arcLengthMm: arcLen,
      samples,
    };
  };

  for (let i = 0; i < stitchCount; i++) {
    const h0 = input.holes[i]!;
    const h1 = input.holes[(i + 1) % input.holes.length]!;
    const front = buildArc(i, h0, h1, 'front', frontSlantDeg);
    const back = buildArc(i, h0, h1, 'back', backSlantDeg);
    frontArcs.push(front);
    backArcs.push(back);
    totalSurfaceThreadLengthMm += front.arcLengthMm + back.arcLengthMm;
  }

  return {
    profile: input.profile,
    stitchCount,
    frontSlantDeg,
    backSlantDeg,
    crownHeightMm,
    frontArcs,
    backArcs,
    totalSurfaceThreadLengthMm,
  };
}

// ---------------------------------------------------------------------------
// 4. 3D Interwoven Edge-Lacing Spline Ribbons & Discrete Frenet Curvature
// ---------------------------------------------------------------------------

export interface DarbouxEdgeHoleFrame {
  /** Mid-plane 3D lacing hole position `P_i` in mm. */
  readonly holePosition: Vec3;
  /** Corresponding mid-plane 3D raw outer edge point `E_i` in mm. */
  readonly edgePosition: Vec3;
  /** Unit edge tangent `T_i`. */
  readonly tangent: Vec3;
  /** Unit front face normal `N_i`. */
  readonly normal: Vec3;
  /** Unit outward edge normal `U_i` pointing from hole toward raw edge. */
  readonly outwardEdgeNormal: Vec3;
}

export interface Generate3DLaceRibbonInput {
  readonly holes: readonly DarbouxEdgeHoleFrame[];
  readonly laceSpec: LaceSpec;
  readonly patternKind: LacingPatternKind;
  readonly stackThicknessMm: number;
  /** Spline samples per ribbon pass (default `16`). */
  readonly samplesPerPass?: number;
  readonly closed?: boolean;
}

export interface LaceRibbonSample {
  readonly u: number;
  readonly position: Vec3;
  readonly tangent: Vec3;
  readonly ribbonNormal: Vec3;
  /** Radial over/under layering offset applied (`+0.55 t_L` over, `-0.45 t_L` under). */
  readonly radialLayerOffsetMm: number;
  /** Discrete Frenet curvature `kappa(u)` in `1/mm`. */
  readonly curvaturePerMm: number;
  /** Local bend radius `R(u) = 1 / kappa(u)` in mm (`Infinity` on straight spans). */
  readonly localBendRadiusMm: number;
  readonly exceedsMinBendRadius: boolean;
}

export interface LaceRibbonPass {
  readonly passIndex: number;
  readonly holeIndex: number;
  readonly strandIndex: 0 | 1;
  readonly layerRole: 'over' | 'under';
  readonly lengthMm: number;
  readonly minBendRadiusMm: number;
  readonly samples: readonly LaceRibbonSample[];
}

export interface LaceKinkRiskSample {
  readonly passIndex: number;
  readonly sampleIndex: number;
  readonly position: Vec3;
  readonly curvaturePerMm: number;
  readonly localBendRadiusMm: number;
  readonly minBendRadiusMm: number;
  readonly deficitMm: number;
}

export interface Generated3DLaceRibbons {
  readonly patternKind: LacingPatternKind;
  readonly laceSpec: LaceSpec;
  readonly passCount: number;
  readonly passes: readonly LaceRibbonPass[];
  readonly kinkRiskSamples: readonly LaceKinkRiskSample[];
  readonly hasKinkRisk: boolean;
  readonly minObservedBendRadiusMm: number;
  readonly totalSweptLengthMm: number;
}

/** Uniform centripetal/standard Catmull-Rom interpolation across control points. */
function evaluateCatmullRomSegment(
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  t: number,
): Vec3 {
  const t2 = t * t;
  const t3 = t2 * t;
  const out: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const v0 = p0[c]!;
    const v1 = p1[c]!;
    const v2 = p2[c]!;
    const v3 = p3[c]!;
    out[c] =
      0.5 *
      (2 * v1 +
        (-v0 + v2) * t +
        (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 +
        (-v0 + 3 * v1 - 3 * v2 + v3) * t3);
  }
  return out;
}

function sampleCatmullRomChain(
  controlPts: readonly Vec3[],
  totalSamples: number,
): readonly Vec3[] {
  const m = controlPts.length;
  if (m < 2) return [...controlPts];
  const segs = m - 1;
  const out: Vec3[] = [];
  for (let i = 0; i <= totalSamples; i++) {
    const globalU = (i / totalSamples) * segs;
    const segIdx = Math.min(segs - 1, Math.floor(globalU));
    const localT = globalU - segIdx;
    const p0 = controlPts[Math.max(0, segIdx - 1)]!;
    const p1 = controlPts[segIdx]!;
    const p2 = controlPts[Math.min(m - 1, segIdx + 1)]!;
    const p3 = controlPts[Math.min(m - 1, segIdx + 2)]!;
    out.push(evaluateCatmullRomSegment(p0, p1, p2, p3, localT));
  }
  return out;
}

/**
 * Exact discrete Frenet / Menger curvature from three consecutive 3D samples:
 * `kappa = 2 * ||(p1 - p0) x (p2 - p1)|| / (||p1 - p0|| * ||p2 - p1|| * ||p2 - p0||)`.
 */
function discreteFrenetCurvature(p0: Vec3, p1: Vec3, p2: Vec3): number {
  const d1 = vSub(p1, p0);
  const d2 = vSub(p2, p1);
  const d3 = vSub(p2, p0);
  const l1 = vLen(d1);
  const l2 = vLen(d2);
  const l3 = vLen(d3);
  const denom = l1 * l2 * l3;
  if (denom <= EPS) return 0;
  return (2 * vLen(vCross(d1, d2))) / denom;
}

/**
 * Generate 3D interwoven edge-lacing spline ribbons with over/under radial
 * Z-layering (`+0.55 t_L` / `-0.45 t_L`) and evaluate exact discrete Frenet
 * curvature `kappa(u)` at every sample, flagging every kink-risk sample where
 * `1 / kappa(u) < laceSpec.minBendRadiusMm` (Volume 5 §5.2).
 */
export function generate3DLaceRibbonPaths(
  input: Generate3DLaceRibbonInput,
): Generated3DLaceRibbons {
  if (input.holes.length < 2) {
    throw new LeatherMathError(
      'INVALID_PATH',
      'generate3DLaceRibbonPaths requires at least 2 lacing holes.',
    );
  }
  if (!Number.isFinite(input.stackThicknessMm) || input.stackThicknessMm <= 0) {
    throw new LeatherMathError('INVALID_HOLE_PARAMS', 'stackThicknessMm must be finite and > 0.');
  }

  const lace = input.laceSpec;
  const t = input.stackThicknessMm;
  const halfT = t * 0.5;
  const tL = lace.thicknessMm;
  const overOffset = 0.55 * tL;
  const underOffset = -0.45 * tL;
  const closed = input.closed ?? false;
  const intervalCount = closed ? input.holes.length : input.holes.length - 1;
  const samplesPerPass = Math.max(8, Math.round(input.samplesPerPass ?? 16));

  const isMultiLayerBraid =
    input.patternKind === 'lace-double-loop' ||
    input.patternKind === 'lace-triple-loop' ||
    input.patternKind === 'lace-mexican-round-1color' ||
    input.patternKind === 'lace-mexican-round-2color' ||
    input.patternKind === 'lace-spanish-edge' ||
    input.patternKind === 'lace-cross-whip';

  const passes: LaceRibbonPass[] = [];
  const kinkRiskSamples: LaceKinkRiskSample[] = [];
  let minObservedBendRadiusMm = Infinity;
  let totalSweptLengthMm = 0;

  const buildPass = (
    holeIdx: number,
    h0: DarbouxEdgeHoleFrame,
    h1: DarbouxEdgeHoleFrame,
    layerRole: 'over' | 'under',
    strandIndex: 0 | 1,
    crestShiftFrac: number,
  ): void => {
    const radialOffset = layerRole === 'over' ? overOffset : underOffset;
    const n0 = vNorm(h0.normal);
    const n1 = vNorm(h1.normal);
    const u0 = vNorm(h0.outwardEdgeNormal);
    const u1 = vNorm(h1.outwardEdgeNormal);
    const avgU = vNorm(vAdd(u0, u1));
    const avgN = vNorm(vAdd(n0, n1));

    const margin0 = vLen(vSub(h0.edgePosition, h0.holePosition));
    const margin1 = vLen(vSub(h1.edgePosition, h1.holePosition));
    const filletIn0 = Math.min(margin0 * 0.5, t * 0.35);
    const filletIn1 = Math.min(margin1 * 0.5, t * 0.35);

    const edgeMid = vAdd(
      vScale(h0.edgePosition, 1 - crestShiftFrac),
      vScale(h1.edgePosition, crestShiftFrac),
    );
    const crestOut = Math.max(0.1 * tL, 0.5 * tL + radialOffset);

    // 5-point physical edge-wrap Catmull-Rom control chain:
    // Front hole -> front shoulder -> outer edge crest -> back shoulder -> back hole.
    const c0 = vAdd(h0.holePosition, vScale(n0, halfT + 0.1 * tL));
    const c1 = vAdd(
      vSub(h0.edgePosition, vScale(u0, filletIn0)),
      vScale(n0, halfT + 0.5 * tL + radialOffset),
    );
    const c2 = vAdd(edgeMid, vScale(avgU, crestOut));
    const c3 = vAdd(
      vSub(h1.edgePosition, vScale(u1, filletIn1)),
      vScale(n1, -(halfT + 0.5 * tL + radialOffset)),
    );
    const c4 = vAdd(h1.holePosition, vScale(n1, -(halfT + 0.1 * tL)));

    const rawPts = sampleCatmullRomChain([c0, c1, c2, c3, c4], samplesPerPass);
    const passIndex = passes.length;
    const ribbonSamples: LaceRibbonSample[] = [];
    let passLen = 0;
    let passMinR = Infinity;

    for (let j = 0; j < rawPts.length; j++) {
      const pt = rawPts[j]!;
      const u = j / (rawPts.length - 1);
      if (j > 0) {
        passLen += vLen(vSub(pt, rawPts[j - 1]!));
      }
      const prev = rawPts[Math.max(0, j - 1)]!;
      const next = rawPts[Math.min(rawPts.length - 1, j + 1)]!;
      const tangent = vNorm(vSub(next, prev));

      // Blend ribbon normal smoothly from +N (front) -> +U (outer crest) -> -N (back).
      const phaseAngle = u * Math.PI;
      const ribbonNormal = vNorm(
        vAdd(vScale(avgN, Math.cos(phaseAngle)), vScale(avgU, Math.sin(phaseAngle))),
      );

      const kappa =
        j > 0 && j < rawPts.length - 1 ? discreteFrenetCurvature(prev, pt, next) : 0;
      const localBendRadiusMm = kappa > 1e-12 ? 1 / kappa : Infinity;
      const kink = localBendRadiusMm < lace.minBendRadiusMm;

      if (localBendRadiusMm < passMinR) passMinR = localBendRadiusMm;
      if (localBendRadiusMm < minObservedBendRadiusMm) {
        minObservedBendRadiusMm = localBendRadiusMm;
      }

      if (kink) {
        kinkRiskSamples.push({
          passIndex,
          sampleIndex: j,
          position: pt,
          curvaturePerMm: kappa,
          localBendRadiusMm,
          minBendRadiusMm: lace.minBendRadiusMm,
          deficitMm: lace.minBendRadiusMm - localBendRadiusMm,
        });
      }

      ribbonSamples.push({
        u,
        position: pt,
        tangent,
        ribbonNormal,
        radialLayerOffsetMm: radialOffset,
        curvaturePerMm: kappa,
        localBendRadiusMm,
        exceedsMinBendRadius: kink,
      });
    }

    totalSweptLengthMm += passLen;
    passes.push({
      passIndex,
      holeIndex: holeIdx,
      strandIndex,
      layerRole,
      lengthMm: passLen,
      minBendRadiusMm: passMinR,
      samples: ribbonSamples,
    });
  };

  for (let i = 0; i < intervalCount; i++) {
    const h0 = input.holes[i]!;
    const h1 = input.holes[(i + 1) % input.holes.length]!;
    const strandIdx: 0 | 1 =
      input.patternKind === 'lace-mexican-round-2color' && i % 2 === 1 ? 1 : 0;

    // Primary OVER edge-wrap pass.
    buildPass(i, h0, h1, 'over', strandIdx, 0.5);

    // Interlocking UNDER return/bight pass for multi-pass edge braids.
    if (isMultiLayerBraid) {
      buildPass(i, h1, h0, 'under', strandIdx, 0.35);
    }
  }

  return {
    patternKind: input.patternKind,
    laceSpec: lace,
    passCount: passes.length,
    passes,
    kinkRiskSamples,
    hasKinkRisk: kinkRiskSamples.length > 0,
    minObservedBendRadiusMm,
    totalSweptLengthMm,
  };
}
