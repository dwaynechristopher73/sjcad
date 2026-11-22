import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { BoundingBox, TessellatedMesh } from '@sjcad/kernel';

export interface WebGlStatus {
  readonly ok: boolean;
  readonly errorCode: number;
  readonly contextLost: boolean;
}

/** Three.js WebGL viewport rendering tessellated meshes from the headless CAD kernel. */
export class CadViewport {
  readonly #canvas: HTMLCanvasElement;
  readonly #renderer: THREE.WebGLRenderer;
  readonly #scene: THREE.Scene;
  readonly #camera: THREE.PerspectiveCamera;
  readonly #controls: OrbitControls;
  readonly #resizeObserver: ResizeObserver;
  readonly #onContextLost: (event: Event) => void;
  readonly #onControlsChange: () => void;

  #solidMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  #edgeLines: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial> | null = null;
  #contextLost = false;
  #lastWebGlError = 0;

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
    this.#scene.background = new THREE.Color('#181c22');

    this.#camera = new THREE.PerspectiveCamera(40, 1, 0.1, 10_000);
    this.#camera.position.set(70, 65, 95);

    const hemiLight = new THREE.HemisphereLight('#f4f7ff', '#313a4a', 1.0);
    this.#scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.4);
    keyLight.position.set(80, 120, 100);
    this.#scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#9ec4ff', 0.65);
    fillLight.position.set(-90, -40, -70);
    this.#scene.add(fillLight);

    this.#controls = new OrbitControls(this.#camera, canvas);
    this.#controls.enableDamping = false;
    this.#onControlsChange = () => {
      this.render();
    };
    this.#controls.addEventListener('change', this.#onControlsChange);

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
    this.render();
  }

  #resize(): void {
    const width = Math.max(1, Math.floor(this.#canvas.clientWidth || window.innerWidth));
    const height = Math.max(1, Math.floor(this.#canvas.clientHeight || window.innerHeight));
    this.#renderer.setSize(width, height, false);
    this.#camera.aspect = width / height;
    this.#camera.updateProjectionMatrix();
  }

  #clearSolid(): void {
    if (this.#solidMesh !== null) {
      this.#scene.remove(this.#solidMesh);
      this.#solidMesh.geometry.dispose();
      this.#solidMesh.material.dispose();
      this.#solidMesh = null;
    }
    if (this.#edgeLines !== null) {
      this.#scene.remove(this.#edgeLines);
      this.#edgeLines.geometry.dispose();
      this.#edgeLines.material.dispose();
      this.#edgeLines = null;
    }
  }

  #frameBoundingBox(boundingBox: BoundingBox): void {
    const center = new THREE.Vector3(
      (boundingBox.min[0] + boundingBox.max[0]) / 2,
      (boundingBox.min[1] + boundingBox.max[1]) / 2,
      (boundingBox.min[2] + boundingBox.max[2]) / 2,
    );
    const size = new THREE.Vector3(
      boundingBox.max[0] - boundingBox.min[0],
      boundingBox.max[1] - boundingBox.min[1],
      boundingBox.max[2] - boundingBox.min[2],
    );
    const radius = Math.max(size.length() * 0.5, 1);
    const fovRad = THREE.MathUtils.degToRad(this.#camera.fov);
    const distance = (radius / Math.sin(fovRad / 2)) * 1.35;

    const viewDir = new THREE.Vector3(1, 0.85, 1.15).normalize();
    this.#camera.position.copy(center).addScaledVector(viewDir, distance);
    this.#camera.near = Math.max(radius * 0.01, 0.1);
    this.#camera.far = Math.max(distance * 10, 1_000);
    this.#camera.updateProjectionMatrix();

    this.#controls.target.copy(center);
    this.#controls.update();
  }

  setMesh(mesh: TessellatedMesh, boundingBox: BoundingBox): WebGlStatus {
    this.#clearSolid();

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
    geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    geometry.computeBoundingSphere();

    const material = new THREE.MeshStandardMaterial({
      color: '#4ea1ff',
      metalness: 0.15,
      roughness: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });

    this.#solidMesh = new THREE.Mesh(geometry, material);
    this.#scene.add(this.#solidMesh);

    const edgesGeometry = new THREE.EdgesGeometry(geometry, 15);
    const edgesMaterial = new THREE.LineBasicMaterial({ color: '#d8ecff' });
    this.#edgeLines = new THREE.LineSegments(edgesGeometry, edgesMaterial);
    this.#scene.add(this.#edgeLines);

    this.#frameBoundingBox(boundingBox);
    this.#resize();
    this.render();
    return this.getWebGlStatus();
  }

  render(): void {
    if (this.#contextLost) {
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
    this.#resizeObserver.disconnect();
    this.#controls.removeEventListener('change', this.#onControlsChange);
    this.#controls.dispose();
    this.#canvas.removeEventListener('webglcontextlost', this.#onContextLost);
    this.#clearSolid();
    this.#renderer.dispose();
  }
}
