# Phase 0 Research R2 — Rhino-Style Surfacing, Unrolling/Flattening & Leathercraft Architecture

- **Status:** Draft Specification (Ready for `@planner` review -> ADR 006)
- **Date:** 2026-11-23
- **Target Milestones:** Milestone 4 (`M4.1` Surfacing, `M4.2` Unroll/Flatten, `M4.3` Leathercraft Addons, `M4.4` Laser/Plotter Handoff)
- **Shared Kernel Anchors:**
  - Canonical units: IEEE-754 double-precision `mm`, right-handed Z-up (`+X` Right, `+Y` Back, `+Z` Up).
  - Precision profile: `leather` (`brepTolerance: 5e-2 mm`, `solverTolerance: 1e-4 mm`, developable unroll edge-length error `<= 0.05 mm`), coexisting cleanly with `machining` (`1e-3 / 1e-5 mm`) and `horology` (`1e-4 / 1e-6 mm`).
  - Strict isolation: all `occt-wasm` imports confined to `packages/kernel/src/adapter/occt-wasm-kernel.ts` behind `BRepKernel`; zero DOM/Three.js imports in `packages/kernel`; leak-free `ShapeId` lifecycle (`getActiveShapeCount() === 0`); all mutations via serializable `DocumentCommand` in `DocumentSession`.

---

## 1. Executive Recommendation

SJ Cad should deliver Rhino-class freeform surfacing, exact developable unrolling, double-curved surface flattening, and parametric leathercraft production tooling **without introducing a second heavy C++/WASM geometry kernel in Milestone 4**:

1. **Surfacing Core (`M4.1`) — Native `occt-wasm@5.18.1` + Headless TS NURBS Differential Evaluator:**
   - Directly verified against `node_modules/occt-wasm/dist/{index,types,raw-types}.d.ts` (`^5.17.2`, installed `5.18.1`): `occt-wasm` already exposes exact `nurbsSurface`, `bsplineSurface`, `makeBSplineEdge`, `makeBezierEdge`, `interpolatePointsWithTangents`, ruled & smooth `loft`, full 1-rail and 2-rail `sweepFull` (`SweepMode.Auxiliary` + `SweepContact.ContactOnBorder` + `SweepLaw`), N-sided `fillSurface` (G0/G1/G2 continuity, interior points & guides), `makeFaceOnSurface`, `split`, `section`, `sectionPlane`, `surfaceData` (returning exact analytic frames AND complete `NurbsSurfaceData` poles/weights/knots/multiplicities), `surfaceCurvature`, `uvFromPoint`, and `classifyPointOnFace`.
   - Build a compact (~450 LOC) headless TypeScript Cox-de Boor NURBS evaluator (`packages/kernel/src/surfacing/nurbs-eval.ts`) to bridge the exact verified gaps in `occt-wasm@5.18.1`: analytic `D1`/`D2` surface derivatives, principal/ruling directions, Gordon `NetworkSrf` patch synthesis (emitted as `NurbsSurfaceInput` back into `occt.nurbsSurface`), UV recovery for `meshShape` triangles (since `occt-wasm` `Mesh` omits `uvs`), and per-vertex curvature fields for Three.js Zebra/Gaussian shaders.
   - **Reject `verb-nurbs`:** inactive/legacy Haxe-compiled JS with sparse TypeScript typings and redundant NURBS representation.

2. **3D-to-2D Unrolling & Flattening (`M4.2`) — 3-Tier Deterministic Pipeline in Pure Headless TypeScript:**
   - **Tier 0 (Developability Classifier):** Evaluate dimensionless Gaussian curvature $\tilde{K} = |K|\cdot \text{Area}$ and principal curvature ratio across interior `classifyPointOnFace === 'in'` samples.
   - **Tier 1 (`UnrollSrf` Exact Analytic):** Plane, Cylinder, and Cone faces unroll via exact closed-form isometric maps (`0.0000 mm` error), mapping boundary curves and holes directly without triangle drift.
   - **Tier 2 (`UnrollSrf` General Developable):** Ruled lofts, extrusions, and single-curvature NURBS (`max(|K|·Area) < 1e-3`) unroll via **ruling-aligned adaptive triangle strips + rigid circle-circle hinge unfolding** (chord sagitta refined to `<= 0.005 mm`), guaranteeing `<= 0.05 mm` edge-length error with deterministic seam cutting for closed sleeves.
   - **Tier 3 (`Squish` Doubly-Curved Flattening):** Disk-topology conditioning (explicit user seams or auto-dart cuts) -> **LSCM** conformal seed -> **Local-Global ARAP with Asymmetric Stretch/Compression Elasticity** (matching Rhino `Squish` presets: `rigid`, `leather-vegtan`, `leather-chrome`, `stretch-only`, `compress-only`), solved via pure-TS `Float64Array` sparse `LDL^T` Cholesky with RCM ordering. Pre-factoring the constant cotangent Laplacian yields **5–45 ms** total solve time for 500–8,000 triangle leather panels inside the Web Worker, with exact per-triangle SVD principal stretches $(\sigma_1, \sigma_2)$, areal strain, edge error, zero-foldover check, and barycentric `SquishBack` 2D-to-3D projection.

3. **Leathercraft Addons & 2D Hide/Sheet Nesting (`M4.3`) — `clipper2-ts` (`BSL-1.0`) + Custom Parametric Kernel:**
   - Adopt **`clipper2-ts`** (`BSL-1.0`, pure TS, Web Worker native, integer-exact 64-bit math) behind an internal `Polygon2DEngine` port for uniform offsetting (`InflatePaths`), kerf inflation, boolean union/difference, and exact `MinkowskiDiff` No-Fit Polygon (NFP) / Inner-Fit Polygon (IFP) computation.
   - Implement leathercraft domain generators natively in `packages/kernel/src/leather/`:
     - **Stitch-line generator** with configurable pricking-iron pitches (`2.7, 3.0, 3.38, 3.85, 4.0, 5.0 mm` + custom), French slanted slit / diamond / round punch geometry, edge margin offset, and exact **corner-anchored pitch redistribution** + **center-out symmetric** modes.
     - **Variable per-edge seam allowances** (custom offset-bisector + corner miter/bevel/round/relief-notch builder cleaned via `clipper2-ts`).
     - **Perimeter-matched gusset builder** incorporating leather thickness $t$ and neutral-axis bend factor $k \in [0.35, 0.55]$ with 1-to-1 stitch-hole and center-tick synchronization.
     - **Skiving zone metadata** and **parametric hardware hole libraries** (rivets, Chicago screws, snaps, buckles, Sam Browne studs) mapped cleanly to Tier-1 production SVG/DXF layers (`cut`, `stitch`, `score`, `pen`, `knife`, `crease`).
     - **NFP + Bottom-Left-Fill + Seeded Simulated Annealing nesting** onto rectangular sheets or irregular hide polygons with grain-direction angle locks and defect/scar exclusion zones.

---

## 2. Candidate Evaluation Matrix

### 2.1 NURBS & Freeform Surfacing Engine

| Candidate | Exact B-Rep / STEP | Web Worker & Headless Node | License | Maintenance & TS Quality | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`occt-wasm` (`^5.17.2`, installed `5.18.1`) + Custom TS NURBS Eval** | **Yes** (native OCCT B-Rep + AP214/AP242) | **First-class** (already integrated behind `BRepKernel`) | Wrapper `MIT OR Apache-2.0`; WASM `LGPL-2.1-only` | Active; strict `.d.ts`; verified `nurbsSurface`, `fillSurface`, `sweepFull`, `surfaceData` | **Recommended** |
| **`verb-nurbs` / `verb-nurbs-web`** | No (standalone NURBS JS, no B-Rep/STEP) | Yes (built-in Worker wrapper) | `MIT` | Inactive/legacy (Haxe-compiled JS, sparse/outdated `.d.ts`) | **Reject** |
| **Custom `opencascade.js` fork** | Yes | High friction (49 MB raw / 9.1 MB Brotli, Embind `_1`/`_2` suffixes) | `LGPL-2.1-only` | Slow custom C++ rebuilds; violates ADR 001 footprint | **Reject** (fallback only if `occt-wasm` stalls) |

### 2.2 Double-Curved Mesh Flattening (`Squish`) Algorithm & Solver Stack

| Method / Stack | Angle Fidelity | Length / Area Fidelity | Stretch vs. Compress Control | Implementation & Runtime in Worker (500–8k tris) | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Pure-TS LSCM Seed -> Local-Global ARAP + Asymmetric Elasticity (`Float64Array` Sparse `LDL^T`)** | High (seeded by LSCM) | **Excellent** (explicit singular-value metric minimization) | **Yes** (exact SVD $\sigma_1, \sigma_2$ proximal projection + boundary/interior weights) | ~600 LOC pure TS; pre-factored Laplacian; **5–45 ms**; zero extra WASM | **Recommended (M4.2)** |
| **LSCM Only** | Exact conformal (angle-preserving) | Poor on deep caps (unbounded scale distortion) | No | ~250 LOC pure TS; 3–15 ms | **Seed stage only** |
| **ABF++ (Angle-Based Flattening)** | Optimal angles, guaranteed locally injective | Poor area preservation (still conformal; requires second metric pass) | No | Complex nonlinear Lagrange multipliers + Newton + LSCM reconstruction | **Reject** (inferior to ARAP for physical leather length/area accuracy) |
| **Pure Spring-Mass Dynamic Relaxation (Explicit Verlet)** | Unstable on acute triangles | Slow convergence (500–2,000 iters), step-size sensitive | Yes (asymmetric Hooke springs) | Simple but prone to foldovers & jitter; poor determinism | **Reject** (ARAP gives strictly superior implicit stability) |
| **C++/Rust WASM (`libigl` / `OpenABF` / `faer`)** | High | High | Yes | Extra Emscripten/wasm-pack build pipeline + WASM payload | **Defer** (escalation path only if >25k-vertex meshes bottleneck — `Unverified — needs spike`) |

### 2.3 2D Polygon Offsetting, Booleans, Triangulation & Nesting Stack

| Package | Primary Role | License | TS & Worker Compatibility | Maintenance & Precision | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`clipper2-ts`** (`2.0.x`) / **`clipper2-js`** (`1.2.4`) | 2D Booleans, `InflatePaths` offset, `MinkowskiSum`/`MinkowskiDiff` (NFP/IFP) | `BSL-1.0` (permissive) | **Native TS**, pure JS, zero WASM/DOM deps (`Unverified — needs spike` for exact strict-TS `exactOptionalPropertyTypes` & `MinkowskiDiff` export parity between `clipper2-ts` vs `clipper2-js`) | Active port of Angus Johnson Clipper2; 64-bit integer exact (`scale = 1e4` = `0.1 µm` resolution) | **Recommended** (primary 2D boolean/offset/Minkowski engine) |
| **`clipper2-wasm`** | Same as above via C++ WASM | `BSL-1.0` | Requires extra `.wasm` loader & Emscripten glue | Fast on 100k+ vertex sets, overkill for leather patterns | **Fallback** (only if NFP batch exceeds 500 ms budget) |
| **`earcut`** (`ISC`) / **`cdt2d`** (`MIT`) / **`poly2tri`** | 2D polygon triangulation / CDT for trimmed faces & concave NFP decomposition | `ISC` / `MIT` | `earcut`: native TS, 0 deps, Worker-ready; `cdt2d`: needs `@types/cdt2d` | `earcut` is ultra-fast & rock-solid for polygon rendering/decomposition; custom Ruppert/CDT or OCCT `meshShape` for quality 3D-to-2D flattening | **Recommended (`earcut`)** for 2D triangulation / convex decomposition |
| **`polygon-clipping`** / **`martinez-polygon-clipping`** | 2D boolean ops only | `MIT` | JS + community types | No native offsetting or Minkowski sums; `polygon-clipping` stagnant | **Reject** (incomplete vs Clipper2) |
| **`@flatten-js/core`** | General 2D geometry | `MIT` | Active, ESM | Lacks Clipper2-grade Minkowski/offset robustness | **Reject** |
| **`SVGnest`** / **`Deepnest`** / **`deepnest-next`** | End-to-end nesting | `MIT` (SVGnest) / mixed `MIT + AGPLv3 + BSL-1.0` (`deepnest-next`) | SVGnest is unmaintained vanilla JS (2019); `deepnest-next` carries **AGPLv3** + native desktop deps | Cannot adopt AGPLv3 or Electron modules | **Reject as dependency** (implement clean-room TS NFP + BLF + Simulated Annealing over `clipper2-ts`) |

---

## 3. Exact Kernel & Data Contracts

All contracts below live strictly in `packages/kernel/src/` with zero DOM/Three.js dependencies, adhering to `tsconfig.base.json` (`exactOptionalPropertyTypes: true`, `noUncheckedIndexedAccess: true`, `readonly` everywhere) and canonical `mm` right-handed Z-up coordinates.

### 3.1 Shared Primitives & Precision Profile Anchor

```ts
// packages/kernel/src/port/brep-kernel.ts (extensions)
import type { BoundingBox, ShapeId, TessellatedMesh, TessellationOptions, Vec3 } from './brep-kernel.js';

export type Vec2 = readonly [number, number];

export type PrecisionProfileId = 'horology' | 'machining' | 'leather';

export interface PrecisionProfileConfig {
  readonly id: PrecisionProfileId;
  readonly brepToleranceMm: number;
  readonly solverToleranceMm: number;
  readonly defaultLinearDeflectionMm: number;
  readonly defaultAngularDeflectionRad: number;
  readonly unrollMaxEdgeErrorMm: number;
}

export const PRECISION_PROFILES: Readonly<Record<PrecisionProfileId, PrecisionProfileConfig>> = {
  horology: {
    id: 'horology',
    brepToleranceMm: 1e-4,
    solverToleranceMm: 1e-6,
    defaultLinearDeflectionMm: 0.005,
    defaultAngularDeflectionRad: 0.1,
    unrollMaxEdgeErrorMm: 0.005,
  },
  machining: {
    id: 'machining',
    brepToleranceMm: 1e-3,
    solverToleranceMm: 1e-5,
    defaultLinearDeflectionMm: 0.02,
    defaultAngularDeflectionRad: 0.2,
    unrollMaxEdgeErrorMm: 0.02,
  },
  leather: {
    id: 'leather',
    brepToleranceMm: 5e-2,
    solverToleranceMm: 1e-4,
    defaultLinearDeflectionMm: 0.1,
    defaultAngularDeflectionRad: 0.3,
    unrollMaxEdgeErrorMm: 0.05,
  },
};
```

### 3.2 `BRepKernel` Surfacing & Topology Port Extensions

All `occt-wasm` calls remain strictly inside `packages/kernel/src/adapter/occt-wasm-kernel.ts`. Temporary sub-shape handles created during queries MUST be released internally (using `checkpoint()`/`releaseSince()` or explicit `release()`).

```ts
// packages/kernel/src/port/surfacing-port.ts
import type { ShapeId, TessellatedMesh, TessellationOptions, Vec2, Vec3 } from './brep-kernel.js';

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

export interface NurbsCurveSpec {
  readonly degree: number;
  readonly poles: readonly Vec3[];
  readonly weights?: readonly number[] | undefined; // omitted => non-rational (all 1.0)
  readonly knots: readonly number[];
  readonly multiplicities: readonly number[];
  readonly periodic?: boolean | undefined;
}

export interface NurbsSurfaceSpec {
  readonly degreeU: number;
  readonly degreeV: number;
  /** poles[i][j]: i along U (0..nbU-1), j along V (0..nbV-1). */
  readonly poles: readonly (readonly Vec3[])[];
  readonly weights?: readonly (readonly number[])[] | undefined;
  readonly knotsU: readonly number[];
  readonly knotsV: readonly number[];
  readonly multiplicitiesU: readonly number[];
  readonly multiplicitiesV: readonly number[];
  readonly periodicU?: boolean | undefined;
  readonly periodicV?: boolean | undefined;
}

export interface SurfaceFrame3D {
  readonly location: Vec3;
  readonly axis: Vec3;
  readonly xDirection: Vec3;
  readonly isDirect: boolean;
}

export type ExactSurfaceGeometry =
  | { readonly kind: 'plane'; readonly location: Vec3; readonly normal: Vec3; readonly xDirection: Vec3; readonly isDirect: boolean }
  | { readonly kind: 'cylinder'; readonly radius: number; readonly frame: SurfaceFrame3D }
  | { readonly kind: 'cone'; readonly refRadius: number; readonly semiAngleRad: number; readonly frame: SurfaceFrame3D }
  | { readonly kind: 'sphere'; readonly radius: number; readonly frame: SurfaceFrame3D }
  | { readonly kind: 'torus'; readonly majorRadius: number; readonly minorRadius: number; readonly frame: SurfaceFrame3D }
  | { readonly kind: 'bspline'; readonly nurbs: NurbsSurfaceSpec }
  | { readonly kind: 'other'; readonly rawKind: SurfaceKind; readonly nurbs?: NurbsSurfaceSpec | undefined };

export interface SurfaceUVBounds {
  readonly uMin: number;
  readonly uMax: number;
  readonly vMin: number;
  readonly vMax: number;
}

export interface SurfaceCurvatureSample {
  readonly minCurvature: number;
  readonly maxCurvature: number;
  readonly gaussianCurvature: number;
  readonly meanCurvature: number;
}

export interface FaceReference {
  readonly featureId: string;
  /** 0-based TopExp::MapShapes face index (deterministic across rebuilds of identical topology). */
  readonly faceIndex: number;
  /** Optional geometric centroid fingerprint for robust re-binding after upstream edits. */
  readonly centroidHint?: Vec3 | undefined;
}

export interface EdgeReference {
  readonly featureId: string;
  readonly edgeIndex: number;
  readonly midpointHint?: Vec3 | undefined;
}

export interface FaceTessellationWithTopology {
  readonly mesh: TessellatedMesh;
  /** Per-face [triStart, triCount, faceIndex] triples. */
  readonly faceGroups: Int32Array;
  /** Optional reconstructed per-vertex UV coordinates [u0, v0, u1, v1, ...]. */
  readonly uvs?: Float32Array | undefined;
}

export interface LoftSurfaceParams {
  readonly sectionWires: readonly ShapeId[];
  readonly isSolid: boolean;
  readonly ruled: boolean;
  readonly startVertex?: Vec3 | undefined;
  readonly endVertex?: Vec3 | undefined;
}

export type SweepOrientationMode = 'fixed' | 'frenet' | 'fixed-up' | 'auxiliary-rail' | 'parallel';
export type SweepGuideContactMode = 'none' | 'contact' | 'contact-on-border';
export type SweepScaleLawKind = 'none' | 'linear' | 's-curve';

export interface SweepSurfaceParams {
  readonly profileWire: ShapeId;
  readonly spineWire: ShapeId;
  readonly mode: SweepOrientationMode;
  readonly upDirection?: Vec3 | undefined;
  readonly auxiliaryRailWire?: ShapeId | undefined;
  readonly guideContact?: SweepGuideContactMode | undefined;
  readonly curvilinearEquivalence?: boolean | undefined;
  readonly withContact?: boolean | undefined;
  readonly withCorrection?: boolean | undefined;
  readonly supportFace?: ShapeId | undefined;
  readonly scaleLaw?: SweepScaleLawKind | undefined;
  readonly scaleEndFactor?: number | undefined;
  readonly tolerance3dMm?: number | undefined;
}

export interface FillBoundaryConstraint {
  readonly edgeShapeId: ShapeId;
  readonly supportFaceShapeId?: ShapeId | undefined;
  readonly continuity?: 'G0' | 'G1' | 'G2' | undefined;
}

export interface FillSurfaceParams {
  readonly boundaries: readonly FillBoundaryConstraint[];
  readonly interiorPoints?: readonly Vec3[] | undefined;
  readonly guideEdges?: readonly ShapeId[] | undefined;
  readonly initFace?: ShapeId | undefined;
  readonly degree?: number | undefined;
  readonly tolerance3dMm?: number | undefined;
}

/** Surfacing & evaluation methods extending BRepKernel (implemented inside OcctWasmBRepKernel). */
export interface BRepSurfacingExtensions {
  createBSplineEdge(spec: NurbsCurveSpec): ShapeId;
  createInterpolatedEdge(points: readonly Vec3[], periodic?: boolean): ShapeId;
  createInterpolatedEdgeWithTangents(points: readonly Vec3[], startTangent: Vec3, endTangent: Vec3): ShapeId;
  createBezierEdge(controlPoints: readonly Vec3[]): ShapeId;
  createWireFromEdges(edgeIds: readonly ShapeId[]): ShapeId;
  createNurbsSurface(spec: NurbsSurfaceSpec): ShapeId;
  createLoftSurface(params: LoftSurfaceParams): ShapeId;
  createSweepSurface(params: SweepSurfaceParams): ShapeId;
  createFillSurface(params: FillSurfaceParams): ShapeId;
  createTrimmedFaceOnSurface(baseFaceId: ShapeId, trimWireId: ShapeId, holeWireIds?: readonly ShapeId[]): ShapeId;
  splitShape(targetId: ShapeId, toolIds: readonly ShapeId[]): ShapeId;
  sewFaces(faceIds: readonly ShapeId[], toleranceMm: number): ShapeId;
  offsetSurface(faceOrShellId: ShapeId, distanceMm: number, toleranceMm: number): ShapeId;
  thickenSurface(faceOrShellId: ShapeId, thicknessMm: number, toleranceMm: number): ShapeId;
  sectionWithPlane(shapeId: ShapeId, origin: Vec3, normal: Vec3): ShapeId;

  // Topology & analytic evaluation
  getFaceCount(shapeId: ShapeId): number;
  extractFace(shapeId: ShapeId, faceIndex: number): ShapeId;
  getSurfaceGeometry(faceId: ShapeId): ExactSurfaceGeometry;
  getSurfaceUVBounds(faceId: ShapeId): SurfaceUVBounds;
  evaluateSurfacePoint(faceId: ShapeId, u: number, v: number): Vec3;
  evaluateSurfaceNormal(faceId: ShapeId, u: number, v: number): Vec3;
  evaluateSurfaceCurvature(faceId: ShapeId, u: number, v: number): SurfaceCurvatureSample;
  projectPointToSurfaceUV(faceId: ShapeId, point: Vec3): Vec2;
  classifyUVOnFace(faceId: ShapeId, u: number, v: number): 'in' | 'on' | 'out';
  getFaceArea(faceId: ShapeId): number;
  sampleFaceBoundaryLoops3D(faceId: ShapeId, chordDeflectionMm: number): readonly (readonly Vec3[])[];
  tessellateWithFaceGroups(shapeId: ShapeId, options?: TessellationOptions): FaceTessellationWithTopology;
}
```

### 3.3 Unrolling, Flattening & Strain Telemetry Contracts

```ts
// packages/kernel/src/surfacing/unroll-schema.ts
import type { Vec2, Vec3 } from '../port/brep-kernel.js';
import type { EdgeReference, FaceReference } from '../port/surfacing-port.js';

export type DevelopabilityClass = 'exact-analytic' | 'developable-ruled' | 'doubly-curved';

export type FlattenAlgorithmMode =
  | 'auto'
  | 'unroll-exact'
  | 'squish-lscm-arap';

export type SquishElasticityPreset =
  | 'rigid'
  | 'leather-vegtan'
  | 'leather-chrome'
  | 'stretch-only'
  | 'compress-only'
  | 'custom';

export interface SquishElasticityWeights {
  readonly interiorStretchWeight: number;   // default vegtan: 4.0
  readonly interiorCompressWeight: number;  // default vegtan: 1.0
  readonly boundaryStretchWeight: number;   // default vegtan: 6.0
  readonly boundaryCompressWeight: number;  // default vegtan: 2.0
  readonly maxIterations: number;           // default: 25
  readonly convergenceDeltaMm: number;      // default: 1e-4
}

export interface UnrollFeatureParams {
  readonly targetFaces: readonly FaceReference[];
  readonly mode: FlattenAlgorithmMode;
  /** Optional explicit cut-seam edges (for closed sleeves or relieving double curvature). */
  readonly seamEdges?: readonly EdgeReference[] | undefined;
  /** Optional auto-dart generation when areal strain exceeds maxAcceptableStrainPct. */
  readonly autoCutSeams?: boolean | undefined;
  readonly maxAcceptableStrainPct?: number | undefined; // e.g. 2.5 (%)
  readonly elasticityPreset: SquishElasticityPreset;
  readonly customWeights?: SquishElasticityWeights | undefined;
  /** Override developable mesh chord tolerance; defaults to profile.unrollMaxEdgeErrorMm / 10. */
  readonly chordDeflectionMm?: number | undefined;
  /** Grain axis projected from 3D reference vector onto the 2D flat pattern. */
  readonly grainDirection3D?: Vec3 | undefined;
}

export interface UnrolledBoundaryEdge2D {
  readonly edgeId: string;
  readonly sourceEdgeRef?: EdgeReference | undefined;
  /** Closed or open 2D polyline in canonical mm on the XY pattern plane (Z = 0). */
  readonly points: readonly Vec2[];
  readonly length3DMm: number;
  readonly length2DMm: number;
  readonly lengthErrorMm: number;
  readonly lengthErrorPct: number;
  /** True when this edge was created by slicing a cut seam (paired with twinEdgeId). */
  readonly isSeamCut: boolean;
  readonly twinEdgeId?: string | undefined;
}

export interface UnrollStrainMetrics {
  readonly developabilityClass: DevelopabilityClass;
  readonly algorithmUsed: 'analytic-plane' | 'analytic-cylinder' | 'analytic-cone' | 'ruling-hinge' | 'lscm-arap';
  readonly maxGaussianCurvatureDimensionless: number;
  readonly area3DMm2: number;
  readonly area2DMm2: number;
  readonly areaDeltaPct: number;
  readonly maxBoundaryEdgeErrorMm: number;
  readonly maxBoundaryEdgeErrorPct: number;
  readonly rmsEdgeErrorMm: number;
  /** Per-triangle principal stretch strains (length = triangleCount): sigma1 - 1 (>= 0 stretch). */
  readonly perTriangleMaxStretch: Float32Array;
  /** Per-triangle principal min stretch / compression (length = triangleCount): sigma2 - 1 (<= 0 compress). */
  readonly perTriangleMinStretch: Float32Array;
  /** Per-triangle areal strain (length = triangleCount): sigma1 * sigma2 - 1. */
  readonly perTriangleArealStrain: Float32Array;
  readonly maxLinearStretchPct: number;
  readonly maxLinearCompressionPct: number;
  readonly maxArealStrainPct: number;
  readonly invertedTriangleCount: number; // MUST be 0 for valid cuttable pattern
}

/** Barycentric correspondence table enabling 2D -> 3D SquishBack and 3D -> 2D projection. */
export interface SurfaceCorrespondenceMap {
  readonly vertices3D: Float64Array; // length = V * 3
  readonly vertices2D: Float64Array; // length = V * 2
  readonly triangles: Uint32Array;   // length = T * 3
  readonly seamVertexPairs: readonly (readonly [number, number])[];
}

export interface UnrollResult {
  readonly patternId: string;
  readonly outerBoundary: readonly UnrolledBoundaryEdge2D[];
  readonly innerHoles: readonly (readonly UnrolledBoundaryEdge2D[])[];
  readonly grainAngle2DRad: number;
  readonly boundingBox2D: { readonly min: Vec2; readonly max: Vec2 };
  readonly strain: UnrollStrainMetrics;
  readonly correspondence: SurfaceCorrespondenceMap;
  readonly warnings: readonly string[];
}
```

### 3.4 Parametric Leathercraft & 2D Pattern Nesting Contracts

```ts
// packages/kernel/src/leather/leather-schema.ts
import type { Vec2 } from '../port/brep-kernel.js';

export type PrickingIronPitchMm = 2.7 | 3.0 | 3.38 | 3.85 | 4.0 | 5.0 | number;

export type StitchHoleStyle = 'french-slit' | 'diamond' | 'round';

export type StitchCornerMode =
  | 'redistribute-per-span'  // exact corner landing, uniform adjusted pitch per span
  | 'center-out-symmetric'   // symmetric from span midpoint (gussets, straps, cardholders)
  | 'fixed-pitch-from-start';

export interface StitchLineSpec {
  readonly id: string;
  readonly name: string;
  /** Target edge IDs from the parent LeatherPattern2D (in traversal order). */
  readonly edgeIds: readonly string[];
  readonly edgeMarginMm: number;            // typically 2.5 - 4.5 mm
  readonly pitchMm: PrickingIronPitchMm;    // 2.7, 3.0, 3.38, 3.85, 4.0, 5.0 mm
  readonly holeStyle: StitchHoleStyle;
  /** Slant angle relative to stitch tangent in degrees (default 42 deg for French, 45 deg for diamond). */
  readonly slantAngleDeg: number;
  /** Slit length (French/diamond) or hole diameter (round) in mm. */
  readonly holeSizeMm: number;
  /** Minor width for diamond holes in mm (default 0.45 * holeSizeMm). */
  readonly diamondWidthMm?: number | undefined;
  readonly cornerMode: StitchCornerMode;
  /** Turning angle threshold (deg) above which a vertex is treated as a corner anchor (default 25 deg). */
  readonly cornerAngleThresholdDeg?: number | undefined;
  /** Maximum allowed fractional pitch deviation before emitting a warning (default 0.08 = +/-8%). */
  readonly maxPitchDeviationRatio?: number | undefined;
  /** Optional explicit arc-length anchor positions (e.g., gusset alignment ticks). */
  readonly explicitAnchorPoints?: readonly Vec2[] | undefined;
}

export interface EvaluatedStitchHole {
  readonly index: number;
  readonly spanIndex: number;
  readonly position: Vec2;
  readonly tangent: Vec2;
  readonly style: StitchHoleStyle;
  readonly slantAngleRad: number;
  readonly holeSizeMm: number;
  readonly diamondWidthMm?: number | undefined;
  /** Exact 2D cut/punch contour (2-pt segment for slit, 4-pt polygon for diamond, center+r for round). */
  readonly contour2D: readonly Vec2[];
  readonly isCornerAnchor: boolean;
}

export interface EvaluatedStitchLine {
  readonly specId: string;
  readonly centerlinePath: readonly Vec2[];
  readonly holes: readonly EvaluatedStitchHole[];
  readonly totalLengthMm: number;
  readonly spanEffectivePitchesMm: readonly number[];
  readonly maxPitchDeviationPct: number;
  readonly warnings: readonly string[];
}

export type SeamCornerJoin = 'miter' | 'bevel' | 'round' | 'notched-v';

export interface EdgeSeamAllowance {
  readonly edgeId: string;
  readonly allowanceMm: number; // >= 0 (0 = flush/raw burnished edge)
}

export interface SeamAllowanceSpec {
  readonly defaultAllowanceMm: number;
  readonly perEdgeOverrides: readonly EdgeSeamAllowance[];
  readonly cornerJoin: SeamCornerJoin;
  readonly miterLimit?: number | undefined; // default 2.5
  readonly notchAngleDeg?: number | undefined; // for 'notched-v' turned corners
}

export type SkivingProfileKind = 'feathered-zero' | 'linear-bevel' | 'step-lap' | 'folded-edge';

export interface SkivingZone {
  readonly id: string;
  readonly edgeIds: readonly string[];
  readonly widthMm: number;
  readonly nominalThicknessMm: number;
  readonly targetEdgeThicknessMm: number;
  readonly profile: SkivingProfileKind;
  readonly side: 'flesh' | 'grain';
}

export type HardwarePresetKind =
  | 'rivet-double-cap'
  | 'rivet-copper'
  | 'chicago-screw'
  | 'snap-line-20'
  | 'snap-line-24'
  | 'snap-magnetic'
  | 'buckle-prong-slot'
  | 'sam-browne-stud'
  | 'grommet-eyelet'
  | 'custom-round'
  | 'custom-oblong';

export interface HardwareMarker {
  readonly id: string;
  readonly label: string;
  readonly preset: HardwarePresetKind;
  readonly position: Vec2;
  readonly rotationDeg: number;
  readonly primaryDiameterMm: number;
  readonly slotLengthMm?: number | undefined;      // oblong slots / buckle tongues
  readonly prongSpacingMm?: number | undefined;    // magnetic snap twin slots
  readonly prongSlotWidthMm?: number | undefined;
  readonly capOuterDiameterMm?: number | undefined; // clearance visualization ring (pen/construction layer)
}

export type GussetConstructionKind = 'exterior-flush' | 'turned-interior' | 'accordion';

export interface GussetFeatureParams {
  readonly parentPatternFeatureId: string;
  /** Ordered edge IDs on the parent pattern that the gusset wraps around. */
  readonly parentEdgeIds: readonly string[];
  readonly constructionKind: GussetConstructionKind;
  /** Target finished 3D interior width/depth of the gusset in mm. */
  readonly depthMm: number;
  readonly leatherThicknessMm: number;
  /** Neutral-axis bend factor k in [0.35, 0.55] (default 0.50 for veg-tan). */
  readonly neutralAxisFactor: number;
  readonly seamAllowanceMm: number;
  /** Optional stitch line synchronized 1-to-1 with parent panel edge stitch pitch. */
  readonly syncStitchSpec?: Omit<StitchLineSpec, 'id' | 'name' | 'edgeIds'> | undefined;
  /** Add center registration V-notch and corner alignment ticks. */
  readonly includeAlignmentNotches: boolean;
}

/** Unified 2D production pattern emitted by Unroll, Gusset, or 2D Pattern feature nodes. */
export interface LeatherPattern2D {
  readonly id: string;
  readonly name: string;
  readonly leatherThicknessMm: number;
  /** Net (finished seam-line) contour in mm (CCW). */
  readonly netContour: readonly Vec2[];
  /** Cut contour after seam allowance expansion (CCW). */
  readonly cutContour: readonly Vec2[];
  /** Interior cut-out holes (CW). */
  readonly cutHoles: readonly (readonly Vec2[])[];
  readonly grainDirectionRad: number;
  readonly stitchLines: readonly EvaluatedStitchLine[];
  readonly skivingZones: readonly SkivingZone[];
  readonly hardwareMarkers: readonly HardwareMarker[];
  readonly alignmentNotches: readonly { readonly position: Vec2; readonly normal: Vec2; readonly depthMm: number }[];
  /** Operation-layer routing tags compatible with R4 SVG/DXF exporters. */
  readonly layerMapping: {
    readonly cut: 'cut';
    readonly stitch: 'stitch';
    readonly skive: 'score' | 'pen';
    readonly hardwareCut: 'cut';
    readonly hardwareClearance: 'construction';
    readonly foldCrease: 'crease';
  };
}

// --- 2D Hide / Sheet Pattern Nesting ---

export type GrainLockMode = 'locked-0' | 'bidirectional-0-180' | 'orthogonal-90' | 'free-step';

export interface NestablePartInput {
  readonly patternId: string;
  readonly quantity: number;
  readonly grainLock: GrainLockMode;
  readonly angleStepDeg?: number | undefined; // used when grainLock === 'free-step' (e.g. 15 deg)
  readonly allowMirror?: boolean | undefined; // false for asymmetrical grain-side leather parts
}

export interface HideDefectZone {
  readonly id: string;
  readonly label: string;
  /** Closed polygon (CW/CCW normalized internally) representing scars, brands, or thin belly zones. */
  readonly polygon: readonly Vec2[];
}

export interface NestingSheetSpec {
  readonly id: string;
  readonly name: string;
  readonly kind: 'rectangle' | 'irregular-hide';
  /** For 'rectangle': [0,0]..[width,height]; for 'irregular-hide': traced closed hide perimeter in mm. */
  readonly boundaryPolygon: readonly Vec2[];
  readonly defectZones: readonly HideDefectZone[];
  readonly borderMarginMm: number;
  readonly partSpacingMm: number;
  readonly laserKerfMm: number;
  /** Backbone/grain reference direction of the hide in radians (default 0 = +X). */
  readonly hideGrainAngleRad: number;
  /** Deterministic PRNG seed for reproducible SA/GA layouts and golden tests. */
  readonly randomSeed: number;
  readonly maxIterations: number;
  readonly timeBudgetMs: number;
}

export interface NestedPartPlacement {
  readonly patternId: string;
  readonly instanceIndex: number;
  readonly sheetIndex: number;
  readonly translation: Vec2;
  readonly rotationRad: number;
  readonly mirrored: boolean;
  readonly placedCutContour: readonly Vec2[];
}

export interface NestingResult {
  readonly placements: readonly NestedPartPlacement[];
  readonly unplacedPatternIds: readonly string[];
  readonly sheetsUsed: number;
  /** Fraction of usable hide/sheet area (excluding defects) covered by placed parts [0, 1]. */
  readonly materialUtilization: number;
  readonly boundingBoxUtilization: number;
  /** Verification invariant fields (both MUST be true). */
  readonly verifiedNonOverlapping: boolean;
  readonly verifiedWithinUsableBounds: boolean;
  readonly elapsedMs: number;
}
```

### 3.5 `FeatureNode` & `DocumentCommand` Integration

Extending `packages/kernel/src/document/feature-schema.ts`:
- Add `precisionProfile: PrecisionProfileId` to `DocumentState`.
- Extend `FeatureNode` discriminated union with:
  - `'nurbs_curve'` (`NurbsCurveFeatureParams`)
  - `'surface_loft'` (`LoftSurfaceFeatureParams`)
  - `'surface_sweep'` (`SweepSurfaceFeatureParams`)
  - `'surface_fill'` (`FillSurfaceFeatureParams`)
  - `'surface_network'` (`GordonNetworkSurfaceParams`)
  - `'surface_offset'` (`SurfaceOffsetParams`)
  - `'surface_trim'` (`SurfaceTrimParams`)
  - `'unroll_surface'` (`UnrollFeatureParams`)
  - `'leather_pattern'` (attaches `SeamAllowanceSpec`, `StitchLineSpec[]`, `SkivingZone[]`, `HardwareMarker[]` to an `unroll_surface` or 2D sketch profile)
  - `'leather_gusset'` (`GussetFeatureParams`)
  - `'leather_nest'` (`{ sheet: NestingSheetSpec; parts: readonly NestablePartInput[] }`)
- All mutations continue to flow through the existing serializable `DocumentCommand` union (`ADD_FEATURE`, `UPDATE_FEATURE`, `DELETE_FEATURE`, `TOGGLE_FEATURE_VISIBILITY`) plus `SET_PRECISION_PROFILE`, preserving deterministic multi-step `undo()`/`redo()` and parameter-signature handle caching.

---

## 4. Standards, Algorithms & Machine Specs

### 4.1 Verified `occt-wasm` (`^5.17.2`, installed `5.18.1`) Surfacing Capability Audit

Directly verified against `node_modules/occt-wasm/dist/index.d.ts`, `types.d.ts`, and `raw-types.d.ts`:

| Capability | Verified `occt-wasm@5.18.1` API | Gap / Mitigation Strategy |
| :--- | :--- | :--- |
| **NURBS / Bezier Curves** | `makeBSplineEdge`, `makeBezierEdge`, `interpolatePoints`, `interpolatePointsWithTangents`, `approximatePoints`, `curveDegreeElevate`, `curveKnotInsert`, `curveKnotRemove`, `curveSplit`, `edgeOnSurface`, `getNurbsCurveData`, `curveData` | Complete natively. |
| **Ruled & Smooth Loft** | `loft(wires, isSolid: false, ruled: true \| false)`, `loftWithVertices`, `loftWithHistory` | Complete natively. |
| **1-Rail & 2-Rail Sweep** | `sweepFull(profile, spine, { mode: SweepMode.Auxiliary, auxSpine, guideContact: SweepContact.ContactOnBorder, law: SweepLaw.Linear \| SCurve, support, tol3d })` | Complete natively (covers Rhino `Sweep1` & `Sweep2`). |
| **N-Sided Patch Fill** | `fillSurface(boundary: FillSurfaceBoundary[], options?: FillSurfaceOptions)` with G0/G1/G2 `support` faces, `points`, `guides`, `initSurface` | Complete natively (covers Rhino `Patch` / `EdgeSrf`). |
| **Exact NURBS Surface** | `nurbsSurface(data: NurbsSurfaceInput)`, `bsplineSurface(pts, rows, cols)`, `surfaceData(face)` | Complete natively; exact round-trip of poles/weights/knots. |
| **NetworkSrf (Gordon)** | *Missing natively* | Pure-TS Gordon tensor-product synthesis ($S = S_U + S_V - S_{UV}$) emitted as exact `NurbsSurfaceInput` -> `occt.nurbsSurface()`. |
| **Surface Offset** | `thicken(shape, thickness, tol)`, `thickenWithHistory`, `offset(solid, distance, tol, joinType)` | `Unverified — needs spike` whether `offset()` accepts open face handles. Verified fallback: `thickenWithHistory()` -> extract opposite face, or normal-offset NURBS refit. |
| **Trimming / Splitting** | `makeFaceOnSurface(face, wire)`, `addHolesInFace`, `removeHolesFromFace`, `split(shape, tools)`, `section`, `sectionPlane`, `fixWireOnFace` | Complete natively for 3D trimming tools; UV-space 2D trim curves lifted via `edgeOnSurface`. |
| **Curvature & Evaluation** | `surfaceCurvature(face, u, v)` (`min`, `max`, `gaussian`, `mean`), `surfaceNormal`, `pointOnSurface`, `uvBounds`, `uvFromPoint`, `projectPointOnFace`, `classifyPointOnFace` | Missing `D1`/`D2` vectors & principal/ruling directions -> computed analytically in pure TS from `surfaceData(face)`. |
| **Tessellation + UVs** | `meshShape(shape, opts)` returns `positions`, `normals`, `indices`, `faceGroups` | **No `uvs` array in `RawMeshData`.** Reconstructed via analytical inverse (elementary surfaces) or TS Newton projection on `NurbsSurfaceData`. |
| **UnrollSrf / Squish** | *Missing natively* (not in OCCT core) | Implemented natively in headless TS (`packages/kernel/src/surfacing/unroll/`). |

### 4.2 Gaussian Curvature & Developability Classification

For a surface $\mathbf{S}(u,v)$ evaluated in canonical `mm` (via exact analytic formula or TS Cox-de Boor NURBS derivatives $\mathbf{S}_u, \mathbf{S}_v, \mathbf{S}_{uu}, \mathbf{S}_{uv}, \mathbf{S}_{vv}$):

1. **First & Second Fundamental Forms:**
   $$E = \mathbf{S}_u \cdot \mathbf{S}_u,\quad F = \mathbf{S}_u \cdot \mathbf{S}_v,\quad G = \mathbf{S}_v \cdot \mathbf{S}_v,\quad \mathbf{n} = \frac{\mathbf{S}_u \times \mathbf{S}_v}{\|\mathbf{S}_u \times \mathbf{S}_v\|}$$
   $$L = \mathbf{S}_{uu} \cdot \mathbf{n},\quad M = \mathbf{S}_{uv} \cdot \mathbf{n},\quad N = \mathbf{S}_{vv} \cdot \mathbf{n}$$
2. **Gaussian & Mean Curvature:**
   $$K = \frac{LN - M^2}{EG - F^2} = \kappa_1 \kappa_2, \qquad H = \frac{EN - 2FM + GL}{2(EG - F^2)} = \frac{\kappa_1 + \kappa_2}{2}$$
   $$\kappa_{1,2} = H \pm \sqrt{\max(0, H^2 - K)}$$
3. **Dimensionless Scale-Invariant Developability Criterion:**
   Sample a $17 \times 17$ grid over $[u_{\min}, u_{\max}] \times [v_{\min}, v_{\max}]$, retaining points where `classifyUVOnFace(face, u, v) === 'in'`, plus boundary samples. Compute characteristic area $A = \text{getFaceArea}(\text{face})$ and dimensionless integrated curvature proxy:
   $$\tilde{K}_{\max} = \max_{(u,v) \in \Omega} |K(u,v)| \cdot A$$
   - If `surfaceData.kind` $\in \{\text{plane}, \text{cylinder}, \text{cone}\}$ $\implies$ **`exact-analytic`** ($K \equiv 0$).
   - Else if $\tilde{K}_{\max} < 10^{-3}$ (corresponding to isometric linear distortion $\approx \frac{1}{6}|K|R^2 < 5 \times 10^{-5}$, well under `0.05 mm` across a `1000 mm` panel) $\implies$ **`developable-ruled`**.
   - Else $\implies$ **`doubly-curved`** (route to `Squish` LSCM+ARAP).

### 4.3 Exact Developable Unrolling (`UnrollSrf`, `<= 0.05 mm` Edge Error)

1. **Analytic Closed-Form Maps (Zero Approximation Error):**
   - **Plane** $(\mathbf{p}_0, \mathbf{e}_x, \mathbf{e}_y)$: $\Phi(\mathbf{p}) = ((\mathbf{p}-\mathbf{p}_0)\cdot \mathbf{e}_x,\; (\mathbf{p}-\mathbf{p}_0)\cdot \mathbf{e}_y)$.
   - **Cylinder** (radius $R$, frame $\mathbf{p}_0, \mathbf{e}_x, \mathbf{e}_y, \mathbf{e}_z$): $\Phi(u, v) = (R(u - u_{\min}),\; v - v_{\min})$, preserving exact arc length $R\Delta u$.
   - **Cone** (reference radius $R_0$ at $v=0$, semi-angle $\alpha \in (0, \pi/2)$):
     - Slant generator distance from apex: $\rho(v) = \frac{R_0}{\sin\alpha} + v$ (sign matches OCCT `gp_Cone` convention verified in golden test).
     - Unrolled polar angle: $\theta(u) = (u - u_{\min}) \sin\alpha$.
     - Map: $\Phi(u, v) = (\rho(v)\cos\theta(u),\; \rho(v)\sin\theta(u))$.
     - Boundary curves and interior holes are mapped pointwise in exact `Float64` through $\Phi(u, v)$, guaranteeing `0.0000 mm` edge-length error (limited only by polyline chord discretization if curves are exported as polylines; exact arcs/splines retain analytical fidelity).
2. **General Developable / Ruled NURBS Unrolling (Ruling-Aligned Hinge Unfolding):**
   - **Ruling Extraction:**
     - If `degreeV === 1` (e.g. OCCT `loft(..., ruled: true)`), $v$-isolines are exact straight rulings.
     - Otherwise, at each station $u_i$ find the zero-normal-curvature asymptotic direction $\mathbf{r} = \alpha \mathbf{S}_u + \beta \mathbf{S}_v$ solving $L \alpha^2 + 2M \alpha\beta + N \beta^2 = 0$ (the eigenvector of the shape operator with $|\kappa_{\min}| \approx 0$).
   - **Adaptive Strip Discretization:** Subdivide cross-ruling parameter $u$ until chord sagitta satisfies:
     $$\delta_{\text{chord}} \approx \frac{|\kappa_{\max}| (\Delta s)^2}{8} \le \delta_{\text{target}} = \min\left(0.005\text{ mm},\; \frac{\epsilon_{\text{unroll}}}{10}\right)$$
     For a `50 mm` radius bend, $\Delta s \le \sqrt{8 \cdot 50 \cdot 0.005} \approx 1.41\text{ mm}$, giving edge-length error $\approx \frac{(\Delta s)^3}{24 R^2} \approx 4.7 \times 10^{-5}\text{ mm} \ll 0.05\text{ mm}$.
   - **Rigid Triangle-Strip Hinge Propagation:**
     - Split each ruling quad $(A_i, B_i, B_{i+1}, A_{i+1})$ along its shorter diagonal to form a manifold triangle strip with a spanning dual tree (cut at seam if periodic).
     - Anchor triangle $T_0 = (v_0, v_1, v_2)$ at $\mathbf{x}_0 = (0,0)$, $\mathbf{x}_1 = (\ell_{01}, 0)$, $\mathbf{x}_2 = (x_2, y_2)$ with $x_2 = \frac{\ell_{01}^2 + \ell_{02}^2 - \ell_{12}^2}{2\ell_{01}}$, $y_2 = +\sqrt{\max(0, \ell_{02}^2 - x_2^2)}$.
     - Across every shared directed hinge edge $(\mathbf{x}_a, \mathbf{x}_b)$ with 3D edge lengths $\ell_{ab}, \ell_{ac}, \ell_{bc}$, place opposite vertex $\mathbf{x}_c$ strictly on the opposite side of $(\mathbf{x}_a, \mathbf{x}_b)$ from the already-placed vertex of the parent triangle:
       $$\mathbf{e}_1 = \frac{\mathbf{x}_b - \mathbf{x}_a}{\ell_{ab}}, \quad \mathbf{e}_2 = (-e_{1y}, e_{1x}) \cdot s_{\text{side}}, \quad \mathbf{x}_c = \mathbf{x}_a + \frac{\ell_{ab}^2 + \ell_{ac}^2 - \ell_{bc}^2}{2\ell_{ab}}\mathbf{e}_1 + \sqrt{\max\left(0,\; \ell_{ac}^2 - \left(\frac{\ell_{ab}^2 + \ell_{ac}^2 - \ell_{bc}^2}{2\ell_{ab}}\right)^2\right)}\mathbf{e}_2$$
     - Every ruling edge and diagonal length is preserved to IEEE-754 machine precision (`~1e-12 mm`). Trimmed boundaries & interior hole vertices are mapped via barycentric coordinates within their enclosing strip triangle.

### 4.4 Doubly-Curved Surface Flattening (`Squish`: LSCM + Asymmetric ARAP)

1. **Disk-Topology Conditioning:**
   - Verify Euler characteristic $\chi = V - E + F = 1$ (for a single-boundary disk; or $1 - h$ with $h$ interior holes).
   - If the patch is closed ($\chi = 2$) or has excessive curvature, slice along user-specified `seamEdges` (or Dijkstra shortest paths connecting high-$|K|$ interior peaks to the nearest boundary for auto-darts), duplicating vertices along the cut and recording `seamVertexPairs`.
2. **Stage 1 — LSCM Conformal Initializer (Levy et al. 2002):**
   - For each triangle $t = (i, j, k)$ in its local orthonormal 2D tangent frame $(\tilde{\mathbf{p}}_i, \tilde{\mathbf{p}}_j, \tilde{\mathbf{p}}_k)$ with area $A_t$, minimize discrete conformal Dirichlet minus signed area energy:
     $$E_{\text{LSCM}}(\mathbf{u}) = \sum_{t} \frac{1}{2} \|\nabla u_t - \nabla v_t^\perp\|^2 A_t = \frac{1}{2} \mathbf{u}^T L_{\text{LSCM}} \mathbf{u}$$
   - Pin two maximally distant boundary vertices $(p_0, p_1)$ at $(0,0)$ and $(\|\mathbf{P}_{p_1} - \mathbf{P}_{p_0}\|_3, 0)$ to eliminate rigid/scale nullspace.
   - Solve the resulting SPD sparse linear system via pure-TS **RCM-reordered Sparse $LDL^T$ Cholesky** in `Float64Array` CSC format.
   - Normalize global scale by $\sqrt{\sum A_{3D} / \sum A_{2D}}$ to warm-start ARAP near unit stretch.
3. **Stage 2 — Local-Global ARAP with Rhino-`Squish` Asymmetric Elasticity:**
   - **Local Step (per triangle $t$):**
     - Compute 2×2 Jacobian $J_t = [\mathbf{x}_j - \mathbf{x}_i,\; \mathbf{x}_k - \mathbf{x}_i] [\tilde{\mathbf{p}}_j - \tilde{\mathbf{p}}_i,\; \tilde{\mathbf{p}}_k - \tilde{\mathbf{p}}_i]^{-1}$.
     - Analytic 2×2 SVD: $J_t = U_t \operatorname{diag}(\sigma_{1,t}, \sigma_{2,t}) V_t^T$ with orientation-preserving sign ($\det(U_t) = \det(V_t) = +1$, allowing $\sigma_{2,t} < 0$ to detect inverted triangles).
     - **Target Linear Map $L_t$:**
       - Pure ARAP: $L_t = U_t V_t^T$ (rigid rotation, target $\hat{\sigma}_1 = \hat{\sigma}_2 = 1$).
       - Asymmetric `Squish` elasticity with directional stiffnesses $(w_s, w_c)$: compute weighted target singular values $\hat{\sigma}_m$:
         - If `compress-only`: $\hat{\sigma}_m = \min(\sigma_m, 1.0)$ (clamps stretch to 0%, permits compression).
         - If `stretch-only`: $\hat{\sigma}_m = \max(\sigma_m, 1.0)$ (clamps compression to 0%, permits stretch).
         - If asymmetric leather (`w_s > w_c`, e.g. veg-tan $w_s = 4, w_c = 1$):
           $$\hat{\sigma}_m = \begin{cases} 1 + \frac{w_c}{w_s + w_c}(\sigma_m - 1) & \text{if } \sigma_m > 1 \text{ (penalize stretch heavily)} \\ 1 + \frac{w_s}{w_s + w_c}(\sigma_m - 1) & \text{if } \sigma_m < 1 \text{ (allow mild compression)} \end{cases}$$
         - Clamp $\hat{\sigma}_m \ge \sigma_{\text{floor}} = 0.25$ to prevent element collapse/inversion, then $L_t = U_t \operatorname{diag}(\hat{\sigma}_1, \hat{\sigma}_2) V_t^T$.
   - **Global Step:**
     - Minimize $\sum_t \sum_{(i,j)\in t} \frac{w_{ij}}{2} \|(\mathbf{x}_i - \mathbf{x}_j) - L_t (\tilde{\mathbf{p}}_i - \tilde{\mathbf{p}}_j)\|^2$ with cotangent weights $w_{ij} = \cot\alpha_{ij}$ (clamped $\ge 10^{-4}$ for obtuse-triangle SPD stability, scaled by boundary multiplier on boundary edges).
     - Normal equations: $L_{\text{cot}} \mathbf{x} = \mathbf{b}(L)$ with one vertex pinned at $(0,0)$.
     - Because $L_{\text{cot}}$ is **invariant across iterations**, factor $L_{\text{cot}} = P^T L D L^T P$ **once** before iteration 1; each iteration executes only forward/back substitution in $O(\text{nnz}(L))$.
   - **Termination:** Stop when $\max_i \|\mathbf{x}_i^{(k+1)} - \mathbf{x}_i^{(k)}\|_2 < 10^{-4}\text{ mm}$ or `maxIterations` reached; verify `invertedTriangleCount === 0` ($\det(J_t) > 0\;\forall t$).

### 4.5 Leathercraft Standards & Parametric Math

1. **Pricking-Iron Pitch & Slit Geometry Standards:**

   | Pitch (`mm`) | Traditional Paris Index (SPI approx.) | Typical Leather Weight | Recommended Thread | French Slit Length (`mm`) |
   | :--- | :--- | :--- | :--- | :--- |
   | `2.70` | ~10 SPI (watch straps, fine SLG) | `0.6–1.2 mm` (1.5–3 oz) | `0.30–0.40 mm` | `1.3–1.5` @ `42°` |
   | `3.00` | ~8.5 SPI (luxury cardholders, straps) | `0.8–1.5 mm` (2–3.5 oz) | `0.35–0.45 mm` | `1.5–1.7` @ `42°` |
   | `3.38` | 8 SPI (Blanchard #9 — universal EDC) | `1.2–2.0 mm` (3–5 oz) | `0.45–0.55 mm` | `1.7–2.0` @ `42–45°` |
   | `3.85` | 7 SPI (Blanchard #8 — classic bags) | `1.8–2.8 mm` (4.5–7 oz) | `0.55–0.65 mm` | `2.0–2.2` @ `45°` |
   | `4.00` | ~6.5 SPI (briefcases, totes) | `2.0–3.0 mm` (5–7.5 oz) | `0.60–0.70 mm` | `2.1–2.3` @ `45°` |
   | `5.00` | ~5 SPI (heavy belts, saddlery) | `3.0–4.5 mm` (7.5–11 oz) | `0.80–1.00 mm` | `2.5–2.8` @ `45°` |

2. **Corner Pitch Redistribution Algorithm:**
   - Offset net pattern boundary inward by `edgeMarginMm`.
   - Split polyline into spans at vertices where turning angle $|\Delta\theta| = \arccos(\hat{\mathbf{t}}_{\text{in}} \cdot \hat{\mathbf{t}}_{\text{out}}) > \theta_{\text{corner}}$ (default `25°`) or at `explicitAnchorPoints`.
   - For each span of exact arc length $L$:
     - `redistribute-per-span`: $N = \max(1, \operatorname{round}(L / p_{\text{nom}}))$, $p_{\text{eff}} = L / N$, holes at $s_k = k \cdot p_{\text{eff}}$ for $k = 0 \dots N$. Both start and end corners land **exactly** on holes ($s_0 = 0, s_N = L$).
     - `center-out-symmetric`: for an open span of length $L$, compute even $N_{\text{even}} = 2 \cdot \max(1, \operatorname{round}(L / (2 p_{\text{nom}})))$ (guarantees a hole at exact midpoint $s = L/2$) or nearest integer $N$ yielding symmetric straddle around $L/2$, then redistribute $p_{\text{eff}} = L / N$.
     - Corner hole orientation: orient French/diamond slit relative to the normalized **corner bisector tangent** $\hat{\mathbf{t}}_{\text{corner}} = \operatorname{normalize}(\hat{\mathbf{t}}_{\text{in}} + \hat{\mathbf{t}}_{\text{out}})$ so the stitch turns cleanly through the corner.
     - Emit soft diagnostic warning if $|p_{\text{eff}} - p_{\text{nom}}| / p_{\text{nom}} > \text{maxPitchDeviationRatio}$ (default `8%`).

3. **Variable Per-Edge Seam Allowance Algorithm:**
   - Standard `clipper2-ts` `InflatePaths` supports only a single scalar offset per polygon.
   - For variable per-edge allowances $\{d_i\}$ on a CCW polygon with edges $e_i = (\mathbf{p}_i, \mathbf{p}_{i+1})$ and outward unit normals $\hat{\mathbf{n}}_i$:
     1. Shift each edge outward to $\tilde{e}_i = (\mathbf{p}_i + d_i \hat{\mathbf{n}}_i,\; \mathbf{p}_{i+1} + d_i \hat{\mathbf{n}}_i)$.
     2. At corner vertex $\mathbf{p}_i$ joining $\tilde{e}_{i-1}$ and $\tilde{e}_i$:
        - If $d_{i-1} = d_i$ and convex corner: apply requested `miter` (clamped by `miterLimit`), `bevel`, `round` (arc of radius $d_i$), or `notched-v`.
        - If $d_{i-1} \ne d_i$: intersect infinite offset lines if intersection lies within `miterLimit * max(d_{i-1}, d_i)` on the outward wedge; otherwise bridge smoothly with a perpendicular step / chamfer transition from $\tilde{e}_{i-1}^{\text{end}}$ to $\tilde{e}_i^{\text{start}}$.
     3. Pass the assembled loop through `clipper2-ts` (`Union` with `FillRule.Positive` at integer scale `1e4` = `0.1 µm`) to cleanly trim any concave self-intersections.

4. **Perimeter-Matched Gusset Math:**
   - Given parent panel edge chain $\Gamma_{\text{panel}}$ parameterized by arc length $s \in [0, L_{\text{panel}}]$ with signed curvature $\kappa(s)$ (positive on convex corners of the panel, negative on concave curves), leather thickness $t$, neutral-axis factor $k \in [0.35, 0.55]$ (default $0.50$), and stitch margin $m$:
     - **Exterior-Flush / Wrapped Gusset:** Neutral axis wraps outside the panel perimeter at offset $+k \cdot t$:
       $$L_{\text{gusset}} = \int_0^{L_{\text{panel}}} (1 + \kappa(s)\, k\, t)\, ds = L_{\text{panel}} + \left(\sum_j \Delta\theta_j\right) k\, t$$
       For a U-shaped bag panel with two `90°` ($\pi/2$) bottom corners and `t = 2.0 mm`, $k = 0.5$: bend allowance adds $\pi \cdot 0.5 \cdot 2.0 = 3.142\text{ mm}$ over the flat interior perimeter.
     - **Turned-Interior Gusset:** Panel and gusset are stitched flesh-out along the stitch line at inward offset $m$, then turned inside out. Therefore, the **gusset stitch-line length equals the parent panel stitch-line length $L_{\text{stitch, panel}}$ identically**, with every stitch hole at exact matched station $s_k$, and finished strip width:
       $$W_{\text{gusset}} = D_{\text{depth}} + 2 m_{\text{seam}} + 2 \left(\frac{\pi}{2} k\, t\right)$$
     - Center alignment V-notch placed at $s = L_{\text{gusset}} / 2$; corner ticks placed at exact accumulated neutral arc-length stations of every parent corner vertex.

5. **2D Hide / Sheet Pattern Nesting (NFP + BLF + Seeded Simulated Annealing):**
   - **Integer Exact Representation:** Scale all `mm` coordinates by $S = 10^4$ (`0.1 µm` resolution) in `clipper2-ts` `Path64`.
   - **Kerf & Spacing Pre-Inflation:** Inflate each part's `cutContour` outward by $\delta_{\text{part}} = \frac{1}{2}(\text{partSpacingMm} + \text{laserKerfMm})$ (`JoinType.Round` or `Miter`) so touching NFPs maintain exact clearance.
   - **Usable Hide Region ($H_{\text{usable}}$):** Erode `boundaryPolygon` inward by `borderMarginMm`, then subtract inflated `defectZones` via `clipper2-ts` `Difference`.
   - **Inner-Fit Polygon ($\text{IFP}$):** For part $P_i(\theta)$ at grain-legal angle $\theta$ (e.g. `{0, π}` for `bidirectional-0-180`), compute feasible reference-point domain inside $H_{\text{usable}}$ (via negated Minkowski difference against $H_{\text{usable}}$ boundary & defect holes).
   - **No-Fit Polygon ($\text{NFP}(A, B)$):** Cache exact pairwise Minkowski difference $A \oplus (-B)$ using `clipper2-ts` (`MinkowskiDiff` or convex decomposition via `earcut` + Hertel-Mehlhorn + convex Minkowski union for arbitrary concave shapes/holes).
   - **Bottom-Left-Fill Placement:** For part $P_i$ given already-placed $\{P_0 \dots P_{i-1}\}$:
     $$\mathcal{F}_i = \text{IFP}(H_{\text{usable}}, P_i) \setminus \bigcup_{j=0}^{i-1} \text{NFP}(P_j, P_i)$$
     Evaluate all vertices of $\mathcal{F}_i$; choose the vertex minimizing lexicographic gravity objective $(\text{bboxWidth} + 0.15\cdot \text{bboxArea}, x, y)$ (for rectangular sheets) or minimum centroid distance to hide backbone anchor (for irregular hides).
   - **Metaheuristic Search:** Run deterministic **Seeded Simulated Annealing** (using Mulberry32 PRNG keyed by `randomSeed`) permuting part placement order and grain-legal rotations (swap two parts, flip orientation, move part earlier) within `maxIterations` / `timeBudgetMs`.
   - **Hard Post-Verification:** Run exact `clipper2-ts` `Intersect` on every placed pair $(P_i, P_j)$ confirming area `=== 0`, and `Difference(P_i, H_usable)` confirming area `=== 0`.

---

## 5. Golden Verification Strategy

All tests adhere strictly to SJ Cad invariants: zero weakened tolerances, zero skipped tests, leak-free B-Rep handle assertions (`kernel.getActiveShapeCount() === 0`), and deterministic golden outputs.

### 5.1 Headless Vitest Golden Suite (`packages/kernel/tests/`)

1. **`surfacing-nurbs.test.ts` (M4.1):**
   - Exact `nurbsSurface` round-trip: build rational cylindrical/bicubic NURBS patch -> `surfaceData` matches input poles/weights/knots to `1e-12`; `getFaceArea` matches analytical integral within `1e-5 mm²`.
   - Ruled `loft` & 2-rail `sweepFull` (`SweepMode.Auxiliary` + `ContactOnBorder`) produce valid OCCT B-Rep shells (`isValid === true`) and export clean ISO-10303-21 STEP.
   - Pure-TS Cox-de Boor evaluator `D1`/`D2` & Gaussian/Mean curvatures match `occt.surfaceCurvature(face, u, v)` across a 25-point interior grid to `< 1e-6`.
   - Gordon `NetworkSrf` patch passes through all 4 boundary curves and interior guide curves to `< 1e-4 mm`.
   - `getActiveShapeCount() === 0` after every test case.

2. **`unroll-flatten.test.ts` (M4.2):**
   - **Cylinder Exact Unroll:** `R = 25 mm`, `H = 80 mm`, `180°` arc -> `developabilityClass === 'exact-analytic'`, unrolled rectangle dimensions `78.539816... × 80.000000 mm`, `maxBoundaryEdgeErrorMm <= 1e-6 mm`, `areaDeltaPct <= 1e-6%`, `invertedTriangleCount === 0`.
   - **Truncated Cone Exact Unroll:** `R1 = 40 mm`, `R2 = 20 mm`, `H = 60 mm` -> slant height `L = sqrt(60^2 + 20^2) = 63.245553 mm`, sector angle matches `2π * sin(atan(20/60))` to `1e-6 rad`, `maxBoundaryEdgeErrorMm <= 1e-6 mm`.
   - **Ruled Loft Developable Unroll (Watch Strap / Curved Bag Gusset):** Ruled loft between two non-parallel curved arcs (`developable-ruled`) -> `maxBoundaryEdgeErrorMm <= 0.05 mm` (hard `leather` profile gate!), `areaDeltaPct <= 0.1%`, `invertedTriangleCount === 0`.
   - **Spherical Cap Doubly-Curved `Squish`:** Hemisphere cap (`R = 50 mm`, polar angle `45°`) -> classified as `'doubly-curved'`, `invertedTriangleCount === 0`, `perTriangleArealStrain` symmetric radially (compression near rim, stretch near apex for `rigid`; stretch clamped near `0%` for `compress-only` preset), `SquishBack` round-trip error on interior test points `< 0.05 mm`.
   - **Closed Sleeve Seam Cut:** Full `360°` ruled cylinder/cone with seam edge -> cleanly splits into disk topology with matching `twinEdgeId` lengths (`|L_a - L_b| <= 1e-6 mm`).

3. **`leathercraft-tools.test.ts` (M4.3):**
   - **Stitch-Line Pitch & Corner-Hit Invariant:** `100 × 60 mm` rounded-corner wallet panel with `3.38 mm` pitch, `3.5 mm` edge margin, `'french-slit'` at `42°`, `'redistribute-per-span'`:
     - Every sharp corner vertex has a stitch hole at distance `<= 1e-9 mm` from the exact corner point.
     - Every consecutive hole pair along a span has spacing within `±8%` of `3.38 mm` (and uniform within `1e-9 mm` inside each span).
     - French slit segments maintain exact `holeSizeMm` length and `42°` angle relative to local tangent.
   - **Variable Seam Allowance:** `0 mm` top edge, `4 mm` side edges, `8 mm` bottom folded edge -> resulting `cutContour` is simple (non-self-intersecting), CCW, and exact perpendicular distance from each net edge matches its assigned allowance to `< 1e-3 mm`.
   - **Gusset Perimeter Match:** U-shaped bag panel (`180 mm` tall sides, `200 mm` bottom, `R = 30 mm` bottom corners) with `t = 2.0 mm`, `k = 0.5`:
     - Exterior-flush gusset length equals `L_panel + π * 0.5 * 2.0` within `<= 0.01 mm`.
     - Turned-interior gusset stitch-hole count **exactly equals** parent panel stitch-hole count along the shared edge chain, with center notch at exact `L / 2`.
   - **2D Nesting Non-Overlap & Hide-Bounds Invariant:** Nest 12 leather wallet/bag panels (concave + rectangular) onto an irregular hide polygon containing 2 interior scar defect polygons with `bidirectional-0-180` grain lock, `partSpacingMm = 2.0`, `laserKerfMm = 0.2`:
     - `verifiedNonOverlapping === true` (exact `clipper2-ts` pairwise intersection area `=== 0` even after `+1.1 mm` clearance inflation).
     - `verifiedWithinUsableBounds === true` (zero intersection with exterior or defect zones).
     - Every placed part's rotation $\theta \in \{0, \pi\}$ (strict grain lock respected).
     - Re-running with identical `randomSeed` produces bit-identical `NestingResult`.

### 5.2 Playwright E2E Golden Suite (`packages/app/e2e/`)

- **`leathercraft-workbench.spec.ts` (M4.1–M4.4):**
  - Build a ruled lofted leather pouch panel in the 3D viewport -> inspect Gaussian curvature / Zebra toggle (0 WebGL errors) -> execute `UnrollSrf` -> verify live 2D flat pattern view + strain badge (`<= 0.05 mm` green) -> add `3.38 mm` French stitch line + `4 mm` seam allowance + auto-matched gusset -> run hide nesting -> trigger layered SVG/DXF export -> verify 0 console errors, 0 page errors, 0 WebGL errors, and undo/redo restores clean state.

---

## 6. Risks, Unknowns & Proposed ADR Outline

### 6.1 Key Technical Risks & Mitigations

| Risk | Severity | Tag / Status | Mitigation |
| :--- | :--- | :--- | :--- |
| **`occt-wasm@5.18.1` `offset()` behavior on open single faces vs solids** | Medium | `Unverified — needs spike` | Test `occt.offset(faceHandle, d, tol)` in a 15-line Vitest spike at M4.1 start. Fallback already verified: `thickenWithHistory()` -> extract offset face, or TS NURBS normal-offset refit + `nurbsSurface()`. |
| **`clipper2-ts` (`2.0.x`) vs `clipper2-js` (`1.2.4`) ESM / strict-TS / `MinkowskiDiff` parity** | Medium | `Unverified — needs spike` | Spike both packages under SJ Cad's `tsconfig.base.json` (`exactOptionalPropertyTypes`, `verbatimModuleSyntax`, Vite ES Worker) before M4.3. Wrap behind SJ Cad's `Polygon2DEngine` port so swapping to `clipper2-wasm` is a 1-file change. |
| **Missing UVs in `occt-wasm` `Mesh` for trimmed freeform faces** | Medium | Verified gap | Reconstruct UVs in TS from `surfaceData(face)` via analytical inverse (elementary surfaces) or damped Newton projection on `NurbsSurfaceData` (seeded by coarse UV grid). Long-term: upstream PR to `occt-wasm` exposing `Poly_Triangulation::UVNode`. |
| **ARAP / LSCM sparse `LDL^T` solve latency on very dense (>25k vertex) double-curved meshes** | Low–Medium | `Unverified — needs spike` | Typical leathercraft panels are 500–5,000 triangles (5–45 ms in TS). Enforce adaptive mesh cap (`maxTriangles = 12_000`) for flattening and keep an optional future Rust/WASM (`faer`) solver seam if ultra-dense organic footwear lasts exceed 250 ms. |
| **Concave NFP edge cases (touching holes, narrow inlets)** | Medium | Known geometry hazard | Use integer-exact `clipper2-ts` with `scale = 1e4`, decompose concave polygons via `earcut` + Hertel-Mehlhorn convex merging for exact Minkowski union, and run mandatory post-placement `clipper2-ts` overlap/containment assertion. |
| **Ruling degeneracy near singular points (cone apex, flat inflection zones)** | Medium | Known math hazard | Clamp/trim ruling extraction near $EG - F^2 < 10^{-10}$ or $|H| < 10^{-7}$ (planar regions unroll trivially via rigid projection without ruling division). |

### 6.2 Proposed ADR Outline (`docs/decisions/006-surfacing-and-leathercraft.md`)

- **Title:** ADR 006: Rhino-Style NURBS Surfacing, 3D-to-2D Unrolling/Flattening & Parametric Leathercraft Kernel
- **Status:** Proposed (ready for `@planner` acceptance prior to M4.1)
- **Depends On:** ADR 001 (`occt-wasm`), ADR 002 (Headless Worker Seam), ADR 004 (`leather` Precision Profile)
- **Decisions to Lock:**
  1. **Surfacing Architecture:** Use `occt-wasm` (`^5.17.2` / `5.18.1`) behind `BRepSurfacingExtensions` for exact NURBS/loft/2-rail-sweep/fill/trim/STEP, augmented by a zero-dependency headless TS Cox-de Boor evaluator (`packages/kernel/src/surfacing/nurbs-eval.ts`) for `D1`/`D2`, ruling directions, Gordon `NetworkSrf` synthesis, and mesh UV recovery.
  2. **3-Tier Unroll & Flatten Pipeline:** Lock dimensionless Gaussian curvature classification ($\tilde{K} = |K|\cdot A < 10^{-3}$) routing to (a) closed-form analytic plane/cylinder/cone unrolling, (b) ruling-aligned rigid hinge unfolding (`<= 0.05 mm` edge-length invariant), and (c) pure-TS LSCM-seeded Local-Global ARAP with asymmetric stretch/compression presets (`Squish`), cut-seam splitting, SVD strain telemetry, and barycentric `SquishBack`.
  3. **2D Polygon & Nesting Engine:** Adopt `clipper2-ts` (`BSL-1.0`, verified by M4.3 pre-slice spike) behind an internal `Polygon2DEngine` port for uniform offsetting, kerf inflation, booleans, and Minkowski NFP/IFP construction; build variable per-edge seam allowances, corner-redistributed stitch lines (`2.7–5.0 mm`, French/diamond/round), neutral-axis perimeter-matched gussets, skiving/hardware markers, and deterministic seeded Simulated Annealing NFP nesting natively in `packages/kernel`.
  4. **Production Layer & Verification Contract:** Standardize `LeatherPattern2D` layer routing (`cut`, `stitch`, `score`/`pen`, `crease`, `construction`) for seamless R4 SVG/DXF/HPGL handoff, gated by exact Vitest numerical invariants (`<= 0.05 mm` developable unroll, zero foldovers, exact corner stitch landings, zero nesting overlap) and Playwright E2E WebGL verification.
