# Session Handoff Report — `2026-11-26-wave-3-track-b`

- **Slice ID & Branch:** `M4.1` (`feat/wave-3-track-b`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~48%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** `7e8711b` (`feat(kernel): implement M4.1 NURBS surfacing, U-01/U-02 analysis & 2D sketch splines + G2`) + handoff commit on `feat/wave-3-track-b`
- **North Star Alignment Check:** `PASS` (canonical IEEE-754 `mm`, right-handed Z-up, all 3 precision profiles `horology`/`machining`/`leather`, 100% headless separation, `occt-wasm` strictly confined to `packages/kernel/src/adapter/occt-wasm-kernel.ts`, zero DOM/Three.js/browser-storage imports, zero new npm dependencies)

---

## 1. Completed Deliverables

### Strictly Additive B-Rep Kernel Port & OCCT Adapter (`@sjcad/kernel`)
- **`packages/kernel/src/port/brep-kernel.ts`** (strictly additive types & methods; zero changes to existing signatures):
  - Added surfacing contracts: `SurfaceKind`, `NurbsCurveSpec`, `NurbsSurfaceSpec`, `SurfaceFrame3D`, `ExactSurfaceGeometry`, `SurfaceUVBounds`, `SurfaceCurvatureSample`, `PointFaceClassification`, `FillSurfaceContinuity`, `FillSurfaceBoundarySpec`, `FillSurfaceParams`, `InterpolatedCurveOptions`, `OpenLoftOptions`, `OpenSweepOptions`, `SewShapesOptions`.
  - Added 26 surfacing & surface-query methods to `BRepKernel`: `createNurbsEdgeShape`, `createBezierEdgeShape`, `createInterpolatedCurveShape`, `createWireFromEdgesShape`, `getEdgeNurbsData`, `createNurbsSurfaceShape`, `createBSplineSurfaceShape`, `loftWiresShape`, `sweepWireShape`, `fillSurfaceShape`, `makeFaceOnSurfaceShape`, `createEdgeOnSurfaceShape`, `addFaceHolesShape`, `removeFaceHolesShape`, `offsetOpenFaceShape`, `thickenShape`, `sewShapes`, `splitFaceShape`, `getFaceSurfaceData`, `getFaceSurfaceCurvature`, `getFaceSurfaceNormal`, `getFacePointOnSurface`, `getFaceUvBounds`, `getFaceUvFromPoint`, `projectPointOnFace`, `classifyFacePoint`.
- **`packages/kernel/src/adapter/occt-wasm-kernel.ts`** (strictly additive methods only; `#edgeAdjacencyCache`, `#surfaceFlagsCache`, `#runBooleanWithSimplifyFallback`, `releaseShape`, `dispose`, and all existing hot paths untouched):
  - Implemented all 26 additive methods strictly on verified `occt-wasm@5.18.1` bindings with `checkpoint()`/`releaseSince()` and `try/finally` handle cleanup (`P-13` `0` leaks).
  - Implemented algebraic self-healing curvature decoding (`#decodeCurvatureSample`) to repair an empirically discovered `occt-wasm@5.18.1` field permutation in `occt.surfaceCurvature()` (see §3).

### Pure-TS Headless Surfacing & Analysis Core (`packages/kernel/src/surfacing/**`)
- **`packages/kernel/src/surfacing/nurbs-eval.ts`**: Pure-TS rational & non-rational Cox-de Boor NURBS curve and tensor-product surface evaluator (`D0`, `D1`, `D2`, unit normal, first & second fundamental forms `E,F,G,L,M,N`, Gaussian/mean/principal curvatures, orthonormal principal directions, directional normal curvature), closest-point Gauss-Newton UV projection (`projectPointToNurbsSurfaceUV`), mesh UV reconstruction (`reconstructMeshUVs`), global B-spline interpolation (`interpolateNurbsCurve3D`), Boehm knot insertion, Bezier-extraction degree elevation, curve unification (`unifyNurbsCurves`), and exact `G1`/`G2` boundary extension (`extendNurbsCurveBoundary`, `extendNurbsSurfaceBoundary`).
- **`packages/kernel/src/surfacing/surface-builders.ts`**: `createRuledSurface`, `createLoftedSurface`, `createSweptSurface` (1-rail & 2-rail `SweepMode.Auxiliary`), `createFillSurface`, `createBoundarySurface`, pure-TS **Gordon `NetworkSrf`** (`createNetworkSurface`, exact Boolean sum $S = L_U + L_V - T$ with intersection compatibility verification), `offsetSurface`, `knitSurfaces`, `thickenSurface`, and explicitly composed `trimSurface` (`split` & `innerLoop`), `untrimSurface` (`fullSurface` & `removeHoles`), and `extendSurface` (`uMin|uMax|vMin|vMax`, `G1|G2`).
- **`packages/kernel/src/surfacing/continuity.ts`**: **`U-01`** patch continuity checker (`checkNurbsPatchContinuity` & `checkPatchContinuity`) measuring `G0` position gap (`<= profile.brepToleranceMm`), `G1` normal angle deviation (`<= 0.05 deg`, computed via full-precision `atan2(||nA × nB||, nA · nB)`), and `G2` relative directional normal-curvature jump (`<= 1%`) with structured per-sample and worst-sample diagnostics.
- **`packages/kernel/src/surfacing/surface-analysis.ts`**: **`U-02`** all 5 headless surface analysis tools:
  1. `computeZebraAnalysis` / `computeZebraAnalysisOnMesh` (reflection stripe intensities & binary bands),
  2. `computeCurvatureMap` / `computeNurbsCurvatureMap` (Gaussian `K`, Mean `H`, principal `kMin`/`kMax` + stats),
  3. `computeCurveCurvatureComb` / `computeEdgeCurvatureComb` / `computeSketchSplineCurvatureComb` (3D NURBS/edge & 2D sketch spline curvature combs with inflection count),
  4. `computeDraftAngleMap` (**`OR-03`** pull-direction signed draft angle, `'positive' | 'neutral' | 'undercut'` classification, explicit `undercutCount`, `undercutSampleIndices`, `undercutFaceIndices`, `worstUndercutAngleRad`),
  5. `computePointToSurfaceDeviation` / `computeSurfaceToSurfaceDeviation` (`minMm`, `maxMm`, `meanMm`, `rmsMm`, signed/unsigned distances & deviation vectors).
- **`packages/kernel/src/surfacing/index.ts`**: Clean subpath barrel re-exporting all surfacing modules (`packages/kernel/src/index.ts` left untouched for Coordinator close-out).

### 2D Sketch Splines & `G2` Continuity (`S-02` = 21, `S-03` = 100%)
- **`packages/kernel/src/sketch/sketch-spline.ts`** (new file; `sketch-schema.ts` & `sparse-linear-algebra.ts` 100% untouched):
  - Exports additive `SketchSplineEntity` (`'controlPoint'` & `'fitPoint'`, rational & non-rational, open & closed), `SketchG2Constraint`, `M4SketchEntity`, `M4SketchConstraint`, and standalone structural `M4SketchData`.
  - Exports `createControlPointSplinePrimitives`, `createFitPointSplinePrimitives`, `interpolateFitPoints2D`, `resolveSplineBasis2D`, `evaluateSketchSpline2D` (exact `D0`/`D1`/`D2` & signed curvature $\kappa(t)$), `discretizeSketchSpline2D` (adaptive sagitta subdivision), and `closestParamOnSketchSpline2D`.
- **`packages/kernel/src/sketch/profile-extractor.ts`**: Contravariantly widened `extractSketchProfiles` to `readonly M4SketchEntity[]` with adaptive spline discretization into watertight elementary segments.
- **`packages/kernel/src/sketch/sketch-modify.ts`**: Contravariantly widened `SketchModifyResult` and all modify ops to `M4SketchData` (100% backward-compatible with `ExtendedSketchData`), adding full spline support for `mirrorSketchEntities`, `linearPatternSketchEntities`, `circularPatternSketchEntities`, `offsetSketchEntities` (with curvature-collapse detection), `trimSketchEntity`, and `extendSketchEntity`.
- **`packages/kernel/src/sketch/solver/{sketch-solver,constraints,dogleg-solver}.ts`**: Widened solver port & Dogleg implementation to `M4SketchEntity` / `M4SketchConstraint`; implemented `'g2'` (bringing total supported constraints to **21**) and spline `'tangent'` equations with finite-difference-verified Jacobians and zero changes to `PERF-1a` sparse `LDL^T` hot paths.

### Tests & Benchmarks
- **`packages/kernel/tests/m4-1-nurbs-surfacing.test.ts`** (`6/6` tests): Cox-de Boor rational circle/surface accuracy, mesh UV recovery, ADR `006` `occt.offset()` spike + collapse error trap, Gordon `NetworkSrf` (`< 1e-8 mm` curve interpolation + incompatible network trap), ruled/loft/1-rail/2-rail sweep/fill/knit/thicken/composed trim-untrim-extend, degenerate NURBS traps, `P-13` `0` leaks.
- **`packages/kernel/tests/m4-1-continuity-and-analysis.test.ts`** (`3/3` tests): **`U-01 ... [value=0.05]`** (`<= 1%`), `U-01` intentional G0/G1/G2 break traps, **`U-02 ... [value=5]`** (all 5 tools verified against sphere/cylinder/circle/helix/drafted-cone/undercut-cone/offset-surface closed forms), `P-13` `0` leaks.
- **`packages/kernel/tests/m4-1-sketch-spline-g2.test.ts`** (`4/4` tests): `G2` Jacobian finite-difference verification (`< 1e-6`), **`S-02 ... [value=21]`** (spline-arc & spline-spline `G2` across all 3 precision profiles), conflicting `G2` diagnostic trap (`over_constrained_conflicting`), **`S-03 ... [value=100]`** (fit-point & control-point splines, DCEL profile area accuracy, mirror/offset/collapse/pattern/trim/extend).

---

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)

- **Layer 1 (`npm run verify` — Mandatory Headless Gate):**
  - `npm run typecheck`: `PASS` (`7/7` packages, `18/18` tsconfigs)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings across all 3 workspace groups)
  - `npm run test:unit`: `PASS` (`503/503` passed across `85` files, `0` failed, `0` skipped — `@sjcad/kernel` `257/257` (+13), `@sjcad/interchange` `37/37`, `@sjcad/leather` `43/43`, `@sjcad/horology` `14/14`, `@sjcad/assembly` `12/12`, `@sjcad/cam` `3/3`, `@sjcad/app` `137/137`; `boundaries.test.ts` `5/5` PASS)
  - `npm run build`: `PASS` (`vite build` `3.04s`)
  - `npm run check:bundle` (`P-18`): `PASS` (`App JS 0.309 MB <= 0.500 MB`, `Kernel WASM 4.739 MB <= 5.000 MB`, `Combined 5.048 MB`)
  - `npm run test:e2e`: `PASS` (`14/14` passed, `1.1m`, `0` console/page/WebGL errors, `E-01` + `E-03` 50-kill + `sketch-m3-4a` PASS)
  - WASM Handle Leak Check (`P-13`: `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`): `PASS` across every test and error path
  - Read-only `npm run bench -- --no-write --skip-e2e`: `PASS` (`S-05`: `150-var p95 = 2.754 ms <= 4 ms`, `400-var p95 = 4.024 ms <= 16 ms`; `P-03`: `36.139 ms p95 <= 50 ms`; desktop regression `PASS` across 16 metrics vs baseline `22db346`)
- **Layer 2 (Live Browser Playtest — UI-Touching Slices):** `N/A (kernel-only slice)` (`0` edits to `packages/app/**` or `docs/handson/**`)
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** `PENDING` (PR opened targeting `main`; not merged)

---

## 3. Architectural Notes, Empirical Spikes & Dispositions

### 3.1 Empirical ADR `006` `occt.offset()` Open-Face Spike Outcome
Tested empirically on `occt-wasm@5.18.1` (`OcctKernel.init()`, `JoinType.Arc`, `tolerance = 1e-3`):

| Open Single Face Input | `occt.offset(+2)` | `occt.offset(-2)` | `occt.offsetWithHistory(±2)` | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Planar face (`makeRectangle(20, 10)`, area `200`) | **PASS** (`shell`, `valid=true`, `1` face, `z=2.000`) | **PASS** (`shell`, `valid=true`, `1` face, `z=-2.000`) | **PASS** (`shell`, `valid=true`, `1` face) | Adapter uses exact planar translation fast path |
| Cylindrical open face (`R=10, H=20`, area `1256.64`) | **PASS** (`shell`, `valid=true`, `1` face, area `1507.96` = `2π·12·20`) | **PASS** (`shell`, `valid=true`, `1` face, area `1005.31` = `2π·8·20`) | **PASS** (`shell`, `valid=true`, `1` face) | Collapsing `-12 mm` throws `OcctError(CONSTRUCTION_FAILED)` cleanly (`0` leaks) |
| Bicubic NURBS bump (`30×30`, peak `z=3.375`, area `931.64`) | **PASS** (`shell`, `valid=true`, `1` face, `z_max=5.375`, area `1001.35`) | **PASS** (`shell`, `valid=true`, `1` face, `z_max=1.375`, area `861.94`) | **PASS** (`shell`, `valid=true`, `1` face) | Exact normal displacement verified by `computeSurfaceToSurfaceDeviation` |

- **Chosen Implementation (`OcctWasmBRepKernel.offsetOpenFaceShape`):** Planar faces translate analytically along their oriented normal; general curved/NURBS open faces use `occt.offset(..., JoinType.Arc)` as the primary path (verified valid & leak-free) with an automatic `thickenWithHistory()` opposite-face extraction fallback for any exotic open face `occt.offset()` rejects, throwing `TopologyOperationError('INVALID_SOLID_OPERATION', ...)` on invalid/collapsing offsets with `0` leaks.

### 3.2 Upstream `occt-wasm@5.18.1` Surfacing Bugs Discovered (Input for Wave 4 `INFRA-WASM-1`)
1. **`occt.surfaceCurvature(face, u, v)` field permutation:** `occt-wasm@5.18.1` returns `{ min: H, max: K, gaussian: kMax, mean: kMin }` instead of `{ min: kMin, max: kMax, gaussian: K, mean: H }` (empirically proven on sphere `R=10`, cylinder `R=10`, and torus `R=20, r=5` where all 4 scalars are distinct). Repaired algebraically inside `OcctWasmBRepKernel.#decodeCurvatureSample` (using consistency of $H = \frac{1}{2}(k_1 + k_2)$ and $K = k_1 k_2$) so SJ Cad returns exact curvatures today and remains forward-compatible if upstream fixes the wrapper.
2. **`occt.fillSurface(boundary)` `"G2"` enum bug:** `occt-wasm@5.18.1` (`dist/index.js`) maps `continuity === "G2"` to integer `2` (`GeomAbs_C1`) instead of `3` (`GeomAbs_G2`), causing OCCT `BRepFill_Filling::Add` to reject `"G2"` with `BRepFill : The continuity is not G0 G1 or G2`. `continuity: "G1"` passes `1` (`GeomAbs_G1`) and succeeds cleanly when boundary edges carry 2D pcurves on the support face (`edgeOnSurface`). Recommend fixing both bindings in Wave 4's custom `INFRA-WASM-1` build.

### 3.3 Explicit ADR `011` §9 Disposition for `S-06` (`planegcs` 1,000-var Sketch)
- **Disposition:** **KEEP `S-06` AS `DECLARED-GAP`** (do not adopt `@salusoft89/planegcs` in Milestone 4; re-evaluate in `M5.2`/`M6.1` after `INFRA-WASM-1`).
- **Evidence & Rationale:**
  - `PERF-1a`'s pure-TS sparse RCM + `LDL^T` normal-equations solver already passes `S-05` by >3× margin on desktop (`150-var p95 = 2.754 ms <= 4 ms`, `400-var p95 = 4.024 ms <= 16 ms`) with `0 B` WASM overhead.
  - Current `P-18` WASM size is `4.739 MB / 5.000 MB` (`261 KB` headroom). Adding a second LGPL-2.1 WASM module (`@salusoft89/planegcs`) plus duplicating all 21 constraint formulations (including `G2`) would risk breaching `P-18` before `INFRA-WASM-1` trims the custom `occt-wasm` build.
  - `G3` / Class-A surfacing likewise remains `DECLARED-GAP` per ADR `011`.

---

## 4. Remaining Work
None — all Track B (`M4.1`) deliverables and verification gates are complete.

---

## 5. Recommendations for `@planner` / Coordinator (`chore/wave-3-close` & Wave 4)
1. **`chore/wave-3-close`:** Re-export `./surfacing/index.js` and `./sketch/sketch-spline.js` from `packages/kernel/src/index.ts`, and run `npm run bench` to auto-ingest `S-02` (`21`), `S-03` (`100%`), `U-01` (`<= 0.05%`), and `U-02` (`5`) into `docs/benchmarks/SCORECARD.md`.
2. **Wave 4 (`INFRA-WASM-1` & `M4.1` UI/Document Integration):** Fix `occt-wasm`'s `surfaceCurvature` field order and `fillSurface` `GeomAbs_G2` (`3`) enum mapping in the custom `INFRA-WASM-1` build, and wire `M4.1` surfacing features & analysis overlays (`Zebra`, `Curvature`, `Comb`, `OR-03` Draft Map, `Deviation`) + 2D sketch spline/`G2` tools into `DocumentSession` and `@sjcad/app`.
