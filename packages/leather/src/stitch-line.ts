/**
 * Pure TypeScript 2D stitch-line generator for leathercraft (`OR-01`, `L-01`).
 *
 * Supports both Cobra Class 4 machine sewing by stitches-per-inch (`3–22 spi`)
 * and hand pricking irons (`2.7, 3.0, 3.38, 3.85, 4.0, 5.0 mm`), exact
 * arc-length parameterization over open/closed polylines and analytic circular
 * arcs, corner anchoring with center-out symmetric span redistribution, and
 * inward edge-margin offsetting.
 */

export type Point2D = readonly [x: number, y: number];

export const MM_PER_INCH = 25.4;

/** Cobra Class 4 published SPI operating range (`OWNER-INPUTS.md` §2). */
export const COBRA_CLASS_4_SPI_MIN = 3;
export const COBRA_CLASS_4_SPI_MAX = 22;

/** Standard hand pricking-iron pitches in canonical millimeters (ADR 006). */
export const PRICKING_IRON_PITCHES_MM = Object.freeze([
  2.7, 3.0, 3.38, 3.85, 4.0, 5.0,
] as const);

export type PrickingIronPitchMm = (typeof PRICKING_IRON_PITCHES_MM)[number];

/** Punch / needle hole geometries supported by the stitch-line engine. */
export type StitchPunchGeometry = 'french-slit' | 'french-slant' | 'diamond' | 'round';

export type StitchDistributionMode =
  | 'anchor-corners'
  | 'center-out-symmetric'
  | 'uniform'
  | 'fixed-pitch';

export type LeatherMathErrorCode =
  | 'SPI_OUT_OF_RANGE'
  | 'INVALID_PITCH'
  | 'INVALID_PATH'
  | 'INVALID_EDGE_MARGIN'
  | 'INVALID_HOLE_PARAMS'
  | 'INVALID_WEIGHT';

/** Structured domain error for leathercraft pure-math validation failures. */
export class LeatherMathError extends RangeError {
  readonly code: LeatherMathErrorCode;

  constructor(code: LeatherMathErrorCode, message: string) {
    super(message);
    this.name = 'LeatherMathError';
    this.code = code;
  }
}

export type MachineSpiPresetId =
  | 'heavy-belt-holster'
  | 'dress-belt'
  | 'thin-wallet'
  | 'watch-strap';

export interface MachineSpiPreset {
  readonly id: MachineSpiPresetId;
  readonly label: string;
  readonly spiRange: readonly [min: number, max: number];
  readonly baselineSpiRange: readonly [min: number, max: number];
  readonly steppedSpiRange: readonly [min: number, max: number];
  readonly defaultSpi: number;
  readonly defaultPitchMm: number;
  readonly edgeMarginRangeMm: readonly [min: number, max: number];
  readonly defaultEdgeMarginMm: number;
  readonly recommendedThreads: readonly string[];
}

/**
 * Owner machine-sewing SPI and edge-margin presets (`OWNER-INPUTS.md` §3.2–§3.3,
 * `REFERENCE-SPECS.md` §2.1).
 */
export const MACHINE_SPI_PRESETS: Readonly<Record<MachineSpiPresetId, MachineSpiPreset>> =
  Object.freeze({
    'heavy-belt-holster': Object.freeze({
      id: 'heavy-belt-holster',
      label: 'Heavy Belts & Holsters',
      spiRange: Object.freeze([4, 5] as const),
      baselineSpiRange: Object.freeze([5, 6] as const),
      steppedSpiRange: Object.freeze([4, 5] as const),
      defaultSpi: 5,
      defaultPitchMm: MM_PER_INCH / 5,
      edgeMarginRangeMm: Object.freeze([4.0, 4.5] as const),
      defaultEdgeMarginMm: 4.0,
      recommendedThreads: Object.freeze(['#277', '#346'] as const),
    }),
    'dress-belt': Object.freeze({
      id: 'dress-belt',
      label: 'Dress Belts',
      spiRange: Object.freeze([5, 7] as const),
      baselineSpiRange: Object.freeze([5, 6] as const),
      steppedSpiRange: Object.freeze([6, 7] as const),
      defaultSpi: 6,
      defaultPitchMm: MM_PER_INCH / 6,
      edgeMarginRangeMm: Object.freeze([3.0, 3.5] as const),
      defaultEdgeMarginMm: 3.25,
      recommendedThreads: Object.freeze(['#207', '#277'] as const),
    }),
    'thin-wallet': Object.freeze({
      id: 'thin-wallet',
      label: 'Thin Wallets & Small Goods',
      spiRange: Object.freeze([6, 8] as const),
      baselineSpiRange: Object.freeze([6, 7] as const),
      steppedSpiRange: Object.freeze([7, 8] as const),
      defaultSpi: 7,
      defaultPitchMm: MM_PER_INCH / 7,
      edgeMarginRangeMm: Object.freeze([3.0, 3.5] as const),
      defaultEdgeMarginMm: 3.0,
      recommendedThreads: Object.freeze(['#138', '#207'] as const),
    }),
    'watch-strap': Object.freeze({
      id: 'watch-strap',
      label: 'Watch Straps',
      spiRange: Object.freeze([8, 10] as const),
      baselineSpiRange: Object.freeze([8, 9] as const),
      steppedSpiRange: Object.freeze([9, 10] as const),
      defaultSpi: 9,
      defaultPitchMm: MM_PER_INCH / 9,
      edgeMarginRangeMm: Object.freeze([2.5, 3.0] as const),
      defaultEdgeMarginMm: 2.5,
      recommendedThreads: Object.freeze(['#69'] as const),
    }),
  });

/** Analytic 2D line segment in canonical millimeters. */
export interface StitchLineSegment {
  readonly kind: 'line';
  readonly start: Point2D;
  readonly end: Point2D;
}

/** Analytic 2D circular arc segment in canonical millimeters. */
export interface StitchArcSegment {
  readonly kind: 'arc';
  readonly center: Point2D;
  readonly radiusMm: number;
  readonly startAngleRad: number;
  readonly endAngleRad: number;
  readonly ccw: boolean;
}

export type StitchPathSegment = StitchLineSegment | StitchArcSegment;

export type StitchPitchSource =
  | { readonly kind: 'machine-spi'; readonly spi: number }
  | { readonly kind: 'pricking-iron'; readonly pitchMm: number };

export interface GenerateStitchLineOptions {
  /** Polyline vertices in canonical mm (provide either `points` or `segments`). */
  readonly points?: readonly Point2D[];
  /** Analytic line/arc segments in canonical mm (provide either `points` or `segments`). */
  readonly segments?: readonly StitchPathSegment[];
  /** Whether the input path forms a closed loop (default `false`). */
  readonly closed?: boolean;
  /** Stitch pitch specification (machine SPI or hand pricking-iron pitch in mm). */
  readonly pitch: StitchPitchSource;
  /** Hole punch geometry (default `'french-slit'`). */
  readonly holeStyle?: StitchPunchGeometry;
  /** Slant angle relative to local tangent in degrees (default `42` French, `45` diamond, `0` round). */
  readonly slantAngleDeg?: number;
  /** Slit length (French/diamond) or diameter (round) in mm (default `1.2` mm). */
  readonly holeSizeMm?: number;
  /** Minor width for diamond holes in mm (default `0.45 * holeSizeMm`). */
  readonly diamondWidthMm?: number;
  /** Distribution mode along path / inter-corner spans (default `'anchor-corners'`). */
  readonly distributionMode?: StitchDistributionMode;
  /** Turning angle threshold in degrees above which a vertex is anchored as a corner (default `25`). */
  readonly cornerAngleThresholdDeg?: number;
  /**
   * Optional edge-margin offset in mm applied inward (or to the chosen side) before
   * placing stitch holes (default `0`, meaning the supplied path is already the stitch centerline).
   */
  readonly edgeMarginMm?: number;
  /** Offset side when `edgeMarginMm > 0` (default `'inward'` for closed loops, `'left'` for open paths). */
  readonly offsetSide?: 'inward' | 'left' | 'right';
  /** Miter limit ratio for sharp-corner edge-margin offsets (default `4.0`). */
  readonly miterLimit?: number;
  /** Maximum fractional pitch deviation before emitting a warning (default `0.08` = 8%). */
  readonly maxPitchDeviationRatio?: number;
}

export interface StitchHole {
  readonly index: number;
  readonly spanIndex: number;
  readonly arcLengthMm: number;
  readonly position: Point2D;
  readonly tangent: Point2D;
  readonly normal: Point2D;
  readonly style: StitchPunchGeometry;
  readonly slantAngleRad: number;
  readonly holeSizeMm: number;
  readonly diamondWidthMm?: number;
  /** Exact 2D punch contour (2-pt slit, 4-pt diamond, or 16-pt round polygon). */
  readonly contour2D: readonly Point2D[];
  readonly isCornerAnchor: boolean;
}

export interface StitchSpanSummary {
  readonly spanIndex: number;
  readonly startArcLengthMm: number;
  readonly endArcLengthMm: number;
  readonly lengthMm: number;
  readonly intervalCount: number;
  readonly effectivePitchMm: number;
  readonly pitchDeviationRatio: number;
}

export interface GeneratedStitchLine {
  readonly targetPitchMm: number;
  readonly machineSpi?: number;
  readonly edgeMarginMm: number;
  readonly closed: boolean;
  readonly totalLengthMm: number;
  readonly holeCount: number;
  readonly cornerAnchorCount: number;
  readonly holes: readonly StitchHole[];
  readonly spanSummaries: readonly StitchSpanSummary[];
  readonly maxSpacingErrorMm: number;
  readonly maxPitchDeviationPct: number;
  readonly centerlineSegments: readonly StitchPathSegment[];
  readonly warnings: readonly string[];
}

const EPS = 1e-12;
const GEOM_EPS = 1e-9;

/** Convert Cobra Class 4 machine SPI (`3–22`) to exact pitch in millimeters (`25.4 / spi`). */
export function spiToPitchMm(spi: number): number {
  if (
    !Number.isFinite(spi) ||
    spi < COBRA_CLASS_4_SPI_MIN ||
    spi > COBRA_CLASS_4_SPI_MAX
  ) {
    throw new LeatherMathError(
      'SPI_OUT_OF_RANGE',
      `Machine SPI (${String(spi)}) is outside supported Cobra Class 4 range [${COBRA_CLASS_4_SPI_MIN}, ${COBRA_CLASS_4_SPI_MAX}].`,
    );
  }
  return MM_PER_INCH / spi;
}

/** Convert stitch pitch in millimeters to equivalent stitches per inch. */
export function pitchMmToSpi(pitchMm: number): number {
  if (!Number.isFinite(pitchMm) || pitchMm <= 0) {
    throw new LeatherMathError(
      'INVALID_PITCH',
      `Stitch pitch must be a finite positive number in mm; received ${String(pitchMm)}.`,
    );
  }
  return MM_PER_INCH / pitchMm;
}

function resolveTargetPitch(source: StitchPitchSource): {
  readonly targetPitchMm: number;
  readonly machineSpi?: number;
} {
  if (source.kind === 'machine-spi') {
    const targetPitchMm = spiToPitchMm(source.spi);
    return { targetPitchMm, machineSpi: source.spi };
  }
  if (!Number.isFinite(source.pitchMm) || source.pitchMm <= 0) {
    throw new LeatherMathError(
      'INVALID_PITCH',
      `Pricking-iron pitch must be a finite positive number in mm; received ${String(source.pitchMm)}.`,
    );
  }
  return { targetPitchMm: source.pitchMm };
}

function assertFinitePoint(p: Point2D, label: string): void {
  if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
    throw new LeatherMathError('INVALID_PATH', `${label} contains non-finite coordinates.`);
  }
}

function dist2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function arcSweepRad(arc: StitchArcSegment): number {
  const twoPi = 2 * Math.PI;
  let delta = arc.endAngleRad - arc.startAngleRad;
  if (arc.ccw) {
    while (delta <= 0) delta += twoPi;
    while (delta > twoPi + EPS) delta -= twoPi;
  } else {
    while (delta >= 0) delta -= twoPi;
    while (delta < -twoPi - EPS) delta += twoPi;
  }
  return delta;
}

function segmentLength(seg: StitchPathSegment): number {
  if (seg.kind === 'line') {
    return dist2D(seg.start, seg.end);
  }
  return seg.radiusMm * Math.abs(arcSweepRad(seg));
}

function evaluateSegmentAt(
  seg: StitchPathSegment,
  localS: number,
  segLen: number,
): { readonly position: Point2D; readonly tangent: Point2D } {
  if (seg.kind === 'line') {
    const t = segLen > EPS ? Math.min(1, Math.max(0, localS / segLen)) : 0;
    const dx = seg.end[0] - seg.start[0];
    const dy = seg.end[1] - seg.start[1];
    const invLen = segLen > EPS ? 1 / segLen : 0;
    return {
      position: [seg.start[0] + t * dx, seg.start[1] + t * dy],
      tangent: [dx * invLen, dy * invLen],
    };
  }
  const sweep = arcSweepRad(seg);
  const t = segLen > EPS ? Math.min(1, Math.max(0, localS / segLen)) : 0;
  const angle = seg.startAngleRad + t * sweep;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const sign = seg.ccw ? 1 : -1;
  return {
    position: [
      seg.center[0] + seg.radiusMm * cosA,
      seg.center[1] + seg.radiusMm * sinA,
    ],
    tangent: [-sign * sinA, sign * cosA],
  };
}

/** Sample a circular arc into a 2D polyline honoring the requested chord error tolerance. */
export function sampleArcSegment(
  arc: StitchArcSegment,
  chordToleranceMm = 1e-3,
): readonly Point2D[] {
  if (!Number.isFinite(arc.radiusMm) || arc.radiusMm <= 0) {
    throw new LeatherMathError('INVALID_PATH', 'Arc radius must be positive and finite.');
  }
  if (!Number.isFinite(chordToleranceMm) || chordToleranceMm <= 0) {
    throw new LeatherMathError('INVALID_PATH', 'Chord tolerance must be positive and finite.');
  }
  const sweep = arcSweepRad(arc);
  const absSweep = Math.abs(sweep);
  const cosHalf = Math.max(-1, 1 - chordToleranceMm / arc.radiusMm);
  const maxStepAngle = cosHalf >= 1 ? absSweep : 2 * Math.acos(cosHalf);
  const steps = Math.max(2, Math.ceil(absSweep / Math.max(1e-4, maxStepAngle)));
  const pts: Point2D[] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = arc.startAngleRad + (sweep * i) / steps;
    pts.push([
      arc.center[0] + arc.radiusMm * Math.cos(angle),
      arc.center[1] + arc.radiusMm * Math.sin(angle),
    ]);
  }
  return pts;
}

function buildSegmentsFromPoints(
  points: readonly Point2D[],
  closed: boolean,
): StitchPathSegment[] {
  if (points.length < 2) {
    throw new LeatherMathError(
      'INVALID_PATH',
      `Stitch path requires at least 2 points; received ${points.length}.`,
    );
  }
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (!pt) continue;
    assertFinitePoint(pt, `Point[${i}]`);
  }

  // Strip consecutive duplicate vertices (and trailing duplicate on closed paths).
  const cleaned: Point2D[] = [];
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (!pt) continue;
    const prev = cleaned[cleaned.length - 1];
    if (!prev || dist2D(prev, pt) > GEOM_EPS) {
      cleaned.push(pt);
    }
  }
  if (closed && cleaned.length > 2) {
    const first = cleaned[0];
    const last = cleaned[cleaned.length - 1];
    if (first && last && dist2D(first, last) <= GEOM_EPS) {
      cleaned.pop();
    }
  }

  const minPts = closed ? 3 : 2;
  if (cleaned.length < minPts) {
    throw new LeatherMathError(
      'INVALID_PATH',
      `Degenerate stitch path: need at least ${minPts} distinct vertices for ${closed ? 'closed' : 'open'} path.`,
    );
  }

  const segs: StitchPathSegment[] = [];
  const count = closed ? cleaned.length : cleaned.length - 1;
  for (let i = 0; i < count; i++) {
    const start = cleaned[i];
    const end = cleaned[(i + 1) % cleaned.length];
    if (!start || !end) continue;
    if (dist2D(start, end) > GEOM_EPS) {
      segs.push({ kind: 'line', start, end });
    }
  }
  if (segs.length === 0) {
    throw new LeatherMathError('INVALID_PATH', 'Stitch path has zero total length.');
  }
  return segs;
}

function validateSegments(segments: readonly StitchPathSegment[]): StitchPathSegment[] {
  if (segments.length === 0) {
    throw new LeatherMathError('INVALID_PATH', 'Stitch path segments array must not be empty.');
  }
  const out: StitchPathSegment[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg) continue;
    if (seg.kind === 'line') {
      assertFinitePoint(seg.start, `Segment[${i}].start`);
      assertFinitePoint(seg.end, `Segment[${i}].end`);
      if (dist2D(seg.start, seg.end) <= GEOM_EPS) {
        throw new LeatherMathError('INVALID_PATH', `Line segment[${i}] has zero length.`);
      }
      out.push(seg);
    } else {
      assertFinitePoint(seg.center, `Segment[${i}].center`);
      if (
        !Number.isFinite(seg.radiusMm) ||
        seg.radiusMm <= GEOM_EPS ||
        !Number.isFinite(seg.startAngleRad) ||
        !Number.isFinite(seg.endAngleRad)
      ) {
        throw new LeatherMathError('INVALID_PATH', `Arc segment[${i}] has invalid radius or angle.`);
      }
      if (segmentLength(seg) <= GEOM_EPS) {
        throw new LeatherMathError('INVALID_PATH', `Arc segment[${i}] has zero arc length.`);
      }
      out.push(seg);
    }
  }
  return out;
}

function signedAreaOfSegments(segments: readonly StitchPathSegment[]): number {
  const samplePts: Point2D[] = [];
  for (const seg of segments) {
    if (seg.kind === 'line') {
      samplePts.push(seg.start);
    } else {
      const arcPts = sampleArcSegment(seg, 0.05);
      for (let i = 0; i < arcPts.length - 1; i++) {
        const pt = arcPts[i];
        if (pt) samplePts.push(pt);
      }
    }
  }
  let area2 = 0;
  for (let i = 0; i < samplePts.length; i++) {
    const a = samplePts[i];
    const b = samplePts[(i + 1) % samplePts.length];
    if (!a || !b) continue;
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  return 0.5 * area2;
}

/**
 * Offset a 2D line/arc path by `marginMm` toward `side` (`'inward'`, `'left'`, `'right'`).
 * Positive left-normal is `(-ty, tx)` relative to path traversal direction.
 */
export function offsetStitchPath(
  segments: readonly StitchPathSegment[],
  marginMm: number,
  closed: boolean,
  side: 'inward' | 'left' | 'right' = closed ? 'inward' : 'left',
  miterLimit = 4.0,
): StitchPathSegment[] {
  if (!Number.isFinite(marginMm) || marginMm < 0) {
    throw new LeatherMathError(
      'INVALID_EDGE_MARGIN',
      `Edge margin must be finite and >= 0 mm; received ${String(marginMm)}.`,
    );
  }
  if (marginMm === 0) {
    return [...segments];
  }

  let normalSign = 1; // +1 = left normal (-ty, tx), -1 = right normal (ty, -tx)
  if (side === 'right') {
    normalSign = -1;
  } else if (side === 'inward') {
    if (closed) {
      normalSign = signedAreaOfSegments(segments) >= 0 ? 1 : -1;
    } else {
      normalSign = 1;
    }
  }

  // Offset each individual segment first.
  const rawOffset: StitchPathSegment[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg) continue;
    if (seg.kind === 'line') {
      const len = dist2D(seg.start, seg.end);
      const tx = (seg.end[0] - seg.start[0]) / len;
      const ty = (seg.end[1] - seg.start[1]) / len;
      const nx = -ty * normalSign;
      const ny = tx * normalSign;
      rawOffset.push({
        kind: 'line',
        start: [seg.start[0] + nx * marginMm, seg.start[1] + ny * marginMm],
        end: [seg.end[0] + nx * marginMm, seg.end[1] + ny * marginMm],
      });
    } else {
      // For a CCW arc, the left normal points toward center (shrinks radius).
      // For a CW arc, the left normal points outward (grows radius).
      const radiusDelta = seg.ccw ? -normalSign * marginMm : normalSign * marginMm;
      const newRadius = seg.radiusMm + radiusDelta;
      if (newRadius <= GEOM_EPS) {
        throw new LeatherMathError(
          'INVALID_EDGE_MARGIN',
          `Edge margin ${marginMm} mm collapses arc segment[${i}] (radius ${seg.radiusMm} mm).`,
        );
      }
      rawOffset.push({
        kind: 'arc',
        center: seg.center,
        radiusMm: newRadius,
        startAngleRad: seg.startAngleRad,
        endAngleRad: seg.endAngleRad,
        ccw: seg.ccw,
      });
    }
  }

  // Intersect adjacent offset line-line joints cleanly (miter join with limit).
  const n = rawOffset.length;
  const joined: StitchPathSegment[] = rawOffset.map((seg) =>
    seg.kind === 'line'
      ? { kind: 'line', start: [seg.start[0], seg.start[1]], end: [seg.end[0], seg.end[1]] }
      : { ...seg },
  );

  const jointCount = closed ? n : n - 1;
  for (let i = 0; i < jointCount; i++) {
    const idxA = i;
    const idxB = (i + 1) % n;
    const segA = joined[idxA];
    const segB = joined[idxB];
    const origA = segments[idxA];
    if (!segA || !segB || !origA) continue;
    if (segA.kind === 'line' && segB.kind === 'line') {
      const dxA = segA.end[0] - segA.start[0];
      const dyA = segA.end[1] - segA.start[1];
      const dxB = segB.end[0] - segB.start[0];
      const dyB = segB.end[1] - segB.start[1];
      const cross = dxA * dyB - dyA * dxB;
      if (Math.abs(cross) > EPS) {
        const rx = segB.start[0] - segA.start[0];
        const ry = segB.start[1] - segA.start[1];
        const t = (rx * dyB - ry * dxB) / cross;
        const ix = segA.start[0] + t * dxA;
        const iy = segA.start[1] + t * dyA;
        const origCorner =
          origA.kind === 'line'
            ? origA.end
            : evaluateSegmentAt(origA, segmentLength(origA), segmentLength(origA)).position;
        const miterDist = dist2D(origCorner, [ix, iy]);
        if (miterDist <= miterLimit * marginMm + GEOM_EPS) {
          joined[idxA] = { kind: 'line', start: segA.start, end: [ix, iy] };
          joined[idxB] = { kind: 'line', start: [ix, iy], end: segB.end };
        }
      }
    }
  }

  // Verify no line segment reversed direction or collapsed after inward offset.
  for (let i = 0; i < joined.length; i++) {
    const seg = joined[i];
    const orig = segments[i];
    if (!seg || !orig) continue;
    const newLen = segmentLength(seg);
    if (newLen <= GEOM_EPS) {
      throw new LeatherMathError(
        'INVALID_EDGE_MARGIN',
        `Edge margin ${marginMm} mm collapsed segment[${i}] to zero length.`,
      );
    }
    if (seg.kind === 'line' && orig.kind === 'line') {
      const dot =
        (seg.end[0] - seg.start[0]) * (orig.end[0] - orig.start[0]) +
        (seg.end[1] - seg.start[1]) * (orig.end[1] - orig.start[1]);
      if (dot <= 0) {
        throw new LeatherMathError(
          'INVALID_EDGE_MARGIN',
          `Edge margin ${marginMm} mm inverted segment[${i}]; reduce margin or widen pattern.`,
        );
      }
    }
  }

  return joined;
}

function buildHoleContour(
  position: Point2D,
  tangent: Point2D,
  style: StitchPunchGeometry,
  slantAngleRad: number,
  holeSizeMm: number,
  diamondWidthMm?: number,
): readonly Point2D[] {
  const baseAngle = Math.atan2(tangent[1], tangent[0]);
  const angle = baseAngle + slantAngleRad;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const halfLen = holeSizeMm * 0.5;

  if (style === 'french-slit' || style === 'french-slant') {
    return [
      [position[0] - halfLen * ca, position[1] - halfLen * sa],
      [position[0] + halfLen * ca, position[1] + halfLen * sa],
    ];
  }
  if (style === 'diamond') {
    const halfWidth = (diamondWidthMm ?? holeSizeMm * 0.45) * 0.5;
    const px = -sa;
    const py = ca;
    return [
      [position[0] + halfLen * ca, position[1] + halfLen * sa],
      [position[0] + halfWidth * px, position[1] + halfWidth * py],
      [position[0] - halfLen * ca, position[1] - halfLen * sa],
      [position[0] - halfWidth * px, position[1] - halfWidth * py],
    ];
  }
  // Round punch: 16-vertex regular polygon centered at position with radius = holeSizeMm / 2.
  const radius = halfLen;
  const sides = 16;
  const ring: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const theta = (2 * Math.PI * i) / sides;
    ring.push([
      position[0] + radius * Math.cos(theta),
      position[1] + radius * Math.sin(theta),
    ]);
  }
  return ring;
}

interface CompiledPath {
  readonly segments: readonly StitchPathSegment[];
  readonly lengths: readonly number[];
  readonly cumLengths: readonly number[];
  readonly totalLengthMm: number;
  readonly closed: boolean;
}

function compilePath(segments: readonly StitchPathSegment[], closed: boolean): CompiledPath {
  const lengths: number[] = [];
  const cumLengths: number[] = [0];
  let total = 0;
  for (const seg of segments) {
    const len = segmentLength(seg);
    lengths.push(len);
    total += len;
    cumLengths.push(total);
  }
  return { segments, lengths, cumLengths, totalLengthMm: total, closed };
}

function evaluateCompiledPath(
  path: CompiledPath,
  rawS: number,
): { readonly position: Point2D; readonly tangent: Point2D; readonly normal: Point2D } {
  const total = path.totalLengthMm;
  let s = rawS;
  if (path.closed) {
    s = ((rawS % total) + total) % total;
  } else {
    s = Math.min(total, Math.max(0, rawS));
  }

  // Binary search segment index in cumLengths.
  let lo = 0;
  let hi = path.segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const endS = path.cumLengths[mid + 1] ?? total;
    if (s <= endS + EPS) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  const seg = path.segments[lo]!;
  const segStart = path.cumLengths[lo] ?? 0;
  const segLen = path.lengths[lo] ?? 0;
  const { position, tangent } = evaluateSegmentAt(seg, s - segStart, segLen);
  return {
    position,
    tangent,
    normal: [-tangent[1], tangent[0]],
  };
}

function detectCornerAnchorArcLengths(
  path: CompiledPath,
  cornerAngleThresholdDeg: number,
): number[] {
  const thresholdRad = (cornerAngleThresholdDeg * Math.PI) / 180;
  const anchors: number[] = [];
  const n = path.segments.length;

  const checkJoint = (prevIdx: number, nextIdx: number, arcS: number): void => {
    const prevSeg = path.segments[prevIdx]!;
    const nextSeg = path.segments[nextIdx]!;
    const prevLen = path.lengths[prevIdx]!;
    const nextLen = path.lengths[nextIdx]!;
    const tOut = evaluateSegmentAt(prevSeg, prevLen, prevLen).tangent;
    const tIn = evaluateSegmentAt(nextSeg, 0, nextLen).tangent;
    const dot = Math.max(-1, Math.min(1, tOut[0] * tIn[0] + tOut[1] * tIn[1]));
    const turnAngle = Math.acos(dot);
    if (turnAngle >= thresholdRad - 1e-9) {
      anchors.push(arcS);
    }
  };

  if (path.closed) {
    checkJoint(n - 1, 0, 0);
    for (let i = 0; i < n - 1; i++) {
      checkJoint(i, i + 1, path.cumLengths[i + 1] ?? 0);
    }
  } else {
    anchors.push(0);
    for (let i = 0; i < n - 1; i++) {
      checkJoint(i, i + 1, path.cumLengths[i + 1] ?? 0);
    }
    anchors.push(path.totalLengthMm);
  }
  return anchors;
}

/**
 * Generate a deterministic 2D leather stitch line with exact arc-length spacing,
 * corner anchoring, center-out symmetric span redistribution, and punch hole
 * geometry (`OR-01`, `L-01`).
 */
export function generateStitchLine(options: GenerateStitchLineOptions): GeneratedStitchLine {
  const { targetPitchMm, machineSpi } = resolveTargetPitch(options.pitch);
  const closed = options.closed ?? false;
  const holeStyle: StitchPunchGeometry = options.holeStyle ?? 'french-slit';
  const defaultSlantDeg =
    holeStyle === 'round' ? 0 : holeStyle === 'diamond' ? 45 : 42;
  const slantAngleDeg = options.slantAngleDeg ?? defaultSlantDeg;
  const holeSizeMm = options.holeSizeMm ?? 1.2;
  const diamondWidthMm =
    holeStyle === 'diamond' ? (options.diamondWidthMm ?? holeSizeMm * 0.45) : undefined;
  const distributionMode: StitchDistributionMode =
    options.distributionMode ?? 'anchor-corners';
  const cornerAngleThresholdDeg = options.cornerAngleThresholdDeg ?? 25;
  const edgeMarginMm = options.edgeMarginMm ?? 0;
  const miterLimit = options.miterLimit ?? 4.0;
  const maxPitchDeviationRatio = options.maxPitchDeviationRatio ?? 0.08;

  if (!Number.isFinite(holeSizeMm) || holeSizeMm <= 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `holeSizeMm must be finite and > 0; received ${String(holeSizeMm)}.`,
    );
  }
  if (diamondWidthMm !== undefined && (!Number.isFinite(diamondWidthMm) || diamondWidthMm <= 0)) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `diamondWidthMm must be finite and > 0; received ${String(diamondWidthMm)}.`,
    );
  }
  if (!Number.isFinite(slantAngleDeg)) {
    throw new LeatherMathError('INVALID_HOLE_PARAMS', 'slantAngleDeg must be finite.');
  }
  if (
    !Number.isFinite(cornerAngleThresholdDeg) ||
    cornerAngleThresholdDeg <= 0 ||
    cornerAngleThresholdDeg > 180
  ) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `cornerAngleThresholdDeg must be in (0, 180]; received ${String(cornerAngleThresholdDeg)}.`,
    );
  }

  let baseSegments: StitchPathSegment[];
  if (options.segments !== undefined) {
    baseSegments = validateSegments(options.segments);
  } else if (options.points !== undefined) {
    baseSegments = buildSegmentsFromPoints(options.points, closed);
  } else {
    throw new LeatherMathError(
      'INVALID_PATH',
      'Either `points` or `segments` must be provided to generateStitchLine.',
    );
  }

  const centerlineSegments =
    edgeMarginMm > 0
      ? offsetStitchPath(
          baseSegments,
          edgeMarginMm,
          closed,
          options.offsetSide ?? (closed ? 'inward' : 'left'),
          miterLimit,
        )
      : baseSegments;

  const path = compilePath(centerlineSegments, closed);
  const slantAngleRad = (slantAngleDeg * Math.PI) / 180;
  const warnings: string[] = [];

  // Build spans as [startS, endS] intervals (for closed paths, endS may exceed totalLengthMm on the wrap span).
  interface SpanDef {
    readonly startS: number;
    readonly endS: number;
    readonly startIsAnchor: boolean;
    readonly endIsAnchor: boolean;
  }

  const spans: SpanDef[] = [];
  if (distributionMode === 'uniform' || distributionMode === 'fixed-pitch') {
    spans.push({
      startS: 0,
      endS: path.totalLengthMm,
      startIsAnchor: !closed,
      endIsAnchor: !closed,
    });
  } else {
    const anchors = detectCornerAnchorArcLengths(path, cornerAngleThresholdDeg);
    if (closed) {
      if (anchors.length === 0) {
        spans.push({
          startS: 0,
          endS: path.totalLengthMm,
          startIsAnchor: false,
          endIsAnchor: false,
        });
      } else {
        for (let i = 0; i < anchors.length; i++) {
          const s0 = anchors[i]!;
          const s1 =
            i + 1 < anchors.length ? anchors[i + 1]! : anchors[0]! + path.totalLengthMm;
          if (s1 - s0 > GEOM_EPS) {
            spans.push({
              startS: s0,
              endS: s1,
              startIsAnchor: true,
              endIsAnchor: true,
            });
          }
        }
      }
    } else {
      for (let i = 0; i < anchors.length - 1; i++) {
        const s0 = anchors[i]!;
        const s1 = anchors[i + 1]!;
        if (s1 - s0 > GEOM_EPS) {
          spans.push({
            startS: s0,
            endS: s1,
            startIsAnchor: true,
            endIsAnchor: true,
          });
        }
      }
    }
  }

  const holes: StitchHole[] = [];
  const spanSummaries: StitchSpanSummary[] = [];
  let maxSpacingErrorMm = 0;
  let maxPitchDeviationRatioObserved = 0;
  let cornerAnchorCount = 0;

  const pushHole = (
    spanIndex: number,
    arcS: number,
    isCornerAnchor: boolean,
  ): void => {
    const normalizedS = closed
      ? ((arcS % path.totalLengthMm) + path.totalLengthMm) % path.totalLengthMm
      : Math.min(path.totalLengthMm, Math.max(0, arcS));
    const { position, tangent, normal } = evaluateCompiledPath(path, normalizedS);
    const contour2D = buildHoleContour(
      position,
      tangent,
      holeStyle,
      slantAngleRad,
      holeSizeMm,
      diamondWidthMm,
    );
    if (isCornerAnchor) {
      cornerAnchorCount += 1;
    }
    const hole: StitchHole =
      diamondWidthMm !== undefined
        ? {
            index: holes.length,
            spanIndex,
            arcLengthMm: normalizedS,
            position,
            tangent,
            normal,
            style: holeStyle,
            slantAngleRad,
            holeSizeMm,
            diamondWidthMm,
            contour2D,
            isCornerAnchor,
          }
        : {
            index: holes.length,
            spanIndex,
            arcLengthMm: normalizedS,
            position,
            tangent,
            normal,
            style: holeStyle,
            slantAngleRad,
            holeSizeMm,
            contour2D,
            isCornerAnchor,
          };
    holes.push(hole);
  };

  for (let spanIdx = 0; spanIdx < spans.length; spanIdx++) {
    const span = spans[spanIdx]!;
    const spanLen = span.endS - span.startS;
    const isLastSpan = spanIdx === spans.length - 1;

    if (distributionMode === 'fixed-pitch') {
      const steps = Math.floor(spanLen / targetPitchMm + 1e-9);
      const count = closed ? Math.max(1, steps) : steps + 1;
      for (let k = 0; k < count; k++) {
        const s = span.startS + k * targetPitchMm;
        if (closed && s >= path.totalLengthMm - GEOM_EPS) {
          break;
        }
        pushHole(spanIdx, s, !closed && k === 0);
      }
      const effectivePitchMm = targetPitchMm;
      spanSummaries.push({
        spanIndex: spanIdx,
        startArcLengthMm: span.startS,
        endArcLengthMm: span.endS,
        lengthMm: spanLen,
        intervalCount: Math.max(1, steps),
        effectivePitchMm,
        pitchDeviationRatio: 0,
      });
      continue;
    }

    if (distributionMode === 'center-out-symmetric') {
      // Anchor corners at startS & endS; place interior holes symmetrically around
      // span midpoint at exact `targetPitchMm` when room allows, choosing parity
      // so the symmetric end margins are closest to `targetPitchMm`.
      const rawIntervals = spanLen / targetPitchMm;
      const nIntervals = Math.max(1, Math.round(rawIntervals));
      // For nIntervals >= 3, interior holes = nIntervals - 1 spaced at exact targetPitchMm
      // centered at span midpoint, leaving symmetric end steps.
      const localPositions: number[] = [0];
      if (nIntervals >= 2) {
        const interiorSpans = nIntervals - 2; // intervals between first & last interior holes
        const spanOfInterior = interiorSpans * targetPitchMm;
        const endGap = (spanLen - spanOfInterior) * 0.5;
        if (endGap >= targetPitchMm * 0.5 && endGap <= targetPitchMm * 1.5) {
          for (let k = 0; k <= interiorSpans; k++) {
            localPositions.push(endGap + k * targetPitchMm);
          }
        } else {
          // Fallback to uniform symmetric redistribution when exact pitch would violate end clearance.
          const uniformPitch = spanLen / nIntervals;
          for (let k = 1; k < nIntervals; k++) {
            localPositions.push(k * uniformPitch);
          }
        }
      }
      localPositions.push(spanLen);

      const endLoopIdx = closed || !isLastSpan ? localPositions.length - 1 : localPositions.length;
      for (let k = 0; k < endLoopIdx; k++) {
        const localS = localPositions[k]!;
        const isAnchor =
          (k === 0 && span.startIsAnchor) ||
          (k === localPositions.length - 1 && span.endIsAnchor);
        pushHole(spanIdx, span.startS + localS, isAnchor);
      }

      // Measure interior pitch spacing accuracy vs targetPitchMm and end-gap deviation.
      const effectivePitchMm = spanLen / nIntervals;
      let spanMaxErr = 0;
      for (let k = 1; k < localPositions.length - 2; k++) {
        const d = localPositions[k + 1]! - localPositions[k]!;
        spanMaxErr = Math.max(spanMaxErr, Math.abs(d - targetPitchMm));
      }
      maxSpacingErrorMm = Math.max(maxSpacingErrorMm, spanMaxErr);
      const endStep = localPositions.length > 2 ? localPositions[1]! : spanLen;
      const devRatio = Math.abs(endStep - targetPitchMm) / targetPitchMm;
      maxPitchDeviationRatioObserved = Math.max(maxPitchDeviationRatioObserved, devRatio);
      if (devRatio > maxPitchDeviationRatio) {
        warnings.push(
          `Span ${spanIdx} end-step deviation ${(devRatio * 100).toFixed(2)}% exceeds threshold ${(maxPitchDeviationRatio * 100).toFixed(1)}%.`,
        );
      }
      spanSummaries.push({
        spanIndex: spanIdx,
        startArcLengthMm: span.startS,
        endArcLengthMm: span.endS,
        lengthMm: spanLen,
        intervalCount: nIntervals,
        effectivePitchMm,
        pitchDeviationRatio: devRatio,
      });
      continue;
    }

    // Default `'anchor-corners'` or `'uniform'`: exact equal subdivision per span
    // (inherently center-out symmetric around span midpoint with zero cumulative drift).
    const intervalCount = Math.max(1, Math.round(spanLen / targetPitchMm));
    const effectivePitchMm = spanLen / intervalCount;
    const devRatio = Math.abs(effectivePitchMm - targetPitchMm) / targetPitchMm;
    maxPitchDeviationRatioObserved = Math.max(maxPitchDeviationRatioObserved, devRatio);
    if (devRatio > maxPitchDeviationRatio) {
      warnings.push(
        `Span ${spanIdx} pitch redistributed to ${effectivePitchMm.toFixed(3)} mm (${(devRatio * 100).toFixed(2)}% deviation from ${targetPitchMm.toFixed(3)} mm).`,
      );
    }

    const emitEnd = !closed && isLastSpan;
    const lastK = emitEnd ? intervalCount : intervalCount - 1;
    let prevS: number | undefined;
    for (let k = 0; k <= lastK; k++) {
      const s = span.startS + k * effectivePitchMm;
      if (prevS !== undefined) {
        maxSpacingErrorMm = Math.max(
          maxSpacingErrorMm,
          Math.abs(s - prevS - effectivePitchMm),
        );
      }
      prevS = s;
      const isAnchor =
        (k === 0 && span.startIsAnchor) ||
        (k === intervalCount && span.endIsAnchor);
      pushHole(spanIdx, s, isAnchor);
    }

    spanSummaries.push({
      spanIndex: spanIdx,
      startArcLengthMm: span.startS,
      endArcLengthMm: span.endS,
      lengthMm: spanLen,
      intervalCount,
      effectivePitchMm,
      pitchDeviationRatio: devRatio,
    });
  }

  return machineSpi !== undefined
    ? {
        targetPitchMm,
        machineSpi,
        edgeMarginMm,
        closed,
        totalLengthMm: path.totalLengthMm,
        holeCount: holes.length,
        cornerAnchorCount,
        holes,
        spanSummaries,
        maxSpacingErrorMm,
        maxPitchDeviationPct: maxPitchDeviationRatioObserved * 100,
        centerlineSegments,
        warnings,
      }
    : {
        targetPitchMm,
        edgeMarginMm,
        closed,
        totalLengthMm: path.totalLengthMm,
        holeCount: holes.length,
        cornerAnchorCount,
        holes,
        spanSummaries,
        maxSpacingErrorMm,
        maxPitchDeviationPct: maxPitchDeviationRatioObserved * 100,
        centerlineSegments,
        warnings,
      };
}
