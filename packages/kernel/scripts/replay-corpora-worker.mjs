#!/usr/bin/env node

/**
 * SJ Cad Subprocess Chunk Worker for Out-of-Git External Corpora Replay
 * (ADR 021 §4, R14 §3.3–3.4, A7 §4.2)
 *
 * Processes a bounded chunk (`CHUNK_SIZE = 50` models) of `abc-step-1000` (`X-05`) or
 * `fusion360-gallery` (`F-02`) models inside an isolated Node child process with:
 *   - Line-delimited JSON (NDJSON) per-model heartbeats (`start` / `done` / `recycle` / `chunk_done`)
 *   - Per-model `P-13 = 0` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`) enforcement
 *   - Early RSS recycle watermark (`1.5 GB`) and hard RSS cap (`<= 2.5 GB`)
 *   - Real Fusion 360 Gallery `r1.0.1` `{ sequence, entities }` geometry replay (`replayedShapeId !== refShapeId`)
 */

import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TS_HOOK_KEY = Symbol.for('sjcad.tsJsResolveHookRegistered');
if (typeof registerHooks === 'function' && !globalThis[TS_HOOK_KEY]) {
  globalThis[TS_HOOK_KEY] = true;
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (
        (specifier.startsWith('./') || specifier.startsWith('../')) &&
        specifier.endsWith('.js') &&
        typeof context.parentURL === 'string' &&
        context.parentURL.startsWith('file://')
      ) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const tsCandidate = path.resolve(parentDir, `${specifier.slice(0, -3)}.ts`);
        if (existsSync(tsCandidate)) {
          return {
            url: pathToFileURL(tsCandidate).href,
            shortCircuit: true,
          };
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

const { computeRelativeError } = await import('../src/bench/corpus-manifest.ts');
const {
  convertRegionEllipsesToRationalBSplines,
  discretizeRegionBSplinesFallback,
  isFusionGalleryDesignJson,
  translateFusionGalleryDesign,
} = await import('../src/bench/fusion-gallery-translator.ts');

const SCRIPT_PATH = fileURLToPath(import.meta.url);

export const F02_MAX_VOL_REL_ERROR = 1e-5;
export const RSS_RECYCLE_WATERMARK_BYTES = Math.round(1.5 * 1024 * 1024 * 1024);
export const RSS_HARD_CAP_BYTES = Math.round(2.5 * 1024 * 1024 * 1024);
export const ABC_COMPACT_MAX_DIAG_MM = 500;
export const ABC_COMPACT_MAX_FACES = 500;
export const ABC_LARGE_MAX_FACES = 5000;
export const ABC_COMPACT_LINEAR_DEFLECTION = 0.05;
export const ABC_RELATIVE_LINEAR_DEFLECTION = 0.002;
export const ABC_ULTRA_RELATIVE_LINEAR_DEFLECTION = 0.01;
export const ABC_ANGULAR_DEFLECTION = 0.5;
export const ABC_ULTRA_ANGULAR_DEFLECTION = 0.8;
export const ABC_MAX_FACES_FOR_DEEP_HEAL = 2000;
export const ABC_SELECTIVE_LARGE_HEAL_MS = 15000;

const BOOLEAN_FUZZY_TOL_MM = 1e-3;
const PROFILE_WIRE_TOL_MM = 1e-4;
const SYNTHETIC_WIRE_TOL_MM = 1e-3;
const AABB_OVERLAP_TOL_MM = 1e-2;
const THROUGH_ALL_MARGIN_MM = 10;

/** Count `MANIFOLD_SOLID_BREP` solid bodies declared in ISO 10303-21 STEP text. */
export function countStepSolidBodies(stepText) {
  const matches = stepText.match(/\bMANIFOLD_SOLID_BREP\s*\(/gi);
  return matches !== null ? matches.length : 0;
}

/** Measure active JS/WASM B-Rep shape handle count (`P-13`). */
export function measureLeakedHandles(kernel) {
  return Math.max(kernel.getActiveShapeCount(), kernel.getWasmShapeCount());
}

/**
 * Build a valid `SketchProfileRegion` from a simple closed 2D polygon loop `[[x, y], ...]`
 * (for explicit offline synthetic `operations[]` fixtures).
 */
function buildPolygonProfileRegion(points2d) {
  let signedArea2 = 0;
  for (let i = 0; i < points2d.length; i += 1) {
    const a = points2d[i];
    const b = points2d[(i + 1) % points2d.length];
    signedArea2 += a[0] * b[1] - b[0] * a[1];
  }
  const ordered = signedArea2 >= 0 ? points2d : [...points2d].reverse();
  const signedArea = Math.abs(signedArea2) * 0.5;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const segments = [];
  for (let i = 0; i < ordered.length; i += 1) {
    const start = ordered[i];
    const end = ordered[(i + 1) % ordered.length];
    if (start[0] < minX) minX = start[0];
    if (start[1] < minY) minY = start[1];
    if (start[0] > maxX) maxX = start[0];
    if (start[1] > maxY) maxY = start[1];
    segments.push({
      kind: 'line',
      sourceEntityId: `f360_seg_${i}`,
      start: [start[0], start[1]],
      end: [end[0], end[1]],
    });
  }

  return {
    id: 'f360_profile',
    outerLoop: {
      id: 'f360_outer',
      segments,
      signedArea,
      boundingBox2D: {
        min: [minX, minY],
        max: [maxX, maxY],
      },
    },
    holeLoops: [],
    area: signedArea,
    depth: 0,
  };
}

/**
 * Replay an explicit synthetic `{ operations: [...] }` fixture (retained for offline unit fixtures).
 * Always creates brand-new OCCT geometry (`shapeId !== refShapeId`). Caller MUST release `shapeId`.
 */
export function replaySyntheticFusionOperations(kernel, operations) {
  if (!Array.isArray(operations) || operations.length === 0) {
    return null;
  }

  let currentShapeId = null;
  let bodyCount = 0;

  try {
    for (const op of operations) {
      let toolShapeId = null;
      if (op.kind === 'box') {
        toolShapeId = kernel.createBox({
          width: op.width,
          depth: op.depth,
          height: op.height,
          origin: op.origin,
        });
      } else if (op.kind === 'cylinder') {
        toolShapeId = kernel.createCylinder({
          radius: op.radius,
          height: op.height,
          origin: op.origin,
        });
      } else if (op.kind === 'extrude' && Array.isArray(op.polygon) && op.polygon.length >= 3) {
        const frame = op.frame ?? {
          origin: [0, 0, 0],
          normal: [0, 0, 1],
          xAxis: [1, 0, 0],
          yAxis: [0, 1, 0],
        };
        const region = buildPolygonProfileRegion(op.polygon);
        const faceId = kernel.createPlanarFaceFromProfile(frame, region, SYNTHETIC_WIRE_TOL_MM);
        try {
          const dist = Number(op.distance);
          const dir = frame.normal;
          toolShapeId = kernel.extrudeShape(faceId, [
            dir[0] * dist,
            dir[1] * dist,
            dir[2] * dist,
          ]);
        } finally {
          kernel.releaseShape(faceId);
        }
      } else {
        throw new Error(`Unsupported synthetic Fusion replay operation kind: "${String(op?.kind)}"`);
      }

      const mode = op.booleanOp ?? 'newBody';
      if (currentShapeId === null) {
        currentShapeId = toolShapeId;
        bodyCount = 1;
      } else if (mode === 'join' || mode === 'union') {
        const nextId = kernel.booleanFuse(currentShapeId, [toolShapeId], BOOLEAN_FUZZY_TOL_MM);
        kernel.releaseShape(currentShapeId);
        kernel.releaseShape(toolShapeId);
        currentShapeId = nextId;
      } else if (mode === 'cut' || mode === 'subtract') {
        const nextId = kernel.booleanCut(currentShapeId, [toolShapeId], BOOLEAN_FUZZY_TOL_MM);
        kernel.releaseShape(currentShapeId);
        kernel.releaseShape(toolShapeId);
        currentShapeId = nextId;
      } else if (mode === 'intersect') {
        const nextId = kernel.booleanIntersect(currentShapeId, [toolShapeId], BOOLEAN_FUZZY_TOL_MM);
        kernel.releaseShape(currentShapeId);
        kernel.releaseShape(toolShapeId);
        currentShapeId = nextId;
      } else {
        const nextId = kernel.makeCompound([currentShapeId, toolShapeId]);
        kernel.releaseShape(currentShapeId);
        kernel.releaseShape(toolShapeId);
        currentShapeId = nextId;
        bodyCount += 1;
      }
    }

    if (currentShapeId === null) {
      return null;
    }

    const exportedStep = kernel.exportStep(currentShapeId);
    const stepSolidCount = countStepSolidBodies(exportedStep);
    return {
      shapeId: currentShapeId,
      bodyCount: stepSolidCount > 0 ? stepSolidCount : bodyCount,
    };
  } catch (error) {
    if (currentShapeId !== null) {
      kernel.releaseShape(currentShapeId);
    }
    throw error;
  }
}

function aabbOverlaps(a, b, tol = AABB_OVERLAP_TOL_MM) {
  return (
    a.min[0] <= b.max[0] + tol &&
    a.max[0] >= b.min[0] - tol &&
    a.min[1] <= b.max[1] + tol &&
    a.max[1] >= b.min[1] - tol &&
    a.min[2] <= b.max[2] + tol &&
    a.max[2] >= b.min[2] - tol
  );
}

function computeThroughAllSpans(kernel, activeBodies, planeOrigin, planeNormal) {
  if (activeBodies.length === 0) {
    return { pos: 100, neg: 100 };
  }
  let minProj = Number.POSITIVE_INFINITY;
  let maxProj = Number.NEGATIVE_INFINITY;
  for (const bodyId of activeBodies) {
    const bb = kernel.getBoundingBox(bodyId);
    const xs = [bb.min[0], bb.max[0]];
    const ys = [bb.min[1], bb.max[1]];
    const zs = [bb.min[2], bb.max[2]];
    for (const x of xs) {
      for (const y of ys) {
        for (const z of zs) {
          const proj =
            (x - planeOrigin[0]) * planeNormal[0] +
            (y - planeOrigin[1]) * planeNormal[1] +
            (z - planeOrigin[2]) * planeNormal[2];
          if (proj < minProj) minProj = proj;
          if (proj > maxProj) maxProj = proj;
        }
      }
    }
  }
  const pos = Math.max(maxProj, 0) + THROUGH_ALL_MARGIN_MM;
  const neg = Math.max(-minProj, 0) + THROUGH_ALL_MARGIN_MM;
  return { pos, neg };
}

function clampCircularInwardTaperDistance(region, signedDistMm, taperRad) {
  if (
    region === null ||
    region === undefined ||
    !Number.isFinite(taperRad) ||
    taperRad >= -1e-9 ||
    !Number.isFinite(signedDistMm) ||
    Math.abs(signedDistMm) <= 1e-7
  ) {
    return signedDistMm;
  }
  if (
    region.holeLoops.length === 0 &&
    region.outerLoop.segments.length === 1 &&
    region.outerLoop.segments[0].kind === 'circle'
  ) {
    const radius = region.outerLoop.segments[0].radius;
    const tanAlpha = Math.tan(Math.abs(taperRad));
    if (Number.isFinite(radius) && radius > 1e-7 && Number.isFinite(tanAlpha) && tanAlpha > 1e-9) {
      const apexHeight = radius / tanAlpha;
      if (Math.abs(signedDistMm) >= apexHeight * (1 - 1e-5)) {
        // Truncate strictly 1e-4 before the singular zero-radius apex: top radius = 1e-4 * R,
        // missing tip volume fraction = (1e-4)^3 = 1e-12 << 1e-5, preserving valid watertight B-Rep.
        return Math.sign(signedDistMm) * apexHeight * (1 - 1e-4);
      }
    }
  }
  return signedDistMm;
}

function point2DTo3DOnFrame(frame, pt2) {
  return [
    frame.origin[0] + pt2[0] * frame.xAxis[0] + pt2[1] * frame.yAxis[0],
    frame.origin[1] + pt2[0] * frame.xAxis[1] + pt2[1] * frame.yAxis[1],
    frame.origin[2] + pt2[0] * frame.xAxis[2] + pt2[1] * frame.yAxis[2],
  ];
}

function makeShiftedFrame(frame, distAlongNormalMm) {
  const n = frame.normal;
  return {
    origin: [
      frame.origin[0] + n[0] * distAlongNormalMm,
      frame.origin[1] + n[1] * distAlongNormalMm,
      frame.origin[2] + n[2] * distAlongNormalMm,
    ],
    xAxis: frame.xAxis,
    yAxis: frame.yAxis,
    normal: frame.normal,
  };
}

function lineDirAndOutwardNormal(seg) {
  const dx = seg.end[0] - seg.start[0];
  const dy = seg.end[1] - seg.start[1];
  const len = Math.hypot(dx, dy);
  if (len <= 1e-12) return null;
  const tx = dx / len;
  const ty = dy / len;
  // For CCW outer loop, outward normal is right-hand perpendicular [ty, -tx]
  return { tx, ty, nx: ty, ny: -tx, len };
}

function intersectOffsetLines(a, b, s) {
  const d1 = lineDirAndOutwardNormal(a);
  const d2 = lineDirAndOutwardNormal(b);
  if (d1 === null || d2 === null) return null;
  const c1 = d1.nx * a.start[0] + d1.ny * a.start[1] + s;
  const c2 = d2.nx * b.start[0] + d2.ny * b.start[1] + s;
  const det = d1.nx * d2.ny - d1.ny * d2.nx;
  if (Math.abs(det) <= 1e-10) {
    // Nearly collinear: shift shared endpoint along averaged normal
    const mx = 0.5 * (d1.nx + d2.nx);
    const my = 0.5 * (d1.ny + d2.ny);
    const ml = Math.hypot(mx, my);
    if (ml <= 1e-12) return [a.end[0] + s * d1.nx, a.end[1] + s * d1.ny];
    return [a.end[0] + (s * mx) / ml, a.end[1] + (s * my) / ml];
  }
  return [(c1 * d2.ny - c2 * d1.ny) / det, (d1.nx * c2 - d2.nx * c1) / det];
}

function intersectOffsetLineAndCircle(lineSeg, arcSeg, s, origCorner) {
  const d = lineDirAndOutwardNormal(lineSeg);
  if (d === null) return null;
  const rNew = arcSeg.sweepAngle > 0 ? arcSeg.radius + s : arcSeg.radius - s;
  if (rNew <= 1e-7) return [arcSeg.center[0], arcSeg.center[1]];
  // Signed distance from arc center to shifted line
  const cLine = d.nx * lineSeg.start[0] + d.ny * lineSeg.start[1] + s;
  const signedDist = d.nx * arcSeg.center[0] + d.ny * arcSeg.center[1] - cLine;
  const projX = arcSeg.center[0] - signedDist * d.nx;
  const projY = arcSeg.center[1] - signedDist * d.ny;
  const disc = rNew * rNew - signedDist * signedDist;
  if (disc <= 1e-10) {
    // Tangent junction (exact!)
    return [projX, projY];
  }
  const h = Math.sqrt(disc);
  const p1 = [projX + h * d.tx, projY + h * d.ty];
  const p2 = [projX - h * d.tx, projY - h * d.ty];
  const d1 = Math.hypot(p1[0] - origCorner[0], p1[1] - origCorner[1]);
  const d2 = Math.hypot(p2[0] - origCorner[0], p2[1] - origCorner[1]);
  return d1 <= d2 ? p1 : p2;
}

function intersectOffsetCircles(arcA, arcB, s, origCorner) {
  const rA = arcA.sweepAngle > 0 ? arcA.radius + s : arcA.radius - s;
  const rB = arcB.sweepAngle > 0 ? arcB.radius + s : arcB.radius - s;
  const dx = arcB.center[0] - arcA.center[0];
  const dy = arcB.center[1] - arcA.center[1];
  const dist = Math.hypot(dx, dy);
  if (dist <= 1e-12 || rA <= 1e-7 || rB <= 1e-7) return null;
  const a = (rA * rA - rB * rB + dist * dist) / (2 * dist);
  const hSq = Math.max(0, rA * rA - a * a);
  const h = Math.sqrt(hSq);
  const mx = arcA.center[0] + (a * dx) / dist;
  const my = arcA.center[1] + (a * dy) / dist;
  const p1 = [mx + (h * -dy) / dist, my + (h * dx) / dist];
  const p2 = [mx - (h * -dy) / dist, my - (h * dx) / dist];
  if (s > 0 && arcA.sweepAngle > 0 && arcB.sweepAngle > 0 && h > 1e-7) {
    // For CCW convex-to-convex outward offset, the outer boundary intersection lies to the right of (centerA -> centerB)
    const c1 = (p1[0] - arcA.center[0]) * dy - (p1[1] - arcA.center[1]) * dx;
    return c1 >= 0 ? p1 : p2;
  }
  const d1 = Math.hypot(p1[0] - origCorner[0], p1[1] - origCorner[1]);
  const d2 = Math.hypot(p2[0] - origCorner[0], p2[1] - origCorner[1]);
  return d1 <= d2 ? p1 : p2;
}

function normalizeAngleDiffSigned(startAng, endAng, wantPositive) {
  const twoPi = 2 * Math.PI;
  let diff = (endAng - startAng) % twoPi;
  if (wantPositive) {
    if (diff <= 0) diff += twoPi;
  } else {
    if (diff >= 0) diff -= twoPi;
  }
  return diff;
}

function buildOffsetRegionFromSegments(segments, s, dropThreshold = 1e-5) {
  // Filter out arcs whose offset radius collapses to <= dropThreshold
  const active = [];
  for (const seg of segments) {
    if (seg.kind === 'arc') {
      const rNew = seg.sweepAngle > 0 ? seg.radius + s : seg.radius - s;
      if (rNew <= dropThreshold) {
        continue;
      }
    }
    active.push(seg);
  }
  if (active.length < 2) return null;

  const n = active.length;
  const corners = new Array(n);
  for (let i = 0; i < n; i += 1) {
    const prev = active[(i - 1 + n) % n];
    const curr = active[i];
    const origCorner = curr.start;
    let pt = null;
    if (prev.kind === 'line' && curr.kind === 'line') {
      pt = intersectOffsetLines(prev, curr, s);
    } else if (prev.kind === 'line' && curr.kind === 'arc') {
      pt = intersectOffsetLineAndCircle(prev, curr, s, origCorner);
    } else if (prev.kind === 'arc' && curr.kind === 'line') {
      pt = intersectOffsetLineAndCircle(curr, prev, s, origCorner);
    } else if (prev.kind === 'arc' && curr.kind === 'arc') {
      pt = intersectOffsetCircles(prev, curr, s, origCorner);
    }
    if (pt === null || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
      return null;
    }
    corners[i] = pt;
  }

  // Verify no line edge inverted (reversed direction) and drop collapsed short edges
  const outSegs = [];
  const collapsedLineIndices = [];
  for (let i = 0; i < n; i += 1) {
    const seg = active[i];
    const p0 = corners[i];
    const p1 = corners[(i + 1) % n];
    if (seg.kind === 'line') {
      const dOrig = lineDirAndOutwardNormal(seg);
      if (dOrig === null) continue;
      const projLen = (p1[0] - p0[0]) * dOrig.tx + (p1[1] - p0[1]) * dOrig.ty;
      if (projLen < -1e-4) {
        return { inverted: true, segments: [] };
      }
      if (projLen <= dropThreshold) {
        collapsedLineIndices.push(i);
        continue;
      }
      outSegs.push({
        kind: 'line',
        sourceEntityId: seg.sourceEntityId,
        start: p0,
        end: p1,
      });
    } else if (seg.kind === 'arc') {
      const rNew = seg.sweepAngle > 0 ? seg.radius + s : seg.radius - s;
      const sa = Math.atan2(p0[1] - seg.center[1], p0[0] - seg.center[0]);
      const ea = Math.atan2(p1[1] - seg.center[1], p1[0] - seg.center[0]);
      const sweep = normalizeAngleDiffSigned(sa, ea, seg.sweepAngle > 0);
      if (Math.abs(sweep) <= 1e-6 || rNew * Math.abs(sweep) <= dropThreshold) {
        collapsedLineIndices.push(i);
        continue;
      }
      const midAng = sa + 0.5 * sweep;
      outSegs.push({
        kind: 'arc',
        sourceEntityId: seg.sourceEntityId,
        center: seg.center,
        radius: rNew,
        start: p0,
        mid: [seg.center[0] + rNew * Math.cos(midAng), seg.center[1] + rNew * Math.sin(midAng)],
        end: p1,
        startAngle: sa,
        sweepAngle: sweep,
      });
    }
  }

  // If any line collapsed to <= dropThreshold, rebuild corners strictly over surviving primitives
  if (collapsedLineIndices.length > 0) {
    const survivingSrc = active.filter((_, idx) => !collapsedLineIndices.includes(idx));
    if (survivingSrc.length < 2) return null;
    return buildOffsetRegionFromSegments(survivingSrc, s, dropThreshold);
  }

  if (outSegs.length < 2) return null;
  // Compute signed area (approximate with arc chords/sectors) & bbox
  let area2 = 0;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const seg of outSegs) {
    area2 += seg.start[0] * seg.end[1] - seg.end[0] * seg.start[1];
    for (const p of seg.kind === 'arc' ? [seg.start, seg.mid, seg.end] : [seg.start, seg.end]) {
      if (p[0] < minX) minX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] > maxY) maxY = p[1];
    }
    if (seg.kind === 'arc') {
      const r = seg.radius;
      const sw = seg.sweepAngle;
      area2 += r * r * (sw - Math.sin(sw));
    }
  }
  const signedArea = 0.5 * area2;
  if (!(signedArea > 1e-6)) return null;
  return {
    inverted: false,
    segments: outSegs,
    region: {
      id: 'taper_slice',
      outerLoop: {
        id: 'taper_slice_outer',
        segments: outSegs,
        signedArea,
        boundingBox2D: { min: [minX, minY], max: [maxX, maxY] },
      },
      holeLoops: [],
      area: signedArea,
      depth: 0,
    },
  };
}

function hasArcCollapseBeforeOffset(region, targetOffset) {
  if (
    region === null ||
    region === undefined ||
    region.holeLoops.length > 0 ||
    !Number.isFinite(targetOffset) ||
    Math.abs(targetOffset) <= 1e-7
  ) {
    return false;
  }
  for (const seg of region.outerLoop.segments) {
    if (seg.kind !== 'arc') continue;
    if (seg.sweepAngle > 0 && targetOffset < 0 && -targetOffset >= seg.radius - 1e-4) {
      return true;
    }
    if (seg.sweepAngle < 0 && targetOffset > 0 && targetOffset >= seg.radius - 1e-4) {
      return true;
    }
  }
  return false;
}

function findNextOffsetCollapseStep(segments, remSignedOffset) {
  const absRem = Math.abs(remSignedOffset);
  const sign = Math.sign(remSignedOffset);
  let best = absRem;

  // 1. Shrinking arc collapse events
  for (const seg of segments) {
    if (seg.kind === 'arc') {
      const shrinking = (seg.sweepAngle > 0 && sign < 0) || (seg.sweepAngle < 0 && sign > 0);
      if (shrinking && seg.radius > 1e-6 && seg.radius < best) {
        best = seg.radius;
      }
    }
  }

  // 2. Analytic line-edge collapse events for line-line-line triples
  const n = segments.length;
  for (let i = 0; i < n; i += 1) {
    const prev = segments[(i - 1 + n) % n];
    const curr = segments[i];
    const next = segments[(i + 1) % n];
    if (prev.kind !== 'line' || curr.kind !== 'line' || next.kind !== 'line') continue;
    const dCurr = lineDirAndOutwardNormal(curr);
    if (dCurr === null) continue;
    const p0a = intersectOffsetLines(prev, curr, 0);
    const p0b = intersectOffsetLines(prev, curr, sign);
    const p1a = intersectOffsetLines(curr, next, 0);
    const p1b = intersectOffsetLines(curr, next, sign);
    if (p0a === null || p0b === null || p1a === null || p1b === null) continue;
    const v0x = p0b[0] - p0a[0];
    const v0y = p0b[1] - p0a[1];
    const v1x = p1b[0] - p1a[0];
    const v1y = p1b[1] - p1a[1];
    const rate = (v1x - v0x) * dCurr.tx + (v1y - v0y) * dCurr.ty;
    if (rate < -1e-9) {
      const sHit = -dCurr.len / rate;
      if (sHit > 1e-7 && sHit < best) {
        best = sHit;
      }
    }
  }

  // 3. Verify no inversion before `best`; if inverted (e.g., line-arc corner collapse), bisect to exact event.
  // Note: `probe === null` at exact analytic `best` means complete apex collapse — do not bisect below apex!
  const probe = buildOffsetRegionFromSegments(segments, sign * best, 1e-6);
  if (probe === null || !probe.inverted) {
    return best;
  }
  let lo = 0;
  let hi = best;
  for (let it = 0; it < 44; it += 1) {
    const mid = 0.5 * (lo + hi);
    const res = buildOffsetRegionFromSegments(segments, sign * mid, 1e-6);
    if (res !== null && !res.inverted) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo > 1e-6 ? lo : best;
}

function extrudeTaperedEllipseLoft(kernel, frame, ellipseSeg, signedDistMm, taperRad) {
  const targetOffset = Math.abs(signedDistMm) * Math.tan(taperRad);
  const a = ellipseSeg.majorRadius;
  const b = ellipseSeg.minorRadius;
  // Minimum radius of curvature of ellipse is b^2 / a; reject inward offsets exceeding evolute cusp
  if (targetOffset < 0 && -targetOffset >= (b * b) / a - 1e-4) {
    return null;
  }
  const [ux, uy] = ellipseSeg.majorAxisDir;
  const vx = ellipseSeg.ccw ? -uy : uy;
  const vy = ellipseSeg.ccw ? ux : -ux;
  const N = 128;
  const M = 8;
  const wires = [];
  let solid = null;
  try {
    for (let m = 0; m <= M; m += 1) {
      const frac = m / M;
      const off = targetOffset * frac;
      const secFrame = makeShiftedFrame(frame, signedDistMm * frac);
      const pts = [];
      for (let i = 0; i < N; i += 1) {
        const th = (2 * Math.PI * i) / N;
        const c = Math.cos(th);
        const s = Math.sin(th);
        const lu = a * c;
        const lv = b * s;
        // Outward unit normal in local (u, v): proportional to (b*cos(th), a*sin(th))
        const nu0 = b * c;
        const nv0 = a * s;
        const nLen = Math.hypot(nu0, nv0);
        const luOff = lu + (off * nu0) / nLen;
        const lvOff = lv + (off * nv0) / nLen;
        const pt2 = [
          ellipseSeg.center[0] + luOff * ux + lvOff * vx,
          ellipseSeg.center[1] + luOff * uy + lvOff * vy,
        ];
        pts.push(point2DTo3DOnFrame(secFrame, pt2));
      }
      wires.push(kernel.createBSplineWireShape(pts, true));
    }
    solid = kernel.loftWiresShape(wires, { isSolid: true, ruled: true });
    if (kernel.isValidShape(solid) && kernel.getVolume(solid) > 1e-9) {
      const out = solid;
      solid = null;
      return out;
    }
    return null;
  } catch {
    return null;
  } finally {
    if (solid !== null) kernel.releaseShape(solid);
    for (const w of wires) {
      kernel.releaseShape(w);
    }
  }
}

function extrudeTaperedByOffsetSlices(kernel, baseFrame, region, signedDistMm, taperRad) {
  if (
    baseFrame === null ||
    baseFrame === undefined ||
    region === null ||
    region === undefined ||
    region.holeLoops.length > 0
  ) {
    return null;
  }
  const initSegs = region.outerLoop.segments;
  if (initSegs.length === 1 && initSegs[0].kind === 'ellipse') {
    return extrudeTaperedEllipseLoft(kernel, baseFrame, initSegs[0], signedDistMm, taperRad);
  }
  if (!initSegs.every((s) => s.kind === 'line' || s.kind === 'arc')) {
    return null;
  }

  const tanAlpha = Math.tan(taperRad);
  const absTan = Math.abs(tanAlpha);
  if (!Number.isFinite(absTan) || absTan <= 1e-9) {
    return null;
  }
  const distSign = Math.sign(signedDistMm);
  const offSign = Math.sign(tanAlpha);
  let remOffset = Math.abs(signedDistMm) * absTan;
  let curZ = 0;
  let curSegs = initSegs;
  let curRegion = region;
  const slices = [];

  try {
    for (let step = 0; step < 32 && remOffset > 1e-6; step += 1) {
      const sStep = findNextOffsetCollapseStep(curSegs, offSign * remOffset);
      if (!(sStep > 1e-6)) {
        break;
      }
      const hitsEvent = sStep < remOffset - 1e-6;
      const nextProbe = buildOffsetRegionFromSegments(curSegs, offSign * sStep, 1e-4);
      const isTerminalApex = nextProbe === null || nextProbe.inverted || nextProbe.segments.length < 3;
      // Back off slightly before singular zero-radius/apex collapse so OCCT draftPrismShape builds exact analytical faces
      const effectiveStep = isTerminalApex
        ? sStep * (1 - 1e-4)
        : hitsEvent
          ? sStep * (1 - 1e-5)
          : sStep;
      const dzAbs = effectiveStep / absTan;
      const dzSigned = distSign * dzAbs;
      const sliceFrame = makeShiftedFrame(baseFrame, curZ);

      let sliceFace = null;
      let sliceSolid = null;
      try {
        sliceFace = kernel.createPlanarFaceFromProfile(sliceFrame, curRegion, PROFILE_WIRE_TOL_MM);
        const vec = [
          sliceFrame.normal[0] * dzSigned,
          sliceFrame.normal[1] * dzSigned,
          sliceFrame.normal[2] * dzSigned,
        ];
        try {
          sliceSolid = kernel.draftPrismShape(sliceFace, vec, -taperRad);
        } catch {
          sliceSolid = null;
        }
        if (sliceSolid === null || !kernel.isValidShape(sliceSolid) || kernel.getVolume(sliceSolid) <= 1e-9) {
          if (sliceSolid !== null) {
            kernel.releaseShape(sliceSolid);
            sliceSolid = null;
          }
          // Ruled solid loft fallback between bottom and offset top planar faces
          const topProbe = buildOffsetRegionFromSegments(curSegs, offSign * effectiveStep, 1e-6);
          if (topProbe !== null && !topProbe.inverted && topProbe.region !== undefined) {
            const topFrame = makeShiftedFrame(baseFrame, curZ + dzSigned);
            const topFace = kernel.createPlanarFaceFromProfile(topFrame, topProbe.region, PROFILE_WIRE_TOL_MM);
            try {
              sliceSolid = kernel.loftWiresShape([sliceFace, topFace], { isSolid: true, ruled: true });
            } catch {
              sliceSolid = null;
            } finally {
              kernel.releaseShape(topFace);
            }
          }
        }
        if (sliceSolid === null || !kernel.isValidShape(sliceSolid) || kernel.getVolume(sliceSolid) <= 1e-9) {
          if (sliceSolid !== null) {
            kernel.releaseShape(sliceSolid);
          }
          return null;
        }
        slices.push(sliceSolid);
        sliceSolid = null;
      } finally {
        if (sliceSolid !== null) kernel.releaseShape(sliceSolid);
        if (sliceFace !== null) kernel.releaseShape(sliceFace);
      }

      curZ += dzSigned;
      remOffset -= effectiveStep;
      if (isTerminalApex || remOffset <= 1e-6) {
        break;
      }
      curSegs = nextProbe.segments;
      curRegion = nextProbe.region;
    }

    if (slices.length === 0) return null;
    if (slices.length === 1) {
      const out = slices[0];
      slices.length = 0;
      return out;
    }
    const fused = robustBooleanFuse(kernel, slices);
    if (kernel.isValidShape(fused) && kernel.getVolume(fused) > 1e-9) {
      return fused;
    }
    kernel.releaseShape(fused);
    return null;
  } finally {
    for (const s of slices) {
      kernel.releaseShape(s);
    }
  }
}

function cleanSimplePolygonPts(rawPts) {
  let pts = [];
  for (const p of rawPts) {
    if (
      pts.length === 0 ||
      Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) > 1e-6
    ) {
      pts.push(p);
    }
  }
  while (
    pts.length > 2 &&
    Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) <= 1e-6
  ) {
    pts.pop();
  }
  let changed = true;
  while (changed && pts.length >= 3) {
    changed = false;
    const next = [];
    for (let i = 0; i < pts.length; i += 1) {
      const prev = pts[(i - 1 + pts.length) % pts.length];
      const curr = pts[i];
      const nxt = pts[(i + 1) % pts.length];
      const d1x = curr[0] - prev[0];
      const d1y = curr[1] - prev[1];
      const d2x = nxt[0] - curr[0];
      const d2y = nxt[1] - curr[1];
      const l1 = Math.hypot(d1x, d1y);
      const l2 = Math.hypot(d2x, d2y);
      if (l1 <= 1e-6 || l2 <= 1e-6) {
        changed = true;
        continue;
      }
      const cross = (d1x * d2y - d1y * d2x) / (l1 * l2);
      const dot = (d1x * d2x + d1y * d2y) / (l1 * l2);
      if (Math.abs(cross) < 1e-5 && (dot > 0.999 || dot < -0.999)) {
        changed = true;
        continue;
      }
      next.push(curr);
    }
    pts = next;
  }
  if (pts.length < 3) return null;
  let area2 = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  return area2 > 1e-5 ? pts : null;
}

function computePolygonMiterVelocities(pts) {
  const n = pts.length;
  const edges = [];
  for (let i = 0; i < n; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    edges.push({ a, b, tx: dx / len, ty: dy / len, inx: -dy / len, iny: dx / len, len });
  }
  const vels = [];
  const isReflex = [];
  for (let i = 0; i < n; i += 1) {
    const ePrev = edges[(i - 1 + n) % n];
    const eCurr = edges[i];
    const cross = ePrev.tx * eCurr.ty - ePrev.ty * eCurr.tx;
    isReflex.push(cross < -1e-6);
    const det = ePrev.inx * eCurr.iny - ePrev.iny * eCurr.inx;
    if (Math.abs(det) <= 1e-9) {
      vels.push([eCurr.inx, eCurr.iny]);
    } else {
      vels.push([(eCurr.iny - ePrev.iny) / det, (ePrev.inx - eCurr.inx) / det]);
    }
  }
  return { edges, vels, isReflex };
}

function findNextPolygonSkeletonEvent(pts, remOff) {
  const n = pts.length;
  const { edges, vels, isReflex } = computePolygonMiterVelocities(pts);
  let bestS = remOff;
  let eventType = 'finish';
  let splitInfo = null;

  for (let i = 0; i < n; i += 1) {
    const e = edges[i];
    const v0 = vels[i];
    const v1 = vels[(i + 1) % n];
    const rate = (v1[0] - v0[0]) * e.tx + (v1[1] - v0[1]) * e.ty;
    if (rate < -1e-9) {
      const sHit = -e.len / rate;
      if (sHit > 1e-7 && sHit < bestS - 1e-7) {
        bestS = sHit;
        eventType = 'edge';
        splitInfo = null;
      }
    }
  }

  for (let k = 0; k < n; k += 1) {
    if (!isReflex[k]) continue;
    const vk = pts[k];
    const uk = vels[k];
    for (let j = 0; j < n; j += 1) {
      if (j === k || j === (k - 1 + n) % n || (j + 1) % n === k) continue;
      const e = edges[j];
      const c0 = e.inx * e.a[0] + e.iny * e.a[1];
      const d0 = e.inx * vk[0] + e.iny * vk[1] - c0;
      if (d0 <= 1e-7) continue;
      const denom = 1 - (e.inx * uk[0] + e.iny * uk[1]);
      if (denom <= 1e-9) continue;
      const sHit = d0 / denom;
      if (sHit <= 1e-7 || sHit >= bestS - 1e-7) continue;
      const hit = [vk[0] + sHit * uk[0], vk[1] + sHit * uk[1]];
      const aj = [pts[j][0] + sHit * vels[j][0], pts[j][1] + sHit * vels[j][1]];
      const bj = [
        pts[(j + 1) % n][0] + sHit * vels[(j + 1) % n][0],
        pts[(j + 1) % n][1] + sHit * vels[(j + 1) % n][1],
      ];
      const segLen = (bj[0] - aj[0]) * e.tx + (bj[1] - aj[1]) * e.ty;
      const proj = (hit[0] - aj[0]) * e.tx + (hit[1] - aj[1]) * e.ty;
      if (segLen > 1e-6 && proj >= -1e-4 && proj <= segLen + 1e-4) {
        bestS = sHit;
        eventType = 'split';
        splitInfo = { k, j };
      }
    }
  }
  return { bestS, eventType, splitInfo, vels };
}

function extrudeTaperedPolygonStraightSkeleton(kernel, baseFrame, region, signedDistMm, taperRad) {
  if (
    baseFrame === null ||
    baseFrame === undefined ||
    region === null ||
    region === undefined ||
    region.holeLoops.length > 0 ||
    !(taperRad < -1e-9)
  ) {
    return null;
  }
  const initSegs = region.outerLoop.segments;
  if (initSegs.length < 3 || !initSegs.every((s) => s.kind === 'line')) {
    return null;
  }
  const initPts = cleanSimplePolygonPts(initSegs.map((s) => s.start));
  if (initPts === null) return null;

  const tanAbs = Math.tan(Math.abs(taperRad));
  if (!Number.isFinite(tanAbs) || tanAbs <= 1e-9) return null;
  const distSign = Math.sign(signedDistMm);
  const totalOff = Math.abs(signedDistMm) * tanAbs;
  const queue = [{ pts: initPts, z: 0, remOff: totalOff }];
  const slices = [];

  try {
    for (let iter = 0; iter < 64 && queue.length > 0; iter += 1) {
      const { pts, z, remOff } = queue.shift();
      if (remOff <= 1e-6) continue;
      const { bestS, eventType, splitInfo, vels } = findNextPolygonSkeletonEvent(pts, remOff);
      if (!(bestS > 1e-7)) continue;

      const dz = bestS / tanAbs;
      const effS = eventType === 'finish' ? bestS : bestS * (1 - 1e-6);
      const effDzSigned = distSign * (effS / tanAbs);
      const sliceFrame = makeShiftedFrame(baseFrame, z);
      const sliceRegion = buildPolygonProfileRegion(pts);

      let sliceFace = null;
      let sliceSolid = null;
      try {
        sliceFace = kernel.createPlanarFaceFromProfile(sliceFrame, sliceRegion, PROFILE_WIRE_TOL_MM);
        const vec = [
          sliceFrame.normal[0] * effDzSigned,
          sliceFrame.normal[1] * effDzSigned,
          sliceFrame.normal[2] * effDzSigned,
        ];
        sliceSolid = kernel.draftPrismShape(sliceFace, vec, -taperRad);
        if (!kernel.isValidShape(sliceSolid) || kernel.getVolume(sliceSolid) <= 1e-9) {
          return null;
        }
        slices.push(sliceSolid);
        sliceSolid = null;
      } catch {
        return null;
      } finally {
        if (sliceSolid !== null) kernel.releaseShape(sliceSolid);
        if (sliceFace !== null) kernel.releaseShape(sliceFace);
      }

      if (eventType === 'finish') continue;
      const shifted = pts.map((p, idx) => [p[0] + bestS * vels[idx][0], p[1] + bestS * vels[idx][1]]);
      const nextZ = z + distSign * dz;
      const nextRem = remOff - bestS;
      if (eventType === 'split' && splitInfo !== null) {
        const { k, j } = splitInfo;
        const m = shifted.length;
        const hitPt = shifted[k];
        const loopA = [];
        for (let idx = k; ; idx = (idx + 1) % m) {
          loopA.push(shifted[idx]);
          if (idx === j) break;
        }
        const loopB = [hitPt];
        for (let idx = (j + 1) % m; idx !== k; idx = (idx + 1) % m) {
          loopB.push(shifted[idx]);
        }
        const cA = cleanSimplePolygonPts(loopA);
        const cB = cleanSimplePolygonPts(loopB);
        if (cA !== null) queue.push({ pts: cA, z: nextZ, remOff: nextRem });
        if (cB !== null) queue.push({ pts: cB, z: nextZ, remOff: nextRem });
      } else {
        const cNext = cleanSimplePolygonPts(shifted);
        if (cNext !== null) queue.push({ pts: cNext, z: nextZ, remOff: nextRem });
      }
    }

    if (slices.length === 0) return null;
    if (slices.length === 1) {
      const out = slices[0];
      slices.length = 0;
      return out;
    }
    const fused = robustBooleanFuse(kernel, slices);
    if (kernel.isValidShape(fused) && kernel.getVolume(fused) > 1e-9) {
      return fused;
    }
    kernel.releaseShape(fused);
    return null;
  } finally {
    for (const s of slices) {
      kernel.releaseShape(s);
    }
  }
}

function segmentOutwardUnitNormal(seg, atStart) {
  if (seg.kind === 'line') {
    const d = lineDirAndOutwardNormal(seg);
    return d !== null ? [d.nx, d.ny] : null;
  }
  if (seg.kind === 'arc') {
    const pt = atStart ? seg.start : seg.end;
    const rx = (pt[0] - seg.center[0]) / seg.radius;
    const ry = (pt[1] - seg.center[1]) / seg.radius;
    return seg.sweepAngle > 0 ? [rx, ry] : [-rx, -ry];
  }
  return null;
}

function hasReflexLineConcaveArcCorner(region, taperRad) {
  if (
    region === null ||
    region === undefined ||
    region.holeLoops.length > 0 ||
    !(taperRad > 1e-9)
  ) {
    return false;
  }
  const segs = region.outerLoop.segments;
  if (segs.length < 2 || !segs.every((s) => s.kind === 'line' || s.kind === 'arc')) {
    return false;
  }
  const n = segs.length;
  for (let i = 0; i < n; i += 1) {
    const prev = segs[(i - 1 + n) % n];
    const curr = segs[i];
    const isLineConcaveArc =
      (prev.kind === 'line' && curr.kind === 'arc' && curr.sweepAngle < 0) ||
      (prev.kind === 'arc' && prev.sweepAngle < 0 && curr.kind === 'line');
    if (!isLineConcaveArc) continue;
    const n1 = segmentOutwardUnitNormal(prev, false);
    const n2 = segmentOutwardUnitNormal(curr, true);
    if (n1 === null || n2 === null) continue;
    const cross = n1[0] * n2[1] - n1[1] * n2[0];
    if (cross > 1e-4) {
      return true;
    }
  }
  return false;
}

function extrudeTaperedRollingBallOutward(kernel, baseFrame, region, signedDistMm, taperRad) {
  if (!hasReflexLineConcaveArcCorner(region, taperRad) || baseFrame === null || baseFrame === undefined) {
    return null;
  }
  const initSegs = region.outerLoop.segments;
  const tanAlpha = Math.tan(taperRad);
  if (!Number.isFinite(tanAlpha) || tanAlpha <= 1e-9) return null;
  const absDist = Math.abs(signedDistMm);
  const distSign = Math.sign(signedDistMm);
  const totalOff = absDist * tanAlpha;
  if (!(totalOff > 1e-4)) return null;

  // Insert zero-initial-radius rolling-ball convex arcs at each non-tangent line <-> concave-arc corner
  const aug = [];
  const n = initSegs.length;
  for (let i = 0; i < n; i += 1) {
    const prev = initSegs[(i - 1 + n) % n];
    const curr = initSegs[i];
    const isLineConcaveArc =
      (prev.kind === 'line' && curr.kind === 'arc' && curr.sweepAngle < 0) ||
      (prev.kind === 'arc' && prev.sweepAngle < 0 && curr.kind === 'line');
    if (isLineConcaveArc) {
      const n1 = segmentOutwardUnitNormal(prev, false);
      const n2 = segmentOutwardUnitNormal(curr, true);
      if (n1 !== null && n2 !== null && n1[0] * n2[1] - n1[1] * n2[0] > 1e-4) {
        const sa = Math.atan2(n1[1], n1[0]);
        let ea = Math.atan2(n2[1], n2[0]);
        while (ea <= sa) ea += 2 * Math.PI;
        aug.push({
          kind: 'arc',
          sourceEntityId: `rb_corner_${i}`,
          center: curr.start,
          radius: 0,
          start: curr.start,
          mid: curr.start,
          end: curr.start,
          startAngle: sa,
          sweepAngle: ea - sa,
        });
      }
    }
    aug.push(curr);
  }

  // Collect ascending concave-arc collapse offsets strictly inside (s0, totalOff)
  const s0 = 1e-5;
  const z0 = s0 / tanAlpha;
  const events = [];
  for (const seg of initSegs) {
    if (seg.kind === 'arc' && seg.sweepAngle < 0 && seg.radius > s0 * 2 && seg.radius < totalOff - 1e-5) {
      events.push(seg.radius);
    }
  }
  events.sort((a, b) => a - b);

  const pieces = [];
  try {
    // Micro-cap [0, distSign * z0] using original profile so twoSides/symmetric join cleanly on z=0
    const baseFace = kernel.createPlanarFaceFromProfile(baseFrame, region, PROFILE_WIRE_TOL_MM);
    try {
      const capSolid = kernel.extrudeShape(baseFace, [
        baseFrame.normal[0] * (distSign * z0),
        baseFrame.normal[1] * (distSign * z0),
        baseFrame.normal[2] * (distSign * z0),
      ]);
      pieces.push(capSolid);
    } finally {
      kernel.releaseShape(baseFace);
    }

    const bounds = [s0, ...events, totalOff];
    let prevZ = distSign * z0;
    for (let bi = 0; bi < bounds.length - 1; bi += 1) {
      const sA = bounds[bi];
      const sB = bounds[bi + 1];
      if (sB - sA <= 1e-6) continue;
      const isCollapseEnd = bi + 1 < bounds.length - 1;
      const sAUse = sA;
      const sBUse = isCollapseEnd ? sB * (1 - 1e-5) : sB;
      const zA = prevZ;
      const zB = distSign * (sBUse / tanAlpha);
      prevZ = zB;

      const probeA = buildOffsetRegionFromSegments(aug, sAUse, 1e-6);
      const probeB = buildOffsetRegionFromSegments(aug, sBUse, 1e-6);
      if (
        probeA === null ||
        probeA.inverted ||
        probeA.region === undefined ||
        probeB === null ||
        probeB.inverted ||
        probeB.region === undefined
      ) {
        return null;
      }

      let fA = null;
      let fB = null;
      let loftSolid = null;
      try {
        fA = kernel.createPlanarFaceFromProfile(makeShiftedFrame(baseFrame, zA), probeA.region, PROFILE_WIRE_TOL_MM);
        if (!isCollapseEnd && !hasArcCollapseBeforeOffset(probeA.region, sBUse - sAUse)) {
          const dzSlice = zB - zA;
          try {
            loftSolid = kernel.draftPrismShape(
              fA,
              [
                baseFrame.normal[0] * dzSlice,
                baseFrame.normal[1] * dzSlice,
                baseFrame.normal[2] * dzSlice,
              ],
              -taperRad,
            );
          } catch {
            loftSolid = null;
          }
          if (loftSolid !== null && (!kernel.isValidShape(loftSolid) || kernel.getVolume(loftSolid) <= 1e-9)) {
            kernel.releaseShape(loftSolid);
            loftSolid = null;
          }
        }
        if (loftSolid === null) {
          fB = kernel.createPlanarFaceFromProfile(makeShiftedFrame(baseFrame, zB), probeB.region, PROFILE_WIRE_TOL_MM);
          loftSolid = kernel.loftWiresShape([fA, fB], { isSolid: true, ruled: true });
        }
        if (!kernel.isValidShape(loftSolid) || kernel.getVolume(loftSolid) <= 1e-9) {
          return null;
        }
        pieces.push(loftSolid);
        loftSolid = null;
      } catch {
        return null;
      } finally {
        if (loftSolid !== null) kernel.releaseShape(loftSolid);
        if (fB !== null) kernel.releaseShape(fB);
        if (fA !== null) kernel.releaseShape(fA);
      }
    }

    if (pieces.length === 0) return null;
    if (pieces.length === 1) {
      const out = pieces[0];
      pieces.length = 0;
      return out;
    }
    const fused = robustBooleanFuse(kernel, pieces);
    if (kernel.isValidShape(fused) && kernel.getVolume(fused) > 1e-9) {
      return fused;
    }
    kernel.releaseShape(fused);
    return null;
  } finally {
    for (const p of pieces) {
      kernel.releaseShape(p);
    }
  }
}

function framesNearlyIdentical(frameA, frameB) {
  const dotN =
    frameA.normal[0] * frameB.normal[0] +
    frameA.normal[1] * frameB.normal[1] +
    frameA.normal[2] * frameB.normal[2];
  const dotX =
    frameA.xAxis[0] * frameB.xAxis[0] +
    frameA.xAxis[1] * frameB.xAxis[1] +
    frameA.xAxis[2] * frameB.xAxis[2];
  const dotY =
    frameA.yAxis[0] * frameB.yAxis[0] +
    frameA.yAxis[1] * frameB.yAxis[1] +
    frameA.yAxis[2] * frameB.yAxis[2];
  if (dotN < 1 - 1e-6 || dotX < 1 - 1e-6 || dotY < 1 - 1e-6) {
    return false;
  }
  return (
    Math.hypot(
      frameA.origin[0] - frameB.origin[0],
      frameA.origin[1] - frameB.origin[1],
      frameA.origin[2] - frameB.origin[2],
    ) <= 1e-4
  );
}

/**
 * General 2D topological union of adjacent coplanar single-loop profiles sharing opposite-oriented
 * boundary segments (lines or arcs), preserving the exact merged 2D `region` for analytical taper slicing.
 */
function mergeCoplanarRegionsByEdgeCancel(frames, regions) {
  if (regions.length < 2) return null;
  const f0 = frames[0];
  for (let i = 1; i < frames.length; i += 1) {
    if (!framesNearlyIdentical(f0, frames[i])) return null;
  }
  if (regions.some((r) => r === null || r === undefined || r.holeLoops.length > 0)) {
    return null;
  }
  const ptEq = (a, b, tol = 1e-3) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
  const isOppositeSeg = (a, b) => {
    if (a.kind !== b.kind) return false;
    if (a.kind === 'line') {
      return ptEq(a.start, b.end) && ptEq(a.end, b.start);
    }
    if (a.kind === 'arc') {
      return (
        ptEq(a.start, b.end) &&
        ptEq(a.end, b.start) &&
        ptEq(a.center, b.center) &&
        Math.abs(a.radius - b.radius) <= 1e-3 &&
        Math.abs(a.sweepAngle + b.sweepAngle) <= 1e-3
      );
    }
    return false;
  };

  const allSegs = [];
  for (const r of regions) {
    for (const s of r.outerLoop.segments) {
      if (s.kind !== 'line' && s.kind !== 'arc') return null;
      allSegs.push(s);
    }
  }
  const cancelled = new Array(allSegs.length).fill(false);
  let cancelCount = 0;
  for (let i = 0; i < allSegs.length; i += 1) {
    if (cancelled[i]) continue;
    for (let j = i + 1; j < allSegs.length; j += 1) {
      if (cancelled[j]) continue;
      if (isOppositeSeg(allSegs[i], allSegs[j])) {
        cancelled[i] = true;
        cancelled[j] = true;
        cancelCount += 1;
        break;
      }
    }
  }
  if (cancelCount === 0) return null;

  const rem = allSegs.filter((_, idx) => !cancelled[idx]);
  if (rem.length === 0) return null;

  const used = new Array(rem.length).fill(false);
  const chain = [rem[0]];
  used[0] = true;
  while (chain.length < rem.length) {
    const lastEnd = chain[chain.length - 1].end;
    let bestIdx = -1;
    let bestDist = 1e-2;
    for (let i = 0; i < rem.length; i += 1) {
      if (used[i]) continue;
      const d = Math.hypot(rem[i].start[0] - lastEnd[0], rem[i].start[1] - lastEnd[1]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) return null;
    used[bestIdx] = true;
    chain.push(rem[bestIdx]);
  }
  if (!ptEq(chain[chain.length - 1].end, chain[0].start, 1e-2)) return null;

  const tryMergeAdj = (a, b) => {
    if (a.kind === 'line' && b.kind === 'line') {
      const d1x = a.end[0] - a.start[0];
      const d1y = a.end[1] - a.start[1];
      const d2x = b.end[0] - b.start[0];
      const d2y = b.end[1] - b.start[1];
      const l1 = Math.hypot(d1x, d1y);
      const l2 = Math.hypot(d2x, d2y);
      if (
        l1 > 1e-9 &&
        l2 > 1e-9 &&
        Math.abs(d1x * d2y - d1y * d2x) / (l1 * l2) < 1e-5 &&
        (d1x * d2x + d1y * d2y) / (l1 * l2) > 0.999
      ) {
        return { ...a, end: b.end };
      }
    } else if (
      a.kind === 'arc' &&
      b.kind === 'arc' &&
      ptEq(a.center, b.center) &&
      Math.abs(a.radius - b.radius) <= 1e-3 &&
      Math.sign(a.sweepAngle) === Math.sign(b.sweepAngle)
    ) {
      const totalSweep = a.sweepAngle + b.sweepAngle;
      if (Math.abs(totalSweep) >= 2 * Math.PI - 1e-4) {
        return {
          kind: 'circle',
          sourceEntityId: a.sourceEntityId,
          center: a.center,
          radius: a.radius,
          ccw: totalSweep > 0,
        };
      }
      const midAng = a.startAngle + 0.5 * totalSweep;
      return {
        ...a,
        end: b.end,
        sweepAngle: totalSweep,
        mid: [a.center[0] + a.radius * Math.cos(midAng), a.center[1] + a.radius * Math.sin(midAng)],
      };
    }
    return null;
  };

  const merged = [];
  for (const seg of chain) {
    if (merged.length > 0) {
      const combined = tryMergeAdj(merged[merged.length - 1], seg);
      if (combined !== null) {
        merged[merged.length - 1] = combined;
        continue;
      }
    }
    merged.push(seg);
  }
  if (merged.length >= 2) {
    const wrap = tryMergeAdj(merged[merged.length - 1], merged[0]);
    if (wrap !== null) {
      if (wrap.kind === 'circle') {
        merged.splice(0, merged.length, wrap);
      } else {
        merged[0] = wrap;
        merged.pop();
      }
    }
  }
  if (merged.length === 0) return null;

  const sumArea = regions.reduce((acc, r) => acc + r.area, 0);
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const r of regions) {
    minX = Math.min(minX, r.outerLoop.boundingBox2D.min[0]);
    minY = Math.min(minY, r.outerLoop.boundingBox2D.min[1]);
    maxX = Math.max(maxX, r.outerLoop.boundingBox2D.max[0]);
    maxY = Math.max(maxY, r.outerLoop.boundingBox2D.max[1]);
  }
  return {
    id: 'merged_coplanar_profile',
    outerLoop: {
      id: 'merged_coplanar_outer',
      segments: merged,
      signedArea: sumArea,
      boundingBox2D: { min: [minX, minY], max: [maxX, maxY] },
    },
    holeLoops: [],
    area: sumArea,
    depth: 0,
  };
}

function extrudeFaceWithOptionalTaper(
  kernel,
  faceId,
  normal,
  signedDistMm,
  taperRad,
  region = null,
  frame = null,
) {
  if (!Number.isFinite(signedDistMm) || Math.abs(signedDistMm) <= 1e-7) {
    return null;
  }
  const effectiveDistMm = clampCircularInwardTaperDistance(region, signedDistMm, taperRad);
  const vec = [
    normal[0] * effectiveDistMm,
    normal[1] * effectiveDistMm,
    normal[2] * effectiveDistMm,
  ];
  if (Number.isFinite(taperRad) && Math.abs(taperRad) > 1e-9) {
    const targetOffset = Math.abs(effectiveDistMm) * Math.tan(taperRad);
    // Outward taper with a non-tangent line <-> concave-arc reflex corner requires an analytical
    // rolling-ball conical blend at the corner before OCCT draftPrism can pinch the concave arc.
    if (frame !== null && hasReflexLineConcaveArcCorner(region, taperRad)) {
      const rbSolid = extrudeTaperedRollingBallOutward(kernel, frame, region, effectiveDistMm, taperRad);
      if (rbSolid !== null) {
        return rbSolid;
      }
    }
    // When an arc collapses before full height (e.g. concave fillet on outward taper or convex fillet
    // on inward taper), OCCT BRepOffsetAPI_DraftAngle can silently produce inverted/zero-area faces:
    // slice cleanly at analytical collapse events first.
    if (frame !== null && hasArcCollapseBeforeOffset(region, targetOffset)) {
      const sliced = extrudeTaperedByOffsetSlices(kernel, frame, region, effectiveDistMm, taperRad);
      if (sliced !== null) {
        return sliced;
      }
    }
    // Fusion 360 positive taper_angle flares OUTWARD along the extrusion vector, whereas
    // OCCT BRepOffsetAPI_DraftAngle (`draftPrismShape`) positive angle tapers INWARD.
    let draftSolid = null;
    let draftError = null;
    try {
      draftSolid = kernel.draftPrismShape(faceId, vec, -taperRad);
    } catch (err) {
      draftError = err;
    }
    if (draftSolid !== null && kernel.isValidShape(draftSolid) && kernel.getVolume(draftSolid) > 1e-9) {
      return draftSolid;
    }
    if (draftSolid !== null) {
      kernel.releaseShape(draftSolid);
    }
    if (frame !== null && region !== null) {
      const fallback = extrudeTaperedByOffsetSlices(kernel, frame, region, effectiveDistMm, taperRad);
      if (fallback !== null) {
        return fallback;
      }
      const skeletonFallback = extrudeTaperedPolygonStraightSkeleton(
        kernel,
        frame,
        region,
        effectiveDistMm,
        taperRad,
      );
      if (skeletonFallback !== null) {
        return skeletonFallback;
      }
    }
    if (draftError !== null) {
      throw draftError;
    }
    throw new Error('Draft prism produced an invalid or self-intersecting solid');
  }
  return kernel.extrudeShape(faceId, vec);
}

function regionContainsBSpline(region) {
  if (region.outerLoop.segments.some((s) => s.kind === 'bspline')) {
    return true;
  }
  return region.holeLoops.some((loop) => loop.segments.some((s) => s.kind === 'bspline'));
}

function regionContainsEllipse(region) {
  if (region.outerLoop.segments.some((s) => s.kind === 'ellipse')) {
    return true;
  }
  return region.holeLoops.some((loop) => loop.segments.some((s) => s.kind === 'ellipse'));
}

function createProfileFaceWithBSplineFallback(kernel, frame, region, tolMm) {
  let faceId = null;
  try {
    faceId = kernel.createPlanarFaceFromProfile(frame, region, tolMm);
  } catch (error) {
    if (regionContainsEllipse(region)) {
      try {
        const rbRegion = convertRegionEllipsesToRationalBSplines(region);
        const rbFace = kernel.createPlanarFaceFromProfile(frame, rbRegion, tolMm);
        if (kernel.isValidShape(rbFace)) {
          return rbFace;
        }
        kernel.releaseShape(rbFace);
      } catch {
        // Fall through to BSpline discretization or original error
      }
    }
    if (!regionContainsBSpline(region)) {
      throw error;
    }
    const fallbackRegion = discretizeRegionBSplinesFallback(region);
    return kernel.createPlanarFaceFromProfile(frame, fallbackRegion, tolMm);
  }

  // If native makeEllipseArc wire assembly yielded an invalid planar face (e.g. consecutive untrimmed
  // elliptical arcs), rebuild with exact rational quadratic Bezier BSplines (1e-16 geometric parity).
  if (!kernel.isValidShape(faceId) && regionContainsEllipse(region)) {
    let rbFace = null;
    try {
      const rbRegion = convertRegionEllipsesToRationalBSplines(region);
      rbFace = kernel.createPlanarFaceFromProfile(frame, rbRegion, tolMm);
      if (kernel.isValidShape(rbFace)) {
        kernel.releaseShape(faceId);
        const out = rbFace;
        rbFace = null;
        return out;
      }
    } catch {
      // Keep original face on failure
    } finally {
      if (rbFace !== null) {
        kernel.releaseShape(rbFace);
      }
    }
  }
  return faceId;
}

function healAndUnwrapResultSolids(kernel, rawShapeId) {
  let shapeId = rawShapeId;
  let valid = kernel.isValidShape(shapeId);
  if (!valid && typeof kernel.healImportedShape === 'function') {
    const healRes = kernel.healImportedShape(shapeId);
    if (healRes.shapeId !== shapeId) {
      kernel.releaseShape(shapeId);
      shapeId = healRes.shapeId;
    }
    valid = healRes.isValid;
  }
  if (!valid || kernel.getVolume(shapeId) <= 1e-9) {
    kernel.releaseShape(shapeId);
    return [];
  }
  const unwrapped = kernel.unwrapSolids(shapeId);
  if (unwrapped.length > 0) {
    kernel.releaseShape(shapeId);
    return [...unwrapped];
  }
  return [shapeId];
}

function unwrapOrKeepSolids(kernel, fusedId) {
  const unwrapped = kernel.unwrapSolids(fusedId);
  if (unwrapped.length > 0) {
    kernel.releaseShape(fusedId);
    return [...unwrapped];
  }
  return [fusedId];
}

function countShapeSolids(kernel, shapeId) {
  const unwrapped = kernel.unwrapSolids(shapeId);
  const count = unwrapped.length;
  for (const id of unwrapped) {
    kernel.releaseShape(id);
  }
  return count;
}

function maybeHealInvalidShape(kernel, rawId) {
  let shapeId = rawId;
  let valid = kernel.isValidShape(shapeId);
  if (!valid && typeof kernel.healImportedShape === 'function') {
    const healRes = kernel.healImportedShape(shapeId, { toleranceMm: BOOLEAN_FUZZY_TOL_MM });
    if (healRes.shapeId !== shapeId) {
      kernel.releaseShape(shapeId);
      shapeId = healRes.shapeId;
    }
    valid = healRes.isValid;
  }
  return { shapeId, valid };
}

/**
 * Robust multi-solid boolean union with zero handle leaks (`P-13 = 0`).
 * Caller retains ownership of `shapeIds`; returns a newly created fused `ShapeId`
 * (or compound fallback if pairwise fusion drops volume).
 *
 * Detects batch `booleanFuse` volume drops (`volAfter < 0.99 * max(volBefore)`) or
 * empty-solid results (`solidCount === 0`), retrying `fuzzy = 0 -> 1e-4 -> 1e-3`,
 * sequential pairwise fusion, and opt-in `healImportedShape(<= 1e-3)` strictly when invalid.
 */
export function robustBooleanFuse(kernel, shapeIds, options = {}) {
  if (!Array.isArray(shapeIds) || shapeIds.length === 0) {
    throw new RangeError('robustBooleanFuse requires at least one shapeId');
  }
  if (shapeIds.length === 1) {
    return kernel.makeCompound([shapeIds[0]]);
  }

  const expectedSolidCount =
    typeof options.expectedSolidCount === 'number' && options.expectedSolidCount > 0
      ? options.expectedSolidCount
      : 0;

  let maxInputVol = 0;
  const inputVols = [];
  for (const id of shapeIds) {
    const v = Math.max(0, kernel.getVolume(id));
    inputVols.push(v);
    if (v > maxInputVol) {
      maxInputVol = v;
    }
  }
  const minAcceptedVol = maxInputVol > 1e-9 ? 0.99 * maxInputVol : 0;

  const isAcceptable = (id, enforceExpectedCount) => {
    const vol = kernel.getVolume(id);
    if (vol < minAcceptedVol) {
      return false;
    }
    const solidCount = countShapeSolids(kernel, id);
    if (solidCount === 0) {
      return false;
    }
    if (enforceExpectedCount && expectedSolidCount > 1 && solidCount < expectedSolidCount) {
      return false;
    }
    return kernel.isValidShape(id);
  };

  let bestId = null;
  let bestScore = -1;

  const considerCandidate = (candId) => {
    const vol = kernel.getVolume(candId);
    const valid = kernel.isValidShape(candId);
    const solids = countShapeSolids(kernel, candId);
    const score = (valid ? 1e12 : 0) + (solids > 0 ? 1e11 : 0) + Math.max(0, vol);
    if (bestId === null || score > bestScore) {
      if (bestId !== null) {
        kernel.releaseShape(bestId);
      }
      bestId = candId;
      bestScore = score;
    } else {
      kernel.releaseShape(candId);
    }
  };

  try {
    // Stage 1: Batch fuse (prefer fuzzy=0 first when multi-body expectedSolidCount > 1 to avoid
    // falsely bridging sub-1e-3 gaps between distinct bodies)
    const batchOrder =
      expectedSolidCount > 1
        ? [0, 1e-4, BOOLEAN_FUZZY_TOL_MM]
        : [BOOLEAN_FUZZY_TOL_MM, 0, 1e-4];

    for (const fz of batchOrder) {
      let cand = null;
      try {
        cand = kernel.booleanFuse(shapeIds[0], shapeIds.slice(1), fz);
      } catch {
        cand = null;
      }
      if (cand !== null) {
        if (isAcceptable(cand, true)) {
          if (bestId !== null) {
            kernel.releaseShape(bestId);
            bestId = null;
          }
          return cand;
        }
        considerCandidate(cand);
      }
    }

    // Stage 2: Sequential pairwise booleanFuse starting from largest solid (`fuzzy = 0 -> 1e-4 -> 1e-3`),
    // with one deferred retry pass so solids bridged by later neighbors fuse cleanly before compound fallback.
    const order = shapeIds
      .map((id, idx) => ({ id, vol: inputVols[idx] }))
      .sort((a, b) => b.vol - a.vol);

    let acc = null;
    let accOwned = false;
    try {
      acc = order[0].id;
      let accVol = order[0].vol;

      const tryPairwiseMerge = (targetId, targetVol) => {
        const pairMinVol = 0.99 * Math.max(accVol, targetVol);
        for (const fz of [0, 1e-4, BOOLEAN_FUZZY_TOL_MM]) {
          let trial = null;
          try {
            trial = kernel.booleanFuse(acc, [targetId], fz);
          } catch {
            trial = null;
          }
          if (trial === null) continue;
          const tVol = kernel.getVolume(trial);
          const tSolids = countShapeSolids(kernel, trial);
          if (tVol >= pairMinVol && tSolids > 0 && kernel.isValidShape(trial)) {
            return trial;
          }
          if (tVol >= pairMinVol && tSolids > 0 && !kernel.isValidShape(trial)) {
            const healed = maybeHealInvalidShape(kernel, trial);
            if (
              healed.valid &&
              kernel.getVolume(healed.shapeId) >= pairMinVol &&
              countShapeSolids(kernel, healed.shapeId) > 0
            ) {
              return healed.shapeId;
            }
            kernel.releaseShape(healed.shapeId);
          } else {
            kernel.releaseShape(trial);
          }
        }
        return null;
      };

      let pending = order.slice(1);
      for (let pass = 0; pass < 2 && pending.length > 0; pass += 1) {
        const nextPending = [];
        let progress = false;
        for (const item of pending) {
          const merged = tryPairwiseMerge(item.id, item.vol);
          if (merged !== null) {
            if (accOwned && acc !== null) {
              kernel.releaseShape(acc);
            }
            acc = merged;
            accOwned = true;
            accVol = Math.max(accVol, kernel.getVolume(acc));
            progress = true;
          } else {
            nextPending.push(item);
          }
        }
        pending = nextPending;
        if (!progress) break;
      }

      if (pending.length > 0) {
        // Never drop valid solids silently: preserve remaining un-fusable solids in a compound
        const compoundId = kernel.makeCompound([acc, ...pending.map((p) => p.id)]);
        if (accOwned && acc !== null) {
          kernel.releaseShape(acc);
        }
        acc = compoundId;
        accOwned = true;
      }

      if (accOwned && acc !== null) {
        const healedAcc = maybeHealInvalidShape(kernel, acc);
        acc = healedAcc.shapeId;
        if (isAcceptable(acc, false)) {
          const out = acc;
          acc = null;
          accOwned = false;
          if (bestId !== null) {
            kernel.releaseShape(bestId);
            bestId = null;
          }
          return out;
        }
        considerCandidate(acc);
        acc = null;
        accOwned = false;
      }
    } finally {
      if (accOwned && acc !== null) {
        kernel.releaseShape(acc);
      }
    }

    if (bestId !== null) {
      const healedBest = maybeHealInvalidShape(kernel, bestId);
      bestId = null;
      return healedBest.shapeId;
    }
    return kernel.makeCompound(shapeIds);
  } catch (error) {
    if (bestId !== null) {
      kernel.releaseShape(bestId);
    }
    throw error;
  }
}

function pointInExpandedAabb(pt, bb, pad = 0.25) {
  return (
    pt[0] >= bb.min[0] - pad &&
    pt[0] <= bb.max[0] + pad &&
    pt[1] >= bb.min[1] - pad &&
    pt[1] <= bb.max[1] + pad &&
    pt[2] >= bb.min[2] - pad &&
    pt[2] <= bb.max[2] + pad
  );
}

function matchCreatedSolidsToUuids(kernel, createdSolids, bindUuids, bodyReferencePoints) {
  if (
    createdSolids.length <= 1 ||
    bindUuids.length <= 1 ||
    !bodyReferencePoints ||
    typeof bodyReferencePoints !== 'object'
  ) {
    return createdSolids.map((shapeId, i) => ({
      uuid:
        bindUuids.length === 0
          ? null
          : i < bindUuids.length
            ? bindUuids[i]
            : bindUuids[bindUuids.length - 1],
      shapeId,
    }));
  }

  const solidBbs = createdSolids.map((id) => kernel.getBoundingBox(id));
  const assigned = new Array(createdSolids.length).fill(null);
  const usedUuids = new Set();

  for (let i = 0; i < createdSolids.length; i += 1) {
    const bb = solidBbs[i];
    let bestUuid = null;
    let bestHits = 0;
    for (const uuid of bindUuids) {
      if (usedUuids.has(uuid)) continue;
      const pts = bodyReferencePoints[uuid];
      if (!Array.isArray(pts) || pts.length === 0) continue;
      let hits = 0;
      for (const pt of pts) {
        if (pointInExpandedAabb(pt, bb)) {
          hits += 1;
        }
      }
      if (hits > bestHits) {
        bestHits = hits;
        bestUuid = uuid;
      }
    }
    if (bestUuid !== null) {
      assigned[i] = bestUuid;
      usedUuids.add(bestUuid);
    }
  }

  const remainingUuids = bindUuids.filter((u) => !usedUuids.has(u));
  let remCursor = 0;
  return createdSolids.map((shapeId, i) => {
    const uuid =
      assigned[i] ??
      (remCursor < remainingUuids.length
        ? remainingUuids[remCursor++]
        : bindUuids[bindUuids.length - 1]);
    return { uuid, shapeId };
  });
}

function planesCoplanar(frameA, frameB) {
  const nA = frameA.normal;
  const nB = frameB.normal;
  const dot = nA[0] * nB[0] + nA[1] * nB[1] + nA[2] * nB[2];
  if (Math.abs(dot) < 1 - 1e-6) {
    return false;
  }
  const dx = frameB.origin[0] - frameA.origin[0];
  const dy = frameB.origin[1] - frameA.origin[1];
  const dz = frameB.origin[2] - frameA.origin[2];
  return Math.abs(dx * nA[0] + dy * nA[1] + dz * nA[2]) <= 1e-4;
}

/**
 * Extrude a single planar face (or merged coplanar face) using `op`'s extent/taper parameters.
 * Caller retains ownership of `faceId`.
 */
function extrudeProfileFaceForOp(kernel, faceId, n, op, spans, region = null, frame = null) {
  if (op.extentType === 'oneSide') {
    const dist1 = op.extentOneKind === 'throughAll' ? spans.pos : op.distanceOneMm;
    return extrudeFaceWithOptionalTaper(kernel, faceId, n, dist1, op.taperOneRad, region, frame);
  }
  if (op.extentType === 'symmetric') {
    const halfDist =
      op.extentOneKind === 'throughAll'
        ? Math.max(spans.pos, spans.neg)
        : op.symmetricWholeLength
          ? op.distanceOneMm * 0.5
          : op.distanceOneMm;
    if (Math.abs(op.taperOneRad) > 1e-9) {
      const posSolid = extrudeFaceWithOptionalTaper(kernel, faceId, n, halfDist, op.taperOneRad, region, frame);
      let negSolid = null;
      let fused = null;
      try {
        negSolid = extrudeFaceWithOptionalTaper(kernel, faceId, n, -halfDist, op.taperOneRad, region, frame);
        if (posSolid !== null && negSolid !== null) {
          fused = robustBooleanFuse(kernel, [posSolid, negSolid]);
        } else {
          fused = posSolid ?? negSolid;
        }
        return fused;
      } finally {
        if (posSolid !== null && posSolid !== fused) kernel.releaseShape(posSolid);
        if (negSolid !== null && negSolid !== fused) kernel.releaseShape(negSolid);
      }
    }
    if (Math.abs(halfDist) > 1e-7) {
      const shiftedFaceId = kernel.translateShape(faceId, [
        -n[0] * halfDist,
        -n[1] * halfDist,
        -n[2] * halfDist,
      ]);
      try {
        return kernel.extrudeShape(shiftedFaceId, [
          n[0] * (2 * halfDist),
          n[1] * (2 * halfDist),
          n[2] * (2 * halfDist),
        ]);
      } finally {
        kernel.releaseShape(shiftedFaceId);
      }
    }
    return null;
  }
  if (op.extentType === 'twoSides') {
    const dist1 = op.extentOneKind === 'throughAll' ? spans.pos : op.distanceOneMm;
    const dist2 = op.extentTwoKind === 'throughAll' ? spans.neg : op.distanceTwoMm;
    const z1 = dist1;
    const z2 = -dist2;
    const hasTaper =
      (Number.isFinite(op.taperOneRad) && Math.abs(op.taperOneRad) > 1e-9) ||
      (Number.isFinite(op.taperTwoRad) && Math.abs(op.taperTwoRad) > 1e-9);

    if (!hasTaper) {
      const zMin = Math.min(z1, z2);
      const zMax = Math.max(z1, z2);
      const span = zMax - zMin;
      if (span > 1e-7) {
        if (Math.abs(zMin) > 1e-7) {
          const shiftedFaceId = kernel.translateShape(faceId, [
            n[0] * zMin,
            n[1] * zMin,
            n[2] * zMin,
          ]);
          try {
            return kernel.extrudeShape(shiftedFaceId, [n[0] * span, n[1] * span, n[2] * span]);
          } finally {
            kernel.releaseShape(shiftedFaceId);
          }
        }
        return kernel.extrudeShape(faceId, [n[0] * span, n[1] * span, n[2] * span]);
      }
      return null;
    }
    if (z1 * z2 > 0) {
      const bigIsOne = Math.abs(z1) >= Math.abs(z2);
      const bigDist = bigIsOne ? z1 : z2;
      const bigTaper = bigIsOne ? op.taperOneRad : op.taperTwoRad;
      const smallDist = bigIsOne ? z2 : z1;
      const smallTaper = bigIsOne ? op.taperTwoRad : op.taperOneRad;
      const bigSolid = extrudeFaceWithOptionalTaper(kernel, faceId, n, bigDist, bigTaper, region, frame);
      let smallSolid = null;
      let res = null;
      try {
        smallSolid = extrudeFaceWithOptionalTaper(kernel, faceId, n, smallDist, smallTaper, region, frame);
        if (bigSolid !== null && smallSolid !== null) {
          res = kernel.booleanCut(bigSolid, [smallSolid], BOOLEAN_FUZZY_TOL_MM);
        } else {
          res = bigSolid ?? smallSolid;
        }
        return res;
      } finally {
        if (bigSolid !== null && bigSolid !== res) kernel.releaseShape(bigSolid);
        if (smallSolid !== null && smallSolid !== res) kernel.releaseShape(smallSolid);
      }
    }
    const s1 = extrudeFaceWithOptionalTaper(kernel, faceId, n, z1, op.taperOneRad, region, frame);
    let s2 = null;
    let res = null;
    try {
      s2 = extrudeFaceWithOptionalTaper(kernel, faceId, n, z2, op.taperTwoRad, region, frame);
      if (s1 !== null && s2 !== null) {
        res = robustBooleanFuse(kernel, [s1, s2]);
      } else {
        res = s1 ?? s2;
      }
      return res;
    } finally {
      if (s1 !== null && s1 !== res) kernel.releaseShape(s1);
      if (s2 !== null && s2 !== res) kernel.releaseShape(s2);
    }
  }
  return null;
}

/**
 * Execute translated Autodesk Fusion 360 Gallery `TranslatedFusionExtrudeOp[]` against `kernel`,
 * returning a newly constructed `{ shapeId, bodyCount }` (caller MUST release `shapeId`).
 * Strictly releases all temporary handles in `finally` (`P-13 = 0`).
 */
export function executeTranslatedFusionOps(kernel, ops) {
  if (!Array.isArray(ops) || ops.length === 0) {
    return null;
  }

  /** @type {Array<{ uuid: string | null, shapeId: any }>} */
  let activeEntries = [];

  const releaseList = (ids) => {
    for (const id of ids) {
      if (id !== null && id !== undefined) {
        kernel.releaseShape(id);
      }
    }
  };

  const releaseEntries = (entries) => {
    for (const e of entries) {
      if (e !== null && e !== undefined && e.shapeId !== null && e.shapeId !== undefined) {
        kernel.releaseShape(e.shapeId);
      }
    }
  };

  try {
    for (const op of ops) {
      const affectedIds = Array.isArray(op.affectedBodyIds) ? op.affectedBodyIds : [];
      const resultIds = Array.isArray(op.resultBodyIds) ? op.resultBodyIds : [];
      const affectedSet = new Set(affectedIds);
      const resultSet = new Set(resultIds);
      const hasUuidTracking = affectedIds.length > 0 && activeEntries.some((e) => e.uuid !== null);
      const activeShapeIds = activeEntries.map((e) => e.shapeId);

      const toolSolids = [];
      try {
        const opHasTaper =
          (Number.isFinite(op.taperOneRad) && Math.abs(op.taperOneRad) > 1e-9) ||
          (Number.isFinite(op.taperTwoRad) && Math.abs(op.taperTwoRad) > 1e-9);

        // Pre-fuse touching coplanar planar faces BEFORE extruding when:
        //  (a) the extrude is tapered (`opHasTaper`) so shared internal seams do not taper apart, OR
        //  (b) an untapered multi-profile `newBody`/`join` declares fewer target solids than profiles
        //      (preventing OCCT 3D booleanFuse from leaving extra solids along tangent seam walls).
        const existingUuidsPre = new Set(activeEntries.map((e) => e.uuid).filter((u) => u !== null));
        const newUuidsPre = affectedIds.filter((u) => !existingUuidsPre.has(u));
        const expectedSolidCountPre =
          op.operation === 'newBody' || (activeEntries.length === 0 && op.operation === 'join')
            ? newUuidsPre.length > 0
              ? newUuidsPre.length
              : affectedIds.length
            : affectedIds.filter((u) => resultIds.length === 0 || resultSet.has(u)).length;
        const shouldPreFuseCoplanarFaces =
          op.profiles.length > 1 &&
          (opHasTaper ||
            ((op.operation === 'newBody' || op.operation === 'join') &&
              expectedSolidCountPre > 0 &&
              expectedSolidCountPre < op.profiles.length));

        let usedMergedCoplanarFaces = false;
        if (shouldPreFuseCoplanarFaces) {
          const builtFaces = [];
          const mergedFacesToRelease = [];
          try {
            for (const profile of op.profiles) {
              const { frame, region } = profile;
              const n = frame.normal;
              const shiftedOrigin = [
                frame.origin[0] + n[0] * op.startOffsetMm,
                frame.origin[1] + n[1] * op.startOffsetMm,
                frame.origin[2] + n[2] * op.startOffsetMm,
              ];
              const shiftedFrame = {
                origin: shiftedOrigin,
                xAxis: frame.xAxis,
                yAxis: frame.yAxis,
                normal: frame.normal,
              };
              const fId = createProfileFaceWithBSplineFallback(
                kernel,
                shiftedFrame,
                region,
                PROFILE_WIRE_TOL_MM,
              );
              builtFaces.push({
                faceId: fId,
                frame: shiftedFrame,
                region,
                bb: kernel.getBoundingBox(fId),
                area: kernel.getSurfaceArea(fId),
              });
            }

            // Partition coplanar faces into touching connected groups
            const visited = new Array(builtFaces.length).fill(false);
            let anyGroupMerged = false;
            const extrudeItems = [];
            for (let i = 0; i < builtFaces.length; i += 1) {
              if (visited[i]) continue;
              const groupIdx = [i];
              visited[i] = true;
              const queue = [i];
              while (queue.length > 0) {
                const cur = queue.shift();
                for (let j = 0; j < builtFaces.length; j += 1) {
                  if (visited[j]) continue;
                  if (
                    planesCoplanar(builtFaces[cur].frame, builtFaces[j].frame) &&
                    aabbOverlaps(builtFaces[cur].bb, builtFaces[j].bb, 1e-3)
                  ) {
                    visited[j] = true;
                    groupIdx.push(j);
                    queue.push(j);
                  }
                }
              }

              if (groupIdx.length > 1) {
                const groupFaceIds = groupIdx.map((idx) => builtFaces[idx].faceId);
                let sumInputArea = 0;
                for (const idx of groupIdx) {
                  sumInputArea += Math.max(0, builtFaces[idx].area);
                }
                let fusedFaceId = null;
                try {
                  fusedFaceId = kernel.booleanFuse(groupFaceIds[0], groupFaceIds.slice(1), 1e-4);
                } catch {
                  fusedFaceId = null;
                }
                const fusedFaceCount =
                  fusedFaceId !== null && typeof kernel.getSubShapeCount === 'function'
                    ? kernel.getSubShapeCount(fusedFaceId, 'face')
                    : groupIdx.length;
                const fusedArea = fusedFaceId !== null ? kernel.getSurfaceArea(fusedFaceId) : 0;
                const areaPreserved =
                  sumInputArea > 1e-9 &&
                  Math.abs(fusedArea - sumInputArea) / sumInputArea <= 1e-6;
                if (
                  fusedFaceId !== null &&
                  fusedFaceCount > 0 &&
                  fusedFaceCount < groupIdx.length &&
                  areaPreserved &&
                  kernel.isValidShape(fusedFaceId)
                ) {
                  mergedFacesToRelease.push(fusedFaceId);
                  const mergedRegion = opHasTaper
                    ? mergeCoplanarRegionsByEdgeCancel(
                        groupIdx.map((idx) => builtFaces[idx].frame),
                        groupIdx.map((idx) => builtFaces[idx].region),
                      )
                    : null;
                  extrudeItems.push({
                    faceId: fusedFaceId,
                    frame: builtFaces[groupIdx[0]].frame,
                    region: mergedRegion,
                  });
                  anyGroupMerged = true;
                } else {
                  if (fusedFaceId !== null) {
                    kernel.releaseShape(fusedFaceId);
                  }
                  for (const idx of groupIdx) {
                    extrudeItems.push({
                      faceId: builtFaces[idx].faceId,
                      frame: builtFaces[idx].frame,
                      region: builtFaces[idx].region,
                    });
                  }
                }
              } else {
                extrudeItems.push({
                  faceId: builtFaces[groupIdx[0]].faceId,
                  frame: builtFaces[groupIdx[0]].frame,
                  region: builtFaces[groupIdx[0]].region,
                });
              }
            }

            if (anyGroupMerged) {
              usedMergedCoplanarFaces = true;
              for (const item of extrudeItems) {
                const n = item.frame.normal;
                const spans =
                  op.extentOneKind === 'throughAll' || op.extentTwoKind === 'throughAll'
                    ? computeThroughAllSpans(kernel, activeShapeIds, item.frame.origin, n)
                    : { pos: 0, neg: 0 };
                const profileSolidId = extrudeProfileFaceForOp(
                  kernel,
                  item.faceId,
                  n,
                  op,
                  spans,
                  item.region,
                  item.frame,
                );
                if (profileSolidId !== null) {
                  toolSolids.push(profileSolidId);
                }
              }
            }
          } finally {
            releaseList(mergedFacesToRelease);
            for (const bf of builtFaces) {
              kernel.releaseShape(bf.faceId);
            }
          }
        }

        if (!usedMergedCoplanarFaces) {
          for (const profile of op.profiles) {
            const { frame, region } = profile;
            const n = frame.normal;
            const shiftedOrigin = [
              frame.origin[0] + n[0] * op.startOffsetMm,
              frame.origin[1] + n[1] * op.startOffsetMm,
              frame.origin[2] + n[2] * op.startOffsetMm,
            ];
            const shiftedFrame = {
              origin: shiftedOrigin,
              xAxis: frame.xAxis,
              yAxis: frame.yAxis,
              normal: frame.normal,
            };

            const spans =
              op.extentOneKind === 'throughAll' || op.extentTwoKind === 'throughAll'
                ? computeThroughAllSpans(kernel, activeShapeIds, shiftedOrigin, n)
                : { pos: 0, neg: 0 };

            const faceId = createProfileFaceWithBSplineFallback(
              kernel,
              shiftedFrame,
              region,
              PROFILE_WIRE_TOL_MM,
            );

            let profileSolidId = null;
            try {
              profileSolidId = extrudeProfileFaceForOp(kernel, faceId, n, op, spans, region, shiftedFrame);
            } finally {
              kernel.releaseShape(faceId);
            }

            if (profileSolidId !== null) {
              toolSolids.push(profileSolidId);
            }
          }
        }

        if (toolSolids.length === 0) {
          continue;
        }

        // Apply boolean operation against activeEntries with exact Fusion extrude_bodies UUID scoping
        if (op.operation === 'newBody' || (activeEntries.length === 0 && op.operation === 'join')) {
          const existingUuids = new Set(activeEntries.map((e) => e.uuid).filter((u) => u !== null));
          const newUuids = affectedIds.filter((u) => !existingUuids.has(u));
          const bindUuids = newUuids.length > 0 ? newUuids : affectedIds;

          // Fuse touching multi-profile solids whenever Fusion declares fewer body UUIDs than profiles
          // (or no UUID metadata); preserve distinct solids when bindUuids.length >= toolSolids.length
          // (prevents false body-count collapse on tangent-touching distinct bodies).
          let createdSolids;
          if (toolSolids.length > 1 && (bindUuids.length === 0 || bindUuids.length < toolSolids.length)) {
            const fused = robustBooleanFuse(kernel, toolSolids, {
              expectedSolidCount: bindUuids.length,
            });
            releaseList(toolSolids);
            toolSolids.length = 0;
            createdSolids = unwrapOrKeepSolids(kernel, fused);
          } else {
            createdSolids = [...toolSolids];
            toolSolids.length = 0;
          }

          const matchedEntries = matchCreatedSolidsToUuids(
            kernel,
            createdSolids,
            bindUuids,
            op.bodyReferencePoints,
          );
          for (const entry of matchedEntries) {
            activeEntries.push(entry);
          }
        } else if (op.operation === 'join') {
          let targets = [];
          let untouched = [];

          if (hasUuidTracking) {
            for (const entry of activeEntries) {
              const disappearedIntoJoin =
                resultIds.length > 0 && entry.uuid !== null && !resultSet.has(entry.uuid);
              if (entry.uuid !== null && (affectedSet.has(entry.uuid) || disappearedIntoJoin)) {
                targets.push(entry);
              } else {
                untouched.push(entry);
              }
            }
            if (targets.length === 0) {
              // Spatial AABB fallback if UUID was renamed/absent
              const toolBbs = toolSolids.map((id) => kernel.getBoundingBox(id));
              for (const entry of activeEntries) {
                const bbb = kernel.getBoundingBox(entry.shapeId);
                if (toolBbs.some((tbb) => aabbOverlaps(bbb, tbb))) {
                  targets.push(entry);
                } else {
                  untouched.push(entry);
                }
              }
              untouched = activeEntries.filter((e) => !targets.includes(e));
            }
          } else {
            const toolBbs = toolSolids.map((id) => kernel.getBoundingBox(id));
            for (const entry of activeEntries) {
              const bbb = kernel.getBoundingBox(entry.shapeId);
              if (toolBbs.some((tbb) => aabbOverlaps(bbb, tbb))) {
                targets.push(entry);
              } else {
                untouched.push(entry);
              }
            }
          }

          const survivingJoinUuids = affectedIds.filter((u) => resultIds.length === 0 || resultSet.has(u));
          const joinUuid =
            survivingJoinUuids[0] ?? affectedIds[0] ?? targets[0]?.uuid ?? null;

          if (targets.length > 0) {
            const allJoinInputs = [...targets.map((e) => e.shapeId), ...toolSolids];
            const fused = robustBooleanFuse(kernel, allJoinInputs, {
              expectedSolidCount: survivingJoinUuids.length,
            });
            releaseEntries(targets);
            releaseList(toolSolids);
            toolSolids.length = 0;
            const unwrapped = unwrapOrKeepSolids(kernel, fused);
            const joinedEntries = unwrapped.map((sid, idx) => ({
              uuid:
                survivingJoinUuids.length > idx
                  ? survivingJoinUuids[idx]
                  : joinUuid,
              shapeId: sid,
            }));
            activeEntries = [...untouched, ...joinedEntries];
          } else if (activeEntries.length === 1 && !hasUuidTracking) {
            const prevUuid = activeEntries[0].uuid;
            const fused = robustBooleanFuse(kernel, [activeEntries[0].shapeId, ...toolSolids]);
            releaseEntries(activeEntries);
            releaseList(toolSolids);
            toolSolids.length = 0;
            const unwrapped = unwrapOrKeepSolids(kernel, fused);
            activeEntries = unwrapped.map((sid) => ({ uuid: prevUuid, shapeId: sid }));
          } else {
            // Disjoint Join creating new body(ies): fuse touching profiles when fewer UUIDs than profiles
            let createdSolids;
            if (toolSolids.length > 1 && (affectedIds.length === 0 || affectedIds.length < toolSolids.length)) {
              const fused = robustBooleanFuse(kernel, toolSolids, {
                expectedSolidCount: affectedIds.length,
              });
              releaseList(toolSolids);
              toolSolids.length = 0;
              createdSolids = unwrapOrKeepSolids(kernel, fused);
            } else {
              createdSolids = [...toolSolids];
              toolSolids.length = 0;
            }
            for (let i = 0; i < createdSolids.length; i += 1) {
              const uuid = affectedIds[i] ?? joinUuid;
              activeEntries.push({ uuid, shapeId: createdSolids[i] });
            }
          }
        } else if (op.operation === 'cut') {
          const priorUuids = new Set(activeEntries.map((e) => e.uuid).filter((u) => u !== null));
          const splitNewUuids = resultIds.filter((u) => !priorUuids.has(u));
          let splitUuidCursor = 0;

          const toolBbs = hasUuidTracking ? null : toolSolids.map((id) => kernel.getBoundingBox(id));
          const matchedAnyByUuid =
            hasUuidTracking && activeEntries.some((e) => e.uuid !== null && affectedSet.has(e.uuid));
          const useUuidForCut = matchedAnyByUuid;
          const fallbackBbs = useUuidForCut ? null : (toolBbs ?? toolSolids.map((id) => kernel.getBoundingBox(id)));

          const nextEntries = [];
          for (const entry of activeEntries) {
            const isTarget = useUuidForCut
              ? entry.uuid !== null && affectedSet.has(entry.uuid)
              : fallbackBbs.some((tbb) => aabbOverlaps(kernel.getBoundingBox(entry.shapeId), tbb));

            if (!isTarget) {
              nextEntries.push(entry);
              continue;
            }
            let cutId = kernel.booleanCut(entry.shapeId, toolSolids, BOOLEAN_FUZZY_TOL_MM);
            if (!kernel.isValidShape(cutId)) {
              let altCut = null;
              try {
                altCut = kernel.booleanCut(entry.shapeId, toolSolids, 0);
              } catch {
                altCut = null;
              }
              if (altCut !== null && kernel.isValidShape(altCut)) {
                kernel.releaseShape(cutId);
                cutId = altCut;
              } else if (altCut !== null) {
                kernel.releaseShape(altCut);
              }
            }
            kernel.releaseShape(entry.shapeId);
            const pieces = healAndUnwrapResultSolids(kernel, cutId);
            for (let pi = 0; pi < pieces.length; pi += 1) {
              const pieceUuid =
                pi === 0
                  ? entry.uuid
                  : splitUuidCursor < splitNewUuids.length
                    ? splitNewUuids[splitUuidCursor++]
                    : entry.uuid;
              nextEntries.push({ uuid: pieceUuid, shapeId: pieces[pi] });
            }
          }
          releaseList(toolSolids);
          toolSolids.length = 0;
          activeEntries = nextEntries;
        } else if (op.operation === 'intersect') {
          const priorUuids = new Set(activeEntries.map((e) => e.uuid).filter((u) => u !== null));
          const splitNewUuids = resultIds.filter((u) => !priorUuids.has(u));
          let splitUuidCursor = 0;

          // Unify multi-profile touching intersect tools before booleanIntersect so internal
          // profile seam faces do not split a single body into redundant fragments.
          let intersectTools = toolSolids;
          let unifiedToolId = null;
          if (toolSolids.length > 1) {
            unifiedToolId = robustBooleanFuse(kernel, toolSolids);
            intersectTools = [unifiedToolId];
          }

          try {
            const matchedAnyByUuid =
              hasUuidTracking && activeEntries.some((e) => e.uuid !== null && affectedSet.has(e.uuid));
            const fallbackBbs = matchedAnyByUuid
              ? null
              : intersectTools.map((id) => kernel.getBoundingBox(id));

            const nextEntries = [];
            for (const entry of activeEntries) {
              if (matchedAnyByUuid) {
                if (entry.uuid === null || !affectedSet.has(entry.uuid)) {
                  // Strictly preserve untouched sibling bodies outside extrude_bodies
                  nextEntries.push(entry);
                  continue;
                }
              } else if (!fallbackBbs.some((tbb) => aabbOverlaps(kernel.getBoundingBox(entry.shapeId), tbb))) {
                kernel.releaseShape(entry.shapeId);
                continue;
              }
              const intId = kernel.booleanIntersect(entry.shapeId, intersectTools, BOOLEAN_FUZZY_TOL_MM);
              kernel.releaseShape(entry.shapeId);
              const pieces = healAndUnwrapResultSolids(kernel, intId);
              for (let pi = 0; pi < pieces.length; pi += 1) {
                const pieceUuid =
                  pi === 0
                    ? entry.uuid
                    : splitUuidCursor < splitNewUuids.length
                      ? splitNewUuids[splitUuidCursor++]
                      : entry.uuid;
                nextEntries.push({ uuid: pieceUuid, shapeId: pieces[pi] });
              }
            }
            activeEntries = nextEntries;
          } finally {
            if (unifiedToolId !== null) {
              kernel.releaseShape(unifiedToolId);
            }
            releaseList(toolSolids);
            toolSolids.length = 0;
          }
        }
      } catch (error) {
        releaseList(toolSolids);
        throw error;
      }
    }

    if (activeEntries.length === 0) {
      return null;
    }

    const activeBodies = activeEntries.map((e) => e.shapeId);
    let finalShapeId;
    if (activeBodies.length === 1) {
      finalShapeId = activeBodies[0];
      activeEntries = [];
    } else {
      finalShapeId = kernel.makeCompound(activeBodies);
      releaseEntries(activeEntries);
      activeEntries = [];
    }

    const exportedStep = kernel.exportStep(finalShapeId);
    const stepSolidCount = countStepSolidBodies(exportedStep);
    return {
      shapeId: finalShapeId,
      bodyCount: stepSolidCount > 0 ? stepSolidCount : 1,
    };
  } catch (error) {
    releaseEntries(activeEntries);
    throw error;
  }
}

/**
 * Evaluate a single Fusion 360 Gallery STEP + JSON design pair (`F-02`).
 * Strictly bans self-comparison (`replayedShapeId !== refShapeId`) and enforces `P-13 = 0`.
 */
export function evaluateSingleFusionDesign(kernel, stepPath, corpusDir, options = {}) {
  const relPath = path.relative(corpusDir, stepPath).replaceAll('\\', '/');
  const stem = stepPath.slice(0, -path.extname(stepPath).length);
  const companionJsonPath = `${stem}.json`;
  const refStepText = readFileSync(stepPath, 'utf8');

  let refShapeId = null;
  let replayedShapeId = null;
  let detail;

  try {
    refShapeId = kernel.importStep(refStepText);
    const refValid = kernel.isValidShape(refShapeId);
    const refVolume = kernel.getVolume(refShapeId);
    const refBodyCount = Math.max(countStepSolidBodies(refStepText), refVolume > 0 ? 1 : 0);

    if (!existsSync(companionJsonPath)) {
      detail = {
        file: relPath,
        valid: false,
        replayed: false,
        expectedBodyCount: refBodyCount,
        expectedVolume: refVolume,
        pass: false,
        error: 'Missing companion Fusion design JSON (self-comparison forbidden)',
      };
    } else {
      const designJson = JSON.parse(readFileSync(companionJsonPath, 'utf8'));
      let replayed = null;

      if (isFusionGalleryDesignJson(designJson)) {
        const translated = translateFusionGalleryDesign(designJson, {
          unitScaleToMm: options.unitScaleToMm ?? 10,
          coordinateSpace: options.coordinateSpace ?? 'auto',
          symmetricDistanceMode: options.symmetricDistanceMode ?? 'halfLength',
        });
        if (!translated.ok || translated.ops.length === 0) {
          detail = {
            file: relPath,
            valid: false,
            replayed: false,
            expectedBodyCount: refBodyCount,
            expectedVolume: refVolume,
            unsupportedReasons: translated.unsupportedReasons,
            pass: false,
            error:
              translated.unsupportedReasons.join('; ') ||
              'Fusion translator produced zero extrude operations',
          };
        } else {
          replayed = executeTranslatedFusionOps(kernel, translated.ops);
          if (replayed === null) {
            detail = {
              file: relPath,
              valid: false,
              replayed: false,
              expectedBodyCount: refBodyCount,
              expectedVolume: refVolume,
              pass: false,
              error: 'Translated Fusion replay produced no solid body',
            };
          }
        }
      } else if (Array.isArray(designJson?.operations) && designJson.operations.length > 0) {
        replayed = replaySyntheticFusionOperations(kernel, designJson.operations);
        if (replayed === null) {
          detail = {
            file: relPath,
            valid: false,
            replayed: false,
            expectedBodyCount: refBodyCount,
            expectedVolume: refVolume,
            pass: false,
            error: 'Synthetic Fusion replay returned no solid body',
          };
        }
      } else {
        detail = {
          file: relPath,
          valid: false,
          replayed: false,
          expectedBodyCount: refBodyCount,
          expectedVolume: refVolume,
          pass: false,
          error:
            'Unrecognized or empty Fusion design JSON — requires real { sequence, entities } or operations[] (self-comparison forbidden)',
        };
      }

      if (replayed !== null && detail === undefined) {
        replayedShapeId = replayed.shapeId;
        if (replayedShapeId === refShapeId) {
          throw new Error('Anti-gaming violation: replayedShapeId must never equal refShapeId');
        }
        const replayedValid = kernel.isValidShape(replayedShapeId);
        const replayedVolume = kernel.getVolume(replayedShapeId);
        const replayedBodyCount = replayed.bodyCount;
        const volRel = computeRelativeError(replayedVolume, refVolume);
        const modelPass =
          refValid &&
          replayedValid &&
          replayedShapeId !== refShapeId &&
          replayedBodyCount === refBodyCount &&
          volRel <= F02_MAX_VOL_REL_ERROR;

        detail = {
          file: relPath,
          valid: replayedValid,
          replayed: true,
          bodyCount: replayedBodyCount,
          expectedBodyCount: refBodyCount,
          volume: replayedVolume,
          expectedVolume: refVolume,
          volumeRelError: volRel,
          pass: modelPass,
        };
      }
    }
  } catch (error) {
    detail = {
      file: relPath,
      valid: false,
      replayed: false,
      pass: false,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    if (replayedShapeId !== null) {
      kernel.releaseShape(replayedShapeId);
    }
    if (refShapeId !== null) {
      kernel.releaseShape(refShapeId);
    }
  }

  const leakedHandles = measureLeakedHandles(kernel);
  if (leakedHandles > 0) {
    detail = {
      ...detail,
      pass: false,
      leakedHandles,
      error: detail.error
        ? `${detail.error}; P-13 leak: ${leakedHandles} handle(s)`
        : `P-13 handle leak: ${leakedHandles} handle(s)`,
    };
  }

  return { detail, leakedHandles };
}

/**
 * Evaluate a single ABC STEP model (`X-05`): `importStep` + pre-mesh `healImportedShape` +
 * scale-aware `tessellate` (`relative: true` on large/high-face assemblies) + `P-13 = 0`.
 * Strictly marks 0-face wireframe STEP models honestly as `valid: false` (`triangleCount: 0`).
 */
export function evaluateSingleAbcModel(kernel, filePath, corpusDir) {
  const relPath = path.relative(corpusDir, filePath).replaceAll('\\', '/');
  const stepText = readFileSync(filePath, 'utf8');

  let shapeId = null;
  let detail;
  let crash = false;

  try {
    shapeId = kernel.importStep(stepText);
    const initialFaceCount =
      typeof kernel.getSubShapeCount === 'function'
        ? kernel.getSubShapeCount(shapeId, 'face')
        : 1;

    let valid = false;
    let healed = false;
    let faceCount = initialFaceCount;
    let usedRelativeTessellation = false;
    let triangleCount = 0;
    let vertexCount = 0;

    if (initialFaceCount === 0) {
      // 0-face wireframe STEP has no surfaces to triangulate -> honestly valid: false
      valid = false;
    } else {
      // Heal BEFORE meshing to clear malformed edges/pcurves prior to BRepMesh
      if (typeof kernel.healImportedShape === 'function') {
        const healRes = kernel.healImportedShape(shapeId, {
          maxFacesForDeepHeal: ABC_MAX_FACES_FOR_DEEP_HEAL,
          selectiveLargeCompoundHealMs: ABC_SELECTIVE_LARGE_HEAL_MS,
        });
        if (healRes.shapeId !== shapeId) {
          kernel.releaseShape(shapeId);
          shapeId = healRes.shapeId;
        }
        healed = healRes.healed;
        valid = healRes.isValid;
      } else {
        valid = kernel.isValidShape(shapeId);
      }

      faceCount =
        typeof kernel.getSubShapeCount === 'function'
          ? kernel.getSubShapeCount(shapeId, 'face')
          : initialFaceCount;

      if (faceCount === 0) {
        valid = false;
      } else {
        const bb = kernel.getBoundingBox(shapeId);
        const maxDiagMm = Math.hypot(
          bb.max[0] - bb.min[0],
          bb.max[1] - bb.min[1],
          bb.max[2] - bb.min[2],
        );
        const isUltraLarge =
          faceCount > ABC_LARGE_MAX_FACES ||
          (faceCount > ABC_MAX_FACES_FOR_DEEP_HEAL && maxDiagMm > 1000);
        usedRelativeTessellation =
          isUltraLarge ||
          !Number.isFinite(maxDiagMm) ||
          maxDiagMm > ABC_COMPACT_MAX_DIAG_MM ||
          faceCount > ABC_COMPACT_MAX_FACES;
        const tessOptions = isUltraLarge
          ? {
              linearDeflection: ABC_ULTRA_RELATIVE_LINEAR_DEFLECTION,
              angularDeflection: ABC_ULTRA_ANGULAR_DEFLECTION,
              relative: true,
            }
          : usedRelativeTessellation
            ? {
                linearDeflection: ABC_RELATIVE_LINEAR_DEFLECTION,
                angularDeflection: ABC_ANGULAR_DEFLECTION,
                relative: true,
              }
            : {
                linearDeflection: ABC_COMPACT_LINEAR_DEFLECTION,
                angularDeflection: ABC_ANGULAR_DEFLECTION,
              };
        const mesh = kernel.tessellate(shapeId, tessOptions);
        triangleCount = mesh.triangleCount;
        vertexCount = mesh.vertexCount;
      }
    }

    const tessellated = triangleCount > 0 && vertexCount > 0;
    const modelPass = valid && tessellated;
    detail = {
      file: relPath,
      valid,
      healed,
      faceCount,
      usedRelativeTessellation,
      triangleCount,
      pass: modelPass,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/abort|unreachable|out of memory|wasm/i.test(message)) {
      crash = true;
    }
    detail = {
      file: relPath,
      valid: false,
      triangleCount: 0,
      pass: false,
      error: message,
    };
  } finally {
    if (shapeId !== null) {
      kernel.releaseShape(shapeId);
    }
  }

  const leakedHandles = measureLeakedHandles(kernel);
  if (leakedHandles > 0) {
    detail = {
      ...detail,
      pass: false,
      leakedHandles,
      error: detail.error
        ? `${detail.error}; P-13 leak: ${leakedHandles} handle(s)`
        : `P-13 handle leak: ${leakedHandles} handle(s)`,
    };
  }

  return { detail, leakedHandles, crash };
}

function writeNdjson(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

async function readStdinText() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function runWorkerMain() {
  const jobRaw = await readStdinText();
  const job = JSON.parse(jobRaw);
  const mode = job.mode;
  const corpusDir = job.corpusDir;
  const files = Array.isArray(job.files) ? job.files : [];
  const startOffset = typeof job.startOffset === 'number' ? job.startOffset : 0;
  const rssRecycleBytes =
    typeof job.rssRecycleBytes === 'number' ? job.rssRecycleBytes : RSS_RECYCLE_WATERMARK_BYTES;
  const rssHardCapBytes =
    typeof job.rssHardCapBytes === 'number' ? job.rssHardCapBytes : RSS_HARD_CAP_BYTES;

  const { createOcctWasmKernel } = await import('../src/adapter/occt-wasm-kernel.ts');
  const kernel = await createOcctWasmKernel();

  let peakRssBytes = process.memoryUsage().rss;
  let processed = 0;

  try {
    for (let i = startOffset; i < files.length; i += 1) {
      const filePath = files[i];
      const relPath = path.relative(corpusDir, filePath).replaceAll('\\', '/');
      writeNdjson({ event: 'start', index: i, file: relPath });

      let outcome;
      if (mode === 'abc') {
        outcome = evaluateSingleAbcModel(kernel, filePath, corpusDir);
      } else if (mode === 'fusion') {
        outcome = evaluateSingleFusionDesign(kernel, filePath, corpusDir, {
          unitScaleToMm: job.unitScaleToMm,
          coordinateSpace: job.coordinateSpace,
          symmetricDistanceMode: job.symmetricDistanceMode,
        });
      } else {
        throw new Error(`Unknown worker mode "${String(mode)}"`);
      }

      processed += 1;
      const rssBytes = process.memoryUsage().rss;
      const wasmHeapBytes = typeof kernel.getWasmHeapBytes === 'function' ? kernel.getWasmHeapBytes() : 0;
      if (rssBytes > peakRssBytes) {
        peakRssBytes = rssBytes;
      }

      const rssCapExceeded = rssBytes > rssHardCapBytes;
      writeNdjson({
        event: 'done',
        index: i,
        file: relPath,
        detail: outcome.detail,
        leakedHandles: outcome.leakedHandles,
        crash: outcome.crash === true,
        rssBytes,
        wasmHeapBytes,
        rssCapExceeded,
      });

      if (outcome.leakedHandles > 0) {
        writeNdjson({
          event: 'recycle',
          reason: 'LEAKED_HANDLES',
          nextIndex: i + 1,
          leakedHandles: outcome.leakedHandles,
          rssBytes,
          wasmHeapBytes,
        });
        break;
      }

      if (rssCapExceeded || rssBytes > rssRecycleBytes || wasmHeapBytes > rssRecycleBytes) {
        writeNdjson({
          event: 'recycle',
          reason: rssCapExceeded ? 'RSS_HARD_CAP' : 'RSS_WATERMARK',
          nextIndex: i + 1,
          rssBytes,
          wasmHeapBytes,
          rssCapExceeded,
        });
        break;
      }
    }

    writeNdjson({
      event: 'chunk_done',
      processed,
      peakRssBytes,
    });
  } finally {
    kernel.dispose();
  }
}

const isMainModule =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === SCRIPT_PATH;

if (isMainModule) {
  try {
    await runWorkerMain();
  } catch (error) {
    process.stderr.write(
      `[replay-corpora-worker] ERROR: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  }
}
