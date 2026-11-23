import type { PlanarFaceSelector, SketchPlaneFrame } from '../sketch/sketch-schema.js';
import type { SketchProfileRegion } from '../sketch/profile-extractor.js';

declare const ShapeIdBrand: unique symbol;

/** Opaque, kernel-owned identifier for an active B-Rep shape handle. */
export type ShapeId = string & {
  readonly [ShapeIdBrand]: never;
};

/** Immutable 3D Cartesian coordinate or vector in millimeters (Z-up right-handed). */
export type Vec3 = readonly [number, number, number];

/** Parametric dimensions for an axis-aligned box spanning [ox, ox+width] x [oy, oy+depth] x [oz, oz+height]. */
export interface BoxParams {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly origin?: Vec3 | undefined;
}

/** Parametric dimensions for a cylinder aligned with +Z, base centered at origin. */
export interface CylinderParams {
  readonly radius: number;
  readonly height: number;
  readonly origin?: Vec3 | undefined;
}

/** Parametric dimensions for a sphere centered at origin. */
export interface SphereParams {
  readonly radius: number;
  readonly origin?: Vec3 | undefined;
}

/** Exact axis-aligned bounding box of a B-Rep shape. */
export interface BoundingBox {
  readonly min: Vec3;
  readonly max: Vec3;
}

/** Tessellation quality controls for triangle mesh generation. */
export interface TessellationOptions {
  readonly linearDeflection?: number | undefined;
  readonly angularDeflection?: number | undefined;
}

/** Standalone typed-array triangle mesh safe for zero-copy Worker transfer. */
export interface TessellatedMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly vertexCount: number;
  readonly triangleCount: number;
  /**
   * Optional normalized [triStart, triCount, faceIndex] triples where triStart/triCount
   * are 0-based triangle counts (index buffer offset = triStart * 3) and
   * faceIndex is the canonical 0-based TopExp::MapShapes("face") index.
   * Monotonically ordered by triStart for O(log F) raycast lookup.
   */
  readonly faceGroups?: Int32Array | undefined;
  readonly faceCount?: number | undefined;
}

/** Triangle mesh with normalized per-face triangle ranges for viewport face picking. */
export interface TessellatedMeshWithFaces extends TessellatedMesh {
  /**
   * Normalized [triStart, triCount, faceIndex] triples where triStart/triCount
   * are 0-based triangle counts (index buffer offset = triStart * 3) and
   * faceIndex is the canonical 0-based TopExp::MapShapes("face") index.
   */
  readonly faceGroups: Int32Array;
  readonly faceCount: number;
}

/** Planar B-Rep face metadata with outward-oriented right-handed sketch frame. */
export interface PlanarFaceInfo {
  readonly faceIndex: number;
  readonly frame: SketchPlaneFrame;
  readonly area: number;
  readonly faceHash: number;
}

/** Supported ISO-10303-21 STEP application protocols. */
export type StepSchema = 'AP203' | 'AP214' | 'AP242';

/** Options for ISO-10303-21 STEP export. */
export interface StepExportOptions {
  readonly schema?: StepSchema | undefined;
}

/** Headless B-Rep geometry kernel port owned by SJ Cad. */
export interface BRepKernel {
  createBox(params: BoxParams): ShapeId;
  createCylinder(params: CylinderParams): ShapeId;
  createSphere(params: SphereParams): ShapeId;
  makeCompound(shapeIds: readonly ShapeId[]): ShapeId;
  createPlanarFaceFromProfile(
    frame: SketchPlaneFrame,
    region: SketchProfileRegion,
    toleranceMm: number,
  ): ShapeId;
  extrudeShape(shapeId: ShapeId, vector: Vec3): ShapeId;
  revolveShape(
    shapeId: ShapeId,
    axisPoint: Vec3,
    axisDirection: Vec3,
    angleRad: number,
  ): ShapeId;
  translateShape(shapeId: ShapeId, offset: Vec3): ShapeId;
  rotateShape(
    shapeId: ShapeId,
    axisPoint: Vec3,
    axisDirection: Vec3,
    angleRad: number,
  ): ShapeId;
  booleanFuse(
    baseId: ShapeId,
    toolIds: readonly ShapeId[],
    fuzzyToleranceMm: number,
  ): ShapeId;
  booleanCut(
    baseId: ShapeId,
    toolIds: readonly ShapeId[],
    fuzzyToleranceMm: number,
  ): ShapeId;
  booleanIntersect(
    baseId: ShapeId,
    toolIds: readonly ShapeId[],
    fuzzyToleranceMm: number,
  ): ShapeId;
  getVolume(shapeId: ShapeId): number;
  getSurfaceArea(shapeId: ShapeId): number;
  isValidShape(shapeId: ShapeId): boolean;
  getBoundingBox(shapeId: ShapeId): BoundingBox;
  getPlanarFaces(shapeId: ShapeId): readonly PlanarFaceInfo[];
  resolvePlanarFaceFrame(shapeId: ShapeId, selector: PlanarFaceSelector): SketchPlaneFrame;
  tessellate(shapeId: ShapeId, options?: TessellationOptions): TessellatedMesh;
  tessellateWithFaces(shapeId: ShapeId, options?: TessellationOptions): TessellatedMeshWithFaces;
  exportStep(shapeId: ShapeId, options?: StepExportOptions): string;
  releaseShape(shapeId: ShapeId): void;
  getActiveShapeCount(): number;
  dispose(): void;
}

function assertPositiveFinite(primitive: string, name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(
      `${primitive} parameter "${name}" must be a positive finite number, received ${String(value)}`,
    );
  }
}

/** Validate a 3D coordinate tuple for finite numeric components. */
export function validateVec3(name: string, value: Vec3): void {
  const [x, y, z] = value;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    throw new RangeError(
      `Vector parameter "${name}" must contain finite numbers, received [${String(x)}, ${String(y)}, ${String(z)}]`,
    );
  }
}

/** Validate parametric box dimensions before sending them to the B-Rep kernel. */
export function validateBoxParams(params: BoxParams): void {
  assertPositiveFinite('Box', 'width', params.width);
  assertPositiveFinite('Box', 'depth', params.depth);
  assertPositiveFinite('Box', 'height', params.height);
  if (params.origin !== undefined) {
    validateVec3('origin', params.origin);
  }
}

/** Validate parametric cylinder dimensions before sending them to the B-Rep kernel. */
export function validateCylinderParams(params: CylinderParams): void {
  assertPositiveFinite('Cylinder', 'radius', params.radius);
  assertPositiveFinite('Cylinder', 'height', params.height);
  if (params.origin !== undefined) {
    validateVec3('origin', params.origin);
  }
}

/** Validate parametric sphere dimensions before sending them to the B-Rep kernel. */
export function validateSphereParams(params: SphereParams): void {
  assertPositiveFinite('Sphere', 'radius', params.radius);
  if (params.origin !== undefined) {
    validateVec3('origin', params.origin);
  }
}
