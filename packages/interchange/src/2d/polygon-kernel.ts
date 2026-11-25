import type { Vec2 } from '@sjcad/kernel';

/** Canonical integer scale locked by ADR 008 §2 and ADR 010 §6 (1e6 = 1 nm resolution). */
export const CLIPPER_SCALE = 1_000_000;

/**
 * Maximum absolute centroid-shifted scaled coordinate permitted before overflow guard triggers
 * (ADR 010 §6: 1e14 << Number.MAX_SAFE_INTEGER = 9.007e15, keeping ±100 km exact at 1 nm).
 */
export const MAX_ABS_SCALED_COORD = 1e14;

/** Single 2D polygon ring in canonical millimeters (+X right, +Y up). */
export type Polygon2D = readonly Vec2[];

/** Collection of 2D polygon rings (outer boundaries CCW / positive area, holes CW / negative area). */
export type MultiPolygon2D = readonly Polygon2D[];

/** 2D axis-aligned bounding box in canonical millimeters. */
export interface Bounds2D {
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Corner join mode for 2D polygon offsetting. */
export type PolygonJoinType = 'round' | 'miter' | 'bevel' | 'square';

/** End-cap mode for closed vs open path offsetting. */
export type PolygonEndType = 'polygon' | 'joined' | 'butt' | 'square' | 'round';

/** Fill rule for 2D boolean clipping. */
export type PolygonFillRule = 'even-odd' | 'non-zero' | 'positive' | 'negative';

/** 2D polygon boolean operation kind. */
export type PolygonBooleanOp = 'union' | 'intersection' | 'difference' | 'xor';

/** Options for Polygon2DKernel.offset(). */
export interface PolygonOffsetOptions {
  readonly joinType?: PolygonJoinType | undefined;
  readonly endType?: PolygonEndType | undefined;
  /** Miter limit multiple when joinType === 'miter' (default: 2.0). */
  readonly miterLimit?: number | undefined;
  /** Maximum arc chord tolerance in mm when joinType === 'round' (default: 0.001 mm). */
  readonly arcToleranceMm?: number | undefined;
}

/** Structured diagnostic emitted by 2D polygon offsetting (e.g. collapsed narrow features). */
export interface PolygonOffsetDiagnostic {
  readonly severity: 'warning' | 'error';
  readonly code: 'KERF_FEATURE_COLLAPSED';
  readonly message: string;
  readonly inputPathIndex?: number | undefined;
}

/** Result of Polygon2DKernel.offset(). */
export interface PolygonOffsetResult {
  readonly paths: MultiPolygon2D;
  readonly diagnostics: readonly PolygonOffsetDiagnostic[];
  readonly collapsedInputCount: number;
}

/** Point-in-polygon classification. */
export type PointInPolygonClassification = 'inside' | 'on' | 'outside';

/**
 * Headless 2D polygon offsetting, boolean, clipping, and Minkowski port (ADR 008 §2, ADR 010 §6).
 * All coordinates are in canonical IEEE-754 millimeters (+X right, +Y up).
 */
export interface Polygon2DKernel {
  readonly backendName: string;
  readonly scale: number;

  /** Offset one or more polygon rings by signed deltaMm (+ outward for CCW, - inward for CCW). */
  offset(
    paths: MultiPolygon2D,
    deltaMm: number,
    options?: PolygonOffsetOptions,
  ): PolygonOffsetResult;

  /** Execute a 2D polygon boolean operation (union, intersection, difference, xor). */
  booleanOp(
    op: PolygonBooleanOp,
    subject: MultiPolygon2D,
    clip?: MultiPolygon2D,
    fillRule?: PolygonFillRule,
  ): MultiPolygon2D;

  /** Compute Minkowski difference (pattern, path) for NFP / collision geometry. */
  minkowskiDiff(pattern: Polygon2D, path: Polygon2D, isClosed?: boolean): MultiPolygon2D;

  /** Compute Minkowski sum (pattern, path). */
  minkowskiSum(pattern: Polygon2D, path: Polygon2D, isClosed?: boolean): MultiPolygon2D;

  /** Clip closed polygons cleanly against an axis-aligned rectangle. */
  rectClip(rect: Bounds2D, paths: MultiPolygon2D): MultiPolygon2D;

  /** Classify a 2D point relative to a closed polygon ring. */
  pointInPolygon(point: Vec2, polygon: Polygon2D): PointInPolygonClassification;
}

/**
 * Compute exact signed shoelace area of a 2D polygon in canonical +Y-up CAD coordinates.
 * Positive area => CCW (outer boundary); negative area => CW (hole).
 */
export function signedPolygonArea(ring: Polygon2D): number {
  const n = ring.length;
  if (n < 3) {
    return 0;
  }
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    const p0 = ring[i]!;
    const p1 = ring[(i + 1) % n]!;
    sum += p0[0] * p1[1] - p1[0] * p0[1];
  }
  return 0.5 * sum;
}

/** Normalize a polygon ring to CCW (wantCcw = true) or CW (wantCcw = false) winding. */
export function ensurePolygonWinding(ring: Polygon2D, wantCcw: boolean): Polygon2D {
  const area = signedPolygonArea(ring);
  if (area === 0) {
    return [...ring];
  }
  const isCcw = area > 0;
  if (isCcw === wantCcw) {
    return [...ring];
  }
  return [...ring].reverse();
}

/** Compute exact axis-aligned 2D bounding box across one or more polygon rings. */
export function computePolygonsBounds(paths: MultiPolygon2D): Bounds2D | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let found = false;

  for (const ring of paths) {
    for (const pt of ring) {
      const [x, y] = pt;
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        throw new RangeError(`Non-finite polygon coordinate encountered: [${String(x)}, ${String(y)}]`);
      }
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      found = true;
    }
  }

  if (!found) {
    return null;
  }
  return {
    min: [minX, minY],
    max: [maxX, maxY],
  };
}
