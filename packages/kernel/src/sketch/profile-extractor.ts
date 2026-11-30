import type {
  SketchArcEntity,
  SketchCircleEntity,
  SketchEllipseEntity,
  SketchEntityId,
  SketchLineEntity,
  SketchPointId,
  Vec2,
} from './sketch-schema.js';
import {
  discretizeSketchSpline2D,
  type M4SketchEntity,
  type SketchSplineEntity,
} from './sketch-spline.js';

export interface ExtractSketchProfilesOptions {
  /**
   * Maximum chordal sagitta deviation in mm when discretizing closed `SketchEllipseEntity` loops
   * (defaults to `toleranceMm`).
   */
  readonly curveApproxToleranceMm?: number | undefined;
}

export type SketchProfileId = string;

export type SketchProfileSegment =
  | {
      readonly kind: 'line';
      readonly sourceEntityId: SketchEntityId;
      readonly start: Vec2;
      readonly end: Vec2;
    }
  | {
      readonly kind: 'arc';
      readonly sourceEntityId: SketchEntityId;
      readonly center: Vec2;
      readonly radius: number;
      readonly start: Vec2;
      /** Exact angular bisector on the arc (for 3-point OCCT makeArcEdge). */
      readonly mid: Vec2;
      readonly end: Vec2;
      readonly startAngle: number;
      /** Signed sweep angle in (-2π, 2π): > 0 CCW, < 0 CW. */
      readonly sweepAngle: number;
    }
  | {
      readonly kind: 'circle';
      readonly sourceEntityId: SketchEntityId;
      readonly center: Vec2;
      readonly radius: number;
      readonly ccw: boolean;
    };

/** Additive exact native OCCT ellipse/elliptical-arc profile segment (`F-02` / `BRepKernel`). */
export interface SketchProfileEllipseSegment {
  readonly kind: 'ellipse';
  readonly sourceEntityId: SketchEntityId;
  readonly center: Vec2;
  /** Unit 2D vector along the ellipse major radius in sketch coordinates. */
  readonly majorAxisDir: Vec2;
  readonly majorRadius: number;
  readonly minorRadius: number;
  /** Start parameter angle in radians in the ellipse local frame. */
  readonly startAngle: number;
  /** End parameter angle in radians (`endAngle > startAngle`; `endAngle - startAngle === 2π` for full ellipse). */
  readonly endAngle: number;
  /** True if local minor axis is +90° CCW from `majorAxisDir`; false if -90° CW. */
  readonly ccw: boolean;
  readonly start: Vec2;
  readonly end: Vec2;
}

/** Additive exact native OCCT B-spline profile segment (`F-02` / `BRepKernel`). */
export interface SketchProfileBSplineSegment {
  readonly kind: 'bspline';
  readonly sourceEntityId: SketchEntityId;
  readonly degree: number;
  readonly controlPoints: readonly Vec2[];
  readonly weights: readonly number[] | null;
  /** Strictly increasing unique knot vector matching `multiplicities`. */
  readonly knots: readonly number[];
  /** OCCT knot multiplicity vector matching `knots`. */
  readonly multiplicities: readonly number[];
  readonly periodic: boolean;
  readonly start: Vec2;
  readonly end: Vec2;
}

/** Extended profile segment union supporting exact native OCCT ellipse & BSpline edges alongside line/arc/circle. */
export type BRepProfileSegment =
  | SketchProfileSegment
  | SketchProfileEllipseSegment
  | SketchProfileBSplineSegment;

/** Single closed planar contour in sketch 2D coordinates. */
export interface SketchProfileLoop<TSeg extends BRepProfileSegment = SketchProfileSegment> {
  readonly id: string;
  readonly segments: readonly TSeg[];
  /** Exact analytical signed area in mm^2 (> 0 CCW outer, < 0 CW hole). */
  readonly signedArea: number;
  readonly boundingBox2D: {
    readonly min: Vec2;
    readonly max: Vec2;
  };
}

/** A closed planar region ready for OCCT makeFace + addHolesInFace. */
export interface SketchProfileRegion<TSeg extends BRepProfileSegment = SketchProfileSegment> {
  readonly id: SketchProfileId;
  /** Strictly CCW outer boundary loop (signedArea > 0). */
  readonly outerLoop: SketchProfileLoop<TSeg>;
  /** Strictly CW direct inner hole loops (each signedArea < 0). */
  readonly holeLoops: readonly SketchProfileLoop<TSeg>[];
  /** Net analytical planar area = outerLoop.signedArea + sum(holeLoops.signedArea) > 0. */
  readonly area: number;
  /** Nesting depth in the sketch containment tree (0 = outermost, 2 = island inside hole). */
  readonly depth: number;
}

const TWO_PI = 2 * Math.PI;
const HALF_PI = 0.5 * Math.PI;
const THREE_HALF_PI = 1.5 * Math.PI;
const ANGLE_TIE_EPS = 1e-9;

function mod2Pi(angle: number): number {
  let a = angle % TWO_PI;
  if (a < 0) a += TWO_PI;
  if (a >= TWO_PI - ANGLE_TIE_EPS) a = 0;
  return a;
}

function dist2(a: Vec2, b: Vec2): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function circlePoint(center: Vec2, radius: number, angle: number): Vec2 {
  return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)];
}

interface LinePrimitive {
  readonly kind: 'line';
  readonly sourceEntityId: SketchEntityId;
  readonly p0: Vec2;
  readonly p1: Vec2;
  readonly length: number;
  readonly splits: number[];
}

interface ArcPrimitive {
  readonly kind: 'arc';
  readonly sourceEntityId: SketchEntityId;
  readonly center: Vec2;
  readonly radius: number;
  /** Canonicalized CCW start angle in [0, 2π). */
  readonly startAngle: number;
  /** Canonicalized CCW sweep angle in (0, 2π). */
  readonly sweep: number;
  readonly start: Vec2;
  readonly end: Vec2;
  readonly splits: number[];
}

interface CirclePrimitive {
  readonly kind: 'circle';
  readonly sourceEntityId: SketchEntityId;
  readonly center: Vec2;
  readonly radius: number;
  readonly splits: number[];
}

type ArrangementPrimitive = LinePrimitive | ArcPrimitive | CirclePrimitive;

interface ElementaryEdge {
  readonly kind: 'line' | 'arc';
  readonly sourceEntityId: SketchEntityId;
  readonly v0: number;
  readonly v1: number;
  readonly p0: Vec2;
  readonly p1: Vec2;
  readonly center?: Vec2;
  readonly radius?: number;
  readonly startAngle?: number;
  readonly sweep?: number; // always > 0 (CCW from v0 to v1)
}

interface HalfEdge {
  readonly id: number;
  readonly edgeIndex: number;
  readonly origin: number;
  readonly dest: number;
  readonly twin: number;
  readonly outAngle: number;
  readonly curvature: number;
  readonly segment: SketchProfileSegment;
}

function isPointOnLineParam(prim: LinePrimitive, pt: Vec2, tol: number): number | null {
  const dx = prim.p1[0] - prim.p0[0];
  const dy = prim.p1[1] - prim.p0[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0) return null;
  const wx = pt[0] - prim.p0[0];
  const wy = pt[1] - prim.p0[1];
  const t = (wx * dx + wy * dy) / lenSq;
  const tTol = tol / prim.length;
  if (t < -tTol || t > 1 + tTol) return null;
  const tClamped = Math.max(0, Math.min(1, t));
  const px = prim.p0[0] + tClamped * dx;
  const py = prim.p0[1] + tClamped * dy;
  if (Math.hypot(pt[0] - px, pt[1] - py) > tol) return null;
  return tClamped;
}

function isPointOnArcParam(prim: ArcPrimitive, pt: Vec2, tol: number): number | null {
  const rDist = Math.hypot(pt[0] - prim.center[0], pt[1] - prim.center[1]);
  if (Math.abs(rDist - prim.radius) > tol) return null;
  const ang = mod2Pi(Math.atan2(pt[1] - prim.center[1], pt[0] - prim.center[0]));
  let u = ang - prim.startAngle;
  while (u < 0) u += TWO_PI;
  while (u >= TWO_PI) u -= TWO_PI;
  const angTol = tol / prim.radius;
  if (u <= prim.sweep + angTol) {
    return Math.max(0, Math.min(prim.sweep, u));
  }
  if (TWO_PI - u <= angTol) {
    return 0;
  }
  return null;
}

function isPointOnCircleParam(prim: CirclePrimitive, pt: Vec2, tol: number): number | null {
  const rDist = Math.hypot(pt[0] - prim.center[0], pt[1] - prim.center[1]);
  if (Math.abs(rDist - prim.radius) > tol) return null;
  return mod2Pi(Math.atan2(pt[1] - prim.center[1], pt[0] - prim.center[0]));
}

function addPointSplit(prim: ArrangementPrimitive, pt: Vec2, tol: number): void {
  if (prim.kind === 'line') {
    const t = isPointOnLineParam(prim, pt, tol);
    if (t !== null) {
      const tTol = tol / prim.length;
      if (t > tTol && t < 1 - tTol) {
        prim.splits.push(t);
      }
    }
  } else if (prim.kind === 'arc') {
    const u = isPointOnArcParam(prim, pt, tol);
    if (u !== null) {
      const angTol = tol / prim.radius;
      if (u > angTol && u < prim.sweep - angTol) {
        prim.splits.push(u);
      }
    }
  } else {
    const ang = isPointOnCircleParam(prim, pt, tol);
    if (ang !== null) {
      prim.splits.push(ang);
    }
  }
}

function intersectLineLine(a: LinePrimitive, b: LinePrimitive, tol: number): void {
  const dax = a.p1[0] - a.p0[0];
  const day = a.p1[1] - a.p0[1];
  const dbx = b.p1[0] - b.p0[0];
  const dby = b.p1[1] - b.p0[1];
  const denom = dax * dby - day * dbx;

  if (Math.abs(denom) > 1e-12 * a.length * b.length) {
    const rx = b.p0[0] - a.p0[0];
    const ry = b.p0[1] - a.p0[1];
    const ta = (rx * dby - ry * dbx) / denom;
    const tb = (rx * day - ry * dax) / denom;
    const tolA = tol / a.length;
    const tolB = tol / b.length;
    if (ta >= -tolA && ta <= 1 + tolA && tb >= -tolB && tb <= 1 + tolB) {
      const tcA = Math.max(0, Math.min(1, ta));
      const pt: Vec2 = [a.p0[0] + tcA * dax, a.p0[1] + tcA * day];
      addPointSplit(a, pt, tol);
      addPointSplit(b, pt, tol);
    }
  }

  // Always check endpoints against interiors (handles T-junctions & collinear overlaps).
  addPointSplit(a, b.p0, tol);
  addPointSplit(a, b.p1, tol);
  addPointSplit(b, a.p0, tol);
  addPointSplit(b, a.p1, tol);
}

function intersectLineCircular(
  line: LinePrimitive,
  circ: ArcPrimitive | CirclePrimitive,
  tol: number,
): void {
  const dx = line.p1[0] - line.p0[0];
  const dy = line.p1[1] - line.p0[1];
  const ax = line.p0[0] - circ.center[0];
  const ay = line.p0[1] - circ.center[1];
  const A = dx * dx + dy * dy;
  const B = 2 * (ax * dx + ay * dy);
  const C = ax * ax + ay * ay - circ.radius * circ.radius;
  const disc = B * B - 4 * A * C;

  const candidatePoints: Vec2[] = [];
  if (disc >= 0) {
    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-B - sqrtDisc) / (2 * A);
    const t2 = (-B + sqrtDisc) / (2 * A);
    candidatePoints.push([line.p0[0] + t1 * dx, line.p0[1] + t1 * dy]);
    if (sqrtDisc > 1e-12 * A) {
      candidatePoints.push([line.p0[0] + t2 * dx, line.p0[1] + t2 * dy]);
    }
  } else {
    // Near-tangency check within tolerance.
    const tClosest = -B / (2 * A);
    const pt: Vec2 = [line.p0[0] + tClosest * dx, line.p0[1] + tClosest * dy];
    if (Math.abs(dist2(pt, circ.center) - circ.radius) <= tol) {
      candidatePoints.push(pt);
    }
  }

  for (const pt of candidatePoints) {
    const onLine = isPointOnLineParam(line, pt, tol) !== null;
    const onCirc =
      circ.kind === 'arc'
        ? isPointOnArcParam(circ, pt, tol) !== null
        : isPointOnCircleParam(circ, pt, tol) !== null;
    if (onLine && onCirc) {
      addPointSplit(line, pt, tol);
      addPointSplit(circ, pt, tol);
    }
  }

  // Endpoint-on-interior checks.
  addPointSplit(circ, line.p0, tol);
  addPointSplit(circ, line.p1, tol);
  if (circ.kind === 'arc') {
    addPointSplit(line, circ.start, tol);
    addPointSplit(line, circ.end, tol);
  }
}

function intersectCircularCircular(
  a: ArcPrimitive | CirclePrimitive,
  b: ArcPrimitive | CirclePrimitive,
  tol: number,
): void {
  const dx = b.center[0] - a.center[0];
  const dy = b.center[1] - a.center[1];
  const d = Math.hypot(dx, dy);

  if (d > tol && d <= a.radius + b.radius + tol && d >= Math.abs(a.radius - b.radius) - tol) {
    const distToRadical = (a.radius * a.radius - b.radius * b.radius + d * d) / (2 * d);
    const hSq = a.radius * a.radius - distToRadical * distToRadical;
    const ux = dx / d;
    const uy = dy / d;
    const mx = a.center[0] + distToRadical * ux;
    const my = a.center[1] + distToRadical * uy;

    const candidatePoints: Vec2[] = [];
    if (hSq <= 0) {
      candidatePoints.push([mx, my]);
    } else {
      const h = Math.sqrt(hSq);
      candidatePoints.push([mx - h * uy, my + h * ux]);
      candidatePoints.push([mx + h * uy, my - h * ux]);
    }

    for (const pt of candidatePoints) {
      const onA =
        a.kind === 'arc'
          ? isPointOnArcParam(a, pt, tol) !== null
          : isPointOnCircleParam(a, pt, tol) !== null;
      const onB =
        b.kind === 'arc'
          ? isPointOnArcParam(b, pt, tol) !== null
          : isPointOnCircleParam(b, pt, tol) !== null;
      if (onA && onB) {
        addPointSplit(a, pt, tol);
        addPointSplit(b, pt, tol);
      }
    }
  }

  // Endpoint-on-interior checks (also handles concentric overlapping arcs).
  if (a.kind === 'arc') {
    addPointSplit(b, a.start, tol);
    addPointSplit(b, a.end, tol);
  }
  if (b.kind === 'arc') {
    addPointSplit(a, b.start, tol);
    addPointSplit(a, b.end, tol);
  }
}

function dedupeSortedNumbers(values: readonly number[], eps: number): number[] {
  if (values.length === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const result: number[] = [sorted[0]!];
  for (let i = 1; i < sorted.length; i++) {
    const v = sorted[i]!;
    if (v - result[result.length - 1]! > eps) {
      result.push(v);
    }
  }
  return result;
}

class VertexWelder {
  readonly #tol: number;
  readonly #sumX: number[] = [];
  readonly #sumY: number[] = [];
  readonly #count: number[] = [];

  constructor(toleranceMm: number) {
    this.#tol = toleranceMm;
  }

  addPoint(pt: Vec2): number {
    for (let i = 0; i < this.#count.length; i++) {
      const cx = this.#sumX[i]! / this.#count[i]!;
      const cy = this.#sumY[i]! / this.#count[i]!;
      if (Math.hypot(pt[0] - cx, pt[1] - cy) <= this.#tol) {
        this.#sumX[i]! += pt[0];
        this.#sumY[i]! += pt[1];
        this.#count[i]! += 1;
        return i;
      }
    }
    const id = this.#count.length;
    this.#sumX.push(pt[0]);
    this.#sumY.push(pt[1]);
    this.#count.push(1);
    return id;
  }

  getVertex(id: number): Vec2 {
    const c = this.#count[id]!;
    return [this.#sumX[id]! / c, this.#sumY[id]! / c];
  }

  get vertexCount(): number {
    return this.#count.length;
  }
}

function computeSegmentSignedArea(seg: SketchProfileSegment): number {
  switch (seg.kind) {
    case 'line':
      return 0.5 * (seg.start[0] * seg.end[1] - seg.end[0] * seg.start[1]);
    case 'arc':
      return (
        0.5 * (seg.start[0] * seg.end[1] - seg.end[0] * seg.start[1]) +
        0.5 * seg.radius * seg.radius * (seg.sweepAngle - Math.sin(seg.sweepAngle))
      );
    case 'circle':
      return (seg.ccw ? 1 : -1) * Math.PI * seg.radius * seg.radius;
  }
}

function isAngleStrictlyInsideArc(
  angle: number,
  startAngle: number,
  sweepAngle: number,
): boolean {
  if (sweepAngle > 0) {
    let delta = angle - startAngle;
    while (delta < 0) delta += TWO_PI;
    while (delta >= TWO_PI) delta -= TWO_PI;
    return delta > 0 && delta < sweepAngle;
  }
  let delta = startAngle - angle;
  while (delta < 0) delta += TWO_PI;
  while (delta >= TWO_PI) delta -= TWO_PI;
  return delta > 0 && delta < -sweepAngle;
}

function computeLoopBoundingBox(segments: readonly SketchProfileSegment[]): {
  readonly min: Vec2;
  readonly max: Vec2;
} {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  const includePoint = (pt: Vec2): void => {
    if (pt[0] < minX) minX = pt[0];
    if (pt[1] < minY) minY = pt[1];
    if (pt[0] > maxX) maxX = pt[0];
    if (pt[1] > maxY) maxY = pt[1];
  };

  const cardinals = [0, HALF_PI, Math.PI, THREE_HALF_PI] as const;

  for (const seg of segments) {
    if (seg.kind === 'line') {
      includePoint(seg.start);
      includePoint(seg.end);
    } else if (seg.kind === 'circle') {
      includePoint([seg.center[0] - seg.radius, seg.center[1] - seg.radius]);
      includePoint([seg.center[0] + seg.radius, seg.center[1] + seg.radius]);
    } else {
      includePoint(seg.start);
      includePoint(seg.end);
      for (const cardinal of cardinals) {
        if (isAngleStrictlyInsideArc(cardinal, seg.startAngle, seg.sweepAngle)) {
          includePoint(circlePoint(seg.center, seg.radius, cardinal));
        }
      }
    }
  }

  return {
    min: [minX, minY],
    max: [maxX, maxY],
  };
}

function reverseSegment(seg: SketchProfileSegment): SketchProfileSegment {
  switch (seg.kind) {
    case 'line':
      return {
        kind: 'line',
        sourceEntityId: seg.sourceEntityId,
        start: seg.end,
        end: seg.start,
      };
    case 'arc': {
      const endAngle = mod2Pi(seg.startAngle + seg.sweepAngle);
      return {
        kind: 'arc',
        sourceEntityId: seg.sourceEntityId,
        center: seg.center,
        radius: seg.radius,
        start: seg.end,
        mid: seg.mid,
        end: seg.start,
        startAngle: endAngle,
        sweepAngle: -seg.sweepAngle,
      };
    }
    case 'circle':
      return {
        kind: 'circle',
        sourceEntityId: seg.sourceEntityId,
        center: seg.center,
        radius: seg.radius,
        ccw: !seg.ccw,
      };
  }
}

function reverseLoop(loop: SketchProfileLoop): SketchProfileLoop {
  const reversedSegments: SketchProfileSegment[] = [];
  for (let i = loop.segments.length - 1; i >= 0; i--) {
    reversedSegments.push(reverseSegment(loop.segments[i]!));
  }
  return {
    id: loop.id,
    segments: reversedSegments,
    signedArea: -loop.signedArea,
    boundingBox2D: loop.boundingBox2D,
  };
}

function pointDistanceToSegment(pt: Vec2, seg: SketchProfileSegment): number {
  if (seg.kind === 'circle') {
    return Math.abs(dist2(pt, seg.center) - seg.radius);
  }
  if (seg.kind === 'line') {
    const dx = seg.end[0] - seg.start[0];
    const dy = seg.end[1] - seg.start[1];
    const lenSq = dx * dx + dy * dy;
    if (lenSq <= 0) return dist2(pt, seg.start);
    const t = Math.max(0, Math.min(1, ((pt[0] - seg.start[0]) * dx + (pt[1] - seg.start[1]) * dy) / lenSq));
    return Math.hypot(pt[0] - (seg.start[0] + t * dx), pt[1] - (seg.start[1] + t * dy));
  }
  const ang = mod2Pi(Math.atan2(pt[1] - seg.center[1], pt[0] - seg.center[0]));
  if (isAngleStrictlyInsideArc(ang, seg.startAngle, seg.sweepAngle)) {
    return Math.abs(dist2(pt, seg.center) - seg.radius);
  }
  return Math.min(dist2(pt, seg.start), dist2(pt, seg.end));
}

function pointDistanceToLoop(pt: Vec2, loop: SketchProfileLoop): number {
  let minD = Number.POSITIVE_INFINITY;
  for (const seg of loop.segments) {
    const d = pointDistanceToSegment(pt, seg);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Exact analytical horizontal +X ray crossing parity test against a closed loop
 * composed of lines, circular arcs, or a full circle.
 */
function isPointStrictlyInsideLoop(pt: Vec2, loop: SketchProfileLoop, tol: number): boolean {
  const [px, py] = pt;
  if (
    px < loop.boundingBox2D.min[0] - tol ||
    px > loop.boundingBox2D.max[0] + tol ||
    py < loop.boundingBox2D.min[1] - tol ||
    py > loop.boundingBox2D.max[1] + tol
  ) {
    return false;
  }

  if (loop.segments.length === 1 && loop.segments[0]!.kind === 'circle') {
    const circ = loop.segments[0]!;
    return dist2(pt, circ.center) < circ.radius - tol;
  }

  let inside = false;
  for (const seg of loop.segments) {
    if (seg.kind === 'line') {
      const y1 = seg.start[1];
      const y2 = seg.end[1];
      if ((y1 <= py && y2 > py) || (y2 <= py && y1 > py)) {
        const xInt = seg.start[0] + ((py - y1) / (y2 - y1)) * (seg.end[0] - seg.start[0]);
        if (xInt > px) {
          inside = !inside;
        }
      }
    } else if (seg.kind === 'arc') {
      // Canonicalize sub-arc direction to CCW for y-monotone splitting at π/2 and 3π/2.
      const ccwStart = seg.sweepAngle >= 0 ? seg.startAngle : mod2Pi(seg.startAngle + seg.sweepAngle);
      const ccwSweep = Math.abs(seg.sweepAngle);

      const breakOffsets: number[] = [0, ccwSweep];
      for (const extAngle of [HALF_PI, THREE_HALF_PI]) {
        let delta = extAngle - ccwStart;
        while (delta < 0) delta += TWO_PI;
        while (delta >= TWO_PI) delta -= TWO_PI;
        if (delta > 1e-12 && delta < ccwSweep - 1e-12) {
          breakOffsets.push(delta);
        }
      }
      breakOffsets.sort((a, b) => a - b);

      for (let i = 0; i < breakOffsets.length - 1; i++) {
        const u0 = breakOffsets[i]!;
        const u1 = breakOffsets[i + 1]!;
        const a0 = ccwStart + u0;
        const a1 = ccwStart + u1;
        const aMid = mod2Pi(ccwStart + 0.5 * (u0 + u1));
        const y0 = seg.center[1] + seg.radius * Math.sin(a0);
        const y1 = seg.center[1] + seg.radius * Math.sin(a1);
        if ((y0 <= py && y1 > py) || (y1 <= py && y0 > py)) {
          const dy = py - seg.center[1];
          const dx = Math.sqrt(Math.max(0, seg.radius * seg.radius - dy * dy));
          // Right semicircle cos(aMid) >= 0 -> x = cx + dx; left semicircle -> x = cx - dx.
          const xInt = Math.cos(aMid) >= 0 ? seg.center[0] + dx : seg.center[0] - dx;
          if (xInt > px) {
            inside = !inside;
          }
        }
      }
    }
  }
  return inside;
}

function pickSamplePointForContainment(
  inner: SketchProfileLoop,
  outer: SketchProfileLoop,
  tol: number,
): Vec2 | null {
  for (const seg of inner.segments) {
    if (seg.kind === 'circle') {
      const candidates: Vec2[] = [
        [seg.center[0] + seg.radius, seg.center[1]],
        [seg.center[0], seg.center[1] + seg.radius],
        [seg.center[0] - seg.radius, seg.center[1]],
        [seg.center[0], seg.center[1] - seg.radius],
        seg.center,
      ];
      for (const c of candidates) {
        if (pointDistanceToLoop(c, outer) > tol) {
          return c;
        }
      }
    } else if (seg.kind === 'line') {
      const mid: Vec2 = [
        0.5 * (seg.start[0] + seg.end[0]),
        0.5 * (seg.start[1] + seg.end[1]),
      ];
      if (pointDistanceToLoop(mid, outer) > tol) {
        return mid;
      }
    } else {
      if (pointDistanceToLoop(seg.mid, outer) > tol) {
        return seg.mid;
      }
    }
  }
  return null;
}

function isLoopStrictlyContainedIn(
  inner: SketchProfileLoop,
  outer: SketchProfileLoop,
  tol: number,
): boolean {
  if (outer.signedArea <= inner.signedArea + tol * tol) {
    return false;
  }
  if (
    inner.boundingBox2D.min[0] < outer.boundingBox2D.min[0] - tol ||
    inner.boundingBox2D.max[0] > outer.boundingBox2D.max[0] + tol ||
    inner.boundingBox2D.min[1] < outer.boundingBox2D.min[1] - tol ||
    inner.boundingBox2D.max[1] > outer.boundingBox2D.max[1] + tol
  ) {
    return false;
  }
  const sample = pickSamplePointForContainment(inner, outer, tol);
  if (sample === null) {
    return false;
  }
  return isPointStrictlyInsideLoop(sample, outer, tol);
}

function makeArcSegment(
  sourceEntityId: SketchEntityId,
  center: Vec2,
  radius: number,
  start: Vec2,
  end: Vec2,
  startAngle: number,
  sweepAngle: number,
): SketchProfileSegment {
  const midAngle = startAngle + 0.5 * sweepAngle;
  return {
    kind: 'arc',
    sourceEntityId,
    center,
    radius,
    start,
    mid: circlePoint(center, radius, midAngle),
    end,
    startAngle: mod2Pi(startAngle),
    sweepAngle,
  };
}

function ellipsePoint(
  center: Vec2,
  majorRadius: number,
  minorRadius: number,
  cosRot: number,
  sinRot: number,
  angle: number,
): Vec2 {
  const lx = majorRadius * Math.cos(angle);
  const ly = minorRadius * Math.sin(angle);
  return [
    center[0] + lx * cosRot - ly * sinRot,
    center[1] + lx * sinRot + ly * cosRot,
  ];
}

function computeEllipseDiscretizationCount(
  majorRadius: number,
  minorRadius: number,
  approxTol: number,
  weldTol: number,
): number {
  const rMax = Math.max(majorRadius, minorRadius);
  const rMin = Math.min(majorRadius, minorRadius);
  const ratio = Math.min(0.999999, Math.max(1e-12, approxTol / rMax));
  const dTheta = 2 * Math.acos(1 - ratio);
  const targetN = Math.ceil(TWO_PI / Math.max(dTheta, 1e-6));
  const maxByChord = Math.max(8, Math.floor((TWO_PI * rMin) / (3 * weldTol)));
  const clamped = Math.min(Math.max(targetN, 32), Math.min(2048, maxByChord));
  const rounded4 = Math.max(8, Math.ceil(clamped / 4) * 4);
  return Math.min(rounded4, Math.max(8, maxByChord));
}

function getPrimitiveAabb(prim: ArrangementPrimitive): readonly [number, number, number, number] {
  if (prim.kind === 'line') {
    return [
      Math.min(prim.p0[0], prim.p1[0]),
      Math.min(prim.p0[1], prim.p1[1]),
      Math.max(prim.p0[0], prim.p1[0]),
      Math.max(prim.p0[1], prim.p1[1]),
    ];
  }
  return [
    prim.center[0] - prim.radius,
    prim.center[1] - prim.radius,
    prim.center[0] + prim.radius,
    prim.center[1] + prim.radius,
  ];
}

/**
 * Extract closed planar regions (CCW outer loops paired with strictly CW direct inner hole loops)
 * from solved 2D sketch entities via planar arrangement splitting, dangling-edge pruning,
 * DCEL half-edge traversal with `(tangentAngle, signedCurvature)` ordering, exact Green's-theorem
 * signed areas, and analytical containment-tree construction.
 */
export function extractSketchProfiles(
  entities: readonly M4SketchEntity[],
  toleranceMm: number,
  options?: ExtractSketchProfilesOptions,
): readonly SketchProfileRegion[] {
  if (!Number.isFinite(toleranceMm) || toleranceMm <= 0) {
    throw new RangeError(
      `Profile extraction tolerance must be a positive finite number, received ${String(toleranceMm)}`,
    );
  }
  const curveApproxTol = options?.curveApproxToleranceMm ?? toleranceMm;
  if (!Number.isFinite(curveApproxTol) || curveApproxTol <= 0) {
    throw new RangeError(
      `Profile curveApproxToleranceMm must be a positive finite number, received ${String(curveApproxTol)}`,
    );
  }

  // 1. Index all sketch points and filter non-construction curve primitives.
  const pointMap = new Map<SketchPointId, Vec2>();
  for (const entity of entities) {
    if (entity.kind === 'point') {
      pointMap.set(entity.id, [entity.x, entity.y]);
    }
  }

  const primitives: ArrangementPrimitive[] = [];
  for (const entity of entities) {
    if (entity.construction || entity.kind === 'point') {
      continue;
    }
    if (entity.kind === 'line') {
      const lineEntity: SketchLineEntity = entity;
      const p0 = pointMap.get(lineEntity.startPointId);
      const p1 = pointMap.get(lineEntity.endPointId);
      if (p0 === undefined || p1 === undefined) {
        continue;
      }
      const len = dist2(p0, p1);
      if (len <= toleranceMm) {
        continue;
      }
      primitives.push({
        kind: 'line',
        sourceEntityId: lineEntity.id,
        p0,
        p1,
        length: len,
        splits: [0, 1],
      });
    } else if (entity.kind === 'arc') {
      const arcEntity: SketchArcEntity = entity;
      const center = pointMap.get(arcEntity.centerPointId);
      const rawStart = pointMap.get(arcEntity.startPointId);
      const rawEnd = pointMap.get(arcEntity.endPointId);
      if (center === undefined || rawStart === undefined || rawEnd === undefined) {
        continue;
      }
      if (!Number.isFinite(arcEntity.radius) || arcEntity.radius <= toleranceMm) {
        continue;
      }
      // Canonicalize to CCW direction for uniform arrangement splitting.
      const start = arcEntity.ccw ? rawStart : rawEnd;
      const end = arcEntity.ccw ? rawEnd : rawStart;
      const aStart = mod2Pi(Math.atan2(start[1] - center[1], start[0] - center[0]));
      const aEnd = mod2Pi(Math.atan2(end[1] - center[1], end[0] - center[0]));
      let sweep = aEnd - aStart;
      while (sweep <= 0) sweep += TWO_PI;
      while (sweep > TWO_PI) sweep -= TWO_PI;
      if (sweep * arcEntity.radius <= toleranceMm || (TWO_PI - sweep) * arcEntity.radius <= toleranceMm) {
        continue;
      }
      primitives.push({
        kind: 'arc',
        sourceEntityId: arcEntity.id,
        center,
        radius: arcEntity.radius,
        startAngle: aStart,
        sweep,
        start,
        end,
        splits: [0, sweep],
      });
    } else if (entity.kind === 'circle') {
      const circleEntity: SketchCircleEntity = entity;
      const center = pointMap.get(circleEntity.centerPointId);
      if (center === undefined) {
        continue;
      }
      if (!Number.isFinite(circleEntity.radius) || circleEntity.radius <= toleranceMm) {
        continue;
      }
      primitives.push({
        kind: 'circle',
        sourceEntityId: circleEntity.id,
        center,
        radius: circleEntity.radius,
        splits: [],
      });
    } else if (entity.kind === 'ellipse') {
      const ellipseEntity: SketchEllipseEntity = entity;
      const center = pointMap.get(ellipseEntity.centerPointId);
      if (center === undefined) {
        continue;
      }
      if (
        !Number.isFinite(ellipseEntity.majorRadius) ||
        ellipseEntity.majorRadius <= toleranceMm ||
        !Number.isFinite(ellipseEntity.minorRadius) ||
        ellipseEntity.minorRadius <= toleranceMm ||
        !Number.isFinite(ellipseEntity.rotationRad)
      ) {
        continue;
      }
      const nSegs = computeEllipseDiscretizationCount(
        ellipseEntity.majorRadius,
        ellipseEntity.minorRadius,
        curveApproxTol,
        toleranceMm,
      );
      const cosRot = Math.cos(ellipseEntity.rotationRad);
      const sinRot = Math.sin(ellipseEntity.rotationRad);
      const verts: Vec2[] = [];
      for (let i = 0; i < nSegs; i++) {
        verts.push(
          ellipsePoint(
            center,
            ellipseEntity.majorRadius,
            ellipseEntity.minorRadius,
            cosRot,
            sinRot,
            (TWO_PI * i) / nSegs,
          ),
        );
      }
      for (let i = 0; i < nSegs; i++) {
        const p0 = verts[i]!;
        const p1 = verts[(i + 1) % nSegs]!;
        const len = dist2(p0, p1);
        if (len <= toleranceMm) {
          continue;
        }
        primitives.push({
          kind: 'line',
          sourceEntityId: ellipseEntity.id,
          p0,
          p1,
          length: len,
          splits: [0, 1],
        });
      }
    } else if (entity.kind === 'spline') {
      const splineEntity: SketchSplineEntity = entity;
      let pts: readonly Vec2[];
      try {
        pts = discretizeSketchSpline2D(splineEntity, pointMap, curveApproxTol);
      } catch {
        continue;
      }
      if (pts.length < 2) {
        continue;
      }
      let prev = pts[0]!;
      for (let i = 1; i < pts.length; i++) {
        const next = pts[i]!;
        const isLast = i === pts.length - 1;
        const len = dist2(prev, next);
        if (len <= toleranceMm && !isLast) {
          continue;
        }
        if (len <= toleranceMm) {
          continue;
        }
        primitives.push({
          kind: 'line',
          sourceEntityId: splineEntity.id,
          p0: prev,
          p1: next,
          length: len,
          splits: [0, 1],
        });
        prev = next;
      }
    }
  }

  // 2. Pairwise exact intersections + endpoint-on-interior splits (with AABB culling).
  const aabbs = primitives.map(getPrimitiveAabb);
  for (let i = 0; i < primitives.length; i++) {
    const a = primitives[i]!;
    const aBox = aabbs[i]!;
    for (let j = i + 1; j < primitives.length; j++) {
      const bBox = aabbs[j]!;
      if (
        aBox[2] + toleranceMm < bBox[0] ||
        bBox[2] + toleranceMm < aBox[0] ||
        aBox[3] + toleranceMm < bBox[1] ||
        bBox[3] + toleranceMm < aBox[1]
      ) {
        continue;
      }
      const b = primitives[j]!;
      if (a.kind === 'line' && b.kind === 'line') {
        intersectLineLine(a, b, toleranceMm);
      } else if (a.kind === 'line' && b.kind !== 'line') {
        intersectLineCircular(a, b, toleranceMm);
      } else if (a.kind !== 'line' && b.kind === 'line') {
        intersectLineCircular(b, a, toleranceMm);
      } else if (a.kind !== 'line' && b.kind !== 'line') {
        intersectCircularCircular(a, b, toleranceMm);
      }
    }
  }

  // 3. Emit elementary non-crossing segments & standalone unintersected full-circle loops.
  const welder = new VertexWelder(toleranceMm);
  const rawEdges: ElementaryEdge[] = [];
  const candidateLoops: SketchProfileLoop[] = [];
  let nextLoopIndex = 0;

  for (const prim of primitives) {
    if (prim.kind === 'line') {
      const ts = dedupeSortedNumbers(prim.splits, toleranceMm / prim.length);
      for (let i = 0; i < ts.length - 1; i++) {
        const t0 = ts[i]!;
        const t1 = ts[i + 1]!;
        const p0: Vec2 =
          t0 === 0
            ? prim.p0
            : [prim.p0[0] + t0 * (prim.p1[0] - prim.p0[0]), prim.p0[1] + t0 * (prim.p1[1] - prim.p0[1])];
        const p1: Vec2 =
          t1 === 1
            ? prim.p1
            : [prim.p0[0] + t1 * (prim.p1[0] - prim.p0[0]), prim.p0[1] + t1 * (prim.p1[1] - prim.p0[1])];
        if (dist2(p0, p1) <= toleranceMm) continue;
        const v0 = welder.addPoint(p0);
        const v1 = welder.addPoint(p1);
        if (v0 === v1) continue;
        rawEdges.push({
          kind: 'line',
          sourceEntityId: prim.sourceEntityId,
          v0,
          v1,
          p0,
          p1,
        });
      }
    } else if (prim.kind === 'arc') {
      const us = dedupeSortedNumbers(prim.splits, toleranceMm / prim.radius);
      for (let i = 0; i < us.length - 1; i++) {
        const u0 = us[i]!;
        const u1 = us[i + 1]!;
        const subSweep = u1 - u0;
        if (subSweep * prim.radius <= toleranceMm) continue;
        const a0 = mod2Pi(prim.startAngle + u0);
        const a1 = mod2Pi(prim.startAngle + u1);
        const p0 = u0 === 0 ? prim.start : circlePoint(prim.center, prim.radius, a0);
        const p1 = u1 === prim.sweep ? prim.end : circlePoint(prim.center, prim.radius, a1);
        const v0 = welder.addPoint(p0);
        const v1 = welder.addPoint(p1);
        if (v0 === v1) continue;
        rawEdges.push({
          kind: 'arc',
          sourceEntityId: prim.sourceEntityId,
          v0,
          v1,
          p0,
          p1,
          center: prim.center,
          radius: prim.radius,
          startAngle: a0,
          sweep: subSweep,
        });
      }
    } else {
      // Circle primitive: preserve unintersected full circles directly.
      const angEps = toleranceMm / prim.radius;
      let angles = dedupeSortedNumbers(prim.splits, angEps);
      if (angles.length >= 2 && TWO_PI - angles[angles.length - 1]! + angles[0]! <= angEps) {
        angles.pop();
      }
      if (angles.length === 0) {
        const seg: SketchProfileSegment = {
          kind: 'circle',
          sourceEntityId: prim.sourceEntityId,
          center: prim.center,
          radius: prim.radius,
          ccw: true,
        };
        candidateLoops.push({
          id: `loop-${String(nextLoopIndex++)}`,
          segments: [seg],
          signedArea: Math.PI * prim.radius * prim.radius,
          boundingBox2D: computeLoopBoundingBox([seg]),
        });
        continue;
      }
      // If touched at exactly one point, split into two semicircles so there is no self-loop edge.
      if (angles.length === 1) {
        const a0 = angles[0]!;
        angles = [a0, mod2Pi(a0 + Math.PI)].sort((x, y) => x - y);
      }
      for (let i = 0; i < angles.length; i++) {
        const a0 = angles[i]!;
        const aNext = i + 1 < angles.length ? angles[i + 1]! : angles[0]! + TWO_PI;
        const subSweep = aNext - a0;
        if (subSweep * prim.radius <= toleranceMm) continue;
        const p0 = circlePoint(prim.center, prim.radius, a0);
        const p1 = circlePoint(prim.center, prim.radius, mod2Pi(aNext));
        const v0 = welder.addPoint(p0);
        const v1 = welder.addPoint(p1);
        if (v0 === v1) continue;
        rawEdges.push({
          kind: 'arc',
          sourceEntityId: prim.sourceEntityId,
          v0,
          v1,
          p0,
          p1,
          center: prim.center,
          radius: prim.radius,
          startAngle: a0,
          sweep: subSweep,
        });
      }
    }
  }

  // Deduplicate coincident overlapping elementary edges.
  const edges: ElementaryEdge[] = [];
  for (const cand of rawEdges) {
    const cStart = welder.getVertex(cand.v0);
    const cEnd = welder.getVertex(cand.v1);
    const cMid: Vec2 =
      cand.kind === 'line'
        ? [0.5 * (cStart[0] + cEnd[0]), 0.5 * (cStart[1] + cEnd[1])]
        : circlePoint(cand.center!, cand.radius!, cand.startAngle! + 0.5 * cand.sweep!);

    let isDuplicate = false;
    for (const existing of edges) {
      if (existing.kind !== cand.kind) continue;
      const sameEndpoints =
        (existing.v0 === cand.v0 && existing.v1 === cand.v1) ||
        (existing.v0 === cand.v1 && existing.v1 === cand.v0);
      if (!sameEndpoints) continue;
      if (existing.kind === 'line') {
        isDuplicate = true;
        break;
      }
      const eMid = circlePoint(
        existing.center!,
        existing.radius!,
        existing.startAngle! + 0.5 * existing.sweep!,
      );
      if (
        dist2(existing.center!, cand.center!) <= toleranceMm &&
        dist2(eMid, cMid) <= toleranceMm
      ) {
        isDuplicate = true;
        break;
      }
    }
    if (!isDuplicate) {
      edges.push(cand);
    }
  }

  // 4. Iteratively prune dangling edges incident to degree-<2 vertices.
  const vertexCount = welder.vertexCount;
  const alive = new Uint8Array(edges.length);
  alive.fill(1);
  const degree = new Int32Array(vertexCount);
  const incident: number[][] = Array.from({ length: vertexCount }, () => []);

  for (let ei = 0; ei < edges.length; ei++) {
    const e = edges[ei]!;
    degree[e.v0]! += 1;
    degree[e.v1]! += 1;
    incident[e.v0]!.push(ei);
    incident[e.v1]!.push(ei);
  }

  const queue: number[] = [];
  for (let v = 0; v < vertexCount; v++) {
    if (degree[v]! > 0 && degree[v]! < 2) {
      queue.push(v);
    }
  }

  let qHead = 0;
  while (qHead < queue.length) {
    const v = queue[qHead++]!;
    for (const ei of incident[v]!) {
      if (alive[ei] === 0) continue;
      alive[ei] = 0;
      const e = edges[ei]!;
      degree[e.v0]! -= 1;
      degree[e.v1]! -= 1;
      const other = e.v0 === v ? e.v1 : e.v0;
      if (degree[other]! > 0 && degree[other]! < 2) {
        queue.push(other);
      }
    }
  }

  // 5. Build DCEL half-edges and sort outgoing half-edges CCW by (tangentAngle, signedCurvature).
  const halfEdges: HalfEdge[] = [];
  const outgoing: number[][] = Array.from({ length: vertexCount }, () => []);

  for (let ei = 0; ei < edges.length; ei++) {
    if (alive[ei] === 0) continue;
    const e = edges[ei]!;
    const p0 = welder.getVertex(e.v0);
    const p1 = welder.getVertex(e.v1);
    const hFwdId = halfEdges.length;
    const hRevId = hFwdId + 1;

    if (e.kind === 'line') {
      const fwdAngle = mod2Pi(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
      const revAngle = mod2Pi(Math.atan2(p0[1] - p1[1], p0[0] - p1[0]));
      halfEdges.push(
        {
          id: hFwdId,
          edgeIndex: ei,
          origin: e.v0,
          dest: e.v1,
          twin: hRevId,
          outAngle: fwdAngle,
          curvature: 0,
          segment: {
            kind: 'line',
            sourceEntityId: e.sourceEntityId,
            start: p0,
            end: p1,
          },
        },
        {
          id: hRevId,
          edgeIndex: ei,
          origin: e.v1,
          dest: e.v0,
          twin: hFwdId,
          outAngle: revAngle,
          curvature: 0,
          segment: {
            kind: 'line',
            sourceEntityId: e.sourceEntityId,
            start: p1,
            end: p0,
          },
        },
      );
    } else {
      const center = e.center!;
      const radius = e.radius!;
      const startAngle = mod2Pi(Math.atan2(p0[1] - center[1], p0[0] - center[0]));
      const endAngle = mod2Pi(Math.atan2(p1[1] - center[1], p1[0] - center[0]));
      let ccwSweep = endAngle - startAngle;
      while (ccwSweep <= 0) ccwSweep += TWO_PI;
      // Preserve exact sweep near original e.sweep when start/end are close or > π.
      if (Math.abs(ccwSweep - e.sweep!) > Math.PI) {
        ccwSweep = e.sweep!;
      }

      const fwdOutAngle = mod2Pi(startAngle + HALF_PI);
      const revOutAngle = mod2Pi(endAngle - HALF_PI);

      halfEdges.push(
        {
          id: hFwdId,
          edgeIndex: ei,
          origin: e.v0,
          dest: e.v1,
          twin: hRevId,
          outAngle: fwdOutAngle,
          curvature: 1 / radius,
          segment: makeArcSegment(
            e.sourceEntityId,
            center,
            radius,
            p0,
            p1,
            startAngle,
            ccwSweep,
          ),
        },
        {
          id: hRevId,
          edgeIndex: ei,
          origin: e.v1,
          dest: e.v0,
          twin: hFwdId,
          outAngle: revOutAngle,
          curvature: -1 / radius,
          segment: makeArcSegment(
            e.sourceEntityId,
            center,
            radius,
            p1,
            p0,
            endAngle,
            -ccwSweep,
          ),
        },
      );
    }

    outgoing[e.v0]!.push(hFwdId);
    outgoing[e.v1]!.push(hRevId);
  }

  // Sort outgoing half-edges CCW at each vertex and compute next(h) = prevCCW(twin(h)).
  const nextHalfEdge = new Int32Array(halfEdges.length);
  nextHalfEdge.fill(-1);

  for (let v = 0; v < vertexCount; v++) {
    const list = outgoing[v]!;
    if (list.length === 0) continue;
    list.sort((aId, bId) => {
      const a = halfEdges[aId]!;
      const b = halfEdges[bId]!;
      const dAng = a.outAngle - b.outAngle;
      if (Math.abs(dAng) > ANGLE_TIE_EPS) {
        return dAng;
      }
      const dCurv = a.curvature - b.curvature;
      if (Math.abs(dCurv) > 1e-12) {
        return dCurv;
      }
      return a.id - b.id;
    });

    const m = list.length;
    for (let i = 0; i < m; i++) {
      const outId = list[i]!;
      const incomingId = halfEdges[outId]!.twin;
      const prevOutId = list[(i - 1 + m) % m]!;
      nextHalfEdge[incomingId] = prevOutId;
    }
  }

  // Walk minimal cycles and keep CCW bounded faces (signedArea > toleranceMm^2).
  const visited = new Uint8Array(halfEdges.length);
  const minAreaSq = toleranceMm * toleranceMm;

  for (let startId = 0; startId < halfEdges.length; startId++) {
    if (visited[startId] === 1) continue;
    const cycleSegments: SketchProfileSegment[] = [];
    let curr = startId;
    let guard = 0;
    let closed = false;

    while (curr !== -1 && visited[curr] === 0 && guard <= halfEdges.length) {
      visited[curr] = 1;
      cycleSegments.push(halfEdges[curr]!.segment);
      curr = nextHalfEdge[curr]!;
      guard += 1;
      if (curr === startId) {
        closed = true;
        break;
      }
    }

    if (!closed || cycleSegments.length === 0) {
      continue;
    }

    let signedArea = 0;
    for (const seg of cycleSegments) {
      signedArea += computeSegmentSignedArea(seg);
    }

    if (signedArea > minAreaSq) {
      candidateLoops.push({
        id: `loop-${String(nextLoopIndex++)}`,
        segments: cycleSegments,
        signedArea,
        boundingBox2D: computeLoopBoundingBox(cycleSegments),
      });
    }
  }

  if (candidateLoops.length === 0) {
    return [];
  }

  // 6. Build containment forest (sort descending by area, deterministic tie-breakers).
  candidateLoops.sort((a, b) => {
    const dArea = b.signedArea - a.signedArea;
    if (Math.abs(dArea) > minAreaSq) return dArea;
    const dMinX = a.boundingBox2D.min[0] - b.boundingBox2D.min[0];
    if (Math.abs(dMinX) > toleranceMm) return dMinX;
    const dMinY = a.boundingBox2D.min[1] - b.boundingBox2D.min[1];
    if (Math.abs(dMinY) > toleranceMm) return dMinY;
    const dMaxX = a.boundingBox2D.max[0] - b.boundingBox2D.max[0];
    if (Math.abs(dMaxX) > toleranceMm) return dMaxX;
    return a.boundingBox2D.max[1] - b.boundingBox2D.max[1];
  });

  // Re-assign deterministic loop IDs in sorted order.
  const sortedLoops: SketchProfileLoop[] = candidateLoops.map((loop, idx) => ({
    ...loop,
    id: `loop-${String(idx)}`,
  }));

  const parent = new Int32Array(sortedLoops.length);
  parent.fill(-1);
  const children: number[][] = Array.from({ length: sortedLoops.length }, () => []);

  for (let i = 0; i < sortedLoops.length; i++) {
    const inner = sortedLoops[i]!;
    // Find smallest-area containing parent (highest index p < i since sorted descending).
    for (let p = i - 1; p >= 0; p--) {
      if (isLoopStrictlyContainedIn(inner, sortedLoops[p]!, toleranceMm)) {
        parent[i] = p;
        children[p]!.push(i);
        break;
      }
    }
  }

  const depth = new Int32Array(sortedLoops.length);
  for (let i = 0; i < sortedLoops.length; i++) {
    const p = parent[i]!;
    depth[i] = p === -1 ? 0 : depth[p]! + 1;
  }

  const regions: SketchProfileRegion[] = [];
  let regionIndex = 0;
  for (let i = 0; i < sortedLoops.length; i++) {
    const d = depth[i]!;
    if (d % 2 !== 0) {
      continue;
    }
    const outerLoop = sortedLoops[i]!;
    const holeLoops: SketchProfileLoop[] = [];
    let netArea = outerLoop.signedArea;
    for (const childIdx of children[i]!) {
      const cwHole = reverseLoop(sortedLoops[childIdx]!);
      holeLoops.push(cwHole);
      netArea += cwHole.signedArea;
    }
    if (netArea <= minAreaSq) {
      continue;
    }
    regions.push({
      id: `profile-${String(regionIndex++)}`,
      outerLoop,
      holeLoops,
      area: netArea,
      depth: d,
    });
  }

  return regions;
}
