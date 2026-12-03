/**
 * Headless Drag-Knife & Tangential/Oscillating Knife Kinematics (`M4.4`, `X-14`, `C-10`).
 *
 * Implements R4 §3.2, §4.2.2, and §4.2.3:
 * - Drag-knife trailing swivel kinematics: `C(s) = p(s) + r_b * t_hat(s)`
 * - Exact circular arc compensation: `R_spindle = sqrt(R^2 + r_b^2)`, `alpha_lead = atan2(r_b, R)`
 * - Tight-radius diagnostic (`DRAG_KNIFE_TIGHT_RADIUS`) when `R < 1.5 * r_b`
 * - Sharp corner overcut, retract, and constant-radius swivel arc (`||C(theta) - p_1|| === r_b`)
 * - Closed-loop start pre-orientation and end overlap (`loopOverlapMm`)
 * - Deterministic forward trailing-tip physics simulator (`simulateDragKnifeTip`)
 * - Tangential / oscillating knife kinematics (`r_b = 0`, continuously unwrapped C-axis,
 *   corner overcut + lift + rotate + plunge when `|dtheta| > liftAngleThresholdDeg`)
 *
 * Strictly headless pure TypeScript (zero DOM/Three.js/external deps), canonical IEEE-754 mm.
 */

import type { Vec2 } from '@sjcad/kernel';
import {
  curveEndPoint,
  curveStartPoint,
  discretizeCurve,
  dist2D,
  normalizeZero,
  type Contour2D,
  type ExportDiagnostic,
} from './export-2d-ir.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const EPS = 1e-12;

export const DEFAULT_DRAG_CORNER_OVERCUT_MM = 0.15;
export const DEFAULT_DRAG_SWIVEL_THRESHOLD_DEG = 10;
export const DEFAULT_DRAG_SWIVEL_MAX_STEP_DEG = 5;
export const DEFAULT_DRAG_LOOP_OVERLAP_MM = 0.5;
export const DEFAULT_TANGENTIAL_LIFT_THRESHOLD_DEG = 20;
export const DEFAULT_TANGENTIAL_CORNER_OVERCUT_MM = 0.2;
export const DRAG_KNIFE_TIGHT_RADIUS_FACTOR = 1.5;

/** Drag-knife kinematic compensation parameters (swivel blade trailing spindle center, R4 §3.2). */
export interface DragKnifeOptions {
  readonly mode: 'drag';
  /** Distance from spindle swivel axis to blade cutting tip in mm (strictly > 0). */
  readonly bladeOffsetMm: number;
  /** Extra linear overshoot past corner vertices in mm (default: 0.15, >= 0). */
  readonly cornerOvercutMm?: number | undefined;
  /** Minimum corner deflection angle in degrees that triggers a swivel arc (default: 10). */
  readonly swivelAngleThresholdDeg?: number | undefined;
  /** Maximum angular step in degrees along corner swivel arcs (default: 5). */
  readonly swivelMaxStepDeg?: number | undefined;
  /** Closed-loop start/end overlap in mm along the contour (default: 0.5, >= 0). */
  readonly loopOverlapMm?: number | undefined;
}

/** Powered tangential / oscillating knife parameters (active 4th C-axis orientation, R4 §3.2). */
export interface TangentialKnifeOptions {
  readonly mode: 'tangential';
  /** Corner angle change in degrees above which blade lifts before rotating C-axis (default: 20). */
  readonly liftAngleThresholdDeg?: number | undefined;
  /** Optional overcut past corner before lifting in mm (default: 0.2, >= 0). */
  readonly cornerOvercutMm?: number | undefined;
}

export type KnifeCompensationOptions = DragKnifeOptions | TangentialKnifeOptions;

/** Exact circular arc drag-knife compensation parameters (R4 §4.2.2). */
export interface DragKnifeArcCompensation {
  readonly nominalRadiusMm: number;
  readonly bladeOffsetMm: number;
  readonly spindleRadiusMm: number;
  readonly leadAngleRad: number;
  readonly isTightRadius: boolean;
}

/** Recorded corner swivel arc emitted during drag-knife compensation. */
export interface DragKnifeSwivelArc {
  readonly corner: Vec2;
  readonly radiusMm: number;
  readonly startAngleRad: number;
  readonly deflectionRad: number;
  readonly points: readonly Vec2[];
}

/** Recorded circular arc compensation emitted during drag-knife compensation. */
export interface DragKnifeCompensatedArcRecord {
  readonly center: Vec2;
  readonly nominalRadiusMm: number;
  readonly spindleRadiusMm: number;
  readonly leadAngleRad: number;
  readonly startAngleRad: number;
  readonly sweepAngleRad: number;
  readonly isTightRadius: boolean;
}

/** Result of drag-knife kinematic compensation for a single `Contour2D`. */
export interface DragKnifeCompensationResult {
  readonly mode: 'drag';
  readonly contourId: string;
  readonly bladeOffsetMm: number;
  readonly strokes: readonly (readonly Vec2[])[];
  readonly spindlePoints: readonly Vec2[];
  readonly swivelArcs: readonly DragKnifeSwivelArc[];
  readonly arcCompensations: readonly DragKnifeCompensatedArcRecord[];
  readonly diagnostics: readonly ExportDiagnostic[];
}

export type TangentialZAction = 'rapid' | 'plunge' | 'cut' | 'lift' | 'rotate';

/** Single motion step in a tangential / oscillating knife path. */
export interface TangentialKnifeStep {
  readonly xMm: number;
  readonly yMm: number;
  readonly penDown: boolean;
  readonly zAction: TangentialZAction;
  /** Continuously unwrapped C-axis orientation angle in radians. */
  readonly cAxisRad: number;
  /** Continuously unwrapped C-axis orientation angle in degrees. */
  readonly cAxisDeg: number;
}

/** Result of tangential-knife kinematic compensation for a single `Contour2D`. */
export interface TangentialKnifeCompensationResult {
  readonly mode: 'tangential';
  readonly contourId: string;
  readonly steps: readonly TangentialKnifeStep[];
  readonly strokes: readonly (readonly Vec2[])[];
  readonly cornerLiftCount: number;
  readonly diagnostics: readonly ExportDiagnostic[];
}

export type KnifeCompensationResult =
  | DragKnifeCompensationResult
  | TangentialKnifeCompensationResult;

/** Options for the forward trailing-tip drag-knife physics simulator. */
export interface SimulateDragKnifeTipOptions {
  /** Maximum integration step length along spindle segments in mm (default: min(0.05, r_b / 20)). */
  readonly stepSizeMm?: number | undefined;
  /** Optional explicit initial blade unit direction vector (from tip toward spindle). */
  readonly initialBladeDirection?: Vec2 | undefined;
  /** Chord tolerance in mm when sampling target contour curves for error evaluation (default: 0.01). */
  readonly evaluationChordTolMm?: number | undefined;
}

/** Output of the forward trailing-tip drag-knife physics simulator. */
export interface DragKnifeSimulationResult {
  readonly bladeOffsetMm: number;
  /** Simulated blade tip trajectory points in canonical mm. */
  readonly tipPoints: readonly Vec2[];
  /** Corresponding spindle positions in canonical mm. */
  readonly spindlePoints: readonly Vec2[];
  /** Maximum reconstruction error across contour corner vertices in mm. */
  readonly maxCornerErrorMm: number;
  /** Maximum error from dense target contour samples to the simulated tip path in mm. */
  readonly maxPathErrorMm: number;
  /** Maximum distance from any simulated tip point to the target contour in mm (includes deliberate overcuts). */
  readonly maxTipDeviationMm: number;
  /** Per-corner reconstruction error details in mm. */
  readonly cornerErrors: readonly { readonly corner: Vec2; readonly errorMm: number }[];
}

// ---------------------------------------------------------------------------
// Internal Geometry Helpers
// ---------------------------------------------------------------------------

type MotionSegment =
  | {
      readonly kind: 'line';
      readonly start: Vec2;
      readonly end: Vec2;
      readonly length: number;
      readonly startTangent: Vec2;
      readonly endTangent: Vec2;
    }
  | {
      readonly kind: 'arc';
      readonly center: Vec2;
      readonly radius: number;
      readonly startAngle: number;
      readonly sweepAngle: number;
      readonly start: Vec2;
      readonly end: Vec2;
      readonly length: number;
      readonly startTangent: Vec2;
      readonly endTangent: Vec2;
    };

function normalizeVec(dx: number, dy: number): Vec2 | null {
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len <= EPS) {
    return null;
  }
  return [dx / len, dy / len];
}

function wrapAnglePi(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}

function signedDeflectionRad(t1: Vec2, t2: Vec2): number {
  const cross = t1[0] * t2[1] - t1[1] * t2[0];
  const dot = t1[0] * t2[0] + t1[1] * t2[1];
  return Math.atan2(cross, dot);
}

function arcPointAt(center: Vec2, radius: number, angleRad: number): Vec2 {
  return [
    normalizeZero(center[0] + radius * Math.cos(angleRad)),
    normalizeZero(center[1] + radius * Math.sin(angleRad)),
  ];
}

function arcTangentAt(angleRad: number, ccw: boolean): Vec2 {
  return ccw
    ? [normalizeZero(-Math.sin(angleRad)), normalizeZero(Math.cos(angleRad))]
    : [normalizeZero(Math.sin(angleRad)), normalizeZero(-Math.cos(angleRad))];
}

function pushPointDedup(out: Vec2[], pt: Vec2, tol = 1e-11): void {
  const clean: Vec2 = [normalizeZero(pt[0]), normalizeZero(pt[1])];
  const prev = out[out.length - 1];
  if (prev === undefined || dist2D(prev, clean) > tol) {
    out.push(clean);
  }
}

function pointToSegmentDist(pt: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-24) {
    return dist2D(pt, a);
  }
  const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / lenSq));
  return Math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy));
}

function pointToPolylineDist(pt: Vec2, polyline: readonly Vec2[]): number {
  if (polyline.length === 0) {
    return Number.POSITIVE_INFINITY;
  }
  if (polyline.length === 1) {
    return dist2D(pt, polyline[0]!);
  }
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < polyline.length; i += 1) {
    const d = pointToSegmentDist(pt, polyline[i - 1]!, polyline[i]!);
    if (d < best) {
      best = d;
    }
  }
  return best;
}

function pointToMotionSegmentDist(pt: Vec2, seg: MotionSegment): number {
  if (seg.kind === 'line') {
    return pointToSegmentDist(pt, seg.start, seg.end);
  }
  const dx = pt[0] - seg.center[0];
  const dy = pt[1] - seg.center[1];
  const radialDist = Math.hypot(dx, dy);
  if (Math.abs(seg.sweepAngle) >= 2 * Math.PI - 1e-9) {
    return Math.abs(radialDist - seg.radius);
  }
  const angle = Math.atan2(dy, dx);
  let rel = angle - seg.startAngle;
  if (seg.sweepAngle >= 0) {
    while (rel < 0) rel += 2 * Math.PI;
    while (rel >= 2 * Math.PI) rel -= 2 * Math.PI;
    if (rel <= seg.sweepAngle + 1e-7) {
      return Math.abs(radialDist - seg.radius);
    }
  } else {
    while (rel > 0) rel -= 2 * Math.PI;
    while (rel <= -2 * Math.PI) rel += 2 * Math.PI;
    if (rel >= seg.sweepAngle - 1e-7) {
      return Math.abs(radialDist - seg.radius);
    }
  }
  return Math.min(dist2D(pt, seg.start), dist2D(pt, seg.end));
}

function arcSubdivisionCount(radius: number, absSweepRad: number, chordTolMm: number): number {
  const tol = Math.max(1e-6, chordTolMm);
  const ratio = Math.min(1, tol / Math.max(EPS, radius));
  const maxAngle = ratio >= 1 ? Math.PI / 8 : 2 * Math.acos(1 - ratio);
  // Also cap step at <= 5 degrees so arc tangents & trailing kinematics stay ultra-smooth
  const effectiveMaxAngle = Math.min(maxAngle, 5 * DEG_TO_RAD);
  return Math.max(2, Math.ceil(absSweepRad / Math.max(1e-4, effectiveMaxAngle)));
}

function decomposeContourToMotionSegments(
  contour: Contour2D,
  chordTolMm: number,
  diagnostics: ExportDiagnostic[],
): MotionSegment[] {
  const segments: MotionSegment[] = [];

  for (const curve of contour.curves) {
    switch (curve.kind) {
      case 'line': {
        const len = dist2D(curve.start, curve.end);
        if (len <= 1e-10) {
          diagnostics.push({
            severity: 'warning',
            code: 'DEGENERATE_CURVE_SKIPPED',
            contourId: contour.id,
            message: `Skipped zero-length line segment in contour "${contour.id}".`,
          });
          continue;
        }
        const tan = normalizeVec(curve.end[0] - curve.start[0], curve.end[1] - curve.start[1]);
        if (tan === null) continue;
        segments.push({
          kind: 'line',
          start: curve.start,
          end: curve.end,
          length: len,
          startTangent: tan,
          endTangent: tan,
        });
        break;
      }
      case 'arc': {
        const r = Math.abs(curve.radius);
        const absSweep = Math.abs(curve.sweepAngle);
        if (r <= 1e-10 || absSweep <= 1e-10) {
          diagnostics.push({
            severity: 'warning',
            code: 'DEGENERATE_CURVE_SKIPPED',
            contourId: contour.id,
            message: `Skipped degenerate arc in contour "${contour.id}".`,
          });
          continue;
        }
        const ccw = curve.sweepAngle > 0;
        const start = curveStartPoint(curve);
        const end = curveEndPoint(curve);
        const endAngle = curve.startAngle + curve.sweepAngle;
        segments.push({
          kind: 'arc',
          center: curve.center,
          radius: r,
          startAngle: curve.startAngle,
          sweepAngle: curve.sweepAngle,
          start,
          end,
          length: r * absSweep,
          startTangent: arcTangentAt(curve.startAngle, ccw),
          endTangent: arcTangentAt(endAngle, ccw),
        });
        break;
      }
      case 'circle': {
        const r = Math.abs(curve.radius);
        if (r <= 1e-10) {
          diagnostics.push({
            severity: 'warning',
            code: 'DEGENERATE_CURVE_SKIPPED',
            contourId: contour.id,
            message: `Skipped degenerate circle in contour "${contour.id}".`,
          });
          continue;
        }
        const start: Vec2 = [curve.center[0] + r, curve.center[1]];
        segments.push({
          kind: 'arc',
          center: curve.center,
          radius: r,
          startAngle: 0,
          sweepAngle: 2 * Math.PI,
          start,
          end: start,
          length: 2 * Math.PI * r,
          startTangent: [0, 1],
          endTangent: [0, 1],
        });
        break;
      }
      case 'cubic-bezier':
      case 'bspline':
      case 'polyline': {
        const pts = discretizeCurve(curve, chordTolMm);
        for (let i = 1; i < pts.length; i += 1) {
          const a = pts[i - 1]!;
          const b = pts[i]!;
          const len = dist2D(a, b);
          if (len <= 1e-10) continue;
          const tan = normalizeVec(b[0] - a[0], b[1] - a[1]);
          if (tan === null) continue;
          segments.push({
            kind: 'line',
            start: a,
            end: b,
            length: len,
            startTangent: tan,
            endTangent: tan,
          });
        }
        break;
      }
    }
  }

  return segments;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/** Validate knife compensation options, throwing `RangeError` on invalid numeric inputs. */
export function validateKnifeCompensationOptions(options: KnifeCompensationOptions): void {
  if (options.mode === 'drag') {
    if (!Number.isFinite(options.bladeOffsetMm) || options.bladeOffsetMm <= 0) {
      throw new RangeError(
        `Drag-knife bladeOffsetMm must be a positive finite number, received ${String(options.bladeOffsetMm)}.`,
      );
    }
    const overcut = options.cornerOvercutMm ?? DEFAULT_DRAG_CORNER_OVERCUT_MM;
    if (!Number.isFinite(overcut) || overcut < 0) {
      throw new RangeError(
        `Drag-knife cornerOvercutMm must be a finite non-negative number, received ${String(overcut)}.`,
      );
    }
    const threshold = options.swivelAngleThresholdDeg ?? DEFAULT_DRAG_SWIVEL_THRESHOLD_DEG;
    if (!Number.isFinite(threshold) || threshold <= 0 || threshold >= 180) {
      throw new RangeError(
        `Drag-knife swivelAngleThresholdDeg must be in (0, 180), received ${String(threshold)}.`,
      );
    }
    const maxStep = options.swivelMaxStepDeg ?? DEFAULT_DRAG_SWIVEL_MAX_STEP_DEG;
    if (!Number.isFinite(maxStep) || maxStep <= 0 || maxStep > 45) {
      throw new RangeError(
        `Drag-knife swivelMaxStepDeg must be in (0, 45], received ${String(maxStep)}.`,
      );
    }
    const overlap = options.loopOverlapMm ?? DEFAULT_DRAG_LOOP_OVERLAP_MM;
    if (!Number.isFinite(overlap) || overlap < 0) {
      throw new RangeError(
        `Drag-knife loopOverlapMm must be a finite non-negative number, received ${String(overlap)}.`,
      );
    }
    return;
  }

  const liftThreshold = options.liftAngleThresholdDeg ?? DEFAULT_TANGENTIAL_LIFT_THRESHOLD_DEG;
  if (!Number.isFinite(liftThreshold) || liftThreshold <= 0 || liftThreshold >= 180) {
    throw new RangeError(
      `Tangential-knife liftAngleThresholdDeg must be in (0, 180), received ${String(liftThreshold)}.`,
    );
  }
  const overcut = options.cornerOvercutMm ?? DEFAULT_TANGENTIAL_CORNER_OVERCUT_MM;
  if (!Number.isFinite(overcut) || overcut < 0) {
    throw new RangeError(
      `Tangential-knife cornerOvercutMm must be a finite non-negative number, received ${String(overcut)}.`,
    );
  }
}

// ---------------------------------------------------------------------------
// Exact Circular Arc Compensation (R4 §4.2.2)
// ---------------------------------------------------------------------------

/**
 * Compute exact Pythagorean drag-knife spindle arc compensation for a circular tip arc of
 * radius `R` and trailing offset `r_b`:
 * `R_spindle = sqrt(R^2 + r_b^2)`, `alpha_lead = atan2(r_b, R)`.
 */
export function computeDragKnifeArcCompensation(
  nominalRadiusMm: number,
  bladeOffsetMm: number,
): DragKnifeArcCompensation {
  if (!Number.isFinite(nominalRadiusMm) || nominalRadiusMm <= 0) {
    throw new RangeError(
      `nominalRadiusMm must be a positive finite number, received ${String(nominalRadiusMm)}.`,
    );
  }
  if (!Number.isFinite(bladeOffsetMm) || bladeOffsetMm <= 0) {
    throw new RangeError(
      `bladeOffsetMm must be a positive finite number, received ${String(bladeOffsetMm)}.`,
    );
  }
  return {
    nominalRadiusMm,
    bladeOffsetMm,
    spindleRadiusMm: Math.hypot(nominalRadiusMm, bladeOffsetMm),
    leadAngleRad: Math.atan2(bladeOffsetMm, nominalRadiusMm),
    isTightRadius: nominalRadiusMm < DRAG_KNIFE_TIGHT_RADIUS_FACTOR * bladeOffsetMm,
  };
}

// ---------------------------------------------------------------------------
// Drag-Knife Compensation (R4 §4.2.2)
// ---------------------------------------------------------------------------

function emitSwivelArc(
  corner: Vec2,
  bladeOffsetMm: number,
  inTangent: Vec2,
  deflectionRad: number,
  maxStepRad: number,
  spindlePoints: Vec2[],
  swivelArcs: DragKnifeSwivelArc[],
): void {
  const startAngle = Math.atan2(inTangent[1], inTangent[0]);
  const steps = Math.max(2, Math.ceil(Math.abs(deflectionRad) / maxStepRad));
  const arcPts: Vec2[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const theta = startAngle + (deflectionRad * i) / steps;
    const pt = arcPointAt(corner, bladeOffsetMm, theta);
    arcPts.push(pt);
    pushPointDedup(spindlePoints, pt);
  }
  swivelArcs.push({
    corner,
    radiusMm: bladeOffsetMm,
    startAngleRad: startAngle,
    deflectionRad,
    points: arcPts,
  });
}

function emitCompensatedArcSpindlePoints(
  center: Vec2,
  spindleRadiusMm: number,
  spindleStartAngle: number,
  sweepAngle: number,
  chordTolMm: number,
  out: Vec2[],
): void {
  const steps = arcSubdivisionCount(spindleRadiusMm, Math.abs(sweepAngle), chordTolMm);
  for (let i = 0; i <= steps; i += 1) {
    const angle = spindleStartAngle + (sweepAngle * i) / steps;
    pushPointDedup(out, arcPointAt(center, spindleRadiusMm, angle));
  }
}

/**
 * Apply drag-knife trailing swivel compensation (`C(s) = p(s) + r_b * t_hat(s)`) to a single `Contour2D`.
 */
export function compensateDragKnifeContour(
  contour: Contour2D,
  options: DragKnifeOptions,
  chordToleranceMm = 0.025,
): DragKnifeCompensationResult {
  validateKnifeCompensationOptions(options);
  if (!Number.isFinite(chordToleranceMm) || chordToleranceMm <= 0) {
    throw new RangeError(
      `chordToleranceMm must be a positive finite number, received ${String(chordToleranceMm)}.`,
    );
  }

  const rB = options.bladeOffsetMm;
  const cornerOvercutMm = options.cornerOvercutMm ?? DEFAULT_DRAG_CORNER_OVERCUT_MM;
  const swivelThresholdRad = (options.swivelAngleThresholdDeg ?? DEFAULT_DRAG_SWIVEL_THRESHOLD_DEG) * DEG_TO_RAD;
  const swivelMaxStepRad = (options.swivelMaxStepDeg ?? DEFAULT_DRAG_SWIVEL_MAX_STEP_DEG) * DEG_TO_RAD;
  const loopOverlapMm = options.loopOverlapMm ?? DEFAULT_DRAG_LOOP_OVERLAP_MM;

  const diagnostics: ExportDiagnostic[] = [];
  const segments = decomposeContourToMotionSegments(contour, chordToleranceMm, diagnostics);

  if (segments.length === 0) {
    return {
      mode: 'drag',
      contourId: contour.id,
      bladeOffsetMm: rB,
      strokes: [],
      spindlePoints: [],
      swivelArcs: [],
      arcCompensations: [],
      diagnostics,
    };
  }

  const spindlePoints: Vec2[] = [];
  const swivelArcs: DragKnifeSwivelArc[] = [];
  const arcCompensations: DragKnifeCompensatedArcRecord[] = [];

  // Pre-orient spindle at start of contour along initial tangent t_hat_0
  const firstSeg = segments[0]!;
  pushPointDedup(spindlePoints, [
    firstSeg.start[0] + rB * firstSeg.startTangent[0],
    firstSeg.start[1] + rB * firstSeg.startTangent[1],
  ]);

  const emitTransition = (
    vertex: Vec2,
    inTan: Vec2,
    outTan: Vec2,
    allowOvercut: boolean,
  ): void => {
    const deflection = signedDeflectionRad(inTan, outTan);
    const needsSwivel = Math.abs(deflection) > swivelThresholdRad;
    if (allowOvercut && cornerOvercutMm > 0 && needsSwivel) {
      // Advance to overcut point, then retract cleanly to p_1 + r_b * t_hat_1 so blade tip anchors at p_1
      pushPointDedup(spindlePoints, [
        vertex[0] + (rB + cornerOvercutMm) * inTan[0],
        vertex[1] + (rB + cornerOvercutMm) * inTan[1],
      ]);
      pushPointDedup(spindlePoints, [
        vertex[0] + rB * inTan[0],
        vertex[1] + rB * inTan[1],
      ]);
    }
    if (needsSwivel) {
      emitSwivelArc(vertex, rB, inTan, deflection, swivelMaxStepRad, spindlePoints, swivelArcs);
    } else if (Math.abs(deflection) > 1e-6) {
      pushPointDedup(spindlePoints, [
        vertex[0] + rB * outTan[0],
        vertex[1] + rB * outTan[1],
      ]);
    }
  };

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i]!;

    if (seg.kind === 'line') {
      const cStart: Vec2 = [
        seg.start[0] + rB * seg.startTangent[0],
        seg.start[1] + rB * seg.startTangent[1],
      ];
      const cEnd: Vec2 = [
        seg.end[0] + rB * seg.endTangent[0],
        seg.end[1] + rB * seg.endTangent[1],
      ];
      pushPointDedup(spindlePoints, cStart);
      pushPointDedup(spindlePoints, cEnd);
    } else {
      const arcComp = computeDragKnifeArcCompensation(seg.radius, rB);
      const dir = seg.sweepAngle >= 0 ? 1 : -1;
      const spindleStartAngle = seg.startAngle + dir * arcComp.leadAngleRad;

      arcCompensations.push({
        center: seg.center,
        nominalRadiusMm: seg.radius,
        spindleRadiusMm: arcComp.spindleRadiusMm,
        leadAngleRad: arcComp.leadAngleRad,
        startAngleRad: seg.startAngle,
        sweepAngleRad: seg.sweepAngle,
        isTightRadius: arcComp.isTightRadius,
      });

      if (arcComp.isTightRadius) {
        diagnostics.push({
          severity: 'warning',
          code: 'DRAG_KNIFE_TIGHT_RADIUS',
          contourId: contour.id,
          message: `Drag-knife arc radius ${seg.radius.toFixed(4)} mm in contour "${contour.id}" is tighter than 1.5 * bladeOffsetMm (${(DRAG_KNIFE_TIGHT_RADIUS_FACTOR * rB).toFixed(4)} mm).`,
        });
      }

      emitCompensatedArcSpindlePoints(
        seg.center,
        arcComp.spindleRadiusMm,
        spindleStartAngle,
        seg.sweepAngle,
        chordToleranceMm,
        spindlePoints,
      );
    }

    // Handle corner transition to next segment
    const nextSeg = segments[i + 1];
    if (nextSeg !== undefined) {
      emitTransition(seg.end, seg.endTangent, nextSeg.startTangent, seg.kind === 'line');
    } else if (!contour.closed && seg.kind === 'line' && cornerOvercutMm > 0) {
      // Open-contour end overcut
      pushPointDedup(spindlePoints, [
        seg.end[0] + (rB + cornerOvercutMm) * seg.endTangent[0],
        seg.end[1] + (rB + cornerOvercutMm) * seg.endTangent[1],
      ]);
    }
  }

  // Closed-loop closing corner transition and loop overlap past start vertex
  if (contour.closed) {
    const lastSeg = segments[segments.length - 1]!;
    emitTransition(firstSeg.start, lastSeg.endTangent, firstSeg.startTangent, lastSeg.kind === 'line');

    if (loopOverlapMm > 0) {
      const overlap = Math.min(loopOverlapMm, firstSeg.length);
      if (overlap > 1e-9) {
        if (firstSeg.kind === 'line') {
          pushPointDedup(spindlePoints, [
            firstSeg.start[0] + (rB + overlap) * firstSeg.startTangent[0],
            firstSeg.start[1] + (rB + overlap) * firstSeg.startTangent[1],
          ]);
        } else {
          const arcComp = computeDragKnifeArcCompensation(firstSeg.radius, rB);
          const dir = firstSeg.sweepAngle >= 0 ? 1 : -1;
          const spindleStartAngle = firstSeg.startAngle + dir * arcComp.leadAngleRad;
          const overlapSweep = dir * (overlap / firstSeg.radius);
          emitCompensatedArcSpindlePoints(
            firstSeg.center,
            arcComp.spindleRadiusMm,
            spindleStartAngle,
            overlapSweep,
            chordToleranceMm,
            spindlePoints,
          );
        }
      }
    }
  }

  return {
    mode: 'drag',
    contourId: contour.id,
    bladeOffsetMm: rB,
    strokes: spindlePoints.length >= 2 ? [spindlePoints] : [],
    spindlePoints,
    swivelArcs,
    arcCompensations,
    diagnostics,
  };
}

// ---------------------------------------------------------------------------
// Forward Trailing-Tip Physics Simulator (`X-14`, `C-10`)
// ---------------------------------------------------------------------------

function extractTargetCornersAndSamples(
  contour: Contour2D,
  chordTolMm: number,
): {
  readonly segments: readonly MotionSegment[];
  readonly corners: readonly Vec2[];
  readonly denseSamples: readonly Vec2[];
} {
  const dummyDiags: ExportDiagnostic[] = [];
  const segments = decomposeContourToMotionSegments(contour, chordTolMm, dummyDiags);
  const corners: Vec2[] = [];
  const denseSamples: Vec2[] = [];

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i]!;
    if (seg.kind === 'line') {
      const steps = Math.max(4, Math.ceil(seg.length / Math.max(0.25, chordTolMm * 20)));
      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps;
        denseSamples.push([
          seg.start[0] + t * (seg.end[0] - seg.start[0]),
          seg.start[1] + t * (seg.end[1] - seg.start[1]),
        ]);
      }
    } else {
      const steps = Math.max(16, arcSubdivisionCount(seg.radius, Math.abs(seg.sweepAngle), chordTolMm));
      for (let s = 0; s <= steps; s += 1) {
        const ang = seg.startAngle + (seg.sweepAngle * s) / steps;
        denseSamples.push(arcPointAt(seg.center, seg.radius, ang));
      }
    }

    const nextSeg = segments[i + 1] ?? (contour.closed ? segments[0] : undefined);
    if (nextSeg !== undefined) {
      const dtheta = Math.abs(signedDeflectionRad(seg.endTangent, nextSeg.startTangent));
      if (dtheta > 1 * DEG_TO_RAD) {
        corners.push(seg.end);
      }
    }
  }

  return { segments, corners, denseSamples };
}

/**
 * Deterministic forward kinematics simulator for a trailing swivel drag-knife.
 *
 * Integrates the blade tip `T(s)` along the spindle path `C(s)` under the rigid non-holonomic
 * constraint `||C(s) - T(s)|| = bladeOffsetMm` with `dT/ds` directed along `(C - T) / r_b`,
 * then measures corner and path reconstruction error against `targetContour`.
 */
export function simulateDragKnifeTip(
  spindlePath: readonly Vec2[],
  targetContour: Contour2D,
  bladeOffsetMm: number,
  options?: SimulateDragKnifeTipOptions,
): DragKnifeSimulationResult {
  if (!Number.isFinite(bladeOffsetMm) || bladeOffsetMm <= 0) {
    throw new RangeError(
      `bladeOffsetMm must be a positive finite number, received ${String(bladeOffsetMm)}.`,
    );
  }
  const evalTolMm = options?.evaluationChordTolMm ?? 0.01;
  const stepSizeMm = options?.stepSizeMm ?? Math.min(0.05, bladeOffsetMm / 20);
  if (!Number.isFinite(stepSizeMm) || stepSizeMm <= 0) {
    throw new RangeError(
      `stepSizeMm must be a positive finite number, received ${String(stepSizeMm)}.`,
    );
  }

  const { segments, corners, denseSamples } = extractTargetCornersAndSamples(targetContour, evalTolMm);

  if (spindlePath.length === 0) {
    return {
      bladeOffsetMm,
      tipPoints: [],
      spindlePoints: [],
      maxCornerErrorMm: Number.POSITIVE_INFINITY,
      maxPathErrorMm: Number.POSITIVE_INFINITY,
      maxTipDeviationMm: Number.POSITIVE_INFINITY,
      cornerErrors: corners.map((corner) => ({ corner, errorMm: Number.POSITIVE_INFINITY })),
    };
  }

  // Determine initial blade direction u_hat_0 (from tip toward spindle)
  let initDir: Vec2 | null = null;
  if (options?.initialBladeDirection !== undefined) {
    initDir = normalizeVec(options.initialBladeDirection[0], options.initialBladeDirection[1]);
  }
  if (initDir === null && segments.length > 0) {
    initDir = segments[0]!.startTangent;
  }
  if (initDir === null && spindlePath.length >= 2) {
    for (let i = 1; i < spindlePath.length; i += 1) {
      const candidate = normalizeVec(
        spindlePath[i]![0] - spindlePath[i - 1]![0],
        spindlePath[i]![1] - spindlePath[i - 1]![1],
      );
      if (candidate !== null) {
        initDir = candidate;
        break;
      }
    }
  }
  const u0: Vec2 = initDir ?? [1, 0];

  const c0 = spindlePath[0]!;
  let tipX = c0[0] - bladeOffsetMm * u0[0];
  let tipY = c0[1] - bladeOffsetMm * u0[1];

  const tipPoints: Vec2[] = [[normalizeZero(tipX), normalizeZero(tipY)]];
  const simSpindlePoints: Vec2[] = [[normalizeZero(c0[0]), normalizeZero(c0[1])]];

  // Integrate rigid trailing-blade constraint along every spindle segment with fine substeps
  for (let i = 1; i < spindlePath.length; i += 1) {
    const a = spindlePath[i - 1]!;
    const b = spindlePath[i]!;
    const segLen = dist2D(a, b);
    if (!Number.isFinite(segLen) || segLen > 1e6) {
      throw new RangeError('spindlePath contains invalid segment length.');
    }
    if (segLen <= EPS) {
      continue;
    }
    const substeps = Math.max(1, Math.ceil(segLen / stepSizeMm));
    for (let s = 1; s <= substeps; s += 1) {
      const t = s / substeps;
      const cx = a[0] + t * (b[0] - a[0]);
      const cy = a[1] + t * (b[1] - a[1]);
      const vx = cx - tipX;
      const vy = cy - tipY;
      const dist = Math.hypot(vx, vy);
      if (dist > EPS) {
        const invDist = 1 / dist;
        tipX = cx - bladeOffsetMm * vx * invDist;
        tipY = cy - bladeOffsetMm * vy * invDist;
      }
      simSpindlePoints.push([normalizeZero(cx), normalizeZero(cy)]);
      tipPoints.push([normalizeZero(tipX), normalizeZero(tipY)]);
    }
  }

  // Evaluate corner reconstruction errors
  const cornerErrors: { readonly corner: Vec2; readonly errorMm: number }[] = [];
  let maxCornerErrorMm = 0;
  for (const corner of corners) {
    const err = pointToPolylineDist(corner, tipPoints);
    cornerErrors.push({ corner, errorMm: err });
    if (err > maxCornerErrorMm) {
      maxCornerErrorMm = err;
    }
  }

  // Evaluate target-to-tip path reconstruction error
  let maxPathErrorMm = 0;
  for (const sample of denseSamples) {
    const err = pointToPolylineDist(sample, tipPoints);
    if (err > maxPathErrorMm) {
      maxPathErrorMm = err;
    }
  }

  // Evaluate tip-to-target maximum deviation
  let maxTipDeviationMm = 0;
  if (segments.length > 0) {
    for (const tp of tipPoints) {
      let best = Number.POSITIVE_INFINITY;
      for (const seg of segments) {
        const d = pointToMotionSegmentDist(tp, seg);
        if (d < best) {
          best = d;
        }
      }
      if (best > maxTipDeviationMm) {
        maxTipDeviationMm = best;
      }
    }
  }

  return {
    bladeOffsetMm,
    tipPoints,
    spindlePoints: simSpindlePoints,
    maxCornerErrorMm,
    maxPathErrorMm,
    maxTipDeviationMm,
    cornerErrors,
  };
}

// ---------------------------------------------------------------------------
// Tangential / Oscillating Knife Kinematics (R4 §4.2.3)
// ---------------------------------------------------------------------------

/**
 * Compute powered tangential / oscillating knife motion steps (`r_b = 0`) with continuously
 * unwrapped C-axis orientation and corner overcut/lift/rotate/plunge for `|dtheta| > liftAngleThresholdDeg`.
 */
export function compensateTangentialKnifeContour(
  contour: Contour2D,
  options: TangentialKnifeOptions,
  chordToleranceMm = 0.025,
): TangentialKnifeCompensationResult {
  validateKnifeCompensationOptions(options);
  if (!Number.isFinite(chordToleranceMm) || chordToleranceMm <= 0) {
    throw new RangeError(
      `chordToleranceMm must be a positive finite number, received ${String(chordToleranceMm)}.`,
    );
  }

  const liftThresholdRad =
    (options.liftAngleThresholdDeg ?? DEFAULT_TANGENTIAL_LIFT_THRESHOLD_DEG) * DEG_TO_RAD;
  const cornerOvercutMm = options.cornerOvercutMm ?? DEFAULT_TANGENTIAL_CORNER_OVERCUT_MM;

  const diagnostics: ExportDiagnostic[] = [];
  const segments = decomposeContourToMotionSegments(contour, chordToleranceMm, diagnostics);

  if (segments.length === 0) {
    return {
      mode: 'tangential',
      contourId: contour.id,
      steps: [],
      strokes: [],
      cornerLiftCount: 0,
      diagnostics,
    };
  }

  const steps: TangentialKnifeStep[] = [];
  const strokes: Vec2[][] = [];
  let activeStroke: Vec2[] = [];
  let cornerLiftCount = 0;

  let currentCAxisRad = Math.atan2(segments[0]!.startTangent[1], segments[0]!.startTangent[0]);

  const unwrapTo = (tangent: Vec2): number => {
    const raw = Math.atan2(tangent[1], tangent[0]);
    const delta = wrapAnglePi(raw - currentCAxisRad);
    currentCAxisRad += delta;
    return currentCAxisRad;
  };

  const emitStep = (pt: Vec2, penDown: boolean, zAction: TangentialZAction, cRad: number): void => {
    const xMm = normalizeZero(pt[0]);
    const yMm = normalizeZero(pt[1]);
    steps.push({
      xMm,
      yMm,
      penDown,
      zAction,
      cAxisRad: normalizeZero(cRad),
      cAxisDeg: normalizeZero(cRad * RAD_TO_DEG),
    });

    if (penDown) {
      if (zAction === 'plunge') {
        if (activeStroke.length >= 2) {
          strokes.push(activeStroke);
        }
        activeStroke = [[xMm, yMm]];
      } else {
        pushPointDedup(activeStroke, [xMm, yMm]);
      }
    } else if (activeStroke.length >= 2) {
      strokes.push(activeStroke);
      activeStroke = [];
    } else if (zAction === 'lift') {
      activeStroke = [];
    }
  };

  // Start contour: rapid to start point oriented along t_0, then plunge
  const startPt = segments[0]!.start;
  emitStep(startPt, false, 'rapid', currentCAxisRad);
  emitStep(startPt, true, 'plunge', currentCAxisRad);

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i]!;

    if (seg.kind === 'line') {
      const cRad = unwrapTo(seg.endTangent);
      emitStep(seg.end, true, 'cut', cRad);
    } else {
      const ccw = seg.sweepAngle > 0;
      const count = arcSubdivisionCount(seg.radius, Math.abs(seg.sweepAngle), chordToleranceMm);
      for (let s = 1; s <= count; s += 1) {
        const ang = seg.startAngle + (seg.sweepAngle * s) / count;
        const pt = arcPointAt(seg.center, seg.radius, ang);
        const tan = arcTangentAt(ang, ccw);
        const cRad = unwrapTo(tan);
        emitStep(pt, true, 'cut', cRad);
      }
    }

    const nextSeg = segments[i + 1];
    if (nextSeg !== undefined) {
      const deflection = signedDeflectionRad(seg.endTangent, nextSeg.startTangent);
      if (Math.abs(deflection) > liftThresholdRad) {
        cornerLiftCount += 1;
        // Overcut past corner along incoming tangent while blade is still down
        if (cornerOvercutMm > 0) {
          const overPt: Vec2 = [
            seg.end[0] + cornerOvercutMm * seg.endTangent[0],
            seg.end[1] + cornerOvercutMm * seg.endTangent[1],
          ];
          emitStep(overPt, true, 'cut', currentCAxisRad);
          emitStep(overPt, false, 'lift', currentCAxisRad);
        } else {
          emitStep(seg.end, false, 'lift', currentCAxisRad);
        }
        // Rotate C-axis cleanly to outgoing tangent (unwrapped) at vertex p_1, then plunge
        currentCAxisRad += deflection;
        emitStep(seg.end, false, 'rotate', currentCAxisRad);
        emitStep(seg.end, true, 'plunge', currentCAxisRad);
      }
    }
  }

  // Final overcut on closed sharp closing corner or open endpoint, then lift
  const lastSeg = segments[segments.length - 1]!;
  if (contour.closed && cornerOvercutMm > 0) {
    const closeDeflection = Math.abs(
      signedDeflectionRad(lastSeg.endTangent, segments[0]!.startTangent),
    );
    if (closeDeflection > liftThresholdRad) {
      const overPt: Vec2 = [
        lastSeg.end[0] + cornerOvercutMm * lastSeg.endTangent[0],
        lastSeg.end[1] + cornerOvercutMm * lastSeg.endTangent[1],
      ];
      emitStep(overPt, true, 'cut', currentCAxisRad);
      emitStep(overPt, false, 'lift', currentCAxisRad);
    } else {
      emitStep(lastSeg.end, false, 'lift', currentCAxisRad);
    }
  } else {
    emitStep(lastSeg.end, false, 'lift', currentCAxisRad);
  }

  if (activeStroke.length >= 2) {
    strokes.push(activeStroke);
  }

  return {
    mode: 'tangential',
    contourId: contour.id,
    steps,
    strokes,
    cornerLiftCount,
    diagnostics,
  };
}

/** Unified dispatcher applying either drag-knife or tangential-knife compensation to a `Contour2D`. */
export function compensateContourForKnife(
  contour: Contour2D,
  options: KnifeCompensationOptions,
  chordToleranceMm = 0.025,
): KnifeCompensationResult {
  if (options.mode === 'drag') {
    return compensateDragKnifeContour(contour, options, chordToleranceMm);
  }
  return compensateTangentialKnifeContour(contour, options, chordToleranceMm);
}
