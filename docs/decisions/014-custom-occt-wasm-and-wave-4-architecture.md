# ADR 014: Custom `occt-wasm` Pthreads/Trimmed Build (`INFRA-WASM-1`), `M5.1` Assembly & XCAF Architecture, and `P-18` JS Budget Reclamation

- **Status:** Accepted (Architecture Baseline for Wave 4 Execution)
- **Date:** 2026-11-26
- **Milestone:** Milestone 5 (`INFRA-WASM-1` & `M5.1` Assemblies) + Wave 4 Workbench UI (`M4-UI-2`)
- **Depends On:** [ADR 001](./001-kernel-selection.md), [ADR 007](./007-horology-and-assemblies.md), [ADR 009](./009-live-browser-and-ci-verification.md), [ADR 011](./011-competitive-benchmarks-and-parity-gates.md), [ADR 012](./012-multi-team-wave-architecture.md), [ADR 013](./013-test-strength-gates.md)
- **Grounded In:** [R7-custom-occt-wasm-and-p07.md](../research/R7-custom-occt-wasm-and-p07.md) (verified against `main` `a6babe1`, `occt-wasm@5.18.1` / upstream `v5.18.6`, and Rollup `generateBundle` Brotli profiling).
- **North Star Lock:** `docs/architecture/NORTH-STAR.md` remains 100% unchanged and byte-identical.

---

## Context

Three architectural constraints converge entering Wave 4:
1. **`P-07 <= 500 ms` Exit Gate (ADR `013` §7.1):** `INFRA-WASM-1` must lift `P-07` (500-face + 500-face boolean, currently `1,050.99 ms` med under temporary desktop waiver `<= 1,100 ms`) to **`<= 500 ms` med** before `M5.1` closes, while preserving **`P-18 <= 5.000 MB` WASM Brotli** (currently `4.739 MB`, `261 KB` headroom) and **`P-02 <= 800 ms`** WASM cold init. Research `R7` proved that `SetUseOBB(true)`, `SetRunParallel(true)`, `-O3 -msimd128`, and `wasm-opt -O4` are **already enabled** in stock `occt-wasm@5.18.1`, and that `SetRunParallel(true)` ran serially solely because upstream builds without `-pthread` (`-DIGNORE_NO_ATOMICS=1`).
2. **`M5.1` Assemblies Core & `MG-5` Unblock:** `@sjcad/assembly` needs an immutable multi-body instance DAG, `located()` O(1) instancing, BOM extraction, parallel-axis mass/CoM/inertia rollups (`A-06`), multi-level XCAF STEP AP242 round-trip (`A-07`), peak WASM linear heap telemetry (`P-12 <= 2.5 GB`), large-assembly STEP latency (`P-14`), and real OCCT-tessellated 500-part `THREE.InstancedMesh` rendering (`A-03`/`P-10 >= 30 FPS`).
3. **`P-18 <= 0.500 MB` JS Brotli Headroom & UI Context Sizing:** Combined App JS Brotli sits at `420,952 B` (`0.421 MB`, `79.0 KB` headroom) because `scripts/check-bundle-size.mjs` sums all `*.js` files in `packages/app/dist/assets/` and `index-*.js` currently duplicates `151.7 KB` pre-minified `@sjcad/kernel` code (`document-persistence`, `feature-schema`, `parameters`, `timeline-reorder`) already bundled inside `cad.worker-*.js`. Furthermore, stuffing all of `M3.4c` + `M4.1` + `M4.4` + `M5.1` + 2D Sketch Splines into a single UI track would exceed the `40–65%` target / `70%` hard context ceiling.

---

## Decisions

### 1. `INFRA-WASM-1`: Staged `wasm32` Pthreads Gate, Toolkit Trimming & Reproducible Distribution
1. **Staged Acceleration Gate (Zero Speculative Risk):**
   - **Stage 0 (Empirical Baseline):** Measure upstream `occt-wasm@5.18.6` (`PR #501` `GetStickVertices` index + OCCT `V8.0.2`) on `P-07` (`packages/kernel/tests/bench-perf.ts`).
   - **Stage 1 (Single-Threaded Check):** Only if `v5.18.6` + clean single-threaded OCCT patch meets `P-07 <= 500 ms` med shall `INFRA-WASM-1` ship single-threaded (zero COOP/COEP changes).
   - **Stage 2 (Expected Primary Path — `-pthread` + Trimmed OCCT):** Compile pinned `v5.18.6` (`andymai/OCCT` `a9620f6` + SJ Cad patches) with `-pthread` (removing `-DIGNORE_NO_ATOMICS=1`), `-sENVIRONMENT=web,worker,node`, `-sSTACK_SIZE=8388608`, **NO `-flto`** (banned per upstream `#293`), and a bounded pthread pool (`PTHREAD_POOL_SIZE` capped `<= 6`, e.g. `Math.min(hardwareConcurrency, 6)`) to prevent nested-worker deadlocks and keep `P-02 <= 800 ms`.
   - **Cross-Origin Isolation (`COOP`/`COEP`) with `E-01` Offline Parity:** When Stage 2 is active, attach `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` in `packages/app/vite.config.ts` (`server.headers` & `preview.headers`), `packages/app/vite.perf.config.ts`, and `packages/app/pwa-sw-plugin.ts` (preserving headers on SW precached responses while keeping generated SW source `< 5_000 B` per `packages/app/tests/pwa-sw.test.ts:81`, so offline reload stays `crossOriginIsolated === true`; zero external network requests per `E-01` means zero broken assets).
2. **Single `.wasm` Binary, `-pthread` JS Glue Budget & WASM Size Budget (`P-18 <= 4.800 MB` WASM Target, `<= 5.000 MB` WASM / `<= 0.500 MB` JS Hard Gates):**
   - Ship exactly **one** `.wasm` binary (never dual threaded + non-threaded binaries in `dist/assets/`).
   - **Account for `-pthread` JS Glue / `.worker.js` in `P-18` App JS (`Unverified — needs spike`):** `scripts/check-bundle-size.mjs:100-126` sums every `*.js` in `dist/assets/`; any `-pthread` JS glue growth in `occt-wasm-*.js` or separate `.worker.js` must fit inside combined `App JS <= 500,000 B` after Track C merges (offset by omitting unused `png.js` + Track C's `~30–38 KB` JS reclamation).
   - **Retain `libTKHLR.a`** (`projectEdges` — required for `M5.3` `D-01` orthographic HLR 2D drawings).
   - Reclaim WASM Brotli budget via:
     1. `-DUSE_RAPIDJSON=OFF` and excluding `libTKDEGLTF.a`, `libTKRWMesh.a`, `libTKDESTL.a` (zero calls from `@sjcad/kernel`; SJ Cad uses pure-TS `stl-exporter.ts`).
     2. Selective **`-Oz`** compilation on `DataExchange` (`TKDESTEP`, `TKXSBase`, `TKXCAF`) and `ApplicationFramework` (`TKLCAF`, `TKCAF`, `TKCDF`), while preserving **`-O3 -msimd128`** on `FoundationClasses`, `ModelingData`, and `ModelingAlgorithms` (`TKBO`, `TKBool`, `TKGeomAlgo`, `TKMesh`, `TKFillet`, `TKOffset`).
     3. Omitting unused JS-only PNG rasterizer bindings (`png.js`) from the custom wrapper where clean.
3. **Upstream Bugfixes & Additive Bindings Bundled into `INFRA-WASM-1`:**
   - **OCCT `BRepFill_Filling.cxx` Patch (`fillSurface "G2"`):** Map `GeomAbs_C0 -> 0`, `GeomAbs_G1 -> 1`, `GeomAbs_G2 -> 2` before constructing `BRepFill_CurveConstraint` / `GeomPlate_CurveConstraint` (fixing OCCT V8.0.2 `Tang > 2` crash).
   - **TS `surfaceCurvature` Patch:** Correct unpacking order (`mean: vec.get(0), gaussian: vec.get(1), max: vec.get(2), min: vec.get(3)`).
   - **XCAF Matrix & Prototype Reference Bindings (`A-07`/`P-14`):** Add `xcafAddComponentMatrix(docId, parent, shape, m12)` and `xcafAddComponentRef(docId, parentTag, prototypeTag, m12)` for exact `SE(3)` placements and O(1) STEP prototype sharing (`NEXT_ASSEMBLY_USAGE_OCCURRENCE`).
   - **`XCAFDoc_DimTolTool` (`X-04`) Minimal Spike:** Expose 3 thin Embind wrappers (`xcafAddDatum`, `xcafAddGeomTolerance`, `xcafGetGeomTolerances`) + 1 STEP AP242 round-trip test. Keep `X-04` as `DECLARED-GAP` in Wave 4 (full MBD/PMI schema queues in `M5.3`/`M6.2`).
4. **Reproducible Patchset-Over-Upstream Distribution (Zero Git Binary Bloat):**
   - Store **only text files** in `wasm/` (`wasm/upstream.json`, `wasm/patches/occt/*.patch`, `wasm/patches/facade/*.patch`, `wasm/scripts/build-local.sh` using gitignored `.wasm-toolchain/`, and `wasm/THIRD_PARTY_NOTICES.md` with `LGPL-2.1-only` + OCCT exception + `MIT`/`Apache-2.0` notices).
   - Build and publish immutable versioned tarballs (`occt-wasm-sjcad-<version>.tgz` + `SHA256SUMS`) via dedicated `workflow_dispatch`-only `.github/workflows/build-occt-wasm.yml` (never runs on normal PR `ci.yml`).
   - Consume via immutable GitHub Release `.tgz` URL in `packages/kernel/package.json` pinned by npm `package-lock.json` `sha512` integrity hash (`0 B` binary bloat in `.git`; `boundaries.test.ts` remains strictly isolated to `packages/kernel/src/adapter/occt-wasm-kernel.ts`).

### 2. Pre-Wave 4 Seam Prep PR (`chore/wave-4-seam-prep`)
Before Wave 4 builders branch, `@coordinator` merges one small (~60 LOC) verified seam prep PR on `main` (analogous to Wave 3's PR #44) to guarantee `∩ = ∅` disjoint ownership across all 3 Wave 4 tracks:
1. Add `"sideEffects": false` to all 6 headless `packages/{kernel,interchange,leather,assembly,horology,cam}/package.json`.
2. Add lean subpath exports to `packages/kernel/package.json`:
   - `"./precision"` -> `./src/precision/precision-profile.ts`
   - `"./datum"` -> `./src/datum/datum-geometry.ts`
   - `"./sketch-schema"` -> `./src/sketch/sketch-schema.ts`
   - `"./sketch-modify"` -> `./src/sketch/sketch-modify.ts`
   - `"./parameter-types"` -> `./src/parameters/parameter-types.ts` *(exposes `PARAMETER_UNIT_SUFFIXES` with zero evaluator/parser drag)*
   *(preserving `"."` and `"./sketch-project-text"` 100% intact)*.
3. Add `"@sjcad/assembly": "*"` to `packages/app/package.json` and refresh `package-lock.json` (zero external npm deps).
4. Add 3 strictly additive `M5.1` port hooks to `packages/kernel/src/port/brep-kernel.ts` & `packages/kernel/src/adapter/occt-wasm-kernel.ts`:
   - `locateShape(shapeId: ShapeId, matrix3x4: AffineMatrix3x4): ShapeId` (O(1) topology-sharing `this.#occt.located`).
   - `getWasmHeapBytes(): number` (exact WASM linear memory size via `this.#occt.getRawModule().HEAPU32.buffer.byteLength`).
   - Optional pure-assembly container support on `XcafExportNode` (`shapeId?: ShapeId | undefined`, `assembly?: boolean | undefined`) handled across `#validateXcafNodes`, `exportXcafStep` (root via `occt.makeCompound([])` + `addShape(emptyC, { name, assembly: true })`), **and** `#addXcafChildren` (nested subassemblies via `occt.makeCompound([])` + `addChild(parentLabel, emptyC, { name, location })`) inside `checkpoint()`/`releaseSince(mark)` (empirically confirmed on `occt-wasm@5.18.1`), so `M5.1` exports arbitrary multi-level `root -> subassembly -> part` hierarchies cleanly without dummy geometry.

### 3. `M5.1` Assemblies Core, XCAF Hierarchy & `THREE.InstancedMesh` Architecture
1. **Headless Assembly DAG (`packages/assembly/src/**`):**
   - Immutable `AssemblyDocument` DAG (`PartDefinition`, `AssemblyNode`, `ComponentInstance` with `SE3Transform` + material `densityGPerCm3` + optional `colorOverrideSrgb`, cycle-checked topological flattening to world `SE(3)` poses, deterministic BOM aggregation by `PartDefinitionId`, and exact parallel-axis mass/CoM/inertia tensor rollups `A-06 <= 1e-6`).
   - Execute both registered ADR `007` `M5.1` spikes in Vitest: (a) empirical `XCAFDocument.addChild` `rotZ * rotY * rotX` Euler round-trip verification (`<= 1e-6 mm`), and (b) `booleanOp(Common)` immutability & precision on `locateShape()` shapes with `P-13 = 0` leaks.
   - Re-use `locateShape()` for O(1) topology-sharing 500-part assemblies, measuring peak WASM heap via `getWasmHeapBytes()` (`P-12 <= 2.5 GB`), large STEP export/import latency (`P-14 <= 20 s` export / `<= 60 s` import), and honest 2,000-part `A-04` report-only `DECLARED-GAP`.
2. **XCAF STEP AP242 Multi-Level Hierarchy (`packages/interchange/src/3d/xcaf-assembly.ts`):**
   - Deterministic `exportAssemblyToXcafStep` & `importAssemblyFromXcafStep` preserving root/subassembly/part hierarchy, names, sRGB colors, and world placements to `<= 1e-6 mm` (`A-07`, `K-08` deterministic, `P-13 = 0` leaks).
   - Uses stock `XcafExportNode` Euler decomposition immediately on `occt-wasm@5.18.1` and transparently benefits from `xcafAddComponentMatrix` / `xcafAddComponentRef` once Track A merges.
3. **Real 500-Part `THREE.InstancedMesh` Viewport (`packages/app/src/viewport/assembly-renderer.ts`):**
   - Pure Three.js `AssemblyViewportRenderer` accepting normalized `{ partId, mesh: TessellatedMesh, instances: { instanceId, matrix3x4, colorHex? }[] }` (zero cross-track runtime coupling to Track B).
   - Upgrades `packages/app/perf/viewport-bench.ts` & `run-browser-perf.ts` (`mode=p10`) from the `INFRA-BENCH-3` synthetic `TorusKnotGeometry` proxy to **real OCCT-tessellated parametric prototypes** instanced across **500 `SE(3)` placements (`>= 5,000,000` triangles)** via `AssemblyViewportRenderer` (`A-03` & `P-10 >= 30 FPS` real desktop gate).

### 4. `P-18` JS Brotli Zero-Weakening Budget Strategy (`<= 0.500 MB`)
1. **No Weakening of `P-18`:** `DEFAULT_JS_LIMIT_BYTES = 500_000` and `DEFAULT_WASM_LIMIT_BYTES = 5_000_000` in `scripts/check-bundle-size.mjs` remain untouched. Combined `App JS` (`index-*.js` + `cad.worker-*.js` + `occt-wasm-*.js` + any Emscripten `-pthread` `.worker.js`) must remain `<= 500,000 B`.
2. **Eliminate Main-Thread Kernel Duplication (`~30–38 KB` Brotli Reclaimed, `Unverified — needs spike`):**
   - `cad.worker.ts` attaches `serializedDocumentJson` (canonical `.sjcad.json` string), `evaluatedParameters`, and `reorderRangesByFeature` to `EVALUATION` responses, removing runtime imports of `serializeDocument`, `evaluateParameterTable`, `validateParameterName`, and `getValidFeatureReorderRange` from main-thread `main.ts` and `studio-state.ts` while preserving synchronous `localStorage` autosave shadow writes (`E-03` `50/50` crash recovery intact).
   - Main-thread UI & viewport files (`packages/app/src/{main,ui,viewport,persistence,pwa}/**`) import runtime helpers strictly from lean `@sjcad/kernel/{precision,datum,sketch-schema,parameter-types}` subpaths and use lightweight local UI constants/validators for parameter-name regex, `ISO_METRIC_THREADS` (`M3`–`M12` selector table), and `CASTING_DRAFT_PRESETS_RAD` (`1.5°/2.0°/3.0°`) so `parameter-evaluator.ts` and `hole-thread-builder.ts` are never dragged back into `index-*.js`.
   - Frozen `packages/app/src/sketch/**` is explicitly exempt from the `@sjcad/kernel` root-barrel ban in Wave 4 (leaving `sketch-session.ts`, `sketch-overlay.ts`, and `sketch-snapping.ts` untouched until Wave 5).
3. **Extended Single-Side Worker Import Guard:**
   - Static unit test in `packages/app/tests/` asserts zero runtime imports from `@sjcad/assembly`, `@sjcad/leather`, `@sjcad/interchange` anywhere outside `packages/app/src/worker/cad.worker.ts`, and zero runtime imports from `@sjcad/kernel` root barrel anywhere under `packages/app/src/**` outside `packages/app/src/worker/cad.worker.ts` and frozen `packages/app/src/sketch/**`.

### 5. Wave 4 vs. Wave 5 UI Scope Split (40–65% Context Ceiling & `01`–`07` Golden Lock)
- **Wave 4 Track C (`M4-UI-2` — Sole `packages/app/src/**` track, sized for `~55–63%` context):**
  1. `P-18` JS deduplication & lean subpath migration (`~32–40 KB` Brotli reclaimed first).
  2. `M3.4c` 6 core solid PropertyManagers (`Hole` w/ ISO threads & DRO, `Draft`, `Rib`, `Split Body`, `Scale Body`, `Move/Copy Body`) in modular `m34c-drafts.ts` + `property-manager-m34c.ts`.
  3. `M4.1` all 5 `U-02` surface analysis viewport overlays (`surface-analysis-overlay.ts`: Zebra, Curvature, 3D Comb, `OR-03` Draft Angle Map w/ pull vector & undercut highlights, Deviation) + NURBS Surfacing inspector.
  4. `M4.4` HPGL/PLT export & Multi-Die Batch press validation (`OR-02`/`OR-11`) in `StudioDrawer` `Tier-1 Export` tab (below the fold so `07-05.png` stays `0.0000%` identical).
  5. `M5.1` `AssemblyViewportRenderer` (`THREE.InstancedMesh`) + real 500-part OCCT `A-03`/`P-10` browser benchmark upgrade.
  6. Mandatory ADR `013` Layer 2 script `08-m34c-surface-hpgl-instanced` (`01`–`07` goldens byte-identical).
- **Cleanly Deferred to Wave 5 UI (alongside `M5.2` Mates):**
  1. 2D Sketcher interactive spline drawing tool & `G2` constraint UI (`packages/app/src/sketch/**` untouched in Wave 4; headless `S-02 = 21` / `S-03 = 100%` already green on `main`).
  2. Widened `Extrude` (`upToFace`/`thin`/`draftAngle`) & `Sweep` (`auxSpine`/`twist`) UI extensions (headless `F-01 = 100%` / `F-10 = 20/20` already green on `main`).
  3. Interactive Assembly Tree, BOM Drawer, and 3D Mate Workbench UI (consumes Wave 4 Track B `@sjcad/assembly` + Wave 5 `M5.2` mates).

---

## Consequences

- **Positive:** Resolves the `PERF-1b` `P-07` impasse honestly with verified root cause, protects `P-18` JS & WASM limits with `>= 110 KB` JS and `>= 200 KB` WASM headroom, preserves `libTKHLR.a` for `M5.3`, achieves strict mathematical pairwise disjointness (`∩ = ∅`) across all 3 parallel Wave 4 tracks, and keeps every builder realistically inside `45–64%` context.
- **Risks & Mitigations:**
  - *Emscripten `-pthread` inside Dedicated Worker / `E-01` offline SW:* Mitigated by Stage 0–2 gate, bounded `PTHREAD_POOL_SIZE <= 6`, COOP/COEP header re-attachment in `pwa-sw-plugin.ts`, and mandatory Playwright `E-01` + `E-05` + `bench:browser` verification before merging Track A.
  - *`INFRA-WASM-1` compile/debug context overrun:* Mitigated by explicit 70% checkpoint split boundary (`INFRA-WASM-1a` patchset + verified build vs. `INFRA-WASM-1b` tarball pin + COOP/COEP integration) and placing Track A at Merge 3 so Tracks B & C land unblocked.
