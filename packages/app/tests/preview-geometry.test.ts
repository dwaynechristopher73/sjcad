import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  createBoxPreviewGeometry,
  createExtrudePreviewGeometry,
  createLathePreviewGeometry,
  createPullArrowGroup,
  createShapePreviewGeometry,
  createSpherePreviewGeometry,
  createWireframePreviewGeometry,
  triangulatePolygon2D,
  type Vec2Point,
} from '../src/viewport/preview-geometry.js';

function polygonAreaFromTriangles(
  vertices: readonly Vec2Point[],
  indices: readonly number[],
): number {
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = vertices[indices[i]!]!;
    const b = vertices[indices[i + 1]!]!;
    const c = vertices[indices[i + 2]!]!;
    area += 0.5 * ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  }
  return area;
}

describe('Pre-Wave 7 Seam Prep: Lever 1B pure-TS preview geometry builders', () => {
  it('triangulates concave L-shape and holed square plate with exact signed area', () => {
    // Concave L-shape: 10x10 minus 5x5 corner -> area = 75
    const lShape: readonly Vec2Point[] = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 10 },
      { x: 0, y: 10 },
    ];
    const lTri = triangulatePolygon2D(lShape);
    expect(lTri.indices.length).toBe(12); // 4 triangles
    expect(polygonAreaFromTriangles(lTri.vertices, lTri.indices)).toBeCloseTo(75, 9);

    // 20x20 square with 8x8 centered square hole -> area = 400 - 64 = 336
    const outer: readonly Vec2Point[] = [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 20, y: 20 },
      { x: 0, y: 20 },
    ];
    const hole: readonly Vec2Point[] = [
      { x: 6, y: 6 },
      { x: 14, y: 6 },
      { x: 14, y: 14 },
      { x: 6, y: 14 },
    ];
    const holedTri = triangulatePolygon2D(outer, [hole]);
    expect(polygonAreaFromTriangles(holedTri.vertices, holedTri.indices)).toBeCloseTo(336, 9);
  });

  it('builds exact box, sphere, shape, extrude, lathe, wireframe, and pull-arrow geometries', () => {
    const box = createBoxPreviewGeometry(10, 20, 30);
    box.computeBoundingBox();
    expect(box.boundingBox?.min.toArray()).toEqual([-5, -10, -15]);
    expect(box.boundingBox?.max.toArray()).toEqual([5, 10, 15]);
    expect(box.getIndex()?.count).toBe(36);
    box.dispose();

    const sphere = createSpherePreviewGeometry(12, 32, 20);
    sphere.computeBoundingBox();
    expect(sphere.boundingBox?.min.x).toBeCloseTo(-12, 5);
    expect(sphere.boundingBox?.max.y).toBeCloseTo(12, 5);
    expect(sphere.getIndex()!.count).toBeGreaterThan(1000);
    sphere.dispose();

    const square: readonly Vec2Point[] = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    const shape = createShapePreviewGeometry(square);
    expect(shape.getIndex()?.count).toBe(6);
    shape.dispose();

    const ext = createExtrudePreviewGeometry(square, [], 15);
    ext.computeBoundingBox();
    expect(ext.boundingBox?.min.toArray()).toEqual([0, 0, 0]);
    expect(ext.boundingBox?.max.toArray()).toEqual([10, 10, 15]);
    expect(ext.getIndex()?.count).toBe(36);

    const wire = createWireframePreviewGeometry(ext);
    expect(wire.getAttribute('position').count).toBeGreaterThanOrEqual(24);
    wire.dispose();
    ext.dispose();

    const lathe = createLathePreviewGeometry(
      [
        { x: 5, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 5 },
        { x: 5, y: 5 },
        { x: 5, y: 0 },
      ],
      24,
      0,
      Math.PI * 2,
    );
    lathe.computeBoundingBox();
    expect(lathe.boundingBox?.max.x).toBeCloseTo(10, 4);
    expect(lathe.boundingBox?.max.y).toBeCloseTo(5, 4);
    lathe.dispose();

    const arrow = createPullArrowGroup(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(1, 2, 3),
      20,
      0x38bdf8,
      5.6,
      2.8,
    );
    expect(arrow.children).toHaveLength(2);
    expect(arrow.position.toArray()).toEqual([1, 2, 3]);
    const dirCheck = new THREE.Vector3(0, 1, 0).applyQuaternion(arrow.quaternion);
    expect(dirCheck.x).toBeCloseTo(0, 6);
    expect(dirCheck.y).toBeCloseTo(0, 6);
    expect(dirCheck.z).toBeCloseTo(1, 6);
  });
});
