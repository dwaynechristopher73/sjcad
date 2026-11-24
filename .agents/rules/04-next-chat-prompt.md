---
trigger: always_on
---
# Mandatory Session-End Copy-Ready Next-Chat Prompt

At the end of **every** completed session (Builder, Planner, Researcher, Verifier, or Coordinator/CI wrap-up) — or whenever handing off at the 70% context ceiling — you MUST conclude your final reply with a fenced **`## Next Chat Prompt (Copy & Paste)`** code block (or Wave Multi-Track Launch Kit when dispatching a parallel wave) ready for the user to paste verbatim into a brand-new Gemini chat.

## Required Format & Quality Bar
1. **Self-Contained & Copy-Ready:** Put each launch prompt inside a single fenced `markdown` block so the user can copy it with one click and paste it directly into a fresh chat with zero editing.
2. **Role-Accurate Routing:**
   - **Single-Slice Mode — After Planner / Coordinator Merge:** When `docs/prompts/active-session.md` is ready, emit a **Builder** launch prompt instructing the fresh session to read `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, and execute `docs/prompts/active-session.md` on the exact target branch (`feat/<milestone>-<slice>`) from the exact verified base commit SHA, noting key constraints (Layer 1/2/3 gates, 70% context ceiling, and whether Swarm / `@verifier` should be used).
   - **Multi-Team Wave Mode (ADR `012`) — After Wave Planner / Coordinator Prep:** When `docs/prompts/waves/wave-N/WAVE-N-MANIFEST.md` and track briefs are ready, emit a **Wave Launch Kit** offering:
     - **Option A (Mega-Swarm Coordinator Prompt):** One copy-ready prompt launching a Swarm Coordinator that spawns all tracks in `workspace: "share"` worktrees + `verifier`, citing exact base `main` SHA, manifest path, and Coordinator-only shared-state rules.
     - **Option B (Parallel-Chat Track Prompts + `npm run wave:worktrees` commands):** Compact per-track copy-ready prompts pointing to `WAVE-N-MANIFEST.md` + `track-<letter>-*.md` with exact sibling worktree directory, branch name, base SHA, and 70% ceiling.
   - **After a Builder Session / Wave Track Finishes (or Hits 70% Checkpoint):** Emit a **Coordinator / Planner** prompt referencing the exact slice/track branch, commit SHA, and session handoff report (`docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md` or `<YYYY-MM-DD>-<wave-id>-<track-id>.md`) to run Layer 3 CI & merge (and Coordinator shared-state refresh / next-wave planning).
   - **After a Researcher Session Finishes a Spec:** Emit a **Planner** prompt referencing `docs/prompts/02-planner-master.md` and the new `docs/research/<spec>.md` file.
3. **Zero Drift / Zero Fabrication:** Cite only verified commit SHAs, branch names, file paths, and CI statuses from the current session. Never duplicate an entire 150-line `active-session.md` or track brief verbatim into chat when pointing cleanly to the Git-tracked brief path + summarizing the exact slice/track ID, base commit, branch, file ownership bounds, and verification gates produces a leaner, higher-signal startup prompt (per `.agents/skills/prompt-optimization/SKILL.md`).
