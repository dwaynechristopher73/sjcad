# SJ Cad — Current State

- **Active Milestone:** Infrastructure Slice `infra/live-qa-and-ci` (ADR `009`, sequenced immediately after `M2.1` and before `M2.2`)
- **Status:** Slice `M2.1` Complete & Planner-Audited (`PASS`) on `feat/m2-1-precision-sketch-solver` | ADR `009` Locked | Ready for `feat/infra-live-qa-and-ci`
- **Last Green Code Commit:** `be858e8` (`feat(m2.1): add unified precision profiles and headless 2D Dogleg/LM sketch solver`) + `d0137e3` (handoff docs)
- **Active Slice Branch:** `feat/m2-1-precision-sketch-solver` (ready to branch `feat/infra-live-qa-and-ci` from current verified HEAD, or merge `M2.1` into `main` once `gh` CI is active)
- **Test Counts:** Vitest: 26 passed (6 files, 0 skipped) | Playwright: 2 passed (2 files, 0 console/page/WebGL errors) | Typecheck: 5/5 tsconfigs green | Vite Production Build: green
- **Latest Session Handoff Report:** `docs/handoffs/sessions/2026-11-22-m2-1.md`
- **Active Next Session Prompt:** `docs/prompts/active-session.md` (**Infra Slice `infra/live-qa-and-ci`**: Live Visual Browser QA, Watchable Playwright & GitHub Actions CI Dispatch)
- **Queued Slice After Infra:** **Milestone 2 Slice `M2.2`** (`feat/m2-2-profiles-and-extrude-revolve`: DCEL Closed-Loop Profile Extraction, OCCT Wire/Face/Extrude/Revolve/Booleans, `DocumentSession` dependency graph, and minimal `packages/app` exhaustiveness shims), followed by split UI slices **`M2.3a`** and **`M2.3b`**.

## Planner Audit & Architecture Updates (`2026-11-22`)
1. **Slice `M2.1` Audit (`PASS`):** Verified `be858e8` + `d0137e3` and `docs/handoffs/sessions/2026-11-22-m2-1.md` against `NORTH-STAR.md`, `01-sjcad-invariants.md`, and ADR `005`. Zero goal drift, zero DOM/Three.js/`occt-wasm` leakage in new precision/sketch modules, `< 1e-7` finite-difference Jacobian accuracy across all 18 constraint kinds, `<= 1e-6 mm` horology convergence in `< 2 ms`, deterministic `SET_PRECISION_PROFILE` undo/redo, `getActiveShapeCount() === 0`, and `~48%` context usage with zero compaction.
2. **ADR `009` Locked (`docs/decisions/009-live-browser-and-ci-verification.md`):** Established the 3-layer QA & Verification architecture:
   - **Layer 1 (All slices):** Strict headless `npm run verify`.
   - **Layer 2 (UI-touching slices; explicit `N/A` on kernel-only slices):** Live visible-cursor hands-on playtest via Antigravity's `browser` subagent against local `localhost` + opt-in local watchable Playwright (`test:e2e:watch` / `test:e2e:ui`).
   - **Layer 3 (Before PR merge to `main`):** Real GitHub Actions CI (`workflow_dispatch:` + push/PR) via `gh` CLI with honest preflight (`BLOCKED` reporting when `gh` is missing/unauthenticated on host) and explicit Builder vs. read-only `@verifier` execution rules.
3. **Roadmap Calibration (`docs/roadmap/MASTER-ROADMAP.md`):** Marked Phase 0 & `M2.1` complete, scheduled `infra/live-qa-and-ci` immediately ahead of `M2.2`, and split `M2.3` into `M2.3a` and `M2.3b` to protect the 40–65% context budget.

## Completed in Milestone 2 — Slice `M2.1` (`be858e8`)
1. **Unified `PrecisionProfile` & `DisplayUnit` Plumbing (`packages/kernel/src/precision/precision-profile.ts`, `feature-schema.ts`, `document-session.ts`):**
   - Locked `horology` (`1e-4 / 1e-6 mm`, `5e-4 mm` tessellation, `1e-5 mm` boolean fuzzy), `machining` (`1e-3 / 1e-5 mm`), and `leather` (`5e-2 / 1e-4 mm`) matching ADR 005 §2, plus pure `mm <-> um <-> in` conversion & formatting helpers (`fromCanonicalMm`, `toCanonicalMm`, `formatLength`).
   - Added `precisionProfile` (default `'machining'`) to `DocumentState` and `DocumentSessionOptions`, deterministic `SET_PRECISION_PROFILE` undo/redo command, profile-keyed B-Rep cache signatures (preventing stale OCCT triangulation caching across profile switches), and automatic `defaultTessellation` mapping when `tessellationOptions` is omitted.
2. **Headless Pure-TypeScript 2D Sketch Schema & Hybrid Dogleg/LM Constraint Solver (`packages/kernel/src/sketch/`):**
   - `sketch-schema.ts`, `solver/linear-algebra.ts`, `solver/constraints.ts`, `solver/sketch-solver.ts`, and `solver/dogleg-solver.ts` with connected-component BFS, Trust-Region Powell Dogleg + LM fallback, exact SVD/QR diagnostics, step-subdivided nullspace continuation drag, and fixed-point-anchored `Coincident` cluster snapping.
3. **Verification Suites Added (`packages/kernel/tests/`):**
   - `precision-profile.test.ts` (4 tests), `sketch-jacobian.test.ts` (3 tests), `sketch-solver.test.ts` (8 tests).

## Completed Foundations (Phase 0 & Milestones 0–1)
- **Phase 0 Research Sprint (`c29ad7f`, merged into `main`):** Specs `R1`–`R4` (`docs/research/`) and ADRs `005`–`008` (`docs/decisions/`) verified directly against installed `occt-wasm@5.18.1` (`^5.17.2`).
- **Milestone 1 (`4318b88`):** Fusion 360 + SolidWorks hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, multi-primitive feature tree (`Box`, `Cylinder`, `Sphere`), PropertyManager draft/preview/commit, deterministic undo/redo, single/compound STEP export (ADR `003`).
- **Milestone 0 (`f8b2ef0`):** Monorepo (`packages/kernel`, `packages/app`), `occt-wasm` headless adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright verification harness (ADRs `001`, `002`).
- **Autonomous Workflow & North Star Charter (`0e6f76a`, ADR `004`):** Immutable `NORTH-STAR.md`, `MASTER-ROADMAP.md`, zero-compaction 40–65% / 70% hard handoff ceiling, GitHub Actions CI (`.github/workflows/ci.yml`).
