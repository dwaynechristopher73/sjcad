# Session Handoff Report — `2026-11-22-phase0-research`

- **Slice ID & Branch:** `phase0-research` (`docs/phase0-research-sprint`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~60%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** `pending commit on docs/phase0-research-sprint` (updated in commit message & summary)
- **North Star Alignment Check:** `PASS` (independently audited by `@planner` with all 4 consistency patches applied)

## 1. Completed Deliverables
- **Phase 0 Cross-Domain Research Specifications (`docs/research/`):**
  - `docs/research/R1-sketch-solver-and-brep.md` — 2D constraint solver evaluation (`solvespace`/`libslvs` rejected on GPL-3.0; `@salusoft89/planegcs` deferred behind `SketchSolver` port; Pure-TS connected-component Powell Dogleg + SVD/QR + LM selected), analytical residuals/Jacobians for all 18 M2.1 constraints + internal arc equations, DCEL half-edge profile extraction, and verified `occt-wasm@5.18.1` Sketch-to-BRep pipeline.
  - `docs/research/R2-leathercraft-and-surfacing.md` — Hybrid native `occt-wasm@5.18.1` surfacing + pure-TS Cox-de Boor NURBS evaluator, 3-tier `UnrollSrf`/`Squish` flattening (Analytic -> Ruling Hinge `<= 0.05 mm` -> LSCM + Asymmetric ARAP), and parametric leathercraft tools (pricking-iron stitch lines `2.7–5.0 mm`, variable seam allowances, neutral-axis gussets, skiving/hardware, Clipper2 NFP hide nesting).
  - `docs/research/R3-horology-and-assemblies.md` — Canonical `mm` + explicit `PrecisionProfile` plumbing for `m = 0.05 mm` watch gears, NIHS-20-02 epicycloidal & ISO 53 involute gear math, custom TS `SE(3)` Lie-algebra LM + grounded-tree mate/kinematic solver (rejecting GPL-3.0 `slvs`), tolerance stacks (Worst-Case/RSS/ISO 286/horology fits), and arena-scoped exact interference checking.
  - `docs/research/R4-manufacturing-and-cam.md` — Zero-dependency Tier-1 SVG (1:1 `mm`, baked Y-flip, LightBurn palette, kerf), DXF (`AC1009` R12 + `AC1015` R2000+), HPGL/PLT (`40 plu/mm` + drag/tangential knife kinematics), XCAF STEP AP214/AP242 + companion JSON/Markdown Setup Sheets, and Tier-2 multi-axis CAM IR + modular Post-Processors + Z-map / Tri-Dexel Worker simulation.
- **Architecture Decision Records Locked (`docs/decisions/`):**
  - `docs/decisions/005-sketch-solver.md` — Unified `PrecisionProfile` table reconciled across R1–R4, pure-TS `SketchSolver` port, 5-DOF `SketchArc`, DCEL profiles, and verified `occt-wasm` B-Rep rules.
  - `docs/decisions/006-surfacing-and-leathercraft.md` — Surfacing, 3-tier unroll/flatten, and Clipper2 leathercraft/nesting baseline.
  - `docs/decisions/007-horology-and-assemblies.md` — Horology precision, NIHS-20-02/ISO 53 gears, `SE(3)` kinematic solver, tolerance stacks, and interference baseline.
  - `docs/decisions/008-manufacturing-and-cam.md` — Tier-1 SVG/DXF/HPGL/XCAF STEP + Setup Sheet, unified `Polygon2DKernel` (`Clipper2` `BSL-1.0`, `1e6` = `1 nm` scale), and Tier-2 multi-axis CAM/Post-Processor baseline.
- **Next-Session Prompt & State Updated:**
  - `docs/prompts/active-session.md` — Ready-to-run Gemini-calibrated prompt for **Milestone 2 Slice `M2.1`** (`feat/m2-1-precision-sketch-solver`).
  - `docs/handoffs/CURRENT-STATE.md` — Updated with Phase 0 completion, ADRs `005`–`008`, and `M2.1` handoff.

## 2. Verification Gate Results (`packages/` untouched — 0 source edits)
- `git status --short packages/`: **0 modified files** (strict research-only scope guard verified).
- Strict TypeScript Typecheck (`5/5` tsconfigs via `./node_modules/.bin/tsc`): `PASS` (`5/5` tsconfigs).
- Vitest Unit Suite (`./node_modules/.bin/vitest run --root packages/kernel`): `PASS` (`11` passed, `0` failed, `0` skipped).
- Vite Production Build (`./node_modules/.bin/vite build packages/app`): `PASS` (`2.02s`).
- Playwright E2E: Unchanged since last green commit `4318b88` (`2` passed, `0` console/page/WebGL errors; zero code changes under `packages/`).
- WASM Handle Leak Check (`getActiveShapeCount() === 0`): `PASS` (verified in Vitest `document-session.test.ts` & `box-kernel.test.ts`).
- Independent `@planner` Audit: `PASS` after applying all 4 consistency patches.

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **Verified `occt-wasm@5.18.1` Critical Catches (Locked in ADRs `005`–`008`):**
  1. `occt.surfaceData(face).normal` ignores `shapeOrientation(face)` -> must negate normal when `'reversed'`.
  2. Use 3-point `occt.makeArcEdge(start, mid, end)` (splitting `|sweep| > 1.5π`) instead of `makeCircleArc` on arbitrary planes.
  3. Default `tessellate()` `linearDeflection = 0.1 mm` destroys `m = 0.05 mm` watch-gear teeth -> `horology` profile locks `5e-4 mm` linear deflection and `1e-5 mm` `booleanOp` `fuzzyValue` (`0` for interference `Common`).
  4. `XCAFDocument` supports names, sRGB colors, hierarchy, AP203/AP214/AP242, and round-trip import, but does not bind `MaterialTool`/`DimTolTool` -> companion JSON/Markdown Manufacturing Setup Sheet required.
  5. `RawMeshData` / `Mesh` exposes `faceGroups` for picking, but no `uvs` -> pure-TS Cox-de Boor NURBS evaluator reconstructs UVs & `D1`/`D2` derivatives in M4.1.
- **License Hygiene Guard:** Both `solvespace`/`libslvs` (GPL-3.0) and `deepnest-next` (AGPLv3) were explicitly rejected; pure-TS solvers and `BSL-1.0` Clipper2 preserve permissive licensing.
- **Explicit `Unverified — needs spike` Items Registered:** Documented in ADRs `005`–`008` (`addHolesInFace` wire winding in M2.2; `clipper2-ts` vs `clipper2-wasm` ESM/Worker spike in M3.2; `offset()` on open faces in M4.1; `XCAFDocument.addChild` Euler order & `booleanOp(Common)` on `located()` shapes in M5.1; licensed SNV NIHS-20-02 / Seitz tables in M6.1/M6.2; `@opencamlib/opencamlib`, LinuxCNC TCPC, and Ruida `.rd` binary in M7).

## 4. Remaining Work
- None for Phase 0 (`COMPLETE`).

## 5. Recommendations for Next Session (`M2.1`)
- Launch a fresh Gemini coding session executing `docs/prompts/active-session.md` (`Milestone 2 Slice M2.1`: `feat/m2-1-precision-sketch-solver`).
- Keep `M2.1` strictly inside `packages/kernel` (no `packages/app` exhaustive-switch churn); wire `SketchFeatureNode` / `ExtrudeFeatureNode` / `RevolveFeatureNode` + DCEL profiles + OCCT B-Rep methods in `M2.2`.
