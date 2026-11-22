import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  BoundingBox,
  DocumentEvaluation,
  EvaluatedFeature,
  FeatureId,
  Vec3,
} from '@sjcad/kernel';
import {
  computeBoundingFrame,
  computeCameraPose,
  getPresetDirection,
  type CameraPose,
  type CameraPreset,
} from './camera-views.js';
import {
  ReferenceGeometry,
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

interface BodyRenderGroup {
  readonly featureId: FeatureId;
  readonly solidMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly edgeLines: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
}

const UNSELECTED_COLOR = new THREE.Color('#4ea1ff');
const SELECTED_COLOR = new THREE.Color('#78bfff');
const UNSELECTED_EDGE_COLOR = new THREE.Color('#cbe4ff');
const SELECTED_EDGE_COLOR = new THREE.Color('#fbbf24');

/**
 * Z-up multi-body Three.js WebGL CAD viewport with Orbit/Pan/Zoom controls,
 * reference grid/planes, ViewCube sync, display modes, and ghost preview.
 */
export class CadViewport {
  readonly #canvas: HTMLCanvasElement;
  readonly #renderer: THREE.WebGLRenderer;
  readonly #scene: THREE.Scene;
  readonly #camera: THREE.PerspectiveCamera;
  readonly #controls: OrbitControls;
  readonly #reference: ReferenceGeometry;
  readonly #bodiesGroup = new THREE.Group();
  readonly #bodies = new Map<FeatureId, BodyRenderGroup>();
  readonly #raycaster = new THREE.Raycaster();
  readonly #resizeObserver: ResizeObserver;
  readonly #onContextLost: (event: Event) => void;
  readonly #onControlsChange: () => void;
  readonly #onPointerDown: (event: PointerEvent) => void;
  readonly #onPointerUp: (event: PointerEvent) => void;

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

    this.#camera = new THREE.PerspectiveCamera(38, 1, 0.1, 20_000);
    // Align Three.js camera with OCCT native Z-up right-handed coordinates BEFORE OrbitControls.
    this.#camera.up.set(0, 0, 1);
    this.#camera.position.set(85, -85, 72);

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

    this.#controls = new OrbitControls(this.#camera, canvas);
    this.#controls.enableDamping = true;
    this.#controls.dampingFactor = 0.12;
    this.#controls.screenSpacePanning = true;
    this.#controls.minDistance = 2;
    this.#controls.maxDistance = 5_000;

    this.#onControlsChange = () => {
      this.render();
      this.#notifyCameraChange();
      this.#scheduleDampingTick();
    };
    this.#controls.addEventListener('change', this.#onControlsChange);

    this.#onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) {
        this.#pointerDownPos = null;
        return;
      }
      this.#pointerDownPos = { x: event.clientX, y: event.clientY };
    };
    this.#onPointerUp = (event: PointerEvent) => {
      if (event.button !== 0 || this.#pointerDownPos === null) {
        return;
      }
      const dx = event.clientX - this.#pointerDownPos.x;
      const dy = event.clientY - this.#pointerDownPos.y;
      this.#pointerDownPos = null;
      if (Math.hypot(dx, dy) > 4) {
        return;
      }
      this.#pickFeatureAt(event.clientX, event.clientY);
    };
    canvas.addEventListener('pointerdown', this.#onPointerDown);
    canvas.addEventListener('pointerup', this.#onPointerUp);

    this.#onContextLost = (event: Event) => {
      event.preventDefault();
      this.#contextLost = true;
    };
    canvas.addEventListener('webglcontextlost', this.#onContextLost);

    this.#resizeObserver = new ResizeObserver(() => {
      this.#resize();
      this.render();
    });
    this.#resizeObserver.observe(canvas);

    this.#resize();
    this.#controls.update();
    this.render();
  }

  #scheduleDampingTick(): void {
    if (this.#disposed || this.#rafId !== null) {
      return;
    }
    this.#rafId = window.requestAnimationFrame(() => {
      this.#rafId = null;
      if (this.#disposed) {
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
    this.#renderer.setSize(width, height, false);
    this.#camera.aspect = width / height;
    this.#camera.updateProjectionMatrix();
  }

  #notifyCameraChange(): void {
    if (this.#cameraChangeListener !== null) {
      this.#cameraChangeListener(this.getCameraPose());
    }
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
    this.#raycaster.setFromCamera(ndc, this.#camera);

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
      solidMesh,
      edgeLines,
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
      this.#camera.fov,
      this.#camera.aspect,
    );

    const prevDamping = this.#controls.enableDamping;
    this.#controls.enableDamping = false;
    this.#camera.up.set(0, 0, 1);
    this.#camera.position.copy(center).addScaledVector(direction, distance);
    this.#camera.near = Math.max(radius * 0.005, 0.1);
    this.#camera.far = Math.max(distance * 15, 4_000);
    this.#camera.updateProjectionMatrix();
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

  setEvaluation(evaluation: DocumentEvaluation, selectedFeatureId: FeatureId | null): WebGlStatus {
    this.#selectedFeatureId = selectedFeatureId;
    this.#lastBoundingBox = evaluation.boundingBox;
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
    this.#snapCamera(getPresetDirection(preset), this.#lastBoundingBox);
  }

  fitAll(): void {
    const currentDir = new THREE.Vector3().subVectors(this.#camera.position, this.#controls.target);
    const dir = currentDir.lengthSq() > 1e-6 ? currentDir.normalize() : getPresetDirection('iso');
    this.#snapCamera(dir, this.#lastBoundingBox);
  }

  getCameraPose(): CameraPose {
    return computeCameraPose(this.#camera, this.#controls.target);
  }

  render(): void {
    if (this.#contextLost || this.#disposed) {
      return;
    }
    this.#renderer.render(this.#scene, this.#camera);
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
    this.#canvas.removeEventListener('pointerdown', this.#onPointerDown);
    this.#canvas.removeEventListener('pointerup', this.#onPointerUp);
    this.#canvas.removeEventListener('webglcontextlost', this.#onContextLost);
    this.#clearBodies();
    this.#clearPreview();
    this.#reference.dispose();
    this.#renderer.dispose();
  }
}
