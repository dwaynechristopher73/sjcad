---
name: agent-monitor
description: Operational runbook for SJ Cad's Madison Execution Monitor & Stated-Task Compliance Watchdog (ADR 023). Use when configuring task-contract.json, auditing hung or erroring subagents, checking live monitor status, or deploying @madison in a Swarm.
---

# SJ Cad Madison Monitor — Operational Playbook (ADR 023)

## 1. Architecture Overview
- **Layer 1 (Automatic Runtime Hooks):** `.agents/hooks.json` -> `python3 ../scripts/agent-monitor/monitor_hook.py` (stdlib-only Python 3.12+, `< 30 ms`, fail-open safety, state stored out-of-git in `<artifactDirectoryPath>/agent-monitor/`).
- **Layer 2 (Watchdog & Audit CLI):** `scripts/agent-monitor/monitor_cli.py` (`status`, `audit`, `init-contract`).
- **Layer 3 (Independent Monitor Subagent):** `@madison` (`.agents/agents/madison.md`) for semantic stated-task audits and Swarm liveness supervision.

## 2. Register a Stated-Task Contract (Before Starting Work or Spawning Builders)
```bash
python3 scripts/agent-monitor/monitor_cli.py init-contract \
  --output "<artifactDirectoryPath>/agent-monitor/task-contract.json" \
  --task "Implement Track A feature and pass unit tests" \
  --require-file "packages/kernel/src/my-feature.ts" \
  --forbid "docs/prompts/NEXT-CHAT.md" \
  --forbid "docs/handoffs/CURRENT-STATE.md" \
  --require-cmd "npm run verify|vitest" \
  --accept "packages/kernel/src/my-feature.ts::export function" \
  --stall-timeout 300
```

## 3. Check Live Subagent Health & Incident Log
```bash
python3 scripts/agent-monitor/monitor_cli.py status \
  --brain-dir "/home/dac/.gemini/antigravity/brain"
```
- Exit `0`: `HEALTHY`
- Exit `2`: `ALERT` (active loop, error burst, hung worker, or crashed subagent)

## 4. Audit Any Completed or Hung Subagent Transcript
```bash
python3 scripts/agent-monitor/monitor_cli.py audit \
  --transcript "<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl" \
  --cwd "/home/dac/projects/sjcad" \
  --contract "<artifactDirectoryPath>/agent-monitor/task-contract.json" \
  --auto-escalate
```
- Exit `0`: `PASS` (Liveness healthy + Readiness & contract verified)
- Exit `2`: `FAIL_LIVENESS` (loop, error burst, hang, or context ceiling fault)
- Exit `3`: `FAIL_READINESS` (unverified edits, failed test, missing required file/command, or invariant violation)

## 5. Escalate a Difficult Error to Mr. Franklin (`@franklin` on Claude Frontier)
The runtime hooks automatically write a Claude-calibrated semantic XML research prompt to `<artifactDirectoryPath>/agent-monitor/franklin-escalations/LATEST-FRANKLIN-CLAUDE-PROMPT.md` whenever a difficult error triggers (and surface a clickable notice inline). To generate one on demand from any transcript or state directory:
```bash
python3 scripts/agent-monitor/monitor_cli.py escalate-franklin \
  --transcript "<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl" \
  --cwd "/home/dac/projects/sjcad" \
  --reason "Persistent OCCT / solver / build failure"
```
Hand the generated prompt to **`@franklin` on a frontier Claude model** (e.g., Claude Opus 5.5 on the Swarm board via `swarm action: "add", name: "franklin-researcher", model: "<top-claude-opus>"` or copy-paste directly into Claude Chat/Code/Cowork).

## 6. Run the Monitor Self-Test Suite
```bash
python3 -m unittest -v scripts/agent-monitor/test_monitor.py
```

## 7. Tunable Environment Overrides
| Variable | Default | Purpose |
| :--- | :---: | :--- |
| `SJCAD_MONITOR_REPEAT_ERRORS` | `3` | Consecutive identical failing tool calls before `REPEATING_ACTION_ERROR` |
| `SJCAD_MONITOR_DENY_REPEAT_ERRORS` | `3` | Identical failing calls before `PreToolUse` mechanical `deny` |
| `SJCAD_MONITOR_REPEAT_OBS` | `4` | Identical action+output calls before `REPEATING_ACTION_OBSERVATION` |
| `SJCAD_MONITOR_ERROR_BURST` | `4` | Errors in trailing window (`SJCAD_MONITOR_ERROR_WINDOW=6`) before `ERROR_BURST` |
| `SJCAD_MONITOR_STALL_SEC` | `300` | Seconds of silence before `SUBAGENT_OR_TASK_HANG` |
| `SJCAD_MONITOR_MAX_STOP_BLOCKS` | `2` | Hard cap on `Stop` continuations per user turn (anti-loop guard) |
| `SJCAD_MONITOR_CONTEXT_WINDOW` | `1000000` | Token denominator for 60% warn / 70% hard handoff watchdog |
| `SJCAD_MONITOR_DIFFICULT_THRESHOLD` | `4` | Difficulty score threshold triggering automatic `@franklin` (Claude) prompt creation |
