import type {
  PlanarFaceSelector,
  SketchEntity,
  SketchEntityId,
  SketchPlaneFrame,
  Vec2,
} from '../sketch/sketch-schema.js';
import type { BRepProfileSegment, SketchProfileRegion } from '../sketch/profile-extractor.js';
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
  /** When true, routes to OCCT `tessellateRelative` (deflection relative to edge/face size). */
  readonly relative?: boolean | undefined;
}

/** Options for sampling a wire/edge/compound shape into packed world-mm wireframe line segments. */
export interface WireframeSampleOptions {
  /** Chord deflection in canonical mm (defaults to profile linearDeflectionMm). */
  readonly deflectionMm: number;
}

/** Packed world-mm polyline segments and analytical arc length sampled from a B-Rep wire/edge/compound. */
export interface SampledWireframePolylines {
  /** Packed [x0,y0,z0, x1,y1,z1, ...] world-mm segment pairs ready for zero-copy Transferable. */
  readonly segmentsMm: Float32Array;
  /** Exact analytical arc length computed by OCCT BRepGProp::LinearProperties (`occt.getLength`). */
  readonly totalLengthMm: number;
  readonly edgeCount: number;
}

/** Options for opt-in multi-stage B-Rep shape healing (`healImportedShape`). */
export interface HealImportedShapeOptions {
  /** Primary solid healing tolerance in mm (strictly in `(0, 1e-3]`; defaults to `1e-4`, escalating to `1e-3`). */
  readonly toleranceMm?: number | undefined;
  /** Maximum face count eligible for deep multi-pass healing (Stages 2–4); larger shapes run Stage 1 `fixShape` only (defaults to `2000`). */
  readonly maxFacesForDeepHeal?: number | undefined;
  /**
   * Optional wall-clock budget in ms (strictly in `(0, 15000]`) enabling bounded selective invalid-leaf
   * Stage 5b healing on compounds exceeding `maxFacesForDeepHeal` at locked `<= 1e-3 mm` tolerance.
   */
  readonly selectiveLargeCompoundHealMs?: number | undefined;
}

/** Result of opt-in B-Rep shape healing (`healImportedShape`). */
export interface HealImportedShapeResult {
  /** Original `shapeId` on fast-path or unhealable failure; new caller-owned `ShapeId` when healed. */
  readonly shapeId: ShapeId;
  /** True iff a new healed shape handle was produced (caller must release it separately from input). */
  readonly healed: boolean;
  /** True iff the returned shape passes strict `BRepCheck_Analyzer`. */
  readonly isValid: boolean;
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

/** OCCT XCAFDimTolObjects_GeomToleranceType names for the X-04 DimTol spike. */
export type XcafGeomToleranceKind =
  | 'angularity'
  | 'circularRunout'
  | 'circularity'
  | 'coaxiality'
  | 'concentricity'
  | 'cylindricity'
  | 'flatness'
  | 'parallelism'
  | 'perpendicularity'
  | 'position'
  | 'profileOfLine'
  | 'profileOfSurface'
  | 'straightness'
  | 'symmetry'
  | 'totalRunout';

/** Material condition modifier for ISO 1101 / ISO 10303-242 semantic PMI (`X-04`). */
export type XcafGeomToleranceModifier = 'RFS' | 'MMC' | 'LMC';

/** Ordered datum reference entry inside a semantic geometric tolerance frame (`X-04`). */
export interface XcafDatumReferenceSpec {
  readonly name: string;
  readonly modifier?: XcafGeomToleranceModifier | undefined;
}

/** Semantic GD&T datum attachment on an XCAF part or face sub-shape (`X-04`). */
export interface XcafDatumSpec {
  readonly name: string;
  readonly description?: string | undefined;
  readonly identification?: string | undefined;
  readonly faceIndex?: number | undefined;
}

/** Semantic geometric tolerance attachment on an XCAF part or face sub-shape (`X-04`). */
export interface XcafGeomToleranceSpec {
  readonly kind: XcafGeomToleranceKind;
  readonly valueMm: number;
  readonly name?: string | undefined;
  /** True for cylindrical Ø tolerance zone (`XCAFDimTolObjects_GeomToleranceTypeValue_Diameter`). */
  readonly diameterZone?: boolean | undefined;
  /** Material condition modifier on the tolerance value (`RFS` | `MMC` | `LMC`). */
  readonly modifier?: XcafGeomToleranceModifier | undefined;
  /** Legacy shorthand datum names (defaults each datum ref to RFS when `datumRefs` is omitted). */
  readonly datumNames?: readonly string[] | undefined;
  /** Ordered primary/secondary/tertiary datum references with optional per-datum MMC/LMC modifiers. */
  readonly datumRefs?: readonly XcafDatumReferenceSpec[] | undefined;
  readonly faceIndex?: number | undefined;
}

/** Imported standalone semantic datum definition from XCAFDoc_DimTolTool (`X-04`). */
export interface XcafImportedDatum {
  readonly name: string;
  readonly description: string;
  readonly identification: string;
}

/** Imported semantic geometric tolerance from XCAFDoc_DimTolTool (`X-04`). */
export interface XcafImportedGeomTolerance {
  readonly kind: XcafGeomToleranceKind | 'none';
  readonly valueMm: number;
  readonly name: string;
  readonly diameterZone?: boolean | undefined;
  readonly modifier?: XcafGeomToleranceModifier | undefined;
  readonly datumNames: readonly string[];
  readonly datumRefs?: readonly XcafDatumReferenceSpec[] | undefined;
}

/** Named body / assembly entry for XCAF STEP export. */
export interface XcafExportNode {
  /** Solid/compound shape handle; omit only for pure-assembly container nodes that have children. */
  readonly shapeId?: ShapeId | undefined;
  readonly name: string;
  /** Optional explicit assembly container flag (automatically enabled when `shapeId` is omitted). */
  readonly assembly?: boolean | undefined;
  readonly color?: XcafColor3 | undefined;
  readonly location?: XcafLocation | undefined;
  /** Optional exact row-major 3x4 placement matrix (eliminates Euler gimbal-lock drift via xcafAddComponentMatrix/Ref). */
  readonly locationMatrix?: AffineMatrix3x4 | undefined;
  /** Optional prototype sharing key so repeated children emit shared STEP NEXT_ASSEMBLY_USAGE_OCCURRENCE references. */
  readonly prototypeKey?: string | undefined;
  readonly faceOverrides?: readonly XcafSubShapeFaceSpec[] | undefined;
  /** Optional semantic GD&T datums attached to this part or its faces (X-04 spike). */
  readonly datums?: readonly XcafDatumSpec[] | undefined;
  /** Optional semantic geometric tolerances attached to this part or its faces (X-04 spike). */
  readonly geomTolerances?: readonly XcafGeomToleranceSpec[] | undefined;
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
  /** Imported standalone semantic datum definitions read via XCAFDoc_DimTolTool (`X-04`). */
  readonly datums?: readonly XcafImportedDatum[] | undefined;
  /** Imported semantic geometric tolerances read via XCAFDoc_DimTolTool (`X-04`). */
  readonly geomTolerances?: readonly XcafImportedGeomTolerance[] | undefined;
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

/** Options for per-face B-Rep offsetting (`offsetFacesShape`). */
export interface OffsetFacesOptions {
  readonly toleranceMm: number;
  readonly joinType?: ShellJoinType | undefined;
}

/** Move Face transformation specification (`moveFacesShape`). */
export type MoveFacesSpec =
  | {
      readonly mode: 'translate';
      readonly deltaMm: Vec3;
      readonly joinType?: ShellJoinType | undefined;
    }
  | {
      readonly mode: 'rotate';
      readonly axisOriginMm: Vec3;
      readonly axisDirection: Vec3;
      readonly angleRad: number;
    };

/** Options for Direct Face Edit move/defeature operations. */
export interface DirectFaceOpOptions {
  readonly toleranceMm: number;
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

/** Underlying geometric surface classification for B-Rep faces (M4.1). */
export type SurfaceKind =
  | 'plane'
  | 'cylinder'
  | 'cone'
  | 'sphere'
  | 'torus'
  | 'bspline'
  | 'bezier'
  | 'offset'
  | 'revolution'
  | 'extrusion'
  | 'other';

/** Exact rational or non-rational 3D NURBS curve specification in canonical mm. */
export interface NurbsCurveSpec {
  readonly degree: number;
  readonly poles: readonly Vec3[];
  /** Positive weights matching `poles.length`; omitted for non-rational curves (all 1.0). */
  readonly weights?: readonly number[] | undefined;
  readonly knots: readonly number[];
  readonly multiplicities: readonly number[];
  readonly periodic?: boolean | undefined;
}

/** Exact rational or non-rational tensor-product 3D NURBS surface specification in canonical mm. */
export interface NurbsSurfaceSpec {
  readonly degreeU: number;
  readonly degreeV: number;
  /** Control net `poles[i][j]` where `i` runs along U (`0..nbU-1`) and `j` runs along V (`0..nbV-1`). */
  readonly poles: readonly (readonly Vec3[])[];
  /** Optional positive weights matching `poles[i][j]` shape; omitted for non-rational surfaces. */
  readonly weights?: readonly (readonly number[])[] | undefined;
  readonly knotsU: readonly number[];
  readonly knotsV: readonly number[];
  readonly multiplicitiesU: readonly number[];
  readonly multiplicitiesV: readonly number[];
  readonly periodicU?: boolean | undefined;
  readonly periodicV?: boolean | undefined;
}

/** Local placement frame for analytic elementary surfaces. */
export interface SurfaceFrame3D {
  readonly location: Vec3;
  readonly axis: Vec3;
  readonly xDirection: Vec3;
  readonly isDirect: boolean;
}

/** Exact underlying surface geometry read from a B-Rep face. */
export type ExactSurfaceGeometry =
  | {
      readonly kind: 'plane';
      readonly location: Vec3;
      readonly normal: Vec3;
      readonly xDirection: Vec3;
      readonly isDirect: boolean;
    }
  | {
      readonly kind: 'cylinder';
      readonly radius: number;
      readonly frame: SurfaceFrame3D;
    }
  | {
      readonly kind: 'cone';
      readonly refRadius: number;
      readonly semiAngleRad: number;
      readonly frame: SurfaceFrame3D;
    }
  | {
      readonly kind: 'sphere';
      readonly radius: number;
      readonly frame: SurfaceFrame3D;
    }
  | {
      readonly kind: 'torus';
      readonly majorRadius: number;
      readonly minorRadius: number;
      readonly frame: SurfaceFrame3D;
    }
  | {
      readonly kind: 'bspline';
      readonly nurbs: NurbsSurfaceSpec;
    }
  | {
      readonly kind: 'other';
      readonly rawKind: SurfaceKind;
      readonly nurbs?: NurbsSurfaceSpec | undefined;
    };

/** Parametric UV domain bounds of a B-Rep face surface. */
export interface SurfaceUVBounds {
  readonly uMin: number;
  readonly uMax: number;
  readonly vMin: number;
  readonly vMax: number;
}

/** Principal, Gaussian, and mean curvatures at a surface `(u, v)` point (units: mm^-1 / mm^-2). */
export interface SurfaceCurvatureSample {
  readonly minCurvature: number;
  readonly maxCurvature: number;
  readonly gaussianCurvature: number;
  readonly meanCurvature: number;
}

/** Point-in-face parametric classification relative to the face's trimming loops. */
export type PointFaceClassification = 'in' | 'on' | 'out';

/** Target continuity order along a fill-surface boundary constraint. */
export type FillSurfaceContinuity = 'G0' | 'G1' | 'G2';

/** Single boundary edge constraint for N-sided surface filling (`fillSurfaceShape`). */
export interface FillSurfaceBoundarySpec {
  readonly edgeShapeId: ShapeId;
  readonly supportFaceShapeId?: ShapeId | undefined;
  readonly continuity?: FillSurfaceContinuity | undefined;
}

/** Parameters for N-sided smooth surface filling (`fillSurfaceShape`). */
export interface FillSurfaceParams {
  readonly boundaries: readonly FillSurfaceBoundarySpec[];
  readonly interiorPoints?: readonly Vec3[] | undefined;
  readonly guideEdgeIds?: readonly ShapeId[] | undefined;
  readonly initFaceId?: ShapeId | undefined;
  readonly degree?: number | undefined;
  readonly pointsOnCurve?: number | undefined;
  readonly iterations?: number | undefined;
  readonly anisotropy?: boolean | undefined;
  readonly tolerance2dMm?: number | undefined;
  readonly tolerance3dMm?: number | undefined;
  readonly toleranceAngularRad?: number | undefined;
  readonly toleranceCurvature?: number | undefined;
  readonly maxDegree?: number | undefined;
  readonly maxSegments?: number | undefined;
}

/** Options for interpolating a 3D B-spline curve edge. */
export interface InterpolatedCurveOptions {
  readonly periodic?: boolean | undefined;
  readonly startTangent?: Vec3 | undefined;
  readonly endTangent?: Vec3 | undefined;
}

/** Options for wire-based open or solid lofting (`loftWiresShape`). */
export interface OpenLoftOptions {
  readonly isSolid?: boolean | undefined;
  readonly ruled?: boolean | undefined;
  readonly startVertex?: Vec3 | undefined;
  readonly endVertex?: Vec3 | undefined;
}

/** Options for wire-based 1-rail and 2-rail surface sweeping (`sweepWireShape`). */
export interface OpenSweepOptions {
  readonly mode?: SweepModeKind | undefined;
  readonly up?: Vec3 | undefined;
  readonly auxRailWireId?: ShapeId | undefined;
  readonly guideContact?: SweepGuideContactKind | undefined;
  readonly curvilinearEquivalence?: boolean | undefined;
  readonly transitionMode?: SweepTransitionKind | undefined;
  readonly withContact?: boolean | undefined;
  readonly withCorrection?: boolean | undefined;
  readonly supportFaceId?: ShapeId | undefined;
  readonly law?: SweepLawSpec | undefined;
  readonly tol3dMm?: number | undefined;
  readonly boundTolMm?: number | undefined;
  readonly tolAngularRad?: number | undefined;
  readonly maxDegree?: number | undefined;
  readonly maxSegments?: number | undefined;
}

/** Options for knitting/sewing open faces or shells (`sewShapes`). */
export interface SewShapesOptions {
  readonly toleranceMm?: number | undefined;
  readonly solidify?: boolean | undefined;
}

/** Exact volumetric overlap metrics from fuzzyValue=0 B-Rep Common inside an arena checkpoint. */
export interface ShapeOverlapMetrics {
  /** True iff the intersection contains >= 1 solid with volumeMm3 > volumeThresholdMm3. */
  readonly hasOverlap: boolean;
  /** Exact intersection solid volume in mm^3 (`0` when disjoint or tangent-only). */
  readonly volumeMm3: number;
  /** Center of mass of the overlap solid in canonical world mm (`null` when !hasOverlap). */
  readonly centroidMm: Vec3 | null;
  /** Exact axis-aligned bounding box of the overlap solid (`null` when !hasOverlap). */
  readonly boundingBoxMm: BoundingBox | null;
}

/** Visibility and smoothness classification emitted by OCCT HLRBRep (`projectEdges`). */
export type HlrEdgeCategory =
  | 'visibleSharp'
  | 'visibleSmooth'
  | 'visibleOutline'
  | 'hiddenSharp'
  | 'hiddenSmooth'
  | 'hiddenOutline';

/** Analytic 2D projected curve in view-plane coordinates (U right, V up, canonical mm). */
export type HlrProjectedCurve2D =
  | { readonly kind: 'line'; readonly start: Vec2; readonly end: Vec2 }
  | {
      readonly kind: 'arc';
      readonly center: Vec2;
      readonly radius: number;
      /** Start angle in radians measured CCW from +U. */
      readonly startAngle: number;
      /** Signed sweep angle in radians (>0 CCW, <0 CW), |sweepAngle| <= 2*PI. */
      readonly sweepAngle: number;
    }
  | { readonly kind: 'circle'; readonly center: Vec2; readonly radius: number }
  | {
      readonly kind: 'ellipse';
      readonly center: Vec2;
      readonly majorRadius: number;
      readonly minorRadius: number;
      /** Angle of major axis measured CCW from +U in radians. */
      readonly rotationRad: number;
      /** Start parameter in radians along ellipse frame. */
      readonly startParam: number;
      /** Signed sweep parameter in radians (>0 CCW, <0 CW). */
      readonly sweepParam: number;
    }
  | {
      readonly kind: 'bspline';
      readonly degree: number;
      readonly poles: readonly Vec2[];
      readonly weights?: readonly number[] | undefined;
      readonly knots: readonly number[];
      readonly multiplicities: readonly number[];
      readonly periodic: boolean;
    }
  | { readonly kind: 'polyline'; readonly points: readonly Vec2[]; readonly closed: boolean };

/** Single projected 2D HLR edge tagged with OCCT visibility/smoothness category. */
export interface HlrProjectedEdge {
  readonly category: HlrEdgeCategory;
  readonly curve: HlrProjectedCurve2D;
}

/** Input camera basis for orthographic/axonometric HLR projection. */
export interface HlrProjectionOptions {
  /** View-plane origin in world mm (default `[0, 0, 0]`). */
  readonly viewOrigin?: Vec3 | undefined;
  /** Unit normal pointing FROM the scene TOWARD the viewer (matches OCCT `gp_Ax2` +Z). */
  readonly viewDirection: Vec3;
  /** Unit screen-right (+U) vector orthogonal to `viewDirection` (screen-up +V = `viewDirection x xAxis`). */
  readonly xAxis?: Vec3 | undefined;
  /** Chord fallback deflection in mm for non-analytic/unconvertible curves (default `1e-4`). */
  readonly fallbackDeflectionMm?: number | undefined;
  /** Whether to extract hidden edges (default `true`). */
  readonly includeHidden?: boolean | undefined;
}

/** Leak-free analytic HLR projection result (zero kernel ShapeHandles retained). */
export interface HlrProjectionResult {
  readonly viewOrigin: Vec3;
  readonly viewDirection: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly edges: readonly HlrProjectedEdge[];
  readonly bounds2D: { readonly min: Vec2; readonly max: Vec2 };
}

/**
 * Exact 2D curve segment in a SketchPlaneFrame's local (u, v) plane (canonical mm)
 * for constructing high-precision closed planar B-Rep wires and faces (M6.1 gears,
 * watch wheels, cams, mainplates) inside a single arena-scoped kernel call.
 */
export type PlanarCurve2DSegment =
  | {
      readonly kind: 'line';
      readonly start: Vec2;
      readonly end: Vec2;
    }
  | {
      readonly kind: 'arc';
      readonly start: Vec2;
      readonly mid: Vec2;
      readonly end: Vec2;
    }
  | {
      readonly kind: 'circle';
      readonly center: Vec2;
      readonly radius: number;
      /** true = CCW (+normal outer boundary), false = CW (-normal hole boundary). */
      readonly ccw: boolean;
    }
  | {
      /**
       * Exact C2 not-a-knot cubic B-spline through `points` via `occt.interpolatePoints(pts, periodic)`.
       * NOTE (R9 Probe 3A): Never pass unit end-tangents for involute flanks — OCCT's
       * `GeomAPI_Interpolate::Load(V1, V2, Scale=Standard_True)` introduces O(h^2) endpoint
       * overshoot (`4.08e-3 * m` error vs `7.88e-7 * m` untangented at N=25 Chebyshev-roll).
       */
      readonly kind: 'interpolated';
      readonly points: readonly Vec2[];
      readonly periodic?: boolean | undefined;
    };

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
    region: SketchProfileRegion<BRepProfileSegment>,
    toleranceMm: number,
  ): ShapeId;
  createPlanarFaceFromProfileWithEdges(
    frame: SketchPlaneFrame,
    region: SketchProfileRegion<BRepProfileSegment>,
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
  scaleShapeAnisotropic(
    shapeId: ShapeId,
    center: Vec3,
    scale: readonly [number, number, number],
  ): ShapeWithEvolution;
  transformShape(shapeId: ShapeId, matrix3x4: AffineMatrix3x4): ShapeWithEvolution;
  /** Apply a general 3x4 affine transformation (gp_GTrsf, |det(A)| > 1e-12) with full evolution history. */
  generalTransformShape(shapeId: ShapeId, matrix3x4: AffineMatrix3x4): ShapeWithEvolution;
  /** Offset selected faces along outward normals via BRepOffset_MakeOffset::SetOffsetOnFace with full history. */
  offsetFacesShape(
    shapeId: ShapeId,
    faceIndices: readonly number[],
    distancesMm: readonly number[],
    options: OffsetFacesOptions,
  ): ShapeWithEvolution;
  /** Move selected faces via translation or pivot-axis rotation with full evolution history. */
  moveFacesShape(
    shapeId: ShapeId,
    faceIndices: readonly number[],
    spec: MoveFacesSpec,
    options: DirectFaceOpOptions,
  ): ShapeWithEvolution;
  /** Remove and heal selected feature faces via BRepAlgoAPI_Defeaturing with full history (rejects silent no-ops). */
  deleteFacesHealShape(
    shapeId: ShapeId,
    faceIndices: readonly number[],
    options: DirectFaceOpOptions,
  ): ShapeWithEvolution;
  /** Create an O(1) topology-sharing located instance of a shape using a row-major 3x4 affine matrix. */
  locateShape(shapeId: ShapeId, matrix3x4: AffineMatrix3x4): ShapeId;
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
  /** Opt-in multi-stage B-Rep healing (`fixShape` -> `removeDegenerateEdges`/`fixFaceOrientations` -> `healSolid`). */
  healImportedShape(
    shapeId: ShapeId,
    options?: HealImportedShapeOptions,
  ): HealImportedShapeResult;
  /** O(1) sub-shape count without materializing per-sub-shape WASM handles. */
  getSubShapeCount(
    shapeId: ShapeId,
    type: 'vertex' | 'edge' | 'wire' | 'face' | 'shell' | 'solid',
  ): number;
  exportXcafStep(nodes: readonly XcafExportNode[], options?: XcafStepExportOptions): string;
  importXcafStep(stepText: string): XcafImportResult;
  // M4.1 strictly additive NURBS & freeform surfacing primitives & queries
  createNurbsEdgeShape(spec: NurbsCurveSpec): ShapeId;
  createBezierEdgeShape(controlPoints: readonly Vec3[]): ShapeId;
  createInterpolatedCurveShape(
    points: readonly Vec3[],
    options?: InterpolatedCurveOptions,
  ): ShapeId;
  createLine3DEdgeShape(start: Vec3, end: Vec3): ShapeId;
  createArc3DEdgeShape(start: Vec3, mid: Vec3, end: Vec3): ShapeId;
  sampleWireframePolylines(
    shapeId: ShapeId,
    options: WireframeSampleOptions,
  ): SampledWireframePolylines;
  createWireFromEdgesShape(edgeShapeIds: readonly ShapeId[]): ShapeId;
  getEdgeNurbsData(shapeId: ShapeId, edgeIndex?: number): NurbsCurveSpec;
  createNurbsSurfaceShape(spec: NurbsSurfaceSpec): ShapeId;
  createBSplineSurfaceShape(controlPoints: readonly (readonly Vec3[])[]): ShapeId;
  loftWiresShape(wireShapeIds: readonly ShapeId[], options?: OpenLoftOptions): ShapeId;
  sweepWireShape(
    profileWireId: ShapeId,
    spineWireId: ShapeId,
    options?: OpenSweepOptions,
  ): ShapeId;
  fillSurfaceShape(params: FillSurfaceParams): ShapeId;
  makeFaceOnSurfaceShape(surfaceFaceId: ShapeId, boundaryWireId: ShapeId): ShapeId;
  createEdgeOnSurfaceShape(
    faceShapeId: ShapeId,
    points: readonly Vec3[],
    toleranceMm?: number,
    closed?: boolean,
  ): ShapeId;
  addFaceHolesShape(faceShapeId: ShapeId, holeWireIds: readonly ShapeId[]): ShapeId;
  removeFaceHolesShape(faceShapeId: ShapeId, holeIndices: readonly number[]): ShapeId;
  offsetOpenFaceShape(faceOrShellId: ShapeId, distanceMm: number, toleranceMm: number): ShapeId;
  thickenShape(faceOrShellId: ShapeId, thicknessMm: number, toleranceMm: number): ShapeId;
  sewShapes(shapeIds: readonly ShapeId[], options?: SewShapesOptions): ShapeId;
  splitFaceShape(faceOrShellId: ShapeId, toolShapeIds: readonly ShapeId[]): readonly ShapeId[];
  getFaceSurfaceData(shapeId: ShapeId, faceIndex?: number): ExactSurfaceGeometry;
  getFaceSurfaceCurvature(
    shapeId: ShapeId,
    u: number,
    v: number,
    faceIndex?: number,
  ): SurfaceCurvatureSample;
  getFaceSurfaceNormal(shapeId: ShapeId, u: number, v: number, faceIndex?: number): Vec3;
  getFacePointOnSurface(shapeId: ShapeId, u: number, v: number, faceIndex?: number): Vec3;
  getFaceUvBounds(shapeId: ShapeId, faceIndex?: number): SurfaceUVBounds;
  getFaceUvFromPoint(shapeId: ShapeId, point: Vec3, faceIndex?: number): Vec2;
  projectPointOnFace(shapeId: ShapeId, point: Vec3, faceIndex?: number): Vec3;
  classifyFacePoint(
    shapeId: ShapeId,
    u: number,
    v: number,
    faceIndex?: number,
  ): PointFaceClassification;
  /** Exact minimum Euclidean distance in mm via BRepExtrema_DistShapeShape (`occt.distanceBetween`). */
  getMinimumDistance(aId: ShapeId, bId: ShapeId): number;
  /**
   * Exact B-Rep solid overlap metrics via `occt.booleanOp(Common, ..., { fuzzyValue: 0 })`
   * (no history, no simplify) bracketed inside `checkpoint()`/`releaseSince()` (`P-13 = 0`).
   */
  measureOverlapVolume(
    aId: ShapeId,
    bId: ShapeId,
    volumeThresholdMm3?: number,
  ): ShapeOverlapMetrics;
  /**
   * Exact orthographic/axonometric HLR edge projection via retained `libTKHLR.a` (`occt.projectEdges`)
   * with analytic `occt.curveData()` extraction, bracketed inside `checkpoint()`/`releaseSince()` (`P-13 = 0`).
   */
  projectShapeHlr(shapeId: ShapeId, options: HlrProjectionOptions): HlrProjectionResult;
  /**
   * Build one closed, healed 3D TopoDS_Wire lying on `frame` from ordered 2D curve segments.
   * Executes inside `checkpoint()`/`releaseSince(mark)` (`P-13 = 0`); returns 1 caller-owned `ShapeId`.
   * Feeds directly into existing `loftWiresShape(wires, { isSolid: true, ruled: false })` for helical gears.
   */
  createClosedWireFromCurves2D(
    frame: SketchPlaneFrame,
    segments: readonly PlanarCurve2DSegment[],
    wireHealToleranceMm: number,
  ): ShapeId;
  /**
   * Build one exact planar TopoDS_Face on `frame` from a CCW `outerLoop` and zero or more CW `holeLoops`
   * (arbor bore, crossing-out spokes, internal ring teeth, jewel pockets).
   * Executes inside `checkpoint()`/`releaseSince(mark)` (`P-13 = 0`); returns 1 caller-owned `ShapeId`.
   * Feeds directly into existing `extrudeShape(faceId, [0, 0, thicknessMm])`.
   */
  createPlanarFaceFromCurveLoops(
    frame: SketchPlaneFrame,
    outerLoop: readonly PlanarCurve2DSegment[],
    holeLoops: readonly (readonly PlanarCurve2DSegment[])[],
    wireHealToleranceMm: number,
  ): ShapeId;
  releaseShape(shapeId: ShapeId): void;
  getActiveShapeCount(): number;
  getWasmShapeCount(): number;
  /** Return current WASM linear memory heap size in bytes (`0` when disposed). */
  getWasmHeapBytes(): number;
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
