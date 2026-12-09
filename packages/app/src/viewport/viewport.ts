import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { isPerfModeEnabled, recordPerfDuration } from '../perf-telemetry.js';
import type {
  BooleanOperationKind,
  BoundingBox,
  DocumentEvaluation,
  EdgeDescriptor,
  EvaluatedFeature,
  FaceDescriptor,
  FeatureId,
  PlanarFaceInfo,
  PrecisionProfileId,
  SketchPlaneFrame,
  SketchPlaneRef,
  SketchPointEntity,
  SketchPointId,
  SketchProfileId,
  SketchProfileLoop,
  SketchProfileRegion,
  Vec2,
  Vec3,
} from '@sjcad/kernel';

/** Canonical zero-offset origin plane frame (matches `resolveOriginPlaneFrame(plane, 0)`). */
export function resolveOriginPlaneFrame0(plane: 'XY' | 'XZ' | 'YZ'): SketchPlaneFrame {
  if (plane === 'XY') return { origin: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], normal: [0, 0, 1] };
  if (plane === 'XZ') return { origin: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 0, 1], normal: [0, -1, 0] };
  return { origin: [0, 0, 0], xAxis: [0, 1, 0], yAxis: [0, 0, 1], normal: [1, 0, 0] };
}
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
import {
  edgeDescriptorToSelector,
  faceDescriptorToSelector,
  TopologyPickerController,
  type InspectableEdgeDescriptor,
} from './topology-picker.js';
import { DatumRenderer, type DatumPlaneHit } from './datum-renderer.js';
import {
  StitchLaceViewportRenderer,
  type StitchLaceRenderStats,
} from './stitch-lace-renderer.js';
import type { StitchLacePreview3DPayload } from '../worker/protocol.js';
import {
  buildStrainHeatmapBuffers,
  type StrainHeatmapChannel,
  type StrainHeatmapOverlayData,
} from './strain-heatmap.js';
import {
  disposeGroupChildren,
  disposeObject3D,
  SurfaceAnalysisOverlayController,
  type SurfaceAnalysisOverlayPayload,
} from './surface-analysis-overlay.js';
import { CamOverlayController } from './cam-overlay.js';
import type {
  CamStockPreviewPayload,
  CamToolpathOverlayPayload,
} from '../worker/protocol.js';
import {
  AssemblyViewportRenderer,
  type AssemblyExplodeDisplayPose,
  type AssemblyPrototypeGroup,
  type AssemblyRenderStats,
} from './assembly-renderer.js';
import {
  createBoxPreviewGeometry,
  createCylinderPreviewGeometry,
  createExtrudePreviewGeometry,
  createLathePreviewGeometry,
  createShapePreviewGeometry,
  createSpherePreviewGeometry,
  createWireframePreviewGeometry,
  type Vec2Point,
} from './preview-geometry.js';

export {
  edgeDescriptorToSelector,
  faceDescriptorToSelector,
  type AssemblyPrototypeGroup,
  type AssemblyRenderStats,
  type DatumPlaneHit,
  type InspectableEdgeDescriptor,
  type StrainHeatmapChannel,
  type StrainHeatmapOverlayData,
  type SurfaceAnalysisOverlayPayload,
};

export interface WorldScreenPoint {
  readonly clientX: number;
  readonly clientY: number;
}

declare global {
  interface Window {
    __sjcadProject3D?: (
      pointOrX: Vec3 | number,
      y?: number,
      z?: number,
    ) => WorldScreenPoint | null;
  }
}

export type TopologyPickConfig =
  | {
      readonly kind: 'edge';
      readonly targetFeatureId: FeatureId;
      readonly selectedEdgeIndices: ReadonlySet<number>;
      readonly resolveEdges: (featureId: FeatureId) => Promise<readonly InspectableEdgeDescriptor[]>;
      readonly onToggleEdge: (edge: EdgeDescriptor) => void;
      readonly onHoverChange?: ((label: string | null) => void) | undefined;
    }
  | {
      readonly kind: 'face';
      readonly targetFeatureId: FeatureId;
      readonly multiSelect: boolean;
      readonly selectedFaceIndices: ReadonlySet<number>;
      readonly resolveFaces: (featureId: FeatureId) => Promise<readonly FaceDescriptor[]>;
      readonly onToggleFace: (face: FaceDescriptor) => void;
      readonly onHoverChange?: ((label: string | null) => void) | undefined;
    };

export type DisplayMode = 'shaded-edges' | 'wireframe';

export type PreviewPrimitive =
  | { readonly kind: 'box'; readonly width: number; readonly depth: number; readonly height: number; readonly origin: Vec3 }
  | { readonly kind: 'cylinder'; readonly radius: number; readonly height: number; readonly origin: Vec3 }
  | { readonly kind: 'sphere'; readonly radius: number; readonly origin: Vec3 }
  | {
      readonly kind: 'extrude';
      readonly frame: SketchPlaneFrame;
      readonly profiles: readonly SketchProfileRegion[];
      readonly distance: number;
      readonly direction: 'normal' | 'reverse' | 'symmetric' | 'both';
      readonly operation: BooleanOperationKind;
    }
  | {
      readonly kind: 'revolve';
      readonly frame: SketchPlaneFrame;
      readonly profiles: readonly SketchProfileRegion[];
      readonly axisOrigin2D: Vec2;
      readonly axisDir2D: Vec2;
      readonly angleRad: number;
      readonly direction: 'positive' | 'negative' | 'symmetric';
      readonly operation: BooleanOperationKind;
    };

export interface ProfilePickConfig {
  readonly sketchFeatureId: FeatureId;
  readonly selectedProfileIds: ReadonlySet<SketchProfileId>;
  readonly onToggleProfile: (profileId: SketchProfileId) => void;
}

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
  readonly kind: 'origin' | 'datumPlane' | 'planarFace' | 'nonPlanar' | 'none';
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

interface SketchRenderGroup {
  readonly featureId: FeatureId;
  readonly group: THREE.Group;
  readonly solidLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial> | null;
  readonly constructionLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineDashedMaterial> | null;
  readonly profileMeshes: readonly {
    readonly profileId: SketchProfileId;
    readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  }[];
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
const SKETCH_WIRE_COLOR = new THREE.Color('#38bdf8');
const SKETCH_WIRE_SELECTED_COLOR = new THREE.Color('#facc15');
const SKETCH_CONSTR_COLOR = new THREE.Color('#94a3b8');
const PLANE_PICK_DEFAULT_HINT = 'Select a planar face, Datum Plane, or Origin plane';
const PLANE_PICK_NON_PLANAR_HINT =
  'Non-planar face — select a planar face, Datum Plane, or Origin plane';

const TWO_PI = Math.PI * 2;

function mod2Pi(angle: number): number {
  let a = angle % TWO_PI;
  if (a < 0) a += TWO_PI;
  return a;
}

function frameToMatrix4(frame: SketchPlaneFrame): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  m.makeBasis(
    new THREE.Vector3(frame.xAxis[0], frame.xAxis[1], frame.xAxis[2]),
    new THREE.Vector3(frame.yAxis[0], frame.yAxis[1], frame.yAxis[2]),
    new THREE.Vector3(frame.normal[0], frame.normal[1], frame.normal[2]),
  );
  m.setPosition(frame.origin[0], frame.origin[1], frame.origin[2]);
  return m;
}

interface SampledProfileLoops {
  readonly outer: readonly Vec2Point[];
  readonly holes: readonly (readonly Vec2Point[])[];
}

function sampleProfileLoopPoints(loop: SketchProfileLoop): Vec2Point[] {
  const pts: Vec2Point[] = [];
  const pushPoint = (x: number, y: number): void => {
    const prev = pts[pts.length - 1];
    if (prev !== undefined && Math.hypot(prev.x - x, prev.y - y) < 1e-6) {
      return;
    }
    pts.push({ x, y });
  };

  for (const seg of loop.segments) {
    if (seg.kind === 'circle') {
      const steps = 48;
      for (let i = 0; i < steps; i++) {
        const theta = (seg.ccw ? 1 : -1) * (i / steps) * TWO_PI;
        pushPoint(
          seg.center[0] + seg.radius * Math.cos(theta),
          seg.center[1] + seg.radius * Math.sin(theta),
        );
      }
      continue;
    }
    if (seg.kind === 'line') {
      pushPoint(seg.start[0], seg.start[1]);
      pushPoint(seg.end[0], seg.end[1]);
      continue;
    }
    const steps = Math.max(8, Math.ceil((32 * Math.abs(seg.sweepAngle)) / TWO_PI));
    for (let i = 0; i <= steps; i++) {
      const theta = seg.startAngle + (seg.sweepAngle * i) / steps;
      pushPoint(
        seg.center[0] + seg.radius * Math.cos(theta),
        seg.center[1] + seg.radius * Math.sin(theta),
      );
    }
  }

  // Drop duplicated closing vertex since polygon builders close loops automatically.
  if (pts.length >= 2) {
    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) {
      pts.pop();
    }
  }
  return pts;
}

function sampleProfileRegionLoops(region: SketchProfileRegion): SampledProfileLoops | null {
  const outer = sampleProfileLoopPoints(region.outerLoop);
  if (outer.length < 3) {
    return null;
  }
  const holes: Vec2Point[][] = [];
  for (const hole of region.holeLoops) {
    const holePts = sampleProfileLoopPoints(hole);
    if (holePts.length >= 3) {
      holes.push(holePts);
    }
  }
  return { outer, holes };
}

function ghostColorForOperation(operation: BooleanOperationKind): string {
  switch (operation) {
    case 'cut':
      return '#f87171';
    case 'intersect':
      return '#38bdf8';
    case 'new':
    case 'join':
      return '#fbbf24';
  }
}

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
  readonly #datumRenderer = new DatumRenderer();
  readonly #bodiesGroup = new THREE.Group();
  readonly #bodies = new Map<FeatureId, BodyRenderGroup>();
  readonly #sketchesGroup = new THREE.Group();
  readonly #sketches = new Map<FeatureId, SketchRenderGroup>();
  #profilePickConfig: ProfilePickConfig | null = null;
  #editingSketchFeatureId: FeatureId | null = null;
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

  // 3D topology edge & multi-face picking overlays and per-revision caches
  readonly #topologyPicker = new TopologyPickerController();
  readonly #edgesPromises = new Map<FeatureId, Promise<readonly InspectableEdgeDescriptor[]>>();
  readonly #edgesByFeature = new Map<FeatureId, readonly InspectableEdgeDescriptor[]>();
  readonly #facesPromises = new Map<FeatureId, Promise<readonly FaceDescriptor[]>>();
  readonly #facesByFeature = new Map<FeatureId, Map<number, FaceDescriptor>>();
  #topologyPickConfig: TopologyPickConfig | null = null;
  #hoveredTopologyEdgeIndex: number | null = null;
  #hoveredTopologyFaceIndex: number | null = null;
  #lastTopologyHoverLabel: string | null = null;
  #faultyEdgeRequestToken = 0;
  readonly #project3DHelper: (
    pointOrX: Vec3 | number,
    y?: number,
    z?: number,
  ) => WorldScreenPoint | null;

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
  readonly #tmpMat4 = new THREE.Matrix4();
  #viewportWidthPx = 1;
  #viewportHeightPx = 1;
  #projectionChangeListener: (() => void) | null = null;

  #previewGroup: THREE.Group | null = null;
  #strainHeatmapGroup: THREE.Group | null = null;
  #strainHeatmapData: StrainHeatmapOverlayData | null = null;
  #strainHeatmapChannel: StrainHeatmapChannel = 'areal';
  #strainHeatmapBounds: BoundingBox | null = null;
  readonly #surfaceAnalysisOverlay = new SurfaceAnalysisOverlayController();
  readonly #camOverlay = new CamOverlayController();
  readonly #assemblyRenderer = new AssemblyViewportRenderer();
  readonly #stitchLaceRenderer = new StitchLaceViewportRenderer();
  #assemblyInstanceSelectListener: ((instanceId: string | null) => void) | null = null;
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
    this.#scene.add(this.#datumRenderer.group);

    this.#bodiesGroup.name = 'cad-solid-bodies';
    this.#scene.add(this.#bodiesGroup);

    this.#sketchesGroup.name = 'cad-committed-sketches';
    this.#scene.add(this.#sketchesGroup);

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
    this.#scene.add(this.#topologyPicker.root);
    this.#scene.add(this.#surfaceAnalysisOverlay.group);
    this.#scene.add(this.#camOverlay.group);
    this.#scene.add(this.#assemblyRenderer.group);
    this.#scene.add(this.#stitchLaceRenderer.group);

    this.#project3DHelper = (pointOrX: Vec3 | number, y?: number, z?: number) => {
      if (typeof pointOrX === 'number') {
        if (typeof y !== 'number' || typeof z !== 'number') {
          return null;
        }
        return this.projectWorldToScreen([pointOrX, y, z]);
      }
      return this.projectWorldToScreen(pointOrX);
    };
    window.__sjcadProject3D = this.#project3DHelper;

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
      if (this.#sketchModeActive) {
        return;
      }
      if (this.#planePickCallbacks !== null) {
        this.#handlePlanePickHover(event.clientX, event.clientY);
        return;
      }
      if (this.#topologyPickConfig !== null) {
        this.#handleTopologyPickHover(event.clientX, event.clientY);
      }
    };
    this.#onPointerLeave = () => {
      if (this.#planePickCallbacks !== null) {
        this.#clearPlanePickHighlight();
        this.#emitPlaneHover({ kind: 'none', label: PLANE_PICK_DEFAULT_HINT });
        return;
      }
      if (this.#topologyPickConfig !== null) {
        this.#clearTopologyHover();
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
      if (this.#topologyPickConfig !== null) {
        void this.#handleTopologyPickClick(event.clientX, event.clientY);
        return;
      }
      if (this.#profilePickConfig !== null && this.#pickSketchProfileAt(event.clientX, event.clientY)) {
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
    this.#viewportWidthPx = width;
    this.#viewportHeightPx = height;
    const aspect = width / height;
    this.#renderer.setSize(width, height, false);

    this.#perspectiveCamera.aspect = aspect;
    this.#perspectiveCamera.updateProjectionMatrix();

    this.#orthoCamera.left = -this.#sketchBaseHalfH * aspect;
    this.#orthoCamera.right = this.#sketchBaseHalfH * aspect;
    this.#orthoCamera.top = this.#sketchBaseHalfH;
    this.#orthoCamera.bottom = -this.#sketchBaseHalfH;
    this.#orthoCamera.updateProjectionMatrix();
    this.#projectionChangeListener?.();
  }

  #notifyCameraChange(): void {
    if (this.#cameraChangeListener !== null) {
      this.#cameraChangeListener(this.getCameraPose());
    }
    this.#projectionChangeListener?.();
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
    const promise = callbacks
      .resolvePlanarFaces(featureId)
      .then((faces) => {
        if (revision === this.#evaluationRevision) {
          const lookup = new Map<number, PlanarFaceInfo>();
          for (const face of faces) {
            lookup.set(face.faceIndex, face);
          }
          this.#planarFacesByFeature.set(featureId, lookup);
        }
        return faces;
      })
      .catch((error: unknown) => {
        if (revision === this.#evaluationRevision) {
          this.#planarFacesPromises.delete(featureId);
        }
        throw error;
      });
    this.#planarFacesPromises.set(featureId, promise);
    return promise;
  }

  #clearPlanePickHighlight(): void {
    this.#pendingHoverFace = null;
    this.#faceHighlightMesh.visible = false;
    this.#reference.setHoveredOriginPlane(null);
    this.#datumRenderer.setHoveredDatumPlane(null);
    this.#canvas.style.cursor =
      this.#planePickCallbacks !== null || this.#topologyPickConfig !== null ? 'crosshair' : '';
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
    this.#datumRenderer.setHoveredDatumPlane(null);
    this.render();
  }

  #raycastPlanePick(clientX: number, clientY: number):
    | { readonly kind: 'solid'; readonly body: BodyRenderGroup; readonly slice: FaceGroupSlice }
    | { readonly kind: 'datumPlane'; readonly hit: DatumPlaneHit }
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

    let closestSolid: {
      readonly body: BodyRenderGroup;
      readonly slice: FaceGroupSlice;
      readonly distance: number;
    } | null = null;
    const solidHits = this.#raycaster.intersectObjects(solidTargets, false);
    for (const hit of solidHits) {
      const featureId = hit.object.userData['featureId'] as FeatureId | undefined;
      if (featureId !== undefined && hit.faceIndex !== undefined && hit.faceIndex !== null) {
        const body = this.#bodies.get(featureId);
        if (body !== undefined && body.faceGroups !== null) {
          const slice = lookupFaceGroup(body.faceGroups, hit.faceIndex);
          if (slice !== null) {
            closestSolid = { body, slice, distance: hit.distance };
            break;
          }
        }
      }
    }

    let closestDatumPlane: {
      readonly hit: DatumPlaneHit;
      readonly distance: number;
    } | null = null;
    const datumTargets = this.#datumRenderer.getDatumPlanePickTargets();
    if (datumTargets.length > 0) {
      const datumHits = this.#raycaster.intersectObjects(
        datumTargets as THREE.Object3D[],
        false,
      );
      for (const hit of datumHits) {
        const resolved = this.#datumRenderer.resolveDatumPlaneHit(hit.object);
        if (resolved !== null) {
          closestDatumPlane = { hit: resolved, distance: hit.distance };
          break;
        }
      }
    }

    // Compare DatumPlanes and solid faces by hit distance so a DatumPlane in front of a solid
    // beats the solid face, while a solid face in front of a DatumPlane beats the DatumPlane.
    // Both user geometry (solids and DatumPlanes) take precedence over auto-shown Origin planes
    // so large reference planes do not occlude solid faces or DatumPlanes from isometric views.
    if (closestSolid !== null && closestDatumPlane !== null) {
      if (closestDatumPlane.distance <= closestSolid.distance + 1e-4) {
        return { kind: 'datumPlane', hit: closestDatumPlane.hit };
      }
      return { kind: 'solid', body: closestSolid.body, slice: closestSolid.slice };
    }
    if (closestSolid !== null) {
      return { kind: 'solid', body: closestSolid.body, slice: closestSolid.slice };
    }
    if (closestDatumPlane !== null) {
      return { kind: 'datumPlane', hit: closestDatumPlane.hit };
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
      this.#emitPlaneHover({ kind: 'none', label: PLANE_PICK_DEFAULT_HINT });
      return;
    }

    if (hit.kind === 'datumPlane') {
      this.#pendingHoverFace = null;
      this.#faceHighlightMesh.visible = false;
      this.#reference.setHoveredOriginPlane(null);
      this.#datumRenderer.setHoveredDatumPlane(hit.hit.featureId);
      this.#canvas.style.cursor = 'pointer';
      this.render();
      this.#emitPlaneHover({
        kind: 'datumPlane',
        label: `${hit.hit.featureName} (Datum Plane)`,
      });
      return;
    }

    if (hit.kind === 'origin') {
      this.#pendingHoverFace = null;
      this.#faceHighlightMesh.visible = false;
      this.#datumRenderer.setHoveredDatumPlane(null);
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
        this.#datumRenderer.setHoveredDatumPlane(null);
        this.#canvas.style.cursor = 'not-allowed';
        this.render();
        this.#emitPlaneHover({
          kind: 'nonPlanar',
          label: PLANE_PICK_NON_PLANAR_HINT,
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
          this.#reference.setHoveredOriginPlane(null);
          this.#datumRenderer.setHoveredDatumPlane(null);
          this.#canvas.style.cursor = 'not-allowed';
          this.render();
          this.#emitPlaneHover({
            kind: 'nonPlanar',
            label: PLANE_PICK_NON_PLANAR_HINT,
          });
        }
      }).catch(() => undefined);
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

    if (hit.kind === 'datumPlane') {
      const planeRef: SketchPlaneRef = {
        kind: 'datumPlane',
        datumFeatureId: hit.hit.featureId,
      };
      callbacks.onPickPlane(planeRef, hit.hit.frame);
      return;
    }

    if (hit.kind === 'origin') {
      const kernelPlane = mapViewportOriginPlaneToKernel(hit.originPlaneId);
      const planeRef: SketchPlaneRef = { kind: 'origin', plane: kernelPlane };
      const frame = resolveOriginPlaneFrame0(kernelPlane);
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
        label: PLANE_PICK_NON_PLANAR_HINT,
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

  #emitTopologyHover(config: TopologyPickConfig, label: string | null): void {
    if (label === this.#lastTopologyHoverLabel) {
      return;
    }
    this.#lastTopologyHoverLabel = label;
    config.onHoverChange?.(label);
  }

  #ensureEdgesLoaded(
    featureId: FeatureId,
    resolveEdges: (featureId: FeatureId) => Promise<readonly InspectableEdgeDescriptor[]>,
  ): Promise<readonly InspectableEdgeDescriptor[]> {
    const existing = this.#edgesPromises.get(featureId);
    if (existing !== undefined) {
      return existing;
    }
    const revision = this.#evaluationRevision;
    const promise = resolveEdges(featureId)
      .then((edges) => {
        if (revision === this.#evaluationRevision) {
          this.#edgesByFeature.set(featureId, edges);
        }
        return edges;
      })
      .catch((error: unknown) => {
        if (revision === this.#evaluationRevision) {
          this.#edgesPromises.delete(featureId);
        }
        throw error;
      });
    this.#edgesPromises.set(featureId, promise);
    return promise;
  }

  #ensureFacesLoaded(
    featureId: FeatureId,
    resolveFaces: (featureId: FeatureId) => Promise<readonly FaceDescriptor[]>,
  ): Promise<readonly FaceDescriptor[]> {
    const existing = this.#facesPromises.get(featureId);
    if (existing !== undefined) {
      return existing;
    }
    const revision = this.#evaluationRevision;
    const promise = resolveFaces(featureId)
      .then((faces) => {
        if (revision === this.#evaluationRevision) {
          const lookup = new Map<number, FaceDescriptor>();
          for (const face of faces) {
            lookup.set(face.faceIndex, face);
          }
          this.#facesByFeature.set(featureId, lookup);
        }
        return faces;
      })
      .catch((error: unknown) => {
        if (revision === this.#evaluationRevision) {
          this.#facesPromises.delete(featureId);
        }
        throw error;
      });
    this.#facesPromises.set(featureId, promise);
    return promise;
  }

  #clearTopologyHover(): void {
    this.#hoveredTopologyEdgeIndex = null;
    this.#hoveredTopologyFaceIndex = null;
    this.#topologyPicker.setHoveredEdge(null);
    this.#topologyPicker.setHoveredFace(null, null, null);
    if (!this.#sketchModeActive && this.#planePickCallbacks === null) {
      this.#canvas.style.cursor = this.#topologyPickConfig !== null ? 'crosshair' : '';
    }
    if (this.#topologyPickConfig !== null) {
      this.#emitTopologyHover(this.#topologyPickConfig, null);
    } else {
      this.#lastTopologyHoverLabel = null;
    }
    this.render();
  }

  #raycastTargetBodyFace(
    targetFeatureId: FeatureId,
    clientX: number,
    clientY: number,
  ): { readonly body: BodyRenderGroup; readonly slice: FaceGroupSlice } | null {
    const body = this.#bodies.get(targetFeatureId);
    if (body === undefined || body.faceGroups === null) {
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
    const hits = this.#raycaster.intersectObject(body.solidMesh, false);
    for (const hit of hits) {
      if (hit.faceIndex !== undefined && hit.faceIndex !== null) {
        const slice = lookupFaceGroup(body.faceGroups, hit.faceIndex);
        if (slice !== null) {
          return { body, slice };
        }
      }
    }
    return null;
  }

  #refreshTopologyPickOverlay(): void {
    const config = this.#topologyPickConfig;
    if (config === null) {
      this.#topologyPicker.clearEdgePickOverlay();
      this.#topologyPicker.clearFaceOverlays();
      return;
    }

    if (config.kind === 'edge') {
      this.#topologyPicker.clearFaceOverlays();
      const cachedEdges = this.#edgesByFeature.get(config.targetFeatureId);
      if (cachedEdges !== undefined) {
        this.#topologyPicker.setEdgeOverlay(
          cachedEdges,
          config.selectedEdgeIndices,
          this.#hoveredTopologyEdgeIndex,
        );
        return;
      }
      this.#topologyPicker.clearEdgePickOverlay();
      const targetFeatureId = config.targetFeatureId;
      void this.#ensureEdgesLoaded(targetFeatureId, config.resolveEdges)
        .then((edges) => {
          if (this.#disposed) {
            return;
          }
          const active = this.#topologyPickConfig;
          if (active?.kind !== 'edge' || active.targetFeatureId !== targetFeatureId) {
            return;
          }
          this.#topologyPicker.setEdgeOverlay(
            edges,
            active.selectedEdgeIndices,
            this.#hoveredTopologyEdgeIndex,
          );
          this.render();
        })
        .catch(() => undefined);
      return;
    }

    this.#topologyPicker.clearEdgePickOverlay();
    const body = this.#bodies.get(config.targetFeatureId);
    if (body !== undefined && body.faceGroups !== null) {
      this.#topologyPicker.setSelectedFaces(
        body.solidMesh.geometry,
        body.faceGroups,
        config.selectedFaceIndices,
      );
      this.#topologyPicker.setHoveredFace(
        body.solidMesh.geometry,
        body.faceGroups,
        this.#hoveredTopologyFaceIndex,
      );
    } else {
      this.#topologyPicker.clearFaceOverlays();
    }
    void this.#ensureFacesLoaded(config.targetFeatureId, config.resolveFaces).catch(() => undefined);
  }

  #handleTopologyPickHover(clientX: number, clientY: number): void {
    const config = this.#topologyPickConfig;
    if (config === null) {
      return;
    }

    const perfEnabled = isPerfModeEnabled();

    if (config.kind === 'edge') {
      const edges = this.#edgesByFeature.get(config.targetFeatureId);
      if (edges === undefined) {
        void this.#ensureEdgesLoaded(config.targetFeatureId, config.resolveEdges).catch(() => undefined);
        return;
      }
      const perfStart = perfEnabled ? performance.now() : 0;
      const hit = this.#topologyPicker.hitTestEdge(
        clientX,
        clientY,
        this.#canvas.getBoundingClientRect(),
        this.#activeCamera,
        edges,
      );
      if (hit !== null) {
        if (this.#hoveredTopologyEdgeIndex !== hit.edgeIndex) {
          this.#hoveredTopologyEdgeIndex = hit.edgeIndex;
          this.#topologyPicker.setHoveredEdge(hit);
          this.render();
        }
        this.#canvas.style.cursor = 'pointer';
        this.#emitTopologyHover(
          config,
          `Edge #${String(hit.edgeIndex)} (${hit.curveKind}, ${hit.length.toFixed(2)} mm)`,
        );
      } else {
        if (this.#hoveredTopologyEdgeIndex !== null) {
          this.#hoveredTopologyEdgeIndex = null;
          this.#topologyPicker.setHoveredEdge(null);
          this.render();
        }
        this.#canvas.style.cursor = 'crosshair';
        this.#emitTopologyHover(config, null);
      }
      if (perfEnabled) {
        recordPerfDuration('sjcad:hover-edge-pick', performance.now() - perfStart);
      }
      return;
    }

    const perfStart = perfEnabled ? performance.now() : 0;
    const hit = this.#raycastTargetBodyFace(config.targetFeatureId, clientX, clientY);
    if (hit === null) {
      if (this.#hoveredTopologyFaceIndex !== null) {
        this.#hoveredTopologyFaceIndex = null;
        this.#topologyPicker.setHoveredFace(null, null, null);
        this.render();
      }
      this.#canvas.style.cursor = 'crosshair';
      this.#emitTopologyHover(config, null);
      if (perfEnabled) {
        recordPerfDuration('sjcad:hover-face-pick', performance.now() - perfStart);
      }
      return;
    }

    const { body, slice } = hit;
    if (this.#hoveredTopologyFaceIndex !== slice.faceIndex) {
      this.#hoveredTopologyFaceIndex = slice.faceIndex;
      this.#topologyPicker.setHoveredFace(body.solidMesh.geometry, body.faceGroups, slice.faceIndex);
      this.render();
    }
    this.#canvas.style.cursor = 'pointer';

    const cachedFace = this.#facesByFeature.get(config.targetFeatureId)?.get(slice.faceIndex);
    if (cachedFace !== undefined) {
      this.#emitTopologyHover(
        config,
        `${body.featureName} · Face #${String(cachedFace.faceIndex)} (${cachedFace.surfaceKind})`,
      );
    } else {
      this.#emitTopologyHover(config, `${body.featureName} · Face #${String(slice.faceIndex)}`);
      const targetFeatureId = config.targetFeatureId;
      void this.#ensureFacesLoaded(targetFeatureId, config.resolveFaces)
        .then(() => {
          if (this.#disposed) {
            return;
          }
          const active = this.#topologyPickConfig;
          if (
            active?.kind !== 'face' ||
            active.targetFeatureId !== targetFeatureId ||
            this.#hoveredTopologyFaceIndex !== slice.faceIndex
          ) {
            return;
          }
          const loadedFace = this.#facesByFeature.get(targetFeatureId)?.get(slice.faceIndex);
          if (loadedFace !== undefined) {
            this.#emitTopologyHover(
              active,
              `${body.featureName} · Face #${String(loadedFace.faceIndex)} (${loadedFace.surfaceKind})`,
            );
          }
        })
        .catch(() => undefined);
    }
    if (perfEnabled) {
      recordPerfDuration('sjcad:hover-face-pick', performance.now() - perfStart);
    }
  }

  async #handleTopologyPickClick(clientX: number, clientY: number): Promise<void> {
    const config = this.#topologyPickConfig;
    if (config === null) {
      return;
    }

    if (config.kind === 'edge') {
      const targetFeatureId = config.targetFeatureId;
      let edges = this.#edgesByFeature.get(targetFeatureId);
      if (edges === undefined) {
        try {
          edges = await this.#ensureEdgesLoaded(targetFeatureId, config.resolveEdges);
        } catch {
          return;
        }
        if (
          this.#disposed ||
          this.#topologyPickConfig?.kind !== 'edge' ||
          this.#topologyPickConfig.targetFeatureId !== targetFeatureId
        ) {
          return;
        }
      }
      const hit = this.#topologyPicker.hitTestEdge(
        clientX,
        clientY,
        this.#canvas.getBoundingClientRect(),
        this.#activeCamera,
        edges,
      );
      const active = this.#topologyPickConfig;
      if (hit !== null && active?.kind === 'edge' && active.targetFeatureId === targetFeatureId) {
        active.onToggleEdge(hit);
      }
      return;
    }

    const targetFeatureId = config.targetFeatureId;
    const hit = this.#raycastTargetBodyFace(targetFeatureId, clientX, clientY);
    if (hit === null) {
      return;
    }
    let face = this.#facesByFeature.get(targetFeatureId)?.get(hit.slice.faceIndex);
    if (face === undefined) {
      try {
        await this.#ensureFacesLoaded(targetFeatureId, config.resolveFaces);
      } catch {
        return;
      }
      if (
        this.#disposed ||
        this.#topologyPickConfig?.kind !== 'face' ||
        this.#topologyPickConfig.targetFeatureId !== targetFeatureId
      ) {
        return;
      }
      face = this.#facesByFeature.get(targetFeatureId)?.get(hit.slice.faceIndex);
    }
    const active = this.#topologyPickConfig;
    if (face !== undefined && active?.kind === 'face' && active.targetFeatureId === targetFeatureId) {
      active.onToggleFace(face);
    }
  }

  #pickSketchProfileAt(clientX: number, clientY: number): boolean {
    const config = this.#profilePickConfig;
    if (config === null) {
      return false;
    }
    const sketch = this.#sketches.get(config.sketchFeatureId);
    if (sketch === undefined || !sketch.group.visible || sketch.profileMeshes.length === 0) {
      return false;
    }
    const rect = this.#canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return false;
    }
    this.#tmpNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.#raycaster.setFromCamera(this.#tmpNdc, this.#activeCamera);
    const targets = sketch.profileMeshes.map((entry) => entry.mesh);
    const hits = this.#raycaster.intersectObjects(targets, false);
    const first = hits[0];
    if (first === undefined) {
      return false;
    }
    const profileId = first.object.userData['profileId'] as SketchProfileId | undefined;
    if (profileId === undefined) {
      return false;
    }
    config.onToggleProfile(profileId);
    return true;
  }

  #pickFeatureAt(clientX: number, clientY: number): void {
    const rect = this.#canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    this.#tmpNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.#raycaster.setFromCamera(this.#tmpNdc, this.#activeCamera);

    if (this.#assemblyRenderer.getStats().instanceCount > 0) {
      const asmHit = this.#assemblyRenderer.raycastInstance(this.#raycaster);
      const hitId = asmHit?.instanceId ?? null;
      this.#assemblyRenderer.setInstanceHighlight(hitId);
      this.render();
      this.#assemblyInstanceSelectListener?.(hitId);
      return;
    }

    if (this.#featureSelectListener === null) {
      return;
    }

    const targets: THREE.Object3D[] = [];
    for (const body of this.#bodies.values()) {
      targets.push(body.solidMesh);
    }
    for (const datumTarget of this.#datumRenderer.getAllPickTargets()) {
      targets.push(datumTarget);
    }

    const hits = this.#raycaster.intersectObjects(targets, false);
    for (const hit of hits) {
      const datumFeatureId = this.#datumRenderer.resolveFeatureId(hit.object);
      if (datumFeatureId !== null) {
        this.#featureSelectListener(datumFeatureId);
        return;
      }
      const featureId = hit.object.userData['featureId'] as FeatureId | undefined;
      if (featureId !== undefined) {
        this.#featureSelectListener(featureId);
        return;
      }
    }
  }

  #clearBodies(): void {
    this.#faceHighlightMesh.visible = false;
    this.#faceHighlightMesh.geometry.deleteAttribute('position');
    this.#faceHighlightMesh.geometry.deleteAttribute('normal');
    this.#topologyPicker.detachBodyAttributes();
    disposeGroupChildren(this.#bodiesGroup);
    this.#bodies.clear();
  }

  #clearSketches(): void {
    disposeGroupChildren(this.#sketchesGroup);
    this.#sketches.clear();
  }

  #applySketchStyling(sketch: SketchRenderGroup): void {
    const isEditing = sketch.featureId === this.#editingSketchFeatureId;
    sketch.group.visible = !isEditing;

    const isSelected = sketch.featureId === this.#selectedFeatureId;
    const isPickTarget =
      this.#profilePickConfig !== null &&
      this.#profilePickConfig.sketchFeatureId === sketch.featureId;

    if (sketch.solidLines !== null) {
      sketch.solidLines.material.color.copy(
        isSelected || isPickTarget ? SKETCH_WIRE_SELECTED_COLOR : SKETCH_WIRE_COLOR,
      );
    }

    for (const entry of sketch.profileMeshes) {
      if (isPickTarget && this.#profilePickConfig !== null) {
        const picked =
          this.#profilePickConfig.selectedProfileIds.size === 0 ||
          this.#profilePickConfig.selectedProfileIds.has(entry.profileId);
        entry.mesh.visible = true;
        entry.mesh.material.color.set(picked ? '#fbbf24' : '#38bdf8');
        entry.mesh.material.opacity = picked ? 0.28 : 0.14;
      } else if (isSelected) {
        entry.mesh.visible = true;
        entry.mesh.material.color.set('#38bdf8');
        entry.mesh.material.opacity = 0.12;
      } else {
        entry.mesh.visible = false;
      }
    }
  }

  #addSketchFeature(feature: Extract<EvaluatedFeature, { readonly kind: 'sketch' }>): void {
    if (
      !feature.visible ||
      feature.suppressed ||
      feature.suppressedByDependency ||
      feature.rolledBack ||
      feature.frame === null ||
      feature.solveResult === null
    ) {
      return;
    }

    const frame = feature.frame;
    const solveResult = feature.solveResult;
    const toWorld = (u: number, v: number): readonly [number, number, number] => [
      frame.origin[0] + u * frame.xAxis[0] + v * frame.yAxis[0],
      frame.origin[1] + u * frame.xAxis[1] + v * frame.yAxis[1],
      frame.origin[2] + u * frame.xAxis[2] + v * frame.yAxis[2],
    ];

    const pointsById = new Map<SketchPointId, SketchPointEntity>();
    for (const e of solveResult.entities) {
      if (e.kind === 'point') {
        pointsById.set(e.id, e);
      }
    }

    const solidPositions: number[] = [];
    const constrPositions: number[] = [];
    const pushSeg = (target: number[], u0: number, v0: number, u1: number, v1: number): void => {
      const a = toWorld(u0, v0);
      const b = toWorld(u1, v1);
      target.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    };

    for (const e of solveResult.entities) {
      const target = e.construction ? constrPositions : solidPositions;
      if (e.kind === 'line') {
        const a = pointsById.get(e.startPointId);
        const b = pointsById.get(e.endPointId);
        if (a !== undefined && b !== undefined) {
          pushSeg(target, a.x, a.y, b.x, b.y);
        }
      } else if (e.kind === 'circle') {
        const c = pointsById.get(e.centerPointId);
        if (c !== undefined && e.radius > 1e-6) {
          const steps = 48;
          for (let i = 0; i < steps; i++) {
            const t0 = (i / steps) * TWO_PI;
            const t1 = ((i + 1) / steps) * TWO_PI;
            pushSeg(
              target,
              c.x + e.radius * Math.cos(t0),
              c.y + e.radius * Math.sin(t0),
              c.x + e.radius * Math.cos(t1),
              c.y + e.radius * Math.sin(t1),
            );
          }
        }
      } else if (e.kind === 'arc') {
        const c = pointsById.get(e.centerPointId);
        const ps = pointsById.get(e.startPointId);
        const pe = pointsById.get(e.endPointId);
        if (c !== undefined && ps !== undefined && pe !== undefined && e.radius > 1e-6) {
          const aStart = Math.atan2(ps.y - c.y, ps.x - c.x);
          const aEnd = Math.atan2(pe.y - c.y, pe.x - c.x);
          const sweep = e.ccw ? mod2Pi(aEnd - aStart) : -mod2Pi(aStart - aEnd);
          const steps = Math.max(12, Math.ceil((48 * Math.abs(sweep)) / TWO_PI));
          for (let i = 0; i < steps; i++) {
            const t0 = aStart + (sweep * i) / steps;
            const t1 = aStart + (sweep * (i + 1)) / steps;
            pushSeg(
              target,
              c.x + e.radius * Math.cos(t0),
              c.y + e.radius * Math.sin(t0),
              c.x + e.radius * Math.cos(t1),
              c.y + e.radius * Math.sin(t1),
            );
          }
        }
      }
    }

    const group = new THREE.Group();
    group.name = `sketch-3d-${feature.id}`;

    let solidLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial> | null = null;
    if (solidPositions.length >= 6) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(solidPositions, 3));
      const mat = new THREE.LineBasicMaterial({ color: SKETCH_WIRE_COLOR.clone() });
      solidLines = new THREE.LineSegments(geom, mat);
      solidLines.renderOrder = 3;
      group.add(solidLines);
    }

    let constructionLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineDashedMaterial> | null =
      null;
    if (constrPositions.length >= 6) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(constrPositions, 3));
      const mat = new THREE.LineDashedMaterial({
        color: SKETCH_CONSTR_COLOR.clone(),
        dashSize: 1.8,
        gapSize: 1.2,
      });
      constructionLines = new THREE.LineSegments(geom, mat);
      constructionLines.computeLineDistances();
      constructionLines.renderOrder = 2;
      group.add(constructionLines);
    }

    const frameMat = frameToMatrix4(frame);
    const profileMeshes: {
      readonly profileId: SketchProfileId;
      readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    }[] = [];

    for (const region of feature.profiles) {
      const sampled = sampleProfileRegionLoops(region);
      if (sampled === null) {
        continue;
      }
      const shapeGeom = createShapePreviewGeometry(sampled.outer, sampled.holes);
      shapeGeom.applyMatrix4(frameMat);
      const shapeMat = new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(shapeGeom, shapeMat);
      mesh.userData['sketchFeatureId'] = feature.id;
      mesh.userData['profileId'] = region.id;
      mesh.renderOrder = 2;
      group.add(mesh);
      profileMeshes.push({ profileId: region.id, mesh });
    }

    const sketchGroup: SketchRenderGroup = {
      featureId: feature.id,
      group,
      solidLines,
      constructionLines,
      profileMeshes,
    };
    this.#applySketchStyling(sketchGroup);
    this.#sketchesGroup.add(group);
    this.#sketches.set(feature.id, sketchGroup);
  }

  #addSketch3DFeature(feature: Extract<EvaluatedFeature, { readonly kind: 'sketch3d' }>): void {
    if (
      !feature.visible ||
      feature.suppressed ||
      feature.suppressedByDependency ||
      feature.rolledBack ||
      feature.wireframe === null
    ) {
      return;
    }
    const group = new THREE.Group();
    group.name = `sketch3d-${feature.id}`;

    let solidLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial> | null = null;
    if (feature.wireframe.primarySegmentsMm.length >= 6) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(feature.wireframe.primarySegmentsMm, 3));
      const mat = new THREE.LineBasicMaterial({ color: SKETCH_WIRE_COLOR.clone() });
      solidLines = new THREE.LineSegments(geom, mat);
      solidLines.renderOrder = 3;
      group.add(solidLines);
    }

    let constructionLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineDashedMaterial> | null =
      null;
    if (feature.wireframe.constructionSegmentsMm.length >= 6) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute(
        'position',
        new THREE.BufferAttribute(feature.wireframe.constructionSegmentsMm, 3),
      );
      const mat = new THREE.LineDashedMaterial({
        color: SKETCH_CONSTR_COLOR.clone(),
        dashSize: 1.8,
        gapSize: 1.2,
      });
      constructionLines = new THREE.LineSegments(geom, mat);
      constructionLines.computeLineDistances();
      constructionLines.renderOrder = 2;
      group.add(constructionLines);
    }

    const fitPts: number[] = [];
    for (const e of feature.params.entities) {
      if (e.kind === 'line3d') {
        fitPts.push(...e.start, ...e.end);
      } else if (e.kind === 'arc3d') {
        fitPts.push(...e.start, ...e.mid, ...e.end);
      } else if (e.kind === 'helix3d') {
        fitPts.push(...e.origin);
      } else {
        for (const p of e.points) fitPts.push(...p);
      }
    }
    if (fitPts.length >= 3) {
      const ptsGeom = new THREE.BufferGeometry();
      ptsGeom.setAttribute('position', new THREE.Float32BufferAttribute(fitPts, 3));
      const ptsMat = new THREE.PointsMaterial({
        color: '#7dd3fc',
        size: 5,
        sizeAttenuation: false,
      });
      const pts = new THREE.Points(ptsGeom, ptsMat);
      pts.renderOrder = 4;
      group.add(pts);
    }

    const sketchGroup: SketchRenderGroup = {
      featureId: feature.id,
      group,
      solidLines,
      constructionLines,
      profileMeshes: [],
    };
    this.#applySketchStyling(sketchGroup);
    this.#sketchesGroup.add(group);
    this.#sketches.set(feature.id, sketchGroup);
  }

  #clearPreview(): void {
    if (this.#previewGroup === null) {
      return;
    }
    this.#scene.remove(this.#previewGroup);
    disposeObject3D(this.#previewGroup);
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
    if (
      feature.kind === 'datumPlane' ||
      feature.kind === 'datumAxis' ||
      feature.kind === 'sketch3d' ||
      !feature.visible ||
      feature.suppressed ||
      feature.suppressedByDependency ||
      feature.rolledBack ||
      feature.mesh === null
    ) {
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

  onProjectionChange(listener: (() => void) | null): void {
    this.#projectionChangeListener = listener;
  }

  getProjectionState(outViewProj16: Float64Array): {
    readonly cameraPosMm: Vec3;
    readonly widthPx: number;
    readonly heightPx: number;
    readonly isSketchMode: boolean;
  } {
    this.#activeCamera.updateMatrixWorld();
    this.#tmpMat4.multiplyMatrices(
      this.#activeCamera.projectionMatrix,
      this.#activeCamera.matrixWorldInverse,
    );
    const e = this.#tmpMat4.elements;
    for (let i = 0; i < 16; i += 1) {
      outViewProj16[i] = e[i]!;
    }
    const p = this.#activeCamera.position;
    return {
      cameraPosMm: [p.x, p.y, p.z],
      widthPx: this.#viewportWidthPx,
      heightPx: this.#viewportHeightPx,
      isSketchMode: this.#sketchModeActive,
    };
  }

  setPlanePickMode(active: boolean, callbacks: PlanePickCallbacks | null = null): void {
    this.#planePickCallbacks = active ? callbacks : null;
    this.#lastHoverKey = '';
    this.#pendingHoverFace = null;
    this.#reference.setPickModeVisible(active);
    this.#datumRenderer.setPickMode(active);
    if (!active) {
      this.#datumRenderer.setHoveredDatumPlane(null);
    }
    this.#faceHighlightMesh.visible = false;
    this.#canvas.style.cursor =
      active || this.#topologyPickConfig !== null ? 'crosshair' : '';
    if (active && callbacks !== null) {
      // Pre-warm planar face metadata for visible solids so first hover/click is instant.
      for (const body of this.#bodies.values()) {
        void this.#ensurePlanarFacesLoaded(body.featureId)?.catch(() => undefined);
      }
      this.#emitPlaneHover({ kind: 'none', label: PLANE_PICK_DEFAULT_HINT });
    }
    this.render();
  }

  setTopologyPickMode(config: TopologyPickConfig | null): void {
    const prevTargetId = this.#topologyPickConfig?.targetFeatureId ?? null;
    const prevKind = this.#topologyPickConfig?.kind ?? null;
    this.#topologyPickConfig = config;

    if (
      config === null ||
      config.kind !== prevKind ||
      config.targetFeatureId !== prevTargetId
    ) {
      this.#hoveredTopologyEdgeIndex = null;
      this.#hoveredTopologyFaceIndex = null;
      this.#lastTopologyHoverLabel = null;
    }

    if (!this.#sketchModeActive && this.#planePickCallbacks === null) {
      this.#canvas.style.cursor = config !== null ? 'crosshair' : '';
    }

    this.#refreshTopologyPickOverlay();
    this.render();
  }

  setFaultyEdgeHighlights(
    featureId: FeatureId | null,
    faultyEdgeIndices: readonly number[],
    resolveEdges?: (featureId: FeatureId) => Promise<readonly InspectableEdgeDescriptor[]>,
  ): void {
    this.#faultyEdgeRequestToken += 1;
    const token = this.#faultyEdgeRequestToken;

    if (featureId === null || faultyEdgeIndices.length === 0) {
      this.#topologyPicker.clearFaultyEdges();
      this.render();
      return;
    }

    const faultySet = new Set<number>(faultyEdgeIndices);
    const cachedEdges = this.#edgesByFeature.get(featureId);
    if (cachedEdges !== undefined) {
      this.#topologyPicker.setFaultyEdges(cachedEdges, faultySet);
      this.render();
      return;
    }

    const effectiveResolver =
      resolveEdges ??
      (this.#topologyPickConfig?.kind === 'edge' &&
      this.#topologyPickConfig.targetFeatureId === featureId
        ? this.#topologyPickConfig.resolveEdges
        : undefined);
    if (effectiveResolver === undefined) {
      return;
    }

    void this.#ensureEdgesLoaded(featureId, effectiveResolver)
      .then((edges) => {
        if (this.#disposed || this.#faultyEdgeRequestToken !== token) {
          return;
        }
        this.#topologyPicker.setFaultyEdges(edges, faultySet);
        this.render();
      })
      .catch(() => undefined);
  }

  projectWorldToScreen(point: Vec3): WorldScreenPoint | null {
    const rect = this.#canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    this.#activeCamera.updateMatrixWorld();
    this.#tmpVecA.set(point[0], point[1], point[2]);
    this.#tmpVecA.project(this.#activeCamera);
    if (
      !Number.isFinite(this.#tmpVecA.x) ||
      !Number.isFinite(this.#tmpVecA.y) ||
      !Number.isFinite(this.#tmpVecA.z) ||
      this.#tmpVecA.z < -1 ||
      this.#tmpVecA.z > 1
    ) {
      return null;
    }
    const x = (this.#tmpVecA.x + 1) * 0.5 * rect.width;
    const y = (1 - this.#tmpVecA.y) * 0.5 * rect.height;
    return {
      clientX: rect.left + x,
      clientY: rect.top + y,
    };
  }

  enterSketchView(
    frame: SketchPlaneFrame,
    profileId: PrecisionProfileId,
    initialBounds2D: SketchBounds2D | null = null,
  ): void {
    this.setPlanePickMode(false, null);
    this.#topologyPicker.root.visible = false;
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
    this.#topologyPicker.root.visible = true;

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
    this.#edgesPromises.clear();
    this.#edgesByFeature.clear();
    this.#facesPromises.clear();
    this.#facesByFeature.clear();
    this.#clearBodies();
    this.#clearSketches();
    this.#datumRenderer.setEvaluation(evaluation, selectedFeatureId);

    for (const feature of evaluation.features) {
      if (feature.kind === 'sketch') {
        this.#addSketchFeature(feature);
      } else if (feature.kind === 'sketch3d') {
        this.#addSketch3DFeature(feature);
      } else if (feature.kind !== 'datumPlane' && feature.kind !== 'datumAxis') {
        this.#addFeatureBody(feature);
      }
    }

    this.#refreshTopologyPickOverlay();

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
    for (const sketch of this.#sketches.values()) {
      this.#applySketchStyling(sketch);
    }
    this.#datumRenderer.setSelectedFeature(featureId);
    this.render();
  }

  setProfilePickConfig(config: ProfilePickConfig | null): void {
    this.#profilePickConfig = config;
    for (const sketch of this.#sketches.values()) {
      this.#applySketchStyling(sketch);
    }
    this.render();
  }

  setEditingSketchFeatureId(featureId: FeatureId | null): void {
    this.#editingSketchFeatureId = featureId;
    for (const sketch of this.#sketches.values()) {
      this.#applySketchStyling(sketch);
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

    const group = new THREE.Group();
    group.name = 'property-manager-preview';

    const addGhostGeom = (geom: THREE.BufferGeometry, colorHex: string): void => {
      const ghostMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ghostMesh = new THREE.Mesh(geom, ghostMat);
      ghostMesh.renderOrder = 4;

      const wireGeom = new THREE.EdgesGeometry(geom, 18);
      const wireMat = new THREE.LineBasicMaterial({ color: colorHex });
      const wireLines = new THREE.LineSegments(wireGeom, wireMat);
      wireLines.renderOrder = 5;

      group.add(ghostMesh, wireLines);
    };

    switch (preview.kind) {
      case 'box': {
        const geom = createBoxPreviewGeometry(preview.width, preview.depth, preview.height);
        geom.translate(
          preview.origin[0] + preview.width * 0.5,
          preview.origin[1] + preview.depth * 0.5,
          preview.origin[2] + preview.height * 0.5,
        );
        addGhostGeom(geom, '#fbbf24');
        break;
      }
      case 'cylinder': {
        // Cylinder preview is Y-aligned; rotate +90deg around X to align with CAD +Z.
        const geom = createCylinderPreviewGeometry(preview.radius, preview.radius, preview.height, 36);
        geom.rotateX(Math.PI * 0.5);
        geom.translate(
          preview.origin[0],
          preview.origin[1],
          preview.origin[2] + preview.height * 0.5,
        );
        addGhostGeom(geom, '#fbbf24');
        break;
      }
      case 'sphere': {
        const geom = createSpherePreviewGeometry(preview.radius, 32, 20);
        geom.translate(preview.origin[0], preview.origin[1], preview.origin[2]);
        addGhostGeom(geom, '#fbbf24');
        break;
      }
      case 'extrude': {
        const depth = Math.max(preview.distance, 1e-3);
        const frameMat = frameToMatrix4(preview.frame);
        const colorHex = ghostColorForOperation(preview.operation);
        for (const region of preview.profiles) {
          const sampled = sampleProfileRegionLoops(region);
          if (sampled === null) {
            continue;
          }
          const geom = createExtrudePreviewGeometry(sampled.outer, sampled.holes, depth);
          if (preview.direction === 'reverse') {
            geom.translate(0, 0, -depth);
          } else if (preview.direction === 'symmetric' || preview.direction === 'both') {
            geom.translate(0, 0, -depth * 0.5);
          }
          geom.applyMatrix4(frameMat);
          addGhostGeom(geom, colorHex);
        }
        break;
      }
      case 'revolve': {
        const [ox, oy] = preview.axisOrigin2D;
        const rawLen = Math.hypot(preview.axisDir2D[0], preview.axisDir2D[1]);
        if (rawLen < 1e-9) {
          break;
        }
        const ax = preview.axisDir2D[0] / rawLen;
        const ay = preview.axisDir2D[1] / rawLen;
        const rx = -ay;
        const ry = ax;
        const frame = preview.frame;

        const axisWorld = new THREE.Vector3(
          ax * frame.xAxis[0] + ay * frame.yAxis[0],
          ax * frame.xAxis[1] + ay * frame.yAxis[1],
          ax * frame.xAxis[2] + ay * frame.yAxis[2],
        ).normalize();

        const originWorld = new THREE.Vector3(
          frame.origin[0] + ox * frame.xAxis[0] + oy * frame.yAxis[0],
          frame.origin[1] + ox * frame.xAxis[1] + oy * frame.yAxis[1],
          frame.origin[2] + ox * frame.xAxis[2] + oy * frame.yAxis[2],
        );

        const phiLength = Math.min(Math.max(preview.angleRad, 1e-4), TWO_PI);
        const phiStart =
          preview.direction === 'negative'
            ? -phiLength
            : preview.direction === 'symmetric'
              ? -phiLength * 0.5
              : 0;
        const segments = Math.max(12, Math.ceil((36 * phiLength) / TWO_PI));
        const colorHex = ghostColorForOperation(preview.operation);

        for (const region of preview.profiles) {
          const loopPts = sampleProfileLoopPoints(region.outerLoop);
          if (loopPts.length < 3) {
            continue;
          }
          let sumR = 0;
          for (const p of loopPts) {
            sumR += (p.x - ox) * rx + (p.y - oy) * ry;
          }
          const sign = sumR >= 0 ? 1 : -1;
          const lathePts: Vec2Point[] = [];
          for (const p of loopPts) {
            const du = p.x - ox;
            const dv = p.y - oy;
            const r = Math.max(0, (du * rx + dv * ry) * sign);
            const zAxial = du * ax + dv * ay;
            lathePts.push({ x: r, y: zAxial });
          }
          // Close the 2D profile loop for lathe sweep
          if (lathePts.length > 0) {
            lathePts.push(lathePts[0]!);
          }
          const maxR = lathePts.reduce((acc, p) => Math.max(acc, p.x), 0);
          if (maxR < 1e-6) {
            continue;
          }

          const radWorld = new THREE.Vector3(
            sign * (rx * frame.xAxis[0] + ry * frame.yAxis[0]),
            sign * (rx * frame.xAxis[1] + ry * frame.yAxis[1]),
            sign * (rx * frame.xAxis[2] + ry * frame.yAxis[2]),
          ).normalize();
          const tanWorld = new THREE.Vector3().crossVectors(axisWorld, radWorld).normalize();

          const basis = new THREE.Matrix4();
          basis.makeBasis(tanWorld, axisWorld, radWorld);
          basis.setPosition(originWorld);

          const geom = createLathePreviewGeometry(lathePts, segments, phiStart, phiLength);
          geom.applyMatrix4(basis);
          addGhostGeom(geom, colorHex);
        }
        break;
      }
    }

    if (group.children.length === 0) {
      this.render();
      return;
    }

    this.#previewGroup = group;
    this.#scene.add(group);
    this.render();
  }

  #clearStrainHeatmap(): void {
    if (this.#strainHeatmapGroup === null) {
      return;
    }
    this.#scene.remove(this.#strainHeatmapGroup);
    disposeObject3D(this.#strainHeatmapGroup);
    this.#strainHeatmapGroup = null;
    this.#strainHeatmapBounds = null;
  }

  #rebuildStrainHeatmapMesh(): void {
    this.#clearStrainHeatmap();
    if (this.#strainHeatmapData === null) {
      this.render();
      return;
    }

    const built = buildStrainHeatmapBuffers(this.#strainHeatmapData, this.#strainHeatmapChannel);
    if (built.triangleCount === 0) {
      this.render();
      return;
    }

    const group = new THREE.Group();
    group.name = 'unroll-strain-heatmap-overlay';

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(built.positions, 3));
    geom.setAttribute('normal', new THREE.BufferAttribute(built.normals, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(built.colors, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.06,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.renderOrder = 4;
    group.add(mesh);

    const wireGeom = createWireframePreviewGeometry(geom);
    const wireMat = new THREE.LineBasicMaterial({
      color: '#0f172a',
      opacity: 0.28,
      transparent: true,
    });
    const wire = new THREE.LineSegments(wireGeom, wireMat);
    wire.renderOrder = 5;
    group.add(wire);

    const curve = this.#strainHeatmapData.squishBackCurve3D;
    if (curve !== undefined && curve.length >= 6) {
      const curveGeom = new THREE.BufferGeometry();
      curveGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(curve), 3));
      const curveMat = new THREE.LineBasicMaterial({
        color: '#fde047',
        depthTest: false,
      });
      const curveLine = new THREE.Line(curveGeom, curveMat);
      curveLine.renderOrder = 8;
      group.add(curveLine);
    }

    this.#strainHeatmapGroup = group;
    this.#strainHeatmapBounds =
      built.boundingBox !== null
        ? {
            min: [built.boundingBox.min[0], built.boundingBox.min[1], built.boundingBox.min[2]],
            max: [built.boundingBox.max[0], built.boundingBox.max[1], built.boundingBox.max[2]],
          }
        : null;
    this.#scene.add(group);
    this.render();
  }

  setStrainHeatmap(
    data: StrainHeatmapOverlayData | null,
    channel?: StrainHeatmapChannel,
    frameOverlay = false,
  ): void {
    this.#strainHeatmapData = data;
    if (channel !== undefined) {
      this.#strainHeatmapChannel = channel;
    }
    this.#rebuildStrainHeatmapMesh();
    if (frameOverlay && this.#strainHeatmapBounds !== null && !this.#sketchModeActive) {
      const merged = this.#mergeWithHeatmapBounds(this.#lastBoundingBox);
      this.#snapCamera(getPresetDirection('iso'), merged);
    }
  }

  setStrainHeatmapChannel(channel: StrainHeatmapChannel): void {
    if (this.#strainHeatmapChannel === channel) {
      return;
    }
    this.#strainHeatmapChannel = channel;
    if (this.#strainHeatmapData !== null) {
      this.#rebuildStrainHeatmapMesh();
    }
  }

  clearStrainHeatmap(): void {
    this.#strainHeatmapData = null;
    this.#clearStrainHeatmap();
    this.render();
  }

  setNurbsPreviewSurface(
    mesh: {
      readonly positions: Float32Array;
      readonly normals: Float32Array;
      readonly indices: Uint32Array;
      readonly boundingBox: BoundingBox | null;
    } | null,
    frameOverlay = false,
  ): void {
    this.#surfaceAnalysisOverlay.setNurbsPreviewSurface(mesh);
    this.render();
    if (frameOverlay && !this.#sketchModeActive) {
      const merged = this.#mergeWithHeatmapBounds(this.#lastBoundingBox);
      this.#snapCamera(getPresetDirection('iso'), merged);
    }
  }

  setSurfaceAnalysisOverlay(
    payload: SurfaceAnalysisOverlayPayload | null,
    frameOverlay = false,
  ): void {
    this.#surfaceAnalysisOverlay.setOverlay(payload);
    this.render();
    if (frameOverlay && !this.#sketchModeActive) {
      const merged = this.#mergeWithHeatmapBounds(this.#lastBoundingBox);
      this.#snapCamera(getPresetDirection('iso'), merged);
    }
  }

  clearSurfaceAnalysis(): void {
    this.#surfaceAnalysisOverlay.clearAll();
    this.render();
  }

  setCamToolpathOverlay(
    payload: CamToolpathOverlayPayload | null,
    frameOverlay = false,
  ): void {
    this.#camOverlay.setToolpathOverlay(payload);
    this.render();
    if (frameOverlay && !this.#sketchModeActive) {
      const merged = this.#mergeWithHeatmapBounds(this.#lastBoundingBox);
      this.#snapCamera(getPresetDirection('iso'), merged);
    }
  }

  setCamCollisionPoints(points: Float32Array | null): void {
    this.#camOverlay.setCollisionPoints(points);
    this.render();
  }

  setCamStockPreview(payload: CamStockPreviewPayload | null): void {
    this.#camOverlay.setStockPreview(payload);
    this.render();
  }

  clearCamOverlay(): void {
    this.#camOverlay.clearAll();
    this.render();
    if (!this.#sketchModeActive && this.#lastBoundingBox !== null) {
      this.#snapCamera(getPresetDirection('iso'), this.#lastBoundingBox);
    }
  }

  setAssemblyScene(
    groups: readonly AssemblyPrototypeGroup[],
    frameAssembly = true,
  ): AssemblyRenderStats {
    const stats = this.#assemblyRenderer.setAssemblyScene(groups);
    this.#bodiesGroup.visible = stats.instanceCount === 0;
    this.render();
    if (frameAssembly && stats.boundingBox !== null && !this.#sketchModeActive) {
      this.#snapCamera(getPresetDirection('iso'), stats.boundingBox);
    }
    return stats;
  }

  setAssemblyInstanceHighlight(instanceId: string | null): void {
    this.#assemblyRenderer.setInstanceHighlight(instanceId);
    this.render();
  }

  applyAssemblyExplodedView(
    poses: readonly AssemblyExplodeDisplayPose[],
    traceSegmentsMm: Float32Array,
  ): void {
    this.#assemblyRenderer.applyExplodedView(poses, traceSegmentsMm);
    this.render();
  }

  resetAssemblyExplodedView(): void {
    this.#assemblyRenderer.resetExplodedView();
    this.render();
  }

  onAssemblyInstanceSelect(listener: ((instanceId: string | null) => void) | null): void {
    this.#assemblyInstanceSelectListener = listener;
  }

  clearAssemblyScene(): void {
    this.#assemblyRenderer.clear();
    this.#bodiesGroup.visible = true;
    this.render();
    if (!this.#sketchModeActive && this.#lastBoundingBox !== null) {
      this.#snapCamera(getPresetDirection('iso'), this.#lastBoundingBox);
    }
  }

  setStitchLacePreview(payload: StitchLacePreview3DPayload): StitchLaceRenderStats {
    const stats = this.#stitchLaceRenderer.setPreview(payload);
    this.render();
    return stats;
  }

  clearStitchLacePreview(): void {
    this.#stitchLaceRenderer.clear();
    this.render();
  }

  #mergeWithHeatmapBounds(base: BoundingBox | null): BoundingBox | null {
    const extras: BoundingBox[] = [];
    if (base !== null) extras.push(base);
    if (this.#strainHeatmapBounds !== null) extras.push(this.#strainHeatmapBounds);
    const saBounds = this.#surfaceAnalysisOverlay.getBounds();
    if (saBounds !== null) extras.push(saBounds);
    const camBounds = this.#camOverlay.getBounds();
    if (camBounds !== null) extras.push(camBounds);
    const asmBounds = this.#assemblyRenderer.getStats().boundingBox;
    if (asmBounds !== null) extras.push(asmBounds);
    if (extras.length === 0) {
      return null;
    }
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    for (const b of extras) {
      if (b.min[0] < minX) minX = b.min[0];
      if (b.min[1] < minY) minY = b.min[1];
      if (b.min[2] < minZ) minZ = b.min[2];
      if (b.max[0] > maxX) maxX = b.max[0];
      if (b.max[1] > maxY) maxY = b.max[1];
      if (b.max[2] > maxZ) maxZ = b.max[2];
    }
    return { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };
  }

  setPresetView(preset: CameraPreset): void {
    if (this.#sketchModeActive) {
      return;
    }
    this.#snapCamera(getPresetDirection(preset), this.#mergeWithHeatmapBounds(this.#lastBoundingBox));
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
    this.#snapCamera(dir, this.#mergeWithHeatmapBounds(this.#lastBoundingBox));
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
    this.#projectionChangeListener = null;
    this.#faultyEdgeRequestToken += 1;
    this.#cancelDampingTick();
    if (window.__sjcadProject3D === this.#project3DHelper) {
      delete window.__sjcadProject3D;
    }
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
    this.#edgesPromises.clear();
    this.#edgesByFeature.clear();
    this.#facesPromises.clear();
    this.#facesByFeature.clear();
    this.#planarFacesPromises.clear();
    this.#planarFacesByFeature.clear();
    this.#clearBodies();
    this.#clearSketches();
    this.#clearStrainHeatmap();
    this.#clearPreview();
    disposeObject3D(this.#faceHighlightMesh);
    for (const [obj, target] of [
      [this.#datumRenderer.group, this.#datumRenderer],
      [this.#topologyPicker.root, this.#topologyPicker],
      [this.#surfaceAnalysisOverlay.group, this.#surfaceAnalysisOverlay],
      [this.#camOverlay.group, this.#camOverlay],
      [this.#assemblyRenderer.group, this.#assemblyRenderer],
      [this.#stitchLaceRenderer.group, this.#stitchLaceRenderer],
    ] as const) {
      this.#scene.remove(obj);
      target.dispose();
    }
    this.#reference.dispose();
    this.#renderer.dispose();
  }
}
