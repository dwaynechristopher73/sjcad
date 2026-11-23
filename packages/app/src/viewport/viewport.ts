import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  resolveOriginPlaneFrame,
  type BoundingBox,
  type DocumentEvaluation,
  type EvaluatedFeature,
  type FeatureId,
  type PlanarFaceInfo,
  type PrecisionProfileId,
  type SketchPlaneFrame,
  type SketchPlaneRef,
  type Vec3,
} from '@sjcad/kernel';
import {
  computeBoundingFrame,
  computeCameraPose,
  getPresetDirection,
  type CameraPose,
  type CameraPreset,
} from './camera-views.js';
import {
  mapViewportOriginPlaneToKernel,
  ReferenceGeometry,
  type OriginPlaneId,
  type OriginPlaneVisibility,
} from './reference-geometry.js';

export type DisplayMode = 'shaded-edges' | 'wireframe';

export type PreviewPrimitive =
  | { readonly kind: 'box'; readonly width: number; readonly depth: number; readonly height: number; readonly origin: Vec3 }
  | { readonly kind: 'cylinder'; readonly radius: number; readonly height: number; readonly origin: Vec3 }
  | { readonly kind: 'sphere'; readonly radius: number; readonly origin: Vec3 };

export interface WebGlStatus {
  readonly ok: boolean;
  readonly errorCode: number;
  readonly contextLost: boolean;
}

export interface FaceGroupSlice {
  readonly faceIndex: number;
  readonly triStart: number;
  readonly triCount: number;
}

export interface PlanePickHoverInfo {
  readonly kind: 'origin' | 'planarFace' | 'nonPlanar' | 'none';
  readonly label: string;
}

export interface PlanePickCallbacks {
  readonly resolvePlanarFaces: (featureId: FeatureId) => Promise<readonly PlanarFaceInfo[]>;
  readonly onPickPlane: (planeRef: SketchPlaneRef, frame: SketchPlaneFrame) => void;
  readonly onHoverChange?: ((hover: PlanePickHoverInfo) => void) | undefined;
}

export interface SketchScreenPoint {
  /** CSS pixels relative to the viewport canvas top-left (SVG coordinate space). */
  readonly x: number;
  readonly y: number;
  /** Viewport client coordinates (for Playwright / pointer alignment). */
  readonly clientX: number;
  readonly clientY: number;
}

export interface SketchPlaneCoords {
  readonly u: number;
  readonly v: number;
}

export interface SketchBounds2D {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

interface BodyRenderGroup {
  readonly featureId: FeatureId;
  readonly featureName: string;
  readonly solidMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly edgeLines: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
  readonly faceGroups: Int32Array | null;
}

interface Saved3DCameraState {
  readonly position: THREE.Vector3;
  readonly target: THREE.Vector3;
  readonly up: THREE.Vector3;
}

interface SketchProfileFrustumConfig {
  readonly initialHalfH: number;
  readonly minHalfH: number;
  readonly maxHalfH: number;
}

const SKETCH_FRUSTUM_BY_PROFILE: Readonly<Record<PrecisionProfileId, SketchProfileFrustumConfig>> = {
  horology: { initialHalfH: 10, minHalfH: 0.02, maxHalfH: 500 },
  machining: { initialHalfH: 50, minHalfH: 0.1, maxHalfH: 5_000 },
  leather: { initialHalfH: 150, minHalfH: 0.5, maxHalfH: 10_000 },
};

const UNSELECTED_COLOR = new THREE.Color('#4ea1ff');
const SELECTED_COLOR = new THREE.Color('#78bfff');
const UNSELECTED_EDGE_COLOR = new THREE.Color('#cbe4ff');
const SELECTED_EDGE_COLOR = new THREE.Color('#fbbf24');

/**
 * O(log F) binary search on monotonic [triStart, triCount, faceIndex] triples
 * mapping a Three.js Raycaster triangle index back to its canonical OCCT face index.
 */
export function lookupFaceGroup(
  faceGroups: Int32Array,
  hitTriangleIndex: number,
): FaceGroupSlice | null {
  const count = Math.floor(faceGroups.length / 3);
  let lo = 0;
  let hi = count - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const base = mid * 3;
    const triStart = faceGroups[base]!;
    const triCount = faceGroups[base + 1]!;
    if (hitTriangleIndex < triStart) {
      hi = mid - 1;
    } else if (hitTriangleIndex >= triStart + triCount) {
      lo = mid + 1;
    } else {
      return {
        triStart,
        triCount,
        faceIndex: faceGroups[base + 2]!,
      };
    }
  }
  // Defensive linear fallback in case any future mesh emits non-monotonic groups.
  for (let i = 0; i < count; i++) {
    const base = i * 3;
    const triStart = faceGroups[base]!;
    const triCount = faceGroups[base + 1]!;
    if (hitTriangleIndex >= triStart && hitTriangleIndex < triStart + triCount) {
      return {
        triStart,
        triCount,
        faceIndex: faceGroups[base + 2]!,
      };
    }
  }
  return null;
}

/**
 * Z-up multi-body Three.js WebGL CAD viewport with dual Perspective/Orthographic cameras,
 * planar-face & origin-plane picking, normal-to-sketch alignment, ViewCube sync, and ghost preview.
 */
export class CadViewport {
  readonly #canvas: HTMLCanvasElement;
  readonly #renderer: THREE.WebGLRenderer;
  readonly #scene: THREE.Scene;
  readonly #perspectiveCamera: THREE.PerspectiveCamera;
  readonly #orthoCamera: THREE.OrthographicCamera;
  #activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  readonly #controls: OrbitControls;
  #sketchControls: OrbitControls;
  readonly #reference: ReferenceGeometry;
  readonly #bodiesGroup = new THREE.Group();
  readonly #bodies = new Map<FeatureId, BodyRenderGroup>();
  readonly #raycaster = new THREE.Raycaster();
  readonly #resizeObserver: ResizeObserver;
  readonly #onContextLost: (event: Event) => void;
  readonly #onControlsChange: () => void;
  readonly #onSketchControlsChange: () => void;
  readonly #onPointerDown: (event: PointerEvent) => void;
  readonly #onPointerMove: (event: PointerEvent) => void;
  readonly #onPointerUp: (event: PointerEvent) => void;
  readonly #onPointerLeave: () => void;

  // Pooled planar-face hover highlight mesh (zero per-frame mesh/material allocation)
  readonly #faceHighlightMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  #faceHighlightIndexBuffer = new Uint32Array(256);

  // Lazy per-revision planar face cache (invalidated whenever DocumentEvaluation updates)
  readonly #planarFacesPromises = new Map<FeatureId, Promise<readonly PlanarFaceInfo[]>>();
  readonly #planarFacesByFeature = new Map<FeatureId, Map<number, PlanarFaceInfo>>();
  #evaluationRevision = 0;

  // Plane/Face Pick Mode state
  #planePickCallbacks: PlanePickCallbacks | null = null;
  #lastHoverKey = '';
  #pendingHoverFace: {
    readonly featureId: FeatureId;
    readonly faceIndex: number;
    readonly triStart: number;
    readonly triCount: number;
  } | null = null;

  // Sketch Mode dual-camera state
  #sketchModeActive = false;
  #activeSketchFrame: SketchPlaneFrame | null = null;
  #activeSketchProfileId: PrecisionProfileId = 'machining';
  #sketchBaseHalfH = 50;
  #saved3DCamera: Saved3DCameraState | null = null;
  #sketchViewChangeListener: (() => void) | null = null;

  // Reusable math scratch vectors to avoid per-frame allocations
  readonly #tmpVecA = new THREE.Vector3();
  readonly #tmpVecB = new THREE.Vector3();
  readonly #tmpVecC = new THREE.Vector3();
  readonly #tmpPlane = new THREE.Plane();
  readonly #tmpNdc = new THREE.Vector2();

  #previewGroup: THREE.Group | null = null;
  #cameraChangeListener: ((pose: CameraPose) => void) | null = null;
  #featureSelectListener: ((featureId: FeatureId | null) => void) | null = null;
  #selectedFeatureId: FeatureId | null = null;
  #displayMode: DisplayMode = 'shaded-edges';
  #lastBoundingBox: BoundingBox | null = null;
  #hasFramedInitially = false;
  #contextLost = false;
  #lastWebGlError = 0;
  #pointerDownPos: { readonly x: number; readonly y: number } | null = null;
  #rafId: number | null = null;
  #disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;

    this.#renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.#renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.#scene = new THREE.Scene();
    this.#scene.background = new THREE.Color('#13171e');

    this.#perspectiveCamera = new THREE.PerspectiveCamera(38, 1, 0.1, 20_000);
    // Align Three.js camera with OCCT native Z-up right-handed coordinates BEFORE OrbitControls.
    this.#perspectiveCamera.up.set(0, 0, 1);
    this.#perspectiveCamera.position.set(85, -85, 72);

    this.#orthoCamera = new THREE.OrthographicCamera(-50, 50, 50, -50, -5_000, 5_000);
    this.#orthoCamera.up.set(0, 1, 0);
    this.#orthoCamera.position.set(0, 0, 200);
    this.#activeCamera = this.#perspectiveCamera;

    const hemiLight = new THREE.HemisphereLight('#f2f6ff', '#283244', 1.05);
    hemiLight.position.set(0, 0, 200);
    this.#scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.45);
    keyLight.position.set(110, -90, 140);
    this.#scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#9ec4ff', 0.65);
    fillLight.position.set(-100, 110, 60);
    this.#scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#6b85b3', 0.4);
    rimLight.position.set(0, 120, -90);
    this.#scene.add(rimLight);

    this.#reference = new ReferenceGeometry();
    this.#scene.add(this.#reference.root);

    this.#bodiesGroup.name = 'cad-solid-bodies';
    this.#scene.add(this.#bodiesGroup);

    // Pooled face highlight overlay mesh
    const highlightGeom = new THREE.BufferGeometry();
    highlightGeom.setIndex(new THREE.BufferAttribute(this.#faceHighlightIndexBuffer, 1));
    highlightGeom.setDrawRange(0, 0);
    const highlightMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      opacity: 0.3,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.#faceHighlightMesh = new THREE.Mesh(highlightGeom, highlightMat);
    this.#faceHighlightMesh.name = 'planar-face-hover-highlight';
    this.#faceHighlightMesh.visible = false;
    this.#faceHighlightMesh.renderOrder = 5;
    this.#faceHighlightMesh.frustumCulled = false;
    this.#scene.add(this.#faceHighlightMesh);

    this.#controls = new OrbitControls(this.#perspectiveCamera, canvas);
    this.#controls.enableDamping = true;
    this.#controls.dampingFactor = 0.12;
    this.#controls.screenSpacePanning = true;
    this.#controls.minDistance = 2;
    this.#controls.maxDistance = 5_000;

    this.#onControlsChange = () => {
      if (this.#sketchModeActive) {
        return;
      }
      this.render();
      this.#notifyCameraChange();
      this.#scheduleDampingTick();
    };
    this.#controls.addEventListener('change', this.#onControlsChange);

    this.#onSketchControlsChange = () => {
      if (!this.#sketchModeActive) {
        return;
      }
      this.render();
      this.#notifyCameraChange();
      this.#notifySketchViewChange();
    };
    this.#sketchControls = this.#createSketchControls(new THREE.Vector3(0, 0, 0), false);

    this.#onPointerDown = (event: PointerEvent) => {
      if (this.#sketchModeActive) {
        return;
      }
      if (event.button !== 0) {
        this.#pointerDownPos = null;
        return;
      }
      this.#pointerDownPos = { x: event.clientX, y: event.clientY };
    };
    this.#onPointerMove = (event: PointerEvent) => {
      if (this.#planePickCallbacks !== null && !this.#sketchModeActive) {
        this.#handlePlanePickHover(event.clientX, event.clientY);
      }
    };
    this.#onPointerLeave = () => {
      if (this.#planePickCallbacks !== null) {
        this.#clearPlanePickHighlight();
        this.#emitPlaneHover({ kind: 'none', label: 'Select a planar face or Origin plane' });
      }
    };
    this.#onPointerUp = (event: PointerEvent) => {
      if (this.#sketchModeActive) {
        return;
      }
      if (event.button !== 0 || this.#pointerDownPos === null) {
        return;
      }
      const dx = event.clientX - this.#pointerDownPos.x;
      const dy = event.clientY - this.#pointerDownPos.y;
      this.#pointerDownPos = null;
      if (Math.hypot(dx, dy) > 4) {
        return;
      }
      if (this.#planePickCallbacks !== null) {
        void this.#handlePlanePickClick(event.clientX, event.clientY);
        return;
      }
      this.#pickFeatureAt(event.clientX, event.clientY);
    };
    canvas.addEventListener('pointerdown', this.#onPointerDown);
    canvas.addEventListener('pointermove', this.#onPointerMove);
    canvas.addEventListener('pointerup', this.#onPointerUp);
    canvas.addEventListener('pointerleave', this.#onPointerLeave);

    this.#onContextLost = (event: Event) => {
      event.preventDefault();
      this.#contextLost = true;
    };
    canvas.addEventListener('webglcontextlost', this.#onContextLost);

    this.#resizeObserver = new ResizeObserver(() => {
      this.#resize();
      this.render();
      if (this.#sketchModeActive) {
        this.#notifySketchViewChange();
      }
    });
    this.#resizeObserver.observe(canvas);

    this.#resize();
    this.#controls.update();
    this.render();
  }

  #createSketchControls(target: THREE.Vector3, enabled: boolean): OrbitControls {
    const controls = new OrbitControls(this.#orthoCamera, this.#canvas);
    controls.enableRotate = false;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.screenSpacePanning = true;
    controls.enableDamping = false;
    controls.mouseButtons = {
      LEFT: null as unknown as THREE.MOUSE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.PAN,
    };
    controls.target.copy(target);
    controls.enabled = enabled;
    controls.addEventListener('change', this.#onSketchControlsChange);
    return controls;
  }

  #rebuildSketchControls(target: THREE.Vector3, enabled: boolean): void {
    this.#sketchControls.removeEventListener('change', this.#onSketchControlsChange);
    this.#sketchControls.dispose();
    this.#sketchControls = this.#createSketchControls(target, enabled);
    const config = SKETCH_FRUSTUM_BY_PROFILE[this.#activeSketchProfileId];
    this.#sketchControls.minZoom = this.#sketchBaseHalfH / config.maxHalfH;
    this.#sketchControls.maxZoom = this.#sketchBaseHalfH / config.minHalfH;
    this.#sketchControls.update();
  }

  #scheduleDampingTick(): void {
    if (this.#disposed || this.#rafId !== null || this.#sketchModeActive) {
      return;
    }
    this.#rafId = window.requestAnimationFrame(() => {
      this.#rafId = null;
      if (this.#disposed || this.#sketchModeActive) {
        return;
      }
      const moved = this.#controls.update();
      if (moved) {
        this.render();
        this.#notifyCameraChange();
        this.#scheduleDampingTick();
      }
    });
  }

  #cancelDampingTick(): void {
    if (this.#rafId !== null) {
      window.cancelAnimationFrame(this.#rafId);
      this.#rafId = null;
    }
  }

  #resize(): void {
    const width = Math.max(1, Math.floor(this.#canvas.clientWidth || window.innerWidth));
    const height = Math.max(1, Math.floor(this.#canvas.clientHeight || window.innerHeight));
    const aspect = width / height;
    this.#renderer.setSize(width, height, false);

    this.#perspectiveCamera.aspect = aspect;
    this.#perspectiveCamera.updateProjectionMatrix();

    this.#orthoCamera.left = -this.#sketchBaseHalfH * aspect;
    this.#orthoCamera.right = this.#sketchBaseHalfH * aspect;
    this.#orthoCamera.top = this.#sketchBaseHalfH;
    this.#orthoCamera.bottom = -this.#sketchBaseHalfH;
    this.#orthoCamera.updateProjectionMatrix();
  }

  #notifyCameraChange(): void {
    if (this.#cameraChangeListener !== null) {
      this.#cameraChangeListener(this.getCameraPose());
    }
  }

  #notifySketchViewChange(): void {
    if (this.#sketchViewChangeListener !== null) {
      this.#sketchViewChangeListener();
    }
  }

  #emitPlaneHover(info: PlanePickHoverInfo): void {
    const key = `${info.kind}|${info.label}`;
    if (key === this.#lastHoverKey) {
      return;
    }
    this.#lastHoverKey = key;
    this.#planePickCallbacks?.onHoverChange?.(info);
  }

  #ensurePlanarFacesLoaded(featureId: FeatureId): Promise<readonly PlanarFaceInfo[]> | null {
    const callbacks = this.#planePickCallbacks;
    if (callbacks === null) {
      return null;
    }
    const existing = this.#planarFacesPromises.get(featureId);
    if (existing !== undefined) {
      return existing;
    }
    const revision = this.#evaluationRevision;
    const promise = callbacks.resolvePlanarFaces(featureId).then((faces) => {
      if (revision === this.#evaluationRevision) {
        const lookup = new Map<number, PlanarFaceInfo>();
        for (const face of faces) {
          lookup.set(face.faceIndex, face);
        }
        this.#planarFacesByFeature.set(featureId, lookup);
      }
      return faces;
    });
    this.#planarFacesPromises.set(featureId, promise);
    return promise;
  }

  #clearPlanePickHighlight(): void {
    this.#pendingHoverFace = null;
    this.#faceHighlightMesh.visible = false;
    this.#reference.setHoveredOriginPlane(null);
    this.#canvas.style.cursor = this.#planePickCallbacks !== null ? 'crosshair' : '';
    this.render();
  }

  #showFaceHighlight(body: BodyRenderGroup, triStart: number, triCount: number): void {
    const indexAttr = body.solidMesh.geometry.getIndex();
    const posAttr = body.solidMesh.geometry.getAttribute('position');
    const normAttr = body.solidMesh.geometry.getAttribute('normal');
    if (indexAttr === null || posAttr === undefined || normAttr === undefined) {
      return;
    }
    const needed = triCount * 3;
    if (needed <= 0) {
      return;
    }

    const srcArray = indexAttr.array as Uint32Array | Uint16Array;
    if (this.#faceHighlightIndexBuffer.length < needed) {
      let nextSize = this.#faceHighlightIndexBuffer.length;
      while (nextSize < needed) {
        nextSize *= 2;
      }
      this.#faceHighlightIndexBuffer = new Uint32Array(nextSize);
      this.#faceHighlightMesh.geometry.setIndex(
        new THREE.BufferAttribute(this.#faceHighlightIndexBuffer, 1),
      );
    }

    const startOffset = triStart * 3;
    for (let i = 0; i < needed; i++) {
      this.#faceHighlightIndexBuffer[i] = srcArray[startOffset + i] ?? 0;
    }

    const geom = this.#faceHighlightMesh.geometry;
    geom.setAttribute('position', posAttr);
    geom.setAttribute('normal', normAttr);
    const hlIndex = geom.getIndex();
    if (hlIndex !== null) {
      hlIndex.needsUpdate = true;
    }
    geom.setDrawRange(0, needed);
    this.#faceHighlightMesh.visible = true;
    this.#reference.setHoveredOriginPlane(null);
    this.render();
  }

  #raycastPlanePick(clientX: number, clientY: number):
    | { readonly kind: 'solid'; readonly body: BodyRenderGroup; readonly slice: FaceGroupSlice }
    | { readonly kind: 'origin'; readonly originPlaneId: OriginPlaneId }
    | null {
    const rect = this.#canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    this.#tmpNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.#raycaster.setFromCamera(this.#tmpNdc, this.#activeCamera);

    const solidTargets: THREE.Object3D[] = [];
    for (const body of this.#bodies.values()) {
      solidTargets.push(body.solidMesh);
    }

    // Prioritize solid faces over transparent Origin planes so huge reference planes
    // never block picking faces on solid bodies in Plane/Face Pick Mode.
    const solidHits = this.#raycaster.intersectObjects(solidTargets, false);
    for (const hit of solidHits) {
      const featureId = hit.object.userData['featureId'] as FeatureId | undefined;
      if (featureId !== undefined && hit.faceIndex !== undefined && hit.faceIndex !== null) {
        const body = this.#bodies.get(featureId);
        if (body !== undefined && body.faceGroups !== null) {
          const slice = lookupFaceGroup(body.faceGroups, hit.faceIndex);
          if (slice !== null) {
            return { kind: 'solid', body, slice };
          }
        }
      }
    }

    const originTargets: THREE.Object3D[] = [];
    for (const planeMesh of this.#reference.getOriginPlaneMeshes()) {
      if (planeMesh.parent?.visible === true) {
        originTargets.push(planeMesh);
      }
    }
    const originHits = this.#raycaster.intersectObjects(originTargets, false);
    for (const hit of originHits) {
      const originPlaneId = hit.object.userData['originPlaneId'] as OriginPlaneId | undefined;
      if (originPlaneId !== undefined) {
        return { kind: 'origin', originPlaneId };
      }
    }
    return null;
  }

  #handlePlanePickHover(clientX: number, clientY: number): void {
    const hit = this.#raycastPlanePick(clientX, clientY);
    if (hit === null) {
      this.#clearPlanePickHighlight();
      this.#emitPlaneHover({ kind: 'none', label: 'Select a planar face or Origin plane' });
      return;
    }

    if (hit.kind === 'origin') {
      this.#pendingHoverFace = null;
      this.#faceHighlightMesh.visible = false;
      this.#reference.setHoveredOriginPlane(hit.originPlaneId);
      this.#canvas.style.cursor = 'pointer';
      this.render();
      const kernelPlane = mapViewportOriginPlaneToKernel(hit.originPlaneId);
      const planeName =
        hit.originPlaneId === 'top'
          ? 'Top Plane'
          : hit.originPlaneId === 'front'
            ? 'Front Plane'
            : 'Right Plane';
      this.#emitPlaneHover({ kind: 'origin', label: `${planeName} (${kernelPlane})` });
      return;
    }

    const { body, slice } = hit;
    this.#pendingHoverFace = {
      featureId: body.featureId,
      faceIndex: slice.faceIndex,
      triStart: slice.triStart,
      triCount: slice.triCount,
    };

    const cachedFaces = this.#planarFacesByFeature.get(body.featureId);
    if (cachedFaces !== undefined) {
      const faceInfo = cachedFaces.get(slice.faceIndex);
      if (faceInfo !== undefined) {
        this.#showFaceHighlight(body, slice.triStart, slice.triCount);
        this.#canvas.style.cursor = 'pointer';
        this.#emitPlaneHover({
          kind: 'planarFace',
          label: `${body.featureName} · Planar Face #${String(faceInfo.faceIndex)}`,
        });
      } else {
        this.#faceHighlightMesh.visible = false;
        this.#reference.setHoveredOriginPlane(null);
        this.#canvas.style.cursor = 'not-allowed';
        this.render();
        this.#emitPlaneHover({
          kind: 'nonPlanar',
          label: 'Non-planar face — select a planar face or Origin plane',
        });
      }
      return;
    }

    // Lazily fetch planar faces once for this feature revision
    const promise = this.#ensurePlanarFacesLoaded(body.featureId);
    if (promise !== null) {
      void promise.then(() => {
        if (
          this.#planePickCallbacks === null ||
          this.#pendingHoverFace === null ||
          this.#pendingHoverFace.featureId !== body.featureId ||
          this.#pendingHoverFace.faceIndex !== slice.faceIndex
        ) {
          return;
        }
        const loaded = this.#planarFacesByFeature.get(body.featureId)?.get(slice.faceIndex);
        if (loaded !== undefined) {
          this.#showFaceHighlight(body, slice.triStart, slice.triCount);
          this.#canvas.style.cursor = 'pointer';
          this.#emitPlaneHover({
            kind: 'planarFace',
            label: `${body.featureName} · Planar Face #${String(loaded.faceIndex)}`,
          });
        } else {
          this.#faceHighlightMesh.visible = false;
          this.#canvas.style.cursor = 'not-allowed';
          this.render();
          this.#emitPlaneHover({
            kind: 'nonPlanar',
            label: 'Non-planar face — select a planar face or Origin plane',
          });
        }
      });
    }
  }

  async #handlePlanePickClick(clientX: number, clientY: number): Promise<void> {
    const callbacks = this.#planePickCallbacks;
    if (callbacks === null) {
      return;
    }
    const hit = this.#raycastPlanePick(clientX, clientY);
    if (hit === null) {
      return;
    }

    if (hit.kind === 'origin') {
      const kernelPlane = mapViewportOriginPlaneToKernel(hit.originPlaneId);
      const planeRef: SketchPlaneRef = { kind: 'origin', plane: kernelPlane };
      const frame = resolveOriginPlaneFrame(kernelPlane, 0);
      callbacks.onPickPlane(planeRef, frame);
      return;
    }

    const { body, slice } = hit;
    let faceInfo = this.#planarFacesByFeature.get(body.featureId)?.get(slice.faceIndex);
    if (faceInfo === undefined) {
      const promise = this.#ensurePlanarFacesLoaded(body.featureId);
      if (promise !== null) {
        try {
          await promise;
        } catch {
          return;
        }
        if (this.#planePickCallbacks !== callbacks) {
          return;
        }
        faceInfo = this.#planarFacesByFeature.get(body.featureId)?.get(slice.faceIndex);
      }
    }

    if (faceInfo === undefined) {
      // Non-planar face: do not start sketch
      this.#emitPlaneHover({
        kind: 'nonPlanar',
        label: 'Non-planar face — select a planar face or Origin plane',
      });
      return;
    }

    const planeRef: SketchPlaneRef = {
      kind: 'planarFace',
      sourceFeatureId: body.featureId,
      face: {
        faceIndex: faceInfo.faceIndex,
        normalHint: [
          faceInfo.frame.normal[0],
          faceInfo.frame.normal[1],
          faceInfo.frame.normal[2],
        ],
        centroidHint: [
          faceInfo.frame.origin[0],
          faceInfo.frame.origin[1],
          faceInfo.frame.origin[2],
        ],
      },
    };
    callbacks.onPickPlane(planeRef, faceInfo.frame);
  }

  #pickFeatureAt(clientX: number, clientY: number): void {
    if (this.#featureSelectListener === null) {
      return;
    }
    const rect = this.#canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.#raycaster.setFromCamera(ndc, this.#activeCamera);

    const meshes: THREE.Object3D[] = [];
    for (const body of this.#bodies.values()) {
      meshes.push(body.solidMesh);
    }
    const hits = this.#raycaster.intersectObjects(meshes, false);
    const firstHit = hits[0];
    if (firstHit === undefined) {
      return;
    }
    const featureId = firstHit.object.userData['featureId'] as FeatureId | undefined;
    if (featureId !== undefined) {
      this.#featureSelectListener(featureId);
    }
  }

  #clearBodies(): void {
    this.#faceHighlightMesh.visible = false;
    this.#faceHighlightMesh.geometry.deleteAttribute('position');
    this.#faceHighlightMesh.geometry.deleteAttribute('normal');
    for (const body of this.#bodies.values()) {
      this.#bodiesGroup.remove(body.solidMesh);
      this.#bodiesGroup.remove(body.edgeLines);
      body.solidMesh.geometry.dispose();
      body.solidMesh.material.dispose();
      body.edgeLines.geometry.dispose();
      body.edgeLines.material.dispose();
    }
    this.#bodies.clear();
  }

  #clearPreview(): void {
    if (this.#previewGroup === null) {
      return;
    }
    this.#scene.remove(this.#previewGroup);
    this.#previewGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          for (const mat of obj.material) {
            mat.dispose();
          }
        } else {
          obj.material.dispose();
        }
      }
    });
    this.#previewGroup = null;
  }

  #applyBodyStyling(body: BodyRenderGroup): void {
    const isSelected = body.featureId === this.#selectedFeatureId;
    const isWireframe = this.#displayMode === 'wireframe';

    body.solidMesh.visible = true;
    body.solidMesh.material.color.copy(isSelected ? SELECTED_COLOR : UNSELECTED_COLOR);
    body.solidMesh.material.emissive.set(isSelected ? '#1a3a5c' : '#000000');
    body.solidMesh.material.emissiveIntensity = isSelected ? 0.55 : 0;
    body.solidMesh.material.wireframe = isWireframe;
    body.solidMesh.material.opacity = isWireframe ? 0.85 : 1.0;
    body.solidMesh.material.transparent = isWireframe;
    body.solidMesh.material.needsUpdate = true;

    body.edgeLines.visible = !isWireframe;
    body.edgeLines.material.color.copy(isSelected ? SELECTED_EDGE_COLOR : UNSELECTED_EDGE_COLOR);
  }

  #addFeatureBody(feature: EvaluatedFeature): void {
    if (!feature.visible || feature.mesh === null) {
      return;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(feature.mesh.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(feature.mesh.normals, 3));
    geometry.setIndex(new THREE.BufferAttribute(feature.mesh.indices, 1));
    geometry.computeBoundingSphere();

    const material = new THREE.MeshStandardMaterial({
      color: UNSELECTED_COLOR.clone(),
      metalness: 0.14,
      roughness: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });

    const solidMesh = new THREE.Mesh(geometry, material);
    solidMesh.userData['featureId'] = feature.id;

    const edgesGeometry = new THREE.EdgesGeometry(geometry, 18);
    const edgesMaterial = new THREE.LineBasicMaterial({
      color: UNSELECTED_EDGE_COLOR.clone(),
    });
    const edgeLines = new THREE.LineSegments(edgesGeometry, edgesMaterial);

    const body: BodyRenderGroup = {
      featureId: feature.id,
      featureName: feature.name,
      solidMesh,
      edgeLines,
      faceGroups: feature.mesh.faceGroups ?? null,
    };
    this.#applyBodyStyling(body);
    this.#bodiesGroup.add(solidMesh, edgeLines);
    this.#bodies.set(feature.id, body);
  }

  #snapCamera(direction: THREE.Vector3, boundingBox: BoundingBox | null): void {
    this.#cancelDampingTick();
    this.#resize();
    const { center, radius, distance } = computeBoundingFrame(
      boundingBox,
      this.#perspectiveCamera.fov,
      this.#perspectiveCamera.aspect,
    );

    const prevDamping = this.#controls.enableDamping;
    this.#controls.enableDamping = false;
    this.#perspectiveCamera.up.set(0, 0, 1);
    this.#perspectiveCamera.position.copy(center).addScaledVector(direction, distance);
    this.#perspectiveCamera.near = Math.max(radius * 0.005, 0.1);
    this.#perspectiveCamera.far = Math.max(distance * 15, 4_000);
    this.#perspectiveCamera.updateProjectionMatrix();
    this.#controls.target.copy(center);
    this.#controls.update();
    this.#controls.enableDamping = prevDamping;

    this.render();
    this.#notifyCameraChange();
  }

  onCameraChange(listener: (pose: CameraPose) => void): void {
    this.#cameraChangeListener = listener;
    listener(this.getCameraPose());
  }

  onFeatureSelect(listener: (featureId: FeatureId | null) => void): void {
    this.#featureSelectListener = listener;
  }

  onSketchViewChange(listener: (() => void) | null): void {
    this.#sketchViewChangeListener = listener;
  }

  setPlanePickMode(active: boolean, callbacks: PlanePickCallbacks | null = null): void {
    this.#planePickCallbacks = active ? callbacks : null;
    this.#lastHoverKey = '';
    this.#pendingHoverFace = null;
    this.#reference.setPickModeVisible(active);
    this.#faceHighlightMesh.visible = false;
    this.#canvas.style.cursor = active ? 'crosshair' : '';
    if (active && callbacks !== null) {
      // Pre-warm planar face metadata for visible solids so first hover/click is instant.
      for (const body of this.#bodies.values()) {
        void this.#ensurePlanarFacesLoaded(body.featureId);
      }
      this.#emitPlaneHover({ kind: 'none', label: 'Select a planar face or Origin plane' });
    }
    this.render();
  }

  enterSketchView(
    frame: SketchPlaneFrame,
    profileId: PrecisionProfileId,
    initialBounds2D: SketchBounds2D | null = null,
  ): void {
    this.setPlanePickMode(false, null);
    this.#cancelDampingTick();

    if (!this.#sketchModeActive && this.#saved3DCamera === null) {
      this.#saved3DCamera = {
        position: this.#perspectiveCamera.position.clone(),
        target: this.#controls.target.clone(),
        up: this.#perspectiveCamera.up.clone(),
      };
    }

    this.#controls.enabled = false;
    this.#sketchModeActive = true;
    this.#activeSketchFrame = frame;
    this.#activeSketchProfileId = profileId;
    this.#activeCamera = this.#orthoCamera;
    this.#reference.setGroundGridVisible(false);

    this.alignNormalToSketch(initialBounds2D);
  }

  alignNormalToSketch(bounds2D: SketchBounds2D | null = null): void {
    const frame = this.#activeSketchFrame;
    if (!this.#sketchModeActive || frame === null) {
      return;
    }

    const config = SKETCH_FRUSTUM_BY_PROFILE[this.#activeSketchProfileId];
    let targetU = 0;
    let targetV = 0;
    let baseHalfH = config.initialHalfH;

    if (bounds2D !== null) {
      const spanX = bounds2D.maxX - bounds2D.minX;
      const spanY = bounds2D.maxY - bounds2D.minY;
      targetU = (bounds2D.minX + bounds2D.maxX) * 0.5;
      targetV = (bounds2D.minY + bounds2D.maxY) * 0.5;
      const rect = this.#canvas.getBoundingClientRect();
      const aspect = Math.max(rect.width, 1) / Math.max(rect.height, 1);
      const fitHalfH = Math.max(spanY * 0.72, (spanX * 0.72) / Math.max(aspect, 0.25));
      if (Number.isFinite(fitHalfH) && fitHalfH > 1e-3) {
        baseHalfH = THREE.MathUtils.clamp(fitHalfH, config.minHalfH * 4, config.maxHalfH * 0.5);
      }
    }

    this.#sketchBaseHalfH = baseHalfH;

    const target = new THREE.Vector3(
      frame.origin[0] + targetU * frame.xAxis[0] + targetV * frame.yAxis[0],
      frame.origin[1] + targetU * frame.xAxis[1] + targetV * frame.yAxis[1],
      frame.origin[2] + targetU * frame.xAxis[2] + targetV * frame.yAxis[2],
    );

    const bboxRadius = this.#lastBoundingBox !== null
      ? Math.hypot(
          this.#lastBoundingBox.max[0] - this.#lastBoundingBox.min[0],
          this.#lastBoundingBox.max[1] - this.#lastBoundingBox.min[1],
          this.#lastBoundingBox.max[2] - this.#lastBoundingBox.min[2],
        ) * 0.5
      : 50;
    const standoff = Math.max(bboxRadius * 4, 200);

    const width = Math.max(1, Math.floor(this.#canvas.clientWidth || window.innerWidth));
    const height = Math.max(1, Math.floor(this.#canvas.clientHeight || window.innerHeight));
    const aspect = width / height;

    this.#orthoCamera.left = -this.#sketchBaseHalfH * aspect;
    this.#orthoCamera.right = this.#sketchBaseHalfH * aspect;
    this.#orthoCamera.top = this.#sketchBaseHalfH;
    this.#orthoCamera.bottom = -this.#sketchBaseHalfH;
    this.#orthoCamera.zoom = 1;
    this.#orthoCamera.near = -Math.max(standoff * 4, 5_000);
    this.#orthoCamera.far = Math.max(standoff * 4, 5_000);
    this.#orthoCamera.up.set(frame.yAxis[0], frame.yAxis[1], frame.yAxis[2]);
    this.#orthoCamera.position.set(
      target.x + frame.normal[0] * standoff,
      target.y + frame.normal[1] * standoff,
      target.z + frame.normal[2] * standoff,
    );
    this.#orthoCamera.lookAt(target);
    this.#orthoCamera.updateProjectionMatrix();
    this.#orthoCamera.updateMatrixWorld();

    // Reconstruct OrbitControls after setting orthoCamera.up so its cached up-quaternion matches frame.yAxis.
    this.#rebuildSketchControls(target, true);

    this.render();
    this.#notifyCameraChange();
    this.#notifySketchViewChange();
  }

  exitSketchView(): void {
    if (!this.#sketchModeActive) {
      return;
    }
    this.#sketchModeActive = false;
    this.#activeSketchFrame = null;
    this.#sketchControls.enabled = false;
    this.#activeCamera = this.#perspectiveCamera;
    this.#reference.setGroundGridVisible(true);

    if (this.#saved3DCamera !== null) {
      const saved = this.#saved3DCamera;
      this.#saved3DCamera = null;
      const prevDamping = this.#controls.enableDamping;
      this.#controls.enableDamping = false;
      this.#perspectiveCamera.up.copy(saved.up);
      this.#perspectiveCamera.position.copy(saved.position);
      this.#perspectiveCamera.updateProjectionMatrix();
      this.#controls.target.copy(saved.target);
      this.#controls.enabled = true;
      this.#controls.update();
      this.#controls.enableDamping = prevDamping;
    } else {
      this.#controls.enabled = true;
      this.#controls.update();
    }

    this.render();
    this.#notifyCameraChange();
  }

  isSketchViewActive(): boolean {
    return this.#sketchModeActive;
  }

  getActiveSketchFrame(): SketchPlaneFrame | null {
    return this.#activeSketchFrame;
  }

  getViewportRect(): DOMRect {
    return this.#canvas.getBoundingClientRect();
  }

  getMmPerPx(): number {
    const rect = this.#canvas.getBoundingClientRect();
    const height = Math.max(rect.height, 1);
    if (this.#sketchModeActive) {
      return (this.#orthoCamera.top - this.#orthoCamera.bottom) / (this.#orthoCamera.zoom * height);
    }
    const p0 = this.screenToSketch(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
    const p1 = this.screenToSketch(rect.left + rect.width * 0.5 + 1, rect.top + rect.height * 0.5);
    if (p0 !== null && p1 !== null) {
      return Math.hypot(p1.u - p0.u, p1.v - p0.v);
    }
    return 1;
  }

  projectSketchToScreen(u: number, v: number): SketchScreenPoint | null {
    const frame = this.#activeSketchFrame;
    if (frame === null) {
      return null;
    }
    const rect = this.#canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    this.#tmpVecA.set(
      frame.origin[0] + u * frame.xAxis[0] + v * frame.yAxis[0],
      frame.origin[1] + u * frame.xAxis[1] + v * frame.yAxis[1],
      frame.origin[2] + u * frame.xAxis[2] + v * frame.yAxis[2],
    );
    this.#tmpVecA.project(this.#activeCamera);
    const x = ((this.#tmpVecA.x + 1) * 0.5) * rect.width;
    const y = ((1 - this.#tmpVecA.y) * 0.5) * rect.height;
    return {
      x,
      y,
      clientX: rect.left + x,
      clientY: rect.top + y,
    };
  }

  screenToSketch(clientX: number, clientY: number): SketchPlaneCoords | null {
    const frame = this.#activeSketchFrame;
    if (frame === null) {
      return null;
    }
    const rect = this.#canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    this.#tmpNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.#raycaster.setFromCamera(this.#tmpNdc, this.#activeCamera);

    this.#tmpVecA.set(frame.normal[0], frame.normal[1], frame.normal[2]);
    if (Math.abs(this.#raycaster.ray.direction.dot(this.#tmpVecA)) < 1e-3) {
      return null;
    }
    this.#tmpVecB.set(frame.origin[0], frame.origin[1], frame.origin[2]);
    this.#tmpPlane.setFromNormalAndCoplanarPoint(this.#tmpVecA, this.#tmpVecB);
    const hit = this.#raycaster.ray.intersectPlane(this.#tmpPlane, this.#tmpVecC);
    if (hit === null) {
      return null;
    }
    const dx = hit.x - frame.origin[0];
    const dy = hit.y - frame.origin[1];
    const dz = hit.z - frame.origin[2];
    return {
      u: dx * frame.xAxis[0] + dy * frame.xAxis[1] + dz * frame.xAxis[2],
      v: dx * frame.yAxis[0] + dy * frame.yAxis[1] + dz * frame.yAxis[2],
    };
  }

  /** Signed 2D determinant of projected sketch (xAxis, yAxis) in screen px for SVG arc sweep-flag. */
  getSketchScreenBasisDet(): number {
    const p0 = this.projectSketchToScreen(0, 0);
    const px = this.projectSketchToScreen(1, 0);
    const py = this.projectSketchToScreen(0, 1);
    if (p0 === null || px === null || py === null) {
      return -1;
    }
    const sxX = px.x - p0.x;
    const sxY = px.y - p0.y;
    const syX = py.x - p0.x;
    const syY = py.y - p0.y;
    return sxX * syY - sxY * syX;
  }

  /** Pan the active 2D orthographic sketch camera by CSS pixel deltas (middle/right drag from SVG). */
  panSketchByScreenDelta(deltaPxX: number, deltaPxY: number): void {
    const frame = this.#activeSketchFrame;
    if (!this.#sketchModeActive || frame === null) {
      return;
    }
    const mmPerPx = this.getMmPerPx();
    const du = -deltaPxX * mmPerPx;
    const dv = deltaPxY * mmPerPx;
    const shiftX = du * frame.xAxis[0] + dv * frame.yAxis[0];
    const shiftY = du * frame.xAxis[1] + dv * frame.yAxis[1];
    const shiftZ = du * frame.xAxis[2] + dv * frame.yAxis[2];
    this.#orthoCamera.position.x += shiftX;
    this.#orthoCamera.position.y += shiftY;
    this.#orthoCamera.position.z += shiftZ;
    this.#sketchControls.target.x += shiftX;
    this.#sketchControls.target.y += shiftY;
    this.#sketchControls.target.z += shiftZ;
    this.#orthoCamera.updateMatrixWorld();
    this.render();
    this.#notifyCameraChange();
    this.#notifySketchViewChange();
  }

  /** Zoom the active 2D orthographic sketch camera toward the cursor position. */
  zoomSketchAtClientPoint(clientX: number, clientY: number, wheelDeltaY: number): void {
    const frame = this.#activeSketchFrame;
    if (!this.#sketchModeActive || frame === null) {
      return;
    }
    const before = this.screenToSketch(clientX, clientY);
    const config = SKETCH_FRUSTUM_BY_PROFILE[this.#activeSketchProfileId];
    const minZoom = this.#sketchBaseHalfH / config.maxHalfH;
    const maxZoom = this.#sketchBaseHalfH / config.minHalfH;
    const factor = wheelDeltaY < 0 ? 1.14 : 1 / 1.14;
    const nextZoom = THREE.MathUtils.clamp(this.#orthoCamera.zoom * factor, minZoom, maxZoom);
    if (Math.abs(nextZoom - this.#orthoCamera.zoom) < 1e-9) {
      return;
    }
    this.#orthoCamera.zoom = nextZoom;
    this.#orthoCamera.updateProjectionMatrix();
    this.#orthoCamera.updateMatrixWorld();

    if (before !== null) {
      const after = this.screenToSketch(clientX, clientY);
      if (after !== null) {
        const du = before.u - after.u;
        const dv = before.v - after.v;
        const shiftX = du * frame.xAxis[0] + dv * frame.yAxis[0];
        const shiftY = du * frame.xAxis[1] + dv * frame.yAxis[1];
        const shiftZ = du * frame.xAxis[2] + dv * frame.yAxis[2];
        this.#orthoCamera.position.x += shiftX;
        this.#orthoCamera.position.y += shiftY;
        this.#orthoCamera.position.z += shiftZ;
        this.#sketchControls.target.x += shiftX;
        this.#sketchControls.target.y += shiftY;
        this.#sketchControls.target.z += shiftZ;
        this.#orthoCamera.updateMatrixWorld();
      }
    }

    this.render();
    this.#notifyCameraChange();
    this.#notifySketchViewChange();
  }

  setEvaluation(evaluation: DocumentEvaluation, selectedFeatureId: FeatureId | null): WebGlStatus {
    this.#selectedFeatureId = selectedFeatureId;
    this.#lastBoundingBox = evaluation.boundingBox;
    this.#evaluationRevision += 1;
    this.#planarFacesPromises.clear();
    this.#planarFacesByFeature.clear();
    this.#clearBodies();

    for (const feature of evaluation.features) {
      this.#addFeatureBody(feature);
    }

    if (!this.#hasFramedInitially) {
      this.#hasFramedInitially = true;
      this.#snapCamera(getPresetDirection('iso'), this.#lastBoundingBox);
    } else {
      this.#resize();
      this.render();
    }

    return this.getWebGlStatus();
  }

  setSelectedFeature(featureId: FeatureId | null): void {
    this.#selectedFeatureId = featureId;
    for (const body of this.#bodies.values()) {
      this.#applyBodyStyling(body);
    }
    this.render();
  }

  setDisplayMode(mode: DisplayMode): void {
    if (this.#displayMode === mode) {
      return;
    }
    this.#displayMode = mode;
    for (const body of this.#bodies.values()) {
      this.#applyBodyStyling(body);
    }
    this.render();
  }

  setOriginPlanes(visibility: OriginPlaneVisibility): void {
    this.#reference.setOriginPlaneVisibility(visibility);
    this.render();
  }

  setPreviewPrimitive(preview: PreviewPrimitive | null): void {
    this.#clearPreview();
    if (preview === null) {
      this.render();
      return;
    }

    let geom: THREE.BufferGeometry;
    const group = new THREE.Group();
    group.name = 'property-manager-preview';

    switch (preview.kind) {
      case 'box': {
        geom = new THREE.BoxGeometry(preview.width, preview.depth, preview.height);
        geom.translate(
          preview.origin[0] + preview.width * 0.5,
          preview.origin[1] + preview.depth * 0.5,
          preview.origin[2] + preview.height * 0.5,
        );
        break;
      }
      case 'cylinder': {
        // Three.js CylinderGeometry is Y-aligned; rotate +90deg around X to align with CAD +Z.
        geom = new THREE.CylinderGeometry(preview.radius, preview.radius, preview.height, 36);
        geom.rotateX(Math.PI * 0.5);
        geom.translate(
          preview.origin[0],
          preview.origin[1],
          preview.origin[2] + preview.height * 0.5,
        );
        break;
      }
      case 'sphere': {
        geom = new THREE.SphereGeometry(preview.radius, 32, 20);
        geom.translate(preview.origin[0], preview.origin[1], preview.origin[2]);
        break;
      }
    }

    const ghostMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const ghostMesh = new THREE.Mesh(geom, ghostMat);

    const wireGeom = new THREE.EdgesGeometry(geom, 18);
    const wireMat = new THREE.LineBasicMaterial({ color: '#fbbf24' });
    const wireLines = new THREE.LineSegments(wireGeom, wireMat);

    group.add(ghostMesh, wireLines);
    this.#previewGroup = group;
    this.#scene.add(group);
    this.render();
  }

  setPresetView(preset: CameraPreset): void {
    if (this.#sketchModeActive) {
      return;
    }
    this.#snapCamera(getPresetDirection(preset), this.#lastBoundingBox);
  }

  fitAll(): void {
    if (this.#sketchModeActive) {
      this.alignNormalToSketch();
      return;
    }
    const currentDir = new THREE.Vector3().subVectors(
      this.#perspectiveCamera.position,
      this.#controls.target,
    );
    const dir = currentDir.lengthSq() > 1e-6 ? currentDir.normalize() : getPresetDirection('iso');
    this.#snapCamera(dir, this.#lastBoundingBox);
  }

  getCameraPose(): CameraPose {
    const target = this.#sketchModeActive ? this.#sketchControls.target : this.#controls.target;
    return computeCameraPose(this.#activeCamera, target);
  }

  render(): void {
    if (this.#contextLost || this.#disposed) {
      return;
    }
    this.#renderer.render(this.#scene, this.#activeCamera);
    const gl = this.#renderer.getContext();
    const err = gl.getError();
    if (err !== gl.NO_ERROR) {
      this.#lastWebGlError = err;
    }
  }

  getWebGlStatus(): WebGlStatus {
    const gl = this.#renderer.getContext();
    const err = gl.getError();
    if (err !== gl.NO_ERROR) {
      this.#lastWebGlError = err;
    }
    const lost = this.#contextLost || gl.isContextLost();
    return {
      ok: !lost && this.#lastWebGlError === gl.NO_ERROR,
      errorCode: this.#lastWebGlError,
      contextLost: lost,
    };
  }

  dispose(): void {
    this.#disposed = true;
    this.#cancelDampingTick();
    this.#resizeObserver.disconnect();
    this.#controls.removeEventListener('change', this.#onControlsChange);
    this.#controls.dispose();
    this.#sketchControls.removeEventListener('change', this.#onSketchControlsChange);
    this.#sketchControls.dispose();
    this.#canvas.removeEventListener('pointerdown', this.#onPointerDown);
    this.#canvas.removeEventListener('pointermove', this.#onPointerMove);
    this.#canvas.removeEventListener('pointerup', this.#onPointerUp);
    this.#canvas.removeEventListener('pointerleave', this.#onPointerLeave);
    this.#canvas.removeEventListener('webglcontextlost', this.#onContextLost);
    this.#clearBodies();
    this.#faceHighlightMesh.geometry.dispose();
    this.#faceHighlightMesh.material.dispose();
    this.#clearPreview();
    this.#reference.dispose();
    this.#renderer.dispose();
  }
}
