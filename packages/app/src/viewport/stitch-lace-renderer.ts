/**
 * Pure Three.js 3D Darboux Stitch & Swept Lace Ribbon Viewport Renderer (`W12-APP-INTEGRATION`).
 *
 * Renders slanted saddle/lock stitches in 1 `THREE.InstancedMesh` draw call (`roughness: 0.55`,
 * `metalness: 0.0`) and braided/316L edge lacing in 1 merged `BufferGeometry` `THREE.Mesh` draw
 * call (`roughness: 0.20`, `metalness: 0.92` for metallic 316L), with deterministic `.dispose()`
 * on every update and teardown (`0` WebGL errors, `P-17 = 0`, zero runtime `@sjcad/*` imports).
 */

import * as THREE from 'three';
import type { StitchLacePreview3DPayload } from '../worker/protocol.js';

export interface StitchLaceRenderStats {
  readonly stitchCount: number;
  readonly laceTriangleCount: number;
  readonly drawCallCount: number;
  readonly disposalCount: number;
}

export class StitchLaceViewportRenderer {
  readonly group: THREE.Group;
  #stitchMesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  #laceMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  #disposalCount = 0;
  #stats: StitchLaceRenderStats = {
    stitchCount: 0,
    laceTriangleCount: 0,
    drawCallCount: 0,
    disposalCount: 0,
  };

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'w12-stitch-lace-group';
  }

  getStats(): StitchLaceRenderStats {
    return this.#stats;
  }

  setPreview(payload: StitchLacePreview3DPayload): StitchLaceRenderStats {
    this.clear();

    let drawCalls = 0;
    const stitchCount = Math.min(
      payload.stitchCount,
      Math.floor(payload.stitchInstanceMatrices.length / 16),
    );
    if (stitchCount > 0) {
      const geo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, false);
      const mat = new THREE.MeshStandardMaterial({
        color: payload.stitchColorHex,
        roughness: 0.55,
        metalness: 0.0,
      });
      const mesh = new THREE.InstancedMesh(geo, mat, stitchCount);
      mesh.name = 'w12-stitch-instanced-mesh';
      mesh.frustumCulled = false;
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < stitchCount; i += 1) {
        m4.fromArray(payload.stitchInstanceMatrices, i * 16);
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
      this.#stitchMesh = mesh;
      this.group.add(mesh);
      drawCalls += 1;
    }

    const laceTriangleCount = Math.floor(payload.laceIndices.length / 3);
    if (payload.lacePositions.length >= 9 && laceTriangleCount > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(payload.lacePositions), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(payload.laceNormals), 3));
      geo.setIndex(new THREE.BufferAttribute(new Uint32Array(payload.laceIndices), 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const mat = new THREE.MeshStandardMaterial({
        color: payload.laceColorHex,
        roughness: payload.laceIsMetallic ? 0.2 : 0.62,
        metalness: payload.laceIsMetallic ? 0.92 : 0.0,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'w12-lace-ribbon-mesh';
      mesh.frustumCulled = false;
      this.#laceMesh = mesh;
      this.group.add(mesh);
      drawCalls += 1;
    }

    this.#stats = {
      stitchCount,
      laceTriangleCount,
      drawCallCount: drawCalls,
      disposalCount: this.#disposalCount,
    };
    return this.#stats;
  }

  clear(): void {
    if (this.#stitchMesh !== null) {
      this.group.remove(this.#stitchMesh);
      this.#stitchMesh.geometry.dispose();
      this.#stitchMesh.material.dispose();
      this.#stitchMesh.dispose();
      this.#stitchMesh = null;
      this.#disposalCount += 1;
    }
    if (this.#laceMesh !== null) {
      this.group.remove(this.#laceMesh);
      this.#laceMesh.geometry.dispose();
      this.#laceMesh.material.dispose();
      this.#laceMesh = null;
      this.#disposalCount += 1;
    }
    this.#stats = {
      stitchCount: 0,
      laceTriangleCount: 0,
      drawCallCount: 0,
      disposalCount: this.#disposalCount,
    };
  }

  dispose(): void {
    this.clear();
  }
}
