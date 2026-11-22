# SJ Cad — Current State

- **Active Milestone:** Milestone 2 — Ready to start (Milestone 1 Complete)
- **Status:** Milestone 1 Complete & Verified — Ready for Milestone 2 (2D Parametric Sketcher)
- **Last Green Commit:** `4318b88` (`feat(m1): hybrid workbench UI, Z-up viewport, and multi-primitive feature tree`)
- **Test Counts:** Vitest: 11 passed (3 files) | Playwright: 2 passed (2 files) | Typecheck: 5/5 tsconfigs green

## Completed in Milestone 1
1. **Architecture Decision Record Locked:**
   - `docs/decisions/003-workbench-ui.md` — Locked modular strict TypeScript DOM workbench architecture, unified right-handed Z-up coordinate convention (`+X` Right, `+Y` Back, `+Z` Up) across OCCT and Three.js, multi-primitive feature-tree schema (selection in UI state, mutations in deterministic `DocumentSession`), PropertyManager draft/preview vs. atomic commit semantics, and single/compound ISO-10303-21 STEP export semantics.
2. **Headless Multi-Primitive Kernel & History (`packages/kernel`):**
   - Extended `BRepKernel` (`src/port/brep-kernel.ts`) and isolated `occt-wasm` adapter (`src/adapter/occt-wasm-kernel.ts`) with `createBox`, `createCylinder`, `createSphere` (all with optional `origin: Vec3` translation and leak-free handle release), `makeCompound`, and `getActiveShapeCount`.
   - Built serializable feature-tree schema (`src/document/feature-schema.ts`) and multi-primitive `DocumentSession` (`src/document/document-session.ts`) supporting `ADD_FEATURE`, `UPDATE_FEATURE`, `DELETE_FEATURE`, `TOGGLE_FEATURE_VISIBILITY`, deterministic multi-step `undo()` / `redo()`, parameter-signature handle caching, and single-solid or visible-compound ISO-10303-21 STEP export.
   - Verified in Vitest (`11 passed` across `box-kernel.test.ts`, `document-session.test.ts`, `boundaries.test.ts`): exact analytical volume & bounding box (`< 1e-6`), outward-winding tessellation with standalone transferable buffers, compound & single STEP export, deterministic undo/redo across all mutation types, zero leaked shape handles (`getActiveShapeCount() === 0`), and static kernel/app/Three.js boundary isolation.
3. **Hybrid Workbench UI & Interactive 3D Viewport (`packages/app`):**
   - Updated off-thread Web Worker protocol (`src/worker/protocol.ts`, `cad.worker.ts`, `cad-client.ts`) for all `DocumentCommand` mutations, multi-body zero-copy mesh transfer, and scoped STEP export.
   - Built Z-up Three.js viewport (`src/viewport/viewport.ts`, `camera-views.ts`, `reference-geometry.ts`) with damped Orbit/Pan/Zoom controls, XY ground grid, RGB origin axes, individually toggleable Origin planes (`Front` XZ, `Top` XY, `Right` YZ), multi-body selection highlight, raycast picking, ghost wireframe PropertyManager preview, `Fit All`, and `Shaded + Edges` / `Wireframe` display toggle.
   - Built Fusion 360 + SolidWorks hybrid dark CAD UI (`src/ui/`):
     - Top tabbed Ribbon Toolbar (`SOLID`, disabled `SKETCH [M2]`, `INSPECT`, `EXPORT`) with Create Box/Cylinder/Sphere, Undo/Redo (`Ctrl+Z` / `Ctrl+Y`), and Export STEP.
     - Left docked SolidWorks-style FeatureManager Design Tree (Origin planes + Solid Bodies/Features with selection, eye visibility toggles, edit, and delete) transitioning into a PropertyManager panel with numeric `mm` inputs, validation, and OK/Cancel (`Enter`/`Esc`) actions.
     - Top-right interactive live-synced 3D CSS ViewCube gizmo with one-click `Top` / `Front` / `Right` / `Iso` snap buttons, bottom floating viewport controls, and Fusion 360-style bottom Parametric Timeline bar.
   - Verified in Playwright (`2 passed` across `viewport.spec.ts` and `workbench.spec.ts` against `vite build && vite preview`): full hybrid UI shell, Origin plane & display mode toggles, ViewCube snaps & Orbit/Zoom, creating Box/Cylinder/Sphere via PropertyManager, Edit & Cancel, visibility toggling, deletion, toolbar & keyboard (`Ctrl+Z` / `Ctrl+Y`) undo/redo, live `INSPECT` telemetry, in-browser Worker STEP export, and **0 console errors, 0 page errors, and 0 WebGL errors**.

## Milestone 2 Readiness (2D Parametric Sketcher)
- **Verified Foundation:** `npm run verify` runs `typecheck` (5/5 tsconfigs), `test:unit` (11 Vitest tests), `build` (Vite production bundle), and `test:e2e` (2 Playwright E2E suites) with zero skipped tests or weakened tolerances.
- **Architectural Seams Ready for M2:**
  - The Ribbon already reserves the `SKETCH [M2]` tab and the FeatureManager Design Tree already models selectable/toggleable `Front (XZ)`, `Top (XY)`, and `Right (YZ)` Origin planes aligned to Z-up OCCT coordinates.
  - `DocumentSession` and `FeatureNode` discriminated unions are ready to extend with `SketchFeature` + `ExtrudeFeature` nodes while preserving deterministic undo/redo and handle caching.
- **Next Suggested Milestone 2 Chunk:** Delegate to `@researcher` to evaluate headless TypeScript/WASM 2D geometric constraint solvers (e.g., `solvespace` WASM vs. custom Dogleg/Levenberg-Marquardt solver in `packages/kernel`), log `docs/decisions/004-sketch-solver.md`, and plan 2D sketch plane activation, entities (lines/arcs/circles/rectangles), geometric & dimensional constraints, and closed-profile B-Rep extrusion.
