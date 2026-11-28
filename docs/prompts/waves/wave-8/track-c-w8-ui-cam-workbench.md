# Wave 8 Phase 8B — Track C (`W8-UI-CAM`): Live Full-Stack Multi-Axis CAM Workbench (`M7.1 + M7.2 + M7.3`), `<= 5`-Draw-Call Viewport Overlay & Layer 2 Script `12` (`P-18 <= 496,000 B`)

## Context
Read these repository files before writing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter: canonical `mm`, off-thread Web Worker, strict headless separation, zero weakened `P-18` caps)*
- `docs/architecture/OWNER-INPUTS.md` *(§2 & §7 `OR-08`: Haas NGC #1 & LinuxCNC/PathPilot #2 first, tagged `reference-default` / `TODO-OWNER`)*
- `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/013-test-strength-gates.md` *(§6 Layer 2 `Q-05`: `0` `window.__*` hooks, blank-draw `PROVED_FAIL`, primary-model full-size PNG inspection)*, `docs/decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md` *(§2 Track C & §3 `P-18 <= 496,000 B` + fallback valves)*
- `docs/research/R11-m7-2-5axis-m7-3-posts-and-w8-ui-cam.md` *(§3.4 exact `CamToolpathOverlayPayload` & `CamStockPreviewPayload` Transferable contracts, §4.3 exact `.ribbon-group-cam-overflow` CSS at `left: 1120px; top: 280px; height: 60px;`, 3-tab `CamPanel`, `cam-overlay.ts`, and 4-step Script `12` plan)*
- `docs/analysis/A4-wave-8-p18-ceiling-5axis-memory-and-post-safety.md` *(§2.2 exact monolith bans — NEVER import `buildWavyFreeformMesh`, `runC09ParallelFinishBenchmark`, or `benchmarks/multiaxis-benchmarks.ts` into `cad.worker.ts`!, §2.4 **`P-18 <= 496,000 B` hard cap** & zero-risk fallback valves `M7.1-CORE-SUBSET` & `1B+`, §3.1 `<= 256×256` Z-Map / `<= 128×128` Tri-Dexel preview cap, §5.4 Track C Brief `H4` gate)*
- `docs/prompts/waves/wave-8/WAVE-8-MANIFEST.md`
- Verified already-merged `main` seams (post Pre-Wave 8 Seam Prep + Phase 8A Track A & Track B + Coordinator barrel wire):
  - **Worker-Only Live `M7.1 + M7.2 + M7.3` (`@sjcad/cam` strictly inside `packages/app/src/worker/cad.worker.ts`):**
    - `M7.1`: `STARTER_SHOP_TOOL_LIBRARY`, `DEFAULT_MATERIAL_PRESETS`, `DEFAULT_CNC_ENVELOPE_MM`, `DEFAULT_WCS_G54`, `computeMaterialFeedsAndSpeeds`, `assembleCamProgram`, `computeToolpathMetrics`, `generate2DContourToolpath`, `generate2DPocketToolpath`, `generate2DAdaptiveToolpath`, `generateDrillCycleToolpath`, `createHybridSurfaceModelFromBRep`, `generate3DParallelToolpath`, `createZMapSimulator`, `buildZMapPreviewMesh` *(and optionally other interactive `M7.1` ops if within `<= 496,000 B` — **NEVER** `buildWavyFreeformMesh` or `runC09ParallelFinishBenchmark`!)*
    - `M7.2`: `solveInverseKinematics`, `decomposeTiltedWorkplane`, `subdivideAndSolveFiveAxisMoves`, `generateIndexed4AxisOperation`, `generateTiltedWorkplane3Plus2Operation`, `generate5AxisSwarfToolpath`, `generate5AxisSurfaceToolpath`, `TriDexelSimulator`, `HolderCollisionDetector` *(**NEVER** `benchmarks/multiaxis-benchmarks.ts`!)*
    - `M7.3`: `POST_DIALECT_ORDER`, `postProcessCamProgram`, `backPlotAndVerifyPostOutput`
  - **Existing App Seams:** `packages/app/src/ui/panel-helpers.ts`, `packages/app/src/ui/ribbon.ts`, `packages/app/src/styles.css` (`lines 3531–3540`), `packages/app/src/viewport/viewport.ts` (`lines 468–469, 554–555, 2684–2740, 2843–2846`), `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`, `packages/app/src/main.ts`, `packages/app/tests/m4-studio-and-heatmap.test.ts` *(6-package Single-Side Worker Guard)*, and `packages/app/handson/scripts/11-w7-horology-workbench.handson.ts`.

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-8-track-c` (branched off updated post-Phase-8A-barrel `main`, `workspace: "share"`).
- **Slice Class:** **`UI-touching`** (sole owner of `packages/app/**` and `docs/handson/**` in Wave 8; mandatory ADR `009`/`013` Layer 2 hands-on visual QA).
- **Context Budget:** Target `55–64%` context; hard stop & clean WIP handoff at `70%` (`W8-UI-a`/`W8-UI-b` checkpoint valve below).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/app/src/ui/cam-panel.ts` *(new, target `<= 650 LOC`)*
  - `packages/app/src/viewport/cam-overlay.ts` *(new, target `<= 180 LOC`)*
  - `packages/app/src/viewport/viewport.ts` *(minimal additive `CamOverlayController` attach/set/clear/dispose wiring only)*
  - `packages/app/src/ui/ribbon.ts`
  - `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`
  - `packages/app/src/main.ts`
  - `packages/app/src/styles.css`
  - `packages/app/tests/w8-ui.test.ts` *(new; never weaken `m4-studio-and-heatmap.test.ts`!)*
  - `packages/app/e2e/w8-ui.spec.ts` *(new)*
  - `packages/app/handson/scripts/12-w8-cam-workbench.handson.ts` *(new)*
  - `docs/handson/scripts/12-w8-cam-workbench.md` *(new)*
  - `docs/handson/goldens/12-w8-cam-workbench/**` *(new)*
  - `docs/handson/reports/<YYYY-MM-DD>-wave-8-track-c-<commit>.md`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-8-track-c.md`
  - *(Conditional Valve 2 ONLY if `P-18 > 496,000 B` after Valve 1: `packages/app/src/viewport/{reference-geometry,datum-renderer,preview-geometry}.ts` for Lever `1B+`)*
- **Forbidden Shared Files (do not modify):**
  - `packages/app/src/ui/{assembly-panel,machinery-panel,horology-panel}.ts`
  - `packages/app/{package.json,tsconfig*.json,vite.config.ts,vite.perf.config.ts,occt-wasm-vite-plugin.ts,three-browser-vite-plugin.ts,pwa-sw-plugin.ts,playwright.config.ts}`, `packages/app/perf/**`, `packages/app/handson/harness.ts`
  - `docs/handson/goldens/01-*/**` through `docs/handson/goldens/11-*/**` *(all `54` locked desktop baselines MUST remain `100%` byte-identical!)*
  - `packages/{kernel,assembly,interchange,leather,horology,cam}/**`
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/**`, `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `wasm/**`, root `package.json`, `package-lock.json`, `scripts/check-bundle-size.mjs`, `eslint.config.mjs`, `.github/**`

### Architectural Guards (Non-Negotiable)
1. **`P-18 <= 496,000 B` Hard App JS Cap & Monolith Bans:** Pre-Wave 8 Seam Prep resets App JS to `<= 456,000 B` across strictly `3` `.js` assets. Track C MUST close **`<= 496,000 B`** (`>= 4,000 B` margin below immutable `500,000 B`, strictly `3` `.js` assets, `dist/sw.js < 5,000 B`). **Never** import `buildWavyFreeformMesh`, `runC09ParallelFinishBenchmark`, or `packages/cam/src/benchmarks/multiaxis-benchmarks.ts` into `cad.worker.ts`. If the build ever measures `> 496,000 B`, apply **Valve 1 (`M7.1-CORE-SUBSET`, `-3,896 B`)** first (narrowing `cad.worker.ts` `M7.1` imports to `tool-library`, `cam-ir`, `2D Contour/Pocket/Adaptive/Drill`, `3D Parallel`, `Z-Map`), and only if still `> 496,000 B` trigger **Valve 2 (Lever `1B+`, `~-600 to -1,100 B`)**.
2. **6-Package Single-Side Worker Guard:** Zero runtime imports from `@sjcad/{leather,interchange,assembly,horology,cam}` or `@sjcad/kernel` root barrel outside `packages/app/src/worker/cad.worker.ts`. `cam-panel.ts`, `cam-overlay.ts`, and `protocol.ts` use `import type` only.
3. **`01`–`11` Golden Byte-Identity (`0.0000%` Drift):** Place `open-cam-panel-btn` inside `ribbon-panel-inspect` wrapped in **`.ribbon-group-cam-overflow { position: absolute; left: 1120px; top: 280px; height: 60px; border-right: none; padding-right: 0; }`** (`36 px` below `horology-overflow` `184..244 px`, without widening `scrollWidth` past `assembly-overflow` `left: 1320px`).

---

## Goal
Based on the architecture, bundle caps, and ownership boundaries above, deliver the live full-stack `W8-UI-CAM` Multi-Axis CAM Workbench inside `@sjcad/app` consuming merged `M7.1 + M7.2 + M7.3` off-thread in `cad.worker.ts` with zero placeholder tabs: ship the compact 3-tab hidden-by-default `CamPanel` (`Setup & Toolpaths`, `Sim & Collision`, `Post & Back-Plot`), the `<= 5`-draw-call `cam-overlay.ts` viewport renderer (`Transferable` `Float32Array`, `P-17 = 0`), and 4-step Layer 2 Script `12-w8-cam-workbench` (`4/4 PROVED_FAIL`, **`58/58 PASS`** across `01`–`12` with `01`–`11` `0.0000%` byte-identical) while strictly holding **`P-18 <= 496,000 B`**, `E-01`/`E-03`/`E-05`, `P-13 = 0`, and Dual `@jay` + `@hamilton` Brief `H4` certification.

## Technical Specification

1. **Off-Thread Multi-Axis CAM Worker RPCs (`packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`):**
   - Add typed RPCs (keeping `cad.worker.ts` CAM handlers concise, `~300–350 LOC`, strictly excluding banned benchmark monoliths):
     - `GENERATE_CAM_TOOLPATH` -> `CAM_TOOLPATH_GENERATED` (executes live `2d-contour`, `2d-adaptive`, `3d-parallel`, `3plus2-positional`, or `5-axis-swarf` over active document geometry or compact default machining part, stores active `CamProgram` in worker memory, and returns metrics + `Transferable` `CamToolpathOverlayPayload` [`rapidSegments`, `cutSegments`, `axisTickSegments`, `boundingBox`]).
     - `RUN_CAM_SIMULATION` -> `CAM_SIMULATION_COMPLETE` (runs `ZMapSimulator` for 2.5D/3-axis or `TriDexelSimulator` + `HolderCollisionDetector` for 5-axis, with optional seeded fixture keep-out clamp box toggle, returning `gougeCount`, `collisionCount`, `memoryBytes`, `wasAutoClamped`, `Transferable` `collisionPoints`, and optional downsampled `Transferable` `CamStockPreviewPayload` [`<= 256×256` Z-Map or `<= 128×128` Tri-Dexel]).
     - `POST_PROCESS_CAM_PROGRAM` -> `CAM_POST_PROCESSED` (runs `postProcessCamProgram` + `backPlotAndVerifyPostOutput` for any of the 8 dialects in `OR-08` priority order, returning exact machine code, `fileExtension`, `sourceTag`, `or08OwnerNote`, and `BackPlotVerificationReport`).
     - `CLEAR_CAM_OVERLAY` -> `CAM_OVERLAY_CLEARED` (clears worker CAM state cleanly; dispose all temporary WASM shapes on every call & on `DISPOSE` so `P-13 = 0`).

2. **Lean `<= 5`-Draw-Call Viewport Overlay (`packages/app/src/viewport/cam-overlay.ts <= 180 LOC` & `viewport.ts`):**
   - Implement `CamOverlayController` using strictly existing Three.js classes (`THREE.Group`, `THREE.BufferGeometry`, `THREE.LineSegments`, `THREE.LineBasicMaterial`, `THREE.Points`, `THREE.PointsMaterial`, `THREE.Mesh`, `THREE.MeshStandardMaterial` — **`0` new Three.js classes!**):
     - Rapid moves (`#fbbf24` amber `LineSegments`), cutting moves (`#38bdf8` cyan `LineSegments`), 5-axis tool-axis quills (`#4ade80` emerald `LineSegments`), collision markers (`#f87171` crimson `Points`), and optional translucent steel-blue stock preview (`Mesh`) -> **at most `5` WebGL draw calls total** regardless of move count (`P-17 = 0`), with strict `geometry.dispose()`/`material.dispose()` on update/clear/dispose.
   - Wire minimal additive `setCamToolpathOverlay`, `setCamStockPreview`, `clearCamOverlay`, and scene add/dispose hooks in `packages/app/src/viewport/viewport.ts` (matching `SurfaceAnalysisOverlayController`).

3. **Hidden-by-Default 3-Tab `CamPanel` (`packages/app/src/ui/cam-panel.ts <= 650 LOC`, `ribbon.ts`, `main.ts`, `styles.css`):**
   - Wire `open-cam-panel-btn` inside `ribbon-panel-inspect` wrapped in `.ribbon-group-cam-overflow { position: absolute; left: 1120px; top: 280px; height: 60px; border-right: none; padding-right: 0; }`.
   - Reuse `panel-helpers.ts` (`createDrawerHeader`, `createSelectField`, `createNumberField`, `createTabStrip`, `formatByteCount`) for drawer (`testId: 'cam-panel'`, `hidden = true` at boot) with 3 live tabs:
     - **Tab 1 — `Setup & Toolpaths` (`cam-tab-toolpaths`):** Starter tool select, material preset (`Al 6061-T6`, `Brass C36000`, `304/316L Stainless` w/ amber `reference-default` badge), strategy select (`2D Contour C-03`, `2D Adaptive C-06`, `3D Parallel C-02`, `3+2 Indexed`, `5-Axis Swarf`), WCS (`G54`–`G59`), stepdown/stepover/engagement inputs, `Generate Toolpath` button, live metrics (`moves`, `analytic arcs`, `cut length`, `est. time`, `max axis step`).
     - **Tab 2 — `Sim & Collision` (`cam-tab-sim`):** Engine select (`Z-Map 2.5D/3-Axis`, `Tri-Dexel + BVH 5-Axis`), pitch input w/ live auto-clamped RAM badge (`<= 64 MiB`), optional seeded fixture keep-out clamp toggle (`C-08` demo), `Run Stock & Collision Sim` button, live `gougeCount` (`C-05`), `collisionCount` (`C-08`), and 3D stock preview mesh toggle.
     - **Tab 3 — `Post & Back-Plot` (`cam-tab-post`):** All 8 dialects strictly in `OR-08` order (`Haas NGC [Owner Class Default]`, `LinuxCNC / PathPilot [Owner Class Default]`, `GRBL 3-Axis`, `Mach3/4`, `Fanuc`, `Siemens Sinumerik`, `Heidenhain TNC`, `HPGL/PLT`), prominent amber `OR-08 reference-default (TODO-OWNER CNC)` badge, `Post-Process & Back-Plot` button, live `C-07` tip/axis error & safety-check badges, scrollable G-code `<pre>` preview, and `.nc`/`.ngc`/`.tap`/`.mpf`/`.h`/`.plt` download trigger.

4. **Automated Unit, E2E & ADR `013` Layer 2 Visual Verification (`Q-05`, `E-05`, `P-18`):**
   - **Unit (`packages/app/tests/w8-ui.test.ts`):** Pure-Node tests for `CamPanel` formatting/badge helpers, `OR-08` dialect ordering (`haas-ngc` #1, `linuxcnc-pathpilot` #2), `CamOverlayController` draw-call cap (`<= 5`) & buffer validation, and verifying `m4-studio-and-heatmap.test.ts` 6-package guard + static grep confirming `0` references to banned benchmark monoliths in `cad.worker.ts`.
   - **Playwright E2E (`packages/app/e2e/w8-ui.spec.ts`):** Fast `0.50 mm` pitch E2E (`< 45 s` CI) verifying 2.5D Contour/Adaptive generation (`analyticArcCount > 0`), Z-Map/Tri-Dexel sim (`0` gouges + seeded fixture collision catch), Haas NGC #1 & LinuxCNC #2 post-processing + `C-07` back-plot PASS + `OR-08` badge, and clean clear/close (`E-05` `0` console/page/WebGL errors).
   - **ADR `013` Layer 2 Script (`12-w8-cam-workbench`):** Author `docs/handson/scripts/12-w8-cam-workbench.md` & `packages/app/handson/scripts/12-w8-cam-workbench.handson.ts` (`4` real pointer/keyboard steps per `R11` §4.3: `12-01` open CAM panel from `INSPECT` vertical overflow & generate 2.5D toolpath overlay + `analyticArcCount > 0`; `12-02` run Sim & Collision with stock preview + seeded fixture collision marker; `12-03` post-process Haas NGC #1 & verify LinuxCNC #2 + `C-07` back-plot PASS + G-code preview; `12-04` clear overlay & close panel cleanly; `0` `window.__*` hooks). Run `--prove-failure --script=12` (`4/4 PROVED_FAIL`), inspect all `4/4` full-size PNGs on the primary model, commit approved goldens under `docs/handson/goldens/12-w8-cam-workbench/`, pass full `01`–`12` regression (**`58/58 PASS`**, `01`–`11` `0.0000%` byte-identical!), and commit `docs/handson/reports/<YYYY-MM-DD>-wave-8-track-c-<commit>.md`.

## Non-Goals
- Do not modify `packages/cam/**`, `packages/kernel/**`, `three-browser-vite-plugin.ts`, `assembly-panel.ts`, `machinery-panel.ts`, `horology-panel.ts`, or `docs/handson/goldens/01-*`..`11-*`.
- Do not weaken `P-18` limits (`500,000 B` immutable, `<= 496,000 B` hard Track C gate) or import banned benchmark helpers into `cad.worker.ts`.

## Verification Protocol, 70% Checkpoint Valve & Dual Build-Gate Sign-Off
```bash
npm run verify
node scripts/check-bundle-size.mjs
npm run test:handson:prove-failure -- --script=12
npm run test:handson
git diff --name-only main..HEAD
```
- **70% Hard Handoff Ceiling (`W8-UI-a`/`W8-UI-b` Valve):** If approaching `~65–70%` context, land and verify `W8-UI-a` (Worker RPCs + `cam-overlay.ts` + `viewport.ts` hook + `CamPanel` Tabs 1–3 + `w8-ui.test.ts` + `npm run verify` & `check-bundle-size <= 496,000 B` green on `feat/wave-8-track-c`), write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-8-track-c.md` (`STATUS: CHECKPOINTED (W8-UI-a)`), and exit cleanly for a fresh `W8-UI-b` turn (`w8-ui.spec.ts` + Script `12` `4/4 PROVED_FAIL` + `58/58` visual approval).

**Mandatory Dual Merge Gate (ADR `018` §4):** PR may NOT merge without **BOTH**:
1. **`@jay` (`jay-verifier`):** `CERTIFIED PASS` (3-layer QA, allowlist, `npm run verify`, `P-18 <= 496,000 B` across strictly `3` `.js` assets, `dist/sw.js < 5,000 B`, `58/58` Layer 2 `01`–`12` with `01`–`11` `0.0000%` diff, CI `coverage < 7m30s` & `verify < 20m`), **AND**
2. **`@hamilton` (`hamilton-analyst`):** Brief `H4` **`METROLOGY & CONVERSION CERTIFIED PASS`** (`A4` §5.4: monolith-free `<= 496,000 B` bundle, `<= 5`-draw-call overlay & `<= 256×256`/`<= 128×128` preview mesh, 1:1 UI-to-worker-to-download conversion parity on `4dp` Haas/LinuxCNC/8-dialect files + `C-07` back-plot PASS + `C-05`/`C-08` readouts, `58/58` visual fidelity, `P-13 = 0`, `P-17 = 0`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/warnings/skipped, `E-01`/`E-03`/`E-05` PASS); `node scripts/check-bundle-size.mjs` reports strictly `3` `.js` assets totaling `<= 496,000 B` App JS Brotli `q=11` (`4,620,162 B` WASM, `dist/sw.js < 5,000 B`); live 3-tab `CamPanel` (`M7.1+M7.2+M7.3`, zero placeholder tabs), `<= 5`-draw-call `cam-overlay.ts`, `w8-ui.test.ts`, and `w8-ui.spec.ts` pass with `P-17 = 0` and `P-13 = 0`, certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `m4-studio-and-heatmap.test.ts` passes with `0` violations across all 6 headless packages; `cad.worker.ts` has `0` references to `buildWavyFreeformMesh`, `runC09ParallelFinishBenchmark`, or `benchmarks/multiaxis-benchmarks`; Layer 2 `npm run test:handson` passes **`58/58`** across `01`–`12` (`4/4` `12-*` blank-draw `PROVED_FAIL`, primary-model full-size inspection report committed, `01`–`11` goldens `0.0000%` byte-identical); and `git diff --name-only main..HEAD` touches exclusively Track C's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Selecting GRBL on a 5-axis/tilted-workplane program or HPGL on a 3D/5-axis program surfaces the structured `UNSUPPORTED_DIALECT_FEATURE` diagnostic cleanly in the UI without crashing; amber `OR-08 reference-default (TODO-OWNER CNC)` & material badges stay visible; oversized sim pitch requests display the auto-clamped `<= 64 MiB` badge; and invalid numeric inputs return structured non-crashing UI errors with `P-13 = 0`.
