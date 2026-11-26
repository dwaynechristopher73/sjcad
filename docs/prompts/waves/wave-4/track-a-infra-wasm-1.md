# Wave 4 — Track A (`INFRA-WASM-1`): Custom Reproducible `occt-wasm` Build (`P-07 <= 500 ms`), Upstream Fixes, XCAF Matrix/Ref & `XCAFDoc_DimTolTool` (`X-04`) Spike

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, off-thread Web Worker, strict headless kernel separation, `occt-wasm` isolated solely to `packages/kernel/src/adapter/occt-wasm-kernel.ts`)
- `docs/research/R7-custom-occt-wasm-and-p07.md` (verified upstream `andymai/occt-wasm` `v5.18.1` / `v5.18.6` C++ audit, `P-07` `BOPAlgo_PaveFiller` root cause, toolkit trimming, `BRepFill_Filling.cxx` `G2` bug, `surfaceCurvature` bug, `XCAFDoc_DimTolTool` audit)
- `docs/decisions/014-custom-occt-wasm-and-wave-4-architecture.md` (ADR `014`: Staged Gate 0–2, COOP/COEP approval, GitHub Release `.tgz` + `sha512` lock, `libTKHLR.a` retention, selective `-Oz`, `P-18 <= 4.8 MB` WASM target)
- `docs/decisions/013-test-strength-gates.md` (§7.1 `P-07 <= 500 ms` med exit gate before `M5.1` close) & `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (`P-02 <= 800 ms`, `P-07 <= 500 ms`, `P-13 = 0`, `P-18 <= 5.0 MB` WASM, `E-01` offline)
- `docs/prompts/waves/wave-4/WAVE-4-MANIFEST.md`
- Existing verified repo seams:
  - `packages/kernel/src/port/brep-kernel.ts` & `packages/kernel/src/adapter/occt-wasm-kernel.ts` (`#decodeCurvatureSample`, `fillSurfaceShape`, `exportXcafStep`, `importXcafStep`, `locateShape`, `getWasmHeapBytes`)
  - `packages/kernel/tests/bench-perf.ts` (`P-07` `502 + 502` crossing plates fixture — read-only, never modified!)
  - `packages/app/vite.config.ts`, `packages/app/vite.perf.config.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/e2e/pwa-offline.spec.ts`
  - `scripts/check-bundle-size.mjs` (sums every `*.wasm` and `*.js` in `packages/app/dist/assets/` — read-only!)

### Verified Upstream Facts (Do Not Re-Discover or Contradict)
- Stock `occt-wasm@5.18.1` ALREADY enables `SetUseOBB(true)`, `SetRunParallel(true)`, `-O3 -msimd128 -fwasm-exceptions -mtail-call`, and `wasm-opt -O4 --converge --gufa`. `-flto` is **banned** (upstream `#293` heap corruption).
- `SetRunParallel(true)` ran serially solely because upstream compiles OCCT with `-DIGNORE_NO_ATOMICS=1` and without `-pthread`.
- Latest upstream tag is `andymai/occt-wasm@v5.18.6` (OCCT `V8.0.2`, `andymai/OCCT` `wasm-patches-v8` `a9620f61e167ebaef90a15d61d25ebe00a6a8720`, `emsdk 5.0.3`, includes PR `#501` `GetStickVertices` index).
- `fillSurface "G2"` fails inside OCCT V8.0.2 `src/ModelingAlgorithms/TKBool/BRepFill/BRepFill_Filling.cxx:353,374` (`GeomAbs_G2 == 3` passed directly to `BRepFill_CurveConstraint.cxx:47-51` which rejects `Tang > 2`).
- `surfaceCurvature` C++ returns `{mean, gaussian, maxK, minK}` while `ts/src/index.ts:3139-3148` unpacks `{min, max, gaussian, mean}`.
- Local desktop host (`Ryzen 9 3950X`, 16C/32T, `31 GiB` RAM, Ubuntu 24.04.5) has `g++`, `python3`, `git`, `gh`, `node`, `npm`, and **no** `docker`, `podman`, `emcc`, `cmake`, or `ninja` preinstalled.

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-4-track-a` (inside Swarm `workspace: "share"` or `../sjcad-wave-4-track-a`).
- **Slice Class:** `kernel-only` *(+ Vite/SW COOP/COEP header config files only; zero edits to `packages/app/src/**` or `docs/handson/**`)*.
- **Owned Allowlist (only edit/create these paths):**
  - `wasm/**` (`upstream.json`, `patches/occt/**`, `patches/facade/**`, `scripts/build-local.sh`, `THIRD_PARTY_NOTICES.md`)
  - `.github/workflows/build-occt-wasm.yml` *(new `workflow_dispatch`-only workflow)*
  - `.gitignore` *(add `.wasm-toolchain/` only)*
  - `packages/kernel/package.json` *(sole owner: `occt-wasm` pinned GitHub Release `.tgz` URL only)*
  - `package-lock.json` *(sole Wave 4 lockfile owner)*
  - `packages/kernel/src/port/brep-kernel.ts` *(strictly additive `X-04` DimTol / optional XCAF matrix types only)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts`
  - `packages/app/vite.config.ts` *(Stage 2 COOP/COEP `server.headers`/`preview.headers` & pthread worker asset config only)*
  - `packages/app/vite.perf.config.ts` *(Stage 2 COOP/COEP `preview.headers` only)*
  - `packages/app/pwa-sw-plugin.ts` *(Stage 2 COOP/COEP header preservation on cached SW responses + pthread worker precache only)*
  - `packages/kernel/tests/infra-wasm-1-*.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-4-track-a.md`
- **Forbidden Shared Files (do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts`, `packages/kernel/tests/bench-perf.ts`, `packages/kernel/tests/boundaries.test.ts`, `packages/kernel/src/{document,features,parameters,surfacing,sketch,topology,datum,precision,quality,bench}/**`
  - `packages/assembly/**`, `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/cam/**`
  - `packages/app/src/**`, `packages/app/tests/**`, `packages/app/e2e/**`, `packages/app/perf/**`, `packages/app/handson/**`, `packages/app/package.json`, `docs/handson/**`
  - Root `package.json`, `scripts/check-bundle-size.mjs`, `eslint.config.mjs`, `.github/workflows/ci.yml`, `.github/workflows/mutation.yml`

---

## Goal
Based on the architecture and ownership boundaries above, deliver `INFRA-WASM-1`: build and integrate SJ Cad's custom reproducible `occt-wasm` package (grounded in `andymai/occt-wasm@v5.18.6` + SJ Cad patchset) through the ADR `014` Staged Gate so desktop **`P-07 <= 500 ms` med** (lifting the ADR `013` §7.1 waiver!), **`P-02 <= 800 ms`**, **`P-18 <= 4.800 MB` WASM Brotli** (`<= 5.000 MB` hard gate, retaining `libTKHLR.a`), **`P-13 = 0` leaks**, `fillSurface "G2"` and `surfaceCurvature` bugs are fixed upstream, `xcafAddComponentMatrix`/`xcafAddComponentRef` and the 3-method `XCAFDoc_DimTolTool` (`X-04`) spike are verified, and offline PWA (`E-01`) passes with `crossOriginIsolated === true`.

## Technical Specification

1. **Staged Acceleration Gate (`Stage 0 -> Stage 1 -> Stage 2`, Zero Speculative Work):**
   - **Stage 0 (Empirical `v5.18.6` Check):** Measure stock `occt-wasm@5.18.6` (`PR #501` `GetStickVertices` index) on unmodified `packages/kernel/tests/bench-perf.ts` `P-07` (`502 + 502` plates) and record exact median/p95 in your handoff report.
   - **Stage 1 (Single-Threaded Check):** Only if `v5.18.6` + clean single-threaded OCCT patch achieves **`P-07 <= 500 ms` med** on desktop, ship single-threaded with zero COOP/COEP changes.
   - **Stage 2 (Expected Primary Path — `-pthread` + Trimmed OCCT):**
     - Compile OCCT `V8.0.2` (`andymai/OCCT` `a9620f6` + `wasm/patches/occt/*`) and facade with `-pthread` (removing `-DIGNORE_NO_ATOMICS=1`), `-sENVIRONMENT=web,worker,node`, `-sSTACK_SIZE=8388608`, `-sINITIAL_MEMORY=134217728`, `-sMAXIMUM_MEMORY=4294967296`, `-sALLOW_MEMORY_GROWTH=1`, `-sWASM_BIGINT`, `-sMODULARIZE=1`, `-sEXPORT_ES6=1`, and **NO `-flto`**.
     - Pre-allocate a bounded pthread pool (`PTHREAD_POOL_SIZE` capped `<= 6`, e.g. `Math.min(hardwareConcurrency, 6)`) so Dedicated Web Worker (`cad.worker.ts`) execution never deadlocks on dynamic `pthread_create` and cold WASM init stays well within **`P-02 <= 800 ms`**.
     - Ship **exactly one** `.wasm` binary inside the package (`scripts/check-bundle-size.mjs` sums every `*.wasm`).

2. **WASM & `-pthread` JS Size Budget (`P-18 <= 4.800 MB` WASM Target, `<= 5.000 MB` WASM & `<= 0.500 MB` JS Hard Gates):**
   - **Retain `libTKHLR.a`** (`projectEdges`, required for `M5.3` `D-01` orthographic HLR drawings).
   - Set `-DUSE_RAPIDJSON=OFF` and exclude unused toolkits: `libTKDEGLTF.a`, `libTKRWMesh.a`, `libTKDESTL.a` (drop `xcafExportGLB`/`xcafExportGLTF`/`importStl*`/`exportStl*` from facade codegen).
   - Apply **selective `-Oz`** to `DataExchange` (`TKDESTEP`, `TKXSBase`, `TKXCAF`) and `ApplicationFramework` (`TKLCAF`, `TKCAF`, `TKCDF`), keeping `FoundationClasses`, `ModelingData`, and `ModelingAlgorithms` (`TKBO`, `TKBool`, `TKGeomAlgo`, `TKMesh`, `TKFillet`, `TKOffset`) at **`-O3 -msimd128`**.
   - Run `wasm-opt -O4 --strip-debug --strip-producers --converge --gufa` with the required WebAssembly feature flags (`--enable-threads` / `--enable-bulk-memory` / `--enable-simd` / `--enable-exception-handling` / `--enable-tail-call` / `--enable-mutable-globals` / `--enable-sign-ext` / `--enable-nontrapping-float-to-int`).
   - **Account for `-pthread` JS Glue / `.worker.js` in `P-18` App JS (`<= 500,000 B`):** `scripts/check-bundle-size.mjs` sums every `*.js` in `packages/app/dist/assets/`; omit unused JS-only PNG rasterizer (`png.js`) from the custom package wrapper and verify any `-pthread` `occt-wasm-*.js` glue growth or separate `.worker.js` keeps combined App JS comfortably `<= 500,000 B` (`Unverified — needs spike`).

3. **Required Upstream Patches & Additive Bindings (`wasm/patches/`):**
   - **OCCT `BRepFill_Filling.cxx` (`fillSurface "G2"` Fix):** Patch `BRepFill_Filling::AddConstraints` (`src/ModelingAlgorithms/TKBool/BRepFill/BRepFill_Filling.cxx:353,374`) to map `GeomAbs_C0 -> 0`, `GeomAbs_G1 -> 1`, `GeomAbs_G2 -> 2` before constructing `BRepFill_CurveConstraint` / `GeomPlate_CurveConstraint`.
   - **TS `surfaceCurvature` Fix:** Fix `ts/src/index.ts:3139-3148` to unpack `{ mean: vec.get(0), gaussian: vec.get(1), max: vec.get(2), min: vec.get(3) }`.
   - **XCAF Matrix & Prototype Reference Bindings (`A-07`/`P-14`):** Expose `xcafAddComponentMatrix(docId, parent, shape, m12)` and `xcafAddComponentRef(docId, parentTag, prototypeTag, m12)` in facade + TS `XCAFDocument` so `OcctWasmBRepKernel.exportXcafStep` can place components by exact `AffineMatrix3x4` and share STEP prototypes (`NEXT_ASSEMBLY_USAGE_OCCURRENCE`) without Euler gimbal lock.
   - **`XCAFDoc_DimTolTool` (`X-04`) Minimal Spike:** Expose 3 thin Embind wrappers (`xcafAddDatum`, `xcafAddGeomTolerance`, `xcafGetGeomTolerances`) backed by already-linked `XCAFDoc_DimTolTool` + `STEPCAFControl_Writer` (`myGDTMode(true)`), plus an additive optional spike method on `BRepKernel` / `OcctWasmBRepKernel` verified by a STEP AP242 round-trip test. Keep `X-04` honestly as `DECLARED-GAP` (do not emit a fake passing `X-04` benchmark claim).

4. **Reproducible Build & Distribution (`wasm/**`, `.github/workflows/build-occt-wasm.yml`, `.gitignore`):**
   - `wasm/upstream.json`: pinned `andymai/occt-wasm` `v5.18.6` SHA, `andymai/OCCT` `a9620f6` SHA, `emsdk 5.0.3`, package version (`5.18.6-sjcad.1`), and expected release tarball SHA-512.
   - `wasm/scripts/build-local.sh`: zero-`sudo`, zero-Docker user-space build script installing `emsdk 5.0.3` + static `cmake`/`ninja` into gitignored `.wasm-toolchain/`, applying `wasm/patches/**`, compiling OCCT + facade, running Brotli `q=11` `<= 4.800 MB` check, and packing `occt-wasm-sjcad-<version>.tgz`.
   - `wasm/THIRD_PARTY_NOTICES.md`: `LGPL-2.1-only` + OCCT exception + `MIT`/`Apache-2.0` attributions.
   - `.github/workflows/build-occt-wasm.yml`: `workflow_dispatch`-only workflow using `emscripten/emsdk:5.0.3` + `actions/cache`, enforcing Brotli `q=11 <= 4.800 MB`, and uploading `occt-wasm-sjcad-<version>.tgz` + `SHA256SUMS` as an immutable GitHub Release asset.
   - Publish `occt-wasm-sjcad-5.18.6-sjcad.1.tgz` to a GitHub Release on `dwaynechristopher73/sjcad` (via `gh release create`), pin `"occt-wasm"` in `packages/kernel/package.json` to that immutable Release `.tgz` URL, and refresh `package-lock.json` with verified `sha512` integrity (`0 B` binary bloat in `.git`).

5. **COOP/COEP Headers & Offline PWA Preservation (`packages/app/{vite.config,vite.perf.config,pwa-sw-plugin}.ts`):**
   - When Stage 2 `-pthread` is active:
     - Add `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` to `server.headers` and `preview.headers` in `packages/app/vite.config.ts` and `preview.headers` in `packages/app/vite.perf.config.ts`.
     - Update `packages/app/pwa-sw-plugin.ts` so the generated Service Worker re-attaches COOP + COEP headers on cached responses (preserving `self.crossOriginIsolated === true` after offline reload in `E-01`), precaches any Emscripten pthread worker asset emitted in `dist/assets/`, and stays strictly **`< 5_000 B`** (`packages/app/tests/pwa-sw.test.ts:81` enforces `buildServiceWorkerSource(...).length < 5_000`).
     - Ensure `packages/kernel/src/adapter/occt-wasm-kernel.ts` cleanly shuts down worker threads on `dispose()` so Vitest and Node processes exit cleanly with `0` hanging threads and `P-13 = 0` leaks.

6. **Verification Tests (`packages/kernel/tests/infra-wasm-1-*.test.ts`):**
   - Verify `fillSurfaceShape` with `continuity: 'G2'` succeeds without throwing (`valid === true`, `U-01` continuity verified, `P-13 = 0`).
   - Verify raw `surfaceCurvature` returns unpermuted `{ min, max, gaussian, mean }` on a known sphere/cylinder AND `#decodeCurvatureSample` matches analytic values to `<= 1e-6`.
   - Verify `xcafAddComponentMatrix` / `xcafAddComponentRef` exact `SE(3)` round-trip (`<= 1e-6 mm`) and `XCAFDoc_DimTolTool` datum + geometric tolerance STEP AP242 round-trip (`P-13 = 0`).
   - Verify `P-07` (`502 + 502` plates via unmodified `packages/kernel/tests/bench-perf.ts`) hits **`<= 500 ms` med** with exact volume `182,760 mm³` and `1,252` faces.

## Non-Goals
- Do not modify `packages/kernel/tests/bench-perf.ts` (`P-07` fixture must stay 100% identical) or `scripts/check-bundle-size.mjs` (`P-18` limits are immutable).
- Do not enable `-flto` (banned per upstream `#293`) or `BOPAlgo_GlueShift`/`GlueFull` (`PERF-1b` proved volume corruption).
- Do not strip `libTKHLR.a` (needed for `M5.3` `D-01`).
- Do not commit `.wasm` or `.tgz` binaries into Git, and do not touch `packages/app/src/**`, `packages/assembly/**`, or `packages/interchange/**`.

## Verification Protocol
- Run full Layer 1 verification + desktop `P-07`/`P-02` benchmark check:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle && npm run test:e2e
  node packages/kernel/scripts/run-benchmarks.mjs --no-write --skip-corpora
  git diff --name-only main..HEAD
  ```
- Confirm `E-01` (`packages/app/e2e/pwa-offline.spec.ts`) passes offline with `crossOriginIsolated === true`, `P-07 <= 500 ms` med, `P-02 <= 800 ms` (both Node & Browser Worker), `P-18` WASM Brotli `<= 4.800 MB` (`<= 5.000 MB` gate) & JS `<= 0.500 MB`, `boundaries.test.ts` `5/5`, `P-13 = 0`, and `0` hanging Node worker threads on exit.
- **70% Hard Handoff Ceiling (Clean `1a`/`1b` Checkpoint):** If Stage 0–2 compilation/debugging approaches ~65–70% context before GitHub Release pinning & COOP/COEP wiring finish, stop cleanly after committing working `wasm/**` + `.github/workflows/build-occt-wasm.yml` + Stage 0–2 benchmark findings on `feat/wave-4-track-a` (leaving `package.json`/`package-lock.json` green on stock `occt-wasm@5.18.1`), write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-4-track-a.md` (`STATUS: CHECKPOINTED (INFRA-WASM-1a)`), and exit cleanly for a fresh `INFRA-WASM-1b` completion turn.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` (`typecheck`, `lint`, `test:unit`, `build`, `check:bundle`, `test:e2e` incl. `E-01` offline COOP/COEP) passes with `0` errors, `0` warnings, `0` skipped tests, and `0` hanging threads; desktop `bench-perf.ts` achieves **`P-07 <= 500 ms` med** (exact `182,760 mm³` volume, `1,252` faces) and **`P-02 <= 800 ms`**; `P-18` single `.wasm` Brotli `q=11 <= 4.800 MB` (`<= 5.000 MB` gate) retaining `libTKHLR.a`; `infra-wasm-1-*.test.ts` proves `fillSurface "G2"`, unpermuted `surfaceCurvature`, `xcafAddComponentMatrix`/`Ref`, `XCAFDoc_DimTolTool` STEP AP242 round-trip, and `P-13 = 0` leaks.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** Zero binary `.wasm`/`.tgz` files are committed to Git (distributed via immutable GitHub Release `.tgz` + `package-lock.json` `sha512`), `-flto` and `GlueShift`/`GlueFull` are unused, `packages/kernel/tests/bench-perf.ts` and `scripts/check-bundle-size.mjs` are untouched, `boundaries.test.ts` passes `5/5`, and `git diff --name-only main..HEAD` touches exclusively Track A's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `kernel.dispose()` cleanly terminates any allocated pthread workers without dangling handles or process hang; invalid `X-04` DimTol / XCAF matrix inputs or non-`SharedArrayBuffer` environments (if probed) produce explicit, structured errors rather than silent memory corruption, deadlocks, or fabricated `X-04` / `P-07` results.
