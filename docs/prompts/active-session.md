# Active Next Session Prompt — Milestone 2 Slice M2.3a: Interactive 2D Sketcher Workbench UI

> **Status:** ACTIVE NEXT (base: `main` `4087943` + ADR `010`; `M2.2` PR #1 merged with Layer 3 CI run `45142687537` green).
> **Goal:** Deliver SJ Cad's interactive 2D parametric Sketcher workbench in `packages/app` (plus minimal 2-file `faceGroups` evaluation plumbing in `packages/kernel`), featuring Precision Profile & Display Unit switching, zero-copy `faceGroups` planar-face & origin-plane picking, orthographic normal-to-sketch camera alignment, a pooled zero-allocation HTML/SVG 2D sketch overlay with drawing/constraint tools and closed-profile highlighting, 60 FPS latest-wins Worker drag-to-solve with atomic undo/redo, and full ADR `009` Layer 1 + Layer 2 live visual browser verification.

---

## Copy-Ready Prompt (Paste into Your Fresh Gemini Builder Session)

```markdown
## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these repository files in order before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs: `docs/decisions/010-sketcher-ui-and-m3-topology.md`, `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/005-sketch-solver.md`, `docs/decisions/003-workbench-ui.md`
4. Relevant Research Spec: `docs/research/R5-sketcher-ui-and-m3-brep-topology.md` (Part 1, Sections 1.1–1.6)
5. Prior Handoff Report: `docs/handoffs/sessions/2026-11-22-m2-2.md`
6. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`
7. Existing source files to inspect before editing:
   - `packages/kernel/src/port/brep-kernel.ts`
   - `packages/kernel/src/document/document-session.ts`
   - `packages/kernel/src/precision/precision-profile.ts`
   - `packages/kernel/src/sketch/sketch-schema.ts`
   - `packages/app/src/worker/protocol.ts`, `cad.worker.ts`, `cad-client.ts`
   - `packages/app/src/viewport/viewport.ts`, `reference-geometry.ts`, `camera-views.ts`
   - `packages/app/src/ui/ribbon.ts`, `state.ts`, `dom.ts`, `viewport-controls.ts`, `feature-tree.ts`
   - `packages/app/src/main.ts`, `styles.css`
   - `packages/app/e2e/viewport.spec.ts`, `workbench.spec.ts`

- **Active Slice ID:** `M2.3a`
- **Target Git Branch:** `feat/m2-3a-sketcher-workbench-ui` (create from current verified `main`)
- **Slice Classification:** `UI-touching` (ADR 009 Layer 1 headless `npm run verify` + **mandatory Layer 2 Live Browser Visual QA via `browser` subagent** + Layer 3 `gh` preflight)
- **Active Precision Profiles & Display Units Tested:** `horology` (`1e-4 / 1e-6 mm`), `machining` (`1e-3 / 1e-5 mm`, default), `leather` (`5e-2 / 1e-4 mm`); Display Units `mm` (default), `um` (`µm`), `in`

## Goal
Based on the repository context, ADR 010, ADR 009, ADR 005, and R5 Part 1 above, implement **Milestone 2 Slice M2.3a (Interactive 2D Sketcher Workbench UI)** end-to-end with strict headless kernel separation, zero-copy `faceGroups` transfer, crisp zoom-invariant SVG sketching, 60 FPS latest-wins Worker drag-to-solve, deterministic sketch-local and document-level undo/redo, and zero console/page/WebGL errors.

## Exact Scope & File Plan

### 1. `packages/kernel` (Minimal Headless Plumbing — Zero DOM / Three.js)
1. **`packages/kernel/src/port/brep-kernel.ts`:**
   - Add optional `readonly faceGroups?: Int32Array | undefined` and `readonly faceCount?: number | undefined` to `TessellatedMesh` (so `TessellatedMeshWithFaces extends TessellatedMesh` narrows them cleanly to required with zero breaking changes).
2. **`packages/kernel/src/document/document-session.ts`:**
   - Update `#buildEvaluation()` to call `this.#kernel.tessellateWithFaces(cached.shapeId, tessellationOptions)` for active visible solids so every `DocumentEvaluation` solid mesh carries canonical normalized `[triStart, triCount, faceIndex]` triples without double tessellation.
   - Keep `packages/kernel` 100% headless (`boundaries.test.ts` and `getActiveShapeCount() === 0` green).

### 2. `packages/app` — Worker Protocol & 60 FPS Coalescing Bridge
1. **`packages/app/src/worker/protocol.ts`:**
   - Import `PlanarFaceInfo`, `PrecisionProfileId`, `SketchConstraint`, `SketchDragTarget`, `SketchEntity`, `SketchProfileRegion`, and `SketchSolveResult` directly from `@sjcad/kernel` (do not duplicate `PlanarFaceInfo`; `PlanarFaceInfo.frame.origin` is the exact OCCT surface CoM used for `PlanarFaceSelector.centroidHint`).
   - Add optional `precisionProfile?: PrecisionProfileId | undefined` to `INIT`.
   - Add requests `INSPECT_PLANAR_FACES` (`{ featureId }`) and `SOLVE_SKETCH_PREVIEW` (`{ entities, constraints, precisionProfile, dragTarget?, extractProfiles? }`), plus success responses `PLANAR_FACES_INSPECTED` (`{ featureId, faces: readonly PlanarFaceInfo[] }`) and `SKETCH_SOLVED` (`{ solveResult, profiles: readonly SketchProfileRegion[] | null, durationMs }`).
2. **`packages/app/src/worker/cad.worker.ts`:**
   - Forward `request.precisionProfile` into `new DocumentSession(...)` on `INIT`.
   - Extend `collectMeshTransferables(evaluation)` to include `feature.mesh.faceGroups.buffer` when defined (zero-copy `Transferable`).
   - Handle `INSPECT_PLANAR_FACES` via `requireSession().getFeaturePlanarFaces(request.featureId)`.
   - Handle `SOLVE_SKETCH_PREVIEW` directly on the fast path (without chaining onto the OCCT `operationQueue`, since it is pure-TS and stateless): resolve `const profile = getPrecisionProfile(request.precisionProfile)`, invoke `createDoglegSketchSolver().solve(request.entities, request.constraints, { profile, ...(request.dragTarget !== undefined ? { dragTarget: request.dragTarget } : {}) })` (respecting `SketchSolveOptions.profile: PrecisionProfile` and `exactOptionalPropertyTypes: true`), and optionally run `extractSketchProfiles(solveResult.entities, profile.loopWeldToleranceMm)` when `request.extractProfiles` is true.
3. **`packages/app/src/worker/cad-client.ts`:**
   - Allow `init(initialFeatures?, documentName?, precisionProfile?)` to optionally forward `precisionProfile` in the `INIT` request.
   - Add `inspectPlanarFaces(featureId: FeatureId): Promise<readonly PlanarFaceInfo[]>`.
   - Add `solveSketchPreview(payload): Promise<SketchSolvePreviewResult | null>` backed by a dedicated **single-slot latest-wins coalescer** (at most 1 in-flight + 1 queued latest request; any superseded queued slot resolves cleanly to `null` with zero unhandled rejections).

### 3. `packages/app` — Dual-Camera Viewport & Planar Face / Origin Plane Picking
1. **`packages/app/src/viewport/reference-geometry.ts`:**
   - Tag each origin plane mesh with `userData['originPlaneId'] = id` (`'front' | 'top' | 'right'`) and expose `getOriginPlaneMeshes(): readonly THREE.Mesh[]` plus a temporary pick-mode visibility helper so Origin planes are clickable in Plane/Face Pick Mode.
   - Lock the explicit mapping between viewport `OriginPlaneId` and `@sjcad/kernel`'s `OriginPlaneId`: `'top' -> 'XY'`, `'front' -> 'XZ'`, `'right' -> 'YZ'`.
2. **`packages/app/src/viewport/viewport.ts`:**
   - Store `readonly faceGroups: Int32Array | null` on `BodyRenderGroup` and export `lookupFaceGroup(faceGroups: Int32Array, hitTriangleIndex: number)` ($O(\log F)$ binary search on monotonic `[triStart, triCount, faceIndex]`).
   - Implement Plane/Face Pick Mode (`setPlanePickMode(active, callbacks)`): raycast visible solid meshes and Origin planes on hover/click, resolve planar faces against lazily cached `INSPECT_PLANAR_FACES` metadata, render hover feedback with a single pooled polygon-offset `THREE.Mesh` (`#38bdf8`, `opacity: 0.30`, `polygonOffsetFactor: -2, polygonOffsetUnits: -2`), suppress highlight on non-planar faces, and emit exact `SketchPlaneRef` (`origin` or `planarFace` using `info.faceIndex`, `info.frame.normal`, `info.frame.origin`).
   - Add dedicated `#orthoCamera: THREE.OrthographicCamera` and dedicated `#sketchControls: OrbitControls` (`enableRotate = false`, `enablePan = true`, `enableZoom = true`, `screenSpacePanning = true`, `mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN }`) alongside the existing perspective `#camera` (or renamed `#perspectiveCamera`) / `#controls`, tracking `#activeCamera`.
   - Implement `enterSketchView(frame: SketchPlaneFrame, profileId: PrecisionProfileId)` (save 3D camera pose, disable `#controls`, align `#orthoCamera` along `+frame.normal` with `camera.up = frame.yAxis`, profile-calibrated initial `baseHalfH` `10 / 50 / 150 mm`, negative `near`), `alignNormalToSketch()`, `exitSketchView()` (restore exact 3D perspective pose & re-enable `#controls`), and projection helpers (`projectSketchToScreen(u, v)`, `screenToSketch(clientX, clientY)`, `getMmPerPx()`), notifying listeners on sketch camera pan/zoom/resize so the SVG overlay tracks seamlessly and `ViewCube` stays synced.

### 4. `packages/app` — Pooled SVG 2D Sketch Overlay, Tools & Workbench UI
1. **Create `packages/app/src/sketch/sketch-snapping.ts`:**
   - Implement priority-ordered screen-space-radius snapping (`mmPerPx`-scaled): (1) Origin `(0, 0)` `10 px`, (2) Existing point `10 px`, (3) Line midpoint `8 px`, (4) On-curve line/circle/arc `8 px`, (5) H/V/Perpendicular/Tangent alignment `±3.5°`, (6) Adaptive 1–2–5 grid in active `DisplayUnit` `6 px` (suppressed while `Alt` held).
2. **Create `packages/app/src/sketch/sketch-session.ts`:**
   - Manage active sketch authoring state: `planeRef`, `frame`, `editingFeatureId` (`null` for new sketch, or existing sketch ID), `entities`, `constraints`, `solveResult`, `profiles`, `activeTool` (`'select' | 'line' | 'rectangle' | 'circle' | 'arc' | 'point'`), `constructionMode`, `selectedEntityIds`, `selectedConstraintIds`, and a **local sketch-level undo/redo stack** (`canUndo`, `canRedo`, `undo()`, `redo()`).
   - Implement interactive drawing tools:
     - `select`: click select, Shift multi-select, drag points via `solveSketchPreview` at 60 FPS with `preDragEntities` snapshot on `pointerdown` and **1 atomic sketch-history push + `extractProfiles: true` on `pointerup`**.
     - `line`: chained polyline segments with auto-point reuse and auto `horizontal` / `vertical` / `perpendicular` / `tangent` inference; `Esc` or closing loop ends chain.
     - `rectangle`: 2-corner rectangle emitting 4 shared points + 4 lines + 2 `horizontal` + 2 `vertical` constraints (matching `createRectangleSketchPrimitives` topology).
     - `circle`: center -> circumference point.
     - `arc`: 3-point arc (start -> end -> through-point computing exact center, radius, and `ccw`).
     - `point`: standalone sketch point.
   - Support `construction` toggle (`X`), Delete/Backspace cascading constraint cleanup, and applying core geometric constraints (`coincident`, `horizontal`, `vertical`, `parallel`, `perpendicular`, `tangent`, `equal`, `concentric`, `midpoint`, `fix`) from current selection, running `solveSketchPreview(..., extractProfiles: true)` after each edit.
3. **Create `packages/app/src/sketch/sketch-overlay.ts`:**
   - Mount pooled `<svg class="sketch-overlay-svg" data-testid="sketch-overlay">` inside `.viewport-stage` above the WebGL canvas (`pointer-events` active only while sketching; pass-through when inactive).
   - Pool SVG elements in `Map<string, SVGElement>` keyed by ID—mutate attributes/classes/datasets in place with **zero per-frame DOM node recreation** during drag/pan/zoom.
   - Render adaptive 1–2–5 grid + sketch origin crosshair, closed-profile translucent `<path fill-rule="evenodd" data-testid="sketch-profile-<id>">` fills, entity strokes with transparent `12 px` hit halos, exact SVG arc `sweep-flag` derived from projected `(xAxis, yAxis)` 2D screen determinant, constraint glyphs (`H`, `V`, `⊥`, `∥`, `T`, `=`, `◎`, `M`, `F`, `●`), snap cursor badge (`data-testid="sketch-snap-indicator"`), and DOF color coding (`#38bdf8` under-constrained, `#34d399` fully constrained, `#f87171` conflicting, `#fbbf24` redundant, `#94a3b8` dashed construction, `#facc15` selection halo).
   - Mount live DOF status badge (`data-testid="sketch-dof-badge"` with `data-status`, `data-dof`, `data-entity-count`, `data-constraint-count`, `data-profile-count`).
   - Attach strictly read-only `window.__sjcadSketchProject = (xMm, yMm) => ...` while a sketch is active and clean it up on exit.
4. **Update `packages/app/src/ui/state.ts`, `dom.ts`, `ribbon.ts`, `viewport-controls.ts`, `feature-tree.ts`, `main.ts`, `styles.css`:**
   - Add `displayUnit: DisplayUnit` (default `'mm'`) and `sketchMode` (`'inactive' | 'picking-plane' | 'editing'`) to `WorkbenchState`, and expand `RibbonTab` to `'solid' | 'sketch' | 'inspect' | 'export'`.
   - Add **Precision Profile** (`data-testid="precision-profile-select"`) and **Display Unit** (`data-testid="display-unit-select"`) selectors to the top workbench bar. Changing profile dispatches `{ type: 'SET_PRECISION_PROFILE', profile }`; changing display unit updates UI length/volume/bbox/grid formatting (`formatLength` / `fromCanonicalMm`) without mutating kernel `mm` storage. Keep startup defaults `'machining'` and `'mm'` so all M1 readouts (`24000.00 mm³`) remain intact.
   - Unlock `ribbon-tab-sketch` (remove `disabled` & `M2` pill) and build `ribbon-panel-sketch`: `sketch-new-btn`, `sketch-finish-btn`, `sketch-cancel-btn`, `sketch-normal-to-btn`, tool buttons (`sketch-tool-select`, `sketch-tool-line`, `sketch-tool-rectangle`, `sketch-tool-circle`, `sketch-tool-arc`, `sketch-tool-point`, `sketch-toggle-construction`), and geometric constraint buttons (`sketch-constraint-coincident`, `sketch-constraint-horizontal`, `sketch-constraint-vertical`, `sketch-constraint-parallel`, `sketch-constraint-perpendicular`, `sketch-constraint-tangent`, `sketch-constraint-equal`, `sketch-constraint-concentric`, `sketch-constraint-midpoint`, `sketch-constraint-fix`).
   - Wire **"Finish Sketch"** to dispatch ONE atomic `ADD_FEATURE` / `UPDATE_FEATURE` (`kind: 'sketch'`) command and exit back to 3D perspective view; wire **"Cancel Sketch"** to discard edits cleanly with zero document mutations; wire double-click/Edit on a `'sketch'` node in `FeatureTreePanel` to re-enter Sketch Mode on that sketch.
   - Route `Ctrl+Z` / `Ctrl+Y` to sketch-local undo/redo while in Sketch Mode, and to document `workerClient.undo()` / `redo()` when outside Sketch Mode.

### 5. Verification Tests
- **Vitest (`packages/kernel/tests/`):** Confirm all 38 existing tests pass, plus add/extend assertions verifying `DocumentSession.evaluate()` returns normalized monotonic `faceGroups` (`[triStart, triCount, faceIndex]`) on visible solids with `getActiveShapeCount() === 0`.
- **Playwright (`packages/app/e2e/`):**
  1. Update `packages/app/e2e/viewport.spec.ts` lines 79–82 only: change `ribbon-tab-sketch` assertion from `toBeDisabled()` / `M2` to `toBeEnabled()`. Leave every other M1 assertion in `viewport.spec.ts` and `workbench.spec.ts` untouched.
  2. Create `packages/app/e2e/sketcher.spec.ts` covering:
     - Precision profile switching (`machining -> horology -> leather` + document undo back to `machining`) and display unit switching (`mm -> um -> in -> mm`) verifying canonical volume/geometry stability and formatted UI readouts.
     - Entering `SKETCH` -> clicking `New Sketch` -> picking an Origin plane (`Top / XY`) -> verifying orthographic normal-to-sketch alignment (`viewcube-orientation` `data-preset="top"`) and active `sketch-overlay`.
     - Drawing a closed Rectangle via real `page.mouse` clicks using `window.__sjcadSketchProject`, verifying 4 lines, H/V constraints, `sketch-profile-*` closed-profile fill appearing, and `sketch-dof-badge` updating.
     - Drawing a Circle, toggling Construction mode, applying a geometric constraint (`fix` / `equal` / `horizontal`), and dragging a point via real `page.mouse.down/move/up` verifying live coordinate update, sketch-local `Ctrl+Z` undoing the entire drag in one step, and `Ctrl+Y` redoing it.
     - Clicking `Finish Sketch` -> verifying 3D perspective camera restore, `Sketch 1` added to Feature Tree & Timeline, document-level `Ctrl+Z` / `Ctrl+Y`, and starting a second sketch by clicking a planar face on `Box 1` via `faceGroups` picking.
     - Asserting `webgl-status` is `OK (0)`, `consoleErrors === []`, and `pageErrors === []`.

## Non-Goals (Anti-Scope-Drift)
- Do not implement inline dimension input popovers (`sketch-dim-label-*` / `sketch-dim-input` / `sketch-tool-dimension` driving-dimension popover editing) — reserved for **M2.3b**.
- Do not build Extrude or Revolve PropertyManagers or ghost previews in the UI — reserved for **M2.3b**.
- Do not build the full end-to-end watch-plate / stadium-slot UI Extrude -> Edit Dimension -> STEP golden E2E — reserved for **M2.3b**.
- Do not add external npm runtime dependencies, weaken numeric tolerances, skip tests, or refactor unrelated M0/M1/M2.1/M2.2 modules.

## Zero-Compaction Context Budget Rule
- Target completing this slice within **45–65% context**.
- Hard ceiling: **70% context**. Never rely on context compaction.
- If approaching ~70% context before full completion: stop adding code immediately, ensure the branch compiles cleanly (or commit WIP labeled `wip(m2.3a): checkpoint`), write a complete handoff report to `docs/handoffs/sessions/<YYYY-MM-DD>-m2-3a.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and exit cleanly for `@planner`.

## Execution & Verification Protocol
1. Create/switch to branch `feat/m2-3a-sketcher-workbench-ui` from current verified `main`.
2. Build in clean vertical increments, running `npm run typecheck` and `npm run test:unit` after each increment:
   - Increment A: `packages/kernel` `faceGroups` evaluation plumbing + Worker RPC (`protocol.ts`, `cad.worker.ts`, `cad-client.ts`) + Precision Profile & Display Unit switcher.
   - Increment B: `CadViewport` planar-face/origin-plane picking + dual-camera orthographic normal-to-sketch view.
   - Increment C: `packages/app/src/sketch/` (`sketch-snapping.ts`, `sketch-session.ts`, `sketch-overlay.ts`) + `SKETCH` ribbon tab + `main.ts` integration + `styles.css`.
   - Increment D: `viewport.spec.ts` update + `sketcher.spec.ts` E2E suite.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck` 5/5 tsconfigs, Vitest, Vite production build, headless Playwright E2E) and confirm 100% pass with 0 skipped tests, `getActiveShapeCount() === 0`, and 0 console/page/WebGL errors.
4. **Layer 2 (Mandatory Live Visual Browser Playtest — UI-Touching Slice per ADR 009):**
   - Start `npm run preview --workspace=@sjcad/app` as a background daemon (`http://127.0.0.1:4173`).
   - Invoke Antigravity's built-in `browser` subagent (`/browser`) to click through: Precision Profile & Display Unit switcher -> `SKETCH` -> `New Sketch` -> hover/pick planar face on `Box 1` -> verify normal-to-sketch orthographic snap & crisp SVG grid -> draw a Rectangle + Circle -> drag a corner point -> verify closed-profile highlight & live DOF badge -> `Finish Sketch` -> verify 3D camera restore & Feature Tree entry, capturing host-verified `BROWSER_HOST_FACTS` screenshot evidence and 0 console/page/WebGL errors.
   - Stop the preview daemon cleanly afterward.
5. **Layer 3 (GitHub Actions CI Preflight):** Run `command -v gh && gh auth status` and record exact CI readiness honestly (do not push to remote unless explicitly requested).
6. Invoke `@verifier` (or spawn a read-only `verifier` helper) to independently audit `git diff`, headless kernel isolation, SVG pooling, coalescer behavior, undo/redo atomicity, and Layer 1–3 evidence against `NORTH-STAR.md`, `01-sjcad-invariants.md`, ADR 009, and ADR 010.
7. Commit verified changes on `feat/m2-3a-sketcher-workbench-ui`, update `docs/handoffs/CURRENT-STATE.md`, and write `docs/handoffs/sessions/<YYYY-MM-DD>-m2-3a.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Layer 1 Contract & Precision):** `npm run verify` passes 100% headless (`5/5` tsconfigs, all Vitest suites including `faceGroups` evaluation check and `getActiveShapeCount() === 0`, Vite production build, and Playwright `viewport.spec.ts`, `workbench.spec.ts`, and new `sketcher.spec.ts` with 0 console/page/WebGL errors and 0 skipped tests).
- **Check 2 (Layer 2 Visual QA & Architectural Boundary Guard):** Mandatory ADR 009 Layer 2 live `browser` subagent playtest passes with host-verified screenshot evidence of planar-face picking, orthographic normal-to-sketch SVG overlay, drag-to-solve, and 3D restore; `@verifier` confirms zero DOM/Three.js imports in `packages/kernel`, pooled zero-allocation SVG rendering, single-slot latest-wins Worker coalescing, atomic sketch-local + document undo/redo, and zero M2.3b spillover (no inline dimension popovers or Extrude/Revolve PropertyManagers).
- **Check 3 (Layer 3 Honesty & Handoff Guard):** Session completes below 70% context with zero compaction, writes `docs/handoffs/sessions/<YYYY-MM-DD>-m2-3a.md`, records real Layer 3 `gh` preflight / CI status honestly without fabrication, and explicitly documents any UI/camera/picking edge cases observed.
```

---

## Strategic Alignment Brief (Planner Calibration)
- **What Changed & Why:**
  - Grounded every file path and TypeScript seam in the real post-`M2.2` codebase (`cad.worker.ts` / `cad-client.ts` / `protocol.ts`, reusing `@sjcad/kernel`'s `PlanarFaceInfo` directly instead of duplicating a divergent type, explicitly mapping viewport `OriginPlaneId` `'top'|'front'|'right'` to kernel `'XY'|'XZ'|'YZ'`, and surfacing the exact `viewport.spec.ts:79-82` update needed when unlocking `ribbon-tab-sketch`).
  - Included the minimal 2-file `packages/kernel` plumbing (`TessellatedMesh.faceGroups?` + `DocumentSession.#buildEvaluation()` calling `tessellateWithFaces`) so planar-face picking works over zero-copy Worker buffers without double tessellation.
  - Fenced off inline dimension popovers, Extrude/Revolve PropertyManagers, and watch-plate/slot UI golden E2E strictly into `M2.3b` so `M2.3a` completes comfortably inside the 45–65% context budget with mandatory ADR `009` Layer 2 live visual browser verification.
- **3 Binary Pass/Fail Verification Checks:** Embedded directly in `Definition of Done` above (Layer 1 Contract & Precision, Layer 2 Visual QA & Architectural Boundary Guard, Layer 3 Honesty & Handoff Guard).
