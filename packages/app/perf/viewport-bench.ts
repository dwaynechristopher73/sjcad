import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { AffineMatrix3x4, TessellatedMesh } from '@sjcad/kernel';
import {
  AssemblyViewportRenderer,
  type AssemblyPrototypeGroup,
} from '../src/viewport/assembly-renderer.js';

type BenchMode = 'p09' | 'p10';

const params = new URLSearchParams(window.location.search);
const modeParam = params.get('mode');
const mode: BenchMode = modeParam === 'p10' ? 'p10' : 'p09';

const canvasEl = document.getElementById('bench-canvas') as HTMLCanvasElement | null;
const hudEl = document.getElementById('bench-hud');
if (canvasEl === null || hudEl === null) {
  throw new Error('Missing #bench-canvas or #bench-hud element');
}
const canvas: HTMLCanvasElement = canvasEl;
const hud: HTMLElement = hudEl;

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

function unpackOcctPrototypes(buffer: ArrayBuffer): readonly TessellatedMesh[] {
  const view = new DataView(buffer);
  let offset = 0;
  const protoCount = view.getUint32(offset, true);
  offset += 4;
  const meshes: TessellatedMesh[] = [];
  for (let i = 0; i < protoCount; i += 1) {
    const vertexCount = view.getUint32(offset, true);
    offset += 4;
    const indexCount = view.getUint32(offset, true);
    offset += 4;
    const posBytes = vertexCount * 3 * 4;
    const normBytes = vertexCount * 3 * 4;
    const idxBytes = indexCount * 4;
    const positions = new Float32Array(buffer.slice(offset, offset + posBytes));
    offset += posBytes;
    const normals = new Float32Array(buffer.slice(offset, offset + normBytes));
    offset += normBytes;
    const indices = new Uint32Array(buffer.slice(offset, offset + idxBytes));
    offset += idxBytes;
    meshes.push({
      positions,
      normals,
      indices,
      vertexCount,
      triangleCount: Math.floor(indexCount / 3),
    });
  }
  return meshes;
}

function buildSe3PlacementMatrix(
  tx: number,
  ty: number,
  tz: number,
  rx: number,
  ry: number,
  rz: number,
): AffineMatrix3x4 {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  return [
    cz * cy,
    cz * sy * sx - sz * cx,
    cz * sy * cx + sz * sx,
    tx,
    sz * cy,
    sz * sy * sx + cz * cx,
    sz * sy * cx - cz * sx,
    ty,
    -sy,
    cy * sx,
    cy * cx,
    tz,
  ];
}

async function initBench(): Promise<void> {
  let instanceCount = 1;
  let prototypeCount = 1;
  let orbitRadius = 180;
  let orbitElevation = 55;
  let benchSource = 'p09-sphere';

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
    // P-10 & A-03 real M5.1 OCCT-tessellated 500-part instanced assembly (>= 5,000,000 triangles).
    const resp = await fetch('/p10-occt-prototypes.bin');
    if (!resp.ok) {
      throw new Error(`Failed to fetch real OCCT prototypes payload: HTTP ${String(resp.status)}`);
    }
    const occtMeshes = unpackOcctPrototypes(await resp.arrayBuffer());
    if (occtMeshes.length === 0) {
      throw new Error('OCCT prototypes payload contained 0 meshes');
    }

    const assemblyRenderer = new AssemblyViewportRenderer();
    const palette = ['#6b9be2', '#38bdf8', '#94a3b8', '#f59e0b', '#34d399'];
    const totalInstances = 500;
    const perProto = Math.floor(totalInstances / occtMeshes.length);
    const nx = 10;
    const ny = 10;
    const nz = 5;
    const spacing = 16;

    const groups: AssemblyPrototypeGroup[] = [];
    let globalIdx = 0;
    for (let p = 0; p < occtMeshes.length; p += 1) {
      const count = p === occtMeshes.length - 1 ? totalInstances - globalIdx : perProto;
      const instances = [];
      for (let i = 0; i < count; i += 1) {
        const ix = globalIdx % nx;
        const iy = Math.floor(globalIdx / nx) % ny;
        const iz = Math.floor(globalIdx / (nx * ny));
        const tx = (ix - (nx - 1) * 0.5) * spacing;
        const ty = (iy - (ny - 1) * 0.5) * spacing;
        const tz = (iz - (nz - 1) * 0.5) * spacing;
        instances.push({
          instanceId: `occt-p${String(p)}-${String(globalIdx)}`,
          matrix3x4: buildSe3PlacementMatrix(tx, ty, tz, 0.2 * iz, 0.15 * ix, 0.25 * iy),
        });
        globalIdx += 1;
      }
      groups.push({
        partId: `occt-proto-${String(p)}`,
        mesh: occtMeshes[p]!,
        defaultColorHex: palette[p % palette.length]!,
        instances,
      });
    }

    const stats = assemblyRenderer.setAssemblyScene(groups);
    scene.add(assemblyRenderer.group);
    instanceCount = stats.instanceCount;
    prototypeCount = stats.prototypeCount;
    benchSource = 'real-occt-m51';
    orbitRadius = 420;
    orbitElevation = 145;
  }

  let azimuth = 0;
  let totalFrames = 0;
  let webglError = 0;
  let renderedTriangles = 0;

  const renderOrbitFrame = (): void => {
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
    hud.dataset['frames'] = String(totalFrames);
  };

  // Render initial frame, check WebGL error once after upload, then run continuous rAF orbit loop.
  renderOrbitFrame();
  const initErr = gl.getError();
  if (initErr !== gl.NO_ERROR) {
    webglError = initErr;
  }

  hud.dataset['mode'] = mode;
  hud.dataset['source'] = benchSource;
  hud.dataset['prototypes'] = String(prototypeCount);
  hud.dataset['gpuRenderer'] = gpuRenderer;
  hud.dataset['triangles'] = String(renderedTriangles);
  hud.dataset['instances'] = String(instanceCount);
  hud.dataset['webglError'] = String(webglError);
  hud.dataset['ready'] = 'true';
  hud.textContent = `mode=${mode} | source=${benchSource} | protos=${String(prototypeCount)} | instances=${String(instanceCount)} | tris=${renderedTriangles.toLocaleString()} | gpu=${gpuRenderer}`;

  const animate = (): void => {
    renderOrbitFrame();
    window.requestAnimationFrame(animate);
  };
  window.requestAnimationFrame(animate);
}

void initBench().catch((error: unknown) => {
  hud.dataset['webglError'] = '-1';
  hud.textContent = `Bench init error: ${error instanceof Error ? error.message : String(error)}`;
});
