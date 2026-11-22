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
  getVolume(shapeId: ShapeId): number;
  getBoundingBox(shapeId: ShapeId): BoundingBox;
  tessellate(shapeId: ShapeId, options?: TessellationOptions): TessellatedMesh;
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
