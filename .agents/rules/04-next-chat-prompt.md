---
trigger: always_on
---
# Mandatory Session-End Copy-Ready Next-Chat Prompt

At the end of **every** completed session (Builder, Planner, Researcher, Verifier, or Coordinator/CI wrap-up) — or whenever handing off at the 70% context ceiling — you MUST conclude your final reply with a fenced **`## Next Chat Prompt (Copy & Paste)`** code block ready for the user to paste verbatim into a brand-new Gemini chat.

## Required Format & Quality Bar
1. **Self-Contained & Copy-Ready:** Put the prompt inside a single fenced `markdown` block so the user can copy it with one click and paste it directly into a fresh chat with zero editing.
2. **Role-Accurate Routing:**
   - After a **Planner** or **Coordinator/Merge** session when `docs/prompts/active-session.md` is ready: emit a **Builder** launch prompt that instructs the fresh session to read `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, and execute `docs/prompts/active-session.md` on the exact target branch (`feat/<milestone>-<slice>`) from the exact verified base commit SHA, noting key constraints (Layer 1/2/3 gates, 70% context ceiling, and whether Swarm / `@verifier` should be used).
   - After a **Builder** session finishes a slice (or hits the 70% checkpoint): emit a **Coordinator / Planner** prompt referencing the exact slice branch, commit SHA, and session handoff report (`docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md`) to run Layer 3 CI & merge (if appropriate) and plan the next slice.
   - After a **Researcher** session finishes a spec: emit a **Planner** prompt referencing `docs/prompts/02-planner-master.md` and the new `docs/research/<spec>.md` file.
3. **Zero Drift / Zero Fabrication:** Cite only verified commit SHAs, branch names, file paths, and CI statuses from the current session. Never duplicate the entire 150-line `active-session.md` verbatim into chat when pointing cleanly to `docs/prompts/active-session.md` + summarizing the exact slice ID, base commit, branch, and verification gates produces a leaner, higher-signal startup prompt (per `.agents/skills/prompt-optimization/SKILL.md`).
