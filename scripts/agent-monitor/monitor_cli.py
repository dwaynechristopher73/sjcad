#!/usr/bin/env python3
"""Standalone Watchdog & Stated-Task Compliance CLI for SJ Cad Madison Monitor.

Subcommands:
  - status        Inspect live state.json / incidents.jsonl health across conversations
  - audit         Audit any transcript.jsonl + repo cwd (+ optional task-contract.json)
                  Exit codes: 0 PASS, 2 LIVENESS/STUCK/ERROR, 3 READINESS/CONTRACT_VIOLATION
  - init-contract Create a machine-checkable task-contract.json for strict task compliance
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

_THIS_DIR = Path(__file__).resolve().parent
if str(_THIS_DIR) not in sys.path:
    sys.path.insert(0, str(_THIS_DIR))

import core  # noqa: E402


def _parse_arg_value(raw: Any) -> Any:
    if isinstance(raw, str) and len(raw) >= 2 and raw[0] == '"' and raw[-1] == '"':
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return raw
    return raw


def rebuild_state_from_transcript(
    transcript_path: str,
    cwd: str | None,
    contract: dict[str, Any] | None = None,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    entries = core.read_transcript_entries(transcript_path, max_lines=1000)
    state = core.default_state(Path(transcript_path).parent.parent.parent.name)

    # Walk PLANNER_RESPONSE tool_calls and pair them with subsequent GENERIC step outputs
    idx = 0
    while idx < len(entries):
        entry = entries[idx]
        if entry.get("type") == "USER_INPUT" and entry.get("content"):
            state["lastUserInput"] = str(entry.get("content"))[:400]
        elif entry.get("type") == "PLANNER_RESPONSE":
            tool_calls = entry.get("tool_calls") or []
            base_step = int(entry.get("step_index") or idx)
            for offset, tc in enumerate(tool_calls, start=1):
                t_name = str(tc.get("name", "") or "")
                raw_args = tc.get("args") or {}
                norm_args = {k: _parse_arg_value(v) for k, v in raw_args.items()} if isinstance(raw_args, dict) else {}
                out_idx = base_step + offset
                step_entry = core.extract_step_output(entries, out_idx)
                ts = core.parse_iso_timestamp((step_entry or entry).get("created_at"))
                err = None
                if step_entry and str(step_entry.get("status", "")).upper() == "ERROR":
                    err = str(step_entry.get("content", "step error"))[:200]
                core.record_post_tool_event(
                    state,
                    tool_name=t_name,
                    args=norm_args,
                    step_idx=out_idx,
                    error=err,
                    cwd=cwd,
                    transcript_entries=entries,
                    contract=contract,
                    now_ts=ts,
                )
        idx += 1

    return state, entries


def cmd_status(args: argparse.Namespace) -> int:
    roots: list[Path] = []
    if args.state_dir:
        roots.append(Path(args.state_dir))
    if args.brain_dir:
        brain = Path(args.brain_dir)
        if brain.is_dir():
            for child in sorted(brain.iterdir()):
                cand = child / "agent-monitor"
                if (cand / "state.json").is_file():
                    roots.append(cand)
    tmp_root = Path("/tmp/sjcad-agent-monitor")
    if not roots and tmp_root.is_dir():
        for child in sorted(tmp_root.iterdir()):
            if (child / "state.json").is_file():
                roots.append(child)

    now = time.time()
    sessions: list[dict[str, Any]] = []
    has_liveness_fault = False

    for sdir in roots:
        state = core.load_state(sdir)
        brain_root = sdir.parent.parent if sdir.name == "agent-monitor" else None
        faults = core.detect_liveness_faults(state, brain_root=brain_root, now_ts=now)
        if faults:
            has_liveness_fault = True
        inc_path = sdir / "incidents.jsonl"
        recent_incidents: list[dict[str, Any]] = []
        if inc_path.is_file():
            for line in inc_path.read_text(encoding="utf-8", errors="replace").splitlines()[-10:]:
                try:
                    recent_incidents.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
        sessions.append(
            {
                "stateDir": str(sdir),
                "conversationId": state.get("conversationId", ""),
                "updatedAt": state.get("updatedAt", ""),
                "totalEvents": state.get("seq", 0),
                "totalErrors": state.get("totalErrors", 0),
                "codeEditedFiles": state.get("codeEditedFiles", []),
                "lastVerifyPassed": state.get("lastVerifyPassed"),
                "activeAsyncWorkers": [
                    w for w in (state.get("asyncWorkers") or {}).values() if w.get("status") == "running"
                ],
                "livenessFaults": faults,
                "latestFranklinPromptPath": state.get("latestFranklinPromptPath", ""),
                "recentIncidents": recent_incidents,
            }
        )

    report = {
        "checkedAt": core.utc_now_iso(),
        "sessionCount": len(sessions),
        "status": "ALERT" if has_liveness_fault else "HEALTHY",
        "sessions": sessions,
    }
    print(json.dumps(report, indent=2))
    return 2 if has_liveness_fault else 0


def cmd_audit(args: argparse.Namespace) -> int:
    contract = None
    if args.contract:
        contract = json.loads(Path(args.contract).read_text(encoding="utf-8"))

    if args.state_dir and (Path(args.state_dir) / "state.json").is_file():
        state = core.load_state(Path(args.state_dir))
        entries = core.read_transcript_entries(args.transcript, max_lines=1000) if args.transcript else []
        if contract is None:
            contract = core.load_task_contract(Path(args.state_dir), args.cwd)
    elif args.transcript:
        state, entries = rebuild_state_from_transcript(args.transcript, args.cwd, contract)
    else:
        print(json.dumps({"error": "Provide --transcript or --state-dir"}), file=sys.stderr)
        return 1

    invocations = sum(1 for e in entries if e.get("type") == "PLANNER_RESPONSE")
    brain_root = Path(args.brain_dir) if args.brain_dir else None

    liveness_faults = core.detect_liveness_faults(
        state,
        transcript_entries=entries,
        invocation_num=invocations or None,
        contract=contract,
        brain_root=brain_root,
    )
    readiness_issues = core.evaluate_readiness_gate(
        state,
        cwd=args.cwd,
        transcript_entries=entries,
        contract=contract,
        fully_idle=True,
    )
    difficult = core.classify_difficult_error(
        state,
        liveness_faults=liveness_faults,
        readiness_issues=readiness_issues,
    )
    escalation = None
    if args.auto_escalate and difficult["isDifficult"]:
        sdir = Path(args.state_dir) if args.state_dir else core.resolve_state_dir(None, state.get("conversationId"))
        escalation = core.maybe_create_franklin_escalation(
            sdir,
            state,
            cwd=args.cwd,
            liveness_faults=liveness_faults,
            readiness_issues=readiness_issues,
            contract=contract,
        )
        core.save_state(sdir, state)

    if liveness_faults:
        verdict = "FAIL_LIVENESS"
        exit_code = 2
    elif readiness_issues:
        verdict = "FAIL_READINESS"
        exit_code = 3
    else:
        verdict = "PASS"
        exit_code = 0

    report = {
        "auditedAt": core.utc_now_iso(),
        "verdict": verdict,
        "summary": {
            "totalToolEvents": state.get("seq", 0),
            "totalErrors": state.get("totalErrors", 0),
            "invocations": invocations,
            "codeEditedFiles": state.get("codeEditedFiles", []),
            "lastVerifyCommand": state.get("lastVerifyCommand", ""),
            "lastVerifyPassed": state.get("lastVerifyPassed"),
        },
        "livenessFaults": liveness_faults,
        "readinessIssues": readiness_issues,
        "difficultError": difficult,
        "franklinEscalation": escalation,
    }
    print(json.dumps(report, indent=2))
    return exit_code


def cmd_escalate_franklin(args: argparse.Namespace) -> int:
    contract = None
    if args.contract:
        contract = json.loads(Path(args.contract).read_text(encoding="utf-8"))

    if args.state_dir and (Path(args.state_dir) / "state.json").is_file():
        sdir = Path(args.state_dir)
        state = core.load_state(sdir)
        entries = core.read_transcript_entries(args.transcript, max_lines=1000) if args.transcript else []
        if contract is None:
            contract = core.load_task_contract(sdir, args.cwd)
    elif args.transcript:
        state, entries = rebuild_state_from_transcript(args.transcript, args.cwd, contract)
        sdir = Path(args.state_dir) if args.state_dir else core.resolve_state_dir(None, state.get("conversationId"))
    else:
        print(json.dumps({"error": "Provide --transcript or --state-dir"}), file=sys.stderr)
        return 1

    invocations = sum(1 for e in entries if e.get("type") == "PLANNER_RESPONSE")
    liveness_faults = core.detect_liveness_faults(
        state,
        transcript_entries=entries,
        invocation_num=invocations or None,
        contract=contract,
    )
    readiness_issues = core.evaluate_readiness_gate(
        state,
        cwd=args.cwd,
        transcript_entries=entries,
        contract=contract,
        fully_idle=True,
    )
    escalation = core.maybe_create_franklin_escalation(
        sdir,
        state,
        cwd=args.cwd,
        liveness_faults=liveness_faults,
        readiness_issues=readiness_issues,
        contract=contract,
        force=bool(args.force or not liveness_faults),
        extra_reason=args.reason or "",
        output_path=args.output,
    )
    core.save_state(sdir, state)
    print(json.dumps(escalation or {"created": False}, indent=2))
    return 0 if escalation else 1


def cmd_init_contract(args: argparse.Namespace) -> int:
    acceptance: list[dict[str, str]] = []
    for spec in args.accept or []:
        if "::" not in spec:
            print(f"Invalid --accept '{spec}': expected 'path::regex'", file=sys.stderr)
            return 1
        path_part, regex_part = spec.split("::", 1)
        acceptance.append(
            {
                "path": path_part.strip(),
                "containsRegex": regex_part.strip(),
                "description": f"{path_part.strip()} matches {regex_part.strip()}",
            }
        )

    contract = {
        "schemaVersion": core.SCHEMA_VERSION,
        "createdAt": core.utc_now_iso(),
        "task": args.task,
        "requiredFiles": list(args.require_file or []),
        "forbiddenFiles": list(args.forbid or []),
        "requiredCommands": list(args.require_cmd or []),
        "acceptanceChecks": acceptance,
        "allowNorthStarEdit": bool(args.allow_north_star),
        "stallTimeoutSec": args.stall_timeout,
    }
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(contract, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"written": str(out), "contract": contract}, indent=2))
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="monitor_cli.py",
        description="SJ Cad Madison Monitor — Subagent Liveness & Stated-Task Compliance CLI",
    )
    sub = parser.add_subparsers(dest="subcommand", required=True)

    p_status = sub.add_parser("status", help="Inspect active monitor session states and alerts")
    p_status.add_argument("--state-dir", help="Specific agent-monitor state directory")
    p_status.add_argument("--brain-dir", help="Antigravity brain root containing conversation directories")
    p_status.set_defaults(func=cmd_status)

    p_audit = sub.add_parser("audit", help="Audit a transcript or state directory for liveness & task compliance")
    p_audit.add_argument("--transcript", help="Path to transcript.jsonl")
    p_audit.add_argument("--state-dir", help="Path to agent-monitor state directory")
    p_audit.add_argument("--cwd", default=".", help="Repository root working directory")
    p_audit.add_argument("--contract", help="Optional path to task-contract.json")
    p_audit.add_argument("--brain-dir", help="Optional brain root for inspecting spawned subagent transcripts")
    p_audit.add_argument(
        "--auto-escalate",
        action="store_true",
        help="Automatically write a Claude-calibrated @franklin prompt if a difficult error is detected",
    )
    p_audit.set_defaults(func=cmd_audit)

    p_esc = sub.add_parser(
        "escalate-franklin",
        help="Generate a Claude-calibrated frontier research prompt for Benjamin Franklin (@franklin)",
    )
    p_esc.add_argument("--transcript", help="Path to transcript.jsonl")
    p_esc.add_argument("--state-dir", help="Path to agent-monitor state directory")
    p_esc.add_argument("--cwd", default=".", help="Repository root working directory")
    p_esc.add_argument("--contract", help="Optional path to task-contract.json")
    p_esc.add_argument("--output", help="Optional explicit output path for generated prompt .md")
    p_esc.add_argument("--reason", default="", help="Optional extra context about why this error is difficult")
    p_esc.add_argument("--force", action="store_true", help="Always generate prompt even if below difficulty threshold")
    p_esc.set_defaults(func=cmd_escalate_franklin)

    p_init = sub.add_parser("init-contract", help="Create a task-contract.json for stated-task enforcement")
    p_init.add_argument("--output", required=True, help="Output path for task-contract.json")
    p_init.add_argument("--task", required=True, help="Stated task objective")
    p_init.add_argument("--require-file", action="append", help="Repo-relative required output file (repeatable)")
    p_init.add_argument("--forbid", action="append", help="Forbidden file glob (repeatable)")
    p_init.add_argument("--require-cmd", action="append", help="Regex for required passing command (repeatable)")
    p_init.add_argument("--accept", action="append", help="Acceptance assertion 'path::regex' (repeatable)")
    p_init.add_argument("--allow-north-star", action="store_true", help="Allow edits to NORTH-STAR.md")
    p_init.add_argument("--stall-timeout", type=int, default=core.DEFAULT_STALL_TIMEOUT_SEC)
    p_init.set_defaults(func=cmd_init_contract)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())
