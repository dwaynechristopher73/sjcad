/**
 * All 5 `M4.1` `U-02` Surface Analysis Viewport Overlays + NURBS Surface Preview Renderer:
 * 1. Zebra Reflection Stripes
 * 2. Gaussian / Mean / Principal Curvature Map
 * 3. 3D Curvature Comb (quills + outer spline envelope)
 * 4. `OR-03` Draft-Angle Map (3-zone green/amber/red + 3D pull arrow + undercut highlights)
 * 5. Signed / Unsigned Deviation Map
 *
 * Pure Three.js + pure-TS color mapping helpers (zero `@sjcad/kernel` runtime imports).
 */

import * as THREE from 'three';
import type { BoundingBox } from '@sjcad/kernel';
import { createPullArrowGroup } from './preview-geometry.js';
import type { SurfaceAnalysisOverlayPayload } from './surface-analysis-palette.js';

export {
  divergingScalarToRgb,
  draftZoneToRgb,
  zebraIntensityToRgb,
  type CurvatureMetricChannel,
  type SurfaceAnalysisMode,
  type SurfaceAnalysisOverlayPayload,
} from './surface-analysis-palette.js';

/** Dispose geometry and material(s) on any Three.js renderable node (`W15-R4`). */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Points
    ) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) m.dispose();
      } else {
        obj.material.dispose();
      }
    }
  });
}

/** Remove and dispose all children from a Three.js group (`W15-R4`). */
export function disposeGroupChildren(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0]!;
    group.remove(child);
    disposeObject3D(child);
  }
}

function buildOverlayBufferGeometry(
  positions: Float32Array,
  normals?: Float32Array,
  colors?: Float32Array,
  indices?: Uint32Array,
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  if (normals !== undefined) {
    geom.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3));
  }
  if (colors !== undefined) {
    geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  }
  if (indices !== undefined) {
    geom.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
  }
  return geom;
}

/** Manages all 5 `M4.1` `U-02` analysis overlays + NURBS preview surface mesh inside `CadViewport`. */
export class SurfaceAnalysisOverlayController {
  readonly group: THREE.Group;
  readonly #nurbsPreviewGroup: THREE.Group;
  readonly #analysisGroup: THREE.Group;
  #bounds: BoundingBox | null = null;
  #nurbsBounds: BoundingBox | null = null;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'm41-surface-analysis-root';
    this.#nurbsPreviewGroup = new THREE.Group();
    this.#nurbsPreviewGroup.name = 'm41-nurbs-preview';
    this.#analysisGroup = new THREE.Group();
    this.#analysisGroup.name = 'm41-analysis-overlay';
    this.group.add(this.#nurbsPreviewGroup, this.#analysisGroup);
  }

  getBounds(): BoundingBox | null {
    if (this.#bounds === null) return this.#nurbsBounds;
    if (this.#nurbsBounds === null) return this.#bounds;
    return {
      min: [
        Math.min(this.#bounds.min[0], this.#nurbsBounds.min[0]),
        Math.min(this.#bounds.min[1], this.#nurbsBounds.min[1]),
        Math.min(this.#bounds.min[2], this.#nurbsBounds.min[2]),
      ],
      max: [
        Math.max(this.#bounds.max[0], this.#nurbsBounds.max[0]),
        Math.max(this.#bounds.max[1], this.#nurbsBounds.max[1]),
        Math.max(this.#bounds.max[2], this.#nurbsBounds.max[2]),
      ],
    };
  }

  setNurbsPreviewSurface(
    mesh: {
      readonly positions: Float32Array;
      readonly normals: Float32Array;
      readonly indices: Uint32Array;
      readonly boundingBox: BoundingBox | null;
    } | null,
  ): void {
    disposeGroupChildren(this.#nurbsPreviewGroup);
    this.#nurbsBounds = null;
    if (mesh === null || mesh.positions.length === 0 || mesh.indices.length === 0) {
      return;
    }

    const geom = buildOverlayBufferGeometry(mesh.positions, mesh.normals, undefined, mesh.indices);

    const mat = new THREE.MeshStandardMaterial({
      color: '#5ca9e6',
      metalness: 0.14,
      roughness: 0.36,
      side: THREE.DoubleSide,
    });
    const surfaceMesh = new THREE.Mesh(geom, mat);
    surfaceMesh.renderOrder = 3;
    this.#nurbsPreviewGroup.add(surfaceMesh);

    const wireGeom = new THREE.EdgesGeometry(geom, 24);
    const wireMat = new THREE.LineBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.55,
    });
    const wire = new THREE.LineSegments(wireGeom, wireMat);
    wire.renderOrder = 4;
    this.#nurbsPreviewGroup.add(wire);

    this.#nurbsBounds = mesh.boundingBox;
  }

  setOverlay(payload: SurfaceAnalysisOverlayPayload | null): void {
    disposeGroupChildren(this.#analysisGroup);
    this.#bounds = null;
    if (payload === null) {
      return;
    }

    const addObj = <T extends THREE.Object3D>(obj: T, order: number): void => {
      obj.renderOrder = order;
      this.#analysisGroup.add(obj);
    };

    // 1. Vertex-colored analysis surface mesh (Zebra, Curvature, Draft, Deviation)
    if (
      payload.positions !== undefined &&
      payload.normals !== undefined &&
      payload.indices !== undefined &&
      payload.colors !== undefined &&
      payload.positions.length >= 9 &&
      payload.indices.length >= 3
    ) {
      const geom = buildOverlayBufferGeometry(
        payload.positions,
        payload.normals,
        payload.colors,
        payload.indices,
      );
      const sharedOpts = {
        vertexColors: true,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1.5,
        polygonOffsetUnits: -1.5,
      } as const;
      const mat =
        payload.mode === 'zebra'
          ? new THREE.MeshBasicMaterial(sharedOpts)
          : new THREE.MeshStandardMaterial({ ...sharedOpts, roughness: 0.5, metalness: 0.05 });
      addObj(new THREE.Mesh(geom, mat), 6);
    }

    // 2. 3D Curvature Comb quills + outer tip envelope
    if (payload.combQuillSegments !== undefined && payload.combQuillSegments.length >= 6) {
      addObj(
        new THREE.LineSegments(
          buildOverlayBufferGeometry(payload.combQuillSegments),
          new THREE.LineBasicMaterial({ color: '#facc15', depthTest: false }),
        ),
        9,
      );
    }
    if (payload.combEnvelopePoints !== undefined && payload.combEnvelopePoints.length >= 6) {
      addObj(
        new THREE.Line(
          buildOverlayBufferGeometry(payload.combEnvelopePoints),
          new THREE.LineBasicMaterial({ color: '#f97316', depthTest: false }),
        ),
        10,
      );
    }

    // 3. Optional colored sample markers (curvature / deviation / draft samples)
    if (
      payload.samplePoints !== undefined &&
      payload.samplePointColors !== undefined &&
      payload.samplePoints.length >= 3
    ) {
      addObj(
        new THREE.Points(
          buildOverlayBufferGeometry(payload.samplePoints, undefined, payload.samplePointColors),
          new THREE.PointsMaterial({ size: 6, sizeAttenuation: false, vertexColors: true, depthTest: false }),
        ),
        8,
      );
    }

    // 4. Undercut highlight markers (OR-03)
    if (payload.undercutPoints !== undefined && payload.undercutPoints.length >= 3) {
      addObj(
        new THREE.Points(
          buildOverlayBufferGeometry(payload.undercutPoints),
          new THREE.PointsMaterial({ color: '#ff2d55', size: 8, sizeAttenuation: false, depthTest: false }),
        ),
        11,
      );
    }

    // 5. 3D Pull Direction Arrow (OR-03 Draft-Angle Map)
    if (payload.pullDirection !== undefined) {
      const dir = new THREE.Vector3(
        payload.pullDirection[0],
        payload.pullDirection[1],
        payload.pullDirection[2],
      );
      if (dir.lengthSq() > 1e-12) {
        dir.normalize();
        const bb = payload.boundingBox ?? this.#nurbsBounds;
        const center =
          bb !== null
            ? new THREE.Vector3(
                0.5 * (bb.min[0] + bb.max[0]),
                0.5 * (bb.min[1] + bb.max[1]),
                bb.max[2] + 4,
              )
            : new THREE.Vector3(0, 0, 44);
        const span =
          bb !== null
            ? Math.max(
                18,
                Math.hypot(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2]) * 0.4,
              )
            : 24;
        addObj(createPullArrowGroup(dir, center, span, 0x38bdf8, span * 0.28, span * 0.14), 12);
      }
    }

    this.#bounds = payload.boundingBox ?? null;
  }

  clearAll(): void {
    disposeGroupChildren(this.#analysisGroup);
    disposeGroupChildren(this.#nurbsPreviewGroup);
    this.#bounds = null;
    this.#nurbsBounds = null;
  }

  dispose(): void {
    this.clearAll();
  }
}
