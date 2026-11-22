# Active Next Session Prompt — Phase 0: Cross-Domain Research Sprint (R1–R4)

> **Status:** READY TO RUN NOW in a fresh Gemini session.
> **Goal:** Execute the four upfront Cross-Domain Research Deep Dives (`R1`–`R4`) via `@researcher` so `packages/kernel` supports Leathercraft/Rhino-style surfacing, Horology micron precision, Industrial Assemblies, and Laser/Plotter/Multi-Axis CNC manufacturing from Day 1 — then invoke `@planner` to lock ADR 005 (`005-sketch-solver.md`) and generate Milestone 2 Slice `M2.1` in this file.

---

## Copy-Ready Prompt (Paste into Your Next Fresh Gemini Session)

```markdown
## Context
You are coordinating **Phase 0 (Upfront Cross-Domain Research Sprint R1–R4)** for **SJ Cad**.
Read these repository files first:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/roadmap/MASTER-ROADMAP.md`
3. `docs/handoffs/CURRENT-STATE.md`
4. `docs/decisions/001-kernel-selection.md` through `004-autonomous-workflow-and-domain-architecture.md`
5. `docs/prompts/01-researcher-master.md`
6. `packages/kernel/package.json` and `packages/kernel/src/port/brep-kernel.ts` (to ground recommendations in our live `occt-wasm` adapter)

## Task
Based on the repository context above, execute the Phase 0 Cross-Domain Research Sprint so that Milestone 2 (2D Parametric Sketcher & Extrusion) and every subsequent milestone build on unified, rewrite-free kernel contracts:

1. **Dispatch Parallel `@researcher` Subagents** (or execute sequentially if context is tighter) for the four specs defined in `docs/prompts/01-researcher-master.md`:
   - `R1` -> `docs/research/R1-sketch-solver-and-brep.md` (2D geometric constraint solver for `1e-6 mm` horology convergence, DOF diagnostics, closed-loop detection, `occt-wasm` Wire/Face/Extrude/Revolve)
   - `R2` -> `docs/research/R2-leathercraft-and-surfacing.md` (NURBS surfacing, exact developable unrolling + double-curved flattening with strain maps, parametric stitch lines, seam allowances, gussets, 2D nesting)
   - `R3` -> `docs/research/R3-horology-and-assemblies.md` (`PrecisionProfile` kernel plumbing, NIHS-20-02 watch gears & involute gears down to `0.05 mm` module, hierarchical assembly/mate/kinematic solver, tolerance stacks, interference checks)
   - `R4` -> `docs/research/R4-manufacturing-and-cam.md` (LightBurn/RDWorks layered kerf SVG/DXF, knife/pen plotter DXF/SVG/HPGL/PLT, STEP AP214/AP242 + setup sheets, Tier-2 2.5D–5-axis browser CAM kernels & post-processors for GRBL, LinuxCNC, Mach3/4, Haas, Fanuc, Siemens, Heidenhain, Ruida)
2. **Synthesize & Verify Grounding:** Cross-check all four reports to ensure zero contradictory kernel interfaces (e.g., `PrecisionProfile`, `DocumentSession` schema, `FeatureNode` union, coordinate frame, and `occt-wasm` handle lifecycle stay 100% unified).
3. **Prepare Handoff to `@planner`:**
   - If session context stays comfortably below 65%, invoke `@planner` to draft `docs/decisions/005-sketch-solver.md` (plus summary ADRs `006`–`008` if clear) and overwrite `docs/prompts/active-session.md` with **Milestone 2 Slice M2.1** (Precision Profiles + Headless 2D Sketch/Solver Core).
   - If approaching **70% context** after completing R1–R4, stop cleanly (never compact), commit the research docs on branch `docs/phase0-research-sprint`, write `docs/handoffs/sessions/<YYYY-MM-DD>-phase0-research.md`, and hand off to a fresh `@planner` session using `docs/prompts/02-planner-master.md`.

## Constraints & Boundaries
- Do not modify application source code under `packages/` during this research phase.
- Verify any proposed npm packages or `occt-wasm` APIs against the installed package or authoritative sources; tag anything unverified as `Unverified — needs spike` rather than guessing.
- If any decision has material trade-offs requiring user input before locking ADR 005, ask the user using multiple-choice options with the best engineering option first marked `(Recommended)` plus a custom response option.
- Keep `npm run verify` green (no broken files or lint/type errors introduced).

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Deliverable Completeness):** All four research files (`R1`–`R4`) exist in `docs/research/` and each contains all 6 required sections from `docs/prompts/01-researcher-master.md`, including headless `packages/kernel` TypeScript interface sketches and golden test cases.
- **Check 2 (Cross-Domain Consistency & Scope Guard):** Zero files in `packages/` were edited, and all four specs agree on canonical IEEE-754 `mm`, Z-up coordinates, and `horology`/`machining`/`leather` precision profiles.
- **Check 3 (Context & Honesty Guard):** Session completes below 70% context with zero compaction, flags any unverified WASM/API details honestly, commits research docs cleanly, and writes a session handoff report (plus either `M2.1` in `docs/prompts/active-session.md` or a clean handoff to `02-planner-master.md`).
```
