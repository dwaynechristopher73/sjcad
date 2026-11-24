---
trigger: always_on
---
# Zero-Compaction Context Budget & Session Handoff Rule

SJ Cad is a long-horizon autonomous engineering build. Never rely on lossy context compaction to continue coding.

1. **Bounded Single-Slice or Wave-Track Scope:**
   - **Single-Slice Mode:** Every coding session executes exactly one bounded vertical slice defined in `docs/prompts/active-session.md`, sized to finish within **40–65% of the context window**.
   - **Multi-Team Wave Mode (ADR `012`):** Each parallel track runs in its own isolated Git worktree (`workspace: "share"` or `npm run wave:worktrees`) on branch `feat/<wave-id>-<track-id>`, executes exactly one Track Brief from `docs/prompts/waves/<wave-id>/track-*.md`, and adheres strictly to the `WAVE-N-MANIFEST.md` Disjoint File Ownership Matrix.
2. **70% Hard Handoff Ceiling:** Monitor session length, cumulative tool output, and remaining complexity continuously. Never let a coding session or wave track exceed **~70% context** (or push into attention decay / forced compaction). If the slice or track cannot be cleanly finished and verified before 70%:
   - Stop starting new sub-tasks immediately.
   - Ensure the working tree compiles or commit WIP cleanly on the slice/track feature branch (`feat/<milestone>-<slice>` or `feat/<wave-id>-<track-id>`) — never leave broken code on `main`.
   - Write a complete Session Handoff Report using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`:
     - Single-Slice Mode: `docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md`
     - Wave Mode: `docs/handoffs/sessions/<YYYY-MM-DD>-<wave-id>-<track-id>.md`
   - Exit cleanly so `@planner` or the Wave Coordinator inspects the report and emits the next bounded brief.
3. **Coordinator-Only Shared State Rule (Wave Mode):**
   - During parallel waves, builder tracks **NEVER** modify `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/*`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`, or unassigned shared barrel `src/index.ts` files.
   - Only the Merge/Release Coordinator updates shared state files after track PRs pass GitHub Actions CI and merge into `main`.
4. **File-Backed Memory Only:** Decisions live in `docs/decisions/`, domain specs in `docs/research/`, status in `docs/handoffs/CURRENT-STATE.md`, session outcomes in `docs/handoffs/sessions/`, and executable briefs in `docs/prompts/active-session.md` or `docs/prompts/waves/`.
5. **North Star Lock:** Every session starts by reading `docs/architecture/NORTH-STAR.md` and `docs/handoffs/CURRENT-STATE.md` to prevent goal drift across sessions.
