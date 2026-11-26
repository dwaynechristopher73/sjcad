# R7 — Custom `occt-wasm` Build (`INFRA-WASM-1`), `P-07 <= 500 ms` Root Cause, `P-18` JS/WASM Budget & `M5.1` Assembly Seams

- **Date:** 2026-11-26
- **Status:** Complete (Grounded in `main` `a6babe1`, `occt-wasm@5.18.1` / upstream `v5.18.6`, and empirical local profiling)
- **Authors:** `@researcher-wasm` (upstream `andymai/occt-wasm` & OCCT C++ audit) + `@architect-planner` (`P-18` JS sourcemap/Brotli profiling & `M5.1`/UI seam audit)
- **Feeds:** [ADR 014](../decisions/014-custom-occt-wasm-and-wave-4-architecture.md) and [Wave 4 Manifest](../prompts/waves/wave-4/WAVE-4-MANIFEST.md)
- **Zero-Fabrication Evidence Tags (ADR 011 §5):**
  - `[A]` Verified directly from installed binaries, local build measurements, source files, or official upstream source/releases (exact path/line/URL cited).
  - `[B]` Technical documentation / architectural inference grounded in verified source structure.
  - `[C]` Engineering target or comparative baseline without published vendor measurement.
  - `Unverified — needs spike` Any performance speedup, byte-size delta, or runtime behavior not yet empirically measured on SJ Cad's host.

---

## 1. Executive Summary (Critical Architectural Reversal)

Direct inspection of upstream `andymai/occt-wasm` C++ and Rust build scripts disproved two assumptions carried forward from `PERF-1b` and ADR `013` §7.1:

1. **`SetUseOBB(true)`, `SetRunParallel(true)`, `-O3 -msimd128 -fwasm-exceptions -mtail-call`, and `wasm-opt -O4 --converge --gufa` are ALL ALREADY ENABLED in stock `occt-wasm@5.18.1` `[A]`.** A single-threaded custom build relying on `SetUseOBB` or compiler flags would produce **~0% speedup** on `P-07` (`1,050.99 ms` med on `502 + 502` crossing plates).
2. **Why `SetRunParallel(true)` executed serially `[A]`:** Upstream compiles OCCT without `-pthread` (`-DIGNORE_NO_ATOMICS=1`), so `sysconf(_SC_NPROCESSORS_ONLN) == 1` and `OSD_ThreadPool::Init()` allocates `0` worker threads. Reaching **`P-07 <= 500 ms` med** therefore requires **`wasm32` pthreads (`-pthread` + `SharedArrayBuffer` + COOP/COEP + bounded `OSD_ThreadPool`)** paired with **OCCT toolkit trimming + selective `-Oz`** to stay within **`P-18 <= 5.000 MB` WASM Brotli** (targeting `<= 4.800 MB`).
3. **Three high-leverage bonus discoveries `[A]`:**
   - **`fillSurface "G2"` failure is an OCCT V8.0.2 core bug** (`BRepFill_Filling.cxx:353,374` passing `GeomAbs_G2 == 3` directly into `BRepFill_CurveConstraint.cxx:47-51`, which rejects `Tang > 2`) — fixed by a 6-line C++ patch.
   - **`surfaceCurvature` field permutation is a 4-line TS unpacking bug** (`node_modules/occt-wasm/dist/index.js:2029-2038` and upstream `v5.18.6` `ts/src/index.ts:3139-3148`).
   - **`XCAFDoc_DimTolTool`, `StepDimTol_*`, and `STEPCAFControl_Writer::myGDTMode(true)` are ALREADY linked in stock `occt-wasm.wasm`**, so exposing a 3-method `X-04` PMI spike costs near-zero WASM bytes.
4. **Empirical `P-18` JS Brotli Audit (`420,952 B / 500,000 B`, `79.0 KB` headroom) `[A]`:**
   - `scripts/check-bundle-size.mjs:100-126` recursively sums **every `*.js`** file in `packages/app/dist/assets/`, so naive `import()` code-splitting does **not** reduce `P-18`.
   - Rollup `generateBundle` inspection proved **`151.7 KB` pre-minified `@sjcad/kernel` code** (`document-persistence.ts` `53.2 KB`, `feature-schema.ts` `47.8 KB`, `parameter-evaluator.ts` `20.0 KB`, `expression-parser.ts` `12.5 KB`, `parameter-bindings.ts` `11.0 KB`, `timeline-reorder.ts` `7.1 KB`) plus `occt-wasm/dist/types.js` (`5.9 KB`) — **`~157.6 KB` pre-min total** (note: `sketch-spline.ts` `8.8 KB` is legitimately live via `sketch-modify.ts:16-24` used by `sketch-session.ts`) — are **duplicated verbatim inside main-thread `index-*.js`** alongside `cad.worker-*.js` because (a) none of the 6 headless `packages/*/package.json` files set `"sideEffects": false`, and (b) `main.ts:1066` (`serializeDocument`) and `studio-state.ts:157,238` (`evaluateParameterTable`, `getValidFeatureReorderRange`) pull heavy worker-owned modules onto the main thread. Reclaiming this duplication recovers **`~30–38 KB` Brotli** (`Unverified — needs spike`) with zero weakening of `P-18 <= 0.500 MB`.

---

## 2. Upstream `andymai/occt-wasm` Deep Audit `[A]`

### 2.1 Installed vs. Latest Release
- **Installed:** `occt-wasm@5.18.1` (`node_modules/occt-wasm/package.json:2-3,46`, `MIT OR Apache-2.0`; OCCT `LGPL-2.1-only` + OCCT exception; `occt-wasm.wasm` `21,378,844 B` raw / `4,738,664 B` Brotli q=11 = `22.2%`; unpacked `22,065,810 B`).
- **Latest on npm & GitHub:** **`v5.18.6`** (`https://github.com/andymai/occt-wasm/releases/tag/v5.18.6`, published `2026-11-25T18:55:52Z`, unpacked `22,100,142 B`).
- **Notable upstream deltas `v5.18.1 -> v5.18.6` (`CHANGELOG.md`) `[A]`:**
  - `v5.18.2` (`fcb03e7`, PR `#501`): OCCT patch `d4c7091` indexes `BOPAlgo_PaveFiller::GetStickVertices` interference tables by shape (upstream benchmarks: 428-prism cut `1,746.7 -> 1,575.9 ms` `-9.8%`; 8-lattice 2,397-face cut `3,768.3 -> 3,605.2 ms` `-4.3%`; 135+433 fuse `123.1 -> 123.5 ms`). Impact on SJ Cad `P-07`: `Unverified — needs spike` (projected ~5–15%, insufficient alone for `<= 500 ms`).
  - `v5.18.3`–`v5.18.6` (`#506`, `#509`, `#512`, `#517`): OCCT upgraded to **`V8.0.2`** (`andymai/OCCT` branch `wasm-patches-v8`, commit `a9620f61e167ebaef90a15d61d25ebe00a6a8720`, 10 patches atop V8.0.2), plus fillet and empty-wire-polygon trap fixes.
  - Neither `surfaceCurvature` nor `fillSurface "G2"` is fixed in `v5.18.6` (`ts/src/index.ts:1088,3139-3148`).

### 2.2 Exact Upstream Build Stack & Compiler Flags `[A]`
- **Emscripten:** `emscripten/emsdk:5.0.3` (`Dockerfile.builder:5`, `Dockerfile:2`); prebuilt OCCT static-lib image at `ghcr.io/andymai/occt-wasm-builder:latest` (`.github/workflows/build-wasm.yml:17`).
- **OCCT CMake (`Dockerfile.builder:24-41`, `xtask/src/build.rs:36-62`):**
  - `-G Ninja -DCMAKE_BUILD_TYPE=Release -DBUILD_LIBRARY_TYPE=Static`
  - Enabled modules: `FoundationClasses`, `ModelingData`, `ModelingAlgorithms`, `DataExchange`, `ApplicationFramework`.
  - Disabled modules/features: `Visualization=FALSE`, `Draw=FALSE`, `USE_FREETYPE=OFF`, `USE_RAPIDJSON=ON`.
  - Flags: `CMAKE_C/CXX_FLAGS="-fwasm-exceptions -O3 -msimd128 -DIGNORE_NO_ATOMICS=1 -DOCCT_NO_PLUGINS"`.
- **C++ Binding Architecture:** Rust `xtask` codegen (`xtask/src/codegen/config.rs`) emits `facade/generated/{kernel.cpp,bindings.cpp}` (Embind) + hand-written `facade/src/{kernel.cpp,thread_groove.cpp}` + `facade/js/{exception_boundary.js,symbol_dispose.js}`.
- **Link & `wasm-opt` (`xtask/src/build.rs:14-15,243-286,352-361`):**
  - `-lembind -fwasm-exceptions -msimd128 -mtail-call -O3` (supports `--size` -> `-Oz`), `-sSTACK_SIZE=8388608` (8 MB required per upstream `#306`), `-sINITIAL_MEMORY=134217728`, `-sMAXIMUM_MEMORY=4294967296`, `-sALLOW_MEMORY_GROWTH=1`, `-sEVAL_CTORS=2`, `-sWASM_BIGINT`, `-sMODULARIZE=1`, `-sEXPORT_ES6=1`.
  - **`-flto` is explicitly banned** per upstream `#293`: Emscripten/Binaryen LTO miscompilation corrupts linear heap during boolean/fillet sequences `[A]`.
  - Post-link: `wasm-opt -O4 --strip-debug --strip-producers --converge --gufa --enable-bulk-memory --enable-sign-ext --enable-nontrapping-float-to-int --enable-mutable-globals --enable-exception-handling --enable-simd --enable-tail-call`.

---

## 3. `P-07 <= 500 ms` Root Cause & Acceleration Matrix

### 3.1 Fixture & Profiled Bottleneck `[A]`
- **Fixture (`packages/kernel/tests/bench-perf.ts:340-393,841-889`):** Two identical `260 × 44 × 12 mm` axis-aligned plates (`bodyA` at `[0,0,0]`, `bodyB` at `[2,2,6]`), each with `31 × 4 = 124` rectangular through-pockets (`6 + 124 × 4 = 502` planar faces each). Union yields `1,252` faces and `182,760 mm³` volume.
- **`PERF-1b` Breakdown (`docs/handoffs/sessions/2026-11-24-perf-1b.md:35-50`):** `occt.split` = `932.79 ms` vs. bare `occt.fuse` = `955.46 ms` -> **`97.6%` of runtime is `BOPAlgo_PaveFiller`**, scaling super-linearly (`102+102`: `96.2 ms`, `294+294`: `406.8 ms`, `502+502`: `955.5 ms`, full `bench-perf.ts` med: `1,050.99 ms` on `75c216b`).

### 3.2 Evaluation of Acceleration Levers

| Lever | Current Status in `v5.18.1` | Expected `P-07` Impact | Safety / Trade-Offs | Evidence |
| :--- | :--- | :--- | :--- | :---: |
| `BOPAlgo_Options::SetUseOBB(true)` | **Already ON** (`facade/generated/kernel.cpp:377,1734,1795,1835`) | `~0%` (all 1,004 faces are axis-aligned planar so OBB == AABB; testing `SetUseOBB(false)` is `Unverified — needs spike`, expected `< 5%`) | No gain | `[A]` |
| Compiler `-O3 -msimd128 -mtail-call` + `wasm-opt -O4` | **Already ON** (`xtask/src/build.rs:243-286,352-361`) | `0%` | `-flto` **BANNED** (upstream `#293` heap corruption) | `[A]` |
| `BOPAlgo_GlueShift` / `GlueFull` | Disabled | N/A — **FORBIDDEN** | `PERF-1b` proved `+24.2%` volume corruption (`226,944` vs `182,760 mm³`) | `[A]` |
| `myNonDestructive = false` | **Already `false`** (`BOPAlgo_PaveFiller.cxx:61`) | `0%` | Already optimal | `[A]` |
| Upstream `v5.18.6` (`PR #501` `GetStickVertices` index) | Not yet installed | `~5–15%` (`~900–980 ms`, `Unverified — needs spike`) | Zero risk; helpful baseline, insufficient alone | `[A]` / spike |
| **`wasm32` Pthreads (`-pthread` + `SharedArrayBuffer` + `OSD_ThreadPool`)** | `SetRunParallel(true)` **already called** (`kernel.cpp:1834`), but OCCT built with `-DIGNORE_NO_ATOMICS=1` (0 worker threads) | **Primary path: `2.5×–4×` (`~260–420 ms` med on 16C/32T desktop, `Unverified — needs spike`)** | Requires COOP/COEP headers, bounded `PTHREAD_POOL_SIZE` (`<= 6`) to protect `P-02 <= 800 ms`, single `.wasm` + toolkit trimming to protect `P-18 <= 5.0 MB` | `[A]` / spike |

### 3.3 Pthreads Engineering Constraints & Mitigations
1. **Parallel OCCT Call Graph `[A]`:** `BOPAlgo_PaveFiller` already dispatches `PerformEE`, `PerformEF` (`BOPAlgo_PaveFiller_5.cxx:317,1129`), `PerformFF` (`BOPAlgo_PaveFiller_6.cxx:648`), `MakeSplitEdges`, and `MakeBlocks` through `BOPTools_Parallel::Perform(myRunParallel, ...)` -> `OSD_Parallel::For` (`OSD_Parallel.hxx:352-377`) -> `OSD_ThreadPool::DefaultPool()` (`OSD_ThreadPool.cxx:111-165`) -> `OSD_Thread` (`pthread_create`, `OSD_Thread.cxx:186`).
2. **COOP/COEP Headers & Offline PWA (`E-01`) `[A]`:**
   - Must set `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` in `packages/app/vite.config.ts` (`server.headers` & `preview.headers`) and `packages/app/vite.perf.config.ts`.
   - `packages/app/pwa-sw-plugin.ts` MUST preserve/re-attach COOP+COEP headers on precached/served responses so offline reload in `packages/app/e2e/pwa-offline.spec.ts:118-126` maintains `self.crossOriginIsolated === true`.
   - Because SJ Cad enforces `0` external network requests (`E-01`), `require-corp` breaks zero assets.
3. **Nested Dedicated Web Worker (`cad.worker.ts`) & `P-02 <= 800 ms` `[B]` / `Unverified — needs spike`:**
   - Pre-allocate a bounded pthread pool during init (`PTHREAD_POOL_SIZE = Math.min(hardwareConcurrency, 6)` or `4`–`6`, never `32`!) to avoid dynamic `pthread_create` deadlocks inside a Dedicated Worker and bound startup overhead to `~40–150 ms` (`Unverified — needs spike`, leaving `> 550 ms` headroom under `P-02 <= 800 ms`, currently `76.4 ms`).
   - Verify both Chromium Dedicated Worker (Playwright `E-01`/`E-05` + `bench:browser`) and Node `worker_threads` (`npm run test:unit` + `bench-perf.ts`).
4. **Single `.wasm` Binary & `-pthread` JS Glue Accounting (`P-18`) `[A]`:**
   - `scripts/check-bundle-size.mjs:100-126` sums every `*.wasm` **and every `*.js`** file in `packages/app/dist/assets/`. Shipping dual threaded + non-threaded `.wasm` files (~9 MB) would fail `P-18`; SJ Cad MUST ship **one** `.wasm` binary.
   - Any Emscripten `5.0.3` `-pthread` JS glue growth in `occt-wasm-*.js` or separately emitted `.worker.js` file counts directly against **`P-18` App JS (`<= 500,000 B`)** (`Unverified — needs spike`, projected `~3–15 KB` Brotli, offset by omitting unused `png.js` + Track C's `~30–38 KB` JS reclamation). Additionally, `packages/app/tests/pwa-sw.test.ts:81` enforces `buildServiceWorkerSource(...) < 5_000 B`.

---

## 4. WASM Size Budget (`P-18 <= 5.000 MB` Brotli) Analysis

### 4.1 Stock `occt-wasm@5.18.1` Composition `[A]`
- Raw `.wasm`: `21,378,844 B` (`code`: `18,958,469 B` / `88.7%`; `data`: `2,350,693 B` / `11.0%`; tables/metadata: `69,682 B` / `0.3%`).
- Brotli `q=11`: `4,738,664 B` (`4.739 MB` / `5.000 MB` limit -> `261 KB` headroom).
- Already excluded upstream (`xtask/src/build.rs:165-191`, `Dockerfile.builder:31-35`): `Visualization`, `Draw`, `FreeType`, `TKDEIGES`, `TKStd*`, `TKBin*`, `TKXml*`, `TKTObj`, `TKDEVRML`, `TKDEOBJ`, `TKDEPLY`, `TKDECascade`, `TKXMesh`, `TKFeat`, `TKHelix`, `TKVCAF`/`TKV3d`.

### 4.2 `@sjcad/kernel` Exact Method Usage & Reclamation Plan `[A]`
Auditing `packages/kernel/src/adapter/occt-wasm-kernel.ts` shows **103 distinct `this.#occt.*` methods** plus `XCAFDocument` (`addShape`, `addChild`, `addSubShape`, `getReferredLabel`, `getLabelInfo`, `getChildren`, `getRoots`, `getLocation`, `exportSTEP`, `close`), with **zero calls** to:
1. **`xcafExportGLB` / `xcafExportGLTF` -> Drop `libTKDEGLTF.a`, `libTKRWMesh.a`, and `-DUSE_RAPIDJSON=OFF`:** `RWGltf` has 24 symbol hits in stock `.wasm` (estimated `~150–300 KB` Brotli savings, `Unverified — needs spike`).
2. **`importStl*` / `exportStl*` -> Drop `libTKDESTL.a`:** SJ Cad uses pure-TS `packages/interchange/src/3d/stl-exporter.ts` (estimated `~30–80 KB` Brotli savings, `Unverified — needs spike`).
3. **`libTKHLR.a` (`projectEdges`, 22 hits) -> RETAIN:** Currently 0 calls, but required for `M5.3` `D-01` exact orthographic HLR 2D projections (`<= 1e-4 mm`). Do NOT strip `libTKHLR.a`.
4. **Selective `-Oz` on Cold Toolkits + `-O3 -msimd128` on Hot Modeling Toolkits (Highest-Leverage Lever):**
   - Compile `DataExchange` (`TKDESTEP`, `TKXSBase`, `TKXCAF`) and `ApplicationFramework` (`TKLCAF`, `TKCAF`, `TKCDF`) with **`-Oz`**, while keeping `FoundationClasses`, `ModelingData`, and `ModelingAlgorithms` (`TKBO`, `TKBool`, `TKGeomAlgo`, `TKMesh`, `TKFillet`, `TKOffset`) at **`-O3 -msimd128`**.
   - Projected savings: **`~400 KB–1.0 MB` Brotli** (`Unverified — needs spike`) with `0%` slowdown on `P-03`–`P-08`, comfortably absorbing `-pthread` overhead (`~50–200 KB` Brotli, `Unverified — needs spike`) and targeting **`<= 4.800 MB` WASM Brotli** (`>= 200 KB` headroom).

---

## 5. Wave 3 Track B Bugs, `M5.1` XCAF APIs & `XCAFDoc_DimTolTool` (`X-04`) `[A]`

1. **Bug (a) — `surfaceCurvature` Field Permutation (`v5.18.1` & `v5.18.6`):**
   - C++ `facade/generated/kernel.cpp:4150-4154` emits `{mean, gaussian, maxK, minK}`.
   - TS `node_modules/occt-wasm/dist/index.js:2029-2038` (`v5.18.6` `ts/src/index.ts:3139-3148`) unpacks `{ min: vec.get(0), max: vec.get(1), gaussian: vec.get(2), mean: vec.get(3) }`.
   - **Fix:** Swap TS unpacking (`mean: vec.get(0), gaussian: vec.get(1), max: vec.get(2), min: vec.get(3)`). `occt-wasm-kernel.ts::#decodeCurvatureSample` remains forward-compatible.
2. **Bug (b) — `fillSurface "G2"` Crash (Root Cause in OCCT V8.0.2 Core):**
   - `node_modules/occt-wasm/dist/index.js:631` passes `2` -> `facade/generated/kernel.cpp:3229-3235` maps `case 2: order = GeomAbs_G2` (enum integer `3` in `GeomAbs_Shape.hxx`).
   - OCCT `src/ModelingAlgorithms/TKBool/BRepFill/BRepFill_Filling.cxx:353,374` passes `CurOrder` (`3`) directly as `int Tang` to `BRepFill_CurveConstraint.cxx:47-51`, which throws `"BRepFill : The continuity is not G0 G1 or G2"` whenever `Tang > 2`.
   - **Fix:** 6-line OCCT patch in `BRepFill_Filling.cxx` mapping `GeomAbs_C0 -> 0`, `GeomAbs_G1 -> 1`, `GeomAbs_G2 -> 2` before constructing `BRepFill_CurveConstraint` / `GeomPlate_CurveConstraint`.
3. **`M5.1` (`A-07`) `XCAFDocument` & `BRepKernel` Seams:**
   - `xcafAddComponent` (`kernel.cpp:6512-6520`) applies **`rotZ * rotY * rotX`** (extrinsic XYZ / intrinsic ZYX Euler angles) + `(tx, ty, tz)`.
   - `xcafAddComponent` (`kernel.cpp:6523-6524`) creates a new shape label per call (`shapeTool->AddShape(child)`). Adding **`xcafAddComponentMatrix(docId, parent, shape, m12)`** and **`xcafAddComponentRef(docId, parentTag, prototypeTag, m12)`** in `INFRA-WASM-1` eliminates Euler gimbal-lock drift for `A-07 <= 1e-6 mm` and enables true O(1) STEP `NEXT_ASSEMBLY_USAGE_OCCURRENCE` prototype sharing for 500-part assemblies (`P-14`).
   - **Already present in stock `occt-wasm@5.18.1` for Pre-Wave 4 Seam Prep (`M5.1`):**
     - `OcctKernel.located(shape, matrix12)` (`node_modules/occt-wasm/dist/index.d.ts:367`) -> expose as `BRepKernel.locateShape(shapeId, matrix3x4): ShapeId` (`O(1)` topology sharing).
     - `OcctKernel.getRawModule().HEAPU32.buffer.byteLength` (`index.d.ts:796`, `raw-types.d.ts:23`) -> expose as `BRepKernel.getWasmHeapBytes(): number` for exact `P-12 <= 2.5 GB` peak linear heap measurement.
     - `XCAFDocument.addShape(compound, { assembly: true })` (`xcaf-document.js:48-55`) & `occt.makeCompound([])` (empirically confirmed on `occt-wasm@5.18.1` for both root `addShape(emptyC, { name, assembly: true })` and nested subassembly `addChild(parentLabel, emptyC, { name, location })`) -> expose optional pure-assembly container handling on `XcafExportNode` at both root and nested child levels.
4. **`XCAFDoc_DimTolTool` (`X-04` Semantic PMI/GD&T) Spike:**
   - `XCAFDoc_DimTolTool` (2 hits), `XCAFDoc_Dimension` (2 hits), and `XCAFDoc_GeomTolerance` (2 hits) are **already linked** in stock `.wasm`, and `STEPCAFControl_Writer::STEPCAFControl_Writer()` (`STEPCAFControl_Writer.cxx:255`) already sets `myGDTMode(true)`.
   - Exposing a minimal 3-method spike (`xcafAddDatum`, `xcafAddGeomTolerance`, `xcafGetGeomTolerances`) costs `~10–30 KB` raw / `~3–10 KB` Brotli (`Unverified — needs spike`). Keep `X-04` as `DECLARED-GAP` in Wave 4 while landing the 3-method spike + STEP AP242 round-trip test so no second WASM rebuild is needed for `M5.3`/`M6.2`.

---

## 6. Empirical `P-18` JS Brotli Audit (`75c216b` -> Reclamation Strategy) `[A]`

Measured via `vite build --sourcemap` + Rollup `generateBundle` rendered byte profiling + `scripts/check-bundle-size.mjs` (Brotli `q=11`):

| Asset (`packages/app/dist/assets/`) | Raw Minified Bytes | Brotli `q=11` Bytes | Share of `500 KB` JS Limit |
| :--- | ---: | ---: | ---: |
| `index-*.js` (main thread) | `1,055,203 B` | `220,213 B` (`0.220 MB`) | `44.0%` |
| `cad.worker-*.js` (Web Worker) | `793,059 B` | `179,845 B` (`0.180 MB`) | `36.0%` |
| `occt-wasm-*.js` (Emscripten glue) | `66,559 B` | `20,894 B` (`0.021 MB`) | `4.2%` |
| **Total App JS** | **`1,914,821 B`** | **`420,952 B` (`0.421 MB`)** | **`84.2%` (`79.0 KB` headroom)** |

### Exact Root Causes of Main-Thread JS Duplication (`index-*.js`) `[A]`
1. **Main-Thread `serializeDocument` (`packages/app/src/main.ts:1066`):** `serializeDocument` calls `validateAndNormalizeDocumentState`, pulling `document-persistence.ts` (`53,210 B` pre-min) + `feature-schema.ts` (`47,847 B`) + `parameter-bindings.ts` (`11,047 B`) + `parameters/*` (`32,512 B`) into `index-*.js` — **100% duplicated** with `cad.worker.ts`!
2. **Main-Thread Parameter/Reorder Helpers (`packages/app/src/ui/studio-state.ts:7-10,157,238`):** Imports `evaluateParameterTable` and `getValidFeatureReorderRange` (`timeline-reorder.ts` `7,070 B`) onto the main thread when the Worker already evaluates `DocumentSession`.
3. **Missing `"sideEffects": false` & Root Barrel Drag:** None of `packages/{kernel,interchange,leather,assembly,horology,cam}/package.json` declare `"sideEffects": false`; importing helpers from `@sjcad/kernel` root barrel leaks `node_modules/occt-wasm/dist/types.js` (`5,947 B` pre-min) into `index-*.js` (while `sketch-spline.ts` `8,812 B` is legitimately live via `sketch-modify.ts:16-24` used by `sketch-session.ts`).
4. **Total Reclaimable Pre-Minified Main-Thread Duplication:** **`~157.6 KB` pre-min (`151.7 KB` document/parameter duplication + `5.9 KB` `occt-wasm/dist/types.js`) -> `~30–38 KB` Brotli `q=11`** (`Unverified — needs spike` exact post-refactor bytes; lifts JS headroom from `79.0 KB` to **`~109–117 KB`** before Wave 4 UI additions and any Emscripten `-pthread` JS glue / `.worker.js` overhead!).
5. **Why `cad.worker-*.js` grew `+20 KB` in Wave 3:** Legitimate Wave 3 Track A (`M3.4c-DOC` builders/normalizers) & Track B (`occt-wasm-kernel.ts` `M4.1` methods) plus stock `occt-wasm/dist/png.js` (`16,098 B` pre-min unused PNG encoder that `INFRA-WASM-1` can omit from the custom wrapper for another `~3–5 KB` Brotli savings, helping offset `-pthread` JS glue growth).

---

## 7. Reproducible Build Infrastructure & Host Verification `[A]`

- **Local Desktop Host:** `AMD Ryzen 9 3950X` (16C/32T, `31 GiB` RAM, Ubuntu 24.04.5 LTS). Installed: `g++`, `gcc`, `python3`, `git`, `gh`, `node`, `npm`. Not preinstalled: `docker`, `podman`, `emcc`, `cmake`, `ninja`, `wasm-opt`.
- **Two-Tier Reproducible Build Architecture:**
  1. **Git-Tracked Patchset Only (`wasm/`):** `wasm/upstream.json` (pinned `andymai/occt-wasm` `v5.18.6` SHA, `andymai/OCCT` `a9620f6` SHA, `emsdk 5.0.3`, expected `.tgz` SHA-512), `wasm/patches/occt/*.patch`, `wasm/patches/facade/*.patch`, `wasm/scripts/build-local.sh` (user-space install of `emsdk 5.0.3` + static `cmake`/`ninja` into gitignored `.wasm-toolchain/`, zero `sudo`/Docker, estimated `~5–8 min` full build on 32 threads `Unverified — needs spike`), and `wasm/THIRD_PARTY_NOTICES.md` (`LGPL-2.1-only` + OCCT exception + `MIT`/`Apache-2.0`).
  2. **Dedicated On-Demand GitHub Actions Workflow (`.github/workflows/build-occt-wasm.yml`):** `workflow_dispatch` only (never runs on normal PR `ci.yml`), uses `emscripten/emsdk:5.0.3` container + `actions/cache`, verifies Brotli `q=11 <= 4.800 MB`, and publishes immutable GitHub Release asset `occt-wasm-sjcad-<version>.tgz` + `SHA256SUMS`.
  3. **Zero-Git-Bloat Consumption:** `packages/kernel/package.json` pins `"occt-wasm"` to the immutable GitHub Release `.tgz` URL verified by `package-lock.json` `sha512` integrity hash (`0 B` binary bloat in `.git`; `boundaries.test.ts` unchanged).
