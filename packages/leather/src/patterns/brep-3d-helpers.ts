/**
 * Shared 3D B-Rep frame constants and pure `BRepKernel` geometry helpers factored from
 * `belt-3d-builder.ts` and `buckle-3d-builder.ts` (`ADR 022` §3, `W12-R6a`).
 *
 * 100% headless pure TypeScript (zero `occt-wasm`, DOM, or Three.js imports) with strict
 * `try/finally` WASM handle hygiene (`P-13 = 0`).
 */

import type {
  AffineMatrix3x4,
  BRepKernel,
  PlanarCurve2DSegment,
  ShapeId,
  SketchPlaneFrame,
  Vec3,
} from '@sjcad/kernel';
import type { Point2D } from '../stitch-line.js';

export const IDENTITY_MATRIX_3X4: AffineMatrix3x4 = Object.freeze([
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
]);

export const XY_FRAME: SketchPlaneFrame = Object.freeze<SketchPlaneFrame>({
  origin: [0, 0, 0],
  xAxis: [1, 0, 0],
  yAxis: [0, 1, 0],
  normal: [0, 0, 1],
});

export const XZ_FRAME: SketchPlaneFrame = Object.freeze<SketchPlaneFrame>({
  origin: [0, 0, 0],
  xAxis: [1, 0, 0],
  yAxis: [0, 0, 1],
  normal: [0, -1, 0],
});

/** Convert a closed 2D polygon into consecutive non-degenerate planar line segments. */
export function polygonToCurveLoop(points: readonly Point2D[]): PlanarCurve2DSegment[] {
  const segs: PlanarCurve2DSegment[] = [];
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[i]!;
    const p1 = points[(i + 1) % n]!;
    if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) <= 1e-6) continue;
    segs.push({ kind: 'line', start: [p0[0], p0[1]], end: [p1[0], p1[1]] });
  }
  return segs;
}

/** Reverse a closed line/arc curve loop to invert winding (CCW <-> CW hole loop). */
export function reverseCurveLoop(
  ccwSegs: readonly PlanarCurve2DSegment[],
): PlanarCurve2DSegment[] {
  const cwSegs: PlanarCurve2DSegment[] = [];
  for (let i = ccwSegs.length - 1; i >= 0; i -= 1) {
    const seg = ccwSegs[i]!;
    if (seg.kind === 'line') {
      cwSegs.push({ kind: 'line', start: seg.end, end: seg.start });
    } else if (seg.kind === 'arc') {
      cwSegs.push({ kind: 'arc', start: seg.end, mid: seg.mid, end: seg.start });
    }
  }
  return cwSegs;
}

/**
 * Create a planar face from outer/hole curve loops and extrude it along `extrudeVec`,
 * releasing the intermediate face unconditionally in `finally` (`P-13 = 0`).
 */
export function makeClosedFaceExtrude(
  kernel: BRepKernel,
  frame: SketchPlaneFrame,
  outerLoop: readonly PlanarCurve2DSegment[],
  holeLoops: readonly (readonly PlanarCurve2DSegment[])[],
  extrudeVec: Vec3,
  toleranceMm = 1e-3,
): ShapeId {
  const face = kernel.createPlanarFaceFromCurveLoops(frame, outerLoop, holeLoops, toleranceMm);
  try {
    return kernel.extrudeShape(face, extrudeVec);
  } finally {
    kernel.releaseShape(face);
  }
}

export interface PlaceSolidPartOptions {
  readonly rotateOrigin?: Vec3 | undefined;
  readonly rotateAxis?: Vec3 | undefined;
  readonly rotateAngleRad?: number | undefined;
  readonly translate?: Vec3 | undefined;
  /** Release the source `shapeId` after placing (default `false`). */
  readonly releaseSource?: boolean | undefined;
}

/**
 * Apply optional rotation and translation to a B-Rep solid, releasing intermediate shapes
 * unconditionally on both success and error paths (`P-13 = 0`).
 */
export function placeSolidPart(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options: PlaceSolidPartOptions,
): ShapeId {
  let rotated: ShapeId | null = null;
  try {
    let current = shapeId;
    if (
      options.rotateAxis !== undefined &&
      options.rotateAngleRad !== undefined &&
      Math.abs(options.rotateAngleRad) > 1e-12
    ) {
      rotated = kernel.rotateShape(
        current,
        options.rotateOrigin ?? [0, 0, 0],
        options.rotateAxis,
        options.rotateAngleRad,
      );
      current = rotated;
    }
    if (options.translate !== undefined) {
      const placed = kernel.translateShape(current, options.translate);
      return placed;
    }
    if (rotated !== null) {
      const out = rotated;
      rotated = null;
      return out;
    }
    return kernel.translateShape(current, [0, 0, 0]);
  } finally {
    if (rotated !== null) kernel.releaseShape(rotated);
    if (options.releaseSource === true) kernel.releaseShape(shapeId);
  }
}

/** Release an array of owned shape handles in LIFO order and clear the array. */
export function releaseShapeIds(kernel: BRepKernel, ids: ShapeId[]): void {
  for (let i = ids.length - 1; i >= 0; i -= 1) {
    kernel.releaseShape(ids[i]!);
  }
  ids.length = 0;
}
