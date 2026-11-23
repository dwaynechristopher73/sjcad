# SJ Cad — Autonomous Gemini Prompt Operating System

Every session in this repository runs as a **fresh, zero-compaction Gemini session** backed by Git-tracked state instead of fragile chat history.

## Session Loop

```text
  [1. Researcher]  --> writes docs/research/<topic>.md
         |
         v
  [2. Planner]     --> inspects NORTH-STAR, CURRENT-STATE, research & last session report
         |             updates ADRs / roadmap & writes docs/prompts/active-session.md
         v
  [3. Builder]     --> runs docs/prompts/active-session.md on feat/<milestone>-<slice>
         |             stops at slice completion OR 70% context ceiling (never compacts)
         |             runs Layer 1/2/3 checks + @verifier & writes docs/handoffs/sessions/<report>.md
         v
  [4. PR & CI]     --> GitHub Actions verifies typecheck + Vitest + build + Playwright -> merge to main
         |
         +-----------> feed session report back to [2. Planner]
```

## Prompt Directory
- [01-researcher-master.md](./01-researcher-master.md) — Reusable Deep-Dive Researcher prompt + Phase 0 R1–R4 research briefs.
- [02-planner-master.md](./02-planner-master.md) — Reusable Planner prompt that reviews handoffs/research and authors the next `active-session.md`.
- [03-builder-session-template.md](./03-builder-session-template.md) — Contract template that `@planner` instantiates into `active-session.md` for every coding session.
- [active-session.md](./active-session.md) — **Active Builder #1 (Start here now):** `feat/infra-live-qa-and-ci` (ADR 009 3-layer QA, watchable Playwright, GitHub CI `workflow_dispatch`).
- [queued-m2-2.md](./queued-m2-2.md) — **Queued Builder #2 (Sequential after infra OR parallel in a separate git worktree):** `feat/m2-2-profiles-and-extrude-revolve` (DCEL profiles, OCCT Wire/Face/Extrude/Revolve/Booleans, `DocumentSession` dependency graph + 3 `packages/app` shims).
- [queued-research-r5.md](./queued-research-r5.md) — **Parallel Researcher Brief (`R5`, ready now):** Interactive 2D Sketcher Viewport/Worker UX (`M2.3a`/`M2.3b`), `occt-wasm@5.18.1` `EvolutionData` + `M3.1` solid modeling audit, and `Polygon2DKernel` (`clipper2-ts` vs `clipper2-js`) spike (`M3.2`).

## Rebuilding Your OS? Resume in 3 Commands
```bash
git clone <your-github-repo-url> sjcad
cd sjcad
npm ci && npx playwright install chromium && npm run verify
```
Then open a fresh Gemini session and run [active-session.md](./active-session.md).
