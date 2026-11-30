# ADR 023 — Subagent Execution Watchdog & Stated-Task Compliance Monitor ("Madison Monitor")

- **Status:** Accepted & Deployed
- **Date:** 2026-11-29
- **Deciders:** Owner Directive + Autonomous Systems Architecture
- **Related ADRs:** `ADR 004` (Autonomous Workflow), `ADR 009` (3-Layer QA), `ADR 012` (Multi-Team Wave Architecture), `ADR 013` (Test-Strength Gates)

---

## 1. Context & Problem Statement

In multi-agent and long-horizon autonomous engineering runs (Wave Swarms, parallel Continental Builders, side-track subagents), two recurring failure classes degrade reliability and waste time/quota:

1. **Liveness Failures (Hung, Stalled, or Looping Subagents):**
   - A subagent repeatedly executes the same failing command or tool call (`Action -> Error -> Action -> Error`) because local single-step LLM reasoning justifies each retry without recognizing the macro loop.
   - A subagent falls into an alternating ping-pong cycle (`A -> B -> A -> B`) or tight status-polling loop (`manage_task` / `manage_subagents` / `swarm status`) instead of using reactive wakeup.
   - A spawned subagent or background command silently hangs (quota/capacity pause, missing runtime binary in sandbox, blocked subprocess) while the coordinator or user waits without telemetry.
   - Context growth crosses SJ Cad's 70% Zero-Compaction ceiling without triggering a clean handoff, causing attention decay and tool-call errors.
2. **Readiness / Stated-Task Compliance Failures (Premature or Partial Completion):**
   - A subagent edits source files and declares *"Done!"* without running verification commands after its final edit, or ignores a non-zero exit code from tests/typecheck/lint.
   - A subagent misses one or more explicit deliverables from its stated task brief, edits forbidden files outside its Wave Disjoint Ownership Matrix, or introduces forbidden shortcuts (`.skip(`, `.only(`, or DOM/Three.js imports in the 6 headless domain packages).

## 2. Historical Production Evidence

This architecture synthesizes four proven production patterns from autonomous coding agent platforms and distributed systems:

| Historical System / Pattern | Mechanism Proven in Production | How Deployed in SJ Cad |
| :--- | :--- | :--- |
| **OpenHands SDK `StuckDetector`** | Deterministic sliding-window scan (last ~20 events) over append-only event logs detecting repeating action-observation (`>= 4`), repeating action-error (`>= 3`), alternating `A-B-A-B` ping-pong, and error bursts — never relying on the LLM to self-detect its own loop. | `scripts/agent-monitor/core.py` deterministic `StuckDetector` invoked on every `PreToolUse`, `PostToolUse`, and `PreInvocation` hook. |
| **Claude Code / Antigravity Lifecycle Hooks (`Stop` + `PreToolUse` + `PostToolUse`)** | Out-of-band shell hooks reading structured JSON on `stdin` and enforcing deterministic circuit breakers (`PreToolUse` deny) and completion verification (`Stop` `decision: "continue"`) with strict `continuationActive` anti-loop guards. | `.agents/hooks.json` wired to `/usr/bin/python3 ../scripts/agent-monitor/monitor_hook.py` across `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, and `Stop`. |
| **Erlang/OTP Supervisor + Kubernetes Liveness vs. Readiness Probes** | Strict separation between **Liveness** (is the worker making progress or wedged?) and **Readiness** (does the work satisfy the acceptance contract?), plus fail-fast circuit breaking and escalation to an independent supervisor rather than infinite retries. | Split Liveness engine (loop/error-burst/hang/context detectors) vs. Readiness engine (unverified-edit gate, failing-check gate, `task-contract.json` compliance, anti-weakening diff audit). |
| **LangGraph Supervisor / SWE-agent Verification Ladder & Antigravity `swarm_monitor`** | Pairing deterministic automated checks with an independent read-only critic/watchdog agent that audits git diffs against the stated task brief and monitors multi-worker swarm liveness on a timer. | Founding Fathers watchdog persona **`@madison`** (`.agents/agents/madison.md`) + `scripts/agent-monitor/monitor_cli.py` + Swarm `monitor` integration. |

## 3. Architectural Decision — 3-Layer Defense-in-Depth Monitor

### Layer 1: Deterministic Runtime Lifecycle Hooks (`.agents/hooks.json` + `scripts/agent-monitor/monitor_hook.py`)
- **Zero-Dependency System Python (`/usr/bin/python3`, stdlib only):** Chosen deliberately over `node` because sandboxed hook shells do not always mount user-space version-manager shims (`~/.local/share/mise/`), whereas `/usr/bin/python3` (Python 3.12+) is a guaranteed system binary inside and outside the sandbox with `< 30 ms` latency.
- **Relative Hook Path:** Because Antigravity executes `.agents/hooks.json` commands with CWD set to `.agents/`, commands invoke `python3 ../scripts/agent-monitor/monitor_hook.py`, working identically in the main repo and every isolated `workspace: "share"` / `git worktree` checkout.
- **Zero Git Pollution:** All runtime state (`state.json`, `incidents.jsonl`, `task-contract.json`, `hook-errors.log`) is stored strictly under `<artifactDirectoryPath>/agent-monitor/` (falling back to `/tmp/sjcad-agent-monitor/<conversationId>/`), never inside the Git working tree.
- **Fail-Open Safety Guarantee:** Any unexpected internal hook error is logged to `hook-errors.log` and fails open (`allow` / `{}`) so the monitor itself can never wedge an agent session.
- **Reactive-Wakeup Preservation:** When `Stop` fires with `fullyIdle: false` immediately after an agent spawns/messages an async subagent (`invoke_subagent`, `swarm`, `send_message`, `run_workflow`, `schedule`, or backgrounded `run_command`), the hook **allows** the turn to yield so native reactive wakeup works without triggering polling loops.
- **Anti-Loop Stop Guard:** `Stop` respects `continuationActive`, skips terminal reasons (`USER_CANCELED`, `MAX_INVOCATIONS`, `MAX_FORCED_INVOCATIONS`, `MAX_TOKEN_BUDGET_EXCEEDED`, `TERMINAL_CUSTOM_HOOK`), and caps auto-continuations at `2` per turn.

### Layer 2: Standalone Watchdog & Task-Compliance Audit CLI (`scripts/agent-monitor/monitor_cli.py`)
- `status`: Aggregates live health, heartbeats, error counts, stuck flags, stalled subagent/background task alerts, and latest Franklin escalation prompt path across conversations.
- `audit`: Runs full Liveness + Readiness + Stated-Task Contract verification + Difficult-Error scoring against any `transcript.jsonl` + workspace `cwd` + optional `task-contract.json` (with `--auto-escalate`), emitting machine-readable JSON and deterministic exit codes (`0` PASS, `2` LIVENESS/STUCK/ERROR, `3` READINESS/CONTRACT_VIOLATION).
- `init-contract`: Generates a `task-contract.json` capturing stated task objective, required files, forbidden file globs (Wave Disjoint Ownership Matrix), required verification commands, and acceptance criteria.
- `escalate-franklin`: Synthesizes a Claude-calibrated semantic XML research prompt for **Benjamin Franklin (`@franklin`)** on demand from any transcript or monitor state directory.

### Automatic Difficult-Error Escalation to Mr. Franklin (`@franklin` on Claude Frontier)
- **Objective Difficulty Classifier (`core.py::classify_difficult_error`):** Avoids escalation spam on single trivial mistakes. Classifies an error as difficult (`score >= 4`, overrideable via `SJCAD_MONITOR_DIFFICULT_THRESHOLD`) when any structural persistence/hang fault fires (`REPEATING_ACTION_ERROR`, `ERROR_BURST`, `SUBAGENT_ERROR`, `SUBAGENT_OR_TASK_HANG`, `STOP_EXECUTION_ERROR`, or `>= 2` consecutive verification failures) or when complex domain signatures (`wasm-occt-geometry`, `numerical-solver`, `worker-webgl-runtime`, `build-tooling-sandbox`) recur.
- **Claude-Calibrated Prompt Generation (`core.py::build_franklin_claude_prompt`):** Following `.agents/skills/prompt-optimization/SKILL.md` §Step 5 (Claude calibration), generates a deduplicated, copy-ready prompt using clean semantic XML tags (`<role>`, `<context>`, `<stated_task>`, `<failure_evidence>`, `<failed_attempts>`, `<constraints>`, `<research_goal>`, `<output_contract>`, `<definition_of_done>`) containing verbatim failing traces, git branch/HEAD, touched files, already-tried dead ends, and SJ Cad invariants — targeting **Claude Frontier (Opus 5.5 / highest available Claude model)** for `@franklin`.
- **Automatic Delivery:** Written out-of-git to `<artifactDirectoryPath>/agent-monitor/franklin-escalations/<timestamp>-<category>-franklin-claude.md` and mirrored to `LATEST-FRANKLIN-CLAUDE-PROMPT.md`, logged in `incidents.jsonl`, and surfaced automatically in `PreToolUse` denials, `PreInvocation` alerts (with inline `metadata.user_markdown`), and `Stop` error/block notices.

### Layer 3: Founding Fathers Monitor Agent (`@madison`), Rule (`07-agent-monitor.md`), & Skill (`agent-monitor`)
- **James Madison (`@madison`, `.agents/agents/madison.md`):** Read-only **Constitutional Execution Monitor & Task-Compliance Watchdog** responsible for triaging subagent stalls/errors, running `monitor_cli.py audit`, and performing semantic stated-task requirement audits against the user request / track brief.
- Works alongside (never replaces) **`@jay`** (3-layer QA gate) and **`@hamilton`** (systems/hardware & metrology gate): `@madison` watches *runtime execution health & stated-task compliance during and right after execution*, while `@jay` + `@hamilton` certify *merge-level engineering & physical metrology quality*.

## 4. Verification & Acceptance Criteria
- Automated unit & integration test suite (`scripts/agent-monitor/test_monitor.py`) must prove all 6 liveness detectors, all 4 readiness/contract checks, reactive-wakeup preservation, anti-loop `Stop` cap, fail-open crash safety, `PreToolUse` circuit-breaker denial, `monitor_cli.py` exit codes, and end-to-end piped `hooks.json` stdin/stdout protocol execution.
- Zero regressions to existing SJ Cad packages, `NORTH-STAR.md`, `P-18` bundle size (`0 B` runtime JS delta), or `docs/prompts/NEXT-CHAT.md`.
