# SJ Cad — Autonomous Gemini Prompt Operating System

Every session in this repository runs as a **fresh, zero-compaction Gemini session** backed by Git-tracked state instead of fragile chat history. SJ Cad supports both **Single-Slice Mode** (for tightly coupled full-stack / UI slices) and **Multi-Team Wave Mode** (ADR `012`, for 2–5 parallel disjoint-ownership tracks).

## Mode 1: Single-Slice Loop (`docs/prompts/active-session.md`)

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

## Mode 2: Multi-Team Wave Loop (`docs/prompts/waves/wave-N/`, ADR `012`)

```text
  [Wave Planner]   --> authors WAVE-N-MANIFEST.md (Disjoint File Ownership Matrix)
         |             + lean Gemini-calibrated track briefs (track-a .. track-e)
         v
  [Parallel Teams] --> Mode A: One Mega-Swarm (workspace: "share" per track + verifier)
         |             Mode B: 3–5 Parallel Chats via `npm run wave:worktrees`
         |             Each track stays <= 70% context, never edits shared state files,
         |             writes docs/handoffs/sessions/<YYYY-MM-DD>-<wave>-<track>.md
         v
  [Merge Queue &   --> Merges CI-green track PRs in manifest order, wires shared barrels,
   Coordinator]        updates CURRENT-STATE.md & regenerates SCORECARD.md (sole owner)
         |
         +-----------> Meanwhile, @researcher / @planner draft Wave N+1 in parallel
```

See [waves/README.md](./waves/README.md) for the complete Multi-Team Wave Operator Playbook and [waves/wave-1/WAVE-1-MANIFEST.md](./waves/wave-1/WAVE-1-MANIFEST.md) for the Wave 1 Launch Kit.

## Prompt Directory
- **[NEXT-CHAT.md](./NEXT-CHAT.md)** — **Single Canonical Next-Chat Launch Prompt** (sole source of truth for starting the next primary build/wave chat: just send `Run docs/prompts/NEXT-CHAT.md on SJ Cad.`; only updated by Primary Coordinator / `@planner`).
- **[INBOX.md](./INBOX.md)** — **Side-Track Injection Inbox** (injected research, doc/ADR changes, and bug reports append 1-line notes here instead of forking competing prompt streams; auto-read at startup of every primary session).
- [01-researcher-master.md](./01-researcher-master.md) — Reusable Deep-Dive Researcher prompt + Phase 0 R1–R4 research briefs.
- [02-planner-master.md](./02-planner-master.md) — Reusable Planner prompt that reviews handoffs/research and authors the next `active-session.md` or Wave manifest.
- [03-builder-session-template.md](./03-builder-session-template.md) — Contract template that `@planner` instantiates into `active-session.md` for Single-Slice coding sessions.
- [active-session.md](./active-session.md) — **Active Single-Slice Prompt** (see `docs/handoffs/CURRENT-STATE.md` for the currently active slice, target branch, and verified base `main` SHA).
- [waves/README.md](./waves/README.md) — **Multi-Team Wave Mode Operator Playbook** (Mega-Swarm, Parallel Chats + `npm run wave:worktrees`, Merge Queue, and `run_workflow` fan-outs).
- [waves/wave-1/WAVE-1-MANIFEST.md](./waves/wave-1/WAVE-1-MANIFEST.md) — **Wave 1 Launch Kit** (5 pairwise-disjoint headless tracks: `M3.2`, `M3.3`, `INFRA-BENCH-2`, `AOT-MATH-1`, `M3.4a-CORE`).
- `queued-*.md` — Historical archived drafts from earlier Milestone 2 / Milestone 3 planning cycles.

## Rebuilding Your OS? Resume in 3 Commands
```bash
git clone <your-github-repo-url> sjcad
cd sjcad
npm ci && npx playwright install chromium && npm run verify
```
Then open a fresh Gemini session and run [active-session.md](./active-session.md) (Single-Slice Mode) or launch a parallel wave from [waves/README.md](./waves/README.md).
