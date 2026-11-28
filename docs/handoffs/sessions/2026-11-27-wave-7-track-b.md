# Session Handoff Report — `2026-11-27-wave-7-track-b`

- **Slice ID & Branch:** `M7.1-CAM-CORE` / Wave 7 Track B (`feat/wave-7-track-b`, branched from verified green `main` `da272c1`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~48%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** Recorded on `feat/wave-7-track-b` after final verification commit (reported to `@coordinator`)
- **North Star Alignment Check:** `PASS` (`NORTH-STAR.md` immutable & untouched; canonical IEEE-754 `mm`/`rad`, right-handed Z-up, 100% headless `@sjcad/cam` with zero DOM/Three.js/`occt-wasm` imports; strict `OR-08` controller-agnostic IR with `0` G-code strings)

## 1. Completed Deliverables

All files stay strictly inside Track B's Disjoint File Ownership Allowlist (`WAVE-7-MANIFEST.md` §3):

1. [`packages/cam/src/library/tool-library.ts`](../../../packages/cam/src/library/tool-library.ts) *(new)*:
   - `CamToolDefinition` covering all 11 tool categories (`flat-endmill`, `ball-endmill`, `bull-nose`, `chamfer`, `drill`, `tap`, `boring-bar`, `thread-mill`, `laser`, `drag-knife`, `tangential-knife`) with registers, shank/stickout, and stepped `holderProfile` (`M7.2` `C-08` ready).
   - `STARTER_SHOP_TOOL_LIBRARY` (16 starter shop tools), `DEFAULT_CNC_ENVELOPE_MM` (`406 × 279 × 254 mm`, `500–10,000 rpm`, `1.5 kW` Haas Mini Mill / Tormach 1100MX conservative intersection per `A3` §4.2), and `DEFAULT_MATERIAL_PRESETS` (`al-6061-t6`, `brass-c36000`, `stainless-304-316l`) — every uncalibrated preset explicitly tagged `sourceTag: 'reference-default'`.
   - Structured `CamValidationError`, `validateCamToolDefinition`, `computeMaterialFeedsAndSpeeds`, and `checkStockFitsMachineEnvelope`.
2. [`packages/cam/src/ir/cam-ir.ts`](../../../packages/cam/src/ir/cam-ir.ts) *(new)*:
   - `CamStockDefinition` (`'box' | 'cylinder' | 'solid'`), `CamWcsFrame` (`'G54'..'G59'`, orthonormal right-handed validation), `CamFixtureKeepOutBox`, `CamSetupSpec`, discriminated `ToolpathMove` union (`comment`, `wcs`, `tool-change`, `spindle`, `coolant`, `rapid`, `linear`, `arc-cw`, `arc-ccw`, `drill-cycle`), `CamOperationResult`, `CamProgram`, `computeArcMoveGeometry`, `computeToolpathMetrics`, and `assembleCamProgram`.
   - Enforces `OR-08` non-lock-in: **`0` G-code text strings and `0` post-processor dialect emitters** in `M7.1`.
3. [`packages/cam/src/toolpaths/milling-25d.ts`](../../../packages/cam/src/toolpaths/milling-25d.ts) *(new)*:
   - `generate2DContourToolpath` (`2d-contour`, `2d-face`, `2d-slot`, `2d-chamfer`, `2d-engrave`) preserving **`C-03 === 100%`** analytic `arc-cw`/`arc-ccw` moves on circular bosses, bores, and line+arc chains (exact `R' = R ± r_tool` and `(I, J, 0)` offsets, zero faceting).
   - `generate2DPocketToolpath` reusing `@sjcad/interchange` `createClipper2PolygonKernel()` (`1e6` centroid-shifted scale) with multi-island inward offsetting, safe island-aware linking, helical ramp entries, and `EMPTY_OFFSET_COLLAPSE` diagnostics.
   - `generate2DAdaptiveToolpath` (`C-06`) combining concave-compensated Law-of-Cosines spiral outward expansion (`dr = 0.65 * ae / (1 + R / r)`) and wavefront trochoidal corner peeling with shallow tangent lead-ins (`<= 7.1°`) + micro-lift `trochoid-return` links, plus independent `measureToolpathMaxEngagementDeg` verifier.
   - `generateDrillCycleToolpath` (`spot`, `standard`, `peck`, `chip-break`, `rigid-tap`, `bore`) and `generateHelicalThreadMillToolpath` (`G-10`, continuous helical `arc-ccw`/`arc-cw` with exact `ΔZ = pitchMm` per `360°`).
4. [`packages/cam/src/toolpaths/knife-cam-adapter.ts`](../../../packages/cam/src/toolpaths/knife-cam-adapter.ts) *(new)*:
   - Zero-duplication `C-10` bridge wrapping `@sjcad/interchange`'s `compensateContourForKnife()` and `simulateDragKnifeTip()` directly into `CamOperationResult` / `CamProgram` IR (`drag-knife` swivel/overcut tracking + `tangential-knife` unwrapped `cAxisDeg` corner lifts).
5. [`packages/cam/src/sim/zmap-simulator.ts`](../../../packages/cam/src/sim/zmap-simulator.ts) *(new)*:
   - Deterministic `Float32Array(nx * ny)` heightfield with default auto-clamp to `<= 16,000,000` cells (`<= 64 MiB`), explicit opt-in ceiling `<= 25,000,000` cells (`<= 100 MiB`), and structured `CamValidationError('ZMAP_MEMORY_LIMIT_EXCEEDED')` rejection `> 25M`.
   - Swept `linear`, `arc-cw`/`arc-ccw`, and `drill-cycle` rasterization at `<= 0.5 * min(dx, dy)` step for flat/ball/bull-nose/chamfer/drill profiles, `verifyGouges` (`C-05`), `exportSnapshot` (`ZMapStockSnapshot` for `3d-rest`), and `buildZMapPreviewMesh` (`<= 256×256` downsampled preview mesh for Wave 8 `P-17 = 0`).
6. [`packages/cam/src/toolpaths/drop-cutter-3axis.ts`](../../../packages/cam/src/toolpaths/drop-cutter-3axis.ts) *(new)*:
   - Hybrid two-path vertical drop-cutter for Flat, Ball, and Bull-Nose endmills: one-time `kernel.getFaceSurfaceData()` analytic closed-form contact (`plane`/`cylinder`/`cone`/`sphere`/`torus`, zero WASM calls inside inner loops) + upward-culled (`nz > -1e-6`) flat TypedArray SoA XY BVH with precomputed `(nx, ny, nz, invDenom, d00, d01, d11)` & `nodeMaxZ` pruning + adaptive along-pass chord bisection + `projectPointOnFace()`/`getFaceSurfaceNormal()` B-Rep refinement for `bspline` faces.
   - All 5 3-axis strategies: `generate3DParallelToolpath` (`3d-parallel`), `generate3DWaterlineToolpath` (`3d-waterline`, Marching Squares), `generate3DScallopToolpath` (`3d-scallop`), `generate3DPencilToolpath` (`3d-pencil`, `G-10`), and `generate3DRestToolpath` (`3d-rest`, `G-10` consuming `ZMapStockSnapshot`), plus `runC09ParallelFinishBenchmark` callable by Wave 7 Close desktop `bench`.
7. [`packages/cam/tests/m7-1-ir-and-25d.test.ts`](../../../packages/cam/tests/m7-1-ir-and-25d.test.ts) & [`packages/cam/tests/m7-1-3axis-and-zmap.test.ts`](../../../packages/cam/tests/m7-1-3axis-and-zmap.test.ts) *(new)*:
   - 14 CI-safe Vitest tests (`17/17` in `@sjcad/cam`, ~6 s total runtime) with leading-ID `[value=<num>]` titles for `C-01`, `C-02`, `C-03`, `C-05`, `C-06`, `C-09`, and `C-10`, plus `P-13 = 0` handle/WASM checks.

## 2. Measured Metrology, Timing & Memory Telemetry

| Gate / Benchmark | Measured Value | Target / Limit | Status |
| :--- | :--- | :--- | :---: |
| **`C-01` (2.5D & 3-Axis Coverage incl. `G-10`)** | **`18/18` (`100%`)** strategies operational (`contour`, `face`, `pocket`, `adaptive`, `slot`, `chamfer`, `engrave`, `drill`, `tap`, `bore`, `thread-mill`, `drag-knife`, `tangential-knife`, `3d-parallel`, `3d-waterline`, `3d-scallop`, `3d-pencil`, `3d-rest`) | `100%` of 2.5D/3-axis `MUST-MATCH` | **PASS** |
| **`C-02` (Surface Deviation — OCCT Sphere `R=25`)** | **`0.00e+0 mm`** across Flat, Ball & Bull-Nose (closed-form `getFaceSurfaceData`) | `<= 1e-3 mm` | **PASS** |
| **`C-02` (Surface Deviation — OCCT Torus `R=20, r=6`)** | **`0.00e+0 mm`** across Flat, Ball & Bull-Nose (closed-form `getFaceSurfaceData`) | `<= 1e-3 mm` | **PASS** |
| **`C-02` (Surface Deviation — OCCT Freeform B-Spline)** | Ball `Ø6`: **`8.88e-16 mm`**, Bull-Nose `Ø6 R0.5`: **`7.36e-7 mm`**, Flat `Ø6`: **`4.88e-5 mm`** (exact uphill B-Rep contact refinement across all 3 cutters) | `<= 1e-3 mm` | **PASS** |
| **`C-03` (Analytic Arc Preservation + Z-Map Gouge Check)** | **`6/6` (`100%`)** native `arc-cw`/`arc-ccw` moves on circular boss (`0` gouges), circular bore (`0` gouges), and 4-arc rounded rectangle (`0` gouges) with air-side tangent lead-in/out arcs | `100%`, `0` gouges | **PASS** |
| **`C-05` (10-Part Z-Map Gouge Check)** | **`0` gouges** across all 10 distinct parts (flat pocket, island pocket, angled ramp, cylindrical boss, hemisphere dome, torus crown, fillet valley, tapered frustum, stepped housing, horology mainplate blank) + **`5/5` (`100%`)** catch rate on seeded `0.02–1.25 mm` gouges | `0` gouges, `100%` seeded catch | **PASS** |
| **`C-06` (Adaptive Clearing Max Engagement + Island Safety)** | Al 6061 `45°`: **`42.0°`** (`0.0°` overshoot, `99.08%` cleared); Stainless `36°`: **`36.0°`** (`0.0°` overshoot, `81.92%` cleared); `50×36 mm` pocket with `10×12 mm` island (`45°`): **`44.0°`** (`0.0°` overshoot, **`0` Z-Map gouges / `0.000 mm` max gouge**) | `<= target + 2.0°`, `0` island gouges | **PASS** |
| **`C-09` (`100×100 mm @ 0.1 mm`, `1,001` passes)** | CI `9,800` tris (`0.5 mm` base): **`3,407.6 ms`** (`1.0 mm` base: **`1,940.2 ms`**); Desktop `51,200` tris (`1.0 mm` base): **`6,398.1 ms`** (`17.2 ms` BVH build) | `<= 10,000 ms` desktop | **PASS** |
| **`C-10` (Knife CAM IR Bridge)** | Drag-knife max corner error **`0.000000 mm`**, max path error **`0.000226 mm`**; tangential C-axis lifts verified | `<= 0.05 mm` | **PASS** |
| **Z-Map RAM Caps (`A3` §3.3)** | `400×300 @ 0.05 mm` auto-clamped to `4,609×3,457 = 15,933,313` cells (**`60.78 MiB <= 64 MiB`**); opt-in `100×100 @ 0.022 mm` = `20,666,116` cells (**`78.83 MiB <= 100 MiB`**); `> 25M` rejected with `CamValidationError` | `<= 64 MiB` auto / `<= 100 MiB` hard | **PASS** |
| **`OR-08` Non-Lock-In & `P-13` Leaks** | **`0`** G-code text strings / post dialects; `activeShapeCount = 0`, `wasmShapeCount = 0` | `0` G-code, `P-13 = 0` | **PASS** |

## 3. Verification Gate Results (Track B Local Pre-Review — Dual `@jay` + `@hamilton` Certification Pending Merge Queue)
- `npm run typecheck`: `PASS` (`18/18` tsconfigs across all 7 workspace packages)
- `npm run lint`: `PASS` (`0` errors, `0` warnings)
- `npm run test:unit`: `PASS` (`120/120` test files, `637/637` tests passed, `0` failed, `0` skipped; `boundaries.test.ts` `5/5`, `@sjcad/cam` `17/17`)
- `npm run build` & `npm run check:bundle` (`P-18`): `PASS` — **`438,846 B` App JS (`+0 B` delta, `<= 439,500 B`, strictly `3` `.js` assets)**, **`4,620,162 B` Kernel WASM** (`<= 5,000,000 B`)
- **Layer 2 Hands-On Visual QA:** `N/A (kernel-only slice)`
- **Dual Build-Gate Sign-Off:** Pending independent `@jay` (`CERTIFIED PASS`) + `@hamilton` (Brief `H4` `METROLOGY & CONVERSION CERTIFIED PASS`) review via `@coordinator`.

## 4. Dual-Gate Re-Audit Fixes (Addressing `@hamilton` #15 & `@jay` #17)
1. **Air-Side Lead-In/Out Normal (`milling-25d.ts:626`):** Fixed inverted `airNormalSign` (`side === 'outside' ? (wantCw ? 1 : -1) : wantCw ? -1 : 1`) and added `ZMapSimulator.verifyGouges(...) === 0` assertions on circular boss, circular bore, and rounded-rectangle `C-03` contours (`0` gouges across all 3).
2. **Freeform B-Rep Contact Refinement (`drop-cutter-3axis.ts:1025-1220`):** Replaced tool-axis tangent extrapolation for `flat-endmill` and `bull-nose` with direct uphill B-Rep contact projection `(cx, cy)` clamped to `hypot(cx - x, cy - y) <= R` plus tangential rim refinement, reducing OCCT B-Spline error from `0.129 mm` / `0.088 mm` down to **`4.88e-5 mm`** (flat) and **`7.36e-7 mm`** (bull-nose), verified `<= 1e-4 mm` across all 3 cutters (`ball6`, `flat6`, `bull6`) in `m7-1-3axis-and-zmap.test.ts`.
3. **Island-Safe Adaptive Clearing (`milling-25d.ts:1607-1790`):** Split peel slices into contiguous island-free sub-runs (`splitIntoSafeSubRuns`), enforced chord safety on `pAir -> targetPt` and `currentXY -> p1`, and retracted to `retractZMm` whenever a reposition chord crosses an island/unsafe zone; added `50×36 mm` + `10×12 mm` island adaptive test verified **`0` Z-Map gouges** and `44.0° <= 47.0°` (`C-06`).

## 5. Architectural Notes & Wave 7 Close Handoff
- `packages/cam/src/index.ts` was left **100% untouched** per the Wave 7 Disjoint File Ownership Matrix; `chore/wave-7-close` should add barrel re-exports for `./library/tool-library.js`, `./ir/cam-ir.js`, `./toolpaths/milling-25d.js`, `./toolpaths/knife-cam-adapter.js`, `./toolpaths/drop-cutter-3axis.js`, and `./sim/zmap-simulator.js`, and wire `runC09ParallelFinishBenchmark({ gridRes: 161 })` into desktop `bench`.
- `C-04` (5-axis simultaneous), `C-08` (Tri-Dexel holder/fixture collision), and `C-07` (8 post-processors ordered per `OR-08`) remain cleanly deferred to `M7.2` and `M7.3`.
