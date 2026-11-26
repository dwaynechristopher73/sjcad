/**
 * Pure TypeScript 2D polygon geometry, Mulberry32 PRNG, ear-clipping triangulation,
 * Hertel-Mehlhorn convex decomposition, and exact O(m+n) convex Minkowski sum.
 *
 * Zero external npm dependencies (no `earcut` or third-party math packages).
 */

import {
  computePolygonsBounds,
  ensurePolygonWinding,
  signedPolygonArea,
  type Bounds2D,
  type MultiPolygon2D,
  type Polygon2D,
} from '@sjcad/interchange';
import type { Point2D } from '../stitch-line.js';

const EPS = 1e-9;

/** Deterministic Mulberry32 32-bit PRNG returning uniform floats in `[0, 1)`. */
export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeAngleRad(angleRad: number): number {
  const twoPi = 2 * Math.PI;
  const mod = ((angleRad % twoPi) + twoPi) % twoPi;
  return Math.abs(mod - twoPi) < 1e-12 || Math.abs(mod) < 1e-12 ? 0 : mod;
}

export function cross2D(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

export function orient2D(a: Point2D, b: Point2D, c: Point2D): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

export function cleanRing(ring: readonly Point2D[], removeCollinear = false): Point2D[] {
  const pts: Point2D[] = [];
  for (const pt of ring) {
    const prev = pts[pts.length - 1];
    if (prev === undefined || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > EPS) {
      pts.push([pt[0], pt[1]]);
    }
  }
  while (pts.length > 1) {
    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= EPS) {
      pts.pop();
    } else {
      break;
    }
  }
  if (!removeCollinear || pts.length <= 3) {
    return pts;
  }

  let changed = true;
  let current = pts;
  while (changed && current.length > 3) {
    changed = false;
    const next: Point2D[] = [];
    const n = current.length;
    for (let i = 0; i < n; i += 1) {
      const prev = current[(i + n - 1) % n]!;
      const curr = current[i]!;
      const nxt = current[(i + 1) % n]!;
      const ux = curr[0] - prev[0];
      const uy = curr[1] - prev[1];
      const vx = nxt[0] - curr[0];
      const vy = nxt[1] - curr[1];
      const lu = Math.hypot(ux, uy);
      const lv = Math.hypot(vx, vy);
      if (lu > EPS && lv > EPS) {
        const sinA = Math.abs(cross2D(ux, uy, vx, vy)) / (lu * lv);
        const dotA = (ux * vx + uy * vy) / (lu * lv);
        if (sinA < 1e-7 && dotA > 0) {
          changed = true;
          continue;
        }
      }
      next.push(curr);
    }
    current = next;
  }
  return current;
}

export function transformPolygon(
  ring: readonly Point2D[],
  rotationRad: number,
  tx: number,
  ty: number,
  mirrored = false,
): Point2D[] {
  const rawCos = Math.cos(rotationRad);
  const rawSin = Math.sin(rotationRad);
  const cosA = Math.abs(rawCos) < 1e-12 ? 0 : Math.abs(Math.abs(rawCos) - 1) < 1e-12 ? Math.sign(rawCos) : rawCos;
  const sinA = Math.abs(rawSin) < 1e-12 ? 0 : Math.abs(Math.abs(rawSin) - 1) < 1e-12 ? Math.sign(rawSin) : rawSin;
  const out: Point2D[] = new Array<Point2D>(ring.length);
  for (let i = 0; i < ring.length; i += 1) {
    const pt = ring[i]!;
    const px = pt[0];
    const py = mirrored ? -pt[1] : pt[1];
    out[i] = [px * cosA - py * sinA + tx, px * sinA + py * cosA + ty];
  }
  return mirrored ? out.reverse() : out;
}

export function translatePolygon(ring: readonly Point2D[], dx: number, dy: number): Point2D[] {
  const out: Point2D[] = new Array<Point2D>(ring.length);
  for (let i = 0; i < ring.length; i += 1) {
    const pt = ring[i]!;
    out[i] = [pt[0] + dx, pt[1] + dy];
  }
  return out;
}

export function translateMultiPolygon(
  paths: MultiPolygon2D,
  dx: number,
  dy: number,
): MultiPolygon2D {
  return paths.map((ring) => translatePolygon(ring, dx, dy));
}

export function negatePolygonCcw(ring: readonly Point2D[]): Point2D[] {
  const negated: Point2D[] = ring.map((p) => [-p[0], -p[1]]);
  return [...ensurePolygonWinding(negated, true)];
}

export function isConvexCcw(ring: readonly Point2D[]): boolean {
  const n = ring.length;
  if (n < 3) return false;
  let hasPositive = false;
  for (let i = 0; i < n; i += 1) {
    const a = ring[i]!;
    const b = ring[(i + 1) % n]!;
    const c = ring[(i + 2) % n]!;
    const cr = orient2D(a, b, c);
    if (cr < -1e-7) return false;
    if (cr > 1e-7) hasPositive = true;
  }
  return hasPositive;
}

/** Check whether a CCW polygon is an axis-aligned rectangle within `tolMm`. */
export function asAxisAlignedRectangle(ring: readonly Point2D[], tolMm = 1e-6): Bounds2D | null {
  const cleaned = cleanRing(ring, true);
  if (cleaned.length !== 4) return null;
  const bounds = computePolygonsBounds([cleaned]);
  if (bounds === null) return null;
  const expectedArea = (bounds.max[0] - bounds.min[0]) * (bounds.max[1] - bounds.min[1]);
  if (expectedArea <= EPS) return null;
  const actualArea = Math.abs(signedPolygonArea(cleaned));
  if (Math.abs(actualArea - expectedArea) > tolMm * Math.max(1, expectedArea)) {
    return null;
  }
  for (const pt of cleaned) {
    const onX = Math.abs(pt[0] - bounds.min[0]) <= tolMm || Math.abs(pt[0] - bounds.max[0]) <= tolMm;
    const onY = Math.abs(pt[1] - bounds.min[1]) <= tolMm || Math.abs(pt[1] - bounds.max[1]) <= tolMm;
    if (!onX || !onY) return null;
  }
  return bounds;
}

function pointInTriangleInclusive(p: Point2D, a: Point2D, b: Point2D, c: Point2D): boolean {
  const o1 = orient2D(a, b, p);
  const o2 = orient2D(b, c, p);
  const o3 = orient2D(c, a, p);
  return o1 >= -1e-9 && o2 >= -1e-9 && o3 >= -1e-9;
}

/**
 * Pure-TS ear-clipping triangulation for a simple CCW polygon.
 * Returns an array of CCW triangles (`[Point2D, Point2D, Point2D]`).
 */
export function triangulateSimplePolygon(ringInput: readonly Point2D[]): readonly (readonly [Point2D, Point2D, Point2D])[] {
  const ccw = cleanRing(ensurePolygonWinding(ringInput, true), true);
  if (ccw.length < 3) return [];
  if (ccw.length === 3) {
    return [[ccw[0]!, ccw[1]!, ccw[2]!]];
  }

  const indices: number[] = ccw.map((_, i) => i);
  const triangles: (readonly [Point2D, Point2D, Point2D])[] = [];
  let guard = indices.length * indices.length + 10;

  while (indices.length > 3 && guard > 0) {
    guard -= 1;
    const m = indices.length;
    let earFound = false;

    for (let i = 0; i < m; i += 1) {
      const iPrev = indices[(i + m - 1) % m]!;
      const iCurr = indices[i]!;
      const iNext = indices[(i + 1) % m]!;
      const a = ccw[iPrev]!;
      const b = ccw[iCurr]!;
      const c = ccw[iNext]!;

      if (orient2D(a, b, c) <= 1e-10) {
        continue; // reflex or collinear
      }

      let containsOther = false;
      for (let j = 0; j < m; j += 1) {
        const idx = indices[j]!;
        if (idx === iPrev || idx === iCurr || idx === iNext) continue;
        if (pointInTriangleInclusive(ccw[idx]!, a, b, c)) {
          containsOther = true;
          break;
        }
      }

      if (!containsOther) {
        triangles.push([a, b, c]);
        indices.splice(i, 1);
        earFound = true;
        break;
      }
    }

    if (!earFound) {
      // Degenerate numeric fallback: clip sharpest valid convex corner
      let bestIdx = 0;
      let bestArea = Number.POSITIVE_INFINITY;
      for (let i = 0; i < m; i += 1) {
        const a = ccw[indices[(i + m - 1) % m]!]!;
        const b = ccw[indices[i]!]!;
        const c = ccw[indices[(i + 1) % m]!]!;
        const area = orient2D(a, b, c);
        if (area > 0 && area < bestArea) {
          bestArea = area;
          bestIdx = i;
        }
      }
      const a = ccw[indices[(bestIdx + m - 1) % m]!]!;
      const b = ccw[indices[bestIdx]!]!;
      const c = ccw[indices[(bestIdx + 1) % m]!]!;
      if (orient2D(a, b, c) > 1e-12) {
        triangles.push([a, b, c]);
      }
      indices.splice(bestIdx, 1);
    }
  }

  if (indices.length === 3) {
    const a = ccw[indices[0]!]!;
    const b = ccw[indices[1]!]!;
    const c = ccw[indices[2]!]!;
    if (orient2D(a, b, c) > 1e-12) {
      triangles.push([a, b, c]);
    }
  }
  return triangles;
}

function pointsEqual(a: Point2D, b: Point2D): boolean {
  return Math.hypot(a[0] - b[0], a[1] - b[1]) <= 1e-7;
}

function tryMergeConvexPair(polyA: readonly Point2D[], polyB: readonly Point2D[]): Point2D[] | null {
  const nA = polyA.length;
  const nB = polyB.length;
  for (let i = 0; i < nA; i += 1) {
    const a0 = polyA[i]!;
    const a1 = polyA[(i + 1) % nA]!;
    for (let j = 0; j < nB; j += 1) {
      const b0 = polyB[j]!;
      const b1 = polyB[(j + 1) % nB]!;
      // Shared diagonal runs in opposite directions in two adjacent CCW polygons: a0===b1 && a1===b0
      if (pointsEqual(a0, b1) && pointsEqual(a1, b0)) {
        const merged: Point2D[] = [];
        for (let k = 0; k < nA; k += 1) {
          const idx = (i + 1 + k) % nA;
          merged.push(polyA[idx]!);
        }
        // Insert B's vertices excluding b0 (=== a1) and b1 (=== a0)
        for (let k = 2; k < nB; k += 1) {
          const idx = (j + k) % nB;
          merged.push(polyB[idx]!);
        }
        const cleaned = cleanRing(merged, true);
        if (cleaned.length >= 3 && isConvexCcw(cleaned)) {
          return cleaned;
        }
      }
    }
  }
  return null;
}

/**
 * Decompose an arbitrary simple CCW polygon into a minimal-ish set of CCW convex polygons
 * via ear-clipping + greedy Hertel-Mehlhorn diagonal removal.
 * Convex polygons return immediately as a 1-element array.
 */
export function decomposeToConvexPolygons(ringInput: readonly Point2D[]): readonly Polygon2D[] {
  const ccw = cleanRing(ensurePolygonWinding(ringInput, true), true);
  if (ccw.length < 3) return [];
  if (isConvexCcw(ccw)) {
    return [ccw];
  }

  const pieces: Point2D[][] = triangulateSimplePolygon(ccw).map((tri) => [tri[0], tri[1], tri[2]]);
  let mergedAny = true;
  while (mergedAny) {
    mergedAny = false;
    outer: for (let i = 0; i < pieces.length; i += 1) {
      for (let j = i + 1; j < pieces.length; j += 1) {
        const merged = tryMergeConvexPair(pieces[i]!, pieces[j]!);
        if (merged !== null) {
          pieces[i] = merged;
          pieces.splice(j, 1);
          mergedAny = true;
          break outer;
        }
      }
    }
  }
  return pieces;
}

function reorderLowestFirst(ring: readonly Point2D[]): Point2D[] {
  let minIdx = 0;
  for (let i = 1; i < ring.length; i += 1) {
    const cur = ring[i]!;
    const best = ring[minIdx]!;
    if (cur[1] < best[1] - 1e-12 || (Math.abs(cur[1] - best[1]) <= 1e-12 && cur[0] < best[0])) {
      minIdx = i;
    }
  }
  const out: Point2D[] = [];
  for (let i = 0; i < ring.length; i += 1) {
    out.push(ring[(minIdx + i) % ring.length]!);
  }
  return out;
}

/**
 * Exact O(|A| + |B|) filled Minkowski sum `A ⊕ B` of two CCW convex polygons.
 * Returns a clean CCW convex polygon.
 */
export function convexMinkowskiSum(aInput: readonly Point2D[], bInput: readonly Point2D[]): Point2D[] {
  const a = reorderLowestFirst(cleanRing(ensurePolygonWinding(aInput, true), true));
  const b = reorderLowestFirst(cleanRing(ensurePolygonWinding(bInput, true), true));
  const nA = a.length;
  const nB = b.length;
  if (nA < 3 || nB < 3) return [];

  const edgeAnglesA: number[] = new Array<number>(nA);
  for (let k = 0; k < nA; k += 1) {
    const p0 = a[k]!;
    const p1 = a[(k + 1) % nA]!;
    edgeAnglesA[k] = normalizeAngleRad(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
  }
  const edgeAnglesB: number[] = new Array<number>(nB);
  for (let k = 0; k < nB; k += 1) {
    const p0 = b[k]!;
    const p1 = b[(k + 1) % nB]!;
    edgeAnglesB[k] = normalizeAngleRad(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
  }

  const result: Point2D[] = [];
  let i = 0;
  let j = 0;

  while (i < nA || j < nB) {
    const pa = a[i % nA]!;
    const pb = b[j % nB]!;
    result.push([pa[0] + pb[0], pa[1] + pb[1]]);

    if (i === nA) {
      j += 1;
      continue;
    }
    if (j === nB) {
      i += 1;
      continue;
    }

    const angA = edgeAnglesA[i]!;
    const angB = edgeAnglesB[j]!;
    if (angA < angB - 1e-9) {
      i += 1;
    } else if (angB < angA - 1e-9) {
      j += 1;
    } else {
      i += 1;
      j += 1;
    }
  }

  return cleanRing(result, true);
}

/** Compute total net area across a MultiPolygon2D (positive CCW outer minus CW holes). */
export function computeMultiPolygonArea(paths: MultiPolygon2D): number {
  let total = 0;
  for (const ring of paths) {
    total += signedPolygonArea(ring);
  }
  return total;
}

export function polygonCentroid(ring: readonly Point2D[]): Point2D {
  const n = ring.length;
  if (n === 0) return [0, 0];
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i += 1) {
    const a = ring[i]!;
    const b = ring[(i + 1) % n]!;
    const f = a[0] * b[1] - b[0] * a[1];
    area2 += f;
    cx += (a[0] + b[0]) * f;
    cy += (a[1] + b[1]) * f;
  }
  if (Math.abs(area2) <= 1e-12) {
    let sx = 0;
    let sy = 0;
    for (const p of ring) {
      sx += p[0];
      sy += p[1];
    }
    return [sx / n, sy / n];
  }
  const inv = 1 / (3 * area2);
  return [cx * inv, cy * inv];
}
