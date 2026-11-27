# SJ Cad — Autonomous Gemini Prompt Operating System

Every session in this repository runs as a **fresh, zero-compaction Gemini session** backed by Git-tracked state instead of fragile chat history. SJ Cad supports both **Single-Slice Mode** (for tightly coupled full-stack / UI slices) and **Multi-Team Wave Mode** (ADR `012`, for 2–5 parallel disjoint-ownership tracks).

## Mode 1: Single-Slice Loop (`docs/prompts/active-session.md`)

```text
  [1. Franklin (@franklin)   --> writes docs/research/<topic>.md
    + Hamilton (@hamilton)]  --> writes docs/analysis/<YYYY-MM-DD>-<topic>.md (SW/HW budgets & DFM)
         |
         v
  [2. Adams (@adams)]        --> inspects NORTH-STAR, CURRENT-STATE, research, analysis & handoffs
         |                       updates ADRs / roadmap & writes docs/prompts/active-session.md
         v
  [3. Washington & Army]     --> runs docs/prompts/active-session.md on feat/<milestone>-<slice>
   (@washington /                stops at slice completion OR 70% context ceiling (never compacts)
    @continental-builder)        runs Layer 1/2/3 checks & prepares metrology/conversion evidence
         |
         v
  [4. Dual Gate: Jay (@jay)  --> Jay certifies ADR 009/013 3-layer QA + CI (`CERTIFIED PASS`)
    + Hamilton (@hamilton)]      Hamilton certifies Pillar 3 sub-unit accuracy & 1:1 physical
         |                       conversion (3D print/CNC/laser/die) before merge
         +-----------> feed session report back to [2. Adams (@adams)]
```

## Mode 2: Multi-Team Wave Loop (`docs/prompts/waves/wave-N/`, ADR `012`)

```text
  [Adams (@adams) +          --> authors WAVE-N-MANIFEST.md (Disjoint File Ownership Matrix)
   Hamilton (@hamilton)]         with verified compute/bundle/shop-hardware & metrology gates + briefs
         |
         v
  [Washington's Army]        --> Mode A: One Mega-Swarm (washington-track-* in workspace: "share" + jay + hamilton)
   (@washington +                Mode B: 3–5 Parallel Chats via `npm run wave:worktrees`
    @continental-builder)        Each track stays <= 70% context, never edits shared state files,
         |                       writes docs/handoffs/sessions/<YYYY-MM-DD>-<wave>-<track>.md
         v
  [Merge Queue &             --> Jay (@jay) certifies 3-layer QA + Hamilton (@hamilton) certifies
   Coordinator]                  end-user sub-unit accuracy & 1:1 file conversions; Coordinator
         |                       merges in manifest order, wires barrels, refreshes CURRENT-STATE/SCORECARD
         +-----------> Meanwhile, @franklin / @hamilton / @adams draft Wave N+1 in parallel
```

See [waves/README.md](./waves/README.md) for the complete Multi-Team Wave Operator Playbook and [waves/wave-1/WAVE-1-MANIFEST.md](./waves/wave-1/WAVE-1-MANIFEST.md) for the Wave 1 Launch Kit.

## Prompt Directory
- **[NEXT-CHAT.md](./NEXT-CHAT.md)** — **Single Canonical Next-Chat Launch Prompt** (sole source of truth for starting the next primary build/wave chat: just send `Run docs/prompts/NEXT-CHAT.md on SJ Cad.`; only updated by Primary Coordinator / `@adams`).
- **[INBOX.md](./INBOX.md)** — **Side-Track Injection Inbox** (injected research, analysis, doc/ADR changes, and bug reports append 1-line notes here instead of forking competing prompt streams; auto-read at startup of every primary session).
- [01-researcher-master.md](./01-researcher-master.md) — Reusable **Franklin (`@franklin`, Researcher)** deep-dive prompt + Phase 0 R1–R4 research briefs.
- [02-planner-master.md](./02-planner-master.md) — Reusable **Adams (`@adams`, Planner)** prompt that reviews handoffs, research, and Hamilton's analyses to author the next `active-session.md` or Wave manifest.
- [03-builder-session-template.md](./03-builder-session-template.md) — Contract template that `@adams` instantiates into `active-session.md` for **Washington & his Continental Army (`@washington` / `@continental-builder`)** Single-Slice coding sessions.
- [04-hamilton-analyst-master.md](./04-hamilton-analyst-master.md) — Reusable **Hamilton (`@hamilton`, Principal Software & Hardware Engineer Analyst)** prompt for WASM/GPU/bundle/CI telemetry, physical shop-machine DFM audits (`docs/analysis/`), AND mandatory per-build Pillar 3 End-User Metrology, Sub-Unit Accuracy & 3D-Print/CNC/Laser Conversion Sign-Off (Brief `H4`).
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
