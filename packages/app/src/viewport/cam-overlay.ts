/**
 * Lean `<= 5`-Draw-Call 3D CAM Toolpath, Collision & Stock Preview Overlay (`W8-UI-CAM`, `R11` §4.3).
 *
 * Strictly zero `@sjcad/*` runtime imports and zero new Three.js classes (`P-18` & `P-17 = 0`).
 * Draw calls:
 *  1. Rapid moves (`LineSegments`, `#fbbf24` amber)
 *  2. Cutting moves (`LineSegments`, `#38bdf8` cyan)
 *  3. 5-axis tool-axis quills (`LineSegments`, `#4ade80` emerald)
 *  4. Collision markers (`Points`, `#f87171` crimson)
 *  5. Optional downsampled stock preview (`Mesh`, translucent steel-blue)
 */

import * as THREE from 'three';
import type { BoundingBox } from '@sjcad/kernel';
import type { CamStockPreviewPayload, CamToolpathOverlayPayload } from '../worker/protocol.js';

export const CAM_OVERLAY_MAX_DRAW_CALLS = 5;

/** Pure draw-call counter for `CamOverlayController` payloads (Node-testable, guaranteed `<= 5`). */
export function countCamOverlayDrawCalls(
  toolpath: CamToolpathOverlayPayload | null,
  stock: CamStockPreviewPayload | null,
  extraCollisions?: Float32Array | null,
): number {
  let count = 0;
  if (toolpath !== null) {
    if (toolpath.rapidSegments.length >= 6) count += 1;
    if (toolpath.cutSegments.length >= 6) count += 1;
    if (toolpath.axisTickSegments.length >= 6) count += 1;
  }
  const collisions = extraCollisions ?? toolpath?.collisionPoints ?? null;
  if (collisions !== null && collisions.length >= 3) count += 1;
  if (stock !== null && stock.positions.length >= 9 && stock.indices.length >= 3) count += 1;
  return count;
}

function disposeGroup(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0]!;
    group.remove(child);
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.LineSegments ||
      child instanceof THREE.Points
    ) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) {
        for (const m of child.material) m.dispose();
      } else {
        child.material.dispose();
      }
    }
  }
}

function addLineSegments(
  parent: THREE.Group,
  data: Float32Array,
  color: string,
  renderOrder: number,
  opacity = 1,
): void {
  if (data.length < 6) return;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data), 3));
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthTest: true,
  });
  const lines = new THREE.LineSegments(geom, mat);
  lines.renderOrder = renderOrder;
  parent.add(lines);
}

/** Manages CAM toolpath, 5-axis quill, collision, and downsampled stock preview overlays (`<= 5` draw calls). */
export class CamOverlayController {
  readonly group: THREE.Group;
  readonly #pathGroup: THREE.Group;
  readonly #collisionGroup: THREE.Group;
  readonly #stockGroup: THREE.Group;
  #bounds: BoundingBox | null = null;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'w8-cam-overlay-root';
    this.#pathGroup = new THREE.Group();
    this.#pathGroup.name = 'w8-cam-toolpath';
    this.#collisionGroup = new THREE.Group();
    this.#collisionGroup.name = 'w8-cam-collisions';
    this.#stockGroup = new THREE.Group();
    this.#stockGroup.name = 'w8-cam-stock-preview';
    this.group.add(this.#stockGroup, this.#pathGroup, this.#collisionGroup);
  }

  getBounds(): BoundingBox | null {
    return this.#bounds;
  }

  getDrawCallCount(): number {
    return (
      this.#pathGroup.children.length +
      this.#collisionGroup.children.length +
      this.#stockGroup.children.length
    );
  }

  setToolpathOverlay(payload: CamToolpathOverlayPayload | null): void {
    disposeGroup(this.#pathGroup);
    disposeGroup(this.#collisionGroup);
    this.#bounds = null;
    if (payload === null) return;

    addLineSegments(this.#pathGroup, payload.rapidSegments, '#fbbf24', 7, 0.78);
    addLineSegments(this.#pathGroup, payload.cutSegments, '#38bdf8', 8, 1.0);
    addLineSegments(this.#pathGroup, payload.axisTickSegments, '#4ade80', 9, 0.92);
    if (payload.collisionPoints !== undefined && payload.collisionPoints.length >= 3) {
      this.setCollisionPoints(payload.collisionPoints);
    }
    this.#bounds = payload.boundingBox;
  }

  setCollisionPoints(points: Float32Array | null): void {
    disposeGroup(this.#collisionGroup);
    if (points === null || points.length < 3) return;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points), 3));
    const mat = new THREE.PointsMaterial({
      color: '#f87171',
      size: 10,
      sizeAttenuation: false,
      depthTest: false,
    });
    const pts = new THREE.Points(geom, mat);
    pts.renderOrder = 11;
    this.#collisionGroup.add(pts);
  }

  setStockPreview(payload: CamStockPreviewPayload | null): void {
    disposeGroup(this.#stockGroup);
    if (payload === null || payload.positions.length < 9 || payload.indices.length < 3) return;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(payload.positions), 3));
    geom.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(payload.normals), 3));
    geom.setIndex(new THREE.BufferAttribute(new Uint32Array(payload.indices), 1));
    const mat = new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      metalness: 0.14,
      roughness: 0.42,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.renderOrder = 4;
    this.#stockGroup.add(mesh);
  }

  clearAll(): void {
    disposeGroup(this.#pathGroup);
    disposeGroup(this.#collisionGroup);
    disposeGroup(this.#stockGroup);
    this.#bounds = null;
  }

  dispose(): void {
    this.clearAll();
  }
}
