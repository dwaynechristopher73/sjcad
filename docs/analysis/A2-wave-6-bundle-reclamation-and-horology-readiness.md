# SJ Cad Analysis A2 — Wave 6 `P-18` Structural Bundle Reclamation, Micro-Scale Horology Compute/CI Budget & Shop Hardware Readiness

- **Author:** Alexander Hamilton (`@hamilton-analyst`, Principal Software & Hardware Analyst)
- **Date:** 2026-11-27
- **Branch & Verified Base Commit:** `docs/plan-wave-6` (branched from clean `main` `1f090cd`, Wave 5 / Milestone 5 `100%` merged green, `83/112` measured, `83/83 PASS`, `P-18 = 448,792 B` JS / `4,620,162 B` WASM)
- **Target Audience:** John Adams (`@adams`, Planner — ADR `016` & `WAVE-6-MANIFEST.md` gates), Benjamin Franklin (`@franklin`, Researcher — `R9` cross-check), George Washington & Continental Army (`@washington` / `@continental-builder` — Pre-Wave 6 Seam Prep & Wave 6 tracks), John Jay (`@jay` — Layer 1–3 QA gates)
- **North Star Lock:** `docs/architecture/NORTH-STAR.md` remains `100%` immutable; **zero** weakening of `P-18` (`<= 500,000 B` App JS / `<= 5,000,000 B` Kernel WASM static Brotli `q=11`), numeric tolerances, or ADR `011`/`013` gates.
- **Host Fingerprint (Measured Telemetry):** `desktop` — AMD Ryzen 9 3950X (16c/32t), `31.25 GiB` RAM, NVIDIA GeForce RTX 3060 (`12 GiB` VRAM), Linux x64, Node `v26.13.1`, Vite `6.4.6`, Rollup `4.68.8`, esbuild `0.25.12`, `three@0.175.0`, `occt-wasm@5.18.6-sjcad.1`.

---

## 1. Executive Verdict & Go/No-Go Matrix

### Overall Verdict: **CONDITIONAL GO FOR WAVE 6 (Mandatory Pre-Wave 6 `P-18` Structural Reclamation Before `W6-UI` Branches)**

Wave 6 (`M6.1` Horology Gear & Escapement Kernels, `M6.2` Jewel Bearings / ISO 286 / Tolerance Stack-Up / `MG-2` & `HG-2`, and `W6-UI` interactive `M5.2` Mates/Interference + `M5.3` Sheet-Metal/HLR workbench) is **compute-feasible with zero WASM rebuild**, **provided Pre-Wave 6 Seam Prep (`chore/wave-6-seam-prep`) reclaims `21.0–26.7 KB` of App JS Brotli `q=11` BEFORE `W6-UI` branches**.

**Why Pre-Wave 6 JS Reclamation Is Non-Negotiable (Measured Empirical Proof):**
1. Wave 5 closed at **`448,792 B / 500,000 B`** (`51,208 B` / `51.2 KB` remaining).
2. In-memory Vite/Rollup profiling proves that merely importing the merged `M5.2` + `M5.3` headless functions into `cad.worker.ts` for `W6-UI` adds **`+23,190 B` Brotli `q=11`** (`+10,624 B` `M5.2` + `+12,332 B` `M5.3`, or `+19,820 B` if `cad.worker.ts` composes STEP + DRO + HLR without duplicating `buildMachiningSetupPackage`!). Including `W6-UI` RPC handlers (`~+3.0 KB`) and UI panels (`~+3.5 KB`), `W6-UI`'s gross footprint is **`+26.3–29.7 KB`**.
3. Without Pre-Wave 6 reclamation, App JS would jump to **`~475–479 KB`**, leaving **`< 25 KB`** for ALL of `M6.1`–`M6.3` Horology UI AND Milestone 7 Multi-Axis CAM UI — hitting a fatal `P-18` wall in Wave 7.
4. Empirical Vite `build({ write: false })` profiling proves **`20,984 B` (Tier 1, zero viewport code edits)** to **`26,692 B` (Tier 2, incl. preview geometry trimming)** of repeatable, zero-visual-regression App JS Brotli `q=11` savings are immediately reclaimable in Pre-Wave 6 Seam Prep — resetting pre-Wave-6 App JS to **`427,808 B` (`72.2 KB` headroom)** or **`422,100 B` (`77.9 KB` headroom)** and guaranteeing **`>= 42–51 KB` reserve** entering `M6.3` + Milestone 7 CAM!

### Go/No-Go Gate Matrix

| Gate / Requirement | Target / Invariant | Verified `main` (`1f090cd`) | Wave 6 Projected / Post-Fix | Status | Action Owner |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`P-18` App JS (`q=11`)** | `<= 500,000 B` (`>= 40–55 KB` post-W6 reserve) | `448,792 B` (`51.2 KB` margin) | Tier 1 Seam Prep `427,808 B` -> Post-W6 `<= 455,000 B` (**`>= 45.0 KB`** reserve; Tier 2 `<= 449,500 B` / **`>= 50.5 KB`**!) | **WARN -> PASS** | `@adams` / Pre-W6 Seam Prep |
| **`P-18` Kernel WASM (`q=11`)** | `<= 5,000,000 B` (`<= 4.8 MB` budget) | `4,620,162 B` (`379.8 KB` margin) | `4,620,162 B` (**0 WASM rebuild needed for W6!**) | **PASS** | `@franklin` / `@washington` |
| **`P-12` Horology WASM Heap** | `<= 2.5 GB` (`2.0 GiB` compiled max) | `0.125 GiB` (`128.0 MiB`) | **`128.0 MiB` (`0.125 GiB`)** measured across `Z = 10/60/120` `m = 0.05 mm` gears + `K-07` | **PASS** | `@washington` (`M6.1`/`M6.2`) |
| **`K-07` Mixed-Scale Tessellation** | `m = 0.05 mm` gear + `2,000 mm` panel valid | `not yet measured` (`M6.1`) | Planar `2000×1000×2` panel = `12` tris (`0.5 ms`); **TRAP:** doubly-curved `R = 50 mm` sphere @ `5e-4 mm` timed out `> 30 s`! Guard viewport deflection. | **GO (GUARDED)** | `@adams` / `@washington` |
| **`H-03` Mesh-Cycle CI Runtime** | `0` overlap across cycle, `< 10 min` CI `coverage` | `not yet measured` (`M6.1`) | Direct `Common(fuzzy=0)` = **`969 ms`** (`12` steps, `R9`); **FORBID `distanceBetween` in loops** (`35.8 s`, `37×` slower!); mandate `30_000–45_000 ms` Vitest timeouts | **GO (GUARDED)** | `@washington` / `@jay` |
| **Dependency & License Hygiene** | `0` duplicate majors, `0` runtime GPL, `0` licensed tables | `415` lock entries, `0` dupes, `0` GPL, `0` NIHS tables | Preserved (`WatchGearProfileTable` plug-in, `0` committed NIHS/ISO/AFNOR tables) | **PASS** | `@jay` |
| **`HG-1` Watch Case Casting** | DLP `19–50 µm` + flasks `2.5×4`–`4×6 in` + `OR-03` | `OR-03` presets & flask advisory shipped (`W5`) | Envelopes fit cleanly; enforce `+0.3–0.5 mm` post-cast machining stock on movement seat & `TODO-OWNER` Test 2 shrink | **GO (`TODO-OWNER`)** | Owner / `@washington` |
| **`HG-2` Wheel/Pinion & `H-06`/`H-07`** | `m = 0.05–0.15 mm`, `< 0.020 mm` warn, `0.01 mm` jewel | `iso-286.ts` + `involute-gear.ts` shipped | `120` sub-`0.020 mm` tip edges (`H-06`); `H-07` Swiss turning `DECLARED-GAP` -> AP242 + setup sheet; `NIHS` procurement open | **GO (`TODO-OWNER`)** | `@franklin` / `@washington` |
| **`MG-2` Gear Reducer (`H7/g6`)** | `H7/g6` & `H7/p6` fits vs Bridgeport DRO / CNC | `M5.2` mates + `iso-286.ts` (`H-05`) shipped | Fits Bridgeport (`762×305×406 mm`), Haas, Tormach; requires boring head / `H7` reamer for `IT7` bores & precision-ground shafts | **GO (`TODO-OWNER`)** | `@washington` (`M6.2`) |

---

## 2. Pillar 1A — `P-18` App JS Structural Bundle Reclamation Audit

### 2.1 Exact Baseline Bundle Breakdown (`main` `1f090cd` / `a9f6e59`)

Measured directly via `node scripts/check-bundle-size.mjs` against `packages/app/dist/assets/` and cross-checked via programmatic Vite `6.4.6` `build({ write: false })` Rollup `generateBundle` inspection (`0` tracked files modified):

| Asset (`packages/app/dist/assets/`) | Kind | Raw Bytes | Brotli `q=11` Bytes | Share of App JS | Notes |
| :--- | :---: | ---: | ---: | ---: | :--- |
| `index-CkbAEsId.js` | `JS` | `1,067,269 B` | **`223,622 B`** | `49.8%` | Main thread (`three@0.175.0` + UI/PMs/Panels + Sketch + Viewport) |
| `cad.worker-DJtqgFCU.js` | `JS` | `884,294 B` | **`202,220 B`** | `45.1%` | Dedicated Web Worker (`kernel` + `leather` + `interchange` + `clipper2-ts` + `occt-wasm` TS + `assembly`) |
| `occt-wasm-CDrcLAa-.js` | `JS` | `71,526 B` | **`22,950 B`** | `5.1%` | Single deduplicated Emscripten ES6 pthread runtime (ADR `015`) |
| **App JS Total (`P-18`)** | **`JS`** | **`2,023,089 B`** | **`448,792 B`** | **`100.0%`** | **Limit `500,000 B` -> `51,208 B` (`51.2 KB`) headroom** |
| `occt-wasm-BOTzB_Y6.wasm` | `WASM` | `19,268,669 B` | **`4,620,162 B`** | — | Limit `5,000,000 B` (`4,800,000 B` internal target); `379.8 KB` / `179.8 KB` headroom |
| **Combined `P-18` Total** | **All** | `21,291,758 B` | **`5,068,954 B`** | — | `5.069 MB <= 5.500 MB` (`PASS`; `dist/sw.js = 2,315 B < 5,000 B`) |

*(Note: `scripts/check-bundle-size.mjs:100-126` sums EVERY `*.js` asset under `packages/app/dist/assets/`. Consequently, dynamic `import()` code-splitting does **not** reduce `P-18`; only genuine dead-code elimination, dependency pruning, and structural code consolidation lower `P-18`.)*

#### Exact Subsystem Decomposition (Measured via Rollup `output.modules` + `esbuild` + Brotli `q=11`)

| Chunk & Subsystem | Rendered Pre-Minified | Minified Raw | Standalone Brotli `q=11` | Top Module Contributors (Rendered Bytes) |
| :--- | ---: | ---: | ---: | :--- |
| **`index` — `three.module.js`** | `583,957 B` | `334,932 B` | **`66,061 B`** | `WebGLRenderer`, `ShaderChunk`, `ShaderLib`, `WebXRManager`, `PMREMGenerator`, `WebGLShadowMap` |
| **`index` — `three.core.js`** | `773,273 B` | `213,827 B` | **`46,859 B`** | Math, Geometries (`Extrude`/`Lathe`/`Shape` + `Earcut`/`ShapeUtils`/curves), Materials, Raycaster |
| **`index` — `app:ui-panels-ribbon`** | `190,702 B` | `115,751 B` | **`24,891 B`** | `studio-drawer.ts` (`73.9 KB`), `ribbon.ts` (`42.1 KB`), `sketch-advanced-popover.ts` (`15.3 KB`), `surface-analysis-panel.ts` (`13.9 KB`), `assembly-panel.ts` (`12.0 KB`) |
| **`index` — `@sjcad/kernel` subpaths** | `144,513 B` | `79,726 B` | **`19,106 B`** | `sketch-modify.ts` (`92.0 KB`), `sketch-project-text.ts` (`28.5 KB`), `sketch-spline.ts` (`13.0 KB`), `nurbs-eval.ts` (`4.4 KB`), `precision-profile.ts` (`3.8 KB`), `sketch-schema.ts` (`2.5 KB`) |
| **`index` — `app:sketch`** | `162,227 B` | `83,550 B` | **`18,605 B`** | `sketch-session.ts` (`83.0 KB`), `sketch-overlay.ts` (`69.3 KB`), `sketch-snapping.ts` (`9.8 KB`) |
| **`index` — `app:viewport`** | `137,931 B` | `69,418 B` | **`16,927 B`** | `viewport.ts` (`81.5 KB`), `topology-picker.ts` (`17.2 KB`), `datum-renderer.ts` (`12.9 KB`), `surface-analysis-overlay.ts` (`7.4 KB`), `assembly-renderer.ts` (`7.3 KB`) |
| **`index` — `app:ui-pm`** | `156,587 B` | `91,132 B` | **`15,992 B`** | `property-manager.ts` (`62.2 KB`), `property-manager-construct.ts` (`59.1 KB`), `property-manager-m34c.ts` (`35.3 KB`) |
| **`index` — `app:ui-drafts-state`** | `125,728 B` | `75,321 B` | **`15,301 B`** | `m3-construct-drafts.ts` (`42.2 KB`), `state.ts` (`30.4 KB`), `m34c-drafts.ts` (`26.7 KB`), `m3-dressing-drafts.ts` (`16.2 KB`) |
| **`index` — `app:other` (`main.ts` etc.)** | `78,980 B` | `52,503 B` | **`10,345 B`** | `main.ts` (`72.9 KB`), `autosave-store.ts`, `register-sw.ts`, `perf-telemetry.ts` |
| **`index` — `three:addons`** | `38,459 B` | `19,905 B` | **`3,893 B`** | `OrbitControls.js` (`38.5 KB`; `3,483 B` incremental merged cost) |
| **`index` — `app:worker` (`cad-client.ts`)** | `14,867 B` | `8,728 B` | **`1,919 B`** | Main-thread typed Worker RPC client |
| **`worker` — `@sjcad/kernel`** | `922,248 B` | `479,475 B` | **`93,985 B`** | `occt-wasm-kernel.ts` (`241.0 KB`), `document-session.ts` (`162.4 KB`), `constraints.ts` (`63.8 KB`), `feature-schema.ts` (`60.6 KB`), `document-persistence.ts` (`59.2 KB`), `dogleg-solver.ts` (`52.8 KB`) |
| **`worker` — `@sjcad/leather`** | `324,172 B` | `169,950 B` | **`43,959 B`** | `squish-solver.ts` (`34.6 KB`), `nester.ts` (`30.3 KB`), `squish-back.ts` (`26.7 KB`), `stitch-line.ts` (`26.3 KB`), `analytic-unroll.ts` (`21.9 KB`) |
| **`worker` — `@sjcad/interchange`** | `221,119 B` | `125,357 B` | **`33,649 B`** | `dxf-exporter.ts` (`35.9 KB`), `setup-sheet.ts` (`26.1 KB`), `export-2d-ir.ts` (`25.8 KB`), `knife-kinematics.ts` (`19.3 KB`) |
| **`worker` — `clipper2-ts`** | `219,075 B` | `86,345 B` | **`19,027 B`** | `Engine.js` (`119.4 KB`), **`RectClip.js` (`35.6 KB`, UNUSED!)**, `Core.js` (`27.4 KB`), `Offset.js` (`27.4 KB`), `Clipper.js` (`5.3 KB`), **`Minkowski.js` (`4.1 KB`, UNUSED!)** |
| **`worker` — `cad.worker.ts`** | `93,119 B` | `54,577 B` | **`16,151 B`** | Worker RPC router & command handlers |
| **`worker` — `occt-wasm` TS** | `125,059 B` | `43,237 B` | **`9,839 B`** | `index.js` (`103.1 KB` — **`100` of `221` methods UNUSED!**), `types.js` (`11.3 KB`), `xcaf-document.js` (`10.6 KB`) |
| **`worker` — `@sjcad/assembly`** | `22,338 B` | `12,773 B` | **`3,439 B`** | `M5.1` DAG, BOM, mass properties, `se3.ts` (`M5.2` not yet wired into worker) |
| **`worker` — `surface-analysis-overlay`** | `1,230 B` | `768 B` | **`370 B`** | Pure colormap RGB functions (`three` cleanly stripped) |

*(Cross-chunk duplication between `index` and `cad.worker` is already minimal after Wave 4–5 cleanup: only `sketch-spline.ts` `13.0 KB/7.0 KB`, `nurbs-eval.ts` `4.4 KB/34.0 KB`, `precision-profile.ts` `3.8 KB/2.2 KB`, `sketch-schema.ts` `2.5 KB/0.8 KB`, `parameter-types.ts` `0.4 KB/1.7 KB`, and `surface-analysis-overlay.ts` `7.4 KB/1.2 KB`.)*

---

### 2.2 Quantified Structural Reclamation Levers (All Empirically Measured via In-Memory Vite Builds)

#### Lever 1 — `three@0.175.0` Tree-Shaking, Dead Shaders & Dead WebGL Subsystems (`index-*.js`)
Static grep across `packages/app/src/**` confirms SJ Cad uses **strictly 5 Three.js materials** (`MeshStandardMaterial`, `MeshBasicMaterial`, `LineBasicMaterial`, `LineDashedMaterial`, `PointsMaterial`) and makes **zero** references to `WebXR` (`.xr`), `shadowMap`, `PMREMGenerator`, `envMap`/`scene.environment`, `Fog`, `morphtargets`, `skinning`, `MeshLambertMaterial`, `MeshPhongMaterial`, `MeshToonMaterial`, `MeshMatcapMaterial`, `MeshNormalMaterial`, `MeshDepthMaterial`, `ShadowMaterial`, or `SpriteMaterial`.

| Sub-Lever | Exact Mechanism & Target | Measured Brotli `q=11` Delta | Risk & Golden Parity (`01`–`09`) | Placement Recommendation |
| :--- | :--- | ---: | :--- | :--- |
| **1A — Named imports (`import * as THREE` -> `{ ... }`)** | Rewrite namespace imports across `packages/app/src/viewport/*.ts` | **`0 B`** | None — **empirically proved myth**: Rollup `4.68` already statically tree-shakes `THREE.Foo` accesses on ESM namespaces! | **Skip (0 B ROI)** |
| **1D — Prune 13 unused `ShaderLib` templates + 47 unused `ShaderChunk` GLSL vars** | `enforce: 'pre'` `load(id)` plugin (`three-browser-vite-plugin.ts`) targeting `three/build/three.module.js`, blanking ONLY unused material shaders & chunks (`lambert`, `phong`, `toon`, `matcap`, `normal`, `depth`, `shadow`, `sprite`, `background`, `equirect`, `fog`, `skinning`, `morphtarget`, `envmap`, `clearcoat`, `iridescence`, `transmission`, `bumpmap`, `aomap`, `lightmap`), keeping 100% of `basic`, `physical`/`standard`, `linedashed`, `points` GLSL intact | **`-7,809 B`** | **Low** — `0.0000%` pixel change on `01`–`09` goldens; assert exact replacement counts at build time so any future `three` upgrade fails loudly | **Pre-Wave 6 Seam Prep (Mandatory)** |
| **1E — Stub browser-unused `WebXRManager` / `Controller` / `DepthSensing`, `PMREMGenerator`, `WebGLShadowMap`, `WebGLMorphtargets`, `WebGLCubeUVMaps`** | Same `three-browser-vite-plugin.ts` (`enforce: 'pre'`, `load(id)`) replacing dead WebGL subsystems with minimal no-op stubs preserving exact `WebGLRenderer` constructor/render property contracts (`enabled=false`, `isPresenting=false`, `render(){}`, `dispose(){}`) | **`-7,930 B`** *(incremental on top of `1D`; **`-15,739 B`** combined `1D + 1E`!)* | **Low-Moderate** — `0.0000%` pixel change on `01`–`09`; verified against Playwright `E-05`, `bench:browser` (`P-09`/`P-10`), and Layer 2 `01`–`09` in Seam Prep | **Pre-Wave 6 Seam Prep (Mandatory)** |
| **1B — Replace 7 preview-only Three.js geometries (`ExtrudeGeometry`, `ShapeGeometry`, `LatheGeometry`, `SphereGeometry`, `BoxGeometry`, `WireframeGeometry`, `ArrowHelper`)** | Replace draft-preview-only constructors in `viewport.ts:1724,2396-2590` and `surface-analysis-overlay.ts:338` with a ~60-line pure-TS `BufferGeometry` preview builder (elides `ShapeUtils`, `Earcut`, `CatmullRomCurve3`, `CubicBezierCurve3`, `EllipseCurve` from `three.core.js`) | **`-5,716 B`** *(net **`~-4,800 to -5,200 B`** after ~60-line TS builder)* | **Moderate** — touches live draft preview geometry in `viewport.ts` (must verify Layer 2 `01`–`09` & `08-01` draft arrow) | **Optional Seam Prep Tier 2 OR Locked Wave 7 Pre-CAM Reserve** |
| **1C — Replace `OrbitControls.js`** | Custom camera orbit controller | **`<= -3,483 B`** *(gross before replacement -> `~-1.5 KB` net)* | **High** — touch/damping/pan/zoom parity risk for tiny net gain | **Skip (Low ROI)** |

#### Lever 2 — PropertyManager & Drawer DOM Builder Consolidation (`index-*.js`)
Auditing `property-manager.ts` (`62.2 KB`), `property-manager-construct.ts` (`59.1 KB`), `property-manager-m34c.ts` (`35.3 KB`), `studio-drawer.ts` (`73.9 KB`), `surface-analysis-panel.ts` (`13.9 KB`), and `assembly-panel.ts` (`12.0 KB`) totals **`256,440 B` rendered / `32,522 B` standalone Brotli `q=11`** (`697` `createEl()` calls, `75` `createEl('option')` calls, `85` `populateSelect` calls, `10` close headers/alert banners).

- **Empirical Brotli `q=11` Reality Check:** Simulating extraction of `opt(value, label)` across `studio-drawer`/`surface-analysis-panel`/`assembly-panel` (`72` calls) plus shared `syncSel` (`populateSelect`) across `property-manager-{construct,m34c}.ts` yielded **`+150 B` (`223,622 -> 223,772 B`)**! Why? Brotli `q=11`'s 4 MB LZ77 dictionary ALREADY compresses repeated `createEl('option', ...)` and `populateSelect` idioms at `> 5:1`, while adding cross-module wrapper calls introduces new call-site tokens.
- **Honest Engineering Verdict:**
  - Do **NOT** bank Pre-Wave 6 byte reclamation on superficial DOM helper extraction across existing PMs (it saves `~0 B` Brotli while risking `01`–`09` golden churn!).
  - Full schema-driven rewriting of the 3 PM controllers (`156.6 KB` rendered / `15,992 B` standalone Br11) could reclaim an estimated **`~-2,500 to -4,000 B`** (`Unverified — needs spike`), but carries high test/golden churn for Wave 6.
  - **Recommended Action for `W6-UI` (Track C):** Introduce a compact shared `packages/app/src/ui/panel-helpers.ts` (`createDrawerHeader`, `createSelectField`, `createNumberField`, `createTabStrip`) **for new Wave 6–7 panels (3-tab `MachineryPanel` housing `Mates & Clash (M5.2)`, `Sheet Metal (M5.3)`, and `HLR 2D Drawing (M5.3)` while leaving `assembly-panel.ts` untouched, plus future Horology/CAM panels)** so new UI panels cost **`<= 3.5 KB` Brotli combined** instead of repeating `studio-drawer.ts`'s `10 KB` footprint.
  - *(Side Note on `sketch-modify.ts` + `sketch-project-text.ts`: empirically measured at **`13,829 B`** incremental Brotli in `index-*.js`, kept on the main thread for synchronous `sketch-session.ts` responsiveness & pure-Node `sketch-session.test.ts`; offloading them to `cad.worker.ts` only yields `~-2.1 KB` net combined `P-18` per `A1` §2.3, so keep on main thread.)*

#### Lever 3 — `cad.worker.ts` Headless Pull-In Audit & Exact Measured `W6-UI` Cost (`cad.worker-*.js`)
Empirically measured by injecting real Wave 5 `M5.2` + `M5.3` exports directly into `cad.worker.ts` via in-memory Vite `build({ write: false })`:

| Worker Module / Lever | Target Package(s) | Measured `cad.worker-*.js` Brotli `q=11` Delta | Notes & Engineering Action |
| :--- | :--- | ---: | :--- |
| **`W6-UI` — `M5.2` Mate Solver (`solveAssemblyMatesV2`, `applySolvedPosesToAssembly`, `validateAssemblyMateConstraint`)** | `@sjcad/assembly` | **`+9,345 B`** | Full 19-mate `SE(3)` LM + sparse `LDL^T` + KKT limits + QR/SVD diagnostics |
| **`W6-UI` — `M5.2` Exact Interference (`checkAssemblyInterference`)** | `@sjcad/assembly` | **`+1,059 B`** | 3-stage SAP + lazy `locateShape` + `getMinimumDistance` + `measureOverlapVolume` |
| **`W6-UI` — `M5.2` Combined** | `@sjcad/assembly` | **`+10,624 B`** | Both `M5.2` engines together |
| **`W6-UI` — `M5.3` Sheet Metal (`buildSheetMetalPart`, `SHEET_METAL_MATERIAL_PRESETS`, `evaluateSheetMetalDfm`, `exportSheetMetalFlatPatternSvg/Dxf`)** | `@sjcad/kernel` + `@sjcad/interchange` | **`+6,727 B`** | Dual 3D/2D bend-tree builder + flat pattern DXF/SVG |
| **`W6-UI` — `M5.3` Orthographic HLR (`generateMultiViewHlrDrawing`)** | `@sjcad/interchange` | **`+2,525 B`** | 6-ortho + `iso` analytic HLR multi-view layout & exact rational NURBS ellipses |
| **`W6-UI` — `M5.3` Setup Package (`buildMachiningSetupPackage`)** | `@sjcad/interchange` | **`+5,845 B` standalone** *(~`+3,080 B` net on top of HLR)* | Pulls `step-roundtrip.ts` + `cax-if-postprocessor.ts` (`+3.1 KB` net). **Optimization:** `cad.worker.ts` already exports STEP + `createManufacturingSetupSheet` + `generateMultiViewHlrDrawing` — composing the package in `cad.worker.ts` (or using `buildMachiningSetupPackage` only if Tier 1/2 headroom allows) saves **`~3.1 KB`**! |
| **`W6-UI` — `M5.2` + `M5.3` ALL Combined (incl. `buildMachiningSetupPackage`)** | All above | **`+23,190 B`** | `cad.worker`: `202,220 -> 225,410 B` (before RPC/UI code) |
| **`W6-UI` — `M5.2` + `M5.3` Lean (composing STEP + DRO + HLR in worker)** | All above minus `cax-if` dup | **`~+20,100 B`** | Saves `~3.1 KB` while delivering 100% of `W6-UI` user features |
| *(Future Wave 7 Forecast)* `@sjcad/horology` existing pure math (`involute` + `iso-286` + `tolerance-stack`) | `@sjcad/horology` | **`+3,956 B`** | Confirms Horology UI in Wave 7 will have a lean worker footprint (`~+8–11 KB` total incl. M6.1/M6.2 builders) |
| **Lever 3B — Stub unused `clipper2-ts/dist/{RectClip,Minkowski}.js`** | `clipper2-ts` (`worker.plugins`) | **`-2,926 B`** | **Zero risk:** static grep confirms `0` calls to `RectClip64`, `RectClipLines64`, or `Minkowski` anywhere in SJ Cad (`cad.worker`: `202,220 -> 199,294 B`) |

#### Lever 4 — `occt-wasm` JS Glue & TS Wrapper Audit (`occt-wasm-*.js` + `cad.worker-*.js`)
- **`occt-wasm-CDrcLAa-.js` (`71,526 B` raw, `22,950 B` Brotli `q=11`):** Byte audit confirms **zero** remaining `node:` imports (`assert=0`, `WebSocket=false`, `embind=false`). The remaining `MEMFS` VFS (`~8 KB` Brotli) is required at runtime by OCCT's STEP reader/writer (`STEPControl_Reader`/`Writer`). **Verdict:** Already near theoretical minimum (`~0 B` reclaimable without WASM rebuild).
- **Lever 4A — Prune 100 Unused `OcctKernel` TS Wrapper Methods in `occt-wasm/dist/index.js` (`occt-wasm-vite-plugin.ts`):**
  - Static audit of `node_modules/occt-wasm/dist/index.js` vs `packages/kernel/src/adapter/occt-wasm-kernel.ts` shows **`221` class methods total — `121` used, `100` completely unused** (e.g., `toSTL`, `fromSTL`, `toOBJ`, `toGLB`, `toIGES`, `fromIGES`, `renderSVG`, `renderMultiviewSVG`, `makePipe`, `makeWedge`, etc.).
  - Pruning unused prototype methods inside `occt-wasm-vite-plugin.ts` (strictly in Vite browser builds; Node Vitest untouched) via an explicit **denylist of proven-unused non-CAD methods** (never stripping `makeWire`, `healWire`, `makeFace`, `addHolesInFace`, `interpolatePoints`, `makeArcEdge`, `makeLineEdge`, `makeCircleEdge`, `loft`, `sweepFull`, `distanceBetween`, `projectEdges`, `located`, `xcaf*`!) empirically saves **`-2,319 B` Brotli `q=11`** (`cad.worker`: `202,220 -> 199,901 B`).

#### Combined Reclamation Proof (Measured End-to-End in One In-Memory Vite Build)

| Reclamation Package | Levers Included | `index-*.js` (Br11) | `cad.worker-*.js` (Br11) | `occt-wasm-*.js` (Br11) | Total App JS (Br11) | Net Reclaimed | Headroom to `500 KB` |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Baseline `main` (`1f090cd`)** | None | `223,622 B` | `202,220 B` | `22,950 B` | **`448,792 B`** | `0 B` | `51,208 B` |
| **Tier 1 (RECOMMENDED Pre-Wave 6 Seam Prep — Zero Viewport Code Edits)** | **`1D + 1E` (Three dead GLSL/WebXR/PMREM/Shadow/Morph/CubeUV) + `3B` (`clipper2` dead modules) + `4A` (`occt-wasm` unused TS methods)** | **`207,883 B`** | **`197,132 B`** | **`22,950 B`** | **`427,965 B`** | **`-20,827 B`** | **`72,035 B`** |
| **Tier 2 (Maximum Pre-Wave 6 Reclamation)** | **Tier 1 + `1B` (replace 7 preview-only Three.js geometries w/ pure-TS `BufferGeometry` helper)** | **`202,018 B`** | **`197,132 B`** | **`22,950 B`** | **`422,100 B`** *(~`422.9 KB` w/ 60-LOC TS helper)* | **`-26,692 B`** *(~`-25.9 KB` net)* | **`77,900 B`** *(~`77.1 KB` net)* |

*(Note: Tier 1 `index` `207,883` + `worker` `197,132` + `occt` `22,950` = `427,965 B` because chunks compress independently; Tier 2 `422,100 B` was directly measured as `GRAND COMBINED` in one full Vite build.)*

---

### 2.3 Locked Wave 6–7 `P-18` App JS Budget Allocation Table

**Zero-Weakening Lock:** `DEFAULT_JS_LIMIT_BYTES = 500_000` and `DEFAULT_WASM_LIMIT_BYTES = 5_000_000` in `scripts/check-bundle-size.mjs` remain **100% immutable**.

| Phase / Track | Target Chunk(s) | Exact Budget Delta (Brotli `q=11`) | Cumulative App JS | Remaining Reserve vs `500,000 B` | Enforcement Gate |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Baseline `main` (`1f090cd`)** | All `3` `*.js` assets | — | `448,792 B` | `51,208 B` | Measured (`check:bundle`) |
| **Pre-Wave 6 Seam Prep (`chore/wave-6-seam-prep`)** | **Tier 1** (`three-browser-vite-plugin.ts` `1D+1E` + `occt-wasm-vite-plugin.ts` `3B+4A` in `vite.config.ts` & `vite.perf.config.ts`, registered in `packages/app/tsconfig.json`, `packages/app/tsconfig.perf.json`, & `eslint.config.mjs`; `package-lock.json` sync via `npm install --package-lock-only` for `@sjcad/horology` deps; add `horology\|cam` to Single-Side Worker Guard; Franklin's 2 `BRepKernel` curve-loop methods `+0.4 KB`) | **`-20,400 B`** | **`428,400 B`** | **`71,600 B`** | **Hard Pre-Wave 6 Gate: `<= 430,000 B` (`3` `.js` assets, `0.0000%` `01`–`09` golden diff)** |
| **Wave 6 Track A (`M6.1-GEARS`)** | `@sjcad/horology` (`gears/**`, `horology-parts/**`, `quality/**` — headless, `0 B` in `dist/`) | **`+0 B`** | `428,400 B` | `71,600 B` | **Hard Gate: `+0 B` (`<= 430,000 B`)** |
| **Wave 6 Track B (`M6.2-JEWELS-FITS`)** | `@sjcad/horology` (`packages/horology/src/jewels/{jewel-bearings,micro-fasteners,horology-assembly-fits}.ts` — headless, `0 B` in `dist/`) | **`+0 B`** | `428,400 B` | `71,600 B` | **Hard Gate: `+0 B` (`<= 430,000 B`)** |
| **Wave 6 Track C (`W6-UI`)** | `cad.worker` (`M5.2` mates+interference `+10.6 KB` + `M5.3` sheet-metal+HLR `+9.3 KB` + optional `setup-package` `+3.1 KB` + RPC handlers `+3.0 KB`) + `index` (3-tab hidden-by-default `MachineryPanel` [`Mates & Clash (M5.2)`, `Sheet Metal (M5.3)`, `HLR 2D Drawing (M5.3)`] at `.ribbon-group-machinery-overflow { left: 1500px }` leaving `assembly-panel.ts` untouched + `panel-helpers.ts` `+3.5 KB`) | **`<= +29,500 B`** *(recommended lean target `<= +26,500 B` composing setup package directly)* | **`<= 457,900 B`** *(target **`<= 454,900 B`**)* | **`>= 42,100 B`** *(target **`>= 45,100 B`** + `5.0 KB` Lever `1B` reserve = **`>= 50.1 KB`**!)* | **Hard Post-Wave 6 Gate: `<= 458,000 B` (`>= 42.0 KB` hard reserve; `<= 455,000 B` preferred target)** |
| **Wave 7 Reserve (`M6.3` Kinematics + Horology UI)** | `@sjcad/horology` worker (`~+10 KB`) + Horology Panel (`~+4 KB`) — offset by Lever `1B` (`-5.0 KB` net) if needed | `~+9,000 to +14,000 B` | `<= 467,000 B` | **`>= 33,000 B`** | Milestone 7 CAM UI Reserve (`>= 33–38 KB` entering M7!) |
| **Milestone 7 Reserve (Multi-Axis CAM UI + Post UI)** | `@sjcad/cam` worker + CAM Panel + Toolpath Overlay | `<= 33,000 B` | **`<= 500,000 B`** | **`>= 0 B`** | `scripts/check-bundle-size.mjs` (immutable) |

*(If Adams prefers **Tier 2** [adding Lever `1B` in Pre-Wave 6 Seam Prep instead of holding it for Wave 7], Pre-Wave 6 closes at **`<= 424,000 B`** and Post-Wave 6 closes at **`<= 453,500 B` (`>= 46.5–50.5 KB` direct reserve)**!)*

---

## 3. Pillar 1B — Micro-Scale Horology Compute, Tessellation, Heap & CI Runtime Budget

### 3.1 Real Measured `horology` Profile Tessellation, Mesh Transfer & WASM Heap (`occt-wasm@5.18.6-sjcad.1`)

Executed directly on `occt-wasm@5.18.6-sjcad.1` (Node `v26.13.1`, desktop Ryzen 9 3950X, `N = 25` Chebyshev-roll B-spline flanks matching `R9` Probe 3A, `linearDeflectionMm: 5e-4 mm`, `angularDeflectionRad: 0.15 rad`, `0` leaked handles):

| Part (`m = 0.05 mm` Involute Spur, `N = 25` Flank B-Splines) | Faces / Edges | Build (`ms`) | `horology` (`5e-4 mm`) Triangles | Vertices | `Transferable` Mesh Buffer (`pos+norm+idx+faceIdx`) | Tessellation (`ms`) | Peak WASM Heap (`P-12`) | `P-13` Leaks |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **`Z = 10` Pinion** (`Ø0.50 mm`, `b = 0.20 mm`, `x = +0.4`, bore `Ø0.16 mm`) | `63 / 183` | `112.9 ms` | **`7,096`** | `4,698` | **`193.3 KB`** | `82.2 ms` | **`128.0 MiB`** (`0.125 GiB`) | `0` |
| **`Z = 60` Watch Wheel** (`Ø3.00 mm`, `b = 0.20 mm`, `x = 0`, bore `Ø0.60 mm`) | `243 / 723` | `269.5 ms` | **`35,856`** | `20,498` | **`900.6 KB`** | `244.8 ms` | **`128.0 MiB`** (`0.125 GiB`) | `0` |
| **`Z = 120` Great Wheel** (`Ø6.00 mm`, `b = 0.25 mm`, `x = 0`, bore `Ø1.00 mm`) | `483 / 1,443` | `514.4 ms` | **`69,520`** | `38,802` | **`1,724.1 KB`** (`1.72 MB`) | `431.7 ms` | **`128.0 MiB`** (`0.125 GiB`) | `0` |

**Scaling & GPU/Heap Interpretation (`HG-2` & Future `HG-3`):**
- **Single `HG-2` Pair (`60T` wheel + `10T` pinion + arbors + plates/jewels):** `~45K–55K` total triangles, `~1.1–1.4 MB` zero-copy `Transferable` buffers, `~330 ms` tessellation, **`128.0 MiB` (`0.125 GiB`) flat WASM linear heap** (`5%` of `P-12 <= 2.5 GB`!).
- **Full `HG-3` Movement (`~15` wheels/pinions + barrel + mainplate + bridges, ETA 6497-1 class):** Projected `~400K–650K` triangles (`~10–16 MB` GPU VBOs — well inside RTX 3060 `P-09` `1,006,000 tris @ 2,672.76 FPS` envelope!), WASM heap `~128–256 MiB` (`<= 10%` of `P-12`) with per-op `checkpoint()`/`releaseSince()` release discipline.
- **Note on OCCT Shape Triangulation Reuse:** Calling `occt.tessellate()` a second time on the same handle with coarser `machining` deflection (`1e-2 mm`) reuses OCCT's cached finer mesh (`8.6–47.4 ms` extraction); therefore `DocumentSession` mesh caching (`PERF-1b`) stays fast for repeated reads, while changing precision profiles must re-tessellate on a clean/rebuilt handle.

---

### 3.2 CRITICAL Empirical Discovery — `K-07` Mixed-Scale Tessellation Trap & `H-03` Mesh-Cycle Compute Trap

#### Trap 1 — `K-07` Mixed-Scale Doubly-Curved Tessellation Explosion (Empirically Measured!)
Testing large macro-scale bodies at `horology` absolute deflection (`linearDeflectionMm: 5e-4 mm`, `angularDeflectionRad: 0.15 rad`):

| Macro Body in `horology` Document | `abs (5e-4 mm)` Triangles | `abs (5e-4 mm)` Buffer | `abs (5e-4 mm)` Time | WASM Heap | Verdict |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **`K-07` Planar Panel `2,000 × 1,000 × 2 mm`** | **`12`** | `0.7 KB` | **`0.5 ms`** | `128.0 MiB` | **SAFE** (planar faces unaffected by chord deflection) |
| **Watch Case Cylinder `R = 20 mm, H = 5 mm`** | `2,512` | `88.5 KB` | `32.5 ms` | `128.0 MiB` | **SAFE** |
| **Medium Fixture Cylinder `R = 100 mm, H = 10 mm`** | `5,616` | `197.6 KB` | `125.1 ms` | `128.0 MiB` | **SAFE** |
| **Large Fixture Cylinder `R = 500 mm, H = 10 mm`** | `12,564` | `441.8 KB` | `587.2 ms` | `128.0 MiB` | **WARN** (scales as $\sqrt{R / \delta}$) |
| **Doubly-Curved Sphere `R = 50 mm`** | **`> 490,000` (est.)** | **`> 25 MB`** | **`> 30,000 ms` (TIMED OUT!)** | Growth risk | **CRITICAL TRAP!** (scales as $O(R / \delta)$ in 2D!) |

**Mandatory Engineering Guardrails:**
1. **`K-07` Unit/Benchmark Spec:** Keep the `K-07` `2,000 × 1,000 × 2 mm` panel planar (`12` tris, `0.5 ms`, matching `R9` Probe 2) so `K-07` tests B-Rep mixed-scale precision/interference cleanly without triggering a doubly-curved tessellation DoS.
2. **Future Viewport Protection (`M6.3` / Horology UI):** When rendering mixed-scale scenes in `cad.worker.ts` under the `horology` profile, clamp per-body **viewport** linear deflection to `Math.max(profile.defaultTessellation.linearDeflectionMm, bboxDiagMm * 1e-4)` for bodies with `bboxDiagMm > 100 mm` (preserving exact `5e-4 mm` for all watch-scale parts `<= 100 mm` and keeping `K-09` exact-deflection tests and B-Rep geometry `100%` untouched!).

#### Trap 2 — `H-03` Multi-Step Gear Interference Sweep (`37×` Speedup Mandatory for CI!)
Cross-confirmed across both Franklin (`R9` Probe 1) and Hamilton's independent probe:
- Calling `getMinimumDistance()` (`BRepExtrema_DistShapeShape`) on a `60T` (`382` faces) × `10T` (`62` faces) BSpline gear pair evaluates $382 \times 62 = 23,684$ curved face-pair extrema per step, costing **`2,985 ms/step`** (**`35,825 ms`** for 12 steps on desktop Ryzen 9 3950X -> **`~120–210 s`** on GitHub Actions 2-core V8 coverage = **GUARANTEED CI TIMEOUT!**).
- Calling **`measureOverlapVolume(wLoc, pLoc, volumeThreshold)`** (`booleanOp(Common, fuzzyValue: 0)`) directly on AABB-overlapping gear pairs runs in **`80.8 ms/step`** (**`969.1 ms`** for 12 steps — **`37×` faster!**) with `0` interference on clean mesh, exact `3.59e-4 mm³` clash detection on seeded overlap, `128.0 MiB` flat heap, and `0` leaked handles!
- **Mandatory Wave 6 Rule:** `H-03` (and `M6.3` kinematic sweeps) MUST call `measureOverlapVolume` directly on AABB-overlapping gear pairs (`clearanceLimitMm === 0`), reserving `getMinimumDistance()` strictly for explicit clearance queries (`clearanceLimitMm > 0`) or single-pose checks (`K-07`).

---

### 3.3 CI 2-Core V8 Coverage Timeout Guardrails (PR #60 Lesson Applied to Wave 6)

In Wave 5 PR #60 (`5bd8c4a`), running 36 OCCT fastener builds inside one Vitest `it(...)` block exceeded Vitest's `5,000 ms` default timeout under GitHub Actions `ubuntu-latest` (`2` vCPUs, V8 coverage instrumentation, `withVitestBoundedConcurrency()` clamping `hardwareConcurrency = 1`). Current CI `coverage` job duration is **`4m0s–4m5s`** (`timeout-minutes: 10`), leaving `~5m55s` margin.

| Wave 6 Test Suite | Desktop Estimated Runtime | CI 2-Core V8 Coverage Multiplier (`~3.5×–5×`) | Mandatory Vitest Timeout & Splitting Rule |
| :--- | ---: | ---: | :--- |
| **`M6.1` `H-01` 3D B-Rep Involute (6 modules `m = 0.05–10`) + Helical `loft` (`3` modules) + Internal Ring** | `~1.0–1.5 s` | `~4–7 s` | Split into 3 `it(...)` blocks (`spur 6-module`, `helical loft 3-module`, `internal ring`), each with explicit **`30_000 ms`** timeout |
| **`M6.1` `H-02` Pluggable Watch Gear Table Matrix (`epicycloid` + `ogival`)** | `~1.2–1.8 s` | `~5–8 s` | Split `epicycloid` vs `ogival` + injected table tests; explicit **`30_000 ms`** timeout |
| **`M6.1` `H-03` `m = 0.05 mm` 60T×10T Pair + 12-Step `Common(fuzzy=0)` Sweep + STEP AP242 Round-Trip** | `~2.2 s` (`0.26 s` build + `0.97 s` sweep + `0.85 s` STEP) | `~9–13 s` | **NEVER** call `distanceBetween` inside the 12-step loop; split `12-step sweep` and `STEP round-trip` into separate `it(...)` blocks with **`45_000 ms`** timeout |
| **`M6.1` `K-07` Mixed-Scale (`0.05 mm` gear + `2000×1000×2 mm` planar panel) + `H-06` VDA 4955 Report** | `~0.6 s` | `~2–3 s` | Explicit **`30_000 ms`** timeout; keep panel planar (`12` tris) |
| **`M6.2` `H-04`/`H-05` + Jewels/Endshake/Sideshake + `MG-2` Reducer + `HG-2` Subassembly** | `~1.8–2.5 s` | `~7–12 s` | Split `MG-2` and `HG-2` into separate `it(...)` blocks, each with **`45_000 ms`** timeout |
| **Total Wave 6 Incremental CI `coverage` Impact** | **`~+7–9 s`** | **`~+30–45 s`** | CI `coverage` stays **`~4m35s–4m55s` (`< 50%` of `10m` limit)**! |

---

### 3.4 Kernel WASM Headroom & Dependency/License Hygiene Audit

1. **WASM Binary Headroom (`0` Rebuild Required for Wave 6):**
   - `occt-wasm-BOTzB_Y6.wasm` (`occt-wasm@5.18.6-sjcad.1`): **`4,620,162 B`** Brotli `q=11` / `5,000,000 B` hard limit (**`379,838 B` / `379.8 KB` hard headroom**; `179,838 B` below `4,800,000 B` internal target).
   - Compiled memory envelope (`wasm/upstream.json`): `INITIAL_MEMORY = 128 MiB`, `MAXIMUM_MEMORY = 2.0 GiB`, `STACK_SIZE = 2 MiB`, `PTHREAD_POOL_SIZE <= 6`, `mimalloc`, `libTKHLR.a` retained.
   - **Confirmed:** Zero WASM rebuild is needed for Wave 6; all `M6.1`/`M6.2` curve-loop, `loft`, `Common(fuzzy=0)`, `distanceBetween`, and `STEP` bindings are already present and empirically verified.
2. **Dependency & License Hygiene (`package-lock.json` & Repo Audit):**
   - **Lockfile:** `415` resolved `node_modules/` entries; **zero** duplicate majors/minors across core dependencies (`vite@6.4.6`, `vitest@4.1.12`, `three@0.175.0`, `esbuild@0.25.12`, `rollup@4.68.8`, `occt-wasm@5.18.6-sjcad.1`, `clipper2-ts@2.0.1-19`, `typescript@5.9.3`, `eslint@9.39.5`, `fast-check@4.11.0`, `@playwright/test@1.65.1`).
   - **License Compliance:** **Zero** non-dev GPL packages (`MIT`: `333`, `Apache-2.0`: `35`, `ISC`: `17`, `BSD-3-Clause`: `9`, `BSD-2-Clause`: `6`, `BlueOak-1.0.0`: `3`, `CC-BY-4.0`: `1`, `BSL-1.0`: `1`, `Python-2.0`: `1`; `occt-wasm` is `LGPL-2.1-only` + OCCT exception documented in `wasm/THIRD_PARTY_NOTICES.md`).
   - **Normative Standards Hygiene:** Static grep across `packages/**` confirms **zero** committed licensed NIHS (`NIHS 20-02`, `NIHSG 20-30`, `NIHS 04-04`, `NIHS 06-10`, `NIHS 92-11`), AFNOR (`NF S80-525/526`), or copyrighted ISO table text (`packages/horology/src/{involute-gear,iso-286}.ts` explicitly omit unverified NIHS/Seitz tables).

---

## 4. Pillar 2 — Physical Shop & Horology Hardware Readiness (`HG-1`–`HG-3`, `MG-2`, `OR-03`, `OR-04`)

### 4.1 `HG-1` Watch Case — DLP Resin Pattern, Perforated Flask Casting & Post-Cast Machining (`OR-03`)

| Hardware / Process Parameter | Status / Tag | Value / Envelope | Engineering Consequence for `HG-1` |
| :--- | :---: | :--- | :--- |
| **DLP/MSLA Resin Printer** | `TODO-OWNER` (`REFERENCE` defaults) | Formlabs Form 4 (`200 × 125 × 210 mm`, `50 µm` XY -> `0.012 mm` chord tol) / Elegoo Saturn 4 Ultra (`218 × 122 × 220 mm`, `19 µm` XY -> `0.005 mm` chord tol) | STL/3MF export already exposes `UI_RESIN_CHORD_PRESETS` (`0.005 / 0.008 / 0.012 mm`, `<= 1/4` XY pixel rule per `REFERENCE-SPECS.md` §4.4). |
| **Perforated Investment Flasks** | `OWNER` (`2026-11-23`) | `2.5 × 4 in` (`63.5 × 101.6 mm`), `3 × 5 in` (`76.2 × 127.0 mm`), `4 × 6 in` (`101.6 × 152.4 mm`); `~9 mm` radial wall margin (`reference-default`, exact clearance `TODO-OWNER`) | Safe pattern envelopes (`~Ø44 × 75`, `~Ø56 × 100`, `~Ø82 × 125 mm`) easily fit `HG-1` watch cases (`Ø36–44 mm`, lug-to-lug `44–52 mm`, height `8–12 mm`) for both ETA 2824-2 (`25.60 × 4.60 mm`) and ETA 6497-1 (`36.60 × 4.50 mm`) classes. |
| **Per-Alloy Shrink Scale (`OR-03`)** | `reference-default` -> `TODO-OWNER` (Test 2) | `C83600`/`C85700`/`C95400`/`C65500` `× 1.0156`; `316L`/`17-4PH` `× 1.0215`; `Ag925` `× 1.030` | Use exact reciprocal calibration **`S_total = L_cad / L_metal`** (`MEASUREMENT-KIT.md` Test 2) — never `1 + s`. `Uncalibrated Reference Default` badge already enforced in UI (`shop-readiness.ts`). |
| **Casting Draft & Wall Thickness** | `reference-default` | `1.5°` watch-case draft preset (vs `2.0°` brass hardware default); min castable wall `>= 0.8–1.0 mm` (`REFERENCE`) | Verify zero undercuts along parting direction using `M4.1` `OR-03` Draft Angle Map before STL export. |
| **CRITICAL: Post-Cast Finish Machining Stock** | `REFERENCE` (Foundry/Horology Practice) | As-cast investment tolerance is `~±0.10–0.25 mm`; watch movement seat (`Ø25.60`/`Ø36.60 mm`), crystal gasket rabbet, stem tube bore, and caseback threads require `±0.01–0.02 mm` (`IT7`–`IT8`) | **Cast patterns for `HG-1` MUST retain `+0.30–0.50 mm` radial/axial machining allowance on internal movement seats, bezel snap/press lands, and caseback thread diameters**, finish-machined post-cast (lathe/Bridgeport DRO). External sculpted lug geometry casts to net shrink-scaled contour. |
| **Lug-to-Strap Interface (`HG-1` <-> `LG-5`)** | `OWNER` / `REFERENCE` | `20 mm` or `22 mm` lug width (`±0.10 mm`), `1.5 mm` standard spring-bar (`Ø0.80–0.90 mm` lug pin holes) | Pairs directly with `LG-5` watch strap (`OWNER-INPUTS.md` §3.1a, §5.1). |

---

### 4.2 `HG-2` Wheel-and-Pinion Pair & `HG-3` Movement Envelope (`m = 0.05–0.15 mm`, `H-06`, `H-07`)

1. **Physical Manufacturability & Equipment Reality Check:**
   - A `m = 0.05 mm` watch wheel (`Z = 60`, `Ø3.00 mm`, thickness `0.20 mm`, tip width **`0.0136 mm = 13.6 µm`**) and pinion (`Z = 10`, `Ø0.50 mm`) cannot be milled on the owner's manual Bridgeport Series I (`~0.01–0.02 mm` manual accuracy) or a future Haas Mini Mill / Tormach 1100MX (`8k–10k rpm` spindle, no micro-hobbing or sliding-head guide bushing).
   - **Real Fabrication Pathways (`REFERENCE-SPECS.md` §4.3):**
     - **Wheels, Mainplates & Bridges (`CuZn39Pb3` brass / `CuNi12Zn24` / `CuNi18Zn20` German silver):** Micro-wire EDM (`0.02–0.05 mm` wire), watchmaking gear hobbing/fly-cutting, LIGA, or ultra-precision watch mills (`Kern Micro`, `Willemin-Macodel 401S2/408PA`, `Fehlmann Picomax`, `< 1.5 µm` positioning).
     - **Pinions, Arbors, Balance Staffs & `S`-Series Screws (hardened carbon/alloy steel):** Swiss-type sliding-head lathes (`Tornos SwissNano 4/7/10`, `Citizen Cincom L12`, `Star SR-10J`, `Ø4–12 mm` bar) + pinion cutting & pivot burnishing.
2. **`H-06` VDA 4955 `< 0.020 mm` Sub-Threshold Export Warning Report:**
   - Empirically confirmed in `R9` Probe 1: an `m = 0.05 mm` 60T watch wheel carries **`120` valid tip edges of `0.01365 mm` (`< 0.020 mm` VDA 4955 threshold)** while having **`0` edges `< 0.001 mm`** (`X-13` `horology` PDQ PASS).
   - **Shop Impact:** Downstream CAM/EDM/CAD importers running default `0.020 mm` VDA 4955 healing will collapse those `13.6 µm` tooth tips into degenerate zero-length edges! Every `HG-2` STEP AP242 export MUST emit the `H-06` sub-`0.020 mm` report warning the vendor to configure STEP import healing `<= 0.001 mm` (`1 µm`).
3. **Friction-Jewel Press-Fit, Sideshake & Endshake (`OWNER-INPUTS.md` §3.6, `REFERENCE-SPECS.md` §7):**
   - **Press-Fit Default:** `holeDiameterMm = jewelOdMm - 0.010 mm` (`10 µm` interference, already coded in `packages/horology/src/iso-286.ts::computeFrictionJewelPressFit`), explicitly tagged `source: 'reference-default'` pending per-diameter Seitz/`NIHS-92-11` verification.
   - **Stocked Jewel Envelope (`REFERENCE`):** Pivot holes from `0.14 mm` in `0.01 mm` steps; common jewel ODs `0.80–3.00 mm` (e.g., `2.60`, `3.00 mm` stocked).
   - **Sideshake / Endshake:** Default `[0.005, 0.015] mm` radial sideshake and `[0.010, 0.030] mm` axial endshake explicitly tagged `reference-default` until `NIHS 04-04` is procured.
4. **`H-07` `DECLARED-GAP` (Swiss-Type Turning CAM — Preserved Unchanged per Owner Q4 / `G-09`):**
   - Native lathe/Swiss-type turning CAM stays explicitly `DECLARED-GAP`.
   - SJ Cad hands off turned watch arbors, pinions, and `S`-series screws via **Tier-1 STEP AP242 + CAx-IF GVP v4.6 + Companion Horology Setup Sheet** specifying datum axis, concentricity/runout callouts, pivot diameter/burnishing notes, `H-06` `< 0.020 mm` import warning, and zero lathe G-code tokens.
5. **Open Horology Standards Procurement Checklist (`OWNER-INPUTS.md` §4 — `0` Purchased Yet):**

| Priority | Standard | Cost / Length (`WEB`) | What It Closes | Current SJ Cad Behavior (`Zero-Fabrication`) |
| :---: | :--- | :--- | :--- | :--- |
| **1 (Pre-`M6.1` Gate)** | **`NIHS 20-02` vs `NIHSG 20-30` (`SNG 282030`)** *(or AFNOR `NF S80-525`/`526`)* | `~CHF 42` ex-VAT (`5 pp.`) | Normative watch wheel/pinion ogival addendum & radius factor table (`H-02`) | Owner sends draft email (`OWNER-INPUTS.md` §4) to `nihs@fhs.swiss`. Wave 6 ships pluggable `WatchGearProfileTable` + `NIHS_20_02_CLASSICAL_REFERENCE` (`normativelyVerified: false`). |
| **2 (`M6.2`)** | **`NIHS 04-04`** (plus Seitz jewel chart) | `~CHF 35–42` (`2 pp.`) | Normative radial sideshake, axial endshake & per-diameter jewel press-fit | Uses `0.010 mm` default press-fit (`OWNER-INPUTS.md` §3.6) & `reference-default` shake bands with runtime override. |
| **3 (`M6.2`)** | **`NIHS 06-10`** | `~CHF 35–42` (`17 pp.`) | Miniature watch threads `S 0.3`–`S 2.0` normative profile & tolerances | Nominal envelope geometry only (`sourceTag: 'reference-default'`). |
| **4 (`M6.2`/`M7.2`)** | **`ISO 286-1/-2`, `ISO 53`, `ISO 10791-7:2020`** | ISO / SNV / AFNOR | Official archival copies (`H-05` tables already exact; `C-04` 5-axis S-piece) | Public mathematical definitions used; zero copyrighted text committed. |

6. **`HG-3` Reference Movement Envelope & Out-of-Git Test Specimens (`OWNER-INPUTS.md` §5.3 & §6):**
   - **Yardstick (`WEB`, proprietary — envelope only):** ETA 6497-1 (`16½ lignes`, `Ø36.60 mm`, `H = 4.50 mm`, `17` jewels, `18,000 A/h`, `46 h`).
   - **Out-of-Git Import Targets (never committed):** `openmovement OM10` (`CC BY-SA 3.0`, free after sign-up; mandatory *ébauche* engraving rules if manufactured) and `Marco Lang Caliber ML01` (manual local test only; SPDX redistribution clause `Unverified — needs spike`).

---

### 4.3 `MG-2` Two-Stage Gear Reducer — `H7/g6` Tolerances vs Bridgeport DRO & Future CNC Envelope

| Machine / Fit Check | Envelope / Tolerance Band | `MG-2` Typical Requirement (`m = 1.0–2.0 mm`, `608`/`6001`/`6204` bearings) | Shop-Floor Feasibility & Actionable Guidance |
| :--- | :--- | :--- | :--- |
| **Bridgeport Series I w/ DRO (`OWNER`, in use)** | `9 × 42 in` table; **`~762 × 305 × 406 mm`** X/Y/Z travel (`30 × 12 × 16 in`); manual w/ 2/3-axis DRO (`TODO-OWNER` resolution) | Housing footprint `~140–220 × 100–160 × 80–120 mm`; gear center-distance tol `±0.02–0.03 mm` | **Envelope PASS** (`< 30%` X, `< 53%` Y). Center distances achievable via `0.005 mm` glass-scale DRO using `OR-04` monotone `+X/+Y` backlash-eliminated positioning. **Zero G-code** DRO sheet already enforced! |
| **Future CNC Mill (`TODO-OWNER`, `REFERENCE` class)** | Haas Mini Mill (`406 × 356 × 381 mm`, `8,000 rpm`, Haas) / Tormach 1100MX (`457 × 279 × 413 mm`, `10,000 rpm`, PathPilot LinuxCNC) | Single-setup housing milling, pocket interpolation, circular interpolation bearing bores | **Envelope PASS** on both classes. Aligns with `OR-08` (build owner's purchased CNC controller post first in `M7.3`). |
| **`H7/g6` Sliding Shaft/Bore (`Ø12 mm`, ISO 286 `10–18 mm` step)** | `H7`: `+18 / 0 µm` (`12.000–12.018 mm`); `g6`: `-6 / -17 µm` (`11.983–11.994 mm`) -> **clearance `6–35 µm`** | Precision bearing/gear shaft slip fit (`H-05`) | **CRITICAL SHOP NOTE:** Twist drills (`±0.05–0.15 mm`) **cannot** hold `H7` (`18 µm` band). Bridgeport DRO operation sheets MUST specify **drill undersize (`-0.25 to -0.40 mm`) -> precision `H7` chucking reamer OR boring head + dial bore gauge** (with mist coolant!). |
| **`H7/p6` Press-Fit Hub (`Ø12 mm`) & `JS7`/`H7` Bearing Housing (`608` `Ø22 mm`)** | `p6`: `+18 / +29 µm` -> `0–29 µm` transition/press; `Ø22 mm H7`: `+21 / 0 µm`, `JS7`: `±10 µm` | Keyed/press gear hubs & ISO 15 bearing outer-race seats | **`Ø12 g6`/`p6` (`11 µm` band) shaft turning:** No precision lathe is listed in `OWNER-INPUTS.md` §2 (`TODO-OWNER`) — plan for **pre-ground `h6`/`g6` precision shafting/dowel stock** (McMaster/Misumi) or subcontract CNC turning/grinding! |

---

## 5. Actionable Handoffs by Role

### For John Adams (`@adams`, Planner — ADR `016` & `WAVE-6-MANIFEST.md`)
1. **Lock Pre-Wave 6 Seam Prep (`chore/wave-6-seam-prep`) BEFORE Wave 6 tracks branch:**
   - **Seam 1 (Franklin `R9`):** Add strictly 2 additive `BRepKernel` curve-loop methods (`createClosedWireFromCurves2D`, `createPlanarFaceFromCurveLoops`) + `PlanarCurve2DSegment` + unit tests (`packages/kernel/tests/wave-6-seam-prep.test.ts`). Zero WASM rebuild!
   - **Seam 2 (Hamilton `A2` Tier 1 — Mandatory `P-18` Reclamation, `-20.8 KB` Brotli `q=11`):**
     - Add `packages/app/three-browser-vite-plugin.ts` (wired into `vite.config.ts` & `vite.perf.config.ts` `plugins`, and registered in `packages/app/tsconfig.json`, `packages/app/tsconfig.perf.json`, and `eslint.config.mjs`) implementing Levers **`1D + 1E`** (`-15,739 B` Brotli `q=11` with build-time exact-match assertion on `three@0.175.0` and zero visual diff on `01`–`09` goldens).
     - Extend `packages/app/occt-wasm-vite-plugin.ts` (`worker.plugins`) with Levers **`3B`** (stub unused `clipper2-ts/dist/{RectClip,Minkowski}.js`, `-2,926 B`) and **`4A`** (explicit denylist pruning of unused non-CAD `OcctKernel` TS methods in `occt-wasm/dist/index.js`, `-2,319 B`).
     - Sync `package-lock.json` via `npm install --package-lock-only` after updating `packages/horology/package.json` (`@sjcad/assembly` + `@sjcad/interchange` workspace deps) so GitHub Actions `npm ci` passes cleanly.
     - *(Optional Tier 2: include Lever `1B` preview geometry helper for an extra `~-5.0 KB` net, OR hold Lever `1B` cleanly as a Wave 7 Pre-CAM reserve!)*
     - **Hard Pre-Wave 6 Seam Prep Gate:** `P-18` App JS **`<= 430,000 B`** (`>= 70.0 KB` headroom, strictly `3` `.js` assets), Playwright `E-01` + `E-05` PASS, `bench:browser` PASS, and Layer 2 `01`–`09` **`0.0000%` pixel diff**.
   - **Seam 3 (Single-Side Worker Guard Hardening):** Extend `packages/app/tests/m4-studio-and-heatmap.test.ts:151` (both static & dynamic regexes) from `leather|interchange|assembly` to **`leather|interchange|assembly|horology|cam`** so main-thread `@sjcad/horology` & `@sjcad/cam` leaks are structurally impossible in Waves 6–7!
2. **Lock Wave 6 `P-18` & CI Gates in `WAVE-6-MANIFEST.md`:**
   - Track A (`M6.1-GEARS`) & Track B (`M6.2-JEWELS-FITS`): **`+0 B`** in `packages/app/dist/assets/` (`<= 430,000 B`).
   - Track C (`W6-UI`): Hard Post-Wave 6 Gate **`<= 458,000 B`** (preferred target **`<= 455,000 B`** by composing STEP + DRO + HLR in `cad.worker.ts` without duplicating `cax-if-postprocessor.ts` unless needed), guaranteeing **`>= 42–45 KB` direct reserve** (`>= 47–50 KB` incl. Lever `1B`) entering `M6.3` + Milestone 7 CAM!
   - Mandate `30_000–45_000 ms` Vitest timeouts on multi-solid OCCT tests and direct `measureOverlapVolume` (`Common(fuzzy=0)`) inside `H-03` rotational sweeps.

### For Benjamin Franklin (`@franklin`, Researcher — `R9` Alignment)
- Full empirical agreement between `R9` and `A2`: `0` WASM rebuild, `2` additive `BRepKernel` curve-loop methods, `N = 25` Chebyshev-roll `interpolatePoints(pts, false)`, direct `Common(fuzzy=0)` for `H-03` (`37×` faster than `distanceBetween`), planar panel in `K-07` (avoiding the doubly-curved `5e-4 mm` tessellation explosion), pluggable `WatchGearProfileTable`, and zero-coupling `W6-UI` (3-tab hidden-by-default `MachineryPanel` at `.ribbon-group-machinery-overflow { left: 1500px }` leaving `assembly-panel.ts` untouched).

### For Washington & Continental Army (`@washington` / `@continental-builder`)
1. **Pre-Wave 6 Seam Prep:** Implement `three-browser-vite-plugin.ts` (`1D + 1E` with exact-match build assertions, registered in `packages/app/tsconfig.json`, `packages/app/tsconfig.perf.json`, & `eslint.config.mjs`) + `occt-wasm-vite-plugin.ts` (`3B + 4A`) + `package-lock.json` sync (`npm install --package-lock-only`), and verify `0.0000%` Layer 2 `01`–`09` diff + `<= 430,000 B` App JS before Wave 6 tracks branch.
2. **Track A (`M6.1`) & Track B (`M6.2`):** Keep every `H-01`/`H-02`/`H-03`/`K-07`/`MG-2`/`HG-2` multi-solid test split cleanly with `{ timeout: 30_000 }` or `{ timeout: 45_000 }`, assert `P-13 = 0` after every test, use direct `measureOverlapVolume` for the 12-step `H-03` sweep, and tag all unverified NIHS/Seitz/machining defaults `classical-reference` or `reference-default`.
3. **Track C (`W6-UI`):** Introduce `packages/app/src/ui/panel-helpers.ts` for the 3-tab hidden-by-default `MachineryPanel` (`Mates & Clash (M5.2)`, `Sheet Metal (M5.3)`, `HLR 2D Drawing (M5.3)` triggered via `.ribbon-group-machinery-overflow { left: 1500px }`, leaving `assembly-panel.ts` 100% untouched) to stay strictly under `<= 458,000 B` (target `<= 455,000 B`), display the `Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5` badge on sheet-metal alloy presets, and preserve `0.0000%` idle drift on `01`–`09` goldens.

### For John Jay (`@jay`, Independent QA Verifier)
1. **Seam Prep Gate:** Verify `dist/assets/` has strictly `3` `.js` assets at **`<= 430,000 B`**, `three-browser-vite-plugin.ts` exact-match assertions pass, `m4-studio-and-heatmap.test.ts` bans `horology|cam` runtime imports outside `cad.worker.ts`, Playwright `E-01` + `E-05` pass, and Layer 2 `01`–`09` is `0.0000%` byte-identical.
2. **Wave 6 Track Gates:** Verify Track A & Track B add `+0 B` to `dist/`, Track C closes at **`<= 458,000 B`** (`>= 42 KB` reserve) with Layer 2 `10-w6-mates-sheet-metal-hlr` `PROVED_FAIL` + `01`–`10 PASS`, CI `coverage` completes cleanly `< 10m` with zero skipped tests or weakened tolerances, `P-13 = 0`, and zero licensed NIHS/ISO/AFNOR tables appear in Git diffs.

---

## 6. Honesty Ledger (`Unverified — needs spike` & `TODO-OWNER` Gaps)

### 6.1 Unmeasured Software / Runtime Items (`Unverified — needs spike`)

| Item | Tag | Why Unmeasured / Verification Slot |
| :--- | :---: | :--- |
| **Live WebGL rendering & Layer 2 `01`–`09` pixel parity under `three-browser-vite-plugin.ts` (`1D + 1E`)** | `Unverified — needs spike` | Build-time Brotli delta (`-15,739 B`) and static zero-reference audits (`WebXR`, `PMREM`, `ShadowMap`, `Morphtargets`, `CubeUVMaps`, 13 unused `ShaderLib`s) are empirically measured; runtime Chromium WebGL + Layer 2 `01`–`09` `0.0000%` check executes in Pre-Wave 6 Seam Prep. |
| **Exact net Brotli of Lever `1B` after authoring ~60-LOC pure-TS preview `BufferGeometry` helper** | `Unverified — needs spike` | Gross stub removal measured `-5,716 B`; net `~-4,800 to -5,200 B` estimate will be measured if/when Lever `1B` is implemented (Seam Prep Tier 2 or Wave 7). |
| **Exact CI 2-core V8 coverage wall-clock timing for `M6.1`–`M6.2` suites** | `Unverified — needs spike` | Desktop OCCT timings are empirically measured (`0.11–0.97 s` per block); exact `ubuntu-latest` 2-core V8 coverage timings will be verified in Wave 6 Track A/B PR CI runs. |
| **Schema-driven PM controller refactor savings (`Lever 2`)** | `Unverified — needs spike` | Trivial helper extraction (`opt()` + `populateSelect`) empirically measured `+150 B`; full schema-driven PM rewrite savings (`~-2.5 to -4.0 KB`) remain unmeasured and deferred. |

### 6.2 Unmeasured Physical Shop & Horology Inputs (`TODO-OWNER`)

| Domain / Golden Project | Unmeasured / Open Field(s) | Tag | Reference Protocol |
| :--- | :--- | :---: | :--- |
| **Horology Standards (`HG-2`, `M6.1`–`M6.2`)** | FH email reply on `NIHS 20-02` vs `NIHSG 20-30` (`SNG 282030`) / AFNOR `NF S80-525/526`; purchase of `NIHSG 20-30`, `NIHS 04-04`, `NIHS 06-10`, `ISO 286`, `ISO 53`; per-diameter Seitz/`NIHS-92-11` jewel press-fit chart | `TODO-OWNER` | `OWNER-INPUTS.md` §3.6, §4, §8 #1 |
| **Watch Case Casting (`HG-1`, `OR-03`)** | Exact DLP resin printer model/XY pitch, measured end-to-end alloy shrink `S_total = L_cad / L_metal` per stocked alloy, shop radial/base perforated-flask clearance margin, and post-cast finish-machining allowance | `TODO-OWNER` | `MEASUREMENT-KIT.md` Test 2 (`OWNER-INPUTS.md` §2, §3.5) |
| **Gear Reducer Machining (`MG-2`, `OR-04`)** | Bridgeport DRO resolution (`0.005` vs `0.001 mm`) & Z-scale config, stocked `H7` chucking reamers / boring head, precision lathe availability (or subcontract/ground-shaft sourcing for `g6`/`p6` shafts), and future CNC mill model/controller (`OR-08`) | `TODO-OWNER` | `OWNER-INPUTS.md` §2, §8 #2 |
| **Sheet Metal Forming (`MG-1`, `W6-UI`)** | Press brake make/model/V-die inventory & empirical `90°` bend deduction coupon per alloy/gauge | `TODO-OWNER` | Proposed `MEASUREMENT-KIT.md` Test 5 (`A1` §3.2) |
| **Horology Reference Specimens (`HG-3`)** | Owner local download of `openmovement OM10` (`CC BY-SA 3.0`); SPDX/redistribution verification of `Marco Lang Caliber ML01` for any CI automation | `TODO-OWNER` / `Unverified` | `OWNER-INPUTS.md` §6, §8 #7 |
