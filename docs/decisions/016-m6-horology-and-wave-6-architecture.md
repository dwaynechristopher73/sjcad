# ADR 016: Wave 6 Architecture — `M6.1`–`M6.2` Horology Gears, Jewels & Tolerances, `W6-UI` (`M5.2`/`M5.3` Workbench), and Structural `P-18` Bundle Reclamation

- **Status:** Accepted (Architecture Baseline for Wave 6 Execution)
- **Date:** 2026-11-27
- **Milestone:** Milestone 6 Core (`M6.1` Parametric Horological Gear Kernels & `M6.2` Jewel Bearings, ISO 286 Fits & Tolerance Stack-Up) + Wave 6 Workbench UI (`W6-UI` for merged `M5.2` Mates/Interference & `M5.3` Sheet Metal/HLR)
- **Depends On:** [ADR 007](./007-horology-and-assemblies.md), [ADR 008](./008-manufacturing-and-cam.md), [ADR 009](./009-live-browser-and-ci-verification.md), [ADR 011](./011-competitive-benchmarks-and-parity-gates.md), [ADR 012](./012-multi-team-wave-architecture.md), [ADR 013](./013-test-strength-gates.md), [ADR 014](./014-custom-occt-wasm-and-wave-4-architecture.md), [ADR 015](./015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md)
- **Grounded In:**
  - [R9-m6-1-m6-2-horology-gears-tolerances-and-w6-ui.md](../research/R9-m6-1-m6-2-horology-gears-tolerances-and-w6-ui.md) (empirical `occt-wasm@5.18.6-sjcad.1` Probes 1–4 verifying `m = 0.05 mm` watch gears, `N = 25` Chebyshev-roll `interpolatePoints(pts, false)` achieving `<= 7.88e-6 mm` across `m = 0.05–10 mm`, multi-section helical `loft`, `37×` faster direct `Common(fuzzy=0)` mesh sweeps, `K-07` mixed scale, and `H-06` VDA 4955 sub-`0.020 mm` counts)
  - [A2-wave-6-bundle-reclamation-and-horology-readiness.md](../analysis/A2-wave-6-bundle-reclamation-and-horology-readiness.md) (measured `P-18` Brotli `q=11` Tier-1 `-20,827 B` reclamation, `K-07` doubly-curved tessellation guardrail, CI 2-core V8 coverage timeout budgets, and `OWNER-INPUTS.md` `HG-1`/`HG-2`/`MG-2` shop readiness)
- **North Star Lock:** `docs/architecture/NORTH-STAR.md` remains **100% immutable and byte-identical**. Zero numeric tolerances, zero `P-18` limits (`500,000 B` App JS / `5,000,000 B` Kernel WASM static Brotli `q=11`), and zero licensed NIHS/ISO/AFNOR tables are altered or committed.

---

## Context

Wave 5 closed Milestone 5 at 100% (`main` `1f090cd` / `a9f6e59`, `83/112` metrics measured, `83/83 PASS`, `P-07 = 461.489 ms <= 500 ms`, `P-15 = 45.986 ms <= 10,000 ms`, `U-07 = 1e-12 mm`, `D-01 = 1.01e-7 mm`, `46/46` Layer 2 PASS). Four engineering constraints govern Wave 6:

1. **`P-18` App JS Headroom Wall (`448,792 B / 500,000 B`):** Only `51,208 B` (`51.2 KB`) remain below `500,000 B`. Hamilton's in-memory Vite profiling (`A2` §2.2) proves importing merged `M5.2` + `M5.3` engines into `cad.worker.ts` plus `W6-UI` panels costs **`+26.3–29.7 KB`** Brotli `q=11`. Without Pre-Wave 6 structural reclamation, Wave 6 would end at `~475–479 KB`, starving Wave 7 (`M6.3` Horology UI) and Milestone 7 (Multi-Axis CAM UI). Tier-1 browser-bundle pruning reclaims **`-20,827 B`** with zero viewport code edits and zero WASM rebuild.
2. **Empirical `occt-wasm@5.18.6-sjcad.1` Micro-Scale Findings Override Earlier R3/ADR 007 Drafts:**
   - `occt.interpolatePointsWithTangents(pts, T0, T1)` rescales end tangents by global average chord length (`GeomAPI_Interpolate::Load(V1, V2, Scale=Standard_True)`), producing `0.04084 mm` flank error at `m = 10 mm` (`4,084×` over `H-01 <= 1e-5 mm`). Switching to **`occt.interpolatePoints(pts, false)`** with **`N = 25` Chebyshev-roll samples** drops 3D OCCT B-Rep flank error to **`3.94e-8 mm` (`m = 0.05 mm`)** and **`7.88e-6 mm` (`m = 10 mm`)**.
   - Multi-section **`loftWiresShape(K = max(5, ceil(|twist|/0.15) + 3), { isSolid: true, ruled: false })`** outperforms `sweepFull` by `5×–42×` in max B-Rep tolerance (`1.00e-7 mm`) and `4×` in mid-plane flank accuracy (`6.66e-7 mm`), closing ADR `007` Spike #3.
   - Calling `getMinimumDistance()` (`BRepExtrema_DistShapeShape`) inside a 12-step `60T × 10T` watch-gear mesh sweep takes `35.8 s` on desktop (`> 120 s` on CI 2-core V8 coverage). Calling **`measureOverlapVolume()` (`Common(fuzzy=0)`)** directly on AABB-overlapping gear pairs takes **`969.1 ms` (`37×` faster)** with `0` clean overlap, exact clash volume detection, and `P-13 = 0`.
   - Under the `horology` profile (`linearDeflectionMm = 5e-4 mm`), a planar `2000 × 1000 × 2 mm` panel tessellates to `12` tris (`0.5 ms`), whereas a macro doubly-curved sphere (`R = 50 mm`) explodes past `> 490,000` tris (`> 30 s` timeout).
3. **Pre-`M6.1` FH Standards Gate (`OWNER-INPUTS.md` §4 & §8 #1):** `NIHS 20-02` vs `NIHSG 20-30` (`SNG 282030`) / AFNOR `NF S80-525`/`526` remains pending owner FH correspondence, and `NIHS 04-04` (endshake/sideshake) & `NIHS 06-10` (`S`-series screws) have not yet been purchased. Wave 6 must ship clean, license-hygienic, pluggable architecture with zero committed copyrighted standard tables and zero edits to `NORTH-STAR.md` §1.
4. **Zero Cross-Track Runtime Coupling (`∩ = ∅`):** Track A (`M6.1`) and Track B (`M6.2`) must build concurrently inside `@sjcad/horology` without importing each other's new files or touching `packages/horology/src/{index,involute-gear,iso-286,tolerance-stack}.ts` or `package.json`, while Track C (`W6-UI`) consumes exclusively already-merged `main` `M5.2` + `M5.3` APIs with `0.0000%` golden drift across `01`–`09`.

---

## Decisions

### 1. Mandatory Pre-Wave 6 Seam Prep PR (`chore/wave-6-seam-prep`)
Before Wave 6 builder worktrees branch, `@coordinator` merges one bounded, strictly verified Seam Prep PR onto `main` establishing all shared kernel, build, dependency, and import-guard seams (zero WASM rebuild; `occt-wasm@5.18.6-sjcad.1` stays `4,620,162 B`):

1. **Strictly Two Additive `BRepKernel` / `OcctWasmBRepKernel` Curve-Loop Port Methods (`packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/adapter/occt-wasm-kernel.ts`, `packages/kernel/src/index.ts`, `packages/kernel/tests/wave-6-seam-prep.test.ts`):**
   - Export `PlanarCurve2DSegment` (`line | arc | circle | interpolated`) from `brep-kernel.ts` and `packages/kernel/src/index.ts`.
   - `createClosedWireFromCurves2D(frame: SketchPlaneFrame, segments: readonly PlanarCurve2DSegment[], wireHealToleranceMm: number): ShapeId` — maps 2D `(u, v)` to 3D `frame`, builds edges (`makeLineEdge`, 3-point `makeArcEdge`, `makeCircleEdge` with `±frame.normal`, and `occt.interpolatePoints(pts3, seg.periodic === true)` — **never** `interpolatePointsWithTangents`), runs `makeWire` -> `healWire(raw, wireHealToleranceMm)` inside `checkpoint()` / `releaseSince(mark)`, and returns 1 caller-owned wire `ShapeId` (`P-13 = 0`) feeding `loftWiresShape`.
   - `createPlanarFaceFromCurveLoops(frame: SketchPlaneFrame, outerLoop: readonly PlanarCurve2DSegment[], holeLoops: readonly (readonly PlanarCurve2DSegment[])[], wireHealToleranceMm: number): ShapeId` — builds healed outer wire + zero or more healed hole wires -> `makeFace` -> `addHolesInFace` inside `checkpoint()` / `releaseSince(mark)`, validates `isValid(face)` and `getSurfaceArea(face) > 0`, and returns 1 caller-owned planar face `ShapeId` (`P-13 = 0`) feeding `extrudeShape`.
   - Add targeted unit tests (`packages/kernel/tests/wave-6-seam-prep.test.ts`) proving `m = 0.05 mm` BSpline/arc closed face + bore loop, `createClosedWireFromCurves2D` -> `loftWiresShape`, `isValidShape === true`, `maxTol <= 1e-4 mm`, and `P-13 = 0`.
2. **Hamilton's Tier-1 `P-18` Structural Bundle Reclamation (`-20,827 B` Brotli `q=11`, Zero Viewport Code Edits):**
   - Add `packages/app/three-browser-vite-plugin.ts` (`enforce: 'pre'`, `load(id)` targeting `three/build/three.module.js`), wired into `plugins` of both `packages/app/vite.config.ts` and `packages/app/vite.perf.config.ts`, and register `three-browser-vite-plugin.ts` in `packages/app/tsconfig.json:7` (`include`), `packages/app/tsconfig.perf.json:8` (`include`), and `eslint.config.mjs:69-71` & `119` (matching `occt-wasm-vite-plugin.ts`):
     - **Lever `1D` (`-7,809 B`):** Blank strictly the 13 browser-unused `ShaderLib` templates and 47 unused `ShaderChunk` GLSL vars (`lambert`, `phong`, `toon`, `matcap`, `normal`, `depth`, `shadow`, `sprite`, `background`, `equirect`, `fog`, `skinning`, `morphtarget`, `envmap`, `clearcoat`, `iridescence`, `transmission`, `bumpmap`, `aomap`, `lightmap`), keeping 100% of `basic`, `physical`/`standard`, `linedashed`, and `points` GLSL intact.
     - **Lever `1E` (`-7,930 B`):** Replace browser-unused `WebXRManager`/Controller/DepthSensing, `PMREMGenerator`, `WebGLShadowMap`, `WebGLMorphtargets`, and `WebGLCubeUVMaps` with minimal no-op stubs preserving exact `WebGLRenderer` constructor/render/dispose property contracts.
     - Enforce **build-time exact-match assertions** inside `three-browser-vite-plugin.ts` so any future `three` upgrade fails loudly rather than silently producing broken shaders.
   - Extend `packages/app/occt-wasm-vite-plugin.ts` (`worker.plugins`):
     - **Lever `3B` (`-2,926 B`):** Stub unused `clipper2-ts/dist/{RectClip,Minkowski}.js` (`0` call sites across SJ Cad).
     - **Lever `4A` (`-2,319 B`):** Prune an explicit denylist of proven-unused non-CAD `OcctKernel` TS methods in `occt-wasm/dist/index.js` strictly inside Vite browser builds (Node Vitest untouched; **never** pruning `makeWire`, `healWire`, `makeFace`, `addHolesInFace`, `interpolatePoints`, `makeArcEdge`, `makeLineEdge`, `makeCircleEdge`, `loft`, `sweepFull`, `distanceBetween`, `projectEdges`, `located`, or `xcaf*`).
   - Hold **Lever `1B`** (`~-5.0 KB` net replacing 7 preview-only Three.js geometries) cleanly as locked **Wave 7 Pre-CAM Reserve** to avoid live preview churn in Seam Prep.
3. **Full 6-Package Single-Side Worker Guard Hardening (`packages/app/tests/m4-studio-and-heatmap.test.ts`):**
   - Extend both `staticImportRe` and `dynamicImportRe` (`lines 148–151`) from `leather|interchange|assembly` to **`leather|interchange|assembly|horology|cam`** so all 5 non-kernel domain packages + `@sjcad/kernel` root barrel are structurally banned outside `packages/app/src/worker/cad.worker.ts`.
4. **Acyclic `@sjcad/horology` Workspace Dependency Seam (`packages/horology/package.json` & `package-lock.json`):**
   - Add `"@sjcad/assembly": "*"` and `"@sjcad/interchange": "*"` alongside `"@sjcad/kernel": "*"` in `packages/horology/package.json` `dependencies` and sync **`package-lock.json`** via `npm install --package-lock-only` (mandatory so `.github/workflows/ci.yml` `npm ci` passes without lockfile drift; 100% strictly acyclic DAG: neither `@sjcad/assembly` nor `@sjcad/interchange` depends on `@sjcad/horology`; `boundaries.test.ts` stays `5/5 PASS`) so Track B (`MG-2`/`HG-2`) and Wave 6 Close compile cleanly without any Wave 6 track editing `package.json`.
5. **Mandatory Pre-Wave 6 Seam Prep Exit Gate:**
   - `npm run verify` green (`0` errors, `0` warnings, `0` skipped, `E-01` offline COOP/COEP reload PASS, `E-05` PASS, `boundaries.test.ts` `5/5`, `P-13 = 0`).
   - `node scripts/check-bundle-size.mjs` reports strictly **3** `.js` assets totaling **`<= 430,000 B` App JS Brotli `q=11`** (`>= 70.0 KB` headroom), `dist/sw.js < 5,000 B`.
   - Desktop Layer 2 `npm run test:handson` passes **`46/46 PASS` across `01`–`09` at `0.0000%` pixel diff** (empirically certifying `three-browser-vite-plugin.ts` Levers `1D + 1E` cause zero visual/WebGL regressions).
   - Desktop spot check confirms `P-02 <= 800 ms`, `P-07 <= 500 ms` med, and `bench:browser` PASS.

---

### 2. Wave 6 Parallel 3-Track Architectures (Strict `∩ = ∅`, Zero Cross-Track Coupling)

All three existing Wave 1 `AOT-MATH-1` files (`packages/horology/src/{involute-gear,iso-286,tolerance-stack}.ts`) remain **100% read-only** during Wave 6 to eliminate merge contention and guarantee zero regressions on passing `H-04` and `H-05` suites.

#### Track A — `M6.1-HOROLOGY-GEARS` (`packages/horology/src/{gears,horology-parts,quality}/**`, 100% Headless, `+0 B` App JS)
- **Pluggable `WatchGearProfileTable` Registry (`gears/watch-gear-profiles.ts`):**
  - Ships `NIHS_20_02_CLASSICAL_REFERENCE` (public classical textbook proportions, explicitly tagged `provenance: 'classical-reference'`, `normativelyVerified: false`) and runtime registration/injection for owner-licensed `NIHSG_20_30` (`SNG 282030`) / `AFNOR_NF_S80_525` tables with zero copyrighted standard text committed and zero edits to `NORTH-STAR.md` §1.
  - Implements exact center-distance/depthing analysis (`analyzeWatchGearPairDepthing`) and meshing pinion phase `meshingPinionPhaseRad = (Z_p % 2 === 0) ? Math.PI / Z_p : 0`.
- **3D B-Rep Watch Wheel/Pinion & ISO 53 Involute Gear Builders (`gears/watch-gear-builder.ts`, `gears/involute-gear-builder.ts`):**
  - Consumes existing `involute-gear.ts` + Seam Prep's `createPlanarFaceFromCurveLoops` & `createClosedWireFromCurves2D` + `extrudeShape` / `loftWiresShape`.
  - Uses **`N = 25` Chebyshev-roll `interpolated` segments (`interpolatePoints(pts, false)`)** achieving **`H-01 <= 1e-5 mm`** on actual 3D OCCT extruded solids across `m = 0.05–10 mm`.
  - Builds external spur, multi-section **`loft` helical** (`K = max(5, ceil(|twist|/0.15) + 3), isSolid: true, ruled: false`), internal ring gears (outer CCW circle + inner CW tooth loop), and spoked watch wheels/pinions in both `epicycloid` (BSpline) and `ogival` (circular-arc) modes with pointed-tip guard (`< 1e-3 mm` tip chord collapses cleanly to shared apex).
  - Delivers **`H-03`**: `m = 0.05 mm` 60T spoked wheel + 10T pinion valid solids (`maxTol <= 1e-4 mm`), 12-step rotational mesh cycle using **direct `measureOverlapVolume()` (`Common(fuzzy=0)`)** (`0` clean overlap + seeded clash detection, **never** `getMinimumDistance()` in loops), and STEP AP242 round-trip volume delta `<= 1e-5 mm³`.
  - Delivers **`K-07`**: single `horology` session containing `m = 0.05 mm` 60T watch gear + planar `2,000 × 1,000 × 2 mm` panel (`12` tris, avoiding the `A2` §3.2 doubly-curved `5e-4 mm` trap), both valid, `K-01 <= 1e-5 mm`, exact `0.010 mm` separation & `0.050 mm` penetration interference.
- **Horology Movement Blank Generators & `H-06` VDA 4955 Report (`horology-parts/movement-parts.ts`, `quality/vda4955-report.ts`):**
  - Parametric 3D B-Rep builders for mainspring barrel, multi-step watch arbor, and mainplate/bridge blanks (using structural `WatchPlateScrewHoleSpec` with zero Track B imports).
  - Dedicated `analyzeVda4955SubThresholdFeatures(kernel, shapeId, thresholdMm = 0.020)` emitting non-blocking `H-06` export warning counts for `< 0.020 mm` edges and `< 4e-4 mm²` faces while excluding UV pole/apex singularities (`<= 1e-12 mm`) and keeping `X-13` `horology` PDQ (`0.001 mm`) passing cleanly (`P-13 = 0`).
- **CI 2-Core V8 Timeout Rule (`A2` §3.3):** Split multi-solid OCCT suites into dedicated `it(...)` blocks with explicit `30_000 ms` (`H-01`/`H-02`/`K-07`/`H-06`) and `45_000 ms` (`H-03` sweep & STEP round-trip) timeouts.

#### Track B — `M6.2-TOLERANCES-JEWELS` (`packages/horology/src/jewels/**`, 100% Headless, `+0 B` App JS)
- **Friction-Jewel Bearings & Sideshake/Endshake Engine (`jewels/jewel-bearings.ts`):**
  - Wraps read-only `computeFrictionJewelPressFit` (`0.010 mm` default interference per `OWNER-INPUTS.md` §3.6) and `analyzeToleranceStack` (`tolerance-stack.ts`) to evaluate press-fit interference, radial sideshake (`[0.005, 0.015] mm` default), and axial endshake (`[0.010, 0.030] mm` default) stacks — all explicitly tagged `sourceTag: 'reference-default'` with caller overrides until `NIHS 04-04` / Seitz tables are procured.
  - Pure-`BRepKernel` 3D jewel ring + reamed jewel pocket solid builders (`P-13 = 0`).
- **Watch Micro-Fasteners & Steady-Pin Patterns (`jewels/micro-fasteners.ts`):**
  - Nominal geometry envelopes for `S0.3`–`S2.0` watch screws (explicitly tagged `sourceTag: 'reference-default'` pending `NIHS 06-10`; zero licensed thread tolerances committed) plus ISO metric `M0.6`–`M2` miniature screws, steady-pin pattern validator (incl. asymmetric anti-reversal bridge-pin verification), and pure-`BRepKernel` 3D nominal solids (`P-13 = 0`).
- **3D Tolerance Projection, `MG-2` Closer & `HG-2` Jewel/Arbor Subassembly (`jewels/horology-assembly-fits.ts`):**
  - `project3DToleranceContributors(contributors3D, gapUnitDirection)` projecting 3D vector sensitivities into read-only `analyzeToleranceStack()` (`H-04 <= 1e-9`) plus optional ISO 286 bearing-housing hole helper (`JS7`/`K7`/`M7` wrapping `iso-286.ts`).
  - **Completes `MG-2` (`OWNER-INPUTS.md` §5.2):** Two-stage industrial spur gear reducer combining read-only `involute-gear.ts` + Seam Prep `createPlanarFaceFromCurveLoops`, `@sjcad/kernel` ISO 15 `608` bearings & `M5` screws, `iso-286.ts` `H7/g6` sliding & `H7/p6` hub-press fits (`H-05`), axial endplay stack (`H-04`), `@sjcad/assembly` `solveAssemblyMatesV2` (`concentric`/`coincident`/`revolute`/`gear_ratio`, `A-02 <= 1e-6`), `checkAssemblyInterference` (`0` clashes), `extractAssemblyBom`, `computeAssemblyMassProperties`, and `@sjcad/interchange` AP242 XCAF STEP + Bridgeport DRO setup sheet (`H7` reamer/boring-head shop note per `A2` §4.3).
  - **Ships `HG-2` Jewel/Arbor/Plate Fit & Handoff Subassembly (`0` Track A Imports):** Micro-scale wheel-and-pinion pair (built via read-only `involute-gear.ts` + Seam Prep `createPlanarFaceFromCurveLoops`) with stepped arbors, plates, friction-jewel seats, press-fit/sideshake/endshake verification, Tier-1 STEP AP242 export, and companion horology setup sheet (`H-07` turning handoff, `0` G-code tokens). Full combined `HG-2` integration with Track A's epicycloidal/ogival wheel + `H-06` report closes cleanly in Coordinator `chore/wave-6-close`.

#### Track C — `W6-UI` (`packages/app/**` & `docs/handson/**`, Sole UI-Touching Track, Zero Coupling to Tracks A/B)
- Consumes **exclusively already-merged `main` APIs** (`@sjcad/assembly` `M5.2` `solveAssemblyMatesV2`/`applySolvedPosesToAssembly`/`checkAssemblyInterference`; `@sjcad/kernel` `M5.3` `buildSheetMetalPart`/`SHEET_METAL_MATERIAL_PRESETS`/`evaluateSheetMetalDfm`; `@sjcad/interchange` `M5.3` `generateMultiViewHlrDrawing`/`sheetMetalFlatPatternToExport2D`/`exportToSvg`/`exportToDxf`/`createManufacturingSetupSheet`) strictly off-thread inside `packages/app/src/worker/cad.worker.ts`.
- **Lean Worker Setup-Package Composition (`A2` §2.2 Lever 3):** Compose the `machining-setup-package` export inside `cad.worker.ts` directly from already-imported `exportStep` + `createManufacturingSetupSheet` + `generateMultiViewHlrDrawing` (avoiding redundant `cax-if-postprocessor.ts`/`step-roundtrip.ts` pull-in, saving `~3.1 KB` Brotli `q=11`).
- **Compact Shared UI Helpers (`packages/app/src/ui/panel-helpers.ts`):** Reusable `createDrawerHeader`, `createSelectField`, `createNumberField`, `createTabStrip` keeping all new Wave 6 UI panels `<= 3.5 KB` Brotli combined.
- **Strict `01`–`09` Golden Byte-Identity Guard (Option A — `0.0000%` Idle & `09-01` Scrollbar/Click-Target Drift):**
  - Leave `packages/app/src/ui/assembly-panel.ts` **100% untouched** so `09-01.png` has zero `scrollHeight`/scrollbar-thumb shift and zero layout changes (`0.0000%` guaranteed byte-identity!).
  - House all three Wave 6 surfaces — **`Mates & Clash (M5.2)`**, **`Sheet Metal (M5.3)`** (with `Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5` alloy badge + live 3D solid & 1:1 flat-pattern SVG/DXF), and **`HLR 2D Drawing (M5.3)`** (3rd/1st-angle 1:1 SVG preview + DXF/SVG/lean Bridgeport DRO package export) — as **3 tabs inside the new hidden-by-default `MachineryPanel`** (`packages/app/src/ui/machinery-panel.ts`).
  - Trigger `MachineryPanel` via `open-machinery-panel-btn` inside a distinct `INSPECT` overflow CSS class **`.ribbon-group-machinery-overflow { position: absolute; left: 1500px; top: 4px; bottom: 4px; }`** (strictly past `assemblyGroup` at `left: 1320px` and past `09-01`'s scrolled right edge — never reusing `.ribbon-group-inspect-overflow`, which would overlap `open-assembly-panel-btn`!).
- **Mandatory ADR `013` Layer 2 Hands-On Script:** `10-w6-mates-sheet-metal-hlr.handson.ts` (`4` real pointer/keyboard steps, `0` `window.__*` hooks, `PROVED_FAIL` blank-draw control, full `01`–`10` regression PASS with `01`–`09` byte-identical).

---

### 3. Locked Wave 6–7 `P-18` App JS Brotli `q=11` Budget Allocation Table (`A2` §2.3)

`DEFAULT_JS_LIMIT_BYTES = 500_000` and `DEFAULT_WASM_LIMIT_BYTES = 5_000_000` in `scripts/check-bundle-size.mjs` remain **100% immutable**.

| Phase / Track | Target Chunk(s) | Exact Budget Delta (Brotli `q=11`) | Cumulative App JS | Remaining Reserve vs `500,000 B` | Enforcement Gate |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Baseline `main` (`1f090cd`)** | All `3` `*.js` assets | — | `448,792 B` | `51,208 B` | Measured (`check:bundle`) |
| **Pre-Wave 6 Seam Prep (`chore/wave-6-seam-prep`)** | Tier 1 (`three-browser-vite-plugin.ts` `1D+1E` + `tsconfig*.json`/`eslint.config.mjs` + `occt-wasm-vite-plugin.ts` `3B+4A` + 2 `BRepKernel` curve-loop methods `+0.4 KB` + `horology\|cam` guard + `packages/horology/package.json` & `package-lock.json` sync) | **`-20,400 B`** | **`~428,400 B`** | **`~71,600 B`** | **Hard Gate: `<= 430,000 B` (`3` `.js` assets, `0.0000%` `01`–`09` golden diff)** |
| **Wave 6 Track A (`M6.1-HOROLOGY-GEARS`)** | `@sjcad/horology` (`gears/**`, `horology-parts/**`, `quality/**` — headless) | **`+0 B`** | `<= 430,000 B` | `>= 70,000 B` | **Hard Gate: `+0 B` (`<= 430,000 B`)** |
| **Wave 6 Track B (`M6.2-TOLERANCES-JEWELS`)** | `@sjcad/horology` (`jewels/**` — headless) | **`+0 B`** | `<= 430,000 B` | `>= 70,000 B` | **Hard Gate: `+0 B` (`<= 430,000 B`)** |
| **Wave 6 Track C (`W6-UI`)** | `cad.worker` (`M5.2` mates+clash `+10.6 KB` + `M5.3` sheet-metal+HLR `+9.3 KB` + lean setup-package & RPCs `+3.0 KB`) + `index` (`panel-helpers.ts`, 3-tab `MachineryPanel` `+3.5 KB`; `assembly-panel.ts` untouched) | **`<= +29,500 B`** *(lean target `<= +26,500 B`)* | **`<= 458,000 B`** *(target **`<= 455,000 B`**)* | **`>= 42,000 B`** *(target **`>= 45,000 B`** + `5.0 KB` Lever `1B` reserve = **`>= 50.0 KB`**)* | **Hard Post-Wave 6 Gate: `<= 458,000 B` (lean target `<= 455,000 B`)** |
| **Wave 7 Reserve (`M6.3` Kinematics + Horology UI)** | `@sjcad/horology` worker (`~+10 KB`) + Horology UI (`~+4 KB`), offset by Lever `1B` (`-5.0 KB` net) | `~+9,000 to +14,000 B` | `<= 467,000 B` | **`>= 33,000 B`** | Milestone 7 CAM UI Reserve (`>= 33–38 KB`) |
| **Milestone 7 Reserve (Multi-Axis CAM UI)** | `@sjcad/cam` worker + CAM Panel + Toolpath Overlay | `<= 33,000 B` | **`<= 500,000 B`** | **`>= 0 B`** | `scripts/check-bundle-size.mjs` (immutable) |

*(Kernel WASM remains `4,620,162 B <= 5,000,000 B` with zero WASM rebuild required for Wave 6.)*

---

### 4. Preserved Declared Gaps & Zero-Fabrication Honesty Ledger
- **Declared Gaps Preserved Unchanged (ADR `011`):** `H-07` (Swiss-type turning CAM — Tier-1 STEP AP242 + setup sheet handoff per Owner Q4/`G-09`), `D-02` (full dimensioned drawings), `X-04` (full semantic STEP PMI), `A-04` (`>= 2,000` parts), `A-09` (rigid-body dynamics).
- **Honest `Unverified — needs spike` / `TODO-OWNER` Discipline:**
  - `NIHS 20-02` vs `NIHSG 20-30` (`SNG 282030`) / AFNOR `NF S80-525`/`526` remains `TODO-OWNER` until FH replies (`OWNER-INPUTS.md` §4 & §8 #1). `NIHS_20_02_CLASSICAL_REFERENCE` is tagged `provenance: 'classical-reference'`, `normativelyVerified: false`; `NORTH-STAR.md` §1 is untouched.
  - Friction-jewel press-fit (`0.010 mm` default), sideshake/endshake bands, and `S0.3`–`S2.0` screw nominal envelopes remain explicitly tagged `sourceTag: 'reference-default'` until `NIHS 04-04` and `NIHS 06-10` are procured.
  - `three-browser-vite-plugin.ts` live Chromium WebGL + Layer 2 `01`–`09` `0.0000%` parity is empirically verified in Pre-Wave 6 Seam Prep before any Wave 6 track branches.
  - Mixed-scale `horology` viewport deflection clamp (`Math.max(5e-4, bboxDiagMm * 1e-4)` for bodies with `bboxDiagMm > 100 mm`) is scheduled into Wave 7 Horology UI (`M6.3`) while keeping `K-07`'s `2000 × 1000 × 2 mm` panel planar (`12` tris) in Wave 6.

---

## Consequences

- **Positive:** Ships `M6.1` (`K-07`, 3D B-Rep `H-01`, pluggable `H-02`, `H-03`, `H-06`), `M6.2` (`H-04`/`H-05` jewels & micro-fasteners, closing `MG-2` & unblocking/closing `HG-2`), and `W6-UI` (interactive `M5.2` Mates/Interference & `M5.3` Sheet-Metal/HLR workbench) in one 3-track parallel wave with proven `∩ = ∅` file ownership, zero cross-track coupling, zero WASM rebuild, `>= 42–45 KB` post-Wave-6 App JS reserve (`>= 47–50 KB` incl. Lever `1B`), and `100%` 6-package main-thread import enforcement.
- **Risks & Mitigations:**
  - *`three-browser-vite-plugin.ts` silent drift on future `three` upgrade:* Mitigated by exact-match build-time assertions and mandatory Seam Prep Layer 2 `46/46 PASS` at `0.0000%` diff.
  - *`09-01.png` golden regression or ribbon click-target collision:* Mitigated by leaving `packages/app/src/ui/assembly-panel.ts` 100% untouched (housing all 3 Wave 6 tabs inside hidden-by-default `MachineryPanel`) and placing `open-machinery-panel-btn` in a distinct `.ribbon-group-machinery-overflow { position: absolute; left: 1500px; top: 4px; bottom: 4px; }` past `assemblyGroup` (`left: 1320px`).
  - *CI 2-core V8 coverage timeouts on `m = 0.05 mm` multi-solid suites:* Mitigated by mandatory direct `measureOverlapVolume()` (`37×` faster than `getMinimumDistance()`) in `H-03` sweeps and explicit `30_000–45_000 ms` Vitest timeouts per split `it(...)` block.
  - *Track C context ceiling (`55–63%` target, `70%` hard cap):* Mitigated by an explicit `W6-UI-a`/`W6-UI-b` checkpoint valve in Track C's brief.
