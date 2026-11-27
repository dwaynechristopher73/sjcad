# Swarm-First Parallel Execution Preference (Owner Memory Rule)

> **Owner Directive (`2026-11-26`):** Default to using Antigravity **Swarms** whenever work can be cleanly decomposed into parallel roles or disjoint tracks.

1. **Default to Native Swarm Mode:** Whenever a session involves multi-track implementation (Wave Mode, ADR `012`), multi-file brief/doc authoring, parallel research + analysis + planning, or implementation paired with mandatory independent `@jay` (`verifier`) QA + `@hamilton` (`analyst`) metrology/conversion sign-off, launch a native Swarm with named Founding Fathers role workers visible on the Swarm board (`adams-planner`, `franklin-researcher`, `hamilton-analyst`, `washington` / `washington-track-*` Continental Builders, and `jay-verifier`).
   - On every geometry, export, CAM, or UI build Swarm (Single-Slice or Wave Mode), **`hamilton-analyst` is mandatory alongside `jay-verifier`** (not optional) to certify end-user sub-unit dimensional accuracy and 1:1 physical conversion fidelity (`STL`/`3MF`, `STEP`/DRO/G-code, `SVG`/`DXF`/`HPGL`) before PR merge.
2. **Workspace Isolation Discipline:**
   - Give parallel authors editing overlapping repositories/builds (`washington-track-*`) **`workspace: "share"`** (isolated Git worktrees) so builds, tests, and branches never collide.
   - Give read-only researchers (`franklin-*`), systems/hardware analysts (`hamilton-*`), plan auditors (`adams-*`), and independent verifiers (`jay-*`) **`workspace: "inherit"`** (or read-only inspection of pushed/local branches).
3. **Swarm UI Overview Hygiene:** Before adding workers, load the `swarm_pane` skill, set a concise Swarm `title`, and write `<appDataDir>/brain/<conversation-id>/.system_generated/swarm/plan.json` grouping workers by deliverable threads.
4. **Wave Mode Default:** For Multi-Team Waves (`docs/prompts/waves/wave-N/`), **Mode A (Mega-Swarm)** is the default execution path in `WAVE-N-MANIFEST.md` and `docs/prompts/NEXT-CHAT.md` (with Mode B `npm run wave:worktrees` preserved as an optional multi-chat alternative).
5. **When Not to Spawn a Swarm:** Skip Swarm overhead only for trivial 1–2 tool lookups or tightly serialized single-file edits where spawning workers would create file contention or zero parallelism.
