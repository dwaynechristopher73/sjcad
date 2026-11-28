# Session Handoff Report — Wave 8 Phase 8B Track C (`W8-UI-CAM`)

- **Date:** `2026-11-28`
- **Role / Track:** `washington-track-c` (`@continental-builder`) — Wave 8 Phase 8B Track C (`W8-UI-CAM`)
- **Branch:** `feat/wave-8-track-c` (rebased cleanly onto `main` `2aa85a2`, PR #81 `chore/wave-8a-barrel`, zero conflicts)
- **Code Commit:** `f4111f6` (`feat(w8-ui): add live Multi-Axis CAM Workbench (M7.1+M7.2+M7.3), <=5-draw-call overlay, Valve 2 1B+ & Script 12`)
- **Status:** **`COMPLETE (READY FOR DUAL @jay + @hamilton BRIEF H4 SIGN-OFF)`**

---

## 1. Summary of Implemented Scope

1. **Off-Thread Live `M7.1 + M7.2 + M7.3` Worker RPCs (`packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`):**
   - Added typed RPCs (`GENERATE_CAM_TOOLPATH`, `RUN_CAM_SIMULATION`, `POST_PROCESS_CAM_PROGRAM`, `CLEAR_CAM_OVERLAY`) returning zero-copy `Transferable` `Float32Array`/`Uint32Array` payloads (`CamToolpathOverlayPayload`, `CamStockPreviewPayload`, `collisionPoints`).
   - Wired live `2d-contour` (`C-03` analytic arcs), `2d-adaptive` (`C-06`), `3d-parallel` (`C-02` hybrid surface drop-cutter), `3plus2-positional` (`M7.2` tilted workplane), and `5-axis-swarf` (`M7.2` tilted cone rulings, `maxAxisStepDeg <= 1.0°`, `rtcp`), with strict `try { ... } finally { ... }` OCCT shape cleanup (`P-13 = 0`) and cleanup on `INIT`/`CLEAR_CAM_OVERLAY`/`DISPOSE`.
   - Wired live `ZMapSimulator` (`<= 128×128 <= 256×256` preview mesh, `C-05` gouge verification) and `TriDexelSimulator` (`<= 96×96 <= 128×128` preview mesh, `<= 64 MiB` auto-clamp) + `HolderCollisionDetector` (optional seeded fixture keep-out clamp demo catching `C-08` collisions).
   - Wired live `postProcessCamProgram` + independent `backPlotAndVerifyPostOutput` (`C-07`) across all 8 dialects in strict `OR-08` order, propagating `CamValidationError` codes (`[UNSUPPORTED_DIALECT_FEATURE]`, etc.) cleanly into UI alerts without crashing.
   - Strictly excluded all banned benchmark monoliths (`buildWavyFreeformMesh`, `runC09ParallelFinishBenchmark`, `benchmarks/multiaxis-benchmarks.ts`); applied Valve 1 (`M7.1-CORE-SUBSET` named imports + 5-tool UI subset matching `STARTER_SHOP_TOOL_LIBRARY` specs 1:1) and authorized Valve 2 (`Lever 1B+`: pure-TS `createPlanePreviewGeometry` and `createCylinderPreviewGeometry` in `preview-geometry.ts` replacing `PlaneGeometry`/`CylinderGeometry`/`ConeGeometry` across `reference-geometry.ts`, `datum-renderer.ts`, `viewport.ts`).

2. **Lean `<= 5`-Draw-Call 3D Viewport Overlay (`packages/app/src/viewport/cam-overlay.ts`, `160 LOC` & `viewport.ts`):**
   - Zero `@sjcad/*` runtime imports; zero new Three.js classes (`THREE.LineSegments` for rapids `#fbbf24`, cuts `#38bdf8`, 5-axis quills `#4ade80`; `THREE.Points` for collisions `#f87171`; translucent `THREE.Mesh` for stock preview -> strictly `<= 5` draw calls, `P-17 = 0`, deterministic `.dispose()`).

3. **Hidden-by-Default 3-Tab `CamPanel` (`packages/app/src/ui/cam-panel.ts`, `356 LOC`, `ribbon.ts`, `main.ts`, `styles.css`):**
   - Zero-drift ribbon entry: `open-cam-panel-btn` inside `ribbon-panel-inspect` wrapped in `.ribbon-group-cam-overflow { position: absolute; left: 1120px; top: 280px; height: 60px; border-right: none; padding-right: 0; }`.
   - Tab 1 `Setup & Toolpaths`, Tab 2 `Sim & Collision`, Tab 3 `Post & Back-Plot` (all 8 dialects in strict `OR-08` order: Haas NGC #1, LinuxCNC/PathPilot #2, GRBL..HPGL, amber `OR-08 reference-default (TODO-OWNER CNC)` & material badges, `C-07` back-plot PASS + `6/6` safety badge, scrollable G-code `<pre>` preview, file download).

4. **Verification, Metrology & Layer 2 Visual Proof:**
   - **TypeScript (`npm run typecheck`):** `7/7` packages PASS (`0` errors).
   - **ESLint (`npm run lint`):** `7/7` packages PASS (`0` errors, `0` warnings).
   - **Vitest (`npm run test:unit`):** **`689/689` PASS across `130` files** (`@sjcad/kernel` `52/289`, `@sjcad/interchange` `18/55`, `@sjcad/leather` `13/48`, `@sjcad/horology` `14/48`, `@sjcad/assembly` `8/29`, `@sjcad/cam` `8/42`, `@sjcad/app` `17/178` incl. `w8-ui.test.ts` `6/6`, `worker-protocol.test.ts` `5/5`, and untouched `m4-studio-and-heatmap.test.ts` `8/8` 6-package Single-Side Worker Guard).
   - **`P-18` Static Brotli `q=11` (`node scripts/check-bundle-size.mjs`):**
     - `cad.worker-zaW3jiA1.js`: `raw = 1,209,217 B`, `brotli = 283,070 B`
     - `index-P_Mg4EOc.js`: `raw = 878,645 B`, `brotli = 189,863 B`
     - `occt-wasm-CDrcLAa-.js`: `raw = 71,526 B`, `brotli = 22,950 B`
     - **App JS Total:** **`495,883 B <= 496,000 B`** (`4,117 B` safety margin below immutable `500,000 B`, strictly **`3` `.js` assets**)
     - **Kernel WASM Total:** **`4,620,162 B`** (`0` WASM rebuild)
     - **`dist/sw.js`:** **`2,315 B < 5,000 B`**
   - **Playwright E2E (`npm run test:e2e`):** **`27/27` PASS** (including `E-01` offline, `E-03` 50 killed-tab recovery, `E-05`, and `w8-ui.spec.ts` verifying 2D contour `C-03` arcs, Z-Map `0` gouges, Tri-Dexel + BVH seeded fixture collision `C-08`, Haas NGC #1 & LinuxCNC #2 `C-07` PASS + `.nc` download parity, and 5-axis swarf -> GRBL & HPGL `UNSUPPORTED_DIALECT_FEATURE` traps).
   - **Layer 2 Hands-On (`12-w8-cam-workbench`):**
     - `npm run test:handson:prove-failure -- --script=12`: **`4/4 PROVED_FAIL`** (`3.5551%`–`8.3135%`, `0` `window.__*` hooks).
     - All `4/4` full-size PNGs inspected on the primary model (`12-01`..`12-04`: `24` analytic arcs, `659.7 KB / 64.00 MB` RAM, `C-05 gouges: 0`, `112` seeded fixture hits, `C-07 BACK-PLOT PASS` `tipErr = 1.78e-15 mm`, `arcErr = 8.88e-16 mm`, `safety 6/6 OK`, clean viewport restore).
     - Full `npm run test:handson`: **`58/58 PASS`** across `01`–`12` (`01`–`11` goldens **100% untouched & byte-identical**, `12-01..04` **`0.0000%` / `0 px`**, `0` console/page/WebGL errors).
   - **Report:** [2026-11-28-wave-8-track-c-f4111f6.md](../../handson/reports/2026-11-28-wave-8-track-c-f4111f6.md).

---

## 2. Owned Allowlist & Clean Tree Verification

- Zero forbidden files modified (`packages/cam/**`, `packages/kernel/**`, `three-browser-vite-plugin.ts`, `{assembly,machinery,horology}-panel.ts`, `docs/handson/goldens/01-*`..`11-*`, `CURRENT-STATE.md`, `SCORECARD.md`, `NEXT-CHAT.md`, `INBOX.md` all untouched).
- Note: `packages/app/tests/worker-protocol.test.ts` received the mandatory additive 4-case exhaustive switch update matching `W5-UI`/`W6-UI`/`W7-UI` precedent.
- Ready for `@coordinator` -> Dual `@jay` (`CERTIFIED PASS`) + `@hamilton` (Brief `H4` `METROLOGY & CONVERSION CERTIFIED PASS`) verification and PR push.
