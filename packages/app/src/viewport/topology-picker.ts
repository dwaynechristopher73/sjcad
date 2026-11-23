import * as THREE from 'three';
import type {
  EdgeDescriptor,
  FaceDescriptor,
  TopoEdgeSelector,
  TopoFaceSelector,
  Vec3,
} from '@sjcad/kernel';

/**
 * Edge descriptor extended with optional curve polyline sample points provided by
 * `INSPECT_EDGES` (`getFeatureEdges(id, { includeSamples: true })`).
 */
export type InspectableEdgeDescriptor = EdgeDescriptor & {
  readonly samplePoints?: readonly Vec3[] | undefined;
};

/** Default screen-space hit tolerance in CSS pixels for 3D edge picking. */
export const DEFAULT_EDGE_HIT_TOLERANCE_PX = 11;

/**
 * Distance bucket (CSS px) within which closer camera depth (smaller NDC z)
 * overrides minor screen-space distance differences so front edges win over back edges.
 */
const DEPTH_TIE_BUCKET_PX = 3.0;

const MIN_PICKABLE_EDGE_LENGTH = 1e-6;

const PICKABLE_EDGE_COLOR = '#93c5fd';
const HOVER_HIGHLIGHT_COLOR = '#38bdf8';
const SELECTED_HIGHLIGHT_COLOR = '#fbbf24';
const FAULTY_HIGHLIGHT_COLOR = '#f87171';

/** Pure predicate filtering out degenerate or seam B-Rep edges. */
export function isPickableEdge(edge: EdgeDescriptor): boolean {
  return !edge.isSeam && Number.isFinite(edge.length) && edge.length > MIN_PICKABLE_EDGE_LENGTH;
}

/** Build a persistent `TopoEdgeSelector` from an inspected `EdgeDescriptor`. */
export function edgeDescriptorToSelector(edge: EdgeDescriptor): TopoEdgeSelector {
  return {
    topoTag: edge.topoTag,
    edgeIndex: edge.edgeIndex,
    midPointHint: [edge.midPoint[0], edge.midPoint[1], edge.midPoint[2]],
    tangentHint: [edge.tangent[0], edge.tangent[1], edge.tangent[2]],
    lengthHint: edge.length,
  };
}

/** Build a persistent `TopoFaceSelector` from an inspected `FaceDescriptor`. */
export function faceDescriptorToSelector(face: FaceDescriptor): TopoFaceSelector {
  return {
    topoTag: face.topoTag,
    faceIndex: face.faceIndex,
    normalHint: [face.normal[0], face.normal[1], face.normal[2]],
    centroidHint: [face.centroid[0], face.centroid[1], face.centroid[2]],
    areaHint: face.area,
  };
}

/**
 * Return the 3D world-space polyline for a pickable edge, using `samplePoints` when
 * available (`>= 2` points) and falling back to a tangent segment centered on `midPoint`.
 */
export function getEdgePolyline(edge: InspectableEdgeDescriptor): readonly Vec3[] {
  if (edge.samplePoints !== undefined && edge.samplePoints.length >= 2) {
    return edge.samplePoints;
  }
  const [mx, my, mz] = edge.midPoint;
  const [txRaw, tyRaw, tzRaw] = edge.tangent;
  const tLen = Math.hypot(txRaw, tyRaw, tzRaw);
  const tx = tLen > 1e-12 ? txRaw / tLen : 1;
  const ty = tLen > 1e-12 ? tyRaw / tLen : 0;
  const tz = tLen > 1e-12 ? tzRaw / tLen : 0;
  const halfLen = Math.max(edge.length, MIN_PICKABLE_EDGE_LENGTH) * 0.5;
  return [
    [mx - tx * halfLen, my - ty * halfLen, mz - tz * halfLen],
    [mx + tx * halfLen, my + ty * halfLen, mz + tz * halfLen],
  ];
}

interface EdgeLineLayerOptions {
  readonly name: string;
  readonly color: string;
  readonly opacity: number;
  readonly depthTest: boolean;
  readonly renderOrder: number;
}

/**
 * Pooled dynamic `THREE.LineSegments` layer for crisp 3D B-Rep edge overlays
 * without per-hover geometry/material allocations.
 */
class PooledEdgeLineLayer {
  readonly lineSegments: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  #positions = new Float32Array(256 * 3);

  constructor(options: EdgeLineLayerOptions) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.#positions, 3));
    geometry.setDrawRange(0, 0);

    const material = new THREE.LineBasicMaterial({
      color: options.color,
      opacity: options.opacity,
      transparent: options.opacity < 1,
      depthTest: options.depthTest,
      depthWrite: false,
    });

    this.lineSegments = new THREE.LineSegments(geometry, material);
    this.lineSegments.name = options.name;
    this.lineSegments.visible = false;
    this.lineSegments.renderOrder = options.renderOrder;
    this.lineSegments.frustumCulled = false;
  }

  setEdges(edges: readonly InspectableEdgeDescriptor[]): void {
    let totalSegments = 0;
    const polylines: (readonly Vec3[])[] = [];
    for (const edge of edges) {
      if (!isPickableEdge(edge)) {
        continue;
      }
      const pts = getEdgePolyline(edge);
      if (pts.length >= 2) {
        polylines.push(pts);
        totalSegments += pts.length - 1;
      }
    }

    if (totalSegments === 0) {
      this.clear();
      return;
    }

    const vertexCount = totalSegments * 2;
    const neededFloats = vertexCount * 3;
    if (this.#positions.length < neededFloats) {
      let nextSize = this.#positions.length;
      while (nextSize < neededFloats) {
        nextSize *= 2;
      }
      this.#positions = new Float32Array(nextSize);
      this.lineSegments.geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(this.#positions, 3),
      );
    }

    let cursor = 0;
    for (const pts of polylines) {
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        this.#positions[cursor++] = a[0];
        this.#positions[cursor++] = a[1];
        this.#positions[cursor++] = a[2];
        this.#positions[cursor++] = b[0];
        this.#positions[cursor++] = b[1];
        this.#positions[cursor++] = b[2];
      }
    }

    const posAttr = this.lineSegments.geometry.getAttribute('position');
    if (posAttr instanceof THREE.BufferAttribute) {
      posAttr.needsUpdate = true;
    }
    this.lineSegments.geometry.setDrawRange(0, vertexCount);
    this.lineSegments.visible = true;
  }

  clear(): void {
    this.lineSegments.geometry.setDrawRange(0, 0);
    this.lineSegments.visible = false;
  }

  dispose(): void {
    this.clear();
    this.lineSegments.geometry.dispose();
    this.lineSegments.material.dispose();
  }
}

interface FaceHighlightLayerOptions {
  readonly name: string;
  readonly color: string;
  readonly opacity: number;
  readonly renderOrder: number;
  readonly polygonOffsetFactor: number;
  readonly polygonOffsetUnits: number;
}

/**
 * Pooled translucent `THREE.Mesh` overlay sharing a target solid body's `position`/`normal`
 * attributes with a growable index buffer built from `faceGroups` `[triStart, triCount, faceIndex]` slices.
 */
class PooledFaceHighlightLayer {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  #indexBuffer = new Uint32Array(256);

  constructor(options: FaceHighlightLayerOptions) {
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(new THREE.BufferAttribute(this.#indexBuffer, 1));
    geometry.setDrawRange(0, 0);

    const material = new THREE.MeshBasicMaterial({
      color: options.color,
      opacity: options.opacity,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: options.polygonOffsetFactor,
      polygonOffsetUnits: options.polygonOffsetUnits,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = options.name;
    this.mesh.visible = false;
    this.mesh.renderOrder = options.renderOrder;
    this.mesh.frustumCulled = false;
  }

  setFaces(
    sourceGeometry: THREE.BufferGeometry,
    faceGroups: Int32Array,
    targetFaceIndices: ReadonlySet<number>,
  ): void {
    if (targetFaceIndices.size === 0) {
      this.clear();
      return;
    }

    const srcIndex = sourceGeometry.getIndex();
    const posAttr = sourceGeometry.getAttribute('position');
    const normAttr = sourceGeometry.getAttribute('normal');
    if (srcIndex === null || posAttr === undefined || normAttr === undefined) {
      this.clear();
      return;
    }

    const groupCount = Math.floor(faceGroups.length / 3);
    let neededIndices = 0;
    for (let i = 0; i < groupCount; i++) {
      const base = i * 3;
      const faceIndex = faceGroups[base + 2]!;
      if (targetFaceIndices.has(faceIndex)) {
        const triCount = faceGroups[base + 1]!;
        if (triCount > 0) {
          neededIndices += triCount * 3;
        }
      }
    }

    if (neededIndices <= 0) {
      this.clear();
      return;
    }

    if (this.#indexBuffer.length < neededIndices) {
      let nextSize = this.#indexBuffer.length;
      while (nextSize < neededIndices) {
        nextSize *= 2;
      }
      this.#indexBuffer = new Uint32Array(nextSize);
      this.mesh.geometry.setIndex(new THREE.BufferAttribute(this.#indexBuffer, 1));
    }

    const srcArray = srcIndex.array as Uint32Array | Uint16Array;
    let writeOffset = 0;
    for (let i = 0; i < groupCount; i++) {
      const base = i * 3;
      const faceIndex = faceGroups[base + 2]!;
      if (!targetFaceIndices.has(faceIndex)) {
        continue;
      }
      const triStart = faceGroups[base]!;
      const triCount = faceGroups[base + 1]!;
      if (triCount <= 0) {
        continue;
      }
      const startIndex = triStart * 3;
      const count = triCount * 3;
      for (let k = 0; k < count; k++) {
        this.#indexBuffer[writeOffset++] = srcArray[startIndex + k] ?? 0;
      }
    }

    const geom = this.mesh.geometry;
    geom.setAttribute('position', posAttr);
    geom.setAttribute('normal', normAttr);
    const hlIndex = geom.getIndex();
    if (hlIndex !== null) {
      hlIndex.needsUpdate = true;
    }
    geom.setDrawRange(0, writeOffset);
    this.mesh.visible = writeOffset > 0;
  }

  clear(): void {
    this.mesh.geometry.setDrawRange(0, 0);
    this.mesh.visible = false;
  }

  clearGeometryAttributes(): void {
    this.clear();
    this.mesh.geometry.deleteAttribute('position');
    this.mesh.geometry.deleteAttribute('normal');
  }

  dispose(): void {
    this.clearGeometryAttributes();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

interface EdgeHitCandidate {
  readonly edge: InspectableEdgeDescriptor;
  readonly distPx: number;
  readonly ndcZ: number;
}

/**
 * Unified 3D topology overlay and screen-space hit-testing controller for:
 * - Pickable B-Rep edge lines + hover (`#38bdf8`), multi-selected (`#fbbf24`), and faulty (`#f87171`) highlights.
 * - Multi-face selection (`#fbbf24`) and single-face hover (`#38bdf8`) translucent overlays.
 * - Camera-projected screen-space polyline hit-testing with depth tie-breaking.
 */
export class TopologyPickerController {
  readonly root = new THREE.Group();

  readonly #baseEdgeLayer: PooledEdgeLineLayer;
  readonly #selectedEdgeLayer: PooledEdgeLineLayer;
  readonly #faultyEdgeLayer: PooledEdgeLineLayer;
  readonly #hoverEdgeLayer: PooledEdgeLineLayer;

  readonly #selectedFacesLayer: PooledFaceHighlightLayer;
  readonly #hoverFaceLayer: PooledFaceHighlightLayer;

  // Scratch vectors to avoid per-segment allocations during hit-testing
  readonly #tmpA = new THREE.Vector3();
  readonly #tmpB = new THREE.Vector3();

  constructor() {
    this.root.name = 'topology-picker-overlays';

    // Base pickable edges: depth-tested against solid mesh (which uses polygonOffset +1/+1)
    this.#baseEdgeLayer = new PooledEdgeLineLayer({
      name: 'topology-pickable-edges',
      color: PICKABLE_EDGE_COLOR,
      opacity: 0.65,
      depthTest: true,
      renderOrder: 6,
    });

    // Selected, faulty, and hover edges render with depthTest: false and high renderOrder
    // so picked/offending/hovered contours stay unmistakably visible over solid geometry.
    this.#selectedEdgeLayer = new PooledEdgeLineLayer({
      name: 'topology-selected-edges',
      color: SELECTED_HIGHLIGHT_COLOR,
      opacity: 1,
      depthTest: false,
      renderOrder: 8,
    });
    this.#faultyEdgeLayer = new PooledEdgeLineLayer({
      name: 'topology-faulty-edges',
      color: FAULTY_HIGHLIGHT_COLOR,
      opacity: 1,
      depthTest: false,
      renderOrder: 9,
    });
    this.#hoverEdgeLayer = new PooledEdgeLineLayer({
      name: 'topology-hover-edge',
      color: HOVER_HIGHLIGHT_COLOR,
      opacity: 1,
      depthTest: false,
      renderOrder: 10,
    });

    this.#selectedFacesLayer = new PooledFaceHighlightLayer({
      name: 'topology-selected-faces',
      color: SELECTED_HIGHLIGHT_COLOR,
      opacity: 0.34,
      renderOrder: 6,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.#hoverFaceLayer = new PooledFaceHighlightLayer({
      name: 'topology-hover-face',
      color: HOVER_HIGHLIGHT_COLOR,
      opacity: 0.32,
      renderOrder: 7,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });

    this.root.add(
      this.#baseEdgeLayer.lineSegments,
      this.#selectedEdgeLayer.lineSegments,
      this.#faultyEdgeLayer.lineSegments,
      this.#hoverEdgeLayer.lineSegments,
      this.#selectedFacesLayer.mesh,
      this.#hoverFaceLayer.mesh,
    );
  }

  /** Update base pickable edges and multi-selected edge highlight layers. */
  setEdgeOverlay(
    edges: readonly InspectableEdgeDescriptor[],
    selectedEdgeIndices: ReadonlySet<number>,
    hoveredEdgeIndex: number | null = null,
  ): void {
    const pickable: InspectableEdgeDescriptor[] = [];
    const selected: InspectableEdgeDescriptor[] = [];
    let hovered: InspectableEdgeDescriptor | null = null;

    for (const edge of edges) {
      if (!isPickableEdge(edge)) {
        continue;
      }
      pickable.push(edge);
      if (selectedEdgeIndices.has(edge.edgeIndex)) {
        selected.push(edge);
      }
      if (hoveredEdgeIndex !== null && edge.edgeIndex === hoveredEdgeIndex) {
        hovered = edge;
      }
    }

    this.#baseEdgeLayer.setEdges(pickable);
    this.#selectedEdgeLayer.setEdges(selected);
    if (hovered !== null) {
      this.#hoverEdgeLayer.setEdges([hovered]);
    } else {
      this.#hoverEdgeLayer.clear();
    }
  }

  /** Update only the hovered edge highlight (`#38bdf8`). */
  setHoveredEdge(edge: InspectableEdgeDescriptor | null): void {
    if (edge !== null && isPickableEdge(edge)) {
      this.#hoverEdgeLayer.setEdges([edge]);
    } else {
      this.#hoverEdgeLayer.clear();
    }
  }

  /** Clear base, selected, and hovered edge pick overlays (faulty highlights are managed independently). */
  clearEdgePickOverlay(): void {
    this.#baseEdgeLayer.clear();
    this.#selectedEdgeLayer.clear();
    this.#hoverEdgeLayer.clear();
  }

  /** Highlight offending edges from a failed Fillet/Chamfer attempt in red (`#f87171`). */
  setFaultyEdges(
    edges: readonly InspectableEdgeDescriptor[],
    faultyEdgeIndices: ReadonlySet<number>,
  ): void {
    if (faultyEdgeIndices.size === 0) {
      this.#faultyEdgeLayer.clear();
      return;
    }
    const faulty: InspectableEdgeDescriptor[] = [];
    for (const edge of edges) {
      if (faultyEdgeIndices.has(edge.edgeIndex) && isPickableEdge(edge)) {
        faulty.push(edge);
      }
    }
    this.#faultyEdgeLayer.setEdges(faulty);
  }

  /** Clear diagnostic faulty-edge highlights. */
  clearFaultyEdges(): void {
    this.#faultyEdgeLayer.clear();
  }

  /** Update multi-selected face overlay (`#fbbf24`) on a target body mesh. */
  setSelectedFaces(
    sourceGeometry: THREE.BufferGeometry | null,
    faceGroups: Int32Array | null,
    selectedFaceIndices: ReadonlySet<number>,
  ): void {
    if (sourceGeometry === null || faceGroups === null || selectedFaceIndices.size === 0) {
      this.#selectedFacesLayer.clear();
      return;
    }
    this.#selectedFacesLayer.setFaces(sourceGeometry, faceGroups, selectedFaceIndices);
  }

  /** Update single hovered face overlay (`#38bdf8`) on a target body mesh. */
  setHoveredFace(
    sourceGeometry: THREE.BufferGeometry | null,
    faceGroups: Int32Array | null,
    hoveredFaceIndex: number | null,
  ): void {
    if (sourceGeometry === null || faceGroups === null || hoveredFaceIndex === null) {
      this.#hoverFaceLayer.clear();
      return;
    }
    this.#hoverFaceLayer.setFaces(sourceGeometry, faceGroups, new Set([hoveredFaceIndex]));
  }

  /** Clear face hover & multi-select overlays without detaching pooled buffers. */
  clearFaceOverlays(): void {
    this.#selectedFacesLayer.clear();
    this.#hoverFaceLayer.clear();
  }

  /**
   * Release shared `position`/`normal` attribute references before disposing body geometries.
   */
  detachBodyAttributes(): void {
    this.#selectedFacesLayer.clearGeometryAttributes();
    this.#hoverFaceLayer.clearGeometryAttributes();
  }

  /**
   * Screen-space polyline hit-testing in CSS pixel coordinates.
   * Projects each pickable edge's 3D polyline segments through `camera` into canvas CSS pixels,
   * computes point-to-segment distance within `tolerancePx`, and tie-breaks near-closest edges
   * by closest camera depth (smallest NDC z) so front edges beat back edges.
   */
  hitTestEdge(
    clientX: number,
    clientY: number,
    canvasRect: DOMRect,
    camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
    edges: readonly InspectableEdgeDescriptor[],
    tolerancePx: number = DEFAULT_EDGE_HIT_TOLERANCE_PX,
  ): InspectableEdgeDescriptor | null {
    const width = canvasRect.width;
    const height = canvasRect.height;
    if (width <= 0 || height <= 0 || edges.length === 0) {
      return null;
    }

    const px = clientX - canvasRect.left;
    const py = clientY - canvasRect.top;

    camera.updateMatrixWorld();
    const viewMatrix = camera.matrixWorldInverse;
    const projMatrix = camera.projectionMatrix;
    const isPerspective = camera instanceof THREE.PerspectiveCamera;
    const nearClipZ = isPerspective ? -(camera.near + 1e-4) : Number.POSITIVE_INFINITY;

    const candidates: EdgeHitCandidate[] = [];
    let minDistPx = Number.POSITIVE_INFINITY;

    for (const edge of edges) {
      if (!isPickableEdge(edge)) {
        continue;
      }
      const pts = getEdgePolyline(edge);
      if (pts.length < 2) {
        continue;
      }

      let edgeBestDist = Number.POSITIVE_INFINITY;
      let edgeBestZ = Number.POSITIVE_INFINITY;

      for (let i = 0; i + 1 < pts.length; i++) {
        const p0 = pts[i]!;
        const p1 = pts[i + 1]!;
        this.#tmpA.set(p0[0], p0[1], p0[2]).applyMatrix4(viewMatrix);
        this.#tmpB.set(p1[0], p1[1], p1[2]).applyMatrix4(viewMatrix);

        if (isPerspective) {
          const aBehind = this.#tmpA.z > nearClipZ;
          const bBehind = this.#tmpB.z > nearClipZ;
          if (aBehind && bBehind) {
            continue;
          }
          if (aBehind) {
            const denom = this.#tmpB.z - this.#tmpA.z;
            if (Math.abs(denom) < 1e-12) {
              continue;
            }
            const alpha = (nearClipZ - this.#tmpA.z) / denom;
            this.#tmpA.lerp(this.#tmpB, alpha);
          } else if (bBehind) {
            const denom = this.#tmpA.z - this.#tmpB.z;
            if (Math.abs(denom) < 1e-12) {
              continue;
            }
            const alpha = (nearClipZ - this.#tmpB.z) / denom;
            this.#tmpB.lerp(this.#tmpA, alpha);
          }
        }

        this.#tmpA.applyMatrix4(projMatrix);
        this.#tmpB.applyMatrix4(projMatrix);

        if (
          !Number.isFinite(this.#tmpA.x) ||
          !Number.isFinite(this.#tmpA.y) ||
          !Number.isFinite(this.#tmpA.z) ||
          !Number.isFinite(this.#tmpB.x) ||
          !Number.isFinite(this.#tmpB.y) ||
          !Number.isFinite(this.#tmpB.z)
        ) {
          continue;
        }
        if (
          (this.#tmpA.z < -1 && this.#tmpB.z < -1) ||
          (this.#tmpA.z > 1 && this.#tmpB.z > 1)
        ) {
          continue;
        }

        const ax = (this.#tmpA.x + 1) * 0.5 * width;
        const ay = (1 - this.#tmpA.y) * 0.5 * height;
        const bx = (this.#tmpB.x + 1) * 0.5 * width;
        const by = (1 - this.#tmpB.y) * 0.5 * height;

        const dx = bx - ax;
        const dy = by - ay;
        const lenSq = dx * dx + dy * dy;
        let t = 0;
        if (lenSq > 1e-9) {
          t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
        }

        const ndcZ = this.#tmpA.z + t * (this.#tmpB.z - this.#tmpA.z);
        if (ndcZ < -1 || ndcZ > 1) {
          continue;
        }

        const cx = ax + t * dx;
        const cy = ay + t * dy;
        const distPx = Math.hypot(px - cx, py - cy);

        if (
          distPx < edgeBestDist - 1e-3 ||
          (Math.abs(distPx - edgeBestDist) <= 1e-3 && ndcZ < edgeBestZ)
        ) {
          edgeBestDist = distPx;
          edgeBestZ = ndcZ;
        }
      }

      if (edgeBestDist <= tolerancePx) {
        candidates.push({ edge, distPx: edgeBestDist, ndcZ: edgeBestZ });
        if (edgeBestDist < minDistPx) {
          minDistPx = edgeBestDist;
        }
      }
    }

    if (candidates.length === 0) {
      return null;
    }

    // Among candidates within DEPTH_TIE_BUCKET_PX of the closest hit, prefer smallest NDC z
    // (closest to camera) so front edges consistently beat occluded back edges.
    const cutoffDist = minDistPx + DEPTH_TIE_BUCKET_PX;
    let winner: EdgeHitCandidate | null = null;
    for (const candidate of candidates) {
      if (candidate.distPx > cutoffDist) {
        continue;
      }
      if (
        winner === null ||
        candidate.ndcZ < winner.ndcZ - 1e-5 ||
        (Math.abs(candidate.ndcZ - winner.ndcZ) <= 1e-5 &&
          (candidate.distPx < winner.distPx - 1e-5 ||
            (Math.abs(candidate.distPx - winner.distPx) <= 1e-5 &&
              candidate.edge.edgeIndex < winner.edge.edgeIndex)))
      ) {
        winner = candidate;
      }
    }

    return winner?.edge ?? null;
  }

  /** Dispose all GPU geometries and materials owned by the topology overlays. */
  dispose(): void {
    this.#baseEdgeLayer.dispose();
    this.#selectedEdgeLayer.dispose();
    this.#faultyEdgeLayer.dispose();
    this.#hoverEdgeLayer.dispose();
    this.#selectedFacesLayer.dispose();
    this.#hoverFaceLayer.dispose();
  }
}
