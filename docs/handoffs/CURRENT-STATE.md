# SJ Cad — Current State

- **Active Milestone:** Milestone 2 — Slice `M2.2` (`feat/m2-2-profiles-and-extrude-revolve`, COMPLETE & VERIFIED)
- **Status:** Slice `M2.2` (`0163672`) Implemented & Verified (`PASS` on Layer 1 `npm run verify` + independent `m2-2-verifier` audit) | Ready for Coordinator integration, ADR `010`, and `M2.3a`
- **Last Green Code Commit:** `0163672` (`feat(m2.2): add DCEL profile extractor, OCCT extrude/revolve/booleans, and face-grouped tessellation`) on `feat/m2-2-profiles-and-extrude-revolve`
- **Active Slice Branch:** `feat/m2-2-profiles-and-extrude-revolve` (branched from `3eeb595`)
- **Test Counts:** Vitest: 38 passed (8 files, 0 skipped) | Playwright: 2 passed (2 files, 0 console/page/WebGL errors) | Typecheck: 5/5 tsconfigs green | Vite Production Build: green | WASM Handle Leak Check: `getActiveShapeCount() === 0` | Layer 2 Live Browser Playtest: N/A (kernel-primary slice) | Layer 3 `gh` CLI: READY (`dwaynechristopher73`, unpushed per builder rule)
- **Latest Session Handoff Report:** `docs/handoffs/sessions/2026-11-22-m2-2.md`
- **Active Next Session Prompt:** `docs/prompts/active-session.md` (awaiting `@planner` promotion to ADR `010` + `M2.3a`)
- **Queued Next After `M2.2`:** Lock ADR `010` from `docs/research/R5-sketcher-ui-and-m3-brep-topology.md`, then execute **`M2.3a`** (Interactive 2D Sketcher Workbench UI) and **`M2.3b`** (Inline Dimensions + Extrude/Revolve PropertyManagers + Golden E2E).

## Completed in Milestone 2 — Slice `M2.2` (`0163672`)
1. **DCEL Closed-Loop Profile Extractor (`packages/kernel/src/sketch/profile-extractor.ts`):**
   - Exact pairwise Line/Arc/Circle arrangement splitting, vertex welding, unintersected full-circle preservation, dangling-edge pruning, `(tangentAngle, signedCurvature)` DCEL half-edge traversal, exact Green's-theorem signed areas, and analytical containment-forest hole pairing (strictly CCW outer / CW holes, verified `< 1e-9 mm²` across 5 Vitest tests in `sketch-profiles.test.ts`).
2. **Verified `occt-wasm` Sketch-to-BRep Adapter & Normalized `tessellateWithFaces` (`brep-kernel.ts`, `occt-wasm-kernel.ts`):**
   - Added `createPlanarFaceFromProfile`, `extrudeShape`, `revolveShape`, `translateShape`, `rotateShape`, `booleanFuse`, `booleanCut`, `booleanIntersect`, `getSurfaceArea`, `isValidShape`, `getPlanarFaces`, `resolvePlanarFaceFrame`, and `tessellateWithFaces`.
   - Locked `occt.addHolesInFace` CW hole winding, enforced `shapeOrientation(face)` normal correction, used `makeArcEdge(start, mid, end)` with `|sweepAngle| > 1.5π` splitting, routed booleans with `fuzzyValue` + `simplifyAngularTolerance: 1e-4`, and normalized `meshShape().faceGroups` (both index-buffer offset `/ 3` AND `faceHash` -> canonical 0-based `faceIndex` via `hashUpperBound = 2147483647`).
3. **Parametric Sketch/Extrude/Revolve `DocumentSession` & Minimal `packages/app` Shims (`feature-schema.ts`, `document-session.ts`, `index.ts`, `dom.ts`, `state.ts`, `main.ts`):**
   - Added `'sketch'`, `'extrude'`, and `'revolve'` features with upstream dependency-signature caching, multi-body boolean consumption, deterministic undo/redo, STEP `AP214`/`AP242` export, and 7 golden B-Rep tests in `sketch-brep.test.ts` (horology watch mainplate `< 1e-4 mm³`, machining stadium slot `< 1e-3 mm³`, sketch-on-face through cut + join + `tessellateWithFaces`, revolve `360°`/`180°`/`symmetric`, parametric edit + undo/redo, leather intersect, `getActiveShapeCount() === 0`).

## Completed in Wave 1 (`infra/live-qa-and-ci` `1315abe`/`c7ef2aa` + Research `R5` `d86ddf6`)
1. **3-Layer QA & GitHub CI Harness (`1315abe`, ADR `009`):**
   - `packages/app/playwright.config.ts`, `packages/app/package.json`, `package.json`: opt-in `SJCAD_PW_HEADED`/`SJCAD_PW_SLOWMO` (`--ozone-platform-hint=auto` headed only) + `test:e2e:watch` & `test:e2e:ui`; headless `npm run verify` untouched.
   - `.github/workflows/ci.yml`: added `workflow_dispatch:` trigger.
   - Verified Layer 1 (`npm run verify` PASS), Layer 2 (live visible-cursor `browser` playtest PASS on `http://127.0.0.1:4173`), Layer 3 (`gh` CLI READY), and `@verifier` PASS.
2. **Research Deep Dive `R5` (`d86ddf6`, `docs/research/R5-sketcher-ui-and-m3-brep-topology.md`):**
   - Verified `occt.meshShape` `faceGroups`, `M2.3a`/`M2.3b` Sketcher SVG overlay + orthographic camera + latest-wins 60 FPS Worker drag architecture, `M3.1` `EvolutionData.*Indexed` persistent naming, and `M3.2` `clipper2-ts` selection.

## Completed in Milestone 2 — Slice `M2.1` (`be858e8` / `d0137e3`)
1. **Unified `PrecisionProfile` & `DisplayUnit` Plumbing (`precision-profile.ts`, `feature-schema.ts`, `document-session.ts`)**
2. **Headless Pure-TypeScript 2D Sketch Schema & Hybrid Dogleg/LM Constraint Solver (`packages/kernel/src/sketch/`)**

## Completed Foundations (Phase 0 & Milestones 0–1)
- **Phase 0 Research Sprint (`c29ad7f`, merged into `main`):** Specs `R1`–`R4` (`docs/research/`) and ADRs `005`–`008` (`docs/decisions/`).
- **Milestone 1 (`4318b88`):** Hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, `Box`/`Cylinder`/`Sphere`, PropertyManager, deterministic undo/redo, STEP export (ADR `003`).
- **Milestone 0 (`f8b2ef0`):** Monorepo, `occt-wasm` adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright harness (ADRs `001`, `002`).
- **Autonomous Workflow Charter (`0e6f76a`, ADR `004`):** `NORTH-STAR.md`, `MASTER-ROADMAP.md`, zero-compaction handoff ceiling, GitHub Actions CI.
