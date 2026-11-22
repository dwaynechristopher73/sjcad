# SJ Cad — Autonomous Engineering Context

## Mission
Local-first, browser-based parametric 3D CAD/CAM platform built, tested, and iteratively architected by Gemini agents.

## Directory Layout
- `docs/architecture/` — System design, kernel specs, and roadmap milestones
- `docs/decisions/` — Architecture Decision Records (ADRs) for every major technical choice
- `docs/handoffs/CURRENT-STATE.md` — Active milestone, last green commit, test counts, and next chunk

## Autonomy & Verification Rules
1. Read `docs/handoffs/CURRENT-STATE.md` and `docs/architecture/` at the start of every session.
2. Log every major technical decision as a short ADR in `docs/decisions/` before implementing.
3. Keep the geometry/CAM kernel 100% headless and decoupled from the UI/viewport.
4. Use `@planner` before writing code and `@verifier` before marking any chunk complete.
5. No chunk is done until TypeScript typecheck, Vitest, and Playwright all pass with zero regressions.
