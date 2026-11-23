# Active Next Session Prompt — Milestone 2 Slice M2.3b: Inline Dimension Editing, Extrude/Revolve PropertyManagers & Golden UI E2E

> **Status:** ACTIVE NEXT (base: `main` `eb76dd5`; `M2.3a` PR #2 merged with Layer 3 GitHub Actions CI run [`45153517868`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45153517868) green).
> **Goal:** Complete Milestone 2's interactive parametric CAD loop (`sketch -> constrain -> dimension -> extrude/revolve -> edit upstream dimension -> live rebuild -> undo/redo -> STEP export`) in `packages/app` with inline dimension placement/popover editing, Extrude & Revolve PropertyManagers with zero-Worker main-thread ghost previews, persistent 3D committed sketch wireframes with interactive 3D profile picking, M2.3a polish follow-ups, and a golden Watch-Plate / Cut-Pocket / Revolve Playwright E2E suite verified under ADR `009` Layers 1 & 2.

---

## Copy-Ready Prompt (Paste into Your Fresh Gemini Builder Session)

```markdown
## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these repository files in order before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs: `docs/decisions/010-sketcher-ui-and-m3-topology.md`, `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/005-sketch-solver.md`, `docs/decisions/003-workbench-ui.md`
4. Relevant Research Spec: `docs/research/R5-sketcher-ui-and-m3-brep-topology.md` (Part 1, Sections 1.3–1.6, especially the M2.3b ghost preview & `data-testid` contract)
5. Prior Handoff Report: `docs/handoffs/sessions/2026-11-23-m2-3a.md` (including §3 follow-ups)
6. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`
7. Existing source files to inspect before editing:
   - `packages/kernel/src/sketch/sketch-schema.ts` (dimensional constraints: `distance`, `horizontalDistance`, `verticalDistance`, `radius`, `diameter`, `angle`)
   - `packages/kernel/src/sketch/profile-extractor.ts` (`SketchProfileRegion`, `SketchProfileLoop`, `SketchProfileSegment`)
   - `packages/kernel/src/document/feature-schema.ts` (`ExtrudeFeatureParams`, `RevolveFeatureParams`, `ExtrudeExtent`, `RevolveAxis`, `BooleanOperationKind`)
   - `packages/app/src/sketch/sketch-session.ts`, `sketch-overlay.ts`
   - `packages/app/src/viewport/viewport.ts`
   - `packages/app/src/ui/state.ts`, `property-manager.ts`, `ribbon.ts`, `dom.ts`, `feature-tree.ts`
   - `packages/app/src/main.ts`, `styles.css`
   - `packages/app/e2e/sketcher.spec.ts`, `viewport.spec.ts`, `workbench.spec.ts`

- **Active Slice ID:** `M2.3b`
- **Target Git Branch:** `feat/m2-3b-dimensions-and-extrude-revolve-ui` (create from verified `main` `eb76dd5`)
- **Slice Classification:** `UI-touching` (ADR 009 Layer 1 headless `npm run verify` + **mandatory Layer 2 Live Browser Visual QA via `browser` subagent** + Layer 3 `gh` preflight)
- **Active Precision Profiles & Display Units Tested:** `horology` (`1e-4 / 1e-6 mm`), `machining` (`1e-3 / 1e-5 mm`, default), `leather` (`5e-2 / 1e-4 mm`); Display Units `mm` (default), `um` (`µm`), `in`

## Goal
Based on the repository context, ADR 010, ADR 009, ADR 003, R5 Part 1, and M2.3a follow-ups above, implement **Milestone 2 Slice M2.3b** end-to-end in `packages/app` (zero edits needed to `packages/kernel`, preserving 100% headless separation): inline driving/driven dimension placement & popover editing, Extrude & Revolve PropertyManagers with instant main-thread translucent ghost previews, persistent 3D committed sketch wireframes with interactive 3D profile picking, the 3 M2.3a polish follow-ups, and a golden UI E2E test suite verifying the full parametric CAD loop through STEP export with zero console/page/WebGL errors.

## Exact Scope & File Plan

### 1. `packages/app` — Inline Dimension Placement & Popover Editing
1. **`packages/app/src/sketch/sketch-session.ts`:**
   - Extend `SketchToolId` to include `'dimension'` (`D` hotkey).
   - Expose active dimension-edit state (`editingDimensionId: SketchConstraintId | null`) and dimension placement/mutation methods on `SketchSessionController`:
     - **Dimension tool (`dimension`) state machine:**
       - Clicking a **line** creates a driving `distance` constraint (`pointAId: line.startPointId, targetKind: 'point', targetId: line.endPointId, value: currentLengthMm`) and immediately opens inline editing for that constraint.
       - Clicking a **circle** or **arc** creates a driving `radius` constraint (`entityId, value: currentRadiusMm`) and immediately opens inline editing (also support editing existing `diameter` constraints).
       - Clicking **2 points** creates a driving `distance` (or `horizontalDistance` / `verticalDistance` when explicitly selected or inferred) constraint (`value: currentDistMm`) and opens inline editing.
       - Clicking **2 lines** creates a driving `angle` constraint (`lineAId, lineBId, valueRad: currentAngleRad`) and opens inline editing.
     - **Value editing & unit conversion:** Accept user input in active `DisplayUnit` (`mm`/`um`/`in`, converted to canonical `mm` via `@sjcad/kernel`'s `toCanonicalMm`) for linear/radius/diameter dimensions and degrees (`°`, strictly in `(0, 180)`) converted to radians (`valueRad`) for `angle`. Reject non-finite or non-positive values without mutating state.
     - **Driving / Driven toggle:** Support toggling `driving: boolean` on dimensional constraints (driven dimensions show parenthesized e.g. `(15.00 mm)` and `data-state="driven"`).
     - **Atomic Undo/Redo:** Each dimension creation, value edit, or driving toggle pushes ONE atomic entry to the sketch-local undo stack and invokes `solveSketchPreview(..., extractProfiles: true)`.
2. **`packages/app/src/sketch/sketch-overlay.ts`:**
   - Add a sibling `<div class="sketch-dimension-layer" data-testid="sketch-dimension-layer">` mounted inside `.viewport-stage` above `sketch-overlay` (`pointer-events: none` on container, `pointer-events: auto` on dimension badges and active popover).
   - Pool dimension label buttons in `Map<SketchConstraintId, HTMLButtonElement>` and SVG witness/leader lines in a matching SVG pool — mutate positions/text/datasets in place during 60 FPS drag/pan/zoom with **zero per-frame DOM node recreation**.
   - Each dimension label carries `data-testid="sketch-dim-label-<constraintId>"`, `data-kind="<kind>"`, `data-driving="true|false"`, `data-state="active|redundant|conflicting|driven"`, displaying the formatted value in active `DisplayUnit` (`formatLength` for lengths/radii/diameters with `R`/`Ø` prefix, `${deg.toFixed(1)}°` for angles; parenthesized when `driving === false`). Clicking or double-clicking a label opens the inline popover editor.
   - Mount one reusable inline popover `<form>` containing `<input data-testid="sketch-dim-input">` + driving/driven toggle button positioned at the active dimension's projected screen coordinates (`Enter` commits & re-solves, `Escape` cancels cleanly without mutating the sketch or exiting Sketch Mode).
3. **`packages/app/src/ui/dom.ts`, `ribbon.ts`, `main.ts`:**
   - Add `'dimension'` icon to `dom.ts` and `sketch-tool-dimension` button (`Dim`, hotkey `D`) to the `DRAW` group in `ribbon-panel-sketch`.
   - Mount `sketchOverlay.dimensionLayerElement` inside `.viewport-stage` and wire `D` hotkey (while sketching and not inside an `<input>`).

### 2. `packages/app` — 3D Committed Sketch Wireframes, 3D Profile Picking & M2.3a Polish Follow-Ups
1. **`packages/app/src/viewport/viewport.ts`:**
   - **Follow-up Fix (`#planarFacesPromises` cache eviction):** In `#ensurePlanarFacesLoaded(featureId)`, attach a `.catch((err) => { if (revision === this.#evaluationRevision) { this.#planarFacesPromises.delete(featureId); } throw err; })` so transient Worker RPC failures never stick for a document revision.
   - **Persistent 3D Committed Sketch Wireframes (`#sketchesGroup`):**
     - On `setEvaluation(...)`, render every visible `feature.kind === 'sketch'` in 3D space by transforming its solved `feature.solveResult.entities` (lines + sampled 48-segment circles and arcs) onto `feature.frame` (`origin + u*xAxis + v*yAxis`). Render non-construction curves in crisp cyan/blue (`#38bdf8`, highlighted `#facc15` when sketch selected) and construction curves in muted dashed slate (`#94a3b8`).
     - Hide the active sketch's 3D wireframe while editing that sketch in orthographic 2D mode (so it never visually collides with the SVG overlay), and restore on exit.
   - **Interactive 3D Sketch Profile Picking (`setProfilePickMode`):**
     - Render translucent planar `THREE.ShapeGeometry` meshes (with `THREE.Path` holes from `SketchProfileRegion.outerLoop` / `holeLoops`) on each visible sketch's `SketchPlaneFrame` when Extrude or Revolve PropertyManager is open, highlighting selected profiles (`#38bdf8` / `#fbbf24`) and allowing left-click in the 3D viewport to toggle `profileIds` directly in the active PropertyManager draft.
   - **Main-Thread Translucent Extrude & Revolve Ghost Previews (Zero Worker Traffic — R5 §1.6):**
     - Extend `PreviewPrimitive` (or introduce `PreviewGeometry` union) to include `'extrude'` and `'revolve'` preview payloads carrying `frame`, selected `profiles: readonly SketchProfileRegion[]`, `operation`, and extent/axis/angle parameters.
     - **Extrude ghost:** Build `THREE.ExtrudeGeometry({ depth, bevelEnabled: false, curveSegments: 24 })` from each profile's `outerLoop` + `holeLoops`, offset along `±normal` (or `-depth / 2` for `symmetric`; for `through`, span scene bounding box + margin), transform with the 4×4 matrix of `SketchPlaneFrame`, and style translucent amber (`#fbbf24` for `new`/`join`), red-tinted (`#f87171` for `cut`), or cyan (`#38bdf8` for `intersect`) with `EdgesGeometry`.
     - **Revolve ghost:** Sample closed profile loops in 2D into `(radialDist, axialCoord)` coordinates relative to the resolved `RevolveAxis` (`sketchLine` or `explicit2D`) and construct `THREE.LatheGeometry` (with `phiLength = angleRad`, direction sign / symmetric start offset, transformed into world space from `SketchPlaneFrame` + axis basis). Guard degenerate zero-radius/zero-point loops cleanly so zero NaNs or WebGL errors occur.
     - Dispose all sketch wireframe, profile pick, and ghost preview geometries/materials cleanly in `#clearBodies()` / `#clearPreview()` / `dispose()`.
2. **`packages/app/src/styles.css`:**
   - **Follow-up Fix (`.viewport-controls` narrow-width overflow):** Constrain `.viewport-controls` with `max-width: calc(100% - 16px); overflow-x: auto; scrollbar-width: thin;` so docked narrow viewport widths (`~633 px`) never clip its left/right edges.
   - Style `.sketch-dimension-layer`, `.sketch-dim-label` (color-coded by `data-state`), `.sketch-dim-popover` / `.sketch-dim-input`, and Extrude/Revolve PropertyManager profile chips & selects cleanly in the dark CAD workbench theme.

### 3. `packages/app` — Extrude & Revolve PropertyManagers & Feature Tree / Timeline Integration
1. **`packages/app/src/ui/state.ts`:**
   - Extend draft union: `export type FeatureDraft = PrimitiveDraft | ExtrudeDraft | RevolveDraft` (keep `PrimitiveDraft` exported for compatibility).
   - Add `computeDefaultExtrudeDraft(evaluation, selectedFeatureId, displayUnit)` and `computeDefaultRevolveDraft(evaluation, selectedFeatureId, displayUnit)`:
     - Auto-select the currently selected sketch (if any) or the latest sketch feature with closed profiles.
     - For Revolve, auto-select the first construction line in that sketch as default `sketchLine` axis (falling back to first line entity, or explicit sketch `Y` axis `[0,0] -> [0,1]`).
     - Auto-populate `targetFeatureIds` for `join`/`cut`/`intersect` (and `through` extent) from upstream visible solid bodies before the feature.
   - Extend `createDraftFromFeature(feature, displayUnit)` and `validateDraft(draft, evaluation, displayUnit)` to produce exact `FeatureInput`, `FeatureUpdatePatch`, and main-thread `PreviewPrimitive`/`PreviewGeometry` for `'extrude'` and `'revolve'` (converting `distance` from `DisplayUnit` -> canonical `mm` via `toCanonicalMm`, and `angleDeg` -> `angleRad` in `(0, 2π]`).
2. **`packages/app/src/ui/property-manager.ts`:**
   - Support `'extrude'` and `'revolve'` drafts alongside `'box' | 'cylinder' | 'sphere'` (preserving all existing M1 `pm-input-*` testids intact!).
   - Render exact R5 §1.6 `data-testid` controls:
     - **Extrude:** `pm-extrude-sketch-select`, `pm-extrude-profile-list` (with per-profile toggle buttons/checkboxes `pm-profile-item-<profileId>` showing area & hole count), `pm-extrude-operation` (`new|join|cut|intersect`), `pm-extrude-extent` (`blind|symmetric|through`), `pm-extrude-direction` (`normal|reverse` or `normal|reverse|both` for `through`), `pm-extrude-depth` (unit-aware label/input, disabled/hidden when `through`), and target-body selector (`pm-extrude-target-select`) when `operation !== 'new'` or `extent === 'through'`.
     - **Revolve:** `pm-revolve-sketch-select`, `pm-revolve-profile-list`, `pm-revolve-axis-select` (sketch lines with construction tag + explicit Sketch X/Y axes), `pm-revolve-angle` (degrees `(0, 360]`), `pm-revolve-direction` (`positive|negative|symmetric`), `pm-revolve-operation` (`new|join|cut|intersect`), and target-body selector when `operation !== 'new'`.
   - Ensure dynamic field visibility (e.g., switching `sketchFeatureId`, `extent`, or `operation`) updates cleanly without stealing focus from active numeric inputs.
3. **`packages/app/src/ui/ribbon.ts` & `packages/app/src/main.ts`:**
   - Add `create-extrude-btn` (`Extrude`, icon `'extrude'`) and `create-revolve-btn` (`Revolve`, icon `'revolve'`) in `SOLID` ribbon tab (`CREATE FEATURE` group).
   - Wire Feature Tree & Timeline edit/double-click on `'extrude'` and `'revolve'` features to re-open their PropertyManager in `'edit'` mode with live ghost preview and atomic `UPDATE_FEATURE` commit.
   - Keep `Box`/`Cylinder`/`Sphere` creation, edit, visibility, delete, undo/redo, and STEP export behavior 100% unchanged.

### 4. Verification Tests
- **Vitest (`packages/kernel`):** Confirm all 39 existing Vitest tests pass (`getActiveShapeCount() === 0`, `boundaries.test.ts` green). If any pure-TS helper is added in `packages/app`, keep unit/build checks strict across all 5 tsconfigs.
- **Playwright (`packages/app/e2e/`):**
  1. Keep `viewport.spec.ts`, `workbench.spec.ts`, and `sketcher.spec.ts` passing 100% unmodified.
  2. Create **`packages/app/e2e/sketch-to-solid.spec.ts`** covering the complete parametric CAD golden workflow:
     - Switch to `horology` precision profile, delete starter `Box 1` (so total volume reflects the watch plate cleanly), start a Sketch on `Top (XY)`.
     - Draw concentric outer circle (`R ≈ 15 mm`) + inner jewel hole (`r ≈ 2 mm`), apply `dimension` tool (`sketch-tool-dimension`) to place driving `radius` dimensions, edit exact values `15` and `2` via `sketch-dim-label-*` / `sketch-dim-input` + `Enter`, verify `sketch-dof-badge` updates, and `Finish Sketch`.
     - Verify 3D committed sketch wireframe renders in 3D view; open `SOLID -> Extrude` (`create-extrude-btn`), verify PropertyManager controls (`pm-extrude-sketch-select`, `pm-extrude-profile-list`, `pm-extrude-operation`, `pm-extrude-extent`, `pm-extrude-depth`), set `blind` `1.2 mm` (`operation: 'new'`), confirm `OK`, and assert analytical volume `1.2 * Math.PI * (225 - 4) = 833.15 mm³` (`< 0.5 mm³` tolerance against readout).
     - **Upstream Dimension Edit -> Live Downstream Rebuild:** Re-open `Sketch 1` from Feature Tree (`tree-feature-edit-*`), edit outer radius from `15` to `12` via `sketch-dim-label-*` / `sketch-dim-input`, `Finish Sketch`, and assert `Extrude 1` volume automatically rebuilds to `1.2 * Math.PI * (144 - 4) = 527.79 mm³`!
     - **Planar-Face Cut Pocket:** Start `Sketch 2` on `Extrude 1`'s top planar face via `faceGroups` picking, draw a centered `4 × 2 mm` rectangle, dimension width `4` & height `2`, `Finish Sketch`, open `Extrude` with `operation: 'cut'`, `extent: 'through'` (or `blind` `1.2 mm`), confirm `OK`, and assert volume decreases by `9.60 mm³` to `518.19 mm³` (`±0.5 mm³`).
     - **Revolve Feature Flow:** Create `Sketch 3` on `Front (XZ)` with a closed rectangle offset from a construction centerline (`x = 20..24, y = 0..4` around centerline `x = 18` or Sketch Y axis), `Finish Sketch`, open `SOLID -> Revolve` (`create-revolve-btn`), set `360°`, `operation: 'new'`, confirm `OK`, and verify `Revolve 1` appears in Feature Tree & Timeline with expected Pappus volume increase.
     - **Undo/Redo + ISO-10303-21 STEP Export:** Verify document `Ctrl+Z` / `Ctrl+Y` cleanly undoes and redoes the solid features, export STEP (`export-step-btn`) verifying `step-status` `data-step-valid="true"`, `webgl-status === 'OK (0)'`, `consoleErrors === []`, and `pageErrors === []`.

## Non-Goals (Anti-Scope-Drift)
- Do not modify `packages/kernel` unless a genuinely blocking bug is discovered (and if so, log it clearly; all M2.2 Extrude/Revolve/Dimension solver APIs are already verified and exported).
- Do not implement Milestone 3 features (Fillet, Chamfer, Shell, Sweep, Loft, `EvolutionData.*Indexed` persistent naming, `clipper2-ts`, SVG/DXF exporters) — reserved for `M3.1` / `M3.2`.
- Do not add external npm runtime dependencies, weaken numeric tolerances, skip tests, or modify existing assertions in `viewport.spec.ts`, `workbench.spec.ts`, or `sketcher.spec.ts`.

## Zero-Compaction Context Budget Rule
- Target completing this slice within **45–65% context**.
- Hard ceiling: **70% context**. Never rely on context compaction.
- If approaching ~70% context before full completion: stop adding code immediately, ensure the branch builds cleanly (or commit WIP labeled `wip(m2.3b): checkpoint`), write a complete handoff report to `docs/handoffs/sessions/<YYYY-MM-DD>-m2-3b.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and exit cleanly for `@planner`.

## Execution & Verification Protocol
1. Create/switch to branch `feat/m2-3b-dimensions-and-extrude-revolve-ui` from verified `main` (`eb76dd5`).
2. Implement cleanly in vertical increments, running `npm run typecheck` after each increment:
   - Increment A: Inline dimension tool (`sketch-session.ts`), pooled `sketch-dimension-layer` & popover `<input>` (`sketch-overlay.ts`), `sketch-tool-dimension` ribbon button (`dom.ts`, `ribbon.ts`, `main.ts`, `styles.css`).
   - Increment B: 3D committed sketch wireframes, 3D profile picking, main-thread Extrude/Revolve ghost previews, `#planarFacesPromises` `.catch` eviction (`viewport.ts`), and `.viewport-controls` narrow-width overflow fix (`styles.css`).
   - Increment C: Extrude & Revolve PropertyManagers (`state.ts`, `property-manager.ts`, `ribbon.ts`, `main.ts`) + Feature Tree / Timeline edit re-entry.
   - Increment D: `packages/app/e2e/sketch-to-solid.spec.ts` golden E2E suite.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck` 5/5 tsconfigs, Vitest 39+ tests with `getActiveShapeCount() === 0`, Vite production build, headless Playwright E2E across all 4 specs with 0 console/page/WebGL errors and 0 skipped tests).
4. **Layer 2 (Mandatory Live Visual Browser Playtest — UI-Touching Slice per ADR 009):**
   - Start `npm run preview --workspace=@sjcad/app` as a background daemon (`http://127.0.0.1:4173`).
   - Invoke Antigravity's built-in `browser` subagent (`/browser`) to visually verify: narrow-width `.viewport-controls` no-clip check -> Sketch on Origin plane -> place & edit inline dimensions via `sketch-dim-label-*` / `sketch-dim-input` -> `Finish Sketch` (confirm 3D sketch wireframe visible) -> `Extrude` PropertyManager (confirm translucent amber ghost preview + live depth update) -> confirm solid -> re-open sketch, edit dimension, confirm downstream 3D solid updates -> `Revolve` PropertyManager ghost preview & commit -> `Export STEP` valid -> `WebGL OK (0)` and 0 console/page errors, capturing host-verified `BROWSER_HOST_FACTS` screenshot evidence.
   - Stop the preview daemon cleanly afterward.
5. **Layer 3 (GitHub Actions CI Preflight):** Run `command -v gh && gh auth status` (or `/home/dac/.local/share/mise/installs/gh/latest/gh_2.105.0_linux_amd64/bin/gh auth status`) and record exact readiness honestly (do not push to remote unless explicitly requested).
6. Invoke `@verifier` to independently audit `git diff`, zero `packages/kernel` DOM/Three.js imports, pooled dimension DOM mutation, zero-Worker ghost previews, atomic undo/redo, and Layer 1–3 evidence against `NORTH-STAR.md`, `01-sjcad-invariants.md`, ADR 009, and ADR 010.
7. Commit verified changes on `feat/m2-3b-dimensions-and-extrude-revolve-ui`, update `docs/handoffs/CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-m2-3b.md`, and end with a copy-ready Coordinator/Planner Next Chat Prompt per `.agents/rules/04-next-chat-prompt.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Layer 1 Contract & Golden Accuracy):** `npm run verify` passes 100% headless (`5/5` tsconfigs, all Vitest suites green with `getActiveShapeCount() === 0`, Vite production build green, and all 4 Playwright specs — `viewport.spec.ts`, `workbench.spec.ts`, `sketcher.spec.ts`, and new `sketch-to-solid.spec.ts` — passing with exact analytical Watch-Plate / Cut-Pocket / Revolve volumes, live upstream-dimension rebuild, valid STEP export, 0 skipped tests, and 0 console/page/WebGL errors).
- **Check 2 (Layer 2 Visual QA & Architectural Boundary Guard):** Mandatory ADR 009 Layer 2 live `browser` subagent playtest passes with host-verified screenshot evidence showing inline dimension popover editing, persistent 3D committed sketch wireframes, translucent Extrude/Revolve ghost previews, updated solids, and unclipped `.viewport-controls`; `@verifier` confirms zero DOM/Three.js imports in `packages/kernel`, pooled SVG/dimension overlay rendering, zero-Worker ghost previews, `#planarFacesPromises` `.catch` eviction, atomic undo/redo, and zero Milestone 3 spillover.
- **Check 3 (Layer 3 Honesty & Handoff Guard):** Session completes below 70% context with zero compaction, writes `docs/handoffs/sessions/<YYYY-MM-DD>-m2-3b.md`, records real Layer 3 `gh` preflight / CI status honestly without fabrication, and explicitly documents any edge cases observed.
```

---

## Strategic Alignment Brief (Planner Calibration)
- **What Changed & Why:**
  - Grounded every target file, TypeScript contract (`SketchConstraint` dimensional variants, `ExtrudeFeatureParams`, `RevolveFeatureParams`, `SketchProfileRegion`), and R5 §1.6 `data-testid` directly in the merged post-`M2.3a` codebase (`eb76dd5`), keeping `packages/kernel` untouched and 100% headless.
  - Folded in all 3 `M2.3a` verification follow-ups (`.viewport-controls` narrow-width overflow fix, persistent 3D committed sketch wireframes + 3D profile picking, and `#planarFacesPromises` `.catch` cache eviction) cleanly alongside inline dimensions and Extrude/Revolve PropertyManagers with main-thread ghost previews.
  - Sized strictly for 45–65% context with explicit Non-Goals fencing off Milestone 3 (`M3.1` persistent topology / Fillet / Chamfer / Shell and `M3.2` `clipper2-ts` SVG/DXF exporters).
- **3 Binary Pass/Fail Verification Checks:** Embedded directly in `Definition of Done` above (Layer 1 Contract & Golden Accuracy, Layer 2 Visual QA & Architectural Boundary Guard, Layer 3 Honesty & Handoff Guard).
