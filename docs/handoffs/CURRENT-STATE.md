# SJ Cad — Current State

- **Active Milestone:** Infrastructure Slice `infra/live-qa-and-ci` Complete (`feat/infra-live-qa-and-ci`) -> Next: **Milestone 2 Slice `M2.2`** (`feat/m2-2-profiles-and-extrude-revolve`)
- **Status:** Slice `infra/live-qa-and-ci` Complete & Verifier-Audited (`PASS`) on `feat/infra-live-qa-and-ci` | Layer 1 (`npm run verify`) PASS | Layer 2 (Live Browser Playtest) PASS | Layer 3 (`gh` CLI) READY | Ready for `M2.2`
- **Last Green Code Commit:** `1315abe` (`chore(infra): add ADR 009 3-layer QA, watchable Playwright, and CI dispatch`) on top of `M2.1` (`be858e8` + `d0137e3` + `a0788ad` + `30b64da`)
- **Active Slice Branch:** `feat/infra-live-qa-and-ci` (ready to land and branch `feat/m2-2-profiles-and-extrude-revolve`, or trigger GitHub Actions CI upon push)
- **Test Counts:** Vitest: 26 passed (6 files, 0 skipped) | Playwright: 2 passed (2 files, 0 console/page/WebGL errors) | Typecheck: 5/5 tsconfigs green | Vite Production Build: green | Layer 2 Live Browser Playtest: PASS (0 console/page/WebGL errors)
- **Latest Session Handoff Report:** `docs/handoffs/sessions/2026-11-22-infra-live-qa-and-ci.md`
- **Active Next Session Prompt:** `docs/prompts/active-session.md` (ready for `@planner` / coordinator to promote queued `M2.2` prompt)
- **Queued Slice Next:** **Milestone 2 Slice `M2.2`** (`feat/m2-2-profiles-and-extrude-revolve`: DCEL Closed-Loop Profile Extraction, OCCT Wire/Face/Extrude/Revolve/Booleans, `DocumentSession` dependency graph, and minimal `packages/app` exhaustiveness shims), followed by split UI slices **`M2.3a`** and **`M2.3b`**.

## Completed in Infrastructure Slice `infra/live-qa-and-ci` (`1315abe`)
1. **Opt-In Watchable Playwright & Wayland Support (`packages/app/playwright.config.ts`, `packages/app/package.json`, `package.json`):**
   - Preserved default `headless: true` and exact 5 SwiftShader WebGL flags for `npm run verify` and CI.
   - Added opt-in `SJCAD_PW_HEADED` (`1`/`true`) and `SJCAD_PW_SLOWMO` (default `250` ms when headed, omitted when headless) with `--ozone-platform-hint=auto` appended only when headed, plus `test:e2e:watch` and `test:e2e:ui` scripts.
2. **GitHub Actions Manual Dispatch (`.github/workflows/ci.yml`):**
   - Added `workflow_dispatch:` to `SJ Cad Verification Gate` alongside `push`/`pull_request` on `[main, master]`.
3. **ADR 009 Autonomous QA Templates & Operator Guide (`.agents/agents/verifier.md`, `docs/prompts/03-builder-session-template.md`, `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, `docs/handoffs/LIVE-TESTING-GUIDE.md`):**
   - Codified 3-layer QA gate (Layer 1 headless `npm run verify`, Layer 2 live `/browser` playtest + opt-in watchable Playwright, Layer 3 `gh` CLI preflight & CI dispatch), read-only verifier reporting, and Wayland/sandbox honesty rules.
4. **3-Layer Verification & Audit:**
   - Layer 1 `npm run verify`: PASS (5/5 tsconfigs, 26 Vitest, Vite build 1.60s, 2/2 Playwright E2E 8.3s, 6/6 + 7/7 env-var config checks).
   - Layer 2 Live Browser Playtest (`http://127.0.0.1:4173`): PASS via coordinator-invoked `browser` subagent (`Box 1` -> `Cylinder 1` commit -> `Undo` -> `Redo`, 0 console/page/WebGL errors, host-verified `BROWSER_HOST_FACTS` screenshot).
   - Layer 3 `gh` Preflight: `READY` (`mise`-installed `gh` authenticated as `dwaynechristopher73`, scopes `gist, read:org, repo, workflow`).
   - Independent `@verifier` diff/contract audit: `PASS`.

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
