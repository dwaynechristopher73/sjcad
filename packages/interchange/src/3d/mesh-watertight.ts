import type { TessellatedMesh, Vec3 } from '@sjcad/kernel';
import type { ResolvedShrinkScale } from './shrink-presets.js';

/** Options controlling positional vertex welding during watertightness audits. */
export interface WatertightAuditOptions {
  /** Quantization step (mm) used to weld duplicate sharp-edge vertices across adjacent B-Rep faces. */
  readonly weldToleranceMm?: number | undefined;
  /** Minimum triangle area (mm^2) below which a triangle is flagged as degenerate. */
  readonly minTriangleAreaMm2?: number | undefined;
}

/** Detailed topological watertightness report for a triangle mesh (ADR 011 `X-10`). */
export interface MeshWatertightnessReport {
  readonly isWatertight: boolean;
  readonly triangleCount: number;
  readonly weldedVertexCount: number;
  readonly uniqueEdgeCount: number;
  readonly openBoundaryEdgeCount: number;
  readonly nonManifoldEdgeCount: number;
  readonly inconsistentWindingEdgeCount: number;
  readonly degenerateTriangleCount: number;
  readonly signedVolumeMm3: number;
  readonly hasConsistentOutwardNormals: boolean;
  readonly issues: readonly string[];
}

/** Welded manifold representation (position-deduplicated vertices + triangle indices). */
export interface WeldedMeshGeometry {
  readonly vertices: Float64Array;
  readonly indices: Uint32Array;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly prunedCollapsedPoleTriangles: number;
  readonly boundsMin: Vec3;
  readonly boundsMax: Vec3;
  readonly centroidMm: Vec3;
}

const DEFAULT_WELD_TOLERANCE_MM = 1e-5;
const DEFAULT_MIN_TRIANGLE_AREA_MM2 = 1e-12;

function cleanZero(v: number): number {
  return Object.is(v, -0) || Math.abs(v) === 0 ? 0 : v;
}

/** Compute the axis-aligned bounding box center (or vertex centroid) of a TessellatedMesh. */
export function computeMeshCentroid(mesh: TessellatedMesh): Vec3 {
  const { positions, indices } = mesh;
  if (indices.length < 3 || positions.length < 3) {
    return [0, 0, 0];
  }

  // Area-weighted triangle centroid (invariant to vertex duplication on sharp B-Rep edges).
  let totalArea = 0;
  let cx = 0;
  let cy = 0;
  let cz = 0;

  for (let i = 0; i + 2 < indices.length; i += 3) {
    const i0 = indices[i]! * 3;
    const i1 = indices[i + 1]! * 3;
    const i2 = indices[i + 2]! * 3;

    const ax = positions[i0]!;
    const ay = positions[i0 + 1]!;
    const az = positions[i0 + 2]!;
    const bx = positions[i1]!;
    const by = positions[i1 + 1]!;
    const bz = positions[i1 + 2]!;
    const dx = positions[i2]!;
    const dy = positions[i2 + 1]!;
    const dz = positions[i2 + 2]!;

    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = dx - ax;
    const vy = dy - ay;
    const vz = dz - az;

    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const twiceArea = Math.hypot(nx, ny, nz);
    if (twiceArea > 0) {
      totalArea += twiceArea;
      cx += ((ax + bx + dx) / 3) * twiceArea;
      cy += ((ay + by + dy) / 3) * twiceArea;
      cz += ((az + bz + dz) / 3) * twiceArea;
    }
  }

  if (totalArea <= 0) {
    return [0, 0, 0];
  }
  return [cleanZero(cx / totalArea), cleanZero(cy / totalArea), cleanZero(cz / totalArea)];
}

/**
 * Weld position-coincident vertices across sharp B-Rep face seams and optionally apply
 * a resolved per-axis shrink scale around either the origin or the mesh centroid.
 * When `pruneCollapsedPoleTriangles` is true, zero-area UV-pole triangles whose vertices
 * collapse onto a single welded vertex (`v0 === v1 || v1 === v2 || v2 === v0`) are removed
 * so exported STL/3MF files are free of OCCT pole slivers.
 */
export function weldAndScaleMesh(
  mesh: TessellatedMesh,
  shrink?: ResolvedShrinkScale,
  weldToleranceMm = DEFAULT_WELD_TOLERANCE_MM,
  pruneCollapsedPoleTriangles = false,
): WeldedMeshGeometry {
  if (!Number.isFinite(weldToleranceMm) || weldToleranceMm <= 0) {
    throw new RangeError(`weldToleranceMm must be positive finite, received ${String(weldToleranceMm)}`);
  }

  const invTol = 1 / weldToleranceMm;
  const anchorPoint: Vec3 =
    shrink !== undefined && shrink.anchor === 'centroid' ? computeMeshCentroid(mesh) : [0, 0, 0];
  const [sx, sy, sz] = shrink !== undefined ? shrink.scale : [1, 1, 1];
  const [ox, oy, oz] = anchorPoint;

  const { positions, indices } = mesh;
  const vertexMap = new Map<string, number>();
  const weldedCoords: number[] = [];
  const rawWeldedIndices = new Uint32Array(indices.length);

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < indices.length; i += 1) {
    const rawIdx = indices[i]!;
    const base = rawIdx * 3;
    const rx = positions[base];
    const ry = positions[base + 1];
    const rz = positions[base + 2];
    if (rx === undefined || ry === undefined || rz === undefined) {
      throw new RangeError(`Mesh index ${String(rawIdx)} out of bounds for positions length ${String(positions.length)}`);
    }

    const qx = Math.round(rx * invTol);
    const qy = Math.round(ry * invTol);
    const qz = Math.round(rz * invTol);
    const key = `${String(qx)},${String(qy)},${String(qz)}`;

    let mapped = vertexMap.get(key);
    if (mapped === undefined) {
      mapped = weldedCoords.length / 3;
      vertexMap.set(key, mapped);

      const x = cleanZero(ox + (rx - ox) * sx);
      const y = cleanZero(oy + (ry - oy) * sy);
      const z = cleanZero(oz + (rz - oz) * sz);
      weldedCoords.push(x, y, z);

      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (z < minZ) minZ = z;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (z > maxZ) maxZ = z;
    }
    rawWeldedIndices[i] = mapped;
  }

  let finalIndices = rawWeldedIndices;
  let prunedCollapsedPoleTriangles = 0;

  if (pruneCollapsedPoleTriangles) {
    const kept: number[] = [];
    for (let t = 0; t + 2 < rawWeldedIndices.length; t += 3) {
      const v0 = rawWeldedIndices[t]!;
      const v1 = rawWeldedIndices[t + 1]!;
      const v2 = rawWeldedIndices[t + 2]!;
      if (v0 === v1 || v1 === v2 || v2 === v0) {
        prunedCollapsedPoleTriangles += 1;
        continue;
      }
      kept.push(v0, v1, v2);
    }
    finalIndices = new Uint32Array(kept);
  }

  const vertexCount = weldedCoords.length / 3;
  const triangleCount = Math.floor(finalIndices.length / 3);
  const vertices = new Float64Array(weldedCoords);

  const boundsMin: Vec3 =
    vertexCount > 0 ? [minX, minY, minZ] : [0, 0, 0];
  const boundsMax: Vec3 =
    vertexCount > 0 ? [maxX, maxY, maxZ] : [0, 0, 0];
  const centroidMm: Vec3 =
    vertexCount > 0
      ? [
          cleanZero((minX + maxX) * 0.5),
          cleanZero((minY + maxY) * 0.5),
          cleanZero((minZ + maxZ) * 0.5),
        ]
      : [0, 0, 0];

  return {
    vertices,
    indices: finalIndices,
    vertexCount,
    triangleCount,
    prunedCollapsedPoleTriangles,
    boundsMin,
    boundsMax,
    centroidMm,
  };
}

/** Convert a WeldedMeshGeometry back into a standalone TessellatedMesh for auditing or reuse. */
export function weldedGeometryToTessellatedMesh(welded: WeldedMeshGeometry): TessellatedMesh {
  const positions = new Float32Array(welded.vertices.length);
  for (let i = 0; i < welded.vertices.length; i += 1) {
    positions[i] = welded.vertices[i]!;
  }
  const normals = new Float32Array(welded.vertices.length);
  return {
    positions,
    normals,
    indices: new Uint32Array(welded.indices),
    vertexCount: welded.vertexCount,
    triangleCount: welded.triangleCount,
  };
}

/**
 * Audit a triangle mesh for strict 2-manifold watertightness:
 *  - 0 open boundary edges (every undirected edge shared by >= 2 triangles)
 *  - 0 non-manifold edges (every undirected edge shared by <= 2 triangles)
 *  - 0 degenerate triangles (zero-area or repeated vertices)
 *  - consistent outward-facing orientation (each shared edge traversed once forward & once reversed,
 *    and positive enclosed signed volume).
 */
export function auditMeshWatertightness(
  mesh: TessellatedMesh,
  options?: WatertightAuditOptions,
): MeshWatertightnessReport {
  const weldToleranceMm = options?.weldToleranceMm ?? DEFAULT_WELD_TOLERANCE_MM;
  const minTriangleAreaMm2 = options?.minTriangleAreaMm2 ?? DEFAULT_MIN_TRIANGLE_AREA_MM2;

  const welded = weldAndScaleMesh(mesh, undefined, weldToleranceMm);
  const { vertices, indices, vertexCount, triangleCount } = welded;

  if (triangleCount === 0) {
    return {
      isWatertight: false,
      triangleCount: 0,
      weldedVertexCount: vertexCount,
      uniqueEdgeCount: 0,
      openBoundaryEdgeCount: 0,
      nonManifoldEdgeCount: 0,
      inconsistentWindingEdgeCount: 0,
      degenerateTriangleCount: 0,
      signedVolumeMm3: 0,
      hasConsistentOutwardNormals: false,
      issues: ['Mesh contains zero triangles'],
    };
  }

  // Track forward (lo -> hi) and reverse (hi -> lo) half-edge counts for each undirected edge.
  const edgeCounts = new Map<string, { forward: number; reverse: number }>();
  let degenerateTriangleCount = 0;
  let signedVolume6 = 0;

  const recordHalfEdge = (a: number, b: number): void => {
    const lo = a < b ? a : b;
    const hi = a < b ? b : a;
    const key = `${String(lo)}:${String(hi)}`;
    let entry = edgeCounts.get(key);
    if (entry === undefined) {
      entry = { forward: 0, reverse: 0 };
      edgeCounts.set(key, entry);
    }
    if (a < b) {
      entry.forward += 1;
    } else {
      entry.reverse += 1;
    }
  };

  for (let t = 0; t < triangleCount; t += 1) {
    const base = t * 3;
    const v0 = indices[base]!;
    const v1 = indices[base + 1]!;
    const v2 = indices[base + 2]!;

    if (v0 === v1 || v1 === v2 || v2 === v0) {
      degenerateTriangleCount += 1;
      continue;
    }

    const ax = vertices[v0 * 3]!;
    const ay = vertices[v0 * 3 + 1]!;
    const az = vertices[v0 * 3 + 2]!;
    const bx = vertices[v1 * 3]!;
    const by = vertices[v1 * 3 + 1]!;
    const bz = vertices[v1 * 3 + 2]!;
    const cx = vertices[v2 * 3]!;
    const cy = vertices[v2 * 3 + 1]!;
    const cz = vertices[v2 * 3 + 2]!;

    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;

    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const area = 0.5 * Math.hypot(nx, ny, nz);

    if (!Number.isFinite(area) || area <= minTriangleAreaMm2) {
      degenerateTriangleCount += 1;
      continue;
    }

    // 6 * signed tetrahedron volume relative to origin: a . (b x c)
    signedVolume6 +=
      ax * (by * cz - bz * cy) +
      ay * (bz * cx - bx * cz) +
      az * (bx * cy - by * cx);

    recordHalfEdge(v0, v1);
    recordHalfEdge(v1, v2);
    recordHalfEdge(v2, v0);
  }

  let openBoundaryEdgeCount = 0;
  let nonManifoldEdgeCount = 0;
  let inconsistentWindingEdgeCount = 0;

  for (const counts of edgeCounts.values()) {
    const total = counts.forward + counts.reverse;
    if (total === 1) {
      openBoundaryEdgeCount += 1;
    } else if (total > 2) {
      nonManifoldEdgeCount += 1;
    } else if (counts.forward !== 1 || counts.reverse !== 1) {
      inconsistentWindingEdgeCount += 1;
    }
  }

  const signedVolumeMm3 = signedVolume6 / 6;
  const hasConsistentOutwardNormals =
    inconsistentWindingEdgeCount === 0 && signedVolumeMm3 > 0;

  const issues: string[] = [];
  if (openBoundaryEdgeCount > 0) {
    issues.push(`Found ${String(openBoundaryEdgeCount)} open boundary edges`);
  }
  if (nonManifoldEdgeCount > 0) {
    issues.push(`Found ${String(nonManifoldEdgeCount)} non-manifold edges`);
  }
  if (inconsistentWindingEdgeCount > 0) {
    issues.push(`Found ${String(inconsistentWindingEdgeCount)} edges with inconsistent winding`);
  }
  if (degenerateTriangleCount > 0) {
    issues.push(`Found ${String(degenerateTriangleCount)} degenerate triangles`);
  }
  if (signedVolumeMm3 <= 0) {
    issues.push(`Mesh has non-positive signed volume (${signedVolumeMm3.toFixed(6)} mm^3); normals may be inverted`);
  }

  const isWatertight =
    openBoundaryEdgeCount === 0 &&
    nonManifoldEdgeCount === 0 &&
    inconsistentWindingEdgeCount === 0 &&
    degenerateTriangleCount === 0 &&
    hasConsistentOutwardNormals;

  return {
    isWatertight,
    triangleCount,
    weldedVertexCount: vertexCount,
    uniqueEdgeCount: edgeCounts.size,
    openBoundaryEdgeCount,
    nonManifoldEdgeCount,
    inconsistentWindingEdgeCount,
    degenerateTriangleCount,
    signedVolumeMm3,
    hasConsistentOutwardNormals,
    issues,
  };
}
