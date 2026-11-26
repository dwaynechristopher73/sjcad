import type {
  PlanarFaceSelector,
  SketchEntity,
  SketchEntityId,
  SketchPlaneFrame,
  Vec2,
} from '../sketch/sketch-schema.js';
import type { SketchProfileRegion } from '../sketch/profile-extractor.js';
import type {
  BRepEvolution,
  RawEdgeDescriptor,
  RawFaceDescriptor,
} from '../topology/topology-naming.js';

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

/** Parametric dimensions for a cone or truncated frustum aligned with +Z, base centered at origin. */
export interface ConeParams {
  readonly bottomRadius: number;
  readonly topRadius: number;
  readonly height: number;
  readonly origin?: Vec3 | undefined;
}

/** Parametric dimensions for a torus centered at origin with revolution axis +Z. */
export interface TorusParams {
  readonly majorRadius: number;
  readonly minorRadius: number;
  readonly origin?: Vec3 | undefined;
}

/** Maximum topological tolerances (mm) and TShape counts parsed from a B-Rep shape. */
export interface ShapeMaxTolerances {
  readonly maxVertexToleranceMm: number;
  readonly maxEdgeToleranceMm: number;
  readonly maxFaceToleranceMm: number;
  readonly maxToleranceMm: number;
  readonly vertexCount: number;
  readonly edgeCount: number;
  readonly faceCount: number;
}

/** Row-major 3×3 symmetric inertia tensor about center of mass (unit density). */
export type InertiaTensor3x3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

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

/** sRGB color tuple with components in [0, 1] for XCAF STEP styling. */
export type XcafColor3 = readonly [number, number, number];

/** Relative placement (mm translation, rad XYZ Euler rotation) for an XCAF child component. */
export interface XcafLocation {
  readonly tx?: number | undefined;
  readonly ty?: number | undefined;
  readonly tz?: number | undefined;
  readonly rx?: number | undefined;
  readonly ry?: number | undefined;
  readonly rz?: number | undefined;
}

/** Optional named/colored face sub-shape override within an XCAF part node. */
export interface XcafSubShapeFaceSpec {
  readonly faceIndex: number;
  readonly name?: string | undefined;
  readonly color?: XcafColor3 | undefined;
}

/** Named body / assembly entry for XCAF STEP export. */
export interface XcafExportNode {
  readonly shapeId: ShapeId;
  readonly name: string;
  readonly color?: XcafColor3 | undefined;
  readonly location?: XcafLocation | undefined;
  readonly faceOverrides?: readonly XcafSubShapeFaceSpec[] | undefined;
  readonly children?: readonly XcafExportNode[] | undefined;
}

/** Options for XCAF STEP export (defaults to mm units and AP242 schema). */
export interface XcafStepExportOptions {
  readonly schema?: StepSchema | undefined;
}

/** Row-major 3x4 affine placement matrix [r00,r01,r02,tx, r10,r11,r12,ty, r20,r21,r22,tz]. */
export type AffineMatrix3x4 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/** Imported XCAF node with optional caller-owned ShapeId and preserved metadata. */
export interface XcafImportedNode {
  readonly name: string;
  readonly color: XcafColor3 | null;
  readonly isAssembly: boolean;
  readonly location: AffineMatrix3x4;
  readonly shapeId: ShapeId | null;
  readonly children: readonly XcafImportedNode[];
}

/** Result of XCAF STEP import; every ShapeId in `shapeIds` is caller-owned and must be released. */
export interface XcafImportResult {
  readonly roots: readonly XcafImportedNode[];
  readonly shapeIds: readonly ShapeId[];
}

/** Output shape paired with its collision-free topological evolution record. */
export interface ShapeWithEvolution {
  readonly shapeId: ShapeId;
  readonly evolution: BRepEvolution;
}

/** Planar profile face paired with post-makeFace edge-index -> SketchEntityId mapping. */
export interface ProfileFaceWithEdges {
  readonly shapeId: ShapeId;
  /** 0-based TopExp::MapShapes("edge") position -> originating SketchEntityId. */
  readonly edgeEntityIds: readonly string[];
}

/** Constant or linear variable fillet radius along an edge. */
export type FilletRadiusSpec =
  | number
  | {
      readonly start: number;
      readonly end: number;
    };

/** Per-edge fillet request against canonical 0-based edgeIndex. */
export interface FilletEdgeSpec {
  readonly edgeIndex: number;
  readonly radius: FilletRadiusSpec;
}

/** Per-edge chamfer request against canonical 0-based edgeIndex. */
export type ChamferEdgeSpec =
  | {
      readonly kind: 'symmetric';
      readonly edgeIndex: number;
      readonly distance: number;
    }
  | {
      readonly kind: 'twoDistance';
      readonly edgeIndex: number;
      readonly distance1: number;
      readonly distance2: number;
      readonly referenceFaceIndex?: number | undefined;
    }
  | {
      readonly kind: 'distanceAngle';
      readonly edgeIndex: number;
      readonly distance: number;
      /** Angle in canonical SJ Cad radians, strictly in (0, π/2). */
      readonly angleRad: number;
      readonly referenceFaceIndex?: number | undefined;
    };

/** Supported 3D shell offset corner join modes (JoinType.Tangent excluded per OCCT 3D constraint). */
export type ShellJoinType = 'arc' | 'intersection';

/** Shell wall offset direction relative to the input solid boundary. */
export type ShellDirection = 'inward' | 'outward';

/** Options for 3D solid shelling. */
export interface ShellOptions {
  readonly direction: ShellDirection;
  readonly toleranceMm: number;
  readonly joinType?: ShellJoinType | undefined;
  readonly booleanFuzzyToleranceMm?: number | undefined;
  readonly simplifyAngularToleranceRad?: number | undefined;
}

/** Standalone boolean operation kind. */
export type StandaloneBooleanOp = 'union' | 'subtract' | 'intersect';

/** Options for history-tracked boolean operations. */
export interface BooleanOpOptions {
  readonly fuzzyToleranceMm: number;
  readonly simplifyAngularToleranceRad: number;
}

/** Options controlling optional curve polyline sampling during edge descriptor inspection. */
export interface EdgeDescriptorOptions {
  readonly includeSamples?: boolean | undefined;
}

/** Point and unit curve tangent evaluated at a normalized parameter along a B-Rep edge. */
export interface EdgePointTangent {
  readonly point: Vec3;
  readonly tangent: Vec3;
}

/** Axis origin and unit direction extracted from an axisymmetric B-Rep face. */
export interface SurfaceAxisInfo {
  readonly origin: Vec3;
  readonly direction: Vec3;
  readonly surfaceKind: 'cylinder' | 'cone' | 'sphere' | 'torus';
}

/** Pattern output mode: keep separate solid bodies in a compound or boolean-fuse overlapping instances. */
export type PatternMode = 'bodies' | 'fuse';

/** Single closed-profile cross-section input for multi-section B-Rep Loft. */
export interface LoftSectionInput {
  readonly frame: SketchPlaneFrame;
  readonly region: SketchProfileRegion;
}

/** Options for multi-section B-Rep Loft. */
export interface LoftOptions {
  readonly isSolid: boolean;
  readonly ruled: boolean;
  readonly wireHealingToleranceMm: number;
  readonly startVertex?: Vec3 | undefined;
  readonly endVertex?: Vec3 | undefined;
}

/** Profile orientation mode for path Sweeps (defaults to `'fixed'` corrected Frenet per ADR 010 §5). */
export type SweepModeKind = 'fixed' | 'frenet' | 'fixedUp' | 'parallel' | 'auxiliary';

/** How a swept section relates to an auxiliary guide spine (BRepFill_TypeOfContact). */
export type SweepGuideContactKind = 'none' | 'contact' | 'contactOnBorder';

/** Corner transition mode at spine vertices for path Sweeps. */
export type SweepTransitionKind = 'transformed' | 'rightCorner' | 'roundCorner';

/** Optional homothetic scaling law along a sweep spine (from 1.0 to `endFactor`). */
export type SweepLawSpec =
  | { readonly kind: 'none' }
  | { readonly kind: 'linear'; readonly endFactor: number }
  | { readonly kind: 'sCurve'; readonly endFactor: number };

/** Spine path specification for path Sweeps (2D sketch curves, resolved solid edges, or wire handle). */
export type SweepSpineSpec =
  | {
      readonly kind: 'sketchEntities';
      readonly frame: SketchPlaneFrame;
      readonly entities: readonly SketchEntity[];
      readonly entityIds?: readonly SketchEntityId[] | undefined;
    }
  | {
      readonly kind: 'solidEdges';
      readonly sourceShapeId: ShapeId;
      readonly edgeIndices: readonly number[];
    }
  | {
      readonly kind: 'wireShape';
      readonly wireShapeId: ShapeId;
    };

/** Full tolerance-plumbed options for path Sweeps (R5 §2.3, ADR 010 §5). */
export interface SweepOptions {
  readonly mode: SweepModeKind;
  readonly up?: Vec3 | undefined;
  readonly auxSpine?: SweepSpineSpec | undefined;
  readonly guideContact?: SweepGuideContactKind | undefined;
  /**
   * Match spine and auxiliary guide by curvilinear abscissa rather than section plane intersection.
   * Defaults strictly to `false` per ADR 010 §5.3.
   */
  readonly curvilinearEquivalence?: boolean | undefined;
  /** Optional twist angle in canonical radians along a linear spine (synthesizes helical auxiliary guide). */
  readonly twistAngleRad?: number | undefined;
  readonly transitionMode: SweepTransitionKind;
  readonly withContact?: boolean | undefined;
  readonly withCorrection?: boolean | undefined;
  readonly law?: SweepLawSpec | undefined;
  readonly wireHealingToleranceMm: number;
  readonly tol3dMm: number;
  readonly boundTolMm: number;
  readonly tolAngularRad: number;
  readonly booleanSimplifyAngularTolRad?: number | undefined;
}

/** Sweep output shape paired with topological evolution and post-makeFace profile edge entity IDs. */
export interface SweepShapeResult extends ShapeWithEvolution {
  readonly profileEdgeEntityIds: readonly string[];
}

/** Neutral plane definition about which drafted faces pivot (preserving their section in this plane). */
export interface NeutralPlaneSpec {
  readonly origin: Vec3;
  readonly normal: Vec3;
}

/** Trapezoidal helical thread groove specification in canonical millimeters. */
export interface ThreadGrooveParams {
  readonly pitchMm: number;
  readonly lengthMm: number;
  readonly coverRadiusMm: number;
  readonly rootRadiusMm: number;
  readonly coverHalfWidthMm: number;
  readonly rootHalfWidthMm: number;
  readonly phaseMm?: number | undefined;
  readonly leftHanded?: boolean | undefined;
}

/** Corner join strategy for 2D planar wire offsets (`offsetWire2D`). */
export type Offset2DJoinType = 'arc' | 'intersection';

/** Wall placement side for thin-walled annular planar faces. */
export type ThinWallSide = 'inward' | 'outward' | 'midplane';

/** Thickness placement side for open-chain 2D rib profiles. */
export type RibSideMode = 'left' | 'right' | 'both';

/** Headless B-Rep geometry kernel port owned by SJ Cad. */
export interface BRepKernel {
  createBox(params: BoxParams): ShapeId;
  createCylinder(params: CylinderParams): ShapeId;
  createSphere(params: SphereParams): ShapeId;
  createCone(params: ConeParams): ShapeId;
  createTorus(params: TorusParams): ShapeId;
  makeCompound(shapeIds: readonly ShapeId[]): ShapeId;
  createPlanarFaceFromProfile(
    frame: SketchPlaneFrame,
    region: SketchProfileRegion,
    toleranceMm: number,
  ): ShapeId;
  createPlanarFaceFromProfileWithEdges(
    frame: SketchPlaneFrame,
    region: SketchProfileRegion,
    toleranceMm: number,
  ): ProfileFaceWithEdges;
  extrudeShape(shapeId: ShapeId, vector: Vec3): ShapeId;
  extrudeShapeWithHistory(shapeId: ShapeId, vector: Vec3): ShapeWithEvolution;
  revolveShape(
    shapeId: ShapeId,
    axisPoint: Vec3,
    axisDirection: Vec3,
    angleRad: number,
  ): ShapeId;
  revolveShapeWithHistory(
    shapeId: ShapeId,
    axisPoint: Vec3,
    axisDirection: Vec3,
    angleRad: number,
  ): ShapeWithEvolution;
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
  booleanOpWithHistory(
    op: StandaloneBooleanOp,
    baseId: ShapeId,
    toolIds: readonly ShapeId[],
    options: BooleanOpOptions,
  ): ShapeWithEvolution;
  filletShape(
    shapeId: ShapeId,
    edges: readonly FilletEdgeSpec[],
    minFeatureSizeMm: number,
  ): ShapeWithEvolution;
  chamferShape(
    shapeId: ShapeId,
    edges: readonly ChamferEdgeSpec[],
    minFeatureSizeMm: number,
  ): ShapeWithEvolution;
  shellShape(
    shapeId: ShapeId,
    removeFaceIndices: readonly number[],
    thicknessMm: number,
    options: ShellOptions,
  ): ShapeWithEvolution;
  mirrorShape(shapeId: ShapeId, planeOrigin: Vec3, planeNormal: Vec3): ShapeWithEvolution;
  linearPatternShape(
    shapeId: ShapeId,
    offsets: readonly Vec3[],
    mode: PatternMode,
    includeSeed: boolean,
    booleanOptions: BooleanOpOptions,
  ): ShapeWithEvolution;
  circularPatternShape(
    shapeId: ShapeId,
    axisOrigin: Vec3,
    axisDirection: Vec3,
    anglesRad: readonly number[],
    mode: PatternMode,
    includeSeed: boolean,
    booleanOptions: BooleanOpOptions,
  ): ShapeWithEvolution;
  loftShape(sections: readonly LoftSectionInput[], options: LoftOptions): ShapeWithEvolution;
  sweepShape(
    profileFrame: SketchPlaneFrame,
    profileRegion: SketchProfileRegion,
    spine: SweepSpineSpec,
    options: SweepOptions,
  ): SweepShapeResult;
  draftFacesShape(
    shapeId: ShapeId,
    faceIndices: readonly number[],
    angleRad: number | readonly number[],
    pullDirection: Vec3,
    neutralPlane: NeutralPlaneSpec,
  ): ShapeWithEvolution;
  draftPrismShape(profileShapeId: ShapeId, vector: Vec3, angleRad: number): ShapeId;
  createThreadGrooveShape(origin: Vec3, axis: Vec3, params: ThreadGrooveParams): ShapeId;
  createHelixWireShape(
    origin: Vec3,
    axis: Vec3,
    pitchMm: number,
    heightMm: number,
    radiusMm: number,
    leftHanded?: boolean,
  ): ShapeId;
  createBSplineWireShape(points: readonly Vec3[], periodic?: boolean): ShapeId;
  offsetProfileFace2D(
    frame: SketchPlaneFrame,
    region: SketchProfileRegion,
    offsetMm: number,
    joinType: Offset2DJoinType,
    toleranceMm: number,
  ): ShapeId;
  createThinProfileFace2D(
    frame: SketchPlaneFrame,
    region: SketchProfileRegion,
    wallThicknessMm: number,
    side: ThinWallSide,
    joinType: Offset2DJoinType,
    toleranceMm: number,
  ): ShapeId;
  createOpenChainOffsetFace2D(
    frame: SketchPlaneFrame,
    points2D: readonly Vec2[],
    thicknessMm: number,
    side: RibSideMode,
    joinType: Offset2DJoinType,
    toleranceMm: number,
  ): ShapeId;
  splitShapeWithPlane(
    shapeId: ShapeId,
    planeOrigin: Vec3,
    planeNormal: Vec3,
  ): readonly ShapeId[];
  splitShapeWithTools(shapeId: ShapeId, toolShapeIds: readonly ShapeId[]): readonly ShapeId[];
  unwrapSolids(shapeId: ShapeId): readonly ShapeId[];
  extractFaceShape(shapeId: ShapeId, faceIndex: number): ShapeId;
  offsetFaceShape(faceShapeId: ShapeId, offsetMm: number, toleranceMm: number): ShapeId;
  scaleShape(shapeId: ShapeId, center: Vec3, factor: number): ShapeWithEvolution;
  transformShape(shapeId: ShapeId, matrix3x4: AffineMatrix3x4): ShapeWithEvolution;
  getVolume(shapeId: ShapeId): number;
  getSurfaceArea(shapeId: ShapeId): number;
  getCenterOfMass(shapeId: ShapeId): Vec3;
  getInertia(shapeId: ShapeId): InertiaTensor3x3;
  getShapeMaxTolerances(shapeId: ShapeId): ShapeMaxTolerances;
  isValidShape(shapeId: ShapeId): boolean;
  getBoundingBox(shapeId: ShapeId): BoundingBox;
  getPlanarFaces(shapeId: ShapeId): readonly PlanarFaceInfo[];
  getFaceDescriptors(shapeId: ShapeId): readonly RawFaceDescriptor[];
  getEdgeDescriptors(
    shapeId: ShapeId,
    options?: EdgeDescriptorOptions,
  ): readonly RawEdgeDescriptor[];
  evaluateEdgePointAndTangent(
    shapeId: ShapeId,
    edgeIndex: number,
    normalizedParam: number,
  ): EdgePointTangent;
  getFaceSurfaceAxis(shapeId: ShapeId, faceIndex: number): SurfaceAxisInfo;
  resolvePlanarFaceFrame(shapeId: ShapeId, selector: PlanarFaceSelector): SketchPlaneFrame;
  tessellate(shapeId: ShapeId, options?: TessellationOptions): TessellatedMesh;
  tessellateWithFaces(shapeId: ShapeId, options?: TessellationOptions): TessellatedMeshWithFaces;
  exportStep(shapeId: ShapeId, options?: StepExportOptions): string;
  importStep(stepText: string): ShapeId;
  exportXcafStep(nodes: readonly XcafExportNode[], options?: XcafStepExportOptions): string;
  importXcafStep(stepText: string): XcafImportResult;
  releaseShape(shapeId: ShapeId): void;
  getActiveShapeCount(): number;
  getWasmShapeCount(): number;
  dispose(): void;
}

function assertPositiveFinite(primitive: string, name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(
      `${primitive} parameter "${name}" must be a positive finite number, received ${String(value)}`,
    );
  }
}

function assertNonNegativeFinite(primitive: string, name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(
      `${primitive} parameter "${name}" must be a non-negative finite number, received ${String(value)}`,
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

/** Validate parametric cone or frustum dimensions before sending them to the B-Rep kernel. */
export function validateConeParams(params: ConeParams): void {
  assertNonNegativeFinite('Cone', 'bottomRadius', params.bottomRadius);
  assertNonNegativeFinite('Cone', 'topRadius', params.topRadius);
  if (params.bottomRadius + params.topRadius <= 0) {
    throw new RangeError(
      `Cone requires bottomRadius + topRadius > 0, received bottomRadius=${String(params.bottomRadius)}, topRadius=${String(params.topRadius)}`,
    );
  }
  assertPositiveFinite('Cone', 'height', params.height);
  if (params.origin !== undefined) {
    validateVec3('origin', params.origin);
  }
}

/** Validate parametric torus dimensions before sending them to the B-Rep kernel. */
export function validateTorusParams(params: TorusParams): void {
  assertPositiveFinite('Torus', 'majorRadius', params.majorRadius);
  assertPositiveFinite('Torus', 'minorRadius', params.minorRadius);
  if (params.majorRadius <= params.minorRadius) {
    throw new RangeError(
      `Torus requires majorRadius > minorRadius, received majorRadius=${String(params.majorRadius)}, minorRadius=${String(params.minorRadius)}`,
    );
  }
  if (params.origin !== undefined) {
    validateVec3('origin', params.origin);
  }
}
