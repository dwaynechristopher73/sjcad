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
         |             invokes @verifier (npm run verify) & writes docs/handoffs/sessions/<report>.md
         v
  [4. PR & CI]     --> GitHub Actions verifies typecheck + Vitest + build + Playwright -> merge to main
         |
         +-----------> feed session report back to [2. Planner]
```

## Prompt Directory
- [01-researcher-master.md](./01-researcher-master.md) — Reusable Deep-Dive Researcher prompt + Phase 0 R1–R4 research briefs.
- [02-planner-master.md](./02-planner-master.md) — Reusable Planner prompt that reviews handoffs/research and authors the next `active-session.md`.
- [03-builder-session-template.md](./03-builder-session-template.md) — Contract template that `@planner` instantiates into `active-session.md` for every coding session.
- [active-session.md](./active-session.md) — **Start here right now.** Always holds the single copy-ready prompt for your next fresh Gemini session.

## Rebuilding Your OS? Resume in 3 Commands
```bash
git clone <your-github-repo-url> sjcad
cd sjcad
npm ci && npx playwright install chromium && npm run verify
```
Then open a fresh Gemini session and run [active-session.md](./active-session.md).
