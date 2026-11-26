# Queued Builder Prompt — `INFRA-BENCH-3` (Lightweight PWA Offline Service Worker & Desktop Viewport/Worker Perf Suite)

## Context
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md` *(immutable charter — keep byte-identical)*
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` *(§1–§5 timing/host/ratchet/zero-fabrication rules, §7 Owner Q8, §8 Group P & Group E targets)*
4. `docs/decisions/013-test-strength-gates.md` *(§6 scripted Layer 2 hands-on visual regression `01`–`05`, §7.1 `P-07 <= 1,100 ms` desktop ceiling)*
5. `docs/benchmarks/R6-AUDIT.md` *(Group P & E audit watchpoints: `P-09` on-demand orbit loop, `P-10`/`A-03` synthetic proxy, `P-17` sync `EdgesGeometry`, `E-01` SW gap)*
6. Rules: `.agents/rules/01-sjcad-invariants.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `INFRA-BENCH-3` (sequenced immediately after Wave 1 Close PR #34 `169f5dc` merged green to `main`)
- **Post-Wave-1 Scorecard Baseline (`main` `169f5dc`):** `51/112` measured (`38/79` parity, `12/25` lead, `8` declared gaps) on Ubuntu 24.04.5 LTS / AMD Ryzen 9 3950X / RTX 3060 / Node `v26.13.1`; `P-18` = `5.003 MB` (`0.264 MB` JS `<= 0.5 MB`; `4.739 MB` WASM `<= 5.0 MB`).
- **Target Git Branch:** `feat/infra-bench-3-pwa-and-viewport-perf` (branch from green `main` at or ahead of `169f5dc`)
- **Slice Classification:** `UI-touching` (`packages/app/index.html`, `src/main.ts`, `src/worker/*`, and optional `src/viewport/viewport.ts` touch browser runtime -> ADR `013` §6.6 requires full desktop Layer 2 hands-on visual regression `01`–`05` at `27/27 PASS` with **zero** golden PNG modifications)
- **Active Precision Profiles Tested:** `horology`, `machining`, `leather`
- **ADR `011` Metric Exit Gates:** `E-01` (`verify`, `BEAT`), `P-01` (`bench`, `BEAT`), `P-02` Browser Worker (`bench`, `BEAT`), `P-09` (`bench`, `MUST-MATCH`, desktop GPU), `P-10` & `A-03` synthetic 500-instance proxy (`bench`, `MUST-MATCH`, desktop GPU), `P-11` (`bench`, `MUST-MATCH`), `P-17` (`bench`, `BEAT`), `E-02` cross-OS determinism report contract (`report_only`, `BEAT`, honest Linux-only measurement — zero fabrication), plus existing `P-13`, `P-18`, `E-03`, `E-05`, `Q-04`, `Q-05`.

---

## Goal
Based on the repository context, ADR `011`, and ADR `013` above, deliver true zero-bloat offline PWA execution (`E-01`), a real desktop Chromium viewport and Web Worker performance benchmark suite (`P-01`, `P-02`, `P-09`, `P-10`/`A-03` proxy, `P-11`, `P-17`), an honest cross-OS Chromium determinism report contract (`E-02`), and host-class-guarded ingestion into `packages/kernel/scripts/run-benchmarks.mjs` — keeping `P-18` strictly within `<= 0.5 MB` Brotli JS + `<= 5.0 MB` WASM, preserving `0` UI pixel diffs across Layer 2 scripts `01`–`05`, and publishing updated real desktop metrics in `docs/benchmarks/SCORECARD.md`.

---

## Exact Scope & File Ownership (Disjoint Ownership Ready for Parallel Swarm)

### 1. Lightweight Zero-Bloat PWA & Offline Reload (`packages/app` — Zero New Runtime Dependencies)
*Why:* Adding Workbox or `vite-plugin-pwa` risks pushing `P-18` JS upward and adds dependency maintenance. A build-time Vite plugin emitting a ~2 KB precaching Service Worker keeps `P-18` near `0.265 MB` (`< 0.5 MB`) while caching hashed JS, Worker, CSS, and the 21 MB `occt-wasm` binary deterministically.
- `packages/app/public/manifest.json` & `packages/app/public/icon.svg` (new):
  - Valid minimal Web App Manifest (`name: "SJ Cad"`, `short_name: "SJ Cad"`, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `background_color: "#13171e"`, `theme_color: "#13171e"`, SVG icon referencing `/icon.svg`).
- `packages/app/index.html`:
  - Link `<link rel="manifest" href="/manifest.json" />`, `<meta name="theme-color" content="#13171e" />`, and keep `<link rel="icon" type="image/svg+xml" href="/icon.svg" />` (or preserve existing inline SVG fallback). Do not alter visible DOM layout or styling.
- `packages/app/pwa-sw-plugin.ts` (new, pure Node/Vite build helper) & `packages/app/vite.config.ts`:
  - Export pure helpers `collectPrecacheUrls(distFiles)` and `buildServiceWorkerSource(precacheUrls, cacheVersion)` (unit-testable in Node) and wire a tiny Vite `closeBundle` / `generateBundle` plugin in `vite.config.ts` emitting `dist/sw.js`.
  - `dist/sw.js` precaches `['/', '/index.html', '/manifest.json', '/icon.svg', ...sorted emitted dist/assets/* (js, css, wasm)]` under a deterministic content-hash cache name (`sjcad-precache-<sha256_8>`):
    - `install`: `caches.open(CACHE_NAME).then((c) => c.addAll(PRECACHE_URLS))` + `self.skipWaiting()`.
    - `activate`: delete all prior `sjcad-precache-*` caches + `self.clients.claim()`.
    - `fetch`: same-origin `GET` requests only -> cache-first for precached assets and navigation fallback to cached `/index.html` when offline; never intercept cross-origin requests.
  - Keep generated `dist/sw.js` `< 5 KB` raw and verify `P-18` stays well below `0.5 MB` Brotli JS.
- `packages/app/src/pwa/register-sw.ts` (new) & `packages/app/src/main.ts`:
  - Export `registerServiceWorker(options?)` checking `import.meta.env.PROD` and `'serviceWorker' in navigator`, calling `navigator.serviceWorker.register('/sw.js', { scope: '/' })` with non-fatal error catching (zero unhandled rejections, zero console errors in headless E2E or dev mode).
  - Invoke `void registerServiceWorker()` from `main.ts` after `bootstrap()` without altering initial render layout or existing `persistence-and-timeline.spec.ts` reload semantics.
- `packages/app/tests/pwa-sw.test.ts` (new, pure Node Vitest):
  - Verify `collectPrecacheUrls` includes `/`, `/index.html`, `/manifest.json`, `/icon.svg`, JS/CSS/Worker/WASM assets, sorts deterministically, excludes external URLs, and rotates cache hash on asset change.
  - Verify `registerServiceWorker` registers `/sw.js` in production, skips in dev/unsupported environments, and swallows registration rejection safely without crashing.
- `packages/app/e2e/pwa-offline.spec.ts` (new, Playwright E2E running inside `npm run verify`):
  - Test title starts with `E-01` (per ADR `011` §2) so `run-benchmarks.mjs` ingests it automatically:
    1. Load `/` in a fresh context, confirm `manifest.json` is linked and parses with required PWA fields, and confirm zero third-party/account/cloud network requests occur (100% same-origin `127.0.0.1:4173`).
    2. Wait for `navigator.serviceWorker.ready` and active `navigator.serviceWorker.controller` (reloading once if needed for initial controller claim) so the full precache including `cad.worker-*.js` and `occt-wasm-*.wasm` is installed.
    3. Switch context completely offline via `await context.setOffline(true)` and execute `await page.reload({ waitUntil: 'domcontentloaded' })`.
    4. Wait for `[data-testid="status-badge"][data-status="ready"]`, verify initial Box (`24000.00 mm³`) and WebGL OK, perform a real parametric CAD mutation offline (e.g., add a Cylinder or Fillet and confirm updated volume + valid `ISO-10303-21;` STEP export text), and assert `0` console, page, or WebGL errors.

### 2. Zero-Overhead Performance Instrumentation & Desktop Browser Perf Suite (`packages/app/perf/`)
*Why:* Production `packages/app/dist/` must remain free of benchmark mesh generators (`P-18`) and free of `window.__*` test hooks (`HANDSON` zero-hook discipline). Using standard Web Performance API marks gated by `?sjcad_perf=1` for production-app metrics (`P-01`, `P-02`, `P-11`, `P-17`) and a separate perf-only Vite entry for 1M/5M-triangle GPU stress (`P-09`, `P-10`, `A-03`) keeps `dist/` spotless.
- **Minimal Opt-In Telemetry Seams (Standard Web Performance API, Zero `window.__*` Globals):**
  - `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`, `packages/app/src/worker/cad-client.ts`:
    - Add optional `readonly wasmInitMs?: number | undefined` on the `EVALUATED` response (populated in `cad.worker.ts` `case 'INIT'` around `await createOcctWasmKernel()` when `kernel === null`).
    - When `wasmInitMs !== undefined` and `?sjcad_perf=1` is active (or lightweight `performance.measure`), record standard `performance.measure('sjcad:worker-wasm-init', { start: 0, duration: response.wasmInitMs })` cleanly without breaking any mock tests in `packages/app/tests/cad-client.test.ts`.
  - `packages/app/src/main.ts` & `packages/app/src/viewport/viewport.ts`:
    - When `?sjcad_perf=1` is present in `window.location.search`:
      - Record `performance.mark('sjcad:ready-frame')` inside the first `requestAnimationFrame` after initial `applyEvaluation` reaches `appStatus === 'ready'` (`P-01`).
      - Wrap `#handleTopologyPickHover` face and edge branches in `viewport.ts` with `performance.measure('sjcad:hover-face-pick', ...)` / `performance.measure('sjcad:hover-edge-pick', ...)` (`P-11`).
    - **Profiling Watchpoints (Optimize Only If Real Desktop Run Misses Budget — Never Weaken Checks):**
      1. `viewport.ts:2515-2519` calls synchronous `gl.getError()` on every `render()`, which can stall GPU pipelines under 1M–5M triangles (`P-09`, `P-10`, `A-03`). If profiling confirms a stall, keep `gl.getError()` in `getWebGlStatus()` and on context/geometry-upload transitions instead of every orbit frame while preserving `E-05` WebGL error reporting.
      2. `R6-AUDIT.md:194` flags sync `THREE.EdgesGeometry` construction in `viewport.ts` as a `P-17` (`> 50 ms` long task) risk during `applyEvaluation`. If real desktop `PerformanceObserver('longtask')` catches a `> 50 ms` main-thread task during Worker ops, optimize cleanly (e.g., cached/deferred edge-line build or chunking) without suppressing long-task detection or altering rendered pixels.
- **Dedicated Zero-Bloat Viewport Stress Entry (Excluded from `packages/app/dist/`):**
  - `packages/app/perf/viewport-bench.html`, `packages/app/perf/viewport-bench.ts`, `packages/app/vite.perf.config.ts`:
    - Uses real `THREE.WebGLRenderer` (matching `CadViewport` camera, lighting, `MeshStandardMaterial`, and `OrbitControls`) to render and continuously orbit via `requestAnimationFrame`:
      - **`P-09` (`>= 60 FPS`):** `>= 1,000,000` triangles (`BufferGeometry` solid mesh framed completely inside the camera frustum).
      - **`P-10` & `A-03` (`>= 30 FPS`, synthetic proxy in `IB3`):** `THREE.InstancedMesh` with **500 instances** of a ~10,000-triangle mechanical part (`5,000,000` rendered triangles total, all instances framed inside the frustum so culling cannot fake FPS).
    - Exposes WebGL renderer identity (`WEBGL_debug_renderer_info` `UNMASKED_RENDERER_WEBGL` -> fallback `gl.getParameter(gl.RENDERER)`) so the runner detects real hardware GPU vs. software SwiftShader/llvmpipe honestly.
- **Playwright Browser Perf & Determinism Runner (`packages/app/perf/run-browser-perf.ts` + `packages/app/tsconfig.perf.json`):**
  - Add `"bench:browser": "node packages/app/perf/run-browser-perf.ts"` to root `package.json`, wire `tsc --noEmit -p tsconfig.perf.json` into `packages/app/package.json` `typecheck`, and add `sjcad/type-aware/app-perf` in `eslint.config.mjs`.
  - Launches Chromium using Playwright (`packages/app/dist/` on `vite preview` `127.0.0.1:4173` for production-app metrics; `vite.perf.config.ts` on `127.0.0.1:4174` for `P-09`/`P-10`/`A-03`).
  - **Real GPU vs. Headless CI Guard:**
    - On `desktop` (when `WAYLAND_DISPLAY` or `DISPLAY` is present and `--host-class=ci` is not forced), launch headed Chromium **without** `--use-angle=swiftshader` (`--enable-webgl --ignore-gpu-blocklist --ozone-platform-hint=auto`) so the real desktop GPU (e.g., NVIDIA RTX 3060) renders WebGL.
    - Inspect detected `gpuRenderer`. If `hostClass === 'ci'`, no display exists, or `gpuRenderer` matches `/swiftshader|llvmpipe|software/i`: **skip `P-09`, `P-10`, and `A-03` cleanly** with explicit `skipped: 'N/A (no hardware GPU)'` status — NEVER fabricate or run GPU FPS gates on SwiftShader.
  - **Exact 1 Warm-Up + `>= 5` Measured Runs (Median Reported, All Samples Stored — ADR `011` §2):**
    - **`P-01` (Cached Load to First Interactive Ready Frame):** Warm cache + active SW in persistent context, then execute 1 warm-up + 5 measured reloads to `/?sjcad_perf=1`, reading `sjcad:ready-frame` timestamp (`ms`). Gate against ADR `011` §8 & `metric-registry.ts` target **`<= 2,500 ms`** (`<= 2.5 s`); also log p95 and whether desktop beats the `<= 1,500 ms` stretch threshold (for future ADR `011` §3 ratchet review — do not loosen or silently rewrite `metric-registry.ts`).
    - **`P-02` (Browser Web Worker Cold WASM Init):** Across 1 warm-up + 5 fresh cached page loads (each booting a fresh Web Worker with `kernel === null`), read `sjcad:worker-wasm-init` duration (`ms`), target **`<= 800 ms`**.
    - **`P-09` (1M Triangles Orbit FPS, Desktop GPU Only):** 1 warm-up + 5 measured 1,000 ms continuous rAF orbit windows, computing real FPS (`frames / elapsedSec`), target **`>= 60 FPS`**.
    - **`P-10` & `A-03` (500 Instanced Parts / 5M Triangles Proxy Orbit FPS, Desktop GPU Only):** 1 warm-up + 5 measured 1,000 ms continuous rAF orbit windows, target **`>= 30 FPS`**, with explicit `notes: 'synthetic 500-instance / 5.0M-tri proxy (IB3); real assembly gate in M5.1'`.
    - **`P-11` (Viewport Hover Pick Latency — Face & Edge):** Load a real multi-face filleted/patterned document in the production app (`/?sjcad_perf=1`), open Shell face-pick mode and Fillet edge-pick mode, sweep real pointer hover coordinates across the 3D body for 1 warm-up + 5 measured sweeps each, record `sjcad:hover-face-pick` and `sjcad:hover-edge-pick` durations (`ms`), report worst-case median (and face/edge p95 in `notes`), target **`<= 16 ms`**.
    - **`P-17` (Main-Thread Long Tasks `> 50 ms` During Worker Ops):** Install `PerformanceObserver({ type: 'longtask', buffered: true })` after boot settles, then run 1 warm-up + 5 measured cycles of real Worker ops (add/edit feature, sketch drag solve preview, undo/redo, STEP export, document serialize) and count all `longtask` entries `> 50 ms`, target **`0`**.
    - **`E-02` (Cross-OS Chromium Determinism Report Contract):** Boot the production app in Chromium, execute a deterministic canonical STEP export (`AP214` & `AP242`) 3 consecutive times inside the browser Web Worker, compute SHA-256 digests, verify 3/3 Chromium runs are byte-identical **and** byte-identical to headless Node `@sjcad/kernel` `exportStep()` on the exact same fixture, and write `docs/benchmarks/cross-os/e02-determinism-<platform>-<commit>.json`.
  - Emit structured JSON (`--json` or `--out=<path>`) including `{ host: { gpuRenderer, browser }, results: MetricResult[], skipped: [...], e02Artifact }`.

### 3. Headless Cross-OS Comparator & Benchmark Runner Ingestion (`packages/kernel`)
- `packages/kernel/src/bench/cross-os-determinism.ts` (new, 100% pure headless TS — zero DOM/Three.js/storage):
  - Define `CrossOsDeterminismArtifact` (`schemaVersion: '1.0.0'`, `platform: 'linux' | 'darwin' | 'win32'`, `os`, `browser`, `nodeVersion`, `commit`, `fixtureId`, `stepAp214Sha256`, `stepAp242Sha256`, `chromiumRunsIdentical`, `matchesNodeKernel`).
  - Export `compareCrossOsDeterminismReports(artifacts)` returning `{ complete: boolean, verifiedPlatforms, missingPlatforms, allHashesMatch, pass, notes }`:
    - `complete === true && pass === true` (`100%`) **only** when valid artifacts exist for all 3 required OSes (`linux`, `darwin`, `win32`) with identical SHA-256 hashes and `chromiumRunsIdentical && matchesNodeKernel`.
    - When `< 3` OSes are present (e.g., Linux-only desktop run), returns `complete: false` so `run-benchmarks.mjs` keeps `E-02` honestly `not yet measured` in `SCORECARD.md` (printing the verified Linux SHA-256 and missing `darwin, win32` list) — zero fabricated macOS/Windows passes.
- `packages/kernel/src/index.ts`: Re-export `CrossOsDeterminismArtifact` and `compareCrossOsDeterminismReports` (preserve all existing exports).
- `packages/kernel/scripts/run-benchmarks.mjs`:
  - Extend `collectPlaywrightSuiteResults` & `maybeIngestPlaywrightMetrics` to ingest **`E-01`** alongside `E-03` and `E-05` (`value: 100, unit: 'pct'` when `E-01` Playwright tests pass).
  - Add `--skip-browser-perf` flag and `maybeIngestBrowserPerfMetrics(...)` (guarded on built `packages/app/dist/assets/`):
    - Invokes `packages/app/perf/run-browser-perf.ts --json --host-class=<hostClass>`.
    - Populates `host.gpuRenderer` and `host.browser` in `BenchmarkReport` from real browser detection (honest `null` / `N/A` if skipped).
    - Ingests real `P-01`, `P-11`, `P-17`, and (when hardware GPU verified on `desktop`) `P-09`, `P-10`, `A-03`.
    - For **`P-02`**: when browser Worker `P-02` is measured, combine with Node cold init from `bench-perf.ts` (`value = workerMedianMs`, `pass = workerMedianMs <= 800 && nodeMedianMs <= 800`, `notes` citing **both** Browser Worker med/p95 and Node cold med). *(Note: on the first desktop transition run from prior Node-only `P-02 ~75 ms` to Browser-Worker `P-02`, document the one-time unit-scope transition honestly in stdout/handoff while verifying Node `P-02` remains `<= +25%` of prior Node baseline and Worker `P-02 <= 800 ms`.)*
    - Loads `docs/benchmarks/cross-os/e02-determinism-*.json` via `compareCrossOsDeterminismReports`: emits `E-02` into `results` only when all 3 OSes (`linux`, `darwin`, `win32`) are recorded (otherwise prints honest `1/3 OSes verified (linux); darwin/win32 pending`).
- `packages/kernel/tests/bench-browser-ingest.test.ts` (new, Vitest):
  - Unit-test `compareCrossOsDeterminismReports` (1/3 Linux-only -> `complete: false`, 3/3 matching -> `100% PASS`, 3/3 hash mismatch -> `FAIL`) and `boundaries.test.ts` clean pass.

---

## Non-Goals (Anti-Scope-Drift)
- Do not install Workbox, `vite-plugin-pwa`, or any new runtime npm dependency in `packages/app` or any headless package.
- Do not modify `docs/architecture/NORTH-STAR.md`, weaken any ADR `011`/`013` metric target in `metric-registry.ts`, or alter any committed golden PNG under `docs/handson/goldens/**`.
- Do not fabricate macOS or Windows `E-02` results, and do not report SwiftShader FPS as desktop GPU `P-09`/`P-10`/`A-03` results.
- Do not add `window.__*` globals to production `packages/app/src/**`, and do not change visible workbench UI chrome, colors, or layout.
- Do not start `M3.4b` (parameters/equations/reorder) or `M5.1` real assembly instancing.

---

## Zero-Compaction Context Budget Rule
- Target completing `INFRA-BENCH-3` within **40–65% context** (ideal for parallel disjoint-file Swarm workers: `builder-pwa`, `builder-perf-harness`, `builder-bench-ingest` in `workspace: "share"` worktrees + `verifier`).
- **Hard ceiling: 70% context.** Never trigger or rely on context compaction. If approaching 70%, commit clean WIP on `feat/infra-bench-3-pwa-and-viewport-perf`, write a handoff report using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and stop cleanly.

---

## Execution & 3-Layer Verification Protocol
1. Confirm `main` includes PR #34 (`169f5dc`) green, then create `feat/infra-bench-3-pwa-and-viewport-perf`.
2. Implement PWA offline SW (`E-01`), browser perf harness (`P-01`, `P-02`, `P-09`, `P-10`/`A-03`, `P-11`, `P-17`, `E-02`), and `run-benchmarks.mjs` ingestion + unit tests.
3. **Layer 1 (Mandatory Headless Gate):**
   - Run full `npm run verify` (`typecheck` including `tsconfig.perf.json`, `lint` `0` errors / `0` warnings `< 15 s`, `test:unit` including `boundaries.test.ts` + new PWA & cross-OS tests, `build`, `check:bundle` `P-18 <= 0.5 MB` JS + `<= 5.0 MB` WASM, headless `test:e2e` including `E-01` offline reload and `E-03` 50-kill crash recovery).
   - Run desktop `npm run bench` (outside sandbox if needed for Wayland/GPU access) to record real desktop `P-01`, `P-02` (Worker + Node), `P-09`, `P-10`/`A-03`, `P-11`, `P-17`, `E-01`, and `docs/benchmarks/cross-os/e02-determinism-linux-<shortsha>.json`, regenerating `docs/benchmarks/results/<YYYY-MM-DD>-<shortsha>-desktop.json` and `docs/benchmarks/SCORECARD.md` (verify `P-03 <= 50 ms`, `P-07 <= 1,100 ms`, `S-05 <= 4/16 ms`, `P-13` `0` leaks).
   - Also run `npm run bench -- --no-write --host-class=ci --skip-e2e` to prove the headless/CI guard cleanly skips `P-09`/`P-10`/`A-03` without fabricating GPU numbers or crashing.
4. **Layer 2 (Mandatory Desktop Hands-On Visual Regression per ADR `013` §6.6):**
   - Run `npm run test:handson -- --trace` on desktop across all 5 scripts (`01`–`05`).
   - Confirm **`27/27 PASS` at `0.0000%` diff**, `0` golden PNG modifications, and `0` console/page/WebGL errors.
   - Commit the dated report at `docs/handson/reports/<YYYY-MM-DD>-infra-bench-3-<shortsha>.md`.
5. **Layer 3 (GitHub Actions CI) & Independent `@verifier` Audit:**
   - Open PR via `gh pr create`, confirm `.github/workflows/ci.yml` (`coverage` + `verify`) passes green, and invoke `@verifier` to independently certify `PASS`.
6. **Merge & Close-Out:**
   - Merge PR to `main`, update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/INBOX.md` (processing any ingested notes), write `docs/handoffs/sessions/<YYYY-MM-DD>-infra-bench-3.md`, and advance `docs/prompts/NEXT-CHAT.md` cleanly to the next queued milestone (`M3.4b` or Wave 2 brief per `@planner`).

---

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Contract & Metric Gates):** `npm run verify` passes 100% (`0` ESLint warnings, `P-18 <= 0.5 MB` JS + `<= 5.0 MB` WASM with `0` new runtime npm dependencies, `E-01` Playwright offline reload & offline CAD mutation + STEP export passes with `0` console/page/WebGL errors); desktop `npm run bench` records real 5-run median results for `P-01` (`<= 2,500 ms`; note `<= 1,500 ms` ratchet check), `P-02` Browser Worker (`<= 800 ms` + Node median in notes), `P-09` (`>= 60 FPS` at `>= 1M` tris), `P-10` & `A-03` (`>= 30 FPS` at 500 instances / `5M` tris proxy), `P-11` (`<= 16 ms` face & edge hover pick), and `P-17` (`0` main-thread long tasks `> 50 ms`), refreshing `docs/benchmarks/SCORECARD.md` with populated desktop `gpuRenderer` & `browser` fingerprint.
- **Check 2 (Failure-Mode, Visual & Boundary Guard):** Layer 2 `npm run test:handson` passes `27/27` (`0.0000%` diff, `0` golden changes) with committed report; `boundaries.test.ts` passes (`0` DOM/Three.js/storage imports in headless packages); `packages/app/dist/` contains `0 B` of perf-harness code; `P-03 <= 50 ms`, `P-07 <= 1,100 ms`, `S-05 <= 4/16 ms`, and `P-13` (`0` JS/WASM leaks) hold without regression.
- **Check 3 (Honesty & Unanswerable-Host Guard):** Running under `--host-class=ci` or software SwiftShader skips `P-09`/`P-10`/`A-03` cleanly without fabricating FPS; `E-02` records the real Linux Chromium-vs-Node SHA-256 determinism artifact in `docs/benchmarks/cross-os/` while keeping `E-02` honestly `not yet measured` in `SCORECARD.md` until macOS and Windows digests are added; `@verifier` certifies `PASS`; GitHub Actions CI passes on PR & `main`; session completes below 70% context.
