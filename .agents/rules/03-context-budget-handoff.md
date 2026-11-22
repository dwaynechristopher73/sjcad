---
trigger: always_on
---
# Zero-Compaction Context Budget & Session Handoff Rule

SJ Cad is a long-horizon autonomous engineering build. Never rely on lossy context compaction to continue coding.

1. **Single Vertical-Slice Scope:** Every coding session executes exactly one bounded vertical slice defined in `docs/prompts/active-session.md`, sized to finish within **40–65% of the context window**.
2. **70% Hard Handoff Ceiling:** Monitor session length, cumulative tool output, and remaining complexity continuously. Never let a coding session exceed **~70% context** (or push into attention decay / forced compaction). If the slice cannot be cleanly finished and verified before 70%:
   - Stop starting new sub-tasks immediately.
   - Ensure the working tree compiles or commit WIP cleanly on the slice feature branch (`feat/<milestone>-<slice>`) — never leave broken code on `main`.
   - Write a complete Session Handoff Report using `docs/handoffs/SESSION-REPORT-TEMPLATE.md` into `docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md`.
   - Exit cleanly so `@planner` inspects the report and emits the next bounded session prompt.
3. **File-Backed Memory Only:** Decisions live in `docs/decisions/`, domain specs in `docs/research/`, status in `docs/handoffs/CURRENT-STATE.md`, session outcomes in `docs/handoffs/sessions/`, and the next executable brief in `docs/prompts/active-session.md`.
4. **North Star Lock:** Every session starts by reading `docs/architecture/NORTH-STAR.md` and `docs/handoffs/CURRENT-STATE.md` to prevent goal drift across sessions.
