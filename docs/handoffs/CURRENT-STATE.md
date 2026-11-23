# SJ Cad — Current State

- **Active Milestone:** Milestone 2 — 2D Parametric Sketcher, Constraint Solver & Profile Extrusion (Slice `M2.1` Complete -> Ready for `@planner` to emit Slice `M2.2`)
- **Status:** Slice `M2.1` (Precision Profiles & Headless 2D Sketch/Solver Core) Complete & Verified on `feat/m2-1-precision-sketch-solver` | `docs/phase0-research-sprint` merged into `main` (`c29ad7f`)
- **Last Green Code Commit:** `be858e8` (`feat(m2.1): add unified precision profiles and headless 2D Dogleg/LM sketch solver`)
- **Active Slice Branch:** `feat/m2-1-precision-sketch-solver`
- **Test Counts:** Vitest: 26 passed (6 files, 0 skipped) | Playwright: 2 passed (2 files, 0 console/page/WebGL errors) | Typecheck: 5/5 tsconfigs green | Vite Production Build: green
- **Latest Session Handoff Report:** `docs/handoffs/sessions/2026-11-22-m2-1.md`
- **Next Action:** Invoke `@planner` to review `docs/handoffs/sessions/2026-11-22-m2-1.md` and emit Slice `M2.2` (DCEL Closed-Loop Profile Extraction & Verified `occt-wasm` Sketch-to-BRep Extrude/Revolve/Booleans) into `docs/prompts/active-session.md`.

## Completed in Milestone 2 — Slice `M2.1` (`be858e8`)
1. **Unified `PrecisionProfile` & `DisplayUnit` Plumbing (`packages/kernel/src/precision/precision-profile.ts`, `feature-schema.ts`, `document-session.ts`):**
   - Locked `horology` (`1e-4 / 1e-6 mm`, `5e-4 mm` tessellation, `1e-5 mm` boolean fuzzy), `machining` (`1e-3 / 1e-5 mm`), and `leather` (`5e-2 / 1e-4 mm`) matching ADR 005 §2, plus pure `mm <-> um <-> in` conversion & formatting helpers (`fromCanonicalMm`, `toCanonicalMm`, `formatLength`).
   - Added `precisionProfile` (default `'machining'`) to `DocumentState` and `DocumentSessionOptions`, deterministic `SET_PRECISION_PROFILE` undo/redo command, profile-keyed B-Rep cache signatures (preventing stale OCCT triangulation caching across profile switches), and automatic `defaultTessellation` mapping when `tessellationOptions` is omitted.
2. **Headless Pure-TypeScript 2D Sketch Schema & Hybrid Dogleg/LM Constraint Solver (`packages/kernel/src/sketch/`):**
   - `sketch-schema.ts`: Z-up orthonormal `resolveOriginPlaneFrame` (`XY`, `XZ`, `YZ` with signed offsets), `SketchEntity` (`point`, `line`, `circle`, 5-DOF `arc`), all 18 M2.1 `SketchConstraint` kinds (`driving: boolean`), and `createRectangleSketchPrimitives`.
   - `solver/linear-algebra.ts`: Zero-dependency `Float64Array` One-Sided Jacobi SVD (with 2-pass MGS orthonormal basis completion), tie-preserving Column-Pivoted Householder QR with pinned leading columns, and SPD Cholesky solver.
   - `solver/constraints.ts`: Characteristic scaling `L_char = clamp(bboxDiag, 0.05, 1000.0)`, exact analytical Jacobians for all 18 constraint kinds + internal arc radial & `point.fixed` equations + first-order shared-endpoint `Line–Arc` and `Arc–Arc` tangency + branch-cut-free `atan2` `angle` + post-solve `drivenValues` evaluator.
   - `solver/sketch-solver.ts` & `solver/dogleg-solver.ts`: Connected-component BFS partitioning, Trust-Region Powell Dogleg (minimum-norm SVD Gauss-Newton + Cauchy + radius positivity guard), column-scaled adaptive LM fallback, exact SVD/QR diagnostics (`dof`, `rank`, `underConstrainedPointIds`, `redundantConstraintIds`, `conflictingConstraintIds`), step-subdivided nullspace continuation drag, and fixed-point-anchored `Coincident` cluster snapping.
3. **Verification Suites Added (`packages/kernel/tests/`):**
   - `precision-profile.test.ts` (4 tests): North Star/ADR 005 table checks, `< 1e-12` unit round-trips, `SET_PRECISION_PROFILE` undo/redo & tessellation quality updates, zero leaked handles (`getActiveShapeCount() === 0`).
   - `sketch-jacobian.test.ts` (3 tests): All 18 constraint kinds + internal arc equations + coincident-joined shared-endpoint tangency verified against central finite differences (`< 1e-7` relative error at both `0.1 mm` horology and `100 mm` machining scales).
   - `sketch-solver.test.ts` (8 tests): Origin plane orthogonality, SVD reconstruction (`< 1e-13`), rectangle DOF progression (`8 -> 6 -> 2 -> 0`), redundant/conflicting attribution, horology micro-scale bridge contour (`<= 1e-6 mm`, `< 10 ms`), 20-step `120°` interactive drag stability (circle & 4-bar Grashof linkage), multi-island diagnostics, arc-arc tangency, redundant arc pinning, locked-point drag, and `1000 mm` leather panel convergence.

## Completed Foundations (Phase 0 & Milestones 0–1)
- **Phase 0 Research Sprint (`c29ad7f`, merged into `main`):** Specs `R1`–`R4` (`docs/research/`) and ADRs `005`–`008` (`docs/decisions/`) verified directly against installed `occt-wasm@5.18.1` (`^5.17.2`).
- **Milestone 1 (`4318b88`):** Fusion 360 + SolidWorks hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, multi-primitive feature tree (`Box`, `Cylinder`, `Sphere`), PropertyManager draft/preview/commit, deterministic undo/redo, single/compound STEP export (ADR `003`).
- **Milestone 0 (`f8b2ef0`):** Monorepo (`packages/kernel`, `packages/app`), `occt-wasm` headless adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright verification harness (ADRs `001`, `002`).
- **Autonomous Workflow & North Star Charter (`0e6f76a`, ADR `004`):** Immutable `NORTH-STAR.md`, `MASTER-ROADMAP.md`, zero-compaction 40–65% / 70% hard handoff ceiling, GitHub Actions CI (`.github/workflows/ci.yml`).
