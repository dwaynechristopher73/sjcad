# Active Next Session Prompt — Milestone 2 Slice M2.1: Precision Profiles & Headless 2D Sketch/Solver Core

> **Status:** READY TO RUN NOW in a fresh Gemini coding session.
> **Goal:** Implement unified `PrecisionProfile` & `DisplayUnit` plumbing plus the 100% headless pure-TypeScript 2D Sketch schema and Hybrid Dogleg/LM + SVD/QR Constraint Solver in `packages/kernel`, verified to `<= 1e-6 mm` (`horology`) with exact analytical Jacobians and zero regressions.

---

## Copy-Ready Prompt (Paste into Your Next Fresh Gemini Session)

```markdown
## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs: `docs/decisions/005-sketch-solver.md` (and `002-app-stack.md`, `003-workbench-ui.md`, `004-autonomous-workflow-and-domain-architecture.md`)
4. Relevant Research Spec: `docs/research/R1-sketch-solver-and-brep.md` (Sections 3, 4.1, 4.2, and 5.1)
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`
6. Existing kernel files: `packages/kernel/src/index.ts`, `packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/document/feature-schema.ts`, `packages/kernel/src/document/document-session.ts`

- **Active Slice ID:** `M2.1`
- **Target Git Branch:** `feat/m2-1-precision-sketch-solver` (branch from current green HEAD containing Phase 0 research & ADRs 005–008)
- **Active Precision Profiles Tested:** `horology` (`1e-4 mm` B-Rep / `1e-6 mm` solver), `machining` (`1e-3 mm` / `1e-5 mm`), `leather` (`5e-2 mm` / `1e-4 mm`)

## Goal
Based on the repository context, ADR 005, and R1 above, implement **Milestone 2 Slice M2.1 (Precision Profiles & Headless 2D Sketch/Solver Core)** entirely inside `packages/kernel`, with deterministic `SET_PRECISION_PROFILE` undo/redo in `DocumentSession`, exact analytical Jacobians for all 18 M2.1 constraints + internal `SketchArc` equations, Hybrid Powell Dogleg (minimum-norm SVD) + LM fallback convergence to `<= 1e-6 mm` (`horology`), exact DOF / redundant / conflicting / under-constrained diagnostics, drag stability, and zero regressions across `npm run verify`.

## Exact Scope & File Plan
### `packages/kernel` (100% Headless — Zero DOM / Three.js / `occt-wasm` Leakage)
1. **Create `packages/kernel/src/precision/precision-profile.ts`:**
   - Export `PrecisionProfileId = 'horology' | 'machining' | 'leather'`, `DisplayUnit = 'mm' | 'um' | 'in'`, `PrecisionProfile`, `PRECISION_PROFILES`, and `getPrecisionProfile(id)` matching the exact unified table in **ADR 005 Section 2** (including `brepToleranceMm`, `solverToleranceMm`, `solverInternalStopMm`, `booleanFuzzyToleranceMm`, `wireHealingToleranceMm`, `loopWeldToleranceMm`, `minFeatureSizeMm`, `unrollMaxEdgeErrorMm`, `defaultTessellation: { linearDeflectionMm, angularDeflectionRad }`, `defaultDisplayUnit`, `defaultDisplayDecimals`).
   - Export pure unit conversion & formatting utilities: `fromCanonicalMm(valueMm, unit)`, `toCanonicalMm(value, unit)`, `formatLength(valueMm, unit, decimals?)` (canonical storage stays strictly IEEE-754 `mm`).
2. **Update `packages/kernel/src/document/feature-schema.ts` and `packages/kernel/src/document/document-session.ts`:**
   - Add `readonly precisionProfile: PrecisionProfileId` (default `'machining'`) to `DocumentState` and `DocumentSessionOptions`.
   - Add `{ readonly type: 'SET_PRECISION_PROFILE'; readonly profile: PrecisionProfileId }` to `DocumentCommand` with deterministic `undo()` / `redo()` support and clone preservation.
   - When `DocumentSessionOptions.tessellationOptions` is omitted, map `PRECISION_PROFILES[state.precisionProfile].defaultTessellation` (`{ linearDeflectionMm, angularDeflectionRad }`) onto `TessellationOptions` (`{ linearDeflection, angularDeflection }` from `packages/kernel/src/port/brep-kernel.ts`).
   - Keep existing `FeatureNode` (`box | cylinder | sphere`) and `EvaluatedFeature` unions intact so `packages/app` requires zero changes in this slice.
3. **Create `packages/kernel/src/sketch/sketch-schema.ts`:**
   - Export `Vec2`, `OriginPlaneId`, `PlanarFaceSelector`, `SketchPlaneRef`, `SketchPlaneFrame`, and `resolveOriginPlaneFrame(plane, offset?)` matching ADR 003 / ADR 005 Z-up frames (`XY`, `XZ`, `YZ`).
   - Export `SketchEntityId`, `SketchConstraintId`, `SketchPointId`, `SketchPointEntity`, `SketchLineEntity`, `SketchCircleEntity`, `SketchArcEntity`, `SketchEntity`, `TangentMode`, `SketchConstraint` (all 18 M2.1 constraints: `coincident`, `fix`, `horizontal`, `vertical`, `parallel`, `perpendicular`, `tangent`, `equal`, `concentric`, `midpoint`, `pointOnLine`, `pointOnCircle`, `distance`, `horizontalDistance`, `verticalDistance`, `radius`, `diameter`, `angle` — each with `driving: boolean`), `SketchData`, and `createRectangleSketchPrimitives(origin, width, height, options?)`.
4. **Create `packages/kernel/src/sketch/solver/linear-algebra.ts`:**
   - Zero-dependency `Float64Array` dense linear algebra utilities: One-Sided Jacobi Thin SVD ($J = U \Sigma V^T$), Column-Pivoted Householder QR on $J^T$ (supporting pinned leading columns for internal arc equations), and SPD Cholesky / linear solve for LM damping.
5. **Create `packages/kernel/src/sketch/solver/constraints.ts`:**
   - Characteristic scaling $L_{\text{char}} = \text{clamp}(\text{bboxDiag}, 0.05, 1000.0)$.
   - Exact scale-normalized `mm` residuals and exact analytical Jacobians for all M2.1 constraints plus the 2 internal Euclidean radial equations per `SketchArcEntity`, including **first-order non-degenerate shared-endpoint tangency** (`Line–Arc` and `Arc–Arc` sharing a point) and branch-cut-free `atan2` `angle` constraints (R1 Section 4.1).
   - Post-solve measurement evaluator for `driving: false` reference dimensions (`drivenValues`).
6. **Create `packages/kernel/src/sketch/solver/sketch-solver.ts` and `packages/kernel/src/sketch/solver/dogleg-solver.ts`:**
   - Export `SketchSolveStatus`, `SketchDragTarget`, `SketchSolveOptions`, `SketchSolveResult`, `SketchSolver` port interface, and `createDoglegSketchSolver(): SketchSolver`.
   - Implement connected-component BFS partitioning, Trust-Region Powell Dogleg (minimum-norm SVD Gauss-Newton step + Cauchy step + radius positivity floor), adaptive column-scaled Levenberg-Marquardt fallback, SVD numerical rank (`dof = n - rank`), `underConstrainedPointIds` ($V_0$), `conflictingConstraintIds` ($U_0$), `redundantConstraintIds` (Column-Pivoted QR on $J^T$), step-subdivided nullspace-projected continuation drag (`dragTarget`), and post-solve Union-Find `Coincident` cluster mean snapping.
7. **Update `packages/kernel/src/index.ts`:**
   - Re-export all new precision, sketch schema, and sketch solver types and factories cleanly (maintaining `.js` ESM relative extensions and `verbatimModuleSyntax`).

### `packages/app`
- **Omitted (Kernel-Only Vertical Slice):** Do not modify `packages/app` source files in M2.1. Existing Playwright E2E and Vite production build must stay 100% green untouched.

### Verification Tests (`packages/kernel/tests/`)
1. **`precision-profile.test.ts`:** Verify all 3 profiles (`horology`, `machining`, `leather`) match North Star / ADR 005 tolerances, verify `mm <-> um <-> in` exact round-trip conversion (`< 1e-12`), and verify `SET_PRECISION_PROFILE` command + deterministic `undo()` / `redo()` + `getActiveShapeCount() === 0` in `DocumentSession`.
2. **`sketch-jacobian.test.ts`:** Verify analytical Jacobian against central finite differences (`h = 1e-7`) across **every** M2.1 constraint kind + internal arc equations + shared-endpoint tangency at both `0.1 mm` (`horology`) and `100 mm` (`machining`) scales (`max relative error < 1e-7`).
3. **`sketch-solver.test.ts`:**
   - Rectangle DOF progression (`8 -> 6 -> 2 -> 0`), `fully_constrained` (`maxResidual <= 1e-6 mm`), redundant constraint attribution (`over_constrained_redundant`, exact redundant ID, `dof === 0`), and conflicting constraint isolation (`over_constrained_conflicting`, exact conflicting IDs).
   - Horology micro-scale bridge contour (`horology` profile, `0.05 mm`–`3.0 mm` features, `angle(37.5°)`, shared-endpoint `tangent`, `radius(0.15 mm)`, `concentric`, `midpoint`, `equal`, `pointOnLine`, `pointOnCircle`, plus a `driving: false` reference dimension): converges with `status === 'fully_constrained'`, `dof === 0`, `maxResidual <= 1e-6 mm`, accurate `drivenValues`, and `< 10 ms` typical solve time.
   - Interactive drag stability: drag a free vertex of a constrained linkage / point-on-circle across a `120°` arc in 20 steps with `maxResidual <= 1e-6 mm`, zero conflict statuses, and zero branch flips.
   - Disconnected multi-island sketch: verify independent component solving and accurate per-point `underConstrainedPointIds`.
   - Origin plane frame orthogonality (`XY`, `XZ`, `YZ` right-handed `cross(xAxis, yAxis) === normal`).
4. **Existing tests (`boundaries.test.ts`, `box-kernel.test.ts`, `document-session.test.ts`):** Must continue passing with zero modifications to existing tolerances.

## Non-Goals (Anti-Scope-Drift)
- Do not implement closed-loop DCEL profile extraction or OCCT Wire/Face/Extrude/Revolve B-Rep methods (reserved for **M2.2**).
- Do not add `sketch`, `extrude`, or `revolve` nodes to `FeatureNode` or modify `packages/app` UI/Worker/Viewport files (reserved for **M2.2** / **M2.3**).
- Do not add any external npm runtime dependencies (solver and linear algebra are 100% pure TypeScript in `packages/kernel`).
- Do not weaken numeric tolerances, skip tests, or refactor unrelated Milestone 0/1 code.

## Zero-Compaction Context Budget Rule
- Target completing this slice within **40–65% context**.
- **Hard ceiling: 70% context.** Never trigger or rely on context compaction.
- If approaching ~70% context before full completion: stop adding code immediately, ensure the branch builds cleanly (or commit WIP clearly labeled `wip(m2.1): checkpoint`), write a complete handoff report to `docs/handoffs/sessions/<YYYY-MM-DD>-m2-1.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and stop cleanly.

## Execution & Verification Protocol
1. Create/switch to branch `feat/m2-1-precision-sketch-solver`.
2. Implement cleanly in vertical increments (`precision-profile` -> `DocumentSession` profile plumbing -> `sketch-schema` -> `linear-algebra` -> `constraints` + `sketch-jacobian.test.ts` -> `dogleg-solver` + `sketch-solver.test.ts`), running targeted `npm run typecheck` and `npm run test:unit` as you go.
3. Run the full verification gate: `npm run verify` (`typecheck`, `test:unit`, `build`, `test:e2e`).
4. Invoke `@verifier` to independently audit `git diff` against `01-sjcad-invariants.md`, `NORTH-STAR.md`, and ADR 005 and certify `npm run verify` results.
5. Commit verified changes on `feat/m2-1-precision-sketch-solver`, update `docs/handoffs/CURRENT-STATE.md`, and write `docs/handoffs/sessions/<YYYY-MM-DD>-m2-1.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Contract & Precision):** `npm run verify` passes 100% (5/5 tsconfigs, all Vitest suites including Jacobian FD check `< 1e-7` and `horology` convergence `<= 1e-6 mm`, Vite production build, and Playwright E2E) with zero skipped tests and `getActiveShapeCount() === 0`.
- **Check 2 (Boundary & Scope Guard):** `@verifier` confirms zero DOM/Three.js/`occt-wasm` imports in the new precision/sketch modules, deterministic undo/redo for `SET_PRECISION_PROFILE`, and zero edits to `packages/app` or out-of-scope M2.2/M2.3 features.
- **Check 3 (Handoff & Honesty Guard):** Session finishes below 70% context with zero compaction, writes `docs/handoffs/sessions/<YYYY-MM-DD>-m2-1.md`, and explicitly documents any solver convergence edge cases or numerical limits observed rather than masking them.
```

---

## Strategic Alignment Brief (Planner Calibration)
- **What Changed & Why:**
  - Reconciled `PrecisionProfile` across R1–R4 into one canonical module (`packages/kernel/src/precision/precision-profile.ts`) with explicit `*Mm`/`*Rad` suffixes and horology-safe `5e-4 mm` tessellation / `1e-5 mm` boolean fuzzy tolerances.
  - Scoped `M2.1` strictly to `packages/kernel` (omitting `FeatureNode` union expansion until `M2.2`) so `packages/app`'s exhaustive `FeatureNode.kind` switches stay untouched and `M2.1` stays cleanly inside the 40–65% context budget.
  - Mandated an explicit finite-difference Jacobian verification suite (`sketch-jacobian.test.ts`) before solver integration so analytical gradient bugs cannot hide behind LM damping.
- **3 Binary Pass/Fail Verification Checks:** Embedded directly in `Definition of Done` above (Contract & Precision, Boundary & Scope Guard, Handoff & Honesty Guard).
