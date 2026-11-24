import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { BoundingBox } from '@sjcad/kernel';
import {
  computeBoundingFrame,
  computeCameraPose,
  computeViewCubeCssMatrix,
  getPresetDirection,
  type CameraPreset,
} from '../src/viewport/camera-views.js';

const ALL_PRESETS: readonly CameraPreset[] = [
  'iso',
  'top',
  'bottom',
  'front',
  'back',
  'right',
  'left',
];

function makeZUpCamera(
  position: THREE.Vector3,
  target: THREE.Vector3 = new THREE.Vector3(0, 0, 0),
): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 10000);
  camera.up.set(0, 0, 1);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return camera;
}

function parseCssMatrix3d(css: string): number[] {
  const match = /^matrix3d\(([^)]+)\)$/.exec(css);
  expect(match).not.toBeNull();
  const parts = match![1]!.split(',');
  expect(parts).toHaveLength(16);
  return parts.map((p) => {
    expect(p).not.toBe('-0');
    expect(p).not.toBe('-0.000000');
    const num = Number(p);
    expect(Number.isFinite(num)).toBe(true);
    return num;
  });
}

describe('camera-views', () => {
  describe('getPresetDirection', () => {
    it('returns unit-length Z-up directions for all 7 named views', () => {
      for (const preset of ALL_PRESETS) {
        const dir = getPresetDirection(preset);
        expect(dir.length()).toBeCloseTo(1, 12);
      }

      expect(getPresetDirection('front').toArray()).toEqual([0, -1, 0]);
      expect(getPresetDirection('back').toArray()).toEqual([0, 1, 0]);
      expect(getPresetDirection('right').toArray()).toEqual([1, 0, 0]);
      expect(getPresetDirection('left').toArray()).toEqual([-1, 0, 0]);

      const isoExpected = new THREE.Vector3(1, -1, 0.85).normalize();
      expect(getPresetDirection('iso').distanceTo(isoExpected)).toBeLessThan(1e-12);
    });

    it('avoids polar gimbal singularity on top and bottom views while staying Z-up orthonormal', () => {
      const worldUp = new THREE.Vector3(0, 0, 1);
      const top = getPresetDirection('top');
      const bottom = getPresetDirection('bottom');

      // Top looks down from +Z with a slight -Y bias so +X is screen-right and +Y is screen-up.
      expect(top.z).toBeCloseTo(1, 6);
      expect(top.y).toBeLessThan(0);
      expect(Math.abs(top.y)).toBeCloseTo(1e-4, 8);
      expect(top.x).toBe(0);

      // Bottom looks up from -Z with a slight +Y bias.
      expect(bottom.z).toBeCloseTo(-1, 6);
      expect(bottom.y).toBeGreaterThan(0);
      expect(Math.abs(bottom.y)).toBeCloseTo(1e-4, 8);
      expect(bottom.x).toBe(0);

      for (const preset of ALL_PRESETS) {
        const dir = getPresetDirection(preset);
        const right = new THREE.Vector3().crossVectors(worldUp, dir);
        expect(right.length()).toBeGreaterThan(1e-6);
        right.normalize();
        const camUp = new THREE.Vector3().crossVectors(dir, right);
        expect(camUp.length()).toBeCloseTo(1, 10);
        expect(Math.abs(right.dot(dir))).toBeLessThan(1e-10);
        expect(Math.abs(camUp.dot(dir))).toBeLessThan(1e-10);
        expect(Math.abs(right.dot(camUp))).toBeLessThan(1e-10);
      }

      // Top view camera right vector must align with +X and camera up vector with +Y.
      const topRight = new THREE.Vector3().crossVectors(worldUp, top).normalize();
      const topUp = new THREE.Vector3().crossVectors(top, topRight).normalize();
      expect(topRight.x).toBeCloseTo(1, 6);
      expect(topUp.y).toBeCloseTo(1, 3);
    });

    it('returns defensive clones so caller mutation cannot corrupt presets', () => {
      const front = getPresetDirection('front');
      front.set(99, 99, 99);
      expect(getPresetDirection('front').toArray()).toEqual([0, -1, 0]);
    });
  });

  describe('computeBoundingFrame', () => {
    it('returns fallback center, radius, and distance when boundingBox is null', () => {
      const frame = computeBoundingFrame(null, 45, 16 / 9);
      expect(frame.center.toArray()).toEqual([0, 0, 0]);
      expect(frame.radius).toBe(40);
      expect(frame.distance).toBe(135);
    });

    it('frames a box using vertical FOV for wide aspect ratios (aspect >= 1)', () => {
      const bbox: BoundingBox = {
        min: [0, 0, 0],
        max: [20, 40, 60],
      };
      const fovDeg = 45;
      const frame = computeBoundingFrame(bbox, fovDeg, 16 / 9);

      const expectedRadius = Math.hypot(20, 40, 60) * 0.5;
      const vFovRad = THREE.MathUtils.degToRad(fovDeg);
      const expectedDistance = (expectedRadius / Math.sin(vFovRad * 0.5)) * 1.45;

      expect(frame.center.toArray()).toEqual([10, 20, 30]);
      expect(frame.radius).toBeCloseTo(expectedRadius, 10);
      expect(frame.distance).toBeCloseTo(expectedDistance, 10);
    });

    it('frames using horizontal FOV for narrow portrait aspect ratios (aspect < 1)', () => {
      const bbox: BoundingBox = {
        min: [-10, -10, -10],
        max: [10, 10, 10],
      };
      const fovDeg = 45;
      const wide = computeBoundingFrame(bbox, fovDeg, 1.5);
      const narrow = computeBoundingFrame(bbox, fovDeg, 0.5);

      const vFovRad = THREE.MathUtils.degToRad(fovDeg);
      const hFovRad = 2 * Math.atan(Math.tan(vFovRad * 0.5) * 0.5);
      const expectedNarrowDistance = (narrow.radius / Math.sin(hFovRad * 0.5)) * 1.45;

      expect(narrow.distance).toBeGreaterThan(wide.distance);
      expect(narrow.distance).toBeCloseTo(expectedNarrowDistance, 10);
    });

    it('clamps extreme narrow aspect ratios to 0.25 and tiny bounding boxes to minimum radius 5', () => {
      const tinyBox: BoundingBox = {
        min: [5, -3, 2],
        max: [5.1, -2.9, 2.1],
      };
      const clampedZero = computeBoundingFrame(tinyBox, 40, 0);
      const clampedMin = computeBoundingFrame(tinyBox, 40, 0.25);

      expect(clampedZero.center.x).toBeCloseTo(5.05, 10);
      expect(clampedZero.center.y).toBeCloseTo(-2.95, 10);
      expect(clampedZero.center.z).toBeCloseTo(2.05, 10);
      expect(clampedZero.radius).toBe(5);
      expect(clampedZero.distance).toBeCloseTo(clampedMin.distance, 12);
    });

    it('computes accurate center for fully negative coordinate bounding boxes', () => {
      const bbox: BoundingBox = {
        min: [-100, -50, -25],
        max: [-20, 10, 15],
      };
      const frame = computeBoundingFrame(bbox, 50, 1);
      expect(frame.center.toArray()).toEqual([-60, -20, -5]);
      expect(frame.radius).toBeCloseTo(Math.hypot(80, 60, 40) * 0.5, 10);
    });
  });

  describe('computeViewCubeCssMatrix', () => {
    it('produces the exact identity CSS matrix3d for the Front Z-up view', () => {
      const camera = makeZUpCamera(getPresetDirection('front').multiplyScalar(100));
      const css = computeViewCubeCssMatrix(camera);
      const values = parseCssMatrix3d(css);

      expect(values).toEqual([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
      // Entries below 1e-6 are formatted as exact '0' without decimal padding.
      expect(css).toBe('matrix3d(1.000000,0,0,0,0,1.000000,0,0,0,0,1.000000,0,0,0,0,1.000000)');
    });

    it('produces a proper orthonormal 3D rotation matrix (det = +1) for every preset view', () => {
      for (const preset of ALL_PRESETS) {
        const camera = makeZUpCamera(getPresetDirection(preset).multiplyScalar(120));
        const m = parseCssMatrix3d(computeViewCubeCssMatrix(camera));

        // Homogeneous last row & translation column.
        expect(m[3]).toBe(0);
        expect(m[7]).toBe(0);
        expect(m[11]).toBe(0);
        expect(m[12]).toBe(0);
        expect(m[13]).toBe(0);
        expect(m[14]).toBe(0);
        expect(m[15]).toBe(1);

        const c0 = new THREE.Vector3(m[0]!, m[1]!, m[2]!);
        const c1 = new THREE.Vector3(m[4]!, m[5]!, m[6]!);
        const c2 = new THREE.Vector3(m[8]!, m[9]!, m[10]!);

        expect(c0.length()).toBeCloseTo(1, 5);
        expect(c1.length()).toBeCloseTo(1, 5);
        expect(c2.length()).toBeCloseTo(1, 5);
        expect(Math.abs(c0.dot(c1))).toBeLessThan(1e-5);
        expect(Math.abs(c0.dot(c2))).toBeLessThan(1e-5);
        expect(Math.abs(c1.dot(c2))).toBeLessThan(1e-5);

        // Right-handed proper rotation: (c0 × c1) · c2 = +1.
        const det = new THREE.Vector3().crossVectors(c0, c1).dot(c2);
        expect(det).toBeCloseTo(1, 5);
      }
    });

    it('aligns Right (+X_css) and Top (-Y_css) cube faces toward +Z_css viewer for right and top views', () => {
      const rightCam = makeZUpCamera(getPresetDirection('right').multiplyScalar(100));
      const rightMat = new THREE.Matrix4().fromArray(
        parseCssMatrix3d(computeViewCubeCssMatrix(rightCam)),
      );
      const transformedRightFace = new THREE.Vector3(1, 0, 0).applyMatrix4(rightMat);
      expect(transformedRightFace.z).toBeCloseTo(1, 5);

      const topCam = makeZUpCamera(getPresetDirection('top').multiplyScalar(100));
      const topMat = new THREE.Matrix4().fromArray(
        parseCssMatrix3d(computeViewCubeCssMatrix(topCam)),
      );
      // CSS Top face is at -Y_css = (0, -1, 0)
      const transformedTopFace = new THREE.Vector3(0, -1, 0).applyMatrix4(topMat);
      expect(transformedTopFace.z).toBeCloseTo(1, 4);
    });
  });

  describe('computeCameraPose', () => {
    it('classifies all 7 named presets with expected azimuth and elevation around a non-zero target', () => {
      const target = new THREE.Vector3(25, -15, 40);

      const expectedAngles: Record<CameraPreset, { az: number; el: number }> = {
        front: { az: 0, el: 0 },
        right: { az: 90, el: 0 },
        left: { az: -90, el: 0 },
        back: { az: 180, el: 0 },
        top: { az: 0, el: 90 },
        bottom: { az: 180, el: -90 },
        iso: {
          az: 45,
          el: Math.round(
            THREE.MathUtils.radToDeg(Math.asin(0.85 / Math.hypot(1, -1, 0.85))),
          ),
        },
      };

      for (const preset of ALL_PRESETS) {
        const pos = target.clone().addScaledVector(getPresetDirection(preset), 150);
        const camera = makeZUpCamera(pos, target);
        const pose = computeCameraPose(camera, target);

        expect(pose.preset).toBe(preset);
        expect(Math.abs(pose.azimuthDeg)).toBe(Math.abs(expectedAngles[preset].az));
        if (expectedAngles[preset].az !== 180) {
          expect(pose.azimuthDeg).toBe(expectedAngles[preset].az);
        }
        expect(pose.elevationDeg).toBe(expectedAngles[preset].el);
        expect(pose.cubeMatrixCss).toBe(computeViewCubeCssMatrix(camera));
      }
    });

    it('matches a preset within the 3-degree cone and reports custom outside it', () => {
      const target = new THREE.Vector3(0, 0, 0);

      const withinCone = THREE.MathUtils.degToRad(2.5);
      const nearFrontPos = new THREE.Vector3(Math.sin(withinCone), -Math.cos(withinCone), 0).multiplyScalar(100);
      const nearPose = computeCameraPose(makeZUpCamera(nearFrontPos, target), target);
      expect(nearPose.preset).toBe('front');

      const outsideCone = THREE.MathUtils.degToRad(4);
      const offFrontPos = new THREE.Vector3(Math.sin(outsideCone), -Math.cos(outsideCone), 0).multiplyScalar(100);
      const offPose = computeCameraPose(makeZUpCamera(offFrontPos, target), target);
      expect(offPose.preset).toBe('custom');
      expect(offPose.azimuthDeg).toBe(4);
      expect(offPose.elevationDeg).toBe(0);
    });

    it('falls back safely to iso direction when camera position coincides with target', () => {
      const target = new THREE.Vector3(10, 20, 30);
      const camera = makeZUpCamera(target.clone(), target);
      const pose = computeCameraPose(camera, target);

      expect(pose.preset).toBe('iso');
      expect(pose.azimuthDeg).toBe(45);
      expect(pose.elevationDeg).toBe(31);
    });
  });
});
