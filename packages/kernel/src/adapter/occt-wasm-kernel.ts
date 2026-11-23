import {
  BooleanOp,
  OcctKernel,
  type InitOptions,
  type ShapeHandle,
  type Vec3 as OcctVec3,
} from 'occt-wasm';
import {
  validateBoxParams,
  validateCylinderParams,
  validateSphereParams,
  validateVec3,
  type BoundingBox,
  type BoxParams,
  type BRepKernel,
  type CylinderParams,
  type PlanarFaceInfo,
  type ShapeId,
  type SphereParams,
  type StepExportOptions,
  type TessellatedMesh,
  type TessellatedMeshWithFaces,
  type TessellationOptions,
  type Vec3,
} from '../port/brep-kernel.js';
import type {
  PlanarFaceSelector,
  SketchPlaneFrame,
  Vec2,
} from '../sketch/sketch-schema.js';
import type {
  SketchProfileLoop,
  SketchProfileRegion,
} from '../sketch/profile-extractor.js';

/** Initialization options for the OCCT WebAssembly kernel adapter. */
export interface OcctWasmKernelOptions {
  /** Optional explicit WASM asset URL/path or pre-fetched binary buffer. */
  readonly wasm?: string | ArrayBuffer | Uint8Array | undefined;
}

/** Upper bound used by occt-wasm@5.18.1 meshShape() when emitting face hashes. */
const FACE_HASH_UPPER_BOUND = 2_147_483_647;
const BOOLEAN_SIMPLIFY_ANGULAR_TOL_RAD = 1e-4;
const ARC_SPLIT_THRESHOLD_RAD = 1.5 * Math.PI;

function toOcctVec3(v: Vec3): OcctVec3 {
  return { x: v[0], y: v[1], z: v[2] };
}

function fromOcctVec3(v: OcctVec3): Vec3 {
  return [v.x, v.y, v.z];
}

function vecSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vecScale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function vecNegate(v: Vec3): Vec3 {
  return [-v[0], -v[1], -v[2]];
}

function vecDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function vecCross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vecNorm(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function vecNormalize(name: string, v: Vec3): Vec3 {
  validateVec3(name, v);
  const len = vecNorm(v);
  if (len <= 1e-12) {
    throw new RangeError(`Vector parameter "${name}" must have non-zero length`);
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

function point2DTo3D(frame: SketchPlaneFrame, pt: Vec2): Vec3 {
  return [
    frame.origin[0] + pt[0] * frame.xAxis[0] + pt[1] * frame.yAxis[0],
    frame.origin[1] + pt[0] * frame.xAxis[1] + pt[1] * frame.yAxis[1],
    frame.origin[2] + pt[0] * frame.xAxis[2] + pt[1] * frame.yAxis[2],
  ];
}

function circlePoint2D(center: Vec2, radius: number, angle: number): Vec2 {
  return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)];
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

  #releaseHandles(handles: readonly ShapeHandle[], keep?: ShapeHandle): void {
    for (const handle of handles) {
      if (handle === keep) {
        continue;
      }
      try {
        this.#occt.release(handle);
      } catch {
        // Best-effort cleanup of intermediate handles during error unwinding.
      }
    }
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

  #buildWireFromLoop(
    loop: SketchProfileLoop,
    frame: SketchPlaneFrame,
    toleranceMm: number,
    intermediates: ShapeHandle[],
  ): ShapeHandle {
    if (loop.segments.length === 0) {
      throw new RangeError(`Profile loop "${loop.id}" contains no segments`);
    }

    const edges: ShapeHandle[] = [];
    for (const seg of loop.segments) {
      if (seg.kind === 'line') {
        const p1 = point2DTo3D(frame, seg.start);
        const p2 = point2DTo3D(frame, seg.end);
        const edge = this.#occt.makeLineEdge(toOcctVec3(p1), toOcctVec3(p2));
        intermediates.push(edge);
        edges.push(edge);
      } else if (seg.kind === 'circle') {
        const center3D = point2DTo3D(frame, seg.center);
        const circleNormal = seg.ccw ? frame.normal : vecNegate(frame.normal);
        const edge = this.#occt.makeCircleEdge(
          toOcctVec3(center3D),
          toOcctVec3(circleNormal),
          seg.radius,
        );
        intermediates.push(edge);
        edges.push(edge);
      } else {
        // ADR 005 §4.3: always build circular arcs via makeArcEdge(start, mid, end),
        // splitting arcs with |sweepAngle| > 1.5π into two equal sub-arcs.
        if (Math.abs(seg.sweepAngle) > ARC_SPLIT_THRESHOLD_RAD) {
          const q1 = circlePoint2D(
            seg.center,
            seg.radius,
            seg.startAngle + 0.25 * seg.sweepAngle,
          );
          const q2 = circlePoint2D(
            seg.center,
            seg.radius,
            seg.startAngle + 0.75 * seg.sweepAngle,
          );
          const start3D = point2DTo3D(frame, seg.start);
          const q1_3D = point2DTo3D(frame, q1);
          const mid3D = point2DTo3D(frame, seg.mid);
          const q2_3D = point2DTo3D(frame, q2);
          const end3D = point2DTo3D(frame, seg.end);

          const e1 = this.#occt.makeArcEdge(
            toOcctVec3(start3D),
            toOcctVec3(q1_3D),
            toOcctVec3(mid3D),
          );
          intermediates.push(e1);
          edges.push(e1);

          const e2 = this.#occt.makeArcEdge(
            toOcctVec3(mid3D),
            toOcctVec3(q2_3D),
            toOcctVec3(end3D),
          );
          intermediates.push(e2);
          edges.push(e2);
        } else {
          const start3D = point2DTo3D(frame, seg.start);
          const mid3D = point2DTo3D(frame, seg.mid);
          const end3D = point2DTo3D(frame, seg.end);
          const edge = this.#occt.makeArcEdge(
            toOcctVec3(start3D),
            toOcctVec3(mid3D),
            toOcctVec3(end3D),
          );
          intermediates.push(edge);
          edges.push(edge);
        }
      }
    }

    const rawWire = this.#occt.makeWire(edges);
    intermediates.push(rawWire);

    const healedWire = this.#occt.healWire(rawWire, toleranceMm);
    intermediates.push(healedWire);
    return healedWire;
  }

  #runBooleanOp(
    op: BooleanOp,
    baseId: ShapeId,
    toolIds: readonly ShapeId[],
    fuzzyToleranceMm: number,
  ): ShapeId {
    this.#assertActive();
    if (toolIds.length === 0) {
      throw new RangeError('Boolean operation requires at least one tool shape');
    }
    if (!Number.isFinite(fuzzyToleranceMm) || fuzzyToleranceMm < 0) {
      throw new RangeError(
        `Boolean fuzzyToleranceMm must be a non-negative finite number, received ${String(fuzzyToleranceMm)}`,
      );
    }
    const baseHandle = this.#resolveHandle(baseId);
    const toolHandles = toolIds.map((id) => this.#resolveHandle(id));
    const evolution = this.#occt.booleanOp(op, [baseHandle], toolHandles, {
      fuzzyValue: fuzzyToleranceMm,
      simplifyAngularTolerance: BOOLEAN_SIMPLIFY_ANGULAR_TOL_RAD,
    });
    return this.#registerHandle(evolution.result);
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

  createPlanarFaceFromProfile(
    frame: SketchPlaneFrame,
    region: SketchProfileRegion,
    toleranceMm: number,
  ): ShapeId {
    this.#assertActive();
    validateVec3('frame.origin', frame.origin);
    validateVec3('frame.xAxis', frame.xAxis);
    validateVec3('frame.yAxis', frame.yAxis);
    validateVec3('frame.normal', frame.normal);
    if (!Number.isFinite(toleranceMm) || toleranceMm <= 0) {
      throw new RangeError(
        `Profile face toleranceMm must be a positive finite number, received ${String(toleranceMm)}`,
      );
    }

    const intermediates: ShapeHandle[] = [];
    let finalFace: ShapeHandle | undefined;

    try {
      const outerWire = this.#buildWireFromLoop(
        region.outerLoop,
        frame,
        toleranceMm,
        intermediates,
      );
      const baseFace = this.#occt.makeFace(outerWire);
      intermediates.push(baseFace);

      if (region.holeLoops.length === 0) {
        finalFace = baseFace;
      } else {
        // Verified empirically on occt-wasm@5.18.1 (XY circles & XZ polygons):
        // strictly CW holeLoops (signedArea < 0, circle ccw: false) produce valid
        // planar faces with exact analytical surface area and extruded volume.
        const holeWires: ShapeHandle[] = [];
        for (const holeLoop of region.holeLoops) {
          holeWires.push(this.#buildWireFromLoop(holeLoop, frame, toleranceMm, intermediates));
        }
        const holedFace = this.#occt.addHolesInFace(baseFace, holeWires);
        intermediates.push(holedFace);
        finalFace = holedFace;
      }

      return this.#registerHandle(finalFace);
    } finally {
      this.#releaseHandles(intermediates, finalFace);
    }
  }

  extrudeShape(shapeId: ShapeId, vector: Vec3): ShapeId {
    const handle = this.#resolveHandle(shapeId);
    validateVec3('vector', vector);
    if (vecNorm(vector) <= 1e-12) {
      throw new RangeError('Extrude vector must have non-zero length');
    }
    const extruded = this.#occt.extrude(handle, vector[0], vector[1], vector[2]);
    return this.#registerHandle(extruded);
  }

  revolveShape(
    shapeId: ShapeId,
    axisPoint: Vec3,
    axisDirection: Vec3,
    angleRad: number,
  ): ShapeId {
    const handle = this.#resolveHandle(shapeId);
    validateVec3('axisPoint', axisPoint);
    const normDir = vecNormalize('axisDirection', axisDirection);
    if (
      !Number.isFinite(angleRad) ||
      Math.abs(angleRad) <= 1e-12 ||
      Math.abs(angleRad) > 2 * Math.PI + 1e-9
    ) {
      throw new RangeError(
        `Revolve angleRad must be non-zero finite within [-2π, 2π], received ${String(angleRad)}`,
      );
    }
    const revolved = this.#occt.revolve(
      handle,
      { point: toOcctVec3(axisPoint), direction: toOcctVec3(normDir) },
      angleRad,
    );
    return this.#registerHandle(revolved);
  }

  translateShape(shapeId: ShapeId, offset: Vec3): ShapeId {
    const handle = this.#resolveHandle(shapeId);
    validateVec3('offset', offset);
    const translated = this.#occt.translate(handle, offset[0], offset[1], offset[2]);
    return this.#registerHandle(translated);
  }

  rotateShape(
    shapeId: ShapeId,
    axisPoint: Vec3,
    axisDirection: Vec3,
    angleRad: number,
  ): ShapeId {
    const handle = this.#resolveHandle(shapeId);
    validateVec3('axisPoint', axisPoint);
    const normDir = vecNormalize('axisDirection', axisDirection);
    if (!Number.isFinite(angleRad)) {
      throw new RangeError(`Rotate angleRad must be finite, received ${String(angleRad)}`);
    }
    const rotated = this.#occt.rotate(
      handle,
      { point: toOcctVec3(axisPoint), direction: toOcctVec3(normDir) },
      angleRad,
    );
    return this.#registerHandle(rotated);
  }

  booleanFuse(
    baseId: ShapeId,
    toolIds: readonly ShapeId[],
    fuzzyToleranceMm: number,
  ): ShapeId {
    return this.#runBooleanOp(BooleanOp.Fuse, baseId, toolIds, fuzzyToleranceMm);
  }

  booleanCut(
    baseId: ShapeId,
    toolIds: readonly ShapeId[],
    fuzzyToleranceMm: number,
  ): ShapeId {
    return this.#runBooleanOp(BooleanOp.Cut, baseId, toolIds, fuzzyToleranceMm);
  }

  booleanIntersect(
    baseId: ShapeId,
    toolIds: readonly ShapeId[],
    fuzzyToleranceMm: number,
  ): ShapeId {
    return this.#runBooleanOp(BooleanOp.Common, baseId, toolIds, fuzzyToleranceMm);
  }

  getVolume(shapeId: ShapeId): number {
    const handle = this.#resolveHandle(shapeId);
    return this.#occt.getVolume(handle);
  }

  getSurfaceArea(shapeId: ShapeId): number {
    const handle = this.#resolveHandle(shapeId);
    return this.#occt.getSurfaceArea(handle);
  }

  isValidShape(shapeId: ShapeId): boolean {
    const handle = this.#resolveHandle(shapeId);
    return this.#occt.isValid(handle);
  }

  getBoundingBox(shapeId: ShapeId): BoundingBox {
    const handle = this.#resolveHandle(shapeId);
    const bbox = this.#occt.getBoundingBox(handle, { precise: true });
    return {
      min: [bbox.xmin, bbox.ymin, bbox.zmin],
      max: [bbox.xmax, bbox.ymax, bbox.zmax],
    };
  }

  getPlanarFaces(shapeId: ShapeId): readonly PlanarFaceInfo[] {
    const handle = this.#resolveHandle(shapeId);
    const faces = this.#occt.getSubShapes(handle, 'face');
    const results: PlanarFaceInfo[] = [];

    try {
      for (let faceIndex = 0; faceIndex < faces.length; faceIndex++) {
        const face = faces[faceIndex]!;
        if (this.#occt.surfaceType(face) !== 'plane') {
          continue;
        }
        const data = this.#occt.surfaceData(face);
        if (data.kind !== 'plane') {
          continue;
        }

        // ADR 005 §4.2: surfaceData(face).normal ignores TopAbs_Orientation;
        // always check shapeOrientation(face) and negate when 'reversed'.
        let normal = vecNormalize('plane.normal', fromOcctVec3(data.normal));
        if (this.#occt.shapeOrientation(face) === 'reversed') {
          normal = vecNegate(normal);
        }

        const com = fromOcctVec3(this.#occt.getSurfaceCenterOfMass(face));
        const planeLoc = fromOcctVec3(data.location);
        const signedDist = vecDot(vecSub(com, planeLoc), normal);
        const origin = vecSub(com, vecScale(normal, signedDist));

        const rawX = fromOcctVec3(data.xDirection);
        const projX = vecSub(rawX, vecScale(normal, vecDot(rawX, normal)));
        let xAxis: Vec3;
        if (vecNorm(projX) > 1e-9) {
          xAxis = vecNormalize('plane.xAxis', projX);
        } else {
          const fallbackRef: Vec3 = Math.abs(normal[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
          xAxis = vecNormalize('plane.xAxisFallback', vecCross(fallbackRef, normal));
        }
        const yAxis = vecNormalize('plane.yAxis', vecCross(normal, xAxis));

        const area = this.#occt.getSurfaceArea(face);
        const faceHash = this.#occt.hashCode(face, FACE_HASH_UPPER_BOUND);

        results.push({
          faceIndex,
          frame: { origin, xAxis, yAxis, normal },
          area,
          faceHash,
        });
      }
      return results;
    } finally {
      this.#releaseHandles(faces);
    }
  }

  resolvePlanarFaceFrame(shapeId: ShapeId, selector: PlanarFaceSelector): SketchPlaneFrame {
    const planarFaces = this.getPlanarFaces(shapeId);
    if (planarFaces.length === 0) {
      throw new Error(`Shape "${shapeId}" has no planar faces to attach a sketch`);
    }

    const hintNormal = vecNormalize('selector.normalHint', selector.normalHint);
    validateVec3('selector.centroidHint', selector.centroidHint);

    // 1. Primary lookup by canonical 0-based faceIndex (verified against normalHint).
    const byIndex = planarFaces.find((f) => f.faceIndex === selector.faceIndex);
    if (byIndex !== undefined && vecDot(byIndex.frame.normal, hintNormal) > 0.999) {
      return byIndex.frame;
    }

    // 2. Fallback to geometric (normalHint, centroidHint) matching when topology shifts.
    let best: PlanarFaceInfo | undefined;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const face of planarFaces) {
      if (vecDot(face.frame.normal, hintNormal) <= 0.99) {
        continue;
      }
      const dist = vecNorm(vecSub(face.frame.origin, selector.centroidHint));
      if (dist < bestDist) {
        bestDist = dist;
        best = face;
      }
    }

    if (best === undefined) {
      throw new Error(
        `Failed to resolve planar face (index=${String(selector.faceIndex)}) on shape "${shapeId}"`,
      );
    }
    return best.frame;
  }

  tessellate(shapeId: ShapeId, options?: TessellationOptions): TessellatedMesh {
    const handle = this.#resolveHandle(shapeId);
    const rawMesh = this.#occt.tessellate(handle, {
      ...(options?.linearDeflection !== undefined
        ? { linearDeflection: options.linearDeflection }
        : {}),
      ...(options?.angularDeflection !== undefined
        ? { angularDeflection: options.angularDeflection }
        : {}),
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

  tessellateWithFaces(shapeId: ShapeId, options?: TessellationOptions): TessellatedMeshWithFaces {
    const handle = this.#resolveHandle(shapeId);
    const rawMesh = this.#occt.meshShape(handle, {
      ...(options?.linearDeflection !== undefined
        ? { linearDeflection: options.linearDeflection }
        : {}),
      ...(options?.angularDeflection !== undefined
        ? { angularDeflection: options.angularDeflection }
        : {}),
    });

    // Copy into standalone ArrayBuffers safe for zero-copy Worker transfer.
    const positions = new Float32Array(rawMesh.positions.length);
    positions.set(rawMesh.positions);

    const normals = new Float32Array(rawMesh.normals.length);
    normals.set(rawMesh.normals);

    const indices = new Uint32Array(rawMesh.indices.length);
    indices.set(rawMesh.indices);

    const vertexCount = positions.length / 3;
    const triangleCount = indices.length / 3;

    const rawGroups = rawMesh.faceGroups;
    const rawFaceCount = rawMesh.faceCount ?? (rawGroups !== undefined ? rawGroups.length / 3 : 0);
    const faceGroups = new Int32Array(rawFaceCount * 3);

    if (rawGroups !== undefined && rawFaceCount > 0) {
      // Map raw faceHash -> canonical 0-based TopExp::MapShapes('face') index (R5 §1.1).
      const subShapeHashes = this.#occt.subShapeHashes(handle, 'face', FACE_HASH_UPPER_BOUND);
      const hashToIndices = new Map<number, number[]>();
      for (let i = 0; i < subShapeHashes.length; i++) {
        const h = subShapeHashes[i]!;
        const list = hashToIndices.get(h);
        if (list !== undefined) {
          list.push(i);
        } else {
          hashToIndices.set(h, [i]);
        }
      }

      // Empirical catch on occt-wasm@5.18.1: raw meshShape().faceGroups emits
      // [indexStart, indexCount, faceHash] in index-buffer elements (3 * triangles).
      // Detect and normalize cleanly to canonical [triStart, triCount, faceIndex].
      let rawCountSum = 0;
      let allDivisibleBy3 = true;
      for (let g = 0; g < rawFaceCount; g++) {
        const s = rawGroups[g * 3]!;
        const c = rawGroups[g * 3 + 1]!;
        rawCountSum += c;
        if (s % 3 !== 0 || c % 3 !== 0) {
          allDivisibleBy3 = false;
        }
      }
      const scaleDivisor =
        allDivisibleBy3 && rawCountSum === indices.length && rawCountSum > triangleCount ? 3 : 1;

      const usedIndices = new Set<number>();
      for (let g = 0; g < rawFaceCount; g++) {
        const triStart = rawGroups[g * 3]! / scaleDivisor;
        const triCount = rawGroups[g * 3 + 1]! / scaleDivisor;
        const faceHash = rawGroups[g * 3 + 2]!;

        let faceIndex = -1;
        // Prefer direct positional match when hash matches subShapeHashes[g].
        if (g < subShapeHashes.length && subShapeHashes[g] === faceHash && !usedIndices.has(g)) {
          faceIndex = g;
        } else {
          const candidates = hashToIndices.get(faceHash);
          if (candidates !== undefined) {
            for (const cand of candidates) {
              if (!usedIndices.has(cand)) {
                faceIndex = cand;
                break;
              }
            }
          }
        }
        if (faceIndex === -1) {
          faceIndex = g;
        }
        usedIndices.add(faceIndex);

        faceGroups[g * 3] = triStart;
        faceGroups[g * 3 + 1] = triCount;
        faceGroups[g * 3 + 2] = faceIndex;
      }
    }

    return {
      positions,
      normals,
      indices,
      vertexCount,
      triangleCount,
      faceGroups,
      faceCount: rawFaceCount,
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
