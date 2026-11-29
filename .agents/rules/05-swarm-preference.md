---
trigger: always_on
---
# Swarm-First Parallel Execution Preference (Owner Memory Rule)

> **Owner Directive (`2026-11-26`, upgraded `2026-11-28` with native Swarm channels, stall monitor & screenshot timeline):** Default to using Antigravity **Swarms** whenever work can be cleanly decomposed into parallel roles or disjoint tracks.

1. **Default to Native Swarm Mode:** Whenever a session involves multi-track implementation (Wave Mode, ADR `012`), multi-file brief/doc authoring, parallel research + analysis + planning, or implementation paired with mandatory independent `@jay` (`verifier`) QA + `@hamilton` (`analyst`) metrology/conversion sign-off, launch a native Swarm with named Founding Fathers role workers visible on the Swarm board (`adams-planner`, `franklin-researcher`, `hamilton-analyst`, `washington` / `washington-track-*` Continental Builders, and `jay-verifier`).
   - On every geometry, export, CAM, or UI build Swarm (Single-Slice or Wave Mode), **`hamilton-analyst` is mandatory alongside `jay-verifier`** (not optional) to certify end-user sub-unit dimensional accuracy and 1:1 physical conversion fidelity (`STL`/`3MF`, `STEP`/DRO/G-code, `SVG`/`DXF`/`HPGL`) before PR merge.
2. **Workspace Isolation & Warm Forking:**
   - Give parallel authors editing overlapping repositories/builds (`washington-track-*`) **`workspace: "share"`** (isolated Git worktrees) so builds, tests, and branches never collide; land/merge changes before calling `kill` (which permanently deletes the worker's workspace).
   - Give read-only researchers (`franklin-*`), systems/hardware analysts (`hamilton-*`), plan auditors (`adams-*`), and independent verifiers (`jay-*`) **`workspace: "inherit"`**.
   - Use **`fork: "<member>"`** (or `"coordinator"`) when spawning a follow-up specialist that needs an existing worker's warm context, and **`tasks: [...]` / `n: K`** for sharded audit pools.
3. **Stall Protection (`swarm_monitor`) & Quota Resilience:**
   - On active `/swarm` sessions when `swarm_monitor` is in the skill list, add a dedicated `monitor` worker (`brief: "You are this swarm's stall monitor. Load the swarm_monitor skill and follow it. Post only to break a stall."`) so silent deadlocks or failed turns are caught automatically; never load `swarm_monitor` in the coordinator or other workers, and post `[done] <summary>` (no `@`) at close-out so the monitor goes dormant.
   - If a worker hits quota exhaustion, switch its model in-place with `swarm{action:"model", name, model}` to preserve its conversation instead of `kill` + `add`.
4. **Swarm UI Overview, Channels & Doorbell Hygiene (`swarm_pane` / `native_swarm`):**
   - Only inside an active `/swarm` coordinator session, load `swarm_pane`, set a concise `title`, and write `<appDataDir>/brain/<conversation-id>/.system_generated/swarm/plan.json` grouping `threads` by deliverable outcome (never by agent). Outside `/swarm`, do not load `swarm_pane`.
   - On UI-touching Layer 2 Playwright builds (`packages/app/handson/`), instruct workers to copy key before/after screenshots into their own `<appDataDir>/brain/<conversation-id>/` and emit `Screenshot: <absolute path> | <what changed, <= 10 words>` so the Swarm Overview renders a visual timeline.
   - For large Waves (`>= 8` workers or multi-area tracks), split area chatter into channels (`#track-a`, `#track-b`, `#qa`) via `swarm{action:"channel"}` and `@#channel` so `main` stays quiet.
   - Treat `@name` strictly as a wakeup doorbell (never a CC): direct peer-to-peer handoffs (`washington-track-* -> jay-verifier / hamilton-analyst -> coordinator`), prefix final deliverables with `[done]`, and cite prior board posts by `#seq` instead of copy-pasting long reports.
5. **Wave Mode Default:** For Multi-Team Waves (`docs/prompts/waves/wave-N/`), **Mode A (Mega-Swarm)** is the default execution path in `WAVE-N-MANIFEST.md` and `docs/prompts/NEXT-CHAT.md` (with Mode B `npm run wave:worktrees` preserved as an optional multi-chat alternative).
6. **When Not to Spawn a Swarm:** Skip Swarm overhead for trivial 1–2 tool lookups, tightly serialized single-file edits, or code-driven deterministic fan-out/schema pipelines better served by `run_workflow` (see `.agents/rules/06-antigravity-skills-standby.md`).
