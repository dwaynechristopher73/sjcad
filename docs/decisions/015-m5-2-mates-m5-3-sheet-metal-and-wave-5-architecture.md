# ADR 015: Wave 5 Architecture — `M5.2` 3D Mates & Exact B-Rep Interference, `M5.3` Sheet Metal, Analytic HLR 2D Projections & Industrial Machinery, and `P-18` Bundle Reclamation

- **Status:** Accepted (Architecture Baseline for Wave 5 Execution)
- **Date:** 2026-11-27
- **Milestone:** Milestone 5 Close (`M5.2` 3D Mates/Interference + `M5.3` Sheet Metal, HLR & Machinery) + Wave 5 Workbench UI (`W5-UI`)
- **Depends On:** [ADR 007](./007-horology-and-assemblies.md), [ADR 008](./008-manufacturing-and-cam.md), [ADR 009](./009-live-browser-and-ci-verification.md), [ADR 011](./011-competitive-benchmarks-and-parity-gates.md), [ADR 012](./012-multi-team-wave-architecture.md), [ADR 013](./013-test-strength-gates.md), [ADR 014](./014-custom-occt-wasm-and-wave-4-architecture.md)
- **Grounded In:**
  - [R8-m5-2-mates-m5-3-sheet-metal-hlr.md](../research/R8-m5-2-mates-m5-3-sheet-metal-hlr.md) (empirical `occt-wasm@5.18.6-sjcad.1` Probes 1 & 2 verifying `distanceBetween`, `Common(fuzzy=0)`, and retained `libTKHLR.a` `projectEdges` + `curveData()`)
  - [A1-wave-5-compute-bundle-and-shop-readiness.md](../analysis/A1-wave-5-compute-bundle-and-shop-readiness.md) (measured `P-18` Brotli `q=11` forensics, `P-15` 500-part SAP/heap/pthread budget, and `OWNER-INPUTS.md` `OR-03`/`OR-04`/`MG-1`/`MG-3` shop hardware audit)
- **North Star Lock:** `docs/architecture/NORTH-STAR.md` remains 100% immutable and byte-identical. Zero numeric tolerances and zero `P-18` limits (`500,000 B` App JS / `5,000,000 B` Kernel WASM Brotli `q=11`) are weakened.

---

## Context

Wave 4 closed cleanly (`main` `1af67b3`, `78/112` metrics measured, `78/78` PASS, `P-07 = 453.375 ms <= 500 ms` permanently lifting the ADR `013` §7.1 waiver, `M5.1` Assemblies & `THREE.InstancedMesh` complete, `MG-5` unblocked). Three converging constraints govern Milestone 5 close (`M5.2` + `M5.3`) and Wave 5 UI (`W5-UI`):

1. **`P-18` App JS Headroom Crisis (`455,790 B / 500,000 B`):** Measured baseline (`A1` §2.1–§2.2) leaves only `44,210 B` (`44.2 KB`) of App JS Brotli `q=11` headroom because Vite's `vite:worker-import-meta-url` plugin matches `new URL("occt-wasm.js", import.meta.url)` inside `occt-wasm@5.18.6-sjcad.1` and emits a **duplicate `23,610 B` Brotli `occt-wasm-*.js` chunk** (triggered in both the main build via legacy `packages/app/src/sketch/**` root-barrel imports and the `cad.worker` build), while retaining browser-unreachable `ENVIRONMENT_IS_NODE` code and unused `occt-wasm/dist/{svg,views}.js` (`+2,428 B` Brotli). Without reclaiming this `26.1 KB` before Wave 5 UI branches, Wave 5 would breach the `>= 50 KB` post-Wave-5 safety margin needed for Milestones 6–7.
2. **Milestone 5 Headless Kernel & Domain Completion (`M5.2` + `M5.3`):**
   - `M5.2` must deliver all **19** `A-01` / `G-07` mates via an active-set `SE(3)` Lie-algebra solver (`A-02 <= 1e-6 mm` / `1e-6 rad`) and an arena-scoped 3-stage exact B-Rep interference engine (`A-05 <= 1e-5 mm³` with `0` false clashes at tangent contact; `P-15 <= 10,000 ms` on 500 parts; `P-12 <= 2.5 GB`; `P-13 = 0`) to unblock **`MG-2` core** (two-stage gear reducer).
   - `M5.3` must deliver dual 3D/2D parametric sheet metal (`U-07 <= 1e-6 mm` -> unblocks **`MG-1`** hopper), exact analytic orthographic HLR 2D projections via retained `libTKHLR.a` (`D-01 <= 1e-4 mm`; `D-02` remains `DECLARED-GAP`), ISO standard machinery libraries (fasteners, ISO 15 bearings, structural profiles), and the deterministic Bridgeport Series I DRO / AP242 CNC setup package (`OR-04`, zero G-code tokens -> completes **`MG-3`**).
3. **Zero Cross-Track Runtime Coupling for Parallel Wave Execution:** To run all 3 Wave 5 tracks concurrently in isolated worktrees (`∩ = ∅`, zero merge conflicts, zero blocked builds), Track C (`W5-UI`) must consume **exclusively already-merged `main` APIs** (Wave 4 `M5.1` `@sjcad/assembly` + Wave 3 `M4.1` `sketch-spline.ts` + Wave 3 `M3.4c` widened Extrude/Sweep + Hamilton's `OR-03`/`OR-04` shop-readiness wiring), cleanly queuing interactive `M5.2` Mate/Interference and `M5.3` Sheet-Metal/HLR UI into Wave 6 after Tracks A & B merge.

---

## Decisions

### 1. Mandatory Pre-Wave 5 Seam Prep PR (`chore/wave-5-seam-prep`)
Before Wave 5 builder worktrees branch, `@coordinator` merges one bounded, strictly verified Seam Prep PR onto `main` establishing all shared kernel/build seams so Tracks A, B, and C maintain mathematical disjointness (`∩ = ∅`):

1. **Three Strictly Additive `BRepKernel` / `OcctWasmBRepKernel` Port Methods (`packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/adapter/occt-wasm-kernel.ts`, `packages/kernel/src/index.ts`, + unit tests in `packages/kernel/tests/wave-5-seam-prep.test.ts`):**
   - **`getMinimumDistance(aId: ShapeId, bId: ShapeId): number`:** Wraps `this.#occt.distanceBetween(hA, hB)` (`BRepExtrema_DistShapeShape`) inside `checkpoint()` / `releaseSince(mark)` with `try/finally` (`P-13 = 0`). *(Harmonizes `R8` §3.1 and `A1` §2.5 onto the canonical `get*` naming convention of `brep-kernel.ts`.)*
   - **`measureOverlapVolume(aId: ShapeId, bId: ShapeId, volumeThresholdMm3?: number): ShapeOverlapMetrics`:** Runs `this.#occt.booleanOp(BooleanOp.Common, [hA], [hB], { fuzzyValue: 0 })` (no history, no `ShapeUpgrade_UnifySameDomain`) inside `checkpoint()` / `releaseSince(mark)`. Checks `subShapeCount(evo.result, 'solid') === 0` before calling `getVolume` / `getCenterOfMass` / `getBoundingBox`, returning `{ hasOverlap: false, volumeMm3: 0, centroidMm: null, boundingBoxMm: null }` on disjoint or tangent-only contact (`0` false clashes; empirically `2.42e-15` rel error on curved cylinder lens; `P-13 = 0`).
   - **`projectShapeHlr(shapeId: ShapeId, options: HlrProjectionOptions): HlrProjectionResult`:** Wraps retained `libTKHLR.a` `this.#occt.projectEdges(handle, viewOrigin, viewDirection, xAxis)` + analytic `this.#occt.curveData()` extraction inside `checkpoint()` / `releaseSince(mark)` (`P-13 = 0`, skipping empty buckets where `Number(bucketHandle) === 0`), enforcing Franklin's **4 empirical OCCT HLR normalization rules (`R8` §4.2.2)**:
     1. **Circle/Arc Orientation Rule:** Compute `sign = axis.z >= 0 ? +1 : -1`, `thetaBase = atan2(xDir.y, xDir.x)`, `startAngle = thetaBase + sign * first`, `sweepAngle = sign * (last - first)`; emit `circle` when `|sweepAngle| >= 2π - 1e-7`, else `arc`.
     2. **Edge-On Degree-1 B-Spline Line Folding:** Collapse collinear degree-1 B-splines (all poles within `<= 1e-7 mm` of segment `(P_start, P_end)`) into `{ kind: 'line', start, end }`.
     3. **Exact Rational Quadratic NURBS Ellipse Preservation:** Emit exact analytic `ellipse` data (`center`, `majorRadius`, `minorRadius`, `rotationRad`, `startParam`, `sweepParam`) from `projectShapeHlr` so `@sjcad/interchange` converts spans `Δφ <= π/2` into exact rational quadratic NURBS (`w1 = cos(Δφ/2)`) with `0.0 mm` mathematical error.
     4. **Deterministic 2D View-Plane Bounds & Clean Teardown:** Project strictly into `Z = 0` `(U, V)` coordinates (`xAxis` right, `viewDirection × xAxis` up) with zero leaked `ShapeId` or WASM handles (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`).
   - Re-export the 6 additive port types (`ShapeOverlapMetrics`, `HlrEdgeCategory`, `HlrProjectedCurve2D`, `HlrProjectedEdge`, `HlrProjectionOptions`, `HlrProjectionResult`) from `packages/kernel/src/index.ts`.
2. **Lean Sketch-Spline Subpath Export (`packages/kernel/package.json`):**
   - Add `"./sketch-spline": { "types": "./src/sketch/sketch-spline.ts", "import": "./src/sketch/sketch-spline.ts" }` so Wave 5 2D Sketch Spline UI evaluates/discretizes splines on the main thread without touching the `@sjcad/kernel` root barrel.
3. **Vite `occt-wasm` Browser Optimization Plugin (`packages/app/vite.config.ts` & `packages/app/vite.perf.config.ts`):**
   - Add Hamilton's deterministic `occtWasmBrowserOptimizePlugin()` (`enforce: 'pre'`, `load(id)` — **not** `transform`) to **both** `plugins` and `worker.plugins` in `vite.config.ts` (and shared into `vite.perf.config.ts` so `bench:browser` matches production `dist/` 1:1), plus `esbuild: { legalComments: 'none' }`:
     - Replace `new URL("occt-wasm.js",import.meta.url)` -> `import.meta.url` in `occt-wasm/dist/occt-wasm.js` (eliminates the duplicate `23,610 B` Brotli worker chunk; drops worker sub-builds `3 -> 1`).
     - Fold browser-unreachable `var ENVIRONMENT_IS_NODE=...;` -> `var ENVIRONMENT_IS_NODE=false;` in Vite browser bundles (Node Vitest never runs through Vite).
     - Stub unused `occt-wasm/dist/svg.js` & `occt-wasm/dist/views.js` (SJ Cad uses headless `@sjcad/interchange` `svg-exporter.ts` and `hlr-projection.ts`, never `occt.renderSVG()`).
   - **Mandatory Runtime Verification Gate on Seam Prep:** Confirm `dist/assets/` emits strictly **3** `.js` files (`index-*.js`, `cad.worker-*.js`, **1×** `occt-wasm-*.js`) at **`<= 430,500 B` App JS Brotli `q=11`** (`~70 KB` headroom), `dist/sw.js < 5,000 B` precaching that single `occt-wasm-*.js` URL with COOP/COEP headers, Playwright **`E-01` offline COOP/COEP reload PASS**, **`P-02 <= 800 ms`**, and **`P-07 <= 500 ms` med**.
4. **Full Main-Thread `@sjcad/kernel` Root-Barrel Lock (`packages/app/src/sketch/{sketch-overlay,sketch-snapping,sketch-session}.ts` & `packages/app/tests/m4-studio-and-heatmap.test.ts`):**
   - Migrate runtime imports in `sketch-overlay.ts`, `sketch-snapping.ts`, and `sketch-session.ts` off `@sjcad/kernel` root barrel onto `@sjcad/kernel/precision` and `@sjcad/kernel/sketch-modify` (keeping type-only imports `import type`).
   - Remove the `rel.startsWith('sketch/')` exemption in `packages/app/tests/m4-studio-and-heatmap.test.ts:180` so the Single-Side Worker Import Guard covers **100% of `packages/app/src/**` outside `worker/cad.worker.ts`** before Wave 5 starts.

---

### 2. Wave 5 Track Architectures (Strict Zero Cross-Track Runtime Coupling)

#### Track A — `M5.2-MATES` (`packages/assembly/**`, 100% Headless)
- **Full 19-Mate Active-Set `SE(3)` Solver (`mate-schema.ts`, `mate-solver.ts`):**
  - Reuses verified `se3.ts` and keeps Wave 4's `mate-residuals.ts` / `mass-properties.ts` / `bom.ts` / `assembly-benchmark.ts` intact.
  - Supports all **19** ADR `011` `A-01` / `G-07` mates (`coincident`, `concentric`, `distance`, `angle`, `parallel`, `perpendicular`, `revolute`, `slider`, `cylindrical`, `gear_ratio`, `cam_follower`, `tangent`, `rigid`/`lock`, `planar`, `ball`, `pin_slot`, `limits`, `rack_pinion`, `screw`) with exact right-perturbation analytic Jacobians verified via `verifyJacobianSE3` (`<= 1e-5`).
  - Implements undirected connected-component decomposition, damped Levenberg-Marquardt (with pure-TS sparse Cholesky/`LDL^T` for components `n_cols >= 24`), unwrapped multi-turn joint-angle warm-start state (`MateSolverWarmStartState`, ready for `M6.3` kinematics), zero-cycling projected active-set KKT loop for `limits` (max 16 passes with visited-set guard), and dimensionless-scaled QR/SVD diagnostics (`redundantMateIds`, IIS `minimalConflictingMateIds`, `perBodyRemainingDof`) converging to **`A-02 <= 1e-6 mm` / `<= 1e-6 rad`**.
  - Adds backward-compatible optional `mates?: readonly AssemblyMateConstraint[]` + deterministic JSON serialization to `assembly-schema.ts` and immutable `applySolvedPosesToAssembly()` to `assembly-dag.ts` (preserving `F-07` deterministic undo/redo).
- **3-Stage Exact B-Rep Interference & `P-15` Discipline (`interference.ts`, `interference-benchmark.ts`):**
  - **Stage 1 (Pure-TS Broad-Phase):** Compute each unique prototype's local AABB **once** (`O(uniqueParts)` `kernel.getBoundingBox` calls), transform its 8 corners by `SE(3)` in pure TS, and run X-axis Sweep-and-Prune (`O(N log N + K)`).
  - **Stage 2 (Lazy `locateShape` + `getMinimumDistance`):** Allocate `kernel.locateShape()` only for instances appearing in `>= 1` candidate pair (released in an outer `try/finally` block) and fast-reject pairs with `d > clearanceLimitMm` or `d > brepTol` via `kernel.getMinimumDistance()`.
  - **Stage 3 (Exact `measureOverlapVolume`):** Only when `d <= brepTol`, invoke `kernel.measureOverlapVolume(locA, locB, volThreshold)` (arena-bracketed per pair with `checkpoint()` / `releaseSince()`; classifies `hasOverlap ? 'interference' : 'tangent_contact'`, achieving **`A-05 <= 1e-5 mm³`** and **`0` false clashes** on planar/cylindrical/spherical tangent contact).
  - **`P-15` Execution & Fixture Discipline:** Run sequentially inside the **single** OCCT worker/instance (never spawn secondary JS Web Workers — avoids `128 MiB × N` heap multiplication and `PTHREAD_POOL_SIZE <= 6` CPU oversubscription; OCCT's internal `OSD_ThreadPool` parallelizes complex booleans automatically). Keep Wave 4's `buildVoronClassAssemblyFixture(500)` untouched; add `buildVoronClashBenchmarkFixture(kernel, 500)` (clean `30 mm` hardware-bank spacing + **2 seeded clashes `> 10 mm³` + 10 tangent contacts**) as the primary **`P-15 <= 10,000 ms` med** oracle (asserting both clashes detected, `0` false clashes, `P-12 <= 2.5 GB`, `P-13 = 0`) and record dense stress timing on the original `482`-candidate `buildVoronClassAssemblyFixture(500)` in `notes`. Export `runM52InterferenceBenchmarks()` for Coordinator wiring into `run-benchmarks.mjs` at Wave 5 close. Unblocks **`MG-2` core** (two-stage gear reducer).

#### Track B — `M5.3-SHEET-HLR` (`packages/kernel/src/{sheet-metal,machinery}/**` + `packages/interchange/src/{2d,3d}/**`, 100% Headless)
- **Parametric Sheet Metal Dual 3D/2D Engine (`packages/kernel/src/sheet-metal/**` + `packages/interchange/src/2d/sheet-metal-export.ts`):**
  - Exact closed-form IEEE-754 `mm`/`rad` bend math (`BA = θ(R_i + K·t)`, `OSSB = tan(θ/2)(R_i + t)`, `BD = 2·OSSB - BA`, `L_flat = L_1 + L_2 - BD`, inverse `BA`/`BD` overrides, open/closed/teardrop/rolled hems) meeting **`U-07 <= 1e-6 mm`** (expected `<= 1e-12 mm`), with reference air-bending alloy presets (Mild Steel, 304 SS, 5052-H32, 6061-T6) explicitly tagged `reference-default` (shop press-brake coupons remain `TODO-OWNER` per `A1` §3.2) and DFM warnings (min inside radius, min straight flange `4T + R_i`, hole-to-bend distance `2T + R_i`, corner/bend reliefs).
  - Emits both a valid manifold 3D bent solid (`isValidShape === true`, `P-13 = 0`, using `profile.booleanFuzzyToleranceMm` for coplanar bend-zone fuse safety) and a deterministic 2D `SheetMetalFlatPattern`. `packages/interchange/src/2d/sheet-metal-export.ts` accepts a clean structural `SheetMetalFlatPatternInput` (zero root-barrel coupling during Wave 5) and emits `Export2DDocument` (`cut` outer/hole/relief loops, `crease` bend lines, `construction` tangent zones & callouts) -> `K-08` deterministic DXF/SVG. Unblocks **`MG-1`** (4-wall trapezoid sheet-metal hopper with flanges, corner reliefs & bolt pattern).
- **Analytic Orthographic HLR 2D Multi-View Engine (`packages/interchange/src/2d/hlr-projection.ts`):**
  - Consumes `kernel.projectShapeHlr()` (Seam Prep), converts isometric `ellipse` spans (`Δφ <= π/2`) to exact degree-2 rational NURBS (`w1 = cos(Δφ/2)`), enforces visibility-precedence 2D deduplication (`visibleSharp > visibleOutline > visibleSmooth > hiddenSharp > hiddenOutline > hiddenSmooth` within `dedupToleranceMm = 1e-5 mm`, including 3–5 interior point sampling for split B-splines), and lays out aligned 1:1 mm `third-angle` (ASME Y14.5 default) and `first-angle` (ISO 128-30) multi-view `Export2DDocument` sheets (`cut`/`score`/`construction` layers) -> DXF/SVG meeting **`D-01 <= 1e-4 mm`** and `K-08` determinism (`D-02` remains explicitly `DECLARED-GAP`).
- **Standard Machinery Library & Bridgeport DRO Setup Package (`packages/kernel/src/machinery/**` + `packages/interchange/src/3d/{setup-sheet,setup-package}.ts`):**
  - Pure-`BRepKernel` parametric nominal-envelope generators (no licensed tolerance text per `OWNER-INPUTS.md` §4): ISO 4017/4762/4032/7089 fasteners (`M3`–`M24`, reusing `ISO_METRIC_THREADS`), ISO 15 deep-groove ball bearings (`608`, `6000`–`6005`, `6200`–`6206`, `6300`–`6305`), and structural profiles (`l_angle`, `c_channel`, `rect_tube`, `2020`/`2040`/`4040` T-slots).
  - Backward-compatible additive upgrades to `packages/interchange/src/3d/setup-sheet.ts` (`A1` §3.1 & §3.3): tool-grouped Bridgeport pass schedule (Spot -> Pilot/Through -> Tap Drill -> CBore/CSink -> Reamer -> Tap) with monotone `+Y/+X` backlash ordering inside each pass, incremental `dxMm`/`dyMm`/`dxIn`/`dyIn` columns alongside ABS, Bolt-Circle (`PCD`/`BCD`) pattern summary, `762 × 305 × 406 mm` Bridgeport Series I travel envelope check, safe CNC G/M-code regex rejecting `G`/`M` machine codes without false-positiving on `"Tap M6"` / `"M3"`–`"M24"` thread callouts, and optional perforated-flask fit advisory (`2.5×4`, `3×5`, `4×6 in`) in `'casting-pattern'` mode.
  - `packages/interchange/src/3d/setup-package.ts` composes AP242 STEP + CAx-IF GVP v4.6 + Bridgeport DRO / CNC setup sheet (auto-harvesting `extractHoleDroMetadata()`) + optional HLR 2D DXF/SVG into deterministic `MachiningSetupPackage` -> completes **`MG-3`**.

#### Track C — `W5-UI` (`packages/app/**` & `docs/handson/**`, Sole UI-Touching Track)
Consumes **exclusively already-merged `main` APIs** (zero coupling to Wave 5 Tracks A or B):
1. **Interactive `M5.1` Assembly Tree, BOM & Mass/Inertia Workbench (`@sjcad/assembly` inside `cad.worker.ts` + `AssemblyViewportRenderer`):**
   - Worker-only assembly session commands (`LOAD_ASSEMBLY_PRESET`, `UPDATE_ASSEMBLY_INSTANCE`, `EXPORT_ASSEMBLY_STEP`, `CLEAR_ASSEMBLY`) returning flattened `AssemblyViewportRenderer` groups, deterministic BOM table (`extractAssemblyBom`), and parallel-axis mass/CoM/inertia (`computeAssemblyMassProperties`).
   - Interactive `Assembly` tab/drawer (placed safely so `01`–`08` goldens stay `0.0000%` byte-identical!) displaying hierarchical tree, show/hide/suppress toggles, BOM & total mass/CoM readout, instance hover/click highlight in `CadViewport`, and 1-click AP242 XCAF STEP export.
2. **Interactive 2D Sketcher Spline (`controlPoint` / `fitPoint`) & `G2` Constraint UI (`packages/app/src/sketch/**`):**
   - Uses `@sjcad/kernel/sketch-spline` subpath exclusively (`createControlPointSplinePrimitives`, `createFitPointSplinePrimitives`, `evaluateSketchSpline2D`, `discretizeSketchSpline2D`, `getSplinePointIds`; zero `@sjcad/kernel` root-barrel import; Single-Side Worker Guard stays 100% locked!).
   - Adds interactive spline drawing tool (multi-click control-point & fit-point placement, `Enter`/double-click finish, SVG smooth curve preview + dashed control polygon, draggable control/fit points through widened `SOLVE_SKETCH_PREVIEW` accepting `M4SketchEntity`/`M4SketchConstraint`), `G2` curvature-continuity constraint tool between `spline`-`spline`/`arc`/`line` endpoints, and extends `toCommitSketchData()` (`packages/app/src/sketch/sketch-session.ts`) to lower `SketchSplineEntity` via `discretizeSketchSpline2D()` and filter `'g2'` before `ADD_FEATURE`/`UPDATE_FEATURE`.
3. **Widened `M3.4c` `Extrude` & `Sweep` PropertyManager Controls:**
   - Exposes `Extrude` `upToFace`, `upToNext`, `offsetFromFace`, signed `taperAngleRad`, and `thinFeature` (`{ wallThicknessMm: number; side: 'inward' | 'outward' | 'midplane'; joinType?: 'arc' | 'intersection' }`), plus `Sweep` `auxSpine`, `guideContact`, `curvilinearEquivalence` (default `false`), `twistAngleRad`, and `mode` (`SweepModeKind = 'fixed' | 'frenet' | 'fixedUp' | 'parallel' | 'auxiliary'`, where `'fixed'` is CorrectedFrenet) inside existing PM drawers (keeping `01`–`08` goldens untouched).
4. **Hamilton's `OR-03` & `OR-04` Shop-Readiness Wiring (`A1` §3.1, §3.3):**
   - Wire `CASTING_SHRINK_PRESETS` (default `'none'` `1:1`, explicit `Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2` badge whenever `source === 'reference-default'`, exact reciprocal `S_total = L_cad / L_metal` custom calibration entry) and `RESIN_PRINTER_CHORD_PRESETS` (`0.005`/`0.008`/`0.012 mm`) into STL/3MF export UI & `cad.worker.ts`.
   - Wire `machineMode: 'manual-knee-mill-dro' | 'cnc-mill' | 'casting-pattern'` selector + automatic `extractHoleDroMetadata()` harvesting into `handleExportTier13D` setup-sheet export (`0` G-code tokens in DRO mode), upgrade `formatHoleDroPreview` (`m34c-drafts.ts`) to dual `mm`/`in` readout, and align `computeDefaultDraftFeatureDraft` (`3° -> 2°` `investmentBrassHardware`; `08-01` explicitly clicks `pm-draft-preset-sand` so `08-01.png` stays untouched) and `computeDefaultScaleBodyDraft` (`1.02 -> 1.0` neutral `1:1` + explicit `reference-default` alloy buttons).
5. **Mandatory ADR `013` Layer 2 Hands-On Script (`09-w5-assembly-spline-extents`):** Full `01`–`09` regression PASS with `01`–`08` goldens 100% byte-identical.
- **Cleanly Queued into Wave 6 (`W6-UI`) after Tracks A & B merge:** Interactive `M5.2` 3D Mate & Interference Inspector UI and `M5.3` Sheet-Metal / Orthographic HLR 2D Drawing Preview UI.

---

### 3. Locked `P-18` App JS Brotli `q=11` Budget Allocation Table (`A1` §2.4)

`DEFAULT_JS_LIMIT_BYTES = 500_000` and `DEFAULT_WASM_LIMIT_BYTES = 5_000_000` in `scripts/check-bundle-size.mjs` are **immutable**.

| Phase / Track | Target Chunk(s) | Budget Delta (Brotli `q=11`) | Cumulative App JS | Headroom vs `500,000 B` | Enforcement Gate |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Baseline `main` (`1af67b3`)** | All `*.js` (`4` files) | — | `455,790 B` | `44,210 B` | Measured (`check:bundle`) |
| **Pre-Wave 5 Seam Prep (`chore/wave-5-seam-prep`)** | `vite.config.ts` Lever B + `src/sketch/**` subpath migration + remove `sketch/` exemption | **`-26,090 B`** | **`429,700 B`** | **`70,300 B`** | **Hard Gate: `<= 430,500 B` (`3` `.js` assets)** |
| **Wave 5 Track A (`M5.2-MATES`)** | `@sjcad/assembly` (headless; `0 B` in `dist/` during W5) | `0 B` standalone | `429,700 B` | `70,300 B` | Track A PR: `+0 B` (`<= 430,500 B`) |
| **Wave 5 Track B (`M5.3-SHEET-HLR`)** | `@sjcad/kernel` + `@sjcad/interchange` (headless; `0 B` in `dist/` during W5) | `0 B` standalone | `429,700 B` | `70,300 B` | Track B PR: `+0 B` (`<= 430,500 B`) |
| **Wave 5 Track C (`W5-UI`)** | `index-*.js` + `cad.worker-*.js` (`M5.1` Assembly/BOM/XCAF UI + `M4.1` 2D Spline/`G2` + `M3.4c` Extrude/Sweep + `OR-03`/`OR-04` wiring) | **`<= +19,500 B`** | **`<= 449,200 B`** | **`>= 50,800 B`** | **Hard Post-Wave-5 Gate: `<= 450,000 B` (`>= 50 KB` margin)** |
| **Wave 6–7 Reserve (M5.2/M5.3 UI + Horology + CAM)** | Future `index`/`worker` features (+ Wave 6 structural reserve: shared PM DOM helpers & `three` import audit) | `<= 50,000 B` | `<= 500,000 B` | **`>= 50,000 B` entering W6** | `scripts/check-bundle-size.mjs` |

*(Kernel WASM remains `4,620,162 B <= 5,000,000 B` with zero WASM rebuild required for Wave 5; `libTKHLR.a` is already compiled and retained.)*

---

### 4. Preserved Declared Gaps & Honesty Ledger
- **Declared Gaps Preserved Unchanged (ADR `011`):** `D-02` (full dimensioned 2D drawings with sections/details/title blocks/BOM tables), `X-04` (full semantic STEP PMI), `A-04` (`>= 2,000` parts), `A-09` (rigid-body dynamics).
- **Honest `Unverified — needs spike` / `TODO-OWNER` Discipline:**
  - `P-15` desktop wall-clock latency and `mimalloc` peak heap delta across 500 parts remain `Unverified — needs spike` until Track A runs real desktop measurements.
  - `OR-03` alloy shrink scales (`REFERENCE-SPECS.md` §6) and `M5.3` air-bending K-factors/V-die widths remain explicitly tagged `reference-default` / `TODO-OWNER` until the owner executes `MEASUREMENT-KIT.md` Test 2 (casting bar) and Test 5 (sheet-metal 90° bend coupon).

---

## Consequences

- **Positive:** Closes Milestone 5 (`M5.2` + `M5.3` -> unblocks `MG-1`, `MG-2` core, and completes `MG-3`) in a single parallel 3-track wave with mathematically proven `∩ = ∅` file ownership, zero cross-track runtime coupling, zero WASM rebuild, `>= 50 KB` post-Wave-5 `P-18` App JS safety margin, and 100% main-thread `@sjcad/kernel` root-barrel enforcement.
- **Risks & Mitigations:**
  - *Single-chunk `occt-wasm-*.js` `new Worker(import.meta.url)` runtime behavior under COOP/COEP offline SW:* Verified explicitly in Pre-Wave 5 Seam Prep via Playwright `E-01` offline reload + `P-02` + `P-07` before any Wave 5 builder branches.
  - *Sheet-metal bend-zone coplanar BOP slivers:* Mitigated by `profile.booleanFuzzyToleranceMm` (`1e-4 mm` machining) and `isValidShape === true` assertions on every bend-tree solid.
  - *Track C context ceiling (`45–63%` target, `70%` hard cap):* Mitigated by an explicit `W5-UI-a`/`W5-UI-b` checkpoint valve inside Track C's brief.
