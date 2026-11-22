declare const ShapeIdBrand: unique symbol;

/** Opaque, kernel-owned identifier for an active B-Rep shape handle. */
export type ShapeId = string & {
  readonly [ShapeIdBrand]: never;
};

/** Immutable 3D Cartesian coordinate or vector in millimeters. */
export type Vec3 = readonly [number, number, number];

/** Parametric dimensions for an axis-aligned box spanning [0, width] x [0, height] x [0, depth]. */
export interface BoxParams {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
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
  getVolume(shapeId: ShapeId): number;
  getBoundingBox(shapeId: ShapeId): BoundingBox;
  tessellate(shapeId: ShapeId, options?: TessellationOptions): TessellatedMesh;
  exportStep(shapeId: ShapeId, options?: StepExportOptions): string;
  releaseShape(shapeId: ShapeId): void;
  dispose(): void;
}

function assertPositiveFinite(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`Box parameter "${name}" must be a positive finite number, received ${String(value)}`);
  }
}

/** Validate parametric box dimensions before sending them to the B-Rep kernel. */
export function validateBoxParams(params: BoxParams): void {
  assertPositiveFinite('width', params.width);
  assertPositiveFinite('height', params.height);
  assertPositiveFinite('depth', params.depth);
}
