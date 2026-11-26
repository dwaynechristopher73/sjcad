import type { Vec3 } from '../port/brep-kernel.js';
import type {
  ExtendedSketchConstraint,
  ExtendedSketchEntity,
  SketchCircleEntity,
  SketchConstraintId,
  SketchData,
  SketchEntityId,
  SketchLineEntity,
  SketchPlaneFrame,
  SketchPointEntity,
  SketchPointId,
  Vec2,
} from './sketch-schema.js';

const DEFAULT_TOL_MM = 1e-4;
const EPS_LEN = 1e-9;

export type SketchProjectTextErrorCode =
  | 'INVALID_PARAMETER'
  | 'DEGENERATE_FRAME'
  | 'EMPTY_TEXT'
  | 'UNSUPPORTED_TEXT';

/** Typed diagnostic error thrown by 3D-edge projection and sketch vector text helpers without mutating input state. */
export class SketchProjectTextError extends Error {
  readonly code: SketchProjectTextErrorCode;

  constructor(code: SketchProjectTextErrorCode, message: string) {
    super(message);
    this.name = 'SketchProjectTextError';
    this.code = code;
  }
}

/**
 * Structural input accepted by `projectEdgesToSketch`.
 * Compatible with kernel `RawEdgeDescriptor`, `EdgeDescriptor`, and explicit endpoint descriptors.
 */
export interface ProjectableEdgeInput {
  readonly edgeIndex?: number | undefined;
  readonly topoTag?: string | undefined;
  readonly curveKind?: string | undefined;
  readonly curveType?: string | undefined;
  readonly startPoint?: Vec3 | undefined;
  readonly endPoint?: Vec3 | undefined;
  readonly midPoint?: Vec3 | undefined;
  readonly tangent?: Vec3 | undefined;
  readonly length?: number | undefined;
  readonly samplePoints?: readonly Vec3[] | undefined;
}

export interface ProjectEdgesToSketchOptions {
  readonly idPrefix?: string | undefined;
  /** Default `false` so projected loops can form extrudable solid profiles. */
  readonly construction?: boolean | undefined;
  /** Minimum projected length (mm) below which an edge is treated as perpendicular/degenerate (default `1e-4`). */
  readonly toleranceMm?: number | undefined;
  /** Endpoint welding tolerance in mm across projected edges (defaults to `toleranceMm`). */
  readonly weldToleranceMm?: number | undefined;
  /** Mark projected points `fixed: true` so solver anchors projected geometry (default `true`). */
  readonly fixPoints?: boolean | undefined;
}

export interface SketchProjectResult<
  TEntity extends ExtendedSketchEntity = ExtendedSketchEntity,
  TConstraint extends ExtendedSketchConstraint = ExtendedSketchConstraint,
> {
  readonly sketch: SketchData<TEntity, TConstraint>;
  readonly createdEntityIds: readonly SketchEntityId[];
  readonly createdConstraintIds: readonly SketchConstraintId[];
  readonly projectedEdgeCount: number;
  readonly skippedEdgeCount: number;
  readonly warnings: readonly string[];
}

export type SketchVectorTextMode = 'stroke' | 'outline';

export interface SketchVectorTextParams {
  readonly text: string;
  readonly origin: Vec2;
  readonly heightMm: number;
  readonly rotationRad?: number | undefined;
  readonly letterSpacingRatio?: number | undefined;
  readonly construction?: boolean | undefined;
  readonly mode?: SketchVectorTextMode | undefined;
  /** Stroke thickness as a fraction of `heightMm` for `'outline'` mode (default `0.14`, range `[0.04, 0.35]`). */
  readonly strokeWidthRatio?: number | undefined;
  readonly idPrefix?: string | undefined;
  readonly fixPoints?: boolean | undefined;
}

export interface SketchVectorTextResult<
  TEntity extends ExtendedSketchEntity = ExtendedSketchEntity,
  TConstraint extends ExtendedSketchConstraint = ExtendedSketchConstraint,
> {
  readonly sketch: SketchData<TEntity, TConstraint>;
  readonly createdEntityIds: readonly SketchEntityId[];
  readonly createdConstraintIds: readonly SketchConstraintId[];
  readonly glyphCount: number;
  readonly advanceWidthMm: number;
  readonly boundingBox2D: { readonly min: Vec2; readonly max: Vec2 };
  readonly warnings: readonly string[];
}

// ---------------------------------------------------------------------------
// Internal geometry & ID helpers
// ---------------------------------------------------------------------------

function normalizeZero(v: number): number {
  return Object.is(v, -0) ? 0 : v;
}

function isFiniteVec3(v: Vec3): boolean {
  return Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
}

function isFiniteVec2(v: Vec2): boolean {
  return Number.isFinite(v[0]) && Number.isFinite(v[1]);
}

function normalizeVec3(v: Vec3, label: string): Vec3 {
  if (!isFiniteVec3(v)) {
    throw new SketchProjectTextError('DEGENERATE_FRAME', `${label} must have finite coordinates`);
  }
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len <= EPS_LEN) {
    throw new SketchProjectTextError('DEGENERATE_FRAME', `${label} must be non-zero`);
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

function validateAndNormalizeFrame(frame: SketchPlaneFrame): SketchPlaneFrame {
  if (!isFiniteVec3(frame.origin)) {
    throw new SketchProjectTextError('DEGENERATE_FRAME', 'Sketch plane origin must be finite');
  }
  const xAxis = normalizeVec3(frame.xAxis, 'Sketch plane xAxis');
  const yAxis = normalizeVec3(frame.yAxis, 'Sketch plane yAxis');
  const normal = normalizeVec3(frame.normal, 'Sketch plane normal');
  return { origin: frame.origin, xAxis, yAxis, normal };
}

function projectPoint3DTo2D(pt: Vec3, frame: SketchPlaneFrame): Vec2 {
  const dx = pt[0] - frame.origin[0];
  const dy = pt[1] - frame.origin[1];
  const dz = pt[2] - frame.origin[2];
  const u = dx * frame.xAxis[0] + dy * frame.xAxis[1] + dz * frame.xAxis[2];
  const v = dx * frame.yAxis[0] + dy * frame.yAxis[1] + dz * frame.yAxis[2];
  return [normalizeZero(u), normalizeZero(v)];
}

class DeterministicEntityIdAllocator {
  readonly #used: Set<SketchEntityId>;
  readonly #counters = new Map<string, number>();

  constructor(existingEntities: readonly ExtendedSketchEntity[]) {
    this.#used = new Set(existingEntities.map((e) => e.id));
  }

  alloc(base: string): SketchEntityId {
    let idx = this.#counters.get(base) ?? 0;
    while (true) {
      const candidate = `${base}-${String(idx)}`;
      idx += 1;
      if (!this.#used.has(candidate)) {
        this.#used.add(candidate);
        this.#counters.set(base, idx);
        return candidate;
      }
    }
  }
}

function extractEdge3DPoints(edge: ProjectableEdgeInput): readonly Vec3[] | null {
  if (edge.samplePoints !== undefined && edge.samplePoints.length >= 2) {
    const valid = edge.samplePoints.filter(isFiniteVec3);
    if (valid.length >= 2) {
      return valid;
    }
  }
  if (edge.startPoint !== undefined && edge.endPoint !== undefined) {
    if (isFiniteVec3(edge.startPoint) && isFiniteVec3(edge.endPoint)) {
      return [edge.startPoint, edge.endPoint];
    }
  }
  if (
    edge.midPoint !== undefined &&
    edge.tangent !== undefined &&
    edge.length !== undefined &&
    isFiniteVec3(edge.midPoint) &&
    isFiniteVec3(edge.tangent) &&
    Number.isFinite(edge.length) &&
    edge.length > EPS_LEN
  ) {
    const tLen = Math.hypot(edge.tangent[0], edge.tangent[1], edge.tangent[2]);
    if (tLen > EPS_LEN) {
      const half = 0.5 * edge.length;
      const ux = edge.tangent[0] / tLen;
      const uy = edge.tangent[1] / tLen;
      const uz = edge.tangent[2] / tLen;
      return [
        [
          edge.midPoint[0] - half * ux,
          edge.midPoint[1] - half * uy,
          edge.midPoint[2] - half * uz,
        ],
        [
          edge.midPoint[0] + half * ux,
          edge.midPoint[1] + half * uy,
          edge.midPoint[2] + half * uz,
        ],
      ];
    }
  }
  return null;
}

function isCollinearMonotonicPolyline(pts: readonly Vec2[], tol: number): boolean {
  if (pts.length <= 2) {
    return true;
  }
  const p0 = pts[0]!;
  const pLast = pts[pts.length - 1]!;
  const dx = pLast[0] - p0[0];
  const dy = pLast[1] - p0[1];
  const chord = Math.hypot(dx, dy);
  if (chord <= tol) {
    return false;
  }
  const ux = dx / chord;
  const uy = dy / chord;
  let prevProj = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]!;
    const rx = p[0] - p0[0];
    const ry = p[1] - p0[1];
    const proj = rx * ux + ry * uy;
    const perp = Math.abs(rx * uy - ry * ux);
    if (perp > tol || proj < prevProj - tol || proj > chord + tol) {
      return false;
    }
    prevProj = proj;
  }
  return true;
}

function tryFitClosedCircle2D(
  pts: readonly Vec2[],
  curveKindLower: string,
  tol: number,
): { readonly center: Vec2; readonly radius: number } | null {
  if (pts.length < 8) {
    return null;
  }
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const isClosed = Math.hypot(last[0] - first[0], last[1] - first[1]) <= Math.max(tol * 5, 1e-3);
  if (!isClosed && !curveKindLower.includes('circle')) {
    return null;
  }
  const uniqueCount = isClosed ? pts.length - 1 : pts.length;
  if (uniqueCount < 6) {
    return null;
  }

  let sx = 0;
  let sy = 0;
  for (let i = 0; i < uniqueCount; i++) {
    sx += pts[i]![0];
    sy += pts[i]![1];
  }
  const cx = sx / uniqueCount;
  const cy = sy / uniqueCount;

  let sumR = 0;
  for (let i = 0; i < uniqueCount; i++) {
    sumR += Math.hypot(pts[i]![0] - cx, pts[i]![1] - cy);
  }
  const radius = sumR / uniqueCount;
  if (!Number.isFinite(radius) || radius <= tol) {
    return null;
  }

  const radialTol = Math.max(tol * 10, radius * 1e-3, 1e-3);
  let totalAngle = 0;
  for (let i = 0; i < uniqueCount; i++) {
    const p = pts[i]!;
    const r = Math.hypot(p[0] - cx, p[1] - cy);
    if (Math.abs(r - radius) > radialTol) {
      return null;
    }
    const next = pts[(i + 1) % uniqueCount]!;
    const a0 = Math.atan2(p[1] - cy, p[0] - cx);
    const a1 = Math.atan2(next[1] - cy, next[0] - cx);
    let dA = a1 - a0;
    while (dA > Math.PI) dA -= 2 * Math.PI;
    while (dA < -Math.PI) dA += 2 * Math.PI;
    totalAngle += dA;
  }

  if (Math.abs(Math.abs(totalAngle) - 2 * Math.PI) > 0.15) {
    return null;
  }
  return { center: [normalizeZero(cx), normalizeZero(cy)], radius };
}

// ---------------------------------------------------------------------------
// 1. 3D-Edge Orthogonal Projection (S-03)
// ---------------------------------------------------------------------------

/**
 * Orthogonally project 3D B-Rep edge descriptors onto a sketch plane frame,
 * emitting welded fixed 2D sketch points and line/circle primitives without mutating the input sketch.
 * Degenerate edges perpendicular to the sketch plane (projected length <= toleranceMm) are skipped with warnings.
 */
export function projectEdgesToSketch<
  TEntity extends ExtendedSketchEntity = ExtendedSketchEntity,
  TConstraint extends ExtendedSketchConstraint = ExtendedSketchConstraint,
>(
  sketch: SketchData<TEntity, TConstraint>,
  frame: SketchPlaneFrame,
  edges: readonly ProjectableEdgeInput[],
  options?: ProjectEdgesToSketchOptions,
): SketchProjectResult<TEntity, TConstraint> {
  const normFrame = validateAndNormalizeFrame(frame);
  const toleranceMm = options?.toleranceMm ?? DEFAULT_TOL_MM;
  if (!Number.isFinite(toleranceMm) || toleranceMm <= 0) {
    throw new SketchProjectTextError(
      'INVALID_PARAMETER',
      `toleranceMm must be a positive finite number, received ${String(toleranceMm)}`,
    );
  }
  const weldToleranceMm = options?.weldToleranceMm ?? toleranceMm;
  if (!Number.isFinite(weldToleranceMm) || weldToleranceMm <= 0) {
    throw new SketchProjectTextError(
      'INVALID_PARAMETER',
      `weldToleranceMm must be a positive finite number, received ${String(weldToleranceMm)}`,
    );
  }
  const prefix = options?.idPrefix?.trim() || 'proj';
  const construction = options?.construction ?? false;
  const fixPoints = options?.fixPoints ?? true;

  const entities: ExtendedSketchEntity[] = sketch.entities.map((e) => ({ ...e }));
  const constraints: ExtendedSketchConstraint[] = sketch.constraints.map((c) => ({ ...c }));
  const idAlloc = new DeterministicEntityIdAllocator(entities);
  const createdEntityIds: SketchEntityId[] = [];
  const warnings: string[] = [];

  // Track newly projected points so shared 3D corners weld cleanly into a single SketchPointEntity.
  const projectedPoints: SketchPointEntity[] = [];
  const existingSegments = new Set<string>();

  const getOrCreatePoint = (pt: Vec2, isConstruction: boolean): SketchPointId => {
    for (const existing of projectedPoints) {
      if (Math.hypot(existing.x - pt[0], existing.y - pt[1]) <= weldToleranceMm) {
        return existing.id;
      }
    }
    const id = idAlloc.alloc(`${prefix}-pt`);
    const entity: SketchPointEntity = {
      id,
      kind: 'point',
      x: normalizeZero(pt[0]),
      y: normalizeZero(pt[1]),
      construction: isConstruction,
      ...(fixPoints ? { fixed: true } : {}),
    };
    entities.push(entity);
    projectedPoints.push(entity);
    createdEntityIds.push(id);
    return id;
  };

  const addUniqueLine = (startId: SketchPointId, endId: SketchPointId): boolean => {
    if (startId === endId) {
      return false;
    }
    const segKey = startId < endId ? `${startId}|${endId}` : `${endId}|${startId}`;
    if (existingSegments.has(segKey)) {
      return false;
    }
    existingSegments.add(segKey);
    const id = idAlloc.alloc(`${prefix}-ln`);
    const line: SketchLineEntity = {
      id,
      kind: 'line',
      startPointId: startId,
      endPointId: endId,
      construction,
    };
    entities.push(line);
    createdEntityIds.push(id);
    return true;
  };

  let projectedEdgeCount = 0;
  let skippedEdgeCount = 0;

  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i]!;
    const label =
      edge.topoTag !== undefined && edge.topoTag.length > 0
        ? edge.topoTag
        : `edge #${String(edge.edgeIndex ?? i)}`;

    const pts3D = extractEdge3DPoints(edge);
    if (pts3D === null) {
      skippedEdgeCount += 1;
      warnings.push(`Skipped ${label}: no valid 3D geometry points available to project.`);
      continue;
    }

    const pts2D = pts3D.map((p) => projectPoint3DTo2D(p, normFrame));
    let totalLen = 0;
    let maxDistFromFirst = 0;
    const p0 = pts2D[0]!;
    for (let k = 1; k < pts2D.length; k++) {
      const prev = pts2D[k - 1]!;
      const curr = pts2D[k]!;
      totalLen += Math.hypot(curr[0] - prev[0], curr[1] - prev[1]);
      const d0 = Math.hypot(curr[0] - p0[0], curr[1] - p0[1]);
      if (d0 > maxDistFromFirst) {
        maxDistFromFirst = d0;
      }
    }

    if (totalLen <= toleranceMm || maxDistFromFirst <= toleranceMm) {
      skippedEdgeCount += 1;
      warnings.push(
        `Skipped ${label}: edge is perpendicular to the sketch plane (projected length ${totalLen.toExponential(2)} mm <= ${String(toleranceMm)} mm).`,
      );
      continue;
    }

    const curveKindLower = (edge.curveKind ?? edge.curveType ?? '').toLowerCase();

    // 1. Exact projected circle check
    const circleFit = tryFitClosedCircle2D(pts2D, curveKindLower, toleranceMm);
    if (circleFit !== null) {
      const centerId = idAlloc.alloc(`${prefix}-c`);
      const centerPt: SketchPointEntity = {
        id: centerId,
        kind: 'point',
        x: circleFit.center[0],
        y: circleFit.center[1],
        construction: true,
        ...(fixPoints ? { fixed: true } : {}),
      };
      const circleId = idAlloc.alloc(`${prefix}-circ`);
      const circleEnt: SketchCircleEntity = {
        id: circleId,
        kind: 'circle',
        centerPointId: centerId,
        radius: circleFit.radius,
        construction,
      };
      entities.push(centerPt, circleEnt);
      createdEntityIds.push(centerId, circleId);
      projectedEdgeCount += 1;
      continue;
    }

    // 2. Straight or collinear-projected edge -> single line segment
    if (isCollinearMonotonicPolyline(pts2D, Math.max(toleranceMm, 1e-4))) {
      const startId = getOrCreatePoint(pts2D[0]!, construction);
      const endId = getOrCreatePoint(pts2D[pts2D.length - 1]!, construction);
      if (addUniqueLine(startId, endId)) {
        projectedEdgeCount += 1;
      } else {
        skippedEdgeCount += 1;
        warnings.push(`Skipped ${label}: projected segment overlaps an already-projected edge.`);
      }
      continue;
    }

    // 3. General curved edge -> clean welded polyline segments
    const filtered: Vec2[] = [pts2D[0]!];
    for (let k = 1; k < pts2D.length; k++) {
      const prev = filtered[filtered.length - 1]!;
      const curr = pts2D[k]!;
      if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) > toleranceMm) {
        filtered.push(curr);
      }
    }
    if (filtered.length < 2) {
      skippedEdgeCount += 1;
      warnings.push(`Skipped ${label}: projected curve collapsed below tolerance.`);
      continue;
    }

    let emittedForEdge = 0;
    let prevPtId = getOrCreatePoint(filtered[0]!, construction);
    for (let k = 1; k < filtered.length; k++) {
      const nextPtId = getOrCreatePoint(filtered[k]!, construction);
      if (addUniqueLine(prevPtId, nextPtId)) {
        emittedForEdge += 1;
      }
      prevPtId = nextPtId;
    }
    if (emittedForEdge > 0) {
      projectedEdgeCount += 1;
    } else {
      skippedEdgeCount += 1;
      warnings.push(`Skipped ${label}: all projected curve segments were duplicates.`);
    }
  }

  return {
    sketch: {
      plane: sketch.plane,
      entities: entities as unknown as readonly TEntity[],
      constraints: constraints as unknown as readonly TConstraint[],
    },
    createdEntityIds,
    createdConstraintIds: [],
    projectedEdgeCount,
    skippedEdgeCount,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// 2. Pure-TS Compact Vector Stroke / Outline Text (S-03)
// ---------------------------------------------------------------------------

interface CompactGlyphDef {
  /** Normalized glyph advance width (relative to cap height = 1.0, i.e. 10 units). */
  readonly w: number;
  /** Pipe-separated polylines of space-separated `x,y` pairs in `[0..w*10] x [0..10]`. */
  readonly s: string;
}

// Normalized on a 10-unit cap-height box (y=0 baseline, y=10 cap top; lowercase x-height=6.5).
const GLYPH_TABLE: Readonly<Record<string, CompactGlyphDef>> = {
  ' ': { w: 0.45, s: '' },
  A: { w: 0.65, s: '0,0 3.25,10 6.5,0|1.2,3.5 5.3,3.5' },
  B: { w: 0.62, s: '0,0 0,10 4.2,10 5.8,8.7 5.8,6.3 4.2,5.2 0,5.2|4.2,5.2 6.2,3.9 6.2,1.3 4.4,0 0,0' },
  C: { w: 0.62, s: '6.2,8.2 4.6,10 1.8,10 0,8.2 0,1.8 1.8,0 4.6,0 6.2,1.8' },
  D: { w: 0.64, s: '0,0 0,10 3.8,10 6.4,7.6 6.4,2.4 3.8,0 0,0' },
  E: { w: 0.56, s: '5.6,10 0,10 0,0 5.6,0|0,5.2 4.6,5.2' },
  F: { w: 0.54, s: '5.4,10 0,10 0,0|0,5.2 4.4,5.2' },
  G: { w: 0.64, s: '6.4,8.2 4.7,10 1.8,10 0,8.2 0,1.8 1.8,0 4.8,0 6.4,1.8 6.4,4.8 3.4,4.8' },
  H: { w: 0.62, s: '0,0 0,10|6.2,0 6.2,10|0,5.2 6.2,5.2' },
  I: { w: 0.36, s: '0,10 3.6,10|1.8,10 1.8,0|0,0 3.6,0' },
  J: { w: 0.54, s: '5.4,10 5.4,2.2 3.8,0 1.6,0 0,1.8' },
  K: { w: 0.62, s: '0,0 0,10|6.2,10 0,4.5|2.2,6.5 6.2,0' },
  L: { w: 0.54, s: '0,10 0,0 5.4,0' },
  M: { w: 0.74, s: '0,0 0,10 3.7,3.5 7.4,10 7.4,0' },
  N: { w: 0.64, s: '0,0 0,10 6.4,0 6.4,10' },
  O: { w: 0.66, s: '1.8,0 4.8,0 6.6,2 6.6,8 4.8,10 1.8,10 0,8 0,2 1.8,0' },
  P: { w: 0.6, s: '0,0 0,10 4.2,10 6,8.5 6,6 4.2,4.5 0,4.5' },
  Q: { w: 0.66, s: '1.8,0 4.8,0 6.6,2 6.6,8 4.8,10 1.8,10 0,8 0,2 1.8,0|3.8,2.6 6.6,-0.4' },
  R: { w: 0.62, s: '0,0 0,10 4.2,10 6,8.5 6,6.2 4.2,4.8 0,4.8|3.4,4.8 6.2,0' },
  S: { w: 0.6, s: '6,8.4 4.4,10 1.6,10 0,8.5 0,6.4 1.6,5.3 4.4,4.7 6,3.5 6,1.5 4.4,0 1.6,0 0,1.6' },
  T: { w: 0.62, s: '0,10 6.2,10|3.1,10 3.1,0' },
  U: { w: 0.64, s: '0,10 0,2 1.8,0 4.6,0 6.4,2 6.4,10' },
  V: { w: 0.64, s: '0,10 3.2,0 6.4,10' },
  W: { w: 0.82, s: '0,10 1.8,0 4.1,6.5 6.4,0 8.2,10' },
  X: { w: 0.62, s: '0,10 6.2,0|0,0 6.2,10' },
  Y: { w: 0.62, s: '0,10 3.1,4.8 6.2,10|3.1,4.8 3.1,0' },
  Z: { w: 0.6, s: '0,10 6,10 0,0 6,0' },

  a: { w: 0.56, s: '0.6,5.6 2,6.5 4.2,6.5 5.6,5.3 5.6,0|5.6,3.4 1.6,3.4 0,2.4 0,1 1.4,0 4.2,0 5.6,1.2' },
  b: { w: 0.56, s: '0,10 0,0|0,5.2 1.6,6.5 4,6.5 5.6,5 5.6,1.5 4,0 1.6,0 0,1.2' },
  c: { w: 0.52, s: '5.2,5.3 3.8,6.5 1.5,6.5 0,5 0,1.5 1.5,0 3.8,0 5.2,1.2' },
  d: { w: 0.56, s: '5.6,10 5.6,0|5.6,5.2 4,6.5 1.6,6.5 0,5 0,1.5 1.6,0 4,0 5.6,1.2' },
  e: { w: 0.56, s: '0,3.4 5.6,3.4 5.6,5 4.1,6.5 1.5,6.5 0,5 0,1.5 1.5,0 4.2,0 5.4,1' },
  f: { w: 0.44, s: '4.4,9.6 3,10 1.8,9 1.8,0|0,6.5 4.2,6.5' },
  g: { w: 0.56, s: '5.6,6.5 5.6,-1.6 4,-2.8 1.4,-2.8 0.2,-1.8|5.6,5.2 4,6.5 1.6,6.5 0,5 0,1.5 1.6,0 4,0 5.6,1.2' },
  h: { w: 0.56, s: '0,10 0,0|0,4.8 1.6,6.5 4.2,6.5 5.6,5 5.6,0' },
  i: { w: 0.24, s: '1.2,0 1.2,6.5|1.2,8.4 1.2,9.5' },
  j: { w: 0.34, s: '2.8,6.5 2.8,-1.6 1.6,-2.8 0,-2.4|2.8,8.4 2.8,9.5' },
  k: { w: 0.54, s: '0,10 0,0|5.2,6.5 0,2.8|1.8,4 5.4,0' },
  l: { w: 0.24, s: '1.2,10 1.2,0' },
  m: { w: 0.76, s: '0,0 0,6.5|0,5.2 1.2,6.5 2.8,6.5 3.8,5.2 3.8,0|3.8,5.2 5,6.5 6.6,6.5 7.6,5.2 7.6,0' },
  n: { w: 0.56, s: '0,0 0,6.5|0,5 1.6,6.5 4.2,6.5 5.6,5 5.6,0' },
  o: { w: 0.56, s: '1.5,0 4.1,0 5.6,1.5 5.6,5 4.1,6.5 1.5,6.5 0,5 0,1.5 1.5,0' },
  p: { w: 0.56, s: '0,-2.8 0,6.5|0,5.2 1.6,6.5 4,6.5 5.6,5 5.6,1.5 4,0 1.6,0 0,1.2' },
  q: { w: 0.56, s: '5.6,-2.8 5.6,6.5|5.6,5.2 4,6.5 1.6,6.5 0,5 0,1.5 1.6,0 4,0 5.6,1.2' },
  r: { w: 0.42, s: '0,0 0,6.5|0,4.8 1.6,6.5 4.2,6.5' },
  s: { w: 0.52, s: '5.2,5.4 3.8,6.5 1.4,6.5 0,5.4 0,4.2 1.4,3.4 3.8,2.9 5.2,2.1 5.2,1 3.8,0 1.4,0 0,1.1' },
  t: { w: 0.42, s: '1.8,9.2 1.8,1.2 3,0 4.2,0|0,6.5 3.8,6.5' },
  u: { w: 0.56, s: '0,6.5 0,1.5 1.4,0 4,0 5.6,1.5|5.6,6.5 5.6,0' },
  v: { w: 0.54, s: '0,6.5 2.7,0 5.4,6.5' },
  w: { w: 0.74, s: '0,6.5 1.6,0 3.7,4.8 5.8,0 7.4,6.5' },
  x: { w: 0.52, s: '0,6.5 5.2,0|0,0 5.2,6.5' },
  y: { w: 0.54, s: '0,6.5 2.7,0|5.4,6.5 1.4,-2.8 0,-2.8' },
  z: { w: 0.52, s: '0,6.5 5.2,6.5 0,0 5.2,0' },

  '0': { w: 0.62, s: '1.6,0 4.6,0 6.2,1.8 6.2,8.2 4.6,10 1.6,10 0,8.2 0,1.8 1.6,0|1.2,2 5,8' },
  '1': { w: 0.46, s: '0.8,8.2 2.6,10 2.6,0|0.4,0 4.6,0' },
  '2': { w: 0.6, s: '0,8.2 1.6,10 4.4,10 6,8.4 6,6.4 0,0 6,0' },
  '3': { w: 0.6, s: '0,8.4 1.6,10 4.4,10 6,8.5 6,6.5 4.4,5.2 2.2,5.2|4.4,5.2 6,3.8 6,1.5 4.4,0 1.6,0 0,1.6' },
  '4': { w: 0.62, s: '4.6,0 4.6,10 0,3.2 6.2,3.2' },
  '5': { w: 0.6, s: '5.8,10 0.4,10 0.2,5.5 4.2,5.5 6,4 6,1.5 4.4,0 1.6,0 0,1.5' },
  '6': { w: 0.6, s: '5.4,8.8 4,10 1.8,10 0,8 0,1.8 1.8,0 4.4,0 6,1.8 6,4 4.4,5.6 1.6,5.6 0,4' },
  '7': { w: 0.6, s: '0,10 6,10 1.8,0' },
  '8': { w: 0.6, s: '1.6,5.2 0,6.6 0,8.5 1.6,10 4.4,10 6,8.5 6,6.6 4.4,5.2 1.6,5.2|1.6,5.2 0,3.8 0,1.5 1.6,0 4.4,0 6,1.5 6,3.8 4.4,5.2' },
  '9': { w: 0.6, s: '0.6,1.2 2,0 4.2,0 6,2 6,8.2 4.2,10 1.6,10 0,8.2 0,6 1.6,4.5 4.4,4.5 6,6' },

  '-': { w: 0.48, s: '0.4,5 4.4,5' },
  _: { w: 0.56, s: '0,0 5.6,0' },
  '.': { w: 0.22, s: '0.8,0.6 1.4,0.6 1.4,1.2 0.8,1.2 0.8,0.6' },
  ',': { w: 0.24, s: '1.4,1.4 1.4,0.2 0.4,-1.4' },
  '/': { w: 0.5, s: '0,0 5,10' },
  '+': { w: 0.56, s: '0.4,5 5.2,5|2.8,2.4 2.8,7.6' },
  ':': { w: 0.22, s: '0.8,1 1.4,1 1.4,1.6 0.8,1.6 0.8,1|0.8,5.8 1.4,5.8 1.4,6.4 0.8,6.4 0.8,5.8' },
  '(': { w: 0.36, s: '3.4,10 1.4,7.8 0.8,5 1.4,2.2 3.4,0' },
  ')': { w: 0.36, s: '0.2,10 2.2,7.8 2.8,5 2.2,2.2 0.2,0' },
  '=': { w: 0.56, s: '0.4,6.4 5.2,6.4|0.4,3.6 5.2,3.6' },
  '!': { w: 0.24, s: '1.2,10 1.2,3.2|1.2,1.2 1.2,0' },
  '?': { w: 0.56, s: '0.4,8.2 1.8,10 4.2,10 5.6,8.4 5.6,6.8 2.8,5 2.8,3.2|2.8,1.2 2.8,0' },
};

function parseGlyphStrokes(spec: string): readonly (readonly Vec2[])[] {
  if (spec.length === 0) {
    return [];
  }
  const strokes: Vec2[][] = [];
  for (const part of spec.split('|')) {
    const pts: Vec2[] = [];
    for (const pair of part.trim().split(/\s+/)) {
      if (pair.length === 0) continue;
      const comma = pair.indexOf(',');
      if (comma < 0) continue;
      const x = Number(pair.slice(0, comma)) * 0.1;
      const y = Number(pair.slice(comma + 1)) * 0.1;
      pts.push([x, y]);
    }
    if (pts.length >= 2) {
      strokes.push(pts);
    }
  }
  return strokes;
}

function buildSegmentOutlineRect(p0: Vec2, p1: Vec2, hw: number): readonly Vec2[] | null {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const len = Math.hypot(dx, dy);
  if (len <= EPS_LEN) {
    return null;
  }
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const sx = p0[0] - hw * ux;
  const sy = p0[1] - hw * uy;
  const ex = p1[0] + hw * ux;
  const ey = p1[1] + hw * uy;
  // Strictly CCW closed rectangle around the segment
  return [
    [sx - hw * nx, sy - hw * ny],
    [ex - hw * nx, ey - hw * ny],
    [ex + hw * nx, ey + hw * ny],
    [sx + hw * nx, sy + hw * ny],
  ];
}

function segmentsProperlyIntersect(a0: Vec2, a1: Vec2, b0: Vec2, b1: Vec2): boolean {
  const cross = (p: Vec2, q: Vec2, r: Vec2): number =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = cross(a0, a1, b0);
  const d2 = cross(a0, a1, b1);
  const d3 = cross(b0, b1, a0);
  const d4 = cross(b0, b1, a1);
  if (((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9))) {
    return true;
  }
  return false;
}

function isSimplePolygon(poly: readonly Vec2[]): boolean {
  const n = poly.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    const a0 = poly[i]!;
    const a1 = poly[(i + 1) % n]!;
    if (Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) <= 1e-6) {
      return false;
    }
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsProperlyIntersect(a0, a1, poly[j]!, poly[(j + 1) % n]!)) {
        return false;
      }
    }
  }
  return true;
}

function tryBuildContinuousRibbon(pts: readonly Vec2[], hw: number): readonly Vec2[] | null {
  const m = pts.length;
  if (m < 2) return null;
  const segDirs: Vec2[] = [];
  const segNormals: Vec2[] = [];
  for (let i = 0; i < m - 1; i++) {
    const dx = pts[i + 1]![0] - pts[i]![0];
    const dy = pts[i + 1]![1] - pts[i]![1];
    const len = Math.hypot(dx, dy);
    if (len <= EPS_LEN) return null;
    const ux = dx / len;
    const uy = dy / len;
    segDirs.push([ux, uy]);
    segNormals.push([-uy, ux]); // left normal
  }

  const leftSide: Vec2[] = [];
  const rightSide: Vec2[] = [];

  // Start cap (extend slightly by 0.5*hw for crisp terminal weight)
  const d0 = segDirs[0]!;
  const n0 = segNormals[0]!;
  const pStart: Vec2 = [pts[0]![0] - 0.5 * hw * d0[0], pts[0]![1] - 0.5 * hw * d0[1]];
  leftSide.push([pStart[0] + hw * n0[0], pStart[1] + hw * n0[1]]);
  rightSide.push([pStart[0] - hw * n0[0], pStart[1] - hw * n0[1]]);

  for (let i = 1; i < m - 1; i++) {
    const p = pts[i]!;
    const nPrev = segNormals[i - 1]!;
    const nNext = segNormals[i]!;
    const bx = nPrev[0] + nNext[0];
    const by = nPrev[1] + nNext[1];
    const bLen = Math.hypot(bx, by);
    if (bLen <= 1e-4) {
      return null;
    }
    const ux = bx / bLen;
    const uy = by / bLen;
    const cosHalf = ux * nPrev[0] + uy * nPrev[1];
    if (cosHalf < 0.35) {
      return null;
    }
    const miter = Math.min(2.0 * hw, hw / cosHalf);
    leftSide.push([p[0] + miter * ux, p[1] + miter * uy]);
    rightSide.push([p[0] - miter * ux, p[1] - miter * uy]);
  }

  // End cap
  const dLast = segDirs[m - 2]!;
  const nLast = segNormals[m - 2]!;
  const pEnd: Vec2 = [
    pts[m - 1]![0] + 0.5 * hw * dLast[0],
    pts[m - 1]![1] + 0.5 * hw * dLast[1],
  ];
  leftSide.push([pEnd[0] + hw * nLast[0], pEnd[1] + hw * nLast[1]]);
  rightSide.push([pEnd[0] - hw * nLast[0], pEnd[1] - hw * nLast[1]]);

  // CCW loop: rightSide forward, then leftSide reversed
  const poly: Vec2[] = [...rightSide, ...leftSide.reverse()];
  return isSimplePolygon(poly) ? poly : null;
}

/**
 * Build clean, non-self-intersecting closed CCW contour loop(s) for a polyline stroke in `'outline'` mode.
 * Each open polyline produces a single continuous miter-clamped ribbon loop (falling back to per-segment
 * rectangular bars only on acute self-intersecting hairpins); closed loops with sufficient interior area
 * produce an outer CCW loop + inner CW hole loop.
 */
function buildPolylineOutlineLoops(
  stroke: readonly Vec2[],
  hw: number,
): readonly (readonly Vec2[])[] {
  if (stroke.length < 2) {
    return [];
  }

  // Deduplicate consecutive coincident points
  const pts: Vec2[] = [stroke[0]!];
  for (let i = 1; i < stroke.length; i++) {
    const prev = pts[pts.length - 1]!;
    const curr = stroke[i]!;
    if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) > 1e-6) {
      pts.push(curr);
    }
  }
  if (pts.length < 2) {
    return [];
  }

  const isClosed =
    pts.length >= 4 &&
    Math.hypot(pts[0]![0] - pts[pts.length - 1]![0], pts[0]![1] - pts[pts.length - 1]![1]) <= 1e-5;

  if (isClosed) {
    const ring = pts.slice(0, -1);
    const n = ring.length;
    // Compute signed area to determine CCW orientation
    let area2 = 0;
    for (let i = 0; i < n; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % n]!;
      area2 += a[0] * b[1] - b[0] * a[1];
    }
    const ccwRing = area2 >= 0 ? ring : [...ring].reverse();
    const outer: Vec2[] = [];
    const inner: Vec2[] = [];
    let validInner = true;

    for (let i = 0; i < n; i++) {
      const prev = ccwRing[(i - 1 + n) % n]!;
      const curr = ccwRing[i]!;
      const next = ccwRing[(i + 1) % n]!;
      const d1x = curr[0] - prev[0];
      const d1y = curr[1] - prev[1];
      const l1 = Math.hypot(d1x, d1y);
      const d2x = next[0] - curr[0];
      const d2y = next[1] - curr[1];
      const l2 = Math.hypot(d2x, d2y);
      if (l1 <= EPS_LEN || l2 <= EPS_LEN) {
        validInner = false;
        break;
      }
      // Outward right-hand normals for CCW polygon
      const n1x = d1y / l1;
      const n1y = -d1x / l1;
      const n2x = d2y / l2;
      const n2y = -d2x / l2;
      const bx = n1x + n2x;
      const by = n1y + n2y;
      const bLen = Math.hypot(bx, by);
      const scale =
        bLen > 1e-6 ? Math.min(2.0, hw / Math.max(0.5, (bx * n1x + by * n1y) / bLen)) : hw;
      const ox = bLen > 1e-6 ? (bx / bLen) * scale : n1x * hw;
      const oy = bLen > 1e-6 ? (by / bLen) * scale : n1y * hw;
      outer.push([curr[0] + ox, curr[1] + oy]);
      inner.push([curr[0] - ox, curr[1] - oy]);
    }

    // Verify inner loop keeps positive signed area and does not invert
    if (validInner && inner.length === n) {
      let innerArea2 = 0;
      for (let i = 0; i < n; i++) {
        const a = inner[i]!;
        const b = inner[(i + 1) % n]!;
        innerArea2 += a[0] * b[1] - b[0] * a[1];
      }
      if (innerArea2 > hw * hw * 2) {
        return [outer, inner.reverse()];
      }
      return [outer];
    }
  }

  // Prefer single continuous non-self-intersecting ribbon for open polylines
  const continuous = tryBuildContinuousRibbon(pts, hw);
  if (continuous !== null) {
    return [continuous];
  }

  // Fallback for acute bends: per-segment closed rectangular bars
  const loops: (readonly Vec2[])[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const rect = buildSegmentOutlineRect(pts[i]!, pts[i + 1]!, hw);
    if (rect !== null) {
      loops.push(rect);
    }
  }
  return loops;
}

/**
 * Generate pure-TS vector stroke or closed-outline sketch geometry for printable ASCII text.
 * Never mutates the input sketch. Throws `SketchProjectTextError` on invalid parameters, empty text,
 * or unsupported-only strings.
 */
export function createSketchVectorText<
  TEntity extends ExtendedSketchEntity = ExtendedSketchEntity,
  TConstraint extends ExtendedSketchConstraint = ExtendedSketchConstraint,
>(
  sketch: SketchData<TEntity, TConstraint>,
  params: SketchVectorTextParams,
): SketchVectorTextResult<TEntity, TConstraint> {
  if (!isFiniteVec2(params.origin)) {
    throw new SketchProjectTextError(
      'INVALID_PARAMETER',
      `Text origin must be finite, received [${String(params.origin[0])}, ${String(params.origin[1])}]`,
    );
  }
  if (!Number.isFinite(params.heightMm) || params.heightMm <= 0) {
    throw new SketchProjectTextError(
      'INVALID_PARAMETER',
      `Text heightMm must be a positive finite number, received ${String(params.heightMm)}`,
    );
  }
  const rotationRad = params.rotationRad ?? 0;
  if (!Number.isFinite(rotationRad)) {
    throw new SketchProjectTextError(
      'INVALID_PARAMETER',
      `Text rotationRad must be finite, received ${String(rotationRad)}`,
    );
  }
  const letterSpacingRatio = params.letterSpacingRatio ?? 0.22;
  if (!Number.isFinite(letterSpacingRatio) || letterSpacingRatio < 0) {
    throw new SketchProjectTextError(
      'INVALID_PARAMETER',
      `Text letterSpacingRatio must be a non-negative finite number, received ${String(letterSpacingRatio)}`,
    );
  }
  const mode: SketchVectorTextMode = params.mode ?? 'stroke';
  if (mode !== 'stroke' && mode !== 'outline') {
    throw new SketchProjectTextError(
      'INVALID_PARAMETER',
      `Unsupported sketch text mode "${String(mode)}"`,
    );
  }
  const strokeWidthRatio = params.strokeWidthRatio ?? 0.14;
  if (!Number.isFinite(strokeWidthRatio) || strokeWidthRatio < 0.04 || strokeWidthRatio > 0.35) {
    throw new SketchProjectTextError(
      'INVALID_PARAMETER',
      `strokeWidthRatio must be in [0.04, 0.35], received ${String(strokeWidthRatio)}`,
    );
  }

  if (params.text.trim().length === 0) {
    throw new SketchProjectTextError('EMPTY_TEXT', 'Sketch text must not be empty or whitespace-only.');
  }

  const prefix = params.idPrefix?.trim() || 'text';
  const construction = params.construction ?? false;
  const fixPoints = params.fixPoints ?? false;
  const cosR = Math.cos(rotationRad);
  const sinR = Math.sin(rotationRad);
  const [ox, oy] = params.origin;
  const h = params.heightMm;

  const transformLocal = (lx: number, ly: number): Vec2 => {
    const sx = lx * h;
    const sy = ly * h;
    return [
      normalizeZero(ox + sx * cosR - sy * sinR),
      normalizeZero(oy + sx * sinR + sy * cosR),
    ];
  };

  const entities: ExtendedSketchEntity[] = sketch.entities.map((e) => ({ ...e }));
  const constraints: ExtendedSketchConstraint[] = sketch.constraints.map((c) => ({ ...c }));
  const idAlloc = new DeterministicEntityIdAllocator(entities);
  const createdEntityIds: SketchEntityId[] = [];
  const warnings: string[] = [];

  let cursorX = 0;
  let glyphCount = 0;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  const includeBounds = (pt: Vec2): void => {
    if (pt[0] < minX) minX = pt[0];
    if (pt[0] > maxX) maxX = pt[0];
    if (pt[1] < minY) minY = pt[1];
    if (pt[1] > maxY) maxY = pt[1];
  };

  const emitPoint = (pt: Vec2): SketchPointId => {
    includeBounds(pt);
    const id = idAlloc.alloc(`${prefix}-pt`);
    entities.push({
      id,
      kind: 'point',
      x: pt[0],
      y: pt[1],
      construction,
      ...(fixPoints ? { fixed: true } : {}),
    });
    createdEntityIds.push(id);
    return id;
  };

  const emitLine = (startPointId: SketchPointId, endPointId: SketchPointId): void => {
    const id = idAlloc.alloc(`${prefix}-ln`);
    entities.push({
      id,
      kind: 'line',
      startPointId,
      endPointId,
      construction,
    });
    createdEntityIds.push(id);
  };

  const hwLocal = 0.5 * strokeWidthRatio;
  const chars = Array.from(params.text);

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    const def = GLYPH_TABLE[ch];
    if (def === undefined) {
      warnings.push(`Skipped unsupported character "${ch}" in sketch text.`);
      continue;
    }

    if (ch !== ' ') {
      const strokes = parseGlyphStrokes(def.s);
      if (strokes.length > 0) {
        glyphCount += 1;
        if (mode === 'stroke') {
          for (const stroke of strokes) {
            const firstPt = transformLocal(cursorX + stroke[0]![0], stroke[0]![1]);
            const firstId = emitPoint(firstPt);
            let prevId = firstId;
            const lastIdx = stroke.length - 1;
            const closedStroke =
              stroke.length >= 3 &&
              Math.hypot(
                stroke[0]![0] - stroke[lastIdx]![0],
                stroke[0]![1] - stroke[lastIdx]![1],
              ) <= 1e-5;
            const limit = closedStroke ? lastIdx : stroke.length;
            for (let k = 1; k < limit; k++) {
              const p = transformLocal(cursorX + stroke[k]![0], stroke[k]![1]);
              const nextId = emitPoint(p);
              emitLine(prevId, nextId);
              prevId = nextId;
            }
            if (closedStroke) {
              emitLine(prevId, firstId);
            }
          }
        } else {
          for (const stroke of strokes) {
            const loops = buildPolylineOutlineLoops(stroke, hwLocal);
            for (const loop of loops) {
              if (loop.length < 3) continue;
              const loopPtIds: SketchPointId[] = [];
              for (const v of loop) {
                loopPtIds.push(emitPoint(transformLocal(cursorX + v[0], v[1])));
              }
              for (let k = 0; k < loopPtIds.length; k++) {
                emitLine(loopPtIds[k]!, loopPtIds[(k + 1) % loopPtIds.length]!);
              }
            }
          }
        }
      }
    }

    cursorX += def.w + (i < chars.length - 1 ? letterSpacingRatio : 0);
  }

  if (glyphCount === 0) {
    throw new SketchProjectTextError(
      'UNSUPPORTED_TEXT',
      `No supported printable ASCII glyphs found in "${params.text}".`,
    );
  }

  return {
    sketch: {
      plane: sketch.plane,
      entities: entities as unknown as readonly TEntity[],
      constraints: constraints as unknown as readonly TConstraint[],
    },
    createdEntityIds,
    createdConstraintIds: [],
    glyphCount,
    advanceWidthMm: normalizeZero(cursorX * h),
    boundingBox2D: {
      min: [normalizeZero(minX), normalizeZero(minY)],
      max: [normalizeZero(maxX), normalizeZero(maxY)],
    },
    warnings,
  };
}
