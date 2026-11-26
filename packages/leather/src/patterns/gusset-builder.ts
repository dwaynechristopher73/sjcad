/**
 * Neutral-axis perimeter-matched gusset builder (`L-05` `BEAT`, ADR 006 §3, R2 §4.5.4).
 *
 * Supports `'exterior-flush'`, `'turned-interior'`, and `'accordion'` gusset constructions
 * across `75–230 mm` (and arbitrary positive) depths with neutral-axis bend factor
 * `k ∈ [0.35, 0.55]` (default `0.50`), 1:1 synchronized stitch lines via `generateStitchLine`,
 * exact center registration V-notch at `L_gusset / 2`, and corner alignment ticks.
 */

import {
  generateStitchLine,
  type GenerateStitchLineOptions,
  type GeneratedStitchLine,
  type Point2D,
  type StitchArcSegment,
  type StitchPathSegment,
  type StitchPitchSource,
  type StitchPunchGeometry,
} from '../stitch-line.js';
import {
  DEFAULT_LEATHER_LAYER_MAPPING,
  LeatherPatternError,
  type AlignmentNotch,
  type FoldCreaseSegment,
  type LeatherPattern2D,
  type PatternStitchLine,
} from './pattern-schema.js';

export const GUSSET_NEUTRAL_AXIS_K_MIN = 0.35;
export const GUSSET_NEUTRAL_AXIS_K_MAX = 0.55;
export const DEFAULT_GUSSET_NEUTRAL_AXIS_K = 0.5;

export type GussetConstructionKind = 'exterior-flush' | 'turned-interior' | 'accordion';

export interface GussetSyncStitchSpec {
  readonly pitch: StitchPitchSource;
  readonly edgeMarginMm?: number | undefined;
  readonly holeStyle?: StitchPunchGeometry | undefined;
  readonly slantAngleDeg?: number | undefined;
  readonly holeSizeMm?: number | undefined;
  readonly diamondWidthMm?: number | undefined;
  readonly cornerAngleThresholdDeg?: number | undefined;
}

export interface GussetBuildSpec {
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  /** Ordered line/arc segments of the parent panel edge chain the gusset mates to. */
  readonly parentSegments?: readonly StitchPathSegment[] | undefined;
  /** Alternative polyline vertices of the parent panel edge chain. */
  readonly parentPoints?: readonly Point2D[] | undefined;
  readonly constructionKind: GussetConstructionKind;
  /** Finished 3D interior depth/width of the gusset in mm (e.g. 75–230 mm). */
  readonly depthMm: number;
  readonly leatherThicknessMm: number;
  /** Neutral-axis bend factor `k ∈ [0.35, 0.55]` (default `0.50`). */
  readonly neutralAxisFactor?: number | undefined;
  /** Seam allowance on each long mating edge in mm (`>= 0`). */
  readonly seamAllowanceMm: number;
  /** Number of inward pleat folds for `'accordion'` construction (default `1`, integer `>= 1`). */
  readonly pleatCount?: number | undefined;
  /** Optional stitch line synchronized 1:1 with the parent panel edge chain. */
  readonly syncStitchSpec?: GussetSyncStitchSpec | undefined;
  /** Include center registration V-notch at `L_gusset / 2` and corner alignment ticks (default `true`). */
  readonly includeAlignmentNotches?: boolean | undefined;
}

export interface GussetBuildResult {
  readonly pattern: LeatherPattern2D;
  readonly constructionKind: GussetConstructionKind;
  readonly parentPerimeterMm: number;
  readonly totalBendAngleRad: number;
  readonly neutralAxisBendAllowanceMm: number;
  readonly gussetLengthMm: number;
  readonly gussetWidthMm: number;
  readonly targetPerimeterMm: number;
  readonly perimeterMismatchMm: number;
  readonly centerNotchStationMm: number;
  readonly cornerStationsMm: readonly number[];
  readonly parentStitchLine?: GeneratedStitchLine | undefined;
  readonly gussetLeftStitchLine?: GeneratedStitchLine | undefined;
  readonly gussetRightStitchLine?: GeneratedStitchLine | undefined;
  readonly foldCreaseLines: readonly FoldCreaseSegment[];
}

const EPS = 1e-12;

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

function segmentEndpointTangents(seg: StitchPathSegment): {
  readonly startTan: Point2D;
  readonly endTan: Point2D;
} {
  if (seg.kind === 'line') {
    const len = dist2D(seg.start, seg.end);
    const tx = len > EPS ? (seg.end[0] - seg.start[0]) / len : 1;
    const ty = len > EPS ? (seg.end[1] - seg.start[1]) / len : 0;
    return { startTan: [tx, ty], endTan: [tx, ty] };
  }
  const sign = seg.ccw ? 1 : -1;
  const s0 = seg.startAngleRad;
  const s1 = seg.startAngleRad + arcSweepRad(seg);
  return {
    startTan: [-sign * Math.sin(s0), sign * Math.cos(s0)],
    endTan: [-sign * Math.sin(s1), sign * Math.cos(s1)],
  };
}

function signedTurnAngleRad(tPrev: Point2D, tNext: Point2D): number {
  const cross = tPrev[0] * tNext[1] - tPrev[1] * tNext[0];
  const dot = tPrev[0] * tNext[0] + tPrev[1] * tNext[1];
  return Math.atan2(cross, dot);
}

function resolveParentSegments(spec: GussetBuildSpec): readonly StitchPathSegment[] {
  if (spec.parentSegments !== undefined) {
    if (spec.parentSegments.length === 0) {
      throw new LeatherPatternError(
        'INVALID_GUSSET_PARAMS',
        'parentSegments must contain at least one segment.',
      );
    }
    for (let i = 0; i < spec.parentSegments.length; i += 1) {
      const seg = spec.parentSegments[i]!;
      if (seg.kind === 'line') {
        if (
          !Number.isFinite(seg.start[0]) ||
          !Number.isFinite(seg.start[1]) ||
          !Number.isFinite(seg.end[0]) ||
          !Number.isFinite(seg.end[1]) ||
          dist2D(seg.start, seg.end) <= 1e-9
        ) {
          throw new LeatherPatternError(
            'INVALID_GUSSET_PARAMS',
            `parentSegments[${String(i)}] is degenerate or non-finite.`,
          );
        }
      } else {
        if (
          !Number.isFinite(seg.center[0]) ||
          !Number.isFinite(seg.center[1]) ||
          !Number.isFinite(seg.radiusMm) ||
          seg.radiusMm <= 1e-9 ||
          !Number.isFinite(seg.startAngleRad) ||
          !Number.isFinite(seg.endAngleRad)
        ) {
          throw new LeatherPatternError(
            'INVALID_GUSSET_PARAMS',
            `parentSegments[${String(i)}] arc has invalid parameters.`,
          );
        }
      }
    }
    return spec.parentSegments;
  }

  if (spec.parentPoints !== undefined) {
    if (spec.parentPoints.length < 2) {
      throw new LeatherPatternError(
        'INVALID_GUSSET_PARAMS',
        'parentPoints requires at least 2 points.',
      );
    }
    const segs: StitchPathSegment[] = [];
    for (let i = 0; i < spec.parentPoints.length - 1; i += 1) {
      const a = spec.parentPoints[i]!;
      const b = spec.parentPoints[i + 1]!;
      if (
        !Number.isFinite(a[0]) ||
        !Number.isFinite(a[1]) ||
        !Number.isFinite(b[0]) ||
        !Number.isFinite(b[1])
      ) {
        throw new LeatherPatternError(
          'INVALID_GUSSET_PARAMS',
          `parentPoints[${String(i)}] contains non-finite coordinates.`,
        );
      }
      if (dist2D(a, b) > 1e-9) {
        segs.push({ kind: 'line', start: a, end: b });
      }
    }
    if (segs.length === 0) {
      throw new LeatherPatternError('INVALID_GUSSET_PARAMS', 'parentPoints has zero total length.');
    }
    return segs;
  }

  throw new LeatherPatternError(
    'INVALID_GUSSET_PARAMS',
    'Either parentSegments or parentPoints must be provided.',
  );
}

interface ChainAnalysis {
  readonly parentLengthMm: number;
  readonly signedTurnSign: 1 | -1;
  readonly totalBendAngleRad: number;
  readonly segmentLengths: readonly number[];
  readonly segmentBendAnglesRad: readonly number[];
  readonly jointBendAnglesRad: readonly number[];
}

function analyzeParentChain(segments: readonly StitchPathSegment[]): ChainAnalysis {
  const segLengths: number[] = [];
  const rawSegBends: number[] = [];
  const rawJointBends: number[] = [];
  let parentLengthMm = 0;
  let signedSum = 0;

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i]!;
    const len = segmentLength(seg);
    segLengths.push(len);
    parentLengthMm += len;

    if (seg.kind === 'arc') {
      const sweep = arcSweepRad(seg);
      rawSegBends.push(sweep);
      signedSum += sweep;
    } else {
      rawSegBends.push(0);
    }

    if (i + 1 < segments.length) {
      const currTan = segmentEndpointTangents(seg).endTan;
      const nextTan = segmentEndpointTangents(segments[i + 1]!).startTan;
      const turn = signedTurnAngleRad(currTan, nextTan);
      rawJointBends.push(turn);
      signedSum += turn;
    }
  }

  // Align convex wrap orientation with the dominant bend sign of the U-panel chain.
  const signedTurnSign: 1 | -1 = signedSum >= -1e-12 ? 1 : -1;
  const segmentBendAnglesRad = rawSegBends.map((a) => a * signedTurnSign);
  const jointBendAnglesRad = rawJointBends.map((a) => a * signedTurnSign);
  const totalBendAngleRad = signedSum * signedTurnSign;

  return {
    parentLengthMm,
    signedTurnSign,
    totalBendAngleRad,
    segmentLengths: segLengths,
    segmentBendAnglesRad,
    jointBendAnglesRad,
  };
}

function buildStraightGussetStitchLine(
  gussetLengthMm: number,
  yOffsetMm: number,
  parentStitch: GeneratedStitchLine,
  syncSpec: GussetSyncStitchSpec,
): GeneratedStitchLine {
  // Re-generate along the gusset edge with exact 1:1 interval matching per parent span
  // so hole count matches identically while preserving uniform spacing via generateStitchLine.
  const totalIntervals = Math.max(1, parentStitch.holeCount - 1);
  const effectivePitch = gussetLengthMm / totalIntervals;

  const opts: GenerateStitchLineOptions = {
    points: [
      [0, yOffsetMm],
      [gussetLengthMm, yOffsetMm],
    ],
    closed: false,
    pitch: { kind: 'pricking-iron', pitchMm: effectivePitch },
    distributionMode: 'anchor-corners',
    ...(syncSpec.holeStyle !== undefined ? { holeStyle: syncSpec.holeStyle } : {}),
    ...(syncSpec.slantAngleDeg !== undefined ? { slantAngleDeg: syncSpec.slantAngleDeg } : {}),
    ...(syncSpec.holeSizeMm !== undefined ? { holeSizeMm: syncSpec.holeSizeMm } : {}),
    ...(syncSpec.diamondWidthMm !== undefined ? { diamondWidthMm: syncSpec.diamondWidthMm } : {}),
    maxPitchDeviationRatio: 1.0,
  };

  return generateStitchLine(opts);
}

/**
 * Build a perimeter-matched leather gusset (`'exterior-flush'`, `'turned-interior'`, or `'accordion'`)
 * with neutral-axis thickness compensation, 1:1 synchronized stitch holes, center registration V-notch,
 * and corner alignment ticks (`L-05` `BEAT`).
 */
export function buildGussetPattern(spec: GussetBuildSpec): GussetBuildResult {
  if (!Number.isFinite(spec.depthMm) || spec.depthMm <= 0) {
    throw new LeatherPatternError(
      'INVALID_GUSSET_PARAMS',
      `depthMm must be finite and > 0; received ${String(spec.depthMm)}.`,
    );
  }
  if (!Number.isFinite(spec.leatherThicknessMm) || spec.leatherThicknessMm <= 0) {
    throw new LeatherPatternError(
      'INVALID_GUSSET_PARAMS',
      `leatherThicknessMm must be finite and > 0; received ${String(spec.leatherThicknessMm)}.`,
    );
  }
  const k = spec.neutralAxisFactor ?? DEFAULT_GUSSET_NEUTRAL_AXIS_K;
  if (
    !Number.isFinite(k) ||
    k < GUSSET_NEUTRAL_AXIS_K_MIN ||
    k > GUSSET_NEUTRAL_AXIS_K_MAX
  ) {
    throw new LeatherPatternError(
      'INVALID_NEUTRAL_AXIS_FACTOR',
      `neutralAxisFactor k (${String(k)}) must be within [${String(GUSSET_NEUTRAL_AXIS_K_MIN)}, ${String(GUSSET_NEUTRAL_AXIS_K_MAX)}].`,
    );
  }
  if (!Number.isFinite(spec.seamAllowanceMm) || spec.seamAllowanceMm < 0) {
    throw new LeatherPatternError(
      'INVALID_GUSSET_PARAMS',
      `seamAllowanceMm must be finite and >= 0; received ${String(spec.seamAllowanceMm)}.`,
    );
  }
  const pleatCount = spec.pleatCount ?? 1;
  if (
    spec.constructionKind === 'accordion' &&
    (!Number.isInteger(pleatCount) || pleatCount < 1)
  ) {
    throw new LeatherPatternError(
      'INVALID_GUSSET_PARAMS',
      `pleatCount for accordion gusset must be an integer >= 1; received ${String(pleatCount)}.`,
    );
  }

  const parentSegments = resolveParentSegments(spec);
  const analysis = analyzeParentChain(parentSegments);
  const t = spec.leatherThicknessMm;
  const m = spec.seamAllowanceMm;
  const neutralAxisBendAllowanceMm = analysis.totalBendAngleRad * k * t;

  // Evaluate parent stitch line when requested (needed for turned-interior exact stitch length & 1:1 pairing).
  let parentStitchLine: GeneratedStitchLine | undefined;
  const stitchMarginMm = spec.syncStitchSpec?.edgeMarginMm ?? m;

  if (spec.syncStitchSpec !== undefined) {
    const offsetSide = analysis.signedTurnSign > 0 ? 'left' : 'right';
    const parentStitchOpts: GenerateStitchLineOptions = {
      segments: parentSegments,
      closed: false,
      pitch: spec.syncStitchSpec.pitch,
      distributionMode: 'anchor-corners',
      edgeMarginMm: stitchMarginMm,
      offsetSide,
      ...(spec.syncStitchSpec.holeStyle !== undefined
        ? { holeStyle: spec.syncStitchSpec.holeStyle }
        : {}),
      ...(spec.syncStitchSpec.slantAngleDeg !== undefined
        ? { slantAngleDeg: spec.syncStitchSpec.slantAngleDeg }
        : {}),
      ...(spec.syncStitchSpec.holeSizeMm !== undefined
        ? { holeSizeMm: spec.syncStitchSpec.holeSizeMm }
        : {}),
      ...(spec.syncStitchSpec.diamondWidthMm !== undefined
        ? { diamondWidthMm: spec.syncStitchSpec.diamondWidthMm }
        : {}),
      ...(spec.syncStitchSpec.cornerAngleThresholdDeg !== undefined
        ? { cornerAngleThresholdDeg: spec.syncStitchSpec.cornerAngleThresholdDeg }
        : {}),
    };
    parentStitchLine = generateStitchLine(parentStitchOpts);
  }

  let gussetLengthMm: number;
  let gussetWidthMm: number;
  let targetPerimeterMm: number;
  const cornerStationsMm: number[] = [];
  const foldCreaseLines: FoldCreaseSegment[] = [];

  if (spec.constructionKind === 'exterior-flush') {
    gussetLengthMm = analysis.parentLengthMm + neutralAxisBendAllowanceMm;
    targetPerimeterMm = gussetLengthMm;
    gussetWidthMm = spec.depthMm + 2 * m;

    // Accumulate exact neutral-axis corner/arc stations along the gusset length.
    let acc = 0;
    for (let i = 0; i < parentSegments.length; i += 1) {
      const seg = parentSegments[i]!;
      const segNeutralLen =
        analysis.segmentLengths[i]! + analysis.segmentBendAnglesRad[i]! * k * t;
      if (seg.kind === 'arc') {
        // Place corner alignment tick at the exact midpoint of each filleted bend arc
        cornerStationsMm.push(acc + 0.5 * segNeutralLen);
      }
      acc += segNeutralLen;
      if (i + 1 < parentSegments.length) {
        const jointBend = analysis.jointBendAnglesRad[i]!;
        if (Math.abs(jointBend) > 1e-3) {
          cornerStationsMm.push(acc + 0.5 * jointBend * k * t);
          acc += jointBend * k * t;
        }
      }
    }
  } else if (spec.constructionKind === 'turned-interior') {
    // Turned-interior: gusset stitch line matches parent panel stitch-line length identically.
    if (parentStitchLine !== undefined) {
      gussetLengthMm = parentStitchLine.totalLengthMm;
    } else if (m > 0) {
      // Compute exact inward offset length at seam margin m even without explicit stitch spec
      const offsetSide = analysis.signedTurnSign > 0 ? 'left' : 'right';
      const refLine = generateStitchLine({
        segments: parentSegments,
        closed: false,
        pitch: { kind: 'pricking-iron', pitchMm: 4.0 },
        edgeMarginMm: m,
        offsetSide,
      });
      gussetLengthMm = refLine.totalLengthMm;
    } else {
      gussetLengthMm = analysis.parentLengthMm;
    }
    targetPerimeterMm = gussetLengthMm;
    // W_gusset = D_depth + 2 * m_seam + 2 * ((pi/2) * k * t)
    gussetWidthMm = spec.depthMm + 2 * m + 2 * ((Math.PI / 2) * k * t);

    // Map corner stations proportionally along the turned stitch length
    const scale = analysis.parentLengthMm > EPS ? gussetLengthMm / analysis.parentLengthMm : 1;
    let acc = 0;
    for (let i = 0; i < parentSegments.length; i += 1) {
      const seg = parentSegments[i]!;
      const segLen = analysis.segmentLengths[i]!;
      if (seg.kind === 'arc') {
        cornerStationsMm.push((acc + 0.5 * segLen) * scale);
      }
      acc += segLen;
      if (i + 1 < parentSegments.length) {
        const jointBend = analysis.jointBendAnglesRad[i]!;
        if (Math.abs(jointBend) > 1e-3) {
          cornerStationsMm.push(acc * scale);
        }
      }
    }
  } else {
    // `'accordion'`: side/U gusset with parameterized pleat folds and crease lines.
    gussetLengthMm = analysis.parentLengthMm + neutralAxisBendAllowanceMm;
    targetPerimeterMm = gussetLengthMm;
    const pleatBendAllowance = 2 * pleatCount * ((Math.PI / 2) * k * t);
    gussetWidthMm = spec.depthMm + 2 * m + pleatBendAllowance;

    let acc = 0;
    for (let i = 0; i < parentSegments.length; i += 1) {
      const seg = parentSegments[i]!;
      const segNeutralLen =
        analysis.segmentLengths[i]! + analysis.segmentBendAnglesRad[i]! * k * t;
      if (seg.kind === 'arc') {
        cornerStationsMm.push(acc + 0.5 * segNeutralLen);
      }
      acc += segNeutralLen;
      if (i + 1 < parentSegments.length) {
        const jointBend = analysis.jointBendAnglesRad[i]!;
        if (Math.abs(jointBend) > 1e-3) {
          cornerStationsMm.push(acc + 0.5 * jointBend * k * t);
          acc += jointBend * k * t;
        }
      }
    }

    // Emit longitudinal fold crease lines: 2*pleatCount - 1 interior valley/peak folds
    const interiorStartY = m;
    const interiorSpanY = gussetWidthMm - 2 * m;
    const panels = 2 * pleatCount;
    for (let f = 1; f < panels; f += 1) {
      const y = interiorStartY + (interiorSpanY * f) / panels;
      const foldRole = f % 2 === 1 ? 'valley' : 'peak';
      foldCreaseLines.push({
        id: `accordion-pleat-${String(f)}-${foldRole}`,
        start: [0, y],
        end: [gussetLengthMm, y],
        label: `Accordion ${foldRole} fold ${String(f)}`,
      });
    }
  }

  // Construct net & cut contours (CCW rectangles)
  const netY0 = m;
  const netY1 = Math.max(m + 1e-6, gussetWidthMm - m);
  const netContour: readonly Point2D[] = [
    [0, netY0],
    [gussetLengthMm, netY0],
    [gussetLengthMm, netY1],
    [0, netY1],
  ];
  const cutContour: readonly Point2D[] = [
    [0, 0],
    [gussetLengthMm, 0],
    [gussetLengthMm, gussetWidthMm],
    [0, gussetWidthMm],
  ];

  // Synchronize left (y = stitchY) and right (y = gussetWidthMm - stitchY) stitch lines 1:1
  const patternStitchLines: PatternStitchLine[] = [];
  let gussetLeftStitchLine: GeneratedStitchLine | undefined;
  let gussetRightStitchLine: GeneratedStitchLine | undefined;
  if (spec.syncStitchSpec !== undefined && parentStitchLine !== undefined) {
    const stitchY = Math.min(Math.max(stitchMarginMm, 0.5), gussetWidthMm * 0.45);
    gussetLeftStitchLine = buildStraightGussetStitchLine(
      gussetLengthMm,
      stitchY,
      parentStitchLine,
      spec.syncStitchSpec,
    );
    gussetRightStitchLine = buildStraightGussetStitchLine(
      gussetLengthMm,
      gussetWidthMm - stitchY,
      parentStitchLine,
      spec.syncStitchSpec,
    );
    patternStitchLines.push(
      { specId: 'gusset-stitch-bottom', name: 'Gusset Stitch Line (Front)', stitchLine: gussetLeftStitchLine },
      { specId: 'gusset-stitch-top', name: 'Gusset Stitch Line (Back)', stitchLine: gussetRightStitchLine },
    );
  }

  const centerNotchStationMm = gussetLengthMm * 0.5;
  const alignmentNotches: AlignmentNotch[] = [];
  if (spec.includeAlignmentNotches !== false) {
    alignmentNotches.push(
      {
        id: 'center-v-bottom',
        position: [centerNotchStationMm, 0],
        normal: [0, 1],
        depthMm: 2.0,
        kind: 'center-v',
        arcLengthMm: centerNotchStationMm,
        label: 'Center Registration V-Notch (Front)',
      },
      {
        id: 'center-v-top',
        position: [centerNotchStationMm, gussetWidthMm],
        normal: [0, -1],
        depthMm: 2.0,
        kind: 'center-v',
        arcLengthMm: centerNotchStationMm,
        label: 'Center Registration V-Notch (Back)',
      },
    );

    for (let c = 0; c < cornerStationsMm.length; c += 1) {
      const s = cornerStationsMm[c]!;
      alignmentNotches.push(
        {
          id: `corner-tick-${String(c)}-bottom`,
          position: [s, 0],
          normal: [0, 1],
          depthMm: 1.5,
          kind: 'corner-tick',
          arcLengthMm: s,
          label: `Corner Alignment Tick ${String(c + 1)} (Front)`,
        },
        {
          id: `corner-tick-${String(c)}-top`,
          position: [s, gussetWidthMm],
          normal: [0, -1],
          depthMm: 1.5,
          kind: 'corner-tick',
          arcLengthMm: s,
          label: `Corner Alignment Tick ${String(c + 1)} (Back)`,
        },
      );
    }
  }

  const patternId = spec.id ?? `gusset-${spec.constructionKind}`;
  const pattern: LeatherPattern2D = {
    id: patternId,
    name: spec.name ?? `Gusset (${spec.constructionKind})`,
    leatherThicknessMm: t,
    netContour,
    cutContour,
    cutHoles: [],
    edgeIds: ['gusset-bottom', 'gusset-end-right', 'gusset-top', 'gusset-end-left'],
    grainDirectionRad: 0,
    stitchLines: patternStitchLines,
    skivingZones: [],
    hardwareMarkers: [],
    alignmentNotches,
    ...(foldCreaseLines.length > 0 ? { foldCreases: foldCreaseLines } : {}),
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: {
      constructionKind: spec.constructionKind,
      depthMm: spec.depthMm,
      neutralAxisFactor: k,
      gussetLengthMm,
      gussetWidthMm,
    },
  };

  return {
    pattern,
    constructionKind: spec.constructionKind,
    parentPerimeterMm: analysis.parentLengthMm,
    totalBendAngleRad: analysis.totalBendAngleRad,
    neutralAxisBendAllowanceMm,
    gussetLengthMm,
    gussetWidthMm,
    targetPerimeterMm,
    perimeterMismatchMm: Math.abs(gussetLengthMm - targetPerimeterMm),
    centerNotchStationMm,
    cornerStationsMm,
    ...(parentStitchLine !== undefined ? { parentStitchLine } : {}),
    ...(gussetLeftStitchLine !== undefined ? { gussetLeftStitchLine } : {}),
    ...(gussetRightStitchLine !== undefined ? { gussetRightStitchLine } : {}),
    foldCreaseLines,
  };
}
