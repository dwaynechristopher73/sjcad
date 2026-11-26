# Wave 4 — Track C (`M4-UI-2`): `P-18` JS Budget Reclamation, `M3.4c` Solid PMs, `M4.1` 5 Surface Analysis Overlays, `M4.4` HPGL/Batch UI & `M5.1` `THREE.InstancedMesh` Viewport (`A-03`/`P-10`)

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, 3 precision profiles, off-thread Web Worker, strict headless kernel separation)
- `docs/research/R7-custom-occt-wasm-and-p07.md` (§6 exact `P-18` JS Brotli sourcemap breakdown showing `151.7 KB` duplicated `@sjcad/kernel` code in `index-*.js`)
- `docs/decisions/014-custom-occt-wasm-and-wave-4-architecture.md` (ADR `014` §4 `P-18` JS reclamation strategy & §5 Wave 4 vs Wave 5 UI scope split)
- `docs/decisions/009-live-browser-and-ci-verification.md` & `docs/decisions/013-test-strength-gates.md` (§6 Layer 2 Scripted Hands-On Visual Verification, `Q-05`, zero `window.__*` hooks, blank-draw `PROVED_FAIL`, primary-model full-size PNG inspection)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (`A-03 >= 30 FPS`, `P-10 >= 30 FPS`, `P-17 = 0`, `P-18 <= 0.500 MB` JS, `E-01`, `E-05`, `Q-05`)
- `docs/prompts/waves/wave-4/WAVE-4-MANIFEST.md`
- Verified already-merged `main` APIs (zero coupling to Wave 4 Tracks A or B):
  - **Lean `@sjcad/kernel` Subpaths (from `chore/wave-4-seam-prep`):** `@sjcad/kernel/precision` (`formatLength`, `fromCanonicalMm`, `toCanonicalMm`), `@sjcad/kernel/datum`, `@sjcad/kernel/sketch-schema` (`resolveOriginPlaneFrame`), `@sjcad/kernel/parameter-types` (`PARAMETER_UNIT_SUFFIXES`), `@sjcad/kernel/sketch-modify`, `@sjcad/kernel/sketch-project-text`.
  - **`M3.4c-DOC` (`@sjcad/kernel` — types only on main thread; full evaluation inside `cad.worker.ts`):** `FeatureKind`s `'hole' | 'draft' | 'rib' | 'splitBody' | 'scaleBody' | 'moveCopyBody'`, `HoleFeatureParams`, `DraftFeatureParams`, `RibFeatureParams`, `SplitBodyFeatureParams`, `ScaleBodyFeatureParams`, `MoveCopyBodyFeatureParams`. *(Define lightweight local UI selector tables for `M3`–`M12` ISO thread names and `1.5°/2.0°/3.0°` casting draft presets in `m34c-drafts.ts` rather than runtime-importing `ISO_METRIC_THREADS` or `CASTING_DRAFT_PRESETS_RAD` from `@sjcad/kernel` root barrel!)*
  - **`M4.1` (`@sjcad/kernel`):** `createRuledSurface`, `createLoftedSurface`, `createNetworkSurface`, `offsetSurface`, `thickenSurface`, `computeZebraAnalysisOnMesh`, `computeCurvatureMap`, `computeEdgeCurvatureComb`, `computeDraftAngleMap` (`OR-03`), `computePointToSurfaceDeviation`, `computeSurfaceToSurfaceDeviation`.
  - **`M4.4` (`@sjcad/interchange`):** `exportToHpgl`, `parseHpgl`, `DEFAULT_HPGL_TOOL_SLOTS`, `validateClickerDieBatch`, `DEFAULT_CLICKER_PRESSES`.
  - **Existing App Seams:** `packages/app/src/main.ts`, `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`, `packages/app/src/ui/{ribbon,state,studio-state,studio-drawer,property-manager,property-manager-construct,m3-construct-drafts,dom}.ts`, `packages/app/src/viewport/{viewport,strain-heatmap}.ts`, `packages/app/perf/{viewport-bench,run-browser-perf}.ts`, `packages/app/tests/m4-studio-and-heatmap.test.ts`, `packages/app/handson/scripts/07-m4-studio-params-export.handson.ts`.

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-4-track-c` (inside Swarm `workspace: "share"` or `../sjcad-wave-4-track-c`).
- **Slice Class:** **`UI-touching`** (sole owner of `packages/app/src/**`, `packages/app/tests/**`, `packages/app/e2e/**`, `packages/app/perf/**`, and `docs/handson/**` in Wave 4; mandatory ADR `009`/`013` Layer 2 hands-on visual QA).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/app/src/**` *(excluding `packages/app/src/sketch/**` — frozen in Wave 4)*
  - `packages/app/perf/viewport-bench.ts`
  - `packages/app/perf/run-browser-perf.ts`
  - `packages/app/tests/**`
  - `packages/app/e2e/m4-ui-2.spec.ts`
  - `packages/app/handson/scripts/08-m34c-surface-hpgl-instanced.handson.ts`
  - `docs/handson/scripts/08-m34c-surface-hpgl-instanced.md`
  - `docs/handson/goldens/08-m34c-surface-hpgl-instanced/**`
  - `docs/handson/reports/<YYYY-MM-DD>-wave-4-track-c-<commit>.md`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-4-track-c.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks A/B — do not modify):**
  - `packages/app/vite.config.ts`, `packages/app/vite.perf.config.ts`, `packages/app/pwa-sw-plugin.ts` *(owned by Track A for Stage 2 COOP/COEP headers!)*
  - `packages/app/package.json`, `package-lock.json`, `packages/app/playwright.config.ts`, `packages/app/handson/harness.ts`
  - `packages/app/src/sketch/**` *(frozen in Wave 4; 2D spline UI defers cleanly to Wave 5)*
  - `docs/handson/goldens/01-*/**` through `docs/handson/goldens/07-*/**` *(locked Ubuntu 24.04.5 LTS baselines — must remain byte-identical!)*
  - `packages/kernel/**`, `packages/assembly/**`, `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/cam/**`
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `wasm/**`, root `package.json`, `scripts/check-bundle-size.mjs`, `eslint.config.mjs`, `.github/**`

### Architectural Guards (Why These Rules Are Non-Negotiable)
1. **Reclaim `P-18` JS Headroom FIRST (`<= 0.500 MB` Hard Gate, Zero Weakening):**
   - `scripts/check-bundle-size.mjs` sums **every `*.js`** file in `packages/app/dist/assets/` (so `import()` code-splitting does NOT reduce `P-18`). Baseline sits at `420,952 B` (`79.0 KB` headroom).
   - Step 1 MUST eliminate the `~157.6 KB` pre-minified `@sjcad/kernel` duplication + `occt-wasm/dist/types.js` drag in `index-*.js` (reclaiming `~30–38 KB` Brotli -> `~383–391 KB` baseline, `Unverified — needs spike`) BEFORE adding Wave 4 UI so final `P-18` App JS lands comfortably `<= 0.460 MB` (leaving headroom for Track A's `-pthread` JS glue within the `<= 0.500 MB` gate).
2. **Extended Single-Side Worker Import Guard:**
   - Runtime imports of `@sjcad/leather`, `@sjcad/interchange`, and `@sjcad/assembly` MUST exist **exclusively inside `packages/app/src/worker/cad.worker.ts`**.
   - Runtime imports from `@sjcad/kernel` root barrel are forbidden in `packages/app/src/{main,ui,viewport,persistence,pwa}/**` (frozen `packages/app/src/sketch/**` is explicitly exempt in Wave 4). Main-thread UI & viewport files may use `import type` from `@sjcad/*` and runtime imports ONLY from lean subpaths (`@sjcad/kernel/precision`, `@sjcad/kernel/sketch-schema`, `@sjcad/kernel/datum`, `@sjcad/kernel/parameter-types`).
3. **`01`–`07` Golden Byte-Identity Guard (`0.0000%` Idle Drift):**
   - Keep `.ribbon-tabs` (`SOLID`, `SKETCH`, `INSPECT`, `EXPORT`), visible `0..1280px` layout of `ribbon-panel-solid`, `ribbon-panel-sketch`, `ribbon-panel-inspect`, `ribbon-panel-export`, `.studio-tabs` (`params | unroll | leather | export2d`), header bar, and `.timeline-bar` pixel-identical to `main`!
   - Host new `M3.4c` solid commands (`Hole`, `Draft`, `Rib`, `Split`, `Scale`, `Move/Copy`) + `M4.1` Surface & Analysis launcher in an off-right-edge overflow group appended after `HISTORY` in `ribbon-panel-solid` (already past `1280px` horizontal scroll in `01`–`07`; accessed via scroll/`scrollIntoViewIfNeeded()` or keyboard shortcut). Pay careful attention to `.ribbon-group:last-child` (`packages/app/src/styles.css:304` border/padding rules) and `.ribbon-panel` scrollbar thumb appearance so `01`–`07` remain **`PASS`** at `0.0000%` (or well within `<= 0.005`) with `0` edits to `docs/handson/goldens/01-*`..`07-*`!
   - Place `M4.4` HPGL/PLT + Multi-Die Batch controls below the fold inside the scrollable `Tier-1 Export` (`export2d`) pane of `StudioDrawer` so `07-05.png` stays `0.0000%` identical.

---

## Goal
Based on the architecture and ownership boundaries above, deliver `M4-UI-2` inside `@sjcad/app`: first reclaim `~32–40 KB` Brotli in `index-*.js` via Worker-side document serialization/parameter evaluation and lean `@sjcad/kernel` subpaths, then wire `M3.4c` 6 solid PropertyManagers, `M4.1` all 5 `U-02` surface analysis viewport overlays + NURBS surfacing inspector, `M4.4` HPGL/PLT & multi-die batch validation, and `M5.1` `THREE.InstancedMesh` viewport rendering (`AssemblyViewportRenderer`) + real 500-part OCCT-tessellated `A-03`/`P-10` browser benchmark — passing `P-18 <= 0.500 MB`, `P-17 = 0`, `E-01`/`E-05`, and full ADR `013` Layer 2 `Q-05` (`01`–`08` PASS, `01`–`07` goldens untouched).

## Technical Specification

1. **`P-18` JS Deduplication & Extended Single-Side Worker Guard (`worker/{protocol,cad.worker,cad-client}.ts`, `main.ts`, `ui/studio-state.ts`, `ui/**`):**
   - Attach optional `serializedDocumentJson?: string` (computed inside `cad.worker.ts` via `serializeDocument(evaluation.state)`), `evaluatedParameters?: readonly WorkerEvaluatedParameterRow[]`, and `reorderRangesByFeature?: Readonly<Record<FeatureId, readonly [number, number]>>` to Worker `EVALUATION` responses.
   - Update `main.ts` autosave to write `serializedDocumentJson` synchronously via `autosaveStore.saveSyncAndAsync(serializedDocumentJson)` (preserving `E-03` 50/50 killed-tab crash recovery!) and remove runtime imports of `serializeDocument`, `evaluateParameterTable`, `validateParameterName`, and `getValidFeatureReorderRange` from `main.ts` and `ui/studio-state.ts` (use a lightweight local regex validator for parameter-name draft checks on the main thread, with `cad.worker.ts` authoritative on commit).
   - Switch remaining main-thread runtime imports (`formatLength`, `fromCanonicalMm`, `toCanonicalMm`, `resolveOriginPlaneFrame`, `PARAMETER_UNIT_SUFFIXES`) to `@sjcad/kernel/precision`, `@sjcad/kernel/sketch-schema`, and `@sjcad/kernel/parameter-types`.
   - Extend the static source-audit test in `packages/app/tests/m4-studio-and-heatmap.test.ts` to assert zero runtime imports from `@sjcad/leather`, `@sjcad/interchange`, or `@sjcad/assembly` outside `packages/app/src/worker/cad.worker.ts`, and zero runtime imports from `@sjcad/kernel` root barrel outside `packages/app/src/worker/cad.worker.ts` and frozen `packages/app/src/sketch/**`. Verify `npm run build && npm run check:bundle` immediately confirms `>= 25 KB` Brotli reclaimed!

2. **`M3.4c` 6 Core Solid PropertyManagers (`ui/m34c-drafts.ts`, `ui/property-manager-m34c.ts`, `ui/state.ts`, `ui/property-manager.ts`, `ui/ribbon.ts`, `main.ts`):**
   - Create modular `m34c-drafts.ts` and `property-manager-m34c.ts` supporting create + edit + validation + undo/redo (`ADD_FEATURE` / `UPDATE_FEATURE`) for all 6 new `M3.4c-DOC` `FeatureKind`s (using lightweight local selector tables for `M3`–`M12` ISO metric thread names and `1.5°`/`2.0°`/`3.0°` casting draft presets rather than importing `@sjcad/kernel` root barrel):
     1. **`hole`**: simple / counterbore / countersink, diameter, depth, ISO metric thread preset selector (`M3`–`M12` cosmetic/modeled), placement coordinates, and read-only `OR-04` Bridgeport DRO metadata readout (`0` G-code tokens).
     2. **`draft`**: face selector (reusing existing `TopologyPickerController`), pull direction, neutral plane selector, draft angle (with `1.5°`/`2.0°`/`3.0°` `OR-03` casting draft quick buttons).
     3. **`rib`**: sketch selector, thickness, `left | right | both` side, `normal | parallel` direction.
     4. **`splitBody`**: target solid, datum/origin split plane, `both | positive | negative` keep mode.
     5. **`scaleBody`**: target solid, uniform scale factor, center point.
     6. **`moveCopyBody`**: target solid, translation `(dx, dy, dz)` + rotation `(rx, ry, rz)` + `copy` toggle.
   - Surface structured `TopologyOperationError` diagnostics cleanly without crashing or corrupting state.

3. **`M4.1` All 5 `U-02` Surface Analysis Viewport Overlays & NURBS Surfacing Inspector (`viewport/surface-analysis-overlay.ts`, `viewport/viewport.ts`, `ui/surface-analysis-panel.ts`, `worker/{protocol,cad.worker,cad-client}.ts`):**
   - Add off-thread Worker RPCs (`RUN_SURFACE_ANALYSIS`, `PREVIEW_NURBS_SURFACE`) calling `@sjcad/kernel` `M4.1` functions strictly inside `cad.worker.ts` with zero-copy `Transferable` typed arrays (`Float32Array` colors/positions/comb segments) and `P-13 = 0` leaks on preview shapes.
   - Build `packages/app/src/viewport/surface-analysis-overlay.ts` rendering all 5 `U-02` visual modes in `CadViewport` with full GPU disposal on switch/clear/teardown:
     1. **Zebra Stripes:** high-contrast reflection-band vertex/material shading driven by `computeZebraAnalysisOnMesh` (configurable stripe count & axis).
     2. **Curvature Map:** diverging RGB vertex colors for Gaussian (`K`), Mean (`H`), `kMin`, or `kMax` via `computeCurvatureMap`.
     3. **3D Curvature Comb:** `THREE.LineSegments` quills + outer spline envelope via `computeEdgeCurvatureComb` (configurable scale).
     4. **`OR-03` Draft-Angle Map (`MG-4`/`HG-1`):** 3-zone color map (green `positive`, amber `neutral`, red `undercut`) + 3D pull-direction arrow + explicit undercut face/sample count readout via `computeDraftAngleMap`.
     5. **Deviation Map:** signed/unsigned distance heatmap + min/max/RMS readout via `computeSurfaceToSurfaceDeviation` / `computePointToSurfaceDeviation`.
   - Include a lightweight NURBS Surface Preview mode (ruled, lofted, Gordon `NetworkSrf` presets) in the `Surface & Analysis` drawer so users can inspect freeform NURBS patches directly with all 5 analysis tools.

4. **`M4.4` HPGL/PLT Plotter Export & Multi-Die Batch Validation (`ui/studio-drawer.ts`, `worker/{protocol,cad.worker,cad-client}.ts`):**
   - Extend `EXPORT_TIER1_2D` (and add `VALIDATE_CLICKER_DIE_BATCH`) inside `cad.worker.ts` to call `exportToHpgl` (`40 plu/mm`, selectable drag-knife / tangential-knife mode & blade offset, reporting `X-14`/`C-10` back-plot error & warning codes like `DRAG_KNIFE_TIGHT_RADIUS`) and `validateClickerDieBatch` (`OR-02`/`OR-11` multi-die batch press-envelope `0°`/`90°` + `20-ton`/`40-ton` Herman Schwabe check preserving strict Zero-Fabrication `unknown_factor` when `tonnageFactorTonsPerInch` is blank).
   - Render controls cleanly below the fold inside `StudioDrawer`'s scrollable `Tier-1 Export` pane (zero pixel shift above the fold in `07-05.png`).

5. **`M5.1` `THREE.InstancedMesh` Assembly Viewport Renderer & Real 500-Part `A-03`/`P-10` Benchmark (`viewport/assembly-renderer.ts`, `viewport/viewport.ts`, `perf/viewport-bench.ts`, `perf/run-browser-perf.ts`):**
   - Build pure-Three.js `AssemblyViewportRenderer` (`packages/app/src/viewport/assembly-renderer.ts`) managing batched `THREE.InstancedMesh` groups per prototype `partId` (`setAssemblyScene(groups)`, `setInstanceHighlight(instanceId)`, `raycastInstance(raycaster)`, `clear()`, `dispose()` with zero leaked geometries/materials; accepts pure `{ partId, mesh: TessellatedMesh, instances: { instanceId, matrix3x4, colorHex? }[] }` — zero runtime coupling to Track B).
   - Expose `setAssemblyScene` / `clearAssemblyScene` on `CadViewport` (plus an optional `500-Part Instanced Preview` toggle in the `Surface & Analysis` / `Viewport` inspector panel for visual verification in Layer 2 `08-05`).
   - Upgrade `packages/app/perf/run-browser-perf.ts` & `packages/app/perf/viewport-bench.ts` (`mode=p10`) from the `INFRA-BENCH-3` synthetic `TorusKnotGeometry` proxy to **5 real OCCT-tessellated parametric prototypes** (generated via `loadKernelModule()` in `run-browser-perf.ts` with `P-13 = 0` leaks, serialized into a temporary perf asset or `page.evaluate`/route payload, rendered via `AssemblyViewportRenderer` across **500 `SE(3)` instances totaling `>= 5,000,000` triangles**). Update `A-03` & `P-10` result notes from `"synthetic proxy"` to `"real 500-part OCCT instanced assembly (M5.1)"` while enforcing **`>= 30 FPS`** on desktop!

6. **Automated Unit, E2E & ADR `013` Layer 2 Visual Verification (`Q-05`, `E-05`, `P-18`):**
   - **Unit Tests (`packages/app/tests/**`):** Cover extended Single-Side Worker Import Guard, `m34c-drafts` validation/DRO formatting, `surface-analysis-overlay` color mapping & disposal, `AssemblyViewportRenderer` instancing & disposal, and new Worker RPC schemas.
   - **Playwright E2E (`packages/app/e2e/m4-ui-2.spec.ts`):** Exercise `M3.4c` Hole + Draft + Scale features + undo/redo, `M4.1` Zebra + `OR-03` Draft-Angle map + Comb overlays, `M4.4` HPGL export & Multi-Die Batch validation (`unknown_factor` guard), and `M5.1` `THREE.InstancedMesh` assembly render with `E-05` `0` console/page/WebGL errors.
   - **ADR `013` Layer 2 Hands-On Script (`08-m34c-surface-hpgl-instanced`):**
     - Author `docs/handson/scripts/08-m34c-surface-hpgl-instanced.md` and `packages/app/handson/scripts/08-m34c-surface-hpgl-instanced.handson.ts` (5 real-input steps, zero forbidden hooks verified by `assertNoForbiddenHooks`):
       1. `08-01`: Create `M3.4c` Counterbored ISO `M6` `Hole` + `Draft` (`3°`) on `Box 1` -> verify updated 3D solid, DRO readout, and `Ctrl+Z`/`Ctrl+Y`.
       2. `08-02`: Open `Surface & Analysis` panel -> enable `OR-03` Draft-Angle Map on drafted + undercut geometry -> verify 3-zone color map, pull vector arrow, and undercut readout.
       3. `08-03`: Switch to `M4.1` NURBS Gordon `NetworkSrf` preset -> toggle Zebra Stripes & 3D Curvature Comb overlays -> verify crisp stripes & comb quills in 3D viewport.
       4. `08-04`: Open `StudioDrawer -> Tier-1 Export` -> scroll to `M4.4` HPGL/PLT & Multi-Die Batch section -> run HPGL drag-knife export & batch press validation (`unknown_factor` Zero-Fabrication badge visible).
       5. `08-05`: Launch `M5.1` `THREE.InstancedMesh` multi-part assembly viewport preview -> verify crisp instanced 3D assembly render with `0` console/page/WebGL errors.
     - Run `npm run test:handson:prove-failure -- --script=08` (`5/5 PROVED_FAIL`), inspect all `5/5` full-size PNGs on the primary high-reasoning model, commit approved baselines under `docs/handson/goldens/08-m34c-surface-hpgl-instanced/` (`golden(08-m34c-surface-hpgl-instanced): approve ...`), run full `01`–`08` regression (`42/42 PASS`, `01`–`07` goldens byte-identical!), and commit `docs/handson/reports/<YYYY-MM-DD>-wave-4-track-c-<commit>.md`.

## Non-Goals
- Do not edit `packages/app/src/sketch/**` (2D Sketcher spline & `G2` UI cleanly defers to Wave 5).
- Do not modify existing `Extrude` / `Sweep` PropertyManagers (`M3.4c` widened extents/guides UI defers to Wave 5).
- Do not touch `packages/app/vite.config.ts`, `packages/app/vite.perf.config.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/package.json`, or `package-lock.json` (owned by Track A / Seam Prep).
- Do not modify `docs/handson/goldens/01-*/**` through `docs/handson/goldens/07-*/**`, or weaken `P-18 <= 0.500 MB` JS.
- Do not fabricate a default die-maker rule-length-to-tonnage factor in the Multi-Die Batch UI.

## Verification Protocol
- Run full Layer 1 automated suite + desktop browser perf check (`A-03`/`P-10`/`P-17`):
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle && npm run test:e2e
  node packages/app/perf/run-browser-perf.ts --no-write --skip-e02
  ```
- Run Layer 2 desktop hands-on verification:
  ```bash
  npm run test:handson:prove-failure -- --script=08
  npm run test:handson
  ```
- Confirm `git diff --name-only main..HEAD` touches **only** Track C's Owned Allowlist and `0` files under `docs/handson/goldens/01-*`..`07-*`.
- **70% Hard Handoff Ceiling (Clean `M4-UI-2a`/`M4-UI-2b` Checkpoint Valve):** If approaching ~65–70% context before full completion, stop cleanly after finishing and verifying `M4-UI-2a` (`P-18` JS deduplication + `M3.4c` 6 solid PMs + `M4.4` HPGL/Batch UI + `npm run verify` green on `feat/wave-4-track-c`), write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-4-track-c.md` (`STATUS: CHECKPOINTED (M4-UI-2a)`), and exit cleanly for a fresh `M4-UI-2b` turn (`M4.1` 5 analysis overlays + `M5.1` `AssemblyViewportRenderer` + `08-*` Layer 2 visual approval).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors, `0` warnings, `0` skipped tests, `P-18` JS Brotli `<= 0.500 MB` with Worker-side serialization/parameter deduplication confirmed, `P-17 = 0`, `E-01`/`E-03`/`E-05` PASS); desktop `run-browser-perf.ts` passes real 500-part OCCT-tessellated `A-03` & `P-10 >= 30 FPS` (`>= 5,000,000` triangles via `AssemblyViewportRenderer`); all `M3.4c` 6 solid PMs, `M4.1` 5 `U-02` overlays + NURBS preview, and `M4.4` HPGL + Multi-Die Batch workflows operate end-to-end.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** Static Single-Side Worker Import Guard test enforces zero runtime imports of `@sjcad/leather`, `@sjcad/interchange`, `@sjcad/assembly`, or `@sjcad/kernel` root barrel outside `packages/app/src/worker/cad.worker.ts` (excl. `src/sketch/**`); Layer 2 `npm run test:handson` passes **42/42** across `01`–`08` with `0` forbidden hooks, `5/5` `08-*` blank-draw `PROVED_FAIL`, full-size primary-model inspection report committed, `01`–`07` goldens byte-identical, and `git diff --name-only main..HEAD` touches exclusively Track C's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Invalid `M3.4c` parameters (e.g., excessive draft angle, zero scale factor, missing target body), tight drag-knife radius HPGL exports (`DRAG_KNIFE_TIGHT_RADIUS`), blank Multi-Die Batch `tonnageFactorTonsPerInch` (`unknown_factor` Zero-Fabrication notice), and undercut faces under `OR-03` draft analysis surface explicit, non-crashing UI diagnostics without fabricating values, leaking Three.js/WASM resources, or corrupting undo/redo state.
