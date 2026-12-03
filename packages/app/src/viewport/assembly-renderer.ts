/**
 * Pure Three.js `THREE.InstancedMesh` Assembly Viewport Renderer (`M5.1`, `A-03`, `P-10`).
 *
 * Accepts normalized prototype geometry groups (`TessellatedMesh` + per-instance `AffineMatrix3x4`
 * + optional sRGB `colorHex`), guaranteeing zero runtime dependency on `@sjcad/assembly` or
 * `@sjcad/kernel` (`P-18` Extended Single-Side Worker Import Guard).
 */

import * as THREE from 'three';
import type { AffineMatrix3x4, BoundingBox, TessellatedMesh } from '@sjcad/kernel';

export interface AssemblyInstancePlacement {
  readonly instanceId: string;
  readonly matrix3x4: AffineMatrix3x4;
  readonly colorHex?: string | undefined;
}

export interface AssemblyPrototypeGroup {
  readonly partId: string;
  readonly mesh: TessellatedMesh;
  readonly defaultColorHex?: string | undefined;
  readonly roughness?: number | undefined;
  readonly metalness?: number | undefined;
  readonly instances: readonly AssemblyInstancePlacement[];
}

export interface AssemblyRaycastHit {
  readonly partId: string;
  readonly instanceId: string;
  readonly instanceIndex: number;
  readonly distance: number;
  readonly point: readonly [number, number, number];
}

export interface AssemblyRenderStats {
  readonly prototypeCount: number;
  readonly instanceCount: number;
  readonly totalTriangleCount: number;
  readonly boundingBox: BoundingBox | null;
}

interface PrototypeEntry {
  readonly partId: string;
  readonly instancedMesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly instanceIds: readonly string[];
  readonly baseMatrices: readonly AffineMatrix3x4[];
  readonly baseColors: readonly THREE.Color[];
  readonly trianglesPerInstance: number;
}

export interface AssemblyExplodeDisplayPose {
  readonly pathKey: string;
  readonly explodedMatrix3x4: AffineMatrix3x4;
}

const DEFAULT_PART_COLOR = '#6b9be2';
const HIGHLIGHT_COLOR = new THREE.Color('#fbbf24');

/** Convert canonical row-major 3×4 affine matrix to Three.js column-major `Matrix4`. */
export function affineMatrix3x4ToThreeMatrix4(m: AffineMatrix3x4, target = new THREE.Matrix4()): THREE.Matrix4 {
  return target.set(
    m[0], m[1], m[2], m[3],
    m[4], m[5], m[6], m[7],
    m[8], m[9], m[10], m[11],
    0, 0, 0, 1,
  );
}

/** Build a Three.js `BufferGeometry` directly from a headless `TessellatedMesh`. */
export function tessellatedMeshToBufferGeometry(mesh: TessellatedMesh): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mesh.positions), 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(mesh.normals), 3));
  geom.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.indices), 1));
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

export class AssemblyViewportRenderer {
  readonly group: THREE.Group;
  readonly #entries: PrototypeEntry[] = [];
  readonly #instanceLookup = new Map<string, { readonly entry: PrototypeEntry; readonly index: number }>();
  #highlightedInstanceId: string | null = null;
  #traceLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial> | null = null;
  #stats: AssemblyRenderStats = {
    prototypeCount: 0,
    instanceCount: 0,
    totalTriangleCount: 0,
    boundingBox: null,
  };

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'm51-instanced-assembly-group';
  }

  getStats(): AssemblyRenderStats {
    return this.#stats;
  }

  setAssemblyScene(groups: readonly AssemblyPrototypeGroup[]): AssemblyRenderStats {
    this.clear();

    const mat4 = new THREE.Matrix4();
    const corner = new THREE.Vector3();
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;

    let totalInstances = 0;
    let totalTriangles = 0;

    for (const proto of groups) {
      if (proto.instances.length === 0 || proto.mesh.triangleCount === 0) {
        continue;
      }

      const geometry = tessellatedMeshToBufferGeometry(proto.mesh);
      const localBox = geometry.boundingBox;
      const material = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        metalness: proto.metalness ?? 0.18,
        roughness: proto.roughness ?? 0.38,
      });

      const count = proto.instances.length;
      const instancedMesh = new THREE.InstancedMesh(geometry, material, count);
      instancedMesh.name = `assembly-proto-${proto.partId}`;
      instancedMesh.frustumCulled = false;

      const defaultCol = new THREE.Color(proto.defaultColorHex ?? DEFAULT_PART_COLOR);
      const instanceIds: string[] = [];
      const baseMatrices: AffineMatrix3x4[] = [];
      const baseColors: THREE.Color[] = [];

      for (let i = 0; i < count; i += 1) {
        const inst = proto.instances[i]!;
        affineMatrix3x4ToThreeMatrix4(inst.matrix3x4, mat4);
        instancedMesh.setMatrixAt(i, mat4);
        baseMatrices.push(inst.matrix3x4);

        const col = inst.colorHex !== undefined ? new THREE.Color(inst.colorHex) : defaultCol.clone();
        instancedMesh.setColorAt(i, col);
        instanceIds.push(inst.instanceId);
        baseColors.push(col);

        if (localBox !== null) {
          for (const lx of [localBox.min.x, localBox.max.x]) {
            for (const ly of [localBox.min.y, localBox.max.y]) {
              for (const lz of [localBox.min.z, localBox.max.z]) {
                corner.set(lx, ly, lz).applyMatrix4(mat4);
                if (corner.x < minX) minX = corner.x;
                if (corner.y < minY) minY = corner.y;
                if (corner.z < minZ) minZ = corner.z;
                if (corner.x > maxX) maxX = corner.x;
                if (corner.y > maxY) maxY = corner.y;
                if (corner.z > maxZ) maxZ = corner.z;
              }
            }
          }
        }
      }

      instancedMesh.instanceMatrix.needsUpdate = true;
      if (instancedMesh.instanceColor !== null) {
        instancedMesh.instanceColor.needsUpdate = true;
      }

      const entry: PrototypeEntry = {
        partId: proto.partId,
        instancedMesh,
        instanceIds,
        baseMatrices,
        baseColors,
        trianglesPerInstance: proto.mesh.triangleCount,
      };
      this.#entries.push(entry);
      for (let i = 0; i < instanceIds.length; i += 1) {
        this.#instanceLookup.set(instanceIds[i]!, { entry, index: i });
      }

      this.group.add(instancedMesh);
      totalInstances += count;
      totalTriangles += count * proto.mesh.triangleCount;
    }

    const boundingBox: BoundingBox | null =
      Number.isFinite(minX) && Number.isFinite(maxX)
        ? { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] }
        : null;

    this.#stats = {
      prototypeCount: this.#entries.length,
      instanceCount: totalInstances,
      totalTriangleCount: totalTriangles,
      boundingBox,
    };
    return this.#stats;
  }

  setInstanceHighlight(instanceId: string | null): void {
    if (this.#highlightedInstanceId === instanceId) {
      return;
    }
    if (this.#highlightedInstanceId !== null) {
      const prev = this.#instanceLookup.get(this.#highlightedInstanceId);
      if (prev !== undefined) {
        prev.entry.instancedMesh.setColorAt(prev.index, prev.entry.baseColors[prev.index]!);
        if (prev.entry.instancedMesh.instanceColor !== null) {
          prev.entry.instancedMesh.instanceColor.needsUpdate = true;
        }
      }
    }
    this.#highlightedInstanceId = instanceId;
    if (instanceId !== null) {
      const next = this.#instanceLookup.get(instanceId);
      if (next !== undefined) {
        next.entry.instancedMesh.setColorAt(next.index, HIGHLIGHT_COLOR);
        if (next.entry.instancedMesh.instanceColor !== null) {
          next.entry.instancedMesh.instanceColor.needsUpdate = true;
        }
      }
    }
  }

  raycastInstance(raycaster: THREE.Raycaster): AssemblyRaycastHit | null {
    if (this.#entries.length === 0) {
      return null;
    }
    const meshes = this.#entries.map((e) => e.instancedMesh);
    const hits = raycaster.intersectObjects(meshes, false);
    for (const hit of hits) {
      if (hit.instanceId === undefined) {
        continue;
      }
      const entry = this.#entries.find((e) => e.instancedMesh === hit.object);
      if (entry === undefined) {
        continue;
      }
      const instId = entry.instanceIds[hit.instanceId];
      if (instId === undefined) {
        continue;
      }
      return {
        partId: entry.partId,
        instanceId: instId,
        instanceIndex: hit.instanceId,
        distance: hit.distance,
        point: [hit.point.x, hit.point.y, hit.point.z],
      };
    }
    return null;
  }

  #disposeTraceLines(): void {
    if (this.#traceLines !== null) {
      this.group.remove(this.#traceLines);
      this.#traceLines.geometry.dispose();
      this.#traceLines.material.dispose();
      this.#traceLines = null;
    }
  }

  applyExplodedView(
    poses: readonly AssemblyExplodeDisplayPose[],
    traceSegmentsMm: Float32Array,
  ): void {
    const mat4 = new THREE.Matrix4();
    const touched = new Set<PrototypeEntry>();
    for (const pose of poses) {
      const hit = this.#instanceLookup.get(pose.pathKey);
      if (hit === undefined) continue;
      affineMatrix3x4ToThreeMatrix4(pose.explodedMatrix3x4, mat4);
      hit.entry.instancedMesh.setMatrixAt(hit.index, mat4);
      touched.add(hit.entry);
    }
    for (const entry of touched) {
      entry.instancedMesh.instanceMatrix.needsUpdate = true;
    }
    this.#disposeTraceLines();
    if (traceSegmentsMm.length >= 6) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(traceSegmentsMm), 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.85,
      });
      const lines = new THREE.LineSegments(geom, mat);
      lines.name = 'assembly-explode-trace-lines';
      lines.frustumCulled = false;
      this.#traceLines = lines;
      this.group.add(lines);
    }
  }

  resetExplodedView(): void {
    const mat4 = new THREE.Matrix4();
    for (const entry of this.#entries) {
      for (let i = 0; i < entry.baseMatrices.length; i += 1) {
        affineMatrix3x4ToThreeMatrix4(entry.baseMatrices[i]!, mat4);
        entry.instancedMesh.setMatrixAt(i, mat4);
      }
      entry.instancedMesh.instanceMatrix.needsUpdate = true;
    }
    this.#disposeTraceLines();
  }

  clear(): void {
    this.#disposeTraceLines();
    for (const entry of this.#entries) {
      this.group.remove(entry.instancedMesh);
      entry.instancedMesh.geometry.dispose();
      entry.instancedMesh.material.dispose();
      entry.instancedMesh.dispose();
    }
    this.#entries.length = 0;
    this.#instanceLookup.clear();
    this.#highlightedInstanceId = null;
    this.#stats = {
      prototypeCount: 0,
      instanceCount: 0,
      totalTriangleCount: 0,
      boundingBox: null,
    };
  }

  dispose(): void {
    this.clear();
  }
}
