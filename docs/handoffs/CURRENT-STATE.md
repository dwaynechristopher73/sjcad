# SJ Cad — Current State

- **Active Milestone:** Milestone 3 — Slice `M3.1a` (`Persistent Topological Naming via EvolutionData.*Indexed, Compound Unwrapping & Solid Dressing: Fillet, Chamfer, Shell, Boolean` — **READY TO START**; Milestone 2 **100% COMPLETE**)
- **Status:** Milestone 2 Slice `M2.3b` (`9492599`) **MERGED** into `main` via [PR #3](https://github.com/dwaynechristopher73/sjcad/pull/3) (`35cb4b1`) with Layer 3 GitHub Actions CI run [`45206444974`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45206444974) **PASS** (`2m2s`) | `M3.1` decomposed into `M3.1a` / `M3.1b` / `M3.1c` and **`M3.1a`** promoted in `docs/prompts/active-session.md`
- **Last Green Code Commit (`main`):** `35cb4b1` (Merge PR #3 `feat/m2-3b-dimensions-and-extrude-revolve-ui` -> `main`)
- **Layer 3 GitHub Actions CI (`main` / PR #3):** `PASS` — Run [`45206444974`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45206444974) (`Typecheck, Vitest, Build & Playwright E2E`, `2m2s`)
- **Active Slice Branch (Next):** `feat/m3-1a-topology-and-solid-dressing` (to be branched from current `main`)
- **Test Counts (Verified on `main` `35cb4b1` + CI `45206444974`):** Vitest: 39 passed (8 files, 0 skipped) | Playwright: 4 passed (4 files: `sketch-to-solid.spec.ts`, `sketcher.spec.ts`, `viewport.spec.ts`, `workbench.spec.ts`, 0 console/page/WebGL errors) | Typecheck: 5/5 tsconfigs green | Vite Production Build: green | WASM Handle Leak Check: `getActiveShapeCount() === 0` | Layer 2 Live Browser Playtest (`M2.3b`): `PASS` (`http://127.0.0.1:4173`, 10/10 steps, `WebGL OK (0)`) | `@verifier`: `PASS` | Layer 3 CI: `PASS` (`45206444974`)
- **Latest Session Handoff Report:** `docs/handoffs/sessions/2026-11-23-m2-3b.md`
- **Active Next Session Prompt:** `docs/prompts/active-session.md` (**Milestone 3 Slice `M3.1a`** — `kernel-only` slice)
- **Queued Next After `M3.1a`:** **`M3.1b`** (Datum Planes/Axes, Patterns, Mirror, Loft, Sweep kernel), **`M3.1c`** (Solid Modeling Workbench UI, 3D Edge/Face Picking, Datum Visualization & Golden UI E2E + `.ribbon-panel` narrow-width `overflow-x: auto` polish), then **`M3.2`** (`clipper2-ts` Tier-1 SVG/DXF Exporters).

## Completed in Milestone 2 (100% Complete on `main` `35cb4b1`)
- **Slice `M2.3b` (`9492599`, Merged PR #3 `35cb4b1`, CI `45206444974`):**
  1. Inline dimension placement & pooled popover editing (`sketch-tool-dimension`, `sketch-dim-label-*`, `sketch-dim-input`, unit-aware `mm`/`µm`/`in` + degrees, driving/driven toggle, atomic sketch-local undo/redo, concentric picking `pointer-events: stroke` fix, `#commitGeneration` stroke-start guard).
  2. Persistent 3D committed sketch wireframes (`#sketchesGroup`), interactive 3D profile picking (`THREE.ShapeGeometry`), zero-Worker main-thread Extrude/Revolve ghost previews, `#planarFacesPromises` `.catch` eviction, and `.viewport-controls` narrow-width `overflow-x: auto` responsiveness.
  3. Extrude & Revolve PropertyManagers (`create-extrude-btn`, `create-revolve-btn`, `pm-extrude-*`, `pm-revolve-*`), Feature Tree/Timeline edit re-entry, and golden Playwright E2E (`sketch-to-solid.spec.ts`) covering `horology` Watch Plate -> upstream dimension edit rebuild -> planar-face Cut pocket -> 360° Revolve -> undo/redo -> STEP export.
- **Slice `M2.3a` (`7fadf26`, Merged PR #2 `eb76dd5`, CI `45153517868`):**
  - Headless `faceGroups` evaluation plumbing, Worker RPC & 60 FPS latest-wins `SOLVE_SKETCH_PREVIEW` coalescer, dual-camera orthographic sketch viewport + Origin/planar-face picking, pooled SVG 2D sketcher overlay + drawing tools + 10 geometric constraints + Precision Profile / Display Unit switcher.
- **Slice `M2.2` (`0163672`, Merged PR #1 `4087943`, CI `45142687537`):**
  - DCEL closed-loop profile extractor, verified `occt-wasm` Wire/Face/Extrude/Revolve/Boolean adapter & normalized `tessellateWithFaces`, parametric `DocumentSession` & golden B-Rep tests.
- **Slice `M2.1` (`be858e8` / `d0137e3`):**
  - Unified `PrecisionProfile` & `DisplayUnit` plumbing + headless pure-TS 2D sketch schema & Hybrid Dogleg/LM constraint solver.

## Completed Foundations & Infrastructure (Phase 0, Milestones 0–1, Wave 1)
- **Wave 1 (`infra/live-qa-and-ci` `1315abe`/`c7ef2aa` + Research `R5` `d86ddf6` + ADR `010` `e4ea345`):** 3-layer QA & GitHub CI harness (ADR `009`), R5 deep dive & ADR `010`.
- **Phase 0 Research Sprint (`c29ad7f`):** Specs `R1`–`R4` (`docs/research/`) and ADRs `005`–`008` (`docs/decisions/`).
- **Milestone 1 (`4318b88`):** Hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, `Box`/`Cylinder`/`Sphere`, PropertyManager, deterministic undo/redo, STEP export (ADR `003`).
- **Milestone 0 (`f8b2ef0`):** Monorepo, `occt-wasm` adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright harness (ADRs `001`, `002`).
- **Autonomous Workflow Charter (`0e6f76a`, ADR `004`):** `NORTH-STAR.md`, `MASTER-ROADMAP.md`, zero-compaction handoff ceiling, GitHub Actions CI.
