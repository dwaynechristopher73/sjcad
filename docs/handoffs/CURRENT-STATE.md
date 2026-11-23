# SJ Cad — Current State

- **Active Milestone:** Milestone 2 — Slice `M2.3b` (`feat/m2-3b-dimensions-and-extrude-revolve-ui`, COMPLETE & VERIFIED — awaiting PR push / Layer 3 CI / merge)
- **Status:** Slice `M2.3b` (`9492599`) COMPLETE on `feat/m2-3b-dimensions-and-extrude-revolve-ui` (Layer 1 `npm run verify` PASS, Layer 2 live visual `browser` playtest PASS, `@verifier` PASS, Layer 3 `gh` CLI READY) | `main` at `f2af975` (`M2.3a` PR #2 `eb76dd5` + `M2.3b` planning commit)
- **Last Green Code Commit (Branch):** `9492599` on `feat/m2-3b-dimensions-and-extrude-revolve-ui` (Last green `main` commit: `f2af975` / PR #2 `eb76dd5`)
- **Layer 3 GitHub Actions CI:** `READY / NOT YET PUSHED` for `feat/m2-3b-dimensions-and-extrude-revolve-ui` (`gh` CLI authenticated as `dwaynechristopher73` with `repo`/`workflow` scopes) | Last `main` CI: `PASS` (`45153517868`)
- **Active Slice Branch:** `feat/m2-3b-dimensions-and-extrude-revolve-ui`
- **Test Counts:** Vitest: 39 passed (8 files, 0 skipped) | Playwright: 4 passed (4 files: `sketch-to-solid.spec.ts`, `sketcher.spec.ts`, `viewport.spec.ts`, `workbench.spec.ts`, `16.0s`, 0 console/page/WebGL errors) | Typecheck: 5/5 tsconfigs green | Vite Production Build: green (`2.03s`) | WASM Handle Leak Check: `getActiveShapeCount() === 0` | Layer 2 Live Browser Playtest (`M2.3b`): `PASS` (`http://127.0.0.1:4173`, 10/10 steps, `WebGL OK (0)`, 0 console/page errors) | `@verifier`: `PASS` | Layer 3 CI: `READY / NOT YET PUSHED`
- **Latest Session Handoff Report:** `docs/handoffs/sessions/2026-11-23-m2-3b.md`
- **Active Next Session Prompt:** `docs/prompts/active-session.md` (currently `M2.3b`; Coordinator/Planner to push/merge `M2.3b` PR #3 and promote **Milestone 3 Slice `M3.1`**)
- **Queued Next After `M2.3b` Merge:** **`M3.1`** (Persistent Topology `EvolutionData.*Indexed` + Core Solid Features: Fillet, Chamfer, Shell, Booleans, Patterns, Mirror, Datums, Loft, Sweep), then **`M3.2`** (`clipper2-ts` Tier-1 SVG/DXF Exporters).

## Completed in Milestone 2 — Slice `M2.3b` (`9492599`)
1. **Inline Dimension Placement & Pooled Popover Editing (`sketch-session.ts`, `sketch-snapping.ts`, `sketch-overlay.ts`, `dom.ts`, `ribbon.ts`, `main.ts`, `styles.css`):**
   - Added `'dimension'` tool (`D` hotkey, `sketch-tool-dimension`) supporting line lengths, circle/arc radii, point-point / point-line distances, and line-line angles with unit-aware conversion (`mm`/`µm`/`in` + `°`), driving/driven toggle, pooled `sketch-dimension-layer` badges (`sketch-dim-label-*`) + SVG leader lines, reusable popover (`sketch-dim-input`), atomic sketch-local undo/redo, explicit `pointer-events: stroke` concentric picking fix, `#commitGeneration` stroke-start guard, origin point reuse, and circle/arc-aware sketch framing.
2. **Persistent 3D Committed Sketch Wireframes, 3D Profile Picking, Zero-Worker Ghost Previews & M2.3a Follow-Ups (`viewport.ts`, `styles.css`):**
   - Added 3D committed sketch wireframes (`#sketchesGroup`) hidden cleanly during active 2D edit, interactive 3D profile picking (`THREE.ShapeGeometry` with holes), zero-Worker main-thread `THREE.ExtrudeGeometry` & `THREE.LatheGeometry` ghost previews with full disposal, `#planarFacesPromises` `.catch` eviction + fire-and-forget rejection guards, and `.viewport-controls` narrow-width `overflow-x: auto` + `flex-shrink: 0` responsiveness.
3. **Extrude & Revolve PropertyManagers & Golden UI E2E (`state.ts`, `property-manager.ts`, `ribbon.ts`, `main.ts`, `sketch-to-solid.spec.ts`):**
   - Generalized `FeatureDraft` for Extrude & Revolve (`create-extrude-btn`, `create-revolve-btn`, `pm-extrude-*`, `pm-revolve-*`) with Feature Tree/Timeline edit re-entry and added golden `sketch-to-solid.spec.ts` verifying Watch-Plate Extrude (`833.15 mm³`), upstream dimension edit rebuild (`527.79 mm³`), planar-face Cut pocket (`518.19 mm³`), 360° Revolve (`+175.93 mm³`), undo/redo, and ISO-10303-21 STEP export.

## Completed in Milestone 2 — Slice `M2.3a` (`7fadf26`, Merged PR #2 `eb76dd5`, CI `45153517868`)
1. **Minimal Headless Kernel `faceGroups` Evaluation Plumbing (`brep-kernel.ts`, `document-session.ts`, `document-session.test.ts`)**
2. **Off-Thread Worker RPC & 60 FPS Latest-Wins Coalescer (`protocol.ts`, `cad.worker.ts`, `cad-client.ts`)**
3. **Dual-Camera Orthographic Sketch Viewport & Planar Face / Origin Picking (`reference-geometry.ts`, `viewport.ts`)**
4. **Pooled Zero-Allocation SVG 2D Sketcher Overlay, Tools, Constraints & Precision/Unit Switcher (`packages/app/src/sketch/`, `packages/app/src/ui/`, `main.ts`, `styles.css`, `sketcher.spec.ts`)**

## Completed in Milestone 2 — Slice `M2.2` (`0163672`, Merged PR #1 `4087943`, CI `45142687537`)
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
