import {
  ClipType,
  EndType,
  FillRule,
  JoinType,
  PointInPolygonResult,
  booleanOp as clipperBooleanOp,
  inflatePaths as clipperInflatePaths,
  minkowskiDiff as clipperMinkowskiDiff,
  minkowskiSum as clipperMinkowskiSum,
  pointInPolygon as clipperPointInPolygon,
  rectClip as clipperRectClip,
  type Path64,
  type Paths64,
  type Point64,
  type Rect64,
} from 'clipper2-ts';
import type { Vec2 } from '@sjcad/kernel';
import {
  CLIPPER_SCALE,
  MAX_ABS_SCALED_COORD,
  computePolygonsBounds,
  signedPolygonArea,
  type Bounds2D,
  type MultiPolygon2D,
  type PointInPolygonClassification,
  type Polygon2D,
  type Polygon2DKernel,
  type PolygonBooleanOp,
  type PolygonEndType,
  type PolygonFillRule,
  type PolygonJoinType,
  type PolygonOffsetDiagnostic,
  type PolygonOffsetOptions,
  type PolygonOffsetResult,
} from './polygon-kernel.js';

interface QuantizationFrame {
  readonly cx: number;
  readonly cy: number;
  readonly scale: number;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function assertFiniteNumber(label: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${label} must be a finite number, received ${String(value)}`);
  }
}

function buildCentroidFrame(
  pathGroups: readonly MultiPolygon2D[],
  extraPoints: readonly Vec2[] = [],
  scale = CLIPPER_SCALE,
): QuantizationFrame {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let hasPoint = false;

  for (const group of pathGroups) {
    const bounds = computePolygonsBounds(group);
    if (bounds !== null) {
      if (bounds.min[0] < minX) minX = bounds.min[0];
      if (bounds.min[1] < minY) minY = bounds.min[1];
      if (bounds.max[0] > maxX) maxX = bounds.max[0];
      if (bounds.max[1] > maxY) maxY = bounds.max[1];
      hasPoint = true;
    }
  }

  for (const pt of extraPoints) {
    assertFiniteNumber('Point x', pt[0]);
    assertFiniteNumber('Point y', pt[1]);
    if (pt[0] < minX) minX = pt[0];
    if (pt[1] < minY) minY = pt[1];
    if (pt[0] > maxX) maxX = pt[0];
    if (pt[1] > maxY) maxY = pt[1];
    hasPoint = true;
  }

  if (!hasPoint) {
    return { cx: 0, cy: 0, scale };
  }

  return {
    cx: 0.5 * (minX + maxX),
    cy: 0.5 * (minY + maxY),
    scale,
  };
}

function quantizeCoord(value: number, origin: number, scale: number, axisLabel: string): number {
  assertFiniteNumber(axisLabel, value);
  const shifted = (value - origin) * scale;
  const rounded = Math.round(shifted);
  if (!Number.isFinite(rounded) || Math.abs(rounded) > MAX_ABS_SCALED_COORD) {
    throw new RangeError(
      `Centroid-shifted scaled coordinate on ${axisLabel} (${String(rounded)}) exceeds safety bound ${String(MAX_ABS_SCALED_COORD)}`,
    );
  }
  return normalizeZero(rounded);
}

function toPath64(ring: Polygon2D, frame: QuantizationFrame): Path64 {
  const out: Path64 = new Array<Point64>(ring.length);
  for (let i = 0; i < ring.length; i += 1) {
    const pt = ring[i]!;
    out[i] = {
      x: quantizeCoord(pt[0], frame.cx, frame.scale, 'x'),
      y: quantizeCoord(pt[1], frame.cy, frame.scale, 'y'),
    };
  }
  return out;
}

function toPaths64(paths: MultiPolygon2D, frame: QuantizationFrame): Paths64 {
  const out: Paths64 = [];
  for (const ring of paths) {
    if (ring.length > 0) {
      out.push(toPath64(ring, frame));
    }
  }
  return out;
}

function fromPath64(path: Path64, frame: QuantizationFrame): Polygon2D {
  const invScale = 1 / frame.scale;
  const out: Vec2[] = new Array<Vec2>(path.length);
  for (let i = 0; i < path.length; i += 1) {
    const pt = path[i]!;
    out[i] = [
      normalizeZero(pt.x * invScale + frame.cx),
      normalizeZero(pt.y * invScale + frame.cy),
    ];
  }
  return out;
}

function fromPaths64(paths: Paths64, frame: QuantizationFrame): MultiPolygon2D {
  const out: Polygon2D[] = [];
  for (const path of paths) {
    if (path.length >= 3) {
      out.push(fromPath64(path, frame));
    }
  }
  return out;
}

function mapJoinType(joinType: PolygonJoinType): JoinType {
  switch (joinType) {
    case 'round':
      return JoinType.Round;
    case 'miter':
      return JoinType.Miter;
    case 'bevel':
      return JoinType.Bevel;
    case 'square':
      return JoinType.Square;
  }
}

function mapEndType(endType: PolygonEndType): EndType {
  switch (endType) {
    case 'polygon':
      return EndType.Polygon;
    case 'joined':
      return EndType.Joined;
    case 'butt':
      return EndType.Butt;
    case 'square':
      return EndType.Square;
    case 'round':
      return EndType.Round;
  }
}

function mapFillRule(fillRule: PolygonFillRule): FillRule {
  switch (fillRule) {
    case 'even-odd':
      return FillRule.EvenOdd;
    case 'non-zero':
      return FillRule.NonZero;
    case 'positive':
      return FillRule.Positive;
    case 'negative':
      return FillRule.Negative;
  }
}

function mapClipType(op: PolygonBooleanOp): ClipType {
  switch (op) {
    case 'union':
      return ClipType.Union;
    case 'intersection':
      return ClipType.Intersection;
    case 'difference':
      return ClipType.Difference;
    case 'xor':
      return ClipType.Xor;
  }
}

/**
 * Create the primary SJ Cad `Polygon2DKernel` adapter backed by `clipper2-ts` (BSL-1.0)
 * using centroid-shifted `1e6` (`1 nm`) integer quantization per ADR 008 §2 & ADR 010 §6.
 */
export function createClipper2PolygonKernel(): Polygon2DKernel {
  return {
    backendName: 'clipper2-ts',
    scale: CLIPPER_SCALE,

    offset(
      paths: MultiPolygon2D,
      deltaMm: number,
      options?: PolygonOffsetOptions,
    ): PolygonOffsetResult {
      assertFiniteNumber('Offset deltaMm', deltaMm);
      if (paths.length === 0) {
        return { paths: [], diagnostics: [], collapsedInputCount: 0 };
      }

      const joinType = mapJoinType(options?.joinType ?? 'round');
      const endType = mapEndType(options?.endType ?? 'polygon');
      const miterLimit = options?.miterLimit ?? 2.0;
      const arcToleranceMm = options?.arcToleranceMm ?? 0.001;

      assertFiniteNumber('miterLimit', miterLimit);
      assertFiniteNumber('arcToleranceMm', arcToleranceMm);
      if (arcToleranceMm <= 0) {
        throw new RangeError(`arcToleranceMm must be positive, received ${String(arcToleranceMm)}`);
      }

      const frame = buildCentroidFrame([paths]);
      const deltaScaled = deltaMm * frame.scale;
      if (Math.abs(deltaScaled) > MAX_ABS_SCALED_COORD) {
        throw new RangeError(
          `Scaled offset delta (${String(deltaScaled)}) exceeds safety bound ${String(MAX_ABS_SCALED_COORD)}`,
        );
      }

      if (deltaMm === 0) {
        return {
          paths: paths.map((ring) => [...ring]),
          diagnostics: [],
          collapsedInputCount: 0,
        };
      }

      const arcToleranceScaled = Math.max(1, arcToleranceMm * frame.scale);
      const scaledInput = toPaths64(paths, frame);
      const rawOut = clipperInflatePaths(
        scaledInput,
        deltaScaled,
        joinType,
        endType,
        miterLimit,
        arcToleranceScaled,
      );
      const resultPaths = fromPaths64(rawOut, frame);

      const diagnostics: PolygonOffsetDiagnostic[] = [];
      let collapsedInputCount = 0;

      // Detect individual shrinking/collapsed rings so callers never receive silent emptiness.
      if (endType === EndType.Polygon) {
        for (let i = 0; i < paths.length; i += 1) {
          const ring = paths[i]!;
          if (ring.length < 3) {
            continue;
          }
          const area = signedPolygonArea(ring);
          // For a CCW outer ring (area > 0), negative delta shrinks it.
          // For a CW hole ring (area < 0), positive delta shrinks it (hole closes inward).
          const isShrinking = (area > 0 && deltaMm < 0) || (area < 0 && deltaMm > 0);
          if (!isShrinking) {
            continue;
          }
          const normalizedSingle = toPath64(area > 0 ? ring : [...ring].reverse(), frame);
          const absShrinkDelta = -Math.abs(deltaScaled);
          const singleOut = clipperInflatePaths(
            [normalizedSingle],
            absShrinkDelta,
            joinType,
            EndType.Polygon,
            miterLimit,
            arcToleranceScaled,
          );
          const nonDegenerate = singleOut.filter((p) => p.length >= 3);
          if (nonDegenerate.length === 0) {
            collapsedInputCount += 1;
            diagnostics.push({
              severity: 'warning',
              code: 'KERF_FEATURE_COLLAPSED',
              message: `Contour at index ${String(i)} collapsed under ${String(Math.abs(deltaMm))} mm half-kerf offset.`,
              inputPathIndex: i,
            });
          }
        }
      }

      if (resultPaths.length === 0 && diagnostics.length === 0 && scaledInput.length > 0) {
        collapsedInputCount = scaledInput.length;
        diagnostics.push({
          severity: 'warning',
          code: 'KERF_FEATURE_COLLAPSED',
          message: `All ${String(scaledInput.length)} input contour(s) collapsed under ${String(deltaMm)} mm offset.`,
        });
      }

      return {
        paths: resultPaths,
        diagnostics,
        collapsedInputCount,
      };
    },

    booleanOp(
      op: PolygonBooleanOp,
      subject: MultiPolygon2D,
      clip: MultiPolygon2D = [],
      fillRule: PolygonFillRule = 'non-zero',
    ): MultiPolygon2D {
      if (subject.length === 0 && clip.length === 0) {
        return [];
      }
      const frame = buildCentroidFrame([subject, clip]);
      const subject64 = toPaths64(subject, frame);
      const clip64 = clip.length > 0 ? toPaths64(clip, frame) : null;
      const out = clipperBooleanOp(mapClipType(op), subject64, clip64, mapFillRule(fillRule));
      return fromPaths64(out, frame);
    },

    minkowskiDiff(pattern: Polygon2D, path: Polygon2D, isClosed = true): MultiPolygon2D {
      if (pattern.length < 3 || path.length < 2) {
        return [];
      }
      // Minkowski difference computes path - pattern = { p - q : p in path, q in pattern }.
      // Shift pattern by its centroid cp and path by its centroid cq so coordinates stay small,
      // then shift outputs back by +(cq - cp).
      const patternBounds = computePolygonsBounds([pattern]);
      const pathBounds = computePolygonsBounds([path]);
      if (patternBounds === null || pathBounds === null) {
        return [];
      }
      const pFrame: QuantizationFrame = {
        cx: 0.5 * (patternBounds.min[0] + patternBounds.max[0]),
        cy: 0.5 * (patternBounds.min[1] + patternBounds.max[1]),
        scale: CLIPPER_SCALE,
      };
      const qFrame: QuantizationFrame = {
        cx: 0.5 * (pathBounds.min[0] + pathBounds.max[0]),
        cy: 0.5 * (pathBounds.min[1] + pathBounds.max[1]),
        scale: CLIPPER_SCALE,
      };
      const pattern64 = toPath64(pattern, pFrame);
      const path64 = toPath64(path, qFrame);
      const rawDiff = clipperMinkowskiDiff(pattern64, path64, isClosed);
      const outFrame: QuantizationFrame = {
        cx: qFrame.cx - pFrame.cx,
        cy: qFrame.cy - pFrame.cy,
        scale: CLIPPER_SCALE,
      };
      return fromPaths64(rawDiff, outFrame);
    },

    minkowskiSum(pattern: Polygon2D, path: Polygon2D, isClosed = true): MultiPolygon2D {
      if (pattern.length < 3 || path.length < 2) {
        return [];
      }
      const patternBounds = computePolygonsBounds([pattern]);
      const pathBounds = computePolygonsBounds([path]);
      if (patternBounds === null || pathBounds === null) {
        return [];
      }
      const pFrame: QuantizationFrame = {
        cx: 0.5 * (patternBounds.min[0] + patternBounds.max[0]),
        cy: 0.5 * (patternBounds.min[1] + patternBounds.max[1]),
        scale: CLIPPER_SCALE,
      };
      const qFrame: QuantizationFrame = {
        cx: 0.5 * (pathBounds.min[0] + pathBounds.max[0]),
        cy: 0.5 * (pathBounds.min[1] + pathBounds.max[1]),
        scale: CLIPPER_SCALE,
      };
      const pattern64 = toPath64(pattern, pFrame);
      const path64 = toPath64(path, qFrame);
      const rawSum = clipperMinkowskiSum(pattern64, path64, isClosed);
      const outFrame: QuantizationFrame = {
        cx: qFrame.cx + pFrame.cx,
        cy: qFrame.cy + pFrame.cy,
        scale: CLIPPER_SCALE,
      };
      return fromPaths64(rawSum, outFrame);
    },

    rectClip(rect: Bounds2D, paths: MultiPolygon2D): MultiPolygon2D {
      if (paths.length === 0) {
        return [];
      }
      const frame = buildCentroidFrame([paths], [rect.min, rect.max]);
      const left = quantizeCoord(Math.min(rect.min[0], rect.max[0]), frame.cx, frame.scale, 'rect.left');
      const right = quantizeCoord(Math.max(rect.min[0], rect.max[0]), frame.cx, frame.scale, 'rect.right');
      const bottom = quantizeCoord(Math.min(rect.min[1], rect.max[1]), frame.cy, frame.scale, 'rect.bottom');
      const top = quantizeCoord(Math.max(rect.min[1], rect.max[1]), frame.cy, frame.scale, 'rect.top');

      // Clipper2 Rect64 expects left < right and top < bottom (axis-aligned minY/maxY ordering).
      const clipRect: Rect64 = {
        left,
        top: bottom,
        right,
        bottom: top,
      };
      const scaledPaths = toPaths64(paths, frame);
      const out = clipperRectClip(clipRect, scaledPaths);
      return fromPaths64(out, frame);
    },

    pointInPolygon(point: Vec2, polygon: Polygon2D): PointInPolygonClassification {
      if (polygon.length < 3) {
        return 'outside';
      }
      const frame = buildCentroidFrame([[polygon]], [point]);
      const pt64: Point64 = {
        x: quantizeCoord(point[0], frame.cx, frame.scale, 'x'),
        y: quantizeCoord(point[1], frame.cy, frame.scale, 'y'),
      };
      const poly64 = toPath64(polygon, frame);
      const res = clipperPointInPolygon(pt64, poly64);
      switch (res) {
        case PointInPolygonResult.IsInside:
          return 'inside';
        case PointInPolygonResult.IsOn:
          return 'on';
        case PointInPolygonResult.IsOutside:
          return 'outside';
      }
    },
  };
}
