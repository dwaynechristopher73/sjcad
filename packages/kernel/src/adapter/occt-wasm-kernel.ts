import { OcctKernel, type InitOptions, type ShapeHandle } from 'occt-wasm';
import {
  validateBoxParams,
  validateCylinderParams,
  validateSphereParams,
  type BoundingBox,
  type BoxParams,
  type BRepKernel,
  type CylinderParams,
  type ShapeId,
  type SphereParams,
  type StepExportOptions,
  type TessellatedMesh,
  type TessellationOptions,
  type Vec3,
} from '../port/brep-kernel.js';

/** Initialization options for the OCCT WebAssembly kernel adapter. */
export interface OcctWasmKernelOptions {
  /** Optional explicit WASM asset URL/path or pre-fetched binary buffer. */
  readonly wasm?: string | ArrayBuffer | Uint8Array | undefined;
}

class OcctWasmBRepKernel implements BRepKernel {
  readonly #occt: OcctKernel;
  readonly #handles = new Map<ShapeId, ShapeHandle>();
  #nextId = 1;
  #disposed = false;

  constructor(occt: OcctKernel) {
    this.#occt = occt;
  }

  #assertActive(): void {
    if (this.#disposed) {
      throw new Error('BRepKernel has been disposed');
    }
  }

  #resolveHandle(shapeId: ShapeId): ShapeHandle {
    this.#assertActive();
    const handle = this.#handles.get(shapeId);
    if (handle === undefined) {
      throw new Error(`Unknown or released shape handle: ${shapeId}`);
    }
    return handle;
  }

  #registerHandle(nativeHandle: ShapeHandle): ShapeId {
    const shapeId = `shape-${String(this.#nextId++)}` as ShapeId;
    this.#handles.set(shapeId, nativeHandle);
    return shapeId;
  }

  #applyOrigin(rawHandle: ShapeHandle, origin: Vec3 | undefined): ShapeHandle {
    if (origin === undefined || (origin[0] === 0 && origin[1] === 0 && origin[2] === 0)) {
      return rawHandle;
    }
    try {
      const translated = this.#occt.translate(rawHandle, origin[0], origin[1], origin[2]);
      this.#occt.release(rawHandle);
      return translated;
    } catch (error: unknown) {
      this.#occt.release(rawHandle);
      throw error;
    }
  }

  createBox(params: BoxParams): ShapeId {
    this.#assertActive();
    validateBoxParams(params);
    const rawHandle = this.#occt.makeBox(params.width, params.depth, params.height);
    const positionedHandle = this.#applyOrigin(rawHandle, params.origin);
    return this.#registerHandle(positionedHandle);
  }

  createCylinder(params: CylinderParams): ShapeId {
    this.#assertActive();
    validateCylinderParams(params);
    const rawHandle = this.#occt.makeCylinder(params.radius, params.height);
    const positionedHandle = this.#applyOrigin(rawHandle, params.origin);
    return this.#registerHandle(positionedHandle);
  }

  createSphere(params: SphereParams): ShapeId {
    this.#assertActive();
    validateSphereParams(params);
    const rawHandle = this.#occt.makeSphere(params.radius);
    const positionedHandle = this.#applyOrigin(rawHandle, params.origin);
    return this.#registerHandle(positionedHandle);
  }

  makeCompound(shapeIds: readonly ShapeId[]): ShapeId {
    this.#assertActive();
    if (shapeIds.length === 0) {
      throw new RangeError('makeCompound requires at least one shape handle');
    }
    const nativeHandles: ShapeHandle[] = [];
    for (const shapeId of shapeIds) {
      nativeHandles.push(this.#resolveHandle(shapeId));
    }
    const compoundHandle = this.#occt.makeCompound(nativeHandles);
    return this.#registerHandle(compoundHandle);
  }

  getVolume(shapeId: ShapeId): number {
    const handle = this.#resolveHandle(shapeId);
    return this.#occt.getVolume(handle);
  }

  getBoundingBox(shapeId: ShapeId): BoundingBox {
    const handle = this.#resolveHandle(shapeId);
    const bbox = this.#occt.getBoundingBox(handle, { precise: true });
    return {
      min: [bbox.xmin, bbox.ymin, bbox.zmin],
      max: [bbox.xmax, bbox.ymax, bbox.zmax],
    };
  }

  tessellate(shapeId: ShapeId, options?: TessellationOptions): TessellatedMesh {
    const handle = this.#resolveHandle(shapeId);
    const rawMesh = this.#occt.tessellate(handle, {
      ...(options?.linearDeflection !== undefined ? { linearDeflection: options.linearDeflection } : {}),
      ...(options?.angularDeflection !== undefined ? { angularDeflection: options.angularDeflection } : {}),
    });

    // Always copy into standalone ArrayBuffers so Worker transfer never detaches WASM memory.
    const positions = new Float32Array(rawMesh.positions.length);
    positions.set(rawMesh.positions);

    const normals = new Float32Array(rawMesh.normals.length);
    normals.set(rawMesh.normals);

    const indices = new Uint32Array(rawMesh.indices.length);
    indices.set(rawMesh.indices);

    return {
      positions,
      normals,
      indices,
      vertexCount: positions.length / 3,
      triangleCount: indices.length / 3,
    };
  }

  exportStep(shapeId: ShapeId, options?: StepExportOptions): string {
    const handle = this.#resolveHandle(shapeId);
    const stepText = this.#occt.exportStep(handle, {
      unit: 'mm',
      ...(options?.schema !== undefined ? { schema: options.schema } : {}),
    });
    if (stepText.length === 0) {
      throw new Error('STEP export returned an empty document');
    }
    return stepText;
  }

  releaseShape(shapeId: ShapeId): void {
    this.#assertActive();
    const handle = this.#handles.get(shapeId);
    if (handle === undefined) {
      return;
    }
    this.#handles.delete(shapeId);
    this.#occt.release(handle);
  }

  getActiveShapeCount(): number {
    return this.#handles.size;
  }

  dispose(): void {
    if (this.#disposed) {
      return;
    }
    this.#disposed = true;
    this.#handles.clear();
    this.#occt[Symbol.dispose]();
  }
}

/** Initialize the headless OCCT WebAssembly kernel behind the SJ Cad BRepKernel port. */
export async function createOcctWasmKernel(options?: OcctWasmKernelOptions): Promise<BRepKernel> {
  const initOptions: InitOptions | undefined =
    options?.wasm !== undefined ? { wasm: options.wasm } : undefined;
  const occt = await OcctKernel.init(initOptions);
  return new OcctWasmBRepKernel(occt);
}
