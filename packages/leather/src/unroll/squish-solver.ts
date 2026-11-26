/**
 * Tier 3 — Doubly-Curved `Squish` Flattening Engine (`U-04`, `U-05`, ADR 006 §2, R2 §4.4).
 *
 * Pipeline:
 * 1. Disk-topology validation & conditioning (explicit `seamEdges` or optional `autoCutSeams`
 *    Dijkstra dart/seam slicing with vertex-fan duplication and `seamVertexPairs` tracking).
 * 2. Stage 1 — LSCM Conformal Seed (Levy et al. 2002) solved via pure-TS RCM sparse `LDL^T`,
 *    orientation-verified and area-normalized.
 * 3. Stage 2 — Local-Global Asymmetric ARAP implementing all 5 ADR 006 presets
 *    (`rigid`, `leather-vegtan`, `leather-chrome`, `stretch-only`, `compress-only`) + `custom`,
 *    pre-factoring the invariant cotangent Laplacian once for `O(nnz(L))` per-iteration solves.
 * 4. Full per-triangle SVD principal stretch, areal strain, boundary edge report, and
 *    zero-foldover (`invertedTriangleCount === 0`) verification.
 */

import type { Vec2, Vec3 } from '@sjcad/kernel';
import { classifyTriangleMesh } from './developability.js';
import {
  factorSparseSpd,
  solveSparseSpd,
  SparseUpperCscBuilder,
} from './sparse-ldl.js';
import {
  computeBoundingBox2D,
  computeEdgeErrorSummary,
  computeMeshStrainSummary,
  cross3,
  dist3,
  dot3,
  norm3,
  polylineLength2D,
  polylineLength3D,
  projectGrainDirectionTo2D,
  sub3,
  svd2x2Signed,
} from './unroll-math.js';
import {
  resolveSquishWeights,
  UnrollError,
  type SquishElasticityPreset,
  type SquishElasticityWeights,
  type SurfaceCorrespondenceMap,
  type TriangulatedSurfaceMesh,
  type UnrolledBoundaryEdge2D,
  type UnrollOptions,
  type UnrollResult,
} from './unroll-schema.js';

/** Anti-collapse singular value lower bound (R2 §4.4). */
const SIGMA_FLOOR = 0.25;

/** Minimum half-edge cotangent weight for guaranteed SPD cotangent Laplacian. */
const MIN_COTANGENT_WEIGHT = 1e-4;

interface LocalTriangleFrame {
  /** Local 2D coordinates of `(v0, v1, v2)`: `p0 = (0, 0)`, `p1 = (l1, 0)`, `p2 = (p2x, p2y)`. */
  readonly l1: number;
  readonly p2x: number;
  readonly p2y: number;
  readonly area3D: number;
  /** Cotangent half-edge weights for edges `(v0,v1)`, `(v1,v2)`, `(v2,v0)`. */
  readonly w01: number;
  readonly w12: number;
  readonly w20: number;
  readonly isBoundaryTri: boolean;
}

interface SlicedMeshData {
  readonly vertices3D: Float64Array;
  readonly triangles: Uint32Array;
  readonly seamVertexPairs: readonly (readonly [number, number])[];
  /** Maps every vertex index to its original pre-cut vertex index. */
  readonly originVertex: Int32Array;
}

function undirectedEdgeKey(a: number, b: number, stride: number): number {
  const lo = a < b ? a : b;
  const hi = a < b ? b : a;
  return lo * stride + hi;
}

function validateConnectedManifold(
  vertCount: number,
  triangles: Uint32Array,
): {
  readonly edgeToTris: Map<number, number[]>;
  readonly boundaryVertices: Uint8Array;
  readonly boundaryEdgeCount: number;
  readonly eulerCharacteristic: number;
} {
  const triCount = triangles.length / 3;
  const edgeToTris = new Map<number, number[]>();
  const vertAdj: number[][] = Array.from({ length: vertCount }, () => []);

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    const pairs: readonly [number, number][] = [
      [i0, i1],
      [i1, i2],
      [i2, i0],
    ];
    for (const [a, b] of pairs) {
      const key = undirectedEdgeKey(a, b, vertCount);
      let list = edgeToTris.get(key);
      if (list === undefined) {
        list = [];
        edgeToTris.set(key, list);
        vertAdj[a]!.push(b);
        vertAdj[b]!.push(a);
      }
      list.push(t);
      if (list.length > 2) {
        throw new UnrollError(
          'NON_MANIFOLD_TOPOLOGY',
          `Edge (${String(a)}, ${String(b)}) is shared by more than 2 triangles.`,
        );
      }
    }
  }

  // Verify single connected component across referenced vertices
  const referenced = new Uint8Array(vertCount);
  let firstRef = -1;
  let refCount = 0;
  for (let i = 0; i < triangles.length; i++) {
    const v = triangles[i]!;
    if (referenced[v] === 0) {
      referenced[v] = 1;
      refCount += 1;
      if (firstRef === -1) firstRef = v;
    }
  }

  const visited = new Uint8Array(vertCount);
  const queue: number[] = [firstRef];
  visited[firstRef] = 1;
  let head = 0;
  while (head < queue.length) {
    const u = queue[head++]!;
    for (const w of vertAdj[u]!) {
      if (visited[w] === 0) {
        visited[w] = 1;
        queue.push(w);
      }
    }
  }
  if (queue.length !== refCount) {
    throw new UnrollError(
      'NON_MANIFOLD_TOPOLOGY',
      `Mesh is disconnected (${String(queue.length)} of ${String(refCount)} vertices reachable).`,
    );
  }

  const boundaryVertices = new Uint8Array(vertCount);
  let boundaryEdgeCount = 0;
  for (const [key, tris] of edgeToTris.entries()) {
    if (tris.length === 1) {
      boundaryEdgeCount += 1;
      const lo = Math.floor(key / vertCount);
      const hi = key - lo * vertCount;
      boundaryVertices[lo] = 1;
      boundaryVertices[hi] = 1;
    }
  }

  const eulerCharacteristic = refCount - edgeToTris.size + triCount;
  return { edgeToTris, boundaryVertices, boundaryEdgeCount, eulerCharacteristic };
}

/**
 * Slice a manifold mesh along a set of undirected cut edges by partitioning the
 * triangle fan around each cut vertex across non-cut edges, duplicating vertices
 * for each disconnected fan sector and recording `seamVertexPairs`.
 */
function sliceMeshAlongCutEdges(
  vertices3D: Float64Array,
  triangles: Uint32Array,
  cutEdges: readonly (readonly [number, number])[],
): SlicedMeshData {
  const origVertCount = vertices3D.length / 3;
  const triCount = triangles.length / 3;

  const cutEdgeSet = new Set<number>();
  const cutVertices = new Set<number>();
  for (const [a, b] of cutEdges) {
    if (a >= origVertCount || b >= origVertCount || a === b) {
      throw new UnrollError(
        'INVALID_SURFACE',
        `Invalid seam edge (${String(a)}, ${String(b)}) for mesh with ${String(origVertCount)} vertices.`,
      );
    }
    cutEdgeSet.add(undirectedEdgeKey(a, b, origVertCount));
    cutVertices.add(a);
    cutVertices.add(b);
  }

  if (cutEdgeSet.size === 0) {
    const originVertex = new Int32Array(origVertCount);
    for (let v = 0; v < origVertCount; v++) originVertex[v] = v;
    return {
      vertices3D: new Float64Array(vertices3D),
      triangles: new Uint32Array(triangles),
      seamVertexPairs: [],
      originVertex,
    };
  }

  // Build vertex -> incident triangles and undirected edge -> incident triangles
  const vertTris: number[][] = Array.from({ length: origVertCount }, () => []);
  const edgeToTris = new Map<number, number[]>();
  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    vertTris[i0]!.push(t);
    vertTris[i1]!.push(t);
    vertTris[i2]!.push(t);
    for (const [a, b] of [
      [i0, i1],
      [i1, i2],
      [i2, i0],
    ] as const) {
      const k = undirectedEdgeKey(a, b, origVertCount);
      let list = edgeToTris.get(k);
      if (list === undefined) {
        list = [];
        edgeToTris.set(k, list);
      }
      list.push(t);
    }
  }

  const newTris = new Uint32Array(triangles);
  const extraCoords: number[] = [];
  const originList: number[] = [];
  for (let v = 0; v < origVertCount; v++) {
    originList.push(v);
  }
  const seamVertexPairs: [number, number][] = [];

  for (const v of cutVertices) {
    const incTris = vertTris[v]!;
    if (incTris.length <= 1) continue;

    // Partition incident triangles into connected fan sectors across non-cut edges incident to v
    const visitedTri = new Set<number>();
    const sectors: number[][] = [];

    for (const startTri of incTris) {
      if (visitedTri.has(startTri)) continue;
      const sector: number[] = [];
      const stack: number[] = [startTri];
      visitedTri.add(startTri);

      while (stack.length > 0) {
        const t = stack.pop()!;
        sector.push(t);
        const a = triangles[3 * t]!;
        const b = triangles[3 * t + 1]!;
        const c = triangles[3 * t + 2]!;
        // The two edges of t touching v
        const others = a === v ? [b, c] : b === v ? [a, c] : [a, b];
        for (const other of others) {
          const eKey = undirectedEdgeKey(v, other, origVertCount);
          if (cutEdgeSet.has(eKey)) {
            continue; // blocked by seam cut
          }
          const adjTris = edgeToTris.get(eKey);
          if (adjTris === undefined) continue;
          for (const nbTri of adjTris) {
            if (!visitedTri.has(nbTri)) {
              visitedTri.add(nbTri);
              stack.push(nbTri);
            }
          }
        }
      }
      sectors.push(sector);
    }

    if (sectors.length <= 1) continue;

    // Keep sector 0 on original vertex `v`; allocate duplicates for sectors 1..k-1
    for (let s = 1; s < sectors.length; s++) {
      const newIdx = origVertCount + extraCoords.length / 3;
      extraCoords.push(
        vertices3D[3 * v]!,
        vertices3D[3 * v + 1]!,
        vertices3D[3 * v + 2]!,
      );
      originList.push(v);
      seamVertexPairs.push([v, newIdx]);

      for (const t of sectors[s]!) {
        for (let corner = 0; corner < 3; corner++) {
          if (newTris[3 * t + corner] === v) {
            newTris[3 * t + corner] = newIdx;
          }
        }
      }
    }
  }

  const outVerts = new Float64Array(vertices3D.length + extraCoords.length);
  outVerts.set(vertices3D, 0);
  for (let i = 0; i < extraCoords.length; i++) {
    outVerts[vertices3D.length + i] = extraCoords[i]!;
  }

  return {
    vertices3D: outVerts,
    triangles: newTris,
    seamVertexPairs,
    originVertex: Int32Array.from(originList),
  };
}

/** Dijkstra shortest edge path from `source` to either `target` or the nearest boundary vertex. */
function findDijkstraPath(
  vertices3D: Float64Array,
  triangles: Uint32Array,
  source: number,
  isTarget: (v: number) => boolean,
): [number, number][] {
  const vertCount = vertices3D.length / 3;
  const triCount = triangles.length / 3;

  const adj: { to: number; weight: number }[][] = Array.from({ length: vertCount }, () => []);
  const seenEdge = new Set<number>();

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    for (const [a, b] of [
      [i0, i1],
      [i1, i2],
      [i2, i0],
    ] as const) {
      const k = undirectedEdgeKey(a, b, vertCount);
      if (seenEdge.has(k)) continue;
      seenEdge.add(k);
      const w = Math.hypot(
        vertices3D[3 * a]! - vertices3D[3 * b]!,
        vertices3D[3 * a + 1]! - vertices3D[3 * b + 1]!,
        vertices3D[3 * a + 2]! - vertices3D[3 * b + 2]!,
      );
      adj[a]!.push({ to: b, weight: w });
      adj[b]!.push({ to: a, weight: w });
    }
  }

  const dist = new Float64Array(vertCount);
  dist.fill(Number.POSITIVE_INFINITY);
  const parent = new Int32Array(vertCount);
  parent.fill(-1);
  const settled = new Uint8Array(vertCount);

  dist[source] = 0;
  let targetHit = -1;

  for (let step = 0; step < vertCount; step++) {
    let u = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (let v = 0; v < vertCount; v++) {
      if (settled[v] === 0 && dist[v]! < bestD) {
        bestD = dist[v]!;
        u = v;
      }
    }
    if (u === -1) break;
    settled[u] = 1;
    if (u !== source && isTarget(u)) {
      targetHit = u;
      break;
    }
    for (const nb of adj[u]!) {
      if (settled[nb.to] === 1) continue;
      const nd = bestD + nb.weight;
      if (nd < dist[nb.to]!) {
        dist[nb.to] = nd;
        parent[nb.to] = u;
      }
    }
  }

  if (targetHit === -1) {
    return [];
  }

  const pathEdges: [number, number][] = [];
  let cur = targetHit;
  while (cur !== source && parent[cur] !== -1) {
    const prev = parent[cur]!;
    pathEdges.push([prev, cur]);
    cur = prev;
  }
  return pathEdges;
}

/** Find the interior vertex with maximum absolute angle-defect Gaussian curvature. */
function findPeakCurvatureInteriorVertex(
  vertices3D: Float64Array,
  triangles: Uint32Array,
  boundaryVertices: Uint8Array,
): number {
  const vertCount = vertices3D.length / 3;
  const triCount = triangles.length / 3;
  const angleSum = new Float64Array(vertCount);

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    const p0: Vec3 = [vertices3D[3 * i0]!, vertices3D[3 * i0 + 1]!, vertices3D[3 * i0 + 2]!];
    const p1: Vec3 = [vertices3D[3 * i1]!, vertices3D[3 * i1 + 1]!, vertices3D[3 * i1 + 2]!];
    const p2: Vec3 = [vertices3D[3 * i2]!, vertices3D[3 * i2 + 1]!, vertices3D[3 * i2 + 2]!];

    const e01 = sub3(p1, p0);
    const e02 = sub3(p2, p0);
    const e12 = sub3(p2, p1);
    const l01 = norm3(e01);
    const l02 = norm3(e02);
    const l12 = norm3(e12);
    if (l01 <= 1e-12 || l02 <= 1e-12 || l12 <= 1e-12) continue;

    angleSum[i0] = angleSum[i0]! + Math.acos(Math.max(-1, Math.min(1, dot3(e01, e02) / (l01 * l02))));
    angleSum[i1] =
      angleSum[i1]! + Math.acos(Math.max(-1, Math.min(1, dot3(sub3(p0, p1), e12) / (l01 * l12))));
    angleSum[i2] =
      angleSum[i2]! +
      Math.acos(Math.max(-1, Math.min(1, dot3(sub3(p1, p2), sub3(p0, p2)) / (l12 * l02))));
  }

  let bestV = -1;
  let bestDefect = -1;
  for (let v = 0; v < vertCount; v++) {
    if (boundaryVertices[v] === 1) continue;
    const defect = Math.abs(2 * Math.PI - angleSum[v]!);
    if (defect > bestDefect) {
      bestDefect = defect;
      bestV = v;
    }
  }
  return bestV;
}

/** Precompute local 2D rest frames and clamped cotangent weights for every triangle. */
function buildLocalTriangleFrames(
  vertices3D: Float64Array,
  triangles: Uint32Array,
  edgeToTris: Map<number, number[]>,
  vertCount: number,
): LocalTriangleFrame[] {
  const triCount = triangles.length / 3;
  const frames: LocalTriangleFrame[] = new Array<LocalTriangleFrame>(triCount);

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;

    const p0: Vec3 = [vertices3D[3 * i0]!, vertices3D[3 * i0 + 1]!, vertices3D[3 * i0 + 2]!];
    const p1: Vec3 = [vertices3D[3 * i1]!, vertices3D[3 * i1 + 1]!, vertices3D[3 * i1 + 2]!];
    const p2: Vec3 = [vertices3D[3 * i2]!, vertices3D[3 * i2 + 1]!, vertices3D[3 * i2 + 2]!];

    const e1 = sub3(p1, p0);
    const e2 = sub3(p2, p0);
    const l1 = norm3(e1);
    const twoA = norm3(cross3(e1, e2));
    if (l1 <= 1e-12 || twoA <= 1e-12) {
      throw new UnrollError(
        'DEGENERATE_MESH',
        `Triangle ${String(t)} is degenerate (zero edge length or area).`,
      );
    }

    const p2x = dot3(e1, e2) / l1;
    const p2y = twoA / l1;

    // Half-edge cotangent weights:
    // edge (0,1) opp vertex 2: cot(angle_2) = (p0-p2).(p1-p2) / twoA
    const cot2 = ((-p2x) * (l1 - p2x) + (-p2y) * (-p2y)) / twoA;
    // edge (1,2) opp vertex 0: cot(angle_0) = (p1-p0).(p2-p0) / twoA
    const cot0 = (l1 * p2x) / twoA;
    // edge (2,0) opp vertex 1: cot(angle_1) = (p2-p1).(p0-p1) / twoA
    const cot1 = ((p2x - l1) * (-l1)) / twoA;

    const w01 = Math.max(MIN_COTANGENT_WEIGHT, 0.5 * cot2);
    const w12 = Math.max(MIN_COTANGENT_WEIGHT, 0.5 * cot0);
    const w20 = Math.max(MIN_COTANGENT_WEIGHT, 0.5 * cot1);

    const isBoundaryTri =
      (edgeToTris.get(undirectedEdgeKey(i0, i1, vertCount))?.length ?? 0) === 1 ||
      (edgeToTris.get(undirectedEdgeKey(i1, i2, vertCount))?.length ?? 0) === 1 ||
      (edgeToTris.get(undirectedEdgeKey(i2, i0, vertCount))?.length ?? 0) === 1;

    frames[t] = {
      l1,
      p2x,
      p2y,
      area3D: 0.5 * twoA,
      w01,
      w12,
      w20,
      isBoundaryTri,
    };
  }

  return frames;
}

/**
 * Stage 1 — LSCM Conformal Initializer (Levy et al. 2002).
 * Pins the two maximally distant boundary vertices, solves via sparse `LDL^T`,
 * guarantees positive orientation, and area-normalizes to warm-start ARAP near unit stretch.
 */
function solveLscmConformalSeed(
  vertices3D: Float64Array,
  triangles: Uint32Array,
  frames: readonly LocalTriangleFrame[],
  boundaryVertices: Uint8Array,
): Float64Array {
  const vertCount = vertices3D.length / 3;
  const triCount = triangles.length / 3;

  // Collect boundary vertices and select maximally distant pair (p0, p1)
  const bVerts: number[] = [];
  for (let v = 0; v < vertCount; v++) {
    if (boundaryVertices[v] === 1) {
      bVerts.push(v);
    }
  }
  if (bVerts.length < 2) {
    throw new UnrollError(
      'NON_MANIFOLD_TOPOLOGY',
      'LSCM requires a disk-topology mesh with at least 2 boundary vertices.',
    );
  }

  let pin0 = bVerts[0]!;
  let pin1 = bVerts[1]!;
  let maxDistSq = -1;
  for (let a = 0; a < bVerts.length; a++) {
    const va = bVerts[a]!;
    const ax = vertices3D[3 * va]!;
    const ay = vertices3D[3 * va + 1]!;
    const az = vertices3D[3 * va + 2]!;
    for (let b = a + 1; b < bVerts.length; b++) {
      const vb = bVerts[b]!;
      const dx = ax - vertices3D[3 * vb]!;
      const dy = ay - vertices3D[3 * vb + 1]!;
      const dz = az - vertices3D[3 * vb + 2]!;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > maxDistSq) {
        maxDistSq = dSq;
        pin0 = va;
        pin1 = vb;
      }
    }
  }

  const pinDist = Math.sqrt(Math.max(maxDistSq, 1e-12));
  const pinCoords = new Map<number, Vec2>([
    [pin0, [0, 0]],
    [pin1, [pinDist, 0]],
  ]);

  // Map free vertex DOFs -> [0..freeDofCount - 1]
  const freeIndex = new Int32Array(vertCount);
  freeIndex.fill(-1);
  let freeVerts = 0;
  for (let v = 0; v < vertCount; v++) {
    if (v !== pin0 && v !== pin1) {
      freeIndex[v] = freeVerts;
      freeVerts += 1;
    }
  }

  const freeDofCount = freeVerts * 2;
  const builder = new SparseUpperCscBuilder(freeDofCount);
  const rhs = new Float64Array(freeDofCount);

  // Per-triangle Cauchy-Riemann conformal energy:
  // r1 = u_x - v_y = sum_k (gx_k * u_k - gy_k * v_k)
  // r2 = u_y + v_x = sum_k (gy_k * u_k + gx_k * v_k)
  const localDofs = new Int32Array(6);
  const localVal = new Float64Array(6);
  const a1 = new Float64Array(6);
  const a2 = new Float64Array(6);

  for (let t = 0; t < triCount; t++) {
    const fr = frames[t]!;
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;

    const invScale = 1 / (2 * Math.sqrt(fr.area3D));
    // Local 2D vertices: (0, 0), (l1, 0), (p2x, p2y)
    // gx_k = (y_{k+1} - y_{k+2}) * invScale
    // gy_k = (x_{k+2} - x_{k+1}) * invScale
    const gx0 = -fr.p2y * invScale;
    const gy0 = (fr.p2x - fr.l1) * invScale;
    const gx1 = fr.p2y * invScale;
    const gy1 = -fr.p2x * invScale;
    const gx2 = 0;
    const gy2 = fr.l1 * invScale;

    const verts = [i0, i1, i2] as const;
    const gxs = [gx0, gx1, gx2] as const;
    const gys = [gy0, gy1, gy2] as const;

    for (let k = 0; k < 3; k++) {
      const v = verts[k]!;
      const fIdx = freeIndex[v]!;
      if (fIdx >= 0) {
        localDofs[2 * k] = 2 * fIdx;
        localDofs[2 * k + 1] = 2 * fIdx + 1;
        localVal[2 * k] = 0;
        localVal[2 * k + 1] = 0;
      } else {
        const pinned = pinCoords.get(v)!;
        localDofs[2 * k] = -1;
        localDofs[2 * k + 1] = -1;
        localVal[2 * k] = pinned[0];
        localVal[2 * k + 1] = pinned[1];
      }
      a1[2 * k] = gxs[k]!;
      a1[2 * k + 1] = -gys[k]!;
      a2[2 * k] = gys[k]!;
      a2[2 * k + 1] = gxs[k]!;
    }

    // Accumulate outer products a1*a1^T + a2*a2^T into upper triangle & RHS
    for (let r = 0; r < 6; r++) {
      const dofR = localDofs[r]!;
      if (dofR < 0) continue;
      for (let c = 0; c < 6; c++) {
        const coeff = a1[r]! * a1[c]! + a2[r]! * a2[c]!;
        if (coeff === 0) continue;
        const dofC = localDofs[c]!;
        if (dofC < 0) {
          rhs[dofR] = rhs[dofR]! - coeff * localVal[c]!;
        } else if (dofR <= dofC) {
          builder.addUpper(dofR, dofC, coeff);
        }
      }
    }
  }

  const mat = builder.build();
  const sol = solveSparseSpd(mat, rhs, 1e-24);
  if (sol === null) {
    throw new UnrollError(
      'CONVERGENCE_FAILED',
      'LSCM sparse linear solve failed (singular or non-SPD conformal system).',
    );
  }

  const vertices2D = new Float64Array(vertCount * 2);
  vertices2D[2 * pin0] = 0;
  vertices2D[2 * pin0 + 1] = 0;
  vertices2D[2 * pin1] = pinDist;
  vertices2D[2 * pin1 + 1] = 0;
  for (let v = 0; v < vertCount; v++) {
    const fIdx = freeIndex[v]!;
    if (fIdx >= 0) {
      vertices2D[2 * v] = sol[2 * fIdx]!;
      vertices2D[2 * v + 1] = sol[2 * fIdx + 1]!;
    }
  }

  // Ensure positive signed area (orientation-preserving) and normalize total area
  let area3D = 0;
  let signedArea2D = 0;
  for (let t = 0; t < triCount; t++) {
    area3D += frames[t]!.area3D;
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    const x0 = vertices2D[2 * i0]!;
    const y0 = vertices2D[2 * i0 + 1]!;
    const x1 = vertices2D[2 * i1]!;
    const y1 = vertices2D[2 * i1 + 1]!;
    const x2 = vertices2D[2 * i2]!;
    const y2 = vertices2D[2 * i2 + 1]!;
    signedArea2D += 0.5 * ((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0));
  }

  if (signedArea2D < 0) {
    for (let v = 0; v < vertCount; v++) {
      vertices2D[2 * v + 1] = -vertices2D[2 * v + 1]!;
    }
    signedArea2D = -signedArea2D;
  }

  if (signedArea2D <= 1e-12) {
    throw new UnrollError('CONVERGENCE_FAILED', 'LSCM conformal seed collapsed to zero 2D area.');
  }

  const scale = Math.sqrt(area3D / signedArea2D);
  for (let i = 0; i < vertices2D.length; i++) {
    vertices2D[i] = vertices2D[i]! * scale;
  }

  return vertices2D;
}

/** Compute asymmetric target singular value `sigmaHat` for ADR 006 presets (R2 §4.4). */
function computeTargetSigma(
  sigma: number,
  preset: SquishElasticityPreset,
  wStretch: number,
  wCompress: number,
): number {
  let hat: number;
  switch (preset) {
    case 'rigid':
      hat = 1.0;
      break;
    case 'compress-only':
      hat = Math.min(sigma, 1.0);
      break;
    case 'stretch-only':
      hat = Math.max(sigma, 1.0);
      break;
    case 'leather-vegtan':
    case 'leather-chrome':
    case 'custom': {
      const denom = wStretch + wCompress;
      if (sigma > 1.0) {
        hat = 1.0 + (wCompress / denom) * (sigma - 1.0);
      } else {
        hat = 1.0 + (wStretch / denom) * (sigma - 1.0);
      }
      break;
    }
  }
  return hat < SIGMA_FLOOR ? SIGMA_FLOOR : hat;
}

/**
 * Stage 2 — Local-Global Asymmetric ARAP solver.
 * Pre-factors the invariant cotangent Laplacian `L_cot` once via RCM + sparse `LDL^T`,
 * then alternates exact 2x2 SVD target projection and `O(nnz(L))` triangular back-solves.
 */
function runAsymmetricArap(
  triangles: Uint32Array,
  frames: readonly LocalTriangleFrame[],
  initialVertices2D: Float64Array,
  preset: SquishElasticityPreset,
  weights: SquishElasticityWeights,
): Float64Array {
  const vertCount = initialVertices2D.length / 2;
  const triCount = triangles.length / 3;

  // Pin vertex 0 at (0, 0) to eliminate global translation nullspace without directional bias
  const pinVert = 0;
  const freeCount = vertCount - 1;
  const toFree = (v: number): number => (v < pinVert ? v : v - 1);

  // Relative stiffness scaling for boundary triangles (symmetric across symmetric meshes)
  const intSum = weights.interiorStretchWeight + weights.interiorCompressWeight;
  const bndSum = weights.boundaryStretchWeight + weights.boundaryCompressWeight;
  const bndStiffnessScale = intSum > 0 && bndSum > 0 ? bndSum / intSum : 1.0;

  // Assemble invariant cotangent Laplacian L_cot once (freeCount x freeCount)
  const lapBuilder = new SparseUpperCscBuilder(freeCount);
  const triScale = new Float64Array(triCount);

  for (let t = 0; t < triCount; t++) {
    const fr = frames[t]!;
    const s = fr.isBoundaryTri ? bndStiffnessScale : 1.0;
    triScale[t] = s;
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;

    const addLapEdge = (a: number, b: number, w: number): void => {
      if (a !== pinVert) {
        const fa = toFree(a);
        lapBuilder.addUpper(fa, fa, w);
      }
      if (b !== pinVert) {
        const fb = toFree(b);
        lapBuilder.addUpper(fb, fb, w);
      }
      if (a !== pinVert && b !== pinVert) {
        lapBuilder.addSymmetric(toFree(a), toFree(b), -w);
      }
    };

    addLapEdge(i0, i1, fr.w01 * s);
    addLapEdge(i1, i2, fr.w12 * s);
    addLapEdge(i2, i0, fr.w20 * s);
  }

  const lapMat = lapBuilder.build();
  const factoredLap = factorSparseSpd(lapMat, 1e-24);
  if (factoredLap === null) {
    throw new UnrollError(
      'CONVERGENCE_FAILED',
      'ARAP cotangent Laplacian factorization failed (non-SPD matrix).',
    );
  }

  const cur = new Float64Array(initialVertices2D);
  const rhsX = new Float64Array(freeCount);
  const rhsY = new Float64Array(freeCount);
  const solX = new Float64Array(freeCount);
  const solY = new Float64Array(freeCount);

  // Recenter helper so convergence tracks shape motion independent of pin translation
  const recenterInPlace = (coords: Float64Array): void => {
    let sx = 0;
    let sy = 0;
    for (let v = 0; v < vertCount; v++) {
      sx += coords[2 * v]!;
      sy += coords[2 * v + 1]!;
    }
    const mx = sx / vertCount;
    const my = sy / vertCount;
    for (let v = 0; v < vertCount; v++) {
      coords[2 * v] = coords[2 * v]! - mx;
      coords[2 * v + 1] = coords[2 * v + 1]! - my;
    }
  };

  recenterInPlace(cur);
  const next = new Float64Array(cur.length);

  for (let iter = 0; iter < weights.maxIterations; iter++) {
    rhsX.fill(0);
    rhsY.fill(0);

    // Local step: per-triangle analytic 2x2 SVD -> asymmetric target map L_t -> RHS accumulation
    for (let t = 0; t < triCount; t++) {
      const fr = frames[t]!;
      const s = triScale[t]!;
      const i0 = triangles[3 * t]!;
      const i1 = triangles[3 * t + 1]!;
      const i2 = triangles[3 * t + 2]!;

      const q0x = cur[2 * i0]!;
      const q0y = cur[2 * i0 + 1]!;
      const d1x = cur[2 * i1]! - q0x;
      const d1y = cur[2 * i1 + 1]! - q0y;
      const d2x = cur[2 * i2]! - q0x;
      const d2y = cur[2 * i2 + 1]! - q0y;

      const invL1 = 1 / fr.l1;
      const invP2y = 1 / fr.p2y;
      const j00 = d1x * invL1;
      const j10 = d1y * invL1;
      const j01 = (d2x - d1x * fr.p2x * invL1) * invP2y;
      const j11 = (d2y - d1y * fr.p2x * invL1) * invP2y;

      const svd = svd2x2Signed(j00, j01, j10, j11);
      const ws = fr.isBoundaryTri
        ? weights.boundaryStretchWeight
        : weights.interiorStretchWeight;
      const wc = fr.isBoundaryTri
        ? weights.boundaryCompressWeight
        : weights.interiorCompressWeight;

      const s1Hat = computeTargetSigma(svd.sigma1, preset, ws, wc);
      const s2Hat = computeTargetSigma(svd.sigma2, preset, ws, wc);

      // L_t = U * diag(s1Hat, s2Hat) * V^T
      const l00 = svd.u00 * s1Hat * svd.v00 + svd.u01 * s2Hat * svd.v01;
      const l01 = svd.u00 * s1Hat * svd.v10 + svd.u01 * s2Hat * svd.v11;
      const l10 = svd.u10 * s1Hat * svd.v00 + svd.u11 * s2Hat * svd.v01;
      const l11 = svd.u10 * s1Hat * svd.v10 + svd.u11 * s2Hat * svd.v11;

      const accumRhsEdge = (
        a: number,
        b: number,
        w: number,
        dpX: number,
        dpY: number,
      ): void => {
        const rx = w * (l00 * dpX + l01 * dpY);
        const ry = w * (l10 * dpX + l11 * dpY);
        if (a !== pinVert) {
          const fa = toFree(a);
          rhsX[fa] = rhsX[fa]! + rx;
          rhsY[fa] = rhsY[fa]! + ry;
        }
        if (b !== pinVert) {
          const fb = toFree(b);
          rhsX[fb] = rhsX[fb]! - rx;
          rhsY[fb] = rhsY[fb]! - ry;
        }
      };

      // Rest local positions: p0 = (0,0), p1 = (l1, 0), p2 = (p2x, p2y)
      // Edge (i0, i1): p0 - p1 = (-l1, 0)
      accumRhsEdge(i0, i1, fr.w01 * s, -fr.l1, 0);
      // Edge (i1, i2): p1 - p2 = (l1 - p2x, -p2y)
      accumRhsEdge(i1, i2, fr.w12 * s, fr.l1 - fr.p2x, -fr.p2y);
      // Edge (i2, i0): p2 - p0 = (p2x, p2y)
      accumRhsEdge(i2, i0, fr.w20 * s, fr.p2x, fr.p2y);
    }

    // Global step: reuse pre-factored cotangent Laplacian for X and Y
    const solvedX = factoredLap.solve(rhsX, solX);
    const solvedY = factoredLap.solve(rhsY, solY);
    if (solvedX === null || solvedY === null) {
      throw new UnrollError(
        'CONVERGENCE_FAILED',
        `ARAP back-substitution produced non-finite values at iteration ${String(iter)}.`,
      );
    }

    next[2 * pinVert] = 0;
    next[2 * pinVert + 1] = 0;
    for (let v = 0; v < vertCount; v++) {
      if (v === pinVert) continue;
      const fv = toFree(v);
      next[2 * v] = solX[fv]!;
      next[2 * v + 1] = solY[fv]!;
    }
    recenterInPlace(next);

    let maxDelta = 0;
    for (let v = 0; v < vertCount; v++) {
      const dx = next[2 * v]! - cur[2 * v]!;
      const dy = next[2 * v + 1]! - cur[2 * v + 1]!;
      const d = Math.hypot(dx, dy);
      if (d > maxDelta) maxDelta = d;
    }

    cur.set(next);

    if (iter >= 4 && maxDelta < weights.convergenceDeltaMm) {
      break;
    }
  }

  return cur;
}

/** Extract ordered boundary loops (`outerBoundary` and `innerHoles`) with seam-twin pairing. */
function extractBoundaryEdges(
  vertices3D: Float64Array,
  vertices2D: Float64Array,
  triangles: Uint32Array,
  originVertex: Int32Array,
  seamVertexPairs: readonly (readonly [number, number])[],
): {
  readonly outerBoundary: readonly UnrolledBoundaryEdge2D[];
  readonly innerHoles: readonly (readonly UnrolledBoundaryEdge2D[])[];
} {
  const vertCount = vertices3D.length / 3;
  const triCount = triangles.length / 3;

  // Track which vertices are part of a seam cut
  const isSeamVert = new Uint8Array(vertCount);
  for (const [a, b] of seamVertexPairs) {
    isSeamVert[a] = 1;
    isSeamVert[b] = 1;
  }

  // Count undirected edges and keep directed half-edges (a -> b) for boundary edges
  const edgeCounts = new Map<number, number>();
  const halfEdgeDir = new Map<number, readonly [number, number]>();

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[3 * t]!;
    const i1 = triangles[3 * t + 1]!;
    const i2 = triangles[3 * t + 2]!;
    for (const [a, b] of [
      [i0, i1],
      [i1, i2],
      [i2, i0],
    ] as const) {
      const k = undirectedEdgeKey(a, b, vertCount);
      edgeCounts.set(k, (edgeCounts.get(k) ?? 0) + 1);
      halfEdgeDir.set(k, [a, b]);
    }
  }

  const nextHalfEdge = new Map<number, number[]>();
  const boundaryHalfEdges: (readonly [number, number])[] = [];
  for (const [k, count] of edgeCounts.entries()) {
    if (count === 1) {
      const [a, b] = halfEdgeDir.get(k)!;
      boundaryHalfEdges.push([a, b]);
      let outs = nextHalfEdge.get(a);
      if (outs === undefined) {
        outs = [];
        nextHalfEdge.set(a, outs);
      }
      outs.push(b);
    }
  }

  // Trace closed directed boundary vertex loops
  const usedHalfEdges = new Set<string>();
  const loops: number[][] = [];

  for (const [startA, startB] of boundaryHalfEdges) {
    const startKey = `${String(startA)}->${String(startB)}`;
    if (usedHalfEdges.has(startKey)) continue;

    const loop: number[] = [startA];
    let curA = startA;
    let curB = startB;
    let guard = 0;

    while (guard <= boundaryHalfEdges.length + 1) {
      guard += 1;
      const eKey = `${String(curA)}->${String(curB)}`;
      if (usedHalfEdges.has(eKey)) break;
      usedHalfEdges.add(eKey);
      loop.push(curB);
      if (curB === startA) break;

      const candidates = nextHalfEdge.get(curB);
      if (candidates === undefined || candidates.length === 0) break;
      let picked: number | undefined;
      for (const nextV of candidates) {
        if (!usedHalfEdges.has(`${String(curB)}->${String(nextV)}`)) {
          picked = nextV;
          break;
        }
      }
      if (picked === undefined) break;
      curA = curB;
      curB = picked;
    }

    if (loop.length >= 3) {
      loops.push(loop);
    }
  }

  // Determine which original undirected edge keys appear twice on the boundary (true cut seams)
  const origEdgeBoundaryCount = new Map<number, number>();
  for (const [a, b] of boundaryHalfEdges) {
    const oa = originVertex[a]!;
    const ob = originVertex[b]!;
    const ok = undirectedEdgeKey(oa, ob, vertCount);
    origEdgeBoundaryCount.set(ok, (origEdgeBoundaryCount.get(ok) ?? 0) + 1);
  }

  const isCutSegment = (a: number, b: number): boolean => {
    const oa = originVertex[a]!;
    const ob = originVertex[b]!;
    const ok = undirectedEdgeKey(oa, ob, vertCount);
    return (origEdgeBoundaryCount.get(ok) ?? 0) >= 2 && (isSeamVert[a] === 1 || isSeamVert[b] === 1);
  };

  // Convert each loop into UnrolledBoundaryEdge2D runs (separating seam cuts from natural boundary)
  interface LoopRecord {
    readonly absArea: number;
    readonly edges: UnrolledBoundaryEdge2D[];
  }

  const loopRecords: LoopRecord[] = [];
  let edgeSeq = 0;

  // Track seam run signatures by sorted original vertex chain to link twinEdgeId
  const seamChainToEdgeId = new Map<string, string>();
  const edgeIndexMap = new Map<string, { loopIdx: number; edgeIdx: number }>();

  for (let loopIdx = 0; loopIdx < loops.length; loopIdx++) {
    const loop = loops[loopIdx]!;
    const nSeg = loop.length - 1;

    // Signed 2D area of loop
    let twoA = 0;
    for (let i = 0; i < nSeg; i++) {
      const a = loop[i]!;
      const b = loop[i + 1]!;
      twoA += vertices2D[2 * a]! * vertices2D[2 * b + 1]! - vertices2D[2 * a + 1]! * vertices2D[2 * b]!;
    }

    // Partition consecutive segments by seam vs natural boundary
    const runs: { isSeam: boolean; verts: number[] }[] = [];
    for (let i = 0; i < nSeg; i++) {
      const a = loop[i]!;
      const b = loop[i + 1]!;
      const seam = isCutSegment(a, b);
      const last = runs[runs.length - 1];
      if (last !== undefined && last.isSeam === seam) {
        last.verts.push(b);
      } else {
        runs.push({ isSeam: seam, verts: [a, b] });
      }
    }

    // Merge wrap-around if first and last runs share the same type and > 1 run
    if (runs.length > 1 && runs[0]!.isSeam === runs[runs.length - 1]!.isSeam) {
      const tail = runs.pop()!;
      const head = runs[0]!;
      head.verts.unshift(...tail.verts.slice(0, -1));
    }

    const builtEdges: UnrolledBoundaryEdge2D[] = [];
    for (const run of runs) {
      const edgeId = run.isSeam ? `seam-${String(edgeSeq++)}` : `boundary-${String(edgeSeq++)}`;
      const pts2D: Vec2[] = run.verts.map((v) => [vertices2D[2 * v]!, vertices2D[2 * v + 1]!]);
      const pts3D: Vec3[] = run.verts.map((v) => [
        vertices3D[3 * v]!,
        vertices3D[3 * v + 1]!,
        vertices3D[3 * v + 2]!,
      ]);
      const len3D = polylineLength3D(pts3D);
      const len2D = polylineLength2D(pts2D);
      const err = Math.abs(len2D - len3D);

      let twinEdgeId: string | undefined;
      if (run.isSeam) {
        const origChain = run.verts.map((v) => originVertex[v]!);
        const fwdSig = origChain.join(',');
        const revSig = [...origChain].reverse().join(',');
        const existingTwin = seamChainToEdgeId.get(revSig) ?? seamChainToEdgeId.get(fwdSig);
        if (existingTwin !== undefined) {
          twinEdgeId = existingTwin;
          // Back-fill twin on the previously recorded edge
          const prevRef = edgeIndexMap.get(existingTwin);
          if (prevRef !== undefined) {
            const targetEdges =
              prevRef.loopIdx === loopIdx ? builtEdges : loopRecords[prevRef.loopIdx]!.edges;
            const prevEdge = targetEdges[prevRef.edgeIdx]!;
            targetEdges[prevRef.edgeIdx] = { ...prevEdge, twinEdgeId: edgeId };
          }
        } else {
          seamChainToEdgeId.set(fwdSig, edgeId);
        }
      }

      edgeIndexMap.set(edgeId, { loopIdx, edgeIdx: builtEdges.length });
      builtEdges.push({
        edgeId,
        points: pts2D,
        length3DMm: len3D,
        length2DMm: len2D,
        lengthErrorMm: err,
        lengthErrorPct: len3D > 1e-12 ? (err / len3D) * 100 : 0,
        isSeamCut: run.isSeam,
        twinEdgeId,
      });
    }

    loopRecords.push({ absArea: Math.abs(0.5 * twoA), edges: builtEdges });
  }

  if (loopRecords.length === 0) {
    return { outerBoundary: [], innerHoles: [] };
  }

  // Largest-area loop is outer boundary; remaining loops are interior holes
  let outerIdx = 0;
  for (let i = 1; i < loopRecords.length; i++) {
    if (loopRecords[i]!.absArea > loopRecords[outerIdx]!.absArea) {
      outerIdx = i;
    }
  }

  const outerBoundary = loopRecords[outerIdx]!.edges;
  const innerHoles: UnrolledBoundaryEdge2D[][] = [];
  for (let i = 0; i < loopRecords.length; i++) {
    if (i !== outerIdx) {
      innerHoles.push(loopRecords[i]!.edges);
    }
  }

  return { outerBoundary, innerHoles };
}

/**
 * Tier 3 entry point: flatten a triangulated (typically doubly-curved) surface mesh
 * via disk-topology conditioning -> LSCM conformal seed -> Local-Global Asymmetric ARAP (`U-04`, `U-05`).
 */
export function squishSurface(
  mesh: TriangulatedSurfaceMesh,
  options: UnrollOptions = {},
): UnrollResult {
  const classification = classifyTriangleMesh(mesh);
  const preset: SquishElasticityPreset = options.elasticityPreset ?? 'leather-vegtan';
  const weights = resolveSquishWeights(preset, options.customWeights);
  const warnings = [...classification.warnings];

  // Validate initial topology
  const initialVertCount = mesh.vertices3D.length / 3;
  const initialTopo = validateConnectedManifold(initialVertCount, mesh.triangles);

  let cutEdges: [number, number][] = (mesh.seamEdges ?? []).map(([a, b]) => [a, b]);
  let sliced = sliceMeshAlongCutEdges(mesh.vertices3D, mesh.triangles, cutEdges);
  let vertCount = sliced.vertices3D.length / 3;
  let topo = validateConnectedManifold(vertCount, sliced.triangles);

  // Handle closed surface (no boundary edges after explicit seams)
  if (topo.boundaryEdgeCount === 0) {
    if (options.autoCutSeams !== true) {
      throw new UnrollError(
        'NON_MANIFOLD_TOPOLOGY',
        `Closed surface mesh (Euler χ = ${String(topo.eulerCharacteristic)}) has no boundary; provide explicit seamEdges or enable autoCutSeams.`,
      );
    }

    // Pick peak-curvature vertex (or vertex 0) and farthest antipodal vertex, cut shortest path
    const startV = Math.max(
      0,
      findPeakCurvatureInteriorVertex(sliced.vertices3D, sliced.triangles, topo.boundaryVertices),
    );
    let farV = startV === 0 ? 1 : 0;
    let maxD = -1;
    const sx = sliced.vertices3D[3 * startV]!;
    const sy = sliced.vertices3D[3 * startV + 1]!;
    const sz = sliced.vertices3D[3 * startV + 2]!;
    for (let v = 0; v < vertCount; v++) {
      if (v === startV) continue;
      const d = dist3([sx, sy, sz], [
        sliced.vertices3D[3 * v]!,
        sliced.vertices3D[3 * v + 1]!,
        sliced.vertices3D[3 * v + 2]!,
      ]);
      if (d > maxD) {
        maxD = d;
        farV = v;
      }
    }

    const autoPath = findDijkstraPath(
      sliced.vertices3D,
      sliced.triangles,
      startV,
      (v) => v === farV,
    );
    if (autoPath.length === 0) {
      throw new UnrollError(
        'NON_MANIFOLD_TOPOLOGY',
        'Failed to compute automatic cut seam on closed mesh.',
      );
    }
    cutEdges = [...cutEdges, ...autoPath];
    sliced = sliceMeshAlongCutEdges(mesh.vertices3D, mesh.triangles, cutEdges);
    vertCount = sliced.vertices3D.length / 3;
    topo = validateConnectedManifold(vertCount, sliced.triangles);
    warnings.push(
      `Auto-cut closed mesh along ${String(autoPath.length)}-edge Dijkstra seam to establish disk topology.`,
    );
  }

  const solveCurrentMesh = (
    curSliced: SlicedMeshData,
    curTopo: ReturnType<typeof validateConnectedManifold>,
  ): {
    readonly vertices2D: Float64Array;
    readonly meshStrain: ReturnType<typeof computeMeshStrainSummary>;
  } => {
    const curVertCount = curSliced.vertices3D.length / 3;
    const frames = buildLocalTriangleFrames(
      curSliced.vertices3D,
      curSliced.triangles,
      curTopo.edgeToTris,
      curVertCount,
    );
    const lscm2D = solveLscmConformalSeed(
      curSliced.vertices3D,
      curSliced.triangles,
      frames,
      curTopo.boundaryVertices,
    );
    const arap2D = runAsymmetricArap(
      curSliced.triangles,
      frames,
      lscm2D,
      preset,
      weights,
    );
    const strainSummary = computeMeshStrainSummary(
      curSliced.vertices3D,
      arap2D,
      curSliced.triangles,
    );
    return { vertices2D: arap2D, meshStrain: strainSummary };
  };

  let solved = solveCurrentMesh(sliced, topo);

  // Optional auto-dart relief cut when strain exceeds user's maxAcceptableStrainPct
  if (
    options.autoCutSeams === true &&
    options.maxAcceptableStrainPct !== undefined &&
    options.maxAcceptableStrainPct > 0 &&
    solved.meshStrain.maxArealStrainPct > options.maxAcceptableStrainPct
  ) {
    const peakV = findPeakCurvatureInteriorVertex(
      mesh.vertices3D,
      mesh.triangles,
      initialTopo.boundaryVertices,
    );
    if (peakV >= 0) {
      const dartPath = findDijkstraPath(
        mesh.vertices3D,
        mesh.triangles,
        peakV,
        (v) => initialTopo.boundaryVertices[v] === 1,
      );
      if (dartPath.length > 0) {
        const dartCutEdges = [...cutEdges, ...dartPath];
        const dartSliced = sliceMeshAlongCutEdges(mesh.vertices3D, mesh.triangles, dartCutEdges);
        const dartTopo = validateConnectedManifold(
          dartSliced.vertices3D.length / 3,
          dartSliced.triangles,
        );
        const dartSolved = solveCurrentMesh(dartSliced, dartTopo);
        if (dartSolved.meshStrain.invertedTriangleCount === 0) {
          sliced = dartSliced;
          topo = dartTopo;
          solved = dartSolved;
          warnings.push(
            `Inserted ${String(dartPath.length)}-edge auto-dart from peak-curvature vertex ${String(peakV)} to relieve strain above ${String(options.maxAcceptableStrainPct)}%.`,
          );
        }
      }
    }
  }

  const { outerBoundary, innerHoles } = extractBoundaryEdges(
    sliced.vertices3D,
    solved.vertices2D,
    sliced.triangles,
    sliced.originVertex,
    sliced.seamVertexPairs,
  );

  const edgeErr = computeEdgeErrorSummary(outerBoundary, innerHoles);
  const { meshStrain } = solved;
  const areaDeltaPct =
    meshStrain.area3DMm2 > 1e-12
      ? (Math.abs(meshStrain.area2DMm2 - meshStrain.area3DMm2) / meshStrain.area3DMm2) * 100
      : 0;

  const grainAngle = projectGrainDirectionTo2D(
    options.grainDirection3D ?? mesh.grainDirection3D,
    sliced.vertices3D,
    solved.vertices2D,
    sliced.triangles,
  );

  const correspondence: SurfaceCorrespondenceMap = {
    vertices3D: sliced.vertices3D,
    vertices2D: solved.vertices2D,
    triangles: sliced.triangles,
    seamVertexPairs: sliced.seamVertexPairs,
  };

  return {
    patternId: options.patternId ?? mesh.patternId ?? 'squish-pattern',
    outerBoundary,
    innerHoles,
    grainAngle2DRad: grainAngle,
    boundingBox2D: computeBoundingBox2D(outerBoundary, solved.vertices2D),
    strain: {
      developabilityClass: classification.developabilityClass,
      algorithmUsed: 'lscm-arap',
      maxGaussianCurvatureDimensionless: classification.maxGaussianCurvatureDimensionless,
      area3DMm2: meshStrain.area3DMm2,
      area2DMm2: meshStrain.area2DMm2,
      areaDeltaPct,
      maxBoundaryEdgeErrorMm: edgeErr.maxBoundaryEdgeErrorMm,
      maxBoundaryEdgeErrorPct: edgeErr.maxBoundaryEdgeErrorPct,
      rmsEdgeErrorMm: edgeErr.rmsEdgeErrorMm,
      perTriangleMaxStretch: meshStrain.perTriangleMaxStretch,
      perTriangleMinStretch: meshStrain.perTriangleMinStretch,
      perTriangleArealStrain: meshStrain.perTriangleArealStrain,
      maxLinearStretchPct: meshStrain.maxLinearStretchPct,
      maxLinearCompressionPct: meshStrain.maxLinearCompressionPct,
      maxArealStrainPct: meshStrain.maxArealStrainPct,
      invertedTriangleCount: meshStrain.invertedTriangleCount,
    },
    correspondence,
    warnings,
  };
}
