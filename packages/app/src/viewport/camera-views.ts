import * as THREE from 'three';
import type { BoundingBox } from '@sjcad/kernel';

export type CameraPreset = 'iso' | 'top' | 'bottom' | 'front' | 'back' | 'right' | 'left';

export interface CameraPose {
  readonly preset: CameraPreset | 'custom';
  readonly azimuthDeg: number;
  readonly elevationDeg: number;
  readonly cubeMatrixCss: string;
}

const PRESET_DIRECTIONS: Record<CameraPreset, THREE.Vector3> = {
  iso: new THREE.Vector3(1, -1, 0.85).normalize(),
  front: new THREE.Vector3(0, -1, 0),
  back: new THREE.Vector3(0, 1, 0),
  right: new THREE.Vector3(1, 0, 0),
  left: new THREE.Vector3(-1, 0, 0),
  // Small Y epsilon prevents OrbitControls polar singularity while keeping +X right and +Y screen-up.
  top: new THREE.Vector3(0, -1e-4, 1).normalize(),
  bottom: new THREE.Vector3(0, 1e-4, -1).normalize(),
};

export function getPresetDirection(preset: CameraPreset): THREE.Vector3 {
  return PRESET_DIRECTIONS[preset].clone();
}

export function computeBoundingFrame(
  boundingBox: BoundingBox | null,
  fovDeg: number,
  aspect: number,
): { readonly center: THREE.Vector3; readonly radius: number; readonly distance: number } {
  if (boundingBox === null) {
    return {
      center: new THREE.Vector3(0, 0, 0),
      radius: 40,
      distance: 135,
    };
  }

  const center = new THREE.Vector3(
    (boundingBox.min[0] + boundingBox.max[0]) * 0.5,
    (boundingBox.min[1] + boundingBox.max[1]) * 0.5,
    (boundingBox.min[2] + boundingBox.max[2]) * 0.5,
  );
  const size = new THREE.Vector3(
    boundingBox.max[0] - boundingBox.min[0],
    boundingBox.max[1] - boundingBox.min[1],
    boundingBox.max[2] - boundingBox.min[2],
  );
  const radius = Math.max(size.length() * 0.5, 5);
  const vFovRad = THREE.MathUtils.degToRad(fovDeg);
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad * 0.5) * Math.max(aspect, 0.25));
  const limitingFov = Math.min(vFovRad, hFovRad);
  const distance = (radius / Math.sin(limitingFov * 0.5)) * 1.45;

  return { center, radius, distance };
}

/**
 * Computes CSS `matrix3d(...)` aligning a standard CSS 3D cube (Front face at +Z_css,
 * Top face at -Y_css, Right face at +X_css) to a Z-up Three.js camera.
 *
 * Transform: T = diag(1, -1, 1) * R_cam * B
 * where B maps CSS-local (u, v, w) -> CAD world (X, Y, Z):
 *   u -> (1, 0, 0), v -> (0, 0, -1), w -> (0, -1, 0)
 */
export function computeViewCubeCssMatrix(camera: THREE.Camera): string {
  camera.updateMatrixWorld();
  const m = camera.matrixWorldInverse.elements;
  // Column-major elements of R_cam:
  // col0 (X_cad): (m[0], m[1], m[2])
  // col1 (Y_cad): (m[4], m[5], m[6])
  // col2 (Z_cad): (m[8], m[9], m[10])
  const c0x = m[0] ?? 1;
  const c0y = -(m[1] ?? 0);
  const c0z = m[2] ?? 0;

  const c1x = -(m[8] ?? 0);
  const c1y = m[9] ?? 1;
  const c1z = -(m[10] ?? 0);

  const c2x = -(m[4] ?? 0);
  const c2y = m[5] ?? 0;
  const c2z = -(m[6] ?? 1);

  const values = [
    c0x, c0y, c0z, 0,
    c1x, c1y, c1z, 0,
    c2x, c2y, c2z, 0,
    0, 0, 0, 1,
  ].map((v) => (Math.abs(v) < 1e-6 ? '0' : v.toFixed(6)));

  return `matrix3d(${values.join(',')})`;
}

export function computeCameraPose(
  camera: THREE.Camera,
  target: THREE.Vector3,
): CameraPose {
  const offset = new THREE.Vector3().subVectors(camera.position, target);
  const len = offset.length();
  const dir = len > 1e-6 ? offset.divideScalar(len) : getPresetDirection('iso');

  // Azimuth: 0° = Front (-Y), +90° = Right (+X), ±180° = Back (+Y), -90° = Left (-X)
  const azimuthDeg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(dir.x, -dir.y)));
  const elevationDeg = Math.round(
    THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(dir.z, -1, 1))),
  );

  let matchedPreset: CameraPreset | 'custom' = 'custom';
  const cosThreshold = Math.cos(THREE.MathUtils.degToRad(3));
  for (const preset of ['iso', 'top', 'bottom', 'front', 'back', 'right', 'left'] as const) {
    if (dir.dot(PRESET_DIRECTIONS[preset]) >= cosThreshold) {
      matchedPreset = preset;
      break;
    }
  }

  return {
    preset: matchedPreset,
    azimuthDeg,
    elevationDeg,
    cubeMatrixCss: computeViewCubeCssMatrix(camera),
  };
}
