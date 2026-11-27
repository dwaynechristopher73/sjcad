# Wave 5 — Track C (`W5-UI`): `M5.1` Assembly/BOM/XCAF UI, `M4.1` 2D Sketch Spline/`G2` UI, `M3.4c` Widened Extrude/Sweep PMs & `OR-03`/`OR-04` Shop-Readiness Wiring

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, 3 precision profiles, off-thread Web Worker, strict headless separation)
- `docs/analysis/A1-wave-5-compute-bundle-and-shop-readiness.md` (§2.4 `P-18 <= 450,000 B` post-Wave-5 App JS gate leaving `>= 50 KB` safety margin; §3.1 Bridgeport DRO worker/UI gaps & dual `mm`/`in` `formatHoleDroPreview`; §3.3 `OR-03` `CASTING_SHRINK_PRESETS` selector + `Uncalibrated Reference Default` badge + reciprocal `S_total = L_cad / L_metal` calibration + aligning `computeDefaultDraftFeatureDraft` to `2°` and `computeDefaultScaleBodyDraft` to `1.0`)
- `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/013-test-strength-gates.md` (§6 Layer 2 Scripted Hands-On Visual Verification `Q-05`, zero `window.__*` hooks, blank-draw `PROVED_FAIL`, primary-model full-size PNG inspection), and `docs/decisions/015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md`
- `docs/prompts/waves/wave-5/WAVE-5-MANIFEST.md`
- Verified already-merged `main` APIs (**ZERO cross-track runtime coupling to Wave 5 Tracks A or B!**):
  - **Lean `@sjcad/kernel` Subpaths (100% locked across `packages/app/src/**` outside `cad.worker.ts`):** `@sjcad/kernel/precision`, `@sjcad/kernel/datum`, `@sjcad/kernel/sketch-schema`, `@sjcad/kernel/sketch-modify`, `@sjcad/kernel/sketch-project-text`, `@sjcad/kernel/parameter-types`, and **`@sjcad/kernel/sketch-spline`** (`createControlPointSplinePrimitives`, `createFitPointSplinePrimitives`, `evaluateSketchSpline2D`, `discretizeSketchSpline2D`, `getSplinePointIds`, `SketchSplineEntity`, `SketchG2Constraint`, `M4SketchEntity`, `M4SketchConstraint` — added in `chore/wave-5-seam-prep`).
  - **Worker-Only `M5.1` Assemblies (`@sjcad/assembly` + `@sjcad/interchange` strictly inside `packages/app/src/worker/cad.worker.ts`):** `AssemblyDocument`, `validateAssemblyDocument`, `flattenAssemblyInstances`, `instantiateAssemblyShapes`, `extractAssemblyBom`, `computePartMassProperties`, `computeAssemblyMassProperties`, `buildVoronClassAssemblyFixture`, and `exportAssemblyToXcafStep` / `importAssemblyFromXcafStep`.
  - **Already-Merged `M3.4c` Kernel Contracts (`packages/kernel/src/document/feature-schema.ts`):** `ExtrudeExtent` (`upToFace`, `upToNext`, `offsetFromFace`), `ExtrudeFeatureParams` (`taperAngleRad`, `thinFeature`), `SweepFeatureParams` (`mode`, `auxSpine`, `guideContact`, `curvilinearEquivalence`, `twistAngleRad`), `extractHoleDroMetadata`.
  - **Already-Merged `OR-03`/`OR-04` Interchange Contracts (inside `cad.worker.ts`):** `CASTING_SHRINK_PRESETS`, `RESIN_PRINTER_CHORD_PRESETS`, `exportStl`, `exportThreeMf`, `createManufacturingSetupSheet`, `buildBridgeportDroTable`.
  - **Existing App Seams:** `packages/app/src/main.ts`, `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`, `packages/app/src/sketch/{sketch-session,sketch-overlay,sketch-snapping}.ts`, `packages/app/src/ui/{ribbon,state,studio-state,studio-drawer,property-manager,property-manager-construct,m3-construct-drafts,m34c-drafts,property-manager-m34c,surface-analysis-panel}.ts`, `packages/app/src/viewport/{viewport,assembly-renderer}.ts`, `packages/app/tests/m4-studio-and-heatmap.test.ts`, `packages/app/tests/m4-ui-2.test.ts`.

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-5-track-c` (Swarm `workspace: "share"` or `../sjcad-wave-5-track-c`).
- **Slice Class:** **`UI-touching`** (sole owner of `packages/app/src/**`, `packages/app/tests/**`, `packages/app/e2e/**`, `packages/app/handson/**`, and `docs/handson/**` in Wave 5; mandatory ADR `009`/`013` Layer 2 hands-on visual QA).
- **Context Budget:** Target `55–63%` context; hard stop & clean WIP handoff at `70%` (`W5-UI-a`/`W5-UI-b` checkpoint valve below).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/app/src/**`
  - `packages/app/tests/**`
  - `packages/app/e2e/w5-ui.spec.ts`
  - `packages/app/handson/scripts/09-w5-assembly-spline-extents.handson.ts`
  - `docs/handson/scripts/09-w5-assembly-spline-extents.md`
  - `docs/handson/goldens/09-w5-assembly-spline-extents/**`
  - `docs/handson/reports/<YYYY-MM-DD>-wave-5-track-c-<commit>.md`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-5-track-c.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks A/B — do not modify):**
  - `packages/app/{package.json,vite.config.ts,vite.perf.config.ts,pwa-sw-plugin.ts,playwright.config.ts}`, `packages/app/perf/**`, `packages/app/handson/harness.ts`
  - `docs/handson/goldens/01-*/**` through `docs/handson/goldens/08-*/**` *(all 42 locked desktop baselines must remain byte-identical!)*
  - `packages/kernel/**`, `packages/assembly/**`, `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/cam/**`
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `wasm/**`, root `package.json`, `package-lock.json`, `scripts/check-bundle-size.mjs`, `eslint.config.mjs`, `.github/**`

### Architectural Guards (Non-Negotiable)
1. **`P-18 <= 450,000 B` Post-Wave-5 App JS Cap (`>= 50 KB` Safety Margin):** Pre-Wave 5 Seam Prep resets App JS to `~429.7 KB` (`<= 430.5 KB`). Track C MUST stay `<= +19.5 KB` Brotli `q=11` so total App JS lands strictly **`<= 450,000 B`** (`500,000 B` hard gate untouched). Keep UI DOM builders compact and reuse shared helpers.
2. **100% Single-Side Worker Import Guard (Zero Exemptions):** `packages/app/tests/m4-studio-and-heatmap.test.ts` enforces zero runtime imports of `@sjcad/assembly`, `@sjcad/leather`, `@sjcad/interchange`, or `@sjcad/kernel` root barrel anywhere under `packages/app/src/**` outside `packages/app/src/worker/cad.worker.ts`. All `src/sketch/**` runtime imports MUST come exclusively from `@sjcad/kernel/{precision,sketch-modify,sketch-project-text,sketch-spline}`.
3. **`01`–`08` Golden Byte-Identity Guard (`0.0000%` Idle Drift):** Keep header bar, `.ribbon-tabs`, visible `0..1280px` layout of all existing ribbon panels, `.studio-tabs` (`params | unroll | leather | export2d`), `.timeline-bar`, and existing `01`–`08` drawer initial views pixel-identical! Place new Assembly Workbench launcher in the off-right-edge overflow group of `ribbon-panel-solid` (past `1280px`), new Sketch Spline/`G2` buttons in the off-right-edge overflow of `ribbon-panel-sketch`, widened Extrude/Sweep fields inside a collapsible `<details>` or below existing inputs in their PropertyManagers, and new `OR-03`/`OR-04` controls strictly **`hidden = true` by default** behind a toggle button placed inside `TILED BELT & 3D INTERCHANGE` right after `#tier13dStatus` (below `07-05.png`'s fold AND above `m44Panel` so off-screen in `08-04.png`, keeping both `07-05.png` and `08-04.png` `0.0000%` byte-identical!).

---

## Goal
Based on the architecture and ownership boundaries above, deliver `W5-UI` inside `@sjcad/app` consuming only already-merged `main` APIs: wire an interactive `M5.1` Assembly Tree / BOM / Mass-Inertia / XCAF STEP workbench panel backed by `AssemblyViewportRenderer`, ship interactive 2D Sketcher Spline (`controlPoint` / `fitPoint`) drawing & `G2` constraint tools, expose widened `M3.4c` Extrude & Sweep PropertyManager controls, and close Hamilton's `OR-03` (casting shrink presets + `reference-default` badge + `2°`/`1.0` default alignment) and `OR-04` (Bridgeport DRO worker/UI export + dual `mm`/`in` preview) shop-readiness gaps — passing `P-18 <= 450,000 B` JS, `P-17 = 0`, `E-01`/`E-05`, and full ADR `013` Layer 2 `Q-05` (`01`–`09` PASS, `01`–`08` goldens byte-identical).

## Technical Specification

1. **Interactive `M5.1` Assembly Tree, BOM, Mass/Inertia & XCAF STEP Workbench (`worker/{protocol,cad.worker,cad-client}.ts`, `ui/assembly-panel.ts`, `viewport/viewport.ts`, `main.ts`):**
   - Add Worker RPCs (`LOAD_ASSEMBLY_PRESET`, `UPDATE_ASSEMBLY_INSTANCE`, `EXPORT_ASSEMBLY_STEP`, `CLEAR_ASSEMBLY`) strictly inside `cad.worker.ts` using `@sjcad/assembly` + `@sjcad/interchange` (`exportAssemblyToXcafStep`) with zero-copy `Transferable` prototype mesh buffers and `P-13 = 0` leaks on teardown/switch.
   - Provide a realistic multi-level demo/workspace assembly preset (e.g., 3-level subassembly fixture with multiple part definitions & materials) so users and `09-01` can inspect a live hierarchical tree immediately:
     - Hierarchical Assembly Tree with expand/collapse, per-instance visibility & suppress toggles (recomputing BOM & parallel-axis mass/CoM/inertia off-thread).
     - Deterministic **BOM table** (`partNumber`, `name`, `quantity`, `unitMassGrams`, `totalMassGrams`) and **Assembly Mass/CoM/Inertia readout** (`totalMassGrams`, `centerOfMassMm`).
     - Bidirectional selection: clicking a tree row calls `AssemblyViewportRenderer.setInstanceHighlight(instanceId)` in `CadViewport`, and clicking an instanced part in the 3D viewport highlights the matching tree row.
     - 1-click **Export Assembly AP242 XCAF STEP** action producing valid deterministic multi-level STEP output.

2. **Interactive 2D Sketcher Spline (`controlPoint` / `fitPoint`) & `G2` Constraint UI (`sketch/{sketch-session,sketch-overlay,sketch-snapping}.ts`, `worker/{protocol,cad.worker,cad-client}.ts`, `ui/ribbon.ts`, `main.ts`):**
   - Import runtime spline helpers **strictly from `@sjcad/kernel/sketch-spline`** (`createControlPointSplinePrimitives`, `createFitPointSplinePrimitives`, `evaluateSketchSpline2D`, `discretizeSketchSpline2D`, `getSplinePointIds`).
   - Add `'spline-control'` and `'spline-fit'` drawing tools in `SketchSession`: click to place `>= 3` control/fit points, `Enter` or double-click to commit a `SketchSplineEntity` (with live rubber-band curve preview and dashed control polygon in `sketch-overlay.ts`), `Escape` to cancel cleanly.
   - Widen `SOLVE_SKETCH_PREVIEW` (`worker/{protocol,cad.worker,cad-client}.ts`) to accept `M4SketchEntity` / `M4SketchConstraint` so dragging existing spline control/fit points runs through the existing latest-wins Worker solver pipeline and renders smooth discretized SVG `<path>` geometry in `sketch-overlay.ts` (including snap endpoints).
   - Add **`G2` curvature-continuity constraint** tool (`kind: 'g2'`) selectable on two compatible curves (`spline`-`spline`/`arc`/`line`) with a visible `G2` constraint badge in `sketch-overlay.ts`. Extend `toCommitSketchData()` (`packages/app/src/sketch/sketch-session.ts:309`) to lower `SketchSplineEntity` via `discretizeSketchSpline2D()` (matching `ellipse` lowering) and filter `'g2'` before `ADD_FEATURE` / `UPDATE_FEATURE` so sketch commits satisfy `SketchFeatureParams = SketchData` and persist cleanly through `Ctrl+Z`/`Ctrl+Y`.

3. **Widened `M3.4c` `Extrude` & `Sweep` PropertyManager Controls (`ui/{state,property-manager,m3-construct-drafts,property-manager-construct}.ts`):**
   - **Extrude PM:** Add extent modes `'upToFace'` (reusing `TopologyPickerController` face pick), `'upToNext'`, and `'offsetFromFace'` (face + signed `offsetMm`), plus optional collapsible **Advanced Extents / Thin / Taper** section exposing signed `taperAngleDeg` (`(-85°, +85°)` -> `taperAngleRad`) and `thinFeature` (`{ wallThicknessMm: number; side: 'inward' | 'outward' | 'midplane'; joinType?: 'arc' | 'intersection' }`). Keep default `blind` / `symmetric` / `through` flow 100% unchanged so `02-*`..`08-*` goldens remain byte-identical.
   - **Sweep PM:** Add optional collapsible **Guide Curve & Twist** section exposing `mode` (`SweepModeKind = 'fixed' | 'frenet' | 'fixedUp' | 'parallel' | 'auxiliary'`, where `'fixed'` is CorrectedFrenet), optional `auxSpine` sketch/edge selector, `guideContact`, `curvilinearEquivalence` (default `false`), and `twistAngleDeg` -> `twistAngleRad`.

4. **Hamilton's `OR-03` & `OR-04` Shop-Readiness Wiring (`A1` §3.1 & §3.3 — `worker/{protocol,cad.worker,cad-client}.ts`, `ui/{studio-drawer,m34c-drafts,property-manager-m34c}.ts`):**
   - **`OR-03` Casting Shrink & Resin Chord in STL/3MF Export:** Extend `EXPORT_TIER1_3D` in `cad.worker.ts` to accept `shrinkPresetId` (`'none'` default `1:1` or any `CASTING_SHRINK_PRESETS` key), optional custom reciprocal calibration (`lCadMm` & `lMetalMm` computing exact `S_total = lCadMm / lMetalMm`), and `resinChordPreset` (`0.005` / `0.008` / `0.012 mm`). Place compact controls inside a collapsible panel defaulting **`hidden = true`** behind a toggle button inside `TILED BELT & 3D INTERCHANGE` right after `#tier13dStatus` (below `07-05.png`'s fold AND above `m44Panel` so off-screen in `08-04.png`), rendering an explicit **`Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2`** badge whenever a `reference-default` alloy preset is selected (Zero-Fabrication rule!).
   - **`OR-04` Bridgeport Series I DRO Export & Dual `mm`/`in` Readout:** Extend `handleExportTier13D` in `cad.worker.ts` to accept `machineMode: 'manual-knee-mill-dro' | 'cnc-mill' | 'casting-pattern'` (defaulting `'cnc-mill'` for existing callers; setting `wcsCode: 'MANUAL-DRO-ZERO'` in DRO mode), automatically harvesting `extractHoleDroMetadata()` from active non-suppressed document `hole` features into `manualDro.holes` -> `createManufacturingSetupSheet()` (`0` CNC G-code tokens in DRO mode!). Host the `machineMode` selector inside that same default-hidden collapsible `OR-03`/`OR-04` section right after `#tier13dStatus` (above `m44Panel`).
   - **Draft & Scale Default Alignment (`m34c-drafts.ts`):**
     - Update `formatHoleDroPreview` (`m34c-drafts.ts`) to show dual `mm` (`0.001 mm`) & `in` (`0.0001 in`) coordinates (still containing `'M6x1'` and `'CBore'` so `08-01` & `m4-ui-2.test.ts` assertions hold!).
     - Align `computeDefaultDraftFeatureDraft` `angleDeg` from `'3'` -> `'2'` (`2.0°` `investmentBrassHardware`, matching `SurfaceAnalysisPanel`; note `08-01` explicitly clicks `pm-draft-preset-sand` so `08-01.png` stays `0.0000%` identical!).
     - Align `computeDefaultScaleBodyDraft` `factor` from `'1.02'` -> `'1.0'` (neutral `1:1`) with explicit `reference-default` alloy quick-fill buttons (`C83600 1.0156×`, `316L 1.0215×`, `Ag925 1.030×`).

5. **Automated Unit, E2E & ADR `013` Layer 2 Visual Verification (`Q-05`, `E-05`, `P-18`):**
   - **Unit Tests (`packages/app/tests/**`):** Cover `assembly-panel` state/tree/BOM formatting, 2D spline & `G2` flows in `sketch-session` / `sketch-overlay`, widened `Extrude`/`Sweep` draft validation, `OR-03` reciprocal `L_cad / L_metal` calibration + `reference-default` badge logic, `OR-04` dual `mm`/`in` DRO formatting & `2°`/`1.0` default alignment, and confirm `m4-studio-and-heatmap.test.ts` Single-Side Worker Guard passes with `0` exemptions.
   - **Playwright E2E (`packages/app/e2e/w5-ui.spec.ts`):** Exercise Assembly Tree/BOM/Mass/XCAF STEP export, 2D Sketch Spline + `G2` commit + undo/redo, widened Extrude (thin + taper) & Sweep (twist), and `OR-03` casting shrink STL + `OR-04` Bridgeport DRO setup-sheet export (`0` G-code tokens) with `E-05` `0` console/page/WebGL errors.
   - **ADR `013` Layer 2 Hands-On Script (`09-w5-assembly-spline-extents`):**
     - Author `docs/handson/scripts/09-w5-assembly-spline-extents.md` and `packages/app/handson/scripts/09-w5-assembly-spline-extents.handson.ts` (4 real-input steps, `0` forbidden `window.__*` hooks verified by `assertNoForbiddenHooks`):
       1. `09-01`: Open `Assembly` panel -> load multi-level assembly preset -> toggle subassembly visibility -> verify live `THREE.InstancedMesh` viewport highlight, BOM table, and parallel-axis mass/CoM readout.
       2. `09-02`: Enter 2D Sketch on XY -> draw multi-point Fit-Point Spline + tangent/adjacent curve -> apply `G2` constraint -> verify smooth SVG spline curve, dashed control polygon, and `G2` badge.
       3. `09-03`: Open widened `Extrude` PM -> enable thin-wall + `5°` taper -> commit -> verify drafted hollow 3D solid & `Ctrl+Z`/`Ctrl+Y`.
       4. `09-04`: Open `StudioDrawer -> Tier-1 Export` -> expand the `OR-03`/`OR-04` toggle panel right after `#tier13dStatus` (above `m44Panel`) -> select `C83600` casting shrink preset (verifying `Uncalibrated Reference Default` badge) & `Manual Knee Mill (Bridgeport DRO)` mode -> run setup-sheet export (`0` G-code tokens).
     - Run `npm run test:handson:prove-failure -- --script=09` (`4/4 PROVED_FAIL`), inspect all `4/4` full-size PNGs on the primary high-reasoning model, commit approved baselines under `docs/handson/goldens/09-w5-assembly-spline-extents/` (`golden(09-w5-assembly-spline-extents): approve ...`), run full `01`–`09` regression (**`46/46 PASS`**, `01`–`08` goldens byte-identical!), and commit `docs/handson/reports/<YYYY-MM-DD>-wave-5-track-c-<commit>.md`.

## Non-Goals
- Do not build interactive `M5.2` Mate/Interference UI or `M5.3` Sheet-Metal/HLR Preview UI (those queue cleanly into Wave 6 after Tracks A & B merge).
- Do not edit `packages/app/{vite.config.ts,vite.perf.config.ts,pwa-sw-plugin.ts,package.json,playwright.config.ts}`, `packages/app/perf/**`, `packages/app/handson/harness.ts`, or `docs/handson/goldens/01-*`..`08-*`.
- Do not modify `packages/{kernel,assembly,interchange,leather,horology,cam}/**` or weaken `P-18` limits.

## Verification Protocol
- Run full Layer 1 automated suite + `P-18 <= 450,000 B` check + Layer 2 desktop hands-on regression:
  ```bash
  npm run verify
  node scripts/check-bundle-size.mjs
  npm run test:handson:prove-failure -- --script=09
  npm run test:handson
  git diff --name-only main..HEAD
  ```
- Confirm `node scripts/check-bundle-size.mjs` reports strictly **3** `.js` assets totaling **`<= 450,000 B` App JS Brotli `q=11`** (`>= 50,000 B` safety margin), `0` edits under `docs/handson/goldens/01-*`..`08-*`, and `P-17 = 0` long tasks.
- **70% Hard Handoff Ceiling (Clean `W5-UI-a`/`W5-UI-b` Checkpoint Valve):** If approaching ~65–70% context before full completion, finish and verify `W5-UI-a` (`M5.1` Assembly/BOM/XCAF UI + `OR-03`/`OR-04` shop-readiness wiring + `npm run verify` green on `feat/wave-5-track-c`), write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-5-track-c.md` (`STATUS: CHECKPOINTED (W5-UI-a)`), and exit cleanly for a fresh `W5-UI-b` turn (2D Sketch Spline/`G2` UI + widened Extrude/Sweep PMs + `09-*` Layer 2 visual approval).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors, `0` warnings, `0` skipped, `E-01` offline COOP/COEP PASS, `E-03` PASS, `E-05` PASS); `node scripts/check-bundle-size.mjs` passes with strictly `3` `.js` assets and App JS Brotli `q=11 <= 450,000 B` (`>= 50 KB` safety margin); `M5.1` Assembly Tree/BOM/Mass/XCAF STEP UI, `M4.1` 2D Sketch Spline/`G2` UI, widened `M3.4c` Extrude/Sweep PMs, and `OR-03`/`OR-04` casting shrink + Bridgeport DRO exports all pass unit and `w5-ui.spec.ts` E2E tests.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `m4-studio-and-heatmap.test.ts` Single-Side Worker Import Guard enforces `0` runtime imports from `@sjcad/{assembly,leather,interchange}` or `@sjcad/kernel` root barrel across **100%** of `packages/app/src/**` outside `worker/cad.worker.ts` (`0` exemptions); Layer 2 `npm run test:handson` passes **46/46** across `01`–`09` (`4/4` `09-*` blank-draw `PROVED_FAIL`, primary-model full-size inspection report committed, `01`–`08` goldens byte-identical); and `git diff --name-only main..HEAD` touches exclusively Track C's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Selecting any `reference-default` casting alloy preset displays the explicit `Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2` warning without fabricating measured shop factors; invalid custom `L_cad`/`L_metal <= 0`, invalid Extrude taper (`|angle| >= 85°`) or thin wall (`<= 0`), incompatible `G2` curve selections, and Bridgeport DRO export with `0` holes surface explicit non-crashing UI diagnostics with `0` CNC G-code tokens and intact undo/redo state.
