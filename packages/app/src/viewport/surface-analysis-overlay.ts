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
import type { BoundingBox, Vec3 } from '@sjcad/kernel';
import { createPullArrowGroup } from './preview-geometry.js';

export type SurfaceAnalysisMode = 'zebra' | 'curvature' | 'comb' | 'draft' | 'deviation';
export type CurvatureMetricChannel = 'gaussian' | 'mean' | 'kMin' | 'kMax';

export interface SurfaceAnalysisOverlayPayload {
  readonly mode: SurfaceAnalysisMode;
  /** Optional base mesh (positions + normals + indices) for Zebra / Curvature / Draft / Deviation shading. */
  readonly positions?: Float32Array | undefined;
  readonly normals?: Float32Array | undefined;
  readonly indices?: Uint32Array | undefined;
  /** Per-vertex RGB colors in `[0, 1]^3` matching `positions.length`. */
  readonly colors?: Float32Array | undefined;
  /** Optional 3D curvature comb quill segments (`[x0,y0,z0, x1,y1,z1, ...]`). */
  readonly combQuillSegments?: Float32Array | undefined;
  /** Optional 3D curvature comb outer tip envelope (`[x0,y0,z0, ...]`). */
  readonly combEnvelopePoints?: Float32Array | undefined;
  /** Optional 3D sample point markers + colors (for Curvature / Draft / Deviation point clouds). */
  readonly samplePoints?: Float32Array | undefined;
  readonly samplePointColors?: Float32Array | undefined;
  /** Optional `OR-03` pull direction arrow for Draft-Angle Map. */
  readonly pullDirection?: Vec3 | undefined;
  /** Optional undercut marker positions (`[x,y,z, ...]`). */
  readonly undercutPoints?: Float32Array | undefined;
  readonly boundingBox?: BoundingBox | null | undefined;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** High-contrast Zebra reflection stripe color (`0` = charcoal, `1` = crisp ivory). */
export function zebraIntensityToRgb(intensity: number): readonly [number, number, number] {
  const s = clamp01(intensity);
  const v = s >= 0.5 ? 0.96 : 0.09;
  return [v, v, v];
}

/** Diverging blue -> cyan -> emerald -> amber -> crimson colormap for signed curvature / deviation. */
export function divergingScalarToRgb(
  value: number,
  maxAbs: number,
): readonly [number, number, number] {
  const safeMax = Number.isFinite(maxAbs) && maxAbs > 1e-9 ? maxAbs : 1;
  const safeVal = Number.isFinite(value) ? value : 0;
  const t = Math.max(-1, Math.min(1, safeVal / safeMax));
  if (t <= -0.5) {
    const u = (t + 1) / 0.5;
    return [lerp(0.14, 0.08, u), lerp(0.38, 0.72, u), lerp(0.94, 0.88, u)];
  }
  if (t < 0) {
    const u = (t + 0.5) / 0.5;
    return [lerp(0.08, 0.14, u), lerp(0.72, 0.78, u), lerp(0.88, 0.42, u)];
  }
  if (t <= 0.5) {
    const u = t / 0.5;
    return [lerp(0.14, 0.96, u), lerp(0.78, 0.64, u), lerp(0.42, 0.06, u)];
  }
  const u = (t - 0.5) / 0.5;
  return [lerp(0.96, 0.94, u), lerp(0.64, 0.24, u), lerp(0.06, 0.24, u)];
}

/** 3-zone `OR-03` Draft-Angle classification RGB (`positive` green, `neutral` amber, `undercut` red). */
export function draftZoneToRgb(
  zone: 'positive' | 'neutral' | 'undercut',
): readonly [number, number, number] {
  switch (zone) {
    case 'positive':
      return [0.16, 0.82, 0.42];
    case 'neutral':
      return [0.96, 0.70, 0.10];
    case 'undercut':
      return [0.94, 0.22, 0.24];
  }
}

function disposeGroupChildren(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0]!;
    group.remove(child);
    child.traverse((obj) => {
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

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mesh.positions), 3));
    geom.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(mesh.normals), 3));
    geom.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.indices), 1));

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

    // 1. Vertex-colored analysis surface mesh (Zebra, Curvature, Draft, Deviation)
    if (
      payload.positions !== undefined &&
      payload.normals !== undefined &&
      payload.indices !== undefined &&
      payload.colors !== undefined &&
      payload.positions.length >= 9 &&
      payload.indices.length >= 3
    ) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(payload.positions), 3));
      geom.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(payload.normals), 3));
      geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(payload.colors), 3));
      geom.setIndex(new THREE.BufferAttribute(new Uint32Array(payload.indices), 1));

      const isZebra = payload.mode === 'zebra';
      const mat = isZebra
        ? new THREE.MeshBasicMaterial({
            vertexColors: true,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -1.5,
            polygonOffsetUnits: -1.5,
          })
        : new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.5,
            metalness: 0.05,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -1.5,
            polygonOffsetUnits: -1.5,
          });
      const overlayMesh = new THREE.Mesh(geom, mat);
      overlayMesh.renderOrder = 6;
      this.#analysisGroup.add(overlayMesh);
    }

    // 2. 3D Curvature Comb quills + outer tip envelope
    if (payload.combQuillSegments !== undefined && payload.combQuillSegments.length >= 6) {
      const quillGeom = new THREE.BufferGeometry();
      quillGeom.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(payload.combQuillSegments), 3),
      );
      const quillMat = new THREE.LineBasicMaterial({
        color: '#facc15',
        depthTest: false,
      });
      const quills = new THREE.LineSegments(quillGeom, quillMat);
      quills.renderOrder = 9;
      this.#analysisGroup.add(quills);
    }
    if (payload.combEnvelopePoints !== undefined && payload.combEnvelopePoints.length >= 6) {
      const envGeom = new THREE.BufferGeometry();
      envGeom.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(payload.combEnvelopePoints), 3),
      );
      const envMat = new THREE.LineBasicMaterial({
        color: '#f97316',
        depthTest: false,
      });
      const envelope = new THREE.Line(envGeom, envMat);
      envelope.renderOrder = 10;
      this.#analysisGroup.add(envelope);
    }

    // 3. Optional colored sample markers (curvature / deviation / draft samples)
    if (
      payload.samplePoints !== undefined &&
      payload.samplePointColors !== undefined &&
      payload.samplePoints.length >= 3
    ) {
      const ptsGeom = new THREE.BufferGeometry();
      ptsGeom.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(payload.samplePoints), 3),
      );
      ptsGeom.setAttribute(
        'color',
        new THREE.BufferAttribute(new Float32Array(payload.samplePointColors), 3),
      );
      const ptsMat = new THREE.PointsMaterial({
        size: 6,
        sizeAttenuation: false,
        vertexColors: true,
        depthTest: false,
      });
      const points = new THREE.Points(ptsGeom, ptsMat);
      points.renderOrder = 8;
      this.#analysisGroup.add(points);
    }

    // 4. Undercut highlight markers (OR-03)
    if (payload.undercutPoints !== undefined && payload.undercutPoints.length >= 3) {
      const ucGeom = new THREE.BufferGeometry();
      ucGeom.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(payload.undercutPoints), 3),
      );
      const ucMat = new THREE.PointsMaterial({
        color: '#ff2d55',
        size: 8,
        sizeAttenuation: false,
        depthTest: false,
      });
      const ucPoints = new THREE.Points(ucGeom, ucMat);
      ucPoints.renderOrder = 11;
      this.#analysisGroup.add(ucPoints);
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
        const arrow = createPullArrowGroup(dir, center, span, 0x38bdf8, span * 0.28, span * 0.14);
        arrow.renderOrder = 12;
        this.#analysisGroup.add(arrow);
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
