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
- [active-session.md](./active-session.md) — **Active Next Builder Slice (`M2.3a`):** `feat/m2-3a-sketcher-workbench-ui` (Precision Profile & Display Unit switcher, zero-copy `faceGroups` planar-face & origin-plane picking, orthographic normal-to-sketch camera, pooled SVG 2D sketch overlay, interactive drawing/constraint tools, 60 FPS latest-wins Worker drag-to-solve, atomic undo/redo, and ADR `009` Layer 1 + Layer 2 visual QA).
- [queued-m2-2.md](./queued-m2-2.md) — Archived M2.2 draft (completed in `0163672` / `c712d39`).
- [queued-research-r5.md](./queued-research-r5.md) — Completed Research Brief (`R5` landed at `docs/research/R5-sketcher-ui-and-m3-brep-topology.md`, locked in ADR `010`).

## Rebuilding Your OS? Resume in 3 Commands
```bash
git clone <your-github-repo-url> sjcad
cd sjcad
npm ci && npx playwright install chromium && npm run verify
```
Then open a fresh Gemini session and run [active-session.md](./active-session.md).
