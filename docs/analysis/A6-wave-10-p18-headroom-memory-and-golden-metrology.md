# SJ Cad Analysis A6 — Wave 10 `P-18` Headroom Strategy, Compute/Memory Envelopes (`MG-5`, Batch Export, `S-06`), 13-Golden Shop Metrology & Brief `H6` Gates

- **Author:** Alexander Hamilton (`@hamilton-analyst`, Principal Software & Hardware Engineer Analyst)
- **Date:** 2026-11-28
- **Branch & Verified Base Commit:** `docs/plan-wave-10` (branched from clean post-Wave-9 `main` `c7b6cad`, `v1.0.0-rc.1`: `717/717` Vitest across `135` files, `29/29` Playwright E2E, `61/61` Layer 2 `01`–`13` PASS, `97/112` Scorecard `97/97 PASS` [`72/79` parity, `24/25` lead], `P-18 = 483,325 B / 500,000 B` App JS across `3` `.js` assets, `4,620,162 B` Kernel WASM, `dist/sw.js = 2,353 B`)
- **Cross-Verified Companion:** [R13-wave-10-golden-projects-configurations-and-s06.md](../research/R13-wave-10-golden-projects-configurations-and-s06.md) (`@franklin-researcher`)
- **Target Audience:** John Adams (`@adams-planner` — `ADR 020`, `WAVE-10-MANIFEST.md` & Disjoint Track Briefs), George Washington & Continental Army (`@washington` / `@continental-builder`), John Jay (`@jay-verifier`)
- **North Star & `P-18` Lock:** `docs/architecture/NORTH-STAR.md` remains `100%` immutable. `scripts/check-bundle-size.mjs` (`DEFAULT_JS_LIMIT_BYTES = 500_000`, `DEFAULT_WASM_LIMIT_BYTES = 5_000_000`, static Brotli `q=11`) remains **100% immutable and unweakened**. Strictly **`3` `.js` assets**, **`0` WASM rebuild (`4,620,162 B`)**, and **`dist/sw.js < 5,000 B`** hold throughout Wave 10.
- **Empirical Measurement Basis:** All asset sizes (`raw`, `gzip -9`, static Brotli `q=11`), symbol probes, and `S-06` (`1,000`-var sparse + `100/160/220`-var dense SVD fallback) timings were measured live on `c7b6cad` (`AMD Ryzen 9 3950X`, `31.25 GiB` RAM, `RTX 3060 12 GiB`, Node `v26.13.1`, `0` source edits). Uncached real Voron 2.4 (`MG-5`) metrics are tagged `Unverified — needs cached run`.

---

## 1. Executive Verdict & Go/No-Go Gate Matrix

### Binary Verdict on Stage 0 Seam Prep for Wave 10: **NO STAGE 0 SEAM PREP REQUIRED**

### Overall Verdict: **GO FOR WAVE 10 — Fits Inside `<= 494,000 B` (`>= 6,000 B` Reserve Below Immutable `500,000 B`), Zero New ZIP Dependencies (Reuses Already-Bundled `zip-writer.ts`), Mandatory `S-06` Phase 3 Dense-SVD Guard (`DENSE_DIAGNOSTIC_MAX_VARS = 256`), and Full 13-Golden Brief `H6` Metrology Gates**

1. **Why Wave 10 Needs Zero Stage 0 Seam Prep:**
   - Wave 9 Stage 0 reclamation left `c7b6cad` at **`483,325 B / 500,000 B`** — **`16,675 B` of live Brotli `q=11` reserve**.
   - Wave 10's runtime additions are strictly bounded: (a) headless Configurations & Design Tables engine + Worker RPCs (`+4,200 to +6,800 B` in `cad.worker`, reusing `packages/interchange/src/3d/zip-writer.ts::createDeterministicZip()` which is **already compiled inside `cad.worker-BlJooBXh.js`**!), (b) minimal Configurations / Design Table + 1-click Batch Export UI built on Wave 9 `panel-helpers.ts` (`+2,000 to +3,400 B` in `index`), and (c) `S-06` Phase 3 sparse diagnostic guard (`+180 to +350 B` in `cad.worker`). All 13 Golden Project acceptance suites, `MG-5`, and `S-06` benchmarks live in tests/scripts (`+0 B` in `dist/`).
   - Projected Wave 10 total is **`489,705–494,275 B`** (central estimate **`~491,500 B`**, leaving **`~8,500 B`** reserve below `500,000 B`). Three verified low-risk conditional reclamation levers (`W10-R1..R3`, totaling **`-5,900 to -10,700 B` Br11**) are staged on standby if any integrated PR crosses `492,500 B`.
2. **Critical Live Discovery — `S-06` Passes `50 ms` by `6–7×`, BUT Phase 3 Dense SVD Explodes Without a Guard:**
   - Live `1,000`-variable coupled Warren truss benchmark (`c7b6cad`): `machining` drag p95 **`8.111 ms`** (`maxResidual = 3.70e-8 mm`), `horology` drag p95 **`7.001 ms`** (`maxResidual = 9.23e-9 mm`), `lNnz = 3,485`, workspace RAM **`~0.45 MB`**.
   - **CRITICAL DEFECT RISK FOUND:** `packages/kernel/src/sketch/solver/dogleg-solver.ts:2021–2105` has **no `nc` upper bound** before allocating dense `jMat = new Float64Array(mc * nc)` and invoking `O(n^3)` pure-TS Jacobi `computeSvd`. Live measurement with 1 redundant bar (`nc = 100 -> 49.5 ms`, `nc = 160 -> 105.9 ms`, `nc = 220 -> 253.6 ms`) extrapolates to **`~24–35 seconds`** + `32 MB` dense allocation at `nc = 1,000`! Adding `DENSE_DIAGNOSTIC_MAX_VARS = 256` with an `O(nnz)` sparse Phase 3 fallback is **mandatory** for `S-06` promotion.

| Gate / Workstream | Hard Target / Invariant | Verified `c7b6cad` | Wave 10 Cap / Gate | Status |
| :--- | :--- | :--- | :--- | :---: |
| **`P-18` App JS (`q=11`)** | `<= 500,000 B` (**immutable**, `3` `.js` assets) | `483,325 B` (`16,675 B` reserve) | **`<= 494,000 B`** (`>= 6,000 B` reserve; `0` Stage 0) | **GO** |
| **`P-18` Kernel WASM (`q=11`)** | `<= 5,000,000 B` (`0` rebuild) | `4,620,162 B` (`379.8 KB` reserve) | **`4,620,162 B`** (unchanged) | **PASS** |
| **PWA `dist/sw.js`** | `< 5,000 B` | `2,353 B` (`2,647 B` reserve) | **`< 5,000 B`** (expected unchanged `2,353 B`) | **PASS** |
| **Batch Export (`OR-05` / `G-11` #1)** | `31` belt configs, `K-08`, `P-13 = 0`, `P-17 = 0`, `0` new deps | `zip-writer.ts` already in `cad.worker` | Sequential per-row arena release; FSA folder or stored ZIP | **GO** |
| **`S-06` `1,000`-Var Sketch** | p95 `<= 50 ms`, res `<= 1e-6 mm`, `0` branch flips | Live: `7.00–8.11 ms`, `9.2e-9–3.7e-8 mm` | Promote `DECLARED-GAP -> MUST-MATCH` + `nc > 256` guard | **GO** |
| **`MG-5` Voron 2.4 Import** | `GPLv3` out-of-git, `P-12 <= 2.5 GB`, `P-14 <= 60 s`, `P-13 = 0` | Synthetic `M5.1` (`0.125 GB`, `95.6 fps`) | Real cached bench + deterministic `BLOCKED / uncached` CI guard | **GO** |
| **13 Golden Projects E2E** | Blank-doc -> shop file + sub-unit metrology | `MG-4`/`HG-1`/`MG-5`/`LG-1,3,4,5` gaps | `13/13` Brief `H6` certified across Leather/Machinery/Horology | **GO** |

---

## 2. Pillar 1 — Empirical `P-18` Bundle Headroom Audit & Wave 10 Budget Strategy

### 2.1 Live Measured `packages/app/dist/` Inventory (`c7b6cad` via `node scripts/check-bundle-size.mjs`)

| Asset (`packages/app/dist/`) | Kind | Raw Bytes | `gzip -9` Bytes | Brotli `q=11` Bytes (`P-18`) | `Br11 / gz9` | Share of App JS |
| :--- | :---: | ---: | ---: | ---: | :---: | ---: |
| `assets/cad.worker-BlJooBXh.js` | `JS` | `1,216,964 B` | `354,593 B` | **`284,762 B`** | `0.803` | `58.92%` |
| `assets/index-BMmCXW7D.js` | `JS` | `792,565 B` | `212,690 B` | **`175,613 B`** | `0.826` | `36.33%` |
| `assets/occt-wasm-CDrcLAa-.js` | `JS` | `71,526 B` | `25,650 B` | **`22,950 B`** | `0.895` | `4.75%` |
| **App JS Total (`P-18`)** | **`JS`** | **`2,081,055 B`** | **`592,933 B`** | **`483,325 B`** | **`0.815`** | **`100.00%`** |
| `assets/occt-wasm-BOTzB_Y6.wasm` | `WASM` | `19,268,669 B` | `6,620,697 B` | **`4,620,162 B`** | `0.698` | — |
| `assets/index-BTE3qHSD.css` *(non-JS)* | `CSS` | `51,216 B` | `8,975 B` | `7,911 B` | `0.881` | *(excluded)* |
| `sw.js` *(root, non-assets)* | `SW` | **`2,353 B`** | `949 B` | `826 B` | `0.870` | Limit `< 5,000 B` |
| `manifest.json` *(root)* | `JSON` | `821 B` | `372 B` | `324 B` | `0.871` | — |

*(Verified `0` extra chunks: strictly `3` `.js` assets. Never use dynamic `import()` splitting — `check-bundle-size.mjs` sums all `dist/assets/**/*.js` recursively and splitting worsens Brotli dictionary sharing.)*

### 2.2 Wave 10 Incremental Brotli `q=11` Cost Model & Hard Per-Track Budget Table

Calibrated against Wave 9 empirical Br11/raw ratios (`~0.22–0.26×` TS-source-to-Br11 after Rollup/esbuild minification; e.g., `file-io.ts` `11.5 KB` raw -> `1,336 B` Br11; `ShopCalibrationProfile` + `CalibrationPanel` -> `~4.5 KB` Br11):

1. **Configurations & Design Tables Engine (`cad.worker` only — `+4,200 to +6,800 B` Br11):**
   - `packages/kernel/src/parameters/configurations.ts` (configuration table schema, override resolution on top of `parameter-bindings.ts`, optional per-row feature suppression map, deterministic CSV/JSON import/export with zero timestamps): `~9–14 KB` TS -> `+2,200 to +3,400 B` Br11.
   - `DocumentSession` undo/redo commands (`SET_ACTIVE_CONFIGURATION`, `UPSERT_CONFIGURATION`, `DELETE_CONFIGURATION`, `IMPORT_CONFIGURATION_CSV`) + additive optional `configurations?` field in `document-persistence.ts` (`CURRENT_DOCUMENT_SCHEMA_VERSION` stays `1`, preserving `100%` `E-04` `v0`/`v1` compatibility): `~4–7 KB` TS -> `+900 to +1,600 B` Br11.
   - Worker RPC handlers in `cad.worker.ts` + `protocol.ts` (`BATCH_EXPORT_CONFIGURATIONS` reusing already-bundled `createDeterministicZip` from `packages/interchange/src/3d/zip-writer.ts` — confirmed present in `cad.worker-BlJooBXh.js` via `0x04034b50` & `0xedb88320` CRC-32!): `~5–8 KB` TS -> `+1,100 to +1,800 B` Br11.
2. **Configurations & 1-Click Batch Export UI (`index` only — `+2,000 to +3,400 B` Br11):**
   - Minimal Configurations / Design Table + CSV import/export + 1-click Batch Export controls inside `StudioDrawer` (`Params (fx)` / `EXPORT` integration) built strictly on `panel-helpers.ts` + `cad-client.ts` RPC wrappers + `file-io.ts` Shop Output Folder / `.zip` download: `~8–14 KB` TS -> `+2,000 to +3,400 B` Br11.
3. **13 Golden Project Acceptance Suites, `MG-5` & `S-06` (`+180 to +750 B` Br11 total):**
   - Vitest/Playwright/Hands-On suites, `bench-perf.ts`, `corpus-manifest.ts` Voron entry, and out-of-git replay scripts: **`+0 B`** in `dist/` (never imported by `packages/app/src/`!).
   - `dogleg-solver.ts` Phase 3 `DENSE_DIAGNOSTIC_MAX_VARS = 256` sparse diagnostic fallback (~35 LOC): **`+180 to +350 B`** in `cad.worker`.
   - Contingency for any tiny missing runtime helper surfaced by `MG-4`/`HG-1` (e.g., casting flask envelope table in `shrink-presets.ts`, ~20 LOC): **`+0 to +400 B`** in `cad.worker`.

| Chunk / Budget Line | Live `c7b6cad` (`Br11`) | Wave 10 Est. Delta | Wave 10 Hard Cap (`Br11`) | Reserve vs Cap / Immutable |
| :--- | ---: | ---: | ---: | ---: |
| `cad.worker-*.js` (Configs engine + Batch RPC + `S-06` guard + helper reserve) | `284,762 B` | `+4,380 to +7,550 B` | **`<= 292,500 B`** | `<= +7,738 B` max |
| `index-*.js` (Configs/Design Table + Batch Export UI + `cad-client.ts`) | `175,613 B` | `+2,000 to +3,400 B` | **`<= 179,500 B`** | `<= +3,887 B` max |
| `occt-wasm-*.js` (`0` wrapper changes) | `22,950 B` | `+0 B` | **`22,950 B`** | `+0 B` |
| **Combined App JS (`P-18`, strictly `3` `.js` assets)** | **`483,325 B`** | **`+6,380 to +10,950 B`** | **`<= 494,000 B`** | **`>= 6,000 B` below `500,000 B`** |
| `occt-wasm-*.wasm` (`0` WASM rebuild) | `4,620,162 B` | `+0 B` | **`4,620,162 B`** | `379,838 B` below `5,000,000 B` |
| `dist/sw.js` (PWA Service Worker) | `2,353 B` | `+0 B` | **`< 5,000 B`** | `2,647 B` margin |

### 2.3 Conditional Low-Risk Reclamation Levers (Trigger ONLY If Integrated App JS `> 492,500 B`)

Live source audit of `c7b6cad` confirms **`-5,900 to -10,700 B` Br11** of zero-risk, zero-WASM reclamation remains available if any track runs hot:

| Lever | Exact Target & Live Measurement (`c7b6cad`) | Est. Br11 Saving | Risk |
| :--- | :--- | ---: | :---: |
| **`W10-R1`** | `packages/kernel/src/sketch/sketch-spline.ts` (`20,347 B` raw) is currently imported by `index` (`sketch-overlay.ts`, `sketch-session.ts`) AND `cad.worker`; split display polyline sampling into a lean subpath so heavy fitting/offset helpers stay worker-only | **`-1,400 to -2,400 B`** (`index`) | Low |
| **`W10-R2`** | Migrate remaining `355` imperative `createEl(` calls across `studio-drawer.ts` (`75,129 B`, `147` calls), `property-manager.ts` (`69,090 B`, `121` calls), and `property-manager-construct.ts` (`65,390 B`, `87` calls) onto `panel-helpers.ts` (`100%` `data-testid` parity) | **`-2,500 to -4,500 B`** (`index`) | Low |
| **`W10-R3`** | Deduplicate remaining `22` `new Float32Array` packers, `11` manual `releaseShape` sites, and repeated demo geometry builders inside `cad.worker.ts` (`208,988 B`, `5,736` LOC: `resolveUiCamTool` `443` LOC, `handleRunSurfaceAnalysis` `373` LOC, `handleBuildHg2Pair` `292` LOC) | **`-2,000 to -3,800 B`** (`cad.worker`) | Low |
| **Total Standby Reserve** | Zero `three-browser-vite-plugin.ts` churn, zero WASM rebuild, `scripts/check-bundle-size.mjs` untouched | **`-5,900 to -10,700 B`** | **Low** |

---

## 3. Pillar 2 — Compute, Memory & Latency Envelopes (`MG-5`, Batch Export, `S-06`)

### 3.1 `MG-5` — Voron 2.4 Real Assembly Import Benchmark (`OWNER-INPUTS.md` §5.2 / §6)

- **License & CI Hygiene (Non-Negotiable):** Voron 2.4 (`github.com/VoronDesign/Voron-2`) is **`GPLv3`**. Register it in `packages/kernel/src/bench/corpus-manifest.ts` with `redistributionAllowed: false`, pinned upstream commit/tag SHA + SHA-256 checksum, and `.corpus-cache/voron-2.4/` gitignored storage requiring explicit `--accept-licenses` in `fetch-corpora.mjs`.
  - **PR CI Guard (`npm run verify`):** NEVER download multi-hundred-MB upstream assets inside PR CI. When `.corpus-cache/voron-2.4/` is absent or unaccepted, the benchmark runner MUST emit deterministic **`BLOCKED / uncached`** (`status: 'skipped'`, zero fabricated numbers, exit `0`), identical to `replay-corpora.mjs` for `X-03`/`X-05`/`F-02`.
- **Memory & WASM Heap Envelope (`wasm32` `4.0 GB` hard cap / `P-12 <= 2.5 GB`):**
  - Baseline `M5.1` synthetic 500-part Voron-class DAG (`assembly-benchmark.ts`) uses `12` unique prototypes -> `0.125 GB` (`134,217,728 B`) linear heap.
  - A real Voron 2.4 STEP assembly contains `~250–600` instances across `~80–200` unique complex filleted/holed B-Rep parts (ABS printed parts, rails, extrusions, fasteners). Expect `~1.5–4.0 MB` OCCT B-Rep + tessellation transient overhead per unique complex part -> **`~0.4–1.4 GB` projected peak linear heap** (`Unverified — needs cached run`), which stays cleanly below `P-12 <= 2.5 GB` **ONLY IF**:
    1. `importAssemblyFromXcafStep()` (`packages/interchange/src/3d/xcaf-assembly.ts`) disposes transient `TDocStd_Document` / `STEPCAFControl_Reader` C++ objects immediately after extracting leaf handles, and deduplicates identical XCAF prototype shapes rather than cloning B-Rep geometry per fastener instance.
    2. Tessellation runs **per unique prototype** (reusing prototype triangle buffers across all `N` instances via `THREE.InstancedMesh` transforms) rather than tessellating `500` separate meshes.
- **Latency (`P-14 <= 60 s`), Handle Hygiene (`P-13 = 0`) & Viewport FPS (`P-10 / A-03 >= 30 FPS`):**
  - Wrap the entire import -> BOM/part-count extraction -> tessellation -> disposal lifecycle in `try { ... } finally { imported.releaseAll(); }` cross-checked by `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` (`P-13 = 0`), even on partially invalid STEP leaves.
  - On the owner's benchmark desktop (`Ryzen 9 3950X`, `RTX 3060 12 GiB VRAM`), `M5.1` achieved `95.58 FPS` at `39.8M` triangles (`5` prototypes). Batching real Voron 2.4 instances by prototype keeps draw calls `<= 200` and triangle count `~1–5M` at `machining` deflection (`0.05–0.10 mm`), projecting `>= 30 FPS` comfortably (`Unverified — needs cached run`; record exact `partCount`, `uniquePrototypeCount`, `importMs`, `peakHeapBytes`, `orbitFps` on first cached run).

### 3.2 Batch Configuration Export (`OR-05` / `G-11` #1 — Full 31-Size Belt Family & Multi-Config Parts)

- **Target Production Workload (`REFERENCE-SPECS.md` §1.2):** Full belt size family = **18 US sizes (`26–60 in`) + 13 EU sizes (`70–130 cm`) = `31` configurations** exported in 1 click (producing per-size SVG + DXF, automatic `OR-10` split-and-register tiles for all `24/31` sizes with `L > 1016 mm` [US `34–60` = `1054.1–1714.5 mm`, EU `85–130` = `1050–1500 mm`], optional zero-kerf clicker-die DXF + rule-length summary, or 3D STEP/STL/3MF + deterministic `batch-manifest.json`).
- **WASM Arena Lifecycle (`P-13 = 0`, `O(1)` Peak WASM Heap):**
  - Execute configuration evaluation **strictly sequentially (`1` row active at a time)** inside `cad.worker.ts`:
    1. Snapshot the user's current active configuration ID before starting.
    2. For each row `i ∈ [0, N-1]`: open a `kernel.checkpoint()` mark -> apply configuration `i`'s parameter overrides & suppression overrides via pure evaluation -> generate requested 2D/3D export bytes -> copy/append serialized bytes (`string` / `Uint8Array`) -> call `kernel.releaseSince(mark)` in `finally`!
    3. Restore the original active configuration in outer `finally` so batch export **never mutates the undo stack or active user view** and exits with **`getActiveShapeCount() === baseline && getWasmShapeCount() === baseline`** (`0` net handle delta across all `31` rows!).
- **Main-Thread Responsiveness (`P-17 = 0`) & Zero-Dependency Packaging Strategy:**
  - **Zero New Runtime Dependencies:** `packages/interchange/src/3d/zip-writer.ts::createDeterministicZip()` (stored method `0`, IEEE CRC-32, pure-TS UTF-8, fixed DOS timestamp `1980-01-01 00:00:00` for `K-08`) is **already compiled inside `cad.worker-BlJooBXh.js`**. Do **NOT** install `jszip` or `fflate` (`0` new npm deps, `+0 B` ZIP overhead).
  - **Two Clean Output Paths (via existing `packages/app/src/persistence/file-io.ts`):**
    1. **Shop Output Folder Active (`shopDirHandle !== null`, Chromium FSA):** Worker streams/returns each generated file (or batch array via `Transferable` `ArrayBuffer`s) and main thread writes each file sequentially via `writeExportArtifact()` (`fsa-directory`) awaiting each `writable.close()` — zero browser download popups, zero `> 50 ms` main-thread long tasks (`P-17 = 0`).
    2. **Fallback / Non-FSA / Playwright (`shopDirHandle === null` or `navigator.webdriver === true`):** Worker packs all `N` configuration files + `batch-manifest.json` (sorted deterministically by `configId` + relative path, zero wall-clock timestamps!) into **one single deterministic `<docName>-batch.zip`** via `createDeterministicZip()` and transfers `[zip.buffer]` zero-copy to the main thread for a single `writeExportArtifact(..., 'application/zip')` download — avoiding browser multi-download throttling (`31–62` `<a download>` clicks get blocked by Chrome!).
- **Memory & Latency Budget (`31` Belt Configurations):**
  - 2D Laser + Die Batch (`SVG` + `DXF` + tiles + die DXF): `~60–180 KB` per size -> `31` sizes ≈ **`2.0–5.6 MB`** total ZIP payload; estimated Worker runtime **`~0.8–2.5 s`** (`~25–80 ms/row` pure-TS 2D/Clipper2).
  - 3D Solid Batch (`STEP AP242` or `STL`/`3MF`): `~150–450 KB` per config -> `31` configs ≈ **`4.7–14.0 MB`** total ZIP payload; WASM linear heap stays flat at **`~0.12–0.20 GB`** (`O(1)` in `N` due to per-row `releaseSince`); enforce a `MAX_BATCH_ZIP_BYTES = 256 MB` guard (returning a clear structured error directing the user to select a Shop Output Folder for huge multi-hundred-MB 3D batches).

### 3.3 `S-06` — `1,000`-Variable Coupled Sketch Solver Envelope & Mandatory Phase 3 Guard

Live measurements executed on `c7b6cad` (`packages/kernel/src/sketch/solver/{dogleg-solver,sparse-linear-algebra}.ts`, `Ryzen 9 3950X`, Node `v26.13.1`, `1,000`-variable single connected 1-DOF Warren truss, `mc = 999`, `jNnz = 3,990`, `gramNnz = 3,987`, `lNnz = 3,485`):

| Profile | Cold Solve (`ms`) | Drag Median (`ms`) | Drag p95 / Max (`ms`) | Target (`S-06`) | Max Residual (`mm`) | Workspace RAM (`n = 1,000`) |
| :--- | ---: | ---: | ---: | :---: | ---: | ---: |
| `machining` (`1e-5 mm`) | `12.842 ms` | **`6.410 ms`** | **`8.111 ms`** | `<= 50 ms` (**6.2× margin**) | `3.70e-8 mm` | `~0.45 MB` (`~450 KB`) |
| `horology` (`1e-6 mm`) | `2.257 ms` *(cached sym)* | **`5.945 ms`** | **`7.001 ms`** | `<= 50 ms` (**7.1× margin**) | `9.23e-9 mm` | `~0.45 MB` (`~450 KB`) |

- **Exact TypedArray Memory Breakdown at `n = 1,000` (`sparse-linear-algebra.ts` + `dogleg-solver.ts`):**
  - `jCsr` (`rowPtr`, `colIdx`, `values`, `globalColIdx`): `~68 KB` (truss) to `~105 KB` (2D grid).
  - `SparseGramSymbolic` (`perm`, `invPerm`, `tRowPtr/tColIdx/tSrcIdx`, `gramColPtr/gramRowIdx`, `parent`, `lColPtr`): `~68 KB` (truss) / `~140 KB` (2D `20×25` grid, `lNnz ~ 35,000`).
  - `SparseGramSolver` numeric buffers (`gramValues`, `lRowIdx`, `lValues`, `diag`, `baseDiag`, `yWork`, `colAccum`, `permVec`, `lCount`, `pattern`, `flag`): `~136 KB` (truss) / `~620 KB` (2D grid).
  - `SparseComponentWorkspace` pooled `Float64Array` vectors (`22 × 1,000 × 8 B`): `~176 KB`.
  - **Total Peak RAM:** **`~0.45 MB`** (truss) to **`~1.1 MB`** (2D grid; `< 0.05%` of `P-12`'s `2.5 GB` budget), with `SymbolicGramCache` capped at `16` entries (`<= 2.5 MB` worst-case cached symbolic footprint).
- **CRITICAL HAZARD & MANDATORY GUARDRAIL — Phase 3 Dense SVD Explosion (`dogleg-solver.ts:2021–2105`):**
  - Currently, `SparseComponentWorkspace.analyzeConvergedFullRank()` (`L1168–1260`) returns `null` whenever `mc > nc`, `hasZeroRow`, or `!jjt.factor(null, 1e-13)` (any redundant constraint!), and is skipped entirely when `compMaxRes > solverTol` (any conflicting constraint!).
  - Falling through to `L2021–2105` allocates dense `jMat` (`mc × nc × 8 B = 8 MB`), `U` (`8 MB`), `V` (`8 MB`), and `jt` (`8 MB` -> `32 MB` total) and runs pure-TS `O(n^3)` Jacobi `computeSvd`:
    - **Live measured fallback latency (1 redundant bar added):** `nc = 100 -> 49.5 ms`, `nc = 160 -> 105.9 ms`, `nc = 220 -> 253.6 ms`.
    - **Empirical cubic scaling at `nc = 1,000`:** `253.6 × (1000 / 220)^3 ≈ 23,816 ms` (**`24–35 seconds`** per single `solve()` call -> catastrophic Worker freeze!).
  - **Mandatory Wave 10 Guardrail (`dogleg-solver.ts:2020`):**
    1. Define `const DENSE_DIAGNOSTIC_MAX_VARS = 256;`. Keep **`100%` exact dense SVD + Column-Pivoted QR for all `nc <= 256`** so `S-04` (`30/30` seeded faults) remains `100%` bit-exact.
    2. For `nc > DENSE_DIAGNOSTIC_MAX_VARS` when `analyzeConvergedFullRank()` returns `null` or `!converged`, **NEVER allocate `new Float64Array(mc * nc)` or call `computeSvd`**. Execute an **`O(nnz)` Sparse Phase 3 Diagnostic Fallback** (`< 10 ms`):
       - If `compMaxRes > solverTol`: collect every equation with `|r[row]| > solverTol` into `conflictingSet`, set `hasLeftNullspaceConflict = true` when `conflictingSet.size > 0` (or `mc > nc`), and estimate rank via regularized sparse diagonal pivot count (`status = 'over_constrained_conflicting'`).
       - If `compMaxRes <= solverTol` (converged but rank-deficient or `mc > nc`): report `status = 'over_constrained_redundant'` by flagging excess rows (`mc > nc`) or zero/dependent pivot rows detected during `SparseGramSolver` equilibration (`0` dense allocations, `< 10 ms`, deterministic constraint IDs).

---

## 4. Pillar 3 (Shop Alignment) — Physical Shop & Hardware Cross-Check Across All 13 Golden Projects

Cross-checked against `OWNER-INPUTS.md` §2–§3, `REFERENCE-SPECS.md` §1–§7, `MEASUREMENT-KIT.md` Tests 1–6, and live `c7b6cad` code:

| Golden | Domain & Product | Physical Shop Hardware & Material Envelope | Mandatory Metrology & Conversion Contract | Current `c7b6cad` Gap Closed in Wave 10 |
| :---: | :--- | :--- | :--- | :--- |
| **`LG-1`** | Belt family (US `26–60` / EU `70–130`; `30/35/40 mm` & `1/1.25/1.5 in`) | Cobra Class 4 (`3–22 spi`: dress `6–7`, heavy `4–5`; margins `3.0–3.5` / `4.0–4.5 mm`); Horween/W&C/Tasman/WYNY (`±0.2` split / `±0.4 mm` unsplit); CO2 laser `1016×610 mm` (`0.14 mm` default kerf / Test 1; `OR-10` tiling for US `>= 34` [`1054.1–1714.5 mm`] & EU `>= 85` [`1050–1500 mm`]); `20T` & `40T` Herman Schwabe clickers (`OR-02`/`OR-11`) | `L-01 <= 0.01 mm` pitch; `X-06/X-07 <= 1e-4 mm` bounds; `X-08 ±1e-4 mm` kerf; `OR-02` `0.00 mm` kerf closed die DXF + rule length (`tonnageStatus: 'unknown_factor'` until owner factor); `L-03/L-04` backbone grain lock `±1°` | Wire `Configurations` 31-size Design Table + 1-click Batch Export (`ZIP` / Shop Folder) + full blank-doc UI/E2E acceptance |
| **`LG-2`** | Bifold / card wallet (`4–6` panels; 3 styles `OR-12`) | ISO/IEC 7810 ID-1 (`85.60×53.98 mm`) + US banknote (`155.96×66.29 mm`); `2–4 oz` (`0.8–1.6 mm`) hide; Cobra `6–8 spi` | `L-01 <= 0.01 mm`; `L-02 <= 1e-3 mm` seam offset (`0` self-intersections); `L-05` exact `1:1` panel stitch-hole pairing; closed `SVG`/`DXF` | Already has headless + `m4-studio-and-params.spec.ts` + Script `07`; verify multi-style (`bifold`/`slim`) shop export parity |
| **`LG-3`** | Gusseted bag / dopp kit (`75–230 mm` gusset depth) | `3–5 oz` (`1.2–2.0 mm`) veg-tan / bridle; CO2 laser `1016×610 mm` + Cobra `5–7 spi` + brass hardware | `U-03` developable unroll area rel `<= 1e-6`, edge error `<= 0.05 mm` (leather); `L-05` U-perimeter mismatch `<= 0.05 mm` & exact `1:1` stitch-hole pairing | Add full 3D-to-2D blank-doc -> unroll -> gusset -> laser SVG/DXF + die DXF E2E pipeline |
| **`LG-4`** | Molded holster / sheath over 3D blank | `5–10 oz` (`2.0–4.0 mm`) veg-tan / horsehide wet-formed over buck; `6–8 spi` `#207–#277` thread; Tests 3 & 4 stretch/wet-mold bounds | `U-04` `Squish` `0` inverted tris, strain map vs Test 4 safe limit; `U-05` 5 anisotropic presets; `U-06 <= 0.05 mm` `SquishBack` stitch-groove round trip | Add full 3D-blank -> `Squish` -> `SquishBack` -> SVG/DXF/HPGL (`X-14 <= 0.05 mm`) E2E pipeline |
| **`LG-5`** | Watch strap (`20/22 mm` lug; standard `115/75` & heavy `4–5 mm`) | `2–3 oz` (`0.8–1.2 mm`) dress or `4–5 mm` heavy; `8–10 spi` `#69` thread; skive zones; **`Ø1.50 mm` spring bar** | `L-01 <= 0.01 mm`; `L-02 <= 1e-3 mm`; **Cross-vertical `HG-1` fit:** strap lug width `= lugWidthMm - [0.20..0.40 mm]` (e.g., `19.6–19.8 mm` for `20.00 mm` lug, `21.6–21.8 mm` for `22.00 mm` lug) & spring-bar tunnel `Ø1.70–1.90 mm` (`0.20–0.40 mm` clearance) | Add full blank-doc -> skive/stitch -> laser/die export + explicit `LG-5 <-> HG-1` lug-clearance metrology check |
| **`MG-1`** | Sheet-metal hopper (`4` trapezoid walls, flanges, bolt pattern) | Press brake Test 5 K-factor (`0.40` CRS/`5052`, `0.44` `304`, `0.45` `6061` default -> `ShopCalibrationProfileV1` override); laser `0.10–0.25 mm` metal kerf | `U-07 <= 1e-6 mm` bend allowance/deduction vs closed form; `X-06` `0` DXF audit errors; `K-08` byte determinism | Already strong (`w6-ui.spec.ts` + Script `10`); verify end-to-end calibrated `kFactorOverride` flat-pattern DXF parity |
| **`MG-2`** | Two-stage gear reducer (shafts, keys, bearings, fasteners) | `machining` profile (`1e-3 / 1e-5 mm`); ISO 286 `H7/g6` sliding & `H7/p6` press fits; vendor STEP import | `A-01` `19` mates; `A-02 <= 1e-6 mm/rad`; `H-05` `100%` ISO 286 table match; `A-05 <= 1e-5 mm³` (`0` false clashes); `A-07 <= 1e-6 mm` XCAF STEP + BOM | Add unified blank-doc-to-STEP/BOM acceptance test confirming zero leaks & `H7/g6` clearance math |
| **`MG-3`** | Knee-mill fixture plate | **Bridgeport Series I w/ 2/3-axis DRO** (`9×42 in` table, **`762 × 305 × 406 mm`** X/Y/Z travel) | `F-01` hole/thread features within `762×305×406 mm` envelope; `OR-04` DRO hole-coordinate sheet (`<= 1e-5 mm` center parity, **`0` G-code tokens**); `AP242` STEP (`X-01/X-02`) | Add blank-doc-to-DRO-sheet + STEP E2E acceptance test |
| **`MG-4`** | Cast belt buckle (ties leather to foundry) | **Perforated investment flasks** (`2.5×4 in` [`63.5×101.6 mm`, usable `~Ø43×76 mm`], `3×5 in` [`76.2×127.0 mm`, usable `~Ø56×100 mm`], `4×6 in` [`101.6×152.4 mm`, usable `~Ø80×125 mm`]); **DLP resin** (`19–50 µm` XY); Brass (`1.30–1.55%`, `C83600/C85700 × 1.0156`) / Bronze (`1.05–2.10%`, `C65500/C95400 × 1.0156`) / `316L` (`× 1.0215`) via `shrink-presets.ts` / Test 2 | `M3.4c` `draft >= 2°` + `U-02` draft-angle analysis (`0` unflagged undercuts); fits `3×5` or `4×6 in` flask envelope w/ `>= 10 mm` radial investment wall; `X-10` watertight `STL` & `3MF` (`unit="millimeter"`, `0` open/non-manifold edges, positive signed volume, chord error `<= 0.010 mm` [`0.005–0.012 mm` resin band]); shrink-scaled bounds match `L_cad × S_total` to `<= 1e-5 mm` | **Missing full pipeline — build blank-doc-to-STL/3MF + draft + flask-fit + shrink acceptance suite in Wave 10** |
| **`MG-5`** | Voron 2.4 real assembly import | Desktop `Ryzen 9 3950X` + `32 GB` RAM + `RTX 3060 12 GiB` (`GPLv3` out-of-git `.corpus-cache/voron-2.4/`) | `P-12 <= 2.5 GB`, `P-14 <= 60 s`, `A-03/P-10 >= 30 FPS`, `P-13 = 0`, deterministic `BLOCKED / uncached` CI guard | **Missing real runner — build license-hygienic out-of-git runner & corpus manifest entry in Wave 10** |
| **`HG-1`** | Watch case (middle, bezel, caseback, lugs) | `horology` profile (`1e-4 / 1e-6 mm`); fits `2.5×4 in` or `3×5 in` casting flask (`Ø40–42 mm`, lug-to-lug `48–50 mm`); DLP resin (`<= 0.005–0.010 mm` chord) & CNC micro-mill (`Kern`/`Willemin`/`Haas` class); pairs with `LG-5` `20/22 mm` lugs | Multi-part `revolve` + lug cuts/fillets + circular pattern + caseback thread groove; `K-01 <= 1e-5 mm`; `U-02` `>= 2°` draft check for cast pattern; `OR-03` shrink-scaled watertight `STL`/`3MF` (`X-10`, `0` open edges); `AP242` STEP (`X-01/X-02/K-08`); lug gap exact `20.00` or `22.00 ± 1e-4 mm` | **Missing full pipeline — build multi-part blank-doc-to-STEP/STL/3MF + `LG-5` fit acceptance suite in Wave 10** |
| **`HG-2`** | Wheel-and-pinion pair w/ arbors & jewel seats | `horology` profile (`1e-4 / 1e-6 mm`); `m >= 0.05 mm`; friction jewel press-fit `-0.010 mm` (`OWNER-INPUTS.md` §3.6); `H-07` STEP + setup sheet | `H-01 <= 1e-5 mm` flank; `H-03` `0` interference across full mesh cycle & `<= 1e-5 mm³` STEP delta; `H-06` `< 0.020 mm` VDA 4955 report | Already strong (`w7-ui.spec.ts` + Script `11` + `wave-6-hg2-integration.test.ts`); include in unified 13-Golden matrix verification |
| **`HG-3`** | 6497-class hand-wound movement | Reference envelope **`Ø36.60 × 4.50 mm`**, **`17` jewels**, `18,000 A/h` (yardstick only; never copy proprietary drawings) | `A-08` going-train ratio `<= 1e-9` & `0` kinematic clashes across full mesh sweep; `H-04 <= 1e-9` tolerance stack-up; `P-13 = 0` | Already strong (`m6-3-hg3-and-specimens.test.ts`); include in unified 13-Golden matrix verification |

---

## 5. Pillar 3 — Mandatory Brief `H6` Metrology & Physical Conversion Merge Gates (Wave 10)

Per ADR `017`–`019` Dual Build-Gate governance, **NO Wave 10 PR merges without BOTH `@jay-verifier` (`CERTIFIED PASS`) AND `@hamilton-analyst` (Brief `H6` `METROLOGY & CONVERSION CERTIFIED PASS`)**:

### 5.1 Configurations & Design Tables + 1-Click Batch Export Gate (`OR-05` / `G-11` #1)
- **Sub-Unit Parameter & Override Parity:** Switching active configurations evaluates overridden lengths/angles/scalars on top of `parameter-bindings.ts` to **`<= 1e-12 mm`** / **`<= 1e-12 rad`** with deterministic undo/redo (`F-07`/`F-08` state-hash parity) and `0` corruption of non-overridden parameters or suppressed features.
- **`E-04` Schema Compatibility:** `CURRENT_DOCUMENT_SCHEMA_VERSION` stays `1` (additive optional `configurations?`); all pre-Wave-10 `v0` & `v1` `.sjcad.json` fixtures load cleanly with `0` migration failures; CSV/JSON Design Table round-trip preserves exact IEEE-754 numeric values (`<= 1e-12`).
- **`K-08` Byte Determinism & Zero Timestamp Leaks:** Running Batch Export twice on the full `31`-size belt table produces **`100%` byte-identical** per-file artifacts AND **`100%` byte-identical** stored `.zip` archive (`FIXED_DOS_DATE = 1980-01-01 00:00:00` via `zip-writer.ts`, deterministic lexicographic entry ordering, zero wall-clock ISO timestamps in `batch-manifest.json` or exported files).
- **Zero-Leak & Zero-Freeze Hygiene:** Across all `31` sequentially exported configurations: **`P-13 = 0`** (`getActiveShapeCount()` and `getWasmShapeCount()` return to exact pre-batch baseline), user's original active configuration & undo history are **100% restored**, **`P-17 = 0`** main-thread long tasks, and **`0` new npm dependencies**.
- **Bundle Cap:** `cad.worker` **`<= 292,500 B`**, `index` **`<= 179,500 B`**, combined App JS **`<= 494,000 B`**.

### 5.2 13 Golden Projects Blank-Document-to-Shop-File Gate (`LG-1..5`, `MG-1..5`, `HG-1..3`)
- **Foundry / DLP Projects (`MG-4` Cast Belt Buckle, `HG-1` Watch Case):**
  - `M3.4c` draft **`>= 2.0°`** verified by `U-02` draft-angle analysis (`0` unflagged undercuts on vertical mold walls).
  - B-Rep bounding box fits named owner perforated investment flask (`2.5×4`, `3×5`, or `4×6 in`) with **`>= 10.0 mm`** radial investment wall margin.
  - Exported `STL` & `3MF` (`unit="millimeter"`) pass **`X-10`**: `0` open/boundary edges, `0` non-manifold edges, positive signed volume, max chordal error **`<= 0.010 mm`** (`0.005–0.012 mm` resin class), and shrink-scaled dimensions (`C83600`/`C85700`/`C95400`/`C65500` `× 1.0156`, `316L` `× 1.0215`, `Ag925` `× 1.030`, or `ShopCalibrationProfileV1` override) match `L_cad × S_total` to **`<= 1e-5 mm`**.
  - `HG-1` `AP242` STEP passes `X-01`, `X-02` (`<= 1e-6` rel GVP), `K-01 <= 1e-5 mm`, `K-08` determinism, and exact `20.00` / `22.00 ± 1e-4 mm` lug gap.
- **Leather Flagship Projects (`LG-1`..`LG-5`):**
  - `LG-1` proves full `31`-size parametric belt family (`US 26–60` + `EU 70–130`), `OR-10` automatic tiling for `L > 1016 mm` (`<= 1e-4 mm` registration mark alignment), `X-08 ±1e-4 mm` kerf, `OR-02` `0.00 mm` kerf closed clicker-die DXF + rule-length report, and `L-03`/`L-04` backbone-locked nesting.
  - `LG-2..5` verify `L-01 <= 0.01 mm` stitch pitch, `L-02 <= 1e-3 mm` seam offset, `L-05 <= 0.05 mm` gusset perimeter & `1:1` hole count, `U-03 <= 0.05 mm` unroll, `U-04` `0` inverted tris, `U-06 <= 0.05 mm` `SquishBack`, `X-14 <= 0.05 mm` HPGL, and **`LG-5 <-> HG-1` lug fit clearance strictly inside `[0.20, 0.40] mm`** + spring-bar tunnel clearance `[0.20, 0.40] mm`.
- **Machinery & Horology Projects (`MG-1..3`, `HG-2..3`):**
  - `MG-1` `U-07 <= 1e-6 mm` (default + calibrated `kFactorOverride`) & `X-06` `0` DXF errors; `MG-2` `A-02 <= 1e-6 mm/rad`, `H-05` `H7/g6`, `A-05 <= 1e-5 mm³`, `A-07 <= 1e-6 mm`; `MG-3` fits `762×305×406 mm` Bridgeport travel with `OR-04` DRO hole-table parity `<= 1e-5 mm` and **`0` G-code tokens**; `HG-2` `H-01 <= 1e-5 mm` / `H-03` `0` overlap / `-0.010 mm` jewel interference / `H-06`; `HG-3` `Ø36.60×4.50 mm` / `17` jewels / `A-08 <= 1e-9` / `0` clashes / `H-04 <= 1e-9`.

### 5.3 `S-06` Promotion & `MG-5` Voron 2.4 Benchmark Gate
- **`S-06` (`1,000`-Variable Coupled Sketch):**
  - Promoted from `DECLARED-GAP` -> `MUST-MATCH` in `metric-registry.ts` (raising Parity `72/79 -> 73/80`, Measured `97 -> 98/112`).
  - Desktop `npm run bench` certifies `1,000`-var drag-solve **p95 `<= 50 ms`** (`machining` & `horology`), max residual **`<= 1e-6 mm`**, **`0` drag branch flips**, and **`P-13 = 0`**.
  - **Mandatory Phase 3 Guard Test:** New Vitest regression asserts that solving a `1,000`-variable sketch with (a) `1` redundant bar and (b) `1` conflicting bar completes in **`< 50 ms`** (proving `DENSE_DIAGNOSTIC_MAX_VARS = 256` blocks `O(n^3)` dense SVD) while **`S-04` (`30/30` seeded faults at `nc <= 256`) remains `100%` exact**.
- **`MG-5` (Voron 2.4 Real Assembly Benchmark):**
  - Zero `GPLv3` CAD files committed to Git (`git ls-files` audit clean); `corpus-manifest.ts` pins SHA + `redistributionAllowed: false`; uncached PR CI emits honest `BLOCKED / uncached` (`0` network fetch in `npm run verify`).
  - When cached on desktop: verifies `P-12 <= 2.5 GB`, `P-14 <= 60 s`, `A-03/P-10 >= 30 FPS`, and **`P-13 = 0`** (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0` after `releaseAll()`).

### 5.4 Wave 10 Close (`chore/wave-10-close`) — Final Gate
- Full `npm run verify` (`0` TS/ESLint/Vitest/E2E failures, `boundaries.test.ts` `5/5`, 6-package Single-Side Worker Guard `0` violations), `npm run test:coverage`, desktop `npm run bench -- --check-regression` (`S-06 PASS`, `98/112` measured, `0` regressions), desktop Layer 2 `npm run test:handson` (`100% PASS`, `0` `window.__*` hooks), **`P-18 <= 494,000 B`** (`>= 6,000 B` reserve below immutable `500,000 B`, `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js < 5,000 B`, `scripts/check-bundle-size.mjs` untouched), **`P-13 = 0`**, **`P-17 = 0`**, and Dual `@jay` + `@hamilton` Brief `H6` Sign-Off.

---

## 6. Actionable Summary for `@adams-planner` (`ADR 020` & `WAVE-10-MANIFEST.md`)

1. **Skip Stage 0 Seam Prep:** `c7b6cad` holds **`16,675 B`** live Br11 reserve (`483,325 B / 500,000 B`); Wave 10 projects **`~491,500 B`** (`<= 494,000 B` hard cap), with standby levers `W10-R1..R3` (`-5.9 to -10.7 KB`) ready only if needed.
2. **Mandate Zero-Dependency Batch ZIP Reuse:** Route non-FSA Batch Configuration Export through `packages/interchange/src/3d/zip-writer.ts::createDeterministicZip()` (already bundled in `cad.worker`, `0` new deps, `K-08` deterministic) and sequential `file-io.ts` writes when Shop Output Folder is active (`P-13 = 0`, `P-17 = 0`).
3. **Mandate `DENSE_DIAGNOSTIC_MAX_VARS = 256` Alongside `S-06` Promotion:** Live testing proved `S-06` passes at **`7.0–8.1 ms <= 50 ms`** (`~0.45 MB` RAM), while unguarded Phase 3 dense SVD on a redundant/conflicting `1,000`-var sketch explodes to **`~24–35 s`**!
4. **Lock Disjoint Track Ownership & Brief `H6` Gates:** Keep Golden Project acceptance suites (`MG-4`, `HG-1`, `LG-1..5`, `MG-1..3`, `HG-2..3`) and `MG-5`/`S-06` benchmarks strictly outside `packages/app/src/` (`+0 B` runtime bloat) while enforcing `<= 292,500 B` (`cad.worker`), `<= 179,500 B` (`index`), and `<= 494,000 B` total App JS.
