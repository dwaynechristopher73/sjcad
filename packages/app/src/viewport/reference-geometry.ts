import * as THREE from 'three';

export type OriginPlaneId = 'front' | 'top' | 'right';

export interface OriginPlaneVisibility {
  readonly front: boolean;
  readonly top: boolean;
  readonly right: boolean;
}

function buildGridLines(
  halfExtent: number,
  step: number,
  majorEvery: number,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ground-grid';

  const minorPositions: number[] = [];
  const majorPositions: number[] = [];

  const count = Math.round(halfExtent / step);
  for (let i = -count; i <= count; i++) {
    const coord = i * step;
    const isMajor = i % majorEvery === 0;
    const target = isMajor ? majorPositions : minorPositions;

    // Skip exact X/Y origin lines so axis indicators stay crisp.
    if (i === 0) {
      continue;
    }

    // Line parallel to X
    target.push(-halfExtent, coord, 0, halfExtent, coord, 0);
    // Line parallel to Y
    target.push(coord, -halfExtent, 0, coord, halfExtent, 0);
  }

  const minorGeom = new THREE.BufferGeometry();
  minorGeom.setAttribute('position', new THREE.Float32BufferAttribute(minorPositions, 3));
  const minorMat = new THREE.LineBasicMaterial({
    color: '#252d3a',
    transparent: true,
    opacity: 0.75,
  });
  group.add(new THREE.LineSegments(minorGeom, minorMat));

  const majorGeom = new THREE.BufferGeometry();
  majorGeom.setAttribute('position', new THREE.Float32BufferAttribute(majorPositions, 3));
  const majorMat = new THREE.LineBasicMaterial({
    color: '#344155',
    transparent: true,
    opacity: 0.9,
  });
  group.add(new THREE.LineSegments(majorGeom, majorMat));

  return group;
}

function buildOriginAxes(axisLength: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'origin-axes';

  const makeAxis = (to: [number, number, number], color: string): THREE.Line => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, to[0], to[1], to[2]], 3));
    const mat = new THREE.LineBasicMaterial({ color });
    return new THREE.Line(geom, mat);
  };

  // Standard CAD RGB = XYZ
  group.add(makeAxis([axisLength, 0, 0], '#f87171')); // +X Red
  group.add(makeAxis([0, axisLength, 0], '#4ade80')); // +Y Green
  group.add(makeAxis([0, 0, axisLength], '#60a5fa')); // +Z Blue

  return group;
}

function buildOriginPlane(
  id: OriginPlaneId,
  size: number,
  color: string,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `origin-plane-${id}`;

  const planeGeom = new THREE.PlaneGeometry(size, size);
  const planeMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(planeGeom, planeMat);

  const borderGeom = new THREE.EdgesGeometry(planeGeom);
  const borderMat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.72,
  });
  const border = new THREE.LineSegments(borderGeom, borderMat);

  group.add(mesh, border);

  switch (id) {
    case 'top':
      // XY plane (z = 0) — PlaneGeometry already lies in XY
      break;
    case 'front':
      // XZ plane (y = 0)
      group.rotation.x = Math.PI * 0.5;
      break;
    case 'right':
      // YZ plane (x = 0)
      group.rotation.y = Math.PI * 0.5;
      break;
  }

  group.visible = false;
  return group;
}

/** Manages the XY ground grid, XYZ origin axes, and toggleable CAD Origin reference planes. */
export class ReferenceGeometry {
  readonly root = new THREE.Group();
  readonly #planes: Record<OriginPlaneId, THREE.Group>;

  constructor() {
    this.root.name = 'cad-reference-geometry';
    this.root.add(buildGridLines(200, 10, 5));
    this.root.add(buildOriginAxes(60));

    this.#planes = {
      front: buildOriginPlane('front', 120, '#60a5fa'),
      top: buildOriginPlane('top', 120, '#34d399'),
      right: buildOriginPlane('right', 120, '#f59e0b'),
    };
    this.root.add(this.#planes.front, this.#planes.top, this.#planes.right);
  }

  setOriginPlaneVisibility(visibility: OriginPlaneVisibility): void {
    this.#planes.front.visible = visibility.front;
    this.#planes.top.visible = visibility.top;
    this.#planes.right.visible = visibility.right;
  }

  dispose(): void {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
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
  }
}
