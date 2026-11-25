import {
  BooleanOp,
  JoinType,
  OcctError,
  OcctErrorCode,
  OcctKernel,
  SweepLaw,
  SweepMode,
  TransitionMode,
  type BooleanOpOptions as OcctBooleanOpOptions,
  type ChamferDistance as OcctChamferDistance,
  type Color3 as OcctColor3,
  type EvolutionData,
  type FilletRadius as OcctFilletRadius,
  type InitOptions,
  type LabelTag as OcctLabelTag,
  type Location as OcctLocation,
  type ShapeHandle,
  type SweepFullOptions,
  type Vec3 as OcctVec3,
  type XCAFDocument,
} from 'occt-wasm';
import {
  validateBoxParams,
  validateConeParams,
  validateCylinderParams,
  validateSphereParams,
  validateTorusParams,
  validateVec3,
  type AffineMatrix3x4,
  type BooleanOpOptions,
  type BoundingBox,
  type BoxParams,
  type BRepKernel,
  type ChamferEdgeSpec,
  type ConeParams,
  type CylinderParams,
  type EdgeDescriptorOptions,
  type EdgePointTangent,
  type FilletEdgeSpec,
  type InertiaTensor3x3,
  type LoftOptions,
  type LoftSectionInput,
  type PatternMode,
  type PlanarFaceInfo,
  type ProfileFaceWithEdges,
  type ShapeId,
  type ShapeMaxTolerances,
  type ShapeWithEvolution,
  type ShellJoinType,
  type ShellOptions,
  type SphereParams,
  type StandaloneBooleanOp,
  type StepExportOptions,
  type SurfaceAxisInfo,
  type SweepModeKind,
  type SweepOptions,
  type SweepShapeResult,
  type SweepSpineSpec,
  type SweepTransitionKind,
  type TessellatedMesh,
  type TessellatedMeshWithFaces,
  type TessellationOptions,
  type TorusParams,
  type Vec3,
  type XcafColor3,
  type XcafExportNode,
  type XcafImportedNode,
  type XcafImportResult,
  type XcafLocation,
  type XcafStepExportOptions,
} from '../port/brep-kernel.js';
import type {
  PlanarFaceSelector,
  SketchEntity,
  SketchPlaneFrame,
  SketchPointEntity,
  Vec2,
} from '../sketch/sketch-schema.js';
import type {
  SketchProfileLoop,
  SketchProfileRegion,
  SketchProfileSegment,
} from '../sketch/profile-extractor.js';
import {
  parseIndexedEvolution,
  TOP_ABS_FACE,
  TopologyOperationError,
  type BRepEvolution,
  type RawEdgeDescriptor,
  type RawFaceDescriptor,
} from '../topology/topology-naming.js';

/** Initialization options for the OCCT WebAssembly kernel adapter. */
export interface OcctWasmKernelOptions {
  /** Optional explicit WASM asset URL/path or pre-fetched binary buffer. */
  readonly wasm?: string | ArrayBuffer | Uint8Array | undefined;
}

/** Upper bound used by occt-wasm@5.18.1 meshShape() when emitting face hashes. */
const FACE_HASH_UPPER_BOUND = 2_147_483_647;
/** Prime upper bound for EvolutionData hash/indexed collection (R5 §2.1, ADR 010 §5). */
const EVOLUTION_HASH_UPPER_BOUND = 1_000_003;
const DEFAULT_BOOLEAN_SIMPLIFY_ANGULAR_TOL_RAD = 1e-4;
const ARC_SPLIT_THRESHOLD_RAD = 1.5 * Math.PI;
const RAD_TO_DEG = 180 / Math.PI;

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

function vecNormalizeSafe(v: Vec3): Vec3 {
  const len = vecNorm(v);
  if (len <= 1e-12 || !Number.isFinite(len)) {
    return [0, 0, 0];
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

function projectPoint3DTo2D(frame: SketchPlaneFrame, pt: Vec3): Vec2 {
  const rel = vecSub(pt, frame.origin);
  return [vecDot(rel, frame.xAxis), vecDot(rel, frame.yAxis)];
}

function circlePoint2D(center: Vec2, radius: number, angle: number): Vec2 {
  return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)];
}

function pointToLineSegmentDist2D(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-18) {
    return Math.hypot(p[0] - a[0], p[1] - a[1]);
  }
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function normalizeAnglePositive(angle: number): number {
  const twoPi = 2 * Math.PI;
  const mod = angle % twoPi;
  return mod < 0 ? mod + twoPi : mod;
}

function distanceToProfileSegment2D(pt: Vec2, seg: SketchProfileSegment): number {
  if (seg.kind === 'line') {
    return pointToLineSegmentDist2D(pt, seg.start, seg.end);
  }
  if (seg.kind === 'circle') {
    const r = Math.hypot(pt[0] - seg.center[0], pt[1] - seg.center[1]);
    return Math.abs(r - seg.radius);
  }
  const dx = pt[0] - seg.center[0];
  const dy = pt[1] - seg.center[1];
  const r = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const absSweep = Math.abs(seg.sweepAngle);
  const delta =
    seg.sweepAngle >= 0
      ? normalizeAnglePositive(angle - seg.startAngle)
      : normalizeAnglePositive(seg.startAngle - angle);
  if (delta <= absSweep + 1e-6) {
    return Math.abs(r - seg.radius);
  }
  const dStart = Math.hypot(pt[0] - seg.start[0], pt[1] - seg.start[1]);
  const dEnd = Math.hypot(pt[0] - seg.end[0], pt[1] - seg.end[1]);
  return Math.min(dStart, dEnd);
}

function toOcctBooleanOp(op: StandaloneBooleanOp): BooleanOp {
  switch (op) {
    case 'union':
      return BooleanOp.Fuse;
    case 'subtract':
      return BooleanOp.Cut;
    case 'intersect':
      return BooleanOp.Common;
  }
}

function toOcctJoinType(joinType: ShellJoinType | undefined): JoinType.Arc | JoinType.Intersection {
  if (joinType === 'intersection') {
    return JoinType.Intersection;
  }
  return JoinType.Arc;
}

function toOcctSweepMode(mode: SweepModeKind): SweepMode {
  switch (mode) {
    case 'fixed':
      return SweepMode.Fixed;
    case 'frenet':
      return SweepMode.Frenet;
    case 'fixedUp':
      return SweepMode.FixedUp;
    case 'parallel':
      return SweepMode.Parallel;
  }
}

function toOcctTransitionMode(mode: SweepTransitionKind): TransitionMode {
  switch (mode) {
    case 'transformed':
      return TransitionMode.Transformed;
    case 'rightCorner':
      return TransitionMode.RightCorner;
    case 'roundCorner':
      return TransitionMode.RoundCorner;
  }
}

/** 3x4 row-major affine matrix for pure translation by `offset`. */
function translationMatrix12(offset: Vec3): number[] {
  return [1, 0, 0, offset[0], 0, 1, 0, offset[1], 0, 0, 1, offset[2]];
}

/**
 * 3x4 row-major affine matrix for Rodrigues rotation by `angleRad` about the axis
 * passing through `origin` with unit direction `unitAxis`.
 */
function rotationMatrix12(origin: Vec3, unitAxis: Vec3, angleRad: number): number[] {
  const [ox, oy, oz] = origin;
  const [ux, uy, uz] = unitAxis;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const t = 1 - c;

  const r00 = t * ux * ux + c;
  const r01 = t * ux * uy - s * uz;
  const r02 = t * ux * uz + s * uy;

  const r10 = t * ux * uy + s * uz;
  const r11 = t * uy * uy + c;
  const r12 = t * uy * uz - s * ux;

  const r20 = t * ux * uz - s * uy;
  const r21 = t * uy * uz + s * ux;
  const r22 = t * uz * uz + c;

  const tx = ox - (r00 * ox + r01 * oy + r02 * oz);
  const ty = oy - (r10 * ox + r11 * oy + r12 * oz);
  const tz = oz - (r20 * ox + r21 * oy + r22 * oz);

  return [r00, r01, r02, tx, r10, r11, r12, ty, r20, r21, r22, tz];
}

function computeLoopCentroid3D(loop: SketchProfileLoop, frame: SketchPlaneFrame): Vec3 {
  let sx = 0;
  let sy = 0;
  let count = 0;
  for (const seg of loop.segments) {
    if (seg.kind === 'circle') {
      sx += seg.center[0];
      sy += seg.center[1];
      count += 1;
    } else if (seg.kind === 'line') {
      sx += seg.start[0];
      sy += seg.start[1];
      count += 1;
    } else {
      sx += seg.start[0] + seg.mid[0];
      sy += seg.start[1] + seg.mid[1];
      count += 2;
    }
  }
  const avg2D: Vec2 = count > 0 ? [sx / count, sy / count] : [0, 0];
  return point2DTo3D(frame, avg2D);
}

function emptyEvolution(faceCount: number, edgeCount: number): BRepEvolution {
  return {
    resultFaceCount: faceCount,
    resultEdgeCount: edgeCount,
    modifiedIndexed: [],
    generatedIndexed: [],
    deletedIndexed: [],
    edgeModifiedIndexed: [],
    edgeGeneratedIndexed: [],
    edgeDeletedIndexed: [],
    firstShapeIndexed: [],
    lastShapeIndexed: [],
    spineGeneratedIndexed: [],
  };
}

function convertEvolutionData(
  evo: EvolutionData,
  unmodifiedFaces?: readonly (readonly [number, number, number])[],
): BRepEvolution {
  return {
    resultFaceCount: evo.resultCounts[0] ?? 0,
    resultEdgeCount: evo.resultCounts[1] ?? 0,
    modifiedIndexed: [...evo.modifiedIndexed],
    generatedIndexed: [...evo.generatedIndexed],
    deletedIndexed: [...evo.deletedIndexed],
    edgeModifiedIndexed: [...evo.edgeModifiedIndexed],
    edgeGeneratedIndexed: [...evo.edgeGeneratedIndexed],
    edgeDeletedIndexed: [...evo.edgeDeletedIndexed],
    firstShapeIndexed: [...evo.firstShapeIndexed],
    lastShapeIndexed: [...evo.lastShapeIndexed],
    spineGeneratedIndexed: [...evo.spineGeneratedIndexed],
    ...(unmodifiedFaces !== undefined && unmodifiedFaces.length > 0 ? { unmodifiedFaces } : {}),
  };
}

function remapIndexedArray(
  data: readonly number[],
  inputSourceMap: readonly (readonly number[])[],
  resultFaceMap: readonly number[] | undefined,
  resultEdgeMap: readonly number[] | undefined,
): number[] {
  const remapped: number[] = [];
  for (const entry of parseIndexedEvolution(data)) {
    const srcMap = inputSourceMap[entry.inputIdx];
    const mappedSrc = srcMap?.[entry.sourcePos] ?? entry.sourcePos;
    const mappedTargets: { readonly kind: number; readonly resultPos: number }[] = [];
    for (const target of entry.targets) {
      let mappedPos = target.resultPos;
      if (target.kind === TOP_ABS_FACE && resultFaceMap !== undefined) {
        mappedPos = resultFaceMap[target.resultPos] ?? target.resultPos;
      } else if (target.kind === 6 && resultEdgeMap !== undefined) {
        mappedPos = resultEdgeMap[target.resultPos] ?? target.resultPos;
      }
      mappedTargets.push({ kind: target.kind, resultPos: mappedPos });
    }
    if (mappedTargets.length > 0) {
      remapped.push(entry.inputIdx, mappedSrc, mappedTargets.length);
      for (const t of mappedTargets) {
        remapped.push(t.kind, t.resultPos);
      }
    }
  }
  return remapped;
}

function remapDeletedPairs(
  data: readonly number[],
  inputSourceMap: readonly (readonly number[])[],
): number[] {
  const remapped: number[] = [];
  for (let i = 0; i + 1 < data.length; i += 2) {
    const inputIdx = data[i]!;
    const pos = data[i + 1]!;
    const mappedPos = inputSourceMap[inputIdx]?.[pos] ?? pos;
    remapped.push(inputIdx, mappedPos);
  }
  return remapped;
}

/**
 * Parse OCCT ASCII BREP `TShapes` vertex (`Ve`), edge (`Ed`), and face (`Fa`) tolerances.
 * Format verified against occt-wasm@5.18.1:
 *   - After `TShapes <N>`:
 *     - `Ve` -> next line token 0 is vertex tolerance (mm)
 *     - `Ed` -> next line token 0 is edge tolerance (mm)
 *     - `Fa` -> next line token 1 is face tolerance (mm) after naturalRestriction flag (`0`/`1`)
 */
function parseBrepMaxTolerances(brepText: string): ShapeMaxTolerances {
  const lines = brepText.split(/\r?\n/);
  const tShapesIndex = lines.findIndex((line) => /^TShapes\s+\d+$/.test(line.trim()));
  if (tShapesIndex === -1) {
    throw new Error('BREP serialization does not contain a TShapes section');
  }

  let maxVertexToleranceMm = 0;
  let maxEdgeToleranceMm = 0;
  let maxFaceToleranceMm = 0;
  let vertexCount = 0;
  let edgeCount = 0;
  let faceCount = 0;

  for (let i = tShapesIndex + 1; i < lines.length; i++) {
    const tag = lines[i]!.trim();
    if (tag === 'Ve') {
      const nextLine = lines[i + 1]?.trim();
      const token = nextLine?.split(/\s+/)[0];
      const tol = token !== undefined ? Number(token) : Number.NaN;
      if (!Number.isFinite(tol) || tol < 0) {
        throw new Error(`Invalid BREP vertex tolerance line: "${nextLine ?? ''}"`);
      }
      vertexCount += 1;
      if (tol > maxVertexToleranceMm) {
        maxVertexToleranceMm = tol;
      }
    } else if (tag === 'Ed') {
      const nextLine = lines[i + 1]?.trim();
      const token = nextLine?.split(/\s+/)[0];
      const tol = token !== undefined ? Number(token) : Number.NaN;
      if (!Number.isFinite(tol) || tol < 0) {
        throw new Error(`Invalid BREP edge tolerance line: "${nextLine ?? ''}"`);
      }
      edgeCount += 1;
      if (tol > maxEdgeToleranceMm) {
        maxEdgeToleranceMm = tol;
      }
    } else if (tag === 'Fa') {
      const nextLine = lines[i + 1]?.trim();
      const tokens = nextLine?.split(/\s+/);
      const token = tokens?.[1];
      const tol = token !== undefined ? Number(token) : Number.NaN;
      if (!Number.isFinite(tol) || tol < 0) {
        throw new Error(`Invalid BREP face tolerance line: "${nextLine ?? ''}"`);
      }
      faceCount += 1;
      if (tol > maxFaceToleranceMm) {
        maxFaceToleranceMm = tol;
      }
    }
  }

  if (vertexCount === 0 && edgeCount === 0 && faceCount === 0) {
    throw new Error('BREP TShapes section contained zero parsed vertices, edges, and faces');
  }

  return {
    maxVertexToleranceMm,
    maxEdgeToleranceMm,
    maxFaceToleranceMm,
    maxToleranceMm: Math.max(maxVertexToleranceMm, maxEdgeToleranceMm, maxFaceToleranceMm),
    vertexCount,
    edgeCount,
    faceCount,
  };
}

/**
 * Canonicalize OCCT ISO-10303-21 STEP output for byte-deterministic exports (ADR 011 K-08).
 * Strips wall-clock timestamps, AP203 date/time/timezone metadata, and monotonic translator
 * instance counters while preserving valid AP203/AP214/AP242 syntax.
 */
function canonicalizeStepText(stepText: string): string {
  let canonical = stepText.replace(/\r\n/g, '\n');

  // 1. Canonicalize wall-clock timestamp inside HEADER FILE_NAME(...).
  canonical = canonical.replace(
    /(FILE_NAME\([^;]*?)'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?'/,
    "$1'1970-01-01T00:00:00'",
  );

  // 2. Canonicalize monotonic OCCT process counter in PRODUCT(...) strings.
  canonical = canonical.replace(
    /('Open CASCADE STEP translator \d+(?:\.\d+)*)\s+\d+(')/g,
    '$1$2',
  );

  // 3. Canonicalize AP203 wall-clock date/time/timezone entities (preserving entity #refs).
  canonical = canonical.replace(
    /\bCALENDAR_DATE\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)/g,
    'CALENDAR_DATE(1970,1,1)',
  );
  canonical = canonical.replace(
    /\bLOCAL_TIME\(\s*\d+\s*,\s*\d+\s*,\s*(?:\$|\d+(?:\.\d*)?)\s*,\s*(#\d+)\s*\)/g,
    'LOCAL_TIME(0,0,$,$1)',
  );
  canonical = canonical.replace(
    /\bCOORDINATED_UNIVERSAL_TIME_OFFSET\(\s*\d+\s*,\s*(?:\$|\d+)\s*,\s*\.(?:AHEAD|BEHIND)\.\s*\)/g,
    'COORDINATED_UNIVERSAL_TIME_OFFSET(0,$,.AHEAD.)',
  );

  return canonical;
}

class OcctWasmBRepKernel implements BRepKernel {
  readonly #occt: OcctKernel;
  readonly #handles = new Map<ShapeId, ShapeHandle>();
  readonly #registeredHandles = new Set<ShapeHandle>();
  readonly #edgeAdjacencyCache = new Map<
    ShapeHandle,
    {
      readonly adjacentFaceIndices: readonly (readonly number[])[];
      readonly isSeam: readonly boolean[];
    }
  >();
  readonly #surfaceFlagsCache = new Map<
    ShapeHandle,
    { readonly hasSphere: boolean; readonly hasNonPlanar: boolean }
  >();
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
    this.#registeredHandles.add(nativeHandle);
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

  /**
   * Mandatory TopoDS_Compound unwrapping (ADR 010 §5, R5 §2.2).
   * Returns individual TopoDS_Solid handles; any newly extracted sub-handles are appended to `temps`.
   */
  #extractSolids(shape: ShapeHandle, temps: ShapeHandle[]): readonly ShapeHandle[] {
    if (this.#occt.isSolid(shape)) {
      return [shape];
    }
    if (this.#occt.isCompound(shape)) {
      const solids = this.#occt.getSubShapes(shape, 'solid');
      temps.push(...solids);
      if (solids.length === 0) {
        throw new TopologyOperationError(
          'INVALID_SOLID_OPERATION',
          'Compound shape contains no solid bodies for solid-only operation',
        );
      }
      return solids;
    }
    throw new TopologyOperationError(
      'INVALID_SOLID_OPERATION',
      `Solid-only operation requires a solid or solid compound, received "${this.#occt.getShapeType(shape)}"`,
    );
  }

  /**
   * Read-only query helper: identifies faces in `resultHandle` that survived untouched from
   * `inputHandles` (sharing exact underlying OCCT TopoDS_TShape identity via `isSame`).
   * Bracketed with `checkpoint()` / `releaseSince(mark)` — returns no ShapeHandles.
   */
  #collectUnmodifiedFaces(
    inputHandles: readonly ShapeHandle[],
    resultHandle: ShapeHandle,
    evo: EvolutionData,
  ): readonly (readonly [number, number, number])[] {
    const claimedResultFaces = new Set<number>();
    for (const entry of parseIndexedEvolution(evo.modifiedIndexed)) {
      for (const t of entry.targets) {
        if (t.kind === TOP_ABS_FACE) {
          claimedResultFaces.add(t.resultPos);
        }
      }
    }
    for (const entry of parseIndexedEvolution(evo.generatedIndexed)) {
      for (const t of entry.targets) {
        if (t.kind === TOP_ABS_FACE) {
          claimedResultFaces.add(t.resultPos);
        }
      }
    }
    for (const entry of parseIndexedEvolution(evo.edgeGeneratedIndexed)) {
      for (const t of entry.targets) {
        if (t.kind === TOP_ABS_FACE) {
          claimedResultFaces.add(t.resultPos);
        }
      }
    }

    const resultFaceCount = evo.resultCounts[0] ?? this.#occt.subShapeCount(resultHandle, 'face');
    if (claimedResultFaces.size >= resultFaceCount) {
      return [];
    }

    const deletedSet = new Set<string>();
    for (let i = 0; i + 1 < evo.deletedIndexed.length; i += 2) {
      deletedSet.add(`${String(evo.deletedIndexed[i]!)}:${String(evo.deletedIndexed[i + 1]!)}`);
    }

    const resultHashes = this.#occt.subShapeHashes(resultHandle, 'face', FACE_HASH_UPPER_BOUND);
    const inputHashBuckets: Map<number, number[]>[] = inputHandles.map((h) => {
      const hashes = this.#occt.subShapeHashes(h, 'face', FACE_HASH_UPPER_BOUND);
      const map = new Map<number, number[]>();
      for (let f = 0; f < hashes.length; f++) {
        const fh = hashes[f]!;
        const list = map.get(fh);
        if (list !== undefined) {
          list.push(f);
        } else {
          map.set(fh, [f]);
        }
      }
      return map;
    });

    const mark = this.#occt.checkpoint();
    try {
      const resultFaces = this.#occt.getSubShapes(resultHandle, 'face');
      const inputFacesPerInput = inputHandles.map((h) => this.#occt.getSubShapes(h, 'face'));
      const unmodified: (readonly [number, number, number])[] = [];

      for (let r = 0; r < resultFaces.length; r++) {
        if (claimedResultFaces.has(r)) {
          continue;
        }
        const rHash = resultHashes[r]!;
        const rFace = resultFaces[r]!;
        let matched = false;
        for (let inputIdx = 0; inputIdx < inputHashBuckets.length && !matched; inputIdx++) {
          const candidates = inputHashBuckets[inputIdx]!.get(rHash);
          if (candidates === undefined) {
            continue;
          }
          const inFaces = inputFacesPerInput[inputIdx]!;
          for (const fPos of candidates) {
            if (deletedSet.has(`${String(inputIdx)}:${String(fPos)}`)) {
              continue;
            }
            if (this.#occt.isSame(inFaces[fPos]!, rFace)) {
              unmodified.push([inputIdx, fPos, r]);
              matched = true;
              break;
            }
          }
        }
      }
      return unmodified;
    } finally {
      this.#occt.releaseSince(mark);
    }
  }

  /**
   * Read-only helper: maps each sub-shape index of `childHandle` to its 0-based index
   * inside `parentHandle` via hash pre-filter + exact `isSame`.
   */
  #mapSubShapeIndices(
    childHandle: ShapeHandle,
    parentHandle: ShapeHandle,
    kind: 'face' | 'edge',
  ): readonly number[] {
    if (childHandle === parentHandle) {
      const count = this.#occt.subShapeCount(childHandle, kind);
      return Array.from({ length: count }, (_, i) => i);
    }
    const parentHashes = this.#occt.subShapeHashes(parentHandle, kind, FACE_HASH_UPPER_BOUND);
    const childHashes = this.#occt.subShapeHashes(childHandle, kind, FACE_HASH_UPPER_BOUND);
    const buckets = new Map<number, number[]>();
    for (let i = 0; i < parentHashes.length; i++) {
      const h = parentHashes[i]!;
      const list = buckets.get(h);
      if (list !== undefined) {
        list.push(i);
      } else {
        buckets.set(h, [i]);
      }
    }

    const mark = this.#occt.checkpoint();
    try {
      const parentSubs = this.#occt.getSubShapes(parentHandle, kind);
      const childSubs = this.#occt.getSubShapes(childHandle, kind);
      const mapping: number[] = new Array<number>(childSubs.length).fill(-1);
      for (let c = 0; c < childSubs.length; c++) {
        const candidates = buckets.get(childHashes[c]!);
        if (candidates === undefined) {
          continue;
        }
        for (const p of candidates) {
          if (this.#occt.isSame(childSubs[c]!, parentSubs[p]!)) {
            mapping[c] = p;
            break;
          }
        }
      }
      return mapping;
    } finally {
      this.#occt.releaseSince(mark);
    }
  }

  /**
   * Read-only helper: computes edge adjacency and seam flags for a shape handle
   * without leaking any handles.
   */
  #inspectEdgeAdjacency(handle: ShapeHandle): {
    readonly adjacentFaceIndices: readonly (readonly number[])[];
    readonly isSeam: readonly boolean[];
  } {
    const cached = this.#edgeAdjacencyCache.get(handle);
    if (cached !== undefined) {
      return cached;
    }

    const faceHashes = this.#occt.subShapeHashes(handle, 'face', FACE_HASH_UPPER_BOUND);
    const edgeHashes = this.#occt.subShapeHashes(handle, 'edge', FACE_HASH_UPPER_BOUND);
    const e2f = this.#occt.edgeToFaceMap(handle, FACE_HASH_UPPER_BOUND);

    const faceHashToIndex = new Map<number, number>();
    for (let fi = 0; fi < faceHashes.length; fi++) {
      if (!faceHashToIndex.has(faceHashes[fi]!)) {
        faceHashToIndex.set(faceHashes[fi]!, fi);
      }
    }

    const edgeOccurrences = new Map<number, number>();
    const edgeFaceSet = new Map<number, Set<number>>();
    let cursor = 0;
    while (cursor + 1 < e2f.length) {
      const edgeHash = e2f[cursor++]!;
      const count = e2f[cursor++]!;
      edgeOccurrences.set(edgeHash, (edgeOccurrences.get(edgeHash) ?? 0) + 1);
      let set = edgeFaceSet.get(edgeHash);
      if (set === undefined) {
        set = new Set<number>();
        edgeFaceSet.set(edgeHash, set);
      }
      for (let k = 0; k < count && cursor < e2f.length; k++) {
        const fh = e2f[cursor++]!;
        const fi = faceHashToIndex.get(fh);
        if (fi !== undefined) {
          set.add(fi);
        }
      }
    }

    const adjacentFaceIndices: (readonly number[])[] = [];
    const isSeam: boolean[] = [];
    for (let ei = 0; ei < edgeHashes.length; ei++) {
      const eh = edgeHashes[ei]!;
      const faces = [...(edgeFaceSet.get(eh) ?? [])].sort((a, b) => a - b);
      const occ = edgeOccurrences.get(eh) ?? 0;
      adjacentFaceIndices.push(faces);
      // Empirical occt-wasm@5.18.1 lock: a seam edge on a closed solid appears >= 2 times
      // in edgeToFaceMap referencing the exact same single face.
      isSeam.push(faces.length === 1 && occ >= 2);
    }

    const result = { adjacentFaceIndices, isSeam };
    this.#edgeAdjacencyCache.set(handle, result);
    return result;
  }

  /**
   * Map OcctError.faultyEdges back to canonical 0-based edge indices of `rootHandle`.
   */
  #mapFaultyEdgesError(
    error: unknown,
    rootHandle: ShapeHandle,
    fallbackEdgeIndices: readonly number[],
  ): never {
    if (error instanceof TopologyOperationError) {
      throw error;
    }
    if (error instanceof OcctError) {
      const faultyIndices: number[] = [];
      if (error.faultyEdges !== undefined && error.faultyEdges.length > 0) {
        const mark = this.#occt.checkpoint();
        try {
          const allEdges = this.#occt.getSubShapes(rootHandle, 'edge');
          for (const faulty of error.faultyEdges) {
            for (let ei = 0; ei < allEdges.length; ei++) {
              if (this.#occt.isSame(faulty, allEdges[ei]!)) {
                if (!faultyIndices.includes(ei)) {
                  faultyIndices.push(ei);
                }
                break;
              }
            }
          }
        } finally {
          this.#occt.releaseSince(mark);
        }
      }

      if (
        faultyIndices.length > 0 ||
        error.code === OcctErrorCode.ConstructionFailed ||
        error.code === OcctErrorCode.KernelError
      ) {
        const resolved = faultyIndices.length > 0 ? faultyIndices : [...fallbackEdgeIndices];
        throw new TopologyOperationError('FAULTY_EDGES', error.message, {
          faultyEdgeIndices: resolved,
        });
      }
      throw new TopologyOperationError('INVALID_SOLID_OPERATION', error.message);
    }
    throw error;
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

  #runBooleanWithSimplifyFallback(
    op: BooleanOp,
    args: ShapeHandle[],
    tools: ShapeHandle[],
    options: OcctBooleanOpOptions,
  ): EvolutionData {
    // ShapeUpgrade_UnifySameDomain corruption (Defect #4) occurs on curved/periodic surfaces
    // (spheres, cylinders, cones, tori, splines). Gating the post-simplify `isValid` check on
    // handle-cached non-planar input detection validates all curved inputs while preserving
    // planar high-face-count boolean latency (`P-03`, `P-07`).
    const needsValidityGuard =
      (options.simplifyAngularTolerance ?? 0) > 0 &&
      (args.some((h) => this.#hasNonPlanarFace(h)) ||
        tools.some((h) => this.#hasNonPlanarFace(h)));
    const evo = this.#occt.booleanOp(op, args, tools, options);
    if (!needsValidityGuard) {
      return evo;
    }
    let valid = false;
    try {
      valid = this.#occt.isValid(evo.result);
    } catch (error: unknown) {
      this.#occt.release(evo.result);
      throw error;
    }
    if (valid) {
      return evo;
    }
    this.#occt.release(evo.result);
    return this.#occt.booleanOp(op, args, tools, {
      ...options,
      simplifyAngularTolerance: 0,
    });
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
    const evolution = this.#runBooleanWithSimplifyFallback(op, [baseHandle], toolHandles, {
      fuzzyValue: fuzzyToleranceMm,
      simplifyAngularTolerance: DEFAULT_BOOLEAN_SIMPLIFY_ANGULAR_TOL_RAD,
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

  createCone(params: ConeParams): ShapeId {
    this.#assertActive();
    validateConeParams(params);
    const rawHandle = this.#occt.makeCone(params.bottomRadius, params.topRadius, params.height);
    const positionedHandle = this.#applyOrigin(rawHandle, params.origin);
    return this.#registerHandle(positionedHandle);
  }

  createTorus(params: TorusParams): ShapeId {
    this.#assertActive();
    validateTorusParams(params);
    const rawHandle = this.#occt.makeTorus(params.majorRadius, params.minorRadius);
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
    return this.createPlanarFaceFromProfileWithEdges(frame, region, toleranceMm).shapeId;
  }

  #buildPlanarFaceWithEdges(
    frame: SketchPlaneFrame,
    region: SketchProfileRegion,
    toleranceMm: number,
    intermediates: ShapeHandle[],
  ): { readonly faceHandle: ShapeHandle; readonly edgeEntityIds: readonly string[] } {
    const outerWire = this.#buildWireFromLoop(
      region.outerLoop,
      frame,
      toleranceMm,
      intermediates,
    );
    const baseFace = this.#occt.makeFace(outerWire);
    intermediates.push(baseFace);

    let resultFace: ShapeHandle;
    if (region.holeLoops.length === 0) {
      resultFace = baseFace;
    } else {
      const holeWires: ShapeHandle[] = [];
      for (const holeLoop of region.holeLoops) {
        holeWires.push(this.#buildWireFromLoop(holeLoop, frame, toleranceMm, intermediates));
      }
      const holedFace = this.#occt.addHolesInFace(baseFace, holeWires);
      intermediates.push(holedFace);
      resultFace = holedFace;
    }

    // R5 §2.1 critical edge-indexing rule: inspect getSubShapes(face, 'edge') AFTER
    // makeFace/addHolesInFace so indices align 1:1 with extrudeWithHistory/revolveWithHistory/sweepWithHistory.
    const allSegments: SketchProfileSegment[] = [
      ...region.outerLoop.segments,
      ...region.holeLoops.flatMap((loop) => loop.segments),
    ];
    const faceEdges = this.#occt.getSubShapes(resultFace, 'edge');
    intermediates.push(...faceEdges);

    const edgeEntityIds: string[] = [];
    for (let i = 0; i < faceEdges.length; i++) {
      const edge = faceEdges[i]!;
      const { first, last } = this.#occt.curveParameters(edge);
      const mid3D = fromOcctVec3(this.#occt.curvePointAtParam(edge, 0.5 * (first + last)));
      const mid2D = projectPoint3DTo2D(frame, mid3D);
      const curveKind = this.#occt.curveType(edge);

      let bestEntityId = `edge-${String(i)}`;
      let bestDist = Number.POSITIVE_INFINITY;
      for (const seg of allSegments) {
        let dist = distanceToProfileSegment2D(mid2D, seg);
        const kindMatches =
          (curveKind === 'line' && seg.kind === 'line') ||
          (curveKind === 'circle' && (seg.kind === 'circle' || seg.kind === 'arc'));
        if (!kindMatches) {
          dist += 1e-3;
        }
        if (dist < bestDist) {
          bestDist = dist;
          bestEntityId = seg.sourceEntityId;
        }
      }
      edgeEntityIds.push(bestEntityId);
    }

    return { faceHandle: resultFace, edgeEntityIds };
  }

  #buildSpineWireFromSketch(
    frame: SketchPlaneFrame,
    entities: readonly SketchEntity[],
    entityIds: readonly string[] | undefined,
    toleranceMm: number,
    temps: ShapeHandle[],
  ): ShapeHandle {
    const pointMap = new Map<string, SketchPointEntity>();
    for (const entity of entities) {
      if (entity.kind === 'point') {
        pointMap.set(entity.id, entity);
      }
    }

    const orderedCurves: SketchEntity[] = [];
    if (entityIds !== undefined && entityIds.length > 0) {
      for (const id of entityIds) {
        const match = entities.find((e) => e.id === id);
        if (match === undefined || match.kind === 'point') {
          throw new RangeError(`Sweep spine references unknown or non-curve sketch entity "${id}"`);
        }
        orderedCurves.push(match);
      }
    } else {
      for (const entity of entities) {
        if (entity.kind !== 'point' && !entity.construction) {
          orderedCurves.push(entity);
        }
      }
    }

    if (orderedCurves.length === 0) {
      throw new RangeError('Sweep sketch spine contains no curve entities');
    }

    const edges: ShapeHandle[] = [];
    for (const entity of orderedCurves) {
      if (entity.kind === 'line') {
        const pStart = pointMap.get(entity.startPointId);
        const pEnd = pointMap.get(entity.endPointId);
        if (pStart === undefined || pEnd === undefined) {
          throw new RangeError(`Sweep spine line "${entity.id}" has missing endpoints`);
        }
        const edge = this.#occt.makeLineEdge(
          toOcctVec3(point2DTo3D(frame, [pStart.x, pStart.y])),
          toOcctVec3(point2DTo3D(frame, [pEnd.x, pEnd.y])),
        );
        temps.push(edge);
        edges.push(edge);
      } else if (entity.kind === 'circle') {
        const pCenter = pointMap.get(entity.centerPointId);
        if (pCenter === undefined) {
          throw new RangeError(`Sweep spine circle "${entity.id}" has missing center point`);
        }
        const edge = this.#occt.makeCircleEdge(
          toOcctVec3(point2DTo3D(frame, [pCenter.x, pCenter.y])),
          toOcctVec3(frame.normal),
          entity.radius,
        );
        temps.push(edge);
        edges.push(edge);
      } else if (entity.kind === 'arc') {
        const pCenter = pointMap.get(entity.centerPointId);
        const pStart = pointMap.get(entity.startPointId);
        const pEnd = pointMap.get(entity.endPointId);
        if (pCenter === undefined || pStart === undefined || pEnd === undefined) {
          throw new RangeError(`Sweep spine arc "${entity.id}" has missing endpoints`);
        }
        const startAngle = Math.atan2(pStart.y - pCenter.y, pStart.x - pCenter.x);
        const endAngle = Math.atan2(pEnd.y - pCenter.y, pEnd.x - pCenter.x);
        const rawDelta = entity.ccw
          ? normalizeAnglePositive(endAngle - startAngle)
          : -normalizeAnglePositive(startAngle - endAngle);
        const sweepAngle =
          Math.abs(rawDelta) <= 1e-12 ? (entity.ccw ? 2 * Math.PI : -2 * Math.PI) : rawDelta;
        const center2D: Vec2 = [pCenter.x, pCenter.y];
        const start2D: Vec2 = [pStart.x, pStart.y];
        const end2D: Vec2 = [pEnd.x, pEnd.y];
        const mid2D = circlePoint2D(center2D, entity.radius, startAngle + 0.5 * sweepAngle);

        if (Math.abs(sweepAngle) > ARC_SPLIT_THRESHOLD_RAD) {
          const q1 = circlePoint2D(center2D, entity.radius, startAngle + 0.25 * sweepAngle);
          const q2 = circlePoint2D(center2D, entity.radius, startAngle + 0.75 * sweepAngle);
          const e1 = this.#occt.makeArcEdge(
            toOcctVec3(point2DTo3D(frame, start2D)),
            toOcctVec3(point2DTo3D(frame, q1)),
            toOcctVec3(point2DTo3D(frame, mid2D)),
          );
          temps.push(e1);
          const e2 = this.#occt.makeArcEdge(
            toOcctVec3(point2DTo3D(frame, mid2D)),
            toOcctVec3(point2DTo3D(frame, q2)),
            toOcctVec3(point2DTo3D(frame, end2D)),
          );
          temps.push(e2);
          edges.push(e1, e2);
        } else {
          const edge = this.#occt.makeArcEdge(
            toOcctVec3(point2DTo3D(frame, start2D)),
            toOcctVec3(point2DTo3D(frame, mid2D)),
            toOcctVec3(point2DTo3D(frame, end2D)),
          );
          temps.push(edge);
          edges.push(edge);
        }
      }
    }

    const rawWire = this.#occt.makeWire(edges);
    temps.push(rawWire);
    const healedWire = this.#occt.healWire(rawWire, toleranceMm);
    temps.push(healedWire);
    return healedWire;
  }

  createPlanarFaceFromProfileWithEdges(
    frame: SketchPlaneFrame,
    region: SketchProfileRegion,
    toleranceMm: number,
  ): ProfileFaceWithEdges {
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
      const { faceHandle, edgeEntityIds } = this.#buildPlanarFaceWithEdges(
        frame,
        region,
        toleranceMm,
        intermediates,
      );
      finalFace = faceHandle;
      const shapeId = this.#registerHandle(finalFace);
      return { shapeId, edgeEntityIds };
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

  extrudeShapeWithHistory(shapeId: ShapeId, vector: Vec3): ShapeWithEvolution {
    const handle = this.#resolveHandle(shapeId);
    validateVec3('vector', vector);
    if (vecNorm(vector) <= 1e-12) {
      throw new RangeError('Extrude vector must have non-zero length');
    }
    const inputFaceHashes = this.#occt.subShapeHashes(handle, 'face', EVOLUTION_HASH_UPPER_BOUND);
    const evo = this.#occt.extrudeWithHistory(
      handle,
      vector[0],
      vector[1],
      vector[2],
      inputFaceHashes,
      EVOLUTION_HASH_UPPER_BOUND,
    );
    return {
      shapeId: this.#registerHandle(evo.result),
      evolution: convertEvolutionData(evo),
    };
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

  revolveShapeWithHistory(
    shapeId: ShapeId,
    axisPoint: Vec3,
    axisDirection: Vec3,
    angleRad: number,
  ): ShapeWithEvolution {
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
    const inputFaceHashes = this.#occt.subShapeHashes(handle, 'face', EVOLUTION_HASH_UPPER_BOUND);
    const evo = this.#occt.revolveWithHistory(
      handle,
      { point: toOcctVec3(axisPoint), direction: toOcctVec3(normDir) },
      angleRad,
      inputFaceHashes,
      EVOLUTION_HASH_UPPER_BOUND,
    );
    return {
      shapeId: this.#registerHandle(evo.result),
      evolution: convertEvolutionData(evo),
    };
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

  booleanOpWithHistory(
    op: StandaloneBooleanOp,
    baseId: ShapeId,
    toolIds: readonly ShapeId[],
    options: BooleanOpOptions,
  ): ShapeWithEvolution {
    this.#assertActive();
    if (toolIds.length === 0) {
      throw new RangeError('Boolean operation requires at least one tool shape');
    }
    if (!Number.isFinite(options.fuzzyToleranceMm) || options.fuzzyToleranceMm < 0) {
      throw new RangeError(
        `Boolean fuzzyToleranceMm must be non-negative finite, received ${String(options.fuzzyToleranceMm)}`,
      );
    }
    if (
      !Number.isFinite(options.simplifyAngularToleranceRad) ||
      options.simplifyAngularToleranceRad < 0
    ) {
      throw new RangeError(
        `Boolean simplifyAngularToleranceRad must be non-negative finite, received ${String(options.simplifyAngularToleranceRad)}`,
      );
    }

    const baseHandle = this.#resolveHandle(baseId);
    const toolHandles = toolIds.map((id) => this.#resolveHandle(id));
    const allInputs = [baseHandle, ...toolHandles];
    const inputFaceHashes: number[] = [];
    for (const h of allInputs) {
      inputFaceHashes.push(...this.#occt.subShapeHashes(h, 'face', EVOLUTION_HASH_UPPER_BOUND));
    }

    let evo: EvolutionData;
    try {
      evo = this.#runBooleanWithSimplifyFallback(toOcctBooleanOp(op), [baseHandle], toolHandles, {
        fuzzyValue: options.fuzzyToleranceMm,
        simplifyAngularTolerance: options.simplifyAngularToleranceRad,
        hashUpperBound: EVOLUTION_HASH_UPPER_BOUND,
        inputFaceHashes,
      });
    } catch (error: unknown) {
      if (error instanceof OcctError) {
        throw new TopologyOperationError('INVALID_SOLID_OPERATION', error.message);
      }
      throw error;
    }

    try {
      const unmodified = this.#collectUnmodifiedFaces(allInputs, evo.result, evo);
      return {
        shapeId: this.#registerHandle(evo.result),
        evolution: convertEvolutionData(evo, unmodified),
      };
    } catch (error: unknown) {
      this.#occt.release(evo.result);
      throw error;
    }
  }

  filletShape(
    shapeId: ShapeId,
    edges: readonly FilletEdgeSpec[],
    minFeatureSizeMm: number,
  ): ShapeWithEvolution {
    const handle = this.#resolveHandle(shapeId);
    if (edges.length === 0) {
      throw new RangeError('Fillet requires at least one edge specification');
    }
    if (!Number.isFinite(minFeatureSizeMm) || minFeatureSizeMm <= 0) {
      throw new RangeError(
        `Fillet minFeatureSizeMm must be positive finite, received ${String(minFeatureSizeMm)}`,
      );
    }

    for (const spec of edges) {
      if (typeof spec.radius === 'number') {
        if (!Number.isFinite(spec.radius) || spec.radius < minFeatureSizeMm) {
          throw new RangeError(
            `Fillet radius must be >= ${String(minFeatureSizeMm)} mm, received ${String(spec.radius)}`,
          );
        }
      } else {
        const { start, end } = spec.radius;
        if (
          !Number.isFinite(start) ||
          !Number.isFinite(end) ||
          start < 0 ||
          end < 0 ||
          Math.max(start, end) < minFeatureSizeMm
        ) {
          throw new RangeError(
            `Variable fillet radii must be non-negative with max >= ${String(minFeatureSizeMm)} mm`,
          );
        }
      }
    }

    const { isSeam } = this.#inspectEdgeAdjacency(handle);
    const temps: ShapeHandle[] = [];
    let finalHandle: ShapeHandle | undefined;
    const requestedEdgeIndices = edges.map((e) => e.edgeIndex);

    try {
      const allRootEdges = this.#occt.getSubShapes(handle, 'edge');
      temps.push(...allRootEdges);

      const validSpecs: { readonly spec: FilletEdgeSpec; readonly rootEdge: ShapeHandle }[] = [];
      for (const spec of edges) {
        if (spec.edgeIndex < 0 || spec.edgeIndex >= allRootEdges.length) {
          throw new TopologyOperationError(
            'MISSING_TOPOLOGY_REF',
            `Fillet edgeIndex ${String(spec.edgeIndex)} is out of bounds (${String(allRootEdges.length)} edges)`,
          );
        }
        if (isSeam[spec.edgeIndex] === true) {
          continue;
        }
        const rootEdge = allRootEdges[spec.edgeIndex]!;
        if (this.#occt.curveLength(rootEdge) <= minFeatureSizeMm) {
          continue;
        }
        validSpecs.push({ spec, rootEdge });
      }

      if (validSpecs.length === 0) {
        throw new TopologyOperationError(
          'INVALID_SOLID_OPERATION',
          'All requested fillet edges were filtered out as seam or degenerate edges',
          { faultyEdgeIndices: requestedEdgeIndices },
        );
      }

      const solids = this.#extractSolids(handle, temps);

      if (solids.length === 1) {
        const solid = solids[0]!;
        const solidFaceToRoot = this.#mapSubShapeIndices(solid, handle, 'face');
        const solidEdgeToRoot = this.#mapSubShapeIndices(solid, handle, 'edge');
        const solidEdges = this.#occt.getSubShapes(solid, 'edge');
        temps.push(...solidEdges);

        const targetHandles: ShapeHandle[] = [];
        const radii: OcctFilletRadius[] = [];
        for (const item of validSpecs) {
          const matchEdge =
            solid === handle
              ? item.rootEdge
              : solidEdges.find((se) => this.#occt.isSame(se, item.rootEdge));
          if (matchEdge !== undefined) {
            targetHandles.push(matchEdge);
            radii.push(
              typeof item.spec.radius === 'number'
                ? item.spec.radius
                : { start: item.spec.radius.start, end: item.spec.radius.end },
            );
          }
        }

        if (targetHandles.length === 0) {
          throw new TopologyOperationError(
            'MISSING_TOPOLOGY_REF',
            'None of the fillet edges belonged to the unwrapped solid',
          );
        }

        const inputFaceHashes = this.#occt.subShapeHashes(
          solid,
          'face',
          EVOLUTION_HASH_UPPER_BOUND,
        );
        let evo: EvolutionData;
        try {
          evo = this.#occt.filletWithHistory(
            solid,
            targetHandles,
            radii,
            inputFaceHashes,
            EVOLUTION_HASH_UPPER_BOUND,
          );
        } catch (error: unknown) {
          this.#mapFaultyEdgesError(error, handle, requestedEdgeIndices);
        }
        const resultHandle = evo.result;
        temps.push(resultHandle);

        const unmodifiedSolid = this.#collectUnmodifiedFaces([solid], resultHandle, evo);
        const unmodifiedRoot = unmodifiedSolid.map(
          ([inIdx, fp, rp]) => [inIdx, solidFaceToRoot[fp] ?? fp, rp] as const,
        );
        const mappedEvo: BRepEvolution = {
          resultFaceCount: evo.resultCounts[0] ?? 0,
          resultEdgeCount: evo.resultCounts[1] ?? 0,
          modifiedIndexed: remapIndexedArray(evo.modifiedIndexed, [solidFaceToRoot], undefined, undefined),
          generatedIndexed: remapIndexedArray(evo.generatedIndexed, [solidFaceToRoot], undefined, undefined),
          deletedIndexed: remapDeletedPairs(evo.deletedIndexed, [solidFaceToRoot]),
          edgeModifiedIndexed: remapIndexedArray(evo.edgeModifiedIndexed, [solidEdgeToRoot], undefined, undefined),
          edgeGeneratedIndexed: remapIndexedArray(evo.edgeGeneratedIndexed, [solidEdgeToRoot], undefined, undefined),
          edgeDeletedIndexed: remapDeletedPairs(evo.edgeDeletedIndexed, [solidEdgeToRoot]),
          firstShapeIndexed: [...evo.firstShapeIndexed],
          lastShapeIndexed: [...evo.lastShapeIndexed],
          spineGeneratedIndexed: [...evo.spineGeneratedIndexed],
          ...(unmodifiedRoot.length > 0 ? { unmodifiedFaces: unmodifiedRoot } : {}),
        };
        finalHandle = resultHandle;
        return {
          shapeId: this.#registerHandle(finalHandle),
          evolution: mappedEvo,
        };
      }

      // Multi-solid compound: map edges per owning solid, apply fillet per affected solid, re-wrap compound.
      const outputSolids: ShapeHandle[] = [];
      const perSolidEvos: {
        readonly solid: ShapeHandle;
        readonly outputSolid: ShapeHandle;
        readonly evo: BRepEvolution | null;
        readonly faceToRoot: readonly number[];
        readonly edgeToRoot: readonly number[];
      }[] = [];

      for (const solid of solids) {
        const solidEdges = this.#occt.getSubShapes(solid, 'edge');
        temps.push(...solidEdges);
        const faceToRoot = this.#mapSubShapeIndices(solid, handle, 'face');
        const edgeToRoot = this.#mapSubShapeIndices(solid, handle, 'edge');

        const localHandles: ShapeHandle[] = [];
        const localRadii: OcctFilletRadius[] = [];
        for (const item of validSpecs) {
          const matchEdge = solidEdges.find((se) => this.#occt.isSame(se, item.rootEdge));
          if (matchEdge !== undefined) {
            localHandles.push(matchEdge);
            localRadii.push(
              typeof item.spec.radius === 'number'
                ? item.spec.radius
                : { start: item.spec.radius.start, end: item.spec.radius.end },
            );
          }
        }

        if (localHandles.length === 0) {
          outputSolids.push(solid);
          perSolidEvos.push({ solid, outputSolid: solid, evo: null, faceToRoot, edgeToRoot });
          continue;
        }

        const inputFaceHashes = this.#occt.subShapeHashes(
          solid,
          'face',
          EVOLUTION_HASH_UPPER_BOUND,
        );
        let evo: EvolutionData;
        try {
          evo = this.#occt.filletWithHistory(
            solid,
            localHandles,
            localRadii,
            inputFaceHashes,
            EVOLUTION_HASH_UPPER_BOUND,
          );
        } catch (error: unknown) {
          this.#mapFaultyEdgesError(error, handle, requestedEdgeIndices);
        }
        temps.push(evo.result);
        outputSolids.push(evo.result);
        const localUnmodified = this.#collectUnmodifiedFaces([solid], evo.result, evo);
        perSolidEvos.push({
          solid,
          outputSolid: evo.result,
          evo: convertEvolutionData(evo, localUnmodified),
          faceToRoot,
          edgeToRoot,
        });
      }

      const compound = this.#occt.makeCompound(outputSolids);
      temps.push(compound);

      const combinedEvo = this.#combineMultiSolidEvolutions(handle, compound, perSolidEvos);
      finalHandle = compound;
      return {
        shapeId: this.#registerHandle(finalHandle),
        evolution: combinedEvo,
      };
    } finally {
      this.#releaseHandles(temps, finalHandle);
    }
  }

  chamferShape(
    shapeId: ShapeId,
    edges: readonly ChamferEdgeSpec[],
    minFeatureSizeMm: number,
  ): ShapeWithEvolution {
    const handle = this.#resolveHandle(shapeId);
    if (edges.length === 0) {
      throw new RangeError('Chamfer requires at least one edge specification');
    }
    if (!Number.isFinite(minFeatureSizeMm) || minFeatureSizeMm <= 0) {
      throw new RangeError(
        `Chamfer minFeatureSizeMm must be positive finite, received ${String(minFeatureSizeMm)}`,
      );
    }

    const firstKind = edges[0]!.kind;
    const isDistAngle = firstKind === 'distanceAngle';
    for (const spec of edges) {
      if ((spec.kind === 'distanceAngle') !== isDistAngle) {
        throw new RangeError('Cannot mix distanceAngle with symmetric/twoDistance in one chamfer call');
      }
      if (spec.kind === 'symmetric') {
        if (!Number.isFinite(spec.distance) || spec.distance < minFeatureSizeMm) {
          throw new RangeError(
            `Chamfer distance must be >= ${String(minFeatureSizeMm)} mm, received ${String(spec.distance)}`,
          );
        }
      } else if (spec.kind === 'twoDistance') {
        if (
          !Number.isFinite(spec.distance1) ||
          spec.distance1 < minFeatureSizeMm ||
          !Number.isFinite(spec.distance2) ||
          spec.distance2 < minFeatureSizeMm
        ) {
          throw new RangeError(
            `Chamfer twoDistance values must be >= ${String(minFeatureSizeMm)} mm`,
          );
        }
      } else {
        if (!Number.isFinite(spec.distance) || spec.distance < minFeatureSizeMm) {
          throw new RangeError(
            `Chamfer distance must be >= ${String(minFeatureSizeMm)} mm, received ${String(spec.distance)}`,
          );
        }
        const angleDeg = spec.angleRad * RAD_TO_DEG;
        if (!Number.isFinite(angleDeg) || angleDeg <= 0 || angleDeg >= 90) {
          throw new RangeError(
            `Chamfer distanceAngle must satisfy 0 < angleDeg < 90, received ${String(angleDeg)}°`,
          );
        }
      }
    }

    const { isSeam } = this.#inspectEdgeAdjacency(handle);
    const temps: ShapeHandle[] = [];
    let finalHandle: ShapeHandle | undefined;
    const requestedEdgeIndices = edges.map((e) => e.edgeIndex);

    try {
      const allRootEdges = this.#occt.getSubShapes(handle, 'edge');
      const allRootFaces = this.#occt.getSubShapes(handle, 'face');
      temps.push(...allRootEdges, ...allRootFaces);

      const validSpecs: {
        readonly spec: ChamferEdgeSpec;
        readonly rootEdge: ShapeHandle;
        readonly rootRefFace: ShapeHandle | undefined;
      }[] = [];

      for (const spec of edges) {
        if (spec.edgeIndex < 0 || spec.edgeIndex >= allRootEdges.length) {
          throw new TopologyOperationError(
            'MISSING_TOPOLOGY_REF',
            `Chamfer edgeIndex ${String(spec.edgeIndex)} is out of bounds (${String(allRootEdges.length)} edges)`,
          );
        }
        if (isSeam[spec.edgeIndex] === true) {
          continue;
        }
        const rootEdge = allRootEdges[spec.edgeIndex]!;
        if (this.#occt.curveLength(rootEdge) <= minFeatureSizeMm) {
          continue;
        }
        let rootRefFace: ShapeHandle | undefined;
        if (spec.kind !== 'symmetric' && spec.referenceFaceIndex !== undefined) {
          if (spec.referenceFaceIndex < 0 || spec.referenceFaceIndex >= allRootFaces.length) {
            throw new TopologyOperationError(
              'MISSING_TOPOLOGY_REF',
              `Chamfer referenceFaceIndex ${String(spec.referenceFaceIndex)} is out of bounds`,
            );
          }
          rootRefFace = allRootFaces[spec.referenceFaceIndex]!;
        }
        validSpecs.push({ spec, rootEdge, rootRefFace });
      }

      if (validSpecs.length === 0) {
        throw new TopologyOperationError(
          'INVALID_SOLID_OPERATION',
          'All requested chamfer edges were filtered out as seam or degenerate edges',
          { faultyEdgeIndices: requestedEdgeIndices },
        );
      }

      const solids = this.#extractSolids(handle, temps);

      const runOnSolid = (
        solid: ShapeHandle,
        solidEdges: readonly ShapeHandle[],
        solidFaces: readonly ShapeHandle[],
      ): EvolutionData | null => {
        const matched: {
          readonly spec: ChamferEdgeSpec;
          readonly edgeHandle: ShapeHandle;
          readonly refFaceHandle: ShapeHandle | undefined;
        }[] = [];
        for (const item of validSpecs) {
          const edgeHandle =
            solid === handle
              ? item.rootEdge
              : solidEdges.find((se) => this.#occt.isSame(se, item.rootEdge));
          if (edgeHandle === undefined) {
            continue;
          }
          let refFaceHandle: ShapeHandle | undefined;
          if (item.rootRefFace !== undefined) {
            refFaceHandle =
              solid === handle
                ? item.rootRefFace
                : solidFaces.find((sf) => this.#occt.isSame(sf, item.rootRefFace!));
          }
          matched.push({ spec: item.spec, edgeHandle, refFaceHandle });
        }
        if (matched.length === 0) {
          return null;
        }

        const inputFaceHashes = this.#occt.subShapeHashes(
          solid,
          'face',
          EVOLUTION_HASH_UPPER_BOUND,
        );
        const edgeHandles = matched.map((m) => m.edgeHandle);

        try {
          if (isDistAngle) {
            const distances = matched.map((m) =>
              m.spec.kind === 'distanceAngle' ? m.spec.distance : 0,
            );
            const anglesDeg = matched.map((m) =>
              m.spec.kind === 'distanceAngle' ? m.spec.angleRad * RAD_TO_DEG : 0,
            );
            const hasAllRefFaces = matched.every((m) => m.refFaceHandle !== undefined);
            const refFaces = hasAllRefFaces
              ? matched.map((m) => m.refFaceHandle!)
              : undefined;
            return this.#occt.chamferDistAngleWithHistory(
              solid,
              edgeHandles,
              distances,
              anglesDeg,
              inputFaceHashes,
              EVOLUTION_HASH_UPPER_BOUND,
              refFaces,
            );
          }

          const dists: OcctChamferDistance[] = matched.map((m) => {
            if (m.spec.kind === 'symmetric') {
              return m.spec.distance;
            }
            if (m.spec.kind === 'twoDistance') {
              return {
                distance1: m.spec.distance1,
                distance2: m.spec.distance2,
                ...(m.refFaceHandle !== undefined ? { referenceFace: m.refFaceHandle } : {}),
              };
            }
            return m.spec.distance;
          });
          return this.#occt.chamferWithHistory(
            solid,
            edgeHandles,
            dists,
            inputFaceHashes,
            EVOLUTION_HASH_UPPER_BOUND,
          );
        } catch (error: unknown) {
          this.#mapFaultyEdgesError(error, handle, requestedEdgeIndices);
        }
      };

      if (solids.length === 1) {
        const solid = solids[0]!;
        const solidFaceToRoot = this.#mapSubShapeIndices(solid, handle, 'face');
        const solidEdgeToRoot = this.#mapSubShapeIndices(solid, handle, 'edge');
        const solidEdges = solid === handle ? allRootEdges : this.#occt.getSubShapes(solid, 'edge');
        const solidFaces = solid === handle ? allRootFaces : this.#occt.getSubShapes(solid, 'face');
        if (solid !== handle) {
          temps.push(...solidEdges, ...solidFaces);
        }

        const evo = runOnSolid(solid, solidEdges, solidFaces);
        if (evo === null) {
          throw new TopologyOperationError(
            'MISSING_TOPOLOGY_REF',
            'None of the chamfer edges belonged to the unwrapped solid',
          );
        }
        const resultHandle = evo.result;
        temps.push(resultHandle);

        const unmodifiedSolid = this.#collectUnmodifiedFaces([solid], resultHandle, evo);
        const unmodifiedRoot = unmodifiedSolid.map(
          ([inIdx, fp, rp]) => [inIdx, solidFaceToRoot[fp] ?? fp, rp] as const,
        );
        const mappedEvo: BRepEvolution = {
          resultFaceCount: evo.resultCounts[0] ?? 0,
          resultEdgeCount: evo.resultCounts[1] ?? 0,
          modifiedIndexed: remapIndexedArray(evo.modifiedIndexed, [solidFaceToRoot], undefined, undefined),
          generatedIndexed: remapIndexedArray(evo.generatedIndexed, [solidFaceToRoot], undefined, undefined),
          deletedIndexed: remapDeletedPairs(evo.deletedIndexed, [solidFaceToRoot]),
          edgeModifiedIndexed: remapIndexedArray(evo.edgeModifiedIndexed, [solidEdgeToRoot], undefined, undefined),
          edgeGeneratedIndexed: remapIndexedArray(evo.edgeGeneratedIndexed, [solidEdgeToRoot], undefined, undefined),
          edgeDeletedIndexed: remapDeletedPairs(evo.edgeDeletedIndexed, [solidEdgeToRoot]),
          firstShapeIndexed: [...evo.firstShapeIndexed],
          lastShapeIndexed: [...evo.lastShapeIndexed],
          spineGeneratedIndexed: [...evo.spineGeneratedIndexed],
          ...(unmodifiedRoot.length > 0 ? { unmodifiedFaces: unmodifiedRoot } : {}),
        };
        finalHandle = resultHandle;
        return {
          shapeId: this.#registerHandle(finalHandle),
          evolution: mappedEvo,
        };
      }

      // Multi-solid compound path
      const outputSolids: ShapeHandle[] = [];
      const perSolidEvos: {
        readonly solid: ShapeHandle;
        readonly outputSolid: ShapeHandle;
        readonly evo: BRepEvolution | null;
        readonly faceToRoot: readonly number[];
        readonly edgeToRoot: readonly number[];
      }[] = [];

      for (const solid of solids) {
        const solidEdges = this.#occt.getSubShapes(solid, 'edge');
        const solidFaces = this.#occt.getSubShapes(solid, 'face');
        temps.push(...solidEdges, ...solidFaces);
        const faceToRoot = this.#mapSubShapeIndices(solid, handle, 'face');
        const edgeToRoot = this.#mapSubShapeIndices(solid, handle, 'edge');

        const evo = runOnSolid(solid, solidEdges, solidFaces);
        if (evo === null) {
          outputSolids.push(solid);
          perSolidEvos.push({ solid, outputSolid: solid, evo: null, faceToRoot, edgeToRoot });
        } else {
          temps.push(evo.result);
          outputSolids.push(evo.result);
          const localUnmodified = this.#collectUnmodifiedFaces([solid], evo.result, evo);
          perSolidEvos.push({
            solid,
            outputSolid: evo.result,
            evo: convertEvolutionData(evo, localUnmodified),
            faceToRoot,
            edgeToRoot,
          });
        }
      }

      const compound = this.#occt.makeCompound(outputSolids);
      temps.push(compound);
      const combinedEvo = this.#combineMultiSolidEvolutions(handle, compound, perSolidEvos);
      finalHandle = compound;
      return {
        shapeId: this.#registerHandle(finalHandle),
        evolution: combinedEvo,
      };
    } finally {
      this.#releaseHandles(temps, finalHandle);
    }
  }

  shellShape(
    shapeId: ShapeId,
    removeFaceIndices: readonly number[],
    thicknessMm: number,
    options: ShellOptions,
  ): ShapeWithEvolution {
    const handle = this.#resolveHandle(shapeId);
    if (!Number.isFinite(thicknessMm) || thicknessMm <= 0) {
      throw new RangeError(
        `Shell thicknessMm must be a positive finite number, received ${String(thicknessMm)}`,
      );
    }
    if (!Number.isFinite(options.toleranceMm) || options.toleranceMm <= 0) {
      throw new RangeError(
        `Shell toleranceMm must be a positive finite number, received ${String(options.toleranceMm)}`,
      );
    }

    const occtJoinType = toOcctJoinType(options.joinType);
    // Empirically locked in M3.1 Test #1:
    // occt.shellWithHistory positive thickness offsets INWARD; negative thickness offsets OUTWARD.
    const signedThickness = options.direction === 'inward' ? thicknessMm : -thicknessMm;
    const temps: ShapeHandle[] = [];
    let finalHandle: ShapeHandle | undefined;

    try {
      const allRootFaces = this.#occt.getSubShapes(handle, 'face');
      temps.push(...allRootFaces);

      const removeRootFaces: ShapeHandle[] = [];
      for (const fi of removeFaceIndices) {
        if (fi < 0 || fi >= allRootFaces.length) {
          throw new TopologyOperationError(
            'MISSING_TOPOLOGY_REF',
            `Shell removeFaceIndex ${String(fi)} is out of bounds (${String(allRootFaces.length)} faces)`,
          );
        }
        removeRootFaces.push(allRootFaces[fi]!);
      }

      const solids = this.#extractSolids(handle, temps);

      const runShellOnSolid = (
        solid: ShapeHandle,
        solidFaces: readonly ShapeHandle[],
      ): { readonly result: ShapeHandle; readonly evo: BRepEvolution } | null => {
        const localRemoveFaces: ShapeHandle[] = [];
        for (const rf of removeRootFaces) {
          const match =
            solid === handle ? rf : solidFaces.find((sf) => this.#occt.isSame(sf, rf));
          if (match !== undefined) {
            localRemoveFaces.push(match);
          }
        }
        if (removeRootFaces.length > 0 && localRemoveFaces.length === 0) {
          return null;
        }

        const inVol = Math.abs(this.#occt.getVolume(solid));

        // Guard against OCCT inverting full/major cylindrical or spherical walls across their
        // axis/center when offsetting toward the center of curvature by thickness >= radius.
        for (const face of solidFaces) {
          if (localRemoveFaces.some((rf) => this.#occt.isSame(rf, face))) {
            continue;
          }
          const data = this.#occt.surfaceData(face);
          if (data.kind !== 'cylinder' && data.kind !== 'sphere') {
            continue;
          }
          const bounds = this.#occt.uvBounds(face);
          const uSpan = Math.abs(bounds.uMax - bounds.uMin);
          const vSpan = Math.abs(bounds.vMax - bounds.vMin);
          const isMajorCurvedWall =
            data.kind === 'cylinder'
              ? uSpan > Math.PI + 1e-3
              : uSpan > Math.PI + 1e-3 && vSpan > 0.5 * Math.PI + 1e-3;
          if (!isMajorCurvedWall) {
            continue;
          }
          const uMid = 0.5 * (bounds.uMin + bounds.uMax);
          const vMid = 0.5 * (bounds.vMin + bounds.vMax);
          const pt = fromOcctVec3(this.#occt.pointOnSurface(face, uMid, vMid));
          let normal = vecNormalizeSafe(fromOcctVec3(this.#occt.surfaceNormal(face, uMid, vMid)));
          if (this.#occt.shapeOrientation(face) === 'reversed') {
            normal = vecNegate(normal);
          }
          const rel = vecSub(pt, fromOcctVec3(data.location));
          const radial =
            data.kind === 'cylinder'
              ? (() => {
                  const axis = vecNormalizeSafe(fromOcctVec3(data.axis));
                  return vecSub(rel, vecScale(axis, vecDot(rel, axis)));
                })()
              : rel;
          const outwardDotRadial = vecDot(normal, radial);
          const shrinksTowardCenter =
            (options.direction === 'inward' && outwardDotRadial > 0) ||
            (options.direction === 'outward' && outwardDotRadial < 0);
          if (shrinksTowardCenter && thicknessMm >= data.radius - options.toleranceMm) {
            throw new TopologyOperationError(
              'INVALID_SOLID_OPERATION',
              `Shell thickness (${String(thicknessMm)} mm) meets or exceeds ${data.kind} wall radius (${String(data.radius)} mm)`,
            );
          }
        }

        const inputFaceHashes = this.#occt.subShapeHashes(
          solid,
          'face',
          EVOLUTION_HASH_UPPER_BOUND,
        );

        try {
          if (localRemoveFaces.length > 0) {
            const evo = this.#occt.shellWithHistory(
              solid,
              localRemoveFaces,
              signedThickness,
              options.toleranceMm,
              inputFaceHashes,
              EVOLUTION_HASH_UPPER_BOUND,
              occtJoinType,
            );
            temps.push(evo.result);
            const rawOutVol = this.#occt.getVolume(evo.result);
            const outVol = Math.abs(rawOutVol);
            const outFaceCount =
              evo.resultCounts[0] ?? this.#occt.subShapeCount(evo.result, 'face');
            if (!this.#occt.isValid(evo.result) || !Number.isFinite(rawOutVol) || rawOutVol <= 0) {
              throw new TopologyOperationError(
                'INVALID_SOLID_OPERATION',
                'Shell operation produced an invalid or collapsed solid (wall thickness exceeds solid extent or local curvature)',
              );
            }
            if (
              (outFaceCount === solidFaces.length &&
                Math.abs(outVol - inVol) <= 1e-6 * Math.max(1, inVol)) ||
              (options.direction === 'inward' && outVol >= inVol * (1 - 1e-6))
            ) {
              throw new TopologyOperationError(
                'INVALID_SOLID_OPERATION',
                'Shell operation could not hollow the solid (removed face may be tangent to an adjacent fillet or wall thickness exceeds local curvature)',
              );
            }
            const unmodified = this.#collectUnmodifiedFaces([solid], evo.result, evo);
            return { result: evo.result, evo: convertEvolutionData(evo, unmodified) };
          }

          // Empirically locked in M3.1 Test #1: raw occt.shell(solid, [], +t) shrinks the solid
          // into a 6-face offset instead of hollowing it. Build a genuine closed hollow cavity
          // via offsetWithHistory + booleanOp(Cut).
          const offsetDistance = options.direction === 'inward' ? -thicknessMm : thicknessMm;
          const offsetEvo = this.#occt.offsetWithHistory(
            solid,
            offsetDistance,
            options.toleranceMm,
            inputFaceHashes,
            EVOLUTION_HASH_UPPER_BOUND,
            occtJoinType,
          );
          temps.push(offsetEvo.result);
          const offsetFaceCount =
            offsetEvo.resultCounts[0] ?? this.#occt.subShapeCount(offsetEvo.result, 'face');
          const rawOffsetVol = offsetFaceCount > 0 ? this.#occt.getVolume(offsetEvo.result) : 0;
          if (
            offsetFaceCount === 0 ||
            !this.#occt.isValid(offsetEvo.result) ||
            !Number.isFinite(rawOffsetVol) ||
            rawOffsetVol <= 0 ||
            (options.direction === 'inward' && rawOffsetVol >= inVol * (1 - 1e-6)) ||
            (options.direction === 'outward' && rawOffsetVol <= inVol * (1 + 1e-6))
          ) {
            throw new TopologyOperationError(
              'INVALID_SOLID_OPERATION',
              'Closed-hollow shell offset collapsed or produced invalid cavity geometry',
            );
          }
          const offsetHashes = this.#occt.subShapeHashes(
            offsetEvo.result,
            'face',
            EVOLUTION_HASH_UPPER_BOUND,
          );
          const fuzzy = options.booleanFuzzyToleranceMm ?? options.toleranceMm;
          const simplifyTol =
            options.simplifyAngularToleranceRad ?? DEFAULT_BOOLEAN_SIMPLIFY_ANGULAR_TOL_RAD;
          const args = options.direction === 'inward' ? [solid] : [offsetEvo.result];
          const tools = options.direction === 'inward' ? [offsetEvo.result] : [solid];
          const hashes =
            options.direction === 'inward'
              ? [...inputFaceHashes, ...offsetHashes]
              : [...offsetHashes, ...inputFaceHashes];
          const cutEvo = this.#runBooleanWithSimplifyFallback(BooleanOp.Cut, args, tools, {
            fuzzyValue: fuzzy,
            simplifyAngularTolerance: simplifyTol,
            hashUpperBound: EVOLUTION_HASH_UPPER_BOUND,
            inputFaceHashes: hashes,
          });
          temps.push(cutEvo.result);
          const rawCutVol = this.#occt.getVolume(cutEvo.result);
          const cutFaceCount =
            cutEvo.resultCounts[0] ?? this.#occt.subShapeCount(cutEvo.result, 'face');
          if (
            !this.#occt.isValid(cutEvo.result) ||
            !Number.isFinite(rawCutVol) ||
            rawCutVol <= 0 ||
            cutFaceCount <= solidFaces.length ||
            (options.direction === 'inward' && rawCutVol >= inVol * (1 - 1e-6))
          ) {
            throw new TopologyOperationError(
              'INVALID_SOLID_OPERATION',
              'Closed-hollow shell cut produced an invalid or unmodified solid',
            );
          }
          const normalizedEvo = this.#normalizeClosedHollowEvolution(
            solid,
            offsetEvo,
            cutEvo,
            options.direction,
          );
          return { result: cutEvo.result, evo: normalizedEvo };
        } catch (error: unknown) {
          if (error instanceof OcctError) {
            throw new TopologyOperationError('INVALID_SOLID_OPERATION', error.message);
          }
          throw error;
        }
      };

      if (solids.length === 1) {
        const solid = solids[0]!;
        const solidFaceToRoot = this.#mapSubShapeIndices(solid, handle, 'face');
        const solidEdgeToRoot = this.#mapSubShapeIndices(solid, handle, 'edge');
        const solidFaces = solid === handle ? allRootFaces : this.#occt.getSubShapes(solid, 'face');
        if (solid !== handle) {
          temps.push(...solidFaces);
        }

        const out = runShellOnSolid(solid, solidFaces);
        if (out === null) {
          throw new TopologyOperationError(
            'MISSING_TOPOLOGY_REF',
            'None of the removed faces belonged to the unwrapped solid',
          );
        }
        const resultHandle = out.result;
        const unmodifiedRoot = (out.evo.unmodifiedFaces ?? []).map(
          ([inIdx, fp, rp]) => [inIdx, solidFaceToRoot[fp] ?? fp, rp] as const,
        );
        const mappedEvo: BRepEvolution = {
          resultFaceCount: out.evo.resultFaceCount,
          resultEdgeCount: out.evo.resultEdgeCount,
          modifiedIndexed: remapIndexedArray(
            out.evo.modifiedIndexed,
            [solidFaceToRoot],
            undefined,
            undefined,
          ),
          generatedIndexed: remapIndexedArray(
            out.evo.generatedIndexed,
            [solidFaceToRoot],
            undefined,
            undefined,
          ),
          deletedIndexed: remapDeletedPairs(out.evo.deletedIndexed, [solidFaceToRoot]),
          edgeModifiedIndexed: remapIndexedArray(
            out.evo.edgeModifiedIndexed,
            [solidEdgeToRoot],
            undefined,
            undefined,
          ),
          edgeGeneratedIndexed: remapIndexedArray(
            out.evo.edgeGeneratedIndexed,
            [solidEdgeToRoot],
            undefined,
            undefined,
          ),
          edgeDeletedIndexed: remapDeletedPairs(out.evo.edgeDeletedIndexed, [solidEdgeToRoot]),
          firstShapeIndexed: [...out.evo.firstShapeIndexed],
          lastShapeIndexed: [...out.evo.lastShapeIndexed],
          spineGeneratedIndexed: [...out.evo.spineGeneratedIndexed],
          ...(unmodifiedRoot.length > 0 ? { unmodifiedFaces: unmodifiedRoot } : {}),
        };
        finalHandle = resultHandle;
        return {
          shapeId: this.#registerHandle(finalHandle),
          evolution: mappedEvo,
        };
      }

      // Multi-solid compound path
      const outputSolids: ShapeHandle[] = [];
      const perSolidEvos: {
        readonly solid: ShapeHandle;
        readonly outputSolid: ShapeHandle;
        readonly evo: BRepEvolution | null;
        readonly faceToRoot: readonly number[];
        readonly edgeToRoot: readonly number[];
      }[] = [];

      for (const solid of solids) {
        const solidFaces = this.#occt.getSubShapes(solid, 'face');
        temps.push(...solidFaces);
        const faceToRoot = this.#mapSubShapeIndices(solid, handle, 'face');
        const edgeToRoot = this.#mapSubShapeIndices(solid, handle, 'edge');

        const out = runShellOnSolid(solid, solidFaces);
        if (out === null) {
          outputSolids.push(solid);
          perSolidEvos.push({ solid, outputSolid: solid, evo: null, faceToRoot, edgeToRoot });
        } else {
          outputSolids.push(out.result);
          perSolidEvos.push({
            solid,
            outputSolid: out.result,
            evo: out.evo,
            faceToRoot,
            edgeToRoot,
          });
        }
      }

      const compound = this.#occt.makeCompound(outputSolids);
      temps.push(compound);
      const combinedEvo = this.#combineMultiSolidEvolutions(handle, compound, perSolidEvos);
      finalHandle = compound;
      return {
        shapeId: this.#registerHandle(finalHandle),
        evolution: combinedEvo,
      };
    } finally {
      this.#releaseHandles(temps, finalHandle);
    }
  }

  /**
   * Normalize closed-hollow shell (`offsetWithHistory + Cut`) evolution back onto
   * `inputIdx = 0` (the original solid), tracing offset faces via `offsetEvo` into
   * `generatedIndexed` and mapping `solid`'s `inputIdx = 1` entries cleanly onto `inputIdx = 0`
   * in outward mode (M3.1a `@verifier` hardening note #3).
   */
  #normalizeClosedHollowEvolution(
    solid: ShapeHandle,
    offsetEvo: EvolutionData,
    cutEvo: EvolutionData,
    direction: 'inward' | 'outward',
  ): BRepEvolution {
    const offsetFaceToSolid = new Map<number, number>();
    const offsetEdgeToSolid = new Map<number, number>();

    for (const entry of parseIndexedEvolution(offsetEvo.modifiedIndexed)) {
      for (const t of entry.targets) {
        if (t.kind === TOP_ABS_FACE && !offsetFaceToSolid.has(t.resultPos)) {
          offsetFaceToSolid.set(t.resultPos, entry.sourcePos);
        }
      }
    }
    for (const entry of parseIndexedEvolution(offsetEvo.generatedIndexed)) {
      for (const t of entry.targets) {
        if (t.kind === TOP_ABS_FACE && !offsetFaceToSolid.has(t.resultPos)) {
          offsetFaceToSolid.set(t.resultPos, entry.sourcePos);
        }
      }
    }
    for (const [, fp, rp] of this.#collectUnmodifiedFaces([solid], offsetEvo.result, offsetEvo)) {
      if (!offsetFaceToSolid.has(rp)) {
        offsetFaceToSolid.set(rp, fp);
      }
    }
    for (const entry of parseIndexedEvolution(offsetEvo.edgeModifiedIndexed)) {
      for (const t of entry.targets) {
        if (t.kind === 6 && !offsetEdgeToSolid.has(t.resultPos)) {
          offsetEdgeToSolid.set(t.resultPos, entry.sourcePos);
        }
      }
    }
    for (const entry of parseIndexedEvolution(offsetEvo.edgeGeneratedIndexed)) {
      for (const t of entry.targets) {
        if (t.kind === 6 && !offsetEdgeToSolid.has(t.resultPos)) {
          offsetEdgeToSolid.set(t.resultPos, entry.sourcePos);
        }
      }
    }

    const solidInputIdx = direction === 'inward' ? 0 : 1;
    const offsetInputIdx = direction === 'inward' ? 1 : 0;
    const cutInputs = direction === 'inward' ? [solid, offsetEvo.result] : [offsetEvo.result, solid];
    const cutUnmodified = this.#collectUnmodifiedFaces(cutInputs, cutEvo.result, cutEvo);

    const modifiedIndexed: number[] = [];
    const generatedIndexed: number[] = [];
    const deletedIndexed: number[] = [];
    const edgeModifiedIndexed: number[] = [];
    const edgeGeneratedIndexed: number[] = [];
    const edgeDeletedIndexed: number[] = [];
    const unmodifiedFaces: (readonly [number, number, number])[] = [];

    const pushEntry = (
      dest: number[],
      sourcePos: number,
      targets: readonly { readonly kind: number; readonly resultPos: number }[],
    ): void => {
      if (targets.length === 0) {
        return;
      }
      dest.push(0, sourcePos, targets.length);
      for (const t of targets) {
        dest.push(t.kind, t.resultPos);
      }
    };

    for (const entry of parseIndexedEvolution(cutEvo.modifiedIndexed)) {
      if (entry.inputIdx === solidInputIdx) {
        pushEntry(modifiedIndexed, entry.sourcePos, entry.targets);
      } else if (entry.inputIdx === offsetInputIdx) {
        const mapped = offsetFaceToSolid.get(entry.sourcePos);
        if (mapped !== undefined) {
          pushEntry(generatedIndexed, mapped, entry.targets);
        }
      }
    }
    for (const entry of parseIndexedEvolution(cutEvo.generatedIndexed)) {
      if (entry.inputIdx === solidInputIdx) {
        pushEntry(generatedIndexed, entry.sourcePos, entry.targets);
      } else if (entry.inputIdx === offsetInputIdx) {
        const mapped = offsetFaceToSolid.get(entry.sourcePos);
        if (mapped !== undefined) {
          pushEntry(generatedIndexed, mapped, entry.targets);
        }
      }
    }
    for (let i = 0; i + 1 < cutEvo.deletedIndexed.length; i += 2) {
      if (cutEvo.deletedIndexed[i] === solidInputIdx) {
        deletedIndexed.push(0, cutEvo.deletedIndexed[i + 1]!);
      }
    }
    for (const entry of parseIndexedEvolution(cutEvo.edgeModifiedIndexed)) {
      if (entry.inputIdx === solidInputIdx) {
        pushEntry(edgeModifiedIndexed, entry.sourcePos, entry.targets);
      } else if (entry.inputIdx === offsetInputIdx) {
        const mapped = offsetEdgeToSolid.get(entry.sourcePos);
        if (mapped !== undefined) {
          pushEntry(edgeGeneratedIndexed, mapped, entry.targets);
        }
      }
    }
    for (const entry of parseIndexedEvolution(cutEvo.edgeGeneratedIndexed)) {
      if (entry.inputIdx === solidInputIdx) {
        pushEntry(edgeGeneratedIndexed, entry.sourcePos, entry.targets);
      } else if (entry.inputIdx === offsetInputIdx) {
        const mapped = offsetEdgeToSolid.get(entry.sourcePos);
        if (mapped !== undefined) {
          pushEntry(edgeGeneratedIndexed, mapped, entry.targets);
        }
      }
    }
    for (let i = 0; i + 1 < cutEvo.edgeDeletedIndexed.length; i += 2) {
      if (cutEvo.edgeDeletedIndexed[i] === solidInputIdx) {
        edgeDeletedIndexed.push(0, cutEvo.edgeDeletedIndexed[i + 1]!);
      }
    }
    for (const [inIdx, fp, rp] of cutUnmodified) {
      if (inIdx === solidInputIdx) {
        unmodifiedFaces.push([0, fp, rp]);
      } else if (inIdx === offsetInputIdx) {
        const mapped = offsetFaceToSolid.get(fp);
        if (mapped !== undefined) {
          generatedIndexed.push(0, mapped, 1, TOP_ABS_FACE, rp);
        }
      }
    }

    return {
      resultFaceCount: cutEvo.resultCounts[0] ?? 0,
      resultEdgeCount: cutEvo.resultCounts[1] ?? 0,
      modifiedIndexed,
      generatedIndexed,
      deletedIndexed,
      edgeModifiedIndexed,
      edgeGeneratedIndexed,
      edgeDeletedIndexed,
      firstShapeIndexed: [...cutEvo.firstShapeIndexed],
      lastShapeIndexed: [...cutEvo.lastShapeIndexed],
      spineGeneratedIndexed: [...cutEvo.spineGeneratedIndexed],
      ...(unmodifiedFaces.length > 0 ? { unmodifiedFaces } : {}),
    };
  }

  #combineMultiSolidEvolutions(
    rootInputHandle: ShapeHandle,
    resultCompoundHandle: ShapeHandle,
    entries: readonly {
      readonly solid: ShapeHandle;
      readonly outputSolid: ShapeHandle;
      readonly evo: BRepEvolution | null;
      readonly faceToRoot: readonly number[];
      readonly edgeToRoot: readonly number[];
    }[],
  ): BRepEvolution {
    const modifiedIndexed: number[] = [];
    const generatedIndexed: number[] = [];
    const deletedIndexed: number[] = [];
    const edgeModifiedIndexed: number[] = [];
    const edgeGeneratedIndexed: number[] = [];
    const edgeDeletedIndexed: number[] = [];
    const unmodifiedFaces: (readonly [number, number, number])[] = [];

    for (const item of entries) {
      const outFaceToCompound = this.#mapSubShapeIndices(
        item.outputSolid,
        resultCompoundHandle,
        'face',
      );
      const outEdgeToCompound = this.#mapSubShapeIndices(
        item.outputSolid,
        resultCompoundHandle,
        'edge',
      );

      if (item.evo === null) {
        for (let f = 0; f < item.faceToRoot.length; f++) {
          const rootF = item.faceToRoot[f]!;
          const outF = outFaceToCompound[f]!;
          if (rootF >= 0 && outF >= 0) {
            unmodifiedFaces.push([0, rootF, outF]);
          }
        }
        continue;
      }

      modifiedIndexed.push(
        ...remapIndexedArray(
          item.evo.modifiedIndexed,
          [item.faceToRoot],
          outFaceToCompound,
          outEdgeToCompound,
        ),
      );
      generatedIndexed.push(
        ...remapIndexedArray(
          item.evo.generatedIndexed,
          [item.faceToRoot],
          outFaceToCompound,
          outEdgeToCompound,
        ),
      );
      deletedIndexed.push(...remapDeletedPairs(item.evo.deletedIndexed, [item.faceToRoot]));
      edgeModifiedIndexed.push(
        ...remapIndexedArray(
          item.evo.edgeModifiedIndexed,
          [item.edgeToRoot],
          outFaceToCompound,
          outEdgeToCompound,
        ),
      );
      edgeGeneratedIndexed.push(
        ...remapIndexedArray(
          item.evo.edgeGeneratedIndexed,
          [item.edgeToRoot],
          outFaceToCompound,
          outEdgeToCompound,
        ),
      );
      edgeDeletedIndexed.push(...remapDeletedPairs(item.evo.edgeDeletedIndexed, [item.edgeToRoot]));

      for (const [, fp, rp] of item.evo.unmodifiedFaces ?? []) {
        const rootF = item.faceToRoot[fp] ?? fp;
        const outF = outFaceToCompound[rp] ?? rp;
        if (rootF >= 0 && outF >= 0) {
          unmodifiedFaces.push([0, rootF, outF]);
        }
      }
    }

    void rootInputHandle;
    return {
      resultFaceCount: this.#occt.subShapeCount(resultCompoundHandle, 'face'),
      resultEdgeCount: this.#occt.subShapeCount(resultCompoundHandle, 'edge'),
      modifiedIndexed,
      generatedIndexed,
      deletedIndexed,
      edgeModifiedIndexed,
      edgeGeneratedIndexed,
      edgeDeletedIndexed,
      firstShapeIndexed: [],
      lastShapeIndexed: [],
      spineGeneratedIndexed: [],
      ...(unmodifiedFaces.length > 0 ? { unmodifiedFaces } : {}),
    };
  }

  mirrorShape(shapeId: ShapeId, planeOrigin: Vec3, planeNormal: Vec3): ShapeWithEvolution {
    const handle = this.#resolveHandle(shapeId);
    validateVec3('planeOrigin', planeOrigin);
    const norm = vecNormalize('planeNormal', planeNormal);
    const inputFaceHashes = this.#occt.subShapeHashes(handle, 'face', EVOLUTION_HASH_UPPER_BOUND);

    const temps: ShapeHandle[] = [];
    let finalHandle: ShapeHandle | undefined;
    try {
      let evo: EvolutionData;
      try {
        evo = this.#occt.mirrorWithHistory(
          handle,
          toOcctVec3(planeOrigin),
          toOcctVec3(norm),
          inputFaceHashes,
          EVOLUTION_HASH_UPPER_BOUND,
        );
      } catch (error: unknown) {
        if (error instanceof OcctError) {
          throw new TopologyOperationError('INVALID_SOLID_OPERATION', error.message);
        }
        throw error;
      }

      let resultHandle = evo.result;
      temps.push(resultHandle);

      // R5 §2.2: verify validity and positive volume; repair inverted mirror orientations.
      if (!this.#occt.isValid(resultHandle) || this.#occt.getVolume(resultHandle) <= 0) {
        const fixed = this.#occt.fixFaceOrientations(resultHandle);
        temps.push(fixed);
        resultHandle = fixed;
      }

      const unmodified = this.#collectUnmodifiedFaces([handle], resultHandle, evo);
      const evolution = convertEvolutionData(evo, unmodified);
      finalHandle = resultHandle;
      return {
        shapeId: this.#registerHandle(finalHandle),
        evolution,
      };
    } finally {
      this.#releaseHandles(temps, finalHandle);
    }
  }

  linearPatternShape(
    shapeId: ShapeId,
    offsets: readonly Vec3[],
    mode: PatternMode,
    includeSeed: boolean,
    booleanOptions: BooleanOpOptions,
  ): ShapeWithEvolution {
    const handle = this.#resolveHandle(shapeId);
    for (let i = 0; i < offsets.length; i++) {
      validateVec3(`offsets[${String(i)}]`, offsets[i]!);
    }
    if (!Number.isFinite(booleanOptions.fuzzyToleranceMm) || booleanOptions.fuzzyToleranceMm < 0) {
      throw new RangeError(
        `LinearPattern fuzzyToleranceMm must be non-negative finite, received ${String(booleanOptions.fuzzyToleranceMm)}`,
      );
    }
    if (
      !Number.isFinite(booleanOptions.simplifyAngularToleranceRad) ||
      booleanOptions.simplifyAngularToleranceRad < 0
    ) {
      throw new RangeError(
        `LinearPattern simplifyAngularToleranceRad must be non-negative finite, received ${String(booleanOptions.simplifyAngularToleranceRad)}`,
      );
    }
    const totalInstances = (includeSeed ? 1 : 0) + offsets.length;
    if (totalInstances === 0) {
      throw new RangeError('LinearPattern must produce at least one instance');
    }

    const temps: ShapeHandle[] = [];
    let finalHandle: ShapeHandle | undefined;
    try {
      if (mode === 'bodies') {
        const copies: ShapeHandle[] = [];
        for (const offset of offsets) {
          const placed = this.#occt.located(handle, translationMatrix12(offset));
          temps.push(placed);
          copies.push(placed);
        }
        const allBodies = includeSeed ? [handle, ...copies] : copies;
        let resultHandle: ShapeHandle;
        if (allBodies.length === 1) {
          resultHandle = includeSeed ? this.#occt.copy(handle) : copies[0]!;
          if (includeSeed) {
            temps.push(resultHandle);
          }
        } else {
          resultHandle = this.#occt.makeCompound(allBodies);
          temps.push(resultHandle);
        }
        const evo = emptyEvolution(
          this.#occt.subShapeCount(resultHandle, 'face'),
          this.#occt.subShapeCount(resultHandle, 'edge'),
        );
        finalHandle = resultHandle;
        return {
          shapeId: this.#registerHandle(finalHandle),
          evolution: evo,
        };
      }

      // mode === 'fuse': generate copies via translateWithHistory and boolean-fuse with history.
      const seedHashes = this.#occt.subShapeHashes(handle, 'face', EVOLUTION_HASH_UPPER_BOUND);
      const copies: ShapeHandle[] = [];
      for (const offset of offsets) {
        const tEvo = this.#occt.translateWithHistory(
          handle,
          offset[0],
          offset[1],
          offset[2],
          seedHashes,
          EVOLUTION_HASH_UPPER_BOUND,
        );
        temps.push(tEvo.result);
        copies.push(tEvo.result);
      }

      const instances = includeSeed ? [handle, ...copies] : copies;
      if (instances.length === 1) {
        const single = includeSeed ? this.#occt.copy(handle) : copies[0]!;
        if (includeSeed) {
          temps.push(single);
        }
        const evo = emptyEvolution(
          this.#occt.subShapeCount(single, 'face'),
          this.#occt.subShapeCount(single, 'edge'),
        );
        finalHandle = single;
        return {
          shapeId: this.#registerHandle(finalHandle),
          evolution: evo,
        };
      }

      const inputFaceHashes: number[] = [];
      for (const inst of instances) {
        inputFaceHashes.push(...this.#occt.subShapeHashes(inst, 'face', EVOLUTION_HASH_UPPER_BOUND));
      }
      let fuseEvo: EvolutionData;
      try {
        fuseEvo = this.#runBooleanWithSimplifyFallback(BooleanOp.Fuse, [instances[0]!], instances.slice(1), {
          fuzzyValue: booleanOptions.fuzzyToleranceMm,
          simplifyAngularTolerance: booleanOptions.simplifyAngularToleranceRad,
          hashUpperBound: EVOLUTION_HASH_UPPER_BOUND,
          inputFaceHashes,
        });
      } catch (error: unknown) {
        if (error instanceof OcctError) {
          throw new TopologyOperationError('INVALID_SOLID_OPERATION', error.message);
        }
        throw error;
      }

      const resultHandle = fuseEvo.result;
      temps.push(resultHandle);
      const unmodified = this.#collectUnmodifiedFaces(instances, resultHandle, fuseEvo);
      const evolution = convertEvolutionData(fuseEvo, unmodified);
      finalHandle = resultHandle;
      return {
        shapeId: this.#registerHandle(finalHandle),
        evolution,
      };
    } finally {
      this.#releaseHandles(temps, finalHandle);
    }
  }

  circularPatternShape(
    shapeId: ShapeId,
    axisOrigin: Vec3,
    axisDirection: Vec3,
    anglesRad: readonly number[],
    mode: PatternMode,
    includeSeed: boolean,
    booleanOptions: BooleanOpOptions,
  ): ShapeWithEvolution {
    const handle = this.#resolveHandle(shapeId);
    validateVec3('axisOrigin', axisOrigin);
    const unitAxis = vecNormalize('axisDirection', axisDirection);
    for (let i = 0; i < anglesRad.length; i++) {
      if (!Number.isFinite(anglesRad[i])) {
        throw new RangeError(
          `CircularPattern anglesRad[${String(i)}] must be finite, received ${String(anglesRad[i])}`,
        );
      }
    }
    if (!Number.isFinite(booleanOptions.fuzzyToleranceMm) || booleanOptions.fuzzyToleranceMm < 0) {
      throw new RangeError(
        `CircularPattern fuzzyToleranceMm must be non-negative finite, received ${String(booleanOptions.fuzzyToleranceMm)}`,
      );
    }
    if (
      !Number.isFinite(booleanOptions.simplifyAngularToleranceRad) ||
      booleanOptions.simplifyAngularToleranceRad < 0
    ) {
      throw new RangeError(
        `CircularPattern simplifyAngularToleranceRad must be non-negative finite, received ${String(booleanOptions.simplifyAngularToleranceRad)}`,
      );
    }
    const totalInstances = (includeSeed ? 1 : 0) + anglesRad.length;
    if (totalInstances === 0) {
      throw new RangeError('CircularPattern must produce at least one instance');
    }

    const temps: ShapeHandle[] = [];
    let finalHandle: ShapeHandle | undefined;
    try {
      if (mode === 'bodies') {
        const copies: ShapeHandle[] = [];
        for (const angle of anglesRad) {
          const placed = this.#occt.located(handle, rotationMatrix12(axisOrigin, unitAxis, angle));
          temps.push(placed);
          copies.push(placed);
        }
        const allBodies = includeSeed ? [handle, ...copies] : copies;
        let resultHandle: ShapeHandle;
        if (allBodies.length === 1) {
          resultHandle = includeSeed ? this.#occt.copy(handle) : copies[0]!;
          if (includeSeed) {
            temps.push(resultHandle);
          }
        } else {
          resultHandle = this.#occt.makeCompound(allBodies);
          temps.push(resultHandle);
        }
        const evo = emptyEvolution(
          this.#occt.subShapeCount(resultHandle, 'face'),
          this.#occt.subShapeCount(resultHandle, 'edge'),
        );
        finalHandle = resultHandle;
        return {
          shapeId: this.#registerHandle(finalHandle),
          evolution: evo,
        };
      }

      // mode === 'fuse': generate copies via rotateWithHistory (explicit angle, never raw circularPattern).
      const seedHashes = this.#occt.subShapeHashes(handle, 'face', EVOLUTION_HASH_UPPER_BOUND);
      const occtAxis = { point: toOcctVec3(axisOrigin), direction: toOcctVec3(unitAxis) };
      const copies: ShapeHandle[] = [];
      for (const angle of anglesRad) {
        const rEvo = this.#occt.rotateWithHistory(
          handle,
          occtAxis,
          angle,
          seedHashes,
          EVOLUTION_HASH_UPPER_BOUND,
        );
        temps.push(rEvo.result);
        copies.push(rEvo.result);
      }

      const instances = includeSeed ? [handle, ...copies] : copies;
      if (instances.length === 1) {
        const single = includeSeed ? this.#occt.copy(handle) : copies[0]!;
        if (includeSeed) {
          temps.push(single);
        }
        const evo = emptyEvolution(
          this.#occt.subShapeCount(single, 'face'),
          this.#occt.subShapeCount(single, 'edge'),
        );
        finalHandle = single;
        return {
          shapeId: this.#registerHandle(finalHandle),
          evolution: evo,
        };
      }

      const inputFaceHashes: number[] = [];
      for (const inst of instances) {
        inputFaceHashes.push(...this.#occt.subShapeHashes(inst, 'face', EVOLUTION_HASH_UPPER_BOUND));
      }
      let fuseEvo: EvolutionData;
      try {
        fuseEvo = this.#runBooleanWithSimplifyFallback(BooleanOp.Fuse, [instances[0]!], instances.slice(1), {
          fuzzyValue: booleanOptions.fuzzyToleranceMm,
          simplifyAngularTolerance: booleanOptions.simplifyAngularToleranceRad,
          hashUpperBound: EVOLUTION_HASH_UPPER_BOUND,
          inputFaceHashes,
        });
      } catch (error: unknown) {
        if (error instanceof OcctError) {
          throw new TopologyOperationError('INVALID_SOLID_OPERATION', error.message);
        }
        throw error;
      }

      const resultHandle = fuseEvo.result;
      temps.push(resultHandle);
      const unmodified = this.#collectUnmodifiedFaces(instances, resultHandle, fuseEvo);
      const evolution = convertEvolutionData(fuseEvo, unmodified);
      finalHandle = resultHandle;
      return {
        shapeId: this.#registerHandle(finalHandle),
        evolution,
      };
    } finally {
      this.#releaseHandles(temps, finalHandle);
    }
  }

  loftShape(sections: readonly LoftSectionInput[], options: LoftOptions): ShapeWithEvolution {
    this.#assertActive();
    const totalProfiles =
      sections.length +
      (options.startVertex !== undefined ? 1 : 0) +
      (options.endVertex !== undefined ? 1 : 0);
    if (sections.length < 1 || totalProfiles < 2) {
      throw new RangeError(
        'Loft requires at least 2 sections (or at least 1 section with startVertex/endVertex)',
      );
    }
    if (!Number.isFinite(options.wireHealingToleranceMm) || options.wireHealingToleranceMm <= 0) {
      throw new RangeError(
        `Loft wireHealingToleranceMm must be positive finite, received ${String(options.wireHealingToleranceMm)}`,
      );
    }
    if (options.startVertex !== undefined) {
      validateVec3('loft.startVertex', options.startVertex);
    }
    if (options.endVertex !== undefined) {
      validateVec3('loft.endVertex', options.endVertex);
    }

    const temps: ShapeHandle[] = [];
    let finalHandle: ShapeHandle | undefined;
    try {
      const rawWires: ShapeHandle[] = [];
      const centroids: Vec3[] = [];
      const wireNormals: Vec3[] = [];

      for (const section of sections) {
        const wire = this.#buildWireFromLoop(
          section.region.outerLoop,
          section.frame,
          options.wireHealingToleranceMm,
          temps,
        );
        rawWires.push(wire);
        centroids.push(computeLoopCentroid3D(section.region.outerLoop, section.frame));
        const windingSign = section.region.outerLoop.signedArea >= 0 ? 1 : -1;
        wireNormals.push(
          windingSign > 0 ? section.frame.normal : vecNegate(section.frame.normal),
        );
      }

      // Align every wire normal with the loft progression vector to prevent hourglass twists.
      const anchors: Vec3[] = [
        ...(options.startVertex !== undefined ? [options.startVertex] : []),
        ...centroids,
        ...(options.endVertex !== undefined ? [options.endVertex] : []),
      ];
      const anchorOffset = options.startVertex !== undefined ? 1 : 0;
      const globalDir = vecSub(anchors[anchors.length - 1]!, anchors[0]!);

      const alignedWires: ShapeHandle[] = [];
      for (let i = 0; i < rawWires.length; i++) {
        const anchorIdx = i + anchorOffset;
        let loftDir =
          anchorIdx < anchors.length - 1
            ? vecSub(anchors[anchorIdx + 1]!, anchors[anchorIdx]!)
            : vecSub(anchors[anchorIdx]!, anchors[anchorIdx - 1]!);
        if (vecNorm(loftDir) <= 1e-9) {
          loftDir = globalDir;
        }
        const wire = rawWires[i]!;
        if (vecNorm(loftDir) > 1e-9 && vecDot(wireNormals[i]!, loftDir) < 0) {
          const reversed = this.#occt.reverseShape(wire);
          temps.push(reversed);
          alignedWires.push(reversed);
        } else {
          alignedWires.push(wire);
        }
      }

      let vertices: { start?: ShapeHandle; end?: ShapeHandle } | undefined;
      if (options.startVertex !== undefined || options.endVertex !== undefined) {
        vertices = {};
        if (options.startVertex !== undefined) {
          const vStart = this.#occt.makeVertex(
            options.startVertex[0],
            options.startVertex[1],
            options.startVertex[2],
          );
          temps.push(vStart);
          vertices.start = vStart;
        }
        if (options.endVertex !== undefined) {
          const vEnd = this.#occt.makeVertex(
            options.endVertex[0],
            options.endVertex[1],
            options.endVertex[2],
          );
          temps.push(vEnd);
          vertices.end = vEnd;
        }
      }

      let evo: EvolutionData;
      try {
        evo = this.#occt.loftWithHistory(
          alignedWires,
          options.isSolid,
          options.ruled,
          [],
          EVOLUTION_HASH_UPPER_BOUND,
          vertices,
        );
      } catch (error: unknown) {
        if (error instanceof OcctError) {
          throw new TopologyOperationError('INVALID_SOLID_OPERATION', error.message);
        }
        throw error;
      }

      let resultHandle = evo.result;
      temps.push(resultHandle);

      if (!this.#occt.isValid(resultHandle)) {
        const healed = this.#occt.healSolid(resultHandle, options.wireHealingToleranceMm);
        temps.push(healed);
        resultHandle = healed;
      }
      if (options.isSolid && this.#occt.getVolume(resultHandle) < 0) {
        const fixed = this.#occt.fixFaceOrientations(resultHandle);
        temps.push(fixed);
        resultHandle = fixed;
      }

      const evolution = convertEvolutionData(evo);
      finalHandle = resultHandle;
      return {
        shapeId: this.#registerHandle(finalHandle),
        evolution,
      };
    } finally {
      this.#releaseHandles(temps, finalHandle);
    }
  }

  sweepShape(
    profileFrame: SketchPlaneFrame,
    profileRegion: SketchProfileRegion,
    spine: SweepSpineSpec,
    options: SweepOptions,
  ): SweepShapeResult {
    this.#assertActive();
    validateVec3('profileFrame.origin', profileFrame.origin);
    validateVec3('profileFrame.xAxis', profileFrame.xAxis);
    validateVec3('profileFrame.yAxis', profileFrame.yAxis);
    validateVec3('profileFrame.normal', profileFrame.normal);
    if (!Number.isFinite(options.wireHealingToleranceMm) || options.wireHealingToleranceMm <= 0) {
      throw new RangeError(
        `Sweep wireHealingToleranceMm must be positive finite, received ${String(options.wireHealingToleranceMm)}`,
      );
    }
    if (
      !Number.isFinite(options.tol3dMm) ||
      options.tol3dMm <= 0 ||
      !Number.isFinite(options.boundTolMm) ||
      options.boundTolMm <= 0 ||
      !Number.isFinite(options.tolAngularRad) ||
      options.tolAngularRad <= 0
    ) {
      throw new RangeError('Sweep tolerances (tol3dMm, boundTolMm, tolAngularRad) must be positive finite');
    }
    if (
      options.booleanSimplifyAngularTolRad !== undefined &&
      (!Number.isFinite(options.booleanSimplifyAngularTolRad) ||
        options.booleanSimplifyAngularTolRad < 0)
    ) {
      throw new RangeError(
        `Sweep booleanSimplifyAngularTolRad must be non-negative finite, received ${String(options.booleanSimplifyAngularTolRad)}`,
      );
    }
    if (spine.kind === 'solidEdges' && spine.edgeIndices.length === 0) {
      throw new RangeError('Sweep solidEdges spine requires at least one edge index');
    }
    const sourceHandle =
      spine.kind === 'solidEdges' ? this.#resolveHandle(spine.sourceShapeId) : undefined;

    function normalizeSweepError(error: unknown, context: string): never {
      if (error instanceof TopologyOperationError || error instanceof RangeError) {
        throw error;
      }
      if (error instanceof OcctError) {
        throw new TopologyOperationError('INVALID_SOLID_OPERATION', error.message);
      }
      const message = error instanceof Error ? error.message : String(error);
      throw new TopologyOperationError('INVALID_SOLID_OPERATION', `${context}: ${message}`);
    }

    const temps: ShapeHandle[] = [];
    let finalHandle: ShapeHandle | undefined;
    try {
      // Empirical occt-wasm@5.18.1 lock: sweepWithHistory (BRepOffsetAPI_MakePipeShell)
      // requires a TopoDS_Wire section (passing a TopoDS_Face throws "BRepFill_Section: bad shape type of section")
      // and automatically caps closed wires into a solid. For holed profiles, sweep the outer wire
      // and boolean-subtract each swept hole wire.
      let outerWire: ShapeHandle;
      let spineWire: ShapeHandle;
      const edgeEntityIds: string[] = [];
      try {
        outerWire = this.#buildWireFromLoop(
          profileRegion.outerLoop,
          profileFrame,
          options.wireHealingToleranceMm,
          temps,
        );

        // Map post-healWire edge positions 1:1 to SketchEntityId for spineGeneratedIndexed tagging.
        const wireEdges = this.#occt.getSubShapes(outerWire, 'edge');
        temps.push(...wireEdges);
        for (let i = 0; i < wireEdges.length; i++) {
          const edge = wireEdges[i]!;
          const { first, last } = this.#occt.curveParameters(edge);
          const mid3D = fromOcctVec3(this.#occt.curvePointAtParam(edge, 0.5 * (first + last)));
          const mid2D = projectPoint3DTo2D(profileFrame, mid3D);
          const curveKind = this.#occt.curveType(edge);

          let bestEntityId = `edge-${String(i)}`;
          let bestDist = Number.POSITIVE_INFINITY;
          for (const seg of profileRegion.outerLoop.segments) {
            let dist = distanceToProfileSegment2D(mid2D, seg);
            const kindMatches =
              (curveKind === 'line' && seg.kind === 'line') ||
              (curveKind === 'circle' && (seg.kind === 'circle' || seg.kind === 'arc'));
            if (!kindMatches) {
              dist += 1e-3;
            }
            if (dist < bestDist) {
              bestDist = dist;
              bestEntityId = seg.sourceEntityId;
            }
          }
          edgeEntityIds.push(bestEntityId);
        }

        if (spine.kind === 'sketchEntities') {
          spineWire = this.#buildSpineWireFromSketch(
            spine.frame,
            spine.entities,
            spine.entityIds,
            options.wireHealingToleranceMm,
            temps,
          );
        } else {
          const allSourceEdges = this.#occt.getSubShapes(sourceHandle!, 'edge');
          temps.push(...allSourceEdges);

          const selectedEdges: ShapeHandle[] = [];
          for (const edgeIdx of spine.edgeIndices) {
            if (edgeIdx < 0 || edgeIdx >= allSourceEdges.length) {
              throw new TopologyOperationError(
                'MISSING_TOPOLOGY_REF',
                `Sweep spine edgeIndex ${String(edgeIdx)} is out of bounds (${String(allSourceEdges.length)} edges)`,
              );
            }
            selectedEdges.push(allSourceEdges[edgeIdx]!);
          }
          const rawSpine = this.#occt.makeWire(selectedEdges);
          temps.push(rawSpine);
          spineWire = this.#occt.healWire(rawSpine, options.wireHealingToleranceMm);
          temps.push(spineWire);
        }
      } catch (error: unknown) {
        normalizeSweepError(error, 'Sweep wire construction failed');
      }

      const sweepOpts: SweepFullOptions = {
        mode: toOcctSweepMode(options.mode),
        transitionMode: toOcctTransitionMode(options.transitionMode),
        // Explicitly locked false per ADR 010 §5.3 & R5 §2.2 (true forces B-spline approx & volume loss).
        curvilinearEquivalence: false,
        tol3d: options.tol3dMm,
        boundTol: options.boundTolMm,
        tolAngular: options.tolAngularRad,
      };

      if (options.mode === 'fixedUp' && options.up !== undefined) {
        sweepOpts.up = toOcctVec3(vecNormalize('sweep.up', options.up));
      }
      if (options.withContact !== undefined) {
        sweepOpts.withContact = options.withContact;
      }
      if (options.withCorrection !== undefined) {
        sweepOpts.withCorrection = options.withCorrection;
      }

      if (options.law !== undefined && options.law.kind !== 'none') {
        if (!Number.isFinite(options.law.endFactor) || options.law.endFactor <= 0) {
          throw new RangeError(
            `Sweep law endFactor must be a positive finite number, received ${String(options.law.endFactor)}`,
          );
        }
        let lawLength: number;
        try {
          lawLength = this.#occt.getLength(spineWire);
        } catch (error: unknown) {
          normalizeSweepError(error, 'Sweep spine length evaluation failed');
        }
        if (!Number.isFinite(lawLength) || lawLength <= 0) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            `Sweep spine length must be positive for scaling law, received ${String(lawLength)}`,
          );
        }
        sweepOpts.law = options.law.kind === 'linear' ? SweepLaw.Linear : SweepLaw.SCurve;
        sweepOpts.lawLength = lawLength;
        sweepOpts.lawEndFactor = options.law.endFactor;
      }

      let evo: EvolutionData;
      try {
        evo = this.#occt.sweepWithHistory(
          outerWire,
          spineWire,
          [],
          EVOLUTION_HASH_UPPER_BOUND,
          sweepOpts,
        );
      } catch (error: unknown) {
        normalizeSweepError(error, 'Sweep operation failed');
      }

      let resultHandle = evo.result;
      temps.push(resultHandle);

      try {
        if (!this.#occt.isValid(resultHandle)) {
          const healed = this.#occt.healSolid(resultHandle, options.wireHealingToleranceMm);
          temps.push(healed);
          resultHandle = healed;
        }
        if (this.#occt.getVolume(resultHandle) < 0) {
          const fixed = this.#occt.fixFaceOrientations(resultHandle);
          temps.push(fixed);
          resultHandle = fixed;
        }
        const outerVolume = this.#occt.getVolume(resultHandle);
        if (!Number.isFinite(outerVolume) || outerVolume <= 0) {
          throw new TopologyOperationError(
            'INVALID_SOLID_OPERATION',
            'Sweep produced a degenerate or zero-volume solid',
          );
        }
      } catch (error: unknown) {
        normalizeSweepError(error, 'Sweep solid post-processing failed');
      }

      // If the profile has holes, sweep each hole wire along the same spine and subtract.
      let evolution = convertEvolutionData(evo);
      if (profileRegion.holeLoops.length > 0) {
        const holeSolids: ShapeHandle[] = [];
        const outerSolid = resultHandle;
        const simplifyAngularTolerance =
          options.booleanSimplifyAngularTolRad ?? DEFAULT_BOOLEAN_SIMPLIFY_ANGULAR_TOL_RAD;
        let cutEvo: EvolutionData;
        try {
          for (const holeLoop of profileRegion.holeLoops) {
            const holeWire = this.#buildWireFromLoop(
              holeLoop,
              profileFrame,
              options.wireHealingToleranceMm,
              temps,
            );
            const holeEvo = this.#occt.sweepWithHistory(
              holeWire,
              spineWire,
              [],
              EVOLUTION_HASH_UPPER_BOUND,
              sweepOpts,
            );
            let holeHandle = holeEvo.result;
            temps.push(holeHandle);
            if (!this.#occt.isValid(holeHandle)) {
              const healedHole = this.#occt.healSolid(holeHandle, options.wireHealingToleranceMm);
              temps.push(healedHole);
              holeHandle = healedHole;
            }
            if (this.#occt.getVolume(holeHandle) < 0) {
              const fixedHole = this.#occt.fixFaceOrientations(holeHandle);
              temps.push(fixedHole);
              holeHandle = fixedHole;
            }
            holeSolids.push(holeHandle);
          }
          cutEvo = this.#runBooleanWithSimplifyFallback(BooleanOp.Cut, [outerSolid], holeSolids, {
            fuzzyValue: options.wireHealingToleranceMm,
            simplifyAngularTolerance,
            hashUpperBound: EVOLUTION_HASH_UPPER_BOUND,
            inputFaceHashes: this.#occt.subShapeHashes(
              outerSolid,
              'face',
              EVOLUTION_HASH_UPPER_BOUND,
            ),
          });
        } catch (error: unknown) {
          normalizeSweepError(error, 'Holed sweep subtraction failed');
        }
        temps.push(cutEvo.result);
        resultHandle = cutEvo.result;

        try {
          const cutVolume = this.#occt.getVolume(resultHandle);
          if (!Number.isFinite(cutVolume) || cutVolume <= 0) {
            throw new TopologyOperationError(
              'INVALID_SOLID_OPERATION',
              'Holed sweep subtraction produced a degenerate or empty solid',
            );
          }
        } catch (error: unknown) {
          normalizeSweepError(error, 'Holed sweep post-processing failed');
        }

        // Remap outer sweep face positions through the hole-cut evolution.
        const outerToCut = new Map<number, number[]>();
        for (const entry of parseIndexedEvolution(cutEvo.modifiedIndexed)) {
          if (entry.inputIdx === 0) {
            const list = entry.targets.filter((t) => t.kind === TOP_ABS_FACE).map((t) => t.resultPos);
            if (list.length > 0) {
              outerToCut.set(entry.sourcePos, list);
            }
          }
        }
        for (const [inIdx, fp, rp] of this.#collectUnmodifiedFaces([outerSolid], resultHandle, cutEvo)) {
          if (inIdx === 0 && !outerToCut.has(fp)) {
            outerToCut.set(fp, [rp]);
          }
        }
        const mapFaces = (positions: readonly number[]): number[] => {
          const out: number[] = [];
          for (const p of positions) {
            const mapped = outerToCut.get(p);
            if (mapped !== undefined) {
              out.push(...mapped);
            }
          }
          return out;
        };
        const remappedSpine: number[] = [];
        let c = 0;
        while (c + 2 < evo.spineGeneratedIndexed.length) {
          const sp = evo.spineGeneratedIndexed[c++]!;
          const pp = evo.spineGeneratedIndexed[c++]!;
          const cnt = evo.spineGeneratedIndexed[c++]!;
          const mapped: number[] = [];
          for (let k = 0; k < cnt && c < evo.spineGeneratedIndexed.length; k++) {
            const orig = evo.spineGeneratedIndexed[c++]!;
            const list = outerToCut.get(orig);
            if (list !== undefined) {
              mapped.push(...list);
            }
          }
          if (mapped.length > 0) {
            remappedSpine.push(sp, pp, mapped.length, ...mapped);
          }
        }
        evolution = {
          ...emptyEvolution(
            this.#occt.subShapeCount(resultHandle, 'face'),
            this.#occt.subShapeCount(resultHandle, 'edge'),
          ),
          firstShapeIndexed: mapFaces(evo.firstShapeIndexed),
          lastShapeIndexed: mapFaces(evo.lastShapeIndexed),
          spineGeneratedIndexed: remappedSpine,
        };
      }

      finalHandle = resultHandle;
      return {
        shapeId: this.#registerHandle(finalHandle),
        evolution,
        profileEdgeEntityIds: edgeEntityIds,
      };
    } finally {
      this.#releaseHandles(temps, finalHandle);
    }
  }

  getVolume(shapeId: ShapeId): number {
    const handle = this.#resolveHandle(shapeId);
    return this.#occt.getVolume(handle);
  }

  getSurfaceArea(shapeId: ShapeId): number {
    const handle = this.#resolveHandle(shapeId);
    return this.#occt.getSurfaceArea(handle);
  }

  getCenterOfMass(shapeId: ShapeId): Vec3 {
    const handle = this.#resolveHandle(shapeId);
    const mark = this.#occt.checkpoint();
    try {
      const p = this.#occt.getCenterOfMass(handle);
      return [p.x, p.y, p.z];
    } finally {
      this.#occt.releaseSince(mark);
    }
  }

  getInertia(shapeId: ShapeId): InertiaTensor3x3 {
    const handle = this.#resolveHandle(shapeId);
    const mark = this.#occt.checkpoint();
    try {
      const m = this.#occt.getInertia(handle);
      if (m.length !== 9) {
        throw new Error(`Expected 9 inertia tensor components, received ${String(m.length)}`);
      }
      return [m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!, m[6]!, m[7]!, m[8]!];
    } finally {
      this.#occt.releaseSince(mark);
    }
  }

  getShapeMaxTolerances(shapeId: ShapeId): ShapeMaxTolerances {
    const handle = this.#resolveHandle(shapeId);
    const mark = this.#occt.checkpoint();
    try {
      const brepText = this.#occt.toBREP(handle);
      return parseBrepMaxTolerances(brepText);
    } finally {
      this.#occt.releaseSince(mark);
    }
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
    const mark = this.#occt.checkpoint();
    try {
      const faces = this.#occt.getSubShapes(handle, 'face');
      const results: PlanarFaceInfo[] = [];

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
      this.#occt.releaseSince(mark);
    }
  }

  getFaceDescriptors(shapeId: ShapeId): readonly RawFaceDescriptor[] {
    const handle = this.#resolveHandle(shapeId);
    const mark = this.#occt.checkpoint();
    try {
      const faces = this.#occt.getSubShapes(handle, 'face');
      const results: RawFaceDescriptor[] = [];

      for (let faceIndex = 0; faceIndex < faces.length; faceIndex++) {
        const face = faces[faceIndex]!;
        const surfaceKind = this.#occt.surfaceType(face);
        const centroidOcct = this.#occt.getSurfaceCenterOfMass(face);
        const centroid = fromOcctVec3(centroidOcct);
        const area = this.#occt.getSurfaceArea(face);
        const isReversed = this.#occt.shapeOrientation(face) === 'reversed';

        let normal: Vec3 = [0, 0, 1];
        if (surfaceKind === 'plane') {
          const data = this.#occt.surfaceData(face);
          if (data.kind === 'plane') {
            normal = vecNormalizeSafe(fromOcctVec3(data.normal));
          }
        } else {
          try {
            const uv = this.#occt.uvFromPoint(face, centroidOcct);
            normal = vecNormalizeSafe(fromOcctVec3(this.#occt.surfaceNormal(face, uv.u, uv.v)));
          } catch {
            try {
              const bounds = this.#occt.uvBounds(face);
              normal = vecNormalizeSafe(
                fromOcctVec3(
                  this.#occt.surfaceNormal(
                    face,
                    0.5 * (bounds.uMin + bounds.uMax),
                    0.5 * (bounds.vMin + bounds.vMax),
                  ),
                ),
              );
            } catch {
              normal = [0, 0, 1];
            }
          }
        }

        if (isReversed) {
          normal = vecNegate(normal);
        }

        results.push({
          faceIndex,
          surfaceKind,
          normal,
          centroid,
          area,
        });
      }
      return results;
    } finally {
      this.#occt.releaseSince(mark);
    }
  }

  getEdgeDescriptors(
    shapeId: ShapeId,
    options?: EdgeDescriptorOptions,
  ): readonly RawEdgeDescriptor[] {
    const handle = this.#resolveHandle(shapeId);
    const { adjacentFaceIndices, isSeam } = this.#inspectEdgeAdjacency(handle);
    const includeSamples = options?.includeSamples === true;
    const mark = this.#occt.checkpoint();
    try {
      const edges = this.#occt.getSubShapes(handle, 'edge');
      const results: RawEdgeDescriptor[] = [];

      for (let edgeIndex = 0; edgeIndex < edges.length; edgeIndex++) {
        const edge = edges[edgeIndex]!;
        const curveKind = this.#occt.curveType(edge);
        const length = this.#occt.curveLength(edge);
        let midPoint: Vec3 = [0, 0, 0];
        let tangent: Vec3 = [0, 0, 0];
        let samplePoints: Vec3[] | undefined;

        try {
          const { first, last } = this.#occt.curveParameters(edge);
          const midParam = 0.5 * (first + last);
          midPoint = fromOcctVec3(this.#occt.curvePointAtParam(edge, midParam));
          if (length > 1e-12) {
            const isReversed = this.#occt.shapeOrientation(edge) === 'reversed';
            let tan = vecNormalizeSafe(fromOcctVec3(this.#occt.curveTangent(edge, midParam)));
            if (isReversed) {
              tan = vecNegate(tan);
            }
            tangent = tan;

            if (includeSamples && Number.isFinite(first) && Number.isFinite(last)) {
              const sampleCount = curveKind === 'line' ? 2 : 17;
              const pts: Vec3[] = [];
              for (let i = 0; i < sampleCount; i++) {
                const u = i / (sampleCount - 1);
                const effectiveT = isReversed ? 1 - u : u;
                const param = first + effectiveT * (last - first);
                pts.push(fromOcctVec3(this.#occt.curvePointAtParam(edge, param)));
              }
              samplePoints = pts;
            }
          }
        } catch {
          // Degenerate zero-length edges (e.g. sphere poles) have no well-defined tangent.
        }

        results.push({
          edgeIndex,
          curveKind,
          midPoint,
          tangent,
          length,
          adjacentFaceIndices: adjacentFaceIndices[edgeIndex] ?? [],
          isSeam: isSeam[edgeIndex] ?? false,
          ...(samplePoints !== undefined ? { samplePoints } : {}),
        });
      }
      return results;
    } finally {
      this.#occt.releaseSince(mark);
    }
  }

  evaluateEdgePointAndTangent(
    shapeId: ShapeId,
    edgeIndex: number,
    normalizedParam: number,
  ): EdgePointTangent {
    const handle = this.#resolveHandle(shapeId);
    if (!Number.isInteger(edgeIndex) || edgeIndex < 0) {
      throw new RangeError(
        `evaluateEdgePointAndTangent edgeIndex must be a non-negative integer, received ${String(edgeIndex)}`,
      );
    }
    if (!Number.isFinite(normalizedParam) || normalizedParam < 0 || normalizedParam > 1) {
      throw new RangeError(
        `evaluateEdgePointAndTangent normalizedParam must lie in [0, 1], received ${String(normalizedParam)}`,
      );
    }

    const mark = this.#occt.checkpoint();
    try {
      const edges = this.#occt.getSubShapes(handle, 'edge');
      if (edgeIndex >= edges.length) {
        throw new TopologyOperationError(
          'MISSING_TOPOLOGY_REF',
          `Edge index ${String(edgeIndex)} is out of bounds (${String(edges.length)} edges)`,
        );
      }
      const edge = edges[edgeIndex]!;
      const { first, last } = this.#occt.curveParameters(edge);
      const isReversed = this.#occt.shapeOrientation(edge) === 'reversed';
      const effectiveT = isReversed ? 1 - normalizedParam : normalizedParam;
      const param = first + effectiveT * (last - first);
      const point = fromOcctVec3(this.#occt.curvePointAtParam(edge, param));
      let tangent = vecNormalize(
        'edge.tangent',
        fromOcctVec3(this.#occt.curveTangent(edge, param)),
      );
      if (isReversed) {
        tangent = vecNegate(tangent);
      }
      return { point, tangent };
    } finally {
      this.#occt.releaseSince(mark);
    }
  }

  getFaceSurfaceAxis(shapeId: ShapeId, faceIndex: number): SurfaceAxisInfo {
    const handle = this.#resolveHandle(shapeId);
    if (!Number.isInteger(faceIndex) || faceIndex < 0) {
      throw new RangeError(
        `getFaceSurfaceAxis faceIndex must be a non-negative integer, received ${String(faceIndex)}`,
      );
    }

    const mark = this.#occt.checkpoint();
    try {
      const faces = this.#occt.getSubShapes(handle, 'face');
      if (faceIndex >= faces.length) {
        throw new TopologyOperationError(
          'MISSING_TOPOLOGY_REF',
          `Face index ${String(faceIndex)} is out of bounds (${String(faces.length)} faces)`,
        );
      }
      const face = faces[faceIndex]!;
      const data = this.#occt.surfaceData(face);
      if (
        data.kind === 'cylinder' ||
        data.kind === 'cone' ||
        data.kind === 'sphere' ||
        data.kind === 'torus'
      ) {
        return {
          origin: fromOcctVec3(data.location),
          direction: vecNormalize('surface.axis', fromOcctVec3(data.axis)),
          surfaceKind: data.kind,
        };
      }
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        `Face ${String(faceIndex)} has surface kind "${data.kind}" which does not define a revolution axis`,
      );
    } finally {
      this.#occt.releaseSince(mark);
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

  /**
   * Classify whether a shape contains any spherical or non-planar face strictly inside a
   * checkpoint/releaseSince frame so zero WASM sub-shape handles leak. Results are cached
   * for registered handles and invalidated in `releaseShape` / `dispose`.
   */
  #getSurfaceFlags(handle: ShapeHandle): {
    readonly hasSphere: boolean;
    readonly hasNonPlanar: boolean;
  } {
    const cached = this.#surfaceFlagsCache.get(handle);
    if (cached !== undefined) {
      return cached;
    }
    const mark = this.#occt.checkpoint();
    try {
      const faces = this.#occt.getSubShapes(handle, 'face');
      let hasSphere = false;
      let hasNonPlanar = false;
      for (const face of faces) {
        const kind = this.#occt.surfaceType(face);
        if (kind !== 'plane') {
          hasNonPlanar = true;
          if (kind === 'sphere') {
            hasSphere = true;
            break;
          }
        }
      }
      const flags = { hasSphere, hasNonPlanar };
      if (this.#registeredHandles.has(handle)) {
        this.#surfaceFlagsCache.set(handle, flags);
      }
      return flags;
    } finally {
      this.#occt.releaseSince(mark);
    }
  }

  #hasSphericalFace(handle: ShapeHandle): boolean {
    return this.#getSurfaceFlags(handle).hasSphere;
  }

  #hasNonPlanarFace(handle: ShapeHandle): boolean {
    return this.#getSurfaceFlags(handle).hasNonPlanar;
  }

  /**
   * Compensate for OCCT BRepMesh_SphereRangeSplitter spacing U and V independently
   * using `linearDeflection`, which allows UV-cell diagonal chords on spherical faces
   * to overshoot the requested chordal deviation by up to ~2.1x (ADR 011 K-09).
   * Non-spherical shapes pass `linearDeflection` through untouched with zero triangle bloat.
   */
  #resolveOcctTessellationOptions(
    handle: ShapeHandle,
    options?: TessellationOptions,
  ): { readonly linearDeflection?: number; readonly angularDeflection?: number } {
    const linearDeflection =
      options?.linearDeflection !== undefined && this.#hasSphericalFace(handle)
        ? options.linearDeflection * 0.4
        : options?.linearDeflection;
    return {
      ...(linearDeflection !== undefined ? { linearDeflection } : {}),
      ...(options?.angularDeflection !== undefined
        ? { angularDeflection: options.angularDeflection }
        : {}),
    };
  }

  tessellate(shapeId: ShapeId, options?: TessellationOptions): TessellatedMesh {
    const handle = this.#resolveHandle(shapeId);
    const rawMesh = this.#occt.tessellate(
      handle,
      this.#resolveOcctTessellationOptions(handle, options),
    );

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
    const rawMesh = this.#occt.meshShape(
      handle,
      this.#resolveOcctTessellationOptions(handle, options),
    );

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
    return canonicalizeStepText(stepText);
  }

  importStep(stepText: string): ShapeId {
    this.#assertActive();
    if (typeof stepText !== 'string' || stepText.trim().length === 0) {
      throw new RangeError('STEP import requires a non-empty STEP document string');
    }
    const handle = this.#occt.importStep(stepText);
    return this.#registerHandle(handle);
  }

  #validateXcafColor(color: XcafColor3): OcctColor3 {
    const [r, g, b] = color;
    if (
      !Number.isFinite(r) ||
      !Number.isFinite(g) ||
      !Number.isFinite(b) ||
      r < 0 ||
      r > 1 ||
      g < 0 ||
      g > 1 ||
      b < 0 ||
      b > 1
    ) {
      throw new RangeError(
        `XCAF color components must be finite numbers in [0, 1], received [${String(r)}, ${String(g)}, ${String(b)}]`,
      );
    }
    return [r, g, b];
  }

  #validateXcafLocation(location: XcafLocation): OcctLocation {
    const fields: (keyof XcafLocation)[] = ['tx', 'ty', 'tz', 'rx', 'ry', 'rz'];
    const result: OcctLocation = {};
    for (const key of fields) {
      const value = location[key];
      if (value !== undefined) {
        if (!Number.isFinite(value)) {
          throw new RangeError(
            `XCAF location field "${key}" must be finite, received ${String(value)}`,
          );
        }
        result[key] = value;
      }
    }
    return result;
  }

  #validateXcafNodes(nodes: readonly XcafExportNode[]): void {
    for (const node of nodes) {
      this.#resolveHandle(node.shapeId);
      if (typeof node.name !== 'string' || node.name.trim().length === 0) {
        throw new RangeError('XCAF export node requires a non-empty name');
      }
      if (node.color !== undefined) {
        this.#validateXcafColor(node.color);
      }
      if (node.location !== undefined) {
        this.#validateXcafLocation(node.location);
      }
      if (node.faceOverrides !== undefined) {
        for (const faceSpec of node.faceOverrides) {
          if (!Number.isInteger(faceSpec.faceIndex) || faceSpec.faceIndex < 0) {
            throw new RangeError(
              `XCAF faceOverride faceIndex must be a non-negative integer, received ${String(faceSpec.faceIndex)}`,
            );
          }
          if (faceSpec.color !== undefined) {
            this.#validateXcafColor(faceSpec.color);
          }
        }
      }
      if (node.children !== undefined && node.children.length > 0) {
        this.#validateXcafNodes(node.children);
      }
    }
  }

  #attachXcafFaceOverrides(
    xcafDoc: XCAFDocument,
    partLabel: OcctLabelTag,
    shapeHandle: ShapeHandle,
    node: XcafExportNode,
  ): void {
    const overrides = node.faceOverrides;
    if (overrides === undefined || overrides.length === 0) {
      return;
    }
    const faces = this.#occt.getSubShapes(shapeHandle, 'face');
    for (const faceSpec of overrides) {
      const faceHandle = faces[faceSpec.faceIndex];
      if (faceHandle === undefined) {
        throw new RangeError(
          `XCAF faceOverride faceIndex ${String(faceSpec.faceIndex)} out of bounds for shape "${node.name}" (faceCount=${String(faces.length)})`,
        );
      }
      xcafDoc.addSubShape(partLabel, faceHandle, {
        ...(faceSpec.name !== undefined ? { name: faceSpec.name } : {}),
        ...(faceSpec.color !== undefined ? { color: this.#validateXcafColor(faceSpec.color) } : {}),
      });
    }
  }

  #addXcafChildren(
    xcafDoc: XCAFDocument,
    parentLabel: OcctLabelTag,
    children: readonly XcafExportNode[],
  ): void {
    for (const child of children) {
      const childHandle = this.#resolveHandle(child.shapeId);
      const childTag = xcafDoc.addChild(parentLabel, childHandle, {
        name: child.name,
        ...(child.color !== undefined ? { color: this.#validateXcafColor(child.color) } : {}),
        ...(child.location !== undefined
          ? { location: this.#validateXcafLocation(child.location) }
          : {}),
      });
      const prototypeLabel = xcafDoc.getReferredLabel(childTag) ?? childTag;
      this.#attachXcafFaceOverrides(xcafDoc, prototypeLabel, childHandle, child);
      if (child.children !== undefined && child.children.length > 0) {
        this.#addXcafChildren(xcafDoc, prototypeLabel, child.children);
      }
    }
  }

  exportXcafStep(nodes: readonly XcafExportNode[], options?: XcafStepExportOptions): string {
    this.#assertActive();
    if (!Array.isArray(nodes) || nodes.length === 0) {
      throw new RangeError('XCAF STEP export requires at least one export node');
    }
    this.#validateXcafNodes(nodes);

    const mark = this.#occt.checkpoint();
    let xcafDoc: XCAFDocument | null = null;
    try {
      xcafDoc = this.#occt.createXCAFDocument();
      for (const node of nodes) {
        const shapeHandle = this.#resolveHandle(node.shapeId);
        const rootTag = xcafDoc.addShape(shapeHandle, {
          name: node.name,
          ...(node.color !== undefined ? { color: this.#validateXcafColor(node.color) } : {}),
        });
        this.#attachXcafFaceOverrides(xcafDoc, rootTag, shapeHandle, node);
        if (node.children !== undefined && node.children.length > 0) {
          this.#addXcafChildren(xcafDoc, rootTag, node.children);
        }
      }
      const stepText = xcafDoc.exportSTEP({
        unit: 'mm',
        schema: options?.schema ?? 'AP242',
      });
      if (stepText.length === 0) {
        throw new Error('XCAF STEP export returned an empty document');
      }
      return canonicalizeStepText(stepText);
    } finally {
      xcafDoc?.close();
      this.#occt.releaseSince(mark);
    }
  }

  #normalizeXcafMatrix(raw: readonly number[]): AffineMatrix3x4 {
    if (raw.length === 12 && raw.every((v) => Number.isFinite(v))) {
      return [
        raw[0]!,
        raw[1]!,
        raw[2]!,
        raw[3]!,
        raw[4]!,
        raw[5]!,
        raw[6]!,
        raw[7]!,
        raw[8]!,
        raw[9]!,
        raw[10]!,
        raw[11]!,
      ];
    }
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  }

  #readXcafNode(
    xcafDoc: XCAFDocument,
    labelTag: OcctLabelTag,
    allocatedShapeIds: ShapeId[],
  ): XcafImportedNode {
    const info = xcafDoc.getLabelInfo(labelTag);
    const refTag = info.isComponent ? xcafDoc.getReferredLabel(labelTag) : null;
    const refInfo = refTag !== null ? xcafDoc.getLabelInfo(refTag) : null;

    let retainedHandle: ShapeHandle | null = null;
    try {
      const childParentTag = refTag ?? labelTag;
      const childTags = xcafDoc.getChildren(childParentTag);
      const isAssembly = info.isAssembly || (refInfo?.isAssembly ?? false) || childTags.length > 0;
      const location = this.#normalizeXcafMatrix(xcafDoc.getLocation(labelTag));

      const color: XcafColor3 | null = info.hasColor
        ? [info.color[0], info.color[1], info.color[2]]
        : refInfo?.hasColor
          ? [refInfo.color[0], refInfo.color[1], refInfo.color[2]]
          : null;

      const rawName = info.name.trim();
      const refName = refInfo?.name.trim() ?? '';
      const name =
        rawName.length > 0 && rawName !== 'SOLID'
          ? rawName
          : refName.length > 0
            ? refName
            : rawName.length > 0
              ? rawName
              : `Part_${String(info.labelId)}`;

      let shapeId: ShapeId | null = null;
      if (!isAssembly) {
        if (info.shapeHandle !== null) {
          retainedHandle = info.shapeHandle;
          shapeId = this.#registerHandle(retainedHandle);
          allocatedShapeIds.push(shapeId);
        } else if (refInfo !== null && refInfo.shapeHandle !== null) {
          retainedHandle = refInfo.shapeHandle;
          shapeId = this.#registerHandle(retainedHandle);
          allocatedShapeIds.push(shapeId);
        }
      }

      const children: XcafImportedNode[] = [];
      for (const childTag of childTags) {
        children.push(this.#readXcafNode(xcafDoc, childTag, allocatedShapeIds));
      }

      return {
        name,
        color,
        isAssembly,
        location,
        shapeId,
        children,
      };
    } finally {
      if (info.shapeHandle !== null && info.shapeHandle !== retainedHandle) {
        this.#occt.release(info.shapeHandle);
      }
      if (refInfo !== null && refInfo.shapeHandle !== null && refInfo.shapeHandle !== retainedHandle) {
        this.#occt.release(refInfo.shapeHandle);
      }
    }
  }

  importXcafStep(stepText: string): XcafImportResult {
    this.#assertActive();
    if (typeof stepText !== 'string' || stepText.trim().length === 0) {
      throw new RangeError('XCAF STEP import requires a non-empty STEP document string');
    }
    const allocatedShapeIds: ShapeId[] = [];
    let xcafDoc: XCAFDocument | null = null;
    try {
      xcafDoc = this.#occt.importXCAFFromSTEP(stepText);
      const rootTags = xcafDoc.getRoots();
      const roots: XcafImportedNode[] = [];
      for (const rootTag of rootTags) {
        roots.push(this.#readXcafNode(xcafDoc, rootTag, allocatedShapeIds));
      }
      return {
        roots,
        shapeIds: allocatedShapeIds,
      };
    } catch (error) {
      for (const shapeId of allocatedShapeIds) {
        this.releaseShape(shapeId);
      }
      throw error;
    } finally {
      xcafDoc?.close();
    }
  }

  releaseShape(shapeId: ShapeId): void {
    this.#assertActive();
    const handle = this.#handles.get(shapeId);
    if (handle === undefined) {
      return;
    }
    this.#handles.delete(shapeId);
    this.#registeredHandles.delete(handle);
    this.#edgeAdjacencyCache.delete(handle);
    this.#surfaceFlagsCache.delete(handle);
    this.#occt.release(handle);
  }

  getActiveShapeCount(): number {
    if (this.#disposed) {
      return this.#handles.size;
    }
    return Math.max(this.#handles.size, this.#occt.shapeCount);
  }

  getWasmShapeCount(): number {
    if (this.#disposed) {
      return 0;
    }
    return this.#occt.shapeCount;
  }

  dispose(): void {
    if (this.#disposed) {
      return;
    }
    this.#disposed = true;
    this.#handles.clear();
    this.#registeredHandles.clear();
    this.#edgeAdjacencyCache.clear();
    this.#surfaceFlagsCache.clear();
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
