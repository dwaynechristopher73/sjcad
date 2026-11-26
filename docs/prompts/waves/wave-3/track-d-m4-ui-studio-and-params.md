# Wave 3 — Track D (`M4-UI`): Parameters (`fx`), Timeline Reorder, Unroll/`Squish` Heatmap, Leathercraft Studio & Tier-1 Export UI

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, 3 precision profiles, off-thread Web Worker, strict headless kernel separation)
- `docs/architecture/OWNER-INPUTS.md` (§2 clicker presses `20-ton` + `Herman Schwabe 40-ton`, §5.1 `LG-1`..`LG-5`, §7 `OR-02`/`OR-11`/`OR-13`) & `docs/architecture/REFERENCE-SPECS.md` (§4.2 & §8 Zero-Fabrication rule on die-maker tonnage factor)
- `docs/decisions/006-surfacing-and-leathercraft.md` (ADR `006` `Squish` elasticity presets & `OR-13` hide flattening)
- `docs/decisions/009-live-browser-and-ci-verification.md` & `docs/decisions/013-test-strength-gates.md` (§6 Layer 2 Scripted Hands-On Visual Verification, `Q-05`, zero `window.__*` hooks, blank-draw `PROVED_FAIL`, full-size primary-model PNG inspection)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `E-01`, `E-05`, `P-17`, `P-18 <= 0.500 MB`, `Q-05`)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-3/WAVE-3-MANIFEST.md`
- Verified already-merged `main` (`1fc6c40`) APIs (zero coupling to Wave 3 Tracks A, B, or C):
  - **`@sjcad/kernel` (`packages/kernel/src/index.ts`):** `DocumentState.{parameters, parameterBindings}`, `DocumentCommand` (`SET_PARAMETER`, `DELETE_PARAMETER`, `SET_FEATURE_PARAMETER_BINDING`, `CLEAR_FEATURE_PARAMETER_BINDING`, `REORDER_FEATURE`), `evaluateParameterTable`, `evaluateParameterExpression`, `parseParameterExpression`, `validateParameterName`, `ParameterError`, `PARAMETER_UNIT_SUFFIXES`, `getValidFeatureReorderRange`, `validateFeatureReorder`, `TimelineReorderError`.
  - **`@sjcad/leather` (`packages/leather/src/index.ts`):** `unrollSurface`, `classifyDevelopability`, `unrollAnalyticSurface`, `createConeFrustumInput`, `unrollRuledSurface`, `squishSurface`, `SQUISH_ELASTICITY_PRESETS`, `resolveHideFlattenPreset`, `validateStrainAgainstHidePreset`, `squishBackPoint`, `squishBackCurve`, `project3DPointToFlat`, `OWNER_HIDE_LIBRARY`, `OWNER_TANNERIES`, `MACHINE_SPI_PRESETS`, `PRICKING_IRON_PITCHES_MM`, `buildBeltPattern`, `buildBeltTiledExport`, `buildWalletPatterns`, `buildWatchStrapPatterns`, `buildGussetPattern`, `applyVariableSeamAllowance`, `buildLaminatedPatternStack`, `HARDWARE_PRESET_SPECS`, `leatherPatternToExport2DDocument`, `nestLeatherPatterns`.
  - **`@sjcad/interchange` (`packages/interchange/src/index.ts`):** `exportToSvg`, `exportToDxf`, `auditDxf`, `exportClickerDie`, `exportTiled2D`, `DEFAULT_CLICKER_PRESSES`, `DEFAULT_LASER_BED_MM`, `DEFAULT_KERF_PRESETS`, `createDefaultKerfLibrary`, `LIGHTBURN_PALETTE`, `TROTEC_EPILOG_PALETTE`, `RDWORKS_PALETTE`, `importDxfToSketch`, `exportStl`, `exportThreeMf`, `CASTING_SHRINK_PRESETS`, `RESIN_PRINTER_CHORD_PRESETS`, `createManufacturingSetupSheet`, `renderSetupSheetMarkdown`.
  - **Existing Workbench Seams:** `packages/app/package.json`, `packages/app/src/worker/{protocol.ts, cad.worker.ts, cad-client.ts}`, `packages/app/src/ui/{ribbon.ts, timeline.ts, state.ts, dom.ts}`, `packages/app/src/viewport/viewport.ts` (`CadViewport`), `packages/app/src/main.ts`, `packages/app/handson/harness.ts` (`assertNoForbiddenHooks`), and `packages/app/handson/scripts/06-sketcher-m3-4a.handson.ts`.

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-3-track-d` (inside Swarm `workspace: "share"` or `../sjcad-wave-3-track-d`).
- **Slice Class:** **`UI-touching`** (sole owner of `packages/app/**`, `package-lock.json`, and `docs/handson/**` in Wave 3; mandatory ADR `009`/`013` Layer 2 hands-on visual QA).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/app/package.json` *(sole owner: add internal `"@sjcad/interchange": "*"` and `"@sjcad/leather": "*"` workspace dependencies only; zero external npm dependencies)*
  - `package-lock.json` *(sole Wave 3 lockfile owner — updated via workspace resolution for `@sjcad/app` only)*
  - `packages/app/src/**`
  - `packages/app/tests/**`
  - `packages/app/e2e/m4-studio-and-params.spec.ts`
  - `packages/app/handson/scripts/07-m4-studio-params-export.handson.ts`
  - `docs/handson/scripts/07-m4-studio-params-export.md`
  - `docs/handson/goldens/07-m4-studio-params-export/**`
  - `docs/handson/reports/<YYYY-MM-DD>-wave-3-track-d-<commit>.md`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-3-track-d.md`
- **Forbidden Shared Files (Coordinator-only or owned by other Wave 3 tracks — do not modify):**
  - `docs/handson/goldens/01-*/**` through `docs/handson/goldens/06-*/**` *(locked Ubuntu 24.04.5 LTS baselines — must remain byte-identical)*
  - `packages/kernel/**`, `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - Root `package.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

### Architectural Guards (Why These Rules Are Non-Negotiable)
1. **Single-Side Worker Import Guard (`P-18 <= 0.500 MB` & `P-17 = 0`):**
   - Import runtime functions from `@sjcad/leather` and `@sjcad/interchange` **exclusively inside `packages/app/src/worker/cad.worker.ts`** (exposed to the main thread via typed Worker RPCs in `protocol.ts` and `cad-client.ts`). Main-thread UI and viewport modules (`src/main.ts`, `src/ui/**`, `src/viewport/**`) may use `import type` only — zero runtime imports from `@sjcad/leather` or `@sjcad/interchange`.
   - *Why:* `scripts/check-bundle-size.mjs` sums **every `*.js` file** in `packages/app/dist/assets/` (including dynamic chunks; current baseline is `0.300 MB` with `200.4 KB` headroom under the `0.500 MB` gate). Keeping domain runtime imports on the worker side only prevents Rollup from duplicating `clipper2-ts` (`28.5 KB` Brotli) and domain code across both `index-*.js` and `cad.worker-*.js` (projecting `~0.395–0.425 MB`), and keeps heavy `Squish` flattening and `L-04` hide nesting strictly off the main thread (`P-17 = 0` long tasks).
2. **`01`–`06` Golden Preservation Rule (`0.0000%` Idle Diff):**
   - Host the new `Parameters (fx)`, `Unroll/Squish`, `Leathercraft Studio`, and `Tier-1 2D/Die Export` drawers under the **`INSPECT` ribbon tab (`ribbon-tab-inspect`)**, which is never activated in any of `01`–`06` (`0/6` scripts).
   - Add drag-and-drop and keyboard reorder handlers directly onto existing `.timeline-chip` elements without changing idle `.timeline-chip` dimensions, `.ribbon-tabs`, `SOLID` panel, `SKETCH` panel, `EXPORT` panel, header top bar, or `timeline-bar` layout. This guarantees `0.0000%` diff across all `32/32` existing goldens (`01`–`06` byte-identical).

---

## Goal
Based on the architecture and ownership boundaries above, deliver the `M4-UI` interactive studio workbench in `@sjcad/app` consuming only already-merged `main` (`1fc6c40`) APIs — shipping `M3.4b` Parameters (`fx`) + Timeline Reorder, `M4.2` Unroll/`Squish` 3D strain heatmap + `SquishBack` preview, `M4.3` Leathercraft & Hide Nesting Studio, and Tier-1 2D/Clicker-Die/3D Production Export — while preserving `P-18 <= 0.500 MB`, `P-17 = 0`, `E-01`/`E-05`, and full ADR `013` Layer 2 `Q-05` (`07-m4-studio-params-export` + full `01`–`07` `37/37 PASS` with `01`–`06` goldens untouched).

## Technical Specification

1. **Workspace Wiring & Typed Worker RPC Seam (`packages/app/package.json`, `package-lock.json`, `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`):**
   - Add `"@sjcad/interchange": "*"` and `"@sjcad/leather": "*"` to `packages/app/package.json` (zero external npm deps) and refresh `package-lock.json`.
   - Extend `WorkerErrorResponse` in `protocol.ts` and `catch` handling in `cad.worker.ts` to forward structured `ParameterError` details (`code`, `parameterName`, `cyclePath`) and `TimelineReorderError` details (`code`, `featureId`, `targetIndex`, `blockingFeatureIds`) without crashing the worker or corrupting `DocumentSession`.
   - Add typed Worker RPC request/response pairs in `protocol.ts`, `cad.worker.ts`, and `cad-client.ts` for:
     - Parameter/reorder inspection (`GET_VALID_REORDER_RANGE` or inline evaluation helper using `getValidFeatureReorderRange` / `evaluateParameterTable`).
     - `M4.2` Unroll/`Squish` & `SquishBack` (`RUN_UNROLL_SQUISH`, returning flat 2D SVG preview string, `UnrollResult` correspondence buffers transferred zero-copy where applicable, `strain` (`UnrollStrainMetrics`: `perTriangleArealStrain`, `perTriangleMaxStretch`, `perTriangleMinStretch`) `Float32Array`s, hide-preset strain verdict, and `SquishBack` curve round-trip position error computed by comparing `squishBackCurve` output against original 3D curve points via `project3DPointToFlat`).
     - `M4.3` Leathercraft Studio & Hide Nesting (`BUILD_LEATHER_PATTERN` for `LG-1` belt, `LG-2` wallet, `LG-5` watch strap, `LG-3` gusset + `RUN_LEATHER_NESTING` returning nested SVG preview, utilization %, grain error, placed/unplaced counts, and `Export2DDocument` payload for export).
     - Tier-1 Production Export (`EXPORT_TIER1_2D` for LightBurn/Trotec/RDWorks SVG, DXF `AC1009`/`AC1015` with `DEFAULT_KERF_PRESETS`, Clicker-Die zero-kerf DXF with `DEFAULT_CLICKER_PRESSES`, tiled `1016 × 610 mm` belt export via `exportTiled2D`/`buildBeltTiledExport`; plus `EXPORT_TIER1_3D` for STL, 3MF, and Companion Setup Sheet JSON/Markdown).

2. **`M3.4b` Parameters / Equations (`fx`) & Timeline Feature Reorder (`packages/app/src/ui/**`):**
   - **Parameters (`fx`) Drawer (launched from `INSPECT` tab):**
     - Display live parameter table (`name`, `expression`, unit suffix from `PARAMETER_UNIT_SUFFIXES`, evaluated canonical `mm` value via `evaluateParameterTable`).
     - Support creating, editing, and deleting parameters (`SET_PARAMETER`, `DELETE_PARAMETER`), and binding/unbinding numeric fields on active document features (`SET_FEATURE_PARAMETER_BINDING`, `CLEAR_FEATURE_PARAMETER_BINDING`, e.g., `Box` `width`/`depth`/`height` or `Cylinder` `radius`/`height`), immediately re-evaluating 3D geometry with full `Ctrl+Z` / `Ctrl+Y` undo/redo support.
     - Surface `ParameterError` (syntax errors, unknown identifiers, dependency cycles with `cyclePath`, or delete-in-use blocks) as a clear inline drawer alert while leaving document state intact.
   - **Timeline Feature Reorder (`timeline.ts`, `main.ts`):**
     - Make `.timeline-chip` elements draggable for feature reordering (distinguishing feature-chip drag payload from `sjcad-rollback-bar`) and support keyboard reorder (`Alt+ArrowLeft` / `Alt+ArrowRight` on focused chip) plus explicit Move Earlier / Move Later controls inside the `INSPECT` drawer, dispatching `REORDER_FEATURE`.
     - Surface `TimelineReorderError` (dependency violation with `blockingFeatureIds`) as a clean non-crashing user alert without mutating feature order.
     - Keep idle `.timeline-chip` DOM appearance and `timeline-bar` geometry identical to `main` so `01`–`06` goldens have `0` pixel drift.

3. **`M4.2` Unroll / `Squish` 3D Strain Heatmap & `SquishBack` Preview (`packages/app/src/viewport/viewport.ts`, `packages/app/src/ui/**`):**
   - Provide an `Unroll / Squish` studio panel (under `INSPECT`) supporting parametric 3D surface presets (doubly-curved dome/saddle, cone frustum, ruled loft) and selectable ADR `006` `SQUISH_ELASTICITY_PRESETS` (`'rigid'`, `'leather-vegtan'`, `'leather-chrome'`, `'stretch-only'`, `'compress-only'`, plus `'custom'`) plus `OR-13` `OWNER_HIDE_LIBRARY` hide selector (`resolveHideFlattenPreset` + `validateStrainAgainstHidePreset`).
   - Add a disposable strain-heatmap mesh overlay layer in `CadViewport` rendering `UnrollResult.correspondence.{vertices3D, triangles}` with per-triangle vertex colors mapped from `UnrollResult.strain.perTriangleArealStrain` (and toggleable `perTriangleMaxStretch` / `perTriangleMinStretch`), with a color-scale legend and clean dispose/clear on close (`0` leaked geometries/materials).
   - Render the resulting 2D flat pattern as a scaled inline SVG preview alongside max edge-length error, max areal strain %, hide-preset compliance badge, and a `SquishBack` test curve round-trip (comparing `squishBackCurve(...).points3D` against original 3D curve points projected via `project3DPointToFlat` + surfacing `allInsideDomain` / `maxBoundaryDistanceMm` telemetry).

4. **`M4.3` Leathercraft & Hide Nesting Studio (`packages/app/src/ui/**`):**
   - Provide a `Leathercraft Studio` drawer (under `INSPECT`) supporting interactive configuration and live preview of:
     - `LG-1` Belt (`buildBeltPattern` + `buildBeltTiledExport`), `LG-2` Wallet (`buildWalletPatterns`), `LG-5` Watch Strap (`buildWatchStrapPatterns`), and `LG-3` Gusset (`buildGussetPattern`).
     - Owner hide selector populated from `OWNER_HIDE_LIBRARY` (`OWNER_TANNERIES`: `Horween Leathers`, `Wickett & Craig`, `Tasman`, `WYNY`) with thickness, tannage, and grain direction display.
     - Deterministic `L-04` hide nesting (`nestLeatherPatterns`) with configurable scar/defect exclusion zones and grain-lock mode, rendering a crisp 2D SVG layout of the hide boundary, excluded scar polygons, grain-direction arrow, and nested part placements plus sheet utilization % and grain alignment error telemetry.

5. **Tier-1 Production Export Studio (`packages/app/src/ui/**`):**
   - Provide a `Tier-1 Export` drawer (under `INSPECT`) consuming either the active Leathercraft Studio / Unroll pattern or a live 2D/3D document export:
     - **Laser SVG:** 1:1 true-scale export via `exportToSvg` with palette selector (`LIGHTBURN_PALETTE`, `TROTEC_EPILOG_PALETTE`, `RDWORKS_PALETTE`) and kerf preset selector (`DEFAULT_KERF_PRESETS`).
     - **DXF (`AC1009` R12 / `AC1015` R2000+):** `exportToDxf` + `auditDxf` summary badge (`0` open endpoints, entity count, unit header).
     - **Clicker-Die Zero-Kerf DXF (`OR-02`/`OR-11`):** `exportClickerDie` displaying `kerfEnforcedMm: 0`, exact cutting-rule total length (`mm` & `in`), press checks against `20-ton` & `40-ton` Herman Schwabe (`DEFAULT_CLICKER_PRESSES`), and an optional numeric `tonnageFactorTonsPerInch` input that defaults to blank and renders an explicit `unknown_factor` Zero-Fabrication notice when blank (never substituting a fabricated factor).
     - **Tiled Laser Export & 3D Interchange:** `1016 × 610 mm` (`DEFAULT_LASER_BED_MM`) tiled belt export showing tile count & alignment marks, plus STL (`exportStl`), 3MF (`exportThreeMf`), and Companion Setup Sheet (`createManufacturingSetupSheet` + `renderSetupSheetMarkdown`) download triggers.

6. **Automated Unit, E2E & ADR `013` Layer 2 Hands-On Visual Verification (`Q-05`, `E-05`, `P-18`):**
   - **Tier-A Unit Tests (`packages/app/tests/**`):** Cover new Worker RPC serialization/error forwarding (`ParameterError`, `TimelineReorderError`), strain heatmap color ramp & disposal logic, studio drawer state/validation, and add a static source-audit test asserting zero runtime imports of `@sjcad/leather` or `@sjcad/interchange` outside `packages/app/src/worker/cad.worker.ts`.
   - **Playwright E2E (`packages/app/e2e/m4-studio-and-params.spec.ts`):** Exercise Parameters (`fx`) + binding + undo/redo, Timeline Reorder + invalid dependency guard, Unroll/`Squish` heatmap + `SquishBack`, Leathercraft Studio + `L-04` nesting, and Tier-1 SVG/DXF/Clicker-Die export with `E-05` `0` console, page, and WebGL errors.
   - **ADR `013` Layer 2 Hands-On Script (`07-m4-studio-params-export`):**
     - Author spec `docs/handson/scripts/07-m4-studio-params-export.md` and driver `packages/app/handson/scripts/07-m4-studio-params-export.handson.ts` with 5 real-input steps (zero `window.__*`, `globalThis.__*`, `__sjcad*`, `postMessage(`, or `dispatchEvent(` hooks — verified by `assertNoForbiddenHooks`):
       1. `07-01`: Open `INSPECT` -> `Parameters (fx)` drawer -> create `W = 35 mm`, `H = W * 1.2`, bind to `Box 1` width & height -> verify 3D solid update (`35×30×42 = 44100.00 mm³`) + `Ctrl+Z` / `Ctrl+Y`.
       2. `07-02`: Add `Cylinder 1`, reorder `Cylinder 1` before `Box 1` via timeline reorder (`REORDER_FEATURE`), and trigger a dependency-violation reorder guard check showing a clean non-crashing alert.
       3. `07-03`: Open `Unroll / Squish` panel -> flatten doubly-curved dome/saddle with `leather-vegtan` preset -> verify 3D per-triangle strain heatmap mesh in Three.js viewport, 2D flat-pattern SVG preview, and `SquishBack` telemetry.
       4. `07-04`: Open `Leathercraft Studio` -> build parametric `LG-1` belt or `LG-2` wallet (`Horween` hide) and run `L-04` deterministic hide nesting with scar exclusion -> verify nested SVG layout & utilization metrics.
       5. `07-05`: Open `Tier-1 Export` -> run 1:1 LightBurn SVG, DXF `AC1015`, and Clicker-Die zero-kerf DXF (`OR-02`/`OR-11` rule-length + `unknown_factor` / Herman Schwabe `40-ton` press check) -> verify valid status badges and `0` console/page/WebGL errors.
     - **Mandatory Blank-Draw Proof + Primary-Model Inspection + Full `01`–`07` Regression:**
       1. Run `npm run test:handson:prove-failure -- --script=07` and verify **5/5** `07-*` steps report `PROVED_FAIL` (`diffRatio > 0.005`).
       2. Run `npm run test:handson -- --script=07`, inspect **every** new `packages/app/handson-artifacts/07-m4-studio-params-export/*.png` at **full size** via `read_file` on the primary high-reasoning model (never `flash`/`flash_lite`), copy approved PNGs to `docs/handson/goldens/07-m4-studio-params-export/`, and commit with message `golden(07-m4-studio-params-export): approve <step-ids> — <reason>`.
       3. Run full desktop regression `npm run test:handson` across **`01`–`07`** confirming **37/37 PASS** (`0` console/page/WebGL errors, `01`–`06` goldens untouched) and write the per-step visual verdict report to `docs/handson/reports/<YYYY-MM-DD>-wave-3-track-d-<commit>.md`.

## Non-Goals
- Do not modify `docs/handson/goldens/01-*/**` through `docs/handson/goldens/06-*/**` under any circumstance.
- Do not edit any files inside `packages/kernel/**`, `packages/interchange/**`, or `packages/leather/**`.
- Do not import `@sjcad/leather` or `@sjcad/interchange` runtime code in main-thread UI/viewport bundles (worker-only import guard).
- Do not add external npm packages or wire Wave 3 Tracks A, B, or C APIs (`M3.4c`, `M4.1`, `M4.4` HPGL UI queues cleanly into Wave 4).
- Do not fabricate a default die-maker rule-length-to-tonnage factor in the Clicker-Die UI.

## Verification Protocol
- Run full Layer 1 automated suite (including `P-18` bundle gate and Playwright E2E):
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle && npm run test:e2e
  ```
- Run Layer 2 desktop hands-on verification (outside sandbox / with Wayland/X11 display):
  ```bash
  npm run test:handson:prove-failure -- --script=07
  npm run test:handson
  ```
- Confirm `git diff --name-only main..HEAD` touches **only** Track D's Owned Allowlist (and zero files under `docs/handson/goldens/01-*`..`06-*`).
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop starting new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-3-track-d`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-3-track-d.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and stop cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle && npm run test:e2e` pass with `0` errors, `0` warnings, `0` skipped tests, `P-18` static Brotli `q=11` JS `<= 0.500 MB`, `P-17 = 0` long tasks, and `E-05` `0` console/page/WebGL errors; all 4 interactive `INSPECT` studio workflows (`Parameters (fx)` + Timeline Reorder, `M4.2` Unroll/`Squish` 3D heatmap + `SquishBack`, `M4.3` Leathercraft Studio + `L-04` nesting, and Tier-1 SVG/DXF/Clicker-Die/Tiled/3D export) operate end-to-end against `main` (`1fc6c40`) APIs.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** Runtime imports of `@sjcad/leather` and `@sjcad/interchange` exist exclusively in `packages/app/src/worker/cad.worker.ts`; Layer 2 `npm run test:handson` passes **37/37** across `01`–`07` on desktop headed Chromium with `0` forbidden hooks (`assertNoForbiddenHooks`), `5/5` `07-*` blank-draw `PROVED_FAIL`, every `07-*` golden inspected at full size on the primary model and recorded in `docs/handson/reports/*-wave-3-track-d-*.md`, `01`–`06` goldens byte-identical, `boundaries.test.ts` `5/5` PASS, and `git diff --name-only main..HEAD` touches only Track D's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Entering a cyclic or invalid parameter expression, attempting a dependency-violating timeline reorder, or running Clicker-Die export with blank `tonnageFactorTonsPerInch` surfaces a clear, accurate user-facing diagnostic (`ParameterError`, `TimelineReorderError`, or explicit `unknown_factor` Zero-Fabrication notice) without throwing an uncaught error, fabricating values, or corrupting document or undo/redo state.
