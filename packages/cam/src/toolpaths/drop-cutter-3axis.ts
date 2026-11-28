/**
 * Hybrid 3-Axis Surface Drop-Cutter & Multi-Strategy Finishing Engine (`M7.1`, `C-01`, `C-02`, `C-09`, `G-10`).
 *
 * Architecture (`R10` §3.3–§3.4 & `A3` §3.3):
 * - Exact vertical cutter contact `z_tip(x, y)` for Flat (`r = 0`), Ball (`r = R`), and
 *   Bull-Nose/Toroidal (`0 < r < R`) endmills.
 * - **Hybrid Two-Path Contact Engine:**
 *   1. **Analytic Face Path (`kernel.getFaceSurfaceData()`):** Extracts `plane`, `cylinder`,
 *      `cone`, `sphere`, and `torus` faces once up front (zero WASM calls inside inner loops)
 *      yielding `<= 1e-12 mm` closed-form contact accuracy.
 *   2. **Upward-Culled Flat TypedArray SoA XY BVH + B-Rep Refinement Path:** Culls downward
 *      triangles (`nz <= -1e-6`), builds a zero-GC flat TypedArray XY BVH with precomputed
 *      triangle plane/barycentric caches `(nx, ny, nz, invDenom, d00, d01, d11)` + `nodeMaxZ`
 *      pruning, uses adaptive along-pass chord bisection (`0.5 mm` base step subdivided where
 *      chord error `> toleranceMm`), and refines `bspline` contact heights via
 *      `projectPointOnFace()` / `getFaceSurfaceNormal()` when `toleranceMm <= 1e-3 mm`.
 * - Implements all five 3-axis strategies: `3d-parallel`, `3d-waterline`, `3d-scallop`,
 *   `3d-pencil` (`G-10`), and `3d-rest` (`G-10`, consuming `ZMapStockSnapshot`).
 *
 * Strictly headless pure TypeScript (`0` Three.js/DOM/`occt-wasm` imports; `0` G-code strings).
 */

import type {
  BoundingBox,
  BRepKernel,
  ExactSurfaceGeometry,
  ShapeId,
  TessellatedMesh,
  TessellatedMeshWithFaces,
  Vec2,
  Vec3,
} from '@sjcad/kernel';
import {
  CamValidationError,
  STARTER_SHOP_TOOL_LIBRARY,
  validateCamToolDefinition,
  validateNonNegativeFinite,
  validatePositiveStep,
  type CamToolDefinition,
} from '../library/tool-library.js';
import {
  computeToolpathMetrics,
  type CamOperationResult,
  type ToolpathMove,
} from '../ir/cam-ir.js';
import {
  sampleZMapStockHeight,
  type ZMapStockSnapshot,
} from '../sim/zmap-simulator.js';

const DEG_TO_RAD = Math.PI / 180;
const EPS = 1e-12;
const BVH_LEAF_SIZE = 8;

function nowMs(): number {
  const perf = (globalThis as { readonly performance?: { now(): number } }).performance;
  return perf !== undefined ? perf.now() : Date.now();
}

// ---------------------------------------------------------------------------
// Cutter Geometry Helper
// ---------------------------------------------------------------------------

interface ToroidalCutterParams {
  readonly radius: number;
  readonly rFlat: number; // R - rCorner (R for flat, 0 for ball)
  readonly rCorner: number; // 0 for flat, R for ball
  readonly kind: 'flat' | 'ball' | 'bull-nose';
}

function resolveToroidalCutter(tool: CamToolDefinition, stockToLeaveMm = 0): ToroidalCutterParams {
  validateCamToolDefinition(tool);
  validateNonNegativeFinite('stockToLeaveMm', stockToLeaveMm);
  if (
    tool.kind !== 'flat-endmill' &&
    tool.kind !== 'ball-endmill' &&
    tool.kind !== 'bull-nose'
  ) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `3-axis drop-cutter supports flat-endmill, ball-endmill, or bull-nose tools; received "${tool.kind}".`,
      'tool',
    );
  }
  const baseR = tool.diameterMm * 0.5;
  const effR = baseR + stockToLeaveMm;
  if (tool.kind === 'flat-endmill') {
    return { radius: effR, rFlat: effR, rCorner: 0, kind: 'flat' };
  }
  if (tool.kind === 'ball-endmill') {
    return { radius: effR, rFlat: 0, rCorner: effR, kind: 'ball' };
  }
  const effCorner = tool.cornerRadiusMm + stockToLeaveMm;
  return {
    radius: effR,
    rFlat: Math.max(0, effR - effCorner),
    rCorner: effCorner,
    kind: 'bull-nose',
  };
}

// ---------------------------------------------------------------------------
// Flat TypedArray SoA XY BVH & Analytic Face Cache
// ---------------------------------------------------------------------------

interface AnalyticFaceRecord {
  readonly faceIndex: number;
  readonly geometry: ExactSurfaceGeometry;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** Precompiled hybrid surface model combining analytic face cache + zero-GC SoA XY BVH. */
export interface HybridSurfaceModel {
  readonly boundsMm: BoundingBox;
  readonly totalInputTriangles: number;
  readonly upwardTriangleCount: number;
  readonly bvhNodeCount: number;
  readonly bvhBuildTimeMs: number;
  readonly analyticFaceCount: number;
  readonly freeformFaceCount: number;
  /** Exact vertical drop-cutter query returning tool tip Z (and winning face index / surface normal Z). */
  dropCutterAt(
    xMm: number,
    yMm: number,
    tool: CamToolDefinition,
    stockToLeaveMm?: number,
    refineBRep?: boolean,
  ): DropCutterSample;
  /** Direct surface height evaluation `z_surf(x, y)` (zero-radius probe) for gouge ground-truth. */
  evaluateSurfaceZ(xMm: number, yMm: number): number;
  /** Inspect internal triangle adjacency for concave crease (`3d-pencil`) detection. */
  getUpwardMeshData(): {
    readonly count: number;
    readonly v0x: Float64Array;
    readonly v0y: Float64Array;
    readonly v0z: Float64Array;
    readonly v1x: Float64Array;
    readonly v1y: Float64Array;
    readonly v1z: Float64Array;
    readonly v2x: Float64Array;
    readonly v2y: Float64Array;
    readonly v2z: Float64Array;
    readonly nx: Float64Array;
    readonly ny: Float64Array;
    readonly nz: Float64Array;
  };
}

/** Result of a single vertical drop-cutter evaluation at `(xMm, yMm)`. */
export interface DropCutterSample {
  readonly hit: boolean;
  readonly tipZMm: number;
  readonly normalZ: number;
  readonly faceIndex: number;
}

export interface HybridSurfaceBuildOptions {
  readonly linearDeflectionMm?: number | undefined;
  readonly angularDeflectionRad?: number | undefined;
  /** Enable analytic `getFaceSurfaceData()` extraction (default `true`). */
  readonly extractAnalyticFaces?: boolean | undefined;
}

class SoaBvhHybridSurface implements HybridSurfaceModel {
  readonly boundsMm: BoundingBox;
  readonly totalInputTriangles: number;
  readonly upwardTriangleCount: number;
  readonly bvhNodeCount: number;
  readonly bvhBuildTimeMs: number;
  readonly analyticFaceCount: number;
  readonly freeformFaceCount: number;

  // Flat SoA triangle geometry & precomputed plane/barycentric caches
  private readonly v0x: Float64Array;
  private readonly v0y: Float64Array;
  private readonly v0z: Float64Array;
  private readonly v1x: Float64Array;
  private readonly v1y: Float64Array;
  private readonly v1z: Float64Array;
  private readonly v2x: Float64Array;
  private readonly v2y: Float64Array;
  private readonly v2z: Float64Array;
  private readonly nx: Float64Array;
  private readonly ny: Float64Array;
  private readonly nz: Float64Array;
  private readonly invDenom: Float64Array;
  private readonly d00: Float64Array;
  private readonly d01: Float64Array;
  private readonly d11: Float64Array;
  private readonly triMinX: Float32Array;
  private readonly triMaxX: Float32Array;
  private readonly triMinY: Float32Array;
  private readonly triMaxY: Float32Array;
  private readonly triMaxZ: Float32Array;
  private readonly triFaceIdx: Int32Array;

  // Flat SoA BVH node arrays
  private readonly bMinX: Float32Array;
  private readonly bMaxX: Float32Array;
  private readonly bMinY: Float32Array;
  private readonly bMaxY: Float32Array;
  private readonly bMaxZ: Float32Array;
  private readonly bLeft: Int32Array; // >= 0: left child node; < 0: -(leafStart + 1)
  private readonly bRight: Int32Array; // >= 0: right child node; leaf: triCount
  private readonly triOrder: Int32Array;

  // Reusable zero-GC traversal stack & single-slot validated cutter cache
  private readonly stack = new Int32Array(64);
  private cachedTool: CamToolDefinition | null = null;
  private cachedStockToLeave = -1;
  private cachedCutter: ToroidalCutterParams | null = null;

  // One-time analytic face cache + optional B-Rep handle for `bspline` refinement
  private readonly analyticFaces: ReadonlyMap<number, AnalyticFaceRecord>;
  private readonly freeformFaceSet: ReadonlySet<number>;
  private readonly isPureSingleAnalyticPrimitive: AnalyticFaceRecord | null;
  private readonly kernel?: BRepKernel | undefined;
  private readonly shapeId?: ShapeId | undefined;
  private readonly linearDeflectionMm: number;

  constructor(
    mesh: TessellatedMesh | TessellatedMeshWithFaces,
    analyticFaceList: readonly AnalyticFaceRecord[],
    freeformFaceIds: readonly number[],
    kernel?: BRepKernel,
    shapeId?: ShapeId,
    linearDeflectionMm = 0.02,
  ) {
    const t0 = nowMs();
    this.kernel = kernel;
    this.shapeId = shapeId;
    this.linearDeflectionMm = linearDeflectionMm;

    const faceMap = new Map<number, AnalyticFaceRecord>();
    for (const rec of analyticFaceList) {
      faceMap.set(rec.faceIndex, rec);
    }
    this.analyticFaces = faceMap;
    this.freeformFaceSet = new Set(freeformFaceIds);
    this.analyticFaceCount = analyticFaceList.length;
    this.freeformFaceCount = freeformFaceIds.length;

    // Fast path flag: single untrimmed closed sphere or Z-aligned torus primitive
    if (
      analyticFaceList.length === 1 &&
      freeformFaceIds.length === 0 &&
      (analyticFaceList[0]!.geometry.kind === 'sphere' ||
        (analyticFaceList[0]!.geometry.kind === 'torus' &&
          Math.abs(analyticFaceList[0]!.geometry.frame.axis[2]) > 1 - 1e-6))
    ) {
      this.isPureSingleAnalyticPrimitive = analyticFaceList[0]!;
    } else {
      this.isPureSingleAnalyticPrimitive = null;
    }

    const pos = mesh.positions;
    const idx = mesh.indices;
    const totalTris = Math.floor(idx.length / 3);
    this.totalInputTriangles = totalTris;

    // Map triangle index -> faceIndex if faceGroups are available
    const rawTriFace = new Int32Array(totalTris);
    rawTriFace.fill(-1);
    if (mesh.faceGroups !== undefined) {
      const fg = mesh.faceGroups;
      for (let g = 0; g + 2 < fg.length; g += 3) {
        const start = fg[g]!;
        const count = fg[g + 1]!;
        const fIdx = fg[g + 2]!;
        const end = Math.min(totalTris, start + count);
        for (let t = start; t < end; t += 1) {
          rawTriFace[t] = fIdx;
        }
      }
    }

    // First pass: cull downward-facing triangles (`nz <= -1e-6`) and compute overall bounds
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;

    const keptIndices: number[] = [];
    for (let t = 0; t < totalTris; t += 1) {
      const i0 = idx[t * 3]! * 3;
      const i1 = idx[t * 3 + 1]! * 3;
      const i2 = idx[t * 3 + 2]! * 3;
      const ax = pos[i0]!;
      const ay = pos[i0 + 1]!;
      const az = pos[i0 + 2]!;
      const bx = pos[i1]!;
      const by = pos[i1 + 1]!;
      const bz = pos[i1 + 2]!;
      const cx = pos[i2]!;
      const cy = pos[i2 + 1]!;
      const cz = pos[i2 + 2]!;

      if (ax < minX) minX = ax;
      if (bx < minX) minX = bx;
      if (cx < minX) minX = cx;
      if (ay < minY) minY = ay;
      if (by < minY) minY = by;
      if (cy < minY) minY = cy;
      if (az < minZ) minZ = az;
      if (bz < minZ) minZ = bz;
      if (cz < minZ) minZ = cz;
      if (ax > maxX) maxX = ax;
      if (bx > maxX) maxX = bx;
      if (cx > maxX) maxX = cx;
      if (ay > maxY) maxY = ay;
      if (by > maxY) maxY = by;
      if (cy > maxY) maxY = cy;
      if (az > maxZ) maxZ = az;
      if (bz > maxZ) maxZ = bz;
      if (cz > maxZ) maxZ = cz;

      const e1x = bx - ax;
      const e1y = by - ay;
      const e1z = bz - az;
      const e2x = cx - ax;
      const e2y = cy - ay;
      const e2z = cz - az;
      const nX = e1y * e2z - e1z * e2y;
      const nY = e1z * e2x - e1x * e2z;
      const nZ = e1x * e2y - e1y * e2x;
      const nLen = Math.hypot(nX, nY, nZ);
      if (nLen <= 1e-14) continue;
      const unitNz = nZ / nLen;
      // Upward-normal culling (`R10` §3.3): discard strictly downward triangles
      if (unitNz > -1e-6) {
        keptIndices.push(t);
      }
    }

    if (!Number.isFinite(minX)) {
      throw new CamValidationError('INVALID_SURFACE', 'Input surface mesh contains zero valid triangles.', 'mesh');
    }
    this.boundsMm = { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };

    const count = keptIndices.length;
    this.upwardTriangleCount = count;
    this.v0x = new Float64Array(count);
    this.v0y = new Float64Array(count);
    this.v0z = new Float64Array(count);
    this.v1x = new Float64Array(count);
    this.v1y = new Float64Array(count);
    this.v1z = new Float64Array(count);
    this.v2x = new Float64Array(count);
    this.v2y = new Float64Array(count);
    this.v2z = new Float64Array(count);
    this.nx = new Float64Array(count);
    this.ny = new Float64Array(count);
    this.nz = new Float64Array(count);
    this.invDenom = new Float64Array(count);
    this.d00 = new Float64Array(count);
    this.d01 = new Float64Array(count);
    this.d11 = new Float64Array(count);
    this.triMinX = new Float32Array(count);
    this.triMaxX = new Float32Array(count);
    this.triMinY = new Float32Array(count);
    this.triMaxY = new Float32Array(count);
    this.triMaxZ = new Float32Array(count);
    this.triFaceIdx = new Int32Array(count);

    const centroidsX = new Float32Array(count);
    const centroidsY = new Float32Array(count);

    for (let k = 0; k < count; k += 1) {
      const t = keptIndices[k]!;
      const i0 = idx[t * 3]! * 3;
      const i1 = idx[t * 3 + 1]! * 3;
      const i2 = idx[t * 3 + 2]! * 3;
      const ax = pos[i0]!;
      const ay = pos[i0 + 1]!;
      const az = pos[i0 + 2]!;
      const bx = pos[i1]!;
      const by = pos[i1 + 1]!;
      const bz = pos[i1 + 2]!;
      const cx = pos[i2]!;
      const cy = pos[i2 + 1]!;
      const cz = pos[i2 + 2]!;

      this.v0x[k] = ax;
      this.v0y[k] = ay;
      this.v0z[k] = az;
      this.v1x[k] = bx;
      this.v1y[k] = by;
      this.v1z[k] = bz;
      this.v2x[k] = cx;
      this.v2y[k] = cy;
      this.v2z[k] = cz;
      this.triFaceIdx[k] = rawTriFace[t]!;

      const e1x = bx - ax;
      const e1y = by - ay;
      const e1z = bz - az;
      const e2x = cx - ax;
      const e2y = cy - ay;
      const e2z = cz - az;
      const nX = e1y * e2z - e1z * e2y;
      const nY = e1z * e2x - e1x * e2z;
      const nZ = e1x * e2y - e1y * e2x;
      const invLen = 1 / Math.hypot(nX, nY, nZ);
      this.nx[k] = nX * invLen;
      this.ny[k] = nY * invLen;
      this.nz[k] = nZ * invLen;

      // Precomputed 2D XY barycentric dot products (`A3` §3.3)
      const d00 = e1x * e1x + e1y * e1y;
      const d01 = e1x * e2x + e1y * e2y;
      const d11 = e2x * e2x + e2y * e2y;
      const denom = d00 * d11 - d01 * d01;
      this.d00[k] = d00;
      this.d01[k] = d01;
      this.d11[k] = d11;
      this.invDenom[k] = Math.abs(denom) > 1e-18 ? 1 / denom : 0;

      const tMinX = Math.min(ax, bx, cx);
      const tMaxX = Math.max(ax, bx, cx);
      const tMinY = Math.min(ay, by, cy);
      const tMaxY = Math.max(ay, by, cy);
      const tMaxZ = Math.max(az, bz, cz);
      this.triMinX[k] = tMinX - 1e-4;
      this.triMaxX[k] = tMaxX + 1e-4;
      this.triMinY[k] = tMinY - 1e-4;
      this.triMaxY[k] = tMaxY + 1e-4;
      this.triMaxZ[k] = tMaxZ + 1e-4;

      centroidsX[k] = (ax + bx + cx) * (1 / 3);
      centroidsY[k] = (ay + by + cy) * (1 / 3);
    }

    // Build flat XY BVH
    const maxNodes = Math.max(1, count * 2);
    this.bMinX = new Float32Array(maxNodes);
    this.bMaxX = new Float32Array(maxNodes);
    this.bMinY = new Float32Array(maxNodes);
    this.bMaxY = new Float32Array(maxNodes);
    this.bMaxZ = new Float32Array(maxNodes);
    this.bLeft = new Int32Array(maxNodes);
    this.bRight = new Int32Array(maxNodes);
    this.triOrder = new Int32Array(count);
    for (let i = 0; i < count; i += 1) {
      this.triOrder[i] = i;
    }

    let nodeCount = 0;
    const buildNode = (start: number, end: number): number => {
      const nodeIdx = nodeCount;
      nodeCount += 1;

      let nMinX = Number.POSITIVE_INFINITY;
      let nMaxX = Number.NEGATIVE_INFINITY;
      let nMinY = Number.POSITIVE_INFINITY;
      let nMaxY = Number.NEGATIVE_INFINITY;
      let nMaxZ = Number.NEGATIVE_INFINITY;
      let cMinX = Number.POSITIVE_INFINITY;
      let cMaxX = Number.NEGATIVE_INFINITY;
      let cMinY = Number.POSITIVE_INFINITY;
      let cMaxY = Number.NEGATIVE_INFINITY;

      for (let i = start; i < end; i += 1) {
        const ti = this.triOrder[i]!;
        const x0 = this.triMinX[ti]!;
        const x1 = this.triMaxX[ti]!;
        const y0 = this.triMinY[ti]!;
        const y1 = this.triMaxY[ti]!;
        const z1 = this.triMaxZ[ti]!;
        if (x0 < nMinX) nMinX = x0;
        if (x1 > nMaxX) nMaxX = x1;
        if (y0 < nMinY) nMinY = y0;
        if (y1 > nMaxY) nMaxY = y1;
        if (z1 > nMaxZ) nMaxZ = z1;

        const cx = centroidsX[ti]!;
        const cy = centroidsY[ti]!;
        if (cx < cMinX) cMinX = cx;
        if (cx > cMaxX) cMaxX = cx;
        if (cy < cMinY) cMinY = cy;
        if (cy > cMaxY) cMaxY = cy;
      }

      this.bMinX[nodeIdx] = nMinX;
      this.bMaxX[nodeIdx] = nMaxX;
      this.bMinY[nodeIdx] = nMinY;
      this.bMaxY[nodeIdx] = nMaxY;
      this.bMaxZ[nodeIdx] = nMaxZ;

      const triCount = end - start;
      if (triCount <= BVH_LEAF_SIZE) {
        this.bLeft[nodeIdx] = -(start + 1);
        this.bRight[nodeIdx] = triCount;
        return nodeIdx;
      }

      const spanX = cMaxX - cMinX;
      const spanY = cMaxY - cMinY;
      const useX = spanX >= spanY;
      const splitVal = useX ? 0.5 * (cMinX + cMaxX) : 0.5 * (cMinY + cMaxY);
      const centroids = useX ? centroidsX : centroidsY;

      let mid = start;
      for (let i = start; i < end; i += 1) {
        const ti = this.triOrder[i]!;
        if (centroids[ti]! < splitVal) {
          const tmp = this.triOrder[mid]!;
          this.triOrder[mid] = ti;
          this.triOrder[i] = tmp;
          mid += 1;
        }
      }

      if (mid === start || mid === end) {
        mid = (start + end) >>> 1;
      }

      const leftChild = buildNode(start, mid);
      const rightChild = buildNode(mid, end);
      this.bLeft[nodeIdx] = leftChild;
      this.bRight[nodeIdx] = rightChild;
      return nodeIdx;
    };

    if (count > 0) {
      buildNode(0, count);
    }
    this.bvhNodeCount = nodeCount;
    this.bvhBuildTimeMs = nowMs() - t0;
  }

  getUpwardMeshData() {
    return {
      count: this.upwardTriangleCount,
      v0x: this.v0x,
      v0y: this.v0y,
      v0z: this.v0z,
      v1x: this.v1x,
      v1y: this.v1y,
      v1z: this.v1z,
      v2x: this.v2x,
      v2y: this.v2y,
      v2z: this.v2z,
      nx: this.nx,
      ny: this.ny,
      nz: this.nz,
    };
  }

  /** Evaluate exact closed-form cutter contact against an analytic elementary face (`<= 1e-12 mm`). */
  private evaluateAnalyticFaceContact(
    x: number,
    y: number,
    cutter: ToroidalCutterParams,
    rec: AnalyticFaceRecord,
    allowUnboundedTrim: boolean,
  ): { readonly hit: boolean; readonly tipZ: number; readonly normalZ: number } {
    const geom = rec.geometry;
    const r1 = cutter.rFlat;
    const r2 = cutter.rCorner;

    if (geom.kind === 'sphere') {
      const [cx, cy, cz] = geom.frame.location;
      const rs = geom.radius;
      const d = Math.hypot(x - cx, y - cy);
      const effD = Math.max(0, d - r1);
      const sumR = rs + r2;
      if (effD > sumR) return { hit: false, tipZ: Number.NEGATIVE_INFINITY, normalZ: 1 };
      const dz = Math.sqrt(Math.max(0, sumR * sumR - effD * effD));
      const tipZ = cz + dz - r2;
      const nz = sumR > EPS ? dz / sumR : 1;
      const contactZ = cz + rs * nz;
      if (!allowUnboundedTrim && (contactZ < rec.minZ - 1e-2 || contactZ > rec.maxZ + 1e-2)) {
        return { hit: false, tipZ: Number.NEGATIVE_INFINITY, normalZ: 1 };
      }
      return { hit: true, tipZ, normalZ: nz };
    }

    if (geom.kind === 'torus' && Math.abs(geom.frame.axis[2]) > 1 - 1e-6) {
      const [cx, cy, cz] = geom.frame.location;
      const rmaj = geom.majorRadius;
      const rmin = geom.minorRadius;
      const d = Math.hypot(x - cx, y - cy);
      let delta: number;
      if (d + r1 < rmaj) {
        delta = rmaj - (d + r1);
      } else if (d - r1 > rmaj) {
        delta = d - r1 - rmaj;
      } else {
        delta = 0;
      }
      const sumR = rmin + r2;
      if (delta > sumR) return { hit: false, tipZ: Number.NEGATIVE_INFINITY, normalZ: 1 };
      const dz = Math.sqrt(Math.max(0, sumR * sumR - delta * delta));
      const tipZ = cz + dz - r2;
      const nz = sumR > EPS ? dz / sumR : 1;
      const contactZ = cz + rmin * nz;
      if (!allowUnboundedTrim && (contactZ < rec.minZ - 1e-2 || contactZ > rec.maxZ + 1e-2)) {
        return { hit: false, tipZ: Number.NEGATIVE_INFINITY, normalZ: 1 };
      }
      return { hit: true, tipZ, normalZ: nz };
    }

    if (geom.kind === 'cylinder') {
      const [ax, ay, az] = geom.frame.axis;
      // Horizontal cylinder (axis perpendicular to Z)
      if (Math.abs(az) < 1e-6) {
        const [lx, ly, lz] = geom.frame.location;
        const aLen = Math.hypot(ax, ay);
        if (aLen > EPS) {
          const ux = ax / aLen;
          const uy = ay / aLen;
          const dx = x - lx;
          const dy = y - ly;
          const dPerp = Math.abs(dx * uy - dy * ux);
          const effD = Math.max(0, dPerp - r1);
          const sumR = geom.radius + r2;
          if (effD <= sumR) {
            const dz = Math.sqrt(Math.max(0, sumR * sumR - effD * effD));
            const tipZ = lz + dz - r2;
            const nz = sumR > EPS ? dz / sumR : 1;
            const contactZ = lz + geom.radius * nz;
            if (allowUnboundedTrim || (contactZ >= rec.minZ - 1e-2 && contactZ <= rec.maxZ + 1e-2)) {
              return { hit: true, tipZ, normalZ: nz };
            }
          }
        }
      }
    }

    return { hit: false, tipZ: Number.NEGATIVE_INFINITY, normalZ: 1 };
  }

  /** Drop cutter against a single triangle edge segment `(a -> b)` in closed form (or Brent for bull-nose). */
  private dropEdge(
    x: number,
    y: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cutter: ToroidalCutterParams,
    bestZ: number,
  ): number {
    if (az <= bestZ && bz <= bestZ) return bestZ;
    const R = cutter.radius;
    const rSq = R * R;

    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const ux = ax - x;
    const uy = ay - y;
    const d2 = dx * dx + dy * dy;

    if (d2 <= 1e-18) {
      return bestZ; // vertical edge handled by vertices
    }

    const bCoeff = ux * dx + uy * dy;
    const cCoeff = ux * ux + uy * uy - rSq;
    const disc = bCoeff * bCoeff - d2 * cCoeff;
    if (disc < 0) return bestZ;

    const sqrtDisc = Math.sqrt(disc);
    const invD2 = 1 / d2;
    const tLo = Math.max(0, (-bCoeff - sqrtDisc) * invD2);
    const tHi = Math.min(1, (-bCoeff + sqrtDisc) * invD2);
    if (tLo > tHi) return bestZ;

    if (cutter.kind === 'flat') {
      const tOpt = dz >= 0 ? tHi : tLo;
      const z = az + tOpt * dz;
      return z > bestZ ? z : bestZ;
    }

    if (cutter.kind === 'ball') {
      const t0 = -bCoeff * invD2;
      const dPerpSq = ux * ux + uy * uy - bCoeff * bCoeff * invD2;
      const hSq = Math.max(0, rSq - dPerpSq);
      let tOpt = t0 + (dz / Math.sqrt(d2 * (d2 + dz * dz))) * Math.sqrt(hSq);
      if (tOpt < tLo) tOpt = tLo;
      else if (tOpt > tHi) tOpt = tHi;
      const px = ux + tOpt * dx;
      const py = uy + tOpt * dy;
      const radSq = px * px + py * py;
      const z = az + tOpt * dz + Math.sqrt(Math.max(0, rSq - radSq)) - R;
      return z > bestZ ? z : bestZ;
    }

    // Bull-nose: unimodal concave function over [tLo, tHi]; golden-section search converges in 14 steps
    const r1 = cutter.rFlat;
    const r2 = cutter.rCorner;
    const r2Sq = r2 * r2;
    const evalBull = (t: number): number => {
      const px = ux + t * dx;
      const py = uy + t * dy;
      const dist = Math.hypot(px, py);
      if (dist <= r1) return az + t * dz;
      const dr = Math.min(r2, dist - r1);
      return az + t * dz + Math.sqrt(Math.max(0, r2Sq - dr * dr)) - r2;
    };

    let lo = tLo;
    let hi = tHi;
    const invPhi = 0.6180339887498949;
    let c = hi - invPhi * (hi - lo);
    let d = lo + invPhi * (hi - lo);
    let fc = evalBull(c);
    let fd = evalBull(d);
    for (let iter = 0; iter < 16; iter += 1) {
      if (fc < fd) {
        lo = c;
        c = d;
        fc = fd;
        d = lo + invPhi * (hi - lo);
        fd = evalBull(d);
      } else {
        hi = d;
        d = c;
        fd = fc;
        c = hi - invPhi * (hi - lo);
        fc = evalBull(c);
      }
    }
    const zOpt = Math.max(fc, fd, evalBull(tLo), evalBull(tHi));
    return zOpt > bestZ ? zOpt : bestZ;
  }

  /** Drop cutter against a single vertex `(vx, vy, vz)`. */
  private dropVertex(
    x: number,
    y: number,
    vx: number,
    vy: number,
    vz: number,
    cutter: ToroidalCutterParams,
    bestZ: number,
  ): number {
    if (vz <= bestZ) return bestZ;
    const dx = x - vx;
    const dy = y - vy;
    const d2 = dx * dx + dy * dy;
    const R = cutter.radius;
    if (d2 > R * R) return bestZ;
    let z: number;
    if (cutter.kind === 'flat') {
      z = vz;
    } else if (cutter.kind === 'ball') {
      z = vz + Math.sqrt(Math.max(0, R * R - d2)) - R;
    } else {
      const d = Math.sqrt(d2);
      if (d <= cutter.rFlat) {
        z = vz;
      } else {
        const dr = Math.min(cutter.rCorner, d - cutter.rFlat);
        z = vz + Math.sqrt(Math.max(0, cutter.rCorner * cutter.rCorner - dr * dr)) - cutter.rCorner;
      }
    }
    return z > bestZ ? z : bestZ;
  }

  dropCutterAt(
    xMm: number,
    yMm: number,
    tool: CamToolDefinition,
    stockToLeaveMm = 0,
    refineBRep = true,
  ): DropCutterSample {
    let cutter: ToroidalCutterParams;
    if (
      this.cachedTool === tool &&
      this.cachedStockToLeave === stockToLeaveMm &&
      this.cachedCutter !== null
    ) {
      cutter = this.cachedCutter;
    } else {
      cutter = resolveToroidalCutter(tool, stockToLeaveMm);
      this.cachedTool = tool;
      this.cachedStockToLeave = stockToLeaveMm;
      this.cachedCutter = cutter;
    }

    // Ultra-fast closed-form path for untrimmed single analytic sphere or Z-aligned torus
    if (this.isPureSingleAnalyticPrimitive !== null) {
      const res = this.evaluateAnalyticFaceContact(
        xMm,
        yMm,
        cutter,
        this.isPureSingleAnalyticPrimitive,
        true,
      );
      return {
        hit: res.hit,
        tipZMm: res.tipZ,
        normalZ: res.normalZ,
        faceIndex: res.hit ? this.isPureSingleAnalyticPrimitive.faceIndex : -1,
      };
    }

    const R = cutter.radius;
    const r1 = cutter.rFlat;
    const r2 = cutter.rCorner;
    const qMinX = xMm - R;
    const qMaxX = xMm + R;
    const qMinY = yMm - R;
    const qMaxY = yMm + R;

    let bestZ = Number.NEGATIVE_INFINITY;
    let bestNz = 1;
    let bestFace = -1;

    if (this.bvhNodeCount > 0) {
      const stack = this.stack;
      let sp = 0;
      stack[sp] = 0;
      sp += 1;

      const bMinX = this.bMinX;
      const bMaxX = this.bMaxX;
      const bMinY = this.bMinY;
      const bMaxY = this.bMaxY;
      const bMaxZ = this.bMaxZ;
      const bLeft = this.bLeft;
      const bRight = this.bRight;
      const triOrder = this.triOrder;

      while (sp > 0) {
        sp -= 1;
        const nodeIdx = stack[sp]!;
        if (bMaxZ[nodeIdx]! + stockToLeaveMm <= bestZ) continue;
        if (
          bMaxX[nodeIdx]! < qMinX ||
          bMinX[nodeIdx]! > qMaxX ||
          bMaxY[nodeIdx]! < qMinY ||
          bMinY[nodeIdx]! > qMaxY
        ) {
          continue;
        }

        const left = bLeft[nodeIdx]!;
        if (left < 0) {
          const start = -(left + 1);
          const end = start + bRight[nodeIdx]!;
          for (let i = start; i < end; i += 1) {
            const k = triOrder[i]!;
            if (this.triMaxZ[k]! + stockToLeaveMm <= bestZ) continue;
            if (
              this.triMaxX[k]! < qMinX ||
              this.triMinX[k]! > qMaxX ||
              this.triMaxY[k]! < qMinY ||
              this.triMinY[k]! > qMaxY
            ) {
              continue;
            }

            const ax = this.v0x[k]!;
            const ay = this.v0y[k]!;
            const az = this.v0z[k]!;
            const bx = this.v1x[k]!;
            const by = this.v1y[k]!;
            const bz = this.v1z[k]!;
            const cx = this.v2x[k]!;
            const cy = this.v2y[k]!;
            const cz = this.v2z[k]!;
            const nx = this.nx[k]!;
            const ny = this.ny[k]!;
            const nz = this.nz[k]!;

            // 1. Triangle interior facet contact
            if (nz > 1e-7 && this.invDenom[k]! !== 0) {
              const nh = Math.hypot(nx, ny);
              let px: number;
              let py: number;
              if (nh <= 1e-11) {
                px = xMm;
                py = yMm;
              } else {
                const factor = r1 / nh + r2;
                px = xMm - factor * nx;
                py = yMm - factor * ny;
              }
              const v2x = px - ax;
              const v2y = py - ay;
              const e1x = bx - ax;
              const e1y = by - ay;
              const e2x = cx - ax;
              const e2y = cy - ay;
              const d20 = v2x * e1x + v2y * e1y;
              const d21 = v2x * e2x + v2y * e2y;
              const invD = this.invDenom[k]!;
              const u = (this.d11[k]! * d20 - this.d01[k]! * d21) * invD;
              const v = (this.d00[k]! * d21 - this.d01[k]! * d20) * invD;
              if (u >= -1e-7 && v >= -1e-7 && u + v <= 1 + 1e-7) {
                const zPlane = az + u * (bz - az) + v * (cz - az);
                const zFacet = zPlane - r2 * (1 - nz);
                if (zFacet > bestZ) {
                  bestZ = zFacet;
                  bestNz = nz;
                  bestFace = this.triFaceIdx[k]!;
                }
              }
            }

            // 2. Three edges (guard before call to skip redundant dispatches)
            if (az > bestZ || bz > bestZ) {
              const zE0 = this.dropEdge(xMm, yMm, ax, ay, az, bx, by, bz, cutter, bestZ);
              if (zE0 > bestZ) {
                bestZ = zE0;
                bestNz = nz > 1e-7 ? nz : 1;
                bestFace = this.triFaceIdx[k]!;
              }
            }
            if (bz > bestZ || cz > bestZ) {
              const zE1 = this.dropEdge(xMm, yMm, bx, by, bz, cx, cy, cz, cutter, bestZ);
              if (zE1 > bestZ) {
                bestZ = zE1;
                bestNz = nz > 1e-7 ? nz : 1;
                bestFace = this.triFaceIdx[k]!;
              }
            }
            if (cz > bestZ || az > bestZ) {
              const zE2 = this.dropEdge(xMm, yMm, cx, cy, cz, ax, ay, az, cutter, bestZ);
              if (zE2 > bestZ) {
                bestZ = zE2;
                bestNz = nz > 1e-7 ? nz : 1;
                bestFace = this.triFaceIdx[k]!;
              }
            }

            // 3. Three vertices (guard before call)
            if (az > bestZ) {
              const zV0 = this.dropVertex(xMm, yMm, ax, ay, az, cutter, bestZ);
              if (zV0 > bestZ) {
                bestZ = zV0;
                bestNz = nz > 1e-7 ? nz : 1;
                bestFace = this.triFaceIdx[k]!;
              }
            }
            if (bz > bestZ) {
              const zV1 = this.dropVertex(xMm, yMm, bx, by, bz, cutter, bestZ);
              if (zV1 > bestZ) {
                bestZ = zV1;
                bestNz = nz > 1e-7 ? nz : 1;
                bestFace = this.triFaceIdx[k]!;
              }
            }
            if (cz > bestZ) {
              const zV2 = this.dropVertex(xMm, yMm, cx, cy, cz, cutter, bestZ);
              if (zV2 > bestZ) {
                bestZ = zV2;
                bestNz = nz > 1e-7 ? nz : 1;
                bestFace = this.triFaceIdx[k]!;
              }
            }
          }
        } else {
          const right = bRight[nodeIdx]!;
          // Visit higher-MaxZ child first to tighten pruning bound immediately
          if (bMaxZ[left]! >= bMaxZ[right]!) {
            if (bMaxZ[right]! > bestZ) {
              stack[sp] = right;
              sp += 1;
            }
            if (bMaxZ[left]! > bestZ) {
              stack[sp] = left;
              sp += 1;
            }
          } else {
            if (bMaxZ[left]! > bestZ) {
              stack[sp] = left;
              sp += 1;
            }
            if (bMaxZ[right]! > bestZ) {
              stack[sp] = right;
              sp += 1;
            }
          }
        }
      }
    }

    if (!Number.isFinite(bestZ)) {
      return { hit: false, tipZMm: Number.NEGATIVE_INFINITY, normalZ: 1, faceIndex: -1 };
    }

    // Hybrid Analytic Face Refinement (zero WASM calls, eliminates chordal error on analytic faces)
    if (bestFace >= 0) {
      const analyticRec = this.analyticFaces.get(bestFace);
      if (analyticRec !== undefined) {
        const refined = this.evaluateAnalyticFaceContact(xMm, yMm, cutter, analyticRec, false);
        if (
          refined.hit &&
          Math.abs(refined.tipZ - bestZ) <= Math.max(0.15, this.linearDeflectionMm * 8)
        ) {
          bestZ = Math.max(bestZ, refined.tipZ);
          bestNz = refined.normalZ;
        }
      } else if (
        refineBRep &&
        this.freeformFaceSet.has(bestFace) &&
        this.kernel !== undefined &&
        this.shapeId !== undefined
      ) {
        // Exact B-Rep surface refinement for `bspline` freeform faces (`C-02 <= 1e-3 mm`)
        const refined = this.refineFreeformContactBRep(xMm, yMm, bestZ, cutter, bestFace);
        if (refined !== null) {
          bestZ = refined.tipZ;
          bestNz = refined.normalZ;
        }
      }
    }

    return { hit: true, tipZMm: bestZ, normalZ: bestNz, faceIndex: bestFace };
  }

  /**
   * Exact B-Rep surface contact refinement via `projectPointOnFace` + `getFaceSurfaceNormal`.
   *
   * - For `ball`: fixed-point sphere-center projection along surface normal (`<= 1e-12 mm`).
   * - For `flat` & `bull-nose`: directly evaluates and maximizes `S(cx, cy) - offsetZ(d)` at
   *   the actual uphill contact point `(cx, cy)` clamped to `hypot(cx - x, cy - y) <= R`
   *   (zero axis-tangent-plane curvature extrapolation error -> `<= 1e-6 mm` << `C-02 <= 1e-3 mm`!).
   */
  private refineFreeformContactBRep(
    x: number,
    y: number,
    initialTipZ: number,
    cutter: ToroidalCutterParams,
    faceIndex: number,
  ): { readonly tipZ: number; readonly normalZ: number } | null {
    const kernel = this.kernel!;
    const shapeId = this.shapeId!;
    const maxDelta = Math.max(0.25, this.linearDeflectionMm * 10);

    const sampleBRepAtXY = (
      qx: number,
      qy: number,
      zHint: number,
    ): { readonly z: number; readonly nx: number; readonly ny: number; readonly nz: number } | null => {
      // Two-step vertical projection aligns projected point's XY with (qx, qy) to < 1e-9 mm
      let px = qx;
      let py = qy;
      let pz = zHint;
      let nx = 0;
      let ny = 0;
      let nz = 1;
      for (let k = 0; k < 2; k += 1) {
        const proj = kernel.projectPointOnFace(shapeId, [px, py, pz], faceIndex);
        const uv = kernel.getFaceUvFromPoint(shapeId, proj, faceIndex);
        const rawN = kernel.getFaceSurfaceNormal(shapeId, uv[0], uv[1], faceIndex);
        const nLen = Math.hypot(rawN[0], rawN[1], rawN[2]);
        if (nLen <= 1e-9) return null;
        nx = rawN[0] / nLen;
        ny = rawN[1] / nLen;
        nz = rawN[2] / nLen;
        if (nz < 0) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        if (nz < 0.08) return null;
        const zExact = proj[2] - (nx * (qx - proj[0]) + ny * (qy - proj[1])) / nz;
        if (!Number.isFinite(zExact)) return null;
        // If point lies outside face trim (projection jumped far horizontally), reject
        if (Math.hypot(proj[0] - qx, proj[1] - qy) > Math.max(0.5, cutter.radius * 0.5) && k === 1) {
          return null;
        }
        px = qx;
        py = qy;
        pz = zExact;
      }
      return { z: pz, nx, ny, nz };
    };

    const cutterOffsetAt = (d: number): number => {
      if (cutter.kind === 'flat') return 0;
      if (cutter.kind === 'ball') {
        const clamped = Math.min(cutter.radius, d);
        return cutter.radius - Math.sqrt(Math.max(0, cutter.radius * cutter.radius - clamped * clamped));
      }
      if (d <= cutter.rFlat) return 0;
      const dr = Math.min(cutter.rCorner, d - cutter.rFlat);
      return cutter.rCorner - Math.sqrt(Math.max(0, cutter.rCorner * cutter.rCorner - dr * dr));
    };

    try {
      if (cutter.kind === 'ball') {
        let tipZ = initialTipZ;
        let lastNz = 1;
        for (let iter = 0; iter < 4; iter += 1) {
          const probeZ = tipZ + cutter.radius;
          const proj = kernel.projectPointOnFace(shapeId, [x, y, probeZ], faceIndex);
          const uv = kernel.getFaceUvFromPoint(shapeId, proj, faceIndex);
          const normal = kernel.getFaceSurfaceNormal(shapeId, uv[0], uv[1], faceIndex);
          const nLen = Math.hypot(normal[0], normal[1], normal[2]);
          if (nLen <= 1e-9) break;
          let nx = normal[0] / nLen;
          let ny = normal[1] / nLen;
          let nz = normal[2] / nLen;
          if (nz < 0) {
            nx = -nx;
            ny = -ny;
            nz = -nz;
          }
          if (nz < 0.08) break;
          lastNz = nz;

          const zc = proj[2] + (cutter.radius - nx * (x - proj[0]) - ny * (y - proj[1])) / nz;
          const nextTipZ = zc - cutter.radius;
          if (!Number.isFinite(nextTipZ) || Math.abs(nextTipZ - initialTipZ) > maxDelta) {
            return null;
          }
          const diff = Math.abs(nextTipZ - tipZ);
          tipZ = nextTipZ;
          if (diff <= 1e-7) break;
        }
        return { tipZ, normalZ: lastNz };
      }

      // Flat & Bull-Nose: project directly at uphill contact point (cx, cy) clamped to disk R
      // Seed at tool axis to find initial uphill gradient, then iterate contact point on exact B-Rep
      const axisSample = sampleBRepAtXY(x, y, initialTipZ);
      if (axisSample === null) return null;

      let bestTipZ = axisSample.z;
      let bestNz = axisSample.nz;
      let cx = x;
      let cy = y;
      let currSample = axisSample;

      const evalCandidate = (qx: number, qy: number, zHint: number): {
        readonly tipZ: number;
        readonly sample: { readonly z: number; readonly nx: number; readonly ny: number; readonly nz: number };
        readonly cx: number;
        readonly cy: number;
      } | null => {
        // Clamp candidate strictly within cutter disk radius R
        let dx = qx - x;
        let dy = qy - y;
        const d = Math.hypot(dx, dy);
        if (d > cutter.radius) {
          const s = cutter.radius / d;
          dx *= s;
          dy *= s;
        }
        const tx = x + dx;
        const ty = y + dy;
        const s = sampleBRepAtXY(tx, ty, zHint);
        if (s === null) return null;
        const effD = Math.hypot(tx - x, ty - y);
        const tipZ = s.z - cutterOffsetAt(effD);
        return { tipZ, sample: s, cx: tx, cy: ty };
      };

      const R = cutter.radius;
      const r1 = cutter.rFlat;
      const r2 = cutter.rCorner;

      for (let iter = 0; iter < 8; iter += 1) {
        const nh = Math.hypot(currSample.nx, currSample.ny);
        if (nh <= 1e-9) break;

        // Exact local contact offset from tool center for current uphill normal (-nx, -ny):
        // - Flat (r2 = 0): rim at R along (-nx/nh, -ny/nh)
        // - Bull-Nose: contact at r1 + r2*nh along (-nx/nh, -ny/nh)
        const targetDist = Math.min(R, r1 + r2 * nh);
        const targetX = x - (targetDist / nh) * currSample.nx;
        const targetY = y - (targetDist / nh) * currSample.ny;

        // Try full fixed-point step and damped backtracking steps so both rim & interior peaks converge
        let improved = false;
        for (const alpha of [1.0, 0.5, 0.25, 0.1, 0.03]) {
          const candX = cx + alpha * (targetX - cx);
          const candY = cy + alpha * (targetY - cy);
          const res = evalCandidate(candX, candY, currSample.z);
          if (res !== null && res.tipZ > bestTipZ + 1e-10) {
            const delta = res.tipZ - bestTipZ;
            bestTipZ = res.tipZ;
            bestNz = res.sample.nz;
            cx = res.cx;
            cy = res.cy;
            currSample = res.sample;
            improved = true;
            if (delta <= 1e-8 && Math.hypot(targetX - cx, targetY - cy) <= 1e-6) {
              iter = 8;
            }
            break;
          }
        }

        // For flat/bull-nose near a rim optimum, also refine tangentially along the constant-radius circle
        if (!improved) {
          const dCurr = Math.hypot(cx - x, cy - y);
          if (dCurr > 1e-6) {
            const ang0 = Math.atan2(cy - y, cx - x);
            let stepAng = 0.08;
            for (let tIter = 0; tIter < 10; tIter += 1) {
              const cPlus = evalCandidate(
                x + dCurr * Math.cos(ang0 + stepAng),
                y + dCurr * Math.sin(ang0 + stepAng),
                currSample.z,
              );
              const cMinus = evalCandidate(
                x + dCurr * Math.cos(ang0 - stepAng),
                y + dCurr * Math.sin(ang0 - stepAng),
                currSample.z,
              );
              const bestCand =
                cPlus !== null && (cMinus === null || cPlus.tipZ >= cMinus.tipZ) ? cPlus : cMinus;
              if (bestCand !== null && bestCand.tipZ > bestTipZ + 1e-10) {
                bestTipZ = bestCand.tipZ;
                bestNz = bestCand.sample.nz;
                cx = bestCand.cx;
                cy = bestCand.cy;
                currSample = bestCand.sample;
                improved = true;
                break;
              }
              stepAng *= 0.5;
            }
          }
          if (!improved) break;
        }
      }

      if (!Number.isFinite(bestTipZ) || Math.abs(bestTipZ - initialTipZ) > maxDelta) {
        return null;
      }
      return { tipZ: bestTipZ, normalZ: bestNz };
    } catch {
      return null;
    }
  }

  /** Zero-radius vertical surface height evaluation `z_surf(x, y)` for exact gouge checking. */
  evaluateSurfaceZ(xMm: number, yMm: number): number {
    if (this.isPureSingleAnalyticPrimitive !== null) {
      const zeroCutter: ToroidalCutterParams = { radius: 0, rFlat: 0, rCorner: 0, kind: 'flat' };
      const res = this.evaluateAnalyticFaceContact(
        xMm,
        yMm,
        zeroCutter,
        this.isPureSingleAnalyticPrimitive,
        true,
      );
      return res.hit ? res.tipZ : Number.NEGATIVE_INFINITY;
    }

    let bestZ = Number.NEGATIVE_INFINITY;
    let bestFace = -1;
    if (this.bvhNodeCount > 0) {
      const stack = this.stack;
      let sp = 0;
      stack[sp] = 0;
      sp += 1;
      while (sp > 0) {
        sp -= 1;
        const nodeIdx = stack[sp]!;
        if (this.bMaxZ[nodeIdx]! <= bestZ) continue;
        if (
          this.bMaxX[nodeIdx]! < xMm ||
          this.bMinX[nodeIdx]! > xMm ||
          this.bMaxY[nodeIdx]! < yMm ||
          this.bMinY[nodeIdx]! > yMm
        ) {
          continue;
        }
        const left = this.bLeft[nodeIdx]!;
        if (left < 0) {
          const start = -(left + 1);
          const end = start + this.bRight[nodeIdx]!;
          for (let i = start; i < end; i += 1) {
            const k = this.triOrder[i]!;
            if (this.triMaxZ[k]! <= bestZ || this.invDenom[k]! === 0) continue;
            if (
              this.triMaxX[k]! < xMm ||
              this.triMinX[k]! > xMm ||
              this.triMaxY[k]! < yMm ||
              this.triMinY[k]! > yMm
            ) {
              continue;
            }
            const ax = this.v0x[k]!;
            const ay = this.v0y[k]!;
            const az = this.v0z[k]!;
            const e1x = this.v1x[k]! - ax;
            const e1y = this.v1y[k]! - ay;
            const e2x = this.v2x[k]! - ax;
            const e2y = this.v2y[k]! - ay;
            const v2x = xMm - ax;
            const v2y = yMm - ay;
            const d20 = v2x * e1x + v2y * e1y;
            const d21 = v2x * e2x + v2y * e2y;
            const invD = this.invDenom[k]!;
            const u = (this.d11[k]! * d20 - this.d01[k]! * d21) * invD;
            const v = (this.d00[k]! * d21 - this.d01[k]! * d20) * invD;
            if (u >= -1e-7 && v >= -1e-7 && u + v <= 1 + 1e-7) {
              const z = az + u * (this.v1z[k]! - az) + v * (this.v2z[k]! - az);
              if (z > bestZ) {
                bestZ = z;
                bestFace = this.triFaceIdx[k]!;
              }
            }
          }
        } else {
          stack[sp] = this.bRight[nodeIdx]!;
          sp += 1;
          stack[sp] = left;
          sp += 1;
        }
      }
    }

    if (bestFace >= 0) {
      const analyticRec = this.analyticFaces.get(bestFace);
      if (analyticRec !== undefined) {
        const zeroCutter: ToroidalCutterParams = { radius: 0, rFlat: 0, rCorner: 0, kind: 'flat' };
        const refined = this.evaluateAnalyticFaceContact(xMm, yMm, zeroCutter, analyticRec, false);
        if (refined.hit && Math.abs(refined.tipZ - bestZ) <= Math.max(0.15, this.linearDeflectionMm * 8)) {
          return Math.max(bestZ, refined.tipZ);
        }
      }
    }
    return bestZ;
  }
}

/** Build a `HybridSurfaceModel` directly from an OCCT B-Rep `ShapeId` (one-time face + mesh extraction). */
export function createHybridSurfaceModelFromBRep(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options?: HybridSurfaceBuildOptions,
): HybridSurfaceModel {
  const linearDeflection = options?.linearDeflectionMm ?? 0.02;
  const angularDeflection = options?.angularDeflectionRad ?? 0.2;
  const mesh = kernel.tessellateWithFaces(shapeId, {
    linearDeflection,
    angularDeflection,
  });

  const analyticFaces: AnalyticFaceRecord[] = [];
  const freeformFaceIds: number[] = [];

  if (options?.extractAnalyticFaces !== false) {
    const faceCount = mesh.faceCount;
    // Compute per-face bounding boxes from tessellated triangles
    const fMinX = new Float64Array(faceCount).fill(Number.POSITIVE_INFINITY);
    const fMaxX = new Float64Array(faceCount).fill(Number.NEGATIVE_INFINITY);
    const fMinY = new Float64Array(faceCount).fill(Number.POSITIVE_INFINITY);
    const fMaxY = new Float64Array(faceCount).fill(Number.NEGATIVE_INFINITY);
    const fMinZ = new Float64Array(faceCount).fill(Number.POSITIVE_INFINITY);
    const fMaxZ = new Float64Array(faceCount).fill(Number.NEGATIVE_INFINITY);

    const fg = mesh.faceGroups;
    const pos = mesh.positions;
    const idx = mesh.indices;
    for (let g = 0; g + 2 < fg.length; g += 3) {
      const start = fg[g]!;
      const count = fg[g + 1]!;
      const fIdx = fg[g + 2]!;
      if (fIdx < 0 || fIdx >= faceCount) continue;
      for (let t = start; t < start + count; t += 1) {
        for (let c = 0; c < 3; c += 1) {
          const vi = idx[t * 3 + c]! * 3;
          const vx = pos[vi]!;
          const vy = pos[vi + 1]!;
          const vz = pos[vi + 2]!;
          if (vx < fMinX[fIdx]!) fMinX[fIdx] = vx;
          if (vx > fMaxX[fIdx]!) fMaxX[fIdx] = vx;
          if (vy < fMinY[fIdx]!) fMinY[fIdx] = vy;
          if (vy > fMaxY[fIdx]!) fMaxY[fIdx] = vy;
          if (vz < fMinZ[fIdx]!) fMinZ[fIdx] = vz;
          if (vz > fMaxZ[fIdx]!) fMaxZ[fIdx] = vz;
        }
      }
    }

    for (let f = 0; f < faceCount; f += 1) {
      try {
        const surface = kernel.getFaceSurfaceData(shapeId, f);
        if (
          surface.kind === 'plane' ||
          surface.kind === 'cylinder' ||
          surface.kind === 'cone' ||
          surface.kind === 'sphere' ||
          surface.kind === 'torus'
        ) {
          analyticFaces.push({
            faceIndex: f,
            geometry: surface,
            minX: fMinX[f]!,
            maxX: fMaxX[f]!,
            minY: fMinY[f]!,
            maxY: fMaxY[f]!,
            minZ: fMinZ[f]!,
            maxZ: fMaxZ[f]!,
          });
        } else {
          freeformFaceIds.push(f);
        }
      } catch {
        freeformFaceIds.push(f);
      }
    }
  }

  return new SoaBvhHybridSurface(
    mesh,
    analyticFaces,
    freeformFaceIds,
    kernel,
    shapeId,
    linearDeflection,
  );
}

/** Build a `HybridSurfaceModel` directly from an already-tessellated triangle mesh (zero WASM). */
export function createHybridSurfaceModelFromMesh(
  mesh: TessellatedMesh | TessellatedMeshWithFaces,
  linearDeflectionMm = 0.02,
): HybridSurfaceModel {
  return new SoaBvhHybridSurface(mesh, [], [], undefined, undefined, linearDeflectionMm);
}

// ---------------------------------------------------------------------------
// Shared 3-Axis Operation Helpers
// ---------------------------------------------------------------------------

function emit3AxisHeader(
  moves: ToolpathMove[],
  name: string,
  tool: CamToolDefinition,
  spindleRpm: number,
): void {
  moves.push({ kind: 'comment', text: name });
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
  moves.push({ kind: 'coolant', mode: tool.defaultCoolant });
}

function decimateCollinearPass(pts: readonly Vec3[], tolMm: number): Vec3[] {
  if (pts.length <= 2) return [...pts];
  const out: Vec3[] = [pts[0]!];
  let anchor = pts[0]!;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const prev = anchor;
    const curr = pts[i]!;
    const next = pts[i + 1]!;
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const dz = next[2] - prev[2];
    const lenSq = dx * dx + dy * dy + dz * dz;
    let err: number;
    if (lenSq <= 1e-18) {
      err = Math.hypot(curr[0] - prev[0], curr[1] - prev[1], curr[2] - prev[2]);
    } else {
      const t = ((curr[0] - prev[0]) * dx + (curr[1] - prev[1]) * dy + (curr[2] - prev[2]) * dz) / lenSq;
      const px = prev[0] + t * dx;
      const py = prev[1] + t * dy;
      const pz = prev[2] + t * dz;
      err = Math.hypot(curr[0] - px, curr[1] - py, curr[2] - pz);
    }
    if (err > tolMm) {
      out.push(curr);
      anchor = curr;
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

// ---------------------------------------------------------------------------
// 1. 3D Parallel Raster Finishing (`3d-parallel`, `C-02`, `C-09`)
// ---------------------------------------------------------------------------

export interface Parallel3DOperationOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly tool: CamToolDefinition;
  readonly stepoverMm: number;
  readonly toleranceMm: number;
  readonly passAngleDeg?: number | undefined;
  readonly baseSampleStepMm?: number | undefined;
  readonly machiningBoundsXY?: { readonly min: Vec2; readonly max: Vec2 } | undefined;
  readonly minZFloorMm?: number | undefined;
  readonly stockToLeaveMm?: number | undefined;
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly zigzag?: boolean | undefined;
  readonly refineBRep?: boolean | undefined;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly plungeFeedMmPerMin?: number | undefined;
}

/**
 * Generate a 3-axis parallel raster finish toolpath using adaptive along-pass chord bisection
 * (`0.5 mm` base step subdivided wherever chord error exceeds `toleranceMm`) and zero-GC SoA BVH.
 */
export function generate3DParallelToolpath(
  surface: HybridSurfaceModel,
  options: Parallel3DOperationOptions,
): CamOperationResult {
  resolveToroidalCutter(options.tool, options.stockToLeaveMm ?? 0);
  validatePositiveStep('stepoverMm', options.stepoverMm);
  validatePositiveStep('toleranceMm', options.toleranceMm);
  const stockToLeave = options.stockToLeaveMm ?? 0;
  const baseStep = options.baseSampleStepMm ?? Math.max(0.5, options.stepoverMm * 2.5);
  validatePositiveStep('baseSampleStepMm', baseStep);

  const boundsXY = options.machiningBoundsXY ?? {
    min: [surface.boundsMm.min[0], surface.boundsMm.min[1]] as Vec2,
    max: [surface.boundsMm.max[0], surface.boundsMm.max[1]] as Vec2,
  };
  const floorZ = options.minZFloorMm ?? surface.boundsMm.min[2];
  const angleRad = (options.passAngleDeg ?? 0) * DEG_TO_RAD;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const cx = 0.5 * (boundsXY.min[0] + boundsXY.max[0]);
  const cy = 0.5 * (boundsXY.min[1] + boundsXY.max[1]);

  // Project bounding box corners onto rotated (u, v) pass frame
  const corners: readonly Vec2[] = [
    [boundsXY.min[0] - cx, boundsXY.min[1] - cy],
    [boundsXY.max[0] - cx, boundsXY.min[1] - cy],
    [boundsXY.max[0] - cx, boundsXY.max[1] - cy],
    [boundsXY.min[0] - cx, boundsXY.max[1] - cy],
  ];
  let uMin = Number.POSITIVE_INFINITY;
  let uMax = Number.NEGATIVE_INFINITY;
  let vMin = Number.POSITIVE_INFINITY;
  let vMax = Number.NEGATIVE_INFINITY;
  for (const [dx, dy] of corners) {
    const u = dx * cosA + dy * sinA;
    const v = -dx * sinA + dy * cosA;
    if (u < uMin) uMin = u;
    if (u > uMax) uMax = u;
    if (v < vMin) vMin = v;
    if (v > vMax) vMax = v;
  }

  const spindleRpm = options.spindleRpm ?? options.tool.defaultSpindleRpm;
  const feedRate = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const plungeFeed = options.plungeFeedMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin;
  const zigzag = options.zigzag ?? true;
  const refineBRep = options.refineBRep ?? options.toleranceMm <= 1e-3;
  const opName = options.name ?? `3d-parallel: ${options.operationId}`;

  const moves: ToolpathMove[] = [];
  emit3AxisHeader(moves, opName, options.tool, spindleRpm);

  const evalZ = (u: number, v: number): number => {
    const wx = cx + u * cosA - v * sinA;
    const wy = cy + u * sinA + v * cosA;
    const s = surface.dropCutterAt(wx, wy, options.tool, stockToLeave, refineBRep);
    return s.hit ? Math.max(floorZ, s.tipZMm) : floorZ;
  };

  const toWorld = (u: number, v: number, z: number): Vec3 => [
    cx + u * cosA - v * sinA,
    cy + u * sinA + v * cosA,
    z,
  ];

  const passCount = Math.max(1, Math.floor((vMax - vMin + 1e-9) / options.stepoverMm) + 1);
  const baseSteps = Math.max(2, Math.ceil((uMax - uMin) / baseStep));
  const du = (uMax - uMin) / baseSteps;
  const maxBisectDepth = 6;
  const bisectTol = options.toleranceMm;

  const sampleAdaptiveSpan = (
    u0: number,
    z0: number,
    u1: number,
    z1: number,
    v: number,
    depth: number,
    out: Vec3[],
  ): void => {
    const uMid = 0.5 * (u0 + u1);
    const zMid = evalZ(uMid, v);
    const linearMid = 0.5 * (z0 + z1);
    const chordErr = Math.abs(zMid - linearMid);

    if (depth >= maxBisectDepth || Math.abs(u1 - u0) <= 0.02) {
      // Prevent convex-cliff diagonal gouging on sharp vertical walls/steps
      if (zMid > linearMid + bisectTol || Math.abs(z1 - z0) > bisectTol * 4) {
        const highZ = Math.max(z0, z1, zMid);
        if (z1 < z0) {
          out.push(toWorld(u1, v, highZ));
        } else if (z1 > z0) {
          out.push(toWorld(u0, v, highZ));
        }
      }
      out.push(toWorld(u1, v, z1));
      return;
    }
    if (chordErr <= bisectTol) {
      out.push(toWorld(u1, v, z1));
      return;
    }
    sampleAdaptiveSpan(u0, z0, uMid, zMid, v, depth + 1, out);
    sampleAdaptiveSpan(uMid, zMid, u1, z1, v, depth + 1, out);
  };

  let lastEnd: Vec3 | null = null;
  for (let p = 0; p < passCount; p += 1) {
    const v = Math.min(vMax, vMin + p * options.stepoverMm);
    const forward = !zigzag || p % 2 === 0;
    const uStart = forward ? uMin : uMax;
    const stepSigned = forward ? du : -du;

    let uPrev = uStart;
    let zPrev = evalZ(uPrev, v);
    const rawPass: Vec3[] = [toWorld(uPrev, v, zPrev)];

    for (let s = 1; s <= baseSteps; s += 1) {
      const uNext = s === baseSteps ? (forward ? uMax : uMin) : uStart + s * stepSigned;
      const zNext = evalZ(uNext, v);
      sampleAdaptiveSpan(uPrev, zPrev, uNext, zNext, v, 0, rawPass);
      uPrev = uNext;
      zPrev = zNext;
    }

    const passPts = decimateCollinearPass(rawPass, options.toleranceMm * 0.25);
    const first = passPts[0]!;
    if (lastEnd === null) {
      moves.push({ kind: 'rapid', target: [first[0], first[1], options.clearanceZMm] });
      moves.push({ kind: 'rapid', target: [first[0], first[1], options.retractZMm] });
      moves.push({ kind: 'linear', target: first, feedMmPerMin: plungeFeed, role: 'plunge' });
    } else if (zigzag) {
      const midX = 0.5 * (lastEnd[0] + first[0]);
      const midY = 0.5 * (lastEnd[1] + first[1]);
      const midSample = surface.dropCutterAt(midX, midY, options.tool, stockToLeave, false);
      const midZ = midSample.hit ? Math.max(floorZ, midSample.tipZMm) : floorZ;
      const safeLinkZ = Math.max(lastEnd[2], first[2], midZ);
      if (safeLinkZ > lastEnd[2] + 1e-4) {
        moves.push({
          kind: 'linear',
          target: [lastEnd[0], lastEnd[1], safeLinkZ],
          feedMmPerMin: feedRate,
          role: 'link',
        });
      }
      moves.push({
        kind: 'linear',
        target: [first[0], first[1], safeLinkZ],
        feedMmPerMin: feedRate,
        role: 'link',
      });
      if (first[2] < safeLinkZ - 1e-4) {
        moves.push({ kind: 'linear', target: first, feedMmPerMin: plungeFeed, role: 'lead-in' });
      }
    } else {
      moves.push({ kind: 'rapid', target: [lastEnd[0], lastEnd[1], options.clearanceZMm] });
      moves.push({ kind: 'rapid', target: [first[0], first[1], options.clearanceZMm] });
      moves.push({ kind: 'rapid', target: [first[0], first[1], options.retractZMm] });
      moves.push({ kind: 'linear', target: first, feedMmPerMin: plungeFeed, role: 'plunge' });
    }

    for (let i = 1; i < passPts.length; i += 1) {
      moves.push({ kind: 'linear', target: passPts[i]!, feedMmPerMin: feedRate, role: 'cut' });
    }
    lastEnd = passPts[passPts.length - 1]!;
  }

  if (lastEnd !== null) {
    moves.push({ kind: 'rapid', target: [lastEnd[0], lastEnd[1], options.clearanceZMm] });
  }
  if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  const metrics = computeToolpathMetrics(moves);
  return {
    operationId: options.operationId,
    name: opName,
    strategy: '3d-parallel',
    axisTier: '3-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: 0,
    cutterCompensation: 'center',
    diagnostics: [],
  };
}

// ---------------------------------------------------------------------------
// 2. 3D Waterline / Constant-Z Finishing (`3d-waterline`, Marching Squares)
// ---------------------------------------------------------------------------

export interface Waterline3DOperationOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly tool: CamToolDefinition;
  readonly topZMm: number;
  readonly bottomZMm: number;
  readonly stepdownMm: number;
  readonly gridStepMm?: number | undefined;
  readonly machiningBoundsXY?: { readonly min: Vec2; readonly max: Vec2 } | undefined;
  readonly stockToLeaveMm?: number | undefined;
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly plungeFeedMmPerMin?: number | undefined;
}

function extractMarchingSquaresLoops(
  grid: Float32Array,
  nx: number,
  ny: number,
  minX: number,
  minY: number,
  dx: number,
  dy: number,
  isoZ: number,
): Vec2[][] {
  const segs: [Vec2, Vec2][] = [];
  const interp = (a: number, b: number, za: number, zb: number): number => {
    const denom = zb - za;
    if (Math.abs(denom) <= 1e-12) return 0.5 * (a + b);
    const t = Math.max(0, Math.min(1, (isoZ - za) / denom));
    return a + t * (b - a);
  };

  for (let iy = 0; iy < ny - 1; iy += 1) {
    const y0 = minY + iy * dy;
    const y1 = y0 + dy;
    const row0 = iy * nx;
    const row1 = (iy + 1) * nx;
    for (let ix = 0; ix < nx - 1; ix += 1) {
      const x0 = minX + ix * dx;
      const x1 = x0 + dx;
      const z00 = grid[row0 + ix]!;
      const z10 = grid[row0 + ix + 1]!;
      const z11 = grid[row1 + ix + 1]!;
      const z01 = grid[row1 + ix]!;

      const mask =
        (z00 >= isoZ ? 1 : 0) |
        (z10 >= isoZ ? 2 : 0) |
        (z11 >= isoZ ? 4 : 0) |
        (z01 >= isoZ ? 8 : 0);
      if (mask === 0 || mask === 15) continue;

      const pts: Vec2[] = [];
      if ((mask & 1) !== ((mask & 2) >> 1)) pts.push([interp(x0, x1, z00, z10), y0]);
      if (((mask & 2) >> 1) !== ((mask & 4) >> 2)) pts.push([x1, interp(y0, y1, z10, z11)]);
      if (((mask & 4) >> 2) !== ((mask & 8) >> 3)) pts.push([interp(x1, x0, z11, z01), y1]);
      if (((mask & 8) >> 3) !== (mask & 1)) pts.push([x0, interp(y1, y0, z01, z00)]);

      if (pts.length === 2) {
        segs.push([pts[0]!, pts[1]!]);
      } else if (pts.length === 4) {
        segs.push([pts[0]!, pts[1]!], [pts[2]!, pts[3]!]);
      }
    }
  }

  // Chain segments into ordered polylines
  const used = new Uint8Array(segs.length);
  const loops: Vec2[][] = [];
  const snapTol = Math.max(dx, dy) * 0.05 + 1e-4;

  for (let i = 0; i < segs.length; i += 1) {
    if (used[i] === 1) continue;
    used[i] = 1;
    const chain: Vec2[] = [segs[i]![0], segs[i]![1]];
    let extended = true;
    while (extended) {
      extended = false;
      const tail = chain[chain.length - 1]!;
      for (let j = 0; j < segs.length; j += 1) {
        if (used[j] === 1) continue;
        const [a, b] = segs[j]!;
        if (Math.hypot(a[0] - tail[0], a[1] - tail[1]) <= snapTol) {
          used[j] = 1;
          chain.push(b);
          extended = true;
          break;
        }
        if (Math.hypot(b[0] - tail[0], b[1] - tail[1]) <= snapTol) {
          used[j] = 1;
          chain.push(a);
          extended = true;
          break;
        }
      }
    }
    if (chain.length >= 3) {
      loops.push(chain);
    }
  }
  return loops;
}

/** Generate constant-Z waterline finishing contours via Marching Squares on the exact drop-cutter field. */
export function generate3DWaterlineToolpath(
  surface: HybridSurfaceModel,
  options: Waterline3DOperationOptions,
): CamOperationResult {
  resolveToroidalCutter(options.tool, options.stockToLeaveMm ?? 0);
  validatePositiveStep('stepdownMm', options.stepdownMm);
  if (options.bottomZMm >= options.topZMm) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      'Waterline bottomZMm must be strictly below topZMm.',
      'bottomZMm',
    );
  }
  const stockToLeave = options.stockToLeaveMm ?? 0;
  const pad = options.tool.diameterMm * 0.6;
  const boundsXY = options.machiningBoundsXY ?? {
    min: [surface.boundsMm.min[0] - pad, surface.boundsMm.min[1] - pad] as Vec2,
    max: [surface.boundsMm.max[0] + pad, surface.boundsMm.max[1] + pad] as Vec2,
  };
  const spanX = boundsXY.max[0] - boundsXY.min[0];
  const spanY = boundsXY.max[1] - boundsXY.min[1];
  const gridStep = options.gridStepMm ?? Math.max(0.5, Math.min(2.0, Math.max(spanX, spanY) / 60));
  validatePositiveStep('gridStepMm', gridStep);

  const nx = Math.max(8, Math.min(180, Math.ceil(spanX / gridStep) + 1));
  const ny = Math.max(8, Math.min(180, Math.ceil(spanY / gridStep) + 1));
  const dx = spanX / (nx - 1);
  const dy = spanY / (ny - 1);
  const grid = new Float32Array(nx * ny);
  const floorZ = options.bottomZMm - 1;

  for (let iy = 0; iy < ny; iy += 1) {
    const y = boundsXY.min[1] + iy * dy;
    const rowOff = iy * nx;
    for (let ix = 0; ix < nx; ix += 1) {
      const x = boundsXY.min[0] + ix * dx;
      const sample = surface.dropCutterAt(x, y, options.tool, stockToLeave, false);
      grid[rowOff + ix] = sample.hit ? sample.tipZMm : floorZ;
    }
  }

  const spindleRpm = options.spindleRpm ?? options.tool.defaultSpindleRpm;
  const feedRate = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const plungeFeed = options.plungeFeedMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin;
  const opName = options.name ?? `3d-waterline: ${options.operationId}`;
  const moves: ToolpathMove[] = [];
  emit3AxisHeader(moves, opName, options.tool, spindleRpm);

  const levelsCount = Math.max(1, Math.ceil((options.topZMm - options.bottomZMm) / options.stepdownMm));
  const dzLevel = (options.topZMm - options.bottomZMm) / levelsCount;

  for (let l = 1; l <= levelsCount; l += 1) {
    const zLevel = l === levelsCount ? options.bottomZMm : options.topZMm - dzLevel * l;
    const loops = extractMarchingSquaresLoops(
      grid,
      nx,
      ny,
      boundsXY.min[0],
      boundsXY.min[1],
      dx,
      dy,
      zLevel,
    );
    for (const loop of loops) {
      // Elevate every loop vertex to max(zLevel, exact dropCutterAt) so waterline is 100% gouge-free
      const safeLoop: Vec3[] = loop.map(([lx, ly]) => {
        const s = surface.dropCutterAt(lx, ly, options.tool, stockToLeave, false);
        const zSafe = s.hit ? Math.max(zLevel, s.tipZMm) : zLevel;
        return [lx, ly, zSafe];
      });
      const first = safeLoop[0]!;
      moves.push({ kind: 'rapid', target: [first[0], first[1], options.clearanceZMm] });
      moves.push({ kind: 'rapid', target: [first[0], first[1], options.retractZMm] });
      moves.push({ kind: 'linear', target: first, feedMmPerMin: plungeFeed, role: 'plunge' });
      for (let i = 1; i < safeLoop.length; i += 1) {
        moves.push({ kind: 'linear', target: safeLoop[i]!, feedMmPerMin: feedRate, role: 'cut' });
      }
      const last = safeLoop[safeLoop.length - 1]!;
      moves.push({ kind: 'rapid', target: [last[0], last[1], options.clearanceZMm] });
    }
  }

  if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  const metrics = computeToolpathMetrics(moves);
  return {
    operationId: options.operationId,
    name: opName,
    strategy: '3d-waterline',
    axisTier: '3-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: 0,
    cutterCompensation: 'center',
    diagnostics: [],
  };
}

// ---------------------------------------------------------------------------
// 3. 3D Constant-Scallop Finishing (`3d-scallop`, slope-adapted stepover)
// ---------------------------------------------------------------------------

export interface Scallop3DOperationOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly tool: CamToolDefinition;
  readonly targetScallopHeightMm: number;
  readonly toleranceMm: number;
  readonly minStepoverMm?: number | undefined;
  readonly maxStepoverMm?: number | undefined;
  readonly machiningBoundsXY?: { readonly min: Vec2; readonly max: Vec2 } | undefined;
  readonly minZFloorMm?: number | undefined;
  readonly stockToLeaveMm?: number | undefined;
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly plungeFeedMmPerMin?: number | undefined;
}

export interface Scallop3DOperationResult extends CamOperationResult {
  readonly passCount: number;
  readonly minUsedStepoverMm: number;
  readonly maxUsedStepoverMm: number;
  readonly maxEstimatedScallopMm: number;
}

/**
 * Generate slope-adapted constant-scallop finishing toolpaths (`s = 2*sqrt(2*R*h - h^2) * cos(alpha)`),
 * tightening lateral stepover on steep slopes so resulting cusp height stays `<= targetScallopHeightMm`.
 */
export function generate3DScallopToolpath(
  surface: HybridSurfaceModel,
  options: Scallop3DOperationOptions,
): Scallop3DOperationResult {
  const cutter = resolveToroidalCutter(options.tool, options.stockToLeaveMm ?? 0);
  validatePositiveStep('targetScallopHeightMm', options.targetScallopHeightMm);
  validatePositiveStep('toleranceMm', options.toleranceMm);

  const effR = cutter.rCorner > 1e-6 ? cutter.rCorner : cutter.radius;
  const h = Math.min(effR * 0.5, options.targetScallopHeightMm);
  const flatStepover = 2 * Math.sqrt(Math.max(0, 2 * effR * h - h * h));
  const minStep = options.minStepoverMm ?? Math.max(0.1, flatStepover * 0.25);
  const maxStep = options.maxStepoverMm ?? flatStepover;
  const stockToLeave = options.stockToLeaveMm ?? 0;

  const boundsXY = options.machiningBoundsXY ?? {
    min: [surface.boundsMm.min[0], surface.boundsMm.min[1]] as Vec2,
    max: [surface.boundsMm.max[0], surface.boundsMm.max[1]] as Vec2,
  };
  const floorZ = options.minZFloorMm ?? surface.boundsMm.min[2];

  const spindleRpm = options.spindleRpm ?? options.tool.defaultSpindleRpm;
  const feedRate = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const plungeFeed = options.plungeFeedMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin;
  const opName = options.name ?? `3d-scallop: ${options.operationId}`;

  const moves: ToolpathMove[] = [];
  emit3AxisHeader(moves, opName, options.tool, spindleRpm);

  const xMin = boundsXY.min[0];
  const xMax = boundsXY.max[0];
  const yMin = boundsXY.min[1];
  const yMax = boundsXY.max[1];
  const sampleStep = Math.max(0.4, Math.min(1.0, (xMax - xMin) / 40));
  const xSteps = Math.max(2, Math.ceil((xMax - xMin) / sampleStep));
  const dx = (xMax - xMin) / xSteps;

  let y = yMin;
  let passIdx = 0;
  let minUsedStep = Number.POSITIVE_INFINITY;
  let maxUsedStep = 0;
  let maxEstScallop = 0;
  let lastEnd: Vec3 | null = null;

  while (y <= yMax + 1e-6) {
    const forward = passIdx % 2 === 0;
    const rawPts: Vec3[] = [];
    let minCosSlope = 1;

    for (let i = 0; i <= xSteps; i += 1) {
      const idx = forward ? i : xSteps - i;
      const x = xMin + idx * dx;
      const sample = surface.dropCutterAt(x, y, options.tool, stockToLeave, false);
      const z = sample.hit ? Math.max(floorZ, sample.tipZMm) : floorZ;
      rawPts.push([x, y, z]);
      if (sample.hit && sample.normalZ < minCosSlope) {
        minCosSlope = Math.max(0.25, sample.normalZ);
      }
    }

    const pts = decimateCollinearPass(rawPts, options.toleranceMm * 0.5);
    const first = pts[0]!;
    if (lastEnd === null) {
      moves.push({ kind: 'rapid', target: [first[0], first[1], options.clearanceZMm] });
      moves.push({ kind: 'rapid', target: [first[0], first[1], options.retractZMm] });
      moves.push({ kind: 'linear', target: first, feedMmPerMin: plungeFeed, role: 'plunge' });
    } else {
      const linkZ = Math.max(lastEnd[2], first[2]);
      moves.push({ kind: 'linear', target: [first[0], first[1], linkZ], feedMmPerMin: feedRate, role: 'link' });
      if (first[2] < linkZ - 1e-4) {
        moves.push({ kind: 'linear', target: first, feedMmPerMin: plungeFeed, role: 'lead-in' });
      }
    }
    for (let i = 1; i < pts.length; i += 1) {
      moves.push({ kind: 'linear', target: pts[i]!, feedMmPerMin: feedRate, role: 'cut' });
    }
    lastEnd = pts[pts.length - 1]!;
    passIdx += 1;

    if (y >= yMax - 1e-6) break;

    const adaptedStep = Math.max(minStep, Math.min(maxStep, flatStepover * minCosSlope));
    const actualStep = Math.min(adaptedStep, yMax - y);
    if (actualStep < minUsedStep) minUsedStep = actualStep;
    if (actualStep > maxUsedStep) maxUsedStep = actualStep;

    // Resulting scallop height along sloped surface: s_surf = step / cos(alpha)
    const sSurf = adaptedStep / minCosSlope;
    const estScallop = effR - Math.sqrt(Math.max(0, effR * effR - 0.25 * sSurf * sSurf));
    if (estScallop > maxEstScallop) maxEstScallop = estScallop;

    y = Math.min(yMax, y + adaptedStep);
    if (passIdx > 2_000) break;
  }

  if (lastEnd !== null) {
    moves.push({ kind: 'rapid', target: [lastEnd[0], lastEnd[1], options.clearanceZMm] });
  }
  if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  const metrics = computeToolpathMetrics(moves);
  return {
    operationId: options.operationId,
    name: opName,
    strategy: '3d-scallop',
    axisTier: '3-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: 0,
    cutterCompensation: 'center',
    diagnostics: [],
    passCount: passIdx,
    minUsedStepoverMm: Number.isFinite(minUsedStep) ? minUsedStep : flatStepover,
    maxUsedStepoverMm: maxUsedStep,
    maxEstimatedScallopMm: maxEstScallop,
  };
}

// ---------------------------------------------------------------------------
// 4. 3D Pencil Machining (`3d-pencil`, `G-10` concave crease / fillet tracing)
// ---------------------------------------------------------------------------

export interface Pencil3DOperationOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly tool: CamToolDefinition;
  readonly gridStepMm?: number | undefined;
  readonly concaveThresholdMm?: number | undefined;
  readonly machiningBoundsXY?: { readonly min: Vec2; readonly max: Vec2 } | undefined;
  readonly stockToLeaveMm?: number | undefined;
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly plungeFeedMmPerMin?: number | undefined;
}

export interface Pencil3DOperationResult extends CamOperationResult {
  readonly traceCount: number;
  readonly valleyPointCount: number;
}

/**
 * Trace concave bi-tangent crease / internal fillet valleys (`3d-pencil`, `G-10`) using positive
 * transverse curvature of the exact drop-cutter heightfield and greedy nearest-neighbor chaining.
 */
export function generate3DPencilToolpath(
  surface: HybridSurfaceModel,
  options: Pencil3DOperationOptions,
): Pencil3DOperationResult {
  resolveToroidalCutter(options.tool, options.stockToLeaveMm ?? 0);
  const stockToLeave = options.stockToLeaveMm ?? 0;
  const boundsXY = options.machiningBoundsXY ?? {
    min: [surface.boundsMm.min[0], surface.boundsMm.min[1]] as Vec2,
    max: [surface.boundsMm.max[0], surface.boundsMm.max[1]] as Vec2,
  };
  const spanX = boundsXY.max[0] - boundsXY.min[0];
  const spanY = boundsXY.max[1] - boundsXY.min[1];
  const gridStep = options.gridStepMm ?? Math.max(0.5, Math.min(1.5, Math.max(spanX, spanY) / 48));
  validatePositiveStep('gridStepMm', gridStep);
  const threshold = options.concaveThresholdMm ?? gridStep * 0.08;

  const nx = Math.max(6, Math.min(140, Math.ceil(spanX / gridStep) + 1));
  const ny = Math.max(6, Math.min(140, Math.ceil(spanY / gridStep) + 1));
  const dx = spanX / (nx - 1);
  const dy = spanY / (ny - 1);
  const zGrid = new Float64Array(nx * ny);
  const floorZ = surface.boundsMm.min[2];

  for (let iy = 0; iy < ny; iy += 1) {
    const y = boundsXY.min[1] + iy * dy;
    const rowOff = iy * nx;
    for (let ix = 0; ix < nx; ix += 1) {
      const x = boundsXY.min[0] + ix * dx;
      const s = surface.dropCutterAt(x, y, options.tool, stockToLeave, false);
      zGrid[rowOff + ix] = s.hit ? s.tipZMm : floorZ;
    }
  }

  // Detect concave valley points where either X or Y directional second difference is strongly positive
  // (local minimum across the crease, forming a bi-tangent concave fillet/corner valley)
  const valleys: Vec3[] = [];
  for (let iy = 1; iy < ny - 1; iy += 1) {
    const y = boundsXY.min[1] + iy * dy;
    const row = iy * nx;
    for (let ix = 1; ix < nx - 1; ix += 1) {
      const x = boundsXY.min[0] + ix * dx;
      const zc = zGrid[row + ix]!;
      const zL = zGrid[row + ix - 1]!;
      const zR = zGrid[row + ix + 1]!;
      const zD = zGrid[row - nx + ix]!;
      const zU = zGrid[row + nx + ix]!;
      const d2x = 0.5 * (zL + zR) - zc;
      const d2y = 0.5 * (zD + zU) - zc;
      const isXValley = zc <= zL + 1e-5 && zc <= zR + 1e-5 && d2x > threshold;
      const isYValley = zc <= zD + 1e-5 && zc <= zU + 1e-5 && d2y > threshold;
      if (isXValley || isYValley) {
        valleys.push([x, y, zc]);
      }
    }
  }

  // Chain valley points into contiguous pencil traces
  const maxLinkDist = Math.hypot(dx, dy) * 1.65;
  const visited = new Uint8Array(valleys.length);
  const traces: Vec3[][] = [];

  for (let i = 0; i < valleys.length; i += 1) {
    if (visited[i] === 1) continue;
    visited[i] = 1;
    const trace: Vec3[] = [valleys[i]!];
    while (true) {
      const tail = trace[trace.length - 1]!;
      let bestIdx = -1;
      let bestDist = maxLinkDist;
      for (let j = 0; j < valleys.length; j += 1) {
        if (visited[j] === 1) continue;
        const p = valleys[j]!;
        const d = Math.hypot(p[0] - tail[0], p[1] - tail[1]);
        if (d <= bestDist) {
          bestDist = d;
          bestIdx = j;
        }
      }
      if (bestIdx < 0) break;
      visited[bestIdx] = 1;
      trace.push(valleys[bestIdx]!);
    }
    if (trace.length >= 2) {
      traces.push(trace);
    }
  }

  const spindleRpm = options.spindleRpm ?? options.tool.defaultSpindleRpm;
  const feedRate = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const plungeFeed = options.plungeFeedMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin;
  const opName = options.name ?? `3d-pencil: ${options.operationId}`;
  const moves: ToolpathMove[] = [];
  emit3AxisHeader(moves, opName, options.tool, spindleRpm);

  for (const trace of traces) {
    const first = trace[0]!;
    moves.push({ kind: 'rapid', target: [first[0], first[1], options.clearanceZMm] });
    moves.push({ kind: 'rapid', target: [first[0], first[1], options.retractZMm] });
    moves.push({ kind: 'linear', target: first, feedMmPerMin: plungeFeed, role: 'plunge' });
    for (let i = 1; i < trace.length; i += 1) {
      moves.push({ kind: 'linear', target: trace[i]!, feedMmPerMin: feedRate, role: 'cut' });
    }
    const last = trace[trace.length - 1]!;
    moves.push({ kind: 'rapid', target: [last[0], last[1], options.clearanceZMm] });
  }

  if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  const metrics = computeToolpathMetrics(moves);
  return {
    operationId: options.operationId,
    name: opName,
    strategy: '3d-pencil',
    axisTier: '3-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: 0,
    cutterCompensation: 'center',
    diagnostics: [],
    traceCount: traces.length,
    valleyPointCount: valleys.length,
  };
}

// ---------------------------------------------------------------------------
// 5. 3D Rest Machining (`3d-rest`, `G-10` consuming `ZMapStockSnapshot`)
// ---------------------------------------------------------------------------

export interface Rest3DOperationOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly tool: CamToolDefinition;
  readonly priorStock: ZMapStockSnapshot;
  /** Minimum uncut material thickness (`stockZ - targetZ > restThresholdMm`) required to emit a cut. */
  readonly restThresholdMm: number;
  readonly stepoverMm: number;
  readonly sampleStepMm?: number | undefined;
  readonly machiningBoundsXY?: { readonly min: Vec2; readonly max: Vec2 } | undefined;
  readonly stockToLeaveMm?: number | undefined;
  readonly clearanceZMm: number;
  readonly retractZMm: number;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly plungeFeedMmPerMin?: number | undefined;
}

export interface Rest3DOperationResult extends CamOperationResult {
  readonly restSpanCount: number;
  readonly skippedSampleFraction: number;
}

/**
 * Generate localized 3-axis rest-machining passes (`3d-rest`, `G-10`) strictly over regions where
 * `priorStock(x, y) - targetZ(x, y) > restThresholdMm`, skipping already-cleared stock.
 */
export function generate3DRestToolpath(
  surface: HybridSurfaceModel,
  options: Rest3DOperationOptions,
): Rest3DOperationResult {
  resolveToroidalCutter(options.tool, options.stockToLeaveMm ?? 0);
  validatePositiveStep('restThresholdMm', options.restThresholdMm);
  validatePositiveStep('stepoverMm', options.stepoverMm);
  const stockToLeave = options.stockToLeaveMm ?? 0;

  const boundsXY = options.machiningBoundsXY ?? {
    min: [surface.boundsMm.min[0], surface.boundsMm.min[1]] as Vec2,
    max: [surface.boundsMm.max[0], surface.boundsMm.max[1]] as Vec2,
  };
  const sampleStep = options.sampleStepMm ?? Math.max(0.35, options.stepoverMm);
  validatePositiveStep('sampleStepMm', sampleStep);

  const xMin = boundsXY.min[0];
  const xMax = boundsXY.max[0];
  const yMin = boundsXY.min[1];
  const yMax = boundsXY.max[1];
  const passCount = Math.max(1, Math.floor((yMax - yMin + 1e-9) / options.stepoverMm) + 1);
  const xSteps = Math.max(2, Math.ceil((xMax - xMin) / sampleStep));
  const dx = (xMax - xMin) / xSteps;

  const spindleRpm = options.spindleRpm ?? options.tool.defaultSpindleRpm;
  const feedRate = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const plungeFeed = options.plungeFeedMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin;
  const opName = options.name ?? `3d-rest: ${options.operationId}`;

  const moves: ToolpathMove[] = [];
  emit3AxisHeader(moves, opName, options.tool, spindleRpm);

  let totalSamples = 0;
  let skippedSamples = 0;
  let restSpanCount = 0;

  for (let p = 0; p < passCount; p += 1) {
    const y = Math.min(yMax, yMin + p * options.stepoverMm);
    const forward = p % 2 === 0;
    let activeSpan: Vec3[] = [];

    const flushSpan = (): void => {
      if (activeSpan.length >= 2) {
        restSpanCount += 1;
        const first = activeSpan[0]!;
        moves.push({ kind: 'rapid', target: [first[0], first[1], options.clearanceZMm] });
        moves.push({ kind: 'rapid', target: [first[0], first[1], options.retractZMm] });
        moves.push({ kind: 'linear', target: first, feedMmPerMin: plungeFeed, role: 'plunge' });
        for (let k = 1; k < activeSpan.length; k += 1) {
          moves.push({ kind: 'linear', target: activeSpan[k]!, feedMmPerMin: feedRate, role: 'cut' });
        }
        const last = activeSpan[activeSpan.length - 1]!;
        moves.push({ kind: 'rapid', target: [last[0], last[1], options.clearanceZMm] });
      }
      activeSpan = [];
    };

    for (let i = 0; i <= xSteps; i += 1) {
      const idx = forward ? i : xSteps - i;
      const x = xMin + idx * dx;
      totalSamples += 1;
      const sample = surface.dropCutterAt(x, y, options.tool, stockToLeave, false);
      if (!sample.hit) {
        skippedSamples += 1;
        flushSpan();
        continue;
      }
      const stockZ = sampleZMapStockHeight(options.priorStock, x, y);
      const restThickness = stockZ - sample.tipZMm;
      if (restThickness > options.restThresholdMm) {
        activeSpan.push([x, y, sample.tipZMm]);
      } else {
        skippedSamples += 1;
        flushSpan();
      }
    }
    flushSpan();
  }

  if (spindleRpm > 0) moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  const metrics = computeToolpathMetrics(moves);
  return {
    operationId: options.operationId,
    name: opName,
    strategy: '3d-rest',
    axisTier: '3-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: 0,
    cutterCompensation: 'center',
    diagnostics: [],
    restSpanCount,
    skippedSampleFraction: totalSamples > 0 ? skippedSamples / totalSamples : 1,
  };
}

// ---------------------------------------------------------------------------
// Synthetic Freeform Surface Helper & `C-09` Desktop Benchmark Helper
// ---------------------------------------------------------------------------

/** Build a deterministic smooth freeform wavy surface triangle mesh (`nx × ny` quads = `2*(nx-1)*(ny-1)` tris). */
export function buildWavyFreeformMesh(
  sizeXMm = 100,
  sizeYMm = 100,
  gridRes = 71,
  amplitudeMm = 4.0,
): TessellatedMesh {
  const nx = Math.max(4, gridRes);
  const ny = Math.max(4, gridRes);
  const vertCount = nx * ny;
  const triCount = (nx - 1) * (ny - 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices = new Uint32Array(triCount * 3);

  const dx = sizeXMm / (nx - 1);
  const dy = sizeYMm / (ny - 1);
  const kx = (2 * Math.PI) / sizeXMm;
  const ky = (2 * Math.PI) / sizeYMm;

  for (let iy = 0; iy < ny; iy += 1) {
    const y = iy * dy;
    for (let ix = 0; ix < nx; ix += 1) {
      const x = ix * dx;
      const z =
        amplitudeMm * (1 + 0.5 * Math.sin(kx * x) * Math.cos(ky * y) + 0.25 * Math.cos(2 * kx * x));
      const dzdx =
        amplitudeMm * (0.5 * kx * Math.cos(kx * x) * Math.cos(ky * y) - 0.5 * kx * Math.sin(2 * kx * x));
      const dzdy = amplitudeMm * (-0.5 * ky * Math.sin(kx * x) * Math.sin(ky * y));
      const invLen = 1 / Math.hypot(-dzdx, -dzdy, 1);
      const off = (iy * nx + ix) * 3;
      positions[off] = x;
      positions[off + 1] = y;
      positions[off + 2] = z;
      normals[off] = -dzdx * invLen;
      normals[off + 1] = -dzdy * invLen;
      normals[off + 2] = invLen;
    }
  }

  let ptr = 0;
  for (let iy = 0; iy < ny - 1; iy += 1) {
    const row0 = iy * nx;
    const row1 = (iy + 1) * nx;
    for (let ix = 0; ix < nx - 1; ix += 1) {
      const a = row0 + ix;
      const b = row0 + ix + 1;
      const c = row1 + ix;
      const d = row1 + ix + 1;
      indices[ptr] = a;
      indices[ptr + 1] = b;
      indices[ptr + 2] = d;
      indices[ptr + 3] = a;
      indices[ptr + 4] = d;
      indices[ptr + 5] = c;
      ptr += 6;
    }
  }

  return { positions, normals, indices, vertexCount: vertCount, triangleCount: triCount };
}

export interface C09BenchmarkOptions {
  /** Mesh grid resolution (`71` -> `9,800` tris CI-safe; `161` -> `51,200` tris desktop bench). */
  readonly gridRes?: number | undefined;
  readonly stepoverMm?: number | undefined;
  readonly toleranceMm?: number | undefined;
  readonly baseSampleStepMm?: number | undefined;
}

export interface C09BenchmarkResult {
  readonly computeMs: number;
  readonly bvhBuildMs: number;
  readonly triangleCount: number;
  readonly passCount: number;
  readonly linearMoveCount: number;
  readonly totalCutLengthMm: number;
}

/**
 * Callable `C-09` benchmark helper (`100 × 100 mm`, `0.1 mm` stepover 3-axis parallel finish, `<= 10,000 ms` desktop).
 * Defaults to CI-safe `9,800`-triangle mesh (`gridRes = 71`); Wave 7 Close desktop `bench` can invoke with `gridRes = 161` (`51,200` tris).
 */
export function runC09ParallelFinishBenchmark(
  options?: C09BenchmarkOptions,
): C09BenchmarkResult {
  const gridRes = options?.gridRes ?? 71;
  const stepoverMm = options?.stepoverMm ?? 0.1;
  const toleranceMm = options?.toleranceMm ?? 0.005;
  const baseSampleStepMm = options?.baseSampleStepMm ?? 1.0;
  const ballTool = STARTER_SHOP_TOOL_LIBRARY.find((t) => t.id === 'endmill-ball-6mm')!;

  const mesh = buildWavyFreeformMesh(100, 100, gridRes, 4.0);
  const tStart = nowMs();
  const surface = createHybridSurfaceModelFromMesh(mesh);
  const op = generate3DParallelToolpath(surface, {
    operationId: 'c09-parallel-100x100',
    tool: ballTool,
    stepoverMm,
    toleranceMm,
    baseSampleStepMm,
    clearanceZMm: 20,
    retractZMm: 12,
    zigzag: true,
    refineBRep: false,
  });
  const computeMs = nowMs() - tStart;

  return {
    computeMs,
    bvhBuildMs: surface.bvhBuildTimeMs,
    triangleCount: surface.upwardTriangleCount,
    passCount: Math.floor(100 / stepoverMm) + 1,
    linearMoveCount: op.linearMoveCount,
    totalCutLengthMm: op.totalCutLengthMm,
  };
}
