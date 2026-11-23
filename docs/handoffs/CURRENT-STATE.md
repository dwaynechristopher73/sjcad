# SJ Cad — Current State

- **Active Milestone:** Milestone 2 — Slice `M2.3a` (`feat/m2-3a-sketcher-workbench-ui`, COMPLETE & VERIFIED — awaiting PR push / Layer 3 CI / merge)
- **Status:** Slice `M2.3a` (`7fadf26`) COMPLETE on `feat/m2-3a-sketcher-workbench-ui` (Layer 1 `npm run verify` PASS, Layer 2 live visual `browser` playtest PASS, `@verifier` PASS, Layer 3 `gh` CLI READY) | `main` at `5033455` (`M2.2` PR #1 `4087943` + ADR `010` `e4ea345`)
- **Last Green Code Commit (Branch):** `7fadf26` on `feat/m2-3a-sketcher-workbench-ui` (Last green `main` commit: `5033455` / PR #1 `4087943`)
- **Layer 3 GitHub Actions CI:** `READY / NOT YET PUSHED` for `feat/m2-3a-sketcher-workbench-ui` (`gh` CLI authenticated as `dwaynechristopher73` with `repo`/`workflow` scopes) | Last `main` CI: `PASS` (`45142687537`)
- **Active Slice Branch:** `feat/m2-3a-sketcher-workbench-ui`
- **Test Counts:** Vitest: 39 passed (8 files, 0 skipped) | Playwright: 3 passed (3 files: `sketcher.spec.ts`, `viewport.spec.ts`, `workbench.spec.ts`, 0 console/page/WebGL errors) | Typecheck: 5/5 tsconfigs green | Vite Production Build: green (`1.88s`) | WASM Handle Leak Check: `getActiveShapeCount() === 0` | Layer 2 Live Browser Playtest: `PASS` (`http://127.0.0.1:4173`, 9/9 steps, `WebGL OK (0)`, 0 console/page errors) | `@verifier`: `PASS` | Layer 3 CI: `READY / NOT YET PUSHED`
- **Latest Session Handoff Report:** `docs/handoffs/sessions/2026-11-23-m2-3a.md`
- **Active Next Session Prompt:** `docs/prompts/active-session.md` (currently `M2.3a`; Coordinator/Planner to push/merge `M2.3a` and promote **`M2.3b`**)
- **Queued Next After `M2.3a` Merge:** **`M2.3b`** (Inline Dimension Editing + Extrude/Revolve PropertyManagers + 3D Committed Sketch Wireframes + Golden Sketcher E2E), then **`M3.1`** (Persistent Topology `EvolutionData.*Indexed` + Core Solid Features) and **`M3.2`** (`clipper2-ts` Tier-1 SVG/DXF Exporters).

## Completed in Milestone 2 — Slice `M2.3a` (`7fadf26`)
1. **Minimal Headless Kernel `faceGroups` Evaluation Plumbing (`brep-kernel.ts`, `document-session.ts`, `document-session.test.ts`):**
   - Extended `TessellatedMesh` with optional `faceGroups?: Int32Array` / `faceCount?: number` and updated `DocumentSession.#buildEvaluation()` to call `tessellateWithFaces(...)` once per visible solid (zero double tessellation, 100% headless, `getActiveShapeCount() === 0`).
2. **Off-Thread Worker RPC & 60 FPS Latest-Wins Coalescer (`protocol.ts`, `cad.worker.ts`, `cad-client.ts`):**
   - Added `INSPECT_PLANAR_FACES` and fast-path `SOLVE_SKETCH_PREVIEW` (bypassing OCCT `operationQueue`), zero-copy `faceGroups.buffer` Worker transfer, and single-slot latest-wins coalescing in `CadWorkerClient.solveSketchPreview`.
3. **Dual-Camera Orthographic Sketch Viewport & Planar Face / Origin Picking (`reference-geometry.ts`, `viewport.ts`):**
   - Added `lookupFaceGroup` ($O(\log F)$), solid-first Plane/Face Pick Mode with pooled polygon-offset `#faceHighlightMesh` and exact OCCT `PlanarFaceSelector`, explicit `'top'|'front'|'right'` <-> `'XY'|'XZ'|'YZ'` mapping, dedicated `#orthoCamera` + `#sketchControls` (`camera.up = frame.yAxis`, profile-calibrated frustums), and exact 3D camera restore on exit.
4. **Pooled Zero-Allocation SVG 2D Sketcher Overlay, Tools, Constraints & Precision/Unit Switcher (`packages/app/src/sketch/`, `packages/app/src/ui/`, `main.ts`, `styles.css`, `sketcher.spec.ts`):**
   - Built priority-ordered screen-space snapping + adaptive 1–2–5 grid, `SketchSessionController` (`select`, `line`, `rectangle`, `circle`, `arc`, `point`, Construction toggle `X`, cascading delete, 10 geometric constraints, single-step drag undo/redo), pooled SVG overlay with `fill-rule="evenodd"` closed-profile fills and live `sketch-dof-badge`, unlocked `SKETCH` ribbon tab, top-bar Precision Profile (`SET_PRECISION_PROFILE`) & Display Unit (`mm`/`µm`/`in`) switchers, and `sketcher.spec.ts` Playwright E2E suite.

## Completed in Milestone 2 — Slice `M2.2` (`0163672`, Merged PR #1 `4087943`)
1. **DCEL Closed-Loop Profile Extractor (`packages/kernel/src/sketch/profile-extractor.ts`)**
2. **Verified `occt-wasm` Sketch-to-BRep Adapter & Normalized `tessellateWithFaces` (`brep-kernel.ts`, `occt-wasm-kernel.ts`)**
3. **Parametric Sketch/Extrude/Revolve `DocumentSession` & Golden B-Rep Tests (`feature-schema.ts`, `document-session.ts`, `sketch-brep.test.ts`)**

## Completed in Wave 1 (`infra/live-qa-and-ci` `1315abe`/`c7ef2aa` + Research `R5` `d86ddf6` + ADR `010` `e4ea345`)
1. **3-Layer QA & GitHub CI Harness (ADR `009`)**
2. **Research Deep Dive `R5` & ADR `010` (`docs/decisions/010-sketcher-ui-and-m3-topology.md`)**

## Completed in Milestone 2 — Slice `M2.1` (`be858e8` / `d0137e3`)
1. **Unified `PrecisionProfile` & `DisplayUnit` Plumbing (`precision-profile.ts`, `feature-schema.ts`, `document-session.ts`)**
2. **Headless Pure-TypeScript 2D Sketch Schema & Hybrid Dogleg/LM Constraint Solver (`packages/kernel/src/sketch/`)**

## Completed Foundations (Phase 0 & Milestones 0–1)
- **Phase 0 Research Sprint (`c29ad7f`):** Specs `R1`–`R4` (`docs/research/`) and ADRs `005`–`008` (`docs/decisions/`).
- **Milestone 1 (`4318b88`):** Hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, `Box`/`Cylinder`/`Sphere`, PropertyManager, deterministic undo/redo, STEP export (ADR `003`).
- **Milestone 0 (`f8b2ef0`):** Monorepo, `occt-wasm` adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright harness (ADRs `001`, `002`).
- **Autonomous Workflow Charter (`0e6f76a`, ADR `004`):** `NORTH-STAR.md`, `MASTER-ROADMAP.md`, zero-compaction handoff ceiling, GitHub Actions CI.
