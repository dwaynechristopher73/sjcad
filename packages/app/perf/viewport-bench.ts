import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

type BenchMode = 'p09' | 'p10';

const params = new URLSearchParams(window.location.search);
const modeParam = params.get('mode');
const mode: BenchMode = modeParam === 'p10' ? 'p10' : 'p09';

const canvas = document.getElementById('bench-canvas') as HTMLCanvasElement | null;
const hud = document.getElementById('bench-hud');
if (canvas === null || hud === null) {
  throw new Error('Missing #bench-canvas or #bench-hud element');
}

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setSize(window.innerWidth, window.innerHeight, false);

const gl = renderer.getContext();
let gpuRenderer = String(gl.getParameter(gl.RENDERER) ?? 'unknown');
const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
if (debugExt !== null) {
  const unmasked = gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL);
  if (typeof unmasked === 'string' && unmasked.trim().length > 0) {
    gpuRenderer = unmasked.trim();
  }
}

const scene = new THREE.Scene();
scene.background = new THREE.Color('#13171e');

// Match CadViewport Z-up right-handed perspective camera & studio lighting rig.
const camera = new THREE.PerspectiveCamera(
  38,
  Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
  0.1,
  20_000,
);
camera.up.set(0, 0, 1);

const hemiLight = new THREE.HemisphereLight('#f2f6ff', '#283244', 1.05);
hemiLight.position.set(0, 0, 200);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#ffffff', 1.45);
keyLight.position.set(110, -90, 140);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight('#9ec4ff', 0.65);
fillLight.position.set(-100, 110, 60);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight('#6b85b3', 0.4);
rimLight.position.set(0, 120, -90);
scene.add(rimLight);

const material = new THREE.MeshStandardMaterial({
  color: '#6b9be2',
  metalness: 0.14,
  roughness: 0.42,
});

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = false;
controls.target.set(0, 0, 0);

let instanceCount = 1;
let orbitRadius = 180;
let orbitElevation = 55;

if (mode === 'p09') {
  // P-09: >= 1,000,000 triangles solid BufferGeometry framed completely inside frustum.
  // SphereGeometry(40, 1000, 504) produces 1000 * (504 - 1) * 2 = 1,006,000 triangles.
  const geometry = new THREE.SphereGeometry(40, 1000, 504);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  instanceCount = 1;
  orbitRadius = 190;
  orbitElevation = 60;
} else {
  // P-10 & A-03 synthetic proxy: 500 instanced parts × 10,000 tris = 5,000,000 triangles.
  // TorusKnotGeometry(3.5, 1.0, 250, 20) produces exactly 250 * 20 * 2 = 10,000 triangles.
  const partGeometry = new THREE.TorusKnotGeometry(3.5, 1.0, 250, 20);
  instanceCount = 500;
  const instanced = new THREE.InstancedMesh(partGeometry, material, instanceCount);
  instanced.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const nx = 10;
  const ny = 10;
  const nz = 5;
  const spacing = 14;
  let idx = 0;
  for (let iz = 0; iz < nz; iz++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        dummy.position.set(
          (ix - (nx - 1) * 0.5) * spacing,
          (iy - (ny - 1) * 0.5) * spacing,
          (iz - (nz - 1) * 0.5) * spacing,
        );
        dummy.rotation.set(0.2 * iz, 0.15 * ix, 0.25 * iy);
        dummy.updateMatrix();
        instanced.setMatrixAt(idx, dummy.matrix);
        idx += 1;
      }
    }
  }
  instanced.instanceMatrix.needsUpdate = true;
  scene.add(instanced);
  orbitRadius = 380;
  orbitElevation = 135;
}

let azimuth = 0;
let totalFrames = 0;
let webglError = 0;
let renderedTriangles = 0;

function renderOrbitFrame(): void {
  azimuth += 0.018;
  camera.position.set(
    Math.cos(azimuth) * orbitRadius,
    Math.sin(azimuth) * orbitRadius,
    orbitElevation,
  );
  controls.update();
  renderer.render(scene, camera);
  renderedTriangles = renderer.info.render.triangles;
  totalFrames += 1;
  hud!.dataset['frames'] = String(totalFrames);
}

// Render initial frame, check WebGL error once after upload, then run continuous rAF orbit loop.
renderOrbitFrame();
const initErr = gl.getError();
if (initErr !== gl.NO_ERROR) {
  webglError = initErr;
}

hud.dataset['mode'] = mode;
hud.dataset['gpuRenderer'] = gpuRenderer;
hud.dataset['triangles'] = String(renderedTriangles);
hud.dataset['instances'] = String(instanceCount);
hud.dataset['webglError'] = String(webglError);
hud.dataset['ready'] = 'true';
hud.textContent = `mode=${mode} | instances=${String(instanceCount)} | tris=${renderedTriangles.toLocaleString()} | gpu=${gpuRenderer}`;

function animate(): void {
  renderOrbitFrame();
  window.requestAnimationFrame(animate);
}
window.requestAnimationFrame(animate);
