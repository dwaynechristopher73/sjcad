# R8 — Milestone 5.2 (3D Mates, Joints & Exact B-Rep Interference) & Milestone 5.3 (Sheet Metal, Exact Orthographic HLR 2D Projections & Industrial Machinery Toolkits)

- **Author:** Benjamin Franklin (`@franklin`, Principal CAD/CAM Researcher)
- **Date:** 2026-11-27
- **Branch / Base Audited:** `docs/plan-wave-5` (branched from clean green `main` `1af67b3`, Wave 4 100% complete, `P-07 = 453.375 ms` PASS, `78/112` metrics measured)
- **Kernel Audited:** Custom `occt-wasm@5.18.6-sjcad.1` (`wasm/` patchset, Stage 2 `-pthread`, `libTKHLR.a` retained) in `node_modules/occt-wasm`
- **Target Milestones & Gates:**
  - **M5.2:** `A-01` (all 19 `MUST-MATCH` mate types incl. `G-07`), `A-02` (`<= 1e-6 mm` / `<= 1e-6 rad`), `A-05` (`<= 1e-5 mm³` overlap volume, `0` false clashes at tangent contact), `P-15` (`<= 10 s` 500-part assembly interference), `P-13` (`0` handle leaks) -> **unblocks `MG-2` core** (two-stage gear reducer; ISO 286 `H7/g6` completes in `M6.2`).
  - **M5.3:** `U-07` (`<= 1e-6 mm` sheet-metal flat length vs closed-form BA/BD), `D-01` (`<= 1e-4 mm` orthographic HLR edge projection; `D-02` stays `DECLARED-GAP`), `OR-04` (Bridgeport Series I DRO setup package, `0` G-code tokens), `K-08` (byte determinism), `P-13` (`0` leaks) -> **unblocks `MG-1`** (sheet-metal hopper) and **completes `MG-3`** (knee-mill fixture setup package).
- **North Star Lock:** `docs/architecture/NORTH-STAR.md` remains 100% untouched. Zero tolerances or metric targets are weakened.

---

## 1. Executive Recommendation

Execute Milestone `M5.2` and Milestone `M5.3` as a **100% headless, zero-external-dependency TypeScript architecture** over **three strictly additive Pre-Wave 5 `BRepKernel` seam hooks** (`getMinimumDistance`, `measureOverlapVolume`, `projectShapeHlr`) in `packages/kernel/src/port/brep-kernel.ts` & `packages/kernel/src/adapter/occt-wasm-kernel.ts`:

1. **M5.2 — Extended Headless `SE(3)` Lie-Algebra Active-Set Mate Solver & 3-Stage Exact B-Rep Interference Engine (`@sjcad/assembly`):**
   - **Build directly on top of the verified Wave 4 foundation** in `packages/assembly/src/{se3,mate-residuals,assembly-schema,assembly-dag}.ts` (which already ships exact `SO(3)`/`SE(3)` Lie maps and **10 of 19** mates).
   - Add the remaining **9 mates** (`gear_ratio`, `cam_follower`, `tangent`, `planar`, `ball`, `pin_slot`, `limits`, `rack_pinion`, `screw`, plus `lock` alias on `rigid`), a **connected-component + block-sparse damped Levenberg-Marquardt** solver with **projected active-set inequality handling** for `limits`, **unwrapped multi-turn angle warm-start state** (ready for `M6.3` kinematics), and **SVD / QR minimal-conflict & redundant-mate diagnostics** (`<= 1e-6 mm` / `<= 1e-6 rad`).
   - Run exact B-Rep interference/clearance detection via a **3-stage arena-scoped pipeline**: (1) pure-TS world AABB calculation from cached prototype local AABBs + X-axis Sweep-and-Prune (`O(N log N + K)`), (2) lazy O(1) `kernel.locateShape()` + `kernel.getMinimumDistance()` fast-reject, and (3) `kernel.measureOverlapVolume()` wrapping `occt.booleanOp(BooleanOp.Common, ..., { fuzzyValue: 0 })` (no `ShapeUpgrade_UnifySameDomain`, no history) strictly inside `checkpoint()`/`releaseSince()` — empirically verified at **`2.42e-15` relative volume error**, **`0` false clashes** across planar/cylindrical/spherical tangent contact, and **`P-13 = 0` leaks**.

2. **M5.3 — Parametric Sheet Metal, Empirically Verified Analytic `libTKHLR.a` Projection Pipeline & Industrial Machinery Toolkit (`@sjcad/kernel` + `@sjcad/interchange`):**
   - **Sheet Metal (`packages/kernel/src/sheet-metal/**` + `packages/interchange/src/2d/sheet-metal-export.ts`):** Dual-output parametric engine computing exact closed-form `BA`/`BD`/`OSSB`/`K`-factor math (`<= 1e-12 mm` vs `U-07 <= 1e-6 mm`), emitting both a manifold 3D bent B-Rep solid (`BaseFlange`, `EdgeFlange`, `MiterFlange`, `Hem`, `BendRelief`, `CornerRelief`, `Cutout`/`HolePattern`) and a deterministic 2D flat pattern (`Export2DDocument` with `cut` outer/relief/hole loops + `crease` bend lines + `construction` bend-tangent zones & callouts) directly consumable by `exportToDxf`/`exportToSvg`.
   - **Orthographic HLR 2D Projections (`packages/interchange/src/2d/hlr-projection.ts`):** Consume the empirically verified custom `occt-wasm` `projectEdges` (`libTKHLR.a`, **`2.2–11.7 ms`/view**, **`<= 4.44e-16 mm` error** vs `D-01 <= 1e-4 mm`) through `kernel.projectShapeHlr()`, extracting **analytic** 2D curves via `occt.curveData()` (not tessellated polylines) with 4 empirically required normalization passes (circle `axisZ = ±1` sign fix, degree-1 edge-on B-spline line folding, exact rational quadratic NURBS conversion for isometric ellipses, and 2D visibility-precedence deduplication), feeding 3rd-angle (ASME Y14.5) and 1st-angle (ISO 128-30) true 1:1 mm multi-view `Export2DDocument` sheets -> DXF/SVG.
   - **Standard Machinery Library & Setup Package (`packages/kernel/src/machinery/**` + `packages/interchange/src/3d/setup-package.ts`):** Pure-`BRepKernel` parametric generators for ISO metric fasteners (bolts/SHCS/nuts/washers, reusing `ISO_METRIC_THREADS`), ISO 15 deep-groove ball bearings (`6000`/`6200`/`6300`), and structural profiles (L-angle, C-channel, square/rect tube, `2020`/`2040`/`4040` T-slot extrusions), plus a deterministic `MachiningSetupPackage` builder unifying AP242 STEP + CAx-IF GVP v4.6 + Bridgeport Series I DRO (`OR-04`, zero G-code tokens) / CNC setup sheet + optional HLR 2D DXF/SVG.

---

## 2. Candidate Evaluation Matrix

### 2.1 M5.2 — 3D Assembly Mate & Kinematic Solver

| Criterion | **Option A: Custom Headless TS `SE(3)` Lie-Algebra LM + Active-Set Limits (RECOMMENDED)** | Option B: SolveSpace (`libslvs` WASM) | Option C: Physics Engine (`rapier3d` / `bullet` WASM) | Option D: Global Nonlinear NLP (`ipopt` / `nlopt` WASM) |
| :--- | :--- | :--- | :--- | :--- |
| **Browser / Web Worker** | 100% pure TS, zero WASM init, runs in Worker & Node identically | Separate Emscripten WASM module + heap | Separate WASM module, step-loop oriented | Heavy Fortran/C++ WASM (`> 1.5 MB` Brotli) |
| **WASM Bundle & License** | **`0 B` WASM**, `~12–18 KB` Brotli JS (Worker-only, `0 B` main thread); repo license | **GNU GPL-3.0** (copyleft incompatible with SJ Cad) | Apache-2.0 (`~400 KB` WASM) | EPL-2.0 / LGPL (`> 1.5 MB` WASM — threatens `P-18`) |
| **Numeric Precision (`A-02`)** | **`<= 1e-12 mm` / `<= 1e-12 rad`** (IEEE-754 f64; exceeds `horology` `1e-6 mm` by `10^6×`) | `~1e-6 mm` (dogleg) | `~1e-2`–`1e-3 mm` (Baumgarte impulse drift — FAILS `A-02`) | `1e-8 mm` |
| **All 19 Mates (`A-01`/`G-07`)** | **19/19** incl. `gear_ratio`, `cam_follower` lift table, `pin_slot`, `screw`, `rack_pinion`, `limits` | Missing native `cam_follower` lift-table & `pin_slot` limits | Poor analytic tangent/cam/gear-ratio precision | Requires manual Jacobian plumbing anyway |
| **Existing Code Reuse** | Directly extends verified `se3.ts` (556 LOC) + `mate-residuals.ts` (1,005 LOC, 10/19 done) | Throws away existing `se3.ts` / `mate-residuals.ts` | Throws away existing `se3.ts` / `mate-residuals.ts` | Overkill for rigid-body equality + box limits |
| **Failure Modes & Mitigations** | Poor initial guess on large 180° flips -> mitigated by hemisphere-safe `2*sin(θ/2)` residuals + grounded spanning-tree seeding | License blocker; opaque conflict sets | Constraint drift, jitter, non-deterministic contacts | Bundle bloat; slow cold start |

**Decision:** **Option A** (extends ADR 007 §3 & Wave 4's verified `se3.ts`/`mate-residuals.ts`).

### 2.2 M5.2 — Broad-Phase & Exact B-Rep Interference (`A-05`, `P-15`)

| Criterion | **Option A: Cached Local AABB -> Pure-TS World AABB + X-Axis SAP -> `locateShape` -> `getMinimumDistance` -> `measureOverlapVolume` (RECOMMENDED)** | Option B: All-Pairs `occt.distanceBetween` / `Common` | Option C: Mesh-Only BVH Triangle Overlap (`three-mesh-bvh`) |
| :--- | :--- | :--- | :--- |
| **500-Part Complexity (`P-15 <= 10 s`)** | `O(N log N + K)`: `~0.4 ms` broad-phase (`124,750` pairs culled to `~20–80` neighbors), `~0.3–1.5 s` total exact checks | `O(N²)` = `124,750` WASM crossings (`> 40 s` — FAILS `P-15`) | Fast (`< 100 ms`), but tessellation-dependent |
| **Overlap Volume Precision (`A-05 <= 1e-5 mm³`)** | **Exact B-Rep** (empirically **`2.42e-15` rel error** on curved cylinder lens; `0` false clashes at tangent contact) | Exact B-Rep | **FAILS `A-05`** on curved surfaces & micro-overlaps (`~10^-2`–`10^-1 mm³` chord error, false clashes on tessellated tangent cylinders) |
| **Memory & Leaks (`P-13 = 0`)** | Lazy O(1) `locateShape` only for candidate instances; `measureOverlapVolume` bracketed in `checkpoint()/releaseSince()` (`0` leaks) | High handle churn if un-bracketed | Requires tessellating every body + keeping mesh buffers |

**Decision:** **Option A** — exact B-Rep accuracy with `O(N log N)` broad-phase speed and zero leaks.

### 2.3 M5.3 — Sheet Metal 3D + Flat Pattern Engine (`U-07`, `MG-1`)

| Criterion | **Option A: Parametric Bend-Tree Feature Engine (Dual 3D B-Rep + Exact Analytical 2D Flat Pattern) (RECOMMENDED)** | Option B: Generic 3D B-Rep Solid Unfolding (Face-Graph Recognition + `UnrollSrf`) | Option C: 2D-Only Flat Pattern Generator (No 3D Solid) |
| :--- | :--- | :--- | :--- |
| **Flat Length Precision (`U-07 <= 1e-6 mm`)** | **Exact closed-form** `BA = θ(R_i + K·t)` (`<= 1e-12 mm` floating-point error) | Approximates bend zone geometry; loses explicit K-factor/BD semantics | Exact 2D, but fails 3D assembly/interference (`MG-1` 3D validation) |
| **3D Bent Solid + STEP / HLR** | Manifold OCCT B-Rep solid (`isValidShape === true`), exports cleanly to STEP AP242 & HLR 2D drawings | Fragile on multi-flange miters, hems, and bend reliefs | None |
| **Direct `Export2DDocument` Integration** | Emits exact `cut`, `crease`, and `construction` layers with bend callouts & bolt patterns -> 1:1 DXF/SVG | Requires post-hoc bend-line reconstruction | Emits 2D only |
| **Context & Complexity Budget** | Clean, bounded, deterministic (`~700–1,000` LOC pure TS driving `BRepKernel`) | High topological recognition complexity (`> 3,000` LOC, brittle on arbitrary imports) | Insufficient for SolidWorks/Fusion parity |

**Decision:** **Option A** — parametric bend-tree dual emitter for `M5.3` (optional imported-STEP bend recognition remains a future post-M5 enhancement).

### 2.4 M5.3 — Orthographic HLR 2D Projection Engine (`D-01 <= 1e-4 mm`)

| Criterion | **Option A: Retained `libTKHLR.a` (`occt.projectEdges`) + Analytic `occt.curveData()` Extraction -> `Export2DDocument` (RECOMMENDED)** | Option B: `occt.projectEdges` + Polyline `occt.wireframe()` (`views.js` path) | Option C: Custom Pure-TS Mesh Silhouette / Z-Buffer HLR |
| :--- | :--- | :--- | :--- |
| **Edge Position Accuracy (`D-01 <= 1e-4 mm`)** | **Empirically verified `<= 4.44e-16 mm`** (`0.0 mm` on circles/arcs) — exact analytic `LINE`/`ARC`/`CIRCLE`/`SPLINE` | **Chord-limited** (`0.2%` bbox diag default = `0.1 mm` on 50 mm part — FAILS `D-01` unless ultra-dense polylines bloat DXF) | Mesh-limited (`~1e-2 mm` chord error — FAILS `D-01`) |
| **True Arcs / Circles in DXF & SVG (`X-06`/`X-07`)** | **100% preserved** (`CIRCLE`, `ARC`, `LINE`, rational `SPLINE`) | Destroyed into dense line segments | Destroyed into triangle edges |
| **WASM Bundle Impact (`P-18`)** | **`0 B` WASM** (`libTKHLR.a` already compiled & retained in `occt-wasm@5.18.6-sjcad.1`!) | `0 B` WASM | `0 B` WASM |
| **Performance** | Empirically **`2.2–11.7 ms` per view** (`~25–45 ms` for 4-view drawing) | Same HLR time + wireframe tessellation | Fast on small meshes, poor on curved silhouettes |

**Decision:** **Option A** — analytic `projectEdges` + `curveData()` behind `BRepKernel.projectShapeHlr()`. (Continues ADR 008 §1 ban on `occt.toSVG`/`renderShapeSVG` for manufacturing output.)

---

## 3. Exact Headless Kernel & Data Contracts

All contracts below obey **ADR 012** (100% DOM/Three.js/WebGL/browser-storage-free; `occt-wasm` confined exclusively to `packages/kernel/src/adapter/occt-wasm-kernel.ts`; canonical IEEE-754 double-precision `mm` and `rad`, right-handed Z-up).

### 3.1 Pre-Wave 5 Seam Prep — Strictly Additive `BRepKernel` Port Hooks (`packages/kernel/src/port/brep-kernel.ts`)

Add exactly **three** read-only/arena-scoped methods to `BRepKernel` (implemented in `packages/kernel/src/adapter/occt-wasm-kernel.ts`, zero breaking changes to existing methods, zero `ShapeId` leaks):

```ts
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

// Additive methods on BRepKernel:
export interface BRepKernelWave5Extensions {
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
}
```

> **Note on `getBoundingBox`:** `BRepKernel.getBoundingBox(shapeId)` already exists and uses `{ precise: true }`. Because our M5.2 interference engine computes each unique prototype's local AABB **once** (`O(uniqueParts)`) and transforms its 8 corners in pure TypeScript (`~10 ns`/instance), no `getBoundingBox` signature change is required.

---

### 3.2 M5.2 — 19-Mate Schema, Active-Set Solver & Interference Contracts (`packages/assembly/src/`)

#### Codebase Audit: What Already Exists vs. What M5.2 Adds

| File (`packages/assembly/src/`) | Existing Wave 4 Implementation (Verified) | M5.2 Required Additions |
| :--- | :--- | :--- |
| `se3.ts` (556 LOC) | Complete `SO(3)`/`SE(3)` Lie algebra (`expSO3`, `logSO3` Taylor + rank-1 near $\pi$, `leftJacobianSO3`, `leftJacobianInverseSO3`, `expSE3`, `logSE3`, `composeSE3`, `invertSE3`, `transformPointSE3`, `transformVectorSE3`, `orthonormalizeSO3`, `verifyJacobianSE3`). | **None required** (optionally add `extractUnwrappedAxisAngle` helper or place in `mate-solver.ts`). |
| `mate-residuals.ts` (1,005 LOC) | **10 of 19 mates** with exact right-perturbation analytic Jacobians (`coincident`, `concentric`, `distance`, `angle`, `parallel`, `perpendicular`, `revolute`, `slider`, `cylindrical`, `rigid`), hemisphere-safe `2*sin(θ/2)` axis alignment, dense LM, cyclic Jacobi Gram rank estimator. | Extend to **all 19 mates** (`+9`: `gear_ratio`, `cam_follower`, `tangent`, `planar`, `ball`, `pin_slot`, `limits`, `rack_pinion`, `screw`, plus `lock` alias); add **active-set inequality projection**, **unwrapped joint-angle warm-start state**, **connected-component decomposition**, and **SVD/QR minimal conflicting & redundant mate ID diagnostics**. |
| `assembly-schema.ts` (187 LOC) | `AssemblyDocument`, `AssemblyNode`, `ComponentInstance`, `PartDefinition`, `MaterialSpec`, `FlattenedPartInstance`, `PartMassProperties`, `AssemblyMassProperties`, `AssemblyBom`, `AssemblyDagError`. | Add optional `mates?: readonly AssemblyMate[]` on `AssemblyNode` (100% backward-compatible with M5.1 fixtures) + deterministic JSON serialization helpers for `AssemblyDocument` with mates. |
| `assembly-dag.ts` (589 LOC) | `validateAssemblyDocument`, `flattenAssemblyInstances`, `instantiateAssemblyShapes`, Euler/Matrix conversions. | Add `applySolvedPosesToAssembly(doc, solvedPoses): AssemblyDocument` (immutable pose update suitable for undo/redo commands). |
| `interference.ts` (**NEW**) | *(Does not exist yet)* | Full 3-stage exact B-Rep interference & clearance engine (`checkAssemblyInterference`), pure-TS world AABB transform + X-axis Sweep-and-Prune broad-phase, lazy O(1) `locateShape()`, `getMinimumDistance()`, `measureOverlapVolume()`, and `P-15` 500-part benchmark harness. |

#### Exact M5.2 TypeScript Contracts (`packages/assembly/src/mate-schema.ts` & `interference.ts`)

```ts
/** All 19 ADR 011 A-01 / G-07 mate constraint kinds (11 core + 8 G-07; 'lock' aliases 'rigid'). */
export type AssemblyMateKindV2 =
  // 11 Core Mates (ADR 007)
  | 'coincident'
  | 'concentric'
  | 'distance'
  | 'angle'
  | 'parallel'
  | 'perpendicular'
  | 'revolute'
  | 'slider'
  | 'cylindrical'
  | 'gear_ratio'
  | 'cam_follower'
  // 8 G-07 Mates (ADR 011 A-01)
  | 'tangent'
  | 'rigid'      // includes 'lock' mode via lockCurrentOffset: true
  | 'planar'
  | 'ball'
  | 'pin_slot'
  | 'limits'     // standalone linear/angular limit OR attached inline via JointLimits
  | 'rack_pinion'
  | 'screw';

/** Inequality travel bounds enforced via projected active-set LM (`limits` mate or joint attachment). */
export interface JointLimitsSpec {
  readonly kind: 'linear' | 'angular';
  /** Minimum allowed signed value (mm for linear, rad for angular). Must satisfy min <= max. */
  readonly min: number;
  /** Maximum allowed signed value (mm for linear, rad for angular). */
  readonly max: number;
}

/** Tangent primitive geometry descriptors on a body local frame. */
export type TangentSurfaceSpec =
  | { readonly kind: 'plane' }                                  // passes through frame.origin with normal frame.axis
  | { readonly kind: 'cylinder'; readonly radiusMm: number }    // infinite cylinder along frame.axis through frame.origin
  | { readonly kind: 'sphere'; readonly radiusMm: number };     // sphere centered at frame.origin

/** Cam lift law entry for `cam_follower` mates (C1-smooth across [0, 2*PI)). */
export interface CamLiftSegment {
  readonly startAngleRad: number;
  readonly endAngleRad: number;
  readonly startLiftMm: number;
  readonly endLiftMm: number;
  readonly law: 'dwell' | 'constant_velocity' | 'cycloidal' | 'modified_sine';
}

export interface CamProfileSpec {
  readonly baseRadiusMm: number;
  readonly followerRollerRadiusMm: number;
  readonly segments: readonly CamLiftSegment[];
}

/** Unified discriminated mate constraint supporting all 19 A-01 / G-07 types. */
export interface AssemblyMateConstraint {
  readonly id: string;
  readonly kind: AssemblyMateKindV2;
  readonly suppressed?: boolean | undefined;
  readonly a: MateLocalFrame;
  readonly b: MateLocalFrame;
  /** Optional third carrier body frame for epicyclic/planetary gear_ratio, rack_pinion, or cam_follower. */
  readonly carrierBodyId?: string | undefined;
  readonly alignment?: MateAxisAlignment | undefined;
  // Parameter payloads per kind:
  readonly distanceMm?: number | undefined;
  readonly distanceMode?: 'planar' | 'point-to-point' | undefined;
  readonly alignNormals?: boolean | undefined;
  readonly angleRad?: number | undefined;
  readonly rigidOffset?: SE3Transform | undefined;
  /** When true on 'rigid', acts as SolidWorks 'lock' freezing initial relative pose T_a^{-1} * T_b. */
  readonly lockCurrentOffset?: boolean | undefined;
  /** Signed ratio omega_b / omega_a (e.g. -(z_a / z_b) external, +(z_a / z_b) internal). */
  readonly gearRatio?: number | undefined;
  /** Pitch radius R_p (mm) for `rack_pinion`: delta_s_b = pitchRadiusMm * delta_theta_a + offsetMm. */
  readonly pitchRadiusMm?: number | undefined;
  /** Helical pitch p (mm/rev) for `screw`: delta_s = handedness * (pitchMm / (2*PI)) * delta_theta + offsetMm. */
  readonly screwPitchMm?: number | undefined;
  readonly screwHandedness?: 1 | -1 | undefined;
  readonly phaseOffsetRad?: number | undefined;
  readonly linearOffsetMm?: number | undefined;
  /** Tangent surfaces on bodies A and B + side ('outside' external contact or 'inside' internal contact). */
  readonly tangentA?: TangentSurfaceSpec | undefined;
  readonly tangentB?: TangentSurfaceSpec | undefined;
  readonly tangentSide?: 'outside' | 'inside' | undefined;
  /** Pin-slot parameters: slot axis is frame A's local xAxis; optional travel bounds [min, max] along slot. */
  readonly slotMinMm?: number | undefined;
  readonly slotMaxMm?: number | undefined;
  /** Cam profile & follower mode ('translating' along b.axis or 'oscillating_lever'). */
  readonly camProfile?: CamProfileSpec | undefined;
  readonly followerKind?: 'translating' | 'oscillating_lever' | undefined;
  /** Explicit inequality bounds (required for kind === 'limits'; optional on revolute/slider/cylindrical/distance/angle/pin_slot). */
  readonly limits?: JointLimitsSpec | undefined;
}

/** Warm-start state carried between interactive drags and M6.3 kinematic time steps. */
export interface MateSolverWarmStartState {
  readonly poses: Readonly<Record<string, SE3Transform>>;
  /** Unwrapped multi-turn joint angles (rad) keyed by mateId (or `${mateId}:a`, `${mateId}:b`). */
  readonly unwrappedAnglesRad: Readonly<Record<string, number>>;
  /** Active inequality bound state keyed by mateId (`'min' | 'max' | null`). */
  readonly activeLimits: Readonly<Record<string, 'min' | 'max' | null>>;
}

/** Extended diagnostic result returned by `solveAssemblyMatesV2`. */
export interface MateSolveResultV2 extends MateSolveResult {
  /** Exact redundant (linearly dependent but satisfied) mate IDs from QR/SVD row analysis. */
  readonly redundantMateIds: readonly string[];
  /** Minimal conflicting mate ID subset when status === 'conflicting' (IIS / left-nullspace). */
  readonly minimalConflictingMateIds: readonly string[];
  /** Per-body remaining unconstrained DOF count (0..6) from null-space column projection. */
  readonly perBodyRemainingDof: Readonly<Record<string, number>>;
  /** Active limit bounds clamped at solution. */
  readonly activeLimits: Readonly<Record<string, 'min' | 'max' | null>>;
  /** Updated warm-start state for next drag or M6.3 kinematic step. */
  readonly warmStartState: MateSolverWarmStartState;
}

/** Exact B-Rep interference & clearance check contracts (`packages/assembly/src/interference.ts`). */
export type PairContactStatus = 'clear' | 'clearance_violation' | 'tangent_contact' | 'interference';

export interface InterferenceCheckOptions {
  /** Minimum required clearance in mm (`0` disables clearance warnings, checks hard interference only). */
  readonly clearanceLimitMm?: number | undefined;
  /** Volume threshold below which numerical noise is treated as tangent contact (default from PrecisionProfile: horology `1e-9`, machining `1e-7`, leather `1e-5` mm^3). */
  readonly volumeThresholdMm3?: number | undefined;
  /** Optional explicit pair filter (e.g., skip bonded fastener pairs). Return false to ignore pair. */
  readonly pairFilter?: ((pathKeyA: string, pathKeyB: string) => boolean) | undefined;
  /** Include hidden instances (default `false`). */
  readonly includeHidden?: boolean | undefined;
  /** Optional cached local AABBs by PartDefinitionId (queried once per missing prototype if omitted). */
  readonly cachedPrototypeBounds?: ReadonlyMap<PartDefinitionId, BoundingBox> | undefined;
}

export interface InterferencePairResult {
  readonly pathKeyA: string;
  readonly pathKeyB: string;
  readonly partDefinitionIdA: PartDefinitionId;
  readonly partDefinitionIdB: PartDefinitionId;
  readonly status: PairContactStatus;
  readonly minDistanceMm: number;
  readonly overlapVolumeMm3: number;
  readonly overlapCentroidMm: Vec3 | null;
  readonly overlapBoundingBoxMm: BoundingBox | null;
}

export interface InterferenceReport {
  readonly totalInstanceCount: number;
  readonly totalPossiblePairs: number;
  readonly broadPhaseCandidatePairs: number;
  readonly broadPhaseCulledPairs: number;
  readonly exactDistanceEvaluations: number;
  readonly exactBooleanEvaluations: number;
  readonly interferenceCount: number;
  readonly clearanceViolationCount: number;
  readonly tangentContactCount: number;
  readonly minClearanceMm: number | null;
  readonly pairs: readonly InterferencePairResult[];
}
```

---

### 3.3 M5.3 — Sheet Metal, Orthographic HLR & Machinery Library Contracts

#### Sheet Metal (`packages/kernel/src/sheet-metal/sheet-metal-schema.ts`)

```ts
export type BendAllowanceMode = 'k_factor' | 'bend_allowance' | 'bend_deduction';
export type FlangePositionMode = 'material_inside' | 'material_outside' | 'bend_outside';
export type BendReliefKind = 'none' | 'rectangular' | 'obround' | 'tear';
export type CornerReliefKind = 'none' | 'circular' | 'square' | 'bend_waist';
export type HemStyle = 'closed' | 'open' | 'teardrop' | 'rolled';

export interface SheetMetalBendRule {
  readonly thicknessMm: number;
  readonly defaultInsideRadiusMm: number;
  readonly mode: BendAllowanceMode;
  /** Dimensionless neutral-axis ratio in (0, 1); required when mode === 'k_factor'. */
  readonly kFactor?: number | undefined;
  /** Explicit bend allowance in mm when mode === 'bend_allowance'. */
  readonly bendAllowanceMm?: number | undefined;
  /** Explicit bend deduction in mm when mode === 'bend_deduction'. */
  readonly bendDeductionMm?: number | undefined;
  readonly reliefKind: BendReliefKind;
  readonly reliefWidthMm?: number | undefined;   // default: max(thicknessMm, 0.5)
  readonly reliefDepthMm?: number | undefined;   // default: insideRadiusMm + thicknessMm
}

export interface SheetMetalCutoutSpec {
  readonly id: string;
  /** Target flange ID (`'base'` or an edge-flange ID). */
  readonly targetFlangeId: string;
  readonly shape:
    | { readonly kind: 'circle'; readonly center: Vec2; readonly radiusMm: number }
    | { readonly kind: 'rect'; readonly center: Vec2; readonly widthMm: number; readonly heightMm: number; readonly cornerRadiusMm?: number | undefined }
    | { readonly kind: 'polygon'; readonly vertices: readonly Vec2[] };
}

export interface SheetMetalEdgeFlangeSpec {
  readonly id: string;
  /** Parent flange ID (`'base'` or an upstream flange ID — forms a bend tree). */
  readonly parentFlangeId: string;
  /** 0-based boundary edge index of parent flange's 2D outline polygon. */
  readonly parentEdgeIndex: number;
  /** Exterior flange leg length from virtual sharp/outside mold line (mm). */
  readonly lengthMm: number;
  /** Bend angle from flat in canonical radians, strictly in (0, PI] (e.g. PI/2 for 90°). */
  readonly bendAngleRad: number;
  /** Bend direction relative to parent flange normal (`'up'` = +normal, `'down'` = -normal). */
  readonly direction: 'up' | 'down';
  readonly positionMode?: FlangePositionMode | undefined;
  readonly insideRadiusMm?: number | undefined;
  readonly kFactorOverride?: number | undefined;
  /** Optional side-edge taper angles (rad) for trapezoidal hopper walls (`MG-1`) & miter clearances. */
  readonly startMiterAngleRad?: number | undefined;
  readonly endMiterAngleRad?: number | undefined;
  /** Optional corner miter gap in mm between adjacent flanges meeting at a corner. */
  readonly miterGapMm?: number | undefined;
  readonly reliefKind?: BendReliefKind | undefined;
}

export interface SheetMetalHemSpec {
  readonly id: string;
  readonly parentFlangeId: string;
  readonly parentEdgeIndex: number;
  readonly style: HemStyle;
  readonly direction: 'up' | 'down';
  /** Return leg length in mm (flat leg past bend). */
  readonly legLengthMm: number;
  /** Gap between faces in mm (used by 'open'; 0 for 'closed'). */
  readonly gapMm?: number | undefined;
  /** Inside radius in mm (used by 'teardrop' and 'rolled'). */
  readonly insideRadiusMm?: number | undefined;
  /** Sweep angle in radians for 'rolled' hem (default `1.25 * PI`, i.e., 225°). */
  readonly rollAngleRad?: number | undefined;
}

export interface SheetMetalPartSpec {
  readonly id: string;
  readonly name: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly bendRule: SheetMetalBendRule;
  /** Closed CCW 2D polygon defining the base flange in XY plane (mm). */
  readonly basePolygon: readonly Vec2[];
  readonly edgeFlanges: readonly SheetMetalEdgeFlangeSpec[];
  readonly hems?: readonly SheetMetalHemSpec[] | undefined;
  readonly cutouts?: readonly SheetMetalCutoutSpec[] | undefined;
  readonly cornerRelief?: {
    readonly kind: CornerReliefKind;
    readonly sizeMm: number;
  } | undefined;
}

/** Pure-TS bend line metadata emitted onto flat pattern `crease` layer + annotations. */
export interface FlatPatternBendLine {
  readonly bendId: string;
  readonly start: Vec2;
  readonly end: Vec2;
  readonly direction: 'up' | 'down';
  readonly bendAngleRad: number;
  readonly insideRadiusMm: number;
  readonly kFactor: number;
  readonly bendAllowanceMm: number;
  readonly bendDeductionMm: number;
  readonly ossbMm: number;
  /** Parallel tangent lines offset +/- BA/2 from the bend centerline (for `construction` layer). */
  readonly tangentLineA: readonly [Vec2, Vec2];
  readonly tangentLineB: readonly [Vec2, Vec2];
}

/** Pure-TS 2D flat pattern output (converted to `Export2DDocument` in `@sjcad/interchange`). */
export interface SheetMetalFlatPattern {
  readonly partId: string;
  readonly partName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly thicknessMm: number;
  readonly outerContour: readonly Vec2[];            // CCW closed polygon (mm)
  readonly holeContours: readonly (
    | { readonly kind: 'circle'; readonly id: string; readonly center: Vec2; readonly radiusMm: number }
    | { readonly kind: 'polygon'; readonly id: string; readonly vertices: readonly Vec2[] }
  )[];
  readonly bendLines: readonly FlatPatternBendLine[];
  readonly totalFlatLengthXMm: number;
  readonly totalFlatWidthYMm: number;
  readonly flatAreaMm2: number;
}

export interface SheetMetalBuildResult {
  /** Caller-owned 3D bent B-Rep solid handle (`isValidShape === true`). */
  readonly bentSolidId: ShapeId;
  readonly flatPattern: SheetMetalFlatPattern;
}
```

#### Standard Machinery Library (`packages/kernel/src/machinery/`)

```ts
/** ISO metric fastener generator specs (reuses ISO_METRIC_THREADS from @sjcad/kernel). */
export type FastenerKind =
  | 'iso4017_hex_bolt'
  | 'iso4762_shcs'
  | 'iso4032_hex_nut'
  | 'iso7089_washer';

export interface FastenerSpec {
  readonly kind: FastenerKind;
  readonly designation: IsoMetricThreadDesignation; // M3..M24
  readonly lengthMm?: number | undefined;           // required for bolts/SHCS
  readonly threadLengthMm?: number | undefined;     // optional partial thread (ISO 4014)
  readonly threadMode?: 'cosmetic' | 'modeled' | undefined; // default 'cosmetic'
  readonly origin?: Vec3 | undefined;
}

/** ISO 15 deep-groove ball bearing generator spec (6000, 6200, 6300 series). */
export type BearingSeries = '6000' | '6200' | '6300';

export interface DeepGrooveBearingSpec {
  /** Standard designation such as '608', '6000', '6001', '6002', '6200'..'6206', '6300'..'6305'. */
  readonly designation: string;
  /** Optional custom geometry override (mm). */
  readonly boreDiameterMm?: number | undefined;
  readonly outerDiameterMm?: number | undefined;
  readonly widthMm?: number | undefined;
  readonly detailLevel?: 'simplified_rings' | 'with_balls' | undefined; // default 'simplified_rings'
  readonly origin?: Vec3 | undefined;
}

/** Structural profile generator specs extruded along +Z by `lengthMm`. */
export type StructuralProfileSpec =
  | { readonly kind: 'l_angle'; readonly legAMm: number; readonly legBMm: number; readonly thicknessMm: number; readonly rootFilletMm?: number | undefined; readonly lengthMm: number }
  | { readonly kind: 'c_channel'; readonly webHeightMm: number; readonly flangeWidthMm: number; readonly webThicknessMm: number; readonly flangeThicknessMm: number; readonly lengthMm: number }
  | { readonly kind: 'rect_tube'; readonly widthMm: number; readonly heightMm: number; readonly wallThicknessMm: number; readonly outerCornerRadiusMm?: number | undefined; readonly lengthMm: number }
  | { readonly kind: 't_slot'; readonly series: '2020' | '2040' | '4040'; readonly lengthMm: number };
```

#### Orthographic HLR 2D Multi-View & Tier-1 CNC / Bridgeport Setup Package (`packages/interchange/src/`)

```ts
export type StandardViewName = 'front' | 'back' | 'top' | 'bottom' | 'left' | 'right' | 'iso';
export type ProjectionAngleConvention = 'third-angle' | 'first-angle';

export interface MultiViewDrawingOptions {
  readonly title: string;
  readonly precisionProfile: PrecisionProfileId;
  /** Projection standard: 'third-angle' (ASME Y14.5 / US default) or 'first-angle' (ISO 128-30). */
  readonly projectionConvention?: ProjectionAngleConvention | undefined;
  /** Views to include (default: ['front', 'top', 'right', 'iso']). */
  readonly views?: readonly StandardViewName[] | undefined;
  readonly includeHiddenLines?: boolean | undefined;
  readonly includeSmoothEdges?: boolean | undefined;
  /** Uniform gap between aligned orthographic view bounding boxes in mm (default: 20). */
  readonly viewSpacingMm?: number | undefined;
  /** Deduplication tolerance for overlapping hidden/visible curves in mm (default: 1e-5). */
  readonly dedupToleranceMm?: number | undefined;
  readonly includeViewLabels?: boolean | undefined;
}

export interface MultiViewDrawingResult {
  readonly document: Export2DDocument;
  readonly views: readonly {
    readonly view: StandardViewName;
    readonly offsetMm: Vec2;
    readonly rawBounds2D: { readonly min: Vec2; readonly max: Vec2 };
    readonly visibleEdgeCount: number;
    readonly hiddenEdgeCount: number;
    readonly deduplicatedHiddenCount: number;
  }[];
}

/** Complete deterministic Tier-1 CNC / Bridgeport Series I DRO Setup Package (`OR-04`, `MG-3`). */
export interface MachiningSetupPackageInput {
  readonly shapeId: ShapeId;
  readonly setupSheetInput: ManufacturingSetupSheetInput;
  /** Optional raw HoleFeatureSpec items auto-converted via extractHoleDroMetadata() into manualDro.holes. */
  readonly holeFeatures?: readonly { readonly holeId: string; readonly spec: HoleFeatureSpec; readonly resolvedDepthMm?: number }[] | undefined;
  readonly stepSchema?: StepSchema | undefined; // default 'AP242'
  readonly includeCaxIfGvp?: boolean | undefined; // default true
  readonly includeHlrDrawing?: boolean | undefined; // default true
  readonly hlrOptions?: Omit<MultiViewDrawingOptions, 'title' | 'precisionProfile'> | undefined;
}

export interface MachiningSetupPackage {
  readonly stepFilename: string;
  readonly stepText: string;
  readonly setupSheetJsonFilename: string;
  readonly setupSheetJson: string;
  readonly setupSheetMarkdownFilename: string;
  readonly setupSheetMarkdown: string;
  readonly setupSheet: ManufacturingSetupSheet;
  readonly hlrDxfFilename: string | null;
  readonly hlrDxf: string | null;
  readonly hlrSvgFilename: string | null;
  readonly hlrSvg: string | null;
}
```

### 3.4 Undo/Redo & Serialization Boundaries
- **Assembly Mates:** `AssemblyNode.mates` is immutable and serializes to deterministic timestamp-free JSON (rotation matrices stored as exact 9-element number arrays; `SE3Transform` validated on load via `assertValidSE3Transform`). Applying a mate edit or `solveAssemblyDocument()` produces a new `AssemblyDocument` via an undoable command (`ADD_MATE`, `UPDATE_MATE`, `REMOVE_MATE`, `SET_MATE_SUPPRESSED`, `SOLVE_ASSEMBLY`), storing only the deterministic before/after `AssemblyDocument` delta (preserving `F-07` 100% undo/redo determinism).
- **Sheet Metal & Machinery Features:** Pure immutable parameter specs (`SheetMetalPartSpec`, `FastenerSpec`, `DeepGrooveBearingSpec`, `StructuralProfileSpec`) attachable via `FeatureExtensionRegistry` (`sheetmetal.part`, `machinery.fastener`, `machinery.bearing`, `machinery.profile`) without mutating core `DocumentSession` switch blocks during parallel waves (ADR 012 §2).

---

## 4. Standards, Algorithms & Machine Specs

### 4.1 Pillar 1 — M5.2 3D Mates, `SE(3)` Active-Set Solver & Exact Interference

#### 4.1.1 Complete 19-Mate Residual & Jacobian Specification (`A-01`, `A-02`, `G-07`)

Notation: For body $k \in \{A, B\}$, pose $T_k = (R_k, \mathbf{p}_k) \in SE(3)$ updates via right-perturbation $T_k \leftarrow T_k \exp(\Delta\boldsymbol{\xi}_k^\wedge)$ with $\Delta\boldsymbol{\xi}_k = (\Delta\boldsymbol{\omega}_k, \Delta\mathbf{v}_k) \in \mathbb{R}^6$. World points and vectors are $\mathbf{o}_k = R_k \mathbf{o}_{L,k} + \mathbf{p}_k$, $\hat{\mathbf{u}}_k = R_k \hat{\mathbf{u}}_{L,k}$, $\hat{\mathbf{x}}_k = R_k \hat{\mathbf{x}}_{L,k}$, $\hat{\mathbf{y}}_k = R_k \hat{\mathbf{y}}_{L,k}$, $\mathbf{d} = \mathbf{o}_B - \mathbf{o}_A$, and sign $s \in \{+1, -1\}$. Every residual derivative reuses `addPointDotGrad` and `addVecDotGrad` already verified in `mate-residuals.ts`.

| # | Mate Kind | Group | Status | Eq Count | Exact Residual Formulation & Jacobian Notes |
| :-: | :--- | :--- | :--- | :---: | :--- |
| 1 | `coincident` | Core 11 | **Built** | 3 | $\mathbf{d}\cdot\hat{\mathbf{u}}_A = 0$ + hemisphere-safe axis alignment $\frac{s\hat{\mathbf{u}}_B \cdot [\hat{\mathbf{x}}_A, \hat{\mathbf{y}}_A]}{\sqrt{\frac{1}{2}(1 + s\hat{\mathbf{u}}_A\cdot\hat{\mathbf{u}}_B)}} = 0$ (leaves 2 trans + 1 rot DOF). |
| 2 | `concentric` | Core 11 | **Built** | 4 | $\mathbf{d}\cdot[\hat{\mathbf{x}}_A, \hat{\mathbf{y}}_A] = 0$ + axis align (2 eqs) (leaves 1 axial trans + 1 axial rot DOF). |
| 3 | `distance` | Core 11 | **Built** | 1 or 3 | Planar: $\mathbf{d}\cdot\hat{\mathbf{u}}_A - d_0 = 0$ (+ optional 2 axis-align eqs); Point-to-point: $\|\mathbf{d}\| - d_0 = 0$. |
| 4 | `angle` | Core 11 | **Built** | 1 or 2 | $\hat{\mathbf{u}}_A \cdot \hat{\mathbf{u}}_B - \cos\theta_0 = 0$ for $\theta_0 \in (0, \pi)$; uses 2-eq hemisphere-safe align at $\theta_0 \in \{0, \pi\}$. |
| 5 | `parallel` | Core 11 | **Built** | 2 | Hemisphere-safe axis alignment (2 eqs). |
| 6 | `perpendicular` | Core 11 | **Built** | 1 | $\hat{\mathbf{u}}_A \cdot \hat{\mathbf{u}}_B = 0$. |
| 7 | `revolute` | Core 11 | **Built** | 5 | `concentric` (4 eqs) + $\mathbf{d}\cdot\hat{\mathbf{u}}_A = 0$ (leaves 1 rot DOF $\theta$). |
| 8 | `slider` | Core 11 | **Built** | 5 | `concentric` (4 eqs) + roll lock $\hat{\mathbf{x}}_B \cdot \hat{\mathbf{y}}_A = 0$ (leaves 1 trans DOF $s$). |
| 9 | `cylindrical` | Core 11 | **Built** | 4 | Identical equations to `concentric`; supports optional coupled `limits` on both axial $s$ and rotation $\theta$. |
| 10 | `rigid` / `lock` | `G-07` | **Built** (`lock` alias M5.2) | 6 | $\log_{SO(3)}(R_{\text{target}}^T R_{fB}) = \mathbf{0}$ (with exact $J_l^{-1}(\pm\boldsymbol{\omega})$) + $\mathbf{o}_B - \mathbf{p}_{\text{target}} = \mathbf{0}$. `lockCurrentOffset: true` captures $T_{\text{offset}} = T_{fA,0}^{-1} T_{fB,0}$ before solving. |
| 11 | `gear_ratio` | Core 11 | **Add M5.2** | 1 | Measure unwrapped rotation angles $\theta_A = \operatorname{unwrap}(\operatorname{atan2}(\hat{\mathbf{x}}_A \cdot \hat{\mathbf{y}}_{C,A}, \hat{\mathbf{x}}_A \cdot \hat{\mathbf{x}}_{C,A}))$ and $\theta_B$ relative to carrier/ground frame $C$. Residual: $r = \theta_B - (\text{ratio}\cdot\theta_A + \phi_0) = 0$. Exact angular Jacobian: $\frac{\partial\theta_k}{\partial\Delta\boldsymbol{\omega}_k} = \hat{\mathbf{u}}_{L,k}^T$ (purely along local rotation axis $\hat{\mathbf{u}}_{L,k}$!). |
| 12 | `cam_follower` | Core 11 | **Add M5.2** | 1 | Cam angle $\theta_c = \operatorname{atan2}(\mathbf{r}_{\perp}\cdot\hat{\mathbf{y}}_A, \mathbf{r}_{\perp}\cdot\hat{\mathbf{x}}_A)$ where $\mathbf{r}_{\perp} = \mathbf{d} - (\mathbf{d}\cdot\hat{\mathbf{u}}_A)\hat{\mathbf{u}}_A$ (vector from cam axis to follower roller center $\mathbf{o}_B$). Evaluate $C^1$ pitch radius $R(\theta_c) = R_{\text{base}} + L(\theta_c) + r_{\text{roller}}$ and derivative $R'(\theta_c) = L'(\theta_c)$. Residual: $r = \|\mathbf{r}_{\perp}\| - R(\theta_c) = 0$. Exact chain-rule Jacobian: $\nabla r = \hat{\mathbf{e}}_r \cdot \delta\mathbf{r}_{\perp} - R'(\theta_c)\,\frac{\hat{\mathbf{e}}_\theta \cdot \delta\mathbf{r}_{\perp}}{\|\mathbf{r}_{\perp}\|}$ where $\hat{\mathbf{e}}_r = \mathbf{r}_{\perp}/\|\mathbf{r}_{\perp}\|$ and $\hat{\mathbf{e}}_\theta = \hat{\mathbf{u}}_A \times \hat{\mathbf{e}}_r$. |
| 13 | `tangent` | `G-07` | **Add M5.2** | 1 | Signed distance between primitives minus target radius sum/difference: (a) **Plane–Sphere:** $\mathbf{d}\cdot\hat{\mathbf{u}}_A - s_t R_B = 0$ ($s_t = \pm 1$); (b) **Plane–Cylinder:** requires axis $\perp$ normal ($\hat{\mathbf{u}}_A \cdot \hat{\mathbf{u}}_B = 0$ as 2nd eq when `alignAxisToPlane: true`) + $\mathbf{d}\cdot\hat{\mathbf{u}}_A - s_t R_B = 0$; (c) **Sphere–Sphere:** $\|\mathbf{d}\| - (R_A \pm R_B) = 0$ (`+` outside, `|R_A - R_B|` inside); (d) **Cylinder–Cylinder (parallel/skew):** closest distance between axes $d_{\text{axis}} - (R_A \pm R_B) = 0$ (for parallel axes: $\|\mathbf{d} - (\mathbf{d}\cdot\hat{\mathbf{u}}_A)\hat{\mathbf{u}}_A\| - (R_A \pm R_B) = 0$); (e) **Cylinder–Sphere:** $\|\mathbf{d} - (\mathbf{d}\cdot\hat{\mathbf{u}}_A)\hat{\mathbf{u}}_A\| - (R_A \pm R_B) = 0$. |
| 14 | `planar` | `G-07` | **Add M5.2** | 3 | Planar joint (3 DOFs: $x, y$ in plane + rotation about normal): $\mathbf{d}\cdot\hat{\mathbf{u}}_A = 0$ + hemisphere-safe axis alignment (2 eqs), explicitly distinct in `A-01` coverage and supporting optional 2D planar limits. |
| 15 | `ball` | `G-07` | **Add M5.2** | 3 | Spherical ball-and-socket joint (3 rotational DOFs free): $\mathbf{r} = \mathbf{o}_B - \mathbf{o}_A = \mathbf{0}$ (3 world-axis point rows; zero angular equations). |
| 16 | `pin_slot` | `G-07` | **Add M5.2** | 4 (+limits) | Pin origin $\mathbf{o}_B$ constrained to slot centerline along $\hat{\mathbf{x}}_A$ through $\mathbf{o}_A$: $\mathbf{d}\cdot\hat{\mathbf{y}}_A = 0$ and $\mathbf{d}\cdot\hat{\mathbf{u}}_A = 0$ (2 linear eqs) + pin axis aligned with slot normal $\hat{\mathbf{u}}_A$ (2 hemisphere-safe angular eqs). Leaves 1 translation $s = \mathbf{d}\cdot\hat{\mathbf{x}}_A$ along slot + 1 pin rotation; optional `slotMinMm <= s <= slotMaxMm` handled by active-set limits. |
| 17 | `limits` | `G-07` | **Add M5.2** | 0 or 1 active | Inequality constraint $v_{\min} \le q(\mathbf{x}) \le v_{\max}$ where $q = \mathbf{d}\cdot\hat{\mathbf{u}}_A$ (`linear`) or $q = \theta_{\text{unwrapped}}(\hat{\mathbf{x}}_A, \hat{\mathbf{x}}_B, \hat{\mathbf{u}}_A)$ (`angular`). Inactive (`0` rows) when strictly inside $(v_{\min}, v_{\max})$; emits equality row $q - v_{\min} = 0$ or $q - v_{\max} = 0$ when active (see §4.1.2). |
| 18 | `rack_pinion` | `G-07` | **Add M5.2** | 1 | Couples pinion A unwrapped angle $\theta_A$ about $\hat{\mathbf{u}}_A$ with rack B linear travel $s_B = \mathbf{d}\cdot\hat{\mathbf{u}}_B$ (relative to carrier/ground): $r = s_B - (R_p \cdot \theta_A + s_0) = 0$. Exact analytic Jacobian combines `addPointDotGrad` on $s_B$ with $-R_p\,\hat{\mathbf{u}}_{L,A}^T$ on $\Delta\boldsymbol{\omega}_A$. |
| 19 | `screw` | `G-07` | **Add M5.2** | 1 | Couples relative axial translation $s = \mathbf{d}\cdot\hat{\mathbf{u}}_A$ with relative unwrapped rotation $\theta_{AB}$ about $\hat{\mathbf{u}}_A$ via helical pitch $p$ and handedness $h \in \{+1, -1\}$: $r = s - \left(h \frac{p}{2\pi}\theta_{AB} + s_0\right) = 0$. Paired with `cylindrical` (4 eqs), total 5 eqs leave exactly 1 coupled helical DOF. |

#### 4.1.2 Projected Active-Set Inequality Handling (`limits`), Multi-Turn Unwrapping & Solver Architecture

1. **Connected-Component Decomposition:**
   - Partition non-grounded bodies into undirected connected components connected by unsuppressed mates (ground bodies act as fixed boundary nodes, not component bridges).
   - Solve each component independently. Benefits: (a) an unrelated conflict in subassembly 1 never corrupts subassembly 2; (b) reduces linear solve cost from $O((6N)^3)$ to $\sum_c O((6N_c)^3)$.
   - For coupled components with $n_{\text{cols}} \ge 24$, mirror `PERF-1a`'s pure-TS sparse `LDL^T` normal-equation factorization (or import `@sjcad/kernel`'s sparse solver if exposed, else self-contained ~120 LOC sparse Cholesky on the symmetric block-6×6 graph).

2. **Exact Multi-Turn Angle Unwrapping (Required for `gear_ratio`, `rack_pinion`, `screw`, `limits`, `M6.3`):**
   - For any mate tracking a joint angle $\theta$, compute wrapped angle $\theta_{\text{wrap}} = \operatorname{atan2}(\hat{\mathbf{x}}_B \cdot \hat{\mathbf{y}}_A, \hat{\mathbf{x}}_B \cdot \hat{\mathbf{x}}_A) \in (-\pi, \pi]$.
   - Given previous unwrapped angle $\theta_{\text{prev}}$ (from `warmStartState` or initialized from `initialPose`):
     $$\theta_{\text{unwrapped}} = \theta_{\text{prev}} + \operatorname{wrap}_{(-\pi, \pi]}(\theta_{\text{wrap}} - \theta_{\text{prev}})$$
   - Inside an LM step, recompute $\theta_{\text{unwrapped}}$ relative to the accepted iterate $\theta_{\text{iter}}$, ensuring continuous multi-turn tracking (e.g., 10 full revolutions = $20\pi$ rad on an M10 screw or 60:1 gear reducer) with zero $\pm\pi$ discontinuities.

3. **Active-Set Strategy for `limits` (Zero-Oscillation KKT Loop):**
   - Maintain active set $\mathcal{A}: \text{mateId} \mapsto \{\text{'min'}, \text{'max'}, \text{null}\}$, seeded from `warmStartState.activeLimits`.
   - **Outer active-set loop** (max `16` passes):
     1. Solve equality system (all equality mates + active limit boundary equalities $q_i - b_i = 0$) via damped LM to `<= 1e-8 mm` / `<= 1e-8 rad`.
     2. **Primal feasibility check:** For every inactive limit mate $i$, compute violation $v_i = \max(v_{\min,i} - q_i, q_i - v_{\max,i})$. If $\max_i v_i > \text{tol}$, activate the **most violated** bound (add to $\mathcal{A}$) and repeat.
     3. **Dual feasibility (Lagrange multiplier) check:** When all limits are primally feasible, estimate multipliers $\boldsymbol{\lambda}$ from the minimum-norm residual / QR projection of active rows against the equality subspace (or check gradient sign when releasing a limit during interactive drag). Drop any active bound whose multiplier pulls *away* from the violated region (strictly wrong sign by $> 10^{-9}$) and re-solve; track visited active-set signatures in a `Set<string>` to guarantee finite termination (zero cycling).

4. **SVD / Column-Pivoted QR Diagnostics (`S-04` Quality Class):**
   - Scale rows to dimensionless units before rank/null-space analysis (`linear` rows divided by characteristic length $L_{\text{char}} = 100\text{ mm}$ or `1 mm` matching twist scaling) so linear (`mm`) and angular (`rad`) singular values are commensurable.
   - Compute full row-space QR with column pivoting on $J^T \in \mathbb{R}^{6N \times m}$ (and Jacobi SVD on the smaller Gram matrix):
     - **Remaining DOF:** $\text{DOF} = 6N_{\text{free}} - \operatorname{rank}(J)$.
     - **Per-body DOF:** From the orthonormal null-space basis $N \in \mathbb{R}^{6N \times d}$ ($J N = 0$), body $k$'s remaining DOF is $\operatorname{rank}(N_{6k : 6k+6, :}) \in \{0..6\}$.
     - **Redundant Mate IDs** (when `converged === true` and $m > \operatorname{rank}(J)$): any mate whose rows are linearly dependent on prior rows (zero pivot in QR of $J^T$, verified by dropping the mate and confirming $\operatorname{rank}(J \setminus \{i\}) = \operatorname{rank}(J)$).
     - **Minimal Conflicting Mate IDs** (when `status === 'conflicting'`): identify mates with non-zero residual, then run deterministic Irreducible Inconsistent Subsystem (IIS) pruning on the conflicting connected component (starting from mates with non-zero projection onto the left null-space of $J$, drop each candidate mate and test whether the remaining set converges; retain only mates essential to the contradiction).

5. **Cam Lift Laws (`cam_follower`, $C^1$-continuous on $[\theta_0, \theta_1]$ with normalized $u = \frac{\theta - \theta_0}{\Delta\theta} \in [0, 1]$, $\Delta L = L_1 - L_0$):**
   - `dwell`: $L(u) = L_0$, $L'(u) = 0$.
   - `constant_velocity`: $L(u) = L_0 + \Delta L \cdot u$, $L'(\theta) = \Delta L / \Delta\theta$.
   - `cycloidal`: $L(u) = L_0 + \Delta L \left(u - \frac{\sin(2\pi u)}{2\pi}\right)$, $L'(\theta) = \frac{\Delta L}{\Delta\theta}(1 - \cos(2\pi u))$ (zero velocity & zero acceleration at both ends!).
   - `modified_sine`: standard 3-zone harmonic/sine blend ($u \in [0, 1/8]$, $[1/8, 7/8]$, $[7/8, 1]$) with $C^2$ continuous velocity and acceleration.

#### 4.1.3 Exact 3-Stage B-Rep Interference Pipeline & Empirical Verification (`A-05`, `P-15`)

**Empirically Verified on `occt-wasm@5.18.6-sjcad.1` (`2026-11-27` Probe 1):**

| Test Case (All using O(1) `occt.located()`) | `occt.distanceBetween()` | `Common(fuzzy=0)` Solids | `Common(fuzzy=0)` Volume (`mm³`) | Analytical Volume (`mm³`) | Rel / Abs Error |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Separated boxes (`10³` mm, `2 mm` gap) | `2.000000` | *(fast-rejected)* | `0` | `0` | Exact (`0`) |
| Tangent planar boxes (`x = 0..10` & `x = 10..20`) | `0.000000` | **`0`** | **`0.0`** | `0` | **`0` false clash** |
| Overlapping boxes (`2 mm` penetration) | `0.000000` | `1` | `199.99999999999994` | `200.0` | `3.0e-16` rel |
| Micro-overlap boxes (`1e-3 mm` penetration) | `0.000000` | `1` | `0.09999999999994458` | `0.1` | `5.5e-13` rel |
| Tangent cylinders (`R = 10`, centers `20 mm` apart) | `3.67e-15` | **`0`** | **`0.0`** | `0` | **`0` false clash** |
| Overlapping cylinders (`R = 10, H = 20`, centers `18 mm`) | `0.000000` | `1` | `234.9036275104075` | `234.90362751040692` | **`2.42e-15` rel** |
| Tangent spheres (`R = 10`, centers `20 mm` apart) | `3.67e-15` | **`0`** | **`0.0`** | `0` | **`0` false clash** |
| Arena leak check after `releaseSince(mark)` | — | — | — | — | **`shapeCount === 0`** |

**Algorithm (`checkAssemblyInterference`):**
1. **Stage 1 — Pure-TS World AABB Broad-Phase (`O(N log N + K)`):**
   - For each unique active `PartDefinitionId`, query `kernel.getBoundingBox(protoId)` once (`O(uniqueParts)`).
   - For each active leaf instance $i$, compute its exact world AABB by transforming the 8 local AABB corners through `worldTransform` in pure TypeScript (zero WASM calls; `< 0.3 ms` for 500 parts). Inflate each AABB by `pad = Math.max(clearanceLimitMm, brepTol) * 0.5 + 1e-6`.
   - Sort instances by `aabb.min[0]` and execute **X-axis Sweep-and-Prune (SAP)**, checking Y and Z interval overlap for active pairs; emit sorted canonical `(idxA < idxB)` candidate pairs passing optional `pairFilter`.
2. **Stage 2 — Lazy O(1) `locateShape()` + Exact `getMinimumDistance()` Fast-Reject:**
   - Allocate `kernel.locateShape(protoId, worldMatrix3x4)` **only** for instances that appear in `>= 1` candidate pair, stored in a handle-tracked `Map<string, ShapeId>` released in a `finally` block (`P-13 = 0` on both normal & throw paths).
   - Call `d = kernel.getMinimumDistance(locA, locB)`:
     - If `d > clearanceLimitMm` (and `d > brepTol`) -> `'clear'` (do NOT record in `pairs` unless `includeClearPairs: true`; update `minClearanceMm`).
     - If `d > brepTol` and `d <= clearanceLimitMm` -> `'clearance_violation'` (skip expensive `Common` boolean!).
3. **Stage 3 — Exact `measureOverlapVolume()` (`d <= brepTol`):**
   - Call `kernel.measureOverlapVolume(locA, locB, volThreshold)`:
     - Inside `OcctWasmBRepKernel.measureOverlapVolume`:
       - Bracket with `const mark = this.#occt.checkpoint(); try { ... } finally { this.#occt.releaseSince(mark); }`.
       - Invoke `this.#occt.booleanOp(BooleanOp.Common, [a], [b], { fuzzyValue: 0 })` (note: `hashUpperBound: 0` disables history and omits `ShapeUpgrade_UnifySameDomain`!).
       - Check `const solids = this.#occt.subShapeCount(evo.result, 'solid');`. If `solids === 0`, immediately return `{ hasOverlap: false, volumeMm3: 0, centroidMm: null, boundingBoxMm: null }` (never call `getCenterOfMass` on an empty compound!).
       - Otherwise compute `vol = this.#occt.getVolume(evo.result)`. If `vol > volumeThresholdMm3`, return `{ hasOverlap: true, volumeMm3: vol, centroidMm, boundingBoxMm }`; else return `{ hasOverlap: false, volumeMm3: 0, ... }`.
   - Classify: `hasOverlap ? 'interference' : 'tangent_contact'`.

**`P-15 <= 10 s` Capacity Budget on 500-Part Voron-Class Assembly:**
- Broad-phase SAP on 500 instances: **`~0.5 ms`** (pure TS).
- Candidate touching/nearby pairs on a 500-part Voron fixture: ~`60–150` pairs (most of the `124,750` pairs are culled by AABB SAP).
- Lazy `locateShape`: `~0.01 ms`/instance -> `< 5 ms`.
- `distanceBetween` on `~100` pairs: `~0.5–2 ms`/pair -> `~0.1–0.2 s`.
- `measureOverlapVolume` on `~20–60` contacting/clashing pairs: `~5–20 ms`/pair -> `~0.2–1.2 s`.
- **Projected total for 500-part assembly:** **`~0.5–1.5 s`**, leaving **`6×–20×` headroom** below `P-15 <= 10 s`. *(Exact 500-part wall-clock measurement on desktop is `Unverified — needs spike` until `M5.2` runs `P-15`.)*

---

### 4.2 Pillar 2 — M5.3 Sheet Metal, Exact Orthographic HLR 2D Projections & Industrial Machinery Toolkits

#### 4.2.1 Sheet Metal Mathematics, K-Factor Presets & Dual 3D/2D Construction (`U-07`, `MG-1`)

**Exact Neutral-Axis Bend Formulas (All angles in canonical `rad`, lengths in `mm`):**
Given sheet thickness $t > 0$, inside bend radius $R_i > 0$, bend angle $\theta \in (0, \pi]$ (deflection from flat; e.g. $90^\circ = \pi/2$, closed hem $= \pi$), and neutral-axis K-factor $K \in (0, 1)$:
- **Neutral Axis Radius:**
  $$R_n = R_i + K \cdot t$$
- **Bend Allowance (`BA`)** (arc length along neutral axis):
  $$BA = \theta \cdot (R_i + K \cdot t)$$
- **Outside Setback (`OSSB`)** (for $\theta \in (0, \pi)$, distance from virtual sharp intersection of outer faces to bend tangent line):
  $$OSSB = \tan\!\left(\frac{\theta}{2}\right) \cdot (R_i + t)$$
- **Inside Setback (`ISSB`):**
  $$ISSB = \tan\!\left(\frac{\theta}{2}\right) \cdot R_i$$
- **Bend Deduction (`BD`):**
  $$BD = 2 \cdot OSSB - BA = 2\tan\!\left(\frac{\theta}{2}\right)(R_i + t) - \theta(R_i + K t)$$
- **Exact Developed Flat Length** for two flange legs measured to outside mold lines $L_1, L_2$ (for $\theta \in (0, \pi)$):
  $$L_{\text{flat}} = L_1 + L_2 - BD = (L_1 - OSSB) + (L_2 - OSSB) + BA$$
- **Inverse Conversions** (when user overrides `bend_allowance` or `bend_deduction` directly):
  - From explicit `BA`: $K_{\text{eff}} = \frac{BA/\theta - R_i}{t}$, $BD = 2\cdot OSSB - BA$.
  - From explicit `BD`: $BA = 2\cdot OSSB - BD$, $K_{\text{eff}} = \frac{BA/\theta - R_i}{t}$.
- **Hem Formulas ($\theta = \pi$):**
  - **Open hem** (gap $g > 0$, $R_i = g/2$): $BA_{\text{open}} = \pi (g/2 + K t)$, flat add beyond base tangent $= BA_{\text{open}} + L_{\text{return}}$.
  - **Closed hem** ($g = 0$, $R_i \to 0$): standard shop allowance $BA_{\text{closed}} = \pi \cdot K_{\text{closed}} \cdot t$ (default $K_{\text{closed}} = 0.33$, or user-specified $BA_{\text{closed}}$, matching SolidWorks/Machinery's Handbook closed-hem convention).
  - **Teardrop hem** (inside radius $R_i$, bend sweep $\theta > \pi$, e.g. $195^\circ$): $BA = \theta(R_i + K t)$.
  - **Rolled hem** (inside radius $R_i$, roll sweep $\theta \in (\pi, 1.75\pi]$): $BA = \theta(R_i + K t)$.

**Standard Material K-Factor Presets (Reference Engineering Defaults — User Overridable):**

| Material Class | Soft ($R_i < t$) | Air-Bend Standard ($t \le R_i \le 2t$) | Large Radius ($R_i > 2t$) | Source Tag |
| :--- | :---: | :---: | :---: | :--- |
| Aluminum 5052-H32 / 6061-O | `0.33` | `0.40` | `0.50` | `[B] Unverified — needs spike` (standard air-bending engineering reference; exact shop press-brake tooling values vary) |
| Mild / Cold-Rolled Steel (1018 / A36) | `0.35` | `0.42` | `0.50` | `[B] Unverified — needs spike` |
| Stainless Steel 304 / 316 | `0.38` | `0.45` | `0.50` | `[B] Unverified — needs spike` |
| Brass / Copper (C260 / C110) | `0.33` | `0.40` | `0.50` | `[B] Unverified — needs spike` |

**Dual 3D Bent Solid + 2D Flat Pattern Construction Algorithm (Bend-Tree Traversal):**
1. **Validate Bend Tree:** Root node is `'base'` (`basePolygon` CCW). Each `EdgeFlange` and `Hem` attaches to an edge of `'base'` or an upstream flange. Reject cyclic parent references, invalid edge indices, $R_i \le 0$, $t \le 0$, or flange flat leg length $\le 0$ (`lengthMm - OSSB < 0`).
2. **Flange Position Mode Offset Adjustment** (exact SolidWorks / Fusion semantics):
   - `'material_inside'`: outer face of bent flange aligns with parent edge; parent flat web shortens by $R_i + t$ (effective bend tangent sits at $-OSSB$ from edge).
   - `'material_outside'`: inner face of bent flange aligns with parent edge; parent flat web shortens by $R_i$ (adds $t$ to overall outside dimension).
   - `'bend_outside'`: bend begins outside the parent edge; parent flat web retains full length, overall outside dimension grows by $R_i + t$.
3. **2D Flat Pattern Synthesis (Exact Closed-Form Unfolding):**
   - Start from `basePolygon` in 2D XY.
   - Traverse the bend tree in topological order. For each child flange on parent edge $e = (P_0, P_1)$ (outward normal $\hat{\mathbf{n}}_{\text{out}}$):
     - Offset parent edge according to `positionMode` to locate the **bend tangent line 1** (`T1`).
     - Place the **bend centerline** at `T1 + (BA / 2) * n_out` and **bend tangent line 2** (`T2`) at `T1 + BA * n_out`.
     - Extend the flange flat web from `T2` outward by $L_{\text{web}} = L_{\text{leg}} - OSSB$ (applying `startMiterAngleRad` / `endMiterAngleRad` taper for trapezoidal `MG-1` hopper walls!).
     - Cut **bend relief notches** (`rectangular`, `obround`, `tear`) at flange start/end when the flange width is narrower than the parent edge or meets an adjacent bend, and **corner reliefs** (`circular`, `square`, `bend_waist`) at shared vertices where 2 bends meet.
     - Union all flat-web + bend-zone polygons via `@sjcad/interchange` `Polygon2DKernel` (or exact analytical boundary stitch in `@sjcad/kernel` for zero-error `<= 1e-12 mm` vertex coordinates!) and map every `SheetMetalCutoutSpec` into the owning flange's unfolded 2D frame.
   - Emit `Export2DDocument` (`packages/interchange/src/2d/sheet-metal-export.ts`):
     - Layer `'cut'`: closed CCW outer boundary + CW inner hole contours.
     - Layer `'crease'`: open bend centerlines with `{ bendId, direction, angleDeg, insideRadiusMm, kFactor, bendAllowanceMm }` metadata.
     - Layer `'construction'`: bend tangent lines (`T1`, `T2`) + callout annotations (`UP 90.0° R2.0`).
4. **3D Bent B-Rep Solid Synthesis (`BRepKernel` Only):**
   - Extrude base flange face by $+t$ along $+Z$.
   - For each flange in bend-tree order, compute its 3D bend axis (parallel to parent edge, offset to center of curvature of radius $R_i$ on the `'up'`/`'down'` side):
     - Build the cylindrical bend zone by revolving the rectangular sheet cross-section ($R_i$ to $R_i + t$, width = flange edge width) by $\pm\theta$ around the bend axis via `kernel.revolveShape()` (handling tapered/mitered flanges by trimming side planes with `splitShapeWithPlane` / half-space cut).
     - Build the straight bent flange slab by transforming the flange's 2D flat web (with its cutouts already subtracted as holes in the planar face!) into the post-bend 3D frame and extruding by $t$.
     - Boolean-fuse base + bend zones + bent flanges via `kernel.booleanFuse(..., profile.booleanFuzzyToleranceMm)` into a single valid manifold B-Rep solid (`kernel.isValidShape(bentSolidId) === true`) with all temporary handles released (`P-13 = 0`).

---

#### 4.2.2 Empirical Audit of Retained `libTKHLR.a` (`occt.projectEdges`) & Normalization Rules (`D-01`)

**Direct Code & Live Node Probe Audit (`occt-wasm@5.18.6-sjcad.1`, `2026-11-27` Probe 2):**
- **Verified API Signature (`node_modules/occt-wasm/dist/index.d.ts:618`):**
  ```ts
  projectEdges(
    shape: ShapeHandle,
    viewOrigin: Vec3,
    viewDirection: Vec3,
    xAxis?: Vec3,
  ): ProjectionData; // { visibleOutline, visibleSmooth, visibleSharp, hiddenOutline, hiddenSmooth, hiddenSharp }
  ```
- **Verified Coordinate System (`views.js:76-82` + Probe 2):**
  - `viewDirection` is the unit view-plane normal **pointing FROM the scene TOWARD the camera** (i.e. $+Z_{\text{view}}$).
  - `xAxis` is screen-right ($+U$). Screen-up ($+V$) is `viewDirection × xAxis`.
  - Every returned edge lies in the plane $Z = 0$ (`maxAbsZ <= 1.00e-7 mm`).
  - Empty edge buckets return handle **`0`** (`Number(h) === 0`) — MUST check `Number(h) !== 0` before calling `getSubShapes` or `release`.
  - Works directly on **single solids AND `TopoDS_Compound` assemblies** of `located()` instances (`compound projectEdges visibleSharp edges: 16` for 2 located copies of an 8-edge solid).
- **Empirically Measured Accuracy & Latency (40×30×20 mm block + `Ø10 mm` through-hole at `(20,15)` + `R = 3 mm` top & vertical corner fillets):**

| View | `viewDirection` (toward viewer) | `xAxis` (+U) | Wall-Clock Time | Analytical Oracle Checked | Measured Error (`D-01 <= 1e-4 mm`) |
| :--- | :---: | :---: | :---: | :--- | :---: |
| `top` | `(0, 0, +1)` | `(1, 0, 0)` | `11.65 ms` (cold) | Hole `Ø10 @ (20,15)`, Corner arc `R=3 @ (37,27)`, Fillet tangent `x=3` | **`0.0` / `0.0` / `4.44e-16 mm`** |
| `bottom` | `(0, 0, -1)` | `(1, 0, 0)` | `2.24 ms` | Reflected Y `[-30..0]`, hole `@ (20,-15)` | Exact (`<= 1e-15 mm`) |
| `front` | `(0, -1, 0)` | `(1, 0, 0)` | `4.25 ms` | Top fillet arc `R=3 @ (3,17)`, hidden hole outline `x=15` & `x=25` | **`4.44e-16 mm`** |
| `iso` | `normalize(1, 1, 1)` | `normalize(-1, 1, 0)` | `2.84 ms` | Exact `ellipse` (`rMaj=5, rMin=2.886751 = 5/√3`) + `visibleOutline`/`hiddenOutline` | Exact (`<= 1e-14 mm`) |
| Teardown | — | — | — | `k.releaseSince(mark)` | **`shapeCount === 0`** (`P-13`) |

- **4 Mandatory Empirically-Discovered Normalization Rules (Must Be Implemented in `OcctWasmBRepKernel.projectShapeHlr` & `hlr-projection.ts`):**
  1. **Circle `axis.z = ±1` & `xDirection` Orientation Rule:** Probe 2 revealed OCCT emits projected 2D circles/arcs with `cd.axis.z = -1` AND rotated `cd.xDirection` (e.g., `c=[37,27], r=3, axisZ=-1, xDir=[0,-1], first=π, last=3π/2`). Converting to canonical CCW-from-`+U` `Curve2D` (`arc` / `circle`) MUST compute:
     $$\text{sign} = \begin{cases}+1 & \text{if } \text{axis}.z \ge 0 \\ -1 & \text{if } \text{axis}.z < 0\end{cases}, \qquad \theta_{\text{base}} = \operatorname{atan2}(x_{\text{dir}}.y,\; x_{\text{dir}}.x)$$
     $$\text{startAngle} = \theta_{\text{base}} + \text{sign}\cdot\text{first}, \qquad \text{sweepAngle} = \text{sign}\cdot(\text{last} - \text{first})$$
     If $|\text{sweepAngle}| \ge 2\pi - 10^{-7}$, emit `{ kind: 'circle', center, radius }`; else emit `{ kind: 'arc', center, radius, startAngle, sweepAngle }`.
  2. **Edge-On Degree-1 B-Spline Line Folding:** Probe 2 revealed that circular arcs viewed edge-on project as degree-1, 15-pole collinear `bspline` curves (`deg=1, nPoles=15`). Whenever `cd.kind === 'bspline'`, `degree === 1`, and all poles lie within `<= 1e-7 mm` of the line segment $(P_{\text{start}}, P_{\text{end}})$, fold into a single exact `{ kind: 'line', start, end }`.
  3. **Exact Rational Quadratic NURBS Conversion for Isometric Ellipses:** Probe 2 confirmed `iso` views emit exact `cd.kind === 'ellipse'` edges. Because `Export2DDocument` `Curve2D` supports rational `bspline` (`weights`) natively (and `dxf-exporter.ts` writes valid `AC1015` rational `SPLINE` / `AC1009` biarcs), convert each elliptic arc (subdivided into spans $\Delta\phi \le \pi/2$) into an **exact degree-2 rational B-spline** using standard conic-arc weight $w_1 = \cos(\Delta\phi / 2)$ and tangent-intersection middle pole $P_1$ — **exact `0.0 mm` mathematical error** across DXF and SVG!
  4. **2D Visibility-Precedence Deduplication:** Probe 2 revealed that OCCT emits back-face edges in `hiddenSharp` directly coincident with front-face edges in `visibleSharp` (e.g., top view bottom outline & bottom hole circle at exact same `(x, y)`). Sort categories in strict precedence order:
     `visibleSharp` > `visibleOutline` > `visibleSmooth` > `hiddenSharp` > `hiddenOutline` > `hiddenSmooth`.
     Suppress any lower-precedence curve whose geometry is coincident with an already-accepted curve (identical quantized segment/arc/circle signature within `dedupToleranceMm = 1e-5 mm`, including reversed endpoints and sub-interval containment on collinear segments).

- **Standard Multi-View Sheet Layout (`third-angle` ASME Y14.5 default & `first-angle` ISO 128-30):**
  - Standard 6 orthographic + `iso` basis definitions (canonical Z-up CAD):
    - `front`: `dir = (0, -1, 0)`, `xAxis = (1, 0, 0)` (maps $+X \to +U$, $+Z \to +V$)
    - `back`: `dir = (0, +1, 0)`, `xAxis = (-1, 0, 0)`
    - `top`: `dir = (0, 0, +1)`, `xAxis = (1, 0, 0)` (maps $+X \to +U$, $+Y \to +V$)
    - `bottom`: `dir = (0, 0, -1)`, `xAxis = (1, 0, 0)`
    - `right`: `dir = (+1, 0, 0)`, `xAxis = (0, 1, 0)` (maps $+Y \to +U$, $+Z \to +V$)
    - `left`: `dir = (-1, 0, 0)`, `xAxis = (0, -1, 0)`
    - `iso`: `dir = normalize(1, 1, 1)`, `xAxis = normalize(-1, 1, 0)`
  - **Third-Angle Layout** (projected coordinates aligned strictly at 1:1 mm scale with shared horizontal/vertical projection datums):
    - `top` directly **above** `front` (identical $U$ origin so $X$-coordinates align vertically to `0.0 mm`!).
    - `bottom` directly **below** `front` (identical $U$ origin).
    - `right` directly **right** of `front` (identical $V$ origin so $Z$-coordinates align horizontally to `0.0 mm`!).
    - `left` directly **left** of `front` (identical $V$ origin); `back` to the right of `right` (or left of `left`).
    - `iso` in the upper-right quadrant clear of `top` and `right` bounds by `viewSpacingMm`.
  - **First-Angle Layout (ISO 128-30):** swaps `top` below `front`, `bottom` above `front`, `right` left of `front`, `left` right of `front`.
  - **Semantic `Export2DDocument` Layer Mapping:**
    - `visibleSharp` + `visibleOutline` -> `'cut'` (solid dark `#000000` / DXF `CUT` ACI 7 — true 1:1 outer/visible lines).
    - `visibleSmooth` -> `'score'` (tangent/fillet transition lines `#0000FF` / DXF `SCORE` ACI 5).
    - `hiddenSharp` + `hiddenOutline` + `hiddenSmooth` -> `'construction'` (or named `'HIDDEN'` layer on `'construction'` operation so hidden lines never cut on a laser while staying visible in CAD/DXF!).
    - View labels (`FRONT`, `TOP`, `RIGHT`, `ISO`, `1:1 mm — THIRD ANGLE`) -> `annotations` on `'construction'`.

---

#### 4.2.3 Standard Machinery Library & Tier-1 Bridgeport DRO / CNC Setup Package (`OR-04`, `MG-3`)

1. **ISO Metric Fasteners (`packages/kernel/src/machinery/fasteners.ts`, `M3`–`M24`):**
   - Reuses `ISO_METRIC_THREADS` (`packages/kernel/src/features/hole-thread-builder.ts`) for exact $d, p, d_2, d_1$.
   - Nominal dimensional tables (public ISO 4017 / 4762 / 4032 / 7089 nominal envelopes; note per `OWNER-INPUTS.md` §4: commit only nominal envelope parameters, never copyrighted standard text or tolerance tables; full tolerance-grade sub-tables remain `Unverified — needs spike` until standards purchased):
     - **ISO 4017 Hex Bolt** (`M3`–`M24`): across-flats $s$ (`5.5, 7, 8, 10, 13, 16, 18, 24, 30, 36 mm`), head height $k$ (`2.0, 2.8, 3.5, 4.0, 5.3, 6.4, 7.5, 10.0, 12.5, 15.0 mm`), hexagonal prism via 6-vertex regular polygon extruded along $+Z$ + cylindrical shank along $-Z$ (with optional `createThreadGrooveShape` when `threadMode === 'modeled'`).
     - **ISO 4762 Socket Head Cap Screw (SHCS)** (`M3`–`M24`): head diameter $d_k$ (`5.5, 7.0, 8.5, 10.0, 13.0, 16.0, 18.0, 24.0, 30.0, 36.0 mm`), head height $k = d$, hex socket across-flats $s$ (`2.5, 3, 4, 5, 6, 8, 10, 14, 17, 19 mm`) cut into head top + shank.
     - **ISO 4032 Hex Nut** (`M3`–`M24`): across-flats $s$, nut thickness $m$ (`2.4, 3.2, 4.7, 5.2, 6.8, 8.4, 10.8, 14.8, 18.0, 21.5 mm`), through bore at `tapDrillDiameterMm` (plus optional modeled internal thread).
     - **ISO 7089 Plain Washer** (`M3`–`M24`): ID $d_1$, OD $d_2$, thickness $h$ (`M3: 3.2×7×0.5`, `M4: 4.3×9×0.8`, `M5: 5.3×10×1.0`, `M6: 6.4×12×1.6`, `M8: 8.4×16×1.6`, `M10: 10.5×20×2.0`, `M12: 13.0×24×2.5`, `M16: 17.0×30×3.0`, `M20: 21.0×37×3.0`, `M24: 25.0×44×4.0 mm`).

2. **Deep-Groove Ball Bearings (`packages/kernel/src/machinery/bearings.ts`, ISO 15 Nominal Boundary Dimensions):**
   - Covers common industrial reducer (`MG-2`) & robotics/3D-printer (`MG-5`) sizes:
     - Miniature/6000: `608` (`8×22×7`), `6000` (`10×26×8`), `6001` (`12×28×8`), `6002` (`15×32×9`), `6003` (`17×35×10`), `6004` (`20×42×12`), `6005` (`25×47×12`).
     - Light 6200: `6200` (`10×30×9`), `6201` (`12×32×10`), `6202` (`15×35×11`), `6203` (`17×40×12`), `6204` (`20×47×14`), `6205` (`25×52×15`), `6206` (`30×62×16`).
     - Medium 6300: `6300` (`10×35×11`), `6301` (`12×37×12`), `6302` (`15×42×13`), `6303` (`17×47×14`), `6304` (`20×52×15`), `6305` (`25×62×17`).
   - Built via revolved cross-section (`revolveShape` `2π` around `+Z`) producing exact bore $d$, OD $D$, width $B$, chamfered shoulders, and recessed raceway groove (plus optional `with_balls` circular ball array in a compound). Internal raceway osculation radii & dynamic load ratings $C/C_0$ are vendor-specific (`Unverified — needs spike` if bearing life calculation is ever requested).

3. **Structural Profiles (`packages/kernel/src/machinery/structural-profiles.ts`):**
   - Closed 2D sketch profile (`SketchProfileRegion`) extruded along $+Z$ by `lengthMm` via `createPlanarFaceFromProfile` + `extrudeShape`:
     - `l_angle`: L-section polygon with optional root fillet arc.
     - `c_channel`: U/C-section polygon.
     - `rect_tube`: rounded outer rectangle with inner hole loop (`wallThicknessMm`).
     - `t_slot` (`2020`, `2040`, `4040`): canonical metric 20 mm-grid aluminum extrusion profile with 6 mm slot opening (`2020`/`2040`) or 8 mm slot opening (`4040`), undercut T-slot cavities, and center bore (`Ø5 mm` on 2020/2040 for M5 tap, `Ø8 mm` / `Ø10 mm` on 4040) — directly compatible with `MG-5` Voron frame geometry!

4. **Complete Tier-1 CNC & Bridgeport Series I DRO Setup Package (`packages/interchange/src/3d/setup-package.ts`, `OR-04`, `MG-3`):**
   - Extends `setup-sheet.ts` (already built in Wave 1 Track B!) without duplicating it:
     1. Auto-extracts `HoleDroMetadata` from `holeFeatures` via `extractHoleDroMetadata()` (`@sjcad/kernel`) and feeds `createManufacturingSetupSheet()` -> `buildBridgeportDroTable()` (unidirectional `+Y` row buckets, `+X` monotonic within row to eliminate Bridgeport Series I leadscrew backlash; dual `mm` and `in` coordinates; **strict zero G-code token enforcement** in `manual-knee-mill-dro` mode).
     2. Exports `shapeId` via `exportStepWithCaxIf()` (`AP242` + CAx-IF GVP v4.6 validation properties, deterministic `K-08`).
     3. Generates optional 1:1 orthographic multi-view HLR drawing via `generateMultiViewHlrDrawing()` -> `exportToDxf()` (`AC1015`) + `exportToSvg()`.
     4. Emits a deterministic, timestamp-free `MachiningSetupPackage` object containing all 5 shop artifacts (`*.step`, `*-setup-sheet.json`, `*-setup-sheet.md`, `*-drawing.dxf`, `*-drawing.svg`) ready for download/ZIP bundling in the workbench UI.

---

## 5. Golden Verification Strategy

All tests run headless in Vitest (zero skipped tests, zero weakened tolerances, strict `P-13`: `kernel.getActiveShapeCount() === 0 && kernel.getWasmShapeCount() === 0` after every test):

| Gate / Golden | Test Oracle & Exact Pass Criteria |
| :--- | :--- |
| **`A-01` (19 Mates Coverage)** | Programmatic capability audit verifying every one of the **19** `MUST-MATCH` mate kinds (`11` core + `8` `G-07`) has: (a) residual + analytic Jacobian verified against `verifyJacobianSE3` (`maxAbsError <= 1e-5`), (b) unit convergence test to `<= 1e-6 mm` / `<= 1e-6 rad`, and (c) exact expected remaining DOF count. |
| **`A-02` (`SE(3)` Residual)** | Closed 4-bar linkage, two-stage gear reducer (`MG-2` core: input shaft -> pinion -> intermediate gear/pinion -> output gear + housing bearings + fasteners), multi-turn screw (`5` turns = `10π rad`, pitch `2 mm` -> axial travel `10.000000 mm`), rack-and-pinion (`R_p = 15 mm`, $\theta = \pi/2$ -> $s = 23.561945\text{ mm}$), cycloidal cam-follower lift table (`0..360°` at `15°` steps, lift error `<= 1e-6 mm`), active-set `limits` clamping (`revolute` `[0, π/2]`, `slider` `[0, 50 mm]`, `pin_slot` `[0, 30 mm]`), plus 10 seeded conflicting/redundant fault fixtures asserting exact `minimalConflictingMateIds` and `redundantMateIds`. |
| **`A-05` (Exact Interference)** | Analytical pairs: (1) overlapping boxes (`200.0 mm³` & `0.1 mm³`), (2) overlapping cylinders (`234.90362751 mm³`), (3) **zero false clashes** on planar-tangent boxes, cylinder-tangent cylinders, sphere-tangent spheres, and mating involute/cylindrical pitch contacts (`status === 'tangent_contact'`, `overlapVolumeMm3 === 0`), (4) clearance violation (`0.05 mm` gap under `0.20 mm` clearance limit -> `status === 'clearance_violation'`, `exactBooleanEvaluations === 0`). Assert `|V - V_exact| <= 1e-5 mm³` (and rel `<= 1e-6`) + `P-13 = 0`. |
| **`P-15` (500-Part Bench)** | Run `checkAssemblyInterference()` on Wave 4's 500-part Voron-class fixture (`buildVoronClassAssemblyFixture(kernel, 500)`) with 2 seeded clashes (`> 10 mm³` each) and 10 tangent contacts: assert `1 warm-up + 5 measured runs` median **`<= 10,000 ms`** on desktop, exact detection of both seeded clashes, `0` false clashes on tangent contacts, and `P-13 = 0`. |
| **`U-07` (Sheet Metal Flat Length)** | Analytical oracle across 12 bend configurations (angles `30°/45°/60°/90°/120°/135°`, `K ∈ {0.33, 0.40, 0.44, 0.50}`, `t ∈ {0.8, 1.5, 2.0, 3.0 mm}`, `R_i ∈ {0.5t, 1t, 2t}`, open & closed hems, `BA`/`BD` direct overrides): assert `|L_flat - (L_1 + L_2 - BD)| <= 1e-6 mm` (expected `<= 1e-12 mm`), 3D bent solid `isValidShape === true`, flat pattern DXF/SVG `K-08` byte-identical across 3 runs, and **`MG-1` Sheet-Metal Hopper** (4 trapezoid walls + top bolt flange + 8 bolt holes + corner reliefs -> valid 3D solid + valid closed flat-pattern DXF). |
| **`D-01` (Orthographic HLR)** | Known 3D solid (`40×30×20 mm` block + `Ø10 mm` through-hole at `(20,15)` + `R=3 mm` top & corner fillets) projected to 6 orthographic + `iso` views (`third-angle` & `first-angle`): assert outer bounds, hole circle center/radius, fillet arc center/radius, and hidden hole outline positions all match analytical 3D projections within **`<= 1e-4 mm`** (empirically `<= 1e-14 mm`), zero duplicate coincident hidden edges under visible edges, valid `AC1015` DXF & 1:1 `mm` SVG, `K-08` byte-identical, and `P-13 = 0`. |
| **`OR-04` / `MG-3` (Machinery & Setup Package)** | Verify all 4 ISO fastener kinds (`M3`–`M24`), ISO 15 bearings (`608`, `6001`, `6204`, `6305`), and all 4 structural profiles (`L`, `C`, `rect_tube`, `2020`/`4040` T-slot) produce `isValidShape === true` solids matching analytical bounding box & volume within `<= 1e-5` rel. Build complete **`MG-3` Bridgeport Knee-Mill Fixture Plate** (10 tapped/reamed/counterbored holes) -> `buildMachiningSetupPackage()` -> verify valid AP242 STEP + CAx-IF GVP (`<= 1e-6`), unidirectional DRO table (`0` G-code tokens), and 1:1 HLR DXF/SVG (`D-01 <= 1e-4 mm`). |

---

## 6. Risks, Unknowns & Proposed ADR 015 Outline for Adams

### 6.1 Risks & Honest Unknowns (`Unverified — needs spike`)
1. **`P-15` Exact 500-Part Desktop Latency (`Unverified — needs spike`):** Probe 1 verified single-pair `distanceBetween` & `Common(fuzzy=0)` accuracy and `500× getBoundingBox = 6.3 ms`, but total wall-clock latency on the 500-part Voron fixture depends on how many contact/overlapping pairs exist in `buildVoronClassAssemblyFixture`. Mitigated by X-axis SAP broad-phase + lazy `locateShape` + `distanceBetween` fast-reject; measure in `M5.2` `bench-perf` before closing Wave 5.
2. **Sheet-Metal Bend-Zone Boolean Coplanar Seam Sensitivity (`Unverified — needs spike`):** Fusing a revolved cylindrical bend zone directly onto adjacent planar flange slabs with tangent shared faces can occasionally trigger OCCT BOP coplanar edge slivers when `fuzzyValue = 0`. Mitigated by passing `profile.booleanFuzzyToleranceMm` (`1e-4 mm` machining) to `booleanFuse`, verifying `isValidShape === true`, and adding a `1e-4 mm` overlap / clean face-sew fallback if a multi-flange miter bend fails solid fuse.
3. **Standard K-Factor & Fastener Tolerance Tables (`Unverified — needs spike`):** Nominal ISO 4017/4762/4032/7089 & ISO 15 boundary dimensions and general air-bending K-factors (`0.33–0.50`) are standard public engineering figures, NOT licensed ISO tolerance-grade sheets or shop-specific press-brake die tables. Per `OWNER-INPUTS.md` §4, commit only nominal envelope math and always allow explicit user override (`K`, `BA`, `BD`, custom dimensions).
4. **Isometric Ellipse & Complex B-Spline HLR Deduplication:** On curved organic surfaces (e.g., swept splines), OCCT HLR may split a projected edge into multiple partial B-spline segments. Deduplication MUST compare sampled arc-length midpoints + endpoints (`3–5` interior points) for non-analytic B-splines so partial hidden segments aren't falsely dropped or duplicated.
5. **Main-Thread `P-18` JS Bundle Budget (`<= 0.500 MB`, currently `0.456 MB` = `44 KB` headroom):** Every new Wave 5 headless module (`M5.2` mates/interference, `M5.3` sheet metal/HLR/machinery) MUST stay strictly inside the Web Worker (`cad.worker.ts`) and NEVER be imported at runtime into main-thread `packages/app/src/{main,ui,viewport}/**` (enforced by ADR 014's Single-Side Worker Import Guard). Coordinate closely with Hamilton (`@hamilton`) on `P-18` JS budget before adding Wave 5 UI panels!

### 6.2 Proposed ADR 015 Outline (Ready for `@adams`)

- **Title:** *ADR 015: Wave 5 Architecture — `M5.2` Full 19-Mate Active-Set `SE(3)` Solver & Exact B-Rep Interference, `M5.3` Parametric Sheet Metal, Analytic `libTKHLR.a` 2D Projections & Industrial Machinery Toolkits*
- **Pre-Wave 5 Seam Prep PR (`chore/wave-5-seam-prep`, ~150 LOC, merged before Wave 5 builders branch):**
  1. Add 3 strictly additive `BRepKernel` / `OcctWasmBRepKernel` methods: `getMinimumDistance`, `measureOverlapVolume`, `projectShapeHlr` (with `P-13 = 0` checkpoint/releaseSince & 3 unit tests).
  2. Add optional `mates?: readonly AssemblyMateConstraint[]` seam hook (or keep mate types in `packages/assembly/src/mate-schema.ts` owned by Track A) and export subpath `"./sheet-metal"` / `"./machinery"` placeholders if needed.
- **Recommended Pairwise-Disjoint Wave 5 Track Split (`∩ = ∅`):**
  - **Track A (`M5.2-MATES-INTERFERENCE`):** Sole owner of `packages/assembly/src/**` & `packages/assembly/tests/**` (all 19 `A-01` mates, active-set `limits`, warm-start multi-turn unwrapping, SVD/QR conflict/redundant diagnostics, 3-stage SAP + exact B-Rep interference `A-05`/`P-15`, `MG-2` core gear-reducer mate/clash verification).
  - **Track B (`M5.3-SHEETMETAL-HLR-MACHINERY`):** Sole owner of `packages/kernel/src/sheet-metal/**`, `packages/kernel/src/machinery/**`, `packages/interchange/src/2d/{hlr-projection,sheet-metal-export}.ts`, and `packages/interchange/src/3d/setup-package.ts` (sheet metal `U-07`/`MG-1`, analytic HLR 2D multi-view `D-01`, ISO fasteners/bearings/structural profiles, Bridgeport DRO setup package `OR-04`/`MG-3`). *(Note: Adams may split Track B into Track B1 `M5.3-SHEETMETAL-MACHINERY` under `packages/kernel/src/{sheet-metal,machinery}/**` and Track B2 `M5.3-HLR-SETUP-PKG` under `packages/interchange/src/**` if context sizing exceeds 60%.)*
  - **Track C (`W5-UI`):** Sole owner of `packages/app/src/**` & `packages/app/handson/**` (deferred Wave 4 UI: Assembly Tree/BOM/Mates UI + 2D Sketcher Spline/`G2` + widened Extrude/Sweep UI, staying strictly within Hamilton's `P-18` JS budget).
- **Declared Gaps Preserved Unchanged:** `D-02` (full dimensioned drawings with sections/details/title blocks/BOM tables), `X-04` (full semantic STEP PMI), `A-04` (`>= 2,000` parts), `A-09` (rigid-body dynamics).
