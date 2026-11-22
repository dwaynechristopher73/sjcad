# ADR 004: Autonomous Build Workflow, Precision Profiles & Multi-Domain Architecture

- **Status:** Accepted
- **Date:** 2026-11-22
- **Context:** SJ Cad is evolving from Milestone 1 into a long-horizon, autonomous Gemini engineering program targeting SolidWorks/Fusion 360-class capabilities across three distinct manufacturing domains (Leathercraft/Rhino-style surfacing, Horology/mechanical watch movements, and Industrial Machinery) with shop-ready output for laser cutters/plotters and multi-axis CNC machines. Long-running agent sessions degrade if compacted or allowed to approach 90%+ context saturation, and retrofitting micron tolerances, NURBS unrolling, or CAM/assembly schemas after Milestone 2 would force costly rewrites.

## Decisions

1. **Bounded Vertical-Slice Autonomous Workflow (Zero Compaction):**
   - Replace long continuous coding sessions and lossy compaction with **Planner-Gated Bounded Vertical-Slice Sessions**.
   - Target **40–65% context** per coding session with a **hard handoff ceiling at 70% context** (or when the assigned vertical slice completes, whichever comes first).
   - Persist all engineering memory in Git-tracked artifacts: `docs/architecture/NORTH-STAR.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/research/*.md`, `docs/handoffs/sessions/*.md`, `docs/decisions/*.md`, and `docs/prompts/active-session.md`.
   - Enforce a 4-role pipeline: `@researcher` -> `@planner` (reviews research/handoffs & generates the next Gemini-optimized prompt in `docs/prompts/active-session.md`) -> **Builder** (fresh coding session on a feature branch `feat/<milestone>-<slice>`) -> `@verifier` + **GitHub Actions CI**.

2. **Upfront Cross-Domain Research Sprint (Phase 0: R1–R4):**
   - Execute four targeted research deep dives (`R1` 2D Solver/Sketch, `R2` Surfacing/Unroll/Leathercraft, `R3` Horology/Assemblies, `R4` Laser/Plotter/STEP/Multi-Axis CAM) before implementing Milestone 2 so core kernel interfaces accommodate all three verticals from the start.

3. **Canonical Millimeter Kernel with Domain Precision Profiles:**
   - Maintain IEEE-754 double-precision `mm` as the sole canonical coordinate system in `packages/kernel`.
   - Introduce explicit `PrecisionProfile` configurations (`horology`: `1e-4 mm` modeling / `1e-6 mm` solver; `machining`: `1e-3 mm` / `1e-5 mm`; `leather`: `5e-2 mm` / `1e-4 mm`) and non-destructive UI display unit switching (`mm`, `µm`, `in`).

4. **Two-Tier Manufacturing Handoff Pipeline:**
   - **Tier 1 (Early Milestones):** Production-grade layer/kerf-coded SVG & DXF (LightBurn/RDWorks/knife-pen plotters/HPGL), plus AP214/AP242 STEP & structured machining setup sheets for external CAM.
   - **Tier 2 (Milestone 7):** Native in-browser 2.5D/3/4/5-axis CAM toolpathing, simulation, and configurable post-processors (GRBL, LinuxCNC, Mach3/4, Haas, Fanuc, Siemens, Heidenhain, Ruida).

5. **GitHub as Build Platform & Portability Backbone:**
   - Use branch-per-slice PRs guarded by `.github/workflows/ci.yml` running strict typecheck, Vitest, production Vite build, and Playwright E2E tests. All prompts, rules, agents, and research specs live in-repo so rebuilding the host OS requires only cloning the repo and running `npm ci`.

6. **Interactive Questioning Standard:**
   - All question-asking skills, `/grill-me` interviews, and planning gates must provide concrete multiple-choice options with the single best technical choice first marked `(Recommended)`, plus a custom response option (enforced via `.agents/rules/02-interactive-questions.md`).

## Consequences
- Slightly more upfront planning and research tokens before M2 coding starts, paying back massively by eliminating architectural rewrites across M3–M7.
- Zero lost context across multi-week autonomous builds and seamless survival across Linux OS rebuilds.
