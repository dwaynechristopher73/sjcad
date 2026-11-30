#!/usr/bin/env python3
"""Antigravity lifecycle hook entrypoint for SJ Cad Madison Monitor.

Configured in `.agents/hooks.json` for:
  - SessionStart
  - PreToolUse
  - PostToolUse
  - PreInvocation
  - Stop

Fail-open guarantee: any unexpected exception logs to `<stateDir>/hook-errors.log`
and returns safe allow/empty JSON so the monitor can never wedge an agent loop.
"""

from __future__ import annotations

import json
import os
import sys
import traceback
from pathlib import Path
from typing import Any

# Ensure sibling imports work regardless of CWD (e.g. `.agents/`)
_THIS_DIR = Path(__file__).resolve().parent
if str(_THIS_DIR) not in sys.path:
    sys.path.insert(0, str(_THIS_DIR))

import core  # noqa: E402

TERMINAL_SKIP_REASONS = {
    "USER_CANCELED",
    "MAX_INVOCATIONS",
    "MAX_FORCED_INVOCATIONS",
    "MAX_TOKEN_BUDGET_EXCEEDED",
    "TERMINAL_CUSTOM_HOOK",
    "INJECTED_RESPONSE",
}


def _infer_brain_root(artifact_dir: str | None, conversation_id: str | None) -> Path | None:
    if not artifact_dir:
        return None
    p = Path(artifact_dir)
    if conversation_id and p.name == conversation_id:
        return p.parent
    return None


def handle_event(payload: dict[str, Any]) -> dict[str, Any]:
    event_name = str(payload.get("hookEventName", "") or "")
    conv_id = str(payload.get("conversationId", "") or "")
    artifact_dir = payload.get("artifactDirectoryPath")
    transcript_path = payload.get("transcriptPath")
    cwd = payload.get("cwd") or (payload.get("workspacePaths") or [None])[0]
    last_user_input = str(payload.get("lastUserInput", "") or "")

    state_dir = core.resolve_state_dir(artifact_dir, conv_id)
    state = core.load_state(state_dir, conv_id)
    contract = core.load_task_contract(state_dir, cwd)

    # Reset per-turn stop-block counter when a new user message arrives
    if last_user_input and last_user_input != state.get("lastUserInput", ""):
        state["lastUserInput"] = last_user_input
        state["stopBlocksThisTurn"] = 0

    if event_name == "SessionStart":
        core.save_state(state_dir, state)
        if contract:
            task_desc = str(contract.get("task", "")).strip()
            msg = (
                f"[Madison Monitor Active] Stated task contract loaded: {task_desc or '(custom contract)'}. "
                "Liveness watchdog (stuck-loop, error-burst, hang detection) and Stop readiness gate are enforced."
            )
            return {"injectSteps": [{"systemMessage": {"systemMessage": msg}}]}
        return {}

    if event_name == "PreToolUse":
        tool_call = payload.get("toolCall") or {}
        tool_name = str(tool_call.get("name", "") or "")
        args = tool_call.get("args") or {}
        deny, reason = core.should_deny_pre_tool_use(
            state,
            tool_name=tool_name,
            args=args,
            cwd=cwd,
            contract=contract,
        )
        if deny:
            faults_now = core.detect_liveness_faults(state, contract=contract)
            esc = core.maybe_create_franklin_escalation(
                state_dir,
                state,
                cwd=cwd,
                liveness_faults=faults_now,
                contract=contract,
            )
            if esc and esc.get("created"):
                core.save_state(state_dir, state)
                reason = (
                    f"{reason} Auto-generated a Claude-calibrated research prompt for @franklin at "
                    f"{esc['latestPath']} — escalate to @franklin on Claude (Opus 5.5 / frontier Claude) to solve."
                )
            core.append_incident(
                state_dir,
                {
                    "event": "PreToolUse",
                    "action": "DENY",
                    "tool": tool_name,
                    "reason": reason,
                    "conversationId": conv_id,
                },
            )
            return {"decision": "deny", "reason": reason}
        return {"decision": "allow"}

    if event_name == "PostToolUse":
        tool_call = payload.get("toolCall") or {}
        tool_name = str(tool_call.get("name", "") or "")
        args = tool_call.get("args") or {}
        step_idx = payload.get("stepIdx")
        error = payload.get("error")
        entries = core.read_transcript_entries(transcript_path, max_lines=60)
        ev = core.record_post_tool_event(
            state,
            tool_name=tool_name,
            args=args,
            step_idx=step_idx,
            error=error,
            cwd=cwd,
            transcript_entries=entries,
            contract=contract,
        )
        if ev.get("isError"):
            core.append_incident(
                state_dir,
                {
                    "event": "PostToolUse",
                    "code": "TOOL_ERROR",
                    "tool": tool_name,
                    "stepIdx": step_idx,
                    "error": ev.get("error", ""),
                    "exitCode": ev.get("exitCode"),
                    "conversationId": conv_id,
                },
            )
        core.save_state(state_dir, state)
        return {}

    if event_name == "PreInvocation":
        invocation_num = payload.get("invocationNum")
        entries = core.read_transcript_entries(transcript_path, max_lines=120)
        brain_root = _infer_brain_root(artifact_dir, conv_id)
        faults = core.detect_liveness_faults(
            state,
            transcript_entries=entries,
            invocation_num=invocation_num,
            contract=contract,
            brain_root=brain_root,
        )
        escalation = core.maybe_create_franklin_escalation(
            state_dir,
            state,
            cwd=cwd,
            liveness_faults=faults,
            contract=contract,
        )
        if not faults and not (escalation and escalation.get("created")):
            core.save_state(state_dir, state)
            return {}

        alert_fp = core.stable_hash(
            [
                [(f.get("code"), f.get("workerId"), f.get("tool")) for f in faults],
                (escalation or {}).get("classification", {}).get("fingerprint"),
                state.get("seq"),
            ]
        )
        if alert_fp == state.get("lastAlertFingerprint") and not (escalation and escalation.get("created")):
            return {}

        state["lastAlertFingerprint"] = alert_fp
        core.save_state(state_dir, state)

        lines = ["[Madison Monitor — Liveness Watchdog Alert]"]
        for fault in faults:
            lines.append(f"- [{fault.get('severity', 'warn').upper()}][{fault.get('code')}] {fault.get('message')}")
            core.append_incident(
                state_dir,
                {
                    "event": "PreInvocation",
                    "conversationId": conv_id,
                    **fault,
                },
            )

        user_md = ""
        if escalation:
            cls = escalation["classification"]
            latest_path = escalation["latestPath"]
            lines.append(
                f"- [ESCALATE][FRANKLIN_CLAUDE] Difficult error detected ({cls['category']}, score "
                f"{cls['score']}/{cls['threshold']}). Auto-generated Claude-calibrated research prompt for "
                f"Mr. Franklin (@franklin) at: {latest_path}"
            )
            lines.append(
                "Escalation action: hand this prompt to @franklin running on a frontier Claude model "
                "(e.g., Claude Opus 5.5 via Swarm `franklin-researcher` or copy-paste into Claude) to research the root cause."
            )
            if escalation.get("created"):
                user_md = (
                    f"**Madison Monitor — Difficult Error Escalated to Mr. Franklin (Claude):** "
                    f"Auto-generated a Claude-calibrated research prompt at `{latest_path}` "
                    f"(`{cls['category']}`, score `{cls['score']}/{cls['threshold']}`)."
                )

        lines.append(
            "Action required: diagnose the root cause instead of repeating failing calls; "
            "if a subagent/task is hung, inspect via manage_subagents/manage_task or kill & reassign."
        )
        step: dict[str, Any] = {"systemMessage": {"systemMessage": "\n".join(lines)}}
        if user_md:
            step["systemMessage"]["metadata"] = {"user_markdown": user_md}
        return {"injectSteps": [step]}

    if event_name == "Stop":
        term_reason = str(payload.get("terminationReason", "") or "")
        continuation_active = bool(payload.get("continuationActive", False))
        fully_idle = bool(payload.get("fullyIdle", True))
        stop_error = str(payload.get("error", "") or "")

        if term_reason == "ERROR":
            core.maybe_create_franklin_escalation(
                state_dir,
                state,
                cwd=cwd,
                contract=contract,
                stop_error=stop_error or "Execution terminated with ERROR",
            )
            core.save_state(state_dir, state)
            core.append_incident(
                state_dir,
                {
                    "event": "Stop",
                    "code": "EXECUTION_ERROR",
                    "terminationReason": term_reason,
                    "error": stop_error[:400],
                    "latestFranklinPromptPath": state.get("latestFranklinPromptPath", ""),
                    "conversationId": conv_id,
                },
            )
            return {}

        if term_reason in TERMINAL_SKIP_REASONS:
            return {}

        max_blocks = int(os.environ.get("SJCAD_MONITOR_MAX_STOP_BLOCKS", core.DEFAULT_MAX_STOP_BLOCKS))
        blocks_so_far = int(state.get("stopBlocksThisTurn", 0))
        if continuation_active and blocks_so_far >= max_blocks:
            return {}
        if blocks_so_far >= max_blocks:
            return {}

        entries = core.read_transcript_entries(transcript_path, max_lines=120)
        issues = core.evaluate_readiness_gate(
            state,
            cwd=cwd,
            transcript_entries=entries,
            contract=contract,
            fully_idle=fully_idle,
        )
        if not issues:
            core.save_state(state_dir, state)
            return {}

        escalation = core.maybe_create_franklin_escalation(
            state_dir,
            state,
            cwd=cwd,
            readiness_issues=issues,
            contract=contract,
        )
        state["stopBlocksThisTurn"] = blocks_so_far + 1
        core.save_state(state_dir, state)

        bullets = []
        for issue in issues:
            bullets.append(f"- [{issue.get('code')}] {issue.get('message')}")
            core.append_incident(
                state_dir,
                {
                    "event": "Stop",
                    "action": "CONTINUE",
                    "conversationId": conv_id,
                    **issue,
                },
            )
        esc_note = ""
        if escalation:
            esc_note = (
                f"\n- [FRANKLIN_CLAUDE_ESCALATION] Difficult error prompt for Mr. Franklin (@franklin on Claude) "
                f"is ready at: {escalation['latestPath']}"
            )
        reason = (
            "[Madison Monitor — Stated-Task Readiness Gate Blocked Stop "
            f"(attempt {state['stopBlocksThisTurn']}/{max_blocks})]\n"
            + "\n".join(bullets)
            + esc_note
            + "\nResolve these items and re-verify (or escalate to @franklin on Claude / explicitly report BLOCKED) before finishing."
        )
        return {"decision": "continue", "reason": reason}

    return {}


def main() -> int:
    raw = ""
    event_name = ""
    artifact_dir = None
    conv_id = ""
    try:
        raw = sys.stdin.read()
        payload = json.loads(raw) if raw.strip() else {}
        if not isinstance(payload, dict):
            payload = {}
        event_name = str(payload.get("hookEventName", "") or "")
        artifact_dir = payload.get("artifactDirectoryPath")
        conv_id = str(payload.get("conversationId", "") or "")
        result = handle_event(payload)
        sys.stdout.write(json.dumps(result) + "\n")
        return 0
    except Exception:
        # Fail-open safety: log diagnostics out-of-band, never wedge the agent loop.
        try:
            state_dir = core.resolve_state_dir(artifact_dir, conv_id or "hook-error")
            with (state_dir / "hook-errors.log").open("a", encoding="utf-8") as fh:
                fh.write(f"--- {core.utc_now_iso()} ({event_name}) ---\n")
                fh.write(traceback.format_exc() + "\n")
        except Exception:
            pass
        fallback = {"decision": "allow"} if event_name == "PreToolUse" else {}
        sys.stdout.write(json.dumps(fallback) + "\n")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
