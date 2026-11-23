# SJ Cad — Current State

- **Active Milestone:** Milestone 3 — Slice `M3.1a` (`Persistent Topological Naming via EvolutionData.*Indexed, Compound Unwrapping & Solid Dressing: Fillet, Chamfer, Shell, Boolean` — **COMPLETE ON FEATURE BRANCH, READY FOR PR & LAYER 3 CI**)
- **Status:** Slice `M3.1a` implemented & verified on `feat/m3-1a-topology-and-solid-dressing` (`f3f7db1`, branched from `main` `9c92a43`) with Layer 1 `npm run verify` **PASS** (`51/51` Vitest, `4/4` Playwright E2E, `5/5` tsconfigs, `getActiveShapeCount() === 0`), Layer 2 `N/A (kernel-only slice)`, Layer 3 `gh auth status` **PREFLIGHT READY**, and `@verifier` **PASS** | Ready for Coordinator PR creation, Layer 3 CI merge, and `@planner` `M3.1b` promotion
- **Last Green Code Commit (`main`):** `35cb4b1` (Merge PR #3 `feat/m2-3b-dimensions-and-extrude-revolve-ui` -> `main`; docs tip `9c92a43`)
- **Latest Verified Slice Commit (`feat/m3-1a-topology-and-solid-dressing`):** `f3f7db1` (`feat(m3.1a): add persistent EvolutionData topology naming and solid dressing (Fillet, Chamfer, Shell, Boolean)`)
- **Layer 3 GitHub Actions CI (`main` / PR #3):** `PASS` — Run [`45206444974`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45206444974) (`Typecheck, Vitest, Build & Playwright E2E`, `2m2s`) | `M3.1a` PR CI: `PENDING PUSH/PR` (`gh` authenticated as `dwaynechristopher73`)
- **Active Slice Branch:** `feat/m3-1a-topology-and-solid-dressing`
- **Test Counts (Verified on `feat/m3-1a-topology-and-solid-dressing` `f3f7db1`):** Vitest: 51 passed (11 files, 0 skipped: added `m3-1-spike.test.ts` (3), `topology-naming.test.ts` (4), `solid-dressing.test.ts` (5)) | Playwright: 4 passed (4 files: `sketch-to-solid.spec.ts`, `sketcher.spec.ts`, `viewport.spec.ts`, `workbench.spec.ts`, 0 console/page/WebGL errors) | Typecheck: 5/5 tsconfigs green | Vite Production Build: green (`2.03s`) | WASM Handle Leak Check: `getActiveShapeCount() === 0` | Layer 2 Live Browser Playtest (`M3.1a`): `N/A (kernel-only slice)` | `@verifier`: `PASS`
- **Latest Session Handoff Report:** `docs/handoffs/sessions/2026-11-23-m3-1a.md`
- **Active Next Session Prompt:** `docs/prompts/active-session.md` (to be promoted to **`M3.1b`** by `@planner` after `M3.1a` PR merge)
- **Queued Next After `M3.1a`:** **`M3.1b`** (Datum Planes/Axes, Patterns, Mirror, Loft, Sweep kernel), **`M3.1c`** (Solid Modeling Workbench UI, 3D Edge/Face Picking, Datum Visualization & Golden UI E2E + `.ribbon-panel` narrow-width `overflow-x: auto` polish), then **`M3.2`** (`clipper2-ts` Tier-1 SVG/DXF Exporters).

## Completed in Milestone 3 (On Feature Branch `feat/m3-1a-topology-and-solid-dressing`, Pending PR Merge)
- **Slice `M3.1a` (`f3f7db1`, `@verifier` PASS, Layer 1 PASS):**
  1. Registered M3.1 Test #1 `occt-wasm@5.18.1` empirical spike (`m3-1-spike.test.ts`): locked `shellWithHistory` sign convention (`+` inward, `-` outward, `facesToRemove = []` falls back to solid offset requiring `offsetWithHistory + Cut`), `circularPattern` `angle / count` step semantics (seed included at `i = 0`), `EvolutionData.*Indexed` layouts, and `edgeToFaceMap` seam detection.
  2. Pure-TS headless persistent topological naming engine (`packages/kernel/src/topology/topology-naming.ts`) + additive `PlanarFaceSelector` `topoTag`/`areaHint` (`sketch-schema.ts`): semantic primitive & sweep tags, collision-free `EvolutionData.*Indexed` propagation, centroid-ordered `#split0`/`#split1`, canonical adjacent-face-pair edge tags (`edge(tagA,tagB)#k`), and `MISSING_TOPOLOGY_REF` / `FAULTY_EDGES` diagnostics.
  3. `OcctWasmBRepKernel` upgrades: mandatory `TopoDS_Compound` unwrapping (`#extractSolids`, single- and multi-solid), read-only `checkpoint()`/`releaseSince(mark)` arena discipline, explicit `temps` cleanup in `finally` on shape-producing methods, `OcctError.faultyEdges` mapping, seam/degenerate edge filtering, radian->degree `chamferDistAngleWithHistory`, and R5 §2.3 `PrecisionProfile` tolerance plumbing (`booleanSimplifyAngularTolRad`, `shellToleranceMm`).
  4. Full `DocumentSession` parametric integration & deterministic undo/redo for **Fillet** (constant & variable), **Chamfer** (symmetric, twoDistance, distanceAngle), **Shell** (inward/outward, `Intersection`/`Arc`, closed hollow), and standalone **Boolean** (`union`/`subtract`/`intersect`, `keepTools`), transactional rollback on build failure, `getFeatureFaces`/`getFeatureEdges`, plus minimal `packages/app` `FeatureKind` exhaustiveness shims (`dom.ts`, `state.ts`).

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
