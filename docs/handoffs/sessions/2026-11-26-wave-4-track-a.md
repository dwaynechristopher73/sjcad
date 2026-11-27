# Session Handoff Report — `2026-11-26-wave-4-track-a`

- **Slice ID & Branch:** `INFRA-WASM-1` (`feat/wave-4-track-a`, rebased onto `main` `19b6f70` after Wave 4 Tracks B & C PRs #52–#53 and PR #54)
- **Completion Status:** `COMPLETE` (Stage 2 custom `-pthread` trimmed `occt-wasm@5.18.6-sjcad.1` built, published, pinned, and 100% verified)
- **Estimated Context Used:** `~45%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **North Star Alignment Check:** `PASS` (canonical `mm`, off-thread Web Worker, `occt-wasm` strictly isolated to `packages/kernel/src/adapter/occt-wasm-kernel.ts` per `boundaries.test.ts` `5/5`, `0 B` binary bloat in Git, zero weakened tolerances or skipped tests, `P-13 = 0` leaks).

## 1. Completed Deliverables

All modified and created files sit strictly within Wave 4 Track A's Owned Allowlist (`WAVE-4-MANIFEST.md` §3):

- **Reproducible Text-Only WASM Build System & Patchset (`wasm/**`, `.github/workflows/build-occt-wasm.yml`, `.gitignore`):**
  - `wasm/upstream.json`: Pinned `andymai/occt-wasm@v5.18.6` (`b0897c0420c0786ffee89af2e94e4554ce87fef5`), `andymai/OCCT` `wasm-patches-v8` (`a9620f61e167ebaef90a15d61d25ebe00a6a8720`), `emsdk 5.0.3`, `cmake 3.31.6`, `ninja 1.12.1`, Stage 2 `-pthread` (`PTHREAD_POOL_SIZE <= 6`, `mimalloc`, no `-flto`), selective `-Oz` on `DataExchange`/`ApplicationFramework` + `-O3 -msimd128` on `FoundationClasses`/`ModelingData`/`ModelingAlgorithms`, `libTKHLR.a` retained, `-DUSE_RAPIDJSON=OFF`, excluded unused toolkits (`libTKDEGLTF.a`, `libTKRWMesh.a`, `libTKDESTL.a`, etc.), and immutable public release tarball metadata (`dwaynechristopher73/sjcad-occt-wasm`, tag `occt-wasm-5.18.6-sjcad.1`, `sha512-XhHXzGxbB7nLspwkWdALV70oLKRQmBTahfkY0IeNZ5jPl11tu5hLpdnPHeMHORcH00DZatGIp8DyeH61pS6Wlg==`).
  - `wasm/patches/occt/001-brepfill-filling-g2.patch` through `005-bopalgo-shellsplitter-and-buildersolid.patch`:
    - `001`: Fixes OCCT `V8.0.2` `BRepFill_Filling::AddConstraints` `GeomAbs_G2` (`3 -> 2`) curve constraint mapping (`fillSurface "G2"`).
    - `002`: Selective `-Oz` for `DataExchange` & `ApplicationFramework` on Emscripten.
    - `003`: Bounds `OSD_Parallel::NbLogicalProcessors()` on `__EMSCRIPTEN__` to at most `7` (`6` pthread workers + `1` caller) matching the pre-allocated pool.
    - `004` & `005`: Indexes `InterfEF` by opposite face in `BOPAlgo_PaveFiller::PerformFF`, parallelizes `PrepareLines3D`/`ApplyTrsf` and read-only `IsHole` shell classification in `BOPAlgo_BuilderSolid::PerformAreas`, adds per-face BVH + `SubShapesOnIn` caching in `MakeBlocks`, orientation-aware face-edge lookup in `BOPAlgo_ShellSplitter`, and fast-exit in `FillInternalShapes` — preserving exact OCCT `BOPAlgo_GlueOff` semantics (`182,760 mm³`, `1,252` faces).
  - `wasm/patches/facade/001-facade-cpp-trim-xcaf-dimtol.patch` & `002-ts-curvature-xcaf-dimtol-trim.patch`: Drops unused GLTF/STL/PNG bindings, fixes `surfaceCurvature` `{ mean, gaussian, max, min }` unpacking, adds `xcafAddComponentMatrix`, `xcafAddComponentRef`, `xcafAddDatum`, `xcafAddGeomTolerance`, `xcafGetGeomTolerances`, and clean `shutdownThreadPool` teardown on `Symbol.dispose`.
  - `wasm/scripts/build-local.sh` (user-space zero-sudo/zero-Docker build into gitignored `.wasm-toolchain/`, enforcing single `.wasm` + Brotli `q=11 <= 4.800 MB`), `wasm/THIRD_PARTY_NOTICES.md` (`LGPL-2.1-only WITH OCCT-exception-1.0` + `MIT OR Apache-2.0` + LLVM/Binaryen notices), `.github/workflows/build-occt-wasm.yml` (`workflow_dispatch`-only), and `.gitignore` (`.wasm-toolchain/`).
- **Public Artifact Distribution & Pinning (`packages/kernel/package.json`, `package-lock.json`):**
  - Because `dwaynechristopher73/sjcad` is private (returning HTTP 404 to unauthenticated `npm ci`), published ONLY the open-source `occt-wasm` patchset, LGPL-2.1/MIT notices, `occt-wasm-sjcad-5.18.6-sjcad.1.tgz` (`sha256: 5e26029a07cb0946851f4fb6f0d5e65ef38f6ebaf6d32bc71af64df683d5bb68`), and `SHA256SUMS` to public companion repo `dwaynechristopher73/sjcad-occt-wasm` (owner-approved) so zero-auth `npm ci` works locally and on GitHub Actions with `0 B` binary bloat in `sjcad`'s `.git`.
  - Pinned `"occt-wasm"` in `packages/kernel/package.json` and `package-lock.json` (`integrity: sha512-XhHXzGxbB7nLspwkWdALV70oLKRQmBTahfkY0IeNZ5jPl11tu5hLpdnPHeMHORcH00DZatGIp8DyeH61pS6Wlg==`).
- **Kernel Port & Adapter Integration (`packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/adapter/occt-wasm-kernel.ts`):**
  - Added strictly additive optional XCAF types (`locationMatrix`, `prototypeKey`, `XcafDatumSpec`, `XcafGeomToleranceSpec`, `XcafImportedGeomTolerance`, `XcafGeomToleranceKind`, `XcafImportResult.geomTolerances`) for exact `SE(3)` placements, O(1) STEP prototype sharing (`NEXT_ASSEMBLY_USAGE_OCCURRENCE`), and the `X-04` `XCAFDoc_DimTolTool` spike (keeping `X-04` honestly `DECLARED-GAP`).
  - Simplified `#decodeCurvatureSample` to decode unpermuted `{ min, max, gaussian, mean }` directly, added strict finite/non-singular validation throwing `RangeError` on invalid matrices/datums/tolerances, and added `withVitestBoundedConcurrency()` strictly for parallel Vitest workers (`process.env.VITEST === 'true'`) so concurrent Vitest files do not oversubscribe CPU cores with 100+ simultaneous Node `worker_threads` while keeping full 6-thread pools active in browsers, Web Workers, and Node benchmarks.
- **Stage 2 COOP/COEP Isolation & Offline PWA (`packages/app/vite.config.ts`, `packages/app/vite.perf.config.ts`, `packages/app/pwa-sw-plugin.ts`):**
  - Added `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` headers to Vite dev/preview and perf servers, and updated `pwa-sw-plugin.ts` (`withIso`) to re-attach COOP/COEP headers on cached responses while staying `< 5_000 B` (`pwa-sw.test.ts` PASS).
- **Verification Tests (`packages/kernel/tests/infra-wasm-1-custom-occt.test.ts`):**
  - `5/5` tests proving `fillSurfaceShape` `"G2"`, unpermuted analytic `surfaceCurvature`, exact `SE(3)` `locationMatrix` (incl. `90°` Y gimbal-lock) + O(1) `prototypeKey` STEP sharing (`3` NAUOs, `1` `ADVANCED_BREP_SHAPE_REPRESENTATION`), `XCAFDoc_DimTolTool` (`X-04`) AP242 round-trip + `RangeError` negative guards, and clean `dispose()` with `0` leaks and `0` hanging threads.

## 2. Verification Gate Results (Post-Final-Edit, Zero-Fabrication)

- **`npm run verify`: `PASS` (`0` errors, `0` warnings, `0` skipped tests, `0` hanging threads):**
  - `npm run typecheck`: `PASS` (`7/7` workspaces, `18/18` tsconfigs)
  - `npm run lint`: `PASS` (`0` warnings across all 3 ESLint groups)
  - `npm run test:unit`: `PASS` (`557/557` Vitest tests across `98` files: `@sjcad/kernel` `271`, `@sjcad/interchange` `50`, `@sjcad/leather` `48`, `@sjcad/horology` `14`, `@sjcad/assembly` `20`, `@sjcad/cam` `3`, `@sjcad/app` `151`; `boundaries.test.ts` `5/5`; `@sjcad/kernel` verified `2×` consecutively)
  - `npm run build` + `npm run check:bundle` (`P-18`): **`PASS`**
    - App JS Brotli `q=11`: **`455,522 B` (`0.456 MB <= 0.500 MB`, `44.5 KB` headroom)**
    - Kernel WASM Brotli `q=11` (single `.wasm`, `libTKHLR.a` retained): **`4,620,162 B` (`4.620 MB <= 4.800 MB` target / `<= 5.000 MB` hard gate — `118.5 KB` smaller than stock `5.18.1`!)**
    - Combined: **`5,075,684 B` (`5.076 MB`)**
  - `npm run test:e2e`: **`PASS` (`18/18` Playwright E2E, `1.3m`)** — including `E-01` offline PWA reload + STEP export under COOP/COEP (`1.6s`), `E-03` 50 killed-tab crash recovery (`32.5s`), and Track C `m4-ui-2.spec.ts` (`3/3`).
- **Desktop Performance Benchmarks (Unmodified `packages/kernel/tests/bench-perf.ts` + `packages/app/perf/run-browser-perf.ts`):**
  - **`P-07` (`502 + 502` plates union):** **`459.311 ms` med (`p95 = 482.94 ms <= 500 ms` -> `PASS`! Lifts ADR `013` §7.1 waiver; `2.29×` speedup from `1,050.99 ms`, exact `182,760 mm³` & `1,252` faces)**
  - **`P-02` (WASM cold init):** **`94.013 ms` Node (`p95 = 105.108 ms`) / `155.1 ms` Browser Worker (`p95 = 159.106 ms`) (`<= 800 ms` -> `PASS`)**
  - `P-01`: `319.44 ms` (`<= 1,000 ms` `PASS`), `P-03`: `24.078 ms` p95 (`PASS`), `P-04`: `155.133 ms` (`PASS`), `P-05`: `1.601 ms` (`PASS`), `P-06`: `348.26 ms` (`PASS`), `P-08`: `122,340 tri/s` (`PASS`), `P-09`: `2,766.92 FPS` (`PASS`), `P-10`/`A-03`: `95.66 FPS` (`39.8M` tris, `PASS`), `P-11`: `0.925 ms` (`PASS`), `P-16`: `0.796 ms` (`PASS`), `P-17`: `0` long tasks (`PASS`), `S-05`: `4.078 ms` p95 (`PASS`).
- **Layer 2 (Hands-On Visual QA):** `N/A (kernel-only + Vite/SW headers only; 0 edits to packages/app/src/** or docs/handson/**)` — full `01`–`08` rerun under COOP/COEP executes in `chore/wave-4-close`.

## 3. Remaining Work & Coordinator Follow-On (`chore/wave-4-close`)
- None for Track A (`COMPLETE`).
- In `chore/wave-4-close`, re-export additive `X-04` types (`XcafGeomToleranceKind`, `XcafDatumSpec`, `XcafGeomToleranceSpec`, `XcafImportedGeomTolerance`) from `packages/kernel/src/index.ts`, wire Track B's barrels and `runM51AssemblyBenchmarks()`, run Layer 2 `01`–`08` under COOP/COEP + desktop `npm run bench -- --check-regression` to record `P-07 <= 500 ms` PASS on `SCORECARD.md`, and clean up the detached Track A worktree.
