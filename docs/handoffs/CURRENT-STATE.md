# SJ Cad — Current State

- **Active Milestone:** Milestone 2 — 2D Parametric Sketcher, Constraint Solver & Profile Extrusion (Slice `M2.1` Ready)
- **Status:** Phase 0 Upfront Cross-Domain Research Sprint (`R1`–`R4`) & ADRs `005`–`008` Complete & Verified | Ready for Milestone 2 Slice `M2.1`
- **Last Green Code Commit:** `4318b88` (`feat(m1): hybrid workbench UI, Z-up viewport, and multi-primitive feature tree`)
- **Active Research/Planning Branch:** `docs/phase0-research-sprint`
- **Test Counts:** Vitest: 11 passed (3 files) | Playwright: 2 passed (2 files) | Typecheck: 5/5 tsconfigs green
- **Active Next Session Prompt:** `docs/prompts/active-session.md` (**Milestone 2 Slice `M2.1`**: Precision Profiles & Headless 2D Sketch/Solver Core)

## Completed in Phase 0 — Upfront Cross-Domain Research Sprint (`R1`–`R4`) & ADRs `005`–`008`
1. **Four Grounded Research Specifications (`docs/research/`, verified directly against installed `occt-wasm@5.18.1` / `^5.17.2`):**
   - `docs/research/R1-sketch-solver-and-brep.md` — Pure-TS headless 2D constraint solver (connected components + Powell Dogleg minimum-norm SVD + LM fallback + SVD/QR rank & conflict diagnostics + nullspace continuation drag), DCEL half-edge closed-loop & inner-hole profile extraction, and verified `occt-wasm` Sketch-to-BRep pipeline (catching `surfaceData(face).normal` orientation negation and `makeArcEdge(start, mid, end)` requirement).
   - `docs/research/R2-leathercraft-and-surfacing.md` — Hybrid native `occt-wasm` NURBS/loft/2-rail-sweep/fill + pure-TS Cox-de Boor evaluator (for `D1`/`D2`, ruling directions, Gordon `NetworkSrf`, mesh UV recovery), 3-tier `UnrollSrf`/`Squish` flattening (Analytic -> Ruling Hinge `<= 0.05 mm` -> LSCM + Asymmetric ARAP), and parametric leathercraft tools (stitch lines `2.7–5.0 mm`, variable seam allowances, neutral-axis gussets, skiving/hardware, NFP hide nesting).
   - `docs/research/R3-horology-and-assemblies.md` — Canonical `mm` + explicit `PrecisionProfile` plumbing (fixing OCCT `0.1 mm` tessellation & `booleanOp` fuzzy defaults for `m = 0.05 mm` watch gears), NIHS-20-02 epicycloidal & ISO 53 involute gear math (single closed planar wire -> extrude), custom TS `SE(3)` Lie-algebra LM + grounded-tree mate/kinematic solver (rejecting GPL-3.0 `slvs`), tolerance stacks (Worst-Case/RSS/ISO 286/horology fits), and arena-scoped exact interference checking.
   - `docs/research/R4-manufacturing-and-cam.md` — Zero-dependency Tier-1 SVG (1:1 `mm`, baked Y-flip, LightBurn hex palette, kerf), DXF (`AC1009` R12 + `AC1015` R2000+), HPGL/PLT (`40 plu/mm` + drag/tangential knife kinematics), XCAF STEP AP214/AP242 + companion JSON/Markdown Setup Sheets, and Tier-2 headless 2.5D–5-axis CAM IR + modular Post-Processors (GRBL, LinuxCNC, Mach3/4, Haas, Fanuc, Siemens, Heidenhain, HPGL/PLT) + Z-map / Tri-Dexel Worker simulation.
2. **Architecture Decision Records Locked (`docs/decisions/`):**
   - `docs/decisions/005-sketch-solver.md` — Reconciled unified `PrecisionProfile` table (`horology` `5e-4 mm` tessellation / `1e-5 mm` boolean fuzzy / `1e-6 mm` solver), pure-TS `SketchSolver` port (rejecting GPL-3.0 `libslvs`, deferring LGPL-2.1 `@salusoft89/planegcs` as M4+ fallback), 5-DOF `SketchArc` + first-order shared-endpoint tangency, DCEL profiles, and verified `occt-wasm` B-Rep rules.
   - `docs/decisions/006-surfacing-and-leathercraft.md` — Surfacing, 3-tier unroll/flatten, and Clipper2-backed leathercraft/nesting baseline.
   - `docs/decisions/007-horology-and-assemblies.md` — Horology precision, NIHS-20-02/ISO 53 gears, `SE(3)` kinematic solver, tolerance stacks, and interference baseline.
   - `docs/decisions/008-manufacturing-and-cam.md` — Tier-1 SVG/DXF/HPGL/XCAF STEP + Setup Sheet, unified `Polygon2DKernel` (`Clipper2` `BSL-1.0`, `1e6` = `1 nm` scale), and Tier-2 multi-axis CAM/Post-Processor baseline.
3. **Next Coding Slice Planned (`docs/prompts/active-session.md`):**
   - **Slice `M2.1`** (`feat/m2-1-precision-sketch-solver`): Kernel-only vertical slice implementing `PrecisionProfile` + `DisplayUnit`, `SET_PRECISION_PROFILE` undo/redo in `DocumentSession`, `sketch-schema.ts`, pure-TS linear algebra (`SVD`/`QR`), exact analytical Jacobians for all 18 M2.1 constraints + internal arc equations, and Hybrid Dogleg/LM solver verified to `<= 1e-6 mm` in Vitest.

## Completed Foundations (Milestones 0 & 1)
- **Milestone 0 (`f8b2ef0`):** Monorepo (`packages/kernel`, `packages/app`), `occt-wasm` headless adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright verification harness (ADRs `001`, `002`).
- **Milestone 1 (`4318b88`):** Fusion 360 + SolidWorks hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, multi-primitive feature tree (`Box`, `Cylinder`, `Sphere`), PropertyManager draft/preview/commit, deterministic undo/redo, single/compound STEP export (ADR `003`).
- **Autonomous Workflow & North Star Charter (`ADR 004`):** Immutable `NORTH-STAR.md`, `MASTER-ROADMAP.md`, zero-compaction 40–65% / 70% hard handoff ceiling, GitHub Actions CI (`.github/workflows/ci.yml`).
