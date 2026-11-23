# SJ Cad — Current State

- **Active Milestone:** Milestone 2 — Slice `M2.2` (`feat/m2-2-profiles-and-extrude-revolve`, ACTIVE NOW)
- **Status:** Slice `infra/live-qa-and-ci` (`1315abe`/`c7ef2aa`) & Research Spec `R5` (`d86ddf6`) Landed & Verified (`PASS`) | `M2.2` Promoted to `active-session.md` and Launching
- **Last Green Code Commit:** `1315abe` (`chore(infra): add ADR 009 3-layer QA, watchable Playwright, and CI dispatch`) on top of `M2.1` (`be858e8` + `d0137e3`) + `R5` (`d86ddf6`)
- **Active Slice Branch:** `feat/m2-2-profiles-and-extrude-revolve` (branching from landed `M2.1` + `infra/live-qa-and-ci` + `R5` base)
- **Test Counts:** Vitest: 26 passed (6 files, 0 skipped) | Playwright: 2 passed (2 files, 0 console/page/WebGL errors) | Typecheck: 5/5 tsconfigs green | Vite Production Build: green | Layer 2 Live Browser Playtest: PASS | Layer 3 `gh` CLI: READY (`dwaynechristopher73`)
- **Latest Session Handoff Report:** `docs/handoffs/sessions/2026-11-22-infra-live-qa-and-ci.md`
- **Active Next Session Prompt:** `docs/prompts/active-session.md` (**Milestone 2 Slice `M2.2`**: DCEL Closed-Loop Profiles, Verified `occt-wasm` Extrude/Revolve/Booleans, Normalized `tessellateWithFaces`, and Minimal `packages/app` Shims)
- **Queued Next After `M2.2`:** Lock ADR `010` from `docs/research/R5-sketcher-ui-and-m3-brep-topology.md`, then execute **`M2.3a`** (Interactive 2D Sketcher Workbench UI) and **`M2.3b`** (Inline Dimensions + Extrude/Revolve PropertyManagers + Golden E2E).

## Completed in Wave 1 (`infra/live-qa-and-ci` `1315abe`/`c7ef2aa` + Research `R5` `d86ddf6`)
1. **3-Layer QA & GitHub CI Harness (`1315abe`, ADR `009`):**
   - `packages/app/playwright.config.ts`, `packages/app/package.json`, `package.json`: opt-in `SJCAD_PW_HEADED`/`SJCAD_PW_SLOWMO` (`--ozone-platform-hint=auto` headed only) + `test:e2e:watch` & `test:e2e:ui`; headless `npm run verify` untouched.
   - `.github/workflows/ci.yml`: added `workflow_dispatch:` trigger.
   - `.agents/agents/verifier.md`, `docs/prompts/03-builder-session-template.md`, `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, `docs/handoffs/LIVE-TESTING-GUIDE.md`: codified ADR 009 Layer 1/2/3 verification gates.
   - Verified Layer 1 (`npm run verify` PASS), Layer 2 (live visible-cursor `browser` playtest PASS on `http://127.0.0.1:4173`), Layer 3 (`gh` CLI READY), and `@verifier` PASS.
2. **Research Deep Dive `R5` (`d86ddf6`, `docs/research/R5-sketcher-ui-and-m3-brep-topology.md`):**
   - Verified `occt.meshShape` `faceGroups` (`faceHash` -> `faceIndex`, folded immediately into `M2.2`'s `tessellateWithFaces`), `M2.3a`/`M2.3b` Sketcher SVG overlay + orthographic camera + latest-wins 60 FPS Worker drag architecture, `M3.1` `occt-wasm@5.18.1` `EvolutionData.*Indexed` persistent naming & compound-unwrapping rules, and `M3.2` `clipper2-ts` `1e6` cross-product overflow mitigation.

## Completed in Milestone 2 — Slice `M2.1` (`be858e8` / `d0137e3`)
1. **Unified `PrecisionProfile` & `DisplayUnit` Plumbing (`packages/kernel/src/precision/precision-profile.ts`, `feature-schema.ts`, `document-session.ts`):**
   - Locked `horology` (`1e-4 / 1e-6 mm`, `5e-4 mm` tessellation, `1e-5 mm` boolean fuzzy), `machining` (`1e-3 / 1e-5 mm`), and `leather` (`5e-2 / 1e-4 mm`) matching ADR 005 §2, plus pure `mm <-> um <-> in` conversion & formatting helpers.
   - Added `precisionProfile` (default `'machining'`) to `DocumentState`, deterministic `SET_PRECISION_PROFILE` undo/redo, profile-keyed B-Rep cache signatures, and automatic `defaultTessellation` mapping.
2. **Headless Pure-TypeScript 2D Sketch Schema & Hybrid Dogleg/LM Constraint Solver (`packages/kernel/src/sketch/`):**
   - `sketch-schema.ts`, `solver/linear-algebra.ts`, `solver/constraints.ts`, `solver/sketch-solver.ts`, and `solver/dogleg-solver.ts` with 15 new Vitest tests (`precision-profile.test.ts`, `sketch-jacobian.test.ts`, `sketch-solver.test.ts`).

## Completed Foundations (Phase 0 & Milestones 0–1)
- **Phase 0 Research Sprint (`c29ad7f`, merged into `main`):** Specs `R1`–`R4` (`docs/research/`) and ADRs `005`–`008` (`docs/decisions/`).
- **Milestone 1 (`4318b88`):** Hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, `Box`/`Cylinder`/`Sphere`, PropertyManager, deterministic undo/redo, STEP export (ADR `003`).
- **Milestone 0 (`f8b2ef0`):** Monorepo, `occt-wasm` adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright harness (ADRs `001`, `002`).
- **Autonomous Workflow Charter (`0e6f76a`, ADR `004`):** `NORTH-STAR.md`, `MASTER-ROADMAP.md`, zero-compaction handoff ceiling, GitHub Actions CI.
