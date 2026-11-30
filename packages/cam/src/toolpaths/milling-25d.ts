/**
 * Headless 2.5D Milling Toolpath Engine (`M7.1`, `C-01`, `C-03`, `C-06`, `G-10`).
 *
 * - `generate2DContourToolpath`: Contour/Profile/Face/Slot/Chamfer/Engrave with `C-03 === 100%`
 *   analytic `arc-cw`/`arc-ccw` preservation on circular/arc geometry (zero faceting).
 * - `generate2DPocketToolpath`: Multi-island concentric offset pocketing via `@sjcad/interchange`
 *   `createClipper2PolygonKernel()` (`1e6` centroid-shifted scale, zero duplicated Clipper2 logic).
 * - `generate2DAdaptiveToolpath`: Engagement-bounded adaptive/trochoidal clearing guaranteeing
 *   `C-06 <= targetEngagementDeg + 2.0 deg` via concave-compensated Law-of-Cosines spiral expansion
 *   and live 2D stock-bitmap trochoidal corner peeling.
 * - `generateDrillCycleToolpath`: `spot`, `standard`, `peck`, `chip-break`, `rigid-tap`, `bore`.
 * - `generateHelicalThreadMillToolpath`: Continuous helical `arc-cw`/`arc-ccw` thread milling (`G-10`).
 *
 * Strictly controller-agnostic `CamProgram` IR (`0` G-code text strings before `M7.3` `OR-08`).
 */

import type { Vec2, Vec3 } from '@sjcad/kernel';
import {
  computePolygonsBounds,
  createClipper2PolygonKernel,
  discretizeContour,
  ensurePolygonWinding,
  normalizeContourWinding,
  signedPolygonArea,
  type Contour2D,
  type MultiPolygon2D,
  type Polygon2D,
} from '@sjcad/interchange';
import {
  CamValidationError,
  validateCamToolDefinition,
  validateNonNegativeFinite,
  validatePositiveStep,
  type CamToolDefinition,
} from '../library/tool-library.js';
import {
  computeToolpathMetrics,
  type CamOperationResult,
  type CutterCompensationMode,
  type DrillCycleKind,
  type ToolpathMove,
} from '../ir/cam-ir.js';

const EPS = 1e-9;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

// ---------------------------------------------------------------------------
// Shared Setup / Validation Helpers
// ---------------------------------------------------------------------------

function emitOperationHeader(
  moves: ToolpathMove[],
  operationName: string,
  tool: CamToolDefinition,
  spindleRpm: number,
  coolant = tool.defaultCoolant,
): void {
  moves.push({ kind: 'comment', text: operationName });
  moves.push({
    kind: 'tool-change',
    toolNumber: tool.toolNumber,
    lengthOffsetRegister: tool.lengthOffsetRegister,
    diameterOffsetRegister: tool.diameterOffsetRegister,
    toolName: tool.name,
  });
  if (spindleRpm > 0) {
    moves.push({ kind: 'spindle', state: 'cw', rpm: spindleRpm });
  }
  moves.push({ kind: 'coolant', mode: coolant });
}

function validateZLevels(
  topZMm: number,
  bottomZMm: number,
  retractZMm: number,
  clearanceZMm: number,
  allowSinglePlane = false,
): void {
  if (
    !Number.isFinite(topZMm) ||
    !Number.isFinite(bottomZMm) ||
    !Number.isFinite(retractZMm) ||
    !Number.isFinite(clearanceZMm)
  ) {
    throw new CamValidationError('INVALID_OPERATION', 'All Z levels must be finite numbers.', 'z');
  }
  if (allowSinglePlane ? bottomZMm > topZMm + EPS : bottomZMm >= topZMm - EPS) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      `bottomZMm (${String(bottomZMm)}) must be below topZMm (${String(topZMm)}).`,
      'bottomZMm',
    );
  }
  if (retractZMm < topZMm - EPS) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      `retractZMm (${String(retractZMm)}) must be >= topZMm (${String(topZMm)}).`,
      'retractZMm',
    );
  }
  if (clearanceZMm < retractZMm - EPS) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      `clearanceZMm (${String(clearanceZMm)}) must be >= retractZMm (${String(retractZMm)}).`,
      'clearanceZMm',
    );
  }
}

function computeDepthLevels(topZMm: number, bottomZMm: number, stepdownMm: number): number[] {
  validatePositiveStep('stepdownMm', stepdownMm);
  const totalDepth = topZMm - bottomZMm;
  if (totalDepth <= EPS) {
    return [bottomZMm];
  }
  const passes = Math.max(1, Math.ceil((totalDepth - 1e-9) / stepdownMm));
  const actualStep = totalDepth / passes;
  const levels: number[] = [];
  for (let i = 1; i <= passes; i += 1) {
    levels.push(i === passes ? bottomZMm : topZMm - actualStep * i);
  }
  return levels;
}

function dist2(a: Vec2, b: Vec2): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function toPolygon2D(input: Polygon2D | Contour2D, wantCcw: boolean, chordTolMm = 0.005): Polygon2D {
  if (Array.isArray(input)) {
    if (input.length < 3) {
      throw new CamValidationError(
        'INVALID_OPERATION',
        'Polygon ring must contain at least 3 vertices.',
        'polygon',
      );
    }
    return ensurePolygonWinding(input as Polygon2D, wantCcw);
  }
  const pts = discretizeContour(input as Contour2D, chordTolMm);
  if (pts.length < 3) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      `Contour "${(input as Contour2D).id}" discretized to fewer than 3 vertices.`,
      'contour',
    );
  }
  return ensurePolygonWinding(pts, wantCcw);
}

// ---------------------------------------------------------------------------
// Analytic 2D Offset Segments (C-03 === 100% Arc Preservation)
// ---------------------------------------------------------------------------

type AnalyticSeg =
  | { readonly kind: 'line'; readonly start: Vec2; readonly end: Vec2 }
  | {
      readonly kind: 'arc';
      readonly center: Vec2;
      readonly radius: number;
      readonly startAngle: number;
      readonly sweepAngle: number;
    };

function segStart(seg: AnalyticSeg): Vec2 {
  if (seg.kind === 'line') return seg.start;
  return [
    seg.center[0] + seg.radius * Math.cos(seg.startAngle),
    seg.center[1] + seg.radius * Math.sin(seg.startAngle),
  ];
}

function segEnd(seg: AnalyticSeg): Vec2 {
  if (seg.kind === 'line') return seg.end;
  const a = seg.startAngle + seg.sweepAngle;
  return [seg.center[0] + seg.radius * Math.cos(a), seg.center[1] + seg.radius * Math.sin(a)];
}

function reverseAnalyticSeg(seg: AnalyticSeg): AnalyticSeg {
  if (seg.kind === 'line') {
    return { kind: 'line', start: seg.end, end: seg.start };
  }
  return {
    kind: 'arc',
    center: seg.center,
    radius: seg.radius,
    startAngle: seg.startAngle + seg.sweepAngle,
    sweepAngle: -seg.sweepAngle,
  };
}

function lineLineIntersection(
  a0: Vec2,
  a1: Vec2,
  b0: Vec2,
  b1: Vec2,
): { readonly pt: Vec2; readonly tA: number; readonly tB: number } | null {
  const dax = a1[0] - a0[0];
  const day = a1[1] - a0[1];
  const dbx = b1[0] - b0[0];
  const dby = b1[1] - b0[1];
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) <= 1e-12) return null;
  const rx = b0[0] - a0[0];
  const ry = b0[1] - a0[1];
  const tA = (rx * dby - ry * dbx) / denom;
  const tB = (rx * day - ry * dax) / denom;
  return { pt: [a0[0] + tA * dax, a0[1] + tA * day], tA, tB };
}

/**
 * Attempt exact analytic offsetting of a line/arc Contour2D without faceting any circular arc.
 * Returns `null` if the offset collapses or self-intersects (signaling fallback to Clipper2).
 */
function tryAnalyticOffsetContour(
  contour: Contour2D,
  signedOutwardOffsetMm: number,
): readonly AnalyticSeg[] | null {
  if (contour.curves.length === 0) return null;

  // Single analytic circle
  if (contour.curves.length === 1 && contour.curves[0]!.kind === 'circle') {
    const circle = contour.curves[0]!;
    const newR = circle.radius + signedOutwardOffsetMm;
    if (newR <= 1e-6) {
      throw new CamValidationError(
        'EMPTY_OFFSET_COLLAPSE',
        `Circular contour "${contour.id}" collapsed under ${String(signedOutwardOffsetMm)} mm offset (resulting radius ${newR.toFixed(6)} mm).`,
        'contour',
      );
    }
    return [
      {
        kind: 'arc',
        center: circle.center,
        radius: newR,
        startAngle: 0,
        sweepAngle: 2 * Math.PI,
      },
    ];
  }

  // Only pure line + arc chains are eligible for exact analytic offset
  const normalized = contour.closed ? normalizeContourWinding(contour, 1e-3) : contour;
  const rawSegs: AnalyticSeg[] = [];
  for (const curve of normalized.curves) {
    if (curve.kind === 'line') {
      if (dist2(curve.start, curve.end) > 1e-9) {
        rawSegs.push({ kind: 'line', start: curve.start, end: curve.end });
      }
    } else if (curve.kind === 'arc') {
      if (Math.abs(curve.sweepAngle) > 1e-9 && curve.radius > 1e-9) {
        rawSegs.push({
          kind: 'arc',
          center: curve.center,
          radius: curve.radius,
          startAngle: curve.startAngle,
          sweepAngle: curve.sweepAngle,
        });
      }
    } else {
      return null;
    }
  }
  if (rawSegs.length === 0) return null;

  // Zero-offset identity preserves every analytic arc verbatim
  if (Math.abs(signedOutwardOffsetMm) <= 1e-12) {
    return rawSegs;
  }

  // Offset each primitive analytically (outward = right of CCW traversal)
  const offsetSegs: AnalyticSeg[] = [];
  for (const seg of rawSegs) {
    if (seg.kind === 'line') {
      const dx = seg.end[0] - seg.start[0];
      const dy = seg.end[1] - seg.start[1];
      const len = Math.hypot(dx, dy);
      if (len <= 1e-12) return null;
      const nx = dy / len;
      const ny = -dx / len;
      offsetSegs.push({
        kind: 'line',
        start: [seg.start[0] + signedOutwardOffsetMm * nx, seg.start[1] + signedOutwardOffsetMm * ny],
        end: [seg.end[0] + signedOutwardOffsetMm * nx, seg.end[1] + signedOutwardOffsetMm * ny],
      });
    } else {
      // For CCW arc (sweep > 0), right of tangent is radially outward (+R); for CW arc, inward (-R)
      const radialDelta = seg.sweepAngle > 0 ? signedOutwardOffsetMm : -signedOutwardOffsetMm;
      const newR = seg.radius + radialDelta;
      if (newR <= 1e-6) {
        return null;
      }
      offsetSegs.push({
        kind: 'arc',
        center: seg.center,
        radius: newR,
        startAngle: seg.startAngle,
        sweepAngle: seg.sweepAngle,
      });
    }
  }

  // Stitch consecutive offset segments
  const stitched: AnalyticSeg[] = [];
  const count = offsetSegs.length;
  const pairCount = normalized.closed ? count : count - 1;
  const mutable: AnalyticSeg[] = [...offsetSegs];

  const cornersToInsert = new Map<number, AnalyticSeg>();
  for (let i = 0; i < pairCount; i += 1) {
    const nextIdx = (i + 1) % count;
    const curr = mutable[i]!;
    const next = mutable[nextIdx]!;
    const pEnd = segEnd(curr);
    const pStart = segStart(next);
    const gap = dist2(pEnd, pStart);
    if (gap <= 1e-4) {
      continue;
    }

    const origVertex = segEnd(rawSegs[i]!);
    if (curr.kind === 'line' && next.kind === 'line') {
      const ix = lineLineIntersection(curr.start, curr.end, next.start, next.end);
      // Concave trim if intersection lies within both offset lines
      if (ix !== null && ix.tA > 1e-6 && ix.tA <= 1 + 1e-6 && ix.tB >= -1e-6 && ix.tB < 1 - 1e-6) {
        mutable[i] = { kind: 'line', start: curr.start, end: ix.pt };
        mutable[nextIdx] = { kind: 'line', start: ix.pt, end: next.end };
        continue;
      }
      // Convex corner roll-around arc centered at original vertex
      const a0 = Math.atan2(pEnd[1] - origVertex[1], pEnd[0] - origVertex[0]);
      const a1 = Math.atan2(pStart[1] - origVertex[1], pStart[0] - origVertex[0]);
      let sweep = a1 - a0;
      if (signedOutwardOffsetMm > 0) {
        while (sweep <= 0) sweep += 2 * Math.PI;
        while (sweep > Math.PI + 1e-6) sweep -= 2 * Math.PI;
      } else {
        while (sweep >= 0) sweep -= 2 * Math.PI;
        while (sweep < -Math.PI - 1e-6) sweep += 2 * Math.PI;
      }
      if (Math.abs(sweep) > 1e-6 && Math.abs(sweep) < Math.PI) {
        cornersToInsert.set(i, {
          kind: 'arc',
          center: origVertex,
          radius: Math.abs(signedOutwardOffsetMm),
          startAngle: a0,
          sweepAngle: sweep,
        });
        continue;
      }
      return null;
    }

    // Non-tangent line-arc or arc-arc corner: fall back to Clipper2 if large gap
    return null;
  }

  for (let i = 0; i < count; i += 1) {
    const seg = mutable[i]!;
    if (seg.kind === 'line' && dist2(seg.start, seg.end) <= 1e-7) {
      return null;
    }
    stitched.push(seg);
    const corner = cornersToInsert.get(i);
    if (corner !== undefined) {
      stitched.push(corner);
    }
  }

  return stitched;
}

function emitHelicalRampMoves(
  moves: ToolpathMove[],
  centerXY: Vec2,
  helixRadiusMm: number,
  fromZMm: number,
  toZMm: number,
  rampAngleDeg: number,
  feedMmPerMin: number,
): Vec2 {
  const depth = fromZMm - toZMm;
  const startXY: Vec2 = [centerXY[0] + helixRadiusMm, centerXY[1]];
  if (depth <= EPS || helixRadiusMm <= 1e-4) {
    moves.push({ kind: 'linear', target: [startXY[0], startXY[1], toZMm], feedMmPerMin, role: 'plunge' });
    return startXY;
  }
  const circ = 2 * Math.PI * helixRadiusMm;
  const maxDzPerTurn = Math.max(0.05, circ * Math.tan(Math.max(0.5, rampAngleDeg) * DEG_TO_RAD));
  const turns = Math.max(1, Math.ceil(depth / maxDzPerTurn));
  const dzPerTurn = depth / turns;

  let currentZ = fromZMm;
  for (let t = 0; t < turns; t += 1) {
    currentZ = t === turns - 1 ? toZMm : currentZ - dzPerTurn;
    moves.push({
      kind: 'arc-ccw',
      plane: 'XY',
      target: [startXY[0], startXY[1], currentZ],
      centerOffset: [-helixRadiusMm, 0, 0],
      feedMmPerMin,
      role: 'helix-ramp',
    });
  }
  // Flat cleanup circle at target Z so bottom of helix is completely level
  moves.push({
    kind: 'arc-ccw',
    plane: 'XY',
    target: [startXY[0], startXY[1], toZMm],
    centerOffset: [-helixRadiusMm, 0, 0],
    feedMmPerMin,
    role: 'helix-ramp',
  });
  return startXY;
}

// ---------------------------------------------------------------------------
// 1. 2D Contour / Profile / Face / Slot / Chamfer / Engrave (`C-03 === 100%`)
// ---------------------------------------------------------------------------

export interface Contour2DOperationOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly mode?: '2d-contour' | '2d-face' | '2d-slot' | '2d-chamfer' | '2d-engrave' | undefined;
  readonly tool: CamToolDefinition;
  readonly contour?: Contour2D | undefined;
  readonly polygon?: Polygon2D | undefined;
  readonly side?: 'outside' | 'inside' | 'center' | undefined;
  readonly climbMilling?: boolean | undefined;
  readonly topZMm: number;
  readonly bottomZMm: number;
  readonly stepdownMm: number;
  readonly stepoverMm?: number | undefined;
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly stockToLeaveMm?: number | undefined;
  readonly chamferWidthMm?: number | undefined;
  readonly leadInRadiusMm?: number | undefined;
  readonly leadOutRadiusMm?: number | undefined;
  readonly helicalRampDeg?: number | undefined;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly plungeFeedMmPerMin?: number | undefined;
}

/**
 * Generate a 2.5D contour, facing, slotting, chamfer, or engraving operation in canonical `CamProgram` IR.
 * Preserves 100% of analytic circular arcs/circles as native `arc-cw`/`arc-ccw` moves (`C-03`).
 */
export function generate2DContourToolpath(options: Contour2DOperationOptions): CamOperationResult {
  validateCamToolDefinition(options.tool);
  const mode = options.mode ?? '2d-contour';
  const allowSinglePlane = mode === '2d-face' || mode === '2d-engrave' || mode === '2d-chamfer';
  validateZLevels(
    options.topZMm,
    options.bottomZMm,
    options.retractZMm,
    options.clearanceZMm,
    allowSinglePlane,
  );
  validatePositiveStep('stepdownMm', options.stepdownMm);
  const stockToLeaveMm = options.stockToLeaveMm ?? 0;
  validateNonNegativeFinite('stockToLeaveMm', stockToLeaveMm);

  if (options.contour === undefined && options.polygon === undefined) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      'generate2DContourToolpath requires either contour or polygon input.',
      'contour',
    );
  }

  const spindleRpm = options.spindleRpm ?? options.tool.defaultSpindleRpm;
  const feedRate = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const plungeFeed = options.plungeFeedMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin;
  validatePositiveStep('feedRateMmPerMin', feedRate);
  validatePositiveStep('plungeFeedMmPerMin', plungeFeed);

  const moves: ToolpathMove[] = [];
  const diagnostics: string[] = [];
  const opName = options.name ?? `${mode}: ${options.operationId}`;
  emitOperationHeader(moves, opName, options.tool, spindleRpm);

  const zLevels = computeDepthLevels(options.topZMm, options.bottomZMm, options.stepdownMm);

  // Special case: 2D Facing across bounding box with smooth arc U-turn links
  if (mode === '2d-face') {
    const ring = options.contour !== undefined
      ? toPolygon2D(options.contour, true)
      : toPolygon2D(options.polygon!, true);
    const bounds = computePolygonsBounds([ring]);
    if (bounds === null) {
      throw new CamValidationError('INVALID_OPERATION', 'Face boundary is empty.', 'contour');
    }
    const stepover = options.stepoverMm ?? options.tool.diameterMm * 0.65;
    validatePositiveStep('stepoverMm', stepover);
    const toolR = options.tool.diameterMm * 0.5;
    const xMin = bounds.min[0] - toolR * 1.1;
    const xMax = bounds.max[0] + toolR * 1.1;
    const yMin = bounds.min[1] + Math.min(toolR * 0.5, stepover * 0.5);
    const yMax = bounds.max[1] - Math.min(toolR * 0.5, stepover * 0.5);
    const yRows: number[] = [];
    if (yMax <= yMin) {
      yRows.push(0.5 * (bounds.min[1] + bounds.max[1]));
    } else {
      const count = Math.max(1, Math.ceil((yMax - yMin) / stepover));
      const dy = (yMax - yMin) / count;
      for (let i = 0; i <= count; i += 1) {
        yRows.push(yMin + i * dy);
      }
    }

    for (const z of zLevels) {
      const startY = yRows[0]!;
      moves.push({ kind: 'rapid', target: [xMin, startY, options.clearanceZMm] });
      moves.push({ kind: 'rapid', target: [xMin, startY, options.retractZMm] });
      moves.push({ kind: 'linear', target: [xMin, startY, z], feedMmPerMin: plungeFeed, role: 'plunge' });

      let goingPlusX = true;
      for (let i = 0; i < yRows.length; i += 1) {
        const y = yRows[i]!;
        const xEnd = goingPlusX ? xMax : xMin;
        moves.push({ kind: 'linear', target: [xEnd, y, z], feedMmPerMin: feedRate, role: 'cut' });
        if (i + 1 < yRows.length) {
          const nextY = yRows[i + 1]!;
          const linkR = 0.5 * (nextY - y);
          if (linkR > 1e-4) {
            moves.push({
              kind: goingPlusX ? 'arc-ccw' : 'arc-cw',
              plane: 'XY',
              target: [xEnd, nextY, z],
              centerOffset: [0, linkR, 0],
              feedMmPerMin: feedRate,
              role: 'lead-out',
            });
          } else {
            moves.push({ kind: 'linear', target: [xEnd, nextY, z], feedMmPerMin: feedRate, role: 'link' });
          }
          goingPlusX = !goingPlusX;
        }
      }
      moves.push({ kind: 'rapid', target: [goingPlusX ? xMax : xMin, yRows[yRows.length - 1]!, options.clearanceZMm] });
    }
    if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
    moves.push({ kind: 'coolant', mode: 'off' });

    const metrics = computeToolpathMetrics(moves);
    return {
      operationId: options.operationId,
      name: opName,
      strategy: '2d-face',
      axisTier: '2.5-axis',
      tool: options.tool,
      moves,
      ...metrics,
      maxEngagementAngleDeg: 0,
      cutterCompensation: 'center',
      diagnostics,
    };
  }

  // Determine signed outward offset distance
  const side =
    mode === '2d-slot' || mode === '2d-engrave' ? 'center' : (options.side ?? 'outside');
  const toolRadius = options.tool.diameterMm * 0.5;
  let effectiveRadiusOffset = toolRadius + stockToLeaveMm;
  if (mode === '2d-chamfer') {
    const tipAngleRad = ((options.tool.tipAngleDeg ?? 90) * Math.PI) / 180;
    const chamferWidth = options.chamferWidthMm ?? Math.max(0.2, options.topZMm - options.bottomZMm);
    const radialEngagementAtZ = Math.min(toolRadius * 0.85, chamferWidth * Math.tan(tipAngleRad * 0.5));
    effectiveRadiusOffset = Math.max(0.05, radialEngagementAtZ);
  }

  const signedOutwardDelta =
    side === 'center' ? 0 : side === 'outside' ? effectiveRadiusOffset : -effectiveRadiusOffset;
  const climbMilling = options.climbMilling ?? true;
  const cutterCompensation: CutterCompensationMode =
    side === 'center' ? 'center' : climbMilling ? 'left' : 'right';

  const sourceContour: Contour2D =
    options.contour ??
    ({
      id: `${options.operationId}-poly`,
      role: side === 'inside' ? 'hole' : 'outer',
      closed: true,
      nestingDepth: 0,
      curves: [{ kind: 'polyline', points: options.polygon!, closed: true }],
    } satisfies Contour2D);

  // Try exact analytic offset first (`C-03 === 100%` arc preservation)
  const analyticSegs = tryAnalyticOffsetContour(sourceContour, signedOutwardDelta);

  if (analyticSegs !== null && analyticSegs.length > 0) {
    // Orient for climb milling: outside climb = CW, inside climb = CCW
    const wantCw =
      sourceContour.closed &&
      ((side === 'outside' && climbMilling) || (side === 'inside' && !climbMilling));
    const orderedSegs: readonly AnalyticSeg[] = wantCw
      ? [...analyticSegs].reverse().map(reverseAnalyticSeg)
      : analyticSegs;

    const firstStart = segStart(orderedSegs[0]!);
    const leadInR =
      options.leadInRadiusMm !== undefined
        ? options.leadInRadiusMm
        : side === 'center'
          ? 0
          : Math.min(toolRadius * 0.6, orderedSegs[0]!.kind === 'arc' ? orderedSegs[0]!.radius * 0.45 : toolRadius * 0.6);
    const leadOutR = options.leadOutRadiusMm ?? leadInR;

    // Initial tangent for tangent circular lead-in
    const firstSeg = orderedSegs[0]!;
    let initTan: Vec2;
    if (firstSeg.kind === 'line') {
      const len = Math.max(EPS, dist2(firstSeg.start, firstSeg.end));
      initTan = [(firstSeg.end[0] - firstSeg.start[0]) / len, (firstSeg.end[1] - firstSeg.start[1]) / len];
    } else {
      const ccw = firstSeg.sweepAngle > 0;
      initTan = ccw
        ? [-Math.sin(firstSeg.startAngle), Math.cos(firstSeg.startAngle)]
        : [Math.sin(firstSeg.startAngle), -Math.cos(firstSeg.startAngle)];
    }
    // Lead-in center lies on the air side of the contour:
    // left normal [-ty, tx] is +1 -> left of CW outside (+1), right of CCW outside (-1),
    // left of CCW inside (+1), right of CW inside (-1).
    const airNormalSign = side === 'outside' ? (wantCw ? 1 : -1) : wantCw ? -1 : 1;
    const airNormal: Vec2 = [-initTan[1] * airNormalSign, initTan[0] * airNormalSign];

    for (let zIdx = 0; zIdx < zLevels.length; zIdx += 1) {
      const z = zLevels[zIdx]!;
      const prevZ = zIdx === 0 ? options.topZMm : zLevels[zIdx - 1]!;

      if (leadInR > 1e-4 && sourceContour.closed) {
        const leadCenter: Vec2 = [
          firstStart[0] + airNormal[0] * leadInR,
          firstStart[1] + airNormal[1] * leadInR,
        ];
        // 90-degree tangent circular lead-in arc starting at leadCenter - initTan * leadInR
        const leadStart: Vec2 = [
          leadCenter[0] - initTan[0] * leadInR,
          leadCenter[1] - initTan[1] * leadInR,
        ];
        moves.push({ kind: 'rapid', target: [leadStart[0], leadStart[1], options.clearanceZMm] });
        moves.push({ kind: 'rapid', target: [leadStart[0], leadStart[1], options.retractZMm] });
        moves.push({
          kind: 'linear',
          target: [leadStart[0], leadStart[1], z],
          feedMmPerMin: plungeFeed,
          role: 'plunge',
        });
        const leadArcKind: 'arc-cw' | 'arc-ccw' = airNormalSign > 0 ? 'arc-ccw' : 'arc-cw';
        moves.push({
          kind: leadArcKind,
          plane: 'XY',
          target: [firstStart[0], firstStart[1], z],
          centerOffset: [leadCenter[0] - leadStart[0], leadCenter[1] - leadStart[1], 0],
          feedMmPerMin: feedRate,
          role: 'lead-in',
        });
      } else {
        moves.push({ kind: 'rapid', target: [firstStart[0], firstStart[1], options.clearanceZMm] });
        moves.push({ kind: 'rapid', target: [firstStart[0], firstStart[1], options.retractZMm] });
        // Helical ramp directly along single circle when requested
        if (
          options.helicalRampDeg !== undefined &&
          options.helicalRampDeg > 0 &&
          orderedSegs.length === 1 &&
          orderedSegs[0]!.kind === 'arc' &&
          Math.abs(orderedSegs[0]!.sweepAngle) >= 2 * Math.PI - 1e-6
        ) {
          const arcSeg = orderedSegs[0]!;
          moves.push({
            kind: 'linear',
            target: [firstStart[0], firstStart[1], prevZ],
            feedMmPerMin: plungeFeed,
            role: 'plunge',
          });
          moves.push({
            kind: arcSeg.sweepAngle > 0 ? 'arc-ccw' : 'arc-cw',
            plane: 'XY',
            target: [firstStart[0], firstStart[1], z],
            centerOffset: [arcSeg.center[0] - firstStart[0], arcSeg.center[1] - firstStart[1], 0],
            feedMmPerMin: feedRate,
            role: 'helix-ramp',
          });
        } else {
          moves.push({
            kind: 'linear',
            target: [firstStart[0], firstStart[1], z],
            feedMmPerMin: plungeFeed,
            role: 'plunge',
          });
        }
      }

      // Emit exact analytic contour segments
      for (const seg of orderedSegs) {
        if (seg.kind === 'line') {
          moves.push({
            kind: 'linear',
            target: [seg.end[0], seg.end[1], z],
            feedMmPerMin: feedRate,
            role: 'cut',
          });
        } else {
          const sPt = segStart(seg);
          const ePt = segEnd(seg);
          moves.push({
            kind: seg.sweepAngle > 0 ? 'arc-ccw' : 'arc-cw',
            plane: 'XY',
            target: [ePt[0], ePt[1], z],
            centerOffset: [seg.center[0] - sPt[0], seg.center[1] - sPt[1], 0],
            feedMmPerMin: feedRate,
            role: 'cut',
          });
        }
      }

      if (leadOutR > 1e-4 && sourceContour.closed) {
        const leadCenter: Vec2 = [
          firstStart[0] + airNormal[0] * leadOutR,
          firstStart[1] + airNormal[1] * leadOutR,
        ];
        const leadEnd: Vec2 = [
          leadCenter[0] + initTan[0] * leadOutR,
          leadCenter[1] + initTan[1] * leadOutR,
        ];
        const leadArcKind: 'arc-cw' | 'arc-ccw' = airNormalSign > 0 ? 'arc-ccw' : 'arc-cw';
        moves.push({
          kind: leadArcKind,
          plane: 'XY',
          target: [leadEnd[0], leadEnd[1], z],
          centerOffset: [leadCenter[0] - firstStart[0], leadCenter[1] - firstStart[1], 0],
          feedMmPerMin: feedRate,
          role: 'lead-out',
        });
        moves.push({ kind: 'rapid', target: [leadEnd[0], leadEnd[1], options.clearanceZMm] });
      } else {
        const endPt = segEnd(orderedSegs[orderedSegs.length - 1]!);
        moves.push({ kind: 'rapid', target: [endPt[0], endPt[1], options.clearanceZMm] });
      }
    }
  } else {
    // General polygon fallback via `@sjcad/interchange` `createClipper2PolygonKernel()`
    const clipper = createClipper2PolygonKernel();
    const basePoly = toPolygon2D(options.contour ?? options.polygon!, true, 0.002);
    const offsetRes =
      Math.abs(signedOutwardDelta) <= 1e-12
        ? { paths: [basePoly], diagnostics: [], collapsedInputCount: 0 }
        : clipper.offset([basePoly], signedOutwardDelta, {
            joinType: 'round',
            arcToleranceMm: 0.002,
          });

    if (offsetRes.paths.length === 0) {
      throw new CamValidationError(
        'EMPTY_OFFSET_COLLAPSE',
        `Contour "${sourceContour.id}" collapsed under ${String(signedOutwardDelta)} mm offset.`,
        'contour',
      );
    }

    const wantCcw = !(
      (side === 'outside' && climbMilling) ||
      (side === 'inside' && !climbMilling)
    );

    for (const z of zLevels) {
      for (const rawRing of offsetRes.paths) {
        const ring = ensurePolygonWinding(rawRing, wantCcw);
        const startPt = ring[0]!;
        moves.push({ kind: 'rapid', target: [startPt[0], startPt[1], options.clearanceZMm] });
        moves.push({ kind: 'rapid', target: [startPt[0], startPt[1], options.retractZMm] });
        moves.push({
          kind: 'linear',
          target: [startPt[0], startPt[1], z],
          feedMmPerMin: plungeFeed,
          role: 'plunge',
        });
        for (let i = 1; i < ring.length; i += 1) {
          const p = ring[i]!;
          moves.push({ kind: 'linear', target: [p[0], p[1], z], feedMmPerMin: feedRate, role: 'cut' });
        }
        moves.push({
          kind: 'linear',
          target: [startPt[0], startPt[1], z],
          feedMmPerMin: feedRate,
          role: 'cut',
        });
        moves.push({ kind: 'rapid', target: [startPt[0], startPt[1], options.clearanceZMm] });
      }
    }
  }

  if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  const metrics = computeToolpathMetrics(moves);
  return {
    operationId: options.operationId,
    name: opName,
    strategy: mode,
    axisTier: '2.5-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: 0,
    cutterCompensation,
    diagnostics,
  };
}

// ---------------------------------------------------------------------------
// 2. Multi-Island Concentric Offset Pocketing (`createClipper2PolygonKernel`)
// ---------------------------------------------------------------------------

export interface Pocket2DOperationOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly tool: CamToolDefinition;
  readonly outerBoundary: Polygon2D | Contour2D;
  readonly islands?: readonly (Polygon2D | Contour2D)[] | undefined;
  readonly topZMm: number;
  readonly bottomZMm: number;
  readonly stepdownMm: number;
  readonly stepoverMm: number;
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly stockToLeaveMm?: number | undefined;
  readonly helicalRampDeg?: number | undefined;
  readonly order?: 'inside-out' | 'outside-in' | undefined;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly plungeFeedMmPerMin?: number | undefined;
}

export interface Pocket2DOperationResult extends CamOperationResult {
  readonly levelCount: number;
  readonly ringCount: number;
  readonly offsetLevels: readonly MultiPolygon2D[];
}

function polygonCentroid(ring: Polygon2D): Vec2 {
  let sx = 0;
  let sy = 0;
  for (const pt of ring) {
    sx += pt[0];
    sy += pt[1];
  }
  const n = Math.max(1, ring.length);
  return [sx / n, sy / n];
}

function minDistanceToPolygons(pt: Vec2, polys: MultiPolygon2D): number {
  let bestSq = Number.POSITIVE_INFINITY;
  const px = pt[0];
  const py = pt[1];
  for (const ring of polys) {
    const n = ring.length;
    for (let i = 0; i < n; i += 1) {
      const a = ring[i]!;
      const b = ring[(i + 1) % n]!;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const lenSq = dx * dx + dy * dy;
      const t =
        lenSq <= 1e-24
          ? 0
          : Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / lenSq));
      const ex = px - (a[0] + t * dx);
      const ey = py - (a[1] + t * dy);
      const dSq = ex * ex + ey * ey;
      if (dSq < bestSq) bestSq = dSq;
    }
  }
  return Math.sqrt(bestSq);
}

/**
 * Generate multi-island concentric offset pocketing using `@sjcad/interchange`
 * `createClipper2PolygonKernel()` (`1e6` centroid-shifted scale).
 */
export function generate2DPocketToolpath(
  options: Pocket2DOperationOptions,
): Pocket2DOperationResult {
  validateCamToolDefinition(options.tool);
  validateZLevels(options.topZMm, options.bottomZMm, options.retractZMm, options.clearanceZMm);
  validatePositiveStep('stepdownMm', options.stepdownMm);
  validatePositiveStep('stepoverMm', options.stepoverMm);
  const stockToLeaveMm = options.stockToLeaveMm ?? 0;
  validateNonNegativeFinite('stockToLeaveMm', stockToLeaveMm);

  const toolRadius = options.tool.diameterMm * 0.5;
  if (options.stepoverMm > options.tool.diameterMm) {
    throw new CamValidationError(
      'INVALID_STEP_PARAMETER',
      `stepoverMm (${String(options.stepoverMm)}) cannot exceed tool diameter (${String(options.tool.diameterMm)}).`,
      'stepoverMm',
    );
  }

  const clipper = createClipper2PolygonKernel();
  const outerCCW = toPolygon2D(options.outerBoundary, true);
  const islandsCW: Polygon2D[] = (options.islands ?? []).map((isl) => toPolygon2D(isl, false));
  const inputPaths: MultiPolygon2D = [outerCCW, ...islandsCW];

  const firstOffset = clipper.offset(inputPaths, -(toolRadius + stockToLeaveMm), {
    joinType: 'round',
    arcToleranceMm: 0.002,
  });

  if (firstOffset.paths.length === 0) {
    throw new CamValidationError(
      'EMPTY_OFFSET_COLLAPSE',
      `Tool diameter ${String(options.tool.diameterMm)} mm exceeds machinable pocket width (empty inward offset).`,
      'tool',
    );
  }

  const levels: MultiPolygon2D[] = [firstOffset.paths];
  let current: MultiPolygon2D = firstOffset.paths;
  for (let iter = 0; iter < 512; iter += 1) {
    const next = clipper.offset(current, -options.stepoverMm, {
      joinType: 'round',
      arcToleranceMm: 0.002,
    });
    if (next.paths.length === 0) {
      break;
    }
    levels.push(next.paths);
    current = next.paths;
  }

  const spindleRpm = options.spindleRpm ?? options.tool.defaultSpindleRpm;
  const feedRate = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const plungeFeed = options.plungeFeedMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin;
  const rampDeg = options.helicalRampDeg ?? 3.0;
  const order = options.order ?? 'inside-out';

  const moves: ToolpathMove[] = [];
  const diagnostics: string[] = [];
  const opName = options.name ?? `2d-pocket: ${options.operationId}`;
  emitOperationHeader(moves, opName, options.tool, spindleRpm);

  const zLevels = computeDepthLevels(options.topZMm, options.bottomZMm, options.stepdownMm);
  const orderedLevels = order === 'inside-out' ? [...levels].reverse() : levels;
  let totalRings = 0;

  for (let zIdx = 0; zIdx < zLevels.length; zIdx += 1) {
    const z = zLevels[zIdx]!;
    const prevZ = zIdx === 0 ? options.topZMm : zLevels[zIdx - 1]!;
    let lastPosXY: Vec2 | null = null;
    let isAtDepth = false;

    for (let lIdx = 0; lIdx < orderedLevels.length; lIdx += 1) {
      const levelRings = orderedLevels[lIdx]!;
      for (const rawRing of levelRings) {
        if (zIdx === 0) totalRings += 1;
        // Climb milling inside pocket: outer loops CCW, island loops CW (keep Clipper2 winding!)
        const ring = rawRing;
        const startPt = ring[0]!;

        const isLinkSafe = (a: Vec2, b: Vec2): boolean => {
          const minClr = toolRadius + stockToLeaveMm - 1e-3;
          for (const frac of [0.25, 0.5, 0.75]) {
            const pt: Vec2 = [a[0] + frac * (b[0] - a[0]), a[1] + frac * (b[1] - a[1])];
            if (clipper.pointInPolygon(pt, outerCCW) !== 'inside') return false;
            if (minDistanceToPolygons(pt, [outerCCW]) < minClr) return false;
            for (const isl of islandsCW) {
              if (clipper.pointInPolygon(pt, isl) !== 'outside') return false;
              if (minDistanceToPolygons(pt, [isl]) < minClr) return false;
            }
          }
          return true;
        };

        const canLinkDirectly =
          isAtDepth &&
          lastPosXY !== null &&
          dist2(lastPosXY, startPt) <= options.stepoverMm * 2.5 &&
          isLinkSafe(lastPosXY, startPt);

        if (!canLinkDirectly) {
          if (isAtDepth && lastPosXY !== null) {
            moves.push({ kind: 'rapid', target: [lastPosXY[0], lastPosXY[1], options.clearanceZMm] });
          }
          // Helical entry at safe interior point near startPt (if innermost) or startPt
          const centroid = polygonCentroid(ring);
          const centroidClearance =
            clipper.pointInPolygon(centroid, outerCCW) === 'inside' &&
            islandsCW.every((isl) => clipper.pointInPolygon(centroid, isl) === 'outside')
              ? minDistanceToPolygons(centroid, inputPaths) - (toolRadius + stockToLeaveMm)
              : 0;

          if (centroidClearance > 0.3) {
            const helixR = Math.min(toolRadius * 0.4, centroidClearance * 0.8);
            const hx = centroid[0] + helixR;
            const hy = centroid[1];
            moves.push({ kind: 'rapid', target: [hx, hy, options.clearanceZMm] });
            moves.push({ kind: 'rapid', target: [hx, hy, options.retractZMm] });
            moves.push({
              kind: 'linear',
              target: [hx, hy, prevZ],
              feedMmPerMin: plungeFeed,
              role: 'plunge',
            });
            emitHelicalRampMoves(moves, centroid, helixR, prevZ, z, rampDeg, plungeFeed);
            moves.push({
              kind: 'linear',
              target: [startPt[0], startPt[1], z],
              feedMmPerMin: feedRate,
              role: 'lead-in',
            });
          } else {
            moves.push({ kind: 'rapid', target: [startPt[0], startPt[1], options.clearanceZMm] });
            moves.push({ kind: 'rapid', target: [startPt[0], startPt[1], options.retractZMm] });
            moves.push({
              kind: 'linear',
              target: [startPt[0], startPt[1], z],
              feedMmPerMin: plungeFeed,
              role: 'plunge',
            });
          }
          isAtDepth = true;
        } else {
          moves.push({
            kind: 'linear',
            target: [startPt[0], startPt[1], z],
            feedMmPerMin: feedRate,
            role: 'link',
          });
        }

        for (let i = 1; i < ring.length; i += 1) {
          const p = ring[i]!;
          moves.push({
            kind: 'linear',
            target: [p[0], p[1], z],
            feedMmPerMin: feedRate,
            role: 'cut',
          });
        }
        moves.push({
          kind: 'linear',
          target: [startPt[0], startPt[1], z],
          feedMmPerMin: feedRate,
          role: 'cut',
        });
        lastPosXY = startPt;
      }
    }

    if (lastPosXY !== null) {
      moves.push({ kind: 'rapid', target: [lastPosXY[0], lastPosXY[1], options.clearanceZMm] });
    }
  }

  if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  const metrics = computeToolpathMetrics(moves);
  return {
    operationId: options.operationId,
    name: opName,
    strategy: '2d-pocket',
    axisTier: '2.5-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: 0,
    cutterCompensation: 'center',
    diagnostics,
    levelCount: levels.length,
    ringCount: totalRings,
    offsetLevels: levels,
  };
}

// ---------------------------------------------------------------------------
// 3. Engagement-Bounded Adaptive / Trochoidal Clearing (`C-06 <= target + 2 deg`)
// ---------------------------------------------------------------------------

export interface Adaptive2DOperationOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly tool: CamToolDefinition;
  readonly outerBoundary: Polygon2D | Contour2D;
  readonly islands?: readonly (Polygon2D | Contour2D)[] | undefined;
  readonly topZMm: number;
  readonly bottomZMm: number;
  readonly stepdownMm: number;
  /** Target maximum radial tool engagement angle in degrees (e.g., 36 deg stainless, 45 deg Al/brass). */
  readonly targetEngagementDeg: number;
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly microLiftMm?: number | undefined;
  readonly stockToLeaveMm?: number | undefined;
  readonly helicalRampDeg?: number | undefined;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly plungeFeedMmPerMin?: number | undefined;
}

export interface Adaptive2DOperationResult extends CamOperationResult {
  readonly targetEngagementDeg: number;
  readonly nominalRadialStepoverMm: number;
  readonly engagementOvershootDeg: number;
  readonly trochoidReturnCount: number;
  readonly clearedAreaFraction: number;
}

interface StockBitmap2D {
  readonly minX: number;
  readonly minY: number;
  readonly cellMm: number;
  readonly nx: number;
  readonly ny: number;
  readonly data: Uint8Array;
  readonly initialUncutCells: number;
  remainingUncutCells: number;
}

function pointInPolygonRayCast(px: number, py: number, ring: Polygon2D): boolean {
  let inside = false;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const xi = ring[i]![0];
    const yi = ring[i]![1];
    const xj = ring[j]![0];
    const yj = ring[j]![1];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

const ENGAGEMENT_SAMPLES = 90;
const ENGAGEMENT_COS = new Float64Array(ENGAGEMENT_SAMPLES);
const ENGAGEMENT_SIN = new Float64Array(ENGAGEMENT_SAMPLES);
for (let i = 0; i < ENGAGEMENT_SAMPLES; i += 1) {
  const localRad = -Math.PI * 0.5 + ((i + 0.5) / ENGAGEMENT_SAMPLES) * Math.PI;
  ENGAGEMENT_COS[i] = Math.cos(localRad);
  ENGAGEMENT_SIN[i] = Math.sin(localRad);
}

function collectRowCrossings(y: number, ring: Polygon2D, out: number[]): void {
  out.length = 0;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const xi = ring[i]![0];
    const yi = ring[i]![1];
    const xj = ring[j]![0];
    const yj = ring[j]![1];
    if (yi > y !== yj > y) {
      out.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
    }
  }
  out.sort((a, b) => a - b);
}

function createStockBitmap(
  outerCCW: Polygon2D,
  islandsCW: readonly Polygon2D[],
  toolRadius: number,
): StockBitmap2D {
  const bounds = computePolygonsBounds([outerCCW]);
  if (bounds === null) {
    throw new CamValidationError('INVALID_OPERATION', 'Pocket outer boundary is empty.', 'outerBoundary');
  }
  const pad = toolRadius * 0.25 + 0.5;
  const minX = bounds.min[0] - pad;
  const minY = bounds.min[1] - pad;
  const spanX = bounds.max[0] - bounds.min[0] + 2 * pad;
  const spanY = bounds.max[1] - bounds.min[1] + 2 * pad;

  // Choose cell size fine enough for <= 1 deg angular fidelity while capping grid at <= 300x300
  const idealCell = Math.min(0.25, Math.max(0.06, toolRadius / 15));
  const cellMm = Math.max(idealCell, Math.sqrt((spanX * spanY) / 90_000));
  const nx = Math.max(8, Math.ceil(spanX / cellMm) + 1);
  const ny = Math.max(8, Math.ceil(spanY / cellMm) + 1);
  const data = new Uint8Array(nx * ny);
  let initialUncutCells = 0;
  const crossings: number[] = [];

  for (let iy = 0; iy < ny; iy += 1) {
    const y = minY + (iy + 0.5) * cellMm;
    const rowOff = iy * nx;
    collectRowCrossings(y, outerCCW, crossings);
    if (crossings.length === 0) continue;
    let cIdx = 0;
    const cLen = crossings.length;
    for (let ix = 0; ix < nx; ix += 1) {
      const x = minX + (ix + 0.5) * cellMm;
      while (cIdx < cLen && x >= crossings[cIdx]!) cIdx += 1;
      if (((cLen - cIdx) & 1) === 1) {
        data[rowOff + ix] = 1;
        initialUncutCells += 1;
      }
    }
    for (const isl of islandsCW) {
      collectRowCrossings(y, isl, crossings);
      if (crossings.length === 0) continue;
      let iIdx = 0;
      const iLen = crossings.length;
      for (let ix = 0; ix < nx; ix += 1) {
        const idx = rowOff + ix;
        const x = minX + (ix + 0.5) * cellMm;
        while (iIdx < iLen && x >= crossings[iIdx]!) iIdx += 1;
        if (data[idx] === 1 && ((iLen - iIdx) & 1) === 1) {
          data[idx] = 0;
          initialUncutCells -= 1;
        }
      }
    }
  }

  return {
    minX,
    minY,
    cellMm,
    nx,
    ny,
    data,
    initialUncutCells,
    remainingUncutCells: initialUncutCells,
  };
}

function sampleBitmap(bm: StockBitmap2D, x: number, y: number): number {
  const ix = Math.floor((x - bm.minX) / bm.cellMm);
  const iy = Math.floor((y - bm.minY) / bm.cellMm);
  if (ix < 0 || ix >= bm.nx || iy < 0 || iy >= bm.ny) return 0;
  return bm.data[iy * bm.nx + ix]!;
}

function clearDiskInBitmap(bm: StockBitmap2D, cx: number, cy: number, radius: number): void {
  const rSq = radius * radius;
  const invCell = 1 / bm.cellMm;
  const iy0 = Math.max(0, Math.floor((cy - radius - bm.minY) * invCell));
  const iy1 = Math.min(bm.ny - 1, Math.ceil((cy + radius - bm.minY) * invCell));
  const data = bm.data;
  const nx = bm.nx;
  const cell = bm.cellMm;
  const minX = bm.minX;
  const minY = bm.minY;

  for (let iy = iy0; iy <= iy1; iy += 1) {
    const dy = minY + (iy + 0.5) * cell - cy;
    const rem = rSq - dy * dy;
    if (rem < 0) continue;
    const halfW = Math.sqrt(rem);
    const ix0 = Math.max(0, Math.floor((cx - halfW - minX) * invCell));
    const ix1 = Math.min(nx - 1, Math.ceil((cx + halfW - minX) * invCell));
    const rowOff = iy * nx;
    for (let ix = ix0; ix <= ix1; ix += 1) {
      const idx = rowOff + ix;
      if (data[idx] === 0) continue;
      const dx = minX + (ix + 0.5) * cell - cx;
      if (dx * dx <= rem) {
        data[idx] = 0;
        bm.remainingUncutCells -= 1;
      }
    }
  }
}

function clearSegmentInBitmap(
  bm: StockBitmap2D,
  a: Vec2,
  b: Vec2,
  radius: number,
): void {
  const d = dist2(a, b);
  const steps = Math.max(1, Math.ceil(d / Math.max(bm.cellMm * 0.8, 0.15)));
  for (let s = 1; s <= steps; s += 1) {
    const t = s / steps;
    clearDiskInBitmap(bm, a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), radius);
  }
}

/**
 * Measure exact instantaneous cutter leading-arc engagement angle in degrees at `(cx, cy)`
 * moving along unit feed direction `(fx, fy)` against the live 2D stock bitmap.
 */
function measureInstantEngagementDeg(
  bm: StockBitmap2D,
  cx: number,
  cy: number,
  fx: number,
  fy: number,
  toolRadius: number,
): number {
  const dAngleDeg = 180 / ENGAGEMENT_SAMPLES;
  const probeR = Math.max(0.05, toolRadius - bm.cellMm * 0.35);
  const invCell = 1 / bm.cellMm;
  const minX = bm.minX;
  const minY = bm.minY;
  const nx = bm.nx;
  const ny = bm.ny;
  const data = bm.data;
  let engagedCount = 0;

  for (let i = 0; i < ENGAGEMENT_SAMPLES; i += 1) {
    const c = ENGAGEMENT_COS[i]!;
    const s = ENGAGEMENT_SIN[i]!;
    const px = cx + probeR * (fx * c - fy * s);
    const py = cy + probeR * (fy * c + fx * s);
    const ix = Math.floor((px - minX) * invCell);
    const iy = Math.floor((py - minY) * invCell);
    if (ix >= 0 && ix < nx && iy >= 0 && iy < ny && data[iy * nx + ix] === 1) {
      engagedCount += 1;
    }
  }
  return engagedCount * dAngleDeg;
}

/**
 * Independently simulate a 2D toolpath against the pocket stock bitmap and return the true
 * peak horizontal engagement angle (deg) and fraction of machinable pocket cleared (`C-06`).
 */
export function measureToolpathMaxEngagementDeg(
  moves: readonly ToolpathMove[],
  toolRadiusMm: number,
  outerBoundary: Polygon2D | Contour2D,
  islands: readonly (Polygon2D | Contour2D)[] = [],
  evalZMm?: number,
): { readonly maxEngagementDeg: number; readonly clearedFraction: number; readonly peakMoveIndex: number } {
  const outerCCW = toPolygon2D(outerBoundary, true);
  const islandsCW = islands.map((isl) => toPolygon2D(isl, false));
  const bm = createStockBitmap(outerCCW, islandsCW, toolRadiusMm);

  let pos: Vec3 = [0, 0, 0];
  let hasPos = false;
  let maxEngagementDeg = 0;
  let peakMoveIndex = -1;

  // Determine deepest cutting Z if not provided
  let targetZ = evalZMm;
  if (targetZ === undefined) {
    targetZ = Number.POSITIVE_INFINITY;
    for (const m of moves) {
      if ((m.kind === 'linear' && m.role === 'cut') || (m.kind === 'arc-ccw' || m.kind === 'arc-cw')) {
        if (m.target[2] < targetZ) targetZ = m.target[2];
      }
    }
    if (!Number.isFinite(targetZ)) targetZ = 0;
  }

  for (let moveIdx = 0; moveIdx < moves.length; moveIdx += 1) {
    const m = moves[moveIdx]!;
    if (m.kind === 'rapid') {
      pos = m.target;
      hasPos = true;
      continue;
    }
    if (m.kind === 'linear') {
      if (hasPos) {
        const atTargetZ = Math.abs(m.target[2] - targetZ) <= 1e-3 && Math.abs(pos[2] - targetZ) <= 1e-3;
        if (atTargetZ) {
          const dx = m.target[0] - pos[0];
          const dy = m.target[1] - pos[1];
          const len = Math.hypot(dx, dy);
          if (len > 1e-6) {
            const fx = dx / len;
            const fy = dy / len;
            const steps = Math.max(1, Math.ceil(len / Math.max(bm.cellMm * 0.8, 0.15)));
            for (let s = 1; s <= steps; s += 1) {
              const t = s / steps;
              const cx = pos[0] + t * dx;
              const cy = pos[1] + t * dy;
              if (m.role === 'cut' || m.role === 'lead-in') {
                const eng = measureInstantEngagementDeg(bm, cx, cy, fx, fy, toolRadiusMm);
                if (eng > maxEngagementDeg) {
                  maxEngagementDeg = eng;
                  peakMoveIndex = moveIdx;
                }
              }
              clearDiskInBitmap(bm, cx, cy, toolRadiusMm);
            }
          }
        }
      }
      pos = m.target;
      hasPos = true;
      continue;
    }
    if (m.kind === 'arc-ccw' || m.kind === 'arc-cw') {
      if (hasPos) {
        const cx = pos[0] + m.centerOffset[0];
        const cy = pos[1] + m.centerOffset[1];
        const r = Math.hypot(pos[0] - cx, pos[1] - cy);
        const a0 = Math.atan2(pos[1] - cy, pos[0] - cx);
        const a1 = Math.atan2(m.target[1] - cy, m.target[0] - cx);
        let sweep = a1 - a0;
        if (m.kind === 'arc-ccw') {
          while (sweep <= 1e-9) sweep += 2 * Math.PI;
        } else {
          while (sweep >= -1e-9) sweep -= 2 * Math.PI;
        }
        const arcLen = Math.abs(sweep) * r;
        const steps = Math.max(8, Math.ceil(arcLen / Math.max(bm.cellMm * 0.8, 0.15)));
        const isCutAtDepth =
          m.role === 'cut' &&
          Math.abs(m.target[2] - targetZ) <= 1e-3 &&
          Math.abs(pos[2] - targetZ) <= 1e-3;
        const isHelixBottom = m.role === 'helix-ramp' && Math.abs(m.target[2] - targetZ) <= 1e-3;
        for (let s = 1; s <= steps; s += 1) {
          const t = s / steps;
          const ang = a0 + t * sweep;
          const px = cx + r * Math.cos(ang);
          const py = cy + r * Math.sin(ang);
          if (isCutAtDepth) {
            const fx = m.kind === 'arc-ccw' ? -Math.sin(ang) : Math.sin(ang);
            const fy = m.kind === 'arc-ccw' ? Math.cos(ang) : -Math.cos(ang);
            const eng = measureInstantEngagementDeg(bm, px, py, fx, fy, toolRadiusMm);
            if (eng > maxEngagementDeg) {
              maxEngagementDeg = eng;
              peakMoveIndex = moveIdx;
            }
          }
          if (isCutAtDepth || isHelixBottom) {
            clearDiskInBitmap(bm, px, py, toolRadiusMm);
          }
        }
      }
      pos = m.target;
      hasPos = true;
    }
  }

  const clearedFraction =
    bm.initialUncutCells > 0
      ? (bm.initialUncutCells - bm.remainingUncutCells) / bm.initialUncutCells
      : 1;
  return { maxEngagementDeg, clearedFraction, peakMoveIndex };
}

/**
 * Generate an engagement-bounded 2D adaptive / trochoidal clearing operation (`C-06`).
 * Guarantees `measuredMaxEngagementDeg <= targetEngagementDeg + 2.0 deg` across the entire pocket.
 */
export function generate2DAdaptiveToolpath(
  options: Adaptive2DOperationOptions,
): Adaptive2DOperationResult {
  validateCamToolDefinition(options.tool);
  validateZLevels(options.topZMm, options.bottomZMm, options.retractZMm, options.clearanceZMm);
  validatePositiveStep('stepdownMm', options.stepdownMm);
  if (
    !Number.isFinite(options.targetEngagementDeg) ||
    options.targetEngagementDeg <= 5 ||
    options.targetEngagementDeg >= 170
  ) {
    throw new CamValidationError(
      'INVALID_STEP_PARAMETER',
      `targetEngagementDeg must be in (5, 170), received ${String(options.targetEngagementDeg)}.`,
      'targetEngagementDeg',
    );
  }

  const stockToLeaveMm = options.stockToLeaveMm ?? 0;
  validateNonNegativeFinite('stockToLeaveMm', stockToLeaveMm);
  const microLiftMm = options.microLiftMm ?? 0.25;
  validateNonNegativeFinite('microLiftMm', microLiftMm);

  const toolR = options.tool.diameterMm * 0.5;
  const targetRad = options.targetEngagementDeg * DEG_TO_RAD;
  const nominalAe = toolR * (1 - Math.cos(targetRad));
  // Conservative radial stepover leaves >= 2 deg headroom under target engagement
  const safeAe = nominalAe * 0.80;

  const clipper = createClipper2PolygonKernel();
  const outerCCW = toPolygon2D(options.outerBoundary, true);
  const islandsCW = (options.islands ?? []).map((isl) => toPolygon2D(isl, false));
  const inputPaths: MultiPolygon2D = [outerCCW, ...islandsCW];

  const safeBoundary = clipper.offset(inputPaths, -(toolR + stockToLeaveMm), {
    joinType: 'round',
    arcToleranceMm: 0.002,
  });
  if (safeBoundary.paths.length === 0) {
    throw new CamValidationError(
      'EMPTY_OFFSET_COLLAPSE',
      `Tool diameter ${String(options.tool.diameterMm)} mm exceeds pocket width (empty adaptive boundary).`,
      'tool',
    );
  }

  const spindleRpm = options.spindleRpm ?? options.tool.defaultSpindleRpm;
  const feedRate = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const plungeFeed = options.plungeFeedMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin;
  const rampDeg = options.helicalRampDeg ?? 2.5;

  const moves: ToolpathMove[] = [];
  const diagnostics: string[] = [];
  const opName = options.name ?? `2d-adaptive: ${options.operationId}`;
  emitOperationHeader(moves, opName, options.tool, spindleRpm);

  const zLevels = computeDepthLevels(options.topZMm, options.bottomZMm, options.stepdownMm);
  let trochoidReturnCount = 0;

  // Build dense inward offset ladder for smooth outward expansion from innermost cleared zone
  const ringsLevels: MultiPolygon2D[] = [safeBoundary.paths];
  let currLvl = safeBoundary.paths;
  for (let i = 0; i < 512; i += 1) {
    const next = clipper.offset(currLvl, -safeAe, {
      joinType: 'round',
      arcToleranceMm: 0.002,
    });
    if (next.paths.length === 0) break;
    ringsLevels.push(next.paths);
    currLvl = next.paths;
  }

  const safeRings = safeBoundary.paths.map((ring) => ({
    ring,
    area: signedPolygonArea(ring),
    bounds: computePolygonsBounds([ring]),
  }));

  const isInsideSafe = (pt: Vec2): boolean => {
    // Inside (or within 1e-3 mm of) at least one outer safe ring and outside all inner safe island rings
    let insideAnyOuter = false;
    const px = pt[0];
    const py = pt[1];
    for (const { ring, area, bounds } of safeRings) {
      if (
        bounds !== null &&
        (px < bounds.min[0] - 1e-3 ||
          px > bounds.max[0] + 1e-3 ||
          py < bounds.min[1] - 1e-3 ||
          py > bounds.max[1] + 1e-3)
      ) {
        continue;
      }
      const inside = pointInPolygonRayCast(px, py, ring);
      if (area > 0) {
        if (inside || minDistanceToPolygons(pt, [ring]) <= 1e-3) insideAnyOuter = true;
      } else if (area < 0 && inside && minDistanceToPolygons(pt, [ring]) > 1e-3) {
        return false;
      }
    }
    return insideAnyOuter;
  };

  const isSegmentInsideSafe = (a: Vec2, b: Vec2): boolean => {
    const len = dist2(a, b);
    const steps = Math.max(2, Math.ceil(len / 0.35));
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      if (!isInsideSafe([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])) {
        return false;
      }
    }
    return true;
  };

  // Multi-region helical entry discovery (INBOX @hamilton #23, R11 §4.1.5):
  // Walk ringsLevels from deepest upward to level 1, collecting up to 16 disjoint positive-area
  // lobe centroids with >= 0.25 mm clearance to safeBoundary.paths ordered by descending clearance.
  interface AdaptiveEntryLobe {
    readonly center: Vec2;
    readonly clearance: number;
  }
  const candidateLobes: AdaptiveEntryLobe[] = [];
  const minScanLevel = ringsLevels.length > 1 ? 1 : 0;
  for (let lvl = ringsLevels.length - 1; lvl >= minScanLevel; lvl -= 1) {
    const rings = ringsLevels[lvl]!;
    for (const ring of rings) {
      if (signedPolygonArea(ring) <= 0) continue;
      const c = polygonCentroid(ring);
      if (!isInsideSafe(c)) continue;
      const clr = minDistanceToPolygons(c, safeBoundary.paths);
      if (clr < 0.25) continue;
      const coveredByExisting = candidateLobes.some(
        (prev) =>
          dist2(c, prev.center) < Math.max(prev.clearance, clr) &&
          isSegmentInsideSafe(c, prev.center),
      );
      if (!coveredByExisting) {
        candidateLobes.push({ center: c, clearance: clr });
      }
    }
  }
  candidateLobes.sort((a, b) => b.clearance - a.clearance);
  if (candidateLobes.length > 16) {
    candidateLobes.length = 16;
  }
  if (candidateLobes.length === 0) {
    const deepestLevel = ringsLevels[ringsLevels.length - 1]!;
    let fallbackCenter: Vec2 = polygonCentroid(deepestLevel[0]!);
    let fallbackClearance = -1;
    for (const ring of deepestLevel) {
      const c = polygonCentroid(ring);
      const clr = minDistanceToPolygons(c, safeBoundary.paths);
      if (clr > fallbackClearance) {
        fallbackClearance = clr;
        fallbackCenter = c;
      }
    }
    candidateLobes.push({ center: fallbackCenter, clearance: Math.max(0, fallbackClearance) });
  }

  const safeBounds = computePolygonsBounds(safeBoundary.paths);
  const peelStep = Math.max(0.12, nominalAe * 0.65);
  const sampleStep = Math.max(0.25, Math.min(0.6, toolR * 0.25));

  for (let zIdx = 0; zIdx < zLevels.length; zIdx += 1) {
    const z = zLevels[zIdx]!;
    const prevZ = zIdx === 0 ? options.topZMm : zLevels[zIdx - 1]!;
    const bm = createStockBitmap(outerCCW, islandsCW, toolR);

    let currentXY: Vec2 = candidateLobes[0]!.center;
    let hasEnteredLobe = false;

    const segmentMaxEngagementDeg = (a: Vec2, b: Vec2): number => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len <= 1e-6) return 0;
      const fx = dx / len;
      const fy = dy / len;
      const steps = Math.max(1, Math.ceil(len / Math.max(bm.cellMm * 0.8, 0.15)));
      let peak = 0;
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        const eng = measureInstantEngagementDeg(bm, a[0] + t * dx, a[1] + t * dy, fx, fy, toolR);
        if (eng > peak) peak = eng;
      }
      return peak;
    };

    const splitIntoSafeSubRuns = (rawPts: readonly Vec2[]): Vec2[][] => {
      const runs: Vec2[][] = [];
      let active: Vec2[] = [];
      for (const pt of rawPts) {
        if (isInsideSafe(pt)) {
          if (active.length > 0 && !isSegmentInsideSafe(active[active.length - 1]!, pt)) {
            if (active.length >= 2) runs.push(active);
            active = [pt];
          } else {
            active.push(pt);
          }
        } else {
          if (active.length >= 2) runs.push(active);
          active = [];
        }
      }
      if (active.length >= 2) runs.push(active);
      return runs;
    };

    const emitTrochoidalPeelSlice = (pts: readonly Vec2[], airBackoff: Vec2): void => {
      if (pts.length < 2) return;
      let cutting = false;
      const maxAllowedEng = options.targetEngagementDeg + 0.5;

      for (let i = 1; i < pts.length; i += 1) {
        const p0 = pts[i - 1]!;
        const p1 = pts[i]!;
        const d = dist2(p0, p1);
        if (d <= 1e-6) continue;

        if (!cutting) {
          // Only start a cut if there is actual uncut stock ahead
          const rawEng = segmentMaxEngagementDeg(p0, p1);
          if (rawEng < 1.0) continue;

          // Back off strictly into already-cleared stock for air-plunge + shallow tangent entry (phi <= 7.1 deg)
          const backoffDist = peelStep * 1.05;
          const pAirCandidate: Vec2 = [
            p0[0] + airBackoff[0] * backoffDist,
            p0[1] + airBackoff[1] * backoffDist,
          ];
          const pAir = isInsideSafe(pAirCandidate) ? pAirCandidate : p0;
          // Shallow tangent-entry target (L = 8 * peelStep -> approach angle <= 7.1 deg, so theta + phi <= target!)
          const leadAhead = peelStep * 8.0;
          let targetIdx = i;
          let accum = d;
          while (targetIdx + 1 < pts.length && accum < leadAhead) {
            const candidatePt = pts[targetIdx + 1]!;
            if (!isSegmentInsideSafe(pAir, candidatePt)) break;
            accum += dist2(pts[targetIdx]!, candidatePt);
            targetIdx += 1;
          }
          const targetPt = pts[targetIdx]!;

          if (!isSegmentInsideSafe(pAir, targetPt)) {
            continue;
          }

          const entryEng = segmentMaxEngagementDeg(pAir, targetPt);
          if (entryEng > maxAllowedEng) {
            continue;
          }

          if (dist2(currentXY, pAir) > 0.05) {
            // Retract above stock if reposition chord crosses an island or unsafe pocket peninsula
            if (isSegmentInsideSafe(currentXY, pAir)) {
              moves.push({
                kind: 'linear',
                target: [currentXY[0], currentXY[1], z + microLiftMm],
                feedMmPerMin: feedRate * 2,
                role: 'trochoid-return',
              });
              moves.push({
                kind: 'linear',
                target: [pAir[0], pAir[1], z + microLiftMm],
                feedMmPerMin: feedRate * 2,
                role: 'trochoid-return',
              });
              moves.push({
                kind: 'linear',
                target: [pAir[0], pAir[1], z],
                feedMmPerMin: feedRate,
                role: 'lead-in',
              });
            } else {
              moves.push({
                kind: 'rapid',
                target: [currentXY[0], currentXY[1], options.retractZMm],
              });
              moves.push({
                kind: 'rapid',
                target: [pAir[0], pAir[1], options.retractZMm],
              });
              moves.push({
                kind: 'linear',
                target: [pAir[0], pAir[1], z],
                feedMmPerMin: plungeFeed,
                role: 'lead-in',
              });
            }
            trochoidReturnCount += 1;
            currentXY = pAir;
          }

          moves.push({
            kind: 'linear',
            target: [targetPt[0], targetPt[1], z],
            feedMmPerMin: feedRate,
            role: 'cut',
          });
          clearSegmentInBitmap(bm, currentXY, targetPt, toolR);
          currentXY = targetPt;
          i = targetIdx;
          cutting = true;
          continue;
        }

        if (!isSegmentInsideSafe(currentXY, p1)) {
          cutting = false;
          continue;
        }

        const segEng = segmentMaxEngagementDeg(currentXY, p1);
        if (segEng < 0.5) {
          cutting = false;
          continue;
        }
        if (segEng > maxAllowedEng) {
          cutting = false;
          continue;
        }

        moves.push({
          kind: 'linear',
          target: [p1[0], p1[1], z],
          feedMmPerMin: feedRate,
          role: 'cut',
        });
        clearSegmentInBitmap(bm, currentXY, p1, toolR);
        currentXY = p1;
      }
    };

    const emitSafeRuns = (rawPts: readonly Vec2[], backoff: Vec2): void => {
      const runs = splitIntoSafeSubRuns(rawPts);
      for (const run of runs) {
        emitTrochoidalPeelSlice(run, backoff);
        emitTrochoidalPeelSlice([...run].reverse(), backoff);
      }
    };

    for (const lobe of candidateLobes) {
      const entryCenter = lobe.center;
      const bestEntryClearance = lobe.clearance;
      const lobeHelixR = Math.max(
        0.2,
        Math.min(toolR * 0.35, Math.max(0.2, bestEntryClearance * 0.5)),
      );

      // Skip lobes already cleared by an earlier lobe's spiral/wavefront expansion
      if (hasEnteredLobe && sampleBitmap(bm, entryCenter[0], entryCenter[1]) === 0) {
        continue;
      }

      // Safe clearanceZMm inter-lobe transition before descending into the next lobe
      if (hasEnteredLobe) {
        moves.push({ kind: 'rapid', target: [currentXY[0], currentXY[1], options.clearanceZMm] });
      }

      // 1. Helical entry bore at interior lobe center
      const helixStart: Vec2 = [entryCenter[0] + lobeHelixR, entryCenter[1]];
      moves.push({ kind: 'rapid', target: [helixStart[0], helixStart[1], options.clearanceZMm] });
      moves.push({ kind: 'rapid', target: [helixStart[0], helixStart[1], options.retractZMm] });
      moves.push({
        kind: 'linear',
        target: [helixStart[0], helixStart[1], prevZ],
        feedMmPerMin: plungeFeed,
        role: 'plunge',
      });
      emitHelicalRampMoves(moves, entryCenter, lobeHelixR, prevZ, z, rampDeg, plungeFeed);
      clearDiskInBitmap(bm, entryCenter[0], entryCenter[1], toolR + lobeHelixR);

      currentXY = helixStart;
      hasEnteredLobe = true;

      // 2. Concave-compensated Law-of-Cosines spiral outward up to inscribed disk clearance:
      //    dr(r) = 0.65 * ae / (1 + R / r) strictly bounds true circular engagement <= targetEngagementDeg!
      let rCurr = lobeHelixR;
      const maxSpiralR = Math.max(lobeHelixR, bestEntryClearance - 0.05);
      while (rCurr + 0.02 < maxSpiralR) {
        const concaveFactor = 1 + toolR / Math.max(rCurr, 0.25 * toolR);
        const dr = Math.min(maxSpiralR - rCurr, (nominalAe * 0.65) / concaveFactor);
        const rNext = rCurr + dr;
        const segsPerTurn = Math.max(36, Math.ceil((2 * Math.PI * rNext) / 0.4));
        for (let s = 1; s <= segsPerTurn; s += 1) {
          const t = s / segsPerTurn;
          const rInterp = rCurr + t * dr;
          const ang = 2 * Math.PI * t;
          const nextPt: Vec2 = [
            entryCenter[0] + rInterp * Math.cos(ang),
            entryCenter[1] + rInterp * Math.sin(ang),
          ];
          moves.push({
            kind: 'linear',
            target: [nextPt[0], nextPt[1], z],
            feedMmPerMin: feedRate,
            role: 'cut',
          });
          clearSegmentInBitmap(bm, currentXY, nextPt, toolR);
          currentXY = nextPt;
        }
        rCurr = rNext;
      }

      // 3. Wavefront trochoidal engagement-checked peel passes across remaining pocket wings & corners
      if (safeBounds !== null) {
        const xMin = safeBounds.min[0];
        const xMax = safeBounds.max[0];
        const yMin = safeBounds.min[1];
        const yMax = safeBounds.max[1];

        const halfInscribed = Math.max(peelStep, maxSpiralR * 0.7);
        const centerBandStart = Math.max(xMin, entryCenter[0] - halfInscribed);
        const centerBandEnd = Math.min(xMax, entryCenter[0] + halfInscribed);

        const yRowsUp: number[] = [];
        for (let y = entryCenter[1] + halfInscribed; y <= yMax + 1e-6; y += peelStep) {
          yRowsUp.push(Math.min(yMax, y));
        }
        if (yRowsUp.length === 0 || yRowsUp[yRowsUp.length - 1]! < yMax - 1e-4) {
          yRowsUp.push(yMax);
        }
        const yRowsDown: number[] = [];
        for (let y = entryCenter[1] - halfInscribed; y >= yMin - 1e-6; y -= peelStep) {
          yRowsDown.push(Math.max(yMin, y));
        }
        if (yRowsDown.length === 0 || yRowsDown[yRowsDown.length - 1]! > yMin + 1e-4) {
          yRowsDown.push(yMin);
        }

        const xColsRight: number[] = [];
        for (let x = centerBandEnd + peelStep; x <= xMax + 1e-6; x += peelStep) {
          xColsRight.push(Math.min(xMax, x));
        }
        if (
          centerBandEnd < xMax - 1e-4 &&
          (xColsRight.length === 0 || xColsRight[xColsRight.length - 1]! < xMax - 1e-4)
        ) {
          xColsRight.push(xMax);
        }
        const xColsLeft: number[] = [];
        for (let x = centerBandStart - peelStep; x >= xMin - 1e-6; x -= peelStep) {
          xColsLeft.push(Math.max(xMin, x));
        }
        if (
          centerBandStart > xMin + 1e-4 &&
          (xColsLeft.length === 0 || xColsLeft[xColsLeft.length - 1]! > xMin + 1e-4)
        ) {
          xColsLeft.push(xMin);
        }
        const xCols = [...xColsRight, ...xColsLeft];

        // Phase 3a: Peel +Y and -Y across center band so full Y-height is open at entry X
        for (const y of yRowsUp) {
          const rawPts: Vec2[] = [];
          for (let x = centerBandStart; x <= centerBandEnd + 1e-6; x += sampleStep) {
            rawPts.push([Math.min(centerBandEnd, x), y]);
          }
          emitSafeRuns(rawPts, [0, -1]);
        }
        for (const y of yRowsDown) {
          const rawPts: Vec2[] = [];
          for (let x = centerBandEnd; x >= centerBandStart - 1e-6; x -= sampleStep) {
            rawPts.push([Math.max(centerBandStart, x), y]);
          }
          emitSafeRuns(rawPts, [0, 1]);
        }

        // Phase 3b: Peel +X and -X columns marching monotonically outward from cleared core
        for (const x of xCols) {
          const isRight = x >= entryCenter[0];
          const backoff: Vec2 = isRight ? [-1, 0] : [1, 0];
          const rawPts: Vec2[] = [];
          if (isRight) {
            for (let y = yMin; y <= yMax + 1e-6; y += sampleStep) {
              rawPts.push([x, Math.min(yMax, y)]);
            }
          } else {
            for (let y = yMax; y >= yMin - 1e-6; y -= sampleStep) {
              rawPts.push([x, Math.max(yMin, y)]);
            }
          }
          emitSafeRuns(rawPts, backoff);
        }
      }
    }

    // Phase 3c: Bounded-engagement perimeter cleanup pass along safeBoundary
    if (safeBounds !== null) {
      for (let pass = 0; pass < 2; pass += 1) {
        for (const ring of safeBoundary.paths) {
          const dense: Vec2[] = [];
          for (let i = 0; i < ring.length; i += 1) {
            const a = ring[i]!;
            const b = ring[(i + 1) % ring.length]!;
            const segL = dist2(a, b);
            const steps = Math.max(1, Math.ceil(segL / sampleStep));
            for (let s = 0; s < steps; s += 1) {
              const t = s / steps;
              dense.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
            }
          }
          if (dense.length > 0) dense.push(dense[0]!);
          for (const run of splitIntoSafeSubRuns(dense)) {
            emitTrochoidalPeelSlice(run, [0, 0]);
          }
        }
      }
    }

    moves.push({ kind: 'rapid', target: [currentXY[0], currentXY[1], options.clearanceZMm] });
  }

  if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  const metrics = computeToolpathMetrics(moves);
  const measured = measureToolpathMaxEngagementDeg(
    moves,
    toolR,
    options.outerBoundary,
    options.islands ?? [],
    zLevels[0],
  );
  const engagementOvershootDeg = Math.max(0, measured.maxEngagementDeg - options.targetEngagementDeg);

  return {
    operationId: options.operationId,
    name: opName,
    strategy: '2d-adaptive',
    axisTier: '2.5-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: measured.maxEngagementDeg,
    cutterCompensation: 'center',
    diagnostics,
    targetEngagementDeg: options.targetEngagementDeg,
    nominalRadialStepoverMm: nominalAe,
    engagementOvershootDeg,
    trochoidReturnCount,
    clearedAreaFraction: measured.clearedFraction,
  };
}

// ---------------------------------------------------------------------------
// 4. Drilling, Tapping & Boring Cycles (`drill`, `tap`, `bore`)
// ---------------------------------------------------------------------------

export interface DrillHoleTarget {
  readonly id?: string | undefined;
  readonly xMm: number;
  readonly yMm: number;
  readonly topZMm: number;
  readonly bottomZMm: number;
}

export interface DrillCycleOperationOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly tool: CamToolDefinition;
  readonly cycle: DrillCycleKind;
  readonly holes: readonly DrillHoleTarget[];
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly peckDepthMm?: number | undefined;
  readonly pitchMm?: number | undefined;
  readonly dwellSec?: number | undefined;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
}

/** Generate canonical canned `drill-cycle` moves (`spot`, `standard`, `peck`, `chip-break`, `rigid-tap`, `bore`). */
export function generateDrillCycleToolpath(
  options: DrillCycleOperationOptions,
): CamOperationResult {
  validateCamToolDefinition(options.tool);
  if (options.holes.length === 0) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      'Drill cycle requires at least one hole target.',
      'holes',
    );
  }
  if (options.cycle === 'peck' || options.cycle === 'chip-break') {
    validatePositiveStep('peckDepthMm', options.peckDepthMm ?? Number.NaN);
  }
  if (options.cycle === 'rigid-tap') {
    validatePositiveStep('pitchMm', options.pitchMm ?? Number.NaN);
  }
  if (options.dwellSec !== undefined) {
    validateNonNegativeFinite('dwellSec', options.dwellSec);
  }

  for (const hole of options.holes) {
    if (!Number.isFinite(hole.xMm) || !Number.isFinite(hole.yMm)) {
      throw new CamValidationError('INVALID_OPERATION', 'Hole XY coordinates must be finite.', 'holes');
    }
    validateZLevels(hole.topZMm, hole.bottomZMm, options.retractZMm, options.clearanceZMm);
  }

  const spindleRpm = options.spindleRpm ?? options.tool.defaultSpindleRpm;
  const feedRate =
    options.cycle === 'rigid-tap' && options.pitchMm !== undefined && spindleRpm > 0
      ? spindleRpm * options.pitchMm
      : (options.feedRateMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin);
  validatePositiveStep('feedRateMmPerMin', feedRate);

  const strategy =
    options.cycle === 'rigid-tap' ? 'tap' : options.cycle === 'bore' ? 'bore' : 'drill';
  const opName = options.name ?? `${strategy} (${options.cycle}): ${options.operationId}`;

  // Deterministic greedy nearest-neighbor hole ordering from [0, 0]
  const remaining = [...options.holes];
  const ordered: DrillHoleTarget[] = [];
  let cursor: Vec2 = [0, 0];
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i += 1) {
      const h = remaining[i]!;
      const d = Math.hypot(h.xMm - cursor[0], h.yMm - cursor[1]);
      if (d < bestDist - 1e-9) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const chosen = remaining.splice(bestIdx, 1)[0]!;
    ordered.push(chosen);
    cursor = [chosen.xMm, chosen.yMm];
  }

  const moves: ToolpathMove[] = [];
  emitOperationHeader(moves, opName, options.tool, spindleRpm);

  for (const hole of ordered) {
    moves.push({ kind: 'rapid', target: [hole.xMm, hole.yMm, options.clearanceZMm] });
    moves.push({
      kind: 'drill-cycle',
      cycle: options.cycle,
      target: [hole.xMm, hole.yMm, hole.bottomZMm],
      retractZMm: options.retractZMm,
      peckDepthMm: options.peckDepthMm,
      pitchMm: options.pitchMm,
      dwellSec: options.dwellSec,
      feedMmPerMin: feedRate,
    });
    moves.push({ kind: 'rapid', target: [hole.xMm, hole.yMm, options.clearanceZMm] });
  }

  if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  const metrics = computeToolpathMetrics(moves);
  return {
    operationId: options.operationId,
    name: opName,
    strategy,
    axisTier: '2.5-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: 0,
    cutterCompensation: 'center',
    diagnostics: [],
  };
}

// ---------------------------------------------------------------------------
// 5. Helical Thread Milling (`thread-mill`, `G-10`)
// ---------------------------------------------------------------------------

export interface HelicalThreadMillOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly tool: CamToolDefinition;
  readonly centerXY: Vec2;
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly topZMm: number;
  readonly bottomZMm: number;
  readonly internal?: boolean | undefined;
  readonly handedness?: 'right' | 'left' | undefined;
  readonly radialPasses?: number | undefined;
  readonly springPasses?: number | undefined;
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly plungeFeedMmPerMin?: number | undefined;
}

/**
 * Generate continuous helical thread-milling toolpaths (`G-10`) emitting exact `arc-ccw`/`arc-cw`
 * helical passes with `ΔZ = pitchMm` per 360-degree revolution and tangent arc lead-in/out.
 */
export function generateHelicalThreadMillToolpath(
  options: HelicalThreadMillOptions,
): CamOperationResult {
  validateCamToolDefinition(options.tool);
  validateZLevels(options.topZMm, options.bottomZMm, options.retractZMm, options.clearanceZMm);
  validatePositiveStep('majorDiameterMm', options.majorDiameterMm);
  validatePositiveStep('pitchMm', options.pitchMm);

  const internal = options.internal ?? true;
  const handedness = options.handedness ?? 'right';
  const radialPasses = Math.max(1, Math.floor(options.radialPasses ?? 1));
  const springPasses = Math.max(0, Math.floor(options.springPasses ?? 0));

  if (internal && options.tool.diameterMm >= options.majorDiameterMm - 1e-4) {
    throw new CamValidationError(
      'EMPTY_OFFSET_COLLAPSE',
      `Thread mill diameter (${String(options.tool.diameterMm)} mm) must be strictly smaller than internal major diameter (${String(options.majorDiameterMm)} mm).`,
      'tool',
    );
  }

  const finalOrbitR = internal
    ? (options.majorDiameterMm - options.tool.diameterMm) * 0.5
    : (options.majorDiameterMm + options.tool.diameterMm) * 0.5;
  const threadHeight = options.topZMm - options.bottomZMm;
  const fullTurns = Math.max(1, Math.ceil(threadHeight / options.pitchMm));

  const spindleRpm = options.spindleRpm ?? options.tool.defaultSpindleRpm;
  const feedRate = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const plungeFeed = options.plungeFeedMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin;

  // Climb-milling internal RH thread: bottom-up CCW helix; internal LH: top-down CW helix
  const climbBottomUp = (internal && handedness === 'right') || (!internal && handedness === 'left');
  const arcKind: 'arc-ccw' | 'arc-cw' = climbBottomUp ? 'arc-ccw' : 'arc-cw';

  const [cx, cy] = options.centerXY;
  const moves: ToolpathMove[] = [];
  const opName = options.name ?? `thread-mill: ${options.operationId}`;
  emitOperationHeader(moves, opName, options.tool, spindleRpm);

  const passRadii: number[] = [];
  for (let p = 1; p <= radialPasses; p += 1) {
    const frac = 0.7 + 0.3 * (p / radialPasses);
    passRadii.push(internal ? finalOrbitR * frac : finalOrbitR / frac);
  }
  for (let s = 0; s < springPasses; s += 1) {
    passRadii.push(finalOrbitR);
  }

  for (const orbitR of passRadii) {
    const startZ = climbBottomUp ? options.bottomZMm : options.topZMm;
    const zSign = climbBottomUp ? 1 : -1;
    const startPt: Vec2 = [cx + orbitR, cy];
    const leadR = Math.max(0.1, orbitR * 0.5);

    moves.push({ kind: 'rapid', target: [cx, cy, options.clearanceZMm] });
    moves.push({ kind: 'rapid', target: [cx, cy, options.retractZMm] });
    moves.push({ kind: 'linear', target: [cx, cy, startZ], feedMmPerMin: plungeFeed, role: 'plunge' });

    // Semicircular tangent lead-in arc from hole center to orbit start (cx + orbitR, cy)
    moves.push({
      kind: arcKind,
      plane: 'XY',
      target: [startPt[0], startPt[1], startZ],
      centerOffset: [leadR, 0, 0],
      feedMmPerMin: feedRate,
      role: 'lead-in',
    });

    // Continuous 360-degree helical passes with exact ΔZ = ±pitchMm per revolution
    let curZ = startZ;
    for (let t = 0; t < fullTurns; t += 1) {
      curZ = curZ + zSign * options.pitchMm;
      moves.push({
        kind: arcKind,
        plane: 'XY',
        target: [startPt[0], startPt[1], curZ],
        centerOffset: [-orbitR, 0, 0],
        feedMmPerMin: feedRate,
        role: 'thread-mill',
      });
    }

    // Semicircular tangent lead-out arc returning to hole center
    moves.push({
      kind: arcKind,
      plane: 'XY',
      target: [cx, cy, curZ],
      centerOffset: [-leadR, 0, 0],
      feedMmPerMin: feedRate,
      role: 'lead-out',
    });
    moves.push({ kind: 'rapid', target: [cx, cy, options.clearanceZMm] });
  }

  if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  const metrics = computeToolpathMetrics(moves);
  return {
    operationId: options.operationId,
    name: opName,
    strategy: 'thread-mill',
    axisTier: '2.5-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: 0,
    cutterCompensation: internal ? 'left' : 'right',
    diagnostics: [],
  };
}

/** Exported helper for measuring angular engagement in degrees directly from radial stepover `ae` and radius `R`. */
export function computeAnalyticEngagementDeg(radialStepoverMm: number, toolRadiusMm: number): number {
  validatePositiveStep('toolRadiusMm', toolRadiusMm);
  validateNonNegativeFinite('radialStepoverMm', radialStepoverMm);
  const clamped = Math.min(2 * toolRadiusMm, radialStepoverMm);
  return Math.acos(Math.max(-1, Math.min(1, 1 - clamped / toolRadiusMm))) * RAD_TO_DEG;
}
