# Madison Execution Monitor & Stated-Task Compliance Rule (ADR 023)

SJ Cad runs a 3-layer **Subagent Execution Watchdog & Stated-Task Compliance Monitor** (`.agents/hooks.json` + `scripts/agent-monitor/` + `@madison`), grounded in OpenHands `StuckDetector`, deterministic `PreToolUse`/`Stop` lifecycle hooks, and Supervisor Liveness/Readiness separation.

1. **Always-On Runtime Hooks (`.agents/hooks.json`):**
   - Active automatically for the primary agent and all workspace subagents (`SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `Stop`).
   - **PreToolUse Circuit Breaker:** Denies identical failing tool calls after `3` consecutive failures and blocks unauthorized writes to immutable `docs/architecture/NORTH-STAR.md` or any glob in `task-contract.json`'s `forbiddenFiles`.
   - **PreInvocation Watchdog:** Injects `[Madison Monitor — Liveness Watchdog Alert]` on repeating action-error/observation loops, `A-B-A-B` ping-pong loops, error bursts (`>= 4/6`), tight status-polling loops, stalled/errored async subagents (`> 300s` silent), or `>= 60%/70%` context ceiling.
   - **Stop Readiness Gate:** Blocks premature `Stop` (`decision: "continue"`, capped at `2` retries/turn; preserves reactive-wakeup yields) if code/config edits lack a passing post-edit verification command, if the last verification failed, if `task-contract.json` requirements are unmet, or if newly added diff lines introduce `.skip`/`.only` or headless DOM/Three.js violations.
2. **Stated-Task Contracts for Multi-Step & Subagent Work:**
   - For bounded slices, Wave tracks, or complex tasks, initialize `<artifactDirectoryPath>/agent-monitor/task-contract.json` using `python3 scripts/agent-monitor/monitor_cli.py init-contract ...` so the `Stop` gate and `@madison` mechanically verify required outputs, forbidden ownership globs, verification commands, and acceptance checks.
3. **Responding to Monitor Alerts:**
   - Never fight or circumvent a `[Madison Monitor]` circuit-breaker denial or `Stop` block. Diagnose the underlying root cause, change approach, or report `BLOCKED` explicitly with evidence.
   - In multi-worker Swarms or parallel subagent runs, delegate runtime stall & stated-task compliance oversight to **`@madison`** (and consult `.agents/skills/agent-monitor/SKILL.md`).
4. **Automatic Difficult-Error Escalation to Mr. Franklin (`@franklin` on Claude):**
   - When an error crosses the difficulty threshold (circuit-breaker repeat error, error burst, subagent hang/crash, terminal `ERROR`, or `>= 2` consecutive complex verification failures in WASM/OCCT, solver, WebGL/worker, or build tooling), the hooks automatically generate a deduplicated, Claude-calibrated semantic XML research prompt at `<artifactDirectoryPath>/agent-monitor/franklin-escalations/LATEST-FRANKLIN-CLAUDE-PROMPT.md`.
   - Route that prompt to **Benjamin Franklin (`@franklin`)** running on a **frontier Claude model (e.g., Opus 5.5)** via Swarm `franklin-researcher` or a standalone Claude session so the root cause is solved with frontier reasoning before resuming implementation.
