# SJ Cad — Side-Track Injection Inbox (`docs/prompts/INBOX.md`)

> **Rule (`.agents/rules/04-next-chat-prompt.md`):** Side-Track sessions (injected research, doc/ADR amendments, bug reports, or ad-hoc changes) **NEVER** edit `docs/prompts/NEXT-CHAT.md` and **NEVER** emit a competing `Next Chat Prompt`. Instead, they append a 1-line note under **Pending Injected Notes** below. Every Primary Session launched from `docs/prompts/NEXT-CHAT.md` reads this file at startup, absorbs relevant notes from `main`, and moves handled items to **Processed Injected Notes** at close-out.

## Pending Injected Notes
- `2026-11-24` | PR #19 (`9aadafc`) | `[informational]` Side-track docs updated `docs/decisions/013-test-strength-gates.md`, `docs/handoffs/LIVE-TESTING-GUIDE.md`, `docs/prompts/queued-handson-1a.md`, and `docs/prompts/queued-handson-1b.md` with live-watch & remote-capture hands-on rules (applies when `HANDSON-1a` / `HANDSON-1b` execute).
- `2026-11-24` | PR #20 (`a4fa5de`, `HARDEN-1`) | `[needs @planner triage]` **Defect #1 (ADR `013` Defect-Discovery Rule):** Sparse-array `new Array<string | undefined>(len)` without `.fill(undefined)` followed by `.map()` drops untagged face fallback tags in 4 functions of `packages/kernel/src/topology/topology-naming.ts` (`buildSweepTopologyTags` L350/378, `buildLoftTopologyTags` L448/489, `buildPathSweepTopologyTags` L508/556, `propagateTopologyTags` L597/736). Standalone repro in `docs/benchmarks/mutation/surviving-mutants.md` §2 — queue a tiny dedicated fix slice before lifting the ADR `013` feature hold.

## Processed Injected Notes
- *(None yet — initialized `2026-11-24` after PR #20 `HARDEN-1` merged.)*
