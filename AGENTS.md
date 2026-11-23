# SJ Cad — Autonomous Engineering Context

## Mission
Local-first, browser-based parametric 3D CAD/CAM platform (SolidWorks / Fusion 360 class) built, tested, and iteratively architected by autonomous Gemini sessions for **Leathercraft (Rhino-style surfacing & unrolling)**, **Horology (mechanical watch & perpetual movements)**, and **Industrial Machinery**, with shop-ready output for **laser cutters/plotters** and **multi-axis CNC** machines.

## Canonical Memory Layout (Read First Every Session)
- `docs/architecture/NORTH-STAR.md` — **Immutable** product vision, precision profiles (`horology`/`machining`/`leather`), manufacturing tiers, and invariants
- `docs/roadmap/MASTER-ROADMAP.md` — End-to-end research & milestone vertical-slice roadmap
- `docs/decisions/` — Architecture Decision Records (ADRs) for every major technical choice
- `docs/research/` — Durable deep-dive technical specifications authored by `@researcher`
- `docs/handoffs/CURRENT-STATE.md` — Active milestone, last green commit, test counts, and next chunk
- `docs/handoffs/sessions/` — Per-session handoff reports reviewed by `@planner`
- `docs/prompts/` — Master role prompts and `active-session.md` (the Planner-generated next session prompt)

## Autonomous Cycle & Swarm Roster (Researcher -> Lead Architect & Planner -> Builder/Coder -> Verifier)
- **Project Subagents (`.agents/agents/`):**
  - `@researcher` (`researcher.md`) — Deep-dive kernel/algorithm/CAM research specs in `docs/research/`.
  - `@planner` (`planner.md`) — **Lead Architect & Planner**: audits completed slices, maintains ADRs (`docs/decisions/`) and roadmap, and authors bounded prompts in `docs/prompts/active-session.md`.
  - `@builder` (`builder.md`) — **Coder / Builder**: implements bounded vertical slices (kernel, worker, viewport, UI, and tests) with strict file ownership and invariants.
  - `@verifier` (`verifier.md`) — Independent ADR 009 3-layer QA auditor certifying PR readiness.
- **Swarm Board Convention:** When running a multi-agent Swarm for a slice, spawn named role workers directly onto the Swarm board (`architect-planner`, parallel disjoint-file `builder-*` coders in `workspace: "share"` worktrees, and `verifier`) so every active role is visible in the Swarm UI alongside the Coordinator.
1. **Session Startup:** Read `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, and the active prompt in `docs/prompts/active-session.md`.
2. **Research Before Architecture:** Delegate technical deep dives to `@researcher` and persist specs in `docs/research/`. Log every major decision as an ADR in `docs/decisions/` before implementing.
3. **Planner-Gated Prompts:** `@planner` reviews `docs/research/` and the latest session report in `docs/handoffs/sessions/`, then generates the next Gemini-optimized, vertical-slice prompt in `docs/prompts/active-session.md` following `.agents/skills/prompt-optimization/SKILL.md`.
4. **Strict Headless Kernel Separation:** Keep `packages/kernel` 100% headless with zero DOM/Three.js imports and off-thread Web Worker execution.
5. **Zero-Compaction Context Ceiling:** Target 40–65% context per coding session; trigger a clean checkpoint handoff at **70% max context** (`docs/handoffs/SESSION-REPORT-TEMPLATE.md`) instead of compacting.
6. **Branch-per-Slice & Verification Gate:** Implement each slice on `feat/<milestone>-<slice>`. No slice is done until `@verifier` confirms `npm run verify` (TypeScript typecheck, Vitest, Vite production build, Playwright E2E) and GitHub Actions CI pass with zero regressions, zero skipped tests, and zero weakened tolerances.
