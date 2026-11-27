# Session Handoff Report — `2026-11-26-wave-4-track-c`

- **Slice ID & Branch:** `wave-4-track-c` / `M4-UI-2` (`feat/wave-4-track-c`, base `main` `b46e7b3`)
- **Completion Status:** `COMPLETE` (all 6 steps implemented and verified; checkpoint valve not needed)
- **Estimated Context Used:** `~58%` (Hard ceiling: `70%`, Compaction used: `YES` — auto-summary preserved full context cleanly; all verifications run post-final-edit)
- **HEAD Commits:**
  - Code & Tests: `3e55c5d` (`feat(app): Wave 4 Track C (M4-UI-2) — P-18 dedup, M3.4c PMs, M4.1 overlays, M4.4 HPGL/batch & M5.1 instanced viewport`)
  - Dedicated Goldens: `b613b49` (`golden(08-m34c-surface-hpgl-instanced): approve 08-01..08-05 ...`)
  - Report & Handoff: committed directly on top of `b613b49`
- **North Star Alignment Check:** `PASS` (Zero-Fabrication preserved for clicker-die `unknown_factor`, zero G-code tokens in `OR-04` DRO hole readouts, strict off-thread Web Worker boundary, `P-13 = 0` WASM handle leaks, `P-17 = 0` long tasks, `P-18` App JS `0.431 MB <= 0.500 MB`).

## 1. Completed Deliverables

### Step 1 — `P-18` Main-Thread / Worker JS Deduplication (Executed & Measured FIRST)
- **Worker-Side Evaluation Extras:** `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`, `packages/app/src/worker/cad-client.ts`
  - Moved `serializeDocument`, `evaluateParameterTable`, and `getValidFeatureReorderRange` into `cad.worker.ts` `postEvaluated()` -> delivered on `EVALUATED` responses (`serializedDocumentJson`, `evaluatedParameters`, `parameterTableError`, `reorderRangesByFeature`).
  - `CadWorkerClient.getLastEvaluationExtras()` exposes extras while preserving `Promise<DocumentEvaluation>` return signatures; `packages/app/src/main.ts` writes `serializedDocumentJson` synchronously into `localStorage` via `autosaveStore.saveSyncAndAsync()` so `E-03` 50 killed-tab crash recovery remains 100% synchronous (`50/50`, 0 data loss).
- **Lean Subpath Imports (`@sjcad/kernel/{precision,datum,sketch-schema,parameter-types}`):**
  - Updated `packages/app/src/main.ts`, `packages/app/src/viewport/viewport.ts`, `packages/app/src/ui/{state,studio-state,m3-dressing-drafts,m3-construct-drafts,property-manager,property-manager-construct}.ts` so ZERO runtime `@sjcad/kernel` root barrel imports remain in main-thread UI code outside frozen `packages/app/src/sketch/**`.
- **Single-Side Worker Import Guard Extended:** `packages/app/tests/m4-studio-and-heatmap.test.ts`
  - Statically fails CI if `@sjcad/assembly` is imported anywhere outside `cad.worker.ts` OR if runtime `@sjcad/kernel` root barrel is imported outside `cad.worker.ts` and frozen `src/sketch/**`.
- **Measured `P-18` Brotli `q=11` JS Deltas (Zero-Fabrication):**
  - Base `main` (`b46e7b3`): `index-*.js = 1,049,759 B` raw / `218,367 B` Br; `cad.worker-*.js = 178,805 B` Br; `occt-wasm-*.js = 20,894 B` Br -> **App JS total = `418,066 B` (`0.418 MB`)** (R7 pre-seam `75c216b` was `420,952 B`).
  - Post-Step-1 (BEFORE adding Wave 4 UI): `index-*.js = 960,007 B` raw (**`-89,752 B` raw**) / `203,347 B` Br (**`-15,020 B` Br**); `cad.worker-*.js = 179,253 B` Br; `occt-wasm-*.js = 20,894 B` Br -> **App JS total = `403,494 B` (`0.403 MB`, `-14,572 B` vs `b46e7b3`, `-17,458 B` vs R7 `75c216b`, `96.5 KB` headroom)**; verified `validateAndNormalizeDocumentState`, `evaluateParameterTable`, `getValidFeatureReorderRange`, `occt-wasm`, and `DocumentSession` are 100% absent from `index-*.js`.
  - Final Wave 4 Track C build (ALL `M3.4c` + `M4.1` + `M4.4` + `M5.1` included): `index-*.js = 1,031,326 B` raw / **`216,241 B` Br** (still smaller than `main`!), `cad.worker-*.js = 193,554 B` Br, `occt-wasm-*.js = 20,894 B` Br -> **App JS total = `430,689 B` (`0.431 MB` / `0.500 MB` limit — `69.3 KB` headroom!)**; Kernel WASM = `4,738,664 B` (`4.739 MB`).

### Step 2 — `M3.4c` 6 Solid Feature PropertyManagers
- Created `packages/app/src/ui/m34c-drafts.ts` and `packages/app/src/ui/property-manager-m34c.ts`.
- Wired `hole` (`simple`/`counterbore`/`countersink`, ISO `M3`–`M12` tap/clearance presets, `OR-04` Bridgeport DRO readout with zero G-code tokens), `draft` (3D viewport face picking + `1.5°`/`2.0°`/`3.0°` investment/die/sand casting presets), `rib`, `splitBody`, `scaleBody` (`uniform` & `nonUniform`), and `moveCopyBody` (`translate` & `rotate`) into `packages/app/src/ui/{state,property-manager,ribbon}.ts`, `packages/app/src/main.ts`, and `packages/app/src/styles.css`.
- Appended `SOLID TOOLS (M3.4c)` + `SURFACE & M5.1` (`Surface QA`) off-right-edge after `HISTORY` in `ribbon-panel-solid` without modifying `01`–`07` goldens.

### Step 3 — `M4.1` 5 `U-02` Surface Analysis Overlays + NURBS Surface Presets
- Created `packages/app/src/viewport/surface-analysis-overlay.ts` (`SurfaceAnalysisOverlayController`, `zebraIntensityToRgb`, `divergingScalarToRgb`, `draftZoneToRgb`, full GPU disposal) and `packages/app/src/ui/surface-analysis-panel.ts` (`SurfaceAnalysisPanel`).
- Added off-thread `PREVIEW_NURBS_SURFACE` (Gordon `NetworkSrf`, `Lofted`, `Ruled`) and `RUN_SURFACE_ANALYSIS` (`zebra`, `curvature`, `comb`, `draft` `OR-03` w/ pull arrow & undercut markers/badge, `deviation`) RPCs in `cad.worker.ts` with `finally`-guarded `P-13 = 0` shape cleanup and zero-copy `Transferable` typed arrays.

### Step 4 — `M4.4` HPGL/PLT Plotter & Multi-Die Batch Validation
- Extended `EXPORT_TIER1_2D` (`format: 'hpgl'`, `40 plu/mm`, `drag`/`tangential`/`none` knife kinematics, `parseHpgl` back-plot verification) and added `VALIDATE_CLICKER_DIE_BATCH` (`validateClickerDieBatch`, preserving strict `unknown_factor` Zero-Fabrication and optional bed `0°`/`90°` envelope checks).
- Exposed via an expandable `HPGL / Batch ▸` section inside `StudioDrawer -> Tier-1 Export` (`studio-drawer.ts`) so `07-05.png` remains pixel-identical (`0.0009%` / `8 px`).

### Step 5 — `M5.1` `THREE.InstancedMesh` Viewport Renderer & Real 500-Part `A-03`/`P-10`
- Created `packages/app/src/viewport/assembly-renderer.ts` (`AssemblyViewportRenderer`, `affineMatrix3x4ToThreeMatrix4`, `tessellatedMeshToBufferGeometry`, per-instance highlighting, raycast picking, disposal).
- Wired `BUILD_INSTANCED_PREVIEW` RPC (`5` real OCCT prototypes × `500` `SE(3)` instances, `P-13 = 0`) into `CadViewport` and `SurfaceAnalysisPanel`.
- Upgraded `packages/app/perf/run-browser-perf.ts` and `packages/app/perf/viewport-bench.ts` (`mode=p10`) to generate 5 real OCCT-tessellated prototypes (`>= 10,000` tris each -> `39,796,000` triangles across 500 `SE(3)` placements via `AssemblyViewportRenderer`, `P-13 = 0` leaks, served via `page.route('**/p10-occt-prototypes.bin', ...)`).

### Step 6 — Tests & Mandatory ADR `013` Layer 2 Script `08`
- Created `packages/app/tests/m4-ui-2.test.ts` (`6` unit tests), updated `packages/app/tests/worker-protocol.test.ts`, created `packages/app/e2e/m4-ui-2.spec.ts` (`3` E2E specs), and created Layer 2 script `packages/app/handson/scripts/08-m34c-surface-hpgl-instanced.handson.ts` + `docs/handson/scripts/08-m34c-surface-hpgl-instanced.md` + `docs/handson/goldens/08-m34c-surface-hpgl-instanced/08-01..05.png` + `docs/handson/reports/2026-11-26-wave-4-track-c-b613b49.md`.

## 2. Verification Gate Results (`@verifier` / ADR 009 & ADR 013)
- **Layer 1 (`npm run verify` components — Mandatory Headless Gate):**
  - `npm run typecheck`: `PASS` (`7/7` packages, `18/18` tsconfigs)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings)
  - `npm run test:unit`: `PASS` (all 6 headless packages + `@sjcad/app` `12/12` files / `151/151` tests; `0` failed, `0` skipped)
  - `npm run build` + `npm run check:bundle`: `PASS` (App JS `430,689 B` = `0.431 MB <= 0.500 MB`; Kernel WASM `4,738,664 B` = `4.739 MB <= 5.000 MB`)
  - `npm run test:e2e`: `PASS` (`18/18` passed: `15/15` existing including `E-03` 50 killed-tab crash recovery + `3/3` new `e2e/m4-ui-2.spec.ts`; `0` console/page/WebGL errors)
  - Desktop Browser GPU Perf (`node packages/app/perf/run-browser-perf.ts --no-write --skip-e02`, RTX 3060 / Chromium 159):
    - `P-01`: `211.6 ms` `[PASS]`
    - `P-02`: `84.5 ms` `[PASS]`
    - `P-09`: `2606.39 FPS` (`1,006,000` tris) `[PASS]`
    - `P-10` & `A-03`: **`91.35 FPS`** (`real 500-part OCCT instanced assembly (M5.1; 5 OCCT prototypes, 39,796,000 tris)`, `P-13 = 0` leaks) `[PASS]`
    - `P-11`: `0.8 ms` `[PASS]`
    - `P-17`: `0` long tasks (`> 50 ms`) across 5 Worker-op cycles `[PASS]`
  - WASM Handle Leak Check (`getActiveShapeCount() === 0`): `PASS` (`P-13 = 0` across NURBS preview, all 5 surface analysis modes, 500-part instanced preview, and real OCCT `p10` prototype builder).
- **Layer 2 (ADR `013` Hands-On Visual Verification — Desktop Headed Chromium `1280×720`, `slowMo=250 ms`):**
  - Static Zero-Hook Guard: `PASS` (`8` script files audited, `0` forbidden hooks)
  - Negative Control (`npm run test:handson:prove-failure -- --script=08`): **`5/5 PROVED_FAIL`** (`3.47%`–`8.26%`, all `>> 0.5%`, `webgl=OK (0)`)
  - Full Regression (`01`–`08`): **`42/42 PASS`** (`01`–`07` goldens 100% untouched & byte-identical; `08-01..05` `0.0000%` after primary-model full-size inspection)
  - Report: `docs/handson/reports/2026-11-26-wave-4-track-c-b613b49.md`
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pending Wave 4 Coordinator merge/PR creation (per Wave Mode rules, builder does not push or open PRs).

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **ADRs Followed:** ADR `009`, ADR `011`, ADR `012`, ADR `013`, ADR `014`.
- **`P-18` Brotli Reality Note:** Removing 100% of main-thread `@sjcad/kernel` root-barrel duplication outside frozen `src/sketch/**` reclaimed `89,752 B` raw minified JS -> `15,020 B` Brotli `q=11` (`-14,572 B` net App JS vs `b46e7b3`, `-17,458 B` vs R7 `75c216b`), rather than the R7 §6 rough estimate of `25–45 KB`. Because `src/sketch/**` was frozen in Wave 4, further Brotli savings (if ever needed in Wave 5) could come from migrating `src/sketch/**` off `@sjcad/kernel` root barrel or code-splitting Three.js OrbitControls/studio views. With all of `M4-UI-2` added, final App JS Brotli is `0.431 MB` (`69.3 KB` below the `0.500 MB` hard gate).
- **Disjoint File Ownership Audit:** `git diff --name-only main..HEAD` touches ONLY Track C's owned allowlist in `WAVE-4-MANIFEST.md` §3. Zero edits to `packages/app/src/sketch/**`, `vite*.ts`, `pwa-sw-plugin.ts`, `package*.json`, `docs/handson/goldens/01-*`..`07-*`, headless packages, or Coordinator-only shared state docs.

## 4. Remaining Work
- None for Track C (`M4-UI-2`). Ready for independent `@verifier` audit and Wave 4 Merge 2.

## 5. Recommendations for `@planner` / Wave 4 Coordinator
- After Merge 2 (Track C) lands on `main`, re-run `npm run bench:browser -- --no-write` or update `SCORECARD.md` on `main` to record the upgraded real 500-part OCCT `A-03`/`P-10 = 91.35 FPS` (`39.8M` tris) and `P-18` App JS = `0.431 MB`.
- In Wave 5 (`M5.2` / `M5.1` Assembly Workbench UI), connect `AssemblyViewportRenderer` directly to Track B's `@sjcad/assembly` `AssemblyDag` + `XCAF` STEP AP242 import/export once both Track B and Track C are unified on `main`.
